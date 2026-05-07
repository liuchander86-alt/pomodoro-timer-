const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  minimize: () => ipcRenderer.invoke('minimize'),
  close: () => ipcRenderer.invoke('close'),
  alwaysOnTop: (flag) => ipcRenderer.invoke('always-on-top', flag),
  notify: (opts) => ipcRenderer.invoke('notify', opts),
});
