// Übersetzen für den Desktop-Rotor (im Hauptprozess, die Rotor-Seiten selbst gehen nicht ins Internet).
// Sprache erkennen: LanguageTool. Übersetzen: MyMemory (ohne Schlüssel, etwa 5000 Zeichen am Tag). Wie in der Web-App.
const LANG_NAMES = {de: 'Deutsch', en: 'Englisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', tr: 'Türkisch', pl: 'Polnisch', ro: 'Rumänisch', hu: 'Ungarisch', ru: 'Russisch', uk: 'Ukrainisch',
  nl: 'Niederländisch', pt: 'Portugiesisch', el: 'Griechisch', hr: 'Kroatisch', sr: 'Serbisch', cs: 'Tschechisch', sk: 'Slowakisch', sl: 'Slowenisch', bg: 'Bulgarisch', sq: 'Albanisch', bs: 'Bosnisch',
  sv: 'Schwedisch', da: 'Dänisch', no: 'Norwegisch', fi: 'Finnisch', ja: 'Japanisch', zh: 'Chinesisch', ko: 'Koreanisch', ar: 'Arabisch', fa: 'Persisch', he: 'Hebräisch', hi: 'Hindi', th: 'Thailändisch', vi: 'Vietnamesisch', la: 'Latein'};
// MyMemory liefert manchmal kaputte Treffer aus seiner Übersetzungs-Sammlung (z. B. „Hello %0% %1% How are you on this %2%?“).
// Darum: unter allen Vorschlägen den ersten sauberen nehmen; die maschinelle Übersetzung (MT) ist meist die verlässlichste
const MM_BAD = /%\d+%|\{\d+\}|\[\d+\]|MYMEMORY WARNING|QUOTA|INVALID|PLEASE SELECT/i;
const mmPlain = t => String(t || '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").trim();
function mmPick(d, text) {
  const all = [{t: d?.responseData?.translatedText, mt: false, q: (d?.responseData?.match || 0) * 100}, ...(d?.matches || []).map(m => ({t: m.translation, mt: m['created-by'] === 'MT!' || m.reference === 'Machine Translation.', q: (+m.quality || 0) + (m.match || 0) * 100}))];
  const ok = all.map(c => ({...c, t: mmPlain(c.t)})).filter(c => c.t && !MM_BAD.test(c.t) && c.t.length < text.length * 4 + 40);
  const mt = ok.find(c => c.mt), best = ok[0];
  const pickOne = best && best.q >= 95 ? best : mt || best;
  if (pickOne) return pickOne.t;
  const rescue = mmPlain(d?.responseData?.translatedText).replace(/%\d+%|\{\d+\}/g, ' ').replace(/\s+/g, ' ').replace(/ ([?.!,;:])/g, '$1').trim();   // notfalls die Platzhalter weg
  return rescue && !/MYMEMORY WARNING|QUOTA/i.test(rescue) ? rescue : '';
}
const MAX = 480;
// Über Electron/Chromium ins Netz (wie ein Browser: Windows-Proxy und Windows-Zertifikate, z. B. von Virenscannern).
// Das eingebaute Node-fetch kannte die nicht und meldete unter Windows „fetch failed“
function web(url, opt = {}) {
  let net = null;
  try { net = require('electron').net; } catch { /* außerhalb von Electron (Test) */ }
  const go = f => f(url, {...opt, signal: AbortSignal.timeout(opt.ms || 12000)});
  return net?.fetch ? go(net.fetch.bind(net)).catch(() => go(fetch)) : go(fetch);
}
async function detect(text) {
  try {
    const body = new URLSearchParams({text: text.slice(0, 1000), language: 'auto', preferredVariants: 'de-DE'});
    const r = await web('https://api.languagetool.org/v2/check', {method: 'POST', body: body.toString(), headers: {'Content-Type': 'application/x-www-form-urlencoded'}, ms: 10000});
    const d = await r.json();
    return (d?.language?.detectedLanguage?.code || d?.language?.code || '').slice(0, 2);
  } catch { return ''; }
}
// from: 'auto' oder Kürzel; to: Kürzel oder 'auto' (Deutsch ↔ Englisch)
async function translate(text, from = 'auto', to = 'auto') {
  text = String(text || '').trim();
  if (!text) throw new Error('Kein Text zum Übersetzen.');
  if (from === 'auto') from = (await detect(text)) || (/[äöüß]|\b(der|die|das|und|ist|nicht|ich|ein|eine|mit|für)\b/i.test(text) ? 'de' : 'en');
  if (to === 'auto') to = from === 'de' ? 'en' : 'de';
  if (from === to) return {from, to, text, out: text, names: [LANG_NAMES[from] || from, LANG_NAMES[to] || to], cut: false};
  let r;
  try { r = await web(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, MAX))}&langpair=${from}|${to}`); }
  catch (err) { throw new Error('Ich komme nicht zum Übersetzer durch. Ist der PC online? (' + (err?.cause?.code || err?.message || 'Netzfehler') + ')'); }
  if (!r.ok) throw new Error('Der Übersetzer antwortet nicht (' + r.status + ').');
  const d = await r.json();
  if (/MYMEMORY WARNING|QUOTA/i.test(d.responseData?.translatedText || '') || d.responseStatus == 429) throw new Error('Das Tageslimit des Übersetzers ist erreicht. Morgen geht es wieder.');
  const plain = mmPick(d, text);
  if (!plain || d.responseStatus >= 400) throw new Error('Der Übersetzer hat keine gute Übersetzung gefunden.');
  return {from, to, text, out: plain, names: [LANG_NAMES[from] || from, LANG_NAMES[to] || to], cut: text.length > MAX};
}
module.exports = {translate, LANG_NAMES};
