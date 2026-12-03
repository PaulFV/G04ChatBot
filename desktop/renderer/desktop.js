/* G04 Rotor auf dem Desktop: Begrüßung, Erinnerungen, Abschied, Klicks nur auf Rotor und Blase */
RB_HELLO[0] = 'Hallo! Ich bin Rotor. Einmal antippen: ein Spruch. Zweimal: Party! Rechtsklick auf mich: Schnellmenü.';
RB_HELLO[1] = 'Da bin ich wieder! Einmal antippen: ein Spruch. Zweimal: Party!';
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
  click: key => { if (!['translate', 'chat', 'talk', 'think'].includes(key)) return false; showQuickMenu(false); window.desk.test(key); return false; },
  change: (id, value) => { if (id === 'quickCorner') { showQuickMenu(false); window.rbQuickHost.save({corner: value}); } },
  opened: open => { deskOver = open; window.desk.setIgnore(!open); },
};

// Nachrichten aus der App (Hauptprozess)
window.desk.on('appear', () => { deskShown = true; document.documentElement.classList.remove('away'); setTimeout(() => say(deskPick(DESK_HI)), 700); });
window.desk.on('leave', () => { say(deskPick(DESK_BYE)); setTimeout(() => { document.documentElement.classList.add('away'); deskHush(); }, 2500); });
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
const deskHush = () => { hideSay(); showQuickMenu(false); try { rbHush(); rbMusicStop(); } catch { /* egal */ } };
window.desk.on('shown', shown => { deskShown = !!shown; if (!shown) { deskHush(); if (quickOpen()) showQuickMenu(false); } });
window.desk.on('morph', kind => { deskShown = true; document.documentElement.classList.remove('away'); if (kind === 'mega') rbMegaShow('flex'); else if (kind === 'sms') rbSmsShow('run'); else rbSuperShow('fly'); });
window.desk.on('party', () => rbTuneParty());
// Gehirn: Gedanken, die Rotor von selbst hatte (oder „Denk mal nach!“)
function deskThought(t) {
  if (!t?.text) return;
  document.documentElement.classList.remove('away'); deskShown = true;
  if (deskQuiet() || quickOpen()) return;
  if (robotSleeping()) return robotWake(t.text);   // erst aufwachen, dann erzählen
  say(t.text);
  if (t.act === 'party') setTimeout(() => rbTuneParty(), 1200);
  else if (t.act === 'gym') { rbMotion.queue = RB_GYM.map(act => ({act})); rbMotion.program = true; rbMotion.next = performance.now() + 1500; }
  else if (t.act === 'happy') { $('robot').classList.add('happy'); setTimeout(() => $('robot').classList.remove('happy'), 8000); }
  else if (t.act === 'mega' && typeof rbMegaShow === 'function') rbMegaShow('flex');
  else if (t.act === 'super' && typeof rbSuperShow === 'function') rbSuperShow('fly');
}
window.desk.on('thought', deskThought);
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
window.desk.on('app', text => { if (!deskQuiet() && rotorInfosOn() && !quickOpen()) say(text); });   // Programm geöffnet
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
