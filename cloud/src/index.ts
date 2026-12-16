import { authorizeDesktop, desktopIdentity, redeemDesktop, teamIssuer } from './auth';
import { backupRoute, deleteAccount, requiredVault, vaults } from './backups';
import { ApiError, type Environment, type ReadyEnv, json, MAX_BYTES, notFound, PART_BYTES, reject } from './http';
import { teamRoute } from './team';
import { sharedWorkspaceRoute } from './workspaces';
import type { JWTVerifyGetKey } from 'jose';

export type { Environment } from './http';

async function route(request: Request, env: ReadyEnv, issuer: string, audience: string, testKeys?: JWTVerifyGetKey) {
  const path = new URL(request.url).pathname;
  if (path === '/v1/desktop/authorize' && request.method === 'GET') return authorizeDesktop(request, env, issuer, audience, testKeys);
  if (path === '/v1/desktop/session' && request.method === 'POST') return redeemDesktop(request, env);
  const identity = await desktopIdentity(request, env);
  const { account, sessionDigest } = identity;
  if (path === '/v1/desktop/session' && request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM desktop_sessions WHERE digest = ?').bind(sessionDigest!).run();
    return json({ signedOut: true });
  }
  if (path === '/v1/account' && request.method === 'DELETE') return deleteAccount(request, env, identity);
  if (path === '/v1/account' && request.method === 'GET') {
    return json({
      accountId: account.id,
      plan: account.plan,
      cloudBackupAvailable: (await vaults(env, identity)).length > 0,
      storageLimitBytes: MAX_BYTES,
      partBytes: PART_BYTES,
      retentionDays: null,
      deleting: account.deleting_at !== null,
    });
  }
  if (path === '/v1/vaults' && request.method === 'GET') return json({ vaults: await vaults(env, identity) });
  if (account.deleting_at !== null) return reject(403, 'account_deleting', 'Account deletion is in progress.');
  if (path.startsWith('/v1/team/')) return teamRoute(request, env, identity);
  const workspace = path.match(/^\/v1\/vaults\/([A-Za-z0-9_-]{1,100})\/workspaces(?:\/([0-9a-f-]{36}))?$/);
  if (workspace?.[1] && env.SHARED_WORKSPACES_ENABLED !== 'true') return notFound();
  if (workspace?.[1]) return sharedWorkspaceRoute(request, env, identity, workspace[1], workspace[2]);
  const match = path.match(/^\/v1\/vaults\/([A-Za-z0-9_-]{1,100})\/backups(?:\/([0-9a-f-]{36})(?:\/(complete|parts)(?:\/(\d{1,3}))?)?)?$/);
  if (!match?.[1] || (match[3] === 'complete' && match[4])) return notFound();
  const vault = await requiredVault(env, identity, match[1]);
  return backupRoute(request, env, identity, vault, match[2], match[3], match[4]);
}

export async function handleRequest(request: Request, env: Environment, testKeys?: JWTVerifyGetKey): Promise<Response> {
  const issuer = teamIssuer(env.ACCESS_TEAM_DOMAIN), audience = env.ACCESS_AUDIENCE?.trim();
  if (!issuer || !audience || !env.DB || !env.BACKUPS || env.PRIVATE_BETA_ENABLED !== 'true') {
    return json({ code: 'service_disabled', error: 'Private cloud beta is unavailable.' }, 503);
  }
  try {
    return await route(request, { ...env, DB: env.DB, BACKUPS: env.BACKUPS }, issuer, audience, testKeys);
  } catch (error) {
    if (error instanceof ApiError) return json({ code: error.code, error: error.message }, error.status);
    return json({ code: 'service_unavailable', error: 'Cloud service unavailable. Try again.' }, 503);
  }
}

export default { fetch(request: Request, env: Environment) { return handleRequest(request, env); } };
