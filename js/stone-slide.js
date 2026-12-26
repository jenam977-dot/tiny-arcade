/* Stone Slide — a neon curling-style target game seen from above.
   Drag back and let go to slide a glowing stone down the ice toward the
   rings. While it glides, hold (or tap) to sweep: less friction, so it runs
   farther, from a small sweep meter. Swipe sideways once to give it curl.
   Ends of 4 stones; a stone counts only when it sits in the rings closer to
   the centre than every pink blocker. Knock blockers off the ice for a bonus.
   Endless: more blockers and smaller rings every end, until an end where no
   stone counts. Today's run: 5 seeded ends for everyone.
   Every end is checked before it is shown: a built-in solver must find a
   throw that scores, and the throws next to it must score too.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var COL = { bg: '#080A12', panel: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', ice: '#cfefff' };

  /* ---------- sheet geometry (sheet units; house centre at 0,0, the hack below) ---------- */
  var SR = 12;            // stone radius
  var HALF = 150;         // side boards at x = +-HALF
  var HOG = 240;          // hog line: a thrown stone must pass it
  var HACK = 600;         // where stones start
  var VMIN = 180, VMAX = 480;   // release speed range (power 0..1)
  var AMAX = 0.16;        // aim range (radians either side)
  var DECEL = 95;         // base friction (units/s^2)
  var SWEEP_CUT = 0.62;   // friction factor while sweeping
  var SWEEP_MAX = 1.6;    // seconds of sweep per stone
  var CURL = 14;          // curl strength
  var REST = 0.9;         // stone-on-stone bounce
  var DT = 1 / 60;        // fixed physics step (the solver uses the same one)
  var CURL_AT = 0.25;     // solver: swipe this long after release
  var NA = 20, ASTEP = AMAX / NA, NP = 40;   // solver grid: 41 aims x 41 powers

  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  function speedOf(p) { return VMIN + (VMAX - VMIN) * C(p, 0, 1); }

  /* ---------- difficulty ---------- */
  function endWorld(n, rng) {
    var R = 74 * Math.max(0.55, 1 - 0.07 * (n - 1));
    var keen = n >= 2 ? 0.92 + rng() * 0.16 : 1;
    var fall = 0;
    if (n >= 3) fall = (rng() < 0.5 ? -1 : 1) * Math.min(7, 0.8 + (n - 3) * 0.7) * (0.5 + 0.5 * rng());
    var sweep = SWEEP_MAX * Math.max(0.5, 1 - 0.04 * (n - 1));
    return { n: n, R: R, decel: DECEL * keen, keen: keen, fall: fall, back: -(R + 8), sweep: sweep };
  }
  function blockerCount(n) { return Math.min(10, n); }
  function tightCount(n) { return Math.min(5, Math.floor((n - 1) / 1.5)); }

  /* ---------- physics (shared by the game and the solver) ---------- */
  function mkStone(x, y, mine) { return { x: x, y: y, vx: 0, vy: 0, mine: !!mine, spin: 0, moving: false, out: false, touched: false, rot: 0 }; }
  function cloneStone(s) { return { x: s.x, y: s.y, vx: s.vx, vy: s.vy, mine: s.mine, spin: s.spin, moving: s.moving, out: s.out, touched: s.touched, rot: 0, blk: s.blk }; }

  /* One fixed step. sweepStone (or null) is the stone being swept.
     ev (optional) collects {hit} and {out} events for the effects. */
  function stepWorld(w, st, sweepStone, ev) {
    var i, j, s, n = st.length;
    for (i = 0; i < n; i++) {
      s = st[i];
      if (!s.moving) continue;
      var sp = hyp(s.vx, s.vy);
      if (sp <= 0) { s.moving = false; continue; }
      var sweep = s === sweepStone;
      var dec = w.decel * (sweep ? SWEEP_CUT : 1);
      if (s.spin) {
        var lat = s.spin * CURL * (0.35 + 0.65 * (1 - Math.min(1, sp / VMAX))) * (sweep ? 0.7 : 1);
        var ux = s.vx / sp, uy = s.vy / sp;
        s.vx += -uy * lat * DT; s.vy += ux * lat * DT;
      }
      if (w.fall) s.vx += w.fall * DT * Math.min(1, sp / 150);
      sp = hyp(s.vx, s.vy);
      var drop = dec * DT;
      if (sp <= drop) { s.vx = 0; s.vy = 0; s.moving = false; }
      else { var k = (sp - drop) / sp; s.vx *= k; s.vy *= k; }
      s.x += s.vx * DT; s.y += s.vy * DT;
      s.rot += (s.spin || 0.15) * sp * DT * 0.02;
    }
    /* collisions: equal masses, elastic with a little loss (only pairs with a moving stone) */
    for (i = 0; i < n; i++) {
      var a = st[i];
      if (!a.moving) continue;
      for (j = 0; j < n; j++) {
        if (j === i) continue;
        var b = st[j];
        if (b.moving && j < i) continue;   // that pair was handled from j
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * SR * SR || d2 === 0) continue;
        var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = 2 * SR - d;
        a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
        var rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) {
          var jj = -(1 + REST) * rv / 2;
          a.vx -= jj * nx; a.vy -= jj * ny; b.vx += jj * nx; b.vy += jj * ny;
          var bWas = b.moving;
          a.moving = b.moving = true; a.touched = b.touched = true;
          if (a.spin) a.spin *= 0.5; if (b.spin) b.spin *= 0.5;
          if (ev) ev.push({ type: 'hit', x: a.x + nx * SR, y: a.y + ny * SR, imp: jj, a: a, b: b });
        }
      }
    }
    /* out of play: touching a side board, fully past the back line, or slid back behind the hack */
    for (i = st.length - 1; i >= 0; i--) {
      s = st[i];
      if (Math.abs(s.x) + SR > HALF || s.y + SR < w.back || s.y > HACK + 40) {
        s.out = true; s.moving = false; st.splice(i, 1);
        if (ev) ev.push({ type: 'out', s: s });
      }
    }
  }

  function ringValue(d, R) {
    var e = d - SR;
    if (e > R) return 0;
    if (e <= 0.15 * R) return 4;
    if (e <= 0.42 * R) return 3;
    if (e <= 0.72 * R) return 2;
    return 1;
  }
  /* A stone of yours counts when it touches the rings and sits closer to the
     centre than every blocker that touches the rings. */
  function houseScore(w, st) {
    var nb = Infinity, i, s, d, list = [], pts = 0;
    for (i = 0; i < st.length; i++) { s = st[i]; if (s.mine) continue; d = hyp(s.x, s.y); if (d - SR <= w.R && d < nb) nb = d; }
    for (i = 0; i < st.length; i++) {
      s = st[i]; if (!s.mine) continue;
      d = hyp(s.x, s.y);
      var v = ringValue(d, w.R);
      if (v && d < nb) { list.push({ s: s, v: v, d: d }); pts += v; }
    }
    list.sort(function (a, b) { return a.d - b.d; });
    return { pts: pts, list: list, nb: nb };
  }

  function launch(p, ang) {
    var s = mkStone(0, HACK, true), v = speedOf(p);
    s.vx = Math.sin(ang) * v; s.vy = -Math.cos(ang) * v; s.moving = true; s.thrown = true;
    return s;
  }

  /* Simulate one throw from a layout. plan: {p, ang, curl, curlAt, sweep:[t0,t1]} */
  function simThrow(w, stones, plan) {
    var st = stones.map(cloneStone), th = launch(plan.p, plan.ang), t = 0, left = w.sweep || SWEEP_MAX, steps = 0;
    var blk0 = 0, i, hadMine = false, rec = plan.rec ? [] : null, dead = false;
    for (i = 0; i < st.length; i++) { if (!st[i].mine) blk0++; else hadMine = true; }
    st.push(th);
    while (steps++ < 900) {
      if (plan.curl && !th.spin && t >= (plan.curlAt || 0) && th.moving && !th.out) th.spin = plan.curl;
      var sw = null;
      if (plan.sweep && t >= plan.sweep[0] && t < plan.sweep[1] && left > 0 && th.moving && !th.out) { sw = th; left -= DT; }
      stepWorld(w, st, sw, null);
      t += DT;
      if (rec && (steps & 1) === 0) for (i = 0; i < st.length; i++) if (st[i].moving) rec.push(st[i].x, st[i].y);
      var any = false;
      for (i = 0; i < st.length; i++) if (st[i].moving) { any = true; break; }
      if (!any) break;
      if (th.out && !hadMine && !plan.full) { dead = true; break; }   // nothing of yours left to count
    }
    for (i = st.length - 1; i >= 0; i--) if (st[i].mine && st[i].y > HOG) st.splice(i, 1);   // hogged
    var blk = 0;
    for (i = 0; i < st.length; i++) if (!st[i].mine) blk++;
    var hs = houseScore(w, st);
    return { pts: hs.pts, count: hs.list.length, ko: blk0 - blk, stones: st, thrown: th, t: t, path: rec, dead: dead };
  }

  /* Power that stops a straight, unswept stone on the centre of an empty sheet. */
  function drawPower(w) {
    var lo = 0, hi = 1;
    for (var k = 0; k < 16; k++) {
      var m = (lo + hi) / 2, r = simThrow(w, [], { p: m, ang: 0 });
      var y = r.thrown.out ? -1e9 : r.thrown.y;
      if (y > 0) lo = m; else hi = m;
    }
    return (lo + hi) / 2;
  }

  /* Find a scoring line: a throw that leaves a stone counting, where the eight
     throws around it on the grid (power +-0.025, aim +-0.008) also score.
     Any such 3x3 block holds a point of the half-resolution grid, so a coarse
     pass finds every candidate and the fine pass checks the window around it.
     Throws too weak to reach the rings on empty ice are skipped.
     A Solver keeps every simulated throw with the path its stones took, so when
     a blocker is added well clear of that path the result is reused. */
  function Solver(w, dp, pr) {
    this.w = w; this.cache = {}; this.sims = 0;
    this.dpi = Math.round((dp == null ? drawPower(w) : dp) * NP);
    this.pmin = Math.max(1, Math.floor((pr == null ? reachPower(w) : pr) * NP) - 1);
  }
  Solver.prototype.plan = function (ci, ai, pi) { return { p: pi / NP, ang: ai * ASTEP, curl: [0, 1, -1][ci], curlAt: CURL_AT, ci: ci, ai: ai, pi: pi }; };
  Solver.prototype.ok = function (st, ci, ai, pi) {
    if (ai < -NA || ai > NA || pi > NP || pi < this.pmin) return false;
    var k = ci * 10000 + (ai + 100) * 100 + pi, list = this.cache[k], i, j, e;
    for (var li = 0; list && li < list.length; li++) {
      e = list[li];
      if (e.lay.length > st.length) continue;
      for (i = 0; i < e.lay.length; i++) if (e.lay[i] !== st[i]) break;
      if (i < e.lay.length) continue;
      if (i === st.length) return e.ok;
      var clear = true, lim = (2 * SR + 9) * (2 * SR + 9), P = e.path;
      for (j = i; j < st.length && clear; j++) {
        var bx = st[j].x, by = st[j].y;
        for (var q = 0; q < P.length; q += 2) { var dx = P[q] - bx, dy = P[q + 1] - by; if (dx * dx + dy * dy < lim) { clear = false; break; } }
      }
      if (clear) return e.dead ? false : houseScore(this.w, e.final.concat(st.slice(i))).pts > 0;
    }
    this.sims++;
    var pl = this.plan(ci, ai, pi); pl.rec = true;
    var r = simThrow(this.w, st, pl);
    if (!list) list = this.cache[k] = [];
    list.unshift({ lay: st.slice(), final: r.stones, path: r.path, dead: r.dead, ok: r.pts > 0 });
    if (list.length > 3) list.pop();
    return r.pts > 0;
  };
  Solver.prototype.win = function (st, ci, ai, pi) {
    if (ai <= -NA || ai >= NA || pi <= this.pmin || pi >= NP) return false;
    for (var da = -1; da <= 1; da++) for (var dq = -1; dq <= 1; dq++) if (!this.ok(st, ci, ai + da, pi + dq)) return false;
    return true;
  };
  Solver.prototype.search = function* (st) {
    var aOrder = [0], pOrder = [], i, last = this.sims;
    for (i = 2; i <= NA; i += 2) aOrder.push(i, -i);
    var p0 = this.dpi - (this.dpi % 2);
    for (i = 0; i <= NP; i += 2) { if (p0 + i <= NP) pOrder.push(p0 + i); if (i && p0 - i >= 0) pOrder.push(p0 - i); }
    for (var ci = 0; ci < 3; ci++) {
      for (var a = 0; a < aOrder.length; a++) {
        for (var q = 0; q < pOrder.length; q++) {
          var ai = aOrder[a], pi = pOrder[q];
          if (this.sims - last >= 12) { last = this.sims; yield 0; }
          if (pi < this.pmin || !this.ok(st, ci, ai, pi)) continue;
          for (var da = -1; da <= 1; da++) for (var dq = -1; dq <= 1; dq++) {
            if (this.win(st, ci, ai + da, pi + dq)) { var pl = this.plan(ci, ai + da, pi + dq); pl.sims = this.sims; return pl; }
          }
        }
      }
    }
    return null;
  };
  function runSync(it) { var r; do { r = it.next(); } while (!r.done); return r.value; }
  function findLine(w, stones, dp, pReach) { return runSync(new Solver(w, dp, pReach).search(stones)); }
  /* Least power that reaches the front of the rings on empty, unswept ice. */
  function reachPower(w) {
    var lo = 0, hi = 1, target = w.R + SR;
    for (var k = 0; k < 14; k++) {
      var m = (lo + hi) / 2, r = simThrow(w, [], { p: m, ang: 0 });
      var y = r.thrown.out ? -1e9 : r.thrown.y;
      if (y > target) lo = m; else hi = m;
    }
    return lo;
  }

  /* ---------- end layouts ---------- */
  function genBlocker(w, n, st, rng, allowTight) {
    var R = w.R;
    for (var tries = 0; tries < 60; tries++) {
      var r = rng(), x, y, kind;
      if (allowTight && r < 0.35) { kind = 'tight'; var a0 = rng() * 6.283, d0 = rng() * 0.35 * R; x = Math.cos(a0) * d0; y = Math.sin(a0) * d0; }
      else if (r < 0.6) { kind = 'house'; var a1 = -0.25 + rng() * (Math.PI + 0.5), d1 = (0.3 + rng() * 0.7) * R; x = Math.cos(a1) * d1; y = Math.sin(a1) * d1; }
      else if (r < 0.9) { kind = 'guard'; x = (rng() * 2 - 1) * (46 - Math.min(22, n)); y = R + 28 + rng() * (HOG - 60 - R - 28); }
      else { kind = 'side'; x = (rng() < 0.5 ? -1 : 1) * (55 + rng() * 60); y = rng() * (HOG - 40); }
      if (n === 1 && kind !== 'guard' && kind !== 'house') continue;
      if (Math.abs(x) + SR + 8 > HALF) continue;
      var clash = false;
      for (var i = 0; i < st.length; i++) if (hyp(st[i].x - x, st[i].y - y) < 2 * SR + 5) { clash = true; break; }
      if (clash) continue;
      var s = mkStone(x, y, false); s.blk = kind; return s;
    }
    return null;
  }

  /* Does the 3x3 window around a found line still score on this layout? */
  function windowHolds(w, stones, line) {
    for (var da = -1; da <= 1; da++) for (var dq = -1; dq <= 1; dq++) {
      var pl = { p: line.p + dq / NP, ang: line.ang + da * ASTEP, curl: line.curl, curlAt: CURL_AT };
      if (simThrow(w, stones, pl).pts <= 0) return false;
    }
    return true;
  }

  /* Build end n one blocker at a time. After each blocker the current scoring
     line is re-checked; if the blocker broke it the solver looks for another,
     and a blocker that leaves no scoring line at all is taken away again. */
  function* buildEndIter(n, rng) {
    var w = endWorld(n, rng), dp = drawPower(w), pr = reachPower(w), count = blockerCount(n);
    var sol = new Solver(w, dp, pr), st = [], line = yield* sol.search(st), fails = 0, rejected = 0, searches = 1;
    var tight = tightCount(n), attempts = 0;
    while (st.length < count && attempts++ < count + 10 && rejected < 4 + Math.floor(n / 3)) {
      var s = genBlocker(w, n, st, rng, tight > 0);
      if (!s) { fails++; continue; }
      if (s.blk === 'tight') tight--;
      st.push(s);
      if (line && sol.win(st, line.ci, line.ai, line.pi)) continue;
      yield 0;
      var nl = yield* sol.search(st); searches++;
      if (nl) { line = nl; continue; }
      st.pop(); rejected++;
    }
    return { w: w, stones: st, dp: dp, line: line, tries: searches, rejected: rejected, count: st.length, sims: sol.sims };
  }
  function buildEnd(n, rng) { return runSync(buildEndIter(n, rng)); }

  /* ---------- run state ---------- */
  var S;
  var MAX_ENDS_DAILY = 5;

  function newRun(g) {
    S = {
      endNo: 0, w: null, stones: [], dp: 0.5, left: 4, thrownNo: 0,
      phase: 'intro', phaseT: 0, time: 0, acc: 0,
      aimP: 0.5, aimA: 0, lastP: -1, lastA: 0, drag: null, held: {},
      thrown: null, sweep: SWEEP_MAX, sweepHold: false, holdAt: 0, sweepPulse: 0, sweepKeys: {}, curlUsed: false, swipe: null, glideT: 0,
      trail: [], ghosts: [], banner: null, endKo: 0, endPts: 0, tally: null,
      cam: { z: 0.7, cy: 260 }, sweepSnd: 0, rumble: 0,
      total: { ends: 0, counted: 0, ko: 0, buttons: 0, full: 0, zeroEnds: 0 },
      lastLine: null, hintT: 0, pending: null
    };
    nextEnd(g);
    snapCam();
  }
  function setPhase(p) { S.phase = p; S.phaseT = 0; }

  function diffOf(g, endNo) { return g.mode === 'daily' ? endNo + 1 : endNo; }
  /* The next end is built while the last one is being counted, a little each frame. */
  function startBuild(g) { S.pending = { it: buildEndIter(diffOf(g, S.endNo + 1), g.rng), res: null }; }
  function pumpBuild(budget) {
    var P = S.pending; if (!P || P.res) return;
    var t0 = performance.now(), k = 0;
    while (k++ < 400) {
      var r = P.it.next();
      if (r.done) { P.res = r.value; return; }
      if (budget != null && performance.now() - t0 > budget) return;
    }
  }
  function nextEnd(g) {
    var e;
    if (S.pending) { pumpBuild(null); while (!S.pending.res) pumpBuild(null); e = S.pending.res; S.pending = null; }
    else e = buildEnd(diffOf(g, S.endNo + 1), g.rng);
    S.endNo++;
    if (g.mode !== 'daily' || S.endNo < MAX_ENDS_DAILY) startBuild(g);   // the next end is built a little each frame while this one is played
    S.w = e.w; S.dp = e.dp; S.stones = e.stones; S.lastLine = e.line; S.genTries = e.tries;
    S.stones.forEach(function (s, i) { s.id = 'b' + i; });
    S.blk0 = S.stones.length;
    S.left = 4; S.thrownNo = 0; S.endKo = 0; S.endPts = 0;
    S.trail = []; S.ghosts = [];
    S.aimP = Math.round(S.dp * 100) / 100; S.aimA = 0; S.lastP = -1;
    g.stat('end', S.endNo + (g.mode === 'daily' ? '/' + MAX_ENDS_DAILY : ''));
    g.stat('stones', 4);
    var bits = [S.blk0 + (S.blk0 === 1 ? ' blocker' : ' blockers')];
    if (S.w.keen > 1.03) bits.push('heavy ice'); else if (S.w.keen < 0.97) bits.push('keen ice');
    if (S.w.fall) bits.push('drift ' + (S.w.fall > 0 ? '→' : '←'));
    S.banner = { text: 'END ' + S.endNo, sub: bits.join(' · '), t: 1.6, max: 1.6 };
    setPhase('intro');
    if (g.state && g.state() === 'play') g.sfx('power');
  }

  /* ---------- camera ---------- */
  var TOP = 58, BOT = 622, CY = (TOP + BOT) / 2;
  function camTarget() {
    var R = S.w.R, top = -R - 46, bottom = HACK + 44;
    if (S.phase === 'glide') {
      var mx = -1e9;
      for (var i = 0; i < S.stones.length; i++) { var s = S.stones[i]; if (s.moving && s.y > mx) mx = s.y; }
      if (mx > -1e9) bottom = Math.max(R + 70, mx + 70);
      else bottom = R + 90;
      top = Math.min(top, minMovingY() - 40);
    } else if (S.phase === 'score' || S.phase === 'settle' || S.phase === 'over') {
      bottom = Math.max(R + 60, settleBottom());
    }
    var z = C((BOT - TOP) / (bottom - top), 0.5, 1.25);
    return { z: z, cy: (top + bottom) / 2 };
  }
  function minMovingY() { var m = 1e9; for (var i = 0; i < S.stones.length; i++) if (S.stones[i].moving) m = Math.min(m, S.stones[i].y); return m === 1e9 ? 0 : m; }
  function settleBottom() {
    var b = S.w.R + 60;
    for (var i = 0; i < S.stones.length; i++) if (S.stones[i].y < HOG + 20) b = Math.max(b, S.stones[i].y + 50);
    return Math.min(b, HACK + 44);
  }
  function snapCam() { var t = camTarget(); S.cam.z = t.z; S.cam.cy = t.cy; }
  function camUpdate(dt) {
    var t = camTarget(), k = 1 - Math.exp(-(S.phase === 'glide' ? 3.2 : 2.6) * dt);
    S.cam.z += (t.z - S.cam.z) * k; S.cam.cy += (t.cy - S.cam.cy) * k;
  }
  function sx(x) { return W / 2 + x * S.cam.z; }
  function sy(y) { return CY + (y - S.cam.cy) * S.cam.z; }

  /* ---------- throwing ---------- */
  function throwStone(g) {
    if (S.phase !== 'aim') return;
    var p = C(S.aimP, 0, 1), a = C(S.aimA, -AMAX, AMAX);
    S.lastP = p; S.lastA = a;
    var th = launch(p, a); th.id = 'm' + S.thrownNo; th.num = S.thrownNo + 1;
    S.stones.push(th); S.thrown = th;
    S.left--; S.thrownNo++;
    g.stat('stones', S.left);
    S.sweep = S.w.sweep; S.sweepHold = false; S.sweepPulse = 0; S.sweepKeys = {}; S.curlUsed = false; S.swipe = null; S.glideT = 0; S.acc = 0;
    S.trail = [];
    S.drag = null;
    setPhase('glide');
    g.sfx('whoosh'); g.buzz(10);
    g.fx.spray(sx(0), sy(HACK) + 10, COL.cyan, 14, Math.PI / 2, 1.2, 160);
    g.fx.ring(sx(0), sy(HACK), COL.cyan, 40, 0.3);
  }
  function addCurl(g, dir) {
    var th = S.thrown;
    if (S.phase !== 'glide' || S.curlUsed || !th || !th.moving || th.out) return;
    S.curlUsed = true; th.spin = dir;
    g.sfx('spring'); g.buzz(8);
    g.fx.text(sx(th.x) + dir * 30, sy(th.y) - 4, dir > 0 ? 'CURL ↷' : '↶ CURL', COL.violet, 15);
    g.fx.ring(sx(th.x), sy(th.y), COL.violet, 34, 0.35);
  }
  function sweeping() {
    if (S.phase !== 'glide' || !S.thrown || !S.thrown.moving || S.thrown.out || S.sweep <= 0) return false;
    var key = false; for (var k in S.sweepKeys) if (S.sweepKeys[k]) key = true;
    return (S.sweepHold && S.time - S.holdAt > 0.1) || S.sweepPulse > 0 || key;
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.time += dt; S.phaseT += dt;
    if (S.phase !== 'score') pumpBuild(3);
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    for (var gi = S.ghosts.length - 1; gi >= 0; gi--) { S.ghosts[gi].t -= dt; if (S.ghosts[gi].t <= 0) S.ghosts.splice(gi, 1); }
    camUpdate(dt);
    if (S.phase === 'intro') {
      if (S.phaseT > 1.2) setPhase('aim');
    } else if (S.phase === 'aim') {
      aimKeys(g, dt);
      S.hintT += dt;
    } else if (S.phase === 'glide') {
      glide(g, dt);
    } else if (S.phase === 'settle') {
      if (S.phaseT > 0.6) afterThrow(g);
    } else if (S.phase === 'score') {
      tally(g, dt);
    }
  }

  function aimKeys(g, dt) {
    var k = g.keys, h = S.held;
    function rep(name, on) { if (on) h[name] = (h[name] || 0) + dt; else h[name] = 0; return on && h[name] > 0.22; }
    if (rep('l', k.ArrowLeft || k.KeyA)) S.aimA = C(S.aimA - 0.05 * dt, -AMAX, AMAX);
    if (rep('r', k.ArrowRight || k.KeyD)) S.aimA = C(S.aimA + 0.05 * dt, -AMAX, AMAX);
    if (rep('u', k.ArrowUp || k.KeyW)) S.aimP = C(S.aimP + 0.25 * dt, 0, 1);
    if (rep('d', k.ArrowDown || k.KeyS)) S.aimP = C(S.aimP - 0.25 * dt, 0, 1);
  }

  function glide(g, dt) {
    if (S.sweepPulse > 0) S.sweepPulse -= dt;
    S.acc += dt;
    var ev = [], guard = 0, swept = false;
    while (S.acc >= DT - 1e-6 && guard++ < 12) {
      S.acc -= DT;
      var sw = sweeping() ? S.thrown : null;
      if (sw) { S.sweep = Math.max(0, S.sweep - DT); swept = true; }
      stepWorld(S.w, S.stones, sw, ev);
      S.glideT += DT;
    }
    if (S.acc < 0) S.acc = 0; if (S.acc > DT) S.acc = 0;
    var th = S.thrown;
    if (th && !th.out && th.moving) {
      var last = S.trail[S.trail.length - 1];
      if (!last || hyp(last.x - th.x, last.y - th.y) > 6) S.trail.push({ x: th.x, y: th.y });
      if (S.trail.length > 90) S.trail.shift();
    }
    /* sweeping juice */
    if (swept && th && !th.out) {
      S.sweepSnd -= dt;
      var ang = Math.atan2(th.vy, th.vx), fx = sx(th.x + Math.cos(ang) * (SR + 10)), fy = sy(th.y + Math.sin(ang) * (SR + 10));
      g.fx.spray(fx, fy, COL.ice, 2, ang + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1), 0.9, 90);
      if (S.sweepSnd <= 0) { S.sweepSnd = 0.085; TA.tone({ noise: true, f: 2200 + Math.random() * 1400, hp: true, d: 0.06, v: 0.08 }); }
    }
    /* glide rumble */
    S.rumble -= dt;
    if (th && th.moving && S.rumble <= 0) { S.rumble = 0.22; var spf = hyp(th.vx, th.vy) / VMAX; TA.tone({ noise: true, f: 260 + spf * 300, d: 0.26, v: 0.025 + spf * 0.04 }); }
    for (var i = 0; i < ev.length; i++) onEvent(g, ev[i]);
    var any = false;
    for (i = 0; i < S.stones.length; i++) if (S.stones[i].moving) { any = true; break; }
    if (!any) setPhase('settle'), settleNow(g);
  }

  function onEvent(g, e) {
    if (e.type === 'hit') {
      var imp = e.imp, x = sx(e.x), y = sy(e.y);
      TA.tone({ f: 1500 + Math.min(900, imp * 2), f2: 700, d: 0.07, type: 'square', v: C(0.05 + imp / 900, 0.05, 0.22) });
      TA.tone({ noise: true, f: 4000, f2: 900, d: 0.05, v: C(imp / 1200, 0.03, 0.15) });
      g.fx.burst(x, y, '#ffffff', 4 + Math.min(14, Math.round(imp / 25)), 80 + imp * 0.8, 2.2, 0.4);
      g.fx.burst(x, y, (e.a.mine && e.b.mine) ? COL.cyan : COL.pink, 3 + Math.min(10, Math.round(imp / 35)), 60 + imp * 0.6, 2.6, 0.5);
      if (imp > 60) { g.fx.shake(Math.min(8, imp / 40), 0.18); g.buzz(12); }
      if (imp > 150) g.fx.hitstop(0.045);
    } else if (e.type === 'out') {
      var s = e.s, ox = sx(C(s.x, -HALF, HALF)), oy = sy(Math.max(s.y, S.w.back - SR));
      S.ghosts.push({ x: C(s.x, -HALF + SR, HALF - SR), y: Math.max(s.y, S.w.back - SR), mine: s.mine, t: 0.6, max: 0.6 });
      if (!s.mine) {
        S.endKo++; S.total.ko++;
        var pts = 15 * S.endNo;
        g.addScore(pts);
        g.fx.text(C(ox, 60, W - 60), C(oy + 26, 80, H - 40), 'KNOCKOUT +' + pts, COL.pink, 18);
        g.fx.burst(ox, oy, COL.pink, 22, 240, 3); g.fx.ring(ox, oy, COL.pink, 60, 0.4);
        g.sfx('combo', 3 + S.endKo); g.fx.shake(5, 0.2);
        if (S.endKo === S.blk0 && S.blk0 >= 2) {
          var b = 25 * S.endNo; g.addScore(b);
          g.fx.text(W / 2, 150, 'CLEAN ICE +' + b, COL.gold, 22); g.sfx('power'); g.fx.flash(COL.pink, 0.15);
        }
      } else {
        g.fx.text(C(ox, 50, W - 50), C(oy + 26, 80, H - 40), 'OUT', '#9aa3c7', 16);
        g.fx.burst(ox, oy, COL.cyan, 12, 160, 2.4);
        g.sfx('miss');
      }
      if (s === S.thrown) S.thrown = null;
    }
  }

  function settleNow(g) {
    /* hogged: your stones short of the hog line are taken off */
    for (var i = S.stones.length - 1; i >= 0; i--) {
      var s = S.stones[i];
      if (s.mine && s.y > HOG) {
        S.stones.splice(i, 1);
        S.ghosts.push({ x: s.x, y: s.y, mine: true, t: 0.6, max: 0.6 });
        g.fx.text(sx(s.x), sy(s.y) - 24, 'HOGGED', '#9aa3c7', 17); g.sfx('miss');
        g.fx.burst(sx(s.x), sy(s.y), '#9aa3c7', 10, 120, 2);
      }
    }
    var th = S.thrown;
    if (th && S.stones.indexOf(th) >= 0) {
      var hs = houseScore(S.w, S.stones), mine = hs.list.filter(function (q) { return q.s === th; })[0];
      if (mine) {
        var names = ['', 'IN THE RINGS', 'NICE', 'GREAT', 'BUTTON!'];
        g.fx.text(sx(th.x), sy(th.y) - 26, names[mine.v], mine.v === 4 ? COL.gold : COL.cyan, mine.v === 4 ? 22 : 16);
        g.sfx('coin', mine.v * 2); g.fx.ring(sx(th.x), sy(th.y), mine.v === 4 ? COL.gold : COL.cyan, 40, 0.4);
        if (mine.v === 4) { g.fx.burst(sx(th.x), sy(th.y), COL.gold, 18, 200, 2.6); g.buzz(15); }
      }
    }
  }

  function afterThrow(g) {
    S.thrown = null;
    if (S.left > 0) { setPhase('aim'); g.sfx('click'); return; }
    var hs = houseScore(S.w, S.stones);
    S.tally = { list: hs.list, i: 0, next: 0.45, pts: 0, done: -1, zero: hs.pts === 0 };
    setPhase('score');
  }

  function tally(g, dt) {
    var T = S.tally, mult = S.endNo;
    pumpBuild(8);
    if (T.i < T.list.length && S.phaseT >= T.next) {
      var q = T.list[T.i], pts = q.v * 10 * mult;
      g.addScore(pts); T.pts += pts; S.endPts += pts;
      S.total.counted++; if (q.v === 4) S.total.buttons++;
      q.s.lit = 1;
      g.fx.text(sx(q.s.x), sy(q.s.y) - 22, '+' + pts, q.v === 4 ? COL.gold : '#ffffff', 16 + q.v * 2);
      g.fx.ring(sx(q.s.x), sy(q.s.y), COL.gold, 36, 0.4);
      g.sfx('coin', 2 + T.i * 2);
      T.i++; T.next += 0.4;
      if (T.i === 4) {
        var fb = 50 * mult; g.addScore(fb); S.endPts += fb; S.total.full++;
        g.fx.text(W / 2, 170, 'FULL HOUSE +' + fb, COL.gold, 24); g.sfx('win'); g.fx.flash(COL.gold, 0.18);
      }
    }
    if (T.i >= T.list.length && T.done < 0) {
      T.done = S.phaseT;
      S.total.ends++;
      if (T.zero) {
        S.total.zeroEnds++;
        S.banner = { text: 'NO STONE COUNTED', sub: g.mode === 'daily' ? 'end ' + S.endNo + ' scores nothing' : 'the run ends here', t: 1.6, max: 1.6, bad: true };
        g.sfx('hurt'); g.fx.shake(6, 0.3);
      } else {
        S.banner = { text: 'END ' + S.endNo + '  +' + S.endPts, sub: T.list.length + (T.list.length === 1 ? ' stone counts' : ' stones count') + (S.endKo ? ' · ' + S.endKo + ' knocked out' : ''), t: 1.6, max: 1.6 };
        g.sfx('power');
      }
    }
    if (T.done >= 0 && S.phaseT - T.done > 1.5) {
      var daily = g.mode === 'daily';
      if ((T.zero && !daily) || (daily && S.endNo >= MAX_ENDS_DAILY)) {
        setPhase('over');
        g.over({
          title: daily ? "Today's run done" : 'Run over',
          message: daily ? 'Five ends played on today\'s ice.' : 'No stone counted in end ' + S.endNo + '.',
          stats: [['Ends scored', S.total.ends - S.total.zeroEnds], ['Stones counted', S.total.counted], ['Buttons', S.total.buttons], ['Knockouts', S.total.ko]],
          delay: 300
        });
        return;
      }
      nextEnd(g);
    }
  }

  /* ---------- input ---------- */
  function down(g, p) {
    if (S.phase === 'aim') { S.drag = { sx: p.x, sy: p.y, x: p.x, y: p.y, p0: S.aimP, a0: S.aimA }; return; }
    if (S.phase === 'glide') {
      S.sweepHold = true; S.holdAt = S.time;
      S.swipe = { x: p.x, y: p.y };
    }
  }
  function dragAim(p) {
    var d = S.drag, dx = p.x - d.sx, dy = p.y - d.sy;
    d.x = p.x; d.y = p.y;
    S.aimP = C((dy - 24) / 190, 0, 1);
    S.aimA = C(-dx * 0.002, -AMAX, AMAX);
  }
  function move(g, p) {
    if (S.phase === 'aim' && S.drag) { dragAim(p); return; }
    if (S.phase === 'glide' && S.swipe && g.ptr.down) {
      var dx = p.x - S.swipe.x, dy = p.y - S.swipe.y;
      if (Math.abs(dx) > 34 && Math.abs(dx) > 1.4 * Math.abs(dy)) { addCurl(g, dx > 0 ? 1 : -1); S.swipe = null; S.sweepHold = false; }
    }
  }
  function up(g, p, info) {
    if (S.phase === 'aim' && S.drag) {
      dragAim(p);
      var pull = S.drag.y - S.drag.sy;
      if (pull < 24) { S.aimP = S.drag.p0; S.aimA = S.drag.a0; S.drag = null; S.pullHint = 1.2; g.sfx('tick'); return; }
      throwStone(g);
      return;
    }
    if (S.phase === 'glide' && S.swipe && info && info.tap) S.sweepPulse = 0.25;   // a tap sweeps for a moment
    S.sweepHold = false; S.swipe = null;
  }
  function key(g, k) {
    if (S.phase === 'aim') {
      if (k === 'ArrowLeft' || k === 'KeyA') { S.aimA = C(S.aimA - 0.004, -AMAX, AMAX); g.sfx('tick'); }
      if (k === 'ArrowRight' || k === 'KeyD') { S.aimA = C(S.aimA + 0.004, -AMAX, AMAX); g.sfx('tick'); }
      if (k === 'ArrowUp' || k === 'KeyW') { S.aimP = C(Math.round(S.aimP * 100 + 1) / 100, 0, 1); g.sfx('tick'); }
      if (k === 'ArrowDown' || k === 'KeyS') { S.aimP = C(Math.round(S.aimP * 100 - 1) / 100, 0, 1); g.sfx('tick'); }
      if (k === 'Space' || k === 'Enter') throwStone(g);
      return;
    }
    if (S.phase === 'glide') {
      if (k === 'Space' || k === 'Enter' || k === 'ArrowUp' || k === 'KeyW' || k === 'ArrowDown' || k === 'KeyS') { S.sweepKeys[k] = true; S.sweepPulse = Math.max(S.sweepPulse, 0.1); }
      if (k === 'ArrowLeft' || k === 'KeyA') addCurl(g, -1);
      if (k === 'ArrowRight' || k === 'KeyD') addCurl(g, 1);
    }
  }
  function keyup(g, k) { if (S.sweepKeys[k]) S.sweepKeys[k] = false; }

  /* ---------- drawing ---------- */
  var pebbles = null;
  function makePebbles() {
    var r = TA.rng(4242), a = [];
    for (var i = 0; i < 260; i++) a.push({ x: (r() * 2 - 1) * HALF, y: -230 + r() * (HACK + 300), s: 0.6 + r() * 1.3, a: 0.04 + r() * 0.1 });
    return a;
  }

  function draw(g, ctx) {
    var z = S.cam.z, R = S.w.R, t = S.time;
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
    /* side glow */
    var bgr = ctx.createLinearGradient(0, 0, W, 0);
    bgr.addColorStop(0, '#0b0e1c'); bgr.addColorStop(0.5, '#080A12'); bgr.addColorStop(1, '#0b0e1c');
    ctx.fillStyle = bgr; ctx.fillRect(0, 0, W, H);

    var x0 = sx(-HALF), x1 = sx(HALF), yTop = sy(S.w.back - 70), yBot = sy(HACK + 70);
    /* ice */
    var ice = ctx.createLinearGradient(0, yTop, 0, yBot);
    ice.addColorStop(0, '#16203f'); ice.addColorStop(0.35, '#111a33'); ice.addColorStop(1, '#0d1328');
    ctx.fillStyle = ice; ctx.fillRect(x0, yTop, x1 - x0, yBot - yTop);
    /* pebble */
    if (!pebbles) pebbles = makePebbles();
    ctx.fillStyle = '#cfe8ff';
    for (var i = 0; i < pebbles.length; i++) {
      var pb = pebbles[i], py = sy(pb.y);
      if (py < -4 || py > H + 4) continue;
      ctx.globalAlpha = pb.a * (0.7 + 0.3 * Math.sin(t * 1.3 + i));
      ctx.fillRect(sx(pb.x), py, pb.s, pb.s);
    }
    ctx.globalAlpha = 1;
    /* drift chevrons */
    if (S.w.fall) {
      var dir = S.w.fall > 0 ? 1 : -1, strength = Math.min(1, Math.abs(S.w.fall) / 4);
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 2;
      for (var cy2 = HOG + 40; cy2 < HACK - 40; cy2 += 90) {
        for (var cx2 = -100; cx2 <= 100; cx2 += 100) {
          var off = ((t * 18 * dir) % 100 + 100) % 100 - 50;
          var ax = sx(cx2 + off), ay = sy(cy2 + (cx2 / 100) * 30);
          ctx.globalAlpha = 0.14 + 0.16 * strength;
          ctx.beginPath(); ctx.moveTo(ax - 6 * dir * z, ay - 7 * z); ctx.lineTo(ax + 4 * dir * z, ay); ctx.lineTo(ax - 6 * dir * z, ay + 7 * z); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    /* lines */
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(77,141,255,0.22)';
    ctx.beginPath(); ctx.moveTo(sx(0), yTop); ctx.lineTo(sx(0), yBot); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, sy(0)); ctx.lineTo(x1, sy(0)); ctx.stroke();
    // back line
    ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, sy(S.w.back)); ctx.lineTo(x1, sy(S.w.back)); ctx.stroke();
    // hog line
    ctx.save();
    ctx.strokeStyle = COL.cyan; ctx.globalAlpha = 0.55; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(x0, sy(HOG)); ctx.lineTo(x1, sy(HOG)); ctx.stroke();
    ctx.restore();
    TA.text(ctx, 'HOG LINE', x1 - 4, sy(HOG) - 9, Math.max(8, Math.round(9 * z + 1)), 'rgba(53,217,242,0.55)', 'right', '700');
    // hack
    ctx.fillStyle = 'rgba(139,92,246,0.35)';
    TA.rrect(ctx, sx(-22), sy(HACK + 22), 44 * z, 10 * z, 4); ctx.fill();

    /* house */
    drawHouse(ctx, R, t);

    /* boards */
    ctx.save();
    ctx.shadowColor = COL.violet; ctx.shadowBlur = 14;
    ctx.strokeStyle = COL.violet; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, yTop); ctx.lineTo(x0, yBot); ctx.moveTo(x1, yTop); ctx.lineTo(x1, yBot); ctx.moveTo(x0, yTop); ctx.lineTo(x1, yTop); ctx.stroke();
    ctx.restore();

    /* trail */
    if (S.trail.length > 1) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (var pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? '#e8fbff' : COL.cyan;
        ctx.lineWidth = pass ? 1.6 : 7 * z;
        ctx.globalAlpha = pass ? 0.5 : 0.18;
        ctx.beginPath();
        for (var k = 0; k < S.trail.length; k++) { var tp = S.trail[k]; if (k) ctx.lineTo(sx(tp.x), sy(tp.y)); else ctx.moveTo(sx(tp.x), sy(tp.y)); }
        if (S.thrown && !S.thrown.out) ctx.lineTo(sx(S.thrown.x), sy(S.thrown.y));
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ghosts of stones that left the ice */
    for (i = 0; i < S.ghosts.length; i++) {
      var gh = S.ghosts[i];
      drawStone(ctx, sx(gh.x), sy(gh.y), SR * z * (1 + (1 - gh.t / gh.max) * 0.6), gh.mine, 0, gh.t / gh.max * 0.6, false, 0);
    }

    /* counting preview */
    var hs = houseScore(S.w, S.stones), cnt = {};
    hs.list.forEach(function (q) { cnt[q.s.id] = q.v; });
    for (i = 0; i < S.stones.length; i++) {
      var s = S.stones[i];
      drawStone(ctx, sx(s.x), sy(s.y), SR * z, s.mine, s.rot, 1, s === S.thrown && sweeping(), cnt[s.id] && !s.moving ? cnt[s.id] : 0);
    }

    /* waiting stone + aim */
    if (S.phase === 'aim' || S.phase === 'intro') drawAim(g, ctx);
  }

  function drawHouse(ctx, R, t) {
    var hx = sx(0), hy = sy(0), z = S.cam.z;
    var rings = [[R, COL.blue, 0.16], [R * 0.72, '#111a33', 1], [R * 0.72, COL.violet, 0.14], [R * 0.42, '#111a33', 1], [R * 0.42, COL.cyan, 0.13]];
    TA.glow(ctx, hx, hy, R * z * 1.5, COL.blue, 0.25);
    for (var i = 0; i < rings.length; i++) {
      ctx.globalAlpha = rings[i][2]; ctx.fillStyle = rings[i][1];
      ctx.beginPath(); ctx.arc(hx, hy, rings[i][0] * z, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    var strokes = [[R, COL.blue], [R * 0.72, COL.violet], [R * 0.42, COL.cyan], [R * 0.15, COL.gold]];
    ctx.save();
    for (i = 0; i < strokes.length; i++) {
      ctx.strokeStyle = strokes[i][1]; ctx.lineWidth = i === 3 ? 2.5 : 3;
      ctx.shadowColor = strokes[i][1]; ctx.shadowBlur = 10;
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 2 + i);
      ctx.beginPath(); ctx.arc(hx, hy, strokes[i][0] * z, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = COL.gold; ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 3);
    ctx.beginPath(); ctx.arc(hx, hy, R * 0.15 * z, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 1;
    TA.glow(ctx, hx, hy, R * 0.3 * z, COL.gold, 0.35);
  }

  function drawStone(ctx, x, y, r, mine, rot, alpha, swept, val) {
    var c = mine ? COL.cyan : COL.pink;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (val) {
      var pulse = 0.5 + 0.5 * Math.sin(S.time * 5);
      ctx.strokeStyle = val === 4 ? COL.gold : 'rgba(255,209,102,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r + 4 + pulse * 2, 0, 6.2832); ctx.stroke();
    }
    TA.glow(ctx, x, y, r * (swept ? 3.2 : 2.4), c, swept ? 0.7 : 0.45);
    var gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    gr.addColorStop(0, mine ? '#e6fdff' : '#ffe3f1'); gr.addColorStop(0.45, mine ? '#1f6f86' : '#7a2a58'); gr.addColorStop(1, '#0a0f20');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, r * 0.2);
    ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, 6.2832); ctx.stroke();
    /* handle: shows the spin */
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.strokeStyle = mine ? '#ffffff' : '#ffd0e8'; ctx.lineWidth = Math.max(1.5, r * 0.22); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.42, 0); ctx.lineTo(r * 0.42, 0); ctx.stroke();
    if (!mine) { ctx.lineWidth = Math.max(1, r * 0.12); ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, 6.2832); ctx.stroke(); }
    ctx.restore();
    if (val) {
      ctx.save();
      ctx.fillStyle = val === 4 ? COL.gold : '#ffffff';
      ctx.font = '800 ' + Math.max(10, Math.round(r * 0.95)) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(val, x + r + 5, y - r - 3); ctx.fillText(val, x + r + 5, y - r - 3);
      ctx.restore();
    }
  }

  function drawAim(g, ctx) {
    var z = S.cam.z, x = sx(0), y = sy(HACK), r = SR * z;
    var bob = S.phase === 'intro' ? 0 : Math.sin(S.time * 4) * 1.5;
    /* aim line: longer for more power */
    var a = S.aimA, len = (90 + 260 * S.aimP) * z;
    ctx.save();
    ctx.setLineDash([6, 7]); ctx.lineDashOffset = -S.time * 30;
    ctx.strokeStyle = COL.cyan; ctx.globalAlpha = 0.75; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(a) * len, y - Math.cos(a) * len); ctx.stroke();
    ctx.setLineDash([]);
    var ex = x + Math.sin(a) * len, ey = y - Math.cos(a) * len;
    ctx.globalAlpha = 0.9; ctx.fillStyle = COL.cyan;
    ctx.beginPath(); ctx.moveTo(ex + Math.sin(a) * 9, ey - Math.cos(a) * 9); ctx.lineTo(ex + Math.cos(a) * 6, ey + Math.sin(a) * 6); ctx.lineTo(ex - Math.cos(a) * 6, ey - Math.sin(a) * 6); ctx.fill();
    ctx.restore();
    /* pull-back band */
    if (S.drag) {
      var pull = Math.max(0, S.drag.y - S.drag.sy);
      ctx.save(); ctx.strokeStyle = COL.pink; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sin(a) * Math.min(80, pull * 0.4), y + Math.cos(a) * Math.min(80, pull * 0.4)); ctx.stroke(); ctx.restore();
    }
    drawStone(ctx, x, y + bob, r * 1.08, true, S.time * 0.4, 1, false, 0);
  }

  function drawTop(g, ctx) {
    var t = S.time, i;
    /* top strip */
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fillRect(0, 0, W, 50);
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.beginPath(); ctx.moveTo(0, 50.5); ctx.lineTo(W, 50.5); ctx.stroke();
    ctx.restore();
    TA.text(ctx, 'END ' + S.endNo + (g.mode === 'daily' ? '/' + MAX_ENDS_DAILY : ''), 14, 18, 15, '#ffffff', 'left', '900');
    TA.text(ctx, 'x' + S.endNo + ' points', 14, 37, 11, COL.gold, 'left', '700');
    /* stones left */
    for (i = 0; i < 4; i++) {
      var used = i >= S.left, px = W / 2 - 39 + i * 26, py = 25;
      if (!used) TA.glow(ctx, px, py, 16, COL.cyan, 0.4);
      ctx.fillStyle = used ? '#1b2036' : '#0a1a26';
      ctx.strokeStyle = used ? '#3a4266' : COL.cyan; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(px, py, 8, 0, 6.2832); ctx.fill(); ctx.stroke();
    }
    var hs = houseScore(S.w, S.stones);
    TA.text(ctx, 'counting', W - 14, 16, 10, '#9aa3c7', 'right', '700');
    TA.text(ctx, String(hs.pts * 10 * S.endNo), W - 14, 34, 17, hs.pts ? COL.gold : '#5d6488', 'right', '900');

    /* side gauges */
    if (S.phase === 'aim' || S.phase === 'intro') powerBar(ctx);
    if (S.phase === 'glide') sweepBar(ctx);

    /* ice info */
    var info = [];
    if (S.w.keen > 1.03) info.push('heavy ice'); else if (S.w.keen < 0.97) info.push('keen ice');
    if (S.w.fall) info.push('drift ' + (S.w.fall > 0 ? '→' : '←'));
    if (info.length) TA.text(ctx, info.join(' · '), W / 2, 62, 11, 'rgba(173,196,255,0.7)', 'center', '700');

    /* hints */
    var first = S.endNo === 1 && g.mode !== 'daily';
    if (S.phase === 'aim' && (first && S.thrownNo === 0 || S.pullHint > 0)) {
      if (S.pullHint > 0) S.pullHint -= 1 / 60;
      var hy = sy(HACK) - 62, k = (t * 0.8) % 1;
      ctx.save(); ctx.globalAlpha = 0.9;
      /* on a first run the kit's coach tip says the same for its first seconds */
      if (S.pullHint > 0 || !g.coachUp) TA.text(ctx, S.pullHint > 0 ? 'Pull down farther, then let go' : 'Drag down to set power, let go to throw', W / 2, Math.min(H - 70, hy), 13, '#ffffff', 'center', '800');
      ctx.globalAlpha = 0.7 * (1 - k);
      ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(W / 2 + 70, Math.min(H - 70, hy) + 22 + k * 40, 7, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    if (S.phase === 'glide' && (S.endNo === 1 || S.endNo === 2 && S.thrownNo === 1) && g.mode !== 'daily') {
      ctx.save(); ctx.globalAlpha = 0.85;
      TA.text(ctx, 'Hold to sweep · swipe sideways to curl', W / 2, H - 22, 13, '#ffffff', 'center', '800');
      ctx.restore();
    }

    /* banner */
    if (S.banner) {
      var b = S.banner, age = 1 - b.t / b.max, al = C(Math.min(age / 0.15, b.t / 0.35), 0, 1);
      var sc = 0.85 + 0.15 * TA.ease(age / 0.2);
      ctx.save(); ctx.globalAlpha = al;
      var by = (S.phase === 'score' || S.phase === 'over') ? 470 : 248;   // keep the counted stones in view
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 40, by, W - 80, 86, 16); ctx.fill();
      ctx.strokeStyle = b.bad ? COL.pink : COL.violet; ctx.lineWidth = 2; ctx.stroke();
      ctx.translate(W / 2, by + 32); ctx.scale(sc, sc);
      TA.text(ctx, b.text, 0, 0, 28, b.bad ? COL.pink : '#ffffff', 'center', '900');
      TA.text(ctx, b.sub, 0, 30, 13, b.bad ? '#ffc2df' : COL.cyan, 'center', '700');
      ctx.restore();
    }
  }

  function powerBar(ctx) {
    var x = W - 30, y0 = 120, y1 = 520, h = y1 - y0, p = S.aimP;
    ctx.save();
    ctx.fillStyle = 'rgba(17,21,34,0.85)'; TA.rrect(ctx, x - 9, y0 - 6, 18, h + 12, 9); ctx.fill();
    var gr = ctx.createLinearGradient(0, y1, 0, y0);
    gr.addColorStop(0, COL.green); gr.addColorStop(0.5, COL.cyan); gr.addColorStop(1, COL.pink);
    ctx.fillStyle = gr; TA.rrect(ctx, x - 5, y1 - h * p, 10, Math.max(2, h * p), 5); ctx.fill();
    /* draw weight mark */
    var dy = y1 - h * S.dp;
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 13, dy); ctx.lineTo(x + 13, dy); ctx.stroke();
    TA.text(ctx, 'DRAW', x - 16, dy, 10, COL.gold, 'right', '800');
    var hogP = (Math.sqrt(2 * S.w.decel * (HACK - HOG)) - VMIN) / (VMAX - VMIN);
    var hy = y1 - h * C(hogP, 0, 1);
    ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.beginPath(); ctx.moveTo(x - 10, hy); ctx.lineTo(x + 10, hy); ctx.stroke();
    TA.text(ctx, 'HOG', x - 16, hy, 9, 'rgba(53,217,242,0.8)', 'right', '700');
    TA.text(ctx, 'HIT', x - 16, y0 + 14, 9, 'rgba(244,114,182,0.85)', 'right', '700');
    if (S.lastP >= 0) {
      var ly = y1 - h * S.lastP;
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(x + 10, ly); ctx.lineTo(x + 17, ly - 5); ctx.lineTo(x + 17, ly + 5); ctx.fill();
      ctx.globalAlpha = 1;
    }
    TA.text(ctx, Math.round(p * 100) + '%', x, y1 + 20, 12, '#ffffff', 'center', '800');
    ctx.restore();
  }

  function sweepBar(ctx) {
    var x = 26, y0 = 160, y1 = 480, h = y1 - y0, f = S.sweep / SWEEP_MAX, on = sweeping();
    ctx.save();
    ctx.fillStyle = 'rgba(17,21,34,0.85)'; TA.rrect(ctx, x - 9, y0 - 6, 18, h + 12, 9); ctx.fill();
    if (on) TA.glow(ctx, x, y1 - h * f, 30, COL.ice, 0.5);
    ctx.fillStyle = on ? '#e8fbff' : COL.blue;
    TA.rrect(ctx, x - 5, y1 - h * f, 10, Math.max(1, h * f), 5); ctx.fill();
    ctx.translate(x + 2, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2);
    TA.text(ctx, on ? 'SWEEPING' : 'SWEEP', 0, -22, 11, on ? '#ffffff' : 'rgba(173,196,255,0.75)', 'center', '800');
    ctx.restore();
    if (!S.curlUsed && S.thrown && S.thrown.moving) {
      ctx.save(); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(S.time * 6);
      TA.text(ctx, '↶ curl ↷', W - 44, 300, 12, COL.violet, 'center', '800');
      ctx.restore();
    }
  }

  function idle(g, dt) {
    if (!S) return;
    S.time += dt;
    if (S.banner && g.state() !== 'over') S.banner = null;
    if (S.banner) S.banner.t = Math.max(S.banner.t, S.banner.max * 0.5);   // keep the last message readable behind the card
    camUpdate(dt);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__stoneSlide = {
      S: function () { return S; },
      simThrow: simThrow, findLine: findLine, reachPower: reachPower, drawPower: drawPower, houseScore: houseScore, buildEnd: buildEnd, windowHolds: windowHolds, genBlocker: genBlocker, Solver: Solver, endWorld: endWorld,
      K: { SR: SR, HALF: HALF, HOG: HOG, HACK: HACK, VMIN: VMIN, VMAX: VMAX, AMAX: AMAX, DT: DT, SWEEP_MAX: SWEEP_MAX, NA: NA, NP: NP, ASTEP: ASTEP, CURL_AT: CURL_AT }
    };
  }

  TA.run({
    slug: 'stone-slide', width: W, height: H, maxScale: 1.25,
    coach: 'Phone or mouse: drag down to aim and set power, let go to throw; hold to sweep, swipe to curl. Keys: arrows aim, Space throws and sweeps, Left or Right curls.',
    coachWidth: 0.62,
    coachAt: 0.74,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Ends keep coming, with more blockers and smaller rings. The run ends when no stone counts.' },
      { id: 'daily', label: "Today's run", hint: 'Five ends on the same ice and blockers for everyone today. Every end is played.' }
    ],
    seedSalt: 83,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onMode: function (g) { newRun(g); snapCam(); },
    onPause: function () { if (S) { S.drag = null; S.sweepHold = false; S.sweepKeys = {}; } },
    down: down, move: move, up: up, key: key, keyup: keyup
  });
})();
