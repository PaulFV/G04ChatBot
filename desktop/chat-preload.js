// Brücke für das Chat-Fenster (die Web-App von GitHub Pages): Spracherkennung von Windows und Rotors Gehirn, sonst nichts
const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('rotorDesk', {
  listen: () => ipcRenderer.invoke('speech:listen'),
  version: () => 'desktop',
  brainOn: () => ipcRenderer.sendSync('brain:on'),
  brainChat: (messages, extra) => ipcRenderer.invoke('brain:chat', JSON.parse(JSON.stringify(messages || [])), String(extra || '')),
});
