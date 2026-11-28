/* G04ChatBot – Kacheln Sport, Aktien und Krypto.
   Sport: tagesschau.de (direkt) und kicker, Sportschau, SPORT1 (über die GitHub Action, news.json).
   Aktien: Kurse von Indizes und Aktien (GitHub Action, etwa alle 30 Minuten), Börsen- und Wirtschaftsnachrichten.
   Krypto: Kurse live von CoinGecko (sonst aus news.json), Krypto-Nachrichten.
   Keine Anlageberatung: Rotor zeigt nur Kurse und Nachrichten. */
const BOARDS = {
  sport: {title: '⚽ Sport', tabs: [['ts:sport', 'tagesschau'], ['kicker', 'kicker'], ['sportschau', 'Sportschau'], ['sport1', 'Mehr Sport']]},
  stocks: {title: '📈 Aktien', tabs: [['quotes', '📈 Kurse'], ['boerse', '📰 Börse'], ['ts:wirtschaft', 'Wirtschaft']]},
  crypto: {title: '🪙 Krypto', tabs: [['coins', '🪙 Kurse'], ['krypto', '📰 Krypto-News']]},
};
const BOARD_NAMES = {kicker: 'kicker', sportschau: 'Sportschau', sport1: 'Mehr Sport', boerse: 'Börse', krypto: 'Krypto'};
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
  const src = (await moneyData()).sources?.[key];
  if (!src) throw new Error((BOARD_NAMES[key] || key) + ' hat beim letzten Abruf nicht geantwortet');
  boardFrom = src.from ? new URL(src.from).hostname.replace(/^(www|rss|newsfeed)\./, '') : '';
  return src.items.map(n => ({title: n.title, top: src.name, text: n.text || '', date: n.date, url: n.url, img: '', breaking: false}));
}
let coinsCache = null;
async function moneyCoins() {
  if (coinsCache && Date.now() - coinsCache.at < 60000) return coinsCache;
  try {
    const r = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=eur&order=market_cap_desc&per_page=20&page=1&price_change_percentage=24h', {referrerPolicy: 'no-referrer'});
    if (!r.ok) throw new Error(r.status);
    const list = (await r.json()).map(c => ({id: c.id, name: c.name, sym: (c.symbol || '').toUpperCase(), price: c.current_price, change: c.price_change_percentage_24h, img: c.image}));
    coinsCache = {at: Date.now(), list, live: true};
  } catch {   // CoinGecko gerade nicht erreichbar: die Kurse der letzten halben Stunde
    const data = await moneyData();
    if (!data.crypto?.length) throw new Error('die Kurse sind gerade nicht da');
    coinsCache = {at: Date.now(), list: data.crypto, live: false, saved: data.saved};
  }
  return coinsCache;
}
const moneyStand = iso => iso ? `Stand: ${newsTime(iso)}` : '';
async function drawBoard(tab = boardTab) {
  boardTab = tab; boardFor[boardKind] = tab;
  document.querySelectorAll('[data-board]').forEach(b => b.setAttribute('aria-pressed', b.dataset.board === tab));
  const box = $('boardList'), note = $('boardSource');
  box.innerHTML = '<p class="hint">Ich hole die Daten …</p>';
  try {
    if (tab === 'quotes') {
      const data = await moneyData(), q = data.quotes || [];
      if (tab !== boardTab) return;
      if (!q.length) throw new Error('die Kurse sind gerade nicht da');
      const group = (kind, name) => { const rows = q.filter(x => x.kind === kind); return rows.length ? `<h3 class="board-h">${name}</h3>` + rows.map(x => `<div class="quote"><b>${esc(x.name)}</b><span>${moneyFmt(x.price, x.kind === 'index' ? '' : x.cur, 2)}</span>${moneyChange(x.change)}</div>`).join('') : ''; };
      box.innerHTML = group('index', 'Indizes (Punkte)') + group('de', 'Deutsche Aktien') + group('us', 'US-Aktien') + group('raw', 'Gold und Euro');
      note.textContent = `Kurse von Yahoo Finance, etwa alle 30 Minuten neu · ${moneyStand(data.saved)} · Keine Anlageberatung`;
    } else if (tab === 'coins') {
      const {list, live, saved} = await moneyCoins();
      if (tab !== boardTab) return;
      box.innerHTML = list.map(c => `<div class="quote">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<b>${esc(c.name)} <small>${esc(c.sym)}</small></b><span>${moneyFmt(c.price)}</span>${moneyChange(c.change)}</div>`).join('');
      note.textContent = `Kurse in Euro von CoinGecko, Änderung seit gestern · ${live ? 'live' : moneyStand(saved)} · Keine Anlageberatung`;
    } else {
      const list = await boardNews(tab);
      if (tab !== boardTab) return;
      box.innerHTML = list.length ? list.slice(0, 30).map(n => `<a class="news-item" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">
        ${n.img ? `<img src="${esc(n.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        <span><small>${esc(n.top)}${n.top ? ' · ' : ''}${newsTime(n.date)}</small><b>${esc(n.title)}</b>${n.text ? `<span>${esc(n.text)}</span>` : ''}</span></a>`).join('')
        : '<p class="hint">Hier gibt es gerade keine Meldungen.</p>';
      note.textContent = `Quelle: ${tab.startsWith('ts:') ? 'tagesschau.de (ARD)' : boardFrom || BOARD_NAMES[tab]}. Tippe auf eine Meldung, um sie dort zu lesen.`;
    }
    box.scrollTop = 0;
  } catch (err) { box.innerHTML = `<p class="hint">Das ging nicht: ${esc(err.message)}. Bist du online?</p>`; }
}
function showBoard(open, kind = boardKind, tab = null) {
  $('boardWin').hidden = !open;
  ['sportTile', 'stocksTile', 'cryptoTile'].forEach(id => $(id).setAttribute('aria-expanded', open && id.startsWith(kind)));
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
  let data; try { data = await moneyData(); } catch { data = null; }
  const q = data?.quotes || [];
  const named = q.filter(x => core.includes(chatNorm(x.name).split(' ')[0]) && x.name.length > 2);
  if (!stockWords.test(core) && !(named.length && /(aktie|kurs|steht|macht|boerse|wert)/.test(core))) return null;
  if (!q.length) return 'Gerade habe ich keine Börsenkurse. Versuch es gleich noch einmal.';
  const show = (named.length ? named : q.filter(x => x.kind === 'index')).slice(0, 5);
  chatThen = () => showBoard(true, 'stocks', 'quotes');
  return `Börse (${moneyStand(data.saved)}):\n${show.map(x => `• ${x.name}: ${moneyFmt(x.price, x.kind === 'index' ? '' : x.cur, 2)} (${x.change >= 0 ? '+' : ''}${(x.change || 0).toFixed(2).replace('.', ',')} %)`).join('\n')}\n\nMehr im 📈 Aktien-Fenster. Keine Anlageberatung.`;
});
