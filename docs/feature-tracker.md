# TrackBuddy feature and pricing tracker

This tracker records product features and pending pricing decisions. Update the **Tier decision** cell after the product owner decides whether a feature belongs in Free or Paid. An undecided tier is not a feature restriction.

Local use is free. Individual costs USD 9 per month. Business costs USD 15 per user per month and includes team access and roles. The beta allowance is 1 GB per personal or shared vault. Cloud backup is not available to customers yet. The payment gateway and the classifications below remain undecided.

A feature marked **Available** exists in the current development branch. It is not a guarantee that the feature is complete or ready for financial, legal, or tax use. **Planned** means no customer-ready capability is available. Review the [release tracker](release-tracker.md) for validation and release work.

## Local desktop features

All existing local capabilities are currently available without a subscription. The owner can use the decisions column to plan future packaging. Any proposed restriction needs an explicit decision and separate review.

| Feature | Current state | Tier decision | Notes |
| --- | --- | --- | --- |
| Local desktop use and data storage | Available | Free | Normal operation does not require a cloud account. |
| PIN lock | Available | Undecided | The PIN locks the application. It does not encrypt the database or attachments. |
| Windows Hello | Available | Undecided | Optional where the device supports it. |
| Personal or business onboarding | Available | Undecided | Asks for purpose, goals, and initial workspace settings. |
| Sample workspace | Available | Undecided | Fictional sample data is separate and can be removed. |
| Multiple workspaces | Available | Undecided | Workspaces hold separate accounts and transactions. |
| Workspace preferences | Available | Undecided | Selected priorities reorder the sidebar. Other sections remain accessible. |
| Account management and opening balances | Available | Undecided | Includes account details, balance adjustments, archive, and limited deletion. |
| Multiple account currencies | Available | Undecided | Each account has a currency. Cross-currency totals and exchange rates require careful review. |
| Income, expenses, and transfers | Available | Undecided | Includes corrections, soft deletion, and restoration. |
| Transaction reconciliation status | Available | Undecided | A status flag exists. Full statement import and matching are not available. |
| Transaction notes, tags, and references | Available | Undecided | The transaction data model supports these fields; check individual entry screens before promising each workflow. |
| Transaction attachments | Available | Undecided | Attachments are stored locally and are not encrypted by the app. |
| Categories | Available | Undecided | Income and expense categories support editing and archiving. |
| Overview dashboard | Available | Undecided | Category charts and transaction summaries keep currencies separate. Financial calculations still need independent review. |
| Budgets | Available | Undecided | Shows planned amounts and category activity. |
| Recurring expenses | Available | Undecided | Due occurrences wait for review before posting. |
| Contacts and tax rates | Available | Undecided | Tax treatment needs independent review before use for filing. |
| Invoices and bills | Available | Undecided | Documents can be recorded and marked paid. They are not an online payment gateway. |
| Reports | Available | Undecided | Profit and loss, balance sheet, cash flow, net worth, category, debt, and trend views need accounting review. |
| Report export | Available | Undecided | CSV, Excel, and PDF exports exist. |
| Audit history | Available | Undecided | Records selected actions. Its completeness and retention need review. |
| Appearance themes | Available | Undecided | Themes are stored on the device. |
| Local backup and restore | Available for testing | Undecided | Saves all workspaces and attachments without encryption. Restoring replaces current data and uses the backup PIN. |
| Import and duplicate detection | Planned | Undecided | No statement import or matching workflow is offered yet. |
| Local database encryption | Planned | Undecided | A PIN is not encryption. |
| Mobile app or other desktop platforms | Planned | Undecided | Current packaging targets Windows. |

## Cloud features

| Feature | Current state | Tier decision | Notes |
| --- | --- | --- | --- |
| Encrypted cloud backup and restore | Planned | Paid | Included in Individual and Business. Encrypt on the device before uploading. |
| Backup version retention | Planned | Paid | Backups remain until account deletion. Cancellation locks access until reactivation. |
| Backup password and recovery key | Planned | Paid | Losing both makes encrypted backups unrecoverable. |
| Email sign-in for cloud | Planned | Paid | Cloud access is limited to explicitly approved test accounts until billing is ready. |
| Cloud payment and subscription management | Planned | Paid | Gateway selection and implementation are pending. Do not charge customers yet. |
| Cloud account and backup deletion | Planned | Paid | Define deletion and recovery behavior before public launch. |
| Multi-device synchronization | Planned | Undecided | Backups are snapshots. Automatic two-way sync is separate work. |
| Team access and roles | Planned | Business | Shared cloud backup vault with owner, editor, and viewer roles. |
| Shared ledger workspaces | API prototype | Business | Invited seats will collaborate on a selected ledger. The opt-in API checks owner, editor, and viewer roles and rejects stale revisions. Desktop sharing and sync remain pending. |
| Bank integrations | Planned | Undecided | No bank connection is available now. |

## Owner decisions

- [x] Keep local app use free.
- [x] Set Individual at USD 9 per month and Business at USD 15 per user per month.
- [x] Start the cloud allowance at 1 GB per vault with indefinite retention.
- [x] Use a recovery key in addition to the backup password.
- [x] Use email sign-in and private test access before billing is ready.
- [ ] Choose Free or Paid for each feature marked Undecided above.
- [ ] Choose a payment gateway before offering paid subscriptions.
- [x] Retain backups after cancellation and require reactivation to access them. Leave account deletion available.
- [ ] Validate cloud costs, support costs, and customer demand against the proposed price.

## Open-source status

The GitHub repository is public. The MIT license file is on [pull request #1](https://github.com/M-SAUD/TrackBuddy/pull/1), which was open when this tracker was written. The default branch receives that license file when the pull request is merged. The package's `private` flag prevents accidental npm publication; it does not make a public repository private.
