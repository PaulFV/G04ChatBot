/* G04ChatBot – Einstellungen: alles ein- und ausschaltbar, eigene Sätze, eigene Antworten, Daten.
   Alles bleibt nur in diesem Browser (localStorage). */

const SWITCHES = [   // [Schlüssel, Name, Erklärung]
  ['active', '🤖 Rotor aktiv', 'Aus: Rotor verschwindet ganz, auch Sprechblasen und Chat.'],
  ['bubbles', '💬 Sprechblasen', 'Aus: Rotor sagt nichts mehr in Blasen. Der Chat geht trotzdem.'],
  ['auto', '⏱️ Von selbst reden', 'Aus: Rotor redet nur, wenn du ihn antippst.'],
  ['move', '🏃 Rotor bewegt sich', 'An: Rotor läuft herum, turnt und fliegt zu den Kacheln. Aus: er bleibt ruhig an seinem Platz stehen.'],
  ['tour', '🧭 Stellt die Kacheln vor', 'Ab und zu fliegt Rotor zu einer Kachel, zeigt darauf und erzählt, was es dort Neues gibt (Schlagzeile, Spiele, Kurse, Events).'],
  ['tileTalk', '🗨️ Sagt was zu den Kacheln', 'Öffnest du Chat, Nachrichten, Kino, Karte, Wissen oder Party, sagt Rotor etwas dazu.'],
  ['own', '✍️ Eigene Sätze mitsagen', 'Deine Sätze von unten mischt er unter seine Sprüche.'],
  ['keepChat', '💾 Chatverlauf speichern', 'An: Der Chat ist beim nächsten Öffnen noch da.'],
];
const SOUND_SWITCHES = [
  ['muted', '🔇 Ton ganz aus', 'An: keine Töne, keine Musik, keine Stimme. Auch im Schnellmenü (Rechtsklick auf Rotor).'],
  ['sound', '🔊 Töne', 'Kurze Pieptöne, wenn er spricht oder aufwacht.'],
  ['music', '🎵 Musik', 'Musik beim Tanzen, beim Sport und zum Einschlafen.'],
  ['voice', '🗣️ Stimme', 'Er liest vor, was er sagt. Nur mit Stimmen auf deinem Gerät.'],
  ['mic', '🎤 Spracheingabe', 'Knopf 🎤 im Chat: einmal antippen, dann hört Rotor zu und antwortet laut, Frage für Frage. Redet 1 Minute niemand, geht das Mikrofon aus. Geht in Chrome, Edge und Safari.'],
  ['call', '🎥 Videoanruf beim Sprechen', 'Redest du per 🎤 mit Rotor, schwebt er groß in die Mitte wie bei einem Videoanruf. Mikrofon aus: er fliegt zurück.'],
];
const WIKI_SWITCHES = [
  ['facts', '📚 Wissen von selbst', 'Ab und zu eine Info aus der Wikipedia: „Schon gewusst?“, Artikel des Tages, was heute geschah.'],
  ['wiki', '🔎 Im Chat nachschlagen', '„Was ist …?“, „Wer war …?“ und „Erzähl was Interessantes“ beantwortet er mit Wikipedia. Weiß er sonst keine Antwort, schaut er auch dort nach.'],
];
const NEWS_SWITCHES = [
  ['news', '📰 Nachrichten', 'Nachrichten von tagesschau.de: über die Kachel 📰 Nachrichten und im Chat („Was gibt es Neues?“).'],
  ['newsAuto', '🗞️ Schlagzeilen von selbst', 'Höchstens alle 15 Minuten sagt Rotor eine neue Schlagzeile.'],
];
const PAUSES = [[0, 'Automatisch (25–80 s)'], [15, '15 Sekunden'], [30, '30 Sekunden'], [60, '1 Minute'], [180, '3 Minuten'], [600, '10 Minuten']];
const PHRASE_LEN = 160, ANSWER_LEN = 600;

// Kacheln auf der Startseite einzeln ein- und ausblenden (auch im Menü ☰)
const TILE_SWITCHES = [['chatTile', '💬 Chat mit Rotor'], ['newsBtn', '📰 Nachrichten'], ['kinoBtn', '🎬 Kino'], ['mapBtn', '🗺️ Karte'], ['wikiTile', '📚 Wissen'],
  ['eventsTile', '🎪 Events'], ['sportTile', '⚽ Sport'], ['stocksTile', '📈 Aktien'], ['cryptoTile', '🪙 Krypto']];
const tileShown = id => (rotorSettings().tiles || {})[id] !== false;
function applyTiles() {
  TILE_SWITCHES.forEach(([id]) => {
    const on = tileShown(id);
    if ($(id)) $(id).hidden = !on;
    document.querySelectorAll(`[data-go="${id}"]`).forEach(b => { b.hidden = !on; });
  });
}
const switchBtn = (id, on, label, hint) =>
  `<button type="button" class="switch" data-key="${id}" aria-pressed="${on}"><span class="sw-text"><b>${label}</b><small>${hint}</small></span><i aria-hidden="true"></i></button>`;

function drawSettings() {
  const s = rotorSettings();
  $('setSwitches').innerHTML = SWITCHES.map(([key, label, hint]) => switchBtn(key, key === 'move' ? !s.still : key === 'tour' ? s.tour !== false : !!s[key], label, hint)).join('');
  $('setTour').value = s.tourEvery || 'normal';
  $('setPlace').value = s.place === 'free' ? 'free' : 'bar';
  $('setPause').innerHTML = PAUSES.map(([sec, label]) => `<option value="${sec}"${(s.pause || 0) === sec ? ' selected' : ''}>${label}</option>`).join('');
  $('setTiles').innerHTML = TILE_SWITCHES.map(([id, label]) => switchBtn('tile:' + id, tileShown(id), label, 'Kachel auf der Startseite zeigen.')).join('');
  $('setSound').innerHTML = SOUND_SWITCHES.map(([key, label, hint]) => switchBtn(key, !!s[key], label, hint)).join('');
  drawLookSettings();
  drawVoicePick();
  drawKi();
  $('setMaps').innerHTML = switchBtn('maps', s.maps !== false, '🗺️ Karte', 'Google Maps über die Kachel 🗺️ Karte und im Chat („Route nach …“, „Karte von …“).');
  $('setHome').value = s.home || '';
  $('setKino').innerHTML = switchBtn('kino', !!s.kino, '🎬 Kino', 'Kinoprogramm und aktuelle Filme von kino.de, im Chat und über die Kachel 🎬 Kino.');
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
const RB_MINUTE_PICKS = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60];
function drawLookSettings() {
  const s = rotorSettings(), opts = (map, cur) => Object.entries(map).map(([k, label]) => `<option value="${k}"${cur === k ? ' selected' : ''}>${label}</option>`).join('');
  $('setLook').innerHTML = opts(RB_STYLES, rbStyle());
  $('setMood').innerHTML = opts(RB_MOODS, rbMoodSetting());
  $('setBigSize').innerHTML = opts(RB_BIG_SIZES, rbBigSize());
  $('setVoicePitch').innerHTML = opts(Object.fromEntries(RB_VOICE_PITCHES), String(s.voicePitch ?? ''));
  $('setVoiceRate').innerHTML = opts(Object.fromEntries(RB_VOICE_RATES), String(s.voiceRate ?? '1'));
  const row = rbTimeRow();
  $('lookHint').textContent = (rbStyle() === 'auto' ? `Automatisch: ${RB_TIMES.map(([t, look]) => `ab ${t} ${RB_LOOKS[look]}`).join(', ')}. Jetzt: ${RB_LOOKS[row[1]]}.` : ['mega', 'super', 'sms'].includes(rbStyle()) ? 'Er bleibt groß, bis du wieder ein anderes Aussehen wählst.' : '')
    + (rbMoodSetting() === 'auto' ? ` Laune jetzt: ${RB_MOODS[row[2]]}.` : '');
  $('setMega').innerHTML = switchBtn('mega', s.mega !== false, '💪 Mega-Verwandlung', 'Ab und zu wird Rotor wütend, reißt sich auf und wird zum großen Mega-Rotor.')
    + switchBtn('super', s.super !== false, '🦸 Super-Rotor', 'Ab und zu kommt der Super-Rotor: fliegt, rennt, tanzt und zeigt Muskeln.')
    + switchBtn('sms', s.sms !== false, '📱 SMS Rotor', 'Ab und zu kommt der SMS Rotor: läuft, springt, tanzt, macht Breakdance, Liegestütze, stemmt Hanteln, meditiert und tippt am Laptop.');
  const mins = cur => RB_MINUTE_PICKS.map(n => `<option value="${n}"${cur === n ? ' selected' : ''}>${rbMinText(n)}</option>`).join('');
  $('setMegaMin').innerHTML = mins(rbMegaMinutes());
  $('setSuperMin').innerHTML = mins(rbSuperMinutes());
  $('megaHint').textContent = rbMegaHint();
  $('superHint').textContent = rbSuperHint();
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

// Schalter
$('settingsWin').addEventListener('click', e => {
  const sw = e.target.closest('.switch');
  if (sw) {
    const key = sw.dataset.key, on = sw.getAttribute('aria-pressed') !== 'true';
    if (key.startsWith('kind:')) rotorSet('kinds', {...rotorSettings().kinds, [key.slice(5)]: on});
    else if (key.startsWith('tile:')) { rotorSet('tiles', {...(rotorSettings().tiles || {}), [key.slice(5)]: on}); applyTiles(); }
    else if (key.startsWith('src:')) rotorSet('newsSrc', {...(rotorSettings().newsSrc || {}), [key.slice(4)]: on});
    else if (key === 'move') rotorSet('still', !on);
    else {
      rotorSet(key, on);
      if (key === 'keepChat' && !on) store.set('chatLog', []);
      if (key === 'active' && on) setTimeout(() => say('Da bin ich wieder!'), 400);
      if (key === 'sound' && on) { rbAudioReady(); setTimeout(() => rbSound('say', .1), 50); }
      if (key === 'voice' && on) rbTryVoice();
      if (key === 'mic' && typeof drawMic === 'function') drawMic();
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
$('setTour').onchange = e => rotorSet('tourEvery', e.target.value);
$('setPause').onchange = e => rotorSet('pause', +e.target.value);
$('rotorVoicePick').onchange = e => { rotorSet('voiceName', e.target.value); drawVoicePick(); rbTryVoice(); };
$('soundTry').onclick = () => { rbAudioReady(); rbTestSound(); };
$('voiceTry').onclick = () => rbTryVoice();
$('setVoicePitch').onchange = e => { rotorSet('voicePitch', e.target.value); rbTryVoice(); };
$('setVoiceRate').onchange = e => { rotorSet('voiceRate', e.target.value); rbTryVoice(); };
$('setLook').onchange = e => { rbSetStyle(e.target.value); drawSettings(); if (['mega', 'super', 'sms'].includes(e.target.value)) showSettings(false); };
$('setMood').onchange = e => { rotorSet('mood', e.target.value); drawSettings(); };
$('setBigSize').onchange = e => { rotorSet('bigSize', e.target.value); drawLook(); drawSettings(); };
$('setMegaMin').onchange = e => { rbMegaSetMinutes(+e.target.value); drawSettings(); };
$('setSuperMin').onchange = e => { rbSuperSetMinutes(+e.target.value); drawSettings(); };
$('megaTry').onclick = () => { showSettings(false); rbMegaShow('flex'); };
$('superTry').onclick = () => { showSettings(false); rbSuperShow('fly'); };
$('smsTry').onclick = () => { showSettings(false); rbSmsShow('run'); };
$('smallTry').onclick = () => { showSettings(false); if (rbMegaActive()) rbBackToSmall('mega'); if (rbSuperActive()) rbBackToSmall('super'); };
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
const DATA_KEYS = ['settings', 'ownPhrases', 'ownAnswers', 'chatLog', 'learned', 'learnFacts', 'learnTopics', 'sayingsBad', 'tileOrder', 'diary', 'musicLinks'];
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

// KI: Anbieter, Schlüssel (nur in diesem Browser), Modell, wann sie gefragt wird
const KI_HELP = {
  claude: 'Schlüssel bekommst du unter console.anthropic.com → API Keys (eine Frage kostet meist weniger als einen Cent). Claude kann auch im Internet suchen.',
  openai: 'Schlüssel bekommst du unter platform.openai.com → API keys (eine Frage kostet meist weniger als einen Cent).',
  grok: 'Schlüssel bekommst du unter console.x.ai → API Keys (braucht Guthaben; eine Frage kostet meist weniger als einen Cent). Standard-Modell: grok-4.7.',
  ollama: 'Ollama läuft kostenlos auf deinem Rechner (ollama.com). Damit diese Seite es fragen darf, starte Ollama mit OLLAMA_ORIGINS=https://paulfv.github.io (Windows: als Umgebungsvariable setzen, dann Ollama neu starten).',
};
function drawKi() {
  const s = rotorSettings(), k = kiSettings();
  $('setKi').innerHTML = switchBtn('ki', !!s.ki, '🧠 KI einschalten', 'Rotor fragt eine KI, wenn er selbst keine Antwort hat. Deine Frage und die letzten Chatnachrichten gehen dann an den Anbieter.')
    + (k.provider === 'claude' ? switchBtn('kiSearch', s.kiSearch !== false, '🔎 Im Internet suchen', 'Claude darf für aktuelle Fragen im Web suchen (kostet etwas mehr).') : '');
  $('kiProvider').value = k.provider;
  $('kiKeyRow').hidden = !KI_PROVIDERS[k.provider].key;
  $('kiUrlRow').hidden = k.provider !== 'ollama';
  $('kiKey').value = k.key;
  $('kiUrl').value = s.kiOllama || '';
  $('kiModel').value = k.model;
  $('kiModel').placeholder = KI_PROVIDERS[k.provider].model || (k.provider === 'openai' ? 'gpt-4o-mini' : 'z. B. llama3.2');
  $('kiMode').value = k.mode;
  $('kiHelp').textContent = KI_HELP[k.provider];
  if (k.mode === 'brain') $('kiHelp').textContent += ' 🧠 Gehirn: Rotor fragt die KI bei allen offenen Fragen, denkt sich seine Sprüche selbst aus und merkt sich von allein, was du ihm über dich erzählst (unter „🧠 Rotor lernt“).';
}
const kiSetModel = value => rotorSet('kiModels', {...(rotorSettings().kiModels || {}), [kiSettings().provider]: value.trim().slice(0, 100)});
$('kiProvider').onchange = e => { rotorSet('kiProvider', e.target.value); $('kiModelList').innerHTML = ''; $('kiHint').textContent = ''; drawSettings(); };
$('kiKey').onchange = e => { store.set('kiKeys', {...(store.get('kiKeys', {}) || {}), [kiSettings().provider]: e.target.value.trim()}); $('kiHint').textContent = 'Schlüssel gespeichert (nur in diesem Browser).'; };
$('kiUrl').onchange = e => rotorSet('kiOllama', e.target.value.trim().slice(0, 200));
$('kiModel').onchange = e => kiSetModel(e.target.value);
$('kiMode').onchange = e => { rotorSet('kiMode', e.target.value); drawKi(); };
$('kiForget').onclick = () => { const keys = store.get('kiKeys', {}) || {}; delete keys[kiSettings().provider]; store.set('kiKeys', keys); $('kiKey').value = ''; $('kiHint').textContent = 'Schlüssel gelöscht.'; };
$('kiLoad').onclick = async () => {
  $('kiHint').textContent = 'Ich hole die Modelle …';
  try {
    const list = await kiModels();
    $('kiModelList').innerHTML = list.map(m => `<option value="${esc(m)}">`).join('');
    $('kiHint').textContent = list.length ? `${list.length} Modelle gefunden. Tipp ins Feld „Modell“, um eins auszuwählen.` : 'Keine Modelle gefunden.';
    if (list.length && !kiSettings().model && kiSettings().provider !== 'claude') { kiSetModel(list[0]); $('kiModel').value = list[0]; }
  } catch (err) { $('kiHint').textContent = 'Das ging nicht: ' + err.message; }
};
$('kiTest').onclick = async () => {
  const k = kiSettings();
  if (KI_PROVIDERS[k.provider].key && !k.key) { $('kiHint').textContent = 'Erst den Schlüssel eintragen.'; return; }
  $('kiHint').textContent = 'Ich frage die KI …';
  try {
    const ask = kiAskOf(k.provider);
    const answer = await ask({...k, search: false}, [{role: 'user', content: 'Sag in einem kurzen Satz hallo und wer du bist.'}]);
    $('kiHint').textContent = answer ? `✅ ${KI_PROVIDERS[k.provider].short} (${kiModelOf(k) || 'Standard'}): ${kiTidy(answer.text)}` + (rotorSettings().ki ? '' : ' Schalte oben „KI einschalten“ an, dann antwortet sie im Chat.') : 'Keine Antwort bekommen.';
  } catch (err) { $('kiHint').textContent = 'Das ging nicht: ' + err.message; }
};
applyTiles();

// Abschnitte auf- und zuklappen (Überschrift antippen); der erste ist offen, gemerkt wird es in diesem Browser
function makeFoldable(sections, storeKey) {
  let open = {};
  try { open = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch { /* egal */ }
  sections.forEach((sec, i) => {
    const h = sec.querySelector("h2");
    if (!h || h.dataset.fold) return;
    const name = (h.childNodes[0]?.textContent || h.textContent).trim();
    h.dataset.fold = "1"; h.tabIndex = 0; h.setAttribute("role", "button");
    const set = on => { sec.classList.toggle("folded", !on); h.setAttribute("aria-expanded", String(on)); };
    set(name in open ? open[name] : i === 0);
    const flip = () => { const on = sec.classList.contains("folded"); set(on); open[name] = on; try { localStorage.setItem(storeKey, JSON.stringify(open)); } catch { /* egal */ } };
    h.addEventListener("click", flip);
    h.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  });
}
makeFoldable([...document.querySelectorAll("#settingsWin .set-group")], "g04chatbot.settingsOpen");

/* ---------- Eigene Sätze und Antworten als CSV (für Excel: Semikolon, UTF-8 mit BOM) ---------- */
const csvCell = v => /[;"\n\r,]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
function csvParse(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '', sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : first.includes('\t') ? '\t' : ',';
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
}
function csvSave(name, rows) {
  const url = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'}));
  const a = Object.assign(document.createElement('a'), {href: url, download: `${name}-${new Date().toISOString().slice(0, 10)}.csv`});
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const CSV_HEAD = /^(satz|saetze|sätze|text|spruch|frage|stichw)/i;
$('phraseCsvOut').onclick = () => { const list = ownPhrases(); if (!list.length) { $('phraseHint').textContent = 'Noch keine eigenen Sätze zum Speichern.'; return; } csvSave('G04ChatBot-Saetze', [['Satz'], ...list.map(p => [p])]); $('phraseHint').textContent = `${list.length} Sätze als CSV gespeichert.`; };
$('phraseCsvIn').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const rows = csvParse(await file.text()), have = ownPhrases(), add = [];
    rows.forEach((r, i) => { const t = (r[0] || '').slice(0, PHRASE_LEN); if (!t || (i === 0 && CSV_HEAD.test(t) && t.length < 12)) return; if (!have.includes(t) && !add.includes(t)) add.push(t); });
    store.set('ownPhrases', [...have, ...add]);
    drawPhrases();
    $('phraseHint').textContent = add.length ? `${add.length} neue Sätze geladen.` : 'Keine neuen Sätze in der Datei.';
  } catch { $('phraseHint').textContent = 'Die Datei ließ sich nicht lesen.'; }
};
$('answerCsvOut').onclick = () => { const list = ownAnswers(); if (!list.length) { $('answerHint').textContent = 'Noch keine eigenen Antworten zum Speichern.'; return; } csvSave('G04ChatBot-Antworten', [['Frage', 'Antwort'], ...list.map(x => [x.q, x.a])]); $('answerHint').textContent = `${list.length} Antworten als CSV gespeichert.`; };
$('answerCsvIn').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const rows = csvParse(await file.text());
    let list = ownAnswers(), n = 0;
    rows.forEach((r, i) => {
      const q = (r[0] || '').slice(0, 120), a = (r.slice(1).join(' ').trim()).slice(0, ANSWER_LEN);
      if (!q || !a || (i === 0 && /^frage/i.test(q) && /^antwort/i.test(a))) return;
      list = [...list.filter(x => chatNorm(x.q) !== chatNorm(q)), {q, a}]; n++;
    });
    store.set('ownAnswers', list);
    drawAnswers();
    $('answerHint').textContent = n ? `${n} Antworten geladen.` : 'Keine Antworten in der Datei (Spalte A Frage, Spalte B Antwort).';
  } catch { $('answerHint').textContent = 'Die Datei ließ sich nicht lesen.'; }
};
