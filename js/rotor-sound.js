/* G04ChatBot – Ton: Geräusche, Musik zum Tanzen und Sport, Stimme zum Vorlesen.
   Übernommen aus G04TradingBot. Alles wird im Browser erzeugt (keine Tondateien),
   vorgelesen wird nur mit Stimmen, die auf dem Gerät selbst laufen (nichts geht ins Internet).
   Browser erlauben Ton erst, nachdem man einmal irgendwo getippt oder geklickt hat. */
const rotorSoundOn = () => rotorOn() && rotorSettings().sound;
const rotorMusicOn = () => rotorOn() && rotorSettings().music;
const rotorVoiceOn = () => rotorOn() && (rotorSettings().voice || window.rbHeardAsk === true);   // per Mikrofon gefragt: immer vorlesen
const rotorMuted = () => rotorSettings().muted === true;   // Ton ganz aus (Schnellmenü)
const rbPickedName = () => rotorSettings().voiceName || '';

let rbAudio = null;
function rbAudioReady() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  rbAudio ??= new Ctx();
  if (rbAudio.state === 'suspended') rbAudio.resume();
  return rbAudio;
}
// Browser erlauben Ton erst nach einem Klick oder Antippen
document.addEventListener('pointerdown', () => { if (rotorSoundOn() || rotorMusicOn()) rbAudioReady(); }, {passive: true});
// Ein Ton: [Frequenz Hz, Start s, Dauer s, Gleiten zu Hz]
const RB_SOUNDS = {
  say: [[660, 0, .09], [990, .1, .12]],
  warn: [[330, 0, .2], [330, .3, .2]],
  buy: [[523, 0, .12], [659, .12, .12], [784, .24, .12], [1047, .36, .26]],   // Verwandlung zurück, Super-Rotor
  wake: [[392, 0, .35, 784], [988, .4, .14]],
  snore: [[95, 0, 1.1, 62]],
  step: [[262, 0, .1]],
};

function rbSound(name, volume = .07) {
  if (rotorMuted() || !rotorSoundOn() || !rotorOn() || document.hidden) return;
  const ctx = rbAudioReady();
  if (!ctx) return;
  // war der Ton eingeschlafen (nach einer Pause), erst aufwecken und dann spielen, statt den Ton zu verschlucken
  if (ctx.state !== 'running') { if (!rbSound.waking) { rbSound.waking = true; ctx.resume().then(() => { rbSound.waking = false; if (ctx.state === 'running') rbSound(name, volume); }).catch(() => { rbSound.waking = false; }); } return; }
  (RB_SOUNDS[name] || name).forEach(([freq, start, long, to]) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + start;
    osc.type = name === 'snore' ? 'sawtooth' : name === 'warn' ? 'square' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + long);
    gain.gain.setValueAtTime(.0001, t);
    gain.gain.exponentialRampToValueAtTime(name === 'snore' ? volume * .3 : name === 'warn' ? volume * .5 : volume, t + Math.min(.04, long / 3));
    gain.gain.exponentialRampToValueAtTime(.0001, t + long);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + long + .05);
  });
}

/* Musik: selbst komponierte Schleifen aus Melodie, Bass und Takt, im Browser erzeugt */
const rbHz = n => 440 * 2 ** ((n - 69) / 12);   // MIDI-Nummer in Hertz, 0 = Pause
const RB_SONGS = {
  dance: {beat: .25, volume: .055, drums: true,
    melody: [72, 0, 76, 79, 0, 76, 79, 81, 79, 0, 76, 72, 74, 76, 74, 0, 69, 0, 72, 76, 0, 74, 72, 69, 71, 74, 79, 77, 76, 0, 72, 0],
    bass: [48, 48, 55, 48, 45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 50, 43]},
  sport: {beat: .22, volume: .05, drums: true,
    melody: [67, 67, 74, 0, 71, 74, 79, 0, 76, 76, 72, 0, 74, 71, 67, 0, 69, 72, 76, 72, 74, 78, 81, 78, 79, 0, 74, 0, 79, 0, 0, 0],
    bass: [43, 55, 43, 55, 48, 60, 48, 60, 45, 57, 50, 62, 43, 55, 50, 55]},
  sleep: {beat: .55, volume: .035, drums: false,
    melody: [76, 0, 72, 74, 72, 0, 69, 0, 71, 74, 72, 0, 67, 0, 0, 0],
    bass: [48, 52, 45, 48, 43, 47, 48, 48]},
};
let rbSong = null;

function rbMusicStop() {
  if (!rbSong) return;
  const {gain, ctx, timer} = rbSong;
  clearTimeout(timer);
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setValueAtTime(gain.gain.value || .5, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(.0001, ctx.currentTime + .25);
  setTimeout(() => gain.disconnect(), 400);
  if (rbSong.tune) rbParty = false;
  rbSong = null;
}
// Party: das eingebaute Lied 30 Sekunden lang, Rotor tanzt dazu (aus dem Chat: „Spiel Musik“)
function rbTuneParty() {
  rbAudioReady();
  rbMusicStop();
  setTimeout(() => {
    rbMusic('dance', 30, true);
    if (!rbSong) return;
    rbSong.tune = true;
    rbParty = true;
    rbMotion.walk = rbMotion.action = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = 0; rbMotion.next = performance.now();
    hideSay();
  }, 120);
}

function rbMusic(name, seconds, wanted = false) {
  if (!wanted && (rotorMuted() || rbParty || rbSong?.paused || !rotorMusicOn() || !rotorOn() || document.hidden)) return;
  const ctx = rbAudioReady();
  if (!ctx) return;
  if (ctx.state !== 'running') { ctx.resume().then(() => { if (ctx.state === 'running') rbMusic(name, seconds, wanted); }).catch(() => {}); return; }
  rbMusicStop();
  const song = RB_SONGS[name], master = ctx.createGain(), start = ctx.currentTime + .08, steps = Math.floor(seconds / song.beat);
  master.gain.setValueAtTime(1, start);
  master.gain.setValueAtTime(1, start + Math.max(0, seconds - 1));
  master.gain.linearRampToValueAtTime(.0001, start + seconds);   // zum Schluss leise ausklingen
  master.connect(ctx.destination);
  const note = (type, freq, at, long, volume, to) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + Math.min(.02, long / 4));
    g.gain.exponentialRampToValueAtTime(.0001, at + long);
    osc.connect(g).connect(master);
    osc.start(at); osc.stop(at + long + .05);
  };
  for (let i = 0; i < steps; i++) {
    const at = start + i * song.beat, m = song.melody[i % song.melody.length];
    if (m) note('triangle', rbHz(m), at, song.beat * (name === 'sleep' ? 1.6 : .9), song.volume);
    if (i % 2 === 0) note('sine', rbHz(song.bass[(i / 2) % song.bass.length]), at, song.beat * (name === 'sleep' ? 2.4 : 1.5), song.volume * 1.2);
    if (song.drums) {
      if (i % 4 === 0) note('sine', 150, at, .14, song.volume * 1.8, 48);                    // Bassschlag
      if (i % 4 === 2) note('square', 210, at, .07, song.volume * .45, 140);                 // Klatscher
      if (i % 2 === 1) note('square', 6200, at, .025, song.volume * .12);                    // Becken
    }
  }
  rbSong = {name, ctx, gain: master, until: Date.now() + seconds * 1000, timer: setTimeout(() => { if (rbSong?.tune) rbParty = false; rbSong = null; }, seconds * 1000 + 300)};
}
// Welche Musik passt zur Bewegung? Beim Sport läuft ein Lied über alle Übungen hinweg
const RB_SPORT = ['pushups', 'stretch', 'sidebend', 'squats', 'jacks'];
function rbMusicFor(name) {
  if (name === 'dance') return rbMusic('dance', RB_ACTIONS.dance / 1000 + .6);
  if (name === 'nap') return rbMusic('sleep', 12);
  const gym = rbMotion.queue.map(x => x.act);
  if (!RB_SPORT.includes(name) || (rbSong?.name === 'sport' && rbSong.until - Date.now() > 1500)) return;
  let seconds = RB_ACTIONS[name] / 1000;
  for (const act of gym) {
    if (!RB_SPORT.includes(act)) break;
    seconds += RB_ACTIONS[act] / 1000 + (rbMotion.quick ? .6 : 3);
  }
  rbMusic('sport', seconds + .6);
}


// Nur Stimmen, die auf dem Gerät selbst laufen: Netz-Stimmen würden den Text (mit Beträgen) ins Internet schicken
const rbCanSpeak = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
// Rotor spricht männlich. Erkennen lässt sich das nur am Namen: Windows, ältere und neue iPhone-Stimmen. Die bevorzugten stehen vorn
const RB_MALE_ORDER = [/\bstefan\b/i, /\b(conrad|florian|killian|bernd|christoph|klaus|ralf|jonas|kasper)\b/i, /\b(martin|markus|yannick|viktor|hans)\b/i,
  /\b(eddy|reed|rocko)\b/i, /\b(grandpa|opa)\b/i, /\bmale\b|männlich/i];
const RB_FEMALE = /\b(anna|helena|petra|katja|hedda|marlene|vicki|amala|louisa|seraphina|elke|gisela|leni|maja|tanja|flo|sandy|shelley|grandma|oma|female)\b|weiblich/i;
const rbIsMale = voice => RB_MALE_ORDER.some(x => x.test(voice?.name || ''));
const rbIsFemale = voice => !rbIsMale(voice) && RB_FEMALE.test(voice?.name || '');
// je kleiner, desto lieber: männlich, dann unbekannt, Frauenstimmen zuletzt
const rbVoiceRank = voice => { const male = RB_MALE_ORDER.findIndex(x => x.test(voice.name)); return male >= 0 ? male : rbIsFemale(voice) ? 100 : 50; };
const rbVoices = () => rbCanSpeak() ? speechSynthesis.getVoices().filter(v => v.localService && /^de([-_]|$)/i.test(v.lang)) : [];
const rbVoice = () => {
  const list = rbVoices();
  return list.find(v => v.name === rbPickedName()) || [...list].sort((x, y) => rbVoiceRank(x) - rbVoiceRank(y))[0] || null;
};
// selbst gewählt: unverändert. Sonst bekommt eine Stimme, die nicht sicher männlich ist, eine tiefere Tonlage
const rbAutoPitch = voice => voice.name === rbPickedName() || rbIsMale(voice) ? 1 : rbIsFemale(voice) ? .55 : .75;
// Tonhöhe und Tempo aus den Einstellungen (leer = automatisch)
const RB_VOICE_PITCHES = [['', 'Automatisch'], ['0.5', 'Sehr tief'], ['0.75', 'Tief'], ['1', 'Normal'], ['1.3', 'Hoch'], ['1.7', 'Roboter (sehr hoch)']];
const RB_VOICE_RATES = [['0.75', 'Langsam'], ['0.9', 'Etwas langsam'], ['1', 'Normal'], ['1.15', 'Etwas schnell'], ['1.35', 'Schnell']];
const rbPitch = voice => { const p = parseFloat(rotorSettings().voicePitch); return p > 0 ? p : rbAutoPitch(voice); };
const rbRate = () => 1.02 * (parseFloat(rotorSettings().voiceRate) || 1);
const rbVoiceTitle = v => v.name.replace(/^Microsoft /, '').replace(/ - German.*$/, '').replace(/ \((German|Deutsch).*\)$/, '');
function rbVoiceHint() {
  const list = rbVoices(), now = rbVoice();
  if (!list.length) return 'Auf diesem Gerät meldet der Browser keine deutsche Stimme, die ohne Internet vorliest.';
  if (rbPickedName() || list.some(rbIsMale)) return `Er spricht mit „${rbVoiceTitle(now)}“. Die Wahl gilt nur für dieses Gerät, Handy und PC stellst du einzeln ein. Nach dem Öffnen der Seite spricht er erst, wenn du einmal irgendwo getippt hast.`;
  return 'Hier finde ich keine sicher männliche Stimme. Probier die Stimmen in der Liste durch. Am iPhone kannst du weitere laden: Einstellungen → Bedienungshilfen → Gesprochene Inhalte (oder „Vorlesen & Sprechen“) → Stimmen → Deutsch, danach die Seite neu laden. Nicht jede geladene Stimme gibt Safari an Webseiten weiter.';
}
function drawVoicePick() {
  const pick = document.getElementById('rotorVoicePick');
  if (!pick) return;
  const list = rbVoices();
  pick.innerHTML = '<option value="">Automatisch (männlich bevorzugt)</option>' + [...list].sort((x, y) => rbVoiceRank(x) - rbVoiceRank(y))
    .map(v => `<option value="${esc(v.name)}">${esc(rbVoiceTitle(v))}${rbIsMale(v) ? ' · männlich' : rbIsFemale(v) ? ' · weiblich' : ''}</option>`).join('');
  pick.value = list.some(v => v.name === rbPickedName()) ? rbPickedName() : '';
  document.getElementById('rotorVoiceHint').textContent = rbVoiceHint();
}
// „Probe“: spricht sofort, auch wenn „Stimme“ noch aus ist
function rbTryVoice() {
  const voice = rbVoice();
  if (!voice) return;
  rbSpeechOpen = true; rbMissed = null;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance('Hallo, ich bin Rotor!');
  u.voice = voice; u.lang = voice.lang; u.rate = rbRate(); u.pitch = rbPitch(voice);
  speechSynthesis.speak(u);
}
if (window.speechSynthesis?.addEventListener) speechSynthesis.addEventListener('voiceschanged', drawVoicePick);   // die Liste kommt oft erst nachträglich
if (rbCanSpeak()) speechSynthesis.getVoices();   // Stimmenliste früh anfordern
const RB_ABBREVIATIONS = [[/\bz\.\s?B\./g, 'zum Beispiel'], [/\bu\.\s?a\./g, 'unter anderem'], [/\bd\.\s?h\./g, 'das heißt'], [/\bv\.\s?Chr\./g, 'vor Christus'], [/\bn\.\s?Chr\./g, 'nach Christus'],
  [/\bca\./g, 'circa'], [/\bbzw\./g, 'beziehungsweise'], [/\bbspw\./g, 'beispielsweise'], [/\busw\./g, 'und so weiter'], [/\bvgl\./g, 'vergleiche'], [/\bsog\./g, 'sogenannte'], [/\bNr\./g, 'Nummer'],
  [/\bMio\.?(?![a-zäöü])/g, 'Millionen'], [/\bMrd\.?(?![a-zäöü])/g, 'Milliarden'], [/\bStd\b\.?/g, 'Stunden'], [/\bMin\b\.?/g, 'Minuten'], [/\bSek\b\.?/g, 'Sekunden'],
  [/km\/h/g, 'Kilometer pro Stunde'], [/(\d)\s?m³\/s/g, '$1 Kubikmeter pro Sekunde'], [/(\d)\s?m\/s/g, '$1 Meter pro Sekunde'], [/km³/g, 'Kubikkilometer'], [/(\d)\s?km\b/g, '$1 Kilometer'], [/(\d)\s?cm\b/g, '$1 Zentimeter'],
  [/(\d)\s?mm\b/g, '$1 Millimeter'], [/(\d)\s?m(?![A-Za-zÄÖÜäöüß²³\/])/g, '$1 Meter'], [/(\d)\s?kg\b/g, '$1 Kilogramm'], [/\s?°C/g, ' Grad Celsius'], [/(\d)\s?kHz\b/g, '$1 Kilohertz'], [/(\d)\s?Hz\b/g, '$1 Hertz'], [/(\d)°(?!C)/g, '$1 Grad'], [/\bEUR\b/g, 'Euro'], [/\bISS\b/g, 'Raumstation']];
const rbSpokenWords = text => RB_ABBREVIATIONS.reduce((out, [short, long]) => out.replace(short, long), text);
// Geldbeträge: „10,60 €“ liest er als „10 Euro und 60 Cent“ (sonst sagt die Stimme „10 60 Euro“). Auch 1.234,50 €, EUR, Dollar, „€ 10,60“ und Spannen „10,60–12,50 €“
const RB_SUM = String.raw`(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,(?:\d+|[-–—]+)|\.\d{1,2})?(?![.,]?\d)`, RB_COIN = String.raw`(?:€|\$|(?:EUR|USD|Euros?|Dollars?)(?![A-Za-zÄÖÜäöüß]))`;
const RB_SUM_RANGE = new RegExp(`(${RB_SUM})\\s?(?:[-−–]|bis)\\s?(${RB_SUM})\\s?(${RB_COIN})`, 'g'), RB_SUM_AFTER = new RegExp(`(${RB_SUM})\\s?(${RB_COIN})`, 'g');
const RB_SUM_BEFORE = new RegExp(`(€|\\$|\\bEUR|\\bUSD)\\s?(${RB_SUM})(?!\\s?(?:Mio|Mrd|Tsd|Million|Milliarde|Tausend))`, 'g');
function rbSumWords(sum, coin) {
  const unit = /^(\$|USD|Doll)/.test(coin) ? 'Dollar' : 'Euro';
  const [, whole, comma, point] = sum.match(/^(\d+(?:\.\d{3})*)(?:,(.+)|\.(\d{1,2}))?$/), digits = (comma ?? point ?? '').replace(/\D/g, '');
  if (!/[1-9]/.test(digits)) return `${whole} ${unit}`;   // 10,00 € → 10 Euro
  const full = digits.padEnd(2, '0'), part = full.slice(2).replace(/0+$/, '');   // 10,6 € → 60 Cent; kleine Krypto-Kurse: 0,1234 € → 12,34 Cent
  const cents = `${+full.slice(0, 2)}${part ? ',' + part : ''} Cent`, big = whole.replace(/\./g, '');
  return +big ? `${big} ${unit} und ${cents}` : cents;
}
const rbSpokenMoney = text => text.replace(RB_SUM_RANGE, (_, from, to, coin) => `${rbSumWords(from, coin)} bis ${rbSumWords(to, coin)}`)
  .replace(RB_SUM_AFTER, (_, sum, coin) => rbSumWords(sum, coin)).replace(RB_SUM_BEFORE, (_, coin, sum) => rbSumWords(sum, coin));
// Prozent: „2,5 %“ liest er als „2 Komma 5 Prozent“, die Stellen nach dem Komma einzeln (2,25 % → 2 Komma 2 5)
const RB_PERCENT = String.raw`\s?(?:%|Prozent)`, RB_PERCENT_RANGE = new RegExp(`(${RB_SUM})(${RB_PERCENT})?\\s?[-−–]\\s?(?=${RB_SUM}${RB_PERCENT})`, 'g'), RB_PERCENT_SUM = new RegExp(`(${RB_SUM})(?=${RB_PERCENT}| bis ${RB_SUM}${RB_PERCENT})`, 'g');
const rbSpokenPercent = text => text.replace(RB_PERCENT_RANGE, '$1$2 bis ').replace(RB_PERCENT_SUM, sum => sum.replace(/[,.](\d+)$/, (all, digits) => all[0] === '.' && digits.length > 2 ? all : ` Komma ${[...digits].join(' ')}`));
const rbSpoken = text => rbSpokenWords(rbSpokenPercent(rbSpokenMoney(text))).replace(/[−–]\s?(?=\d)/g, 'minus ').replace(/\+\s?(?=\d)/g, 'plus ').replace(/\s?€/g, ' Euro').replace(/\s?\$/g, ' Dollar').replace(/\s?%/g, ' Prozent')
  .replace(/-EUR\b/g, '').replace(/ · /g, '. ').replace(/\bStd\b/g, 'Stunden')
  .replace(RB_ICONS, ' ').replace(/[ \t]{2,}/g, ' ').trim();
// Icons und Emojis liest er nicht vor (sonst sagt die Stimme „lachendes Gesicht“ o. ä.)
const RB_ICONS = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}\u{2190}-\u{21FF}\u{25A0}-\u{25FF}\u{2700}-\u{27BF}]/gu;
const rbHush = () => { rbVoiceNow = null; if (rbCanSpeak()) speechSynthesis.cancel(); };
// Spricht die Stimme gerade? Solange bleibt die Blase stehen und er macht nichts anderes.
// Meldet der Browser das Ende einmal nicht, gilt sie als fertig, sobald er nichts mehr vorliest
let rbVoiceNow = null;
function rbTalking() {
  if (!rbVoiceNow) return false;
  const age = Date.now() - rbVoiceNow.since;
  if (age > 90000 || (age > 2000 && !speechSynthesis.speaking && !speechSynthesis.pending)) rbVoiceNow = null;
  return !!rbVoiceNow;
}
/* Freischalten: iPhone und Browser lassen eine Seite erst sprechen, wenn das erste Vorlesen direkt durch ein Antippen ausgelöst wird.
   Rotors Meldungen kommen aber von selbst. Darum schaltet das erste Antippen irgendwo die Stimme frei und holt den letzten Satz nach */
const RB_CATCH_UP_MS = 120000;
let rbSpeechOpen = false, rbMissed = null;
function rbUnlockSpeech() {
  if (rbSpeechOpen || !rbCanSpeak() || !rotorVoiceOn() || !rotorOn()) return;
  rbSpeechOpen = true;
  speechSynthesis.resume?.();
  const missed = rbMissed;
  rbMissed = null;
  const showing = missed?.bubble && !$('robotSay').hidden;
  if (missed && Date.now() - missed.at < RB_CATCH_UP_MS && rbSpeak(missed.text, showing)) {
    if (showing) {   // die Blase bleibt, solange er jetzt vorliest
      lastSaid = Date.now(); sayLasts = Math.min(30000, 3000 + missed.text.length * 95);
      clearTimeout(sayTimer); sayTimer = setTimeout(expireSay, sayLasts);
    }
    return;
  }
  const silent = new SpeechSynthesisUtterance(' ');   // unhörbar, genügt zum Freischalten
  silent.volume = 0;
  speechSynthesis.speak(silent);
}
// beim Loslassen: den Anfang einer Berührung zählt das iPhone nicht als Antippen
['touchend', 'pointerup', 'click', 'keydown'].forEach(type => window.addEventListener(type, rbUnlockSpeech, {capture: true, passive: true}));
// nach einer Pause im Hintergrund kann das iPhone die Stimme wieder sperren: beim nächsten Antippen neu freischalten
document.addEventListener('visibilitychange', () => { if (document.hidden && matchMedia('(pointer: coarse)').matches) rbSpeechOpen = false; });
let rbUtterance = null;
function rbSpeak(text, bubble = false) {
  if (rotorMuted()) return false;
  if (rotorVoiceOn() && rotorOn() && !rbSpeechOpen) { rbMissed = {text, bubble, at: Date.now()}; return false; }   // noch gesperrt: beim ersten Antippen
  const voice = rotorVoiceOn() && rotorOn() && !document.hidden ? rbVoice() : null;
  if (!voice) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(rbSpoken(text));
  u.voice = voice; u.lang = voice.lang; u.rate = rbRate(); u.pitch = rbPitch(voice);
  // die Blase bleibt, bis er fertig gesprochen hat
  u.onend = u.onerror = () => {
    if (u !== rbUtterance) return;
    rbVoiceNow = null;
    if (!bubble) return;
    clearTimeout(sayTimer); sayTimer = setTimeout(hideSay, 1200); sayLasts = Date.now() - lastSaid + 1200;
  };
  rbUtterance = u;
  rbVoiceNow = {since: Date.now(), bubble};
  speechSynthesis.speak(u);
  return true;
}

// „Ton testen“: drei Pieptöne, auch wenn „Töne“ aus ist
function rbTestSound() {
  const ctx = rbAudioReady();
  if (!ctx) return;
  [880, 1175, 1568].forEach((freq, i) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + .05 + i * .28;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(.25, t + .03); gain.gain.exponentialRampToValueAtTime(.0001, t + .25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + .27);
  });
}
