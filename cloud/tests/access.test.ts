import { beforeAll, describe, expect, it } from 'vitest';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTVerifyGetKey } from 'jose';
import { handleRequest, type Environment } from '../src/index';

const issuer = 'https://example.cloudflareaccess.com';
const audience = 'test-audience';
let signingKey: CryptoKey;
let keys: JWTVerifyGetKey;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256', { modulusLength: 2048, extractable: true });
  signingKey = pair.privateKey;
  const jwk = await exportJWK(pair.publicKey);
  keys = createLocalJWKSet({ keys: [{ ...jwk, alg: 'RS256', kid: 'test' }] });
});

async function token(overrides: { issuer?: string; audience?: string; email?: string; expires?: string } = {}) {
  return new SignJWT({ email: overrides.email ?? 'person@example.com' })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer(overrides.issuer ?? issuer)
    .setAudience(overrides.audience ?? audience).setSubject('user-123').setIssuedAt()
    .setExpirationTime(overrides.expires ?? '5m').sign(signingKey);
}

function env(approved = 1): Environment {
  return {
    ACCESS_TEAM_DOMAIN: issuer,
    ACCESS_AUDIENCE: audience,
    DB: { prepare: () => ({ bind: (email: string) => ({ first: async <T>() =>
      (email === 'person@example.com' ? { id: 'account-1', email, approved } : null) as T | null }) }) },
  };
}

function request(path: string, signed?: string, method = 'GET') {
  return new Request(`https://backup.example.com${path}`, { method, headers: signed ? { 'cf-access-jwt-assertion': signed } : {} });
}

describe('private cloud access boundary', () => {
  it('fails closed if configuration or a signed assertion is absent', async () => {
    expect((await handleRequest(request('/v1/account'), {}, keys)).status).toBe(503);
    expect((await handleRequest(request('/v1/account'), env(), keys)).status).toBe(401);
    expect((await handleRequest(request('/v1/account', 'invalid'), env(), keys)).status).toBe(401);
  });
  it('rejects expired, wrong-audience, wrong-issuer and unapproved identities', async () => {
    for (const signed of [await token({ expires: '-1m' }), await token({ audience: 'other' }), await token({ issuer: 'https://other.cloudflareaccess.com' }), await token({ email: 'other@example.com' })]) {
      expect((await handleRequest(request('/v1/account', signed), env(), keys)).status).toBe(401);
    }
    expect((await handleRequest(request('/v1/account', await token()), env(0), keys)).status).toBe(401);
  });
  it('rejects assertions signed by an unknown key', async () => {
    const attacker = await generateKeyPair('RS256', { modulusLength: 2048 });
    const forged = await new SignJWT({ email: 'person@example.com' }).setProtectedHeader({ alg: 'RS256', kid: 'test' })
      .setIssuer(issuer).setAudience(audience).setSubject('attacker').setIssuedAt().setExpirationTime('5m').sign(attacker.privateKey);
    expect((await handleRequest(request('/v1/account', forged), env(), keys)).status).toBe(401);
  });
  it('identifies approved testers without exposing financial records', async () => {
    const response = await handleRequest(request('/v1/account', await token()), env(), keys);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ accountId: 'account-1', cloudBackupAvailable: false, storageLimitBytes: 1_000_000_000, retentionDays: 30 });
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('fails closed for all backup methods even for approved testers', async () => {
    const signed = await token();
    for (const method of ['GET', 'PUT', 'POST', 'DELETE']) {
      expect((await handleRequest(request('/v1/backups/test', signed, method), env(), keys)).status).toBe(503);
    }
  });
  it('rejects issuer URLs outside the configured Cloudflare Access domain', async () => {
    const unsafe = { ...env(), ACCESS_TEAM_DOMAIN: 'https://example.cloudflareaccess.com.attacker.test' };
    expect((await handleRequest(request('/v1/account', await token()), unsafe, keys)).status).toBe(503);
  });
});
