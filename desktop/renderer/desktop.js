/* G04 Rotor auf dem Desktop: Begrüßung, Erinnerungen, Abschied, Klicks nur auf Rotor und Blase */
RB_HELLO[0] = 'Hallo! Ich bin Rotor. Einmal antippen: ein Spruch. Zweimal: Party! Rechtsklick auf mich: Einstellungen.';
RB_HELLO[1] = 'Da bin ich wieder! Einmal antippen: ein Spruch. Zweimal: Party!';
const DESK_BYE = ['Tschüss, bis später!', 'Ich mach kurz Pause. Bis gleich!', 'Ich geh dann mal. Bis bald!'];
const DESK_HI = ['Da bin ich wieder!', 'Hallo! Hab ich was verpasst?', 'Huhu, ich bin zurück!', 'Wieder da. Hast du mich vermisst?'];
const deskPick = list => list[Math.floor(Math.random() * list.length)];

// Klicks gehen durch das Fenster hindurch, außer auf Rotor und seine Blase
let deskOver = false;
document.addEventListener('mousemove', e => {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const over = !!el && !!el.closest('#robot, #robotSay');
  if (over !== deskOver) { deskOver = over; window.desk.setIgnore(!over); }
});
document.addEventListener('mouseleave', () => { if (deskOver) { deskOver = false; window.desk.setIgnore(true); } });

// Rechtsklick auf Rotor oder seine Blase: Einstellungen öffnen
document.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (e.target.closest('#robot, #robotSay')) window.desk.openSettings();
});

// Nachrichten aus der App (Hauptprozess)
window.desk.on('appear', () => { document.documentElement.classList.remove('away'); setTimeout(() => say(deskPick(DESK_HI)), 700); });
window.desk.on('leave', () => { say(deskPick(DESK_BYE)); setTimeout(() => document.documentElement.classList.add('away'), 2500); });
window.desk.on('remind', text => {
  document.documentElement.classList.remove('away');
  rbAudioReady(); rbSound('wake');
  setTimeout(() => say('⏰ ' + text), 400);
});
window.desk.on('move', () => {   // Bewegungs-Erinnerung: Rotor macht Sport vor
  document.documentElement.classList.remove('away');
  say('Zeit für Bewegung! Mach mit: ein bisschen Gymnastik.');
  rbMotion.queue = RB_GYM.map(act => ({act})); rbMotion.program = true; rbMotion.next = performance.now() + 1500;
});
window.desk.on('corner', c => deskCorner(c));
window.desk.on('morph', kind => { document.documentElement.classList.remove('away'); if (kind === 'mega') rbMegaShow('flex'); else rbSuperShow('fly'); });
window.desk.on('party', () => rbTuneParty());
window.desk.on('settings', () => location.reload());   // neue Einstellungen: einfach neu laden
// Töne dürfen in der Desktop-App gleich spielen
rbAudioReady();
