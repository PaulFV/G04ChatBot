/* G04ChatBot – Videoanruf: solange man per 🎤 mit Rotor redet, schwebt er groß in die Mitte (wie FaceTime).
   Mikrofon aus (Auflegen, „Stopp“, 1 Minute Stille, Chat zu): er fliegt zurück an seinen Platz. Schalter: Einstellungen → 🎥 Videoanruf. */
let callHome = null, callSince = 0, callTimer = 0;
const callOn = () => rotorSettings().call !== false;
function callFly(dock, change) {   // vorher/nachher messen und dazwischen weich fliegen
  const a = dock.getBoundingClientRect();
  change();
  const b = dock.getBoundingClientRect();
  if (!a.width || !b.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  dock.animate([{transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})`}, {transform: 'none'}],
    {duration: 750, easing: 'cubic-bezier(.3,1.2,.5,1)'});
}
function rbCall(on) {
  on = !!on && callOn() && rotorOn();
  const html = document.documentElement, dock = $('rotorDock');
  if (on === html.classList.contains('calling')) return;
  callFly(dock, () => {
    if (on) { callHome = {parent: dock.parentNode, next: dock.nextSibling}; document.body.appendChild(dock); }
    else if (callHome) { try { callHome.parent.insertBefore(dock, callHome.next); } catch { document.body.appendChild(dock); } callHome = null; }
    html.classList.toggle('calling', on);
    $('callStage').hidden = !on;
    rbMotion.x = 0; rbMotion.walk = null;
  });
  hideSay();
  clearInterval(callTimer);
  if (on) {
    callSince = Date.now();
    $('callText').textContent = '';
    callTick();
    callTimer = setInterval(callTick, 300);
    rbSound('wake');
  }
}
function callTick() {
  const sec = Math.floor((Date.now() - callSince) / 1000);
  $('callTime').textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  const talking = typeof micSpeaking === 'function' && micSpeaking();
  $('callState').textContent = talking ? '🗣️ Rotor spricht …' : micBusy ? '💭 Rotor denkt nach …' : rotorMuted() ? '🎤 Ich höre zu … (Ton ist aus: 🔇 antippen, dann spreche ich)' : '🎤 Ich höre zu …';
  $('callStage').dataset.state = talking ? 'talk' : micBusy ? 'think' : 'hear';
  $('callMute').textContent = rotorMuted() ? '🔇' : '🔊';
}
// Untertitel: was du sagst und was Rotor antwortet
window.rbCallLine = (who, text) => {
  if (!document.documentElement.classList.contains('calling')) return;
  const p = $('callText');
  p.textContent = text;
  p.className = who === 'me' ? 'me' : 'bot';
};
const callChatAdd = chatAdd;
chatAdd = function (who, text, ...rest) { callChatAdd(who, text, ...rest); if (who === 'bot') window.rbCallLine('bot', text); };
$('callEnd').addEventListener('click', () => micStop('🎤 Aufgelegt. Tippe auf 🎤, wenn du wieder reden willst.'));
$('callMute').addEventListener('click', () => { rotorSet('muted', !rotorMuted()); callTick(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.classList.contains('calling')) micStop(); });
