// Sichere Brücke zwischen Seite und App: nur diese Funktionen sind für die Seite sichtbar
const {contextBridge, ipcRenderer} = require('electron');
const CHANNELS = ['appear', 'leave', 'remind', 'move', 'party', 'settings', 'corner', 'morph', 'shown', 'app', 'cursor', 'mouse:reset', 'say', 'goto', 'thought', 'talk'];
contextBridge.exposeInMainWorld('desk', {
  settings: () => ipcRenderer.sendSync('settings:get'),
  save: data => ipcRenderer.invoke('settings:save', data),
  setIgnore: ignore => ipcRenderer.send('mouse:ignore', !!ignore),
  openSettings: () => ipcRenderer.send('settings:open'),
  translate: (text, from, to) => ipcRenderer.invoke('translate', String(text || ''), String(from || 'auto'), String(to || 'auto')),
  alive: () => ipcRenderer.send('alive'),
  // Gehirn: nächster vorausgedachter Spruch (sofort, oder null), Zustand, Schlüssel, Gedächtnis
  brainNext: () => ipcRenderer.sendSync('brain:next'),
  hear: () => ipcRenderer.invoke('talk:hear'),
  speechMode: () => ipcRenderer.invoke('speech:mode'),
  whisper: (audio, type) => ipcRenderer.invoke('talk:whisper', audio, String(type || '')),
  talk: text => ipcRenderer.invoke('talk:ask', String(text || '')),
  brainStatus: () => ipcRenderer.invoke('brain:status'),
  brainTest: what => ipcRenderer.invoke('brain:test', String(what || 'line')),
  brainKey: (provider, key) => ipcRenderer.invoke('brain:key', String(provider || ''), String(key || '')),
  brainFact: text => ipcRenderer.invoke('brain:fact', String(text || '')),
  brainForget: i => ipcRenderer.invoke('brain:forget', i === 'all' ? 'all' : +i),
  brainLearn: () => ipcRenderer.invoke('brain:learn'),
  test: what => ipcRenderer.send('test', String(what)),
  on: (channel, fn) => { if (CHANNELS.includes(channel)) ipcRenderer.on(channel, (_e, data) => fn(data)); },
});
