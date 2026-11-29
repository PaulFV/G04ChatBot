// Startseite: Kacheln am PC lückenlos anordnen und mit der Maus verschieben
const TILE_NAV = document.querySelector('.tiles');
const TILE_DEFAULT = [...TILE_NAV.children].map(t => t.id);
// Größe je Kachel (Spalten × Reihen) für 4 und 5 Spalten
const TILE_SIZES = {
  4: {chatTile: [2, 2], newsBtn: [2, 1], wikiTile: [2, 1], eventsTile: [1, 2], sportTile: [2, 1]},
  5: {chatTile: [2, 2], newsBtn: [2, 1], wikiTile: [2, 1], eventsTile: [1, 2], sportTile: [2, 1], kinoBtn: [1, 2], mapBtn: [1, 2], stocksTile: [1, 2], cryptoTile: [2, 1]},
};
const tileOrder = () => { const o = store.get('tileOrder', null); return Array.isArray(o) ? o : TILE_DEFAULT; };
function tilesSort() {
  const o = tileOrder();
  [...TILE_DEFAULT].sort((a, b) => (o.indexOf(a) + 1 || 99) - (o.indexOf(b) + 1 || 99)).forEach(id => { if ($(id)) TILE_NAV.appendChild($(id)); });
}
function tilesSave() { store.set('tileOrder', [...TILE_NAV.children].map(t => t.id)); }

function tilesLayout() {
  const all = [...TILE_NAV.children];
  const desk = innerWidth >= 900;
  all.forEach(t => { t.draggable = desk; });
  if (!desk) { all.forEach(t => { t.style.gridColumn = t.style.gridRow = ''; t.classList.remove('fit'); }); TILE_NAV.style.removeProperty('--rows'); return; }
  const cols = innerWidth >= 1700 ? 5 : 4, sizes = TILE_SIZES[cols];
  const tiles = all.filter(t => !t.hidden);
  const grid = [];   // grid[r][c] = Kachel-Nummer
  const free = (r, c) => c >= 0 && c < cols && r >= 0 && !(grid[r] && grid[r][c] !== undefined);
  const put = (p, i) => { for (let r = p.r; r < p.r + p.h; r++) for (let c = p.c; c < p.c + p.w; c++) (grid[r] = grid[r] || [])[c] = i; };
  const pos = tiles.map((t, i) => {
    let [w, h] = sizes[t.id] || [1, 1]; w = Math.min(w, cols);
    for (let r = 0; ; r++) for (let c = 0; c + w <= cols; c++) {
      let ok = true;
      for (let y = r; y < r + h && ok; y++) for (let x = c; x < c + w && ok; x++) ok = free(y, x);
      if (ok) { const p = {r, c, w, h}; put(p, i); return p; }
    }
  });
  let rows = Math.max(1, ...pos.map(p => p.r + p.h));
  // Löcher füllen: eine Nachbarkachel wird größer, wenn ihre ganze Kante frei ist
  const colFree = (c, r1, r2) => { for (let r = r1; r < r2; r++) if (!free(r, c)) return false; return c >= 0 && c < cols; };
  const rowFree = (r, c1, c2) => { for (let c = c1; c < c2; c++) if (!free(r, c)) return false; return r >= 0 && r < rows; };
  for (let changed = true; changed;) {
    changed = false;
    pos.forEach((p, i) => {
      if (colFree(p.c + p.w, p.r, p.r + p.h)) { p.w++; put(p, i); changed = true; }
      else if (colFree(p.c - 1, p.r, p.r + p.h)) { p.c--; p.w++; put(p, i); changed = true; }
      else if (rowFree(p.r + p.h, p.c, p.c + p.w)) { p.h++; put(p, i); changed = true; }
      else if (rowFree(p.r - 1, p.c, p.c + p.w)) { p.r--; p.h++; put(p, i); changed = true; }
    });
  }
  TILE_NAV.style.setProperty('--rows', rows);
  tiles.forEach((t, i) => {
    const p = pos[i];
    t.style.gridColumn = `${p.c + 1} / span ${p.w}`;
    t.style.gridRow = `${p.r + 1} / span ${p.h}`;
  });
  // Bilder sind 16:9: passt die Kachel-Form nicht, ganz zeigen (mit unscharfem Hintergrund) statt abschneiden
  tiles.forEach(t => {
    const r = t.getBoundingClientRect(), ratio = r.width / Math.max(1, r.height), img = t.querySelector('.t-img img');
    const fit = t.id === 'chatTile' || ratio < 1.5 || ratio > 2.15;
    t.classList.toggle('fit', fit);
    if (fit && img) t.querySelector('.t-img').style.setProperty('--pic', `url("${img.src}")`);
  });
}

// Ziehen und Ablegen (nur am PC)
let tileDrag = null;
TILE_NAV.addEventListener('dragstart', e => {
  const t = e.target.closest('.tile'); if (!t) return;
  tileDrag = t; t.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', t.id); } catch {}
});
TILE_NAV.addEventListener('dragover', e => {
  if (!tileDrag) return;
  const t = e.target.closest('.tile'); e.preventDefault();
  TILE_NAV.querySelectorAll('.drop-target').forEach(x => x !== t && x.classList.remove('drop-target'));
  if (t && t !== tileDrag) t.classList.add('drop-target');
});
TILE_NAV.addEventListener('drop', e => {
  e.preventDefault();
  const t = e.target.closest('.tile');
  if (tileDrag && t && t !== tileDrag) {
    const kids = [...TILE_NAV.children];
    TILE_NAV.insertBefore(tileDrag, kids.indexOf(tileDrag) < kids.indexOf(t) ? t.nextSibling : t);
    tilesSave(); tilesLayout();
    if (typeof say === 'function' && rotorSettings().tileTalk !== false) try { say('Neuer Platz für ' + (tileDrag.textContent || '').trim() + '! 👍'); } catch {}
  }
});
TILE_NAV.addEventListener('dragend', () => {
  TILE_NAV.querySelectorAll('.dragging,.drop-target').forEach(x => x.classList.remove('dragging', 'drop-target'));
  tileDrag = null;
});

const tileApplyOld = applyTiles;
applyTiles = function () { tileApplyOld(); tilesLayout(); };
$('tileReset')?.addEventListener('click', () => { try { localStorage.removeItem('g04chatbot.tileOrder'); } catch {}; tilesSort(); tilesLayout(); });
let tileTimer = 0;
addEventListener('resize', () => { clearTimeout(tileTimer); tileTimer = setTimeout(tilesLayout, 120); });
tilesSort(); tilesLayout();
