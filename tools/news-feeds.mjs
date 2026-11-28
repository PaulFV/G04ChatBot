// G04ChatBot – holt Schlagzeilen von n-tv, WELT, FOCUS, BILD, PlayStation und Nintendo (RSS) und schreibt news.json.
// Läuft als GitHub Action (.github/workflows/news.yml), weil diese Seiten einen direkten Abruf aus dem Browser nicht erlauben.
// Gespeichert werden nur Titel, ein kurzer Anrisstext, Zeit und Link zum Original.
import {writeFileSync} from 'node:fs';

const FEEDS = {
  ntv: {name: 'n-tv', urls: ['https://www.n-tv.de/rss', 'https://www.n-tv.de/23.rss']},
  welt: {name: 'WELT', urls: ['https://www.welt.de/feeds/latest.rss', 'https://www.welt.de/feeds/topnews.rss']},
  focus: {name: 'FOCUS', urls: ['https://rss.focus.de/fol/XML/rss_folnews.xml', 'https://www.focus.de/rss']},
  bild: {name: 'BILD', urls: ['https://www.bild.de/rssfeeds/vw-alles/vw-alles-26970192,dzbildplus=true,sort=1,teaserbildmobil=false,view=rss2.bild.xml', 'https://www.bild.de/feed/alles.xml']},
  ps5: {name: 'PlayStation', urls: ['https://blog.de.playstation.com/feed/', 'https://www.play3.de/feed/']},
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
writeFileSync(process.argv[2] || 'news.json', JSON.stringify(out));
if (!Object.keys(out.sources).length) process.exit(1);
