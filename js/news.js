/* G04ChatBot – Nachrichten.
   tagesschau.de: öffentliche Schnittstelle, geht direkt im Browser.
   n-tv, WELT, FOCUS, BILD, PlayStation, Nintendo: erlauben keinen Abruf aus dem Browser. Deshalb holt eine
   GitHub Action (.github/workflows/news.yml) die Schlagzeilen alle 30 Minuten in news.json im Zweig "news-daten".
   Fenster mit Rubriken, Schlagzeilen im Chat und ab und zu eine Schlagzeile in der Sprechblase. */
const NEWS_API = 'https://www.tagesschau.de/api2u/';
const NEWS_TABS = [['top', '⭐ Top'], ['inland', 'Inland'], ['ausland', 'Ausland'], ['wirtschaft', 'Wirtschaft'], ['sport', 'Sport'], ['wissen', 'Wissen'], ['region', '📍 Region']];
const NEWS_FEED_URL = 'https://raw.githubusercontent.com/PaulFV/G04ChatBot/news-daten/news.json';
const NEWS_FEEDS = [['ntv', 'n-tv'], ['welt', 'WELT'], ['focus', 'FOCUS'], ['bild', 'BILD'], ['ps5', '🎮 PlayStation'], ['nintendo', '🎮 Nintendo']];
const NEWS_FEED_WORDS = {ntv: /(^| )(n ?tv|ntv)( |$)/, welt: /(^| )(welt|n ?24)( |$)/, focus: /(^| )focus( |$)/, bild: /(^| )bild( |$)/,
  ps5: /(^| )(ps ?5|playstation|ps plus|sony)( |$)/, nintendo: /(^| )(nintendo|switch ?2?|mario|zelda|pokemon)( |$)/};
const isFeed = tab => NEWS_FEEDS.some(([k]) => k === tab);
const newsFeedOn = key => (rotorSettings().newsSrc || {})[key] !== false;
const NEWS_REGIONS = ['Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern', 'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen'];
const NEWS_KEEP_MS = 5 * 60000;          // so lange gilt eine geholte Liste
const NEWS_SAY_EVERY_MS = 15 * 60000;    // höchstens so oft eine Schlagzeile von selbst
const rotorNewsOn = () => rotorSettings().news !== false;
const rotorNewsAuto = () => rotorNewsOn() && rotorSettings().newsAuto !== false;
const newsRegion = () => rotorSettings().newsRegion || 1;   // 1 = Baden-Württemberg
let newsTab = 'top', newsAt = Date.now() + 4 * 60000;
const newsCache = {};

const newsUrl = tab => tab === 'top' ? NEWS_API + 'homepage/'
  : tab === 'region' ? `${NEWS_API}news/?regions=${newsRegion()}` : `${NEWS_API}news/?ressort=${tab}`;
// Quellen ohne Bilder im Feed (kicker, transfermarkt): ein passendes Bild aus der App
const feedPic = key => 'icons/tiles/' + ({f1: 'sport', tennis: 'sport', athletik: 'sport', boxen: 'sport', kicker: 'sport', sportschau: 'sport', sport1: 'sport', sport: 'sport', boerse: 'aktien', wirtschaft: 'aktien', krypto: 'krypto'}[key] || 'news') + '.svg';
async function newsFeed(key) {
  const hit = newsCache.feeds;
  let data = hit && Date.now() - hit.at < NEWS_KEEP_MS ? hit.data : null;
  if (!data) {
    const r = await fetch(NEWS_FEED_URL + '?t=' + Math.floor(Date.now() / NEWS_KEEP_MS), {referrerPolicy: 'no-referrer'});
    if (!r.ok) throw new Error('die Schlagzeilen sind gerade nicht da (' + r.status + ')');
    data = await r.json();
    newsCache.feeds = {at: Date.now(), data};
  }
  const src = data.sources?.[key];
  if (!src) throw new Error((NEWS_FEEDS.find(f => f[0] === key) || [, key])[1] + ' hat beim letzten Abruf nicht geantwortet');
  return src.items.map(n => ({title: n.title, top: src.name, text: n.text || '', date: n.date, url: n.url, img: n.img || feedPic(key), breaking: false}));
}
// tagesschau liefert viele Größen: die größte bis 960 Pixel nehmen (256 war unscharf)
function newsBigPic(v) {
  if (!v) return '';
  for (const k of ['16x9-960', '16x9-1280', '16x9-640', '16x9-512', '16x9-384', '16x9-256']) if (v[k]) return v[k];
  return Object.values(v)[0] || '';
}
async function newsGet(tab) {
  if (isFeed(tab)) return newsFeed(tab);
  const url = newsUrl(tab), hit = newsCache[url];
  if (hit && Date.now() - hit.at < NEWS_KEEP_MS) return hit.list;
  const r = await fetch(url, {referrerPolicy: 'no-referrer'});
  if (!r.ok) throw new Error('tagesschau.de antwortet nicht (' + r.status + ')');
  const list = ((await r.json()).news || []).filter(n => n.type === 'story' && n.title && (n.detailsweb || n.shareURL)).map(n => ({
    title: n.title, top: n.topline || '', text: n.firstSentence || '', date: n.date, url: n.detailsweb || n.shareURL,
    img: newsBigPic(n.teaserImage?.imageVariants), breaking: !!n.breakingNews}));
  newsCache[url] = {at: Date.now(), list};
  return list;
}
function newsTime(date) {
  const d = new Date(date), min = Math.round((Date.now() - d) / 60000);
  if (isNaN(min)) return '';
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  const time = d.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'});
  return d.toDateString() === new Date().toDateString() ? `${time} Uhr` : `${d.toLocaleDateString('de-DE', {day: 'numeric', month: 'numeric'})}, ${time} Uhr`;
}

/* ---------- Fenster ---------- */
async function drawNews(tab = newsTab) {
  newsTab = tab;
  document.querySelectorAll('[data-news]').forEach(b => b.setAttribute('aria-pressed', b.dataset.news === tab));
  $('newsRegionRow').hidden = tab !== 'region';
  const feed = NEWS_FEEDS.find(([k]) => k === tab);
  $('newsSource').textContent = `Quelle: ${feed ? feed[1].replace('🎮 ', '') : 'tagesschau.de (ARD)'}. Tippe auf eine Meldung, um sie dort zu lesen.`;
  const box = $('newsList');
  box.innerHTML = '<p class="hint">Ich hole die Nachrichten …</p>';
  try {
    const list = await newsGet(tab);
    if (tab !== newsTab) return;   // inzwischen eine andere Rubrik gewählt
    box.innerHTML = list.length ? list.slice(0, 30).map(n => `<a class="news-item${n.breaking ? ' breaking' : ''}" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">
      <img src="${esc(n.img || feedPic(tab))}" alt="" loading="lazy" referrerpolicy="no-referrer">
      <span><small>${esc(n.top)}${n.top ? ' · ' : ''}${newsTime(n.date)}</small><b>${esc(n.title)}</b>${n.text ? `<span>${esc(n.text)}</span>` : ''}</span></a>`).join('')
      : '<p class="hint">Hier gibt es gerade keine Meldungen.</p>';
    box.scrollTop = 0;
  } catch (err) { box.innerHTML = `<p class="hint">Das ging nicht: ${esc(err.message)}. Bist du online?</p>`; }
}
function showNews(open, tab = null) {
  if (open && !rotorNewsOn()) return;
  $('newsWin').hidden = !open;
  $('newsBtn').setAttribute('aria-expanded', open);
  if (!open) return;
  hideSay();
  $('helpWin').hidden = true;
  if (!$('settingsWin').hidden) showSettings(false);
  if (!$('chatWin').hidden) showChat(false);
  if (!$('kinoWin').hidden) showKino(false);
  if (typeof showMap === 'function' && !$('mapWin').hidden) showMap(false);
  if (isFeed(newsTab) && !newsFeedOn(newsTab)) newsTab = 'top';
  drawNewsTabs();
  drawNews(tab || newsTab);
  $('newsTabs').querySelector('[aria-pressed="true"]')?.scrollIntoView({inline: 'nearest', block: 'nearest'});
}
function drawNewsTabs() {
  $('newsTabs').innerHTML = [...NEWS_TABS, ...NEWS_FEEDS.filter(([k]) => newsFeedOn(k))]
    .map(([key, label]) => `<button type="button" data-news="${key}" aria-pressed="${key === newsTab}">${label}</button>`).join('');
}
$('newsRegion').innerHTML = NEWS_REGIONS.map((name, i) => `<option value="${i + 1}">${name}</option>`).join('');
$('newsRegion').onchange = e => { rotorSet('newsRegion', +e.target.value); drawNews('region'); };
$('newsBtn').onclick = () => showNews($('newsWin').hidden);
$('newsClose').onclick = () => showNews(false);
$('newsWin').addEventListener('click', e => { const b = e.target.closest('[data-news]'); if (b) drawNews(b.dataset.news); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('newsWin').hidden) showNews(false); });

/* ---------- Chat: „Was gibt es Neues?“, „Nachrichten“, „Sportnachrichten“ … ---------- */
const CHAT_NEWS = /(^| )(ps ?5|playstation|nintendo)( |$)|(sagt|schreibt|meldet|gibt es bei|gibts bei) (die |der )?(bild|welt|focus|n ?tv|ntv|tagesschau)( |$)|(^| )(news|nachrichten|nachricht|schlagzeilen?|tagesschau|neuigkeiten|meldungen)( |$)|sportnachrichten|wirtschaftsnachrichten|was gibt(s| es) neues|was (ist|war) (heute |gerade )?(los|passiert) in der welt|was ist (heute |gerade )?in der welt los/;
const newsAsked = core => CHAT_NEWS.test(core);
function newsTabFor(core) {
  const feed = NEWS_FEEDS.find(([k]) => NEWS_FEED_WORDS[k].test(core));
  if (feed) return feed[0];
  if (/sport|fussball|bundesliga/.test(core)) return 'sport';
  if (/wirtschaft|boerse|finanz/.test(core)) return 'wirtschaft';
  if (/ausland|welt/.test(core)) return 'ausland';
  if (/inland|deutschland|politik/.test(core)) return 'inland';
  if (/wissen|forschung|wissenschaft/.test(core)) return 'wissen';
  if (/region|regional|meiner gegend|bei mir|landes/.test(core) || NEWS_REGIONS.some(r => core.includes(chatNorm(r)))) return 'region';
  return 'top';
}
chatExtraSources.unshift(async question => {
  const core = chatNorm(question);
  if (!newsAsked(core)) return null;
  if (!rotorNewsOn()) return 'Die Nachrichten sind gerade ausgeschaltet. In den ⚙️ Einstellungen unter „Nachrichten“ kannst du sie wieder anmachen.';
  const tab = newsTabFor(core);
  const land = NEWS_REGIONS.findIndex(r => core.includes(chatNorm(r)));
  if (tab === 'region' && land >= 0 && land + 1 !== newsRegion()) rotorSet('newsRegion', land + 1);
  let list;
  try { list = await newsGet(tab); } catch (err) { return `Gerade komme ich nicht an die Nachrichten: ${err.message}. Versuch es gleich noch einmal.`; }
  if (!list.length) return 'Gerade finde ich dort keine Meldungen.';
  const feed = NEWS_FEEDS.find(([k]) => k === tab);
  if (feed && !newsFeedOn(tab)) return `${feed[1]} ist in den ⚙️ Einstellungen unter „Nachrichten“ ausgeschaltet.`;
  const names = {top: 'Die wichtigsten Nachrichten', inland: 'Nachrichten aus Deutschland', ausland: 'Nachrichten aus aller Welt', wirtschaft: 'Wirtschaftsnachrichten', sport: 'Sportnachrichten', wissen: 'Neues aus der Wissenschaft', region: `Nachrichten aus ${NEWS_REGIONS[newsRegion() - 1]}`};
  const name = feed ? `Neu bei ${feed[1].replace('🎮 ', '')}` : names[tab];
  chatThen = () => showNews(true, tab);
  return `${name}:\n${list.slice(0, 3).map(n => `• ${n.title}`).join('\n')}\n\nMehr zeige ich dir im 📰 Fenster. Quelle: ${feed ? feed[1].replace('🎮 ', '') : 'tagesschau.de'}`;
});

/* ---------- Von selbst: ab und zu eine neue Schlagzeile in der Sprechblase ----------
   Hier wird sie nur vorbereitet; sagen tut sie Rotor in seiner Runde in rotor.js, wenn er gerade still ist. */
let newsPending = null;
setInterval(async () => {
  const away = document.hidden;   // im Hintergrund: nur mit eingeschalteter Glocke, dann als Benachrichtigung
  if (newsPending || Date.now() < newsAt || !rotorNewsAuto() || (away ? !notifyOn() : !rotorInfosOn() || !rotorSettings().auto)) return;
  newsAt = Date.now() + NEWS_SAY_EVERY_MS;
  const pool = ['top', ...NEWS_FEEDS.map(([k]) => k).filter(newsFeedOn)];
  const said = store.get('newsSaid', []) || [];
  for (const tab of pool.sort(() => Math.random() - .5)) {
    try {
      const fresh = (await newsGet(tab)).find(n => !said.includes(n.url) && Date.now() - new Date(n.date) < 6 * 3600000);
      if (fresh && away) { store.set('newsSaid', [...said, fresh.url].slice(-80)); rbNotify('📰 ' + (fresh.top ? fresh.top.replace('🎮 ', '') : 'Nachrichten'), fresh.title, fresh.url); return; }
      if (fresh) { newsPending = fresh; return; }
    } catch { /* diese Quelle gerade nicht, die nächste */ }
  }
}, 20000);
function sayNews() {
  const n = newsPending;
  newsPending = null;
  if (!n) return;
  store.set('newsSaid', [...(store.get('newsSaid', []) || []), n.url].slice(-80));
  say(`📰 ${n.top ? n.top.replace('🎮 ', '') + ': ' : ''}${n.title}`);
}

// Kachel: die neueste Schlagzeile als Vorschau
async function newsTilePreview() {
  if (!rotorNewsOn()) return;
  try { const top = (await newsGet('top'))[0]; if (top) $('newsTileLine') && ($('newsTileLine').textContent = 'Neu: ' + top.title); } catch { /* dann bleibt der Text */ }
}
setTimeout(newsTilePreview, 2500);
setInterval(() => { if (!document.hidden) newsTilePreview(); }, NEWS_KEEP_MS + 1000);

function applyNews() {
  document.documentElement.classList.toggle('news-off', !rotorNewsOn());
  if (!rotorNewsOn() && !$('newsWin').hidden) showNews(false);
  $('newsRegion').value = newsRegion();
  if (!$('newsWin').hidden) drawNewsTabs();
}
applyNews();
