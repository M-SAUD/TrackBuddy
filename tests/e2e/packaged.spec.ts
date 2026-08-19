import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron,expect,test } from '@playwright/test';

test('packaged neutral workspace supports accounts, grouped transactions, edits, and relaunch',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'elite-ledger-e2e-v2-')),executablePath=path.resolve('out/Elite Auto Care Ledger-win32-x64/elite-auto-care-ledger.exe');
 let application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try{
  let window=await application.firstWindow();
  await expect(window).toHaveTitle('Elite Auto Care Ledger');
  await expect(window.getByRole('button',{name:'Minimize'})).toBeVisible();
  await window.getByLabel('PIN (4–12 digits)').fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();
  await expect(window.getByRole('heading',{name:'Create your first workspace'})).toBeVisible();
  await window.getByLabel('Workspace name').fill('E2E Workspace');await window.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByRole('heading',{name:'Welcome, E2E Workspace'})).toBeVisible();
  await window.getByRole('button',{name:'Accounts',exact:true}).click();await window.getByRole('button',{name:'Add account'}).click();
  await window.getByLabel('Name').fill('E2E Cash');await window.getByLabel('Opening amount').fill('100');await window.getByRole('button',{name:'Create account'}).click();
  await expect(window.getByText('E2E Cash',{exact:true})).toBeVisible();
  await window.getByRole('button',{name:'Transactions',exact:true}).click();await window.getByRole('button',{name:'New transaction'}).click();
  await window.getByLabel('Amount').fill('25');await window.getByLabel('From account').selectOption({label:'E2E Cash · LKR'});await window.getByLabel('Category').selectOption({index:1});await window.getByRole('button',{name:'Post transaction'}).click();
  await expect(window.getByText('Expense',{exact:true})).toBeVisible();
  await window.getByRole('button',{name:'Actions for Expense'}).click();await window.getByText('Edit',{exact:true}).click();await window.getByLabel('Amount').fill('30');await window.getByLabel('From account').selectOption({label:'E2E Cash · LKR'});await window.getByLabel('Category').selectOption({index:1});await window.getByRole('button',{name:'Save correction'}).click();
  await window.getByRole('button',{name:'Accounts',exact:true}).click();await window.getByRole('button',{name:/E2E Cash/}).click();
  await expect(window.getByRole('heading',{name:'E2E Cash'})).toBeVisible();await expect(window.getByText(/70\.00/).first()).toBeVisible();
  expect(fs.existsSync(path.join(data,'elite-ledger.sqlite'))).toBe(true);
  await application.close();application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});window=await application.firstWindow();await window.getByLabel('PIN').fill('2468');await window.getByRole('button',{name:'Unlock'}).click();await expect(window.getByRole('heading',{name:'Welcome, E2E Workspace'})).toBeVisible();
 }finally{await application.close().catch(()=>undefined);fs.rmSync(data,{recursive:true,force:true})}
});
