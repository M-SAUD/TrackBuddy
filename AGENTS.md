# TrackBuddy repository guidance

TrackBuddy is a local-first Windows desktop finance tracker. Electron's main process owns SQLite, attachment files, authentication, and backups. The React renderer reaches those features through the preload bridge and validated IPC. The Cloudflare Worker in `cloud/` supports private backup development. The public Astro marketing site lives in a separate repository and its redesign is paused.

## Work here

- Start with `docs/release-tracker.md` for current scope and `docs/feature-tracker.md` for product decisions. Use `CONTRIBUTING.md` for checks and `SECURITY.md` for private reporting.
- Keep each change focused. Trace the normal user entry point and reuse the existing services, shared schemas, and ledger calculations.
- Protect the existing SQLite data, WAL, attachments, authentication, and Windows installer identity. Prefer a verified reversible migration with representative fictional fixtures. Leave unsupported databases intact.
- Keep local workflows usable offline and free. Describe the PIN as an app lock. Local ledger files are unencrypted. Cloud sign-in, billing, and team access require separate verification before release.
- Use fictional fixtures, isolated data directories, and test accounts. Keep actual financial records, credentials, and sensitive audit evidence out of Git and public issues.
- Verify changes with type checking, lint, unit tests, and the build. For desktop changes run the packaged Playwright tests on Windows. Run the Worker suite when changing the Worker or its desktop integration.
- Update the tracker with what passed, what remains open, and the exact decision or external input when work is blocked.

## Decisions and boundaries

- Ask before changing financial semantics, retention, paid features, installer identity, or signing choices. Continue independent app work while a decision is pending.
- Keep v1 migration validation deferred until reopened. Preserve the current behavior that leaves older data intact.
- Keep the landing site source and deployment paused until the owner requests a redesign.
- Keep paid cloud and live shared ledger workspaces disabled for customer use. Leave the payment gateway choice with the owner.
- Keep review work on its branch. Merges, public installer releases, signing enrollment, and production service changes require explicit authorization.
