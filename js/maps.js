/* G04ChatBot – Karte: Google Maps im eigenen Fenster (eingebettete Karte, ohne Schlüssel).
   Google wird erst geladen, wenn das Fenster aufgeht. Abschaltbar in den Einstellungen. */
const rotorMapsOn = () => rotorSettings().maps !== false;
const mapHome = () => (rotorSettings().home || '').trim();
let mapNow = null;   // {q} oder {from, to}

const mapEnc = encodeURIComponent;
const mapEmbed = m => m.to
  ? `https://www.google.com/maps?saddr=${mapEnc(m.from || '')}&daddr=${mapEnc(m.to)}&hl=de&output=embed`
  : `https://www.google.com/maps?q=${mapEnc(m.q)}&hl=de&output=embed`;
const mapLink = m => m.to
  ? `https://www.google.com/maps/dir/?api=1${m.from ? '&origin=' + mapEnc(m.from) : ''}&destination=${mapEnc(m.to)}`
  : `https://www.google.com/maps/search/?api=1&query=${mapEnc(m.q)}`;

function drawMap(m) {
  mapNow = m;
  store.set('mapLast', m);
  $('mapInput').value = m.to || m.q;
  $('mapTab').href = mapLink(m);
  $('mapInfo').textContent = m.to ? `Route${m.from ? ' von ' + m.from : ''} nach ${m.to}` : m.q;
  const frame = Object.assign(document.createElement('iframe'), {title: 'Google Maps', src: mapEmbed(m), referrerPolicy: 'no-referrer-when-downgrade', loading: 'eager'});
  frame.setAttribute('allowfullscreen', '');
  $('mapFrame').replaceChildren(frame);
}
function showMap(open, m = null) {
  if (open && !rotorMapsOn()) return;
  $('mapWin').hidden = !open;
  $('mapBtn').setAttribute('aria-expanded', open);
  if (!open) { $('mapFrame').replaceChildren(); return; }
  hideSay();
  $('helpWin').hidden = true;
  if (!$('settingsWin').hidden) showSettings(false);
  if (!$('chatWin').hidden) showChat(false);
  if (!$('kinoWin').hidden) showKino(false);
  if (!$('newsWin').hidden) showNews(false);
  drawMap(m || mapNow || store.get('mapLast', null) || {q: mapHome() || 'Deutschland'});
}
$('mapForm').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('mapInput').value.trim().slice(0, 150);
  if (!q) return;
  if (e.submitter?.id === 'mapRoute') drawMap({from: mapHome(), to: q}); else drawMap({q});
  $('mapInput').blur();
});
$('mapBtn').onclick = () => showMap($('mapWin').hidden);
$('mapClose').onclick = () => showMap(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('mapWin').hidden) showMap(false); });

/* ---------- Chat ----------
   „Karte von Paris“, „Zeig mir Rom auf der Karte“, „Route nach Stuttgart“, „Wie komme ich zum Bahnhof?“,
   „Route von Ulm nach München“, „Pizzeria in der Nähe“, „Wo liegt Eberdingen?“ (dazu erklärt Wikipedia) */
const MAP_ROUTE2 = /^(?:route|weg|fahrt|navigation)\s+von\s+(.+?)\s+(?:nach|zu|zum|zur|bis)\s+(.+)$/i;
const MAP_ROUTE = /^(?:(?:zeig(?:e)?(?: mir)? )?(?:die |den )?(?:route|weg|navigation|navigiere(?: mich)?|fahr(?:e)?(?: mich)?)|wie komme ich|wie kommt man|wie fahre ich|wie weit ist es)\s+(?:nach|zu|zum|zur|in die|ins|in den|bis)\s+(.+)$/i;
const MAP_NEAR = /^(.+?)\s+in (?:der|meiner) nähe$/i;
const MAP_SHOW = /^(?:(?:google )?(?:karte|maps|stadtplan)(?: von| für| zu)?\s+(.+)|zeig(?:e)?(?: mir)?\s+(.+?)\s+(?:auf der karte|auf google maps|in google maps|auf maps|auf dem stadtplan)|(?:such(?:e)?|finde?)\s+(.+?)\s+(?:auf der karte|auf google maps|in google maps))$/i;
const MAP_OPEN = /^(?:(?:öffne|zeig(?:e)?(?: mir)?|mach)\s+)?(?:die |eine )?(?:karte|google maps|maps|stadtplan)(?: auf)?$/i;
const MAP_WHERE = /^wo (?:ist|liegt|liegen|sind|befindet sich)\s+(.+)$/i;
const mapTidy = s => s.replace(/^(?:der|die|das|dem|den|einer?|einem|einen)\s+/i, '').replace(/\s+(bitte|mal)$/i, '').trim();

function mapAnswer(question) {
  const raw = question.trim().replace(/[?!.\s]+$/, '').replace(/\s+/g, ' ').replace(/^(?:(?:hey|hallo|rotor),?\s+)+/i, '');
  let m = null, text = '';
  let hit;
  if ((hit = raw.match(MAP_ROUTE2))) { m = {from: mapTidy(hit[1]), to: mapTidy(hit[2])}; text = `Hier ist die Route von ${m.from} nach ${m.to}.`; }
  else if ((hit = raw.match(MAP_ROUTE))) {
    m = {from: mapHome(), to: mapTidy(hit[1])};
    text = m.from ? `Hier ist die Route von ${m.from} nach ${m.to}.` : `Hier ist ${m.to} auf der Karte. Tipp auf „↗ Google Maps“, dort rechnet Google die Route von deinem Standort. Oder trag in den ⚙️ Einstellungen unter „Karte“ deinen Ort ein.`;
    if (!m.from) m = {q: m.to};
  }
  else if ((hit = raw.match(MAP_NEAR))) { const home = mapHome(); m = {q: home ? `${hit[1]} in der Nähe von ${home}` : hit[1]}; text = home ? `Ich suche ${hit[1]} in der Nähe von ${home}.` : `Ich suche ${hit[1]}. Für „in der Nähe“ trag in den ⚙️ Einstellungen unter „Karte“ deinen Ort ein.`; }
  else if ((hit = raw.match(MAP_SHOW))) { m = {q: mapTidy(hit[1] || hit[2] || hit[3])}; text = `Hier ist ${m.q} auf der Karte.`; }
  else if (MAP_OPEN.test(raw)) { m = null; text = 'Ich öffne dir die Karte. Oben kannst du suchen, was du willst.'; }
  else return null;
  if (!rotorMapsOn()) return 'Die Karte ist gerade ausgeschaltet. In den ⚙️ Einstellungen unter „Karte“ kannst du sie wieder anmachen.';
  chatThen = () => showMap(true, m);
  return text;
}
// „Wo liegt …?“: Wikipedia erklärt, danach geht die Karte auf (ohne Wikipedia antwortet die Karte allein)
function mapWhere(question) {
  const hit = question.trim().replace(/[?!.\s]+$/, '').match(MAP_WHERE);
  if (!hit || !rotorMapsOn()) return null;
  const place = mapTidy(hit[1]);
  chatThen = () => showMap(true, {q: place});
  return (typeof rotorWikiOn === 'function' && rotorWikiOn()) ? null : `Ich zeige dir ${place} auf der Karte.`;
}

function applyMaps() { document.documentElement.classList.toggle('maps-off', !rotorMapsOn()); if (!rotorMapsOn() && !$('mapWin').hidden) showMap(false); }
applyMaps();
