/* Trap Line — draw a line of light and close it into a loop. Glowing
   critters caught inside score (more at once = bigger combo), spiky hunters
   caught inside are destroyed for a bonus. A hunter that touches the line
   while it is still open snaps it and costs a life. The line fades from its
   tail, so every loop has to be closed quickly.
   Endless: waves of rising danger, three lives. Today's run: a seeded
   90-second arena. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 640;
  var TOP = 58, PAD = 14;                 // play area: x PAD..W-PAD, y TOP..H-PAD
  var SPEED = 410;                        // pen speed cap, px/s
  var LIFE = 2.6;                         // a line point fades after this many seconds
  var STEP = 6;                           // trail sample spacing
  var MIN_AREA = 1400;                    // smaller loops are ignored
  var SAFE_PEN = 150;                     // hunters never spawn closer than this to the pen
  var SAFE_LINE = 60;                     // ...or this close to the line
  var SAFE_CRIT = 70;                     // critters keep this far from the pen when they spawn
  var DAILY_T = 90;
  var COL = {
    bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', line: '#35D9F2', white: '#EFFFFF', red: '#FF4F7B'
  };
  var CRIT = {
    green: { col: COL.green, r: 11, sp: 36, val: 10 },
    cyan: { col: COL.cyan, r: 10, sp: 54, val: 10 },
    gold: { col: COL.gold, r: 11, sp: 50, val: 40 }
  };
  var HUNT = {
    hunter: { col: COL.pink, r: 11, sp: 72, val: 60 },
    darter: { col: COL.violet, r: 11, sp: 34, val: 80 },
    splitter: { col: '#FF8FC8', r: 16, sp: 50, val: 70 },
    mini: { col: COL.pink, r: 6.5, sp: 104, val: 30 },
    shielded: { col: COL.pink, r: 11, sp: 62, val: 120 },
    warden: { col: COL.gold, r: 24, sp: 22, val: 600 }
  };
  /* Endless is 8 waves, the last one a boss (the Warden); after it, Encore waves.
     Each pair of waves has its own colours. */
  var FINAL_W = 8, WARDEN_HITS = 4;
  var ZN = [
    { name: 'Glow Garden', a: '#35D9F2', b: '#4D8DFF', bg: '#0f1a30' },
    { name: 'Violet Maze', a: '#8B5CF6', b: '#4D8DFF', bg: '#171334' },
    { name: 'Rose Pit', a: '#F472B6', b: '#8B5CF6', bg: '#22122c' },
    { name: 'Gold Reach', a: '#FFD166', b: '#F472B6', bg: '#231a1c' },
    { name: "Warden's Ring", a: '#FF4F7B', b: '#FFD166', bg: '#260f1a' }
  ];
  function zoneOf(w) { return w <= 2 ? 0 : w <= 4 ? 1 : w <= 6 ? 2 : w === 7 ? 3 : w === 8 ? 4 : (w - 9) % 4; }
  var CALLS = {
    gold: { title: 'GOLD CRITTER', text: 'Worth 4x, and shy of your spark', col: COL.gold },
    hunter: { title: 'HUNTER', text: 'It snaps your open line. Trap it for a bonus', col: COL.pink },
    darter: { title: 'DARTER', text: 'Aims along the dashed line, then dashes', col: COL.violet },
    splitter: { title: 'SPLITTER', text: 'Trap it and it breaks into two minis', col: '#FF8FC8' },
    mini: { title: 'MINIS', text: 'Small and fast, harmless for a moment', col: COL.pink },
    shielded: { title: 'SHIELD', text: 'Two loops: the first breaks the shield', col: COL.blue },
    warden: { title: 'THE WARDEN', text: 'Trap it 4 times. Its pulse snaps open lines', col: COL.gold }
  };

  /* glow sprites, cached per colour */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  var S;          // run state
  var booted = false;
  var spawnLog = []; // every spawn, for the fairness test (debug only)

  /* ---------- geometry ---------- */
  function segInter(ax, ay, bx, by, cx, cy, dx, dy) {
    var rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
    var den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-9) return null;
    var t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: ax + rx * t, y: ay + ry * t };
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    var t = l2 ? C(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function area(poly) {
    var a = 0;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j].x + poly[i].x) * (poly[j].y - poly[i].y);
    return Math.abs(a / 2);
  }
  function inside(poly, x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if (((a.y > y) !== (b.y > y)) && (x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x)) c = !c;
    }
    return c;
  }
  function centroid(poly) {
    var x = 0, y = 0;
    for (var i = 0; i < poly.length; i++) { x += poly[i].x; y += poly[i].y; }
    return { x: x / poly.length, y: y / poly.length };
  }
  /* distance from a point to the open line (trail + head segment) */
  function lineDist(x, y) {
    var t = S.trail, best = 1e9;
    if (!t.length) return best;
    for (var i = 1; i < t.length; i++) { var d = segDist(x, y, t[i - 1].x, t[i - 1].y, t[i].x, t[i].y); if (d < best) best = d; }
    var l = t[t.length - 1], d2 = segDist(x, y, l.x, l.y, S.pen.x, S.pen.y);
    return Math.min(best, d2);
  }

  /* ---------- run setup ---------- */
  function newRun(g) {
    S = {
      pen: { x: W / 2, y: H * 0.6, r: 7, inv: 0, fx: 0, fy: -1 },
      trail: [], drawLen: 0, tickLen: 0, dissolve: [], fills: [], spawns: [],
      critters: [], hunters: [], lives: 3, wave: 0, goal: 0, got: 0,
      loops: 0, caught: 0, kills: 0, bestCombo: 0, score: 0,
      phase: 'play', deathT: 0, banner: '', bannerT: 0, sub: '', elapsed: 0,
      ptrDraw: false, keyDraw: false, glide: null, touch: null, tgt: null, mouse: null, mouseLive: false,
      critTimer: 0, huntTimer: 0, warnT: 0, lowT: 0, comboFlash: null, lastSec: 99, idc: 0, clock: 0,
      srng: TA.rng(Math.floor(g.rng() * 4294967296)),
      seen: {}, call: null, callQ: [], fly: [], barPulse: 0, edge: 0, pulses: [], penTrail: [],
      won: false, winT: 0, warden: null, zone: 0, clearT: 0,
      /* a player's first runs in Endless: wave 1's hunters wake later and
         move slower, so the first loops can be learned in peace */
      easy: g.mode !== 'daily' && TA.store.get('tinyarcade_plays_trap-line', 0) <= 3
    };
    spawnLog = [];
    for (var i = 0; i < 8; i++) spawnCritter(g, true);
    nextWave(g, true);
    g.stat('lives', S.lives);
  }

  function isDaily(g) { return g.mode === 'daily'; }
  function speedMul() { return (1 + Math.min(0.85, (S.wave - 1) * 0.065)) * (S.easy && S.wave === 1 ? 0.8 : 1); }
  function critTarget(g) { return (isDaily(g) ? 9 : 8) + Math.min(6, Math.floor(S.wave / 2)); }
  function quota(w, g) {
    if (g && !isDaily(g) && w === FINAL_W) return { hunter: 2, darter: 1, splitter: 0, shielded: 1 };
    /* Endless waves before the Warden: one more hunter at a time, in readable steps */
    if (g && !isDaily(g) && w < FINAL_W) return { hunter: Math.min(3, 1 + Math.floor(w / 3)), darter: w >= 7 ? 2 : w >= 3 ? 1 : 0, splitter: w >= 4 ? 1 : 0, shielded: w >= 5 ? 1 : 0 };
    return {
      hunter: Math.min(5, 1 + Math.floor(w / 2)),
      darter: w >= 3 ? Math.min(3, 1 + Math.floor((w - 3) / 4)) : 0,
      splitter: w >= 4 ? Math.min(2, 1 + Math.floor((w - 4) / 5)) : 0,
      shielded: w >= 5 ? Math.min(3, 1 + Math.floor((w - 5) / 4)) : 0
    };
  }
  var NEW_TYPE = { 3: 'DARTERS: they aim, then dash', 4: 'SPLITTERS: trap them twice over', 5: 'SHIELDS: two loops to break' };

  function nextWave(g, first) {
    S.wave++;
    g.stat('wave', S.wave);
    S.zone = zoneOf(S.wave);
    var boss = !isDaily(g) && S.wave === FINAL_W;
    S.goal = boss ? WARDEN_HITS : (isDaily(g) ? 5 : 4) + S.wave * 2; S.got = 0;
    if (!first && S.wave % 3 === 1 && S.wave <= FINAL_W && S.lives < 3) { S.lives++; g.stat('lives', S.lives); g.fx.text(W / 2, H * 0.36 + 34, '+1 LIFE', COL.green, 18); }
    if (isDaily(g)) { S.banner = 'WAVE ' + S.wave; S.sub = NEW_TYPE[S.wave] || ''; }
    else if (boss) { S.banner = 'FINAL WAVE'; S.sub = 'Trap the Warden four times'; }
    else if (S.wave > FINAL_W) { S.banner = 'ENCORE ' + (S.wave - FINAL_W); S.sub = 'Every hunter at once. How long can you last?'; }
    else { S.banner = 'WAVE ' + S.wave + ' / ' + FINAL_W; S.sub = NEW_TYPE[S.wave] || (S.wave % 2 ? ZN[S.zone].name : ''); }
    S.bannerT = S.bannerMax = boss ? 2.4 : 1.7;
    if (!first) { g.sfx('power'); g.fx.flash(ZN[S.zone].a, 0.12); }
    S.huntTimer = first ? (S.easy ? 3 : 0.8) : 0.2;
    if (boss) spawnHunter(g, 'warden');
  }
  /* the Warden falls: the ending, then Encore waves */
  function arenaCleared(g, h) {
    S.won = true; S.winT = 0; S.warden = null;
    var bonus = 300 + 150 * S.lives;
    g.addScore(bonus);
    if (S.lives < 3) { S.lives++; g.stat('lives', S.lives); }
    letGo(g, true);
    S.banner = 'ARENA CLEARED!'; S.sub = '+' + bonus + ' bonus · Encore waves next'; S.bannerT = S.bannerMax = 3.2;
    g.fx.flash(COL.gold, 0.35); g.fx.shake(12, 0.5); g.fx.hitstop(0.12); g.buzz([40, 30, 80]);
    for (var k = 0; k < 5; k++) g.fx.burst(h.x + (k - 2) * 30, h.y, [COL.gold, COL.pink, COL.cyan, COL.violet, COL.green][k], 30, 360, 3.6, 1.1);
    g.fx.ring(h.x, h.y, COL.gold, 220, 0.8);
    g.sfx('win');
    [0, 2, 4, 7, 9, 12].forEach(function (n, i) { TA.tone({ f: TA.note(n, 523), d: 0.2, type: 'triangle', v: 0.11, at: 0.15 + i * 0.1 }); });
    // the arena breathes out: every hunter pops
    for (var i = S.hunters.length - 1; i >= 0; i--) { var o = S.hunters[i]; g.fx.burst(o.x, o.y, HUNT[o.type].col, 14, 220); }
    S.hunters.length = 0; S.spawns.length = 0; S.pulses.length = 0;
    S.clearT = 3.4;
  }
  /* where a callout points: its object, or the nearest live thing of that kind */
  function callPos(c) {
    var o = c.obj, i, best = null, bd = 1e9, list;
    if (S.critters.indexOf(o) >= 0 || S.hunters.indexOf(o) >= 0 || S.spawns.indexOf(o) >= 0) return o;
    list = c.kind === 'gold' ? S.critters : S.hunters;
    for (i = 0; i < list.length; i++) {
      var q = list[i];
      if (c.kind === 'gold' ? q.kind !== 'gold' : q.type !== c.kind) continue;
      var d = TA.dist(q.x, q.y, c.x, c.y); if (d < bd) { bd = d; best = q; }
    }
    if (best) c.obj = best;
    return best;
  }
  function queueCall(kind, obj) {
    if (S.seen[kind]) return;
    S.seen[kind] = 1; S.callQ.push({ kind: kind, obj: obj, x: obj.x, y: obj.y });
  }

  /* ---------- spawning (fair: never on or next to the player) ---------- */
  function pickSpot(g, minPen, minLine, margin) {
    var r = S.srng, best = null, bestScore = -1;
    for (var k = 0; k < 60; k++) {
      var x = PAD + margin + r() * (W - 2 * (PAD + margin)), y = TOP + margin + r() * (H - TOP - PAD - 2 * margin);
      var dp = TA.dist(x, y, S.pen.x, S.pen.y), dl = lineDist(x, y);
      if (dp >= minPen && dl >= minLine) return { x: x, y: y };
      var sc = Math.min(dp / minPen, dl / minLine);
      if (sc > bestScore) { bestScore = sc; best = { x: x, y: y }; }
    }
    // fallback: the corner farthest from the pen (always >= 290 px away in this arena)
    var cs = [[PAD + margin, TOP + margin], [W - PAD - margin, TOP + margin], [PAD + margin, H - PAD - margin], [W - PAD - margin, H - PAD - margin]];
    var far = null, fd = -1;
    cs.forEach(function (c) { var d = TA.dist(c[0], c[1], S.pen.x, S.pen.y); if (d > fd) { fd = d; far = { x: c[0], y: c[1] }; } });
    return far;
  }
  function spawnCritter(g, instant) {
    var r = S.srng, golds = 0;
    for (var i = 0; i < S.critters.length; i++) if (S.critters[i].kind === 'gold') golds++;
    var kind = r() < (S.wave >= 2 ? 0.12 : 0.07) && golds < 2 ? 'gold' : (r() < 0.45 ? 'cyan' : 'green');
    var p = pickSpot(g, SAFE_CRIT, 24, 22);
    var c = { id: ++S.idc, kind: kind, x: p.x, y: p.y, h: r() * 6.283, wob: 0, t: r() * 10, born: instant ? 1 : 0, squish: 0 };
    S.critters.push(c);
    if (kind === 'gold') queueCall('gold', c);
  }
  function spawnHunter(g, type) {
    var p = pickSpot(g, SAFE_PEN, SAFE_LINE, 26);
    var pd = TA.dist(p.x, p.y, S.pen.x, S.pen.y);
    var sp = { type: type, x: p.x, y: p.y, t: 0, dur: type === 'warden' ? 1.8 : 1.0 };
    S.spawns.push(sp);
    queueCall(type, sp);
    spawnLog.push({ type: type, wave: S.wave, penDist: pd, lineDist: lineDist(p.x, p.y), stage: 'pick' });
  }
  function makeHunter(g, type, x, y) {
    var d = HUNT[type], r = g.rng;
    var h = { id: ++S.idc, type: type, x: x, y: y, r: d.r, h: Math.atan2(S.pen.y - y, S.pen.x - x) + (r() - 0.5) * 1.6,
      sp: d.sp * (type === 'warden' ? 1 : speedMul()), ang: r() * 6.28, wob: 0, safe: 0, st: 'move', stT: 1.6 + r() * 1.5, ax: 0, ay: 0,
      shield: type === 'shielded' ? 1 : type === 'warden' ? WARDEN_HITS - 1 : 0, shieldT: 0, stun: 0, pulseT: type === 'warden' ? 4 : 0, charge: 0 };
    return h;
  }
  function huntersOf(type) {
    var n = 0, i;
    for (i = 0; i < S.hunters.length; i++) if (S.hunters[i].type === type) n++;
    for (i = 0; i < S.spawns.length; i++) if (S.spawns[i].type === type) n++;
    return n;
  }

  /* ---------- line ---------- */
  function drawing() { return S.ptrDraw || S.keyDraw; }
  function letGo(g, quiet) {
    if (S.trail.length > 1) {
      var pts = S.trail.slice(); pts.push({ x: S.pen.x, y: S.pen.y, a: 0 });
      S.dissolve.push({ pts: pts, t: 0.35 });
      if (!quiet) TA.tone({ f: 520, f2: 260, d: 0.12, type: 'sine', v: 0.06 });
    }
    S.trail.length = 0; S.drawLen = 0;
  }
  function addPoint(g) {
    var p = S.pen, t = S.trail;
    if (!t.length) { t.push({ x: p.x, y: p.y, a: 0 }); return; }
    var l = t[t.length - 1], d = TA.dist(l.x, l.y, p.x, p.y);
    if (d < STEP) return;
    // does the new segment cross an older part of the line?
    var hit = -1, X = null;
    for (var i = 0; i < t.length - 3; i++) {
      var q = segInter(l.x, l.y, p.x, p.y, t[i].x, t[i].y, t[i + 1].x, t[i + 1].y);
      if (q) { hit = i; X = q; break; }
    }
    if (hit > -1) {
      var poly = [X];
      for (var j = hit + 1; j < t.length; j++) poly.push(t[j]);
      poly.push({ x: X.x, y: X.y });
      closeLoop(g, poly);
      return;
    }
    // or come back right next to an older point (forgiving close)
    if (t.length > 14 && S.drawLen > 140) {
      for (var k = 0; k < t.length - 14; k++) {
        if (TA.dist(p.x, p.y, t[k].x, t[k].y) < 17) {
          var poly2 = [];
          for (var m = k; m < t.length; m++) poly2.push(t[m]);
          poly2.push({ x: p.x, y: p.y });
          closeLoop(g, poly2);
          return;
        }
      }
    }
    t.push({ x: p.x, y: p.y, a: 0 });
    S.drawLen += d; S.tickLen += d;
    if (S.tickLen > 70) {
      S.tickLen = 0;
      TA.tone({ f: 330 + Math.min(500, S.drawLen * 0.45), d: 0.035, type: 'sine', v: 0.045 });
    }
  }

  function closeLoop(g, poly) {
    var A = area(poly);
    S.trail.length = 0; S.drawLen = 0;
    if (A < MIN_AREA) { S.trail.push({ x: S.pen.x, y: S.pen.y, a: 0 }); return; }
    S.loops++;
    var cen = centroid(poly), got = [], sum = 0, crit = 0, i;
    for (i = S.critters.length - 1; i >= 0; i--) {
      var c = S.critters[i];
      if (c.born < 0.5 || !inside(poly, c.x, c.y)) continue;
      S.critters.splice(i, 1);
      got.push({ x: c.x, y: c.y, col: CRIT[c.kind].col, val: CRIT[c.kind].val, kind: c.kind });
      sum += CRIT[c.kind].val; crit += c.kind === 'gold' ? 2 : 1;
    }
    var spawnMinis = [], wardenDown = null;
    for (i = S.hunters.length - 1; i >= 0; i--) {
      var h = S.hunters[i];
      if (!inside(poly, h.x, h.y)) continue;
      if (h.type === 'warden') {
        S.got++;
        if (h.shield > 0) {
          h.shield--; h.stun = 2;
          got.push({ x: h.x, y: h.y, col: COL.gold, val: 100, shield: true, warden: true }); sum += 100;
          g.fx.text(h.x, h.y - 40, WARDEN_HITS - S.got + ' MORE!', COL.gold, 18);
          continue;
        }
        S.hunters.splice(i, 1); S.kills++; wardenDown = h;
        got.push({ x: h.x, y: h.y, col: COL.gold, val: HUNT.warden.val, hunter: true }); sum += HUNT.warden.val;
        continue;
      }
      if (h.shield > 0) {
        h.shield = 0; h.shieldT = 5; h.stun = 1.0;
        got.push({ x: h.x, y: h.y, col: COL.blue, val: 25, shield: true });
        sum += 25;
        continue;
      }
      S.hunters.splice(i, 1);
      S.kills++;
      got.push({ x: h.x, y: h.y, col: HUNT[h.type].col, val: HUNT[h.type].val, hunter: true });
      sum += HUNT[h.type].val;
      if (h.type === 'splitter') spawnMinis.push(h);
    }
    // a trapped spawn marker is cancelled too (counts as a hunter kill)
    for (i = S.spawns.length - 1; i >= 0; i--) {
      var s = S.spawns[i];
      if (inside(poly, s.x, s.y)) { S.spawns.splice(i, 1); got.push({ x: s.x, y: s.y, col: HUNT[s.type].col, val: 20, hunter: true }); sum += 20; }
    }
    var n = got.length, mult = Math.min(12, n), pts = sum * mult;
    S.fills.push({ poly: poly, t: 0, max: 0.6, col: n === 0 ? 'rgba(53,217,242,' : (n >= 4 ? 'rgba(255,209,102,' : 'rgba(53,217,242,') });
    if (n === 0) {
      g.fx.ring(cen.x, cen.y, 'rgba(53,217,242,0.6)', 40, 0.3);
      TA.tone({ f: 260, f2: 200, d: 0.1, type: 'triangle', v: 0.08 });
      S.trail.push({ x: S.pen.x, y: S.pen.y, a: 0 });
      return;
    }
    S.caught += crit;
    if (n > S.bestCombo) S.bestCombo = n;
    g.addScore(pts);
    // juice: every catch pops, and the notes climb with the combo
    for (i = 0; i < got.length; i++) {
      var o = got[i];
      g.fx.burst(o.x, o.y, o.col, o.hunter ? 22 : 12, o.hunter ? 300 : 200, o.hunter ? 3.4 : 2.6);
      g.fx.ring(o.x, o.y, o.col, o.hunter ? 42 : 26, 0.35);
      if (i < 9) TA.tone({ f: TA.note(Math.min(13, i + (n > 3 ? 2 : 0)), 523), d: 0.09, type: o.hunter ? 'sawtooth' : 'square', v: 0.09, at: i * 0.045 });
      if (o.hunter || o.shield) g.fx.text(o.x, o.y - 14, o.warden ? 'CRACK!' : o.shield ? 'SHIELD!' : '+' + o.val, o.warden ? COL.gold : o.shield ? COL.blue : COL.pink, o.warden ? 17 : 13);
      if (!o.hunter && !o.shield && S.fly.length < 30) S.fly.push({ x: o.x, y: o.y, t: 0, d: 0.45 + i * 0.04, col: o.col });
    }
    var label = n >= 2 ? (n === 2 ? 'DOUBLE' : n === 3 ? 'TRIPLE' : 'x' + mult + ' TRAP!') : '';
    g.fx.text(cen.x, cen.y, '+' + pts, n >= 3 ? COL.gold : COL.white, 18 + Math.min(16, n * 2));
    if (label) S.comboFlash = { text: label, t: 1.0, big: n >= 4 };
    g.fx.ring(cen.x, cen.y, n >= 4 ? COL.gold : COL.cyan, 60 + n * 12, 0.45);
    S.edge = 1;
    if (got.some(function (o) { return o.hunter || o.warden; })) { g.sfx('boom'); g.fx.shake(6 + Math.min(8, n), 0.25); g.buzz(25); }
    else g.fx.shake(2 + Math.min(6, n), 0.15);
    if (n >= 4) { g.fx.hitstop(0.06); g.fx.flash(COL.gold, 0.12); g.sfx('combo', n); }
    // splitters break into two fast minis that start harmless and fly away from the pen
    spawnMinis.forEach(function (sp) {
      for (var k = 0; k < 2; k++) {
        var a = Math.atan2(sp.y - S.pen.y, sp.x - S.pen.x) + (k ? 0.8 : -0.8);
        var m = makeHunter(g, 'mini', C(sp.x + Math.cos(a) * 10, PAD + 8, W - PAD - 8), C(sp.y + Math.sin(a) * 10, TOP + 8, H - PAD - 8));
        m.h = a; m.safe = 1.1;
        S.hunters.push(m);
        if (k === 0) queueCall('mini', m);
      }
      g.fx.text(sp.x, sp.y + 16, 'SPLIT!', '#FF8FC8', 12);
    });
    if (wardenDown) { arenaCleared(g, wardenDown); return; }
    // wave progress (endless); the boss wave counts Warden hits instead
    if (!isDaily(g) && !(S.wave === FINAL_W && !S.won)) {
      S.got += crit;
      if (S.got >= S.goal) waveClear(g);
    }
    S.trail.push({ x: S.pen.x, y: S.pen.y, a: 0 });
  }

  function waveClear(g) {
    g.fx.ring(W / 2, (TOP + H) / 2, ZN[S.zone].a, 260, 0.6);
    g.fx.text(W / 2, H * 0.36 - 40, 'WAVE ' + S.wave + ' CLEAR', COL.green, 20);
    TA.tone({ f: 523, f2: 1046, d: 0.25, type: 'triangle', v: 0.1 });
    nextWave(g);
  }

  /* ---------- losing a life ---------- */
  function hurt(g, by) {
    if (S.pen.inv > 0 || S.phase !== 'play') return;
    S.lives--; g.stat('lives', S.lives);
    var pts = S.trail.slice(); pts.push({ x: S.pen.x, y: S.pen.y });
    for (var i = 0; i < pts.length; i += 3) g.fx.burst(pts[i].x, pts[i].y, i % 2 ? COL.cyan : COL.white, 3, 160, 2.2, 0.6);
    S.trail.length = 0; S.drawLen = 0;
    S.keyDraw = false; // keys must move again to draw
    S.pen.inv = 1.7;
    g.fx.flash(COL.red, 0.35); g.fx.shake(11, 0.4); g.fx.hitstop(0.1); g.sfx('hurt'); g.buzz([30, 30, 70]);
    g.fx.text(S.pen.x, S.pen.y - 24, 'SNAP!', COL.red, 20);
    // push nearby hunters away so the next moment is fair
    for (var k = 0; k < S.hunters.length; k++) {
      var h = S.hunters[k], d = TA.dist(h.x, h.y, S.pen.x, S.pen.y);
      if (d < 170) { h.h = Math.atan2(h.y - S.pen.y, h.x - S.pen.x); h.st = 'move'; h.stT = 2; h.safe = Math.max(h.safe, 0.6); h.push = 1; }
    }
    if (by) g.fx.burst(by.x, by.y, COL.pink, 10, 220);
    if (S.lives <= 0) {
      S.phase = 'dead'; S.deathT = 0; g.timeScale = 0.4;
      g.fx.burst(S.pen.x, S.pen.y, COL.cyan, 60, 380, 4); g.sfx('boom');
    }
  }

  /* ---------- update ---------- */
  function movePen(g, dt) {
    var p = S.pen, kk = g.keys, ax = 0, ay = 0;
    if (kk.ArrowLeft || kk.KeyA) ax -= 1; if (kk.ArrowRight || kk.KeyD) ax += 1;
    if (kk.ArrowUp || kk.KeyW) ay -= 1; if (kk.ArrowDown || kk.KeyS) ay += 1;
    var tx = null, ty = null;
    if (ax || ay) {
      var l = Math.hypot(ax, ay); S.glide = null;
      tx = p.x + ax / l * SPEED * dt * 1.0001; ty = p.y + ay / l * SPEED * dt * 1.0001;
      S.mouseLive = false;
    } else if (S.touch && S.tgt) { tx = S.tgt.x; ty = S.tgt.y; }
    else if (S.glide) { tx = S.glide.x; ty = S.glide.y; if (TA.dist(p.x, p.y, tx, ty) < 2) S.glide = null; }
    else if (S.mouseLive && S.mouse) { tx = S.mouse.x; ty = S.mouse.y; }
    if (tx != null) {
      var dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), mx = SPEED * dt;
      if (d > mx) { dx = dx / d * mx; dy = dy / d * mx; }
      if (d > 0.5) { p.fx = dx / Math.max(1e-6, Math.hypot(dx, dy)); p.fy = dy / Math.max(1e-6, Math.hypot(dx, dy)); }
      p.x = C(p.x + dx, PAD + p.r, W - PAD - p.r);
      p.y = C(p.y + dy, TOP + p.r, H - PAD - p.r);
    }
  }

  function steer(h, target, rate, dt) {
    var want = Math.atan2(target.y - h.y, target.x - h.x), diff = want - h.h;
    while (diff > Math.PI) diff -= 6.2832; while (diff < -Math.PI) diff += 6.2832;
    h.h += C(diff, -rate * dt, rate * dt);
  }
  function nearestLinePoint(h, maxD) {
    var t = S.trail, best = null, bd = maxD;
    for (var i = 0; i < t.length; i += 2) { var d = TA.dist(h.x, h.y, t[i].x, t[i].y); if (d < bd) { bd = d; best = t[i]; } }
    return best;
  }
  function bounce(o, r) {
    if (o.x < PAD + r) { o.x = PAD + r; o.h = Math.PI - o.h; }
    if (o.x > W - PAD - r) { o.x = W - PAD - r; o.h = Math.PI - o.h; }
    if (o.y < TOP + r) { o.y = TOP + r; o.h = -o.h; }
    if (o.y > H - PAD - r) { o.y = H - PAD - r; o.h = -o.h; }
  }

  function updateHunters(g, dt, live) {
    var r = g.rng, i;
    var hunt = Math.min(2.0, 0.55 + S.wave * 0.12); // how hard hunters turn toward the line
    for (i = 0; i < S.hunters.length; i++) {
      var h = S.hunters[i];
      h.ang += dt * (h.type === 'darter' ? 2 : 3.2);
      if (h.safe > 0) h.safe -= dt;
      if (h.stun > 0) { h.stun -= dt; continue; }
      if (h.shieldT > 0) { h.shieldT -= dt; if (h.shieldT <= 0 && h.type === 'shielded') { h.shield = 1; if (live) { g.fx.ring(h.x, h.y, COL.blue, 26, 0.3); } } }
      h.wob += (r() - 0.5) * 6 * dt; h.wob *= Math.exp(-1.5 * dt);
      var sp = h.sp;
      if (h.type === 'darter') {
        h.stT -= dt;
        if (h.st === 'move') {
          h.h += h.wob * dt;
          if (live) steer(h, S.pen, 0.8, dt);
          if (h.stT <= 0 && live && TA.dist(h.x, h.y, S.pen.x, S.pen.y) < 360) { h.st = 'aim'; h.stT = 0.75; }
          else if (h.stT <= 0) h.stT = 0.5;
        } else if (h.st === 'aim') {
          sp = 0;
          // aim tracks the pen for the first part of the warning, then locks
          if (h.stT > 0.3) { h.ax = S.pen.x; h.ay = S.pen.y; }
          if (h.stT <= 0) { h.st = 'dash'; h.stT = 0.42; h.h = Math.atan2(h.ay - h.y, h.ax - h.x); if (live) TA.tone({ noise: true, f: 700, f2: 3200, d: 0.16, v: 0.08, hp: true }); }
        } else if (h.st === 'dash') {
          sp = 470 * Math.min(1.25, speedMul() * 0.9);
          if (h.stT <= 0) { h.st = 'move'; h.stT = 2.3 + r() * 1.4 - Math.min(0.8, S.wave * 0.05); }
        }
      } else {
        h.h += h.wob * dt * (h.type === 'warden' ? 0.4 : 1);
        if (live && h.safe <= 0) {
          var lp = S.trail.length && h.type !== 'warden' ? nearestLinePoint(h, 230) : null;
          if (lp) steer(h, lp, hunt, dt);
          else steer(h, S.pen, h.type === 'mini' ? 0.9 : h.type === 'warden' ? 0.5 : 0.35, dt);   /* the Warden ignores the line: it stalks your spark */
        }
        if (h.push) { sp *= 1.6; h.push -= dt; if (h.push <= 0) h.push = 0; }
        if (h.type === 'warden' && live) {
          /* it glows for a second, then sends out a pulse ring that snaps open lines */
          if (h.charge > 0) {
            sp *= 0.2; h.charge -= dt;
            if (h.charge <= 0) { S.pulses.push({ x: h.x, y: h.y, r: h.r, max: 175 }); TA.tone({ f: 220, f2: 70, d: 0.45, type: 'sawtooth', v: 0.09 }); g.fx.shake(4, 0.2); }
          } else {
            h.pulseT -= dt;
            if (h.pulseT <= 0) { h.charge = 1.0; h.pulseT = 6 + r() * 1.5; TA.tone({ f: 160, f2: 480, d: 0.9, type: 'triangle', v: 0.06 }); }
          }
        }
      }
      h.x += Math.cos(h.h) * sp * dt; h.y += Math.sin(h.h) * sp * dt;
      bounce(h, h.r);
      if (!live || S.phase !== 'play') continue;
      if (h.safe > 0) continue;
      // contact with the pen or the open line
      var reach = h.r + (h.shield ? 5 : 0);
      if (TA.dist(h.x, h.y, S.pen.x, S.pen.y) < reach + S.pen.r - 1) { hurt(g, h); continue; }
      if (S.trail.length && S.pen.inv <= 0) {
        var ld = lineDist(h.x, h.y);
        if (ld < reach + 2) hurt(g, h);
        else if (ld < reach + 40) S.warnT = 0.12;
      }
    }
  }

  function updateCritters(g, dt) {
    var r = g.rng;
    for (var i = 0; i < S.critters.length; i++) {
      var c = S.critters[i], d = CRIT[c.kind];
      c.t += dt; if (c.born < 1) c.born = Math.min(1, c.born + dt * 2.2);
      c.wob += (r() - 0.5) * 5 * dt; c.wob *= Math.exp(-1.2 * dt);
      c.h += c.wob * dt;
      var sp = d.sp;
      // loose herding: drift toward nearby friends, so groups form
      var cx = 0, cy = 0, n = 0;
      for (var j = 0; j < S.critters.length; j++) {
        if (j === i) continue;
        var o = S.critters[j], dd = TA.dist(c.x, c.y, o.x, o.y);
        if (dd < 120 && dd > 26) { cx += o.x; cy += o.y; n++; }
        if (dd < 20 && dd > 0) { c.x += (c.x - o.x) / dd * 20 * dt; c.y += (c.y - o.y) / dd * 20 * dt; }
      }
      if (n) steer(c, { x: cx / n, y: cy / n }, 0.8, dt);
      // shy of hunters; gold ones are shy of the pen too
      for (var k = 0; k < S.hunters.length; k++) {
        var h = S.hunters[k], hd = TA.dist(c.x, c.y, h.x, h.y);
        if (hd < 70) { steer(c, { x: c.x * 2 - h.x, y: c.y * 2 - h.y }, 2.2, dt); sp *= 1.4; }
      }
      if (c.kind === 'gold' && S.phase === 'play' && TA.dist(c.x, c.y, S.pen.x, S.pen.y) < 95) { steer(c, { x: c.x * 2 - S.pen.x, y: c.y * 2 - S.pen.y }, 2.5, dt); sp *= 1.5; }
      c.x += Math.cos(c.h) * sp * dt; c.y += Math.sin(c.h) * sp * dt;
      bounce(c, d.r);
      if (c.squish > 0) c.squish -= dt;
    }
  }

  function update(g, dt) {
    var i;
    S.elapsed += dt; S.clock += dt;
    if (S.warnT > 0) S.warnT -= dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.comboFlash) { S.comboFlash.t -= dt; if (S.comboFlash.t <= 0) S.comboFlash = null; }
    for (i = S.fills.length - 1; i >= 0; i--) { S.fills[i].t += dt; if (S.fills[i].t >= S.fills[i].max) S.fills.splice(i, 1); }
    for (i = S.dissolve.length - 1; i >= 0; i--) { S.dissolve[i].t -= dt; if (S.dissolve[i].t <= 0) S.dissolve.splice(i, 1); }

    updateFx(g, dt);
    if (S.phase === 'dead') {
      S.deathT += dt;
      updateCritters(g, dt); updateHunters(g, dt, false);
      if (S.deathT > 0.55) {
        g.timeScale = 1;
        g.over({ title: isDaily(g) ? 'Out of lives' : 'Line snapped', message: isDaily(g) ? 'Lasted ' + Math.floor(S.elapsed) + ' of 90 seconds.' : S.won ? 'You beat the Warden and reached Encore ' + Math.max(1, S.wave - FINAL_W) + '.' : 'You reached wave ' + S.wave + ' of ' + FINAL_W + '.', stats: stats() });
      }
      return;
    }
    if (S.clearT > 0) {
      /* the ending's breath: no hunters, critters keep drifting, then Encore */
      S.clearT -= dt;
      movePen(g, dt); if (S.pen.inv > 0) S.pen.inv -= dt;
      updateCritters(g, dt);
      if (S.clearT <= 0) nextWave(g);
      return;
    }

    // daily: a 90 second arena, waves rise with the clock
    if (isDaily(g)) {
      var left = DAILY_T - S.elapsed;
      var w = 1 + Math.floor(S.elapsed / 12);
      if (w > S.wave) nextWave(g);
      var sec = Math.ceil(left);
      if (sec <= 10 && sec !== S.lastSec && sec > 0) { S.lastSec = sec; g.sfx('tick'); }
      if (left <= 0) {
        letGo(g, true);
        S.phase = 'done';
        g.fx.flash(COL.gold, 0.2);
        g.over({ title: 'Time!', message: '90 seconds in the arena, ' + S.lives + (S.lives === 1 ? ' life' : ' lives') + ' left.', stats: stats(), delay: 500 });
        return;
      }
    }

    // pen + line
    movePen(g, dt);
    if (S.pen.inv > 0) S.pen.inv -= dt;
    if (drawing() && S.pen.inv <= 0.9) addPoint(g);
    else if (!drawing() && S.trail.length) letGo(g);
    for (i = 0; i < S.trail.length; i++) S.trail[i].a += dt;
    var aged = 0;
    while (S.trail.length && S.trail[0].a > LIFE) { S.trail.shift(); aged++; }
    if (aged && S.trail.length < 2) S.drawLen = 0;

    // spawns
    S.huntTimer -= dt;
    if (S.huntTimer <= 0) {
      var q = quota(S.wave, g), order = ['hunter', 'darter', 'splitter', 'shielded'];
      for (i = 0; i < order.length; i++) {
        if (huntersOf(order[i]) + (order[i] === 'splitter' ? 0 : 0) < q[order[i]]) { spawnHunter(g, order[i]); break; }
      }
      S.huntTimer = 1.4;
    }
    for (i = S.spawns.length - 1; i >= 0; i--) {
      var s = S.spawns[i];
      s.t += dt;
      if (s.t >= s.dur) {
        // still fair at the moment it wakes: wait while the pen or line is close
        var pd = TA.dist(s.x, s.y, S.pen.x, S.pen.y), ld = lineDist(s.x, s.y);
        if (pd < 100 || ld < 36) { s.dur += 0.2; continue; }
        S.spawns.splice(i, 1);
        S.hunters.push(makeHunter(g, s.type, s.x, s.y));
        spawnLog.push({ type: s.type, wave: S.wave, penDist: pd, lineDist: ld, stage: 'wake' });
        g.fx.burst(s.x, s.y, HUNT[s.type].col, 10, 160);
        TA.tone({ f: 180, f2: 420, d: 0.12, type: 'sawtooth', v: 0.05 });
      }
    }
    S.critTimer -= dt;
    if (S.critTimer <= 0 && S.critters.length < critTarget(g)) { spawnCritter(g); S.critTimer = 0.7; }

    updateCritters(g, dt);
    updateHunters(g, dt, true);
    // Warden pulses: an expanding ring that snaps the open line where it passes
    for (i = S.pulses.length - 1; i >= 0; i--) {
      var pu = S.pulses[i]; pu.r += 260 * dt;
      if (pu.r > pu.max) { S.pulses.splice(i, 1); continue; }
      if (S.trail.length > 1 && S.pen.inv <= 0 && S.phase === 'play') {
        for (var k = 0; k < S.trail.length; k += 2) {
          var tp = S.trail[k];
          if (Math.abs(TA.dist(tp.x, tp.y, pu.x, pu.y) - pu.r) < 7) { hurt(g, { x: tp.x, y: tp.y }); break; }
        }
      }
    }
  }
  /* fx bookkeeping: callouts (one at a time, with a short slow-mo for hunters),
     sparks flying to the wave bar, the pen's comet tail */
  function updateFx(g, dt) {
    var i;
    if (S.edge > 0) S.edge = Math.max(0, S.edge - dt * 2);
    if (S.barPulse > 0) S.barPulse = Math.max(0, S.barPulse - dt * 3);
    for (i = S.fly.length - 1; i >= 0; i--) {
      var f = S.fly[i]; f.t += dt;
      if (f.t >= f.d) { S.fly.splice(i, 1); S.barPulse = 1; if (i % 3 === 0) TA.tone({ f: 1500 + (i % 5) * 120, d: 0.03, type: 'sine', v: 0.03 }); }
    }
    S.penTrail.push({ x: S.pen.x, y: S.pen.y }); if (S.penTrail.length > 9) S.penTrail.shift();
    if (S.call) {
      S.call.t += dt;
      if (S.call.slow && S.phase === 'play') g.timeScale = S.call.t < 0.8 ? 0.55 : 1;
      if (S.call.t > S.call.life) { S.call = null; if (S.phase === 'play') g.timeScale = 1; }
    }
    if (!S.call && S.callQ.length && S.elapsed > 5.4 && S.bannerT <= 0.2 && S.phase === 'play') {
      var c = S.callQ.shift();
      if (!callPos(c)) { S.seen[c.kind] = 0; return; }   // it is gone already: wait for the next one
      c.t = 0; c.life = 2.8; c.slow = c.kind !== 'gold'; S.call = c;
      TA.tone({ f: 880, f2: 1320, d: 0.12, type: 'triangle', v: 0.09 }); TA.tone({ f: 1320, d: 0.1, type: 'triangle', v: 0.06, at: 0.12 });
    }
  }

  function stats() {
    return [['Wave', String(S.wave)], ['Loops', String(S.loops)], ['Best combo', 'x' + S.bestCombo], ['Hunters trapped', String(S.kills)]];
  }

  /* ---------- drawing ---------- */
  function star(ctx, x, y, r, n, rot, inner) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = rot + i * Math.PI / n, rr = i % 2 ? r * inner : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function poly(ctx, x, y, r, n, rot) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) { var a = rot + i / n * 6.2832; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }

  /* one cached floor per zone: a hex lattice in the zone's colours */
  var bgCache = {};
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function bgLayer(z) {
    if (bgCache[z]) return bgCache[z];
    var Z = ZN[z], c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createRadialGradient(W / 2, H * 0.55, 40, W / 2, H * 0.55, H * 0.8);
    gr.addColorStop(0, Z.bg); gr.addColorStop(1, COL.bg);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var R = 22, hw = R * Math.sqrt(3);
    x.lineWidth = 1;
    for (var row = 0, yy = TOP; yy < H + R; row++, yy += R * 1.5) {
      for (var xx = PAD + (row % 2 ? hw / 2 : 0); xx < W + hw; xx += hw) {
        x.strokeStyle = (row + Math.round(xx / hw)) % 3 ? hexA(Z.b, 0.07) : hexA(Z.a, 0.11);
        x.beginPath();
        for (var k = 0; k < 6; k++) { var a = Math.PI / 6 + k * Math.PI / 3; x.lineTo(xx + Math.cos(a) * R, yy + Math.sin(a) * R); }
        x.closePath(); x.stroke();
        x.fillStyle = hexA(Z.a, 0.18); x.fillRect(xx - 1, yy - 1, 2, 2);
      }
    }
    bgCache[z] = c; return c;
  }
  var motes = [];
  function drawBg(g, ctx) {
    var Z = ZN[S.zone], t = S.clock;
    ctx.drawImage(bgLayer(S.zone), 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(PAD - 4, TOP - 4, W - 2 * PAD + 8, H - TOP - PAD + 8); ctx.clip();
    // slow drifting glows and two layers of motes
    for (var b = 0; b < 3; b++) {
      var bx = W / 2 + Math.sin(t * 0.13 + b * 2.1) * 150, by = TOP + 260 + Math.cos(t * 0.11 + b * 1.7) * 200;
      glow(ctx, bx, by, 170, b === 1 ? Z.b : Z.a, 0.16);
    }
    if (!motes.length) for (var m = 0; m < 44; m++) motes.push({ x: Math.random() * W, y: Math.random() * H, z: m % 2 ? 0.5 : 1, ph: Math.random() * 6 });
    for (m = 0; m < motes.length; m++) {
      var o = motes[m], my = ((o.y - t * 9 * o.z) % (H - TOP) + (H - TOP)) % (H - TOP) + TOP, mx = o.x + Math.sin(t * 0.6 + o.ph) * 8;
      ctx.fillStyle = hexA(m % 3 ? Z.a : Z.b, (0.25 + 0.2 * Math.sin(t * 2 + o.ph)) * o.z);
      ctx.fillRect(mx, my, 1.5 + o.z, 1.5 + o.z);
    }
    ctx.restore();
    // arena edge: pulses on every catch, corner brackets
    ctx.save();
    var e = S.edge;
    ctx.strokeStyle = hexA(Z.a, 0.45 + 0.12 * Math.sin(g.t * 2) + 0.4 * e);
    ctx.lineWidth = 2 + e * 2;
    TA.rrect(ctx, PAD - 4, TOP - 4, W - 2 * PAD + 8, H - TOP - PAD + 8, 14); ctx.stroke();
    ctx.strokeStyle = hexA(Z.a, 0.12 + 0.2 * e); ctx.lineWidth = 8 + e * 6; ctx.stroke();
    ctx.strokeStyle = Z.b; ctx.lineWidth = 3; ctx.lineCap = 'round';
    var L = 20, x0 = PAD - 4, y0 = TOP - 4, x1 = W - PAD + 4, y1 = H - PAD + 4;
    [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(function (cn) {
      ctx.beginPath(); ctx.moveTo(cn[0], cn[1] + cn[3] * L); ctx.lineTo(cn[0], cn[1]); ctx.lineTo(cn[0] + cn[2] * L, cn[1]); ctx.stroke();
    });
    ctx.restore();
  }

  function drawCritter(ctx, c, t) {
    var d = CRIT[c.kind], k = TA.ease(c.born), r = d.r * k;
    if (r < 0.5) return;
    var sq = 1 + Math.sin(c.t * 6) * 0.08;
    glow(ctx, c.x, c.y, r * 3.4, d.col, 0.75 * k);
    ctx.save();
    ctx.translate(c.x, c.y);
    // little feet paddling, and two antennae with glowing tips
    ctx.fillStyle = d.col; ctx.globalAlpha = 0.8;
    for (var f = -1; f <= 1; f += 2) { var fp = Math.sin(c.t * 12 + f) * 2; ctx.beginPath(); ctx.arc(f * r * 0.5 + fp * 0.3, r * 0.92, r * 0.22, 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.strokeStyle = d.col; ctx.lineWidth = 1.4;
    for (var an = -1; an <= 1; an += 2) {
      var sw = Math.sin(c.t * 4 + an) * 0.25, ax = an * r * 0.35, tx = an * r * 0.75 + sw * r, ty = -r * 1.45;
      ctx.beginPath(); ctx.moveTo(ax, -r * 0.7); ctx.quadraticCurveTo(ax + an * r * 0.2, -r * 1.2, tx, ty); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(tx, ty, r * 0.16, 0, 6.2832); ctx.fill();
    }
    ctx.scale(sq, 2 - sq);
    ctx.fillStyle = d.col;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.35, r * 0.35, 0, 6.2832); ctx.fill();
    // eyes look where it is going
    var ex = Math.cos(c.h) * r * 0.25, ey = Math.sin(c.h) * r * 0.25;
    ctx.fillStyle = '#0B0E1A';
    var blink = (c.t % 3.7) < 0.12 ? 0.25 : 1;
    ctx.beginPath(); ctx.ellipse(-r * 0.32 + ex, ey + 1, r * 0.17, r * 0.17 * blink, 0, 0, 6.2832); ctx.ellipse(r * 0.32 + ex, ey + 1, r * 0.17, r * 0.17 * blink, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
    if (c.kind === 'gold') {
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.4 + 0.3 * Math.sin(t * 5)) + ')'; ctx.lineWidth = 1.5;
      star(ctx, c.x, c.y, r + 6, 4, t * 1.5, 0.45); ctx.stroke();
    }
  }

  function drawWarden(ctx, h, t) {
    var r = h.r, ch = h.charge > 0 ? 1 - h.charge : 0;
    glow(ctx, h.x, h.y, r * 3.4 + ch * 30, h.charge > 0 ? COL.red : COL.gold, 0.7 + ch * 0.3);
    ctx.save(); ctx.translate(h.x, h.y);
    // crown of spikes, slowly turning
    ctx.fillStyle = '#1a0d10'; ctx.strokeStyle = h.charge > 0 ? COL.red : COL.gold; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    star(ctx, 0, 0, r * 1.3, 10, h.ang * 0.4, 0.68); ctx.fill(); ctx.stroke();
    // armour layers still to crack
    for (var k = 0; k < h.shield; k++) {
      ctx.strokeStyle = k === 0 ? COL.pink : k === 1 ? COL.violet : COL.blue; ctx.lineWidth = 2.5;
      poly(ctx, 0, 0, r * 0.95 - k * 5.5, 6, -h.ang * 0.3 + k * 0.5); ctx.stroke();
    }
    // the eye follows your spark
    var ea = Math.atan2(S.pen.y - h.y, S.pen.x - h.x);
    ctx.fillStyle = '#fff2c6'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.42, r * 0.3, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = h.charge > 0 ? COL.red : '#2a0d14'; ctx.beginPath(); ctx.arc(Math.cos(ea) * r * 0.16, Math.sin(ea) * r * 0.1, r * 0.17, 0, 6.2832); ctx.fill();
    ctx.restore();
    if (h.charge > 0) {
      ctx.strokeStyle = 'rgba(255,79,123,' + (0.3 + 0.6 * ch) + ')'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(h.x, h.y, r + 10 + ch * 30, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
    }
    if (h.stun > 0) {
      ctx.fillStyle = COL.gold;
      for (var s2 = 0; s2 < 4; s2++) { var aa = t * 5 + s2 * 1.57; ctx.beginPath(); ctx.arc(h.x + Math.cos(aa) * (r + 8), h.y - r - 6 + Math.sin(aa) * 4, 2.4, 0, 6.2832); ctx.fill(); }
    }
  }
  function drawHunter(ctx, h, t) {
    if (h.type === 'warden') { drawWarden(ctx, h, t); return; }
    var d = HUNT[h.type], col = d.col, harmless = h.safe > 0;
    ctx.save();
    if (harmless) ctx.globalAlpha = 0.45 + 0.3 * Math.abs(Math.sin(t * 14));
    glow(ctx, h.x, h.y, h.r * 3.2, col, harmless ? 0.4 : 0.8);
    ctx.globalAlpha = harmless ? 0.6 : 1;
    ctx.fillStyle = '#12091A'; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    if (h.type === 'darter') {
      var a = h.st === 'aim' ? Math.atan2(h.ay - h.y, h.ax - h.x) : h.h;
      ctx.beginPath();
      ctx.moveTo(h.x + Math.cos(a) * h.r * 1.5, h.y + Math.sin(a) * h.r * 1.5);
      ctx.lineTo(h.x + Math.cos(a + 2.5) * h.r, h.y + Math.sin(a + 2.5) * h.r);
      ctx.lineTo(h.x - Math.cos(a) * h.r * 0.35, h.y - Math.sin(a) * h.r * 0.35);
      ctx.lineTo(h.x + Math.cos(a - 2.5) * h.r, h.y + Math.sin(a - 2.5) * h.r);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (h.st === 'aim') {
        // warning line: where the dash will go
        var len = 200, k = 1 - h.stT / 0.75;
        ctx.globalAlpha = 0.35 + 0.5 * k;
        ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.strokeStyle = COL.violet;
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + Math.cos(a) * len, h.y + Math.sin(a) * len); ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      var spikes = h.type === 'splitter' ? 9 : h.type === 'mini' ? 5 : 7;
      star(ctx, h.x, h.y, h.r * 1.35, spikes, h.ang, 0.55); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r * 0.42, 0, 6.2832); ctx.fill();
      // a pupil that watches your spark
      var pa = Math.atan2(S.pen.y - h.y, S.pen.x - h.x);
      ctx.fillStyle = '#12091A'; ctx.beginPath(); ctx.arc(h.x + Math.cos(pa) * h.r * 0.15, h.y + Math.sin(pa) * h.r * 0.15, h.r * 0.2, 0, 6.2832); ctx.fill();
      if (h.type === 'splitter') {
        ctx.strokeStyle = '#12091A'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(h.x - h.r * 0.8, h.y - h.r * 0.2); ctx.lineTo(h.x + h.r * 0.8, h.y + h.r * 0.2); ctx.stroke();
      }
      if (h.type === 'shielded') {
        if (h.shield) {
          ctx.strokeStyle = COL.blue; ctx.lineWidth = 2.5;
          poly(ctx, h.x, h.y, h.r + 7, 6, -h.ang * 0.5); ctx.stroke();
          ctx.globalAlpha *= 0.3; ctx.fillStyle = COL.blue; ctx.fill();
        } else if (h.shieldT > 0) {
          ctx.strokeStyle = 'rgba(77,141,255,0.8)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 7, -Math.PI / 2, -Math.PI / 2 + 6.2832 * (1 - h.shieldT / 5)); ctx.stroke();
        }
      }
    }
    ctx.restore();
    if (h.stun > 0) {
      ctx.fillStyle = COL.blue;
      for (var s = 0; s < 3; s++) { var aa = t * 6 + s * 2.1; ctx.beginPath(); ctx.arc(h.x + Math.cos(aa) * (h.r + 6), h.y - h.r - 4 + Math.sin(aa) * 3, 2, 0, 6.2832); ctx.fill(); }
    }
  }

  function strokePath(ctx, pts, close) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i].x, pts[i].y); else ctx.moveTo(pts[i].x, pts[i].y); }
    if (close) ctx.closePath();
  }

  function drawLine(ctx, g) {
    var t = S.trail, p = S.pen;
    if (!t.length) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';
    var danger = S.warnT > 0;
    for (var i = 1; i <= t.length; i++) {
      var a = t[i - 1], b = i < t.length ? t[i] : { x: p.x, y: p.y, a: 0 };
      var life = 1 - a.a / LIFE;
      var flick = life < 0.22 ? (Math.floor(g.t * 20 + i) % 2 ? 0.35 : 1) : 1;
      var al = C(life * 1.3, 0.05, 1) * flick;
      ctx.strokeStyle = danger ? 'rgba(244,114,182,' + (0.22 * al) + ')' : 'rgba(53,217,242,' + (0.22 * al) + ')';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,255,255,' + (0.95 * al) + ')';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
    // start marker: close here
    var s = t[0];
    if (t.length > 10) {
      glow(ctx, s.x, s.y, 20, COL.gold, 0.55);
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.75 + 0.25 * Math.sin(S.clock * 9)) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y, 8 + Math.sin(S.clock * 9) * 1.5, 0, 6.2832); ctx.stroke();
    }
  }

  function draw(g, ctx) {
    if (!S) return;
    var t = S.clock, i;
    drawBg(g, ctx);
    // captured loops flash and fade
    for (i = 0; i < S.fills.length; i++) {
      var f = S.fills[i], k = f.t / f.max;
      ctx.fillStyle = f.col + (0.32 * (1 - k)) + ')';
      strokePath(ctx, f.poly, true); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.stroke();
    }
    // released lines dissolve
    for (i = 0; i < S.dissolve.length; i++) {
      var dl = S.dissolve[i];
      ctx.strokeStyle = 'rgba(53,217,242,' + (dl.t / 0.35 * 0.5) + ')'; ctx.lineWidth = 2; ctx.setLineDash([3, 7]);
      strokePath(ctx, dl.pts, false); ctx.stroke(); ctx.setLineDash([]);
    }
    // spawn markers
    for (i = 0; i < S.spawns.length; i++) {
      var s = S.spawns[i], kk = C(s.t / 1.0, 0, 1);
      ctx.strokeStyle = HUNT[s.type].col; ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 12));
      ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.arc(s.x, s.y, 26 - kk * 12, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < S.critters.length; i++) drawCritter(ctx, S.critters[i], t);
    for (i = 0; i < S.hunters.length; i++) drawHunter(ctx, S.hunters[i], t);
    for (i = 0; i < S.pulses.length; i++) {
      var pu = S.pulses[i], pk = pu.r / pu.max;
      ctx.strokeStyle = 'rgba(255,79,123,' + (0.85 * (1 - pk)) + ')'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, pu.r, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.3 * (1 - pk)) + ')'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, Math.max(0, pu.r - 6), 0, 6.2832); ctx.stroke();
    }
    // comet tail behind the spark
    if (S.phase !== 'dead' && g.state() !== 'ready' && !drawing()) {
      for (i = 1; i < S.penTrail.length; i++) { var pt = S.penTrail[i]; glow(ctx, pt.x, pt.y, 4 + i * 1.6, COL.cyan, 0.08 * i); }
    }
    drawLine(ctx, g);
    // pen
    if (S.phase !== 'dead' && g.state() !== 'ready') {
      var p = S.pen, blink = p.inv > 0 && Math.floor(t * 16) % 2 === 0;
      if (!blink) {
        glow(ctx, p.x, p.y, drawing() ? 34 : 26, COL.cyan, 0.95);
        ctx.fillStyle = COL.white;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = drawing() ? COL.cyan : 'rgba(53,217,242,0.5)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 5 + Math.sin(t * 8) * 1.2, 0, 6.2832); ctx.stroke();
      }
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    // top bar
    ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fillRect(0, 0, W, TOP - 8);
    // lives: little sparks
    for (var i = 0; i < 3; i++) {
      var on = i < S.lives, x = 22 + i * 22, y = 24;
      if (on) { glow(ctx, x, y, 14, COL.cyan, S.lives === 1 ? 0.5 + 0.5 * Math.abs(Math.sin(g.t * 5)) : 0.9); }
      ctx.fillStyle = on ? COL.white : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.2832); ctx.fill();
    }
    if (isDaily(g)) {
      var left = Math.max(0, DAILY_T - S.elapsed), frac = left / DAILY_T;
      TA.text(ctx, Math.ceil(left) + 's', W - 18, 22, 17, left <= 10 ? COL.red : COL.gold, 'right');
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(100, 19, W - 180, 7);
      ctx.fillStyle = left <= 10 ? COL.red : COL.gold; ctx.fillRect(100, 19, (W - 180) * frac, 7);
      TA.text(ctx, "TODAY'S ARENA  ·  WAVE " + S.wave, 100 + (W - 180) / 2, 39, 12, '#9aa3c7', 'center', '700');
    } else {
      var gf = C(S.got / S.goal, 0, 1), Z = ZN[S.zone], boss = S.wave === FINAL_W && !S.won;
      TA.text(ctx, S.wave > FINAL_W ? 'ENCORE ' + (S.wave - FINAL_W) : boss ? 'FINAL' : 'WAVE ' + S.wave + '/' + FINAL_W, W - 16, 20, 15, S.wave >= FINAL_W ? COL.gold : '#C4B5FD', 'right');
      TA.text(ctx, Z.name, W - 16, 38, 11, Z.a, 'right', '700');
      var bw = W - 230, bp = S.barPulse;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, 96, 17, bw, 9, 4.5); ctx.fill();
      if (bp > 0) glow(ctx, 96 + bw * gf, 21, 18 + bp * 10, boss ? COL.gold : COL.green, 0.6 * bp);
      ctx.fillStyle = boss ? COL.gold : COL.green; TA.rrect(ctx, 96, 17, Math.max(9, bw * gf), 9, 4.5); ctx.fill();
      if (boss) for (var q = 1; q < WARDEN_HITS; q++) { ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fillRect(96 + bw * q / WARDEN_HITS - 1, 17, 2, 9); }
      var left = Math.max(0, S.goal - S.got);
      TA.text(ctx, S.clearT > 0 ? 'THE ARENA IS YOURS' : boss ? 'TRAP THE WARDEN · ' + left + ' MORE' : 'TRAP ' + left + ' MORE CRITTER' + (left === 1 ? '' : 'S'), 96 + bw / 2, 40, 13, boss || S.clearT > 0 ? COL.gold : '#aab3d6', 'center', '800');
    }
    // sparks from each catch fly up into the wave bar
    for (i = 0; i < S.fly.length; i++) {
      var f = S.fly[i], u = TA.ease(C(f.t / f.d, 0, 1)), tx = 96 + (W - 230) * C(S.got / Math.max(1, S.goal), 0, 1), ty = 21;
      var fx = TA.lerp(f.x, tx, u), fy = TA.lerp(f.y, ty, u) - Math.sin(u * Math.PI) * 40;
      glow(ctx, fx, fy, 10, f.col, 0.9); ctx.fillStyle = '#ffffff'; ctx.fillRect(fx - 1.5, fy - 1.5, 3, 3);
    }
    drawCall(g, ctx);
    // banner
    if (S.bannerT > 0 && g.state() === 'play') {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - ((S.bannerMax || 1.7) - 0.3)) * 1.5;
      ctx.globalAlpha = a;
      var bfs = Math.round(30 * sc); ctx.save(); ctx.font = '800 ' + bfs + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      while (bfs > 16 && ctx.measureText(S.banner).width > W - 50) { bfs--; ctx.font = '800 ' + bfs + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(S.banner, W / 2, H * 0.36); ctx.fillStyle = '#ffffff'; ctx.fillText(S.banner, W / 2, H * 0.36);
      if (S.sub) {
        ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.lineWidth = 4;
        ctx.strokeText(S.sub, W / 2, H * 0.36 + 30); ctx.fillStyle = COL.gold; ctx.fillText(S.sub, W / 2, H * 0.36 + 30);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (S.comboFlash) {
      var cf = S.comboFlash, ca = C(cf.t / 0.3, 0, 1), cs = 1 + Math.max(0, cf.t - 0.8) * 2;
      ctx.globalAlpha = ca;
      ctx.save(); ctx.font = '900 ' + Math.round((cf.big ? 30 : 22) * cs) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(cf.text, W / 2, TOP + 34); ctx.fillStyle = cf.big ? COL.gold : COL.cyan; ctx.fillText(cf.text, W / 2, TOP + 34);
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // first-seconds hint
    if (g.state() === 'play' && S.loops === 0 && S.elapsed < 7 && S.phase === 'play') {
      ctx.globalAlpha = C((7 - S.elapsed) / 1, 0, 1) * 0.9;
      TA.text(ctx, 'Draw a loop around the critters', W / 2, H - 40, 14, '#d8defa', 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  function drawCall(g, ctx) {
    var c = S.call; if (!c || g.state() !== 'play') return;
    var d = CALLS[c.kind], o = callPos(c) || c, a = C(Math.min(c.t / 0.18, (c.life - c.t) / 0.35), 0, 1);
    var x = o.x, y = o.y, rr = (c.kind === 'warden' ? 40 : 24) + 3 * Math.sin(S.clock * 9);
    ctx.save(); ctx.globalAlpha = a;
    ctx.strokeStyle = d.col; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
    var bw = 300, bh = 48, bx = C(x - bw / 2, 8, W - bw - 8), by = y > H * 0.5 ? y - rr - 14 - bh : y + rr + 14;
    by = C(by, TOP + 4, H - PAD - bh - 4);
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + (by > y ? rr : -rr)); ctx.lineTo(C(x, bx + 18, bx + bw - 18), by > y ? by : by + bh); ctx.stroke();
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = d.col; TA.rrect(ctx, bx, by, bw, bh, 12); ctx.stroke();
    TA.text(ctx, 'NEW  ' + d.title, bx + bw / 2, by + 16, 14, d.col, 'center', '900');
    TA.text(ctx, d.text, bx + bw / 2, by + 34, 12.5, '#dfe5ff', 'center', '600');
    ctx.restore();
  }

  /* ---------- start screen: the arena idles behind the card ---------- */
  function idle(g, dt) {
    if (!S) return;
    S.clock += dt;
    if (g.state() === 'ready') { updateCritters(g, dt); updateHunters(g, dt, false); }
    if (S.phase === 'dead' || S.phase === 'done') { updateCritters(g, dt); updateHunters(g, dt, false); }
    for (var i = S.fills.length - 1; i >= 0; i--) { S.fills[i].t += dt; if (S.fills[i].t >= S.fills[i].max) S.fills.splice(i, 1); }
    for (i = S.dissolve.length - 1; i >= 0; i--) { S.dissolve[i].t -= dt; if (S.dissolve[i].t <= 0) S.dissolve.splice(i, 1); }
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__trapLine = { S: function () { return S; }, jump: function (w) { S.wave = w - 1; S.hunters.length = 0; S.spawns.length = 0; nextWave(TA.current); }, FINAL_W: FINAL_W, spawns: function () { return spawnLog; }, K: { W: W, H: H, TOP: TOP, PAD: PAD, SPEED: SPEED, LIFE: LIFE, SAFE_PEN: SAFE_PEN, SAFE_LINE: SAFE_LINE, SAFE_CRIT: SAFE_CRIT }, quota: quota, lineDist: function (x, y) { return lineDist(x, y); },
      pickSpot: function (minPen, minLine, margin) { return pickSpot(TA.current, minPen, minLine, margin); } };
  }

  TA.run({
    slug: 'trap-line', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    /* hunters wait for the player's first touch, click or key */
    waitForInput: true,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Three lives. Every wave brings more hunters and new kinds.' },
      { id: 'daily', label: "Today's run", hint: 'A 90-second arena, seeded the same for everyone today. Waves rise every 12 seconds.' }
    ],
    seedSalt: 53,
    setup: function (g) {
      newRun(g);
      if (!booted) {
        booted = true; S.hunters.push(makeHunter(g, 'hunter', 90, 200)); S.hunters.push(makeHunter(g, 'darter', 380, 480)); }
    },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) {
      if (S.phase !== 'play') return;
      if (e.pointerType === 'mouse') {
        S.mouse = { x: p.x, y: p.y }; S.mouseLive = true;
      } else {
        S.touch = { x: p.x, y: p.y }; S.tgt = { x: S.pen.x, y: S.pen.y }; S.mouseLive = false;
      }
      S.keyDraw = false; S.glide = null;
      S.ptrDraw = true;
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') { S.mouse = { x: p.x, y: p.y }; S.mouseLive = true; return; }
      if (!S.touch || !S.tgt) return;
      // touchpad style: the finger never covers the pen
      var k = 1.3, tx = S.tgt.x + dx * k, ty = S.tgt.y + dy * k;
      var ox = tx - S.pen.x, oy = ty - S.pen.y, od = Math.hypot(ox, oy);
      if (od > 70) { tx = S.pen.x + ox / od * 70; ty = S.pen.y + oy / od * 70; }
      S.tgt.x = C(tx, PAD, W - PAD); S.tgt.y = C(ty, TOP, H - PAD);
    },
    up: function (g, p, info, e) {
      S.ptrDraw = false;
      // a quick tap on a touch screen glides the spark there without drawing
      if (e.pointerType !== 'mouse' && info.tap && S.phase === 'play') {
        S.glide = { x: C(p.x, PAD + S.pen.r, W - PAD - S.pen.r), y: C(p.y, TOP + S.pen.r, H - PAD - S.pen.r) };
        g.fx.ring(S.glide.x, S.glide.y, 'rgba(53,217,242,0.7)', 16, 0.3); g.sfx('click');
      }
      S.touch = null; S.tgt = null;
    },
    key: function (g, k) {
      if (S.phase !== 'play') return;
      if (k === 'Space') { S.keyDraw = false; letGo(g); return; }
      if (k === 'ShiftLeft' || k === 'ShiftRight') { S.keyDraw = false; return; }
      if (/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(k)) { S.keyDraw = !(g.keys.ShiftLeft || g.keys.ShiftRight); S.mouseLive = false; }
    },
    keyup: function (g, k) {
      if (S.phase !== 'play') return;
      // releasing Shift while still moving starts a new line
      if ((k === 'ShiftLeft' || k === 'ShiftRight') && (g.keys.ArrowLeft || g.keys.ArrowRight || g.keys.ArrowUp || g.keys.ArrowDown || g.keys.KeyA || g.keys.KeyD || g.keys.KeyW || g.keys.KeyS)) S.keyDraw = true;
    }
  });
})();
