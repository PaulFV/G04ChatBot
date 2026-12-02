// Sichere Brücke zwischen Seite und App: nur diese Funktionen sind für die Seite sichtbar
const {contextBridge, ipcRenderer} = require('electron');
const CHANNELS = ['appear', 'leave', 'remind', 'move', 'party', 'settings', 'corner', 'morph', 'shown', 'app', 'cursor', 'mouse:reset'];
contextBridge.exposeInMainWorld('desk', {
  settings: () => ipcRenderer.sendSync('settings:get'),
  save: data => ipcRenderer.invoke('settings:save', data),
  setIgnore: ignore => ipcRenderer.send('mouse:ignore', !!ignore),
  openSettings: () => ipcRenderer.send('settings:open'),
  test: what => ipcRenderer.send('test', String(what)),
  on: (channel, fn) => { if (CHANNELS.includes(channel)) ipcRenderer.on(channel, (_e, data) => fn(data)); },
});
