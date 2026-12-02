// Brücke für das Chat-Fenster (die Web-App von GitHub Pages): nur die Spracherkennung von Windows, sonst nichts
const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('rotorDesk', {
  listen: () => ipcRenderer.invoke('speech:listen'),
  version: () => 'desktop',
});
