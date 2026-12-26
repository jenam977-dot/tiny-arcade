/* Arrow Wind — neon archery seen from behind the bow.
   Press and pull down to draw (more draw = more power = a higher, faster,
   flatter arrow), slide sideways to aim, let go to shoot. The arrow flies a
   real arc (gravity and a fixed bow elevation) and the wind pushes it
   sideways; the sight shows where it would land with no wind, so reading the
   flag and the drifting motes is the skill. Each end is ten arrows at
   changing distances with ring scoring and a bullseye streak bonus; later
   ends bring gusting wind, moving targets and bonus orbs. Endless goes on
   until an end misses its target score; Today's run is three seeded ends.
   Every arrow is checked when the end is made: the aim it needs (wind and
   target movement included) must sit well inside the bow's reach.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var mSin = Math.sin, mCos = Math.cos, mAbs = Math.abs, mMin = Math.min, mMax = Math.max, mSqrt = Math.sqrt;

  /* ---------- physics (shared by game, sight, generator and bot) ---------- */
  var G = 9.8, TH = 3 * Math.PI / 180, CTH = mCos(TH), STH = mSin(TH);
  var VMIN = 30, VMAX = 86;            // arrow speed range (m/s) over the draw
  var X0 = 0, Y0 = 1.5;                // release point (z = 0)
  var TY = 1.3;                        // target centre height
  var FACE = 1.2;                      // target face radius (m), 10 rings
  var DRAWPX = 200;                    // pull (world px) for a full draw
  var YAWK = 0.0004, YAWMAX = 0.072;   // aim (rad) per px of sideways pull, and its limit
  var MIN_DRAW = 0.06;                 // less than this on release cancels the shot
  var F = 1500, HY = 268;              // camera focal length (px) and horizon line
  var EYE = { x: 0, y: 1.55, z: -1.6 };
  var STOPD = 13;                      // flight camera stops this far in front of the face
  var KMH = 3;                         // wind display: km/h per m/s² of push

  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#E6EBFF' };
  var ZONE = ['#cfd6ff', '#8B5CF6', '#4D8DFF', '#F472B6', '#FFD166']; // rings 1-2, 3-4, 5-6, 7-8, 9-10
  var ZFILL = ['#3a3f63', '#3b2a74', '#1d3a78', '#6e2a58', '#e0b04a'];
  function ringColor(n) { return n <= 0 ? '#7a84ad' : ZONE[Math.floor((n - 1) / 2)]; }

  function speedOf(d) { return VMIN + (VMAX - VMIN) * d; }
  function launch(d, yaw) {
    var v = speedOf(d);
    return { vx: v * CTH * mSin(yaw), vy: v * STH, vz: v * CTH * mCos(yaw) };
  }
  function posAt(L, t, a) {
    return { x: X0 + L.vx * t + 0.5 * a * t * t, y: Y0 + L.vy * t - 0.5 * G * t * t, z: L.vz * t };
  }
  function groundT(L) { return (L.vy + mSqrt(L.vy * L.vy + 2 * G * Y0)) / G; }
  /* where a shot meets the target plane (or the ground first) */
  function impact(d, yaw, D, a) {
    var L = launch(d, yaw), T = D / L.vz, tg = groundT(L);
    if (tg < T) { var pg = posAt(L, tg, a); return { x: pg.x, y: 0, z: pg.z, t: tg, ground: true, L: L }; }
    var p = posAt(L, T, a);
    return { x: p.x, y: p.y, z: D, t: T, ground: false, L: L };
  }
  /* the draw and aim that put an arrow on (X, TY) at distance D with push a */
  function solve(D, X, a) {
    var yaw = 0, d = 0.5;
    for (var it = 0; it < 4; it++) {
      var lo = 0, hi = 1;
      for (var b = 0; b < 40; b++) {
        d = (lo + hi) / 2;
        var I = impact(d, yaw, D, 0);
        if (I.ground || I.y < TY) lo = d; else hi = d;
      }
      var T = D / launch(d, yaw).vz;
      yaw = Math.atan((X - X0 - 0.5 * a * T * T) / D);
    }
    return { d: d, yaw: yaw, T: D / launch(d, yaw).vz };
  }
  function ringOf(dx, dy, faceR) {
    var r = Math.hypot(dx, dy) / (faceR || FACE);
    if (r >= 1) return { ring: 0, r: r, x: false };
    return { ring: 10 - Math.floor(r * 10), r: r, x: r < 0.05 };
  }

  /* ---------- ends ---------- */
  /* end target score: past 100 it takes bullseye streaks and orbs */
  function need(k) { return k <= 2 ? 42 + 6 * k : 50 + 5 * (k - 1); }
  function endNote(k) {
    return k === 1 ? 'Close targets, light wind' : k === 2 ? 'The wind picks up' : k === 3 ? 'Gusts: the wind keeps changing' :
      k === 4 ? 'Moving targets' : k === 8 ? 'Smaller targets' : k > 8 ? 'Smaller targets, wilder wind' : 'Stronger, shiftier wind';
  }
  function windAt(s, st) { return s.w + s.ga * mSin(s.gw * st + s.gp); }
  function targetX(s, st) { return s.mA ? s.mA * mSin(s.mW * st + s.mP) : 0; }
  function orbX(o, st) { var L = 5.2, x = o.x0 + o.vx * st + L; x = ((x % (2 * L)) + 2 * L) % (2 * L); return x - L; }

  function genShot(k, i, r) {
    var lv = k + i * 0.06;
    var Dmin = 18 + mMin(16, 3.5 * (k - 1)), Dmax = mMin(70, 34 + 9 * (k - 1));
    var s = { D: Math.round(Dmin + (Dmax - Dmin) * Math.pow(r(), k >= 6 ? 0.7 : 1)), w: 0, ga: 0, gw: 1, gp: 0, mA: 0, mW: 0, mP: 0, orbs: [],
      fr: k >= 8 ? FACE * mMax(0.6, 1 - 0.05 * (k - 7)) : FACE };
    if (k === 1 && i === 0) s.D = 20;
    var wmax = k === 1 ? 2 : mMin(12, 1.2 + 1.7 * (lv - 1)), wmin = k === 1 ? 0.5 : mMax(0.4, wmax * 0.45);
    if (!(k === 1 && i < 2)) s.w = r.range(wmin, wmax) * (r() < 0.5 ? -1 : 1);
    if (k >= 3) { s.ga = mMin(mAbs(s.w) * 0.6 + 0.3, 0.5 + 0.45 * (lv - 3)); s.gw = r.range(0.7, mMin(2.4, 1.2 + 0.12 * k)); s.gp = r() * TAU; }
    if (k >= 4 && r() < mMin(0.85, 0.3 + 0.08 * (k - 4))) {
      s.mA = mMin(3, 0.7 + 0.3 * (lv - 4)) * r.range(0.6, 1);
      s.mW = mMin(2.4, 0.8 + 0.15 * (k - 4)) * r.range(0.8, 1.2);
      s.mP = r() * TAU;
    }
    if (k >= 2 && r() < mMin(0.6, 0.3 + 0.08 * (k - 2))) {
      var n = 1 + (k >= 4 && r() < 0.4 ? 1 : 0);
      for (var o = 0; o < n; o++) s.orbs.push({ x0: r.range(-4, 4), y: r.range(0.8, 2.3), z: s.D - 5, vx: r.range(0.5, 1.2 + 0.1 * k) * (r() < 0.5 ? -1 : 1), r: 0.3, alive: true, gold: o === 0 });
    }
    fairShot(s);
    return s;
  }
  /* shrink wind and movement until the hardest moment of the shot needs at
     most 82% of the bow's sideways reach and a draw inside 6%..95% */
  function fairShot(s) {
    for (var tries = 0; tries < 40; tries++) {
      var base = solve(s.D, 0, 0), wmax = mAbs(s.w) + s.ga, worst = 0;
      for (var sx = -1; sx <= 1; sx += 2) for (var sw = -1; sw <= 1; sw += 2) worst = mMax(worst, mAbs(solve(s.D, sx * s.mA, sw * wmax).yaw));
      if (worst <= 0.82 * YAWMAX && base.d >= 0.06 && base.d <= 0.95) return s;
      s.w *= 0.85; s.ga *= 0.85; s.mA *= 0.85;
      if (base.d > 0.95) s.D -= 2;
    }
    return s;
  }
  function genEnd(k, r) { var a = []; for (var i = 0; i < 10; i++) a.push(genShot(k, i, r)); return a; }

  /* ---------- state ---------- */
  var S;
  var DAILY_LEVELS = [2, 4, 6];
  function levelOf(endNo) { return S.daily ? DAILY_LEVELS[endNo - 1] : endNo; }

  function newRun(g) {
    S = {
      daily: g.mode === 'daily', end: 1, shotI: 0, shots: null, shot: null, endPts: 0, endHits: [],
      phase: 'ready', phaseT: 0, st: 0, clock: 0, realT: 0,
      aim: { on: false, src: null, sx: 0, sy: 0, rawD: 0, rawY: 0, d: 0, yaw: 0, hold: 0, hist: [], creak: 0, lastD: 0 },
      kb: { d: 0.45, yaw: 0, on: false },
      fly: null, stuck: null, trail: [], cam: { x: EYE.x, y: EYE.y, z: EYE.z }, camFrom: null,
      streak: 0, bestStreak: 0, bulls: 0, arrows: 0, pops: 0, endsCleared: 0, total10: 0,
      motes: [], wobble: 0, bowA: 1, fadeIn: 1, banner: '', bannerC: '#fff', bannerT: 0,
      guide: 2, tutorial: true, shotsFired: 0, lastAim: null, endcard: null, flagPh: 0
    };
    for (var m = 0; m < 48; m++) { var mz = 3 + Math.random() * 85, lim = 0.16 * (mz + 2) + 1; S.motes.push({ x: (Math.random() - 0.5) * 2 * lim, lim: lim, y: 0.3 + Math.random() * (1 + mz * 0.08), z: mz, s: 0.6 + Math.random() * 0.8 }); }
    startEnd(g);
  }
  function startEnd(g) {
    S.shots = genEnd(levelOf(S.end), g.rng);
    S.shotI = 0; S.endPts = 0; S.endHits = [];
    S.need = S.daily ? 0 : need(S.end);
    setShot(g, 0);
    S.phase = 'ready'; S.phaseT = 0;
    S.banner = 'END ' + S.end + (S.daily ? ' OF 3' : ''); S.bannerC = COL.cyan; S.bannerT = 1.8;
    S.note = endNote(levelOf(S.end));
    g.stat('end', S.daily ? S.end + '/3' : S.end);
    g.stat('arrows', 10);
  }
  function setShot(g, i) {
    S.shotI = i; S.shot = S.shots[i]; S.st = 0; S.stuck = null; S.fadeIn = 0;
    S.shot.orbs.forEach(function (o) { o.alive = true; });
  }

  /* ---------- aiming ---------- */
  function aimValues() { return { d: S.aim.d, yaw: S.aim.yaw }; }
  function sway() {
    // the bow starts to shake after 2.5 s at a strong draw
    var k = C((S.aim.hold - 2.5) / 3, 0, 1) * C(S.aim.d * 1.6, 0, 1);
    if (k <= 0) return { d: 0, y: 0, k: 0 };
    var t = S.realT;
    return { d: k * 0.012 * (mSin(t * 7.3) + 0.6 * mSin(t * 12.1)), y: k * 0.0045 * (mSin(t * 6.1 + 1) + 0.5 * mSin(t * 13.7)), k: k };
  }
  function beginAim(src, x, y) {
    if (S.phase !== 'ready') return false;
    S.aim.on = true; S.aim.src = src; S.aim.sx = x; S.aim.sy = y; S.aim.hold = 0; S.aim.hist = [];
    if (src === 'key') { S.aim.rawD = S.kb.d; S.aim.rawY = S.kb.yaw; }
    else { S.aim.rawD = 0; S.aim.rawY = 0; }
    S.aim.d = S.aim.rawD; S.aim.yaw = S.aim.rawY;
    S.phase = 'aim'; S.phaseT = 0;
    return true;
  }
  function pullTo(x, y) {
    if (S.phase !== 'aim' || S.aim.src !== 'ptr') return;
    S.aim.rawD = C((y - S.aim.sy) / DRAWPX, 0, 1);
    S.aim.rawY = C(-(x - S.aim.sx) * YAWK, -YAWMAX, YAWMAX);
  }
  function release(g) {
    if (S.phase !== 'aim') return;
    // use the aim from 60 ms ago, so lifting the finger doesn't nudge the shot
    var a = { d: S.aim.d, yaw: S.aim.yaw }, h = S.aim.hist;
    if (S.aim.src === 'ptr' && S.aim.hold > 0.15) {
      for (var i = h.length - 1; i >= 0; i--) if (S.realT - h[i].t >= 0.06) { a = { d: h[i].d, yaw: h[i].yaw }; break; }
    }
    var sw = sway(); a.d = C(a.d + sw.d, 0, 1); a.yaw = a.yaw + sw.y;
    S.aim.on = false;
    if (a.d < MIN_DRAW) { S.phase = 'ready'; g.sfx('click'); return; }
    if (S.aim.src === 'key') { S.kb.d = S.aim.d; S.kb.yaw = S.aim.yaw; }
    fire(g, a.d, a.yaw);
  }

  function fire(g, d, yaw) {
    var s = S.shot, a = windAt(s, S.st), L = launch(d, yaw);
    var T = s.D / L.vz, tg = groundT(L), I = impact(d, yaw, s.D, a);
    var tx = targetX(s, S.st + I.t);
    var res = I.ground ? { ring: 0, ground: true } : ringOf(I.x - tx, I.y - TY, s.fr);
    // orbs the arrow will pass through
    var pops = [];
    s.orbs.forEach(function (o, idx) {
      if (!o.alive) return;
      var to = o.z / L.vz; if (to > I.t) return;
      var p = posAt(L, to, a), ox = orbX(o, S.st + to);
      if (Math.hypot(p.x - ox, p.y - o.y) < o.r + 0.04) pops.push({ i: idx, t: to });
    });
    var sight = impact(d, yaw, s.D, 0);
    S.lastAim = { x: sight.x - targetX(s, S.st + sight.t), y: sight.y - TY, ground: sight.ground };
    S.fly = { L: L, a: a, t: 0, T: I.t, ground: I.ground, end: I, res: res, tx: tx, st0: S.st, pops: pops, popped: 0, slow: res.ring === 10, over: !I.ground && res.ring === 0, d: d, yaw: yaw };
    S.trail = [];
    S.phase = 'fly'; S.phaseT = 0; S.shotsFired++; S.arrows++;
    if (a !== 0) S.guide = mMax(0, S.guide - 1);
    S.tutorial = false;
    g.stat('arrows', 9 - S.shotI);
    twang(d); g.buzz(10);
    g.fx.spray(W / 2, 470, COL.cyan, 8, -Math.PI / 2, 0.8, 200);
  }

  /* ---------- sounds ---------- */
  function twang(d) {
    TA.tone({ f: 150 + d * 90, f2: 70, d: 0.22, type: 'triangle', v: 0.3 });
    TA.tone({ f: 520 + d * 200, f2: 260, d: 0.08, type: 'square', v: 0.06 });
    TA.tone({ noise: true, f: 900, f2: 3500, d: 0.22, v: 0.1, hp: true });
  }
  function thunk(big) {
    TA.tone({ f: big ? 170 : 150, f2: 48, d: big ? 0.3 : 0.2, type: 'sine', v: big ? 0.55 : 0.42 });
    TA.tone({ noise: true, f: 1400, f2: 120, d: 0.09, v: 0.3 });
    TA.tone({ f: 900, f2: 300, d: 0.03, type: 'square', v: 0.08 });
  }
  function chime(n) { for (var i = 0; i < 3; i++) TA.tone({ f: TA.note(mMin(13, n + i * 2), 523), d: 0.16, type: 'triangle', v: 0.14, at: 0.08 + i * 0.07 }); }
  function creak(d) { TA.tone({ f: 120 + d * 260, f2: 100 + d * 240, d: 0.05, type: 'sawtooth', v: 0.035 }); }

  /* ---------- flight ---------- */
  function updateFly(g, dt) {
    var f = S.fly, s = S.shot;
    var limit = f.T + (f.over ? 0.3 : 0);
    f.t = mMin(f.t + dt, limit);
    var p = posAt(f.L, f.t, f.a);
    S.trail.push({ x: p.x, y: p.y, z: p.z });
    if (S.trail.length > 10) S.trail.shift();
    // pops along the way
    while (f.popped < f.pops.length && f.t >= f.pops[f.popped].t) {
      var pp = f.pops[f.popped++], o = s.orbs[pp.i];
      if (!o.alive) continue;
      o.alive = false; S.pops++;
      var pts = o.gold ? 20 : 12;
      g.addScore(pts); S.endPts += pts;
      var sp = project(orbX(o, f.st0 + pp.t), o.y, o.z);
      if (sp) { g.fx.burst(sp.x, sp.y, o.gold ? COL.gold : COL.green, 18, 240, 3); g.fx.ring(sp.x, sp.y, o.gold ? COL.gold : COL.green, 40, 0.3); g.fx.text(sp.x, sp.y - 18, '+' + pts, o.gold ? COL.gold : COL.green, 18); }
      g.sfx('pop', 6);
    }
    // camera chases the arrow, then stops in front of the face
    var follow = C((p.z + 1.6) / 6, 0, 1);
    var cz = mMin(s.D - STOPD, mMax(EYE.z, p.z - 5));
    if (f.ground) cz = mMin(cz, f.end.z - 9);
    var cc = 0.72 * follow;
    S.cam.z = cz;
    if (p.z < s.D - STOPD + 5) { S.cam.x = p.x * cc; S.cam.y = EYE.y + (p.y - Y0) * cc; }
    S.bowA = C(1 - follow * 1.5, 0, 1);
    // slow motion into a bullseye
    if (f.slow && f.T - f.t < 0.16 && f.t < f.T) g.timeScale = 0.2;
    if (f.t >= limit && !f.done) { f.done = true; landed(g); }
  }

  function landed(g) {
    var f = S.fly, s = S.shot, r = f.res, pts = 0, sp;
    g.timeScale = 1;
    var e = f.end;
    S.stuck = f.over ? null : { x: e.x, y: e.y, z: e.z, ground: f.ground, L: f.L, a: f.a, t: f.T };
    S.phase = 'hit'; S.phaseT = 0;
    sp = project(e.x, e.y, e.z) || { x: W / 2, y: H / 2 };
    var rec = { dx: e.x - f.tx, dy: e.y - TY, ring: r.ring, x: !!r.x, aim: S.lastAim, ground: f.ground, fr: s.fr };
    S.endHits.push(rec);
    if (r.ring > 0) {
      pts = r.ring;
      var col = ringColor(r.ring);
      S.wobble = 1;
      if (r.ring === 10) {
        S.streak++; S.bulls++; if (S.streak > S.bestStreak) S.bestStreak = S.streak;
        var bonus = S.streak > 1 ? mMin(30, 5 * (S.streak - 1)) : 0;
        pts += bonus;
        thunk(true); chime(S.streak * 2);
        g.fx.flash(COL.gold, 0.28); g.fx.shake(7, 0.3); g.fx.hitstop(0.07); g.buzz([20, 30, 40]);
        g.fx.burst(sp.x, sp.y, COL.gold, 34, 320, 3.4); g.fx.ring(sp.x, sp.y, COL.gold, 90, 0.45); g.fx.ring(sp.x, sp.y, '#ffffff', 50, 0.3);
        S.banner = r.x ? 'BULLSEYE  X' : 'BULLSEYE'; S.bannerC = COL.gold; S.bannerT = 1.2;
        if (bonus) g.fx.text(W / 2, 192, 'STREAK x' + S.streak + '  +' + bonus, COL.gold, 20);
      } else {
        S.streak = 0;
        thunk(false); g.sfx('coin', r.ring - 1);
        g.fx.shake(3 + r.ring * 0.25, 0.18); g.buzz(14);
        g.fx.burst(sp.x, sp.y, col, 16, 220, 2.6); g.fx.ring(sp.x, sp.y, col, 50, 0.3);
      }
      g.fx.text(sp.x, sp.y - 30, '+' + r.ring, col, 26);
    } else {
      S.streak = 0;
      if (f.ground) { TA.tone({ noise: true, f: 600, f2: 80, d: 0.16, v: 0.3 }); TA.tone({ f: 90, f2: 40, d: 0.14, type: 'sine', v: 0.3 }); g.fx.spray(sp.x, sp.y, '#6f7bb0', 12, -Math.PI / 2, 1.6, 140, 300); }
      else g.sfx('miss');
      g.fx.shake(2, 0.1);
      S.banner = f.ground ? 'SHORT' : 'MISS'; S.bannerC = COL.pink; S.bannerT = 1.0;
    }
    S.endPts += pts; g.addScore(pts);
    if (r.ring > 0) S.total10 += r.ring;
  }

  function nextAfterHit(g) {
    if (S.shotI >= 9) { finishEnd(g); return; }
    S.phase = 'back'; S.phaseT = 0;
    S.camFrom = { x: S.cam.x, y: S.cam.y, z: S.cam.z };
    setShot(g, S.shotI + 1);
    S.fly = null; S.trail = [];
  }

  function finishEnd(g) {
    var pass = S.daily || S.endPts >= S.need;
    S.endcard = { pts: S.endPts, need: S.need, pass: pass, last: S.daily && S.end >= 3 };
    if (pass && !S.daily) S.endsCleared++;
    if (S.daily) S.endsCleared++;
    S.phase = 'endcard'; S.phaseT = 0;
    S.camFrom = { x: S.cam.x, y: S.cam.y, z: S.cam.z };
    if (pass && !S.endcard.last) { g.sfx('win'); g.fx.flash(COL.cyan, 0.15); }
    if (!pass) g.sfx('hurt');
    if (S.endcard.last) g.sfx('win');
  }
  function continueEnd(g) {
    if (S.phase !== 'endcard' || S.phaseT < 0.7) return;
    var ec = S.endcard;
    if (!ec.pass || ec.last) return;
    S.end++; S.endcard = null; S.fly = null; S.trail = [];
    startEnd(g);
    S.phase = 'back'; S.phaseT = 0;
  }
  function gameOverNow(g) {
    var ec = S.endcard;
    g.over({
      title: S.daily ? "Today's run done" : 'Out of the final',
      message: S.daily ? 'Three ends shot. Same arrows for everyone today.' : 'End ' + S.end + ' scored ' + ec.pts + ' of the ' + ec.need + ' needed.',
      stats: [['Ends', S.daily ? 3 : S.endsCleared], ['Bullseyes', S.bulls], ['Best streak', S.bestStreak]],
      delay: 300
    });
  }

  /* ---------- update ---------- */
  function updateMotes(dt, wind) {
    for (var i = 0; i < S.motes.length; i++) {
      var m = S.motes[i];
      m.x += (wind * 1.5 * m.s + 0.15) * dt; m.y += mSin(S.clock * 0.7 + i) * 0.05 * dt;
      if (m.x > m.lim) m.x -= 2 * m.lim; if (m.x < -m.lim) m.x += 2 * m.lim;
    }
  }
  function update(g, dt, raw) {
    raw = raw || dt;
    S.realT += raw; S.clock += raw;
    if (S.bannerT > 0) S.bannerT -= raw;
    if (S.wobble > 0) S.wobble = mMax(0, S.wobble - raw * 2.2);
    S.flagPh += raw * (2 + mAbs(windAt(S.shot, S.st)) * 0.9);
    var wind = windAt(S.shot, S.st);
    updateMotes(raw, wind);
    if (S.phase === 'ready' || S.phase === 'aim') S.st += dt;
    if (S.fadeIn < 1) S.fadeIn = mMin(1, S.fadeIn + raw * 3);

    if (S.phase === 'aim') {
      var A = S.aim;
      if (A.src === 'key') {
        var k = g.keys, fine = k.ShiftLeft || k.ShiftRight ? 0.22 : 1;
        if (k.ArrowUp || k.KeyW) A.rawD = C(A.rawD + 0.32 * fine * raw, 0, 1);
        if (k.ArrowDown || k.KeyS) A.rawD = C(A.rawD - 0.32 * fine * raw, 0, 1);
        if (k.ArrowLeft || k.KeyA) A.rawY = C(A.rawY - 0.028 * fine * raw, -YAWMAX, YAWMAX);
        if (k.ArrowRight || k.KeyD) A.rawY = C(A.rawY + 0.028 * fine * raw, -YAWMAX, YAWMAX);
      }
      var sm = 1 - Math.exp(-22 * raw);
      A.d += (A.rawD - A.d) * sm; A.yaw += (A.rawY - A.yaw) * sm;
      if (A.d > 0.25) A.hold += raw; else A.hold = 0;
      A.hist.push({ t: S.realT, d: A.d, yaw: A.yaw }); if (A.hist.length > 20) A.hist.shift();
      A.creak -= raw;
      if (mAbs(A.d - A.lastD) > 0.03 && A.creak <= 0) { creak(A.d); A.creak = 0.06; A.lastD = A.d; }
      S.phaseT += raw;
    } else if (S.phase === 'ready') {
      S.phaseT += raw;
      S.bowA = mMin(1, S.bowA + raw * 3);
    } else if (S.phase === 'fly') {
      updateFly(g, dt);
    } else if (S.phase === 'hit') {
      S.phaseT += raw;
      var hold = S.stuck && S.fly && S.fly.res.ring === 10 ? 1.25 : 0.85;
      if (S.fly && S.fly.res.ring === 10) { S.cam.z += (S.shot.D - 8.5 - S.cam.z) * (1 - Math.exp(-3 * raw)); }
      if (S.phaseT > hold) nextAfterHit(g);
    } else if (S.phase === 'back') {
      S.phaseT += raw;
      var k2 = TA.ease(S.phaseT / 0.45), cf = S.camFrom || EYE;
      S.cam.x = TA.lerp(cf.x, EYE.x, k2); S.cam.y = TA.lerp(cf.y, EYE.y, k2); S.cam.z = TA.lerp(cf.z, EYE.z, k2);
      S.bowA = k2;
      if (S.phaseT >= 0.45) { S.phase = 'ready'; S.phaseT = 0; S.cam = { x: EYE.x, y: EYE.y, z: EYE.z }; }
    } else if (S.phase === 'endcard') {
      S.phaseT += raw;
      var ec = S.endcard;
      if ((!ec.pass || ec.last) && S.phaseT > 1.6 && !ec.sent) { ec.sent = true; gameOverNow(g); }
      if (ec.pass && !ec.last && S.phaseT > 3.2) continueEnd(g);
    }
  }

  /* ---------- projection ---------- */
  function project(x, y, z) {
    var dz = z - S.cam.z;
    if (dz < 0.25) return null;
    var s = F / dz;
    return { x: W / 2 + (x - S.cam.x) * s, y: HY - (y - S.cam.y) * s, s: s };
  }

  /* ---------- draw ---------- */
  var stars = [];
  (function () { var r = TA.rng(77); for (var i = 0; i < 70; i++) stars.push({ x: r() * W, y: r() * (HY - 20), s: 0.4 + r() * 1.3, p: r() * 6 }); })();

  function drawSky(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, HY);
    gr.addColorStop(0, COL.bg); gr.addColorStop(0.7, '#101634'); gr.addColorStop(1, '#2a1d5c');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, HY + 1);
    var px = -S.cam.x * 4;
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      ctx.globalAlpha = 0.35 + 0.35 * mSin(S.clock * 1.3 + st.p);
      ctx.fillStyle = '#cfd6ff';
      ctx.fillRect(((st.x + px) % W + W) % W, st.y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    // distant hills
    ctx.fillStyle = '#151a3a';
    ctx.beginPath(); ctx.moveTo(0, HY);
    for (var x = 0; x <= W; x += 20) { var xx = x - px * 0.5; ctx.lineTo(x, HY - 14 - 12 * mSin(xx * 0.017) - 8 * mSin(xx * 0.043 + 1)); }
    ctx.lineTo(W, HY); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (var x2 = 0; x2 <= W; x2 += 20) { var x3 = x2 - px * 0.5, yy = HY - 14 - 12 * mSin(x3 * 0.017) - 8 * mSin(x3 * 0.043 + 1); if (x2) ctx.lineTo(x2, yy); else ctx.moveTo(x2, yy); }
    ctx.stroke();
    TA.glow(ctx, W / 2, HY, 220, 'rgba(139,92,246,0.5)', 0.35);
  }

  function drawGround(g, ctx) {
    var gr = ctx.createLinearGradient(0, HY, 0, H);
    gr.addColorStop(0, '#120f2c'); gr.addColorStop(1, COL.bg2);
    ctx.fillStyle = gr; ctx.fillRect(0, HY, W, H - HY);
    var zN = S.cam.z + 0.6, zF = 110, i, a, b;
    ctx.lineWidth = 1;
    // lines down the range
    for (var x = -14; x <= 14; x += 2) {
      a = project(x, 0, zN); b = project(x, 0, zF);
      if (!a || !b) continue;
      ctx.strokeStyle = mAbs(x) === 6 ? 'rgba(53,217,242,0.45)' : 'rgba(77,141,255,0.13)';
      ctx.lineWidth = mAbs(x) === 6 ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // distance lines every 5 m, labels every 10 m (nearest first)
    var lastLab = -99;
    for (var z = 100; z >= 0; z -= 5) {
      if (z < zN) continue;
      a = project(-14, 0, z); b = project(14, 0, z);
      if (!a || !b) continue;
      var tens = z % 10 === 0;
      ctx.strokeStyle = tens ? 'rgba(139,92,246,0.32)' : 'rgba(77,141,255,0.12)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (tens && z > 0 && z <= 70 && a.y - lastLab > 13 && a.y < H - 8) {
        lastLab = a.y;
        ctx.globalAlpha = 0.75; TA.text(ctx, z + ' m', 8, a.y - 6, C(a.s * 0.35, 9, 13), '#8f98d6', 'left', '700'); ctx.globalAlpha = 1;
      }
    }
    // the shooting line
    a = project(-6, 0, 0); b = project(6, 0, 0);
    if (a && b) { ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(139,92,246,0.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, HY); ctx.lineTo(W, HY); ctx.stroke();
  }

  function drawMotes(ctx, wind) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (var i = 0; i < S.motes.length; i++) {
      var m = S.motes[i];
      if (m.z < S.cam.z + 1) continue;
      var a = project(m.x, m.y, m.z);
      if (!a || a.x < -20 || a.x > W + 20 || a.y < -20 || a.y > H + 20) continue;
      var len = mMin(28, (0.04 + mAbs(wind) * 0.03 * m.s) * a.s), dir = wind >= 0 ? 1 : -1;
      ctx.globalAlpha = C(0.15 + a.s / 300, 0.15, 0.7) * C(1 - m.z / 100, 0.15, 1);
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = C(a.s * 0.025, 1, 3);
      ctx.beginPath(); ctx.moveTo(a.x - dir * len, a.y); ctx.lineTo(a.x, a.y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawFlag(ctx, s, wind) {
    var px = -2.6, pz = s.D + 9, top = 3.4;
    var a = project(px, 0, pz), b = project(px, top, pz);
    if (!a || !b) return;
    ctx.strokeStyle = '#9aa6e8'; ctx.lineWidth = C(a.s * 0.05, 1, 4);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    var str = C(mAbs(wind) / 7, 0, 1), dir = wind >= 0 ? 1 : -1;
    var droop = (1 - str) * 1.3 + 0.08, len = 0.95, n = 8, pts = [], pts2 = [];
    var ux = dir * mCos(droop), uy = -mSin(droop), nx = -mSin(droop) * dir * (dir > 0 ? 1 : 1), ny = -mCos(droop);
    if (dir < 0) nx = mSin(droop);
    for (var i = 0; i <= n; i++) {
      var u = i / n, wv = mSin(S.flagPh * 3 - u * 5) * 0.14 * u * (0.4 + str);
      var fx = px + ux * len * u, fy = top + uy * len * u + wv;
      var p1 = project(fx, fy, pz), p2 = project(fx + nx * 0.45, fy + ny * 0.45, pz);
      if (p1 && p2) { pts.push(p1); pts2.push(p2); }
    }
    if (pts.length < 2) return;
    ctx.save();
    ctx.fillStyle = 'rgba(244,114,182,0.55)'; ctx.strokeStyle = COL.pink; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    for (i = pts2.length - 1; i >= 0; i--) ctx.lineTo(pts2[i].x, pts2[i].y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawTarget(ctx, s, tx) {
    var c = project(tx, TY, s.D);
    if (!c) return null;
    var R = s.fr * c.s, alpha = S.fadeIn;
    ctx.save(); ctx.globalAlpha = alpha;
    // stand
    var lg1 = project(tx - 0.9, 0, s.D + 0.8), lg2 = project(tx + 0.9, 0, s.D + 0.8), tp = project(tx, TY + 0.6, s.D + 0.3);
    if (lg1 && lg2 && tp) {
      ctx.strokeStyle = 'rgba(139,92,246,0.85)'; ctx.lineWidth = C(c.s * 0.07, 1.5, 6);
      ctx.beginPath(); ctx.moveTo(lg1.x, lg1.y); ctx.lineTo(tp.x, tp.y); ctx.lineTo(lg2.x, lg2.y); ctx.stroke();
    }
    var wob = S.wobble * mSin(S.clock * 40) * 0.04 * R;
    var cx = c.x + wob, cy = c.y;
    TA.glow(ctx, cx, cy, R * 1.6, 'rgba(77,141,255,0.6)', 0.35 * alpha);
    ctx.fillStyle = '#0c0f22'; ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU); ctx.fill();
    for (var z = 0; z <= 4; z++) {
      var col = ZONE[z], ro = R * (1 - z * 0.2), ri = R * (1 - z * 0.2 - 0.1);
      ctx.fillStyle = ZFILL[z];
      ctx.beginPath(); ctx.arc(cx, cy, ro, 0, TAU); ctx.fill();
      if (z === 4) { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(cx, cy, ri, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = col; ctx.lineWidth = C(R * 0.02, 1, 3);
      ctx.beginPath(); ctx.arc(cx, cy, ro, 0, TAU); ctx.stroke();
      ctx.globalAlpha = alpha * 0.7; ctx.lineWidth = C(R * 0.01, 0.6, 1.5);
      ctx.beginPath(); ctx.arc(cx, cy, ri, 0, TAU); ctx.stroke();
      ctx.globalAlpha = alpha;
    }
    ctx.strokeStyle = '#fff6da'; ctx.lineWidth = C(R * 0.012, 0.6, 1.6);
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.05, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - R * 0.025, cy); ctx.lineTo(cx + R * 0.025, cy); ctx.moveTo(cx, cy - R * 0.025); ctx.lineTo(cx, cy + R * 0.025); ctx.stroke();
    // distance plate
    var pl = project(tx, 0.25, s.D + 0.6);
    if (pl && S.phase !== 'fly' && S.phase !== 'hit') {
      var fs = C(pl.s * 0.3, 10, 18);
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; TA.rrect(ctx, pl.x - fs * 1.7, pl.y - fs * 0.7, fs * 3.4, fs * 1.4, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      TA.text(ctx, s.D + ' m', pl.x, pl.y + 1, fs, COL.cyan, 'center', '800');
    }
    ctx.restore();
    return { x: cx, y: cy, R: R };
  }

  function drawOrbs(ctx, s) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < s.orbs.length; i++) {
      var o = s.orbs[i]; if (!o.alive) continue;
      var a = project(orbX(o, S.st), o.y, o.z); if (!a) continue;
      var r = o.r * a.s, col = o.gold ? COL.gold : COL.green;
      TA.glow(ctx, a.x, a.y, mMin(r * 2, r + 30), col, 0.45);
      ctx.strokeStyle = col; ctx.lineWidth = C(r * 0.15, 1.2, 4);
      ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = col; ctx.globalAlpha = 0.6 + 0.3 * mSin(S.clock * 6 + i);
      ctx.beginPath(); ctx.arc(a.x, a.y, r * 0.35, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawArrow3D(ctx, tip, dir, spin, alpha, big) {
    var tail = { x: tip.x - dir.x * 0.75, y: tip.y - dir.y * 0.75, z: tip.z - dir.z * 0.75 };
    var a = project(tip.x, tip.y, tip.z), b = project(tail.x, tail.y, tail.z);
    if (!a || !b) return;
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.lineCap = 'round';
    ctx.strokeStyle = '#e9feff'; ctx.lineWidth = C(b.s * 0.012, 1, 6);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // fletching
    var fr = (big ? 0.085 : 0.055) * b.s;
    if (big) TA.glow(ctx, b.x, b.y, fr * 2.2, COL.pink, 0.5);
    ctx.strokeStyle = COL.pink; ctx.lineWidth = C(b.s * 0.01, 1, 4);
    for (var k = 0; k < 3; k++) {
      var an = spin + k * TAU / 3;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + mCos(an) * fr, b.y + mSin(an) * fr); ctx.stroke();
    }
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(b.x, b.y, C(b.s * 0.012, 1.2, 5), 0, TAU); ctx.fill();
    ctx.restore();
  }

  function velAt(L, t) { return { x: L.vx + 0, y: L.vy - G * t, z: L.vz }; }
  function norm(v, a, t) { var vx = v.x + a * t, l = Math.hypot(vx, v.y, v.z); return { x: vx / l, y: v.y / l, z: v.z / l }; }

  function drawFlight(ctx) {
    var f = S.fly;
    if (!f) return;
    // trail
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (var i = 1; i < S.trail.length; i++) {
      if (S.trail[i - 1].z - S.cam.z < 2.5) continue;
      var a = project(S.trail[i - 1].x, S.trail[i - 1].y, S.trail[i - 1].z), b = project(S.trail[i].x, S.trail[i].y, S.trail[i].z);
      if (!a || !b) continue;
      ctx.globalAlpha = 0.6 * i / S.trail.length;
      ctx.strokeStyle = f.slow ? COL.gold : COL.cyan; ctx.lineWidth = C(b.s * 0.02, 1, 5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
    if (S.phase === 'fly' && !f.done) {
      var p = posAt(f.L, f.t, f.a), d = norm(velAt(f.L, f.t), f.a, f.t), pp = project(p.x, p.y, p.z);
      if (pp) TA.glow(ctx, pp.x, pp.y, C(pp.s * 0.12, 10, 40), f.slow ? COL.gold : COL.cyan, 0.45);
      drawArrow3D(ctx, p, d, f.t * 18, 1);
    }
  }

  function drawStuck(ctx) {
    var s = S.stuck; if (!s) return;
    var d = norm(velAt(s.L, s.t), s.a, s.t);
    var tip = s.ground ? { x: s.x + d.x * 0.3, y: -0.25, z: s.z + d.z * 0.3 } : { x: s.x + d.x * 0.15, y: s.y + d.y * 0.15, z: s.z + d.z * 0.15 };
    drawArrow3D(ctx, tip, d, 0.4, 1, true);
  }

  /* the bow, drawn over the scene at the bottom */
  function drawBow(ctx) {
    if (S.bowA <= 0.01) return;
    var A = S.aim, drawAmt = S.phase === 'aim' ? A.d : 0, yaw = S.phase === 'aim' ? A.yaw : 0;
    var sw = S.phase === 'aim' ? sway() : { d: 0, y: 0 };
    var bx = W / 2 - (yaw + sw.y) * 900 * 0.35, by = 590 + (1 - S.bowA) * 140;
    ctx.save(); ctx.globalAlpha = S.bowA;
    ctx.translate(bx, by); ctx.rotate(-(yaw + sw.y) * 3);
    var top = { x: -6, y: -150 }, bot = { x: -6, y: 150 };
    // limbs
    TA.glow(ctx, 0, 0, 120, 'rgba(53,217,242,0.5)', 0.18);
    ctx.lineCap = 'round';
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.bezierCurveTo(-46, -110, -30, -40, -14, -24); ctx.lineTo(-14, 24); ctx.bezierCurveTo(-30, 40, -46, 110, bot.x, bot.y); ctx.stroke();
    ctx.strokeStyle = '#d9fbff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.bezierCurveTo(-46, -110, -30, -40, -14, -24); ctx.lineTo(-14, 24); ctx.bezierCurveTo(-30, 40, -46, 110, bot.x, bot.y); ctx.stroke();
    // grip
    ctx.fillStyle = COL.violet; TA.rrect(ctx, -22, -24, 16, 48, 6); ctx.fill();
    // string to the nock
    var nx = 26 + drawAmt * 34, ny = 8 + drawAmt * 46;
    ctx.strokeStyle = 'rgba(230,235,255,0.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(nx, ny); ctx.lineTo(bot.x, bot.y); ctx.stroke();
    // arrow on the rest
    if (S.phase === 'ready' || S.phase === 'aim' || S.phase === 'back') {
      ctx.strokeStyle = '#e9feff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(-10, -60 - drawAmt * 10); ctx.stroke();
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(-10, -70 - drawAmt * 10); ctx.lineTo(-15, -58 - drawAmt * 10); ctx.lineTo(-5, -58 - drawAmt * 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - 6, ny - 16); ctx.moveTo(nx, ny); ctx.lineTo(nx + 7, ny - 14); ctx.stroke();
    }
    ctx.restore();
    // draw meter
    if (S.phase === 'aim') {
      var mx = W - 34, my0 = 460, mh = 150, fillH = mh * A.d;
      ctx.save(); ctx.globalAlpha = S.bowA;
      ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, mx - 9, my0, 18, mh, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      var col = A.d < MIN_DRAW ? '#7a84ad' : sw.k > 0.3 ? COL.pink : COL.cyan;
      ctx.fillStyle = col; TA.rrect(ctx, mx - 6, my0 + mh - fillH + 3, 12, mMax(0, fillH - 6), 6); ctx.fill();
      TA.text(ctx, Math.round(A.d * 100) + '%', mx, my0 - 12, 12, col, 'center', '800');
      ctx.restore();
    }
  }

  /* sight: where the arrow would land with no wind */
  function drawSight(ctx) {
    if (S.phase !== 'aim') return;
    var A = S.aim, s = S.shot, sw = sway();
    var d = C(A.d + sw.d, 0, 1), yaw = A.yaw + sw.y;
    if (d < MIN_DRAW) return;
    var I = impact(d, yaw, s.D, 0), p = project(I.x, I.y, I.z);
    if (!p) return;
    var shaky = sw.k > 0.3, col = shaky ? COL.pink : COL.white;
    var cx = C(p.x, 10, W - 10), cy = C(p.y, 60, H - 10);
    ctx.save(); ctx.lineCap = 'round';
    if (I.ground) {
      ctx.strokeStyle = 'rgba(244,114,182,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, 12, 4, 0, 0, TAU); ctx.stroke();
      TA.text(ctx, 'SHORT', cx, cy - 14, 11, COL.pink, 'center', '800');
    } else {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 16, cy); ctx.lineTo(cx - 5, cy); ctx.moveTo(cx + 5, cy); ctx.lineTo(cx + 16, cy); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy - 5); ctx.moveTo(cx, cy + 5); ctx.lineTo(cx, cy + 16); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, 1.6, 0, TAU); ctx.fill();
      if (p.y < 60) TA.text(ctx, 'HIGH', cx, 74, 11, COL.pink, 'center', '800');
      // wind guide for the first windy shots
      var a = windAt(s, S.st);
      if (S.guide > 0 && mAbs(a) > 0.2) {
        var Iw = impact(d, yaw, s.D, a), pw = project(Iw.x, Iw.y, Iw.z);
        if (pw && !Iw.ground) {
          ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(53,217,242,0.85)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(pw.x, pw.y, 7, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(pw.x, pw.y); ctx.stroke(); ctx.setLineDash([]);
          TA.text(ctx, 'wind takes it here', pw.x, pw.y + 18, 10, COL.cyan, 'center', '700');
        }
      }
    }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    var s = S.shot, wind = windAt(s, S.st);
    drawSky(g, ctx);
    drawGround(g, ctx);
    drawFlag(ctx, s, wind);
    var tx = targetX(s, S.st);
    if (S.fly && (S.phase === 'fly' || S.phase === 'hit')) tx = targetX(s, S.fly.st0 + mMin(S.fly.t, S.fly.T));
    if (S.phase !== 'endcard') {
      // far things first: target behind orbs, arrow on top
      drawTarget(ctx, s, tx);
      if (S.stuck && !S.stuck.ground) drawStuck(ctx);
      drawOrbsAt(ctx, s);
      if (S.stuck && S.stuck.ground) drawStuck(ctx);
      drawMotes(ctx, wind);
      drawFlight(ctx);
      drawSight(ctx);
      drawBow(ctx);
    } else {
      drawMotes(ctx, wind);
    }
  }
  function drawOrbsAt(ctx, s) {
    var st = S.phase === 'fly' || S.phase === 'hit' ? S.fly.st0 + mMin(S.fly.t, S.fly.T) : S.st;
    var keep = S.st; S.st = st; drawOrbs(ctx, s); S.st = keep;
  }

  /* ---------- HUD ---------- */
  function drawFaceInset(ctx, cx, cy, R) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, TAU); ctx.fill();
    for (var z = 4; z >= 0; z--) {
      ctx.strokeStyle = ZONE[z]; ctx.globalAlpha = 0.75; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R * (1 - z * 0.2), 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 0.9; ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(cx, cy, R * 0.1, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    var hits = S.endHits;
    for (var i = 0; i < hits.length; i++) {
      var h = hits[i], last = i === hits.length - 1;
      if (h.ground) continue;
      var hx = cx + C(h.dx / h.fr, -1.25, 1.25) * R, hy = cy - C(h.dy / h.fr, -1.25, 1.25) * R;
      if (last && h.aim && !h.aim.ground && S.phase !== 'endcard') {
        var ax = cx + C(h.aim.x / h.fr, -1.25, 1.25) * R, ay = cy - C(h.aim.y / h.fr, -1.25, 1.25) * R;
        ctx.strokeStyle = 'rgba(230,235,255,0.8)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(ax, ay, 3, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = last ? '#ffffff' : ringColor(h.ring);
      ctx.beginPath(); ctx.arc(hx, hy, last ? 3 : 2.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawProfile(ctx) {
    // side view strip: the arc and the distance
    var x0 = 14, x1 = W - 92, y0 = 50, yb = 84, s = S.shot, zs = (x1 - x0 - 10) / 75, ys = 7;
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, x0 - 4, y0 - 6, x1 - x0 + 8, yb - y0 + 12, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, yb); ctx.lineTo(x1, yb); ctx.stroke();
    for (var z = 10; z <= 70; z += 10) { var zx = x0 + 6 + z * zs; ctx.fillStyle = 'rgba(143,152,214,0.5)'; ctx.fillRect(zx, yb - 2, 1, 4); }
    var tX = x0 + 6 + s.D * zs;
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tX, yb); ctx.lineTo(tX, yb - (TY + FACE * 0.6) * ys); ctx.stroke();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(tX, yb - TY * ys, 2.5, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.cyan; ctx.fillRect(x0 + 4, yb - Y0 * ys - 2, 3, 4);
    var path = null;
    if (S.phase === 'aim' && S.aim.d >= MIN_DRAW) path = { L: launch(S.aim.d, S.aim.yaw), T: impact(S.aim.d, S.aim.yaw, s.D, 0).t, dash: true };
    else if (S.fly && (S.phase === 'fly' || S.phase === 'hit')) path = { L: S.fly.L, T: mMin(S.fly.t, S.fly.T), dash: false };
    if (path) {
      ctx.strokeStyle = path.dash ? 'rgba(230,235,255,0.7)' : COL.cyan; ctx.lineWidth = 1.5;
      if (path.dash) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      for (var i = 0; i <= 24; i++) {
        var t = path.T * i / 24, y = Y0 + path.L.vy * t - 0.5 * G * t * t, zz = path.L.vz * t;
        var px = x0 + 6 + zz * zs, py = yb - C(y, -0.5, 4.5) * ys;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke(); ctx.setLineDash([]);
    }
    TA.text(ctx, s.D + ' m', C(tX + 4, x0 + 30, x1 - 18), y0 + 2, 10, COL.gold, 'left', '800');
    ctx.restore();
  }

  function drawWind(ctx, wind) {
    var cx = W - 46, cy = 68;
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, cx - 38, 44, 76, 46, 8); ctx.fill();
    TA.text(ctx, 'WIND', cx, 52, 9, '#8f98d6', 'center', '800');
    var kmh = Math.round(mAbs(wind) * KMH), dir = wind >= 0 ? 1 : -1;
    var col = kmh === 0 ? '#7a84ad' : kmh < 8 ? COL.cyan : kmh < 16 ? COL.gold : COL.pink;
    if (kmh > 0) {
      var len = 10 + C(kmh / 27, 0, 1) * 20;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - dir * len, cy); ctx.lineTo(cx + dir * len, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + dir * (len + 6), cy); ctx.lineTo(cx + dir * (len - 3), cy - 6); ctx.lineTo(cx + dir * (len - 3), cy + 6); ctx.closePath(); ctx.fill();
    } else TA.text(ctx, 'calm', cx, cy, 12, col, 'center', '700');
    TA.text(ctx, kmh + ' km/h', cx, 82, 11, col, 'center', '800');
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var s = S.shot, wind = windAt(s, S.st);
    // top row: end, arrows, end score vs target
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, 0, W, 38);
    TA.text(ctx, 'END ' + S.end + (S.daily ? '/3' : ''), 12, 13, 12, COL.cyan, 'left', '900');
    for (var i = 0; i < 10; i++) {
      var h = S.endHits[i], px = 14 + i * 9, py = 28;
      ctx.fillStyle = h ? (h.ring ? ringColor(h.ring) : '#3b4270') : (i === S.shotI && S.phase !== 'endcard' ? '#ffffff' : 'rgba(230,235,255,0.2)');
      ctx.beginPath(); ctx.arc(px, py, h && h.ring === 10 ? 3.4 : 2.6, 0, TAU); ctx.fill();
    }
    var bx = 118, bw = 164;
    if (!S.daily) {
      ctx.fillStyle = 'rgba(230,235,255,0.12)'; TA.rrect(ctx, bx, 22, bw, 7, 3.5); ctx.fill();
      var fr = C(S.endPts / S.need, 0, 1);
      ctx.fillStyle = fr >= 1 ? COL.green : COL.gold; TA.rrect(ctx, bx, 22, mMax(7, bw * fr), 7, 3.5); ctx.fill();
      TA.text(ctx, S.endPts + ' / ' + S.need, bx + bw / 2, 11, 12, fr >= 1 ? COL.green : '#ffffff', 'center', '800');
    } else {
      TA.text(ctx, 'End points ' + S.endPts, bx + bw / 2, 18, 13, '#ffffff', 'center', '800');
    }
    if (S.streak > 0) TA.text(ctx, '◎ x' + S.streak, W - 12, 19, 13, COL.gold, 'right', '900');
    else TA.text(ctx, 'Arrow ' + mMin(10, S.shotI + 1) + '/10', W - 12, 19, 11, '#9aa3c7', 'right', '700');
    ctx.restore();

    if (S.phase !== 'endcard') {
      drawProfile(ctx);
      drawWind(ctx, wind);
      drawFaceInset(ctx, W - 40, 130, 26);
    }

    // banner
    if (S.bannerT > 0 && S.phase !== 'endcard') {
      var a = C(S.bannerT / 0.35, 0, 1), sc = 1 + mMax(0, S.bannerT - 1.0) * 0.6;
      ctx.globalAlpha = a;
      ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.font = '900 ' + Math.round(30 * sc) + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(S.banner, W / 2, 158); ctx.restore();
      TA.text(ctx, S.banner, W / 2, 158, Math.round(30 * sc), S.bannerC, 'center', '900');
      if (S.banner.indexOf('END') === 0 && S.note) TA.text(ctx, S.note, W / 2, 186, 13, '#ffffff', 'center', '800');
      ctx.globalAlpha = 1;
    }
    // first-run hints
    if (S.tutorial && S.end === 1 && S.shotI === 0 && !g.coachUp) { /* the kit's coach tip sits here on a first run */
      var msg = S.phase === 'aim' ? (S.aim.d < MIN_DRAW ? 'Pull further down to draw' : 'Put the sight on the gold, then let go') : 'Press and pull down to draw. Slide sideways to aim.';
      ctx.save(); ctx.globalAlpha = 0.75 + 0.25 * mSin(S.clock * 4);
      TA.text(ctx, msg, W / 2, 412, 13, '#ffffff', 'center', '800'); ctx.restore();
    } else if (S.end === 1 && S.shotI === 3 && S.phase === 'ready' && mAbs(wind) > 0.2) {
      TA.text(ctx, 'Wind! Aim into it. The flag and the motes show how hard it blows.', W / 2, 412, 11, COL.cyan, 'center', '700');
    }
    if (S.phase === 'aim' && sway().k > 0.3) TA.text(ctx, 'Arm shaking: shoot!', W / 2, 440, 12, COL.pink, 'center', '800');

    if (S.phase === 'endcard') drawEndcard(ctx);
  }

  function drawEndcard(ctx) {
    var ec = S.endcard, k = TA.ease(S.phaseT * 2.5);
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,' + (0.7 * k) + ')'; ctx.fillRect(0, 38, W, H - 38);
    ctx.translate(W / 2, 300); ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k); ctx.globalAlpha = k;
    ctx.fillStyle = '#111522'; TA.rrect(ctx, -160, -150, 320, 300, 18); ctx.fill();
    ctx.strokeStyle = ec.pass ? COL.cyan : COL.pink; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, 'END ' + S.end + (S.daily ? ' OF 3' : ''), 0, -122, 14, '#9aa3c7', 'center', '800');
    TA.text(ctx, String(ec.pts), 0, -78, 52, ec.pass ? '#ffffff' : COL.pink, 'center', '900');
    TA.text(ctx, S.daily ? 'points this end' : 'needed ' + ec.need, 0, -40, 13, '#9aa3c7', 'center', '700');
    drawFaceInset(ctx, 0, 30, 52);
    var line = ec.last ? 'Run complete' : !ec.pass ? 'Target score missed' : 'Next: ' + endNote(levelOf(S.end + 1)).toLowerCase();
    TA.text(ctx, line, 0, 110, 14, ec.pass ? COL.cyan : COL.pink, 'center', '800');
    if (ec.pass && !ec.last && S.phaseT > 0.7) TA.text(ctx, 'Tap or press Space to go on', 0, 132, 11, '#9aa3c7', 'center', '700');
    ctx.restore();
  }

  /* ---------- run ---------- */
  if (/[?&]debug\b/.test(location.search)) window.__arrowWind = {
    S: function () { return S; }, solve: solve, impact: impact, windAt: windAt, targetX: targetX, orbX: orbX, genEnd: genEnd, need: need,
    K: { DRAWPX: DRAWPX, YAWK: YAWK, YAWMAX: YAWMAX, FACE: FACE, TY: TY, MIN_DRAW: MIN_DRAW }, ringOf: ringOf, skipTo: function (g, n) { S.end = n; startEnd(g); }
  };

  TA.run({
    slug: 'arrow-wind', width: W, height: H, maxScale: 1.25,
    coach: 'Phone or mouse: press, pull down and sideways, let go. Keys: arrows or WASD aim, Space shoots.',
    coachAt: 0.644,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Score enough in every end of ten arrows to shoot the next. The wind keeps getting stronger.' },
      { id: 'daily', label: "Today's run", hint: 'Three ends, the same targets and wind for everyone today. No knock-out: shoot all thirty arrows.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.clock += dt; S.flagPh += dt * (2 + mAbs(windAt(S.shot, S.st)) * 0.9);
      updateMotes(dt, windAt(S.shot, S.st));
      if (S.wobble > 0) S.wobble = mMax(0, S.wobble - dt * 2.2);
      if (S.fadeIn < 1) S.fadeIn = mMin(1, S.fadeIn + dt * 3);
    },
    onMode: function (g) { newRun(g); },
    down: function (g, p) {
      if (S.phase === 'endcard') { continueEnd(g); return; }
      beginAim('ptr', p.x, p.y);
    },
    move: function (g, p) { pullTo(p.x, p.y); },
    up: function (g, p) {
      if (S.phase === 'aim' && S.aim.src === 'ptr') { pullTo(p.x, p.y); release(g); }
    },
    key: function (g, k) {
      if (S.phase === 'endcard') { if (k === 'Space' || k === 'Enter') continueEnd(g); return; }
      var aimKey = /^(Arrow(Up|Down|Left|Right)|Key[WASD])$/.test(k);
      if (k === 'Space' || k === 'Enter' || k === 'KeyF') {
        if (S.phase === 'ready') beginAim('key', 0, 0);
        else if (S.phase === 'aim' && S.aim.src === 'key') release(g);
        return;
      }
      if (aimKey && S.phase === 'ready') beginAim('key', 0, 0);
    }
  });
})();
