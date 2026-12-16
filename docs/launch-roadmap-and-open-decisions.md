# Tillgrove launch roadmap and open decisions

Updated 16 December 2026. This extracts the owner-supplied *Accounting desktop application — payment, licensing and chargeback prevention handbook* and maps it to the [release tracker](release-tracker.md), [feature tracker](feature-tracker.md), and source tree. Provider setup is owner-reported. This review did not inspect private dashboards or run deployed tests.

## Feasibility and recommended scope

**Feasible in stages.** The handbook proposes four weeks for merchant setup and schema, checkout and entitlements, Electron activation, then sync and deployment. That is a rough estimate for its proposed implementation, with merchant review outside the estimate. Tillgrove also needs deployed restore tests, Windows signing and upgrade validation, public policies, and support readiness. Live sync and offline licensing would materially increase the scope.

Keep Electron and SQLite for all free local workflows. Use Supabase Auth for Google identity, the Cloudflare Worker for cloud authorization and subscription entitlements, D1 for metadata, R2 for encrypted backup objects, Brevo for selected transactional messages, and Creem for hosted checkout if approved and chosen. Reuse one source of truth for cloud access. A Supabase-only backend is technically possible but would require moving or replacing existing Worker behavior, metadata, and backup infrastructure. Supabase project setup alone gives no reason to make that migration.

The handbook's USD 79 annual plan, two-device limit, seven-day offline license and paywalls for local reports or multiple businesses are sample choices. The existing decision makes all local features free and hosted cloud features paid. Individual at USD 9/month and Business at USD 15/user/month are provisional. Cloud requests already require a connection, so server-side entitlements can enforce paid access without an offline license. Backup and restore use snapshots. Live multi-device synchronization and shared ledger history are separate future work.

## Where things stand

| Component | Evidence available | Remaining proof |
| --- | --- | --- |
| Supabase | Project setup reported. The repository's Worker currently validates Cloudflare Access and issues its own desktop session. | Configure or verify Google OAuth, connect Electron and Worker, and demonstrate a packaged sign-in and authorized backup with a private test account. |
| Brevo | Setup reported. No application integration or delivered mail was verified in this review. | Verify sender and domain, assign ownership of each message type, and test inbox delivery, replies and failures. |
| Cloudflare | Setup reported. Repo has a Worker, D1 migrations and R2 backup code with local test coverage recorded. The tracker also records a previous marketing deployment on a workers.dev host. | Verify staging API hostname, Worker deployment, D1 migrations, private R2 bindings and isolated secrets. A website deployment does not validate the backup service. |
| Creem | Merchant setup or approval pending per owner. No Creem checkout or webhook integration found in the app. Creem lists Sri Lanka in its supported merchant countries. | Verify seller and product approval, specific payout details and sandbox availability. Country listing does not confirm approval for this account. [Creem country list](https://github.com/armitage-labs/creem/blob/main/packages/docs/merchant-of-record/supported-countries.mdx), [merchant terms](https://www.creem.io/terms). |
| Windows | Tracker records packaged development tests and an unsigned installer verification. | Verify signed clean install, supported upgrade, data preservation, restoration, and update delivery before the relevant public release. |

## Remaining tasks in delivery order

### 1. Free Windows beta

- [ ] Agree on the legal publisher and signing provider. Sign and timestamp the applicable Windows artifacts after enrollment. Verify Authenticode, clean install, upgrade from the previous supported build, backups and rollback with fictional data. Preserve Squirrel identity and shortcuts. Verify signed update delivery before enabling updates.
- Fresh Windows installs use the Tillgrove folder. Existing data stays in place by owner decision on 16 December 2026.
- [ ] Finish locale handling, regional settings follow-up, independent ledger and multi-currency report review, and keyboard, screen reader and contrast review. Verify backup recovery on supported Windows versions and document the installed data path.
- [ ] Review dependency notices, public repo history and settings, and the open-source PR and license. Recruit 5–10 testers for install, first entry, backup and restore. Prepare installer, checksum, release notes, download guide and demo for authorized publication.
- [ ] When site work resumes, review the separate site branch, connect the owned domain and build workflow as needed, update current pricing and claims, confirm screenshots and demo, and link the signed artifact. Verify indexing and measure downloads and voluntary activation feedback. Use customer interviews to test willingness to pay.

### 2. Private cloud staging

- [ ] Inventory the existing staging project, Google provider, Cloudflare hostname, Worker, D1, private R2, Brevo sender and secret configuration. Confirm test and production are isolated. Keep credentials out of the renderer, logs and repository.
- [ ] Configure Google OAuth consent, exact redirects and test users. Wire the Electron system-browser PKCE flow through its existing main process and Worker. Map validated Supabase issuer and subject to the existing internal account. Decide how to link any existing tester identities explicitly. Test expiry, sign-out, cancellation, restart, revocation and account isolation. [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).
- [ ] Deploy the private Worker with the correct D1 migrations and private R2. Test an encrypted backup, restore with password and recovery key on a second machine, missing keys, interrupted multipart writes, cleanup retries, quota enforcement near 1 GB, cross-tenant isolation, and account deletion. Review metadata and logs as well as encryption and recovery independently.
- [ ] Implement selected-backup deletion and extra-capacity enforcement. Verify owner permissions, explicit confirmation, retry-safe metadata and object cleanup, quota credit after deletion, concurrent uploads and downgrades. Keep retained snapshots intact through cancellation. Estimate costs including retained data from canceled vaults.
- [ ] For Business, complete invitations, authenticated key delivery and rotation, role revocation and seat changes in the desktop app. Test on two devices. Live shared ledger collaboration remains a separate milestone.
- [ ] Authenticate the Brevo sender domain, verify the sending address, and test receipt and reply handling through a monitored mailbox. Connect Supabase custom SMTP if the chosen account flows use Supabase-generated email. Google OAuth itself does not require a Brevo login message. Put app-triggered mail on the backend, clarify which receipts and reminders the payment provider sends, and test duplicate prevention, delivery and bounce handling. [Brevo SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP), [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

### 3. Creem application and sandbox billing

- [ ] Prepare the [nine-item merchant checklist](release-tracker.md#payment-provider-application-readiness) in parallel: custom domain, accessible demo, product description/screenshots, pricing, privacy policy, terms or EULA, refund policy, matching monitored support email, and delivery instructions. Verify merchant identity, payout bank and currency, product acceptance, fees, holds and dispute terms. Record approval separately from sandbox success.
- [ ] Implement server-created hosted checkout and a customer portal. Use approved product IDs and bind a checkout to an authenticated internal account. Confirm seat quantities and extra storage options with the provider before selling them. Use test mode first where available. [Creem API reference](https://github.com/armitage-labs/creem/blob/main/packages/docs/api-reference/introduction.mdx).
- [ ] Implement signed webhooks against the original request body, durable deduplication and processing state, retries and reconciliation to current provider state. Grant access server-side from authoritative billing events. Cover wrong signatures, repeated and out-of-order events, transient failure, checkout completion, renewal, failed payments, refunds, disputes, cancellation, reactivation and changes to seats or storage. Test provider delivery through Cloudflare. [Creem webhook documentation](https://docs.creem.io/skills/creem-api/WEBHOOKS).
- [ ] Confirm the selected provider's pre-renewal notice options and customer portal behavior. The Creem webhook reference currently lists no `subscription.renewal_upcoming` event, so verify whether provider emails cover this or design a tested backend reminder from confirmed subscription dates. Give customers an easy cancellation route and test it end to end.
- [ ] Choose the refund eligibility and response policy, then rehearse refunds, dispute intake, evidence deadlines, entitlement changes and payout reconciliation in sandbox. Creem's current terms leave refund eligibility with the merchant and put chargeback amounts and associated fees on the merchant; its public article cites a $25 USD/EUR fee, while actual terms and the approved account's fee schedule must be confirmed. Do not promise a 48-hour refund or assume a refund avoids a dispute fee without provider confirmation. [Merchant Terms](https://www.creem.io/terms), [chargeback fee article](https://www.creem.io/blog/chargeback-fees).
- [ ] Define a minimal, access-controlled, time-limited dispute evidence record for account and provider transaction IDs, entitlement or delivery timestamps, app version, verified billing events and related support/refund/cancellation actions. Keep ledger data, payment credentials, raw IP addresses and full machine names out of it by default; review any extra personal data and retention in the privacy notice.
- [ ] Enable provider checkout fraud controls and server-side entitlement checks, then test abuse limits and verified-event handling. Email verification and activation caps belong to a license-key flow only if one is separately approved; Tillgrove currently has no license-key activation feature. Avoid collecting email/device/IP values in a license `instance_name` unless justified and disclosed.
- [ ] Show actual plan state in the app, with checkout, billing portal, renewal and cancellation paths. Test cloud access expiration separately from free offline use, local data and exports. Keep account deletion reachable, verify recovery notices and avoid duplicate provider messages.

### 4. Paid launch and operations

- [ ] Publish policies and clear billing terms, including price, interval, renewal, descriptor, cancellation, refund terms and backup access after expiry. Introduce a support owner, account and data-request handling, restore help, and an incident escalation path. Agree on log access and retention. Keep ledger data and backup contents out of billing, support and dispute evidence.
- [ ] Before a live pilot, verify the statement descriptor and pre-checkout renewal disclosures, monitor support and dispute deadlines, and publish the owner-approved refund terms. Keep these controls and evidence handling consistent with the selected provider's contract and the privacy notice.
- [ ] Verify the complete staged journey from signed Windows install through sign-in, sandbox payment, entitlement, backup, second-device restore, billing portal and expiry. Record test results and operational recovery evidence. After the owner authorizes a limited live pilot, reconcile the first actual purchase and payout before wider rollout.

## Owner decisions still open

| Decision | What it changes |
| --- | --- |
| Creem approval and final gateway | Proceed with Creem if accepted and payout terms work for the seller. Decide whether to use Paddle or another provider if approval or settlement fails. |
| Publisher and signing | Select the legal individual or company name, signing provider, and release approval owner. |
| Launch offers | Confirm final monthly prices, annual option, whether Business follows Individual, seat changes and how the add-on is packaged. The handbook's annual price is unapproved. |
| Extra storage and deletion | Set add-on size and price, unit accounting, behavior when an add-on lapses or a vault exceeds its allowance, and whether selected deletion is permanent or has a recovery window. |
| Identity and email | Confirm the Google OAuth project owner, supported sign-in methods at launch, existing account linking and recovery, and which team or provider sends each customer message. |
| Commercial and data policies | Approve refund, dispute and failed-payment access rules, pre-renewal reminders, cancellation path, retention and deletion disclosures, support commitments, log retention and privacy notice. Keep existing approved cancellation behavior unless explicitly revised. |
| Release scope and domain | Confirm the custom domain, when site work resumes, tester cohort, supported Windows versions, and whether the data-directory move is required for the first public beta. |
| Future scope | Decide later whether there is demand for device limits, offline paid features or licensing, live sync, shared revision retention and conflict recovery. Those choices need separate validation. |

Delivery priority is to verify the free Windows beta and prove private Google sign-in with a second-device cloud restore. Merchant approval and sandbox work can proceed in parallel where test credentials are available. The existing tracker remains the record for individual completion checks.
