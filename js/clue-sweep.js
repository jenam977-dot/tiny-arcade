/* Fog Reef — a number-clue deduction game on a foggy reef.
   Tap the fog to chart the water under it. Each charted tile shows how many
   hidden rocks touch it; hold a tile (or use Mark) to drop a buoy on a rock.
   Every board is checked by a solver before you play it: the board is only
   kept when it can be charted from the first tap to the last by logic alone,
   with no guessing. The first tap is always safe and always opens an area.
   Ten stages grow the reef and bring new tiles one at a time: line tiles
   that count only along their row or column, big rocks that count twice and
   fog tiles that hide their number until a clear tile beside them is open.
   Stage 10 is the Great Reef, a big board you pan around; after it, Open Sea
   boards race the tide. A time bonus pays for speed, and a flare safely
   lights one tile at a price in points.
   Built on js/kit.js. */
(function () {
  'use strict';

  /* =====================================================================
     CORE: boards, clues, flood opening and the no-guess solver.
     Pure functions with no drawing, shared by the game, the generator check
     and the test bots.
     ===================================================================== */
  var K_NORM = 0, K_LINEH = 1, K_LINEV = 2, K_FOG = 3;
  var COVER = 0, OPEN = 1, WRECK = 2; /* WRECK = a rock that was hit and is now shown */

  function rngOf(seed) {
    var a = (seed >>> 0) || 0x9e3779b9;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeGeom(cols, rows) {
    var n = cols * rows, nb = new Array(n), lh = new Array(n), lv = new Array(n);
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var i = y * cols + x, a = [], h = [], v = [];
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < cols && yy < rows) a.push(yy * cols + xx);
      }
      for (var d = -2; d <= 2; d++) {
        if (!d) continue;
        if (x + d >= 0 && x + d < cols) h.push(y * cols + x + d);
        if (y + d >= 0 && y + d < rows) v.push((y + d) * cols + x);
      }
      nb[i] = a; lh[i] = h; lv[i] = v;
    }
    return { cols: cols, rows: rows, n: n, nb: nb, lh: lh, lv: lv };
  }
  function areaOf(b, i) { var k = b.kind[i]; return k === K_LINEH ? b.geo.lh[i] : k === K_LINEV ? b.geo.lv[i] : b.geo.nb[i]; }

  /* spec: { cols, rows, rocks, bigs, line (share of safe tiles), fog (share) } */
  function layBoard(spec, start, r) {
    var geo = makeGeom(spec.cols, spec.rows), n = geo.n, i, j;
    var val = new Int8Array(n), kind = new Uint8Array(n), keep = new Uint8Array(n);
    keep[start] = 1; geo.nb[start].forEach(function (k) { keep[k] = 1; });
    var pool = [];
    for (i = 0; i < n; i++) if (!keep[i]) pool.push(i);
    for (i = pool.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    for (i = 0; i < spec.rocks; i++) val[pool[i]] = 1;
    for (i = 0; i < (spec.bigs || 0); i++) val[pool[i]] = 2;
    /* line tiles: scattered single tiles */
    if (spec.line) for (i = 0; i < n; i++) {
      if (val[i] || i === start) continue;
      if (r() < spec.line) kind[i] = r() < 0.5 ? K_LINEH : K_LINEV;
    }
    /* fog: drifting patches of 3 to 6 tiles */
    if (spec.fog) {
      var want = Math.round((n - spec.rocks) * spec.fog), got = 0, tries = 0;
      while (got < want && tries++ < 200) {
        var c = Math.floor(r() * n), size = 3 + Math.floor(r() * 4), q = [c], seen = {};
        seen[c] = 1;
        while (q.length && size > 0 && got < want) {
          var p = q.splice(Math.floor(r() * q.length), 1)[0];
          if (!val[p] && p !== start && kind[p] !== K_FOG) { kind[p] = K_FOG; got++; size--; }
          var nn = geo.nb[p];
          for (var m = 0; m < nn.length; m++) if (!seen[nn[m]] && (nn[m] - p === 1 || p - nn[m] === 1 || Math.abs(nn[m] - p) === geo.cols)) { seen[nn[m]] = 1; q.push(nn[m]); }
        }
      }
    }
    var b = { geo: geo, cols: spec.cols, rows: spec.rows, n: n, val: val, kind: kind, clue: new Int8Array(n), rocks: spec.rocks, bigs: spec.bigs || 0, start: start, safe: n - spec.rocks };
    for (i = 0; i < n; i++) {
      if (val[i]) continue;
      var a = areaOf(b, i), s = 0;
      for (j = 0; j < a.length; j++) s += val[a[j]];
      b.clue[i] = s;
    }
    return b;
  }

  /* play state over a board: what is open, which clues show */
  function newPlay(b) { return { b: b, st: new Uint8Array(b.n), vis: new Uint8Array(b.n), opened: 0, wrecks: 0, wreckBig: 0 }; }
  function canSee(P, i) {
    var b = P.b;
    if (P.st[i] !== OPEN) return false;
    if (b.kind[i] !== K_FOG) return true;
    var nb = b.geo.nb[i];
    for (var k = 0; k < nb.length; k++) if (P.st[nb[k]] === OPEN && b.kind[nb[k]] !== K_FOG) return true;
    return false;
  }
  /* open safe cells (and everything a showing 0 opens). Returns the list of
     cells that opened, in flood order (for the animation). Never opens a rock. */
  function openCells(P, list) {
    var b = P.b, out = [], q = [], k, i;
    function mark(c) {
      if (P.st[c] !== COVER || b.val[c]) return;
      P.st[c] = OPEN; P.opened++; out.push(c); q.push(c);
    }
    for (k = 0; k < list.length; k++) mark(list[k]);
    while (q.length) {
      var c = q.shift(), check = [c], nb = b.geo.nb[c];
      if (b.kind[c] !== K_FOG) for (k = 0; k < nb.length; k++) if (b.kind[nb[k]] === K_FOG) check.push(nb[k]);
      for (k = 0; k < check.length; k++) {
        i = check[k];
        if (P.vis[i] || !canSee(P, i)) continue;
        P.vis[i] = 1;
        if (b.clue[i] === 0) { var a = areaOf(b, i); for (var m = 0; m < a.length; m++) mark(a[m]); }
      }
    }
    return out;
  }
  function wreck(P, i) {
    if (P.st[i] !== COVER) return;
    P.st[i] = WRECK; P.wrecks++; if (P.b.val[i] === 2) P.wreckBig++;
  }
  function solved(P) { return P.opened >= P.b.safe; }

  /* ---------- the solver ----------
     Works only from what a player can see: showing clues, shown wrecks, the
     rock count and the big-rock count. dom[i] is a bit mask of the values a
     covered cell can still have: 1 = empty water, 2 = rock, 4 = big rock.
     deduce() narrows dom and returns { safe:[...], rock:[...] } of cells now
     certain, or null when the solver is stuck (the board would need a guess). */
  var NODE_CAP = 30000; /* a board whose logic needs a bigger search than this is thrown away */
  function lowV(m) { return m & 1 ? 0 : m & 2 ? 1 : 2; }
  function highV(m) { return m & 4 ? 2 : m & 2 ? 1 : 0; }
  function makeDom(P) {
    var d = new Uint8Array(P.b.n), full = P.b.bigs ? 7 : 3;
    for (var i = 0; i < P.b.n; i++) d[i] = P.st[i] === COVER ? full : 0;
    return d;
  }
  function constraints(P, dom) {
    var b = P.b, out = [];
    for (var i = 0; i < b.n; i++) {
      if (!P.vis[i]) continue;
      var a = areaOf(b, i), vars = [], sum = b.clue[i];
      for (var k = 0; k < a.length; k++) {
        var c = a[k];
        if (P.st[c] === WRECK) sum -= b.val[c];
        else if (P.st[c] === COVER) vars.push(c);
      }
      if (vars.length) out.push({ v: vars, s: sum, all: vars.slice(), s0: sum });
    }
    return out;
  }
  function propagate(cons, dom) {
    var changed = true, any = false, guard = 0;
    while (changed && guard++ < 200) {
      changed = false;
      for (var ci = 0; ci < cons.length; ci++) {
        var C = cons[ci], lo = 0, hi = 0, k, m;
        for (k = 0; k < C.v.length; k++) { m = dom[C.v[k]]; lo += lowV(m); hi += highV(m); }
        if (lo === C.s && hi === C.s) continue;
        for (k = 0; k < C.v.length; k++) {
          var c = C.v[k]; m = dom[c];
          var l = lowV(m), h = highV(m), maxAllowed = C.s - (lo - l), minAllowed = C.s - (hi - h), nm = m;
          if (maxAllowed < 2) nm &= ~4;
          if (maxAllowed < 1) nm &= ~2;
          if (minAllowed > 0) nm &= ~1;
          if (minAllowed > 1) nm &= ~2;
          if (nm !== m) {
            if (!nm) return false; /* contradiction */
            dom[c] = nm; changed = true; any = true;
            lo += lowV(nm) - l; hi += highV(nm) - h;
          }
        }
      }
    }
    return any ? 1 : 0;
  }
  function deduce(P, dom, simple) {
    var b = P.b, n = b.n, i, k;
    var cons = constraints(P, dom);
    if (propagate(cons, dom) === false) return null;
    var res = collect(P, dom);
    if (res.safe.length) { res.hard = false; return res; }
    if (simple) return null;
    /* cells whose value is now fixed are constants: take them out so they
       do not tie separate parts of the frontier together */
    var fixedV = function (m) { return m === 1 ? 0 : m === 2 ? 1 : m === 4 ? 2 : -1; };
    cons = cons.map(function (C) {
      var v = [], s = C.s;
      for (var q = 0; q < C.v.length; q++) { var f = fixedV(dom[C.v[q]]); if (f < 0) v.push(C.v[q]); else s -= f; }
      return { v: v, s: s };
    }).filter(function (C) { return C.v.length; });
    /* components of the frontier */
    var inCon = new Int32Array(n).fill(-1), comps = [], conOf = [];
    for (i = 0; i < n; i++) conOf.push(null);
    cons.forEach(function (C, ci) { C.v.forEach(function (c) { if (!conOf[c]) conOf[c] = []; conOf[c].push(ci); }); });
    var conComp = new Int32Array(cons.length).fill(-1);
    for (var ci = 0; ci < cons.length; ci++) {
      if (conComp[ci] >= 0) continue;
      var comp = { cons: [], vars: [] }, stack = [ci];
      conComp[ci] = comps.length;
      while (stack.length) {
        var cj = stack.pop(); comp.cons.push(cons[cj]);
        cons[cj].v.forEach(function (c) {
          if (inCon[c] < 0) { inCon[c] = comps.length; comp.vars.push(c); conOf[c].forEach(function (o) { if (conComp[o] < 0) { conComp[o] = comps.length; stack.push(o); } }); }
        });
      }
      comps.push(comp);
    }
    /* enumerate each component */
    for (k = 0; k < comps.length; k++) if (!enumerate(comps[k], dom)) return null;
    /* interior: covered cells outside every constraint */
    var interior = [], R = b.rocks - P.wrecks, D = b.bigs - P.wreckBig;
    for (i = 0; i < n; i++) {
      if (P.st[i] !== COVER || inCon[i] >= 0) continue;
      var fv = fixedV(dom[i]);
      if (fv < 0) interior.push(i); else if (fv > 0) { R--; if (fv === 2) D--; }
    }
    var I = interior.length, BIG = !!b.bigs;
    function intOK(r, d) { return r >= 0 && d >= 0 && d <= r && r <= I && (BIG || d === 0); }
    /* prefix / suffix sum sets so each component sees the others' totals */
    var sets = comps.map(function (c) { return Object.keys(c.by).map(Number); });
    function conv(A, B) { var o = {}; for (var x = 0; x < A.length; x++) for (var y = 0; y < B.length; y++) o[A[x] + B[y]] = 1; return Object.keys(o).map(Number); }
    var pre = [[0]], suf = [];
    for (k = 0; k < comps.length; k++) pre.push(conv(pre[k], sets[k]));
    suf[comps.length] = [0];
    for (k = comps.length - 1; k >= 0; k--) suf[k] = conv(suf[k + 1], sets[k]);
    /* total sets -> interior feasibility */
    var intMask = 0, anyOK = false;
    pre[comps.length].forEach(function (key) {
      var r = key >> 7, d = key & 127, ri = R - r, di = D - d;
      if (!intOK(ri, di)) return;
      anyOK = true;
      if (ri < I) intMask |= 1;
      if (ri > di) intMask |= 2;
      if (di > 0) intMask |= 4;
    });
    if (!anyOK) return null;
    for (k = 0; k < comps.length; k++) {
      var others = conv(pre[k], suf[k + 1]), c = comps[k], nm = new Uint8Array(c.vars.length);
      sets[k].forEach(function (key) {
        var r = key >> 7, d = key & 127, ok = false;
        for (var o = 0; o < others.length && !ok; o++) {
          var r2 = others[o] >> 7, d2 = others[o] & 127;
          if (intOK(R - r - r2, D - d - d2)) ok = true;
        }
        if (!ok) return;
        var masks = c.by[key];
        for (var v = 0; v < masks.length; v++) nm[v] |= masks[v];
      });
      for (var v = 0; v < c.vars.length; v++) { if (!nm[v]) return null; dom[c.vars[v]] = nm[v]; }
    }
    if (I) for (k = 0; k < I; k++) dom[interior[k]] &= intMask;
    res = collect(P, dom);
    res.hard = true;
    return res.safe.length ? res : null;
  }
  function collect(P, dom) {
    var safe = [], rock = [];
    for (var i = 0; i < P.b.n; i++) {
      if (P.st[i] !== COVER) continue;
      if (dom[i] === 1) safe.push(i); else if (!(dom[i] & 1)) rock.push(i);
    }
    return { safe: safe, rock: rock };
  }
  /* backtracking over one component; fills comp.by[key] = per-var masks where
     key = rocks * 128 + bigs used by that solution. Returns false when the
     search is too big (treated as stuck) or has no solution. */
  function enumerate(comp, dom) {
    var vars = comp.vars, nv = vars.length, idx = {}, k;
    /* order vars so constraints fill up early: walk constraints in order */
    var order = [], seen = {};
    comp.cons.forEach(function (C) { C.v.forEach(function (c) { if (!seen[c]) { seen[c] = 1; order.push(c); } }); });
    vars = comp.vars = order;
    for (k = 0; k < nv; k++) idx[vars[k]] = k;
    var cs = comp.cons.map(function (C) { return { v: C.v.map(function (c) { return idx[c]; }), s: C.s }; });
    var conOfVar = []; for (k = 0; k < nv; k++) conOfVar.push([]);
    cs.forEach(function (C, ci) { C.v.forEach(function (v) { conOfVar[v].push(ci); }); });
    /* per constraint: running sum and count of unassigned vars, and max of the rest */
    var sum = new Int32Array(cs.length), left = new Int32Array(cs.length), maxRest = new Int32Array(cs.length);
    cs.forEach(function (C, ci) { left[ci] = C.v.length; C.v.forEach(function (v) { maxRest[ci] += highV(dom[vars[v]]); }); });
    var val = new Int8Array(nv), by = {}, nodes = 0, fail = false;
    var VALS = [0, 1, 2], BITS = [1, 2, 4];
    function rec(p, r, d) {
      if (fail) return;
      if (++nodes > NODE_CAP) { fail = true; return; }
      if (p === nv) {
        var key = r * 128 + d, m = by[key];
        if (!m) m = by[key] = new Uint8Array(nv);
        for (var q = 0; q < nv; q++) m[q] |= BITS[val[q]];
        return;
      }
      var dm = dom[vars[p]], hv = highV(dm), cl = conOfVar[p];
      for (var vi = 0; vi < 3; vi++) {
        if (!(dm & BITS[vi])) continue;
        var v = VALS[vi], ok = true, j, ci;
        for (j = 0; j < cl.length; j++) {
          ci = cl[j];
          var ns = sum[ci] + v, nl = left[ci] - 1, nr = maxRest[ci] - hv;
          if (ns > cs[ci].s || ns + nr < cs[ci].s) { ok = false; break; }
        }
        if (!ok) continue;
        for (j = 0; j < cl.length; j++) { ci = cl[j]; sum[ci] += v; left[ci]--; maxRest[ci] -= hv; }
        val[p] = v;
        rec(p + 1, r + (v ? 1 : 0), d + (v === 2 ? 1 : 0));
        for (j = 0; j < cl.length; j++) { ci = cl[j]; sum[ci] -= v; left[ci]++; maxRest[ci] += hv; }
      }
    }
    rec(0, 0, 0);
    comp.by = by;
    return !fail && Object.keys(by).length > 0;
  }

  /* Solve a board from its start the way a careful player would: open what is
     certain, repeat. Returns { ok, steps } where steps counts deduction rounds
     and hard counts rounds that needed the full component search. */
  function solveBoard(b, maxHard) {
    var P = newPlay(b), dom = makeDom(P), rounds = 0, hard = 0;
    openCells(P, [b.start]);
    while (!solved(P)) {
      for (var i = 0; i < b.n; i++) if (P.st[i] !== COVER) dom[i] = 0;
      var res = deduce(P, dom, hard >= maxHard);
      if (!res) return { ok: false, rounds: rounds, hard: hard, opened: P.opened };
      rounds++;
      if (res.hard) hard++;
      openCells(P, res.safe);
    }
    return { ok: true, rounds: rounds, hard: hard };
  }
  /* Generate a no-guess board for spec with the first tap at start. */
  function generate(spec, start, seed) {
    var r = rngOf(seed), tries = 0, b;
    while (true) {
      tries++;
      b = layBoard(spec, start, r);
      if (b.clue[start] !== 0) continue;
      var s = solveBoard(b, spec.hard == null ? 99 : spec.hard);
      if (s.ok && s.hard >= (spec.minHard || 0)) { b.tries = tries; b.rounds = s.rounds; b.hard = s.hard; return b; }
      if (tries > 4000) { b.tries = tries; b.unchecked = true; return b; }
    }
  }

  var CORE = { setCap: function (c) { NODE_CAP = c; }, makeGeom: makeGeom, layBoard: layBoard, newPlay: newPlay, openCells: openCells, wreck: wreck, solved: solved, makeDom: makeDom, deduce: deduce, solveBoard: solveBoard, generate: generate, areaOf: areaOf, canSee: canSee, rngOf: rngOf, K: { NORM: K_NORM, LINEH: K_LINEH, LINEV: K_LINEV, FOG: K_FOG }, ST: { COVER: COVER, OPEN: OPEN, WRECK: WRECK } };
  if (typeof window === 'undefined') { if (typeof module !== 'undefined') module.exports = CORE; return; }

  /* =====================================================================
     GAME
     ===================================================================== */
  var CL = TA.clamp, W = 400, H = 720;
  var VX = 8, VY = 86, VW = 384, VH = 540, BY = 636, BH = 74;
  var FINAL = 10, HULLS = 3, PRESS_T = 0.4, CLOSE_TS = 46;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', ink: '#e8ecff', dim: '#8a93b8' };
  var NUMC = ['#9aa6d6', '#35D9F2', '#A3E635', '#FFD166', '#F472B6', '#B794FF', '#ff8a5c', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff'];
  /*  name, cols, rows, rocks, bigs, line, fog, hard (rounds of deeper logic allowed), new thing */
  var STAGES = [null,
    { name: 'First Light', cols: 6, rows: 7, rocks: 6, hard: 0 },
    { name: 'Shallow Bay', cols: 7, rows: 8, rocks: 9, hard: 0 },
    { name: 'Beacon Line', cols: 7, rows: 9, rocks: 11, line: 0.22, hard: 1, tip: 'line' },
    { name: 'The Narrows', cols: 8, rows: 10, rocks: 14, line: 0.2, hard: 1 },
    { name: 'Twin Stacks', cols: 8, rows: 10, rocks: 13, bigs: 3, line: 0.1, hard: 2, tip: 'big' },
    { name: 'Stack Field', cols: 8, rows: 11, rocks: 16, bigs: 3, line: 0.15, hard: 2 },
    { name: 'Mist Shoal', cols: 8, rows: 11, rocks: 15, fog: 0.16, line: 0.08, hard: 2, tip: 'fog' },
    { name: 'Grey Banks', cols: 9, rows: 12, rocks: 19, bigs: 3, fog: 0.12, line: 0.14, hard: 3 },
    { name: 'Deep Fog', cols: 9, rows: 13, rocks: 21, bigs: 4, fog: 0.14, line: 0.15, hard: 3 },
    { name: 'The Great Reef', cols: 12, rows: 16, rocks: 37, bigs: 6, fog: 0.12, line: 0.14, hard: 4, minHard: 1, tip: 'great' }
  ];
  var SEA_NAMES = ['Open Sea', 'Night Swell', 'Storm Edge', 'Far Water', 'Black Tide', 'Last Light'];
  function stageSpec(n) {
    if (n <= FINAL) return STAGES[n];
    var k = n - FINAL, sizes = [[9, 12], [10, 13], [10, 14], [9, 13], [10, 14]], sz = sizes[(k - 1) % sizes.length];
    var dens = Math.min(0.2, 0.172 + 0.005 * k), cells = sz[0] * sz[1], rocks = Math.round(cells * dens);
    return { name: SEA_NAMES[(k - 1) % SEA_NAMES.length] + ' ' + k, cols: sz[0], rows: sz[1], rocks: rocks, bigs: 3 + (k % 3), fog: 0.13, line: 0.15, hard: 4, sea: true, tip: k === 1 ? 'sea' : null };
  }
  var TIPS = {
    line: { t: 'NEW: LINE TILES', s: ['A number with arrows counts rocks only along its row or column, up to 2 tiles each way.', 'Tap an open tile to see exactly what it counts.'], icon: 'line' },
    big: { t: 'NEW: BIG ROCKS', s: ['A big rock counts as 2 in every number around it.', 'Hold a tile twice (or Mark it twice) for a big buoy. The top bar says how many rocks are big.'], icon: 'big' },
    fog: { t: 'NEW: FOG TILES', s: ['A misty tile keeps its number hidden until a clear tile next to it is open.', 'Open a clear neighbour to lift the mist.'], icon: 'fog' },
    great: { t: 'STAGE 10: THE GREAT REEF', s: ['The biggest reef of all: every kind of tile at once.', 'Drag to look around, or press Zoom to see the whole reef. Chart it to light the lighthouse.'], icon: 'great' },
    sea: { t: 'OPEN SEA: BEAT THE TIDE', s: ['From now on each board has a tide clock.', 'When it runs out you lose a hull and the tide gives you 20 more seconds.'], icon: 'sea' }
  };

  var S = null, clock = 0;
  var fogSprites = {}, bgCanvas = null;

  /* ---------- helpers ---------- */
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function font(sz, w) { return (w || 800) + ' ' + sz + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; }
  function wrap(ctx, str, maxW) {
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  var glowCache = {};
  function glow(ctx, x, y, r, color, a) {
    var c = glowCache[color];
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = 64;
      var x2 = c.getContext('2d'), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x2.globalAlpha = 0.5; x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
      glowCache[color] = c;
    }
    var o = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    ctx.globalAlpha = o * (a == null ? 0.5 : a) * 2; ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = o; ctx.globalCompositeOperation = op;
  }
  function hash(i) { var x = Math.imul(i + 1, 2654435761) >>> 0; return (x % 1000) / 1000; }

  /* ---------- run / stage state ---------- */
  function newRun(g) {
    S = {
      stage: 1, hulls: HULLS, seed: Math.floor(g.rng() * 1e9), tipsSeen: {}, charted: 0, flaresUsed: 0, hits: 0,
      mark: false, flare: false, kbd: false, cur: { x: 0, y: 0 }, press: null, swallow: false, rt: 0, mouse: null,
      banner: null, bannerStep: 0, card: null, phase: 'play', phaseT: 0, streak: 0, best10: false,
      boat: { tilt: 0, hit: 0, joy: 0 }, beam: 0, lit: 0
    };
    g.stat('lvl', 1); g.stat('hulls', '♦♦♦');
    beginStage(g, 1);
  }
  function beginStage(g, n) {
    var sp = stageSpec(n);
    S.stage = n; S.spec = sp; S.b = null; S.P = null;
    S.flags = new Int8Array(sp.cols * sp.rows); S.anim = new Float32Array(sp.cols * sp.rows).fill(-1);
    S.boardT = 0; S.started = false; S.hitsBoard = 0; S.flaresBoard = 0; S.peek = null; S.flare = false;
    S.par = 8 + (sp.cols * sp.rows - sp.rocks) * 0.5;
    S.tide = sp.sea ? Math.round(8 + (sp.cols * sp.rows - sp.rocks) * Math.max(0.18, 0.42 - 0.04 * (n - FINAL))) : 0;
    S.tideTick = 0;
    S.fit = Math.min(64, Math.floor(VW / sp.cols), Math.floor(VH / sp.rows));
    S.zoomable = S.fit < 36; S.zoom = false; setTs();
    S.cam = { x: 0, y: 0 }; S.miniT = 0;
    S.cur = { x: Math.floor(sp.cols / 2), y: Math.floor(sp.rows / 2) };
    S.phase = 'play'; S.phaseT = 0; S.result = null;
    g.stat('lvl', n);
    if (sp.tip && !S.tipsSeen[sp.tip]) { S.tipsSeen[sp.tip] = 1; S.card = { tip: sp.tip, t: 0 }; S.phase = 'card'; }
    if (n === 1) { S.banner = 'Tap anywhere in the fog. The first tap is always safe.'; S.bannerStep = 1; }
    else S.banner = null;
    if (g.state && g.state() === 'play' && n > 1) { g.sfx('whoosh'); }
  }
  function setTs() { S.ts = S.zoom ? CLOSE_TS : S.fit; S.bw = S.spec.cols * S.ts; S.bh = S.spec.rows * S.ts; }
  function originX() { return S.bw <= VW ? VX + Math.floor((VW - S.bw) / 2) : VX - S.cam.x; }
  function originY() { return S.bh <= VH ? VY + 4 : VY - S.cam.y; }
  function clampCam() { S.cam.x = CL(S.cam.x, 0, Math.max(0, S.bw - VW)); S.cam.y = CL(S.cam.y, 0, Math.max(0, S.bh - VH)); }
  function centerOn(cx, cy) { S.cam.x = (cx + 0.5) * S.ts - VW / 2; S.cam.y = (cy + 0.5) * S.ts - VH / 2; clampCam(); }
  function setZoom(on, cx, cy) {
    if (!S.zoomable || on === S.zoom) return;
    S.zoom = on; setTs(); S.miniT = 2;
    if (cx == null) { cx = S.cur.x; cy = S.cur.y; }
    centerOn(cx, cy);
  }
  function cellAt(px, py) {
    if (px < VX || px >= VX + VW || py < VY || py >= VY + VH) return -1;
    var x = Math.floor((px - originX()) / S.ts), y = Math.floor((py - originY()) / S.ts);
    if (x < 0 || y < 0 || x >= S.spec.cols || y >= S.spec.rows) return -1;
    return y * S.spec.cols + x;
  }
  function cellXY(i) { return { x: i % S.spec.cols, y: Math.floor(i / S.spec.cols) }; }
  function cellCenter(i) { var c = cellXY(i); return { x: originX() + (c.x + 0.5) * S.ts, y: originY() + (c.y + 0.5) * S.ts }; }
  function mult() { return S.stage; }
  function safeLeft() { return S.P ? S.P.b.safe - S.P.opened : S.spec.cols * S.spec.rows - S.spec.rocks; }
  function hullStr() { var s = ''; for (var i = 0; i < HULLS; i++) s += i < S.hulls ? '♦' : '◇'; return s; }
  function flareCost() { return 40 + 30 * S.stage; }

  /* ---------- actions ---------- */
  function ensureBoard(g, i) {
    if (S.b) return;
    var seed = (S.seed ^ Math.imul(S.stage, 7919)) + i * 131;
    S.b = CORE.generate(S.spec, i, seed);
    S.P = CORE.newPlay(S.b);
    S.started = true;
    if (S.zoomable) { S.zoom = true; setTs(); var c = cellXY(i); centerOn(c.x, c.y); }
  }
  function flagSum(i) {
    var a = CORE.areaOf(S.b, i), s = 0;
    for (var k = 0; k < a.length; k++) { var c = a[k]; if (S.P.st[c] === CORE.ST.WRECK) s += S.b.val[c]; else if (S.P.st[c] === CORE.ST.COVER) s += S.flags[c]; }
    return s;
  }
  function primary(g, i) {
    if (S.flare) { useFlare(g, i); return; }
    if (S.mark) { markCell(g, i); return; }
    openAt(g, i);
  }
  function secondary(g, i) {
    if (S.flare) { S.flare = false; g.sfx('click'); return; }
    if (S.mark) openAt(g, i); else markCell(g, i);
  }
  function openAt(g, i) {
    if (i < 0) return;
    ensureBoard(g, i);
    var P = S.P, b = S.b;
    S.cur = cellXY(i);
    if (P.st[i] === CORE.ST.OPEN) {
      if (P.vis[i]) {
        var a = CORE.areaOf(b, i), cov = a.filter(function (c) { return P.st[c] === CORE.ST.COVER && !S.flags[c]; });
        if (cov.length && flagSum(i) === b.clue[i]) { chord(g, i, cov); return; }
        S.peek = { i: i, t: 1.4 }; g.sfx('tick');
      } else { S.peek = { i: i, t: 1.4 }; g.sfx('tick'); }
      return;
    }
    if (P.st[i] !== CORE.ST.COVER) return;
    if (S.flags[i]) { g.sfx('miss'); S.anim[i] = -2; S.wig = { i: i, t: 0.3 }; return; }
    if (b.val[i]) { hitRock(g, i); return; }
    reveal(g, [i], i, true);
  }
  function chord(g, i, cov) {
    var rock = -1;
    for (var k = 0; k < cov.length; k++) if (S.b.val[cov[k]]) { rock = cov[k]; break; }
    if (rock >= 0) { hitRock(g, rock); return; }
    g.sfx('combo', 3);
    reveal(g, cov, i, false);
  }
  function reveal(g, list, from, direct) {
    var out = CORE.openCells(S.P, list);
    if (!out.length) return;
    var fc = cellXY(from), m = mult();
    var pts = (direct ? 10 * m : 0) + (out.length - (direct ? 1 : 0)) * 3 * m;
    S.charted += out.length;
    for (var k = 0; k < out.length; k++) {
      var c = cellXY(out[k]), d = Math.max(Math.abs(c.x - fc.x), Math.abs(c.y - fc.y));
      S.anim[out[k]] = S.rt + Math.min(d, 12) * 0.035;
      S.flags[out[k]] = 0;
    }
    g.addScore(pts);
    var cc = cellCenter(from);
    S.streak++;
    if (out.length > 1) {
      var notes = Math.min(8, 2 + Math.floor(out.length / 4));
      for (var n = 0; n < notes; n++) TA.tone({ f: TA.note(n + 1, 330), d: 0.1, type: 'triangle', v: 0.1, at: n * 0.04 });
      g.fx.ring(cc.x, cc.y, COL.cyan, Math.min(160, 30 + out.length * 4), 0.45);
      g.fx.text(cc.x, cc.y - 18, '+' + pts, COL.cyan, out.length > 12 ? 22 : 18);
    } else {
      TA.tone({ f: TA.note(Math.min(12, S.streak % 13), 392), d: 0.09, type: 'triangle', v: 0.13 });
      g.fx.text(cc.x, cc.y - 14, '+' + pts, '#cfe9ff', 15);
    }
    g.fx.burst(cc.x, cc.y, '#bfe4ff', Math.min(18, 6 + out.length), 120, 2.4, 0.45);
    if (S.bannerStep === 1) { S.bannerStep = 2; S.banner = 'Each number counts the rocks touching it. Hold a tile to drop a buoy on a rock.'; S.bannerT = 0; }
    if (CORE.solved(S.P)) stageClear(g);
  }
  function hitRock(g, i) {
    CORE.wreck(S.P, i);
    S.flags[i] = 0; S.anim[i] = S.rt;
    S.hulls--; S.hits++; S.hitsBoard++; S.streak = 0;
    g.stat('hulls', hullStr());
    var cc = cellCenter(i);
    g.sfx('boom'); g.sfx('hurt'); g.buzz(120);
    g.fx.shake(10, 0.4); g.fx.flash('#ff3b6b', 0.3); g.fx.hitstop(0.08);
    g.fx.burst(cc.x, cc.y, COL.pink, 26, 260, 3.4, 0.7); g.fx.burst(cc.x, cc.y, COL.violet, 14, 160, 2.6, 0.6);
    g.fx.text(cc.x, cc.y - 20, S.hulls > 0 ? 'Rock! -1 hull' : 'Hull broken!', COL.pink, 20);
    S.boat.hit = 1;
    if (S.hulls <= 0) { S.phase = 'sink'; S.phaseT = 0; }
    else if (CORE.solved(S.P)) stageClear(g);
  }
  function markCell(g, i) {
    if (i < 0 || !S.P) { if (!S.P) { g.sfx('miss'); S.banner = 'Open a tile first: the first tap is always safe.'; } return; }
    if (S.P.st[i] !== CORE.ST.COVER) { if (S.P.st[i] === CORE.ST.OPEN) { S.peek = { i: i, t: 1.4 }; g.sfx('tick'); } return; }
    var f = S.flags[i];
    f = f === 0 ? 1 : (f === 1 && S.b.bigs ? 2 : 0);
    S.flags[i] = f; S.cur = cellXY(i);
    var cc = cellCenter(i);
    if (f) { TA.tone({ f: f === 2 ? 330 : 520, f2: f === 2 ? 660 : 780, d: 0.09, type: 'square', v: 0.1 }); g.fx.ring(cc.x, cc.y, f === 2 ? COL.gold : COL.pink, S.ts * 0.6, 0.3); }
    else g.sfx('click');
    g.buzz(25);
    if (S.bannerStep === 2) { S.bannerStep = 3; S.banner = 'Chart every safe tile to clear the stage. Fast charts earn a time bonus.'; S.bannerT = 0; }
  }
  function toggleFlare(g) {
    if (S.flare) { S.flare = false; g.sfx('click'); return; }
    if (!S.P) { g.sfx('miss'); S.banner = 'Your first tap is always safe: no flare needed.'; return; }
    if (g.score < flareCost()) { g.sfx('miss'); g.fx.text(W / 2 + 0, BY + 6, 'Flare needs ' + flareCost() + ' points', COL.gold, 16); return; }
    S.flare = true; S.mark = false; g.sfx('select');
  }
  function useFlare(g, i) {
    if (i < 0 || !S.P) return;
    if (S.P.st[i] !== CORE.ST.COVER) { g.sfx('miss'); return; }
    S.flare = false;
    g.addScore(-flareCost());
    S.flaresUsed++; S.flaresBoard++; S.streak = 0;
    var cc = cellCenter(i);
    g.sfx('whoosh'); g.sfx('spring'); g.fx.flash(COL.gold, 0.18);
    g.fx.burst(cc.x, cc.y, COL.gold, 24, 200, 3, 0.7);
    g.fx.text(cc.x, cc.y - 22, '-' + flareCost(), COL.gold, 18);
    if (S.b.val[i]) {
      CORE.wreck(S.P, i); S.flags[i] = 0; S.anim[i] = S.rt; S.flareLit = S.flareLit || {}; S.flareLit[i] = 1;
      g.fx.text(cc.x, cc.y + 14, 'Rock found', COL.gold, 14);
      if (CORE.solved(S.P)) stageClear(g);
    } else reveal(g, [i], i, false);
  }
  function stageClear(g) {
    if (S.phase === 'clear') return;
    var m = mult(), r = { stage: S.stage, base: 150 * m, time: 0, flawless: 0, hull: false, tide: 0 };
    if (S.spec.sea) r.tide = Math.max(0, Math.ceil(S.tide)) * 8 * m;
    else r.time = Math.max(0, Math.ceil(S.par - S.boardT)) * 5 * m;
    if (!S.hitsBoard && !S.flaresBoard) { r.flawless = 100 * m; if (S.hulls < HULLS) { S.hulls++; r.hull = true; g.stat('hulls', hullStr()); } }
    r.total = r.base + r.time + r.flawless + r.tide;
    g.addScore(r.total);
    S.result = r; S.phase = 'clear'; S.phaseT = 0; S.flare = false;
    if (S.stage === FINAL) { S.best10 = true; S.lit = 0.01; }
    g.sfx('win'); g.fx.flash(S.stage === FINAL ? COL.gold : COL.cyan, 0.2);
    for (var k = 0; k < 4; k++) TA.tone({ f: TA.note([0, 2, 4, 7][k] + 5, 262), d: 0.35, type: 'sine', v: 0.08, at: 0.25 + k * 0.08 });
    var cx = VX + VW / 2, cy = VY + VH / 2;
    g.fx.burst(cx, cy, COL.gold, 40, 320, 3.4, 0.9); g.fx.burst(cx, cy, COL.cyan, 30, 260, 3, 0.8);
    S.boat.joy = 1;
  }
  function nextStage(g) {
    if (S.phase !== 'clear' || S.phaseT < 0.7) return;
    beginStage(g, S.stage + 1);
  }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    S.rt += raw; S.phaseT += raw; clock += raw;
    S.boat.hit = Math.max(0, S.boat.hit - raw * 1.4); S.boat.joy = Math.max(0, S.boat.joy - raw * 0.6);
    if (S.lit > 0) S.lit = Math.min(1, S.lit + raw * 0.8);
    if (S.miniT > 0) S.miniT -= raw;
    if (S.peek) { S.peek.t -= raw; if (S.peek.t <= 0) S.peek = null; }
    if (S.wig) { S.wig.t -= raw; if (S.wig.t <= 0) S.wig = null; }
    if (S.banner && S.bannerStep >= 3) { S.bannerT = (S.bannerT || 0) + raw; if (S.bannerT > 7) { S.banner = null; S.bannerStep = 4; } }
    if (S.phase === 'card') { if (S.card) S.card.t += raw; return; }
    if (S.phase === 'sink') {
      if (S.phaseT > 1.3) endRun(g);
      return;
    }
    if (S.phase === 'clear') { if (S.phaseT > 6) nextStage(g); return; }
    /* long press */
    if (S.press && !S.press.used && !S.press.moved && S.rt - S.press.t >= PRESS_T) {
      S.press.used = true;
      if (S.press.cell >= 0) { secondary(g, S.press.cell); g.buzz(30); }
    }
    if (S.started && S.phase === 'play') {
      S.boardT += dt;
      if (S.spec.sea) {
        S.tide -= dt;
        if (S.tide <= 5.5 && Math.floor(S.tide) !== S.tideTick && S.tide > 0) { S.tideTick = Math.floor(S.tide); g.sfx('tick'); }
        if (S.tide <= 0) {
          S.hulls--; S.hitsBoard++; g.stat('hulls', hullStr()); S.tide = 20; S.boat.hit = 1;
          g.sfx('hurt'); g.fx.shake(8, 0.35); g.fx.flash('#4D8DFF', 0.25);
          g.fx.text(VX + VW / 2, VY + 40, 'The tide turned! -1 hull', COL.blue, 20);
          if (S.hulls <= 0) { S.phase = 'sink'; S.phaseT = 0; }
        }
      }
    }
  }
  function endRun(g) {
    var reached = S.stage, msg;
    var seaDone = S.stage - FINAL - 1;
    if (S.best10) msg = seaDone > 0 ? 'You charted the Great Reef and cleared ' + seaDone + ' Open Sea board' + (seaDone === 1 ? '' : 's') + '.' : 'You charted the Great Reef! The Open Sea took you on its first board.';
    else msg = 'Wrecked on stage ' + reached + ' of ' + FINAL + '. ' + (reached < FINAL ? 'The Great Reef waits at stage 10.' : 'So close to the Great Reef!');
    g.over({ title: S.best10 ? 'Voyage over' : 'Hull broken', message: msg, stats: [['Stage', reached], ['Tiles charted', S.charted], ['Flares', S.flaresUsed]], delay: 500 });
  }

  /* ---------- input ---------- */
  function btnAt(x, y) {
    if (y < BY || y > BY + BH) return null;
    var bs = buttons();
    for (var k = 0; k < bs.length; k++) if (x >= bs[k].x && x <= bs[k].x + bs[k].w) return bs[k].id;
    return null;
  }
  function buttons() {
    if (S.zoomable) return [{ id: 'mark', x: 8, w: 124 }, { id: 'flare', x: 138, w: 124 }, { id: 'zoom', x: 268, w: 124 }];
    return [{ id: 'mark', x: 8, w: 189 }, { id: 'flare', x: 203, w: 189 }];
  }
  function pressButton(g, id) {
    if (id === 'mark') { S.mark = !S.mark; S.flare = false; g.sfx('click'); }
    else if (id === 'flare') toggleFlare(g);
    else if (id === 'zoom') { if (S.zoomable) { setZoom(!S.zoom); g.sfx('whoosh'); } }
  }
  function dismissCard(g) {
    if (!S.card || S.card.t < 0.45) return false;
    S.card = null; S.phase = 'play'; g.sfx('select');
    return true;
  }
  function down(g, p, e) {
    S.kbd = false;
    if (S.phase === 'card') { dismissCard(g); S.swallow = true; return; }
    if (S.phase === 'clear') { nextStage(g); S.swallow = true; return; }
    if (S.phase !== 'play') { S.swallow = true; return; }
    S.swallow = false;
    var id = btnAt(p.x, p.y);
    if (id) { pressButton(g, id); S.swallow = true; return; }
    var cell = cellAt(p.x, p.y);
    S.press = { x: p.x, y: p.y, cell: cell, t: S.rt, used: false, moved: false };
    if (e && e.button === 2) { S.press.used = true; if (cell >= 0) secondary(g, cell); }
  }
  function move(g, p, dx, dy, e) {
    S.mouse = (e && e.pointerType === 'mouse') ? { x: p.x, y: p.y } : null;
    if (!S.press || !g.ptr.down) return;
    if (!S.press.moved && Math.hypot(p.x - S.press.x, p.y - S.press.y) > 11) {
      if (S.bw > VW || S.bh > VH) S.press.moved = true;
    }
    if (S.press.moved) { S.cam.x -= dx; S.cam.y -= dy; clampCam(); S.miniT = 1.6; }
  }
  function up(g, p, info, e) {
    var pr = S.press; S.press = null;
    if (S.swallow) { S.swallow = false; return; }
    if (!pr || pr.used || pr.moved) return;
    if (S.phase !== 'play') return;
    if (pr.cell >= 0) primary(g, pr.cell);
  }
  function key(g, k) {
    if (S.phase === 'card') { if (k === 'Space' || k === 'Enter') dismissCard(g); return; }
    if (S.phase === 'clear') { if (k === 'Space' || k === 'Enter') nextStage(g); return; }
    if (S.phase !== 'play') return;
    var sp = S.spec, mv = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[k];
    if (mv) {
      S.kbd = true;
      S.cur.x = CL(S.cur.x + mv[0], 0, sp.cols - 1); S.cur.y = CL(S.cur.y + mv[1], 0, sp.rows - 1);
      keepCursor(); if (S.bw > VW || S.bh > VH) S.miniT = 1.2; g.sfx('tick'); return;
    }
    var i = S.cur.y * sp.cols + S.cur.x;
    if (k === 'Space' || k === 'Enter') { S.kbd = true; primary(g, i); }
    else if (k === 'KeyF' || k === 'KeyX') { S.kbd = true; if (S.flare) useFlare(g, i); else markCell(g, i); }
    else if (k === 'KeyE' || k === 'KeyQ') toggleFlare(g);
    else if (k === 'KeyM') pressButton(g, 'mark');
    else if (k === 'KeyZ') pressButton(g, 'zoom');
  }
  function keepCursor() {
    var px = S.cur.x * S.ts, py = S.cur.y * S.ts, m = S.ts;
    if (S.bw > VW) { if (px - S.cam.x < m) S.cam.x = px - m; if (px + S.ts - S.cam.x > VW - m) S.cam.x = px + S.ts - VW + m; }
    if (S.bh > VH) { if (py - S.cam.y < m) S.cam.y = py - m; if (py + S.ts - S.cam.y > VH - m) S.cam.y = py + S.ts - VH + m; }
    clampCam();
  }

  /* ---------- drawing: background ---------- */
  function background() {
    if (bgCanvas) return bgCanvas;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0f22'); gr.addColorStop(0.5, '#080A12'); gr.addColorStop(1, '#0a1020');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var r = CORE.rngOf(17);
    for (var i = 0; i < 70; i++) { x.globalAlpha = 0.15 + r() * 0.5; x.fillStyle = r() < 0.3 ? '#cdb8ff' : '#cfe0ff'; x.beginPath(); x.arc(r() * W, r() * 80, 0.4 + r() * 1.1, 0, 6.283); x.fill(); }
    x.globalAlpha = 1;
    var blob = function (cx, cy, rad, col) { var gg = x.createRadialGradient(cx, cy, 4, cx, cy, rad); gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(0, 0, W, H); };
    blob(W * 0.2, H * 0.35, 260, 'rgba(77,141,255,0.12)'); blob(W * 0.85, H * 0.75, 280, 'rgba(139,92,246,0.13)'); blob(W * 0.5, H * 1.05, 300, 'rgba(53,217,242,0.10)');
    bgCanvas = c; return c;
  }
  function drawSea(ctx) {
    ctx.drawImage(background(), 0, 0);
    /* lighthouse beam sweeping from the top right */
    var lx = W - 34, ly = 30, a = Math.sin(clock * 0.35) * 0.55 + 2.25, lit = S ? S.lit : 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var gr = ctx.createRadialGradient(lx, ly, 0, lx, ly, 560);
    gr.addColorStop(0, hexA(COL.gold, 0.14 + lit * 0.2)); gr.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, 560, a - 0.1 - lit * 0.1, a + 0.1 + lit * 0.1); ctx.closePath(); ctx.fill();
    ctx.restore();
    /* waves: slow layered lines */
    ctx.save(); ctx.lineWidth = 1.2;
    for (var k = 0; k < 9; k++) {
      var y0 = 120 + k * 64, sp = 0.25 + (k % 3) * 0.12;
      ctx.strokeStyle = k % 2 ? 'rgba(77,141,255,0.07)' : 'rgba(53,217,242,0.06)';
      ctx.beginPath();
      for (var xx = 0; xx <= W; xx += 16) { var yy = y0 + Math.sin(xx * 0.025 + clock * sp + k) * 6; if (xx) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
      ctx.stroke();
    }
    ctx.restore();
  }
  function fogSprite(ts, v) {
    var key = ts + '_' + v;
    if (fogSprites[key]) return fogSprites[key];
    var c = document.createElement('canvas'), s = Math.ceil(ts); c.width = c.height = s;
    var x = c.getContext('2d'), r = CORE.rngOf(v * 97 + 5), pad = Math.max(1.5, ts * 0.05);
    TA.rrect(x, pad, pad, s - pad * 2, s - pad * 2, ts * 0.2);
    var gr = x.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, 'rgba(150,170,236,0.62)'); gr.addColorStop(1, 'rgba(92,96,180,0.55)');
    x.fillStyle = gr; x.fill();
    x.save(); x.clip();
    for (var k = 0; k < 5; k++) {
      var cx = r() * s, cy = r() * s, rad = s * (0.25 + r() * 0.3), g2 = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g2.addColorStop(0, 'rgba(230,236,255,0.32)'); g2.addColorStop(1, 'rgba(230,236,255,0)');
      x.fillStyle = g2; x.fillRect(0, 0, s, s);
    }
    x.restore();
    x.strokeStyle = 'rgba(205,215,255,0.55)'; x.lineWidth = Math.max(1, ts * 0.035);
    TA.rrect(x, pad, pad, s - pad * 2, s - pad * 2, ts * 0.2); x.stroke();
    fogSprites[key] = c; return c;
  }

  /* ---------- drawing: tiles ---------- */
  function drawRock(ctx, cx, cy, s, big, t) {
    var col = big ? COL.gold : COL.violet;
    glow(ctx, cx, cy, s * 0.9, big ? COL.gold : COL.pink, 0.35);
    var peaks = big ? [[-0.2, 0.42, 0.34], [0.16, 0.5, 0.32]] : [[0, 0.46, 0.36]];
    peaks.forEach(function (pk, j) {
      var px = cx + pk[0] * s, h = pk[1] * s, w = pk[2] * s, by = cy + s * 0.3;
      ctx.beginPath(); ctx.moveTo(px - w, by); ctx.lineTo(px - w * 0.35, by - h * 0.7); ctx.lineTo(px + w * 0.05, by - h); ctx.lineTo(px + w * 0.55, by - h * 0.55); ctx.lineTo(px + w, by); ctx.closePath();
      var gr = ctx.createLinearGradient(px, by - h, px, by);
      gr.addColorStop(0, big ? '#ffe7a8' : '#d8c6ff'); gr.addColorStop(1, col);
      ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(1, s * 0.03); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + w * 0.05, by - h); ctx.lineTo(px + w * 0.1, by); ctx.strokeStyle = 'rgba(20,10,40,0.35)'; ctx.stroke();
    });
    /* foam at the base */
    ctx.strokeStyle = 'rgba(200,240,255,0.6)'; ctx.lineWidth = Math.max(1, s * 0.04);
    ctx.beginPath(); ctx.moveTo(cx - s * 0.42, cy + s * 0.32 + Math.sin(t * 3) * 1.5); ctx.quadraticCurveTo(cx, cy + s * 0.4, cx + s * 0.42, cy + s * 0.32 + Math.cos(t * 3) * 1.5); ctx.stroke();
  }
  function drawBuoy(ctx, cx, cy, s, big, t, i) {
    var bob = Math.sin(t * 3 + i) * s * 0.04, col = big ? COL.gold : COL.pink;
    cy += bob;
    glow(ctx, cx, cy - s * 0.2, s * 0.55, col, 0.35 + 0.2 * Math.sin(t * 5 + i));
    ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = Math.max(1.2, s * 0.05);
    ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.12); ctx.lineTo(cx, cy - s * 0.34); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy - s * 0.36, s * 0.07, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - s * 0.26, cy + s * 0.08); ctx.lineTo(cx + s * 0.26, cy + s * 0.08); ctx.lineTo(cx + s * 0.16, cy + s * 0.3); ctx.lineTo(cx - s * 0.16, cy + s * 0.3); ctx.closePath();
    ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - s * 0.2, cy + s * 0.15, s * 0.4, s * 0.05);
    if (big) { ctx.font = font(Math.round(s * 0.26), 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1a1205'; ctx.fillText('2', cx, cy + s * 0.2); }
  }
  function drawLineMarks(ctx, x, y, s, kind, col) {
    ctx.fillStyle = col; var a = s * 0.11, m = s * 0.12;
    ctx.globalAlpha = 0.9;
    if (kind === CORE.K.LINEH) {
      ctx.beginPath(); ctx.moveTo(x + m, y + s / 2); ctx.lineTo(x + m + a, y + s / 2 - a); ctx.lineTo(x + m + a, y + s / 2 + a); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + s - m, y + s / 2); ctx.lineTo(x + s - m - a, y + s / 2 - a); ctx.lineTo(x + s - m - a, y + s / 2 + a); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(x + s / 2, y + m); ctx.lineTo(x + s / 2 - a, y + m + a); ctx.lineTo(x + s / 2 + a, y + m + a); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + s / 2, y + s - m); ctx.lineTo(x + s / 2 - a, y + s - m - a); ctx.lineTo(x + s / 2 + a, y + s - m - a); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawBoard(g, ctx) {
    var sp = S.spec, ts = S.ts, ox = originX(), oy = originY(), b = S.b, P = S.P, t = clock;
    var over = S.phase === 'clear' || S.phase === 'sink' || (g.state && g.state() === 'over');
    ctx.save();
    ctx.beginPath(); ctx.rect(VX, VY, VW, VH); ctx.clip();
    /* water frame */
    ctx.fillStyle = 'rgba(8,14,30,0.75)'; TA.rrect(ctx, ox - 4, oy - 4, S.bw + 8, S.bh + 8, 12); ctx.fill();
    ctx.strokeStyle = hexA(COL.blue, 0.35); ctx.lineWidth = 2; ctx.stroke();
    var x0 = Math.max(0, Math.floor((VX - ox) / ts)), x1 = Math.min(sp.cols - 1, Math.floor((VX + VW - ox) / ts));
    var y0 = Math.max(0, Math.floor((VY - oy) / ts)), y1 = Math.min(sp.rows - 1, Math.floor((VY + VH - oy) / ts));
    var peekSet = null;
    var pk = S.peek ? S.peek.i : -1;
    if (pk < 0 && P && (S.kbd || S.mouse)) {
      var hc = S.kbd ? S.cur.y * sp.cols + S.cur.x : cellAt(S.mouse.x, S.mouse.y);
      if (hc >= 0 && P.st[hc] === CORE.ST.OPEN && b.kind[hc] !== CORE.K.NORM) pk = hc;
    }
    if (pk >= 0 && b) { peekSet = {}; CORE.areaOf(b, pk).forEach(function (c) { peekSet[c] = 1; }); }
    var numSize = Math.round(ts * 0.52);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var i = y * sp.cols + x, px = ox + x * ts, py = oy + y * ts, st = P ? P.st[i] : 0;
      var cx = px + ts / 2, cy = py + ts / 2;
      if (st === CORE.ST.COVER) {
        var showRock = over && b && b.val[i];
        if (showRock) {
          ctx.fillStyle = 'rgba(30,18,52,0.85)'; TA.rrect(ctx, px + 2, py + 2, ts - 4, ts - 4, ts * 0.18); ctx.fill();
          drawRock(ctx, cx, cy, ts * 0.8, b.val[i] === 2, t);
          if (S.flags[i]) { ctx.strokeStyle = S.flags[i] === b.val[i] ? COL.green : COL.gold; ctx.lineWidth = 2; TA.rrect(ctx, px + 3, py + 3, ts - 6, ts - 6, ts * 0.18); ctx.stroke(); }
          continue;
        }
        var wob = S.wig && S.wig.i === i ? Math.sin(S.wig.t * 60) * 3 : 0;
        var drift = Math.sin(t * 0.8 + hash(i) * 6.28) * ts * 0.02;
        ctx.globalAlpha = 0.88 + 0.12 * Math.sin(t * 0.7 + hash(i * 3) * 6.28);
        ctx.drawImage(fogSprite(ts, i % 4), px + wob, py + drift);
        ctx.globalAlpha = 1;
        if (S.flags[i]) drawBuoy(ctx, cx + wob, cy, ts, S.flags[i] === 2, t, i);
        if (peekSet && peekSet[i]) { ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.5; TA.rrect(ctx, px + 3, py + 3, ts - 6, ts - 6, ts * 0.18); ctx.stroke(); }
        continue;
      }
      /* open or wreck */
      var age = S.anim[i] >= 0 ? S.rt - S.anim[i] : 9;
      if (age < 0) { ctx.drawImage(fogSprite(ts, i % 4), px, py); continue; }
      ctx.fillStyle = (x + y) % 2 ? 'rgba(14,22,44,0.95)' : 'rgba(16,26,50,0.95)';
      TA.rrect(ctx, px + 1.5, py + 1.5, ts - 3, ts - 3, ts * 0.16); ctx.fill();
      ctx.strokeStyle = 'rgba(77,141,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();
      if (st === CORE.ST.WRECK) {
        drawRock(ctx, cx, cy, ts * 0.8, b.val[i] === 2, t);
        if (!(S.flareLit && S.flareLit[i])) { ctx.strokeStyle = 'rgba(244,114,182,0.8)'; ctx.lineWidth = 2; TA.rrect(ctx, px + 3, py + 3, ts - 6, ts - 6, ts * 0.16); ctx.stroke(); }
      } else {
        var kind = b.kind[i], vis = P.vis[i], clue = b.clue[i];
        if (kind === CORE.K.FOG) {
          ctx.save(); ctx.globalAlpha = vis ? 0.22 : 0.7;
          for (var q = 0; q < 3; q++) { var aa = t * (0.6 + q * 0.2) + q * 2.1 + i; glow(ctx, cx + Math.cos(aa) * ts * 0.16, cy + Math.sin(aa) * ts * 0.16, ts * 0.42, '#c9d4ff', 0.5); }
          ctx.restore();
        }
        if (peekSet && peekSet[i]) { ctx.fillStyle = 'rgba(53,217,242,0.12)'; ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4); }
        if (kind === CORE.K.LINEH || kind === CORE.K.LINEV) drawLineMarks(ctx, px, py, ts, kind, COL.cyan);
        if (!vis) {
          ctx.font = font(numSize, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(230,236,255,0.75)'; ctx.fillText('?', cx, cy + 1);
        } else if (clue > 0 || kind !== CORE.K.NORM) {
          var done = clue > 0 && flagSum(i) === clue && CORE.areaOf(b, i).every(function (c) { return P.st[c] !== CORE.ST.COVER || S.flags[c]; });
          var colr = NUMC[Math.min(12, clue)];
          ctx.font = font(numSize, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.globalAlpha = done ? 0.38 : 1;
          if (!done && clue > 0) glow(ctx, cx, cy, ts * 0.42, colr, 0.22);
          ctx.fillStyle = clue === 0 ? 'rgba(154,166,214,0.6)' : colr;
          ctx.fillText(String(clue), cx, cy + 1);
          ctx.globalAlpha = 1;
        }
      }
      if (age < 0.35) {
        var k2 = age / 0.35;
        ctx.globalAlpha = 1 - k2;
        var s2 = ts * (1 + k2 * 0.5);
        ctx.drawImage(fogSprite(ts, i % 4), cx - s2 / 2, cy - s2 / 2 - k2 * ts * 0.3, s2, s2);
        ctx.globalAlpha = 1;
      }
    }
    /* drifting mist over the reef */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var m = 0; m < 4; m++) {
      var mx = VX + ((clock * (8 + m * 3) + m * 140) % (VW + 200)) - 100, my = VY + 80 + m * 130 + Math.sin(clock * 0.3 + m) * 30;
      glow(ctx, mx, my, 120, '#9fb3ff', 0.05);
    }
    ctx.restore();
    /* cursor */
    if (S.kbd && S.phase === 'play') {
      var kx = ox + S.cur.x * ts, ky = oy + S.cur.y * ts;
      ctx.strokeStyle = S.flare ? COL.gold : S.mark ? COL.pink : '#ffffff'; ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(clock * 8);
      TA.rrect(ctx, kx + 1, ky + 1, ts - 2, ts - 2, ts * 0.18); ctx.stroke(); ctx.globalAlpha = 1;
    }
    /* hold ring */
    if (S.press && !S.press.used && !S.press.moved && S.press.cell >= 0 && S.phase === 'play') {
      var hp = (S.rt - S.press.t) / PRESS_T;
      if (hp > 0.15) {
        var cc = cellCenter(S.press.cell);
        ctx.strokeStyle = S.mark ? COL.cyan : COL.pink; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cc.x, cc.y, ts * 0.62, -Math.PI / 2, -Math.PI / 2 + Math.min(1, hp) * 6.283); ctx.stroke();
      }
    }
    ctx.restore();
    /* minimap when the reef is bigger than the view */
    if ((S.bw > VW || S.bh > VH) && S.miniT > 0) drawMini(ctx);
  }
  function drawMini(ctx) {
    var sp = S.spec, c = 4, mw = sp.cols * c, mh = sp.rows * c, mx = VX + VW - mw - 8, my = VY + VH - mh - 8, P = S.P;
    ctx.save(); ctx.globalAlpha = 0.9 * CL(S.miniT / 0.4, 0, 1);
    ctx.fillStyle = 'rgba(6,8,18,0.8)'; TA.rrect(ctx, mx - 4, my - 4, mw + 8, mh + 8, 6); ctx.fill();
    for (var i = 0; i < sp.cols * sp.rows; i++) {
      var st = P ? P.st[i] : 0, x = mx + (i % sp.cols) * c, y = my + Math.floor(i / sp.cols) * c;
      ctx.fillStyle = st === CORE.ST.OPEN ? '#1d3a6e' : st === CORE.ST.WRECK ? COL.pink : S.flags[i] ? COL.pink : '#7f8ad0';
      ctx.fillRect(x, y, c - 1, c - 1);
    }
    var vx = mx + Math.max(0, S.cam.x) / S.ts * c, vy = my + Math.max(0, S.cam.y) / S.ts * c;
    var vw = Math.min(VW, S.bw) / S.ts * c, vh = Math.min(VH, S.bh) / S.ts * c;
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.strokeRect(vx, vy, vw, vh);
    ctx.restore();
  }

  /* ---------- drawing: HUD, boat, buttons, cards ---------- */
  function drawBoat(ctx, x, y, s) {
    var rock = Math.sin(clock * 1.8) * 0.08 + S.boat.hit * Math.sin(clock * 30) * 0.25, jump = S.boat.joy * Math.abs(Math.sin(clock * 9)) * 6;
    ctx.save(); ctx.translate(x, y - jump); ctx.rotate(rock);
    var lamp = S.hulls > 0 ? COL.gold : '#555';
    glow(ctx, s * 0.1, -s * 0.62, s * 0.9, lamp, 0.45 + 0.1 * Math.sin(clock * 4));
    ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.95); ctx.stroke();
    ctx.fillStyle = 'rgba(232,236,255,0.9)'; ctx.beginPath(); ctx.moveTo(2, -s * 0.9); ctx.lineTo(s * 0.55, -s * 0.2); ctx.lineTo(2, -s * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(-s * 0.08, -s * 0.62, s * 0.1, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.12); ctx.lineTo(s * 0.7, -s * 0.12); ctx.lineTo(s * 0.45, s * 0.2); ctx.lineTo(-s * 0.48, s * 0.2); ctx.closePath();
    var gr = ctx.createLinearGradient(0, -s * 0.12, 0, s * 0.2); gr.addColorStop(0, COL.pink); gr.addColorStop(1, COL.violet);
    ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#0b1022'; ctx.beginPath(); ctx.arc(-s * 0.28, s * 0.03, s * 0.06, 0, 6.283); ctx.arc(s * 0.12, s * 0.03, s * 0.06, 0, 6.283); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(53,217,242,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (var k = -s; k <= s; k += 4) { var yy = y + s * 0.22 + Math.sin(k * 0.3 + clock * 4) * 1.5; if (k === -s) ctx.moveTo(x + k, yy); else ctx.lineTo(x + k, yy); }
    ctx.stroke();
  }
  function drawHud(g, ctx) {
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, 0, W, VY - 6);
    drawBoat(ctx, 32, 48, 22);
    var sp = S.spec;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = font(12, 800); ctx.fillStyle = sp.sea ? COL.blue : S.stage === FINAL ? COL.gold : COL.cyan;
    ctx.fillText((sp.sea ? 'OPEN SEA' : 'STAGE ' + S.stage + ' / ' + FINAL).toUpperCase(), 62, 18);
    ctx.font = font(19, 900); ctx.fillStyle = '#fff'; ctx.fillText(sp.name, 62, 39);
    ctx.font = font(13, 700); ctx.fillStyle = COL.dim;
    var left = safeLeft();
    ctx.fillText(S.phase === 'clear' ? 'Charted!' : 'Chart ' + left + ' more tile' + (left === 1 ? '' : 's'), 62, 60);
    /* rocks left */
    var flagged = 0; for (var i = 0; i < S.flags.length; i++) flagged += (S.P && S.P.st[i] === CORE.ST.WRECK) ? 1 : (S.flags[i] ? 1 : 0);
    var rl = sp.rocks - flagged;
    ctx.textAlign = 'right';
    ctx.font = font(22, 900); ctx.fillStyle = rl < 0 ? COL.pink : '#fff'; ctx.fillText(String(rl), W - 14, 26);
    ctx.font = font(11, 800); ctx.fillStyle = COL.violet; ctx.fillText('ROCKS LEFT', W - 14, 46);
    if (sp.bigs) { ctx.fillStyle = COL.gold; ctx.fillText(sp.bigs + ' BIG (COUNT 2)', W - 14, 61); }
    /* time bonus / tide */
    var bx = 62, bw = 196, by = 72;
    if (sp.sea) {
      var tf = CL(S.tide / 60, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, 7, 3.5); ctx.fill();
      ctx.fillStyle = S.tide < 8 ? COL.pink : COL.blue; TA.rrect(ctx, bx, by, bw * tf, 7, 3.5); ctx.fill();
      ctx.font = font(11, 800); ctx.textAlign = 'left'; ctx.fillStyle = S.tide < 8 ? COL.pink : COL.blue;
      ctx.fillText('TIDE ' + Math.max(0, Math.ceil(S.tide)) + 's', bx + bw + 8, by + 4);
    } else {
      var rem = Math.max(0, S.par - S.boardT), bonus = Math.ceil(rem) * 5 * mult(), f = rem / S.par;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, 7, 3.5); ctx.fill();
      if (f > 0) { ctx.fillStyle = COL.gold; TA.rrect(ctx, bx, by, Math.max(4, bw * f), 7, 3.5); ctx.fill(); }
      ctx.font = font(11, 800); ctx.textAlign = 'left'; ctx.fillStyle = f > 0 ? COL.gold : COL.dim;
      ctx.fillText(S.started ? 'TIME BONUS ' + bonus : 'TIME BONUS', bx + bw + 8, by + 4);
    }
  }
  function drawButtons(g, ctx) {
    var bs = buttons();
    bs.forEach(function (bt) {
      var on = (bt.id === 'mark' && S.mark) || (bt.id === 'flare' && S.flare) || (bt.id === 'zoom' && S.zoom);
      var col = bt.id === 'mark' ? COL.pink : bt.id === 'flare' ? COL.gold : COL.cyan;
      var can = bt.id !== 'flare' || (S.P && g.score >= flareCost());
      ctx.fillStyle = on ? hexA(col, 0.28) : 'rgba(17,21,34,0.9)';
      TA.rrect(ctx, bt.x, BY, bt.w, BH, 16); ctx.fill();
      ctx.strokeStyle = hexA(col, on ? 1 : can ? 0.6 : 0.25); ctx.lineWidth = on ? 3 : 2; ctx.stroke();
      var cx = bt.x + bt.w / 2;
      ctx.globalAlpha = can ? 1 : 0.45;
      if (bt.id === 'mark') {
        drawBuoy(ctx, bt.x + 30, BY + BH / 2 + 2, 34, false, clock, 0);
        ctx.textAlign = 'left'; ctx.font = font(16, 900); ctx.fillStyle = '#fff'; ctx.fillText(S.mark ? 'Marking' : 'Mark', bt.x + 54, BY + 28);
        ctx.font = font(11, 700); ctx.fillStyle = COL.dim; ctx.fillText(S.mark ? 'tap = buoy' : 'or hold a tile', bt.x + 54, BY + 48);
      } else if (bt.id === 'flare') {
        glow(ctx, bt.x + 28, BY + BH / 2, 22, COL.gold, 0.5 + (S.flare ? 0.3 * Math.sin(clock * 8) : 0));
        ctx.fillStyle = COL.gold; ctx.beginPath();
        for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4, r = k % 2 ? 4 : 11; ctx.lineTo(bt.x + 28 + Math.cos(a) * r, BY + BH / 2 + Math.sin(a) * r); }
        ctx.closePath(); ctx.fill();
        ctx.textAlign = 'left'; ctx.font = font(16, 900); ctx.fillStyle = '#fff'; ctx.fillText(S.flare ? 'Pick a tile' : 'Flare', bt.x + 50, BY + 28);
        ctx.font = font(11, 700); ctx.fillStyle = COL.gold; ctx.fillText(S.zoomable ? '-' + flareCost() + ' pts' : '-' + flareCost() + ' pts, lights 1 tile', bt.x + 50, BY + 48);
      } else {
        ctx.textAlign = 'center'; ctx.font = font(16, 900); ctx.fillStyle = '#fff'; ctx.fillText(S.zoom ? 'Whole reef' : 'Zoom in', cx, BY + 28);
        ctx.font = font(11, 700); ctx.fillStyle = COL.dim; ctx.fillText(S.zoom ? 'drag to look' : 'bigger tiles', cx, BY + 48);
      }
      ctx.globalAlpha = 1;
    });
  }
  function drawBanner(ctx) {
    if (!S.banner || S.phase !== 'play') return;
    ctx.font = font(14, 700);
    var lines = wrap(ctx, S.banner, VW - 40), h = 14 + lines.length * 19, y = VY + VH - h - 6;
    if (S.bh <= VH && VY + 4 + S.bh + 10 + h <= BY - 4) y = VY + 4 + S.bh + 10;
    ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, VX + 10, y, VW - 20, h, 12); ctx.fill();
    ctx.strokeStyle = hexA(COL.cyan, 0.5); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#e8ecff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, k) { ctx.fillText(l, W / 2, y + 16 + k * 19); });
  }
  function drawTipIcon(ctx, kind, cx, cy) {
    var s = 46;
    if (kind === 'line') {
      for (var k = -2; k <= 2; k++) {
        var x = cx + k * (s + 4) - s / 2, y = cy - s / 2;
        if (k === 0) { ctx.fillStyle = '#12203f'; TA.rrect(ctx, x, y, s, s, 8); ctx.fill(); drawLineMarks(ctx, x, y, s, CORE.K.LINEH, COL.cyan); ctx.font = font(24, 900); ctx.fillStyle = COL.green; ctx.textAlign = 'center'; ctx.fillText('2', cx, cy + 1); }
        else { ctx.drawImage(fogSprite(s, (k + 4) % 4), x, y); ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; TA.rrect(ctx, x + 2, y + 2, s - 4, s - 4, 8); ctx.stroke(); }
      }
    } else if (kind === 'big') {
      ctx.fillStyle = '#1d1430'; TA.rrect(ctx, cx - 80, cy - s / 2, s, s, 8); ctx.fill(); drawRock(ctx, cx - 57, cy, s * 0.8, true, clock);
      ctx.font = font(26, 900); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('= 2', cx, cy);
      ctx.drawImage(fogSprite(s, 1), cx + 34, cy - s / 2); drawBuoy(ctx, cx + 57, cy, s, true, clock, 2);
    } else if (kind === 'fog') {
      ctx.fillStyle = '#12203f'; TA.rrect(ctx, cx - 60, cy - s / 2, s, s, 8); ctx.fill();
      glow(ctx, cx - 37, cy, s * 0.5, '#c9d4ff', 0.6); ctx.font = font(24, 900); ctx.fillStyle = '#e8ecff'; ctx.textAlign = 'center'; ctx.fillText('?', cx - 37, cy + 1);
      ctx.fillStyle = '#fff'; ctx.fillText('→', cx, cy);
      ctx.fillStyle = '#12203f'; TA.rrect(ctx, cx + 14, cy - s / 2, s, s, 8); ctx.fill(); ctx.fillStyle = COL.gold; ctx.fillText('3', cx + 37, cy + 1);
    } else if (kind === 'great') {
      for (var j = 0; j < 7; j++) for (var q = 0; q < 3; q++) { var xx = cx - 84 + j * 24, yy = cy - 34 + q * 24; ctx.drawImage(fogSprite(22, (j + q) % 4), xx, yy); }
      glow(ctx, cx, cy, 60, COL.gold, 0.4);
    } else {
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 24, -Math.PI / 2, Math.PI); ctx.stroke();
      ctx.font = font(18, 900); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('60s', cx, cy + 1);
    }
  }
  function drawCard(ctx) {
    var c = S.card, tip = TIPS[c.tip], a = TA.ease(c.t / 0.35);
    ctx.fillStyle = 'rgba(4,6,14,' + (0.6 * a) + ')'; ctx.fillRect(0, 0, W, H);
    var w = 352, x = (W - w) / 2;
    ctx.font = font(15, 600);
    var lines = []; tip.s.forEach(function (s) { lines = lines.concat(wrap(ctx, s, w - 40)); lines.push(''); });
    lines.pop();
    var h = 190 + lines.length * 21, y = (H - h) / 2 + (1 - a) * 30;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(17,21,34,0.97)'; TA.rrect(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = COL.violet; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(19, 900); ctx.fillStyle = c.tip === 'great' || c.tip === 'sea' ? COL.gold : COL.cyan; ctx.fillText(tip.t, W / 2, y + 32);
    drawTipIcon(ctx, tip.icon, W / 2, y + 92);
    ctx.font = font(15, 600); ctx.fillStyle = '#e8ecff';
    lines.forEach(function (l, k) { ctx.fillText(l, W / 2, y + 146 + k * 21); });
    ctx.font = font(14, 800); ctx.fillStyle = hexA(COL.gold, 0.6 + 0.4 * Math.sin(clock * 4));
    ctx.fillText(c.t > 0.45 ? 'Tap to sail on' : '', W / 2, y + h - 24);
    ctx.globalAlpha = 1;
  }
  function drawResult(ctx) {
    var r = S.result, a = TA.ease(S.phaseT / 0.4), fin = r.stage === FINAL;
    var w = 330, rows = [['Stage charted', r.base]], x = (W - w) / 2;
    if (r.time) rows.push(['Time bonus', r.time]);
    if (r.tide) rows.push(['Tide left', r.tide]);
    if (r.flawless) rows.push(['Flawless', r.flawless]);
    var h = 150 + rows.length * 26 + (r.hull ? 24 : 0) + (fin ? 40 : 0), y = VY + (VH - h) / 2 + (1 - a) * 24;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(17,21,34,0.95)'; TA.rrect(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = fin ? COL.gold : COL.cyan; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var ttl = fin ? 'THE GREAT REEF IS CHARTED!' : S.spec.name + ' charted!', fs = 24;
    ctx.font = font(fs, 900);
    while (fs > 14 && ctx.measureText(ttl).width > w - 28) { fs--; ctx.font = font(fs, 900); }
    ctx.fillStyle = fin ? COL.gold : '#fff';
    ctx.fillText(ttl, W / 2, y + 34);
    var yy = y + 70;
    if (fin) { ctx.font = font(14, 700); ctx.fillStyle = '#e8ecff'; ctx.fillText('The lighthouse is lit. You beat Fog Reef!', W / 2, yy); yy += 34; }
    ctx.font = font(15, 700);
    rows.forEach(function (rw) {
      ctx.textAlign = 'left'; ctx.fillStyle = COL.dim; ctx.fillText(rw[0], x + 28, yy);
      ctx.textAlign = 'right'; ctx.fillStyle = COL.gold; ctx.fillText('+' + rw[1], x + w - 28, yy); yy += 26;
    });
    if (r.hull) { ctx.textAlign = 'center'; ctx.fillStyle = COL.green; ctx.fillText('No mistakes: +1 hull', W / 2, yy); yy += 24; }
    ctx.textAlign = 'center'; ctx.font = font(20, 900); ctx.fillStyle = '#fff'; ctx.fillText('+' + r.total, W / 2, yy + 10);
    ctx.font = font(14, 800); ctx.fillStyle = hexA(COL.cyan, 0.6 + 0.4 * Math.sin(clock * 4));
    ctx.fillText(S.phaseT > 0.7 ? (fin ? 'Tap to sail the Open Sea' : 'Tap for stage ' + (S.stage + 1)) : '', W / 2, y + h - 22);
    ctx.globalAlpha = 1;
  }
  var NODRAW = /[?&]debug\b/.test(location.search) && /[?&]nodraw\b/.test(location.search); /* test bots only */
  function draw(g, ctx) {
    if (NODRAW) return;
    drawSea(ctx);
    drawBoard(g, ctx);
  }
  function drawTop(g, ctx) {
    if (NODRAW) return;
    drawHud(g, ctx);
    drawButtons(g, ctx);
    drawBanner(ctx);
    if (S.flare && S.phase === 'play') {
      ctx.font = font(13, 800); ctx.textAlign = 'center'; ctx.fillStyle = COL.gold;
      ctx.fillText('Flare ready: tap any foggy tile to light it safely', W / 2, VY + VH - 10);
    }
    if (S.phase === 'clear' && S.result) drawResult(ctx);
    if (S.phase === 'card' && S.card) drawCard(ctx);
    if (S.lit > 0 && S.phase === 'clear' && Math.random() < 0.08) g.fx.burst(40 + Math.random() * 320, 120 + Math.random() * 300, [COL.gold, COL.pink, COL.cyan, COL.green][Math.floor(Math.random() * 4)], 16, 200, 2.6, 0.9);
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__clueSweep = function () { return S; };
    window.__clueSweepCore = CORE;
    window.__clueSweepView = { cellCenter: function (i) { return cellCenter(i); }, buttons: buttons, VX: VX, VY: VY, VW: VW, VH: VH, BY: BY, BH: BH, flareCost: function () { return flareCost(); }, FINAL: FINAL,
      jump: function (n) { beginStage(TA.current, n); } };
  }
  var cv = document.getElementById('game');
  if (cv) cv.addEventListener('wheel', function (e) {
    if (!S || !(S.bw > VW || S.bh > VH)) return;
    e.preventDefault();
    S.cam.x += e.shiftKey ? e.deltaY : e.deltaX; S.cam.y += e.shiftKey ? 0 : e.deltaY; clampCam(); S.miniT = 1.4;
  }, { passive: false });
  TA.run({
    slug: 'clue-sweep', width: W, height: H, maxScale: 1.25,
    waitAt: 0.84,
    coachAt: 0.17,
    waitForInput: true, waitText: 'Tap the fog to begin',
    coach: 'Tap to chart a tile. Hold a tile (or use Mark) to drop a buoy on a rock. Keys: arrows move, Space opens, F marks, E flare.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Ten stages to the Great Reef, then Open Sea boards that race the tide. Three hulls.' },
      { id: 'daily', label: "Today's run", hint: 'Same reef for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 41,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) { S.rt += dt; if (S.lit > 0) S.lit = Math.min(1, S.lit + dt); } },
    down: down, move: move, up: up, key: key,
    onPause: function () { S.press = null; }
  });
})();
