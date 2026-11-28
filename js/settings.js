/* G04ChatBot – Einstellungen: alles ein- und ausschaltbar, eigene Sätze, eigene Antworten, Daten.
   Alles bleibt nur in diesem Browser (localStorage). */

const SWITCHES = [   // [Schlüssel, Name, Erklärung]
  ['active', '🤖 Rotor aktiv', 'Aus: Rotor verschwindet ganz, auch Sprechblasen und Chat.'],
  ['bubbles', '💬 Sprechblasen', 'Aus: Rotor sagt nichts mehr in Blasen. Der Chat geht trotzdem.'],
  ['auto', '⏱️ Von selbst reden', 'Aus: Rotor redet nur, wenn du ihn antippst.'],
  ['still', '🧘 Weniger Bewegung', 'An: Rotor bleibt ruhig an seinem Platz stehen.'],
  ['own', '✍️ Eigene Sätze mitsagen', 'Deine Sätze von unten mischt er unter seine Sprüche.'],
  ['keepChat', '💾 Chatverlauf speichern', 'An: Der Chat ist beim nächsten Öffnen noch da.'],
];
const SOUND_SWITCHES = [
  ['sound', '🔊 Töne', 'Kurze Pieptöne, wenn er spricht oder aufwacht.'],
  ['music', '🎵 Musik', 'Musik beim Tanzen, beim Sport und zum Einschlafen.'],
  ['voice', '🗣️ Stimme', 'Er liest vor, was er sagt. Nur mit Stimmen auf deinem Gerät.'],
];
const WIKI_SWITCHES = [
  ['facts', '📚 Wissen von selbst', 'Ab und zu eine Info aus der Wikipedia: „Schon gewusst?“, Artikel des Tages, was heute geschah.'],
  ['wiki', '🔎 Im Chat nachschlagen', '„Was ist …?“, „Wer war …?“ und „Erzähl was Interessantes“ beantwortet er mit Wikipedia.'],
];
const NEWS_SWITCHES = [
  ['news', '📰 Nachrichten', 'Nachrichten von tagesschau.de: über 📰 oben und im Chat („Was gibt es Neues?“).'],
  ['newsAuto', '🗞️ Schlagzeilen von selbst', 'Höchstens alle 15 Minuten sagt Rotor eine neue Schlagzeile.'],
];
const PAUSES = [[0, 'Automatisch (25–80 s)'], [15, '15 Sekunden'], [30, '30 Sekunden'], [60, '1 Minute'], [180, '3 Minuten'], [600, '10 Minuten']];
const PHRASE_LEN = 160, ANSWER_LEN = 600;

const switchBtn = (id, on, label, hint) =>
  `<button type="button" class="switch" data-key="${id}" aria-pressed="${on}"><span class="sw-text"><b>${label}</b><small>${hint}</small></span><i aria-hidden="true"></i></button>`;

function drawSettings() {
  const s = rotorSettings();
  $('setSwitches').innerHTML = SWITCHES.map(([key, label, hint]) => switchBtn(key, !!s[key], label, hint)).join('');
  $('setPlace').value = s.place === 'free' ? 'free' : 'bar';
  $('setPause').innerHTML = PAUSES.map(([sec, label]) => `<option value="${sec}"${(s.pause || 0) === sec ? ' selected' : ''}>${label}</option>`).join('');
  $('setSound').innerHTML = SOUND_SWITCHES.map(([key, label, hint]) => switchBtn(key, !!s[key], label, hint)).join('');
  drawVoicePick();
  $('setMaps').innerHTML = switchBtn('maps', s.maps !== false, '🗺️ Karte', 'Google Maps über 🗺️ oben und im Chat („Route nach …“, „Karte von …“).');
  $('setHome').value = s.home || '';
  $('setKino').innerHTML = switchBtn('kino', !!s.kino, '🎬 Kino', 'Kinoprogramm und aktuelle Filme von kino.de, im Chat und über 🎬 oben.');
  $('setNews').innerHTML = NEWS_SWITCHES.map(([key, label, hint]) => switchBtn(key, s[key] !== false, label, hint)).join('')
    + NEWS_FEEDS.map(([key, label]) => switchBtn('src:' + key, newsFeedOn(key), label, key === 'ps5' ? 'PlayStation-News (PS5)' : key === 'nintendo' ? 'Nintendo-News (Switch)' : `Schlagzeilen von ${label}`)).join('');
  $('setNewsRegion').innerHTML = NEWS_REGIONS.map((name, i) => `<option value="${i + 1}"${newsRegion() === i + 1 ? ' selected' : ''}>${name}</option>`).join('');
  $('setWiki').innerHTML = WIKI_SWITCHES.map(([key, label, hint]) => switchBtn(key, !!s[key], label, hint)).join('');
  $('setKinds').innerHTML = Object.entries(RB_SAYINGS).map(([kind, {label, list}]) =>
    switchBtn('kind:' + kind, sayingOn(kind), label, `${list.length} Sprüche`)).join('');
  drawPhrases();
  drawAnswers();
  document.querySelectorAll('#settingsWin .needs-rotor').forEach(el => el.classList.toggle('off', !s.active));
}
function drawPhrases() {
  const list = ownPhrases();
  $('phraseCount').textContent = list.length ? `${list.length}` : '';
  $('phraseList').innerHTML = list.length ? list.map((p, i) =>
    `<div class="own-row"><span>${esc(p)}</span><button type="button" class="del" data-del-phrase="${i}" aria-label="Satz löschen">✕</button></div>`).join('')
    : '<div class="hint">Noch keine eigenen Sätze.</div>';
}
function drawAnswers() {
  const list = ownAnswers();
  $('answerCount').textContent = list.length ? `${list.length}` : '';
  $('answerList').innerHTML = list.length ? list.map((x, i) =>
    `<div class="own-row"><span><b>${esc(x.q)}</b><br>${esc(x.a)}</span><button type="button" class="del" data-del-answer="${i}" aria-label="Antwort löschen">✕</button></div>`).join('')
    : '<div class="hint">Noch keine eigenen Antworten.</div>';
}

function showSettings(open) {
  $('settingsWin').hidden = !open;
  if (open) $('helpWin').hidden = true;
  $('settingsBtn').setAttribute('aria-expanded', open);
  if (open) { hideSay(); if (!$('chatWin').hidden) showChat(false); showKino(false); showNews(false); showMap(false); drawSettings(); }
}

$('settingsBtn').onclick = () => showSettings($('settingsWin').hidden);
$('settingsClose').onclick = () => showSettings(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('settingsWin').hidden) showSettings(false); });
$('chatBtn').onclick = $('chatTile').onclick = () => { if (!rotorOn()) { showSettings(true); return; } showChat($('chatWin').hidden); };

// Hilfe (❓ oben)
function showHelp(open) {
  $('helpWin').hidden = !open;
  $('helpBtn').setAttribute('aria-expanded', open);
  if (open) { hideSay(); showChat(false); showSettings(false); showKino(false); showNews(false); showMap(false); $('helpWin').hidden = false; }
}
$('helpBtn').onclick = () => showHelp($('helpWin').hidden);
$('helpClose').onclick = () => showHelp(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('helpWin').hidden) showHelp(false); });

// Kacheln: Wissen und Party (Nachrichten, Kino und Karte öffnen ihr Fenster selbst)
$('wikiTile').onclick = () => { if (!rotorOn()) return showSettings(true); showChat(true); chatAsk('Wusstest du?'); };
$('partyTile').onclick = () => { rbAudioReady(); rbTuneParty(); };

// Schalter
$('settingsWin').addEventListener('click', e => {
  const sw = e.target.closest('.switch');
  if (sw) {
    const key = sw.dataset.key, on = sw.getAttribute('aria-pressed') !== 'true';
    if (key.startsWith('kind:')) rotorSet('kinds', {...rotorSettings().kinds, [key.slice(5)]: on});
    else if (key.startsWith('src:')) rotorSet('newsSrc', {...(rotorSettings().newsSrc || {}), [key.slice(4)]: on});
    else {
      rotorSet(key, on);
      if (key === 'keepChat' && !on) store.set('chatLog', []);
      if (key === 'active' && on) setTimeout(() => say('Da bin ich wieder!'), 400);
      if (key === 'sound' && on) { rbAudioReady(); setTimeout(() => rbSound('say', .1), 50); }
      if (key === 'voice' && on) rbTryVoice();
    }
    return drawSettings();
  }
  const delP = e.target.closest('[data-del-phrase]');
  if (delP) { store.set('ownPhrases', ownPhrases().filter((_, i) => i !== +delP.dataset.delPhrase)); return drawPhrases(); }
  const delA = e.target.closest('[data-del-answer]');
  if (delA) { store.set('ownAnswers', ownAnswers().filter((_, i) => i !== +delA.dataset.delAnswer)); return drawAnswers(); }
});
$('setHome').onchange = e => rotorSet('home', e.target.value.trim().slice(0, 120));
$('setNewsRegion').onchange = e => rotorSet('newsRegion', +e.target.value);
$('setPlace').onchange = e => rotorSet('place', e.target.value);
$('setPause').onchange = e => rotorSet('pause', +e.target.value);
$('rotorVoicePick').onchange = e => { rotorSet('voiceName', e.target.value); drawVoicePick(); rbTryVoice(); };
$('soundTry').onclick = () => { rbAudioReady(); rbTestSound(); };
$('voiceTry').onclick = () => rbTryVoice();
$('musicTry').onclick = () => { showSettings(false); rbTuneParty(); };

// Eigene Sätze
$('phraseForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = $('phraseInput').value.trim().slice(0, PHRASE_LEN);
  if (!text) return;
  if (!ownPhrases().includes(text)) store.set('ownPhrases', [...ownPhrases(), text]);
  $('phraseInput').value = '';
  drawPhrases();
});
$('phraseTry').onclick = () => { const own = ownPhrases(); if (own.length) say(pickOwn(own)); };

// Eigene Antworten
$('answerForm').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('answerQ').value.trim().slice(0, 120), a = $('answerA').value.trim().slice(0, ANSWER_LEN);
  if (!q || !a) return;
  store.set('ownAnswers', [...ownAnswers().filter(x => chatNorm(x.q) !== chatNorm(q)), {q, a}]);
  $('answerQ').value = $('answerA').value = '';
  drawAnswers();
});

// Daten: sichern, laden, löschen
const DATA_KEYS = ['settings', 'ownPhrases', 'ownAnswers', 'chatLog'];
$('dataExport').onclick = () => {
  const data = {app: 'G04ChatBot', version: 1, saved: new Date().toISOString()};
  DATA_KEYS.forEach(k => { data[k] = store.get(k, null); });
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
  const a = Object.assign(document.createElement('a'), {href: url, download: `G04ChatBot-Sicherung-${new Date().toISOString().slice(0, 10)}.json`});
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
$('dataImport').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'G04ChatBot') throw new Error('keine G04ChatBot-Sicherung');
    DATA_KEYS.forEach(k => { if (data[k] !== undefined && data[k] !== null) store.set(k, data[k]); });
    applyRotorSettings(); chatRestore(); drawSettings();
    $('dataHint').textContent = 'Sicherung geladen.';
  } catch (err) { $('dataHint').textContent = 'Das ging nicht: ' + err.message; }
};
$('dataReset').onclick = () => {
  if (!$('dataReset').dataset.sure) {
    $('dataReset').dataset.sure = '1';
    $('dataReset').textContent = '⚠️ Wirklich alles löschen? Nochmal tippen';
    setTimeout(() => { delete $('dataReset').dataset.sure; $('dataReset').textContent = '🗑️ Alles löschen'; }, 4000);
    return;
  }
  try { Object.keys(localStorage).filter(k => k.startsWith('g04chatbot.')).forEach(k => localStorage.removeItem(k)); } catch { /* egal */ }
  location.reload();
};
$('chatClear').onclick = () => { chatClear(); $('dataHint').textContent = 'Chatverlauf gelöscht.'; };

// 3D-Kacheln: kippen leicht zur Maus hin (nur mit Maus, nicht bei „Weniger Bewegung“ im System)
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.tile').forEach(tile => {
    tile.addEventListener('pointermove', e => {
      const r = tile.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      tile.style.setProperty('--ry', ((x - .5) * 14).toFixed(2) + 'deg');
      tile.style.setProperty('--rx', ((.5 - y) * 12).toFixed(2) + 'deg');
      tile.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      tile.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    tile.addEventListener('pointerleave', () => { tile.style.setProperty('--rx', '0deg'); tile.style.setProperty('--ry', '0deg'); });
  });
}
