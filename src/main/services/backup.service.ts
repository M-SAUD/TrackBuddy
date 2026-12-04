import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { closeDatabase, getSqlite, openDatabase } from '../db/client';

const databaseName = 'elite-ledger.sqlite';
const stageName = '.trackbuddy-restore-stage';
const rollbackName = '.trackbuddy-restore-rollback';
const markerName = '.trackbuddy-restore-pending';
const fileSchema = z.object({ name: z.string().regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/), sha256: z.string().regex(/^[a-f0-9]{64}$/) });
const manifestSchema = z.object({ format: z.literal('trackbuddy-backup'), version: z.literal(1), createdAt: z.string(), database: z.object({ sha256: z.string().regex(/^[a-f0-9]{64}$/) }), attachments: z.array(fileSchema) });
type Manifest = z.infer<typeof manifestSchema>;

function hashFile(file: string): string {
  const hash = createHash('sha256'), fd = fs.openSync(file, 'r'), buffer = Buffer.allocUnsafe(1024 * 1024);
  try { let count: number; while ((count = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, count)); } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}
function requireFile(file: string) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Backup contains an invalid file.');
}
function safeName(name: string): string { return fileSchema.shape.name.parse(name); }
function inside(child: string, parent: string): boolean { const relative = path.relative(parent, child); return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative)); }

export function createLocalBackup(userDataPath: string, destinationRoot: string): string {
  const root = fs.realpathSync(destinationRoot), dataRoot = fs.realpathSync(userDataPath);
  if (inside(root, dataRoot)) throw new Error('Choose a backup location outside the app data folder.');
  const target = path.join(root, `TrackBuddy-backup-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`);
  fs.mkdirSync(target);
  try {
    const dbPath = path.join(target, databaseName), targetAttachments = path.join(target, 'attachments');
    fs.mkdirSync(targetAttachments);
    const attachmentRoot = path.join(dataRoot, 'attachments');
    const attachmentRootStat = fs.lstatSync(attachmentRoot);
    if (!attachmentRootStat.isDirectory() || attachmentRootStat.isSymbolicLink()) throw new Error('The current attachment folder is invalid.');
    getSqlite().prepare('VACUUM INTO ?').run(dbPath);
    const names = getSqlite().prepare('SELECT DISTINCT stored_name FROM attachments ORDER BY stored_name').all() as { stored_name: string }[];
    const attachments = names.map(({ stored_name }) => {
      const name = safeName(stored_name), source = path.join(dataRoot, 'attachments', name), destination = path.join(targetAttachments, name);
      requireFile(source); fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
      return { name, sha256: hashFile(destination) };
    });
    const manifest: Manifest = { format: 'trackbuddy-backup', version: 1, createdAt: new Date().toISOString(), database: { sha256: hashFile(dbPath) }, attachments };
    fs.writeFileSync(path.join(target, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx' });
    return target;
  } catch (error) { fs.rmSync(target, { recursive: true, force: true }); throw error; }
}

function validateBackup(directory: string): Manifest {
  const root = fs.realpathSync(directory), manifestFile = path.join(root, 'manifest.json');
  requireFile(manifestFile);
  if (fs.statSync(manifestFile).size > 10 * 1024 * 1024) throw new Error('Backup manifest is too large.');
  const manifest = manifestSchema.parse(JSON.parse(fs.readFileSync(manifestFile, 'utf8')));
  const attachmentDirectory = fs.lstatSync(path.join(root, 'attachments'));
  if (!attachmentDirectory.isDirectory() || attachmentDirectory.isSymbolicLink()) throw new Error('Backup attachment folder is invalid.');
  const database = path.join(root, databaseName); requireFile(database);
  if (hashFile(database) !== manifest.database.sha256) throw new Error('Backup database checksum does not match.');
  if (new Set(manifest.attachments.map((item) => item.name)).size !== manifest.attachments.length) throw new Error('Backup contains duplicate attachment names.');
  for (const item of manifest.attachments) { const file = path.join(root, 'attachments', safeName(item.name)); requireFile(file); if (hashFile(file) !== item.sha256) throw new Error(`Backup attachment ${item.name} is damaged.`); }
  const databaseProbe = new DatabaseSync(database, { readOnly: true });
  try {
    const version = Number((databaseProbe.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
    const integrity = databaseProbe.prepare('PRAGMA quick_check').get() as { quick_check: string };
    if (version !== 2 || integrity.quick_check !== 'ok') throw new Error('Backup database is unsupported or damaged.');
    const names = databaseProbe.prepare('SELECT DISTINCT stored_name FROM attachments ORDER BY stored_name').all() as { stored_name: string }[];
    const expected = names.map((item) => safeName(item.stored_name)).sort(), actual = manifest.attachments.map((item) => item.name).sort();
    if (JSON.stringify(expected) !== JSON.stringify(actual)) throw new Error('Backup does not contain every referenced attachment.');
  } finally { databaseProbe.close(); }
  return manifest;
}

export function recoverInterruptedRestore(userDataPath: string): void {
  const marker = path.join(userDataPath, markerName), rollback = path.join(userDataPath, rollbackName);
  if (!fs.existsSync(marker)) return;
  for (const name of [databaseName, 'attachments']) {
    const old = path.join(rollback, name), current = path.join(userDataPath, name);
    if (fs.existsSync(old)) { fs.rmSync(current, { recursive: true, force: true }); fs.renameSync(old, current); }
  }
  fs.rmSync(path.join(userDataPath, stageName), { recursive: true, force: true });
  fs.rmSync(marker, { force: true });
}

export function restoreLocalBackup(userDataPath: string, directory: string): void {
  const source = fs.realpathSync(directory), dataRoot = fs.realpathSync(userDataPath);
  if (inside(source, dataRoot)) throw new Error('Choose a backup outside the app data folder.');
  const manifest = validateBackup(source), stage = path.join(dataRoot, stageName), rollback = path.join(dataRoot, rollbackName), marker = path.join(dataRoot, markerName);
  if (fs.existsSync(marker)) throw new Error('An interrupted restore must be recovered before continuing.');
  if (fs.existsSync(rollback)) fs.renameSync(rollback, path.join(dataRoot, `pre-restore-${randomUUID()}`));
  if (fs.existsSync(stage)) fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(path.join(stage, 'attachments'), { recursive: true });
  try {
    fs.copyFileSync(path.join(source, databaseName), path.join(stage, databaseName), fs.constants.COPYFILE_EXCL);
    for (const item of manifest.attachments) fs.copyFileSync(path.join(source, 'attachments', item.name), path.join(stage, 'attachments', item.name), fs.constants.COPYFILE_EXCL);
    fs.copyFileSync(path.join(source, 'manifest.json'), path.join(stage, 'manifest.json'), fs.constants.COPYFILE_EXCL);
    validateBackup(stage);
    fs.mkdirSync(path.join(dataRoot, 'attachments'), { recursive: true });
    const currentAttachments = fs.lstatSync(path.join(dataRoot, 'attachments'));
    if (!currentAttachments.isDirectory() || currentAttachments.isSymbolicLink()) throw new Error('The current attachment folder is invalid.');
    fs.mkdirSync(rollback);
    fs.writeFileSync(marker, 'restore in progress', { flag: 'wx' });
    closeDatabase();
    if (['-wal', '-shm'].some((suffix) => fs.existsSync(path.join(dataRoot, `${databaseName}${suffix}`)))) throw new Error('Close any other TrackBuddy processes before restoring.');
    fs.renameSync(path.join(dataRoot, databaseName), path.join(rollback, databaseName));
    const attachments = path.join(dataRoot, 'attachments');
    if (fs.existsSync(attachments)) fs.renameSync(attachments, path.join(rollback, 'attachments'));
    fs.renameSync(path.join(stage, databaseName), path.join(dataRoot, databaseName));
    fs.renameSync(path.join(stage, 'attachments'), attachments);
    fs.rmSync(marker);
    fs.rmSync(stage, { recursive: true, force: true });
  } catch (error) { recoverInterruptedRestore(dataRoot); if (!fs.existsSync(marker)) openDatabase(dataRoot); throw error; }
}
