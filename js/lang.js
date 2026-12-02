/* G04ChatBot – Rechtschreibung prüfen und übersetzen, im Chat:
   „Korrigiere: …“, „Rechtschreibung: …“, „Übersetze ins Englische: …“, „Was heißt Danke auf Spanisch?“, „… auf Türkisch“.
   Ohne Schlüssel: LanguageTool (Rechtschreibung) und MyMemory (Übersetzung). Ist die KI eingeschaltet, übersetzt und korrigiert sie (besser). */
const langOn = () => rotorSettings().lang !== false;
const LANGS = {englisch: 'en', englische: 'en', english: 'en', franzoesisch: 'fr', franzoesische: 'fr', spanisch: 'es', spanische: 'es', italienisch: 'it', italienische: 'it', tuerkisch: 'tr', tuerkische: 'tr',
  polnisch: 'pl', polnische: 'pl', rumaenisch: 'ro', rumaenische: 'ro', ungarisch: 'hu', ungarische: 'hu', russisch: 'ru', russische: 'ru', ukrainisch: 'uk', ukrainische: 'uk', niederlaendisch: 'nl', niederlaendische: 'nl', hollaendisch: 'nl',
  portugiesisch: 'pt', portugiesische: 'pt', griechisch: 'el', griechische: 'el', kroatisch: 'hr', kroatische: 'hr', serbisch: 'sr', serbische: 'sr', tschechisch: 'cs', tschechische: 'cs', japanisch: 'ja', japanische: 'ja',
  chinesisch: 'zh', chinesische: 'zh', arabisch: 'ar', arabische: 'ar', schwedisch: 'sv', schwedische: 'sv', daenisch: 'da', daenische: 'da', norwegisch: 'no', norwegische: 'no', finnisch: 'fi', finnische: 'fi',
  deutsch: 'de', deutsche: 'de', albanisch: 'sq', bulgarisch: 'bg', slowakisch: 'sk', slowenisch: 'sl', bosnisch: 'bs', vietnamesisch: 'vi', thailaendisch: 'th', koreanisch: 'ko', hindi: 'hi', persisch: 'fa', hebraeisch: 'he', latein: 'la'};
const LANG_NAMES = {en: 'Englisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', tr: 'Türkisch', pl: 'Polnisch', ro: 'Rumänisch', hu: 'Ungarisch', ru: 'Russisch', uk: 'Ukrainisch', nl: 'Niederländisch', pt: 'Portugiesisch',
  el: 'Griechisch', hr: 'Kroatisch', sr: 'Serbisch', cs: 'Tschechisch', ja: 'Japanisch', zh: 'Chinesisch', ar: 'Arabisch', sv: 'Schwedisch', da: 'Dänisch', no: 'Norwegisch', fi: 'Finnisch', de: 'Deutsch', sq: 'Albanisch',
  bg: 'Bulgarisch', sk: 'Slowakisch', sl: 'Slowenisch', bs: 'Bosnisch', vi: 'Vietnamesisch', th: 'Thailändisch', ko: 'Koreanisch', hi: 'Hindi', fa: 'Persisch', he: 'Hebräisch', la: 'Latein'};
const langCode = word => LANGS[chatNorm(word || '').replace(/^(ins|in|auf|nach) /, '').replace(/ ?(sprache)$/, '')];
const LANG_WORD = '([a-zA-ZäöüÄÖÜß]+?)(?:e|en)?';
// Frage zerlegen → {mode: 'fix'|'tr', text, to}
function langParse(q) {
  let m;
  if ((m = q.match(/^\s*(?:bitte\s+)?(?:korrigier(?:e|en)?|verbesser(?:e|n)?|rechtschreibung(?:\s+pruefen|\s+prüfen)?|pr(?:ü|ue)f(?:e|en)?(?:\s+die\s+rechtschreibung)?|ist das richtig geschrieben|schreibt man das so)\s*(?:bitte)?\s*[:?,]?\s*["„“]?(.{2,}?)["“”]?\s*$/i))) return {mode: 'fix', text: m[1]};
  if ((m = q.match(/^\s*(?:bitte\s+)?(?:übersetz|uebersetz)(?:e|en)?\s+(?:mir\s+)?(?:das\s+)?(?:ins|in|auf|nach)\s+(\S+?)(?:\s+sprache)?\s*[:,]\s*(.{1,})$/i)) && langCode(m[1])) return {mode: 'tr', to: langCode(m[1]), text: m[2]};
  if ((m = q.match(/^\s*(?:bitte\s+)?(?:übersetz|uebersetz)(?:e|en)?\s+(?:mir\s+)?["„“]?(.{1,}?)["“”]?\s+(?:ins|in|auf|nach)\s+(\S+?)\s*[.!?]?\s*$/i)) && langCode(m[2])) return {mode: 'tr', to: langCode(m[2]), text: m[1]};
  if ((m = q.match(/^\s*(?:was|wie)\s+(?:heisst|heißt|sagt man|sage ich|bedeutet)\s+["„“]?(.{1,}?)["“”]?\s+(?:auf|in|im)\s+(\S+?)\s*\??\s*$/i)) && langCode(m[2])) return {mode: 'tr', to: langCode(m[2]), text: m[1]};
  if ((m = q.match(/^\s*(?:übersetz|uebersetz)(?:e|en)?\s*[:,]?\s*(.{1,})$/i))) return {mode: 'tr', to: null, text: m[1]};   // ohne Sprache: ins Deutsche bzw. Englische
  return null;
}
async function ltCheck(text, language = 'auto') {
  const body = new URLSearchParams({text, language, ...(language === 'auto' ? {preferredVariants: 'de-DE'} : {})});
  const r = await fetch('https://api.languagetool.org/v2/check', {method: 'POST', body, referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(12000)});
  if (r.status === 429) throw new Error('zu viele Anfragen, kurz warten');
  if (!r.ok) throw new Error('LanguageTool antwortet nicht (' + r.status + ')');
  return r.json();
}
// Fehler einsetzen (erster Vorschlag), von hinten nach vorn
const ltApply = (text, matches) => [...matches].filter(m => m.replacements?.length).sort((a, b) => b.offset - a.offset).reduce((t, m) => t.slice(0, m.offset) + m.replacements[0].value + t.slice(m.offset + m.length), text);
async function langFix(text) {
  if (typeof kiReady === 'function' && kiReady()) {
    const a = await kiAsk(`Korrigiere Rechtschreibung, Grammatik und Zeichensetzung in diesem Text. Antworte zuerst nur mit dem korrigierten Text, danach in einer kurzen Liste, was geändert wurde:\n\n${text}`).catch(() => null);
    if (a) return '✍️ Korrigiert:\n' + a;
  }
  const d = await ltCheck(text);
  const ms = d.matches || [];
  if (!ms.length) return `✅ Ich finde keinen Fehler in: „${text}“`;
  const fixed = ltApply(text, ms);
  const list = ms.slice(0, 8).map(m => `• „${text.substr(m.offset, m.length)}“ → ${m.replacements?.[0]?.value ? '„' + m.replacements[0].value + '“' : '?'} (${m.message.replace(/\s+/g, ' ').slice(0, 90)})`).join('\n');
  return `✍️ Korrigiert:\n${fixed}\n\n${ms.length === 1 ? 'Ein Fehler' : ms.length + ' Fehler'}:\n${list}\n\nPrüfung: LanguageTool`;
}
// MyMemory liefert manchmal kaputte Treffer aus seiner Übersetzungs-Sammlung (z. B. „Hello %0% %1% How are you on this %2%?“).
// Darum: unter allen Vorschlägen den ersten sauberen nehmen; die maschinelle Übersetzung (MT) ist meist die verlässlichste
const MM_BAD = /%\d+%|\{\d+\}|\[\d+\]|MYMEMORY WARNING|QUOTA|INVALID|PLEASE SELECT/i;
const mmPlain = t => String(t || '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").trim();
// gleich wie der Ausgangstext (nur Satzzeichen oder Groß/klein anders)? Dann ist es keine Übersetzung
const mmSame = (a, b) => { const n = t => String(t).toLowerCase().replace(/[^a-z0-9äöüßà-ÿ]+/g, ' ').trim(); return n(a) === n(b); };
function mmPick(d, text) {
  const all = [{t: d?.responseData?.translatedText, mt: false, q: (d?.responseData?.match || 0) * 100}, ...(d?.matches || []).map(m => ({t: m.translation, mt: m['created-by'] === 'MT!' || m.reference === 'Machine Translation.', q: (+m.quality || 0) + (m.match || 0) * 100}))];
  const ok = all.map(c => ({...c, t: mmPlain(c.t)})).filter(c => c.t && !MM_BAD.test(c.t) && !mmSame(c.t, text) && c.t.length < text.length * 4 + 40);
  const mt = ok.find(c => c.mt), best = ok[0];
  const pickOne = best && best.q >= 95 ? best : mt || best;
  if (pickOne) return pickOne.t;
  const rescue = mmPlain(d?.responseData?.translatedText).replace(/%\d+%|\{\d+\}/g, ' ').replace(/\s+/g, ' ').replace(/ ([?.!,;:])/g, '$1').trim();   // notfalls die Platzhalter weg
  return rescue && !/MYMEMORY WARNING|QUOTA/i.test(rescue) && !mmSame(rescue, text) ? rescue : '';
}
// Google Übersetzer (die freie Schnittstelle, die auch Browser-Erweiterungen nutzen): erkennt die Sprache selbst und übersetzt gut.
// Geht das nicht, übernimmt MyMemory
async function gtx(text, from, to) {
  const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text.slice(0, 1800))}`, {referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(10000)});
  if (!r.ok) throw new Error('Google ' + r.status);
  const d = await r.json();
  const out = (d?.[0] || []).map(x => x?.[0] || '').join('').trim();
  if (!out) throw new Error('Google leer');
  return {out, src: String(d?.[2] || from).slice(0, 2)};
}
async function langTranslate(text, to) {
  if (!(typeof kiReady === 'function' && kiReady())) {   // ohne KI: zuerst Google
    try {
      let g = await gtx(text, 'auto', to || 'en'), dst = to || 'en';
      if (!to && g.src === 'en') { g = await gtx(text, 'en', 'de'); dst = 'de'; }
      if (g.src !== dst && !mmSame(g.out, text)) return `🌍 ${LANG_NAMES[dst] || dst}:\n${g.out}`;
    } catch { /* weiter mit MyMemory */ }
  }
  let from = 'de';
  if (!to || to === 'de') {   // Sprache des Textes herausfinden
    const d = await ltCheck(text).catch(() => null);
    from = (d?.language?.detectedLanguage?.code || d?.language?.code || 'en').slice(0, 2);
    if (!to) to = from === 'de' ? 'en' : 'de';
    if (from === to) from = to === 'de' ? 'en' : 'de';
  }
  if (typeof kiReady === 'function' && kiReady()) {
    const a = await kiAsk(`Übersetze diesen Text ins ${LANG_NAMES[to] || to}e. Antworte nur mit der Übersetzung, ohne Erklärung:\n\n${text}`).catch(() => null);
    if (a) return `🌍 ${LANG_NAMES[to] || to}:\n${a}`;
  }
  const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 480))}&langpair=${from}|${to}`, {referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(12000)});
  if (!r.ok) throw new Error('der Übersetzer antwortet nicht (' + r.status + ')');
  const d = await r.json();
  if (/MYMEMORY WARNING|QUOTA/i.test(d.responseData?.translatedText || '') || d.responseStatus == 429) throw new Error('das Tageslimit des Übersetzers ist erreicht');
  const plain = mmPick(d, text);
  if (!plain || d.responseStatus >= 400) throw new Error(d.responseDetails || 'ich habe keine gute Übersetzung gefunden');
  return `🌍 ${LANG_NAMES[from] || from} → ${LANG_NAMES[to] || to}:\n${plain}${text.length > 480 ? '\n\n(Nur die ersten 480 Zeichen. Für lange Texte die KI einschalten.)' : ''}\n\nÜbersetzung: MyMemory`;
}
chatExtraSources.unshift(async question => {
  if (!langOn()) return null;
  const p = langParse(question);
  if (!p || !p.text.trim()) return null;
  try { return p.mode === 'fix' ? await langFix(p.text.trim()) : await langTranslate(p.text.trim(), p.to); }
  catch (err) { return `Das ging gerade nicht: ${err.message}.`; }
});
// Einstellungen
function drawLang() { $('setLang').innerHTML = switchBtn('lang', langOn(), '🌍 Rechtschreibung und Übersetzen', 'Im Chat: „Korrigiere: …“, „Übersetze ins Englische: …“, „Was heißt … auf Spanisch?“'); }
drawLang();
$('settingsBtn')?.addEventListener('click', () => setTimeout(drawLang, 50));
$('settingsWin').addEventListener('click', e => { if (e.target.closest('.switch[data-key="lang"]')) setTimeout(drawLang, 0); });
