/* G04ChatBot – gleiches Gedächtnis auf allen Geräten.
   Abgleich über ein privates (geheimes) GitHub-Gist in DEINEM GitHub-Konto. Der Schlüssel (Token mit Recht „gist“)
   bleibt nur in diesem Browser. Auf jedem Gerät denselben Schlüssel eintragen: Rotor findet das Gist von selbst.
   Abgeglichen wird: eigene Sätze und Antworten, Gelerntes, was du ihm gesagt hast, Lieblingsthemen, Tagebuch, 👎-Sprüche, Musik-Links. */

const SYNC_FILE = 'g04chatbot-gedaechtnis.json';
const SYNC_KEYS = ['ownPhrases', 'ownAnswers', 'learned', 'learnFacts', 'learnTopics', 'sayingsBad', 'diary', 'musicLinks'];
const syncToken = () => store.get('syncToken', '') || '';
const syncApi = (path, opt = {}) => fetch('https://api.github.com' + path, {...opt, headers: {Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + syncToken(), ...(opt.body ? {'Content-Type': 'application/json'} : {})}});

// Zusammenführen: nichts geht verloren, bei gleichen Einträgen gewinnt der neuere
const byKey = (a, b, key, newer) => { const m = new Map(); [...(a || []), ...(b || [])].forEach(x => { const k = key(x), o = m.get(k); if (!o || newer(x, o)) m.set(k, x); }); return [...m.values()]; };
const SYNC_MERGE = {
  ownPhrases: (a, b) => [...new Set([...(a || []), ...(b || [])])],
  sayingsBad: (a, b) => [...new Set([...(a || []), ...(b || [])])],
  ownAnswers: (a, b) => byKey(b, a, x => chatNorm(x.q), () => true),   // hier gewinnt dieses Gerät
  learned: (a, b) => byKey(a, b, x => chatNorm(x.q), (x, o) => (x.at || 0) > (o.at || 0)).sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-300),
  learnFacts: (a, b) => byKey(a, b, x => chatNorm(x.t), (x, o) => (x.at || 0) > (o.at || 0)).sort((x, y) => (x.at || 0) - (y.at || 0)).slice(-200),
  learnTopics: (a, b) => { const o = {...(a || {})}; Object.entries(b || {}).forEach(([k, v]) => { o[k] = Math.max(o[k] || 0, v); }); return o; },
  diary: (a, b) => {
    const o = {...(a || {})};
    Object.entries(b || {}).forEach(([day, d]) => {
      const x = o[day];
      if (!x) { o[day] = d; return; }
      const w = {...x.w}; Object.entries(d.w || {}).forEach(([k, v]) => { w[k] = Math.max(w[k] || 0, v); });
      o[day] = {n: Math.max(x.n || 0, d.n || 0), w, q: [...new Set([...(x.q || []), ...(d.q || [])])].slice(-8), m: [...new Set([...(x.m || []), ...(d.m || [])])].slice(-10)};
    });
    return Object.fromEntries(Object.keys(o).sort().slice(-120).map(k => [k, o[k]]));
  },
  musicLinks: (a, b) => [...new Set([...String(a || '').split('\n'), ...String(b || '').split('\n')].map(l => l.trim()).filter(Boolean))].join('\n'),
};

let syncBusy = false;
async function syncNow(manual = false) {
  if (!syncToken() || syncBusy || !navigator.onLine) return;
  syncBusy = true;
  const hint = t => { if ($('syncHint')) $('syncHint').textContent = t; };
  if (manual) hint('Ich gleiche ab …');
  try {
    // das Gist finden (beim ersten Mal auf einem neuen Gerät) oder anlegen
    let id = store.get('syncGist', '');
    if (!id) {
      for (let page = 1; page <= 5 && !id; page++) {
        const r = await syncApi(`/gists?per_page=100&page=${page}`);
        if (r.status === 401) throw new Error('der Schlüssel stimmt nicht (oder ist abgelaufen)');
        if (!r.ok) throw new Error('GitHub antwortet nicht (' + r.status + ')');
        const list = await r.json();
        id = list.find(g => g.files?.[SYNC_FILE])?.id || '';
        if (list.length < 100) break;
      }
      if (id) store.set('syncGist', id);
    }
    let remote = {};
    if (id) {
      const r = await syncApi('/gists/' + id);
      if (r.status === 404) { store.set('syncGist', ''); throw new Error('das Gist gibt es nicht mehr, bitte noch einmal abgleichen'); }
      if (!r.ok) throw new Error('GitHub antwortet nicht (' + r.status + ')');
      const f = (await r.json()).files?.[SYNC_FILE];
      let text = f?.content || '{}';
      if (f?.truncated && f.raw_url) text = await (await fetch(f.raw_url)).text();
      try { remote = JSON.parse(text); } catch { remote = {}; }
    }
    // zusammenführen und hier speichern
    const merged = {app: 'G04ChatBot', saved: new Date().toISOString()};
    let changed = 0;
    SYNC_KEYS.forEach(k => {
      const local = store.get(k, null), m = SYNC_MERGE[k](local, remote[k]);
      merged[k] = m;
      if (JSON.stringify(m) !== JSON.stringify(local)) { store.set(k, m); changed++; }
    });
    // und hochladen
    const body = JSON.stringify({description: 'G04ChatBot – Rotors Gedächtnis (privat)', files: {[SYNC_FILE]: {content: JSON.stringify(merged)}}});
    const w = id ? await syncApi('/gists/' + id, {method: 'PATCH', body}) : await syncApi('/gists', {method: 'POST', body: JSON.stringify({...JSON.parse(body), public: false})});
    if (w.status === 401 || w.status === 403 || w.status === 404) throw new Error('der Schlüssel darf keine Gists schreiben (Recht „gist“ fehlt)');
    if (!w.ok) throw new Error('Hochladen ging nicht (' + w.status + ')');
    if (!id) store.set('syncGist', (await w.json()).id);
    store.set('syncAt', Date.now());
    if (changed) ['drawPhrases', 'drawAnswers', 'drawLearn', 'drawMusicSettings'].forEach(f => { try { if (typeof window[f] === 'function') window[f](); } catch { /* egal */ } });
    hint(`✅ Abgeglichen ${new Date().toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr${changed ? ' – Neues von einem anderen Gerät übernommen.' : '.'}`);
  } catch (err) {
    hint('⚠️ Abgleich ging nicht: ' + err.message + '.');
  } finally { syncBusy = false; }
}
function drawSync() {
  if (!$('syncToken')) return;
  $('syncToken').value = syncToken() ? '••••••••' + syncToken().slice(-4) : '';
  $('syncOff').hidden = !syncToken();
  const at = store.get('syncAt', 0);
  if (!$('syncHint').textContent) $('syncHint').textContent = syncToken() ? (at ? `Zuletzt abgeglichen: ${new Date(at).toLocaleString('de-DE', {day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit'})} Uhr.` : 'Noch nicht abgeglichen.') : '';
}
if ($('syncToken')) {
  $('syncToken').addEventListener('change', e => {
    const v = e.target.value.trim();
    if (!v || v.startsWith('••')) return;
    store.set('syncToken', v); store.set('syncGist', '');
    $('syncHint').textContent = '';
    drawSync(); syncNow(true);
  });
  $('syncNow').onclick = () => syncNow(true);
  $('syncOff').onclick = () => { store.set('syncToken', ''); store.set('syncGist', ''); $('syncHint').textContent = 'Abgleich ist aus. Dein Gist bei GitHub bleibt bestehen.'; drawSync(); };
  drawSync();
}
// von selbst: kurz nach dem Start, alle 15 Minuten und wenn du die App verlässt
setTimeout(() => syncNow(), 6000);
setInterval(() => syncNow(), 15 * 60000);
document.addEventListener('visibilitychange', () => { if (document.hidden && Date.now() - store.get('syncAt', 0) > 60000) syncNow(); });
