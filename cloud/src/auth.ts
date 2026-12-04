import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { bodyObject, invalid, json, unauthorized, type Account, type Identity, type ReadyEnv } from './http';

const jwksByIssuer = new Map<string, JWTVerifyGetKey>();
const base64url = /^[A-Za-z0-9_-]+$/;
const accountFields = 'id, email, approved, plan, active, seats, deleting_at';

export function teamIssuer(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password ||
      parsed.pathname !== '/' || parsed.search || parsed.hash ||
      !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(parsed.hostname)) return undefined;
    return parsed.origin;
  } catch { return undefined; }
}

function remoteKeys(issuer: string): JWTVerifyGetKey {
  let keys = jwksByIssuer.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs'));
    jwksByIssuer.set(issuer, keys);
  }
  return keys;
}

function base64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function randomToken() { return base64(crypto.getRandomValues(new Uint8Array(32))); }
async function hash(value: string) { return base64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))); }
function tokenLike(value: unknown): value is string {
  return typeof value === 'string' && value.length === 43 && base64url.test(value);
}

export async function authorizeDesktop(request: Request, env: ReadyEnv, issuer: string, audience: string, testKeys?: JWTVerifyGetKey) {
  const { searchParams } = new URL(request.url);
  const challenge = searchParams.get('challenge'), state = searchParams.get('state');
  if (!tokenLike(challenge) || !state || state.length < 22 || state.length > 128 || !base64url.test(state)) return invalid('Invalid sign-in request.');
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token || token.length > 16_384) return unauthorized();
  const claims = await jwtVerify(token, testKeys ?? remoteKeys(issuer), {
    issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'sub', 'email'],
  }).then((value) => value.payload, () => null);
  if (!claims?.sub || !claims.iat || claims.iat * 1000 > Date.now() + 30_000 ||
      typeof claims.email !== 'string' || claims.email.length > 254) return unauthorized();
  const email = claims.email.trim().toLowerCase();
  const account = await env.DB.prepare(
    'UPDATE accounts SET access_subject = ? WHERE email = ? AND approved = 1 AND (access_subject IS NULL OR access_subject = ?) RETURNING id',
  ).bind(claims.sub, email, claims.sub).first<{id: string}>();
  if (!account) return unauthorized();
  const code = randomToken(), now = Date.now();
  await env.DB.prepare('DELETE FROM desktop_codes WHERE account_id = ? AND expires_at <= ?').bind(account.id, now).run();
  await env.DB.prepare('INSERT INTO desktop_codes VALUES (?, ?, ?, ?, ?)').bind(
    await hash(code), account.id, challenge, now + 90_000, Math.min(now, claims.iat * 1000) + 300_000,
  ).run();
  const callback = new URL('trackbuddy://cloud-auth');
  callback.searchParams.set('code', code);
  callback.searchParams.set('state', state);
  return new Response(null, { status: 303, headers: { Location: callback.toString(), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

export async function redeemDesktop(request: Request, env: ReadyEnv) {
  const { code, verifier } = await bodyObject(request);
  if (!tokenLike(code) || typeof verifier !== 'string' || verifier.length < 43 || verifier.length > 128 || !/^[A-Za-z0-9._~-]+$/.test(verifier)) return unauthorized();
  const now = Date.now();
  const grant = await env.DB.prepare(
    'DELETE FROM desktop_codes WHERE digest = ? AND challenge = ? AND expires_at > ? RETURNING account_id, fresh_until',
  ).bind(await hash(code), await hash(verifier), now).first<{account_id: string; fresh_until: number}>();
  if (!grant) return unauthorized();
  const token = randomToken(), expiresAt = now + 12 * 60 * 60 * 1000;
  const result = await env.DB.prepare(
    'INSERT INTO desktop_sessions SELECT ?, id, ?, ? FROM accounts WHERE id = ? AND approved = 1',
  ).bind(await hash(token), expiresAt, grant.fresh_until, grant.account_id).run();
  if (!result.meta.changes) return unauthorized();
  await env.DB.prepare('DELETE FROM desktop_sessions WHERE account_id = ? AND expires_at <= ?').bind(grant.account_id, now).run();
  return json({ token, expiresAt });
}

export async function desktopIdentity(request: Request, env: ReadyEnv): Promise<Identity> {
  const token = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!token) return unauthorized();
  const sessionDigest = await hash(token);
  const row = await env.DB.prepare(
    'SELECT ' + accountFields + ', s.fresh_until FROM desktop_sessions s JOIN accounts a ON a.id = s.account_id WHERE s.digest = ? AND s.expires_at > ? AND a.approved = 1',
  ).bind(sessionDigest, Date.now()).first<Account & {fresh_until: number}>();
  if (!row) return unauthorized();
  return { account: row, freshUntil: row.fresh_until, sessionDigest };
}
