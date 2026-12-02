/* G04ChatBot – Rotors Gedächtnis.
   1. Tageswissen: Die Nachrichten-Action sammelt jeden Tag Schlagzeilen, Ergebnisse, Kurse und Wikipedia-Wissen in wissen.json
      (tools/daily-learn.mjs). Rotor kennt so jeden Tag mehr Begriffe und weiß, was an früheren Tagen los war.
   2. Tagebuch: worüber ihr an welchem Tag geredet habt, welche Musik lief (store „diary“, 120 Tage, nur im Browser).
   3. Die KI bekommt das Wichtigste davon mit (was du ihm gesagt hast, Lieblingsthemen, letzte Gespräche, heutige Schlagzeilen). */

const WISSEN_URL = 'https://raw.githubusercontent.com/PaulFV/G04ChatBot/news-daten/wissen.json';
let wissenCache = null;
async function wissen() {
  if (wissenCache && Date.now() - wissenCache.at < 30 * 60000) return wissenCache.data;
  const r = await fetch(WISSEN_URL + '?t=' + Math.floor(Date.now() / 1800000), {referrerPolicy: 'no-referrer'});
  if (!r.ok) throw new Error('mein Tageswissen ist gerade nicht erreichbar');
  wissenCache = {at: Date.now(), data: await r.json()};
  return wissenCache.data;
}
const memDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const memDaysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return memDay(d); };
const memDayName = day => {
  const diff = Math.round((new Date(memDay() + 'T12:00') - new Date(day + 'T12:00')) / 86400000);
  return diff === 0 ? 'heute' : diff === 1 ? 'gestern' : diff === 2 ? 'vorgestern' : 'am ' + new Date(day + 'T12:00').toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long'});
};
const memDyk = t => '💡 Schon gewusst' + (/^(…\s*)?dass\b/i.test(t) ? ', ' + t.replace(/^…\s*/, '') : '? ' + t);
const memPick = list => list[Math.floor(Math.random() * list.length)];
const memPct = v => (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('de-DE', {maximumFractionDigits: 1}) + ' %';

/* ---------- Tagebuch ---------- */
const diary = () => store.get('diary', {}) || {};
const MEM_SKIP = /^(guten|morgen|abend|nacht|gelernt|lernen|woran|erinnerst|erinnern|letzte|letzten|letzter|woche|weisst|kennst|frage|fragen|sagen|erzaehl|erzaehle|heisst|wieviel|welche|welcher|welches|warum|wieso|weshalb|gerne|gern|magst|lass|neues|neue|viel|viele|alles|etwas|nichts|immer|wieder|heute|jetzt|dann|wenn|aber|oder|weil|dass|nicht|kein|keine|hallo|danke|bitte|super|toll|okay|ja|nein|rotor|heute|gestern|morgen|mal|noch|auch|schon|gerade|einfach|wirklich|eigentlich|machen|spiel|spiele|sag|sage|zeig|zeige|kannst|gibt|geht|haben|habe|hast|wird|werde|wurde|sein|bist|sind|ist|war|waren|einen|einem|einer|eine|dein|deine|mein|meine)$/;
function diaryNote(kind, value) {
  if (!learnOn()) return;
  const all = diary(), day = memDay(), d = all[day] || (all[day] = {n: 0, w: {}, q: [], m: []});
  if (kind === 'q') {
    d.n++;
    d.q = [...d.q.filter(x => x !== value), value.slice(0, 120)].slice(-8);
    learnWords(value).filter(w => w.length > 3 && !MEM_SKIP.test(w)).forEach(w => { d.w[w] = (d.w[w] || 0) + 1; });
  }
  if (kind === 'm' && value) d.m = [...(d.m || []).filter(x => x !== value), value].slice(-10);
  const keep = Object.keys(all).sort().slice(-120);
  store.set('diary', Object.fromEntries(keep.map(k => [k, all[k]])));
}
const diaryTopics = (d, n = 4) => Object.entries(d?.w || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => w[0].toUpperCase() + w.slice(1));
// jede Chat-Frage kommt ins Tagebuch
const memLearnAfter = learnAfter;
learnAfter = function (question, answer, fromNet) { memLearnAfter(question, answer, fromNet); try { diaryNote('q', question); } catch { /* egal */ } };
if (typeof musicPlay === 'function') {
  const memMusicPlay = musicPlay;
  musicPlay = async function (...args) { const r = await memMusicPlay(...args); if (r === true) diaryNote('m', args[1]); return r; };
}

/* ---------- Was war an einem Tag? ---------- */
async function memDayReport(day, short = false) {
  const lines = [], name = memDayName(day);
  let w = null;
  try { w = (await wissen()).days?.[day]; } catch { /* ohne Tageswissen */ }
  const own = diary()[day];
  if (w?.headlines?.length) lines.push(`📰 Schlagzeilen ${name}:\n` + w.headlines.slice(0, short ? 3 : 5).map(h => '• ' + h.t).join('\n'));
  if (w?.football?.length) lines.push('⚽ ' + w.football.slice(0, short ? 3 : 6).join(' · '));
  const money = [w?.dax && `DAX ${w.dax.p.toLocaleString('de-DE')} (${memPct(w.dax.c)})`, w?.btc && `Bitcoin ${w.btc.p.toLocaleString('de-DE')} € (${memPct(w.btc.c)})`].filter(Boolean);
  if (money.length) lines.push('📈 ' + money.join(' · '));
  if (own?.n) lines.push(`💬 Wir haben ${name} ${own.n === 1 ? 'einmal' : own.n + '-mal'} geschrieben${diaryTopics(own).length ? ', über ' + diaryTopics(own).join(', ') : ''}.`);
  if (own?.m?.length) lines.push('🎵 Gehört: ' + own.m.slice(-3).join(', '));
  if (!short && w?.onthisday?.length) { const e = memPick(w.onthisday); lines.push(`📅 An diesem Tag ${e.y}: ${e.t}`); }
  return lines.length ? lines.join('\n\n') : `Von ${name} weiß ich leider nichts. Mein Tagebuch beginnt erst, seit ich jeden Tag lerne.`;
}
async function memBriefing() {
  const now = new Date(), h = now.getHours();
  const hi = h < 11 ? 'Guten Morgen!' : h < 18 ? 'Hallo!' : 'Guten Abend!';
  let text = `${hi} Heute ist ${now.toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long'})}.\n\n` + await memDayReport(memDay(), true);
  try { const w = (await wissen()).days?.[memDay()]; if (w?.dyk?.length) text += '\n\n' + memDyk(memPick(w.dyk)); } catch { /* ohne */ }
  return text;
}
async function memLearnedToday() {
  let w;
  try { w = (await wissen()).days?.[memDay()] || (await wissen()).days?.[memDaysAgo(1)]; } catch (err) { return `Gerade komme ich nicht an mein Tageswissen: ${err.message}.`; }
  if (!w) return 'Heute habe ich noch nichts Neues gelernt. Ich lerne jeden Tag automatisch dazu, schau später wieder vorbei.';
  const parts = [];
  if (w.tfa?.t) parts.push(`📖 Artikel des Tages: ${w.tfa.t}. ${w.tfa.x}`);
  if (w.mostread?.length) parts.push('🔥 Viele lesen gerade über: ' + w.mostread.slice(0, 6).map(a => a.t).join(', ') + '. Frag mich ruhig: „Wer ist …?“ oder „Was ist …?“');
  if (w.dyk?.length) parts.push(memDyk(w.dyk[0]));
  return parts.length ? 'Das habe ich heute gelernt:\n\n' + parts.join('\n\n') : 'Heute habe ich noch nichts Neues gelernt.';
}
function memAboutYou() {
  const facts = learnFacts().slice(-8).map(f => '• ' + learnYou(f.t)), topics = Object.entries(learnTopics()).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t]) => t);
  const all = diary(), days = Object.keys(all).sort(), last = days.filter(d => d !== memDay()).pop();
  const parts = [];
  if (facts.length) parts.push('Das hast du mir gesagt:\n' + facts.join('\n'));
  if (topics.length) parts.push('Darüber redest du am liebsten: ' + topics.join(', ') + '.');
  if (days.length) parts.push(`Wir reden seit ${memDayName(days[0])} miteinander, an ${days.length} Tagen.` + (last ? ` Zuletzt ${memDayName(last)}${diaryTopics(all[last], 3).length ? ' über ' + diaryTopics(all[last], 3).join(', ') : ''}.` : ''));
  return parts.length ? parts.join('\n\n') : 'Ich kenne dich noch nicht so gut. Erzähl mir was: „Merk dir: Ich heiße …“ oder „Merk dir: Mein Lieblingsverein ist …“.';
}
// Nachschlagen im gesammelten Wissen („Wer ist …?“, „Was ist …?“)
async function memLookup(term) {
  let know;
  try { know = (await wissen()).know || {}; } catch { return null; }
  const t = chatNorm(term);
  if (t.length < 3) return null;
  const hit = Object.entries(know).find(([k]) => chatNorm(k) === t) || Object.entries(know).find(([k]) => chatNorm(k.replace(/\s*\(.*\)$/, '')) === t);
  return hit ? `${hit[1].x}\n\n📚 Das habe ich am ${new Date(hit[1].d + 'T12:00').toLocaleDateString('de-DE')} gelernt (Wikipedia).` : null;
}

/* ---------- Chat ---------- */
const MEM_WEEKDAYS = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
chatExtraSources.unshift(async question => {
  const core = chatNorm(question).replace(/^((hallo|hi|hey|rotor) )+/, '').replace(/( rotor| bitte)+$/, '');
  if (/^(guten morgen|tagesbriefing|briefing|morgenbriefing|was (gibt es|gibts|ist|steht) heute( so)?( los| an| neues)?|was ist heute los|was gibt es neues heute)$/.test(core)) return memBriefing();
  if (/^(was hast du heute (neu |neues )?gelernt|was hast du heute dazugelernt|was weisst du heute neues|was ist heute neu)$/.test(core)) return memLearnedToday();
  if (/^(woran erinnerst du dich|was weisst du (alles )?(ueber|von) mir|was merkst du dir|erinnerst du dich( an mich)?|kennst du mich)$/.test(core)) return memAboutYou();
  let m = core.match(/^was (war|ist|gab es|passierte|geschah|lief|haben wir) (gestern|vorgestern|heute|am (montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag))( so)?( los| passiert| neu| gemacht| geredet| besprochen)?$/);
  if (m) {
    const when = m[2];
    let day = when === 'heute' ? memDay() : when === 'gestern' ? memDaysAgo(1) : when === 'vorgestern' ? memDaysAgo(2) : null;
    if (!day) { const wd = MEM_WEEKDAYS.indexOf(when.slice(3)); for (let i = 1; i <= 7; i++) if (new Date(memDaysAgo(i) + 'T12:00').getDay() === wd) { day = memDaysAgo(i); break; } }
    return memDayReport(day);
  }
  if (/^was (war|ist) (letzte|diese) woche( los| passiert)?$/.test(core)) {
    const parts = [];
    for (let i = 1; i <= 7; i++) { try { const w = (await wissen()).days?.[memDaysAgo(i)]; if (w?.headlines?.[0]) parts.push(`• ${memDayName(memDaysAgo(i))}: ${w.headlines[0].t}`); } catch { break; } }
    return parts.length ? 'Die Woche in Schlagzeilen:\n' + parts.join('\n') : 'Für die letzte Woche habe ich noch nichts gesammelt.';
  }
  m = core.match(/^(wer|was) (ist|war|sind|waren) (der |die |das |ein |eine )?(.{3,60})$/);
  if (m) return memLookup(m[4]);
  return null;
});

// „Guten Morgen“ im Chat: statt Smalltalk der Tagesüberblick
const memChatAnswer = chatAnswer;
chatAnswer = function (question) { return /^(guten morgen|morgen|moin|moin moin)( rotor)?$/.test(chatNorm(question)) ? null : memChatAnswer(question); };

/* ---------- Begrüßung am neuen Tag: er erinnert sich ---------- */
if (typeof greetFirst === 'function') {
  const memGreet = greetFirst;
  greetFirst = function () {
    const lastVisit = store.get('lastDay', ''), all = diary(), last = Object.keys(all).sort().filter(d => d !== memDay()).pop();
    store.set('lastDay', memDay());
    if (lastVisit && lastVisit !== memDay() && last && diaryTopics(all[last], 2).length && rotorInfosOn()) {
      rbGreeted = true;
      const h = new Date().getHours(), hi = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
      return say(`${hi}! Schön, dass du wieder da bist. ${memDayName(last)[0].toUpperCase() + memDayName(last).slice(1)} haben wir über ${diaryTopics(all[last], 2).join(' und ')} geredet.`);
    }
    return memGreet();
  };
}

/* ---------- Die KI bekommt Rotors Gedächtnis mit ---------- */
function memForKi() {
  if (!learnOn()) return '';
  const parts = [];
  const facts = learnFacts().slice(-15).map(f => f.t);
  if (facts.length) parts.push('Das hat dir der Nutzer über sich erzählt (merk es dir, nutze es, wenn es passt): ' + facts.join(' | '));
  const topics = Object.entries(learnTopics()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t);
  if (topics.length) parts.push('Lieblingsthemen: ' + topics.join(', '));
  const all = diary(), days = Object.keys(all).sort().slice(-4);
  const talk = days.map(d => diaryTopics(all[d], 4).length ? `${memDayName(d)}: ${diaryTopics(all[d], 4).join(', ')}` : '').filter(Boolean);
  if (talk.length) parts.push('Worüber ihr zuletzt geredet habt: ' + talk.join('; '));
  const w = wissenCache?.data?.days?.[memDay()];
  if (w?.headlines?.length) parts.push('Aktuelle Schlagzeilen von heute: ' + w.headlines.slice(0, 6).map(h => h.t).join(' | '));
  return parts.length ? '\n\nDein Gedächtnis:\n' + parts.join('\n').slice(0, 2500) : '';
}
if (typeof kiSystem === 'function') {
  const memKiSystem = kiSystem;
  kiSystem = function () { return memKiSystem() + memForKi(); };
}
setTimeout(() => wissen().catch(() => {}), 4000);   // Tageswissen vorladen (auch für die KI)
