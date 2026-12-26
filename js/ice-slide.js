/* Ice Slide — a sliding puzzle on a frozen neon grid. Swipe and the glowing
   puck slides until it hits a rock or the wall. Reach the exit portal, grab
   the optional gems on the way. Later levels add holes (fall in and the level
   restarts), arrow pads that turn the puck, and cracked ice that breaks into
   a hole once the puck has crossed it.
   Every level is generated from a seed and explored by a breadth-first solver
   before you see it: it must be solvable, its par is the shortest solution,
   and too-easy layouts are thrown away. Endless chains levels on a bank of
   moves; Today's run is five fixed levels for everyone. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#FF5A7A', ink: '#dfe6ff', dim: '#8a93bf' };
  var ICE = 0, ROCK = 1, HOLE = 2, ARROW = 3, CRACK = 4, EXIT = 5;
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var BOARD = { x: 10, y: 92, w: 380, h: 466 };
  var BTN_UNDO = { x: 18, y: 574, w: 176, h: 54 }, BTN_RESTART = { x: 206, y: 574, w: 176, h: 54 };
  var DAILY_SET = [3, 5, 8, 11, 14], FALL_PENALTY = 2, PERFECT_BONUS_MOVES = 2;
  /* Endless levels 1..SAFE_LEVELS never end the run: an empty bank is refilled and the level restarts */
  var SAFE_LEVELS = 3;

  /* ---------- glow sprites ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.38, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- level parameters ---------- */
  function params(n) {
    var P = { n: n };
    P.cols = n <= 2 ? 6 : n <= 5 ? 7 : n <= 9 ? 8 : 9;
    P.rows = n <= 2 ? 8 : n <= 5 ? 9 : n <= 9 ? 10 : n <= 14 ? 11 : 12;
    P.rock = 0.13 + Math.min(0.05, n * 0.004);
    P.holes = n < 4 ? 0 : Math.min(6, 1 + Math.floor((n - 4) / 3));
    P.arrows = n < 7 ? 0 : Math.min(4, 1 + Math.floor((n - 7) / 4));
    P.cracks = n < 10 ? 0 : Math.min(5, 1 + Math.floor((n - 10) / 3));
    P.min = n === 1 ? 3 : n === 2 ? 4 : Math.min(10, 3 + Math.floor(n * 0.55));
    P.max = n <= 2 ? P.min + 1 : P.min + 3 + Math.min(2, Math.floor(n / 10));
    P.gems = n <= 2 ? 1 : n <= 7 ? 2 : 3;
    P.slack = n <= 3 ? 8 : n <= 8 ? 6 : n <= 14 ? 5 : n <= 20 ? 4 : n <= 28 ? 3 : n <= 36 ? 2 : 1;
    return P;
  }

  /* ---------- rules: one slide ---------- */
  /* Returns null when the puck cannot move, {loop:true} when arrows would spin
     it forever, otherwise the cells it crosses and where it ends. Cracked ice
     breaks when the puck leaves it; entering a hole or broken ice is a fall;
     crossing the exit wins at once. */
  function slide(L, pos, broken, dir) {
    var c = L.cols, x = pos % c, y = (pos / c) | 0, d = dir, cur = pos, br = broken, moved = false, path = [pos], turns = [], seen = null, cracked = [];
    for (;;) {
      var nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= c || ny >= L.rows) break;
      var ni = ny * c + nx, t = L.cell[ni];
      if (t === ROCK) break;
      if (L.cell[cur] === CRACK && !(br >> L.cbit[cur] & 1)) { br |= 1 << L.cbit[cur]; cracked.push(cur); }
      moved = true; x = nx; y = ny; cur = ni; path.push(ni);
      if (t === HOLE || (t === CRACK && (br >> L.cbit[ni] & 1))) return { end: ni, path: path, fell: true, broken: br, turns: turns, cracked: cracked, dir: d };
      if (t === EXIT) return { end: ni, path: path, won: true, broken: br, turns: turns, cracked: cracked, dir: d };
      if (t === ARROW) {
        var nd = L.adir[ni];
        seen = seen || {};
        var k = ni * 4 + nd;
        if (seen[k]) return { loop: true };
        seen[k] = 1;
        if (nd !== d) turns.push(path.length - 1);
        d = nd;
      }
    }
    if (!moved) return null;
    return { end: cur, path: path, broken: br, turns: turns, cracked: cracked, dir: d };
  }

  /* ---------- solver: explore every state reachable from the start ---------- */
  /* state = pos * 2^cracks + broken mask (no gems). Returns the graph. */
  function explore(L, limit) {
    var nb = L.ncrack, K = 1 << nb, seen = {}, list = [], dist = [], par = [], pdir = [], edges = [], loop = false;
    var s0 = L.start * K;
    seen[s0] = 0; list.push(s0); dist.push(0); par.push(-1); pdir.push(-1);
    for (var qi = 0; qi < list.length; qi++) {
      var s = list[qi], pos = Math.floor(s / K), br = s % K, ed = [];
      for (var d = 0; d < 4; d++) {
        var r = slide(L, pos, br, d);
        if (!r) continue;
        if (r.loop) { loop = true; continue; }
        var e = { d: d, r: r, to: -1 };
        if (!r.fell && !r.won) {
          var ns = r.end * K + r.broken;
          if (seen[ns] == null) {
            if (list.length >= limit) return null;
            seen[ns] = list.length; list.push(ns); dist.push(dist[qi] + 1); par.push(qi); pdir.push(d);
          }
          e.to = seen[ns];
        }
        ed.push(e);
      }
      edges.push(ed);
    }
    return { K: K, seen: seen, list: list, dist: dist, par: par, pdir: pdir, edges: edges, loop: loop };
  }
  /* which explored states can still reach the exit */
  function canReach(G) {
    var n = G.list.length, ok = new Uint8Array(n), rev = [], q = [], i, j;
    for (i = 0; i < n; i++) rev.push([]);
    for (i = 0; i < n; i++) for (j = 0; j < G.edges[i].length; j++) {
      var e = G.edges[i][j];
      if (e.r.won) { if (!ok[i]) { ok[i] = 1; q.push(i); } }
      else if (e.to >= 0) rev[e.to].push(i);
    }
    for (var qi = 0; qi < q.length; qi++) { var a = rev[q[qi]]; for (j = 0; j < a.length; j++) if (!ok[a[j]]) { ok[a[j]] = 1; q.push(a[j]); } }
    return ok;
  }
  function pathTo(G, idx) { var out = []; while (idx > 0) { out.unshift(G.pdir[idx]); idx = G.par[idx]; } return out; }
  /* shortest solution including gems: BFS over (state, gem mask) */
  function solveGems(L, need) {
    var nb = L.ncrack, K = 1 << nb, gm = {}, i;
    for (i = 0; i < L.gems.length; i++) gm[L.gems[i]] = i;
    var full = (1 << L.gems.length) - 1, seen = {}, q = [[L.start * K, 0]], prev = {}, k0 = L.start * K * 8;
    seen[k0] = 1; prev[k0] = null;
    for (var qi = 0; qi < q.length && qi < 60000; qi++) {
      var s = q[qi][0], m = q[qi][1], pos = Math.floor(s / K), br = s % K, key = s * 8 + m;
      for (var d = 0; d < 4; d++) {
        var r = slide(L, pos, br, d);
        if (!r || r.loop || r.fell) continue;
        var nm = m;
        for (i = 1; i < r.path.length; i++) if (gm[r.path[i]] != null) nm |= 1 << gm[r.path[i]];
        if (r.won) {
          if ((nm & need) === need) { var sol = [d], k = key; while (prev[k]) { sol.unshift(prev[k][1]); k = prev[k][0]; } return sol; }
          continue;
        }
        var ns = r.end * K + r.broken, nk = ns * 8 + nm;
        if (seen[nk]) continue;
        seen[nk] = 1; prev[nk] = [key, d]; q.push([ns, nm]);
      }
    }
    return null;
  }

  /* ---------- generator ---------- */
  function emptyLevel(P) {
    var N = P.cols * P.rows;
    return { cols: P.cols, rows: P.rows, cell: new Uint8Array(N), adir: new Int8Array(N), cbit: new Int8Array(N).fill(-1), ncrack: 0, start: 0, exit: -1, gems: [] };
  }
  function freeCells(L, r, avoid) {
    var out = [];
    for (var i = 0; i < L.cell.length; i++) if (L.cell[i] === ICE && i !== avoid) out.push(i);
    return out;
  }
  function takeRandom(arr, r) { var k = Math.floor(r() * arr.length); var v = arr[k]; arr[k] = arr[arr.length - 1]; arr.pop(); return v; }

  /* One layout attempt. The exit catches the puck as it slides over it, so
     the moves needed to reach a cell are the same whether or not the exit is
     there: one exploration rates every cell as an exit at once. */
  function attempt(P, r) {
    var L = emptyLevel(P), N = P.cols * P.rows, i;
    var free = []; for (i = 0; i < N; i++) free.push(i);
    var rocks = Math.round(N * (P.rock + r() * 0.04));
    for (i = 0; i < rocks; i++) L.cell[takeRandom(free, r)] = ROCK;
    for (i = 0; i < P.holes; i++) L.cell[takeRandom(free, r)] = HOLE;
    for (i = 0; i < P.arrows; i++) { var a = takeRandom(free, r); L.cell[a] = ARROW; L.adir[a] = Math.floor(r() * 4); }
    for (i = 0; i < P.cracks; i++) { var cc = takeRandom(free, r); L.cell[cc] = CRACK; L.cbit[cc] = L.ncrack++; }
    L.start = takeRandom(free, r);
    var G = explore(L, 6000);
    if (!G || G.loop) return null;
    /* best exit candidates: cells first crossed after at least P.min slides */
    var first = {}, srcOf = {};
    for (var s = 0; s < G.list.length; s++) {
      for (var j = 0; j < G.edges[s].length; j++) {
        var e = G.edges[s][j];
        if (e.r.fell) continue;
        for (var p = 1; p < e.r.path.length; p++) {
          var c = e.r.path[p];
          if (L.cell[c] !== ICE) continue;
          var dd = G.dist[s] + 1;
          if (first[c] == null || dd < first[c]) { first[c] = dd; srcOf[c] = [s, e.d]; }
        }
      }
    }
    var best = [];
    for (var key in first) {
      var cell = +key, d1 = first[key];
      if (cell === L.start || d1 < P.min || d1 > P.max) continue;
      best.push(cell);
    }
    if (!best.length) return null;
    /* prefer the hardest */
    best.sort(function (a, b) { return first[b] - first[a]; });
    var pick = best[Math.floor(r() * Math.min(3, best.length))];
    L.exit = pick; L.cell[pick] = EXIT;
    return L;
  }

  /* Check a finished layout: re-solve with the exit in place, require the
     features of this level to matter, then place the gems. */
  function finish(L, P, r) {
    var G = explore(L, 8000);
    if (!G || G.loop) return null;
    var win = -1, wd = -1, bestD = 1e9, s, j;
    for (s = 0; s < G.list.length; s++) for (j = 0; j < G.edges[s].length; j++) {
      var e = G.edges[s][j];
      if (e.r.won && G.dist[s] + 1 < bestD) { bestD = G.dist[s] + 1; win = s; wd = e.d; }
    }
    if (win < 0 || bestD < P.min || bestD > P.max) return null;
    var sol = pathTo(G, win).concat([wd]);
    /* replay the solution: which features does it touch? */
    var pos = L.start, br = 0, onPath = {}, states = [0], usedArrow = 0, usedCrack = 0;
    onPath[pos] = 1;
    for (var m = 0; m < sol.length; m++) {
      var rr = slide(L, pos, br, sol[m]);
      if (!rr || rr.loop || rr.fell) return null;
      usedArrow += rr.turns.length; usedCrack += rr.cracked.length;
      for (j = 0; j < rr.path.length; j++) onPath[rr.path[j]] = 1;
      if (rr.won) break;
      pos = rr.end; br = rr.broken; states.push(G.seen[pos * G.K + br]);
    }
    if (P.arrows && !usedArrow) return null;
    if (P.cracks && !usedCrack) return null;
    if (P.holes) {
      var threat = 0;
      for (j = 0; j < states.length; j++) G.edges[states[j]].forEach(function (e) { if (e.r.fell) threat++; });
      if (!threat) return null;
    }
    /* trivial check: more than one way to go wrong overall */
    if (G.list.length < sol.length + 3) return null;
    var ok = canReach(G);
    /* gems: on cells swept by a move that keeps the exit reachable, off the par path */
    var cand = {}, ci;
    for (s = 0; s < G.list.length; s++) {
      if (!ok[s]) continue;
      for (j = 0; j < G.edges[s].length; j++) {
        var ee = G.edges[s][j];
        if (ee.r.fell || !(ee.r.won || ok[ee.to])) continue;
        for (var p = 1; p < ee.r.path.length; p++) {
          ci = ee.r.path[p];
          if (L.cell[ci] === ICE && !onPath[ci] && ci !== L.start) cand[ci] = 1;
        }
      }
    }
    var pool = Object.keys(cand).map(Number), gems = [];
    while (gems.length < P.gems && pool.length) {
      var gpick = takeRandom(pool, r), far = true;
      for (j = 0; j < gems.length; j++) if (Math.abs(gems[j] % L.cols - gpick % L.cols) + Math.abs(((gems[j] / L.cols) | 0) - ((gpick / L.cols) | 0)) < 2) far = false;
      if (far) gems.push(gpick);
    }
    L.gems = gems;
    var gsol = null;
    while (L.gems.length) {
      gsol = solveGems(L, (1 << L.gems.length) - 1);
      if (gsol) break;
      L.gems.pop();
    }
    L.par = sol.length; L.sol = sol; L.gemSol = gsol; L.gemPar = gsol ? gsol.length : sol.length;
    L.states = G.list.length;
    L.ok = {}; for (s = 0; s < G.list.length; s++) if (ok[s]) L.ok[G.list[s]] = 1;
    L.K = G.K;
    return L;
  }

  function generate(n, seed) {
    var P = params(n), r = TA.rng(seed), tries = 0, L = null;
    var Q = { n: n, cols: P.cols, rows: P.rows, rock: P.rock, holes: P.holes, arrows: P.arrows, cracks: P.cracks, min: P.min, max: P.max, gems: P.gems, slack: P.slack };
    while (!L && tries < 900) {
      tries++;
      /* after many misses, relax the minimum a little so the run never stalls */
      if (tries === 450) Q.min = Math.max(3, P.min - 2);
      var A = attempt(Q, r);
      if (A) L = finish(A, Q, r);
    }
    if (!L) { /* last resort: plain rocks, no features */
      Q.holes = Q.arrows = Q.cracks = 0; Q.min = 3; Q.max = 30;
      while (!L) { var B = attempt(Q, r); if (B) L = finish(B, Q, r); }
    }
    L.n = n; L.P = P; L.tries = tries; L.seed = seed;
    return L;
  }

  /* ---------- run state ---------- */
  var S;
  function cellX(i) { return S.ox + (i % S.L.cols + 0.5) * S.ts; }
  function cellY(i) { return S.oy + (((i / S.L.cols) | 0) + 0.5) * S.ts; }

  function newRun(g) {
    var daily = g.mode === 'daily';
    S = {
      daily: daily, seedBase: daily ? (TA.todaySeed() * 7919 + 41) >>> 0 : (Math.floor(g.rng() * 2147483647) >>> 0),
      n: 0, L: null, pos: 0, broken: 0, gemMask: 0, moves: 0, bank: 0, undo: [],
      phase: 'play', phaseT: 0, anim: null, queued: -1, px: 0, py: 0, trail: [], squash: 0, squashDir: 0,
      streak: 0, perfects: 0, gemsTotal: 0, cleared: 0, falls: 0, totalMoves: 0, totalPar: 0,
      banner: '', bannerSub: '', bannerT: 0, clearInfo: null, stuck: false, shownTips: {}, boardCanvas: null,
      btnFlash: { undo: 0, restart: 0 }, breakFx: [], ptrStart: null, swiped: false, warnT: 0,
      refills: 0, refillT: 0, bankPop: 0, sparkT: 0
    };
    loadLevel(g, 1);
  }

  function levelN(k) { return S.daily ? DAILY_SET[k - 1] : k; }

  function loadLevel(g, k) {
    S.n = k;
    var n = levelN(k);
    var L = generate(n, (S.seedBase + k * 104729) >>> 0);
    S.L = L;
    S.ts = Math.floor(Math.min(BOARD.w / L.cols, BOARD.h / L.rows, 54));
    S.ox = Math.round(BOARD.x + (BOARD.w - S.ts * L.cols) / 2);
    S.oy = Math.round(BOARD.y + (BOARD.h - S.ts * L.rows) / 2);
    S.pos = L.start; S.broken = 0; S.gemMask = 0; S.moves = 0; S.undo = []; S.anim = null; S.queued = -1; S.stuck = false;
    S.px = cellX(L.start); S.py = cellY(L.start); S.trail = [];
    S.phase = 'play'; S.phaseT = 0; S.breakFx = [];
    if (!S.daily) S.bank += L.par + L.P.slack;
    S.boardCanvas = buildBoard();
    g.stat('level', S.daily ? k + '/5' : k);
    g.stat('par', L.par);
    var tip = '';
    if (L.P.holes && !S.shownTips.hole) { S.shownTips.hole = 1; tip = 'Holes: fall in and the level restarts'; }
    else if (L.P.arrows && !S.shownTips.arrow) { S.shownTips.arrow = 1; tip = 'Arrow pads turn the puck'; }
    else if (L.P.cracks && !S.shownTips.crack) { S.shownTips.crack = 1; tip = 'Cracked ice breaks after one pass'; }
    S.banner = S.daily ? 'LEVEL ' + k + ' OF 5' : 'LEVEL ' + k;
    S.bannerSub = tip || ('Par ' + L.par + (L.gems.length ? ' · ' + L.gems.length + (L.gems.length > 1 ? ' gems' : ' gem') : ''));
    if (!S.daily && k === 1 && !tip) { S.bannerSub = 'Par ' + L.par + ' · free bank refills to level ' + SAFE_LEVELS; }
    S.bannerT = tip ? 2.6 : (!S.daily && k === 1 ? 2.2 : 1.5);
  }

  function snapshot() { return { pos: S.pos, broken: S.broken, gemMask: S.gemMask }; }
  function gemIndex(c) { return S.L.gems.indexOf(c); }

  /* ---------- moves ---------- */
  function tryMove(g, d) {
    if (S.phase !== 'play') return;
    if (S.anim) { S.queued = d; return; }
    var r = slide(S.L, S.pos, S.broken, d);
    if (!r || r.loop) {
      /* blocked: a little nudge, no move spent */
      S.squash = 0.18; S.squashDir = d;
      g.sfx('tick');
      return;
    }
    S.undo.push(snapshot());
    if (S.undo.length > 200) S.undo.shift();
    S.moves++; S.totalMoves++;
    if (S.bannerT > 0.35) S.bannerT = 0.35;
    if (!S.daily) { S.bank--; S.bankPop = 0.25; if (S.bank <= 3) TA.tone({ f: 1500, d: 0.04, type: 'square', v: 0.06, at: 0.05 }); }
    /* animation along the path */
    var pts = r.path.map(function (c) { return { x: cellX(c), y: cellY(c), c: c }; });
    S.anim = { r: r, pts: pts, seg: 0, f: 0, speed: 0, d: d, gotGems: 0, crackDone: {} };
    g.sfx('whoosh');
    TA.tone({ noise: true, f: 2400, f2: 900, d: Math.min(0.6, 0.05 * pts.length + 0.08), v: 0.05, hp: true });
    g.fx.spray(S.px, S.py, COL.cyan, 6, Math.atan2(-DY[d], -DX[d]), 0.8, 160);
  }

  function updateAnim(g, dt) {
    var A = S.anim;
    A.speed = Math.min(1150, A.speed + 5200 * dt);
    var dist = A.speed * dt;
    while (dist > 0 && A.seg < A.pts.length - 1) {
      var a = A.pts[A.seg], b = A.pts[A.seg + 1];
      var len = TA.dist(a.x, a.y, b.x, b.y), left = len * (1 - A.f);
      if (dist >= left) {
        dist -= left; A.seg++; A.f = 0;
        enterCell(g, A, A.seg);
      } else { A.f += dist / len; dist = 0; }
    }
    var p = A.pts[A.seg], q = A.pts[Math.min(A.pts.length - 1, A.seg + 1)];
    S.px = TA.lerp(p.x, q.x, A.f); S.py = TA.lerp(p.y, q.y, A.f);
    S.trail.push({ x: S.px, y: S.py, life: 0.25 });
    S.sparkT -= dt;
    if (S.sparkT <= 0 && A.speed > 500) { S.sparkT = 0.04; g.fx.burst(S.px, S.py, '#e8fbff', 1, 60, 1.6, 0.35); }
    if (A.seg >= A.pts.length - 1) endMove(g);
  }

  /* the puck reaches path cell #k */
  function enterCell(g, A, k) {
    var c = A.pts[k].c, prev = A.pts[k - 1].c;
    /* leaving cracked ice breaks it */
    if (S.L.cell[prev] === CRACK && !A.crackDone[prev] && A.r.cracked.indexOf(prev) > -1) {
      A.crackDone[prev] = 1;
      S.broken |= 1 << S.L.cbit[prev];
      var bx = cellX(prev), by = cellY(prev);
      g.fx.burst(bx, by, '#cfefff', 12, 180, 2.4, 0.5);
      S.breakFx.push({ x: bx, y: by, t: 0 });
      TA.tone({ noise: true, f: 5000, f2: 700, d: 0.16, v: 0.16 });
      TA.tone({ f: 1800, f2: 600, d: 0.08, type: 'triangle', v: 0.06 });
    }
    var gi = gemIndex(c);
    if (gi > -1 && !(S.gemMask >> gi & 1)) {
      S.gemMask |= 1 << gi; A.gotGems++;
      g.sfx('coin', 2 + A.gotGems * 2);
      g.fx.burst(cellX(c), cellY(c), COL.pink, 16, 200, 2.6, 0.55);
      g.fx.ring(cellX(c), cellY(c), COL.pink, S.ts * 0.8, 0.35);
      g.fx.text(C(cellX(c), 36, W - 36), cellY(c) - S.ts * 0.5, '+25', COL.pink, 16);
    }
    if (A.r.turns.indexOf(k) > -1) {
      g.sfx('click');
      g.fx.ring(cellX(c), cellY(c), COL.blue, S.ts * 0.7, 0.3);
      A.speed *= 0.82;
    }
  }

  function endMove(g) {
    var A = S.anim, r = A.r;
    S.anim = null;
    S.px = cellX(r.end); S.py = cellY(r.end);
    if (r.won) { clearLevel(g); return; }
    if (r.fell) { startFall(g); return; }
    S.pos = r.end; S.broken = r.broken;
    /* impact against the rock or wall */
    var d = r.dir;
    S.squash = 0.22; S.squashDir = d;
    g.sfx('land');
    TA.tone({ f: 180, f2: 90, d: 0.08, type: 'sine', v: 0.18 });
    g.fx.shake(2.5, 0.12);
    var ex = S.px + DX[d] * S.ts * 0.5, ey = S.py + DY[d] * S.ts * 0.5;
    g.fx.spray(ex, ey, '#bfefff', 9, Math.atan2(-DY[d], -DX[d]), 1.8, 170);
    S.stuck = !S.L.ok[S.pos * S.L.K + S.broken];
    if (S.stuck) { S.warnT = 0; g.sfx('miss'); }
    if (!S.daily && S.bank <= 0) { outOfMoves(g); return; }
    if (S.queued > -1) { var q = S.queued; S.queued = -1; tryMove(g, q); }
  }

  function startFall(g) {
    S.phase = 'fall'; S.phaseT = 0; S.falls++; S.queued = -1;
    S.moves += FALL_PENALTY; S.totalMoves += FALL_PENALTY;
    if (!S.daily) S.bank -= FALL_PENALTY;
    g.sfx('hurt'); g.buzz(40);
    g.fx.shake(7, 0.3); g.fx.flash(COL.violet, 0.22);
    g.fx.burst(S.px, S.py, COL.cyan, 18, 160, 2.6, 0.6);
    g.fx.text(C(S.px, 70, W - 70), S.py - 24, '+' + FALL_PENALTY + ' moves', COL.red, 17);
  }

  function resetLevelState() {
    S.pos = S.L.start; S.broken = 0; S.gemMask = 0; S.undo = []; S.stuck = false;
    S.px = cellX(S.L.start); S.py = cellY(S.L.start); S.trail = []; S.breakFx = [];
  }

  function doUndo(g) {
    if (S.phase !== 'play' || S.anim) return;
    if (!S.undo.length) { g.sfx('miss'); return; }
    var u = S.undo.pop();
    S.pos = u.pos; S.broken = u.broken; S.gemMask = u.gemMask; S.stuck = !S.L.ok[S.pos * S.L.K + S.broken]; S.warnT = 0;
    S.px = cellX(S.pos); S.py = cellY(S.pos); S.trail = [];
    S.btnFlash.undo = 0.3;
    TA.tone({ f: 880, f2: 330, d: 0.12, type: 'triangle', v: 0.16 });
    g.fx.ring(S.px, S.py, COL.cyan, S.ts * 0.7, 0.3);
  }
  function doRestart(g) {
    if (S.phase !== 'play' || S.anim) return;
    if (!S.undo.length) { g.sfx('miss'); return; }
    resetLevelState();
    S.btnFlash.restart = 0.3;
    g.sfx('whoosh');
    g.fx.ring(S.px, S.py, COL.violet, S.ts * 1.1, 0.4);
  }

  function clearLevel(g) {
    var L = S.L, over = S.moves - L.par, base = 100 + 10 * (S.n - 1), pts, perfect = over <= 0;
    if (perfect) { S.streak++; S.perfects++; pts = base + 50 * Math.min(5, S.streak); }
    else { S.streak = 0; pts = Math.max(30, base - 15 * over); }
    var gems = 0; for (var i = 0; i < L.gems.length; i++) if (S.gemMask >> i & 1) gems++;
    var allGems = L.gems.length > 0 && gems === L.gems.length;
    var gemPts = gems * 25 + (allGems ? 50 : 0);
    S.gemsTotal += gems; S.cleared++; S.totalPar += L.par;
    g.addScore(pts + gemPts);
    if (!S.daily && perfect) { S.bank += PERFECT_BONUS_MOVES; S.refillT = 0.6; }
    S.clearInfo = { pts: pts, gemPts: gemPts, gems: gems, of: L.gems.length, all: allGems, perfect: perfect, over: over, moves: S.moves, par: L.par, streak: S.streak };
    S.phase = 'clear'; S.phaseT = 0; S.queued = -1;
    var ex = cellX(L.exit), ey = cellY(L.exit);
    g.sfx(perfect ? 'power' : 'win');
    if (perfect && S.streak > 1) g.sfx('combo', S.streak);
    g.fx.ring(ex, ey, COL.green, S.ts * 2.2, 0.6);
    g.fx.ring(ex, ey, COL.cyan, S.ts * 1.4, 0.45);
    g.fx.burst(ex, ey, COL.green, 26, 280, 3, 0.8);
    g.fx.burst(ex, ey, COL.gold, 12, 200, 2.4, 0.7);
    g.fx.flash(COL.green, 0.16);
    g.fx.text(C(ex, 50, W - 50), ey - S.ts * 0.7, '+' + (pts + gemPts), COL.gold, 24);
    g.buzz(20);
  }

  function nextLevel(g) {
    if (S.daily && S.n >= 5) {
      g.over({
        title: 'Run complete', delay: 500,
        message: 'All five of today\'s levels done in ' + S.totalMoves + ' moves (par ' + S.totalPar + ').',
        stats: [['Perfect', S.perfects + '/5'], ['Gems', S.gemsTotal], ['Falls', S.falls]]
      });
      S.phase = 'finished';
      return;
    }
    loadLevel(g, S.n + 1);
    g.sfx('select');
  }

  /* on the first levels an empty bank refills instead of ending the run */
  function outOfMoves(g) {
    if (!S.daily && S.n <= SAFE_LEVELS) { refillBank(g); return; }
    S.phase = 'done';
    g.fx.shake(5, 0.25);
    g.over({
      title: 'Out of moves', delay: 700,
      message: 'The bank ran dry on level ' + S.n + '. Clear levels near par to keep it full.',
      stats: [['Levels', S.cleared], ['Perfect', S.perfects], ['Gems', S.gemsTotal]]
    });
  }

  function refillBank(g) {
    S.anim = null; S.queued = -1;
    S.bank = S.L.par + S.L.P.slack; S.moves = 0; S.refills++;
    resetLevelState(); S.phase = 'play'; S.refillT = 1.2;
    S.banner = 'BANK REFILLED';
    S.bannerSub = 'Free up to level ' + SAFE_LEVELS + ' · try it again';
    S.bannerT = 2.4;
    g.sfx('power');
    TA.tone({ f: 520, f2: 1040, d: 0.28, type: 'triangle', v: 0.14 });
    g.fx.ring(S.px, S.py, COL.cyan, S.ts * 1.4, 0.5);
    g.fx.burst(374 - 14, 50, COL.cyan, 14, 160, 2.2, 0.5);
    g.fx.text(345, 82, '+' + S.bank, COL.cyan, 18);
  }

  /* ---------- input ---------- */
  function inRect(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
  function skipClear(g) { if (S.phase === 'clear' && S.phaseT > 0.45) nextLevel(g); }

  function down(g, p) {
    S.ptrStart = { x: p.x, y: p.y }; S.swiped = false;
  }
  function move(g, p) {
    if (!S.ptrStart || S.swiped) return;
    var dx = p.x - S.ptrStart.x, dy = p.y - S.ptrStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 26) {
      S.swiped = true;
      if (S.phase === 'clear') { skipClear(g); return; }
      tryMove(g, dirOf(dx, dy));
    }
  }
  function up(g, p, info) {
    var st = S.ptrStart; S.ptrStart = null;
    if (!st || S.swiped) return;
    var dx = p.x - st.x, dy = p.y - st.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) { if (S.phase === 'clear') skipClear(g); else tryMove(g, dirOf(dx, dy)); return; }
    if (S.phase === 'clear') { skipClear(g); return; }
    if (inRect(p, BTN_UNDO)) { doUndo(g); return; }
    if (inRect(p, BTN_RESTART)) { doRestart(g); return; }
    /* tap on the board: slide toward the tap */
    if (p.y > BOARD.y - 10 && p.y < BOARD.y + BOARD.h + 10) {
      var tx = p.x - S.px, ty = p.y - S.py;
      if (Math.max(Math.abs(tx), Math.abs(ty)) > S.ts * 0.5) tryMove(g, dirOf(tx, ty));
    }
  }
  function dirOf(dx, dy) { return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }

  var KEYMAP = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
  function key(g, code) {
    if (S.phase === 'clear') { if (code === 'Space' || code === 'Enter' || KEYMAP[code] != null) skipClear(g); return; }
    if (KEYMAP[code] != null) { tryMove(g, KEYMAP[code]); return; }
    if (code === 'KeyU' || code === 'KeyZ' || code === 'Backspace') doUndo(g);
    else if (code === 'KeyR') doRestart(g);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    if (S.bannerT > 0) S.bannerT -= dt;
    S.btnFlash.undo = Math.max(0, S.btnFlash.undo - dt);
    S.btnFlash.restart = Math.max(0, S.btnFlash.restart - dt);
    S.bankPop = Math.max(0, S.bankPop - dt); S.refillT = Math.max(0, S.refillT - dt);
    if (S.squash > 0) S.squash = Math.max(0, S.squash - dt);
    for (var i = S.trail.length - 1; i >= 0; i--) { S.trail[i].life -= dt; if (S.trail[i].life <= 0) S.trail.splice(i, 1); }
    for (i = S.breakFx.length - 1; i >= 0; i--) { S.breakFx[i].t += dt; if (S.breakFx[i].t > 0.6) S.breakFx.splice(i, 1); }
    if (S.stuck) S.warnT += dt;
    if (S.phase === 'play' && S.anim) updateAnim(g, dt);
    else if (S.phase === 'fall') {
      S.phaseT += dt;
      if (S.phaseT > 0.75) {
        if (!S.daily && S.bank <= 0) { outOfMoves(g); return; }
        resetLevelState(); S.phase = 'play';
        g.fx.ring(S.px, S.py, COL.cyan, S.ts, 0.4);
        g.sfx('spring');
      }
    } else if (S.phase === 'clear') {
      S.phaseT += dt;
      if (S.phaseT > 1.9) nextLevel(g);
    }
  }

  function idle(g, dt) {
    if (!S || !S.trail) return;
    for (var i = S.trail.length - 1; i >= 0; i--) { S.trail[i].life -= dt; if (S.trail[i].life <= 0) S.trail.splice(i, 1); }
    if (S.squash > 0) S.squash = Math.max(0, S.squash - dt);
    for (i = S.breakFx.length - 1; i >= 0; i--) { S.breakFx[i].t += dt; if (S.breakFx[i].t > 0.6) S.breakFx.splice(i, 1); }
  }

  /* ---------- drawing ---------- */
  function hash(i, k) { var h = Math.imul(i * 374761393 + k * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; }

  /* the frozen floor and the rocks never change during a level: draw them once */
  function buildBoard() {
    var L = S.L, ts = S.ts, bw = ts * L.cols, bh = ts * L.rows;
    var c = document.createElement('canvas'); c.width = bw + 24; c.height = bh + 24;
    var x = c.getContext('2d'), o = 12, i;
    x.translate(o, o);
    /* frame glow */
    x.save(); x.shadowColor = COL.cyan; x.shadowBlur = 14;
    x.strokeStyle = 'rgba(53,217,242,0.55)'; x.lineWidth = 2;
    TA.rrect(x, -3, -3, bw + 6, bh + 6, 10); x.stroke(); x.restore();
    var fl = x.createLinearGradient(0, 0, bw, bh);
    fl.addColorStop(0, '#16264a'); fl.addColorStop(0.5, '#122040'); fl.addColorStop(1, '#0f1834');
    x.fillStyle = fl; TA.rrect(x, 0, 0, bw, bh, 8); x.fill();
    x.save(); TA.rrect(x, 0, 0, bw, bh, 8); x.clip();
    /* ice tiles: faint grid and frost streaks */
    for (i = 0; i < L.cell.length; i++) {
      var cx = (i % L.cols) * ts, cy = ((i / L.cols) | 0) * ts;
      if ((i % L.cols + ((i / L.cols) | 0)) % 2) { x.fillStyle = 'rgba(77,141,255,0.05)'; x.fillRect(cx, cy, ts, ts); }
      x.strokeStyle = 'rgba(140,200,255,0.07)'; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, ts - 1, ts - 1);
      if (hash(i, 1) < 0.45) {
        x.strokeStyle = 'rgba(200,235,255,' + (0.06 + hash(i, 2) * 0.08) + ')'; x.lineWidth = 1.2;
        var sx = cx + ts * (0.15 + hash(i, 3) * 0.4), sy = cy + ts * (0.2 + hash(i, 4) * 0.5);
        x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + ts * 0.35, sy - ts * 0.18); x.stroke();
      }
      if (hash(i, 5) < 0.3) { x.fillStyle = 'rgba(230,248,255,0.35)'; x.fillRect(cx + ts * hash(i, 6), cy + ts * hash(i, 7), 1.5, 1.5); }
    }
    /* a soft diagonal sheen across the whole rink */
    var sh = x.createLinearGradient(0, 0, bw, bh);
    sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.42, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(190,240,255,0.06)'); sh.addColorStop(0.58, 'rgba(255,255,255,0)');
    x.fillStyle = sh; x.fillRect(0, 0, bw, bh);
    x.restore();
    /* rocks */
    for (i = 0; i < L.cell.length; i++) if (L.cell[i] === ROCK) drawRock(x, i, ts, L.cols);
    /* start marker */
    var sx0 = (L.start % L.cols + 0.5) * ts, sy0 = (((L.start / L.cols) | 0) + 0.5) * ts;
    x.strokeStyle = 'rgba(53,217,242,0.28)'; x.setLineDash([3, 4]); x.lineWidth = 1.5;
    x.beginPath(); x.arc(sx0, sy0, ts * 0.36, 0, 6.2832); x.stroke(); x.setLineDash([]);
    return c;
  }
  function drawRock(x, i, ts, cols) {
    var cx = (i % cols + 0.5) * ts, cy = (((i / cols) | 0) + 0.5) * ts, n = 6 + Math.floor(hash(i, 8) * 3), k, pts = [];
    for (k = 0; k < n; k++) {
      var a = k / n * 6.2832 + hash(i, 9) * 1.2, rr = ts * (0.36 + hash(i, 10 + k) * 0.1);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92]);
    }
    x.fillStyle = 'rgba(0,0,0,0.35)';
    x.beginPath(); pts.forEach(function (p, j) { if (j) x.lineTo(p[0] + 2, p[1] + 4); else x.moveTo(p[0] + 2, p[1] + 4); }); x.closePath(); x.fill();
    var gr = x.createLinearGradient(cx - ts * 0.4, cy - ts * 0.4, cx + ts * 0.4, cy + ts * 0.4);
    gr.addColorStop(0, '#4a3c86'); gr.addColorStop(1, '#1c1838');
    x.fillStyle = gr;
    x.beginPath(); pts.forEach(function (p, j) { if (j) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath(); x.fill();
    x.save(); x.shadowColor = COL.violet; x.shadowBlur = 8;
    x.strokeStyle = 'rgba(167,139,250,0.85)'; x.lineWidth = 1.6; x.stroke(); x.restore();
    /* facet lines */
    x.strokeStyle = 'rgba(200,185,255,0.22)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); x.lineTo(cx - ts * 0.05, cy - ts * 0.04); x.lineTo(pts[Math.floor(n / 2)][0], pts[Math.floor(n / 2)][1]); x.stroke();
    x.fillStyle = 'rgba(230,220,255,0.25)';
    x.beginPath(); x.arc(cx - ts * 0.13, cy - ts * 0.15, ts * 0.06, 0, 6.2832); x.fill();
  }

  function drawHole(ctx, cx, cy, ts, t, broken) {
    var r = ts * 0.4;
    var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, '#000000'); gr.addColorStop(0.7, '#03040a'); gr.addColorStop(1, '#141a35');
    ctx.fillStyle = gr;
    ctx.beginPath();
    if (broken) {
      for (var k = 0; k < 9; k++) { var a = k / 9 * 6.2832, rr = r * (0.82 + ((k * 37) % 5) * 0.06); if (k) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      ctx.closePath();
    } else ctx.arc(cx, cy, r, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = broken ? 'rgba(220,240,255,0.7)' : 'rgba(244,114,182,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    /* slow swirl so a hole always reads as a hole */
    ctx.strokeStyle = 'rgba(244,114,182,0.25)'; ctx.lineWidth = 1.2;
    for (var s = 0; s < 2; s++) {
      ctx.beginPath(); ctx.arc(cx, cy, r * (0.35 + s * 0.25), t * (1.2 + s * 0.4) + s * 2, t * (1.2 + s * 0.4) + s * 2 + 2.2); ctx.stroke();
    }
  }
  function drawCrack(ctx, i, cx, cy, ts) {
    ctx.fillStyle = 'rgba(190,235,255,0.10)';
    ctx.fillRect(cx - ts / 2 + 2, cy - ts / 2 + 2, ts - 4, ts - 4);
    ctx.strokeStyle = 'rgba(235,250,255,0.75)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (var k = 0; k < 3; k++) {
      var a = hash(i, 20 + k) * 6.2832, x0 = cx, y0 = cy;
      ctx.moveTo(x0, y0);
      for (var s = 1; s <= 3; s++) { var aa = a + (hash(i, 30 + k * 4 + s) - 0.5) * 1.1; x0 += Math.cos(aa) * ts * 0.14; y0 += Math.sin(aa) * ts * 0.14; ctx.lineTo(x0, y0); }
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(235,250,255,0.35)'; ctx.strokeRect(cx - ts / 2 + 3.5, cy - ts / 2 + 3.5, ts - 7, ts - 7);
  }
  function drawArrow(ctx, cx, cy, ts, d, t) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(d * Math.PI / 2);
    ctx.fillStyle = 'rgba(77,141,255,0.16)'; TA.rrect(ctx, -ts * 0.42, -ts * 0.42, ts * 0.84, ts * 0.84, ts * 0.16); ctx.fill();
    ctx.strokeStyle = 'rgba(77,141,255,0.7)'; ctx.lineWidth = 1.4; TA.rrect(ctx, -ts * 0.42, -ts * 0.42, ts * 0.84, ts * 0.84, ts * 0.16); ctx.stroke();
    for (var k = 0; k < 2; k++) {
      var o = ((t * 0.9 + k * 0.5) % 1), y = ts * (0.22 - o * 0.44);
      ctx.globalAlpha = Math.sin(o * Math.PI) * 0.9 + 0.1;
      ctx.strokeStyle = '#9cc2ff'; ctx.lineWidth = ts * 0.09; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-ts * 0.2, y + ts * 0.12); ctx.lineTo(0, y - ts * 0.06); ctx.lineTo(ts * 0.2, y + ts * 0.12); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawExit(ctx, cx, cy, ts, t) {
    var pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    glow(ctx, cx, cy, ts * (0.9 + pulse * 0.2), COL.green, 0.7);
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#0b1408'; ctx.beginPath(); ctx.arc(0, 0, ts * 0.34, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = COL.green; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, ts * 0.34, 0, 6.2832); ctx.stroke();
    ctx.rotate(t * 1.4);
    ctx.strokeStyle = 'rgba(163,230,53,0.65)'; ctx.lineWidth = 1.6; ctx.setLineDash([ts * 0.12, ts * 0.1]);
    ctx.beginPath(); ctx.arc(0, 0, ts * 0.22, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
    ctx.rotate(-t * 2.6);
    ctx.fillStyle = COL.gold;
    for (var k = 0; k < 3; k++) { var a = k * 2.094; ctx.beginPath(); ctx.arc(Math.cos(a) * ts * 0.12, Math.sin(a) * ts * 0.12, ts * 0.035, 0, 6.2832); ctx.fill(); }
    ctx.restore();
  }
  function drawGem(ctx, cx, cy, ts, t, k) {
    var b = Math.sin(t * 3 + k) * ts * 0.04, s = ts * 0.2;
    glow(ctx, cx, cy + b, ts * 0.55, COL.pink, 0.55);
    ctx.save(); ctx.translate(cx, cy + b);
    ctx.fillStyle = COL.pink;
    ctx.beginPath(); ctx.moveTo(0, -s * 1.1); ctx.lineTo(s * 0.85, -s * 0.2); ctx.lineTo(0, s * 1.15); ctx.lineTo(-s * 0.85, -s * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.moveTo(0, -s * 1.1); ctx.lineTo(s * 0.85, -s * 0.2); ctx.lineTo(0, -s * 0.05); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd3ea'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  function drawPuck(ctx, g) {
    var ts = S.ts, r = ts * 0.32, x = S.px, y = S.py, sc = 1, a = 1;
    if (S.phase === 'fall') { var f = C(S.phaseT / 0.55, 0, 1); sc = 1 - f * 0.92; a = 1 - f * 0.7; }
    if (S.phase === 'clear') { var e = C(S.phaseT / 0.4, 0, 1); sc = 1 - e * 0.85; a = 1 - e; }
    if (S.phase === 'finished') a = 0;
    /* trail */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.trail.length; i++) {
      var tr = S.trail[i], k = tr.life / 0.25;
      ctx.globalAlpha = k * 0.35; ctx.fillStyle = COL.cyan;
      ctx.beginPath(); ctx.arc(tr.x, tr.y, r * (0.4 + k * 0.5), 0, 6.2832); ctx.fill();
    }
    ctx.restore();
    if (a <= 0.02) return;
    glow(ctx, x, y, r * 3 * sc, COL.cyan, 0.8 * a);
    ctx.save(); ctx.translate(x, y);
    var sq = S.squash > 0 ? S.squash / 0.22 : 0, sx = 1, sy = 1;
    if (sq) { var hor = S.squashDir % 2 === 1; if (hor) { sx = 1 - sq * 0.28; sy = 1 + sq * 0.18; } else { sy = 1 - sq * 0.28; sx = 1 + sq * 0.18; } ctx.translate(DX[S.squashDir] * sq * 3, DY[S.squashDir] * sq * 3); }
    ctx.scale(sx * sc, sy * sc);
    ctx.globalAlpha = a;
    var pg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.45, '#aef4ff'); pg.addColorStop(1, '#1fa9c4');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#e8fdff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(8,10,18,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, 6.2832); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawBg(ctx, t) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, COL.bg2); bg.addColorStop(1, COL.bg);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    /* drifting snow specks */
    ctx.fillStyle = 'rgba(200,230,255,0.25)';
    for (var i = 0; i < 26; i++) {
      var x = (hash(i, 50) * W + t * (6 + hash(i, 51) * 8)) % W, y = (hash(i, 52) * H + t * (10 + hash(i, 53) * 14)) % H;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }

  function draw(g, ctx) {
    var t = performance.now() / 1000;
    drawBg(ctx, t);
    if (!S || !S.L) return;
    var L = S.L, ts = S.ts, i;
    if (S.boardCanvas) ctx.drawImage(S.boardCanvas, S.ox - 12, S.oy - 12);
    /* dynamic tiles */
    for (i = 0; i < L.cell.length; i++) {
      var ty = L.cell[i];
      if (ty === ICE || ty === ROCK) continue;
      var cx = S.ox + (i % L.cols + 0.5) * ts, cy = S.oy + (((i / L.cols) | 0) + 0.5) * ts;
      if (ty === HOLE) drawHole(ctx, cx, cy, ts, t, false);
      else if (ty === CRACK) { if (S.broken >> L.cbit[i] & 1) drawHole(ctx, cx, cy, ts, t, true); else drawCrack(ctx, i, cx, cy, ts); }
      else if (ty === ARROW) drawArrow(ctx, cx, cy, ts, L.adir[i], t);
      else if (ty === EXIT) drawExit(ctx, cx, cy, ts, t);
    }
    for (i = 0; i < L.gems.length; i++) if (!(S.gemMask >> i & 1)) drawGem(ctx, cellX(L.gems[i]), cellY(L.gems[i]), ts, t, i);
    /* breaking ice flash */
    for (i = 0; i < S.breakFx.length; i++) {
      var b = S.breakFx[i], k = 1 - b.t / 0.6;
      ctx.globalAlpha = k * 0.6; ctx.fillStyle = '#dff6ff';
      ctx.fillRect(b.x - ts / 2 * k, b.y - ts / 2 * k, ts * k, ts * k); ctx.globalAlpha = 1;
    }
    drawPuck(ctx, g);
  }

  function pill(ctx, b, label, icon, on, flash, col) {
    ctx.save();
    ctx.globalAlpha = on ? 1 : 0.45;
    ctx.fillStyle = 'rgba(17,21,34,0.92)'; TA.rrect(ctx, b.x, b.y, b.w, b.h, b.h / 2); ctx.fill();
    if (flash > 0) { ctx.globalAlpha = flash / 0.3 * 0.5; ctx.fillStyle = col; TA.rrect(ctx, b.x, b.y, b.w, b.h, b.h / 2); ctx.fill(); ctx.globalAlpha = on ? 1 : 0.45; }
    ctx.strokeStyle = col; ctx.lineWidth = 2; TA.rrect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, b.h / 2 - 1); ctx.stroke();
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var ix = cx - 44;
    if (icon === 'undo') {
      ctx.beginPath(); ctx.arc(ix + 2, cy + 2, 8, -Math.PI * 0.9, Math.PI * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ix - 9, cy - 6); ctx.lineTo(ix - 6, cy + 2); ctx.lineTo(ix + 1, cy - 4); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(ix, cy, 8, -Math.PI * 0.35, Math.PI * 1.45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ix + 1, cy - 12); ctx.lineTo(ix + 6, cy - 7); ctx.lineTo(ix + 0, cy - 3); ctx.stroke();
    }
    TA.text(ctx, label, cx + 12, cy + 1, 19, '#eef2ff', 'center', '800');
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S || !S.L) return;
    var L = S.L;
    /* top HUD */
    ctx.fillStyle = 'rgba(17,21,34,0.85)'; TA.rrect(ctx, 10, 10, W - 20, 66, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 10.5, 10.5, W - 21, 65, 16); ctx.stroke();
    TA.text(ctx, S.daily ? 'TODAY' : 'LEVEL', 26, 30, 12, COL.dim, 'left', '700');
    TA.text(ctx, S.daily ? S.n + ' / 5' : String(S.n), 26, 54, 26, '#ffffff', 'left', '900');
    /* moves vs par */
    var over = S.moves - L.par, mc = S.moves <= L.par ? COL.green : over <= 2 ? COL.gold : COL.pink;
    TA.text(ctx, 'MOVES', 150, 30, 12, COL.dim, 'center', '700');
    TA.text(ctx, String(S.moves), 150, 54, 26, mc, 'center', '900');
    TA.text(ctx, 'PAR', 205, 30, 12, COL.dim, 'center', '700');
    TA.text(ctx, String(L.par), 205, 54, 26, '#ffffff', 'center', '900');
    /* gems collected */
    var gx = 248;
    for (var i = 0; i < L.gems.length; i++) {
      var got = S.gemMask >> i & 1, x = gx + i * 18;
      ctx.fillStyle = got ? COL.pink : 'rgba(244,114,182,0.22)';
      ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x + 6, 42); ctx.lineTo(x, 52); ctx.lineTo(x - 6, 42); ctx.closePath(); ctx.fill();
    }
    if (!S.daily) {
      var low = S.bank <= 3, bc = low ? COL.red : COL.cyan;
      TA.text(ctx, 'BANK', 374, 30, 12, COL.dim, 'right', '700');
      if (S.refillT > 0) bc = COL.green;
      var pulse = (low ? 1 + Math.sin(g.t * 10) * 0.08 : 1) + S.bankPop * 0.5 + S.refillT * 0.15;
      ctx.save(); ctx.translate(374, 54); ctx.scale(pulse, pulse);
      TA.text(ctx, String(Math.max(0, S.bank)), 0, 0, 26, bc, 'right', '900'); ctx.restore();
    } else {
      for (var k = 0; k < 5; k++) {
        var dx = 318 + k * 13, done = k < S.n - 1 || (k === S.n - 1 && (S.phase === 'clear' || S.phase === 'finished'));
        ctx.fillStyle = done ? COL.green : k === S.n - 1 ? COL.cyan : 'rgba(255,255,255,0.15)';
        ctx.beginPath(); ctx.arc(dx, 43, 4.5, 0, 6.2832); ctx.fill();
      }
    }
    /* stuck warning */
    if (S.stuck && S.phase === 'play' && !S.anim) {
      var a = C(S.warnT * 3, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.88)'; TA.rrect(ctx, W / 2 - 150, BOARD.y + BOARD.h - 40, 300, 30, 15); ctx.fill();
      ctx.strokeStyle = COL.red; ctx.lineWidth = 1.5; TA.rrect(ctx, W / 2 - 150, BOARD.y + BOARD.h - 40, 300, 30, 15); ctx.stroke();
      TA.text(ctx, 'No way to the exit from here: undo or restart', W / 2, BOARD.y + BOARD.h - 25, 13, '#ffd0dc', 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* buttons */
    var can = S.phase === 'play' && S.undo.length > 0;
    pill(ctx, BTN_UNDO, 'Undo', 'undo', can, S.btnFlash.undo, S.stuck ? COL.gold : COL.cyan);
    pill(ctx, BTN_RESTART, 'Restart', 'restart', can, S.btnFlash.restart, S.stuck ? COL.gold : COL.violet);
    /* level banner */
    if (S.bannerT > 0 && S.phase === 'play') {
      var ba = C(S.bannerT / 0.4, 0, 1), by = BOARD.y + 20;
      ctx.globalAlpha = ba;
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 40, by, W - 80, 58, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 40, by, W - 80, 58, 16); ctx.stroke();
      TA.text(ctx, S.banner, W / 2, by + 20, 20, '#ffffff', 'center', '900');
      TA.text(ctx, S.bannerSub, W / 2, by + 42, 13, COL.cyan, 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* first level hint */
    if (S.n === 1 && !S.daily && S.moves === 0 && S.phase === 'play' && S.bannerT <= 0) {
      var ha = 0.6 + 0.4 * Math.sin(g.t * 4);
      ctx.globalAlpha = ha;
      TA.text(ctx, 'Swipe, tap or use arrows to slide to the green exit', W / 2, BOARD.y + BOARD.h + 2, 13, COL.ink, 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* clear card */
    if (S.phase === 'clear' && S.clearInfo) {
      var ci = S.clearInfo, e = TA.ease(S.phaseT / 0.35), cy = 250 + (1 - e) * 30;
      ctx.globalAlpha = C(S.phaseT / 0.25, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.92)'; TA.rrect(ctx, 50, cy, W - 100, 150, 20); ctx.fill();
      ctx.strokeStyle = ci.perfect ? COL.green : COL.cyan; ctx.lineWidth = 2; TA.rrect(ctx, 50, cy, W - 100, 150, 20); ctx.stroke();
      TA.text(ctx, ci.perfect ? (ci.streak > 1 ? 'PERFECT x' + ci.streak : 'PERFECT') : 'CLEAR', W / 2, cy + 32, 28, ci.perfect ? COL.green : '#ffffff', 'center', '900');
      TA.text(ctx, ci.moves + ' moves · par ' + ci.par, W / 2, cy + 64, 15, COL.ink, 'center', '700');
      TA.text(ctx, '+' + ci.pts + (ci.gemPts ? '   gems +' + ci.gemPts : ''), W / 2, cy + 92, 18, COL.gold, 'center', '800');
      var sub = ci.all ? (ci.of > 1 ? 'Every gem!' : 'Gem collected!') : ci.of ? ci.gems + ' of ' + ci.of + (ci.of > 1 ? ' gems' : ' gem') : '';
      if (!S.daily && ci.perfect) sub = (sub ? sub + ' · ' : '') + '+' + PERFECT_BONUS_MOVES + ' bank';
      if (sub) TA.text(ctx, sub, W / 2, cy + 120, 13, ci.all ? COL.pink : COL.dim, 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- go ---------- */
  TA.run({
    slug: 'ice-slide', width: W, height: H, maxScale: 1.25, seedSalt: 23,
    coachDelay: 2.7,
    coachAt: 0.24,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Levels keep coming. Each one adds par plus a few moves to your bank; run dry and the run ends.' },
      { id: 'daily', label: "Today's run", hint: 'The same five levels for everyone today. Fewest moves wins.' }
    ],
    setup: function (g) { newRun(g); },
    update: update, draw: draw, drawTop: drawTop, idle: idle,
    down: down, move: move, up: up, key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__ice = function () { return S; };
    window.__iceApi = { generate: generate, params: params, slide: slide, explore: explore, solveGems: solveGems, canReach: canReach, BTN_UNDO: BTN_UNDO, BTN_RESTART: BTN_RESTART, BOARD: BOARD, cellX: cellX, cellY: cellY, DAILY_SET: DAILY_SET };
  }
})();
