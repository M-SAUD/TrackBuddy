# TrackBuddy release tracker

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
- [ ] Choose a payment gateway.
- [ ] Validate storage, email, payment, and support costs before offering subscriptions.

## Pending

- [ ] Implement and verify v1 migration using representative historical databases and attachments.
- [x] Add local backup and restore for workspaces and attachments, with integrity checks and a pre-restore rollback copy.
- [ ] Verify recovery on additional Windows versions and document the app data location.
- [x] Separate currencies in dashboard category charts and transaction summaries.
- [ ] Independently review financial calculations, including other multi-currency reporting paths.
- [ ] Review calculation and report semantics with an accounting specialist.
- [ ] Complete a full keyboard, screen-reader, contrast, and user usability audit.
- [ ] Unify locale handling and add validated regional settings for additional workspaces.
- [ ] Add CI, signed releases, update delivery, and installer download instructions.
- [ ] Conduct customer interviews and test willingness to pay before setting prices.
- [ ] Review dependencies, commit history, and public repository security settings before release.

## Desktop and marketing site

- [x] Verify revised palette, navigation, and first-use flow in the packaged app.
- [x] Build and verify standalone Astro landing page, public roadmap, pricing, and Wrangler static assets dry run.
- [ ] Publish the marketing site when a Cloudflare destination is selected.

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
- [ ] Complete billing only after the payment gateway is chosen. Keep paid launch disabled until then.
