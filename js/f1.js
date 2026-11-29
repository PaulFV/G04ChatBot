/* G04ChatBot – Formel 1 im Sport-Fenster: nächstes Rennen, WM-Stand Fahrer und Teams, letztes Rennen, Rennkalender.
   Daten holt die GitHub Action alle 30 Minuten von Jolpica (Nachfolger von Ergast) in news.json (f1). */
const F1_SUBS = [['next', '🏁 Nächstes Rennen'], ['drivers', '👤 Fahrer-WM'], ['teams', '🏎️ Team-WM'], ['last', '🏆 Letztes Rennen'], ['cal', '📅 Kalender'], ['news', '📰 F1-News']];
const f1Sub = () => store.get('f1Sub', 'next');
async function f1Data() {
  const f1 = (await moneyData()).f1;
  if (!f1?.races?.length) throw new Error('die Formel-1-Daten sind beim letzten Abruf nicht gekommen');
  // deutsche Namen: „GP Katar“; fährt ein Land mehrmals (USA, Italien, Spanien), dann nach der Stadt
  if (!f1.deNames) {
    const count = {};
    f1.races.forEach(r => { count[r.land] = (count[r.land] || 0) + 1; });
    const de = r => 'GP ' + (count[r.land] > 1 || !r.land ? r.place : r.land);
    f1.races.forEach(r => { r.name = de(r); });
    if (f1.last) { const same = f1.races.find(r => r.round === f1.last.round); if (same) f1.last.name = same.name; }
    f1.deNames = true;
  }
  return f1;
}
const f1When = (iso, withDay = true) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('de-DE', {...(withDay ? {weekday: 'short', day: 'numeric', month: 'short'} : {}), hour: '2-digit', minute: '2-digit'}) + ' Uhr'; };
const f1Next = f1 => f1.races.find(r => new Date(r.date) > Date.now() - 3 * 3600000) || null;
function f1Until(iso) {
  const ms = new Date(iso) - Date.now();
  if (ms < 0) return 'läuft gerade';
  const days = Math.floor(ms / 864e5), hours = Math.floor(ms % 864e5 / 36e5);
  return days > 0 ? `in ${days} ${days === 1 ? 'Tag' : 'Tagen'}${days < 3 ? `, ${hours} Stunden` : ''}` : `in ${hours} Stunden`;
}
const f1Table = (head, rows) => `<table class="league-table f1-table"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
async function drawF1() {
  const box = $('boardList'), sub = f1Sub();
  const tabs = `<div class="chart-tabs f1-subs">${F1_SUBS.map(([k, n]) => `<button type="button" data-f1sub="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  if (sub === 'news') return drawNewsList('f1', tabs, () => boardTab === 'formel1' && f1Sub() === 'news').catch(err => { box.innerHTML = tabs + `<p class="hint">Das ging nicht: ${esc(err.message)}.</p>`; });
  let f1;
  try { f1 = await f1Data(); } catch (err) { box.innerHTML = tabs + `<p class="hint">Das ging nicht: ${esc(err.message)}.</p>`; return; }
  if (boardTab !== 'formel1') return;
  let html = '';
  if (sub === 'next') {
    const r = f1Next(f1);
    html = r ? `<div class="f1-next"><small>Rennen ${r.round} von ${f1.races.length} · Saison ${esc(f1.season)}</small><b>${esc(r.name)}</b><span>📍 ${esc(r.circuit)}, ${esc(r.place)} (${esc(r.land)})</span>
      <span class="f1-go">🏁 ${f1When(r.date)} · <em>${f1Until(r.date)}</em></span>${r.quali ? `<span>⏱️ Qualifying: ${f1When(r.quali)}</span>` : ''}${r.sprint ? `<span>⚡ Sprint: ${f1When(r.sprint)}</span>` : ''}</div>`
      : `<p class="hint">Die Saison ${esc(f1.season)} ist vorbei. Der neue Kalender kommt, sobald er feststeht.</p>`;
    html += `<h3 class="board-h">👤 WM-Spitze</h3>` + f1Table(['', 'Fahrer', 'Team', 'Punkte'], f1.drivers.slice(0, 5).map(d => `<tr><td>${d.pos}</td><td>${d.nat} ${esc(d.name)}</td><td>${esc(d.team)}</td><td><b>${d.points}</b></td></tr>`));
  } else if (sub === 'drivers') {
    html = f1Table(['', 'Fahrer', 'Team', 'Siege', 'Punkte'], f1.drivers.map(d => `<tr><td>${d.pos}</td><td>${d.nat} ${esc(d.name)}</td><td>${esc(d.team)}</td><td>${d.wins}</td><td><b>${d.points}</b></td></tr>`));
  } else if (sub === 'teams') {
    html = f1Table(['', 'Team', 'Siege', 'Punkte'], f1.teams.map(t => `<tr><td>${t.pos}</td><td>${esc(t.name)}</td><td>${t.wins}</td><td><b>${t.points}</b></td></tr>`));
  } else if (sub === 'last') {
    const l = f1.last;
    html = l ? `<h3 class="board-h">🏆 ${esc(l.name)} · ${new Date(l.date).toLocaleDateString('de-DE', {day: 'numeric', month: 'long'})}</h3>` + f1Table(['', 'Fahrer', 'Team', 'Zeit', 'Pkt.'], l.results.map(x => `<tr><td>${x.pos}</td><td>${x.nat} ${esc(x.driver)}</td><td>${esc(x.team)}</td><td>${esc(x.time)}</td><td><b>${x.points}</b></td></tr>`)) : '<p class="hint">Noch kein Rennen gefahren.</p>';
  } else {
    const next = f1Next(f1);
    html = `<div class="f1-cal">${f1.races.map(r => { const done = new Date(r.date) < Date.now() - 3 * 3600000; return `<div class="f1-race${done ? ' done' : ''}${r === next ? ' now' : ''}"><em>${r.round}</em><span><b>${esc(r.name)}</b><small>${esc(r.place)}, ${esc(r.land)}</small></span><small>${done ? '✓ ' : ''}${f1When(r.date)}</small></div>`; }).join('')}</div>`;
  }
  box.innerHTML = tabs + html;
  if (sub === 'cal') box.querySelector('.f1-race.now')?.scrollIntoView({block: 'center'});
  $('boardSource').textContent = `Formel 1, Saison ${f1.season}: Daten von Jolpica (Ergast), etwa alle 30 Minuten neu`;
}
$('boardWin').addEventListener('click', e => { const b = e.target.closest('[data-f1sub]'); if (b) { store.set('f1Sub', b.dataset.f1sub); drawBoard('formel1'); } });

// Übersicht (Sport): Kasten mit dem nächsten Rennen und der WM-Spitze
async function f1DashBox() {
  try {
    const f1 = await f1Data(), r = f1Next(f1);
    return dashBox('🏎️', 'Formel 1', (r ? `<div class="dgame"><small>${esc(r.name)} · ${f1When(r.date)}</small><span>${f1Until(r.date)}</span></div>` : '')
      + f1.drivers.slice(0, 3).map(d => `<div class="dgame"><span>${d.pos}. ${d.nat} ${esc(d.name)}</span><b>${d.points}</b></div>`).join(''), 'formel1', 'Mehr', 2);
  } catch { return ''; }
}

// Chat: „Formel 1“, „nächstes Rennen“, „F1 WM-Stand“, „wer hat das letzte Rennen gewonnen“
chatExtraSources.unshift(async question => {
  const core = chatNorm(question);
  if (!/(formel ?1|formel eins|(^| )f1( |$)|grand prix|grosser preis|naechste(s)? rennen|letzte(s)? rennen|rennkalender|wm stand|weltmeisterschaft|konstrukteur)/.test(core)) return null;
  if (/(was ist|wer ist|wer war|erklaer)/.test(core) && !/(rennen|wm|stand|gewonnen)/.test(core)) return null;
  let f1;
  try { f1 = await f1Data(); } catch (err) { return `Gerade komme ich nicht an die Formel-1-Daten: ${err.message}.`; }
  const sub = /(letzte|gewonnen|sieger|ergebnis)/.test(core) ? 'last' : /(team|konstrukteur)/.test(core) ? 'teams' : /(wm|stand|fuehrt|punkte|weltmeister)/.test(core) ? 'drivers' : /kalender/.test(core) ? 'cal' : 'next';
  store.set('f1Sub', sub);
  chatThen = () => showBoard(true, 'sport', 'formel1');
  if (sub === 'last' && f1.last) return `🏆 ${f1.last.name}:\n${f1.last.results.slice(0, 3).map(x => `${x.pos}. ${x.driver} (${x.team})`).join('\n')}`;
  if (sub === 'teams') return `🏎️ Team-WM ${f1.season}:\n${f1.teams.slice(0, 5).map(t => `${t.pos}. ${t.name} (${t.points} Punkte)`).join('\n')}`;
  if (sub === 'drivers') return `👤 Fahrer-WM ${f1.season}:\n${f1.drivers.slice(0, 5).map(d => `${d.pos}. ${d.name} (${d.points} Punkte)`).join('\n')}`;
  const r = f1Next(f1);
  return r ? `🏁 Nächstes Rennen: ${r.name} in ${r.place} (${r.land}), ${f1When(r.date)} – ${f1Until(r.date)}.` : `Die Formel-1-Saison ${f1.season} ist vorbei.`;
});
