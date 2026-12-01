/* G04ChatBot – Andockstellen für den Rotor.
   Der Rotor aus G04TradingBot kennt noch Ausflüge zum Depot und ein Schnellmenü.
   Diese Teile gibt es hier (noch) nicht. Damit sein Bewegungscode unverändert läuft, stehen sie hier als leere Platzhalter.
   Kommt später etwas dazu (Chat, Stimme, KI), wird nur der passende Platzhalter ersetzt. */
const $ = id => document.getElementById(id);

// Speicher nur in diesem Browser. Fehlt er (privates Fenster), läuft alles mit den Voreinstellungen weiter
// Text sicher in HTML einsetzen (auch für die Stimmenliste, die früh gezeichnet wird)
const esc = text => String(text).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const store = {
  get(key, fallback) { try { const v = localStorage.getItem('g04chatbot.' + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('g04chatbot.' + key, JSON.stringify(value)); } catch { /* egal */ } },
};

// Party: so lange die Musik läuft, tanzt er eine Bewegung nach der anderen (Ton steht in rotor-sound.js)
let rbParty = false, partyStep = 0;
const RB_PARTY = ['groove', 'disco', 'sway', 'twist', 'robot', 'spin', 'jump', 'groove', 'clap'];

// Ausflüge zu Stellen auf der Seite (gab es im TradingBot fürs Depot): hier nicht nötig
const rbTrip = {k: 0, goal: null, x: 0, y: 0, scale: 1, pending: null};
let stepDepotTrip = () => null, endDepotTrip = () => {};   // js/tour.js setzt hier die Kachel-Besuche ein
const nearBell = () => false, sayBell = () => {};


/* Beim Chatten bleibt er bei dir: er läuft und turnt nicht, sondern steht da und erklärt dir seine Antwort.
   Nur was du im Chat ausdrücklich wünschst (tanzen, Moonwalk …), macht er auch jetzt. */
let rbExplainUntil = 0;
const rbChatting = () => $('chatWin')?.hidden === false;
const rbExplaining = () => rbChatting() && Date.now() < rbExplainUntil;
const explainFor = text => { rbExplainUntil = Date.now() + Math.min(20000, 1800 + text.length * 50); };
function stayForChat(now) {
  if (rbParty) return;   // läuft Musik, tanzt er auch bei offenem Chat
  if (rbMotion.chatShow) {   // gewünschte Vorführung läuft noch
    if (rbMotion.walk || rbMotion.action || rbMotion.queue.length) return;
    rbMotion.chatShow = false;
  }
  const nap = rbMotion.action?.name === 'nap' ? rbMotion.action : null;
  if (nap) { if ((now - nap.start) / RB_ACTIONS.nap < .93) nap.start = now - .93 * RB_ACTIONS.nap; }   // er steht zügig auf
  else rbMotion.action = null;
  rbMotion.walk = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = 0; rbMotion.next = now + 4000;
  rbMotion.napAt = Math.max(rbMotion.napAt || 0, now + 180000);   // auch nach dem Chat nicht gleich ins Bett
}

// Glocke: Benachrichtigungen des Browsers (Schalter in menu.js)
const notifyOn = () => store.get('notify', false) === true && 'Notification' in window && Notification.permission === 'granted';
// Handy, Tablet, iPad (als App auf dem Home-Bildschirm): nur über den Service Worker; am PC geht auch der direkte Weg
async function rbNotify(title, body, url, force = false) {
  if (!force && !notifyOn()) return;
  const options = {body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'g04chatbot-' + (url || body), data: {url: url || ''}};
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) return await reg.showNotification(title, options);
  } catch { /* dann direkt */ }
  try {
    const n = new Notification(title, options);
    n.onclick = () => { window.focus(); if (url) window.open(url, '_blank', 'noopener'); n.close(); };
  } catch { /* geht in diesem Browser nicht */ }
}

// Weitere Antwortquellen für den Chat (später: KI, Wikipedia, Kino, News …).
// Jede ist eine async-Funktion (frage) => Antworttext oder null. Sie werden der Reihe nach gefragt.
const chatExtraSources = [];
