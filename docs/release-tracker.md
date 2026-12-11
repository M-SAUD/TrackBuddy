# TrackBuddy release tracker

Use [AGENTS.md](../AGENTS.md) and the [desktop goal prompt](app-goal-prompt.md) when taking the next app module.

## Completed in this change

- [x] Stop destructive v1 reset and preserve database and attachments.
- [x] Add personal/business setup, priority selection, and regional inputs for the first workspace.
- [x] Add a separate sample workspace with explicit removal.
- [x] Add TrackBuddy mascot, visible naming, MIT license, and contributor/security documentation.
- [x] Document product gaps, monetization hypotheses, and roadmap.

## Pricing and feature decisions

- [x] Record the free local-use policy and USD 9/month Individual and USD 15/user/month Business plans.
- [x] Create the [feature tracker](feature-tracker.md) for Free and Paid decisions.
- [ ] Decide the tier for each feature marked Undecided.
- [ ] Choose a payment gateway. See the [billing and Windows launch guide](billing-and-windows-launch.md).
- [ ] Validate storage, email, payment, and support costs before offering subscriptions.

## Current module: workspace regional settings

- [x] First and additional workspaces accept valid locale and time zone settings, show actionable errors for invalid entries, and create no partial workspace on validation failure. Existing workspaces remain unchanged.
- Dependency: shared workspace validation, creation IPC, and SQLite transaction. Whole-app locale formatting remains open.
- Validation (2026-12-04): `npm run typecheck`, `npm run lint`, `npm test` (39 tests), `npm run build`, `E2E_BUILD=1 npm run package` (PowerShell environment variable), and `npm run test:e2e` (4 packaged Windows tests) passed. The first E2E run exposed an incorrect test selector; the corrected full suite passed. Build reports a large renderer chunk warning.
- Audit: validation occurs before writes; no migration, deletion, ledger calculation, or installer identity changes. Errors use an alert for assistive technology. Existing regional display is not consistently applied throughout the app. This development package is not a signed public release; additional Windows recovery, independent accounting and accessibility reviews, and signing/upgrade verification remain open.

## Current module: dashboard accessibility and desktop visual refresh

- [x] Dashboard date controls are keyboard-operable, chart values are available as text, all currencies remain separately visible, and loading or errors do not present invented totals.
- [x] Refresh shared desktop surfaces with rounded controls and focus states; verify dashboard text and selected controls for contrast in each theme, reduced motion, and normal/minimum window sizes.
- Dependency: renderer dashboard, preload and reports IPC, existing ledger calculations; no financial semantics or schema changes. Independent accounting and full accessibility review remain separate.
- Validation (2026-12-04): `npm run typecheck`, `npm run lint`, `npm test` (39 tests), `npm run build`, `$env:E2E_BUILD='1'; npm run package`, and `npm run test:e2e` (4 tests) passed. The first unit run timed out in the existing cloud snapshot test under concurrent checks; a standalone full rerun passed. Build retains the large renderer chunk warning.
- Audit: dashboard values use existing report calculations and currencies remain separate; no changes to SQLite, backups, attachments, authentication, or installer identity. The packaged development test covers representative keyboard and contrast cases, not a full screen-reader or accessibility audit. Additional Windows recovery, independent accounting and accessibility reviews, signing and upgrade verification remain open.

## Citrus theme and desktop demo

- Acceptance: select Citrus in Appearance, reopen the app with the same theme, and read the dashboard at desktop and narrow widths. Capture the offline expense workflow with fictional data for the marketing site. Depends on the existing device theme preference.
- [x] Citrus persists after PIN unlock on relaunch. The local site preview includes a 13.8-second captioned recording of a fictional purchase and its balance change.
- Verification: desktop typecheck, lint, build, Windows development packaging and all four packaged tests passed. All 39 unit tests passed with `npm test -- --maxWorkers=1` after two default runs timed out in the existing cloud snapshot test. The Astro build generated six pages. Verified playback, captions, scroll effects, reduced motion and horizontal fit in Chrome at 1280px and 390px. Public deployment and signed installer release remain pending.

## Wallet mascot

- [x] Show three hand-drawn SVG expressions during setup and a decorative wallet beside empty-state guidance. Verify onboarding and an empty workspace in the packaged Windows app. Depends only on renderer components. See the [expression sheet](buddy-expressions.svg).
- Passed typecheck, lint, 39 unit tests, build, Windows development packaging and all four packaged end-to-end tests. Inspected the packaged onboarding and empty-workspace screenshots.

## Current module: monetary locale display

- [x] Monetary values and chart tooltips follow the selected workspace locale, including after switching workspaces. Invalid historical locales fall back safely. Ledger values remain unchanged.
- Dependency: existing workspace list and renderer formatting. Date and timezone behavior remains a separate review.
- 2026-12-09: typecheck, lint, build and 39 tests with `npm test -- --maxWorkers=1` passed. Packaging failed with network access denied; an escalated retry stalled during Electron download and was stopped. Packaged Windows tests and direct locale-switch verification remain open. Build reports the existing large chunk warning.
- 2026-12-09 continuation: typecheck, lint, build, 40 tests with `npm test -- --maxWorkers=1`, Windows development package and all four packaged tests passed. Packaged tests confirmed US and German number formats after switching fictional workspaces. An initial added test incorrectly expected a PIN prompt on renderer reload and was corrected.
- Scope audit: display-only change, including balance adjustment dialogs. No SQLite, ledger, attachment, backup or installer changes. Regional date and timezone formatting remain open.

## Buddy greeting and engagement

- [x] Buddy greets users on onboarding and first-entry guidance, with reduced motion respected. The in-app mark now uses a friendly wallet. First and 100th transaction celebrations exclude sample workspaces and are dismissible. First-record celebration passed in the packaged app.
- [x] Add the owner-selected recording-day streak, 10-day celebration, optional in-app reminders, and matching Windows icon. The 100-record milestone and failure, restore, and accessibility cases need broader verification. Milestone acknowledgement and reminder preferences use device browser storage and are not included in backups.
- Verification: typecheck and lint passed. All 40 unit tests passed with a 15-second timeout after the cloud snapshot test timed out at five seconds. Windows development package and four packaged tests passed.

## Current module: recording streak and reminders

- [x] Progress reflects consecutive calendar days of actual transaction recording in the workspace timezone, including days that span month and year boundaries. Corrections, sample records, and backdated transaction dates do not create additional days.
- [x] The tenth consecutive day receives one celebration. An optional in-app reminder defaults off, is dismissible, and appears only while the app is open.
- Dependency: existing journal creation timestamps, validated IPC, workspace timezone and local device preferences. No database migration or financial semantics changes.
- Validation: typecheck, lint, build, 44 tests using `npm test -- --maxWorkers=1 --testTimeout=15000`, four packaged Windows tests, `npm run make` with E2E_BUILD unset, and `./scripts/verify-windows-package.ps1` passed. Tests cover timezone/day boundaries, missed days, correction history, sample exclusion, 10-day calculation, first-record celebration and reminder opt-in. A signed release and additional accessibility and restore validation remain open.

## Desktop onboarding and visual polish

- Acceptance: npm prints TrackBuddy, focus rings remain visible at a thinner width, Quick Add items have icons, Citrus navigation stays legible, and empty monetary periods show zero. First-run guidance leads to a real post, Settings provides a repeatable guide, and Buddy motion respects reduced motion.
- Scope: desktop renderer and npm metadata. Keep Squirrel identity, installed executable, data path, accounting semantics, and cloud entitlements. See the [desktop launch playbook](desktop-launch-playbook.md) for open-source readiness, publishing, cloud account setup, monetization and the competitor comparison.
- Verification (2026-12-10): typecheck, lint, 44 unit tests, and build passed. The Windows development package and all four packaged tests passed, including the zero amount, Quick Add icons, first-run checklist, Citrus Settings contrast, and quick guide. The renderer build reports its existing large chunk warning. Native Windows notifications, a supported upgrade test, and release signing remain open.

## Pending

- [ ] Deferred by owner. Implement and verify v1 migration using representative historical databases and attachments when this work is reopened.
- [x] Add local backup and restore for workspaces and attachments, with integrity checks and a pre-restore rollback copy.
- [ ] Verify recovery on additional Windows versions and document the app data location.
- [x] Separate currencies in dashboard category charts and transaction summaries.
- [ ] Independently review financial calculations, including other multi-currency reporting paths.
- [ ] Review calculation and report semantics with an accounting specialist.
- [ ] Complete a full keyboard, screen-reader, contrast, and user usability audit.
- [ ] Unify locale handling and add validated regional settings for additional workspaces.
- [x] Build a Windows x64 Squirrel installer locally and verify the TrackBuddy MIT notice in its package.
- [x] Add a Windows CI workflow and installer verifier.
- [x] Verify the Windows workflow on GitHub's hosted runner. The [first run](https://github.com/M-SAUD/TrackBuddy/actions/runs/47300352084) passed the build, 38 unit tests, four packaged app tests, and unsigned installer verification.
- [ ] Configure publisher signing, verify clean install and upgrade, and publish a GitHub Release with a signed installer and checksum.
- [ ] Verify update delivery between signed releases, then link the installer from the marketing site.
- [ ] Conduct customer interviews and test willingness to pay before setting prices.
- [ ] Review dependencies, commit history, and public repository security settings before release.
- [ ] Review and merge the [open-source readiness pull request](https://github.com/M-SAUD/TrackBuddy/pull/1) so the MIT license is present on the default branch.

## Desktop and marketing site

- [ ] The owner requested a site redesign. The revised source and demo are complete locally on the separate site branch; review and production deployment remain pending.
- [x] Verify revised palette, navigation, and first-use flow in the packaged app.
- [x] Verify local backup, restore, PIN unlock, and rollback copy in a packaged Windows end-to-end test.
- [x] Apply the teal and stone desktop palette, use the SVG ledger mark, and verify frosted window and workspace bars in the packaged app.
- [x] Add three sample-data screenshots, keyboard-accessible product previews, and reduced-motion support.
- [x] Add pricing cards and a complete feature comparison with planned and undecided tiers labeled.
- [x] Build and verify standalone Astro landing page, public roadmap, pricing, and Wrangler static assets dry run.
- [x] Push the marketing source to its separate private GitHub repository.
- [x] Deploy and verify the [marketing site](https://trackbuddy-landing.saudrozf.workers.dev/) with Wrangler.
- [ ] Paused with the site redesign. Connect the landing repository under Cloudflare Workers Builds when site work resumes.
- [ ] Align the Windows installer and installed app name with TrackBuddy. Verify that upgrades preserve existing data and shortcuts when product metadata changes.

## Release and marketing sequence

- [x] Build the programmatic guide hub and three product walkthroughs with original examples, canonical URLs, social metadata, and an XML sitemap.
- [ ] Recruit 5 to 10 Windows testers. Ask each to install, try the sample, add their own fictional entry, then make and restore a backup. Record installation blockers and first-run confusion.
- [ ] Record a short demo showing setup, a transaction changing an account balance, and a report export. Publish it alongside the signed download and first-run guide.
- [ ] Verify the landing host in Search Console, submit the sitemap, and review indexed URLs plus clicks and impressions by query. Recheck the canonical host if a custom domain is added.
- [ ] Publish GitHub release notes and the download link, then share the demo in relevant Windows, open-source, and freelancer communities where project posts are allowed.
- [ ] Measure guide visits, download clicks, release asset downloads, and tester-reported activation. Start with site and GitHub measurements plus voluntary feedback.
- [ ] Expand the guide set only when search or tester feedback shows demand and there is a distinct example or workflow to publish.

## Cloud backup and privacy

- [x] Decide that Individual includes personal cloud backup and Business adds team access.
- [x] Decide that cancellation locks cloud access until reactivation and committed backups stay until account deletion.
- [ ] Finish the desktop team invitation, authenticated key sharing, and key rotation flows. Verify them with Business seats and role revocation.
- [x] Verify account deletion and R2 cleanup retry in Worker tests with synthetic data.
- [ ] Verify Cloudflare-side recovery from a Worker process ending during a part write.

- [ ] Verify local recovery across devices before relying on cloud copies.
- [ ] Verify client-side streaming encryption for the 1 GB allowance and obtain independent review.
- [ ] Verify cloud password and recovery-key access on a second device.
- [ ] Configure a private Cloudflare test hostname, Access application, D1 and R2. Verify desktop sign-in, uploads, restores, and retention against the deployed test service.
- [ ] Review encryption, authentication, deletion, metadata handling, and recovery with an independent security reviewer.
- [x] Verify cloud entitlement, tenant isolation, role and seat checks, quota, and cancellation/reactivation with Worker tests.
- [ ] Verify interrupted backups, restores on a second device, and quota exhaustion against the private Cloudflare test service.
- [ ] Decide how customers keep backing up after the vault reaches 1 GB while retaining committed snapshots until account deletion. Cover canceled vaults in capacity planning.
- [ ] Confirm the sign-in provider and pricing for customer scale. Document the metadata, logs, retention, and deletion in the customer privacy notice.
- [ ] Complete billing only after the payment gateway is chosen. Keep paid launch disabled until then.


## Future roadmap: Business shared workspaces

Live workspace collaboration is outside the launch scope. Shared backup vaults and team roles remain in scope for Business. Keep the workspace API disabled.

- [x] Add the opt-in Business API for encrypted current revisions. Verify plan and role checks, conflict rejection, cancellation/reactivation, key rotation, and owner deletion in Worker tests.
- [ ] Connect desktop invitations, verified member keys, key delivery, and rotation to the existing Business roles.
- [ ] Add desktop sharing for one selected workspace. Keep unrelated workspaces, app credentials, and device settings outside the shared payload.
- [ ] Add a shared workspace picker and role-specific access in the desktop app. Keep a local draft when a newer team revision blocks a save, and ask the editor to review both versions before retrying.
- [ ] Verify edits on two devices, including interrupted sync, simultaneous saves, viewer access, revocation, and cancellation/reactivation. Verify that account deletion removes shared workspace data.
- [ ] Validate storage size for real workspaces and attachments. The experimental API currently caps each encrypted revision at 256 KiB.
- [ ] Decide revision history and recovery before launch. The shared workspace service holds current state. The separate backup service retains committed backups until account deletion.
