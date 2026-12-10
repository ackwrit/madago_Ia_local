
const { contextBridge, ipcRenderer } = require('electron')

console.log('PRELOAD CHARGÉ !')

contextBridge.exposeInMainWorld('electronAPI', {
  sendMessage: (message) => ipcRenderer.invoke('send-message', message)
})

