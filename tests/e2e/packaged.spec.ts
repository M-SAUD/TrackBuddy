import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron,expect,test } from '@playwright/test';

test('packaged neutral workspace supports accounts, grouped transactions, edits, and relaunch',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'elite-ledger-e2e-v2-')),executablePath=path.resolve('out/Arham Ledger-win32-x64/arham-ledger.exe');
 let application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try{
  let window=await application.firstWindow();
  await expect(window).toHaveTitle('TrackBuddy');
  await expect(window.getByRole('button',{name:'Minimize'})).toBeVisible();
  await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();
  await expect(window.getByRole('heading',{name:'Make TrackBuddy yours'})).toBeVisible();
  await window.screenshot({path:'test-results/onboarding.png'});
  await window.getByText('Business finances',{exact:true}).click();
  await window.getByRole('button',{name:'Continue'}).click();
  await window.getByText('Plan budgets',{exact:true}).click();
  await window.getByRole('button',{name:'Continue'}).click();
  await expect(window.getByRole('heading',{name:'Create your first workspace'})).toBeVisible();
  await window.getByLabel('Workspace name').fill('E2E Workspace');await window.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByRole('combobox').first()).toHaveText('E2E Workspace');
  await window.getByRole('button',{name:'Accounts',exact:true}).click();await window.getByRole('button',{name:'Add account'}).click();
  await window.getByLabel('Name').fill('E2E Cash');await window.getByLabel('Opening amount').fill('100');await window.getByRole('button',{name:'Create account'}).click();
  await expect(window.getByText('E2E Cash',{exact:true})).toBeVisible();
  await window.getByRole('button',{name:'Transactions',exact:true}).click();await window.getByRole('button',{name:'New transaction'}).click();
  await window.getByRole('textbox',{name:'Amount',exact:true}).fill('25');await window.getByLabel('From account').selectOption({index:1});await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Post transaction'}).click();
  await expect(window.getByText('Groceries / Food',{exact:true}).first()).toBeVisible();
  await window.getByRole('button',{name:'Actions for Expense'}).click();await window.getByText('Edit',{exact:true}).click();await window.getByRole('textbox',{name:'Amount',exact:true}).fill('30');await window.getByLabel('From account').selectOption({index:1});await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Save correction'}).click();
  await window.getByRole('button',{name:'Accounts',exact:true}).click();await window.getByRole('button',{name:/E2E Cash/}).click();
  await expect(window.getByRole('heading',{name:'E2E Cash'})).toBeVisible();await expect(window.getByText(/70\.00/).first()).toBeVisible();
  expect(fs.existsSync(path.join(data,'elite-ledger.sqlite'))).toBe(true);
  await application.close();application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});window=await application.firstWindow();await window.getByLabel('PIN').fill('2468');await window.getByRole('button',{name:'Unlock'}).click();await expect(window.getByRole('combobox').first()).toHaveText('E2E Workspace');
 }finally{await application.close().catch(()=>undefined);fs.rmSync(data,{recursive:true,force:true})}
});

test('sample workspace is separate and can be removed',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'trackbuddy-demo-e2e-')),executablePath=path.resolve('out/Arham Ledger-win32-x64/arham-ledger.exe');
 const application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try {const window=await application.firstWindow();await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();await window.getByRole('button',{name:'Explore sample data'}).click();await expect(window.getByText('Sample income',{exact:true})).toBeVisible();await window.getByRole('button',{name:'Settings',exact:true}).click();window.on('dialog',(dialog)=>dialog.accept());await window.getByRole('button',{name:'Remove sample workspace'}).click();await expect(window.getByRole('heading',{name:'Make TrackBuddy yours'})).toBeVisible();} finally {await application.close();fs.rmSync(data,{recursive:true,force:true})}
});
