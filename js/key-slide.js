/* Key Slide — a sliding-block unlock puzzle in a neon vault. Glowing bars
   slide only along their own length. Clear a path so the gold key bar can
   slide out of the exit on the right. Every lock is generated from a seed:
   a hill-climbing search mutates random layouts, and a breadth-first search
   over every reachable layout proves the lock can be opened and sets par,
   the fewest moves it can be done in (sliding one bar any distance is one
   move). Later locks add fixed bolts and a 7x7 vault.
   Endless: each move costs charge, every opened lock pays charge back.
   Today's run: 5 seeded locks, no charge. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#FF5A6E', ink: '#dfe5ff', dim: '#8a93bd', steel: '#9aa3c7' };
  var BOARD = { x: 22, y: 132, s: 336 };
  var BTNS = [
    { id: 'undo', x: 16, y: 538, w: 116, h: 54, label: 'Undo', key: 'U' },
    { id: 'hint', x: 142, y: 538, w: 116, h: 54, label: 'Hint', key: 'H' },
    { id: 'reset', x: 268, y: 538, w: 116, h: 54, label: 'Reset', key: 'R' }
  ];
  var HINT_COST = 30, CHARGE_START = 24, CHARGE_MAX = 40, DAILY_SET = [3, 5, 8, 10, 12];

  /* ---------- glow sprites ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.4, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, rx, ry, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - rx, y - ry, rx * 2, ry * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- level parameters ---------- */
  /* N board size, bars to place, fixed bolts, T target par */
  var TABLE = [null,
    { N: 6, bars: 5, bolts: 0, T: 3 },
    { N: 6, bars: 7, bolts: 0, T: 5 },
    { N: 6, bars: 8, bolts: 0, T: 7 },
    { N: 6, bars: 9, bolts: 0, T: 9 },
    { N: 6, bars: 9, bolts: 1, T: 10 },
    { N: 6, bars: 10, bolts: 1, T: 12 },
    { N: 6, bars: 10, bolts: 1, T: 13 },
    { N: 7, bars: 14, bolts: 1, T: 11 },
    { N: 6, bars: 11, bolts: 2, T: 15 },
    { N: 7, bars: 15, bolts: 2, T: 14 },
    { N: 6, bars: 11, bolts: 1, T: 16 },
    { N: 7, bars: 16, bolts: 2, T: 16 }
  ];
  function params(n) {
    var P, t;
    if (n < TABLE.length) { t = TABLE[n]; P = { N: t.N, bars: t.bars, bolts: t.bolts, T: t.T }; }
    else {
      var m = n - 12;
      if (m % 2 === 1) P = { N: 7, bars: 16, bolts: 2 + (m % 4 === 3 ? 1 : 0), T: Math.min(24, 16 + Math.ceil(m / 2)) };
      else P = { N: 6, bars: 11, bolts: 1 + (m % 3 === 2 ? 1 : 0), T: Math.min(24, 17 + Math.floor(m / 2)) };
    }
    P.n = n; P.p3 = 0.3; P.cap = 6000; P.maxIt = 650;
    return P;
  }

  /* ---------- solver core ---------- */
  /* A layout: { N, er (exit row), bolts: [cell], pcs: [{o, len, fix, pos}] }.
     Piece 0 is the key: horizontal, length 2, on the exit row. o = 1 vertical. */
  function cellOf(N, o, fix, p) { return o ? p * N + fix : fix * N + p; }
  function occOf(cfg) {
    var N = cfg.N, g = new Int8Array(N * N).fill(-1), i, j;
    for (i = 0; i < cfg.bolts.length; i++) g[cfg.bolts[i]] = -2;
    for (i = 0; i < cfg.pcs.length; i++) { var p = cfg.pcs[i]; for (j = 0; j < p.len; j++) g[cellOf(N, p.o, p.fix, p.pos + j)] = i; }
    return g;
  }
  /* Layouts are encoded as one number: piece i's position times B^i, with
     B = N - 1 (a piece's position is at most N - 2). Up to 18 pieces fit
     well inside 2^53. Edges go in one shared flat array (CSR). */
  var EDGE = new Int32Array(1 << 16), OFFS = new Int32Array(1 << 12);
  function powers(B, K) { var pw = [], v = 1; for (var i = 0; i < K; i++) { pw.push(v); v *= B; } return pw; }
  /* Explore every layout reachable from cfg (up to cap). Returns the
     greatest distance from any solved layout, and with keep the full map. */
  function analyse(cfg, cap, keep) {
    var N = cfg.N, B = N - 1, pcs = cfg.pcs, K = pcs.length, i, j, s;
    var Ln = [], O = [], F = [], arr = [], pw = powers(B, K), start = 0;
    for (i = 0; i < K; i++) { Ln.push(pcs[i].len); O.push(pcs[i].o); F.push(pcs[i].fix); start += pcs[i].pos * pw[i]; }
    var base = new Int8Array(N * N).fill(-1);
    for (i = 0; i < cfg.bolts.length; i++) base[cfg.bolts[i]] = -2;
    var idx = new Map(), states = [start], g = new Int8Array(N * N), eN = 0;
    idx.set(start, 0);
    if (OFFS.length < cap + 2) OFFS = new Int32Array(cap + 2);
    OFFS[0] = 0;
    for (var h = 0; h < states.length; h++) {
      var s0 = states[h];
      s = s0;
      for (i = 0; i < K; i++) { var v = s % B; arr[i] = v; s = (s - v) / B; }
      g.set(base);
      for (i = 0; i < K; i++) for (j = 0; j < Ln[i]; j++) g[cellOf(N, O[i], F[i], arr[i] + j)] = i;
      if (eN + K * N > EDGE.length) { var e2 = new Int32Array(EDGE.length * 2); e2.set(EDGE); EDGE = e2; }
      for (i = 0; i < K; i++) {
        var p0 = arr[i];
        for (var d = -1; d <= 1; d += 2) {
          for (var p = p0 + d; p >= 0 && p + Ln[i] <= N; p += d) {
            if (g[cellOf(N, O[i], F[i], d < 0 ? p : p + Ln[i] - 1)] !== -1) break;
            var k = s0 + (p - p0) * pw[i], id = idx.get(k);
            if (id === undefined) { id = states.length; idx.set(k, id); states.push(k); if (states.length > cap) return null; }
            EDGE[eN++] = id;
          }
        }
      }
      OFFS[h + 1] = eN;
    }
    var n = states.length, dist = new Int16Array(n).fill(-1), q = new Int32Array(n), qt = 0, qh = 0;
    for (i = 0; i < n; i++) if (states[i] % B === N - 2) { dist[i] = 0; q[qt++] = i; }
    if (!qt) return { max: -1, n: n };
    while (qh < qt) { var u = q[qh++]; for (j = OFFS[u]; j < OFFS[u + 1]; j++) { var w = EDGE[j]; if (dist[w] < 0) { dist[w] = dist[u] + 1; q[qt++] = w; } } }
    var mx = 0;
    for (i = 0; i < n; i++) if (dist[i] > mx) mx = dist[i];
    return keep ? { max: mx, n: n, dist: dist, states: states, B: B } : { max: mx, n: n };
  }
  function decode(code, B, K) { var out = []; for (var i = 0; i < K; i++) { var v = code % B; out.push(v); code = (code - v) / B; } return out; }
  /* Fewest-move solution from the given positions: [{i, to}], or null. */
  function solveFrom(L, posArr, cap) {
    cap = cap || 200000;
    var N = L.N, B = N - 1, K = L.pcs.length, i, j, arr = [], pw = powers(B, K), start = 0;
    if (posArr[0] === N - 2) return [];
    for (i = 0; i < K; i++) start += posArr[i] * pw[i];
    var base = new Int8Array(N * N).fill(-1);
    for (i = 0; i < L.bolts.length; i++) base[L.bolts[i]] = -2;
    var seen = new Map(), states = [start], par = [-1], mv = [0], g = new Int8Array(N * N);
    seen.set(start, 0);
    for (var h = 0; h < states.length; h++) {
      var s0 = states[h], s = s0;
      for (i = 0; i < K; i++) { var v = s % B; arr[i] = v; s = (s - v) / B; }
      g.set(base);
      for (i = 0; i < K; i++) for (j = 0; j < L.pcs[i].len; j++) g[cellOf(N, L.pcs[i].o, L.pcs[i].fix, arr[i] + j)] = i;
      for (i = 0; i < K; i++) {
        var pc = L.pcs[i], p0 = arr[i];
        for (var d = -1; d <= 1; d += 2) {
          for (var p = p0 + d; p >= 0 && p + pc.len <= N; p += d) {
            if (g[cellOf(N, pc.o, pc.fix, d < 0 ? p : p + pc.len - 1)] !== -1) break;
            var k = s0 + (p - p0) * pw[i];
            if (seen.has(k)) continue;
            var id = states.length; seen.set(k, id); states.push(k); par.push(h); mv.push(i * 16 + p);
            if (i === 0 && p === N - 2) {
              var path = [];
              for (var c = id; c > 0; c = par[c]) path.push({ i: mv[c] >> 4, to: mv[c] & 15 });
              return path.reverse();
            }
            if (states.length > cap) return null;
          }
        }
      }
    }
    return null;
  }

  /* ---------- generator: random layout, hill-climb on depth ---------- */
  function tryAdd(cfg, r, p3) {
    var N = cfg.N, g = occOf(cfg);
    for (var t = 0; t < 40; t++) {
      var o = r() < 0.5 ? 1 : 0, len = r() < p3 ? 3 : 2, fix = r.int(0, N - 1), pos = r.int(0, N - len), ok = true;
      if (!o && fix === cfg.er) continue;
      for (var j = 0; j < len; j++) if (g[cellOf(N, o, fix, pos + j)] !== -1) { ok = false; break; }
      if (ok) { cfg.pcs.push({ o: o, len: len, fix: fix, pos: pos }); return true; }
    }
    return false;
  }
  function fresh(P, r) {
    var N = P.N, er = N === 7 ? 3 : 2;
    var c = { N: N, er: er, bolts: [], pcs: [{ o: 0, len: 2, fix: er, pos: r.int(0, N - 4) }] }, g = occOf(c), i;
    for (var b = 0; b < P.bolts; b++) for (var t = 0; t < 30; t++) {
      var x = r.int(0, N - 1), y = r.int(0, N - 1);
      if (y === er || g[y * N + x] !== -1) continue;
      g[y * N + x] = -2; c.bolts.push(y * N + x); break;
    }
    for (i = 0; i < P.bars; i++) tryAdd(c, r, P.p3);
    return c;
  }
  function clone(c) { return { N: c.N, er: c.er, bolts: c.bolts.slice(), pcs: c.pcs.map(function (p) { return { o: p.o, len: p.len, fix: p.fix, pos: p.pos }; }) }; }
  function genJob(n, seed, P) {
    var r = TA.rng(seed);
    P = P || params(n);
    if (P.T >= 9) P.T += r.int(-1, 1); /* a little spread so par is not the same every run */
    return { n: n, seed: seed, P: P, r: r, it: 0, done: false, L: null, cur: null, ca: null, best: null, besta: null };
  }
  function genStep(j) {
    if (j.done) return;
    var P = j.P, r = j.r;
    if (!j.cur) {
      j.cur = fresh(P, r); j.ca = analyse(j.cur, P.cap) || { max: -1 };
      j.best = j.cur; j.besta = j.ca;
    } else {
      var c = clone(j.cur), m = r();
      if (m < 0.35 || c.pcs.length < 3) tryAdd(c, r, P.p3);
      else if (m < 0.6) c.pcs.splice(r.int(1, c.pcs.length - 1), 1);
      else { c.pcs.splice(r.int(1, c.pcs.length - 1), 1); tryAdd(c, r, P.p3); }
      if (c.pcs.length <= P.bars + 3) {
        var a = analyse(c, P.cap);
        if (a) {
          if (a.max >= j.ca.max || r() < 0.05) { j.cur = c; j.ca = a; }
          if (a.max > j.besta.max) { j.best = c; j.besta = a; }
        }
      }
      if (j.it % 70 === 69 && j.ca.max < P.T - 6) { j.cur = fresh(P, r); j.ca = analyse(j.cur, P.cap) || { max: -1 }; }
    }
    j.it++;
    if (j.it > P.maxIt * 3 && j.besta.max < 2) { j.cur = null; j.it = 0; }
    if (j.besta.max >= P.T || (j.it >= P.maxIt && j.besta.max >= P.T - 3) || (j.it >= P.maxIt * 2 && j.besta.max >= 2)) finish(j);
  }
  function finish(j) {
    var cfg = j.best, a = analyse(cfg, j.P.cap, true), target = Math.min(a.max, j.P.T), cand = [];
    for (var i = 0; i < a.n; i++) if (a.dist[i] === target) cand.push(i);
    var start = decode(a.states[cand[Math.floor(j.r() * cand.length)]], a.B, cfg.pcs.length);
    j.L = {
      n: j.n, seed: j.seed, N: cfg.N, er: cfg.er, bolts: cfg.bolts.slice(), par: target, space: a.n,
      pcs: cfg.pcs.map(function (p) { return { o: p.o, len: p.len, fix: p.fix }; }), start: start
    };
    j.done = true;
    j.cur = j.best = j.ca = j.besta = null;
  }
  function genLevel(n, seed, P) { var j = genJob(n, seed, P); while (!j.done) genStep(j); return j.L; }
  function runJob(j, ms) { var t0 = Date.now(); do genStep(j); while (!j.done && Date.now() - t0 < ms); }

  /* The next lock is cut off the main thread when the browser allows a worker
     built from this same generator code; otherwise it runs a few ms per frame.
     Both give the same lock for the same seed. */
  var worker = null, workerOk = true, workerBusy = false, jobId = 0;
  function workerSource() {
    var fns = [cellOf, occOf, powers, analyse, decode, tryAdd, fresh, clone, genJob, genStep, finish, genLevel];
    return 'var TA = { rng: ' + TA.rng.toString() + ' };\n' +
      'var EDGE = new Int32Array(1 << 16), OFFS = new Int32Array(1 << 12);\n' +
      fns.map(function (f) { return f.toString(); }).join('\n') +
      '\nonmessage = function (e) { var d = e.data; postMessage({ id: d.id, L: genLevel(d.n, d.seed, d.P) }); };';
  }
  function makeWorker() {
    if (!workerOk) return null;
    try {
      var src = workerSource();
      var url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      var w = new Worker(url);
      w.onmessage = function (e) {
        workerBusy = false;
        if (S && S.job && S.job.remote && S.job.id === e.data.id) { S.job.L = e.data.L; S.job.done = true; }
      };
      w.onerror = function () { workerOk = false; workerBusy = false; try { w.terminate(); } catch (er) {} worker = null; if (S && S.job && S.job.remote && !S.job.done) S.job = genJob(S.job.n, S.job.seed, S.job.P); };
      return w;
    } catch (e) { workerOk = false; return null; }
  }
  function startJob(n, seed, P) {
    if (workerOk && typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && window.URL && URL.createObjectURL) {
      if (worker && workerBusy) { try { worker.terminate(); } catch (e) {} worker = null; }
      if (!worker) worker = makeWorker();
      if (worker) {
        var id = ++jobId;
        workerBusy = true;
        worker.postMessage({ id: id, n: n, seed: seed, P: P });
        return { remote: true, id: id, n: n, seed: seed, P: P, done: false, L: null };
      }
    }
    return genJob(n, seed, P);
  }

  /* ---------- run state ---------- */
  var S;
  function isDaily(g) { return g.mode === 'daily'; }
  function newRun(g) {
    S = {
      daily: isDaily(g), n: 0, L: null, pos: [], rx: [], lift: [], pulse: [], hist: [], barrier: false,
      moves: 0, charge: CHARGE_START, phase: 'play', phaseT: 0, sel: 0, kbd: false, drag: null, hint: null,
      hints: 0, stars: 0, perfect: 0, streak: 0, bestStreak: 0, cleared: 0, totalMoves: 0, totalPar: 0,
      job: null, seeds: [], banner: '', sub: '', bannerT: 0, clock: 0, dial: 0, dialV: 0.08,
      result: null, keyX: 0, alarm: 0, msg: '', msgT: 0, overPar: 0, lowWarned: false, press: null,
      seenBolt: false, seen7: false, demo: null, bumpT: 0
    };
    if (S.daily) for (var i = 0; i < DAILY_SET.length; i++) S.seeds.push(Math.floor(g.rng() * 4294967296));
    loadLevel(g, genLevel(1, levelSeed(g, 1), levelParams(1)));
    queueNext(g);
  }
  function levelParams(n) { return params(S.daily ? DAILY_SET[n - 1] : n); }
  function levelSeed(g, n) { return S.daily ? S.seeds[n - 1] : Math.floor(g.rng() * 4294967296); }
  function queueNext(g) {
    var n = S.n + 1;
    if (S.daily && n > DAILY_SET.length) { S.job = null; return; }
    S.job = startJob(n, levelSeed(g, n), levelParams(n));
  }
  function loadLevel(g, L) {
    S.L = L; S.n = L.n;
    S.pos = L.start.slice(); S.rx = L.start.slice();
    S.lift = L.start.map(function () { return 0; }); S.pulse = L.start.map(function () { return 0; });
    S.hist = []; S.barrier = false; S.moves = 0; S.drag = null; S.hint = null; S.sel = 0; S.overPar = 0;
    S.levelHints = 0; S.keyX = 0; S.demo = null; S.sol = null;
    S.phase = 'enter'; S.phaseT = 0;
    S.banner = (S.daily ? 'VAULT ' + S.n + ' / ' + DAILY_SET.length : 'LOCK ' + S.n);
    S.sub = 'Par ' + L.par + (L.par === 1 ? ' move' : ' moves');
    S.bannerT = 1.5;
    if (S.n === 1 && !S.daily) S.sub = 'Slide the gold key out the right side';
    if (L.bolts.length && !S.seenBolt) { S.seenBolt = true; S.sub = 'New: bolts never move'; S.bannerT = 2.2; }
    if (L.N === 7 && !S.seen7) { S.seen7 = true; S.sub = 'New: a bigger 7x7 vault'; S.bannerT = 2.2; }
    S.bannerMax = S.bannerT;
    g.stat('level', S.daily ? S.n + '/' + DAILY_SET.length : S.n);
    g.stat('moves', 0);
  }

  /* ---------- geometry ---------- */
  function cs() { return BOARD.s / S.L.N; }
  function barRect(i, at) {
    var pc = S.L.pcs[i], c = cs(), p = at == null ? S.rx[i] : at;
    if (pc.o) return { x: BOARD.x + pc.fix * c, y: BOARD.y + p * c, w: c, h: pc.len * c };
    return { x: BOARD.x + p * c, y: BOARD.y + pc.fix * c, w: pc.len * c, h: c };
  }
  function occNow(skip) {
    var N = S.L.N, g = new Int8Array(N * N).fill(-1), i, j;
    for (i = 0; i < S.L.bolts.length; i++) g[S.L.bolts[i]] = -2;
    for (i = 0; i < S.L.pcs.length; i++) {
      if (i === skip) continue;
      var pc = S.L.pcs[i];
      for (j = 0; j < pc.len; j++) g[cellOf(N, pc.o, pc.fix, S.pos[i] + j)] = i;
    }
    return g;
  }
  function range(i) {
    var pc = S.L.pcs[i], N = S.L.N, g = occNow(i), lo = S.pos[i], hi = S.pos[i];
    while (lo - 1 >= 0 && g[cellOf(N, pc.o, pc.fix, lo - 1)] === -1) lo--;
    while (hi + pc.len < N && g[cellOf(N, pc.o, pc.fix, hi + pc.len)] === -1) hi++;
    return { lo: lo, hi: hi };
  }
  function barAt(p) {
    var best = -1, bd = 1e9, pad = 7;
    for (var i = 0; i < S.L.pcs.length; i++) {
      var r = barRect(i, S.pos[i]);
      if (p.x < r.x - pad || p.x > r.x + r.w + pad || p.y < r.y - pad || p.y > r.y + r.h + pad) continue;
      var dx = Math.max(r.x - p.x, 0, p.x - r.x - r.w), dy = Math.max(r.y - p.y, 0, p.y - r.y - r.h), d = dx + dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function colorOf(i) {
    if (i === 0) return COL.gold;
    var pc = S.L.pcs[i];
    return pc.o ? (pc.len === 3 ? COL.violet : COL.pink) : (pc.len === 3 ? COL.blue : COL.cyan);
  }
  function starsFor(moves, par) { return moves <= par ? 3 : moves <= par + Math.ceil(par * 0.5) ? 2 : 1; }

  /* ---------- moves ---------- */
  function commitSlide(g, i, from, to) {
    if (from === to) return;
    var last = S.hist[S.hist.length - 1];
    if (last && last.i === i && !S.barrier) {
      last.to = to;
      if (last.to === last.from) { S.hist.pop(); S.moves--; if (!S.daily) S.charge++; }
    } else {
      S.hist.push({ i: i, from: from, to: to }); S.moves++;
      if (!S.daily) S.charge--;
    }
    S.barrier = false;
    S.hint = null;
    g.stat('moves', S.moves);
    var over = S.moves > S.L.par;
    if (over && !S.overPar) { S.overPar = 1; flashMsg('Over par. Finish within ' + (S.L.par + Math.ceil(S.L.par * 0.5)) + ' moves for 2 stars.'); }
    if (S.pos[0] === S.L.N - 2) { unlock(g); return; }
    if (!S.daily) {
      if (S.charge <= 0) { seal(g); return; }
      if (S.charge <= 5) { S.alarm = 0.35; TA.tone({ f: 880, f2: 660, d: 0.09, type: 'square', v: 0.08 }); flashMsg('Charge low: ' + S.charge + (S.charge === 1 ? ' move' : ' moves') + ' left before the vault seals.'); }
    }
  }
  function slideKey(g, i, dir) {
    var r = range(i), to = C(S.pos[i] + dir, r.lo, r.hi), from = S.pos[i];
    if (to === from) { bump(g, i, dir); return; }
    S.pos[i] = to;
    g.sfx('tick'); TA.tone({ f: TA.note(to + 2, 330), d: 0.05, type: 'triangle', v: 0.1 });
    var rc = barRect(i, to);
    g.fx.burst(rc.x + rc.w / 2, rc.y + rc.h / 2, colorOf(i), 4, 90, 2, 0.3);
    commitSlide(g, i, from, to);
  }
  function bump(g, i, dir) {
    if (S.bumpT > 0) return;
    S.bumpT = 0.18;
    var pc = S.L.pcs[i], rc = barRect(i), x, y;
    if (pc.o) { x = rc.x + rc.w / 2; y = dir < 0 ? rc.y : rc.y + rc.h; }
    else { y = rc.y + rc.h / 2; x = dir < 0 ? rc.x : rc.x + rc.w; }
    g.sfx('land'); g.fx.shake(2.5, 0.1);
    g.fx.burst(x, y, colorOf(i), 6, 120, 2, 0.3);
    S.pulse[i] = 0.25;
  }
  function undo(g) {
    if (S.phase !== 'play' || S.drag) return;
    var h = S.hist.pop();
    if (!h) { g.sfx('miss'); flashMsg('Nothing to undo'); return; }
    S.pos[h.i] = h.from; S.barrier = true; S.hint = null;
    var rc = barRect(h.i, h.from);
    g.fx.burst(rc.x + rc.w / 2, rc.y + rc.h / 2, COL.violet, 10, 140, 2.4, 0.4);
    g.sfx('whoosh'); S.pulse[h.i] = 0.3;
    flashMsg('Undone. Undo puts the bar back but does not give the move back.');
  }
  function reset(g) {
    if (S.phase !== 'play' || S.drag) return;
    var moved = false;
    for (var i = 0; i < S.pos.length; i++) if (S.pos[i] !== S.L.start[i]) { moved = true; S.pos[i] = S.L.start[i]; S.pulse[i] = 0.3; }
    if (!moved) { g.sfx('miss'); flashMsg('Already at the start'); return; }
    S.hist = []; S.barrier = true; S.hint = null;
    g.sfx('dash'); g.fx.flash(COL.violet, 0.12); g.fx.shake(3, 0.15);
    flashMsg('Back to the start. Your move count stays.');
  }
  function hint(g) {
    if (S.phase !== 'play' || S.drag) return;
    if (S.hint) { S.pulse[S.hint.i] = 0.4; return; }
    var path = solveFrom(S.L, S.pos, 300000);
    if (!path || !path.length) return;
    S.hint = { i: path[0].i, to: path[0].to, left: path.length, t: 0 };
    S.hints++; S.levelHints++;
    var lost = Math.min(g.score, HINT_COST);
    if (lost > 0) g.addScore(-lost);
    var rc = barRect(S.hint.i);
    g.fx.ring(rc.x + rc.w / 2, rc.y + rc.h / 2, COL.gold, 60, 0.4);
    if (lost) g.fx.text(BTNS[1].x + BTNS[1].w / 2, BTNS[1].y + 10, '-' + lost, COL.gold, 18);
    g.sfx('power');
    flashMsg(path.length + (path.length === 1 ? ' move' : ' moves') + ' from here at best. Slide the glowing bar.');
  }
  function flashMsg(m) { S.msg = m; S.msgT = 2.6; }

  /* ---------- unlock, seal ---------- */
  function unlock(g) {
    S.phase = 'exit'; S.phaseT = 0; S.drag = null; S.hint = null;
    var rc = barRect(0, S.L.N - 2);
    g.fx.flash(COL.gold, 0.22); g.fx.shake(5, 0.2); g.fx.hitstop(0.05);
    g.fx.spray(BOARD.x + BOARD.s + 4, rc.y + rc.h / 2, COL.gold, 26, 0, 0.9, 340);
    TA.tone({ f: 140, f2: 70, d: 0.14, type: 'square', v: 0.2 });
    TA.tone({ noise: true, f: 2400, f2: 300, d: 0.12, v: 0.16, at: 0.02 });
    g.buzz(25);
    S.dialV = 3.5;
  }
  function settle(g) {
    var L = S.L, st = starsFor(S.moves, L.par), pts = (50 + 15 * L.par) * st;
    S.cleared++; S.stars += st; S.totalMoves += S.moves; S.totalPar += L.par;
    if (st === 3) { S.perfect++; S.streak++; } else S.streak = 0;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    var bonus = S.streak > 1 ? 50 * (S.streak - 1) : 0;
    g.addScore(pts + bonus);
    var refund = 0;
    if (!S.daily) {
      refund = Math.max(1, L.par + (st === 3 ? 4 : st === 2 ? 2 : 0) + Math.max(-3, 5 - Math.floor(S.n / 2)));
      S.charge = Math.min(CHARGE_MAX, S.charge + refund);
    }
    S.result = { stars: st, pts: pts, bonus: bonus, refund: refund, moves: S.moves, par: L.par, t: 0, shown: 0 };
    S.phase = 'clear'; S.phaseT = 0;
  }
  function seal(g) {
    S.phase = 'dead'; S.phaseT = 0; S.drag = null;
    g.fx.flash(COL.red, 0.45); g.fx.shake(12, 0.5); g.sfx('hurt'); g.buzz([40, 40, 80]);
    for (var i = 0; i < S.pos.length; i++) S.pulse[i] = 0.6;
    S.dialV = -2;
  }
  function endRun(g) {
    if (S.daily) {
      g.over({ title: 'Vault cracked', message: 'All ' + DAILY_SET.length + ' locks open in ' + S.totalMoves + ' moves against a total par of ' + S.totalPar + '.',
        stats: [['Stars', S.stars + '/' + DAILY_SET.length * 3], ['Moves', S.totalMoves], ['Par', S.totalPar], ['Hints', S.hints]] });
    } else {
      g.over({ title: 'Vault sealed', message: 'The charge ran out on lock ' + S.n + '. Fewer moves earn more charge back.',
        stats: [['Locks', S.cleared], ['Stars', S.stars], ['Perfect', S.perfect], ['Hints', S.hints]] });
    }
  }
  function nextLevel(g) {
    if (S.daily && S.n >= DAILY_SET.length) { S.phase = 'done'; endRun(g); return; }
    if (!S.job) queueNext(g);
    if (!S.job.done) { S.phase = 'wait'; S.phaseT = 0; return; }
    var L = S.job.L; S.job = null;
    loadLevel(g, L);
    queueNext(g);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.clock += dt; S.phaseT += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.alarm > 0) S.alarm -= dt;
    if (S.bumpT > 0) S.bumpT -= dt;
    S.dialV += (0.08 - S.dialV) * Math.min(1, dt * 1.6);
    S.dial += S.dialV * dt;
    /* next lock is cut in the background, a few ms per frame */
    if (S.job && !S.job.done && !S.job.remote) runJob(S.job, S.phase === 'wait' ? 40 : S.phase === 'clear' || S.phase === 'exit' ? 12 : 5);
    tween(dt);
    if (S.hint) S.hint.t += dt;
    if (S.phase === 'enter') {
      var k = S.L.pcs.length;
      for (var i = 0; i < k; i++) {
        var at = 0.05 + i * 0.035;
        if (S.phaseT - dt < at && S.phaseT >= at) { S.pulse[i] = 0.25; if (i % 2 === 0) TA.tone({ f: TA.note(Math.min(12, i), 392), d: 0.05, type: 'triangle', v: 0.06 }); }
      }
      if (S.phaseT > 0.05 + k * 0.035 + 0.25) { S.phase = 'play'; S.phaseT = 0; }
    } else if (S.phase === 'exit') {
      S.keyX = S.phaseT * S.phaseT * 16;
      var rc = barRect(0, S.L.N - 2 + S.keyX);
      if (Math.random() < 0.7) g.fx.spray(rc.x, rc.y + rc.h / 2, COL.gold, 2, Math.PI, 0.5, 120);
      if (S.phaseT > 0.46) {
        g.fx.ring(BOARD.x + BOARD.s + 8, rc.y + rc.h / 2, COL.gold, 90, 0.5);
        g.fx.burst(BOARD.x + BOARD.s + 8, rc.y + rc.h / 2, COL.gold, 30, 300, 3.2, 0.7);
        [0, 4, 7, 9].forEach(function (s, ix) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'triangle', v: 0.14, at: ix * 0.07 }); });
        settle(g);
      }
    } else if (S.phase === 'clear') {
      var R = S.result; R.t += dt;
      while (R.shown < R.stars && R.t > 0.35 + R.shown * 0.28) {
        g.sfx('coin', R.shown * 2 + 2);
        var sx = W / 2 + (R.shown - 1) * 64, sy = BOARD.y + 128;
        g.fx.burst(sx, sy, R.shown === 2 ? COL.green : COL.gold, 14, 200, 2.6, 0.5);
        R.shown++;
        if (R.shown === 3) g.sfx('combo', 6 + Math.min(6, S.streak));
      }
      if (S.phaseT > 2.3) nextLevel(g);
    } else if (S.phase === 'wait') {
      if (S.job && S.job.done) nextLevel(g);
    } else if (S.phase === 'dead') {
      if (S.phaseT > 1.2) { S.phase = 'done'; endRun(g); }
    }
  }
  function tween(dt) {
    for (var i = 0; i < S.rx.length; i++) {
      if (S.drag && S.drag.i === i) { S.lift[i] = Math.min(1, S.lift[i] + dt * 10); }
      else {
        S.rx[i] += (S.pos[i] - S.rx[i]) * Math.min(1, dt * 18);
        if (Math.abs(S.pos[i] - S.rx[i]) < 0.002) S.rx[i] = S.pos[i];
        S.lift[i] = Math.max(0, S.lift[i] - dt * 6);
      }
      if (S.pulse[i] > 0) S.pulse[i] = Math.max(0, S.pulse[i] - dt);
    }
  }

  /* ---------- input ---------- */
  function inBtn(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
  function press(g, id) {
    for (var k = 0; k < BTNS.length; k++) if (BTNS[k].id === id) S.press = { id: id, t: 0.15 };
    if (id === 'undo') undo(g); else if (id === 'hint') hint(g); else reset(g);
  }
  function down(g, p) {
    if (S.phase === 'clear' && S.phaseT > 0.7) { S.phaseT = 99; return; }
    if (S.phase !== 'play' && S.phase !== 'enter') return;
    for (var k = 0; k < BTNS.length; k++) if (inBtn(p, BTNS[k])) { press(g, BTNS[k].id); return; }
    if (S.drag) return;
    var i = barAt(p);
    if (i < 0) return;
    if (S.phase === 'enter') { S.phase = 'play'; S.phaseT = 0; }
    var pc = S.L.pcs[i], r = range(i);
    S.drag = { i: i, start: S.pos[i], p0: pc.o ? p.y : p.x, lo: r.lo, hi: r.hi, last: S.pos[i], push: 0 };
    S.rx[i] = S.pos[i];
    S.sel = i; S.kbd = g.ptr.type === 'mouse' ? S.kbd : false;
    g.sfx('click');
  }
  function move(g, p) {
    var d = S.drag;
    if (!d || S.phase !== 'play') return;
    var pc = S.L.pcs[d.i], off = ((pc.o ? p.y : p.x) - d.p0) / cs(), v = d.start + off, cv = C(v, d.lo, d.hi);
    S.rx[d.i] = cv;
    var cell = Math.round(cv);
    if (cell !== d.last) {
      d.last = cell;
      TA.tone({ f: TA.note(cell + 2, 330), d: 0.04, type: 'triangle', v: 0.09 });
    }
    var push = v < d.lo - 0.22 ? -1 : v > d.hi + 0.22 ? 1 : 0;
    if (push && push !== d.push) bump(g, d.i, push);
    d.push = push;
    /* pushing the key past the open exit lets it out straight away */
    if (d.i === 0 && d.hi === S.L.N - 2 && v > S.L.N - 2 + 0.3) finishDrag(g, S.L.N - 2);
  }
  function finishDrag(g, to) {
    var d = S.drag; if (!d) return;
    S.drag = null;
    to = C(to, d.lo, d.hi);
    S.pos[d.i] = to;
    if (to !== d.start) {
      var rc = barRect(d.i, to);
      g.fx.burst(rc.x + rc.w / 2, rc.y + rc.h / 2, colorOf(d.i), 6, 110, 2.2, 0.35);
      g.sfx('pop', 3 + (S.moves % 6));
    }
    commitSlide(g, d.i, d.start, to);
  }
  function up(g, p, info) {
    var d = S.drag;
    if (!d) return;
    if (info && info.tap && S.rx[d.i] === d.start) { S.drag = null; S.pulse[d.i] = 0.2; return; }
    finishDrag(g, Math.round(S.rx[d.i]));
  }
  function pickDir(dx, dy) {
    var cur = barRect(S.sel, S.pos[S.sel]), cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2, best = -1, bs = 1e9;
    for (var i = 0; i < S.L.pcs.length; i++) {
      if (i === S.sel) continue;
      var r = barRect(i, S.pos[i]), ox = r.x + r.w / 2 - cx, oy = r.y + r.h / 2 - cy;
      var along = ox * dx + oy * dy, perp = Math.abs(ox * dy - oy * dx);
      if (along < cs() * 0.3) continue;
      var sc = along + perp * 2;
      if (sc < bs) { bs = sc; best = i; }
    }
    return best;
  }
  function key(g, code, e) {
    if (S.phase === 'clear') { if (S.phaseT > 0.7 && (code === 'Space' || code === 'Enter')) S.phaseT = 99; return; }
    if (S.phase === 'enter') { S.phase = 'play'; S.phaseT = 0; }
    if (S.phase !== 'play' || S.drag) return;
    if (code === 'KeyU' || code === 'KeyZ' || code === 'Backspace') { press(g, 'undo'); return; }
    if (code === 'KeyH') { press(g, 'hint'); return; }
    if (code === 'KeyR') { press(g, 'reset'); return; }
    var k = S.L.pcs.length;
    if (code === 'KeyQ' || code === 'KeyE' || code === 'Tab' || code === 'Space') {
      if (e && e.preventDefault) e.preventDefault();
      var dir = (code === 'KeyQ' || (code === 'Tab' && e && e.shiftKey)) ? -1 : 1;
      S.sel = S.kbd ? (S.sel + dir + k) % k : S.sel; S.kbd = true;
      S.pulse[S.sel] = 0.2; g.sfx('blip'); return;
    }
    var dx = 0, dy = 0;
    if (code === 'ArrowLeft' || code === 'KeyA') dx = -1;
    else if (code === 'ArrowRight' || code === 'KeyD') dx = 1;
    else if (code === 'ArrowUp' || code === 'KeyW') dy = -1;
    else if (code === 'ArrowDown' || code === 'KeyS') dy = 1;
    else return;
    if (!S.kbd) { S.kbd = true; S.pulse[S.sel] = 0.2; g.sfx('blip'); return; }
    var pc = S.L.pcs[S.sel];
    if ((pc.o && dy) || (!pc.o && dx)) slideKey(g, S.sel, pc.o ? dy : dx);
    else {
      var j = pickDir(dx, dy);
      if (j >= 0) { S.sel = j; S.pulse[j] = 0.2; g.sfx('blip'); } else g.sfx('miss');
    }
  }

  /* ---------- drawing ---------- */
  function star(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function drawBg(g, ctx) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#111522'); bg.addColorStop(1, '#080A12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    /* the vault dial turning behind the board */
    var cx = BOARD.x + BOARD.s / 2, cy = BOARD.y + BOARD.s / 2, rot = S ? S.dial : 0;
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(139,92,246,0.10)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 250, 0, 6.2832); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 214, 0, 6.2832); ctx.stroke();
    ctx.rotate(rot);
    ctx.strokeStyle = 'rgba(77,141,255,0.13)';
    ctx.beginPath();
    for (var i = 0; i < 60; i++) {
      var a = i * Math.PI / 30, r1 = i % 5 ? 228 : 220;
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * 240, Math.sin(a) * 240);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(77,141,255,0.05)';
    for (var y = 20; y < H; y += 40) for (var x = (y / 40 % 2) * 20 + 10; x < W; x += 40) ctx.fillRect(x, y, 2, 2);
  }
  function drawFrame(g, ctx) {
    var x = BOARD.x, y = BOARD.y, s = BOARD.s, N = S.L.N, c = s / N, er = S.L.er, t = S.clock;
    glow(ctx, x + s / 2, y + s / 2, s * 0.72, s * 0.72, COL.violet, 0.22);
    var fg = ctx.createLinearGradient(0, y - 16, 0, y + s + 16);
    fg.addColorStop(0, '#1d2342'); fg.addColorStop(1, '#10142a');
    TA.rrect(ctx, x - 14, y - 14, s + 28, s + 28, 18); ctx.fillStyle = fg; ctx.fill();
    ctx.strokeStyle = S.phase === 'dead' ? COL.red : 'rgba(139,92,246,0.75)'; ctx.lineWidth = 2; ctx.stroke();
    /* rivets */
    ctx.fillStyle = 'rgba(201,210,245,0.32)';
    for (var k = 0; k < 4; k++) {
      var rx = k % 2 ? x + s + 5 : x - 5, ry = k < 2 ? y - 5 : y + s + 5;
      ctx.beginPath(); ctx.arc(rx, ry, 3, 0, 6.2832); ctx.fill();
    }
    for (k = 1; k < N; k++) {
      ctx.beginPath(); ctx.arc(x + k * c, y - 7, 1.6, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(x + k * c, y + s + 7, 1.6, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(x - 7, y + k * c, 1.6, 0, 6.2832); ctx.fill();
    }
    TA.rrect(ctx, x - 2, y - 2, s + 4, s + 4, 8); ctx.fillStyle = '#090c18'; ctx.fill();
    /* cell slots */
    for (var cy = 0; cy < N; cy++) for (var cx = 0; cx < N; cx++) {
      TA.rrect(ctx, x + cx * c + 3, y + cy * c + 3, c - 6, c - 6, 6);
      ctx.fillStyle = cy === er ? 'rgba(255,209,102,0.045)' : 'rgba(77,141,255,0.045)'; ctx.fill();
    }
    /* the key's track and exit */
    var ey = y + er * c;
    ctx.save();
    ctx.setLineDash([4, 8]); ctx.lineDashOffset = -t * 18;
    ctx.strokeStyle = 'rgba(255,209,102,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 6, ey + c / 2); ctx.lineTo(x + s, ey + c / 2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#090c18'; ctx.fillRect(x + s - 2, ey + 3, 18, c - 6);
    glow(ctx, x + s + 12, ey + c / 2, 34, c * 0.8, COL.gold, 0.55 + 0.2 * Math.sin(t * 3));
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + s + 2, ey + 3); ctx.lineTo(x + s + 16, ey + 3); ctx.moveTo(x + s + 2, ey + c - 3); ctx.lineTo(x + s + 16, ey + c - 3); ctx.stroke();
    for (k = 0; k < 2; k++) {
      var ax = x + s + 22 + ((t * 14 + k * 8) % 16);
      ctx.globalAlpha = 0.9 - k * 0.35;
      ctx.beginPath(); ctx.moveTo(ax - 4, ey + c / 2 - 7); ctx.lineTo(ax + 3, ey + c / 2); ctx.lineTo(ax - 4, ey + c / 2 + 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawBolt(ctx, cell) {
    var N = S.L.N, c = cs(), x = BOARD.x + (cell % N) * c + c / 2, y = BOARD.y + Math.floor(cell / N) * c + c / 2, r = c * 0.34;
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath();
    for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3 + Math.PI / 6; if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath();
    var gr = ctx.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, '#5d668f'); gr.addColorStop(1, '#262c48');
    ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = COL.steel; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, 6.2832); ctx.fillStyle = '#121629'; ctx.fill();
    ctx.strokeStyle = 'rgba(223,229,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.25, -r * 0.25); ctx.lineTo(r * 0.25, r * 0.25); ctx.moveTo(r * 0.25, -r * 0.25); ctx.lineTo(-r * 0.25, r * 0.25); ctx.stroke();
    ctx.restore();
  }
  function drawBar(ctx, i, rc, opt) {
    opt = opt || {};
    var color = colorOf(i), pc = S.L.pcs[i], lift = S.lift[i] || 0, pulse = S.pulse[i] || 0;
    var inset = 4 - lift * 1.5, x = rc.x + inset, y = rc.y + inset, w = rc.w - inset * 2, h = rc.h - inset * 2, rad = Math.min(w, h) * 0.32;
    var cx = x + w / 2, cy = y + h / 2;
    glow(ctx, cx, cy, w * 0.75 + 10, h * 0.75 + 10, color, (i === 0 ? 0.5 : 0.28) + lift * 0.25 + pulse * 1.2);
    if (lift > 0) { TA.rrect(ctx, x + 3, y + 5, w, h, rad); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); }
    TA.rrect(ctx, x, y, w, h, rad);
    var gr = pc.o ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
    if (i === 0) { gr.addColorStop(0, '#ffe7a6'); gr.addColorStop(0.5, '#FFD166'); gr.addColorStop(1, '#c9932c'); }
    else { gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)'); }
    if (i !== 0) { ctx.fillStyle = '#131a33'; ctx.fill(); }
    ctx.fillStyle = gr; ctx.fill();
    if (i !== 0) { ctx.globalAlpha = 0.16 + lift * 0.1 + pulse; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = opt.dim ? 'rgba(255,90,110,0.9)' : color; ctx.lineWidth = 2.5 + lift; ctx.stroke();
    if (i === 0) { drawKeyGlyph(ctx, x, y, w, h); return; }
    /* neon tube along the bar and slide chevrons at the ends */
    ctx.save();
    ctx.strokeStyle = color; ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85; ctx.lineWidth = 3;
    ctx.beginPath();
    if (pc.o) { ctx.moveTo(cx, y + 16); ctx.lineTo(cx, y + h - 16); } else { ctx.moveTo(x + 16, cy); ctx.lineTo(x + w - 16, cy); }
    ctx.stroke();
    ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
    ctx.beginPath();
    var e = 6;
    if (pc.o) {
      ctx.moveTo(cx - e, y + 13); ctx.lineTo(cx, y + 8); ctx.lineTo(cx + e, y + 13);
      ctx.moveTo(cx - e, y + h - 13); ctx.lineTo(cx, y + h - 8); ctx.lineTo(cx + e, y + h - 13);
    } else {
      ctx.moveTo(x + 13, cy - e); ctx.lineTo(x + 8, cy); ctx.lineTo(x + 13, cy + e);
      ctx.moveTo(x + w - 13, cy - e); ctx.lineTo(x + w - 8, cy); ctx.lineTo(x + w - 13, cy + e);
    }
    ctx.stroke();
    ctx.restore();
  }
  function drawKeyGlyph(ctx, x, y, w, h) {
    var cy = y + h / 2, r = h * 0.22, bx = x + h * 0.42;
    ctx.save();
    ctx.strokeStyle = '#3b2800'; ctx.fillStyle = '#3b2800'; ctx.lineWidth = Math.max(3, h * 0.09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(bx, cy, r, 0, 6.2832); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + r, cy); ctx.lineTo(x + w - h * 0.25, cy); ctx.stroke();
    ctx.lineWidth = Math.max(3, h * 0.08);
    ctx.beginPath();
    ctx.moveTo(x + w - h * 0.32, cy); ctx.lineTo(x + w - h * 0.32, cy + h * 0.2);
    ctx.moveTo(x + w - h * 0.58, cy); ctx.lineTo(x + w - h * 0.58, cy + h * 0.15);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(bx - r * 0.35, cy - r * 0.35, r * 0.25, 0, 6.2832); ctx.fill();
    ctx.restore();
  }
  function drawPieces(g, ctx) {
    var i, k = S.L.pcs.length, enter = S.phase === 'enter';
    for (i = 0; i < S.L.bolts.length; i++) drawBolt(ctx, S.L.bolts[i]);
    /* hint ghost */
    if (S.hint) {
      var gr = barRect(S.hint.i, S.hint.to), a = 0.45 + 0.35 * Math.sin(S.hint.t * 6);
      ctx.save(); ctx.setLineDash([6, 5]); ctx.lineDashOffset = -S.hint.t * 20;
      ctx.globalAlpha = a; ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
      TA.rrect(ctx, gr.x + 5, gr.y + 5, gr.w - 10, gr.h - 10, 10); ctx.stroke();
      var fr = barRect(S.hint.i, S.pos[S.hint.i]);
      ctx.setLineDash([]); ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
      var x1 = fr.x + fr.w / 2, y1 = fr.y + fr.h / 2, x2 = gr.x + gr.w / 2, y2 = gr.y + gr.h / 2, an = Math.atan2(y2 - y1, x2 - x1);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.moveTo(x2 - Math.cos(an - 0.5) * 12, y2 - Math.sin(an - 0.5) * 12); ctx.lineTo(x2, y2); ctx.lineTo(x2 - Math.cos(an + 0.5) * 12, y2 - Math.sin(an + 0.5) * 12);
      ctx.stroke();
      ctx.restore();
    }
    var order = [];
    for (i = 0; i < k; i++) if (!(S.drag && S.drag.i === i)) order.push(i);
    if (S.drag) order.push(S.drag.i);
    for (var n = 0; n < order.length; n++) {
      i = order[n];
      var at = S.rx[i] + (i === 0 && (S.phase === 'exit' || S.phase === 'clear' || S.phase === 'wait') ? S.keyX : 0);
      if (i === 0 && S.keyX > 2.6) continue;
      var rc = barRect(i, at);
      if (S.phase === 'dead') { rc.x += (Math.random() - 0.5) * 3 * Math.max(0, 1 - S.phaseT); rc.y += (Math.random() - 0.5) * 3 * Math.max(0, 1 - S.phaseT); }
      var sc = 1;
      if (enter) { var tt = C((S.phaseT - 0.05 - i * 0.035) / 0.22, 0, 1); if (tt <= 0) continue; sc = 0.55 + 0.45 * TA.ease(tt); ctx.globalAlpha = tt; }
      if (sc !== 1) {
        ctx.save(); var mx = rc.x + rc.w / 2, my = rc.y + rc.h / 2;
        ctx.translate(mx, my); ctx.scale(sc, sc); ctx.translate(-mx, -my);
        drawBar(ctx, i, rc); ctx.restore();
      } else {
        if (i === 0 && at > S.L.N - 2) { ctx.save(); ctx.beginPath(); ctx.rect(BOARD.x - 20, 0, BOARD.s + 66, H); ctx.clip(); drawBar(ctx, i, rc); ctx.restore(); }
        else drawBar(ctx, i, rc, { dim: S.phase === 'dead' });
      }
      ctx.globalAlpha = 1;
      if (S.hint && S.hint.i === i) {
        ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(S.hint.t * 6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        TA.rrect(ctx, rc.x + 1, rc.y + 1, rc.w - 2, rc.h - 2, 12); ctx.stroke(); ctx.restore();
      }
      if (S.kbd && S.sel === i && S.phase === 'play') {
        ctx.save(); ctx.setLineDash([5, 4]); ctx.lineDashOffset = -S.clock * 16; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        TA.rrect(ctx, rc.x - 1, rc.y - 1, rc.w + 2, rc.h + 2, 13); ctx.stroke(); ctx.restore();
      }
    }
  }
  function drawHud(g, ctx) {
    var L = S.L, par = L.par, mv = S.moves, st = starsFor(mv, par);
    TA.text(ctx, S.daily ? 'VAULT ' + S.n + ' / ' + DAILY_SET.length : 'LOCK ' + S.n, 22, 30, 22, '#ffffff', 'left', '800');
    TA.text(ctx, L.N + 'x' + L.N + (L.bolts.length ? ' · ' + L.bolts.length + (L.bolts.length === 1 ? ' bolt' : ' bolts') : ''), 22, 52, 12, COL.dim, 'left', '700');
    for (var k = 0; k < 3; k++) {
      var on = k < st;
      star(ctx, 318 + k * 30, 32, 12, on ? (k === 2 ? COL.green : COL.gold) : 'rgba(255,255,255,0.06)', on ? null : 'rgba(255,255,255,0.25)', 1.5);
    }
    var t2 = par + Math.ceil(par * 0.5);
    TA.text(ctx, mv <= par ? 'par ' + par + ' for 3 stars' : mv <= t2 ? t2 + ' for 2 stars' : '1 star', 376, 54, 11, COL.dim, 'right', '700');
    /* moves and par */
    TA.text(ctx, 'MOVES', 22, 76, 11, COL.dim, 'left', '800');
    TA.text(ctx, String(mv), 22, 98, 26, mv <= par ? '#ffffff' : mv <= t2 ? COL.gold : COL.pink, 'left', '800');
    TA.text(ctx, 'PAR', 96, 76, 11, COL.dim, 'left', '800');
    TA.text(ctx, String(par), 96, 98, 26, COL.cyan, 'left', '800');
    if (S.daily) {
      TA.text(ctx, 'RUN TOTAL', 376, 76, 11, COL.dim, 'right', '800');
      TA.text(ctx, (S.totalMoves + mv) + ' / ' + (S.totalPar + par), 376, 98, 22, '#ffffff', 'right', '800');
    } else {
      var bx = 170, bw = 206, by = 90, ch = S.charge, low = ch <= 5;
      TA.text(ctx, 'CHARGE', bx, 76, 11, COL.dim, 'left', '800');
      TA.text(ctx, String(Math.max(0, ch)), bx + bw, 76, 13, low ? COL.pink : COL.green, 'right', '800');
      TA.rrect(ctx, bx, by, bw, 14, 7); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
      var f = C(ch / CHARGE_MAX, 0, 1), col = low ? (Math.sin(S.clock * 10) > 0 || S.alarm > 0 ? COL.red : COL.pink) : ch <= 10 ? COL.gold : COL.green;
      if (f > 0) {
        TA.rrect(ctx, bx, by, Math.max(14, bw * f), 14, 7); ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
        glow(ctx, bx + bw * f, by + 7, 20, 14, col, 0.6);
      }
      ctx.fillStyle = 'rgba(8,10,18,0.6)';
      for (k = 1; k < 10; k++) ctx.fillRect(bx + bw * k / 10 - 1, by, 2, 14);
    }
  }
  function drawButtons(g, ctx) {
    for (var k = 0; k < BTNS.length; k++) {
      var b = BTNS[k], pr = S.press && S.press.id === b.id ? 1 : 0, col = b.id === 'hint' ? COL.gold : b.id === 'undo' ? COL.violet : COL.blue;
      var off = pr * 2;
      TA.rrect(ctx, b.x, b.y + off, b.w, b.h, 14);
      ctx.fillStyle = pr ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)'; ctx.fill();
      ctx.strokeStyle = col; ctx.globalAlpha = 0.75; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      var lbl = b.label + (b.id === 'hint' ? ' −' + HINT_COST : '');
      TA.text(ctx, lbl, b.x + b.w / 2 + 10, b.y + b.h / 2 + off, 16, '#ffffff', 'center', '800');
      /* icons */
      var ix = b.x + 22, iy = b.y + b.h / 2 + off;
      ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath();
      if (b.id === 'undo') { ctx.arc(ix + 2, iy + 1, 7, -Math.PI * 0.9, Math.PI * 0.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ix - 9, iy - 5); ctx.lineTo(ix - 5, iy + 1); ctx.lineTo(ix + 0, iy - 4); ctx.stroke(); }
      else if (b.id === 'hint') { ctx.arc(ix, iy - 2, 6.5, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ix - 3, iy + 7); ctx.lineTo(ix + 3, iy + 7); ctx.stroke(); }
      else { ctx.arc(ix, iy, 7, 0, Math.PI * 1.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ix + 7, iy - 7); ctx.lineTo(ix + 7, iy); ctx.lineTo(ix + 1, iy - 1); ctx.stroke(); }
      ctx.restore();
    }
  }
  function draw(g, ctx) {
    drawBg(g, ctx);
    if (!S || !S.L) return;
    drawFrame(g, ctx);
    drawPieces(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S || !S.L) return;
    drawHud(g, ctx);
    drawButtons(g, ctx);
    var msg = S.msgT > 0 ? S.msg : S.n === 1 && !S.daily && S.moves === 0 ? 'Drag a bar along its length. Free the gold key.' : S.L.bolts.length && !S.moves ? 'Hex bolts are fixed. Slide around them.' : 'One slide of one bar, any distance, is one move.';
    ctx.globalAlpha = S.msgT > 0 ? C(S.msgT / 0.4, 0, 1) : 0.75;
    wrapText(ctx, msg, W / 2, 503, 360, 14, S.msgT > 0 ? COL.ink : COL.dim);
    ctx.globalAlpha = 1;
    /* on a first run the kit's coach tip sits on this line and says the same */
    if (!g.coachUp) TA.text(ctx, 'Keys: arrows slide · Q / E pick a bar · U undo · H hint', W / 2, 618, 11, 'rgba(138,147,189,0.75)', 'center', '600');
    /* banner */
    if (S.bannerT > 0 && S.phase !== 'clear') {
      var a = C(S.bannerT / 0.4, 0, 1) * C((S.bannerMax - S.bannerT) / 0.15 + 0.3, 0, 1);
      ctx.globalAlpha = a;
      var by = BOARD.y + BOARD.s - 56;
      TA.rrect(ctx, 46, by - 36, 308, 72, 16); ctx.fillStyle = 'rgba(8,10,18,0.86)'; ctx.fill();
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.banner, W / 2, by - 12, 26, COL.gold, 'center', '800');
      TA.text(ctx, S.sub, W / 2, by + 16, 14, '#ffffff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'clear' || S.phase === 'wait') drawClear(g, ctx);
    if (S.phase === 'dead' || (S.phase === 'done' && !S.daily)) {
      ctx.globalAlpha = C(S.phaseT * 2, 0, 0.9);
      var dy = BOARD.y + BOARD.s / 2;
      TA.rrect(ctx, 40, dy - 44, 320, 88, 18); ctx.fillStyle = 'rgba(30,6,14,0.85)'; ctx.fill();
      ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'VAULT SEALED', W / 2, dy - 12, 28, COL.red, 'center', '800');
      TA.text(ctx, 'Out of charge', W / 2, dy + 22, 15, '#ffffff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.press) { S.press.t -= 1 / 60; if (S.press.t <= 0) S.press = null; }
  }
  function drawClear(g, ctx) {
    var R = S.result, a = C(S.phaseT / 0.25, 0, 1), y0 = BOARD.y + 40;
    if (S.phase === 'wait') a = 1;
    ctx.globalAlpha = a;
    TA.rrect(ctx, 34, y0, 332, 262, 22); ctx.fillStyle = 'rgba(8,10,18,0.88)'; ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, 'UNLOCKED', W / 2, y0 + 40, 32, COL.gold, 'center', '800');
    for (var k = 0; k < 3; k++) {
      var on = k < R.shown, sx = W / 2 + (k - 1) * 64, sy = y0 + 92;
      var pop = on ? C((R.t - 0.35 - k * 0.28) / 0.15, 0, 1) : 0, sz = 22 + (pop < 1 ? (1 - pop) * 10 : 0);
      if (on) glow(ctx, sx, sy, 40, 40, k === 2 ? COL.green : COL.gold, 0.6);
      star(ctx, sx, sy, on ? sz : 22, on ? (k === 2 ? COL.green : COL.gold) : 'rgba(255,255,255,0.05)', on ? '#ffffff' : 'rgba(255,255,255,0.25)', on ? 1.5 : 2);
    }
    if (R.shown === 3) TA.text(ctx, S.streak > 1 ? 'PERFECT x' + S.streak : 'PERFECT', W / 2, y0 + 132, 15, COL.green, 'center', '800');
    TA.text(ctx, R.moves + (R.moves === 1 ? ' move' : ' moves') + ' · par ' + R.par, W / 2, y0 + 158, 17, '#ffffff', 'center', '800');
    var line = '+' + R.pts + ' points' + (R.bonus ? '  +' + R.bonus + ' streak' : '');
    TA.text(ctx, line, W / 2, y0 + 186, 15, COL.gold, 'center', '800');
    if (!S.daily) TA.text(ctx, '+' + R.refund + ' charge', W / 2, y0 + 210, 15, COL.green, 'center', '800');
    var waiting = S.phase === 'wait';
    var spin = waiting ? 'Cutting the next lock' + '...'.slice(0, 1 + Math.floor(S.clock * 3) % 3) : S.phaseT > 0.7 ? (S.daily && S.n >= DAILY_SET.length ? 'Tap to finish' : 'Tap for the next lock') : '';
    TA.text(ctx, spin, W / 2, y0 + 240, 13, COL.dim, 'center', '700');
    ctx.globalAlpha = 1;
  }
  function wrapText(ctx, str, x, y, maxW, size, color) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    lines.push(cur);
    var y0 = y - (lines.length - 1) * (size + 4) / 2;
    for (i = 0; i < lines.length; i++) TA.text(ctx, lines[i], x, y0 + i * (size + 4), size, color, 'center', '700');
  }

  /* ---------- idle: the start screen plays the first lock by itself ---------- */
  function idle(g, dt) {
    if (!S || !S.L) return;
    S.clock += dt;
    S.dialV += (0.08 - S.dialV) * Math.min(1, dt * 1.6); S.dial += S.dialV * dt;
    tween(dt);
    if (g.state() !== 'ready') return;
    if (S.phase === 'enter') { S.phase = 'play'; S.bannerT = 0; }
    if (!S.demo) S.demo = { path: solveFrom(S.L, S.L.start, 50000) || [], k: 0, t: 0 };
    var D = S.demo; D.t += dt;
    if (D.t > 0.9) {
      D.t = 0;
      if (D.k < D.path.length) { var m = D.path[D.k++]; S.pos[m.i] = m.to; S.pulse[m.i] = 0.3; if (m.i === 0 && m.to === S.L.N - 2) S.keyX = 0.001; }
      else { S.pos = S.L.start.slice(); S.keyX = 0; D.k = 0; D.t = -0.8; }
    }
    if (S.keyX > 0) { S.keyX += dt * 8; S.phase = 'exit'; } else S.phase = 'play';
  }

  TA.run({
    slug: 'key-slide', width: W, height: H, maxScale: 1.25,
    coach: 'Drag a bar to slide it. Keys: Q / E pick, arrows slide.',
    coachAt: 0.9625,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Locks keep coming and get harder. Each move costs charge; opening a lock pays it back, more for fewer moves.' },
      { id: 'daily', label: "Today's run", hint: 'The same 5 locks for everyone today, no charge. Beat your total moves.' }
    ],
    seedSalt: 41,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: down, move: move, up: up, key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__keySlide = {
      S: function () { return S; }, params: params, analyse: analyse, solveFrom: solveFrom, genLevel: genLevel, genJob: genJob, genStep: genStep,
      barRect: barRect, cs: cs, workerSource: workerSource,
      load: function (n, seed) { loadLevel(TA.current, genLevel(n, seed)); S.job = null; queueNext(TA.current); }, board: BOARD, buttons: BTNS, daily: DAILY_SET, starsFor: starsFor, range: range
    };
  }
})();
