const { contextBridge, ipcRenderer } = require('electron')
const call = (name) => (value) => ipcRenderer.invoke(name, value)
contextBridge.exposeInMainWorld('jabndi', {
  state: call('state'), refresh: call('refresh'), install: call('install'), remove: call('remove'),
  open: call('open'), cancel: call('cancel'), lang: call('lang'), getLauncher: call('get-launcher'),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
})
