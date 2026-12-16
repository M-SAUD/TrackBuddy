import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { z, ZodError } from 'zod';
import type { AttachmentsService } from './services/attachments.service';
import { authService } from './services/auth.service';
import { getSqlite } from './db/client';
import { reportCsv, reportPdf, reportXlsx } from './services/export.service';
import { cloud } from './services/cloud.service';
import { createLocalBackup, restoreLocalBackup } from './services/backup.service';
import { DomainError, ledgerService } from './services/ledger.service';
import type { Result } from '../shared/types';
import type { AppTheme } from '../shared/types';

// IPC arguments are validated by each domain service's Zod schema before mutation.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (event: IpcMainInvokeEvent, ...args: any[]) => unknown;
const errorResult = (error: unknown): Result<never> => {
  if (error instanceof ZodError) return { ok: false, error: { code: 'VALIDATION_ERROR', message: 'Check the highlighted fields.', fieldErrors: Object.fromEntries(error.issues.map((issue) => [issue.path.join('.') || 'form', issue.message])) } };
  if (error instanceof DomainError) return { ok: false, error: { code: error.code, message: error.message } };
  return { ok: false, error: { code: 'OPERATION_FAILED', message: error instanceof Error ? error.message : 'Unexpected error' } };
};

export function registerIpc(attachments: AttachmentsService, allowedOrigins: string[]) {
  const register = (channel: string, handler: Handler, requiresUnlock = true) => ipcMain.handle(channel, async (event, ...args) => {
    try {
      const frameUrl = event.senderFrame?.url;
      let senderOrigin = '';
      try { senderOrigin = frameUrl ? new URL(frameUrl).origin : ''; } catch { senderOrigin = ''; }
      if (!allowedOrigins.includes(senderOrigin)) throw new Error('Untrusted IPC sender');
      if (requiresUnlock && authService.status().locked) throw new Error('Ledger is locked');
      return { ok: true, data: await handler(event, ...args) };
    } catch (error) { return errorResult(error); }
  });

  register('system:status', () => ({ version: process.versions.electron, platform: process.platform, webauthnOrigin: authService.getOrigin() }), false);
  register('system:minimize', (event) => BrowserWindow.fromWebContents(event.sender)?.minimize(), false);
  register('system:toggle-maximize', (event) => { const window = BrowserWindow.fromWebContents(event.sender); if (!window) return false; if (window.isMaximized()) window.unmaximize(); else window.maximize(); return window.isMaximized(); }, false);
  register('system:close', (event) => BrowserWindow.fromWebContents(event.sender)?.close(), false);
  register('workspaces:list', () => ledgerService.listWorkspaces());
  register('workspaces:create', (_e, input) => ledgerService.createWorkspace(input));
  register('workspaces:create-demo', () => ledgerService.createDemo());
  register('workspaces:is-demo', (_e, id) => ledgerService.isDemo(id));
  register('workspaces:remove-demo', (_e, id) => { const files = ledgerService.removeDemo(id); attachments.removeStoredFiles(files); });
  register('accounts:list', (_e, workspaceId, archived) => ledgerService.listAccounts(workspaceId, archived));
  register('accounts:create', (_e, input) => ledgerService.createAccount(input));
  register('accounts:update', (_e, accountId, input) => ledgerService.updateAccount(accountId, input));
  register('accounts:adjust-balance', (_e, accountId, input) => ledgerService.adjustBalance(accountId, input));
  register('accounts:archive', (_e, accountId, value) => ledgerService.archiveAccount(accountId, value));
  register('accounts:delete', (_e, accountId) => ledgerService.deleteAccount(accountId));
  register('accounts:detail', (_e, accountId) => ledgerService.accountDetail(accountId));
  register('categories:list', (_e, workspaceId, archived) => ledgerService.listCategories(workspaceId, archived));
  register('categories:create', (_e, input) => ledgerService.createCategory(input));
  register('categories:update', (_e, categoryId, input) => ledgerService.updateCategory(categoryId, input));
  register('categories:archive', (_e, categoryId, value) => ledgerService.archiveCategory(categoryId, value));
  register('categories:delete', (_e, categoryId) => ledgerService.deleteCategory(categoryId));
  register('contacts:list', (_e, workspaceId) => ledgerService.listContacts(workspaceId));
  register('contacts:create', (_e, input) => ledgerService.createContact(input));
  register('taxes:list', (_e, workspaceId) => ledgerService.listTaxRates(workspaceId));
  register('taxes:create', (_e, input) => ledgerService.createTaxRate(input));
  register('transactions:milestone-count', (_e, workspaceId) => ledgerService.milestoneCount(z.string().min(1).max(100).parse(workspaceId)));
  register('transactions:recording-times', (_e, workspaceId) => ledgerService.recordingTimes(z.string().min(1).max(100).parse(workspaceId)));
  register('transactions:list', (_e, workspaceId, filters) => ledgerService.listTransactions(workspaceId, filters));
  register('transactions:create', (_e, input) => ledgerService.createTransaction(input));
  register('transactions:replace', (_e, entryId, input) => ledgerService.replaceTransaction(entryId, input));
  register('transactions:remove', (_e, entryId, note) => ledgerService.removeTransaction(entryId, note));
  register('transactions:restore', (_e, entryId) => ledgerService.restoreTransaction(entryId));
  register('transactions:reconcile', (_e, entryId, value) => ledgerService.reconcileTransaction(entryId, value));
  register('documents:list', (_e, workspaceId, kind) => ledgerService.listDocuments(workspaceId, kind));
  register('documents:create', (_e, input) => ledgerService.createDocument(input));
  register('documents:pay', (_e, documentId, accountId, date) => ledgerService.payDocument(documentId, accountId, date));
  register('recurring:list', (_e, workspaceId) => ledgerService.listRecurring(workspaceId));
  register('recurring:create', (_e, input) => ledgerService.createRecurring(input));
  register('recurring:post', (_e, occurrenceId) => ledgerService.postOccurrence(occurrenceId));
  register('recurring:skip', (_e, occurrenceId) => ledgerService.skipOccurrence(occurrenceId));
  register('budgets:list', (_e, workspaceId) => ledgerService.listBudgets(workspaceId));
  register('budgets:upsert', (_e, input) => ledgerService.upsertBudget(input));
  register('reports:generate', (_e, workspaceId, type, from, to) => ledgerService.report(workspaceId, type, from, to));
  register('reports:dashboard', (_e, workspaceId, from, to) => ledgerService.dashboard(workspaceId, from, to));
  register('reports:export', async (_e, workspaceId, type, from, to, format) => {
    const report = ledgerService.report(workspaceId, type, from, to); const extension = format === 'xlsx' ? 'xlsx' : format;
    const target = await dialog.showSaveDialog({ title: `Export ${report.title}`, defaultPath: `${report.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${to}.${extension}`, filters: [{ name: extension.toUpperCase(), extensions: [extension] }] });
    if (target.canceled || !target.filePath) return null;
    const data = format === 'csv' ? reportCsv(report) : format === 'xlsx' ? await reportXlsx(report) : await reportPdf(report);
    const resolved = path.resolve(target.filePath); fs.writeFileSync(resolved, data); return resolved;
  });
  register('cloud:status', cloud.status);
  register('cloud:sign-in', cloud.signIn);
  register('cloud:sign-out', cloud.signOut);
  register('cloud:delete-account', async () => {
    const confirmation = await dialog.showMessageBox({
      type: 'warning', buttons: ['Cancel', 'Delete cloud account'], defaultId: 0, cancelId: 0,
      message: 'Permanently delete your cloud account and its backups?',
      detail: 'This removes your cloud vault and any team access it provides. Your local ledger stays on this device.',
    });
    if (confirmation.response !== 1) return false;
    await cloud.deleteAccount();
    return true;
  });
  register('cloud:vaults', cloud.vaults);
  register('cloud:backups', (_event, vault) => cloud.backups(vault));
  register('cloud:prepare', (_event, password) => cloud.prepare(password));
  register('cloud:upload', (_event, vault) => cloud.upload(vault));
  register('cloud:restore', async (_event, vault, backup, rawCredential) => {
    const credential = z.object({ kind: z.enum(['password', 'recovery']), value: z.string().min(1).max(1024) }).parse(rawCredential);
    const confirmation = await dialog.showMessageBox({
      type: 'warning', buttons: ['Cancel', 'Restore backup'], defaultId: 0, cancelId: 0,
      message: 'Replace local data with this cloud backup?',
      detail: 'Tillgrove keeps a rollback copy and restarts. Unlock with the PIN from the backup.',
    });
    if (confirmation.response !== 1) return false;
    await cloud.restore(vault, backup, credential);
    setTimeout(() => { app.relaunch(); app.exit(0); }, 250);
    return true;
  });
  register('backup:create', async () => {
    const selection = await dialog.showOpenDialog({ title: 'Choose where to save your local backup', properties: ['openDirectory', 'createDirectory'] });
    if (selection.canceled || !selection.filePaths[0]) return null;
    return createLocalBackup(app.getPath('userData'), selection.filePaths[0]);
  });
  register('backup:restore', async () => {
    const selection = await dialog.showOpenDialog({ title: 'Choose a Tillgrove backup folder', properties: ['openDirectory'] });
    if (selection.canceled || !selection.filePaths[0]) return false;
    const confirmation = await dialog.showMessageBox({ type: 'warning', buttons: ['Cancel', 'Restore backup'], defaultId: 0, cancelId: 0, title: 'Restore local backup?', message: 'Restore all workspaces from this backup?', detail: 'This replaces your current data and attachments. A copy of the current data will be kept in the app data folder. The app will restart, and you will need the PIN from the backup.' });
    if (confirmation.response !== 1) return false;
    restoreLocalBackup(app.getPath('userData'), selection.filePaths[0]);
    setTimeout(() => { app.relaunch(); app.exit(0); }, 250);
    return true;
  });
  register('audit:list', (_e, workspaceId) => ledgerService.listAudit(workspaceId));
  register('preferences:theme', () => (getTheme()));
  register('preferences:set-theme', (_e, theme: AppTheme) => setTheme(theme));
  register('attachments:add', (_e, workspaceId, journalId) => attachments.add(workspaceId, journalId));
  register('attachments:select', () => attachments.select());
  register('attachments:add-selected', (_e, workspaceId, journalId, source) => attachments.addSelected(workspaceId, journalId, source));
  register('attachments:list', (_e, journalId) => attachments.list(journalId));
  register('attachments:open', (_e, attachmentId) => attachments.open(attachmentId));

  register('auth:status', () => authService.status(), false);
  register('auth:setup-pin', (_e, pin) => authService.setupPin(pin), false);
  register('auth:unlock-pin', (_e, pin) => authService.unlockPin(pin), false);
  register('auth:lock', () => authService.lock(), false);
  register('auth:hello-capability', () => true, false);
  register('auth:registration-options', () => authService.registrationOptions(), false);
  register('auth:verify-registration', (_e, response) => authService.verifyRegistration(response), false);
  register('auth:authentication-options', () => authService.authenticationOptions(), false);
  register('auth:verify-authentication', (_e, response) => authService.verifyAuthentication(response), false);
  register('auth:remove-hello', (_e, pin) => authService.removeHello(pin), false);
}

const themes = new Set<AppTheme>(['charcoal','vercel','midnight','dark','peach','pink','citrus']);
function getTheme(): AppTheme { return (getSqlite().prepare("SELECT value FROM settings WHERE key='app_theme'").get() as {value?: string}|undefined)?.value as AppTheme || 'charcoal'; }
function setTheme(theme: AppTheme): AppTheme { if (!themes.has(theme)) throw new Error('Unsupported theme'); getSqlite().prepare("INSERT INTO settings(key,value,updated_at) VALUES('app_theme',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").run(theme,new Date().toISOString()); return theme; }
