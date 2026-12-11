# TrackBuddy desktop launch playbook

Status checked 2026-12-10. The free desktop app uses a local workspace and app PIN. The public GitHub repository has an open MIT readiness PR. The redesigned landing site and demo are available in the separate site checkout for review. The live site still serves the earlier design.

## 1. Make the source ready for public contributions

1. Review [PR #1](https://github.com/M-SAUD/TrackBuddy/pull/1) and the desktop review branch together. Check which commits contain the license, contribution rules, security policy, and tested app changes. Review and merge with owner approval. Confirm that the root `LICENSE`, `CONTRIBUTING.md`, and `SECURITY.md` are on `main`. The repo is already public. The branch includes MIT, but public visibility by itself does not grant the MIT permissions to the default-branch code. [GitHub licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)
2. Review repository history and release artifacts for credentials, customer data, local databases, and private backup evidence. Confirm the project has rights to publish its source and assets, and preserve applicable dependency and asset notices. Enable security alerts and push protection, and make Windows CI a required check if branch protection supports it. Use [SECURITY.md](../SECURITY.md) for private reports. [GitHub security settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-security-and-analysis-settings-for-your-repository)
3. Verify the public README on a fresh clone. It should give the Windows prerequisites, working commands, current limits, a link to releases, and a sample-led first run. Keep the desktop source and local workflows available under MIT. A hosted service can have separate terms, privacy disclosures, and paid operations.

## 2. Publish a Windows beta

1. Close the applicable [release tracker](release-tracker.md) gates. In particular, get independent accounting review for the supported reports, keyboard and screen-reader coverage for setup and transactions, and a recovery pass on the Windows versions the beta will support. Use fictional data and isolated profiles. Recruit 5–10 testers and ask them to post a transaction, check its balance, create a backup with a receipt, and restore it.
2. Choose a release version, commit it in both npm metadata files, and run the Windows CI checks on that exact commit. On Windows x64 with Node.js 22.12+ run `npm ci`. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Build the Playwright package with `$env:E2E_BUILD = '1'`, run `npm run package` and `npm run test:e2e`, then clear the flag.
3. Approve a signing provider, check eligibility for the publisher's country and legal entity, and configure the Squirrel signing step using protected secrets. Sign and timestamp both the installed executable and the Setup installer. Preserve the existing Squirrel package identity, executable name, app data path, and authentication origin. [Electron Forge signing guide](https://www.electronforge.io/guides/code-signing/code-signing-windows)

   ```powershell
   Remove-Item Env:E2E_BUILD -ErrorAction SilentlyContinue
   npm run make
   ./scripts/verify-windows-package.ps1
   Get-AuthenticodeSignature 'out/Arham Ledger-win32-x64/arham-ledger.exe'
   Get-ChildItem 'out/make/squirrel.windows/x64' -Filter '*Setup.exe' |
     ForEach-Object { Get-AuthenticodeSignature -LiteralPath $_.FullName }
   ```

   Require a valid signature from the expected publisher and record the Setup SHA-256 after the final build. Clean-install on a fresh Windows user or VM. In a second VM or profile, install the prior supported build, add fictional records and receipts, then upgrade. Check shortcuts, PIN unlock, record totals, attachments, and backup restore.
4. Create a **draft** GitHub prerelease from the tested commit and matching tag. Attach the signed Setup file and a checksum file, and include supported versions, upgrade instructions, known report limits, and a quick-start guide. Save the full Squirrel package and `RELEASES` manifest for future update verification. After owner approval, publish and download the file again to verify its checksum and signature. [GitHub release steps](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)
5. Point the landing page's download button at the verified GitHub release, then publish and check the site separately. Confirm the captioned demo, download link and checksum on desktop and mobile. Automatic updates need a separately verified upgrade between signed releases.

## 3. Configure a private online account

Public self-service account creation and paid checkout are pending. The desktop development build works using a local PIN. The development branch has cloud backup and entitlements code, with public access disabled.

1. Provision an isolated Cloudflare Worker hostname, D1 database, and private R2 bucket. Apply the migrations and configure bindings and Access token verification as described in the [cloud operator README](../cloud/README.md).
2. Protect the desktop authorization route with Cloudflare Access email one-time PIN and allowlist the test address. In that staging D1 database, create an `accounts` row with a stable test ID, lowercased email and `approved=1`. For a personal restore test, use `plan='individual'`, `active=1`, and `seats=1`. Approval is separate from paid entitlement. [Cloudflare one-time PIN](https://developers.cloudflare.com/cloudflare-one/identity/one-time-pin/)
3. Enable the private beta on staging. In a PowerShell session set `$env:TRACKBUDDY_CLOUD_URL = 'https://your-staging-api.example'`, then launch the packaged build from that session. Unlock locally, open **Settings → Backup & cloud → Sign in to cloud**, complete the email check in the browser, return to the app, and select **Refresh cloud status** if needed.
4. Use a fictional ledger to verify encrypted upload, password and recovery-key restore on a second device, revocation, quota exhaustion, interrupted upload recovery, and deletion with cleanup retry. Release paid team access only after invitations, key rotation, roles and recovery work end to end. Live shared ledger editing is a separate roadmap item. [Cloud privacy and cost model](cloud-privacy-and-costs.md)

Electron can also send native Windows toasts through its main process. TrackBuddy currently shows reminders inside the open app. A native reminder would need an explicit opt-in, generic wording, installed Squirrel shortcut verification, and tests under lock and notification settings. Delivery after exit requires a separate scheduler or background process decision. [Electron Windows notification requirements](https://www.electronjs.org/docs/latest/tutorial/notifications)

## 4. Compete on the Windows bookkeeping workflow

Observed features and pricing are from first-party pages checked on 2026-12-10. The last column is an inference about what users would be giving up by switching.

| Product | Observed offer | Likely advantage |
| --- | --- | --- |
| Actual Budget | Free MIT-licensed, local-first budgeting. Supports an optional sync server, file imports, and bank sync with a server. [Vision](https://actualbudget.org/docs/vision/) · [Install and capabilities](https://actualbudget.org/docs/install/) | Open-source privacy credibility and a budgeting ecosystem. |
| GnuCash | Free accounting with double-entry, reconciliation, reports, and small-business invoicing and bills. [Features](https://www.gnucash.org/features.phtml) | A broad accounting tool and familiarity among users who need a full register. |
| Moneydance | One-time purchase option plus subscriptions that include bank connection features. [Purchase options](https://infinitekind.com/purchase) | Established desktop purchase model and bank connections. |
| YNAB | A budgeting method, education, account connections, and a trial. Published US pricing was $109/year or $14.99/month before applicable tax. [Pricing and trial](https://www.ynab.com/pricing) | An established method and learning resources users can practice over time. |

**Test this positioning:** an offline Windows ledger for solo operators who want personal and business books separate, receipt capture, and a monthly handoff to their accountant. Free offline access, a streak, and a mascot are easy to copy. The advantage to build is a workflow customers can verify and keep using through upgrades.

- Make the first session measurable in supervised tests. Ask a user to create a workspace, add an account, post a fictional expense, and explain the new balance. Record where they hesitated and whether they finished unaided.
- Make the month-end handoff repeatable. Prioritize statement import with duplicate review, easier reconciliation, and an accountant-reviewed export with predictable currency treatment. These are product candidates until tested and shipped.
- Build trust through signed releases, readable data-location and restore instructions, reproducible backup drills, and transparent limits. Publish regional guides for tested workflows and accept real import-format contributions with fictional samples.
- Ask testers to do a second weekly review. Track return behavior, successful backups, and monthly exports in opt-in research. Use Buddy and streaks to reinforce real recording habits. Avoid counting app opens or asking users to create fictitious entries for a streak.

## 5. Monetize the hosted work

1. Keep local use free. Test demand for managed encrypted recovery before selling it. The provisional plan is **$9/month Individual** for a personal hosted vault and **$15/user/month Business** for a shared backup vault with roles. Stated prices and the 1 GB starting allowance are planning inputs until approved for sale.
2. Interview testers who successfully completed a backup and restore. Ask what they use today, what switching would cost, what they would pay for reliable recovery, and what would make them cancel. Try a manually managed staging pilot with fictional data. Measure stored versions, restore traffic, support time, and costs for canceled vaults that retain backups.
3. Compare merchant-of-record and direct gateways for eligibility, USD settlement, payout, taxes, and recurring seat billing. Paddle advertises a standard 5% + US$0.50 checkout fee. At that rate a $9 transaction leaves $8.05 and a $15 transaction leaves $13.75 after just that fee, before taxes, refunds, storage, identity and support. If operating in Sri Lanka, evaluate PayHere's recurring payments and verify local settlement and terms directly. Keep the gateway decision with the owner. [Paddle pricing](https://www.paddle.com/pricing) · [PayHere recurring payments](https://support.payhere.lk/api-%26-mobile-sdk/recurring-api)
4. After a provider is approved, use hosted checkout and signed, idempotent webhooks to drive server entitlements. Test subscription purchase, renewal, retry, failed payment, refund, cancellation, reactivation, and Business seat changes. Reconcile provider and Worker entitlement records. Publish terms, privacy, recovery-key guidance, support and cancellation instructions before enabling public purchase. [Existing payment and Windows launch guide](billing-and-windows-launch.md)
