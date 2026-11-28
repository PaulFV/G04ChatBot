// Holt die Rotor-Teile aus der Web-App (eine Quelle für beide), nach renderer/web
import {cpSync, mkdirSync, rmSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), web = join(here, '..'), out = join(here, 'renderer', 'web');
rmSync(out, {recursive: true, force: true});
for (const f of ['js/rotor-env.js', 'js/sayings.js', 'js/rotor-motion.js', 'js/rotor-sound.js', 'js/rotor.js', 'js/rotor-mega.js', 'js/rotor-quick.js', 'css/rotor.css', 'icons/icon-32.png', 'icons/icon-192.png', 'icons/icon-512.png']) {
  mkdirSync(dirname(join(out, f)), {recursive: true});
  cpSync(join(web, f), join(out, f));
}
cpSync(join(web, 'icons', 'rotor'), join(out, 'icons', 'rotor'), {recursive: true});   // Bilder von Mega- und Super-Rotor
// die Rotor-Figur (SVG) aus index.html in die Desktop-Seite einsetzen
const index = readFileSync(join(web, 'index.html'), 'utf8');
const start = index.indexOf('<button type="button" id="robotSay"'), end = index.indexOf('</div>', index.indexOf('</svg>', start)) + 6;
if (start < 0 || end < 6) throw new Error('Rotor-Figur in index.html nicht gefunden');
writeFileSync(join(here, 'renderer', 'rotor.html'), readFileSync(join(here, 'renderer', 'rotor.template.html'), 'utf8').replace('<!--ROTOR-->', index.slice(start, end)));
console.log('Rotor-Dateien aus der Web-App übernommen.');
