/* Pond Cast — calm neon night fishing, seen from above the dock.
   Hold to swing the rod back (the landing ring travels out and back while
   you hold), slide or steer to aim, let go to cast. Glowing fish roam the
   pond: minnows and perch in schools, carp and koi only near the lily pads,
   pike and whiskers only in the deep water. A fish that notices the lure
   swims up, nibbles (small twitches) and then bites: the bobber dips with a
   soft cue, and a tap in that moment hooks it. Then hold to reel while
   keeping the tension bar out of the red: when the fish surges, let go.
   Quick catches build a combo; every kind goes in a catch log that is kept
   between runs. Endless runs until the line snaps three times while the
   fish fight harder through the night; Today's run is one seeded
   90-second pond. Every fight is checked by simulation (see the test bot):
   a player who lets go when the warning shows can land any fish at any hour.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var mSin = Math.sin, mCos = Math.cos, mAbs = Math.abs, mMin = Math.min, mMax = Math.max, mAtan2 = Math.atan2, mHypot = Math.hypot;

  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#E6EBFF', red: '#FF5A6E' };

  /* ---------- geometry ---------- */
  var BX = 200, BY = 608;               // angler
  var ROD = 44;                         // rod length
  var OX = 200, OY = 566;               // cast origin / where the line meets the rod
  var AMAX = 62 * Math.PI / 180;        // aim limit either side of straight out
  var DMIN = 60, DMAX = 500;            // cast distance over the power swing
  var SWING_T = 1.05;                   // seconds from no power to full power
  var WB = { x0: 18, x1: 382, y0: 86, y1: 540 };  // where a lure can land / fish can swim
  var LAND_R = 40;                      // fish is landed when the line is this short
  var HOME_R = 34;                      // lure is back at the rod
  var RED = 0.85;                       // tension red line
  var SLACK = 3.2;                      // seconds of no reeling before a fish throws the hook
  var AWAY = 600;                       // line run out
  var COMBO_WIN = 8;                    // seconds (not counting fights) to hook the next fish for a combo
  var DAILY_T = 90;

  /* ---------- fish ---------- */
  /* hab: shallow (not deep water), any, pads (near lily pads), deep.
     win: bite window (s). str: calm pull, surge: pull in a run. gap/dur:
     seconds between runs / run length. reel: reel speed factor. speed: how
     fast it takes line when you let go. stam: seconds of reeling to tire it. */
  var KINDS = [
    { id: 'minnow', name: 'Glow Minnow', col: '#35D9F2', len: 13, w: 0.3, pts: 10, hab: 'shallow', school: [4, 6], notice: 74, interest: 0.8, win: 0.8, nib: [0, 1], cm: [6, 11],
      str: 0.16, surge: 0.7, gap: [3.2, 5], dur: [0.4, 0.7], reel: 1.6, speed: 45, stam: 5, cruise: 34 },
    { id: 'perch', name: 'Ember Perch', col: '#FFD166', len: 19, w: 0.34, pts: 20, hab: 'any', school: [3, 4], notice: 78, interest: 0.62, win: 0.72, nib: [0, 2], cm: [14, 24],
      str: 0.24, surge: 0.86, gap: [2.4, 4], dur: [0.5, 0.9], reel: 1.3, speed: 55, stam: 6.5, cruise: 30 },
    { id: 'bream', name: 'Violet Bream', col: '#A78BFA', len: 24, w: 0.42, pts: 35, hab: 'shallow', school: null, notice: 80, interest: 0.5, win: 0.68, nib: [1, 2], cm: [22, 36],
      str: 0.3, surge: 0.94, gap: [2, 3.4], dur: [0.6, 1], reel: 1.15, speed: 62, stam: 8, cruise: 26 },
    { id: 'carp', name: 'Reed Carp', col: '#A3E635', len: 28, w: 0.38, pts: 50, hab: 'pads', school: null, notice: 84, interest: 0.48, win: 0.65, nib: [1, 2], cm: [30, 48],
      str: 0.34, surge: 0.98, gap: [1.9, 3.2], dur: [0.6, 1.1], reel: 1.05, speed: 64, stam: 7.5, cruise: 22 },
    { id: 'koi', name: 'Lotus Koi', col: '#F472B6', len: 28, w: 0.36, pts: 70, hab: 'pads', school: null, notice: 84, interest: 0.44, win: 0.6, nib: [1, 3], cm: [32, 52],
      str: 0.36, surge: 1.0, gap: [1.8, 3], dur: [0.6, 1.1], reel: 1.0, speed: 70, stam: 7.5, cruise: 24 },
    { id: 'pike', name: 'Deep Pike', col: '#4D8DFF', len: 36, w: 0.24, pts: 100, hab: 'deep', school: null, notice: 92, interest: 0.42, win: 0.56, nib: [0, 1], cm: [50, 80],
      str: 0.4, surge: 1.04, gap: [1.7, 2.9], dur: [0.6, 1.1], reel: 0.95, speed: 76, stam: 8, cruise: 30 },
    { id: 'whisker', name: 'Abyss Whisker', col: '#7C6CFF', len: 42, w: 0.4, pts: 140, hab: 'deep', school: null, notice: 90, interest: 0.4, win: 0.62, nib: [1, 3], cm: [60, 95],
      str: 0.46, surge: 1.1, gap: [1.6, 2.8], dur: [0.7, 1.2], reel: 0.9, speed: 70, stam: 9, cruise: 18 },
    { id: 'moon', name: 'Moon Koi', col: '#FFF1B8', len: 32, w: 0.36, pts: 280, hab: 'pads', rare: true, school: null, notice: 96, interest: 0.5, win: 0.52, nib: [1, 2], cm: [40, 60],
      str: 0.42, surge: 1.06, gap: [1.5, 2.6], dur: [0.6, 1.0], reel: 1.0, speed: 82, stam: 8, cruise: 28 },
    { id: 'eel', name: 'Ghost Eel', col: '#C9FBFF', len: 50, w: 0.14, pts: 340, hab: 'deep', rare: true, school: null, notice: 96, interest: 0.48, win: 0.48, nib: [0, 1], cm: [70, 110],
      str: 0.44, surge: 1.1, gap: [1.5, 2.5], dur: [0.5, 0.9], reel: 0.92, speed: 86, stam: 8.5, cruise: 34 }
  ];
  var KI = {}; KINDS.forEach(function (k, i) { KI[k.id] = i; });

  /* night difficulty: h is the hour of the night (0 at 9 PM) */
  function hourFactors(h) {
    return {
      gapF: mMax(0.6, 1 - 0.035 * h),        // runs come more often
      tele: mMax(0.28, 0.42 - 0.013 * h),    // warning before a run
      tol: mMax(0.38, 0.62 - 0.02 * h),      // time in the red before the line snaps
      pf: mMin(1.35, 1 + 0.015 * h),         // runs pull harder
      winF: mMax(0.75, 1 - 0.025 * h)        // bite window
    };
  }
  function rr(r, a) { return a[0] + r() * (a[1] - a[0]); }

  /* ---------- the fight (shared with the fairness simulation) ---------- */
  function newFight(kindIdx, size, r0, th, h, seed) {
    var k = KINDS[kindIdx], hf = hourFactors(h), r = TA.rng(seed);
    var sz = C((size - 0.8) / 0.6, 0, 1);
    return {
      k: kindIdx, r: r0, r0: r0, th: th, thv: 0, T: 0.35, red: 0, slack: 0, stam: 1, t: 0, ph: r() * TAU,
      surgeT: 0, next: rr(r, k.gap) * hf.gapF * 0.7 + 0.5, warn: false, dir: 1,
      gapF: hf.gapF, tele: hf.tele, tol: hf.tol, pf: hf.pf * (0.96 + 0.08 * sz), sf: 0.92 + 0.16 * sz,
      P: 0, rng: r, anyRed: false, surges: 0
    };
  }
  function fightStep(F, hold, dt) {
    var k = KINDS[F.k], ev = null, R = F.rng;
    F.t += dt;
    if (F.surgeT > 0) {
      F.surgeT -= dt;
      if (F.surgeT <= 0) { F.surgeT = 0; F.next = rr(R, k.gap) * F.gapF * (1 + 0.7 * (1 - F.stam)); ev = 'calm'; }
    } else {
      F.next -= dt;
      if (!F.warn && F.next <= F.tele) { F.warn = true; ev = 'warn'; }
      if (F.next <= 0) { F.warn = false; F.surgeT = rr(R, k.dur); F.dir = R() < 0.5 ? -1 : 1; F.surges++; ev = 'surge'; }
    }
    var P = F.surgeT > 0 ? k.surge * F.pf * (0.62 + 0.38 * F.stam)
      : k.str * F.sf * (0.85 + 0.25 * mSin(F.t * 2.3 + F.ph)) * (0.75 + 0.25 * F.stam);
    F.P = P;
    var Tt = hold ? 0.3 + 0.9 * P : 0.25 * P;
    F.T += (Tt - F.T) * C((Tt > F.T ? 6 : 3.5) * dt, 0, 1);
    if (F.T > RED) { F.red += dt; F.anyRed = true; } else F.red = mMax(0, F.red - dt * 2);
    if (hold) {
      F.r -= 130 * k.reel * (1.05 - 0.6 * mMin(P, 1.2)) * dt;
      F.slack = 0;
      F.stam = mMax(0, F.stam - dt / k.stam);
    } else {
      F.r += 0.8 * k.speed * P * dt;
      F.slack += dt;
      F.stam = mMax(0, F.stam - 0.35 * dt / k.stam);
    }
    // sideways runs
    var want = F.surgeT > 0 ? F.dir * 0.55 : 0.18 * mSin(F.t * 0.9 + F.ph);
    F.thv += (want - F.thv) * C(3 * dt, 0, 1);
    F.th = C(F.th + F.thv * dt, -1.12, 1.12);
    if (F.red > F.tol) return 'snap';
    if (F.r <= LAND_R) return 'land';
    if (F.slack > SLACK) return 'slack';
    if (F.r > AWAY) return 'away';
    return ev;
  }

  /* ---------- pond layout ---------- */
  function makePond(r) {
    var P = { deep: null, clusters: [], pads: [] };
    P.deep = { x: r.range(150, 250), y: r.range(185, 235), rx: r.range(88, 108), ry: r.range(62, 76) };
    var left = r() < 0.5;
    var spots = [
      { x: left ? r.range(66, 120) : r.range(280, 334), y: r.range(330, 430) },
      { x: left ? r.range(280, 336) : r.range(64, 120), y: r.range(250, 340) },
      { x: r() < 0.5 ? r.range(56, 96) : r.range(304, 344), y: r.range(120, 168) }
    ];
    spots.forEach(function (c) {
      // keep the cluster off the deep water
      for (var i = 0; i < 30 && inDeepP(P.deep, c.x, c.y, 40); i++) { c.x += c.x < P.deep.x ? -6 : 6; c.y += 4; }
      c.x = C(c.x, 48, 352);
      var cl = { x: c.x, y: c.y, pads: [] };
      var n = r.int(4, 6);
      for (var j = 0; j < n; j++) {
        var a = r() * TAU, d = j === 0 ? 0 : r.range(18, 40);
        var pad = { x: C(c.x + mCos(a) * d, 26, 374), y: C(c.y + mSin(a) * d * 0.8, 96, 520), r: r.range(11, 19), rot: r() * TAU, flower: r() < 0.35, ph: r() * TAU };
        cl.pads.push(pad); P.pads.push(pad);
      }
      P.clusters.push(cl);
    });
    return P;
  }
  function inDeepP(D, x, y, m) { var dx = (x - D.x) / (D.rx + (m || 0)), dy = (y - D.y) / (D.ry + (m || 0)); return dx * dx + dy * dy < 1; }
  function inDeep(x, y, m) { return inDeepP(S.pond.deep, x, y, m); }
  function nearPads(x, y, R) { var cs = S.pond.clusters; for (var i = 0; i < cs.length; i++) if (mHypot(x - cs[i].x, y - cs[i].y) < (R || 72)) return i; return -1; }
  function onPad(x, y) { var ps = S.pond.pads; for (var i = 0; i < ps.length; i++) if (mHypot(x - ps[i].x, y - ps[i].y) < ps[i].r + 2) return ps[i]; return null; }
  function inHab(hab, x, y) {
    if (hab === 'deep') return inDeep(x, y, 0);
    if (hab === 'pads') return nearPads(x, y, 70) >= 0;
    if (hab === 'shallow') return !inDeep(x, y, 18);
    return true;
  }
  function habPoint(hab, r, cl) {
    var D = S.pond.deep, x, y, i;
    for (i = 0; i < 40; i++) {
      if (hab === 'deep') { var a = r() * TAU, d = Math.sqrt(r()) * 0.82; x = D.x + mCos(a) * D.rx * d; y = D.y + mSin(a) * D.ry * d; }
      else if (hab === 'pads') { var c = S.pond.clusters[cl == null ? r.int(0, S.pond.clusters.length - 1) : cl], a2 = r() * TAU, d2 = r.range(10, 58); x = c.x + mCos(a2) * d2; y = c.y + mSin(a2) * d2; }
      else { x = r.range(WB.x0 + 10, WB.x1 - 10); y = r.range(WB.y0 + 10, WB.y1 - 20); }
      x = C(x, WB.x0 + 4, WB.x1 - 4); y = C(y, WB.y0 + 4, WB.y1 - 4);
      if (inHab(hab, x, y)) return { x: x, y: y };
    }
    return { x: x, y: y };
  }

  /* ---------- state ---------- */
  var S, bgCache = null, bgKey = '';
  var store = {
    log: function () { var v = TA.store.get('tinyarcade_pond-cast_log', {}); return v && typeof v === 'object' ? v : {}; },
    save: function (v) { TA.store.set('tinyarcade_pond-cast_log', v); }
  };

  function newRun(g) {
    var r = g.rng;
    S = {
      daily: g.mode === 'daily', pond: null, fish: [], phase: 'ready', phaseT: 0, clock: 0,
      aim: 0, power: 0, hold: { on: false, src: null, t: 0, reel: false, used: false },
      lure: null, fly: null, bite: null, fight: null, card: null,
      lines: 3, caught: 0, combo: 0, comboT: 0, bestCombo: 0, bestCatch: null, snaps: 0, escapes: 0,
      timeLeft: DAILY_T, lastFish: false, done: false,
      spawnT: 0.5, rareT: 18, rareDone: 0, schoolId: 0,
      banner: '', bannerC: COL.cyan, bannerT: 0, hint: '', hintT: 0,
      ripples: [], flies: [], amb: { lap: 1, crick: 2.5, frog: 7, plink: 4 }, reelTick: 0, redBeep: 0,
      log: store.log(), newKinds: 0, waitT: 0, casts: 0, perfects: 0,
      rodBend: 0, tipX: OX, tipY: OY, shake: 0, tutor: TA.store.get('tinyarcade_pond-cast_tutor', 0) | 0
    };
    S.pond = makePond(r);
    for (var i = 0; i < 16; i++) S.flies.push({ x: Math.random() * W, y: 40 + Math.random() * 520, ph: Math.random() * TAU, sp: 0.4 + Math.random() * 0.8 });
    bgCache = null;
    // starting population
    var pop = wanted(0);
    Object.keys(pop).forEach(function (id) { for (var n = 0; n < pop[id]; n++) spawnGroup(KI[id], r, true); });
    updateStats(g);
  }
  function hourNow(g) { return S.daily ? (g.t / DAILY_T) * 5 : mMin(24, g.t / 48); }
  /* fish groups wanted in the pond (schools count as one group) */
  function wanted(h) {
    return { minnow: 2, perch: h < 3 ? 1 : 2, bream: 2, carp: 2, koi: h < 2 ? 1 : 2, pike: h < 1 ? 1 : 2, whisker: (h >= 1.2 ? 1 : 0) + (h >= 4 ? 1 : 0) };
  }
  function groupsOf(ki) {
    var seen = {}, n = 0;
    S.fish.forEach(function (f) { if (f.k !== ki || f.state === 'leave') return; var key = f.school >= 0 ? 's' + f.school : 'f' + f.uid; if (!seen[key]) { seen[key] = 1; n++; } });
    return n;
  }
  var UID = 1;
  function makeFish(ki, x, y, r) {
    var k = KINDS[ki];
    return { uid: UID++, k: ki, x: x, y: y, a: r() * TAU, sp: k.cruise * r.range(0.8, 1.1), size: r.range(0.8, 1.4), state: 'roam', t: 0, wag: r() * TAU,
      tx: x, ty: y, check: r() * 0.35, cool: 0, fade: 0, school: -1, lead: null, ox: 0, oy: 0, life: k.rare ? 38 : 0, bright: 0 };
  }
  function spawnGroup(ki, r, initial) {
    var k = KINDS[ki], p;
    for (var tries = 0; tries < 10; tries++) {
      p = habPoint(k.hab, r);
      if (!S.lure || mHypot(p.x - S.lure.x, p.y - S.lure.y) > 100) break;
    }
    if (k.school) {
      var n = r.int(k.school[0], k.school[1]), id = S.schoolId++, lead = null;
      for (var i = 0; i < n; i++) {
        var f = makeFish(ki, p.x + r.range(-14, 14), p.y + r.range(-14, 14), r);
        f.school = id; f.ox = r.range(-18, 18); f.oy = r.range(-18, 18);
        if (i === 0) lead = f; else { f.lead = lead; f.a = lead.a; }
        if (initial) f.fade = 1;
        S.fish.push(f);
      }
      lead.ox = lead.oy = 0;
    } else {
      var f2 = makeFish(ki, p.x, p.y, r);
      if (initial) f2.fade = 1;
      S.fish.push(f2);
      return f2;
    }
    return null;
  }

  function updateStats(g) {
    g.stat('fish', S.caught);
    g.stat('left', S.daily ? Math.ceil(S.timeLeft) + 's' : S.lines + (S.lines === 1 ? ' line' : ' lines'));
  }
  function logCount() { var n = 0; KINDS.forEach(function (k) { if (S.log[k.id]) n++; }); return n; }

  /* ---------- casting ---------- */
  function landAt(a, p) {
    var d = DMIN + (DMAX - DMIN) * p;
    return { x: C(OX + mSin(a) * d, WB.x0, WB.x1), y: C(OY - mCos(a) * d, WB.y0, WB.y1) };
  }
  function powerOf(t) { var u = (t / SWING_T) % 2; return u < 1 ? u : 2 - u; }
  function aimFromX(x) { return C((x - 200) / 165, -1, 1) * AMAX; }
  function rodTip(ang, back) {
    var L = ROD * (1 - 1.55 * back);
    return { x: BX + mSin(ang) * L, y: BY - 6 - mCos(ang) * L };
  }

  function press(g, src, p) {
    if (S.done) return;
    var H0 = S.hold;
    if (H0.on) return;
    H0.on = true; H0.src = src; H0.t = 0; H0.reel = false; H0.used = false;
    if (S.phase === 'card') {
      if (S.phaseT < 0.45) { H0.on = false; return; }
      toReady(g);
    }
    if (S.phase === 'ready') {
      if (S.daily && S.timeLeft <= 0) { H0.on = false; return; }
      if (src === 'ptr' && p) S.aim = aimFromX(p.x);
      S.phase = 'swing'; S.phaseT = 0; S.power = 0;
      g.sfx('click');
      return;
    }
    if (S.phase === 'wait') {
      var B = S.bite;
      if (B && B.phase === 'bite') { hook(g); H0.used = true; return; }
      if (B && (B.phase === 'nibble' || (B.phase === 'approach' && mHypot(B.f.x - S.lure.x, B.f.y - S.lure.y) < 30))) {
        spook(g, 'Too soon! Wait for the dip'); H0.used = true; return;
      }
      return;
    }
    if (S.phase === 'fight') return;
    H0.used = true;
  }
  function release(g, src) {
    var H0 = S.hold;
    if (!H0.on || (src && H0.src !== src)) return;
    H0.on = false;
    if (S.phase === 'swing') { cast(g); return; }
    if (S.phase === 'wait' && !H0.used && !H0.reel && H0.t < 0.2) twitch(g);
  }

  function cast(g) {
    var p = S.power, a = S.aim, L = landAt(a, p);
    if (p < 0.04) { S.phase = 'ready'; g.sfx('click'); return; }
    var tip = rodTip(a, 0);
    S.fly = { x0: tip.x, y0: tip.y, x1: L.x, y1: L.y, t: 0, T: 0.45 + 0.4 * p, h: 40 + 110 * p };
    S.phase = 'fly'; S.phaseT = 0; S.casts++;
    g.sfx('whoosh');
    TA.tone({ f: 300, f2: 900, d: 0.16, type: 'sine', v: 0.08 });
    g.fx.spray(tip.x, tip.y, 'rgba(53,217,242,0.8)', 6, mAtan2(L.y - tip.y, L.x - tip.x), 0.5, 120, 0);
  }
  function landLure(g) {
    var F = S.fly;
    S.lure = { x: F.x1, y: F.y1, settle: 0, snag: null, boostT: 0, moving: false, bob: 0, nib: 0, dip: 0, free: 0 };
    S.fly = null; S.phase = 'wait'; S.phaseT = 0; S.waitT = 0;
    var pad = onPad(F.x1, F.y1);
    plop(0.9);
    addRipple(F.x1, F.y1, 26, 0.9); addRipple(F.x1, F.y1, 14, 0.6);
    g.fx.burst(F.x1, F.y1, 'rgba(200,240,255,0.9)', 10, 90, 2, 0.4);
    if (pad) {
      S.lure.snag = pad;
      g.fx.text(F.x1, F.y1 - 22, 'Snagged on a pad!', COL.green, 15);
      g.sfx('miss');
      setHint('Hold to tug it free and reel in', 3);
    }
    // the splash scares fish right under it
    S.fish.forEach(function (f) {
      if (f.state === 'roam' && mHypot(f.x - F.x1, f.y - F.y1) < 40) { f.state = 'flee'; f.t = 0.9; f.cool = 1.6; }
    });
    var hab = inDeep(F.x1, F.y1, 0) ? 'Deep water' : nearPads(F.x1, F.y1, 70) >= 0 ? 'Lily pads' : '';
    if (hab && !pad) g.fx.text(F.x1, F.y1 + 24, hab, inDeep(F.x1, F.y1, 0) ? COL.blue : COL.green, 12);
    if (S.tutor < 2 && !pad) setHint('Wait for the bobber to dip, then tap', 4);
  }
  function twitch(g) {
    var L = S.lure; if (!L || L.snag) return;
    var dx = OX - L.x, dy = OY - L.y, d = mHypot(dx, dy) || 1;
    L.x += dx / d * 10; L.y += dy / d * 10; L.boostT = 1.8; L.nib = 0.6;
    addRipple(L.x, L.y, 16, 0.5);
    TA.tone({ f: 700, f2: 1100, d: 0.05, type: 'sine', v: 0.07 });
    if (d < HOME_R + 12) toReady(g);
  }
  function spook(g, msg) {
    var B = S.bite; if (!B) return;
    B.f.state = 'flee'; B.f.t = 1.2; B.f.cool = 4;
    S.bite = null;
    g.fx.text(S.lure.x, S.lure.y - 24, msg, COL.pink, 14);
    addRipple(S.lure.x, S.lure.y, 22, 0.5);
    g.sfx('miss');
  }
  function hook(g) {
    var B = S.bite, f = B.f, k = KINDS[f.k], h = hourNow(g);
    var q = 1 - B.t / B.win;  // 0 = right at the dip
    var perfect = q < 0.38;
    var r0 = mHypot(f.x - OX, f.y - OY), th = mAtan2(f.x - OX, OY - f.y);
    S.fight = newFight(f.k, f.size, r0, th, h, (g.rng() * 4294967296) >>> 0);
    S.fight.fish = f; S.fight.perfect = perfect; S.fight.splashT = 0;
    f.state = 'hooked';
    S.bite = null; S.phase = 'fight'; S.phaseT = 0;
    S.lure.dip = 0;
    g.sfx('select'); TA.tone({ f: 240, f2: 620, d: 0.12, type: 'square', v: 0.12 });
    g.fx.ring(f.x, f.y, perfect ? COL.gold : COL.cyan, 40, 0.4);
    g.fx.burst(f.x, f.y, k.col, 16, 160, 2.6, 0.5);
    g.fx.shake(3, 0.15); g.buzz(18);
    g.fx.text(f.x, f.y - 28, perfect ? 'PERFECT HOOK!' : 'Hooked!', perfect ? COL.gold : COL.cyan, perfect ? 18 : 16);
    if (perfect) S.perfects++;
    if (S.tutor < 2) setHint('Hold to reel. Let go when the bar turns red!', 4);
  }
  function toReady(g) {
    if (S.bite) { S.bite.f.state = 'roam'; S.bite.f.cool = 2; S.bite = null; }
    S.lure = null; S.fight = null; S.card = null;
    S.phase = 'ready'; S.phaseT = 0; S.waitT = 0;
    if (S.daily && S.timeLeft <= 0) endRun(g);
  }

  function endFight(g, how) {
    var F = S.fight, f = F.fish, k = KINDS[F.k];
    if (how === 'land') {
      landFish(g, F);
      return;
    }
    if (how === 'snap') {
      S.snaps++; S.combo = 0; S.comboT = 0;
      if (!S.daily) S.lines--;
      f.state = 'flee'; f.t = 1.6; f.cool = 6; f.bright = 1;
      g.sfx('hurt'); TA.tone({ f: 1400, f2: 200, d: 0.25, type: 'triangle', v: 0.16 });
      g.fx.flash(COL.red, 0.28); g.fx.shake(9, 0.35); g.buzz(60);
      g.fx.text(f.x, f.y - 24, 'SNAP!', COL.red, 26);
      g.fx.burst(S.tipX, S.tipY, COL.red, 14, 200, 2.4, 0.5);
      S.phase = 'retie'; S.phaseT = 0; S.snapLine = { x: f.x, y: f.y };
      S.retieT = S.daily ? 3 : 1.4;
      if (!S.daily) {
        if (S.lines <= 0) { S.done = true; setBanner('The line is gone', COL.red, 2); }
        else setBanner(S.lines === 1 ? 'Last line left!' : 'Line snapped: ' + S.lines + ' left', COL.pink, 1.8);
      } else setBanner('Snapped! Tying a new line...', COL.pink, 2);
      S.fight = null; S.lure = null;
      updateStats(g);
      return;
    }
    // slack or ran out of line: the fish gets away, no damage
    S.escapes++;
    f.state = 'flee'; f.t = 1.2; f.cool = 5;
    g.sfx('miss');
    g.fx.text(f.x, f.y - 22, how === 'slack' ? 'Slack line: it threw the hook' : 'It ran out your line', COL.pink, 14);
    addRipple(f.x, f.y, 30, 0.7);
    S.fight = null;
    toReady(g);
  }
  function landFish(g, F) {
    var f = F.fish, k = KINDS[F.k];
    var cm = Math.round(k.cm[0] + (k.cm[1] - k.cm[0]) * C((f.size - 0.8) / 0.6, 0, 1));
    if (S.comboT > 0) S.combo++; else S.combo = 1;
    S.comboT = COMBO_WIN;
    S.bestCombo = mMax(S.bestCombo, S.combo);
    var mult = 1 + 0.5 * (mMin(S.combo, 5) - 1);
    var base = Math.round(k.pts * (0.8 + 0.4 * C((f.size - 0.8) / 0.6, 0, 1)));
    var bonus = 1 + (F.perfect ? 0.2 : 0) + (!F.anyRed ? 0.2 : 0);
    var pts = Math.round(base * bonus * mult);
    g.addScore(pts);
    S.caught++;
    var isNew = !S.log[k.id];
    var rec = S.log[k.id] || { n: 0, cm: 0 };
    rec.n++; if (cm > rec.cm) rec.cm = cm;
    S.log[k.id] = rec; store.save(S.log);
    if (isNew) S.newKinds++;
    if (!S.bestCatch || k.pts * f.size > S.bestCatch.v) S.bestCatch = { v: k.pts * f.size, name: k.name, cm: cm };
    if (S.tutor < 2) { S.tutor++; TA.store.set('tinyarcade_pond-cast_tutor', S.tutor); }
    // remove the fish
    var i = S.fish.indexOf(f); if (i >= 0) S.fish.splice(i, 1);
    S.spawnT = mMax(S.spawnT, 2.5);
    var x = OX, y = OY - 20;
    g.fx.burst(x, y, k.col, 26, 220, 3, 0.7);
    g.fx.spray(x, y, 'rgba(200,240,255,0.9)', 14, -Math.PI / 2, 1.4, 260, 380);
    g.fx.ring(x, y, k.col, 70, 0.5);
    g.fx.text(x, y - 40, '+' + pts, k.rare ? COL.gold : COL.white, k.rare ? 30 : 24);
    if (S.combo >= 2) g.fx.text(x, y - 70, 'COMBO x' + mult.toFixed(1).replace('.0', ''), COL.pink, 18);
    g.fx.shake(k.rare ? 6 : 3, 0.2);
    if (k.rare || isNew) g.sfx('power'); else g.sfx('coin', mMin(8, S.combo));
    if (S.combo >= 2) g.sfx('combo', S.combo);
    if (k.rare) g.fx.flash(COL.gold, 0.18);
    g.buzz(30);
    S.card = { k: F.k, cm: cm, pts: pts, isNew: isNew, perfect: F.perfect, clean: !F.anyRed, mult: mult, size: f.size };
    S.fight = null; S.lure = null;
    S.phase = 'card'; S.phaseT = 0; S.hintT = 0;
    updateStats(g);
  }

  function endRun(g) {
    if (S.done && S.phase === 'over') return;
    S.done = true; S.phase = 'over';
    var bc = S.bestCatch ? S.bestCatch.name + ' ' + S.bestCatch.cm + ' cm' : 'none';
    g.over({
      title: S.daily ? "Time's up!" : 'Lines all snapped',
      message: S.daily ? 'Same pond and the same fish for everyone today.' : (S.caught ? 'The pond wins tonight. ' : '') + 'Let go when the bar turns red to keep your line.',
      stats: [['Fish', S.caught], ['Best catch', bc], ['Best combo', 'x' + (1 + 0.5 * (mMin(mMax(1, S.bestCombo), 5) - 1)).toFixed(1).replace('.0', '')], ['Catch log', logCount() + '/' + KINDS.length]],
      delay: 900
    });
  }

  /* ---------- feedback helpers ---------- */
  function setBanner(s, c, t) { S.banner = s; S.bannerC = c || COL.cyan; S.bannerT = t || 1.8; }
  function setHint(s, t) { S.hint = s; S.hintT = t || 3; }
  function addRipple(x, y, r, life) { if (S.ripples.length > 40) S.ripples.shift(); S.ripples.push({ x: x, y: y, r: r, life: life, max: life }); }
  function plop(v) {
    TA.tone({ f: 620, f2: 180, d: 0.13, type: 'sine', v: 0.16 * v });
    TA.tone({ noise: true, f: 1400, f2: 300, d: 0.12, v: 0.08 * v });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.clock += dt; S.phaseT += dt;
    var h = hourNow(g), r = g.rng;
    if (S.hold.on) S.hold.t += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.hintT > 0) S.hintT -= dt;
    if (S.comboT > 0 && S.phase !== 'fight' && S.phase !== 'card') { S.comboT -= dt; if (S.comboT <= 0) { S.comboT = 0; if (S.combo >= 2) g.fx.text(200, 140, 'Combo over', COL.violet, 14); S.combo = 0; } }

    if (S.daily && !S.done) {
      var prev = S.timeLeft;
      S.timeLeft = mMax(0, S.timeLeft - dt);
      if (Math.ceil(prev) !== Math.ceil(S.timeLeft)) {
        updateStats(g);
        if (S.timeLeft <= 10 && S.timeLeft > 0) g.sfx('tick');
      }
      if (S.timeLeft <= 0 && prev > 0) {
        if (S.phase === 'fight') { S.lastFish = true; setBanner('Last fish! Land it!', COL.gold, 2.5); }
        else if (S.phase !== 'card' && S.phase !== 'retie') { if (S.bite) S.bite = null; endRun(g); return; }
      }
    }

    // keyboard aim
    var kL = g.keys.ArrowLeft || g.keys.KeyA, kR = g.keys.ArrowRight || g.keys.KeyD;
    if ((kL || kR) && (S.phase === 'ready' || S.phase === 'swing')) S.aim = C(S.aim + (kR ? 1 : -1) * (g.keys.ShiftLeft || g.keys.ShiftRight ? 0.4 : 1.1) * dt, -AMAX, AMAX);

    ambient(g, dt);
    updateFlies(dt);
    for (var i = S.ripples.length - 1; i >= 0; i--) { S.ripples[i].life -= dt; if (S.ripples[i].life <= 0) S.ripples.splice(i, 1); }

    // phases
    var tip;
    if (S.phase === 'swing') {
      S.power = powerOf(S.hold.t);
      if (S.hold.t > 0 && Math.floor(S.hold.t / SWING_T) !== Math.floor((S.hold.t - dt) / SWING_T)) TA.tone({ f: 380, d: 0.04, type: 'triangle', v: 0.05 });
      tip = rodTip(S.aim, S.power);
      if (!S.hold.on) cast(g);
    } else if (S.phase === 'fly') {
      var F = S.fly; F.t += dt;
      tip = rodTip(S.aim, 0);
      if (F.t >= F.T) landLure(g);
    } else if (S.phase === 'wait') {
      tip = rodTip(S.aim, 0);
      updateWait(g, dt, h);
    } else if (S.phase === 'fight') {
      updateFight(g, dt);
      if (S.fight) { var ff = S.fight.fish; tip = rodTip(mAtan2(ff.x - OX, OY - ff.y), 0.1 + 0.22 * C(S.fight.T, 0, 1.2)); }
    } else if (S.phase === 'card') {
      tip = rodTip(S.aim, 0);
      if (S.phaseT > 1.6) toReady(g);
    } else if (S.phase === 'retie') {
      tip = rodTip(S.aim, 0);
      if (S.phaseT > S.retieT) {
        if (S.done && !S.daily) { endRun(g); return; }
        toReady(g);
      }
    } else tip = rodTip(S.aim, 0);
    if (!tip) tip = rodTip(S.aim, 0);
    S.tipX = tip.x; S.tipY = tip.y;

    // fish
    updateFishAll(g, dt, h);
    spawning(g, dt, h);
  }

  function updateWait(g, dt, h) {
    var L = S.lure, H0 = S.hold;
    S.waitT += dt;
    L.settle += dt; L.bob += dt;
    if (L.boostT > 0) L.boostT -= dt;
    if (L.nib > 0) L.nib = mMax(0, L.nib - dt * 4);
    if (L.dip > 0 && !(S.bite && S.bite.phase === 'bite')) L.dip = mMax(0, L.dip - dt * 3);
    L.moving = false;
    // reeling the lure in
    if (H0.on && !H0.used && H0.t > 0.16) {
      H0.reel = true;
      if (L.snag) {
        L.free += dt;
        if (Math.floor(L.free / 0.12) !== Math.floor((L.free - dt) / 0.12)) TA.tone({ f: 260, f2: 200, d: 0.05, type: 'triangle', v: 0.08 });
        if (L.free > 0.4) {
          var dx0 = OX - L.x, dy0 = OY - L.y, d0 = mHypot(dx0, dy0) || 1;
          L.x += dx0 / d0 * (L.snag.r + 8); L.y += dy0 / d0 * (L.snag.r + 8);
          L.snag = null; L.settle = 0;
          addRipple(L.x, L.y, 18, 0.6); g.fx.burst(L.x, L.y, COL.green, 8, 100, 2, 0.4);
          TA.tone({ f: 500, f2: 260, d: 0.1, type: 'sine', v: 0.1 });
        }
      } else {
        var dx = OX - L.x, dy = OY - L.y, d = mHypot(dx, dy) || 1, sp = 160 * dt;
        L.x += dx / d * mMin(sp, d); L.y += dy / d * mMin(sp, d);
        L.moving = true;
        S.reelTick -= dt;
        if (S.reelTick <= 0) { S.reelTick = 0.07; TA.tone({ f: 1700, d: 0.014, type: 'square', v: 0.03 }); }
        if (Math.random() < dt * 6) addRipple(L.x, L.y, 8, 0.4);
        if (d < HOME_R) { if (S.bite) { S.bite.f.state = 'flee'; S.bite.f.t = 0.8; S.bite.f.cool = 2; S.bite = null; } toReady(g); return; }
      }
    }
    if (S.tutor < 2 && S.waitT > 7 && !S.bite && S.hintT <= 0) setHint('No bites? Hold to reel in and cast again', 3);

    var B = S.bite;
    if (!B) return;
    var f = B.f, k = KINDS[f.k];
    if (f.state !== 'commit') { S.bite = null; return; }
    B.t -= dt;
    if (B.phase === 'approach') {
      // nose to the lure
      var tx = L.x - mCos(f.a) * k.len * f.size * 0.45, ty = L.y - mSin(f.a) * k.len * f.size * 0.45;
      steer(f, mAtan2(L.y - f.y, L.x - f.x), 4, dt);
      var dd = mHypot(tx - f.x, ty - f.y), sp2 = f.sp * 1.7 * dt;
      if (dd > 1) { f.x += (tx - f.x) / dd * mMin(sp2, dd); f.y += (ty - f.y) / dd * mMin(sp2, dd); }
      if (dd < 4 && !L.moving) { B.phase = 'nibble'; B.n = g.rng.int(k.nib[0], k.nib[1]); B.t = g.rng.range(0.45, 0.95); }
      if (B.t < -12) { f.state = 'roam'; f.cool = 3; S.bite = null; }
    } else if (B.phase === 'nibble') {
      holdNose(f, L, k, dt);
      if (L.moving) { B.phase = 'approach'; B.t = 0; return; }
      if (B.t <= 0) {
        if (B.n > 0) {
          B.n--; B.t = g.rng.range(0.45, 0.9);
          L.nib = 1; addRipple(L.x, L.y, 9, 0.35);
          TA.tone({ f: 980, d: 0.025, type: 'sine', v: 0.06 });
        } else {
          B.phase = 'bite'; B.win = k.win * hourFactors(hourNow(g)).winF; B.t = B.win;
          L.dip = 1;
          addRipple(L.x, L.y, 24, 0.6); addRipple(L.x, L.y, 12, 0.45);
          g.fx.ring(L.x, L.y, COL.gold, 30, 0.35);
          g.fx.text(L.x, L.y - 26, '!', COL.gold, 26);
          TA.tone({ f: 520, f2: 330, d: 0.2, type: 'sine', v: 0.2 });
          plop(0.6);
          g.buzz(12);
        }
      }
    } else if (B.phase === 'bite') {
      holdNose(f, L, k, dt);
      L.dip = 1;
      if (B.t <= 0) {
        f.state = 'flee'; f.t = 1; f.cool = 4;
        S.bite = null; L.dip = 0.6;
        g.fx.text(L.x, L.y - 24, 'Missed it', COL.violet, 14);
        g.sfx('miss');
      }
    }
  }
  function holdNose(f, L, k, dt) {
    var tx = L.x - mCos(f.a) * k.len * f.size * 0.45, ty = L.y - mSin(f.a) * k.len * f.size * 0.45;
    f.x += (tx - f.x) * C(dt * 8, 0, 1); f.y += (ty - f.y) * C(dt * 8, 0, 1);
    f.wag += dt * 4;
  }

  function updateFight(g, dt) {
    var F = S.fight, f = F.fish, k = KINDS[F.k];
    var hold = S.hold.on;
    var ev = fightStep(F, hold, dt);
    // fish position from the line
    var x = OX + mSin(F.th) * F.r, y = OY - mCos(F.th) * F.r;
    x = C(x, WB.x0, WB.x1); y = C(y, WB.y0 - 12, WB.y1 + 6);
    var ang = mAtan2(y - f.y, x - f.x);
    if (mHypot(x - f.x, y - f.y) > 0.5) steer(f, F.surgeT > 0 || !hold ? ang : ang + Math.PI, 6, dt);
    f.x = x; f.y = y;
    f.wag += dt * (F.surgeT > 0 ? 26 : 12);
    if (ev === 'warn') { TA.tone({ f: 140, f2: 110, d: 0.22, type: 'sine', v: 0.18 }); addRipple(f.x, f.y, 20, 0.4); }
    if (ev === 'surge') { g.fx.shake(2.5, 0.2); g.buzz(14); TA.tone({ noise: true, f: 900, f2: 200, d: 0.25, v: 0.12 }); }
    if (F.surgeT > 0) {
      F.splashT -= dt;
      if (F.splashT <= 0) { F.splashT = 0.09; g.fx.spray(f.x, f.y, 'rgba(190,235,255,0.85)', 3, -Math.PI / 2 + (Math.random() - 0.5), 1.8, 120, 200); addRipple(f.x, f.y, 14, 0.35); }
    }
    if (hold) {
      S.reelTick -= dt;
      if (S.reelTick <= 0) { S.reelTick = 0.05 + 0.06 * F.T; TA.tone({ f: 1500 + 500 * F.T, d: 0.014, type: 'square', v: 0.035 }); }
    }
    if (F.T > RED) {
      S.redBeep -= dt;
      if (S.redBeep <= 0) { S.redBeep = 0.13; TA.tone({ f: 880 + 400 * C(F.red / F.tol, 0, 1), d: 0.05, type: 'square', v: 0.07 }); }
    }
    if (!hold && F.slack > 1.7 && S.hintT <= 0) setHint('Slack line! Hold to reel', 1.2);
    if (ev === 'snap' || ev === 'land' || ev === 'slack' || ev === 'away') endFight(g, ev);
  }

  function steer(f, want, rate, dt) {
    var da = ((want - f.a + Math.PI * 3) % TAU) - Math.PI;
    f.a += C(da, -rate * dt, rate * dt);
  }
  function updateFishAll(g, dt, h) {
    var L = S.lure, r = g.rng;
    var canBite = S.phase === 'wait' && L && !L.snag && L.settle > 0.5 && !S.bite;
    for (var i = S.fish.length - 1; i >= 0; i--) {
      var f = S.fish[i], k = KINDS[f.k];
      if (f.fade < 1 && f.state !== 'leave') f.fade = mMin(1, f.fade + dt * 1.2);
      if (f.bright > 0) f.bright = mMax(0, f.bright - dt * 0.5);
      if (f.cool > 0) f.cool -= dt;
      if (k.rare && f.state === 'roam') { f.life -= dt; if (f.life <= 0) { f.state = 'leave'; } }
      if (f.state === 'leave') {
        f.fade -= dt * 0.6;
        if (f.fade <= 0) { S.fish.splice(i, 1); if (f.lead === null) S.fish.forEach(function (o) { if (o.lead === f) o.lead = null; }); continue; }
      }
      if (f.state === 'hooked' || f.state === 'commit') { if (f.state === 'commit') f.wag += dt * 6; continue; }
      if (f.lead && S.fish.indexOf(f.lead) < 0) f.lead = null;
      var tx, ty, sp = f.sp;
      if (f.state === 'flee') {
        f.t -= dt;
        var fx0 = L ? L.x : OX, fy0 = L ? L.y : OY;
        var away = mAtan2(f.y - fy0, f.x - fx0);
        tx = f.x + mCos(away) * 60; ty = f.y + mSin(away) * 60; sp = f.sp * 3.2;
        if (f.t <= 0) { f.state = 'roam'; f.tx = f.x; f.ty = f.y; }
      } else {
        if (f.lead && f.lead.state === 'roam') { tx = f.lead.x + f.ox; ty = f.lead.y + f.oy; sp = mMax(f.sp, mHypot(tx - f.x, ty - f.y) * 1.5); }
        else {
          if (mHypot(f.tx - f.x, f.ty - f.y) < 10 || !inHab(k.hab, f.tx, f.ty)) { var p = habPoint(k.hab, r, k.hab === 'pads' ? nearPads(f.x, f.y, 90) >= 0 ? nearPads(f.x, f.y, 90) : null : null); f.tx = p.x; f.ty = p.y; }
          tx = f.tx; ty = f.ty;
        }
        // notice the lure
        f.check -= dt;
        if (canBite && f.check <= 0 && f.cool <= 0 && f.fade >= 1) {
          f.check = 0.35;
          var d = mHypot(f.x - L.x, f.y - L.y), R = k.notice * (L.boostT > 0 ? 1.5 : 1) * (L.moving ? 1.25 : 1);
          if (d < R && r() < k.interest * 0.5 * (1 - 0.5 * d / R) * (0.85 + 0.03 * h)) {
            f.state = 'commit'; f.lead = null;
            S.bite = { f: f, phase: 'approach', t: 0, n: 0, win: 0 };
            canBite = false;
            S.fish.forEach(function (o) { if (o.lead === f) o.lead = null; });
            continue;
          }
        }
      }
      steer(f, mAtan2(ty - f.y, tx - f.x), f.state === 'flee' ? 7 : 2.6, dt);
      var dist = mHypot(tx - f.x, ty - f.y);
      var v = mMin(sp, dist * 2 + 8) * dt;
      f.x += mCos(f.a) * v; f.y += mSin(f.a) * v;
      f.x = C(f.x, WB.x0, WB.x1); f.y = C(f.y, WB.y0 - 6, WB.y1);
      f.wag += dt * (5 + v / dt / 8);
      if (Math.random() < dt * 0.06) addRipple(f.x, f.y, 8, 0.6);
    }
  }

  function spawning(g, dt, h) {
    var r = g.rng;
    S.spawnT -= dt;
    if (S.spawnT <= 0 && S.fish.length < 34) {
      S.spawnT = 1.6;
      var want = wanted(h), ids = Object.keys(want);
      for (var i = 0; i < ids.length; i++) {
        var ki = KI[ids[i]];
        if (groupsOf(ki) < want[ids[i]]) { spawnGroup(ki, r, false); break; }
      }
    }
    // rare fish
    S.rareT -= dt;
    if (S.rareT <= 0) {
      var rarePresent = S.fish.some(function (f) { return KINDS[f.k].rare && f.state !== 'leave'; });
      if (S.daily) {
        S.rareT = 1e9;
        if (S.rareDone === 0) { S.rareDone = 1; S.rareT = 30; spawnRare(g, KI.moon); }
        else if (S.rareDone === 1) { S.rareDone = 2; spawnRare(g, KI.eel); }
      } else {
        S.rareT = 22;
        if (!rarePresent && h >= 1.2 && r() < 0.45) spawnRare(g, h >= 3 && r() < 0.5 ? KI.eel : KI.moon);
      }
    }
  }
  function spawnRare(g, ki) {
    var f = spawnGroup(ki, g.rng, false);
    if (!f) return;
    var k = KINDS[ki];
    setBanner(k.name + (k.hab === 'deep' ? ' in the deep water!' : ' by the lily pads!'), COL.gold, 2.6);
    [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s + 3, 523), d: 0.3, type: 'sine', v: 0.06, at: i * 0.11 }); });
  }

  function ambient(g, dt) {
    var A = S.amb;
    A.lap -= dt; A.crick -= dt; A.frog -= dt; A.plink -= dt;
    if (A.lap <= 0) { A.lap = 1.8 + Math.random() * 2.2; TA.tone({ noise: true, f: 320, f2: 140, d: 0.9 + Math.random() * 0.5, v: 0.035 }); }
    if (A.crick <= 0) { A.crick = 2.5 + Math.random() * 4; for (var i = 0; i < 3; i++) TA.tone({ f: 4300 + Math.random() * 300, d: 0.03, type: 'triangle', v: 0.012, at: i * 0.07 }); }
    if (A.frog <= 0) { A.frog = 8 + Math.random() * 10; TA.tone({ f: 120, f2: 92, d: 0.14, type: 'sawtooth', v: 0.025 }); TA.tone({ f: 118, f2: 90, d: 0.14, type: 'sawtooth', v: 0.022, at: 0.2 }); }
    if (A.plink <= 0) { A.plink = 3 + Math.random() * 5; TA.tone({ f: TA.note(6 + Math.floor(Math.random() * 6), 523), d: 0.35, type: 'sine', v: 0.02 }); var x = 30 + Math.random() * 340, y = 100 + Math.random() * 420; addRipple(x, y, 12, 0.9); }
  }
  function updateFlies(dt) {
    S.flies.forEach(function (fl) {
      fl.ph += dt * fl.sp;
      fl.x += mCos(fl.ph * 1.3) * 10 * dt; fl.y += mSin(fl.ph) * 8 * dt;
      if (fl.x < -10) fl.x = W + 10; if (fl.x > W + 10) fl.x = -10;
    });
  }

  /* ---------- drawing ---------- */
  function makeBg() {
    var key = S.pond.deep.x + ':' + S.pond.deep.y;
    if (bgCache && bgKey === key) return bgCache;
    bgKey = key;
    var c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    var x = c.getContext && c.getContext('2d');
    if (!x || !x.createLinearGradient) { bgCache = null; return null; }
    x.scale(2, 2);
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0a1030'); gr.addColorStop(0.5, '#0b0f26'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // deep water
    var D = S.pond.deep;
    x.save(); x.translate(D.x, D.y); x.scale(1, D.ry / D.rx);
    var dg = x.createRadialGradient(0, 0, 0, 0, 0, D.rx * 1.15);
    dg.addColorStop(0, 'rgba(3,4,14,0.95)'); dg.addColorStop(0.7, 'rgba(10,12,40,0.75)'); dg.addColorStop(1, 'rgba(10,16,48,0)');
    x.fillStyle = dg; x.beginPath(); x.arc(0, 0, D.rx * 1.15, 0, TAU); x.fill();
    x.restore();
    x.save(); x.strokeStyle = 'rgba(77,141,255,0.22)'; x.lineWidth = 1.5; x.setLineDash && x.setLineDash([5, 7]);
    x.beginPath(); x.ellipse(D.x, D.y, D.rx, D.ry, 0, 0, TAU); x.stroke(); x.restore();
    x.font = '700 10px system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(77,141,255,0.4)';
    x.fillText('DEEP WATER', D.x, D.y + D.ry - 8);
    // far shore with reeds and treeline
    x.fillStyle = '#05060d';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, 62);
    for (var i = 40; i >= 0; i--) { var sx = i * 10; x.lineTo(sx, 62 + mSin(i * 1.7) * 4 + mSin(i * 0.5) * 6); }
    x.closePath(); x.fill();
    x.strokeStyle = 'rgba(139,92,246,0.55)'; x.lineWidth = 1.5;
    x.beginPath(); for (var j = 0; j <= 40; j++) { var sx2 = j * 10, sy = 62 + mSin(j * 1.7) * 4 + mSin(j * 0.5) * 6; if (j) x.lineTo(sx2, sy); else x.moveTo(sx2, sy); } x.stroke();
    x.strokeStyle = 'rgba(163,230,53,0.35)'; x.lineWidth = 1.2;
    for (var rd = 0; rd < 46; rd++) {
      var rx = (rd * 37) % W + 4, ry = 64 + mSin(rd * 2.1) * 4, hgt = 10 + (rd * 7) % 14;
      x.beginPath(); x.moveTo(rx, ry); x.quadraticCurveTo(rx + 2, ry - hgt * 0.6, rx + ((rd % 3) - 1) * 4, ry - hgt); x.stroke();
    }
    // side banks
    x.fillStyle = '#05060d';
    x.beginPath(); x.moveTo(0, 60); x.quadraticCurveTo(14, 300, 6, 640); x.lineTo(0, 640); x.fill();
    x.beginPath(); x.moveTo(W, 60); x.quadraticCurveTo(W - 14, 330, W - 6, 640); x.lineTo(W, 640); x.fill();
    // near bank and dock
    x.fillStyle = '#06070f';
    x.beginPath(); x.moveTo(0, 640); x.lineTo(0, 600); x.quadraticCurveTo(80, 584, 150, 596); x.lineTo(250, 596); x.quadraticCurveTo(320, 584, W, 600); x.lineTo(W, 640); x.fill();
    x.strokeStyle = 'rgba(139,92,246,0.5)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(0, 600); x.quadraticCurveTo(80, 584, 150, 596); x.moveTo(250, 596); x.quadraticCurveTo(320, 584, W, 600); x.stroke();
    x.fillStyle = '#17142e'; x.fillRect(160, 578, 80, 62);
    x.strokeStyle = 'rgba(139,92,246,0.6)'; x.lineWidth = 1;
    for (var pl = 0; pl < 6; pl++) { x.beginPath(); x.moveTo(160, 584 + pl * 10); x.lineTo(240, 584 + pl * 10); x.stroke(); }
    x.strokeStyle = 'rgba(139,92,246,0.9)'; x.lineWidth = 1.6; x.strokeRect(160.5, 578.5, 79, 62);
    x.fillStyle = '#241e46'; [164, 230].forEach(function (px) { x.fillRect(px, 574, 6, 8); });
    bgCache = c;
    return c;
  }

  function draw(g, ctx) {
    if (!S) return;
    var t = S.clock, i;
    var bg = makeBg();
    if (bg) ctx.drawImage(bg, 0, 0, W, H);
    else { ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H); }
    // moon reflection
    var mx = 318, my = 150;
    TA.glow(ctx, mx, my, 70, 'rgba(255,241,184,0.5)', 0.35);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,241,184,0.09)';
    ctx.beginPath(); ctx.ellipse(mx + mSin(t * 0.7) * 1.5, my, 19, 15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,241,184,0.07)';
    ctx.beginPath(); ctx.ellipse(mx + mSin(t * 0.7) * 1.5, my, 13, 10, 0, 0, TAU); ctx.fill();
    for (i = 0; i < 7; i++) {
      var yy = my - 24 + i * 8, ww = (22 - mAbs(i - 3) * 5) * (0.8 + 0.25 * mSin(t * 1.4 + i * 1.7));
      ctx.fillStyle = 'rgba(255,241,184,' + (0.22 - mAbs(i - 3) * 0.03) + ')';
      ctx.fillRect(mx - ww + mSin(t * 0.9 + i) * 3, yy, ww * 2, 2);
    }
    ctx.restore();
    // drifting water lines
    ctx.save(); ctx.strokeStyle = 'rgba(53,217,242,0.07)'; ctx.lineWidth = 1;
    for (i = 0; i < 9; i++) {
      var by = 96 + i * 54;
      ctx.beginPath();
      for (var x = 10; x <= 390; x += 20) { var y = by + mSin(x * 0.03 + t * 0.6 + i) * 4 + mSin(x * 0.011 - t * 0.3) * 3; if (x === 10) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
    // ripples
    ctx.save(); ctx.lineWidth = 1.2;
    S.ripples.forEach(function (rp) {
      var u = 1 - rp.life / rp.max;
      ctx.strokeStyle = 'rgba(180,230,255,' + (0.45 * (1 - u)) + ')';
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rp.r * (0.3 + u), rp.r * (0.3 + u) * 0.7, 0, 0, TAU); ctx.stroke();
    });
    ctx.restore();
    // fish (under the pads)
    for (i = 0; i < S.fish.length; i++) drawFish(ctx, S.fish[i], t);
    // lily pads
    drawPads(ctx, t);
    // reticle while swinging
    if (S.phase === 'swing' || (S.phase === 'ready' && !S.done)) drawAim(ctx, t);
    // line and lure
    drawLine(ctx, t);
    // angler and rod
    drawAngler(ctx, t);
    // fireflies
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    S.flies.forEach(function (fl) {
      var a = 0.35 + 0.35 * mSin(fl.ph * 3);
      if (a < 0.05) return;
      ctx.globalAlpha = a; ctx.fillStyle = COL.gold;
      ctx.beginPath(); ctx.arc(fl.x, fl.y, 1.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.arc(fl.x, fl.y, 5, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }

  function fishPath(ctx, k, L, wag) {
    var w = L * k.w;
    ctx.beginPath();
    if (k.id === 'eel') {
      ctx.moveTo(L * 0.5, 0);
      for (var s = 0; s <= 10; s++) { var u = s / 10, xx = L * (0.5 - u), yy = mSin(u * 5 - wag * 0.6) * L * 0.07 * u; ctx.lineTo(xx, yy - w * (1 - u * 0.7) * 0.5); }
      for (var s2 = 10; s2 >= 0; s2--) { var u2 = s2 / 10, xx2 = L * (0.5 - u2), yy2 = mSin(u2 * 5 - wag * 0.6) * L * 0.07 * u2; ctx.lineTo(xx2, yy2 + w * (1 - u2 * 0.7) * 0.5); }
      ctx.closePath();
      return;
    }
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(L * 0.3, -w * 0.62, -L * 0.1, -w * 0.5);
    ctx.quadraticCurveTo(-L * 0.32, -w * 0.3, -L * 0.36, 0);
    ctx.quadraticCurveTo(-L * 0.32, w * 0.3, -L * 0.1, w * 0.5);
    ctx.quadraticCurveTo(L * 0.3, w * 0.62, L * 0.5, 0);
    ctx.closePath();
  }
  function drawFish(ctx, f, t) {
    var k = KINDS[f.k], L = k.len * f.size, a = f.fade;
    if (a <= 0) return;
    var wag = mSin(f.wag) * (f.state === 'hooked' ? 0.55 : 0.32);
    ctx.save();
    ctx.translate(f.x, f.y); ctx.rotate(f.a);
    ctx.globalAlpha = a * (f.state === 'hooked' ? 1 : 0.82);
    TA.glow(ctx, 0, 0, L * (k.rare ? 1.6 : 1.05) + f.bright * 20, k.col, k.rare ? 0.4 : 0.22);
    if (k.id !== 'eel') {
      // tail
      ctx.save(); ctx.translate(-L * 0.34, 0); ctx.rotate(wag);
      ctx.fillStyle = k.col; ctx.globalAlpha = a * 0.6;
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-L * 0.3, -L * 0.2); ctx.lineTo(-L * 0.22, 0); ctx.lineTo(-L * 0.3, L * 0.2); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = a * (f.state === 'hooked' ? 1 : 0.82);
    }
    fishPath(ctx, k, L, f.wag);
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fill();
    ctx.lineWidth = L > 30 ? 2 : 1.5; ctx.strokeStyle = k.col; ctx.stroke();
    ctx.globalAlpha *= 0.35; ctx.fillStyle = k.col; ctx.fill();
    ctx.globalAlpha = a;
    if (L > 22 && k.id !== 'eel') { // side fins
      ctx.strokeStyle = k.col; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(L * 0.1, -L * k.w * 0.45); ctx.lineTo(-L * 0.02, -L * k.w * 0.45 - L * 0.12 - wag * 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L * 0.1, L * k.w * 0.45); ctx.lineTo(-L * 0.02, L * k.w * 0.45 + L * 0.12 - wag * 3); ctx.stroke();
    }
    if (k.id === 'whisker') { ctx.strokeStyle = k.col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L * 0.46, -2); ctx.quadraticCurveTo(L * 0.62, -8, L * 0.66, -12 + wag * 4); ctx.moveTo(L * 0.46, 2); ctx.quadraticCurveTo(L * 0.62, 8, L * 0.66, 12 + wag * 4); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.34, 0, mMax(1, L * 0.04), 0, TAU); ctx.fill();
    ctx.restore();
    if (k.rare && Math.random() < 0.15 && TA.current) TA.current.fx.burst(f.x + (Math.random() - 0.5) * L, f.y + (Math.random() - 0.5) * L * 0.4, k.col, 1, 20, 1.6, 0.6);
  }
  function drawPads(ctx, t) {
    S.pond.pads.forEach(function (p) {
      var bob = mSin(t * 0.8 + p.ph) * 0.6;
      ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(p.rot + mSin(t * 0.3 + p.ph) * 0.05);
      ctx.fillStyle = '#0f2a14';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, p.r, 0.35, TAU - 0.05); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(163,230,53,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(163,230,53,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); for (var v = 0; v < 5; v++) { var a = 0.9 + v * 1.1; ctx.moveTo(0, 0); ctx.lineTo(mCos(a) * p.r * 0.8, mSin(a) * p.r * 0.8); } ctx.stroke();
      ctx.restore();
      if (p.flower) {
        var fx = p.x + p.r * 0.2, fy = p.y - p.r * 0.2 + bob;
        TA.glow(ctx, fx, fy, 16, COL.pink, 0.35 + 0.15 * mSin(t * 1.6 + p.ph));
        ctx.save(); ctx.translate(fx, fy);
        for (var q = 0; q < 6; q++) { ctx.rotate(TAU / 6); ctx.fillStyle = q % 2 ? '#f9a8d4' : COL.pink; ctx.beginPath(); ctx.ellipse(3.5, 0, 4, 2, 0, 0, TAU); ctx.fill(); }
        ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, TAU); ctx.fill();
        ctx.restore();
      }
    });
  }
  function drawAim(ctx, t) {
    var p = S.phase === 'swing' ? S.power : 0, L = landAt(S.aim, p);
    var col = onPad(L.x, L.y) ? COL.red : inDeep(L.x, L.y, 0) ? COL.blue : nearPads(L.x, L.y, 70) >= 0 ? COL.green : COL.cyan;
    var tip = rodTip(S.aim, 0);
    ctx.save();
    // dotted flight path
    ctx.globalAlpha = S.phase === 'swing' ? 0.7 : 0.25;
    ctx.fillStyle = col;
    var hgt = 40 + 110 * p;
    for (var i = 1; i < 14; i++) {
      var u = i / 14, x = TA.lerp(tip.x, L.x, u), y = TA.lerp(tip.y, L.y, u) - mSin(u * Math.PI) * hgt;
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
    }
    if (S.phase === 'swing') {
      ctx.globalAlpha = 1;
      TA.glow(ctx, L.x, L.y, 26, col, 0.35);
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(L.x, L.y, 11 + mSin(t * 8) * 1.5, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L.x - 17, L.y); ctx.lineTo(L.x - 6, L.y); ctx.moveTo(L.x + 6, L.y); ctx.lineTo(L.x + 17, L.y);
      ctx.moveTo(L.x, L.y - 17); ctx.lineTo(L.x, L.y - 6); ctx.moveTo(L.x, L.y + 6); ctx.lineTo(L.x, L.y + 17); ctx.stroke();
      if (col === COL.red) TA.text(ctx, 'pad: snag!', L.x, L.y - 26, 11, COL.red);
      // power gauge by the angler
      ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(BX, BY, 52, -Math.PI * 0.95, -Math.PI * 0.05); ctx.stroke();
      ctx.strokeStyle = col;
      ctx.beginPath(); ctx.arc(BX, BY, 52, -Math.PI * 0.95, -Math.PI * 0.95 + Math.PI * 0.9 * p); ctx.stroke();
    }
    ctx.restore();
  }
  function drawLine(ctx, t) {
    var tx = S.tipX, ty = S.tipY, lx, ly, T = 0, col = 'rgba(230,235,255,0.55)';
    if (S.phase === 'fly' && S.fly) {
      var F = S.fly, u = C(F.t / F.T, 0, 1), e = u;
      lx = TA.lerp(F.x0, F.x1, e); ly = TA.lerp(F.y0, F.y1, e);
      var hh = mSin(u * Math.PI) * F.h;
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(lx, ly, 4, 2.5, 0, 0, TAU); ctx.fill();
      ly -= hh;
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo((tx + lx) / 2, (ty + ly) / 2 - 10, lx, ly); ctx.stroke();
      drawBobber(ctx, lx, ly, 0, 0, t, 1 + hh / 120);
      return;
    }
    if (S.phase === 'wait' && S.lure) {
      var L = S.lure;
      lx = L.x; ly = L.y;
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      var sag = 16;
      var mx = (tx + lx) / 2, my = (ty + ly) / 2, nx = -(ly - ty), ny = lx - tx, nd = mHypot(nx, ny) || 1;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx + nx / nd * sag, my + ny / nd * sag, lx, ly); ctx.stroke();
      if (L.snag) { TA.glow(ctx, lx, ly, 18, COL.red, 0.3 + 0.2 * mSin(t * 6)); }
      drawBobber(ctx, lx, ly, L.nib, L.dip, t, 1);
      return;
    }
    if (S.phase === 'fight' && S.fight) {
      var Fg = S.fight, f = Fg.fish;
      T = Fg.T;
      col = T > RED ? COL.red : T > 0.68 ? COL.gold : COL.cyan;
      var sag2 = (1 - C(T, 0, 1)) * 26;
      var mx2 = (tx + f.x) / 2, my2 = (ty + f.y) / 2, nx2 = -(f.y - ty), ny2 = f.x - tx, nd2 = mHypot(nx2, ny2) || 1;
      if (T > RED) { mx2 += (Math.random() - 0.5) * 3; my2 += (Math.random() - 0.5) * 3; }
      ctx.save();
      ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx2 + nx2 / nd2 * sag2, my2 + ny2 / nd2 * sag2, f.x, f.y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
      return;
    }
    if (S.phase === 'retie' && S.snapLine && S.phaseT < 0.6) {
      var u2 = S.phaseT / 0.6;
      ctx.save(); ctx.globalAlpha = 1 - u2; ctx.strokeStyle = COL.red; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + 40 * mSin(u2 * 9), ty - 60 * (1 - u2), tx + (S.snapLine.x - tx) * 0.3 * (1 - u2), ty + (S.snapLine.y - ty) * 0.3 * (1 - u2));
      ctx.stroke(); ctx.restore();
    }
  }
  function drawBobber(ctx, x, y, nib, dip, t, sc) {
    var bob = mSin(t * 2.4) * 0.8 + nib * 2.5;
    var s = (1 - dip * 0.55) * sc;
    ctx.save();
    TA.glow(ctx, x, y + bob, 18 * sc, dip > 0.5 ? COL.gold : COL.pink, 0.45 + dip * 0.4);
    ctx.translate(x, y + bob); ctx.scale(s, s);
    ctx.globalAlpha = 1 - dip * 0.35;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI); ctx.fill();
    ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(0, 0, 5.5, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(0, -6.5, 1.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawAngler(ctx, t) {
    var tx = S.tipX, ty = S.tipY;
    ctx.save();
    // rod
    ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(BX + 6, BY - 2); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(BX + 6, BY - 2); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(tx, ty, 2, 0, TAU); ctx.fill();
    // angler: shoulders and hat, seen from above
    ctx.fillStyle = '#1a1637'; ctx.strokeStyle = COL.violet; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(BX, BY + 8, 17, 10, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#231d4a';
    ctx.beginPath(); ctx.arc(BX, BY + 4, 11, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(139,92,246,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(BX, BY + 4, 6, 0, TAU); ctx.stroke();
    // lantern
    var lg = 0.55 + 0.1 * mSin(t * 3.1) + 0.05 * mSin(t * 7.3);
    TA.glow(ctx, 226, 600, 46, COL.gold, lg * 0.6);
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(226, 600, 3.5, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var t = S.clock;
    // top strip: clock or timer, log, lines
    ctx.save();
    if (S.daily) {
      var tl = Math.ceil(S.timeLeft);
      TA.text(ctx, (Math.floor(tl / 60)) + ':' + ('0' + tl % 60).slice(-2), 16, 22, 20, S.timeLeft <= 10 ? COL.pink : COL.white, 'left');
      TA.text(ctx, "TODAY'S POND", 16, 42, 10, 'rgba(230,235,255,0.55)', 'left', '700');
    } else {
      var mins = Math.floor(g.t / 48 * 60), hh = (21 + Math.floor(mins / 60)) % 24, mm = mins % 60;
      var h12 = hh % 12 === 0 ? 12 : hh % 12;
      TA.text(ctx, h12 + ':' + ('0' + mm).slice(-2) + (hh >= 12 ? ' PM' : ' AM'), 16, 22, 18, COL.white, 'left');
      TA.text(ctx, 'HOUR ' + (Math.floor(g.t / 48) + 1), 16, 42, 10, 'rgba(230,235,255,0.55)', 'left', '700');
      // lines
      for (var i = 0; i < 3; i++) {
        var on = i < S.lines, cx = 384 - i * 20, cy = 24;
        ctx.globalAlpha = on ? 1 : 0.25;
        ctx.strokeStyle = on ? COL.cyan : '#667'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, TAU); ctx.stroke();
        if (on) TA.glow(ctx, cx, cy, 12, COL.cyan, 0.25);
      }
      ctx.globalAlpha = 1;
      TA.text(ctx, 'LINES', 384, 42, 10, 'rgba(230,235,255,0.55)', 'right', '700');
    }
    // log dots
    var lx0 = 200 - (KINDS.length - 1) * 8;
    KINDS.forEach(function (k, i) {
      var have = !!S.log[k.id], x = lx0 + i * 16, y = 22;
      ctx.globalAlpha = have ? 1 : 0.3;
      ctx.fillStyle = have ? k.col : 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.ellipse(x, y, 5, 3, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x - 8, y - 3); ctx.lineTo(x - 8, y + 3); ctx.closePath(); ctx.fill();
      if (have && k.rare) TA.glow(ctx, x, y, 10, k.col, 0.4);
    });
    ctx.globalAlpha = 1;
    TA.text(ctx, 'CATCH LOG ' + logCount() + '/' + KINDS.length, 200, 42, 10, 'rgba(230,235,255,0.55)', 'center', '700');
    // combo
    if (S.combo >= 1 && S.comboT > 0) {
      var m = 1 + 0.5 * (mMin(S.combo, 5) - 1);
      var w = 120 * (S.comboT / COMBO_WIN);
      TA.rrect(ctx, 130, 47, 140, 30, 10); ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fill();
      TA.rrect(ctx, 140, 52, 120, 5, 2.5); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
      TA.rrect(ctx, 140, 52, mMax(5, w), 5, 2.5); ctx.fillStyle = COL.pink; ctx.fill();
      if (S.combo >= 2) TA.text(ctx, 'COMBO x' + m.toFixed(1).replace('.0', ''), 200, 68, 12, COL.pink);
      else TA.text(ctx, 'catch again for a combo', 200, 68, 10, 'rgba(244,114,182,0.75)', 'center', '700');
    }
    ctx.restore();

    if (S.phase === 'fight' && S.fight) drawTension(ctx, S.fight, t);

    // banner
    if (S.bannerT > 0 && S.banner) {
      var a = C(S.bannerT / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      TA.rrect(ctx, 40, 116, 320, 34, 17); ctx.fillStyle = 'rgba(8,10,18,0.75)'; ctx.fill();
      ctx.strokeStyle = S.bannerC; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.banner, 200, 133, 15, S.bannerC);
      ctx.restore();
    }
    // hint
    var hint = '';
    if (S.phase === 'ready' && !S.done && (S.tutor < 2 || S.casts === 0)) hint = 'Hold to swing back, let go to cast';
    else if (S.hintT > 0) hint = S.hint;
    if (hint) {
      ctx.save(); ctx.globalAlpha = S.phase === 'ready' ? 0.75 + 0.25 * mSin(t * 3) : C(S.hintT / 0.4, 0, 1);
      ctx.font = '700 13px system-ui, sans-serif';
      var tw = (ctx.measureText ? ctx.measureText(hint).width : 200) + 28;
      TA.rrect(ctx, 200 - tw / 2, 492, tw, 28, 14); ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      TA.text(ctx, hint, 200, 506, 13, COL.white, 'center', '700');
      ctx.restore();
    }
    if (S.phase === 'card' && S.card) drawCard(ctx, S.card, t);
  }
  function drawTension(ctx, F, t) {
    var x0 = 40, y0 = 84, w = 320, h = 14, T = C(F.T, 0, 1.1);
    ctx.save();
    TA.rrect(ctx, x0 - 8, y0 - 22, w + 16, h + 38, 10); ctx.fillStyle = 'rgba(8,10,18,0.8)'; ctx.fill();
    var k = KINDS[F.k];
    TA.text(ctx, 'TENSION', x0, y0 - 11, 10, 'rgba(230,235,255,0.7)', 'left', '800');
    TA.text(ctx, k.name, 200, y0 - 11, 11, k.col);
    TA.text(ctx, (F.r / 10).toFixed(1) + ' m', x0 + w, y0 - 11, 11, COL.white, 'right');
    // zones
    TA.rrect(ctx, x0, y0, w, h, 7); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    var gr = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    gr.addColorStop(0, 'rgba(53,217,242,0.55)'); gr.addColorStop(0.6, 'rgba(163,230,53,0.55)'); gr.addColorStop(0.8, 'rgba(255,209,102,0.6)'); gr.addColorStop(0.849, 'rgba(255,209,102,0.6)'); gr.addColorStop(0.85, 'rgba(255,90,110,0.7)'); gr.addColorStop(1, 'rgba(255,90,110,0.9)');
    TA.rrect(ctx, x0, y0, w * C(T, 0, 1), h, 7); ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,110,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + w * RED, y0 - 3); ctx.lineTo(x0 + w * RED, y0 + h + 3); ctx.stroke();
    // marker
    var mx = x0 + w * C(T, 0, 1);
    ctx.fillStyle = T > RED ? COL.red : '#fff';
    ctx.beginPath(); ctx.moveTo(mx, y0 - 2); ctx.lineTo(mx - 5, y0 - 8); ctx.lineTo(mx + 5, y0 - 8); ctx.closePath(); ctx.fill();
    // snap meter
    if (F.red > 0) {
      var u = C(F.red / F.tol, 0, 1);
      TA.rrect(ctx, x0, y0 + h + 4, w * u, 3, 1.5); ctx.fillStyle = COL.red; ctx.fill();
    }
    // warnings
    var msg = '', mc = COL.white;
    if (T > RED) { msg = 'LET GO! LINE WILL SNAP'; mc = COL.red; }
    else if (F.surgeT > 0) { msg = 'IT\'S RUNNING: LET IT'; mc = COL.pink; }
    else if (F.warn) { msg = 'GET READY TO LET GO'; mc = COL.gold; }
    else if (S.hold.on) { msg = 'REELING'; mc = 'rgba(163,230,53,0.9)'; }
    else { msg = 'HOLD TO REEL'; mc = 'rgba(230,235,255,0.75)'; }
    var blink = (T > RED || F.warn) ? 0.6 + 0.4 * mSin(t * 22) : 1;
    ctx.globalAlpha = blink;
    TA.text(ctx, msg, 200, y0 + h + 13, 10, mc, 'center', '800');
    ctx.restore();
    // stamina pips near the fish
    var f = F.fish;
    ctx.save(); ctx.globalAlpha = 0.8;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x, f.y, k.len * f.size * 0.75 + 6, -Math.PI / 2, -Math.PI / 2 + TAU); ctx.stroke();
    ctx.strokeStyle = k.col;
    ctx.beginPath(); ctx.arc(f.x, f.y, k.len * f.size * 0.75 + 6, -Math.PI / 2, -Math.PI / 2 + TAU * F.stam); ctx.stroke();
    if (F.warn || F.surgeT > 0) TA.text(ctx, '!', f.x, f.y - k.len * f.size * 0.75 - 16, 18, F.surgeT > 0 ? COL.pink : COL.gold);
    ctx.restore();
  }
  function drawCard(ctx, c, t) {
    var k = KINDS[c.k], u = C(S.phaseT / 0.25, 0, 1), out = C((1.6 - S.phaseT) / 0.3, 0, 1);
    ctx.save();
    ctx.globalAlpha = out;
    var cy = 300 + (1 - TA.ease(u)) * 30;
    TA.rrect(ctx, 60, cy - 90, 280, 180, 18); ctx.fillStyle = 'rgba(10,12,28,0.92)'; ctx.fill();
    ctx.strokeStyle = k.col; ctx.lineWidth = 2; ctx.stroke();
    TA.glow(ctx, 200, cy - 38, 70, k.col, 0.25);
    var fake = { k: c.k, x: 200, y: cy - 40, a: 0, size: (k.id === 'eel' ? 84 : 62) / k.len, fade: 1, wag: t * 6, state: 'hooked', bright: 0 };
    drawFish(ctx, fake, t);
    if (c.isNew) { TA.rrect(ctx, 76, cy - 80, 94, 20, 10); ctx.fillStyle = COL.gold; ctx.fill(); TA.text(ctx, 'NEW IN LOG', 123, cy - 70, 10, '#1a1200'); }
    if (k.rare) TA.text(ctx, 'RARE', 318, cy - 70, 11, COL.gold, 'right');
    TA.text(ctx, k.name, 200, cy + 4, 20, k.col);
    TA.text(ctx, c.cm + ' cm', 200, cy + 26, 13, 'rgba(230,235,255,0.8)', 'center', '700');
    TA.text(ctx, '+' + c.pts, 200, cy + 52, 22, COL.white);
    var tags = [];
    if (c.perfect) tags.push('Perfect hook');
    if (c.clean) tags.push('Clean fight');
    if (c.mult > 1) tags.push('Combo x' + c.mult.toFixed(1).replace('.0', ''));
    if (tags.length) TA.text(ctx, tags.join(' · '), 200, cy + 74, 11, COL.gold, 'center', '700');
    ctx.restore();
  }

  function idle(g, dt) {
    if (!S) return;
    S.clock += dt;
    updateFlies(dt);
    for (var i = S.ripples.length - 1; i >= 0; i--) { S.ripples[i].life -= dt; if (S.ripples[i].life <= 0) S.ripples.splice(i, 1); }
    // fish keep swimming on the title screen
    var save = S.phase; if (S.phase !== 'fight') S.phase = 'idle';
    updateFishAll(g, dt * 0.8, 0);
    S.phase = save;
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__pondCast = {
      S: function () { return S; }, K: KINDS, KI: KI, newFight: newFight, fightStep: fightStep, hourFactors: hourFactors,
      makePond: makePond, inDeepP: inDeepP, landAt: landAt, powerOf: powerOf, aimFromX: aimFromX,
      C: { OX: OX, OY: OY, AMAX: AMAX, DMIN: DMIN, DMAX: DMAX, SWING_T: SWING_T, WB: WB, RED: RED, LAND_R: LAND_R, SLACK: SLACK, AWAY: AWAY }
    };
  }

  TA.run({
    slug: 'pond-cast', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Fish through the night. The fish fight harder every hour, and your line can snap three times.' },
      { id: 'daily', label: "Today's run", hint: 'One 90-second pond, the same fish for everyone today. A snapped line costs time, not the run.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onMode: function (g) { newRun(g); },
    onPause: function () { if (S) { if (S.phase === 'swing') S.phase = 'ready'; S.hold.on = false; } },
    down: function (g, p) { press(g, 'ptr', p); },
    move: function (g, p) { if (S && S.phase === 'swing' && S.hold.src === 'ptr') S.aim = aimFromX(p.x); },
    up: function (g) { release(g, 'ptr'); },
    key: function (g, k) {
      if (k === 'Space' || k === 'Enter' || k === 'ArrowUp' || k === 'KeyW' || k === 'KeyF') press(g, 'key', null);
    },
    keyup: function (g, k) {
      if (k === 'Space' || k === 'Enter' || k === 'ArrowUp' || k === 'KeyW' || k === 'KeyF') {
        if (S && S.hold.on && S.hold.src === 'key' && !(g.keys.Space || g.keys.Enter || g.keys.ArrowUp || g.keys.KeyW || g.keys.KeyF)) release(g, 'key');
      }
    }
  });
})();
