import fs from 'node:fs';
import path from 'node:path';

// Only inspect known installation locations. A pending restore may temporarily lack the DB.
export function dataDirectory(root: string) {
  const folders = ['Tillgrove', 'Arham Ledger', 'TrackBuddy'].map(name => path.join(root,name));
  const existing = folders.filter(folder => {
    try {
      const names = fs.readdirSync(folder);
      return names.some(name => ['elite-ledger.sqlite', 'elite-ledger.sqlite-wal', '.trackbuddy-restore-pending', 'attachments'].includes(name));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
      throw error;
    }
  });
  if (existing.length > 1) throw new Error('Multiple ledger folders found. No files were changed. Contact support before opening Tillgrove.');
  return existing[0] ?? folders[0]!;
}
