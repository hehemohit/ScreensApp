// The set-up window's asks of the app: what is saved and which displays there
// are, the capture card list (22 Oct), whether AMS answers, and to save and
// start.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('setup', {
  load: () => ipcRenderer.invoke('setup:load'),
  setHeadPin: (pin) => ipcRenderer.invoke('setup:setHeadPin', pin),
  discover: () => ipcRenderer.invoke('setup:discover'),
  pair: (url, pin) => ipcRenderer.invoke('setup:pair', url, pin),
  test: (saved) => ipcRenderer.invoke('setup:test', saved),
  cards: (labels, wanted) => ipcRenderer.invoke('setup:cards', labels, wanted),
  save: (saved) => ipcRenderer.invoke('setup:save', saved),
});
