# TrackBuddy

<p align="center">
  <strong>Track your money, simply.</strong>
</p>

<p align="center">
  A local-first desktop finance tracker for personal and business finances.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-in%20development-yellow" alt="Status">
  <img src="https://img.shields.io/badge/platform-desktop-blue" alt="Platform">
  <img src="https://img.shields.io/badge/Electron-React%20%2B%20TypeScript-blue" alt="Stack">
  <img src="https://img.shields.io/badge/database-SQLite-green" alt="Database">
</p>

---

## About TrackBuddy

**TrackBuddy** is a desktop finance tracking application designed to make managing money simple.

It supports both **personal** and **business** finances from the same application, allowing users to create separate profiles, manage multiple accounts, record transactions, monitor balances, and eventually analyze their financial activity through budgets and reports.

TrackBuddy is designed around a simple idea:

> Every movement of money should be easy to record, understand, and track.

---

## Features

### Profiles

Manage finances separately using different profiles.

* Personal profiles
* Business profiles
* Multiple business profiles
* Quick profile switching

### Accounts

Create and manage different types of financial accounts.

* Bank
* Cash
* Assets
* Liabilities
* Debt
* Equity

Each account has its own fixed currency selected when the account is created.

### Transactions

Track money moving in and out of your accounts.

Supported transaction types:

* Income
* Expense
* Transfer
* Adjustment

Transactions can include:

* Date
* Amount
* Category
* Account
* Notes
* Tags
* Reference number
* Reconciliation status

### Categories

Organize income and expenses using customizable categories.

Examples include:

**Income**

* Salary
* Business Income
* Freelance
* Investment Income
* Bonus
* Refund

**Expenses**

* Food
* Travel
* Rent
* Utilities
* Transportation
* Health
* Education
* Insurance
* Subscriptions
* Taxes

Categories can be customized to match how you manage your finances.

---

## Dashboard

The planned TrackBuddy dashboard will provide an overview of your finances including:

* Account balances
* Recent transactions
* Income and expenses
* Budget status
* Net worth
* Financial summaries

---

## Reports

TrackBuddy is planned to support financial reports including:

* Profit & Loss
* Balance Sheet
* Cash Flow Statement
* Net Worth
* Income by Category
* Expenses by Category
* Debt Payoff Progress
* Custom Date Comparisons

Reports are planned to support **PDF** and **Excel** export.

---

## Tech Stack

| Layer         | Technology          |
| ------------- | ------------------- |
| Desktop       | Electron            |
| Frontend      | React               |
| Language      | TypeScript          |
| Styling       | Tailwind CSS        |
| Components    | shadcn/ui + Radix   |
| Forms         | React Hook Form     |
| Validation    | Zod                 |
| State         | Zustand             |
| Database      | SQLite              |
| SQLite Driver | better-sqlite3      |
| ORM           | Drizzle ORM         |
| Charts        | Recharts            |
| Testing       | Vitest + Playwright |
| Packaging     | electron-builder    |

---

## Architecture

TrackBuddy separates the desktop application into three main layers:

```text
┌──────────────────────────────┐
│          Renderer            │
│                              │
│   React + TypeScript UI      │
│   Zustand                    │
│   Tailwind / shadcn          │
└──────────────┬───────────────┘
               │
               │ Typed API
               ▼
┌──────────────────────────────┐
│           Preload            │
│                              │
│       contextBridge          │
└──────────────┬───────────────┘
               │
               │ IPC
               ▼
┌──────────────────────────────┐
│        Electron Main         │
│                              │
│   Services                   │
│   Validation                 │
│   Database Access            │
│   File Access                │
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│          SQLite DB           │
│                              │
│   better-sqlite3 + Drizzle   │
└──────────────────────────────┘
```

The renderer does not directly access the database or Node.js APIs.

Database and filesystem operations remain inside the Electron main process.

---

## Project Structure

```text
trackbuddy/
│
├── forge.config.ts
├── package.json
├── tsconfig.json
├── vite.main.config.ts
├── vite.preload.config.ts
├── vite.renderer.config.ts
├── drizzle.config.ts
│
├── resources/
│
└── src/
    │
    ├── main/
    │   ├── main.ts
    │   ├── window.ts
    │   │
    │   ├── ipc/
    │   │   ├── accounts.ipc.ts
    │   │   ├── transactions.ipc.ts
    │   │   ├── categories.ipc.ts
    │   │   ├── budgets.ipc.ts
    │   │   ├── reports.ipc.ts
    │   │   └── settings.ipc.ts
    │   │
    │   ├── services/
    │   │   ├── accounts.service.ts
    │   │   ├── transactions.service.ts
    │   │   ├── categories.service.ts
    │   │   ├── budgets.service.ts
    │   │   ├── reports.service.ts
    │   │   ├── recurring.service.ts
    │   │   └── auditLog.service.ts
    │   │
    │   ├── db/
    │   │   ├── client.ts
    │   │   ├── schema.ts
    │   │   └── migrations/
    │   │
    │   └── security/
    │       ├── appLock.ts
    │       └── keychain.ts
    │
    ├── preload/
    │   └── preload.ts
    │
    ├── shared/
    │   ├── types/
    │   └── constants/
    │
    └── renderer/
        ├── App.tsx
        ├── renderer.tsx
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
        ├── stores/
        ├── hooks/
        └── lib/
```

---

## Data Model

TrackBuddy is built around several core entities.

### Profile

Represents a personal or business financial workspace.

### Account

Represents somewhere money or value is stored or owed.

Examples:

```text
Bank
Cash
Asset
Liability
Debt
Equity
```

### Transaction

Represents money moving between accounts or categories.

```text
Income
Expense
Transfer
Adjustment
```

### Category

Used to classify income and expenses.

### Budget

Stores planned spending or income amounts for specific periods.

### Recurring Rule

Defines automatically repeating transactions such as:

```text
Salary
Rent
Subscriptions
Loan payments
```

### Audit Log

Keeps a record of transaction changes so financial history does not silently disappear.

---

## Security

TrackBuddy is designed with desktop security in mind.

The application architecture uses:

```text
contextIsolation: true
nodeIntegration: false
```

The renderer communicates with the Electron main process through a restricted typed preload API.

### Security Roadmap

**Initial**

* PIN app lock
* Isolated renderer
* Restricted IPC API

**Planned**

* OS biometrics
* Secure keychain storage
* Full local database encryption

---

## Local-First

TrackBuddy is designed as a **local-first application**.

Your financial database lives locally on your computer rather than requiring an online account for normal operation.

Future cloud backup or synchronization is intended to remain optional.

---

### Future Implementation

* [ ] Optional cloud backup
* [ ] Optional sync
* [ ] Multi-user bookkeeping
* [ ] Team roles
* [ ] Mobile companion app
* [ ] Cross-currency net worth reporting

---

## Development

Clone the repository:

```bash
git clone <your-repository-url>
cd trackbuddy
```

Install dependencies:

```bash
npm install
```

Run the development build using the scripts configured in `package.json`.

```bash
npm start
```

> Development commands may change as the project configuration evolves.

---

## Philosophy

TrackBuddy aims to make financial tracking:

**Simple. Private. Understandable.**

No complicated workflow should stand between you and knowing where your money went.

---

## Contributing

TrackBuddy is currently under development.

Issues, ideas, bug reports, and feature suggestions are welcome as the project evolves.

---

## License

License information will be added once the project's distribution license is finalized.

---

<p align="center">
  <strong>TrackBuddy</strong>
  <br>
  Track your money, simply.
</p>