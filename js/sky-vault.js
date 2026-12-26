/* Sky Vault - a neon pole vault seen from the side. Tap in a steady rhythm
   to build run-up speed (the meter rewards even timing, not mashing), press
   on the take-off mark to plant the pole, keep holding while it bends, and
   let go as the ring closes at the top to push off over the bar. Clear a
   height and the bar goes up; three misses at one height ends the run.
   Every bar is calibrated before it is shown: the pole is rated so that a
   vault with only "good" timing (within the tolerances in tol(), against the
   worst wind allowed at that height) still clears it. tests/proof in
   testenv check this with the same functions. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F7FF', dim: '#8C95B8', red: '#FF5C7A'
  };
  var CROWD_COLS = [COL.violet, COL.blue, COL.cyan, COL.pink, COL.green, COL.gold];

  /* ---------- physics + rules (pure; shared with tests) ---------- */
  var K = {
    G: 9.81, HC0: 1.0, BODY: 0.15, VTOP: 9.4, WK: 0.2, RUNWAY: 30, DSTAR: 3.0,
    ZONE_FAR: 4.4, ZONE_NEAR: 1.6, TSW: 0.8, KICK: 2.2, GAIN: 0.26, MASH: 0.15,
    XB: 0.45, HH: 2.0, STALL: 3.8, DAILY_N: 16
  };
  /* one stride tap; R is the run-up state, now is real seconds */
  function stride(R, now) {
    var res = { q: 1, kind: 'start' };
    if (R.lastTap == null) {
      R.v = Math.max(R.v, K.KICK); R.lastTap = now; R.taps = 1; R.q = 1; R.streak = 0;
      return res;
    }
    var d = now - R.lastTap;
    R.lastTap = now; R.taps++;
    if (R.skip) { R.skip = false; res.kind = 'steady'; return res; }
    if (d < K.MASH) {
      R.v = Math.max(1.5, R.v - 0.7); R.q = 0; R.streak = 0;
      res.q = 0; res.kind = 'mash'; return res;
    }
    var dev = R.ema ? Math.abs(d - R.ema) / R.ema : 0;
    var qs = 1 - C((dev - 0.05) / 0.25, 0, 1);
    var qc = d < 0.2 ? 1 - (0.2 - d) / 0.05 * 0.5 : d > 0.55 ? Math.max(0, 1 - (d - 0.55) / 0.4) : 1;
    var q = qs * qc, top = R.vtop * (0.55 + 0.45 * q);
    if (top > R.v) R.v += (top - R.v) * K.GAIN; else R.v += (top - R.v) * 0.35;
    R.ema = R.ema ? R.ema * 0.65 + d * 0.35 : d;
    R.q = q;
    if (q > 0.85) R.streak++; else R.streak = 0;
    res.q = q;
    res.kind = q > 0.85 ? 'steady' : d < 0.2 ? 'rushed' : d > 0.55 ? 'slow' : 'uneven';
    return res;
  }
  /* run-up motion for dt game seconds; gap = game seconds since last tap */
  function runStep(R, dt) {
    R.gap += dt;
    if (R.lastTap != null) {
      if (R.gap > 0.6) R.v = Math.max(0, R.v - 1.6 * dt);
      else R.v -= 0.02 * R.v * dt;
    }
    R.x += R.v * dt;
  }
  function newRunup(vtop) { return { x: -K.RUNWAY, v: 0, vtop: vtop, lastTap: null, ema: 0, q: 1, taps: 0, streak: 0, gap: 0, skip: false }; }
  function vtopFor(w) { return K.VTOP + K.WK * w; }
  /* speed at the ideal mark after perfectly even taps (0.28 s) - the best a run-up can give */
  var vpCache = {};
  function vPerfect(w) {
    var key = Math.round(w * 100);
    if (vpCache[key] != null) return vpCache[key];
    var R = newRunup(vtopFor(w)), t = 0, next = 0, h = 1 / 240;
    while (R.x < -K.DSTAR) {
      if (t >= next - 1e-9 && -R.x > K.ZONE_FAR + 0.3) { stride(R, t); R.gap = 0; next = t + 0.28; }
      runStep(R, h); t += h;
    }
    return (vpCache[key] = R.v);
  }
  /* the vault: speed v at plant, take-off distance D, hold fraction, release error dt (s) */
  function outcome(o) {
    var err = o.D - K.DSTAR, pe = C(1 - 0.40 * err * err, 0.5, 1);
    var ve = o.v * pe;
    var hb = K.HC0 + o.pw * ve * ve / (2 * K.G);
    var holdE = 0.84 + 0.16 * C(o.hold, 0, 1);
    var a = Math.abs(o.dt);
    var rel = 0.30 * Math.exp(-(o.dt / 0.055) * (o.dt / 0.055)) - 0.70 * Math.min(1, a / 0.30);
    var peak = hb * holdE + rel;
    return { peak: peak, ve: ve, pe: pe, hb: hb, holdE: holdE, rel: rel, stall: ve < K.STALL, clear: ve >= K.STALL && peak - K.BODY >= o.bar };
  }
  /* "good timing" at bar index L: what the calibration guarantees still clears */
  function tol(L) {
    var k = Math.exp(-L / 6);
    return { sp: 0.97 - 0.10 * k, pl: 0.20 + 0.60 * k, rl: 0.040 + 0.10 * k, hd: 1 - 0.4 * k, mg: 0.02 + 0.30 * Math.exp(-L / 4) };
  }
  /* winds are shown to 0.1 m/s; round toward zero so they never pass windMax */
  function wind10(w) { var r = Math.floor(Math.abs(w) * 10 + 1e-9) / 10; return w < 0 ? -r : r; }
  function windMax(L) { return Math.min(2.0, 0.3 + 0.12 * L); }
  /* pole rating so the worst "good" vault (worst headwind) clears bar by tol.mg */
  function calibrate(L, bar) {
    var T = tol(L), vr = vPerfect(-windMax(L)) * T.sp;
    var r = outcome({ v: vr, D: K.DSTAR + T.pl, hold: T.hd, dt: T.rl, pw: 1, bar: bar });
    var ef = r.ve * r.ve / (2 * K.G);
    var need = bar + K.BODY + T.mg;
    var pw = ((need - r.rel) / r.holdE - K.HC0) / ef;
    return Math.max(0.5, pw);
  }
  function r5(x) { return Math.round(x * 20) / 20; }
  function endlessBar(L) {
    var h = 2.5;
    for (var i = 0; i < L; i++) h = r5(h + Math.max(0.10, r5(0.40 - 0.03 * i)));
    return Math.round(h * 100) / 100;
  }
  function dailyLadder(rng) {
    var out = [], h = r5(2.4 + rng() * 0.3);
    for (var i = 0; i < K.DAILY_N; i++) {
      var w = wind10((rng() * 2 - 1) * windMax(i));
      out.push({ bar: Math.round(h * 100) / 100, wind: w });
      h = r5(h + C(0.38 - 0.02 * i + (rng() - 0.5) * 0.12, 0.10, 0.45));
    }
    return out;
  }
  function poleLen(bar) { return Math.max(3.6, bar - 0.7); }
  var PHYS = { K: K, stride: stride, runStep: runStep, newRunup: newRunup, vtopFor: vtopFor, vPerfect: vPerfect, outcome: outcome, tol: tol, windMax: windMax, calibrate: calibrate, endlessBar: endlessBar, dailyLadder: dailyLadder, poleLen: poleLen };

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    S = {
      L: 0, misses: 0, attempt: 0, cleared: 0, firstTry: 0, bestBar: 0, topSpeed: 0, marks: [],
      ladder: g.mode === 'daily' ? dailyLadder(g.rng) : null,
      phase: 'ready', phaseT: 0, cam: { x: -K.RUNWAY + 2, s: 58 }, crowd: [], stars: [], confetti: [],
      excite: 0, clapT: 0, msg: '', msgSub: '', msgCol: COL.white, msgT: 0, fb: '', fbCol: COL.white, fbT: 0,
      barFall: null, runner: null, sw: null, fly: null, res: null, frameNow: 0, hintSeen: false, ringPulse: 0,
      endT: 0, dead: false
    };
    var r = TA.rng(77);
    for (var i = 0; i < 170; i++) {
      var row = Math.floor(i / 34);
      S.crowd.push({ x: (i % 34) * 13 + (row % 2) * 6, row: row, ph: r() * TAU, col: CROWD_COLS[Math.floor(r() * 6)], jump: 0 });
    }
    for (var j = 0; j < 60; j++) S.stars.push({ x: r() * 900, y: r() * 260, s: 0.6 + r() * 1.4, tw: r() * TAU });
    setBar(g);
  }
  function setBar(g) {
    var L = S.L;
    if (S.ladder) { S.bar = S.ladder[L].bar; S.windFixed = S.ladder[L].wind; }
    else { S.bar = endlessBar(L); S.windFixed = null; }
    S.pw = calibrate(L, S.bar);
    S.P = poleLen(S.bar);
    S.misses = 0; S.attempt = 0; S.marks = [];
    S.cam.sTarget = Math.min(58, 450 / (S.bar + 1.1));
    g.stat('bar', S.bar.toFixed(2) + ' m');
    paintTries(g);
    newAttempt(g);
  }
  function paintTries(g) {
    var s = '';
    for (var i = 0; i < 3; i++) s += S.marks[i] === 'x' ? '✕' : S.marks[i] === 'o' ? '✓' : '·';
    g.stat('tries', s.split('').join(' '));
  }
  function newAttempt(g) {
    S.attempt++;
    S.wind = S.windFixed != null ? S.windFixed : wind10((g.rng() * 2 - 1) * windMax(S.L));
    S.runner = newRunup(vtopFor(S.wind));
    S.phase = 'ready'; S.phaseT = 0; S.sw = null; S.fly = null; S.res = null; S.barFall = null;
    S.legPh = 0; S.footT = 0; S.knocked = false; S.pole = null; S.form = ''; S.formT = 0; S.plantInfo = null;
    S.cam.x = S.runner.x + 1.8;
    g.timeScale = 1;
  }

  /* ---------- sounds ---------- */
  function footSound(q) {
    TA.tone({ noise: true, f: 700 + 900 * q, f2: 160, d: 0.05, v: 0.12 });
    TA.tone({ f: 120, f2: 55, d: 0.07, type: 'sine', v: 0.16 + 0.1 * q });
  }
  function clap(v) { TA.tone({ noise: true, f: 2400, f2: 900, d: 0.04, v: v, hp: true, q: 0.8 }); }
  function cheer(big) {
    TA.tone({ noise: true, f: 700, f2: 1500, d: big ? 1.6 : 1.1, v: big ? 0.2 : 0.14, q: 0.6 });
    TA.tone({ noise: true, f: 1800, f2: 1100, d: big ? 1.3 : 0.9, v: 0.08, q: 0.9, at: 0.1 });
    for (var i = 0; i < 10; i++) TA.tone({ noise: true, f: 2600, f2: 1200, d: 0.035, v: 0.07, hp: true, at: 0.2 + i * 0.09 + Math.random() * 0.04 });
  }
  function groan() { TA.tone({ noise: true, f: 900, f2: 300, d: 0.9, v: 0.12, q: 0.7 }); TA.tone({ f: 300, f2: 170, d: 0.7, type: 'sine', v: 0.08 }); }
  function clang() { TA.tone({ f: 880, d: 0.4, type: 'square', v: 0.07 }); TA.tone({ f: 1318, d: 0.3, type: 'triangle', v: 0.08, at: 0.02 }); TA.tone({ f: 660, d: 0.25, type: 'square', v: 0.05, at: 0.18 }); }
  function thunk() { TA.tone({ f: 140, f2: 50, d: 0.16, type: 'sine', v: 0.32 }); TA.tone({ noise: true, f: 1200, f2: 200, d: 0.1, v: 0.18 }); }
  function creak(v) { TA.tone({ f: 180 + v * 10, f2: 90, d: 0.5, type: 'triangle', v: 0.08 }); }

  /* ---------- input ---------- */
  function nowS() { return performance.now() / 1000; }
  function extraGame(g) { return C((performance.now() - S.frameNow) / 1000, 0, 0.05) * g.timeScale; }
  function press(g) {
    S.holding = true;
    var ph = S.phase;
    if (ph === 'ready') {
      if (S.phaseT < 0.25) return;
      S.phase = 'run'; S.phaseT = 0;
      doStride(g);
      return;
    }
    if (ph === 'run') {
      var D = -(S.runner.x + S.runner.v * extraGame(g));
      if (D <= K.ZONE_FAR) plant(g, D); else doStride(g);
      return;
    }
    if (ph === 'swing') { S.sw.pressAt = S.sw.t; return; }
    if (ph === 'result' && S.phaseT > 0.7 && !S.dead) next(g);
  }
  function release(g) {
    S.holding = false;
    if (S.phase === 'swing' && S.sw.t >= K.TSW * 0.45 && !S.sw.stall) letGo(g, S.sw.t + extraGame(g));
  }
  function doStride(g) {
    var R = S.runner, res = stride(R, nowS());
    R.gap = 0;
    var sp = scr(R.x, 0);
    S.footT = 1; S.legFlip = !S.legFlip;
    if (res.kind === 'mash') {
      S.form = 'TOO FAST'; S.formCol = COL.red; S.formT = 0.7;
      g.sfx('miss'); g.buzz(12);
      g.fx.spray(sp.x, sp.y - 2, '#6b6f99', 6, Math.PI * 1.15, 0.9, 90, 120);
      return;
    }
    footSound(res.q);
    if (res.kind === 'steady' || res.kind === 'start') {
      S.form = R.streak >= 6 ? 'STEADY x' + R.streak : 'STEADY'; S.formCol = R.streak >= 6 ? COL.gold : COL.green;
      if (R.streak >= 4) { S.clapT = 0.12; clap(0.05 + Math.min(0.06, R.streak * 0.006)); for (var i = 0; i < S.crowd.length; i += 3) S.crowd[i].jump = 0.25; }
      g.fx.spray(sp.x, sp.y - 2, R.streak >= 6 ? COL.gold : COL.cyan, 5 + Math.min(8, R.streak), Math.PI * 1.12, 0.6, 90 + R.v * 14, 120);
    } else {
      S.form = res.kind === 'rushed' ? 'RUSHED' : res.kind === 'slow' ? 'TOO SLOW' : 'UNEVEN'; S.formCol = COL.pink;
      g.fx.spray(sp.x, sp.y - 2, '#8f7bd6', 4, Math.PI * 1.12, 0.8, 80, 120);
    }
    S.formT = 0.7;
    if (R.v > S.topSpeed) S.topSpeed = R.v;
  }
  function plant(g, D) {
    var R = S.runner;
    var r = outcome({ v: R.v, D: D, hold: 1, dt: 0, pw: S.pw, bar: S.bar });
    var err = D - K.DSTAR;
    S.phase = 'swing'; S.phaseT = 0;
    var c0 = Math.min(Math.hypot(D, K.HH), S.P);
    S.sw = { t: 0, D: D, v: R.v, err: err, pe: r.pe, ve: r.ve, held: 0, stall: r.stall, phi0: -Math.atan2(D, K.HH), c0: c0, rel: null, pressAt: 0 };
    var good = Math.abs(err) <= 0.25;
    S.plantInfo = good ? 'PERFECT PLANT' : Math.abs(err) <= 0.6 ? (err > 0 ? 'A BIT EARLY' : 'A BIT LATE') : (err > 0 ? 'EARLY PLANT' : 'LATE PLANT');
    fb(S.plantInfo, good ? COL.gold : Math.abs(err) <= 0.6 ? COL.green : COL.pink);
    thunk(); creak(r.ve); g.buzz(20);
    var bx = scr(0, 0);
    g.fx.spray(bx.x, bx.y, COL.gold, 18, -Math.PI / 2, 1.6, 220, 260);
    g.fx.shake(good ? 5 : 3, 0.18);
    if (good) g.fx.hitstop(0.05);
    S.hintSeen = true;
  }
  /* swing kinematics: chord and angle at swing time t */
  function swingTop(sw) {
    // peak for a perfect release with the hold so far, to place the top of the pole
    var r = outcome({ v: sw.v, D: sw.D, hold: 1, dt: 0, pw: S.pw, bar: S.bar });
    return r.peak;
  }
  function letGo(g, t) {
    var sw = S.sw;
    if (sw.rel != null) return;
    sw.rel = t;
    var hold = C(sw.held / (K.TSW * 0.5), 0, 1);
    var dt = t - K.TSW;
    var r = outcome({ v: sw.v, D: sw.D, hold: hold, dt: dt, pw: S.pw, bar: S.bar });
    var hp = handPos(sw, t);
    var peak = Math.min(r.peak, Math.max(S.bar + K.BODY + 0.95, hp.y + 0.5)); // big margins fly a little lower on screen
    var vy = Math.sqrt(2 * K.G * Math.max(0.03, peak - hp.y));
    var tUp = vy / K.G;
    var vx = C((K.XB + 0.15 - hp.x) / tUp, 0.4, 3.0);
    var rot0 = bodyAng(sw, t);
    S.fly = { x: hp.x, y: hp.y, vx: vx, vy: vy, t: 0, rot: rot0, rot0: rot0, tc: Math.max(0.2, tUp + 0.08), crossed: false, peak: hp.y, landed: false, poleAng: phiAt(sw, t), poleW: -0.4 };
    S.res = r; S.res.dt = dt; S.res.hold = hold;
    S.phase = 'fly'; S.phaseT = 0;
    var a = Math.abs(dt);
    var info = a <= 0.04 ? 'PERFECT PUSH' : a <= 0.09 ? (dt < 0 ? 'PUSH: EARLY' : 'PUSH: LATE') : (dt < 0 ? 'LET GO TOO EARLY' : 'LET GO TOO LATE');
    fb(info, a <= 0.04 ? COL.gold : a <= 0.09 ? COL.green : COL.pink);
    g.sfx('whoosh');
    if (a <= 0.04) { g.sfx('spring'); g.fx.ring(scr(hp.x, hp.y).x, scr(hp.x, hp.y).y, COL.gold, 50, 0.4); }
  }
  function fb(s, c) { S.fb = s; S.fbCol = c; S.fbT = 1.3; }

  function phiTop(sw) {
    var pk = swingTop(sw);
    if (sw.stall) return sw.phi0 + 0.45;
    return pk > S.P ? 0.06 : -Math.acos(C(pk / S.P, 0.55, 1)) * 0.9;
  }
  function ease(s) { s = C(s, 0, 1); return s * s * (3 - 2 * s); }
  function phiAt(sw, t) {
    if (sw.top == null) sw.top = phiTop(sw);
    var s = t / K.TSW;
    if (sw.stall) {
      // rises part way, then falls back
      return s < 0.8 ? sw.phi0 + (sw.top - sw.phi0) * ease(s / 0.8) : sw.top - (s - 0.8) * 1.6 * (s - 0.8);
    }
    if (s <= 1) return sw.phi0 + (sw.top - sw.phi0) * (0.15 * s + 0.85 * ease(s));
    return sw.top + (t - K.TSW) * 0.9;
  }
  function chordAt(sw, t) {
    var s = t / K.TSW, P = S.P;
    var B = C(0.06 + 0.0025 * sw.ve * sw.ve, 0.05, 0.30) * P;
    var w = Math.PI / K.TSW, z = 0.5;
    var c = P - B * Math.exp(-z * t) * Math.sin(w * t);
    if (s < 0.1) c = TA.lerp(sw.c0, c, s / 0.1);
    return Math.min(P, c);
  }
  function bendAt(sw, t) {
    var P = S.P, c = chordAt(sw, t);
    var b = Math.sqrt(Math.max(0, 3 * c * (P - c) / 8));
    if (t > K.TSW) b -= 0.08 * P * Math.exp(-3 * (t - K.TSW)) * Math.sin(Math.PI * 2 * (t - K.TSW) / 0.35); // recoil wobble
    return b;
  }
  function handPos(sw, t) { var c = chordAt(sw, t), p = phiAt(sw, t); return { x: c * Math.sin(p), y: c * Math.cos(p) }; }
  function bodyAng(sw, t) {
    // 0 = hanging straight down from the hands, PI = upside down (feet up)
    var hold = C(sw.held / (K.TSW * 0.5), 0, 1), s = C(t / K.TSW, 0, 1.4);
    var reach = 1.3 + 1.85 * hold;
    return -0.35 + (reach + 0.35) * ease(s * 1.05);
  }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    S.frameNow = performance.now();
    S.phaseT += raw;
    if (S.fbT > 0) S.fbT -= raw;
    if (S.formT > 0) S.formT -= raw;
    if (S.msgT > 0) S.msgT -= raw;
    S.footT = Math.max(0, S.footT - raw * 5);
    S.excite = Math.max(0, S.excite - raw * 0.25);
    S.ringPulse += raw;
    for (var i = 0; i < S.crowd.length; i++) { var c = S.crowd[i]; c.ph += raw * (1.5 + 5 * S.excite); if (c.jump > 0) c.jump -= raw; }
    updateConfetti(raw);
    var ph = S.phase, R = S.runner;
    if (ph === 'ready') {
      g.timeScale = 1;
    } else if (ph === 'run') {
      runStep(R, dt);
      S.legPh += dt * R.v / 1.9;
      var D = -R.x;
      g.timeScale = D < 6.5 ? TA.lerp(g.timeScale, 0.5, 1 - Math.exp(-raw * 10)) : 1;
      if (R.v > S.topSpeed) S.topSpeed = R.v;
      if (D <= K.ZONE_NEAR) failAttempt(g, 'runthrough');
      else if (R.lastTap != null && R.v < 0.3 && S.phaseT > 1.5) failAttempt(g, 'stopped');
    } else if (ph === 'swing') {
      var sw = S.sw;
      g.timeScale = TA.lerp(g.timeScale, 0.45, 1 - Math.exp(-raw * 12));
      if (S.holding && sw.t < K.TSW * 0.5) sw.held += Math.min(dt, K.TSW * 0.5 - sw.t);
      sw.t += dt;
      if (sw.stall && sw.t > K.TSW * 1.25) {
        var hp = handPos(sw, sw.t);
        S.fly = { x: hp.x, y: hp.y, vx: -1.2, vy: 0, t: 0, rot: bodyAng(sw, sw.t), crossed: false, peak: hp.y, landed: false, poleAng: phiAt(sw, sw.t), poleW: -1.2, stall: true };
        S.res = { stall: true, clear: false, peak: hp.y, ve: sw.ve, pe: sw.pe, holdE: 1, rel: 0, dt: 0, hold: 1 };
        S.phase = 'fly'; S.phaseT = 0;
      } else if (!sw.stall && sw.t > K.TSW + 0.30) letGo(g, sw.t);
    } else if (ph === 'fly') {
      updateFly(g, dt, raw);
    } else if (ph === 'result') {
      g.timeScale = 1;
      if (S.fly && !S.fly.landed) updateFly(g, dt, raw);
      if (S.dead && S.phaseT > 1.4 && !S.overSent) { S.overSent = true; endRun(g); }
      if (!S.dead && S.phaseT > 2.6) next(g);
    }
    if (S.barFall) {
      var b = S.barFall; b.vy -= K.G * dt; b.y += b.vy * dt; b.rot += b.w * dt;
      if (b.y < 0.85) { b.y = 0.85; b.vy = -b.vy * 0.25; b.w *= 0.4; }
    }
    updateCam(g, raw);
  }
  function updateFly(g, dt, raw) {
    var f = S.fly;
    if (f.poleAng != null) { f.poleW -= 2.2 * dt; f.poleAng += f.poleW * dt; }
    if (f.landed) return;
    f.t += dt;
    f.vy -= K.G * dt; f.x += f.vx * dt; f.y += f.vy * dt;
    f.vx += (S.wind || 0) * 0.04 * dt;
    if (f.y > f.peak) f.peak = f.y;
    if (f.stall) f.rot -= 1.5 * dt;
    else if (f.t < f.tc) f.rot = f.rot0 + (1.6 * Math.PI - f.rot0) * ease(f.t / f.tc);
    else f.rot += 1.6 * dt;
    // slow motion over the bar
    var near = !f.stall && Math.abs(f.x - K.XB) < 0.9 && f.y > S.bar - 0.6;
    if (S.phase === 'fly') g.timeScale = TA.lerp(g.timeScale, near ? 0.28 : 0.65, 1 - Math.exp(-raw * 8));
    if (!f.crossed && f.x >= K.XB && !f.stall) {
      f.crossed = true;
      if (S.res.clear) clearFx(g);
      else if (S.res.peak - K.BODY > S.bar - 0.45) { S.knocked = true; knockFx(g); }
      else { groan(); g.fx.shake(3, 0.15); }
    }
    var floor = f.x > 0.35 ? 0.95 : 0.55;
    if (f.vy < 0 && f.y <= floor) {
      f.y = floor; f.landed = true;
      var p = scr(f.x, f.y);
      g.sfx('land'); g.fx.burst(p.x, p.y + 8, f.x > 0.35 ? COL.pink : COL.dim, 14, 140, 2.5);
      g.fx.shake(4, 0.15);
      if (S.phase === 'fly') {
        if (f.stall) failAttempt(g, 'stall');
        else if (!f.crossed) failAttempt(g, 'back');
        else if (S.res.clear) succeed(g); else failAttempt(g, S.knocked ? 'knock' : 'under');
      }
    }
  }
  function clearFx(g) {
    var p = scr(K.XB, S.bar);
    g.fx.flash(COL.cyan, 0.18);
    g.fx.ring(p.x, p.y, COL.cyan, 90, 0.5);
    g.fx.burst(p.x, p.y, COL.cyan, 22, 260, 2.6);
    cheer(S.res.peak - K.BODY - S.bar > 0.25);
    S.excite = 1;
    for (var i = 0; i < S.crowd.length; i++) S.crowd[i].jump = 0.8 + Math.random() * 0.8;
    spawnConfetti(p.x, p.y - 30);
  }
  function knockFx(g) {
    var p = scr(K.XB, S.bar);
    S.barFall = { y: S.bar, vy: 0.8, rot: 0, w: (Math.random() < 0.5 ? -1 : 1) * 2.5 };
    clang(); groan(); g.fx.shake(6, 0.25); g.buzz(30);
    g.fx.burst(p.x, p.y, COL.pink, 16, 200, 2.4);
  }
  function succeed(g) {
    var r = S.res, by = Math.round((r.peak - K.BODY - S.bar) * 100);
    S.cleared++;
    if (S.attempt === 1) S.firstTry++;
    S.marks.push('o'); paintTries(g);
    if (S.bar > S.bestBar) S.bestBar = S.bar;
    g.setScore(Math.round(S.bar * 100));
    g.sfx('win');
    S.msg = 'CLEARED ' + S.bar.toFixed(2) + ' m'; S.msgCol = COL.cyan;
    S.msgSub = (by > 60 ? 'with room to spare' : by > 0 ? 'with ' + by + ' cm to spare' : 'just over!') + (S.attempt === 1 ? '  ·  first try' : '');
    S.msgT = 2.6;
    S.phase = 'result'; S.phaseT = 0; S.won = true;
  }
  function lossReason() {
    var r = S.res, sw = S.sw, why = [];
    var vp = vPerfect(S.wind);
    why.push([1 - (sw.v / vp) * (sw.v / vp), 'Need more speed: tap in a steady beat']);
    why.push([1 - r.pe * r.pe, sw.err > 0 ? 'Planted too early: wait for the green mark' : 'Planted too late: press on the green mark']);
    why.push([(0.30 - r.rel) / 4, r.dt < 0 ? 'Let go too early: wait for the ring to close' : 'Let go too late: release as the ring closes']);
    why.push([(1 - r.holdE) * 1.2, 'Keep holding while the pole bends']);
    why.sort(function (a, b) { return b[0] - a[0]; });
    return why[0][1];
  }
  function failAttempt(g, kind) {
    S.misses++; S.marks.push('x'); paintTries(g);
    var title = { knock: 'BAR DOWN', under: 'UNDER THE BAR', back: 'FELL SHORT', stall: 'STALLED', runthrough: 'NO PLANT', stopped: 'NO RUN' }[kind] || 'MISS';
    var sub;
    if (kind === 'runthrough') sub = 'Press on the green take-off mark to plant';
    else if (kind === 'stopped') sub = 'Keep tapping to run';
    else if (kind === 'stall') sub = 'Not enough speed to swing the pole up';
    else sub = lossReason();
    if (kind === 'runthrough' || kind === 'stopped') { g.sfx('miss'); groan(); }
    S.msg = title; S.msgSub = sub; S.msgCol = COL.pink; S.msgT = 2.6;
    S.phase = 'result'; S.phaseT = 0; S.won = false;
    if (S.misses >= 3) { S.dead = true; g.sfx('lose'); }
    g.timeScale = 1;
  }
  function next(g) {
    if (S.dead) return;
    if (S.won) {
      S.L++;
      if (S.ladder && S.L >= S.ladder.length) { S.dead = true; S.perfectDay = true; S.phaseT = 0; endRun(g); S.overSent = true; return; }
      setBar(g);
      g.sfx('power');
    } else newAttempt(g);
  }
  function endRun(g) {
    g.over({
      title: S.perfectDay ? 'Perfect day!' : 'Out at ' + S.bar.toFixed(2) + ' m',
      message: S.perfectDay ? 'You cleared every bar on today\'s ladder.' : (S.bestBar ? 'Best clearance ' + S.bestBar.toFixed(2) + ' m.' : 'No height cleared yet. Tap steadily, plant on the green mark, let go as the ring closes.'),
      stats: [['Heights cleared', S.cleared], ['First-try clears', S.firstTry], ['Top speed', S.topSpeed.toFixed(1) + ' m/s']],
      delay: 700
    });
  }
  function updateCam(g, raw) {
    var c = S.cam, ph = S.phase, tx;
    c.s = TA.lerp(c.s, c.sTarget || 58, 1 - Math.exp(-raw * 3));
    if (ph === 'ready' || ph === 'run') {
      var rx = S.runner.x, D = -rx;
      tx = rx + 1.8 + 0.3 * C((8 - D) / 5, 0, 1);
      if (ph === 'ready') { c.x = TA.lerp(c.x, tx, 1 - Math.exp(-raw * 6)); return; }
      c.x = tx;
    } else {
      tx = ph === 'swing' ? 0.2 : 0.9;
      c.x = TA.lerp(c.x, tx, 1 - Math.exp(-raw * 2.2));
    }
  }
  /* world (m) -> screen (px) */
  var GY = 562;
  function scr(x, y) { return { x: (x - S.cam.x) * S.cam.s + W * 0.5, y: GY - y * S.cam.s }; }

  /* ---------- confetti ---------- */
  function spawnConfetti(x, y) {
    for (var i = 0; i < 46 && S.confetti.length < 120; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, s = 140 + Math.random() * 260;
      S.confetti.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * TAU, w: (Math.random() - 0.5) * 14, life: 1.8 + Math.random(), col: CROWD_COLS[i % 6] });
    }
  }
  function updateConfetti(dt) {
    for (var i = S.confetti.length - 1; i >= 0; i--) {
      var p = S.confetti[i]; p.life -= dt;
      if (p.life <= 0) { S.confetti.splice(i, 1); continue; }
      p.vx *= Math.exp(-1.8 * dt); p.vy = p.vy * Math.exp(-1.8 * dt) + 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt;
    }
  }

  /* ---------- drawing ---------- */
  var bgGrad = null;
  function draw(g, ctx) {
    if (!S) return;
    var c = S.cam;
    if (!bgGrad) {
      bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#05060E'); bgGrad.addColorStop(0.55, '#111633'); bgGrad.addColorStop(1, '#080A12');
    }
    ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);
    // stars
    var px = c.x * 4;
    for (var i = 0; i < S.stars.length; i++) {
      var st = S.stars[i], sx = ((st.x - px) % 900 + 900) % 900 - 250;
      if (sx < -5 || sx > W + 5) continue;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(S.ringPulse * 1.3 + st.tw);
      ctx.fillStyle = '#c9d6ff'; ctx.fillRect(sx, st.y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    drawStadium(ctx, c);
    drawGround(ctx, c);
    drawPit(ctx);
    drawStandards(ctx, true);
    drawVaulter(g, ctx);
    drawStandards(ctx, false);
    // confetti
    for (var k = 0; k < S.confetti.length; k++) {
      var p = S.confetti[k];
      ctx.save(); ctx.globalAlpha = C(p.life, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.col; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore();
    }
  }
  function drawStadium(ctx, c) {
    var off = -c.x * c.s * 0.25;
    var top = 300, h = 170;
    // light towers
    for (var i = -2; i < 6; i++) {
      var tx = ((i * 260 + off) % 1040 + 1040) % 1040 - 200;
      ctx.strokeStyle = 'rgba(77,141,255,0.25)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tx, top + 20); ctx.lineTo(tx, 110); ctx.stroke();
      ctx.fillStyle = '#1b2148'; ctx.fillRect(tx - 22, 96, 44, 16);
      for (var b = 0; b < 4; b++) { ctx.fillStyle = '#FFF4D6'; ctx.fillRect(tx - 19 + b * 10, 99, 7, 9); }
      TA.glow(ctx, tx, 104, 70, '#FFD166', 0.16);
    }
    // stands
    ctx.fillStyle = '#0d1129';
    ctx.beginPath(); ctx.moveTo(0, top + 18); ctx.lineTo(W, top); ctx.lineTo(W, top + h); ctx.lineTo(0, top + h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, top + 18); ctx.lineTo(W, top); ctx.stroke();
    // crowd
    var cOff = ((off * 1.2) % 442 + 442) % 442;
    for (var k = 0; k < S.crowd.length; k++) {
      var p = S.crowd[k];
      var x = ((p.x + cOff) % 442) - 21;
      if (x < -6 || x > W + 6) continue;
      var y = top + 34 + p.row * 24 - x * 0.045;
      var j = p.jump > 0 ? Math.abs(Math.sin(p.jump * 10)) * 6 : 0;
      var bob = Math.sin(p.ph) * (0.8 + 1.5 * S.excite);
      ctx.globalAlpha = 0.28 + 0.45 * S.excite + (p.jump > 0 ? 0.15 : 0);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(x, y - j - bob, 3.4, 0, TAU); ctx.fill();
      ctx.fillRect(x - 3, y - j - bob + 3, 6, 6);
      if (p.jump > 0.3 && S.excite > 0.3) { ctx.fillRect(x - 5, y - j - bob - 8, 1.6, 6); ctx.fillRect(x + 3.4, y - j - bob - 8, 1.6, 6); }
    }
    ctx.globalAlpha = 1;
    // ad boards / wall
    ctx.fillStyle = '#121735'; ctx.fillRect(0, top + h - 4, W, 22);
    ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(-2, top + h - 4, W + 4, 22);
    var wo = ((off * 1.6) % 200 + 200) % 200;
    ctx.font = '800 11px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var a = -1; a < 4; a++) {
      ctx.fillStyle = a % 2 ? 'rgba(244,114,182,0.7)' : 'rgba(163,230,53,0.7)';
      ctx.fillText(a % 2 ? 'SKY VAULT' : 'TINY ARCADE', a * 200 + wo, top + h + 7);
    }
  }
  function drawGround(ctx, c) {
    var y0 = GY;
    ctx.fillStyle = '#0a0d1d'; ctx.fillRect(0, y0, W, H - y0);
    // runway strip
    var a = scr(-K.RUNWAY - 4, 0).x, b = scr(0.1, 0).x;
    ctx.fillStyle = '#1a1438'; ctx.fillRect(a, y0, b - a, 12);
    ctx.strokeStyle = 'rgba(139,92,246,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(Math.max(-5, a), y0); ctx.lineTo(Math.min(W + 5, b), y0); ctx.stroke();
    ctx.strokeStyle = 'rgba(77,141,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-5, y0 + 26); ctx.lineTo(W + 5, y0 + 26); ctx.stroke();
    // distance marks every 5 m
    for (var m = 5; m <= 30; m += 5) {
      var x = scr(-m, 0).x; if (x < -20 || x > W + 20) continue;
      ctx.fillStyle = 'rgba(201,214,255,0.35)'; ctx.fillRect(x - 1, y0 + 2, 2, 9);
      TA.text(ctx, m + 'm', x, y0 + 40, 10, 'rgba(201,214,255,0.4)', 'center', '700');
    }
    // plant zone
    if (S.phase === 'run' || S.phase === 'ready') {
      var zf = scr(-K.ZONE_FAR, 0).x, zn = scr(-K.ZONE_NEAR, 0).x;
      var gr = ctx.createLinearGradient(zf, 0, zn, 0);
      gr.addColorStop(0, 'rgba(244,114,182,0.5)'); gr.addColorStop(0.32, 'rgba(255,209,102,0.55)');
      gr.addColorStop(0.5, 'rgba(163,230,53,0.95)');
      gr.addColorStop(0.68, 'rgba(255,209,102,0.55)'); gr.addColorStop(1, 'rgba(244,114,182,0.5)');
      ctx.fillStyle = gr; ctx.fillRect(zf, y0 + 1, zn - zf, 9);
      var mk = scr(-K.DSTAR, 0).x, pulse = 0.5 + 0.5 * Math.sin(S.ringPulse * 8);
      var near = -S.runner.x < 9;
      ctx.strokeStyle = COL.green; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mk, y0 + 12); ctx.lineTo(mk, y0 - (near ? 18 + 8 * pulse : 10)); ctx.stroke();
      TA.glow(ctx, mk, y0, near ? 34 : 20, COL.green, 0.5);
      if (near) TA.text(ctx, 'PLANT', mk, y0 - 32 - 6 * pulse, 12, COL.green, 'center', '900');
    }
    // box
    var bx = scr(0, 0);
    ctx.fillStyle = '#2a2050'; ctx.beginPath(); ctx.moveTo(bx.x - 16, y0); ctx.lineTo(bx.x + 2, y0 + 10); ctx.lineTo(bx.x + 4, y0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
  }
  function drawPit(ctx) {
    var a = scr(0.35, 0.95), b = scr(5.6, 0);
    var h = b.y - a.y;
    ctx.fillStyle = '#3a1f5e'; TA.rrect(ctx, a.x, a.y, b.x - a.x, h, 6); ctx.fill();
    ctx.fillStyle = '#4b2878'; TA.rrect(ctx, a.x + 6, a.y - 6, b.x - a.x, 10, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(244,114,182,0.85)'; ctx.lineWidth = 2; TA.rrect(ctx, a.x, a.y, b.x - a.x, h, 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(244,114,182,0.3)'; ctx.lineWidth = 1;
    for (var i = 1; i < 5; i++) { var x = a.x + (b.x - a.x) * i / 5; ctx.beginPath(); ctx.moveTo(x, a.y + 4); ctx.lineTo(x, b.y - 3); ctx.stroke(); }
  }
  function drawStandards(ctx, back) {
    var s = S.cam.s, base = scr(K.XB, 0), barY = scr(0, S.bar).y;
    var dx = back ? 12 : -10, dy = back ? -8 : 6;
    var x = base.x + dx, yb = base.y + dy;
    var topY = barY + dy - 0.35 * s;
    ctx.strokeStyle = back ? 'rgba(139,92,246,0.55)' : COL.violet; ctx.lineWidth = back ? 3 : 4;
    ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x, Math.min(topY, barY + dy - 10)); ctx.stroke();
    ctx.fillStyle = back ? 'rgba(139,92,246,0.55)' : COL.violet; ctx.fillRect(x - 6, yb - 3, 12, 4);
    // height ticks on the front standard
    if (!back) {
      ctx.fillStyle = 'rgba(201,214,255,0.4)';
      for (var m = 1; m < S.bar + 0.3; m++) ctx.fillRect(x - 5, scr(0, m).y + dy - 0.5, 4, 1.5);
    }
    if (back) return;
    // the bar, between the two standards (drawn with the front one)
    var bf = S.barFall;
    var x1 = base.x + 12, y1 = barY - 8, x2 = base.x - 10, y2 = barY + 6;
    ctx.save();
    if (bf) {
      var cy = scr(0, bf.y).y, cx = base.x + 1 + (S.bar - bf.y) * 6;
      ctx.translate(cx, cy); ctx.rotate(bf.rot * 0.3); ctx.translate(-(x1 + x2) / 2, -(y1 + y2) / 2);
    }
    var hot = S.phase === 'fly' || S.phase === 'swing';
    TA.glow(ctx, (x1 + x2) / 2, (y1 + y2) / 2, hot ? 40 : 26, COL.cyan, 0.6);
    ctx.strokeStyle = bf ? COL.pink : COL.cyan; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
    ctx.lineCap = 'butt';
    if (!bf) TA.text(ctx, S.bar.toFixed(2), base.x + 30, barY - 4, 12, 'rgba(201,214,255,0.75)', 'left', '800');
  }
  function limb(ctx, pts, w, color) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  function drawPole(ctx, x0, y0, x1, y1, bend, glowA) {
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    var nx = -dy / L, ny = dx / L; // bow toward the pit
    var cx = mx + nx * bend * 2, cy = my + ny * bend * 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,209,102,' + (0.25 * glowA) + ')'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  /* body: anchor = hands (swing) or hips (run/fly), angle a of body axis */
  function figure(ctx, hx, hy, a, s, opts) {
    // a: direction from hands to feet measured from straight down, clockwise toward +x... we use screen space
    var ux = Math.sin(-a), uy = Math.cos(a); // unit vector hands->feet in screen coords (y down)
    var arch = opts.arch || 0, sc = s / 58;
    var sh = { x: hx + ux * 12 * sc, y: hy + uy * 12 * sc };
    var hip = { x: sh.x + ux * 24 * sc + uy * arch * sc, y: sh.y + uy * 24 * sc - ux * arch * sc };
    var kn = { x: hip.x + ux * 18 * sc + uy * (opts.knee || 0) * sc, y: hip.y + uy * 18 * sc - ux * (opts.knee || 0) * sc };
    var ft = { x: kn.x + ux * 18 * sc, y: kn.y + uy * 18 * sc };
    var head = { x: sh.x - ux * 2 * sc - uy * 9 * sc * (opts.face || 1), y: sh.y - uy * 2 * sc + ux * 9 * sc * (opts.face || 1) };
    TA.glow(ctx, hip.x, hip.y, 46 * sc, COL.cyan, 0.35);
    limb(ctx, [{ x: hx, y: hy }, sh], 4 * sc + 0.5, '#bff7ff');
    limb(ctx, [sh, hip, kn, ft], 6 * sc + 0.5, COL.cyan);
    ctx.fillStyle = '#e9feff'; ctx.beginPath(); ctx.arc(head.x, head.y, 6.5 * sc, 0, TAU); ctx.fill();
    return hip;
  }
  function drawRunner(g, ctx) {
    var R = S.runner, s = S.cam.s, sc = s / 58;
    var p = scr(R.x, 0);
    var ph = S.legPh * Math.PI, v = R.v, amp = C(v / 9, 0.15, 1);
    var bob = Math.abs(Math.sin(ph)) * 3 * amp * sc;
    var hip = { x: p.x, y: p.y - 44 * sc - bob };
    var lean = 0.12 + 0.12 * amp;
    var sh = { x: hip.x + Math.sin(lean) * 26 * sc, y: hip.y - Math.cos(lean) * 26 * sc };
    var head = { x: sh.x + 3 * sc, y: sh.y - 9 * sc };
    function leg(o) {
      var sw = Math.sin(ph + o) * 0.9 * amp;
      var kn = { x: hip.x + Math.sin(sw) * 20 * sc, y: hip.y + Math.cos(sw) * 20 * sc };
      var bend = Math.max(0, -Math.cos(ph + o)) * 1.3 * amp + 0.15;
      var ft = { x: kn.x + Math.sin(sw - bend) * 21 * sc, y: Math.min(p.y, kn.y + Math.cos(sw - bend) * 21 * sc) };
      return [hip, kn, ft];
    }
    limb(ctx, leg(Math.PI), 5.5 * sc + 0.5, 'rgba(53,217,242,0.55)');
    // pole carried: from hands forward, tip dropping toward the box as the run ends
    var D = -R.x, drop = C((9 - D) / 7, 0, 1);
    var ang = TA.lerp(-0.55, -0.05, drop); // radians above horizontal (negative = up in screen)
    var hand = { x: sh.x + 6 * sc, y: sh.y + 12 * sc };
    var len = S.P * s * 0.95;
    var tip = { x: hand.x + Math.cos(ang) * len, y: hand.y + Math.sin(ang) * len };
    var back = { x: hand.x - Math.cos(ang) * 0.6 * s, y: hand.y - Math.sin(ang) * 0.6 * s };
    drawPole(ctx, back.x, back.y, tip.x, tip.y, 0, 1);
    TA.glow(ctx, hip.x, hip.y - 10 * sc, 50 * sc, COL.cyan, 0.3 + 0.3 * S.footT);
    limb(ctx, [sh, { x: sh.x + 10 * sc, y: sh.y + 10 * sc }, hand], 4 * sc + 0.5, '#bff7ff');
    limb(ctx, [sh, hip], 6.5 * sc + 0.5, COL.cyan);
    limb(ctx, leg(0), 6 * sc + 0.5, COL.cyan);
    ctx.fillStyle = '#e9feff'; ctx.beginPath(); ctx.arc(head.x, head.y, 6.5 * sc, 0, TAU); ctx.fill();
    // speed lines
    if (v > 6) {
      ctx.strokeStyle = 'rgba(53,217,242,' + ((v - 6) / 8) + ')'; ctx.lineWidth = 2;
      for (var i = 0; i < 4; i++) {
        var yy = hip.y - 20 * sc + i * 14 * sc, l = (v - 5) * 7 * sc;
        var x0 = hip.x - 22 * sc - ((S.legPh * 40 + i * 23) % 30) * sc;
        ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 - l, yy); ctx.stroke();
      }
    }
  }
  function drawVaulter(g, ctx) {
    var ph = S.phase, s = S.cam.s, box = scr(0, 0);
    if (ph === 'ready' || ph === 'run') { drawRunner(g, ctx); return; }
    var sw = S.sw;
    if (ph === 'swing' && sw) {
      var hp = handPos(sw, sw.t), hs = scr(hp.x, hp.y);
      var bend = bendAt(sw, sw.t) * s;
      drawPole(ctx, box.x, box.y, hs.x, hs.y, bend, 1 + bend / 20);
      var a = bodyAng(sw, sw.t) - phiAt(sw, sw.t) * 0.3;
      figure(ctx, hs.x, hs.y, a, s, { arch: 0, knee: S.holding ? -6 : 3, face: 1 });
      // release ring: closes on the hands at the top of the swing
      if (!sw.stall) {
        var left = K.TSW - sw.t, rr = Math.max(0, left) * 120 + 14;
        var inWin = Math.abs(left) < 0.05;
        if (sw.t > K.TSW * 0.3) {
          ctx.strokeStyle = inWin ? COL.gold : 'rgba(255,209,102,0.75)'; ctx.lineWidth = inWin ? 4 : 2.5;
          ctx.beginPath(); ctx.arc(hs.x, hs.y, rr, 0, TAU); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(hs.x, hs.y, 14, 0, TAU); ctx.stroke();
          if (inWin) TA.glow(ctx, hs.x, hs.y, 50, COL.gold, 0.6);
        }
      }
      return;
    }
    var f = S.fly;
    if (!f) return;
    // falling pole
    if (f.poleAng != null) {
      var pa = f.poleAng, tip = scr(S.P * Math.sin(pa), S.P * Math.cos(pa));
      if (Math.cos(pa) > 0.05) {
        ctx.globalAlpha = C(1 - f.t * 0.6, 0.25, 1);
        drawPole(ctx, box.x, box.y, tip.x, tip.y, 0, 0.6);
        ctx.globalAlpha = 1;
      }
    }
    // trail
    var p = scr(f.x, f.y);
    if (!f.landed) TA.glow(ctx, p.x, p.y, 40, COL.cyan, 0.25);
    var rot = f.landed ? 1.8 : f.rot;
    var archK = f.landed ? 0 : C(1 - Math.abs(f.x - K.XB) / 1.2, 0, 1);
    // anchor the body at the hips: draw from a point offset so hips sit on (f.x, f.y)
    var ux = Math.sin(-rot), uy = Math.cos(rot), sc = s / 58;
    var hx = p.x - ux * 36 * sc, hy = p.y - uy * 36 * sc;
    figure(ctx, hx, hy, rot, s, { arch: -10 * archK, knee: 8 * archK, face: 1 });
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var ph = S.phase;
    // top panel
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 10, 10, W - 20, 54, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 10, 10, W - 20, 54, 12); ctx.stroke();
    TA.text(ctx, 'BAR', W / 2, 23, 10, COL.dim, 'center', '800');
    TA.text(ctx, S.bar.toFixed(2) + ' m', W / 2, 44, 24, COL.white);
    // attempts
    TA.text(ctx, 'TRY', 34, 23, 10, COL.dim, 'center', '800');
    for (var i = 0; i < 3; i++) {
      var x = 24 + i * 15, y = 44, m = S.marks[i];
      ctx.lineWidth = 2;
      if (m === 'x') { ctx.strokeStyle = COL.pink; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
      else if (m === 'o') { ctx.fillStyle = COL.green; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); }
      else { ctx.strokeStyle = i === S.marks.length ? COL.white : 'rgba(201,214,255,0.35)'; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.stroke(); }
    }
    // wind
    var w = S.wind || 0, wc = w > 0.05 ? COL.green : w < -0.05 ? COL.pink : COL.dim;
    TA.text(ctx, 'WIND', W - 48, 23, 10, COL.dim, 'center', '800');
    TA.text(ctx, (w > 0 ? '+' : '') + w.toFixed(1), W - 58, 44, 15, wc, 'center', '800');
    ctx.save(); ctx.translate(W - 30, 44); if (w < 0) ctx.scale(-1, 1);
    var al = 4 + Math.abs(w) * 3, wob = Math.sin(S.ringPulse * 6) * 1.5;
    ctx.strokeStyle = wc; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-al, wob * 0.3); ctx.lineTo(al, 0); ctx.moveTo(al - 5, -5); ctx.lineTo(al, 0); ctx.lineTo(al - 5, 5); ctx.stroke();
    ctx.restore();

    // speed meter during the run
    if (ph === 'run' || ph === 'ready') {
      var R = S.runner, mx = 40, my = 596, mw = W - 80;
      ctx.fillStyle = 'rgba(8,10,18,0.75)'; TA.rrect(ctx, mx - 12, my - 22, mw + 24, 44, 10); ctx.fill();
      TA.text(ctx, 'SPEED', mx, my - 10, 10, COL.dim, 'left', '800');
      TA.text(ctx, R.v.toFixed(1) + ' m/s', mx + mw, my - 10, 11, COL.white, 'right', '800');
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, mx, my, mw, 10, 5); ctx.fill();
      var f = C(R.v / vtopFor(S.wind), 0, 1);
      var gr = ctx.createLinearGradient(mx, 0, mx + mw, 0);
      gr.addColorStop(0, COL.blue); gr.addColorStop(0.7, COL.cyan); gr.addColorStop(1, COL.gold);
      ctx.fillStyle = gr; TA.rrect(ctx, mx, my, Math.max(6, mw * f), 10, 5); ctx.fill();
      // segment ticks
      ctx.fillStyle = 'rgba(8,10,18,0.9)';
      for (var t = 1; t < 10; t++) ctx.fillRect(mx + mw * t / 10 - 1, my, 2, 10);
      if (S.formT > 0) { ctx.globalAlpha = C(S.formT / 0.3, 0, 1); TA.text(ctx, S.form, W / 2, my - 10, 12, S.formCol, 'center', '900'); ctx.globalAlpha = 1; }
    }
    // prompts
    if (ph === 'ready') {
      var a = 0.6 + 0.4 * Math.sin(S.ringPulse * 5);
      ctx.globalAlpha = a;
      TA.text(ctx, S.attempt === 1 && S.L === 0 && !S.hintSeen ? 'TAP IN A STEADY RHYTHM TO RUN' : 'TAP TO RUN', W / 2, 128, 16, COL.white);
      ctx.globalAlpha = 1;
      TA.text(ctx, 'Attempt ' + S.attempt + ' of 3', W / 2, 150, 12, COL.dim, 'center', '700');
    }
    if (ph === 'run') {
      var D = -S.runner.x;
      if (D < 9) {
        ctx.globalAlpha = C((9 - D) / 2, 0, 1);
        TA.text(ctx, 'PRESS ON THE GREEN MARK', W / 2, 128, 15, COL.green);
        TA.text(ctx, 'and keep holding', W / 2, 148, 12, COL.dim, 'center', '700');
        ctx.globalAlpha = 1;
      } else if (!S.hintSeen && S.runner.taps < 8) {
        TA.text(ctx, 'tap · tap · tap  -  keep it even', W / 2, 128, 13, COL.dim, 'center', '700');
      }
    }
    if (ph === 'swing' && S.sw && !S.sw.stall) {
      var sw = S.sw, left = K.TSW - sw.t;
      if (left > 0.05) TA.text(ctx, S.holding ? 'HOLD...' : 'HOLD ON!', W / 2, 128, 16, S.holding ? COL.white : COL.pink);
      else TA.text(ctx, 'LET GO!', W / 2, 128, 20, COL.gold);
      TA.text(ctx, 'let go as the ring closes', W / 2, 150, 12, COL.dim, 'center', '700');
    }
    // feedback
    if (S.fbT > 0) {
      ctx.globalAlpha = C(S.fbT / 0.4, 0, 1);
      TA.text(ctx, S.fb, W / 2, 90, 16, S.fbCol, 'center', '900');
      ctx.globalAlpha = 1;
    }
    // result banner
    if (ph === 'result' && S.msgT > 0) {
      var k = C(S.phaseT * 4, 0, 1), sc = 0.8 + 0.2 * TA.ease(k);
      ctx.globalAlpha = C(S.msgT / 0.4, 0, 1) * k;
      ctx.fillStyle = 'rgba(8,10,18,0.78)'; TA.rrect(ctx, 24, 196, W - 48, 86, 14); ctx.fill();
      ctx.strokeStyle = S.msgCol; ctx.lineWidth = 2; TA.rrect(ctx, 24, 196, W - 48, 86, 14); ctx.stroke();
      TA.text(ctx, S.msg, W / 2, 226, Math.round(24 * sc), S.msgCol);
      TA.text(ctx, S.msgSub, W / 2, 256, 12, COL.white, 'center', '700');
      if (!S.dead && S.phaseT > 0.7) TA.text(ctx, 'tap to continue', W / 2, 296, 11, COL.dim, 'center', '700');
      if (S.dead) TA.text(ctx, 'Three misses at ' + S.bar.toFixed(2) + ' m', W / 2, 296, 12, COL.pink, 'center', '800');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- kit hookup ---------- */
  if (/[?&]debug\b/.test(location.search)) window.__skyVault = { S: function () { return S; }, P: PHYS, press: function (g) { press(g); }, release: function (g) { release(g); }, level: function (g, L) { S.L = L; setBar(g); } };
  var keyHeld = false;
  TA.run({
    slug: 'sky-vault', width: W, height: H, maxScale: 1.25,
    coachAt: 0.31,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'The bar keeps rising. Three misses at one height ends the run.' },
      { id: 'daily', label: "Today's run", hint: 'Same 16 heights and the same winds for everyone today.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); keyHeld = false; S.holding = false; },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.ringPulse += dt;
      for (var i = 0; i < S.crowd.length; i++) { var c = S.crowd[i]; c.ph += dt * 1.5; if (c.jump > 0) c.jump -= dt; }
      updateConfetti(dt);
      if (S.fly && !S.fly.landed) { S.frameNow = performance.now(); updateFly(g, dt * 0.6, dt); }
      if (S.barFall) { var b = S.barFall; b.vy -= K.G * dt; b.y += b.vy * dt; b.rot += b.w * dt; if (b.y < 0.85) { b.y = 0.85; b.vy = -b.vy * 0.25; b.w *= 0.4; } }
    },
    down: function (g) { press(g); },
    up: function (g) { if (!keyHeld) release(g); },
    key: function (g, k) {
      if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'ArrowRight' || k === 'KeyD' || k === 'Enter') { keyHeld = true; press(g); }
    },
    keyup: function (g, k) {
      if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'ArrowRight' || k === 'KeyD' || k === 'Enter') { keyHeld = false; release(g); }
    },
    onResume: function () { if (S && S.runner) S.runner.skip = true; },
    onPause: function () { if (S) S.holding = false; }
  });
})();
