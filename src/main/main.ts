import { dataDirectory } from './data-directory';
import path from 'node:path';
import fs from 'node:fs';
import { acceptCloudCallback } from './services/cloud.service';
import { pathToFileURL } from 'node:url';
import started from 'electron-squirrel-startup';
import { app, BrowserWindow, dialog, net, protocol, session } from 'electron';
import { openDatabase, closeDatabase } from './db/client';
import { AttachmentsService } from './services/attachments.service';
import { authService } from './services/auth.service';
import { registerIpc } from './ipc';
import { recoverInterruptedRestore } from './services/backup.service';

const APP_HOST = 'elite-auto-care-ledger.invalid';
const APP_ORIGIN = `https://${APP_HOST}`;
if (!started && app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) {
  try {
    const directory = dataDirectory(app.getPath('appData'));
    fs.mkdirSync(directory, { recursive: true });
    app.setPath('userData', directory);
    app.setPath('sessionData', directory);
  } catch (error) {
    dialog.showErrorBox('Tillgrove could not locate your data', String(error));
    app.exit(1);
  }
}
const singleInstance = !started && app.requestSingleInstanceLock();
if (!singleInstance) app.quit();
if (singleInstance && app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) app.setAsDefaultProtocolClient('trackbuddy');
app.on('open-url', (event, url) => { event.preventDefault(); void acceptCloudCallback(url).catch(() => undefined); });
app.on('second-instance', (_event, argv) => {
  const callback = argv.find(argument => argument.startsWith('trackbuddy://cloud-auth'));
  if (callback) void acceptCloudCallback(callback).catch(() => undefined);
  const window = BrowserWindow.getAllWindows()[0];
  if (window?.isMinimized()) window.restore();
  window?.focus();
});

function rendererRoot() { return path.resolve(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}`); }

async function registerLocalHttps() {
  await protocol.handle('https', async (request) => {
    const url = new URL(request.url); if (url.hostname !== APP_HOST) return new Response('Blocked', { status: 403 });
    const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const root = rendererRoot(); const target = path.resolve(root, `.${pathname}`);
    if (!target.startsWith(`${root}${path.sep}`)) return new Response('Bad path', { status: 400 });
    try { return await net.fetch(pathToFileURL(target).toString()); } catch { return new Response('Not found', { status: 404 }); }
  });
}

async function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1440, height: 920, minWidth: 960, minHeight: 650, backgroundColor: '#212224', show: false, frame: false, titleBarStyle: 'hidden', icon: app.isPackaged ? undefined : path.resolve(process.cwd(), 'src/assets/icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (!input.control || input.type !== 'keyDown') return;
    const key = input.key.toLowerCase(), current = mainWindow.webContents.getZoomLevel();
    if (key === '0') { event.preventDefault(); mainWindow.webContents.setZoomLevel(0); }
    else if (key === '-' || key === 'subtract') { event.preventDefault(); mainWindow.webContents.setZoomLevel(Math.max(-3, current - 1)); }
    else if (key === '+' || key === '=' || key === 'add') { event.preventDefault(); mainWindow.webContents.setZoomLevel(Math.min(3, current + 1)); }
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = MAIN_WINDOW_VITE_DEV_SERVER_URL ? url.startsWith(MAIN_WINDOW_VITE_DEV_SERVER_URL) : url.startsWith(APP_ORIGIN);
    if (!allowed) event.preventDefault();
  });
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) await mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  else await mainWindow.loadURL(APP_ORIGIN);
}

if (singleInstance) app.whenReady().then(async () => {
  try { recoverInterruptedRestore(app.getPath('userData')); openDatabase(app.getPath('userData')); } catch (error) { dialog.showErrorBox('Tillgrove could not open your data', error instanceof Error ? error.message : 'Your data has not been changed.'); app.quit(); return; }
  authService.initialize();
  const devOrigin = MAIN_WINDOW_VITE_DEV_SERVER_URL ? new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL).origin : APP_ORIGIN;
  authService.configureWebAuthn(devOrigin);
  if (!MAIN_WINDOW_VITE_DEV_SERVER_URL) await registerLocalHttps();
  const attachments = new AttachmentsService(path.join(app.getPath('userData'), 'attachments'));
  registerIpc(attachments, [devOrigin]);
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) void createWindow(); });
});

app.on('before-quit', closeDatabase);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
