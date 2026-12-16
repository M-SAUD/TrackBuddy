import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTVerifyGetKey } from 'jose';
import { handleRequest } from '../src/index';
import { MAX_BYTES, PART_BYTES, type Bucket, type Database, type Environment, type Statement } from '../src/http';

const issuer = 'https://example.cloudflareaccess.com';
const audience = 'test-audience';
const verifier = '4Bt5oa3gN9WQ9K9ch1X2XxPHjFv8K2gqaQIDwtBxtjE';
const state = 'abcdef1234567890abcdef1234567890';
let signingKey: CryptoKey, keys: JWTVerifyGetKey, sql: DatabaseSync, env: Environment;
let objects: Map<string, Uint8Array>;
let deleteFails: boolean;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256', { modulusLength: 2048, extractable: true });
  signingKey = pair.privateKey;
  keys = createLocalJWKSet({ keys: [{ ...await exportJWK(pair.publicKey), alg: 'RS256', kid: 'test' }] });
});

beforeEach(() => {
  sql = new DatabaseSync(':memory:');
  for (const file of ['0001_accounts.sql', '0002_backup_service.sql', '0003_shared_workspaces.sql']) sql.exec(readFileSync('cloud/migrations/' + file, 'utf8'));
  const db: Database = {
    prepare(query) {
      const statement = sql.prepare(query);
      function bound(values: (string | number | null)[]): Statement {
        return {
          bind: (...params) => bound(params),
          first: async <T>() => statement.get(...values) as T ?? null,
          all: async <T>() => ({ results: statement.all(...values) as T[] }),
          run: async () => ({ meta: { changes: Number(statement.run(...values).changes) } }),
        };
      }
      return bound([]);
    },
  };
  objects = new Map();
  deleteFails = false;
  const bucket: Bucket = {
    put: async (key, data) => {
      if (objects.has(key)) return null;
      objects.set(key, data.slice()); return {};
    },
    get: async (key) => {
      const bytes = objects.get(key);
      return bytes ? { size: bytes.length, body: new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } }) } : null;
    },
    head: async (key) => objects.has(key) ? {size: objects.get(key)!.length} : null,
    list: async ({ prefix, limit }) => ({objects: [...objects.keys()].filter((key) => key.startsWith(prefix)).slice(0, limit).map((key) => ({key}))}),
    delete: async (keys) => {
      if (deleteFails) throw new Error('Storage unavailable');
      for (const key of [keys].flat()) objects.delete(key);
    },
  };
  env = { DB: db, BACKUPS: bucket, PRIVATE_BETA_ENABLED: 'true', SHARED_WORKSPACES_ENABLED: 'true', ACCESS_TEAM_DOMAIN: issuer, ACCESS_AUDIENCE: audience };
});
afterEach(() => sql.close());

function add(id: string, plan = 'individual', active = 1, seats = 1) {
  sql.prepare('INSERT INTO accounts(id,email,approved,created_at,plan,active,seats) VALUES (?, ?, 1, ?, ?, ?, ?)').run(id, id + '@example.com', new Date().toISOString(), plan, active, seats);
}
async function assertion(id: string, overrides: { issuer?: string; audience?: string; issuedAt?: number } = {}) {
  return new SignJWT({ email: id + '@example.com' }).setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setIssuer(overrides.issuer ?? issuer).setAudience(overrides.audience ?? audience)
    .setSubject(id).setIssuedAt(overrides.issuedAt).setExpirationTime('10m').sign(signingKey);
}
async function send(path: string, method = 'GET', token?: string, data?: object | Uint8Array, access?: string) {
  const headers = new Headers();
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (access) headers.set('Cf-Access-Jwt-Assertion', access);
  const binary = data instanceof Uint8Array;
  if (data) headers.set('Content-Type', binary ? 'application/octet-stream' : 'application/json');
  const body = binary ? new Uint8Array(data).buffer : data ? JSON.stringify(data) : undefined;
  return handleRequest(new Request('https://backup.example.com' + path, { method, headers, body }), env, keys);
}
async function authorize(id: string, overrides?: Parameters<typeof assertion>[1]) {
  const challenge = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))).toString('base64url');
  return send('/v1/desktop/authorize?challenge=' + challenge + '&state=' + state, 'GET', undefined, undefined, await assertion(id, overrides));
}
async function signIn(id: string) {
  const response = await authorize(id);
  expect(response.status).toBe(303);
  const callback = new URL(response.headers.get('Location')!);
  expect(callback.protocol).toBe('trackbuddy:');
  expect(callback.searchParams.get('state')).toBe(state);
  const token = await send('/v1/desktop/session', 'POST', undefined, {code: callback.searchParams.get('code'), verifier});
  expect(token.status).toBe(200);
  return (await token.json() as {token: string}).token;
}

describe('private beta cloud service', () => {
  it('stays disabled by default and validates the sign-in assertion', async () => {
    env.PRIVATE_BETA_ENABLED = undefined;
    expect((await send('/v1/account')).status).toBe(503);
    env.PRIVATE_BETA_ENABLED = 'true';
    add('person');
    expect((await send('/v1/account')).status).toBe(401);
    expect((await authorize('person', {audience: 'other'})).status).toBe(401);
    expect((await authorize('person', {issuer: 'https://other.cloudflareaccess.com'})).status).toBe(401);
    expect((await authorize('unknown')).status).toBe(401);
  });

  it('binds codes to the verifier, rejects replay and revokes signed-out sessions', async () => {
    add('person');
    const redirect = await authorize('person');
    const code = new URL(redirect.headers.get('Location')!).searchParams.get('code');
    expect((await send('/v1/desktop/session', 'POST', undefined, {code, verifier: 'a'.repeat(43)})).status).toBe(401);
    const result = await send('/v1/desktop/session', 'POST', undefined, {code, verifier});
    expect(result.status).toBe(200);
    const token = (await result.json() as {token: string}).token;
    expect((await send('/v1/desktop/session', 'POST', undefined, {code, verifier})).status).toBe(401);
    expect((await send('/v1/account', 'GET', token)).status).toBe(200);
    expect((await send('/v1/desktop/session', 'DELETE', token)).status).toBe(200);
    expect((await send('/v1/account', 'GET', token)).status).toBe(401);
  });

  it('stores immutable encrypted bytes, denies cross-vault access, and keeps past backups across cancellation', async () => {
    add('person'); add('other');
    const token = await signIn('person'), other = await signIn('other');
    const base = '/v1/vaults/person/backups';
    const allocation = await send(base, 'POST', token, {bytes: 3, partCount: 1, idempotencyKey: 'attempt'});
    expect(allocation.status).toBe(201);
    const { id } = await allocation.json() as {id: string};
    const part = base + '/' + id + '/parts/0';
    expect((await send(base, 'POST', token, {bytes: 3, partCount: 1, idempotencyKey: 'attempt'})).status).toBe(200);
    expect((await send(base + '/' + id + '/complete', 'POST', token)).status).toBe(409);
    expect((await send(part, 'PUT', token, new Uint8Array([9, 8, 7]))).status).toBe(204);
    expect((await send(part, 'PUT', token, new Uint8Array([9, 8, 7]))).status).toBe(204);
    expect((await send(part, 'PUT', token, new Uint8Array([8, 8, 7]))).status).toBe(409);
    expect((await send(part, 'GET', token)).status).toBe(404);
    expect((await send(base + '/' + id + '/complete', 'POST', token)).status).toBe(200);
    expect((await send(part, 'GET', other)).status).toBe(404);
    expect((await send(base + '/' + id, 'DELETE', token)).status).toBe(409);
    sql.exec("UPDATE accounts SET active = 0 WHERE id = 'person'");
    expect((await send(part, 'GET', token)).status).toBe(402);
    expect(await (await send('/v1/vaults', 'GET', token)).json()).toEqual({vaults: []});
    sql.exec("UPDATE accounts SET active = 1 WHERE id = 'person'");
    expect(new Uint8Array(await (await send(part, 'GET', token)).arrayBuffer())).toEqual(new Uint8Array([9, 8, 7]));
  });

  it('atomically reserves quota and releases quota when an unfinished upload is discarded', async () => {
    add('person');
    const token = await signIn('person'), base = '/v1/vaults/person/backups';
    const size = Math.floor(MAX_BYTES * .6), partCount = Math.ceil(size / PART_BYTES);
    const attempts = await Promise.all(['a', 'b'].map((idempotencyKey) => send(base, 'POST', token, {bytes: size, partCount, idempotencyKey})));
    expect(attempts.map((response) => response.status).sort()).toEqual([201, 409]);
    const { id } = await attempts.find((response) => response.status === 201)!.json() as {id: string};
    expect((await send(base + '/' + id, 'DELETE', token)).status).toBe(200);
    expect((await send(base, 'POST', token, {bytes: size, partCount})).status).toBe(201);
  });

  it('reserves Business seats on invitation, enforces roles and rotates on revocation', async () => {
    add('owner', 'business', 1, 2); add('viewer', 'none', 0); add('extra');
    const owner = await signIn('owner'), viewer = await signIn('viewer'), extra = await signIn('extra');
    const members = '/v1/team/owner/members', invitation = {role: 'viewer', wrappedKey: 'a'.repeat(64), keyVersion: 1};
    expect((await send('/v1/team/extra/members', 'POST', extra, {email:'viewer@example.com', ...invitation})).status).toBe(402);
    expect((await send(members, 'POST', owner, {email:'viewer@example.com', ...invitation})).status).toBe(201);
    expect((await send(members, 'POST', owner, {email:'extra@example.com', ...invitation})).status).toBe(409);
    expect(await (await send('/v1/vaults', 'GET', viewer)).json()).toEqual({vaults: []});
    expect((await send('/v1/team/owner/accept', 'POST', viewer)).status).toBe(200);
    expect((await send('/v1/vaults/owner/backups', 'POST', viewer, {bytes: 2, partCount: 1})).status).toBe(403);
    expect(await (await send('/v1/team/owner/key', 'GET', viewer)).json()).toEqual({wrappedKey: invitation.wrappedKey, keyVersion: 1});
    expect((await send(members + '/viewer', 'DELETE', owner)).status).toBe(200);
    expect(await (await send('/v1/vaults', 'GET', viewer)).json()).toEqual({vaults: []});
    expect((await send('/v1/vaults/owner/backups', 'POST', owner, {bytes: 2, partCount: 1})).status).toBe(409);
  });

  it('keeps older personal backups private after joining Business', async () => {
    add('owner'); add('viewer', 'none', 0);
    const owner = await signIn('owner'), viewer = await signIn('viewer');
    const base = '/v1/vaults/owner/backups';
    const allocated = await send(base, 'POST', owner, {bytes: 1, partCount: 1});
    const { id } = await allocated.json() as {id: string};
    const part = base + '/' + id + '/parts/0';
    expect((await send(part, 'PUT', owner, new Uint8Array([23]))).status).toBe(204);
    expect((await send(base + '/' + id + '/complete', 'POST', owner)).status).toBe(200);
    sql.exec("UPDATE accounts SET plan = 'business', seats = 2 WHERE id = 'owner'");
    expect((await send('/v1/team/owner/members', 'POST', owner, {email: 'viewer@example.com', role: 'viewer', wrappedKey: 'a'.repeat(64), keyVersion: 1})).status).toBe(201);
    expect((await send('/v1/team/owner/accept', 'POST', viewer)).status).toBe(200);
    expect(await (await send(base, 'GET', viewer)).json()).toEqual({backups: []});
    expect((await send(part, 'GET', viewer)).status).toBe(404);
    expect((await send(part, 'GET', owner)).status).toBe(200);
  });

  it('requires a fresh Access assertion before account deletion', async () => {
    add('owner');
    const callback = await authorize('owner', {issuedAt: Math.floor(Date.now() / 1000) - 301});
    expect(callback.status).toBe(303);
    const code = new URL(callback.headers.get('Location')!).searchParams.get('code');
    const auth = await send('/v1/desktop/session', 'POST', undefined, {code, verifier});
    const token = (await auth.json() as {token: string}).token;
    const deletion = await send('/v1/account', 'DELETE', token, {confirmation: 'DELETE ACCOUNT'});
    expect(deletion.status).toBe(403);
    expect((await deletion.json() as {code: string}).code).toBe('reauth_required');
  });

  it('keeps workspace revisions Business-only and uses atomic compare-and-swap', async () => {
    add('owner', 'business', 1, 3); add('editor', 'none', 0); add('viewer', 'none', 0); add('other');
    const owner = await signIn('owner'), editor = await signIn('editor'), viewer = await signIn('viewer'), other = await signIn('other');
    const base = '/v1/vaults/owner/workspaces', members = '/v1/team/owner/members';
    const wire = (byte: number) => ({ ciphertext: Buffer.alloc(32, byte).toString('base64url'), keyVersion: 1 });
    env.SHARED_WORKSPACES_ENABLED = 'false';
    expect((await send(base, 'GET', owner)).status).toBe(404);
    env.SHARED_WORKSPACES_ENABLED = 'true';
    expect((await send('/v1/vaults/other/workspaces', 'POST', other, wire(1))).status).toBe(402);
    for (const [name, role, token] of [['editor', 'editor', editor], ['viewer', 'viewer', viewer]] as const) {
      expect((await send(members, 'POST', owner, {email: name + '@example.com', role, wrappedKey: 'a'.repeat(64), keyVersion: 1})).status).toBe(201);
      expect((await send('/v1/team/owner/accept', 'POST', token)).status).toBe(200);
    }
    const created = await send(base, 'POST', editor, wire(1));
    expect(created.status).toBe(201);
    const { id } = await created.json() as {id: string};
    const item = base + '/' + id;
    expect((await send(item, 'GET', other)).status).toBe(404);
    expect((await send(item, 'PUT', viewer, { ...wire(2), expectedRevision: 1 })).status).toBe(403);
    expect((await (await send(item, 'GET', viewer)).json() as {ciphertext: string}).ciphertext).toBe(wire(1).ciphertext);
    const updates = await Promise.all([owner, editor].map((token, i) => send(item, 'PUT', token, {...wire(i + 2), expectedRevision: 1})));
    expect(updates.map((response) => response.status).sort()).toEqual([200, 409]);
    const stale = updates.find((response) => response.status === 409)!;
    expect((await stale.json() as { code: string }).code).toBe('stale_workspace');
    const listed = (await (await send(base, 'GET', viewer)).json() as { workspaces: object[] }).workspaces;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ id, revision: 2, keyVersion: 1 });
    expect(listed[0]).not.toHaveProperty('ciphertext');
    sql.exec("UPDATE accounts SET active = 0 WHERE id = 'owner'");
    expect((await send(item, 'GET', owner)).status).toBe(402);
    expect((await send(item, 'GET', editor)).status).toBe(404);
    sql.exec("UPDATE accounts SET active = 1 WHERE id = 'owner'");
    expect((await send(item, 'GET', viewer)).status).toBe(200);
  });

  it('retains owner access during key rotation and deletes workspace revisions with the vault', async () => {
    add('owner', 'business', 1, 2); add('viewer', 'none', 0);
    const owner = await signIn('owner'), viewer = await signIn('viewer');
    const base = '/v1/vaults/owner/workspaces', members = '/v1/team/owner/members';
    const ciphertext = Buffer.alloc(32, 1).toString('base64url');
    const oversized = Buffer.alloc(256 * 1024 + 1).toString('base64url');
    expect((await send(base, 'POST', owner, { ciphertext: oversized, keyVersion: 1 })).status).toBe(400);
    const created = await send(base, 'POST', owner, { ciphertext, keyVersion: 1 });
    expect(created.status).toBe(201);
    const { id } = await created.json() as {id: string};
    const item = base + '/' + id;
    const invite = async (keyVersion: number) => {
      expect((await send(members, 'POST', owner, {email: 'viewer@example.com', role: 'viewer', wrappedKey: 'a'.repeat(64), keyVersion})).status).toBe(201);
      expect((await send('/v1/team/owner/accept', 'POST', viewer)).status).toBe(200);
    };
    await invite(1);
    expect((await send(members + '/viewer', 'DELETE', owner)).status).toBe(200);
    expect((await send(item, 'GET', viewer)).status).toBe(404);
    expect((await send(item, 'GET', owner)).status).toBe(200);
    expect((await send(item, 'PUT', owner, {ciphertext, keyVersion: 2, expectedRevision: 1})).status).toBe(409);
    expect((await send('/v1/team/owner/rotate', 'POST', owner)).status).toBe(200);
    await invite(2);
    expect((await send(item, 'GET', viewer)).status).toBe(404);
    const rotated = await send(item, 'PUT', owner, {ciphertext, keyVersion: 2, expectedRevision: 1});
    expect(rotated.status).toBe(200);
    expect((await send(item, 'GET', viewer)).status).toBe(200);
    expect((await send('/v1/account', 'DELETE', owner, { confirmation: 'DELETE ACCOUNT' })).status).toBe(200);
    expect(sql.prepare('SELECT COUNT(*) AS count FROM shared_workspaces').get()).toMatchObject({count: 0});
    expect((await send(item, 'GET', viewer)).status).toBe(404);
  });

  it('locks an account during deletion, retries storage failure, then removes its data and sessions', async () => {
    add('owner', 'individual', 0);
    const owner = await signIn('owner');
    objects.set('vaults/owner/file', new Uint8Array([1]));
    objects.set('vaults/other/file', new Uint8Array([2]));
    deleteFails = true;
    const deletion = {confirmation: 'DELETE ACCOUNT'};
    expect((await send('/v1/account', 'DELETE', owner, deletion)).status).toBe(503);
    expect((await (await send('/v1/account', 'GET', owner)).json() as {deleting: boolean}).deleting).toBe(true);
    deleteFails = false;
    expect((await send('/v1/account', 'DELETE', owner, deletion)).status).toBe(200);
    expect((await send('/v1/account', 'GET', owner)).status).toBe(401);
    expect([...objects.keys()]).toEqual(['vaults/other/file']);
  });
});
