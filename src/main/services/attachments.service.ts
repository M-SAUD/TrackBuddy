import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { dialog, shell } from 'electron';
import { getSqlite } from '../db/client';
import type { Attachment } from '../../shared/types';

const mimeTypes: Record<string, string> = { '.pdf':'application/pdf', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.doc':'application/msword', '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.xls':'application/vnd.ms-excel', '.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
export const allowedAttachmentExtensions = new Set(Object.keys(mimeTypes));
export class AttachmentsService {
  constructor(private readonly root: string) { fs.mkdirSync(root, { recursive: true }); }
  async select() { const selected = await dialog.showOpenDialog({ title: 'Choose reference file', properties: ['openFile'], filters: [{ name: 'Reference files', extensions: ['pdf','png','jpg','jpeg','webp','doc','docx','xls','xlsx'] }] }); if(selected.canceled||!selected.filePaths[0])return null; return {path:selected.filePaths[0],name:path.basename(selected.filePaths[0])}; }
  async add(workspaceId: string, journalId: string) {
    const selected = await dialog.showOpenDialog({ title: 'Attach receipt', properties: ['openFile'], filters: [{ name: 'Reference files', extensions: ['pdf','png','jpg','jpeg','webp','doc','docx','xls','xlsx'] }] });
    if (selected.canceled || !selected.filePaths[0]) return null;
    return this.addSelected(workspaceId,journalId,selected.filePaths[0]);
  }
  async addSelected(workspaceId:string,journalId:string,source:string): Promise<Attachment> { const extension = path.extname(source).toLowerCase(); if (!allowedAttachmentExtensions.has(extension)) throw new Error('Unsupported attachment type');
    const stats = fs.statSync(source); if (stats.size > 20 * 1024 * 1024) throw new Error('Attachment must be 20 MB or smaller');
    const attachmentId = randomUUID(); const storedName = `${attachmentId}${extension}`; fs.copyFileSync(source, path.join(this.root, storedName));
    const createdAt = new Date().toISOString(), mimeType = mimeTypes[extension]!; getSqlite().prepare('INSERT INTO attachments (id,workspace_id,journal_id,original_name,stored_name,mime_type,size,created_at) VALUES (?,?,?,?,?,?,?,?)').run(attachmentId, workspaceId, journalId, path.basename(source), storedName, mimeType, stats.size, createdAt);
    return { id: attachmentId, journalId, name: path.basename(source), mimeType, size: stats.size, createdAt };
  }
  removeStoredFiles(names:string[]) { for (const name of names) fs.rmSync(path.join(this.root, path.basename(name)), { force: true }); }
  list(journalId: string): Attachment[] { return getSqlite().prepare('SELECT id,journal_id as journalId,original_name as name,mime_type as mimeType,size,created_at as createdAt FROM attachments WHERE journal_id=? ORDER BY created_at').all(journalId) as Attachment[]; }
  async open(attachmentId: string) { const item = getSqlite().prepare('SELECT stored_name FROM attachments WHERE id=?').get(attachmentId) as { stored_name: string } | undefined; if (!item) throw new Error('Attachment not found'); const result = await shell.openPath(path.join(this.root, path.basename(item.stored_name))); if (result) throw new Error(result); }
}
