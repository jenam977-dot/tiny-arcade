/* Drift Loop - a top-down neon drift racer on a looping track. The car always
   accelerates and steers itself with limited grip; holding (mouse, touch or
   any drift key) throws it into a drift that turns sharply toward the inside
   of the coming corner. A drift fills a points pot that grows the longer you
   hold it and the closer you run to the inside wall; let go cleanly to bank
   it and grow the chain multiplier. Touching a wall loses the pot, the chain
   and speed; three hard hits end the run. Checkpoints add time.
   Every lap is faster, and the track sections between the start straights
   are rebuilt from the run's seed. Endless: survive as many laps as you can.
   Today's run: one seeded set of 5 laps, score = drift points + time bonus.
   Fairness: before a lap is used, the game's own fixed-step car physics,
   driven by a simple hold-and-release controller, must drive every section
   at 5% over the lap's top speed without touching a wall, from the racing
   start and from off-line entries into each section (left, right, angled).
   Corners must also be wider than the drift circle at that speed, and the
   loop may not cross itself. A lap that fails is rebuilt calmer; the plain
   base loop is proven at every speed the game uses. Checkpoint times come
   from the proof drive at the lap's real top speed. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EAF6FF', dim: '#8C95B8', red: '#FF5C7A'
  };

  /* ---------- car physics (shared by the game, the lap proof and tests) ---------- */
  var DT = 1 / 120;          // fixed physics step
  var A_GRIP = 200;          // lateral grip, px/s^2 (no drift)
  var A_DRIFT = 1000;        // lateral pull while drifting, px/s^2
  var ACC = 230, DECEL = 140; // toward the target speed
  var DRIFT_KEEP = 0.94;     // drifting target speed, share of top speed
  var CAR_R = 9;             // collision radius
  var REST = 0.3;            // wall bounce
  var SCRAPE = 260;          // speed lost per second while scraping a wall
  var HARD = 160;            // impact speed (px/s into the wall) that counts as a hard hit
  var SAMPLE = 6;            // track sample spacing, px
  var NCP = 16;              // control points around the loop
  var FIXED = { 15: 1, 0: 1, 1: 1, 2: 1 }; // around the start line; never rebuilt
  var BASE_A = 640, BASE_B = 820;          // base loop (ellipse) half-axes
  var V0 = 330, V_STEP = 24, V_CAP = 700;
  var DAILY_LAPS = 5, MAX_HITS = 3, PROOF_MARGIN = 1.05, TIME_BONUS = 100, TIME_CAP = 15;
  var PULL = 0.9;            // rad/s a drift turns in beyond the road
  var REC_T = 0.35, REC_BOOST = 2.2; // after a drift the tyres bite harder for a moment
  var EV_START = 1, EV_END = 2, EV_WALL = 4;
  var CHUNK = 500;            // proof steps per slice of work

  function lapParams(lap) {
    var l = lap - 1, v = Math.min(V_CAP, V0 + V_STEP * Math.min(l, 8) + 12 * Math.max(0, l - 8)), down = v / V0;
    return {
      lap: lap, v: v,
      aG: A_GRIP * down, aD: A_DRIFT * down,   // the neon cars grip harder the faster they go
      half: Math.max(44, 58 - 1.2 * l),
      amp: Math.min(0.46, 0.38 + 0.01 * l),
      tf: Math.max(1.08, 1.5 - 0.04 * l)
    };
  }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
  /* The self-steer: follow the road's curve a little ahead, turn the nose
     toward the road's direction there, and ease back toward the centre line. */
  function steerDes(T, k, ahead) {
    var j = (k.i + Math.round(ahead / SAMPLE)) % T.n;
    var psi = T.th[j] - Math.atan2(2.4 * k.d, 0.2 * k.v + 20);
    return k.v * T.k[j] + 6 * angDiff(psi, k.h);
  }
  function needSign(T, k) {
    // which way the car must turn for the road ahead: the drift goes this way
    return steerDes(T, k, 40 + 0.2 * k.v) >= 0 ? 1 : -1;
  }
  function nearest(T, x, y, i0) {
    var n = T.n, best = i0, bd = 1e18;
    for (var o = -24; o <= 24; o++) {
      var i = (i0 + o + n) % n, dx = T.x[i] - x, dy = T.y[i] - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function newCar(T, i, d, dh, v) {
    var th = T.th[i];
    return {
      x: T.x[i] - Math.sin(th) * d, y: T.y[i] + Math.cos(th) * d, h: th + (dh || 0), v: v || 0, i: i, prog: 0,
      d: d, drift: false, ddir: 1, dtime: 0, lock: false, w: 0, ev: 0, imp: 0, side: 0, rec: 0
    };
  }
  /* One fixed step. hold: drift button. P: {v, half}. */
  function stepCar(T, P, k, hold) {
    var v = Math.max(k.v, 60);
    var wDes = steerDes(T, k, 20 + 0.1 * k.v);
    var wg = P.aG / v, wd = P.aD / v, w;
    k.ev = 0; k.imp = 0;
    if (!hold) k.lock = false;
    if (hold && !k.drift && !k.lock) { k.drift = true; k.ddir = needSign(T, k); k.dtime = 0; k.ev |= EV_START; }
    else if (!hold && k.drift) { k.drift = false; k.ev |= EV_END; k.rec = REC_T; }
    if (k.rec > 0) { k.rec -= DT; wg *= 1 + REC_BOOST * Math.max(0, k.rec) / REC_T; } // counter-steer on the way out
    if (k.drift) {
      // a drift follows the road's curve with far more bite than grip, and slides
      // steadily toward the inside of the turn it was started for
      k.dtime += DT;
      var jf = (k.i + Math.round((20 + 0.1 * k.v) / SAMPLE)) % T.n;
      w = C(k.v * T.k[jf] + 6 * angDiff(T.th[jf], k.h) + k.ddir * PULL * Math.min(1, 0.3 + k.dtime / 0.25), -wd, wd);
    }
    else w = C(wDes, -wg, wg);
    k.w = w; k.wDes = wDes; k.wg = wg;
    k.h += w * DT;
    var tv = k.drift ? P.v * DRIFT_KEEP : P.v;
    if (k.v < tv) k.v = Math.min(tv, k.v + ACC * DT); else k.v = Math.max(tv, k.v - DECEL * DT);
    k.x += Math.cos(k.h) * k.v * DT; k.y += Math.sin(k.h) * k.v * DT;
    var oi = k.i; k.i = nearest(T, k.x, k.y, k.i);
    var di = k.i - oi; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n;
    k.prog += di;
    var th = T.th[k.i], sn = Math.sin(th), cs = Math.cos(th);
    var d = -(k.x - T.x[k.i]) * sn + (k.y - T.y[k.i]) * cs;
    var lim = P.half - CAR_R;
    k.d = d;
    if (Math.abs(d) > lim) {
      var s = d > 0 ? 1 : -1, over = Math.abs(d) - lim;
      var nx = s * sn, ny = -s * cs;             // into the track
      k.x += nx * over; k.y += ny * over; k.d = s * lim;
      var vx = Math.cos(k.h) * k.v, vy = Math.sin(k.h) * k.v, vn = vx * nx + vy * ny, imp = 0;
      if (vn < 0) { imp = -vn; vx -= (1 + REST) * vn * nx; vy -= (1 + REST) * vn * ny; }
      var sp = Math.hypot(vx, vy);
      sp = Math.max(50, sp - SCRAPE * DT - imp * 0.35);
      if (imp > HARD) sp *= 0.72;
      if (Math.hypot(vx, vy) > 1) k.h = Math.atan2(vy, vx);
      k.v = sp; k.ev |= EV_WALL; k.imp = imp; k.side = s;
      if (k.drift) { k.drift = false; k.lock = true; k.ev |= EV_END; }
    }
    return k;
  }
  /* The proof driver: hold while the self-steer can't turn hard enough
     toward the road, let go once it can. */
  function botHold(T, k) {
    var need = Math.abs(k.wDes || 0), wg = k.wg || 1, sg = (k.wDes || 0) >= 0 ? 1 : -1, lim = T.half - CAR_R;
    if (!k.drift) return need > wg * 1.1 && sg === needSign(T, k) && k.d * sg < 0.3 * lim;
    return sg === k.ddir && need > wg * 0.9 && k.d * k.ddir < 0.45 * lim;
  }

  /* ---------- track: closed cubic B-spline loop through jittered control points ---------- */
  function basePoint(i) { var a = i / NCP * TAU; return { x: BASE_A * Math.cos(a), y: BASE_B * Math.sin(a), a: a }; }
  function ctrlPoints(rng, amp) {
    var pts = [];
    for (var i = 0; i < NCP; i++) {
      var b = basePoint(i);
      var u = rng() * 2 - 1, aj = rng() - 0.5, style = rng(), e = rng();
      if (FIXED[i] || amp <= 0) { pts.push({ x: b.x, y: b.y, bx: b.x, by: b.y }); continue; }
      var r = 1 + amp * u;
      if (style < 0.28) r = 1 - amp * (1 + 0.6 * e);        // a dent: a hairpin pair
      else if (style < 0.46) r = 1 + amp * (0.8 + 0.5 * e); // a bulge: a long sweeper
      var a = b.a + aj * 0.8 * TAU / NCP;
      r = C(r, 0.4, 1.5);
      pts.push({ x: BASE_A * r * Math.cos(a), y: BASE_B * r * Math.sin(a), bx: b.x, by: b.y });
    }
    return pts;
  }
  function bs(p0, p1, p2, p3, t) {
    // uniform cubic B-spline segment (smooth, C2 around the closed loop)
    var t2 = t * t, t3 = t2 * t;
    var b0 = (1 - 3 * t + 3 * t2 - t3) / 6, b1 = (4 - 6 * t2 + 3 * t3) / 6, b2 = (1 + 3 * t + 3 * t2 - 3 * t3) / 6, b3 = t3 / 6;
    return { x: b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x, y: b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y };
  }
  function buildTrack(pts, half) {
    var dx = [], dy = [], ds = [], i, j, n = pts.length;
    for (j = 0; j < n; j++) {
      var p0 = pts[(j - 1 + n) % n], p1 = pts[j], p2 = pts[(j + 1) % n], p3 = pts[(j + 2) % n];
      for (i = 0; i < 64; i++) { var q = bs(p0, p1, p2, p3, i / 64); dx.push(q.x); dy.push(q.y); ds.push(j); }
    }
    dx.push(dx[0]); dy.push(dy[0]); ds.push(n - 1);
    // resample at a fixed spacing from the start line
    var xs = [dx[0]], ys = [dy[0]], sg = [0], acc = 0, want = SAMPLE;
    for (i = 1; i < dx.length; i++) {
      var ax = dx[i - 1], ay = dy[i - 1], bx = dx[i], by = dy[i], l = Math.hypot(bx - ax, by - ay), pos = 0;
      while (acc + (l - pos) >= want) {
        var f = (pos + (want - acc)) / l;
        pos += want - acc; acc = 0;
        xs.push(ax + (bx - ax) * f); ys.push(ay + (by - ay) * f); sg.push(ds[i]);
      }
      acc += l - pos;
    }
    if (Math.hypot(xs[xs.length - 1] - xs[0], ys[ys.length - 1] - ys[0]) < SAMPLE * 0.5) { xs.pop(); ys.pop(); sg.pop(); }
    var N = xs.length;
    var T = { n: N, x: new Float64Array(xs), y: new Float64Array(ys), seg: new Int16Array(sg), th: new Float64Array(N), k: new Float64Array(N), half: half, pts: pts };
    for (i = 0; i < N; i++) {
      var a = (i - 1 + N) % N, b = (i + 1) % N;
      T.th[i] = Math.atan2(T.y[b] - T.y[a], T.x[b] - T.x[a]);
    }
    for (i = 0; i < N; i++) {
      var i0 = (i - 3 + N) % N, i1 = (i + 3) % N;
      var len = 0; for (var m = -3; m < 3; m++) { var u0 = (i + m + N) % N, u1 = (i + m + 1 + N) % N; len += Math.hypot(T.x[u1] - T.x[u0], T.y[u1] - T.y[u0]); }
      T.k[i] = angDiff(T.th[i1], T.th[i0]) / len;
    }
    T.len = 0; for (i = 0; i < N; i++) { var nx = (i + 1) % N; T.len += Math.hypot(T.x[nx] - T.x[i], T.y[nx] - T.y[i]); }
    T.secStart = []; for (i = 0; i < N; i++) if (i === 0 || T.seg[i] !== T.seg[i - 1]) T.secStart.push(i);
    T.cps = [0, Math.round(N / 4), Math.round(N / 2), Math.round(3 * N / 4)];
    var mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    for (i = 0; i < N; i++) { mnx = Math.min(mnx, T.x[i]); mxx = Math.max(mxx, T.x[i]); mny = Math.min(mny, T.y[i]); mxy = Math.max(mxy, T.y[i]); }
    T.box = { x0: mnx, x1: mxx, y0: mny, y1: mxy };
    return T;
  }
  /* corners wider than the drift circle at the proof speed, and no crossing */
  function geomCheck(T, P) {
    var vp = P.v * PROOF_MARGIN, rNeed = Math.max(1.2 * vp * vp / P.aD, P.half + 30), i, j, n = T.n;
    var kMax = 0; for (i = 0; i < n; i++) { if (!isFinite(T.k[i])) return { ok: false, why: 'nan' }; kMax = Math.max(kMax, Math.abs(T.k[i])); }
    if (!(1 / kMax >= rNeed)) return { ok: false, why: 'tight', r: 1 / kMax, need: rNeed };
    var gap = Math.ceil(P.half * 6 / SAMPLE), clear = 2 * P.half + 40, c2 = clear * clear;
    for (i = 0; i < n; i += 4) for (j = i + gap; j < n; j += 4) {
      if (n - (j - i) < gap) continue;
      var dx = T.x[i] - T.x[j], dy = T.y[i] - T.y[j];
      if (dx * dx + dy * dy < c2) return { ok: false, why: 'cross' };
    }
    return { ok: true, r: 1 / kMax, need: rNeed };
  }
  /* drive a car with the proof driver until it has gone `samples` along the track;
     run(n) does at most n steps and returns null until the drive is over */
  function Drive(T, P, k, samples, onStep) {
    var steps = 0, maxSteps = Math.ceil(samples * SAMPLE / 40 / DT) + 600, startProg = k.prog;
    this.run = function (n) {
      for (var q = 0; q < n; q++) {
        if (k.prog - startProg >= samples || steps >= maxSteps) return { ok: k.prog - startProg >= samples, steps: steps };
        stepCar(T, P, k, botHold(T, k));
        steps++;
        if (k.ev & EV_WALL) return { ok: false, steps: steps, at: k.i };
        if (onStep) onStep(k, steps);
      }
      return null;
    };
  }
  function drive(T, P, k, samples, onStep) { return new Drive(T, P, k, samples, onStep).run(1e9); }
  /* The proof as a list of small jobs, so a lap can be proven a few
     milliseconds per frame while the current lap is being driven. */
  function proofTasks(T, P, res) {
    var Pm = { v: P.v * PROOF_MARGIN, half: P.half, aG: P.aG, aD: P.aD };
    var entry = [], tasks = [];
    // 1) the racing start at the margin speed, round the whole lap and onto the next start straight
    var d1 = null, d2 = null;
    tasks.push(function () {
      if (!d1) {
        var k = newCar(T, 0, 0, 0, Pm.v), si = 0;
        d1 = new Drive(T, Pm, k, T.n + 40, function (kk) {
          while (si < T.secStart.length && kk.prog >= T.secStart[si]) { entry[si] = { i: kk.i, h: kk.h, d: kk.d }; si++; }
        });
      }
      var r = d1.run(CHUNK);
      if (!r) return null;
      res.trials++;
      if (!r.ok) res.fails.push({ kind: 'lap', at: r.at });
      return r.ok;
    });
    // 2) at the real top speed: the time to each checkpoint
    tasks.push(function () {
      if (!d2) {
        var k2 = newCar(T, 0, 0, 0, P.v), cp = 1;
        d2 = new Drive(T, P, k2, T.n, function (kk, steps) {
          if (cp < 4 && kk.prog >= T.cps[cp]) { res.cpTime.push((steps - d2.t0) * DT); d2.t0 = steps; cp++; }
        });
        d2.t0 = 0;
      }
      var r2 = d2.run(CHUNK);
      if (!r2) return null;
      var t0 = d2.t0;
      res.trials++;
      if (!r2.ok) { res.fails.push({ kind: 'nominal', at: r2.at }); return false; }
      res.cpTime.push((r2.steps - t0) * DT);
      res.lapTime = r2.steps * DT;
      return true;
    });
    // 3) every section from off-line entries: left, right, angled out, angled in
    var lim = P.half - CAR_R;
    var offs = [[-0.45, 0], [0.45, 0], [-0.3, 0.12], [0.3, -0.12], [0, 0.1], [0, -0.1]];
    T.secStart.forEach(function (st, s) {
      offs.forEach(function (off, o) {
        tasks.push(function () {
          var e = entry[s] || { i: st, h: T.th[st], d: 0 };
          var next = s + 1 < T.secStart.length ? T.secStart[s + 1] : T.n;
          var span = next - st + Math.round(150 / SAMPLE);
          var kk = newCar(T, e.i, off[0] * lim, 0, Pm.v);
          kk.h = T.th[e.i] + off[1];
          var rr = drive(T, Pm, kk, span);
          res.trials++;
          if (!rr.ok) res.fails.push({ kind: 'section', sec: s, off: o, at: rr.at });
          return rr.ok;
        });
      });
    });
    return tasks;
  }
  /* the whole proof at once (tests): runs every check and lists every failure */
  function proveTrack(T, P) {
    var res = { ok: true, fails: [], cpTime: [], trials: 0 }, tasks = proofTasks(T, P, res);
    for (var i = 0; i < tasks.length; i++) { var r; while ((r = tasks[i]()) === null) {} if (!r && i < 2) break; }
    res.ok = res.fails.length === 0;
    return res;
  }
  /* Soften only the corners that are too tight: pull the control points of
     those spline segments part way back toward the base loop, and repeat.
     step() returns null while working, {T, g} when the shape passes, false if it gives up. */
  function Shaper(rng, P, amp) {
    var pts = ctrlPoints(rng, amp), it = 0;
    var vp = P.v * PROOF_MARGIN, rNeed = Math.max(1.2 * vp * vp / P.aD, P.half + 30);
    function pull(j, f) {
      j = (j + NCP) % NCP; if (FIXED[j]) return;
      var p = pts[j]; p.x += (p.bx - p.x) * f; p.y += (p.by - p.y) * f;
    }
    this.step = function () {
      if (it >= 16) return false;
      var T = buildTrack(pts, P.half), g = geomCheck(T, P), i;
      if (g.ok) { T.relax = it; return { T: T, g: g }; }
      it++;
      if (g.why === 'tight' || g.why === 'nan') {
        var hit = {};
        for (i = 0; i < T.n; i++) if (!(Math.abs(T.k[i]) * rNeed < 1)) hit[T.seg[i]] = 1;
        for (var sgi in hit) { var sj = +sgi; pull(sj, 0.3); pull(sj + 1, 0.3); pull(sj - 1, 0.12); pull(sj + 2, 0.12); }
      } else for (i = 0; i < NCP; i++) pull(i, 0.25);
      return null;
    };
  }
  function shapeLap(rng, P, amp) {
    var sh = new Shaper(rng, P, amp), r;
    while ((r = sh.step()) === null) {}
    return r || null;
  }
  /* One lap's track as a job: shape, then prove by driving; a failed attempt
     starts again calmer, and the base loop is the fallback. run(ms) works for
     about that long and returns the track once it is done. */
  function LapJob(seed, lap) {
    var P = lapParams(lap), rng = TA.rng(seed * 7919 + lap * 104729 + 17);
    var att = 0, amp = P.amp, shaper = new Shaper(rng, P, amp), T = null, geom = null, tasks = null, ti = 0, res = null, done = null;
    function nextAttempt() {
      att++; T = null; tasks = null;
      if (att >= 8) {
        T = buildTrack(ctrlPoints(rng, 0), P.half);
        T.geom = geomCheck(T, P); T.proof = proveTrack(T, P); T.att = att; T.amp = 0; T.P = P; T.fallback = true;
        done = T; return;
      }
      amp = P.amp * Math.pow(0.75, att); shaper = new Shaper(rng, P, amp);
    }
    function work() {
      if (!T) {
        var r = shaper.step();
        if (r === false) nextAttempt();
        else if (r) { T = r.T; geom = r.g; res = { ok: true, fails: [], cpTime: [], trials: 0 }; tasks = proofTasks(T, P, res); ti = 0; }
        return;
      }
      var r2 = tasks[ti]();
      if (r2 === null) return;
      ti++;
      if (!r2) { nextAttempt(); return; }
      if (ti >= tasks.length) { T.proof = res; T.att = att; T.amp = amp; T.P = P; T.geom = geom; done = T; }
    }
    this.run = function (ms) {
      var t0 = Date.now();
      while (!done) { work(); if (ms != null && Date.now() - t0 >= ms) break; }
      return done;
    };
  }
  function genLap(seed, lap) { return new LapJob(seed, lap).run(); }

  /* ---------- run state ---------- */
  var S;
  function newRun(g, demo) {
    var daily = g.mode === 'daily';
    var seed = Math.floor(g.rng() * 1e9);
    var T = genLap(seed, 1);
    S = {
      job: new LapJob(seed, 2),
      daily: daily, demo: !!demo, seed: seed, lap: 1, T: T, nextT: null, prevT: null, P: T.P,
      k: newCar(T, 0, 0, 0, 0), acc: 0, phase: 'count', phaseT: 0, count: 1.5,
      timer: 0, cp: 1, hits: 0, inv: 0,
      pot: 0, chain: 1, bankT: 0, banking: 0, driftPts: 0, bestDrift: 0, longest: 0, drifts: 0,
      camX: 0, camY: 0, camA: 0, zoom: 1, parts: [], skids: [], rebuild: 0, rebuildSecs: null,
      banner: '', bannerSub: '', bannerT: 0, bannerCol: COL.white, hintT: 6, squealT: 0, engT: 0, potStep: 0,
      lowTick: 99, flash: 0, sparkT: 0, cpFlash: [0, 0, 0, 0], over: false, deadT: 0, timeBonus: 0,
      lastWall: 0
    };
    S.timer = T.proof.cpTime[0] * T.P.tf + 4.5;
    var k = S.k;
    S.camX = k.x; S.camY = k.y; S.camA = T.th[0];
    g.stat('lap', daily ? '1/' + DAILY_LAPS : 1);
    g.stat('hull', MAX_HITS);
  }

  function setBanner(str, sub, col, t) { S.banner = str; S.bannerSub = sub || ''; S.bannerCol = col || COL.white; S.bannerT = t || 1.3; }
  function wpart(x, y, vx, vy, life, size, col, kind) {
    if (S.parts.length > 280) S.parts.shift();
    S.parts.push({ x: x, y: y, vx: vx, vy: vy, life: life, max: life, size: size, col: col, kind: kind || 0 });
  }
  function prox(k) {
    // 1 (outside) .. 3 (brushing the inside wall)
    var lim = S.P.half - CAR_R, gap = lim - k.d * k.ddir;
    var c = 1 - C(gap / (2 * lim), 0, 1);
    return 1 + 2 * c * c;
  }
  function drifting() { return S.k.drift; }

  function holding(g) {
    if (g.ptr.down) return true;
    var K = g.keys;
    return !!(K.Space || K.ArrowUp || K.ArrowDown || K.ArrowLeft || K.ArrowRight || K.KeyW || K.KeyA || K.KeyS || K.KeyD || K.ShiftLeft || K.ShiftRight || K.KeyZ || K.KeyX);
  }

  /* ---------- one fixed tick of the game ---------- */
  function tick(g) {
    var k = S.k, T = S.T;
    if (S.phase === 'count') {
      S.count -= DT;
      var c = Math.ceil(S.count / 0.5);
      if (c !== S.lastCount) {
        S.lastCount = c;
        if (!S.demo) { if (c > 0) g.sfx('tick'); else g.sfx('select'); }
      }
      if (S.count <= 0) { S.phase = 'run'; if (!S.demo) { setBanner('GO!', '', COL.green, 0.7); g.fx.flash(COL.cyan, 0.12); } }
      return;
    }
    if (S.phase !== 'run') {
      // crashed out or finished: coast to a stop
      k.v *= Math.exp(-2.4 * DT);
      k.x += Math.cos(k.h) * k.v * DT; k.y += Math.sin(k.h) * k.v * DT;
      return;
    }
    var hold = S.demo ? botHold(T, k) : holding(g);
    stepCar(T, S.P, k, hold);
    if (k.ev & EV_START) { if (S.banking > 0) bank(g); S.drifts++; S.pot = 0; S.potStep = 0; S.banking = 0; }
    if (k.drift) driftScore(g);
    if ((k.ev & EV_END) && !(k.ev & EV_WALL)) { if (S.pot > 0) S.banking = 0.3; k.lastLen = k.dtime; if (k.dtime > S.longest) S.longest = k.dtime; }
    if (S.banking > 0) { S.banking -= DT; if (S.banking <= 0 && !k.drift) bank(g); }
    if (k.ev & EV_WALL) wall(g);
    if (S.phase !== 'run') return;
    if (S.inv > 0) S.inv -= DT;
    // checkpoints and laps
    if (S.cp < 4 && k.prog >= T.cps[S.cp]) checkpoint(g, S.cp);
    if (k.prog >= T.n) lapDone(g);
    if (!S.demo) {
      S.timer -= DT;
      if (S.timer <= 3 && S.timer > 0) { var ct = Math.ceil(S.timer); if (ct !== S.lowTick) { S.lowTick = ct; g.sfx('tick'); } }
      if (S.timer <= 0) { S.timer = 0; endRun(g, 'time'); }
    } else if (S.timer < 5) S.timer += 30;
    // skid marks and smoke
    if (k.drift) {
      S.sparkT -= DT;
      if (S.sparkT <= 0) {
        S.sparkT = 1 / 40;
        var bh = k.h + k.ddir * 0.5, bx = -Math.cos(bh), by = -Math.sin(bh), sx = -by, sy = bx;
        for (var w = -1; w <= 1; w += 2) {
          var wx = k.x + bx * 9 + sx * 6 * w, wy = k.y + by * 9 + sy * 6 * w;
          var last = S.skids[w > 0 ? 'lr' : 'll'];
          if (last && Math.hypot(last.x - wx, last.y - wy) < 30) { if (S.skids.length > 520) S.skids.shift(); S.skids.push({ x1: last.x, y1: last.y, x2: wx, y2: wy, a: 1, c: prox(k) > 2 }); }
          S.skids[w > 0 ? 'lr' : 'll'] = { x: wx, y: wy };
        }
        wpart(k.x + bx * 10, k.y + by * 10, bx * 40 + (Math.random() - 0.5) * 60, by * 40 + (Math.random() - 0.5) * 60, 0.7, 5 + Math.random() * 4, 'rgba(160,150,220,0.5)', 1);
        if (prox(k) > 2.2 && Math.random() < 0.5) wpart(k.x + sx * 8 * k.ddir, k.y + sy * 8 * k.ddir, sx * k.ddir * 80, sy * k.ddir * 80, 0.35, 2, COL.gold, 2);
      }
      if (!S.demo) {
        S.squealT -= DT;
        if (S.squealT <= 0) { S.squealT = 0.11; TA.tone({ noise: true, f: 2600 + prox(k) * 600, d: 0.12, v: 0.035, hp: true, q: 3 }); }
      }
    } else { S.skids.ll = null; S.skids.lr = null; }
    if (!S.demo) {
      // a soft engine note that climbs with speed
      S.engT -= DT;
      if (S.engT <= 0) { S.engT = 0.1; TA.tone({ f: 55 + k.v * 0.16, f2: 60 + k.v * 0.17, d: 0.11, type: 'sawtooth', v: 0.018 }); }
    }
  }
  function driftScore(g) {
    var k = S.k, p = prox(k), ramp = 1 + Math.min(2, k.dtime * 0.9);
    var pts = 60 * p * ramp * DT * (S.P.v / V0);
    S.pot += pts;
    var step = Math.floor(S.pot / 100);
    if (step > S.potStep && !S.demo) { S.potStep = step; g.sfx('combo', Math.min(12, step)); }
  }
  function bank(g) {
    var pts = Math.round(S.pot * S.chain);
    S.pot = 0;
    if (pts <= 0) return;
    if (!S.demo) {
      g.addScore(pts); S.driftPts += pts;
      if (pts > S.bestDrift) S.bestDrift = pts;
      var sc = screenOf(S.k.x, S.k.y);
      g.fx.text(sc.x, sc.y - 40, '+' + pts + (S.chain > 1 ? '  x' + S.chain : ''), S.chain > 2 ? COL.gold : COL.cyan, 16 + Math.min(10, S.chain * 2));
      g.sfx('coin', Math.min(10, S.chain * 2));
    }
    if (pts >= 30 && S.chain < 5) {
      S.chain++;
      if (!S.demo) { setBanner('CHAIN x' + S.chain, '', COL.gold, 0.8); g.fx.ring(W / 2, H * 0.7, COL.gold, 70, 0.35); }
    }
  }
  function wall(g) {
    var k = S.k, hard = k.imp > HARD && S.inv <= 0;
    var lost = S.pot > 0 || S.chain > 1;
    var sx = k.x - Math.sin(S.T.th[k.i]) * k.side * (CAR_R + 2), sy = k.y + Math.cos(S.T.th[k.i]) * k.side * (CAR_R + 2);
    var nAng = Math.atan2(sy - k.y, sx - k.x) + Math.PI;
    for (var i = 0; i < (hard ? 16 : 3); i++) {
      var a = nAng + (Math.random() - 0.5) * 1.8, s = 80 + Math.random() * (hard ? 300 : 140);
      wpart(sx, sy, Math.cos(a) * s + Math.cos(k.h) * k.v * 0.4, Math.sin(a) * s + Math.sin(k.h) * k.v * 0.4, 0.4, 2, i % 3 ? COL.gold : COL.white, 2);
    }
    S.pot = 0; S.banking = 0; S.chain = 1;
    if (S.demo) return;
    var now = g.t;
    if (lost) { setBanner('COMBO LOST', '', COL.red, 0.8); g.sfx('miss'); }
    if (hard) {
      S.hits++; S.inv = 0.6;
      g.stat('hull', Math.max(0, MAX_HITS - S.hits));
      g.fx.shake(11, 0.35); g.fx.flash(COL.red, 0.3); g.sfx('hurt'); g.buzz(40);
      var sc = screenOf(k.x, k.y);
      g.fx.text(sc.x, sc.y - 34, 'HARD HIT', COL.red, 18);
      if (S.hits >= MAX_HITS) {
        for (var j = 0; j < 40; j++) { var a2 = Math.random() * TAU, s2 = 60 + Math.random() * 320; wpart(k.x, k.y, Math.cos(a2) * s2, Math.sin(a2) * s2, 0.9, 3, j % 2 ? COL.pink : COL.gold, 2); }
        g.sfx('boom'); g.fx.shake(18, 0.6);
        endRun(g, 'wreck');
      }
    } else if (now - S.lastWall > 0.25) {
      g.sfx('hit'); g.fx.shake(3, 0.1);
    }
    S.lastWall = now;
  }
  function checkpoint(g, q) {
    var T = S.T, add = T.proof.cpTime[q] * T.P.tf;
    S.cp = q + 1; S.cpFlash[q] = 1;
    if (S.demo) { S.timer += add; return; }
    S.timer = Math.min(TIME_CAP, S.timer + add);
    if (!S.daily) g.addScore(10);
    g.sfx('power'); g.fx.flash(COL.gold, 0.08);
    var sc = screenOf(S.k.x, S.k.y);
    g.fx.text(sc.x, sc.y - 60, '+' + add.toFixed(1) + 's', COL.gold, 18);
  }
  function lapDone(g) {
    var k = S.k;
    if (S.cp < 4) { k.prog -= S.T.n; return; } // cannot happen going forward; keep progress sane
    k.prog -= S.T.n;
    if (S.daily && S.lap >= DAILY_LAPS && !S.demo) { finish(g); return; }
    var nt = S.nextT || S.job.run();   // normally proven already, a few ms per frame
    S.prevT = S.T; S.T = nt; S.nextT = null; S.lap++; S.P = nt.P; S.cp = 1;
    S.job = new LapJob(S.seed, S.lap + 1);
    k.i = nearest(nt, k.x, k.y, k.i);
    S.cpFlash = [1, 0, 0, 0];
    S.rebuild = 1.2;
    S.timer = Math.min(TIME_CAP, S.timer + nt.proof.cpTime[0] * nt.P.tf);
    if (S.demo) return;
    if (!S.daily) g.addScore(50);
    g.stat('lap', S.daily ? S.lap + '/' + DAILY_LAPS : S.lap);
    setBanner(S.daily && S.lap === DAILY_LAPS ? 'FINAL LAP' : 'LAP ' + S.lap, 'track remixed · top speed ' + kmh(nt.P.v) + ' km/h', S.daily && S.lap === DAILY_LAPS ? COL.gold : COL.cyan, 1.6);
    g.sfx('win'); g.fx.flash(COL.violet, 0.15);
  }
  function finish(g) {
    S.phase = 'done';
    if (S.k.drift) bank(g); else if (S.pot > 0) bank(g);
    S.timeBonus = Math.round(S.timer * TIME_BONUS);
    g.addScore(S.timeBonus);
    setBanner('FINISH!', 'time bonus +' + S.timeBonus, COL.gold, 3);
    g.sfx('win'); g.fx.flash(COL.gold, 0.25);
    S.over = true;
    g.over({
      title: 'Finished!',
      message: 'All ' + DAILY_LAPS + ' laps with ' + S.timer.toFixed(1) + ' s to spare.',
      stats: [['Drift points', S.driftPts], ['Time bonus', S.timeBonus], ['Best drift', S.bestDrift], ['Hard hits', S.hits]],
      delay: 1200
    });
  }
  function endRun(g, why) {
    if (S.over) return;
    S.over = true; S.phase = 'out'; S.pot = 0;
    var laps = S.lap - 1;
    if (why === 'time') { setBanner('OUT OF TIME', '', COL.red, 2); g.sfx('lose'); }
    else setBanner('WRECKED', '', COL.red, 2);
    g.timeScale = 0.5;
    var stats = [['Laps', S.daily ? laps + '/' + DAILY_LAPS : laps], ['Best drift', S.bestDrift], ['Longest', S.longest.toFixed(1) + ' s'], ['Drifts', S.drifts]];
    g.over({
      title: why === 'time' ? 'Out of time' : 'Wrecked',
      message: why === 'time' ? 'Reach checkpoints faster: drifting keeps your speed up through corners.' : 'Three hard hits. Let go earlier when the nose points at the inside wall.',
      stats: stats, delay: 1100
    });
  }
  function kmh(v) { return Math.round(v * 0.45); }

  /* ---------- camera ---------- */
  var CAR_SY = H * 0.7;
  function screenOf(x, y) {
    var dx = x - S.camX, dy = y - S.camY, r = -Math.PI / 2 - S.camA, c = Math.cos(r), s = Math.sin(r);
    return { x: W / 2 + (dx * c - dy * s) * S.zoom, y: CAR_SY + (dx * s + dy * c) * S.zoom };
  }
  function camera(dt) {
    var k = S.k, T = S.T;
    var ja = (k.i + 8) % T.n;
    var ta = T.th[ja];
    S.camA += angDiff(ta, S.camA) * (1 - Math.exp(-3.5 * dt));
    S.camX += (k.x - S.camX) * (1 - Math.exp(-14 * dt));
    S.camY += (k.y - S.camY) * (1 - Math.exp(-14 * dt));
    var zt = 1 - 0.28 * C((k.v - 300) / 380, 0, 1);
    S.zoom += (zt - S.zoom) * (1 - Math.exp(-2 * dt));
  }
  function visuals(dt) {
    var i;
    for (i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.life -= dt;
      if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      var kk = Math.exp(-2.5 * dt); p.vx *= kk; p.vy *= kk; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = 0; i < S.skids.length; i++) S.skids[i].a -= dt * 0.12;
    while (S.skids.length && S.skids[0].a <= 0) S.skids.shift();
    for (i = 0; i < 4; i++) if (S.cpFlash[i] > 0) S.cpFlash[i] -= dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.rebuild > 0) S.rebuild -= dt;
    if (S.phase === 'out' && S.hits >= MAX_HITS && Math.random() < dt * 14) wpart(S.k.x, S.k.y, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 1.2, 6 + Math.random() * 5, 'rgba(120,110,150,0.55)', 1);
    if (S.hintT > 0 && S.phase === 'run' && !S.demo) S.hintT -= dt;
    camera(dt);
  }
  function update(g, dt) {
    if (!S.nextT && S.job && !(S.daily && S.lap >= DAILY_LAPS)) S.nextT = S.job.run(4);
    S.acc += dt;
    var n = 0;
    while (S.acc >= DT && n < 8) { S.acc -= DT; tick(g); n++; }
    if (S.acc > DT) S.acc = 0;
    visuals(dt);
  }

  /* ---------- drawing ---------- */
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
  function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

  function edgeX(T, i, side, extra) { return T.x[i] - Math.sin(T.th[i]) * side * (T.half + (extra || 0)); }
  function edgeY(T, i, side, extra) { return T.y[i] + Math.cos(T.th[i]) * side * (T.half + (extra || 0)); }

  function visRuns(T, R) {
    // runs of consecutive samples near the camera
    var runs = [], cur = null, R2 = (R + T.half + 20) * (R + T.half + 20);
    for (var i = 0; i <= T.n; i++) {
      var j = i % T.n, dx = T.x[j] - S.camX, dy = T.y[j] - S.camY, vis = i < T.n && dx * dx + dy * dy < R2;
      if (vis) { if (!cur) { cur = [Math.max(0, i - 1), i]; runs.push(cur); } cur[1] = i + 1; }
      else cur = null;
    }
    if (runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] >= T.n) { var last = runs.pop(); runs[0] = [last[0], T.n + runs[0][1]]; }
    return runs;
  }
  function pathAlong(ctx, T, run, side, extra) {
    ctx.beginPath();
    for (var i = run[0]; i <= run[1]; i++) {
      var j = i % T.n, x = side ? edgeX(T, j, side, extra) : T.x[j], y = side ? edgeY(T, j, side, extra) : T.y[j];
      if (i === run[0]) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  }

  function drawTrack(ctx, T, R, t, alpha) {
    var runs = visRuns(T, R), r, i, j;
    ctx.globalAlpha = alpha;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // asphalt
    for (r = 0; r < runs.length; r++) {
      pathAlong(ctx, T, runs[r], 0);
      ctx.strokeStyle = '#0c0f1c'; ctx.lineWidth = 2 * T.half + 14; ctx.stroke();
      ctx.strokeStyle = '#161b30'; ctx.lineWidth = 2 * T.half; ctx.stroke();
    }
    // centre dashes
    ctx.strokeStyle = 'rgba(234,246,255,0.08)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (r = 0; r < runs.length; r++) for (i = runs[r][0]; i < runs[r][1]; i++) {
      j = i % T.n; if (j % 6 > 2) continue;
      var j2 = (j + 1) % T.n; ctx.moveTo(T.x[j], T.y[j]); ctx.lineTo(T.x[j2], T.y[j2]);
    }
    ctx.stroke();
    // kerbs on the inside of tight corners
    var kerbK = 1 / 300;
    for (r = 0; r < runs.length; r++) for (i = runs[r][0]; i < runs[r][1]; i++) {
      j = i % T.n; var kv = T.k[j];
      if (Math.abs(kv) < kerbK) continue;
      var side = kv > 0 ? 1 : -1, j3 = (j + 1) % T.n;
      ctx.strokeStyle = (Math.floor(j / 2) % 2) ? 'rgba(244,114,182,0.85)' : 'rgba(234,246,255,0.75)';
      ctx.lineWidth = 6; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(edgeX(T, j, side, -4), edgeY(T, j, side, -4)); ctx.lineTo(edgeX(T, j3, side, -4), edgeY(T, j3, side, -4)); ctx.stroke();
    }
    ctx.lineCap = 'round';
    // neon walls: violet on the left, cyan on the right
    for (r = 0; r < runs.length; r++) {
      for (var sd = -1; sd <= 1; sd += 2) {
        var col = sd < 0 ? COL.violet : COL.cyan;
        pathAlong(ctx, T, runs[r], sd, 2);
        ctx.strokeStyle = col; ctx.globalAlpha = alpha * 0.22; ctx.lineWidth = 10; ctx.stroke();
        ctx.globalAlpha = alpha; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }
    // barrier lights outside both walls
    for (r = 0; r < runs.length; r++) for (i = runs[r][0]; i < runs[r][1]; i++) {
      j = i % T.n; if (j % 9) continue;
      var pulse = 0.35 + 0.35 * Math.sin(t * 4 - j * 0.15);
      for (var sl = -1; sl <= 1; sl += 2) {
        ctx.fillStyle = sl < 0 ? 'rgba(139,92,246,' + pulse + ')' : 'rgba(53,217,242,' + pulse + ')';
        ctx.fillRect(edgeX(T, j, sl, 12) - 2, edgeY(T, j, sl, 12) - 2, 4, 4);
      }
    }
    // start / finish line
    if (inView(T, 0, R)) {
      var th = T.th[0], nx = -Math.sin(th), ny = Math.cos(th), tx = Math.cos(th), ty = Math.sin(th), sq = T.half / 4;
      for (var a = 0; a < 8; a++) for (var b = 0; b < 2; b++) {
        ctx.fillStyle = (a + b) % 2 ? 'rgba(234,246,255,0.85)' : 'rgba(17,21,34,0.9)';
        var ox = T.x[0] + nx * (-T.half + a * sq) + tx * (b - 1) * sq, oy = T.y[0] + ny * (-T.half + a * sq) + ty * (b - 1) * sq;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + nx * sq, oy + ny * sq); ctx.lineTo(ox + nx * sq + tx * sq, oy + ny * sq + ty * sq); ctx.lineTo(ox + tx * sq, oy + ty * sq); ctx.fill();
      }
    }
    // checkpoints
    for (var q = 1; q < 4; q++) {
      var ci = T.cps[q];
      if (!inView(T, ci, R)) continue;
      var passed = T === S.T && S.cp > q, fl = C(S.cpFlash[q] || 0, 0, 1);
      var x1 = edgeX(T, ci, -1, 4), y1 = edgeY(T, ci, -1, 4), x2 = edgeX(T, ci, 1, 4), y2 = edgeY(T, ci, 1, 4);
      ctx.globalAlpha = alpha * (passed ? 0.25 + fl * 0.75 : 0.55 + 0.35 * Math.sin(t * 6));
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = alpha;
      glow(ctx, x1, y1, 14, COL.gold, passed ? 0.4 : 0.9); glow(ctx, x2, y2, 14, COL.gold, passed ? 0.4 : 0.9);
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(x1, y1, 4, 0, TAU); ctx.arc(x2, y2, 4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function inView(T, i, R) { var dx = T.x[i] - S.camX, dy = T.y[i] - S.camY; return dx * dx + dy * dy < (R + 80) * (R + 80); }

  function drawCar(ctx, g) {
    var k = S.k;
    var slipT = k.drift ? k.ddir * 0.5 : 0;
    S.slip = (S.slip || 0) + (slipT - (S.slip || 0)) * 0.25;
    var a = k.h + S.slip;
    var blink = S.phase === 'run' && S.inv > 0 && Math.floor(g.t * 20) % 2;
    var wrecked = S.phase === 'out' && S.hits >= MAX_HITS;
    if (!wrecked) glow(ctx, k.x, k.y, 40, k.drift ? COL.gold : COL.pink, 0.55);
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(a); ctx.scale(1.25, 1.25);
    // headlights
    if (wrecked) ctx.globalAlpha = 0;
    var hg = ctx.createLinearGradient(10, 0, 90, 0);
    hg.addColorStop(0, 'rgba(53,217,242,0.28)'); hg.addColorStop(1, 'rgba(53,217,242,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(90, -26); ctx.lineTo(90, 26); ctx.lineTo(10, 5); ctx.fill();
    ctx.globalAlpha = 1;
    if (!blink) {
      // wheels
      ctx.fillStyle = '#05060c';
      TA.rrect(ctx, -10, -9, 7, 4, 1.5); ctx.fill(); TA.rrect(ctx, -10, 5, 7, 4, 1.5); ctx.fill();
      TA.rrect(ctx, 5, -9, 6, 4, 1.5); ctx.fill(); TA.rrect(ctx, 5, 5, 6, 4, 1.5); ctx.fill();
      // body
      ctx.fillStyle = wrecked ? '#4a3a52' : COL.pink;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(9, -6.5); ctx.lineTo(-11, -7); ctx.lineTo(-13, 0); ctx.lineTo(-11, 7); ctx.lineTo(9, 6.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffd1ea'; ctx.lineWidth = 1.4; ctx.stroke();
      // cockpit + stripe
      ctx.fillStyle = '#1a1030'; TA.rrect(ctx, -5, -4.2, 9, 8.4, 3); ctx.fill();
      ctx.fillStyle = 'rgba(53,217,242,0.7)'; TA.rrect(ctx, 1, -3.4, 3, 6.8, 1.4); ctx.fill();
      ctx.fillStyle = COL.white; ctx.fillRect(-12, -1, 7, 2);
      // tail lights
      ctx.fillStyle = k.drift ? COL.gold : '#ff4f7b';
      ctx.fillRect(-13, -6, 2, 3); ctx.fillRect(-13, 3, 2, 3);
    }
    ctx.restore();
    // drift direction chevrons: which way a drift would turn right now
    if (S.phase === 'run' || S.phase === 'count') {
      var dir = k.drift ? k.ddir : needSign(S.T, k), on = k.drift ? 1 : 0.4;
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.h);
      ctx.strokeStyle = k.drift ? COL.gold : COL.white; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (var c = 0; c < 3; c++) {
        var ang = (0.35 + c * 0.32) * dir, rr = 34;
        var px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
        ctx.globalAlpha = on * (0.45 + 0.55 * ((Math.floor(g.t * 8) - c) % 3 === 0 ? 1 : 0.4));
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang + dir * Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(1, 0); ctx.lineTo(-4, 4); ctx.stroke();
        ctx.restore();
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }

  var NODRAW = /[?&]debug\b/.test(location.search) && /[?&]nodraw\b/.test(location.search); // fast bot runs
  function draw(g, ctx) {
    if (!S || NODRAW) return;
    ctx.fillStyle = COL.bg0; ctx.fillRect(0, 0, W, H);
    var z = S.zoom, R = Math.hypot(W / 2, CAR_SY) / z + 10;
    ctx.save();
    ctx.translate(W / 2, CAR_SY); ctx.scale(z, z); ctx.rotate(-Math.PI / 2 - S.camA); ctx.translate(-S.camX, -S.camY);
    // world grid with glints
    var gs = 90, x0 = Math.floor((S.camX - R) / gs), x1 = Math.ceil((S.camX + R) / gs), y0 = Math.floor((S.camY - R) / gs), y1 = Math.ceil((S.camY + R) / gs), i;
    ctx.strokeStyle = 'rgba(77,141,255,0.07)'; ctx.lineWidth = 1 / z;
    ctx.beginPath();
    for (i = x0; i <= x1; i++) { ctx.moveTo(i * gs, y0 * gs); ctx.lineTo(i * gs, y1 * gs); }
    for (i = y0; i <= y1; i++) { ctx.moveTo(x0 * gs, i * gs); ctx.lineTo(x1 * gs, i * gs); }
    ctx.stroke();
    for (var gx = x0; gx <= x1; gx++) for (var gy = y0; gy <= y1; gy++) {
      var hv = hash(gx * 7349 + gy * 131 + 9);
      if (hv < 0.82) continue;
      ctx.fillStyle = hv > 0.95 ? 'rgba(139,92,246,0.5)' : 'rgba(53,217,242,0.35)';
      ctx.fillRect(gx * gs - 1.5, gy * gs - 1.5, 3, 3);
    }
    // track (a rebuilt lap fades in over the old one)
    if (S.rebuild > 0 && S.prevT) drawTrack(ctx, S.prevT, R, g.t, C(S.rebuild - 0.4, 0, 0.8) * 0.5);
    drawTrack(ctx, S.T, R, g.t, S.rebuild > 0 ? C(1.2 - S.rebuild + 0.3, 0.3, 1) : 1);
    if (S.rebuild > 0) {
      // a bright scan runs along the remixed sections
      var T = S.T, scan = Math.floor((1 - S.rebuild / 1.2) * T.n);
      ctx.strokeStyle = COL.white; ctx.lineWidth = 4; ctx.globalAlpha = C(S.rebuild, 0, 1);
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.beginPath();
        for (i = Math.max(0, scan - 30); i < Math.min(T.n, scan + 1); i++) { var px = edgeX(T, i, sd, 2), py = edgeY(T, i, sd, 2); if (i === Math.max(0, scan - 30)) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // skid marks
    ctx.lineCap = 'round'; ctx.lineWidth = 3;
    for (i = 0; i < S.skids.length; i++) {
      var s = S.skids[i];
      ctx.strokeStyle = s.c ? 'rgba(255,209,102,' + (0.35 * s.a) + ')' : 'rgba(139,92,246,' + (0.3 * s.a) + ')';
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    }
    // world particles
    for (i = 0; i < S.parts.length; i++) {
      var p = S.parts[i], f = p.life / p.max;
      if (p.kind === 1) { ctx.globalAlpha = f * 0.5; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (2 - f), 0, TAU); ctx.fill(); }
      else { ctx.globalAlpha = f; ctx.strokeStyle = p.col; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    drawCar(ctx, g);
    ctx.restore();
    // speed streaks at the screen edges when fast
    var sp = C((S.k.v - 380) / 160, 0, 1);
    if (sp > 0 && S.phase === 'run') {
      ctx.strokeStyle = 'rgba(53,217,242,' + (0.18 * sp) + ')'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (i = 0; i < 10; i++) {
        var hx = hash(i * 31 + 7), yy = ((hash(i * 17 + 3) * H + g.t * (600 + 300 * hx)) % (H + 80)) - 40;
        var xx = hx < 0.5 ? 6 + hx * 50 : W - 6 - (hx - 0.5) * 50;
        ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 30 + 40 * sp);
      }
      ctx.stroke();
    }
  }

  function drawMini(ctx, x, y, w, h) {
    var T = S.T, b = T.box, sc = Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0)) * 0.86;
    var cx = x + w / 2, cy = y + h / 2, mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2 - S.camA); ctx.translate(-mx * sc, -my * sc);
    ctx.strokeStyle = 'rgba(234,246,255,0.55)'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var i = 0; i <= T.n; i += 4) { var j = i % T.n; if (!i) ctx.moveTo(T.x[j] * sc, T.y[j] * sc); else ctx.lineTo(T.x[j] * sc, T.y[j] * sc); }
    ctx.closePath(); ctx.stroke();
    for (var q = 0; q < 4; q++) {
      var ci = T.cps[q];
      ctx.fillStyle = q === 0 ? COL.white : (S.cp > q ? 'rgba(255,209,102,0.35)' : COL.gold);
      ctx.beginPath(); ctx.arc(T.x[ci] * sc, T.y[ci] * sc, q === 0 ? 3 : 2.6, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(S.k.x * sc, S.k.y * sc, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S || NODRAW) return;
    var k = S.k;
    if (S.demo) { drawMini(ctx, W - 96, H - 120, 86, 110); return; }
    // top bar
    ctx.fillStyle = 'rgba(8,10,18,0.62)'; TA.rrect(ctx, 8, 8, W - 16, 46, 14); ctx.fill();
    TA.text(ctx, 'LAP', 22, 22, 10, COL.dim, 'left', '800');
    TA.text(ctx, S.daily ? S.lap + '/' + DAILY_LAPS : String(S.lap), 22, 40, 18, COL.white, 'left', '800');
    var low = S.timer < 4 && S.phase === 'run';
    var tcol = low ? (Math.floor(g.t * 6) % 2 ? COL.red : COL.white) : COL.gold;
    TA.text(ctx, 'TIME', W / 2, 20, 10, COL.dim, 'center', '800');
    TA.text(ctx, S.timer.toFixed(1), W / 2, 40, 22, tcol, 'center', '800');
    TA.text(ctx, 'HULL', W - 22, 22, 10, COL.dim, 'right', '800');
    for (var i = 0; i < MAX_HITS; i++) {
      var on = i < MAX_HITS - S.hits;
      ctx.fillStyle = on ? COL.cyan : 'rgba(255,255,255,0.12)';
      if (on && MAX_HITS - S.hits === 1) ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(g.t * 5));
      TA.rrect(ctx, W - 72 + i * 17, 33, 13, 12, 3); ctx.fill(); ctx.globalAlpha = 1;
    }
    TA.text(ctx, kmh(k.v) + ' km/h', 76, 40, 12, k.v > 430 ? COL.pink : COL.cyan, 'left', '800');
    if (S.chain > 1) {
      ctx.fillStyle = 'rgba(8,10,18,0.62)'; TA.rrect(ctx, 8, 60, 86, 24, 10); ctx.fill();
      TA.text(ctx, 'CHAIN x' + S.chain, 51, 72, 12, COL.gold, 'center', '800');
    }
    // the drift pot
    if (k.drift && S.pot > 1) {
      var p = prox(k), close = p > 2.2;
      var sc = screenOf(k.x, k.y);
      var ty = C(sc.y + 46, 80, H - 30);
      ctx.fillStyle = 'rgba(8,10,18,0.55)'; TA.rrect(ctx, W / 2 - 74, ty - 15, 148, 30, 12); ctx.fill();
      TA.text(ctx, 'DRIFT ' + Math.round(S.pot) + (S.chain > 1 ? ' x' + S.chain : ''), W / 2, ty, 16, close ? COL.gold : COL.white, 'center', '800');
      if (close) TA.text(ctx, 'CLOSE!', W / 2, ty + 24, 12, COL.gold, 'center', '800');
    } else if (S.banking > 0 && S.pot > 0) {
      TA.text(ctx, 'banking...', W / 2, H * 0.7 + 50, 12, COL.dim, 'center', '800');
    }
    // countdown
    if (S.phase === 'count') {
      var c = Math.ceil(S.count / 0.5);
      var f = (S.count / 0.5) % 1;
      ctx.save(); ctx.globalAlpha = 0.4 + 0.6 * f;
      if (c > 0) {
        ctx.font = '800 ' + Math.round(64 + 24 * f) + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(String(c), W / 2, H * 0.4);
        ctx.fillStyle = c === 1 ? COL.gold : COL.white; ctx.fillText(String(c), W / 2, H * 0.4);
      }
      ctx.restore();
    }
    // banner
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '800 28px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(S.banner, W / 2, H * 0.34);
      ctx.fillStyle = S.bannerCol; ctx.fillText(S.banner, W / 2, H * 0.34);
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, H * 0.34 + 28, 13, '#d6def7', 'center', '700');
      ctx.restore();
    }
    // first seconds: how to drive
    if (S.hintT > 0 && S.lap === 1) {
      ctx.globalAlpha = C(S.hintT, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, 24, H - 76, W - 150, 56, 12); ctx.fill();
      TA.text(ctx, 'HOLD to drift into a corner', 36, H - 58, 13, COL.white, 'left', '800');
      TA.text(ctx, 'let go to straighten · hug', 36, H - 40, 12, COL.dim, 'left', '700');
      TA.text(ctx, 'the inside wall for points', 36, H - 26, 12, COL.dim, 'left', '700');
      ctx.globalAlpha = 1;
    }
    drawMini(ctx, W - 96, H - 120, 86, 110);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__driftLoop = {
      S: function () { return S; },
      lapParams: lapParams, genLap: genLap, buildTrack: buildTrack, ctrlPoints: ctrlPoints, geomCheck: geomCheck,
      proveTrack: proveTrack, shapeLap: shapeLap, LapJob: LapJob, stepCar: stepCar, botHold: botHold, newCar: newCar, needSign: needSign, nearest: nearest,
      K: { DT: DT, A_GRIP: A_GRIP, A_DRIFT: A_DRIFT, CAR_R: CAR_R, HARD: HARD, SAMPLE: SAMPLE, V_CAP: V_CAP, DAILY_LAPS: DAILY_LAPS, PROOF_MARGIN: PROOF_MARGIN, EV_WALL: EV_WALL, W: W, H: H, CAR_SY: CAR_SY }
    };
  }

  TA.run({
    slug: 'drift-loop', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Every lap is faster and remixed. Survive as many laps as you can.' },
      { id: 'daily', label: "Today's run", hint: 'The same 5 laps for everyone today. Score = drift points + time left x ' + TIME_BONUS + '.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g, false); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        // attract mode: the car laps the track on the proof driver behind the start card
        if (!S.demo) { newRun(g, true); S.count = 0.01; }
        if (!S.nextT && S.job) S.nextT = S.job.run(3);
        S.acc += dt;
        var n = 0;
        while (S.acc >= DT && n < 8) { S.acc -= DT; tick(g); n++; }
        g.t += dt;
      } else {
        S.acc += dt;
        while (S.acc >= DT) { S.acc -= DT; tick(g); }
      }
      visuals(dt);
    },
    onMode: function (g) { newRun(g, true); S.count = 0.01; },
    key: function () {},
    onPause: function () {}
  });
})();
