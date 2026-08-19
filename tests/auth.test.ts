import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, openDatabase } from '../src/main/db/client';
import { AuthService } from '../src/main/services/auth.service';

let directory = ''; let auth: AuthService;
beforeEach(() => { directory = fs.mkdtempSync(path.join(os.tmpdir(), 'elite-auth-test-')); openDatabase(directory); auth = new AuthService(); auth.initialize(); });
afterEach(() => { closeDatabase(); fs.rmSync(directory, { recursive: true, force: true }); });

describe('PIN lock', () => {
  it('stores a verifier, locks, rejects a wrong PIN, and accepts the right PIN', async () => {
    await auth.setupPin('2468'); expect(auth.status().locked).toBe(false); auth.lock(); expect(auth.status().locked).toBe(true);
    await expect(auth.unlockPin('1111')).rejects.toThrow('Incorrect PIN');
    await new Promise((resolve) => setTimeout(resolve, auth.status().retryAfterMs + 10)); await auth.unlockPin('2468'); expect(auth.status().locked).toBe(false);
  });
  it('rejects weak PIN formats', async () => { await expect(auth.setupPin('abc')).rejects.toThrow(); });
  it('does not allow an existing PIN to be reset through onboarding', async () => {
    await auth.setupPin('2468');
    await expect(auth.setupPin('1357')).rejects.toThrow('already configured');
  });
  it('rejects concurrent unlock attempts', async () => {
    await auth.setupPin('2468'); auth.lock();
    const first = auth.unlockPin('2468');
    await expect(auth.unlockPin('2468')).rejects.toThrow('already in progress');
    await first;
  });
});
