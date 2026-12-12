const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const DB_FILENAME = 'examenjusto.sqlite';

function getDatabaseFilePath() {
  const userDataDir = app.getPath('userData');
  if (!fs.existsSync(userDataDir)) {
    fs.mkdirSync(userDataDir, { recursive: true });
  }
  return path.join(userDataDir, DB_FILENAME);
}

let mainWindow = null;

function createWindow() {
  const prodIcon = path.join(
    __dirname,
    '..',
    'dist',
    'src',
    'assets',
    'images',
    'app_icon_examenjusto_1797102439215.jpg'
  );
  const devIcon = path.join(
    __dirname,
    '..',
    'src',
    'assets',
    'images',
    'app_icon_examenjusto_1797102439215.jpg'
  );
  const windowIcon = fs.existsSync(prodIcon) ? prodIcon : devIcon;

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'ExamenJusto — Auditoría de reactivos',
    icon: fs.existsSync(windowIcon) ? windowIcon : undefined,
    backgroundColor: '#F6F8FB',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devUrl = process.env.ELECTRON_START_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC: lectura y escritura atómica de la base de datos SQLite local
ipcMain.handle('db:getPath', () => {
  return getDatabaseFilePath();
});

ipcMain.handle('db:read', () => {
  const dbPath = getDatabaseFilePath();
  if (!fs.existsSync(dbPath)) {
    return null;
  }
  const buffer = fs.readFileSync(dbPath);
  return Array.from(buffer);
});

ipcMain.handle('db:write', (_event, bytes) => {
  const dbPath = getDatabaseFilePath();
  const tempPath = `${dbPath}.tmp`;
  const buffer = Buffer.from(bytes);
  fs.writeFileSync(tempPath, buffer);
  fs.renameSync(tempPath, dbPath);
  return true;
});

// IPC: guardar vista actual del examen directamente en PDF en Windows
ipcMain.handle('app:printToPdf', async () => {
  if (!mainWindow) return false;
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Guardar examen en PDF',
    defaultPath: 'ExamenJusto_Examen.pdf',
    filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
  });

  if (canceled || !filePath) return false;

  const pdfData = await mainWindow.webContents.printToPDF({
    printBackground: true,
    pageSize: 'Letter',
    margins: {
      marginType: 'default',
    },
  });
  fs.writeFileSync(filePath, pdfData);
  return true;
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
