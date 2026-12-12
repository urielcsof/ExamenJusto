const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('examenJustoDesktop', {
  isElectron: true,
  readDatabase: () => ipcRenderer.invoke('db:read'),
  writeDatabase: (bytes) => ipcRenderer.invoke('db:write', bytes),
  getDatabasePath: () => ipcRenderer.invoke('db:getPath'),
  printToPdf: () => ipcRenderer.invoke('app:printToPdf'),
});
