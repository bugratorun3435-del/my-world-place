const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('assistant', {
  pickFiles: () => ipcRenderer.invoke('files:pick'),
  readFiles: selections => ipcRenderer.invoke('files:read', selections),
  sendToClaude: payload => ipcRenderer.invoke('claude:send', payload),
  saveApiKey: apiKey => ipcRenderer.invoke('settings:save-key', apiKey),
  readApiKey: () => ipcRenderer.invoke('settings:read-key'),
  exportMarkdown: content => ipcRenderer.invoke('export:markdown', content),
  openLink: url => ipcRenderer.invoke('app:open-link', url)
});
