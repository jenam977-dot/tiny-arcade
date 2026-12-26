/* Light Bounce — a laser-mirror rotation puzzle. A fixed emitter shines a
   beam across a grid. Tap tiles to turn them: mirrors and glass splitters
   flip between / and \, wedges turn a quarter at a time and only reflect on
   their bright face. Light every crystal on the board. Walls block light,
   filters tint white light, and coloured crystals need their own colour.
   Every level is built from a working solution (the beam path is laid down
   first), then scrambled, then a solver searches every reachable setting
   and works out par, the fewest taps that light everything. Fewer taps give
   more stars. Endless: ever-harder levels, taps over par spend spare taps.
   Today's run: five fixed seeded levels, scored on taps against par.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];           /* directions 0..3 = N E S W */
  var SLASH = [1, 0, 3, 2], BACK = [3, 2, 1, 0];       /* new direction after "/" and "\" */
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#FF5A6E', ink: '#dfe6ff', dim: '#7d86b3' };
  /* beam colours: 0 white light, 1 pink, 2 gold, 3 green */
  var BEAM = ['#9ef3ff', '#F472B6', '#FFD166', '#A3E635'];
  var BEAM_CORE = ['#ffffff', '#ffe3f2', '#fff4d6', '#f0ffd0'];
  var CRYS = ['#e6f0ff', '#F472B6', '#FFD166', '#A3E635'];
  var NAME = ['clear', 'pink', 'gold', 'green'];
  /* tile types */
  var EMPTY = 0, WALL = 1, EMIT = 2, CRYSTAL = 3, FILTER = 4, MIRROR = 5, WEDGE = 6, SPLIT = 7;
  var BOARD = { x: 12, y: 104, w: 376, h: 440 };
  var DAILY_N = [2, 4, 6, 8, 11];
  var SPARE_START = 8, SPARE_MAX = 12;
  var GROW_SPEED = 26;  /* cells per second the beam front travels after a change */
  var SOLVE_CAP = 60000;

  function nStates(t) { return t === WEDGE ? 4 : 2; }
  function isRot(t) { return t === MIRROR || t === WEDGE || t === SPLIT; }

  /* ---------- glow sprites (cached: radial gradients every frame are slow on phones) ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.6; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    var op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * (a == null ? 0.5 : a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
  }

  /* ---------- beam tracing ----------
     getS(i) gives a rotatable tile's state, or -1 when it is not decided yet
     (the solver uses that to branch). Returns the segments (in cell units),
     the crystals lit (index -> distance along the beam) and, in solver mode,
     the first undecided tile the beam reaches. */
  function trace(L, getS, want) {
    var cols = L.cols, rows = L.rows, cells = L.cells;
    var seen = new Uint8Array(cols * rows * 4);
    var segs = want ? [] : null, info = want ? {} : null, ends = want ? [] : null;
    var lit = {}, litN = 0, reach = want ? {} : null;
    var heads = [];
    for (var e = 0; e < L.emit.length; e++) {
      var ei = L.emit[e];
      heads.push({ i: ei, d: cells[ei].d, c: 0, dist: 0, dep: 0 });
    }
    var guard = 0;
    function seg(x0, y0, x1, y1, d0, len, c) { if (segs) segs.push({ x0: x0, y0: y0, x1: x1, y1: y1, d0: d0, d1: d0 + len, c: c }); }
    while (heads.length) {
      var h = heads.pop();
      while (true) {
        if (++guard > 5000) break;
        var x = h.i % cols, y = (h.i / cols) | 0, d = h.d;
        var cx = x + 0.5, cy = y + 0.5, ex = cx + DX[d] * 0.5, ey = cy + DY[d] * 0.5;
        var nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) {
          seg(cx, cy, ex, ey, h.dist, 0.5, h.c);
          if (ends) ends.push({ x: ex, y: ey, c: h.c, out: true, d: h.dist + 0.5 });
          break;
        }
        var j = ny * cols + nx, cell = cells[j];
        var k = j * 4 + d;
        if (seen[k] & (1 << h.c)) { seg(cx, cy, ex, ey, h.dist, 0.5, h.c); break; }
        seen[k] |= 1 << h.c;
        var t = cell.t, tx = nx + 0.5, ty = ny + 0.5;
        if (t === WALL || t === EMIT) {
          seg(cx, cy, ex, ey, h.dist, 0.5, h.c);
          if (ends) ends.push({ x: ex, y: ey, c: h.c, d: h.dist + 0.5 });
          break;
        }
        if (t === FILTER) {
          if (h.c !== 0 && h.c !== cell.c) {
            seg(cx, cy, ex, ey, h.dist, 0.5, h.c);
            if (ends) ends.push({ x: ex, y: ey, c: h.c, d: h.dist + 0.5 });
            break;
          }
          seg(cx, cy, ex, ey, h.dist, 0.5, h.c);
          seg(ex, ey, tx, ty, h.dist + 0.5, 0.5, cell.c);
          h.c = cell.c; h.i = j; h.dist += 1;
          if (reach && reach[j] == null) reach[j] = h.dist - 0.5;
          continue;
        }
        if (isRot(t)) {
          var s = getS(j);
          if (s < 0) return { unknown: j, lit: lit, litN: litN };
          if (reach && reach[j] == null) reach[j] = h.dist + 0.5;
          var nd;
          if (t === WEDGE) {
            var ent = (d + 2) & 3, a = s, b = (s + 1) & 3;
            if (ent === a) nd = b; else if (ent === b) nd = a;
            else {
              seg(cx, cy, ex, ey, h.dist, 0.5, h.c);
              if (ends) ends.push({ x: ex, y: ey, c: h.c, d: h.dist + 0.5 });
              break;
            }
          } else nd = s === 0 ? SLASH[d] : BACK[d];
          seg(cx, cy, tx, ty, h.dist, 1, h.c);
          h.i = j; h.dist += 1; h.dep++;
          if (t === SPLIT) heads.push({ i: j, d: d, c: h.c, dist: h.dist, dep: h.dep });
          h.d = nd;
          continue;
        }
        /* empty or crystal: straight through */
        seg(cx, cy, tx, ty, h.dist, 1, h.c);
        h.i = j; h.dist += 1;
        if (t === CRYSTAL && (cell.c === 0 || cell.c === h.c) && lit[j] == null) { lit[j] = h.dist; litN++; }
        if (info && t === EMPTY) {
          var o = info[j];
          if (!o) info[j] = { dep: h.dep, c: h.c, dist: h.dist };
          else { o.dep = Math.max(o.dep, h.dep); if (o.c !== h.c) o.c = -1; }
        }
      }
    }
    return { unknown: -1, lit: lit, litN: litN, segs: segs, info: info, ends: ends, reach: reach };
  }

  function stateGetter(L) { return function (i) { return L.cells[i].s; }; }

  /* ---------- solver: fewest taps from the current setting ----------
     Branches only on tiles the beam actually reaches (a tile the light never
     touches can stay as it is), cheapest turn first, with branch and bound. */
  function solve(L, cap) {
    var cells = L.cells, assign = {}, best = Infinity, bestA = null, nodes = 0, nCr = L.crystals.length;
    cap = cap || SOLVE_CAP;
    function getS(i) { var v = assign[i]; return v == null ? -1 : v; }
    function rec(cost) {
      if (++nodes > cap) return;
      var r = trace(L, getS, false);
      if (r.unknown < 0) {
        if (r.litN === nCr && cost < best) { best = cost; bestA = {}; for (var q in assign) bestA[q] = assign[q]; }
        return;
      }
      var i = r.unknown, cell = cells[i], n = nStates(cell.t);
      for (var k = 0; k < n; k++) {
        if (cost + k >= best) break;
        assign[i] = (cell.s + k) % n;
        rec(cost + k);
        if (nodes > cap) break;
      }
      delete assign[i];
    }
    rec(0);
    return { par: best, sol: bestA, nodes: nodes, done: nodes <= cap };
  }

  /* ---------- level generation ---------- */
  function params(n) {
    var sz = n <= 2 ? [5, 6] : n === 3 ? [5, 7] : n === 4 ? [6, 7] : n <= 6 ? [6, 8] : n <= 9 ? [7, 8] : [7, 9];
    var P = { n: n, cols: sz[0], rows: sz[1] };
    P.turns = Math.min(10, 2 + Math.floor(n * 0.62));
    P.wedge = n < 3 ? 0 : Math.min(0.5, 0.3 + (n - 3) * 0.03);
    P.splits = n < 5 ? 0 : n < 9 ? 1 : n < 15 ? 2 : 3;
    P.filters = n < 7 ? 0 : n < 11 ? 1 : 2;
    P.walls = n < 4 ? 0 : Math.min(8, 1 + Math.floor((n - 4) * 0.7));
    P.decoys = Math.min(8, 1 + Math.floor(n * 0.5));
    P.crystals = n === 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : Math.min(6, 3 + Math.floor((n - 7) / 3));
    P.minPar = n === 1 ? 1 : n === 2 ? 2 : Math.min(11, 1 + Math.floor(n * 0.62));
    P.maxPar = P.minPar + 4 + Math.floor(n / 3);
    return P;
  }

  function emptyCell() { return { t: EMPTY, s: 0, c: 0, d: 0 }; }

  function build(P, r) {
    var cols = P.cols, rows = P.rows, N = cols * rows, i;
    var cells = []; for (i = 0; i < N; i++) cells.push(emptyCell());
    var used = new Uint8Array(N);
    var side = r.int(0, 3), ex, ey, ed;
    if (side === 0) { ex = r.int(1, cols - 2); ey = 0; ed = 2; }
    else if (side === 2) { ex = r.int(1, cols - 2); ey = rows - 1; ed = 0; }
    else if (side === 1) { ex = cols - 1; ey = r.int(1, rows - 2); ed = 3; }
    else { ex = 0; ey = r.int(1, rows - 2); ed = 1; }
    var e = ey * cols + ex;
    cells[e] = { t: EMIT, s: 0, c: 0, d: ed }; used[e] = 1;
    var L = { cols: cols, rows: rows, cells: cells, emit: [e], crystals: [] };
    var turns = P.turns, splits = P.splits, filters = P.filters, placed = [], turned = 0;
    var heads = [{ i: e, d: ed, c: 0, run: 0 }], seen = {}, steps = 0;
    function inb(x, y) { return x >= 0 && y >= 0 && x < cols && y < rows; }
    function room(x, y, d) { var k = 0; x += DX[d]; y += DY[d]; while (inb(x, y) && k < 3) { k++; x += DX[d]; y += DY[d]; } return k; }
    while (heads.length && steps < 600) {
      var h = heads.shift();
      while (steps++ < 600) {
        var x = h.i % cols, y = (h.i / cols) | 0, nx = x + DX[h.d], ny = y + DY[h.d];
        if (!inb(nx, ny)) break;
        var j = ny * cols + nx, cell = cells[j], key = j * 16 + h.d * 4 + h.c;
        if (seen[key]) break;
        seen[key] = 1;
        if (cell.t !== EMPTY) {
          if (cell.t === WALL || cell.t === EMIT || cell.t === CRYSTAL) break;
          if (cell.t === FILTER) { if (h.c !== 0 && h.c !== cell.c) break; h.c = cell.c; h.i = j; continue; }
          if (cell.t === WEDGE) {
            var en = (h.d + 2) & 3;
            if (en === cell.s) h.d = (cell.s + 1) & 3; else if (en === ((cell.s + 1) & 3)) h.d = cell.s; else break;
            h.i = j; continue;
          }
          var nd0 = cell.s === 0 ? SLASH[h.d] : BACK[h.d];
          if (cell.t === SPLIT) heads.push({ i: j, d: h.d, c: h.c, run: 0 });
          h.d = nd0; h.i = j; continue;
        }
        if (!used[j]) {
          var edge = !inb(nx + DX[h.d], ny + DY[h.d]);
          var wantTurn = turns > 0 && h.run >= 1 && (edge || r() < 0.38);
          if (turns > 0 && edge && h.run < 1) wantTurn = true;
          if (wantTurn) {
            var opts = [], d1 = (h.d + 1) & 3, d2 = (h.d + 3) & 3;
            if (room(nx, ny, d1) >= 2) opts.push(d1);
            if (room(nx, ny, d2) >= 2) opts.push(d2);
            if (!opts.length) { if (room(nx, ny, d1) >= 1) opts.push(d1); if (room(nx, ny, d2) >= 1) opts.push(d2); }
            if (opts.length) {
              var nd = r.pick(opts), t, s;
              if (splits > 0 && turned >= 1 && r() < 0.4) t = SPLIT;
              else if (r() < P.wedge) t = WEDGE;
              else t = MIRROR;
              if (t === WEDGE) { var ent = (h.d + 2) & 3; s = ((ent + 1) & 3) === nd ? ent : nd; }
              else s = SLASH[h.d] === nd ? 0 : 1;
              cells[j] = { t: t, s: s, c: 0, d: 0 }; used[j] = 1; placed.push(j);
              turns--; turned++;
              if (t === SPLIT) { splits--; if (room(nx, ny, h.d) >= 1) heads.push({ i: j, d: h.d, c: h.c, run: 0 }); }
              h.i = j; h.d = nd; h.run = 0;
              continue;
            }
          }
          if (filters > 0 && h.c === 0 && turned >= 1 && h.run >= 1 && r() < 0.3) {
            cells[j] = { t: FILTER, s: 0, c: r.int(1, 3), d: 0 }; used[j] = 1;
            h.c = cells[j].c; filters--; h.i = j; h.run++;
            continue;
          }
        }
        used[j] = 1; h.i = j; h.run++;
      }
      if (turns > 0 && splits > 0 && !heads.length) break;
    }
    if (turned < Math.max(2, P.turns - 2) || splits > 0 || filters > 0) return null;
    /* the solved light path */
    var tr = trace(L, stateGetter(L), true);
    var onPath = 0;
    for (i = 0; i < placed.length; i++) if (tr.reach[placed[i]] != null) onPath++;
    if (onPath < Math.max(2, P.turns - 2)) return null;
    /* crystals: one near the end of every beam branch, then the deepest cells */
    var cand = [];
    for (var q in tr.info) { var o = tr.info[q]; cand.push({ j: +q, dep: o.dep, c: o.c, dist: o.dist }); }
    if (cand.length < P.crystals + 1) return null;
    var maxDep = 0; cand.forEach(function (o) { maxDep = Math.max(maxDep, o.dep); });
    if (maxDep < Math.min(2, P.turns)) return null;
    var picked = {}, nPick = 0;
    function adj(a, b) { var ax = a % cols, ay = (a / cols) | 0, bx = b % cols, by = (b / cols) | 0; return Math.abs(ax - bx) + Math.abs(ay - by) <= 1; }
    function pick(o) {
      if (picked[o.j]) return false;
      for (var p in picked) if (adj(+p, o.j)) return false;
      picked[o.j] = o; nPick++; return true;
    }
    var deep = cand.filter(function (o) { return o.dep === maxDep; });
    pick(r.pick(deep));
    var guard = 0;
    while (nPick < P.crystals && guard++ < 200) {
      var tw = 0, k;
      for (k = 0; k < cand.length; k++) tw += 1 + cand[k].dep * cand[k].dep * 2;
      var pk = r() * tw, ch = cand[cand.length - 1];
      for (k = 0; k < cand.length; k++) { pk -= 1 + cand[k].dep * cand[k].dep * 2; if (pk <= 0) { ch = cand[k]; break; } }
      if (ch.dep === 0 && P.n > 1 && r() < 0.85) continue;
      pick(ch);
    }
    if (nPick < P.crystals) return null;
    for (var pj in picked) {
      var po = picked[pj];
      cells[+pj] = { t: CRYSTAL, s: 0, c: po.c > 0 && r() < 0.85 ? po.c : 0, d: 0 };
      L.crystals.push(+pj);
    }
    /* decoys and walls go where the solved light never reaches */
    var lit = new Uint8Array(N);
    tr.segs.forEach(function (sg) {
      var mx = Math.floor((sg.x0 + sg.x1) / 2), my = Math.floor((sg.y0 + sg.y1) / 2);
      var gx = Math.floor(sg.x1 - 1e-6 * Math.sign(sg.x1 - sg.x0)), gy = Math.floor(sg.y1 - 1e-6 * Math.sign(sg.y1 - sg.y0));
      if (inb(mx, my)) lit[my * cols + mx] = 1;
      if (inb(gx, gy)) lit[gy * cols + gx] = 1;
    });
    for (i = 0; i < N; i++) if (cells[i].t !== EMPTY) lit[i] = 1;
    function nearPath(i2) {
      var x2 = i2 % cols, y2 = (i2 / cols) | 0;
      for (var dd = 0; dd < 4; dd++) { var ax = x2 + DX[dd], ay = y2 + DY[dd]; if (inb(ax, ay) && lit[ay * cols + ax]) return true; }
      return false;
    }
    var free = [], near = [];
    for (i = 0; i < N; i++) if (!lit[i] && cells[i].t === EMPTY) { free.push(i); if (nearPath(i)) near.push(i); }
    function take(prefNear) {
      var pool = prefNear && near.length ? near : free;
      if (!pool.length) return -1;
      var v = pool[Math.floor(r() * pool.length)];
      var a = free.indexOf(v); if (a > -1) free.splice(a, 1);
      a = near.indexOf(v); if (a > -1) near.splice(a, 1);
      return v;
    }
    for (i = 0; i < P.decoys; i++) {
      var dj = take(r() < 0.8); if (dj < 0) break;
      var dt = P.n >= 5 && r() < 0.18 ? SPLIT : r() < P.wedge ? WEDGE : MIRROR;
      cells[dj] = { t: dt, s: r.int(0, nStates(dt) - 1), c: 0, d: 0 };
    }
    for (i = 0; i < P.walls; i++) {
      var wj = take(r() < 0.6); if (wj < 0) break;
      cells[wj] = { t: WALL, s: 0, c: 0, d: 0 };
    }
    if (P.filters > 0 && r() < 0.5) {
      var fj = take(true);
      if (fj >= 0) cells[fj] = { t: FILTER, s: 0, c: r.int(1, 3), d: 0 };
    }
    /* remember the built solution, then scramble */
    var rot = [];
    for (i = 0; i < N; i++) if (isRot(cells[i].t)) { cells[i].sol = cells[i].s; rot.push(i); }
    for (i = 0; i < rot.length; i++) { var cl = cells[rot[i]]; cl.s = r.int(0, nStates(cl.t) - 1); }
    var pathTiles = placed.filter(function (p) { return tr.reach[p] != null; });
    var wrong = pathTiles.filter(function (p) { return cells[p].s !== cells[p].sol; });
    var want = Math.max(1, Math.ceil(pathTiles.length * 0.7));
    var right = pathTiles.filter(function (p) { return cells[p].s === cells[p].sol; });
    while (wrong.length < want && right.length) {
      var wp = right.splice(Math.floor(r() * right.length), 1)[0];
      var c2 = cells[wp], n2 = nStates(c2.t);
      c2.s = (c2.sol + r.int(1, n2 - 1)) % n2; wrong.push(wp);
    }
    var built = 0;
    for (i = 0; i < rot.length; i++) { var c3 = cells[rot[i]], n3 = nStates(c3.t); built += (c3.sol - c3.s + n3) % n3; }
    L.built = built;
    return L;
  }

  /* Build levels until one passes: the solver must finish, par must sit in
     the level's band, and the built solution proves it can be done. */
  function genLevel(n, seed) {
    var r = TA.rng(seed), P = params(n), L = null, res = null, tries = 0;
    while (tries < 400) {
      tries++;
      if (tries === 120) { P.minPar = Math.max(1, P.minPar - 1); P.maxPar += 2; }
      if (tries === 220) { P.minPar = Math.max(1, P.minPar - 2); P.crystals = Math.max(1, P.crystals - 1); P.turns = Math.max(2, P.turns - 1); }
      if (tries === 320) { P.minPar = 1; P.maxPar = 99; P.splits = 0; P.filters = 0; }
      L = build(P, r);
      if (!L) continue;
      res = solve(L);
      if (!res.done || !(res.par >= P.minPar) || res.par > P.maxPar || res.par > L.built) continue;
      break;
    }
    if (!L || !res || !(res.par >= 1) || res.par === Infinity) {
      /* last resort (never seen in testing): a two-mirror board */
      L = fallback();
      res = solve(L);
    }
    L.n = n; L.par = res.par; L.sol = res.sol; L.tries = tries; L.nodes = res.nodes; L.P = P;
    return L;
  }

  function fallback() {
    var cols = 5, rows = 6, cells = [], i;
    for (i = 0; i < cols * rows; i++) cells.push(emptyCell());
    cells[0 * cols + 1] = { t: EMIT, s: 0, c: 0, d: 2 };
    cells[4 * cols + 1] = { t: MIRROR, s: 0, c: 0, d: 0, sol: 1 };   /* "\" turns the beam east */
    cells[4 * cols + 4] = { t: MIRROR, s: 1, c: 0, d: 0, sol: 0 };
    cells[1 * cols + 4] = { t: CRYSTAL, s: 0, c: 0, d: 0 };
    return { cols: cols, rows: rows, cells: cells, emit: [1], crystals: [1 * cols + 4], built: 2 };
  }

  function hintFor(L) {
    var n = L.n, P = L.P, has = {};
    L.cells.forEach(function (c) { has[c.t] = true; if (c.t === CRYSTAL && c.c) has.colour = true; });
    if (n === 1) return 'Tap a mirror to flip it. Light the crystal.';
    if (n === 2) return 'Light every crystal. Fewer taps, more stars.';
    if (n === 3 && has[WEDGE]) return 'Wedges reflect on their bright face only. Tap turns them.';
    if (n === 4 && has[WALL]) return 'Walls block the light. Find a way around.';
    if (n === 5 && has[SPLIT]) return 'Glass splitters send light two ways at once.';
    if (n === 7 && has[FILTER]) return 'Filters tint white light. Coloured crystals need their colour.';
    if (has.colour) return 'Coloured crystals only light in their own colour.';
    return 'Par ' + L.par + ': light everything in ' + L.par + ' tap' + (L.par === 1 ? '' : 's') + ' for 3 stars.';
  }

  /* ---------- run state ---------- */
  var S = null;

  function newRun(g) {
    S = {
      daily: g.mode === 'daily', n: 0, seedBase: Math.floor(g.rng() * 4294967296),
      spare: SPARE_START, stars: 0, perfect: 0, streak: 0, bestStreak: 0, tapsTotal: 0, parTotal: 0,
      vt: 0, cur: -1, kbd: false, pulse: 0, banner: '', bannerSub: '', bannerT: 0, fail: 0, spareFlash: 0, note: null,
      starPop: [], showStars: 0
    };
    nextLevel(g, true);
  }

  function nextLevel(g, first) {
    S.n++;
    var diff = S.daily ? DAILY_N[S.n - 1] : S.n;
    var L = genLevel(diff, (S.seedBase + S.n * 7919) >>> 0);
    S.L = L; S.cols = L.cols; S.rows = L.rows;
    S.ts = Math.floor(Math.min(BOARD.w / L.cols, BOARD.h / L.rows, 64));
    S.ox = Math.round((W - L.cols * S.ts) / 2);
    S.oy = Math.round(BOARD.y + (BOARD.h - L.rows * S.ts) / 2);
    S.tiles = L.cells.map(function (c, i) {
      var a = c.s * Math.PI / 2;
      return { ang: a, vis: a, vv: 0, bump: 0, deny: 0, lit: 0, litT: 0, delay: ((i % L.cols) + ((i / L.cols) | 0)) * 0.03 };
    });
    S.taps = 0; S.phase = 'intro'; S.phaseT = 0; S.introT = 0;
    S.grow = 0; S.beam = null; S.litShown = {}; S.litCount = 0;
    S.hint = hintFor(L);
    S.banner = S.daily ? 'LEVEL ' + S.n + ' OF 5' : 'LEVEL ' + S.n; S.bannerSub = 'Par ' + L.par; S.bannerT = 1.3;
    S.showStars = 0; S.starPop = [];
    if (S.cur < 0 || S.cur >= L.cells.length) S.cur = Math.floor(L.cells.length / 2);
    retrace();
    S.tutorial = S.n === 1 && !S.daily ? pickTutorial() : -1;
    g.stat('level', S.daily ? S.n + '/5' : S.n);
    g.stat('spare', S.daily ? '—' : S.spare);
    if (!first && g.state() === 'play') g.sfx('power');
  }

  /* level 1 only: point at the next tile to turn, nearest the emitter first */
  function pickTutorial() {
    var tr = solve(S.L, 4000), best = -1, bestD = 1e9;
    if (!tr.sol) return -1;
    for (var q in tr.sol) {
      if (tr.sol[q] === S.L.cells[+q].s) continue;
      var rd = S.beam.reach[+q]; rd = rd == null ? 1e6 + (+q) : rd;
      if (rd < bestD) { bestD = rd; best = +q; }
    }
    return best;
  }

  function retrace() {
    S.beam = trace(S.L, stateGetter(S.L), true);
    var m = 0;
    S.beam.segs.forEach(function (sg) { if (sg.d1 > m) m = sg.d1; });
    S.beamMax = m;
  }

  function solvedNow() { return S.beam.litN === S.L.crystals.length; }
  function starsFor(taps, par) { return taps <= par ? 3 : taps <= par + 2 ? 2 : 1; }

  function tileXY(i) { return { x: S.ox + (i % S.cols + 0.5) * S.ts, y: S.oy + (((i / S.cols) | 0) + 0.5) * S.ts }; }
  function tileAt(x, y) {
    var c = Math.floor((x - S.ox) / S.ts), r = Math.floor((y - S.oy) / S.ts);
    if (c < 0 || r < 0 || c >= S.cols || r >= S.rows) return -1;
    return r * S.cols + c;
  }
  function ftext(g, x, y, str, color, size) {
    var half = String(str).length * size * 0.32 + 6;
    g.fx.text(C(x, half, W - half), Math.max(size, y), str, color, size);
  }

  /* ---------- sound ---------- */
  function sndTurn(t) {
    var f = t === WEDGE ? 520 : t === SPLIT ? 1180 : 860;
    TA.tone({ f: f, f2: f * 1.45, d: 0.055, type: 'triangle', v: 0.13 });
    TA.tone({ noise: true, f: 5200, d: 0.035, v: 0.06, hp: true });
  }
  function sndLight(k) {
    var f = TA.note(Math.min(13, 2 + k * 2), 392);
    TA.tone({ f: f, d: 0.5, type: 'sine', v: 0.16 });
    TA.tone({ f: f * 2, d: 0.32, type: 'sine', v: 0.06, at: 0.02 });
    TA.tone({ f: f * 3.01, d: 0.18, type: 'triangle', v: 0.03, at: 0.03 });
  }
  function sndDim() { TA.tone({ f: 420, f2: 260, d: 0.14, type: 'sine', v: 0.08 }); }
  function sndOver() { TA.tone({ f: 180, f2: 120, d: 0.09, type: 'square', v: 0.07 }); }
  function sndPowerDown() {
    TA.tone({ f: 600, f2: 70, d: 0.9, type: 'sawtooth', v: 0.14 });
    TA.tone({ noise: true, f: 1400, f2: 120, d: 0.7, v: 0.16 });
  }
  function sndClear(stars) {
    [0, 2, 4, 7, 9].slice(0, 2 + stars).forEach(function (s, i) {
      TA.tone({ f: TA.note(s + 2, 392), d: 0.4, type: 'triangle', v: 0.11, at: i * 0.07 });
      TA.tone({ f: TA.note(s + 2, 392) * 2, d: 0.25, type: 'sine', v: 0.05, at: 0.03 + i * 0.07 });
    });
  }

  /* ---------- actions ---------- */
  function tapCell(g, i) {
    if (!S || (S.phase !== 'play' && S.phase !== 'intro') || i < 0) return false;
    var cell = S.L.cells[i], tl = S.tiles[i], c = tileXY(i);
    if (!isRot(cell.t)) {
      tl.deny = 0.3;
      if (cell.t !== EMPTY) g.sfx('miss');
      return false;
    }
    var n = nStates(cell.t);
    cell.s = (cell.s + 1) % n;
    tl.ang += Math.PI / 2; tl.bump = 1;
    S.taps++; S.tapsTotal++;
    sndTurn(cell.t); g.buzz(6);
    g.fx.ring(c.x, c.y, cell.t === WEDGE ? COL.violet : COL.blue, S.ts * 0.55, 0.22);
    if (S.taps > S.L.par) {
      if (!S.daily) {
        S.spare = Math.max(0, S.spare - 1); S.spareFlash = 1;
        g.stat('spare', S.spare);
        S.note = { str: '-1', col: COL.red, t: 1.1 };
      }
      sndOver();
    }
    var wasReach = S.beam.reach[i];
    retrace();
    if (S.tutorial >= 0) S.tutorial = pickTutorial();
    var nowReach = S.beam.reach[i];
    if (wasReach != null || nowReach != null) S.grow = Math.min(S.grow, Math.min(wasReach == null ? 1e9 : wasReach, nowReach == null ? 1e9 : nowReach));
    S.phase = 'play';
    return true;
  }

  function startClear(g) {
    var L = S.L, st = starsFor(S.taps, L.par);
    S.phase = 'clear'; S.phaseT = 0;
    S.stars += st; S.parTotal += L.par;
    var pts;
    if (S.daily) {
      pts = Math.max(60, 300 - 40 * (S.taps - L.par));
      if (st === 3) { S.perfect++; S.streak++; } else S.streak = 0;
    } else {
      var base = 100 + 20 * (S.n - 1), mult = st === 3 ? 2 : st === 2 ? 1.5 : 1;
      if (st === 3) { S.perfect++; S.streak++; } else S.streak = 0;
      var sm = st === 3 ? 1 + 0.25 * Math.min(4, S.streak - 1) : 1;
      pts = Math.round(base * mult * sm) + L.crystals.length * 10;
      var gain = st === 3 ? 2 : st === 2 ? 1 : 0;
      if (gain) {
        var before = S.spare;
        S.spare = Math.min(SPARE_MAX, S.spare + gain);
        if (S.spare > before) S.note = { str: '+' + (S.spare - before), col: COL.green, t: 1.6 };
        g.stat('spare', S.spare);
      }
    }
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    g.addScore(pts);
    S.clearPts = pts; S.clearStars = st;
    S.banner = st === 3 ? (S.streak > 1 ? 'PERFECT x' + S.streak : 'PERFECT') : 'ALL LIT';
    S.bannerSub = '+' + pts + '   ' + S.taps + ' tap' + (S.taps === 1 ? '' : 's') + ' / par ' + L.par;
    S.bannerT = 2.0;
    S.showStars = st; S.starPop = [0, 0, 0];
    S.pulse = 1.4;
    g.fx.flash(st === 3 ? COL.gold : COL.cyan, 0.2);
    g.fx.shake(4, 0.2);
    L.crystals.forEach(function (j, k) {
      var cc = tileXY(j), col = CRYS[L.cells[j].c];
      g.fx.burst(cc.x, cc.y, col, 22, 260, 3);
      g.fx.burst(cc.x, cc.y, '#ffffff', 8, 160, 2);
      g.fx.ring(cc.x, cc.y, col, S.ts * 1.4, 0.55);
    });
    sndClear(st); g.buzz(25);
    if (st === 3 && S.streak > 1) g.sfx('combo', S.streak + 2);
  }

  function startFail(g) {
    S.phase = 'fail'; S.phaseT = 0; S.fail = 1;
    sndPowerDown();
    g.fx.shake(8, 0.4); g.fx.flash(COL.red, 0.22); g.buzz([40, 30, 60]);
    var e = tileXY(S.L.emit[0]);
    g.fx.burst(e.x, e.y, COL.red, 24, 200, 3);
    S.banner = 'OUT OF TAPS'; S.bannerSub = 'The emitter powers down'; S.bannerT = 1.6;
  }

  function endRun(g, won) {
    var st = [['Level', S.daily ? S.n + '/5' : S.n], ['Stars', S.stars], ['Perfect', S.perfect], ['Taps', S.tapsTotal + ' / par ' + S.parTotal]];
    g.over({
      title: won ? 'Today\'s run complete' : 'Out of taps',
      message: won ? 'All five of today\'s boards lit. Same boards for everyone, new ones tomorrow.'
        : 'Your spare taps ran out on level ' + S.n + '. Finish at par to earn spare taps back.',
      stats: st, delay: 300
    });
  }

  /* ---------- update ---------- */
  function animate(g, dt) {
    S.vt += dt;
    var steps = Math.max(1, Math.ceil(dt / (1 / 120))), hs = dt / steps, i, t;
    for (i = 0; i < S.tiles.length; i++) {
      t = S.tiles[i];
      if (t.vis !== t.ang || t.vv !== 0) {
        for (var k = 0; k < steps; k++) { t.vv += (900 * (t.ang - t.vis) - 36 * t.vv) * hs; t.vis += t.vv * hs; }
        if (Math.abs(t.ang - t.vis) < 0.002 && Math.abs(t.vv) < 0.02) { t.vis = t.ang; t.vv = 0; }
      }
      if (t.bump > 0) t.bump = Math.max(0, t.bump - dt * 6);
      if (t.deny > 0) t.deny = Math.max(0, t.deny - dt);
      t.pop = TA.ease((S.introT - t.delay) / 0.3);
      if (t.lit > 0) t.litT += dt;
    }
    if (S.pulse > 0) S.pulse = Math.max(0, S.pulse - dt * 1.6);
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.spareFlash > 0) S.spareFlash = Math.max(0, S.spareFlash - dt * 2);
    if (S.note) { S.note.t -= dt; if (S.note.t <= 0) S.note = null; }
    for (i = 0; i < S.starPop.length; i++) if (S.phaseT > 0.25 + i * 0.22) S.starPop[i] = Math.min(1, S.starPop[i] + dt * 5);
    /* beam front grows from the last change */
    var growing = S.grow < S.beamMax;
    if (S.introT > 0.35) S.grow = Math.min(S.beamMax, S.grow + dt * GROW_SPEED);
    /* crystal light shows only once the beam front reaches it */
    var L = S.L, lit = S.beam.lit, count = 0;
    for (i = 0; i < L.crystals.length; i++) {
      var j = L.crystals[i], on = lit[j] != null && lit[j] <= S.grow + 0.01 && !(S.failed && S.fail < 0.45), tl = S.tiles[j];
      if (on) count++;
      if (on && !S.litShown[j]) {
        S.litShown[j] = true; tl.lit = 1; tl.litT = 0;
        var c = tileXY(j), col = CRYS[L.cells[j].c];
        if (g.state() === 'play') {
          g.fx.ring(c.x, c.y, col, S.ts * 0.9, 0.4);
          g.fx.burst(c.x, c.y, col, 12, 180, 2.4);
          ftext(g, c.x, c.y - S.ts * 0.45, 'LIT', col, 13);
          sndLight(count);
          S.pulse = Math.max(S.pulse, 1);
        }
      } else if (!on && S.litShown[j]) {
        S.litShown[j] = false; tl.lit = 0;
        if (g.state() === 'play') sndDim();
      }
    }
    S.litCount = count;
    return growing;
  }

  function update(g, dt) {
    animate(g, dt);
    S.phaseT += dt; S.introT += dt;
    var settled = S.grow >= S.beamMax - 1e-6 && S.introT > 0.35;
    if (S.phase === 'intro') {
      if (S.introT > 0.9 && settled) S.phase = 'play';
    } else if (S.phase === 'play') {
      if (settled && solvedNow() && S.litCount === S.L.crystals.length) startClear(g);
      else if (settled && !S.daily && S.spare <= 0 && S.taps > S.L.par) startFail(g);
    } else if (S.phase === 'clear') {
      if (S.phaseT > 1.9) {
        if (S.daily && S.n >= 5) { S.phase = 'done'; endRun(g, true); }
        else nextLevel(g, false);
      }
    } else if (S.phase === 'fail') {
      S.fail = Math.max(0, 1 - S.phaseT / 1.1);
      if (S.phaseT > 1.3) { S.phase = 'done'; endRun(g, false); }
    }
  }

  function idle(g, dt) { if (S) animate(g, dt); if (S) S.introT += dt; }

  /* ---------- drawing ---------- */
  var bgCanvas = null;
  function drawBg(ctx) {
    if (!bgCanvas) {
      bgCanvas = document.createElement('canvas'); bgCanvas.width = W * 2; bgCanvas.height = H * 2;
      var b = bgCanvas.getContext('2d'); b.scale(2, 2);
      b.fillStyle = '#080A12'; b.fillRect(0, 0, W, H);
      var gr = b.createRadialGradient(W / 2, 330, 20, W / 2, 330, 400);
      gr.addColorStop(0, 'rgba(139,92,246,0.20)'); gr.addColorStop(0.55, 'rgba(77,141,255,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      b.fillStyle = 'rgba(160,180,255,0.07)';
      for (var y = 10; y < H; y += 22) for (var x = 10 + ((y / 22) % 2) * 11; x < W; x += 22) { b.beginPath(); b.arc(x, y, 0.9, 0, TAU); b.fill(); }
    }
    ctx.drawImage(bgCanvas, 0, 0, W, H);
  }

  function drawDiamond(ctx, x, y, w, h) {
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h); ctx.lineTo(x - w, y); ctx.closePath();
  }

  function drawTile(ctx, i, cell, tl, ts) {
    var h = ts / 2, c = tileXY(i), t = cell.t;
    var sc = (tl.pop == null ? 1 : tl.pop) * (1 + 0.1 * Math.sin(tl.bump * Math.PI));
    if (sc <= 0.01) return;
    var shx = tl.deny > 0 ? Math.sin(tl.deny * 60) * 3 * (tl.deny / 0.3) : 0;
    ctx.save();
    ctx.translate(c.x + shx, c.y);
    if (sc !== 1) ctx.scale(sc, sc);
    if (isRot(t)) {
      /* turnable tiles sit on a raised plate */
      ctx.fillStyle = '#161b38';
      TA.rrect(ctx, -h + 3, -h + 3, ts - 6, ts - 6, Math.max(6, ts * 0.16)); ctx.fill();
      ctx.strokeStyle = t === WEDGE ? 'rgba(139,92,246,0.55)' : 'rgba(77,141,255,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      var dot = h - Math.max(6, ts * 0.13);
      for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc((k & 1 ? 1 : -1) * dot, (k & 2 ? 1 : -1) * dot, Math.max(1.3, ts * 0.025), 0, TAU); ctx.fill(); }
      ctx.rotate(tl.vis);
      var L0 = h * 0.8;
      if (t === MIRROR) {
        /* base drawing is "/" */
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = Math.max(7, ts * 0.17);
        ctx.beginPath(); ctx.moveTo(-L0 * 0.72, L0 * 0.72); ctx.lineTo(L0 * 0.72, -L0 * 0.72); ctx.stroke();
        ctx.strokeStyle = '#eef2ff'; ctx.lineWidth = Math.max(3, ts * 0.075);
        ctx.beginPath(); ctx.moveTo(-L0 * 0.72, L0 * 0.72); ctx.lineTo(L0 * 0.72, -L0 * 0.72); ctx.stroke();
        ctx.fillStyle = '#8B5CF6'; ctx.beginPath(); ctx.arc(0, 0, Math.max(2.5, ts * 0.06), 0, TAU); ctx.fill();
      } else if (t === SPLIT) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(53,217,242,0.22)'; ctx.lineWidth = Math.max(9, ts * 0.2);
        ctx.beginPath(); ctx.moveTo(-L0 * 0.72, L0 * 0.72); ctx.lineTo(L0 * 0.72, -L0 * 0.72); ctx.stroke();
        ctx.strokeStyle = 'rgba(158,243,255,0.9)'; ctx.lineWidth = 1.6;
        var o = Math.max(2.5, ts * 0.05);
        for (var sgn = -1; sgn <= 1; sgn += 2) {
          ctx.beginPath(); ctx.moveTo(-L0 * 0.72 + sgn * o * 0.7, L0 * 0.72 + sgn * o * 0.7); ctx.lineTo(L0 * 0.72 + sgn * o * 0.7, -L0 * 0.72 + sgn * o * 0.7); ctx.stroke();
        }
        ctx.fillStyle = '#35D9F2'; drawDiamond(ctx, 0, 0, Math.max(3, ts * 0.07), Math.max(3, ts * 0.07)); ctx.fill();
      } else {
        /* wedge, base state connects N and E: solid half in the lower left, bright face "\" */
        var q = h * 0.78;
        var gr = ctx.createLinearGradient(-q, q, 0, 0);
        gr.addColorStop(0, '#2a1a5e'); gr.addColorStop(1, '#46309a');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(-q, -q); ctx.lineTo(-q, q); ctx.lineTo(q, q); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(139,92,246,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = Math.max(6, ts * 0.13);
        ctx.beginPath(); ctx.moveTo(-q, -q); ctx.lineTo(q, q); ctx.stroke();
        ctx.strokeStyle = '#d9fbff'; ctx.lineWidth = Math.max(2.5, ts * 0.06);
        ctx.beginPath(); ctx.moveTo(-q, -q); ctx.lineTo(q, q); ctx.stroke();
      }
    } else if (t === WALL) {
      ctx.fillStyle = '#222845';
      TA.rrect(ctx, -h + 2, -h + 2, ts - 4, ts - 4, Math.max(4, ts * 0.1)); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(244,114,182,0.14)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var z = -ts; z < ts; z += Math.max(7, ts * 0.18)) { ctx.moveTo(z, -h); ctx.lineTo(z + ts, h); }
      ctx.stroke(); ctx.restore();
      ctx.strokeStyle = 'rgba(190,200,240,0.25)'; ctx.lineWidth = 1.5;
      TA.rrect(ctx, -h + 2, -h + 2, ts - 4, ts - 4, Math.max(4, ts * 0.1)); ctx.stroke();
    } else if (t === FILTER) {
      var fc = BEAM[cell.c], fq = h * 0.72;
      ctx.globalAlpha = 0.2; ctx.fillStyle = fc;
      TA.rrect(ctx, -fq, -fq, fq * 2, fq * 2, 6); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = fc; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-fq * 0.5, -fq); ctx.lineTo(-fq * 0.5, fq); ctx.moveTo(0, -fq); ctx.lineTo(0, fq); ctx.moveTo(fq * 0.5, -fq); ctx.lineTo(fq * 0.5, fq); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (t === EMIT) {
      ctx.rotate(cell.d * Math.PI / 2);   /* base drawing points north */
      var pulse = 0.5 + 0.5 * Math.sin(S.vt * 5);
      glow(ctx, 0, -h * 0.35, h * 1.1, COL.cyan, 0.35 + pulse * 0.25);
      ctx.fillStyle = '#1d2250';
      TA.rrect(ctx, -h * 0.72, -h * 0.5, h * 1.44, h * 1.26, 8); ctx.fill();
      ctx.strokeStyle = COL.violet; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#2c3470';
      ctx.fillRect(-h * 0.28, -h * 0.82, h * 0.56, h * 0.36);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, -h * 0.62, h * 0.17, 0, TAU); ctx.fill();
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(139,92,246,0.7)';
      for (var v = -1; v <= 1; v++) ctx.fillRect(v * h * 0.3 - 2, h * 0.2, 4, h * 0.38);
    } else if (t === CRYSTAL) {
      var col = CRYS[cell.c], on = tl.lit > 0, w = h * 0.42, hh = h * 0.66;
      if (on) {
        var p = 0.5 + 0.5 * Math.sin(S.vt * 6 + i);
        var pop = tl.litT < 0.3 ? 1 + 0.35 * Math.sin(tl.litT / 0.3 * Math.PI) : 1;
        glow(ctx, 0, 0, h * (1.5 + 0.25 * p) * pop, col, 0.55 + 0.25 * p);
        ctx.scale(pop, pop);
        ctx.fillStyle = col; drawDiamond(ctx, 0, 0, w, hh); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(w * 0.45, -hh * 0.1); ctx.lineTo(0, hh * 0.25); ctx.lineTo(-w * 0.3, -hh * 0.15); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; drawDiamond(ctx, 0, 0, w, hh); ctx.stroke();
        ctx.rotate(S.vt * 1.5);
        ctx.fillStyle = '#ffffff';
        for (var sp = 0; sp < 4; sp++) { var a = sp * Math.PI / 2; ctx.beginPath(); ctx.arc(Math.cos(a) * h * 0.8, Math.sin(a) * h * 0.8, 1.6, 0, TAU); ctx.fill(); }
      } else {
        glow(ctx, 0, 0, h * 0.9, col, 0.12);
        ctx.fillStyle = 'rgba(20,24,50,0.95)'; drawDiamond(ctx, 0, 0, w, hh); ctx.fill();
        ctx.strokeStyle = col; ctx.globalAlpha = 0.85; ctx.lineWidth = 2; drawDiamond(ctx, 0, 0, w, hh); ctx.stroke();
        ctx.globalAlpha = 0.4; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(w, 0); ctx.moveTo(0, -hh); ctx.lineTo(0, hh); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  function drawBeam(ctx) {
    var segs = S.beam.segs, ts = S.ts, ox = S.ox, oy = S.oy, grow = S.grow;
    var fade = S.failed ? S.fail : 1;
    if (fade <= 0.01) return;
    var flick = S.failed ? (Math.random() < 0.3 ? 0.3 : 1) : 1;
    var pulse = 0.85 + 0.15 * Math.sin(S.vt * 9) + S.pulse * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    var widths = [ts * 0.34 * (1 + S.pulse * 0.25), 5.5, 2], alphas = [0.16, 0.5, 0.95];
    for (var pass = 0; pass < 3; pass++) {
      for (var cIdx = 0; cIdx < 4; cIdx++) {
        var any = false;
        ctx.beginPath();
        for (var k = 0; k < segs.length; k++) {
          var sg = segs[k];
          if (sg.c !== cIdx || sg.d0 >= grow) continue;
          var f = Math.min(1, (grow - sg.d0) / (sg.d1 - sg.d0));
          ctx.moveTo(ox + sg.x0 * ts, oy + sg.y0 * ts);
          ctx.lineTo(ox + (sg.x0 + (sg.x1 - sg.x0) * f) * ts, oy + (sg.y0 + (sg.y1 - sg.y0) * f) * ts);
          any = true;
        }
        if (!any) continue;
        ctx.globalAlpha = Math.min(1, alphas[pass] * (pass === 0 ? pulse : 1) * fade * flick);
        ctx.strokeStyle = pass === 2 ? BEAM_CORE[cIdx] : BEAM[cIdx];
        ctx.lineWidth = widths[pass];
        ctx.stroke();
      }
    }
    /* photons running along the light */
    ctx.globalAlpha = 0.9 * fade;
    var spacing = 0.9, off = (S.vt * 4.5) % spacing;
    for (var m = 0; m < segs.length; m++) {
      var s2 = segs[m];
      if (s2.d0 >= grow) continue;
      var end = Math.min(s2.d1, grow);
      var first = Math.ceil((s2.d0 - off) / spacing) * spacing + off;
      for (var dd = first; dd < end; dd += spacing) {
        var u = (dd - s2.d0) / (s2.d1 - s2.d0);
        var px = ox + (s2.x0 + (s2.x1 - s2.x0) * u) * ts, py = oy + (s2.y0 + (s2.y1 - s2.y0) * u) * ts;
        ctx.fillStyle = BEAM_CORE[s2.c];
        ctx.beginPath(); ctx.arc(px, py, 1.8 + S.pulse, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
    /* soft glints on every tile the light bounces off */
    var reach = S.beam.reach;
    for (var rk in reach) {
      if (reach[rk] > grow) continue;
      var ri = +rk, rc = tileXY(ri);
      if (isRot(S.L.cells[ri].t)) glow(ctx, rc.x, rc.y, ts * 0.42 * (1 + 0.15 * Math.sin(S.vt * 7 + ri)), '#ffffff', 0.28 * fade);
    }
    /* impact sparks where the light stops, and the growing front */
    var ends = S.beam.ends;
    for (var e = 0; e < ends.length; e++) {
      var en = ends[e];
      if (en.d > grow + 0.01) continue;
      var x = ox + en.x * ts, y = oy + en.y * ts;
      glow(ctx, x, y, ts * (en.out ? 0.35 : 0.45) * (0.9 + 0.2 * Math.sin(S.vt * 12 + e)), BEAM[en.c], 0.6 * fade);
    }
    if (grow < S.beamMax) {
      for (var n = 0; n < segs.length; n++) {
        var s3 = segs[n];
        if (grow > s3.d0 && grow <= s3.d1) {
          var u2 = (grow - s3.d0) / (s3.d1 - s3.d0);
          glow(ctx, ox + (s3.x0 + (s3.x1 - s3.x0) * u2) * ts, oy + (s3.y0 + (s3.y1 - s3.y0) * u2) * ts, ts * 0.5, '#ffffff', 0.8);
        }
      }
    }
  }

  function draw(g, ctx) {
    drawBg(ctx);
    if (!S) return;
    var ts = S.ts, L = S.L, i;
    /* board panel */
    ctx.save();
    ctx.fillStyle = 'rgba(17,21,34,0.92)';
    TA.rrect(ctx, S.ox - 8, S.oy - 8, S.cols * ts + 16, S.rows * ts + 16, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    /* empty slots */
    ctx.fillStyle = 'rgba(77,141,255,0.05)';
    for (i = 0; i < L.cells.length; i++) {
      var tl = S.tiles[i];
      if (tl.pop <= 0.01) continue;
      var c = tileXY(i), sz = (ts - 6) * tl.pop;
      TA.rrect(ctx, c.x - sz / 2, c.y - sz / 2, sz, sz, 6); ctx.fill();
    }
    /* walls, filters and emitter under the beam; mirrors and crystals over it */
    for (i = 0; i < L.cells.length; i++) { var t = L.cells[i].t; if (t === WALL || t === FILTER) drawTile(ctx, i, L.cells[i], S.tiles[i], ts); }
    for (i = 0; i < L.cells.length; i++) if (isRot(L.cells[i].t)) drawTile(ctx, i, L.cells[i], S.tiles[i], ts);
    if (S.introT > 0.3) drawBeam(ctx);
    for (i = 0; i < L.cells.length; i++) { var t2 = L.cells[i].t; if (t2 === CRYSTAL || t2 === EMIT) drawTile(ctx, i, L.cells[i], S.tiles[i], ts); }
    /* tutorial pointer on the first level */
    if (S.tutorial >= 0 && S.phase !== 'clear' && S.introT > 1.0) {
      var tc = tileXY(S.tutorial), pp = 0.5 + 0.5 * Math.sin(S.vt * 5);
      ctx.save();
      ctx.strokeStyle = COL.gold; ctx.globalAlpha = 0.5 + pp * 0.5; ctx.lineWidth = 3;
      TA.rrect(ctx, tc.x - ts / 2 + 1, tc.y - ts / 2 + 1, ts - 2, ts - 2, 10); ctx.stroke();
      ctx.restore();
      TA.text(ctx, 'TAP', tc.x, tc.y + ts * 0.5 + 12, 13, COL.gold, 'center', '900');
    }
    /* keyboard cursor */
    if (S.kbd && S.cur >= 0 && (S.phase === 'play' || S.phase === 'intro')) {
      var kc = tileXY(S.cur);
      ctx.save();
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(S.vt * 8);
      TA.rrect(ctx, kc.x - ts / 2 + 2, kc.y - ts / 2 + 2, ts - 4, ts - 4, 9); ctx.stroke();
      ctx.restore();
    }
  }

  var wrapCache = { str: null, lines: null };
  function wrapLines(ctx, str, maxW, font) {
    if (wrapCache.str === str) return wrapCache.lines;
    ctx.save(); ctx.font = font;
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var tryS = cur ? cur + ' ' + words[i] : words[i];
      if (cur && ctx.measureText(tryS).width > maxW) { lines.push(cur); cur = words[i]; } else cur = tryS;
    }
    if (cur) lines.push(cur);
    ctx.restore();
    wrapCache.str = str; wrapCache.lines = lines;
    return lines;
  }

  function starShape(ctx, x, y, r) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var L = S.L;
    /* top bar */
    TA.text(ctx, S.daily ? 'TODAY ' + S.n + '/5' : 'LEVEL ' + S.n, 18, 26, 15, COL.ink, 'left', '900');
    var cur = S.phase === 'clear' ? S.clearStars : starsFor(S.taps, L.par);
    for (var k = 0; k < 3; k++) {
      var x = W - 72 + k * 24;
      starShape(ctx, x, 26, 9);
      if (k < cur) { ctx.fillStyle = COL.gold; ctx.fill(); }
      else { ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    var over = S.taps > L.par;
    TA.text(ctx, 'TAPS', W / 2 - 46, 22, 11, COL.dim, 'center', '800');
    TA.text(ctx, String(S.taps), W / 2 - 46, 44, 26, over ? COL.pink : '#ffffff', 'center', '900');
    TA.text(ctx, 'PAR', W / 2 + 46, 22, 11, COL.dim, 'center', '800');
    TA.text(ctx, String(L.par), W / 2 + 46, 44, 26, COL.gold, 'center', '900');
    ctx.fillStyle = 'rgba(223,230,255,0.25)'; ctx.fillRect(W / 2 - 1, 18, 2, 32);
    /* spare taps or daily progress */
    if (!S.daily) {
      TA.text(ctx, 'SPARE', 18, 52, 11, COL.dim, 'left', '800');
      if (S.note) {
        ctx.save(); ctx.globalAlpha = C(S.note.t / 0.4, 0, 1);
        var nsz = 13 + 4 * Math.max(0, S.note.t - (S.note.t > 1.2 ? 1.2 : 0.8));
        TA.text(ctx, S.note.str, 64, 52, Math.round(nsz), S.note.col, 'left', '900');
        ctx.restore();
      }
      var warn = S.spare <= 2;
      for (var p = 0; p < SPARE_MAX; p++) {
        var px = 18 + p * 11, py = 70, full = p < S.spare;
        ctx.fillStyle = full ? (warn ? (Math.sin(S.vt * 10) > 0 ? COL.red : COL.pink) : COL.cyan) : 'rgba(125,134,179,0.22)';
        if (full && S.spareFlash > 0 && p === S.spare - 1) ctx.fillStyle = '#ffffff';
        TA.rrect(ctx, px, py - 5, 8, 10, 2); ctx.fill();
      }
      if (S.spareFlash > 0) { ctx.globalAlpha = S.spareFlash; ctx.fillStyle = COL.red; TA.rrect(ctx, 18 + S.spare * 11, 65, 8, 10, 2); ctx.fill(); ctx.globalAlpha = 1; }
    } else {
      TA.text(ctx, 'RUN', 18, 52, 11, COL.dim, 'left', '800');
      for (var d = 0; d < 5; d++) {
        ctx.fillStyle = d < S.n - 1 || (d === S.n - 1 && S.phase === 'clear') ? COL.gold : d === S.n - 1 ? COL.cyan : 'rgba(125,134,179,0.25)';
        TA.rrect(ctx, 18 + d * 22, 65, 18, 10, 3); ctx.fill();
      }
    }
    /* crystals counter */
    var cx0 = W - 18;
    TA.text(ctx, S.litCount + ' / ' + L.crystals.length + ' LIT', cx0, 66, 13, S.litCount === L.crystals.length ? COL.green : COL.ink, 'right', '900');
    /* bottom hint */
    var by = S.oy + S.rows * S.ts + 28;
    var lines = wrapLines(ctx, S.hint, 360, '700 14px system-ui, -apple-system, "Segoe UI", sans-serif');
    for (var li = 0; li < lines.length; li++) TA.text(ctx, lines[li], W / 2, Math.min(H - 56, by) + li * 18, 14, 'rgba(223,230,255,0.82)', 'center', '700');
    by += (lines.length - 1) * 18;
    if (S.taps > L.par && !S.daily && S.phase === 'play') TA.text(ctx, 'Over par: each tap uses a spare', W / 2, Math.min(H - 18, by + 22), 12, COL.pink, 'center', '700');
    else if (S.daily && S.phase === 'play') TA.text(ctx, 'Level score: ' + Math.max(60, 300 - 40 * Math.max(0, S.taps - L.par)), W / 2, Math.min(H - 18, by + 22), 12, COL.dim, 'center', '700');
    /* banner */
    if (S.bannerT > 0 && g.state() === 'play') {
      var a = C(S.bannerT / 0.3, 0, 1), cy = S.oy + S.rows * S.ts / 2;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.78)';
      TA.rrect(ctx, 40, cy - 52, W - 80, S.phase === 'clear' ? 118 : 86, 16); ctx.fill();
      ctx.strokeStyle = S.phase === 'clear' ? COL.gold : S.phase === 'fail' ? COL.red : COL.violet; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.banner, W / 2, cy - 22, 30, S.phase === 'fail' ? COL.red : S.phase === 'clear' ? COL.gold : '#ffffff', 'center', '900');
      TA.text(ctx, S.bannerSub, W / 2, cy + 12, 15, COL.ink, 'center', '700');
      if (S.phase === 'clear') {
        for (var s = 0; s < 3; s++) {
          var sp = S.starPop[s] || 0, sx = W / 2 - 40 + s * 40, sy = cy + 44;
          var r = 14 * (sp < 1 ? TA.ease(sp) * 1.25 : 1);
          starShape(ctx, sx, sy, Math.max(0.1, r));
          if (s < S.showStars && sp > 0) { ctx.fillStyle = COL.gold; ctx.fill(); glow(ctx, sx, sy, 26, COL.gold, 0.35 * sp); }
          else { ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.5; starShape(ctx, sx, sy, 14); ctx.stroke(); }
        }
      }
      ctx.restore();
    }
  }

  /* star pop sounds */
  var lastPop = 0;
  function starSounds(g) {
    if (S.phase !== 'clear') { lastPop = 0; return; }
    for (var i = lastPop; i < S.showStars; i++) {
      if (S.phaseT > 0.25 + i * 0.22) { g.sfx('coin', 4 + i * 2); lastPop = i + 1; var cy = S.oy + S.rows * S.ts / 2; g.fx.burst(W / 2 - 40 + i * 40, cy + 44, COL.gold, 10, 160, 2.2); }
    }
  }

  /* ---------- input ---------- */
  function down(g, p) {
    S.kbd = false;
    var i = tileAt(p.x, p.y);
    if (i >= 0) { S.cur = i; tapCell(g, i); }
  }
  function key(g, code) {
    var dx = 0, dy = 0;
    if (code === 'ArrowLeft' || code === 'KeyA') dx = -1;
    else if (code === 'ArrowRight' || code === 'KeyD') dx = 1;
    else if (code === 'ArrowUp' || code === 'KeyW') dy = -1;
    else if (code === 'ArrowDown' || code === 'KeyS') dy = 1;
    else if (code === 'Space' || code === 'Enter') {
      if (!S.kbd) { S.kbd = true; g.sfx('tick'); return; }
      tapCell(g, S.cur); return;
    } else return;
    if (!S.kbd) { S.kbd = true; g.sfx('tick'); return; }
    var x = S.cur % S.cols, y = (S.cur / S.cols) | 0;
    x = C(x + dx, 0, S.cols - 1); y = C(y + dy, 0, S.rows - 1);
    S.cur = y * S.cols + x; g.sfx('tick');
  }

  TA.run({
    slug: 'light-bounce', width: W, height: H, maxScale: 1.25,
    coach: 'Tap a tile to turn it. Keys: arrows move, Space turns.',
    coachAt: 0.17,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Levels keep getting harder. Taps over par use up spare taps; finish at par to win them back.' },
      { id: 'daily', label: "Today's run", hint: 'Five fixed boards, the same for everyone today. Fewer taps score more.' }
    ],
    seedSalt: 41,
    setup: function (g) { newRun(g); S.failed = false; },
    update: function (g, dt) {
      update(g, dt);
      starSounds(g);
      if (S.phase === 'fail') S.failed = true;
    },
    idle: idle,
    draw: draw,
    drawTop: drawTop,
    down: down,
    key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__lightBounce = function () { return S; };
    window.__lightBounceApi = { gen: genLevel, solve: solve, trace: trace, params: params, tap: function (i) { return tapCell(TA.current, i); }, tileXY: function (i) { return tileXY(i); }, getter: stateGetter };
  }
})();
