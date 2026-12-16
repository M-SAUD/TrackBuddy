ALTER TABLE accounts ADD COLUMN access_subject TEXT;
ALTER TABLE accounts ADD COLUMN plan TEXT NOT NULL DEFAULT 'none' CHECK (plan IN ('none', 'individual', 'business'));
ALTER TABLE accounts ADD COLUMN active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1));
ALTER TABLE accounts ADD COLUMN seats INTEGER NOT NULL DEFAULT 1 CHECK (seats BETWEEN 1 AND 100);
ALTER TABLE accounts ADD COLUMN deleting_at INTEGER;

CREATE TABLE desktop_codes (
  digest TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  fresh_until INTEGER NOT NULL
);

CREATE TABLE desktop_sessions (
  digest TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  fresh_until INTEGER NOT NULL
);

CREATE INDEX desktop_codes_expiry ON desktop_codes(expires_at);
CREATE INDEX desktop_sessions_expiry ON desktop_sessions(expires_at);

CREATE TABLE vault_members (
  owner_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('editor', 'viewer')),
  expires_at INTEGER,
  PRIMARY KEY (owner_id, member_id),
  CHECK (owner_id <> member_id)
);

CREATE TABLE backups (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  creator_id TEXT NOT NULL,
  bytes INTEGER NOT NULL CHECK (bytes BETWEEN 1 AND 1000000000),
  part_count INTEGER NOT NULL CHECK (part_count BETWEEN 1 AND 120),
  created_at TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'uploading' CHECK (state IN ('uploading', 'ready')),
  idempotency_key TEXT,
  UNIQUE(owner_id, creator_id, idempotency_key)
);

CREATE INDEX backups_owner ON backups(owner_id);
CREATE INDEX vault_members_member ON vault_members(member_id);
ALTER TABLE backups ADD COLUMN writes_in_progress INTEGER NOT NULL DEFAULT 0 CHECK (writes_in_progress >= 0);
CREATE TABLE backup_parts (
  backup_id TEXT NOT NULL REFERENCES backups(id) ON DELETE CASCADE,
  part_index INTEGER NOT NULL CHECK (part_index BETWEEN 0 AND 119),
  PRIMARY KEY (backup_id, part_index)
);
ALTER TABLE accounts ADD COLUMN key_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE accounts ADD COLUMN rotation_required INTEGER NOT NULL DEFAULT 0 CHECK (rotation_required IN (0, 1));
ALTER TABLE vault_members ADD COLUMN wrapped_key TEXT;
ALTER TABLE vault_members ADD COLUMN key_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE backups ADD COLUMN key_version INTEGER NOT NULL DEFAULT 1;
CREATE TRIGGER rotate_vault_key_on_revocation AFTER DELETE ON vault_members
WHEN OLD.expires_at IS NULL
BEGIN
  UPDATE accounts SET key_version = key_version + 1, rotation_required = 1
  WHERE id = OLD.owner_id AND rotation_required = 0 AND deleting_at IS NULL;
END;
ALTER TABLE backups ADD COLUMN abandon_requested INTEGER NOT NULL DEFAULT 0 CHECK (abandon_requested IN (0, 1));
ALTER TABLE backups ADD COLUMN team_shared INTEGER NOT NULL DEFAULT 0 CHECK (team_shared IN (0, 1));
