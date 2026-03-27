import { app, BrowserWindow, session, nativeImage } from 'electron';
import * as path from 'path';
import { registerIpcHandlers } from './ipc.js';

const iconPath = path.join(__dirname, '..', '..', 'app_icon.png');
const icon = nativeImage.createFromPath(iconPath);
const appIcon = icon.isEmpty() ? undefined : icon;

// Use software rendering if no GPU is available (e.g. headless/remote environments)
app.disableHardwareAcceleration();

// Enable speech recognition and media stream features
app.commandLine.appendSwitch('enable-features', 'WebSpeechAPI');
app.commandLine.appendSwitch('enable-speech-dispatcher');

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: false,
    backgroundColor: '#0a0a0f',
    show: false,
    icon: appIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'gui', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function getWindow(): BrowserWindow | null {
  return mainWindow;
}

app.whenReady().then(() => {
  // Grant microphone permission for Web Speech API
  // Without this, Chromium's audio capture stream fails with ERR_FAILED (-2)
  // which surfaces as "OnSizeReceived failed" in chunked_data_pipe_upload_data_stream
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback) => {
      const allowedPermissions = ['media', 'microphone', 'audioCapture'];
      callback(allowedPermissions.includes(permission));
    }
  );

  session.defaultSession.setPermissionCheckHandler(
    (_webContents, permission) => {
      const allowedPermissions = ['media', 'microphone', 'audioCapture'];
      return allowedPermissions.includes(permission);
    }
  );

  registerIpcHandlers(getWindow);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
