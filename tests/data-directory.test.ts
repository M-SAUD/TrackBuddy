import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect,it } from 'vitest';
import { dataDirectory } from '../src/main/data-directory';

it.each(['Arham Ledger','TrackBuddy'])('keeps %s data in place and refuses conflicting installs', name=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'tillgrove-profile-'));
  try {
    const fresh=path.join(root,'Tillgrove'), old=path.join(root,name);
    expect(dataDirectory(root)).toBe(fresh);
    fs.mkdirSync(old);
    fs.writeFileSync(path.join(old,'.trackbuddy-restore-pending'),'fixture');
    expect(dataDirectory(root)).toBe(old);
    fs.writeFileSync(path.join(old,'elite-ledger.sqlite'),'fiction');
    fs.mkdirSync(fresh);
    fs.writeFileSync(path.join(fresh,'elite-ledger.sqlite'),'other');
    expect(()=>dataDirectory(root)).toThrow('Multiple ledger folders');
    expect(fs.readFileSync(path.join(old,'elite-ledger.sqlite'),'utf8')).toBe('fiction');
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
