// G04ChatBot – Rotors tägliches Lernen. Läuft mit der Nachrichten-Action (alle 30 Minuten) und schreibt wissen.json:
// • days: für jeden Tag (90 Tage) die wichtigsten Schlagzeilen, Fußball-Ergebnisse, DAX/Bitcoin, „Was geschah am …“, meistgelesene Artikel
// • know: wachsendes Nachschlage-Wissen (Wikipedia-Titel → kurze Erklärung), damit Rotor jeden Tag mehr weiß
// Aufruf: node tools/daily-learn.mjs news.json quotes.json wissen-alt.json wissen.json
import {readFileSync, writeFileSync} from 'node:fs';

const [newsFile = 'news.json', quotesFile = 'quotes.json', oldFile = 'wissen-alt.json', outFile = 'wissen.json'] = process.argv.slice(2);
const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const news = read(newsFile) || {}, quotes = read(quotesFile) || {};
const old = read(oldFile);
const wissen = old && old.days ? old : {days: {}, know: {}};
const UA = {'User-Agent': 'G04ChatBot-Rotor/1.0 (github.com/PaulFV/G04ChatBot)', Accept: 'application/json'};
const getJson = async url => { const r = await fetch(url, {headers: UA, signal: AbortSignal.timeout(20000)}); if (!r.ok) throw new Error(r.status); return r.json(); };

// Tag nach deutscher Uhr
const berlin = new Date(new Date().toLocaleString('en-US', {timeZone: 'Europe/Berlin'}));
const pad = n => String(n).padStart(2, '0');
const day = `${berlin.getFullYear()}-${pad(berlin.getMonth() + 1)}-${pad(berlin.getDate())}`;
const today = wissen.days[day] || (wissen.days[day] = {});
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + ' …' : s; };

// Schlagzeilen: über den Tag sammeln (die zuerst gesehenen bleiben vorn), höchstens 30
const heads = today.headlines || [];
for (const key of ['ntv', 'welt', 'focus']) for (const it of (news.sources?.[key]?.items || []).slice(0, 6)) {
  if (it.title && !heads.some(h => h.t === it.title)) heads.push({t: clip(it.title, 160), s: news.sources[key].name});
}
today.headlines = heads.slice(0, 30);

// Fußball: Ergebnisse von heute (Bundesliga, 2. Liga, Champions League)
const results = today.football || [];
for (const [lg, name] of [['ger.1', 'Bundesliga'], ['ger.2', '2. Bundesliga'], ['uefa.champions', 'Champions League']]) {
  for (const g of news.football?.[lg]?.games || []) {
    if (g.hs === undefined || g.hs === '' || !g.date) continue;
    const d = new Date(new Date(g.date).toLocaleString('en-US', {timeZone: 'Europe/Berlin'}));
    if (`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` !== day) continue;
    const line = `${g.home} ${g.hs}:${g.as} ${g.away} (${name})`;
    if (!results.includes(line)) results.push(line);
  }
}
if (results.length) today.football = results.slice(0, 30);

// Märkte: DAX und Bitcoin (letzter Stand des Tages)
const dax = (quotes.quotes || []).find(q => q.s === '^GDAXI'), btc = (news.crypto || []).find(c => c.sym === 'BTC');
if (dax) today.dax = {p: Math.round(dax.price), c: +dax.change.toFixed(2)};
if (btc) today.btc = {p: Math.round(btc.price), c: +btc.change.toFixed(2)};

// Einmal am Tag: Wikipedia („Was geschah am …“, Artikel des Tages, meistgelesen, „Schon gewusst?“)
if (!today.wiki) {
  try {
    const [featured, events] = await Promise.all([
      getJson(`https://de.wikipedia.org/api/rest_v1/feed/featured/${day.replace(/-/g, '/')}`).catch(() => null),
      getJson(`https://api.wikimedia.org/feed/v1/wikipedia/de/onthisday/events/${day.slice(5, 7)}/${day.slice(8)}`).catch(() => null)]);
    if (featured || events) {
      const learn = (title, text) => { if (title && text && text.length > 40) wissen.know[title] = {x: clip(text, 420), d: day}; };
      today.wiki = true;
      today.onthisday = (events?.events || []).filter(e => e.year && e.text).sort(() => Math.random() - .5).slice(0, 6).map(e => ({y: e.year, t: clip(e.text, 220)}));
      const tfa = featured?.tfa;
      if (tfa) { today.tfa = {t: tfa.titles?.normalized || tfa.normalizedtitle || '', x: clip(tfa.extract, 300)}; learn(today.tfa.t, tfa.extract); }
      const most = (featured?.mostread?.articles || []).filter(a => !/^(Hauptseite|Spezial:|Datei:|Wikipedia:)/.test(a.titles?.normalized || a.normalizedtitle || ''));
      today.mostread = most.slice(0, 10).map(a => ({t: a.titles?.normalized || a.normalizedtitle, x: clip(a.extract, 220)}));
      most.slice(0, 25).forEach(a => learn(a.titles?.normalized || a.normalizedtitle, a.extract));
      today.dyk = (featured?.dyk || []).map(x => clip(String(x.text || '').replace(/<[^>]*>/g, ''), 220)).filter(Boolean).slice(0, 5);
      (featured?.onthisday || []).forEach(e => (e.pages || []).slice(0, 2).forEach(p => learn(p.titles?.normalized || p.normalizedtitle, p.extract)));
      (events?.events || []).slice(0, 15).forEach(e => (e.pages || []).slice(0, 1).forEach(p => learn(p.titles?.normalized || p.normalizedtitle, p.extract)));
    }
  } catch (err) { console.log('Wikipedia:', err.message); }
}

// aufräumen: 90 Tage, höchstens 1200 Stichwörter (die ältesten gehen)
const keepDays = Object.keys(wissen.days).sort().slice(-90);
wissen.days = Object.fromEntries(keepDays.map(d => [d, wissen.days[d]]));
const know = Object.entries(wissen.know).sort((a, b) => a[1].d.localeCompare(b[1].d)).slice(-1200);
wissen.know = Object.fromEntries(know);
wissen.saved = new Date().toISOString();
writeFileSync(outFile, JSON.stringify(wissen));
console.log(`Wissen: ${keepDays.length} Tage, ${know.length} Stichwörter, heute ${today.headlines.length} Schlagzeilen, ${today.football?.length || 0} Ergebnisse, Wikipedia ${today.wiki ? 'ja' : 'nein'}`);
