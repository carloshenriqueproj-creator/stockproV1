const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

let mainWindow;

// Gerar Installation ID único baseado em hardware
function generateInstallationId() {
  const os = require('os');
  const hostname = os.hostname();
  const platform = os.platform();
  const arch = os.arch();
  const cpus = os.cpus()[0].model;
  
  const hwString = `${hostname}-${platform}-${arch}-${cpus}`;
  const hash = crypto.createHash('sha256').update(hwString).digest('hex').substring(0, 16);
  
  return `STOCK-${hash.toUpperCase()}`;
}

// Configurar auto-updater
function setupAutoUpdater() {
  // URL do servidor de atualizações
  autoUpdater.setFeedURL({
    provider: 'generic',
    url: process.env.UPDATE_SERVER_URL || 'http://localhost:4000/api/updates'
  });

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    console.log('Verificando atualizações...');
    mainWindow?.webContents.send('update-checking');
  });

  autoUpdater.on('update-available', (info) => {
    console.log('Atualização disponível:', info);
    mainWindow?.webContents.send('update-available', info);
    
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Atualização Disponível',
      message: `Versão ${info.version} disponível`,
      detail: 'Deseja baixar e instalar agora?',
      buttons: ['Sim', 'Depois']
    }).then(result => {
      if (result.response === 0) {
        autoUpdater.downloadUpdate();
      }
    });
  });

  autoUpdater.on('update-not-available', () => {
    console.log('Sistema atualizado');
    mainWindow?.webContents.send('update-not-available');
  });

  autoUpdater.on('download-progress', (progress) => {
    console.log(`Download: ${Math.round(progress.percent)}%`);
    mainWindow?.webContents.send('update-download-progress', progress);
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log('Atualização baixada, instalando...');
    mainWindow?.webContents.send('update-downloaded', info);
    
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Atualização Pronta',
      message: 'A atualização foi baixada e será instalada ao reiniciar',
      buttons: ['Reiniciar Agora', 'Depois']
    }).then(result => {
      if (result.response === 0) {
        autoUpdater.quitAndInstall();
      }
    });
  });

  autoUpdater.on('error', (error) => {
    console.error('Erro na atualização:', error);
    mainWindow?.webContents.send('update-error', error.message);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1100,
    minHeight: 700,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs')
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  // Enviar Installation ID para o renderer
  const installationId = generateInstallationId();
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('installation-id', installationId);
  });

  // Verificar atualizações ao iniciar
  setTimeout(() => {
    autoUpdater.checkForUpdates();
  }, 3000);

  // Verificar atualizações periodicamente (a cada 6 horas)
  setInterval(() => {
    autoUpdater.checkForUpdates();
  }, 6 * 60 * 60 * 1000);
}

// IPC Handlers
ipcMain.handle('get-installation-id', () => {
  return generateInstallationId();
});

ipcMain.handle('get-system-info', () => {
  const os = require('os');
  return {
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    version: app.getVersion(),
    userDataPath: app.getPath('userData')
  };
});

ipcMain.handle('check-for-updates', async () => {
  try {
    const result = await autoUpdater.checkForUpdates();
    return { ok: true, result };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

ipcMain.handle('download-update', async () => {
  try {
    await autoUpdater.downloadUpdate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

ipcMain.handle('install-update', () => {
  autoUpdater.quitAndInstall();
});

ipcMain.handle('export-data', async (event, data) => {
  const { filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Exportar Dados',
    defaultPath: `estoque-backup-${Date.now()}.json`,
    filters: [
      { name: 'JSON', extensions: ['json'] }
    ]
  });

  if (filePath) {
    try {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      return { ok: true, filePath };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  return { ok: false, message: 'Cancelado pelo usuário' };
});

ipcMain.handle('import-data', async () => {
  const { filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar Dados',
    filters: [
      { name: 'JSON', extensions: ['json'] }
    ],
    properties: ['openFile']
  });

  if (filePaths && filePaths.length > 0) {
    try {
      const data = fs.readFileSync(filePaths[0], 'utf8');
      return { ok: true, data: JSON.parse(data) };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  return { ok: false, message: 'Cancelado pelo usuário' };
});

app.whenReady().then(() => {
  setupAutoUpdater();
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
