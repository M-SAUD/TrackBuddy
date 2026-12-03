> Historical record: the v1 reset described below has been superseded. Current versions stop without deleting v1 data; migration remains pending.

# Elite Auto Care Ledger — Account and UI Redesign Progress

Last updated: 2026-08-16

## Objective

Restructure the application around neutral ledger workspaces, user-created financial accounts, simple income/expense/transfer transactions, user-defined categories, and an Atlassian-inspired interface.

## Confirmed requirements

- [x] Remove the personal/business choice from workspace creation.
- [x] Allow any number of financial accounts in each workspace.
- [x] Restrict financial account types to Cash, Debit card, Credit card, Virtual, Investment, Owes me / receivable, and I owe / payable.
- [x] Account creation fields: name, type, currency, opening amount, icon, color, exclude-from-total toggle, and optional note.
- [x] Generate internal ledger codes automatically; do not expose codes in the UI or public contracts.
- [x] Treat blank opening amounts as zero and return concise field-level validation messages.
- [x] Enforce the selected account currency for every posting involving that account.
- [x] Limit the everyday transaction UI to expense, income, and transfer.
- [x] Allow categories to be classified as income or expense and customized with a name, icon, and icon color.
- [x] Add an account-creation action beside the active-workspace selector.
- [x] Keep Accounts and Categories as dedicated top-level pages, per the final scope decision.
- [x] Replace inline account/category actions with accessible three-dot menus containing Edit, Archive/Restore, and Delete.
- [x] Reject deletion of used accounts/categories and direct users to Archive; permanently delete unused records only.
- [x] Add an account details view with transactions, running balances, and transaction edit actions.
- [x] Group the main transaction list by date and move row actions into a three-dot menu.
- [x] Replace the application chrome and typography with an Atlassian-inspired design system.

## Confirmed redesign decisions

- [x] Profiles are replaced by neutral workspaces.
- [x] Existing v1 database, attachment, PIN, and WebAuthn data is intentionally reset during the v2 upgrade.
- [x] Archive is reversible; Delete is permanent only for unused accounts/categories.
- [x] Editing a posted transaction creates an audited reversal and replacement.
- [x] Account type and currency are immutable after creation.
- [x] Exclude-from-total affects dashboard totals only.
- [x] The native Windows frame is replaced by a custom draggable title bar and window controls.
- [x] Existing advanced modules remain available and use the redesigned contracts and styling.

## Implementation phases

### Phase A — Data model and migration

- [x] Add schema version 2 and explicit version detection.
- [x] Reset v1 installations and initialize the neutral workspace schema.
- [x] Add account type, note, exclude-from-total, icon, color, system, and archive fields.
- [x] Separate user-facing categories from financial accounts while retaining hidden balanced-ledger backing accounts.
- [x] Preserve journal history through archive and reject destructive deletion of referenced records.
- [x] Add account/category update, archive, restore-from-archive, and unused-record deletion services.
- [x] Enforce account currency in every posting workflow.
- [x] Add atomic audited transaction reversal/replacement.

### Phase B — Shared contracts and IPC

- [x] Replace profile and exposed account-code/class contracts with Workspace, FinancialAccount, and Category contracts.
- [x] Add typed account/category edit, archive, delete, list, and detail operations.
- [x] Restrict public transaction creation to income, expense, and transfer.
- [x] Return stable error codes and field-level Zod validation errors.
- [x] Add account-ledger detail queries with chronological running balances.
- [x] Add secure custom-window control IPC.

### Phase C — Atlassian-inspired UI

- [x] Establish blue/neutral color tokens, spacing, elevation, focus rings, and sans-serif typography.
- [x] Add a custom title bar, window controls, and redesigned navigation.
- [x] Add the neutral workspace switcher and quick account creation.
- [x] Keep Accounts and Categories as separate top-level management pages.
- [x] Rebuild account/category forms and icon/color controls.
- [x] Add accessible three-dot action menus and destructive confirmations.
- [x] Add account details, running balances, and transaction correction actions.
- [x] Group transactions by date.
- [x] Update empty, loading, validation, destructive, and responsive states.
- [x] Restyle retained documents, contacts/taxes, recurring, budgets, reports, audit, and security pages.

### Phase D — Verification

- [x] Fresh-v2 and destructive-v1-reset tests.
- [x] Account-currency invariant and cross-currency tests.
- [x] Category archive/delete/reference tests.
- [x] Account archive/delete and transaction replacement audit tests.
- [x] Account detail, running-balance, dashboard exclusion, and date-grouping coverage.
- [x] Retained document, recurring, and budget workflow tests.
- [x] Typecheck, lint, unit/integration tests, production build, packaged E2E, packaging, and Windows installer rebuild.

## Verification results

- `npm run typecheck` — passed.
- `npm run lint` — passed with zero warnings.
- `npm test` — 15 tests passed.
- `npm run build` — passed.
- Packaged Playwright E2E — passed, including onboarding, account creation, transaction correction, account details, and relaunch.
- Production Windows installer — generated under `out/make`.

## Current status

The complete redesign is implemented and verified. Existing v1 installations will be reset to the v2 neutral-workspace schema on first launch, as explicitly approved.
