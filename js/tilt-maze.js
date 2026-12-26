/* Tumbleturn — turn the whole maze, and gravity does the rest.
   Tap a side (or swipe, or press the arrow keys) to turn a square maze a
   quarter turn. Gravity always points down the screen, so every ball and
   crate inside rolls until something stops it. Get the glowing ball out
   through the exit within the maze's tilts.
   Seven stages of five mazes, each adding one new thing (gems, holes,
   one-way gates, crates, a second ball, switches), then the Grand Maze as
   the finale, then endless Encore mazes. Today's run: the same mazes for
   everyone that day, ending in a daily grand maze.
   Every maze is made from a seed and checked by a breadth-first search over
   whole states (gravity, every ball and crate, filled holes) before you see
   it: it must be solvable, par is the exact shortest solution, and the new
   thing of its stage must matter. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  /* ======================================================================
     ENGINE: grid, gravity roll, solver and level maker. No drawing here.
     The maze is a square grid in its own frame. Turning it 90 degrees
     clockwise turns gravity (in the maze's frame) one step through
     DOWN -> RIGHT -> UP -> LEFT, so gravity index d = turns mod 4.
     ====================================================================== */
  var FLOOR = 0, WALL = 1, HOLE = 2, EXIT = 3, GATE = 4, PLATE = 5, DOOR = 6;
  var DX = [0, 1, 0, -1], DY = [1, 0, -1, 0];

  function newLevel(n) {
    var L = { n: n, c: new Uint8Array(n * n), gd: new Int8Array(n * n), hid: new Int16Array(n * n), gid: new Int16Array(n * n),
      holes: [], gems: [], balls: [], crates: [], occ: new Int16Array(n * n) };
    for (var i = 0; i < n * n; i++) { L.gd[i] = -1; L.hid[i] = -1; L.gid[i] = -1; L.occ[i] = -1; }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (x === 0 || y === 0 || x === n - 1 || y === n - 1) L.c[y * n + x] = WALL;
    return L;
  }
  function cloneLevel(L) {
    var M = newLevel(L.n);
    M.c.set(L.c); M.gd.set(L.gd); M.hid.set(L.hid); M.gid.set(L.gid);
    M.holes = L.holes.slice(); M.gems = L.gems.slice(); M.balls = L.balls.slice(); M.crates = L.crates.slice();
    return M;
  }
  function indexLevel(L) { /* rebuild hole and gem lookups */
    var i;
    for (i = 0; i < L.n * L.n; i++) { L.hid[i] = -1; L.gid[i] = -1; }
    L.holes = [];
    for (i = 0; i < L.n * L.n; i++) if (L.c[i] === HOLE) { L.hid[i] = L.holes.length; L.holes.push(i); }
    for (i = 0; i < L.gems.length; i++) L.gid[L.gems[i]] = i;
  }
  function startState(L) { return { d: 0, b: L.balls.slice(), k: L.crates.slice(), m: 0 }; }
  function keyOf(s, gems) { return s.d + ':' + s.b.join(',') + ':' + s.k.join(',') + (gems ? ':' + s.m : ''); }
  function filledMask(s) { var f = 0; for (var i = 0; i < s.k.length; i++) if (s.k[i] <= -10) f |= 1 << (-10 - s.k[i]); return f; }
  function platePressed(L, s) {
    var i;
    for (i = 0; i < s.b.length; i++) if (s.b[i] >= 0 && L.c[s.b[i]] === PLATE) return true;
    for (i = 0; i < s.k.length; i++) if (s.k[i] >= 0 && L.c[s.k[i]] === PLATE) return true;
    return false;
  }
  function isWin(s) { for (var i = 0; i < s.b.length; i++) if (s.b[i] !== -1) return false; return true; }

  /* Roll everything one cell at a time in gravity direction d until nothing
     moves. Front objects move first, so a stack moves together. Doors are
     open for the whole roll if something rested on a plate when it began.
     rec (optional) gets a frame per tick for the animation. */
  function roll(L, s, d, rec, visit) {
    var n = L.n, c = L.c, occ = L.occ, nb = s.b.length, nk = s.k.length;
    var b = s.b.slice(), k = s.k.slice(), m = s.m, filled = filledMask(s);
    var open = platePressed(L, s), step = DY[d] * n + DX[d];
    var ids = [], pos = [], i, j, id;
    for (i = 0; i < nb; i++) if (b[i] >= 0) { ids.push(i); pos[i] = b[i]; }
    for (j = 0; j < nk; j++) if (k[j] >= 0) { ids.push(nb + j); pos[nb + j] = k[j]; }
    for (i = 0; i < ids.length; i++) occ[pos[ids[i]]] = ids[i];
    var proj = function (p) { return (p % n) * DX[d] + ((p / n) | 0) * DY[d]; };
    ids.sort(function (a, z) { return proj(pos[z]) - proj(pos[a]); });
    var ev = { fell: false, fellAt: -1, exits: [], gems: [], filled: [], moved: false, open: open, ticks: 0, frames: null };
    var alive = {}; for (i = 0; i < ids.length; i++) alive[ids[i]] = true;
    if (rec) { ev.frames = []; ev.frames.push(snap()); }
    function snap() {
      var f = [];
      for (var q = 0; q < nb; q++) f.push(b[q] >= 0 ? b[q] : (pos[q] != null ? pos[q] : -1));
      for (var r = 0; r < nk; r++) f.push(k[r] >= 0 ? k[r] : (pos[nb + r] != null ? pos[nb + r] : -1));
      return { p: f, st: b.concat(k) };
    }
    for (var tick = 0; tick < n * n; tick++) {
      var any = false;
      for (i = 0; i < ids.length; i++) {
        id = ids[i];
        if (!alive[id]) continue;
        var p = pos[id], t = p + step, ct = c[t];
        if (ct === WALL || (ct === DOOR && !open) || (ct === GATE && L.gd[t] !== d) || occ[t] >= 0) continue;
        occ[p] = -1; pos[id] = t; any = true;
        var isBall = id < nb;
        if (ct === HOLE && !(filled & (1 << L.hid[t]))) {
          alive[id] = false;
          if (isBall) { b[id] = -2; ev.fell = true; ev.fellAt = t; }
          else { k[id - nb] = -10 - L.hid[t]; filled |= 1 << L.hid[t]; ev.filled.push(t); }
          continue;
        }
        if (ct === EXIT && isBall) { alive[id] = false; b[id] = -1; ev.exits.push(t); continue; }
        if (isBall) {
          b[id] = t;
          if (visit) visit[t] = 1;
          var gi = L.gid[t];
          if (gi >= 0 && !(m & (1 << gi))) { m |= 1 << gi; ev.gems.push(t); }
        } else k[id - nb] = t;
        occ[t] = id;
      }
      if (!any) break;
      ev.moved = true; ev.ticks++;
      if (rec) ev.frames.push(snap());
    }
    for (i = 0; i < ids.length; i++) if (alive[ids[i]]) occ[pos[ids[i]]] = -1;
    ev.st = { d: d, b: b, k: k, m: m };
    return ev;
  }

  /* Breadth-first search over whole states (gravity, every ball and crate,
     filled holes, and gems taken when gems count). Actions: +1 turns the maze
     clockwise, -1 anticlockwise. Returns the shortest solution, so par is
     exact by construction. */
  function solve(L, s0, opt) {
    opt = opt || {};
    var full = opt.gems ? (1 << L.gems.length) - 1 : 0;
    var max = opt.max || 40000, limit = opt.limit || 99;
    var start = { d: s0.d, b: s0.b.slice(), k: s0.k.slice(), m: s0.m };
    var win = function (s) { return isWin(s) && (!opt.gems || (s.m & full) === full); };
    if (win(start)) return { par: 0, path: [], states: 1 };
    var seen = {}, q = [start], par = [null], act = [0], dep = [0], head = 0;
    seen[keyOf(start, opt.gems)] = 0;
    var losses = 0;
    while (head < q.length && q.length < max) {
      var s = q[head], ds = dep[head];
      if (ds >= limit) { head++; continue; }
      for (var a = 0; a < 2; a++) {
        var dir = a === 0 ? 1 : -1;
        var ev = roll(L, s, (s.d + dir + 4) & 3, null, opt.visit);
        if (ev.fell) { losses++; continue; }
        var ns = ev.st, key = keyOf(ns, opt.gems);
        if (seen[key] != null) continue;
        seen[key] = q.length;
        q.push(ns); par.push(head); act.push(dir); dep.push(ds + 1);
        if (win(ns)) {
          var path = [], at = q.length - 1;
          while (at > 0) { path.unshift(act[at]); at = par[at]; }
          return { par: path.length, path: path, states: q.length, losses: losses };
        }
      }
      head++;
    }
    return { par: -1, path: null, states: q.length, losses: losses, capped: q.length >= max };
  }
  function replay(L, s, path) {
    var out = [s];
    for (var i = 0; i < path.length; i++) { var ev = roll(L, s, (s.d + path[i] + 4) & 3); s = ev.st; out.push(s); if (ev.fell) return null; }
    return out;
  }

  /* ---------- the level maker ---------- */
  function floors(L) { var f = []; for (var i = 0; i < L.n * L.n; i++) if (L.c[i] === FLOOR) f.push(i); return f; }
  function freeFloors(L) {
    var used = {}, i;
    L.balls.forEach(function (p) { used[p] = 1; }); L.crates.forEach(function (p) { used[p] = 1; });
    var f = []; for (i = 0; i < L.n * L.n; i++) if (L.c[i] === FLOOR && !used[i]) f.push(i);
    return f;
  }
  function interior(L, p) { var n = L.n, x = p % n, y = (p / n) | 0; return x > 0 && y > 0 && x < n - 1 && y < n - 1; }
  /* a corridor cell: walls on both sides across direction g */
  function makeCorridor(L, p, g) {
    var n = L.n, side = DY[g] !== 0 ? 1 : n;
    [p - side, p + side].forEach(function (q) { if (interior(L, q) && L.c[q] === FLOOR) L.c[q] = WALL; });
  }
  function carve(rng, spec) {
    var n = spec.n, L = newLevel(n), i, f;
    var inner = (n - 2) * (n - 2), walls = Math.round(inner * (spec.walls || 0.17));
    /* a few short bars, then single blocks */
    var bars = Math.round(walls * 0.45 / 2.5);
    for (i = 0; i < bars; i++) {
      var x = rng.int(1, n - 2), y = rng.int(1, n - 2), hz = rng() < 0.5, len = rng.int(2, 3);
      for (var j = 0; j < len; j++) { var xx = hz ? x + j : x, yy = hz ? y : y + j; if (xx < n - 1 && yy < n - 1) L.c[yy * n + xx] = WALL; }
    }
    while (true) {
      var cnt = 0; for (i = 0; i < n * n; i++) if (L.c[i] === WALL && interior(L, i)) cnt++;
      if (cnt >= walls) break;
      f = floors(L); L.c[rng.pick(f)] = WALL;
    }
    var put = function (type) { var ff = floors(L); if (!ff.length) return -1; var p = rng.pick(ff); L.c[p] = type; return p; };
    for (i = 0; i < (spec.gates || 0); i++) {
      var gp = put(GATE); if (gp < 0) return null;
      var gd = rng.int(0, 3); L.gd[gp] = gd; makeCorridor(L, gp, gd);
    }
    var sealed = -1;
    if (spec.doors && spec.needDoor === true) {
      /* the exit sits in a small vault whose only way in is the first door */
      var ex = rng.pick(floors(L).filter(function (q) { return interior(L, q); })), sg = rng.int(0, 3), sq = ex + DY[sg] * n + DX[sg];
      if (!interior(L, sq)) return null;
      L.c[ex] = EXIT; L.c[sq] = DOOR; sealed = ex;
      for (var h = 0; h < 4; h++) if (h !== sg) { var nq = ex + DY[h] * n + DX[h]; if (interior(L, nq)) L.c[nq] = WALL; }
    }
    for (i = sealed >= 0 ? 1 : 0; i < (spec.doors || 0); i++) {
      var dp = put(DOOR); if (dp < 0) return null;
      makeCorridor(L, dp, rng.int(0, 3));
    }
    for (i = 0; i < (spec.plates || 0); i++) if (put(PLATE) < 0) return null;
    for (i = 0; i < (spec.holes || 0); i++) if (put(HOLE) < 0) return null;
    for (i = sealed >= 0 ? 1 : 0; i < (spec.exits || 1); i++) if (put(EXIT) < 0) return null;
    indexLevel(L);
    for (var tryPut = 0; tryPut < 8; tryPut++) {
      var ff2 = floors(L);
      L.balls = []; L.crates = [];
      for (i = 0; i < (spec.balls || 1); i++) { if (!ff2.length) return null; L.balls.push(ff2.splice(rng.int(0, ff2.length - 1), 1)[0]); }
      for (i = 0; i < (spec.crates || 0); i++) { if (!ff2.length) return null; L.crates.push(ff2.splice(rng.int(0, ff2.length - 1), 1)[0]); }
      /* settle under the starting gravity; nothing may fall in or exit while settling */
      var ev = roll(L, startState(L), 0);
      if (ev.fell || ev.exits.length || ev.filled.length || platePressed(L, ev.st)) continue; /* doors start shut */
      L.balls = ev.st.b.slice(); L.crates = ev.st.k.slice();
      return L;
    }
    return null;
  }
  function spinWins(L, s, dir, moves) {
    for (var i = 0; i < moves; i++) { var ev = roll(L, s, (s.d + dir + 4) & 3); if (ev.fell) return false; s = ev.st; if (isWin(s)) return true; }
    return false;
  }
  function variant(L, from, to) { var M = cloneLevel(L); for (var i = 0; i < M.n * M.n; i++) if (M.c[i] === from) M.c[i] = to; indexLevel(M); return M; }

  /* Try layouts until one passes every check for this spec. */
  function tryLevel(rng, spec) {
    var L = carve(rng, spec);
    if (!L) return null;
    var s0 = startState(L);
    var sol = solve(L, s0, { limit: spec.parMax });
    if (sol.par < spec.parMin || sol.par > spec.parMax) return null;
    /* no "just keep turning one way" mazes after the first steps */
    if (!spec.easy && (spinWins(L, s0, 1, sol.par + 3) || spinWins(L, s0, -1, sol.par + 3))) return null;
    if (spec.minStates && sol.states < spec.minStates) return null;
    var states = replay(L, s0, sol.path), i;
    /* the new thing must matter */
    if (spec.holes && spec.needRisk) {
      var risky = 0;
      for (i = 0; i < states.length - 1; i++) for (var a = -1; a <= 1; a += 2) if (roll(L, states[i], (states[i].d + a + 4) & 3).fell) risky++;
      if (risky < spec.needRisk) return null;
    }
    if (spec.gates && spec.needGate) {
      var g1 = solve(variant(L, GATE, WALL), s0, { limit: sol.par });
      if (g1.par >= 0 && g1.par <= sol.par) return null;
    }
    if (spec.doors && spec.needDoor) {
      var d1 = solve(variant(L, DOOR, WALL), s0, { limit: spec.needDoor === 'use' ? sol.par : sol.par + 4 });
      if (d1.par >= 0 && (spec.needDoor !== 'use' || d1.par <= sol.par)) return null;
    }
    if (spec.crates && spec.needCrate) {
      var M = cloneLevel(L); M.crates = []; var s1 = startState(M);
      var c1 = solve(M, s1, { limit: sol.par });
      if (c1.par === sol.par) return null;
    }
    /* gems: on cells a ball can really reach, some off the shortest route */
    var gemPar = sol.par;
    if (spec.gems) {
      var visit = new Uint8Array(L.n * L.n);
      solve(L, s0, { visit: visit, limit: sol.par + 6 });
      var onPath = new Uint8Array(L.n * L.n);
      var cur = s0;
      for (i = 0; i < sol.path.length; i++) { cur = roll(L, cur, (cur.d + sol.path[i] + 4) & 3, null, onPath).st; }
      var on = [], off = [];
      for (i = 0; i < L.n * L.n; i++) if (visit[i] && L.c[i] === FLOOR && L.balls.indexOf(i) < 0) (onPath[i] ? on : off).push(i);
      var want = spec.gems, pick = [];
      var nOn = spec.gemOnPath != null ? spec.gemOnPath : Math.floor(want / 2);
      while (pick.length < nOn && on.length) pick.push(on.splice(rng.int(0, on.length - 1), 1)[0]);
      while (pick.length < want && off.length) pick.push(off.splice(rng.int(0, off.length - 1), 1)[0]);
      while (pick.length < want && on.length) pick.push(on.splice(rng.int(0, on.length - 1), 1)[0]);
      if (pick.length < want) return null;
      L.gems = pick; indexLevel(L);
      var gs = solve(L, s0, { gems: true, limit: sol.par + spec.slack - 1 });
      if (gs.par < 0) return null;
      if (spec.gemChoice && gs.par <= sol.par) return null;
      gemPar = gs.par;
    }
    L.par = sol.par; L.path = sol.path; L.gemPar = gemPar; L.states = sol.states;
    L.budget = Math.max(sol.par + spec.slack, gemPar + 1);
    L.spec = spec;
    return L;
  }
  /* A resumable maker: each next() is one try, so the game can spread the
     work over frames while you play the maze before it. */
  function* levelMaker(rng, spec) {
    var s = {}, k;
    for (k in spec) s[k] = spec[k];
    for (var round = 0; round < 12; round++) {
      var per = s.tries || 140;
      for (var t = 0; t < per; t++) { var L = tryLevel(rng, s); if (L) { L.tries = round * per + t + 1; L.round = round; return L; } yield null; }
      /* loosen step by step so a level always comes */
      if (round % 2 === 0) { s.parMin = Math.max(1, s.parMin - 1); s.parMax += 1; }
      else { s.walls = Math.max(0.08, (s.walls || 0.17) - 0.02); s.needRisk = s.needRisk ? 1 : 0; s.gemChoice = false; s.minStates = 0; }
      if (round >= 8) { s.needGate = s.needDoor = s.needCrate = false; s.easy = true; }
    }
    /* last resort: the plainest possible maze */
    while (true) { var P = tryLevel(rng, { n: 6, parMin: 1, parMax: 8, slack: 6, easy: true }); if (P) { P.tries = 9999; return P; } yield null; }
  }
  function makeLevel(rng, spec) { var it = levelMaker(rng, spec), r; do { r = it.next(); } while (!r.done); return r.value; }
  /* ---------- stages: one new thing each, five mazes per stage ---------- */
  var STAGES = [
    { name: 'First Tilt', tip: 'turn', color: '#35D9F2', specs: [
      { n: 6, parMin: 1, parMax: 1, slack: 6, easy: true, walls: 0.12 },
      { n: 6, parMin: 2, parMax: 2, slack: 6, easy: true, walls: 0.14 },
      { n: 7, parMin: 2, parMax: 3, slack: 6, walls: 0.16 },
      { n: 7, parMin: 3, parMax: 4, slack: 6, walls: 0.18 },
      { n: 7, parMin: 3, parMax: 5, slack: 6, walls: 0.18 } ] },
    { name: 'Gem Glow', tip: 'gem', color: '#FFD166', specs: [
      { n: 7, parMin: 2, parMax: 3, slack: 6, gems: 1, gemOnPath: 1, walls: 0.16 },
      { n: 7, parMin: 2, parMax: 4, slack: 6, gems: 2, gemOnPath: 1, gemChoice: true, walls: 0.17 },
      { n: 8, parMin: 3, parMax: 5, slack: 6, gems: 2, gemChoice: true, walls: 0.18 },
      { n: 8, parMin: 3, parMax: 5, slack: 6, gems: 3, gemChoice: true, walls: 0.18 },
      { n: 8, parMin: 4, parMax: 6, slack: 6, gems: 3, gemChoice: true, walls: 0.19 } ] },
    { name: 'Hole Row', tip: 'hole', color: '#F472B6', specs: [
      { n: 7, parMin: 2, parMax: 4, slack: 5, holes: 1, needRisk: 1, gems: 1, walls: 0.15 },
      { n: 8, parMin: 3, parMax: 5, slack: 5, holes: 2, needRisk: 1, gems: 2, gemChoice: true, walls: 0.16 },
      { n: 8, parMin: 3, parMax: 5, slack: 5, holes: 2, needRisk: 2, gems: 2, gemChoice: true, walls: 0.17 },
      { n: 8, parMin: 4, parMax: 6, slack: 5, holes: 3, needRisk: 2, gems: 2, walls: 0.17 },
      { n: 8, parMin: 4, parMax: 6, slack: 5, holes: 3, needRisk: 2, gems: 3, gemChoice: true, walls: 0.18 } ] },
    { name: 'One Way', tip: 'gate', color: '#A3E635', specs: [
      { n: 8, parMin: 3, parMax: 5, slack: 5, gates: 1, needGate: true, gems: 1, walls: 0.15 },
      { n: 8, parMin: 3, parMax: 5, slack: 5, gates: 1, needGate: true, gems: 2, holes: 1, walls: 0.16 },
      { n: 8, parMin: 3, parMax: 6, slack: 5, gates: 2, needGate: true, gems: 2, gemChoice: true, walls: 0.16 },
      { n: 9, parMin: 4, parMax: 6, slack: 5, gates: 2, needGate: true, gems: 2, holes: 1, needRisk: 1, walls: 0.16 },
      { n: 9, parMin: 4, parMax: 7, slack: 5, gates: 2, needGate: true, gems: 3, gemChoice: true, holes: 1, walls: 0.17 } ] },
    { name: 'Crate Drop', tip: 'crate', color: '#FFD166', specs: [
      { n: 8, parMin: 3, parMax: 5, slack: 5, crates: 1, needCrate: true, holes: 1, gems: 1, walls: 0.14 },
      { n: 8, parMin: 3, parMax: 5, slack: 5, crates: 1, needCrate: true, holes: 1, gems: 2, walls: 0.15 },
      { n: 9, parMin: 3, parMax: 6, slack: 5, crates: 1, needCrate: true, holes: 2, gems: 2, gemChoice: true, walls: 0.15 },
      { n: 9, parMin: 4, parMax: 6, slack: 5, crates: 2, needCrate: true, holes: 2, gems: 2, walls: 0.15 },
      { n: 9, parMin: 4, parMax: 7, slack: 5, crates: 2, needCrate: true, holes: 2, gems: 3, gemChoice: true, gates: 1, walls: 0.16 } ] },
    { name: 'Twin Glow', tip: 'twin', color: '#F472B6', specs: [
      { n: 8, parMin: 2, parMax: 4, slack: 5, balls: 2, gems: 1, walls: 0.14 },
      { n: 8, parMin: 3, parMax: 5, slack: 5, balls: 2, gems: 2, holes: 1, walls: 0.15 },
      { n: 9, parMin: 3, parMax: 6, slack: 5, balls: 2, exits: 2, gems: 2, gemChoice: true, holes: 1, walls: 0.15 },
      { n: 9, parMin: 4, parMax: 6, slack: 5, balls: 2, gems: 2, crates: 1, holes: 1, walls: 0.15 },
      { n: 9, parMin: 4, parMax: 7, slack: 5, balls: 2, exits: 2, gems: 3, gemChoice: true, holes: 2, gates: 1, walls: 0.16 } ] },
    { name: 'Switchworks', tip: 'switch', color: '#8B5CF6', specs: [
      { n: 8, parMin: 3, parMax: 6, slack: 5, plates: 1, doors: 1, needDoor: true, gems: 1, walls: 0.13 },
      { n: 9, parMin: 3, parMax: 6, slack: 5, plates: 1, doors: 1, needDoor: true, gems: 2, crates: 1, walls: 0.14 },
      { n: 9, parMin: 4, parMax: 7, slack: 5, plates: 1, doors: 2, needDoor: true, gems: 2, gemChoice: true, holes: 1, walls: 0.14 },
      { n: 9, parMin: 4, parMax: 7, slack: 5, plates: 1, doors: 2, needDoor: true, gems: 2, crates: 1, holes: 1, walls: 0.15 },
      { n: 9, parMin: 4, parMax: 8, slack: 5, plates: 1, doors: 2, needDoor: true, gems: 3, gemChoice: true, balls: 2, walls: 0.15 } ] }
  ];
  /* the milestone: one big maze with everything in it */
  var GRAND = { n: 10, parMin: 7, parMax: 12, slack: 6, balls: 2, exits: 1, gems: 4, gemChoice: true, holes: 2, needRisk: 1, crates: 1, gates: 1, plates: 1, doors: 2, needDoor: 'use', walls: 0.14, minStates: 20, tries: 1500 };
  function encoreSpec(rng, i) {
    var n = Math.min(11, 9 + (i / 4 | 0) % 3);
    var s = { n: n, parMin: 5 + Math.min(3, i / 3 | 0), parMax: 9 + Math.min(3, i / 3 | 0), slack: Math.max(3, 5 - (i / 3 | 0)), gems: rng.int(2, 4), gemChoice: true, walls: 0.15 + rng() * 0.03, tries: 500 };
    var pool = ['holes', 'gates', 'crates', 'twin', 'switch'];
    var picks = rng.int(2, 3);
    for (var j = 0; j < picks; j++) {
      var f = pool.splice(rng.int(0, pool.length - 1), 1)[0];
      if (f === 'holes') { s.holes = rng.int(1, 3); s.needRisk = 1; }
      if (f === 'gates') { s.gates = rng.int(1, 2); s.needGate = true; }
      if (f === 'crates') { s.crates = rng.int(1, 2); s.needCrate = true; if (!s.holes) s.holes = 1; }
      if (f === 'twin') { s.balls = 2; s.exits = rng.int(1, 2); }
      if (f === 'switch') { s.plates = 1; s.doors = rng.int(1, 2); s.needDoor = true; }
    }
    if (s.balls === 2 && s.doors) s.exits = 2; /* a vault exit and an open one */
    return s;
  }
  /* Today's run: one maze from each stage, then today's grand maze */
  var DAILY = [[0, 3], [1, 2], [2, 1], [3, 1], [4, 1], [5, 2], [6, 1]];

  /* ======================================================================
     GAME
     ====================================================================== */
  var CAMPAIGN = STAGES.length * 5, GRAND_IDX = CAMPAIGN; /* 35 mazes, then the grand maze */
  var BX = 200, BY = 314, BS = 332;
  var BTN = [{ id: -1, x: 70, y: 598, r: 37 }, { id: 1, x: 330, y: 598, r: 37 }];
  var ROT_T = 0.24, HEARTS = 3;
  var TIPS = {
    turn: { t: 'TURN THE MAZE', s: 'Tap a side or swipe. Gravity rolls the ball until it hits a wall. Reach the exit.' },
    tilts: { t: 'TILTS AND STARS', s: 'Every turn uses a tilt (the dots up top). Finish within the gold ones, par, for three stars.' },
    gem: { t: 'NEW: GEMS', s: 'Roll over gems for points. Detours cost tilts, and stars are for par.' },
    hole: { t: 'NEW: HOLES', s: 'A ball that rolls into a hole is lost, and so is a heart.' },
    gate: { t: 'NEW: ONE-WAY GATES', s: 'A gate lets things through only the way its arrows point.' },
    crate: { t: 'NEW: CRATES', s: 'Crates fall too. Stop the ball on one, or drop one in a hole to fill it.' },
    twin: { t: 'NEW: TWO BALLS', s: 'Both balls must reach an exit. They block each other.' },
    'switch': { t: 'NEW: SWITCHES', s: 'While a ball or crate sits on the pad, the violet doors open.' },
    grand: { t: 'THE GRAND MAZE', s: 'Everything at once, in one big maze. Clear it to beat the game.' },
    encore: { t: 'ENCORE', s: 'Fresh mazes that keep getting harder, with fewer spare tilts.' },
    daily: { t: "TODAY'S RUN", s: 'Tap a side to turn the maze. Same mazes for everyone today, then a daily grand maze. Gold tilts are par.' }
  };
  var S = null;

  /* ---------- glow sprites ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    var prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * (a == null ? 1 : a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = prev;
  }

  /* ---------- run and level flow ---------- */
  function isDaily(g) { return g.mode === 'daily'; }
  function lastIdx(g) { return isDaily(g) ? DAILY.length : -1; }
  function specFor(g, idx, rng) {
    if (isDaily(g)) {
      if (idx >= DAILY.length) { var dg = {}, k; for (k in GRAND) dg[k] = GRAND[k]; dg.n = 9; dg.parMin = 6; dg.parMax = 10; return dg; }
      return STAGES[DAILY[idx][0]].specs[DAILY[idx][1]];
    }
    if (idx < CAMPAIGN) return STAGES[(idx / 5) | 0].specs[idx % 5];
    if (idx === GRAND_IDX) return GRAND;
    return encoreSpec(rng, idx - GRAND_IDX - 1);
  }
  function levelRng(idx) { return TA.rng((S.seed + idx * 7919 + 17) >>> 0); }
  function makerFor(g, idx) {
    var rng = levelRng(idx);
    return levelMaker(rng, specFor(g, idx, rng));
  }
  /* work on the next mazes a few tries per frame, so the game never stalls */
  function pump(g, tries, ms) {
    var t0 = performance.now();
    var want = [S.idx, S.idx + 1, S.idx + 2];
    for (var w = 0; w < want.length && tries > 0; w++) {
      var idx = want[w];
      if (isDaily(g) && idx > lastIdx(g)) break;
      if (S.cache[idx]) continue;
      if (!S.makers[idx]) S.makers[idx] = makerFor(g, idx);
      while (tries-- > 0 && performance.now() - t0 < ms) {
        var r = S.makers[idx].next();
        if (r.done) { S.cache[idx] = r.value; delete S.makers[idx]; break; }
      }
      return;
    }
  }
  function stageOf(idx, g) {
    if (isDaily(g)) return idx >= DAILY.length ? 7 : DAILY[idx][0];
    if (idx < CAMPAIGN) return (idx / 5) | 0;
    return idx === GRAND_IDX ? 7 : 8;
  }
  function label(g, idx) {
    if (isDaily(g)) return idx >= DAILY.length ? 'Daily grand' : 'Daily ' + (idx + 1) + '/' + (DAILY.length + 1);
    if (idx < CAMPAIGN) return (((idx / 5) | 0) + 1) + '-' + (idx % 5 + 1);
    if (idx === GRAND_IDX) return 'Grand';
    return 'Encore ' + (idx - GRAND_IDX);
  }
  function stageName(g, idx) {
    var s = stageOf(idx, g);
    if (isDaily(g)) return idx >= DAILY.length ? "TODAY'S GRAND MAZE" : "TODAY'S RUN · " + STAGES[s].name.toUpperCase();
    if (s < 7) return 'STAGE ' + (s + 1) + ' OF 7 · ' + STAGES[s].name.toUpperCase();
    return s === 7 ? 'FINAL · THE GRAND MAZE' : 'ENCORE · ENDLESS MAZES';
  }
  function stageColor(g, idx) { var s = stageOf(idx, g); return s < 7 ? STAGES[s].color : s === 7 ? '#FFD166' : '#A3E635'; }

  function newRun(g) {
    S = {
      seed: (g.rng() * 4294967296) >>> 0, idx: 0, cache: {}, makers: {}, hearts: HEARTS, stars: 0, gemsTotal: 0, streak: 0, bestStreak: 0,
      phase: 'play', L: null, st: null, moves: 0, angle: 0, turns: 0, sc: 1, anim: null, queued: 0, panel: null, tip: null, seen: {},
      vis: null, visFilled: 0, visGems: 0, doorOpen: false, t: 0, lost: 0, cleared: 0, ended: false, dropT: 0, banner: 0,
      motes: [], press: { l: 0, r: 0 }, hint: 0, pendingGems: 0
    };
    for (var i = 0; i < 46; i++) S.motes.push({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.4, v: 8 + Math.random() * 26, a: 0.15 + Math.random() * 0.4 });
    S.cache[0] = makeLevel(levelRng(0), specFor(g, 0, levelRng(0)));
    enterLevel(g, 0);
  }
  function enterLevel(g, idx) {
    S.idx = idx;
    S.L = S.cache[idx];
    if (!S.L) { S.phase = 'wait'; return; }
    S.phase = 'play';
    resetLevel(g, true);
    g.stat('lvl', label(g, idx));
    /* a callout for anything that shows up for the first time this run */
    var tip = null, st = stageOf(idx, g);
    if (idx === 0) tip = isDaily(g) ? 'daily' : 'turn';
    else if (idx === 1 && !isDaily(g)) tip = 'tilts';
    else if (!isDaily(g) && idx < CAMPAIGN && idx % 5 === 0) tip = STAGES[st].tip;
    else if (!isDaily(g) && idx === GRAND_IDX) tip = 'grand';
    else if (!isDaily(g) && idx === GRAND_IDX + 1) tip = 'encore';
    else if (isDaily(g) && idx === DAILY.length) tip = 'grand';
    if (isDaily(g) && idx > 0 && idx < DAILY.length) {
      var t2 = STAGES[DAILY[idx][0]].tip; if (!S.seen[t2]) tip = t2;
    }
    if (tip && !S.seen[tip]) { S.seen[tip] = 1; S.tip = { key: tip, t: 0, life: 7.5, focus: focusFor(tip) }; }
    else S.tip = null;
    S.banner = idx > 0 && (idx % 5 === 0 || idx >= GRAND_IDX || isDaily(g)) && (!isDaily(g) || idx === DAILY.length) ? 1.7 : 0;
  }
  function focusFor(tip) {
    var L = S.L, i, n = L.n;
    var find = function (type) { for (i = 0; i < n * n; i++) if (L.c[i] === type) return i; return -1; };
    if (tip === 'gem') return L.gems[0];
    if (tip === 'hole') return find(HOLE);
    if (tip === 'gate') return find(GATE);
    if (tip === 'crate') return L.crates[0];
    if (tip === 'twin') return L.balls[1];
    if (tip === 'switch') return find(PLATE);
    if (tip === 'turn') return find(EXIT);
    return -1;
  }
  function resetLevel(g, fresh) {
    S.st = startState(S.L);
    S.moves = 0; S.anim = null; S.queued = 0;
    S.visFilled = 0; S.visGems = 0; S.doorOpen = false; S.pendingGems = 0;
    S.turns = 0; S.angle = 0;
    S.vis = objsFromState(S.st);
    S.dropT = 0.45;
    S.layer = null;
    if (!fresh) g.sfx('whoosh');
  }
  function objsFromState(st) {
    var o = [], i, n = S.L.n;
    for (i = 0; i < st.b.length; i++) o.push({ kind: 'ball', i: i, x: st.b[i] % n, y: (st.b[i] / n) | 0, on: st.b[i] >= 0, spin: 0, sq: 0 });
    for (i = 0; i < st.k.length; i++) o.push({ kind: 'crate', i: i, x: st.k[i] % n, y: (st.k[i] / n) | 0, on: st.k[i] >= 0, spin: 0, sq: 0 });
    return o;
  }

  /* ---------- a move ---------- */
  function tilt(g, dir) {
    if (S.phase !== 'play') return;
    if (S.anim) { S.queued = dir; return; }
    if (S.tip && S.tip.t > 0.6) S.tip.life = Math.min(S.tip.life, S.tip.t + 1.6);
    if (dir < 0) S.press.l = 1; else S.press.r = 1;
    S.banner = Math.min(S.banner, 0.3);
    var d = (S.st.d + dir + 4) & 3;
    var ev = roll(S.L, S.st, d, true);
    S.moves++;
    var durs = [], t = 0.085;
    for (var i = 0; i < ev.ticks; i++) { durs.push(t); t = Math.max(0.032, t * 0.83); }
    S.anim = { phase: 'rot', t: 0, from: S.angle, to: (S.turns + dir) * Math.PI / 2, dir: dir, ev: ev, tick: 0, tt: 0, durs: durs };
    S.turns += dir;
    S.doorOpen = ev.open;
    /* rotation sound: a soft creak that rises the way it turns */
    TA.tone({ f: dir > 0 ? 170 : 230, f2: dir > 0 ? 250 : 160, d: 0.2, type: 'triangle', v: 0.09 });
    TA.tone({ noise: true, f: 700, f2: 1800, d: 0.18, v: 0.05 });
  }
  function screenPos(mx, my) {
    var n = S.L.n, cs = BS / n, lx = (mx + 0.5 - n / 2) * cs * S.sc, ly = (my + 0.5 - n / 2) * cs * S.sc;
    var c = Math.cos(S.angle), s = Math.sin(S.angle);
    return { x: BX + lx * c - ly * s, y: BY + lx * s + ly * c };
  }
  function cellXY(p) { var n = S.L.n; return { x: p % n, y: (p / n) | 0 }; }
  function scaleFor(a) {
    var c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    return Math.max(0.8, 1 / (c + s));
  }
  function stepAnim(g, dt) {
    var A = S.anim;
    if (!A) return;
    A.t += dt;
    if (A.phase === 'rot') {
      var u = C(A.t / ROT_T, 0, 1);
      /* ease in-out with a small settle past the end */
      var e = u < 1 ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : 1;
      e += Math.sin(u * Math.PI) * 0.04 * (u > 0.6 ? 1 : 0);
      S.angle = A.from + (A.to - A.from) * e;
      S.sc = scaleFor(S.angle);
      if (u >= 1) {
        S.angle = A.to; S.sc = 1; A.phase = 'roll'; A.t = 0;
        if (A.ev.ticks === 0) { endMove(g); return; }
      }
      return;
    }
    if (A.phase === 'roll') {
      var ev = A.ev;
      A.tt += dt;
      while (A.tick < ev.ticks && A.tt >= A.durs[A.tick]) {
        A.tt -= A.durs[A.tick];
        A.tick++;
        tickEvents(g, A.tick);
      }
      var fr = ev.frames, i0 = Math.min(A.tick, ev.ticks), i1 = Math.min(i0 + 1, ev.ticks);
      var u2 = i0 >= ev.ticks ? 1 : C(A.tt / A.durs[i0], 0, 1), n = S.L.n;
      for (var j = 0; j < S.vis.length; j++) {
        var o = S.vis[j], p0 = fr[i0].p[j], p1 = fr[i1].p[j];
        if (p0 < 0) continue;
        var x0 = p0 % n, y0 = (p0 / n) | 0, x1 = p1 % n, y1 = (p1 / n) | 0;
        var nx = x0 + (x1 - x0) * u2, ny = y0 + (y1 - y0) * u2;
        o.spin += (Math.abs(nx - o.x) + Math.abs(ny - o.y)) * 2.6 * (DX[ev.st.d] + DY[ev.st.d] >= 0 ? 1 : -1);
        o.x = nx; o.y = ny;
        o.gone = fr[i1].st[j] < 0 && fr[i0].st[j] >= 0 ? u2 : (fr[i0].st[j] < 0 ? 1 : 0);
        if (o.gone >= 1) o.on = false;
      }
      if (A.tick >= ev.ticks) {
        A.phase = 'settle'; A.t = 0;
        /* thud: bigger after a long roll */
        var big = ev.ticks;
        TA.tone({ noise: true, f: 420, f2: 90, d: 0.09, v: 0.06 + Math.min(0.12, big * 0.015) });
        TA.tone({ f: 120, f2: 60, d: 0.08, type: 'sine', v: 0.08 + Math.min(0.14, big * 0.02) });
        if (big >= 4) g.fx.shake(Math.min(6, big * 0.7), 0.16);
        for (var q = 0; q < S.vis.length; q++) if (S.vis[q].on) S.vis[q].sq = 1;
      }
      return;
    }
    if (A.phase === 'settle') {
      if (A.t >= 0.07) endMove(g);
    }
  }
  /* things that happen as objects arrive in cells */
  function tickEvents(g, tick) {
    var ev = S.anim.ev, fr = ev.frames[tick], prev = ev.frames[tick - 1], n = S.L.n, nb = S.st.b.length;
    /* rolling sound: a soft tick per cell, rising as it speeds up */
    TA.tone({ noise: true, f: 260 + tick * 55, f2: 160 + tick * 30, d: 0.045, v: 0.045 });
    for (var j = 0; j < fr.p.length; j++) {
      var p = fr.p[j];
      if (p < 0 || p === prev.p[j] && fr.st[j] === prev.st[j]) continue;
      var sp = screenPos(p % n, (p / n) | 0), isBall = j < nb;
      if (isBall && fr.st[j] === -1 && prev.st[j] >= 0) { /* reached an exit */
        [0, 4, 7, 12].forEach(function (s, k) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'triangle', v: 0.13, at: k * 0.05 }); });
        g.fx.burst(sp.x, sp.y, '#35D9F2', 26, 260, 3.4, 0.7); g.fx.ring(sp.x, sp.y, '#A3E635', 54, 0.5);
        g.buzz(18);
      } else if (isBall && fr.st[j] === -2 && prev.st[j] >= 0) { /* fell in a hole */
        TA.tone({ f: 520, f2: 70, d: 0.5, type: 'sine', v: 0.2 }); g.sfx('hurt');
        g.fx.burst(sp.x, sp.y, '#F472B6', 22, 180, 3, 0.6); g.fx.shake(7, 0.3); g.fx.flash('#F472B6', 0.22);
        g.buzz(60);
      } else if (!isBall && fr.st[j] <= -10 && prev.st[j] >= 0) { /* crate filled a hole */
        S.visFilled |= 1 << (-10 - fr.st[j]);
        g.sfx('boom'); g.fx.burst(sp.x, sp.y, '#FFD166', 18, 160, 3, 0.5); g.fx.shake(5, 0.2);
        g.fx.text(sp.x, sp.y - 20, 'Filled!', '#FFD166', 16);
      } else if (isBall) {
        var gi = S.L.gid[p];
        if (gi >= 0 && !(S.visGems & (1 << gi))) {
          S.visGems |= 1 << gi; S.pendingGems++;
          g.sfx('coin', 2 + S.pendingGems * 2);
          g.fx.burst(sp.x, sp.y, '#FFD166', 16, 200, 2.6, 0.5);
          g.fx.text(sp.x, sp.y - 18, '+30', '#FFD166', 17);
        }
        var ct = S.L.c[p];
        if (ct === GATE) TA.tone({ f: 900, f2: 1500, d: 0.06, type: 'square', v: 0.05 });
      }
      if (S.L.c[p] === PLATE) TA.tone({ f: 600, f2: 400, d: 0.06, type: 'square', v: 0.07 });
    }
  }
  function endMove(g) {
    var ev = S.anim.ev;
    S.anim = null;
    var wasOpen = platePressed(S.L, S.st);
    S.st = ev.st;
    S.vis = objsFromState(S.st).map(function (o, j) { o.spin = S.vis[j] ? S.vis[j].spin : 0; o.sq = S.vis[j] ? S.vis[j].sq : 0; return o; });
    var nowOpen = platePressed(S.L, S.st);
    S.doorOpen = nowOpen;
    if (nowOpen !== wasOpen && hasDoors()) {
      TA.tone({ f: nowOpen ? 300 : 500, f2: nowOpen ? 600 : 250, d: 0.16, type: 'sawtooth', v: 0.06 });
      var dp = doorCell(); if (dp >= 0) { var sp = screenPos(dp % S.L.n, (dp / S.L.n) | 0); g.fx.ring(sp.x, sp.y, '#8B5CF6', 34, 0.4); }
    }
    if (ev.fell) { loseHeart(g, 'A ball fell into a hole'); return; }
    if (isWin(S.st)) { clearLevel(g); return; }
    var left = S.L.budget - S.moves;
    if (left <= 0) { loseHeart(g, 'Out of tilts'); return; }
    var reach = solve(S.L, S.st, { limit: left });
    if (reach.par < 0 && !reach.capped) {
      var any = solve(S.L, S.st, { limit: 40 });
      if (!any.capped) { loseHeart(g, any.par < 0 ? 'Stuck: no way out from here' : 'The exit is out of reach in ' + left + (left === 1 ? ' tilt' : ' tilts')); return; }
    }
    if (S.queued) { var q = S.queued; S.queued = 0; tilt(g, q); }
  }
  function hasDoors() { for (var i = 0; i < S.L.c.length; i++) if (S.L.c[i] === DOOR) return true; return false; }
  function doorCell() { for (var i = 0; i < S.L.c.length; i++) if (S.L.c[i] === DOOR) return i; return -1; }

  function loseHeart(g, why) {
    S.hearts--; S.streak = 0; S.lost++;
    S.phase = 'lose';
    S.panel = { kind: 'lose', t: 0, why: why };
    g.stat('hearts', S.hearts);
    g.sfx('miss');
    if (S.hearts <= 0) S.panel.final = true;
  }
  function afterLose(g) {
    if (S.hearts <= 0) { finishRun(g, 'Out of hearts'); return; }
    S.panel = null; S.phase = 'play';
    resetLevel(g, false);
  }
  function clearLevel(g) {
    var L = S.L, stars = S.moves <= L.par ? 3 : S.moves <= L.par + 2 ? 2 : 1;
    var tier = Math.min(10, stageOf(S.idx, g) + (S.idx > GRAND_IDX ? ((S.idx - GRAND_IDX) / 3 | 0) : 0));
    var gems = 0; for (var i = 0; i < L.gems.length; i++) if (S.st.m & (1 << i)) gems++;
    var lines = [], pts = 0;
    var base = 100 + 20 * tier; pts += base; lines.push(['Maze cleared', base]);
    if (stars === 3) { pts += 100; lines.push(['Par ' + L.par + ': three stars', 100]); }
    else if (stars === 2) { pts += 40; lines.push(['Two stars', 40]); }
    if (gems) { pts += gems * 30; lines.push(['Gems ' + gems + '/' + L.gems.length, gems * 30]); }
    if (L.gems.length && gems === L.gems.length) { pts += 50; lines.push(['Every gem', 50]); }
    if (stars === 3) { S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else S.streak = 0;
    if (S.streak >= 2) { var sb = Math.min(300, 30 * (S.streak - 1)); pts += sb; lines.push(['Par streak x' + S.streak, sb]); }
    var grand = (!isDaily(g) && S.idx === GRAND_IDX) || (isDaily(g) && S.idx === DAILY.length);
    if (grand) { pts += isDaily(g) ? 500 : 1000; lines.push(['Grand maze', isDaily(g) ? 500 : 1000]); }
    var stageDone = !isDaily(g) && S.idx < CAMPAIGN && S.idx % 5 === 4;
    var heartBack = false;
    if (stageDone && S.hearts < HEARTS) { S.hearts++; heartBack = true; g.stat('hearts', S.hearts); }
    S.stars += stars; S.gemsTotal += gems; S.cleared++;
    g.addScore(pts);
    g.stat('stars', S.stars);
    S.phase = 'clear';
    S.panel = { kind: 'clear', t: 0, stars: stars, lines: lines, pts: pts, stageDone: stageDone, heartBack: heartBack, grand: grand, moves: S.moves, par: L.par };
    g.sfx('win');
    g.fx.flash('#35D9F2', 0.12);
    for (var k = 0; k < 3; k++) g.fx.burst(BX + (k - 1) * 90, BY - 40, ['#35D9F2', '#FFD166', '#F472B6'][k], 18, 260, 3, 0.8);
  }
  function continueOn(g) {
    var P = S.panel;
    if (!P || P.t < 0.45) return;
    if (P.kind === 'lose') { afterLose(g); return; }
    if (P.kind === 'clear') {
      if (P.grand) {
        if (isDaily(g)) { finishRun(g, "Today's maze cleared"); return; }
        S.phase = 'ending'; S.panel = { kind: 'ending', t: 0 }; g.sfx('power');
        for (var k = 0; k < 6; k++) g.fx.burst(60 + k * 56, 200 + (k % 2) * 80, ['#35D9F2', '#FFD166', '#F472B6', '#A3E635', '#8B5CF6', '#4D8DFF'][k], 24, 300, 3.2, 1);
        return;
      }
      S.panel = null;
      next(g);
    }
  }
  function next(g) {
    var ni = S.idx + 1;
    if (isDaily(g) && ni > lastIdx(g)) { finishRun(g, "Today's maze cleared"); return; }
    if (S.cache[ni]) enterLevel(g, ni);
    else { S.idx = ni; S.phase = 'wait'; S.L = S.L; }
  }
  function finishRun(g, title) {
    if (S.ended) return;
    S.ended = true;
    var msg;
    if (title === "Today's maze cleared") msg = 'You cleared all of today\'s mazes with ' + S.stars + ' stars. New mazes tomorrow.';
    else if (title === 'Grand maze beaten') msg = 'You beat the Grand Maze. Encore mazes are waiting next time.';
    else if (S.idx > GRAND_IDX && !isDaily(g)) msg = 'You beat the Grand Maze and reached ' + label(g, S.idx) + '.';
    else msg = 'You reached maze ' + label(g, S.idx) + (stageOf(S.idx, g) < 7 && !isDaily(g) ? ', ' + STAGES[stageOf(S.idx, g)].name : '') + '.';
    g.over({ title: title, message: msg, stats: [['Mazes', S.cleared], ['Stars', S.stars], ['Gems', S.gemsTotal], ['Best streak', S.bestStreak]], delay: 700 });
  }

  /* ---------- input ---------- */
  var down = null;
  function hitEnding(p) {
    if (p.y > 404 && p.y < 456 && p.x > 50 && p.x < 350) return 'encore';
    if (p.y > 466 && p.y < 512 && p.x > 90 && p.x < 310) return 'finish';
    return null;
  }
  function onUp(g, p) {
    if (!down) return;
    var dx = p.x - down.x, dy = p.y - down.y;
    down = null;
    if (S.phase === 'clear' || S.phase === 'lose') { continueOn(g); return; }
    if (S.phase === 'ending') {
      var h = hitEnding(p);
      if (h === 'encore' && S.panel.t > 0.5) { S.panel = null; S.phase = 'play'; g.sfx('select'); next(g); }
      else if (h === 'finish' && S.panel.t > 0.5) finishRun(g, 'Grand maze beaten');
      return;
    }
    if (S.phase !== 'play') return;
    if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy) * 0.8) { tilt(g, dx > 0 ? 1 : -1); return; }
    tilt(g, p.x < W / 2 ? -1 : 1);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.t += dt;
    pump(g, S.phase === 'wait' ? 90 : 14, S.phase === 'wait' ? 14 : 4);
    if (S.phase === 'wait' && S.cache[S.idx]) enterLevel(g, S.idx);
    if (S.dropT > 0) S.dropT = Math.max(0, S.dropT - dt);
    if (S.banner > 0) S.banner -= dt;
    if (S.tip) { S.tip.t += dt; if (S.tip.t > S.tip.life) S.tip = null; }
    S.press.l = Math.max(0, S.press.l - dt * 5); S.press.r = Math.max(0, S.press.r - dt * 5);
    if (S.panel) {
      S.panel.t += dt;
      if (S.panel.kind === 'lose' && S.panel.t > (S.panel.final ? 1.0 : 1.5)) {
        if (S.panel.final) { finishRun(g, 'Out of hearts'); S.panel.t = -99; }
        else afterLose(g);
      }
    }
    for (var i = 0; i < S.vis.length; i++) if (S.vis[i].sq > 0) S.vis[i].sq = Math.max(0, S.vis[i].sq - dt * 7);
    stepAnim(g, dt);
    for (var m = 0; m < S.motes.length; m++) { var o = S.motes[m]; o.y += o.v * dt; if (o.y > H + 4) { o.y = -4; o.x = Math.random() * W; } }
  }
  function idle(g, dt) {
    if (!S) return;
    S.t += dt;
    for (var m = 0; m < S.motes.length; m++) { var o = S.motes[m]; o.y += o.v * dt; if (o.y > H + 4) { o.y = -4; o.x = Math.random() * W; } }
    if (S.panel) S.panel.t += dt;
    if (S.dropT > 0) S.dropT = Math.max(0, S.dropT - dt);
    if (g.state() === 'ready' && !S.anim) { S.angle = Math.sin(S.t * 0.6) * 0.05; S.sc = 1; }
  }

  /* ======================================================================
     DRAWING
     ====================================================================== */
  function font(size, weight) { return (weight || 800) + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; }
  function wrap(ctx, str, maxW) {
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var tryS = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(tryS).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = tryS;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function star(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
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

  /* the walls and floor never change inside a level: draw them once */
  function buildLayer() {
    var L = S.L, n = L.n, R = 2, cs = BS / n;
    var cv = document.createElement('canvas'); cv.width = cv.height = BS * R;
    var x = cv.getContext('2d');
    x.scale(R, R);
    var gr = x.createLinearGradient(0, 0, BS, BS);
    gr.addColorStop(0, '#111a36'); gr.addColorStop(1, '#0b0f22');
    x.fillStyle = gr; TA.rrect(x, 0, 0, BS, BS, 14); x.fill();
    var i, cx, cy;
    /* floor tiles */
    for (i = 0; i < n * n; i++) {
      if (L.c[i] === WALL) continue;
      cx = (i % n) * cs; cy = ((i / n) | 0) * cs;
      x.fillStyle = ((i % n) + ((i / n) | 0)) % 2 ? 'rgba(77,141,255,0.05)' : 'rgba(53,217,242,0.035)';
      x.fillRect(cx + 1, cy + 1, cs - 2, cs - 2);
      x.fillStyle = 'rgba(77,141,255,0.22)';
      x.fillRect(cx + cs / 2 - 0.8, cy + cs / 2 - 0.8, 1.6, 1.6);
    }
    /* wall blocks */
    for (i = 0; i < n * n; i++) {
      if (L.c[i] !== WALL) continue;
      cx = (i % n) * cs; cy = ((i / n) | 0) * cs;
      var wg = x.createLinearGradient(cx, cy, cx + cs, cy + cs);
      wg.addColorStop(0, '#2a2160'); wg.addColorStop(1, '#17123a');
      x.fillStyle = wg; x.fillRect(cx, cy, cs + 0.5, cs + 0.5);
      x.fillStyle = 'rgba(139,92,246,0.10)'; x.fillRect(cx + cs * 0.18, cy + cs * 0.18, cs * 0.64, cs * 0.64);
    }
    /* glowing edges where wall meets floor */
    var edge = function (wide, color, alpha) {
      x.strokeStyle = color; x.globalAlpha = alpha; x.lineWidth = wide; x.lineCap = 'round';
      x.beginPath();
      for (var j = 0; j < n * n; j++) {
        if (L.c[j] !== WALL) continue;
        var ex = (j % n) * cs, ey = ((j / n) | 0) * cs, jx = j % n, jy = (j / n) | 0;
        var open = function (ax, ay) { return ax >= 0 && ay >= 0 && ax < n && ay < n && L.c[ay * n + ax] !== WALL; };
        if (open(jx, jy - 1)) { x.moveTo(ex, ey); x.lineTo(ex + cs, ey); }
        if (open(jx, jy + 1)) { x.moveTo(ex, ey + cs); x.lineTo(ex + cs, ey + cs); }
        if (open(jx - 1, jy)) { x.moveTo(ex, ey); x.lineTo(ex, ey + cs); }
        if (open(jx + 1, jy)) { x.moveTo(ex + cs, ey); x.lineTo(ex + cs, ey + cs); }
      }
      x.stroke(); x.globalAlpha = 1;
    };
    edge(7, '#8B5CF6', 0.16); edge(3.2, '#8B5CF6', 0.45); edge(1.4, '#c9b6ff', 0.9);
    x.strokeStyle = 'rgba(77,141,255,0.55)'; x.lineWidth = 2; TA.rrect(x, 1, 1, BS - 2, BS - 2, 14); x.stroke();
    S.layer = cv;
  }

  function drawBackground(g, ctx) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#080A12'); bg.addColorStop(0.55, '#0d1226'); bg.addColorStop(1, '#111522');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var col = stageColor(g, S.idx);
    glow(ctx, 70, 170, 220, '#4D8DFF', 0.18);
    glow(ctx, 340, 470, 240, '#8B5CF6', 0.2);
    glow(ctx, BX, BY, 260, col, 0.08);
    /* falling motes: gravity always points down the screen */
    ctx.fillStyle = '#9fb4ff';
    for (var i = 0; i < S.motes.length; i++) {
      var o = S.motes[i];
      ctx.globalAlpha = o.a * 0.6;
      ctx.fillRect(o.x, o.y, o.s, o.s * 3.2);
    }
    ctx.globalAlpha = 1;
    /* a gyroscope ring behind the maze that turns with it, a little behind */
    ctx.save();
    ctx.translate(BX, BY);
    ctx.rotate(S.angle * 0.5 + S.t * 0.03);
    ctx.strokeStyle = 'rgba(77,141,255,0.16)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 232, 0, 6.2832); ctx.stroke();
    ctx.setLineDash([3, 14]); ctx.strokeStyle = 'rgba(53,217,242,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 246, 0, 6.2832); ctx.stroke();
    ctx.setLineDash([]);
    for (var k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = 'rgba(139,92,246,0.28)';
      ctx.beginPath(); ctx.moveTo(0, -226); ctx.lineTo(6, -238); ctx.lineTo(-6, -238); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawBoard(g, ctx) {
    if (!S.L) return;
    if (!S.layer) buildLayer();
    var L = S.L, n = L.n, cs = BS / n, t = S.t;
    ctx.save();
    ctx.translate(BX, BY);
    ctx.rotate(S.angle);
    ctx.scale(S.sc, S.sc);
    /* shadow under the board */
    ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#000'; TA.rrect(ctx, -BS / 2 + 6, -BS / 2 + 10, BS, BS, 16); ctx.fill(); ctx.restore();
    ctx.drawImage(S.layer, -BS / 2, -BS / 2, BS, BS);
    ctx.translate(-BS / 2, -BS / 2);
    var i, cx, cy, c;
    var occupied = {};
    S.vis.forEach(function (o) { if (o.on && !S.anim) occupied[Math.round(o.y) * n + Math.round(o.x)] = 1; });
    for (i = 0; i < n * n; i++) {
      c = L.c[i];
      if (c === FLOOR || c === WALL) continue;
      cx = (i % n + 0.5) * cs; cy = (((i / n) | 0) + 0.5) * cs;
      if (c === EXIT) {
        glow(ctx, cx, cy, cs * 0.95, '#35D9F2', 0.55 + Math.sin(t * 3) * 0.1);
        ctx.fillStyle = '#031418'; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.36, 0, 6.2832); ctx.fill();
        for (var r = 0; r < 3; r++) {
          ctx.strokeStyle = r === 1 ? '#A3E635' : '#35D9F2'; ctx.lineWidth = 2.2 - r * 0.4;
          var a0 = t * (2.4 + r * 1.3) * (r % 2 ? -1 : 1) + r;
          ctx.beginPath(); ctx.arc(cx, cy, cs * (0.36 - r * 0.09), a0, a0 + 4.2); ctx.stroke();
        }
        ctx.fillStyle = '#e8fdff'; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.06, 0, 6.2832); ctx.fill();
      } else if (c === HOLE) {
        if (S.visFilled & (1 << L.hid[i])) {
          ctx.fillStyle = '#3b2a10'; ctx.fillRect(cx - cs * 0.42, cy - cs * 0.42, cs * 0.84, cs * 0.84);
          ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(cx - cs * 0.42, cy - cs * 0.42, cs * 0.84, cs * 0.84);
          ctx.beginPath(); ctx.moveTo(cx - cs * 0.3, cy); ctx.lineTo(cx + cs * 0.3, cy); ctx.stroke();
        } else {
          var hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 0.42);
          hg.addColorStop(0, '#000'); hg.addColorStop(0.7, '#08020c'); hg.addColorStop(1, '#3a0d2a');
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, cs * 0.42, 0, 6.2832); ctx.fill();
          ctx.strokeStyle = '#F472B6'; ctx.globalAlpha = 0.6 + Math.sin(t * 4 + i) * 0.25; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, cs * 0.42, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
          ctx.setLineDash([2, 4]); ctx.strokeStyle = 'rgba(244,114,182,0.4)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(cx, cy, cs * 0.28, t, t + 6.2832); ctx.stroke(); ctx.setLineDash([]);
        }
      } else if (c === GATE) {
        var gd = L.gd[i], ang = Math.atan2(DY[gd], DX[gd]);
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
        ctx.fillStyle = 'rgba(163,230,53,0.10)'; ctx.fillRect(-cs / 2, -cs / 2, cs, cs);
        ctx.strokeStyle = '#A3E635'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var ch = 0; ch < 2; ch++) {
          var off = ((t * 0.9 + ch * 0.5) % 1) * cs * 0.6 - cs * 0.3;
          ctx.globalAlpha = 0.35 + 0.65 * (1 - Math.abs(off) / (cs * 0.3));
          ctx.beginPath(); ctx.moveTo(off - cs * 0.14, -cs * 0.22); ctx.lineTo(off + cs * 0.08, 0); ctx.lineTo(off - cs * 0.14, cs * 0.22); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      } else if (c === PLATE) {
        var pressed = false;
        S.vis.forEach(function (o) { if (o.on && Math.abs(o.x - (i % n)) < 0.3 && Math.abs(o.y - ((i / n) | 0)) < 0.3) pressed = true; });
        if (pressed) glow(ctx, cx, cy, cs * 0.9, '#8B5CF6', 0.8);
        ctx.fillStyle = pressed ? '#3b2a7a' : '#1c1640';
        TA.rrect(ctx, cx - cs * 0.36, cy - cs * 0.36, cs * 0.72, cs * 0.72, cs * 0.14); ctx.fill();
        ctx.strokeStyle = pressed ? '#d6c8ff' : '#8B5CF6'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, cs * 0.14, 0, 6.2832); ctx.stroke();
      } else if (c === DOOR) {
        var open = S.doorOpen || occupied[i];
        if (open) {
          ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(139,92,246,0.6)'; ctx.lineWidth = 1.5;
          ctx.strokeRect(cx - cs * 0.44, cy - cs * 0.44, cs * 0.88, cs * 0.88); ctx.setLineDash([]);
        } else {
          glow(ctx, cx, cy, cs * 0.8, '#8B5CF6', 0.55);
          ctx.fillStyle = '#4a2fa8'; ctx.fillRect(cx - cs * 0.46, cy - cs * 0.46, cs * 0.92, cs * 0.92);
          ctx.strokeStyle = '#d6c8ff'; ctx.lineWidth = 1.6;
          for (var bar = -1; bar <= 1; bar++) { ctx.beginPath(); ctx.moveTo(cx + bar * cs * 0.24, cy - cs * 0.4); ctx.lineTo(cx + bar * cs * 0.24, cy + cs * 0.4); ctx.stroke(); }
          ctx.strokeRect(cx - cs * 0.46, cy - cs * 0.46, cs * 0.92, cs * 0.92);
        }
      }
    }
    /* gems */
    for (i = 0; i < L.gems.length; i++) {
      if (S.visGems & (1 << i)) continue;
      var gp = L.gems[i]; cx = (gp % n + 0.5) * cs; cy = (((gp / n) | 0) + 0.5) * cs;
      var pul = 1 + Math.sin(t * 4 + i * 1.7) * 0.08, gs = cs * 0.24 * pul;
      glow(ctx, cx, cy, cs * 0.7, '#FFD166', 0.55);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-S.angle);
      ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.moveTo(0, -gs * 1.2); ctx.lineTo(gs, 0); ctx.lineTo(0, gs * 1.2); ctx.lineTo(-gs, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6d6'; ctx.beginPath(); ctx.moveTo(0, -gs * 1.2); ctx.lineTo(gs * 0.35, -gs * 0.1); ctx.lineTo(-gs * 0.35, -gs * 0.1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    /* crates and balls */
    var d = S.st.d, A = S.anim, rolling = A && A.phase === 'roll';
    if (A) d = A.ev.st.d;
    var drop = S.dropT > 0 ? TA.ease(1 - S.dropT / 0.45) : 1;
    for (i = 0; i < S.vis.length; i++) {
      var o = S.vis[i];
      if (!o.on && !(o.gone > 0 && o.gone < 1)) continue;
      cx = (o.x + 0.5) * cs; cy = (o.y + 0.5) * cs - (1 - drop) * cs * 1.4;
      var shrink = o.gone > 0 ? 1 - o.gone : 1;
      if (shrink <= 0.02) continue;
      ctx.globalAlpha = drop;
      if (o.kind === 'crate') drawCrate(ctx, cx, cy, cs * 0.4 * shrink, o);
      else drawBall(ctx, cx, cy, cs * 0.34 * shrink, o, d, rolling, cs);
      ctx.globalAlpha = 1;
    }
    /* a ring on the new thing a callout talks about */
    if (S.tip && S.tip.focus >= 0 && S.tip.t < S.tip.life) {
      var fp = S.tip.focus; cx = (fp % n + 0.5) * cs; cy = (((fp / n) | 0) + 0.5) * cs;
      var ra = cs * (0.62 + Math.sin(t * 5) * 0.08);
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.85 * C((S.tip.life - S.tip.t) / 0.6, 0, 1); ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(cx, cy, ra, t * 1.5, t * 1.5 + 6.2832); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function drawCrate(ctx, x, y, r, o) {
    var sq = o.sq || 0;
    ctx.save(); ctx.translate(x, y);
    glow(ctx, 0, 0, r * 2, '#FFD166', 0.25);
    var cg = ctx.createLinearGradient(-r, -r, r, r);
    cg.addColorStop(0, '#6b4a18'); cg.addColorStop(1, '#3a260a');
    ctx.fillStyle = cg; TA.rrect(ctx, -r, -r * (1 - sq * 0.1), r * 2, r * 2 * (1 - sq * 0.1), r * 0.22); ctx.fill();
    ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-r * 0.62, -r * 0.62); ctx.lineTo(r * 0.62, r * 0.62); ctx.moveTo(r * 0.62, -r * 0.62); ctx.lineTo(-r * 0.62, r * 0.62); ctx.stroke();
    ctx.restore();
  }
  function drawBall(ctx, x, y, r, o, d, rolling, cs) {
    var col = o.i === 0 ? '#35D9F2' : '#F472B6', core = o.i === 0 ? '#d8fbff' : '#ffe0f0';
    /* motion streak behind it while rolling */
    if (rolling) {
      for (var k = 1; k <= 3; k++) {
        ctx.globalAlpha = 0.16 / k;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x - DX[d] * cs * 0.28 * k, y - DY[d] * cs * 0.28 * k, r * (1 - k * 0.12), 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    glow(ctx, x, y, r * 3.2, col, 0.7);
    ctx.save(); ctx.translate(x, y);
    /* squash along gravity when it lands */
    var sq = o.sq || 0;
    if (sq > 0) { var ax = Math.atan2(DY[d], DX[d]); ctx.rotate(ax); ctx.scale(1 - sq * 0.18, 1 + sq * 0.12); ctx.rotate(-ax); }
    var bg = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    bg.addColorStop(0, core); bg.addColorStop(0.55, col); bg.addColorStop(1, o.i === 0 ? '#1667a8' : '#8e2a66');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = core; ctx.globalAlpha *= 0.8; ctx.lineWidth = 1.4; ctx.stroke(); ctx.globalAlpha /= 0.8;
    /* the rolling band shows the spin */
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.clip();
    ctx.rotate(o.spin);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = r * 0.16;
    ctx.beginPath(); ctx.moveTo(-r, r * 0.25); ctx.quadraticCurveTo(0, -r * 0.15, r, r * 0.25); ctx.stroke();
    ctx.fillStyle = 'rgba(10,30,60,0.35)'; ctx.beginPath(); ctx.arc(r * 0.42, r * 0.38, r * 0.13, 0, 6.2832); ctx.fill();
    ctx.restore();
    /* highlight stays at the top left of the screen */
    ctx.rotate(-S.angle);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-r * 0.36, -r * 0.4, r * 0.28, r * 0.17, -0.6, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBackground(g, ctx);
    drawBoard(g, ctx);
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var col = stageColor(g, S.idx);
    /* top bar */
    var tg = ctx.createLinearGradient(0, 0, 0, 112);
    tg.addColorStop(0, 'rgba(8,10,18,0.95)'); tg.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 112);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = font(12, 800); ctx.fillStyle = col;
    ctx.fillText(stageName(g, S.idx), 16, 20);
    ctx.font = font(24, 900); ctx.fillStyle = '#eef2ff';
    var lbl = isDaily(g) ? label(g, S.idx) : (S.idx < CAMPAIGN ? 'Maze ' + label(g, S.idx) : label(g, S.idx) + (S.idx === GRAND_IDX ? ' maze' : ''));
    ctx.fillText(lbl, 16, 50);
    /* where this maze sits in its stage */
    var nDots = isDaily(g) ? DAILY.length + 1 : S.idx < CAMPAIGN ? 5 : 0, at = isDaily(g) ? S.idx : S.idx % 5;
    if (nDots) {
      var lx = 16 + ctx.measureText(lbl).width + 14;
      for (var dd = 0; dd < nDots; dd++) {
        ctx.fillStyle = dd < at ? col : dd === at ? '#ffffff' : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(lx + dd * 11, 51, dd === at ? 4 : 3, 0, 6.2832); ctx.fill();
      }
    }
    /* hearts */
    for (var h = 0; h < HEARTS; h++) {
      var on = h < S.hearts, hx = 384 - (HEARTS - 1 - h) * 26, hy = 22;
      if (on) glow(ctx, hx, hy - 3, 18, '#F472B6', 0.5);
      heart(ctx, hx, hy, 10, on ? '#F472B6' : 'rgba(244,114,182,0.12)', on ? '#ffd3ea' : 'rgba(244,114,182,0.45)');
    }
    /* par and stars */
    if (S.L) {
      ctx.textAlign = 'right'; ctx.font = font(13, 800); ctx.fillStyle = '#FFD166';
      ctx.fillText('PAR ' + S.L.par, 384, 52);
      var stars = S.moves <= S.L.par ? 3 : S.moves <= S.L.par + 2 ? 2 : 1;
      for (var s = 0; s < 3; s++) star(ctx, 300 - (2 - s) * 18, 51, 7, s < stars ? '#FFD166' : 'rgba(255,209,102,0.12)', s < stars ? null : 'rgba(255,209,102,0.4)');
      /* tilt pips: gold marks the last tilt for three stars, silver for two */
      var B = S.L.budget, left = B - S.moves;
      ctx.textAlign = 'left'; ctx.font = font(11, 800); ctx.fillStyle = '#8a93bf';
      ctx.fillText('TILTS', 16, 84);
      ctx.font = font(15, 900); ctx.fillStyle = left <= 2 ? '#F472B6' : '#eef2ff';
      ctx.fillText(String(Math.max(0, left)), 58, 84);
      var x0 = 88, span = 296, gap = Math.min(18, span / B), pr = Math.min(5, gap * 0.34);
      for (var p = 0; p < B; p++) {
        var px = x0 + gap * (p + 0.5), used = p < S.moves;
        var pc = p < S.L.par ? '#FFD166' : p < S.L.par + 2 ? '#c8d2ff' : '#4D8DFF';
        ctx.globalAlpha = used ? 0.22 : 1;
        if (!used && p === S.moves && S.phase === 'play') glow(ctx, px, 84, pr * 4, pc, 0.5);
        ctx.fillStyle = pc; ctx.beginPath(); ctx.arc(px, 84, pr, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    drawBottom(g, ctx);
    if (S.banner > 0 && S.phase === 'play') drawBanner(g, ctx);
    if (S.phase === 'wait') {
      ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fillRect(0, BY - 40, W, 80);
      TA.text(ctx, 'Building the next maze', BX, BY - 6, 18, '#eef2ff');
      for (var k = 0; k < 3; k++) { ctx.globalAlpha = 0.3 + 0.7 * ((Math.sin(S.t * 6 - k) + 1) / 2); ctx.fillStyle = '#35D9F2'; ctx.beginPath(); ctx.arc(BX - 16 + k * 16, BY + 20, 4, 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (S.panel) drawPanel(g, ctx);
  }

  function arrowIcon(ctx, x, y, r, dir, color) {
    ctx.save(); ctx.translate(x, y); if (dir < 0) ctx.scale(-1, 1);
    ctx.strokeStyle = color; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI * 0.85, Math.PI * 0.35); ctx.stroke();
    var ax = Math.cos(Math.PI * 0.35) * r, ay = Math.sin(Math.PI * 0.35) * r;
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(ax + 9, ay - 3); ctx.lineTo(ax - 7, ay + 9); ctx.lineTo(ax - 4, ay - 10); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawBottom(g, ctx) {
    /* callout card for something new, or the line about this maze */
    if (S.tip && S.phase === 'play') {
      var tp = TIPS[S.tip.key], a = C(Math.min(S.tip.t / 0.3, (S.tip.life - S.tip.t) / 0.5), 0, 1);
      ctx.globalAlpha = a;
      ctx.font = font(13, 700);
      var lines = wrap(ctx, tp.s, 336), hh = 30 + lines.length * 16;
      var y0 = 522 - hh / 2;
      ctx.fillStyle = 'rgba(17,21,34,0.94)'; TA.rrect(ctx, 16, y0, 368, hh, 12); ctx.fill();
      ctx.strokeStyle = stageColor(g, S.idx); ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = font(12, 900); ctx.fillStyle = stageColor(g, S.idx); ctx.fillText(tp.t, 30, y0 + 15);
      ctx.font = font(13, 700); ctx.fillStyle = '#e6ebff';
      for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], 30, y0 + 33 + i * 16);
      ctx.globalAlpha = 1;
    } else if (S.L) {
      var gems = 0; for (var j = 0; j < S.L.gems.length; j++) if (S.visGems & (1 << j)) gems++;
      var parts = [];
      if (S.L.gems.length) parts.push('Gems ' + gems + '/' + S.L.gems.length);
      parts.push(S.streak >= 1 ? 'Par streak ' + S.streak : 'Clear in ' + S.L.par + ' for three stars');
      TA.text(ctx, parts.join('   ·   '), BX, 522, 13, '#a9b3dd', 'center', 700);
    }
    /* turn buttons (the whole left or right half works too) */
    for (var b = 0; b < 2; b++) {
      var B = BTN[b], pr = b === 0 ? S.press.l : S.press.r, rr = B.r * (1 - pr * 0.08);
      glow(ctx, B.x, B.y, rr * 2, b === 0 ? '#4D8DFF' : '#35D9F2', 0.35 + pr * 0.4);
      ctx.fillStyle = 'rgba(17,21,34,0.92)'; ctx.beginPath(); ctx.arc(B.x, B.y, rr, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = b === 0 ? '#4D8DFF' : '#35D9F2'; ctx.lineWidth = 2.5; ctx.stroke();
      arrowIcon(ctx, B.x, B.y, 15, B.id, '#eef2ff');
    }
    TA.text(ctx, 'TAP A SIDE TO TURN', BX, 598, 11, 'rgba(169,179,221,0.7)', 'center', 800);
  }
  function drawBanner(g, ctx) {
    var a = C(Math.min((1.7 - S.banner) / 0.2, S.banner / 0.4), 0, 1);
    ctx.globalAlpha = a * 0.85;
    ctx.fillStyle = '#080A12'; ctx.fillRect(0, BY - 46, W, 92);
    ctx.globalAlpha = a;
    var st = stageOf(S.idx, g), col = stageColor(g, S.idx);
    ctx.fillStyle = col; ctx.fillRect(0, BY - 46, W, 2); ctx.fillRect(0, BY + 44, W, 2);
    var top = isDaily(g) ? (S.idx >= DAILY.length ? "TODAY'S GRAND MAZE" : "TODAY'S RUN") : st < 7 ? 'STAGE ' + (st + 1) + ' OF 7' : st === 7 ? 'FINAL MAZE' : 'ENCORE';
    var name = isDaily(g) ? (S.idx >= DAILY.length ? 'Beat it to finish the day' : (DAILY.length + 1) + ' mazes, same for everyone') : st < 7 ? STAGES[st].name : st === 7 ? 'The Grand Maze' : 'Endless mazes';
    TA.text(ctx, top, BX, BY - 18, 13, col, 'center', 900);
    TA.text(ctx, name, BX, BY + 12, 30, '#ffffff', 'center', 900);
    ctx.globalAlpha = 1;
  }
  function drawPanel(g, ctx) {
    var P = S.panel, a = C(P.t / 0.25, 0, 1);
    if (P.t < 0) return;
    ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#05060d'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = a;
    if (P.kind === 'lose') {
      ctx.fillStyle = 'rgba(17,21,34,0.97)'; TA.rrect(ctx, 40, 230, 320, 170, 18); ctx.fill();
      ctx.strokeStyle = '#F472B6'; ctx.lineWidth = 2; ctx.stroke();
      var sh = Math.min(1, P.t / 0.3), hs = 32 * (1 + (1 - sh) * 0.25);
      glow(ctx, BX, 272, 56, '#F472B6', 0.5);
      heart(ctx, BX, 286, hs, '#F472B6', '#ffd3ea');
      ctx.strokeStyle = '#111522'; ctx.lineWidth = 4; ctx.lineJoin = 'miter';
      ctx.beginPath(); ctx.moveTo(BX + 1, 286 - hs * 0.45); ctx.lineTo(BX - 6, 286 - hs * 0.2); ctx.lineTo(BX + 6, 286 - hs * 0.02); ctx.lineTo(BX - 3, 286 + hs * 0.18); ctx.lineTo(BX, 286 + hs * 0.34); ctx.stroke();
      ctx.font = font(15, 800); ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
      var wl = wrap(ctx, P.why, 280);
      for (var i = 0; i < wl.length; i++) ctx.fillText(wl[i], BX, 318 + i * 20);
      TA.text(ctx, P.final ? 'No hearts left' : (S.hearts === 1 ? '1 heart left · same maze again' : S.hearts + ' hearts left · same maze again'), BX, 320 + wl.length * 20 + 6, 13, '#F472B6', 'center', 800);
    } else if (P.kind === 'clear') {
      var hgt = 196 + P.lines.length * 24 + (P.heartBack ? 22 : 0), y0 = 318 - hgt / 2 - 10;
      ctx.fillStyle = 'rgba(17,21,34,0.97)'; TA.rrect(ctx, 30, y0, 340, hgt, 18); ctx.fill();
      ctx.strokeStyle = P.grand ? '#FFD166' : '#35D9F2'; ctx.lineWidth = 2; ctx.stroke();
      var ttl = P.grand ? 'GRAND MAZE BEATEN!' : P.stageDone ? 'STAGE CLEARED!' : 'MAZE CLEARED';
      TA.text(ctx, ttl, BX, y0 + 30, 20, P.grand ? '#FFD166' : '#ffffff', 'center', 900);
      for (var s = 0; s < 3; s++) {
        var st = C((P.t - 0.15 - s * 0.16) / 0.2, 0, 1), on = s < P.stars;
        var sz = 18 * (on ? (st < 1 ? 0.4 + st * 0.9 : 1.15 - Math.min(0.15, (P.t - 0.5 - s * 0.16))) : 1);
        if (on && st > 0) glow(ctx, BX + (s - 1) * 52, y0 + 76, 40, '#FFD166', 0.6 * st);
        star(ctx, BX + (s - 1) * 52, y0 + 76, Math.max(1, sz), on && st > 0 ? '#FFD166' : 'rgba(255,209,102,0.12)', on && st > 0 ? '#fff3c4' : 'rgba(255,209,102,0.45)');
        if (on && st > 0 && !P['s' + s]) { P['s' + s] = 1; g.sfx('coin', 4 + s * 3); }
      }
      TA.text(ctx, 'Tilts ' + P.moves + '  ·  Par ' + P.par, BX, y0 + 112, 13, '#a9b3dd', 'center', 700);
      for (var l = 0; l < P.lines.length; l++) {
        var ly = y0 + 142 + l * 24;
        ctx.globalAlpha = a * C((P.t - 0.3 - l * 0.08) / 0.2, 0, 1);
        TA.text(ctx, P.lines[l][0], 56, ly, 14, '#e6ebff', 'left', 700);
        TA.text(ctx, '+' + P.lines[l][1], 344, ly, 14, '#FFD166', 'right', 800);
      }
      ctx.globalAlpha = a;
      var by = y0 + 142 + P.lines.length * 24;
      if (P.heartBack) { TA.text(ctx, 'Stage bonus: a heart back', BX, by, 13, '#F472B6', 'center', 800); by += 22; }
      TA.text(ctx, '+' + P.pts, BX, by + 12, 26, '#FFD166', 'center', 900);
      ctx.globalAlpha = a * (0.55 + Math.sin(S.t * 4) * 0.35);
      TA.text(ctx, P.grand && isDaily(g) ? 'Tap to finish' : 'Tap to continue', BX, by + 44, 13, '#ffffff', 'center', 800);
    } else if (P.kind === 'ending') {
      ctx.fillStyle = 'rgba(17,21,34,0.97)'; TA.rrect(ctx, 26, 170, 348, 360, 20); ctx.fill();
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2.5; ctx.stroke();
      glow(ctx, BX, 220, 90, '#FFD166', 0.5);
      for (var k = 0; k < 5; k++) star(ctx, BX + (k - 2) * 30, 214, k === 2 ? 14 : 9, '#FFD166');
      TA.text(ctx, 'YOU BEAT TUMBLETURN', BX, 256, 22, '#ffffff', 'center', 900);
      TA.text(ctx, 'All 7 stages and the Grand Maze.', BX, 284, 14, '#c8d2ff', 'center', 700);
      TA.text(ctx, S.stars + (S.stars === 1 ? ' star  ·  ' : ' stars  ·  ') + S.gemsTotal + ' gems  ·  best streak ' + S.bestStreak, BX, 312, 13, '#FFD166', 'center', 800);
      TA.text(ctx, 'Encore mazes keep going with fewer spare tilts.', BX, 348, 13, '#a9b3dd', 'center', 700);
      TA.text(ctx, 'Your score keeps counting.', BX, 368, 13, '#a9b3dd', 'center', 700);
      ctx.fillStyle = '#35D9F2'; TA.rrect(ctx, 50, 404, 300, 52, 14); ctx.fill();
      TA.text(ctx, 'Keep going: Encore', BX, 430, 17, '#06121a', 'center', 900);
      ctx.strokeStyle = '#8a93bf'; ctx.lineWidth = 2; TA.rrect(ctx, 90, 466, 220, 46, 14); ctx.stroke();
      TA.text(ctx, 'Finish run', BX, 489, 15, '#e6ebff', 'center', 800);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- kit hook-up ---------- */
  TA.run({
    slug: 'tilt-maze', width: W, height: H, maxScale: 1.25,
    coachAt: 0.2,
    modes: [
      { id: 'endless', label: 'Endless', hint: '7 stages of 5 mazes, then the Grand Maze, then Encore mazes. Three hearts.' },
      { id: 'daily', label: "Today's run", hint: 'The same 7 mazes and daily grand maze for everyone today.' }
    ],
    seedSalt: 41,
    waitForInput: true,
    waitText: 'Tap a side of the maze to turn it',
    coach: 'Phone: tap the left or right side, or swipe, to turn the maze. Keys: Left and Right arrows (or A and D) turn it.',
    setup: function (g) { newRun(g); g.stat('lvl', label(g, 0)); g.stat('stars', 0); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onMode: function (g) { newRun(g); g.stat('lvl', label(g, 0)); },
    down: function (g, p) { down = { x: p.x, y: p.y }; },
    up: function (g, p) { onUp(g, p); },
    key: function (g, k) {
      if (S.phase === 'clear' || S.phase === 'lose') { if (k === 'Space' || k === 'Enter' || /^Arrow/.test(k) || k === 'KeyA' || k === 'KeyD') continueOn(g); return; }
      if (S.phase === 'ending') {
        if (S.panel.t < 0.5) return;
        if (k === 'Enter' || k === 'Space') { S.panel = null; S.phase = 'play'; g.sfx('select'); next(g); }
        else if (k === 'KeyF') finishRun(g, 'Grand maze beaten');
        return;
      }
      if (k === 'ArrowLeft' || k === 'KeyA' || k === 'KeyQ') tilt(g, -1);
      else if (k === 'ArrowRight' || k === 'KeyD' || k === 'KeyE') tilt(g, 1);
    }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__tiltmaze = function () { return S; };
    window.__tiltmazeJump = function (idx) { var g = TA.current, r = levelRng(idx); S.cache[idx] = makeLevel(r, specFor(g, idx, levelRng(idx))); S.seen = {}; enterLevel(g, idx); };
    window.__tiltmazeE = { levelMaker: levelMaker, levelRng: levelRng, GRAND_IDX: GRAND_IDX, roll: roll, solve: solve, startState: startState, isWin: isWin, makeLevel: makeLevel, STAGES: STAGES, GRAND: GRAND, encoreSpec: encoreSpec, specFor: specFor, CAMPAIGN: CAMPAIGN, DAILY: DAILY };
  }
})();
