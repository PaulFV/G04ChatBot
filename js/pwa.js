/* G04ChatBot – installierbare App: Service Worker anmelden (geht nur über http(s), nicht bei Doppelklick auf die Datei) */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service Worker:', err)));
}
