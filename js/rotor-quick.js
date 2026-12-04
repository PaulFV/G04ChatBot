/* G04ChatBot – Schnellmenü wie im G04TradingBot: Rechtsklick auf Rotor (am Handy den Finger kurz auf ihm halten).
   Hier die wichtigsten Einstellungen zum direkten Ein- und Ausschalten.
   Die Desktop-App setzt window.rbQuickHost: dann speichert sie die Änderungen selbst und zeigt ihre eigenen Zeilen. */
const quickHost = () => window.rbQuickHost || null;
// eine Einstellung ändern: im Browser direkt, in der Desktop-App zusätzlich in ihrer Datei
function quickSet(key, value) {
  rotorSet(key, value);
  quickHost()?.save({[key]: value});
}
const QUICK_PAUSES = [[0, 'Automatisch'], [30, '30 Sekunden'], [60, '1 Minute'], [180, '3 Minuten'], [600, '10 Minuten']];
const QUICK_MINUTES = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60];
const QUICK_SWITCHES = [   // [Kennung, Zeichen, Kurzname, Name, ist an?, umschalten]
  ['active', '🤖', 'Aktiv', 'Rotor aktiv', () => rotorOn(), () => quickSet('active', !rotorOn())],
  ['muted', '🔈', 'Ton', 'Ton (alles)', () => !rotorMuted(), () => { quickSet('muted', !rotorMuted()); if (rotorMuted()) { rbHush(); if (!rbParty) rbMusicStop(); } else rbAudioReady(); }],
  ['music', '🎵', 'Musik', 'Rotor-Musik', () => rotorSettings().music, () => { quickSet('music', !rotorSettings().music); if (!rotorSettings().music && !rbParty) rbMusicStop(); else rbAudioReady(); }],
  ['sound', '🔔', 'Töne', 'Pieptöne', () => rotorSettings().sound, () => { quickSet('sound', !rotorSettings().sound); if (rotorSettings().sound) { rbAudioReady(); setTimeout(() => rbSound('buy'), 120); } }],
  ['voice', '🗣️', 'Stimme', 'Stimme (vorlesen)', () => rotorSettings().voice, () => { quickSet('voice', !rotorSettings().voice); if (rotorSettings().voice) { if (typeof rbTryVoice === 'function') rbTryVoice(); } else rbHush(); }],
  ['bubbles', '💬', 'Blasen', 'Sprechblasen', () => rotorSettings().bubbles, () => { quickSet('bubbles', !rotorSettings().bubbles); if (!rotorSettings().bubbles) hideSay(); }],
  ['auto', '⏱️', 'Reden', 'Von selbst reden', () => rotorSettings().auto, () => quickSet('auto', !rotorSettings().auto)],
  ['still', '🏃', 'Bewegt', 'Rotor bewegt sich', () => !rotorSettings().still, () => quickSet('still', !rotorSettings().still)],
  ['facts', '📚', 'Wissen', 'Wissen aus Wikipedia', () => rotorSettings().facts, () => quickSet('facts', !rotorSettings().facts), 'web'],
];
const quickOpen = () => $('rotorMenu')?.hidden === false;
let quickSub = '';   // welche Verwandlung im Ausklapp-Fenster offen ist: '', 'mega', 'super' oder 'sms'
let quickFly = '';   // was rechts ausgeklappt ist: '', 'look' (Rotor einstellen) oder 'forms' (Rotor wählen)
let quickPickOpen = '';   // welche Auswahl gerade aufgeklappt ist
// eigene Auswahlliste aus Knöpfen (Windows-Auswahllisten gingen im durchsichtigen Desktop-Fenster nicht)
const quickShort = text => String(text).replace(/ \(.*\)$/, '');   // „Automatisch (Uhrzeit)“ → „Automatisch“, passt in die Zeile
const quickPick = (id, label, list, current) => {
  const now = list.find(([v]) => String(v) === String(current)), open = quickPickOpen === id;
  return `<button type="button" class="quick-cell" data-quick="pick:${id}" aria-expanded="${open}" title="${label.replace(/^\S+ /, '')}: ${now ? now[1] : current}"><small>${label}</small><b>${quickShort(now ? now[1] : current)}</b></button>`
    + (open ? `<div class="quick-options" role="group" aria-label="${label}">${list.map(([v, text]) => `<button type="button" role="menuitemradio" aria-checked="${String(v) === String(current)}" data-quick="opt:${id}:${v}" title="${text}">${quickShort(text)}</button>`).join('')}</div>` : '');
};
const quickToggle = (key, label, on) => `<button type="button" class="quick-row" role="menuitemcheckbox" aria-checked="${on}" data-quick="${key}"><span>${label}</span><em>${on ? 'an' : 'aus'}</em></button>`;
const quickMins = QUICK_MINUTES.map(n => [n, `${n} Min.`]);
function quickSubHtml() {
  const moves = (kind, list) => `<div class="quick-chips">${list.map(([key, label]) => `<button type="button" data-quick="${kind}:${key}">${label}</button>`).join('')}</div>`;
  if (quickSub === 'mega') return `<div class="quick-inline quick-mega"><div class="quick-sub-title">💪 Mega-Rotor</div>${quickToggle('mega', '💪 Verwandlung ab und zu', rotorMegaOn())}`
    + quickPick('quickMegaMinutes', '⏳ Bleibt', quickMins, rbMegaMinutes())
    + `<button type="button" class="quick-go" data-quick="meganow">${rbMegaActive() ? '↩️ Zurück zum kleinen Rotor' : '▶️ Jetzt verwandeln'}</button>`
    + moves('megapose', [['rage', '😡 Wut'], ['flex', '💪 Muskeln'], ['laugh', '😂 Lachen'], ['pushups', '🏋️ Liegestütze']]) + '</div>';
  if (quickSub === 'super') return `<div class="quick-inline quick-super"><div class="quick-sub-title">🦸 Super-Rotor</div>${quickToggle('super', '🦸 Kommt ab und zu', rotorSuperOn())}`
    + quickPick('quickSuperMinutes', '⏳ Bleibt', quickMins, rbSuperMinutes())
    + `<button type="button" class="quick-go" data-quick="supernow">${rbSuperActive() ? '↩️ Super-Rotor zurück' : '▶️ Jetzt verwandeln'}</button>`
    + moves('supermove', [['fly', '✈️ Fliegen'], ['dance', '🕺 Tanzen'], ['run', '🏃 Rennen'], ['turn', '↔️ Drehen'], ['flex', '💪 Muskeln'], ['pushups', '🏋️ Liegestütze'], ['cool', '😎 Cool']]) + '</div>';
  if (quickSub === 'sms') return `<div class="quick-inline quick-sms"><div class="quick-sub-title">📱 SMS Rotor</div>${quickToggle('sms', '📱 Kommt ab und zu', rotorSmsOn())}`
    + quickPick('quickSuperMinutes', '⏳ Bleibt', quickMins, rbSuperMinutes())
    + `<button type="button" class="quick-go" data-quick="smsnow">${rbSmsActive() ? '↩️ SMS Rotor zurück' : '▶️ Jetzt verwandeln'}</button>`
    + moves('smsmove', [['run', '🏃 Laufen'], ['fly', '🦘 Springen'], ['dance', '🕺 Tanzen'], ['turn', '🤸 Breakdance'], ['flex', '🏋️ Hanteln'], ['pushups', '💪 Liegestütze'], ['zen', '🧘 Meditieren'], ['laptop', '💻 Laptop'], ['cool', '👍 Daumen hoch']]) + '</div>';
  return '';
}
// Aufbau: links schmal das Hauptmenü (Schalter, zwei Ausklapp-Knöpfe, Aktionen), rechts klappt „Rotor einstellen“ oder „Rotor wählen“ aus
function quickFlyHtml() {
  const s = rotorSettings(), host = quickHost();
  if (quickFly === 'look') {
    const pause = s.pause || 0, pauses = QUICK_PAUSES.some(x => x[0] === pause) ? QUICK_PAUSES : [...QUICK_PAUSES, [pause, `${pause} Sekunden`]];
    return '<div class="quick-fly-head">🎨 Rotor einstellen</div><div class="quick-picks">'
      + quickPick('quickStyle', '🎨 Aussehen', Object.entries(RB_STYLES), rbStyle())
      + quickPick('quickMood', '🎭 Laune', Object.entries(RB_MOODS), rbMoodSetting())
      + (rbVoices().length ? quickPick('quickVoice', '🗣️ Stimme', [['', 'Automatisch'], ...rbVoices().map(v => [v.name, rbVoiceTitle(v)])], rbPickedName()) : '')
      + quickPick('quickPitch', '🎚️ Tonhöhe', RB_VOICE_PITCHES, String(s.voicePitch ?? ''))
      + quickPick('quickRate', '⏩ Tempo', RB_VOICE_RATES, String(s.voiceRate ?? '1'))
      + quickPick('quickPause', '⏱️ Pause', pauses, pause)
      + (host?.picks ? host.picks() : '')
      + quickPick('quickBig', '📏 Größe Mega', Object.entries(RB_BIG_SIZES), rbBigSize())
      + '</div>';
  }
  if (quickFly === 'forms') {
    const form = (key, icon, name, active) => `<button type="button" class="quick-more quick-${key}" data-quick="sub:${key}" aria-expanded="${quickSub === key}"><i aria-hidden="true">${icon}</i><span>${name}</span>${active ? '<em>aktiv</em>' : ''}</button>`;
    return '<div class="quick-fly-head">🦸 Rotor wählen</div><div class="quick-trio">'
      + form('mega', '💪', 'Mega-Rotor', rbMegaActive()) + form('super', '🦸', 'Super-Rotor', rbSuperOnly()) + form('sms', '📱', 'SMS Rotor', rbSmsActive())
      + '</div>' + (quickSubHtml() || '<div class="quick-hint">Tippe auf einen Rotor: verwandeln, Bewegungen, wie oft er kommt.</div>');
  }
  return '';
}
function drawQuickMenu() {
  const host = quickHost(), menu = $('rotorMenu');
  const keep = [...menu.querySelectorAll('.quick-main, .quick-fly')].map(x => x.scrollTop);
  const tiles = QUICK_SWITCHES.filter(x => !(host && x[6] === 'web'));
  const actions = host?.actions ? host.actions() : [];   // Aktionen: [Kennung, Zeichen, Name, Erklärung]; bringt die Desktop-App mit
  const formOn = rbMegaActive() || rbSuperOnly() || rbSmsActive();
  const nav = (key, icon, name, note) => `<button type="button" class="quick-nav" data-quick="fly:${key}" aria-expanded="${quickFly === key}"><i aria-hidden="true">${icon}</i><span>${name}</span>${note ? `<em>${note}</em>` : ''}<b aria-hidden="true">▸</b></button>`;
  menu.classList.toggle('wide', !!quickFly);
  menu.innerHTML = '<div class="quick-main">'
    + `<div class="quick-head"><b>🤖 Rotor</b><button type="button" data-quick="close" aria-label="Menü schließen">✕</button></div>`
    + `<div class="quick-grid" style="--n:${tiles.length > 8 ? 5 : 4}">${tiles.map(([key, icon, short, name, on]) => `<button type="button" class="quick-tile" role="menuitemcheckbox" aria-checked="${!!on()}" data-quick="${key}" title="${name}: ${on() ? 'an' : 'aus'}"><i aria-hidden="true">${key === 'muted' && !on() ? '🔇' : icon}</i><span>${short}</span></button>`).join('')}</div>`
    + nav('look', '🎨', 'Rotor einstellen', '') + nav('forms', '🦸', 'Rotor wählen', formOn ? 'aktiv' : '')
    + (actions.length ? `<div class="quick-acts">${actions.map(([key, icon, name, title]) => `<button type="button" class="quick-act" data-quick="${key}" title="${title || name}"><i aria-hidden="true">${icon}</i><span>${name}</span></button>`).join('')}</div>` : '')
    + `<div class="quick-links">${host ? '<button type="button" class="quick-link" data-quick="away">👋 Weg</button>' : '<button type="button" class="quick-link" data-quick="chat">💬 Fragen</button>'}<button type="button" class="quick-link" data-quick="settings" title="Alle Einstellungen">⚙️ Alle</button></div>`
    + '</div>' + (quickFly ? `<div class="quick-fly quick-fly-${quickFly}">${quickFlyHtml()}</div>` : '');
  menu.querySelectorAll('.quick-main, .quick-fly').forEach((x, i) => { x.scrollTop = keep[i] || 0; });
}
// das Menü neben Rotor, immer ganz im Fenster. Das Hauptmenü bleibt stehen, das Ausklapp-Fenster kommt rechts dazu
// (ist rechts kein Platz, links). Bei schmalem Bildschirm steht es darunter.
function placeQuickMenu() {
  const menu = $('rotorMenu'), main = menu.querySelector('.quick-main') || menu, fly = menu.querySelector('.quick-fly');
  menu.classList.remove('flip');
  const side = fly && getComputedStyle(menu).flexDirection !== 'column';
  const r = $('robot').getBoundingClientRect(), width = side ? main.offsetWidth : menu.offsetWidth, height = menu.offsetHeight, w = document.documentElement.clientWidth, h = window.innerHeight;
  const below = r.bottom + 8 + height <= h - 8, above = r.top - 8 - height >= 8;
  let left, top;
  if (below || above) {
    left = Math.max(8, Math.min(r.left + r.width / 2 - width / 2, w - width - 8));
    top = below ? r.bottom + 8 : r.top - 8 - height;
  } else {   // weder darunter noch darüber Platz (Desktop-Ecke): daneben, wo mehr Platz ist
    const toLeft = r.left - 8 - width >= 8 || r.left > w - r.right;
    left = Math.max(8, Math.min(toLeft ? r.left - 8 - width : r.right + 8, w - width - 8));
    top = Math.max(8, Math.min(r.bottom - height, h - height - 8));
  }
  if (side) {
    const extra = menu.offsetWidth - main.offsetWidth;
    if (left + main.offsetWidth + extra > w - 8 && left - extra >= 8) { menu.classList.add('flip'); left -= extra; }
    else left = Math.max(8, Math.min(left, w - menu.offsetWidth - 8));
  }
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
}
function showQuickMenu(open) {
  const menu = $('rotorMenu');
  if (!menu) return;
  menu.hidden = !open;
  document.documentElement.classList.toggle('quick-open', open);
  quickSub = ''; quickPickOpen = ''; quickFly = '';
  quickHost()?.opened?.(open);
  if (!open) return;
  clearTimeout(tapTimer); tapTimer = 0;
  hideSay();
  drawQuickMenu();
  placeQuickMenu();
}
const quickNotNow = () => say('Gerade geht das nicht: Ich muss an sein und mich bewegen dürfen.');
function quickClick(e) {
  const button = e.target.closest('[data-quick]');
  if (!button) return;
  const key = button.dataset.quick;
  if (key.startsWith('pick:')) { quickPickOpen = quickPickOpen === key.slice(5) ? '' : key.slice(5); drawQuickMenu(); placeQuickMenu(); return; }
  if (key.startsWith('opt:')) {
    const rest = key.slice(4), cut = rest.indexOf(':');
    quickPickOpen = '';
    return quickChange({target: {id: rest.slice(0, cut), value: rest.slice(cut + 1)}});
  }
  if (key.startsWith('fly:')) { quickFly = quickFly === key.slice(4) ? '' : key.slice(4); quickSub = ''; quickPickOpen = ''; drawQuickMenu(); placeQuickMenu(); return; }
  if (key.startsWith('sub:')) { quickSub = quickSub === key.slice(4) ? '' : key.slice(4); drawQuickMenu(); placeQuickMenu(); return; }
  if (key.startsWith('megapose:') || key.startsWith('supermove:') || key.startsWith('smsmove:')) {
    const [kind, name] = key.split(':');
    showQuickMenu(false);
    if (!(kind === 'megapose' ? rbMegaShow(name) : kind === 'smsmove' ? rbSmsShow(name) : rbSuperShow(name))) quickNotNow();
    return;
  }
  if (key === 'close') return showQuickMenu(false);
  if (key === 'smsnow') {
    showQuickMenu(false);
    if (rbSmsActive()) return rbBackToSmall('super');
    if (!rbSmsShow('')) quickNotNow();
    return;
  }
  if (key === 'meganow' || key === 'supernow') {
    showQuickMenu(false);   // das Menü zu, damit man die Verwandlung sieht
    const kind = key === 'meganow' ? 'mega' : 'super';
    if (kind === 'mega' ? rbMegaActive() : rbSuperOnly()) return rbBackToSmall(kind);
    if (kind === 'super' && rbSmsActive()) rbSuperEnd(false);
    if (!(kind === 'mega' ? rbMegaStart(true) : rbSuperStart(true))) quickNotNow();
    return;
  }
  if (key === 'mega') { quickSet('mega', !rotorMegaOn()); rbMegaTick(); return drawQuickMenu(); }
  if (key === 'super') { quickSet('super', !rotorSuperOn()); rbSuperTick(); return drawQuickMenu(); }
  if (key === 'sms') { quickSet('sms', !rotorSmsOn()); rbSuperTick(); return drawQuickMenu(); }
  if (key === 'chat') { showQuickMenu(false); return showChat(true); }
  if (key === 'away') { showQuickMenu(false); return quickHost()?.away(); }
  if (key === 'settings') {
    showQuickMenu(false);
    if (quickHost()) return quickHost().settings();
    return typeof showSettings === 'function' && showSettings(true);
  }
  if (quickHost()?.click?.(key)) return drawQuickMenu();
  QUICK_SWITCHES.find(x => x[0] === key)?.[5]();
  if (key === 'active' && !rotorOn()) return showQuickMenu(false);   // Rotor ist weg, das Menü auch
  drawQuickMenu();
  if (typeof drawSettings === 'function' && $('settingsWin') && !$('settingsWin').hidden) drawSettings();
}
function quickChange(e) {
  const {id, value} = e.target;
  if (id === 'quickStyle') {
    showQuickMenu(false);   // das Menü zu, damit man die Verwandlung sieht
    quickHost()?.save({look: value});
    return rbSetStyle(value);
  }
  if (id === 'quickMood') { quickSet('mood', value); drawLook(); }
  if (id === 'quickBig') { quickSet('bigSize', value); drawLook(); }
  if (id === 'quickVoice' || id === 'quickPitch' || id === 'quickRate') {
    quickSet({quickVoice: 'voiceName', quickPitch: 'voicePitch', quickRate: 'voiceRate'}[id], value);
    if (typeof rbTryVoice === 'function') setTimeout(rbTryVoice, 50);   // gleich hören, wie es klingt
  }
  if (id === 'quickPause') quickSet('pause', Number(value));
  if (id === 'quickMegaMinutes') { rbMegaSetMinutes(Number(value)); quickHost()?.save({megaMin: Number(value)}); }
  if (id === 'quickSuperMinutes') { rbSuperSetMinutes(Number(value)); quickHost()?.save({superMin: Number(value)}); }
  quickHost()?.change?.(id, value);
  if (quickOpen()) { drawQuickMenu(); placeQuickMenu(); }
}
$('rotorMenu').addEventListener('click', e => { e.stopPropagation(); quickClick(e); });
$('robot').addEventListener('contextmenu', e => { e.preventDefault(); showQuickMenu(!quickOpen()); });
$('robotSay').addEventListener('contextmenu', e => { e.preventDefault(); showQuickMenu(!quickOpen()); });
// am Handy: Finger auf ihm halten (das iPhone meldet dafür keinen Rechtsklick)
let holdTimer = 0, rbHeldAt = 0, holdFrom = null;
const holdEnd = () => { clearTimeout(holdTimer); holdTimer = 0; };
$('robot').addEventListener('touchstart', e => {
  holdEnd();
  holdFrom = [e.touches[0].clientX, e.touches[0].clientY];
  holdTimer = setTimeout(() => { rbHeldAt = Date.now(); showQuickMenu(true); }, 550);
}, {passive: true});
$('robot').addEventListener('touchmove', e => { if (holdFrom && Math.hypot(e.touches[0].clientX - holdFrom[0], e.touches[0].clientY - holdFrom[1]) > 12) holdEnd(); }, {passive: true});
['touchend', 'touchcancel'].forEach(type => $('robot').addEventListener(type, e => { holdEnd(); if (Date.now() - rbHeldAt < 800 && e.cancelable) e.preventDefault(); }));
// nach dem Halten oder bei offenem Menü löst Antippen nichts aus
$('robot').addEventListener('click', e => { if (Date.now() - rbHeldAt < 800 || quickOpen()) { e.stopImmediatePropagation(); clearTimeout(tapTimer); tapTimer = 0; } }, true);
document.addEventListener('pointerdown', e => { if (quickOpen() && !e.target.closest('#rotorMenu, #robot')) showQuickMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && quickOpen()) showQuickMenu(false); });
window.addEventListener('resize', () => { if (quickOpen()) placeQuickMenu(); });
