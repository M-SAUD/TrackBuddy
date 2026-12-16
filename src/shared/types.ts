export type Id = string;
export type DecimalString = string;
export type AccountType = 'cash' | 'debit_card' | 'credit_card' | 'virtual' | 'investment' | 'receivable' | 'payable';
export type CategoryKind = 'income' | 'expense';
export type AccountClass = 'asset' | 'liability' | 'equity' | 'income' | 'expense';
export type EntryType = 'income' | 'expense' | 'transfer' | 'adjustment' | 'manual' | 'invoice' | 'bill' | 'payment' | 'recurring' | 'reversal';
export type DocumentKind = 'invoice' | 'bill';
export type AppTheme = 'charcoal' | 'vercel' | 'midnight' | 'dark' | 'peach' | 'pink' | 'citrus';
export interface ApiError { code: string; message: string; fieldErrors?: Record<string, string>; details?: unknown }
export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError };
export interface Workspace { id: Id; name: string; locale: string; currency: string; timezone: string; fiscalYearStartMonth: number; createdAt: string }
export interface FinancialAccount { id: Id; workspaceId: Id; name: string; type: AccountType; currency: string; note?: string | null; icon?: string | null; color?: string | null; excludeFromTotal: boolean; isArchived: boolean; balance: DecimalString; createdAt: string }
export interface Category { id: Id; workspaceId: Id; name: string; kind: CategoryKind; icon?: string | null; color?: string | null; isArchived: boolean; createdAt: string }
export interface AccountCreateInput { workspaceId: Id; name: string; type: AccountType; currency: string; openingAmount?: string; note?: string; icon?: string; color?: string; excludeFromTotal?: boolean }
export interface AccountUpdateInput { name?: string; note?: string | null; icon?: string | null; color?: string | null; excludeFromTotal?: boolean }
export interface AccountBalanceAdjustmentInput { date: string; desiredBalance: DecimalString; note?: string }
export interface CategoryCreateInput { workspaceId: Id; name: string; kind: CategoryKind; icon?: string; color?: string }
export interface CategoryUpdateInput { name?: string; icon?: string | null; color?: string | null }
export interface JournalLineInput { accountId: Id; currency: string; debit: DecimalString; credit: DecimalString; memo?: string }
export interface TransactionInput { workspaceId: Id; date: string; type: 'income' | 'expense' | 'transfer'; amount: DecimalString; fromAccountId?: Id; toAccountId?: Id; categoryId?: Id; exchangeRate?: DecimalString; note?: string; reference?: string; tags?: string[] }
export interface JournalEntry { id: Id; workspaceId: Id; date: string; type: EntryType; description: string; note?: string | null; reference?: string | null; currency: string; amount: DecimalString; reconciled: boolean; deletedAt?: string | null; supersededById?: Id | null; reversesEntryId?: Id | null; fromAccountId?: Id; toAccountId?: Id; categoryId?: Id; exchangeRate?: DecimalString; createdAt: string; lines: JournalLineInput[] }
export interface AccountTransaction extends JournalEntry { runningBalance: DecimalString }
export interface AccountDetail { account: FinancialAccount; transactions: AccountTransaction[] }
export interface Attachment { id: Id; journalId: Id; name: string; mimeType: string; size: number; createdAt: string }
export interface Contact { id: Id; workspaceId: Id; name: string; type: 'customer' | 'vendor' | 'both'; email?: string | null; phone?: string | null; address?: string | null; isArchived: boolean }
export interface TaxRate { id: Id; workspaceId: Id; name: string; rate: DecimalString; mode: 'inclusive' | 'exclusive'; payableAccountId?: Id | null; receivableAccountId?: Id | null; isArchived: boolean }
export interface DocumentLineInput { description: string; categoryId: Id; quantity: DecimalString; unitPrice: DecimalString; taxRateId?: Id | null }
export interface DocumentInput { workspaceId: Id; kind: DocumentKind; contactId: Id; issueDate: string; dueDate: string; currency: string; note?: string; lines: DocumentLineInput[] }
export interface LedgerDocument { id: Id; workspaceId: Id; kind: DocumentKind; number: string; contactId: Id; contactName: string; issueDate: string; dueDate: string; currency: string; subtotal: DecimalString; taxTotal: DecimalString; total: DecimalString; status: 'posted' | 'paid' | 'overdue' | 'deleted'; note?: string | null; createdAt: string }
export interface RecurringRule { id: Id; workspaceId: Id; name: string; frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'; interval: number; nextDueDate: string; template: TransactionInput; isActive: boolean }
export interface RecurringOccurrence { id: Id; ruleId: Id; ruleName: string; dueDate: string; status: 'pending' | 'posted' | 'skipped' }
export interface Budget { id: Id; workspaceId: Id; categoryId: Id; categoryName: string; period: 'monthly' | 'quarterly' | 'yearly'; startDate: string; plannedAmount: DecimalString; actualAmount: DecimalString; currency: string }
export type ReportType = 'profit-loss' | 'balance-sheet' | 'cash-flow' | 'net-worth' | 'category' | 'debt' | 'income-expense-trend';
export interface ReportSection { currency: string; rows: Array<{ id: Id; name: string; class?: AccountClass; amount: DecimalString }>; total: DecimalString }
export interface ReportTrendPoint { month: string; currency: string; income: DecimalString; expenses: DecimalString }
export interface ReportResult { type: ReportType; title: string; from: string; to: string; sections: ReportSection[]; trend?: ReportTrendPoint[]; excludesDeleted: boolean; generatedAt: string }
export interface DashboardData { cashFlow: ReportSection[]; trend: ReportTrendPoint[]; outstanding: LedgerDocument[]; overdueInvoices: number; upcomingBills: number; balances: ReportSection[]; income: ReportSection[]; expenses: ReportSection[]; recent: JournalEntry[]; budgetAlerts: Budget[]; pendingRecurring: number; overdueDocuments: number }
export interface AuditEvent { id: Id; workspaceId?: Id | null; entityType: string; entityId: Id; action: string; oldValue?: string | null; newValue?: string | null; note?: string | null; createdAt: string }
export interface AuthStatus { pinConfigured: boolean; locked: boolean; helloEnrolled: boolean; retryAfterMs: number }
export interface LedgerApi {
  system: { status(): Promise<Result<{ version: string; platform: string; webauthnOrigin: string }>>; minimize(): Promise<Result<void>>; toggleMaximize(): Promise<Result<boolean>>; close(): Promise<Result<void>> };
  workspaces: { list(): Promise<Result<Workspace[]>>; create(input: Omit<Workspace, 'id' | 'createdAt'>): Promise<Result<Workspace>>; createDemo(): Promise<Result<Workspace>>; isDemo(id: Id): Promise<Result<boolean>>; removeDemo(id: Id): Promise<Result<void>> };
  accounts: { list(workspaceId: Id, includeArchived?: boolean): Promise<Result<FinancialAccount[]>>; create(input: AccountCreateInput): Promise<Result<FinancialAccount>>; update(id: Id, input: AccountUpdateInput): Promise<Result<FinancialAccount>>; adjustBalance(id: Id, input: AccountBalanceAdjustmentInput): Promise<Result<JournalEntry>>; archive(id: Id, value: boolean): Promise<Result<void>>; delete(id: Id): Promise<Result<void>>; detail(id: Id): Promise<Result<AccountDetail>> };
  categories: { list(workspaceId: Id, includeArchived?: boolean): Promise<Result<Category[]>>; create(input: CategoryCreateInput): Promise<Result<Category>>; update(id: Id, input: CategoryUpdateInput): Promise<Result<Category>>; archive(id: Id, value: boolean): Promise<Result<void>>; delete(id: Id): Promise<Result<void>> };
  contacts: { list(workspaceId: Id): Promise<Result<Contact[]>>; create(input: Omit<Contact, 'id' | 'isArchived'>): Promise<Result<Contact>> };
  taxes: { list(workspaceId: Id): Promise<Result<TaxRate[]>>; create(input: Omit<TaxRate, 'id' | 'isArchived'>): Promise<Result<TaxRate>> };
  transactions: { milestoneCount(workspaceId: Id): Promise<Result<number>>; recordingTimes(workspaceId: Id): Promise<Result<string[]>>; list(workspaceId: Id, filters?: Record<string, string>): Promise<Result<JournalEntry[]>>; create(input: TransactionInput): Promise<Result<JournalEntry>>; replace(id: Id, input: TransactionInput): Promise<Result<JournalEntry>>; remove(id: Id, note?: string): Promise<Result<void>>; restore(id: Id): Promise<Result<void>>; reconcile(id: Id, value: boolean): Promise<Result<void>> };
  documents: { list(workspaceId: Id, kind?: DocumentKind): Promise<Result<LedgerDocument[]>>; create(input: DocumentInput): Promise<Result<LedgerDocument>>; pay(id: Id, accountId: Id, date: string): Promise<Result<LedgerDocument>> };
  recurring: { list(workspaceId: Id): Promise<Result<{ rules: RecurringRule[]; occurrences: RecurringOccurrence[] }>>; create(input: Omit<RecurringRule, 'id' | 'isActive'>): Promise<Result<RecurringRule>>; post(occurrenceId: Id): Promise<Result<JournalEntry>>; skip(occurrenceId: Id): Promise<Result<void>> };
  budgets: { list(workspaceId: Id): Promise<Result<Budget[]>>; upsert(input: Omit<Budget, 'id' | 'categoryName' | 'actualAmount'>): Promise<Result<Budget>> };
  reports: { generate(workspaceId: Id, type: ReportType, from: string, to: string): Promise<Result<ReportResult>>; dashboard(workspaceId: Id, from?: string, to?: string): Promise<Result<DashboardData>>; export(workspaceId: Id, type: ReportType, from: string, to: string, format: 'csv' | 'xlsx' | 'pdf'): Promise<Result<string | null>> };
  audit: { list(workspaceId: Id): Promise<Result<AuditEvent[]>> };
  cloud: {
    status(): Promise<Result<CloudStatus>>;
    signIn(): Promise<Result<CloudStatus>>;
    signOut(): Promise<Result<void>>;
    deleteAccount(): Promise<Result<boolean>>;
    vaults(): Promise<Result<CloudVault[]>>;
    backups(vaultId: string): Promise<Result<CloudBackup[]>>;
    prepare(password: string): Promise<Result<{ recoveryKey: string; bytes: number }>>;
    upload(vaultId: string): Promise<Result<void>>;
    restore(vaultId: string, backupId: string, credential: { kind: 'password' | 'recovery'; value: string }): Promise<Result<boolean>>;
  };
  backup: { create(): Promise<Result<string | null>>; restore(): Promise<Result<boolean>> };
  preferences: { theme(): Promise<Result<AppTheme>>; setTheme(theme: AppTheme): Promise<Result<AppTheme>> };
  attachments: { add(workspaceId: Id, journalId: Id): Promise<Result<Attachment | null>>; select(): Promise<Result<{path:string;name:string}|null>>; addSelected(workspaceId: Id, journalId: Id, path: string): Promise<Result<Attachment>>; list(journalId: Id): Promise<Result<Attachment[]>>; open(id: Id): Promise<Result<void>> };
  auth: { status(): Promise<Result<AuthStatus>>; setupPin(pin: string): Promise<Result<void>>; unlockPin(pin: string): Promise<Result<void>>; lock(): Promise<Result<void>>; helloCapability(): Promise<Result<boolean>>; registrationOptions(): Promise<Result<unknown>>; verifyRegistration(response: unknown): Promise<Result<void>>; authenticationOptions(): Promise<Result<unknown>>; verifyAuthentication(response: unknown): Promise<Result<void>>; removeHello(pin: string): Promise<Result<void>> };
}
declare global { interface Window { ledgerApi: LedgerApi } }

export interface CloudStatus { configured: boolean; connected: boolean; account?: { plan: 'individual' | 'business' | null; cloudBackupAvailable: boolean } }
export interface CloudVault { id: string; kind: string; role: string }
export interface CloudBackup { id: string; bytes: number; createdAt: string; partCount: number }
