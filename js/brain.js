/* G04ChatBot – Rotors Gehirn in der Web-App (Einstellungen → KI → „🧠 Gehirn“).
   • Seine Sprüche denkt er sich mit der KI selbst aus (im Voraus, damit Antippen sofort etwas bringt).
   • Er lernt selbst: was du ihm im Chat über dich erzählst, landet in „Rotor lernt“ (learnFacts).
   Ohne KI oder bei Fehlern: die eingebauten Sprüche wie immer. */
const BRAIN_THEMES = ['einen Witz', 'einen coolen Spruch', 'eine kleine Weisheit', 'eine Frage an den Nutzer', 'einen Gedanken über dich selbst als kleiner Roboter',
  'etwas zur Tageszeit', 'eine Motivation', 'eine verrückte Idee', 'ein Kompliment', 'etwas, das du über den Nutzer weißt', 'etwas zu einer aktuellen Schlagzeile', 'einen lustigen Fakt'];
let brainQueue = [], brainBusy = false, brainFails = 0, brainTalks = 0;
const brainWeb = () => !kiDesk() && kiBrain() && rotorOn();   // im Desktop-Chatfenster denkt der Windows-Rotor selbst
async function brainAsk(prompt) {
  const k = kiSettings();
  const ask = {claude: kiClaude, openai: kiOpenAI, ollama: kiOllama}[k.provider];
  const said = (store.get('brainSaid', []) || []).slice(-10).join(' | ');
  const system = kiSystem() + '\n\nDu hast ein eigenes Gehirn, eigene Gedanken und Launen. Sag nur EINEN kurzen Satz (höchstens 200 Zeichen), ohne Anführungszeichen.' +
    (said ? '\nZuletzt hast du gesagt (wiederhole dich nicht): ' + said : '');
  const r = await ask({...k, search: false}, [{role: 'user', content: prompt}], system);
  return r?.text ? kiTidy(r.text).replace(/^["„“']+|["„“']+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 300) : '';
}
async function brainFill() {
  if (brainBusy || !brainWeb() || brainQueue.length >= 2 || brainFails > 3 || document.hidden) return;
  brainBusy = true;
  try {
    const theme = BRAIN_THEMES[Math.floor(Math.random() * BRAIN_THEMES.length)];
    const t = await brainAsk(`Sag spontan ${theme}.`);
    if (t && t !== '-') { brainQueue.push({t, at: Date.now()}); brainFails = 0; }
  } catch { brainFails++; setTimeout(() => { brainFails = Math.max(0, brainFails - 1); }, 10 * 60000); }
  finally { brainBusy = false; }
}
setInterval(brainFill, 20000);
setTimeout(brainFill, 6000);
{
  const sayBuiltIn = sayNext;
  sayNext = function () {
    if (!brainWeb() || robotSleeping() || !rbGreeted) return sayBuiltIn();
    const own = rotorSettings().own ? ownPhrases() : [];
    if (own.length && Math.random() < Math.min(.35, own.length / (own.length + 12))) return say(pickOwn(own));
    brainQueue = brainQueue.filter(q => Date.now() - q.at < 40 * 60000);
    const l = brainQueue.shift();
    setTimeout(brainFill, 500);
    if (!l) return sayBuiltIn();
    store.set('brainSaid', [...(store.get('brainSaid', []) || []), l.t].slice(-20));
    say(l.t);
  };
}
// Selbst lernen: nach ein paar KI-Antworten zieht Rotor dauerhafte Dinge über dich aus dem Chat
async function brainLearn() {
  if (!brainWeb() || !learnOn()) return;
  const talk = [...$('chatLog').children].filter(el => !el.classList.contains('wait')).slice(-12)
    .map(el => (el.classList.contains('me') ? 'Nutzer: ' : 'Rotor: ') + el.textContent.slice(0, 300)).join('\n');
  if (!talk) return;
  const known = learnFacts().slice(-30).map(f => '• ' + f.t).join('\n') || '(noch nichts)';
  const k = kiSettings(), ask = {claude: kiClaude, openai: kiOpenAI, ollama: kiOllama}[k.provider];
  const r = await ask({...k, search: false}, [{role: 'user', content: `Schon bekannt:\n${known}\n\nChat:\n${talk}\n\nWelche NEUEN, dauerhaften Dinge über den Nutzer (Name, Vorlieben, Familie, Arbeit, Hobbys, Pläne) stehen im Chat? ` +
    'Kurz, in der Ich-Form des Nutzers („Ich mag …“, „Mein Hund heißt …“). Nichts Vorübergehendes, nichts Erfundenes. Höchstens drei Zeilen, jede beginnt mit „- “. Gibt es nichts Neues, antworte nur „-“.'}],
    'Du hilfst einem kleinen Roboter, sich Dinge über seinen Menschen zu merken. Antworte nur in der verlangten Form.').catch(() => null);
  const lines = (r?.text || '').split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(l => l.length > 3 && l !== '-' && !/^(nichts|keine)/i.test(l)).slice(0, 3);
  if (!lines.length) return;
  const have = learnFacts();
  const add = lines.filter(t => !have.some(f => chatNorm(f.t) === chatNorm(t))).map(t => ({t, at: Date.now(), src: 'ki'}));
  if (add.length) store.set('learnFacts', [...have, ...add].slice(-200));
}
// nach jeder KI-Antwort im Gehirn-Modus mitzählen
{
  const kiAskPlain = kiAsk;
  kiAsk = async function (question) {
    const out = await kiAskPlain(question);
    if (out && brainWeb() && ++brainTalks % 3 === 0) setTimeout(() => brainLearn().catch(() => {}), 3000);
    return out;
  };
}

/* Im Chat-Fenster des Windows-Rotors: der Rotor hier redet nur, wenn du mit ihm chattest.
   (Sonst plauderte er von selbst weiter, auch wenn der Rotor auf dem Desktop gerade Pause macht.) */
if (window.rotorDesk) {
  store.set('settings', {...rotorSettings(), auto: false, tour: false, newsAuto: false, tileTalk: false, facts: false, mega: false, super: false, sms: false});
  applyRotorSettings();
  const hush = () => { try { rbHush(); rbMusicStop(); } catch { /* egal */ } hideSay(); };
  window.addEventListener('blur', () => { if (typeof micTalk === 'undefined' || !micTalk) hush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
}
