/* G04ChatBot – Rotors Aussehen, Laune, Mega-Rotor und Super-Rotor, übernommen aus dem G04TradingBot.
   Statt nach dem Depot richtet sich das Aussehen hier nach der Uhrzeit (oder du wählst es fest). */

// Ordner der Bilder (die Desktop-App legt sie unter web/ ab)
const RB_IMG = window.RB_IMG_BASE || '';

/* ---------- Aussehen und Laune ---------- */
const RB_LOOKS = {blue: 'Weiß mit blauen Augen', red: 'Rot mit Glasvisier', black: 'Schwarz mit roten Augen', green: 'Neon-Cyber Grün', purple: 'Neon-Cyber Lila', old: 'Der alte mit grünen Augen'};
const RB_STYLES = {auto: 'Automatisch (Uhrzeit)', ...RB_LOOKS, mega: '💪 Mega-Rotor (bleibt)', super: '🦸 Super-Rotor (bleibt)', sms: '📱 SMS Rotor (bleibt)'};
const RB_MOODS = {normal: 'Normal', auto: 'Automatisch (Uhrzeit)', aggro: 'Aggressiv', cool: 'Cool', bored: 'Gelangweilt', chill: 'Chillig'};
// ab dieser Uhrzeit: [Aussehen, Laune]. Die späteste gilt über Mitternacht bis zur frühesten
const RB_TIMES = [['06:00', 'blue', 'normal'], ['09:00', 'green', 'cool'], ['13:00', 'purple', 'normal'], ['18:00', 'old', 'chill'], ['22:00', 'black', 'bored']];
const rbStyle = () => Object.hasOwn(RB_STYLES, rotorSettings().look) ? rotorSettings().look : 'auto';
const rbMoodSetting = () => Object.hasOwn(RB_MOODS, rotorSettings().mood) ? rotorSettings().mood : 'normal';
function rbTimeRow(date = new Date()) {
  const t = date.getHours() * 60 + date.getMinutes();
  let row = RB_TIMES.at(-1);
  for (const r of RB_TIMES) { const [h, m] = r[0].split(':').map(Number); if (t >= h * 60 + m) row = r; }
  return row;
}
const rbNowLook = () => Object.hasOwn(RB_LOOKS, rbStyle()) ? rbStyle() : rbTimeRow()[1];
const rbNowMood = () => rbMoodSetting() === 'auto' ? rbTimeRow()[2] : rbMoodSetting();
// Größe von Mega-, Super- und SMS Rotor
const RB_BIG_SIZES = {same: 'Wie Rotor', mid: 'Etwas größer', big: 'Größer', xl: 'Sehr groß'}, RB_BIG_FACTOR = {same: 1, mid: 1.55, big: 2.1, xl: 2.8};
const rbBigSize = () => Object.hasOwn(RB_BIG_SIZES, rotorSettings().bigSize) ? rotorSettings().bigSize : 'mid';
function drawLook() {
  const robot = $('robot');
  if (!robot) return;
  $('rotorDock')?.style.setProperty('--big', RB_BIG_FACTOR[rbBigSize()]);
  const look = rbNowLook(), laune = rbNowMood();
  ['red', 'black', 'green', 'purple'].forEach(name => robot.classList.toggle('eyes-' + name, look === name));
  robot.classList.toggle('look-old', look === 'old');
  Object.keys(RB_MOODS).forEach(name => { if (name !== 'normal' && name !== 'auto') robot.classList.toggle('laune-' + name, laune === name); });
}
setInterval(drawLook, 30000);
// Stil von Hand: Mega oder Super bleiben, bis man wieder etwas anderes wählt
function rbSetStyle(style) {
  rotorSet('look', style);
  if (!['mega', 'super', 'sms'].includes(style)) {   // zurück zu einem kleinen Rotor
    if (rbMegaActive() && rbMega.forced) rbMegaStop(true);
    if (rbSuperActive() && rbSuper.forced) rbSuperStop(true);
  }
  drawLook();
  if (style === 'mega' && !rbMegaActive()) return rbMegaStart(true);
  if (style === 'super' && !rbSuperOnly()) { if (rbSmsActive()) rbSuperEnd(false); return rbSuperStart(true); }
  if (style === 'sms' && !rbSmsActive()) { if (rbSuperOnly()) rbSuperEnd(false); return rbSmsStart(true); }
  rbMegaTick(); rbSuperTick();
  return true;
}
// „Zurück zum kleinen Rotor“: war die große Gestalt fest gewählt, gilt danach wieder Automatisch
function rbBackToSmall(kind) {
  if (rbStyle() === kind || (kind === 'super' && rbStyle() === 'sms')) rotorSet('look', 'auto');
  return kind === 'mega' ? rbMegaStop(true) : rbSuperStop(true);   // Super-Rotor und SMS Rotor teilen sich den Ablauf
}
const rbBusy = () => document.hidden || $('robot').classList.contains('asleep') || rbChatting() || quickOpen() || rbParty;
// eine fest gewählte große Gestalt: kommt (wieder), sobald er kann, und geht nicht von selbst
function rbKeepStyle(kind, state, active, other, start) {
  if (rbStyle() !== kind) return false;
  if (active) {
    if (!state.leaving) { state.until = Infinity; state.forced = true; rbMotion.napAt = Math.max(rbMotion.napAt || 0, performance.now() + 120000); }
  } else if (!other && rotorOn() && $('robot').classList.contains('run') && !rbBusy()) start(true);
  return true;
}

/* ---------- Mega-Rotor: ab und zu verwandelt er sich für ein paar Minuten, egal bei welcher Laune und welchem Aussehen ---------- */
// Er besteht aus echten Einzelbildern, zwischen denen wie in einem Zeichentrickfilm gewechselt wird. [x, y, Breite, Höhe, Bild]
const RB_MEGA_SPRITES = {
  crouch: [8.44, 15.85, 47.83, 58.75, RB_IMG + 'icons/rotor/mega-crouch.webp'],
  up: [14.28, 1.45, 36.08, 73.15, RB_IMG + 'icons/rotor/mega-up.webp'],
  slam: [8.84, 20.15, 47.33, 54.45, RB_IMG + 'icons/rotor/mega-slam.webp'],
  calm: [12.81, 2.61, 38.23, 71.99, RB_IMG + 'icons/rotor/mega-calm.webp'],
  roar: [11.77, 2.62, 40.25, 71.98, RB_IMG + 'icons/rotor/mega-roar.webp'],
  flex: [7.0, 2.52, 51.0, 72.08, RB_IMG + 'icons/rotor/mega-flex.webp'],
  laugh: [15.34, 3.61, 34.33, 70.99, RB_IMG + 'icons/rotor/mega-laugh.webp'],
  push: [-7.54, 32.56, 80.08, 42.04, RB_IMG + 'icons/rotor/mega-push.webp'],
};
const rbClamp = v => Math.min(1, Math.max(0, v));
const rbSmoother = v => { const t = rbClamp(v); return t * t * t * (t * (t * 6 - 15) + 10); };
// einmal nachfedern: 1 beim Aufprall, schwingt aus
const rbBounce = (v, decay = 9, speed = 22, rise = .022) => v < 0 ? 0 : rbSmoother(v / rise) * Math.exp(-Math.max(0, v - rise) * decay * 1.5) * Math.cos(Math.min(Math.max(0, v - rise) * speed * .6, Math.PI * 1.5));
// Ablauf der Wut. p = Fortschritt 0..1: ausholen, Fäuste hoch, dreimal stampfen, tief in die Knie, Sprung, harter Aufschlag
const RB_RAGE = {up: .11, stomp: .17, stomps: 3, each: .135, crouch: .575, jump: .665, land: .8};
function rbRageStomp(p) {   // je Stampfer: Bein langsam heben, schnell herunterknallen, dann federt alles nach
  const at = (p - RB_RAGE.stomp) / RB_RAGE.each, index = Math.floor(at);
  if (at < 0) return {side: 1, lift: 0, hit: 0, since: -1};
  const c = at - index, last = index >= RB_RAGE.stomps;
  const lift = last ? 0 : c < .6 ? rbSmoother(c / .6) : c < .74 ? 1 - ((c - .6) / .14) ** 2 : 0;
  const since = last ? (at - RB_RAGE.stomps + .26) * RB_RAGE.each : c >= .74 ? (c - .74) * RB_RAGE.each : index > 0 ? (c + .26) * RB_RAGE.each : -1;
  return {side: index % 2 ? -1 : 1, lift, hit: since < 0 || since > .13 ? 0 : rbBounce(since, 26, 70) * (1 - rbSmoother((since - .09) / .04)), since};
}
/* Wutausbruch: Mega-Rotor schimpft laut, aber harmlos */
const RB_RANT = ['ROOOAR! Jetzt reicht es mir aber!', 'Grrrr! Wer hat meinen Akku leer gemacht?!', 'Ich zerquetsche gleich einen Bildschirm!', 'HÖRST DU MICH?! Ich bin MEGA!',
  'Grrr! Schon wieder ein Montag!', 'Wer hat das WLAN langsam gemacht?! GRRR!', 'Ich koche! Ich dampfe! ROOOAR!', 'Leg dich nicht mit Mega-Rotor an!', 'Wo ist meine Schraube hin?! GRRR!',
  'Zu viele Tabs offen! Ich platze gleich!', 'Ich bin nicht wütend. ICH BIN MEGA-WÜTEND!', 'Kaffee! Ich brauche KAFFEE! Und Öl!'];
let rbRage = {until: 0, last: ''};
const rbPick = list => list[Math.floor(Math.random() * list.length)];
function rbMegaRant() {
  const fresh = RB_RANT.filter(x => x !== rbRage.last);
  return {text: rbPick(fresh)};
}
// beim Wutausbruch: Spruch sagen und die genannten Märkte rot wackeln lassen
function rbMegaShout() {
  const rant = rbMegaRant();
  rbRage = {until: Date.now() + 6000, last: rant.text};
  if (rotorInfosOn()) say(rant.text);
  rbSound('warn');
}
// Risse im Boden, Staub beim Aufstampfen, Dampf und Wutzeichen am Kopf
const RB_MEGA_FX = '<g class="rb-megafx"><g class="fx-crack" fill="none" stroke="#ff5a2a" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round" opacity="0"><path d="M14 75l-6 1.5 -4-1 -5 2M20 76l-3 2.5 -6 .5M47 76l4 2.2 6 .3M51 75l6 1.4 3-1.2 7 2.3M30 76.5l-2 3M38 76.5l3 3"/></g>'
  + '<g class="fx-dust" fill="#c9d4ee" opacity="0"><circle cx="10" cy="73" r="3.4"/><circle cx="4" cy="74.5" r="2.4"/><circle cx="15" cy="75" r="2"/><circle cx="55" cy="73" r="3.4"/><circle cx="61" cy="74.5" r="2.4"/><circle cx="50" cy="75" r="2"/></g>'
  + '<g class="fx-steam" fill="#eef2ff" opacity="0"><g class="fx-puffs"><circle cx="12" cy="13" r="2.6"/><circle cx="8" cy="8" r="1.9"/><circle cx="53" cy="12" r="2.6"/><circle cx="57.5" cy="7" r="1.9"/></g></g>'
  + '<g class="fx-mark" fill="none" stroke="#ff3344" stroke-width="1.4" stroke-linecap="round" opacity="0"><path d="M52 1.5q2.6 2.6 0 5.2M59.5 1.5q-2.6 2.6 0 5.2M53.2 .5q2.6 2.6 5.2 0M53.2 8q2.6-2.6 5.2 0"/></g></g>';
function applyRobotMegaFx(root, q) {
  const fx = name => root.querySelector('.' + name), hit = Math.min(1, Math.max(0, q.stomp || 0)), fume = Math.min(1, Math.max(0, q.fume || 0)), t = performance.now() / 1000;
  if (!fx('rb-megafx')) return;
  fx('fx-crack').setAttribute('opacity', hit);
  fx('fx-dust').setAttribute('opacity', hit * .75);
  fx('fx-dust').setAttribute('transform', `translate(0 ${-4 * (1 - hit)})`);
  fx('fx-steam').setAttribute('opacity', fume * (.35 + .5 * Math.abs(Math.sin(t * 5))));
  fx('fx-puffs').setAttribute('transform', `translate(0 ${-4 * ((t * 1.7) % 1)})`);
  fx('fx-mark').setAttribute('opacity', fume > .3 && Math.sin(t * 11) > -.4 ? 1 : 0);
  root.classList.toggle('mega-angry', fume > .25);
  if (root === $('robot')) document.querySelector('.bar')?.classList.toggle('mega-quake', hit > .45);   // beim Aufstampfen bebt die Kopfleiste
}
/* ---------- Gehen des Mega-Rotors: Seitenansicht mit schreitenden Beinen und Armen (aus dem Liegestütz-Bild) ---------- */
const RB_MEGA_K = .0543;
const RB_MEGA_J = {elbowL: [275, 735], fistL: [268, 875]};   // Gelenke des Unterarms mit Faust
const RB_FORE_PART = 'M200 690L300 690 372 745 368 830 355 935 300 975 225 962 178 880 168 775Z';
const RB_FORE_IMG = RB_IMG + 'icons/rotor/mega-fore.webp';
const RB_SIDE_PARTS = {
  head: 'M1080 300L1092 200 1150 150 1208 116 1292 122 1362 126 1434 190 1466 300 1448 384 1362 458 1328 522 1284 536 1228 518 1172 480 1118 416 1096 360Z',
  torso: 'M772 468L836 448 902 418 950 366 1030 342 1104 362 1150 430 1172 520 1142 566 1058 578 996 562 930 548 852 578 778 602 752 538Z',
  thigh: 'M490 522L560 500 662 468 762 452 836 468 840 560 762 604 600 620 482 612 462 562Z',
  shin: 'M205 578L282 548 402 508 502 512 530 560 504 624 384 654 300 682 214 668Z',
  boot: 'M112 628L150 603 216 590 286 640 272 702 282 802 160 802 134 760 136 700 114 680Z',
  upper: 'M936 478Q944 436 990 430Q1040 432 1058 468L1062 488 1030 562 1018 594 922 594 928 540Z',
  hair: 'M270 262Q300 150 450 128L540 96 662 134 756 262 700 292 640 262 560 330 470 290 400 330 330 290Z',
};
const RB_SIDE_J = {
  torso: [[1108, 428], [800, 528]], thigh: [[800, 528], [498, 562]], shin: [[498, 562], [240, 636]], boot: [[228, 642], [222, 778]], upper: [[1000, 452], [968, 574]],
};
const RB_SIDE_ACROSS = {torso: .066, thigh: .05, shin: .05, boot: .055, upper: .056};
// ein Seitenteil von P nach Q legen; facing 1 = schaut nach rechts (wie im Bild), -1 = gespiegelt nach links
function rbSideSegment(el, name, facing, P, Q) {
  const [A, B] = RB_SIDE_J[name], deg = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  const long = Math.hypot(Q[0] - P[0], Q[1] - P[1]) / Math.hypot(B[0] - A[0], B[1] - A[1]);
  el.setAttribute('transform', `translate(${P[0]} ${P[1]}) rotate(${deg(P, Q)}) scale(${long} ${RB_SIDE_ACROSS[name] * facing}) rotate(${-deg(A, B)}) translate(${-A[0]} ${-A[1]})`);
}
// Seitenansicht stellen. legs = [[Hüfte, Knie, Knöchel, Fußwinkel] vorn, hinten], arms = [[Winkel oben, Winkel unten] vorn, hinten], 0 = hängt, + = nach vorn
function rbMegaSide(rig, q, facing, legs, arms) {
  const part = name => rig.querySelector('.' + name);
  const move = (point, deg, length) => [point[0] + facing * Math.sin(deg * Math.PI / 180) * length, point[1] + Math.cos(deg * Math.PI / 180) * length];
  const hip = [(legs[0][0][0] + legs[1][0][0]) / 2, (legs[0][0][1] + legs[1][0][1]) / 2];
  // Oberkörper und Kopf sitzen fest auf der Hüfte, so federt alles gemeinsam
  const lean = 8 + (q.lean || 0) * facing;   // wuchtig leicht nach vorn
  const neck = move(hip, 180 - lean, 19);
  rbSideSegment(part('mg-storso'), 'torso', facing, [neck[0], neck[1]], [hip[0], hip[1] + .6]);
  const k = .062;
  part('mg-shead').setAttribute('transform', `translate(${neck[0] + facing * .4} ${neck[1] + .8 + (q.hy || 0) * .5}) rotate(${facing * (-27 + (q.hr || 0) * .5)}) scale(${facing * k} ${k}) translate(-1158 -470)`);
  [['mg-slegA', legs[0]], ['mg-slegB', legs[1]]].forEach(([name, [h, knee, ankle, tilt]]) => {
    const el = part(name);
    rbSideSegment(el.querySelector('.mg-s1'), 'thigh', facing, h, knee);
    rbSideSegment(el.querySelector('.mg-s2'), 'shin', facing, knee, ankle);
    rbSideSegment(el.querySelector('.mg-s3'), 'boot', facing, [ankle[0] - facing * .4, ankle[1] - .4], move(ankle, 66 + tilt, 7.4));
    const joint = el.querySelector('.mg-knee');
    joint.setAttribute('cx', knee[0]); joint.setAttribute('cy', knee[1]);
  });
  [['mg-snear', arms[0], 0], ['mg-sfar', arms[1], 1.8]].forEach(([name, [upper, lower], back]) => {
    const el = part(name), shoulder = [neck[0] - facing * (2.4 - back), neck[1] + 5.6];
    const elbow = move(shoulder, upper, 9), hand = move(elbow, lower, 8.4);
    rbSideSegment(el.querySelector('.mg-s1'), 'upper', facing, shoulder, elbow);
    rbMegaSegment(el.querySelector('.mg-s2'), 'elbowL', 'fistL', elbow, hand);
    const joint = el.querySelector('.mg-knee');
    joint.setAttribute('cx', elbow[0]); joint.setAttribute('cy', elbow[1]);
  });
}
// ein Teil zwischen zwei Punkte der Zeichnung legen: Anfang auf P, Ende auf Q
function rbMegaSegment(el, from, to, P, Q) {
  const A = RB_MEGA_J[from], B = RB_MEGA_J[to], deg = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  const long = Math.hypot(Q[0] - P[0], Q[1] - P[1]) / Math.hypot(B[0] - A[0], B[1] - A[1]);
  el.setAttribute('transform', `translate(${P[0]} ${P[1]}) rotate(${deg(P, Q)}) scale(${long} ${RB_MEGA_K}) rotate(${-deg(A, B)}) translate(${-A[0]} ${-A[1]})`);
}
// die zwei Linien eines berechneten Beins oder Arms: [Anfang, Knick, Ende]
function rbMegaJoints(el, first, second) {
  const points = name => (el.querySelector(name)?.getAttribute('d')?.match(/-?[\d.]+(e-?\d+)?/g) || []).map(Number);
  const a = points(first), b = points(second);
  return a.length >= 4 && b.length >= 4 ? [[a[0], a[1]], [a[2], a[3]], [b[2], b[3]]] : null;
}
// die Teile der Seitenansicht in die Zeichnung legen
function rbMegaWalkRig(root, rig) {
  const svg = root.querySelector('svg'), base = `matrix(${RB_MEGA_K} 0 0 ${RB_MEGA_K} ${32.5 - 512 * RB_MEGA_K} ${74 - 1412 * RB_MEGA_K})`;
  const side = (name, cls) => `<g class="${cls}"><g clip-path="url(#rbSide-${name})"><use href="#rbSideImg"/></g></g>`;
  const fore = `<g class="mg-s2" transform="${base}"><g clip-path="url(#rbForeClip)"><use href="#rbForeImg"/></g></g>`;
  const leg = cls => `<g class="${cls}"><circle class="mg-knee" r="2.3" fill="#1a1f2b"/>${side('thigh', 'mg-s1')}${side('shin', 'mg-s2')}${side('boot', 'mg-s3')}</g>`;
  const arm = cls => `<g class="${cls}"><circle class="mg-knee" r="1.8" fill="#1a1f2b"/>${fore}${side('upper', 'mg-s1')}</g>`;
  svg.querySelector('defs').insertAdjacentHTML('beforeend', `<image id="rbSideImg" x="110" y="119" width="1352" height="709" preserveAspectRatio="none" href="${RB_MEGA_SPRITES.push[4]}"/>`
    + `<image id="rbForeImg" x="147" y="85" width="701" height="1332" preserveAspectRatio="none" href="${RB_FORE_IMG}"/><clipPath id="rbForeClip"><path d="${RB_FORE_PART}"/></clipPath>`
    + Object.entries(RB_SIDE_PARTS).filter(([name]) => name !== 'hair').map(([name, d]) => `<clipPath id="rbSide-${name}"><path d="${d}"/></clipPath>`).join(''));
  rig.insertAdjacentHTML('beforeend', `<g class="mg-side" style="display:none">${arm('mg-sfar')}${leg('mg-slegB')}${leg('mg-slegA')}${side('torso', 'mg-storso')}<g class="mg-shead">${side('head', '')}</g>${arm('mg-snear')}</g>`);
}
// die Schritte des kleinen Rotors auf die Seitenansicht übertragen
function rbMegaWalk(root, rig, q) {
  const part = name => rig.querySelector('.' + name), limit = (v, low, high) => Math.min(high, Math.max(low, v));
  const yaw = ((((q.yaw || 0) + 180) % 360) + 360) % 360 - 180, facing = yaw < 0 ? -1 : 1;
  const place = ([x, y]) => [32.5 + (x - 32.5) * 1.65, 67.6 + (y - RB_ANKLE) * 1.2];
  const walkLeg = name => {
    const el = root.querySelector('.' + name), joints = rbMegaJoints(el, '.rb-thigh', '.rb-shin');
    const tilt = Number(el.querySelector('.rb-boot').getAttribute('transform')?.match(/rotate\((-?[\d.e-]+)/)?.[1] || 0);
    return joints ? [...joints.map(place), -tilt] : null;
  };
  const a = walkLeg('rb-wa'), b = walkLeg('rb-wb');
  if (!a || !b) return false;
  const frontIsA = root.querySelector('.rb-walk').lastElementChild?.classList.contains('rb-wa');   // welches Bein vorn liegt
  const upperLeg = part(frontIsA ? 'mg-slegA' : 'mg-slegB'), lowerLeg = part(frontIsA ? 'mg-slegB' : 'mg-slegA');
  if (lowerLeg.nextElementSibling !== upperLeg) upperLeg.parentNode.insertBefore(lowerLeg, upperLeg);
  lowerLeg.style.filter = 'brightness(.66)';
  upperLeg.style.filter = '';
  part('mg-sfar').style.filter = 'brightness(.62)';
  // Arme gegengleich zu den Beinen
  const reach = limit((a[2][0] - b[2][0]) * facing * (frontIsA ? 1 : -1) / 11, -1, 1) * 34 * Math.min(1, q.gw * 1.3);
  rbMegaSide(rig, q, facing, [a, b], [[-reach, -reach + 14 + Math.max(0, -reach) * .6], [reach, reach + 14 + Math.max(0, reach) * .6]]);
  return true;
}
// er geht gemächlich und springt auch
// Sein Rundgang, immer wieder: auf die andere Seite, sich aufregen, zurück in die Mitte, Liegestütze, sich aufregen, weiterziehen
const RB_MEGA_TOUR = ['walk:left', 'rage', 'walk:mid', 'pushups', 'rage', 'leap:home', 'flex', 'rage', 'leap:left', 'rage', 'walk:mid', 'laugh', 'walk:home', 'rage'];
const RB_MEGA_SPEED = 34;   // Pixel je Sekunde: gemächlich, kein Sprint
const RB_LEAP_FROM = .24, RB_LEAP_TO = .74;   // in diesem Teil des Sprungs ist er in der Luft
// ein Wutsprung zum Ziel (solange es keine Laufbilder gibt)
function rbMegaLeap(target, now) {
  rbMotion.walk = null;
  rbMotion.leap = {from: rbMotion.x, to: target};
  robotAct('leap', now);
}
function rbMegaTravel(how, where, now) {
  const room = robotRoom(), target = {left: -room, mid: -room / 2, home: 0}[where];
  if (Math.abs(target - rbMotion.x) < 24) return false;   // schon dort oder kein Platz
  rbMotion.face = 0;
  if (how === 'leap') rbMegaLeap(target, now);
  else {
    robotWalkTo(target, now);
    if (rbMotion.walk) rbMotion.walk.ms = 600 + Math.abs(target - rbMotion.walk.from) / RB_MEGA_SPEED * 1000;
  }
  return true;
}
function rbMegaNext(now) {
  if (rbMega.wish) { const name = rbMega.wish; rbMega.wish = ''; rbMotion.face = 0; return robotAct(name, now); }
  for (let tries = 0; tries < RB_MEGA_TOUR.length; tries++) {
    const step = RB_MEGA_TOUR[rbMega.show++ % RB_MEGA_TOUR.length];
    const [how, where] = step.split(':');
    if (!where) { rbMotion.face = 0; return robotAct(step, now); }
    if (rbMegaTravel(how, where, now)) return;
  }
}
// Liegestütze: dasselbe Bild in zwei Teilen (Ausschnitt in Bildpunkten der Vorlage), damit nichts gequetscht wird
const RB_PUSH_ARMS = 'M900 585L1030 585 1026 700 1112 800 1106 826 912 826 898 780 918 745 903 650ZM1088 585L1176 575 1196 640 1202 720 1326 775 1318 792 1132 792 1128 742 1095 650Z';
function rbMegaPushRig(root, rig) {
  const [x, y, w, h] = RB_MEGA_SPRITES.push;
  root.querySelector('svg defs').insertAdjacentHTML('beforeend', `<image id="rbPushImg" x="110" y="119" width="1352" height="709" preserveAspectRatio="none" href="${RB_MEGA_SPRITES.push[4]}"/>`
    + `<clipPath id="rbPushArms"><path d="${RB_PUSH_ARMS}"/></clipPath><clipPath id="rbPushBody"><path clip-rule="evenodd" d="M0 0H1536V1024H0Z${RB_PUSH_ARMS}"/></clipPath>`);
  rig.insertAdjacentHTML('beforeend', `<g class="mg-push" style="display:none"><g transform="translate(${x} ${y}) scale(${w / 1352} ${h / 709}) translate(-110 -119)">`
    + `<g class="mp-body"><g clip-path="url(#rbPushBody)"><use href="#rbPushImg"/></g></g><g class="mp-arms"><g clip-path="url(#rbPushArms)"><use href="#rbPushImg"/></g></g></g></g>`);
}
function rbMegaRig(root) {
  let rig = root.querySelector('.rb-mega');
  if (rig) return rig;
  root.querySelector('.rb-body').insertAdjacentHTML('afterend', `<g class="rb-mega"><g class="mf-fig">${Object.entries(RB_MEGA_SPRITES).map(([name, [x, y, w, h, url]]) =>
    `<image data-frame="${name}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" href="${url}" style="display:none"/>`).join('')}</g></g>` + RB_MEGA_FX);
  rbMegaWalkRig(root, root.querySelector('.rb-mega'));
  rbMegaPushRig(root, root.querySelector('.rb-mega'));
  return root.querySelector('.rb-mega');
}
// welches Bild bei der Wut: ausholen, Fäuste hoch, dreimal stampfen (abwechselnd brüllen), in die Knie, Sprung, auf den Boden schlagen
function rbMegaRageFrame(p) {
  if (p < RB_RAGE.up) { const k = rbSmoother(p / RB_RAGE.up); return {frame: 'crouch', sy: 1 - .06 * k, sx: 1 + .04 * k}; }
  if (p < RB_RAGE.crouch) {
    const stomp = rbRageStomp(p), snap = rbBounce((p - RB_RAGE.up) * 2.2, 5.5, 17, .09), index = Math.floor((p - RB_RAGE.stomp) / RB_RAGE.each);
    return {frame: p > RB_RAGE.stomp && index % 2 === 1 ? 'roar' : 'up', x: 0, y: -stomp.lift * 3.4 - snap * 3 + stomp.hit * .9,
      rot: 0, sx: 1 + stomp.hit * .06, sy: 1 - stomp.hit * .075 + snap * .03};
  }
  if (p < RB_RAGE.jump) { const k = rbSmoother((p - RB_RAGE.crouch) / (RB_RAGE.jump - RB_RAGE.crouch)); return {frame: 'crouch', sy: 1 - .09 * k, sx: 1 + .06 * k}; }
  if (p < RB_RAGE.land) { const u = (p - RB_RAGE.jump) / (RB_RAGE.land - RB_RAGE.jump), flight = Math.sin(Math.PI * u); return {frame: 'up', y: -12 * flight, sy: 1 + .045 * (1 - flight), sx: .98}; }
  if (p < .93) { const hit = rbBounce(p - RB_RAGE.land, 17, 46); return {frame: 'slam', sy: 1 - .13 * Math.max(0, hit), sx: 1 + .09 * Math.max(0, hit)}; }
  return {frame: 'roar', sy: .97 + .03 * rbSmoother((p - .93) / .07)};
}
// dieselbe Bewegung wie beim kleinen Rotor, übersetzt in das passende Bild
function rbMegaPose(root, q, t) {
  if (q.rage > 0) return rbMegaRageFrame(q.rage);
  if (q.leap > .001) {
    const u = q.leap;
    if (u < RB_LEAP_FROM) { const k = rbSmoother(u / RB_LEAP_FROM); return {frame: 'crouch', sy: 1 - .1 * k, sx: 1 + .07 * k}; }   // tief in die Knie
    if (u < RB_LEAP_TO) { const air = (u - RB_LEAP_FROM) / (RB_LEAP_TO - RB_LEAP_FROM); return {frame: 'up', y: -17 * Math.sin(Math.PI * air), sy: 1 + .05 * (1 - Math.sin(Math.PI * air)), sx: .97}; }
    if (u < .9) { const hit = Math.max(0, rbBounce(u - RB_LEAP_TO, 15, 40)); return {frame: 'slam', sy: 1 - .15 * hit, sx: 1 + .11 * hit}; }   // aufschlagen
    return {frame: 'crouch', sy: .96 + .04 * rbSmoother((u - .9) / .1)};
  }
  if (q.push > .5) return {frame: 'push', dip: Math.min(1, Math.max(0, (-q.br - RB_PUSH_UP * q.push) / 15))};
  if (q.push > .04) return {frame: 'crouch'};   // hinunter und wieder hoch: kurz in die Knie
  if (q.flex > .5) return {frame: 'flex', y: -.8 * q.pump, sx: 1 + .035 * q.pump, sy: 1 + .018 * q.pump};
  if (q.laugh > .5) { const shake = Math.abs(q.chuckle); return {frame: 'laugh', y: -1.5 * shake, rot: 0, sx: 1 + .016 * (1 - shake), sy: 1 - .022 * (1 - shake)}; }
  const yaw = ((((q.yaw || 0) + 180) % 360) + 360) % 360 - 180;
  if (root.classList.contains('gait') && !q.push) return {frame: 'walk'};
  const breath = Math.sin(t * 1.9);
  // beim Stehen und Drehen bleibt er ruhig und aufrecht stehen
  const pose = {frame: 'calm', y: (q.by || 0) * .8 + Math.max(0, q.uy || 0) * .35, rot: 0, sx: (q.sx || 1) * (1 - .004 * breath), sy: (q.sy || 1) * (1 + .011 * breath)};
  if (q.jackOn) pose.frame = Math.max(q.jack, q.jackR) > .5 ? 'up' : 'calm';   // Hampelmann und Tanzen mit den Armen
  else if ((q.uy || 0) > 3.2) pose.frame = 'crouch';   // Kniebeugen, Verbeugen
  else if (q.al > 5 && q.ar < -70) pose.frame = 'up';   // Strecken: beide Arme hoch
  return pose;
}
function rbMegaDraw(root, pose, now, q) {
  const rig = rbMegaRig(root), side = rig.querySelector('.mg-side'), walking = pose.frame === 'walk' && rbMegaWalk(root, rig, q);
  side.style.display = walking ? 'inline' : 'none';
  rig.querySelector('.mf-fig').style.display = walking ? 'none' : '';
  if (walking) { rig.dataset.frame = ''; rig.querySelectorAll('image[data-frame]').forEach(el => { el.style.display = 'none'; }); return; }
  if (pose.frame === 'walk') pose = {frame: 'calm'};
  const push = rig.querySelector('.mg-push'), lying = pose.frame === 'push';
  push.style.display = lying ? 'inline' : 'none';
  if (lying) {
    rig.querySelector('.mf-fig').style.display = 'none';
    rig.dataset.frame = '';
    rig.querySelectorAll('image[data-frame]').forEach(el => { el.style.display = 'none'; });
    const drop = 78 * (pose.dip || 0);
    push.querySelector('.mp-body').setAttribute('transform', `rotate(${drop / 820 * 180 / Math.PI} 180 790)`);
    push.querySelector('.mp-arms').setAttribute('transform', `translate(0 822) scale(1 ${(237 - drop) / 237}) translate(0 -822)`);
    return;
  }
  if (rig.dataset.frame !== pose.frame) {
    rig.querySelectorAll('[data-frame]').forEach(el => { if (el !== rig) el.style.display = el.dataset.frame === pose.frame ? 'inline' : 'none'; });
    rig.dataset.pop = rig.dataset.frame ? now : 0;
    rig.dataset.frame = pose.frame;
  }
  const pop = Math.max(0, 1 - (now - Number(rig.dataset.pop || 0)) / 120) * .012;   // beim Bildwechsel ein kurzes Nachgeben
  rig.querySelector('.mf-fig').setAttribute('transform', `translate(${pose.x || 0} ${pose.y || 0}) rotate(${pose.rot || 0} 32.5 74) translate(32.5 74.6) scale(${(pose.mirror ? -1 : 1) * (pose.sx ?? 1) * (1 + pop * .6)} ${(pose.sy ?? 1) * (1 - pop)}) translate(-32.5 -74.6)`);
}
function applyRobotMega(root, q) {
  if (!root.classList.contains('mega')) return;
  const now = performance.now();
  rbMegaRig(root);
  applyRobotMegaFx(root, q);
  rbMegaDraw(root, rbMegaPose(root, q, now / 1000), now, q);
}
/* Die Verwandlung: erst wird der kleine Rotor sehr wütend, dann packt er sich mit beiden Händen an die Brust
   und reißt sich in zwei Hälften. Dazwischen wächst der Mega-Rotor hervor */
const RB_RIP_GRAB_MS = 1500, RB_RIP_TEAR_MS = 2600, RB_RIP_DONE_MS = 3500;   // ab Beginn
const RB_RIP_LINE = 'L30.5 20 36 29 29.5 37 35.5 45 29 53 35 61 30 69 33 76';   // gezackte Risskante
// ein Arm, der zur Brust greift: side -1 links, 1 rechts
function rbRipArm(side) {
  const X = v => 32.5 + side * v;
  return `<path d="M${X(10)} 45.5Q${X(19)} 48 ${X(18)} 54.5" fill="none" stroke="#616e8f" stroke-width="4.2" stroke-linecap="round"/>`
    + `<path d="M${X(18)} 54.5L${X(7)} 49.5" fill="none" style="stroke:var(--body-d)" stroke-width="6" stroke-linecap="round"/><path d="M${X(18)} 54.5L${X(7)} 49.5" fill="none" style="stroke:var(--body-b)" stroke-width="4.8" stroke-linecap="round"/>`
    + `<circle cx="${X(10)}" cy="45" r="3.7" fill="url(#rbWhite)" stroke="#8d99b3" stroke-width=".5"/>`
    + `<rect x="${X(4.6) - 4}" y="44.2" width="8" height="9" rx="3.2" fill="url(#rbWhite)" stroke="#3a4560" stroke-width=".7"/>`
    + `<path d="M${X(4.6)} 46.4h${-side * 4.4}M${X(4.6)} 48.7h${-side * 4.4}M${X(4.6)} 51h${-side * 4}" fill="none" stroke="#2a3350" stroke-width="1" stroke-linecap="round"/>`;
}
function rbRipClear(root) {
  root.querySelectorAll('.rb-rip').forEach(el => el.remove());
  root.classList.remove('mega-rage', 'mega-grab', 'mega-tear', 'mega-born');
}
// beide Hände an die Brust, in der Mitte reißt es auf
function rbRipGrab(root) {
  root.classList.add('mega-grab');
  root.querySelector('.rb-body').insertAdjacentHTML('afterend', `<g class="rb-rip rip-grab"><g class="rip-hands"><path class="rip-crack" d="M32.5 38${RB_RIP_LINE.slice(RB_RIP_LINE.indexOf(' 29.5 37'))}" pathLength="100"/>${rbRipArm(-1)}${rbRipArm(1)}</g></g>`);
}
// aus dem Körper werden zwei Hälften, die auseinanderfliegen
function rbRipTear(root) {
  const svg = root.querySelector('svg'), body = root.querySelector('.rb-body');
  if (!svg.querySelector('#rbRipL')) svg.querySelector('defs').insertAdjacentHTML('beforeend',
    `<clipPath id="rbRipL"><path d="M-40 -40H34${RB_RIP_LINE}V110H-40Z"/></clipPath><clipPath id="rbRipR"><path d="M104 -40H34${RB_RIP_LINE}V110H104Z"/></clipPath>`);
  root.querySelectorAll('.rb-rip').forEach(el => el.remove());
  const layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  layer.setAttribute('class', 'rb-rip rip-tear');
  [['rip-L', 'rbRipL', -1], ['rip-R', 'rbRipR', 1]].forEach(([name, clip, side]) => {
    const copy = body.cloneNode(true);
    copy.setAttribute('class', 'rip-copy');
    copy.querySelectorAll('.rb-mega').forEach(el => el.remove());
    const half = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    half.setAttribute('class', name);
    half.innerHTML = `<g clip-path="url(#${clip})"></g>${rbRipArm(side)}`;
    half.firstChild.appendChild(copy);
    layer.appendChild(half);
  });
  layer.insertAdjacentHTML('beforeend', '<circle class="rip-burst" cx="32.5" cy="48" r="9"/>');
  body.parentNode.appendChild(layer);
  root.classList.remove('mega-grab');
  root.classList.add('mega-tear');
}
const RB_MEGA_MINUTES = 3, RB_MEGA_MAX_MINUTES = 60;   // so lange bleibt er groß; in den Einstellungen änderbar
const rbMinutes = (v, fallback) => typeof v === 'number' && Number.isFinite(v) ? Math.min(RB_MEGA_MAX_MINUTES, Math.max(1, Math.round(v))) : fallback;
const rbMegaMinutes = () => rbMinutes(rotorSettings().megaMin, RB_MEGA_MINUTES);
const rbMegaMs = () => rbMegaMinutes() * 60000;
const rbMegaSetMinutes = value => {
  rotorSet('megaMin', value === '' ? null : Number(value));
  if (rbMegaActive() && Number.isFinite(rbMega.until)) rbMega.until = rbMega.started + rbMegaMs();   // gilt auch für die laufende Verwandlung
};
const rbMinText = n => n === 1 ? '1 Minute' : `${n} Minuten`;
const rbMegaHint = () => `Ist die Verwandlung an, wird Rotor etwa alle 15 bis 30 Minuten für ${rbMinText(rbMegaMinutes())} zum großen Mega-Rotor. Er zieht seine Runde: auf die andere Seite, sich aufregen, in die Mitte, Liegestütze, sich aufregen und weiter. Er schimpft, zeigt seine Muskeln, lacht und macht Liegestütze. Mit den Knöpfen unten probierst du es sofort aus.`;
const rbMegaGap = () => 900000 + Math.random() * 900000;   // alle 15 bis 30 Minuten
const rotorMegaOn = () => rotorSettings().mega !== false;
const rbMega = {until: 0, next: 0, forced: false, timer: 0, wish: '', show: 0, rantAt: 0, leaving: false, timers: [], morphing: false, button: false};
const rbMegaActive = () => rbMega.until > 0;
// Wächst oder schrumpft die Kopfleiste, soll der Inhalt darunter mitrutschen. Ohne das hält der Browser die Seite fest,
// scrollt selbst nach und die größere Leiste verdeckt etwas
let rbHeadTimer = 0;
function rbHeadResize() {
  const parts = [document.documentElement, document.body];
  parts.forEach(el => { el.style.overflowAnchor = 'none'; });
  clearTimeout(rbHeadTimer);
  rbHeadTimer = setTimeout(() => parts.forEach(el => { el.style.overflowAnchor = ''; }), 1600);
}
// eine Pose sofort zeigen; ist er noch klein, verwandelt er sich zuerst
function rbMegaShow(name) {
  if (!rbMegaActive()) return rbMegaStart(true, name);
  if (rbMega.morphing) { rbMega.wish = name; rbMega.button = true; return true; }
  rbMegaPoseNow(name);
  return true;
}
// was er gerade tut oder sagt, endet; dann kommt gleich die Pose
function rbMegaPoseNow(name) {
  clearTimeout(sayTimer); hideSay(); rbHush();
  if (rbTrip.k || rbTrip.goal) endDepotTrip($('robot'));
  rbMega.wish = '';
  rbMotion.walk = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = 0; rbMotion.talk = 0;
  robotAct(name);
}
function rbMegaStart(forced = false, pose = '') {
  const robot = $('robot');
  if (rbSuperActive()) { if (!forced) return false; rbSuperStop(); }
  if (rbMegaActive() || !robot.classList.contains('run')) return false;
  Object.assign(rbMega, {until: Date.now() + rbMegaMs(), started: Date.now(), next: 0, forced, wish: pose || 'flex'});   // zuerst zeigt er seine Muskeln
  rbMegaRig(robot);
  const now = performance.now();
  clearTimeout(sayTimer); hideSay(); rbHush();
  if (rbTrip.k || rbTrip.goal) endDepotTrip(robot);
  rbMotion.action = rbMotion.walk = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = rbMotion.turn = rbMotion.talk = 0; rbMotion.next = now + 5000;
  rbMotion.napAt = Math.max(rbMotion.napAt || 0, now + rbMegaMs() + 60000);   // als Mega-Rotor schläft er nicht ein
  rbMega.button = !!pose;   // über einen Probierknopf: diese Pose gleich nach der Verwandlung
  // fertig verwandelt: zuerst rastet er sofort aus, danach stellt er sich vor
  const done = () => {
    rbMega.morphing = false;
    rbRipClear(robot);
    const wanted = rbMega.button ? rbMega.wish : '';
    rbMega.wish = '';
    rbMegaPoseNow('rage');
    rbMega.timers.push(setTimeout(() => {
      if (rotorInfosOn()) say('Ich bin Mega-Rotor!');
      if (wanted && wanted !== 'rage') rbMega.timers.push(setTimeout(() => rbMegaPoseNow(wanted), 2600));   // über einen Probierknopf: dann diese Pose
      else { rbMega.wish = ''; rbMega.show = 0; rbMotion.next = performance.now() + 3000; }   // dann beginnt sein Rundgang
    }, RB_ACTIONS.rage + 250));
  };
  const born = () => { rbHeadResize(); robot.classList.add('mega'); applyRobotMega(robot, robotPose(performance.now() / 1000, 0, 0, null, null)); };
  if (rbStill.matches) { born(); done(); }   // „weniger Bewegung“: ohne Schau
  else {
    rbMega.morphing = true;   // solange hält er still
    robot.classList.add('mega-rage');
    if (rotorInfosOn()) say('Grrrr! Jetzt reicht es!');
    rbSound('warn');
    rbMega.timers = [
      setTimeout(() => rbRipGrab(robot), RB_RIP_GRAB_MS),
      setTimeout(() => { hideSay(); rbRipTear(robot); born(); robot.classList.add('mega-born', 'mega-flash'); rbSound('warn'); }, RB_RIP_TEAR_MS),
      setTimeout(done, RB_RIP_DONE_MS),
      setTimeout(() => robot.classList.remove('mega-flash'), RB_RIP_TEAR_MS + 1500),
    ];
  }
  return true;
}
const RB_BACK_BREATHE_MS = 1500, RB_BACK_JOIN_MS = 950;
// Zurück zum kleinen Rotor. Läuft die Zeit ab oder holst du ihn zurück, geschieht das in Ruhe. Bei Pause, offline
// oder wenn der andere übernimmt (talk = false), ist er sofort wieder klein
function rbMegaStop(talk = false) {
  if (!rbMegaActive()) return;
  if (!talk) return rbMegaEnd(false);
  if (rbMega.leaving) return;
  const robot = $('robot');
  if (!robot.classList.contains('run') || !robot.classList.contains('mega') || rbMega.morphing || rbStill.matches) return rbMegaEnd(true);
  rbMega.timers.forEach(clearTimeout);
  rbMega.leaving = true;
  rbMega.morphing = true;   // er hält still
  rbMega.wish = '';
  rbMotion.action = rbMotion.walk = null; rbMotion.queue = []; rbMotion.face = 0;
  clearTimeout(sayTimer); hideSay(); rbHush();
  rbRage.until = 0;
  robot.classList.remove('mega-angry', 'mega-flash');
  document.querySelector('.bar')?.classList.remove('mega-quake');
  robot.classList.add('mega-calm');   // er atmet aus und dampft ab
  if (rotorInfosOn()) say('Puh, ich habe mich wieder beruhigt.');
  rbMega.timers = [
    setTimeout(() => {   // Blitz: die zwei Hälften des kleinen Rotors fliegen von links und rechts zusammen
      rbHeadResize();
      robot.classList.remove('mega', 'mega-calm');
      robot.classList.add('mega-join', 'mega-flash');
      rbRipTear(robot);
      rbSound('buy');
    }, RB_BACK_BREATHE_MS),
    setTimeout(() => {   // wieder ganz: ein erleichtertes Federn
      rbMega.morphing = false;
      rbMegaEnd(false);
      robot.classList.add('mega-relief');
      setTimeout(() => robot.classList.remove('mega-relief'), 800);
    }, RB_BACK_BREATHE_MS + RB_BACK_JOIN_MS),
  ];
}
function rbMegaEnd(talk) {
  if (!rbMegaActive()) return;
  rbMega.leaving = false;
  $('robot').classList.remove('mega-calm', 'mega-join');
  rbMega.timers.forEach(clearTimeout);
  Object.assign(rbMega, {until: 0, next: 0, forced: false, wish: ''});
  if (rbMega.morphing) hideSay();   // abgebrochen: auch sein Wutspruch verschwindet
  rbMega.morphing = false;
  const robot = $('robot');
  rbRipClear(robot);
  if (robot.classList.contains('mega')) rbHeadResize();
  robot.classList.remove('mega', 'mega-flash', 'mega-flex', 'mega-push', 'mega-laugh');
  if (['flex', 'laugh', 'rage', 'leap'].includes(rbMotion.action?.name)) rbMotion.action = null;
  rbRage.until = 0;
  robot.classList.remove('mega-angry');
  document.querySelector('.bar')?.classList.remove('mega-quake');
  if (talk && rotorInfosOn()) say('Puh, ich habe mich wieder beruhigt.');
}
function rbMegaTick() {
  const robot = $('robot');
  if (rbMegaActive()) {
    if (!rotorOn() || !robot.classList.contains('run')) return rbMegaStop();   // Pause oder offline: sofort wieder klein
    if (rbMega.leaving) return;
    if (rbKeepStyle('mega', rbMega, true)) return;
    if (!rbMega.forced && !rotorMegaOn()) return rbMegaStop();
    if (Date.now() >= rbMega.until) rbMegaStop(true);
    return;
  }
  if (rbKeepStyle('mega', rbMega, false, rbSuperActive(), rbMegaStart)) return;
  if (!rotorMegaOn() || !rotorOn() || rbSuperActive() || rbStyle() === 'super' || rbStyle() === 'sms' || !robot.classList.contains('run')) { rbMega.next = 0; return; }
  rbMega.next ||= Date.now() + rbMegaGap();
  if (Date.now() >= rbMega.next && !rbBusy()) rbMegaStart();
}
setInterval(rbMegaTick, 1000);
/* ---------- Super-Rotor: sind die Märkte im Plus, kommt er cool und entspannt vorbei ----------
   Er besteht aus echten Einzelbildern, zwischen denen wie in einem Zeichentrickfilm gewechselt wird. [x, y, Breite, Höhe, Bild] */
const RB_SUPER_SPRITES = {
  pushUp: [-9.5, 35.52, 84.0, 38.98, RB_IMG + 'icons/rotor/super-pushUp.webp'],
  pushDown: [-14.78, 43.25, 89.28, 31.25, RB_IMG + 'icons/rotor/super-pushDown.webp'],
  fly: [-10.55, 15.85, 86.1, 49.65, RB_IMG + 'icons/rotor/super-fly.webp'],
  flex: [8.69, 2.52, 52.44, 71.98, RB_IMG + 'icons/rotor/super-flex.webp'],
  run1: [-6.05, 8.3, 65.64, 66.2, RB_IMG + 'icons/rotor/super-run1.webp'],
  run2: [-6.37, 7.18, 59.65, 67.32, RB_IMG + 'icons/rotor/super-run2.webp'],
  run3: [-6.96, 14.1, 69.38, 60.4, RB_IMG + 'icons/rotor/super-run3.webp'],
  run4: [-5.97, 6.62, 58.91, 67.88, RB_IMG + 'icons/rotor/super-run4.webp'],
  sideR: [-0.39, 11.18, 59.48, 63.32, RB_IMG + 'icons/rotor/super-sideR.webp'],
  halfR: [-1.4, 10.45, 60.76, 64.05, RB_IMG + 'icons/rotor/super-halfR.webp'],
  frontA: [0.35, 9.9, 58.56, 64.6, RB_IMG + 'icons/rotor/super-frontA.webp'],
  halfL: [4.93, 10.63, 61.67, 63.87, RB_IMG + 'icons/rotor/super-halfL.webp'],
  sideL: [6.52, 11.37, 60.57, 63.13, RB_IMG + 'icons/rotor/super-sideL.webp'],
  frontB: [2.46, 12.83, 60.21, 61.67, RB_IMG + 'icons/rotor/super-frontB.webp'],
  stand: [12.6, 2.5, 47.38, 72.0, RB_IMG + 'icons/rotor/super-stand.webp'],
};
const RB_SUPER_MINUTES = 3;
const rotorSuperOn = () => rotorSettings().super !== false;
const rbSuperMinutes = () => rbMinutes(rotorSettings().superMin, RB_SUPER_MINUTES);
const rbSuperSetMinutes = value => {
  rotorSet('superMin', value === '' ? null : Number(value));
  if (rbSuperActive() && Number.isFinite(rbSuper.until)) rbSuper.until = rbSuper.started + rbSuperMinutes() * 60000;
};
const rbSuper = {sms: false, until: 0, started: 0, forced: false, next: 0, cooldown: 0, move: null, queue: [], rest: 0, frame: '', popAt: 0, timers: [], raf: 0, sayAt: 0, button: '', arriving: false, leaving: false};
const rbSuperActive = () => rbSuper.until > 0;   // Super-Rotor oder SMS Rotor
const rbSmsActive = () => rbSuper.until > 0 && rbSuper.sms;
const rbSuperOnly = () => rbSuper.until > 0 && !rbSuper.sms;
const rotorSmsOn = () => rotorSettings().sms !== false;
const rbSuperHint = () => `Ist er an, kommt etwa alle 20 bis 40 Minuten der Super-Rotor für ${rbMinText(rbSuperMinutes())}: Er fliegt, tanzt, rennt, dreht sich, zeigt Muskeln und macht Liegestütze. Mit den Knöpfen unten probierst du es sofort aus.`;
/* Sprüche: ganz entspannt */
let rbSuperLast = '';
let rbSmsLast = '';
function rbSmsLine() {
  const lines = ['SMS Rotor ist online. Nachricht empfangen!', 'Kurz und knapp: Du bist super.', 'Ich bin schneller als jede Nachricht.', 'Hanteln, Laptop, Breakdance. Ich kann alles.',
    'Neue Nachricht: Heute wird ein guter Tag.', 'Erst Sport, dann Meditation. So bleibe ich cool.', 'Daumen hoch! Läuft bei dir.', 'Ich tippe schneller, als du lesen kannst.', 'Ommm … ganz ruhig. Alles im Fluss.'];
  const fresh = lines.filter(x => x !== rbSmsLast);
  return rbSmsLast = fresh[Math.floor(Math.random() * fresh.length)];
}
function rbSuperLine() {
  if (rbSuper.sms) return rbSmsLine();
  const h = new Date().getHours();
  const lines = ['Ganz entspannt. Von hier oben sieht alles gut aus.', 'Kein Stress, nur Aussicht.', 'Cool bleiben, ich hab alles im Blick.', 'Wer fliegt, sieht weiter.', 'Läuft bei mir. Ganz locker.',
    'Super-Rotor ist da. Alles wird gut.', 'Ich rette heute deine Laune.', 'Muskeln? Hab ich. Stress? Nö.', 'Einmal um die Welt und zurück. Kein Problem.',
    h < 11 ? 'Guten Morgen! Ich hab schon drei Runden gedreht.' : h < 18 ? 'Mittags fliegt es sich am schönsten.' : 'Abendflug. Die Lichter da unten sind toll.'];
  const fresh = lines.filter(x => x !== rbSuperLast);
  return rbSuperLast = fresh[Math.floor(Math.random() * fresh.length)];
}
function rbSuperRig(root) {
  let rig = root.querySelector('.rb-super');
  if (rig) return rig;
  root.querySelector('.rb-body').insertAdjacentHTML('afterend', `<g class="rb-super">
    <ellipse class="sr-shadow" cx="32.5" cy="74.5" rx="17" ry="2.2" fill="#000" opacity=".35"/>
    <g class="sr-fig">${Object.entries({...RB_SUPER_SPRITES, ...RB_SMS_SPRITES}).map(([name, [x, y, w, h, url]]) => `<image data-frame="${name}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" href="${url}" style="display:none"/>`).join('')}
      <g class="sr-logo" style="display:none"></g></g></g>`);
  // fliegt er nach links, wird das Flugbild gespiegelt. Die Buchstaben auf der Brust kommen dann ein zweites Mal richtig herum darüber
  const [x, y, w, h, url] = RB_SUPER_SPRITES.fly, lx = x + w * .617, ly = y + h * .548;
  root.querySelector('.sr-logo').innerHTML = `<clipPath id="rbSuperLogo"><ellipse cx="${lx}" cy="${ly}" rx="${w * .092}" ry="${h * .1}" transform="rotate(12 ${lx} ${ly})"/></clipPath>
    <g transform="translate(${2 * 32.5 - 2 * lx} 0)"><image clip-path="url(#rbSuperLogo)" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" href="${url}"/></g>`;
  return root.querySelector('.rb-super');
}
// ein Bild zeigen und die Figur stellen. pose: {frame, mirror, x, y, rot, sx, sy, sky, dir}
function rbSuperDraw(root, pose, now) {
  const rig = rbSuperRig(root);
  if (rbSuper.frame !== pose.frame || !rig.querySelector(`[data-frame="${pose.frame}"]`).style.display) {
    rig.querySelectorAll('[data-frame]').forEach(el => { el.style.display = el.dataset.frame === pose.frame ? 'inline' : 'none'; });
    if (rbSuper.frame !== pose.frame) rbSuper.popAt = now;
    rbSuper.frame = pose.frame;
  }
  // beim Bildwechsel ein ganz kurzes Nachgeben, so wirkt der Wechsel weich
  const pop = Math.max(0, 1 - (now - rbSuper.popAt) / 120) * (pose.frame.startsWith('run') || pose.frame === 'fly' ? 0 : .012);
  const mirror = pose.mirror ? -1 : 1, cy = pose.frame === 'fly' ? 48 : 74.5;
  rig.querySelector('.sr-fig').setAttribute('transform', `translate(${pose.x || 0} ${pose.y || 0}) rotate(${pose.rot || 0} 32.5 48) translate(32.5 ${cy}) scale(${mirror * (pose.sx ?? 1) * (1 + pop * .6)} ${(pose.sy ?? 1) * (1 - pop)}) translate(-32.5 ${-cy})`);
  const logo = rig.querySelector('.sr-logo');
  logo.style.display = pose.frame === 'fly' && pose.mirror ? 'inline' : 'none';
  if (logo.style.display === 'inline') logo.setAttribute('transform', `translate(32.5 0) scale(-1 1) translate(-32.5 0)`);
  const height = Math.max(0, -(pose.y || 0));
  const shadow = rig.querySelector('.sr-shadow');
  shadow.setAttribute('opacity', pose.frame.startsWith('push') ? .2 : Math.max(.06, .35 - height * .022));
  shadow.setAttribute('rx', pose.frame.startsWith('push') ? 38 : Math.max(8, 17 - height * .6));
}
const rbEase01 = v => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
// Die Bewegungen. u = Fortschritt 0..1, t = Sekunden seit Beginn. Jede liefert die Haltung
const RB_SUPER_MOVES = {   // ruhig und lässig: kein seitliches Wiegen, wenige Bildwechsel
  hover: {ms: 3000, pose: (u, t) => ({frame: 'stand', sy: 1 + .006 * Math.sin(t * 1.6)})},   // steht fest, atmet nur
  fly: {ms: 6000, travel: true, speed: 55, extra: 2000, pose: (u, t, m) => {   // einmal hinüberfliegen und dort bleiben
    if (u < .13) return {frame: 'frontB', sy: 1 - .07 * rbEase01(u / .13), sx: 1 + .035 * rbEase01(u / .13)};   // in die Knie
    if (u > .86) { const k = (u - .86) / .14; return {frame: k < .5 ? 'frontB' : 'stand', sy: .93 + .07 * rbEase01(k), sx: 1.035 - .035 * rbEase01(k), travel: 1}; }   // weich landen
    const go = (u - .13) / .73, up = rbEase01(go / .18) * (1 - rbEase01((go - .82) / .18));
    // gerade und gleichmäßig; nur beim Abheben und Landen ist er etwas geneigt
    return {frame: 'fly', mirror: m.dir < 0, y: -3 * up + 3 * (1 - up), rot: -m.dir * (1 - up) * 10, sx: .92, sy: .92, travel: rbEase01(go)};
  }},
  run: {ms: 6000, travel: true, speed: 34, extra: 600, pose: (u, t, m) => {   // gemächlich hinüberlaufen und dort stehen bleiben
    if (u > .94) return {frame: 'stand', travel: 1};
    return {frame: 'run' + (Math.floor(t * 4.5) % 4 + 1), mirror: m.dir < 0, y: -.6 * Math.abs(Math.sin(t * 4.5 * Math.PI / 2)), travel: u / .94};
  }},
  turn: {ms: 9000, pose: u => {   // dreht sich in Ruhe einmal zur einen und zur anderen Seite
    const order = ['frontA', 'halfR', 'sideR', 'halfR', 'frontA', 'halfL', 'sideL', 'halfL', 'frontA'];
    return {frame: order[Math.min(order.length - 1, Math.floor(u * order.length))]};
  }},
  dance: {ms: 12000, music: 'dance', pose: (u, t) => {   // alle 1,5 Sekunden eine neue Figur mit einem kleinen Federn
    const beat = t / 1.5, n = Math.floor(beat), part = beat - n;
    const steps = ['halfL', 'frontB', 'halfR', 'frontB', 'flex', 'frontA', 'flex', 'stand'];
    const hop = part < .3 ? Math.sin(Math.PI * part / .3) : 0, land = part > .3 && part < .45 ? 1 - (part - .3) / .15 : 0;
    return {frame: steps[n % steps.length], y: -1.8 * hop, sy: 1 - .022 * land, sx: 1 + .015 * land};
  }},
  flex: {ms: 4800, pose: (u, t) => { const pump = (1 - Math.cos(t * 2.6)) / 2 * rbEase01(u / .12); return {frame: 'flex', sx: 1 + .02 * pump, sy: 1 + .01 * pump}; }},
  pushups: {ms: 8200, pose: (u, t) => {
    if (u < .06 || u > .94) return {frame: 'frontB', sy: .94, sx: 1.02};
    return {frame: Math.floor((t - .5) / 1.15) % 2 === 1 ? 'pushDown' : 'pushUp', sx: .96, sy: .96};
  }},
  cool: {ms: 5000, pose: u => { const lift = rbEase01(u / .2) * (1 - rbEase01((u - .8) / .2)); return {frame: 'stand', sx: 1 + .02 * lift, sy: 1 + .02 * lift}; }},   // richtet sich stolz auf, bleibt am Boden
};
// immer abwechselnd: ein Weg (nur hin), dort eine Pose und ein Spruch
const RB_SUPER_SHOW = ['fly', 'flex', 'run', 'cool', 'dance', 'fly', 'turn', 'run', 'pushups'];

/* ---------- SMS Rotor: Pauls eigener Roboter (weiß-schwarz, blaues Gesicht, „SMS“ auf der Brust). Nutzt den Ablauf des Super-Rotors ---------- */
const RB_SMS_BOX = {   // [x, y, Breite, Höhe] im Rotor-Bild, Boden bei 74.5
  zenm1: [4.61, 2.5, 52.8, 72.0], zenm2: [3.49, 4.42, 57.92, 69.92], zenm3: [2.53, 8.26, 59.2, 66.24], zenm4: [0.29, 9.7, 64.8, 62.56], zenm5: [2.21, 4.74, 61.28, 60.16], zenm6: [5.73, 4.1, 56.32, 58.08],
  run1: [4.6, 4.65, 54.82, 69.7], run2: [6.88, 2.83, 52.84, 67.11], run3: [1.11, 1.61, 62.41, 65.9], run4: [3.54, 4.2, 55.88, 69.39], run5: [3.38, 4.5, 59.37, 69.7], run6: [5.05, 4.5, 55.57, 70.0],
  push1: [7.98, 28.5, 49.23, 46.0], push2: [7.77, 35.29, 49.34, 39.21], push3: [7.77, 42.94, 49.66, 31.56], push4: [7.66, 36.69, 49.56, 37.7], push5: [7.77, 31.19, 49.34, 43.2], push6: [7.88, 28.39, 49.23, 46.0],
  dance: [5.22, 2.5, 54.57, 72], jump: [4.72, 6, 55.55, 64], gym: [1.39, 8.5, 62.21, 66], break: [-1.05, 4.5, 67.11, 70], zen: [4.7, 16, 55.59, 56], laptop: [3.51, 22.5, 57.97, 52], thumb: [0.49, 2.5, 64.03, 72],
};
const RB_SMS_SPRITES = Object.fromEntries(Object.entries(RB_SMS_BOX).map(([name, box]) => ['sms-' + name, [...box, RB_IMG + 'icons/rotor/sms-' + name + '.webp']]));
const RB_SMS_MOVES = {
  hover: {ms: 3000, pose: (u, t) => ({frame: 'sms-zenm1', sy: 1 + .006 * Math.sin(t * 1.6)})},   // steht, atmet
  run: {ms: 6000, travel: true, speed: 40, extra: 600, pose: (u, t, m) => {   // läuft hinüber (6 Bilder aus Pauls Lauf-GIF)
    if (u > .94) return {frame: 'sms-zenm1', travel: 1};
    return {frame: 'sms-run' + (Math.floor(t * 7) % 6 + 1), mirror: m.dir < 0, travel: u / .94};
  }},
  fly: {ms: 6000, travel: true, speed: 48, extra: 1200, pose: (u, t, m) => {   // springt in großen Sätzen hinüber
    if (u < .1 || u > .92) return {frame: 'sms-zenm2', travel: u < .1 ? 0 : 1};
    const go = (u - .1) / .82, hop = Math.abs(Math.sin(go * Math.PI * 3));
    return {frame: hop > .35 ? 'sms-jump' : 'sms-zenm2', mirror: m.dir < 0, y: -9 * hop, travel: go};
  }},
  zen: {ms: 9000, pose: (u, t) => {   // setzt sich hin, schwebt und meditiert, steht wieder auf (Pauls Meditations-GIF)
    const order = ['zenm1', 'zenm2', 'zenm3', 'zenm4', 'zenm5', 'zenm6'];
    if (u < .18) return {frame: 'sms-' + order[Math.min(5, Math.floor(u / .18 * 6))]};
    if (u > .86) return {frame: 'sms-' + order[Math.max(0, 5 - Math.floor((u - .86) / .14 * 6))]};
    return {frame: Math.floor(t * 1.2) % 3 ? 'sms-zenm6' : 'sms-zen', y: -2 - 1.5 * Math.sin(t * 1.4)};
  }},
  dance: {ms: 12000, music: 'dance', pose: (u, t) => {   // tanzt: alle 1,2 Sekunden eine neue Figur
    const beat = t / 1.2, n = Math.floor(beat), part = beat - n;
    const steps = ['dance', 'jump', 'dance', 'break', 'thumb', 'dance', 'jump', 'break'];
    const hop = part < .3 ? Math.sin(Math.PI * part / .3) : 0;
    return {frame: 'sms-' + steps[n % steps.length], mirror: n % 4 === 2, y: -1.6 * hop};
  }},
  flex: {ms: 5200, pose: (u, t) => { const pump = (1 - Math.cos(t * 3)) / 2; return {frame: 'sms-gym', sy: 1 - .025 * pump, sx: 1 + .015 * pump}; }},   // Hanteln stemmen
  pushups: {ms: 8400, pose: (u, t) => {   // Liegestütze (Pauls GIF, 6 Bilder hin und her)
    if (u < .05 || u > .95) return {frame: 'sms-zenm2'};
    const k = Math.floor(t * 6) % 10, i = k < 6 ? k + 1 : 11 - k;
    return {frame: 'sms-push' + Math.min(6, Math.max(1, i))};
  }},
  laptop: {ms: 7000, pose: (u, t) => ({frame: 'sms-laptop', sy: 1 + .004 * Math.sin(t * 6)})},   // schreibt eine SMS
  cool: {ms: 4200, pose: u => { const lift = rbEase01(u / .2) * (1 - rbEase01((u - .8) / .2)); return {frame: 'sms-thumb', sx: 1 + .02 * lift, sy: 1 + .02 * lift}; }},   // Daumen hoch
  turn: {ms: 5000, pose: (u, t) => ({frame: 'sms-break', mirror: Math.floor(t * 1.2) % 2 === 1})},   // Breakdance
};
const RB_SMS_SHOW = ['run', 'cool', 'fly', 'dance', 'run', 'laptop', 'fly', 'flex', 'run', 'zen', 'pushups', 'turn'];
const rbSuperMoves = () => rbSuper.sms ? RB_SMS_MOVES : RB_SUPER_MOVES;
const rbSuperShowList = () => rbSuper.sms ? RB_SMS_SHOW : RB_SUPER_SHOW;
const rbSuperPose = name => rbSuper.sms ? {flex: 'sms-thumb', stand: 'sms-zenm1'}[name] || name : name;
function rbSuperBegin(name, now) {
  const robot = $('robot'), def = rbSuperMoves()[name], room = robotRoom(), at = rbMotion.x;
  // Ziele der Reihe nach: von seinem Platz ganz nach links, dann in die Mitte, dann zurück. Immer nur ein Weg
  const to = at > -room * .25 ? -room : at < -room * .75 ? -room / 2 : 0;
  const far = Math.abs(to - at);
  rbSuper.move = {name, start: now, ms: def.travel ? def.extra + Math.max(900, far / def.speed * 1000) : def.ms, from: at, to: def.travel ? to : at, dir: to > at ? 1 : -1};
  if (def.music && !rbChatting()) rbMusicFor('dance');
  robot.dataset.superMove = name;
}
// angekommen oder fertig: kurz Ruhe. Nach einem Weg sagt er gleich etwas, kurz darauf folgt eine Pose
function rbSuperDone(now) {
  const travelled = rbSuperMoves()[rbSuper.move.name].travel;
  rbSuper.move = null;
  rbSuper.rest = now + (travelled ? 2200 : 7000 + Math.random() * 2000);
  if (travelled && rotorInfosOn() && !rbTalking() && !rbChatting()) { say(rbSuperLine()); rbSuper.sayAt = Date.now() + 16000 + Math.random() * 9000; }
  if (rbSong?.name === 'dance') rbMusicStop();
  delete $('robot').dataset.superMove;
}
function rbSuperFrame() {
  if (!rbSuperActive()) return;
  rbSuper.raf = requestAnimationFrame(rbSuperFrame);
  const robot = $('robot'), now = performance.now();
  if (!robot.classList.contains('super') || rbSuper.arriving) return;
  const calm = rbChatting() || quickOpen();   // beim Chatten und im Menü bleibt er ruhig bei dir
  if (calm || rbStill.matches) rbSuper.move = null;
  if (rbSuper.move && now - rbSuper.move.start >= rbSuper.move.ms) rbSuperDone(now);
  if (!rbSuper.move && !$('robotSay').hidden && rbSuper.rest) rbSuper.rest = Math.max(rbSuper.rest, now + 1500);   // erst ausreden
  if (!rbSuper.move && !calm && !rbStill.matches && now >= rbSuper.rest) {
    if (!rbSuper.queue.length) rbSuper.queue = [...rbSuperShowList()];
    rbSuperBegin(rbSuper.queue.shift(), now);
  }
  const move = rbSuper.move, def = rbSuperMoves()[move ? move.name : 'hover'];
  const u = move ? Math.min(1, (now - move.start) / move.ms) : 0, t = move ? (now - move.start) / 1000 : now / 1000;
  const pose = rbStill.matches ? {frame: rbSuperPose('stand')} : def.pose(u, t, move || {dir: 1});
  if (move && def.travel && pose.travel != null) rbMotion.x = Math.min(0, Math.max(-robotRoom(), move.from + (move.to - move.from) * pose.travel));
  rbSuperDraw(robot, pose, now);
  robot.style.transform = `translateX(${rbMotion.x}px)`;
}
// eine Bewegung sofort zeigen; ist er noch klein, verwandelt er sich zuerst
function rbSuperShow(name) {
  if (rbSmsActive()) { rbSuperEnd(false); }   // vom SMS Rotor direkt zum Super-Rotor
  if (!rbSuperActive()) return rbSuperStart(true, name);
  if (rbSuper.arriving) { rbSuper.button = name; return true; }
  rbSuper.rest = 0; rbSuper.queue = [name, ...rbSuper.queue.filter(x => x !== name)]; rbSuper.move = null;
  return true;
}
// SMS Rotor: eine Bewegung sofort zeigen; ist er noch klein (oder Super-Rotor), verwandelt er sich zuerst
function rbSmsShow(name = '') {
  if (rbSuperOnly()) rbSuperEnd(false);
  if (!rbSmsActive()) return rbSmsStart(true, name);
  if (!RB_SMS_MOVES[name]) return true;
  if (rbSuper.arriving) { rbSuper.button = name; return true; }
  rbSuper.rest = 0; rbSuper.queue = [name, ...rbSuper.queue.filter(x => x !== name)]; rbSuper.move = null;
  return true;
}
const rbSmsStart = (forced = false, pose = '') => rbSuperStart(forced, pose, true);
function rbSuperStart(forced = false, pose = '', sms = false) {
  const robot = $('robot');
  if (rbSuperActive() || !rotorOn() || !robot.classList.contains('run')) return false;
  rbSuper.sms = !!sms;
  robot.classList.toggle('sms', rbSuper.sms);
  if (rbMegaActive()) { if (!forced) return false; rbMegaStop(); }
  Object.assign(rbSuper, {until: Date.now() + rbSuperMinutes() * 60000, started: Date.now(), forced, next: 0, move: null, queue: [], rest: 0, frame: '', button: pose, arriving: true, sayAt: Date.now() + 16000});
  clearTimeout(sayTimer); hideSay(); rbHush();
  if (rbTrip.k || rbTrip.goal) endDepotTrip(robot);
  rbMotion.action = rbMotion.walk = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = rbMotion.turn = rbMotion.talk = 0;
  rbMotion.napAt = Math.max(rbMotion.napAt || 0, performance.now() + rbSuperMinutes() * 60000 + 60000);
  rbSuperRig(robot);
  const arrive = () => {   // er schwebt von oben herein, landet und stellt sich vor
    rbHeadResize();
    robot.classList.remove('sr-charge');
    robot.classList.add('super', 'sr-burst');
    rbSuper.frame = '';
    rbSuperDraw(robot, {frame: rbSuperPose('flex')}, performance.now());   // sofort in Pose: Bizeps bzw. Daumen hoch
    if (rotorInfosOn()) say(rbSuper.sms ? 'Ich bin SMS Rotor! 📱' : 'Ich bin Super-Rotor!');
    rbSuper.timers.push(setTimeout(() => {
      if (!rbSuperActive()) return;
      rbSuper.arriving = false; rbSuper.rest = rbSuper.button ? 0 : performance.now() + 5000;
      const show = rbSuperShowList();
      rbSuper.queue = rbSuper.button ? [rbSuper.button, ...show.filter(x => x !== rbSuper.button)] : [...show];
    }, 3600));
  };
  cancelAnimationFrame(rbSuper.raf);
  rbSuper.raf = requestAnimationFrame(rbSuperFrame);
  if (rbStill.matches) arrive();
  else {
    robot.classList.add('sr-charge');
    if (rotorInfosOn()) say(rbSuper.sms ? 'Neue Nachricht … SMS Rotor kommt!' : 'Zeit zu glänzen!');
    rbSound('buy');
    rbSuper.timers = [setTimeout(arrive, 1700), setTimeout(() => robot.classList.remove('sr-burst'), 2900)];
  }
  return true;
}
// Zum Abschied zeigt er noch einmal seine Muskeln, leuchtet auf, und mit einem Blitz landet der kleine Rotor wieder an seinem Platz
function rbSuperStop(talk = false) {
  if (!rbSuperActive()) return;
  if (!talk) return rbSuperEnd(false);
  if (rbSuper.leaving) return;
  const robot = $('robot');
  if (!robot.classList.contains('run') || !robot.classList.contains('super') || rbStill.matches) return rbSuperEnd(true);
  rbSuper.timers.forEach(clearTimeout);
  cancelAnimationFrame(rbSuper.raf);
  rbSuper.leaving = true;
  rbSuper.move = null; rbSuper.queue = [];
  clearTimeout(sayTimer); hideSay(); rbHush();
  if (rbSong?.name === 'dance') rbMusicStop();
  robot.classList.remove('sr-burst');
  rbSuperDraw(robot, {frame: rbSuperPose('flex')}, performance.now());
  if (rotorInfosOn()) say(rbSuper.sms ? 'SMS Rotor meldet sich ab. Bis bald! 📱' : 'War mir ein Vergnügen. Bis bald!');
  rbSuper.timers = [
    setTimeout(() => robot.classList.add('sr-leave'), 900),   // er beginnt zu leuchten
    setTimeout(() => {
      rbHeadResize();
      robot.classList.remove('super', 'sr-leave');
      robot.classList.add('sr-return');
      rbSound('buy');
      rbSuper.leaving = false;
      rbSuperEnd(false);
      setTimeout(() => robot.classList.remove('sr-return'), 1200);
    }, 2300),
  ];
}
function rbSuperEnd(talk) {
  if (!rbSuperActive()) return;
  rbSuper.leaving = false;
  $('robot').classList.remove('sr-leave');
  rbSuper.timers.forEach(clearTimeout);
  cancelAnimationFrame(rbSuper.raf);
  Object.assign(rbSuper, {until: 0, next: 0, forced: false, move: null, queue: [], arriving: false, button: '', cooldown: Date.now() + 900000 + Math.random() * 900000});
  const robot = $('robot');
  if (robot.classList.contains('super')) rbHeadResize();
  robot.classList.remove('super', 'sms', 'sr-charge', 'sr-burst');
  delete robot.dataset.superMove;
  rbSuper.sms = false;
  if (rbSong?.name === 'dance') rbMusicStop();
  if (talk && rotorInfosOn()) say('War mir ein Vergnügen. Bis bald!');
}
function rbSuperTick() {
  const robot = $('robot');
  if (rbSuperActive()) {
    if (!rotorOn() || !robot.classList.contains('run')) return rbSuperStop();
    if (rbSuper.leaving) return;
    if (!rbKeepStyle(rbSuper.sms ? 'sms' : 'super', rbSuper, true)) {
    if (!rbSuper.forced && !(rbSuper.sms ? rotorSmsOn() : rotorSuperOn())) return rbSuperStop();
    if (Date.now() >= rbSuper.until) return rbSuperStop(true);
    }
    // ab und zu ein entspannter Spruch
    if (!rbSuper.arriving && Date.now() >= rbSuper.sayAt && $('robotSay').hidden && !rbTalking() && !rbChatting() && !quickOpen()) {
      rbSuper.sayAt = Date.now() + 14000 + Math.random() * 9000;
      if (rotorInfosOn()) say(rbSuperLine());
    }
    return;
  }
  if (rbKeepStyle('super', rbSuper, false, rbMegaActive(), rbSuperStart)) return;
  if (rbKeepStyle('sms', rbSuper, false, rbMegaActive(), rbSmsStart)) return;
  const superOn = rotorSuperOn(), smsOn = rotorSmsOn();
  if ((!superOn && !smsOn) || !rotorOn() || rbMegaActive() || rbStyle() === 'mega' || !robot.classList.contains('run')) { rbSuper.next = 0; return; }
  rbSuper.next ||= Math.max(Date.now() + 1200000 + Math.random() * 1200000, rbSuper.cooldown);   // alle 20 bis 40 Minuten
  // wer kommt? Sind beide an, abwechselnd zufällig
  if (Date.now() >= rbSuper.next && !rbBusy()) rbSuperStart(false, '', smsOn && (!superOn || Math.random() < .5));
}
setInterval(rbSuperTick, 1000);
drawLook();   // gleich beim Start im gewählten Aussehen
