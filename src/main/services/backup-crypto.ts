import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scryptSync } from 'node:crypto';
import { z } from 'zod';

const FORMAT = 'trackbuddy-encrypted-backup';
const MAX_PLAINTEXT_BYTES = 16 * 1024 * 1024;
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const base64url = /^[A-Za-z0-9_-]*$/;
const encoded = (bytes: number) => z.string().length(Math.ceil(bytes * 4 / 3)).regex(base64url);
const slotSchema = z.object({
  salt: encoded(SALT_BYTES),
  nonce: encoded(NONCE_BYTES),
  wrappedKey: encoded(KEY_BYTES),
  tag: encoded(TAG_BYTES),
}).strict();
const envelopeSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  cipher: z.literal('AES-256-GCM'),
  plaintextBytes: z.number().int().min(0).max(MAX_PLAINTEXT_BYTES),
  password: slotSchema,
  recovery: slotSchema,
  nonce: encoded(NONCE_BYTES),
  ciphertext: z.string().max(Math.ceil(MAX_PLAINTEXT_BYTES * 4 / 3)).regex(base64url),
  tag: encoded(TAG_BYTES),
}).strict();

export type EncryptedBackupEnvelope = z.infer<typeof envelopeSchema>;
type Slot = z.infer<typeof slotSchema>;
export type BackupCredential = { kind: 'password'; value: string } | { kind: 'recovery'; value: string };

function encode(bytes: Uint8Array): string { return Buffer.from(bytes).toString('base64url'); }
function decode(value: string): Buffer {
  const result = Buffer.from(value, 'base64url');
  if (encode(result) !== value) throw new Error('Invalid backup envelope.');
  return result;
}
function passwordKey(password: string, salt: Buffer): Buffer {
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password, 'utf8') > 1024) throw new Error('Backup password must have at least 12 characters and at most 1024 UTF-8 bytes.');
  return scryptSync(password, salt, KEY_BYTES, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}
function recoveryKey(secret: string, salt: Buffer): Buffer {
  if (typeof secret !== 'string' || secret.length !== 43 || !base64url.test(secret)) throw new Error('Invalid recovery key.');
  const bytes = decode(secret);
  if (bytes.length !== KEY_BYTES) throw new Error('Invalid recovery key.');
  try { return Buffer.from(hkdfSync('sha256', bytes, salt, 'trackbuddy-backup-recovery-v1', KEY_BYTES)); }
  finally { bytes.fill(0); }
}
function seal(key: Buffer, plaintext: Buffer, aad: Buffer): { nonce: string; ciphertext: string; tag: string } {
  const nonce = randomBytes(NONCE_BYTES), cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { nonce: encode(nonce), ciphertext: encode(ciphertext), tag: encode(cipher.getAuthTag()) };
}
function open(key: Buffer, nonce: string, ciphertext: string, tag: string, aad: Buffer): Buffer {
  const decipher = createDecipheriv('aes-256-gcm', key, decode(nonce), { authTagLength: TAG_BYTES });
  decipher.setAAD(aad);
  decipher.setAuthTag(decode(tag));
  return Buffer.concat([decipher.update(decode(ciphertext)), decipher.final()]);
}
function wrap(dataKey: Buffer, key: Buffer, salt: Buffer, kind: 'password' | 'recovery'): Slot {
  const sealed = seal(key, dataKey, Buffer.from(`${FORMAT}:v1:${kind}`));
  return { salt: encode(salt), nonce: sealed.nonce, wrappedKey: sealed.ciphertext, tag: sealed.tag };
}
function associatedData(header: Pick<EncryptedBackupEnvelope, 'format' | 'version' | 'cipher' | 'plaintextBytes' | 'password' | 'recovery'>): Buffer {
  const slot = (value: Slot) => [value.salt, value.nonce, value.wrappedKey, value.tag];
  return Buffer.from(JSON.stringify([header.format, header.version, header.cipher, header.plaintextBytes, slot(header.password), slot(header.recovery)]));
}

/** This bounded primitive is not wired to cloud backup. Review its format and key lifecycle before production use. */
export function encryptBackup(plaintext: Uint8Array, password: string): { envelope: EncryptedBackupEnvelope; recoveryKey: string } {
  if (!(plaintext instanceof Uint8Array) || plaintext.byteLength > MAX_PLAINTEXT_BYTES) throw new Error('Backup payload exceeds the supported size.');
  const dataKey = randomBytes(KEY_BYTES), passwordSalt = randomBytes(SALT_BYTES), recoverySalt = randomBytes(SALT_BYTES), secret = randomBytes(KEY_BYTES);
  let passwordWrappingKey: Buffer | undefined, recoveryWrappingKey: Buffer | undefined;
  try {
    const recovery = encode(secret);
    passwordWrappingKey = passwordKey(password, passwordSalt);
    recoveryWrappingKey = recoveryKey(recovery, recoverySalt);
    const header = {
      format: FORMAT as typeof FORMAT,
      version: 1 as const,
      cipher: 'AES-256-GCM' as const,
      plaintextBytes: plaintext.byteLength,
      password: wrap(dataKey, passwordWrappingKey, passwordSalt, 'password'),
      recovery: wrap(dataKey, recoveryWrappingKey, recoverySalt, 'recovery'),
    };
    const sealed = seal(dataKey, Buffer.from(plaintext), associatedData(header));
    return { envelope: { ...header, ...sealed }, recoveryKey: recovery };
  } finally {
    dataKey.fill(0); secret.fill(0); passwordWrappingKey?.fill(0); recoveryWrappingKey?.fill(0);
  }
}

export function decryptBackup(input: unknown, credential: BackupCredential): Buffer {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) throw new Error('Invalid backup envelope.');
  const envelope = parsed.data;
  if (envelope.ciphertext.length !== Math.ceil(envelope.plaintextBytes * 4 / 3)) throw new Error('Invalid backup envelope.');
  let wrappingKey: Buffer | undefined, dataKey: Buffer | undefined;
  try {
    if (credential.kind !== 'password' && credential.kind !== 'recovery') throw new Error('Invalid credential.');
    const slot = envelope[credential.kind], salt = decode(slot.salt);
    wrappingKey = credential.kind === 'password' ? passwordKey(credential.value, salt) : recoveryKey(credential.value, salt);
    dataKey = open(wrappingKey, slot.nonce, slot.wrappedKey, slot.tag, Buffer.from(`${FORMAT}:v1:${credential.kind}`));
    if (dataKey.length !== KEY_BYTES) throw new Error('Invalid key.');
    const plaintext = open(dataKey, envelope.nonce, envelope.ciphertext, envelope.tag, associatedData(envelope));
    if (plaintext.length !== envelope.plaintextBytes) throw new Error('Invalid length.');
    return plaintext;
  } catch {
    throw new Error('Could not decrypt backup. Check the credential and backup file.');
  } finally {
    wrappingKey?.fill(0); dataKey?.fill(0);
  }
}
