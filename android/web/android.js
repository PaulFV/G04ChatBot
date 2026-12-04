/* Android: Fenstergröße passend zu dem, was Rotor gerade zeigt (damit man unter ihm weiter tippen kann) */
RB_HELLO[0] = 'Hallo! Ich bin Rotor. Antippen: ein Spruch. Halten: Schnellmenü. Ziehen: woanders hin.';
RB_HELLO[1] = 'Da bin ich wieder! Antippen: ein Spruch. Halten: Schnellmenü.';
let andMode = '', andDrag = false;
function andFit() {
  const robot = $('robot');
  const big = /(^|\s)(mega|super)(\s|$)|(^|\s)(mega|sr)-/.test(robot.getAttribute('class') || '');
  const mode = quickOpen() ? 'menu' : big ? 'big' : !$('robotSay').hidden ? 'bubble' : 'small';
  if (mode === andMode || andDrag) return;
  andMode = mode;
  window.AndroidDesk.layout(mode);
  document.documentElement.dataset.size = mode;
}
window.androidDragging = on => { andDrag = !!on; if (on) { hideSay(); } else { andMode = ''; andFit(); } };
const andWatch = new MutationObserver(() => requestAnimationFrame(andFit));
andWatch.observe($('robot'), {attributes: true, attributeFilter: ['class']});
andWatch.observe($('robotSay'), {attributes: true, attributeFilter: ['hidden']});
andWatch.observe($('rotorMenu'), {attributes: true, attributeFilter: ['hidden']});
// kein Platz-Menü (man zieht Rotor einfach dahin, wo er sein soll)
window.rbQuickHost.picks = () => '';
window.rbQuickHost.actions = () => [];
window.rbQuickHost.opened = () => requestAnimationFrame(andFit);
andFit();
