/* Hurdle Dash - a side-on sprint against two ghost rivals. Tap when the
   stride meter peaks to push off (perfect taps build speed, early or late
   ones cost it), and hold or swipe up to jump the hurdles. The ghosts run
   the gold and silver times; a bronze line chases you from behind. Win a
   medal to reach the next, longer race with tighter hurdles. The stride
   keeps a steady beat set by your speed, so tapping early never helps.
   Every track is run first by a reference runner using the same step
   function as the game: the medal times come from its time, and a track is
   only used when it clears every hurdle cleanly at full and at medium
   speed. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', silver: '#C9D3FF', bronze: '#F0A06A',
    white: '#F4F7FF', dim: '#8C95B8', red: '#FF5C7A'
  };

  /* ---------- physics (shared by the game, the reference runner and tests) ---------- */
  var STEP = 1 / 120;
  var VMAX = 12, DRAG = 0.049, AIR_DRAG = 0.02;
  var KP = 1.6, KG = 1.15, BAD = 0.96, MISS = 0.93;     // stride gains and losses
  var PERF = 0.05, GOOD = 0.11, LATE = 0.16;           // timing windows (seconds from the peak)
  var T_AIR = 0.46, YJ = 1.35, HOLD = 0.18, BUF = 0.2; // jump
  var CLIP_LOW = 0.38, CLIP_LOSS = 0.9, CRASH_LOSS = 0.5, STUN = 0.6;
  var GAPMIN = 6.5, TAU_G = 1.2, REACT = 0.18;
  function period(v) { return 0.52 - 0.15 * C(v / VMAX, 0, 1); }

  function newRunner() {
    return { x: 0, v: 0, st: period(0) - REACT, air: false, jt: 0, y: 0, stun: 0, jb: 0, hi: 0, t: 0,
      fin: false, ft: 0, legs: 0, noMiss: false, perf: 0, good: 0, bad: 0, miss: 0, clean: 0, clips: 0, crashes: 0,
      streak: 0, bestStreak: 0, lastQ: '' };
  }
  /* a stride press judged at timing error e (seconds after the peak) */
  function stride(R, e) {
    var a = Math.abs(e), q;
    if (a <= PERF) { R.v += KP * (1 - R.v / VMAX); R.st = e; q = 'perfect'; R.perf++; R.streak++; }
    else if (a <= GOOD) { R.v += KG * (1 - R.v / VMAX); R.st = e; q = 'good'; R.good++; R.streak = 0; }
    else { R.v *= BAD; R.st = 0; q = e < 0 ? 'early' : 'late'; R.bad++; R.streak = 0; }
    if (R.streak > R.bestStreak) R.bestStreak = R.streak;
    R.legs++; R.lastQ = q;
    return q;
  }
  function canJump(R) { return !R.air && R.stun <= 0 && !R.fin; }
  function jump(R) { R.air = true; R.jt = 0; R.y = 0; R.v *= 0.99; R.jb = 0; }
  /* one fixed step; H (hooks) receives events for effects, or is null */
  function tick(R, T, dt, Hk) {
    R.t += dt;
    if (R.stun > 0) R.stun -= dt;
    if (R.air) {
      R.jt += dt;
      var u = R.jt / T_AIR;
      if (u >= 1) {
        R.air = false; R.y = 0; R.st = period(R.v) * 0.45;
        if (Hk) Hk.land(R);
      } else R.y = 4 * YJ * u * (1 - u);
      R.v -= AIR_DRAG * R.v * dt;
    } else {
      R.v -= DRAG * R.v * dt;
      if (R.stun <= 0) {
        R.st += dt;
        if (!R.noMiss && R.st > period(R.v) + LATE) {
          R.v *= MISS; R.st = 0; R.miss++; R.streak = 0; R.lastQ = 'miss'; R.legs++;
          if (Hk) Hk.miss(R);
        }
      }
    }
    if (R.v < 0) R.v = 0;
    R.x += R.v * dt;
    while (R.hi < T.hs.length && R.x >= T.hs[R.hi].x) {
      var h = T.hs[R.hi], res;
      if (R.air && R.y >= h.h) { res = 'clean'; R.clean++; }
      else if (R.air && R.y >= h.h - CLIP_LOW) { res = 'clip'; R.clips++; R.v *= CLIP_LOSS; }
      else { res = 'crash'; R.crashes++; R.v *= CRASH_LOSS; R.stun = STUN; R.st = 0; R.streak = 0; if (R.air) { R.air = false; R.y = 0; } }
      if (Hk) Hk.cross(R, h, res);
      R.hi++;
    }
    if (R.jb > 0) { R.jb -= dt; if (canJump(R)) { jump(R); if (Hk) Hk.jump(R); } }
    if (!R.fin && R.x >= T.D) { R.fin = true; R.ft = R.t - (R.x - T.D) / Math.max(0.5, R.v); }
  }

  /* reference runner: presses at a fixed offset from every peak (0 = perfect)
     and takes off so it crosses each hurdle at the top of its jump */
  function refRun(T, off) {
    var R = newRunner(), guard = 0;
    off = off || 0;
    while (!R.fin && guard++ < 120 * 90) {
      if (!R.air && R.stun <= 0) {
        if (R.st >= period(R.v) + off - 1e-9) stride(R, R.st - period(R.v));
        var h = T.hs[R.hi];
        if (h && h.x - R.x <= R.v * T_AIR * 0.5 + R.v * STEP * 0.5) jump(R);
      }
      tick(R, T, STEP, null);
    }
    return R;
  }

  /* ---------- tracks ---------- */
  function medalFactors(n) {
    var k = Math.exp(-(n - 1) / 3.5);
    return { g: 1.02 + 0.05 * k, s: 1.05 + 0.10 * k, b: Math.max(1.05, 1.10 + 0.26 * k - 0.0035 * Math.max(0, n - 8)) };
  }
  function makeTrack(n, rng, daily) {
    var fn = daily ? 3 : n;   // today's track: level 7 hurdles, level 3 medal times
    if (daily) n = 7;
    var D = daily ? 200 : (n <= 8 ? 60 + 20 * (n - 1) : 200);
    var hh = Math.min(0.95, 0.76 + 0.025 * (n - 1));
    var avg = Math.max(7.6, 15 - 1.1 * (n - 1)), spread = Math.min(0.5, 0.12 + 0.06 * (n - 1));
    var tries = 0, T, ref, mid;
    do {
      var hs = [], x = (n <= 2 ? 15 : 12) + rng() * 4, extra = tries * 0.6;
      while (x < D - 9) {
        var hgt = hh;
        if (n >= 9 && rng() < 0.3) hgt = Math.min(0.95, hh - 0.08 + rng() * 0.08);
        hs.push({ x: x, h: hgt, knock: 0, kv: 0 });
        var gap = avg * (1 + (rng() * 2 - 1) * spread);
        if (n >= 4 && rng() < Math.min(0.4, 0.06 + 0.03 * n)) gap = GAPMIN + rng() * 1.2; // tight double
        x += Math.max(GAPMIN + extra, gap);
      }
      T = { D: D, hs: hs, n: n, hh: hh };
      ref = refRun(T, 0); mid = refRun(T, 0.08);
      tries++;
    } while ((ref.clips + ref.crashes + mid.clips + mid.crashes) > 0 && tries < 12);
    var f = medalFactors(fn);
    T.ref = ref.ft; T.tries = tries;
    T.gold = ref.ft * f.g; T.silver = ref.ft * f.s; T.bronze = ref.ft * f.b;
    T.vg = ghostV(D, T.gold); T.vs = ghostV(D, T.silver); T.vb = ghostV(D, T.bronze);
    return T;
  }
  function ghostV(D, t) { return D / (t - TAU_G * (1 - Math.exp(-t / TAU_G))); }
  function ghostX(V, t) { return t <= 0 ? 0 : V * (t - TAU_G * (1 - Math.exp(-t / TAU_G))); }
  function ghostSpeed(V, t) { return t <= 0 ? 0 : V * (1 - Math.exp(-t / TAU_G)); }

  /* ---------- run state ---------- */
  var S;
  var MEDAL = { gold: { c: COL.gold, label: 'GOLD', pts: 300 }, silver: { c: COL.silver, label: 'SILVER', pts: 180 }, bronze: { c: COL.bronze, label: 'BRONZE', pts: 100 } };

  function newRun(g) {
    S = {
      race: 0, golds: 0, medals: 0, phase: 'count', phaseT: 0, R: null, T: null, camX: -2, ppm: 30,
      pend: null, rt: 0, crowd: 0, flashes: [], streaks: [], fb: null, fbT: 0, results: [], bestTime: 0,
      allPerf: 0, allStrides: 0, cleanAll: 0, hurdlesAll: 0, heartT: 0, lastRes: null, outT: 0, attract: 0,
      dustT: 0, tilt: 0, bob: 0, pulse: 0, peakSeen: false, warn: 0, closing: 0
    };
    g.stat('race', 1); g.stat('golds', 0);
    beginRace(g);
  }
  function beginRace(g) {
    S.race++;
    var daily = g.mode === 'daily';
    S.T = makeTrack(S.race, g.rng, daily);
    /* a player's first three Endless runs: the first race's bronze line
       starts slower, so a newcomer can learn the stride before it bites */
    if (!daily && S.race === 1 && TA.store.get('tinyarcade_plays_hurdle-dash', 0) <= 3) {
      S.T.bronze = Math.max(S.T.bronze, S.T.ref * 1.95); S.T.vb = ghostV(S.T.D, S.T.bronze); S.T.easy = true;
    }
    S.R = newRunner();
    S.phase = 'count'; S.phaseT = 0; S.rt = 0; S.pend = null; S.camX = -2; S.lastRes = null; S.closing = 0;
    S.beeped = 0;
    g.stat('race', daily ? 'Daily' : S.race);
  }

  /* ---------- input ---------- */
  function hooks(g) {
    return {
      land: function (R) {
        var p = scr(R.x, 0, 0);
        g.fx.spray(p.x, p.y - 2, '#b9a8ff', 10, Math.PI * 1.12, 0.9, 120 + R.v * 10, 90);
        landSound(); S.tilt = -0.05;
      },
      miss: function (R) {
        feedback('MISSED STRIDE', COL.red);
        g.sfx('miss'); g.buzz(10);
      },
      jump: function (R) { jumpFx(g, R); },
      cross: function (R, h, res) {
        var p = scr(h.x, h.h, 0);
        if (res === 'clean') {
          var pts = 10 + Math.min(20, S.race * 2);
          g.addScore(pts);
          g.fx.text(p.x, p.y - 30, '+' + pts, COL.cyan, 16);
          g.sfx('coin', Math.min(9, R.clean));
          g.fx.burst(p.x, p.y, COL.cyan, 6, 120, 2, 0.35);
        } else if (res === 'clip') {
          h.knock = 1; h.kv = R.v;
          feedback('CLIPPED', COL.pink);
          g.fx.shake(9, 0.32); g.fx.hitstop(0.05); g.sfx('hit'); g.buzz(25);
          g.fx.burst(p.x, p.y, COL.pink, 14, 220, 2.6);
          g.fx.flash(COL.pink, 0.12);
        } else {
          h.knock = 1; h.kv = R.v + 3;
          feedback('CRASH', COL.red);
          g.fx.shake(15, 0.5); g.fx.hitstop(0.09); g.sfx('hurt'); g.buzz([30, 30, 60]);
          g.fx.burst(p.x, p.y, COL.red, 24, 280, 3);
          g.fx.flash('#ff2e5b', 0.25);
        }
      }
    };
  }
  var HK = null;

  function feedback(str, color) { S.fb = { s: str, c: color }; S.fbT = 0.8; }

  function stepSound(q) {
    TA.tone({ noise: true, f: q === 'perfect' ? 1400 : 900, f2: 180, d: 0.05, v: 0.13 });
    TA.tone({ f: 130, f2: 55, d: 0.07, type: 'sine', v: q === 'perfect' ? 0.26 : 0.18 });
  }
  function landSound() { TA.tone({ noise: true, f: 700, f2: 120, d: 0.09, v: 0.16 }); TA.tone({ f: 110, f2: 45, d: 0.1, type: 'sine', v: 0.24 }); }

  function applyStride(g, e) {
    var R = S.R, q = stride(R, e);
    S.allStrides++;
    var foot = scr(R.x - 0.15, 0, 0);
    if (q === 'perfect') {
      S.allPerf++;
      g.addScore(2);
      feedback(R.streak >= 4 ? 'PERFECT x' + R.streak : 'PERFECT', COL.gold);
      stepSound(q);
      TA.tone({ f: TA.note(Math.min(11, R.streak % 12), 523), d: 0.07, type: 'triangle', v: 0.1 });
      g.fx.spray(foot.x, foot.y - 2, COL.gold, 9 + Math.min(8, R.streak), Math.PI * 1.1, 0.6, 150 + R.v * 16, 90);
      S.pulse = 1; S.tilt = 0.06;
      if (R.streak > 0 && R.streak % 10 === 0) { g.fx.text(W / 2, 150, R.streak + ' PERFECT IN A ROW', COL.gold, 18); g.sfx('combo', R.streak / 10); }
    } else if (q === 'good') {
      feedback('GOOD', COL.green);
      stepSound(q);
      g.fx.spray(foot.x, foot.y - 2, '#b9a8ff', 6, Math.PI * 1.1, 0.6, 110 + R.v * 12, 90);
      S.tilt = 0.03;
    } else {
      feedback(q === 'early' ? 'TOO EARLY' : 'TOO LATE', COL.pink);
      g.sfx('miss'); g.buzz(10);
      g.fx.spray(foot.x, foot.y - 2, '#6b6f99', 4, Math.PI * 1.1, 0.9, 80, 90);
      S.tilt = -0.04;
    }
  }
  function jumpFx(g, R) {
    var p = scr(R.x, 0, 0);
    g.sfx('jump');
    g.fx.spray(p.x, p.y - 2, '#b9a8ff', 10, Math.PI * 1.15, 0.8, 130 + R.v * 12, 90);
  }
  function requestJump(g) {
    var R = S.R;
    if (canJump(R)) { jump(R); jumpFx(g, R); }
    else R.jb = BUF;
  }
  function press(g) {
    if (S.phase === 'result') { if (S.phaseT > 0.7) { g.sfx('select'); beginRace(g); } return; }
    if (S.phase === 'count') { if (S.phaseT > 0.05 && S.phaseT < 1.75) feedback('WAIT FOR GO', COL.dim); return; }
    if (S.phase !== 'race') return;
    var R = S.R;
    var p = { t: R.t, judged: false, jumped: false, air: false, e: 0 };
    S.pend = p;
    if (R.air || R.stun > 0) { p.air = true; return; }
    var e = R.st - period(R.v);
    if (Math.abs(e) <= GOOD) { applyStride(g, e); p.judged = true; }
    else p.e = e;
  }
  function release(g) {
    var p = S.pend; if (!p) return;
    S.pend = null;
    if (p.jumped || p.air || p.judged || S.phase !== 'race') return;
    var R = S.R, el = R.t - p.t;
    applyStride(g, p.e);
    R.st = el;
  }
  function jumpKey(g) {
    if (S.phase === 'result') { press(g); return; }
    if (S.phase !== 'race') return;
    if (S.pend) S.pend.jumped = true;
    requestJump(g);
  }

  /* ---------- update ---------- */
  var acc = 0;
  function update(g, dt) {
    S.phaseT += dt;
    if (S.fbT > 0) S.fbT -= dt;
    if (S.crowd > 0) S.crowd = Math.max(0, S.crowd - dt * 0.35);
    S.pulse = Math.max(0, S.pulse - dt * 4);
    S.tilt *= Math.exp(-6 * dt);
    var R = S.R, T = S.T;
    if (S.phase === 'count') {
      var b = S.phaseT < 0.9 ? 1 : S.phaseT < 1.8 ? 2 : 3;
      if (b > S.beeped) {
        S.beeped = b;
        if (b < 3) TA.tone({ f: 660, d: 0.09, type: 'square', v: 0.1 });
      }
      R.st = period(0) - REACT + (S.phaseT - 1.8);
      if (S.phaseT >= 1.8) {
        S.phase = 'race'; S.phaseT = 0; R.st = period(0) - REACT;
        TA.tone({ noise: true, f: 4000, f2: 300, d: 0.22, v: 0.35 }); TA.tone({ f: 990, d: 0.14, type: 'square', v: 0.12 });
        g.fx.flash('#ffffff', 0.12);
      }
      updateWorld(g, dt);
      return;
    }
    if (S.phase === 'race' || S.phase === 'finish' || S.phase === 'out') {
      if (!HK) HK = hooks(g);
      acc += dt;
      var n = 0;
      while (acc >= STEP && n++ < 12) {
        acc -= STEP;
        if (S.phase === 'race') {
          if (S.pend && !S.pend.jumped && !S.pend.air && R.t - S.pend.t >= HOLD) { S.pend.jumped = true; requestJump(g); }
          if (S.pend && S.pend.air && !S.pend.jumped && R.t - S.pend.t >= HOLD) { S.pend.jumped = true; requestJump(g); }
          R.noMiss = !!(S.pend && !S.pend.judged && !S.pend.air && !S.pend.jumped);
          var wasFin = R.fin, pst = R.st, pP = period(R.v);
          tick(R, T, STEP, HK);
          if (!R.air && R.stun <= 0 && pst < pP && R.st >= pP && !(S.pend && S.pend.judged)) TA.tone({ f: 1760, d: 0.025, type: 'sine', v: 0.05 });
          S.rt = R.t;
          if (!wasFin && R.fin) { finishRace(g); break; }
          if (g.mode !== 'daily' && R.t > T.bronze) { outRace(g); break; }
          if (g.mode === 'daily' && R.t > T.bronze * 1.6) { outRace(g); break; }
        } else {
          // after the finish or the bronze line: keep everyone moving
          R.noMiss = true; R.st = 0;
          R.v *= Math.exp(-1.6 * STEP);
          tick(R, T, STEP, null);
          S.rt += STEP;
        }
      }
      if (acc > STEP * 4) acc = 0;
      if (S.phase === 'race') raceFx(g, dt);
      if (S.phase === 'finish' && S.phaseT > (g.mode === 'daily' ? 1.6 : 1.3)) {
        if (g.mode === 'daily') endRun(g); else { S.phase = 'result'; S.phaseT = 0; }
      }
      if (S.phase === 'out' && S.phaseT > 1.1) endRun(g);
    } else if (S.phase === 'result') {
      if (S.phaseT > 3.4) beginRace(g);
      S.rt += dt;
    }
    updateWorld(g, dt);
  }

  function raceFx(g, dt) {
    var R = S.R, T = S.T;
    S.dustT -= dt;
    if (!R.air && R.v > 6 && S.dustT <= 0) {
      S.dustT = 0.07;
      var p = scr(R.x - 0.2, 0, 0);
      g.fx.spray(p.x, p.y, 'rgba(150,140,255,0.6)', 1, Math.PI, 0.5, R.v * 12, 0);
    }
    // bronze line closing in from behind
    var bx = ghostX(T.vb, R.t), gapM = R.x - bx;
    S.closing = g.mode === 'daily' ? 0 : C(1 - (gapM - 0.5) / 4, 0, 1);
    if (S.closing > 0.2) {
      S.heartT -= dt;
      if (S.heartT <= 0) { S.heartT = 0.55 - 0.3 * S.closing; TA.tone({ f: 90, f2: 50, d: 0.12, type: 'sine', v: 0.25 * S.closing }); }
    }
  }

  function medalFor(t, T) { return t <= T.gold ? 'gold' : t <= T.silver ? 'silver' : t <= T.bronze ? 'bronze' : null; }

  function finishRace(g) {
    var R = S.R, T = S.T, t = R.ft, m = medalFor(t, T);
    S.phase = 'finish'; S.phaseT = 0;
    var pts = 0, n = g.mode === 'daily' ? 7 : S.race;
    if (m) pts += Math.round(MEDAL[m].pts * (1 + 0.25 * (n - 1)));
    pts += Math.round(Math.max(0, T.bronze - t) * 100);
    g.addScore(pts);
    S.lastRes = { t: t, m: m, pts: pts, n: S.race, D: T.D, perf: R.perf, strides: R.perf + R.good + R.bad + R.miss, clean: R.clean, hs: T.hs.length };
    S.results.push(S.lastRes);
    S.cleanAll += R.clean; S.hurdlesAll += T.hs.length;
    if (m) { S.medals++; if (m === 'gold') S.golds++; }
    if (!S.bestTime || t < S.bestTime) S.bestTime = t;
    g.stat('golds', S.golds);
    S.crowd = 1;
    for (var i = 0; i < 26; i++) S.flashes.push({ x: Math.random() * W, y: 90 + Math.random() * 150, t: -Math.random() * 1.2, life: 0.18 + Math.random() * 0.15 });
    g.fx.flash(m ? MEDAL[m].c : '#ffffff', 0.32);
    g.fx.shake(5, 0.25);
    var colors = [COL.gold, COL.cyan, COL.pink, COL.green, COL.violet];
    for (var k = 0; k < 5; k++) g.fx.spray(60 + k * 70, 100, colors[k], 10, Math.PI / 2, 1.2, 200, 300);
    roar(m ? 0.24 : 0.12);
    if (m) g.sfx('win'); else g.sfx('miss');
    g.buzz(m === 'gold' ? [20, 40, 20, 40, 60] : 30);
  }
  function outRace(g) {
    S.phase = 'out'; S.phaseT = 0;
    S.lastRes = { t: S.R.t, m: null, out: true, n: S.race, D: S.T.D, perf: S.R.perf, clean: S.R.clean };
    S.cleanAll += S.R.clean; S.hurdlesAll += S.R.hi;
    feedback('BRONZE LINE PASSED', COL.bronze);
    g.fx.flash(COL.bronze, 0.3); g.fx.shake(6, 0.3);
    TA.tone({ f: 220, f2: 110, d: 0.4, type: 'sawtooth', v: 0.14 });
  }
  function roar(v) {
    TA.tone({ noise: true, f: 900, f2: 1500, d: 1.4, v: v, q: 0.7 });
    TA.tone({ noise: true, f: 2200, f2: 800, d: 1.1, v: v * 0.6, at: 0.2, hp: true });
  }
  function endRun(g) {
    var daily = g.mode === 'daily', L = S.lastRes || {};
    var perfPct = S.allStrides ? Math.round(S.allPerf / S.allStrides * 100) : 0;
    var msg, stats;
    if (daily) {
      msg = L.out ? 'Too slow today: the bronze time was ' + fmt(S.T.bronze) + ' s.' : (L.m ? MEDAL[L.m].label.charAt(0) + MEDAL[L.m].label.slice(1).toLowerCase() + ' on today\'s track in ' + fmt(L.t) + ' s.' : 'No medal today: ' + fmt(L.t) + ' s against a bronze time of ' + fmt(S.T.bronze) + ' s.');
      stats = [['Time', L.out ? 'DNF' : fmt(L.t) + ' s'], ['Medal', L.m ? MEDAL[L.m].label : 'none'], ['Clean hurdles', S.cleanAll + ' of ' + S.T.hs.length], ['Perfect strides', perfPct + '%']];
    } else {
      msg = 'The bronze line caught you in race ' + S.race + ' (' + S.T.D + ' m).';
      stats = [['Medals', S.medals], ['Golds', S.golds], ['Best time', S.bestTime ? fmt(S.bestTime) + ' s' : '-'], ['Perfect strides', perfPct + '%']];
    }
    g.over({ title: daily ? 'Race over' : 'Out of the medals', message: msg, stats: stats, delay: 350 });
  }
  function fmt(t) { return t.toFixed(2); }

  function updateWorld(g, dt) {
    var R = S.R;
    var targetPpm = 31 - 5 * C(R.v / VMAX, 0, 1);
    S.ppm += (targetPpm - S.ppm) * (1 - Math.exp(-2 * dt));
    var want = R.x - 0.6 - R.v * 0.06;
    S.camX += (want - S.camX) * (1 - Math.exp(-10 * dt));
    for (var i = S.flashes.length - 1; i >= 0; i--) { var f = S.flashes[i]; f.t += dt; if (f.t > f.life) S.flashes.splice(i, 1); }
    if (S.crowd > 0.3 && Math.random() < S.crowd * 0.5) S.flashes.push({ x: Math.random() * W, y: 90 + Math.random() * 150, t: 0, life: 0.15 + Math.random() * 0.15 });
    // speed streaks
    var sp = R.v * S.ppm;
    if (R.v > 7 && S.streaks.length < 18 && Math.random() < (R.v - 7) * 0.12) S.streaks.push({ x: W + 20, y: 70 + Math.random() * 330, l: 30 + Math.random() * 70 });
    for (var k = S.streaks.length - 1; k >= 0; k--) { var s = S.streaks[k]; s.x -= sp * 1.6 * dt; if (s.x + s.l < -20) S.streaks.splice(k, 1); }
    // knocked hurdles tumble forward
    var hs = S.T.hs;
    for (var j = 0; j < hs.length; j++) if (hs[j].knock > 0 && hs[j].knock < 2) { hs[j].knock = Math.min(2, hs[j].knock + dt * 4); hs[j].x += hs[j].kv * 0.12 * dt; }
  }

  /* attract mode on the start screen: a gentle jog */
  function idle(g, dt) {
    if (!S) return;
    if (g.state() === 'ready') {
      var R = S.R, T = S.T, vp = ghostV(T.D, T.silver * 1.01);
      S.attract += dt; S.rt = S.attract - 0.8;
      if (S.rt > T.silver + 2.5) { S.attract = 0; S.rt = -0.8; S.camX = -2; }
      R.x = Math.min(T.D + 2, ghostX(vp, S.rt)); R.v = S.rt > T.silver ? 0 : ghostSpeed(vp, S.rt);
      updateWorld(g, dt);
    } else {
      S.phaseT += dt; S.rt += dt;
      if (S.crowd > 0) S.crowd = Math.max(0, S.crowd - dt * 0.35);
      S.R.v *= Math.exp(-1.6 * dt); S.R.x += S.R.v * dt;
      updateWorld(g, dt);
    }
  }

  /* ---------- drawing ---------- */
  var VPX = 200, X0 = 92, LG = [380, 326, 282], LB = [262, 302, 350, 410], SKEW = 0.42, BODY = 1.15;
  function sOf(y) { return (y - 3) / 377; }
  function sxAt(x, y) { return VPX + (X0 + (x - S.camX) * S.ppm - VPX) * sOf(y) + (380 - y) * SKEW; }
  function scr(x, hm, lane) { var y = LG[lane || 0], s = sOf(y); return { x: sxAt(x, y), y: y - hm * S.ppm * s, s: s }; }

  var crowd = null, CW = 900;
  function buildCrowd() {
    var r = TA.rng(4242), pal = ['#8B5CF6', '#4D8DFF', '#35D9F2', '#F472B6', '#A3E635', '#FFD166', '#c9d3ff'];
    crowd = [];
    for (var row = 0; row < 9; row++) {
      for (var x = 0; x < CW; x += 7 + r() * 5) {
        if (r() < 0.12) continue;
        crowd.push({ x: x, row: row, c: pal[Math.floor(r() * pal.length)], b: 0.25 + r() * 0.35, ph: r() * 6.28 });
      }
    }
  }

  function drawBg(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, 262);
    gr.addColorStop(0, '#05060d'); gr.addColorStop(1, '#141a33');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 262);
    // floodlights
    var fl = 0.5 + S.crowd * 0.5;
    TA.glow(ctx, 40, 72, 120, '#4D8DFF', 0.22 * fl);
    TA.glow(ctx, 360, 72, 120, '#8B5CF6', 0.22 * fl);
    ctx.fillStyle = '#1a2040'; ctx.fillRect(20, 68, 40, 10); ctx.fillRect(340, 68, 40, 10);
    ctx.fillStyle = 'rgba(244,247,255,' + (0.6 + 0.4 * fl) + ')';
    for (var l = 0; l < 4; l++) { ctx.fillRect(23 + l * 9, 70, 7, 6); ctx.fillRect(343 + l * 9, 70, 7, 6); }
    // stands
    var off = ((S.camX * S.ppm * 0.28) % CW + CW) % CW, t = g.t;
    for (var r = 0; r < 9; r++) {
      var y = 96 + r * 16;
      ctx.fillStyle = r % 2 ? '#0d1124' : '#10152c';
      ctx.fillRect(0, y - 8, W, 16);
    }
    if (!crowd) buildCrowd();
    var ex = S.crowd;
    for (var i = 0; i < crowd.length; i++) {
      var d = crowd[i], x = d.x - off; if (x < -6) x += CW; if (x > W + 6) continue;
      var yy = 92 + d.row * 16 - (ex > 0.05 ? Math.max(0, Math.sin(t * 9 + d.ph)) * 4 * ex : Math.sin(t * 1.3 + d.ph) * 0.6);
      ctx.globalAlpha = Math.min(1, d.b + ex * 0.6);
      ctx.fillStyle = d.c;
      ctx.fillRect(x, yy, 4, 5);
      ctx.fillRect(x + 0.5, yy - 3, 3, 3);
    }
    ctx.globalAlpha = 1;
    // camera flashes
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var f = 0; f < S.flashes.length; f++) {
      var fx = S.flashes[f]; if (fx.t < 0) continue;
      var a = 1 - fx.t / fx.life;
      TA.glow(ctx, fx.x, fx.y, 16, '#ffffff', 0.8 * a);
      ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.fillRect(fx.x - 1.5, fx.y - 1.5, 3, 3);
    }
    ctx.restore();
    // ad wall
    ctx.fillStyle = '#0a0d1c'; ctx.fillRect(0, 238, W, 24);
    var woff = ((S.camX * S.ppm * 0.7) % 120 + 120) % 120;
    for (var p = -1; p < 5; p++) {
      var px = p * 120 - woff, cc = [COL.violet, COL.cyan, COL.pink, COL.blue][((p + Math.floor(S.camX * S.ppm * 0.7 / 120)) % 4 + 4) % 4];
      ctx.fillStyle = cc; ctx.globalAlpha = 0.18 + ex * 0.4;
      ctx.fillRect(px + 6, 242, 108, 14);
      ctx.globalAlpha = 0.9; ctx.fillRect(px + 6, 255, 108, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawTrack(g, ctx) {
    // lanes
    var lc = ['#1a1240', '#1d1548', '#211852'];
    for (var i = 0; i < 3; i++) {
      var y0 = LB[2 - i], y1 = LB[3 - i];
      var gr = ctx.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, lc[i]); gr.addColorStop(1, '#2a1b5e');
      ctx.fillStyle = gr; ctx.fillRect(0, y0, W, y1 - y0);
    }
    ctx.strokeStyle = 'rgba(244,247,255,0.55)'; ctx.lineWidth = 1.5;
    for (var b = 0; b < 4; b++) { ctx.beginPath(); ctx.moveTo(0, LB[b]); ctx.lineTo(W, LB[b]); ctx.stroke(); }
    // curb
    ctx.fillStyle = '#0c0f1f'; ctx.fillRect(0, 410, W, 12);
    ctx.fillStyle = 'rgba(139,92,246,0.7)'; ctx.fillRect(0, 410, W, 2);
    // distance lines every 10 m, start and finish
    var T = S.T, x0 = Math.floor((S.camX - 4) / 10) * 10, x1 = S.camX + 22;
    for (var m = Math.max(0, x0); m <= Math.min(T.D, x1); m += 10) {
      if (m === 0 || m === T.D) continue;
      line(ctx, m, 'rgba(244,247,255,0.14)', 2);
      var px = sxAt(m, 416);
      if (px > -20 && px < W + 20) TA.text(ctx, m + ' m', px, 417, 9, 'rgba(201,211,255,0.55)', 'center', '700');
    }
    line(ctx, 0, 'rgba(244,247,255,0.8)', 3);
    // finish: checkered band + gantry
    var fx0 = sxAt(T.D, LB[3]), fx1 = sxAt(T.D, LB[0]);
    if (fx0 > -60 && fx0 < W + 80) {
      for (var c = 0; c < 12; c++) {
        var ya = LB[0] + (LB[3] - LB[0]) * c / 12, yb = LB[0] + (LB[3] - LB[0]) * (c + 1) / 12;
        var xa = sxAt(T.D, ya), xb = sxAt(T.D, yb), w = 6 * sOf(ya);
        ctx.fillStyle = c % 2 ? '#ffffff' : '#20244a';
        ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xa + w, ya); ctx.lineTo(xb + w, yb); ctx.lineTo(xb, yb); ctx.closePath(); ctx.fill();
        ctx.fillStyle = c % 2 ? '#20244a' : '#ffffff';
        ctx.beginPath(); ctx.moveTo(xa + w, ya); ctx.lineTo(xa + 2 * w, ya); ctx.lineTo(xb + 2 * w, yb); ctx.lineTo(xb + w, yb); ctx.closePath(); ctx.fill();
      }
      // gantry posts and banner
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fx0, LB[3]); ctx.lineTo(fx0, 186); ctx.moveTo(fx1, LB[0]); ctx.lineTo(fx1, 176); ctx.stroke();
      ctx.fillStyle = 'rgba(8,10,18,0.85)';
      ctx.beginPath(); ctx.moveTo(fx1, 160); ctx.lineTo(fx0, 168); ctx.lineTo(fx0, 192); ctx.lineTo(fx1, 182); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'FINISH', (fx0 + fx1) / 2, 176, 14, COL.gold);
      TA.glow(ctx, (fx0 + fx1) / 2, 176, 60, COL.gold, 0.25 + S.crowd * 0.4);
    }
  }
  function line(ctx, x, color, w) {
    var a = sxAt(x, LB[0]), b = sxAt(x, LB[3]);
    if (Math.max(a, b) < -10 || Math.min(a, b) > W + 10) return;
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a, LB[0]); ctx.lineTo(b, LB[3]); ctx.stroke();
  }

  function drawHurdle(ctx, h, lane, player) {
    var yT = LB[2 - lane] + 7, yB = LB[3 - lane] - 7;
    if (lane === 0) { yT = LB[2] + 9; yB = LB[3] - 9; }
    var xb = sxAt(h.x, yB), xt = sxAt(h.x, yT);
    if (Math.max(xb, xt) < -40 || Math.min(xb, xt) > W + 40) return;
    var sB = sOf(yB), sT = sOf(yT), hb = h.h * S.ppm * sB, ht = h.h * S.ppm * sT;
    var k = player ? h.knock : 0;
    var hc = player && h.knock ? '#ff8fbf' : COL.pink;
    if (k > 0) {
      var ang = Math.min(1, k) * 1.45; // tips forward
      ctx.save();
      ctx.strokeStyle = '#7c6aa8'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(xb, yB); ctx.lineTo(xb + Math.sin(ang) * hb, yB - Math.cos(ang) * hb); ctx.moveTo(xt, yT); ctx.lineTo(xt + Math.sin(ang) * ht, yT - Math.cos(ang) * ht); ctx.stroke();
      ctx.strokeStyle = hc; ctx.lineWidth = 6 * sB;
      ctx.beginPath(); ctx.moveTo(xb + Math.sin(ang) * hb, yB - Math.cos(ang) * hb); ctx.lineTo(xt + Math.sin(ang) * ht, yT - Math.cos(ang) * ht); ctx.stroke();
      ctx.restore();
      return;
    }
    // feet
    ctx.strokeStyle = '#6d6497'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(xb - 10 * sB, yB); ctx.lineTo(xb + 2, yB); ctx.moveTo(xt - 10 * sT, yT); ctx.lineTo(xt + 2, yT); ctx.stroke();
    // posts
    ctx.strokeStyle = '#c9d3ff'; ctx.lineWidth = 2.2 * sB;
    ctx.beginPath(); ctx.moveTo(xb, yB); ctx.lineTo(xb, yB - hb); ctx.moveTo(xt, yT); ctx.lineTo(xt, yT - ht); ctx.stroke();
    // bar with glow
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(244,114,182,0.3)'; ctx.lineWidth = 14 * sB; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(xb, yB - hb + 2); ctx.lineTo(xt, yT - ht + 2); ctx.stroke();
    ctx.restore();
    // the top board: a slanted plank, white with pink bands
    var th = 0.16 * S.ppm;
    ctx.fillStyle = '#fff0f7';
    ctx.beginPath(); ctx.moveTo(xb, yB - hb); ctx.lineTo(xt, yT - ht); ctx.lineTo(xt, yT - ht + th * sT); ctx.lineTo(xb, yB - hb + th * sB); ctx.closePath(); ctx.fill();
    ctx.fillStyle = hc;
    for (var bnd = 0; bnd < 2; bnd++) {
      var f0 = 0.2 + bnd * 0.4, f1 = f0 + 0.2;
      var p0x = xb + (xt - xb) * f0, p0y = (yB - hb) + ((yT - ht) - (yB - hb)) * f0, p1x = xb + (xt - xb) * f1, p1y = (yB - hb) + ((yT - ht) - (yB - hb)) * f1;
      ctx.beginPath(); ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y); ctx.lineTo(p1x, p1y + th * sT); ctx.lineTo(p0x, p0y + th * sB); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = hc; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(xb, yB - hb); ctx.lineTo(xt, yT - ht); ctx.lineTo(xt, yT - ht + th * sT); ctx.lineTo(xb, yB - hb + th * sB); ctx.closePath(); ctx.stroke();
  }

  /* takeoff zone for the next hurdle, worked out from the current speed */
  function drawZone(ctx) {
    var R = S.R, h = S.T.hs[R.hi];
    if (!h || S.phase !== 'race' || R.v < 1) return;
    var u = h.h / (4 * YJ), disc = Math.sqrt(Math.max(0, 1 - 4 * u));
    var ulo = (1 - disc) / 2, uhi = (1 + disc) / 2;
    var far = h.x - R.v * T_AIR * uhi, near = h.x - R.v * T_AIR * ulo;
    var y0 = LB[2] + 4, y1 = LB[3] - 4;
    var a0 = sxAt(far, y1), a1 = sxAt(near, y1), b0 = sxAt(far, y0), b1 = sxAt(near, y0);
    if (Math.max(a1, b1) < -10 || Math.min(a0, b0) > W) return;
    var inZone = R.x >= far && R.x <= near && !R.air;
    var al = S.race >= 7 && S.T.hs.length ? 0.13 : 0.2;
    ctx.fillStyle = inZone ? 'rgba(163,230,53,0.38)' : 'rgba(53,217,242,' + al + ')';
    ctx.beginPath(); ctx.moveTo(a0, y1); ctx.lineTo(a1, y1); ctx.lineTo(b1, y0); ctx.lineTo(b0, y0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = inZone ? COL.green : 'rgba(53,217,242,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(a0, y1); ctx.lineTo(b0, y0); ctx.moveTo(a1, y1); ctx.lineTo(b1, y0); ctx.stroke();
  }

  /* runner figure: x, gy in px; u = px per metre */
  function limb(ctx, pts, w, col) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
  }
  function pose(ph, mode, k, lean) {
    // returns joint list in metres relative to the feet point (x right, y up)
    var hipY = 0.98, J = { legs: [], arms: [] };
    var bob = mode === 'stand' ? 0 : 0.05 * Math.abs(Math.sin(ph * TAU * 2));
    if (mode === 'set') { hipY = 0.62; lean = 1.05; }
    J.hip = [0, hipY - bob];
    J.sh = [J.hip[0] + Math.sin(lean) * 0.62, J.hip[1] + Math.cos(lean) * 0.62];
    J.head = [J.sh[0] + Math.sin(lean) * 0.2, J.sh[1] + Math.cos(lean) * 0.2];
    for (var l = 0; l < 2; l++) {
      var a = TAU * (ph + l * 0.5), th, ps, ar, fa;
      th = 0.78 * Math.sin(a); ps = th - (0.15 + 1.45 * Math.max(0, Math.cos(a - 0.5)));
      ar = -0.95 * Math.sin(a); fa = ar + 1.3;
      if (mode === 'set') { th = l ? -0.25 : 1.15; ps = l ? -1.1 : -0.25; ar = 0.15; fa = 0.2; }
      if (mode === 'stand') { th = l ? -0.1 : 0.12; ps = th - 0.05; ar = l ? -0.2 : 0.25; fa = ar + 0.5; }
      if (mode === 'air') {
        var lt = l ? -0.75 : 1.4, lp = l ? 0.85 : 1.55, at = l ? -1.0 : 0.85, af = l ? -0.2 : 1.25;
        th += (lt - th) * k; ps += (lp - ps) * k; ar += (at - ar) * k; fa += (af - fa) * k;
      }
      var kn = [J.hip[0] + Math.sin(th) * 0.48, J.hip[1] - Math.cos(th) * 0.48];
      var ft = [kn[0] + Math.sin(ps) * 0.48, kn[1] - Math.cos(ps) * 0.48];
      J.legs.push([J.hip[0], J.hip[1], kn[0], kn[1], ft[0], ft[1]]);
      var el = [J.sh[0] + Math.sin(ar) * 0.3, J.sh[1] - Math.cos(ar) * 0.3];
      var hd = [el[0] + Math.sin(fa) * 0.28, el[1] - Math.cos(fa) * 0.28];
      J.arms.push([J.sh[0], J.sh[1], el[0], el[1], hd[0], hd[1]]);
    }
    return J;
  }
  function drawRunner(ctx, x, gy, u, o) {
    var J = pose(o.ph, o.mode, o.k || 0, o.lean);
    // feet should touch the ground when running: lift by lowest foot
    var low = Math.min(J.legs[0][5], J.legs[1][5]);
    var lift = -low;
    ctx.save();
    ctx.translate(x, gy - o.y * u);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(u * BODY, -u * BODY);
    ctx.translate(0, lift);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    var col = o.col, glowC = o.glow || col;
    // back limbs first (darker), then torso, then front limbs
    var back = 1, front = 0;
    for (var pass = 0; pass < 2; pass++) {
      var wide = pass === 0, w = wide ? 0.3 : 0.11;
      ctx.globalAlpha = (o.alpha == null ? 1 : o.alpha) * (wide ? 0.22 : 1);
      var dim = wide ? glowC : o.back || col;
      limb(ctx, J.legs[back], w, dim); limb(ctx, J.arms[back], w * 0.9, dim);
      limb(ctx, [J.hip[0], J.hip[1], J.sh[0], J.sh[1]], wide ? 0.34 : 0.15, wide ? glowC : col);
      limb(ctx, J.legs[front], w, wide ? glowC : col); limb(ctx, J.arms[front], w * 0.9, wide ? glowC : col);
    }
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(J.head[0], J.head[1], 0.15, 0, TAU); ctx.fill();
    if (o.band) { ctx.strokeStyle = o.band; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(J.head[0], J.head[1], 0.16, 0.2, 1.6); ctx.stroke(); }
    ctx.restore();
  }

  function playerPose(R) {
    var P = period(R.v), u = C(R.st / P, 0, 1), o = { ph: (R.legs + u) * 0.5, mode: 'run', lean: 0.12 + 0.3 * C(R.v / VMAX, 0, 1) + S.tilt * 2, y: R.y };
    if (S.phase === 'count') { o.mode = 'set'; o.ph = 0; }
    if (R.v < 0.3 && S.phase === 'race' && R.t < 0.6) o.mode = 'set';
    if (R.air) { o.mode = 'air'; o.k = C(Math.sin(Math.PI * R.jt / T_AIR) * 1.8, 0, 1); o.lean = 0.5; }
    if (R.stun > 0) { var k = 1 - R.stun / STUN; o.rot = Math.sin(Math.PI * k) * 1.1; o.alpha = 0.6 + 0.4 * Math.abs(Math.sin(k * 30)); }
    if (S.phase === 'finish' || S.phase === 'result' || S.phase === 'out') { o.lean = 0.05; if (R.v < 0.8 && !R.air && R.stun <= 0) { o.mode = 'stand'; o.ph = 0; } }
    return o;
  }
  function ghostPose(V, x, t, T) {
    var v = ghostSpeed(V, t), y = 0, mode = 'run', k = 0;
    var half = Math.max(1, v) * T_AIR * 0.5;
    for (var i = 0; i < T.hs.length; i++) {
      var d = x - T.hs[i].x;
      if (d > -half && d < half) { var uu = (d + half) / (2 * half); y = 4 * YJ * uu * (1 - uu); mode = 'air'; k = C(Math.sin(Math.PI * uu) * 1.8, 0, 1); break; }
    }
    var strideLen = Math.max(0.6, v * period(v));
    return { ph: x / strideLen * 0.5, mode: t <= 0 ? 'set' : mode, k: k, lean: 0.12 + 0.3 * C(v / VMAX, 0, 1), y: y };
  }

  function draw(g, ctx) {
    if (!S) return;
    var R = S.R, T = S.T, t = (S.phase === 'count' && g.state() !== 'ready') ? 0 : Math.max(0, S.rt);
    drawBg(g, ctx);
    drawTrack(g, ctx);
    // speed streaks
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < S.streaks.length; k++) {
      var s = S.streaks[k];
      ctx.strokeStyle = 'rgba(53,217,242,' + C((R.v - 7) / 5, 0, 0.5) + ')'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.l, s.y); ctx.stroke();
    }
    ctx.restore();
    // ghosts in the back lanes
    var lanes = [{ V: T.vg, lane: 2, col: COL.gold, back: '#b8913e', label: 'GOLD' }, { V: T.vs, lane: 1, col: COL.silver, back: '#8c93b8', label: 'SILVER' }];
    for (var gI = 0; gI < 2; gI++) {
      var L = lanes[gI], gx = Math.min(T.D + 30, ghostX(L.V, t));
      for (var h = 0; h < T.hs.length; h++) drawHurdle(ctx, T.hs[h], L.lane, false);
      var gp = scr(gx, 0, L.lane), go = ghostPose(L.V, gx, t, T);
      go.col = L.col; go.back = L.back; go.alpha = 0.62;
      if (gp.x > -30 && gp.x < W + 30) {
        // ghost trail
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var gv = ghostSpeed(L.V, t);
        if (gv > 3) { var tg = ctx.createLinearGradient(gp.x - gv * 4, 0, gp.x, 0); tg.addColorStop(0, 'rgba(0,0,0,0)'); tg.addColorStop(1, L.col); ctx.globalAlpha = 0.18; ctx.fillStyle = tg; ctx.fillRect(gp.x - gv * 4, gp.y - 1.5 * S.ppm * gp.s - go.y * S.ppm * gp.s, gv * 4, 1.2 * S.ppm * gp.s); }
        ctx.restore();
        drawRunner(ctx, gp.x, gp.y, S.ppm * gp.s, go);
        TA.text(ctx, L.label, gp.x + 4, gp.y - (2.35 + go.y) * S.ppm * gp.s, 9, L.col, 'center', '800');
      }
    }
    // player lane
    drawZone(ctx);
    for (var h2 = 0; h2 < T.hs.length; h2++) drawHurdle(ctx, T.hs[h2], 0, true);
    // bronze line
    if ((S.phase === 'race' || S.phase === 'out') && g.mode !== 'daily') {
      var bx = ghostX(T.vb, t), b0 = sxAt(bx, LB[3]), b1 = sxAt(bx, LB[0]);
      if (b0 > -20 && b0 < W + 20) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(240,160,106,0.35)'; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(b0, LB[3]); ctx.lineTo(b1, LB[0]); ctx.stroke();
        ctx.strokeStyle = COL.bronze; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(b0, LB[3]); ctx.lineTo(b1, LB[0]); ctx.stroke();
        ctx.restore();
        TA.text(ctx, 'BRONZE', b1 + 2, LB[0] - 8, 9, COL.bronze, 'center', '800');
      }
    }
    // player shadow + runner
    var pp = scr(R.x, 0, 0), po = g.state() === 'ready' ? ghostPose(ghostV(T.D, T.silver * 1.01), R.x, S.rt, T) : playerPose(R);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(pp.x + 2, pp.y + 2, Math.max(6, 14 - po.y * 6), 3.5, 0, 0, TAU); ctx.fill();
    po.col = '#eafcff'; po.glow = COL.cyan; po.back = '#7fb6c9'; po.band = COL.pink;
    // motion smear behind the runner at speed
    if (R.v > 5) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var sg = ctx.createLinearGradient(pp.x - R.v * 7, 0, pp.x, 0);
      sg.addColorStop(0, 'rgba(53,217,242,0)'); sg.addColorStop(1, 'rgba(53,217,242,0.35)');
      ctx.fillStyle = sg; ctx.fillRect(pp.x - R.v * 7, pp.y - (1.7 + R.y) * S.ppm, R.v * 7, 1.1 * S.ppm);
      ctx.restore();
    }
    TA.glow(ctx, pp.x + 6, pp.y - (1.0 + po.y) * S.ppm, 46, COL.cyan, 0.22 + S.pulse * 0.25);
    drawRunner(ctx, pp.x, pp.y, S.ppm, po);
    // off-screen ghost markers
    for (var q = 0; q < 2; q++) {
      var L2 = lanes[q], gx2 = ghostX(L2.V, t), gs = scr(gx2, 0, L2.lane);
      if (gs.x > W - 6 && gx2 < T.D + 1 && S.phase !== 'count') {
        var dm = gx2 - R.x, yy = gs.y - 26;
        ctx.fillStyle = L2.col; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.moveTo(W - 4, yy); ctx.lineTo(W - 14, yy - 7); ctx.lineTo(W - 14, yy + 7); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        TA.text(ctx, '+' + dm.toFixed(1) + ' m', W - 18, yy, 11, L2.col, 'right', '800');
      }
    }
    drawDeck(g, ctx);
  }

  /* lower panel: progress strip, stride meter, hints */
  function drawDeck(g, ctx) {
    var R = S.R, T = S.T, t = (S.phase === 'count' && g.state() !== 'ready') ? 0 : Math.max(0, S.rt);
    var gr = ctx.createLinearGradient(0, 422, 0, H);
    gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(1, '#080A12');
    ctx.fillStyle = gr; ctx.fillRect(0, 422, W, H - 422);
    if (S.closing > 0) {
      ctx.fillStyle = 'rgba(240,160,106,' + (0.08 + 0.14 * S.closing * (0.5 + 0.5 * Math.sin(g.t * 10))) + ')';
      ctx.fillRect(0, 422, W, 4);
    }
    // progress strip
    var px0 = 28, px1 = W - 28, py = 446, sc = (px1 - px0) / T.D;
    ctx.strokeStyle = 'rgba(201,211,255,0.25)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px0, py); ctx.lineTo(px1, py); ctx.stroke();
    ctx.strokeStyle = COL.cyan; ctx.beginPath(); ctx.moveTo(px0, py); ctx.lineTo(px0 + C(R.x, 0, T.D) * sc, py); ctx.stroke();
    ctx.lineCap = 'butt';
    for (var i = 0; i < T.hs.length; i++) {
      var hx = px0 + T.hs[i].x * sc;
      ctx.fillStyle = i < R.hi ? 'rgba(244,114,182,0.35)' : COL.pink;
      ctx.fillRect(hx - 1, py - 7, 2, 7);
    }
    ctx.fillStyle = COL.white; ctx.fillRect(px1 - 1, py - 10, 2, 14);
    var dots = [[g.mode === 'daily' ? -1 : ghostX(T.vb, t), COL.bronze, 3.5], [ghostX(T.vs, t), COL.silver, 4], [ghostX(T.vg, t), COL.gold, 4], [R.x, COL.cyan, 5.5]];
    for (var d = 0; d < dots.length; d++) {
      if (dots[d][0] < 0) continue;
      var dx = px0 + C(dots[d][0], 0, T.D) * sc;
      ctx.fillStyle = dots[d][1]; ctx.beginPath(); ctx.arc(dx, py, dots[d][2], 0, TAU); ctx.fill();
    }
    TA.text(ctx, Math.max(0, T.D - R.x).toFixed(0) + ' m to go', px0, py + 16, 11, COL.dim, 'left', '700');
    TA.text(ctx, Math.round(R.v * 3.6) + ' km/h', px1, py + 16, 11, R.v > 9.5 ? COL.cyan : COL.dim, 'right', '800');

    // feedback word
    if (S.fbT > 0 && S.fb) {
      var a = C(S.fbT / 0.3, 0, 1), pop = 1 + Math.max(0, S.fbT - 0.65) * 2;
      ctx.globalAlpha = a; TA.text(ctx, S.fb.s, W / 2, 486, Math.round(20 * pop), S.fb.c); ctx.globalAlpha = 1;
    }
    // stride meter
    var mx0 = 36, mx1 = W - 36, my = 512, mh = 26, mw = mx1 - mx0;
    var P = period(R.v), peakX = mx0 + mw * 0.78, perS = mw * 0.78 / P;
    TA.rrect(ctx, mx0, my, mw, mh, 13); ctx.fillStyle = '#141936'; ctx.fill();
    ctx.save(); TA.rrect(ctx, mx0, my, mw, mh, 13); ctx.clip();
    // windows
    ctx.fillStyle = 'rgba(163,230,53,0.25)'; ctx.fillRect(peakX - GOOD * perS, my, 2 * GOOD * perS, mh);
    ctx.fillStyle = 'rgba(255,209,102,0.45)'; ctx.fillRect(peakX - PERF * perS, my, 2 * PERF * perS, mh);
    ctx.fillStyle = 'rgba(244,114,182,0.14)'; ctx.fillRect(peakX + GOOD * perS, my, mw, mh);
    // fill
    var active = (S.phase === 'race' || S.phase === 'count') && !R.air && R.stun <= 0 && g.state() !== 'ready';
    var fillW = active ? C(R.st * perS, 0, mw) : 0;
    var inPerf = active && Math.abs(R.st - P) <= PERF, inGood = active && Math.abs(R.st - P) <= GOOD;
    var fg = ctx.createLinearGradient(mx0, 0, mx0 + mw, 0);
    fg.addColorStop(0, '#4D8DFF'); fg.addColorStop(0.7, '#35D9F2'); fg.addColorStop(1, '#F472B6');
    ctx.fillStyle = fg; ctx.globalAlpha = 0.85; ctx.fillRect(mx0, my, fillW, mh); ctx.globalAlpha = 1;
    ctx.restore();
    // peak marker
    ctx.strokeStyle = inPerf ? '#ffffff' : COL.gold; ctx.lineWidth = inPerf ? 4 : 2.5;
    ctx.beginPath(); ctx.moveTo(peakX, my - 6); ctx.lineTo(peakX, my + mh + 6); ctx.stroke();
    if (inPerf) TA.glow(ctx, peakX, my + mh / 2, 40, COL.gold, 0.7);
    else if (inGood) TA.glow(ctx, peakX, my + mh / 2, 28, COL.green, 0.4);
    // needle
    if (active) {
      var nx = mx0 + fillW;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(nx - 2, my - 3, 4, mh + 6);
    }
    TA.rrect(ctx, mx0, my, mw, mh, 13); ctx.strokeStyle = inPerf ? COL.gold : 'rgba(139,92,246,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    var label = R.air ? 'IN THE AIR' : R.stun > 0 ? 'GET UP!' : 'STRIDE';
    TA.text(ctx, label, mx0 + 12, my + mh / 2 + 1, 11, R.air ? COL.cyan : R.stun > 0 ? COL.red : 'rgba(244,247,255,0.75)', 'left', '800');
    TA.text(ctx, 'PEAK', peakX, my + mh + 14, 10, COL.gold, 'center', '800');
    if (R.streak >= 2) TA.text(ctx, 'RHYTHM x' + R.streak, mx0 + 4, my + mh + 14, 11, COL.gold, 'left', '800');
    // hint
    var hy = 584;
    if (S.phase === 'result') {
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(g.t * 5);
      TA.text(ctx, S.phaseT > 0.7 ? 'TAP or press Space for the next race' : 'Next race coming up', W / 2, hy + 10, 14, '#ffffff', 'center', '800');
      ctx.globalAlpha = 1;
      return;
    }
    TA.text(ctx, 'TAP on the peak to stride', W / 2, hy, 13, 'rgba(244,247,255,0.8)', 'center', '700');
    TA.text(ctx, 'HOLD or SWIPE UP to jump', W / 2, hy + 20, 13, COL.cyan, 'center', '700');
    TA.text(ctx, 'Keys: Space stride, Up jump', W / 2, hy + 40, 10.5, COL.dim, 'center', '600');
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var T = S.T, R = S.R, t = (S.phase === 'count' && g.state() !== 'ready') ? 0 : Math.max(0, S.rt);
    var gr = ctx.createLinearGradient(0, 0, 0, 62);
    gr.addColorStop(0, 'rgba(8,10,18,0.95)'); gr.addColorStop(1, 'rgba(8,10,18,0.55)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 62);
    var daily = g.mode === 'daily';
    TA.text(ctx, daily ? "TODAY'S TRACK" : 'RACE ' + S.race, 14, 18, 13, COL.cyan, 'left', '900');
    TA.text(ctx, T.D + ' m  ·  ' + T.hs.length + ' hurdles', 14, 38, 11, COL.dim, 'left', '700');
    var shown = S.phase === 'finish' || S.phase === 'result' ? (S.lastRes ? S.lastRes.t : t) : (S.phase === 'out' ? (S.lastRes ? S.lastRes.t : t) : (R.fin ? R.ft : t));
    TA.text(ctx, fmt(Math.max(0, shown)), W / 2, 26, 30, '#ffffff', 'center', '900');
    var rows = [['GOLD', T.gold, COL.gold], ['SILVER', T.silver, COL.silver], ['BRONZE', T.bronze, COL.bronze]];
    for (var i = 0; i < 3; i++) {
      var gone = shown > rows[i][1] && !(S.lastRes && S.lastRes.m && S.phase !== 'race');
      ctx.globalAlpha = gone ? 0.32 : 1;
      TA.text(ctx, rows[i][0], W - 58, 13 + i * 15, 9.5, rows[i][2], 'right', '800');
      TA.text(ctx, fmt(rows[i][1]), W - 12, 13 + i * 15, 11, rows[i][2], 'right', '800');
      ctx.globalAlpha = 1;
    }
    // countdown
    var live = g.state() !== 'ready';
    if (S.phase === 'count' && live) {
      var w = S.phaseT < 0.9 ? 'ON YOUR MARKS' : 'SET';
      var k = (S.phaseT % 0.9) / 0.9, sz = w === 'SET' ? 44 : 28;
      ctx.globalAlpha = C(1.4 - k, 0, 1);
      TA.text(ctx, w, W / 2, 170, Math.round(sz * (1 + 0.15 * (1 - TA.ease(k * 3)))), w === 'SET' ? COL.gold : '#ffffff');
      ctx.globalAlpha = 1;
      if (S.race === 1 || g.mode === 'daily') {
        ctx.fillStyle = 'rgba(8,10,18,0.75)'; TA.rrect(ctx, W / 2 - 120, 198, 240, 24, 12); ctx.fill();
        TA.text(ctx, 'Tap on GO, then on every peak', W / 2, 210, 13, '#ffffff', 'center', '700');
      }
    } else if (S.phase === 'race' && S.phaseT < 0.6) {
      ctx.globalAlpha = C(1 - S.phaseT / 0.6, 0, 1);
      TA.text(ctx, 'GO!', W / 2, 170, Math.round(56 + S.phaseT * 30), COL.green);
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'out') {
      ctx.globalAlpha = C(S.phaseT * 3, 0, 1);
      TA.text(ctx, 'OUT OF THE MEDALS', W / 2, 170, 26, COL.bronze);
      ctx.globalAlpha = 1;
    }
    // finish / result card
    if ((S.phase === 'finish' && S.phaseT > 0.35) || S.phase === 'result') {
      var L = S.lastRes, m = L.m, a = C((S.phase === 'result' ? 1 : (S.phaseT - 0.35) * 4), 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, 46, 92, W - 92, 168, 16); ctx.fill();
      ctx.strokeStyle = m ? MEDAL[m].c : COL.dim; ctx.lineWidth = 2; ctx.stroke();
      var mc = m ? MEDAL[m].c : COL.dim;
      // medal disc
      var cx = W / 2, cy = 132, pulse = 1 + 0.06 * Math.sin(g.t * 6);
      TA.glow(ctx, cx, cy, 48 * pulse, mc, 0.5);
      ctx.fillStyle = mc; ctx.beginPath(); ctx.arc(cx, cy, 20 * pulse, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,18,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 14 * pulse, 0, TAU); ctx.stroke();
      TA.text(ctx, m ? String(['gold', 'silver', 'bronze'].indexOf(m) + 1) : '-', cx, cy + 1, 15, '#080A12', 'center', '900');
      TA.text(ctx, m ? MEDAL[m].label + '!' : 'NO MEDAL', cx, 172, 24, mc, 'center', '900');
      TA.text(ctx, fmt(L.t) + ' s   ·   +' + L.pts, cx, 198, 15, '#ffffff', 'center', '800');
      TA.text(ctx, L.perf + ' perfect strides  ·  ' + L.clean + ' of ' + L.hs + ' hurdles clean', cx, 220, 11, COL.dim, 'center', '700');
      if (S.phase === 'result') {
        var nn = S.race + 1, nd = nn <= 8 ? 60 + 20 * (nn - 1) : 200;
        TA.text(ctx, 'Next: race ' + nn + ' · ' + nd + ' m', cx, 241, 12, COL.cyan, 'center', '800');
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- wiring ---------- */
  var STRIDE_KEYS = { Space: 1, ArrowRight: 1, KeyD: 1, KeyJ: 1, KeyL: 1, Enter: 1, NumpadEnter: 1 };
  var JUMP_KEYS = { ArrowUp: 1, KeyW: 1, KeyK: 1, KeyI: 1 };
  var swipe = null;
  if (/[?&]debug\b/.test(location.search)) window.__hurdle = function () {
    return { S: S, makeTrack: makeTrack, refRun: refRun, period: period, medalFactors: medalFactors, ghostX: ghostX,
      newRunner: newRunner, stride: stride, tick: tick, jump: jump, canJump: canJump,
      begin: function (n) { S.race = n - 1; beginRace(TA.current); },
      tune: function (o) { if (o.KP) KP = o.KP; if (o.KG) KG = o.KG; if (o.BAD) BAD = o.BAD; if (o.MISS) MISS = o.MISS; if (o.DRAG) DRAG = o.DRAG; if (o.YJ) YJ = o.YJ; if (o.CLIP) CLIP_LOSS = o.CLIP; if (o.CRASH) CRASH_LOSS = o.CRASH; },
      K: { STEP: STEP, VMAX: VMAX, PERF: PERF, GOOD: GOOD, LATE: LATE, T_AIR: T_AIR, YJ: YJ, HOLD: HOLD, GAPMIN: GAPMIN, REACT: REACT } };
  };
  TA.run({
    slug: 'hurdle-dash', width: W, height: H, maxScale: 1.25,
    waitAt: 0.66,
    coachAt: 0.14,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Win a medal to reach the next race. Races get longer and the hurdles get tighter.' },
      { id: 'daily', label: "Today's run", hint: 'One 200 m track, the same for everyone today. Your best for today is kept.' }
    ],
    /* the starting gun waits for the player's first touch */
    waitForInput: true, waitText: 'Tap to get on your marks',
    seedSalt: 53,
    setup: function (g) { acc = 0; HK = null; newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) { swipe = { y: p.y, done: false }; press(g); },
    move: function (g, p) {
      if (!swipe || swipe.done || !g.ptr.down) return;
      if (swipe.y - p.y > 28) { swipe.done = true; jumpKey(g); }
    },
    up: function (g) { swipe = null; release(g); },
    key: function (g, k) {
      if (STRIDE_KEYS[k]) press(g);
      else if (JUMP_KEYS[k]) jumpKey(g);
    },
    keyup: function (g, k) { if (STRIDE_KEYS[k]) release(g); },
    onPause: function (g) { if (S && S.pend) S.pend = null; }
  });
})();
