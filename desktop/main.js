/* G04 Rotor – Desktop-App für Windows.
   Rotor läuft in einem durchsichtigen Fenster in einer Bildschirmecke, immer im Vordergrund.
   Wann er kommt und wie lange er bleibt, steht in den Einstellungen (Symbol im Infobereich der Taskleiste). */
const {app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, shell, desktopCapturer, clipboard, powerMonitor} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {watchApps} = require('./apps.js');
const {translate} = require('./translate.js');
const {listenOnce, stopSpeech} = require('./speech.js');

const DEFAULTS = {
  active: true,          // Rotor überhaupt zeigen
  corner: 'auto',        // 'auto' = überall auf dem Bildschirm, 'free' = wo Platz ist, 'corners' = wandert durch die Ecken, oder fest br, bl, tr, tl
  when: 'interval',      // 'always' = immer da, 'interval' = ab und zu
  every: 30,             // alle so viele Minuten kommt er …
  stay: 5,               // … und bleibt so viele Minuten
  from: '08:00', to: '22:00',          // nur in dieser Zeit
  days: [1, 2, 3, 4, 5, 6, 0],         // Wochentage (0 = Sonntag)
  autostart: false,      // mit Windows starten
  bubbles: true, auto: true, pause: 0, // Sprechblasen, von selbst reden, Pause zwischen Sprüchen
  muted: true, still: false,           // Ton ganz aus (beim ersten Start lautlos), weniger Bewegung
  sound: true, music: true, voice: false, voiceName: '', voicePitch: '', voiceRate: '1',   // Stimme: Name, Tonhöhe ('' = automatisch), Tempo
  kinds: {},             // Sprüche-Sorten aus
  ownPhrases: [],        // eigene Sätze
  reminders: [],         // [{time: '12:00', text: 'Mittagessen!', days: [1..]}]
  drink: 0,              // Trink-Erinnerung alle so viele Minuten, 0 = aus
  move: 0,               // Bewegungs-Erinnerung alle so viele Minuten, 0 = aus
  look: 'auto', mood: 'normal',        // Aussehen und Laune (wie in der Web-App)
  mega: true, megaMin: 3, super: true, superMin: 3, sms: true, bigSize: 'mid',   // Mega-, Super- und SMS Rotor; Größe: same, mid (etwas größer), big, xl (SMS Rotor bleibt so lange wie Super-Rotor)
  apps: true,            // sagt etwas, wenn man ein Programm öffnet
  translate: true, trTo: 'auto',       // Übersetzen an/aus, Zielsprache ('auto' = Deutsch ↔ Englisch)
};
let WIN_W = 640, WIN_H = 780;   // groß genug für den (doppelt so großen) Mega-Rotor mit Sprechblase und das Schnellmenü; auf kleinen Bildschirmen kleiner

const file = () => path.join(app.getPath('userData'), 'einstellungen.json');
// kleines Protokoll (rotor-protokoll.txt neben den Einstellungen), damit sich Hänger später nachvollziehen lassen
function log(...parts) {
  try {
    const f = path.join(app.getPath('userData'), 'rotor-protokoll.txt');
    if (fs.existsSync(f) && fs.statSync(f).size > 200000) fs.renameSync(f, f.replace('.txt', '-alt.txt'));
    fs.appendFileSync(f, new Date().toLocaleString('de-DE') + '  ' + parts.join(' ') + '\n');
  } catch { /* egal */ }
}
process.on('uncaughtException', err => log('Fehler:', err?.stack || err));
process.on('unhandledRejection', err => log('Fehler (async):', err?.stack || err));
let settings = {...DEFAULTS};
function loadSettings() { try { settings = {...DEFAULTS, ...JSON.parse(fs.readFileSync(file(), 'utf8'))}; } catch { settings = {...DEFAULTS}; } }
function saveSettings() { try { fs.mkdirSync(path.dirname(file()), {recursive: true}); fs.writeFileSync(file(), JSON.stringify(settings, null, 2)); } catch (err) { console.error(err); } }

let rotorWin = null, setWin = null, tray = null;
const CORNERS = ['br', 'bl', 'tr', 'tl'];
let here = 'br', movedAt = 0;   // Ecke, in der Rotor gerade ist (bei „automatisch“ wechselt sie)
let awayUntil = 0;   // weggeschickt bis
let visible = false, visibleUntil = 0, nextVisit = 0, lastDrink = Date.now(), lastMove = Date.now(), lastReminder = '';

/* ---------- Fenster mit Rotor ---------- */
const MOVING = ['auto', 'free', 'corners'];   // diese Einstellungen wandern alle 10 Minuten
let spot = null;   // bei „überall“ und „wo Platz ist“: Fensterlage, sonst null (Ecke)
// Ecke wählen und dazu die Fensterlage; bei „wo Platz ist“ schaut Rotor erst auf den Bildschirm (deshalb async)
async function placeRotor(change) {
  const mode = settings.corner;
  spot = null;
  if (mode === 'auto' || mode === 'free') {
    const area = screen.getPrimaryDisplay().workArea;
    let c = null;
    if (mode === 'free') c = await freeSpot().catch(() => null);
    if (!c) c = {x: area.x + 80 + Math.random() * (area.width - 160), y: area.y + 100 + Math.random() * (area.height - 200)};
    spotFor(c, area);
  } else if (mode !== 'corners') here = CORNERS.includes(mode) ? mode : 'br';
  else if (change) { const other = CORNERS.filter(c => c !== here); here = other[Math.floor(Math.random() * other.length)]; }
  movedAt = Date.now();
  send('corner', here);
  return cornerBounds();
}
// Rotor soll mit seiner Mitte bei c stehen: Fenster so legen, dass es zur Bildschirmmitte hin aufgeht
function spotFor(c, area) {
  const right = c.x > area.x + area.width / 2, bottom = c.y > area.y + area.height / 2;
  here = (bottom ? 'b' : 't') + (right ? 'r' : 'l');
  let x = right ? c.x + 48 + 16 - WIN_W : c.x - 48 - 16;   // Rotor ist 96 breit, 16 vom Rand
  let y = bottom ? c.y + 57 + 10 - WIN_H : c.y - 57 - 10;  // 114 hoch, 10 vom Rand
  x = Math.round(Math.max(area.x, Math.min(x, area.x + area.width - WIN_W)));
  y = Math.round(Math.max(area.y, Math.min(y, area.y + area.height - WIN_H)));
  spot = {x, y};
}
// freien Platz finden: Bildschirmfoto (klein), dort wo am wenigsten Kanten sind (keine Symbole, kein Text, keine Fenster)
async function freeSpot() {
  const display = screen.getPrimaryDisplay(), area = display.workArea, B = display.bounds;
  const tw = 320, th = Math.round(tw * B.height / B.width);
  const [src] = await desktopCapturer.getSources({types: ['screen'], thumbnailSize: {width: tw, height: th}});
  if (!src || src.thumbnail.isEmpty()) return null;
  const {width: w, height: h} = src.thumbnail.getSize(), px = src.thumbnail.toBitmap(), k = w / B.width;
  // Kantenstärke je Bildpunkt, dann Summen-Tabelle für schnelle Rechtecke
  const lum = i => px[i] * .11 + px[i + 1] * .59 + px[i + 2] * .3;
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, e = x + 1 < w && y + 1 < h ? Math.abs(lum(i) - lum(i + 4)) + Math.abs(lum(i) - lum(i + w * 4)) : 0;
    S[(y + 1) * (w + 1) + x + 1] = (e > 12 ? e : 0) + S[y * (w + 1) + x + 1] + S[(y + 1) * (w + 1) + x] - S[y * (w + 1) + x];
  }
  const sum = (x0, y0, x1, y1) => S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0];
  const rw = Math.round(150 * k), rh = Math.round(170 * k), step = Math.max(2, Math.round(rw / 4));   // Platz für Rotor und ein bisschen drumherum
  const ax0 = Math.round((area.x - B.x) * k), ay0 = Math.round((area.y - B.y) * k), ax1 = Math.round((area.x + area.width - B.x) * k) - rw, ay1 = Math.round((area.y + area.height - B.y) * k) - rh;
  const spots = [];
  for (let y = ay0; y <= ay1; y += step) for (let x = ax0; x <= ax1; x += step) spots.push({x, y, v: sum(x, y, x + rw, y + rh)});
  if (!spots.length) return null;
  spots.sort((a, b) => a.v - b.v);
  const best = spots.filter(p => p.v <= spots[0].v * 1.2 + 50);   // alle fast gleich leeren Stellen, davon eine zufällig
  const p = best[Math.floor(Math.random() * best.length)];
  return {x: B.x + (p.x + rw / 2) / k, y: B.y + (p.y + rh / 2) / k};
}
function cornerBounds() {
  if (spot) return {...spot, width: WIN_W, height: WIN_H};
  const area = screen.getPrimaryDisplay().workArea;
  const x = here.endsWith('l') ? area.x : area.x + area.width - WIN_W;
  const y = here.startsWith('t') ? area.y : area.y + area.height - WIN_H;
  return {x, y, width: WIN_W, height: WIN_H};
}
function createRotor() {
  rotorWin = new BrowserWindow({...cornerBounds(), frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    alwaysOnTop: true, skipTaskbar: true, focusable: false, hasShadow: false, show: false, backgroundColor: '#00000000',
    webPreferences: {preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false}});
  rotorWin.setAlwaysOnTop(true, 'screen-saver');
  rotorWin.setIgnoreMouseEvents(true, {forward: true});
  rotorWin.loadFile(path.join(__dirname, 'renderer', 'rotor.html'));
  rotorWin.setBounds(offscreen()); rotorWin.setOpacity(0); rotorWin.showInactive();   // gleich offen, aber unsichtbar und außerhalb des Bildes
  rotorWin.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  rotorWin.on('closed', () => { rotorWin = null; shownNow = false; });
  const wc = rotorWin.webContents;
  // nach jedem (Neu-)Laden: der Seite sagen, ob sie gerade zu sehen ist
  wc.on('did-finish-load', () => { aliveAt = Date.now(); send('shown', shownNow); if (shownNow) { rearmMouse(); send('appear'); } });
  // Absturz oder Hänger der Rotor-Seite: neu laden (früher blieb er dann stehen und reagierte auf nichts mehr)
  wc.on('render-process-gone', (_e, d) => { log('Rotor-Seite abgestürzt:', d?.reason); setTimeout(() => restartRotor('Absturz'), 500); });
  wc.on('unresponsive', () => { log('Rotor-Seite hängt'); setTimeout(() => { if (rotorWin && !rotorWin.isDestroyed() && Date.now() - aliveAt > 8000) restartRotor('hängt'); }, 6000); });
}
/* Statt das Fenster zu verstecken (hide/show), bleibt es immer offen und wird nur unsichtbar und aus dem Bild geschoben.
   Nach hide/show vergaß Windows immer wieder, Mausbewegungen durchzureichen: Rotor reagierte nach einer Pause nicht mehr */
let shownNow = false;
function offscreen() {
  const all = screen.getAllDisplays().map(d => d.bounds);
  return {x: Math.min(...all.map(b => b.x)) - WIN_W - 200, y: Math.min(...all.map(b => b.y)) - WIN_H - 200, width: WIN_W, height: WIN_H};
}
function winShow(bounds) {
  if (!rotorWin || rotorWin.isDestroyed()) return;
  rotorWin.setBounds(bounds);
  if (!rotorWin.isVisible()) rotorWin.showInactive();
  rotorWin.setOpacity(1);
  rotorWin.setAlwaysOnTop(true, 'screen-saver');
  shownNow = true;
  rearmMouse(); send('shown', true);
  try { rotorWin.webContents.invalidate(); } catch { /* egal */ }   // neu zeichnen
}
function winHide() {
  if (!rotorWin || rotorWin.isDestroyed()) return;
  shownNow = false;
  send('shown', false);
  rotorWin.setIgnoreMouseEvents(true, {forward: true});
  rotorWin.setOpacity(0);
  rotorWin.setBounds(offscreen());
}
// Rotor-Fenster ganz neu aufbauen (Selbstheilung)
let restartedAt = 0;
function restartRotor(why) {
  if (Date.now() - restartedAt < 10000) return;   // nicht im Kreis neu starten
  restartedAt = Date.now();
  log('Rotor wird neu gestartet:', why);
  const was = shownNow, bounds = rotorWin && !rotorWin.isDestroyed() ? rotorWin.getBounds() : cornerBounds();
  try { rotorWin?.destroy(); } catch { /* egal */ }
  rotorWin = null; shownNow = false;
  createRotor();
  if (was) rotorWin.webContents.once('did-finish-load', () => winShow(bounds));
}
// Lebenszeichen der Rotor-Seite: kommt keins mehr, obwohl er zu sehen ist, wird sie neu geladen
let aliveAt = Date.now();
ipcMain.on('alive', () => { aliveAt = Date.now(); });
setInterval(() => {
  if (!rotorWin || rotorWin.isDestroyed()) return;
  if (shownNow && Date.now() - aliveAt > 25000) { aliveAt = Date.now(); log('Kein Lebenszeichen von Rotor'); restartRotor('kein Lebenszeichen'); }
}, 5000);
// Nach Verstecken und Wiederzeigen vergisst Windows manchmal das Durchreichen der Maus: dann kamen keine Mausbewegungen
// mehr an, und Rotor ließ sich nicht mehr anklicken. Deshalb nach jedem Zeigen neu einstellen …
function rearmMouse() {
  if (!rotorWin || rotorWin.isDestroyed()) return;
  rotorWin.setIgnoreMouseEvents(false);
  rotorWin.setIgnoreMouseEvents(true, {forward: true});
  lastCursor = '';   // Mausposition gleich neu melden
  send('mouse:reset');
}
// … und zusätzlich selbst nachsehen, wo der Mauszeiger ist (falls Windows trotzdem keine Bewegungen schickt)
let lastCursor = '', cursorSame = 0;
setInterval(() => {
  if (!rotorWin || rotorWin.isDestroyed() || !shownNow) return;
  const c = screen.getCursorScreenPoint(), b = rotorWin.getBounds();
  if (c.x < b.x || c.y < b.y || c.x >= b.x + b.width || c.y >= b.y + b.height) { if (lastCursor !== 'out') { lastCursor = 'out'; send('cursor', null); } return; }
  const key = (c.x - b.x) + ',' + (c.y - b.y);
  if (key !== lastCursor || ++cursorSame % 13 === 0) { lastCursor = key; send('cursor', {x: c.x - b.x, y: c.y - b.y}); }   // ruht die Maus, alle 2 Sekunden trotzdem melden
}, 150);
function send(channel, data) { if (rotorWin && !rotorWin.isDestroyed()) rotorWin.webContents.send(channel, data); }

function showRotor(minutes, why = 'appear') {
  if (!rotorWin) createRotor();
  visibleUntil = minutes === Infinity ? Infinity : Math.max(visibleUntil, Date.now() + minutes * 60000);
  if (!visible) {
    visible = true;
    placeRotor(true).then(bounds => {
      if (!visible || !rotorWin) return;
      winShow(bounds);
      if (why === 'appear') setTimeout(() => send('appear'), 300);
    });
  }
  drawTray();
}
function hideRotor(sayBye = true) {
  if (!visible) return;
  visible = false; visibleUntil = 0;
  if (sayBye && rotorWin) { send('leave'); setTimeout(() => { if (!visible) winHide(); }, 4500); }
  else winHide();
  drawTray();
}

/* ---------- Wann kommt er? ---------- */
const minutesOf = hhmm => { const [h, m] = String(hhmm).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
function inTime(now = new Date()) {
  if (!settings.days.includes(now.getDay())) return false;
  const t = now.getHours() * 60 + now.getMinutes(), a = minutesOf(settings.from), b = minutesOf(settings.to);
  return a <= b ? t >= a && t < b : t >= a || t < b;   // auch über Mitternacht
}
function tick() {
  const now = new Date(), ms = now.getTime();
  // Erinnerungen kommen immer (auch außerhalb der Zeit), solange Rotor aktiv ist
  if (settings.active) {
    const hhmm = now.toTimeString().slice(0, 5), key = now.toDateString() + hhmm;
    for (const r of settings.reminders) {
      if (r.time === hhmm && lastReminder !== key + r.text && (!r.days?.length || r.days.includes(now.getDay()))) {
        lastReminder = key + r.text;
        showRotor(Math.max(2, settings.stay), 'remind');
        setTimeout(() => send('remind', r.text), 800);
      }
    }
    if (inTime(now)) {
      if (settings.drink > 0 && ms - lastDrink >= settings.drink * 60000) { lastDrink = ms; showRotor(2, 'remind'); setTimeout(() => send('remind', 'Trink mal ein Glas Wasser!'), 800); }
      if (settings.move > 0 && ms - lastMove >= settings.move * 60000) { lastMove = ms; showRotor(3, 'remind'); setTimeout(() => send('move'), 800); }
    }
  }
  if (!settings.active) return hideRotor(false);
  if (ms < awayUntil) return;   // weggeschickt: Erinnerungen kommen trotzdem (oben)
  if (visible && MOVING.includes(settings.corner) && ms - movedAt >= 10 * 60000) wander();
  if (settings.when === 'always') { if (inTime(now)) showRotor(Infinity); else if (visibleUntil === Infinity) hideRotor(); return; }
  if (visible && ms >= visibleUntil) { hideRotor(); nextVisit = ms + settings.every * 60000; }
  if (!visible && inTime(now) && ms >= nextVisit) { showRotor(settings.stay); nextVisit = ms + (settings.every + settings.stay) * 60000; }
}

// Bei „automatisch“: alle 10 Minuten verabschiedet sich Rotor und taucht in einer anderen Ecke wieder auf
function wander() {
  movedAt = Date.now();
  send('leave');
  setTimeout(() => {
    if (!visible || !rotorWin) return;
    winHide();
    setTimeout(() => placeRotor(true).then(bounds => {   // erst wenn er weg ist, schauen, wo Platz ist
      if (!visible || !rotorWin) return;
      winShow(bounds); send('appear');
    }), 1500);
  }, 4500);
}

// Mega- oder Super-Rotor sofort holen (er bleibt so lange, wie in den Einstellungen steht)
function morph(kind) {
  showRotor(Math.max(settings.stay, (kind === 'mega' ? settings.megaMin : settings.superMin) + 1));   // SMS Rotor: wie Super-Rotor
  setTimeout(() => send('morph', kind), 900);
}

/* ---------- Symbol im Infobereich ---------- */
function drawTray() {
  if (!tray) return;
  const corners = [['auto', 'Automatisch (überall)'], ['free', 'Wo Platz ist'], ['corners', 'Ecken (wandert)'], ['br', 'Unten rechts'], ['bl', 'Unten links'], ['tr', 'Oben rechts'], ['tl', 'Oben links']];
  tray.setToolTip(visible ? 'G04 Rotor: ist da' : settings.active ? 'G04 Rotor: macht Pause' : 'G04 Rotor: ausgeschaltet');
  tray.setContextMenu(Menu.buildFromTemplate([
    {label: visible ? 'Rotor wegschicken' : 'Rotor jetzt holen', click: () => { if (visible) { awayUntil = Date.now() + Math.max(15, settings.every) * 60000; hideRotor(); } else { awayUntil = 0; showRotor(Math.max(settings.stay, 5)); } }},
    {label: 'Party! (30 Sekunden)', enabled: visible, click: () => send('party')},
    {label: '💪 Mega-Rotor', click: () => morph('mega')},
    {label: '🦸 Super-Rotor', click: () => morph('super')},
    {label: '📱 SMS Rotor', click: () => morph('sms')},
    {label: '💬 Chat mit Rotor', click: () => openChat(false)},
    {label: '🎤 Mit Rotor sprechen', click: () => openChat(true)},
    {label: '🌍 Kopierten Text übersetzen', visible: settings.translate !== false, click: () => translateClipboard()},
    {type: 'separator'},
    {label: 'Rotor aktiv', type: 'checkbox', checked: settings.active, click: m => { settings.active = m.checked; saveSettings(); tick(); }},
    {label: 'Platz', submenu: corners.map(([v, label]) => ({label, type: 'radio', checked: settings.corner === v, click: () => applySettings({...settings, corner: v})}))},
    {label: 'Einstellungen …', click: openSettings},
    {label: 'Web-App öffnen', click: () => shell.openExternal('https://paulfv.github.io/G04ChatBot/')},
    {type: 'separator'},
    {label: 'Beenden', click: () => { app.isQuitting = true; app.quit(); }},
  ]));
}
function openSettings() {
  if (setWin && !setWin.isDestroyed()) {   // schon offen: nach vorn holen
    if (setWin.isMinimized()) setWin.restore();
    setWin.show(); setWin.focus();
    return;
  }
  setWin = new BrowserWindow({width: 520, height: 760, title: 'G04 Rotor – Einstellungen', autoHideMenuBar: true, backgroundColor: '#0b1020', show: false,
    icon: path.join(__dirname, 'renderer', 'web', 'icons', 'icon-192.png'),
    webPreferences: {preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true}});
  setWin.loadFile(path.join(__dirname, 'renderer', 'settings.html'));
  setWin.webContents.setWindowOpenHandler(({url}) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return {action: 'deny'}; });
  // erst zeigen, wenn der Inhalt fertig ist; hängt etwas, nach 3 Sekunden trotzdem
  const showNow = () => { if (setWin && !setWin.isDestroyed() && !setWin.isVisible()) { setWin.show(); setWin.focus(); } };
  setWin.once('ready-to-show', showNow);
  setTimeout(showNow, 3000);
  // lädt die Seite nicht oder stürzt sie ab: noch einmal laden
  let retries = 0;
  const reload = () => { if (setWin && !setWin.isDestroyed() && retries++ < 2) setTimeout(() => setWin?.loadFile(path.join(__dirname, 'renderer', 'settings.html')), 500); };
  setWin.webContents.on('did-fail-load', reload);
  setWin.webContents.on('render-process-gone', reload);
  setWin.webContents.on('unresponsive', reload);
  setWin.on('closed', () => { setWin = null; });
}
function applySettings(next) {
  const cornerChanged = next.corner !== settings.corner;
  settings = {...DEFAULTS, ...next};
  saveSettings();
  app.setLoginItemSettings({openAtLogin: !!settings.autostart});
  if (rotorWin) { if (cornerChanged) placeRotor(true).then(bounds => rotorWin?.setBounds(bounds)); send('settings'); }
  if (settings.when === 'interval' && visibleUntil === Infinity) visibleUntil = Date.now() + settings.stay * 60000;
  drawTray(); tick();
}

/* ---------- Chat (die Web-App in einem eigenen Fenster) mit Mikrofon ---------- */
let chatWin = null;
const CHAT_URL = 'https://paulfv.github.io/G04ChatBot/';
function openChat(talk = false) {
  const hash = talk ? '#talk' : '#chat';
  if (chatWin && !chatWin.isDestroyed()) {
    if (chatWin.isMinimized()) chatWin.restore();
    chatWin.show(); chatWin.focus();
    chatWin.webContents.executeJavaScript(`window.rbDeskOpen && window.rbDeskOpen(${talk})`).catch(() => {});
    return;
  }
  const area = screen.getPrimaryDisplay().workArea, w = Math.min(520, area.width), h = Math.min(780, area.height);
  chatWin = new BrowserWindow({width: w, height: h, x: area.x + area.width - w - 20, y: area.y + Math.round((area.height - h) / 2), title: 'G04 Rotor – Chat', autoHideMenuBar: true, backgroundColor: '#0b1020', show: false,
    icon: path.join(__dirname, 'renderer', 'web', 'icons', 'icon-192.png'),
    webPreferences: {preload: path.join(__dirname, 'chat-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:chat'}});
  chatWin.loadURL(CHAT_URL + hash).catch(err => log('Chat lädt nicht:', err?.message));
  chatWin.webContents.setWindowOpenHandler(({url}) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return {action: 'deny'}; });
  chatWin.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(CHAT_URL)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  chatWin.webContents.on('did-fail-load', (_e, code, desc) => { log('Chat-Fehler:', code, desc); if (code !== -3) chatWin?.loadFile(path.join(__dirname, 'renderer', 'offline.html')).catch(() => {}); });
  chatWin.once('ready-to-show', () => { chatWin?.show(); chatWin?.focus(); });
  setTimeout(() => { if (chatWin && !chatWin.isDestroyed() && !chatWin.isVisible()) chatWin.show(); }, 4000);
  chatWin.on('closed', () => { chatWin = null; stopSpeech(); });
}
ipcMain.handle('speech:listen', e => (chatWin && e.sender === chatWin.webContents) ? listenOnce() : {error: 'nicht erlaubt'});

/* ---------- Übersetzen ---------- */
// Was du kopiert hast (Strg+C), übersetzt Rotor in seiner Sprechblase. Ist nichts kopiert, öffnet sich das Übersetzen in den Einstellungen
async function translateClipboard() {
  if (settings.translate === false) return;
  const text = clipboard.readText().trim();
  if (!text) { openSettings(); setTimeout(() => setWin?.webContents.send('goto', 'translate'), 700); return; }
  showRotor(Math.max(settings.stay, 2));
  setTimeout(() => send('say', '🌍 Ich übersetze …'), 700);
  try {
    const r = await translate(text, 'auto', settings.trTo || 'auto');
    setTimeout(() => send('say', `🌍 ${r.out}${r.cut ? ' (nur der Anfang)' : ''}`), 900);
  } catch (err) { setTimeout(() => send('say', '🌍 ' + err.message), 900); }
}
ipcMain.handle('translate', async (_e, text, from, to) => { if (settings.translate === false) return {error: 'Übersetzen ist in den Einstellungen aus.'}; try { return await translate(text, from, to); } catch (err) { return {error: err.message}; } });

/* ---------- Verbindungen zur Seite ---------- */
ipcMain.on('settings:get', e => { e.returnValue = {...settings, here, shown: shownNow}; });
ipcMain.handle('settings:save', (_e, patch) => { applySettings({...settings, ...patch}); return settings; });   // nur die Änderung, damit sich schnelle Änderungen nicht überschreiben
ipcMain.on('settings:open', () => setTimeout(openSettings, 120));   // erst nach dem Klick, sonst bleibt das neue Fenster unter Windows manchmal leer
ipcMain.on('mouse:ignore', (e, ignore) => { const w = BrowserWindow.fromWebContents(e.sender); if (w === rotorWin) w.setIgnoreMouseEvents(ignore, {forward: true}); });
ipcMain.on('test', (_e, what) => {
  if (what === 'show') awayUntil = 0;
  if (what === 'show') showRotor(Math.max(settings.stay, 2));
  if (what === 'remind') { showRotor(2, 'remind'); setTimeout(() => send('remind', 'So sieht eine Erinnerung aus.'), 800); }
  if (what === 'party') { showRotor(2); setTimeout(() => send('party'), 800); }
  if (what === 'mega' || what === 'super' || what === 'sms') morph(what);
  if (what === 'translate') translateClipboard();
  if (what === 'chat') openChat(false);
  if (what === 'talk') openChat(true);
  if (what === 'away') { awayUntil = Date.now() + Math.max(15, settings.every) * 60000; hideRotor(); }   // weggeschickt: kommt erst später wieder
});

/* ---------- Start ---------- */
app.commandLine.appendSwitch('lang', 'de');   // deutsche Uhrzeit-Felder und Stimmen
// Windows hält das durchsichtige Rotor-Fenster sonst manchmal für „verdeckt“: dann gilt die Seite als versteckt und Rotor bleibt stumm
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', openSettings);
  app.whenReady().then(() => {
    const area = screen.getPrimaryDisplay().workArea;
    WIN_W = Math.min(WIN_W, area.width); WIN_H = Math.min(WIN_H, area.height);
    app.setAppUserModelId('de.paulfv.g04rotor');
    loadSettings();
    const icon = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'web', 'icons', 'icon-32.png'));
    tray = new Tray(icon);
    tray.on('click', () => visible ? hideRotor() : showRotor(Math.max(settings.stay, 5)));
    createRotor();
    drawTray();
    // beim Start einmal kurz zeigen, damit man weiß, dass er da ist
    if (settings.active) rotorWin.webContents.once('did-finish-load', () => showRotor(settings.when === 'always' ? Infinity : settings.stay));
    nextVisit = Date.now() + (settings.every + settings.stay) * 60000;
    if (process.argv.includes('--settings') || !fs.existsSync(file())) { saveSettings(); openSettings(); }
    setInterval(tick, 15000);
    // Programm geöffnet: Rotor sagt etwas dazu (nur wenn er gerade zu sehen ist, höchstens alle 2 Minuten)
    let appSaidAt = 0;
    const stopApps = watchApps(text => {
      if (!settings.apps || !visible || !rotorWin || Date.now() - appSaidAt < 120000) return;
      appSaidAt = Date.now();
      send('app', text);
    });
    app.on('will-quit', () => { stopApps(); stopSpeech(); });
    screen.on('display-metrics-changed', () => { if (rotorWin && shownNow) rotorWin.setBounds(cornerBounds()); });
    // nach Ruhezustand, Sperrbildschirm oder Bildschirmwechsel: Maus neu einstellen und neu zeichnen
    const wake = why => () => { log(why); setTimeout(() => { if (shownNow) { rearmMouse(); try { rotorWin?.webContents.invalidate(); } catch { /* egal */ } } aliveAt = Date.now(); }, 1500); };
    powerMonitor.on('resume', wake('Aus dem Ruhezustand zurück'));
    powerMonitor.on('unlock-screen', wake('Bildschirm entsperrt'));
    screen.on('display-added', wake('Bildschirm dazu'));
    screen.on('display-removed', wake('Bildschirm weg'));
    // Grafik-Prozess abgestürzt (passiert unter Windows z. B. nach Treiber-Update oder Ruhezustand): Rotor neu aufbauen
    app.on('child-process-gone', (_e, d) => { log('Hilfsprozess weg:', d?.type, d?.reason); if (d?.type === 'GPU') setTimeout(() => restartRotor('Grafik neu gestartet'), 1500); });
    log('Start, Version', app.getVersion());
  });
  app.on('window-all-closed', () => { /* läuft im Infobereich weiter */ });
}
