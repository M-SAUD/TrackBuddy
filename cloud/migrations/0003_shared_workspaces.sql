CREATE TABLE shared_workspaces (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  ciphertext TEXT NOT NULL CHECK (length(ciphertext) BETWEEN 22 AND 349526),
  key_version INTEGER NOT NULL CHECK (key_version > 0),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision BETWEEN 1 AND 9007199254740991),
  updated_at TEXT NOT NULL
);

CREATE INDEX shared_workspaces_owner ON shared_workspaces(owner_id);
