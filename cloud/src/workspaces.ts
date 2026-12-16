import { bodyObject, forbidden, invalid, json, locked, notFound, reject, type Identity, type ReadyEnv } from './http';

const maxCiphertextBytes = 256 * 1024;
const maxCiphertextChars = Math.ceil(maxCiphertextBytes * 4 / 3);
const maxWorkspaces = 20;

interface VaultAccess {
  role: 'owner' | 'editor' | 'viewer';
  keyVersion: number;
  rotationRequired: number;
}
interface WorkspaceMetadata { id: string; revision: number; keyVersion: number; updatedAt: string }
interface WorkspaceRevision extends WorkspaceMetadata { ciphertext: string }
const metadata = 'w.id, w.revision, w.key_version AS keyVersion, w.updated_at AS updatedAt';

const paidBusinessOwner =
  "owner.approved = 1 AND owner.active = 1 AND owner.plan = 'business' AND owner.deleting_at IS NULL";
const approvedActor = 'actor.approved = 1 AND actor.deleting_at IS NULL';
const activeMember = 'm.member_id = actor.id AND m.expires_at IS NULL';
const currentMember = activeMember + ' AND m.key_version = owner.key_version AND m.wrapped_key IS NOT NULL';
const readable =
  "EXISTS (SELECT 1 FROM accounts owner JOIN accounts actor ON actor.id = ? "
  + "WHERE owner.id = w.owner_id AND " + paidBusinessOwner + ' AND ' + approvedActor
  + " AND (owner.id = actor.id OR (owner.rotation_required = 0 AND w.key_version = owner.key_version "
  + "AND EXISTS (SELECT 1 FROM vault_members m WHERE m.owner_id = owner.id AND " + currentMember + '))))';
const writable =
  paidBusinessOwner + ' AND ' + approvedActor + ' AND owner.rotation_required = 0 AND owner.key_version = ? '
  + "AND (owner.id = actor.id OR EXISTS (SELECT 1 FROM vault_members m WHERE m.owner_id = owner.id "
  + "AND " + currentMember + " AND m.role = 'editor'))";

function validKeyVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function validCiphertext(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 22 || value.length > maxCiphertextChars ||
      value.length % 4 === 1 || !/^[A-Za-z0-9_-]+$/.test(value)) return false;
  const remainder = value.length % 4;
  // Reject alternate spellings with nonzero unused bits in the final character.
  if (remainder === 2 && !/[AQgw]$/.test(value)) return false;
  if (remainder === 3 && !/[AEIMQUYcgkosw048]$/.test(value)) return false;
  return true;
}

async function access(env: ReadyEnv, identity: Identity, owner: string) {
  const actor = identity.account.id;
  const row = await env.DB.prepare(
    "SELECT CASE WHEN owner.id = actor.id THEN 'owner' ELSE m.role END AS role, owner.key_version AS keyVersion, "
    + 'owner.rotation_required AS rotationRequired FROM accounts owner JOIN accounts actor ON actor.id = ? '
    + 'LEFT JOIN vault_members m ON m.owner_id = owner.id AND ' + activeMember
    + ' WHERE owner.id = ? AND ' + paidBusinessOwner + ' AND ' + approvedActor
    + ' AND (owner.id = actor.id OR m.member_id IS NOT NULL)',
  ).bind(actor, owner).first<VaultAccess>();
  if (row) return row;
  return actor === owner ? locked() : notFound();
}

export async function sharedWorkspaceRoute(request: Request, env: ReadyEnv, identity: Identity, owner: string, id?: string) {
  const actor = identity.account.id;
  const grant = await access(env, identity, owner);

  if (request.method === 'GET') {
    if (id) {
      const row = await env.DB.prepare(
        'SELECT ' + metadata + ', w.ciphertext FROM shared_workspaces w WHERE w.owner_id = ? AND w.id = ? AND ' + readable,
      ).bind(owner, id, actor).first<WorkspaceRevision>();
      return row ? json(row) : notFound();
    }
    const { results } = await env.DB.prepare(
      'SELECT ' + metadata + ' FROM shared_workspaces w WHERE w.owner_id = ? AND ' + readable + ' ORDER BY w.updated_at DESC, w.id',
    ).bind(owner, actor).all<WorkspaceMetadata>();
    return json({ workspaces: results });
  }

  if ((!id && request.method !== 'POST') || (id && request.method !== 'PUT')) return notFound();
  if (grant.role === 'viewer') return forbidden();
  const { ciphertext, keyVersion, expectedRevision } = await bodyObject(request, maxCiphertextChars + 256);
  if (!validCiphertext(ciphertext) || !validKeyVersion(keyVersion)) return invalid('Provide an encrypted workspace of up to 256 KiB and its key version.');
  if (grant.rotationRequired || keyVersion !== grant.keyVersion) return reject(409, 'workspace_key_changed', 'Update the workspace encryption key before saving.');
  const now = new Date().toISOString();

  if (!id) {
    const created = await env.DB.prepare(
      'INSERT INTO shared_workspaces (id, owner_id, ciphertext, key_version, updated_at) '
      + 'SELECT ?, owner.id, ?, owner.key_version, ? FROM accounts owner JOIN accounts actor ON actor.id = ? '
      + 'WHERE owner.id = ? AND ' + writable
      + ' AND (SELECT COUNT(*) FROM shared_workspaces WHERE owner_id = owner.id) < ? '
      + 'RETURNING id, revision, key_version AS keyVersion, updated_at AS updatedAt',
    ).bind(crypto.randomUUID(), ciphertext, now, actor, owner, keyVersion, maxWorkspaces).first<WorkspaceMetadata>();
    if (created) return json(created, 201);
    await access(env, identity, owner);
    return reject(409, 'workspace_unavailable', 'The workspace limit was reached or access changed. Refresh and try again.');
  }

  if (!validKeyVersion(expectedRevision)) return invalid('Provide the workspace revision you edited.');
  const changed = await env.DB.prepare(
    'UPDATE shared_workspaces SET ciphertext = ?, key_version = ?, updated_at = ?, revision = revision + 1 '
      + 'WHERE id = ? AND owner_id = ? AND revision = ? '
      + 'AND EXISTS (SELECT 1 FROM accounts owner JOIN accounts actor ON actor.id = ? WHERE owner.id = shared_workspaces.owner_id AND '
      + writable + ' AND (owner.id = actor.id OR shared_workspaces.key_version = owner.key_version)) '
      + 'RETURNING id, revision, key_version AS keyVersion, updated_at AS updatedAt',
  ).bind(ciphertext, keyVersion, now, id, owner, expectedRevision, actor, keyVersion).first<WorkspaceMetadata>();
  if (changed) return json(changed);

  const exists = await env.DB.prepare(
    'SELECT w.id FROM shared_workspaces w WHERE w.id = ? AND w.owner_id = ? AND ' + readable,
  ).bind(id, owner, actor).first();
  return exists ? reject(409, 'stale_workspace', 'The workspace changed. Reload it before saving.') : notFound();
}
