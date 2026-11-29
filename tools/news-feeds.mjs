// G04ChatBot – holt Schlagzeilen von n-tv, WELT, FOCUS, BILD, PlayStation, Nintendo, Sport, Börse und Krypto (RSS),
// dazu Kurse von Börsen-Indizes, Aktien und Kryptowährungen, und schreibt alles in news.json.
// Läuft als GitHub Action (.github/workflows/news.yml), weil diese Seiten einen direkten Abruf aus dem Browser nicht erlauben.
// Gespeichert werden nur Titel, ein kurzer Anrisstext, Zeit und Link zum Original.
import {writeFileSync, readFileSync} from 'node:fs';

const FEEDS = {
  ntv: {name: 'n-tv', urls: ['https://www.n-tv.de/rss', 'https://www.n-tv.de/23.rss']},
  welt: {name: 'WELT', urls: ['https://www.welt.de/feeds/latest.rss', 'https://www.welt.de/feeds/topnews.rss']},
  focus: {name: 'FOCUS', urls: ['https://rss.focus.de/fol/XML/rss_folnews.xml', 'https://www.focus.de/rss']},
  bild: {name: 'BILD', urls: ['https://www.bild.de/rssfeeds/vw-alles/vw-alles-26970192,dzbildplus=true,sort=1,teaserbildmobil=false,view=rss2.bild.xml', 'https://www.bild.de/feed/alles.xml']},
  ps5: {name: 'PlayStation', urls: ['https://blog.de.playstation.com/feed/', 'https://www.play3.de/feed/']},
  kicker: {name: 'kicker', urls: ['https://newsfeed.kicker.de/news/aktuell', 'https://rss.kicker.de/news/aktuell']},
  sportschau: {name: 'Sportschau', urls: ['https://www.sportschau.de/index~rss2.xml', 'https://www.sportschau.de/fussball/index~rss2.xml']},
  sport1: {name: 'Mehr Sport', urls: ['https://www.spox.com/pub/rss/sport-media.xml', 'https://www.transfermarkt.de/rss/news', 'https://11freunde.de/feed', 'https://www.sport1.de/news.rss']},
  boerse: {name: 'Börse', urls: ['https://www.finanzen.net/rss/news', 'https://www.boerse.de/rss/', 'https://www.n-tv.de/wirtschaft/rss']},
  krypto: {name: 'Krypto', urls: ['https://www.btc-echo.de/feed/', 'https://de.cointelegraph.com/rss', 'https://www.coincierge.de/feed/']},
  f1: {name: 'Formel 1', urls: ['https://de.motorsport.com/rss/f1/news/', 'https://www.sportschau.de/motorsport/formel-eins/index~rss2.xml', 'https://www.formel1.de/rss/news/feed.xml', 'https://www.motorsport-total.com/rss/formel1.xml', 'https://www.motorsport.com/rss/f1/news/']},
  boxen: {name: 'Boxen', urls: ['https://www.boxen.de/feed/', 'https://www.boxen.com/feed/', 'https://www.boxen1.com/feed/', 'https://www.boxingnews24.com/feed/', 'https://www.boxingscene.com/rss/news.xml', 'https://www.badlefthook.com/rss/current.xml']},
  tennis: {name: 'Tennis', urls: ['https://www.tennisnet.com/rss', 'https://www.tennismagazin.de/feed/', 'https://www.sportschau.de/tennis/index~rss2.xml', 'https://www.tennisnet.com/feed', 'https://www.tennisworldusa.org/rss/news.xml']},
  athletik: {name: 'Leichtathletik', urls: ['https://www.leichtathletik.de/rss', 'https://www.sportschau.de/leichtathletik/index~rss2.xml', 'https://www.leichtathletik.de/news/rss.xml', 'https://www.laufen.de/feed', 'https://worldathletics.org/rss/news']},
  nintendo: {name: 'Nintendo', urls: ['https://www.ntower.de/rss.xml', 'https://www.ntower.de/feed/', 'https://www.nintendo-online.de/rss.xml', 'https://www.nintendolife.com/feeds/latest']},
};
const PER_FEED = 20, TEXT_LEN = 200;

// häufige benannte Zeichen (transfermarkt schreibt z. B. „Gesch&auml;ftsf&uuml;hrer“)
const NAMED = {auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', sbquo: '‚', ndash: '–', mdash: '—', hellip: '…', euro: '€', eacute: 'é', egrave: 'è', aacute: 'á', agrave: 'à', oacute: 'ó', iacute: 'í', uacute: 'ú', ccedil: 'ç', ntilde: 'ñ', laquo: '«', raquo: '»', middot: '·', deg: '°', shy: ''};
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m).replace(/&amp;/g, '&');
const plain = s => decode(decode(s || '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => (xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')) || [])[1] || '';
const cut = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1) > n * .6 ? s.lastIndexOf(' ', n - 1) : n - 1) + ' …';

async function readFeed(url) {
  const r = await fetch(url, {headers: {'user-agent': 'G04ChatBot news fetcher (GitHub Action)', accept: 'application/rss+xml, application/xml, text/xml'}, signal: AbortSignal.timeout(20000)});
  if (!r.ok) throw new Error(`${r.status}`);
  const xml = await r.text();
  const items = [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].map(m => m[0]).map(item => {
    const link = plain(tag(item, 'link')) || (item.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || '';
    const date = new Date(plain(tag(item, 'pubDate') || tag(item, 'dc:date') || tag(item, 'updated') || tag(item, 'published')));
    return {title: cut(plain(tag(item, 'title')), 200), text: cut(plain(tag(item, 'description') || tag(item, 'summary')), TEXT_LEN), date: isNaN(date) ? '' : date.toISOString(), url: link, img: feedImage(item)};
  }).filter(x => x.title && /^https:\/\//.test(x.url)).slice(0, PER_FEED);
  if (!items.length) throw new Error('keine Meldungen');
  // ohne Bild im Feed: das Vorschaubild der Seite (og:image), immer 6 auf einmal
  const missing = items.filter(x => !x.img);
  if (missing.length) console.log(`  ohne Bild im Feed: ${missing.length}, Tags: ${[...new Set([...(xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/i) || [''])[0].matchAll(/<([a-z:]+)[\s>]/gi)].map(m => m[1]))].join(' ')}`);
  for (let i = 0; i < missing.length; i += 6) await Promise.all(missing.slice(i, i + 6).map(async x => { x.img = await pageImage(x.url); }));
  if (missing.length) console.log(`  danach mit Bild: ${items.filter(x => x.img).length} von ${items.length}`);
  // kleine Vorschaubilder gegen größere tauschen (sonst unscharf auf großen Karten)
  for (let i = 0; i < items.length; i += 6) await Promise.all(items.slice(i, i + 6).map(async x => { if (x.img) x.img = await bigImage(x.img); }));
  return items;
}
// Bild aus dem Feed: enclosure, media:content, media:thumbnail oder das erste <img> im Text
const httpsUrl = u => { u = decode(u || '').trim(); return /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ''; };
function feedImage(item) {
  const tries = [
    /<enclosure[^>]*\burl="([^"]+)"[^>]*type="image/i, /<enclosure[^>]*type="image[^"]*"[^>]*\burl="([^"]+)"/i,
    /<media:content[^>]*\burl="([^"]+)"[^>]*(?:medium="image"|type="image)/i, /<media:content[^>]*\burl="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i,
    /<media:thumbnail[^>]*\burl="([^"]+)"/i, /<enclosure[^>]*\burl="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i,
    /<image>\s*(?:<!\[CDATA\[)?\s*(https:[^<\]\s]+)/i, /<image>[\s\S]*?<url>\s*(https:[^<\s]+)/i, /<(?:media:content|enclosure)[^>]*\burl="([^"]+)"/i,
  ];
  for (const re of tries) { const u = httpsUrl((item.match(re) || [])[1]); if (u) return u; }
  const html = decode(tag(item, 'content:encoded') || tag(item, 'description') || tag(item, 'content'));
  return httpsUrl((html.match(/<img[^>]*\bsrc=["']([^"']+)["']/i) || [])[1]);
}
// größere Variante eines Bildes, nur wenn es sie wirklich gibt
function bigTries(u) {
  const t = [];
  if (/\/Img_\d+_\d+\/\d+\//.test(u)) t.push(u.replace(/\/Img_\d+_\d+\/\d+\//, '/Img_16_9/1200/'), u.replace(/\/Img_(\d+_\d+)\/\d+\//, '/Img_$1/1200/'), u.replace(/\/Img_(\d+_\d+)\/\d+\//, '/Img_$1/800/'));   // n-tv
  if (/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))/i.test(u)) t.push(u.replace(/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))/i, '$1'));   // WordPress-Vorschau
  if (/16x9-(?:\d+|small|medium)/.test(u)) t.push(u.replace(/16x9-(?:\d+|small|medium)/, '16x9-960'));   // ARD
  const q = u.match(/([?&](?:w|width|imwidth)=)(\d+)/);
  if (q && +q[2] < 900) t.push(u.replace(q[0], q[1] + '1200'));
  return t.filter(x => x !== u);
}
async function bigImage(u) {
  for (const t of bigTries(u)) {
    try {
      const r = await fetch(t, {method: 'GET', headers: {'user-agent': 'Mozilla/5.0 (G04ChatBot GitHub Action)', range: 'bytes=0-1023'}, signal: AbortSignal.timeout(6000)});
      r.body?.cancel?.();
      if ((r.ok || r.status === 206) && /^image\//.test(r.headers.get('content-type') || '')) return t;
    } catch {}
  }
  return u;
}
async function pageImage(url) {
  try {
    const r = await fetch(url, {headers: {'user-agent': 'Mozilla/5.0 (G04ChatBot GitHub Action)', accept: 'text/html'}, signal: AbortSignal.timeout(8000)});
    if (!r.ok) { if (!pageImage.told) { pageImage.told = 1; console.log(`  Seite ${url}: ${r.status}`); } return ''; }
    const html = (await r.text()).slice(0, 300000);
    const m = html.match(/<meta[^>]*(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/i) || html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i);
    const u = httpsUrl(m?.[1]);
    if (!u && !pageImage.told) { pageImage.told = 1; console.log(`  Seite ${url}: kein og:image (${html.length} Zeichen, ${(html.match(/<meta[^>]*image[^>]*>/i) || ['-'])[0].slice(0, 160)})`); }
    return u;
  } catch (err) { if (!pageImage.told) { pageImage.told = 1; console.log(`  Seite ${url}: ${err.message}`); } return ''; }
}

const out = {saved: new Date().toISOString(), sources: {}};
for (const [key, {name, urls}] of Object.entries(FEEDS)) {
  for (const url of urls) {
    try { out.sources[key] = {name, from: url, items: await readFeed(url)}; console.log(`${name}: ${out.sources[key].items.length} Meldungen von ${url}`); break; }
    catch (err) { console.log(`${name}: ${url} ging nicht (${err.message})`); }
  }
}

// ---------- Kurse mit Verlauf (für Charts): alle Werte aus data/stocks.json, von Yahoo Finance ----------
const STOCKS = JSON.parse(readFileSync(new URL('../data/stocks.json', import.meta.url), 'utf8'));
const UA = {'user-agent': 'Mozilla/5.0 (G04ChatBot GitHub Action)', accept: 'application/json,text/csv,*/*'};
const round = n => n == null ? null : +(+n).toPrecision(6);
async function yahoo({s, n, k}) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=1y&interval=1d`, {headers: UA, signal: AbortSignal.timeout(15000)});
  if (!r.ok) throw new Error(r.status);
  const res = (await r.json()).chart?.result?.[0], m = res?.meta;
  if (!m || !m.regularMarketPrice) throw new Error('leer');
  const closes = (res.indicators?.quote?.[0]?.close || []).map((c, i) => [res.timestamp?.[i], c]).filter(([t, c]) => t && c != null);
  const prev = closes.length > 1 ? closes[closes.length - 2][1] : m.chartPreviousClose;
  const last = closes.slice(-23);   // etwa ein Monat, täglich
  const year = closes.filter((_, i) => (closes.length - 1 - i) % 5 === 0);   // ein Jahr, wöchentlich
  return {s, name: n, kind: k, price: round(m.regularMarketPrice), change: prev ? +((m.regularMarketPrice / prev - 1) * 100).toFixed(3) : null, cur: m.currency || '',
    time: m.regularMarketTime ? new Date(m.regularMarketTime * 1000).toISOString() : '',
    m: last.map(([t, c]) => [t, round(c)]), y: year.map(([t, c]) => [t, round(c)])};
}
const quotes = [];
for (let i = 0; i < STOCKS.length; i += 6) {   // immer 6 auf einmal
  const got = await Promise.all(STOCKS.slice(i, i + 6).map(x => yahoo(x).catch(async () => { await new Promise(r => setTimeout(r, 1500)); return yahoo(x); }).catch(err => { console.log(`Kurs ${x.n}: geht nicht (${err.message})`); return null; })));
  quotes.push(...got.filter(Boolean));
}
console.log(`Kurse: ${quotes.length} von ${STOCKS.length}`);
try {
  const r = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=eur&order=market_cap_desc&per_page=20&page=1&price_change_percentage=24h', {headers: UA, signal: AbortSignal.timeout(20000)});
  if (!r.ok) throw new Error(r.status);
  out.crypto = (await r.json()).map(c => ({id: c.id, name: c.name, sym: (c.symbol || '').toUpperCase(), price: c.current_price, change: c.price_change_percentage_24h, img: c.image}));
  console.log(`Krypto: ${out.crypto.length}`);
} catch (err) { console.log(`Krypto: geht nicht (${err.message})`); }
try {   // Bitvavo: nur öffentliche Kurse (Ersatz, falls der Browser Bitvavo nicht direkt erreicht)
  const [tick, assets] = await Promise.all(['ticker/24h', 'assets'].map(p => fetch('https://api.bitvavo.com/v2/' + p, {headers: UA, signal: AbortSignal.timeout(20000)}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
  const names = Object.fromEntries(assets.map(a => [a.symbol, a.name]));
  out.bitvavo = tick.filter(t => /-EUR$/.test(t.market) && +t.last > 0).map(t => {
    const sym = t.market.slice(0, -4), last = +t.last, open = +t.open;
    return {name: names[sym] || sym, sym, market: t.market, price: last, change: open ? +((last / open - 1) * 100).toFixed(3) : null, vol: Math.round(+t.volumeQuote || 0)};
  }).sort((a, b) => b.vol - a.vol);
  console.log(`Bitvavo: ${out.bitvavo.length}`);
} catch (err) { console.log(`Bitvavo: geht nicht (${err.message})`); }

// ---------- Fußball: ganze Tabellen und letzte Ergebnisse (ESPN, ohne Schlüssel) ----------
const LEAGUES = ['ger.1', 'ger.2', 'eng.1', 'esp.1', 'ita.1', 'fra.1', 'uefa.champions'];
const DE_NAMES = {'Cologne': 'Köln', 'Bayern Munich': 'Bayern München', 'Munich': 'München', 'Nuremberg': 'Nürnberg', 'Hanover': 'Hannover', 'Fortuna Dusseldorf': 'Fortuna Düsseldorf', 'Dusseldorf': 'Düsseldorf', 'Munster': 'Münster', 'Furth': 'Fürth', 'Greuther Furth': 'Greuther Fürth', 'Saarbrucken': 'Saarbrücken', 'Borussia Monchengladbach': 'Mönchengladbach', "M'gladbach": 'Mönchengladbach', 'Monchengladbach': 'Mönchengladbach', 'Bayer Leverkusen': 'Leverkusen', 'Inter Milan': 'Inter Mailand', 'AC Milan': 'AC Mailand', 'Rome': 'Rom', 'Naples': 'Neapel', 'Seville': 'Sevilla', 'Lisbon': 'Lissabon'};
const deName = n => DE_NAMES[n] || n;
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const espn = async url => { const r = await fetch(url, {headers: UA, signal: AbortSignal.timeout(15000)}); if (!r.ok) throw new Error(`${r.status} bei ${url.split('/soccer/')[1]}: ${(await r.text()).slice(0, 150)}`); return r.json(); };
out.football = {};
for (const lg of LEAGUES) {
  try {
    const st = await espn(`https://site.api.espn.com/apis/v2/sports/soccer/${lg}/standings`);
    const groups = st.children?.length ? st.children : [st];
    const entries = groups.flatMap(g => g.standings?.entries || []);
    const stat = (e, n) => e.stats?.find(x => x.name === n || x.type === n.toLowerCase())?.value;
    const table = entries.map(e => ({rank: stat(e, 'rank'), team: deName(e.team?.shortDisplayName || e.team?.displayName), logo: e.team?.logos?.[0]?.href || '', played: stat(e, 'gamesPlayed'), diff: stat(e, 'pointDifferential'), points: stat(e, 'points')}))
      .filter(r => r.team).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
    const now = new Date(), from = new Date(now - 14 * 864e5);
    const days = Array.from({length: 12}, (_, i) => ymd(new Date(now - i * 864e5)));
    const evs = (await Promise.all(days.map(d => espn(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard?dates=${d}`).catch(err => { if (d === days[0]) console.log(`Fußball ${lg} Ergebnisse: ${err.message}`); return {}; })))).flatMap(sb => sb.events || []);
    const games = evs.filter(e => e.status?.type?.completed).map(e => {
      const c = e.competitions?.[0]?.competitors || [], h = c.find(x => x.homeAway === 'home') || c[0], a = c.find(x => x.homeAway === 'away') || c[1];
      return {home: deName(h?.team?.shortDisplayName || h?.team?.displayName), away: deName(a?.team?.shortDisplayName || a?.team?.displayName), hs: h?.score, as: a?.score, date: e.date, hl: h?.team?.logo || '', al: a?.team?.logo || ''};
    }).filter(g => g.home && g.away).sort((x, y) => (y.date || '').localeCompare(x.date || '')).slice(0, 20);
    const ahead = Array.from({length: 14}, (_, i) => ymd(new Date(+now + i * 864e5)));
    const nextEvs = (await Promise.all(ahead.map(d => espn(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard?dates=${d}`).catch(() => ({}))))).flatMap(sb => sb.events || []);
    const seen = new Set();
    const next = nextEvs.filter(e => e.status?.type?.state === 'pre' && !seen.has(e.id) && seen.add(e.id)).map(e => {
      const c = e.competitions?.[0]?.competitors || [], h = c.find(x => x.homeAway === 'home') || c[0], a = c.find(x => x.homeAway === 'away') || c[1];
      return {home: deName(h?.team?.shortDisplayName || h?.team?.displayName), away: deName(a?.team?.shortDisplayName || a?.team?.displayName), date: e.date, hl: h?.team?.logo || '', al: a?.team?.logo || ''};
    }).filter(g => g.home && g.away).sort((x, y) => (x.date || '').localeCompare(y.date || '')).slice(0, 20);
    out.football[lg] = {table, games, next};
    console.log(`Fußball ${lg}: Tabelle ${table.length}, Ergebnisse ${games.length}, nächste Spiele ${next.length}`);
  } catch (err) { console.log(`Fußball ${lg}: geht nicht (${err.message})`); }
}

// ---------- Formel 1: Rennkalender, letztes Rennen, WM-Stand (Jolpica, Nachfolger von Ergast, ohne Schlüssel) ----------
const F1_LAND = {Australia: 'Australien', China: 'China', Japan: 'Japan', Bahrain: 'Bahrain', 'Saudi Arabia': 'Saudi-Arabien', USA: 'USA', 'United States': 'USA', Italy: 'Italien', Monaco: 'Monaco', Spain: 'Spanien', Canada: 'Kanada', Austria: 'Österreich', UK: 'Großbritannien', 'United Kingdom': 'Großbritannien', Belgium: 'Belgien', Hungary: 'Ungarn', Netherlands: 'Niederlande', Azerbaijan: 'Aserbaidschan', Singapore: 'Singapur', Mexico: 'Mexiko', Brazil: 'Brasilien', Qatar: 'Katar', UAE: 'Abu Dhabi', 'United Arab Emirates': 'Abu Dhabi', Germany: 'Deutschland', France: 'Frankreich', Portugal: 'Portugal', Turkey: 'Türkei', Russia: 'Russland'};
const F1_NAT = {German: '🇩🇪', British: '🇬🇧', Dutch: '🇳🇱', Spanish: '🇪🇸', French: '🇫🇷', Monegasque: '🇲🇨', Australian: '🇦🇺', Mexican: '🇲🇽', Canadian: '🇨🇦', Finnish: '🇫🇮', Japanese: '🇯🇵', Thai: '🇹🇭', Chinese: '🇨🇳', Danish: '🇩🇰', American: '🇺🇸', Italian: '🇮🇹', 'New Zealander': '🇳🇿', Argentine: '🇦🇷', Brazilian: '🇧🇷', Austrian: '🇦🇹', Swiss: '🇨🇭', Belgian: '🇧🇪'};
const jol = async path => { const r = await fetch('https://api.jolpi.ca/ergast/f1/' + path, {headers: UA, signal: AbortSignal.timeout(15000)}); if (!r.ok) throw new Error(`${r.status} bei ${path}`); return (await r.json()).MRData; };
const iso = (d, t) => d ? d + 'T' + (t || '12:00:00Z') : '';
try {
  const cal = await jol('current.json');
  const races = (cal.RaceTable?.Races || []).map(r => ({round: +r.round, name: r.raceName.replace('Grand Prix', 'GP'), circuit: r.Circuit?.circuitName || '', place: r.Circuit?.Location?.locality || '', land: F1_LAND[r.Circuit?.Location?.country] || r.Circuit?.Location?.country || '',
    date: iso(r.date, r.time), quali: iso(r.Qualifying?.date, r.Qualifying?.time), sprint: iso(r.Sprint?.date, r.Sprint?.time)}));
  const [last, drv, con] = await Promise.all([jol('current/last/results.json').catch(() => null), jol('current/driverStandings.json').catch(() => null), jol('current/constructorStandings.json').catch(() => null)]);
  const lr = last?.RaceTable?.Races?.[0];
  const results = (lr?.Results || []).map(x => ({pos: +x.position, driver: `${x.Driver?.givenName || ''} ${x.Driver?.familyName || ''}`.trim(), code: x.Driver?.code || '', nat: F1_NAT[x.Driver?.nationality] || '', team: x.Constructor?.name || '', time: x.Time?.time || x.status || '', points: +x.points || 0}));
  const drivers = (drv?.StandingsTable?.StandingsLists?.[0]?.DriverStandings || []).map(x => ({pos: +x.position, name: `${x.Driver?.givenName || ''} ${x.Driver?.familyName || ''}`.trim(), code: x.Driver?.code || '', nat: F1_NAT[x.Driver?.nationality] || '', team: x.Constructors?.[0]?.name || '', points: +x.points || 0, wins: +x.wins || 0}));
  const teams = (con?.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings || []).map(x => ({pos: +x.position, name: x.Constructor?.name || '', points: +x.points || 0, wins: +x.wins || 0}));
  out.f1 = {season: cal.RaceTable?.season || '', races, last: lr ? {round: +lr.round, name: lr.raceName.replace('Grand Prix', 'GP'), date: iso(lr.date, lr.time), results} : null, drivers, teams};
  console.log(`Formel 1 ${out.f1.season}: ${races.length} Rennen, letztes ${out.f1.last?.name || '-'} (${results.length}), Fahrer ${drivers.length}, Teams ${teams.length}`);
} catch (err) { console.log(`Formel 1: geht nicht (${err.message})`); }

// ---------- Tennis: Weltrangliste (ATP, WTA) und laufende Turniere (ESPN, ohne Schlüssel) ----------
out.tennis = {};
for (const tour of ['atp', 'wta']) {
  const t = {};
  try {
    const rk = await espn(`https://site.api.espn.com/apis/site/v2/sports/tennis/${tour}/rankings`);
    const list = rk.rankings?.[0]?.ranks || rk.ranks || [];
    t.rank = list.slice(0, 50).map(x => ({pos: x.current ?? x.rank, name: x.athlete?.displayName || x.athlete?.name || '', land: x.athlete?.flag?.alt || x.athlete?.citizenship || '', flag: x.athlete?.flag?.href || '', points: x.points ?? null, move: x.previous && x.current ? x.previous - x.current : 0})).filter(x => x.name);
    if (!t.rank.length) console.log(`Tennis ${tour} Rangliste leer, Schlüssel: ${Object.keys(rk).join(',')} ${JSON.stringify(rk).slice(0, 300)}`);
  } catch (err) { console.log(`Tennis ${tour} Rangliste: ${err.message}`); }
  try {
    const sb = await espn(`https://site.api.espn.com/apis/site/v2/sports/tennis/${tour}/scoreboard`);
    t.events = (sb.events || []).map(e => {
      const games = (e.groupings || []).flatMap(g => (g.competitions || []).map(c => ({round: c.round?.displayName || g.grouping?.displayName || '', date: c.date, done: !!c.status?.type?.completed, state: c.status?.type?.state || '',
        p: (c.competitors || []).map(x => ({name: x.athlete?.displayName || x.roster?.displayName || '', win: !!x.winner, sets: (x.linescores || []).map(l => l.value)}))}))).filter(g => g.p.length === 2 && g.p[0].name);
      return {name: e.name || e.shortName || '', place: e.venue?.displayName || '', from: e.date, to: e.endDate, games: games.sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 30)};
    }).filter(e => e.name);
    if (!t.events.length) console.log(`Tennis ${tour}: keine Turniere, Schlüssel ${Object.keys(sb).join(',')}`);
  } catch (err) { console.log(`Tennis ${tour} Turniere: ${err.message}`); }
  out.tennis[tour] = t;
  console.log(`Tennis ${tour}: Rangliste ${t.rank?.length || 0}, Turniere ${t.events?.length || 0} (${(t.events || []).map(e => e.name + ' ' + e.games.length).join(', ')})`);
}

writeFileSync(process.argv[2] || 'news.json', JSON.stringify(out));
// Kurse mit Verlauf in eine eigene Datei (größer, nur für Aktien-Fenster und Chat)
if (quotes.length) writeFileSync(process.argv[3] || 'quotes.json', JSON.stringify({saved: out.saved, quotes}));
if (!Object.keys(out.sources).length) process.exit(1);
