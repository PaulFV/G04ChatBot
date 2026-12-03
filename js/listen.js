/* G04ChatBot – mit Rotor sprechen: Mikrofon-Knopf 🎤 im Chat (Spracherkennung des Browsers, Deutsch).
   Einmal antippen: Rotor hört dauerhaft zu (Gespräch). Was man sagt, kommt als Frage in den Chat, die Antwort liest er vor.
   Während er spricht, hört er nicht zu (sonst hört er sich selbst). Redet 60 Sekunden niemand, geht das Mikrofon aus.
   Nochmal tippen: aus. Geht in Chrome, Edge und Safari (iPhone/iPad), nicht in Firefox. Schalter: Einstellungen → 🎤 Spracheingabe. */
// Im Chat-Fenster des Windows-Rotors gibt es keine Browser-Spracherkennung: dort hört die Windows-Spracherkennung zu
// (über window.rotorDesk.listen). Diese kleine Klasse sieht für den Rest des Codes aus wie die des Browsers
class RbDeskHear {
  constructor() { this.lang = 'de-DE'; this.stopped = false; }
  start() {
    window.rotorDesk.listen().then(r => {
      if (this.stopped) return this.onend?.();
      if (r?.error) { this.deskError = r.error; this.onerror?.({error: 'desk'}); }
      else if (r?.text) this.onresult?.({results: [[{transcript: r.text}]]});
      this.onend?.();
    }).catch(() => { this.onerror?.({error: 'network'}); this.onend?.(); });
  }
  abort() { this.stopped = true; }
  stop() { this.stopped = true; }
}
const RB_HEAR = window.rotorDesk?.listen ? RbDeskHear : window.SpeechRecognition || window.webkitSpeechRecognition || null;
const MIC_IDLE_MS = 60000;   // so lange Stille, dann aus
window.rbHeardAsk = false;   // gerade per Stimme gefragt: Antwort vorlesen
let rbHearing = null, micTalk = false, micHeardAt = 0, micBusy = false, micIdleTimer = 0;
let micBubble = false, micFirst = false;   // Gespräch per Doppeltipp auf Rotor: kein Chatfenster, alles in seiner Sprechblase
// nur Blase, nicht vorlesen (sonst würde „Ich höre zu“ gesprochen und vom Mikrofon gehört)
const micShow = text => { const speak = window.rbSpeak; window.rbSpeak = () => false; try { say(text); } finally { window.rbSpeak = speak; } };
const micNote = note => { if (!note) return; if (micBubble) say(note.replace(/Tippe auf 🎤/, 'Tippe zweimal auf mich')); else chatAdd('bot', note); };
const micOn = () => !!RB_HEAR && rotorSettings().mic !== false;
function drawMic() {
  const button = $('micBtn');
  if (!button) return;
  button.hidden = !micOn();
  button.classList.toggle('on', micTalk);
  button.classList.toggle('wait', micTalk && micBusy);
  button.setAttribute('aria-pressed', String(micTalk));
  button.title = micTalk ? (micBusy ? 'Rotor antwortet …' : 'Ich höre zu … (tippen zum Ausschalten)') : 'Mit Rotor sprechen (bleibt an, bis 1 Minute niemand redet)';
  const item = $('drawerTalk');
  if (item) { item.hidden = !micOn(); item.textContent = micTalk ? '🎤 Zuhören beenden' : '🎤 Mit Rotor sprechen'; }
  if (typeof rbCall === 'function') rbCall(micTalk && !micBubble);
  $('robot').classList.toggle('listening', micTalk && micBubble && !!rbHearing);
}
function micStop(note) {
  micTalk = false; micBusy = false; clearTimeout(micIdleTimer);
  try { rbHearing?.abort(); } catch { /* egal */ }
  rbHearing = null; drawMic();
  micNote(note);
}
const micSpeaking = () => { try { return speechSynthesis.speaking || speechSynthesis.pending; } catch { return false; } };
function micIdleCheck() {
  clearTimeout(micIdleTimer);
  if (!micTalk) return;
  const left = micHeardAt + MIC_IDLE_MS - Date.now();
  if (left <= 0) return micStop('🎤 Eine Minute hat niemand geredet, ich höre nicht mehr zu. Tippe auf 🎤, wenn du wieder reden willst.');
  micIdleTimer = setTimeout(micIdleCheck, Math.min(left, 5000));
}
// eine Runde zuhören; danach (Frage beantwortet oder Stille) gleich die nächste, solange das Gespräch läuft
function micListen() {
  if (!micTalk || rbHearing || micBusy) return;
  if (micSpeaking()) return setTimeout(micListen, 400);   // erst ausreden lassen
  const hear = new RB_HEAR();
  hear.lang = 'de-DE'; hear.interimResults = true; hear.maxAlternatives = 1; hear.continuous = false;
  let said = '';
  hear.onresult = e => { said = [...e.results].map(r => r[0].transcript).join(''); micHeardAt = Date.now(); if (micBubble) micShow('🎤 „' + said + '“'); else $('chatInput').value = said; window.rbCallLine?.('me', said); };
  hear.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') micStop('Ich darf das Mikrofon nicht benutzen. Erlaube es im Browser (Schloss-Symbol neben der Adresse) und tippe nochmal auf 🎤.');
    else if (e.error === 'network') micStop('Für die Spracherkennung brauche ich Internet.');
    else if (e.error === 'audio-capture') micStop('Ich finde kein Mikrofon.');
    else if (e.error === 'desk') micStop('🎤 ' + (hear.deskError || 'Die Spracherkennung geht gerade nicht.'));
  };
  hear.onend = async () => {
    rbHearing = null;
    const text = said.trim();
    if (!micTalk) return drawMic();
    if (!text) { drawMic(); return setTimeout(micListen, 250); }   // Stille: weiter zuhören (bis die Minute um ist)
    if (!micBubble) $('chatInput').value = '';
    if (/^(stopp?|stop|ende|aus|tschuess|tschüss|danke das wars|das wars)[.!]?$/i.test(text)) return micStop('🎤 Okay, ich höre nicht mehr zu.');
    micBusy = true; drawMic();
    window.rbHeardAsk = true; rbSpeechOpen = true;   // das Tippen auf 🎤 war die Erlaubnis zum Sprechen
    if (rotorMuted() && !micBubble && !document.documentElement.classList.contains('calling') && !store.get('micMutedHint', false)) { store.set('micMutedHint', true); setTimeout(() => chatAdd('bot', 'Mein Ton ist aus, deshalb lese ich nicht vor. Lautsprecher 🔇 oben antippen, dann rede ich mit dir.'), 1500); }
    try {
      if (micBubble) micShow('🎤 „' + text + '“ … 🤔');
      await chatAsk(text);
      // Gespräch ohne Fenster: die Antwort sagt er in der Blase (und liest sie vor, wenn der Ton an ist)
      if (micBubble && micTalk) {
        const last = [...$('chatLog').querySelectorAll('.chat-msg.bot')].pop();
        const answer = (last?.dataset.text || last?.textContent || '').split(/\n\n(?=🤖|🧠|📚|🔎|🌍)/)[0].trim();
        if (answer) say(answer.length > 600 ? answer.slice(0, 600).replace(/\s+\S*$/, '') + ' …' : answer);
      }
    } finally { setTimeout(() => { window.rbHeardAsk = false; }, 300); }
    micHeardAt = Date.now();   // die Minute zählt ab Rotors Antwort
    micBusy = false; drawMic();
    setTimeout(micListen, 600);
  };
  rbHearing = hear;
  drawMic();
  if (micBubble && ($('robotSay').hidden || micFirst)) micShow('🎤 Ich höre zu …' + (micFirst && rotorMuted() ? ' (Mein Ton ist aus, ich antworte nur in der Blase. Lautsprecher oben antippen, dann rede ich laut.)' : ''));
  micFirst = false;   // steht noch seine Antwort da, bleibt sie (das Leuchten zeigt: er hört zu)
  try { hear.start(); } catch { rbHearing = null; setTimeout(micListen, 1000); }
}
function micStart(_e, bubble = false) {
  if (micTalk) return micStop(micBubble ? '🎤 Okay, ich höre nicht mehr zu.' : '');   // nochmal tippen: aus
  if (!micOn()) return;
  micBubble = bubble === true;
  micFirst = true;
  try { speechSynthesis.cancel(); } catch { /* egal */ }
  micTalk = true; micHeardAt = Date.now();
  micIdleCheck();
  micListen();
}
$('micBtn').addEventListener('click', () => micStart());
$('drawerTalk')?.addEventListener('click', () => { setDrawer(false); if (micTalk) return micStop(); showChat(true); setTimeout(() => micStart(), 250); });
// Chat zu: nicht mehr zuhören
new MutationObserver(() => { if ($('chatWin').hidden && micTalk) micStop(); }).observe($('chatWin'), {attributes: true, attributeFilter: ['hidden']});
drawMic();

// Windows-Rotor öffnet den Chat als eigenes Fenster: #chat = Chat auf, #talk = Chat auf und gleich zuhören
window.rbDeskOpen = talk => { showChat(true); if (talk && !micTalk) setTimeout(() => micStart(), 400); };
if (/^#(chat|talk)$/.test(location.hash)) {
  const talk = location.hash === '#talk';
  history.replaceState(null, '', location.pathname + location.search);
  setTimeout(() => window.rbDeskOpen(talk), 900);
}
