# Contributing

Thank you for helping improve Tillgrove. Keep changes focused and describe a bug with reproduction steps before proposing a large change. Treat people respectfully in issues and code review. Never include real financial records, PINs, credentials, private attachments, or customer data in issues, screenshots, logs, test fixtures, or pull requests. Report security problems privately using [SECURITY.md](SECURITY.md).

## Branch and pull request flow

1. Read [AGENTS.md](AGENTS.md), the [feature tracker](docs/feature-tracker.md), and the [release tracker](docs/release-tracker.md) before changing product behavior. Preserve offline local workflows and existing SQLite data, WAL files, attachments, authentication, backup formats, and Windows installer identity.
2. Fork the repository if you do not have write access. Create a short lived feature branch from the current integration branch; in the current review queue that is `tillgrove/release-readiness`. Do not commit directly to `main` or the integration branch.
3. Make the smallest change that solves the problem. Reuse existing services, schemas, and ledger calculations. Use fictional data and isolated test profiles. Add focused tests for changed behavior, especially financial calculations, validation, and data handling.
4. Open a pull request from your branch to `tillgrove/release-readiness` while that is the requested base. Include the purpose, user visible behavior, exact checks run and their results, screenshots for visual changes, data or migration effects, and known limits. Link related issues when applicable. A draft PR is fine while work is in progress; mark it ready for review when complete.
5. Respond to review comments and wait for the required checks. A maintainer reviews and merges accepted work into the integration branch. A separate maintainer pull request moves the reviewed release set to `main`. Check the current pull request's base branch because the release queue can change.

First contribution from a fork:

```powershell
git clone https://github.com/YOUR-GITHUB-USERNAME/Tillgrove.git
cd Tillgrove
git remote add upstream https://github.com/M-SAUD/Tillgrove.git
git fetch upstream
git switch --create feature/first-contribution upstream/tillgrove/release-readiness
```

Make a focused change, run the checks below, then commit and push the feature branch to your fork:

```powershell
git add README.md
git commit -m "Describe your change"
git push -u origin feature/first-contribution
```

Open a pull request on GitHub and choose `tillgrove/release-readiness` as the base. Replace the sample branch name and file path with your own. Do not commit directly to `main` or `tillgrove/release-readiness`.

The Windows GitHub Actions workflow runs on pull requests and pushes to `main`. It runs `npm ci`, type checking, lint, unit tests, the production build, packaged app Playwright tests, an unsigned Windows installer build, and package verification. Passing CI does not approve a merge or publish an installer. Merges to protected release branches, signing enrollment, production service changes, and public releases require maintainer or owner authorization.

## Local development and checks

Use Windows x64 with Node.js 22.12 or later. Run `npm ci`, then `npm start` to launch the app.

Before opening a pull request, run:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

For desktop flow changes, build the unpacked app and run Playwright:

```powershell
$env:E2E_BUILD = "1"
npm run package
npm run test:e2e
Remove-Item Env:E2E_BUILD
```

Playwright launches the packaged `Tillgrove.exe` directly with a temporary user data directory. These scenarios cover app workflows such as setup, local records, backup and restore. They do not install the Setup executable or test an in place upgrade; those remain separate release checks. The test cases are maintained in `tests/e2e/packaged.spec.ts`. Playwright runs the authored cases; it does not create them.

When changing `cloud/` or its desktop integration, also run the Worker suite:

```powershell
npx vitest run --config cloud/vitest.config.ts
```

Record exact results in the pull request. Do not claim a check passed if it was not run. Add regression tests with behavior changes. Use reversible migrations and representative fictional fixtures. Do not delete or reset user data as an upgrade shortcut; leave unsupported databases intact. Ask the owner before changing financial semantics, retention, paid features, installer identity, or signing choices. Keep review work on its branch and do not merge or publish a release without explicit authorization.

## Merge conflicts

A merge conflict happens when the feature branch and its base changed the same or overlapping lines and Git cannot safely choose a result. It does not mean GitHub merged the code, and it does not mean the project is broken. Update your feature branch from the latest integration branch, resolve the marked sections, run the relevant checks, and push the fix:

```powershell
git fetch upstream
git merge upstream/tillgrove/release-readiness
```

Open the conflicted files and resolve each `<<<<<<<`, `=======`, and `>>>>>>>` section. Keep the intended behavior from both sides where possible, remove the markers, then run checks and commit the resolution. For conflicts in financial calculations, database migrations, authentication, backups, or installer identity, stop and ask a maintainer to review the intended behavior before resolving them.

The maintainer should merge accepted contribution PRs into `tillgrove/release-readiness` after review and checks pass. A separate, reviewed maintainer PR then merges the release set from `tillgrove/release-readiness` into `main`. Merging a contribution PR does not publish a Windows release; publication is a separate owner-approved process.

## Release boundary

Contributors submit source changes through pull requests; they do not publish installers as part of ordinary code review. A Windows release needs a versioned tested commit, the approved publisher and signing setup, a signed and timestamped installer, clean install and upgrade checks, a draft GitHub prerelease with checksum and release notes, and owner approval before publication. Follow the [Windows launch playbook](docs/desktop-launch-playbook.md) and release tracker for current gates. Contributions are submitted under the repository's MIT license.
