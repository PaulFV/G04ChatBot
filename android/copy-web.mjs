// Baut die Seiten für die Android-App: Rotor-Teile aus der Web-App und dem Desktop-Rotor, dazu die Android-Brücke
import {cpSync, mkdirSync, rmSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const here = dirname(fileURLToPath(import.meta.url)), desk = join(here, '..', 'desktop'), out = join(here, 'app', 'src', 'main', 'assets');
execFileSync(process.execPath, [join(desk, 'copy-web.mjs')], {stdio: 'inherit'});   // legt desktop/renderer/web und rotor.html an
rmSync(out, {recursive: true, force: true});
mkdirSync(out, {recursive: true});
cpSync(join(desk, 'renderer', 'web'), join(out, 'web'), {recursive: true});
for (const f of ['desktop-before.js', 'desktop.js', 'desktop.css', 'settings.css', 'settings.js']) cpSync(join(desk, 'renderer', f), join(out, f));
for (const f of ['android-bridge.js', 'android.js', 'android.css', 'android-start.js']) cpSync(join(here, 'web', f), join(out, f));
const must = (text, a, b) => { if (!text.includes(a)) throw new Error('nicht gefunden: ' + a); return text.replace(a, b); };
const VIEW = '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">';
let rotor = readFileSync(join(desk, 'renderer', 'rotor.html'), 'utf8');
rotor = must(rotor, '<meta charset="utf-8">', '<meta charset="utf-8">\n' + VIEW);
rotor = must(rotor, '<link rel="stylesheet" href="desktop.css">', '<link rel="stylesheet" href="desktop.css">\n<link rel="stylesheet" href="android.css">');
rotor = must(rotor, '<script src="desktop-before.js"></script>', '<script src="android-bridge.js"></script>\n<script src="desktop-before.js"></script>');
rotor = must(rotor, '<script src="desktop.js"></script>', '<script src="desktop.js"></script>\n<script src="android.js"></script>');
writeFileSync(join(out, 'rotor.html'), rotor);
let set = readFileSync(join(desk, 'renderer', 'settings.html'), 'utf8');
set = must(set, '<meta charset="utf-8">', '<meta charset="utf-8">\n' + VIEW);
set = must(set, '<small>ROTOR AUF DEM DESKTOP</small>', '<small>ROTOR AUF DEM HANDY</small>');
set = set.replace(/\s*<label class="row"><span>Platz<\/span><select data-k="corner">[\s\S]*?<\/select><\/label>/, '');
set = set.replace(/\s*<label class="row sw"><span><b>💻 Sagt was zu Programmen[\s\S]*?<\/label>/, '');
set = must(set, '🚀 Mit Windows starten</b><small>Rotor ist nach dem Einschalten des PCs gleich bereit.', '🚀 Mit dem Handy starten</b><small>Rotor ist nach dem Einschalten des Handys gleich bereit.');
set = must(set, 'er bleibt ruhig in seiner Ecke stehen.', 'er bleibt ruhig an seinem Platz stehen.');
set = must(set, '(Windows-Stimmen)', '(Stimme vom Handy)');
set = set.replace(/Alles bleibt nur auf diesem PC\.[^<]*/, 'Alles bleibt nur auf diesem Handy. Die App sendet nichts ins Internet.');
if (!set.includes('Alles bleibt nur auf diesem Handy')) throw new Error('Datenschutz-Satz nicht gefunden');
set = set.replace(/\s*<section id="brain">[\s\S]*?<\/section>/, '');   // Gehirn gibt es (noch) nicht auf Android
set = must(set, '<main>', `<main>
  <section class="android"><h2>📱 Start</h2>
    <p class="hint" id="andState"></p>
    <div class="row"><span><b>Über anderen Apps anzeigen</b><br><small>Damit Rotor frei auf dem Bildschirm schweben kann.</small></span><button type="button" id="andOverlay">1. Erlauben</button></div>
    <div class="row"><span><b>Mitteilungen</b><br><small>Android zeigt eine stille Mitteilung, solange Rotor bereit ist (Holen, Pause, Beenden).</small></span><button type="button" id="andNotify">2. Erlauben</button></div>
    <div class="btns"><button type="button" id="andStart">🤖 Rotor starten</button><button type="button" id="andStop" hidden>⏹️ Rotor beenden</button></div>
    <p class="hint">Rotor antippen: ein Spruch. Zweimal: Party. Halten: Schnellmenü. Mit dem Finger ziehen: woanders hinstellen. <span id="andVersion"></span></p>
  </section>`);
set = must(set, '<script src="settings.js"></script>', '<script src="android-bridge.js"></script>\n<script src="settings.js"></script>\n<script src="android-start.js"></script>');
writeFileSync(join(out, 'settings.html'), set);
console.log('Android-Seiten fertig in', out);
