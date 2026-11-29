/* G04ChatBot – Kacheln Sport, Aktien und Krypto.
   Sport: tagesschau.de (direkt) und kicker, Sportschau, SPORT1 (über die GitHub Action, news.json).
   Aktien: Kurse von Indizes und Aktien (GitHub Action, etwa alle 30 Minuten), Börsen- und Wirtschaftsnachrichten.
   Krypto: Kurse live von CoinGecko (sonst aus news.json), Krypto-Nachrichten.
   Keine Anlageberatung: Rotor zeigt nur Kurse und Nachrichten. */
const BOARDS = {
  sport: {title: '⚽ Sport', tabs: [['fussball', '⚽ Fußball'], ['formel1', '🏎️ Formel 1'], ['tennis', '🎾 Tennis'], ['athletik', '🏃 Leichtathletik'], ['boxen', '🥊 Boxen'], ['sportnews', '📰 Mehr Sport']]},
  stocks: {title: '📈 Aktien', tabs: [['quotes', '📈 Kurse'], ['boerse', '📰 Börse'], ['ts:wirtschaft', 'Wirtschaft']]},
  crypto: {title: '🪙 Krypto', tabs: [['coins', '🪙 Kurse'], ['krypto', '📰 Krypto-News']]},
};
// Sport in Gruppen: jede Gruppe hat ihre Unter-Reiter (Formel 1 steht in f1.js)
const SPORT_GROUPS = {
  fussball: [['results', '🏆 Ergebnisse'], ['next', '📅 Nächste Spiele'], ['table', '📊 Tabelle'], ['kicker', '📰 kicker'], ['sportschau', '📰 Sportschau']],
  tennis: [['t:atp', '👨 ATP'], ['t:wta', '👩 WTA'], ['news:tennis', '📰 Tennis-News']],
  athletik: [['athletik', '📰 Leichtathletik-News']],
  boxen: [['boxen', '📰 Box-News']],
  sportnews: [['ts:sport', 'tagesschau'], ['sport1', 'Mehr Sport']],
};
const SPORT_OF = {results: 'fussball', next: 'fussball', table: 'fussball', kicker: 'fussball', sportschau: 'fussball', boxen: 'boxen', 'news:tennis': 'tennis', 't:atp': 'tennis', 't:wta': 'tennis', athletik: 'athletik', 'ts:sport': 'sportnews', sport1: 'sportnews', f1: 'formel1'};
const sportSub = group => { const subs = SPORT_GROUPS[group], k = store.get('sg:' + group, subs[0][0]); return subs.some(x => x[0] === k) ? k : subs[0][0]; };
const sportSubBar = group => SPORT_GROUPS[group].length < 2 ? '' : `<div class="chart-tabs sub-tabs">${SPORT_GROUPS[group].map(([k, n]) => `<button type="button" data-sportsub="${group}|${k}" aria-pressed="${k === sportSub(group)}">${n}</button>`).join('')}</div>`;
const BOARD_NAMES = {tennis: 'Tennis', athletik: 'Leichtathletik', boxen: 'Boxen', f1: 'Formel-1-News', kicker: 'kicker', sportschau: 'Sportschau', sport1: 'Mehr Sport', boerse: 'Börse', krypto: 'Krypto'};
let boardKind = 'sport', boardTab = 'ts:sport', boardFrom = '';
const boardFor = {};   // zuletzt gewählte Rubrik je Kachel
const moneyFmt = (n, cur = 'EUR', digits) => n == null ? '–' : n.toLocaleString('de-DE', {style: cur ? 'currency' : 'decimal', currency: cur || undefined, minimumFractionDigits: digits ?? (n < 1 ? 4 : 2), maximumFractionDigits: digits ?? (n < 1 ? 4 : 2)});
const moneyChange = c => c == null ? '' : `<em class="${c >= 0 ? 'up' : 'down'}">${c >= 0 ? '▲' : '▼'} ${Math.abs(c).toLocaleString('de-DE', {maximumFractionDigits: 2, minimumFractionDigits: 2})} %</em>`;

// news.json (von der GitHub Action) einmal holen und kurz merken
async function moneyData() {
  const hit = newsCache.feeds;
  if (hit && Date.now() - hit.at < NEWS_KEEP_MS) return hit.data;
  const r = await fetch(NEWS_FEED_URL + '?t=' + Math.floor(Date.now() / NEWS_KEEP_MS), {referrerPolicy: 'no-referrer'});
  if (!r.ok) throw new Error('die Daten sind gerade nicht da (' + r.status + ')');
  const data = await r.json();
  newsCache.feeds = {at: Date.now(), data};
  return data;
}
async function boardNews(key) {
  if (key.startsWith('ts:')) return newsGet(key.slice(3));
  const data = await moneyData(), src = data.sources?.[key];
  if (!src) throw new Error((BOARD_NAMES[key] || key) + ' hat beim letzten Abruf nicht geantwortet');
  boardFrom = src.from ? new URL(src.from).hostname.replace(/^(www|rss|newsfeed)\./, '') : '';
  return src.items.map(n => ({title: n.title, top: src.name, text: n.text || '', date: n.date, url: n.url, img: n.img || newsPic(n, key, data), breaking: false}));
}
let coinsCache = null;
async function moneyCoins() {
  if (coinsCache && Date.now() - coinsCache.at < 60000) return coinsCache;
  if (coinSrc() === 'bv') {
    try { const all = await bvMarkets(); coinsCache = {at: Date.now(), list: all.slice(0, 20), all, live: true, src: 'bv'}; return coinsCache; }
    catch {   // Bitvavo im Browser nicht erreichbar: die Bitvavo-Kurse der letzten halben Stunde (GitHub Action)
      const data = await moneyData().catch(() => ({}));
      if (data.bitvavo?.length) { const all = data.bitvavo.map(c => ({...c, id: 'bv:' + c.sym, img: coinIcon(c.sym)})); coinsCache = {at: Date.now(), list: all.slice(0, 20), all, live: false, saved: data.saved, src: 'bv'}; return coinsCache; }
    }
  }
  try {
    const r = await fetch(cgUrl('coins/markets?vs_currency=eur&order=market_cap_desc&per_page=20&page=1&price_change_percentage=24h'), {referrerPolicy: 'no-referrer'});
    if (!r.ok) throw new Error(r.status);
    const list = (await r.json()).map(c => ({id: c.id, name: c.name, sym: (c.symbol || '').toUpperCase(), price: c.current_price, change: c.price_change_percentage_24h, img: c.image}));
    coinsCache = {at: Date.now(), list, live: true, src: 'cg'};
  } catch {   // CoinGecko gerade nicht erreichbar: die Kurse der letzten halben Stunde
    const data = await moneyData();
    if (!data.crypto?.length) throw new Error('die Kurse sind gerade nicht da');
    coinsCache = {at: Date.now(), list: data.crypto, live: false, saved: data.saved, src: 'cg'};
  }
  return coinsCache;
}
/* ---------- Kurse: Watchlist, Suche, Charts ---------- */
const QUOTES_URL = 'https://raw.githubusercontent.com/PaulFV/G04ChatBot/news-daten/quotes.json';
const QUOTES_SHOW = ['^GDAXI', '^STOXX50E', '^DJI', '^GSPC', '^IXIC', 'SAP.DE', 'SIE.DE', 'ALV.DE', 'MBG.DE', 'VOW3.DE', 'DTE.DE', 'RHM.DE', 'AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA', 'GC=F', 'EURUSD=X'];
const QUOTE_KINDS = [['index', 'Indizes (Punkte)'], ['de', 'Deutsche Aktien'], ['us', 'US- und Welt-Aktien'], ['etf', 'ETFs'], ['raw', 'Rohstoffe und Währungen']];
const marketQuery = {quotes: '', coins: ''};
let marketChart = null;
const apiHits = {};   // Treffer vom eigenen Aktien-Anbieter, Schlüssel '@Symbol~Börse'
const apiKey = w => '@' + w.s + '~' + (w.x || '');   // {key, range} – welcher Chart gerade offen ist
const watchStocks = () => store.get('watchStocks', []) || [];
const watchCoins = () => store.get('watchCoins', []) || [];
let quotesCache = null, stockCatalog = null;
async function moneyQuotes() {
  if (quotesCache && Date.now() - quotesCache.at < NEWS_KEEP_MS) return quotesCache.data;
  const r = await fetch(QUOTES_URL + '?t=' + Math.floor(Date.now() / NEWS_KEEP_MS), {referrerPolicy: 'no-referrer'});
  if (!r.ok) throw new Error('die Kurse sind gerade nicht da (' + r.status + ')');
  const data = await r.json();
  quotesCache = {at: Date.now(), data};
  return data;
}
async function stockList() {
  if (!stockCatalog) stockCatalog = await fetch('data/stocks.json').then(r => r.json()).catch(() => []);
  return stockCatalog;
}
const marketNorm = t => chatNorm(t).replace(/ /g, '');
const quoteCur = x => x.kind === 'index' ? '' : x.cur;
const priceDigits = n => n == null ? 2 : n >= 1 ? 2 : n >= .01 ? 4 : 8;
// kleiner Chart als SVG (Linie, Fläche, höchster und tiefster Wert)
function moneyChart(points, cur) {
  const pts = (points || []).filter(p => p && p[1] != null);
  if (pts.length < 2) return '<p class="hint">Für diesen Wert gibt es noch keinen Verlauf.</p>';
  const W = 600, H = 150, vs = pts.map(p => p[1]), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const x = i => (i / (pts.length - 1)) * W, y = v => 8 + (1 - (v - lo) / span) * (H - 16);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('');
  const up = vs[vs.length - 1] >= vs[0], col = up ? '#3df08f' : '#ff5f7a', id = 'g' + Math.random().toString(36).slice(2, 7);
  const when = t => new Date(t > 1e12 ? t : t * 1000).toLocaleDateString('de-DE', {day: 'numeric', month: 'short', year: '2-digit'});
  const diff = (vs[vs.length - 1] / vs[0] - 1) * 100;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Kursverlauf"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".45"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <path d="${line}L${W} ${H}L0 ${H}Z" fill="url(#${id})"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
    <div class="chart-info"><span>${when(pts[0][0])}</span><span>Hoch ${moneyFmt(hi, cur, priceDigits(hi))} · Tief ${moneyFmt(lo, cur, priceDigits(lo))}</span><span>${when(pts[pts.length - 1][0])}</span></div>
    <div class="chart-diff ${up ? 'up' : 'down'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(2).replace('.', ',')} % im Zeitraum</div></div>`;
}
const CHART_RANGES = {quotes: [['m', '1 Monat'], ['y', '1 Jahr']], coins: [['1', '1 Tag'], ['7', '7 Tage'], ['30', '30 Tage'], ['365', '1 Jahr']]};
const chartTabs = (tab, key, range) => `<div class="chart-tabs">${CHART_RANGES[tab].map(([r, label]) => `<button type="button" data-range="${esc(key)}|${r}" aria-pressed="${r === range}">${label}</button>`).join('')}</div>`;
const coinCharts = {};
async function coinChart(id, days) {
  const k = id + days, hit = coinCharts[k];
  if (hit && Date.now() - hit.at < 300000) return hit.pts;
  if (id.startsWith('bv:')) { const pts = await bvChart(id.slice(3), days); coinCharts[k] = {at: Date.now(), pts}; return pts; }
  const r = await fetch(cgUrl(`coins/${encodeURIComponent(id)}/market_chart?vs_currency=eur&days=${days}`), {referrerPolicy: 'no-referrer'});
  if (!r.ok) throw new Error('CoinGecko antwortet nicht (' + r.status + ')');
  const pts = ((await r.json()).prices || []).filter((_, i, all) => all.length < 400 || i % Math.ceil(all.length / 300) === 0);
  coinCharts[k] = {at: Date.now(), pts};
  return pts;
}
// eine Zeile: Stern (Watchlist), Name, Kurs, Änderung; antippen öffnet den Chart
function marketRow(tab, key, name, sub, price, cur, change, img, starred) {
  const open = marketChart?.key === key;
  return `<div class="quote${open ? ' open' : ''}"><button type="button" class="star" data-star="${esc(key)}" aria-pressed="${starred}" title="${starred ? 'Aus der Watchlist nehmen' : 'In die Watchlist'}">${starred ? '⭐' : '☆'}</button>
    <button type="button" class="quote-main" data-chart="${esc(key)}" aria-expanded="${open}">${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : ''}<b>${esc(name)}${sub ? ` <small>${esc(sub)}</small>` : ''}</b><span>${price == null ? '–' : moneyFmt(price, cur, priceDigits(price))}</span>${moneyChange(change)}</button></div>`
    + (open ? `<div class="chart-box" data-chart-box="${esc(key)}">${chartTabs(tab, key, marketChart.range)}<div class="chart-slot"><p class="hint">Chart wird geladen …</p></div></div>` : '');
}
async function fillChart(tab, list) {
  const slot = document.querySelector('.chart-slot');
  if (!slot || !marketChart) return;
  try {
    if (tab === 'quotes' && marketChart.key.startsWith('@')) {
      const key = marketChart.key, w = apiHits[key] || (store.get('watchStockInfo', {}) || {})[key];
      if (!apiStock()) throw new Error('dafür braucht es einen eigenen Schlüssel (Einstellungen → 🔑)');
      const pts = await apiStockSeries(w, marketChart.range);
      if (marketChart?.key === key) slot.innerHTML = moneyChart(pts, w.cur || '');
    } else if (tab === 'quotes') { const x = list.find(q => q.s === marketChart.key); slot.innerHTML = moneyChart(x?.[marketChart.range], x ? quoteCur(x) : 'EUR'); }
    else slot.innerHTML = moneyChart(await coinChart(marketChart.key, marketChart.range), 'EUR');
  } catch (err) { slot.innerHTML = `<p class="hint">Der Chart geht gerade nicht: ${esc(err.message)}.</p>`; }
}
async function drawMarket(tab) {
  const box = $('boardList'), note = $('boardSource'), query = marketNorm(marketQuery[tab] || '');
  if (tab === 'quotes') {
    const data = await moneyQuotes(), q = data.quotes || [], watch = watchStocks();
    if (tab !== boardTab) return;
    if (!q.length) throw new Error('die Kurse sind gerade nicht da');
    const bySym = Object.fromEntries(q.map(x => [x.s, x]));
    const row = x => marketRow('quotes', x.s, x.name, x.kind === 'index' ? '' : x.s.replace(/\.DE$/, ''), x.price, quoteCur(x), x.change, '', watch.includes(x.s));
    const api = apiStock(), apiName = api ? API_STOCKS[api.prov].name : '';
    const apiRow = (w, q) => marketRow('quotes', apiKey(w), w.name, [w.s, w.where].filter(Boolean).join(' · '), q?.price ?? null, q?.cur || w.cur || '', q?.change ?? null, '', watch.includes(apiKey(w)));
    let html = '';
    if (query) {
      const cat = await stockList();
      const hits = cat.filter(c => marketNorm(c.n).includes(query) || marketNorm(c.s).startsWith(query)).slice(0, 25);
      html = `<h3 class="board-h">🔎 Gefunden (${hits.length})</h3>` + (hits.length ? hits.map(c => row(bySym[c.s] || {s: c.s, name: c.n, kind: c.k, price: null, cur: '', change: null})).join('')
        : `<p class="hint">${api ? 'In meiner Liste nichts.' : 'Nichts gefunden. Ich kenne die DAX-Werte, große US- und Welt-Aktien, beliebte ETFs, Gold, Öl und Währungen. Mit eigenem Schlüssel (Einstellungen → 🔑) findest du Aktien an allen Börsen.'}</p>`);
      if (api) {
        let more = '';
        try {
          const found = await apiStockSearch(marketQuery.quotes);
          if (tab !== boardTab || marketNorm(marketQuery.quotes) !== query) return;
          found.forEach(w => { apiHits[apiKey(w)] = w; });
          more = found.length ? found.map(w => apiRow(w)).join('') : '<p class="hint">Dort auch nichts gefunden.</p>';
        } catch (err) { more = `<p class="hint">${esc(apiName)} antwortet nicht: ${esc(err.message)}.</p>`; }
        html += `<h3 class="board-h">🌍 Bei ${esc(apiName)}</h3>` + more;
      }
    } else {
      const info = store.get('watchStockInfo', {}) || {};
      const own = watch.filter(k => k.startsWith('@') && info[k]);
      const live = await Promise.all(own.map(k => api ? apiStockQuote(info[k]).catch(() => null) : null));
      if (tab !== boardTab) return;
      const liveBy = Object.fromEntries(own.map((k, i) => [k, live[i]]));
      const mine = watch.map(s => s.startsWith('@') ? (info[s] ? {own: info[s], q: liveBy[s]} : null) : bySym[s]).filter(Boolean);
      html = `<h3 class="board-h">⭐ Meine Watchlist</h3>` + (mine.length ? mine.map(x => x.own ? apiRow(x.own, x.q) : row(x)).join('') : '<p class="hint">Noch leer. Tippe bei einem Wert auf ☆ oder suche oben nach einer Aktie.</p>')
        + (own.length && !api ? '<p class="hint">Für die Live-Kurse deiner eigenen Werte trage in den Einstellungen wieder einen Schlüssel ein.</p>' : '');
      html += QUOTE_KINDS.map(([kind, title]) => { const rows = QUOTES_SHOW.map(s => bySym[s]).filter(x => x && x.kind === kind); return rows.length ? `<h3 class="board-h">${title}</h3>` + rows.map(row).join('') : ''; }).join('');
    }
    box.innerHTML = html;
    note.textContent = `Kurse von Yahoo Finance, etwa alle 30 Minuten neu · ${moneyStand(data.saved)}${api ? ` · eigene Werte live von ${apiName}` : ''} · Wert antippen für den Chart · Keine Anlageberatung`;
    return fillChart('quotes', q);
  }
  // Krypto: Top 20 und Watchlist live von CoinGecko, Suche über CoinGecko (oder alles von Bitvavo)
  const cc = await moneyCoins();
  if (tab !== boardTab) return;
  if (cc.src === 'bv') return drawBitvavo(cc);
  const watch = watchCoins(), ids = watch.map(c => c.id), {list, live, saved} = cc;
  let mine = [];
  if (ids.length) {
    const known = Object.fromEntries(list.map(c => [c.id, c]));
    const bySym = Object.fromEntries(list.map(c => [c.sym, c]));
    watch.forEach(c => { if (c.id.startsWith('bv:') && bySym[c.sym]) known[c.id] = bySym[c.sym]; });
    const missing = ids.filter(id => !known[id] && !id.startsWith('bv:'));
    if (missing.length) try {
      const r = await fetch(cgUrl('coins/markets?vs_currency=eur&price_change_percentage=24h&ids=' + encodeURIComponent(missing.join(','))), {referrerPolicy: 'no-referrer'});
      if (r.ok) (await r.json()).forEach(c => { known[c.id] = {id: c.id, name: c.name, sym: (c.symbol || '').toUpperCase(), price: c.current_price, change: c.price_change_percentage_24h, img: c.image}; });
    } catch { /* dann ohne Kurs */ }
    mine = watch.map(c => known[c.id] || {...c, price: null, change: null});
  }
  if (tab !== boardTab) return;
  const row = c => marketRow('coins', c.id, c.name, c.sym, c.price, 'EUR', c.change, c.img, watch.some(w => coinSame(w, c.id, c.sym)));
  let html = '';
  if (query) {
    let hits = [];
    try {
      const r = await fetch(cgUrl('search?query=' + encodeURIComponent(marketQuery.coins.trim())), {referrerPolicy: 'no-referrer'});
      hits = r.ok ? ((await r.json()).coins || []).slice(0, 20) : [];
    } catch { hits = list.filter(c => marketNorm(c.name).includes(query) || marketNorm(c.sym).startsWith(query)).map(c => ({id: c.id, name: c.name, symbol: c.sym, thumb: c.img})); }
    if (tab !== boardTab || marketNorm(marketQuery.coins) !== query) return;
    const known = Object.fromEntries([...list, ...mine].map(c => [c.id, c]));
    html = `<h3 class="board-h">🔎 Gefunden (${hits.length})</h3>` + (hits.length ? hits.map(h => row(known[h.id] || {id: h.id, name: h.name, sym: (h.symbol || '').toUpperCase(), price: null, change: null, img: h.thumb || h.large || ''})).join('') : '<p class="hint">Keinen Coin gefunden.</p>');
  } else {
    html = `<h3 class="board-h">⭐ Meine Watchlist</h3>` + (mine.length ? mine.map(row).join('') : '<p class="hint">Noch leer. Tippe bei einem Coin auf ☆ oder suche oben.</p>')
      + `<h3 class="board-h">Die 20 größten</h3>` + list.map(row).join('');
  }
  box.innerHTML = html;
  note.textContent = `Kurse in Euro von CoinGecko, Änderung seit gestern · ${live ? 'live' : moneyStand(saved)} · Coin antippen für den Chart · Keine Anlageberatung`;
  return fillChart('coins', list);
}
// gleicher Coin? (CoinGecko-Kennung oder bei Bitvavo das Kürzel)
const coinSame = (w, id, sym) => w.id === id || ((w.id.startsWith('bv:') || id.startsWith('bv:')) && (w.sym || '').toUpperCase() === (sym || '').toUpperCase());
function drawBitvavo({list, all, live, saved}) {
  const box = $('boardList'), query = marketNorm(marketQuery.coins || ''), watch = watchCoins();
  const bySym = Object.fromEntries(all.map(c => [c.sym, c]));
  const row = c => marketRow('coins', c.id, c.name, c.sym, c.price, 'EUR', c.change, c.img, watch.some(w => coinSame(w, c.id, c.sym)));
  let html;
  if (query) {
    const hits = all.filter(c => marketNorm(c.name).includes(query) || marketNorm(c.sym).startsWith(query)).slice(0, 25);
    html = `<h3 class="board-h">🔎 Gefunden bei Bitvavo (${hits.length})</h3>` + (hits.length ? hits.map(row).join('') : '<p class="hint">Diesen Coin gibt es bei Bitvavo nicht in Euro.</p>');
  } else {
    const mine = watch.map(c => bySym[(c.sym || '').toUpperCase()] || {id: 'bv:' + c.sym, name: c.name, sym: c.sym, price: null, change: null, img: c.img});
    html = `<h3 class="board-h">⭐ Meine Watchlist</h3>` + (mine.length ? mine.map(row).join('') : '<p class="hint">Noch leer. Tippe bei einem Coin auf ☆ oder suche oben.</p>')
      + `<h3 class="board-h">Die 20 meistgehandelten bei Bitvavo</h3>` + list.map(row).join('');
  }
  box.innerHTML = html;
  $('boardSource').textContent = `Kurse in Euro von Bitvavo (nur Kurse, kein Handel), Änderung in 24 Stunden · ${live ? 'live' : moneyStand(saved)} · Coin antippen für den Chart · Keine Anlageberatung`;
  return fillChart('coins', list);
}
// Watchlist: Stern antippen; Chart: Zeile antippen; Zeitraum wählen
$('boardWin').addEventListener('click', e => {
  const star = e.target.closest('[data-star]'), chart = e.target.closest('[data-chart]'), range = e.target.closest('[data-range]');
  if (star) {
    const key = star.dataset.star;
    if (boardTab === 'quotes') {
      const w = watchStocks();
      if (key.startsWith('@') && !w.includes(key) && apiHits[key]) store.set('watchStockInfo', {...(store.get('watchStockInfo', {}) || {}), [key]: apiHits[key]});
      store.set('watchStocks', w.includes(key) ? w.filter(s => s !== key) : [...w, key]);
    }
    else {
      const w = watchCoins();
      const row = star.closest('.quote'), sym = row.querySelector('b small')?.textContent || '';
      if (w.some(c => coinSame(c, key, sym))) store.set('watchCoins', w.filter(c => !coinSame(c, key, sym)));
      else store.set('watchCoins', [...w, {id: key, name: row.querySelector('b').childNodes[0].textContent.trim(), sym, img: row.querySelector('img')?.src || ''}]);
    }
    return drawBoard(boardTab);
  }
  if (range) { const [key, r] = range.dataset.range.split('|'); marketChart = {key, range: r}; document.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', b === range)); return fillChart(boardTab, quotesCache?.data?.quotes || []); }
  if (chart) { const key = chart.dataset.chart; marketChart = marketChart?.key === key ? null : {key, range: boardTab === 'quotes' ? 'm' : '7'}; return drawBoard(boardTab); }
});
let marketTimer = 0;
$('boardSearch').addEventListener('input', e => { marketQuery[boardTab.startsWith('ev:') ? 'ev' : boardTab] = e.target.value; clearTimeout(marketTimer); marketTimer = setTimeout(() => drawBoard(boardTab), boardTab === 'coins' && coinSrc() === 'cg' || boardTab === 'quotes' && apiStock() ? 500 : 120); });
/* ---------- Fußball: Ergebnisse und Tabelle ---------- */
const sportCache = {};
const sportDay = t => { const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(t || '') ? t : (t || '').replace(' ', 'T') + (t?.length > 10 ? 'Z' : '')); return isNaN(d) ? '' : d.toLocaleDateString('de-DE', {weekday: 'short', day: 'numeric', month: 'short'}); };
async function sportGet(tab) {
  const a = apiSport(), id = [tab, sportLeague()[0], a?.prov || ''].join('|'), hit = sportCache[id];
  if (hit && Date.now() - hit.at < 300000) return hit.d;
  const get = {results: sportResults, next: sportNext}[tab] || sportTable;
  let d;
  try { d = await get(); }
  catch (err) { if (!a) throw err; d = await get(true); d.warn = `${API_SPORT[a.prov].name}: ${err.message}. Darum ohne Schlüssel`; }
  sportCache[id] = {at: Date.now(), d};
  return d;
}
async function drawSport(tab) {
  const box = $('boardList'), li = LEAGUES.indexOf(sportLeague());
  const leagues = `<div class="chart-tabs league-tabs">${LEAGUES.map((l, i) => `<button type="button" data-league="${i}" aria-pressed="${i === li}">${esc(l[0])}</button>`).join('')}</div>`;
  const bar = sportSubBar('fussball'), still = () => boardTab === 'fussball' && sportSub('fussball') === tab;
  box.innerHTML = bar + leagues + '<p class="hint">Ich hole die Daten …</p>';
  let d;
  try { d = await sportGet(tab); }
  catch (err) { if (still()) { box.innerHTML = bar + leagues + `<p class="hint">Das ging nicht: ${esc(err.message)}. Bist du online?</p>`; $('boardSource').textContent = ''; } return; }
  if (!still()) return;
  const logo = u => u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : '';
  let html;
  if (tab === 'next') {
    const kick = t => { const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(t || '') ? t : (t || '').replace(' ', 'T') + (t?.length > 10 ? 'Z' : '')); return isNaN(d) ? '–' : d.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'}); };
    const games = d.games || [];
    html = games.length ? games.map(g => `<div class="match next"><small>${sportDay(g.date)}</small><span class="team home">${esc(g.home)} ${logo(g.hl)}</span><b class="score">${kick(g.date)}</b><span class="team away">${logo(g.al)} ${esc(g.away)}</span></div>`).join('')
      : '<p class="hint">Gerade sind keine Spiele angesetzt.</p>';
  } else if (tab === 'results') {
    const games = (d.games || []).filter(g => g.hs != null && g.hs !== '');
    html = games.length ? games.map(g => `<div class="match"><small>${sportDay(g.date)}</small><span class="team home">${esc(g.home)} ${logo(g.hl)}</span><b class="score">${esc(g.hs)} : ${esc(g.as)}</b><span class="team away">${logo(g.al)} ${esc(g.away)}</span></div>`).join('')
      : '<p class="hint">Gerade gibt es hier keine Ergebnisse.</p>';
  } else {
    const rows = d.rows || [];
    html = rows.length ? `<table class="league-table"><thead><tr><th>#</th><th>Mannschaft</th><th>Sp.</th><th>Diff.</th><th>Pkt.</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.rank}</td><td>${logo(r.logo)}${esc(r.team)}</td><td>${r.played}</td><td>${r.diff > 0 ? '+' : ''}${r.diff}</td><td><b>${r.points}</b></td></tr>`).join('')}</tbody></table>`
      : '<p class="hint">Für diese Liga gibt es gerade keine Tabelle.</p>';
  }
  box.innerHTML = bar + leagues + (d.warn ? `<p class="hint">⚠️ ${esc(d.warn)}.</p>` : '') + html;
  $('boardSource').textContent = `Quelle: ${d.src}`;
}
$('boardWin').addEventListener('click', e => { const b = e.target.closest('[data-league]'); if (b) { store.set('sportLeague', +b.dataset.league); drawBoard(boardTab); } });
$('boardWin').addEventListener('click', e => { const b = e.target.closest('[data-sportsub]'); if (!b) return; const [g, k] = b.dataset.sportsub.split('|'); store.set('sg:' + g, k); drawBoard(g); });
// Nachrichten-Liste (für Gruppen-Reiter mit Leiste darüber)
// Leiste über einer Nachrichten-Liste steht außerhalb des Kartenrasters (sonst wird sie so hoch wie eine Karte)
function boardSubBar(html) {
  let el = $('boardSub');
  if (!el) { el = Object.assign(document.createElement('div'), {id: 'boardSub'}); $('boardList').before(el); }
  el.innerHTML = html;
  el.hidden = !html;
}
async function drawNewsList(key, pre = '', still = () => true) {
  const list = await boardNews(key);
  if (!still()) return;
  boardSubBar(pre);
  $('boardList').innerHTML = (list.length ? list.slice(0, 30).map(n => `<a class="news-item" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">
    <img src="${esc(n.img || feedPic(key.replace(/^ts:/, '')))}" alt="" loading="lazy" referrerpolicy="no-referrer">
    <span><small>${esc(n.top)}${n.top ? ' · ' : ''}${newsTime(n.date)}</small><b>${esc(n.title)}</b>${n.text ? `<span>${esc(n.text)}</span>` : ''}</span></a>`).join('')
    : '<p class="hint">Hier gibt es gerade keine Meldungen.</p>');
  $('boardSource').textContent = `Quelle: ${key.startsWith('ts:') ? 'tagesschau.de (ARD)' : boardFrom || BOARD_NAMES[key]}. Tippe auf eine Meldung, um sie dort zu lesen.`;
}
const moneyStand = iso => iso ? `Stand: ${newsTime(iso)}` : '';
async function drawBoard(tab = boardTab) {
  if (boardKind === 'sport' && SPORT_OF[tab] && SPORT_OF[tab] !== tab) {   // alte Reiter-Namen (Übersicht, Chat) in ihre Gruppe
    if (tab === 'f1') store.set('f1Sub', 'news'); else store.set('sg:' + SPORT_OF[tab], tab);
    tab = SPORT_OF[tab];
  }
  boardTab = tab; boardFor[boardKind] = tab;
  boardSubBar('');
  document.querySelectorAll('[data-board]').forEach(b => b.setAttribute('aria-pressed', b.dataset.board === tab));
  const box = $('boardList'), note = $('boardSource');
  box.innerHTML = '<p class="hint">Ich hole die Daten …</p>';
  try {
    $('boardSearchRow').hidden = !(tab === 'quotes' || tab === 'coins' || tab.startsWith('ev:'));
    if (tab === 'dash') await drawDash(boardKind);
    else if (tab.startsWith('ev:')) {
      $('boardSearch').value = marketQuery.ev || '';
      $('boardSearch').placeholder = 'Stadt oder Event suchen (z. B. München, Konzert, Weihnachtsmarkt)';
      await drawEvents(tab);
      if (tab !== boardTab) return;
    } else if (tab === 'formel1') await drawF1();
    else if (SPORT_GROUPS[tab]) {
      $('boardSearchRow').hidden = true;
      const sub = sportSub(tab);
      if (sub === 'results' || sub === 'next' || sub === 'table') await drawSport(sub);
      else if (sub.startsWith('t:')) await drawTennis(sub.slice(2));
      else {
        try { await drawNewsList(sub.replace(/^news:/, ''), sportSubBar(tab), () => boardTab === tab && sportSub(tab) === sub); }
        catch (err) { box.innerHTML = sportSubBar(tab) + `<p class="hint">Das ging nicht: ${esc(err.message)}. Bist du online?</p>`; }
      }
    }
    else if (tab === 'quotes' || tab === 'coins') {
      $('boardSearch').value = marketQuery[tab] || '';
      $('boardSearch').placeholder = tab === 'quotes' ? 'Aktie, Index oder ETF suchen (z. B. Apple, BMW, MSCI World)' : 'Coin suchen (z. B. Solana, Dogecoin, Pepe)';
      await drawMarket(tab);
      if (tab !== boardTab) return;
    } else {
      $('boardSearchRow').hidden = true;
      const list = await boardNews(tab);
      if (tab !== boardTab) return;
      box.innerHTML = list.length ? list.slice(0, 30).map(n => `<a class="news-item" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">
        <img src="${esc(n.img || feedPic(tab.replace(/^ts:/, '')))}" alt="" loading="lazy" referrerpolicy="no-referrer">
        <span><small>${esc(n.top)}${n.top ? ' · ' : ''}${newsTime(n.date)}</small><b>${esc(n.title)}</b>${n.text ? `<span>${esc(n.text)}</span>` : ''}</span></a>`).join('')
        : '<p class="hint">Hier gibt es gerade keine Meldungen.</p>';
      note.textContent = `Quelle: ${tab.startsWith('ts:') ? 'tagesschau.de (ARD)' : boardFrom || BOARD_NAMES[tab]}. Tippe auf eine Meldung, um sie dort zu lesen.`;
    }
    if (document.activeElement !== $('boardSearch') && !marketChart) box.scrollTop = 0;
  } catch (err) { box.innerHTML = `<p class="hint">Das ging nicht: ${esc(err.message)}. Bist du online?</p>`; }
}
function showBoard(open, kind = boardKind, tab = null) {
  $('boardWin').hidden = !open;
  ['sportTile', 'stocksTile', 'cryptoTile', 'eventsTile'].forEach(id => $(id)?.setAttribute('aria-expanded', open && id.startsWith(kind)));
  if (!open) return;
  boardKind = kind;
  hideSay();
  $('helpWin').hidden = true;
  if (!$('settingsWin').hidden) showSettings(false);
  if (!$('chatWin').hidden) showChat(false);
  if (!$('kinoWin').hidden) showKino(false);
  if (!$('newsWin').hidden) showNews(false);
  if (typeof showMap === 'function' && !$('mapWin').hidden) showMap(false);
  const board = BOARDS[kind];
  $('boardTitle').textContent = board.title;
  $('boardWin').setAttribute('aria-label', board.title.slice(2).trim());
  const first = tab || boardFor[kind] || board.tabs[0][0];
  $('boardTabs').innerHTML = board.tabs.map(([key, label]) => `<button type="button" data-board="${key}" aria-pressed="${key === first}">${label}</button>`).join('');
  drawBoard(first);
}
$('sportTile').onclick = () => showBoard($('boardWin').hidden || boardKind !== 'sport', 'sport');
$('stocksTile').onclick = () => showBoard($('boardWin').hidden || boardKind !== 'stocks', 'stocks');
$('cryptoTile').onclick = () => showBoard($('boardWin').hidden || boardKind !== 'crypto', 'crypto');
$('boardClose').onclick = () => showBoard(false);
$('boardWin').addEventListener('click', e => { const b = e.target.closest('[data-board]'); if (b) drawBoard(b.dataset.board); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('boardWin').hidden) showBoard(false); });
// andere Fenster schließen dieses
['chatTile', 'chatBtn', 'newsBtn', 'kinoBtn', 'mapBtn', 'settingsBtn', 'helpBtn', 'wikiTile'].forEach(id => $(id)?.addEventListener('click', () => { if (!$('boardWin').hidden) showBoard(false); }));

/* ---------- Chat: „Wie steht der DAX?“, „Bitcoin Kurs“, „Was macht Tesla?“ ---------- */
chatExtraSources.unshift(async question => {
  const core = chatNorm(question);
  const coinWords = /(^| )(bitcoin|btc|ethereum|eth|krypto|crypto|kryptowaehrung(en)?|solana|dogecoin|xrp|cardano)( |$)/;
  const stockWords = /(^| )(dax|dow( jones)?|nasdaq|s ?p ?500|boerse|aktien?|aktienkurse?|euro stoxx|gold(preis)?)( |$)/;
  if (coinWords.test(core)) {
    let list; try { ({list} = await moneyCoins()); } catch (err) { return `Gerade komme ich nicht an die Krypto-Kurse: ${err.message}.`; }
    const named = list.filter(c => core.includes(chatNorm(c.name)) || new RegExp(`(^| )${c.sym.toLowerCase()}( |$)`).test(core));
    const show = (named.length ? named : list.slice(0, 4)).slice(0, 4);
    chatThen = () => showBoard(true, 'crypto', 'coins');
    return `Krypto-Kurse (in Euro, seit gestern):\n${show.map(c => `• ${c.name}: ${moneyFmt(c.price)} (${c.change >= 0 ? '+' : ''}${(c.change || 0).toFixed(1).replace('.', ',')} %)`).join('\n')}\n\nMehr im 🪙 Krypto-Fenster. Keine Anlageberatung.`;
  }
  let data; try { data = await moneyQuotes(); } catch { data = null; }
  const q = (data?.quotes || []).filter(x => QUOTES_SHOW.includes(x.s) || watchStocks().includes(x.s) || core.includes(chatNorm(x.name).split(' ')[0]));
  const named = q.filter(x => core.includes(chatNorm(x.name).split(' ')[0]) && x.name.length > 2);
  if (!stockWords.test(core) && !(named.length && /(aktie|kurs|steht|macht|boerse|wert)/.test(core))) return null;
  if (!q.length) return 'Gerade habe ich keine Börsenkurse. Versuch es gleich noch einmal.';
  const show = (named.length ? named : q.filter(x => x.kind === 'index')).slice(0, 5);
  chatThen = () => showBoard(true, 'stocks', 'quotes');
  return `Börse (${moneyStand(data.saved)}):\n${show.map(x => `• ${x.name}: ${moneyFmt(x.price, x.kind === 'index' ? '' : x.cur, 2)} (${x.change >= 0 ? '+' : ''}${(x.change || 0).toFixed(2).replace('.', ',')} %)`).join('\n')}\n\nMehr im 📈 Aktien-Fenster. Keine Anlageberatung.`;
});

/* ---------- Chat: „Bundesliga Tabelle“, „Ergebnisse Premier League“ ---------- */
chatExtraSources.unshift(async question => {
  const core = chatNorm(question);
  if (!/(tabelle|tabellenfuehrer|tabellenspitze|ergebnis(se)?|spieltag)/.test(core)) return null;
  const i = LEAGUES.findIndex(l => core.includes(chatNorm(l[0])) || (l[0] === 'Champions League' && /(^| )cl( |$)/.test(core)));
  if (i < 0 && !/(bundesliga|fussball)/.test(core)) return null;
  const before = store.get('sportLeague', 0);
  store.set('sportLeague', i < 0 ? 0 : i);
  const name = sportLeague()[0], results = /ergebnis|spieltag/.test(core) && !/tabelle/.test(core);
  try {
    const d = await sportGet(results ? 'results' : 'table');
    chatThen = () => showBoard(true, 'sport', results ? 'results' : 'table');
    if (results) return `${name}, letzte Ergebnisse:\n${(d.games || []).filter(g => g.hs != null && g.hs !== '').slice(0, 6).map(g => `• ${g.home} ${g.hs}:${g.as} ${g.away}`).join('\n')}\n\nMehr im ⚽ Sport-Fenster.`;
    return `${name}, Tabelle:\n${(d.rows || []).slice(0, 6).map(r => `${r.rank}. ${r.team} (${r.points} Punkte)`).join('\n')}\n\nDie ganze Tabelle steht im ⚽ Sport-Fenster.`;
  } catch (err) { store.set('sportLeague', before); return `Gerade komme ich nicht an die ${name}-Daten: ${err.message}.`; }
});
