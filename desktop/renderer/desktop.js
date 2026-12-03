/* G04 Rotor auf dem Desktop: Begrüßung, Erinnerungen, Abschied, Klicks nur auf Rotor und Blase */
RB_HELLO[0] = 'Hallo! Ich bin Rotor. Einmal antippen: ein Spruch. Doppelklick: rede mit mir! Rechtsklick auf mich: Schnellmenü.';
RB_HELLO[1] = 'Da bin ich wieder! Einmal antippen: ein Spruch. Doppelklick: rede mit mir!';
const DESK_BYE = ['Tschüss, bis später!', 'Ich mach kurz Pause. Bis gleich!', 'Ich geh dann mal. Bis bald!'];
const DESK_HI = ['Da bin ich wieder!', 'Hallo! Hab ich was verpasst?', 'Huhu, ich bin zurück!', 'Wieder da. Hast du mich vermisst?'];
const deskPick = list => list[Math.floor(Math.random() * list.length)];

// Klicks gehen durch das Fenster hindurch, außer auf Rotor und seine Blase
let deskOver = false;
// Solange das Schnellmenü offen ist, nimmt das ganze Fenster Klicks an (unter Windows kam sonst nach dem Wechsel
// über durchsichtige Stellen kein Klick mehr an). Ein Klick neben das Menü schließt es.
function deskHover(x, y) {
  if (quickOpen()) { if (!deskOver) { deskOver = true; window.desk.setIgnore(false); } return; }
  const el = x === null ? null : document.elementFromPoint(x, y);
  const over = !!el && !!el.closest('#robot, #robotSay');
  if (over !== deskOver) { deskOver = over; window.desk.setIgnore(!over); }
}
document.addEventListener('mousemove', e => deskHover(e.clientX, e.clientY));
// Die App meldet die Mausposition auch selbst (unter Windows kamen nach einer Pause manchmal keine Mausbewegungen mehr an)
window.desk.on('cursor', c => { if (c) deskHover(c.x, c.y); else if (!quickOpen() && deskOver) { deskOver = false; window.desk.setIgnore(true); } });
// Nach dem Wiedererscheinen: Klicks gehen erst einmal durch, bis die Maus wieder auf Rotor ist
window.desk.on('mouse:reset', () => { deskOver = false; if (quickOpen()) { deskOver = true; window.desk.setIgnore(false); } });
document.addEventListener('mouseleave', () => { if (quickOpen()) return; if (deskOver) { deskOver = false; window.desk.setIgnore(true); } });

// Rechtsklick auf Rotor oder seine Blase: Schnellmenü wie im G04TradingBot (rotor-quick.js). Änderungen speichert die App
document.addEventListener('contextmenu', e => e.preventDefault());
let deskSavedAt = 0;
const DESK_CORNERS = [['auto', 'Automatisch'], ['free', 'Wo Platz ist'], ['corners', 'Ecken'], ['br', 'Unten rechts'], ['bl', 'Unten links'], ['tr', 'Oben rechts'], ['tl', 'Oben links']];
window.rbQuickHost = {
  save: patch => { deskSavedAt = Date.now(); window.desk.save(patch); },
  settings: () => window.desk.openSettings(),
  away: () => window.desk.test('away'),
  rows: () => quickPick('quickCorner', '📍 Platz', DESK_CORNERS, window.desk.settings().corner)
    + (!window.desk.brainNext || !window.desk.settings().brain ? '' : '<button type="button" class="quick-row" data-quick="think" title="Rotor schaut sich um und sagt, was ihm einfällt (KI-Gehirn)"><span>🧠 Denk mal nach</span><em>Gehirn</em></button>')
    + (!window.desk.translate ? '' : '<button type="button" class="quick-row" data-quick="chat" title="Chat mit Rotor (Fenster mit der Web-App)"><span>💬 Chat</span><em>schreiben</em></button>'
    + '<button type="button" class="quick-row" data-quick="talk" title="Mit Rotor sprechen (Mikrofon, Windows-Spracherkennung)"><span>🎤 Sprechen</span><em>Mikrofon</em></button>')
    + (window.desk.settings().translate === false || !window.desk.translate ? '' : '<button type="button" class="quick-row" data-quick="translate" title="Kopierten Text (Strg+C) übersetzen"><span>🌍 Übersetzen</span><em>Kopiertes</em></button>'),
  click: key => { if (!['translate', 'chat', 'talk', 'think'].includes(key)) return false; showQuickMenu(false); if (key === 'talk' && window.desk.hear) deskTalk(); else window.desk.test(key); return false; },
  change: (id, value) => { if (id === 'quickCorner') { showQuickMenu(false); window.rbQuickHost.save({corner: value}); } },
  opened: open => { deskOver = open; window.desk.setIgnore(!open); },
};

// Nachrichten aus der App (Hauptprozess)
window.desk.on('appear', () => { deskShown = true; document.documentElement.classList.remove('away'); setTimeout(() => say(deskPick(DESK_HI)), 700); });
window.desk.on('leave', () => { say(deskPick(DESK_BYE)); deskShown = false;   /* Pause: ab dem Tschüss sagt er nichts mehr */ setTimeout(() => { document.documentElement.classList.add('away'); deskHush(); }, 2500); });
window.desk.on('say', text => { document.documentElement.classList.remove('away'); deskShown = true; say(text); });   // z. B. eine Übersetzung
window.desk.on('remind', text => {
  document.documentElement.classList.remove('away'); deskShown = true;
  rbAudioReady(); rbSound('wake');
  setTimeout(() => say('⏰ ' + text), 400);
});
window.desk.on('move', () => {   // Bewegungs-Erinnerung: Rotor macht Sport vor
  document.documentElement.classList.remove('away'); deskShown = true;
  say('Zeit für Bewegung! Mach mit: ein bisschen Gymnastik.');
  rbMotion.queue = RB_GYM.map(act => ({act})); rbMotion.program = true; rbMotion.next = performance.now() + 1500;
});
window.desk.on('corner', c => deskCorner(c));
// Hat Rotor Pause oder ist er nicht auf dem Bildschirm, sagt er nichts: keine Blase, keine Stimme, keine Töne, keine Musik
let deskShown = window.desk.settings().shown === true;   // nach einem Neuladen gleich richtig (unsichtbar: still)
const deskQuiet = () => !deskShown || document.documentElement.classList.contains('away');
for (const name of ['say', 'rbSound', 'rbSpeak', 'rbMusic', 'rbTuneParty']) {
  const real = window[name];
  if (typeof real === 'function') window[name] = (...args) => deskQuiet() ? undefined : real(...args);
}
// letzte Sicherung: in der Pause (unsichtbar, nach dem Tschüss) spricht er gar nichts, egal woher es kommt
if (window.speechSynthesis) { const speakReal = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { if (deskQuiet() && !deskTalking) return; speakReal(u); }; }
const deskHush = () => { hideSay(); showQuickMenu(false); try { rbHush(); rbMusicStop(); } catch { /* egal */ } };
window.desk.on('shown', shown => { deskShown = !!shown; if (!shown) { deskHush(); if (quickOpen()) showQuickMenu(false); } });
window.desk.on('morph', kind => { deskShown = true; document.documentElement.classList.remove('away'); if (kind === 'mega') rbMegaShow('flex'); else if (kind === 'sms') rbSmsShow('run'); else rbSuperShow('fly'); });
window.desk.on('party', () => rbTuneParty());
// Gehirn: Gedanken, die Rotor von selbst hatte (oder „Denk mal nach!“)
function deskThought(t) {
  if (!t?.text) return;
  // nur wenn du ihn gefragt hast, kommt er dafür aus der Pause; eigene Gedanken (die bei Ollama etwas dauern) behält er in der Pause für sich
  if (t.force) { document.documentElement.classList.remove('away'); deskShown = true; }
  if (deskQuiet() || quickOpen()) return;
  // macht er gerade Pause (schläft), redet er nicht von selbst; nur wenn du ihn fragst (Gespräch, „Denk mal nach“), wacht er auf
  if (robotSleeping()) return t.force ? robotWake(t.text) : undefined;
  say(t.text);
  if (t.act === 'party') setTimeout(() => rbTuneParty(), 1200);
  else if (t.act === 'gym') { rbMotion.queue = RB_GYM.map(act => ({act})); rbMotion.program = true; rbMotion.next = performance.now() + 1500; }
  else if (t.act === 'happy') { $('robot').classList.add('happy'); setTimeout(() => $('robot').classList.remove('happy'), 8000); }
  else if (t.act === 'mega' && typeof rbMegaShow === 'function') rbMegaShow('flex');
  else if (t.act === 'super' && typeof rbSuperShow === 'function') rbSuperShow('fly');
}
window.desk.on('thought', t => { if (!deskTalking) deskThought(t); });   // während eines Gesprächs keine Zwischenrufe

/* ---------- Mit Rotor reden: Doppelklick (oder Rechtsklick → 🎤 Sprechen). Kein Fenster: er hört zu und antwortet in der Blase und mit Stimme.
   Er hört weiter zu, bis dreimal hintereinander niemand etwas sagt, man „Stopp“ sagt oder nochmal doppelklickt. ---------- */
let deskTalking = false;
// nur Blase, nicht vorlesen (sonst hört das Mikrofon ihn selbst und „Ich höre zu“ wird gesprochen)
const deskShow = text => { const speak = window.rbSpeak; window.rbSpeak = () => false; try { say(text); } finally { window.rbSpeak = speak; } };
const deskWaitVoice = async () => { for (let i = 0; i < 150 && typeof rbTalking === 'function' && rbTalking(); i++) await new Promise(r => setTimeout(r, 200)); };
// Whisper: selbst aufnehmen, bis nach dem Sprechen gut eine Sekunde Ruhe ist (höchstens 20 Sekunden)
async function deskRecord() {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}}); }
  catch (err) { return {error: /NotFound|DevicesNotFound/.test(err?.name) ? 'Ich finde kein Mikrofon. Ist eins angeschlossen?' : 'Ich darf das Mikrofon nicht benutzen. Windows-Einstellungen → Datenschutz → Mikrofon → „Desktop-Apps den Zugriff erlauben“.'}; }
  const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
  an.fftSize = 1024; src.connect(an);
  const data = new Float32Array(an.fftSize), type = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  const rec = new MediaRecorder(stream, {mimeType: type}), parts = [];
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const done = new Promise(r => { rec.onstop = r; });
  rec.start(250);
  const t0 = Date.now(); let floor = 0, n = 0, spoke = false, loudAt = 0;
  while (deskTalking) {
    await new Promise(r => setTimeout(r, 80));
    an.getFloatTimeDomainData(data);
    const rms = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length), now = Date.now();
    if (now - t0 < 400) { floor = (floor * n + rms) / ++n; continue; }   // Grundrauschen messen
    if (rms > Math.max(.012, floor * 3)) { if (!spoke) $('robot').classList.add('hearing'); spoke = true; loudAt = now; }
    if ((spoke && now - loudAt > 1300) || (!spoke && now - t0 > 8000) || now - t0 > 20000) break;
  }
  rec.stop(); await done;
  stream.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {});
  $('robot').classList.remove('hearing');
  if (!spoke || !deskTalking) return {text: ''};
  return window.desk.whisper(await new Blob(parts, {type}).arrayBuffer(), type);
}
let deskOldHint = false;
// Befehle im Gespräch: auch wenn die Erkennung sich leicht verhört („Schlachten“ statt „schlafen“), werden sie erkannt.
// Gilt nur für kurze Sätze (bis 4 Wörter); geprüft werden alle Vorschläge der Erkennung
const DESK_CMDS = [
  ['stop', ['stopp', 'stop', 'ende', 'tschüss', 'das wars', 'das war es', 'hör auf', 'aufhören']],
  ['sleep', ['schlafen', 'geh schlafen', 'schlaf', 'schlaf ein', 'gute nacht', 'nickerchen', 'leg dich hin', 'pennen']],
  ['wake', ['wach auf', 'aufwachen', 'aufstehen']],
  ['party', ['tanzen', 'tanz mal', 'tanz doch', 'party', 'musik', 'lass uns tanzen']],
  ['gym', ['sport', 'mach sport', 'turnen', 'gymnastik', 'fitness']],
  ['mega', ['mega rotor', 'mega', 'werde mega rotor']], ['super', ['super rotor', 'werde super rotor']], ['sms', ['sms rotor', 'werde sms rotor']],
  ['away', ['mach pause', 'pause', 'geh weg', 'verschwinde']],
  ['joke', ['erzähl einen witz', 'witz', 'einen witz']],
  ['think', ['denk mal nach', 'denk nach']],
];
const deskNorm = t => String(t).toLowerCase().replace(/[^a-z0-9äöüß ]+/g, ' ').replace(/\b(rotor|bitte|doch|jetzt|hey|hallo)\b/g, '').replace(/\s+/g, ' ').trim();
function deskDist(a, b) {   // Levenshtein
  const d = Array.from({length: a.length + 1}, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function deskCommand(alts) {
  let best = null;
  for (const raw of alts) {
    const t = deskNorm(raw);
    if (!t || t.split(' ').length > 4) continue;
    for (const [cmd, words] of DESK_CMDS) for (const w of words) {
      const dist = deskDist(t, w), L = Math.max(t.length, w.length), ok = dist === 0 || dist <= (L <= 5 ? 1 : Math.round(L * .38));   // kurze Wörter: höchstens ein Buchstabe anders
      if (ok && (!best || dist < best.dist)) best = {cmd, dist};
    }
  }
  if (best) return best.cmd;
  // „Ich will schlafen“, „Lass uns tanzen“: ein langes Befehlswort im kurzen Satz reicht
  for (const raw of alts) {
    const ws = deskNorm(raw).split(' ');
    if (ws.length > 4) continue;
    for (const [cmd, words] of DESK_CMDS) for (const w of words) if (w.length >= 6 && !w.includes(' ') && ws.some(x => x.length >= 6 && deskDist(x, w) <= 2)) return cmd;
  }
  return null;
}
// Befehl ausführen; true = Gespräch beenden
async function deskDo(cmd) {
  if (cmd === 'stop') { say('Okay, bis später!'); return true; }
  if (cmd === 'sleep') { say('Gute Nacht! Ich mach ein Nickerchen. Antippen weckt mich.'); await deskWaitVoice(); rbMotion.queue = []; robotNap(performance.now()); return true; }
  if (cmd === 'wake') { if (robotSleeping()) robotWake('Huaah! Ich bin wach.'); else say('Ich bin doch wach!'); return false; }
  if (cmd === 'party') { say('Party! Los geht es!'); setTimeout(() => rbTuneParty(), 1200); return true; }
  if (cmd === 'gym') { say('Sport! Mach mit!'); rbMotion.queue = RB_GYM.map(act => ({act})); rbMotion.program = true; rbMotion.next = performance.now() + 1500; return true; }
  if (cmd === 'mega') { rbMegaShow('flex'); return true; }
  if (cmd === 'super') { rbSuperShow('fly'); return true; }
  if (cmd === 'sms') { rbSmsShow('run'); return true; }
  if (cmd === 'away') { say('Okay, ich mach Pause. Bis später!'); setTimeout(() => window.desk.test('away'), 2500); return true; }
  if (cmd === 'joke') { say(nextSaying('jokes') || 'Mir fällt gerade keiner ein.'); return false; }
  if (cmd === 'think') { window.desk.test('think'); return false; }
  return false;
}
async function deskTalk() {
  if (!window.desk.hear) return say('🎤 Reden per Doppeltipp geht bisher am PC und in der Web-App, auf dem Handy kommt es noch.');
  if (deskTalking) { deskTalking = false; return say('🎤 Okay, ich höre nicht mehr zu.'); }
  deskTalking = true; deskShown = true; document.documentElement.classList.remove('away');
  $('chatWin').style.display = 'none'; $('chatWin').hidden = false;   // gilt als „im Gespräch“: er bleibt stehen und plaudert nicht dazwischen
  if (robotSleeping()) { robotWake('Huaah! Ich bin wach. Erzähl!'); await new Promise(r => setTimeout(r, 6000)); }
  window.rbHeardAsk = true; rbSpeechOpen = true;   // im Gespräch liest er seine Antworten vor (auch wenn „Stimme“ sonst aus ist)
  let quiet = 0, deskSaidAnswer = false;
  while (deskTalking) {
    await deskWaitVoice();
    if (!deskTalking) break;
    if ($('robotSay').hidden || !quiet && !deskSaidAnswer) deskShow('🎤 Ich höre zu …' + (!quiet && !deskSaidAnswer && rotorMuted() ? ' (Mein Ton ist aus, ich antworte nur in der Blase. Rechtsklick → Ton an, dann rede ich laut.)' : ''));   // steht noch seine Antwort da, bleibt sie (das Leuchten zeigt: er hört zu)
    $('robot').classList.add('listening');
    const whisper = window.desk.settings().hearWith === 'whisper' && window.desk.whisper;
    const r = await (whisper ? deskRecord() : window.desk.hear()).catch(err => ({error: err.message}));
    // die alte Windows-Erkennung versteht oft Unsinn: einmal sagen, wie es besser geht
    if (r?.mode === 'classic' && !deskOldHint) { deskOldHint = true; deskShow('🎤 Tipp: Ich benutze gerade die alte Windows-Spracherkennung, die oft falsch versteht. Besser: Windows-Einstellungen → Datenschutz → Spracherkennung → „Online-Spracherkennung“ an. Oder in meinen Einstellungen „Whisper“ wählen.'); await new Promise(res => setTimeout(res, 7000)); }
    $('robot').classList.remove('listening');
    if (!deskTalking) break;
    if (r?.error) { say('🎤 ' + r.error); break; }
    const text = (r?.text || '').trim();
    if (!text) { if (++quiet >= 3) { say('🎤 Ich höre nicht mehr zu. Doppelklick, wenn du wieder reden willst.'); break; } continue; }
    quiet = 0;
    const cmd = deskCommand(r.alts || [text]);
    deskShow('🎤 „' + text + '“' + (r.mode === 'classic' ? ' (alte Erkennung)' : '') + (cmd ? '' : ' … 🤔'));
    if (cmd) { await new Promise(res => setTimeout(res, 900)); if (await deskDo(cmd)) break; await deskWaitVoice(); continue; }
    const a = await window.desk.talk(text).catch(err => ({error: err.message}));
    if (!deskTalking) break;
    if (a?.error) { say('🧠 ' + a.error); break; }
    if (a?.text) { deskThought({text: a.text, force: true}); deskSaidAnswer = true; }
    await new Promise(r => setTimeout(r, 400));
  }
  deskTalking = false; window.rbHeardAsk = false; $('chatWin').hidden = true;
  $('robot').classList.remove('listening');
}
window.desk.on('talk', () => { if (!deskTalking) deskTalk(); });
// Antippen und „von selbst reden“: mit Gehirn kommt ein eigener, vorausgedachter Satz; sonst wie immer die eingebauten Sprüche
if (window.desk.brainNext) {
  const sayBuiltIn = sayNext;
  sayNext = function () {
    if (robotSleeping() || !rbGreeted) return sayBuiltIn();
    const own = rotorSettings().own ? ownPhrases() : [];
    if (own.length && Math.random() < Math.min(.35, own.length / (own.length + 12))) return say(pickOwn(own));   // eigene Sätze kommen weiter dran
    let t = null;
    try { t = window.desk.brainNext(); } catch { /* egal */ }
    if (t?.text) return deskThought(t);
    return sayBuiltIn();
  };
}
window.desk.on('app', text => { if (!deskQuiet() && rotorInfosOn() && !quickOpen() && !robotSleeping() && !deskTalking) say(text); });   // Programm geöffnet
window.desk.on('settings', () => { if (Date.now() - deskSavedAt > 1500 && !quickOpen()) location.reload(); });   // neue Einstellungen: neu laden (nicht, wenn sie gerade aus dem Schnellmenü kamen)
// Töne dürfen in der Desktop-App gleich spielen
rbAudioReady();

// Ton in der Desktop-App: hier braucht es kein Antippen zum Freischalten (Electron erlaubt Ton von Anfang an).
// Früher blieb die Stimme stumm, bis man Rotor einmal angeklickt hatte – und nach jedem Neuladen (z. B. neue Einstellungen) wieder.
rbSpeechOpen = true;
if (typeof rbAudioReady === 'function') { rbAudioReady(); setInterval(() => { if (rbAudio?.state === 'suspended' && !deskQuiet()) rbAudio.resume().catch(() => {}); }, 5000); }

// Windows legt den Lautsprecher (besonders Bluetooth, HDMI, manche Realtek-Treiber) nach ein paar Sekunden Stille schlafen.
// Beim nächsten Satz wacht er erst auf, während Rotor schon spricht – die ersten Worte gingen verloren.
// Darum läuft, solange Rotor sichtbar ist und Ton an hat, ein unhörbar leiser Ton mit: der Lautsprecher bleibt wach.
let deskAwake = null, deskAwakeSince = 0;
const deskWantAwake = () => !deskQuiet() && !rotorMuted() && rotorOn() && (rotorVoiceOn() || rotorSoundOn() || rotorMusicOn());
function deskKeepAwake() {
  const ctx = typeof rbAudioReady === 'function' ? rbAudioReady() : null;
  if (!ctx) return false;
  const want = deskWantAwake();
  if (want && !deskAwake) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = 18;          // unter der Hörgrenze …
    gain.gain.value = 0.0004;          // … und dazu fast null laut, aber nicht ganz Stille (die erkennen manche Treiber)
    osc.connect(gain).connect(ctx.destination); osc.start();
    deskAwake = {osc, gain}; deskAwakeSince = Date.now();
  } else if (!want && deskAwake) {
    try { deskAwake.osc.stop(); deskAwake.gain.disconnect(); } catch { /* egal */ }
    deskAwake = null;
  }
  return want;
}
setInterval(deskKeepAwake, 2000);
deskKeepAwake();
// war der Lautsprecher gerade erst aufgeweckt worden, wartet die Stimme kurz, bis er bereit ist
{
  const speakNow = window.rbSpeak;
  window.rbSpeak = (text, bubble = false) => {
    if (deskQuiet()) return false;
    const wasAwake = !!deskAwake && Date.now() - deskAwakeSince > 800;
    deskKeepAwake();
    if (wasAwake || !deskAwake) return speakNow(text, bubble);
    setTimeout(() => speakNow(text, bubble), 800 - (Date.now() - deskAwakeSince));
    return true;
  };
}

// Lebenszeichen an die App: bleibt es aus (Seite hängt), lädt die App Rotor neu
setInterval(() => window.desk.alive?.(), 5000);
window.desk.alive?.();
