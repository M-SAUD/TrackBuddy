# TrackBuddy

A local-first desktop app for understanding personal and business income, expenses, and account balances. TrackBuddy is in development; verify reports independently before relying on them for financial or tax decisions.

## Try it

After starting the app, create a PIN and choose **Explore sample data** to open an isolated sample workspace. Its numbers are fictional. Create a real workspace using **New workspace**, then switch between them using the workspace selector. Remove the sample from **Settings > Sample workspace**.

For your own workspace, onboarding asks what you use TrackBuddy for, your priorities, currency, locale, timezone, and fiscal-year start. Priorities reorder the sidebar; all sections remain available. You can change them in Settings.

## Current features

- Multiple local workspaces, accounts and categories; income, expense and transfer entries.
- Account details, transaction corrections, budgets, recurring entries, invoices and bills.
- Dashboard and reports with CSV, Excel and PDF exports; local receipt attachments.
- PIN lock and optional Windows Hello where supported.

The app stores data locally. **The PIN locks the application; it does not encrypt the database or attachments.** Use Settings to create a local backup of all workspaces and attachments. The backup is not encrypted; store it securely. Restoring replaces current data and uses the PIN from the backup. Backups include the database and referenced attachments, but not onboarding preferences stored in browser storage. A pre-restore copy remains under the application data directory, typically `%APPDATA%/Arham Ledger` for packaged Windows installs. Cloud backup and sync are not yet available. See [the assessment and roadmap](docs/product-assessment.md) for limitations and priorities.

Version 1 databases are not automatically migrated. This version stops without changing them; retain a backup and the earlier app until a tested migration is available.

## Development

Requires Node.js 22.12 or newer and npm. The packaged release configuration currently targets Windows.

```sh
npm ci
npm start
npm run typecheck
npm run lint
npm test
npm run build
npm run package
npm run test:e2e
```

The packaged end-to-end test requires a special test build first: in PowerShell run `$env:E2E_BUILD="1"; npm run package`, then `npm run test:e2e`. Do not distribute this test build. Electron Forge packages the desktop app. The renderer uses React and TypeScript, with a restricted preload bridge to the Electron main process and a local SQLite database via Node's `node:sqlite`.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), the [feature tracker](docs/feature-tracker.md), and the [release tracker](docs/release-tracker.md). Licensed under [MIT](LICENSE).
