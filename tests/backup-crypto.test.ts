import { describe, expect, it } from 'vitest';
import { decryptBackup, encryptBackup, type EncryptedBackupEnvelope } from '../src/main/services/backup-crypto';

const password = 'correct horse battery staple';
const message = Buffer.from('A confidential backup\u0000with binary data', 'utf8');
const mutate = (value: string) => `${value[0] === 'A' ? 'B' : 'A'}${value.slice(1)}`;

describe('encrypted backup envelope', () => {
  it('recovers identical bytes with either the password or recovery key', () => {
    const { envelope, recoveryKey } = encryptBackup(message, password);
    expect(decryptBackup(envelope, { kind: 'password', value: password })).toEqual(message);
    expect(decryptBackup(envelope, { kind: 'recovery', value: recoveryKey })).toEqual(message);
    expect(JSON.stringify(envelope)).not.toContain(message.toString('utf8'));
    expect(JSON.stringify(envelope)).not.toContain(recoveryKey);
  });
  it('generates unique recovery credentials and ciphertext for each backup', () => {
    const first = encryptBackup(message, password), second = encryptBackup(message, password);
    expect(first.recoveryKey).not.toBe(second.recoveryKey);
    expect(first.envelope.ciphertext).not.toBe(second.envelope.ciphertext);
    expect(first.envelope.password.salt).not.toBe(second.envelope.password.salt);
  });
  it('rejects incorrect credentials and enforces a minimum password length', () => {
    const { envelope } = encryptBackup(message, password);
    expect(() => decryptBackup(envelope, { kind: 'password', value: 'another incorrect password' })).toThrow('Could not decrypt');
    expect(() => decryptBackup(envelope, { kind: 'recovery', value: 'A'.repeat(43) })).toThrow('Could not decrypt');
    expect(() => encryptBackup(message, 'short')).toThrow('at least 12');
  });
  it('rejects changes to ciphertext, tags, nonces, and either key wrapping slot', () => {
    const { envelope, recoveryKey } = encryptBackup(message, password);
    const changes: EncryptedBackupEnvelope[] = [
      { ...envelope, ciphertext: mutate(envelope.ciphertext) },
      { ...envelope, tag: mutate(envelope.tag) },
      { ...envelope, nonce: mutate(envelope.nonce) },
      { ...envelope, password: { ...envelope.password, salt: mutate(envelope.password.salt) } },
      { ...envelope, recovery: { ...envelope.recovery, wrappedKey: mutate(envelope.recovery.wrappedKey) } },
    ];
    for (const changed of changes) {
      expect(() => decryptBackup(changed, { kind: 'password', value: password })).toThrow();
      expect(() => decryptBackup(changed, { kind: 'recovery', value: recoveryKey })).toThrow();
    }
  });
  it('rejects malformed or unsupported headers, oversized inputs, and unknown fields', () => {
    const { envelope } = encryptBackup(message, password);
    for (const changed of [
      { ...envelope, version: 2 }, { ...envelope, cipher: 'AES-128-GCM' },
      { ...envelope, plaintextBytes: envelope.plaintextBytes + 1 }, { ...envelope, extra: 'unexpected' },
      { ...envelope, ciphertext: 'A'.repeat(23_000_000) },
    ]) expect(() => decryptBackup(changed, { kind: 'password', value: password })).toThrow();
    expect(() => encryptBackup(new Uint8Array(16 * 1024 * 1024 + 1), password)).toThrow('size');
  });
  it('accepts an empty payload without weakening authentication', () => {
    const { envelope, recoveryKey } = encryptBackup(Buffer.alloc(0), password);
    expect(decryptBackup(envelope, { kind: 'recovery', value: recoveryKey })).toEqual(Buffer.alloc(0));
    expect(() => decryptBackup({ ...envelope, tag: mutate(envelope.tag) }, { kind: 'recovery', value: recoveryKey })).toThrow();
  });
});
