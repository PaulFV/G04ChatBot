/* Android: Start-Abschnitt oben in den Einstellungen (Erlaubnisse, Starten) */
(() => {
  const A = window.AndroidDesk;
  const $s = id => document.getElementById(id);
  function androidRefresh() {
    let st = {};
    try { st = JSON.parse(A.status()); } catch { /* egal */ }
    $s('andOverlay').textContent = st.overlay ? '✓ Erlaubt' : '1. Erlauben';
    $s('andOverlay').disabled = !!st.overlay;
    $s('andNotify').textContent = st.notify ? '✓ Erlaubt' : '2. Erlauben';
    $s('andNotify').disabled = !!st.notify;
    $s('andStart').hidden = !!st.running; $s('andStop').hidden = !st.running;
    $s('andStart').disabled = !st.overlay;
    $s('andState').textContent = !st.overlay ? 'Erst erlauben, dass Rotor über anderen Apps erscheinen darf. Dort „G04 Rotor“ einschalten und zurück.'
      : st.running ? '✓ Rotor läuft. Du kannst diese Seite schließen, er bleibt da.' : 'Bereit. Tippe auf „Rotor starten“.';
    $s('andVersion').textContent = st.version ? 'Version ' + st.version : '';
  }
  window.androidRefresh = androidRefresh;
  $s('andOverlay').onclick = () => A.askOverlay();
  $s('andNotify').onclick = () => A.askNotify();
  $s('andStart').onclick = () => { A.start(); setTimeout(androidRefresh, 600); };
  $s('andStop').onclick = () => { A.stop(); setTimeout(androidRefresh, 600); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="https://"]'); if (a) { e.preventDefault(); A.openLink(a.href); } });
  androidRefresh();
})();
