/* Tide Fill — a colour-flood puzzle with glowing water. The tide starts at a
   spring in one corner. Each turn pick a colour: the whole tide takes that
   colour and swallows every touching cell of it. Flood the whole board within
   the move limit. Later boards add rocks (never flood, never need to) and twin
   springs in opposite corners that share your colour and join when they meet.
   Every board is solved before it is shown: a beam search over the board's
   colour regions (two different rankings, best result kept) finds a full
   flood, and the move limit is that count plus a margin that shrinks as the
   boards get harder. The solver's own move list is replayed to prove it.
   Endless: boards chain, moves left score and fill a small reserve that tops
   up a board that runs dry. Today's run: five fixed seeded boards.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  /* colours in the order boards introduce them: the first four are the most distinct */
  var HEX = ['#35D9F2', '#F472B6', '#A3E635', '#FFD166', '#8B5CF6', '#4D8DFF'];
  var NAME = ['cyan', 'pink', 'green', 'gold', 'violet', 'blue'];
  var RGB = HEX.map(function (h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; });
  var INK = '#dfe6ff', DIM = '#7d86b3', RED = '#FF5A6E';
  var ROCK = -1;
  var AREA = { x: 12, y: 94, w: 376, h: 404 };
  var BTN_Y = 584;
  var DAILY_N = [2, 4, 6, 10, 13];
  var RESERVE_START = 2, RESERVE_MAX = 5;
  var BEAM_W = 60;

  /* ---------- level parameters ---------- */
  function params(n) {
    var cols = Math.min(12, 8 + Math.floor((n - 1) / 3));
    var rows = Math.min(14, cols + (cols >= 10 ? 2 : 1));
    var k = n <= 2 ? 4 : n <= 5 ? 5 : 6;
    var rocks = n >= 4 ? Math.min(7, 1 + Math.floor((n - 4) / 2)) : 0;
    var twin = n >= 6 && (n % 3 === 0 || (n >= 13 && n % 2 === 0));
    var margin = n <= 2 ? 5 : n <= 4 ? 4 : n <= 7 ? 3 : n <= 11 ? 2 : n <= 17 ? 1 : 0;
    return { n: n, cols: cols, rows: rows, k: k, rocks: rocks, twin: twin, margin: margin };
  }

  /* ---------- board logic ---------- */
  function neighbours(cols, rows, i, out) {
    var x = i % cols, y = (i / cols) | 0, n = 0;
    if (x > 0) out[n++] = i - 1;
    if (x < cols - 1) out[n++] = i + 1;
    if (y > 0) out[n++] = i - cols;
    if (y < rows - 1) out[n++] = i + cols;
    return n;
  }
  var NB = [0, 0, 0, 0];

  /* flood each spring's own same-colour patch */
  function initialFlood(cols, rows, grid, springs) {
    var N = cols * rows, fl = new Uint8Array(N), st = [];
    for (var s = 0; s < springs.length; s++) {
      var sp = springs[s];
      if (fl[sp]) continue;
      fl[sp] = 1; st.push(sp);
      while (st.length) {
        var i = st.pop(), c = grid[i], m = neighbours(cols, rows, i, NB);
        for (var q = 0; q < m; q++) { var j = NB[q]; if (!fl[j] && grid[j] === c) { fl[j] = 1; st.push(j); } }
      }
    }
    return fl;
  }

  /* recolour the tide to c and swallow every touching cell of c; returns the new cells in BFS order */
  function flowInto(cols, rows, grid, fl, c) {
    var N = cols * rows, i, q, st = [], added = [];
    for (i = 0; i < N; i++) if (fl[i]) { grid[i] = c; st.push(i); }
    var head = 0;
    while (head < st.length) {
      i = st[head++];
      var m = neighbours(cols, rows, i, NB);
      for (q = 0; q < m; q++) { var j = NB[q]; if (!fl[j] && grid[j] === c) { fl[j] = 1; st.push(j); added.push(j); } }
    }
    return added;
  }

  /* label maximal same-colour regions and their adjacency */
  function buildRegions(cols, rows, grid) {
    var N = cols * rows, reg = new Int32Array(N), i, q;
    for (i = 0; i < N; i++) reg[i] = -1;
    var col = [], size = [], R = 0, st = [];
    for (i = 0; i < N; i++) {
      if (grid[i] === ROCK || reg[i] >= 0) continue;
      var c = grid[i], sz = 0;
      reg[i] = R; st.push(i);
      while (st.length) {
        var a = st.pop(); sz++;
        var m = neighbours(cols, rows, a, NB);
        for (q = 0; q < m; q++) { var b = NB[q]; if (reg[b] < 0 && grid[b] === c) { reg[b] = R; st.push(b); } }
      }
      col.push(c); size.push(sz); R++;
    }
    var adjSets = [];
    for (i = 0; i < R; i++) adjSets.push({});
    for (i = 0; i < N; i++) {
      if (reg[i] < 0) continue;
      var x = i % cols;
      if (x < cols - 1 && reg[i + 1] >= 0 && reg[i + 1] !== reg[i]) { adjSets[reg[i]][reg[i + 1]] = 1; adjSets[reg[i + 1]][reg[i]] = 1; }
      if (i + cols < N && reg[i + cols] >= 0 && reg[i + cols] !== reg[i]) { adjSets[reg[i]][reg[i + cols]] = 1; adjSets[reg[i + cols]][reg[i]] = 1; }
    }
    var adj = adjSets.map(function (o) { return Object.keys(o).map(Number); });
    return { reg: reg, R: R, col: col, size: size, adj: adj };
  }

  /* Beam search over region sets. mode 0 ranks by cells flooded; mode 1 ranks by a
     lower bound on moves left (farthest region and colours left), then cells. */
  function beam(G, abs0, k, width, mode, zob) {
    var R = G.R, adj = G.adj, col = G.col, size = G.size;
    var n0 = 0, cells0 = 0;
    for (var r = 0; r < R; r++) if (abs0[r]) { n0++; cells0 += size[r]; }
    if (n0 === R) return [];
    var front = [{ abs: abs0, n: n0, cells: cells0, seq: [], h: 0 }];
    var mark = new Int32Array(R), stamp = 0, dist = new Int32Array(R), queue = new Int32Array(R);
    var byCol = []; for (var c0 = 0; c0 < k; c0++) byCol.push([]);
    for (var depth = 0; depth < 400; depth++) {
      var cand = [], seen = {};
      for (var s = 0; s < front.length; s++) {
        var st = front[s], abs = st.abs;
        stamp++;
        for (var c = 0; c < k; c++) byCol[c].length = 0;
        for (r = 0; r < R; r++) {
          if (!abs[r]) continue;
          var a = adj[r];
          for (var e = 0; e < a.length; e++) { var nb = a[e]; if (!abs[nb] && mark[nb] !== stamp) { mark[nb] = stamp; byCol[col[nb]].push(nb); } }
        }
        for (c = 0; c < k; c++) {
          var list = byCol[c];
          if (!list.length) continue;
          var h = st.h, cells = st.cells, n = st.n + list.length;
          for (e = 0; e < list.length; e++) { h ^= zob[list[e]]; cells += size[list[e]]; }
          if (n === R) return st.seq.concat([c]);
          if (seen[h]) continue;
          seen[h] = 1;
          var na = abs.slice();
          for (e = 0; e < list.length; e++) na[list[e]] = 1;
          var key;
          if (mode === 0) key = -cells;
          else {
            /* farthest unflooded region (in moves) and colours still showing */
            var qh = 0, qt = 0, far = 0, left = 0, cm = 0;
            for (r = 0; r < R; r++) { if (na[r]) { dist[r] = 0; queue[qt++] = r; } else { dist[r] = -1; if (!(cm & (1 << col[r]))) { cm |= 1 << col[r]; left++; } } }
            while (qh < qt) {
              var u = queue[qh++], du = dist[u], au = adj[u];
              for (var f = 0; f < au.length; f++) { var v = au[f]; if (dist[v] < 0) { dist[v] = du + 1; if (du + 1 > far) far = du + 1; queue[qt++] = v; } }
            }
            key = Math.max(far, left) * 10000 - cells;
          }
          cand.push({ abs: na, n: n, cells: cells, seq: st.seq.concat([c]), h: h, key: key });
        }
      }
      if (!cand.length) return null;
      cand.sort(function (x, y) { return x.key - y.key; });
      front = cand.length > width ? cand.slice(0, width) : cand;
    }
    return null;
  }

  /* solve from any position: grid colours plus flooded mask. Returns the move list. */
  function solve(cols, rows, k, grid, fl, width) {
    var G = buildRegions(cols, rows, grid);
    var abs0 = new Uint8Array(G.R);
    for (var i = 0; i < grid.length; i++) if (fl[i] && G.reg[i] >= 0) abs0[G.reg[i]] = 1;
    var zr = TA.rng(G.R * 7919 + 17), zob = new Int32Array(G.R);
    for (var r = 0; r < G.R; r++) zob[r] = (zr() * 4294967296) | 0;
    var best = null;
    for (var mode = 0; mode < 2; mode++) {
      var seq = beam(G, abs0, k, width || BEAM_W, mode, zob);
      if (seq && (!best || seq.length < best.length)) best = seq;
    }
    return best;
  }

  /* replay a move list from the start and check it floods everything */
  function verify(L, seq) {
    var grid = L.cells.slice(), fl = initialFlood(L.cols, L.rows, grid, L.springs);
    for (var m = 0; m < seq.length; m++) flowInto(L.cols, L.rows, grid, fl, seq[m]);
    for (var i = 0; i < grid.length; i++) if (grid[i] !== ROCK && !fl[i]) return false;
    return true;
  }

  function genLevel(p, rng) {
    var cols = p.cols, rows = p.rows, N = cols * rows, k = p.k;
    var corners = [0, cols - 1, N - cols, N - 1];
    for (var tries = 0; tries < 60; tries++) {
      var cells = new Int8Array(N), i;
      for (i = 0; i < N; i++) cells[i] = Math.floor(rng() * k);
      var ci = Math.floor(rng() * 4), springs = [corners[ci]];
      if (p.twin) springs.push(corners[3 - ci]);
      /* rocks: short random walks, kept away from the springs */
      var placed = 0, guard = 0;
      while (placed < p.rocks && guard++ < 200) {
        var len = 2 + Math.floor(rng() * 4), at = Math.floor(rng() * N), cl = [];
        for (var w = 0; w < len; w++) {
          var ok = cells[at] !== ROCK;
          for (var s = 0; s < springs.length && ok; s++) {
            var sx = springs[s] % cols, sy = (springs[s] / cols) | 0;
            if (Math.abs(sx - at % cols) + Math.abs(sy - ((at / cols) | 0)) < 3) ok = false;
          }
          if (ok && cl.indexOf(at) < 0) cl.push(at);
          var m = neighbours(cols, rows, at, NB);
          at = NB[Math.floor(rng() * m)];
        }
        if (cl.length < 2) continue;
        for (w = 0; w < cl.length; w++) cells[cl[w]] = ROCK;
        placed++;
      }
      /* every pool must be reachable from a spring */
      var reach = new Uint8Array(N), st = springs.slice(), rn = 0, total = 0;
      for (s = 0; s < springs.length; s++) reach[springs[s]] = 1;
      while (st.length) {
        var a = st.pop(); rn++;
        var mm = neighbours(cols, rows, a, NB);
        for (var q = 0; q < mm; q++) { var b = NB[q]; if (!reach[b] && cells[b] !== ROCK) { reach[b] = 1; st.push(b); } }
      }
      var seenC = 0;
      for (i = 0; i < N; i++) if (cells[i] !== ROCK) { total++; seenC |= 1 << cells[i]; }
      if (rn !== total || seenC !== (1 << k) - 1) continue;
      var L = { n: p.n, cols: cols, rows: rows, k: k, cells: cells, springs: springs, total: total, twin: p.twin, rocks: p.rocks };
      var fl = initialFlood(cols, rows, cells.slice(), springs);
      var seq = solve(cols, rows, k, cells.slice(), fl);
      if (!seq || seq.length < k + 1) continue;
      if (!verify(L, seq)) continue;
      L.par = seq.length; L.sol = seq; L.limit = seq.length + p.margin; L.margin = p.margin; L.tries = tries;
      return L;
    }
    return null;
  }

  /* ---------- run state ---------- */
  var S = null;

  function newRun(g) {
    S = {
      daily: g.mode === 'daily', n: 0, reserve: RESERVE_START, cleared: 0, beaten: 0, floodedTotal: 0,
      vt: 0, cur: 0, kbd: false, notes: [], deny: [0, 0, 0, 0, 0, 0], btnPop: [0, 0, 0, 0, 0, 0], gone: 0,
      banner: '', bannerSub: '', bannerT: 0, tally: 0, tallyLeft: 0, dailyScores: [], pulse: 0
    };
    nextBoard(g);
  }

  function nextBoard(g) {
    S.n++;
    var p = params(S.daily ? DAILY_N[S.n - 1] : S.n);
    var L = genLevel(p, g.rng);
    if (!L) { p = params(1); L = genLevel(p, g.rng); }
    S.L = L; S.p = p;
    var N = L.cols * L.rows;
    S.grid = L.cells.slice();
    S.fl = initialFlood(L.cols, L.rows, S.grid, L.springs);
    S.floodN = 0; for (var i = 0; i < N; i++) if (S.fl[i]) S.floodN++;
    S.moves = L.limit; S.used = 0;
    S.ts = Math.floor(Math.min(AREA.w / L.cols, AREA.h / L.rows));
    S.ox = Math.round(AREA.x + (AREA.w - S.ts * L.cols) / 2);
    S.oy = Math.round(AREA.y + (AREA.h - S.ts * L.rows) / 2);
    S.fromC = S.grid.slice(); S.t0 = new Float32Array(N); S.absT = new Float32Array(N); S.popT = new Float32Array(N);
    S.dist = new Float32Array(N);
    for (i = 0; i < N; i++) {
      var x = i % L.cols, y = (i / L.cols) | 0;
      var dmin = 99;
      for (var s = 0; s < L.springs.length; s++) { var sp = L.springs[s]; dmin = Math.min(dmin, Math.abs(x - sp % L.cols) + Math.abs(y - ((sp / L.cols) | 0))); }
      S.popT[i] = S.vt + 0.05 + dmin * 0.025;
      S.absT[i] = S.fl[i] ? S.popT[i] : 1e9;
    }
    computeDist();
    S.phase = 'intro'; S.phaseT = 0;
    S.goneMask = 0;
    S.tutorial = !S.daily && S.n === 1;
    S.banner = S.daily ? 'Board ' + S.n + ' of 5' : 'Board ' + S.n;
    S.bannerSub = L.twin ? 'Twin tides: both springs take your colour' : (L.rocks && (S.daily ? S.n === 2 : S.n === 4)) ? 'Rocks never flood, and never need to' : 'Flood it in ' + L.limit + ' moves';
    S.bannerT = 1.5;
    S.cur = Math.min(S.cur, L.k - 1);
    g.stat('board', S.daily ? S.n + '/5' : S.n);
    g.stat('moves', S.moves);
  }

  /* distance through the tide from the nearest spring, for the ripple and the wave of colour */
  function computeDist() {
    var L = S.L, N = L.cols * L.rows, q = [], i;
    for (i = 0; i < N; i++) S.dist[i] = -1;
    for (i = 0; i < L.springs.length; i++) { S.dist[L.springs[i]] = 0; q.push(L.springs[i]); }
    var head = 0, max = 0;
    while (head < q.length) {
      var a = q[head++], m = neighbours(L.cols, L.rows, a, NB);
      for (var k = 0; k < m; k++) { var b = NB[k]; if (S.fl[b] && S.dist[b] < 0) { S.dist[b] = S.dist[a] + 1; if (S.dist[b] > max) max = S.dist[b]; q.push(b); } }
    }
    S.maxDist = max;
  }

  function tideColour() { var L = S.L, sp = L.springs[0]; return S.grid[sp]; }
  function isTideColour(c) {
    var L = S.L;
    for (var s = 0; s < L.springs.length; s++) if (S.grid[L.springs[s]] !== c) return false;
    return true;
  }
  function colourOnBoard(c) {
    for (var i = 0; i < S.grid.length; i++) if (!S.fl[i] && S.grid[i] === c) return true;
    return false;
  }
  function cellXY(i) { return { x: S.ox + (i % S.L.cols + 0.5) * S.ts, y: S.oy + (((i / S.L.cols) | 0) + 0.5) * S.ts }; }
  function cellAt(x, y) {
    var cx = Math.floor((x - S.ox) / S.ts), cy = Math.floor((y - S.oy) / S.ts);
    if (cx < 0 || cy < 0 || cx >= S.L.cols || cy >= S.L.rows) return -1;
    return cy * S.L.cols + cx;
  }
  function btnXY(c) {
    var k = S.L.k, gap = k <= 4 ? 84 : k === 5 ? 72 : 62;
    return { x: W / 2 + (c - (k - 1) / 2) * gap, y: BTN_Y, r: k <= 4 ? 30 : k === 5 ? 28 : 25 };
  }
  function btnAt(x, y) {
    if (!S || !S.L) return -1;
    for (var c = 0; c < S.L.k; c++) { var b = btnXY(c); if (Math.hypot(x - b.x, y - b.y) < b.r + 9) return c; }
    return -1;
  }

  /* ---------- sounds ---------- */
  function sndFlow(c, layers, gain, spacing) {
    TA.tone({ noise: true, f: 380, f2: 1500, d: 0.28, v: 0.07 });
    TA.tone({ f: 180 + c * 22, f2: 420 + c * 40, d: 0.16, type: 'sine', v: 0.2 });
    var steps = Math.min(7, layers);
    for (var i = 0; i < steps; i++) TA.tone({ f: TA.note(i + (c % 3), 330), d: 0.14, type: 'triangle', v: 0.1 + Math.min(0.06, gain * 0.004), at: 0.04 + i * spacing });
  }
  function sndDry() { TA.tone({ f: 300, f2: 120, d: 0.25, type: 'sine', v: 0.18 }); TA.tone({ noise: true, f: 900, f2: 200, d: 0.2, v: 0.06 }); }
  function sndClear() {
    [0, 2, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'sine', v: 0.16, at: i * 0.07 }); TA.tone({ f: TA.note(s + 2, 392), d: 0.2, type: 'triangle', v: 0.07, at: i * 0.07 + 0.03 }); });
    TA.tone({ noise: true, f: 300, f2: 3000, d: 0.6, v: 0.08 });
  }

  /* ---------- playing a colour ---------- */
  function pick(g, c) {
    if (!S || g.state() !== 'play') return false;
    if (S.phase !== 'play' && !(S.phase === 'intro' && S.phaseT > 0.3)) return false;
    if (c < 0 || c >= S.L.k) return false;
    if (isTideColour(c)) {
      S.deny[c] = 0.35; g.sfx('miss');
      note(g, 'Already the tide colour', DIM);
      return false;
    }
    if (S.phase === 'intro') S.phase = 'play';
    if (S.used === 0) S.bannerT = Math.min(S.bannerT, 0.25);
    var L = S.L, N = L.cols * L.rows, i;
    var before = S.grid.slice();
    var goneBefore = 0;
    for (var q = 0; q < L.k; q++) if (!colourOnBoard(q)) goneBefore |= 1 << q;
    var added = flowInto(L.cols, L.rows, S.grid, S.fl, c);
    S.floodN += added.length; S.floodedTotal += added.length;
    S.moves--; S.used++;
    S.tutorial = false;
    S.btnPop[c] = 1;
    computeDist();
    /* the colour change rolls out from the springs as a wave */
    var step = Math.min(0.03, 0.55 / Math.max(1, S.maxDist));
    for (i = 0; i < N; i++) {
      if (!S.fl[i]) continue;
      var d = S.dist[i] < 0 ? 0 : S.dist[i];
      S.fromC[i] = displayColour(i, before);
      S.t0[i] = S.vt + d * step;
    }
    for (i = 0; i < added.length; i++) S.absT[added[i]] = S.t0[added[i]];
    /* juice */
    var layers = 0, sx = 0, sy = 0;
    if (added.length) {
      var dmin = 1e9, dmax = 0;
      for (i = 0; i < added.length; i++) { var dd = S.dist[added[i]]; if (dd < dmin) dmin = dd; if (dd > dmax) dmax = dd; var p = cellXY(added[i]); sx += p.x; sy += p.y; }
      layers = dmax - dmin + 1; sx /= added.length; sy /= added.length;
      var burstN = Math.min(28, 6 + added.length);
      g.fx.burst(sx, sy, HEX[c], burstN, 120 + added.length * 4, 2.4, 0.7);
      ftext(g, sx, sy - 8, '+' + added.length, HEX[c], added.length >= 12 ? 24 : 17);
      if (added.length >= 14) { ftext(g, sx, sy - 34, 'SURGE!', '#ffffff', 22); g.fx.shake(4, 0.2); g.buzz(18); }
      sndFlow(c, layers, added.length, step * 1.4 + 0.03);
    } else {
      sndDry();
      note(g, 'No ' + NAME[c] + ' was touching the tide', DIM);
    }
    for (i = 0; i < L.springs.length; i++) { var sp = cellXY(L.springs[i]); g.fx.ring(sp.x, sp.y, HEX[c], S.ts * 1.6, 0.5); }
    /* a colour wiped off the board for good */
    for (q = 0; q < L.k; q++) {
      if (!(goneBefore & (1 << q)) && !colourOnBoard(q) && S.floodN < L.total) {
        var b = btnXY(q);
        g.fx.burst(b.x, b.y, HEX[q], 16, 200, 2.6);
        g.fx.ring(b.x, b.y, HEX[q], 40, 0.45);
        note(g, 'All ' + NAME[q] + ' pools taken', HEX[q]);
        g.sfx('coin', 6);
      }
    }
    S.pulse = 1;
    g.stat('moves', S.moves);
    if (S.floodN >= L.total) startClear(g);
    else if (S.moves <= 0) {
      if (!S.daily && S.reserve > 0) {
        S.reserve--; S.moves = 1; S.reserveFlash = 1;
        note(g, 'Reserve drop used: 1 more move', '#9ef3ff');
        g.sfx('power');
        g.stat('moves', S.moves);
      } else startFail(g);
    } else if (S.moves <= 2) g.sfx('tick');
    return true;
  }

  function displayColour(i, grid) {
    /* colour a cell is showing right now (mid-wave cells keep their old colour) */
    if (S.vt < S.t0[i]) return S.fromC[i];
    return grid[i];
  }

  function note(g, str, col) { S.notes.push({ str: str, col: col, t: 1.6 }); if (S.notes.length > 2) S.notes.shift(); }
  function ftext(g, x, y, str, col, size) { g.fx.text(x, y, str, col, size); }

  function startClear(g) {
    var L = S.L;
    S.phase = 'clear'; S.phaseT = 0; S.notes.length = 0;
    var left = S.moves, beat = S.used < L.par;
    var pts = S.daily ? 100 + 50 * left : 100 + 15 * (S.n - 1) + 40 * left;
    if (beat) { pts += 100; S.beaten++; }
    S.cleared++;
    S.clearPts = pts; S.clearBeat = beat; S.clearLeft = left;
    if (S.daily) S.dailyScores.push(pts);
    S.tallyGiven = 0;
    S.banner = beat ? 'Beat the solver!' : left > 0 ? 'Full tide!' : 'Just in time!';
    S.bannerSub = S.used + ' moves' + (left ? ', ' + left + ' left over' : '') + '  +' + pts;
    S.bannerT = 2.4;
    if (!S.daily && left > 0) {
      var gain = Math.min(left, RESERVE_MAX - S.reserve);
      if (gain > 0) { S.reserve += gain; S.reserveFlash = 1; S.bannerSub += '  (+' + gain + ' reserve)'; }
    }
    var cx = S.ox + L.cols * S.ts / 2, cy = S.oy + L.rows * S.ts / 2, col = HEX[tideColour()];
    g.fx.flash(col, 0.25);
    g.fx.ring(cx, cy, col, 220, 0.7);
    g.fx.ring(cx, cy, '#ffffff', 150, 0.5);
    for (var k = 0; k < 6; k++) g.fx.burst(S.ox + Math.random() * L.cols * S.ts, S.oy + Math.random() * L.rows * S.ts, k % 2 ? '#ffffff' : col, 10, 180, 2.6, 0.8);
    g.fx.shake(3, 0.2);
    if (beat) setTimeout(function () { g.sfx('win'); }, 250);
    sndClear();
    g.buzz(30);
  }

  function startFail(g) {
    S.phase = 'fail'; S.phaseT = 0;
    var frac = S.floodN / S.L.total;
    S.failPts = S.daily ? Math.round(50 * frac) : 0;
    if (S.daily) { S.dailyScores.push(S.failPts); g.addScore(S.failPts); }
    S.banner = 'The tide ran dry';
    S.bannerSub = Math.round(frac * 100) + '% flooded' + (S.daily ? '  +' + S.failPts : '');
    S.bannerT = 2;
    g.fx.shake(6, 0.3);
    g.fx.flash(RED, 0.18);
    g.sfx('hurt'); g.buzz(60);
  }

  function endRun(g) {
    S.phase = 'done';
    var stats = [['Boards cleared', S.cleared + (S.daily ? ' / 5' : '')], ['Cells flooded', S.floodedTotal], ['Solver beaten', S.beaten]];
    if (S.daily) stats.push(['Boards', S.dailyScores.join(' · ')]);
    g.over({
      title: S.daily ? (S.cleared === 5 ? 'Run complete!' : "Today's run done") : 'Low tide',
      message: S.daily ? 'Same five boards for everyone today. Come back tomorrow for new ones.' : 'Reached board ' + S.n + '. Every board can be flooded in time: the solver proved it before you saw it.',
      stats: stats, delay: 500
    });
  }

  /* ---------- update ---------- */
  function animate(g, dt) {
    S.vt += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.pulse > 0) S.pulse = Math.max(0, S.pulse - dt * 2.5);
    if (S.reserveFlash > 0) S.reserveFlash = Math.max(0, S.reserveFlash - dt * 1.5);
    for (var c = 0; c < 6; c++) { if (S.deny[c] > 0) S.deny[c] = Math.max(0, S.deny[c] - dt); if (S.btnPop[c] > 0) S.btnPop[c] = Math.max(0, S.btnPop[c] - dt * 3); }
    for (var i = S.notes.length - 1; i >= 0; i--) { S.notes[i].t -= dt; if (S.notes[i].t <= 0) S.notes.splice(i, 1); }
  }

  function update(g, dt) {
    animate(g, dt);
    S.phaseT += dt;
    if (S.phase === 'intro') {
      if (S.phaseT > 0.9) S.phase = 'play';
    } else if (S.phase === 'clear') {
      /* count the points in, a chunk at a time */
      var want = Math.min(S.clearPts, Math.floor(S.clearPts * C((S.phaseT - 0.4) / 0.9, 0, 1)));
      if (want > S.tallyGiven) {
        var before = Math.floor(S.tallyGiven / 40);
        g.addScore(want - S.tallyGiven); S.tallyGiven = want;
        if (Math.floor(want / 40) > before) g.sfx('coin', Math.min(10, Math.floor(want / 40)));
      }
      if (S.phaseT > 2.2) {
        if (S.tallyGiven < S.clearPts) { g.addScore(S.clearPts - S.tallyGiven); S.tallyGiven = S.clearPts; }
        if (S.daily && S.n >= 5) endRun(g);
        else nextBoard(g);
      }
    } else if (S.phase === 'fail') {
      if (S.phaseT > 1.8) {
        if (S.daily && S.n < 5) nextBoard(g);
        else endRun(g);
      }
    }
  }

  function idle(g, dt) { if (S) animate(g, dt); }

  /* ---------- drawing ---------- */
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
    var op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * (a == null ? 0.5 : a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
  }

  var bgCanvas = null;
  function drawBg(ctx) {
    if (!bgCanvas) {
      bgCanvas = document.createElement('canvas'); bgCanvas.width = W * 2; bgCanvas.height = H * 2;
      var b = bgCanvas.getContext('2d'); b.scale(2, 2);
      b.fillStyle = '#080A12'; b.fillRect(0, 0, W, H);
      var gr = b.createRadialGradient(W / 2, 300, 20, W / 2, 300, 420);
      gr.addColorStop(0, 'rgba(53,217,242,0.13)'); gr.addColorStop(0.5, 'rgba(77,141,255,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      var gr2 = b.createLinearGradient(0, H - 150, 0, H);
      gr2.addColorStop(0, 'rgba(139,92,246,0)'); gr2.addColorStop(1, 'rgba(139,92,246,0.14)');
      b.fillStyle = gr2; b.fillRect(0, H - 150, W, 150);
      b.strokeStyle = 'rgba(77,141,255,0.06)'; b.lineWidth = 1;
      for (var y = 20; y < H; y += 26) { b.beginPath(); for (var x = 0; x <= W; x += 10) b.lineTo(x, y + Math.sin(x * 0.04 + y) * 3); b.stroke(); }
    }
    ctx.drawImage(bgCanvas, 0, 0, W, H);
  }

  function mix(c0, c1, t, light) {
    var a = RGB[c0], b = RGB[c1];
    var r = a[0] + (b[0] - a[0]) * t, gg = a[1] + (b[1] - a[1]) * t, bb = a[2] + (b[2] - a[2]) * t;
    if (light) { r += (255 - r) * light; gg += (255 - gg) * light; bb += (255 - bb) * light; }
    return 'rgb(' + (r | 0) + ',' + (gg | 0) + ',' + (bb | 0) + ')';
  }
  function dark(c, f) { var a = RGB[c]; return 'rgb(' + ((8 + a[0] * f) | 0) + ',' + ((10 + a[1] * f) | 0) + ',' + ((22 + a[2] * f) | 0) + ')'; }

  function glyph(ctx, c, x, y, r) {
    ctx.beginPath();
    if (c === 0) ctx.arc(x, y, r * 0.8, 0, TAU);
    else if (c === 1) { ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.95, y + r * 0.7); ctx.lineTo(x - r * 0.95, y + r * 0.7); ctx.closePath(); }
    else if (c === 2) ctx.rect(x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44);
    else if (c === 3) { ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath(); }
    else if (c === 4) { var t = r * 0.34; ctx.rect(x - r, y - t, r * 2, t * 2); ctx.rect(x - t, y - r, t * 2, r * 2); }
    else { for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3 + Math.PI / 6; if (k) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
  }

  function cellPop(i) { var t = (S.vt - S.popT[i]) / 0.3; return t <= 0 ? 0 : t >= 1 ? 1 : TA.ease(t); }
  function inTide(i) { return S.fl[i] && S.vt >= S.absT[i]; }

  function draw(g, ctx) {
    drawBg(ctx);
    if (!S || !S.L) return;
    var L = S.L, ts = S.ts, cols = L.cols, rows = L.rows, N = cols * rows, i, x, y;
    var fade = S.phase === 'fail' ? 1 - 0.5 * C(S.phaseT / 0.8, 0, 1) : 1;
    /* board panel */
    ctx.fillStyle = 'rgba(17,21,34,0.94)';
    TA.rrect(ctx, S.ox - 8, S.oy - 8, cols * ts + 16, rows * ts + 16, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.42)'; ctx.lineWidth = 2; ctx.stroke();
    var gap = Math.max(2, ts * 0.07), rad = Math.max(4, ts * 0.2);
    /* still pools and rocks */
    for (i = 0; i < N; i++) {
      if (inTide(i)) continue;
      var pp = cellPop(i);
      if (pp <= 0.01) continue;
      x = S.ox + (i % cols) * ts; y = S.oy + ((i / cols) | 0) * ts;
      var sz = (ts - gap * 2) * pp, cx = x + ts / 2, cy = y + ts / 2;
      var c = S.grid[i];
      if (c === ROCK) {
        ctx.fillStyle = '#3a4060';
        TA.rrect(ctx, cx - sz / 2, cy - sz / 2, sz, sz, rad); ctx.fill();
        ctx.fillStyle = '#4f577c';
        ctx.beginPath(); ctx.moveTo(cx - sz * 0.32, cy + sz * 0.22); ctx.lineTo(cx - sz * 0.1, cy - sz * 0.28); ctx.lineTo(cx + sz * 0.3, cy - sz * 0.12); ctx.lineTo(cx + sz * 0.26, cy + sz * 0.3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8a93b8';
        ctx.beginPath(); ctx.moveTo(cx - sz * 0.1, cy - sz * 0.28); ctx.lineTo(cx + sz * 0.3, cy - sz * 0.12); ctx.lineTo(cx + sz * 0.04, cy - sz * 0.02); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(200,210,255,0.35)'; ctx.lineWidth = 1.2;
        TA.rrect(ctx, cx - sz / 2, cy - sz / 2, sz, sz, rad); ctx.stroke();
        continue;
      }
      var shim = 0.5 + 0.5 * Math.sin(S.vt * 1.6 + (i % cols) * 0.9 + ((i / cols) | 0) * 1.3);
      ctx.fillStyle = dark(c, 0.36 + 0.06 * shim);
      TA.rrect(ctx, cx - sz / 2, cy - sz / 2, sz, sz, rad); ctx.fill();
      ctx.strokeStyle = HEX[c]; ctx.globalAlpha = 0.7 * fade; ctx.lineWidth = Math.max(1, ts * 0.04);
      ctx.stroke();
      /* a glint on the surface */
      ctx.globalAlpha = (0.12 + 0.1 * shim) * fade; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(cx - sz * 0.18, cy - sz * 0.24, sz * 0.2, sz * 0.07, -0.3, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.6 * fade; ctx.fillStyle = HEX[c];
      glyph(ctx, c, cx + sz * 0.06, cy + sz * 0.08, sz * 0.17); ctx.fill();
      ctx.globalAlpha = 1;
    }
    /* the tide: one body of bright water */
    var col0 = -1;
    for (i = 0; i < N; i++) {
      if (!inTide(i)) continue;
      x = S.ox + (i % cols) * ts; y = S.oy + ((i / cols) | 0) * ts;
      var tc = S.vt < S.t0[i] ? S.fromC[i] : S.grid[i], ft = S.vt < S.t0[i] ? 0 : C((S.vt - S.t0[i]) / 0.22, 0, 1);
      var from = S.fromC[i] < 0 ? tc : S.fromC[i];
      var wave = 0.5 + 0.5 * Math.sin(S.vt * 2.6 - S.dist[i] * 0.75);
      var fresh = C(1 - (S.vt - S.absT[i]) / 0.5, 0, 1);
      ctx.fillStyle = ft < 1 ? mix(from, S.grid[i], ft, 0.05 + 0.12 * wave + fresh * 0.4) : mix(S.grid[i], S.grid[i], 1, 0.05 + 0.12 * wave + fresh * 0.4);
      ctx.globalAlpha = (0.88 + 0.12 * wave) * fade;
      ctx.fillRect(x - 0.3, y - 0.3, ts + 0.6, ts + 0.6);
      if (col0 < 0) col0 = S.grid[i];
    }
    ctx.globalAlpha = 1;
    /* ripple lines on the tide surface */
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (i = 0; i < N; i++) {
      if (!inTide(i)) continue;
      var ph = (S.vt * 0.9 - S.dist[i] * 0.25) % 1; if (ph < 0) ph += 1;
      if (ph > 0.25) continue;
      x = S.ox + (i % cols) * ts; y = S.oy + ((i / cols) | 0) * ts;
      var yy = y + ts * (0.3 + ph * 1.6);
      ctx.moveTo(x + ts * 0.15, yy); ctx.quadraticCurveTo(x + ts * 0.5, yy - ts * 0.12, x + ts * 0.85, yy);
    }
    ctx.stroke();
    /* sparkles that come and go on the water */
    ctx.fillStyle = '#ffffff';
    for (i = 0; i < N; i++) {
      if (!inTide(i)) continue;
      var sp0 = Math.sin(S.vt * 1.1 + i * 12.9898) * 43758.5453, fr = sp0 - Math.floor(sp0);
      var tw = Math.sin(S.vt * 2.3 + i * 7.1);
      if (fr < 0.82 || tw < 0.6) continue;
      var gxx = S.ox + (i % cols + 0.2 + 0.6 * fr) * ts, gyy = S.oy + (((i / cols) | 0) + 0.3 + 0.4 * ((i * 0.37) % 1)) * ts, gr = ts * 0.1 * (tw - 0.6) / 0.4;
      ctx.globalAlpha = 0.85 * fade;
      ctx.beginPath(); ctx.moveTo(gxx, gyy - gr * 2); ctx.lineTo(gxx + gr * 0.5, gyy); ctx.lineTo(gxx, gyy + gr * 2); ctx.lineTo(gxx - gr * 0.5, gyy); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(gxx - gr * 2, gyy); ctx.lineTo(gxx, gyy + gr * 0.5); ctx.lineTo(gxx + gr * 2, gyy); ctx.lineTo(gxx, gyy - gr * 0.5); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* glowing shoreline */
    ctx.beginPath();
    for (i = 0; i < N; i++) {
      if (!inTide(i)) continue;
      var gx = i % cols, gy = (i / cols) | 0;
      x = S.ox + gx * ts; y = S.oy + gy * ts;
      if (gx === 0 || !inTide(i - 1)) { ctx.moveTo(x, y); ctx.lineTo(x, y + ts); }
      if (gx === cols - 1 || !inTide(i + 1)) { ctx.moveTo(x + ts, y); ctx.lineTo(x + ts, y + ts); }
      if (gy === 0 || !inTide(i - cols)) { ctx.moveTo(x, y); ctx.lineTo(x + ts, y); }
      if (gy === rows - 1 || !inTide(i + cols)) { ctx.moveTo(x, y + ts); ctx.lineTo(x + ts, y + ts); }
    }
    if (col0 >= 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = HEX[col0]; ctx.globalAlpha = (0.32 + 0.2 * S.pulse) * fade; ctx.lineWidth = Math.max(5, ts * 0.22); ctx.stroke();
      ctx.globalAlpha = 0.95 * fade; ctx.strokeStyle = '#f2feff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
    /* springs */
    for (i = 0; i < L.springs.length; i++) {
      var sp = cellXY(L.springs[i]), sc = HEX[S.grid[L.springs[i]]];
      var pulse = (S.vt * 0.8 + i * 0.5) % 1;
      glow(ctx, sp.x, sp.y, ts * 0.9, '#ffffff', 0.5);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.globalAlpha = (1 - pulse) * 0.8;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, ts * (0.15 + pulse * 0.45), 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sp.x, sp.y, Math.max(3, ts * 0.12), 0, TAU); ctx.fill();
      ctx.strokeStyle = sc; ctx.lineWidth = 2; ctx.stroke();
    }
    /* colour buttons */
    drawButtons(g, ctx);
  }

  function drawButtons(g, ctx) {
    var L = S.L, tcol = tideColour();
    var playing = g.state() === 'play' && (S.phase === 'play' || S.phase === 'intro');
    var hintC = S.tutorial && playing && S.phaseT > 0.5 ? L.sol[0] : -1;
    for (var c = 0; c < L.k; c++) {
      var b = btnXY(c), isT = isTideColour(c), gone = !colourOnBoard(c);
      var shx = S.deny[c] > 0 ? Math.sin(S.deny[c] * 70) * 4 * (S.deny[c] / 0.35) : 0;
      var r = b.r * (1 + 0.18 * Math.sin(S.btnPop[c] * Math.PI));
      var x = b.x + shx, y = b.y;
      if (c === hintC) {
        var hp = 0.5 + 0.5 * Math.sin(S.vt * 6);
        glow(ctx, x, y, r * 2.2, '#FFD166', 0.4 + hp * 0.3);
        ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3; ctx.globalAlpha = 0.6 + hp * 0.4;
        ctx.beginPath(); ctx.arc(x, y, r + 8 + hp * 4, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (isT) {
        /* the tide is already this colour */
        ctx.strokeStyle = HEX[c]; ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.25; ctx.fillStyle = HEX[c]; ctx.fill(); ctx.globalAlpha = 1;
        TA.text(ctx, 'TIDE', x, y + r + 13, 10, HEX[c], 'center', '900');
        ctx.fillStyle = HEX[c]; glyph(ctx, c, x, y, r * 0.32); ctx.fill();
        continue;
      }
      glow(ctx, x, y, r * 1.7, HEX[c], gone ? 0.12 : 0.38 + 0.12 * Math.sin(S.vt * 3 + c));
      if (gone) {
        ctx.strokeStyle = HEX[c]; ctx.globalAlpha = 0.45; ctx.lineWidth = 2;
        ctx.setLineDash ? ctx.setLineDash([4, 4]) : 0;
        ctx.beginPath(); ctx.arc(x, y, r * 0.85, 0, TAU); ctx.stroke();
        ctx.setLineDash ? ctx.setLineDash([]) : 0;
        ctx.fillStyle = HEX[c]; glyph(ctx, c, x, y, r * 0.3); ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = HEX[c];
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.38, r * 0.38, r * 0.17, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(8,10,18,0.72)'; glyph(ctx, c, x, y + 2, r * 0.36); ctx.fill();
      }
      if (S.kbd && S.cur === c && playing) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.7 + 0.3 * Math.sin(S.vt * 8);
        ctx.beginPath(); ctx.arc(x, y, r + 6, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (c === hintC) TA.text(ctx, 'TAP', x, y + r + 14, 12, '#FFD166', 'center', '900');
      else TA.text(ctx, String(c + 1), x, y + r + 13, 10, 'rgba(223,230,255,0.45)', 'center', '800');
    }
  }

  function drawTop(g, ctx) {
    if (!S || !S.L) return;
    var L = S.L;
    TA.text(ctx, S.daily ? 'TODAY ' + S.n + '/5' : 'BOARD ' + S.n, 18, 26, 15, INK, 'left', '900');
    /* moves left */
    var low = S.moves <= 2 && S.phase !== 'clear';
    var mc = low ? (Math.sin(S.vt * 9) > 0 ? RED : '#F472B6') : '#ffffff';
    TA.text(ctx, 'MOVES LEFT', W / 2, 20, 11, DIM, 'center', '800');
    var msz = 34 * (1 + 0.15 * S.pulse);
    TA.text(ctx, String(S.moves), W / 2, 50, Math.round(msz), mc, 'center', '900');
    /* move pips */
    var lim = Math.max(L.limit, S.used + S.moves), pw = Math.min(10, 150 / lim), px0 = W / 2 - lim * pw / 2;
    for (var k = 0; k < lim; k++) {
      ctx.fillStyle = k < S.used ? 'rgba(125,134,179,0.25)' : low ? RED : '#35D9F2';
      TA.rrect(ctx, px0 + k * pw + 1, 74, pw - 2, 5, 2); ctx.fill();
    }
    /* right: flooded and solver */
    var pct = Math.floor(100 * S.floodN / L.total);
    TA.text(ctx, pct + '%', W - 18, 28, 20, pct >= 100 ? '#A3E635' : INK, 'right', '900');
    TA.text(ctx, 'FLOODED', W - 18, 46, 10, DIM, 'right', '800');
    TA.text(ctx, 'SOLVER ' + L.par, W - 18, 62, 11, '#FFD166', 'right', '800');
    /* left: reserve or daily progress */
    if (!S.daily) {
      TA.text(ctx, 'RESERVE', 18, 46, 10, DIM, 'left', '800');
      for (var r = 0; r < RESERVE_MAX; r++) {
        var dx = 24 + r * 15, dy = 64, full = r < S.reserve;
        ctx.beginPath(); ctx.moveTo(dx, dy - 8); ctx.quadraticCurveTo(dx + 6, dy, dx + 5, dy + 3); ctx.arc(dx, dy + 2.5, 5, 0.1, Math.PI - 0.1); ctx.quadraticCurveTo(dx - 6, dy, dx, dy - 8); ctx.closePath();
        if (full) { ctx.fillStyle = S.reserveFlash > 0 && r === S.reserve - 1 ? '#ffffff' : '#35D9F2'; ctx.fill(); }
        else { ctx.strokeStyle = 'rgba(125,134,179,0.45)'; ctx.lineWidth = 1.3; ctx.stroke(); }
      }
    } else {
      TA.text(ctx, 'RUN', 18, 46, 10, DIM, 'left', '800');
      for (var d = 0; d < 5; d++) {
        var sc = S.dailyScores[d];
        ctx.fillStyle = sc != null ? (sc >= 100 ? '#FFD166' : RED) : d === S.n - 1 ? '#35D9F2' : 'rgba(125,134,179,0.25)';
        TA.rrect(ctx, 18 + d * 18, 59, 14, 9, 3); ctx.fill();
      }
    }
    /* message line under the board */
    var by = S.oy + L.rows * S.ts + 24;
    if (g.coachUp) {
      /* on a first run the kit's coach tip sits on this line for a few seconds */
    } else if (S.notes.length) {
      var nt = S.notes[S.notes.length - 1];
      ctx.save(); ctx.globalAlpha = C(nt.t / 0.3, 0, 1);
      TA.text(ctx, nt.str, W / 2, by, 14, nt.col, 'center', '800');
      ctx.restore();
    } else if (S.tutorial) {
      TA.text(ctx, 'Tap a colour: the tide takes it and swallows', W / 2, by - 2, 13, 'rgba(223,230,255,0.85)', 'center', '700');
      TA.text(ctx, 'every touching cell of that colour.', W / 2, by + 15, 13, 'rgba(223,230,255,0.85)', 'center', '700');
    } else if (S.phase === 'play' && S.n === 1 && !S.daily && S.used < 4) {
      TA.text(ctx, 'Flood every cell before the moves run out.', W / 2, by, 13, 'rgba(223,230,255,0.7)', 'center', '700');
    }
    /* banner */
    if (S.bannerT > 0 && g.state() === 'play') {
      var a = C(S.bannerT / 0.3, 0, 1) * C((S.phase === 'intro' ? S.phaseT : 1) / 0.15, 0, 1), cy = S.oy + L.rows * S.ts / 2;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.8)';
      TA.rrect(ctx, 34, cy - 50, W - 68, 92, 16); ctx.fill();
      var bc = S.phase === 'clear' ? '#FFD166' : S.phase === 'fail' ? RED : '#35D9F2';
      ctx.strokeStyle = bc; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.banner, W / 2, cy - 18, 28, S.phase === 'intro' || S.phase === 'play' ? '#ffffff' : bc, 'center', '900');
      TA.text(ctx, S.bannerSub, W / 2, cy + 16, 14, INK, 'center', '700');
      ctx.restore();
    }
  }

  /* ---------- input ---------- */
  function down(g, p) {
    S.kbd = false;
    var b = btnAt(p.x, p.y);
    if (b >= 0) { S.cur = b; pick(g, b); return; }
    var i = cellAt(p.x, p.y);
    if (i >= 0 && S.grid[i] !== ROCK) {
      if (S.fl[i]) { if (S.phase === 'play') note(g, 'That is the tide: tap a cell of another colour', DIM); return; }
      S.cur = S.grid[i];
      var c = cellXY(i);
      g.fx.ring(c.x, c.y, HEX[S.grid[i]], S.ts * 0.8, 0.3);
      pick(g, S.grid[i]);
    }
  }
  function key(g, code) {
    var m = /^(Digit|Numpad)([1-6])$/.exec(code);
    if (m) { var c = +m[2] - 1; if (c < S.L.k) { S.cur = c; pick(g, c); } return; }
    if (code === 'ArrowLeft' || code === 'KeyA') { if (S.kbd) S.cur = (S.cur + S.L.k - 1) % S.L.k; S.kbd = true; g.sfx('tick'); }
    else if (code === 'ArrowRight' || code === 'KeyD') { if (S.kbd) S.cur = (S.cur + 1) % S.L.k; S.kbd = true; g.sfx('tick'); }
    else if (code === 'Space' || code === 'Enter') {
      if (!S.kbd) { S.kbd = true; g.sfx('tick'); return; }
      pick(g, S.cur);
    }
  }

  TA.run({
    slug: 'tide-fill', width: W, height: H, maxScale: 1.25,
    coach: 'Tap a colour or a cell. Keys: 1 to 6, arrows and Space.',
    coachAt: function () { return S && S.L ? (S.oy + S.L.rows * S.ts + 33) / H : null; },
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Boards keep growing and the spare moves shrink. Leftover moves score and fill your reserve.' },
      { id: 'daily', label: "Today's run", hint: 'Five fixed boards, the same for everyone today. Moves left score 50 each.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    idle: idle,
    draw: draw,
    drawTop: drawTop,
    down: down,
    key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__tideFill = function () { return S; };
    window.__tideFillApi = {
      gen: genLevel, solve: solve, params: params, verify: verify, initialFlood: initialFlood, flowInto: flowInto, buildRegions: buildRegions,
      pick: function (c) { return pick(TA.current, c); }, btnXY: function (c) { return btnXY(c); }, cellXY: function (i) { return cellXY(i); }
    };
  }
})();
