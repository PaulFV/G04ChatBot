// Das Banner hat einen festen Platz. Die acht Themen teilen sich die gespeicherte Reihenfolge.
const tileGrid = document.querySelector('.studio-grid');
const initialTiles = Array.from(tileGrid.children);
const orderButton = $('orderTiles');
let pickedTile = null;

function restoreTileOrder() {
  const saved = store.get('tileOrder', []);
  const ordered = Array.isArray(saved) ? saved.map(id => initialTiles.find(t => t.id === id)).filter(Boolean) : [];
  tileGrid.append(...new Set([...ordered, ...initialTiles]));
}
function selectTile(tile) {
  pickedTile?.classList.remove('ordering');
  pickedTile = tile;
  pickedTile?.classList.add('ordering');
}
function placeTile(tile, target) {
  if (!target || target === tile) return;
  const tiles = Array.from(tileGrid.children);
  tileGrid.insertBefore(tile, tiles.indexOf(tile) < tiles.indexOf(target) ? target.nextSibling : target);
  store.set('tileOrder', Array.from(tileGrid.children, t => t.id));
  tile.focus({preventScroll:true});
}
function arrangeTiles(editing) {
  selectTile(null);
  orderButton.setAttribute('aria-pressed', String(editing));
  orderButton.textContent = editing ? 'Fertig' : 'Anordnen';
  $('orderHint').hidden = !editing;
  tileGrid.classList.toggle('arranging', editing);
}
orderButton.onclick = () => arrangeTiles($('orderHint').hidden);
tileGrid.addEventListener('click', e => {
  if ($('orderHint').hidden) return;
  const tile = e.target.closest('.tile');
  if (!tile) return;
  e.stopImmediatePropagation();
  if (!pickedTile) selectTile(tile);
  else { placeTile(pickedTile, tile); selectTile(null); }
}, true);
tileGrid.addEventListener('keydown', e => {
  if ($('orderHint').hidden) return;
  if (e.key === 'Escape') { arrangeTiles(false); orderButton.focus(); return; }
  const columns = getComputedStyle(tileGrid).gridTemplateColumns.split(' ').length;
  const offset = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
  if (!offset) return;
  e.preventDefault();
  const visible = Array.from(tileGrid.children).filter(t => t.getClientRects().length);
  placeTile(e.target, visible[visible.indexOf(e.target) + offset]);
});
let draggedTile = null;
initialTiles.forEach(tile => { tile.draggable = true; });
tileGrid.addEventListener('dragstart', e => {
  draggedTile = e.target.closest('.tile');
  if (!draggedTile) return;
  e.dataTransfer.setData('text/plain', draggedTile.id);
  e.dataTransfer.effectAllowed = 'move';
  draggedTile.classList.add('dragging');
});
tileGrid.addEventListener('dragover', e => {
  if (!draggedTile) return;
  e.preventDefault();
  const over = e.target.closest('.tile');
  initialTiles.forEach(t => t.classList.toggle('drop-target', t === over && t !== draggedTile));
});
tileGrid.addEventListener('drop', e => {
  if (!draggedTile) return;
  e.preventDefault();
  placeTile(draggedTile, e.target.closest('.tile'));
  selectTile(null);
});
tileGrid.addEventListener('dragend', () => {
  initialTiles.forEach(t => t.classList.remove('dragging','drop-target'));
  draggedTile = null;
});
$('tileReset').addEventListener('click', () => { store.set('tileOrder', []); restoreTileOrder(); });
restoreTileOrder();
