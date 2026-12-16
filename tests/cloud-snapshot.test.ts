import { afterEach, expect, test } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openSnapshot, sealSnapshot } from '../src/main/services/cloud-snapshot';

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

test('streamed backup protects filenames, restores by recovery key, and rejects modified bytes', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'tb-snapshot-test-'));
  roots.push(root);
  const source = path.join(root, 'source'), archive = path.join(root, 'archive');
  await mkdir(path.join(source, 'attachments'), { recursive: true });
  await writeFile(path.join(source, 'elite-ledger.sqlite'), Buffer.alloc(17 * 1024 * 1024, 42));
  await writeFile(path.join(source, 'manifest.json'), 'private manifest');
  await writeFile(path.join(source, 'attachments', 'private-receipt.pdf'), 'private receipt');
  const sealed = await sealSnapshot(source, archive, 'test backup password');
  const bytes = await readFile(archive);
  expect(sealed.bytes).toBe(bytes.length);
  expect(bytes.includes('private-receipt.pdf')).toBe(false);
  const restored = path.join(root, 'restored');
  await openSnapshot(archive, restored, { kind: 'recovery', value: sealed.recoveryKey });
  expect(await readFile(path.join(restored, 'attachments', 'private-receipt.pdf'), 'utf8')).toBe('private receipt');
  expect((await readFile(path.join(restored, 'elite-ledger.sqlite'))).equals(Buffer.alloc(17 * 1024 * 1024, 42))).toBe(true);
  bytes[bytes.length - 17] = bytes[bytes.length - 17]! ^ 1;
  await writeFile(archive, bytes);
  await expect(openSnapshot(archive, path.join(root, 'damaged'), { kind: 'password', value: 'test backup password' })).rejects.toThrow();
});
