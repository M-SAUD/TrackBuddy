# TrackBuddy release tracker

## Completed in this change

- [x] Stop destructive v1 reset and preserve database and attachments.
- [x] Add personal/business setup, priority selection, and regional inputs for the first workspace.
- [x] Add a separate sample workspace with explicit removal.
- [x] Add TrackBuddy mascot, visible naming, MIT license, and contributor/security documentation.
- [x] Document product gaps, monetization hypotheses, and roadmap.

## Pricing and feature decisions

- [x] Record the free local-use policy and proposed USD 5 per month cloud backup plan.
- [x] Create the [feature tracker](feature-tracker.md) for Free and Paid decisions.
- [ ] Decide the tier for each feature marked Undecided.
- [ ] Choose a payment gateway and define subscription cancellation and retention behavior.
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

## Cloud backup and privacy

- [ ] Verify local recovery across devices before relying on cloud copies.
- [ ] Integrate and independently review client-side encryption for the full 1 GB allowance. The isolated 16 MiB encryption prototype is not connected to backups.
- [ ] Implement password and recovery-key access with clear loss and recovery instructions.
- [ ] Integrate email sign-in, approved test accounts, account isolation, storage limits, and retention. The Cloudflare access boundary is a fail-closed foundation with backup endpoints disabled.
- [ ] Review encryption, authentication, deletion, metadata handling, and recovery with an independent security reviewer.
- [ ] Test interrupted backups, restores on a second device, wrong credentials, and quota exhaustion.
- [ ] Complete billing only after the payment gateway is chosen. Keep paid launch disabled until then.
