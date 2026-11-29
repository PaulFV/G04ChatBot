/* G04ChatBot – Rotor lernt (alles nur in diesem Browser, in den Einstellungen ansehen, löschen, abschalten):
   • Antworten aus Wikipedia und KI merken und beim nächsten Mal sofort wissen (ohne Netz)
   • „Merk dir: …“, „Das ist falsch, richtig ist …“, „Vergiss …“, „Was hast du gelernt?“
   • 👍/👎 bei Antworten: 👍 merkt sich die Antwort, 👎 vergisst sie (Sprüche kommen dann nicht mehr)
   • Vorlieben: welche Themen du oft fragst; passende Ideen rücken im Chat nach vorn */
const learnOn = () => rotorOn() && rotorSettings().learn !== false;
const learned = () => store.get('learned', []) || [];        // [{q, a, src: 'wiki'|'du', at, n}]
const learnFacts = () => store.get('learnFacts', []) || [];  // [{t, at}]
const learnTopics = () => store.get('learnTopics', {}) || {};
const LEARN_STOP = new Set([...CHAT_STOP, 'mein', 'meine', 'meinen', 'meiner', 'dein', 'deine', 'ist', 'heisst', 'hab', 'habe', 'hat', 'kannst', 'kann', 'weisst', 'sag', 'sage', 'mir', 'uns', 'ueber', 'eigentlich', 'denn', 'nochmal', 'rotor']);
const learnWords = t => chatNorm(t).split(' ').filter(w => w.length > 1 && !LEARN_STOP.has(w));
// zeitabhängige Fragen (Kurse, Nachrichten, Uhrzeit …) werden nicht gemerkt
const LEARN_FRESH = /(kurs|steht|aktie|boerse|bitcoin|krypto|dax|nachricht|news|neues|heute|morgen|gestern|wetter|tabelle|ergebnis|spiel|event|los in|kino|uhr|spaet|datum|tag ist|route|karte|wo liegt|witz|spruch|weisheit|musik|tanz)/;
const learnSame = (a, b) => {
  const x = new Set(learnWords(a)), y = new Set(learnWords(b));
  if (!x.size || !y.size) return 0;
  let both = 0; x.forEach(w => { if (y.has(w)) both++; });
  return both / Math.max(x.size, y.size);
};
const learnFind = q => { let best = null, s = 0; learned().forEach((it, i) => { const v = learnSame(q, it.q); if (v > s) { s = v; best = i; } }); return s >= .75 ? best : null; };
// „mein Lieblingsverein ist …“ → „dein Lieblingsverein ist …“
const learnYou = t => t.replace(/\b(ich bin)\b/gi, 'du bist').replace(/\bich\b/gi, 'du').replace(/\bmein(e[nmrs]?)?\b/gi, (m, e) => 'dein' + (e || '')).replace(/\bmir\b/gi, 'dir').replace(/\bmich\b/gi, 'dich');
const learnDay = at => new Date(at).toLocaleDateString('de-DE', {day: 'numeric', month: 'numeric', year: 'numeric'});
let learnLastQ = '', learnLastA = '';
const LEARN_TOPIC = [['sport', /(sport|fussball|bundesliga|tabelle|spiel|tor|verein)/, 'Sportnachrichten'], ['aktien', /(aktie|dax|boerse|kurs)/, 'Wie steht der DAX?'], ['krypto', /(bitcoin|krypto|coin|ethereum)/, 'Bitcoin Kurs'],
  ['nachrichten', /(nachricht|news|neues)/, 'Was gibt es Neues?'], ['kino', /(kino|film)/, 'Was läuft im Kino?'], ['events', /(event|konzert|festival|messe|los in)/, 'Was ist los in München?'],
  ['wissen', /(was ist|wer ist|wer war|erklaer|wusstest)/, 'Wusstest du?'], ['spass', /(witz|spruch|lustig|lachen)/, 'Erzähl einen Witz'], ['musik', /(musik|tanz|party)/, 'Spiel Musik']];

// vor allen anderen Antworten: Befehle und Gemerktes
function learnBefore(question) {
  if (!learnOn()) return null;
  const core = chatNorm(question);
  let m;
  if ((m = question.match(/^\s*(?:rotor,?\s*)?merk(?:e)?(?:\s+(?:dir|euch)\b|\s*:)\s*(?:bitte)?\s*[:,]?\s*(?:dass\s+)?(.{3,})$/i))) {
    const t = m[1].trim().replace(/[.!]+$/, '');
    store.set('learnFacts', [...learnFacts().filter(f => chatNorm(f.t) !== chatNorm(t)), {t, at: Date.now()}].slice(-200));
    return `Gemerkt! ${learnYou(t).replace(/^./, c => c.toUpperCase())}. Frag mich später einfach danach.`;
  }
  if ((m = question.match(/^\s*(?:nein,?\s*)?(?:das (?:ist|war) )?(?:falsch|stimmt nicht|nicht richtig)[\s,.!:-]*(?:(?:richtig|korrekt) (?:ist|waere|wäre)|es ist|sondern)?\s*[:,]?\s*(.*)$/i)) && learnLastQ) {
    const fix = (m[1] || '').trim();
    const i = learnFind(learnLastQ), list = learned();
    if (i != null) list.splice(i, 1);
    if (fix.length > 1) { list.push({q: learnLastQ, a: fix, src: 'du', at: Date.now(), n: 0}); store.set('learned', list.slice(-300)); return `Danke, korrigiert! Auf „${learnLastQ}“ sage ich ab jetzt: ${fix}`; }
    store.set('learned', list);
    return `Okay, das vergesse ich. Sag mir gern, was richtig ist: „Falsch, richtig ist …“`;
  }
  if ((m = question.match(/^\s*vergiss\s+(?:bitte\s+)?(?:das\s+mit\s+|alles\s+(?:ueber|über)\s+)?(.{2,})$/i))) {
    const w = learnWords(m[1]);
    if (/^(alles|das alles)$/i.test(m[1].trim())) return 'Alles vergessen geht in den ⚙️ Einstellungen unter „🧠 Rotor lernt“.';
    const hit = t => w.length && w.every(x => chatNorm(t).includes(x));
    const before = learned().length + learnFacts().length;
    store.set('learned', learned().filter(it => !hit(it.q + ' ' + it.a)));
    store.set('learnFacts', learnFacts().filter(f => !hit(f.t)));
    const gone = before - learned().length - learnFacts().length;
    return gone ? `Erledigt, ${gone === 1 ? 'eine Sache' : gone + ' Sachen'} dazu vergessen.` : 'Dazu hatte ich mir nichts gemerkt.';
  }
  if (/^(was hast du (alles )?gelernt|was weisst du (alles )?ueber mich|was hast du dir gemerkt)$/.test(core)) {
    const f = learnFacts(), l = learned(), top = Object.entries(learnTopics()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    return `Ich habe mir ${l.length} Antworten und ${f.length} Sachen von dir gemerkt.` + (f.length ? `\n\nVon dir:\n${f.slice(-5).map(x => '• ' + learnYou(x.t)).join('\n')}` : '') + (top.length ? `\n\nDu fragst am liebsten nach: ${top.join(', ')}.` : '') + '\n\nAlles ansehen und löschen: ⚙️ Einstellungen → 🧠 Rotor lernt.';
  }
  // Sachen, die du mir gesagt hast: alle Wörter der Frage stecken im Gemerkten
  const qw = learnWords(question).filter(w => !/^(was|wer|wie|wo|wann|welche[rsmn]?|weisst)$/.test(w));
  if (qw.length && /\?|^(was|wer|wie|wo|wann|welch|weisst|kennst)/.test(core)) {
    const fact = [...learnFacts()].reverse().find(f => { const fw = chatNorm(f.t); return qw.every(w => fw.includes(w.slice(0, Math.max(4, w.length - 2)))); });
    if (fact) return `Du hast mir gesagt: ${learnYou(fact.t)}.`;
  }
  // früher gelernte Antwort (feste Fakten gehen vor)
  if (!LEARN_FRESH.test(core) && !(typeof factAnswer === 'function' && factAnswer(question))) {
    const i = learnFind(question);
    if (i != null) {
      const list = learned(), it = list[i];
      it.n = (it.n || 0) + 1; store.set('learned', list);
      return it.a + (it.src === 'du' ? '' : `\n\n💾 Das weiß ich noch vom ${learnDay(it.at)}.`);
    }
  }
  return null;
}
// nach der Antwort: Thema zählen, Antworten aus dem Netz merken
function learnAfter(question, answer, fromNet) {
  learnLastQ = question; learnLastA = answer;
  if (!learnOn()) return;
  const core = chatNorm(question);
  const t = LEARN_TOPIC.find(([, re]) => re.test(core));
  if (t) { const all = learnTopics(); all[t[0]] = (all[t[0]] || 0) + 1; store.set('learnTopics', all); learnChips(); }
  if (fromNet && answer.length > 40 && !LEARN_FRESH.test(core) && !/(geht gerade nicht|nicht erreich|bist du online|antwortet nicht|weiß ich leider)/i.test(answer) && learnFind(question) == null)
    store.set('learned', [...learned(), {q: question, a: answer.replace(/\n\n💾.*$/s, ''), src: 'wiki', at: Date.now(), n: 0}].slice(-300));
}
// 👍/👎 unter Rotors Antworten
function learnRateButtons(line, {q, net, memory}) {
  if (!learnOn() || !q) return;
  const box = document.createElement('span');
  box.className = 'chat-rate';
  box.innerHTML = '<button type="button" data-rate="up" title="Gute Antwort">👍</button><button type="button" data-rate="down" title="Schlechte Antwort">👎</button>';
  box.dataset.q = q; box.dataset.net = net ? 1 : ''; box.dataset.memory = memory ? 1 : '';
  line.appendChild(box);
}
$('chatLog').addEventListener('click', e => {
  const b = e.target.closest('[data-rate]');
  if (!b) return;
  const box = b.parentElement, line = box.parentElement, q = box.dataset.q, a = line.dataset.text || '';
  if (b.dataset.rate === 'up') {
    if (learnFind(q) == null && !LEARN_FRESH.test(chatNorm(q)) && a.length > 2) store.set('learned', [...learned(), {q, a: a.replace(/\n\n💾.*$/s, ''), src: box.dataset.net ? 'wiki' : 'du', at: Date.now(), n: 0}].slice(-300));
    box.innerHTML = '<small>Danke! 👍</small>';
  } else {
    const i = learnFind(q);
    if (i != null) { const list = learned(); list.splice(i, 1); store.set('learned', list); }
    if (typeof kindOf === 'function' && kindOf(a)) store.set('sayingsBad', [...new Set([...(store.get('sayingsBad', []) || []), a])]);
    box.innerHTML = '<small>Okay, merke ich mir. Sag „Falsch, richtig ist …“, dann lerne ich es richtig.</small>';
  }
});
// Lieblingsthemen: passende Ideen im Chat nach vorn
function learnChips() {
  if (!learnOn()) return;
  const tops = Object.entries(learnTopics()).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => LEARN_TOPIC.find(t => t[0] === k)?.[2]).filter(Boolean);
  if (!tops.length) return;
  const chips = $('chatChips'), have = [...chips.children].map(b => b.textContent);
  [...tops].reverse().forEach(t => { const old = [...chips.children].find(b => b.textContent === t); const btn = old || Object.assign(document.createElement('button'), {type: 'button', textContent: t}); chips.prepend(btn); });
  if (!have.length) return;
}
learnChips();
// einmalig: vor der besseren Wikipedia-Suche gemerkte Netz-Antworten verwerfen (konnten falsch sein)
if (!store.get('learnV2', false)) { store.set('learned', learned().filter(x => x.src === 'du')); store.set('learnV2', true); }

/* ---------- Einstellungen: 🧠 Rotor lernt ---------- */
function drawLearn() {
  const on = rotorSettings().learn !== false, l = learned(), f = learnFacts(), top = Object.entries(learnTopics()).sort((a, b) => b[1] - a[1]);
  $('setLearn').innerHTML = switchBtn('learn', on, '🧠 Rotor lernt', 'Merkt sich Antworten, „Merk dir …“ und deine Lieblingsthemen');
  $('learnFactList').innerHTML = f.length ? f.map((x, i) => `<li class="own-row"><span>${esc(learnYou(x.t))}</span><button type="button" class="small-btn danger" data-forget-fact="${i}" aria-label="Vergessen">✕</button></li>`).join('') : '<li class="hint">Noch nichts. Schreib im Chat zum Beispiel „Merk dir: mein Lieblingsverein ist der VfB“.</li>';
  $('learnList').innerHTML = l.length ? l.slice().reverse().map((x, i) => `<li class="own-row"><span><b>${esc(x.q)}</b><small>${esc(x.a.slice(0, 140))}${x.a.length > 140 ? ' …' : ''} · ${x.src === 'du' ? 'von dir' : 'aus dem Netz'}, ${learnDay(x.at)}${x.n ? ', ' + x.n + '× gebraucht' : ''}</small></span><button type="button" class="small-btn danger" data-forget="${l.length - 1 - i}" aria-label="Vergessen">✕</button></li>`).join('') : '<li class="hint">Noch nichts gelernt.</li>';
  $('learnTopicsHint').textContent = top.length ? 'Deine Lieblingsthemen: ' + top.slice(0, 5).map(([k, n]) => `${k} (${n})`).join(', ') : 'Lieblingsthemen: noch keine.';
  $('learnCount').textContent = `(${l.length + f.length})`;
}
$('settingsWin').addEventListener('click', e => {
  const a = e.target.closest('[data-forget]'), b = e.target.closest('[data-forget-fact]');
  if (a) { const list = learned(); list.splice(+a.dataset.forget, 1); store.set('learned', list); drawLearn(); }
  if (b) { const list = learnFacts(); list.splice(+b.dataset.forgetFact, 1); store.set('learnFacts', list); drawLearn(); }
  if (e.target.closest('.switch[data-key="learn"]')) setTimeout(drawLearn, 0);
});
$('learnReset').onclick = () => { ['learned', 'learnFacts', 'learnTopics', 'sayingsBad'].forEach(k => store.set(k, k === 'learnTopics' ? {} : [])); drawLearn(); $('learnHint').textContent = 'Alles Gelernte ist gelöscht.'; };
drawLearn();
$('settingsBtn')?.addEventListener('click', () => setTimeout(drawLearn, 50));
