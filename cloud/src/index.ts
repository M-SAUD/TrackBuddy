import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

interface AccountRow {
  id: string;
  email: string;
  approved: number;
}

interface Database {
  prepare(query: string): {
    bind(...values: string[]): { first<T>(): Promise<T | null> };
  };
}

export interface Environment {
  DB?: Database;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUDIENCE?: string;
}

const jwksByIssuer = new Map<string, JWTVerifyGetKey>();
const MAX_BYTES = 1_000_000_000;
const RETENTION_DAYS = 30;

function teamIssuer(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password ||
        parsed.pathname !== '/' || parsed.search || parsed.hash ||
        !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(parsed.hostname)) return undefined;
    return parsed.origin;
  } catch {
    return undefined;
  }
}

function remoteKeys(issuer: string): JWTVerifyGetKey {
  let keys = jwksByIssuer.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    jwksByIssuer.set(issuer, keys);
  }
  return keys;
}

function json(body: object, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

/** Access tokens are independently verified even when the route is behind Cloudflare Access. */
export async function handleRequest(request: Request, env: Environment, testKeys?: JWTVerifyGetKey): Promise<Response> {
  const issuer = teamIssuer(env.ACCESS_TEAM_DOMAIN);
  const audience = env.ACCESS_AUDIENCE?.trim();
  if (!issuer || !audience || !env.DB) return json({ error: 'Service is not configured.' }, 503);

  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token || token.length > 16_384) return json({ error: 'Unauthorized.' }, 401);
  let email: string;
  try {
    const { payload } = await jwtVerify(token, testKeys ?? remoteKeys(issuer), {
      issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'sub', 'email'],
    });
    if (typeof payload.email !== 'string' || !payload.email.trim() || typeof payload.sub !== 'string' || !payload.sub) throw new Error('Missing identity');
    email = payload.email.trim().toLowerCase();
  } catch {
    return json({ error: 'Unauthorized.' }, 401);
  }

  let account: AccountRow | null;
  try {
    account = await env.DB.prepare('SELECT id, email, approved FROM accounts WHERE email = ?').bind(email).first<AccountRow>();
  } catch {
    return json({ error: 'Service unavailable.' }, 503);
  }
  if (!account || account.approved !== 1) return json({ error: 'Unauthorized.' }, 401);

  const path = new URL(request.url).pathname;
  if (request.method === 'GET' && path === '/v1/account') {
    return json({ accountId: account.id, cloudBackupAvailable: false, storageLimitBytes: MAX_BYTES, retentionDays: RETENTION_DAYS }, 200);
  }
  if (path === '/v1/backups' || path.startsWith('/v1/backups/')) {
    return json({ error: 'Cloud backup is not available yet.' }, 503);
  }
  return json({ error: 'Not found.' }, 404);
}

export default { fetch(request: Request, env: Environment) { return handleRequest(request, env); } };
