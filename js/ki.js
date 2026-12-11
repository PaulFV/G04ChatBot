/* G04ChatBot – KI für Antworten und Suche: Claude (Anthropic), ChatGPT (OpenAI), Grok (xAI) oder lokal Ollama.
   Dein eigener Schlüssel bleibt nur in diesem Browser und geht nur an den gewählten Anbieter.
   Es gibt keinen Server dazwischen: der Browser fragt den Anbieter direkt. */
const KI_PROVIDERS = {
  claude: {name: 'Claude (Anthropic)', short: 'Claude', model: 'claude-opus-5-5', key: true, search: true},
  openai: {name: 'ChatGPT (OpenAI)', short: 'ChatGPT', model: '', key: true, search: false},
  grok: {name: 'Grok (xAI)', short: 'Grok', model: 'grok-4.7', key: true, search: false},
  ollama: {name: 'Ollama (lokal auf deinem Rechner)', short: 'Ollama', model: '', key: false, search: false},
};
const KI_OLLAMA_URL = 'http://localhost:11434';
const KI_HISTORY = 10;      // so viele letzte Chatnachrichten bekommt die KI als Zusammenhang
const KI_TIMEOUT_MS = 90000;

const kiSettings = () => {
  const s = rotorSettings();
  return {on: !!s.ki, provider: KI_PROVIDERS[s.kiProvider] ? s.kiProvider : 'claude', mode: s.kiMode || 'fallback', search: s.kiSearch !== false,
    key: (store.get('kiKeys', {}) || {})[s.kiProvider || 'claude'] || '', model: (s.kiModels || {})[s.kiProvider || 'claude'] || '', ollamaUrl: (s.kiOllama || KI_OLLAMA_URL).replace(/\/+$/, '')};
};
// Läuft die Web-App im Chat-Fenster des Windows-Rotors und hat der ein Gehirn, denkt sie mit dessen KI (Ollama/ChatGPT/Claude/Grok, eingestellt dort)
const kiDesk = () => { try { return !!window.rotorDesk?.brainOn?.(); } catch { return false; } };
const kiOwnReady = () => { const k = kiSettings(); return k.on && (!KI_PROVIDERS[k.provider].key || !!k.key); };
const kiReady = () => kiDesk() || kiOwnReady();
// Gehirn-Modus: Rotor fragt die KI bei allen offenen Fragen UND denkt sich seine Sprüche selbst aus (brain.js)
const kiBrain = () => kiDesk() || (kiOwnReady() && kiSettings().mode === 'brain');
const kiModelOf = k => k.model || KI_PROVIDERS[k.provider].model;

function kiSystem() {
  const now = new Date();
  return 'Du bist Rotor, ein kleiner, freundlicher Roboter in der Web-App G04ChatBot von Paul FV. ' +
    'Antworte auf Deutsch, kurz und verständlich: meist zwei bis vier Sätze, höchstens acht. Kein Markdown, keine Überschriften, keine Tabellen; ' +
    'Aufzählungen nur mit „• “ am Zeilenanfang. Sei herzlich und ab und zu ein bisschen witzig, aber erfinde keine Fakten. ' +
    'Weißt du etwas nicht sicher, sag es. Heute ist ' + now.toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}) +
    ', es ist ' + now.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'}) + ' Uhr.';
}
// Der Zusammenhang: die letzten Nachrichten aus dem Chat (ohne „Ich schaue nach …“)
function kiHistory(question) {
  const lines = [...$('chatLog').children].filter(el => !el.classList.contains('wait'))
    .map(el => ({role: el.classList.contains('me') ? 'user' : 'assistant', content: el.textContent})).slice(-KI_HISTORY);
  if (!lines.length || lines.at(-1).role !== 'user' || lines.at(-1).content !== question) lines.push({role: 'user', content: question});
  while (lines.length && lines[0].role !== 'user') lines.shift();   // muss mit einer Frage anfangen
  // gleiche Rollen hintereinander zusammenfassen (Claude verlangt den Wechsel)
  return lines.reduce((out, m) => { if (out.at(-1)?.role === m.role) out.at(-1).content += '\n' + m.content; else out.push({...m}); return out; }, []);
}
async function kiFetch(url, options) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), KI_TIMEOUT_MS);
  try {
    const r = await fetch(url, {...options, signal: ctl.signal, referrerPolicy: 'no-referrer'});
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(kiErrorText(r.status, data));
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('die KI hat zu lange gebraucht');
    if (err instanceof TypeError) throw new Error(url.includes('api.x.ai') ? 'keine Verbindung (bist du online? Falls Grok Anfragen direkt aus dem Browser nicht erlaubt: im Windows-Rotor geht es über „🧠 Gehirn“)'
      : 'keine Verbindung (bist du online? Bei Ollama: läuft es und ist OLLAMA_ORIGINS gesetzt?)');
    throw err;
  } finally { clearTimeout(timer); }
}
function kiErrorText(status, data) {
  const msg = data?.error?.message || data?.error || '';
  if (status === 401 || status === 403) return 'der Schlüssel stimmt nicht oder hat keine Berechtigung';
  if (status === 404) return 'dieses Modell gibt es dort nicht' + (msg ? ` (${msg})` : '');
  if (status === 429) return 'zu viele Anfragen oder kein Guthaben mehr';
  if (status >= 500) return 'der Anbieter hat gerade Probleme';
  return msg ? String(msg).slice(0, 160) : 'Fehler ' + status;
}

/* ---------- Die vier Anbieter ---------- */
async function kiClaude(k, messages, system = kiSystem()) {
  const body = {model: kiModelOf(k), max_tokens: 2000, system, messages, output_config: {effort: 'low'}, fallbacks: 'default'};
  if (k.search) body.tools = [{type: 'web_search_20260209', name: 'web_search', max_uses: 3}];
  const headers = {'content-type': 'application/json', 'x-api-key': k.key, 'anthropic-version': '2026-10-21',
    'anthropic-dangerous-direct-browser-access': 'true', 'anthropic-beta': 'server-side-fallback-2026-07-01'};
  let data = await kiFetch('https://api.anthropic.com/v1/messages', {method: 'POST', headers, body: JSON.stringify(body)});
  // eine lange Suche kann pausieren: dann einmal weitermachen lassen
  if (data.stop_reason === 'pause_turn') {
    body.messages = [...messages, {role: 'assistant', content: data.content}];
    data = await kiFetch('https://api.anthropic.com/v1/messages', {method: 'POST', headers, body: JSON.stringify(body)});
  }
  if (data.stop_reason === 'refusal') return 'Dazu möchte ich lieber nichts sagen. Frag mich gern etwas anderes.';
  const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
  const searched = (data.content || []).some(b => b.type === 'server_tool_use');
  return text ? {text, searched} : null;
}
async function kiOpenAI(k, messages, system = kiSystem()) {
  const data = await kiFetch('https://api.openai.com/v1/chat/completions', {method: 'POST',
    headers: {'content-type': 'application/json', authorization: 'Bearer ' + k.key},
    body: JSON.stringify({model: kiModelOf(k) || 'gpt-4o-mini', messages: [{role: 'system', content: system}, ...messages]})});
  const text = data.choices?.[0]?.message?.content?.trim();
  return text ? {text} : null;
}
// Grok spricht dieselbe Sprache wie ChatGPT, nur bei xAI
async function kiGrok(k, messages, system = kiSystem()) {
  const data = await kiFetch('https://api.x.ai/v1/chat/completions', {method: 'POST',
    headers: {'content-type': 'application/json', authorization: 'Bearer ' + k.key},
    body: JSON.stringify({model: kiModelOf(k), messages: [{role: 'system', content: system}, ...messages]})});
  const text = data.choices?.[0]?.message?.content?.trim();
  return text ? {text} : null;
}
async function kiOllama(k, messages, system = kiSystem()) {
  if (!kiModelOf(k)) throw new Error('wähle in den Einstellungen ein Ollama-Modell („Modelle laden“)');
  const data = await kiFetch(k.ollamaUrl + '/api/chat', {method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({model: kiModelOf(k), stream: false, messages: [{role: 'system', content: system}, ...messages]})});
  const text = data.message?.content?.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  return text ? {text} : null;
}
const kiAskOf = provider => ({claude: kiClaude, openai: kiOpenAI, grok: kiGrok, ollama: kiOllama})[provider];
// Antwort aufräumen: Markdown weg, damit es in der Blase und beim Vorlesen gut aussieht
const kiTidy = text => text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ')
  .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)').replace(/\n{3,}/g, '\n\n').trim();

async function kiAsk(question) {
  if (kiDesk()) {   // das Gehirn des Windows-Rotors (mit seinem Gedächtnis; dazu das Gedächtnis der Web-App)
    const r = await window.rotorDesk.brainChat(kiHistory(question), typeof memForKi === 'function' ? memForKi() : '');
    if (r?.error) throw new Error(r.error);
    return r?.text ? `${kiTidy(r.text)}\n\n🧠 Rotors Gehirn (${r.provider})` : null;
  }
  const k = kiSettings();
  const answer = await kiAskOf(k.provider)(k, kiHistory(question));
  if (!answer) return null;
  return `${kiTidy(answer.text)}\n\n🤖 ${KI_PROVIDERS[k.provider].short}${answer.searched ? ' mit Websuche' : ''}`;
}
// Modelle des Anbieters holen (für die Auswahl in den Einstellungen)
async function kiModels(k = kiSettings()) {
  if (k.provider === 'ollama') return ((await kiFetch(k.ollamaUrl + '/api/tags', {})).models || []).map(m => m.name);
  if (!k.key) throw new Error('erst den Schlüssel eintragen');
  if (k.provider === 'claude') {
    const data = await kiFetch('https://api.anthropic.com/v1/models?limit=100', {headers: {'x-api-key': k.key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true'}});
    return (data.data || []).map(m => m.id);
  }
  if (k.provider === 'grok') {
    const data = await kiFetch('https://api.x.ai/v1/models', {headers: {authorization: 'Bearer ' + k.key}});
    return (data.data || []).map(m => m.id).filter(id => /^grok/.test(id) && !/(imagine|image|voice|transcribe|embed|vision)/.test(id)).sort().reverse();
  }
  const data = await kiFetch('https://api.openai.com/v1/models', {headers: {authorization: 'Bearer ' + k.key}});
  return (data.data || []).map(m => m.id).filter(id => /^(gpt|o\d|chatgpt)/.test(id) && !/(audio|realtime|tts|transcribe|image|search|embedding)/.test(id)).sort().reverse();
}

/* ---------- Andocken an den Chat ----------
   „Nur wenn Rotor nichts weiß“: nach Wikipedia. „Alle Fragen“: vor Wikipedia (Befehle wie Kino, Karte, Witze bleiben bei Rotor). */
const kiSource = async question => {
  if (!kiReady()) return null;
  try { return await kiAsk(question); }
  catch (err) { return `Die KI (${kiDesk() ? 'Rotors Gehirn' : KI_PROVIDERS[kiSettings().provider].short}) hat nicht geantwortet: ${err.message}.`; }
};
const kiAll = () => kiBrain() || kiSettings().mode === 'all';
const kiFirst = async question => kiAll() ? kiSource(question) : null;
const kiLast = async question => !kiAll() ? kiSource(question) : null;
chatExtraSources.splice(chatExtraSources.length - 1, 0, kiFirst);   // vor Wikipedia (Wikipedia ist die letzte Quelle)
chatExtraSources.push(kiLast);
chatExtraSources.push(wikiFallback);   // ganz zum Schluss: weiß niemand etwas, schaut Rotor bei Wikipedia nach
