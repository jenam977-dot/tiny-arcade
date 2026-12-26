/* Lamp Grid — a toggle-lights puzzle where every lamp has its own pattern.
   Tapping a lamp flips it and the lamps its pattern points at; the pattern
   is drawn on the lamp itself (plus, diagonal X, bar, corner, long cross),
   and lamps on one board can all differ. Light every lamp within the move
   limit. Later boards add 3-step lamps (off, dim, bright) and dark plates.
   Every board is made by scrambling a solved board, then a linear-algebra
   solver finds the true minimum number of taps (par): 2-step lamps form a
   system over GF(2), 3-step lamps one over GF(3); a tap count only matters
   mod 6, so the two systems are solved apart and their solution spaces are
   searched together (CRT) for the cheapest combined answer. The same solver
   runs after every tap, so a board that can no longer be finished in the
   moves left ends at once instead of making you tap it out.
   Endless: boards chain and grow; spare moves score, par clears build a
   chain multiplier and win back a heart. Today's run: five seeded boards.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var GOLD = '#FFD166', CYAN = '#35D9F2', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', PINK = '#F472B6', GREEN = '#A3E635';
  var INK = '#dfe6ff', DIM = '#7d86b3', RED = '#FF5A6E';
  var AREA = { x: 12, y: 104, w: 376, h: 456 };
  var RETRY = { x: 14, y: 578, w: 112, h: 46 };
  var DAILY_N = [2, 4, 7, 9, 12];
  var MAX_HEARTS = 3;
  /* Endless board 1 is a teaching board: failing or retrying it costs no heart */
  function practice() { return S && !S.daily && S.n === 1; }
  var ENUM_CAP = 30000;
  var DIM_LV = 0.42;

  /* ---------- patterns ---------- */
  var PATS = [
    { k: 'plus', off: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] },
    { k: 'x', off: [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]] },
    { k: 'bar', off: [[0, 0], [-1, 0], [1, 0]] },
    { k: 'bar', off: [[0, 0], [0, -1], [0, 1]] },
    { k: 'L', off: [[0, 0], [0, -1], [1, 0]] },
    { k: 'L', off: [[0, 0], [1, 0], [0, 1]] },
    { k: 'L', off: [[0, 0], [0, 1], [-1, 0]] },
    { k: 'L', off: [[0, 0], [-1, 0], [0, -1]] },
    { k: 'cross', long: true, off: [[0, 0]] }
  ];
  var KIND = {
    plus: { name: 'Plus lamp', desc: 'flips itself and the 4 lamps beside it', col: CYAN },
    x: { name: 'X lamp', desc: 'flips itself and its 4 diagonal lamps', col: PINK },
    bar: { name: 'Bar lamp', desc: 'flips itself and the 2 lamps along its bar', col: GREEN },
    L: { name: 'Corner lamp', desc: 'flips itself and the 2 lamps it points at', col: BLUE },
    cross: { name: 'Long cross', desc: 'flips its whole row and its whole column', col: VIOLET },
    tri: { name: '3-step lamps', desc: 'go off, dim, bright: each needs to reach bright', col: GOLD },
    block: { name: 'Dark plates', desc: 'hold no lamp and never flip', col: DIM }
  };
  var PAT_OF = {}; PATS.forEach(function (p, i) { (PAT_OF[p.k] = PAT_OF[p.k] || []).push(i); });

  /* ---------- level parameters ---------- */
  function params(n) {
    var sz = n <= 1 ? [3, 3] : n <= 3 ? [4, 4] : n <= 4 ? [4, 5] : n <= 6 ? [5, 5] : n <= 8 ? [5, 6] : n <= 13 ? [6, 6] : [6, 7];
    var kinds = ['plus'];
    if (n >= 2) kinds.push('x');
    if (n >= 3) kinds.push('bar');
    if (n >= 4) kinds.push('L');
    if (n >= 6) kinds.push('cross');
    var newKind = n === 2 ? 'x' : n === 3 ? 'bar' : n === 4 ? 'L' : n === 6 ? 'cross' : null;
    var blocks = n < 5 ? 0 : Math.min(5, 1 + Math.floor((n - 5) / 3));
    /* 3-step boards: every lamp goes off, dim, bright. First at 7, then every third board, later two in three */
    var tri = n === 7 || (n > 7 && n % 3 === 1) || (n >= 16 && n % 3 === 2);
    var lo = Math.min(12, 2 + Math.floor(n * 0.62)), hi = lo + (n <= 2 ? 2 : 3);
    var margin = n <= 3 ? 3 : n <= 23 ? 2 : 1;
    if (tri) margin += n <= 10 ? 2 : 1; /* 3-step boards need more taps per lamp: a little more room */
    return { n: n, cols: sz[0], rows: sz[1], kinds: kinds, newKind: newKind, blocks: blocks, tri: tri, lo: lo, hi: hi, margin: margin };
  }

  /* ---------- board building ---------- */
  function affOf(cols, rows, block, i, pat) {
    var x = i % cols, y = (i / cols) | 0, out = [], q;
    if (pat.long) {
      for (q = 0; q < cols; q++) if (!block[y * cols + q]) out.push(y * cols + q);
      for (q = 0; q < rows; q++) if (q !== y && !block[q * cols + x]) out.push(q * cols + x);
      return out;
    }
    for (q = 0; q < pat.off.length; q++) {
      var nx = x + pat.off[q][0], ny = y + pat.off[q][1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      var j = ny * cols + nx;
      if (!block[j]) out.push(j);
    }
    return out;
  }

  function buildLayout(P, rng) {
    var cols = P.cols, rows = P.rows, N = cols * rows, i;
    var block = new Uint8Array(N);
    var placed = 0, guard = 0;
    while (placed < P.blocks && guard++ < 200) {
      i = rng.int(0, N - 1);
      if (block[i]) continue;
      var x = i % cols, y = (i / cols) | 0, near = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && block[ny * cols + nx]) near++;
      }
      if (near) continue;
      block[i] = 1; placed++;
    }
    /* which kinds this board uses: up to 4, always the newest one */
    var use = P.kinds.slice();
    if (use.length > 3) {
      var keep = P.newKind ? [P.newKind] : [];
      var pool = use.filter(function (k) { return keep.indexOf(k) < 0; });
      var want = rng.int(3, Math.min(4, use.length));
      while (keep.length < want && pool.length) keep.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
      use = keep;
    }
    var lamps = [];
    for (i = 0; i < N; i++) if (!block[i]) lamps.push(i);
    var pat = new Int8Array(N), mod = new Uint8Array(N);
    for (i = 0; i < N; i++) pat[i] = -1;
    lamps.forEach(function (c) { var k = rng.pick(use); pat[c] = rng.pick(PAT_OF[k]); });
    /* the newest kind shows up at least twice; long crosses stay few */
    if (P.newKind) {
      var have = lamps.filter(function (c) { return PATS[pat[c]].k === P.newKind; }).length;
      var tries = 0;
      while (have < 2 && tries++ < 50) { var c0 = rng.pick(lamps); if (PATS[pat[c0]].k !== P.newKind) { pat[c0] = rng.pick(PAT_OF[P.newKind]); have++; } }
    }
    var crossMax = Math.max(1, Math.round(lamps.length / 9));
    var crosses = lamps.filter(function (c) { return PATS[pat[c]].long; });
    while (crosses.length > crossMax) { var cc = crosses.pop(); pat[cc] = rng.pick(PAT_OF.plus.concat(PAT_OF.x)); }
    lamps.forEach(function (c) { mod[c] = P.tri ? 3 : 2; });
    var tri = P.tri ? lamps.length : 0;
    var vi = new Int16Array(N); for (i = 0; i < N; i++) vi[i] = -1;
    lamps.forEach(function (c, v) { vi[c] = v; });
    var aff = lamps.map(function (c) { return affOf(cols, rows, block, c, PATS[pat[c]]); });
    return { n: P.n, cols: cols, rows: rows, N: N, block: block, pat: pat, mod: mod, lamps: lamps, vi: vi, aff: aff, kinds: use, tri: tri };
  }

  function goalState(L) { var s = new Uint8Array(L.N); for (var i = 0; i < L.N; i++) s[i] = L.block[i] ? 0 : L.mod[i] - 1; return s; }
  function applyPress(L, s, v, times) {
    var a = L.aff[v];
    for (var t = 0; t < (times == null ? 1 : times); t++) for (var q = 0; q < a.length; q++) { var c = a[q]; s[c] = (s[c] + 1) % L.mod[c]; }
  }
  /* the reverse of a tap: scrambling with these means tapping the same lamps solves it */
  function unpress(L, s, v, times) {
    var a = L.aff[v];
    for (var t = 0; t < times; t++) for (var q = 0; q < a.length; q++) { var c = a[q]; s[c] = (s[c] + L.mod[c] - 1) % L.mod[c]; }
  }
  function isSolved(L, s) { for (var i = 0; i < L.lamps.length; i++) { var c = L.lamps[i]; if (s[c] !== L.mod[c] - 1) return false; } return true; }

  /* ---------- the solver ---------- */
  /* one modulus: rows are the lamps of that modulus, columns are all lamps (presses) */
  function system(L, s, p) {
    var nv = L.lamps.length, rows = [], rhs = [], rowOf = {}, zc = new Uint8Array(nv), v, q;
    for (q = 0; q < L.lamps.length; q++) {
      var c = L.lamps[q];
      if (L.mod[c] !== p) continue;
      rowOf[c] = rows.length; rows.push(new Uint8Array(nv)); rhs.push(((p - 1 - s[c]) % p + p) % p);
    }
    for (v = 0; v < nv; v++) {
      var hit = 0, a = L.aff[v];
      for (q = 0; q < a.length; q++) if (L.mod[a[q]] === p) { rows[rowOf[a[q]]][v] = 1; hit = 1; }
      zc[v] = hit ? 0 : 1;
    }
    var ne = rows.length, rank = 0, piv = [], r, k;
    for (v = 0; v < nv; v++) {
      if (zc[v]) continue;
      r = rank; while (r < ne && rows[r][v] === 0) r++;
      if (r === ne) continue;
      var tmp = rows[r]; rows[r] = rows[rank]; rows[rank] = tmp;
      var tb = rhs[r]; rhs[r] = rhs[rank]; rhs[rank] = tb;
      var pr = rows[rank];
      if (pr[v] !== 1) { /* only p = 3 can have a 2 here; 2 is its own inverse */
        for (k = 0; k < nv; k++) pr[k] = (pr[k] * 2) % p;
        rhs[rank] = (rhs[rank] * 2) % p;
      }
      for (r = 0; r < ne; r++) {
        if (r === rank || !rows[r][v]) continue;
        var f = p - rows[r][v], row = rows[r];
        for (k = 0; k < nv; k++) if (pr[k]) row[k] = (row[k] + f * pr[k]) % p;
        rhs[r] = (rhs[r] + f * rhs[rank]) % p;
      }
      piv.push(v); rank++;
    }
    for (r = rank; r < ne; r++) if (rhs[r]) return null;
    var part = new Uint8Array(nv), isPiv = new Uint8Array(nv);
    for (r = 0; r < rank; r++) { part[piv[r]] = rhs[r]; isPiv[piv[r]] = 1; }
    var basis = [];
    for (v = 0; v < nv; v++) {
      if (zc[v] || isPiv[v]) continue;
      var vec = new Uint8Array(nv); vec[v] = 1;
      for (r = 0; r < rank; r++) if (rows[r][v]) vec[piv[r]] = (p - rows[r][v]) % p;
      basis.push(vec);
    }
    return { part: part, basis: basis, zc: zc };
  }
  function span(sys, p) {
    var list = [sys.part];
    for (var b = 0; b < sys.basis.length; b++) {
      var vec = sys.basis[b], out = [];
      for (var i = 0; i < list.length; i++) for (var c = 0; c < p; c++) {
        var y = new Uint8Array(vec.length), x = list[i];
        for (var k = 0; k < vec.length; k++) y[k] = (x[k] + c * vec[k]) % p;
        out.push(y);
      }
      list = out;
    }
    return list;
  }
  /* taps on one lamp that leave a = taps mod 2 and b = taps mod 3 */
  var TAPS = [[0, 4, 2], [3, 1, 5]];
  var FREE_A = [0, 1, 0], FREE_B = [0, 1];
  function solve(L, s) {
    var s2 = system(L, s, 2), s3 = system(L, s, 3);
    if (!s2 || !s3) return null;
    var size = Math.pow(2, s2.basis.length) * Math.pow(3, s3.basis.length);
    if (size > ENUM_CAP) return { big: true, size: size };
    var A = span(s2, 2), B = span(s3, 3), nv = L.lamps.length;
    var best = 1e9, bi = 0, bj = 0, v, cost;
    for (var i = 0; i < A.length; i++) {
      var a = A[i];
      for (var j = 0; j < B.length; j++) {
        var b = B[j]; cost = 0;
        for (v = 0; v < nv && cost < best; v++) {
          if (s2.zc[v]) cost += TAPS[FREE_A[b[v]]][b[v]];
          else if (s3.zc[v]) cost += TAPS[a[v]][FREE_B[a[v]]];
          else cost += TAPS[a[v]][b[v]];
        }
        if (cost < best) { best = cost; bi = i; bj = j; }
      }
    }
    var x = new Uint8Array(nv), aa = A[bi], bb = B[bj];
    for (v = 0; v < nv; v++) {
      var av = aa[v], bv = bb[v];
      if (s2.zc[v]) av = FREE_A[bv]; else if (s3.zc[v]) bv = FREE_B[av];
      x[v] = TAPS[av][bv];
    }
    return { cost: best, x: x, size: size };
  }

  function makeBoard(n, rng, Pover) {
    var P = Pover || params(n), fallback = null;
    for (var tries = 0; tries < 260; tries++) {
      var L = buildLayout(P, rng);
      var s = goalState(L), nv = L.lamps.length;
      var k = P.tri ? rng.int(Math.round(P.lo * 0.7), Math.round(P.hi * 0.8)) : rng.int(P.lo, P.hi + 1), order = [];
      for (var v = 0; v < nv; v++) order.push(v);
      for (var q = 0; q < k && q < nv; q++) {
        var w = q + Math.floor(rng() * (nv - q)), tmp = order[q]; order[q] = order[w]; order[w] = tmp;
        unpress(L, s, order[q], P.tri && rng() < 0.35 ? 2 : 1);
      }
      if (isSolved(L, s)) continue;
      var r = solve(L, s);
      if (!r || r.big) continue;
      var ok = r.cost >= P.lo && r.cost <= P.hi;
      var lit = 0; for (q = 0; q < nv; q++) if (s[L.lamps[q]] === L.mod[L.lamps[q]] - 1) lit++;
      if (lit > nv * 0.72) ok = false; /* not a board that is nearly done already */
      L.start = s; L.par = r.cost; L.sol = r.x; L.limit = r.cost + P.margin; L.P = P; L.tries = tries + 1;
      if (ok) return L;
      if (r.cost >= Math.max(1, P.lo - 2) && (!fallback || Math.abs(r.cost - P.lo) < Math.abs(fallback.par - P.lo))) fallback = L;
    }
    return fallback || makeBoard(Math.max(1, n - 1), rng);
  }

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    S = {
      daily: g.mode === 'daily', di: 0, n: 1, hearts: MAX_HEARTS, chain: 0, bestChain: 0,
      cleared: 0, parClears: 0, taps: 0, flips: 0, seen: {}, scores: [],
      L: null, s: null, used: 0, movesLeft: 0, phase: 'intro', phaseT: 0, vt: 0,
      hover: -1, hold: -1, cursor: -1, kbd: false, retryDown: false,
      hints: [], fails: 0, pc: null, banner: '', bannerSub: '', bannerT: 0, info: null, notes: [],
      pend: [], wave: null, heartFx: 0, chainFx: 0, shakeMoves: 0, tally: 0, clearPts: 0, lastTap: -1
    };
    S.n = S.daily ? DAILY_N[0] : 1;
    setBoard(g, makeBoard(S.n, g.rng), true);
  }

  function level(L, c, v) { return L.mod[c] === 3 ? (v === 0 ? 0 : v === 1 ? DIM_LV : 1) : v; }

  function setBoard(g, L, fresh) {
    S.L = L;
    S.s = L.start.slice();
    S.used = 0; S.movesLeft = L.limit; S.pc = new Uint8Array(L.lamps.length);
    S.hints = []; S.fails = 0; S.wave = null; S.pend.length = 0; S.hover = -1; S.hold = -1;
    S.ts = Math.min(AREA.w / L.cols, AREA.h / L.rows, 100);
    S.ox = AREA.x + (AREA.w - S.ts * L.cols) / 2;
    S.oy = AREA.y + (AREA.h - S.ts * L.rows) / 2;
    S.r = S.ts * 0.35;
    S.lf = new Float32Array(L.N); S.lt = new Float32Array(L.N); S.t0 = new Float32Array(L.N); S.pop = new Float32Array(L.N);
    for (var i = 0; i < L.N; i++) {
      var lv = L.block[i] ? 0 : level(L, i, S.s[i]);
      var d = TA.dist((i % L.cols), (i / L.cols) | 0, (L.cols - 1) / 2, (L.rows - 1) / 2);
      S.lf[i] = 0; S.lt[i] = lv; S.t0[i] = S.vt + 0.05 + d * 0.06; S.pop[i] = 0;
    }
    S.cursor = L.lamps[Math.floor(L.lamps.length / 2)];
    /* what is new on this board */
    var fresh2 = [];
    L.kinds.forEach(function (k) { if (!S.seen[k]) { fresh2.push(k); S.seen[k] = 1; } });
    if (L.tri && !S.seen.tri) { fresh2.push('tri'); S.seen.tri = 1; }
    var nb = 0; for (i = 0; i < L.N; i++) nb += L.block[i];
    if (nb && !S.seen.block) { fresh2.push('block'); S.seen.block = 1; }
    S.info = fresh2.length ? fresh2 : null;
    S.phase = 'intro'; S.phaseT = 0; S.bannerT = S.info && S.info.length && !(S.info.length === 1 && S.info[0] === 'plus') ? 1.7 : 1.15;
    S.banner = S.daily ? 'Board ' + (S.di + 1) + ' of 5' : 'Board ' + S.n;
    var news = fresh2.filter(function (k) { return k !== 'plus'; });
    S.bannerSub = news.length ? 'New: ' + news.map(function (k) { return KIND[k].name; }).join(', ') : 'Par ' + L.par + '  ·  ' + L.limit + ' moves';
    if (!S.daily && S.n === 1 && !news.length) S.bannerSub = 'Practice board: no hearts at risk';
    g.stat('board', S.daily ? (S.di + 1) + '/5' : S.n);
    g.stat('moves', S.movesLeft);
  }

  /* ---------- geometry ---------- */
  function cellXY(i) { var L = S.L; return { x: S.ox + (i % L.cols + 0.5) * S.ts, y: S.oy + (((i / L.cols) | 0) + 0.5) * S.ts }; }
  function cellAt(x, y) {
    var L = S.L, cx = Math.floor((x - S.ox) / S.ts), cy = Math.floor((y - S.oy) / S.ts);
    if (cx < 0 || cy < 0 || cx >= L.cols || cy >= L.rows) return -1;
    return cy * L.cols + cx;
  }
  function lampAt(x, y) { var i = cellAt(x, y); return i >= 0 && !S.L.block[i] ? i : -1; }
  function inRetry(p) { return p.x >= RETRY.x - 4 && p.x <= RETRY.x + RETRY.w + 4 && p.y >= RETRY.y - 6 && p.y <= RETRY.y + RETRY.h + 6; }
  function canRetry() { return S && (S.phase === 'play' || S.phase === 'intro') && S.used > 0 && (S.hearts > 1 || practice()); }

  /* ---------- sound ---------- */
  function chime(up, k, at, tri) {
    var f = up ? TA.note(2 + k, 523) : TA.note(Math.max(0, 4 - k), 262);
    TA.tone({ f: f, d: up ? 0.42 : 0.26, type: 'sine', v: up ? 0.11 : 0.08, at: at });
    TA.tone({ f: f * (tri ? 1.5 : 2.01), d: 0.16, type: 'triangle', v: 0.035, at: at + 0.005 });
  }
  function sndClear(par) {
    [0, 2, 4, 7, 9, 12].forEach(function (s, i) {
      TA.tone({ f: TA.note(s, 392), d: 0.55, type: 'sine', v: 0.12, at: i * 0.075 });
      TA.tone({ f: TA.note(s + 2, 784), d: 0.25, type: 'triangle', v: 0.04, at: i * 0.075 + 0.03 });
    });
    TA.tone({ noise: true, f: 2400, f2: 7000, d: 0.7, v: 0.05, hp: true });
    if (par) setTimeout(function () { TA.sfx('win'); }, 380);
  }
  function sndFail() { TA.tone({ f: 330, f2: 110, d: 0.5, type: 'sine', v: 0.18 }); TA.tone({ f: 247, f2: 82, d: 0.5, type: 'triangle', v: 0.08, at: 0.08 }); TA.sfx('hurt'); }

  /* ---------- tapping a lamp ---------- */
  function displayLevel(i) {
    var k = C((S.vt - S.t0[i]) / 0.2, 0, 1);
    return TA.lerp(S.lf[i], S.lt[i], TA.ease(k));
  }
  function press(g, i) {
    if (!S || g.state() !== 'play') return false;
    if (!(S.phase === 'play' || (S.phase === 'intro' && S.phaseT > 0.25))) return false;
    var L = S.L, v = i >= 0 ? L.vi[i] : -1;
    if (v < 0) return false;
    if (S.phase === 'intro') { S.phase = 'play'; S.bannerT = Math.min(S.bannerT, 0.22); }
    var a = L.aff[v].slice(), p0 = cellXY(i), ix = i % L.cols, iy = (i / L.cols) | 0;
    a.sort(function (p, q) { return (Math.abs(p % L.cols - ix) + Math.abs(((p / L.cols) | 0) - iy)) - (Math.abs(q % L.cols - ix) + Math.abs(((q / L.cols) | 0) - iy)); });
    S.used++; S.movesLeft--; S.taps++; S.flips += a.length; S.pc[v]++; S.lastTap = i;
    var ups = 0;
    for (var q = 0; q < a.length; q++) {
      var c = a[q], before = S.s[c], after = (before + 1) % L.mod[c];
      var dd = Math.abs(c % L.cols - ix) + Math.abs(((c / L.cols) | 0) - iy), delay = dd * 0.05;
      S.lf[c] = displayLevel(c); S.s[c] = after; S.lt[c] = level(L, c, after); S.t0[c] = S.vt + delay;
      var up = after !== 0;
      if (up) ups++;
      S.pend.push({ t: S.vt + delay, c: c, up: up, full: after === L.mod[c] - 1 });
      if (q < 8) chime(up, q, delay, L.mod[c] === 3);
    }
    g.sfx('click');
    g.fx.ring(p0.x, p0.y, '#ffffff', S.ts * 0.7, 0.3);
    S.pop[i] = 1;
    g.buzz(8);
    g.stat('moves', S.movesLeft);
    if (isSolved(L, S.s)) { startClear(g); return true; }
    var r = solve(L, S.s);
    if (!r || r.big || r.cost > S.movesLeft) { startFail(g, S.movesLeft <= 0 ? 'moves' : 'reach', r); return true; }
    if (S.movesLeft <= 2) { g.sfx('tick'); S.shakeMoves = 1; }
    if (ups >= 4 && a.length >= 5) note(ups + ' lamps up', GOLD);
    return true;
  }

  function note(str, col) { S.notes.push({ str: str, col: col, t: 1.5 }); if (S.notes.length > 2) S.notes.shift(); }

  function litCount() { var L = S.L, n = 0; for (var q = 0; q < L.lamps.length; q++) if (S.s[L.lamps[q]] === L.mod[L.lamps[q]] - 1) n++; return n; }

  function startClear(g) {
    var L = S.L, spare = S.movesLeft, par = S.used <= L.par;
    S.phase = 'clear'; S.phaseT = 0; S.notes.length = 0;
    if (par) {
      S.chain++; S.parClears++;
      if (S.hearts < MAX_HEARTS) { S.hearts++; S.heartFx = 1; }
    } else S.chain = 0;
    S.bestChain = Math.max(S.bestChain, S.chain);
    var mult = par ? Math.min(5, S.chain) : 1;
    var pts = (100 + 20 * (S.n - 1) + 30 * spare + (par ? 100 : 0)) * mult;
    S.clearPts = pts; S.tally = 0; S.cleared++; S.scores.push(pts);
    if (mult > 1) S.chainFx = 1;
    S.banner = par ? (S.fails ? 'Par, second try!' : 'Par!') : spare ? 'All lit!' : 'Just in time!';
    S.bannerSub = S.used + ' taps' + (par ? ' = par' : ', par ' + L.par) + '   +' + pts + (mult > 1 ? '  (chain x' + mult + ')' : '');
    S.bannerT = 2.3;
    var p0 = cellXY(S.lastTap);
    S.wave = { x: S.lastTap % L.cols, y: (S.lastTap / L.cols) | 0, t0: S.vt + 0.12 };
    g.fx.flash(GOLD, 0.22);
    g.fx.ring(p0.x, p0.y, GOLD, 260, 0.8);
    g.fx.ring(p0.x, p0.y, '#ffffff', 170, 0.55);
    for (var k = 0; k < 6; k++) { var c = cellXY(L.lamps[Math.floor(Math.random() * L.lamps.length)]); g.fx.burst(c.x, c.y, k % 2 ? '#fff3c4' : GOLD, 10, 170, 2.6, 0.8); }
    if (par) g.fx.text(W / 2, S.oy - 6, mult > 1 ? 'PAR CHAIN x' + mult : 'PAR', PINK, 24);
    g.fx.shake(3, 0.2);
    sndClear(par);
    g.buzz(30);
  }

  function startFail(g, why, r) {
    var L = S.L;
    S.phase = 'fail'; S.phaseT = 0; S.notes.length = 0;
    var free = practice();
    if (!free) { S.hearts--; S.heartFx = -1; }
    S.fails++; S.chain = 0;
    S.banner = why === 'retry' ? 'Board reset' : why === 'reach' ? 'Out of reach' : 'Out of moves';
    S.bannerSub = why === 'reach' && r && !r.big ? 'Finishing now needs ' + r.cost + ', only ' + S.movesLeft + ' left' :
      why === 'retry' ? (free ? 'Free on the practice board' : 'Cost one heart') : litCount() + ' of ' + L.lamps.length + ' lamps lit';
    if (free && why !== 'retry') S.bannerSub = (why === 'reach' && r && !r.big ? 'Needs ' + r.cost + ', only ' + S.movesLeft + ' left' : litCount() + ' of ' + L.lamps.length + ' lit') + ' · no heart lost';
    S.bannerT = 1.8;
    if (free) { TA.tone({ f: 392, f2: 330, d: 0.3, type: 'sine', v: 0.12 }); g.fx.shake(3, 0.2); g.buzz(25); return; }
    for (var q = 0; q < L.lamps.length; q++) { var c = L.lamps[q]; S.pop[c] = Math.max(S.pop[c], 0.5 * Math.random()); }
    g.fx.shake(6, 0.3);
    g.fx.flash(RED, 0.16);
    sndFail(); g.buzz(60);
  }

  function retryBoard(g) {
    var L = S.L;
    for (var i = 0; i < L.N; i++) {
      if (L.block[i]) continue;
      S.lf[i] = displayLevel(i); S.lt[i] = level(L, i, L.start[i]); S.t0[i] = S.vt + 0.04 * ((i % L.cols) + ((i / L.cols) | 0));
    }
    S.s = L.start.slice(); S.used = 0; S.movesLeft = L.limit; S.pc = new Uint8Array(L.lamps.length);
    /* one more lamp of the solver's best answer lights up as a hint */
    var cand = [];
    for (var v = 0; v < L.lamps.length; v++) if (L.sol[v] > 0 && S.hints.indexOf(v) < 0) cand.push(v);
    /* each failed try rings about a third more of the lamps in a best answer */
    var tot = 0; for (v = 0; v < L.lamps.length; v++) if (L.sol[v] > 0) tot++;
    var add = Math.max(1, Math.ceil(tot / 3));
    for (var h = 0; h < add && cand.length; h++) S.hints.push(cand.splice(Math.floor(Math.random() * cand.length), 1)[0]);
    if (add) g.sfx('power');
    S.phase = 'intro'; S.phaseT = 0; S.bannerT = 1.5;
    S.banner = 'Try again';
    S.bannerSub = S.hints.length ? 'Ringed lamps are part of a best answer' : 'Same board, full moves';
    g.stat('moves', S.movesLeft);
  }

  function doRetry(g) {
    if (!canRetry()) { if (S && S.used > 0 && S.hearts <= 1) { note('Last heart: no retries left', RED); g.sfx('miss'); } return; }
    startFail(g, 'retry');
  }

  function nextBoard(g) {
    if (S.daily) { S.di++; S.n = DAILY_N[S.di]; } else S.n++;
    setBoard(g, makeBoard(S.n, g.rng));
  }

  function endRun(g) {
    S.phase = 'done';
    var bonus = 0;
    if (S.daily && S.hearts > 0) { bonus = S.hearts * 150; g.addScore(bonus); }
    var stats = [['Boards lit', S.cleared + (S.daily ? ' / 5' : '')], ['Par clears', S.parClears], ['Best chain', 'x' + Math.max(1, S.bestChain)], ['Taps', S.taps]];
    if (S.daily && bonus) stats.push(['Hearts bonus', '+' + bonus]);
    g.over({
      title: S.daily ? (S.cleared === 5 ? 'All five lit!' : "Today's run done") : 'Lights out',
      message: S.daily ? 'Same five boards for everyone today. Come back tomorrow for new ones.' :
        'Reached board ' + S.n + '. Every board was solved before you saw it, and par is the true fewest taps.',
      stats: stats, delay: 500
    });
  }

  /* ---------- update ---------- */
  function animate(g, dt) {
    S.vt += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.heartFx > 0) S.heartFx = Math.max(0, S.heartFx - dt * 1.5); else if (S.heartFx < 0) S.heartFx = Math.min(0, S.heartFx + dt * 1.5);
    if (S.chainFx > 0) S.chainFx = Math.max(0, S.chainFx - dt * 1.2);
    if (S.shakeMoves > 0) S.shakeMoves = Math.max(0, S.shakeMoves - dt * 3);
    var L = S.L;
    for (var i = 0; i < L.N; i++) if (S.pop[i] > 0) S.pop[i] = Math.max(0, S.pop[i] - dt * 3.2);
    for (i = S.pend.length - 1; i >= 0; i--) {
      var e = S.pend[i];
      if (S.vt < e.t) continue;
      S.pend.splice(i, 1);
      var p = cellXY(e.c);
      S.pop[e.c] = 1;
      if (e.up) g.fx.burst(p.x, p.y, e.full ? GOLD : '#ffe29a', e.full ? 7 : 4, 120, 2.2, 0.5);
      else g.fx.burst(p.x, p.y, BLUE, 3, 70, 1.8, 0.4);
    }
    for (i = S.notes.length - 1; i >= 0; i--) { S.notes[i].t -= dt; if (S.notes[i].t <= 0) S.notes.splice(i, 1); }
  }

  function update(g, dt) {
    animate(g, dt);
    S.phaseT += dt;
    if (S.phase === 'intro') {
      if (S.phaseT > 1.0) S.phase = 'play';
    } else if (S.phase === 'clear') {
      var want = Math.floor(S.clearPts * C((S.phaseT - 0.45) / 0.9, 0, 1));
      if (want > S.tally) {
        var before = Math.floor(S.tally / 50);
        g.addScore(want - S.tally); S.tally = want;
        if (Math.floor(want / 50) > before) g.sfx('coin', Math.min(10, Math.floor(want / 50)));
      }
      if (S.phaseT > 2.2) {
        if (S.tally < S.clearPts) { g.addScore(S.clearPts - S.tally); S.tally = S.clearPts; }
        if (S.daily && S.di >= DAILY_N.length - 1) endRun(g);
        else nextBoard(g);
      }
    } else if (S.phase === 'fail') {
      if (S.phaseT > 1.7) {
        if (S.hearts > 0) retryBoard(g);
        else endRun(g);
      }
    }
  }

  /* ---------- drawing ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.28, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.6; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    var op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * (a == null ? 0.5 : a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
  }

  var spr = { r: 0 };
  function sprites(r) {
    var R = Math.max(6, Math.round(r));
    if (spr.r === R) return spr;
    var sz = R * 2 + 4, k = 2;
    function mk(fn) {
      var c = document.createElement('canvas'); c.width = c.height = sz * k;
      var x = c.getContext('2d'); x.scale(k, k); fn(x, sz / 2); return c;
    }
    spr.off = mk(function (x, m) {
      var gr = x.createRadialGradient(m - R * 0.3, m - R * 0.35, R * 0.1, m, m, R);
      gr.addColorStop(0, '#2b3254'); gr.addColorStop(1, '#0f1326');
      x.fillStyle = gr; x.beginPath(); x.arc(m, m, R, 0, TAU); x.fill();
      x.lineWidth = 1.6; x.strokeStyle = 'rgba(125,145,230,0.4)'; x.stroke();
    });
    spr.lit = mk(function (x, m) {
      var gr = x.createRadialGradient(m - R * 0.25, m - R * 0.3, R * 0.05, m, m, R);
      gr.addColorStop(0, '#fffcef'); gr.addColorStop(0.32, '#ffe597'); gr.addColorStop(0.78, GOLD); gr.addColorStop(1, '#db8f2a');
      x.fillStyle = gr; x.beginPath(); x.arc(m, m, R, 0, TAU); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.55)';
      x.beginPath(); x.ellipse(m - R * 0.32, m - R * 0.4, R * 0.26, R * 0.14, -0.6, 0, TAU); x.fill();
    });
    spr.dim = mk(function (x, m) {
      var gr = x.createRadialGradient(m - R * 0.25, m - R * 0.3, R * 0.05, m, m, R);
      gr.addColorStop(0, '#e9b45a'); gr.addColorStop(0.5, '#b97a2a'); gr.addColorStop(1, '#5c3713');
      x.fillStyle = gr; x.beginPath(); x.arc(m, m, R, 0, TAU); x.fill();
      x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,209,102,0.45)'; x.stroke();
    });
    var hs = Math.ceil(R * 2.6) * 2 + 4;
    spr.halo = document.createElement('canvas'); spr.halo.width = spr.halo.height = hs;
    var hx = spr.halo.getContext('2d'), hg = hx.createRadialGradient(hs / 2, hs / 2, R * 0.6, hs / 2, hs / 2, hs / 2);
    hg.addColorStop(0, 'rgba(255,209,102,0.55)'); hg.addColorStop(0.45, 'rgba(255,190,80,0.18)'); hg.addColorStop(1, 'rgba(255,170,60,0)');
    hx.fillStyle = hg; hx.fillRect(0, 0, hs, hs);
    spr.hs = hs; spr.sz = sz; spr.r = R; spr.glyph = {};
    return spr;
  }
  /* glyphs are drawn once per pattern and ink, then stamped */
  function glyphSprite(pi, ink) {
    var s = spr, key = pi + '_' + ink;
    if (s.glyph[key]) return s.glyph[key];
    var R = s.r, gs = Math.ceil(R * 1.6) * 2, k = 2;
    var c = document.createElement('canvas'); c.width = c.height = gs * k;
    var x = c.getContext('2d'); x.scale(k, k);
    drawGlyph(x, PATS[pi], gs / 2, gs / 2, R, ink === 0 ? 1 : ink === 1 ? 0.45 : 0);
    s.glyph[key] = c; c.gs = gs;
    return c;
  }

  var bgCanvas = null;
  function drawBg(ctx) {
    if (!bgCanvas) {
      bgCanvas = document.createElement('canvas'); bgCanvas.width = W * 2; bgCanvas.height = H * 2;
      var b = bgCanvas.getContext('2d'); b.scale(2, 2);
      var gr = b.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#141a2e'); gr.addColorStop(0.5, '#0c0f1c'); gr.addColorStop(1, '#080A12');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      var rg = b.createRadialGradient(W / 2, 330, 20, W / 2, 330, 300);
      rg.addColorStop(0, 'rgba(139,92,246,0.16)'); rg.addColorStop(1, 'rgba(139,92,246,0)');
      b.fillStyle = rg; b.fillRect(0, 0, W, H);
      var r = TA.rng(77);
      for (var i = 0; i < 70; i++) {
        b.globalAlpha = 0.15 + r() * 0.4; b.fillStyle = r() < 0.2 ? GOLD : '#cfd8ff';
        b.beginPath(); b.arc(r() * W, r() * H, 0.4 + r() * 1.1, 0, TAU); b.fill();
      }
      b.globalAlpha = 1;
    }
    ctx.drawImage(bgCanvas, 0, 0, W, H);
  }

  function drawGlyph(ctx, pat, cx, cy, r, b) {
    var d = r * 0.44, rd = Math.max(1.7, r * 0.1);
    var ink = b > 0.62 ? 'rgba(84,46,0,0.92)' : b > 0.3 ? 'rgba(255,248,226,0.96)' : 'rgba(190,206,255,0.92)';
    ctx.fillStyle = ink; ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.26;
    for (var gy = -1; gy <= 1; gy++) for (var gx = -1; gx <= 1; gx++) { ctx.beginPath(); ctx.arc(cx + gx * d, cy + gy * d, rd * 0.55, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.4, rd * 0.85); ctx.lineCap = 'round';
    if (pat.long) {
      var e = d * 1.45, h = rd * 1.3;
      ctx.beginPath(); ctx.moveTo(cx - e, cy); ctx.lineTo(cx + e, cy); ctx.moveTo(cx, cy - e); ctx.lineTo(cx, cy + e); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + e, cy); ctx.lineTo(cx + e - h, cy - h); ctx.lineTo(cx + e - h, cy + h); ctx.closePath();
      ctx.moveTo(cx - e, cy); ctx.lineTo(cx - e + h, cy - h); ctx.lineTo(cx - e + h, cy + h); ctx.closePath();
      ctx.moveTo(cx, cy + e); ctx.lineTo(cx - h, cy + e - h); ctx.lineTo(cx + h, cy + e - h); ctx.closePath();
      ctx.moveTo(cx, cy - e); ctx.lineTo(cx - h, cy - e + h); ctx.lineTo(cx + h, cy - e + h); ctx.closePath();
      ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, rd * 1.3, 0, TAU); ctx.fill();
      return;
    }
    ctx.beginPath();
    for (var q = 1; q < pat.off.length; q++) { ctx.moveTo(cx, cy); ctx.lineTo(cx + pat.off[q][0] * d, cy + pat.off[q][1] * d); }
    ctx.stroke();
    for (q = 0; q < pat.off.length; q++) {
      ctx.beginPath(); ctx.arc(cx + pat.off[q][0] * d, cy + pat.off[q][1] * d, q === 0 ? rd * 1.3 : rd, 0, TAU); ctx.fill();
    }
  }

  function previewTarget() {
    if (!S || !(S.phase === 'play' || S.phase === 'intro')) return -1;
    var i = S.kbd ? S.cursor : S.hold >= 0 ? S.hold : S.hover;
    return i >= 0 && i < S.L.N && !S.L.block[i] ? i : -1;
  }

  /* the still parts of a board (sky, panel, tiles, wires, plates) are drawn once per board */
  var layer = null, layerFor = null;
  function boardLayer() {
    if (layerFor === S.L && layer) return layer;
    if (!layer) { layer = document.createElement('canvas'); layer.width = W * 2; layer.height = H * 2; }
    var ctx = layer.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBg(ctx);
    drawStill(ctx);
    layerFor = S.L;
    return layer;
  }
  function drawStill(ctx) {
    var L = S.L, ts = S.ts, r = S.r, i, q, p;
    var bw = L.cols * ts, bh = L.rows * ts;
    /* board panel */
    ctx.fillStyle = 'rgba(17,21,34,0.72)';
    TA.rrect(ctx, S.ox - 6, S.oy - 6, bw + 12, bh + 12, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    /* string-light wires along each row */
    ctx.strokeStyle = 'rgba(139,92,246,0.32)'; ctx.lineWidth = 1.5;
    for (var y = 0; y < L.rows; y++) {
      var yy = S.oy + (y + 0.5) * ts - r * 0.95;
      ctx.beginPath(); ctx.moveTo(S.ox - 2, yy - ts * 0.08);
      for (var x = 0; x < L.cols; x++) {
        var x1 = S.ox + (x + 1) * ts;
        ctx.quadraticCurveTo(S.ox + (x + 0.5) * ts, yy + ts * 0.16, x1, yy - ts * 0.08);
      }
      ctx.stroke();
    }
    for (i = 0; i < L.N; i++) {
      p = cellXY(i);
      if (L.block[i]) {
        ctx.fillStyle = '#07090f';
        TA.rrect(ctx, p.x - ts * 0.42, p.y - ts * 0.42, ts * 0.84, ts * 0.84, 10); ctx.fill();
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(125,134,179,0.18)'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (q = -4; q <= 4; q++) { ctx.moveTo(p.x + q * ts * 0.16 - ts * 0.5, p.y + ts * 0.5); ctx.lineTo(p.x + q * ts * 0.16 + ts * 0.5, p.y - ts * 0.5); }
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = 'rgba(125,134,179,0.3)'; ctx.lineWidth = 1.5;
        TA.rrect(ctx, p.x - ts * 0.42, p.y - ts * 0.42, ts * 0.84, ts * 0.84, 10); ctx.stroke();
        continue;
      }
      ctx.fillStyle = 'rgba(77,141,255,0.05)';
      TA.rrect(ctx, p.x - ts * 0.44, p.y - ts * 0.44, ts * 0.88, ts * 0.88, 12); ctx.fill();
      ctx.fillStyle = '#2a3150';
      TA.rrect(ctx, p.x - r * 0.28, p.y - r * 1.12, r * 0.56, r * 0.3, 3); ctx.fill();
    }
  }

  function draw(g, ctx) {
    if (!S || !S.L) { drawBg(ctx); return; }
    ctx.drawImage(boardLayer(), 0, 0, W, H);
    var L = S.L, ts = S.ts, r = S.r, i, q, p;
    var tgt = previewTarget(), tv = tgt >= 0 ? L.vi[tgt] : -1;
    var affSet = null;
    if (tv >= 0) { affSet = {}; for (q = 0; q < L.aff[tv].length; q++) affSet[L.aff[tv][q]] = 1; }
    /* preview: the lines a tap would send out */
    if (tv >= 0) {
      var c0 = cellXY(tgt);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (q = 0; q < L.aff[tv].length; q++) { p = cellXY(L.aff[tv][q]); ctx.moveTo(c0.x, c0.y); ctx.lineTo(p.x, p.y); }
      ctx.stroke(); ctx.restore();
    }
    var wave = S.wave;
    for (i = 0; i < L.N; i++) {
      if (L.block[i]) continue;
      p = cellXY(i);
      var b = displayLevel(i), pop = S.pop[i], sc = 1 + 0.16 * Math.sin(pop * Math.PI) * (pop > 0 ? 1 : 0);
      var extra = 0;
      if (wave) {
        var wd = Math.abs(i % L.cols - wave.x) + Math.abs(((i / L.cols) | 0) - wave.y);
        var wt = S.vt - (wave.t0 + wd * 0.07);
        if (wt > 0 && wt < 0.5) { extra = Math.sin(wt / 0.5 * Math.PI); sc += 0.14 * extra; }
      }
      if (S.phase === 'fail') b *= 0.55 + 0.45 * Math.abs(Math.sin(S.vt * 22 + i));
      var rr = r * sc, s = sprites(r), d = s.sz * (rr / s.r);
      if (b > 0.02) {
        var hd = s.hs * (rr / s.r) * (1 + extra * 0.3);
        ctx.globalAlpha = C(b * 0.9 + extra * 0.4, 0, 1);
        ctx.drawImage(s.halo, p.x - hd / 2, p.y - hd / 2, hd, hd);
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(s.off, p.x - d / 2, p.y - d / 2, d, d);
      if (L.mod[i] === 3 && b > 0.01) {
        ctx.globalAlpha = C(b / DIM_LV, 0, 1); ctx.drawImage(s.dim, p.x - d / 2, p.y - d / 2, d, d);
        if (b > DIM_LV) { ctx.globalAlpha = C((b - DIM_LV) / (1 - DIM_LV), 0, 1); ctx.drawImage(s.lit, p.x - d / 2, p.y - d / 2, d, d); }
        ctx.globalAlpha = 1;
      } else if (b > 0.01) { ctx.globalAlpha = C(b, 0, 1); ctx.drawImage(s.lit, p.x - d / 2, p.y - d / 2, d, d); ctx.globalAlpha = 1; }
      /* 3-step lamps wear a two-part ring */
      if (L.mod[i] === 3) {
        var st = S.s[i], ra = rr + Math.max(3, r * 0.14), gap = 0.32;
        ctx.lineWidth = Math.max(2.4, r * 0.12); ctx.lineCap = 'round';
        for (q = 0; q < 2; q++) {
          var a0 = q === 0 ? Math.PI / 2 + gap : -Math.PI / 2 + gap, a1 = a0 + Math.PI - 2 * gap;
          var on = st > q;
          ctx.strokeStyle = on ? GOLD : 'rgba(139,92,246,0.75)';
          ctx.beginPath(); ctx.arc(p.x, p.y, ra, a0, a1); ctx.stroke();
        }
      }
      var gl = glyphSprite(L.pat[i], b > 0.62 ? 0 : b > 0.3 ? 1 : 2), gd = gl.gs * (rr / s.r);
      ctx.drawImage(gl, p.x - gd / 2, p.y - gd / 2, gd, gd);
      /* preview outline: gold = gets brighter, blue = goes dark */
      if (affSet && affSet[i]) {
        var nxt = (S.s[i] + 1) % L.mod[i], upc = nxt !== 0;
        ctx.strokeStyle = i === tgt ? '#ffffff' : upc ? GOLD : BLUE;
        ctx.lineWidth = i === tgt ? 3 : 2.5;
        ctx.globalAlpha = 0.65 + 0.3 * Math.sin(S.vt * 6);
        TA.rrect(ctx, p.x - ts * 0.45, p.y - ts * 0.45, ts * 0.9, ts * 0.9, 12); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    /* hints after a failed try */
    for (q = 0; q < S.hints.length; q++) {
      var hv = S.hints[q], hc = L.lamps[hv], hp = cellXY(hc), done = S.pc[hv] >= L.sol[hv];
      var pr = r * 1.32 + Math.sin(S.vt * 4 + q) * 2.2;
      ctx.save();
      ctx.strokeStyle = CYAN; ctx.lineWidth = 2.5; ctx.globalAlpha = done ? 0.3 : 0.95;
      if (ctx.setLineDash) ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -S.vt * 12;
      ctx.beginPath(); ctx.arc(hp.x, hp.y, pr, 0, TAU); ctx.stroke();
      ctx.restore();
      if (!done) glow(ctx, hp.x, hp.y, r * 1.6, CYAN, 0.25);
      if (L.sol[hv] > 1 && !done) {
        ctx.fillStyle = 'rgba(8,10,18,0.85)'; ctx.beginPath(); ctx.arc(hp.x + r * 0.95, hp.y - r * 0.95, 10, 0, TAU); ctx.fill();
        TA.text(ctx, 'x' + L.sol[hv], hp.x + r * 0.95, hp.y - r * 0.95 + 1, 11, CYAN, 'center', '900');
      }
    }
    /* keyboard cursor */
    if (S.kbd && S.cursor >= 0 && (S.phase === 'play' || S.phase === 'intro')) {
      p = cellXY(S.cursor);
      ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      if (ctx.setLineDash) ctx.setLineDash([6, 5]);
      TA.rrect(ctx, p.x - ts * 0.49, p.y - ts * 0.49, ts * 0.98, ts * 0.98, 14); ctx.stroke();
      ctx.restore();
    }
  }

  function heart(ctx, x, y, s, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }
  }

  function drawTop(g, ctx) {
    if (!S || !S.L) return;
    var L = S.L;
    /* top bar */
    ctx.fillStyle = 'rgba(17,21,34,0.85)';
    TA.rrect(ctx, 10, 10, W - 20, 78, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(77,141,255,0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
    TA.text(ctx, 'BOARD', 46, 30, 11, DIM, 'center', '800');
    TA.text(ctx, S.daily ? (S.di + 1) + '/5' : String(S.n), 46, 56, 26, INK, 'center', '900');
    var low = S.movesLeft <= 2 && S.phase !== 'clear';
    var mc = S.movesLeft <= 0 && S.phase !== 'clear' ? RED : low ? '#ffb4a8' : '#ffffff';
    var mj = S.shakeMoves * Math.sin(S.vt * 60) * 3;
    TA.text(ctx, 'MOVES LEFT', W / 2, 26, 11, DIM, 'center', '800');
    TA.text(ctx, String(Math.max(0, S.movesLeft)), W / 2 + mj, 52, 34, mc, 'center', '900');
    /* move pips: the gold tick marks par */
    var n = L.limit, pw = Math.min(14, 150 / n), gap = Math.min(4, pw * 0.3), tot = n * pw, x0 = W / 2 - tot / 2 - 10;
    for (var k = 0; k < n; k++) {
      ctx.fillStyle = k < S.used ? 'rgba(125,134,179,0.25)' : k < L.par ? CYAN : 'rgba(53,217,242,0.45)';
      TA.rrect(ctx, x0 + k * pw, 74, pw - gap, 6, 3); ctx.fill();
    }
    var px = x0 + L.par * pw - gap / 2;
    ctx.fillStyle = GOLD; ctx.fillRect(px - 1, 70, 2, 14);
    TA.text(ctx, 'par ' + L.par, x0 + tot + 4, 77.5, 10, GOLD, 'left', '800');
    /* hearts and chain */
    for (k = 0; k < MAX_HEARTS; k++) {
      var hx = 300 + k * 26, hy = 36, full = k < S.hearts;
      var pulse = (S.heartFx > 0 && k === S.hearts - 1) ? 1 + S.heartFx * 0.5 : 1;
      if (full) glow(ctx, hx, hy - 3, 16, PINK, 0.35);
      heart(ctx, hx, hy, 10 * pulse, full ? PINK : null, full ? null : 'rgba(244,114,182,0.45)');
    }
    if (practice()) TA.text(ctx, 'PRACTICE BOARD', 326, 64, 11, GREEN, 'center', '900');
    else if (S.chain > 0) {
      var cs = 1 + S.chainFx * 0.4;
      TA.text(ctx, S.chain >= 5 ? 'PAR CHAIN x5' : 'NEXT PAR x' + (S.chain + 1), 326, 64, Math.round(12 * cs), PINK, 'center', '900');
    } else TA.text(ctx, 'par = fewest taps', 326, 64, 10, DIM, 'center', '700');

    /* bottom bar: retry + info */
    var rOn = canRetry();
    ctx.fillStyle = rOn ? 'rgba(139,92,246,0.22)' : 'rgba(17,21,34,0.7)';
    TA.rrect(ctx, RETRY.x, RETRY.y, RETRY.w, RETRY.h, 14); ctx.fill();
    ctx.strokeStyle = rOn ? VIOLET : 'rgba(125,134,179,0.3)'; ctx.lineWidth = 1.6; ctx.stroke();
    TA.text(ctx, '↺ Retry', RETRY.x + RETRY.w / 2, RETRY.y + 17, 15, rOn ? '#ffffff' : DIM, 'center', '800');
    TA.text(ctx, practice() ? 'free on board 1' : 'costs 1 heart', RETRY.x + RETRY.w / 2, RETRY.y + 34, 10, practice() ? (rOn ? GREEN : 'rgba(163,230,53,0.5)') : rOn ? PINK : 'rgba(125,134,179,0.6)', 'center', '700');
    var ix = 140, iy = 590, tgt = previewTarget();
    if (S.notes.length) {
      var nt = S.notes[S.notes.length - 1];
      ctx.save(); ctx.globalAlpha = C(nt.t / 0.3, 0, 1);
      TA.text(ctx, nt.str, ix, iy + 9, 14, nt.col, 'left', '800');
      ctx.restore();
    } else if (!(S.phase === 'play' || S.phase === 'intro')) {
      /* nothing while a board ends */
    } else if (tgt >= 0 && (S.hold >= 0 || S.kbd || S.used > 0 || S.n > 1 || S.daily)) {
      var kk = KIND[PATS[L.pat[tgt]].k];
      TA.text(ctx, kk.name, ix, iy, 14, kk.col, 'left', '800');
      TA.text(ctx, kk.desc, ix, iy + 18, 11, INK, 'left', '600');
    } else if (S.info && S.info[0] === 'plus' && S.used < 2) {
      TA.text(ctx, 'Light every lamp!', ix, iy - 4, 14, GOLD, 'left', '900');
      TA.text(ctx, 'A tap flips the lamp and the', ix, iy + 13, 11, INK, 'left', '600');
      TA.text(ctx, 'lamps its picture points at.', ix, iy + 27, 11, INK, 'left', '600');
    } else if (S.info && S.used < 3 && S.info.some(function (k) { return k !== 'plus'; })) {
      var ks = S.info.filter(function (k) { return k !== 'plus'; });
      var k0 = KIND[ks[0]];
      TA.text(ctx, 'New: ' + k0.name, ix, iy - 4, 14, k0.col, 'left', '800');
      TA.text(ctx, (ks[0] === 'tri' || ks[0] === 'block' ? 'They ' : 'It ') + k0.desc + '.', ix, iy + 13, 11, INK, 'left', '600');
      if (ks.length > 1) TA.text(ctx, 'Also new: ' + ks.slice(1).map(function (k) { return KIND[k].name; }).join(', '), ix, iy + 29, 10, DIM, 'left', '700');
    } else {
      TA.text(ctx, 'Light every lamp.', ix, iy, 13, INK, 'left', '800');
      TA.text(ctx, g.ptr && g.ptr.type === 'mouse' ? 'Hover a lamp to see what it flips.' : 'Hold a lamp to see what it flips.', ix, iy + 18, 11, DIM, 'left', '600');
    }

    /* banner */
    if (S.bannerT > 0 && g.state() === 'play') {
      var a = C(S.bannerT / 0.3, 0, 1) * C((S.phase === 'intro' ? S.phaseT : 1) / 0.15, 0, 1), cy = S.oy + L.rows * S.ts / 2;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.84)';
      TA.rrect(ctx, 30, cy - 50, W - 60, 92, 18); ctx.fill();
      var bc = S.phase === 'clear' ? GOLD : S.phase === 'fail' ? RED : CYAN;
      ctx.strokeStyle = bc; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.banner, W / 2, cy - 17, 28, S.phase === 'intro' || S.phase === 'play' ? '#ffffff' : bc, 'center', '900');
      TA.text(ctx, S.bannerSub, W / 2, cy + 17, 13, INK, 'center', '700');
      ctx.restore();
    }
  }

  /* ---------- input ---------- */
  function hush() { if (S && (S.phase === 'intro' || S.phase === 'play') && S.bannerT > 0.25) S.bannerT = 0.25; }
  function down(g, p) {
    hush();
    if (inRetry(p)) { S.retryDown = true; return; }
    S.kbd = false;
    var i = lampAt(p.x, p.y);
    S.hold = i; S.hover = i;
    if (i >= 0) g.sfx('tick');
  }
  function move(g, p, dx, dy, e) {
    var i = lampAt(p.x, p.y);
    if (g.ptr.down && !S.retryDown) {
      if (i !== S.hold && i >= 0) g.sfx('tick');
      S.hold = i; S.hover = i;
    } else if (e && e.pointerType === 'mouse') {
      if (i >= 0 && i !== S.hover) hush();
      S.hover = i;
      if (Math.abs(dx) + Math.abs(dy) > 0.5) S.kbd = false;
    }
  }
  function up(g, p, info, e) {
    if (S.retryDown) { S.retryDown = false; if (inRetry(p)) doRetry(g); return; }
    var i = lampAt(p.x, p.y);
    if (S.hold >= 0 && i === S.hold) press(g, i);
    S.hold = -1;
    if (!e || e.pointerType !== 'mouse') S.hover = -1;
  }
  function moveCursor(dx, dy) {
    var L = S.L, x = S.cursor % L.cols, y = (S.cursor / L.cols) | 0;
    for (var s = 1; s < Math.max(L.cols, L.rows); s++) {
      var nx = x + dx * s, ny = y + dy * s;
      if (nx < 0 || ny < 0 || nx >= L.cols || ny >= L.rows) return false;
      var j = ny * L.cols + nx;
      if (!L.block[j]) { S.cursor = j; return true; }
    }
    return false;
  }
  function key(g, code) {
    hush();
    var d = code === 'ArrowLeft' || code === 'KeyA' ? [-1, 0] : code === 'ArrowRight' || code === 'KeyD' ? [1, 0] :
      code === 'ArrowUp' || code === 'KeyW' ? [0, -1] : code === 'ArrowDown' || code === 'KeyS' ? [0, 1] : null;
    if (d) {
      if (S.kbd) moveCursor(d[0], d[1]);
      S.kbd = true; S.hover = -1; g.sfx('tick');
      return;
    }
    if (code === 'Space' || code === 'Enter') {
      if (!S.kbd) { S.kbd = true; g.sfx('tick'); return; }
      press(g, S.cursor);
      return;
    }
    if (code === 'KeyR') doRetry(g);
  }

  TA.run({
    slug: 'lamp-grid', width: W, height: H, maxScale: 1.25,
    coachAt: 0.2,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Boards keep growing. Spare moves score, and par clears chain a multiplier and win back a heart.' },
      { id: 'daily', label: "Today's run", hint: 'Five fixed boards, the same for everyone today. Hearts left at the end score a bonus.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    idle: function (g, dt) { if (S) animate(g, dt); },
    draw: draw,
    drawTop: drawTop,
    down: down, move: move, up: up, key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__lampGrid = function () { return S; };
    window.__lampGridApi = {
      params: params, makeBoard: makeBoard, buildLayout: buildLayout, solve: solve, applyPress: applyPress, isSolved: isSolved, goalState: goalState, PATS: PATS,
      press: function (i) { return press(TA.current, i); },
      jump: function (n) { S.n = n; setBoard(TA.current, makeBoard(n, TA.current.rng)); }, cellXY: function (i) { return cellXY(i); }, retryXY: function () { return { x: RETRY.x + RETRY.w / 2, y: RETRY.y + RETRY.h / 2 }; }
    };
  }
})();
