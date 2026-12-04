import fs from 'node:fs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron,expect,test } from '@playwright/test';

test('restores a local backup through the packaged app and reopens the ledger', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trackbuddy-restore-e2e-'));
  const data = path.join(root, 'data');
  const backups = path.join(root, 'backups');
  fs.mkdirSync(backups);
  const options = {
    executablePath: path.resolve('out/Arham Ledger-win32-x64/arham-ledger.exe'),
    args: [`--user-data-dir=${data}`],
  };
  let application = await electron.launch(options);
  try {
    let page = await application.firstWindow();
    await page.getByLabel(/^PIN/).fill('2468');
    await page.getByLabel('Confirm PIN').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    await page.getByRole('button', { name: 'Explore sample data' }).click();
    await expect(page.getByText('Sample income', { exact: true })).toBeVisible();

    await application.evaluate(({ dialog }, directory) => {
      Object.assign(dialog, {
        showOpenDialog: async () => ({ canceled: false, filePaths: [directory] }),
      });
    }, backups);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button', { name: 'Create backup', exact: true }).click();
    await expect(page.getByText('Backup saved to', { exact: false })).toBeVisible();
    const [backupName] = fs.readdirSync(backups);
    assert(backupName, 'Expected a backup directory');
    expect(backupName).toMatch(/^TrackBuddy-backup-/);

    await page.getByRole('button', { name: 'Accounts', exact: true }).click();
    await page.getByRole('button', { name: 'Add account', exact: true }).click();
    await page.getByLabel('Name').fill('Added after backup');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('button', { name: /Added after backup/ })).toBeVisible();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await application.evaluate(({ dialog, app }, folder) => {
      Object.assign(dialog, {
        showOpenDialog: async () => ({ canceled: false, filePaths: [folder] }),
        showMessageBox: async () => ({ response: 1, checkboxChecked: false }),
      });
      // Keep the replacement process under Playwright control.
      Object.assign(app, { relaunch: () => undefined });
    }, path.join(backups, backupName));
    const processExit = once(application.process(), 'exit');
    await page.getByRole('button', { name: 'Restore backup', exact: true }).click();
    await processExit;

    application = await electron.launch(options);
    page = await application.firstWindow();
    await page.getByLabel('PIN').fill('2468');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByText('Sample income', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Accounts', exact: true }).click();
    await expect(page.getByRole('button', { name: /Sample account/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Added after backup/ })).toHaveCount(0);
    expect(fs.existsSync(path.join(data, '.trackbuddy-restore-rollback', 'elite-ledger.sqlite'))).toBe(true);
  } finally {
    await application.close().catch(() => undefined);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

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
  const nav = window.getByRole('navigation',{name:'Workspace tools'});
  await expect(nav.getByRole('button',{name:'Budgets',exact:true})).toBeVisible();
  await expect(nav.getByRole('button',{name:'Audit history',exact:true})).toHaveCount(0);
  await window.getByText('More',{exact:true}).focus();
  await window.keyboard.press('Enter');
  await expect(nav.getByRole('button',{name:'Audit history',exact:true})).toBeVisible();
  await window.keyboard.press('Enter');
  await expect(window.getByRole('heading',{name:'Income and spending'})).toHaveCount(0);
  await expect(window.getByRole('heading',{name:'Start with an account'})).toBeVisible();await window.screenshot({path:'test-results/getting-started.png'});await window.getByRole('button',{name:'Add an account'}).click();
  await window.getByLabel('Name').fill('E2E Cash');await window.getByLabel('Opening amount').fill('100');await window.getByRole('button',{name:'Create account'}).click();
  await expect(window.getByRole('heading',{name:'Record your first transaction'})).toBeVisible();
  await window.getByRole('button',{name:'Transactions',exact:true}).click();await window.getByRole('button',{name:'New transaction'}).click();
  await window.getByRole('textbox',{name:'Amount',exact:true}).fill('25');await window.getByLabel('From account').selectOption({index:1});await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Post transaction'}).click();
  await expect(window.getByText('Groceries / Food',{exact:true}).first()).toBeVisible();
  await window.getByRole('button',{name:'Actions for Expense'}).click();await window.getByText('Edit',{exact:true}).click();await window.getByRole('textbox',{name:'Amount',exact:true}).fill('30');await window.getByLabel('From account').selectOption({index:1});await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Save correction'}).click();
  await window.getByRole('button',{name:'Accounts',exact:true}).click();await window.getByRole('button',{name:/E2E Cash/}).click();
  await expect(window.getByRole('heading',{name:'E2E Cash'})).toBeVisible();await expect(window.getByText(/70\.00/).first()).toBeVisible();
  expect(fs.existsSync(path.join(data,'elite-ledger.sqlite'))).toBe(true);
  await application.close();application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});window=await application.firstWindow();await window.getByLabel('PIN').fill('2468');await window.getByRole('button',{name:'Unlock'}).click();await expect(window.getByRole('combobox').first()).toHaveText('E2E Workspace');
  await window.getByRole('button',{name:'Settings',exact:true}).click();
  const cloud = window.getByRole('region',{name:'Cloud backup'});
  await expect(cloud).toContainText('$9 USD per month');
  await expect(cloud).toContainText('$15 USD per user per month');
  await expect(cloud).toContainText('Cloud plans are upcoming');
 }finally{await application.close().catch(()=>undefined);fs.rmSync(data,{recursive:true,force:true})}
});

test('sample workspace is separate and can be removed',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'trackbuddy-demo-e2e-')),executablePath=path.resolve('out/Arham Ledger-win32-x64/arham-ledger.exe');
 const application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try {const window=await application.firstWindow();await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();await window.getByRole('button',{name:'Explore sample data'}).click();await expect(window.getByText('Sample income',{exact:true})).toBeVisible();await window.getByRole('button',{name:'Settings',exact:true}).click();window.on('dialog',(dialog)=>dialog.accept());await window.getByRole('button',{name:'Remove sample workspace'}).click();await expect(window.getByRole('heading',{name:'Make TrackBuddy yours'})).toBeVisible();} finally {await application.close();fs.rmSync(data,{recursive:true,force:true})}
});


test('keeps transaction summaries and category charts separate by currency', async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'trackbuddy-currency-e2e-')),executablePath=path.resolve('out/Arham Ledger-win32-x64/arham-ledger.exe');
 const application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try {
  const window=await application.firstWindow();
  await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();await window.getByRole('button',{name:'Explore sample data'}).click();
  await expect(window.getByText('Sample income',{exact:true})).toBeVisible();
  await window.evaluate(async()=>{
   const unwrap=<T>(result:{ok:true;data:T}|{ok:false;error:{message:string}}):T=>{if(!result.ok)throw new Error(result.error.message);return result.data};
   const workspace=unwrap(await globalThis.window.ledgerApi.workspaces.list())[0]!;
   const account=unwrap(await globalThis.window.ledgerApi.accounts.create({workspaceId:workspace.id,name:'Rupee account',type:'cash',currency:'LKR',openingAmount:'0'}));
   const category=unwrap(await globalThis.window.ledgerApi.categories.list(workspace.id)).find(item=>item.kind==='expense')!;
   unwrap(await globalThis.window.ledgerApi.transactions.create({workspaceId:workspace.id,date:new Date().toISOString().slice(0,10),type:'expense',amount:'7',fromAccountId:account.id,categoryId:category.id}));
  });
  await window.getByRole('button',{name:'Refresh',exact:true}).click();
  const spending=window.locator('.pie-card').filter({has:window.getByRole('heading',{name:'Spending by category'})});
  await expect(spending.getByRole('heading',{name:'USD',exact:true})).toBeVisible();await expect(spending.getByRole('heading',{name:'LKR',exact:true})).toBeVisible();
  await window.getByRole('button',{name:'Transactions',exact:true}).click();
  await expect(window.getByRole('region',{name:'USD summary'})).toContainText('85.00');
  await expect(window.getByRole('region',{name:'LKR summary'})).toContainText('7.00');
 } finally {await application.close();fs.rmSync(data,{recursive:true,force:true})}
});
