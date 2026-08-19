# Arham Ledger

A Windows-first, offline personal and business accounting desktop application. It uses balanced double-entry journals as its source of truth, stores each profile locally in SQLite, and keeps filesystem and authentication privileges in Electron's main process.

## Development

Use Node 24 and install the exact lockfile:

```powershell
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Run locally with `npm start`. Create the hardened Windows package with `npm run package`, or the Squirrel installer with `npm run make`.

Packaged E2E tests require a dedicated test package because production releases disable Electron's CLI inspector fuse:

```powershell
$env:E2E_BUILD='1'
npm run package
npm run test:e2e
Remove-Item Env:E2E_BUILD
```

Never distribute an `E2E_BUILD=1` package. Re-run `npm run package` or `npm run make` without that variable for release artifacts.

## Security model

- The renderer is sandboxed, context-isolated, and has no Node integration.
- A typed preload bridge exposes only validated operations; IPC sender origins are checked.
- Packaged content is served locally at `https://elite-auto-care-ledger.invalid`, with host and path restrictions.
- PIN verifiers use salted `scrypt` and timing-safe comparison with escalating retry delay.
- Windows Hello uses Chromium WebAuthn and main-process assertion verification; PIN is always retained as fallback.
- Attachments are copied to managed app storage under generated names.

This access lock does not encrypt the SQLite file at rest. Backup/restore, cloud sync, statement import, partial payments, inventory, and multi-user access are intentionally outside this release.

See [the dependency baseline](docs/dependency-baseline.md) for pinned versions and the SQLite compatibility decision.
