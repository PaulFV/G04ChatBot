/* G04ChatBot – Radio und eigene Musik. „Spiel Radio Big FM“ sucht den Sender bei radio-browser.info (freies Senderverzeichnis)
   und spielt ihn ab; „Spiel meine Musik“ spielt deine eigene Liste (Links oder Dateien aus den Einstellungen).
   Solange Musik läuft, tanzt Rotor (rbParty), auch bei offenem Chat. „Musik aus“ / „Radio aus“ oder ■ hält an. */

const musicAudio = new Audio();
musicAudio.preload = 'none';
const music = {title: '', kind: '', list: [], idx: 0, urls: []};

/* ---------- Abspielen ---------- */
function musicDance(on) {
  rbParty = on;
  rbMotion.walk = rbMotion.action = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = 0; rbMotion.next = performance.now();
  if (on) { rbExplainUntil = 0; hideSay(); }
}
async function musicPlay(urls, title, kind) {
  urls = [].concat(urls).filter(Boolean);
  musicStopTune();
  music.title = title; music.kind = kind;
  for (const url of urls) {
    musicAudio.src = url;
    try {
      await musicAudio.play();
      musicDance(true);
      musicBar();
      return true;
    } catch (err) { if (err?.name === 'NotAllowedError') { musicBar(true); return 'tap'; } }
  }
  musicStop();
  return false;
}
function musicStop() {
  musicAudio.pause();
  musicAudio.removeAttribute('src');
  musicAudio.load();
  music.title = music.kind = '';
  if (rbParty && !rbSong) musicDance(false);
  musicBar();
}
// Rotors eigene Melodie anhalten, ohne das Radio zu stoppen (und umgekehrt: rbMusicStop hält auch Radio und Liste an)
const musicStopTune = rbMusicStop;
rbMusicStop = function () { musicStopTune(); if (music.kind) musicStop(); };
const musicOn = () => !!music.kind && !musicAudio.paused;
musicAudio.addEventListener('ended', () => { if (music.kind === 'own') musicNext(); else musicStop(); });
musicAudio.addEventListener('error', () => { if (music.kind === 'own' && musicAudio.getAttribute('src')) setTimeout(musicNext, 400); });
musicAudio.addEventListener('pause', () => { if (music.kind && rbParty && !rbSong) musicDance(false); musicBar(); });
musicAudio.addEventListener('playing', () => { if (music.kind && !rbParty) musicDance(true); musicBar(); });

// iPhone/iPad: Ton darf erst nach einem Tippen starten. Beim ersten Tippen den Player einmal „aufwecken“
document.addEventListener('pointerdown', function unlock() {
  document.removeEventListener('pointerdown', unlock, true);
  if (musicAudio.getAttribute('src')) return;
  musicAudio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
  musicAudio.play().then(() => { if (!music.kind) { musicAudio.pause(); musicAudio.removeAttribute('src'); } }).catch(() => {});
}, true);

/* ---------- Leiste unten links: was läuft, weiter, stopp ---------- */
function musicBar(needTap = false) {
  let bar = $('musicBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'musicBar';
    bar.innerHTML = '<span class="mb-eq" aria-hidden="true"><i></i><i></i><i></i></span><b></b><button type="button" class="mb-play" aria-label="Abspielen">▶</button><button type="button" class="mb-next" aria-label="Nächstes Lied">⏭</button><button type="button" class="mb-stop" aria-label="Musik aus">■</button>';
    document.body.appendChild(bar);
    bar.querySelector('.mb-stop').onclick = () => musicStop();
    bar.querySelector('.mb-next').onclick = () => musicNext();
    bar.querySelector('.mb-play').onclick = () => musicAudio.play().catch(() => {});
  }
  bar.hidden = !music.kind;
  if (!music.kind) return;
  bar.querySelector('b').textContent = (music.kind === 'radio' ? '📻 ' : '🎵 ') + music.title;
  bar.querySelector('.mb-next').hidden = music.kind !== 'own' || music.list.length < 2;
  bar.querySelector('.mb-play').hidden = !musicAudio.paused && !needTap;
  bar.classList.toggle('paused', musicAudio.paused);
}

/* ---------- Radio: Sender suchen bei radio-browser.info ---------- */
const RADIO_HOSTS = ['de1.api.radio-browser.info', 'fi1.api.radio-browser.info', 'at1.api.radio-browser.info'];
async function radioFind(name) {
  for (const host of RADIO_HOSTS) {
    try {
      const r = await fetch(`https://${host}/json/stations/search?name=${encodeURIComponent(name)}&hidebroken=true&order=clickcount&reverse=true&limit=15`, {referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(7000)});
      if (!r.ok) continue;
      const list = (await r.json()).filter(s => s.url_resolved || s.url);
      // deutsche Sender und genaue Namen zuerst
      const norm = s => s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '');
      const want = norm(name);
      list.sort((a, b) => (norm(b.name) === want) - (norm(a.name) === want) || (b.countrycode === 'DE') - (a.countrycode === 'DE') || (b.clickcount || 0) - (a.clickcount || 0));
      return list;
    } catch { /* nächster Server */ }
  }
  throw new Error('das Radio-Verzeichnis ist gerade nicht erreichbar');
}
// Webseite läuft über https: nur https-Streams gehen (http wird vom Browser gesperrt), sonst die https-Variante probieren
const radioUrls = s => [...new Set([s.url_resolved, s.url].filter(Boolean).map(u => u.replace(/^http:/, 'https:')))];
async function radioPlay(name) {
  const list = await radioFind(name);
  if (!list.length) return `Einen Sender „${name}“ finde ich nicht. Versuch es mit einem anderen Namen, z. B. „Spiel Radio Antenne Bayern“.`;
  for (const s of list.slice(0, 4)) {
    const ok = await musicPlay(radioUrls(s), s.name.trim(), 'radio');
    if (ok === 'tap') return `Ich habe ${s.name.trim()} gefunden. Tipp unten links auf ▶, dann geht es los. 📻`;
    if (ok) return `📻 ${s.name.trim()} läuft! Ich tanze mit. „Radio aus“ oder ■ unten links hält an.`;
  }
  return `Ich habe „${list[0].name.trim()}“ gefunden, aber der Sender lässt sich hier nicht abspielen (kein sicherer Stream).`;
}

/* ---------- Eigene Musik: Links (Einstellungen) und Dateien (bleiben im Browser, IndexedDB) ---------- */
const musicLinks = () => (store.get('musicLinks', '') || '').split('\n').map(l => l.trim()).filter(l => /https:\/\//.test(l))
  .map(l => { const [a, b] = l.includes('|') ? l.split('|').map(x => x.trim()) : ['', l]; const url = b.match(/https:\/\/\S+/)?.[0] || ''; return {title: a || decodeURIComponent(url.split('/').pop().split('?')[0]).replace(/\.\w+$/, '') || 'Lied', url}; })
  .filter(x => x.url);
function musicDb() {
  return new Promise((ok, no) => {
    const req = indexedDB.open('g04chatbot-music', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files', {keyPath: 'id', autoIncrement: true});
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
}
async function musicFiles() {
  try {
    const db = await musicDb();
    return await new Promise(ok => { const r = db.transaction('files').objectStore('files').getAll(); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); });
  } catch { return []; }
}
async function musicAddFiles(files) {
  const db = await musicDb(), tx = db.transaction('files', 'readwrite');
  for (const f of files) tx.objectStore('files').add({title: f.name.replace(/\.\w+$/, ''), blob: f});
  return new Promise(ok => { tx.oncomplete = ok; tx.onerror = ok; });
}
async function musicDelFile(id) {
  const db = await musicDb(), tx = db.transaction('files', 'readwrite');
  tx.objectStore('files').delete(id);
  return new Promise(ok => { tx.oncomplete = ok; tx.onerror = ok; });
}
let musicBlobUrl = '';
async function musicOwnList() {
  return [...musicLinks(), ...(await musicFiles()).map(f => ({title: f.title, blob: f.blob}))];
}
async function musicPlayAt(i) {
  const item = music.list[i];
  if (!item) return false;
  music.idx = i;
  if (musicBlobUrl) { URL.revokeObjectURL(musicBlobUrl); musicBlobUrl = ''; }
  const url = item.url || (musicBlobUrl = URL.createObjectURL(item.blob));
  const ok = await musicPlay(url, item.title, 'own');
  if (ok === true) return true;
  if (ok === 'tap') { music.kind = 'own'; music.title = item.title; musicAudio.src = url; musicBar(true); return 'tap'; }
  return false;
}
async function musicNext() {
  if (music.kind !== 'own' && !music.list.length) return;
  for (let n = 1; n <= music.list.length; n++) if (await musicPlayAt((music.idx + n) % music.list.length) === true) return;
}
async function musicOwn(title = '') {
  let list = await musicOwnList();
  if (!list.length) return 'Deine Musikliste ist noch leer. In ⚙️ Einstellungen → „🎵 Eigene Musik“ kannst du Lieder (Dateien) oder Links zu MP3s und Streams einfügen.';
  let start = 0;
  if (title) {
    const t = chatNorm(title), i = list.findIndex(x => chatNorm(x.title).includes(t));
    if (i < 0) return null;
    start = i;
  } else list = list.sort(() => Math.random() - .5);   // ganze Liste: gemischt
  music.list = list;
  for (let n = 0; n < list.length; n++) {
    const ok = await musicPlayAt((start + n) % list.length);
    if (ok === 'tap') return 'Tipp unten links auf ▶, dann geht deine Musik los. 🎵';
    if (ok) return `🎵 ${music.title} läuft! Ich tanze mit.${list.length > 1 ? ' „Nächstes Lied“ oder ⏭ springt weiter.' : ''}`;
  }
  return 'Deine Lieder lassen sich gerade nicht abspielen. Prüf die Links in den Einstellungen (nur https-Links gehen).';
}

/* ---------- Chat ---------- */
chatExtraSources.unshift(async question => {
  const raw = String(question).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/^((hallo|hi|hey|rotor) )+/, '').replace(/( rotor| bitte| mal)+$/, '').trim();
  if (/^((radio|musik|lied|song|player) (aus|stopp|stop|leise|ende)|(stopp|stop|halt|beende)( das| die| den)? (radio|musik|lied|song)|mach (das |die )?(radio|musik) aus)$/.test(raw)) {
    if (!music.kind) return null;
    musicStop(); return 'Musik ist aus.';
  }
  if (/^(naechstes|nächstes|anderes|neues) (lied|song|stück|stueck)|^(weiter|skip|überspringen)$/.test(raw) && music.kind === 'own') { await musicNext(); return `🎵 Jetzt: ${music.title}`; }
  if (/^(lauter|leiser)$/.test(raw) && music.kind) { musicAudio.volume = Math.max(.1, Math.min(1, musicAudio.volume + (raw === 'lauter' ? .2 : -.2))); return raw === 'lauter' ? 'Lauter! 🔊' : 'Etwas leiser. 🔉'; }
  if (/^((spiel|spiele|mach|starte?|hör|hoer|lass)( mir)?( mal| bitte)?( uns)? )?(meine|eigene|meine eigene)( musik| lieder| liste| playlist| songs| musikliste)( ab| an| laufen| hören)?$/.test(raw)) return musicOwn();
  // Radio: „spiel radio big fm“, „radio big fm“, „spiel big fm im radio“, „mach den sender 1live an“
  let m = raw.match(/^(?:(?:spiel|spiele|mach|mache|starte?|hör|hoer|lass)(?: mir| uns)?(?: mal| bitte)? )?(?:das |den )?(?:radio|radiosender|sender|webradio)(?: sender)? (.+?)(?: an| ab| laufen| hören| spielen)?$/)
    || raw.match(/^(?:spiel|spiele|hör|hoer|mach)(?: mal| bitte)? (.+?) (?:im radio|radio)(?: an| ab)?$/);
  if (m && m[1] && !/^(aus|an|ab|stopp|stop)$/.test(m[1])) {
    try { return await radioPlay(m[1]); } catch (err) { return `Das Radio geht gerade nicht: ${err.message}.`; }
  }
  // „spiel <Titel>“: zuerst in deiner Liste, sonst als Radiosender suchen
  m = raw.match(/^(?:spiel|spiele)(?: mir)?(?: mal| bitte)? (?:das lied |den song |das stück )?(.{2,60})$/);
  if (m && !/^(musik|party|ein lied|lied|was|etwas|mit mir|ein spiel|spiel|witz|einen witz)( |$)/.test(m[1])) {
    const own = await musicOwn(m[1]);
    if (own && !/^Deine Musikliste ist noch leer/.test(own)) return own;
    try { const list = await radioFind(m[1]); if (list.length) return await radioPlay(m[1]); } catch { /* weiter mit den anderen Quellen */ }
  }
  return null;
});

/* ---------- Einstellungen: Abschnitt „🎵 Eigene Musik“ ---------- */
async function drawMusicSettings() {
  const box = $('musicFiles');
  if (!box) return;
  $('musicLinks').value = store.get('musicLinks', '') || '';
  const files = await musicFiles();
  box.innerHTML = files.length ? files.map(f => `<li><span>🎵 ${esc(f.title)}</span><button type="button" data-musicdel="${f.id}" aria-label="${esc(f.title)} löschen">✕</button></li>`).join('') : '<li class="hint">Noch keine Dateien.</li>';
}
if ($('musicLinks')) {
  $('musicLinks').addEventListener('change', e => store.set('musicLinks', e.target.value.slice(0, 20000)));
  $('musicPick').addEventListener('change', async e => { await musicAddFiles([...e.target.files].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.name))); e.target.value = ''; drawMusicSettings(); });
  $('musicFiles').addEventListener('click', async e => { const b = e.target.closest('[data-musicdel]'); if (b) { await musicDelFile(+b.dataset.musicdel); drawMusicSettings(); } });
  $('ownMusicTry').onclick = async () => { const t = await musicOwn(); if (t) say(t); };
  drawMusicSettings();
}
