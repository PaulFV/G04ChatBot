/* Einstellungen der Desktop-App: jede Änderung wird sofort gespeichert */
let s = window.desk.settings();
const DAYS = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
const KINDS = [['jokes', '😂 Witze'], ['cool', '😎 Coole Sprüche'], ['wisdom', '🦉 Weisheiten'], ['motivation', '💪 Motivation'], ['dry', '🧊 Kurz & trocken']];
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
let savedTimer = 0;
async function save(patch) {
  s = {...s, ...patch};
  s = await window.desk.save(patch);
  document.getElementById('saved').textContent = '✓ Gespeichert';
  clearTimeout(savedTimer); savedTimer = setTimeout(() => { document.getElementById('saved').textContent = ''; }, 1500);
  draw();
}
function draw() {
  document.querySelectorAll('[data-k]').forEach(el => { const v = s[el.dataset.k]; if (el.type === 'checkbox') el.checked = el.hasAttribute('data-inv') ? !v : !!v; else el.value = v; });
  document.body.classList.toggle('is-always', s.when === 'always');
  document.getElementById('days').innerHTML = DAYS.map(([d, n]) => `<label><input type="checkbox" data-day="${d}"${s.days.includes(d) ? ' checked' : ''}>${n}</label>`).join('');
  document.getElementById('kinds').innerHTML = KINDS.map(([k, n]) => `<label><input type="checkbox" data-kind="${k}"${s.kinds[k] !== false ? ' checked' : ''}>${n}</label>`).join('');
  document.getElementById('remList').innerHTML = s.reminders.length ? s.reminders.map((r, i) => `<div class="item"><span><b>${esc(r.time)}</b> ${esc(r.text)}</span><button type="button" data-del-rem="${i}" aria-label="Löschen">✕</button></div>`).join('') : '<p class="hint">Noch keine Erinnerungen.</p>';
  document.getElementById('phList').innerHTML = s.ownPhrases.length ? s.ownPhrases.map((p, i) => `<div class="item"><span>${esc(p)}</span><button type="button" data-del-ph="${i}" aria-label="Löschen">✕</button></div>`).join('') : '<p class="hint">Noch keine eigenen Sätze.</p>';
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.k) {
    let v = el.type === 'checkbox' ? (el.hasAttribute('data-inv') ? !el.checked : el.checked) : el.value;
    if (el.hasAttribute('data-num')) v = Math.max(+el.min || 0, Math.min(+el.max || 9999, Math.round(+v) || 0));
    return save({[el.dataset.k]: v});
  }
  if (el.dataset.day) { const d = +el.dataset.day; return save({days: el.checked ? [...new Set([...s.days, d])] : s.days.filter(x => x !== d)}); }
  if (el.dataset.kind) return save({kinds: {...s.kinds, [el.dataset.kind]: el.checked}});
});
document.addEventListener('click', e => {
  const r = e.target.closest('[data-del-rem]'), p = e.target.closest('[data-del-ph]'), t = e.target.closest('[data-test]');
  if (r) save({reminders: s.reminders.filter((_, i) => i !== +r.dataset.delRem)});
  if (p) save({ownPhrases: s.ownPhrases.filter((_, i) => i !== +p.dataset.delPh)});
  if (t) window.desk.test(t.dataset.test);
});
document.getElementById('remForm').addEventListener('submit', e => {
  e.preventDefault();
  const time = document.getElementById('remTime').value, text = document.getElementById('remText').value.trim();
  if (!time || !text) return;
  save({reminders: [...s.reminders, {time, text}].sort((a, b) => a.time.localeCompare(b.time))});
  document.getElementById('remText').value = '';
});
document.getElementById('phForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = document.getElementById('phText').value.trim();
  if (text && !s.ownPhrases.includes(text)) save({ownPhrases: [...s.ownPhrases, text]});
  document.getElementById('phText').value = '';
});
draw();

// Abschnitte auf- und zuklappen (Überschrift antippen); der erste ist offen, gemerkt wird es in diesem Browser
function makeFoldable(sections, storeKey) {
  let open = {};
  try { open = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch { /* egal */ }
  sections.forEach((sec, i) => {
    const h = sec.querySelector("h2");
    if (!h || h.dataset.fold) return;
    const name = (h.childNodes[0]?.textContent || h.textContent).trim();
    h.dataset.fold = "1"; h.tabIndex = 0; h.setAttribute("role", "button");
    const set = on => { sec.classList.toggle("folded", !on); h.setAttribute("aria-expanded", String(on)); };
    set(name in open ? open[name] : i === 0);
    const flip = () => { const on = sec.classList.contains("folded"); set(on); open[name] = on; try { localStorage.setItem(storeKey, JSON.stringify(open)); } catch { /* egal */ } };
    h.addEventListener("click", flip);
    h.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  });
}
makeFoldable([...document.querySelectorAll("section")], "g04rotor.settingsOpen");
