/* G04ChatBot – Kopfleiste wie im G04TradingBot: links das Menü (Seitenmenü), rechts Lautsprecher (lautlos) und Glocke (Meldungen an/aus). */

/* ---------- Seitenmenü ---------- */
function setDrawer(open) {
  const wasOpen = $('drawer').classList.contains('is-open');
  if (open) $('drawerNotify').textContent = notifyOn() ? '📣 Mitteilungen an' : '📣 Mitteilungen aus';
  $('drawer').classList.toggle('is-open', open);
  $('scrim').hidden = !open;
  document.body.style.overflow = open ? 'hidden' : '';
  $('menuBtn').setAttribute('aria-expanded', open);
  $('menuBtn').setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
  if (open) $('drawer').querySelector('.drawer-item')?.focus({preventScroll: true});
  else if (wasOpen) $('menuBtn').focus({preventScroll: true});
}
const drawerOpen = () => $('drawer').classList.contains('is-open');
// alle Fenster zu: zurück zur Startseite
function goHome() {
  if (typeof showChat === 'function' && !$('chatWin').hidden) showChat(false);
  [['settingsWin', showSettings], ['helpWin', showHelp], ['newsWin', showNews], ['kinoWin', showKino], ['mapWin', showMap]]
    .forEach(([id, fn]) => { if ($(id) && !$(id).hidden && typeof fn === 'function') fn(false); });
  if ($('boardWin') && !$('boardWin').hidden && typeof showBoard === 'function') showBoard(false);
  if (drawerOpen()) setDrawer(false);
  window.scrollTo({top: 0, behavior: 'smooth'});
}
$('menuBtn').onclick = () => setDrawer(!drawerOpen());
// Tippen auf die Kopfleiste (nicht auf Knöpfe oder Rotor): zur Startseite
document.querySelector('.bar').addEventListener('click', e => { if (!e.target.closest('button, a, #robot, #robotSay, #rotorMenu')) goHome(); });
$('scrim').onclick = () => setDrawer(false);
$('drawerClose').onclick = () => setDrawer(false);
$('drawer').addEventListener('click', e => {
  const item = e.target.closest('[data-go]');
  if (!item) return;
  setDrawer(false);
  if (item.dataset.go === 'home') return goHome();
  goHome();
  $(item.dataset.go)?.click();   // wie die Kachel auf der Startseite
});
// Einstellungen, Rotor fragen und Hilfe stehen jetzt im Menü: beim Antippen geht das Menü zu
['settingsBtn', 'chatBtn', 'helpBtn'].forEach(id => $(id).addEventListener('click', () => setDrawer(false)));
$('drawerNotify').onclick = () => { setDrawer(false); toggleNotify(); };
// Titel: Klick geht über die Kopfleiste (oben) zur Startseite
$('homeBrand').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goHome(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawerOpen()) setDrawer(false); });

/* ---------- Glocke: Rotors Meldungen (Sprechblasen) an und aus, wie „Blasen“ im Schnellmenü ---------- */
function drawBell() {
  const on = rotorSettings().bubbles !== false, btn = $('notifyBtn');
  btn.setAttribute('aria-pressed', on);
  btn.textContent = on ? '🔔' : '🔕';
  btn.title = on ? 'Rotors Meldungen an: tippen zum Stummschalten' : 'Rotors Meldungen aus: tippen zum Einschalten';
  btn.setAttribute('aria-label', on ? 'Meldungen an' : 'Meldungen aus');
}
$('notifyBtn').onclick = () => {
  const on = rotorSettings().bubbles === false;
  rotorSet('bubbles', on);
  if (on) say('Meldungen sind wieder an.'); else { hideSay(); rbHush(); }
  drawBell();
  if (quickOpen()) drawQuickMenu();
  if (!$('settingsWin').hidden) drawSettings();
};
drawBell();

/* ---------- Lautsprecher: Rotor lautlos (Töne, Musik, Stimme), wie „Ton“ im Schnellmenü ---------- */
function drawSpeaker() {
  const loud = !rotorMuted(), btn = $('soundBtn');
  btn.setAttribute('aria-pressed', loud);
  btn.textContent = loud ? '🔊' : '🔇';
  btn.title = loud ? 'Rotor hat Ton: tippen für lautlos' : 'Rotor ist lautlos: tippen für Ton';
  btn.setAttribute('aria-label', loud ? 'Ton an' : 'Lautlos');
}
$('soundBtn').onclick = () => {
  rotorSet('muted', !rotorMuted());
  if (rotorMuted()) { rbHush(); if (!rbParty) rbMusicStop(); } else { rbAudioReady(); setTimeout(() => rbSound('say', .1), 60); }
  drawSpeaker();
  if (quickOpen()) drawQuickMenu();
  if (!$('settingsWin').hidden) drawSettings();
};
drawSpeaker();

/* ---------- Kachel geöffnet: Rotor sagt etwas dazu (abschaltbar: „Sagt was zu den Kacheln“) ---------- */
const TILE_LINES = {
  newsBtn: ['Mal sehen, was in der Welt los ist!', 'Nachrichten! Ich bin gespannt.', 'Frische Schlagzeilen, ganz heiß!'],
  kinoBtn: ['Kino! Popcorn hab ich schon.', 'Welchen Film schauen wir?', 'Ab ins Kino! Ich will in die erste Reihe.'],
  mapBtn: ['Wohin geht die Reise?', 'Karte auf! Ich komme mit.', 'Auf Entdeckungstour!'],
  sportTile: ['Sport! Wer hat gewonnen?', 'Tor! Mal sehen, was los war.', 'Anpfiff! Ich bin dabei.'],
  stocksTile: ['Börse! Grün ist gut, rot ist doof.', 'Mal sehen, was der DAX macht.', 'Aktien! Ich drück die Daumen.'],
  cryptoTile: ['Krypto! To the moon? 🚀', 'Bitcoin, wo bist du heute?', 'Mal sehen, ob die Münzen glänzen.'],
};
document.querySelectorAll('.tile').forEach(tile => tile.addEventListener('click', () => {
  const lines = TILE_LINES[tile.id];
  if (!lines || rotorSettings().tileTalk === false || !rotorInfosOn()) return;
  setTimeout(() => say(lines[Math.floor(Math.random() * lines.length)]), 700);
}));

/* ---------- Benachrichtigungen des Browsers (im Menü) ----------
   An: Ist die Seite im Hintergrund, meldet Rotor neue Schlagzeilen als Benachrichtigung. */
const drawNotify = () => { $('drawerNotify').textContent = $('setNotify').textContent = notifyOn() ? '📣 Mitteilungen an' : '📣 Mitteilungen aus'; };
$('setNotify').onclick = () => toggleNotify();
drawNotify();
async function toggleNotify() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (!('Notification' in window)) return say(apple && !installed
    ? 'Am iPhone und iPad gehen Mitteilungen nur, wenn die App auf dem Home-Bildschirm liegt: in Safari auf Teilen ⬆️ tippen, dann „Zum Home-Bildschirm“. Danach die App von dort öffnen und hier nochmal tippen.'
    : 'Dieser Browser kann keine Mitteilungen zeigen.');
  if (notifyOn()) { store.set('notify', false); drawNotify(); return say('Mitteilungen sind aus.'); }
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  store.set('notify', perm === 'granted');
  drawNotify();
  say(perm === 'granted' ? 'Mitteilungen sind an. Ist die App im Hintergrund, melde ich dir neue Schlagzeilen.' : 'Mitteilungen sind nicht erlaubt. Du kannst das in den Einstellungen des Browsers (am iPhone: Einstellungen → Mitteilungen → G04ChatBot) ändern.');
  if (perm === 'granted') rbNotify('🤖 Rotor', 'So sehen meine Mitteilungen aus. 👋', '', true);
}

/* Große Ansichten: beginnen direkt unter der Kopfleiste; solange eine offen ist, ruht die Startseite dahinter */
const VIEW_IDS = ['chatWin', 'settingsWin', 'helpWin', 'kinoWin', 'newsWin', 'mapWin', 'boardWin'];
const barHeight = () => document.documentElement.style.setProperty('--bar-h', Math.round(document.querySelector('.bar').getBoundingClientRect().height) + 'px');
barHeight();
if ('ResizeObserver' in window) new ResizeObserver(barHeight).observe(document.querySelector('.bar'));
window.addEventListener('resize', barHeight);
let viewScroll = 0;
function viewCheck() {
  const open = VIEW_IDS.some(id => $(id) && !$(id).hidden), was = document.documentElement.classList.contains('view-open');
  if (open && !was) { viewScroll = scrollY; scrollTo(0, 0); }   // Kopfleiste ganz oben, die Ansicht darunter
  document.documentElement.classList.toggle('view-open', open);
  if (!open && was) scrollTo(0, viewScroll);
}
VIEW_IDS.forEach(id => $(id) && new MutationObserver(viewCheck).observe($(id), {attributes: true, attributeFilter: ['hidden']}));
viewCheck();
