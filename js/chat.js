/* G04ChatBot – Rotor-Chat. Antwortet ohne KI und ohne Internet, nur mit eingebauten und eigenen Antworten.
   Die Erkennung (Tippfehler, Wortstämme) stammt aus dem Rotor-Chat von G04TradingBot.
   Später können weitere Quellen (KI, Wikipedia, Kino, News) über chatExtraSources in rotor-env.js dazukommen. */

const chatNorm = text => String(text).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, ' ').trim();
// höchstens ein Tippfehler: ein Zeichen falsch, zu viel, zu wenig oder zwei vertauscht
function chatClose(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
// Stamm im Wort: kurze Stämme nur ganz, längere am Anfang, in zusammengesetzten Wörtern oder mit Tippfehler. „=wort“ = genau
function chatHit(stem, words) {
  if (stem[0] === '=') return words.includes(stem.slice(1));
  return words.some(w => stem.length <= 3 ? w === stem
    : w.startsWith(stem) || (stem.length >= 5 && w.includes(stem))
      || (stem.length >= 5 && [-1, 0, 1].some(d => chatClose(stem, w.slice(0, stem.length + d)))));
}
function chatScore(patterns, words) {
  let best = 0;
  for (const p of patterns) {
    const stems = p.split(' ').filter(Boolean);
    if (stems.length && stems.every(x => chatHit(x, words))) best = Math.max(best, stems.reduce((n, x) => n + Math.min(12, x.replace('=', '').length) + 2, 0));
  }
  return best;
}
const pick = list => list[Math.floor(Math.random() * list.length)];

/* ---------- Eigene Antworten: in den Einstellungen angelegt, nur in diesem Browser gespeichert ----------
   {q: 'Stichwörter oder Frage', a: 'Antwort'}. Sie gehen allen eingebauten Antworten vor. */
const ownAnswers = () => store.get('ownAnswers', []) || [];
function ownAnswerFor(words) {
  let best = null, score = 0;
  for (const item of ownAnswers()) {
    const stems = chatNorm(item.q).split(' ').filter(w => w.length > 2 && !CHAT_STOP.has(w));
    if (!stems.length) continue;
    const hits = stems.filter(s => chatHit(s, words)).length, s = hits / stems.length;
    if (hits && s >= .5 && s > score) { score = s; best = item.a; }
  }
  return best;
}
const CHAT_STOP = new Set(['und', 'oder', 'der', 'die', 'das', 'ein', 'eine', 'ist', 'sind', 'was', 'wie', 'wer', 'wo', 'wann', 'warum', 'du', 'ich', 'mir', 'mich', 'dir', 'dich', 'mal', 'bitte', 'den', 'dem', 'des', 'zu', 'mit', 'von', 'fuer', 'auf', 'in', 'im']);

/* ---------- Eingebaute Antworten ---------- */
const CHAT_UNKNOWN = 'Das weiß ich leider noch nicht.';
const CHAT_TEACH = ' Du kannst es mir beibringen: Schreib „Merk dir: …“, oder ⚙️ Einstellungen → Eigene Antworten.';
// Ganze Frage, genaues Muster → Antworten zur Auswahl (Funktionen, damit Uhrzeit usw. frisch sind)
const CHAT_SMALLTALK = [
  [/^(hallo|hi|hey|servus|moin|guten (morgen|tag|abend)|gruess gott|na)( rotor)?$/,
    [() => 'Hallo! Schön, dass du da bist. Frag mich etwas oder sag „Witz“.', () => 'Hey! Was kann ich für dich tun?']],
  [/^(und )?(wie (geht|gehts|gehst)( es| s)?( dir| so| denn)*( heute)?|wie fuehlst du dich( heute)?|alles (gut|klar|okay|ok)( bei dir)?|was geht( ab)?)$/,
    [() => 'Mir geht es gut, danke! Meine Schaltkreise laufen rund. Und wie geht es dir?', () => 'Bestens! Frisch geölt und bereit. Wie geht es dir?']],
  [/^(mir geht( es| s)?|es geht mir|ich bin|mir ist es)( heute)?( sehr| ganz| echt| super)? ?(gut|super|prima|toll|gluecklich|zufrieden|bestens)( danke)?$|^(sehr )?(gut|super|prima|bestens) (danke|und dir)$/,
    [() => 'Das freut mich! Womit kann ich dir helfen?']],
  [/^(mir geht( es| s)?|es geht mir|ich bin|mir ist es)( heute)?( sehr| ganz| echt| total)? ?(nicht (so )?gut|schlecht|traurig|muede|gestresst|genervt|krank|kaputt)$/,
    [() => 'Das tut mir leid. Gönn dir eine Pause. Wenn es dir länger schlecht geht, rede mit jemandem, dem du vertraust.']],
  [/^(wie heisst du|wie ist dein name|wer bist du)$/, [() => 'Ich heiße Rotor. Ich bin ein kleiner Roboter, der hier herumläuft, Sprüche klopft und Fragen beantwortet.']],
  [/^(und )?was (machst|tust) du( so| gerade| jetzt| heute)?( so)?$|^was kannst du( alles)?$/,
    [() => 'Ich laufe herum, tanze, mache Gymnastik und erzähle Witze, Sprüche und Weisheiten. Frag mich etwas, oder bring mir neue Antworten bei: ⚙️ Einstellungen → Eigene Antworten.']],
  [/^wie alt bist du( eigentlich)?$|^wann (wurdest du gebaut|bist du geboren|hast du geburtstag)$/,
    [() => 'Ich bin noch ziemlich neu. Ein Roboter zählt sein Alter aber lieber in Updates als in Jahren.']],
  [/^wo (wohnst|lebst|bist) du( eigentlich| gerade)?$|^wo(her)? kommst du( her)?$/,
    [() => 'Ich wohne hier unten am Bildschirmrand. Klein, aber mit guter Aussicht.']],
  [/^(wer hat (dich|das projekt|diesen bot|den bot|das alles|die app|diese app) (erzeugt|erschaffen|geschaffen|gebaut|gemacht|erstellt|programmiert|entwickelt|erfunden)|von wem (bist du|stammst du|ist (das|diese) (projekt|app))|wer (ist|steckt) hinter (dir|dem projekt|der app))$/,
    [() => 'Hinter mir steckt Paul FV. Paul hat die Ideen und das letzte Wort, mit Unterstützung von Claude, der KI von Anthropic. Ich bin das Ergebnis.']],
  [/^(bist du|biste) (ein )?(mensch|echt|lebendig|roboter|maschine|ki)$|^lebst du( wirklich)?$/,
    [() => 'Ich bin kein Mensch, sondern ein kleines Programm in Robotergestalt. Eine KI bin ich (noch) nicht: Meine Antworten sind eingebaut oder von dir beigebracht.']],
  [/^(hast du|kannst du) (gefuehle|etwas fuehlen|fuehlen)$/, [() => 'Echte Gefühle habe ich nicht. Aber bei einem guten Witz leuchten meine Augen.']],
  [/^(magst|liebst|vermisst) du mich$|^ich (mag|liebe|habe) dich( lieb| gern)?$/, [() => 'Das ist lieb von dir! Ich bin nur ein Programm, aber ich bin gern dein Helfer.']],
  [/^(du bist|bist du) (toll|super|cool|klasse|suess|der beste|spitze|lustig)$|^(gut|super|toll) gemacht( rotor)?$/, [() => 'Danke, da leuchten meine Augen gleich heller!']],
  [/^du bist (doof|dumm|bloed|nervig|langweilig)$/, [() => 'Oh. Bring mir doch etwas Neues bei: ⚙️ Einstellungen → Eigene Antworten.']],
  [/^(hast du )?(hunger|durst)$|^was (isst|trinkst) du( gern| gerne)?$/, [() => 'Ich brauche nur Strom. Am liebsten frisch aus der Steckdose.']],
  [/^(was ist )?(deine? )?lieblingsfarbe$|^hast du eine lieblingsfarbe$/, [() => 'Türkis, so wie das Leuchten in meinen Augen.']],
  [/^(danke|dankeschoen|vielen dank|merci|thx|danke dir)( rotor)?$/, [() => 'Gern geschehen!', () => 'Immer wieder gern.']],
  [/^(tschuess|tschau|ciao|bye|auf wiedersehen|bis (bald|dann|spaeter|morgen)|mach s gut|machs gut)$/, [() => 'Tschüss, bis bald! Ich laufe hier solange ein paar Runden.']],
  [/^(gute nacht|schlaf gut)$/, [() => 'Gute Nacht! Ich mache auch gleich ein Nickerchen.']],
  [/^(wie spaet ist es|wie viel uhr ist es|wieviel uhr ist es|uhrzeit|zeit)$/,
    [() => `Es ist ${new Date().toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr.`]],
  [/^(welcher tag ist heute|was ist heute fuer ein tag|datum|welches datum (ist|haben wir)( heute)?|der wievielte ist heute)$/,
    [() => `Heute ist ${new Date().toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})}.`]],
  // Lob („super“, „toll“ …): er freut sich, verwandelt sich aber nicht (das nur bei „Super-Rotor“ oder „Mega-Rotor“)
  [/^((das (ist|war|hast du) )?(echt |richtig |sehr |ganz )?(super|toll|klasse|prima|spitze|cool|genial|stark|mega|wow|perfekt|wunderbar|sehr gut|gut)( gemacht)?|danke( dir)?( rotor)?,? (super|toll|klasse))$/, [() => { $('robot').classList.add('happy'); setTimeout(() => $('robot').classList.remove('happy'), 5000); const l = ['Danke! Da leuchten meine Augen gleich heller. 😊', 'Freut mich! 🤖', 'Danke, du bist auch super!']; return l[Math.floor(Math.random() * l.length)]; }]],
  // Bewegungen auf Wunsch
  // Verwandlung (wie im G04TradingBot): der Chat geht zu, damit man ihn sieht
  [/^((werd|werde|verwandle dich|verwandel dich|verwandle|zeig|zeige|kannst du)( mal| bitte)?( in| zum| zu| den| dich als)? )?mega ?-?rotor( werden| bitte)?$/,
    [() => { if (!rotorOn() || rotorStill()) return 'Dafür muss ich an sein und mich bewegen dürfen.'; chatThen = () => setTimeout(() => { showChat(false); rbMegaShow('flex'); }, 1200); return 'GRRR! Gleich wird es MEGA!'; }]],
  [/^((werd|werde|verwandle dich|verwandel dich|hol|zeig|zeige|kannst du)( mal| bitte)?( in| zum| zu| den| dich als)? )?super ?-?rotor( werden| holen| bitte)?$/,
    [() => { if (!rotorOn() || rotorStill()) return 'Dafür muss ich an sein und mich bewegen dürfen.'; chatThen = () => setTimeout(() => { showChat(false); rbSuperShow('fly'); }, 1200); return 'Ein Job für Super-Rotor!'; }]],
  [/^((werd|werde|verwandle dich|verwandel dich|hol|zeig|zeige|kannst du)( mal| bitte)?( in| zum| zu| den| dich als| einen)? )?(sms ?-?(rotor|bot|roboter)|ultra ?-?rotor)( werden| holen| bitte)?$/,
    [() => { if (!rotorOn() || rotorStill()) return 'Dafür muss ich an sein und mich bewegen dürfen.'; chatThen = () => setTimeout(() => { showChat(false); rbSmsShow('run'); }, 1200); return 'Neue Nachricht: SMS Rotor ist unterwegs! 📱'; }]],
  [/^((werd|werde|sei) )?(wieder )?klein( werden)?$/,
    [() => { if (!rbMegaActive() && !rbSuperActive()) return 'Ich bin doch schon klein.'; chatThen = () => setTimeout(() => { showChat(false); if (rbMegaActive()) rbBackToSmall('mega'); if (rbSuperActive()) rbBackToSmall('super'); }, 1000); return 'Okay, ich werde wieder klein.'; }]],
  [/^((kannst du|mach|mache|zeig|zeige|tanz|tanze)( mir)?( mal| bitte)?( den| einen| nen)? )?moon ?walk( bitte| machen| tanzen| zeigen)?$/,
    [() => robotRoom() >= 20 && rotorOn() && !rotorStill() ? (chatMove('moonwalk'), 'Klar! Schau nach unten.') : 'Gerade geht es nicht: Ich brauche etwas Platz, und Bewegung muss an sein.']],
  [/^((kannst du|magst du) (gern |gerne )?tanzen|tanz(st du)?( mal)?( bitte)?|lass uns tanzen)$/, [() => { chatMove('dance'); return 'Na klar, schau mal!'; }]],
  [/^(mach|mache|zeig|zeige)( mal| bitte)? (sport|gymnastik|uebungen|fitness)$/, [() => { chatMove('jacks'); return 'Hampelmann! Eins, zwei, eins, zwei …'; }]],
  [/^((spiel|spiele|mach|mache)( mal| bitte)?( etwas| was| ein bisschen)? (musik|party|ein lied|lied)( an)?|musik( an| bitte)?|party( machen)?|lass uns feiern)$/,
    [() => { if (!rotorOn()) return 'Ich bin gerade ausgeschaltet.'; rbChatMove = 'party'; return 'Musik an! 30 Sekunden Party.'; }]],
  [/^((musik|ton|lied) (aus|stopp|stop)|(stopp|stop|halt)( die)? musik|mach (die )?musik aus)$/, [() => { rbMusicStop(); return 'Musik ist aus.'; }]],
  [/^(sei (mal )?(still|ruhig|leise)|psst|ruhe|klappe)$/, [() => { rbHush(); return 'Okay, ich bin still.'; }]],
  [/^(spring|huepf)( mal| bitte)?$/, [() => { chatMove('jump'); return 'Hopp!'; }]],
  [/^(wink|winke)( mal| bitte)?$/, [() => { chatMove('wave'); return 'Hallo-ho!'; }]],
  [/^(dreh dich|dreh)( mal| bitte)?$/, [() => { chatMove('spin'); return 'Einmal rundherum!'; }]],
];
// Stichwort-Themen: [Muster, Antwort]. Das Muster mit den meisten passenden Buchstaben gewinnt
const CHAT_TOPICS = [
  [['witz', 'joke', 'lustig', 'lachen'], () => chatSaying('jokes')],
  [['spruch', 'sprueche', 'cool'], () => chatSaying('cool')],
  [['weisheit', 'weise', 'zitat', 'lebensweisheit'], () => chatSaying('wisdom')],
  [['motivier', 'motivation', 'mut', 'aufbauen'], () => chatSaying('motivation')],
  [['trocken', 'schlagfertig'], () => chatSaying('dry')],
  [['hilfe', 'help', 'anleitung', 'bedienung', 'was kann'], () => CHAT_HELP],
  [['einstellung', 'option', 'abschalt', 'ausschalt', 'ausmachen', 'leiser', '=ton', 'stimme', 'lautstaerke'], () => 'In den ⚙️ Einstellungen (Menü ☰ oben links, oder Rechtsklick auf mich) kannst du alles ein- und ausschalten: mich selbst, Töne, Musik, meine Stimme, die Sprechblasen, wie oft ich rede, Bewegung, jede Sorte Sprüche, eigene Sätze und eigene Antworten.'],
  [['eigene saetze', 'eigenen satz', 'satz hinzu', 'beibringen', 'lernen', 'eigene antwort'], () => 'Eigene Sätze und Antworten legst du in den ⚙️ Einstellungen an. Sie bleiben nur in diesem Browser gespeichert.'],
  [['datenschutz', 'daten', 'speicher', 'privat', 'cookie'], () => 'Alles, was du hier eingibst, bleibt in deinem Browser. Es gibt kein Konto, keine Cookies und kein Tracking. Mehr steht in der Datenschutzerklärung unten auf der Seite.'],
  [['installier', 'app', 'startbildschirm', 'homescreen'], () => 'Du kannst mich als App installieren: am Handy im Browsermenü „Zum Startbildschirm hinzufügen“, am PC über das Installieren-Symbol in der Adresszeile.'],
  [['schlaf', 'muede', 'nickerchen'], () => 'Ab und zu mache ich ein Nickerchen, davor Liegestütze und danach Gymnastik. Antippen weckt mich.'],
];
// Antwort zum Vorlesen: Zeilen werden zu Sätzen, Zeichen zum Anschauen fallen weg
const chatSpeech = text => text.split('\n').filter(line => !/^\s*(🤖|Quelle:)/u.test(line)).map(line => line.replace(/^\s*(•|\d+\.)\s*/, '').trim()).filter(Boolean)
  .map(line => /[.!?:]$/.test(line) ? line : line + '.').join(' ').replace(/\s*→\s*/g, ', dann ').replace(/[✕„“”"⚙️💬]/gu, '');
const CHAT_HELP = 'So geht es mit mir:\n• Einmal antippen: ich sage etwas\n• Zweimal antippen: mit mir reden (Mikrofon)\n• Frag mich zum Beispiel „Erzähl einen Witz“, „Eine Weisheit bitte“, „Tanz mal“, „Was ist ein Quasar?“, „Was gibt es Neues?“, „Was läuft im Kino?“, „Route nach München“ oder „Wie spät ist es?“\n• ⚙️ Einstellungen: alles ein- und ausschalten, eigene Sätze und eigene Antworten';

function chatSaying(kind) {
  const text = kind && sayingOn(kind) ? nextSaying(kind) : nextSaying();
  return text || 'Alle Sprüche sind gerade ausgeschaltet. In den ⚙️ Einstellungen kannst du sie wieder anmachen.';
}
// Bewegung auf Wunsch aus dem Chat: startet direkt nach der Antwort (statt dabei zu erklären)
let rbChatMove = null;
let chatThen = null;   // was nach der Antwort passiert, z. B. das Kinofenster öffnen
function chatMove(name) { if (rotorOn() && !rotorStill()) rbChatMove = name; }
function chatRunMove() {
  const name = rbChatMove;
  rbChatMove = null;
  if (!name) return;
  rbExplainUntil = 0;
  const now = performance.now();
  rbMotion.walk = rbMotion.action = null; rbMotion.queue = []; rbMotion.face = 0; rbMotion.quick = true;
  if (name === 'party') { rbMotion.chatShow = false; return rbTuneParty(); }
  if (name === 'moonwalk') { rbMotion.queue = [{to: .05}, {to: .95, moon: true}, {act: 'spin'}, {act: 'bow'}]; rbMotion.next = now + 300; }
  else robotAct(name, now + 200);
  rbMotion.chatShow = true;
}

// Die Antwort auf eine Frage. Reihenfolge: eigene Antworten, Smalltalk, Themen
function chatAnswer(question) {
  const clean = chatNorm(question), core = clean.replace(/^((hallo|hi|hey|rotor) )+/, '').replace(/(?<!mega|super|sms|ultra)( rotor| bitte)+$/, '') || clean;
  const words = core.split(' ');
  const own = ownAnswerFor(words);
  if (own) return own;
  // Kino: antworten und danach das Kinofenster öffnen
  if (typeof kinoAnswer === 'function') { const kino = kinoAnswer(core); if (kino) return kino; }
  // Karte: „Route nach …“, „Karte von …“; bei „Wo liegt …?“ erklärt Wikipedia und die Karte geht danach auf
  if (typeof mapAnswer === 'function') { const map = mapAnswer(question); if (map) return map; const where = mapWhere(question); if (where) return where; }
  // Nachrichten holt news.js (braucht das Netz, deshalb erst bei den weiteren Quellen)
  if (typeof newsAsked === 'function' && newsAsked(core)) return null;
  // „Erzähl was Interessantes“, „Was ist …?“: das beantwortet Wikipedia (wenn eingeschaltet)
  if (typeof rotorWikiOn === 'function' && rotorWikiOn() && (CHAT_FACT.test(core) || wikiQuery(question) && !CHAT_SMALLTALK.some(([p]) => p.test(core)))) return null;
  // Mit Gehirn (KI-Modus „Gehirn“ oder Windows-Rotor) plaudert die KI selbst; Befehle (Tanzen, Witz, Uhrzeit …) bleiben bei Rotor
  const brainy = typeof kiBrain === 'function' && kiBrain();
  if (!brainy) for (const [pattern, answers] of CHAT_SMALLTALK) if (pattern.test(core)) return pick(answers)();
  let best = null, score = 0;
  for (const [patterns, answer] of CHAT_TOPICS) {
    const s = chatScore(patterns, words);
    if (s > score) { score = s; best = answer; }
  }
  if (best) return best();
  // allgemein „erzähl was“: irgendein Spruch (erst nach den Sorten, damit „Erzähl einen Witz“ ein Witz bleibt)
  if (!brainy && chatScore(['erzaehl', 'sag was', 'sag etwas', 'langweil'], words)) return chatSaying(null);
  return null;
}

/* ---------- Chatfenster ---------- */
const CHAT_CHIPS = ['Erzähl einen Witz', 'Wusstest du?', 'Was ist ein Quasar?', 'Eine Weisheit bitte', 'Cooler Spruch', 'Motivier mich', 'Spiel Musik', 'Tanz mal', 'Moonwalk', 'Werde Mega-Rotor', 'Super-Rotor', 'Wie spät ist es?', 'Was gibt es Neues?', 'Sportnachrichten', 'Was läuft im Kino?', 'Kinoprogramm', 'Karte von Stuttgart', 'Route nach München', 'Übersetze ins Englische: Guten Morgen', 'Korrigiere: Ich hab heute keine zeit', 'Wer bist du?', 'Hilfe'];
const CHAT_GREETING = 'Hallo! Ich bin Rotor. Frag mich etwas, oder tipp unten auf eine Idee.';
const chatKeep = () => rotorSettings().keepChat;
// gespeicherter Verlauf: höchstens die letzten 200 Nachrichten
function chatSave() {
  if (!chatKeep()) return;
  const items = [...$('chatLog').children].filter(el => !el.classList.contains('wait')).map(el => ({who: el.classList.contains('me') ? 'me' : 'bot', text: el.dataset.text ?? el.textContent})).slice(-200);
  store.set('chatLog', items);
}
function chatAdd(who, text, save = true, rate = null) {
  const line = document.createElement('div');
  line.className = 'chat-msg ' + who;
  line.textContent = text;
  line.dataset.text = text;
  if (rate && typeof learnRateButtons === 'function') learnRateButtons(line, rate);
  $('chatLog').appendChild(line);
  if (who === 'bot') explainFor(text);
  $('chatLog').scrollTop = who === 'me' ? $('chatLog').scrollHeight : Math.max(0, line.offsetTop - 44);
  if (save) chatSave();
}
async function chatAsk(question) {
  const text = question.trim().slice(0, 300);
  if (!text) return;
  chatAdd('me', text);
  let answer = null, fromNet = false, fromMemory = false;
  let wait = null;
  try {
    answer = typeof learnBefore === 'function' ? learnBefore(text) : null;
    if (answer) fromMemory = true;
    answer ||= chatAnswer(text);
    if (!answer && chatExtraSources.length) { wait = document.createElement('div'); wait.className = 'chat-msg bot wait'; wait.textContent = 'Ich schaue nach …'; $('chatLog').appendChild(wait); $('chatLog').scrollTop = $('chatLog').scrollHeight; }
    // später: KI, Wikipedia, Kino, News … (der Reihe nach, bis eine Quelle antwortet)
    for (const source of chatExtraSources) { if (answer) break; answer = await source(text).catch(() => null); fromNet = !!answer; }
  } catch (err) { console.error(err); answer = 'Ich komme gerade nicht ins Netz. Bist du online?'; }
  wait?.remove();
  answer ||= CHAT_UNKNOWN + CHAT_TEACH + (typeof kiReady === 'function' && !kiReady() ? '\nOder schalte in den Einstellungen die KI ein (Claude, ChatGPT, Grok oder Ollama).' : '');
  // Gespräche mit dem Gehirn nicht als feste Antwort merken (es soll jedes Mal selbst denken)
  if (typeof learnAfter === 'function') learnAfter(text, answer, fromNet && !(typeof kiBrain === 'function' && kiBrain() && /\n\n(🧠|🤖) /.test(answer)));
  chatAdd('bot', answer, true, {q: text, net: fromNet, memory: fromMemory});
  if (!$('chatWin').hidden && !rbChatMove) rbSpeak(chatSpeech(answer));
  chatRunMove();
  const then = chatThen; chatThen = null;
  if (then) setTimeout(then, 900);
}
function showChat(open) {
  $('chatWin').hidden = !open;
  if (!open) {
    rbExplainUntil = 0;
    rbHush();
    return;
  }
  rbGreeted = true;
  hideSay();
  $('helpWin').hidden = true;
  showSettings(false);
  if (typeof showKino === 'function') showKino(false);
  if (typeof showNews === 'function') showNews(false);
  if (typeof showMap === 'function') showMap(false);
  if (!$('chatLog').childElementCount) chatAdd('bot', CHAT_GREETING, false);
  drawChipArrows();
  if (matchMedia('(pointer: fine)').matches) $('chatInput').focus();
}
function chatRestore() {
  $('chatLog').replaceChildren();
  if (!chatKeep()) return;
  for (const item of store.get('chatLog', []) || []) chatAdd(item.who, item.text, false);
}
function chatClear() { store.set('chatLog', []); $('chatLog').replaceChildren(); chatAdd('bot', CHAT_GREETING, false); }

$('chatChips').innerHTML = CHAT_CHIPS.map(c => `<button type="button">${c}</button>`).join('');
$('chatChips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) chatAsk(b.textContent); });
// Pfeile: eine Fensterbreite weiter oder zurück; am Anfang und am Ende ist der jeweilige Pfeil blass
function drawChipArrows() {
  const box = $('chatChips');
  $('chipsPrev').disabled = box.scrollLeft < 2;
  $('chipsNext').disabled = box.scrollLeft + box.clientWidth > box.scrollWidth - 2;
}
function moveChips(direction) {
  const box = $('chatChips'), chips = [...box.children], at = x => x.offsetLeft - box.offsetLeft;
  const next = direction > 0
    ? chips.find(x => at(x) + x.offsetWidth > box.scrollLeft + box.clientWidth + 2 && at(x) > box.scrollLeft + 2)
    : chips.find(x => at(x) >= box.scrollLeft - box.clientWidth && at(x) < box.scrollLeft - 2);
  box.scrollTo({left: next ? at(next) : direction > 0 ? box.scrollWidth : 0, behavior: 'smooth'});
}
$('chipsPrev').onclick = () => moveChips(-1);
$('chipsNext').onclick = () => moveChips(1);
$('chatChips').addEventListener('scroll', drawChipArrows, {passive: true});
window.addEventListener('resize', drawChipArrows);
$('chatForm').addEventListener('submit', e => { e.preventDefault(); const q = $('chatInput').value; $('chatInput').value = ''; chatAsk(q); });
$('chatClose').onclick = () => showChat(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('chatWin').hidden) showChat(false); });
chatRestore();
