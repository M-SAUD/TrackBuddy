# TrackBuddy cloud backup private beta

The Worker implements private test entitlements for Individual and Business. The sample is disabled by default. Run the SQL and Worker tests locally with fictional data.

```sh
npm ci --prefix cloud
npx vitest run --config cloud/vitest.config.ts
```

## Configuration

Use a dedicated test hostname and private R2 bucket. Apply all D1 migrations in order. Set the Access team domain and application audience. Protect only `/v1/desktop/authorize` with a Cloudflare Access application using email one-time PIN and an explicit tester allowlist. Configure a short Access application session for account deletion reauthentication. Leave the session exchange and API routes outside the Access browser cookie requirement. Those routes use a one-time verifier exchange and expiring bearer sessions. Set `TRACKBUDDY_CLOUD_URL` to the HTTPS API origin before launching the packaged desktop app. Approve testers in D1 with stable URL-safe account IDs and lowercased email. Grant a plan using `plan`, `active`, and `seats`. Set `PRIVATE_BETA_ENABLED` to `true` only after verifying the staged configuration. Keep production disabled until the client integration and independent review are complete.

## Backup protocol

- Desktop authorization uses a 90-second single-use code bound to the SHA-256 challenge. The browser returns it through `trackbuddy://cloud-auth`. The desktop submits the verifier to `POST /v1/desktop/session` and stores the returned session token in the main process. Session expiry is an epoch-millisecond timestamp.
- `GET /v1/account` returns account status, plan, quota, part size, and null retention days. `GET /v1/vaults` lists accessible active vaults with role and vault kind.
- `POST /v1/vaults/:vaultId/backups` reserves total ciphertext bytes and part count. Pass a stable, random `idempotencyKey` across reservation retries. The server allows up to 1,000,000,000 encrypted bytes in total per vault, including reservations. Store opaque bytes through `PUT .../:id/parts/:index`. Parts are zero-based, exactly 8 MiB except the last, and sent as `application/octet-stream`. Retrying the same bytes succeeds. Replacing a previously accepted part fails. `POST .../:id/complete` publishes a snapshot after all part receipts exist.
- `GET /v1/vaults/:vaultId/backups` lists committed snapshots. Download using `GET .../:id/parts/:index`. Use `?state=uploading` to find recoverable reservations. An owner or the creating editor can discard a partial upload with `DELETE .../:id`. Deletion of a committed snapshot requires account deletion. Cancellation makes backup access unavailable until reactivation.
- `DELETE /v1/account` requires a JSON confirmation of `DELETE ACCOUNT` and a sign-in assertion issued within the last five minutes. Requesting deletion locks the account and makes its vault inaccessible. Retry with a fresh sign-in if the server reports pending cleanup. Completion requires an empty R2 prefix and removes account metadata and sessions. The service can still process a transfer that was already in flight at revocation.

## Team authorization

A Business owner pays for their own seat and reserves each invited seat. The approved recipient accepts their invitation using `POST /v1/team/:vaultId/accept`. Owners can list, invite, change roles, and remove members through `/v1/team/:vaultId/members`. Recipients can list pending invitations through `GET /v1/team/invitations`. Invitations expire after seven days. Editors can upload and restore. Viewers can restore. The `key` routes carry only client-encrypted wrapping material. The client must authenticate the recipient public key and validate the key version before encrypting. Removing a member marks rotation required. The current beta rotation procedure clears existing grants, then the owner reissues invitations with the next version of the key. As with any client-side backup, revocation cannot recall previously downloaded copies.

## Future roadmap: shared workspace API

Live workspace collaboration is deferred. Leave `SHARED_WORKSPACES_ENABLED=false` in staging and production. The experimental API requires both `PRIVATE_BETA_ENABLED` and `SHARED_WORKSPACES_ENABLED` are true. It requires an active Business vault. Owners and accepted editors can write, and accepted viewers can read. Membership must carry the current encrypted key grant. Owner cancellation locks the API and reactivation restores access. Owner account deletion removes the vault's workspace records.

- `GET /v1/vaults/:vaultId/workspaces` returns `{workspaces: [{id, revision, keyVersion, updatedAt}]}`.
- `POST /v1/vaults/:vaultId/workspaces` accepts `{ciphertext, keyVersion}` and returns metadata with revision 1.
- `GET /v1/vaults/:vaultId/workspaces/:id` returns metadata and the encrypted payload.
- `PUT /v1/vaults/:vaultId/workspaces/:id` accepts `{ciphertext, keyVersion, expectedRevision}` and returns updated metadata. If another writer has advanced the revision, return `409 stale_workspace`. The client should reload and reconcile edits before it retries.
- The service stores ciphertext as canonical unpadded base64url. Experimental API limits are 256 KiB of ciphertext per workspace and 20 workspaces per vault. The server cannot verify encryption, so clients must encrypt on-device before sending any data.
- Team key rotation suspends writes. After rotation, the owner can fetch an older encrypted revision and re-encrypt it under the new key. Members regain access once the workspace uses the new epoch and their current key invitation is accepted.

The workspace API stores the current revision only. Cloud backups are separate and their retention is independent. Append-only workspace audit history and revision recovery remain pending. Desktop synchronization, client conflict handling, key sharing, and Cloudflare staging verification also remain pending.

## Remaining before live use

The mock R2 tests and SQLite migration tests do not exercise network interruption or provider lifecycle behavior. An abrupt Worker termination during a storage write may leave a persistent write reservation. While that reservation remains, cleanup fails closed. Add recovery reconciliation and verify hard interruptions on the Cloudflare staging deployment before accepting customer data. Real payments, billing-driven seat changes, an operator control plane, and independent security review remain pending. Do not enable customer-facing team access until the client implements and verifies key exchange, rotation, and recovery. Use test accounts and fictional data. Access provider logs may have their own retention policy and are managed outside the backup API.

References: [Cloudflare Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/), [D1 database API](https://developers.cloudflare.com/d1/worker-api/d1-database/).
