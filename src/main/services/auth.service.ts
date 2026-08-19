import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type { AuthenticationResponseJSON, AuthenticatorTransportFuture, RegistrationResponseJSON } from '@simplewebauthn/server';
import { getSqlite } from '../db/client';
import { pinSchema } from '../../shared/schemas';
import type { AuthStatus } from '../../shared/types';

const RP_NAME = 'Arham Ledger';

export class AuthService {
  private locked = true;
  private failures = 0;
  private retryAt = 0;
  private unlockInProgress = false;
  private challenge?: { value: string; purpose: 'registration' | 'authentication'; expiresAt: number };
  private rpId = 'elite-auto-care-ledger.invalid';
  private origin = 'https://elite-auto-care-ledger.invalid';

  configureWebAuthn(origin: string) { this.origin = origin; this.rpId = new URL(origin).hostname; }
  initialize() { this.locked = this.pinConfigured(); }
  getOrigin() { return this.origin; }

  status(): AuthStatus {
    return { pinConfigured: this.pinConfigured(), locked: this.pinConfigured() ? this.locked : false, helloEnrolled: Boolean(getSqlite().prepare('SELECT 1 FROM webauthn_credentials LIMIT 1').get()), retryAfterMs: Math.max(0, this.retryAt - Date.now()) };
  }

  async setupPin(pin: string) {
    if (this.pinConfigured()) throw new Error('PIN is already configured');
    pinSchema.parse(pin); const salt = randomBytes(16); const verifier = await this.derive(pin, salt);
    const value = `${salt.toString('base64')}:${verifier.toString('base64')}`;
    getSqlite().prepare(`INSERT INTO settings (key,value,updated_at) VALUES ('pin_verifier',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`).run(value, new Date().toISOString());
    this.locked = false; this.failures = 0; this.retryAt = 0;
  }

  async unlockPin(pin: string) {
    if (Date.now() < this.retryAt) throw new Error(`Try again in ${Math.ceil((this.retryAt - Date.now()) / 1000)} seconds`);
    if (this.unlockInProgress) throw new Error('An unlock attempt is already in progress');
    this.unlockInProgress = true;
    try {
      const record = getSqlite().prepare("SELECT value FROM settings WHERE key='pin_verifier'").get() as { value: string } | undefined;
      if (!record) throw new Error('PIN has not been configured');
      const [saltValue, verifierValue] = record.value.split(':'); if (!saltValue || !verifierValue) throw new Error('PIN configuration is invalid');
      const expected = Buffer.from(verifierValue, 'base64'); const actual = await this.derive(pin, Buffer.from(saltValue, 'base64'));
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        this.failures++; this.retryAt = Date.now() + Math.min(60_000, 500 * 2 ** Math.min(this.failures, 7)); throw new Error('Incorrect PIN');
      }
      this.locked = false; this.failures = 0; this.retryAt = 0;
    } finally {
      this.unlockInProgress = false;
    }
  }

  lock() { if (this.pinConfigured()) this.locked = true; }

  async registrationOptions() {
    if (this.locked) throw new Error('Unlock with PIN before enrolling Windows Hello');
    const existing = getSqlite().prepare('SELECT id,transports FROM webauthn_credentials').all() as Array<{ id: string; transports: string }>;
    const options = await generateRegistrationOptions({
      rpName: RP_NAME, rpID: this.rpId, userName: 'local-ledger-user', userDisplayName: 'Local ledger user', attestationType: 'none', timeout: 60_000,
      excludeCredentials: existing.map((item) => ({ id: item.id, transports: JSON.parse(item.transports) as AuthenticatorTransportFuture[] })),
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
    });
    this.challenge = { value: options.challenge, purpose: 'registration', expiresAt: Date.now() + 120_000 }; return options;
  }

  async verifyRegistration(response: unknown) {
    const challenge = this.consumeChallenge('registration');
    const verification = await verifyRegistrationResponse({ response: response as RegistrationResponseJSON, expectedChallenge: challenge, expectedOrigin: this.origin, expectedRPID: this.rpId, requireUserPresence: true, requireUserVerification: true });
    if (!verification.verified || !verification.registrationInfo.userVerified) throw new Error('Windows Hello registration could not be verified');
    const credential = verification.registrationInfo.credential;
    getSqlite().prepare('INSERT OR REPLACE INTO webauthn_credentials (id,public_key,counter,transports,created_at) VALUES (?,?,?,?,?)').run(credential.id, Buffer.from(credential.publicKey).toString('base64'), credential.counter, JSON.stringify(credential.transports ?? []), new Date().toISOString());
  }

  async authenticationOptions() {
    const credentials = getSqlite().prepare('SELECT id,transports FROM webauthn_credentials').all() as Array<{ id: string; transports: string }>;
    if (!credentials.length) throw new Error('Windows Hello has not been enrolled');
    const options = await generateAuthenticationOptions({ rpID: this.rpId, timeout: 60_000, userVerification: 'required', allowCredentials: credentials.map((item) => ({ id: item.id, transports: JSON.parse(item.transports) as AuthenticatorTransportFuture[] })) });
    this.challenge = { value: options.challenge, purpose: 'authentication', expiresAt: Date.now() + 120_000 }; return options;
  }

  async verifyAuthentication(response: unknown) {
    const challenge = this.consumeChallenge('authentication'); const value = response as AuthenticationResponseJSON;
    const stored = getSqlite().prepare('SELECT * FROM webauthn_credentials WHERE id=?').get(value.id) as { id: string; public_key: string; counter: number; transports: string } | undefined;
    if (!stored) throw new Error('Unknown Windows Hello credential');
    const verification = await verifyAuthenticationResponse({ response: value, expectedChallenge: challenge, expectedOrigin: this.origin, expectedRPID: this.rpId, requireUserVerification: true, credential: { id: stored.id, publicKey: new Uint8Array(Buffer.from(stored.public_key, 'base64')), counter: stored.counter, transports: JSON.parse(stored.transports) as AuthenticatorTransportFuture[] } });
    if (!verification.verified || !verification.authenticationInfo.userVerified) throw new Error('Windows Hello assertion could not be verified');
    getSqlite().prepare('UPDATE webauthn_credentials SET counter=? WHERE id=?').run(verification.authenticationInfo.newCounter, stored.id); this.locked = false;
  }

  async removeHello(pin: string) { await this.unlockPin(pin); getSqlite().prepare('DELETE FROM webauthn_credentials').run(); }
  private pinConfigured() { return Boolean(getSqlite().prepare("SELECT 1 FROM settings WHERE key='pin_verifier'").get()); }
  private derive(pin: string, salt: Buffer): Promise<Buffer> { return new Promise((resolve, reject) => scryptCallback(pin, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(Buffer.from(key)))); }
  private consumeChallenge(purpose: 'registration' | 'authentication') { const current = this.challenge; this.challenge = undefined; if (!current || current.purpose !== purpose || current.expiresAt < Date.now()) throw new Error('Authentication challenge is missing or expired'); return current.value; }
}

export const authService = new AuthService();
