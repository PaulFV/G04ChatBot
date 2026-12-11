/* Einstellungen der Desktop-App: jede Änderung wird sofort gespeichert */
let s = window.desk.settings();
const DAYS = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
const KINDS = [['jokes', '😂 Witze'], ['cool', '😎 Coole Sprüche'], ['wisdom', '🦉 Weisheiten'], ['motivation', '💪 Motivation'], ['dry', '🧊 Kurz & trocken']];
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
let savedTimer = 0;
async function save(patch) {
  s = {...s, ...patch};
  s = await window.desk.save(patch);
  document.getElementById('saved').textContent = '✓ Gespeichert';
  clearTimeout(savedTimer); savedTimer = setTimeout(() => { document.getElementById('saved').textContent = ''; }, 1500);
  draw();
}
function draw() {
  document.querySelectorAll('[data-k]').forEach(el => { const v = s[el.dataset.k]; if (el.type === 'checkbox') el.checked = el.hasAttribute('data-inv') ? !v : !!v; else el.value = v; });
  document.body.classList.toggle('is-always', s.when === 'always');
  document.getElementById('days').innerHTML = DAYS.map(([d, n]) => `<label><input type="checkbox" data-day="${d}"${s.days.includes(d) ? ' checked' : ''}>${n}</label>`).join('');
  document.getElementById('kinds').innerHTML = KINDS.map(([k, n]) => `<label><input type="checkbox" data-kind="${k}"${s.kinds[k] !== false ? ' checked' : ''}>${n}</label>`).join('');
  document.getElementById('remList').innerHTML = s.reminders.length ? s.reminders.map((r, i) => `<div class="item"><span><b>${esc(r.time)}</b> ${esc(r.text)}</span><button type="button" data-del-rem="${i}" aria-label="Löschen">✕</button></div>`).join('') : '<p class="hint">Noch keine Erinnerungen.</p>';
  document.getElementById('phList').innerHTML = s.ownPhrases.length ? s.ownPhrases.map((p, i) => `<div class="item"><span>${esc(p)}</span><button type="button" data-del-ph="${i}" aria-label="Löschen">✕</button></div>`).join('') : '<p class="hint">Noch keine eigenen Sätze.</p>';
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.k) {
    let v = el.type === 'checkbox' ? (el.hasAttribute('data-inv') ? !el.checked : el.checked) : el.value;
    if (el.hasAttribute('data-num')) v = Math.max(+el.min || 0, Math.min(+el.max || 9999, Math.round(+v) || 0));
    return save({[el.dataset.k]: v});
  }
  if (el.dataset.day) { const d = +el.dataset.day; return save({days: el.checked ? [...new Set([...s.days, d])] : s.days.filter(x => x !== d)}); }
  if (el.dataset.kind) return save({kinds: {...s.kinds, [el.dataset.kind]: el.checked}});
});
document.addEventListener('click', e => {
  const r = e.target.closest('[data-del-rem]'), p = e.target.closest('[data-del-ph]'), t = e.target.closest('[data-test]');
  if (r) save({reminders: s.reminders.filter((_, i) => i !== +r.dataset.delRem)});
  if (p) save({ownPhrases: s.ownPhrases.filter((_, i) => i !== +p.dataset.delPh)});
  if (t) window.desk.test(t.dataset.test);
});
document.getElementById('remForm').addEventListener('submit', e => {
  e.preventDefault();
  const time = document.getElementById('remTime').value, text = document.getElementById('remText').value.trim();
  if (!time || !text) return;
  save({reminders: [...s.reminders, {time, text}].sort((a, b) => a.time.localeCompare(b.time))});
  document.getElementById('remText').value = '';
});
document.getElementById('phForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = document.getElementById('phText').value.trim();
  if (text && !s.ownPhrases.includes(text)) save({ownPhrases: [...s.ownPhrases, text]});
  document.getElementById('phText').value = '';
});
draw();

// Eigene Sätze als CSV (für Excel: Semikolon, UTF-8 mit BOM), wie in der Web-App
const csvCell = v => /[;"\n\r,]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
function csvParse(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/)[0] || '', sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : first.includes('\t') ? '\t' : ',';
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean));
}
const phHint = t => { document.getElementById('phHint').textContent = t; };
document.getElementById('phCsvOut').addEventListener('click', () => {
  if (!s.ownPhrases.length) return phHint('Noch keine eigenen Sätze zum Speichern.');
  const text = '\uFEFF' + [['Satz'], ...s.ownPhrases.map(p => [p])].map(r => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([text], {type: 'text/csv;charset=utf-8'}));
  const a = Object.assign(document.createElement('a'), {href: url, download: `G04-Rotor-Saetze-${new Date().toISOString().slice(0, 10)}.csv`});
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  phHint(`${s.ownPhrases.length} Sätze als CSV gespeichert.`);
});
document.getElementById('phCsvIn').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const add = [];
    csvParse(await file.text()).forEach((r, i) => {
      const t = (r[0] || '').slice(0, 160);
      if (!t || (i === 0 && /^(satz|saetze|sätze|text|spruch)/i.test(t) && t.length < 12)) return;
      if (!s.ownPhrases.includes(t) && !add.includes(t)) add.push(t);
    });
    if (add.length) await save({ownPhrases: [...s.ownPhrases, ...add]});
    phHint(add.length ? `${add.length} neue Sätze geladen.` : 'Keine neuen Sätze in der Datei.');
  } catch { phHint('Die Datei ließ sich nicht lesen.'); }
});

// Übersetzen (über die App, die Seite selbst geht nicht ins Internet)
const tr = id => document.getElementById(id);
// die Android-App hat (noch) kein Übersetzen und keine Dateien: dort ausblenden
if (!window.desk.translate) { tr('translate').hidden = true; tr('phCsvOut').parentElement.hidden = true; tr('phHint').hidden = true; }
// oben die feste Zielsprache (gilt auch für Rechtsklick → Übersetzen), unten im Feld nur für dieses Mal
tr('trTo2').value = s.trTo || 'auto';
tr('trTo').addEventListener('change', e => { tr('trTo2').value = e.target.value; });
tr('trSwap').addEventListener('click', () => {
  const f = tr('trFrom').value, t = tr('trTo2').value;
  tr('trFrom').value = t === 'auto' ? 'auto' : t; tr('trTo2').value = f === 'auto' ? 'auto' : f;
});
async function trGo() {
  const text = tr('trText').value.trim();
  if (!text) return tr('trText').focus();
  tr('trGo').disabled = true; tr('trOut').hidden = false; tr('trOut').textContent = 'Ich übersetze …';
  const r = await window.desk.translate(text, tr('trFrom').value, tr('trTo2').value).catch(err => ({error: err.message}));
  tr('trGo').disabled = false;
  if (r.error) { tr('trOut').textContent = '⚠️ ' + r.error; tr('trCopy').hidden = tr('trSpeak').hidden = true; return; }
  tr('trOut').textContent = r.out + (r.cut ? '\n(Nur die ersten 480 Zeichen.)' : '');
  tr('trOut').dataset.out = r.out; tr('trOut').dataset.lang = r.to;
  tr('trCopy').hidden = tr('trSpeak').hidden = false;
}
tr('trGo').addEventListener('click', trGo);
tr('trText').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || !e.shiftKey)) { e.preventDefault(); trGo(); } });
tr('trCopy').addEventListener('click', () => navigator.clipboard.writeText(tr('trOut').dataset.out || '').then(() => { tr('trCopy').textContent = '✓ Kopiert'; setTimeout(() => { tr('trCopy').textContent = '📋 Kopieren'; }, 1500); }).catch(() => {}));
tr('trSpeak').addEventListener('click', () => {
  const lang = tr('trOut').dataset.lang || 'en', u = new SpeechSynthesisUtterance((tr('trOut').dataset.out || '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu, ' '));   // Icons nicht vorlesen
  const v = speechSynthesis.getVoices().find(x => x.lang.toLowerCase().startsWith(lang));
  u.lang = v?.lang || lang; if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
});
window.desk.on?.('goto', id => { const sec = document.getElementById(id); if (!sec) return; if (sec.classList.contains('folded')) sec.querySelector('h2')?.click(); sec.scrollIntoView({behavior: 'smooth'}); if (id === 'translate') setTimeout(() => tr('trText').focus(), 300); });

// Stimmen: die deutschen Windows-Stimmen zur Auswahl, mit Probe (gleiche Rechnung wie in rotor-sound.js)
function drawVoices() {
  const pick = document.getElementById('voicePick');
  if (!pick || !window.speechSynthesis) return;
  const list = speechSynthesis.getVoices().filter(v => v.localService && /^de([-_]|$)/i.test(v.lang));
  const title = v => v.name.replace(/^Microsoft /, '').replace(/ - German.*$/, '').replace(/ \((German|Deutsch).*\)$/, '');
  pick.innerHTML = '<option value="">Automatisch (männlich bevorzugt)</option>' + list.map(v => `<option value="${esc(v.name)}">${esc(title(v))}</option>`).join('');
  pick.value = list.some(v => v.name === s.voiceName) ? s.voiceName : '';
}
if (window.speechSynthesis) { speechSynthesis.addEventListener?.('voiceschanged', drawVoices); drawVoices(); }
function tryVoice() {
  if (!window.speechSynthesis) return;
  const list = speechSynthesis.getVoices().filter(v => v.localService && /^de([-_]|$)/i.test(v.lang));
  const v = list.find(x => x.name === s.voiceName) || list.find(x => /stefan|conrad|florian|killian/i.test(x.name)) || list[0];
  const u = new SpeechSynthesisUtterance('Hallo, ich bin Rotor! So klinge ich.');
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'de-DE';
  u.rate = 1.02 * (parseFloat(s.voiceRate) || 1);
  u.pitch = parseFloat(s.voicePitch) > 0 ? parseFloat(s.voicePitch) : (v && (v.name === s.voiceName || /stefan|conrad|florian|killian|bernd|klaus|jonas|martin|markus/i.test(v.name)) ? 1 : .75);
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
document.getElementById('voiceTry')?.addEventListener('click', tryVoice);
document.addEventListener('change', e => { if (['voiceName', 'voicePitch', 'voiceRate'].includes(e.target.dataset?.k)) setTimeout(tryVoice, 150); });

// Abschnitte auf- und zuklappen (Überschrift antippen); der erste ist offen, gemerkt wird es in diesem Browser
function makeFoldable(sections, storeKey) {
  let open = {};
  try { open = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch { /* egal */ }
  sections.forEach((sec, i) => {
    const h = sec.querySelector("h2");
    if (!h || h.dataset.fold) return;
    const name = (h.childNodes[0]?.textContent || h.textContent).trim();
    h.dataset.fold = "1"; h.tabIndex = 0; h.setAttribute("role", "button");
    const set = on => { sec.classList.toggle("folded", !on); h.setAttribute("aria-expanded", String(on)); };
    set(name in open ? open[name] : i === 0);
    const flip = () => { const on = sec.classList.contains("folded"); set(on); open[name] = on; try { localStorage.setItem(storeKey, JSON.stringify(open)); } catch { /* egal */ } };
    h.addEventListener("click", flip);
    h.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  });
}
makeFoldable([...document.querySelectorAll("section")], "g04rotor.settingsOpen");

/* ---------- 🧠 Gehirn: welche KI, Schlüssel (verschlüsselt in der App, nie in dieser Seite), Modell, Gedächtnis ---------- */
const br = id => document.getElementById(id);
const BRAIN_HELP = {
  ollama: 'Kostenlos und privat: Ollama läuft auf deinem PC, nichts geht ins Internet. So geht es: 1. ollama.com/download → für Windows laden und installieren. 2. Eingabeaufforderung öffnen (Windows-Taste, „cmd“) und eintippen: <code>ollama pull gemma4</code> (etwa 10 GB; für schwächere PCs <code>ollama pull gemma4:e2b</code>). 3. Hier auf „🔄 Prüfen“. Ollama startet danach mit Windows von selbst. Ohne Grafikkarte braucht eine Antwort ein paar Sekunden – Rotor denkt darum im Voraus.',
  openai: 'Schlüssel unter platform.openai.com → API keys (braucht Guthaben). Ein Spruch kostet nur Bruchteile eines Cents. Was Rotor fragt (mit dem, was er über dich weiß), geht an OpenAI.',
  grok: 'Schlüssel unter console.x.ai → API Keys (braucht Guthaben). Standard ist grok-4.7. Ein Spruch kostet nur Bruchteile eines Cents. Was Rotor fragt (mit dem, was er über dich weiß), geht an xAI.',
  claude: 'Schlüssel unter console.anthropic.com → API Keys (braucht Guthaben). Standard ist Claude Opus 5.5, das klügste; viel günstiger ist „claude-haiku-5-5“ (unten bei Modell). Was Rotor fragt (mit dem, was er über dich weiß), geht an Anthropic.',
};
let brainInfo = null, brainSpeech = {};
window.desk.speechMode?.().then(m => { brainSpeech = m || {}; drawBrain(false); }).catch(() => {});
async function drawBrain(check = true) {
  if (!br('brain')) return;
  const p = s.brainProvider || 'ollama';
  br('brainKeyRow').hidden = p === 'ollama';
  br('brainUrlRow').hidden = p !== 'ollama';
  br('brainUrl').value = s.brainOllama || '';
  br('brainKey').value = '';
  br('brainKey').placeholder = s.brainKeysSet?.[p] ? '•••• gespeichert (neu einfügen ändert, leer + Speichern löscht)' : 'API-Schlüssel einfügen';
  br('brainHelp').innerHTML = BRAIN_HELP[p];
  br('brainHelp').className = 'hint brainhelp';
  const whisper = s.hearWith === 'whisper';
  br('hearKeyRow').hidden = !whisper;
  br('hearKey').value = '';
  br('hearKey').placeholder = s.brainKeysSet?.openai ? '•••• gespeichert (gleicher wie bei ChatGPT)' : 'sk-… (von platform.openai.com)';
  br('hearHelp').innerHTML = whisper
    ? 'Whisper versteht frei gesprochenes Deutsch sehr gut. Rotor nimmt auf, bis du eine Sekunde still bist, und schickt die Aufnahme an OpenAI (kostet etwa 0,3 Cent pro Minute). Braucht einen ChatGPT-Schlüssel mit Guthaben.'
    : (brainSpeech.mode ? (brainSpeech.mode === 'modern' ? '✅ Zuletzt lief die gute Windows-Erkennung. ' : '⚠️ Zuletzt lief die alte Windows-Erkennung (ungenau)' + (brainSpeech.why ? ': ' + esc(brainSpeech.why.slice(0, 140)) : '') + '. ') : '') + 'Rotor nimmt zuerst die gute Windows-Spracherkennung (wie bei Win+H). Dafür muss in Windows an sein: Einstellungen → Datenschutz und Sicherheit → Spracherkennung → <b>Online-Spracherkennung</b>. Sonst nimmt er die alte, die ohne Sprachtraining oft falsch versteht. Versteht er dich trotzdem schlecht: „Whisper“ wählen.';
  if (!check) return;
  br('brainState').className = 'hint'; br('brainState').textContent = s.brain ? 'Ich prüfe die KI …' : 'Das Gehirn ist aus: Rotor sagt seine eingebauten Sprüche.';
  if (!s.brain) return drawFacts(await window.desk.brainStatus());
  const info = brainInfo = await window.desk.brainStatus();
  if ((s.brainProvider || 'ollama') !== info.provider) return;
  br('brainState').className = 'hint ' + (info.ok ? 'ok' : 'bad');
  br('brainState').textContent = (info.ok ? '✅ ' : '⚠️ ') + info.msg + (info.ok && info.model ? ' Modell: ' + info.model + '.' : '');
  const chosen = (s.brainModels || {})[p] || '';
  const list = [...new Set([...(chosen ? [chosen] : []), ...info.models, ...(p === 'claude' ? ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'] : p === 'openai' ? ['gpt-4o-mini'] : p === 'grok' ? ['grok-4.7'] : [])])];
  br('brainModel').innerHTML = `<option value="">Automatisch${info.model && !chosen ? ' (' + esc(info.model) + ')' : ''}</option>` + list.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
  br('brainModel').value = chosen;
  drawFacts(info);
}
function drawFacts(info) {
  const facts = info?.facts || [];
  br('factList').innerHTML = facts.length ? facts.map((f, i) => `<div class="item"><span>${esc(f.t)}<span class="src">${f.src === 'gelernt' ? '🧠 selbst gelernt' : ''}</span></span><button type="button" data-del-fact="${i}" aria-label="Vergessen">✕</button></div>`).join('')
    : '<p class="hint">Noch nichts. Schreib hier etwas über dich – oder erzähl es ihm im Chat, dann merkt er es sich selbst.</p>';
}
if (window.desk.brainStatus) {
  drawBrain();
  br('brainProvider').addEventListener('change', () => setTimeout(() => drawBrain(), 200));
  document.querySelector('[data-k="brain"]').addEventListener('change', () => setTimeout(() => drawBrain(), 200));
  br('brainRefresh').addEventListener('click', () => drawBrain());
  br('brainKeySave').addEventListener('click', async () => {
    s = await window.desk.brainKey(s.brainProvider || 'ollama', br('brainKey').value);
    drawBrain();
  });
  br('brainKey').addEventListener('keydown', e => { if (e.key === 'Enter') br('brainKeySave').click(); });
  br('hearWith').addEventListener('change', () => setTimeout(() => drawBrain(false), 200));
  br('hearKeySave').addEventListener('click', async () => { s = await window.desk.brainKey('openai', br('hearKey').value); drawBrain(false); br('hearHelp').textContent = s.brainKeysSet?.openai ? '✓ Schlüssel gespeichert.' : 'Schlüssel gelöscht.'; });
  br('brainUrl').addEventListener('change', e => save({brainOllama: e.target.value.trim().slice(0, 200)}).then(() => drawBrain()));
  br('brainModel').addEventListener('change', e => save({brainModels: {...(s.brainModels || {}), [s.brainProvider || 'ollama']: e.target.value}}).then(() => drawBrain()));
  br('factForm').addEventListener('submit', async e => {
    e.preventDefault();
    const t = br('factText').value.trim();
    if (t) await window.desk.brainFact(t);
    br('factText').value = '';
    drawFacts(await window.desk.brainStatus().catch(() => null) || brainInfo);
  });
  br('factList').addEventListener('click', async e => {
    const b = e.target.closest('[data-del-fact]');
    if (!b) return;
    await window.desk.brainForget(+b.dataset.delFact);
    drawFacts(await window.desk.brainStatus());
  });
  br('factsClear').addEventListener('click', async () => { await window.desk.brainForget('all'); drawFacts(await window.desk.brainStatus()); br('brainOut').textContent = 'Rotor hat alles über dich vergessen.'; });
  const tryBrain = async what => {
    br('brainOut').textContent = what === 'think' ? '💭 Rotor schaut sich um und denkt nach …' : '💬 Rotor denkt sich etwas aus …';
    const t = await window.desk.brainTest(what).catch(err => ({error: err.message}));
    br('brainOut').textContent = t.error ? '⚠️ ' + t.error : t.text ? '🤖 ' + t.text : '🤖 (Rotor hat entschieden, gerade nichts zu sagen.)';
  };
  br('brainLine').addEventListener('click', () => tryBrain('line'));
  br('brainThinkNow').addEventListener('click', () => tryBrain('think'));
} else if (br('brain')) br('brain').hidden = true;   // Android: (noch) kein Gehirn
