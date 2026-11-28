/* G04ChatBot – mit Rotor sprechen: Mikrofon-Knopf 🎤 im Chat (Spracherkennung des Browsers, Deutsch).
   Was man sagt, kommt als Frage in den Chat. Die Antwort liest Rotor dann vor, auch wenn die Stimme sonst aus ist.
   Geht in Chrome, Edge und Safari (iPhone/iPad), nicht in Firefox. Ein- und ausschalten: Einstellungen → 🎤 Spracheingabe. */
const RB_HEAR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
window.rbHeardAsk = false;   // gerade per Stimme gefragt: Antwort vorlesen
let rbHearing = null;
const micOn = () => !!RB_HEAR && rotorSettings().mic !== false;
function drawMic() {
  const button = $('micBtn');
  if (!button) return;
  button.hidden = !micOn();
  button.classList.toggle('on', !!rbHearing);
  button.setAttribute('aria-pressed', String(!!rbHearing));
  button.title = rbHearing ? 'Ich höre zu … (tippen zum Beenden)' : 'Mit Rotor sprechen';
  const item = $('drawerTalk');
  if (item) item.hidden = !micOn();
}
function micStart() {
  if (rbHearing) return rbHearing.stop();   // nochmal tippen: fertig
  if (!micOn()) return;
  try { speechSynthesis.cancel(); } catch { /* egal */ }
  const hear = new RB_HEAR();
  hear.lang = 'de-DE'; hear.interimResults = true; hear.maxAlternatives = 1; hear.continuous = false;
  let said = '';
  hear.onresult = e => { said = [...e.results].map(r => r[0].transcript).join(''); $('chatInput').value = said; };
  hear.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') chatAdd('bot', 'Ich darf das Mikrofon nicht benutzen. Erlaube es im Browser (Schloss-Symbol neben der Adresse) und tippe nochmal auf 🎤.');
    else if (e.error === 'network') chatAdd('bot', 'Für die Spracherkennung brauche ich Internet.');
    else if (e.error === 'no-speech') chatAdd('bot', 'Ich habe nichts gehört. Tippe auf 🎤 und sprich einfach los.');
  };
  hear.onend = () => {
    rbHearing = null; drawMic();
    const text = said.trim();
    if (!text) return;
    $('chatInput').value = '';
    window.rbHeardAsk = true; rbSpeechOpen = true;   // das Tippen auf 🎤 war die Erlaubnis zum Sprechen
    if (rotorMuted() && !store.get('micMutedHint', false)) { store.set('micMutedHint', true); setTimeout(() => chatAdd('bot', 'Mein Ton ist aus, deshalb lese ich nicht vor. Lautsprecher 🔇 oben antippen, dann rede ich mit dir.'), 1500); }
    chatAsk(text).finally(() => setTimeout(() => { window.rbHeardAsk = false; }, 300));
  };
  rbHearing = hear;
  drawMic();
  try { hear.start(); } catch { rbHearing = null; drawMic(); }
}
$('micBtn').addEventListener('click', micStart);
$('drawerTalk')?.addEventListener('click', () => { setDrawer(false); showChat(true); setTimeout(micStart, 250); });
drawMic();
