/* G04ChatBot – eigene API-Schlüssel für Aktien, Krypto und Sport (Einstellungen → 🔑 Eigene Schlüssel).
   Ohne Schlüssel geht alles wie bisher. Mit Schlüssel: Aktien-Suche über alle Börsen, Live-Kurse und Charts,
   mehr Anfragen bei CoinGecko, Fußball-Ergebnisse und Tabellen vom eigenen Anbieter.
   Die Schlüssel bleiben nur in diesem Browser (localStorage) und gehen nur an den gewählten Anbieter. */
const API_STOCKS = {
  td: {name: 'Twelve Data', url: 'https://twelvedata.com/account/api-keys'},
  fh: {name: 'Finnhub', url: 'https://finnhub.io/dashboard'},
  av: {name: 'Alpha Vantage', url: 'https://www.alphavantage.co/support/#api-key'},
};
const API_SPORT = {
  af: {name: 'API-Football (api-sports.io)', url: 'https://dashboard.api-football.com/'},
  fd: {name: 'football-data.org', url: 'https://www.football-data.org/client/register'},
};
const apiKeys = () => store.get('apiKeys', {}) || {};
const apiSet = patch => store.set('apiKeys', {...apiKeys(), ...patch});
const apiStock = () => { const k = apiKeys(); return API_STOCKS[k.stockProv] && k.stockKey ? {prov: k.stockProv, key: k.stockKey} : null; };
const apiSport = () => { const k = apiKeys(); return API_SPORT[k.sportProv] && k.sportKey ? {prov: k.sportProv, key: k.sportKey} : null; };
const apiGet = async (url, headers = {}) => {
  const r = await fetch(url, {headers, referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout?.(12000)});
  if (r.status === 401 || r.status === 403) throw new Error('der Schlüssel wird nicht angenommen');
  if (r.status === 429) throw new Error('zu viele Anfragen, kurz warten');
  if (!r.ok) throw new Error('Antwort ' + r.status);
  return r.json();
};

/* ---------- Krypto: CoinGecko mit eigenem Schlüssel (Demo oder Pro) ---------- */
function cgUrl(path) {
  const k = apiKeys(), key = (k.coinKey || '').trim();
  if (!key) return 'https://api.coingecko.com/api/v3/' + path;
  const pro = k.coinPro === true, sep = path.includes('?') ? '&' : '?';
  return (pro ? 'https://pro-api.coingecko.com/api/v3/' : 'https://api.coingecko.com/api/v3/') + path + sep + (pro ? 'x_cg_pro_api_key=' : 'x_cg_demo_api_key=') + encodeURIComponent(key);
}

/* ---------- Krypto: Bitvavo (nur öffentliche Kurse, nur lesen) ----------
   Für Kurse und Charts braucht Bitvavo keinen Schlüssel. Rotor ruft nur /ticker/24h, /assets und /candles ab,
   niemals Konto-, Order- oder Handelsfunktionen. Darum gibt es hier auch kein Feld für einen Bitvavo-Schlüssel. */
const BV = 'https://api.bitvavo.com/v2/';
const coinSrc = () => apiKeys().coinSrc === 'bv' ? 'bv' : 'cg';
const coinIcon = sym => `https://cdn.jsdelivr.net/npm/cryptocurrency-icons@0.18.1/svg/color/${encodeURIComponent(sym.toLowerCase())}.svg`;
let bvNames = null;
async function bvMarkets() {   // alle Euro-Märkte: [{id:'bv:BTC', name, sym, market, price, change, vol, img}]
  if (!bvNames) bvNames = apiGet(BV + 'assets').then(list => Object.fromEntries(list.map(a => [a.symbol, a.name]))).catch(() => ({}));
  const [tick, names] = await Promise.all([apiGet(BV + 'ticker/24h'), bvNames]);
  return tick.filter(t => /-EUR$/.test(t.market) && +t.last > 0).map(t => {
    const sym = t.market.slice(0, -4), last = +t.last, open = +t.open;
    return {id: 'bv:' + sym, name: names[sym] || sym, sym, market: t.market, price: last, change: open ? (last / open - 1) * 100 : null, vol: +t.volumeQuote || 0, img: coinIcon(sym)};
  }).sort((a, b) => b.vol - a.vol);
}
const BV_RANGES = {1: ['15m', 96], 7: ['2h', 84], 30: ['8h', 90], 365: ['1d', 365]};
async function bvChart(sym, days) {   // [[Zeit in ms, Kurs]]
  const [interval, limit] = BV_RANGES[days] || BV_RANGES[7];
  const d = await apiGet(`${BV}${encodeURIComponent(sym)}-EUR/candles?interval=${interval}&limit=${limit}`);
  return d.map(c => [+c[0], +c[4]]).reverse();
}

/* ---------- Aktien: Suche, Kurs, Verlauf ---------- */
// Ergebnis: [{s, x (Börse), name, cur}]
async function apiStockSearch(q) {
  const a = apiStock();
  if (!a || !q.trim()) return [];
  if (a.prov === 'td') {
    const d = await apiGet(`https://api.twelvedata.com/symbol_search?outputsize=15&symbol=${encodeURIComponent(q)}&apikey=${encodeURIComponent(a.key)}`);
    return (d.data || []).filter(x => /stock|etf|index/i.test(x.instrument_type || 'stock')).map(x => ({s: x.symbol, x: x.mic_code || x.exchange, name: x.instrument_name, cur: x.currency, where: x.exchange}));
  }
  if (a.prov === 'fh') {
    const d = await apiGet(`https://finnhub.io/api/v1/search?q=${encodeURIComponent(q)}&token=${encodeURIComponent(a.key)}`);
    return (d.result || []).slice(0, 15).map(x => ({s: x.symbol, x: '', name: x.description, cur: '', where: x.type}));
  }
  const d = await apiGet(`https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(q)}&apikey=${encodeURIComponent(a.key)}`);
  if (d.Note || d.Information) throw new Error('Tageslimit von Alpha Vantage erreicht');
  return (d.bestMatches || []).map(x => ({s: x['1. symbol'], x: '', name: x['2. name'], cur: x['8. currency'], where: x['4. region']}));
}
const apiQuoteCache = {};
// Ergebnis: {price, change (Prozent), cur}
async function apiStockQuote(w) {
  const a = apiStock(), id = `${a?.prov}:${w.s}:${w.x || ''}`, hit = apiQuoteCache[id];
  if (!a) throw new Error('kein Schlüssel');
  if (hit && Date.now() - hit.at < 60000) return hit.q;
  let q;
  if (a.prov === 'td') {
    const d = await apiGet(`https://api.twelvedata.com/quote?symbol=${encodeURIComponent(w.s)}${w.x ? '&mic_code=' + encodeURIComponent(w.x) : ''}&apikey=${encodeURIComponent(a.key)}`);
    if (d.status === 'error') throw new Error(d.message || 'Fehler');
    q = {price: +d.close, change: +d.percent_change, cur: d.currency || w.cur};
  } else if (a.prov === 'fh') {
    const d = await apiGet(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(w.s)}&token=${encodeURIComponent(a.key)}`);
    if (!d.c) throw new Error('kein Kurs');
    q = {price: d.c, change: d.dp, cur: w.cur || 'USD'};
  } else {
    const d = await apiGet(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(w.s)}&apikey=${encodeURIComponent(a.key)}`), g = d['Global Quote'] || {};
    if (!g['05. price']) throw new Error(d.Note || d.Information ? 'Tageslimit erreicht' : 'kein Kurs');
    q = {price: +g['05. price'], change: parseFloat(g['10. change percent']), cur: w.cur || ''};
  }
  apiQuoteCache[id] = {at: Date.now(), q};
  return q;
}
// Verlauf für Charts: range 'm' (1 Monat) oder 'y' (1 Jahr) → [[Zeit in Sekunden, Kurs]]
async function apiStockSeries(w, range) {
  const a = apiStock();
  if (!a) throw new Error('kein Schlüssel');
  if (a.prov === 'td') {
    const d = await apiGet(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(w.s)}${w.x ? '&mic_code=' + encodeURIComponent(w.x) : ''}&interval=${range === 'y' ? '1week' : '1day'}&outputsize=${range === 'y' ? 53 : 23}&apikey=${encodeURIComponent(a.key)}`);
    if (d.status === 'error') throw new Error(d.message || 'Fehler');
    return (d.values || []).map(v => [Date.parse(v.datetime) / 1000, +v.close]).reverse();
  }
  if (a.prov === 'fh') throw new Error('Finnhub gibt Charts nur im bezahlten Tarif. Mit Twelve Data oder Alpha Vantage geht es kostenlos');
  const d = await apiGet(`https://www.alphavantage.co/query?function=${range === 'y' ? 'TIME_SERIES_WEEKLY' : 'TIME_SERIES_DAILY'}&symbol=${encodeURIComponent(w.s)}&apikey=${encodeURIComponent(a.key)}`);
  const series = d['Weekly Time Series'] || d['Time Series (Daily)'];
  if (!series) throw new Error(d.Note || d.Information ? 'Tageslimit von Alpha Vantage erreicht' : 'kein Verlauf');
  return Object.entries(series).slice(0, range === 'y' ? 53 : 23).map(([t, v]) => [Date.parse(t) / 1000, +v['4. close']]).reverse();
}

/* ---------- Sport: Ergebnisse und Tabellen ----------
   Ohne Schlüssel: TheSportsDB (frei). Mit Schlüssel: API-Football oder football-data.org. */
const LEAGUES = [   // [Name, TheSportsDB, API-Football, football-data.org, ESPN (über die GitHub Action)]
  ['Bundesliga', 4331, 78, 'BL1', 'ger.1'], ['2. Bundesliga', 4399, 79, 'BL2', 'ger.2'], ['Premier League', 4328, 39, 'PL', 'eng.1'], ['LaLiga', 4335, 140, 'PD', 'esp.1'],
  ['Serie A', 4332, 135, 'SA', 'ita.1'], ['Ligue 1', 4334, 61, 'FL1', 'fra.1'], ['Champions League', 4480, 2, 'CL', 'uefa.champions'],
];
// ohne Schlüssel: zuerst die ganze Tabelle aus news.json (ESPN, alle 30 Minuten), sonst TheSportsDB (nur 5 Plätze)
async function sportSaved(what) {
  try {
    const d = (await moneyData()).football?.[sportLeague()[4]];
    const list = d?.[what];
    if (list?.length) return list;
  } catch { /* dann TheSportsDB */ }
  return null;
}
const sportSeason = () => { const d = new Date(); return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; };
const sportLeague = () => LEAGUES[Math.min(LEAGUES.length - 1, Math.max(0, +(store.get('sportLeague', 0) || 0)))];
// Ergebnis: {games: [{home, away, hs, as, date}], src}
async function sportResults(noKey) {
  const [, tsdb, af, fd] = sportLeague(), a = noKey ? null : apiSport(), y = sportSeason();
  if (a?.prov === 'af') {
    const d = await apiGet(`https://v3.football.api-sports.io/fixtures?league=${af}&season=${y}&last=15`, {'x-apisports-key': a.key});
    if (d.errors && Object.keys(d.errors).length) throw new Error(Object.values(d.errors)[0]);
    return {src: 'API-Football', games: (d.response || []).map(f => ({home: f.teams.home.name, away: f.teams.away.name, hs: f.goals.home, as: f.goals.away, date: f.fixture.date, hl: f.teams.home.logo, al: f.teams.away.logo}))};
  }
  if (a?.prov === 'fd') {
    const d = await apiGet(`https://api.football-data.org/v4/competitions/${fd}/matches?status=FINISHED`, {'X-Auth-Token': a.key});
    return {src: 'football-data.org', games: (d.matches || []).slice(-15).reverse().map(m => ({home: m.homeTeam.shortName || m.homeTeam.name, away: m.awayTeam.shortName || m.awayTeam.name, hs: m.score.fullTime.home, as: m.score.fullTime.away, date: m.utcDate, hl: m.homeTeam.crest, al: m.awayTeam.crest}))};
  }
  const saved = await sportSaved('games');
  if (saved) return {src: 'ESPN, etwa alle 30 Minuten neu', games: saved};
  const d = await apiGet(`https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id=${tsdb}`);
  return {src: 'TheSportsDB', games: (d.events || []).map(e => ({home: e.strHomeTeam, away: e.strAwayTeam, hs: e.intHomeScore, as: e.intAwayScore, date: e.strTimestamp || e.dateEvent, hl: e.strHomeTeamBadge, al: e.strAwayTeamBadge}))};
}
// nächste Spiele: {games: [{home, away, date, hl, al}], src}
async function sportNext(noKey) {
  const [, tsdb, af, fd] = sportLeague(), a = noKey ? null : apiSport(), y = sportSeason();
  if (a?.prov === 'af') {
    const d = await apiGet(`https://v3.football.api-sports.io/fixtures?league=${af}&season=${y}&next=15`, {'x-apisports-key': a.key});
    if (d.errors && Object.keys(d.errors).length) throw new Error(Object.values(d.errors)[0]);
    return {src: 'API-Football', games: (d.response || []).map(f => ({home: f.teams.home.name, away: f.teams.away.name, date: f.fixture.date, hl: f.teams.home.logo, al: f.teams.away.logo}))};
  }
  if (a?.prov === 'fd') {
    const d = await apiGet(`https://api.football-data.org/v4/competitions/${fd}/matches?status=SCHEDULED,TIMED`, {'X-Auth-Token': a.key});
    return {src: 'football-data.org', games: (d.matches || []).slice(0, 15).map(m => ({home: m.homeTeam.shortName || m.homeTeam.name, away: m.awayTeam.shortName || m.awayTeam.name, date: m.utcDate, hl: m.homeTeam.crest, al: m.awayTeam.crest}))};
  }
  const saved = await sportSaved('next');
  if (saved) return {src: 'ESPN, etwa alle 30 Minuten neu', games: saved};
  const d = await apiGet(`https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=${tsdb}`);
  return {src: 'TheSportsDB', games: (d.events || []).map(e => ({home: e.strHomeTeam, away: e.strAwayTeam, date: e.strTimestamp || e.dateEvent, hl: e.strHomeTeamBadge, al: e.strAwayTeamBadge}))};
}
// Ergebnis: {rows: [{rank, team, logo, played, diff, points}], src}
async function sportTable(noKey) {
  const [, tsdb, af, fd] = sportLeague(), a = noKey ? null : apiSport(), y = sportSeason();
  if (a?.prov === 'af') {
    const d = await apiGet(`https://v3.football.api-sports.io/standings?league=${af}&season=${y}`, {'x-apisports-key': a.key});
    const t = d.response?.[0]?.league?.standings?.[0] || [];
    return {src: 'API-Football', rows: t.map(r => ({rank: r.rank, team: r.team.name, logo: r.team.logo, played: r.all.played, diff: r.goalsDiff, points: r.points}))};
  }
  if (a?.prov === 'fd') {
    const d = await apiGet(`https://api.football-data.org/v4/competitions/${fd}/standings`, {'X-Auth-Token': a.key});
    const t = (d.standings || []).find(s => s.type === 'TOTAL')?.table || [];
    return {src: 'football-data.org', rows: t.map(r => ({rank: r.position, team: r.team.shortName || r.team.name, logo: r.team.crest, played: r.playedGames, diff: r.goalDifference, points: r.points}))};
  }
  const saved = await sportSaved('table');
  if (saved) return {src: 'ESPN, etwa alle 30 Minuten neu', rows: saved};
  const d = await apiGet(`https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=${tsdb}&s=${y}-${y + 1}`);
  return {src: 'TheSportsDB', rows: (d.table || []).map(r => ({rank: +r.intRank, team: r.strTeam, logo: r.strBadge, played: +r.intPlayed, diff: +r.intGoalDifference, points: +r.intPoints}))};
}

/* ---------- Einstellungen ---------- */
function drawApiSettings() {
  const k = apiKeys();
  $('apiStockProv').value = API_STOCKS[k.stockProv] ? k.stockProv : '';
  $('apiStockKey').value = k.stockKey || '';
  $('apiCoinSrc').value = coinSrc();
  $('apiCoinKey').value = k.coinKey || '';
  $('apiCoinKeyRow').hidden = $('apiCoinProRow').hidden = coinSrc() === 'bv';
  $('apiCoinNote').textContent = coinSrc() === 'bv'
    ? 'Bitvavo-Kurse und Charts gehen ohne Schlüssel. Bitte hier keinen Bitvavo-Schlüssel eintragen: so ein Schlüssel kann je nach Rechten auch handeln oder abheben, und Rotor braucht ihn nicht.'
    : 'CoinGecko geht ohne Schlüssel. Mit einem (kostenlosen) Demo-Schlüssel sind mehr Abrufe möglich.';
  $('apiCoinPro').checked = k.coinPro === true;
  $('apiSportProv').value = API_SPORT[k.sportProv] ? k.sportProv : '';
  $('apiSportKey').value = k.sportKey || '';
  $('apiTmKey').value = k.tmKey || '';
  $('apiStockKeyRow').hidden = !k.stockProv;
  $('apiSportKeyRow').hidden = !k.sportProv;
  const links = [[API_STOCKS, k.stockProv], [API_SPORT, k.sportProv], [{tm: {name: 'Ticketmaster', url: 'https://developer.ticketmaster.com/'}}, 'tm']].filter(([l, p]) => l[p]).map(([l, p]) => `<a href="${l[p].url}" target="_blank" rel="noopener noreferrer">${l[p].name}</a>`);
  $('apiHelp').innerHTML = `Ohne Schlüssel siehst du trotzdem alles: Aktienkurse (etwa alle 30 Minuten), Krypto live und Fußball-Ergebnisse und Tabellen. Mit eigenem Schlüssel suchst du Aktien an allen Börsen und bekommst Live-Kurse.${links.length ? ' Schlüssel bekommst du bei ' + links.join(' und ') + '.' : ''} Die Schlüssel bleiben nur in diesem Browser und gehen nur an den jeweiligen Anbieter.`;
}
const apiSave = () => {
  apiSet({stockProv: $('apiStockProv').value, stockKey: $('apiStockKey').value.trim(), coinSrc: $('apiCoinSrc').value, coinKey: $('apiCoinKey').value.trim(), coinPro: $('apiCoinPro').checked,
    sportProv: $('apiSportProv').value, sportKey: $('apiSportKey').value.trim(), tmKey: $('apiTmKey').value.trim()});
  Object.keys(apiQuoteCache).forEach(k => delete apiQuoteCache[k]);
  if (typeof coinsCache !== 'undefined') coinsCache = null;
  drawApiSettings();
  if (typeof boardTab !== 'undefined' && !$('boardWin').hidden) drawBoard(boardTab);
};
['apiStockProv', 'apiStockKey', 'apiCoinSrc', 'apiCoinKey', 'apiCoinPro', 'apiSportProv', 'apiSportKey', 'apiTmKey'].forEach(id => $(id).addEventListener('change', apiSave));
$('apiTest').onclick = async () => {
  apiSave();
  const out = [];
  if (apiStock()) { try { const q = await apiStockQuote({s: 'AAPL', x: '', cur: 'USD'}); out.push(`✅ ${API_STOCKS[apiStock().prov].name}: Apple ${q.price}`); } catch (err) { out.push(`❌ ${API_STOCKS[apiStock().prov].name}: ${err.message}`); } }
  if (coinSrc() === 'bv') { try { const m = await bvMarkets(); out.push(`✅ Bitvavo: ${m.length} Euro-Märkte, Bitcoin ${m.find(c => c.sym === 'BTC')?.price ?? '–'} €`); } catch (err) { out.push(`❌ Bitvavo: ${err.message}`); } }
  else if (apiKeys().coinKey) { try { await apiGet(cgUrl('ping')); out.push('✅ CoinGecko: Schlüssel geht'); } catch (err) { out.push(`❌ CoinGecko: ${err.message}`); } }
  if (apiSport()) { try { const t = await sportTable(); out.push(`✅ ${API_SPORT[apiSport().prov].name}: ${t.rows.length} Mannschaften in der Tabelle`); } catch (err) { out.push(`❌ ${API_SPORT[apiSport().prov].name}: ${err.message}`); } }
  if (apiKeys().tmKey) { try { const d = await apiGet('https://app.ticketmaster.com/discovery/v2/events.json?countryCode=DE&size=1&apikey=' + encodeURIComponent(apiKeys().tmKey)); out.push(`✅ Ticketmaster: ${d.page?.totalElements ?? 0} Events in Deutschland`); } catch (err) { out.push(`❌ Ticketmaster: ${err.message}`); } }
  $('apiHint').textContent = out.length ? out.join(' · ') : 'Noch kein Schlüssel eingetragen.';
};
$('apiForget').onclick = () => { store.set('apiKeys', {coinSrc: apiKeys().coinSrc}); drawApiSettings(); $('apiHint').textContent = 'Alle Schlüssel gelöscht.'; };
drawApiSettings();
