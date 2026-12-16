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
    executablePath: path.resolve('out/Tillgrove-win32-x64/Tillgrove.exe'),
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
    await expect(page.getByRole('button',{name:'Glasses',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Glasses',exact:true}).click();
    await expect(page.getByRole('button',{name:'Glasses',exact:true})).toHaveAttribute('aria-pressed','true');
    const [backupName] = fs.readdirSync(backups);
    assert(backupName, 'Expected a backup directory');
    expect(backupName).toMatch(/^Tillgrove-backup-/);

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
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'elite-ledger-e2e-v2-')),executablePath=path.resolve('out/Tillgrove-win32-x64/Tillgrove.exe');
 let application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try{
  let window=await application.firstWindow();
  await expect(window).toHaveTitle('Tillgrove');
  await expect(window.getByRole('heading',{name:'Create your PIN'})).toBeVisible();
  await expect(window.locator('.pin-note')).toContainText('unencrypted');
  await expect(window.locator('.auth-card .eyebrow')).toHaveCount(0);
  await window.getByLabel(/^PIN/).fill('2468');
  await window.getByLabel('Confirm PIN').fill('2468');
  await window.locator('.auth-card').screenshot({path:'test-results/pin-setup.png'});
  await window.getByLabel('Confirm PIN').fill('2469');
  await window.getByRole('button',{name:'Create PIN'}).click();
  await expect(window.getByRole('alert')).toContainText('same PIN');
  await expect(window.getByRole('button',{name:'Minimize'})).toBeVisible();
  await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();
  await expect(window.getByRole('heading',{name:'Make Tillgrove yours'})).toBeVisible();
  await expect(window.locator('.setup-heading svg.buddy')).toBeVisible();
  await window.screenshot({path:'test-results/onboarding.png'});
  await window.getByText('Business finances',{exact:true}).click();
  await window.getByRole('button',{name:'Continue'}).click();
  await window.getByText('Plan budgets',{exact:true}).click();
  await window.getByRole('button',{name:'Continue'}).click();
  await expect(window.getByRole('heading',{name:'Create your first workspace'})).toBeVisible();
  await window.getByLabel('Workspace name').fill('E2E Workspace');
  await window.getByLabel('Locale').fill('invalid_locale');await window.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByRole('alert')).toContainText('Enter a valid locale');
  await window.getByLabel('Locale').fill('en-US');await window.getByLabel('Timezone').fill('Not/AZone');await window.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByRole('alert')).toContainText('Enter a valid time zone');
  await window.getByLabel('Timezone').fill('UTC');await window.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByRole('combobox').first()).toHaveText('E2E Workspace');
  const nav = window.getByRole('navigation',{name:'Workspace tools'});
  await expect(nav.getByRole('button',{name:'Budgets',exact:true})).toBeVisible();
  await expect(nav.getByRole('button',{name:'Audit history',exact:true})).toBeVisible();
  await window.getByText('More',{exact:true}).focus();
  await window.keyboard.press('Enter');
  await expect(nav.getByRole('button',{name:'Audit history',exact:true})).toHaveCount(0);
  await window.keyboard.press('Enter');
  await expect(window.getByRole('heading',{name:'Income and spending'})).toHaveCount(0);
  await expect(window.locator('.getting-started svg.buddy')).toHaveAttribute('aria-hidden','true');
  await expect(window.getByRole('heading',{name:'Start with an account'})).toBeVisible();await window.screenshot({path:'test-results/getting-started.png'});await window.getByRole('button',{name:'Add an account'}).click();
  await window.getByLabel('Name').fill('E2E Cash');await window.getByLabel('Opening amount').fill('100');await window.getByRole('button',{name:'Create account'}).click();
  await expect(window.getByRole('heading',{name:'Record your first transaction'})).toBeVisible();
  await expect(window.getByRole('list',{name:'Getting started progress'})).toContainText('Account ready');
  await expect(window.locator('.metric').filter({hasText:'Income'}).locator('.money')).toContainText('0.00');
  await window.getByRole('button',{name:'Quick Add'}).click();
  await expect(window.getByRole('menuitem',{name:'Add expense'}).locator('svg')).toBeVisible();
  await window.keyboard.press('Escape');
  await window.getByRole('button',{name:'Transactions',exact:true}).click();await window.getByRole('button',{name:'New transaction'}).click();
  await window.getByRole('textbox',{name:'Amount',exact:true}).fill('25');await window.getByLabel('From account').selectOption({index:1});await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Post transaction'}).click();
  await expect(window.getByRole('status').filter({hasText:'You recorded your first transaction.'})).toBeVisible();
  await expect(window.locator('.celebration-confetti i')).toHaveCount(6);
  await expect(window.locator('.celebration-confetti')).not.toContainText('?');
  await window.getByRole('button',{name:'Overview',exact:true}).click();
  await expect(window.getByRole('region',{name:'Recording streak'})).toContainText('1 day');
  await expect(window.getByRole('checkbox',{name:'Remind me in the app'})).not.toBeChecked();
  await window.getByRole('checkbox',{name:'Remind me in the app'}).check();
  await window.getByRole('button',{name:'Transactions',exact:true}).click();
  await window.getByRole('button',{name:'Dismiss celebration'}).click();
  await expect(window.getByText('Groceries / Food',{exact:true}).first()).toBeVisible();
  await window.getByRole('button',{name:'Actions for Expense'}).click();await window.getByText('Edit',{exact:true}).click();await window.getByRole('textbox',{name:'Amount',exact:true}).fill('30');await window.getByLabel('From account').selectOption({index:1});await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Save correction'}).click();
  await window.getByRole('button',{name:'Accounts',exact:true}).click();await window.getByRole('button',{name:/E2E Cash/}).click();
  await expect(window.getByRole('heading',{name:'E2E Cash'})).toBeVisible();await expect(window.getByText(/70\.00/).first()).toBeVisible();
  expect(fs.existsSync(path.join(data,'elite-ledger.sqlite'))).toBe(true);
  await window.getByRole('button',{name:'Settings',exact:true}).click();
  await window.getByRole('button',{name:'citrus',exact:true}).click();
  await expect.poll(()=>window.evaluate(async()=> {const r=await globalThis.window.ledgerApi.preferences.theme();return r.ok && r.data})).toBe('citrus');
  await application.close();application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});window=await application.firstWindow();
  await expect(window.getByRole('heading',{name:'Unlock Tillgrove'})).toBeVisible();
  await expect(window.locator('.auth-card .divider')).toHaveCount(0);
  await window.locator('.auth-card').screenshot({path:'test-results/pin-unlock.png'});
  await window.getByLabel('PIN').fill('2468');await window.getByRole('button',{name:'Unlock'}).click();await expect(window.getByRole('combobox').first()).toHaveText('E2E Workspace');
  await window.getByRole('button',{name:'Settings',exact:true}).click();
  await expect(window.locator('html')).toHaveAttribute('data-theme','citrus');
  const settings = window.getByRole('button',{name:'Settings',exact:true});
  await expect(settings).toHaveAttribute('aria-current','page');
  await settings.hover();
  await expect(settings).toHaveCSS('color','rgb(142, 44, 16)');
  await window.getByRole('button',{name:'Open quick guide'}).click();
  await expect(window.getByRole('dialog',{name:'Your first transaction'})).toBeVisible();
  await window.getByRole('dialog',{name:'Your first transaction'}).getByRole('button',{name:'Close'}).click();
  await window.screenshot({path:'test-results/settings-polish.png'});
  const cloud = window.getByRole('region',{name:'Cloud backup'});
  await expect(cloud).toContainText('$9 USD per month');
  await expect(cloud).toContainText('$15 USD per user per month');
  await expect(cloud).toContainText('Cloud plans are upcoming');
  await window.getByRole('button',{name:'New workspace'}).click();
  const dialog=window.getByRole('dialog',{name:'New workspace'});
  await dialog.getByLabel('Workspace name').fill('Regional workspace');
  await dialog.getByLabel('Locale').fill('bad_locale');await dialog.getByRole('button',{name:'Create workspace'}).click();
  await expect(dialog.getByRole('alert')).toContainText('Enter a valid locale');
  await dialog.getByLabel('Locale').fill('en-GB');await dialog.getByLabel('Timezone').fill('Europe/London');await dialog.getByLabel('Fiscal year starts').selectOption('4');
  await dialog.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByLabel('Active workspace').locator('option:checked')).toHaveText('Regional workspace');
  await window.getByRole('button',{name:'Settings',exact:true}).click();
  await expect(window.getByText('Europe/London',{exact:true})).toBeVisible();
  const formatting = await window.evaluate(async () => {
    const workspaces = await globalThis.window.ledgerApi.workspaces.list();
    if (!workspaces.ok) throw new Error(workspaces.error.message);
    return workspaces.data.map(({ name, locale }) => ({ name, locale }));
  });
  expect(formatting.find(item => item.name === 'Regional workspace')?.locale).toBe('en-GB');
 }finally{await application.close().catch(()=>undefined);fs.rmSync(data,{recursive:true,force:true})}
});

test('sample workspace is separate and can be removed',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'trackbuddy-demo-e2e-')),executablePath=path.resolve('out/Tillgrove-win32-x64/Tillgrove.exe');
 const application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try {const window=await application.firstWindow();await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();await window.getByRole('button',{name:'Explore sample data'}).click();await expect(window.getByText('Sample income',{exact:true})).toBeVisible();await window.getByRole('button',{name:'Settings',exact:true}).click();window.on('dialog',(dialog)=>dialog.accept());await window.getByRole('button',{name:'Remove sample workspace'}).click();await expect(window.getByRole('heading',{name:'Make Tillgrove yours'})).toBeVisible();} finally {await application.close();fs.rmSync(data,{recursive:true,force:true})}
});


test('keeps transaction summaries and category charts separate by currency', async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'trackbuddy-currency-e2e-')),executablePath=path.resolve('out/Tillgrove-win32-x64/Tillgrove.exe');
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
  await expect(window.locator('html')).toHaveAttribute('data-theme','charcoal');
  const customize=window.getByRole('button',{name:'Customize dashboard'});
  await customize.click();
  await window.getByRole('button',{name:'Move Cash flow down'}).click();
  await window.getByRole('checkbox',{name:'Upcoming bills'}).uncheck();
  await window.getByRole('button',{name:'Save layout'}).click();
  await expect(window.locator('[data-widget]').first()).toHaveAttribute('data-widget','invoices');
  await expect(window.locator('[data-widget="bills"]')).toHaveCount(0);
  const sampleOption = await window.getByLabel('Active workspace').inputValue();
  const otherId = await window.evaluate(async () => {
    const result = await globalThis.window.ledgerApi.workspaces.create({name:'German workspace',locale:'de-DE',currency:'EUR',timezone:'Europe/Berlin',fiscalYearStartMonth:1});
    if (!result.ok) throw new Error(result.error.message);
    const account = await globalThis.window.ledgerApi.accounts.create({workspaceId:result.data.id,name:'Euro cash',type:'cash',currency:'EUR',openingAmount:'1234.5'});
    if (!account.ok) throw new Error(account.error.message);
    return result.data.id;
  });
  await window.reload();
  await window.getByLabel('Active workspace').selectOption(otherId);
  await expect(window.locator('.metric').filter({hasText:'Included balance'})).toContainText('1.234,50');
  await window.getByLabel('Active workspace').selectOption(sampleOption);
  await expect(window.locator('.metric').filter({hasText:'Included balance'})).toContainText('3,515.00');
  await expect(window.locator('[data-widget]').first()).toHaveAttribute('data-widget','invoices');
  await customize.click();
  await window.getByRole('button',{name:'Reset to defaults'}).click();
  await window.getByRole('button',{name:'Save layout'}).click();
  await expect(window.locator('[data-widget]').first()).toHaveAttribute('data-widget','flow');
  await expect(window.locator('[data-widget="bills"]')).toBeVisible();
  const spending=window.locator('.pie-card').filter({has:window.getByRole('heading',{name:'Spending by category'})});
  await expect(spending.getByRole('heading',{name:'USD',exact:true})).toBeVisible();await expect(spending.getByRole('heading',{name:'LKR',exact:true})).toBeVisible();
  const expenseMetric=window.locator('.metric').filter({hasText:'Expenses'});
  await expect(expenseMetric).toContainText('USD');await expect(expenseMetric).toContainText('LKR');
  await expect(window.getByLabel('Income and spending in USD')).toContainText('Income');
  const month=window.getByRole('button',{name:'This month',exact:true});await month.focus();await expect(month).toBeFocused();await expect(month).toHaveAttribute('aria-pressed','true');
  await window.getByRole('button',{name:'Custom range'}).focus();await window.keyboard.press('Enter');await expect(window.getByLabel('Dashboard start date')).toBeVisible();
  await window.getByRole('button',{name:'Custom range'}).click();
  await window.screenshot({path:'test-results/dashboard-refresh.png'});
  await window.setViewportSize({width:960,height:650});await window.screenshot({path:'test-results/dashboard-narrow.png'});
  expect(await window.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await window.emulateMedia({reducedMotion:'reduce'});
  expect(await window.locator('.button').first().evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
  for(const theme of ['charcoal','vercel','midnight','dark','peach','pink','citrus']) {
   const contrast=await window.evaluate((themeName)=>{document.documentElement.dataset.theme=themeName;const ratio=(fg:string,bg:string)=>{const lum=(rgb:string)=>{const c=rgb.match(/\d+(?:\.\d+)?/g)!.slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]!+.7152*c[1]!+.0722*c[2]!};const a=lum(fg),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};const card=document.querySelector('.metric')!,label=card.querySelector('span')!,button=document.querySelector('.dashboard-periods .button.primary')!;return [ratio(getComputedStyle(label).color,getComputedStyle(card).backgroundColor),ratio(getComputedStyle(button).color,getComputedStyle(button).backgroundColor)]},theme);
   expect(contrast[0]).toBeGreaterThanOrEqual(4.5);expect(contrast[1]).toBeGreaterThanOrEqual(4.5);
  }
  await window.evaluate(()=>{document.documentElement.dataset.theme='vercel'});
  await window.getByRole('button',{name:'Transactions',exact:true}).click();
  await expect(window.getByRole('region',{name:'USD summary'})).toContainText('85.00');
  await expect(window.getByRole('region',{name:'LKR summary'})).toContainText('7.00');
 } finally {await application.close();fs.rmSync(data,{recursive:true,force:true})}
});
