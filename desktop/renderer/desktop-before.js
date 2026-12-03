/* Läuft vor dem Rotor-Code: Einstellungen aus der Desktop-App in den Speicher legen, den der Rotor-Code liest */
window.RB_IMG_BASE = 'web/';   // Bilder von Mega- und Super-Rotor
// Das Rotor-Fenster gilt immer als sichtbar (ob er zu sehen ist, weiß die App selbst: deskQuiet). Sonst blieb der Ton manchmal aus,
// weil Windows das durchsichtige Fenster für verdeckt hielt.
try {
  Object.defineProperty(document, 'hidden', {configurable: true, get: () => false});
  Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'visible'});
} catch { /* egal */ }
(() => {
  const d = window.desk.settings();
  const prefix = 'g04chatbot.';
  const web = {active: true, muted: !!d.muted, bubbles: d.bubbles, auto: d.auto, still: !!d.still, pause: d.pause, own: true, keepChat: false,
    sound: d.sound, music: d.music, voice: d.voice, voiceName: d.voiceName || '', voicePitch: d.voicePitch ?? '', voiceRate: d.voiceRate ?? '1', facts: false, wiki: false, kinds: d.kinds || {},
    news: false, newsAuto: false, kino: false, maps: false, ki: false, place: 'free',
    look: d.look || 'auto', mood: d.mood || 'normal', mega: d.mega !== false, megaMin: +d.megaMin || 3, super: d.super !== false, superMin: +d.superMin || 3,
    sms: d.sms !== false, bigSize: d.bigSize || 'mid'};
  try {
    localStorage.setItem(prefix + 'settings', JSON.stringify(web));
    localStorage.setItem(prefix + 'ownPhrases', JSON.stringify(d.ownPhrases || []));
  } catch { /* egal */ }
  deskCorner(d.here || d.corner);
})();
// Rotor schaut zur Bildschirmmitte: links gespiegelt, oben die Blase unten
function deskCorner(c) {
  document.documentElement.classList.toggle('left', c === 'bl' || c === 'tl');
  document.documentElement.classList.toggle('top', c === 'tl' || c === 'tr');
}
// Doppelklick öffnet hier keinen Chat: man redet mit Rotor über das Mikrofon (deskTalk in desktop.js)
// (nochmal doppelklicken während des Gesprächs: aufhören; dann kommt showChat(false))
function showChat(open) { if (typeof deskTalk !== 'function' || (!open && !deskTalking)) return; deskTalk(); }
