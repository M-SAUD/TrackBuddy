import { requiredVault } from './backups';
import { bodyObject, forbidden, invalid, json, locked, notFound, reject, type Identity, type ReadyEnv } from './http';

function emailAddress(value: unknown) {
  if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return invalid('Enter a valid email address.');
  return value.trim().toLowerCase();
}

export async function teamRoute(request: Request, env: ReadyEnv, identity: Identity) {
  const actor = identity.account.id;
  const path = new URL(request.url).pathname;
  if (path === '/v1/team/invitations' && request.method === 'GET') {
    const { results } = await env.DB.prepare(
      "SELECT owner_id AS vaultId, role, expires_at AS expiresAt, m.key_version AS keyVersion FROM vault_members m JOIN accounts a ON a.id = m.owner_id "
      + "WHERE m.member_id = ? AND m.expires_at > ? AND a.approved = 1 AND a.plan = 'business' AND a.active = 1 AND a.deleting_at IS NULL",
    ).bind(actor, Date.now()).all();
    return json({ invitations: results });
  }
  const match = path.match(/^\/v1\/team\/([A-Za-z0-9_-]{1,100})\/(members|key|accept|rotate)(?:\/([A-Za-z0-9_-]{1,100}))?$/);
  if (!match?.[1]) return notFound();
  const [, owner, action, member] = match;
  if (!owner) return notFound();

  if (action === 'accept' && request.method === 'POST' && !member) {
    const accepted = await env.DB.prepare(
      "UPDATE vault_members SET expires_at = NULL WHERE owner_id = ? AND member_id = ? AND expires_at > ? "
      + "AND EXISTS (SELECT 1 FROM accounts a WHERE a.id = owner_id AND a.plan = 'business' AND a.approved = 1 AND a.active = 1 AND a.deleting_at IS NULL AND a.rotation_required = 0 AND a.key_version = vault_members.key_version) "
      + "AND EXISTS (SELECT 1 FROM accounts a WHERE a.id = member_id AND a.approved = 1 AND a.deleting_at IS NULL) RETURNING role",
    ).bind(owner, actor, Date.now()).first<{role: string}>();
    return accepted ? json(accepted) : notFound();
  }

  const vault = await requiredVault(env, identity, owner);
  if (vault.kind !== 'team') return locked();

  if (action === 'key' && request.method === 'GET' && !member && vault.role !== 'owner') {
    const wrapped = await env.DB.prepare(
      "SELECT wrapped_key AS wrappedKey, key_version AS keyVersion FROM vault_members WHERE owner_id = ? AND member_id = ? AND expires_at IS NULL",
    ).bind(owner, actor).first();
    return wrapped ? json(wrapped) : notFound();
  }
  if (vault.role !== 'owner') return forbidden();
  if (action === 'key' && request.method === 'GET' && !member) {
    const settings = await env.DB.prepare('SELECT key_version AS keyVersion, rotation_required AS rotationRequired FROM accounts WHERE id = ?').bind(owner).first();
    return settings ? json(settings) : notFound();
  }
  if (action === 'members' && request.method === 'GET' && !member) {
    const { results } = await env.DB.prepare(
      'SELECT a.id, a.email, m.role, m.expires_at AS expiresAt FROM vault_members m JOIN accounts a ON a.id = m.member_id WHERE m.owner_id = ? AND (m.expires_at IS NULL OR m.expires_at > ?) ORDER BY a.email',
    ).bind(owner, Date.now()).all();
    return json({ members: results });
  }
  if (action === 'members' && request.method === 'POST' && !member) {
    const { email, role, wrappedKey, keyVersion } = await bodyObject(request);
    const target = emailAddress(email);
    if (role !== 'editor' && role !== 'viewer') return invalid('Choose a team role.');
    if (typeof wrappedKey !== 'string' || !/^[A-Za-z0-9_-]{32,2048}$/.test(wrappedKey) ||
        typeof keyVersion !== 'number' || !Number.isSafeInteger(keyVersion) || keyVersion < 1) return invalid('Provide the encrypted team key.');
    const now = Date.now();
    await env.DB.prepare('DELETE FROM vault_members WHERE owner_id = ? AND expires_at <= ?').bind(owner, now).run();
    const added = await env.DB.prepare(
      "INSERT INTO vault_members (owner_id, member_id, role, expires_at, wrapped_key, key_version) "
      + "SELECT a.id, target.id, ?, ?, ?, a.key_version FROM accounts a JOIN accounts target ON target.email = ? "
      + "WHERE a.id = ? AND a.active = 1 AND a.approved = 1 AND a.plan = 'business' AND a.deleting_at IS NULL AND a.rotation_required = 0 AND a.key_version = ? "
      + "AND target.id <> a.id AND target.approved = 1 AND target.deleting_at IS NULL "
      + "AND 1 + (SELECT COUNT(*) FROM vault_members m WHERE m.owner_id = a.id AND (m.expires_at IS NULL OR m.expires_at > ?)) < a.seats "
      + "ON CONFLICT DO NOTHING RETURNING member_id AS id, role, expires_at AS expiresAt",
    ).bind(role, now + 7 * 24 * 60 * 60 * 1000, wrappedKey, target, owner, keyVersion, now).first();
    return added ? json(added, 201) : reject(409, 'invitation_unavailable', 'The invitation could not be reserved. Check seats, membership, and key status.');
  }
  if (action === 'members' && request.method === 'PATCH' && member) {
    const { role } = await bodyObject(request);
    if (role !== 'editor' && role !== 'viewer') return invalid('Choose a team role.');
    const updated = await env.DB.prepare(
      "UPDATE vault_members SET role = ? WHERE owner_id = ? AND member_id = ? AND (expires_at IS NULL OR expires_at > ?) "
      + "AND EXISTS (SELECT 1 FROM accounts WHERE id = ? AND active = 1 AND plan = 'business' AND deleting_at IS NULL) RETURNING role",
    ).bind(role, owner, member, Date.now(), owner).first();
    return updated ? json(updated) : notFound();
  }
  if (action === 'members' && request.method === 'DELETE' && member) {
    const removed = await env.DB.prepare(
      "DELETE FROM vault_members WHERE owner_id = ? AND member_id = ? AND EXISTS (SELECT 1 FROM accounts WHERE id = ? AND active = 1 AND plan = 'business' AND deleting_at IS NULL) RETURNING member_id",
    ).bind(owner, member, owner).first();
    return removed ? json({ removed: true }) : notFound();
  }
  if (action === 'rotate' && request.method === 'POST' && !member) {
    // Existing encrypted membership keys cannot be guessed or regenerated by the service.
    // Rotate by clearing grants and requiring the owner to invite recipients again with new wrapped keys.
    const rotated = await env.DB.prepare(
      "UPDATE accounts SET rotation_required = 0 WHERE id = ? AND active = 1 AND plan = 'business' AND deleting_at IS NULL AND rotation_required = 1 "
      + "AND NOT EXISTS (SELECT 1 FROM vault_members WHERE owner_id = accounts.id) RETURNING key_version AS keyVersion",
    ).bind(owner).first();
    return rotated ? json(rotated) : reject(409, 'rotation_pending', 'Remove existing member grants before enabling the next key.');
  }
  return notFound();
}
