const { contextBridge, ipcRenderer } = require('electron')

async function invoke(name, ...args) {
  const result = await ipcRenderer.invoke('bloodroid:' + name, ...args)
  if (result?.error) throw new Error(result.error)
  return result
}

contextBridge.exposeInMainWorld('bloodroid', {
  platform: process.platform,
  mirrorStart: args => invoke('mirror-start', args),
  mirrorRead: id => invoke('mirror-read', id),
  mirrorStop: id => invoke('mirror-stop', id),
  logcatStart: args => invoke('logcat-start', args),
  logcatSend: (id, command) => invoke('logcat-send', id, command),
  logcatStop: id => invoke('logcat-stop', id),
  terminalStart: args => invoke('terminal-start', args),
  terminalRead: id => invoke('terminal-read', id),
  terminalWrite: (id, text) => invoke('terminal-write', id, text),
  terminalResize: (id, cols, rows) => invoke('terminal-resize', id, cols, rows),
  terminalStop: id => invoke('terminal-stop', id),
  request: (op, args = {}) => invoke('request', op, args),
  chooseDirectory: () => ipcRenderer.invoke('bloodroid:choose-directory')
})
