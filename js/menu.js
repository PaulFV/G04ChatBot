/* G04ChatBot – Kopfleiste wie im G04TradingBot: links das Menü (Seitenmenü), rechts Lautsprecher (lautlos) und Glocke (Meldungen an/aus). */

/* ---------- Seitenmenü ---------- */
function setDrawer(open) {
  const wasOpen = $('drawer').classList.contains('is-open');
  if (open) $('drawerNotify').textContent = notifyOn() ? '📣 Benachrichtigungen an' : '📣 Benachrichtigungen aus';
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
  window.scrollTo({top: 0, behavior: 'smooth'});
}
$('menuBtn').onclick = () => setDrawer(!drawerOpen());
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
$('homeBrand').onclick = goHome;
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

/* ---------- Benachrichtigungen des Browsers (im Menü) ----------
   An: Ist die Seite im Hintergrund, meldet Rotor neue Schlagzeilen als Benachrichtigung. */
const drawNotify = () => { $('drawerNotify').textContent = notifyOn() ? '📣 Benachrichtigungen an' : '📣 Benachrichtigungen aus'; };
async function toggleNotify() {
  if (!('Notification' in window)) return say('Dieser Browser kann keine Benachrichtigungen zeigen. Am iPhone geht das nur, wenn die App auf dem Home-Bildschirm liegt.');
  if (notifyOn()) { store.set('notify', false); drawNotify(); return say('Benachrichtigungen sind aus.'); }
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  store.set('notify', perm === 'granted');
  drawNotify();
  say(perm === 'granted' ? 'Benachrichtigungen sind an. Bist du in einem anderen Fenster, melde ich dir neue Schlagzeilen.' : 'Der Browser hat Benachrichtigungen nicht erlaubt. Du kannst das in den Website-Einstellungen ändern.');
}
