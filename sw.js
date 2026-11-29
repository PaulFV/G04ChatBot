/* G04ChatBot – Service Worker: App startet auch offline. Bei jeder neuen Version VERSION hochzählen. */
const VERSION = 'g04chatbot-v53';
const FILES = ['./', './index.html', './datenschutz.html', './impressum.html', './manifest.webmanifest',
  './css/app.css', './css/rotor.css',
  './js/rotor-env.js', './js/sayings.js', './js/rotor-motion.js', './js/rotor.js', './js/rotor-mega.js', './js/rotor-quick.js', './js/rotor-sound.js', './js/chat.js', './js/wikipedia.js', './js/kino.js', './js/news.js', './js/maps.js', './js/ki.js', './js/settings.js', './js/tiles.js', './js/menu.js', './js/listen.js', './js/call.js', './js/apis.js', './js/money.js', './js/f1.js', './js/tennis.js', './js/tour.js', './js/pwa.js',
  './icons/settings/rotor-controls.webp', './icons/studio/aktien.webp', './icons/studio/cinema-now.webp', './icons/studio/cinema-soon.webp', './icons/studio/events.webp', './icons/studio/karte.webp', './icons/studio/kino.webp', './icons/studio/krypto.webp', './icons/studio/news.webp', './icons/studio/rotor.webp', './icons/studio/sport.webp', './icons/studio/wissen.webp',
  './icons/icon-32.png', './icons/tiles/chat.svg', './icons/tiles/news.svg', './icons/tiles/kino.svg', './icons/tiles/karte.svg', './icons/tiles/wissen.svg', './icons/tiles/events.svg', './data/events.json', './js/events.js', './js/dash.js', './js/learn.js', './js/lang.js', './js/facts.js', './icons/tiles/sport.svg', './icons/tiles/aktien.svg', './icons/tiles/krypto.svg', './data/stocks.json', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Erst das Netz (damit Änderungen sofort ankommen), ohne Netz der Zwischenspeicher
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // no-cache: beim Server nachfragen, statt bis zu 10 Minuten eine alte Datei aus dem Browser-Speicher zu nehmen
  e.respondWith(fetch(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});

// Tippen auf eine Mitteilung: die App nach vorn holen, bei Schlagzeilen den Artikel öffnen
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    if (url) return self.clients.openWindow(url);
    const app = list.find(c => 'focus' in c);
    return app ? app.focus() : self.clients.openWindow('./');
  }));
});
