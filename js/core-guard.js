/* Core Guard — guard a glowing core with one curved shield.
   Bolts fly in from every side; turn the shield to meet them, switch its
   colour to match coloured bolts, and catch bolts on the very tip of the
   shield to fling them back for a bonus. Waves get faster and denser.
   Every wave is planned ahead and checked by a reachability test that uses a
   slower shield than the real one, so every bolt can always be blocked.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var CX = 200, CY = 330;             // core centre
  var RS = 78;                        // shield radius
  var RC = 20;                        // core radius
  var RSP = 285;                      // bolts start on this circle (some of it is off screen)
  var RSPLIT = 172;                   // splitters break apart here
  var HALF = 0.62;                    // shield half width (rad)
  var EDGE = 0.11;                    // tip zone (rad) that flings a bolt back
  var BR = 6;                         // bolt radius (px)
  var WMAX = 7.0;                     // real shield turn speed (rad/s)
  var W_CHECK = WMAX * 0.85;          // the fairness test assumes a slower shield
  var H_CHECK = HALF - 0.06;          // ...and a narrower one
  var TAP = 0.2;                      // ...and that each colour tap costs this long with no turning
  var BINS = 360, BIN = Math.PI * 2 / BINS;
  var TAU = Math.PI * 2;
  var COLS = ['#35D9F2', '#F472B6', '#FFD166'];
  var COL_NAMES = ['CYAN', 'PINK', 'GOLD'];
  var NEUTRAL = '#c9b8ff', NEUTRAL_GLOW = '#8B5CF6';
  /* touch: colour buttons in the two bottom corners (a tap elsewhere never switches colour) */
  var CBTN = [{ x: 8, y: H - 66, w: 112, h: 58 }, { x: W - 120, y: H - 66, w: 112, h: 58 }];
  var PRACTICE_WAVES = 1;             // core hits in these waves cost nothing
  var UNLOCK = { 2: 'COLOUR BOLTS', 3: 'CURVING BOLTS', 4: 'SPLITTERS', 5: 'FAST PAIRS', 6: 'THIRD COLOUR', 7: 'SPIRALS' };

  function wrap(a) { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; }
  function edgeDist(a) {
    var dx = Math.cos(a), dy = Math.sin(a), t = 1e9;
    if (dx > 1e-6) t = Math.min(t, (W - CX) / dx); else if (dx < -1e-6) t = Math.min(t, -CX / dx);
    if (dy > 1e-6) t = Math.min(t, (H - CY) / dy); else if (dy < -1e-6) t = Math.min(t, -CY / dy);
    return t;
  }

  /* ---------- wave plan ---------- */
  function params(n) {
    var v = Math.min(340, 155 + 15 * (n - 1));
    return {
      n: n, v: v, tt: (RSP - RS) / v,
      warn: Math.max(0.42, 0.9 - 0.045 * (n - 1)),
      gap: Math.max(0.36, 1.05 - 0.07 * (n - 1)),
      count: Math.min(16, 4 + n),
      pCol: n < 2 ? 0 : Math.min(0.65, 0.3 + 0.05 * (n - 2)),
      ncol: n >= 6 ? 3 : 2,
      overlap: n >= 9 ? Math.min(0.35, 0.1 + 0.03 * (n - 9)) : 0
    };
  }
  function taps(c1, c2, ncol) { return c1 < 0 || c2 < 0 ? 0 : (c2 - c1 + ncol) % ncol; }

  /* one bolt spec from its arrival angle aa and arrival time ta (wave clock) */
  function mk(P, aa, ta, o) {
    o = o || {};
    var v = P.v * (o.fast || 1), tt = (RSP - RS) / v, wb = o.wb || 0;
    var ts = ta - tt;
    return {
      aa: wrap(aa), ta: ta, v: v, ts: ts, tw: ts - P.warn - (o.lead || 0), r0: RSP,
      a0: wrap(aa - wb * tt), wb: wb, col: o.col == null ? -1 : o.col, split: o.split || 0, sd: o.sd || 0
    };
  }
  function arrivalsOf(s) {
    if (!s.split) return [{ t: s.ta, a: s.aa, col: s.col }];
    var out = [], ks = s.split === 3 ? [-1, 0, 1] : [-1, 1];
    for (var i = 0; i < ks.length; i++) out.push({ t: s.ta, a: wrap(s.aa + ks[i] * s.sd), col: s.col });
    return out;
  }

  /* Reachability test. State: for each shield colour, the set of shield angles
     (1 degree bins) from which every bolt so far could have been blocked. */
  var PRE = new Int32Array(BINS * 3 + 1), TMP = new Uint8Array(BINS);
  function dilate(src, k, out) {
    var j;
    if (k <= 0) { for (j = 0; j < BINS; j++) out[j] = src[j]; return; }
    if (k * 2 + 1 >= BINS) { var any = 0; for (j = 0; j < BINS; j++) if (src[j]) { any = 1; break; } for (j = 0; j < BINS; j++) out[j] = any; return; }
    for (j = 0; j < BINS * 3; j++) PRE[j + 1] = PRE[j] + src[j % BINS];
    for (j = 0; j < BINS; j++) { var c = j + BINS; out[j] = PRE[c + k + 1] - PRE[c - k] > 0 ? 1 : 0; }
  }
  function freshState(ncol) {
    var sets = [];
    for (var c = 0; c < ncol; c++) { var a = new Uint8Array(BINS); a.fill(1); sets.push(a); }
    return { sets: sets, t: -10, ncol: ncol, last: null };
  }
  /* one more arrival (not earlier than the last one); returns the new state or null */
  function stepState(st, A) {
    var ncol = st.ncol, dt = A.t - st.t, N = [], c, c2, j;
    for (c2 = 0; c2 < ncol; c2++) N.push(new Uint8Array(BINS));
    for (c = 0; c < ncol; c++) {
      for (c2 = 0; c2 < ncol; c2++) {
        if (A.col >= 0 && c2 !== A.col) continue;
        var budget = dt - taps(c, c2, ncol) * TAP;
        if (budget < 0) continue;
        dilate(st.sets[c], Math.floor(W_CHECK * budget / BIN), TMP);
        var Nc = N[c2];
        for (j = 0; j < BINS; j++) if (TMP[j]) Nc[j] = 1;
      }
    }
    var alive = false, lim = H_CHECK - BIN / 2;
    for (c2 = 0; c2 < ncol; c2++) {
      for (j = 0; j < BINS; j++) {
        if (!N[c2][j]) continue;
        if (Math.abs(wrap((j + 0.5) * BIN - Math.PI - A.a)) > lim) N[c2][j] = 0; else alive = true;
      }
    }
    return alive ? { sets: N, t: A.t, ncol: ncol, last: A } : null;
  }
  function byT(a, b) { return a.t - b.t; }
  function feasible(arr, ncol, report) {
    arr = arr.slice().sort(byT);
    var st = freshState(ncol), maxNeed = 0;
    for (var i = 0; i < arr.length; i++) {
      var A = arr[i], B = st.last;
      if (report && B) {
        var left = A.t - B.t - taps(B.col, A.col, ncol) * TAP, gap = Math.max(0, Math.abs(wrap(A.a - B.a)) - 2 * H_CHECK);
        var need = gap === 0 ? 0 : left <= 0 ? Infinity : gap / left;
        if (need > maxNeed) maxNeed = need;
      }
      st = stepState(st, A);
      if (!st) { if (report) report.failAt = i; return false; }
    }
    if (report) report.maxNeed = maxNeed;
    return true;
  }

  function pickKind(n, i, rng) {
    if (n === 1) return 'single';
    if (i === 0 && UNLOCK[n]) return { 2: 'colour', 3: 'curve', 4: 'split', 5: 'pair', 6: 'colour', 7: 'spiral' }[n];
    var opts = [['single', 3], ['stream', 2], ['colour', 1.5]];
    if (n >= 3) opts.push(['curve', 2]);
    if (n >= 4) opts.push(['split', 1.5]);
    if (n >= 5) opts.push(['pair', 1.6]);
    if (n >= 7) opts.push(['spiral', 1.1]);
    var tot = 0; opts.forEach(function (o) { tot += o[1]; });
    var r = rng() * tot;
    for (var k = 0; k < opts.length; k++) { r -= opts[k][1]; if (r <= 0) return opts[k][0]; }
    return 'single';
  }

  /* bolts of one pattern, with arrival times relative to its start */
  function pattern(kind, P, rng, lastA, plain) {
    var out = [], sgn = rng() < 0.5 ? -1 : 1;
    var col = function () { return plain || rng() >= P.pCol ? -1 : rng.int(0, P.ncol - 1); };
    var a, k, c, dt;
    if (kind === 'single') {
      out.push({ dta: 0, aa: lastA + sgn * rng.range(0.6, Math.PI), col: col() });
    } else if (kind === 'stream') {
      var nb = rng.int(3, P.n >= 6 ? 5 : 4), step = rng() < 0.45 ? 0 : sgn * rng.range(0.25, 0.55);
      dt = rng.range(0.24, 0.34); c = col(); a = lastA + sgn * rng.range(0.8, Math.PI);
      for (k = 0; k < nb; k++) out.push({ dta: k * dt, aa: a + k * step, col: c });
    } else if (kind === 'colour') {
      var c1 = plain ? -1 : rng.int(0, P.ncol - 1), c2 = plain ? -1 : (c1 + rng.int(1, P.ncol - 1)) % P.ncol;
      a = lastA + sgn * rng.range(0.6, 2.4);
      var a2 = a + rng.range(-0.5, 0.5);
      dt = (c1 < 0 ? 0 : taps(c1, c2, P.ncol) * TAP) + 0.2 + Math.max(0, Math.abs(a2 - a) - 2 * H_CHECK) / W_CHECK + rng.range(0, 0.12);
      out.push({ dta: 0, aa: a, col: c1 }, { dta: dt, aa: a2, col: c2 });
    } else if (kind === 'curve') {
      var wb = sgn * rng.range(0.8, Math.min(2.2, 1.3 + 0.06 * P.n));
      out.push({ dta: 0, aa: lastA + (rng() < 0.5 ? -1 : 1) * rng.range(0.6, Math.PI), col: col(), wb: plain ? 0 : wb });
    } else if (kind === 'split') {
      var three = P.n >= 9 && rng() < 0.4;
      out.push({ dta: 0, aa: lastA + sgn * rng.range(0.7, Math.PI), col: col(), split: plain ? 0 : three ? 3 : 2, sd: three ? rng.range(0.3, 0.38) : rng.range(0.24, 0.36) });
    } else if (kind === 'pair') {
      a = lastA + sgn * rng.range(0.8, 2.2);
      var b = a + Math.PI + rng.range(-0.3, 0.3), p1 = col(), p2 = P.n >= 6 ? col() : p1;
      dt = (Math.abs(wrap(b - a)) - 2 * H_CHECK) / W_CHECK + taps(p1, p2, P.ncol) * TAP + 0.07 + rng.range(0, 0.1);
      out.push({ dta: 0, aa: a, col: p1, fast: 1.15 }, { dta: dt, aa: b, col: p2, fast: 1.15, lead: dt });
    } else if (kind === 'spiral') {
      var three2 = rng() < 0.4, st = sgn * (three2 ? TAU / 3 : Math.PI / 2), nb2 = three2 ? 3 : 4;
      dt = Math.max(0.22, (Math.abs(st) - 2 * H_CHECK) / W_CHECK + 0.08); c = col();
      a = lastA + sgn * rng.range(0.6, 1.6);
      for (k = 0; k < nb2; k++) out.push({ dta: k * dt, aa: a + k * st, col: c });
    }
    return out;
  }

  function genWave(n, rng) {
    var P = params(n), specs = [], arr = [], i, k, j;
    var st = freshState(P.ncol);
    var cursor = P.tt + P.warn + 0.7, lastA = rng() * TAU - Math.PI;
    for (i = 0; i < P.count; i++) {
      var kind = pickKind(n, i, rng), placed = null;
      for (var at = 0; at < 14 && !placed; at++) {
        var useKind = at >= 10 ? 'single' : kind, plain = at >= 6;
        var pat = pattern(useKind, P, rng, lastA, plain || at >= 10);
        var delay = at * 0.15, cand = [], add = [];
        for (k = 0; k < pat.length; k++) {
          var q = pat[k];
          cand.push(mk(P, q.aa, cursor + delay + q.dta, { col: q.col, wb: q.wb, split: q.split, sd: q.sd, fast: q.fast, lead: q.lead }));
        }
        for (k = 0; k < cand.length; k++) add = add.concat(arrivalsOf(cand[k]));
        add.sort(byT);
        var ns = null;
        if (add[0].t >= st.t) {            // the usual case: extend the saved state
          ns = st;
          for (k = 0; k < add.length && ns; k++) ns = stepState(ns, add[k]);
        } else {                           // the pattern overlaps earlier bolts: test the whole wave again
          var all = arr.concat(add).sort(byT);
          ns = freshState(P.ncol);
          for (k = 0; k < all.length && ns; k++) ns = stepState(ns, all[k]);
        }
        if (ns) { placed = cand; arr = arr.concat(add); st = ns; }
      }
      if (!placed) { // a lone plain bolt well after the rest is always blockable
        placed = [mk(P, lastA + 1, st.t + 1.2, {})];
        var ad = arrivalsOf(placed[0]); arr = arr.concat(ad); st = stepState(st, ad[0]);
      }
      var maxT = 0;
      for (k = 0; k < placed.length; k++) { specs.push(placed[k]); if (placed[k].ta >= maxT) { maxT = placed[k].ta; lastA = placed[k].aa; } }
      cursor = maxT + P.gap * rng.range(0.85, 1.2);
      if (P.overlap && rng() < P.overlap) cursor -= rng.range(0.1, 0.35);
      cursor = Math.max(cursor, P.tt + P.warn + 0.7);
    }
    specs.sort(function (a, b) { return a.tw - b.tw; });
    return { specs: specs, arrivals: arr.sort(byT), P: P };
  }

  /* ---------- run state ---------- */
  var S;
  var stars = [];
  for (var si = 0; si < 70; si++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6 });

  function newRun(g) {
    S = {
      wave: 0, waveT: 0, phase: 'break', phaseT: 1.1, plan: null, sched: [], bolts: [], outs: [],
      angle: -Math.PI / 2, target: -Math.PI / 2, col: 0, ncol: 2, hp: 3,
      streak: 0, bestStreak: 0, blocks: 0, perfects: 0, crashes: 0, hits: 0, hitThisWave: false,
      banner: '', sub: '', bannerT: 0, shieldFlash: 0, wrongT: 0, coreHitT: 0, swapT: 0,
      lastTouchA: null, dead: false, warnSoundT: 0, pulse: 0, hint: 0, btnT: [0, 0], onBtn: false, touched: false, saved: 0
    };
    g.stat('wave', 1); g.stat('core', 3);
  }

  function mult() { return Math.min(6, 1 + Math.floor(S.streak / 8)); }

  function beginWave(g) {
    S.wave++;
    S.plan = genWave(S.wave, g.rng);
    S.sched = S.plan.specs.slice();
    S.ncol = S.plan.P.ncol;
    if (S.col >= S.ncol) S.col = 0;
    S.waveT = 0; S.phase = 'wave'; S.hitThisWave = false;
    S.banner = 'WAVE ' + S.wave; S.sub = UNLOCK[S.wave] ? 'NEW: ' + UNLOCK[S.wave] : S.wave <= PRACTICE_WAVES ? 'PRACTICE: THE CORE CAN\'T BREAK' : S.wave === PRACTICE_WAVES + 1 ? '' : ''; S.bannerT = 1.8;
    if (S.wave === PRACTICE_WAVES + 1 && !UNLOCK[S.wave]) S.sub = 'NOW THE CORE TAKES 3 HITS';
    g.stat('wave', S.wave);
    g.sfx('power');
  }

  function switchColour(g, to) {
    if (S.phase === 'dead') return;
    var nc = to == null ? (S.col + 1) % S.ncol : to;
    if (nc >= S.ncol || nc === S.col) return;
    S.col = nc; S.swapT = 0.25;
    TA.tone({ f: [523, 659, 784][nc], f2: [784, 988, 1175][nc], d: 0.09, type: 'triangle', v: 0.16 });
    var x = CX + Math.cos(S.angle) * RS, y = CY + Math.sin(S.angle) * RS;
    g.fx.ring(x, y, COLS[nc], 26, 0.25);
  }

  /* bolt position from its spec and the wave clock (exact, no drift) */
  function place(b, t) {
    var dt = Math.max(0, t - b.ts);
    b.r = b.r0 - b.v * dt;
    b.ang = b.a0 + b.wb * dt;
    b.x = CX + Math.cos(b.ang) * b.r; b.y = CY + Math.sin(b.ang) * b.r;
  }
  function spawnLive(s) {
    var b = { ts: s.ts, tw: s.tw, v: s.v, r0: s.r0, a0: s.a0, wb: s.wb, col: s.col, split: s.split, sd: s.sd, ta: s.ta, aa: s.aa, state: 'fly', passed: false, trail: [], prevR: s.r0 };
    place(b, S.waveT);
    S.bolts.push(b);
    return b;
  }

  function doSplit(g, b) {
    var t = b.ts + (b.r0 - RSPLIT) / b.v, tr = (RSPLIT - RS) / b.v;
    var aAt = b.a0 + b.wb * (t - b.ts);
    var ks = b.split === 3 ? [-1, 0, 1] : [-1, 1];
    for (var i = 0; i < ks.length; i++) {
      var c = { ts: t, tw: b.tw, v: b.v, r0: RSPLIT, a0: aAt, wb: b.wb + ks[i] * b.sd / tr, col: b.col, split: 0, sd: 0, ta: b.ta, aa: wrap(b.aa + ks[i] * b.sd), state: 'fly', passed: false, trail: b.trail.slice(), prevR: RSPLIT, child: true };
      place(c, S.waveT);
      S.bolts.push(c);
    }
    var x = CX + Math.cos(aAt) * RSPLIT, y = CY + Math.sin(aAt) * RSPLIT;
    g.fx.burst(x, y, b.col < 0 ? NEUTRAL : COLS[b.col], 10, 160, 2.2, 0.35);
    g.sfx('pop', 4);
  }

  function block(g, b, ang) {
    var d = Math.abs(wrap(ang - S.angle));
    var x = CX + Math.cos(ang) * RS, y = CY + Math.sin(ang) * RS, colr = b.col < 0 ? NEUTRAL : COLS[b.col];
    S.streak++; S.blocks++;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    var m = mult();
    if (d > HALF - EDGE) {
      // tip catch: fling it back out
      S.perfects++;
      var pts = 30 * m; g.addScore(pts);
      g.fx.text(x + Math.cos(ang) * 22, y + Math.sin(ang) * 22, 'PERFECT +' + pts, '#FFD166', 16 + Math.min(8, m));
      var side = wrap(ang - S.angle) >= 0 ? 1 : -1, oa = ang + side * 0.35;
      var sp = b.v * 1.6 + 120;
      S.outs.push({ x: x, y: y, vx: Math.cos(oa) * sp, vy: Math.sin(oa) * sp, col: b.col, trail: [], life: 2 });
      g.fx.spray(x, y, '#ffffff', 10, oa, 0.8, 260);
      g.fx.ring(x, y, '#FFD166', 34, 0.3);
      g.fx.hitstop(0.035); g.fx.shake(3, 0.1);
      g.sfx('coin', Math.min(9, S.streak % 10));
      TA.tone({ f: 1320, f2: 1760, d: 0.08, type: 'square', v: 0.07, at: 0.03 });
    } else {
      var pts2 = 10 * m; g.addScore(pts2);
      g.fx.text(x + Math.cos(ang) * 20, y + Math.sin(ang) * 20, '+' + pts2, m > 1 ? '#FFD166' : '#ffffff', 13 + Math.min(8, m));
      g.fx.spray(x, y, colr, 9, ang, 1.6, 200);
      g.fx.burst(x, y, '#ffffff', 4, 90, 1.6, 0.25);
      g.fx.shake(1.6, 0.06);
      TA.tone({ f: TA.note(S.streak % 12, 330), d: 0.09, type: 'triangle', v: 0.17 });
      TA.tone({ noise: true, f: 2400, f2: 900, d: 0.05, v: 0.06, hp: true });
    }
    if (S.streak > 0 && S.streak % 8 === 0 && m > 1) { g.fx.text(CX, CY - 120, 'x' + m + ' STREAK', '#FFD166', 22); g.sfx('combo', m * 2); }
    S.shieldFlash = 0.14;
  }

  function coreHit(g, b) {
    if (S.wave <= PRACTICE_WAVES) {
      S.saved++; S.streak = 0; S.coreHitT = 0.35;
      g.fx.ring(CX, CY, '#A3E635', 46, 0.4); g.fx.burst(CX, CY, '#A3E635', 12, 160, 2.4);
      g.fx.text(CX, CY - 50, S.saved === 1 ? 'PRACTICE: NO DAMAGE' : 'NO DAMAGE', '#A3E635', 15);
      g.fx.shake(3, 0.15);
      TA.tone({ f: 330, f2: 220, d: 0.16, type: 'triangle', v: 0.14 }); g.buzz(15);
      return;
    }
    S.hp--; S.hits++; S.hitThisWave = true; S.streak = 0;
    S.coreHitT = 0.5;
    g.stat('core', Math.max(0, S.hp));
    g.fx.flash('#F472B6', 0.35); g.fx.shake(11, 0.35); g.fx.hitstop(0.08);
    g.fx.burst(CX, CY, b.col < 0 ? NEUTRAL : COLS[b.col], 24, 300, 3.2);
    g.fx.ring(CX, CY, '#F472B6', 80, 0.45);
    g.sfx('hurt'); g.buzz([30, 30, 60]);
    if (S.hp <= 0) {
      S.phase = 'dead'; S.phaseT = 0; g.timeScale = 0.4;
      g.fx.burst(CX, CY, '#ffffff', 60, 420, 4.2, 0.9);
      g.fx.burst(CX, CY, '#8B5CF6', 50, 300, 3.5, 1.1);
      g.fx.ring(CX, CY, '#35D9F2', 240, 0.8);
      g.fx.flash('#ffffff', 0.55); g.sfx('boom');
      for (var i = 0; i < S.bolts.length; i++) g.fx.burst(S.bolts[i].x, S.bolts[i].y, '#ffffff', 5, 120, 2);
      S.bolts.length = 0; S.sched.length = 0;
    }
  }

  /* ---------- update ---------- */
  function turnShield(g, dt) {
    var k = g.keys, dir = 0;
    if (k.ArrowLeft || k.KeyA) dir -= 1;
    if (k.ArrowRight || k.KeyD) dir += 1;
    if (dir) { S.angle += dir * WMAX * dt; S.target = S.angle; }
    else {
      var diff = S.target - S.angle, st = WMAX * dt;
      S.angle += C(diff, -st, st);
    }
    // keep both near (-pi, pi] without changing their difference
    if (S.angle > Math.PI || S.angle < -Math.PI) { var w = wrap(S.angle) - S.angle; S.angle += w; S.target += w; }
  }

  function update(g, dt) {
    var i, b;
    S.pulse += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.shieldFlash > 0) S.shieldFlash -= dt;
    if (S.wrongT > 0) S.wrongT -= dt;
    if (S.coreHitT > 0) S.coreHitT -= dt;
    if (S.swapT > 0) S.swapT -= dt;
    S.btnT[0] = Math.max(0, S.btnT[0] - dt); S.btnT[1] = Math.max(0, S.btnT[1] - dt);
    if (S.warnSoundT > 0) S.warnSoundT -= dt;

    if (S.phase === 'dead') {
      S.phaseT += dt;
      updateOuts(g, dt);
      if (S.phaseT > 0.55) {
        g.timeScale = 1;
        g.over({
          message: 'The core fell on wave ' + S.wave + '.',
          stats: [['Wave', S.wave], ['Blocked', S.blocks], ['Perfect', S.perfects], ['Best streak', S.bestStreak]],
          delay: 350
        });
      }
      return;
    }
    turnShield(g, dt);
    updateOuts(g, dt);

    if (S.phase === 'break') {
      S.phaseT -= dt;
      if (S.phaseT <= 0) beginWave(g);
      return;
    }

    S.waveT += dt;
    var t = S.waveT;
    while (S.sched.length && S.sched[0].tw <= t) {
      var s = S.sched.shift();
      spawnLive(s);
      if (S.warnSoundT <= 0) { TA.tone({ f: 880, f2: 660, d: 0.05, type: 'sine', v: 0.06 }); S.warnSoundT = 0.12; }
    }
    for (i = S.bolts.length - 1; i >= 0; i--) {
      b = S.bolts[i];
      if (t < b.ts) { place(b, b.ts); b.state = 'warn'; continue; }
      b.state = 'fly';
      var pr = b.r;
      place(b, t);
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 9) b.trail.shift();
      if (b.split && b.r <= RSPLIT) { S.bolts.splice(i, 1); doSplit(g, b); continue; }
      if (!b.passed && pr > RS && b.r <= RS) {
        // the exact crossing point
        var tc = b.ts + (b.r0 - RS) / b.v, ac = b.a0 + b.wb * (tc - b.ts);
        var d = Math.abs(wrap(ac - S.angle));
        if (d <= HALF + BR / RS) {
          if (b.col < 0 || b.col === S.col) { S.bolts.splice(i, 1); block(g, b, ac); continue; }
          // wrong colour: it slips through
          S.wrongT = 0.5; g.sfx('miss');
          g.fx.text(CX + Math.cos(ac) * (RS + 26), CY + Math.sin(ac) * (RS + 26), 'NEEDS ' + COL_NAMES[b.col], COLS[b.col], 13);
        }
        b.passed = true;
      }
      if (b.r <= RC + 3) { S.bolts.splice(i, 1); coreHit(g, b); if (S.phase === 'dead') return; }
    }
    // flung bolts crash into incoming ones
    for (var o = S.outs.length - 1; o >= 0; o--) {
      var ob = S.outs[o];
      for (i = S.bolts.length - 1; i >= 0; i--) {
        b = S.bolts[i];
        if (b.state !== 'fly' || b.r < RS + 6) continue;
        if (Math.hypot(b.x - ob.x, b.y - ob.y) < BR * 2 + 4) {
          S.bolts.splice(i, 1); S.outs.splice(o, 1); S.crashes++;
          var pts = 50 * mult(); g.addScore(pts);
          g.fx.burst(b.x, b.y, '#FFD166', 22, 280, 3); g.fx.ring(b.x, b.y, '#ffffff', 40, 0.3);
          g.fx.text(b.x, b.y - 18, 'CRASH +' + pts, '#A3E635', 17);
          g.sfx('hit'); g.fx.shake(4, 0.12);
          break;
        }
      }
    }
    if (!S.sched.length && !S.bolts.length) {
      var bonus = 40 * S.wave + (S.hitThisWave ? 0 : 60 * S.wave);
      g.addScore(bonus);
      S.banner = S.hitThisWave ? 'WAVE CLEAR' : 'FLAWLESS'; S.sub = '+' + bonus; S.bannerT = 1.5;
      if (S.wave % 4 === 0 && S.hp < 3) {
        S.hp++; g.stat('core', S.hp); S.sub += '   CORE REPAIRED';
        g.fx.ring(CX, CY, '#A3E635', 70, 0.5);
      }
      g.sfx('win');
      S.phase = 'break'; S.phaseT = 1.9;
    }
  }

  function updateOuts(g, dt) {
    for (var o = S.outs.length - 1; o >= 0; o--) {
      var ob = S.outs[o];
      ob.x += ob.vx * dt; ob.y += ob.vy * dt; ob.life -= dt;
      ob.trail.push({ x: ob.x, y: ob.y }); if (ob.trail.length > 10) ob.trail.shift();
      if (ob.life <= 0 || ob.x < -30 || ob.x > W + 30 || ob.y < -30 || ob.y > H + 30) S.outs.splice(o, 1);
    }
  }

  /* ---------- draw ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.6; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  var bgCache = null;
  function background() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = '#080A12'; x.fillRect(0, 0, W, H);
    var gr = x.createRadialGradient(CX, CY, 10, CX, CY, 360);
    gr.addColorStop(0, '#1a1840'); gr.addColorStop(0.45, '#111522'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    bgCache = c; return c;
  }

  function drawBg(g, ctx) {
    ctx.drawImage(background(), 0, 0);
    var i;
    for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(s.p + g.t * 1.3 + S.pulse);
      ctx.fillStyle = '#9fb4ff'; ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // radar rings and slow spokes
    ctx.lineWidth = 1;
    var rings = [130, 190, 250, 315];
    for (i = 0; i < rings.length; i++) {
      ctx.strokeStyle = 'rgba(77,141,255,' + (0.09 - i * 0.015) + ')';
      ctx.beginPath(); ctx.arc(CX, CY, rings[i], 0, TAU); ctx.stroke();
    }
    var rot = S.pulse * 0.05;
    ctx.strokeStyle = 'rgba(139,92,246,0.07)';
    ctx.beginPath();
    for (i = 0; i < 24; i++) {
      var a = rot + i / 24 * TAU;
      ctx.moveTo(CX + Math.cos(a) * 100, CY + Math.sin(a) * 100); ctx.lineTo(CX + Math.cos(a) * 340, CY + Math.sin(a) * 340);
    }
    ctx.stroke();
    // orbit track
    ctx.strokeStyle = 'rgba(53,217,242,0.10)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(CX, CY, RS, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(53,217,242,0.16)'; ctx.lineWidth = 1;
    ctx.setLineDash([3, 7]); ctx.beginPath(); ctx.arc(CX, CY, RS, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }

  function boltColour(b) { return b.col < 0 ? NEUTRAL : COLS[b.col]; }

  function drawWarning(ctx, b, t) {
    var de = edgeDist(b.a0), wr = Math.min(de - 20, b.r0 - 6);
    if (b.state === 'fly' && b.r < de - 4) return;   // the bolt itself is on screen
    var colr = boltColour(b), x = CX + Math.cos(b.a0) * wr, y = CY + Math.sin(b.a0) * wr;
    var k = C((t - b.tw) / Math.max(0.1, b.ts - b.tw), 0, 1);
    var pul = 0.55 + 0.45 * Math.abs(Math.sin(t * 12));
    ctx.save();
    ctx.translate(x, y); ctx.rotate(b.a0 + Math.PI);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, 26, b.col < 0 ? NEUTRAL_GLOW : colr, 0.5 * pul);
    ctx.globalAlpha = 0.55 + 0.45 * pul; ctx.fillStyle = colr; ctx.strokeStyle = colr; ctx.lineJoin = 'round'; ctx.lineWidth = 2;
    var sz = 6 + 4 * k;
    ctx.beginPath(); ctx.moveTo(sz * 1.1, 0); ctx.lineTo(-sz * 0.7, -sz); ctx.lineTo(-sz * 0.25, 0); ctx.lineTo(-sz * 0.7, sz); ctx.closePath(); ctx.fill();
    if (b.split) { ctx.beginPath(); ctx.moveTo(-sz * 1.6, -sz * 0.7); ctx.lineTo(-sz * 1.0, 0); ctx.lineTo(-sz * 1.6, sz * 0.7); ctx.stroke(); }
    if (b.wb) { ctx.beginPath(); ctx.arc(-sz * 0.2, 0, sz * 1.7, b.wb > 0 ? 0.6 : -1.6, b.wb > 0 ? 1.6 : -0.6); ctx.stroke(); }
    ctx.restore();
    // faint path to the shield
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = colr;
    var steps = 14, tt = (b.r0 - RS) / b.v;
    for (var i = 1; i < steps; i++) {
      var f = i / steps, rr = b.r0 - (b.r0 - RS) * f;
      if (rr > de - 6) continue;
      var aa = b.a0 + b.wb * tt * f;
      ctx.globalAlpha = 0.16 * k + 0.05;
      ctx.beginPath(); ctx.arc(CX + Math.cos(aa) * rr, CY + Math.sin(aa) * rr, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawBolt(ctx, b, t) {
    var colr = boltColour(b);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (b.trail.length > 1) {
      ctx.lineCap = 'round';
      for (var i = 1; i < b.trail.length; i++) {
        var p0 = b.trail[i - 1], p1 = b.trail[i];
        ctx.strokeStyle = colr; ctx.globalAlpha = 0.5 * i / b.trail.length; ctx.lineWidth = 6 * i / b.trail.length;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    }
    glow(ctx, b.x, b.y, 20, b.col < 0 ? NEUTRAL_GLOW : colr, b.passed ? 0.5 : 0.9);
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.fillStyle = b.col < 0 ? '#f3efff' : colr;
    if (b.split) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(t * 5);
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(8, 0); ctx.lineTo(0, 8); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#080A12'; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y, BR * 0.45, 0, TAU); ctx.fill();
      if (b.col >= 0) { ctx.strokeStyle = colr; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(b.x, b.y, BR + 3.5, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    }
  }

  function drawCore(g, ctx) {
    var t = S.pulse, hit = S.coreHitT > 0, low = S.hp === 1;
    var beat = 1 + 0.06 * Math.sin(t * (low ? 9 : 3));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, CX, CY, 70 * beat, hit ? '#F472B6' : '#8B5CF6', 0.75);
    glow(ctx, CX, CY, 34, COLS[S.col], 0.45);
    ctx.restore();
    var gr = ctx.createRadialGradient(CX - 5, CY - 6, 2, CX, CY, RC * beat);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, hit ? '#ffd1e8' : '#d9ccff'); gr.addColorStop(1, hit ? '#F472B6' : '#8B5CF6');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(CX, CY, RC * beat, 0, TAU); ctx.fill();
    // inner colour ring shows the shield colour
    ctx.strokeStyle = COLS[S.col]; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(CX, CY, RC * 0.55 * beat, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    // health segments
    for (var i = 0; i < 3; i++) {
      var a0 = -Math.PI / 2 + i * TAU / 3 + 0.14 + t * 0.4, a1 = a0 + TAU / 3 - 0.28, on = i < S.hp;
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.strokeStyle = on ? (low ? 'rgba(244,114,182,' + (0.6 + 0.4 * Math.abs(Math.sin(t * 6))) + ')' : '#A3E635') : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(CX, CY, RC + 11, a0, a1); ctx.stroke();
    }
  }

  /* after the core falls: dark shards drifting apart around a dim ember */
  var WRECK = [];
  for (var wi = 0; wi < 9; wi++) WRECK.push({ a: wi / 9 * TAU + Math.random() * 0.4, s: 0.6 + Math.random() * 0.8, r: 4 + Math.random() * 5, spin: Math.random() * 6 });
  function drawWreck(ctx, t) {
    var k = Math.min(1, S.phaseT * 1.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, CX, CY, 40, '#F472B6', 0.25 + 0.1 * Math.sin(t * 4));
    ctx.restore();
    ctx.fillStyle = 'rgba(244,114,182,0.5)'; ctx.beginPath(); ctx.arc(CX, CY, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(201,184,255,0.55)'; ctx.lineWidth = 2;
    for (var i = 0; i < WRECK.length; i++) {
      var w = WRECK[i], d = 14 + 40 * k * w.s + Math.min(30, S.phaseT * 6 * w.s), x = CX + Math.cos(w.a) * d, y = CY + Math.sin(w.a) * d, rot = w.spin + t * w.s;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(rot) * w.r, y + Math.sin(rot) * w.r); ctx.lineTo(x + Math.cos(rot + 2.3) * w.r, y + Math.sin(rot + 2.3) * w.r); ctx.lineTo(x + Math.cos(rot + 4) * w.r * 0.7, y + Math.sin(rot + 4) * w.r * 0.7); ctx.closePath(); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(53,217,242,0.25)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CX, CY, RS + 10 * k, S.angle - HALF * 0.4, S.angle + HALF * 0.2); ctx.stroke();
  }

  function drawShield(g, ctx) {
    var a = S.angle, colr = COLS[S.col], fl = S.shieldFlash > 0 ? S.shieldFlash / 0.14 : 0;
    var wrong = S.wrongT > 0 && Math.floor(S.wrongT * 16) % 2 === 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = colr; ctx.globalAlpha = 0.22 + 0.3 * fl; ctx.lineWidth = 24;
    ctx.beginPath(); ctx.arc(CX, CY, RS, a - HALF, a + HALF); ctx.stroke();
    ctx.globalAlpha = 0.35; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(CX, CY, RS, a - HALF, a + HALF); ctx.stroke();
    ctx.restore();
    ctx.lineCap = 'round'; ctx.strokeStyle = wrong ? '#ffffff' : colr; ctx.lineWidth = 7 + fl * 2;
    ctx.beginPath(); ctx.arc(CX, CY, RS, a - HALF, a + HALF); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 + 0.45 * fl) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(CX, CY, RS, a - HALF + EDGE, a + HALF - EDGE); ctx.stroke();
    // tips: the bonus zone
    ctx.lineWidth = 7; ctx.strokeStyle = '#FFD166';
    ctx.beginPath(); ctx.arc(CX, CY, RS, a - HALF, a - HALF + EDGE * 0.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(CX, CY, RS, a + HALF - EDGE * 0.85, a + HALF); ctx.stroke();
    if (S.swapT > 0) {
      ctx.strokeStyle = colr; ctx.globalAlpha = S.swapT / 0.25; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(CX, CY, RS + 14 * (1 - S.swapT / 0.25) + 8, a - HALF, a + HALF); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }

  function drawButtons(g, ctx) {
    var live = S.wave >= 2 || S.touched;
    for (var b = 0; b < CBTN.length; b++) {
      var R = CBTN[b], pr = S.btnT[b] > 0 ? S.btnT[b] / 0.18 : 0, cur = COLS[S.col];
      ctx.save();
      ctx.globalAlpha = live ? 1 : 0.55;
      ctx.fillStyle = 'rgba(17,21,34,' + (0.78 + 0.15 * pr) + ')'; TA.rrect(ctx, R.x, R.y + pr * 2, R.w, R.h, 18); ctx.fill();
      ctx.strokeStyle = cur; ctx.lineWidth = 2 + pr * 2; ctx.globalAlpha *= 0.75 + 0.25 * pr; TA.rrect(ctx, R.x, R.y + pr * 2, R.w, R.h, 18); ctx.stroke();
      ctx.globalAlpha = live ? 1 : 0.55;
      TA.text(ctx, 'COLOUR', R.x + R.w / 2, R.y + 17 + pr * 2, 11, '#c9d6ff', 'center', '800');
      var px = R.x + R.w / 2 - (S.ncol - 1) * 13;
      for (var i = 0; i < S.ncol; i++) {
        var on = i === S.col, x = px + i * 26, y = R.y + 39 + pr * 2;
        ctx.globalAlpha = (live ? 1 : 0.55) * (on ? 1 : 0.35);
        ctx.fillStyle = COLS[i]; ctx.beginPath(); ctx.arc(x, y, on ? 8 : 5.5, 0, TAU); ctx.fill();
        if (on) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.stroke(); }
      }
      ctx.restore();
    }
  }
  function inBtn(p) {
    for (var b = 0; b < CBTN.length; b++) { var R = CBTN[b]; if (p.x >= R.x - 6 && p.x <= R.x + R.w + 6 && p.y >= R.y - 8 && p.y <= R.y + R.h + 8) return b; }
    return -1;
  }

  function draw(g, ctx) {
    if (!S) return;
    var t = S.pulse, i;
    drawBg(g, ctx);
    if (g.state() !== 'ready') drawButtons(g, ctx);
    for (i = 0; i < S.bolts.length; i++) drawWarning(ctx, S.bolts[i], S.waveT);
    for (i = 0; i < S.bolts.length; i++) if (S.bolts[i].state === 'fly') drawBolt(ctx, S.bolts[i], t);
    // flung bolts
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (i = 0; i < S.outs.length; i++) {
      var ob = S.outs[i], c = ob.col < 0 ? NEUTRAL : COLS[ob.col];
      for (var k = 1; k < ob.trail.length; k++) {
        ctx.strokeStyle = '#FFD166'; ctx.globalAlpha = 0.6 * k / ob.trail.length; ctx.lineWidth = 7 * k / ob.trail.length;
        ctx.beginPath(); ctx.moveTo(ob.trail[k - 1].x, ob.trail[k - 1].y); ctx.lineTo(ob.trail[k].x, ob.trail[k].y); ctx.stroke();
      }
      glow(ctx, ob.x, ob.y, 18, '#FFD166', 0.9);
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ob.x, ob.y, 4.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    if (S.phase !== 'dead' || S.phaseT < 0.05) { drawCore(g, ctx); drawShield(g, ctx); }
    else drawWreck(ctx, S.pulse);
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var st = g.state();
    if (st === 'ready') return;
    TA.text(ctx, 'WAVE ' + Math.max(1, S.wave), 14, 20, 13, '#c9d6ff', 'left');
    TA.text(ctx, String(g.score), CX, 22, 20, '#ffffff', 'center', '900');
    if (S.streak > 1) {
      var m = mult();
      TA.text(ctx, S.streak + ' streak' + (m > 1 ? '  ·  x' + m : ''), W - 14, 20, 13, m > 1 ? '#FFD166' : '#c9d6ff', 'right');
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 110, 32, 96, 3);
      ctx.fillStyle = '#FFD166'; ctx.fillRect(W - 110, 32, 96 * (m >= 6 ? 1 : (S.streak % 8) / 8), 3);
    }
    if (S.wave <= 2 && S.phase !== 'dead') {
      var msg = S.wave <= 1 ? 'Turn the shield to block every bolt' : 'Colour button, Space or click switches colour';
      var msg2 = S.wave <= 1 ? 'Drag around the ring · move the mouse · ← →' : 'Coloured bolts pass a shield of another colour';
      ctx.globalAlpha = 0.85;
      TA.text(ctx, msg, CX, H - 98, 13, '#e6e9ff', 'center', '700');
      TA.text(ctx, msg2, CX, H - 80, 11, '#9aa3c7', 'center', '600');
      ctx.globalAlpha = 1;
    }
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.5) * 0.8;
      ctx.globalAlpha = a;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.font = '900 ' + Math.round(30 * sc) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(S.banner, CX, 150);
      TA.text(ctx, S.banner, CX, 150, Math.round(30 * sc), S.banner === 'FLAWLESS' ? '#A3E635' : '#ffffff', 'center', '900');
      if (S.sub) TA.text(ctx, S.sub, CX, 182, 14, S.sub.indexOf('NEW') === 0 ? '#35D9F2' : '#FFD166', 'center', '800');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- input ---------- */
  function angAt(p) { return Math.atan2(p.y - CY, p.x - CX); }
  if (/[?&]debug\b/.test(location.search)) {
    window.__coreGuard = {
      S: function () { return S; }, genWave: genWave, feasible: feasible, stepState: stepState, freshState: freshState, taps: taps, params: params, arrivalsOf: arrivalsOf, wrap: wrap,
      K: { W: W, H: H, CX: CX, CY: CY, RS: RS, RC: RC, RSP: RSP, HALF: HALF, EDGE: EDGE, BR: BR, WMAX: WMAX, W_CHECK: W_CHECK, H_CHECK: H_CHECK, TAP: TAP }
    };
  }
  TA.run({
    slug: 'core-guard', width: W, height: H, maxScale: 1.25, waitForInput: true,
    coachAt: 0.11,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Waves get faster and denser forever. Wave 1 is practice; then the core takes 3 hits.' },
      { id: 'daily', label: "Today's run", hint: 'The same waves for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 41,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.pulse += dt;
      if (g.state() === 'ready') { S.angle = wrap(S.angle + dt * 1.1); S.target = S.angle; }
      if (S.phase === 'dead') S.phaseT += dt;
      updateOuts(g, dt);
    },
    down: function (g, p, e) {
      if (e.pointerType === 'mouse') { switchColour(g); S.target = S.angle + wrap(angAt(p) - S.angle); return; }
      var bi = inBtn(p);
      if (bi > -1) {
        S.onBtn = true; S.touched = true; S.btnT[bi] = 0.18; S.lastTouchA = null;
        if (S.ncol > 1) switchColour(g); g.buzz(8);
        return;
      }
      S.onBtn = false;
      S.lastTouchA = Math.hypot(p.x - CX, p.y - CY) > 24 ? angAt(p) : null;
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') { S.target = S.angle + wrap(angAt(p) - S.angle); return; }
      if (!g.ptr.down || S.onBtn) return;
      if (Math.hypot(p.x - CX, p.y - CY) < 24) { S.lastTouchA = null; return; }
      var a = angAt(p);
      if (S.lastTouchA != null) {
        S.target += wrap(a - S.lastTouchA) * 1.3;
        S.target = S.angle + C(S.target - S.angle, -2.4, 2.4);
      }
      S.lastTouchA = a;
    },
    up: function (g, p, info, e) {
      S.lastTouchA = null; S.onBtn = false;
    },
    key: function (g, k) {
      if (k === 'Space' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'KeyW' || k === 'KeyS' || k === 'ShiftLeft' || k === 'ShiftRight') switchColour(g);
      if (k === 'Digit1' || k === 'Numpad1') switchColour(g, 0);
      if (k === 'Digit2' || k === 'Numpad2') switchColour(g, 1);
      if (k === 'Digit3' || k === 'Numpad3') switchColour(g, 2);
    }
  });
})();
