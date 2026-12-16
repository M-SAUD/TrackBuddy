import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, open, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import { decryptBackup, encryptBackup, type BackupCredential } from './backup-crypto';

export const cloudLimit = 1_000_000_000;
export const cloudPartSize = 8 * 1024 * 1024;
const magic = Buffer.from('TBCL0001');
const filesSchema = z.array(z.object({
  name: z.string().regex(/^(elite-ledger\.sqlite|manifest\.json|attachments\/[A-Za-z0-9_-]+\.[A-Za-z0-9]+)$/),
  bytes: z.number().int().nonnegative().max(cloudLimit),
})).min(2).max(40_000);
const maxHeader = 4 * 1024 * 1024;

export async function sealSnapshot(root: string, output: string, password: string) {
  const names = ['elite-ledger.sqlite', 'manifest.json', ...(await readdir(path.join(root, 'attachments'))).map(name => 'attachments/' + name)];
  const files = filesSchema.parse(await Promise.all(names.map(async name => ({ name, bytes: (await stat(path.join(root, name))).size }))));
  const key = randomBytes(32);
  try {
    const { envelope, recoveryKey } = encryptBackup(key, password);
    const nonce = randomBytes(12);
    const header = Buffer.from(JSON.stringify({ envelope, nonce: nonce.toString('base64url') }));
    const prefix = Buffer.alloc(12);
    magic.copy(prefix);
    prefix.writeUInt32BE(header.length, 8);
    const inventory = Buffer.from(JSON.stringify(files));
    const inventoryLength = Buffer.alloc(4);
    inventoryLength.writeUInt32BE(inventory.length);
    const bytes = prefix.length + header.length + 4 + inventory.length + files.reduce((total, file) => total + file.bytes, 0) + 16;
    if (header.length > maxHeader || inventory.length > maxHeader || bytes > cloudLimit) throw new Error('This backup exceeds the cloud storage allowance.');
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(Buffer.concat([prefix, header]));
    await pipeline(Readable.from((async function* () {
      yield prefix;
      yield header;
      yield cipher.update(inventoryLength);
      yield cipher.update(inventory);
      for (const file of files) {
        for await (const chunk of createReadStream(path.join(root, file.name))) yield cipher.update(chunk);
      }
      yield cipher.final();
      yield cipher.getAuthTag();
    })()), createWriteStream(output, { flags: 'wx', mode: 0o600 }));
    return { recoveryKey, bytes };
  } finally { key.fill(0); }
}

export async function openSnapshot(input: string, destination: string, credential: BackupCredential) {
  const handle = await open(input, 'r');
  const read = async (length: number, position: number) => {
    const buffer = Buffer.alloc(length);
    if ((await handle.read(buffer, 0, length, position)).bytesRead !== length) throw new Error('Incomplete cloud backup.');
    return buffer;
  };
  let key: Buffer | undefined;
  try {
    const size = (await handle.stat()).size;
    const prefix = await read(12, 0);
    const headerBytes = prefix.readUInt32BE(8);
    if (!prefix.subarray(0, 8).equals(magic) || headerBytes > maxHeader || size > cloudLimit || 28 + headerBytes > size) throw new Error('Invalid cloud backup format.');
    const header = await read(headerBytes, 12);
    const info = z.object({ envelope: z.unknown(), nonce: z.string().regex(/^[A-Za-z0-9_-]{16}$/) }).parse(JSON.parse(header.toString('utf8')));
    key = decryptBackup(info.envelope, credential);
    if (key.length !== 32) throw new Error('Invalid cloud backup key.');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(info.nonce, 'base64url'));
    decipher.setAAD(Buffer.concat([prefix, header]));
    decipher.setAuthTag(await read(16, size - 16));
    let offset = 12 + headerBytes;
    const inventorySize = decipher.update(await read(4, offset)).readUInt32BE();
    offset += 4;
    if (inventorySize > maxHeader || offset + inventorySize > size - 16) throw new Error('Invalid cloud backup inventory.');
    const files = filesSchema.parse(JSON.parse(decipher.update(await read(inventorySize, offset)).toString('utf8')));
    offset += inventorySize;
    const names = new Set(files.map(file => file.name.toLowerCase()));
    if (names.size !== files.length || !names.has('manifest.json') || !names.has('elite-ledger.sqlite')) throw new Error('Invalid cloud backup inventory.');
    if (files.reduce((total, file) => total + file.bytes, 0) + offset + 16 !== size) throw new Error('Invalid cloud backup size.');
    await mkdir(path.join(destination, 'attachments'), { recursive: true, mode: 0o700 });
    for (const entry of files) {
      const file = await open(path.join(destination, entry.name), 'wx', 0o600);
      try {
        let remaining = entry.bytes;
        while (remaining) {
          const length = Math.min(remaining, 1024 * 1024);
          const plaintext = decipher.update(await read(length, offset));
          await file.writeFile(plaintext);
          offset += length;
          remaining -= length;
        }
      } finally { await file.close(); }
    }
    decipher.final();
  } finally { key?.fill(0); await handle.close(); }
}
