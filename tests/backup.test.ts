import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, getSqlite, openDatabase } from '../src/main/db/client';
import { LedgerService } from '../src/main/services/ledger.service';
import { createLocalBackup, recoverInterruptedRestore, restoreLocalBackup } from '../src/main/services/backup.service';

let root = '', data = '', destination = '';
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'trackbuddy-backup-test-'));
  data = path.join(root, 'data'); destination = path.join(root, 'backups');
  fs.mkdirSync(destination); openDatabase(data); fs.mkdirSync(path.join(data, 'attachments'));
});
afterEach(() => { closeDatabase(); fs.rmSync(root, { recursive: true, force: true }); });

function createData(name: string) {
  const service = new LedgerService();
  const workspace = service.createWorkspace({ name, locale: 'en-US', currency: 'USD', timezone: 'UTC', fiscalYearStartMonth: 1 });
  getSqlite().prepare('INSERT INTO attachments (id,workspace_id,journal_id,original_name,stored_name,mime_type,size,created_at) VALUES (?,?,?,?,?,?,?,?)').run('receipt-id', workspace.id, 'journal-id', 'receipt.txt', 'receipt-id.txt', 'text/plain', 7, new Date().toISOString());
  fs.writeFileSync(path.join(data, 'attachments', 'receipt-id.txt'), 'receipt');
  return workspace;
}

describe('local backup', () => {
  it('restores a consistent database and attachments while keeping pre-restore data', () => {
    createData('Original');
    const folder = createLocalBackup(data, destination);
    getSqlite().prepare('UPDATE workspaces SET name=?').run('Changed');
    fs.writeFileSync(path.join(data, 'attachments', 'receipt-id.txt'), 'changed');
    restoreLocalBackup(data, folder); openDatabase(data);
    expect((getSqlite().prepare('SELECT name FROM workspaces').get() as {name:string}).name).toBe('Original');
    expect(fs.readFileSync(path.join(data, 'attachments', 'receipt-id.txt'), 'utf8')).toBe('receipt');
    expect(fs.readFileSync(path.join(data, '.trackbuddy-restore-rollback', 'attachments', 'receipt-id.txt'), 'utf8')).toBe('changed');
  });
  it('rejects a damaged backup without changing current data', () => {
    createData('Original'); const folder = createLocalBackup(data, destination);
    getSqlite().prepare('UPDATE workspaces SET name=?').run('Keep me');
    fs.writeFileSync(path.join(folder, 'attachments', 'receipt-id.txt'), 'tampered');
    expect(() => restoreLocalBackup(data, folder)).toThrow('damaged');
    expect((getSqlite().prepare('SELECT name FROM workspaces').get() as {name:string}).name).toBe('Keep me');
    expect(fs.readFileSync(path.join(data, 'attachments', 'receipt-id.txt'), 'utf8')).toBe('receipt');
  });
  it('rolls back an interrupted restore before database open', () => {
    createData('Safe original'); closeDatabase();
    const rollback = path.join(data, '.trackbuddy-restore-rollback'); fs.mkdirSync(rollback);
    fs.writeFileSync(path.join(data, '.trackbuddy-restore-pending'), 'restore in progress');
    fs.renameSync(path.join(data, 'elite-ledger.sqlite'), path.join(rollback, 'elite-ledger.sqlite'));
    fs.renameSync(path.join(data, 'attachments'), path.join(rollback, 'attachments'));
    fs.writeFileSync(path.join(data, 'elite-ledger.sqlite'), 'partial replacement');
    fs.mkdirSync(path.join(data, 'attachments'));
    recoverInterruptedRestore(data); openDatabase(data);
    expect((getSqlite().prepare('SELECT name FROM workspaces').get() as {name:string}).name).toBe('Safe original');
    expect(fs.readFileSync(path.join(data, 'attachments', 'receipt-id.txt'), 'utf8')).toBe('receipt');
  });
  it.each([0, 1, 2, 3, 4])('recovers after restore move %i', (moves) => {
    createData('Recovery copy'); closeDatabase();
    const rollback = path.join(data, '.trackbuddy-restore-rollback'), stage = path.join(data, '.trackbuddy-restore-stage');
    fs.mkdirSync(rollback); fs.mkdirSync(path.join(stage, 'attachments'), { recursive: true });
    fs.writeFileSync(path.join(stage, 'elite-ledger.sqlite'), 'replacement');
    fs.writeFileSync(path.join(stage, 'attachments', 'receipt-id.txt'), 'replacement');
    fs.writeFileSync(path.join(data, '.trackbuddy-restore-pending'), 'restore in progress');
    if (moves >= 1) fs.renameSync(path.join(data, 'elite-ledger.sqlite'), path.join(rollback, 'elite-ledger.sqlite'));
    if (moves >= 2) fs.renameSync(path.join(data, 'attachments'), path.join(rollback, 'attachments'));
    if (moves >= 3) fs.renameSync(path.join(stage, 'elite-ledger.sqlite'), path.join(data, 'elite-ledger.sqlite'));
    if (moves >= 4) fs.renameSync(path.join(stage, 'attachments'), path.join(data, 'attachments'));
    recoverInterruptedRestore(data); openDatabase(data);
    expect((getSqlite().prepare('SELECT name FROM workspaces').get() as {name:string}).name).toBe('Recovery copy');
    expect(fs.readFileSync(path.join(data, 'attachments', 'receipt-id.txt'), 'utf8')).toBe('receipt');
  });
  it('rejects a corrupt manifest and leaves the database accessible', () => {
    createData('Still here'); const folder = createLocalBackup(data, destination);
    fs.writeFileSync(path.join(folder, 'manifest.json'), '{');
    expect(() => restoreLocalBackup(data, folder)).toThrow();
    expect((getSqlite().prepare('SELECT name FROM workspaces').get() as {name:string}).name).toBe('Still here');
  });
  it('includes writes still in SQLite WAL and rejects sources inside app data', () => {
    createData('WAL data');
    getSqlite().prepare('UPDATE workspaces SET name=?').run('Latest WAL data');
    expect(fs.existsSync(path.join(data, 'elite-ledger.sqlite-wal'))).toBe(true);
    const folder = createLocalBackup(data, destination);
    getSqlite().prepare('UPDATE workspaces SET name=?').run('Newer data');
    restoreLocalBackup(data, folder); openDatabase(data);
    expect((getSqlite().prepare('SELECT name FROM workspaces').get() as {name:string}).name).toBe('Latest WAL data');
    expect(() => restoreLocalBackup(data, data)).toThrow('outside the app data');
  });
  it('refuses restore when another database connection still owns the WAL', () => {
    createData('Do not replace'); const folder = createLocalBackup(data, destination);
    const other = new DatabaseSync(path.join(data, 'elite-ledger.sqlite'));
    try {
      other.prepare('SELECT name FROM workspaces').get();
      expect(() => restoreLocalBackup(data, folder)).toThrow('other TrackBuddy processes');
      expect((getSqlite().prepare('SELECT name FROM workspaces').get() as {name:string}).name).toBe('Do not replace');
      expect(fs.readFileSync(path.join(data, 'attachments', 'receipt-id.txt'), 'utf8')).toBe('receipt');
    } finally { other.close(); }
  });
  it('refuses to save inside application data', () => {
    expect(() => createLocalBackup(data, data)).toThrow('outside the app data');
  });
});
