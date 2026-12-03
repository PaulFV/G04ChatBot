/* G04ChatBot – Rotor: Einstellungen, Sprechblase, Sprüche und Antippen.
   Die Bewegungen stehen in rotor-motion.js. */

/* ---------- Einstellungen (nur in diesem Browser gespeichert, Oberfläche in settings.js) ---------- */
const RB_DEFAULTS = {
  active: true,      // Rotor überhaupt da?
  learn: true,       // Rotor lernt (Antworten merken, „Merk dir …“, Vorlieben); alles nur in diesem Browser
  bubbles: true,     // Sprechblasen
  auto: true,        // von selbst etwas sagen
  still: false,      // weniger Bewegung
  pause: 0,          // Sekunden zwischen zwei Sprüchen, 0 = automatisch
  own: true,         // eigene Sätze mitsagen
  keepChat: true,    // Chatverlauf in diesem Browser speichern
  muted: true,       // Ton ganz aus (Töne, Musik, Stimme); beim ersten Start lautlos
  sound: true,       // Töne (Piep beim Sprechen, Aufwachen …)
  music: true,       // Musik beim Tanzen, Sport und Schlafen
  voice: true,       // Stimme: liest vor, was er sagt
  voiceName: '',     // gewählte Stimme, leer = automatisch
  tileTalk: true,    // sagt etwas, wenn man eine Kachel öffnet
  tour: true,        // fliegt ab und zu zu einer Kachel und erzählt, was es dort Neues gibt
  tourEvery: 'normal',   // wie oft: rare, normal, often
  mic: true,
  call: true,        // beim Sprechen per Mikrofon: Rotor groß in der Mitte (Videoanruf)         // Spracheingabe: Mikrofon-Knopf im Chat
  facts: true,       // ab und zu eine Info aus der Wikipedia
  wiki: true,        // im Chat bei Wikipedia nachschlagen
  kino: true,        // Kino: kino.de im Fenster
  news: true,        // Nachrichten von tagesschau.de
  newsAuto: true,    // ab und zu eine Schlagzeile in der Sprechblase
  newsRegion: 1,     // Bundesland für „Region“, 1 = Baden-Württemberg
  newsSrc: {},       // weitere Quellen: {bild: false} schaltet BILD aus
  maps: true,        // Karte: Google Maps im Fenster
  place: 'bar',      // wo Rotor läuft: 'bar' = Kopfleiste (wie im G04TradingBot), 'free' = frei unten über allem
  ki: false,         // KI für Antworten und Suche
  kiProvider: 'claude',   // claude, openai oder ollama
  kiMode: 'fallback', // 'fallback' = nur wenn Rotor nichts weiß, 'all' = alle offenen Fragen
  kiSearch: true,    // Claude darf im Internet suchen
  kiModels: {},      // gewähltes Modell je Anbieter
  kiOllama: '',      // Adresse von Ollama, leer = http://localhost:11434
  home: '',          // eigener Ort für Routen und „in der Nähe“ (nur in diesem Browser)
  kinds: {},         // Sprüche-Sorten: {jokes: false} schaltet Witze aus
  look: 'auto',      // Aussehen: auto (nach Uhrzeit), blue, red, black, green, purple, old, mega, super
  mood: 'normal',    // Laune: normal, auto, aggro, cool, bored, chill
  mega: true,        // ab und zu zum Mega-Rotor verwandeln
  megaMin: 3,        // so viele Minuten bleibt er Mega-Rotor
  super: true,       // ab und zu kommt der Super-Rotor
  sms: true,         // ab und zu kommt der SMS Rotor (Pauls Roboter)
  bigSize: 'mid',    // Größe von Mega-, Super- und SMS Rotor: same, mid (etwas größer, 1,55×), big, xl
  superMin: 3,       // so viele Minuten bleibt er Super-Rotor
};
const rotorSettings = () => ({...RB_DEFAULTS, ...(store.get('settings', {}) || {})});
const rotorSet = (key, value) => { store.set('settings', {...rotorSettings(), [key]: value}); applyRotorSettings(); };
const rotorOn = () => rotorSettings().active;
const rotorInfosOn = () => rotorOn() && rotorSettings().bubbles;
const rotorStill = () => rotorSettings().still;
const sayingOn = kind => rotorSettings().kinds[kind] !== false;

// Rotor in die Kopfleiste oder frei nach unten setzen
function placeRotor() {
  const dock = $('rotorDock'), inBar = rotorSettings().place !== 'free';
  if (dock.classList.contains('in-bar') === inBar && dock.parentNode) return;
  if (inBar) document.querySelector('.bar').insertBefore(dock, document.querySelector('.bar-btns'));
  else document.body.appendChild(dock);
  dock.classList.toggle('in-bar', inBar);
  document.documentElement.classList.toggle('rotor-bar', inBar);
  rbMotion.x = 0; rbMotion.walk = null;
  placeBubble();
}
function applyRotorSettings() {
  placeRotor();
  document.documentElement.classList.toggle('rotor-off', !rotorOn());
  document.documentElement.classList.toggle('wiki-off', rotorSettings().wiki === false);
  if (!rotorInfosOn()) hideSay();
  if (!rotorOn() && typeof showChat === 'function' && !$('chatWin').hidden) showChat(false);
  if (typeof drawLook === 'function') drawLook();
  if (typeof drawBell === 'function') { drawBell(); drawSpeaker(); }
  if (typeof applyKino === 'function') applyKino();
  if (typeof applyNews === 'function') applyNews();
  if (typeof applyMaps === 'function') applyMaps();
  if (typeof rbMusicStop === 'function') { if ((!rotorMusicOn() || rotorMuted()) && !rbParty) rbMusicStop(); if (!rotorVoiceOn() || rotorMuted()) rbHush(); }
}

/* ---------- Sprüche ---------- */
// Ein Spruch aus einer Sorte (oder allen eingeschalteten). Erst wenn alle dran waren, fängt es von vorn an
function nextSaying(kind = null) {
  const kinds = kind ? [kind] : Object.keys(RB_SAYINGS).filter(sayingOn);
  if (!kinds.length) return null;
  let said = store.get('sayingsSaid', []) || [];
  const bad = store.get('sayingsBad', []) || [];   // mit 👎 bewertet: kommt nicht mehr
  const all = kinds.flatMap(k => RB_SAYINGS[k].list).filter(x => !bad.includes(x));
  if (!all.length) return null;
  let open = all.filter(x => !said.includes(x));
  if (!open.length) {
    const last = said.at(-1);
    said = said.filter(x => !all.includes(x));
    open = all.filter(x => x !== last);
  }
  const text = open[Math.floor(Math.random() * open.length)];
  store.set('sayingsSaid', [...said, text].slice(-200));
  return text;
}
const kindOf = text => Object.keys(RB_SAYINGS).find(k => RB_SAYINGS[k].list.includes(text));

/* ---------- Sprechblase ---------- */
const SAY_FOR_MS = 5000;                    // so lange steht ein kurzer Satz mindestens da
const SAY_GAPS_S = [25, 35, 45, 60, 80];    // Pause zwischen zwei Sprüchen, ausgelost
let sayTimer = 0, lastSaid = 0, sayLasts = 0, sayGap = 30000, rbGreeted = false;
const nextSayGap = () => (rotorSettings().pause || SAY_GAPS_S[Math.floor(Math.random() * SAY_GAPS_S.length)]) * 1000;
const rbPause = gap => gap;
// still genug? gezählt ab dem Ende des letzten Satzes
const rbQuietFor = ms => Date.now() - lastSaid - sayLasts >= ms;

// Die Blase steht über ihm und wandert mit
function placeBubble() {
  const box = $('robotSay');
  if (box.hidden) return;
  const r = $('robot').getBoundingClientRect(), width = box.offsetWidth, middle = r.left + r.width / 2;
  const left = Math.min(document.documentElement.clientWidth - width - 8, Math.max(8, middle - width / 2));
  box.style.left = left + 'px';
  // über ihm, wenn Platz ist; in der Kopfleiste darunter
  const above = r.top - box.offsetHeight - 12 > 4;
  box.classList.toggle('above', above);
  box.style.top = (above ? r.top - box.offsetHeight - 10 : r.bottom + 10) + 'px';
  box.style.setProperty('--tail', Math.min(width - 18, Math.max(18, middle - left)) + 'px');
}
function say(text) {
  if (!text || !rotorInfosOn() || !$('robot').getClientRects().length) return;
  const box = $('robotSay');
  box.replaceChildren(text);
  box.hidden = false;
  placeBubble();
  lastSaid = Date.now();
  sayGap = nextSayGap();
  sayLasts = Math.min(13000, Math.max(SAY_FOR_MS, 4000 + text.length * 60));
  // bei einem Witz freut er sich ein bisschen mit
  if (kindOf(text) === 'jokes') { $('robot').classList.add('happy'); setTimeout(() => $('robot').classList.remove('happy'), sayLasts + 3000); }
  rbSound('say');
  if (rbSpeak(text, true)) sayLasts = Math.min(30000, 3000 + text.length * 95);   // liest er vor, bleibt die Blase länger
  clearTimeout(sayTimer);
  sayTimer = setTimeout(expireSay, sayLasts);
}
// die geschätzte Zeit ist um: liest er noch vor, bleibt die Blase, bis er fertig ist
function expireSay() { if (rbVoiceNow?.bubble && rbTalking()) sayTimer = setTimeout(expireSay, 400); else hideSay(); }
// Blase weg heißt auch: nicht weiterreden
function hideSay() {
  if (rbVoiceNow?.bubble && !$('robotSay').hidden) rbHush();
  $('robotSay').hidden = true;
}

const RB_HELLO = ['Hallo! Ich bin Rotor. Tipp mich einmal an, dann erzähle ich dir was. Zweimal antippen: rede mit mir!', 'Da bin ich wieder! Einmal antippen: ein Spruch. Zweimal: rede mit mir.'];
function greetFirst() { rbGreeted = true; say(RB_HELLO[store.get('visits', 0) > 1 ? 1 : 0]); }

// Was er als Nächstes sagt (auch aus der Bewegungsroutine aufgerufen)
function sayNext() {
  if (robotSleeping()) return robotWake('Huaah! Ich bin wieder wach.');
  if (!rbGreeted) return greetFirst();
  // eigene Sätze und Sprüche gemischt; viele eigene Sätze kommen öfter dran, höchstens jedes zweite Mal
  const own = rotorSettings().own ? ownPhrases() : [];
  if (own.length && Math.random() < Math.min(.5, own.length / (own.length + 10))) return say(pickOwn(own));
  say(nextSaying() || pickOwn(own) || 'Alle Sprüche sind ausgeschaltet. Ich lächle einfach still.');
}
/* Eigene Sätze: in den Einstellungen eingegeben, nur in diesem Browser gespeichert */
const ownPhrases = () => store.get('ownPhrases', []) || [];
let lastOwn = '';
function pickOwn(list) {
  if (!list.length) return null;
  const open = list.length > 1 ? list.filter(x => x !== lastOwn) : list;
  return (lastOwn = open[Math.floor(Math.random() * open.length)]);
}

// von selbst: ab und zu ein Spruch, nie während er schläft
setInterval(() => {
  const s = rotorSettings();
  if (!s.active || !s.bubbles || !s.auto || robotSleeping() || document.hidden || rbChatting() || !$('settingsWin').hidden) return;
  if (typeof prepareFact === 'function') prepareFact();
  if (!$('robotSay').hidden || rbTalking() || rbParty || !rbQuietFor(sayGap)) return;
  // eine neue Schlagzeile oder eine Wikipedia-Info, wenn sie dran und schon geholt ist, sonst ein Spruch
  if (typeof newsPending !== 'undefined' && newsPending && $('newsWin').hidden && $('mapWin').hidden && $('kinoWin').hidden) sayNews();
  else if (typeof factReady !== 'undefined' && factReady && Date.now() >= factAt) sayFact(); else sayNext();
}, 2000);

/* ---------- Antippen ----------
   Einmal: er sagt etwas. Zweimal: der Chat geht auf. */
const RB_GYM = ['stretch', 'sidebend', 'squats', 'jacks'];
let tapTimer = 0;
$('robot').addEventListener('click', () => {
  if (tapTimer) {
    clearTimeout(tapTimer); tapTimer = 0;
    hideSay();
    // zweimal antippen: mit Rotor reden (Mikrofon, Antwort in der Blase, kein Fenster); ohne Spracherkennung (z. B. Firefox) wie früher der Chat
    if (typeof micStart === 'function' && micOn() && $('chatWin').hidden) return micStart(null, true);
    return showChat($('chatWin').hidden);
  }
  tapTimer = setTimeout(() => { tapTimer = 0; sayNext(); }, 350);
});
$('robotSay').addEventListener('click', hideSay);   // Blase wegtippen

/* ---------- Start ---------- */
store.set('visits', (store.get('visits', 0) || 0) + 1);
rbMotion.thumbAt = performance.now() + 45000;   // zuerst losgehen, nicht gleich Daumen hoch
rbMotion.napAt = performance.now() + 600000 + Math.random() * 300000;   // etwa alle 10 bis 15 Minuten ein Nickerchen
applyRotorSettings();
setTimeout(() => { if (rotorInfosOn()) greetFirst(); }, 1800);
// erst loslegen, wenn alle Teile geladen sind
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(robotFrame)); else requestAnimationFrame(robotFrame);
