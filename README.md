# Tillgrove

[Private Windows beta guide](docs/private-beta.md). Use fictional records for testing.

A local-first Windows desktop app for small-business and personal finances, with workspace dashboards you can customize. Tillgrove is in private beta. Verify reports independently before relying on them for financial or tax decisions.

## Try it

After starting the app, create a PIN and choose **Explore sample data** to open an isolated sample workspace. Its numbers are fictional. Create a real workspace using **New workspace**, then switch between them using the workspace selector. Remove the sample from **Settings > Sample workspace**.

In your own workspace, Overview guides you through creating an account and recording your first transaction. You can reopen the quick guide in **Settings → Workspace**.

For your own workspace, onboarding asks what you use Tillgrove for, your priorities, currency, locale, timezone, and fiscal-year start. Priorities reorder the sidebar; all sections remain available. You can change them in Settings.

## Current features

- Multiple local workspaces, accounts and categories; income, expense and transfer entries.
- Account details, transaction corrections, budgets, recurring entries, invoices and bills.
- Dashboard and reports with CSV, Excel and PDF exports; local receipt attachments.
- PIN lock and optional Windows Hello where supported.

The app stores data locally. **The PIN locks the app; it does not encrypt the database or attachments.** Local backups are unencrypted. Restoring replaces the current workspaces and uses the PIN from the backup. Dashboard layout and Pip preferences are device-local and are not in the backup. New packaged installs use `%APPDATA%\Tillgrove`. Existing installs keep their current data folder. Cloud backup and sync are not available to customers. See [the assessment and roadmap](docs/product-assessment.md) for limitations and priorities.

Version 1 databases are not automatically migrated. This version stops without changing them; retain a backup and the earlier app until a tested migration is available.

## Set up from the repository

On Windows x64, install Node.js 22.12 or later and Git, then open PowerShell:

```powershell
git clone https://github.com/M-SAUD/Tillgrove.git
cd Tillgrove
npm ci
npm start
```

For this development branch, run `git switch trackbuddy/local-backup-cloud-foundation` after cloning if it is available on the remote. The first launch asks you to create an app PIN. Choose **Explore sample data** to try fictional records.

Run the project checks with:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

To test the packaged app on Windows, enable the test build and run Playwright:

```powershell
$env:E2E_BUILD = "1"
npm run package
npm run test:e2e
Remove-Item Env:E2E_BUILD
```

## Create a Windows installer

Use Windows x64 with Node.js and dependencies installed. Open a fresh PowerShell session, or remove `E2E_BUILD` if it was set for tests, then run:

```powershell
Remove-Item Env:E2E_BUILD -ErrorAction SilentlyContinue
npm run make
./scripts/verify-windows-package.ps1
```

Electron Forge creates a Squirrel Setup executable, full NUPKG and RELEASES manifest in `out/make/squirrel.windows/x64/`. The verifier checks package contents and prints the Setup SHA-256. A locally built installer is unsigned unless signing is configured. Public distribution requires the separate signing, clean-install and upgrade checks in the [Windows launch guide](docs/billing-and-windows-launch.md). The package identity and data directory are intentionally retained for upgrades.

Tillgrove shows a workspace recording streak based on the date a transaction was actually recorded in the workspace time zone. Reminders are optional, displayed inside the app while it is open, and stored on this device. Pip accessories and dashboard layouts are device-local. The database, attachments and local backups are unencrypted.

The renderer uses React and TypeScript with a restricted preload bridge to the Electron main process and SQLite.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), the [feature tracker](docs/feature-tracker.md), and the [release tracker](docs/release-tracker.md). Licensed under [MIT](LICENSE).

For online test accounts, paid feature status, and the steps to publish the signed beta and open-source the default branch, see the [desktop launch playbook](docs/desktop-launch-playbook.md).
