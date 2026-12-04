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

- [ ] Marketing site redesign is pending owner direction. Site source and deployment work are paused.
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
