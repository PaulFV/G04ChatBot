/* G04ChatBot – Kachel Events: Veranstaltungen in ganz Deutschland, nach Stadt, Name und Thema.
   Grundstock: die jährlichen Termine aus G04Event (data/events.json, 181 Events in 67 Städten).
   Mit eigenem Ticketmaster-Schlüssel (Einstellungen → 🔑) dazu Konzerte, Sport, Shows und Theater mit Tickets. */
const EV_CATS = [['all', '📅 Alle'], ['music', '🎵 Musik'], ['sport', '⚽ Sport'], ['tech', '🏢 Messen'], ['art', '🎭 Kultur'], ['film', '🎬 Film und Kino'], ['trad', '🎄 Feste und Märkte'], ['food', '🍷 Essen'], ['play', '🎲 Spiele']];
const EV_NAMES = Object.fromEntries(EV_CATS.map(([k, l]) => [k, l]));
const EV_TM = {music: 'Music', sport: 'Sports', art: 'Arts & Theatre', film: 'Film', play: 'Miscellaneous'};
BOARDS.events = {title: '🎪 Events', tabs: EV_CATS.map(([k, l]) => ['ev:' + k, l])};
let eventsList = null, evWhen = 'all';
async function eventsData() {
  if (!eventsList) eventsList = await fetch('data/events.json').then(r => r.json());
  return eventsList;
}
const evDate = s => new Date(s + 'T12:00:00');
const evYear = (s, n) => { const d = evDate(s); d.setFullYear(d.getFullYear() + n); return d.toISOString().slice(0, 10); };
// jährliche Termine: schon vorbei → voraussichtlich nächstes Jahr wieder
function eventsComing(list) {
  const today = new Date().toISOString().slice(0, 10);
  return list.map(e => e.e >= today ? e : {...e, s: evYear(e.s, 1), e: evYear(e.e, 1), guess: true}).sort((a, b) => a.s.localeCompare(b.s));
}
const evDay = s => evDate(s).toLocaleDateString('de-DE', {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'});
const evSpan = e => e.s === e.e ? evDay(e.s) : `${evDay(e.s)} bis ${evDay(e.e)}`;
function evInWindow(e) {
  if (evWhen === 'all') return true;
  const now = new Date(), start = evDate(e.s), end = evDate(e.e);
  if (evWhen === '30') return start <= new Date(+now + 30 * 864e5) && end >= new Date(now.toDateString());
  const sat = new Date(now); sat.setDate(now.getDate() + ((6 - now.getDay() + 7) % 7)); const fri = new Date(sat - 864e5), sun = new Date(+sat + 864e5);
  fri.setHours(0, 0, 0, 0); sun.setHours(23, 59, 0, 0);
  return start <= sun && end >= fri;
}
/* ---------- Ticketmaster (nur mit eigenem Schlüssel) ---------- */
const tmCache = {};
async function tmEvents(cat, query) {
  const key = (apiKeys().tmKey || '').trim();
  if (!key) return null;
  const q = (query || '').trim(), id = cat + '|' + q;
  if (tmCache[id] && Date.now() - tmCache[id].at < 300000) return tmCache[id].list;
  const p = new URLSearchParams({countryCode: 'DE', locale: 'de-de', size: '40', sort: 'date,asc', apikey: key});
  if (EV_TM[cat]) p.set('classificationName', EV_TM[cat]);
  if (q) p.set('keyword', q);
  else if (mapHome()) p.set('city', mapHome().split(',')[0]);
  const d = await apiGet('https://app.ticketmaster.com/discovery/v2/events.json?' + p);
  let list = (d._embedded?.events || []).map(e => ({n: e.name, url: e.url, s: e.dates?.start?.localDate || '', time: (e.dates?.start?.localTime || '').slice(0, 5),
    c: e._embedded?.venues?.[0]?.city?.name || '', where: e._embedded?.venues?.[0]?.name || '', img: (e.images || []).filter(i => i.ratio === '16_9').sort((a, b) => a.width - b.width).find(i => i.width >= 300)?.url || ''}));
  if (!list.length && q && !EV_TM[cat]) {   // Suchwort war vielleicht eine Stadt
    p.delete('keyword'); p.set('city', q);
    const d2 = await apiGet('https://app.ticketmaster.com/discovery/v2/events.json?' + p);
    list = (d2._embedded?.events || []).map(e => ({n: e.name, url: e.url, s: e.dates?.start?.localDate || '', time: (e.dates?.start?.localTime || '').slice(0, 5), c: e._embedded?.venues?.[0]?.city?.name || '', where: e._embedded?.venues?.[0]?.name || '', img: (e.images || []).find(i => i.ratio === '16_9')?.url || ''}));
  }
  tmCache[id] = {at: Date.now(), list};
  return list;
}
function evFind(list, query) {
  const q = chatNorm(query || '');
  if (!q) return list;
  const words = q.split(' ').filter(w => w.length > 1);
  return list.filter(e => { const hay = chatNorm([e.n, e.c, e.l, e.d, EV_NAMES[e.k] || ''].join(' ')); return words.every(w => hay.includes(w)); });
}
async function drawEvents(tab) {
  const cat = tab.slice(3), box = $('boardList'), query = marketQuery.ev || '';
  const all = eventsComing(await eventsData());
  if (tab !== boardTab) return;
  const hits = evFind(all.filter(e => cat === 'all' || e.k === cat), query).filter(evInWindow);
  const when = `<div class="chart-tabs league-tabs">${[['all', 'Alle kommenden'], ['we', 'Dieses Wochenende'], ['30', 'Nächste 30 Tage']].map(([k, l]) => `<button type="button" data-evwhen="${k}" aria-pressed="${k === evWhen}">${l}</button>`).join('')}${cat === 'film' ? '<button type="button" data-evkino>🎬 Kinoprogramm öffnen</button>' : ''}</div>`;
  const row = e => `<div class="event"><div class="ev-date"><b>${evDate(e.s).getDate()}</b><small>${evDate(e.s).toLocaleDateString('de-DE', {month: 'short'})}</small></div>
    <div class="ev-main"><small>${esc(EV_NAMES[e.k] || '')} · ${esc(e.c)}${e.l && e.l !== e.c ? ', ' + esc(e.l) : ''}</small><b>${esc(e.n)}</b><span>${evSpan(e)}${e.guess ? ' (voraussichtlich)' : ''}${e.r ? ' · ' + esc(e.r) : ''}</span>${e.d ? `<p>${esc(e.d)}</p>` : ''}</div>
    <button type="button" class="ev-map" data-evmap="${esc(e.n + ', ' + e.c)}" title="Auf der Karte zeigen">🗺️</button></div>`;
  let html = when + `<h3 class="board-h">${query ? `🔎 ${esc(query)}` : 'Feste Termine in Deutschland'} (${hits.length})</h3>` + (hits.length ? hits.slice(0, 80).map(row).join('') : '<p class="hint">Dazu habe ich keinen festen Termin. Versuch eine größere Stadt in der Nähe oder ein anderes Thema.</p>');
  const tmOn = apiKeys().tmKey && !['tech', 'trad', 'food'].includes(cat);
  box.innerHTML = (tmOn ? when + '<h3 class="board-h">🎫 Konzerte, Shows und Tickets</h3><p class="hint" id="tmSlot">Ich frage Ticketmaster …</p>' + html.slice(when.length) : html);
  $('boardSource').textContent = `Feste jährliche Termine aus G04Event${apiKeys().tmKey ? ', Tickets von Ticketmaster' : '. Mit eigenem Ticketmaster-Schlüssel (Einstellungen → 🔑) siehst du auch Konzerte und Shows mit Tickets'}. Termine ohne Gewähr.`;
  if (!tmOn) return;
  try {
    const tm = (await tmEvents(cat, query)).filter(e => evWhen === 'all' || evInWindow({s: e.s, e: e.s}));
    if (tab !== boardTab || !$('tmSlot')) return;
    $('tmSlot').outerHTML = tm.length ? tm.map(e => `<a class="event tm" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer"><div class="ev-date"><b>${e.s ? evDate(e.s).getDate() : '?'}</b><small>${e.s ? evDate(e.s).toLocaleDateString('de-DE', {month: 'short'}) : ''}</small></div>
      <div class="ev-main"><small>${esc(e.c)}${e.where ? ' · ' + esc(e.where) : ''}</small><b>${esc(e.n)}</b><span>${e.s ? evDay(e.s) : ''}${e.time ? ', ' + e.time + ' Uhr' : ''} · Tickets</span></div>${e.img ? `<img src="${esc(e.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</a>`).join('')
      : '<p class="hint">Ticketmaster hat dazu gerade nichts.</p>';
  } catch (err) { if ($('tmSlot')) $('tmSlot').textContent = `Ticketmaster antwortet nicht: ${err.message}.`; }
}
$('boardWin').addEventListener('click', e => {
  const w = e.target.closest('[data-evwhen]'), m = e.target.closest('[data-evmap]'), k = e.target.closest('[data-evkino]');
  if (w) { evWhen = w.dataset.evwhen; drawBoard(boardTab); }
  if (m) { showBoard(false); showMap(true, {q: m.dataset.evmap}); }
  if (k) { showBoard(false); $('kinoBtn')?.click(); }
});
$('eventsTile').onclick = () => showBoard($('boardWin').hidden || boardKind !== 'events', 'events');

/* ---------- Chat: „Events in München“, „Konzerte in Stuttgart“, „Was ist los in Köln?“ ---------- */
chatExtraSources.unshift(async question => {
  const core = chatNorm(question);
  if (!/(event|veranstaltung|konzert|festival|messe|was ist los|was laeuft|weihnachtsmarkt|volksfest|ausgehen)/.test(core)) return null;
  const all = eventsComing(await eventsData().catch(() => []));
  const cities = [...new Set(all.map(e => chatNorm(e.c)))].filter(c => core.includes(c));
  let cat = /konzert|musik|festival/.test(core) ? 'music' : /messe/.test(core) ? 'tech' : /weihnachtsmarkt|volksfest|markt/.test(core) ? 'trad' : 'all';
  let hits = all.filter(e => (cat === 'all' || e.k === cat || (cat === 'music' && /festival/i.test(e.n))) && (!cities.length || cities.includes(chatNorm(e.c))));
  if (/weihnachtsmarkt/.test(core)) hits = hits.filter(e => /weihnacht|christkind|advent/i.test(e.n));
  chatThen = () => { marketQuery.ev = cities.length ? all.find(e => chatNorm(e.c) === cities[0]).c : ''; showBoard(true, 'events', 'ev:' + cat); };
  if (!hits.length) return `Dazu habe ich gerade keinen festen Termin${cities.length ? ' in dieser Stadt' : ''}. Schau ins 🎪 Events-Fenster.`;
  return `${cities.length ? 'In ' + all.find(e => chatNorm(e.c) === cities[0]).c : 'In Deutschland'} als Nächstes:\n${hits.slice(0, 5).map(e => `• ${e.n} (${e.c}): ${evSpan(e)}`).join('\n')}\n\nMehr im 🎪 Events-Fenster.`;
});
