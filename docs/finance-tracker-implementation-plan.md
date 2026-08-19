# Personal & Business Finance Tracker — Implementation Plan

An Electron desktop app for tracking income, expenses, and transfers — usable by individuals and by businesses (including multiple business profiles) from the same app.

---

## Core concept

- A **profile** is either "personal" or "business" (a user can have more than one business profile).
- Each profile has **accounts**: bank, cash, asset, liability, debt, equity.
- Every account is created with a **fixed currency**, set once at creation. All transactions in that account use that currency — no per-transaction currency picker.
- Every movement of money is a **transaction**: income, expense, transfer, or adjustment.
- Income and expense **categories** behave like accounts internally (money flows from an income category into a bank account, or from a bank account into an expense category), which is what makes reporting reliable.

---

## Overall tech stack

| Layer | Choice | Why |
|---|---|---|
| Shell | Electron | cross-platform desktop |
| UI | React + TypeScript | type safety matters for financial math |
| Styling | Tailwind CSS + shadcn/ui (Radix) | accessible components, fast to build |
| Forms/validation | React Hook Form + Zod | strict validation before anything touches the ledger |
| State | Zustand | lightweight, sufficient for this scope |
| Database | SQLite via `better-sqlite3` + Drizzle ORM | synchronous, fast, typed schema/migrations, runs in Electron's main process |
| IPC | `contextBridge` + typed preload API (`contextIsolation: true`, `nodeIntegration: false`) | renderer stays sandboxed; all DB access happens in main |
| Charts | Recharts | React-native charting for reports |
| File export | `exceljs` (Excel), `pdf-lib` / `jsPDF` (PDF) | |
| Packaging | electron-builder + electron-updater | installers + auto-update |
| Testing | Vitest (unit) + Playwright (E2E on packaged app) | |

---

## Project folder structure (Electron Forge + Vite + React + TypeScript)

Based on the `electron-forge` Vite+TypeScript template, expanded for this app's main/preload/renderer split and the services/IPC pattern described above.

```
finance-tracker/
├── forge.config.ts
├── package.json
├── tsconfig.json
├── vite.main.config.ts
├── vite.preload.config.ts
├── vite.renderer.config.ts
├── drizzle.config.ts
├── index.html
├── resources/                       # app icons, installer assets
│
└── src/
    ├── main/                        # Electron main process
    │   ├── main.ts                  # app entry point, creates the window
    │   ├── window.ts                # BrowserWindow config
    │   │
    │   ├── ipc/                     # ipcMain handlers, one file per domain
    │   │   ├── accounts.ipc.ts
    │   │   ├── transactions.ipc.ts
    │   │   ├── categories.ipc.ts
    │   │   ├── budgets.ipc.ts
    │   │   ├── reports.ipc.ts
    │   │   └── settings.ipc.ts
    │   │
    │   ├── services/                # business logic called by ipc handlers
    │   │   ├── accounts.service.ts
    │   │   ├── transactions.service.ts
    │   │   ├── categories.service.ts
    │   │   ├── budgets.service.ts
    │   │   ├── reports.service.ts
    │   │   ├── recurring.service.ts
    │   │   └── auditLog.service.ts
    │   │
    │   ├── db/
    │   │   ├── client.ts             # better-sqlite3 + Drizzle init
    │   │   ├── schema.ts             # Drizzle table definitions
    │   │   ├── migrations/           # drizzle-kit generated migrations
    │   │   └── seed.ts               # seeds default categories on first launch
    │   │
    │   └── security/
    │       ├── appLock.ts            # PIN / biometric gate on launch
    │       └── keychain.ts           # OS keychain access for secrets
    │
    ├── preload/
    │   └── preload.ts                # contextBridge — exposes a typed API only
    │
    ├── shared/                       # types/constants used by both main & renderer
    │   ├── types/
    │   │   ├── account.ts
    │   │   ├── transaction.ts
    │   │   ├── category.ts
    │   │   ├── budget.ts
    │   │   └── ipc-api.ts            # typed contract for the preload API
    │   └── constants/
    │       └── defaultCategories.ts  # the seeded income/expense list
    │
    └── renderer/                     # React app
        ├── renderer.tsx              # React root entry
        ├── App.tsx
        ├── index.css
        │
        ├── routes/
        │   ├── Dashboard/
        │   ├── Accounts/
        │   ├── Transactions/
        │   ├── Categories/
        │   ├── Budgets/
        │   ├── Reports/
        │   └── Settings/
        │
        ├── components/
        │   ├── ui/                   # shadcn/ui primitives
        │   ├── forms/
        │   │   ├── TransactionForm.tsx
        │   │   ├── AccountForm.tsx
        │   │   └── CategoryForm.tsx
        │   ├── charts/
        │   └── layout/
        │       ├── Sidebar.tsx
        │       └── ProfileSwitcher.tsx
        │
        ├── stores/                   # Zustand stores
        │   ├── useProfileStore.ts
        │   ├── useAccountStore.ts
        │   └── useTransactionStore.ts
        │
        ├── hooks/
        └── lib/
            └── ipc.ts                # thin typed wrapper around window.api
```

**Why this split:**
- `main/` never gets imported by the renderer — all database and filesystem access stays in the main process, matching the `contextIsolation: true` / `nodeIntegration: false` setup from the tech stack.
- `services/` holds the actual logic (transaction validation, balance calculation, adjustment recording, etc.), separate from `ipc/` which just wires that logic to IPC channels — makes the logic unit-testable without spinning up Electron.
- `shared/types` is the single source of truth for a `Transaction`, `Account`, etc. — both main and renderer import from here, so the typed IPC contract can't drift.
- `preload.ts` stays intentionally thin — it should only expose specific typed functions (`window.api.transactions.create(...)`), never raw `ipcRenderer`.

---

## Data model summary

- **Profile** — id, name, type (business / personal)
- **Account** — id, profile_id, name, type (bank, cash, asset, liability, debt, equity), currency (fixed at creation), opening_balance, is_active
- **Category** — id, profile_id, name, kind (income / expense), parent_category_id (for subcategories), icon, color, is_archived
- **Transaction** — id, profile_id, date, type (income / expense / transfer / adjustment), from_account_id, to_account_id, category_id, amount, note, tags[], attachment, reference_number, reconciled, recurring_rule_id, deleted_at
- **RecurringRule** — frequency, next_run_date, template transaction fields
- **Budget** — profile_id, category_id or account_id, period, planned_amount
- **AuditLog** — transaction_id, field_changed, old_value, new_value, changed_at, note

---

## Default (seeded) categories

On first launch, each profile is seeded with a starter set of categories so the app is usable right away. Users can rename, edit, delete, or add to these at any time (see Phase 1).

**Income**
- Salary
- Business Income
- Gift
- Bonus
- Freelance / Side Income
- Investment / Interest
- Refund
- Other

**Expense**
- Travel
- Phone / Communication
- Clothing
- Chemicals / Household Supplies
- Groceries / Food
- Rent / Mortgage
- Utilities (electricity, water, internet)
- Transportation / Fuel
- Health / Medical
- Entertainment
- Education
- Insurance
- Subscriptions
- Maintenance / Repairs
- Taxes
- Other

This list is a starting point, not a fixed set — treat it as editable seed data in the database rather than hardcoded values, so it's just as easy to adjust before launch as it is for a user to customize afterward.

---

## Phase 1 — MVP foundation

**Goal:** a working ledger that records real transactions and shows real balances.

**Features**
- Project scaffold: Electron + React + TypeScript + Tailwind + SQLite (better-sqlite3 + Drizzle)
- Profiles: create and switch between personal and business profiles
- Accounts: create/edit/archive accounts (bank, cash, asset, liability, debt, equity), currency selected once at creation and locked
- Categories: default seeded set of income/expense categories (see "Default (seeded) categories" above); user can add, rename, edit, and delete custom categories
- Transactions: record income, expense, and transfer; every transaction has a **note field**
- Transaction list with basic filters (date range, account, category)
- Per-account running balance
- Basic CSV export
- App lock: PIN set up in User Settings, required on app launch

**Stack for this phase:** Electron, React, TypeScript, Tailwind, shadcn/ui, Zustand, React Hook Form + Zod, better-sqlite3 + Drizzle ORM, electron-builder

---

## Phase 2 — Core feature expansion

**Goal:** make daily use fast and trustworthy.

**Features**
- **Amount adjustment**: if a user manually edits an account's balance directly (not via a normal transaction), the app auto-generates an **"Amount adjusted"** record (old amount → new amount, timestamp, optional note) — this is effectively a 4th transaction type
- Split transactions (one entry across multiple categories)
- Attach a photo/PDF receipt to any transaction
- Recurring transactions (rent, salary, subscriptions) with reminders and auto-generation
- Quick-add templates for frequent transactions
- Subcategories, plus icon/color per category
- Category archive (instead of hard delete) with reassignment of existing transactions when a category is removed
- Full-text search on notes/reference numbers
- Soft delete + audit log (every edit/delete is recorded, nothing disappears silently)
- Reconciliation: mark a transaction as cleared against a bank statement
- App lock upgraded to also support OS biometrics (Touch ID / Windows Hello) alongside PIN

**Stack additions:** local file storage for attachments (app data folder), a scheduler (e.g. `node-cron` or a custom date-diff runner) for generating recurring transactions

---

## Phase 3 — Budgets & reporting

**Goal:** turn recorded data into decisions.

**Features**
- Budgets per category or account, by period, with budget-vs-actual tracking and near-limit alerts
- Reports:
  - Profit & loss (income statement)
  - Balance sheet
  - Cash flow statement
  - Net worth over time
  - Category breakdown (spending/income by category)
  - Debt payoff progress
  - Custom date-range comparisons (this month vs last, this year vs last)
- Report export to PDF and Excel
- Home dashboard with summary widgets (balances, recent activity, budget status)

**Stack additions:** Recharts (charts), `exceljs` (Excel export), `pdf-lib` or `jsPDF` (PDF export)

---

## Phase 4 — Security, data portability & polish

**Goal:** make the app safe to trust with real financial data, and easy to move data in and out.

**Features**
- Full local database encryption at rest (e.g. SQLCipher)
- Full backup/restore (JSON)
- Bank statement import (CSV/OFX/QIF) to reduce manual entry
- Theme (light/dark) and currency/locale preferences
- Auto-update via electron-updater
- Testing pass: unit tests (Vitest) + E2E tests (Playwright) on the packaged app

**Stack additions:** SQLCipher bindings (or equivalent encrypted-SQLite driver), OS keychain access for secure key storage, an OFX/QIF parser library

---

## Phase 5 — Optional / future

Not scoped yet, but natural next steps once the core app is stable:
- Cloud backup/sync (opt-in, local-first remains the default)
- Multi-user / shared bookkeeping with roles (useful for small teams)
- Mobile companion app
- Cross-currency net worth view (consolidated reporting across accounts in different currencies)

---

## Notes on decisions already locked in

- **Currency** is set once per account at creation and does not change per transaction. Transfers between accounts of different currencies will need an exchange-rate step in that specific flow — worth a dedicated design pass in Phase 1 or 2.
- **App lock** for now means PIN + OS biometrics only (Phase 1–2). Full database encryption is deferred to Phase 4.
- **Amount adjustments** are always auto-recorded as their own transaction type, never silently applied.
- **Every transaction** — income, expense, transfer, or adjustment — has an optional note field.
