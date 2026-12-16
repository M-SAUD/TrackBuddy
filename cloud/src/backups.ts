import { boundedBody, bodyObject, forbidden, invalid, json, locked, MAX_BYTES, notFound, PART_BYTES, reject, type Identity, type ReadyEnv, type Role } from './http';

interface BackupRow {
  id: string;
  owner_id: string;
  creator_id: string;
  bytes: number;
  part_count: number;
  created_at: string;
  state: 'uploading' | 'ready';
  team_shared: number;
}
interface Vault { id: string; kind: 'personal' | 'team'; role: Role }
const safeId = /^[A-Za-z0-9_-]{1,100}$/;
const prefix = (owner: string) => 'vaults/' + encodeURIComponent(owner) + '/';
const partKey = (backup: BackupRow, index: number) => prefix(backup.owner_id) + backup.id + '/' + index;
const view = (backup: BackupRow) => ({ id: backup.id, bytes: backup.bytes, partCount: backup.part_count, createdAt: backup.created_at, state: backup.state });

export async function vaults(env: ReadyEnv, identity: Identity): Promise<Vault[]> {
  const { account } = identity;
  if (account.deleting_at !== null) return [];
  const own: Vault[] = account.active === 1 && account.plan !== 'none' ? [
    { id: account.id, kind: account.plan === 'business' ? 'team' : 'personal', role: 'owner' },
  ] : [];
  const { results } = await env.DB.prepare(
    "SELECT a.id, 'team' AS kind, m.role FROM vault_members m JOIN accounts a ON a.id = m.owner_id "
      + "WHERE m.member_id = ? AND m.expires_at IS NULL AND a.approved = 1 AND a.active = 1 AND a.plan = 'business' AND a.deleting_at IS NULL",
  ).bind(account.id).all<Vault>();
  return [...own, ...results];
}

const mutationGuard =
  "EXISTS (SELECT 1 FROM accounts owner JOIN accounts actor ON actor.id = ? "
  + "WHERE owner.id = backups.owner_id AND owner.approved = 1 AND owner.active = 1 AND owner.plan <> 'none' "
  + "AND owner.deleting_at IS NULL AND actor.approved = 1 AND actor.deleting_at IS NULL AND "
  + "(owner.id = actor.id OR (owner.plan = 'business' AND EXISTS "
  + "(SELECT 1 FROM vault_members m WHERE m.owner_id = owner.id AND m.member_id = actor.id AND m.role = 'editor' AND m.expires_at IS NULL))))";

const currentKey = "EXISTS (SELECT 1 FROM accounts WHERE id = backups.owner_id AND (plan <> 'business' OR (rotation_required = 0 AND accounts.key_version = backups.key_version)))";

async function reserve(request: Request, env: ReadyEnv, identity: Identity, vault: Vault) {
  if (vault.role === 'viewer') return forbidden();
  const { bytes, partCount, idempotencyKey } = await bodyObject(request);
  if (typeof bytes !== 'number' || !Number.isSafeInteger(bytes) || bytes < 1 || bytes > MAX_BYTES ||
    partCount !== Math.ceil(bytes / PART_BYTES)) return invalid('Invalid backup size or part count.');
  if (idempotencyKey !== undefined && (typeof idempotencyKey !== 'string' || !safeId.test(idempotencyKey))) return invalid('Invalid idempotency key.');
  const creator = identity.account.id;
  if (typeof idempotencyKey === 'string') {
    const existing = await env.DB.prepare('SELECT * FROM backups WHERE owner_id = ? AND creator_id = ? AND idempotency_key = ?').bind(vault.id, creator, idempotencyKey).first<BackupRow>();
    if (existing) {
      if (existing.bytes !== bytes) return reject(409, 'upload_conflict', 'This upload key is already in use.');
      return json(view(existing));
    }
  }
  const result = await env.DB.prepare(
    "INSERT INTO backups (id, owner_id, creator_id, bytes, part_count, created_at, idempotency_key, key_version, team_shared) "
      + "SELECT ?, owner.id, actor.id, ?, ?, ?, ?, owner.key_version, owner.plan = 'business' FROM accounts owner JOIN accounts actor ON actor.id = ? WHERE owner.id = ? "
      + "AND owner.approved = 1 AND owner.active = 1 AND owner.plan <> 'none' AND owner.deleting_at IS NULL AND (owner.plan <> 'business' OR owner.rotation_required = 0) "
      + "AND actor.approved = 1 AND actor.deleting_at IS NULL AND (owner.id = actor.id OR "
      + "(owner.plan = 'business' AND EXISTS (SELECT 1 FROM vault_members WHERE owner_id = owner.id AND member_id = actor.id AND role = 'editor' AND expires_at IS NULL))) "
      + "AND ? + COALESCE((SELECT SUM(bytes) FROM backups WHERE owner_id = owner.id), 0) <= ? AND (SELECT COUNT(*) FROM backups WHERE owner_id = owner.id AND state = 'uploading') < 5 "
      + "ON CONFLICT (owner_id, creator_id, idempotency_key) DO NOTHING RETURNING *",
  ).bind(crypto.randomUUID(), bytes, partCount, new Date().toISOString(), typeof idempotencyKey === 'string' ? idempotencyKey : null, creator, vault.id, bytes, MAX_BYTES).first<BackupRow>();
  if (result) return json(view(result), 201);
  if (typeof idempotencyKey === 'string') {
    const existing = await env.DB.prepare('SELECT * FROM backups WHERE owner_id = ? AND creator_id = ? AND idempotency_key = ?').bind(vault.id, creator, idempotencyKey).first<BackupRow>();
    if (existing && existing.bytes === bytes) return json(view(existing));
    if (existing) return reject(409, 'upload_conflict', 'This upload key is already in use.');
  }
  return reject(409, 'quota_exceeded', 'The vault is full, has too many unfinished uploads, or the upload is no longer permitted.');
}

async function writePart(request: Request, env: ReadyEnv, identity: Identity, backup: BackupRow, index: number) {
  const expected = Math.min(PART_BYTES, backup.bytes - index * PART_BYTES);
  if (!/^application\/octet-stream$/i.test(request.headers.get('content-type') || '')) return invalid('Send an encrypted binary part.');
  const data = await boundedBody(request, expected);
  if (data.byteLength !== expected) return invalid('The encrypted part size does not match its reservation.');
  const claim = await env.DB.prepare(
    "UPDATE backups SET writes_in_progress = writes_in_progress + 1 WHERE id = ? AND state = 'uploading' AND abandon_requested = 0 AND writes_in_progress < 4 AND " + currentKey + ' AND ' + mutationGuard + ' RETURNING id',
  ).bind(backup.id, identity.account.id).first<{id: string}>();
  if (!claim) return reject(409, 'upload_closed', 'The upload is no longer open.');
  try {
    const key = partKey(backup, index);
    const written = await env.BACKUPS.put(key, data, { onlyIf: new Headers({ 'If-None-Match': '*' }) });
    if (!written) {
      const existing = await env.BACKUPS.get(key);
      if (!existing || existing.size !== expected) return reject(409, 'part_conflict', 'A different part already exists.');
      const request = new Request('https://local.invalid/', { method: 'POST', body: existing.body, duplex: 'half' } as RequestInit);
      const previous = await boundedBody(request, expected);
      if (previous.length !== data.length || !previous.every((byte, offset) => byte === data[offset])) return reject(409, 'part_conflict', 'A different part already exists.');
    }
    await env.DB.prepare('INSERT OR IGNORE INTO backup_parts VALUES (?, ?)').bind(backup.id, index).run();
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  } finally {
    await env.DB.prepare('UPDATE backups SET writes_in_progress = writes_in_progress - 1 WHERE id = ?').bind(backup.id).run();
  }
}

export async function backupRoute(request: Request, env: ReadyEnv, identity: Identity, vault: Vault, id?: string, operation?: string, part?: string) {
  if (!id) {
    if (request.method === 'POST') return reserve(request, env, identity, vault);
    if (request.method !== 'GET') return notFound();
    const unfinished = new URL(request.url).searchParams.get('state') === 'uploading';
    if (unfinished && vault.role === 'viewer') return forbidden();
    const { results } = unfinished
      ? await env.DB.prepare(
        "SELECT * FROM backups WHERE owner_id = ? AND state = 'uploading' AND (? = 'owner' OR creator_id = ?) ORDER BY created_at DESC",
      ).bind(vault.id, vault.role, identity.account.id).all<BackupRow>()
      : await env.DB.prepare("SELECT * FROM backups WHERE owner_id = ? AND state = 'ready' AND (? = 'owner' OR team_shared = 1) ORDER BY created_at DESC").bind(vault.id, vault.role).all<BackupRow>();
    return json({ backups: results.map(view) });
  }
  const backup = await env.DB.prepare('SELECT * FROM backups WHERE id = ? AND owner_id = ?').bind(id, vault.id).first<BackupRow>();
  if (!backup || (vault.role !== 'owner' && backup.team_shared !== 1)) return notFound();
  if (!operation && request.method === 'DELETE') {
    if (vault.role === 'viewer' || (vault.role !== 'owner' && backup.creator_id !== identity.account.id)) return forbidden();
    const abandoned = await env.DB.prepare(
      "UPDATE backups SET abandon_requested = 1 WHERE id = ? AND state = 'uploading' AND " + mutationGuard + ' RETURNING writes_in_progress',
    ).bind(backup.id, identity.account.id).first<{writes_in_progress: number}>();
    if (!abandoned) return reject(409, 'upload_closed', 'Only uncommitted uploads may be discarded.');
    if (abandoned.writes_in_progress) return reject(409, 'cleanup_pending', 'Retry after the upload stops.');
    await env.BACKUPS.delete(Array.from({ length: backup.part_count }, (_, index) => partKey(backup, index)));
    await env.DB.prepare('DELETE FROM backups WHERE id = ? AND abandon_requested = 1').bind(backup.id).run();
    return json({ discarded: true });
  }
  if (operation === 'complete' && request.method === 'POST') {
    if (vault.role === 'viewer' || (vault.role !== 'owner' && backup.creator_id !== identity.account.id)) return forbidden();
    if (backup.state === 'ready') return json(view(backup));
    const parts = await env.DB.prepare('SELECT COUNT(*) AS count FROM backup_parts WHERE backup_id = ?').bind(id).first<{count: number}>();
    if (parts?.count !== backup.part_count) return reject(409, 'missing_part', 'Upload all encrypted parts before completing the backup.');
    const completed = await env.DB.prepare(
      "UPDATE backups SET state = 'ready' WHERE id = ? AND abandon_requested = 0 AND writes_in_progress = 0 AND " + currentKey + ' AND ' + mutationGuard + ' RETURNING *',
    ).bind(backup.id, identity.account.id).first<BackupRow>();
    if (!completed) return reject(409, 'upload_busy', 'The upload is busy or no longer permitted.');
    return json(view(completed));
  }
  if (operation !== 'parts' || !part || !/^\d{1,3}$/.test(part) || Number(part) >= backup.part_count) return notFound();
  const index = Number(part);
  if (request.method === 'PUT') {
    if (vault.role === 'viewer' || (vault.role !== 'owner' && backup.creator_id !== identity.account.id)) return forbidden();
    return writePart(request, env, identity, backup, index);
  }
  if (request.method !== 'GET' || backup.state !== 'ready') return notFound();
  const object = await env.BACKUPS.get(partKey(backup, index));
  if (!object) return notFound();
  return new Response(object.body, {
    headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(object.size), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function deleteAccount(request: Request, env: ReadyEnv, identity: Identity) {
  if (Date.now() >= identity.freshUntil) return reject(403, 'reauth_required', 'Sign in again before deleting your account.');
  const { confirmation } = await bodyObject(request);
  if (confirmation !== 'DELETE ACCOUNT') return invalid('Confirm account deletion.');
  const id = identity.account.id;
  await env.DB.prepare('UPDATE accounts SET deleting_at = COALESCE(deleting_at, ?), active = 0 WHERE id = ?').bind(Date.now(), id).run();
  const pending = await env.DB.prepare('SELECT id FROM backups WHERE owner_id = ? AND writes_in_progress > 0 LIMIT 1').bind(id).first<{id: string}>();
  if (pending) return reject(409, 'cleanup_pending', 'An upload is finishing. Retry account deletion shortly.');
  // Each call does a bounded R2 cleanup pass. Retrying resumes from the same prefix.
  const objects = (await env.BACKUPS.list({ prefix: prefix(id), limit: 1000 })).objects;
  if (objects.length) await env.BACKUPS.delete(objects.map((object) => object.key));
  if ((await env.BACKUPS.list({ prefix: prefix(id), limit: 1 })).objects.length) {
    return reject(409, 'cleanup_pending', 'Some backup parts remain. Retry account deletion shortly.');
  }
  await env.DB.prepare(
    "UPDATE backups SET creator_id = '', idempotency_key = NULL WHERE creator_id = ? AND owner_id <> ?",
  ).bind(id, id).run();
  await env.DB.prepare('DELETE FROM accounts WHERE id = ? AND deleting_at IS NOT NULL').bind(id).run();
  return json({ deleted: true });
}

export async function requiredVault(env: ReadyEnv, identity: Identity, id: string) {
  const list = await vaults(env, identity);
  const vault = list.find((value) => value.id === id);
  if (vault) return vault;
  if (id === identity.account.id) return locked();
  return notFound();
}
