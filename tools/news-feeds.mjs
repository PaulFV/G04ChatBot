// G04ChatBot – holt Schlagzeilen von n-tv, WELT, FOCUS, BILD, PlayStation, Nintendo, Sport, Börse und Krypto (RSS),
// dazu Kurse von Börsen-Indizes, Aktien und Kryptowährungen, und schreibt alles in news.json.
// Läuft als GitHub Action (.github/workflows/news.yml), weil diese Seiten einen direkten Abruf aus dem Browser nicht erlauben.
// Gespeichert werden nur Titel, ein kurzer Anrisstext, Zeit und Link zum Original.
import {writeFileSync} from 'node:fs';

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
  nintendo: {name: 'Nintendo', urls: ['https://www.ntower.de/rss.xml', 'https://www.ntower.de/feed/', 'https://www.nintendo-online.de/rss.xml', 'https://www.nintendolife.com/feeds/latest']},
};
const PER_FEED = 20, TEXT_LEN = 200;

const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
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
    return {title: cut(plain(tag(item, 'title')), 200), text: cut(plain(tag(item, 'description') || tag(item, 'summary')), TEXT_LEN), date: isNaN(date) ? '' : date.toISOString(), url: link};
  }).filter(x => x.title && /^https:\/\//.test(x.url));
  if (!items.length) throw new Error('keine Meldungen');
  return items.slice(0, PER_FEED);
}

const out = {saved: new Date().toISOString(), sources: {}};
for (const [key, {name, urls}] of Object.entries(FEEDS)) {
  for (const url of urls) {
    try { out.sources[key] = {name, from: url, items: await readFeed(url)}; console.log(`${name}: ${out.sources[key].items.length} Meldungen von ${url}`); break; }
    catch (err) { console.log(`${name}: ${url} ging nicht (${err.message})`); }
  }
}

// ---------- Kurse: Indizes und Aktien (Yahoo Finance, sonst stooq), Krypto (CoinGecko) ----------
const STOCKS = [   // [Kürzel bei Yahoo, bei stooq, Name, Art]
  ['^GDAXI', '^dax', 'DAX', 'index'], ['^STOXX50E', '^sx5e', 'Euro Stoxx 50', 'index'], ['^DJI', '^dji', 'Dow Jones', 'index'], ['^GSPC', '^spx', 'S&P 500', 'index'], ['^IXIC', '^ndq', 'Nasdaq', 'index'],
  ['SAP.DE', 'sap.de', 'SAP', 'de'], ['SIE.DE', 'sie.de', 'Siemens', 'de'], ['ALV.DE', 'alv.de', 'Allianz', 'de'], ['MBG.DE', 'mbg.de', 'Mercedes-Benz', 'de'], ['VOW3.DE', 'vow3.de', 'Volkswagen', 'de'], ['DTE.DE', 'dte.de', 'Telekom', 'de'], ['RHM.DE', 'rhm.de', 'Rheinmetall', 'de'],
  ['AAPL', 'aapl.us', 'Apple', 'us'], ['MSFT', 'msft.us', 'Microsoft', 'us'], ['NVDA', 'nvda.us', 'Nvidia', 'us'], ['AMZN', 'amzn.us', 'Amazon', 'us'], ['GOOGL', 'googl.us', 'Alphabet (Google)', 'us'], ['META', 'meta.us', 'Meta', 'us'], ['TSLA', 'tsla.us', 'Tesla', 'us'],
  ['GC=F', 'xauusd', 'Gold', 'raw'], ['EURUSD=X', 'eurusd', 'Euro in Dollar', 'raw'],
];
const UA = {'user-agent': 'Mozilla/5.0 (G04ChatBot GitHub Action)', accept: 'application/json,text/csv,*/*'};
async function yahoo([sym, , name, kind]) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=1d`, {headers: UA, signal: AbortSignal.timeout(15000)});
  if (!r.ok) throw new Error(r.status);
  const m = (await r.json()).chart?.result?.[0]?.meta;
  if (!m || !m.regularMarketPrice) throw new Error('leer');
  const prev = m.chartPreviousClose || m.previousClose;
  return {name, kind, price: m.regularMarketPrice, change: prev ? (m.regularMarketPrice / prev - 1) * 100 : null, cur: m.currency || '', time: m.regularMarketTime ? new Date(m.regularMarketTime * 1000).toISOString() : ''};
}
async function stooq([, sym, name, kind]) {
  const r = await fetch(`https://stooq.com/q/l/?s=${encodeURIComponent(sym)}&f=sd2t2ohlcv&h&e=csv`, {headers: UA, signal: AbortSignal.timeout(15000)});
  if (!r.ok) throw new Error(r.status);
  const [, row] = (await r.text()).trim().split(/\r?\n/), f = (row || '').split(',');
  const close = +f[6], open = +f[3];
  if (!close) throw new Error('leer');
  return {name, kind, price: close, change: open ? (close / open - 1) * 100 : null, cur: sym.endsWith('.de') || sym === '^dax' || sym === '^sx5e' ? 'EUR' : 'USD', time: f[1] ? new Date(`${f[1]}T${f[2] || '00:00:00'}Z`).toISOString() : ''};
}
out.quotes = [];
for (const s of STOCKS) {
  try { out.quotes.push(await yahoo(s)); }
  catch (e1) { try { out.quotes.push(await stooq(s)); } catch (e2) { console.log(`Kurs ${s[2]}: geht nicht (${e1.message} / ${e2.message})`); } }
}
console.log(`Kurse: ${out.quotes.length} von ${STOCKS.length}`);
try {
  const r = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=eur&order=market_cap_desc&per_page=20&page=1&price_change_percentage=24h', {headers: UA, signal: AbortSignal.timeout(20000)});
  if (!r.ok) throw new Error(r.status);
  out.crypto = (await r.json()).map(c => ({id: c.id, name: c.name, sym: (c.symbol || '').toUpperCase(), price: c.current_price, change: c.price_change_percentage_24h, img: c.image}));
  console.log(`Krypto: ${out.crypto.length}`);
} catch (err) { console.log(`Krypto: geht nicht (${err.message})`); }

writeFileSync(process.argv[2] || 'news.json', JSON.stringify(out));
if (!Object.keys(out.sources).length) process.exit(1);
