# Product assessment and roadmap

## Assessment

TrackBuddy has a useful foundation: local workspaces, double-entry-backed transactions, accounts, categories, budgets, recurring entries, documents, and export. Its local-first approach can appeal to people who prefer control over their records. These are product hypotheses, not evidence of demand.

Release gaps, in priority order:

1. **Data safety:** local backup and restore are available for testing, but there is no tested v1 migration. Local backups are unencrypted and must be stored securely. Older data is now left intact and cannot be opened by the current version. Add a migration with real historical fixtures and recovery instructions before encouraging upgrades.
2. **Trust:** the PIN does not encrypt files; independent financial calculation review and broader security testing are needed. Verify report semantics and tax handling with domain experts before claiming accounting compliance.
3. **Activation:** a sample workspace and tailored onboarding help people explore, but import, clear first-transaction guidance, and user testing are still needed. Locale handling elsewhere in the app remains inconsistent.
4. **Distribution and maintenance:** automated release signing, update delivery, contributor CI, and published installer documentation are not yet established. Internal package and authenticator names still reflect prior branding to preserve installation and credential compatibility.
5. **Product focus:** personal and business users have different needs. The app offers both, but no user research yet establishes which audience finds enough value to return or pay.

The existing UI has coherent navigation and a reusable blue/neutral visual system, but its dense navigation and previously abrupt workspace setup create a learning burden. The new onboarding promotes selected sections and keeps the rest accessible. A full usability and accessibility audit with representative users remains pending.

## Roadmap

- **Now - trust and activation:** safe migration, tested backup/restore, accounting and accessibility review, first-transaction guidance, onboarding usability tests, and reliable Windows packaging.
- **Next - usefulness:** CSV import with duplicate detection, reconciliation improvements, clearer cash-flow and report definitions, and better regional formatting. Prioritize using interviews and observed use.
- **Later - growth:** optional encrypted backup or sync, collaboration, integrations, and more platforms only after validating demand, operational cost, security, and recovery.

## Monetization hypotheses

Keep the local core open source and useful. First test willingness to pay for optional services such as assisted setup, business support, or a hosted encrypted backup if it can be delivered safely and sustainably. Later, consider paid collaboration or integrations as separate services. Sponsorships can supplement revenue but should not be assumed predictable. Ads are a poor initial fit for a privacy-oriented finance app: they introduce distraction and can undermine trust; validate demand before considering any advertising.

Interview 10 to 15 potential users across personal and small-business use. Ask about their current process, recent problems, and what they already pay for; then offer a specific paid service and measure actual commitments. Record support time and hosting costs before choosing prices. No pricing or conversion assumptions are validated yet.
