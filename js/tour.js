/* G04ChatBot – Rotor stellt die Kacheln vor: ab und zu fliegt er aus der Kopfleiste zu einer Kachel,
   zeigt darauf und erzählt, was es dort Neues gibt (Schlagzeile, Spiele, Kurse, Events …). Danach fliegt er zurück.
   Schalter „tour“ und Häufigkeit „tourEvery“ in den Einstellungen. Nutzt die Ausflug-Andockstelle rbTrip aus rotor-env.js. */

// „Weniger Bewegung“ heißt jetzt „Rotor bewegt sich“ (an = gut). Wer den alten Schalter aus Versehen an hatte: einmal zurück auf Bewegung
if (!store.get('stillFlip', false)) { store.set('stillFlip', true); if (rotorSettings().still) rotorSet('still', false); }

const TOUR_EVERY = {rare: 420000, normal: 180000, often: 90000};
const TOUR_FLY_MS = 1500, TOUR_BACK_MS = 1300;
const tour = {at: Date.now() + 25000 - TOUR_EVERY.normal, last: '', seen: new Set(), busy: false};
const tourOn = () => rotorSettings().tour !== false && !rotorStill() && rotorInfosOn();
const tourEase = u => u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
const tourNum = (v, d = 2) => Number(v).toLocaleString('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d});
const tourPct = v => (v >= 0 ? '+' : '−') + tourNum(Math.abs(v), 1) + ' %';
const tourPick = list => list[Math.floor(Math.random() * list.length)];
function tourDay(d) {
  const day = new Date(d), today = new Date(), t = day.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'});
  const diff = Math.round((new Date(day.toDateString()) - new Date(today.toDateString())) / 86400000);
  return (diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : diff === -1 ? 'Gestern' : day.toLocaleDateString('de-DE', {weekday: 'long'})) + ` um ${t} Uhr`;
}

// Was er zu jeder Kachel sagt: zuerst echte Neuigkeiten, sonst eine kurze Beschreibung
const TOUR_ABOUT = {
  chatTile: ['Hier kannst du mit mir schreiben. Oder tipp auf 🎤 und red einfach mit mir!', 'Frag mich hier alles: Wetter, Witze, Wissen, Nachrichten.'],
  newsBtn: ['Hier findest du die Nachrichten von tagesschau, n-tv, WELT und mehr.'],
  kinoBtn: ['Hier siehst du, was heute im Kino läuft und welche Filme bald starten. 🍿', 'Kinoprogramm und „Demnächst im Kino“: alles hier drin!'],
  mapBtn: ['Mit der Karte findest du Orte, Wege und was es in deiner Nähe gibt. 🗺️', 'Wohin soll es gehen? Hier ist die Karte.'],
  wikiTile: ['Hier erkläre ich dir Dinge mit der Wikipedia. 📚'],
  eventsTile: ['Hier stehen Konzerte, Messen, Sport und Feste in ganz Deutschland. 🎉'],
  sportTile: ['Fußball, Formel 1, Tennis, Boxen: hier gibt es Ergebnisse, Tabellen und News. ⚽'],
  stocksTile: ['Hier siehst du DAX, Aktien und Charts. Deine Lieblingswerte kannst du dir merken. 📈'],
  cryptoTile: ['Bitcoin, Ethereum und Co.: hier siehst du die Kurse live. 🪙'],
};
const TOUR_NEWS = {
  async newsBtn() {
    const list = await newsGet('top'), n = list.find(x => !tour.seen.has(x.title));
    if (!n) return '';
    tour.seen.add(n.title);
    return `📰 Neu in den Nachrichten: „${n.title}“`;
  },
  async sportTile() {
    const data = await moneyData(), now = Date.now(), lines = [];
    for (const [lg, name] of [['ger.1', 'Bundesliga'], ['uefa.champions', 'Champions League'], ['ger.2', '2. Liga']]) {
      const f = data.football?.[lg];
      if (!f) continue;
      const next = (f.next || []).find(g => new Date(g.date) > now - 7200000 && new Date(g.date) - now < 2 * 86400000);
      if (next) lines.push(`⚽ ${tourDay(next.date)}: ${next.home} gegen ${next.away} (${name}).`);
      const last = [...(f.games || [])].filter(g => g.hs !== undefined && g.hs !== '').sort((a, b) => b.date.localeCompare(a.date))[0];
      if (last && now - new Date(last.date) < 3 * 86400000) lines.push(`⚽ ${name}: ${last.home} ${last.hs}:${last.as} ${last.away}.`);
      if (lg === 'ger.1' && f.table?.[0]) lines.push(`🏆 Tabellenführer der Bundesliga: ${f.table[0].team} mit ${f.table[0].points} Punkten.`);
    }
    if (typeof f1Data === 'function') try {
      const f1 = await f1Data(), r = f1 && f1Next(f1);
      if (r) lines.push(`🏎️ Nächstes Formel-1-Rennen: ${r.name || r.raceName || 'Grand Prix'}, ${tourDay(r.date)}.`);
    } catch { /* ohne Formel 1 */ }
    return lines.length ? tourPick(lines) : '';
  },
  async stocksTile() {
    const q = (await moneyQuotes()).quotes || [], dax = q.find(x => x.s === '^GDAXI');
    const shares = q.filter(x => x.kind !== 'index' && typeof x.change === 'number').sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    const lines = [];
    if (dax) lines.push(`📈 Der DAX steht bei ${tourNum(dax.price, 0)} Punkten (${tourPct(dax.change)}).`);
    if (shares[0]) lines.push(`${shares[0].change >= 0 ? '🚀' : '📉'} Größte Bewegung: ${shares[0].name} ${tourPct(shares[0].change)}.`);
    return lines.length ? tourPick(lines) : '';
  },
  async cryptoTile() {
    const c = (await moneyData()).crypto || [], btc = c.find(x => x.sym === 'BTC'), move = c.slice(0, 10).sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
    const lines = [];
    if (btc) lines.push(`🪙 Bitcoin kostet gerade ${tourNum(btc.price, 0)} € (${tourPct(btc.change)} in 24 Stunden).`);
    if (move && move !== btc) lines.push(`${move.change >= 0 ? '🚀' : '📉'} ${move.name} bewegt sich am stärksten: ${tourPct(move.change)} in 24 Stunden.`);
    return lines.length ? tourPick(lines) : '';
  },
  async eventsTile() {
    const today = new Date().toISOString().slice(0, 10), list = eventsComing(await eventsData()).filter(e => e.s >= today);
    const e = tourPick(list.slice(0, 5));
    return e ? `🎉 ${e.guess ? 'Voraussichtlich' : 'Bald'}: ${e.n} in ${e.c}, ${evDay(e.s)}.` : '';
  },
  async wikiTile() {
    const f = typeof FACTS !== 'undefined' && tourPick(FACTS);
    return f?.[1] ? 'Wusstest du? ' + f[1] : '';
  },
};
async function tourLine(id) {
  if (TOUR_NEWS[id] && Math.random() < .85) {
    try {
      const line = await Promise.race([TOUR_NEWS[id](), new Promise(ok => setTimeout(() => ok(''), 5000))]);
      if (line) return line;
    } catch { /* dann die Beschreibung */ }
  }
  return tourPick(TOUR_ABOUT[id] || ['Schau mal hier!']);
}

// Kacheln, zu denen er fliegen kann: sichtbar und ganz im Bild unter der Kopfleiste
function tourTiles() {
  const top = document.querySelector('.bar').getBoundingClientRect().bottom + 8, h = innerHeight;
  return [...document.querySelectorAll('.tiles .tile')].filter(t => {
    if (t.hidden || !t.getClientRects().length) return false;
    const r = t.getBoundingClientRect();
    return r.top >= top && r.top + Math.min(r.height, 140) <= h;
  });
}
function tourCan() {
  const robot = $('robot');
  return tourOn() && rotorOn() && !document.hidden && robot.getClientRects().length && robot.classList.contains('run')
    && !document.documentElement.classList.contains('view-open') && !document.documentElement.classList.contains('calling')
    && !rbChatting() && !quickOpen() && !rbParty && !robotSleeping() && !rbMegaActive() && !rbSuperActive() && !rbMega.morphing
    && $('robotSay').hidden && !rbTalking() && !$('drawer').classList.contains('is-open') && !rbTrip.k && !rbTrip.goal;
}

async function tourStart(id) {
  if (tour.busy) return;
  tour.busy = true;
  try {
    const tiles = tourTiles();
    // lieber eine Kachel mit Neuigkeiten, nicht zweimal dieselbe hintereinander
    const pool = tiles.filter(t => t.id !== tour.last), news = pool.filter(t => TOUR_NEWS[t.id] && t.id !== 'wikiTile');
    const tile = id ? $(id) : tourPick(news.length && Math.random() < .75 ? news : pool.length ? pool : tiles);
    if (!tile) return;
    const line = await tourLine(tile.id);
    if (!line || !tourCan() || !tourTiles().includes(tile)) return;
    tour.last = tile.id;
    const robot = $('robot'), r = robot.getBoundingClientRect();
    rbTrip.goal = {tile, line, phase: 'out', t0: performance.now(), base: {cx: r.left - rbMotion.x + r.width / 2, cy: r.top + r.height / 2, h: r.height},
      scale: innerWidth >= 900 ? 1.7 : 1.45, said: false};
    rbTrip.k = .001;
    tile.classList.add('tour-on');
  } finally { tour.busy = false; }
}
// Ziel: Rotor steht oben rechts auf der Kachel und zeigt mit der Hand auf sie
function tourTarget(g) {
  const t = g.tile.getBoundingClientRect(), wide = t.width > 260;
  const px = t.left + t.width * (wide ? .8 : .7), py = t.top + Math.min(t.height * .55, 30 + g.base.h * g.scale * .9);
  return {x: px - g.base.cx - rbMotion.x, y: py - g.scale * g.base.h / 2 - g.base.cy};
}
stepDepotTrip = (robot, now) => {
  const g = rbTrip.goal;
  if (!g) return null;
  const home = {x: 0, y: 0}, aim = tourTarget(g);
  // etwas Neues geöffnet oder Kachel weg: gleich zurück
  if (g.phase !== 'back' && (document.documentElement.classList.contains('view-open') || rbChatting() || !g.tile.getClientRects().length || g.tile.hidden || rotorStill())) {
    g.phase = 'back'; g.t0 = now; g.from = {x: rbTrip.x, y: rbTrip.y, s: rbTrip.scale};
  }
  if (g.phase === 'out') {
    const u = Math.min(1, (now - g.t0) / TOUR_FLY_MS), e = tourEase(u);
    rbTrip.x = aim.x * e; rbTrip.y = aim.y * e - Math.sin(u * Math.PI) * 50; rbTrip.scale = 1 + (g.scale - 1) * e; rbTrip.k = Math.max(.001, e);
    rbMotion.face = aim.x < 0 ? RB_LOOK_LEFT : RB_LOOK_RIGHT;
    if (u >= 1) { g.phase = 'stay'; g.t0 = now; rbMotion.face = 0; }
    return {lift: Math.sin(u * Math.PI)};
  }
  if (g.phase === 'stay') {
    rbTrip.x = aim.x; rbTrip.y = aim.y + Math.sin(now / 500) * 2.5; rbTrip.scale = g.scale; rbTrip.k = 1;
    if (!g.said) { g.said = true; say(g.line); rbSound('say'); }
    const t = now - g.t0;
    if (t > 3500 && ($('robotSay').hidden || t > 18000) && !rbTalking()) { g.phase = 'back'; g.t0 = now; g.from = {x: rbTrip.x, y: rbTrip.y, s: rbTrip.scale}; }
    return {point: true, edge: 1};
  }
  const u = Math.min(1, (now - g.t0) / TOUR_BACK_MS), e = tourEase(u), f = g.from || {x: aim.x, y: aim.y, s: g.scale};
  rbTrip.x = f.x + (home.x - f.x) * e; rbTrip.y = f.y + (home.y - f.y) * e - Math.sin(u * Math.PI) * 40; rbTrip.scale = f.s + (1 - f.s) * e;
  rbTrip.k = Math.max(.001, 1 - e);
  rbMotion.face = f.x < 0 ? RB_LOOK_RIGHT : RB_LOOK_LEFT;
  if (u >= 1) { endDepotTrip(robot); rbMotion.face = 0; return null; }
  return {lift: Math.sin(u * Math.PI)};
};
endDepotTrip = () => {
  rbTrip.goal?.tile?.classList.remove('tour-on');
  rbTrip.goal = null; rbTrip.k = 0; rbTrip.x = rbTrip.y = 0; rbTrip.scale = 1;
  tour.at = Date.now();
};

setInterval(() => {
  const every = TOUR_EVERY[rotorSettings().tourEvery] || TOUR_EVERY.normal;
  if (Date.now() - tour.at < every || !tourCan()) return;
  tour.at = Date.now();
  tourStart();
}, 3000);
