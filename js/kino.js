/* G04ChatBot – Kino: zeigt kino.de in einem eigenen Fenster (wie im G04TradingBot).
   kino.de wird erst geladen, wenn das Fenster aufgeht. Abschaltbar in den Einstellungen. */
const KINO_PAGES = {films: 'https://www.kino.de/filme/aktuell/', times: 'https://www.kino.de/kinoprogramm/', soon: 'https://www.kino.de/kinostarts/'};
const rotorKinoOn = () => rotorSettings().kino !== false;   // auch an, wenn eine ältere rotor.js noch im Zwischenspeicher liegt
let kinoPageNow = 'films';

function drawKino(page) {
  kinoPageNow = page;
  $('cinemaPosters').hidden = page !== 'films';
  document.querySelectorAll('[data-kino]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kino === page));
  $('kinoTab').href = KINO_PAGES[page];
  const frame = Object.assign(document.createElement('iframe'), {title: 'kino.de', src: KINO_PAGES[page], referrerPolicy: 'no-referrer', loading: 'eager'});
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms');
  $('kinoFrame').replaceChildren(frame);
}
function showKino(open, page = null) {
  if (open && !rotorKinoOn()) return;
  $('kinoWin').hidden = !open;
  $('kinoBtn').setAttribute('aria-expanded', open);
  if (!open) { $('kinoFrame').replaceChildren(); return; }   // Seite schließen, damit dort nichts weiterläuft
  hideSay();
  $('helpWin').hidden = true;
  if (!$('settingsWin').hidden) showSettings(false);
  if (!$('chatWin').hidden) showChat(false);
  if (typeof showNews === 'function' && !$('newsWin').hidden) showNews(false);
  if (typeof showMap === 'function' && !$('mapWin').hidden) showMap(false);
  drawKino(page || kinoPageNow);
}

// Chat: „Was läuft im Kino?“, „Kinoprogramm“, „Welche Filme laufen gerade?“
const CHAT_KINO = /(^| )kino|kinofilm|kinoprogramm|kinostart|kinocharts|demnaechst im kino|bald im kino|neue kinofilme|(welche|was fuer|neue) filme( (laufen|gibt es|kommen))?( gerade| jetzt| zurzeit| aktuell| neu)?$|was laeuft( gerade| jetzt| zurzeit| aktuell| heute)? (fuer filme|an filmen)|filme? laeuft( gerade| jetzt)?$/;
const KINO_TIMES = /programm|spielzeit|vorstellung|wann laeuft|uhrzeit|in meiner (stadt|naehe)/;
const KINO_SOON = /demnaechst|bald|kinostart|neustart|kommende|kommen (bald|demnaechst)|naechste woche/;
function kinoAnswer(core) {
  if (!CHAT_KINO.test(core) || /^(was|wer) (ist|sind|war|bedeutet) /.test(core)) return null;
  if (!rotorKinoOn()) return 'Das Kino ist gerade ausgeschaltet. In den ⚙️ Einstellungen unter „Kino“ kannst du es wieder anmachen.';
  const page = KINO_SOON.test(core) ? 'soon' : KINO_TIMES.test(core) ? 'times' : 'films';
  chatThen = () => showKino(true, page);
  if (page === 'soon') return 'Ich öffne dir „Demnächst im Kino“ von kino.de: die nächsten Kinostarts mit Bildern.';
  return page === 'times'
    ? 'Ich öffne dir das Kinoprogramm von kino.de. Dort suchst du deine Stadt und siehst die Spielzeiten.'
    : 'Ich öffne dir kino.de mit den Filmen, die gerade im Kino laufen, mit Bildern. Viel Spaß beim Aussuchen.';
}

function applyKino() { document.documentElement.classList.toggle('kino-off', !rotorKinoOn()); if (!rotorKinoOn() && !$('kinoWin').hidden) showKino(false); }
$('kinoBtn').onclick = () => showKino($('kinoWin').hidden);
$('kinoClose').onclick = () => showKino(false);
$('kinoWin').addEventListener('click', e => { const b = e.target.closest('[data-kino]'); if (b) drawKino(b.dataset.kino); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('kinoWin').hidden) showKino(false); });
applyKino();
