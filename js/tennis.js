/* G04ChatBot – Tennis im Sport-Fenster: laufende Turniere (Ergebnisse, nächste Spiele) und Weltrangliste für ATP und WTA.
   Daten holt die GitHub Action alle 30 Minuten von ESPN in news.json (tennis). */
async function drawTennis(tour) {
  const box = $('boardList'), bar = sportSubBar('tennis');
  const t = (await moneyData()).tennis?.[tour];
  if (boardTab !== 'tennis' || sportSub('tennis') !== 't:' + tour) return;
  if (!t) { box.innerHTML = bar + '<p class="hint">Die Tennis-Daten sind beim letzten Abruf nicht gekommen.</p>'; return; }
  const name = p => esc(p.name);
  const sets = (a, b) => a.sets.map((x, i) => `${x}:${b.sets[i] ?? ''}`).join(' ');
  const events = (t.events || []).map(e => {
    const done = e.games.filter(g => g.done), soon = e.games.filter(g => !g.done).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const game = g => `<div class="match${g.done ? '' : ' next'}"><small>${esc(g.round)}${g.done ? '' : ' · ' + sportDay(g.date) + ', ' + new Date(g.date).toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})}</small>
      <span class="team home">${g.p[0].win ? '🏆 ' : ''}${name(g.p[0])}</span><b class="score">${g.done ? sets(g.p[0], g.p[1]) || '✓' : 'vs'}</b><span class="team away">${name(g.p[1])}${g.p[1].win ? ' 🏆' : ''}</span></div>`;
    return `<h3 class="board-h">🎾 ${esc(e.name)}${e.place ? ' · ' + esc(e.place) : ''}</h3>`
      + (soon.length ? soon.slice(0, 8).map(game).join('') : '') + (done.length ? done.slice(0, 12).map(game).join('') : '')
      + (!e.games.length ? '<p class="hint">Gerade keine Spiele.</p>' : '');
  }).join('');
  const rank = (t.rank || []).length ? `<h3 class="board-h">📊 Weltrangliste ${tour.toUpperCase()}</h3><table class="league-table"><thead><tr><th>#</th><th>Spieler${tour === 'wta' ? 'in' : ''}</th><th>Punkte</th></tr></thead><tbody>${t.rank.map(r => `<tr><td>${r.pos}</td><td>${r.flag ? `<img src="${esc(r.flag)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}${esc(r.name)}${r.move > 0 ? ' <small class="up">▲' + r.move + '</small>' : r.move < 0 ? ' <small class="down">▼' + -r.move + '</small>' : ''}</td><td><b>${r.points != null ? r.points.toLocaleString('de-DE') : ''}</b></td></tr>`).join('')}</tbody></table>` : '';
  box.innerHTML = bar + (events || '<p class="hint">Gerade läuft kein Turnier.</p>') + rank;
  $('boardSource').textContent = `Tennis ${tour.toUpperCase()}: Turniere und Weltrangliste von ESPN, etwa alle 30 Minuten neu`;
}
// Chat: „Tennis Weltrangliste“, „wer ist Nummer 1 im Tennis“
chatExtraSources.unshift(async question => {
  const core = chatNorm(question);
  if (!/tennis|(^| )(atp|wta)( |$)/.test(core)) return null;
  const tour = /wta|damen|frauen/.test(core) ? 'wta' : 'atp';
  const t = (await moneyData().catch(() => ({}))).tennis?.[tour];
  if (!t?.rank?.length) return null;
  store.set('sg:tennis', 't:' + tour);
  chatThen = () => showBoard(true, 'sport', 'tennis');
  return `🎾 Weltrangliste ${tour.toUpperCase()}:\n${t.rank.slice(0, 5).map(r => `${r.pos}. ${r.name} (${(r.points || 0).toLocaleString('de-DE')} Punkte)`).join('\n')}`;
});
