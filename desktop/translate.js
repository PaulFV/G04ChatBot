// Übersetzen für den Desktop-Rotor (im Hauptprozess, die Rotor-Seiten selbst gehen nicht ins Internet).
// Sprache erkennen: LanguageTool. Übersetzen: MyMemory (ohne Schlüssel, etwa 5000 Zeichen am Tag). Wie in der Web-App.
const LANG_NAMES = {de: 'Deutsch', en: 'Englisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', tr: 'Türkisch', pl: 'Polnisch', ro: 'Rumänisch', hu: 'Ungarisch', ru: 'Russisch', uk: 'Ukrainisch',
  nl: 'Niederländisch', pt: 'Portugiesisch', el: 'Griechisch', hr: 'Kroatisch', sr: 'Serbisch', cs: 'Tschechisch', sk: 'Slowakisch', sl: 'Slowenisch', bg: 'Bulgarisch', sq: 'Albanisch', bs: 'Bosnisch',
  sv: 'Schwedisch', da: 'Dänisch', no: 'Norwegisch', fi: 'Finnisch', ja: 'Japanisch', zh: 'Chinesisch', ko: 'Koreanisch', ar: 'Arabisch', fa: 'Persisch', he: 'Hebräisch', hi: 'Hindi', th: 'Thailändisch', vi: 'Vietnamesisch', la: 'Latein'};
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
  const out = d.responseData?.translatedText;
  if (!out || d.responseStatus >= 400 || /MYMEMORY WARNING|QUOTA/i.test(out)) throw new Error('Das Tageslimit des Übersetzers ist erreicht. Morgen geht es wieder.');
  const plain = out.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'");
  return {from, to, text, out: plain, names: [LANG_NAMES[from] || from, LANG_NAMES[to] || to], cut: text.length > MAX};
}
module.exports = {translate, LANG_NAMES};
