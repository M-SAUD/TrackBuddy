import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, open, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { app, shell } from 'electron';
import { z } from 'zod';
import { createLocalBackup, restoreLocalBackup } from './backup.service';
import { cloudLimit, cloudPartSize, openSnapshot, sealSnapshot } from './cloud-snapshot';
import type { BackupCredential } from './backup-crypto';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const accountSchema = z.object({ plan: z.enum(['individual', 'business', 'none']).nullable().optional(), cloudBackupAvailable: z.boolean() });
const vaultSchema = z.object({ id, kind: z.string(), role: z.string() });
const backupSchema = z.object({ id, bytes: z.number().int().positive().max(cloudLimit), createdAt: z.string(), partCount: z.number().int().positive().max(Math.ceil(cloudLimit / cloudPartSize)) });
let pending: { verifier: string; state: string; expires: number } | undefined;
let session: { token: string; expires: number } | undefined;
let prepared: { root: string; file: string; bytes: number; requestId: string; upload?: { vault: string; id: string; next: number } } | undefined;
let busy = false;

function endpoint() {
  try {
    const url = new URL(process.env.TRACKBUDDY_CLOUD_URL ?? '');
    return url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash ? url.origin : undefined;
  } catch { return undefined; }
}

function currentSession() {
  if (session && session.expires <= Date.now()) session = undefined;
  return session;
}

async function request(route: string, init: RequestInit = {}, authenticated = true) {
  const base = endpoint();
  if (!base) throw new Error('Cloud backup is not configured on this build.');
  const token = currentSession()?.token;
  if (authenticated && !token) throw new Error('Sign in to TrackBuddy Cloud.');
  const headers = new Headers(init.headers);
  if (authenticated) headers.set('Authorization', 'Bearer ' + token);
  const response = await fetch(base + route, { ...init, headers, redirect: 'error', signal: AbortSignal.timeout(90_000) });
  if (!response.ok) {
    if (response.status === 401 && authenticated) session = undefined;
    const reason = await response.json().catch(() => null) as { code?: string } | null;
    if (reason?.code === 'quota_exceeded') throw new Error('The vault is full or has too many unfinished uploads.');
    if (reason?.code === 'reauth_required') throw new Error('Sign out and sign in again before deleting the account.');
    if (reason?.code === 'cleanup_pending') throw new Error('Account deletion is in progress. Retry shortly to finish removing backups.');
    if (response.status === 402) throw new Error('An active Cloud plan is required.');
    if (response.status === 413 || response.status === 507) throw new Error('This backup exceeds the cloud storage allowance.');
    throw new Error('Cloud request failed (' + response.status + ').');
  }
  return response;
}

const json = (body: object): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const backupsRoute = (vault: unknown) => '/v1/vaults/' + id.parse(vault) + '/backups';

async function exclusive<T>(task: () => Promise<T>) {
  if (busy) throw new Error('Wait for the current cloud operation to finish.');
  busy = true;
  try { return await task(); } finally { busy = false; }
}

async function discardPrepared() {
  if (!prepared) return;
  const root = prepared.root;
  prepared = undefined;
  await rm(root, { recursive: true, force: true });
}

export async function acceptCloudCallback(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== 'trackbuddy:' || url.hostname !== 'cloud-auth') return;
  const flow = pending;
  const code = url.searchParams.get('code');
  if (!flow || flow.expires <= Date.now() || flow.state !== url.searchParams.get('state') || !code || code.length > 256) return;
  pending = undefined;
  const response = await request('/v1/desktop/session', json({ code, verifier: flow.verifier }), false);
  const result = z.object({ token: z.string().min(20).max(512), expiresAt: z.union([z.string(), z.number()]) }).parse(await response.json());
  const expires = typeof result.expiresAt === 'number' ? result.expiresAt : Date.parse(result.expiresAt);
  if (!Number.isFinite(expires) || expires <= Date.now()) throw new Error('Cloud session expired.');
  session = { token: result.token, expires };
}

export const cloud = {
  async status() {
    const configured = !!endpoint();
    if (!configured || !currentSession()) return { configured, connected: false };
    const account = accountSchema.parse(await (await request('/v1/account')).json());
    return { configured, connected: true, account: { ...account, plan: account.plan === "none" ? null : account.plan ?? null } };
  },
  async signIn() {
    if (currentSession()) return cloud.status();
    const base = endpoint();
    if (!base) throw new Error('Cloud backup is not configured on this build.');
    const verifier = randomBytes(32).toString('base64url'), state = randomBytes(24).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const url = new URL('/v1/desktop/authorize', base);
    url.search = new URLSearchParams({ challenge, state }).toString();
    pending = { verifier, state, expires: Date.now() + 10 * 60_000 };
    await shell.openExternal(url.href);
    return cloud.status();
  },
  signOut: () => exclusive(async () => {
    pending = undefined;
    try { if (currentSession()) await request('/v1/desktop/session', { method: 'DELETE' }); }
    finally { session = undefined; await discardPrepared(); }
  }),
  deleteAccount: () => exclusive(async () => {
    await request('/v1/account', { ...json({ confirmation: 'DELETE ACCOUNT' }), method: 'DELETE' });
    session = undefined;
    await discardPrepared();
  }),
  async vaults() {
    return z.object({ vaults: z.array(vaultSchema) }).parse(await (await request('/v1/vaults')).json()).vaults;
  },
  async backups(vault: unknown) {
    return z.object({ backups: z.array(backupSchema) }).parse(await (await request(backupsRoute(vault))).json()).backups;
  },
  prepare: (input: unknown) => exclusive(async () => {
    const password = z.string().min(12).max(1024).parse(input);
    if (!(await cloud.status()).account?.cloudBackupAvailable) throw new Error('An active Cloud plan is required.');
    await discardPrepared();
    const root = await mkdtemp(path.join(os.tmpdir(), 'trackbuddy-cloud-'));
    try {
      const snapshot = createLocalBackup(app.getPath('userData'), root);
      const file = path.join(root, 'backup.tbcloud');
      const result = await sealSnapshot(snapshot, file, password);
      await rm(snapshot, { recursive: true, force: true });
      prepared = { root, file, bytes: result.bytes, requestId: randomUUID() };
      return result;
    } catch (error) { await rm(root, { recursive: true, force: true }); throw error; }
  }),
  upload: (input: unknown) => exclusive(async () => {
    const vault = id.parse(input);
    if (!prepared) throw new Error('Prepare a backup first.');
    const backup = prepared, route = backupsRoute(vault), partCount = Math.ceil(backup.bytes / cloudPartSize);
    const target = (await cloud.vaults()).find(item => item.id === vault);
    if (target?.kind === 'team') throw new Error('Team backups require client-side key sharing. Use a personal vault in this build.');
    if (backup.upload && backup.upload.vault !== vault) throw new Error('Resume this backup in its original vault.');
    if (!backup.upload) {
      const result = z.object({ id }).parse(await (await request(route, json({ bytes: backup.bytes, partCount, idempotencyKey: backup.requestId }))).json());
      backup.upload = { vault, id: result.id, next: 0 };
    }
    const upload = backup.upload, handle = await open(backup.file, 'r');
    try {
      while (upload.next < partCount) {
        const offset = upload.next * cloudPartSize, length = Math.min(cloudPartSize, backup.bytes - offset);
        const part = new Uint8Array(length);
        if ((await handle.read(part, 0, length, offset)).bytesRead !== length) throw new Error('Prepared backup is incomplete.');
        await request(route + '/' + upload.id + '/parts/' + upload.next, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: part });
        upload.next++;
      }
      await request(route + '/' + upload.id + '/complete', { method: 'POST' });
    } finally { await handle.close(); }
    await discardPrepared();
  }),
  restore: (vault: unknown, backup: unknown, credential: BackupCredential) => exclusive(async () => {
    const backupId = id.parse(backup), route = backupsRoute(vault);
    const target = (await cloud.vaults()).find(item => item.id === vault);
    if (target?.kind === 'team') throw new Error('Team restores require client-side key sharing.');
    const selected = (await cloud.backups(vault)).find(item => item.id === backupId);
    if (!selected || selected.partCount !== Math.ceil(selected.bytes / cloudPartSize)) throw new Error('Backup is unavailable.');
    const root = await mkdtemp(path.join(os.tmpdir(), 'trackbuddy-restore-'));
    try {
      const file = path.join(root, 'download'), handle = await open(file, 'wx', 0o600);
      try {
        for (let index = 0; index < selected.partCount; index++) {
          const response = await request(route + '/' + backupId + '/parts/' + index);
          const length = Math.min(cloudPartSize, selected.bytes - index * cloudPartSize);
          const reader = response.body?.getReader();
          if (!reader) throw new Error('Cloud backup download was empty.');
          let received = 0;
          try {
            for (;;) {
              const chunk = await reader.read();
              if (chunk.done) break;
              received += chunk.value.length;
              if (received > length) throw new Error('Invalid cloud backup part size.');
              await handle.writeFile(chunk.value);
            }
          } finally { await reader.cancel().catch(() => undefined); }
          if (received !== length) throw new Error('Invalid cloud backup part size.');
        }
      } finally { await handle.close(); }
      const staging = path.join(root, 'snapshot');
      await openSnapshot(file, staging, credential);
      restoreLocalBackup(app.getPath('userData'), staging);
      return true;
    } finally { await rm(root, { recursive: true, force: true }); }
  }),
};
