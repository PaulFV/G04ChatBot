/* G04ChatBot – Rotors Wissen aus der deutschen Wikipedia (übernommen aus G04TradingBot, dazu „Was ist …?“ im Chat).
   Echte Sätze, jedes Mal frisch von Wikipedia geholt; findet sich nichts, sagt er nichts, statt etwas zu erfinden.
   Dafür ruft der Browser Wikipedia auf (in den Einstellungen abschaltbar). Texte: Wikipedia, CC BY-SA 4.0. */
const rotorFactsOn = () => rotorOn() && rotorSettings().facts;      // ab und zu von selbst eine Info
const rotorWikiOn = () => rotorSettings().wiki;                      // im Chat Fragen bei Wikipedia nachschlagen
setTimeout(() => { if (rotorFactsOn() && !document.hidden) loadWikiDaily().catch(() => {}); }, 6000);

const RB_WIKI = [
  ['Mond', 'mittleren Abstand von nur rund', 'mond'], ['Sonne', 'der Erde am nächsten ist und das Zentrum', 'sonne'],
  ['Mars (Planet)', 'rotiert in 24 Stunden', 'mars'], ['Mars (Planet)', 'Die Temperaturen erreichen in Äquatornähe', 'mars'],
  ['Jupiter (Planet)', 'der größte Planet des Sonnensystems', 'jupiter'], ['Saturn (Planet)', 'geringste mittlere Dichte', 'saturn'],
  ['Merkur (Planet)', 'kleinste Planet im Sonnensystem', 'merkur'], ['Neptun (Planet)', '4,5 Milliarden Kilometer', 'neptun'],
  ['Internationale Raumstation', 'kreist in rund 400 km', 'raumstation|iss'],
  ['Große Anakonda', 'zählt zu den größten Riesenschlangen', 'anakonda|anaconda'], ['Netzpython', 'längsten bisher seriös vermessenen', 'netzpython|python schlange|laengste schlange'],
  ['Blauwal', 'bis zu 33 Metern', 'blauwal'], ['Gepard', 'schnellsten Landtiere der Welt', 'gepard'], ['Giraffen', 'höchsten landlebenden Tiere', 'giraffe|giraffen'],
  ['Afrikanischer Elefant', 'größte lebende Landsäugetier', 'elefant|elefanten'], ['Kolibris', '40 bis 50 Flügelschlägen', 'kolibri|kolibris'],
  ['Wanderfalke', 'Spitzengeschwindigkeiten von über 300', 'wanderfalke|falke'], ['Grönlandhai', 'das höchste Alter erreichen', 'groenlandhai|hai'],
  ['Axolotl', 'Teile des Gehirns und Herzens', 'axolotl'], ['Faultiere', '20 Stunden am Tag inaktiv', 'faultier|faultiere'], ['Kraken', 'mehrteiliges Herz', 'krake|kraken'],
  ['Mount Everest', 'der höchste Berg der Erde', 'everest|hoechste berg'], ['Marianengraben', 'tiefstgelegener Meeresgrund', 'marianengraben|tiefste meer'],
  ['Amazonas', '17 Prozent der weltweiten', 'amazonas'], ['Sahara', 'größte Trockenwüste', 'sahara|wueste'], ['Antarktika', 'etwa 14 Millionen Quadratkilometern', 'antarktis|antarktika'],
  ['Baikalsee', 'der tiefste See der Erde', 'baikalsee|tiefste see'], ['Russland', 'der größte Staat der Welt', 'groesste land|groesste staat'],
  ['Chinesische Mauer', 'über 20.000 Kilometern', 'chinesische mauer'], ['Burj Khalifa', 'Endhöhe von 828', 'burj|hoechste gebaeude'],
  ['Golden Gate Bridge', 'längste Hängebrücke der Welt', 'golden gate'], ['Kölner Dom', '157,22 Metern', 'koelner dom'],
  ['Internet', '1969 in den USA gegründete Arpanet', 'internet'],
  ['Delfine', 'Eine große Rolle für die Wahrnehmung spielt die Echoortung', 'delfin|delfine'], ['Ameisen', 'in Europa kommen etwa 600 Arten', 'ameise|ameisen'],
  ['Eisbär', 'größten an Land lebenden Raubtiere', 'eisbaer|eisbaeren'], ['Eisbär', 'bei ausgewachsenen Tieren schwarzen Haut', 'eisbaer|eisbaeren'], ['Koala', 'bis zu 20 Stunden am Tag', 'koala|koalas'],
  ['Schnabeltier', 'legt das Weibchen meist drei', 'schnabeltier'], ['Seepferdchen', 'werden die Männchen trächtig', 'seepferdchen'], ['Fledertiere', 'mehr als 1460 Arten', 'fledermaus|fledermaeuse'],
  ['Hauskatze', '55 Hz bis 79 kHz', 'katze|katzen'], ['Haushund', 'bis zu 300 Mal in der Minute', 'hund|hunde'], ['Eulen', 'bis zu 270', 'eule|eulen'], ['Waschbär', 'wichtigste Sinn ist der Tastsinn', 'waschbaer|waschbaeren'],
  ['Turritopsis dohrnii', 'potentiell biologisch unsterblich', 'qualle|quallen|unsterblich'], ['Schmetterlinge', 'etwa 700 Arten neu entdeckt', 'schmetterling|schmetterlinge'], ['Chamäleons', 'unabhängigen Bewegen der Augen', 'chamaeleon'],
  ['Pazifischer Ozean', 'größte und tiefste Ozean', 'pazifik|ozean'], ['Island', 'größte Vulkaninsel', 'island'], ['Erde', '4,54 Milliarden Jahren', 'alt ist die erde|alter der erde'],
  ['Atacama-Wüste', 'trockenste Wüste', 'atacama|trockenste'], ['Mauna Kea', '10.203 Metern', 'mauna kea'],
  ['Diamant', 'härteste natürliche Stoff', 'diamant'], ['Wasser', 'Der größte Teil der Erdoberfläche', 'wasser erde|erdoberflaeche'],
];
const WIKI_ABBR = /(?<![A-Za-zÄÖÜäöüß])(ca|bzw|z|B|d|h|u|a|v|Chr|n|Dr|St|Mio|Mrd|Jh|vgl|etwa|sog|engl|lat|griech|Nr|km|m|s|Mt|Prof|max|min|inkl|ggf|evtl|bspw|e|V|K|J|M|S|P|W|\d{1,2})\.$/;
function wikiSentences(text) {
  const out = [];
  for (const block of text.split('\n')) {
    if (!block.trim() || block.trim().startsWith('=')) continue;
    let buffer = '';
    for (const part of block.trim().split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„"])/)) {
      buffer = `${buffer} ${part}`.trim();
      if (!WIKI_ABBR.test(buffer)) { out.push(buffer); buffer = ''; }   // nach „z. B.“ geht der Satz weiter
    }
    if (buffer) out.push(buffer);
  }
  return out;
}
// nur Zeichenreste entfernen (Fußnoten, leere Klammern, Querverweise), am Inhalt wird nichts geändert
const wikiClean = s => s.replace(/­|​/g, '').replace(/\[[^\]]*\]/g, '').replace(/\s*\((genauer: )?siehe[^)]*\)/g, '').replace(/,\s*siehe auch[^.]*(?=\.$)/, '')
  .replace(/\s*\(Bild\)/g, '').replace(/\(\s*[;,]?\s*\)/g, '').replace(/\(\s*[;,]\s*/g, '(').replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
const wikiGet = url => fetch(url, {credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(10000)}).then(r => r.ok ? r.json() : Promise.reject(new Error('Wikipedia ' + r.status)));
const wikiName = title => title.replace(/ \(Planet\)$/, '');
async function wikiFact([title, anchor]) {
  const data = await wikiGet('https://de.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(title));
  const page = Object.values(data.query.pages)[0];
  const sentence = wikiSentences(page.extract || '').map(wikiClean).find(x => x.includes(anchor) && x.length >= 25 && x.length <= 340);
  return sentence ? `Wusstest du? Thema ${wikiName(title)}: ${sentence}` : null;
}
// Tagespaket: was die Wikipedia für heute neu bereitstellt. „Schon gewusst?“, der Artikel des Tages und Ereignisse mit heutigem Datum.
// Neu geladen beim Öffnen der Seite, danach stündlich und sobald ein neuer Tag beginnt
const WIKI_GRIM = /stirbt|gestorben|starb|ermord|erschoss|erschießt|getötet|tötet|tötung|Tote[nr]?(?![a-zäöüß])|Opfer|Anschlag|Attentat|Massaker|Krieg|Schlacht|Absturz|Unglück|Katastrophe|hinger|Selbstmord|Suizid|Todes|Zerstörung|zerstört|U-Boot|Wehrmacht|Bombe|bombard|Putsch|Gefecht|Invasion|Terror|Folter|Vergewalt|Leiche|KZ|Konzentrationslager|Straflager|Häftling|Genozid|Pogrom|Mord/i;
const WIKI_DAILY_MS = 3600000;
let wikiDaily = [], wikiDailyDay = '', wikiDailyAt = 0;
async function loadWikiDaily() {
  const now = new Date(), two = n => String(n).padStart(2, '0'), day = `${now.getFullYear()}/${two(now.getMonth() + 1)}/${two(now.getDate())}`;
  if (day === wikiDailyDay && Date.now() - wikiDailyAt < WIKI_DAILY_MS) return wikiDaily;
  const [featured, events] = await Promise.all([
    wikiGet('https://de.wikipedia.org/api/rest_v1/feed/featured/' + day).catch(() => null),
    wikiGet(`https://api.wikimedia.org/feed/v1/wikipedia/de/onthisday/events/${day.slice(5)}`).catch(() => null)]);
  if (!featured && !events) return day === wikiDailyDay ? wikiDaily : [];
  const items = [];
  const add = (kind, text, shown) => {
    if (text.length >= 30 && text.length <= 280 && !WIKI_GRIM.test(text) && !items.some(x => x.text === shown)) items.push({kind, text: shown, key: 'tag ' + text.slice(0, 80)});
  };
  (featured?.dyk || []).forEach(x => { const text = wikiClean(x.text || ''); add('neu', text, `Schon gewusst? ${text}`); });
  const article = featured?.tfa, title = article?.titles?.normalized || article?.normalizedtitle || '';
  if (article?.extract && !title.startsWith('Liste')) {
    const text = wikiSentences(article.extract).map(wikiClean)[0] || '';
    add('artikel', text, `Artikel des Tages: ${text}`);
  }
  (events?.events || []).forEach(e => {
    const text = wikiClean(e.text || '');
    if (e.year > 0 && e.year < now.getFullYear()) add('heute', text, `Heute vor ${now.getFullYear() - e.year} Jahren, ${e.year}: ${text}`);
  });
  wikiDaily = items; wikiDailyDay = day; wikiDailyAt = Date.now();
  return items;
}
// Eine neue Info: zuerst das, was heute neu ist, dazwischen die Themenliste. Schon Gesagtes merkt er sich und wiederholt es nicht.
// wanted = nach diesem Thema wurde gefragt; asked = im Chat verlangt (dann darf ein Thema auch noch einmal kommen)
const FACT_MEMORY = 800;
async function nextFact(wanted = null, asked = false) {
  const list = store.get('factsSaid', []) || [], said = new Set(list);
  const remember = key => store.set('factsSaid', [...list.filter(x => x !== key), key].slice(-FACT_MEMORY));
  if (wanted) { const text = await wikiFact(wanted); if (text) remember(wanted[1]); return text; }
  const daily = (await loadWikiDaily().catch(() => [])).filter(x => !said.has(x.key));
  let topics = RB_WIKI.filter(x => !said.has(x[1]));
  if (!topics.length && asked) topics = RB_WIKI;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  if (daily.length && (!topics.length || Math.random() < .75)) {
    // „Schon gewusst?“ und der Artikel des Tages zuerst, dann die Ereignisse
    const fresh = daily.filter(x => x.kind !== 'heute'), item = pick(fresh.length && Math.random() < .7 ? fresh : daily);
    remember(item.key);
    return item.text;
  }
  for (let tries = 0; tries < 3 && topics.length; tries++) {
    const topic = pick(topics);
    topics = topics.filter(x => x !== topic);
    const text = await wikiFact(topic);
    if (text) { remember(topic[1]); return text; }
  }
  return null;   // gerade nichts Neues: dann sagt er dazu nichts
}
// Von selbst etwa alle 5 bis 8 Minuten. Er holt die Info kurz vorher und sagt sie in einer ruhigen Minute
const FACT_FIRST_MS = 90000, FACT_EVERY_MS = 300000, FACT_SPREAD_MS = 180000;
let factReady = null, factLoading = false, factAt = Date.now() + FACT_FIRST_MS;
function prepareFact() {
  if (factReady || factLoading || !rotorFactsOn() || !rotorOn() || !rotorInfosOn() || Date.now() < factAt - 30000) return;
  factLoading = true;
  nextFact().then(text => { factReady = text; if (!text) factAt = Date.now() + FACT_EVERY_MS; })
    .catch(() => { factAt = Date.now() + FACT_EVERY_MS; })   // Wikipedia nicht erreichbar: später noch einmal
    .finally(() => { factLoading = false; });
}
function sayFact() {
  const text = factReady;
  factReady = null;
  factAt = Date.now() + FACT_EVERY_MS + Math.random() * FACT_SPREAD_MS;
  rbMotion.face = 0;
  sayLong(text);
}
// lange Sätze bleiben länger stehen
function sayLong(text) {
  const before = lastSaid;
  say(text);
  if (lastSaid === before || rotorVoiceOn()) return;
  sayLasts = Math.min(24000, 4000 + text.length * 65);
  clearTimeout(sayTimer);
  sayTimer = setTimeout(expireSay, sayLasts);
}
// Frage im Chat nach einem Thema aus der Liste („Wie weit ist der Mond?“)
const factTopic = clean => { const list = RB_WIKI.filter(x => new RegExp(`(^| )(${x[2]})( |$|s |en )`).test(clean)); return list.length ? list[Math.floor(Math.random() * list.length)] : null; };
const CHAT_FACT = /^((erzaehl|erzaehle|sag|nenn|nenne)( mir)?( mal| bitte)?( noch)? ?(was|etwas|einen fakt|eine info|eine tatsache|was interessantes|was neues)?( interessantes| spannendes)?|wusstest du( schon)?( was| etwas)?|(gib mir |noch )?(einen |ein |eine )?(fakt|fakten|info|infos|wissen)|was geschah heute|weisst du was( interessantes| spannendes)?|noch (eins|einen|eine|was))$/;

/* „Was ist …?“, „Wer war …?“, „Erklär mir …“: Wikipedia sucht den passenden Artikel, Rotor nennt dessen Anfang und die Quelle */
const WIKI_ASK = /^(?:(?:und |hey |hallo |rotor,? )*)(?:was (?:ist|sind|war|waren|bedeutet|bedeuten|heißt|heisst|macht|machen)|wer (?:ist|war|sind|waren)|was weißt du (?:über|von)|was weisst du (?:über|ueber|von)|erklär(?:e)?(?: mir)?(?: mal| bitte)?(?: was)?|definiere|wikipedia|wiki|such(?:e)?(?: mal)?(?: bei wikipedia)?(?: nach)?|was versteht man unter|wo (?:ist|liegt|liegen|sind)|wie (?:groß|hoch|alt|lang|tief|schwer|weit) (?:ist|sind|war|waren))\s+(.+)$/i;
const WIKI_ARTICLE = /^(?:eigentlich |denn |genau |so )*(?:ein|eine|einen|einem|der|die|das|den|dem)\s+/i;
function wikiQuery(question) {
  const raw = question.trim().replace(/[?!.\s]+$/, '').replace(/\s+/g, ' ');
  const m = raw.match(WIKI_ASK);
  if (!m) return null;
  const topic = m[1].replace(WIKI_ARTICLE, '').replace(/\s+(eigentlich|denn|genau|so|bitte|mal)$/i, '').trim();
  return topic.length >= 2 && topic.length <= 80 ? topic : null;
}
async function wikiLookup(topic) {
  const found = await wikiGet('https://de.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&srprop=&format=json&origin=*&srsearch=' + encodeURIComponent(topic));
  const title = found?.query?.search?.[0]?.title;
  if (!title) return null;
  const page = await wikiGet('https://de.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')));
  const sentences = wikiSentences(page.extract || '').map(wikiClean).filter(Boolean);
  if (!sentences.length) return null;
  let text = sentences[0];
  if (sentences[1] && (text + ' ' + sentences[1]).length <= 420) text += ' ' + sentences[1];
  const more = page.type === 'disambiguation' ? `\n\n„${title}“ hat mehrere Bedeutungen. Frag genauer, z. B. „Was ist ${title} (…)?“` : '';
  return `${text}${more}\n\nQuelle: Wikipedia, „${title}“`;
}
/* Sachfragen mit Zahl („Entfernung Erde Sonne“, „Wie hoch ist …“): den Satz suchen, der die Dinge aus der Frage UND eine Zahl enthält.
   Findet sich kein passender Satz, kommt keine Antwort (lieber „weiß ich nicht“ als etwas Falsches). */
const WIKI_QTY = [
  [/(entfernung|entfernt|abstand|wie weit|distanz)/, ['entfernung', 'entfernt', 'abstand', 'distanz', 'kilometer', 'km', 'astronomische einheit', 'lichtjahr']],
  [/(wie (gross|breit)|durchmesser|groesse|flaeche)/, ['durchmesser', 'groß', 'größe', 'fläche', 'radius', 'quadratkilometer', 'km²', 'kilometer', 'meter']],
  [/(wie hoch|hoehe)/, ['höhe', 'hoch', 'meter', 'm ü']],
  [/(wie tief|tiefe)/, ['tiefe', 'tief', 'meter']],
  [/(wie lang|laenge)/, ['länge', 'lang', 'kilometer', 'meter']],
  [/(wie alt|alter|wann (wurde|ist|war|entstand|gegruendet|geboren))/, ['alter', 'alt', 'jahre', 'gegründet', 'geboren', 'entstand', 'erbaut', 'jahr']],
  [/(wie schnell|geschwindigkeit)/, ['geschwindigkeit', 'schnell', 'km/h', 'stundenkilometer', 'm/s', 'kilometer pro']],
  [/(wie schwer|gewicht|masse)/, ['masse', 'gewicht', 'schwer', 'kilogramm', 'tonnen', 'kg']],
  [/(wie viele|wieviele|anzahl|einwohner)/, ['einwohner', 'anzahl', 'etwa', 'rund', 'millionen']],
  [/(wie (heiss|warm|kalt)|temperatur)/, ['temperatur', 'grad', '°c', 'kelvin']],
];
const WIKI_QWORDS = new Set(['entfernung', 'entfernt', 'abstand', 'distanz', 'weit', 'gross', 'breit', 'durchmesser', 'groesse', 'flaeche', 'hoch', 'hoehe', 'tief', 'tiefe', 'lang', 'laenge', 'alt', 'alter', 'schnell', 'geschwindigkeit', 'schwer', 'gewicht', 'masse', 'viele', 'wieviele', 'anzahl', 'einwohner', 'heiss', 'warm', 'kalt', 'temperatur', 'zwischen', 'gegruendet', 'geboren', 'entstand', 'wurde']);
const wikiStem = w => w.slice(0, Math.max(4, w.length - 2));
async function wikiSmart(question) {
  const core = chatNorm(question), cue = WIKI_QTY.find(([re]) => re.test(core));
  if (!cue) return null;
  const things = core.split(' ').filter(w => w.length >= 3 && !WIKI_STOP.has(w) && !WIKI_QWORDS.has(w));
  if (!things.length || things.length > 5) return null;
  const rawThings = question.replace(/[?!.,;:„“"]/g, ' ').split(/\s+/).filter(w => things.includes(chatNorm(w)));
  const search = q => wikiGet('https://de.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&srprop=&format=json&origin=*&srsearch=' + encodeURIComponent(q)).then(d => (d?.query?.search || []).map(x => x.title)).catch(() => []);
  const lists = await Promise.all([search(rawThings.join(' ') + ' ' + cue[1][0]), ...rawThings.slice(0, 3).map(t => search(t))]);
  const titles = [...new Set([...lists[0], ...lists.slice(1).map(l => l[0]).filter(Boolean)])].slice(0, 5);
  const pages = await Promise.all(titles.map(t => wikiGet('https://de.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(t))
    .then(d => ({title: t, text: Object.values(d.query.pages)[0]?.extract || ''})).catch(() => null)));
  let best = null, score = 0;
  for (const page of pages.filter(Boolean)) {
    const inTitle = chatNorm(page.title);
    for (const raw of wikiSentences(page.text)) {
      const sen = wikiClean(raw);
      if (sen.length < 30 || sen.length > 360 || !/\d/.test(sen)) continue;
      const low = sen.toLowerCase(), norm = chatNorm(sen);
      const hits = things.filter(t => norm.includes(wikiStem(t)) || inTitle.includes(wikiStem(t))).length;
      const inSentence = things.filter(t => norm.includes(wikiStem(t))).length;
      const cues = cue[1].filter(c => low.includes(c)).length;
      if (hits < things.length || !cues || (things.length >= 2 && inSentence < things.length - 1)) continue;
      const s = hits * 3 + inSentence * 2 + cues * 2 - sen.length / 200;
      if (s > score) { score = s; best = {sen, title: page.title}; }
    }
  }
  return best ? `${best.sen}\n\nQuelle: Wikipedia, „${best.title}“` : null;
}
// Andockstelle im Chat: Fakten, Listen-Themen und „Was ist …?“
chatExtraSources.push(async question => {
  if (!rotorWikiOn()) return null;
  const clean = chatNorm(question);
  if (CHAT_FACT.test(clean)) {
    const fact = await nextFact(null, true).catch(() => null);
    if (fact) return fact;
    // ohne Netz: eine feste Tatsache aus facts.js
    if (typeof FACTS !== 'undefined' && FACTS.length) return 'Wusstest du? ' + FACTS[Math.floor(Math.random() * FACTS.length)][1];
    return 'Gerade habe ich keine neue Info. Versuch es gleich noch einmal.';
  }
  // Sachfrage mit Zahl: nur ein Satz, der wirklich passt
  if (WIKI_QTY.some(([re]) => re.test(clean))) {
    const smart = await wikiSmart(question).catch(() => null);
    if (smart) return smart;
    const listedQ = factTopic(clean);   // ausgesuchtes Thema nur, wenn der Satz zur Frage passt
    return listedQ && RB_WIKI.some(x => x === listedQ) && new RegExp(`(^| )(${listedQ[2]})( |$)`).test(clean) && clean.split(' ').filter(w => w.length > 3 && !WIKI_STOP.has(w) && !WIKI_QWORDS.has(w)).length <= 1 ? wikiFact(listedQ).catch(() => null) : null;
  }
  // erst die ausgesuchten Themen („Wie weit ist der Mond?“), dann die freie Suche
  const listed = factTopic(clean);
  const fact = listed ? await wikiFact(listed).catch(() => null) : null;
  if (fact) return fact;
  const topic = wikiQuery(question);
  return topic ? wikiLookup(topic) : null;
});

/* Weiß Rotor (und die KI) keine Antwort, schaut er bei Wikipedia nach – auch ohne „Was ist …?“.
   Nur wenn ein Suchwort der Frage im gefundenen Artikel-Titel vorkommt, sonst bleibt es bei „weiß ich nicht“. */
const WIKI_STOP = new Set(('ich du er sie es wir ihr mir mich dir dich uns euch was wer wie wo wann warum wieso weshalb welche welcher welches ' +
  'ist sind war waren wird werden wurde hat haben hatte kann kannst koennen konnte soll sollte muss gibt gib geben sagen sag erzaehl erzaehle ' +
  'der die das den dem des ein eine einen einem einer und oder aber auch noch schon mal bitte denn doch eigentlich genau so sehr viel ' +
  'weisst weiss kennst kenne ueber von zu zum zur mit fuer bei im in an auf aus nach vor seit bis nicht kein keine heute morgen gestern ' +
  'rotor hallo hey hi frage antwort erklaer erklaere erklaeren erklaert meinst glaubst findest magst wissen weisst').split(' '));
async function wikiFallback(question) {
  if (!rotorWikiOn()) return null;
  if (WIKI_QTY.some(([re]) => re.test(chatNorm(question)))) return null;   // Sachfragen mit Zahl hat wikiSmart schon versucht
  const words = chatNorm(question).split(' ').filter(w => w.length >= 3 && !WIKI_STOP.has(w));
  if (!words.length || words.length > 8) return null;
  const raw = question.replace(/[?!.,;:„“"]/g, ' ').split(/\s+/).filter(w => words.includes(chatNorm(w))).join(' ');
  try {
    const found = await wikiGet('https://de.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&srprop=&format=json&origin=*&srsearch=' + encodeURIComponent(raw || words.join(' ')));
    const title = found?.query?.search?.[0]?.title;
    if (!title) return null;
    const titleWords = chatNorm(title).split(' ');
    if (!words.some(w => titleWords.some(t => t.length >= 3 && (t.startsWith(w.slice(0, 5)) || w.startsWith(t.slice(0, 5)))))) return null;
    // alle Suchwörter müssen im Artikel-Titel oder -Anfang vorkommen, sonst lieber nichts sagen
    const answer = await wikiLookup(title);
    if (!answer) return null;
    const text = chatNorm(answer);
    if (!words.every(w => text.includes(wikiStem(w)))) return null;
    return 'Das weiß ich selbst nicht genau, aber bei Wikipedia steht:\n\n' + answer;
  } catch { return null; }
}
