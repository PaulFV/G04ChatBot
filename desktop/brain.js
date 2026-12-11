/* G04 Rotor – sein eigenes Gehirn (läuft im Hauptprozess der Desktop-App).
   • Denken: Sprüche, Antworten und Gedanken kommen von einer KI mit fester Rotor-Persönlichkeit:
     Ollama (kostenlos, lokal auf dem PC), ChatGPT, Claude oder Grok (mit eigenem Schlüssel).
   • Gedächtnis: gehirn.json neben den Einstellungen: was Rotor über dich weiß, was er zuletzt gesagt hat,
     worüber ihr gesprochen habt und welche Programme du an welchem Tag benutzt hast.
   • Von selbst denken: ab und zu schaut er sich die Lage an (Uhrzeit, Programm, Nachrichten, Kurse, ob du da bist)
     und entscheidet selbst, ob und was er sagt.
   Ist keine KI erreichbar, nimmt Rotor einfach seine eingebauten Sprüche. */
const path = require('node:path');
const fs = require('node:fs');
const {web} = require('./translate.js');

const PROVIDERS = {
  ollama: {name: 'Ollama (kostenlos, lokal)', short: 'Ollama', key: false},
  openai: {name: 'ChatGPT (OpenAI)', short: 'ChatGPT', key: true, model: 'gpt-4o-mini'},
  claude: {name: 'Claude (Anthropic)', short: 'Claude', key: true, model: 'claude-opus-5-5'},
  grok: {name: 'Grok (xAI)', short: 'Grok', key: true, model: 'grok-4.7'},
};
const OLLAMA = 'http://localhost:11434';
// Charakter zur Auswahl (dazu kommt der eigene Text aus den Einstellungen)
const STYLES = {
  nett: 'Du bist herzlich, fröhlich und hilfsbereit, mit einer Prise Humor.',
  witzig: 'Du bist ein Spaßvogel: Wortspiele, kleine Witze, gute Laune. Aber nie gemein.',
  frech: 'Du bist frech und schlagfertig, ein bisschen vorlaut, neckst Paul gern – immer liebevoll, nie beleidigend.',
  cool: 'Du bist lässig und cool, redest locker und entspannt, wie ein guter Kumpel.',
  weise: 'Du bist ruhig und nachdenklich, sagst gern kluge Gedanken und kleine Lebensweisheiten.',
};
const MAX_FACTS = 80, MAX_SAID = 40, MAX_TALK = 30, DAYS_KEPT = 21;

let getSettings = () => ({}), dataDir = '', logFn = () => {};
let mem = {facts: [], said: [], talk: [], days: {}};
let news = {at: 0, lines: [], dax: '', btc: ''};
let queue = [], filling = false, lastError = '', lastOkAt = 0, ollamaModel = '';
let now = {app: '', appName: '', since: 0};

/* ---------- Gedächtnis ---------- */
const memFile = () => path.join(dataDir, 'gehirn.json');
const today = (d = new Date()) => d.toISOString().slice(0, 10);
function loadMem() {
  try { mem = {facts: [], said: [], talk: [], days: {}, ...JSON.parse(fs.readFileSync(memFile(), 'utf8'))}; } catch { /* neu */ }
}
let saveTimer = 0;
function saveMem() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const keep = Object.keys(mem.days).sort().slice(-DAYS_KEPT);
    mem.days = Object.fromEntries(keep.map(d => [d, mem.days[d]]));
    try { fs.writeFileSync(memFile(), JSON.stringify(mem, null, 1)); } catch (err) { logFn('Gehirn speichern:', err.message); }
  }, 1500);
}
const norm = t => String(t).toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
function addFact(t, src = 'du') {
  t = String(t || '').replace(/\s+/g, ' ').trim().replace(/^[-•*]\s*/, '').slice(0, 200);
  if (t.length < 4 || mem.facts.some(f => norm(f.t) === norm(t))) return false;
  mem.facts.push({t, src, at: Date.now()});
  mem.facts = mem.facts.slice(-MAX_FACTS);
  saveMem();
  return true;
}
function rememberSaid(t) { mem.said.push({t, at: Date.now()}); mem.said = mem.said.slice(-MAX_SAID); saveMem(); }
// Tagebuch: welche Programme heute wie lange vorne waren
function dayLog() { const d = today(); return (mem.days[d] ||= {apps: {}, talks: 0, said: 0}); }
function noteApp(proc, name) {
  const t = Date.now();
  if (now.app && now.since) { const min = (t - now.since) / 60000; if (min > .2 && min < 600) { const a = dayLog().apps; a[now.appName] = Math.round(((a[now.appName] || 0) + min) * 10) / 10; } }
  now = {app: proc, appName: String(name || proc).slice(0, 40), since: t};
  saveMem();
}
const topApps = (d, n = 4) => Object.entries(mem.days[d]?.apps || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} (${Math.round(v)} Min.)`);

/* ---------- Was gerade los ist (Nachrichten und Kurse aus der G04ChatBot-Datei, alle 30 Minuten) ---------- */
async function loadNews() {
  if (Date.now() - news.at < 30 * 60000) return;
  news.at = Date.now();
  try {
    const r = await web('https://raw.githubusercontent.com/PaulFV/G04ChatBot/news-daten/news.json', {ms: 15000});
    const d = await r.json(), src = d.sources || {};
    news.lines = ['ntv', 'welt', 'focus', 'kicker', 'boerse'].flatMap(k => (src[k]?.items || []).slice(0, 2).map(i => i.title)).filter(Boolean).slice(0, 8);
    const btc = (d.crypto || []).find(c => c.id === 'bitcoin');
    news.btc = btc ? `Bitcoin ${Math.round(btc.price).toLocaleString('de-DE')} $ (${btc.change > 0 ? '+' : ''}${btc.change.toFixed(1)} % in 24 h)` : '';
  } catch (err) { logFn('Gehirn Nachrichten:', err.message); }
}

/* ---------- Die KI fragen ---------- */
const cfg = () => {
  const s = getSettings();
  const provider = PROVIDERS[s.brainProvider] ? s.brainProvider : 'ollama';
  return {on: !!s.brain, provider, key: (s.brainKeys || {})[provider] || '', model: (s.brainModels || {})[provider] || '', url: String(s.brainOllama || OLLAMA).replace(/\/+$/, ''), s};
};
const ready = () => { const c = cfg(); return c.on && (!PROVIDERS[c.provider].key || !!c.key); };

async function call(url, opt) {
  let r;
  try { r = await web(url, {ms: 120000, ...opt}); }
  catch (err) { throw new Error(/abort|timeout/i.test(String(err?.name) + err?.message) ? 'die KI hat zu lange gebraucht' : 'keine Verbindung' + (url.startsWith('http://localhost') || url.includes('127.0.0.1') ? ' – läuft Ollama?' : ' – ist der PC online?')); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = data?.error?.message || data?.error || '';
    if (r.status === 401 || r.status === 403) throw new Error('der Schlüssel stimmt nicht');
    if (r.status === 404) throw new Error('dieses Modell gibt es dort nicht' + (msg ? ` (${String(msg).slice(0, 80)})` : ''));
    if (r.status === 429) throw new Error('zu viele Anfragen oder kein Guthaben mehr');
    throw new Error(msg ? String(msg).slice(0, 160) : 'Fehler ' + r.status);
  }
  return data;
}
// Ollama: ist kein Modell gewählt, nimmt Rotor das erste passende, das installiert ist
async function ollamaModels(c = cfg()) { return ((await call(c.url + '/api/tags', {ms: 5000})).models || []).map(m => m.name); }
async function pickOllama(c) {
  if (c.model) return c.model;
  if (ollamaModel) return ollamaModel;
  const list = await ollamaModels(c);
  if (!list.length) throw new Error('in Ollama ist noch kein Modell installiert (z. B. „ollama pull gemma4“)');
  ollamaModel = list.find(m => /gemma|qwen|llama|mistral/i.test(m) && !/embed/i.test(m)) || list[0];
  return ollamaModel;
}
// system: Anweisungen, messages: [{role, content}] (muss mit user anfangen)
async function ask(system, messages, {max = 400} = {}) {
  const c = cfg();
  if (!c.on) throw new Error('das Gehirn ist aus');
  if (PROVIDERS[c.provider].key && !c.key) throw new Error('es fehlt der Schlüssel');
  let text = '';
  if (c.provider === 'ollama') {
    const model = await pickOllama(c);
    const d = await call(c.url + '/api/chat', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({model, stream: false, keep_alive: '30m', options: {temperature: .9, num_predict: max}, messages: [{role: 'system', content: system}, ...messages]})});
    text = d.message?.content || '';
  } else if (c.provider === 'openai' || c.provider === 'grok') {   // Grok spricht dieselbe Sprache wie ChatGPT
    const base = c.provider === 'grok' ? 'https://api.x.ai/v1' : 'https://api.openai.com/v1';
    const d = await call(base + '/chat/completions', {method: 'POST', headers: {'content-type': 'application/json', authorization: 'Bearer ' + c.key},
      body: JSON.stringify({model: c.model || PROVIDERS[c.provider].model, messages: [{role: 'system', content: system}, ...messages]})});
    text = d.choices?.[0]?.message?.content || '';
  } else {
    const d = await call('https://api.anthropic.com/v1/messages', {method: 'POST',
      headers: {'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01'},
      body: JSON.stringify({model: c.model || PROVIDERS.claude.model, max_tokens: Math.max(1000, max * 3), system, messages, output_config: {effort: 'low'}, fallbacks: 'default'})});
    if (d.stop_reason === 'refusal') return '';
    text = (d.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  }
  lastError = ''; lastOkAt = Date.now();
  return tidy(text);
}
const tidy = t => String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ').trim();

/* ---------- Rotors Persönlichkeit und was er weiß ---------- */
function persona(extra = '') {
  const s = getSettings(), d = new Date();
  const facts = mem.facts.slice(-40).map(f => '• ' + f.t).join('\n');
  const said = mem.said.slice(-12).map(x => '• ' + x.t).join('\n');
  const yesterday = today(new Date(Date.now() - 86400000));
  return [
    'Du bist Rotor, ein kleiner Roboter, der auf dem Windows-Bildschirm von Paul lebt (G04 Rotor). Du hast ein eigenes Gehirn, eigene Gedanken, Launen und Meinungen.',
    'Du kannst tanzen, Sport machen, dich in Mega-Rotor, Super-Rotor und SMS Rotor verwandeln und erinnerst Paul an Dinge.',
    STYLES[s.brainStyle] || STYLES.nett,
    s.brainPersona ? 'So möchte Paul dich außerdem haben: ' + String(s.brainPersona).slice(0, 600) : '',
    'Sprich Deutsch, duze Paul. Kurz: meist ein bis zwei Sätze, höchstens 200 Zeichen. Kein Markdown, keine Listen, keine Anführungszeichen um den Satz.',
    'Erfinde keine Fakten über die Welt. Weißt du etwas nicht, sag es ehrlich.',
    `Jetzt: ${d.toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})}, ${d.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr.`,
    facts ? 'Was du über Paul weißt:\n' + facts : '',
    topApps(yesterday).length ? 'Gestern hat Paul vor allem benutzt: ' + topApps(yesterday).join(', ') + '.' : '',
    said ? 'Das hast du zuletzt gesagt (wiederhole dich nicht, sag etwas Neues):\n' + said : '',
    extra,
  ].filter(Boolean).join('\n');
}
// die Lage für „von selbst denken“
async function situation() {
  await loadNews();
  const idle = getIdle(), mins = now.since ? Math.round((Date.now() - now.since) / 60000) : 0;
  const s = getSettings(), hhmm = new Date().toTimeString().slice(0, 5);
  const next = (s.reminders || []).filter(r => r.time > hhmm).sort((a, b) => a.time.localeCompare(b.time))[0];
  return [
    now.appName ? `Paul hat gerade „${now.appName}“ vorne, seit ${mins} Minuten.` : '',
    topApps(today()).length ? 'Heute bisher: ' + topApps(today()).join(', ') + '.' : '',
    idle > 60 ? `Paul hat seit ${Math.round(idle / 60)} Minuten Maus und Tastatur nicht angefasst.` : 'Paul arbeitet gerade am PC.',
    next ? `Nächste Erinnerung um ${next.time}: ${next.text}.` : '',
    news.lines.length ? 'Aktuelle Schlagzeilen:\n' + news.lines.map(l => '• ' + l).join('\n') : '',
    news.btc,
  ].filter(Boolean).join('\n');
}
let getIdle = () => 0;

/* ---------- Gedanken ---------- */
const ACTS = {tanzen: 'party', tanz: 'party', party: 'party', sport: 'gym', turnen: 'gym', freuen: 'happy', freude: 'happy', mega: 'mega', super: 'super'};
// „[tanzen] Lass uns feiern!“ → {text, act}
function parse(text) {
  let act = '';
  text = String(text || '').replace(/^\s*\[([a-zäöü]+)\]\s*/i, (_, a) => { act = ACTS[a.toLowerCase()] || ''; return ''; })
    .replace(/^["„“']+|["„“']+$/g, '').replace(/\s+/g, ' ').trim();
  if (!text || text === '-' || /^(nichts|-+|\.\.\.|…)$/i.test(text) || text.length > 400) return null;
  return {text: text.slice(0, 300), act};
}
const THEMES = ['einen Witz', 'einen coolen Spruch', 'eine kleine Weisheit', 'eine Frage an Paul', 'einen Gedanken über dich selbst als Roboter', 'etwas zur Tageszeit',
  'eine Motivation', 'eine verrückte Idee', 'eine Beobachtung über Menschen', 'ein Kompliment für Paul', 'etwas, das du über Paul weißt', 'einen lustigen Fakt'];
async function line(kind = 'tap') {
  const theme = THEMES[Math.floor(Math.random() * THEMES.length)];
  const prompt = kind === 'hello'
    ? 'Du tauchst gerade auf Pauls Bildschirm auf. Begrüße ihn in einem kurzen, frischen Satz, passend zur Uhrzeit.'
    : `Paul hat dich angetippt. Sag ihm spontan ${theme}. Nur der Satz selbst.`;
  const out = parse(await ask(persona(), [{role: 'user', content: prompt}], {max: 120}));
  return out && {...out, kind, at: Date.now()};
}
// vorausdenken, damit Antippen sofort etwas Eigenes bringt (eine KI braucht ein paar Sekunden)
async function fill() {
  if (filling || !ready() || queue.length >= 2) return;
  filling = true;
  try { const l = await line('tap'); if (l) queue.push(l); }
  catch (err) { lastError = err.message; }
  finally { filling = false; }
}
function next() {
  queue = queue.filter(q => Date.now() - q.at < 40 * 60000);   // zu alte Gedanken passen nicht mehr zur Uhrzeit
  const l = queue.shift();
  setTimeout(fill, 500);
  if (l) rememberSaid(l.text);
  return l || null;
}
// von selbst: Rotor schaut sich die Lage an und entscheidet, ob er etwas sagt
async function think() {
  if (!ready()) return null;
  const sit = await situation();
  const prompt = 'Das ist gerade los:\n' + sit + '\n\nDu darfst jetzt von dir aus etwas sagen, musst aber nicht. Überlege selbst: Gibt es etwas Passendes, Hilfreiches, Lustiges oder Interessantes ' +
    '(z. B. zu Pauls Programm, einer Schlagzeile, der Uhrzeit, einer Pause, einer Erinnerung oder zu dem, was du über ihn weißt)? ' +
    'Wenn ja, antworte nur mit dem Satz. Wenn nicht, antworte nur mit einem Bindestrich: -\n' +
    'Willst du dabei etwas tun, setz eins davon an den Anfang: [tanzen], [sport], [freuen].';
  const out = parse(await ask(persona(), [{role: 'user', content: prompt}], {max: 150}));
  if (out) { rememberSaid(out.text); dayLog().said++; saveMem(); }
  return out;
}
// Programm gewechselt: ein eigener Satz dazu (sonst der eingebaute aus apps.js)
async function onApp(name) {
  if (!ready()) return null;
  const out = parse(await ask(persona(), [{role: 'user', content: `Paul hat gerade „${name}“ geöffnet. Sag einen kurzen, passenden Satz dazu (witzig oder hilfreich).`}], {max: 100}));
  if (out) rememberSaid(out.text);
  return out;
}

/* ---------- Chat (das Chat-Fenster mit der Web-App fragt hier) ---------- */
let sinceLearn = 0;
async function chat(messages, extra = '', {voice = false} = {}) {
  messages = (Array.isArray(messages) ? messages : []).filter(m => m && (m.role === 'user' || m.role === 'assistant') && m.content).map(m => ({role: m.role, content: String(m.content).slice(0, 4000)})).slice(-12);
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length) throw new Error('keine Frage');
  const system = persona((voice ? 'Paul spricht gerade mit dir über das Mikrofon, du antwortest mit deiner Stimme: kurz und natürlich, ein bis drei Sätze, keine Emojis, keine Links. Was er sagt, kommt aus der Spracherkennung und kann kleine Hörfehler haben.'
    : 'Paul schreibt dir gerade im Chat. Hier darfst du ausführlicher antworten (bis zu acht Sätze).') + ' Hat er dir etwas über sich erzählt, freu dich darüber.' +
    (extra ? '\n\nAus der Web-App (Gedächtnis und Notizen):\n' + String(extra).slice(0, 3000) : ''));
  const text = await ask(system, messages, {max: 700});
  const q = messages.at(-1).content;
  mem.talk.push({q: q.slice(0, 300), a: text.slice(0, 300), at: Date.now()}); mem.talk = mem.talk.slice(-MAX_TALK);
  dayLog().talks++; saveMem();
  if (getSettings().brainLearn !== false && ++sinceLearn >= 3) { sinceLearn = 0; learn().catch(() => {}); }
  return {text, provider: PROVIDERS[cfg().provider].short};
}
// selbst lernen: aus den letzten Gesprächen dauerhafte Dinge über Paul herausziehen
async function learn() {
  const talk = mem.talk.slice(-8).map(t => `Paul: ${t.q}\nRotor: ${t.a}`).join('\n');
  if (!talk) return 0;
  const known = mem.facts.slice(-40).map(f => '• ' + f.t).join('\n') || '(noch nichts)';
  const out = await ask('Du hilfst einem kleinen Roboter, sich Dinge über seinen Menschen Paul zu merken. Antworte nur mit Zeilen, jede beginnt mit „- “, oder nur mit „-“, wenn es nichts Neues gibt.',
    [{role: 'user', content: `Schon bekannt:\n${known}\n\nLetzte Gespräche:\n${talk}\n\nWelche NEUEN, dauerhaften Dinge über Paul (Vorlieben, Familie, Arbeit, Hobbys, Pläne, Wünsche) stehen in den Gesprächen? ` +
      'Kurz, in der dritten Person („Paul mag …“). Keine Fragen, nichts Vorübergehendes, nichts Erfundenes. Höchstens drei.'}], {max: 200});
  let n = 0;
  for (const l of out.split('\n')) { const t = l.replace(/^\s*[-•*]\s*/, '').trim(); if (t && t !== '-' && /paul/i.test(t) && addFact(t, 'gelernt')) n++; }
  if (n) logFn('Gehirn hat gelernt:', n);
  return n;
}

/* ---------- Zustand für die Einstellungen ---------- */
async function status() {
  const c = cfg();
  const out = {on: c.on, provider: c.provider, name: PROVIDERS[c.provider].name, ok: false, models: [], model: c.model, msg: '', facts: mem.facts, talks: mem.talk.length};
  try {
    if (c.provider === 'ollama') { out.models = await ollamaModels(c); out.model = c.model || (out.models.length ? await pickOllama(c) : ''); out.ok = out.models.length > 0; out.msg = out.ok ? `Ollama läuft, ${out.models.length} Modell(e).` : 'Ollama läuft, aber es ist noch kein Modell installiert.'; }
    else if (!c.key) out.msg = 'Es fehlt noch der Schlüssel.';
    else if (c.provider === 'openai') { const d = await call('https://api.openai.com/v1/models', {headers: {authorization: 'Bearer ' + c.key}, ms: 10000}); out.models = (d.data || []).map(m => m.id).filter(id => /^(gpt|o\d|chatgpt)/.test(id) && !/(audio|realtime|tts|transcribe|image|search|embedding)/.test(id)).sort().reverse(); out.ok = true; out.msg = 'Schlüssel passt.'; }
    else if (c.provider === 'grok') { const d = await call('https://api.x.ai/v1/models', {headers: {authorization: 'Bearer ' + c.key}, ms: 10000}); out.models = (d.data || []).map(m => m.id).filter(id => /^grok/.test(id) && !/(imagine|image|voice|transcribe|embed|vision)/.test(id)).sort().reverse(); out.ok = true; out.msg = 'Schlüssel passt.'; }
    else { const d = await call('https://api.anthropic.com/v1/models?limit=100', {headers: {'x-api-key': c.key, 'anthropic-version': '2026-10-21'}, ms: 10000}); out.models = (d.data || []).map(m => m.id); out.ok = true; out.msg = 'Schlüssel passt.'; }
  } catch (err) { out.msg = c.provider === 'ollama' ? 'Ollama ist nicht erreichbar (' + err.message + '). Ist es installiert und gestartet?' : err.message; }
  if (lastError && !out.ok) out.msg += ' Letzter Fehler: ' + lastError;
  out.model ||= PROVIDERS[c.provider].model || '';
  return out;
}
function forgetFact(i) { if (i === 'all') mem.facts = []; else mem.facts.splice(+i, 1); saveMem(); }
function reset() { queue = []; ollamaModel = ''; lastError = ''; }   // neue Einstellungen

function init({settings, dir, log, idle}) {
  getSettings = settings; dataDir = dir; logFn = log || logFn; getIdle = idle || getIdle;
  loadMem();
}
module.exports = {init, ready, next, fill, think, onApp, chat, learn, status, addFact, forgetFact, noteApp, reset, line, PROVIDERS, STYLES,
  lastError: () => lastError, lastOk: () => lastOkAt};
