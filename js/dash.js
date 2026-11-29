/* G04ChatBot – „Übersicht“ für Sport, Aktien, Krypto und Events: großes Raster aus Bildkarten und Info-Kästen.
   Am PC mehrere Spalten (Hauptkarte doppelt groß), auf Handy und Tablet untereinander. */
['sport', 'stocks', 'crypto', 'events'].forEach(k => BOARDS[k].tabs.unshift(['dash', '🏠 Übersicht']));
const dashCard = (n, big = false, pic = 'news') => `<a class="dcard${big ? ' big' : ''}" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">
  <img src="${esc(n.img || feedPic(pic))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.src='${feedPic(pic)}'">
  <span><small>${esc(n.top || '')}${n.top ? ' · ' : ''}${newsTime(n.date)}</small><b>${esc(n.title)}</b>${big && n.text ? `<em>${esc(n.text)}</em>` : ''}</span></a>`;
const dashBox = (icon, title, body, tab, more = 'Mehr', tall = 2) => `<section class="dbox rows${tall}"><h3><span>${icon} ${esc(title)}</span>${tab ? `<button type="button" data-board="${tab}">${esc(more)} ›</button>` : ''}</h3><div class="dbox-body">${body}</div></section>`;
function dashSpark(points) {
  const v = (points || []).map(p => p?.[1]).filter(x => x != null);
  if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1, up = v[v.length - 1] >= v[0];
  const d = v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * 60).toFixed(1)} ${(22 - (y - lo) / span * 20).toFixed(1)}`).join('');
  return `<svg class="spark" viewBox="0 0 60 24" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${up ? '#3df08f' : '#ff5f7a'}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
const dashRow = (name, sub, price, cur, change, points, img) => `<div class="drow">${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : ''}<span class="dn"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${dashSpark(points)}<span class="dv">${price == null ? '–' : moneyFmt(price, cur, priceDigits(price))}${moneyChange(change)}</span></div>`;
// Bildkarten und Kästen abwechselnd: [Hauptkarte, Kasten, Kasten, Karte, Karte, Kasten, Karte …]
function dashMix(cards, boxes) {
  const out = [];
  if (cards.length) out.push(cards.shift());
  while (cards.length || boxes.length) {
    if (boxes.length) out.push(boxes.shift());
    for (let i = 0; i < 2 && cards.length; i++) out.push(cards.shift());
  }
  return `<div class="dash">${out.join('')}</div>`;
}
const dashNews = async key => { try { return await boardNews(key); } catch { return []; } };
async function drawDash(kind) {
  const box = $('boardList'), note = $('boardSource');
  let html = '';
  if (kind === 'sport') {
    const [table, next, res, news1, news2] = await Promise.all([sportGet('table').catch(() => null), sportGet('next').catch(() => null), sportGet('results').catch(() => null), dashNews('sportschau'), dashNews('kicker')]);
    const league = sportLeague()[0];
    const boxes = [
      table?.rows?.length ? dashBox('📊', 'Tabelle ' + league, `<table class="dtable">${table.rows.slice(0, 10).map(r => `<tr><td>${r.rank}</td><td>${esc(r.team)}</td><td>${r.played}</td><td><b>${r.points}</b></td></tr>`).join('')}</table>`, 'table', 'Ganze Tabelle', 3) : '',
      next?.games?.length ? dashBox('📅', 'Nächste Spiele', next.games.slice(0, 6).map(g => `<div class="dgame"><small>${sportDay(g.date)}, ${new Date(g.date).toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})}</small><span>${esc(g.home)} – ${esc(g.away)}</span></div>`).join(''), 'next', 'Alle', 3) : '',
      typeof f1DashBox === 'function' ? await f1DashBox() : '',
      res?.games?.length ? dashBox('🏆', 'Ergebnisse', res.games.filter(g => g.hs != null && g.hs !== '').slice(0, 6).map(g => `<div class="dgame"><span>${esc(g.home)}</span><b>${esc(g.hs)}:${esc(g.as)}</b><span>${esc(g.away)}</span></div>`).join(''), 'results', 'Alle', 2) : '',
    ].filter(Boolean);
    const cards = [...news1, ...news2].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 14).map((n, i) => dashCard(n, i === 0, 'sport'));
    html = dashMix(cards, boxes);
    note.textContent = `Übersicht: Fußball (${league}, Liga unter „Tabelle“ wählbar), Nachrichten von Sportschau und kicker`;
  } else if (kind === 'stocks') {
    const [data, news] = await Promise.all([moneyQuotes().catch(() => ({quotes: []})), dashNews('boerse')]);
    const q = data.quotes || [], by = Object.fromEntries(q.map(x => [x.s, x])), row = x => dashRow(x.name, x.kind === 'index' ? '' : x.s.replace(/\.DE$/, ''), x.price, quoteCur(x), x.change, x.m);
    const movers = q.filter(x => x.kind !== 'index' && x.change != null).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 6);
    const mine = watchStocks().map(s => by[s]).filter(Boolean);
    const boxes = [
      dashBox('🌍', 'Indizes', ['^GDAXI', '^STOXX50E', '^DJI', '^GSPC', '^IXIC'].map(s => by[s]).filter(Boolean).map(row).join(''), 'quotes', 'Alle Kurse', 2),
      dashBox('🚀', 'Größte Bewegungen', movers.map(row).join(''), 'quotes', 'Alle Kurse', 2),
      dashBox('⭐', 'Meine Watchlist', mine.length ? mine.slice(0, 6).map(row).join('') : '<p class="hint">Noch leer. Unter „Kurse“ einen Wert mit ☆ merken.</p>', 'quotes', 'Bearbeiten', 2),
      dashBox('🪙', 'Rohstoffe und Währungen', q.filter(x => x.kind === 'raw').slice(0, 5).map(row).join(''), 'quotes', 'Mehr', 2),
    ];
    html = dashMix(news.slice(0, 12).map((n, i) => dashCard(n, i === 0, 'boerse')), boxes);
    note.textContent = `Übersicht: Kurse von Yahoo Finance, etwa alle 30 Minuten neu · ${moneyStand(data.saved)} · Börsen-Nachrichten · Keine Anlageberatung`;
  } else if (kind === 'crypto') {
    const [coins, news] = await Promise.all([moneyCoins().catch(() => ({list: []})), dashNews('krypto')]);
    const list = coins.list || [], row = c => dashRow(c.name, c.sym, c.price, 'EUR', c.change, null, c.img);
    const watch = watchCoins(), mine = list.filter(c => watch.some(w => coinSame(w, c.id, c.sym)));
    const boxes = [
      dashBox('🏆', coins.src === 'bv' ? 'Meistgehandelt bei Bitvavo' : 'Die größten Coins', list.slice(0, 7).map(row).join(''), 'coins', 'Alle Kurse', 3),
      dashBox('🚀', 'Größte Bewegungen (24 Std.)', [...list].filter(c => c.change != null).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 5).map(row).join(''), 'coins', 'Alle Kurse', 2),
      dashBox('⭐', 'Meine Watchlist', mine.length ? mine.slice(0, 6).map(row).join('') : '<p class="hint">Noch leer. Unter „Kurse“ einen Coin mit ☆ merken.</p>', 'coins', 'Bearbeiten', 2),
    ];
    html = dashMix(news.slice(0, 12).map((n, i) => dashCard(n, i === 0, 'krypto')), boxes);
    note.textContent = `Übersicht: Kurse von ${coins.src === 'bv' ? 'Bitvavo' : 'CoinGecko'} in Euro, Nachrichten von BTC-ECHO · Keine Anlageberatung`;
  } else if (kind === 'events') {
    const all = eventsComing(await eventsData());
    const save = evWhen; evWhen = 'we'; const weekend = all.filter(evInWindow); evWhen = save;
    const home = chatNorm(mapHome().split(',')[0] || '');
    const near = home ? all.filter(e => chatNorm(e.c).includes(home) || chatNorm(e.l || '') === home) : [];
    const pic = k => ({sport: 'sport', film: 'kino', music: 'events', trad: 'events'}[k] || 'events');
    const evCard = (e, big) => `<button type="button" class="dcard ev${big ? ' big' : ''}" data-evgo="${esc(e.c)}"><img src="icons/tiles/${pic(e.k)}.svg" alt="" loading="lazy" style="filter:hue-rotate(${({music: 0, art: 140, tech: 200, trad: 300, food: 40, play: 90, film: 0, sport: 0}[e.k] || 0) + (e.n.length % 5) * 12}deg)">
      <span class="ev-badge"><b>${evDate(e.s).getDate()}</b>${evDate(e.s).toLocaleDateString('de-DE', {month: 'short'})}</span>
      <span><small>${esc(EV_NAMES[e.k] || '')} · ${esc(e.c)}</small><b>${esc(e.n)}</b><em>${evSpan(e)}${e.guess ? ' (voraussichtlich)' : ''}</em>${big && e.d ? `<em>${esc(e.d)}</em>` : ''}</span></button>`;
    const line = e => `<div class="dgame"><small>${evDay(e.s)}</small><span>${esc(e.n)} · ${esc(e.c)}</span></div>`;
    const boxes = [
      dashBox('🗓️', 'Dieses Wochenende', weekend.length ? weekend.slice(0, 7).map(line).join('') : '<p class="hint">Am Wochenende steht kein fester Termin an.</p>', 'ev:all', 'Alle', 3),
      dashBox('📍', home ? 'In ' + mapHome().split(',')[0] : 'In deiner Nähe', near.length ? near.slice(0, 6).map(line).join('') : `<p class="hint">${home ? 'Dort habe ich keinen festen Termin. Such oben unter „Alle“ eine Stadt in der Nähe.' : 'Trag in den Einstellungen unter „Karte“ deinen Ort ein, dann stehen hier Events bei dir.'}</p>`, 'ev:all', 'Suchen', 2),
      dashBox('🎄', 'Feste und Märkte', all.filter(e => e.k === 'trad').slice(0, 6).map(line).join(''), 'ev:trad', 'Alle', 2),
      dashBox('🎵', 'Musik und Festivals', all.filter(e => e.k === 'music').slice(0, 6).map(line).join(''), 'ev:music', 'Alle', 2),
    ];
    html = dashMix(all.slice(0, 14).map((e, i) => evCard(e, i === 0)), boxes);
    note.textContent = 'Übersicht: feste jährliche Termine aus G04Event, ohne Gewähr. Tippe auf ein Event für alle Termine dieser Stadt.';
  }
  if (boardTab !== 'dash') return;
  box.innerHTML = html || '<p class="hint">Gerade sind keine Daten da.</p>';
}
$('boardWin').addEventListener('click', e => { const ev = e.target.closest('[data-evgo]'); if (ev) { marketQuery.ev = ev.dataset.evgo; drawBoard('ev:all'); } });
