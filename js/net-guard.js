/* Net Guard — goalkeeper reflex game. Shots come one after another; read the
   kicker's tell and the ball's flight, then dive to the right part of the goal.
   The goal mouth is a 3x3 grid: eight dive directions plus a centre punch.
   Curves, dips, knuckle balls, feints and rebound doubles arrive as the run
   goes on. Every shot is generated so that, from the moment its target can be
   read (the gold ring goes solid), there is time for a human reaction plus the
   keeper's dive. Three goals let in ends the run. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F7FF' };

  /* ---------- rules (shared by the game, the generator and the tests) ---------- */
  var GOAL = { x0: 26, x1: 374, y0: 372, y1: 606 };
  var ZW = (GOAL.x1 - GOAL.x0) / 3, ZH = (GOAL.y1 - GOAL.y0) / 3;
  var HIP = { x: 200, y: 532 };          // keeper standing hip point
  var REACT = 0.45;                      // assumed human choice reaction time (s)
  var CHORD = 0.06;                      // extra time a two-key diagonal may take
  var HOLD = 1.35;                       // a dive covers its zone this long after arriving
  var DOWN_T = 0.45, RECOVER = 0.3;      // on the ground after a stale dive; getting up
  var LATE = 0.8;                        // fingertips count from 80% of the dive
  var PERFECT = 0.12;                    // arrive within this of the ball: perfect
  var SETUP = 0.55, GAP = 0.62, RESULT_T = 0.95;
  var MAX_SHOTS = 400, LIVES = 3;
  var KZ = 2.3;                          // depth of the kick spot (perspective)
  function reach(c, r) {
    var dc = c !== 1, dr = r !== 1;
    if (!dc && !dr) return 0.12;
    if (dc && dr) return 0.27;
    return dc ? 0.21 : 0.18;
  }
  function zc(c, r) { return { x: GOAL.x0 + ZW * (c + 0.5), y: GOAL.y0 + ZH * (r + 0.5) }; }
  function zoneOf(x, y) { return { c: C(Math.floor((x - GOAL.x0) / ZW), 0, 2), r: C(Math.floor((y - GOAL.y0) / ZH), 0, 2) }; }
  function smooth(a, b, x) { var t = C((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function depthW(u) { var z = KZ + (1 - KZ) * u; return (1 / z - 1 / KZ) / (1 - 1 / KZ); }

  var TYPES = {
    straight: { name: 'Straight', bonus: 0, lock: 0.06 },
    curve: { name: 'Curve', bonus: 40, lock: 0.42 },
    dip: { name: 'Dip', bonus: 40, lock: 0.45 },
    knuckle: { name: 'Knuckle', bonus: 60, lock: 0.5 }
  };
  var INTRO = {
    4: ['CURVE BALL', 'It bends late. Wait for the ring to go solid'],
    8: ['DIPPING SHOT', 'Starts high, drops. The ring slides down'],
    11: ['FEINT', 'The arrow can lie. Trust the solid ring'],
    15: ['KNUCKLE BALL', 'It wobbles, then settles. Stay patient'],
    19: ['DOUBLE', 'A second striker follows up. Get up fast']
  };

  /* ---------- stages: a goal per stage, a warm-up where goals are free, and a
     cup final; after it the run goes on in extra time ---------- */
  var STAGES = [
    { name: 'Warm-up', from: 0, n: 6, save: 4, free: true },
    { name: 'Bending shots', from: 6, n: 7, save: 5 },
    { name: 'Mind games', from: 13, n: 8, save: 6 },
    { name: 'Pressure', from: 21, n: 9, save: 7 },
    { name: 'Cup final', from: 30, n: 10, save: 8, final: true }
  ];
  var CUP_END = 40, ET_LEN = 10;
  function stageOf(n) {
    for (var i = 0; i < STAGES.length; i++) if (n < STAGES[i].from + STAGES[i].n) return { i: i, st: STAGES[i] };
    var k = Math.floor((n - CUP_END) / ET_LEN);
    return { i: STAGES.length + k, st: { name: 'Extra time ' + (k + 1), from: CUP_END + k * ET_LEN, n: ET_LEN, save: 8, et: true } };
  }

  /* ---------- the shot list (seeded: same list for everyone in Today's run) ---------- */
  function baseT(n) { return Math.max(n < 30 ? 0.8 : n < CUP_END ? 0.74 : 0.7, 1.42 - 0.016 * n); }
  /* the reaction time a shot is built around: a human's 0.45 s, a little
     less in the cup final and in extra time */
  function reactFor(n) { return n < 30 ? REACT : n < CUP_END ? 0.42 : 0.4; }
  function lockOf(type, n) {
    var l = TYPES[type].lock;
    if (type !== 'straight') l -= Math.min(0.1, n * 0.0015);
    return l;
  }
  function needT(c, r, lock, n) { return ((n == null ? REACT : reactFor(n)) + CHORD + reach(c, r) + 0.02) / (1 - lock); }
  function makeBall(rng, n, type, c, r, kx, ky) {
    var z = zc(c, r);
    var b = {
      type: type, c: c, r: r, kx: kx, ky: ky,
      tx: z.x + rng.range(-0.22, 0.22) * ZW, ty: z.y + rng.range(-0.2, 0.2) * ZH,
      lock: lockOf(type, n), amp: 0, freq: 0, ph: 0
    };
    b.ax = b.tx; b.ay = b.ty;
    if (type === 'curve') {
      var dc = c === 0 ? 1 : c === 2 ? -1 : (rng.chance(0.5) ? 1 : -1);
      b.ax = b.tx + dc * ZW * 1.05;
    } else if (type === 'dip') {
      b.ay = GOAL.y0 + ZH * 0.25 - (r === 2 ? 0 : ZH * 0.15) - 30;
    } else if (type === 'knuckle') {
      b.amp = ZW * rng.range(0.75, 1.0); b.freq = rng.range(2.2, 3.0); b.ph = rng.range(0, TAU);
    }
    var T = baseT(n) * rng.range(0.96, 1.06);
    if (type !== 'straight') T *= 1.04;
    b.T = Math.max(T, needT(c, r, b.lock, n));
    return b;
  }
  function pickZone(rng, n, prev) {
    var c, r, tries = 0;
    do {
      c = rng.int(0, 2); r = rng.int(0, 2);
      if (n < 3) { c = rng.chance(0.5) ? 0 : 2; r = rng.int(1, 2); }
      tries++;
    } while (prev && prev.c === c && prev.r === r && tries < 3);
    return { c: c, r: r };
  }
  function genShot(rng, n, prevBall) {
    var pool = [['straight', Math.max(1.2, 5 - n * 0.12)]];
    if (n >= 4) pool.push(['curve', 1.6]);
    if (n >= 8) pool.push(['dip', 1.4]);
    if (n >= 15) pool.push(['knuckle', 1.3]);
    var tot = 0, i; for (i = 0; i < pool.length; i++) tot += pool[i][1];
    var x = rng() * tot, type = 'straight';
    for (i = 0; i < pool.length; i++) { x -= pool[i][1]; if (x <= 0) { type = pool[i][0]; break; } }
    if (n === 4) type = 'curve';
    if (n === 8) type = 'dip';
    if (n === 15) type = 'knuckle';
    var z = pickZone(rng, n, prevBall);
    var kx = 200 + rng.range(-62, 62), ky = 262;
    var a = makeBall(rng, n, type, z.c, z.r, kx, ky);
    var feint = n >= 11 && (n === 11 || rng.chance(n < 30 ? Math.min(0.42, 0.22 + (n - 11) * 0.006) : Math.min(0.68, 0.45 + (n - 30) * 0.008)));
    a.tellC = a.c;
    if (feint) { a.tellC = a.c === 1 ? (rng.chance(0.5) ? 0 : 2) : 2 - a.c; a.feint = true; }
    var sh = {
      n: n, a: a, b: null,
      runup: Math.max(0.6, 0.95 - n * 0.008) * rng.range(0.95, 1.08),
      tellFrom: Math.min(0.72, 0.3 + n * 0.008),
      side: kx < 200 ? -1 : 1
    };
    var dbl = n === 19 || (n > 19 && rng.chance(n < 30 ? Math.min(0.32, 0.12 + (n - 19) * 0.01) : Math.min(0.5, 0.34 + (n - 30) * 0.008)));
    if (dbl) {
      var z2 = pickZone(rng, n, a);
      var kx2 = C(kx - sh.side * rng.range(80, 120), 90, 310);
      var t2 = n >= 30 && rng.chance(0.35) ? 'curve' : 'straight';
      var feint2 = n >= 30 && rng.chance(0.3);
      sh.b = makeBall(rng, n, t2, z2.c, z2.r, kx2, 284);
      sh.b.tellC = sh.b.c; sh.b.rebound = true;
      if (feint2) { sh.b.tellC = sh.b.c === 1 ? 0 : 2 - sh.b.c; sh.b.feint = true; }
    }
    if (INTRO[n]) sh.intro = INTRO[n];
    return sh;
  }
  function genList(seed, count) {
    var rng = typeof seed === 'function' ? seed : TA.rng(seed), list = [], prev = null;
    for (var n = 0; n < (count || MAX_SHOTS); n++) { var sh = genShot(rng, n, prev); list.push(sh); prev = sh.b || sh.a; }
    return list;
  }

  /* ---------- run state ---------- */
  var S;
  function newRun(g, demo) {
    S = {
      demo: !!demo, list: genList(demo ? TA.rng((Math.random() * 1e9) | 0) : g.rng, demo ? 60 : MAX_SHOTS),
      n: 0, cur: null, keeper: freshKeeper(), lives: LIVES, conceded: 0,
      saves: 0, perfects: 0, streak: 0, bestStreak: 0, shotsFaced: 0,
      phase: 'play', phaseT: 0, banner: null, bannerT: 0, net: { x: 200, y: 500, a: 0 },
      chord: null, crowd: 0, hintT: demo ? 0 : 5, lastWhy: '', stars: makeStars(), clock: 0,
      started: false, stage: 0, stSaves: 0, stGoals: 0, stRes: [], sban: null, sbanT: 0,
      goalsMet: 0, cup: false, cupT: 0, freeGoals: 0
    };
    if (!demo) { S.sban = { t1: 'STAGE 1 · WARM-UP', t2: 'Goals are free here', t3: 'Save ' + STAGES[0].save + ' of ' + STAGES[0].n + ' to win a stage' }; S.sbanT = 2.4; }
    if (!demo) { g.stat('saves', 0); g.stat('letin', '0/' + LIVES); }
    startShot(g);
  }
  function freshKeeper() { return { st: 'ready', c: 1, r: 1, t: 0, p: 0, pose: null, from: null, blink: 0 }; }
  function makeStars() {
    var a = [];
    for (var i = 0; i < 46; i++) a.push({ x: Math.random() * W, y: Math.random() * 120, r: Math.random() * 1.3 + 0.3, tw: Math.random() * TAU });
    return a;
  }
  function multiplier() { return Math.min(5, 1 + Math.floor(S.streak / 4)); }

  function kickerFor(spec, side, runStart, kickT) {
    return {
      bx: spec.kx, by: spec.ky, x: spec.kx - side * 46, y: spec.ky - 34,
      sx: spec.kx - side * 46, sy: spec.ky - 34, side: side,
      runStart: runStart, kickT: kickT, kicked: false, cancel: false, fade: 1,
      spec: spec, legT: 0
    };
  }
  function startShot(g) {
    var sh = S.list[Math.min(S.n, S.list.length - 1)];
    var kick1 = SETUP + sh.runup;
    var cur = { sh: sh, t: S.holdNext ? -S.holdNext : 0, balls: [], kickers: [], endT: null };
    S.holdNext = 0;
    cur.kickers.push(kickerFor(sh.a, sh.side, SETUP, kick1));
    cur.balls.push(newBall(sh.a, kick1, 0));
    if (sh.b) {
      var kick2 = kick1 + sh.a.T + GAP;
      var run2 = Math.max(0.5, sh.runup * 0.8);
      cur.kickers.push(kickerFor(sh.b, -sh.side, kick2 - run2, kick2));
      cur.balls.push(newBall(sh.b, kick2, 1));
    }
    S.cur = cur;
    var k = S.keeper;
    if (k.st === 'beaten' || k.st === 'down' || k.st === 'saved') { k.st = 'recover'; k.t = 0; k.from = clonePose(k.pose || standPose()); }
    if (sh.intro && !S.demo) { S.banner = sh.intro; S.bannerT = 2.6; g.sfx('power'); }
  }
  function newBall(spec, kickT, k) {
    return { spec: spec, kickT: kickT, k: k, kicked: false, u: 0, x: spec.kx, y: spec.ky, rad: 4, ax: spec.ax, ay: spec.ay, locked: false, lockAt: 0, res: null, post: 0, vx: 0, vy: 0, sx: spec.kx, sy: spec.ky + 3, trail: [], cancel: false, spin: 0 };
  }

  /* ---------- keeper ---------- */
  function dive(g, c, r, how) {
    var k = S.keeper;
    if (S.phase !== 'play' || k.st !== 'ready') return false;
    k.st = 'dive'; k.c = c; k.r = r; k.t = 0; k.from = k.pose ? clonePose(k.pose) : standPose();
    k.how = how || '';
    if (!S.demo) {
      g.sfx(c === 1 && r === 1 ? 'click' : 'dash'); g.buzz(6);
      var z = zc(c, r);
      g.fx.spray(HIP.x, HIP.y, COL.cyan, 7, Math.atan2(HIP.y - z.y, HIP.x - z.x), 0.9, 160);
    }
    return true;
  }
  function standPose(t) {
    var bob = Math.sin((t || 0) * 3) * 1.5;
    return { hx: HIP.x, hy: HIP.y + bob, rot: 0, lg: { x: 166, y: 494 + bob }, rg: { x: 234, y: 494 + bob }, crouch: 0, spread: 0 };
  }
  function clonePose(p) { return { hx: p.hx, hy: p.hy, rot: p.rot, lg: { x: p.lg.x, y: p.lg.y }, rg: { x: p.rg.x, y: p.rg.y }, crouch: p.crouch, spread: p.spread }; }
  function divePose(c, r) {
    var z = zc(c, r), p = { hx: HIP.x, hy: HIP.y, rot: 0, lg: {}, rg: {}, crouch: 0, spread: 1 };
    if (c === 1) {
      if (r === 0) { p.hy = HIP.y - 44; p.lg = { x: z.x - 13, y: z.y - 6 }; p.rg = { x: z.x + 13, y: z.y - 6 }; }
      else if (r === 1) { p.lg = { x: z.x - 9, y: z.y - 8 }; p.rg = { x: z.x + 9, y: z.y - 8 }; p.spread = 0.3; }
      else { p.hy = HIP.y + 26; p.crouch = 1; p.lg = { x: z.x - 14, y: z.y + 6 }; p.rg = { x: z.x + 14, y: z.y + 6 }; }
    } else {
      var s = c === 0 ? -1 : 1;
      var d0 = Math.atan2(z.y - HIP.y, z.x - HIP.x);
      p.hx = z.x - Math.cos(d0) * 96; p.hy = C(z.y - Math.sin(d0) * 96 + (r === 2 ? 6 : 0), 0, 586);
      var ang = Math.atan2(z.y - p.hy, z.x - p.hx);
      p.rot = ang + Math.PI / 2;
      if (p.rot > Math.PI) p.rot -= TAU;
      var nx = Math.cos(ang + Math.PI / 2) * 9, ny = Math.sin(ang + Math.PI / 2) * 9;
      p.lg = { x: z.x - nx * s, y: z.y - ny * s }; p.rg = { x: z.x + nx * s, y: z.y + ny * s };
      if (r === 2) p.hy = Math.min(p.hy, 586);
    }
    return p;
  }
  function downPose(c, r) {
    var p = divePose(c, r);
    if (c !== 1) {
      var s = c === 0 ? -1 : 1;
      p.hy = 586; p.hx = 200 + s * 20; p.rot = s * Math.PI / 2 * 1.04;
      p.lg = { x: p.hx + s * 92, y: 590 }; p.rg = { x: p.hx + s * 100, y: 598 };
    }
    else if (r === 0) { p.hy = HIP.y + 10; p.lg.y += 60; p.rg.y += 60; }
    else { p.hy = HIP.y + 34; p.crouch = 1; p.lg.y = 598; p.rg.y = 598; }
    return p;
  }
  function blendPose(a, b, t) {
    return {
      hx: TA.lerp(a.hx, b.hx, t), hy: TA.lerp(a.hy, b.hy, t), rot: TA.lerp(a.rot, b.rot, t),
      lg: { x: TA.lerp(a.lg.x, b.lg.x, t), y: TA.lerp(a.lg.y, b.lg.y, t) },
      rg: { x: TA.lerp(a.rg.x, b.rg.x, t), y: TA.lerp(a.rg.y, b.rg.y, t) },
      crouch: TA.lerp(a.crouch, b.crouch, t), spread: TA.lerp(a.spread, b.spread, t)
    };
  }
  function updateKeeper(g, dt) {
    var k = S.keeper, rch = reach(k.c, k.r);
    k.t += dt;
    if (k.blink > 0) k.blink -= dt;
    if (k.st === 'ready') { k.pose = standPose(S.clock); }
    else if (k.st === 'dive') {
      var p = C(k.t / rch, 0, 1);
      k.pose = blendPose(k.from || standPose(), divePose(k.c, k.r), TA.ease(p));
      if (k.t > rch + HOLD) { k.st = 'down'; k.t = 0; k.from = clonePose(k.pose); }
    } else if (k.st === 'down') {
      k.pose = blendPose(k.from, downPose(k.c, k.r), TA.ease(k.t / 0.2));
      if (k.t > DOWN_T) { k.st = 'recover'; k.t = 0; k.from = clonePose(k.pose); }
    } else if (k.st === 'recover') {
      k.pose = blendPose(k.from, standPose(S.clock), TA.ease(k.t / RECOVER));
      if (k.t >= RECOVER) { k.st = 'ready'; k.t = 0; k.c = 1; k.r = 1; }
    } else if (k.st === 'saved') {
      // hold the save pose a moment, then spring back up
      if (k.t > 0.12) { k.st = 'recover'; k.t = 0; k.from = clonePose(k.pose); }
    } else if (k.st === 'beaten') {
      k.pose = blendPose(k.from, downPose(k.c, k.r), TA.ease(k.t / 0.25));
    }
  }

  /* ---------- ball flight ---------- */
  function aimAt(b, u) {
    var s = b.spec, f = smooth(s.type === 'knuckle' ? 0 : s.lock * 0.4, s.lock, u);
    if (s.type === 'knuckle') {
      var a = s.amp * (1 - f);
      return { x: s.tx + Math.sin(u * s.freq * TAU + s.ph) * a, y: s.ty + Math.cos(u * s.freq * TAU * 0.7 + s.ph) * a * 0.32 };
    }
    return { x: TA.lerp(s.ax, s.tx, f), y: TA.lerp(s.ay, s.ty, f) };
  }
  function placeBall(b) {
    var s = b.spec, w = depthW(b.u), a = aimAt(b, b.u);
    var arc = (s.type === 'dip' ? 46 : 18) * Math.sin(Math.PI * Math.min(1, b.u)) * (1 - w);
    b.ax = a.x; b.ay = a.y;
    b.x = TA.lerp(s.kx, a.x, w); b.y = TA.lerp(s.ky, a.y, w) - arc;
    b.rad = TA.lerp(4.2, 15, w);
    b.sx = b.x; b.sy = TA.lerp(s.ky + 4, GOAL.y1 + 2, w);
  }

  function resolve(g, b) {
    var k = S.keeper, s = b.spec, rch = reach(s.c, s.r), res = 'goal', why = 'WRONG WAY', perfect = false, body = false;
    if (k.st === 'dive' && k.c === s.c && k.r === s.r) {
      if (k.t >= LATE * rch) { res = 'save'; perfect = k.t <= rch + PERFECT; }
      else why = 'TOO LATE';
    } else if (k.st === 'ready' && s.c === 1 && s.r === 1) { res = 'save'; body = true; }
    else if ((k.st === 'down' || k.st === 'recover') && k.c === s.c && k.r === s.r) why = 'TOO EARLY';
    else if (k.st === 'ready') why = 'NO DIVE';
    else if (k.st === 'down' || k.st === 'recover') why = k.c === s.c && k.r === s.r ? 'TOO EARLY' : 'WRONG WAY';
    b.res = res; b.post = 0; b.perfect = perfect; b.body = body;
    if (!S.demo) S.shotsFaced++;
    if (res === 'save') onSave(g, b, perfect, body);
    else onGoal(g, b, why);
  }

  function onSave(g, b, perfect, body) {
    var k = S.keeper, s = b.spec;
    var out = Math.atan2(b.y - 470, b.x - 200);
    if (body) out = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
    var sp = 520 + Math.random() * 160;
    b.vx = Math.cos(out) * sp; b.vy = Math.sin(out) * sp - 180;
    if (k.st === 'dive') { k.st = 'saved'; k.t = 0; }
    if (S.demo) return;
    S.saves++; S.streak++; if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    if (!b.counted) { b.counted = true; S.shotSaves = (S.shotSaves || 0) + 1; }
    if (perfect) S.perfects++;
    var m = multiplier();
    var base = body ? 40 : 100 + TYPES[s.type].bonus + (s.feint ? 40 : 0) + (s.rebound ? 60 : 0) + (perfect ? 100 : 0);
    var pts = base * m;
    g.addScore(pts);
    g.stat('saves', S.saves);
    var label = body ? 'BLOCKED' : perfect ? 'PERFECT!' : (s.c === 1 && s.r === 1 ? 'PUNCHED' : 'SAVE');
    var colr = perfect ? COL.gold : body ? COL.blue : COL.cyan;
    g.fx.text(b.x, b.y - 30, label, colr, perfect ? 26 : 21);
    g.fx.text(b.x, b.y - 2, '+' + pts, m > 1 ? COL.gold : COL.white, 15 + m * 1.5);
    g.fx.burst(b.x, b.y, colr, perfect ? 30 : 18, perfect ? 340 : 250, 3);
    g.fx.ring(b.x, b.y, colr, perfect ? 80 : 54, 0.35);
    g.fx.hitstop(perfect ? 0.08 : 0.045);
    g.fx.shake(perfect ? 7 : 4, 0.18);
    if (perfect) { g.fx.flash(COL.gold, 0.16); g.buzz(25); } else g.buzz(12);
    sndSave(perfect);
    S.crowd = 1;
    if (S.streak > 0 && S.streak % 4 === 0 && m > 1) {
      g.fx.text(W / 2, 330, 'x' + m + ' STREAK', COL.gold, 26);
      g.sfx('combo', S.streak);
    }
  }

  function onGoal(g, b, why) {
    var k = S.keeper;
    if (k.st === 'dive' || k.st === 'saved') { k.st = 'beaten'; k.t = 0; k.from = clonePose(k.pose); }
    S.net = { x: b.x, y: b.y, a: 1 };
    // a goal ends the shot: the follow-up striker stops
    for (var i = 0; i < S.cur.balls.length; i++) {
      var o = S.cur.balls[i];
      if (!o.kicked) { o.cancel = true; S.cur.kickers[o.k].cancel = true; }
    }
    if (S.demo) return;
    S.shotGoal = true;
    var free = stageOf(S.n).st.free;
    S.streak = 0; S.lastWhy = why;
    if (free) S.freeGoals++; else S.conceded++;
    g.stat('letin', S.conceded + '/' + LIVES);
    g.fx.flash(COL.pink, 0.32); g.fx.shake(11, 0.35); g.fx.hitstop(0.07);
    g.fx.burst(b.x, b.y, COL.pink, 26, 300, 3.2);
    g.fx.text(W / 2, 318, 'GOAL', COL.pink, 40);
    g.fx.text(W / 2, 352, free ? why + ' · FREE IN WARM-UP' : why, '#ffb7d9', 16);
    if (free) g.sfx('miss'); else { g.sfx('hurt'); g.buzz([30, 40, 60]); }
    if (S.conceded >= LIVES) { S.phase = 'dead'; S.phaseT = 0; g.timeScale = 0.45; }
  }

  /* ---------- sounds ---------- */
  function tone(o) { if (!S || !S.demo) TA.tone(o); }
  function sndKick() { tone({ f: 150, f2: 55, d: 0.16, type: 'sine', v: 0.32 }); tone({ noise: true, f: 2400, f2: 300, d: 0.07, v: 0.16 }); }
  function sndSave(perfect) {
    tone({ f: 110, f2: 60, d: 0.14, type: 'square', v: 0.14 });
    tone({ noise: true, f: 3200, f2: 600, d: 0.1, v: 0.2 });
    tone({ f: perfect ? 1046 : 784, d: 0.12, type: 'triangle', v: 0.14, at: 0.03 });
    if (perfect) { tone({ f: 1568, d: 0.18, type: 'triangle', v: 0.12, at: 0.09 }); tone({ f: 2093, d: 0.2, type: 'sine', v: 0.08, at: 0.15 }); }
    tone({ noise: true, f: 700, f2: 1500, d: 0.6, v: 0.08, at: 0.05 }); // crowd
  }
  function sndRing() { tone({ f: 1320, d: 0.04, type: 'sine', v: 0.05 }); }

  /* ---------- update ---------- */
  function step(g, dt) {
    var cur = S.cur, i, b, kk;
    S.clock += dt; S.phaseT += dt; S.started = true;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.sbanT > 0) S.sbanT -= dt;
    if (S.cupT > 0) {
      S.cupT -= dt;
      if (!S.demo && Math.floor((S.cupT + dt) / 0.3) !== Math.floor(S.cupT / 0.3)) {
        var fc = [COL.gold, COL.cyan, COL.pink, COL.green][Math.floor(Math.random() * 4)];
        g.fx.burst(40 + Math.random() * 320, 90 + Math.random() * 200, fc, 24, 260, 3, 0.9);
        tone({ f: 400 + Math.random() * 500, f2: 1000, d: 0.18, type: 'sine', v: 0.05 });
      }
    }
    if (S.hintT > 0 && S.shotsFaced >= 2) S.hintT -= dt;
    if (S.crowd > 0) S.crowd = Math.max(0, S.crowd - dt * 1.2);
    if (S.net.a > 0) S.net.a = Math.max(0, S.net.a - dt * 1.4);
    if (S.chord) { S.chord.t -= dt; if (S.chord.t <= 0) fireChord(g); }
    cur.t += dt;
    updateKeeper(g, dt);

    // kickers
    for (i = 0; i < cur.kickers.length; i++) {
      kk = cur.kickers[i];
      if (kk.cancel) { kk.fade = Math.max(0, kk.fade - dt * 2.5); continue; }
      if (cur.t < kk.runStart) { kk.x = kk.sx; kk.y = kk.sy; continue; }
      if (!kk.kicked) {
        var rp = C((cur.t - kk.runStart) / (kk.kickT - kk.runStart), 0, 1);
        kk.x = TA.lerp(kk.sx, kk.bx - kk.side * 12, rp); kk.y = TA.lerp(kk.sy, kk.by - 6, rp);
        kk.legT += dt * 12;
      } else kk.legT += dt * 3;
    }
    // balls
    var allDone = true;
    for (i = 0; i < cur.balls.length; i++) {
      b = cur.balls[i];
      if (b.cancel) continue;
      if (!b.kicked) {
        allDone = false;
        if (cur.t >= b.kickT) {
          b.kicked = true; cur.kickers[b.k].kicked = true; cur.kickers[b.k].kickAt = cur.t;
          sndKick();
          if (!S.demo) g.fx.burst(b.spec.kx, b.spec.ky, COL.white, 6, 90, 1.6, 0.3);
        } else continue;
      }
      if (!b.res) {
        allDone = false;
        b.u = Math.min(1, b.u + dt / b.spec.T);
        b.spin += dt * 14;
        placeBall(b);
        b.trail.push({ x: b.x, y: b.y, r: b.rad });
        if (b.trail.length > 9) b.trail.shift();
        if (!b.locked && b.u >= b.spec.lock) { b.locked = true; b.lockAt = cur.t; if (b.spec.type !== 'straight') sndRing(); }
        if (b.u >= 1) resolve(g, b);
      } else {
        b.post += dt;
        if (b.res === 'save') { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rad *= Math.exp(-0.6 * dt); }
        else { var q = C(b.post / 0.25, 0, 1); b.rad = 15 + 7 * TA.ease(q); if (b.post > 0.25) { b.vy += 700 * dt; b.y = Math.min(GOAL.y1 - b.rad, b.y + b.vy * dt); } }
        if (b.trail.length) b.trail.shift();
        if (b.post < RESULT_T) allDone = false;
      }
    }
    if (S.phase === 'dead') {
      if (S.phaseT > 0.75 && !S.demo) {
        g.timeScale = 1;
        var stN = stageOf(S.n);
        g.over({
          title: S.cup ? 'Cup winner' : 'Run over',
          message: 'You faced ' + S.shotsFaced + ' shots' + (S.cup ? ' and won the cup' : ' and reached stage ' + (stN.i + 1) + ', ' + stN.st.name.toLowerCase()) + '. Last one: ' + S.lastWhy.toLowerCase() + '.',
          stats: [['Saves', S.saves], ['Perfect', S.perfects], ['Best streak', S.bestStreak], ['Stage goals', S.goalsMet]],
          delay: 250
        });
      }
      return;
    }
    if (allDone) {
      if (!S.demo) shotDone(g);
      S.n++;
      if (S.demo && S.n >= S.list.length) S.n = 0;
      if (!S.demo && stageOf(S.n).i !== stageOf(S.n - 1).i) stageDone(g, stageOf(S.n - 1), stageOf(S.n));
      startShot(g);
    }
  }

  /* a shot counts as saved for the stage when nothing in it went in */
  function shotDone(g) {
    var saved = !S.shotGoal && (S.shotSaves || 0) > 0;
    S.stRes.push(saved ? 1 : 2);
    if (saved) S.stSaves++; else S.stGoals++;
    S.shotGoal = false; S.shotSaves = 0;
  }
  function stageDone(g, prev, next) {
    var st = prev.st, met = S.stSaves >= st.save, t1, t2, t3;
    if (met) {
      S.goalsMet++;
      var bonus = 300 * (prev.i + 1);
      g.addScore(bonus);
      var back = S.conceded > 0;
      if (back) { S.conceded--; g.stat('letin', S.conceded + '/' + LIVES); }
      t2 = 'Goal met · +' + bonus + (back ? ' · a glove back' : '');
      g.sfx('win'); g.fx.flash(COL.green, 0.16); S.crowd = 1;
      g.fx.burst(W / 2, 150, COL.green, 30, 280, 3);
    } else { t2 = 'Goal missed · ' + S.stSaves + ' of ' + st.save + ' saves'; g.sfx('select'); }
    if (st.final) {
      /* the ending: the cup final is over and the keeper is still standing */
      S.cup = true; S.cupT = 3.2;
      g.addScore(2000);
      g.sfx('combo', 8); g.fx.flash(COL.gold, 0.35); g.fx.shake(8, 0.4); g.buzz([30, 40, 30, 40, 90]);
      t1 = 'CUP WON!'; t3 = 'Extra time next: save ' + next.st.save + ' of ' + next.st.n;
      S.holdNext = 3.0;
    } else {
      t1 = 'STAGE ' + (next.i + 1) + ' · ' + next.st.name.toUpperCase();
      t3 = (next.st.final ? 'The last stage. ' : '') + 'Save ' + next.st.save + ' of ' + next.st.n;
      S.holdNext = 1.3;
    }
    S.sban = { t1: t1, t2: t2, t3: t3, met: met, cup: st.final };
    S.sbanT = st.final ? 3.6 : 2.6;
    S.stage = next.i; S.stSaves = 0; S.stGoals = 0; S.stRes = [];
  }

  /* ---------- demo keeper (start screen) ---------- */
  function demoBrain(g) {
    var cur = S.cur, k = S.keeper;
    if (k.st !== 'ready') return;
    for (var i = 0; i < cur.balls.length; i++) {
      var b = cur.balls[i];
      if (!b.kicked || b.res || !b.locked || b.cancel) continue;
      var left = (1 - b.u) * b.spec.T, rch = reach(b.spec.c, b.spec.r);
      if (left <= rch + 0.06 && !(b.spec.c === 1 && b.spec.r === 1)) dive(g, b.spec.c, b.spec.r);
    }
  }

  /* ---------- input ---------- */
  var DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  function diveDir(g, dc, dr, how) { return dive(g, 1 + dc, 1 + dr, how); }
  function fireChord(g) {
    S.chord = null;
    var k = g.keys, dc = 0, dr = 0;
    if (k.ArrowLeft || k.KeyA) dc -= 1;
    if (k.ArrowRight || k.KeyD) dc += 1;
    if (k.ArrowUp || k.KeyW) dr -= 1;
    if (k.ArrowDown || k.KeyS) dr += 1;
    if (S.chordDir) { if (!dc) dc = S.chordDir[0]; if (!dr) dr = S.chordDir[1]; }
    S.chordDir = null;
    diveDir(g, dc, dr, 'key');
  }
  var KEYDIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  var DIAG = { KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1], Numpad7: [-1, -1], Numpad8: [0, -1], Numpad9: [1, -1], Numpad4: [-1, 0], Numpad5: [0, 0], Numpad6: [1, 0], Numpad1: [-1, 1], Numpad2: [0, 1], Numpad3: [1, 1] };
  function onKey(g, code) {
    if (S.phase !== 'play') return;
    if (code === 'Space' || code === 'Enter' || code === 'KeyX') { S.chord = null; diveDir(g, 0, 0, 'key'); return; }
    if (DIAG[code]) { S.chord = null; diveDir(g, DIAG[code][0], DIAG[code][1], 'key'); return; }
    var d = KEYDIR[code];
    if (!d) return;
    if (S.keeper.st !== 'ready') return;
    if (S.chord) {
      // second key of a diagonal: combine and dive now
      var a = S.chordDir || [0, 0], dc = a[0] || d[0], dr = a[1] || d[1];
      S.chord = null; S.chordDir = null;
      diveDir(g, dc, dr, 'key');
      return;
    }
    S.chord = { t: CHORD }; S.chordDir = d.slice();
  }
  var touch = { on: false, sx: 0, sy: 0, done: false };
  function sector(dx, dy) { var a = Math.atan2(dy, dx), s = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return DIRS[s]; }
  function tapAt(g, x, y) {
    if (Math.hypot(x - 200, y - 492) < 34) return diveDir(g, 0, 0, 'tap');
    if (x >= GOAL.x0 - 14 && x <= GOAL.x1 + 14 && y >= GOAL.y0 - 30 && y <= GOAL.y1 + 20) {
      var z = zoneOf(x, y); return dive(g, z.c, z.r, 'tap');
    }
    var d = sector(x - HIP.x, y - (HIP.y - 40));
    return diveDir(g, d[0], d[1], 'tap');
  }

  /* ---------- drawing ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  var HORIZON = 150;
  function proj(fx, fy) {
    // field coords: fx -1..1 across, fy 0 (horizon) .. 1 (goal line): simple perspective
    var d = 0.16 + fy * 0.84, y = HORIZON + (GOAL.y1 - HORIZON) * Math.pow(fy, 1.6);
    return { x: 200 + fx * 230 * d * 1.6, y: y };
  }
  var bgCache = null;
  function drawStatic(ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#05060d'); gr.addColorStop(0.24, '#0d1024'); gr.addColorStop(0.25, '#0a0d1c'); gr.addColorStop(1, COL.bg2);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // stand silhouette
    ctx.fillStyle = 'rgba(77,141,255,0.07)';
    ctx.beginPath(); ctx.moveTo(0, HORIZON); ctx.lineTo(0, 96); ctx.lineTo(60, 84); ctx.lineTo(140, 92); ctx.lineTo(200, 86); ctx.lineTo(270, 92); ctx.lineTo(340, 82); ctx.lineTo(400, 94); ctx.lineTo(400, HORIZON); ctx.fill();
    // pitch stripes
    for (var s = 0; s < 8; s++) {
      var a = proj(-1.4, s / 8), b = proj(1.4, s / 8), c = proj(1.4, (s + 1) / 8), d = proj(-1.4, (s + 1) / 8);
      ctx.fillStyle = s % 2 ? 'rgba(139,92,246,0.05)' : 'rgba(53,217,242,0.035)';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.fill();
    }
    // lines
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(139,92,246,0.4)';
    ctx.beginPath(); var p0 = proj(-1.4, 0), p1 = proj(1.4, 0); ctx.moveTo(0, p0.y); ctx.lineTo(W, p1.y); ctx.stroke();
    // penalty box
    ctx.strokeStyle = 'rgba(77,141,255,0.45)'; ctx.lineWidth = 2;
    var bl = proj(-0.95, 0.28), br = proj(0.95, 0.28), bl2 = proj(-0.95, 1), br2 = proj(0.95, 1);
    ctx.beginPath(); ctx.moveTo(bl2.x, bl2.y); ctx.lineTo(bl.x, bl.y); ctx.lineTo(br.x, br.y); ctx.lineTo(br2.x, br2.y); ctx.stroke();
    // arc
    ctx.strokeStyle = 'rgba(77,141,255,0.3)';
    ctx.beginPath(); ctx.ellipse(200, bl.y, 48, 10, 0, Math.PI, TAU); ctx.stroke();
    // centre line hint
    ctx.strokeStyle = 'rgba(139,92,246,0.2)'; ctx.lineWidth = 1;
    for (var i = -6; i <= 6; i++) { var t0 = proj(i * 0.24, 0), t1 = proj(i * 0.24, 1); ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.stroke(); }
    // goal line
    ctx.strokeStyle = 'rgba(244,247,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GOAL.y1); ctx.lineTo(W, GOAL.y1); ctx.stroke();
    // light towers
    [[34, 58], [366, 58]].forEach(function (p) {
      ctx.fillStyle = 'rgba(244,247,255,0.8)';
      for (var k = 0; k < 4; k++) ctx.fillRect(p[0] - 14 + k * 8, p[1], 5, 5);
      ctx.strokeStyle = 'rgba(77,141,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p[0], p[1] + 6); ctx.lineTo(p[0], HORIZON - 30); ctx.stroke();
    });
  }
  function drawBg(g, ctx) {
    if (!bgCache) {
      bgCache = document.createElement('canvas'); bgCache.width = W; bgCache.height = H;
      drawStatic(bgCache.getContext('2d'));
    }
    ctx.drawImage(bgCache, 0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 34, 60, 90, '#9fb8ff', 0.45 + S.crowd * 0.4);
    glow(ctx, 366, 60, 90, '#9fb8ff', 0.45 + S.crowd * 0.4);
    for (var i = 0; i < S.stars.length; i++) {
      var s = S.stars[i];
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(S.clock * 2 + s.tw) + S.crowd * 0.4;
      ctx.fillStyle = i % 3 ? COL.violet : COL.pink;
      ctx.fillRect(s.x, 92 + s.y * 0.45, s.r * 1.6, s.r * 1.6);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function drawGoalBack(ctx) {
    // side netting going back from the posts (we stand behind the goal)
    ctx.fillStyle = 'rgba(77,141,255,0.05)';
    ctx.beginPath(); ctx.moveTo(GOAL.x0, GOAL.y0); ctx.lineTo(4, GOAL.y0 + 26); ctx.lineTo(4, H); ctx.lineTo(GOAL.x0, GOAL.y1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(GOAL.x1, GOAL.y0); ctx.lineTo(W - 4, GOAL.y0 + 26); ctx.lineTo(W - 4, H); ctx.lineTo(GOAL.x1, GOAL.y1); ctx.fill();
  }
  function drawNetFront(ctx) {
    var n = S.net, x, y;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(160,190,255,0.09)';
    var bulge = function (px, py) {
      if (n.a <= 0) return { x: px, y: py };
      var d = Math.hypot(px - n.x, py - n.y), k = Math.max(0, 1 - d / 120) * n.a;
      return { x: px + (px - n.x) * k * 0.25, y: py + (py - n.y) * k * 0.25 + k * 8 };
    };
    for (x = GOAL.x0; x <= GOAL.x1 + 0.1; x += 14.5) {
      ctx.beginPath();
      for (y = GOAL.y0; y <= GOAL.y1 + 0.1; y += 13) { var p = bulge(x, y); if (y === GOAL.y0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
      ctx.stroke();
    }
    for (y = GOAL.y0; y <= GOAL.y1 + 0.1; y += 13) {
      ctx.beginPath();
      for (x = GOAL.x0; x <= GOAL.x1 + 0.1; x += 14.5) { var q = bulge(x, y); if (x === GOAL.x0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }
      ctx.stroke();
    }
    // zone guides
    ctx.strokeStyle = 'rgba(139,92,246,0.22)'; ctx.setLineDash([4, 6]);
    line(ctx, GOAL.x0 + ZW, GOAL.y0 + 4, GOAL.x0 + ZW, GOAL.y1 - 4);
    line(ctx, GOAL.x0 + ZW * 2, GOAL.y0 + 4, GOAL.x0 + ZW * 2, GOAL.y1 - 4);
    line(ctx, GOAL.x0 + 4, GOAL.y0 + ZH, GOAL.x1 - 4, GOAL.y0 + ZH);
    line(ctx, GOAL.x0 + 4, GOAL.y0 + ZH * 2, GOAL.x1 - 4, GOAL.y0 + ZH * 2);
    ctx.setLineDash([]);
    // frame
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 12; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(GOAL.x0, GOAL.y1); ctx.lineTo(GOAL.x0, GOAL.y0); ctx.lineTo(GOAL.x1, GOAL.y0); ctx.lineTo(GOAL.x1, GOAL.y1); ctx.stroke();
    ctx.strokeStyle = '#e9fbff'; ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
  function drawKicker(ctx, kk, t) {
    if (kk.fade <= 0) return;
    var x = kk.x, y = kk.y, s = kk.spec.rebound ? 1.08 : 1, run = !kk.kicked && t >= kk.runStart;
    var sw = run ? Math.sin(kk.legT) : 0;
    var kickP = kk.kicked ? C((t - kk.kickAt) / 0.18, 0, 1) : 0;
    ctx.save(); ctx.globalAlpha = kk.fade;
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -14, 30, COL.pink, 0.55 * kk.fade); ctx.restore();
    ctx.globalAlpha = kk.fade;
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 4;
    // legs
    var lean = run ? kk.side * 0.25 : 0;
    var swing = kk.kicked ? (-1 + 2 * TA.ease(kickP)) : sw;
    line(ctx, 0, 0, -5 + sw * 6 * -1, 15);
    ctx.strokeStyle = '#ffd1ea';
    line(ctx, 0, 0, 5 + swing * 9 * kk.side, 15 - (kk.kicked ? 6 * (1 - Math.abs(swing)) : 0));
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 5;
    line(ctx, 0, 0, lean * 10, -18);
    ctx.lineWidth = 3;
    line(ctx, lean * 10, -15, -9 - sw * 4, -6);
    line(ctx, lean * 10, -15, 9 + sw * 4, -6);
    ctx.fillStyle = '#ffe3f2'; ctx.beginPath(); ctx.arc(lean * 12, -24, 5, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawTell(ctx, cur, kk, b) {
    // the kicker's shape: a glowing arrow from the ball toward a column of the goal
    if (b.cancel || b.res) return;
    var sh = cur.sh, t = cur.t, sp = b.spec;
    var from = kk.runStart + (kk.kickT - kk.runStart) * (sp.rebound ? 0.45 : sh.tellFrom);
    if (t < from) return;
    var col = sp.tellC, flip = false;
    if (sp.feint && b.kicked) { col = sp.c; flip = true; }
    if (b.kicked && t - b.kickT > 0.35) return;
    var a = C((t - from) / 0.25, 0, 1) * (b.kicked ? 1 - C((t - b.kickT) / 0.35, 0, 1) : 1);
    var target = zc(col, 1), ang = Math.atan2(target.y - sp.ky, target.x - sp.kx);
    ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter';
    ctx.translate(sp.kx, sp.ky + 3); ctx.rotate(ang);
    var c = flip ? COL.gold : COL.green;
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) { var o = 12 + i * 9 + ((t * 30) % 9); ctx.globalAlpha = a * (1 - i * 0.28); ctx.beginPath(); ctx.moveTo(o, -6); ctx.lineTo(o + 6, 0); ctx.lineTo(o, 6); ctx.stroke(); }
    ctx.restore();
  }
  function drawBall(ctx, b) {
    if (b.cancel) return;
    var x = b.x, y = b.y, r = b.rad;
    if (b.res === 'save' && b.post > 0.8) return;
    if (!b.res && b.kicked) {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(b.sx, b.sy, r * 1.1, r * 0.35, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(b.sx, b.sy); ctx.lineTo(x, y + r); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < b.trail.length; i++) {
        var tr = b.trail[i]; ctx.globalAlpha = (i / b.trail.length) * 0.35;
        ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r * 0.8, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (!b.kicked) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 5, 1.6, 0, 0, TAU); ctx.fill(); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, r * 3, b.res === 'goal' ? COL.pink : COL.cyan, 0.8);
    ctx.restore();
    ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    // panels spin
    ctx.strokeStyle = 'rgba(77,141,255,0.8)'; ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath(); ctx.arc(x, y, r * 0.62, b.spin, b.spin + 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.62, b.spin + 3.1, b.spin + 4.4); ctx.stroke();
  }
  function drawRing(ctx, b) {
    if (!b.kicked || b.res || b.cancel) return;
    var x = b.ax, y = b.ay, t = S.clock;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (b.locked) {
      var since = S.cur.t - b.lockAt, pop = 1 + 0.5 * Math.max(0, 1 - since / 0.18);
      var left = 1 - b.u;
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(x, y, 20 * pop, 0, TAU); ctx.stroke();
      // shrinking timing ring: meets the solid ring as the ball arrives
      ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 20 + 46 * left, 0, TAU); ctx.stroke();
      glow(ctx, x, y, 34, COL.gold, 0.35);
    } else {
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.7 + 0.2 * Math.sin(t * 20);
      ctx.setLineDash([5, 6]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      TA.text(ctx, '?', x, y, 16, COL.cyan);
    }
    ctx.restore();
  }
  function rotP(p, x, y) { var c = Math.cos(p.rot), s = Math.sin(p.rot); return { x: p.hx + x * c - y * s, y: p.hy + x * s + y * c }; }
  function drawKeeper(ctx) {
    var k = S.keeper, p = k.pose || standPose(S.clock);
    var cr = p.crouch;
    var neck = rotP(p, 0, -58 + cr * 16), head = rotP(p, 0, -74 + cr * 16);
    var shL = rotP(p, -18, -52 + cr * 16), shR = rotP(p, 18, -52 + cr * 16);
    var spread = 12 + p.spread * 6;
    var kneeL = rotP(p, -12 - cr * 10, 30 - cr * 12), kneeR = rotP(p, 12 + cr * 10, 30 - cr * 12);
    var footL = rotP(p, -spread - 4, 70 - cr * 30), footR = rotP(p, spread + 4, 70 - cr * 30);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(p.hx, GOAL.y1 - 2, 46, 7, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, p.hx, p.hy - 30, 90, COL.violet, 0.4);
    var pass = function (wide) {
      ctx.lineWidth = wide ? 15 : 7;
      ctx.strokeStyle = wide ? 'rgba(139,92,246,0.28)' : '#b79bff';
      line(ctx, p.hx, p.hy, kneeL.x, kneeL.y); line(ctx, kneeL.x, kneeL.y, footL.x, footL.y);
      line(ctx, p.hx, p.hy, kneeR.x, kneeR.y); line(ctx, kneeR.x, kneeR.y, footR.x, footR.y);
      ctx.lineWidth = wide ? 26 : 16; ctx.strokeStyle = wide ? 'rgba(139,92,246,0.3)' : COL.violet;
      line(ctx, p.hx, p.hy - 4, neck.x, neck.y);
      ctx.lineWidth = wide ? 13 : 6; ctx.strokeStyle = wide ? 'rgba(139,92,246,0.28)' : '#c4b0ff';
      var elL = { x: (shL.x + p.lg.x) / 2 - 6, y: (shL.y + p.lg.y) / 2 + 4 }, elR = { x: (shR.x + p.rg.x) / 2 + 6, y: (shR.y + p.rg.y) / 2 + 4 };
      line(ctx, shL.x, shL.y, elL.x, elL.y); line(ctx, elL.x, elL.y, p.lg.x, p.lg.y);
      line(ctx, shR.x, shR.y, elR.x, elR.y); line(ctx, elR.x, elR.y, p.rg.x, p.rg.y);
    };
    pass(true); pass(false);
    // number on the back
    ctx.globalCompositeOperation = 'source-over';
    var mid = rotP(p, 0, -32 + cr * 10);
    ctx.save(); ctx.translate(mid.x, mid.y); ctx.rotate(p.rot);
    TA.text(ctx, '1', 0, 0, 13, '#1a1240', 'center', '900');
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    // head
    ctx.fillStyle = '#ded4ff'; ctx.beginPath(); ctx.arc(head.x, head.y, 11, 0, TAU); ctx.fill();
    // gloves
    var gc = k.st === 'saved' ? '#ffffff' : COL.cyan;
    [p.lg, p.rg].forEach(function (gl) {
      glow(ctx, gl.x, gl.y, 26, COL.cyan, 0.8);
      ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(gl.x, gl.y, 8.5, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    var cur = S.cur, i;
    drawBg(g, ctx);
    drawGoalBack(ctx);
    for (i = 0; i < cur.kickers.length; i++) {
      var kk = cur.kickers[i], bb = cur.balls[i];
      drawTell(ctx, cur, kk, bb);
      if (!bb.kicked && !bb.cancel) drawBall(ctx, bb);
      drawKicker(ctx, kk, cur.t);
    }
    // balls in flight are farther away than the keeper until they arrive
    for (i = 0; i < cur.balls.length; i++) { var b = cur.balls[i]; if (b.kicked && (!b.res || b.res === 'goal')) drawBall(ctx, b); }
    drawKeeper(ctx);
    drawNetFront(ctx);
    for (i = 0; i < cur.balls.length; i++) { var b2 = cur.balls[i]; if (b2.kicked && b2.res === 'save') drawBall(ctx, b2); }
    for (i = 0; i < cur.balls.length; i++) drawRing(ctx, cur.balls[i]);
  }

  function drawTop(g, ctx) {
    if (!S) return;
    if (S.demo) {
      ctx.fillStyle = 'rgba(8,10,18,0.25)'; ctx.fillRect(0, 0, W, H);
      return;
    }
    // goals let in
    for (var i = 0; i < LIVES; i++) {
      var x = 24 + i * 30, y = 22, on = i >= S.conceded;
      ctx.lineWidth = 2;
      ctx.strokeStyle = on ? COL.cyan : 'rgba(244,114,182,0.8)';
      ctx.fillStyle = on ? 'rgba(53,217,242,0.18)' : 'rgba(244,114,182,0.25)';
      TA.rrect(ctx, x - 12, y - 9, 24, 18, 4); ctx.fill(); ctx.stroke();
      if (!on) { ctx.beginPath(); ctx.moveTo(x - 6, y - 5); ctx.lineTo(x + 6, y + 5); ctx.moveTo(x + 6, y - 5); ctx.lineTo(x - 6, y + 5); ctx.stroke(); }
    }
    TA.text(ctx, 'SHOT ' + (S.n + 1), W / 2, 22, 16, '#e0e6ff');
    var m = multiplier();
    if (S.streak > 0) {
      TA.text(ctx, S.streak + ' in a row' + (m > 1 ? ' · x' + m : ''), W - 14, 22, 14, m > 1 ? COL.gold : '#c9d2ff', 'right');
      var into = S.streak % 4;
      for (var d = 0; d < 4; d++) { ctx.fillStyle = d < into || m >= 5 ? COL.gold : 'rgba(255,255,255,0.14)'; ctx.fillRect(W - 14 - 4 * 13 + d * 13, 35, 10, 4); }
    }
    // stage line: name, goal and one pip per shot (green saved, pink in, grey to come)
    var sg = stageOf(S.n), st = sg.st, met = S.stSaves >= st.save;
    TA.text(ctx, 'STAGE ' + (sg.i + 1) + ' · ' + st.name.toUpperCase() + (st.free ? ' · GOALS FREE' : ''), W / 2, 50, 13, st.final ? COL.gold : st.free ? COL.green : '#c9d2ff', 'center', '800');
    var pw = 14, gap = 5, tot = st.n * pw + (st.n - 1) * gap, px = W / 2 - tot / 2 - 34;
    for (var q = 0; q < st.n; q++) {
      var rs = S.stRes[q];
      ctx.fillStyle = rs === 1 ? COL.green : rs === 2 ? COL.pink : q === S.stRes.length ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.14)';
      TA.rrect(ctx, px + q * (pw + gap), 62, pw, 7, 3.5); ctx.fill();
    }
    TA.text(ctx, 'save ' + Math.min(S.stSaves, st.save) + '/' + st.save + (met ? ' ✓' : ''), px + tot + 10, 66, 12, met ? COL.green : '#c9d2ff', 'left', '800');
    if (S.sbanT > 0 && S.sban) {
      var sb = S.sban, sa = C(Math.min(S.sbanT / 0.4, (3.6 - S.sbanT) / 0.2), 0, 1), cup = sb.cup;
      ctx.save(); ctx.globalAlpha = sa;
      ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, 30, 82, 340, cup ? 112 : 92, 16); ctx.fill();
      ctx.strokeStyle = cup ? COL.gold : sb.met === false ? 'rgba(244,114,182,0.6)' : 'rgba(163,230,53,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, sb.t1, W / 2, cup ? 116 : 106, cup ? 36 : 19, cup ? COL.gold : '#ffffff', 'center', '900');
      TA.text(ctx, sb.t2, W / 2, cup ? 150 : 132, 13.5, sb.met === false ? '#ffb7d9' : COL.green, 'center', '800');
      TA.text(ctx, sb.t3, W / 2, cup ? 174 : 154, 12.5, '#dfe4ff', 'center', '700');
      ctx.restore();
    } else if (S.bannerT > 0 && S.banner) {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - 2.3) * 0.8;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, 40, 118, 320, 64, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, 'NEW: ' + S.banner[0], W / 2, 140, Math.round(20 * sc), COL.gold);
      TA.text(ctx, S.banner[1], W / 2, 164, 12.5, '#dfe4ff', 'center', '600');
      ctx.globalAlpha = 1;
    }
    if (S.hintT > 0 && !(S.bannerT > 0) && !(S.sbanT > 0)) {
      ctx.globalAlpha = C(S.hintT, 0, 1) * 0.95;
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 46, 80, 308, 48, 12); ctx.fill();
      TA.text(ctx, 'Dive where the gold ring is', W / 2, 97, 15, COL.gold);
      TA.text(ctx, 'Swipe or tap that way · keys: arrows / WASD, Space', W / 2, 116, 11.5, '#c9d2ff', 'center', '600');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__netguard = function () {
      return { S: S, jump: function (i) { S.n = i; startShot(TA.current); }, genList: genList, stageOf: stageOf, reach: reach, zc: zc, depthW: depthW, consts: { REACT: REACT, CHORD: CHORD, HOLD: HOLD, LATE: LATE, PERFECT: PERFECT, GAP: GAP, RECOVER: RECOVER, SETUP: SETUP, GOAL: GOAL, ZW: ZW, ZH: ZH, MAX_SHOTS: MAX_SHOTS } };
    };
  }
  TA.run({
    slug: 'net-guard', width: W, height: H, maxScale: 1.25,
    coachAt: 0.23,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Five stages to the cup, then extra time. Three goals and you are out.' },
      { id: 'daily', label: "Today's run", hint: 'Everyone faces the same shot list today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g, false); },
    update: function (g, dt) {
      if (S.demo) newRun(g, false);
      step(g, dt);
    },
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        if (!S.demo) newRun(g, true);
        demoBrain(g); step(g, dt);
      } else if (g.state() === 'over') {
        S.clock += dt; updateKeeper(g, dt);
        if (S.net.a > 0) S.net.a = Math.max(0, S.net.a - dt * 1.4);
        var cur = S.cur;
        for (var i = 0; i < cur.balls.length; i++) {
          var b = cur.balls[i];
          if (b.res) { b.post += dt; if (b.res === 'save') { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } else if (b.post > 0.25) { b.vy += 700 * dt; b.y = Math.min(GOAL.y1 - b.rad, b.y + b.vy * dt); } }
        }
      }
    },
    /* shots wait for the first touch; that touch starts the run and is not a dive */
    waitForInput: true,
    coachIn: 'pill',
    get waitText() { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'Touch to face the first shot' : 'Click or press Space to face the first shot'; },
    down: function (g, p) {
      if (!S.started) { touch.on = false; touch.skip = true; return; }
      touch.on = true; touch.sx = p.x; touch.sy = p.y; touch.done = false;
    },
    move: function (g, p) {
      if (!touch.on || touch.done) return;
      var dx = p.x - touch.sx, dy = p.y - touch.sy;
      if (Math.hypot(dx, dy) > 26) { var d = sector(dx, dy); touch.done = true; diveDir(g, d[0], d[1], 'swipe'); }
    },
    up: function (g, p, info) {
      if (touch.skip) { touch.skip = false; touch.on = false; return; }
      if (touch.on && !touch.done) {
        var dx = p.x - touch.sx, dy = p.y - touch.sy;
        if (Math.hypot(dx, dy) > 26) { var d = sector(dx, dy); diveDir(g, d[0], d[1], 'swipe'); }
        else tapAt(g, touch.sx, touch.sy);
      }
      touch.on = false; touch.done = false;
    },
    key: function (g, code) { if (S.started) onKey(g, code); }
  });
})();
