/* G04ChatBot – Rotor: Haltung, Gehen und Bewegungen.
   Übernommen aus G04TradingBot (der kleine Rotor), ohne Trading-Teile.
   Benötigt rotor-env.js (Andockstellen) und rotor.js (Sprechblase, Sprüche, Einstellungen). */
/* Bewegungen: Die Haltung jedes Körperteils wird für jedes Bild berechnet, dadurch gleiten alle Übergänge.
   Er läuft frei am unteren Bildschirmrand entlang; die Schritte richten sich nach der Strecke, damit die Füße nicht rutschen. */
const rbEase = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const rbSmooth = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const RB_ACTIONS = {wave: 4200, jump: 2500, dance: 20000, groove: 5200, disco: 5200, sway: 5200, twist: 5200, robot: 5600, spin: 4600, look: 5800, clap: 3800, thumbs: 3600,
  bow: 3600, leap: 2300, rage: 5600, flex: 4800, laugh: 4600, stretch: 4200, squats: 5600, kick: 3200, salute: 3200, think: 5600, coin: 4600, sit: 7500, nap: 60000, jacks: 5600, sidebend: 5800, pushups: 11000};
const RB_HOP_MS = 1300, RB_HOP_PX = 55;   // Dauer und Weite eines Sprungs
const RB_SPEED = 20, RB_SAD_SPEED = 12, RB_STEP = 12;   // Pixel pro Sekunde, Schrittlänge in Pixeln
// Gehen: kurz anlaufen, gleichmäßig weitergehen, weich stehen bleiben
const rbGait = u => { const r = .16, k = 1 / (1 - r); return u < r ? k * u * u / (2 * r) : u > 1 - r ? 1 - k * (1 - u) ** 2 / (2 * r) : k * (u - r / 2); };
const rbMotion = {queue: [], talk: 0, x: 0, walk: null, action: null, next: 0, happy: 0, sad: 0, last: 0, turn: 0, face: 0};
const RB_TURN_MS = 900, RB_LOOK_LEFT = -58, RB_LOOK_RIGHT = 40;
const RB_MOON_STEP = 15, RB_MOON_SPEED = 23, RB_MOON_MAX = 240, RB_MOON_HEEL = 36;   // Länge je Gleitschritt bei 58 px Breite, Tempo, höchste Strecke, Fersenwinkel
const rbMoonStep = () => RB_MOON_STEP * ($('robot').offsetWidth || 58) / 58;   // am Handy ist er kleiner, die Schritte auch

// Haltung aus Uhrzeit (s), Stimmung, laufender Aktion {name, p 0..1} und Gang {phase, w 0..1, dir -1|1}
const RB_MOVES = ['groove', 'disco', 'sway', 'twist', 'robot'];
const rbChoreo = () => RB_MOVES.map(m => [Math.random(), m]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(x => x[1]);
function robotPose(t, happy, sad, action, walk) {
  if (action?.name === 'dance') {   // jeder Move blendet am Anfang und Ende weich ein und aus
    const order = action.order || RB_MOVES, part = Math.min(3.999, action.p * 4);
    return robotPose(t, happy, sad, {name: order[Math.floor(part)], p: part % 1}, walk);
  }
  const slow = 1 - .45 * sad, s = Math.sin, tt = t * slow;
  const q = {bx: 0, by: 0, br: 0, sx: 1, sy: 1, uy: s(tt * 2.2) * .4, hr: s(tt * .6) * .7, hy: 0, face: 0,
             al: s(tt * 2.2 + 1) * 1.2, ar: s(tt * 2.2 + 2.4) * 1.2, ax: 0, ay: 0, ll: 0, lly: 0, lr: 0, lry: 0,
             wl: s(tt * 1.1) * 1.5, wr: s(tt * 1.1 + 2) * 1.8, tb: 0, open: 0, finger: 0, sit: 0, coin: 0, cy: 0, cs: 1, quest: 0, mouth: 0, jack: 0, jackR: 0, jackOn: 0, stomp: 0, fume: 0, rage: 0, leap: 0, flex: 0, pump: 0, laugh: 0, chuckle: 0, sway: 0, sleep: 0, lie: 0, breath: 0, push: 0, yaw: 0, lean: 0, gw: 0, gp: 0, gf: 1, gm: 1, moon: 0};
  // Stimmung: traurig mit hängendem Kopf und Armen, fröhlich federnd
  q.al -= 36;   // Ruhehaltung: die linke Hand hängt locker unten wie die rechte
  q.hr += 7 * sad; q.hy += 2.4 * sad; q.al -= 9 * sad; q.ar += 9 * sad; q.uy += 1.2 * sad;
  q.uy -= Math.abs(s(t * 3.2)) * 1.3 * happy; q.al += Math.max(0, s(t * 1.9)) * 24 * happy; q.ar -= Math.max(0, -s(t * 1.9)) * 18 * happy;
  if (walk && walk.w > 0) {
    const w = walk.w, a = walk.phase;
    q.gw = w; q.gp = a; q.gf = walk.face; q.gm = walk.face === walk.dir ? 1 : -1;
    q.moon = walk.moon ? 1 : 0;
    q.by *= 1 - w; q.br *= 1 - w; q.bx *= 1 - w;
    q.uy += (-3.6 - .9 * Math.cos(2 * (a - .6 * Math.PI))) * w;   // aufgerichtet, damit man die Beine sieht   // federt: oben, wenn das Standbein senkrecht ist
    q.lean = walk.face * 3.2 * w; q.hr += (walk.face * 1.2 + s(2 * a) * .7) * w;
    if (walk.moon) {   // Moonwalk: kein Wippen, leicht nach vorn gelehnt, der Kopf nickt im Takt
      q.uy += (.9 * Math.cos(2 * (a - .6 * Math.PI)) + 1.5) * w;
      q.lean = walk.face * 7 * w; q.hr += walk.face * (2.5 + 2.2 * s(a * 2)) * w; q.hy += (.5 + .5 * s(a * 2)) * w;
    }
  }
  if (action) {
    const p = action.p, env = rbSmooth(0, .16, p) * (1 - rbSmooth(.84, 1, p));
    if (action.name === 'talk') {   // beim Reden: nicken, mit der Hand erklären, Mund bewegt sich
      const m = t * 11;
      q.mouth = .35 + Math.abs(s(m) * s(m * .37 + 1)) * .9; q.hr += s(t * 3.1) * 4; q.hy += Math.abs(s(t * 3.1)) * .8; q.face *= .3; q.br *= .3;
      q.ar += -48 + s(t * 2.6) * 24; q.ax += 2.5; q.wr += s(t * 5.2) * 18; q.open = 1; q.finger = s(t * 4) * 5; q.al += s(t * 1.8) * 8;
    } else if (action.name === 'flex') {   // Muskeln zeigen (als Mega-Rotor mit eigenem Bild)
      q.flex = env; q.pump = Math.abs(s(p * Math.PI * 5)) * env; q.al += env * 80; q.ar -= env * 80; q.br *= 1 - env; q.face *= 1 - env;
    } else if (action.name === 'laugh') {   // Lachen (als Mega-Rotor mit eigenem Bild)
      q.laugh = env; q.chuckle = s(p * Math.PI * 22) * env; q.sway = s(p * Math.PI * 5) * env; q.br *= 1 - env; q.face *= 1 - env;
    } else if (action.name === 'rage') {   // Wut: ausholen, Fäuste hoch, stampfen, tief in die Knie, Sprung, harter Aufschlag
      const windup = rbSmoother(p / RB_RAGE.up) * (p < RB_RAGE.up ? 1 : 0), stomp = rbRageStomp(p);
      const since = p - RB_RAGE.land, landed = since < 0 ? 0 : rbBounce(since, 17, 46) * (1 - rbSmooth(.9, .97, p));
      const rise = since < 0 ? 0 : 1 - rbSmooth(.07, .17, since);   // nach dem Aufschlag bleibt er kurz unten und richtet sich auf
      q.rage = p; q.br *= 1 - env; q.face *= 1 - env;
      // Ausholen: er duckt sich, zieht die Schultern hoch und zittert
      q.uy += windup * 6; q.sy -= windup * .06; q.sx += windup * .045; q.hy += windup * 4; q.al += windup * 14; q.ar -= windup * 14;
      // Aufschlag mit den Fäusten nach unten
      q.sy -= landed * .15; q.sx += landed * .1; q.uy += rise * 6 + landed * 3; q.ll += rise * 17; q.lr -= rise * 17;
      q.al += rise * 22; q.ar -= rise * 22; q.hy += rise * 4 + landed * 3; q.hr += landed * 6;
      q.mouth = (.45 + .6 * Math.abs(s(t * 7))) * env; q.fume = env;
      q.stomp = Math.max(0, stomp.hit, since >= 0 && since < .1 ? 1 - since / .1 : 0);
    } else if (action.name === 'leap') {   // Wutsprung auf die andere Seite
      const landed = p - RB_LEAP_TO;
      q.leap = Math.max(.0001, p); q.br *= 1 - env; q.face *= 1 - env;
      q.fume = rbSmooth(0, .15, p) * (1 - rbSmooth(.84, .98, p));
      q.stomp = landed >= 0 && landed < .13 ? 1 - landed / .13 : 0;
    } else if (action.name === 'bow') {
      const b = rbSmooth(.12, .38, p) * (1 - rbSmooth(.68, .9, p));
      q.uy += b * 6; q.hy += b * 6.5; q.hr += b * 3; q.sy -= b * .05; q.al += b * -18; q.ar += b * 30; q.wl += b * -20; q.br -= b * 3;
    } else if (action.name === 'stretch') {
      q.al += (62 + s(p * Math.PI * 6) * 6 - q.al) * env; q.ar += env * (-112 - s(p * Math.PI * 6) * 6); q.ax += env * 4; q.ay -= env * 4;
      q.sy += env * .07; q.sx -= env * .03; q.uy -= env * 2; q.hr += s(p * Math.PI * 4) * 6 * env; q.open = env > .5 ? 1 : 0; q.finger = s(p * Math.PI * 8) * 8 * env;
    } else if (action.name === 'squats') {
      const d = (1 - Math.cos(p * Math.PI * 6)) / 2 * env;   // drei Kniebeugen
      q.uy += d * 8; q.sy -= d * .07; q.sx += d * .05; q.al += (-148 * d) + (-10 * env); q.ar += d * 52; q.ll += d * 17; q.lr -= d * 17;
    } else if (action.name === 'kick') {
      const wind = s(Math.PI * rbSmooth(.12, .42, p)), hit = s(Math.PI * rbSmooth(.4, .78, p));
      q.lr += wind * 22 - hit * 62; q.lry -= hit * 3; q.br += hit * 7 - wind * 5; q.al += hit * 48; q.ar -= hit * 34; q.by -= hit * 2.5; q.face += env * 2.5;
    } else if (action.name === 'salute') {
      q.ar += env * -104; q.ax += env * 4.5; q.ay -= env * 5; q.wr += env * -26; q.open = env > .4 ? 1 : 0; q.sy += env * .03; q.br *= 1 - env; q.hr -= env * 2;
    } else if (action.name === 'think') {
      q.al += (-128 - q.al) * env; q.wl += env * (34 + s(p * Math.PI * 12) * 10); q.hr += env * (-11 + s(p * Math.PI * 3) * 3);
      q.face += env * s(p * Math.PI * 2.5) * 3.5; q.quest = p > .2 && p < .85 ? 1 : 0; q.lry -= Math.max(0, s(p * Math.PI * 14)) * 1.6 * env;
    } else if (action.name === 'coin') {   // wirft eine Münze hoch und schaut ihr nach
      const fly = p > .14 && p < .86 ? s(Math.PI * ((p - .14) / .36 % 1)) : 0;
      q.coin = env > .3 ? 1 : 0; q.cy = -fly * 30; q.cs = Math.cos(p * Math.PI * 22);
      q.ar += env * (-52 - fly * 22); q.ax += env * 3; q.hr -= fly * 11 * env; q.hy -= fly * 1.5; q.face += env * 3.5; q.open = env > .4 && fly > .25 ? 1 : 0;
    } else if (action.name === 'sit') {   // kurze Rast im Sitzen
      const d = rbSmooth(0, .14, p) * (1 - rbSmooth(.86, 1, p));
      q.sit = d > .55 ? 1 : 0; q.uy += d * 8; q.hr += s(p * Math.PI * 4) * 5 * d; q.al += d * -6; q.face += s(p * Math.PI * 3) * 3 * d; q.br *= 1 - d;
    } else if (action.name === 'nap') {
      const down = rbSmooth(0, .035, p) * (1 - rbSmooth(.915, .945, p));
      const lie = action.flat ? rbSmooth(.05, .072, p) * (1 - rbSmooth(.888, .91, p)) : 0;
      const rest = Math.max(down, lie), calm = 1 - rest * .9;
      q.sit = down > .55 ? 1 : 0;
      q.br *= calm; q.bx *= calm; q.by *= calm;
      q.uy = q.uy * calm + down * 8;
      q.breath = s(t * 1.5);
      q.hr = q.hr * calm + 7 * down * (1 - lie * .5); q.face *= calm; q.wl *= calm; q.wr *= calm;
      q.al = q.al * (1 - lie * .35) - 6 * down; q.ar *= calm;
      q.sx *= 1 + s(t * 1.5) * .018 * rest; q.sy *= 1 - s(t * 1.5) * .012 * rest;   // ruhiger Atem
      q.sleep = p > .05 && p < .9 ? 1 : 0; q.lie = lie;
      const wake = rbSmooth(.945, .962, p) * (1 - rbSmooth(.985, 1, p));            // zum Schluss strecken
      q.al += (62 - q.al) * wake; q.ar -= 108 * wake; q.ax += 4 * wake; q.ay -= 4 * wake; q.sy += .06 * wake;
    } else if (action.name === 'pushups') {   // seitlich zu sehen: runter in den Stütz, fünf Liegestütze, wieder hoch
      const turn = rbSmooth(0, .07, p) * (1 - rbSmooth(.93, 1, p)), lie = rbSmooth(.07, .17, p) * (1 - rbSmooth(.84, .93, p));
      const reps = rbSmooth(.18, .2, p) * (1 - rbSmooth(.81, .83, p)), dip = (1 - Math.cos(2 * Math.PI * 5 * Math.min(1, Math.max(0, (p - .18) / .65)))) / 2 * reps;
      const calm = 1 - lie;
      q.yaw = RB_LOOK_LEFT * turn; q.br = q.br * calm - lie * (RB_PUSH_UP + 15 * dip); q.bx = 8 * lie; q.by = -7 * lie;
      q.uy *= calm; q.hr = q.hr * calm + 34 * lie - 7 * dip; q.hy -= 2.5 * lie; q.face *= calm; q.push = lie;
    } else if (action.name === 'jacks') {   // Hampelmann: Arme außen am Kopf vorbei nach oben, Beine weit auseinander
      const o = (1 - Math.cos(p * Math.PI * 12)) / 2 * env;
      q.jackOn = env > .5 ? 1 : 0; q.jack = o; q.jackR = o;
      q.ll += o * 38; q.lr -= o * 38; q.lly -= o * 1.2; q.lry -= o * 1.2; q.uy += o * 1.2;
      q.by -= Math.abs(s(p * Math.PI * 12)) * 5.5 * env; q.br *= 1 - env; q.hr *= 1 - env * .8; q.face *= 1 - env;
    } else if (action.name === 'disco') {   // abwechselnd ein Arm schräg nach oben, die Hüfte geht mit
      const beat = p * Math.PI * 9, u = .5 + .5 * Math.tanh(2.6 * s(beat));
      q.jackOn = env > .5 ? 1 : 0; q.jack = .04 + .96 * u; q.jackR = .04 + .96 * (1 - u);
      q.bx += (u - .5) * 6 * env; q.br += (u - .5) * 9 * env; q.hr -= (u - .5) * 13 * env; q.face += (.5 - u) * 4 * env;
      q.ll += (1 - u) * 16 * env; q.lr -= u * 16 * env; q.by -= Math.abs(s(beat * 2)) * 2.4 * env;
    } else if (action.name === 'sway') {   // beide Arme oben, hin und her schwenken
      const beat = p * Math.PI * 7, side = s(beat);
      q.jackOn = env > .5 ? 1 : 0; q.jack = .86 + .14 * side; q.jackR = .86 - .14 * side;
      q.br += side * 11 * env; q.bx += side * 4.5 * env; q.hr -= side * 7 * env; q.face += side * 2.5 * env;
      q.lly -= Math.max(0, side) * 3.4 * env; q.lry -= Math.max(0, -side) * 3.4 * env; q.by -= Math.abs(Math.cos(beat)) * 1.6 * env;
    } else if (action.name === 'twist') {   // in die Knie gehen und den Körper hin und her drehen
      const beat = p * Math.PI * 10, turn = s(beat), low = (.55 + .45 * s(p * Math.PI * 3)) * env;
      q.yaw += turn * 40 * env; q.uy += low * 5.5; q.sy -= low * .045; q.sx += low * .035;
      q.al += (turn * 46 + 10) * env; q.ar += (turn * 46 - 14) * env; q.wl -= turn * 24 * env; q.wr -= turn * 24 * env;
      q.ll += (10 - turn * 12) * low; q.lr += (-10 - turn * 12) * low; q.hr += turn * 5 * env; q.bx -= turn * 2.5 * env;
    } else if (action.name === 'robot') {   // Roboter-Tanz: eckige Posen, die er zackig, aber weich ansteuert
      const POSES = [   // [linker Arm, rechter Arm, Kopf, Blick, Handgelenk links, rechts, Körperdrehung, Neigung]
        [0, 0, 0, 0, 0, 0, 0, 0], [78, -6, -10, -3, -60, 20, -24, -5], [-4, -92, 10, 3, 20, 60, 24, 5], [92, -96, 0, 0, -70, 70, 0, 0],
        [30, 36, 12, -4, 55, -55, -34, 7], [-18, -40, -12, 4, -55, 55, 34, -7], [86, 8, 0, 0, 65, 0, 0, 0], [0, -90, 0, 0, 0, -65, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]];
      const at = Math.min(7.999, p * 8), i = Math.floor(at), k = rbSmooth(0, .38, at - i);
      const [a0, a1, hr, face, wl, wr, yaw, lean] = POSES[i].map((v, n) => v + (POSES[i + 1][n] - v) * k);
      q.al += a0; q.ar += a1; q.hr = hr; q.face += face; q.wl += wl; q.wr += wr; q.yaw += yaw; q.br += lean * .6;
      q.uy = (1 - k) * 2.2 * env; q.open = Math.abs(a1) > 60 ? 1 : 0;
    } else if (action.name === 'sidebend') {   // Rumpfbeugen zur Seite, ein Arm geht über den Kopf
      const b = s(p * Math.PI * 6) * env, left = Math.max(0, b), right = Math.max(0, -b);
      q.lean += b * 17; q.hr += b * 9; q.face += b * 1.5;
      q.al += left * 100 - right * 14; q.ar += left * 22 - right * 108; q.ax += right * 4; q.ay -= right * 3;
      q.ll += env * 7; q.lr -= env * 7;
    } else if (action.name === 'clap') {
      const beat = Math.abs(s(p * Math.PI * 7));   // Hände treffen sich vor dem Bauch und gehen wieder auf
      q.al += (-112 + beat * 26 - q.al) * env; q.ar += env * (80 - beat * 26); q.wl += env * (30 - beat * 24); q.wr -= env * (30 - beat * 24);
      q.by -= beat * 1.6 * env; q.hr += s(p * Math.PI * 4) * 5 * env;
    } else if (action.name === 'thumbs') {
      const pop = s(Math.PI * rbSmooth(.2, .75, p));
      q.al += (-2 - q.al) * env; q.wl += env * (-18 + s(p * Math.PI * 6) * 14); q.tb = rbSmooth(.12, .3, p) * (1 - rbSmooth(.78, .92, p)) * (1.15 + pop * .45); q.br -= env * 3; q.hr -= env * 7; q.face -= env * 2.2; q.by -= pop * 2.5;
    } else if (action.name === 'wave') {
      q.open = env > .35 ? 1 : 0; q.wr += s(p * Math.PI * 10 - .9) * 22 * env; q.finger = s(p * Math.PI * 16) * 9 * env;
      q.ar += env * (-94 + s(p * Math.PI * 10) * 24); q.ax += env * 5; q.ay -= env * 3.5; q.hr -= env * 6; q.face += env * 1.8; q.br -= env * 2.5;
    } else if (action.name === 'jump') {
      const down = p < .22 ? s(Math.PI * p / .22) : 0, air = p > .18 && p < .74 ? s(Math.PI * (p - .18) / .56) : 0;
      const land = p > .72 ? s(Math.PI * (p - .72) / .28) : 0, bend = Math.max(down, land * .85);
      q.uy += bend * 4.5; q.sy -= bend * .07; q.sx += bend * .05; q.by -= air * 17;
      q.ll += air * 15; q.lr -= air * 15; q.lly -= air * 2.5; q.lry -= air * 2.5; q.al += air * 68; q.ar -= air * 74; q.ax += air * 2.5; q.hy -= air * 1.5;
    } else if (action.name === 'groove') {
      const b = p * Math.PI * 8;
      q.bx += s(b) * 4.5 * env; q.br += s(b) * 7 * env; q.by -= Math.abs(s(b)) * 3 * env; q.hr -= s(b) * 10 * env; q.face += s(b / 2) * 3 * env;
      q.lly -= Math.max(0, s(b)) * 3.6 * env; q.lry -= Math.max(0, -s(b)) * 3.6 * env; q.ll += Math.max(0, s(b)) * 14 * env; q.lr -= Math.max(0, -s(b)) * 14 * env;
      q.wl += s(b * 2) * 22 * env; q.wr += s(b * 2 + 1.6) * 24 * env; q.open = env > .35 && s(b / 2) > 0 ? 1 : 0; q.finger = s(b * 3) * 8 * env;
      q.al += (52 + s(b) * 28) * env; q.ar += (-46 + s(b) * 34) * env; q.ax += 2.5 * env;
    } else if (action.name === 'spin') {
      q.yaw += 360 * rbEase(p); q.by -= s(Math.PI * p) * 4; q.al += env * 55; q.ar -= env * 50; q.ax += env * 2;
    } else if (action.name === 'look') {
      const f = -5 * rbSmooth(.05, .22, p) + 10 * rbSmooth(.4, .58, p) - 5 * rbSmooth(.76, .94, p);
      q.face += f; q.hr += f * 1.5; q.br += f * .35; q.hy -= env * 1;
    }
  }
  return q;
}

// Drehung um die eigene Achse (Grad, 0 = zu dir): Teile wandern um den Körper, statt dass er flach wird
function robotDepth(root, name, front) {
  const el = root.querySelector(name), mark = root.querySelector(front[0] ? front[1] : front[2]);
  if (el.nextElementSibling !== mark && el !== mark) mark.parentNode.insertBefore(el, mark);
}
function applyRobotYaw(root, q) {
  const rad = Math.PI / 180, yaw = q.yaw, c = Math.cos(yaw * rad), s = Math.sin(yaw * rad);
  const part = (name, transform, visible) => { const el = root.querySelector(name); el.style.transform = transform; el.style.display = visible ? '' : 'none'; };
  // Gesicht liegt auf der Kugel des Kopfes (gezeichnet schaut er schon 13 Grad zur Seite)
  const a = (yaw + 13) * rad;
  part('.rb-face', `translateX(${33.5 + 15 * Math.sin(a) - 36.9 + q.face}px) scaleX(${Math.max(0, Math.cos(a)) / .974})`, Math.cos(a) > .12);
  [['.rb-earL', -62, .71], ['.rb-earR', 90, .9]].forEach(([name, at, norm]) => {
    const e = (at + yaw) * rad, near = Math.cos(e);
    part(name, `translateX(${33.5 + 22 * Math.sin(e) - 14}px) scaleX(${Math.min(1.2, Math.max(.35, (.45 + .55 * Math.max(0, near)) / norm))})`, near > -.4);
    // vorn über dem Gesicht oder hinten hinter dem Kopf
    const el = root.querySelector(name), head = el.closest('.rb-head'), front = name === '.rb-earL' ? near > 0 : near > .22;
    if (front && el.dataset.front !== '1') { head.appendChild(el); el.dataset.front = '1'; }
    else if (!front && el.dataset.front !== '0') { head.insertBefore(el, head.querySelector('.rb-antennaG').nextElementSibling); el.dataset.front = '0'; }
  });
  root.querySelector('.rb-antennaG').style.transform = `translateX(${33.5 + 14 * Math.sin((yaw - 74) * rad) - 20.04}px)`;
  root.querySelector('.rb-headback').style.display = Math.cos(a) < .1 ? 'inline' : '';
  root.querySelector('.rb-torso').style.transform = `scaleX(${.8 + .2 * Math.abs(c)})`;
  part('.rb-chest', `translateX(${5 * s}px) scaleX(${Math.max(0, c) * .85 + .05})`, c > .15);
  const behind = root.querySelector('.rb-back');
  behind.style.display = c < -.15 ? 'inline' : ''; behind.style.transform = `translateX(${-9 * s}px) scaleX(${Math.max(0, -c)})`;
  // Arme und Beine: Platz und Richtung folgen der Drehung, nach hinten gedreht liegen sie hinter dem Körper
  const flip = (c < 0 ? -1 : 1) * Math.max(.42, Math.abs(c));
  const g = Math.min(1, (q.gw || 0) * 1.3), f = q.gf < 0 ? -1 : 1, swing = Math.cos((q.gm || 1) * (q.gp || 0));
  const mix = (from, to) => from + (to - from) * g;
  const armL = root.querySelector('.rb-wave'), armR = root.querySelector('.rb-armR');
  // nach unten hängend sind es -76 Grad (links) und 36 Grad (rechts), nach vorn schwingen dreht gegen die Laufrichtung
  armL.style.transform = `translate(${mix(9.5 - 10 * c, 8)}px,0px) scaleX(${mix(flip, 1)}) scale(${mix(1, .72)}) rotate(${mix(q.al, -72 + f * swing * 44)}deg)`;
  armR.style.transform = `translate(${mix(10 * c - 10.5 + q.ax * Math.sign(flip), -9)}px,${mix(q.ay, 0)}px) scaleX(${mix(flip, 1)}) scale(${mix(1, .72)}) rotate(${mix(q.ar, 34 - f * swing * 44)}deg)`;
  const upper = root.querySelector('.rb-upper'), torso = root.querySelector('.rb-torso'), tablet = root.querySelector('.rb-tablet');
  [[armL, Math.cos((yaw - 90) * rad)], [armR, Math.cos((yaw + 90) * rad)]].forEach(([arm, near]) => {
    const front = near > -.15;
    if (arm.dataset.front !== (front ? '1' : '0')) { upper.insertBefore(arm, front ? tablet : torso); arm.dataset.front = front ? '1' : '0'; }
  });
  root.querySelector('.rb-legL').style.transform = `translate(${4 - 4 * c}px,${q.lly}px) rotate(${q.ll}deg) scaleX(${flip})`;
  root.querySelector('.rb-legR').style.transform = `translate(${4 * c - 4}px,${q.lry}px) rotate(${q.lr}deg) scaleX(${flip})`;
}

const RB_STANCE = .6, RB_HIP = 52.8, RB_ANKLE = 70.2, RB_LEG = 9.45;
function robotFoot(u, stride) {   // u 0..1 ein ganzer Schritt-Zyklus; x nach vorn, lift nach oben, tilt in Grad
  u = ((u % 1) + 1) % 1;
  if (u < RB_STANCE) return {x: stride * (.5 - u / RB_STANCE), lift: 0, tilt: 0};   // Standfuß: bleibt am Boden liegen
  const v = (u - RB_STANCE) / (1 - RB_STANCE), e = v * v * (3 - 2 * v);
  return {x: stride * (-.5 + e), lift: Math.sin(Math.PI * v) * 4.6, tilt: Math.sin(2 * Math.PI * v) * -16};
}
// Moonwalk, u 0..1: In der ersten Hälfte gleitet der Fuß flach nach hinten. In der zweiten steht er auf der Spitze, die Ferse oben,
// und bleibt am Boden genau an seiner Stelle, während der Körper an ihm vorbeigleitet. Das zweite Bein ist um die Hälfte versetzt
function robotMoonFoot(u, stride) {
  u = ((u % 1) + 1) % 1;
  if (u < .5) return {x: stride * (.5 - u * 2), lift: 0, tilt: 0};
  const h = (u - .5) * 2, tilt = RB_MOON_HEEL * rbSmooth(0, .16, h) * (1 - rbSmooth(.84, 1, h)), rad = tilt * Math.PI / 180;
  // Drehpunkt ist die Schuhspitze (8,6 vor und 3,8 unter dem Knöchel): sie bleibt liegen, der Knöchel hebt sich
  const lift = 8.6 * Math.sin(rad) + 3.8 * Math.cos(rad) - 3.8, shift = 8.6 - (8.6 * Math.cos(rad) - 3.8 * Math.sin(rad));
  return {x: stride * (-.5 + h) + shift, lift, tilt};
}
// Ein Arm beim Gehen: Winkel zur Senkrechten, positiv = nach vorn; der Unterarm ist leicht angewinkelt
function drawWalkArm(el, shoulderX, f, angle) {
  const rad = Math.PI / 180, sx = shoulderX, sy = 45, bend = 16 + Math.max(0, angle) * .8;
  const ex = sx + f * Math.sin(angle * rad) * 6.4, ey = sy + Math.cos(angle * rad) * 6.4;
  const hx = ex + f * Math.sin((angle + bend) * rad) * 6.2, hy = ey + Math.cos((angle + bend) * rad) * 6.2;
  el.querySelector('.rb-uarm').setAttribute('d', `M${sx} ${sy}L${ex} ${ey}`);
  el.querySelector('.rb-farm').setAttribute('d', `M${ex} ${ey}L${hx} ${hy}`);
  el.querySelector('.rb-elbow').setAttribute('cx', ex); el.querySelector('.rb-elbow').setAttribute('cy', ey);
  el.querySelector('.rb-shoulder').setAttribute('cx', sx); el.querySelector('.rb-shoulder').setAttribute('cy', sy);
  el.querySelector('.rb-wfist').setAttribute('transform', `translate(${hx} ${hy}) rotate(${-f * (angle + bend)})`);
}
const RB_PUSH_UP = 57;   // Neigung des Körpers oben im Liegestütz (Grad aus dem Stand)
function drawPushArm(el, shoulderX, q) {
  const rad = Math.PI / 180, turn = (x, y, deg) => [x * Math.cos(deg * rad) - y * Math.sin(deg * rad), x * Math.sin(deg * rad) + y * Math.cos(deg * rad)];
  // Platz der Hand: senkrecht unter der Schulter, wie sie oben im Stütz steht; dann in die Körper-Koordinaten zurückgerechnet
  const top = turn(.5, -28, -RB_PUSH_UP), hand = turn(top[0] + 8 - q.bx, -1.2 - q.by, -q.br);
  const sx = shoulderX, sy = 45, hx = 32 + hand[0], hy = 73 + hand[1], L = 11.2;
  const dx = hx - sx, dy = hy - sy, len = Math.hypot(dx, dy) || 1, d = Math.min(len, L * 2 - .01);
  const ex = sx + dx / len * d / 2, ey = sy + dy / len * d / 2, bend = Math.sqrt(L * L - d * d / 4);
  const kx = ex - dy / len * bend, ky = ey + dx / len * bend;   // Ellbogen knickt Richtung Füße
  const wx = sx + dx / len * Math.min(len, L * 2), wy = sy + dy / len * Math.min(len, L * 2);
  el.querySelector('.rb-uarm').setAttribute('d', `M${sx} ${sy}L${kx} ${ky}`);
  el.querySelector('.rb-farm').setAttribute('d', `M${kx} ${ky}L${wx} ${wy}`);
  el.querySelector('.rb-elbow').setAttribute('cx', kx); el.querySelector('.rb-elbow').setAttribute('cy', ky);
  el.querySelector('.rb-shoulder').setAttribute('cx', sx); el.querySelector('.rb-shoulder').setAttribute('cy', sy);
  el.querySelector('.rb-wfist').setAttribute('transform', `translate(${wx} ${wy}) rotate(${-q.br})`);
}
// Arm beim Hampelmann: open 0 = hängt unten, 1 = Hand oben neben dem Kopf
function drawJackArm(el, sx, side, open) {
  const rad = Math.PI / 180, sy = 45.5, at = (a, b) => a + (b - a) * open;
  const upper = at(22, 108) * rad, lower = at(14, 163) * rad, l1 = at(7, 12.5), l2 = at(7, 17);
  const ex = sx + side * Math.sin(upper) * l1, ey = sy + Math.cos(upper) * l1;
  const hx = ex + side * Math.sin(lower) * l2, hy = ey + Math.cos(lower) * l2;
  el.querySelector('.rb-uarm').setAttribute('d', `M${sx} ${sy}L${ex} ${ey}`);
  el.querySelector('.rb-farm').setAttribute('d', `M${ex} ${ey}L${hx} ${hy}`);
  el.querySelector('.rb-elbow').setAttribute('cx', ex); el.querySelector('.rb-elbow').setAttribute('cy', ey);
  el.querySelector('.rb-shoulder').setAttribute('cx', sx); el.querySelector('.rb-shoulder').setAttribute('cy', sy);
  el.querySelector('.rb-wfist').setAttribute('transform', `translate(${hx} ${hy})`);
}
function applyRobotGait(root, q) {
  const pushing = q.push > .35;
  const walking = (q.gw > .03 || pushing) && !q.sit, group = root.querySelector('.rb-walk');
  group.style.display = walking ? 'inline' : '';
  root.classList.toggle('gait', !q.sit && (q.gw > .35 || pushing));
  if (!q.sit) root.querySelector('.rb-stand').style.display = walking ? 'none' : '';
  if (!walking) return;
  const f = pushing || q.gf < 0 ? -1 : 1, unit = 64 / (root.offsetWidth || 58);
  // Schrittlänge passend zur Strecke: so bleibt der Standfuß beim Vorwärtsgehen an seiner Stelle
  const moon = !pushing && q.moon > .5;
  const stride = pushing ? 0 : (moon ? rbMoonStep() * unit : 2 * RB_STEP * unit * RB_STANCE) * Math.min(1, q.gw * 4);
  const legs = [['.rb-wa', 0, f > 0], ['.rb-wb', .5, f < 0]];
  // Arme schwingen gegengleich: Der vordere Arm geht nach vorn, wenn das vordere Bein hinten ist
  const nearLeg = Math.cos(2 * Math.PI * (q.gm * q.gp / (2 * Math.PI) + (f > 0 ? 0 : .5))), swingArm = 34 * nearLeg * q.gw;
  const near = root.querySelector('.rb-warm-near'), far = root.querySelector('.rb-warm-far');
  if (pushing) { drawPushArm(near, 32.5 - f * 1.6, q); drawPushArm(far, 32.5 + f * 3, q); }
  else if (moon) {   // Arme locker, nur ein kleines Mitschwingen
    const sway = Math.sin(q.gp) * 11 * q.gw;
    drawWalkArm(near, 32.5 - f * 1.6, f, 8 + sway); drawWalkArm(far, 32.5 + f * 3, f, -14 - sway);
  } else { drawWalkArm(near, 32.5 - f * 1.6, f, -swingArm); drawWalkArm(far, 32.5 + f * 3, f, swingArm); }
  far.style.filter = 'brightness(.72)';
  legs.forEach(([name, offset, near]) => {
    const el = root.querySelector(name), foot = moon ? robotMoonFoot(q.gp / (2 * Math.PI) + offset, stride) : robotFoot(q.gm * q.gp / (2 * Math.PI) + offset, stride);
    // beim Moonwalk bleibt die Hüfte ruhig auf einer Höhe, sonst wippt sie beim Gehen
    const hip = moon ? RB_HIP + 1.5 * q.gw : RB_HIP - Math.cos(2 * (q.gp - .6 * Math.PI)) * q.gw;
    const hx = 32.5 + (near ? -1.6 : 1.6) * f, hy = hip + 3.6 * (1 - q.gw), ax = hx + f * foot.x, ay = RB_ANKLE - foot.lift * q.gw;
    const dx = ax - hx, dy = ay - hy, d = Math.min(Math.hypot(dx, dy), RB_LEG * 2 - .01), bend = Math.sqrt(RB_LEG * RB_LEG - d * d / 4);
    const len = Math.hypot(dx, dy) || 1, kx = hx + dx / 2 + f * dy / len * bend, ky = hy + dy / 2 - f * dx / len * bend;
    el.querySelector('.rb-thigh').setAttribute('d', `M${hx} ${hy}L${kx} ${ky}`);
    el.querySelector('.rb-shin').setAttribute('d', `M${kx} ${ky}L${ax} ${ay}`);
    ['.rb-knee', '.rb-kneedot'].forEach(c => { el.querySelector(c).setAttribute('cx', kx); el.querySelector(c).setAttribute('cy', ky); });
    el.querySelector('.rb-boot').setAttribute('transform', `translate(${ax} ${ay}) scale(${f} 1) rotate(${foot.tilt * q.gw})`);
    el.style.filter = near ? '' : 'brightness(.72)';   // das hintere Bein etwas dunkler
    if (near && el !== group.lastElementChild) group.appendChild(el);
  });
}

function applyRobotPose(root, q) {
  const set = (name, transform) => { root.querySelector(name).style.transform = transform; };
  set('.rb-body', `translate(${q.bx}px,${q.by}px) rotate(${q.br}deg) scale(${q.sx},${q.sy})`);
  set('.rb-upper', `translateY(${q.uy}px) rotate(${q.lean}deg)`);
  set('.rb-head', `translateY(${q.hy}px) rotate(${q.hr}deg)`);
  applyRobotYaw(root, q);
  applyRobotGait(root, q);
  root.classList.toggle('jacking', !!q.jackOn);
  if (q.jackOn) { drawJackArm(root.querySelector('.rb-jl'), 23, -1, q.jack); drawJackArm(root.querySelector('.rb-jr'), 43, 1, q.jackR); }
  set('.rb-handL', `rotate(${q.wl}deg)`);
  set('.rb-handR', `rotate(${q.wr}deg)`);
  set('.rb-thumb', `scale(${q.tb})`);
  root.querySelector('.rb-open').style.display = q.open ? 'inline' : '';
  root.querySelector('.rb-fist').style.display = q.open ? 'none' : '';
  root.querySelectorAll('.rb-finger').forEach((el, i) => { el.style.transform = `rotate(${q.finger * (i % 2 ? 1 : -1)}deg)`; });
  const show = (name, on) => { root.querySelector(name).style.display = on ? 'inline' : ''; };
  root.querySelector('.rb-stand').style.display = q.sit || q.gw > .03 ? 'none' : '';
  show('.rb-sit', q.sit); show('.rb-q', q.quest); show('.rb-coin', q.coin); show('.rb-mouth-talk', q.mouth > 0);
  set('.rb-coin', `translateY(${q.cy}px) scaleX(${q.cs})`);
  set('.rb-mouth-talk', `scaleY(${q.mouth})`);
  root.classList.toggle('talking', q.mouth > 0);
  const height = q.push ? 0 : Math.min(1, Math.max(0, -q.by / 18)), long = q.push;
  set('.rb-shadow', `translateX(${q.bx - 36 * long}px) scale(${(1 - height * .4) * (1 + .75 * long)},${1 - height * .4})`);
  root.classList.toggle('asleep', !!q.sleep);
  set('.rb-zzz', `translate(${1 * q.lie}px,${22 * q.lie}px)`);
  // Schlafhaltung weich über die sitzende Figur blenden
  const bed = root.querySelector('.rb-bed'), lying = q.lie > .02;
  bed.style.display = lying ? 'inline' : '';
  bed.style.opacity = lying ? Math.max(0, q.lie * 2 - 1) : '';   // erst die sitzende Figur ausblenden, dann die schlafende ein
  bed.style.transform = lying ? `translateY(${(1 - q.lie) * 7}px)` : '';
  ['.rb-body', '.rb-shadow'].forEach(n => { root.querySelector(n).style.opacity = lying ? Math.max(0, 1 - q.lie * 2) : ''; });
  set('.rb-blanket', `scaleY(${1 + .045 * q.breath})`);
  applyRobotMega(root, q);
}
function clearRobotPose(root) {
  root.querySelectorAll('.rb-body,.rb-upper,.rb-head,.rb-face,.rb-wave,.rb-armR,.rb-legL,.rb-legR,.rb-shadow,.rb-handL,.rb-handR,.rb-thumb,.rb-finger,.rb-open,.rb-fist,.rb-stand,.rb-sit,.rb-tablet,.rb-q,.rb-coin,.rb-mouth-talk')
    .forEach(el => { el.style.transform = ''; el.style.display = ''; });
  root.classList.remove('talking');
  applyRobotYaw(root, {yaw: 0, face: 0, al: 0, ar: 0, ax: 0, ay: 0, ll: 0, lly: 0, lr: 0, lry: 0, gw: 0});
  const gait = root.querySelector('.rb-walk'); gait.style.display = '';
  root.classList.remove('gait', 'asleep', 'jacking');
  root.querySelector('.rb-zzz').style.transform = '';
  ['.rb-bed', '.rb-body', '.rb-shadow'].forEach(n => { const el = root.querySelector(n); el.style.opacity = el.style.transform = el.style.display = ''; });
  root.querySelectorAll('.rb-face,.rb-earL,.rb-earR,.rb-antennaG,.rb-headback,.rb-torso,.rb-chest,.rb-back,.rb-wave,.rb-armR,.rb-legL,.rb-legR')
    .forEach(el => { el.style.transform = ''; el.style.display = ''; });
}

// So weit darf er nach links laufen (Pixel ab seinem Stammplatz unten rechts): fast die ganze Fensterbreite
function robotRoom() {
  const robot = $('robot'), dock = $('rotorDock');
  // in der Kopfleiste (wie im G04TradingBot): Platz zwischen Logo und seinem Platz rechts
  if (dock.classList.contains('in-bar')) {
    const home = robot.getBoundingClientRect().left - rbMotion.x;
    return Math.max(0, home - document.querySelector('.brand').getBoundingClientRect().right - 10);
  }
  const width = robot.offsetWidth || 58, gap = parseFloat(getComputedStyle(dock).right) || 16;
  return Math.max(0, document.documentElement.clientWidth - width - 2 * gap);
}
function robotWalkTo(target, now) {
  const from = rbMotion.x, dist = target - from;
  if (Math.abs(dist) < 6) return;
  rbMotion.face = dist < 0 ? RB_LOOK_LEFT : RB_LOOK_RIGHT;
  const turning = Math.abs(rbMotion.face - rbMotion.turn) > 20 ? RB_TURN_MS * .8 : 0;   // erst umdrehen, dann loslaufen
  rbMotion.walk = {from, dist, start: now + turning, ms: 600 + Math.abs(dist) / (rbMotion.sad > .5 ? RB_SAD_SPEED : RB_SPEED) * 1000};
}
function robotHopTo(target, now) {
  const from = rbMotion.x, dist = target - from;
  if (Math.abs(dist) < 20) return;
  rbMotion.face = dist < 0 ? RB_LOOK_LEFT : RB_LOOK_RIGHT;
  const turning = Math.abs(rbMotion.face - rbMotion.turn) > 20 ? RB_TURN_MS * .8 : 0, hops = Math.ceil(Math.abs(dist) / RB_HOP_PX);
  rbMotion.walk = {from, dist, start: now + turning, hops, ms: hops * RB_HOP_MS};
}
function robotAct(name, now = performance.now()) {
  if (rbMegaActive() && ['sit', 'nap'].includes(name)) name = 'stretch';
  if (rbMegaActive() && name === 'spin') name = 'flex';
  if (!rbMotion.walk) {
    rbMotion.action = {name, start: now, order: name === 'dance' ? rbChoreo() : undefined};
    rbMusicFor(name);
    if (name === 'rage' && rbMegaActive()) { rbMega.rantAt = Date.now() + RB_ACTIONS.rage + 6000 + Math.random() * 4000; rbMegaShout(); }
  }
}
const RB_LIE_PX = 56;   // so viel Platz braucht er links zum Hinlegen (sonst schläft er im Sitzen, z. B. am Handy)
function robotNap(now) {
  const room = robotRoom(), hasRoom = room >= RB_LIE_PX + 10;
  // ohne Platz (Handy) gibt es statt Liegestützen Kniebeugen, und er schläft im Sitzen
  rbMotion.queue = [{act: hasRoom ? 'pushups' : 'squats'}, {act: 'nap'}, ...RB_GYM.map(act => ({act}))];
  if (hasRoom && room + rbMotion.x < RB_LIE_PX) rbMotion.queue.unshift({to: .2});   // erst Platz schaffen
  rbMotion.quick = true;
  rbMotion.program = true;   // bis nach der Gymnastik keine Plauderei
  robotStep(now);
}
const robotSleeping = () => rbMotion.action?.name === 'nap';
// Aufwecken: er steht erst auf und spricht dann
let rbWaking = false, rbSnored = 0;
function robotWake(text) {
  if (rbWaking) return;
  rbWaking = true;
  rbMusicStop();
  rbSound('wake');
  const now = performance.now(), p = (now - rbMotion.action.start) / RB_ACTIONS.nap;
  if (p < .87) rbMotion.action.start = now - .87 * RB_ACTIONS.nap;
  setTimeout(() => { rbWaking = false; say(text); }, 5200);
}
// Was er als Nächstes tut: meistens woanders hingehen, dazwischen eine Aktion, passend zur Stimmung
const RB_ROUTINES = {
  neutral: [
    [{to: .5}, {act: 'think'}, {talk: true}],                      // Marktcheck
    [{act: 'stretch'}, {act: 'sidebend'}, {act: 'squats'}, {act: 'jacks'}, {act: 'clap'}],   // Gymnastik
    [{to: .9}, {act: 'spin'}, {act: 'dance'}, {act: 'bow'}],                         // Show
    [{to: .35}, {act: 'coin'}, {act: 'jump'}],                                       // Münztrick
    [{to: 1}, {act: 'look'}, {to: .5}, {act: 'salute'}, {to: 0}, {act: 'wave'}],     // Rundgang
    [{to: .65, hop: true}, {act: 'kick'}, {act: 'kick'}, {to: .2}, {act: 'look'}],   // Spielen
    [{to: .05}, {to: .95, moon: true}, {act: 'spin'}, {act: 'bow'}],                 // Moonwalk
    [{to: .5}, {act: 'sit'}, {act: 'stretch'}],                                      // Pause zwischendurch
    [{to: 0}, {bell: true}, {act: 'salute'}],                                        // Besuch bei der Glocke
  ],
  happy: [
    [{to: .5, hop: true}, {act: 'jump'}, {act: 'dance'}, {act: 'clap'}, {act: 'thumbs'}],   // Feiern
    [{act: 'coin'}, {act: 'spin'}, {act: 'jump'}, {act: 'bow'}],
  ],
  sad: [
    [{to: .5}, {act: 'think'}],
    [{to: .75}, {act: 'sit'}, {act: 'look'}],
    [{to: .2}, {act: 'look'}, {act: 'wave'}],
  ],
};
let rbLastRoutine = null;
function robotPickRoutine() {
  const list = rbMotion.sad > .5 ? RB_ROUTINES.sad : rbMotion.happy > .5 ? [...RB_ROUTINES.happy, ...RB_ROUTINES.neutral] : RB_ROUTINES.neutral;
  let pick = list[Math.floor(Math.random() * list.length)];
  if (pick === rbLastRoutine) pick = list[(list.indexOf(pick) + 1) % list.length];
  rbLastRoutine = pick;
  return [...pick];
}
// Nächsten Schritt der Routine ausführen
function robotStep(now) {
  const step = rbMotion.queue.shift(), room = robotRoom();
  if (step.act) {
    rbMotion.face = 0;
    robotAct(step.act, now);
    if (step.act === 'nap' && rbMotion.action) rbMotion.action.flat = room + rbMotion.x >= RB_LIE_PX;   // hinlegen nur mit Platz
  }
  else if (step.talk) { if (rotorInfosOn() && rbQuietFor(rbPause(sayGap))) sayNext(); }
  else if (step.bell) { if (nearBell() && rotorInfosOn() && rbQuietFor(rbPause(sayGap))) sayBell(now); }
  else if (room >= 8) {
    if (step.hop) robotHopTo(-room * step.to, now); else robotWalkTo(-room * step.to, now);
    if (step.moon && rbMotion.walk) rbMoonwalk(rbMotion.walk, now);
  }
}
// aus einem Gang wird ein Moonwalk: Blick entgegen der Richtung, eigenes Tempo, nicht endlos weit
function rbMoonwalk(walk, now) {
  walk.moon = true;
  walk.dist = Math.sign(walk.dist) * Math.min(RB_MOON_MAX, Math.abs(walk.dist));
  walk.ms = 900 + Math.abs(walk.dist) / RB_MOON_SPEED * 1000;
  rbMotion.face = walk.dist < 0 ? RB_LOOK_RIGHT : RB_LOOK_LEFT;
  walk.start = now + RB_TURN_MS;
}
// auf Wunsch aus dem Chat: erst Platz nehmen, dann gleiten, Drehung, Verbeugung
const RB_MOON_SHOW = () => [{to: .05}, {to: .95, moon: true}, {act: 'spin'}, {act: 'bow'}];
function showMoonwalk() {
  const robot = $('robot');
  if (!rotorOn() || !robot.getClientRects().length || !robot.classList.contains('run') || rbStill.matches || robotRoom() < 20 || robotSleeping() || rbParty) return false;
  rbMotion.walk = rbMotion.action = null; rbMotion.program = false; rbMotion.quick = true;
  rbMotion.queue = RB_MOON_SHOW();
  rbMotion.next = performance.now() + 300;
  hideSay();
  return true;
}
// Pause: kurz zwischen den Schritten einer Routine, lang zwischen zwei Routinen
const robotRest = () => rbParty ? 500 : rbMegaActive() ? 2000 + Math.random() * 4000 : rbMotion.queue.length ? (rbMotion.quick ? 600 : 2000 + Math.random() * 2500) : 14000 + Math.random() * 16000;
function robotChoose(now) {
  if (rbSuperActive()) { rbMotion.next = now + 1000; return; }   // als Super-Rotor hat er seinen eigenen Ablauf
  if (rbParty) {
    rbMotion.quick = true; rbMotion.face = 0;
    return robotAct(RB_PARTY[partyStep++ % RB_PARTY.length], now);
  }
  if (rbMegaActive()) return rbMegaNext(now);
  if (!rbMotion.queue.length && now >= rbMotion.napAt) {
    rbMotion.napAt = now + 600000 + Math.random() * 300000;   // etwa alle 10 bis 15 Minuten ein Nickerchen
    return robotNap(now);
  }
  if (rotorInfosOn() && nearBell() && now >= rbMotion.bellAt && rbQuietFor(rbPause(sayGap))) return sayBell(now);
  if (now >= rbMotion.thumbAt && rbMotion.sad < .5) {
    rbMotion.thumbAt = now + 50000 + Math.random() * 30000;
    rbMotion.face = 0;
    return robotAct('thumbs', now);
  }
  if (!rbMotion.queue.length) { rbMotion.program = false; rbMotion.quick = false; rbMotion.queue = robotPickRoutine(); }
  robotStep(now);
  if (!rbMotion.walk && !rbMotion.action) rbMotion.next = now + 1500;   // Schritt ohne Platz (Handy): gleich weiter
}
// „Weniger Bewegung“ kommt aus den Einstellungen (nicht vom System, sonst stünde er unter Windows mit ausgeschalteten Animationen still)
const rbStill = {get matches() { return rotorStill(); }};

/* ---------- Ein Bild nach dem anderen ---------- */
function robotFrame() {
  const now = performance.now();   // dieselbe Uhr wie beim Start jeder Bewegung
  requestAnimationFrame(robotFrame);
  const robot = $('robot'), dt = Math.min(.05, (now - (rbMotion.last || now)) / 1000);
  rbMotion.last = now;
  if (!robot.getClientRects().length) return;
  placeBubble();   // die Sprechblase geht mit
  if (!robot.classList.contains('run') || rbStill.matches) {   // Pause, offline oder „weniger Bewegung“: ruhig dort bleiben
    if (rbTrip.k || rbTrip.goal) endDepotTrip(robot);
    if (rbMotion.posed) { clearRobotPose(robot); rbMotion.posed = false; rbMotion.walk = rbMotion.action = null; rbMotion.turn = rbMotion.face = 0; rbMotion.queue = []; rbMotion.program = false; if (!rbParty) rbMusicStop(); }
    return;
  }
  const blend = Math.min(1, dt * 2);
  rbMotion.happy += (robot.classList.contains('happy') - rbMotion.happy) * blend;
  rbMotion.sad += (robot.classList.contains('sad') - rbMotion.sad) * blend;
  // Spricht er, bremst er weich ab: die laufende Bewegung bleibt stehen und geht danach weiter.
  // Mitten im Sprung landet er erst.
  if (rbChatting()) stayForChat(now);
  else if (quickOpen()) { rbMotion.walk = rbMotion.action = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = 0; rbMotion.next = now + 3000; }
  const away = rbTrip.goal || rbTrip.k > 0;
  if (away) { rbMotion.walk = rbMotion.action = null; rbMotion.queue = []; rbMotion.program = false; rbMotion.face = 0; rbMotion.next = now + 3000; }
  const speaking = !['rage', 'leap'].includes(rbMotion.action?.name) && (!$('robotSay').hidden || rbTalking() || (rbExplaining() && rbMotion.action?.name !== 'nap')), cur = rbMotion.walk;
  const hopPart = cur?.hops ? (Math.max(0, now - cur.start) / (cur.ms / cur.hops)) % 1 : 0;
  const airborne = (hopPart > .15 && hopPart < .8) || (rbMotion.action?.name === 'jump' && (now - rbMotion.action.start) / RB_ACTIONS.jump < .75);
  rbMotion.talk += Math.max(-dt * 2.8, Math.min(dt * 2.8, (speaking && !airborne ? 1 : 0) - rbMotion.talk));
  if (rbMotion.walk) rbMotion.walk.start += dt * 1000 * rbMotion.talk;
  if (rbMotion.action) rbMotion.action.start += dt * 1000 * rbMotion.talk;
  rbMotion.next += dt * 1000 * rbMotion.talk;
  let walk = null, action = null;
  if (rbMotion.walk) {
    const w = rbMotion.walk, u = Math.min(1, Math.max(0, (now - w.start) / w.ms));
    // beim Springen kommt er nur voran, während er in der Luft ist
    const hop = w.hops ? Math.min(w.hops - 1, Math.floor(u * w.hops)) : 0, v = w.hops ? Math.min(1, u * w.hops - hop) : 0;
    let done = w.hops ? (hop + rbSmooth(.2, .74, v)) / w.hops : rbGait(u);
    if (w.moon) {   // jeder Gleitschritt: kurz sanfter, dann weiter. Die Füße richten sich nach der Strecke und rutschen deshalb nicht
      const steps = Math.max(1, Math.round(Math.abs(w.dist) / rbMoonStep())), at = Math.min(steps - 1e-6, done * steps), part = at - Math.floor(at);
      done = (Math.floor(at) + part + (rbSmooth(0, 1, part) - part) * .55) / steps;
    }
    rbMotion.x = w.from + w.dist * done;
    const edge = Math.min(.3, 600 / w.ms);   // Beine kommen beim Anlaufen und Anhalten weich in Gang
    if (w.hops) action = {name: 'jump', p: v};
    else {
      const dir = Math.sign(w.dist);
      const weight = rbSmooth(0, edge, u) * (1 - rbSmooth(1 - edge, 1, u));
      walk = {phase: Math.abs(w.dist) * done / (w.moon ? rbMoonStep() : RB_STEP) * Math.PI, w: weight, dir, face: w.moon ? -dir : dir, moon: !!w.moon};
    }
    if (u >= 1) {
      rbMotion.walk = null; rbMotion.next = now + robotRest();
      rbMotion.face = Math.random() < .5 ? 0 : rbMotion.x < -robotRoom() / 2 ? 18 : -22;   // angekommen: zu dir oder zur Mitte
    }
  } else if (rbMotion.action) {
    const a = rbMotion.action, p = (now - a.start) / RB_ACTIONS[a.name];
    if (p >= 1) { rbMotion.action = null; rbMotion.next = now + robotRest(); }
    else action = {name: a.name, p, flat: a.flat, order: a.order};
  } else if (now >= rbMotion.next && !speaking) {
    robotChoose(now);
  }
  if (rbMotion.action?.name === 'leap' && rbMotion.leap) {
    const u = (now - rbMotion.action.start) / RB_ACTIONS.leap;
    rbMotion.x = rbMotion.leap.from + (rbMotion.leap.to - rbMotion.leap.from) * Math.min(1, Math.max(0, (u - RB_LEAP_FROM) / (RB_LEAP_TO - RB_LEAP_FROM)));
  }
  if (!away) rbMotion.x = Math.min(0, Math.max(-robotRoom(), rbMotion.x));   // auch nach dem Verkleinern des Fensters
  const flight = stepDepotTrip(robot, now, dt);
  robot.style.transform = rbTrip.k ? `translate(${rbMotion.x + rbTrip.x}px,${rbTrip.y}px) scale(${rbTrip.scale})` : `translateX(${rbMotion.x}px)`;
  // weich umdrehen, mit einem kleinen Hüpfer in der Mitte der Drehung
  const aim = rbMotion.talk > .05 ? 0 : rbMotion.face, left = aim - rbMotion.turn;   // beim Reden schaut er zu dir
  // gleichmäßig drehen und am Ziel wirklich stehen bleiben (kein langes Nachrutschen)
  const turned = Math.sign(left) * Math.min(Math.abs(left), Math.max(35, Math.min(130, Math.abs(left) * 4)) * dt);
  rbMotion.turn += turned;
  const turning = Math.abs(left) > 1 && !rbMotion.walk?.hops ? 1 : 0;
  rbMotion.stepping = (rbMotion.stepping || 0) + Math.max(-dt * 8, Math.min(dt * 8, turning - (rbMotion.stepping || 0)));
  let pose = robotPose(now / 1000, rbMotion.happy, rbMotion.sad, action, walk);
  if (rbMotion.talk > 0) {
    const k = rbSmooth(0, 1, rbMotion.talk), talking = robotPose(now / 1000, rbMotion.happy, rbMotion.sad, {name: 'talk', p: .5}, null);
    const blended = {};
    for (const key in pose) blended[key] = ['open', 'sit', 'coin', 'quest', 'gp', 'gf', 'gm', 'moon', 'sleep', 'jackOn'].includes(key) ? (k > .5 ? talking : pose)[key] : pose[key] + (talking[key] - pose[key]) * k;
    pose = blended;
    if (!speaking) pose.mouth = 0;
  }
  if (rbSuperActive()) { rbMotion.walk = rbMotion.action = null; }
  if (rbMega.morphing) { pose = robotPose(0, 0, 0, null, null); rbMotion.walk = rbMotion.action = null; rbMotion.next = now + 1500; }
  pose.yaw += rbMotion.turn;
  if (rbChatting() && !rbMotion.action && !rbTrip.k) {
    if (rbExplaining() || (rbTalking() && rbMotion.talk > .5)) {
      const beat = Math.floor(now / 2600) % 3, wave = Math.sin(now / 330);
      if (beat === 1) { pose.al = -14 + wave * 12; pose.wl = wave * 10; pose.open = 1; }          // die linke Hand erklärt
      else if (beat === 2) { pose.al += 6 + wave * 7; pose.ar -= 14 + wave * 9; pose.hr += wave * 2.5; }   // beide Hände
    } else if ($('chatInput').value) { pose.hr += 7; pose.hy += .8 + Math.sin(now / 600) * .5; }   // er hört dir zu
  }
  if (flight?.point) { pose.al = (flight.edge > 0 ? -62 : flight.edge < 0 ? 38 : -26) + Math.sin(now / 420) * 7; pose.wl = -14 + Math.sin(now / 210) * 6; pose.open = 1; pose.br -= 4; pose.hr -= 5; }
  if (flight?.lift) {   // im Flug: Beine angezogen, Arme ausgebreitet
    const up = flight.lift;
    pose.lly -= 3.5 * up; pose.lry -= 2 * up; pose.ll += 16 * up; pose.lr -= 12 * up; pose.al += 34 * up; pose.ar -= 34 * up; pose.br -= 8 * up;
  }
  if (rbMotion.stepping > 0 && !(pose.gw > .03) && !pose.sit && !pose.lie) {   // abwechselnd die Füße heben
    pose.lly -= Math.max(0, Math.sin(now / 80)) * 2.8 * rbMotion.stepping;
    pose.lry -= Math.max(0, -Math.sin(now / 80)) * 2.8 * rbMotion.stepping;
  }
  applyRobotPose(robot, pose);
  rbMotion.posed = true;
}
// Die Augen folgen dem Mauszeiger
document.addEventListener('pointermove', e => {
  const robot = $('robot'), r = robot.getBoundingClientRect();
  if (!r.width) return;
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .32);
  const far = Math.max(1, Math.hypot(dx, dy) / 140);
  robot.querySelector('.rb-gaze').style.transform = `translate(${dx / 140 / far * 2.4}px,${dy / 140 / far * 1.8}px)`;
}, {passive: true});
rbMotion.next = performance.now() + 2500;
rbMotion.thumbAt = performance.now() + 9000;
rbMotion.bellAt = performance.now() + 300000;
