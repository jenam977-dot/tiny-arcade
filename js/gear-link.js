/* Gear Link — a gear train puzzle. Pegs sit on a triangular grid. Place gears
   from a small tray so the gold motor drives every pink target gear, each
   turning the way its arrow shows. Meshing gears turn opposite ways, so the
   length of the chain decides the direction. A loop of odd length jams the
   whole train with a clank. Small gears mesh with the next peg over; big
   gears skip a peg and mesh with small gears on the pegs between rows, but
   they block every peg next to them.
   Every level is generated from a seed by first building a working gear
   train, then a search solver proves it can be solved and sets par, the
   fewest gears it takes. Endless chains levels against a shift clock;
   Today's run is five fixed levels for everyone. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#FF5A7A', ink: '#dfe6ff', dim: '#8a93bf', steel: '#8790b8' };

  /* ---------- the peg lattice ---------- */
  var U = 49, RH = U * Math.sqrt(3) / 2, SQ3 = Math.sqrt(3);
  var COLS = 6, ROWS = 8, N = COLS * ROWS;
  var X0 = (W - (COLS - 0.5) * U) / 2, Y0 = 152;
  var RAD = [0.5 * U, (SQ3 - 0.5) * U];          /* pitch radius: small, big */
  var TEETH = [13, 32];
  var TIP = 3.6, ROOT = 3.8;                     /* tooth height above / below pitch circle */
  var PITCH = (TAU * RAD[0] / TEETH[0] + TAU * RAD[1] / TEETH[1]) / 2;
  var BOARD = { x: 10, y: 86, w: 380, h: 432 };
  var TRAY = { x: 10, y: 528, w: 380, h: 102 };
  var BTN = {
    s: { x: 18, y: 540, w: 92, h: 78 },
    l: { x: 116, y: 540, w: 100, h: 78 },
    hint: { x: 224, y: 540, w: 76, h: 78 },
    clear: { x: 306, y: 540, w: 76, h: 78 }
  };
  var DAILY_SET = [3, 5, 8, 11, 14], CLOCK_START = 60, CLOCK_CAP = 150;
  /* Endless levels 1..FREE_LEVELS are practice: the shift clock waits until the next level */
  var FREE_LEVELS = 3;
  function clockOn() { return !S.daily && S.n > FREE_LEVELS; }
  var KIND_FREE = 0, KIND_MOTOR = 1, KIND_TARGET = 2, KIND_BOLT = 3;

  var PX = [], PY = [], D1 = [], D3 = [], D2 = [];
  (function () {
    var i, j;
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { PX.push(X0 + (c + (r & 1) * 0.5) * U); PY.push(Y0 + r * RH); }
    for (i = 0; i < N; i++) {
      D1.push([]); D3.push([]); D2.push([]);
      for (j = 0; j < N; j++) {
        if (i === j) continue;
        var d = Math.hypot(PX[i] - PX[j], PY[i] - PY[j]) / U;
        if (Math.abs(d - 1) < 0.02) D1[i].push(j);
        else if (Math.abs(d - SQ3) < 0.02) D3[i].push(j);
        else if (Math.abs(d - 2) < 0.02) D2[i].push(j);
      }
    }
  })();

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
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- rules ---------- */
  /* sz[i]: -1 empty, 0 small, 1 big. Small-small mesh at distance 1, small-big
     at sqrt(3). Any other pair closer than the sum of their radii overlaps. */
  function legal(sz, i, s) {
    var k, a = D1[i];
    if (s === 0) { for (k = 0; k < a.length; k++) if (sz[a[k]] === 1) return false; return true; }
    for (k = 0; k < a.length; k++) if (sz[a[k]] >= 0) return false;
    a = D3[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 1) return false;
    a = D2[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 1) return false;
    return true;
  }
  /* the pegs whose gears stop a gear of size s going on peg i */
  function blockers(sz, i, s) {
    var out = [], k, a = D1[i];
    if (s === 0) { for (k = 0; k < a.length; k++) if (sz[a[k]] === 1) out.push(a[k]); return out; }
    for (k = 0; k < a.length; k++) if (sz[a[k]] >= 0) out.push(a[k]);
    a = D3[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 1) out.push(a[k]);
    a = D2[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 1) out.push(a[k]);
    return out;
  }
  function eachMesh(sz, i, fn) {
    var k, a, s = sz[i];
    if (s === 0) { a = D1[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 0) fn(a[k]); }
    a = D3[i]; for (k = 0; k < a.length; k++) { var t = sz[a[k]]; if (t >= 0 && t + s === 1) fn(a[k]); }
  }

  /* Spread the drive from every motor. Each driven gear gets a sign (+1
     clockwise, -1 counter-clockwise). A clash (odd loop, or two motors that
     disagree) jams that whole connected train. */
  function evaluate(L, sz, ignoreDir) {
    var sign = new Int8Array(N), par = new Int8Array(N).fill(-1), comp = new Int8Array(N).fill(-1), jamC = [], jamEdge = null;
    var q = [], cid = 0, i, m;
    for (m = 0; m < L.motors.length; m++) {
      var mp = L.motors[m];
      if (comp[mp] >= 0) continue;
      var bad = false; q.length = 0; q.push(mp); sign[mp] = L.dir[mp]; comp[mp] = cid;
      for (var h = 0; h < q.length; h++) {
        var cur = q[h];
        eachMesh(sz, cur, function (j) {
          var want = -sign[cur];
          if (comp[j] < 0) {
            comp[j] = cid; sign[j] = want; par[j] = cur; q.push(j);
            if (L.kind[j] === KIND_MOTOR && L.dir[j] !== want) { bad = true; if (!jamEdge) jamEdge = [cur, j]; }
          } else if (sign[j] !== want) { bad = true; if (!jamEdge) jamEdge = [cur, j]; }
        });
      }
      jamC.push(bad); cid++;
    }
    var jam = false; for (i = 0; i < jamC.length; i++) if (jamC[i]) jam = true;
    var ok = 0, wrong = 0, reached = 0;
    for (i = 0; i < L.targets.length; i++) {
      var t = L.targets[i];
      if (comp[t] < 0) continue;
      reached++;
      if (jamC[comp[t]]) continue;
      if (ignoreDir || sign[t] === L.dir[t]) ok++; else wrong++;
    }
    return { sign: sign, par: par, comp: comp, jamC: jamC, jam: jam, jamEdge: jamEdge, ok: ok, wrong: wrong, reached: reached, allOk: ok === L.targets.length && !jam };
  }
  function jammedAt(ev, i) { return ev.comp[i] >= 0 && ev.jamC[ev.comp[i]]; }

  /* ---------- solver: iterative deepening with a lower bound ---------- */
  /* Only gears that touch the driven train can matter, so the search grows the
     train one gear at a time. A jam or a target turning the wrong way can
     never be undone by adding gears, so those branches are cut. */
  function lowerCosts(L) {
    var out = [];
    for (var ti = 0; ti < L.targets.length; ti++) {
      var d = new Int16Array(N).fill(999), dq = [L.targets[ti]];
      d[L.targets[ti]] = 0;
      for (var h = 0; h < dq.length; h++) {   /* small graph: relax until stable */
        var u = dq[h], nb = D1[u].concat(D3[u]);
        for (var k = 0; k < nb.length; k++) {
          var v = nb[k]; if (!L.has[v]) continue;
          var w = L.kind[v] === KIND_FREE ? 1 : 0;
          if (d[u] + w < d[v]) { d[v] = d[u] + w; dq.push(v); }
        }
      }
      out.push(d);
    }
    return out;
  }
  /* allocation-free evaluation for the solver: fills sc.sign / sc.comp and
     returns 0 ok-so-far, 1 dead (jam or wrong way), 2 solved */
  function makeScratch() { return { sign: new Int8Array(N), comp: new Int8Array(N), q: new Int8Array(N) }; }
  function quickEval(L, sz, sc, ignoreDir) {
    var sign = sc.sign, comp = sc.comp, q = sc.q, i, k, a, m;
    for (i = 0; i < N; i++) { sign[i] = 0; comp[i] = -1; }
    for (m = 0; m < L.motors.length; m++) {
      var mp = L.motors[m];
      if (comp[mp] >= 0) continue;
      var qn = 0; q[qn++] = mp; sign[mp] = L.dir[mp]; comp[mp] = m;
      for (var h = 0; h < qn; h++) {
        var cur = q[h], s = sz[cur], want = -sign[cur];
        if (s === 0) {
          a = D1[cur];
          for (k = 0; k < a.length; k++) {
            var j = a[k]; if (sz[j] !== 0) continue;
            if (comp[j] < 0) { comp[j] = m; sign[j] = want; q[qn++] = j; if (L.kind[j] === KIND_MOTOR && L.dir[j] !== want) return 1; }
            else if (sign[j] !== want) return 1;
          }
        }
        a = D3[cur];
        for (k = 0; k < a.length; k++) {
          var j2 = a[k], t = sz[j2]; if (t < 0 || t + s !== 1) continue;
          if (comp[j2] < 0) { comp[j2] = m; sign[j2] = want; q[qn++] = j2; if (L.kind[j2] === KIND_MOTOR && L.dir[j2] !== want) return 1; }
          else if (sign[j2] !== want) return 1;
        }
      }
    }
    var all = true;
    for (i = 0; i < L.targets.length; i++) {
      var tg = L.targets[i];
      if (comp[tg] < 0) { all = false; continue; }
      if (!ignoreDir && sign[tg] !== L.dir[tg]) return 1;
    }
    return all ? 2 : 0;
  }
  function solve(L, tray, opts) {
    opts = opts || {};
    var cap = opts.cap || 30000, maxD = opts.maxDepth || 12, ignoreDir = !!opts.ignoreDir;
    var sz = L.base.slice(), used = [0, 0], nodes = 0, found = null, visited = null;
    var costs = L.costs || (L.costs = lowerCosts(L));
    var scr = [];
    for (var d0 = 0; d0 <= maxD + 1; d0++) scr.push(makeScratch());
    var free = []; for (var f0 = 0; f0 < N; f0++) if (L.has[f0] && L.kind[f0] === KIND_FREE) free.push(f0);
    function heur(sc) {
      var best = 0;
      for (var ti = 0; ti < L.targets.length; ti++) {
        var t = L.targets[ti];
        if (sc.comp[t] >= 0) continue;
        var d = costs[ti], m = 999;
        for (var j = 0; j < N; j++) if (sc.sign[j] !== 0) { var c = d[j] - (L.kind[j] === KIND_FREE ? 1 : 0); if (c < m) m = c; }
        if (m > best) best = m;
      }
      return best;
    }
    function touches(sc, i, s) {
      var k, a;
      if (s === 0) {
        a = D1[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 0 && sc.sign[a[k]] !== 0) return true;
        a = D3[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 1 && sc.sign[a[k]] !== 0) return true;
        return false;
      }
      a = D3[i]; for (k = 0; k < a.length; k++) if (sz[a[k]] === 0 && sc.sign[a[k]] !== 0) return true;
      return false;
    }
    function dfs(depth, bound) {
      if (++nodes > cap) return 2;
      var sc = scr[depth], st = quickEval(L, sz, sc, ignoreDir);
      if (st === 1) return 0;
      if (st === 2) { found = []; for (var f = 0; f < N; f++) if (sz[f] >= 0 && L.kind[f] === KIND_FREE) found.push({ i: f, s: sz[f] }); return 1; }
      if (depth >= bound || depth + heur(sc) > bound) return 0;
      var key = ''; for (var kk = 0; kk < free.length; kk++) key += sz[free[kk]] + 1;
      if (visited.has(key)) return 0;
      visited.add(key);
      for (var fi = 0; fi < free.length; fi++) {
        var i = free[fi];
        if (sz[i] >= 0) continue;
        for (var s = 0; s < 2; s++) {
          if (used[s] >= tray[s] || !legal(sz, i, s) || !touches(sc, i, s)) continue;
          sz[i] = s; used[s]++;
          var r = dfs(depth + 1, bound);
          sz[i] = -1; used[s]--;
          if (r) return r;
        }
      }
      return 0;
    }
    for (var b = 0; b <= maxD; b++) {
      visited = new Set();
      var r = dfs(0, b);
      if (r === 1) return { par: found.length, sol: found, nodes: nodes };
      if (r === 2) return { par: -1, aborted: true, nodes: nodes };
    }
    return { par: -1, nodes: nodes };
  }

  /* ---------- level generator: build a working train, then hide it ---------- */
  function params(n) {
    var P = { n: n };
    P.targets = n < 4 ? 1 : n < 10 ? 2 : (n % 3 === 1 ? 3 : 2);
    P.chain = n === 1 ? 2 : n === 2 ? 3 : n === 3 ? 3 : Math.min(n >= 16 ? 10 : 9, 2 + Math.floor(n * 0.5));
    P.big = n >= 3; P.bigP = n === 3 ? 0.55 : 0.32;
    P.density = Math.min(0.55, 0.16 + n * 0.03);
    P.slackS = n < 4 ? 1 : n < 12 ? 1 : (n % 2);
    P.slackL = n >= 5 && n % 3 === 2 ? 1 : 0;
    P.decoyBolts = n < 6 ? 0 : n < 11 ? 1 : 2;
    P.chainBolt = n >= 7 && n % 2 === 1;
    P.motor2 = n >= 8 && n % 3 !== 1;
    P.minPar = n === 1 ? 2 : n <= 3 ? 3 : Math.min(8, P.chain - (n < 8 ? 1 : 2));
    P.maxPar = 11;
    return P;
  }

  function newGrid() { return new Int8Array(N).fill(-1); }

  function attempt(P, r) {
    var sz = newGrid(), kind = new Int8Array(N), dir = new Int8Array(N), sign = new Int8Array(N), tree = [], ends = [];
    function add(i, s, sg) { sz[i] = s; sign[i] = sg; tree.push(i); }
    function meshCount(i, s) { var n0 = 0, keep = sz[i]; sz[i] = s; eachMesh(sz, i, function () { n0++; }); sz[i] = keep; return n0; }
    function grow(p, origin, preferBig) {
      var opts = [], sizes = P.big ? (preferBig ? [1, 0] : [0, 1]) : [0];
      for (var si = 0; si < sizes.length && !opts.length; si++) {
        var s = sizes[si], list = sz[p] === 0 && s === 0 ? D1[p] : sz[p] + s === 1 ? D3[p] : [];
        for (var k = 0; k < list.length; k++) {
          var q = list[k];
          if (sz[q] >= 0 || !legal(sz, q, s) || meshCount(q, s) !== 1) continue;
          var d = Math.hypot(PX[q] - PX[origin], PY[q] - PY[origin]) / U;
          opts.push({ q: q, s: s, score: d + r() * 1.6 });
        }
      }
      if (!opts.length) return -1;
      opts.sort(function (a, b) { return b.score - a.score; });
      var o = r() < 0.72 ? opts[0] : opts[Math.floor(r() * opts.length)];
      add(o.q, o.s, -sign[p]);
      return o.q;
    }
    /* motor */
    var m = Math.floor(r() * N);
    add(m, 0, 1); kind[m] = KIND_MOTOR; dir[m] = 1;
    var motors = [m];
    /* arms: each ends in a target */
    var total = P.chain + P.targets, lens = [], arms = P.targets, i, k;
    for (i = 0; i < arms; i++) lens.push(1);
    for (i = arms; i < total; i++) lens[Math.floor(r() * arms)]++;
    var bigLeft = P.n === 3 ? 1 : 0;
    for (var a = 0; a < arms; a++) {
      var startAt, origin;
      if (a === arms - 1 && P.motor2 && a > 0) {
        /* a second motor, far from the first, drives the last arm */
        var cand = [];
        for (i = 0; i < N; i++) if (sz[i] < 0 && legal(sz, i, 0) && meshCount(i, 0) === 0 && Math.hypot(PX[i] - PX[m], PY[i] - PY[m]) > 2.5 * U) cand.push(i);
        if (!cand.length) return null;
        var m2 = cand[Math.floor(r() * cand.length)], d2 = r() < 0.5 ? 1 : -1;
        add(m2, 0, d2); kind[m2] = KIND_MOTOR; dir[m2] = d2; motors.push(m2);
        startAt = m2; origin = m2;
      } else if (a === 0) { startAt = m; origin = m; }
      else {
        var pool = tree.filter(function (t) { return kind[t] === KIND_FREE && ends.indexOf(t) < 0; });
        if (!pool.length) pool = [m];
        startAt = pool[Math.floor(r() * pool.length)]; origin = m;
      }
      var cur = startAt;
      for (k = 0; k < lens[a]; k++) {
        var wantBig = bigLeft > 0 && k === Math.floor(lens[a] / 2) && k < lens[a] - 1;
        var nx = grow(cur, origin, wantBig || (P.big && r() < P.bigP));
        if (nx < 0) return null;
        if (wantBig && sz[nx] === 1) bigLeft--;
        cur = nx;
      }
      ends.push(cur); kind[cur] = KIND_TARGET; dir[cur] = sign[cur];
    }
    if (bigLeft > 0) return null;
    /* a bolted gear inside the train */
    if (P.chainBolt) {
      var inner = tree.filter(function (t) { return kind[t] === KIND_FREE; });
      if (inner.length > 2) { var b = inner[1 + Math.floor(r() * (inner.length - 1))]; kind[b] = KIND_BOLT; }
    }
    /* decoy bolted gears that touch nothing in the working train */
    for (k = 0; k < P.decoyBolts; k++) {
      var dc = [];
      for (i = 0; i < N; i++) for (var s2 = 0; s2 < 2; s2++) if (sz[i] < 0 && legal(sz, i, s2) && meshCount(i, s2) === 0) dc.push([i, s2]);
      if (!dc.length) break;
      var pk = dc[Math.floor(r() * dc.length)];
      sz[pk[0]] = pk[1]; kind[pk[0]] = KIND_BOLT;
    }
    /* pegs: the train, plus decoys */
    var has = new Uint8Array(N);
    for (i = 0; i < N; i++) if (sz[i] >= 0 || r() < P.density) has[i] = 1;
    var base = newGrid(), tray = [0, 0];
    for (i = 0; i < N; i++) {
      if (sz[i] < 0) continue;
      if (kind[i] === KIND_FREE) tray[sz[i]]++; else base[i] = sz[i];
    }
    tray[0] += P.slackS; tray[1] += P.slackL;
    var targets = []; for (i = 0; i < N; i++) if (kind[i] === KIND_TARGET) targets.push(i);
    var L = { has: has, base: base, kind: kind, dir: dir, motors: motors, targets: targets, tray: tray, P: P };
    for (i = 0; i < N; i++) if (kind[i] === KIND_FREE && sz[i] < 0) dir[i] = 0;
    return L;
  }

  function generate(n, seed) {
    var P = params(n), r = TA.rng(seed), L = null, res = null, tries = 0, spent = 0, good = null;
    for (; tries < 90; tries++) {
      if (tries === 45) P.minPar = Math.max(2, P.minPar - 1);
      if (tries === 70) P.minPar = Math.max(2, P.minPar - 1);
      L = attempt(P, r);
      if (!L) continue;
      res = solve(L, L.tray);
      spent += res.nodes;
      if (spent > 160000 && good) { L = good.L; res = good.res; break; }
      if (res.par < 1) continue;
      if (!good || res.par > good.res.par) good = { L: L, res: res };
      if (res.par < P.minPar || res.par > P.maxPar) continue;
      if (n === 2 || (n >= 5 && n % 4 === 1)) {          /* the direction must matter */
        var nd = solve(L, L.tray, { ignoreDir: true, maxDepth: res.par - 1 });
        spent += nd.nodes;
        if (!(nd.par >= 0 && nd.par < res.par)) continue;
      }
      if (n === 3) {                                       /* a big gear must be needed */
        var nb = solve(L, [L.tray[0] + 3, 0], { maxDepth: res.par });
        spent += nb.nodes;
        if (nb.par >= 0 && nb.par <= res.par) continue;
      }
      break;
    }
    if (tries >= 90 && good) { L = good.L; res = good.res; }
    if (!L || !res || res.par < 1) {                               /* safety net: a plain short train */
      P = params(1); r = TA.rng(seed ^ 0x5bd1e995);
      do { L = attempt(P, r); res = L ? solve(L, L.tray) : null; } while (!res || res.par < 1);
    }
    L.par = res.par; L.sol = res.sol; L.nodes = res.nodes; L.tries = tries; L.n = n;
    /* tray: never fewer than the solution needs */
    var need = [0, 0]; L.sol.forEach(function (g) { need[g.s]++; });
    L.tray[0] = Math.max(L.tray[0], need[0]); L.tray[1] = Math.max(L.tray[1], need[1]);
    return L;
  }

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    var daily = g.mode === 'daily';
    S = {
      daily: daily, seedBase: daily ? (TA.todaySeed() * 7919 + 59) >>> 0 : (Math.floor(g.rng() * 2147483647) >>> 0),
      n: 0, L: null, sz: null, ev: null, gv: [], clock: CLOCK_START, lvlT: 0, theta: 0, speed: 1,
      phase: 'play', phaseT: 0, pref: 0, cur: -1, kbd: false, hint: null, hints: 0, hintsTotal: 0,
      streak: 0, bestStreak: 0, perfects: 0, cleared: 0, jams: 0, totalTime: 0, totalGears: 0, totalPar: 0,
      banner: '', bannerSub: '', bannerT: 0, msg: '', msgT: 0, msgCol: COL.ink, clearInfo: null,
      btnFlash: { s: 0, l: 0, hint: 0, clear: 0 }, shownTips: {}, jamT: 0, tickT: 0, sparks: [], ptrStart: null
    };
    loadLevel(g, 1);
  }
  function levelN(k) { return S.daily ? DAILY_SET[k - 1] : k; }

  function loadLevel(g, k) {
    S.n = k;
    var L = generate(levelN(k), (S.seedBase + k * 104729) >>> 0);
    S.L = L;
    S.sz = L.base.slice();
    S.gv = [];
    for (var i = 0; i < N; i++) S.gv.push({ ang: hash(i, k) * TAU, pop: 0, flash: 0, wig: 0, off: 0, wasSign: 0, jam: 0 });
    for (i = 0; i < N; i++) if (S.sz[i] >= 0) S.gv[i].pop = 1;
    S.phase = 'play'; S.phaseT = 0; S.lvlT = 0; S.hint = null; S.hints = 0; S.speed = 1; S.sparks = [];
    S.cur = L.motors[0]; S.ev = null;
    refresh(g, true);
    g.stat('level', S.daily ? k + '/5' : k);
    g.stat('par', L.par);
    var tip = '', P = L.P;
    if (P.big && !S.shownTips.big && trayHasBig()) { S.shownTips.big = 1; tip = 'Big gears reach the peg past the next one'; }
    else if (L.targets.length > 1 && !S.shownTips.two) { S.shownTips.two = 1; tip = 'Drive every pink gear the way it points'; }
    else if (hasBolts() && !S.shownTips.bolt) { S.shownTips.bolt = 1; tip = 'Grey gears are bolted down: use them or avoid them'; }
    else if (L.motors.length > 1 && !S.shownTips.m2) { S.shownTips.m2 = 1; tip = 'Two motors: link them the wrong way and they jam'; }
    S.banner = S.daily ? 'LEVEL ' + k + ' OF 5' : 'LEVEL ' + k;
    S.bannerSub = tip || ('Par ' + L.par + ' gear' + (L.par > 1 ? 's' : '') + ' · ' + L.targets.length + ' target' + (L.targets.length > 1 ? 's' : ''));
    S.bannerT = tip ? 2.6 : 1.6;
    if (!S.daily && k <= FREE_LEVELS && !tip) { S.bannerSub = 'Practice · no clock until level ' + (FREE_LEVELS + 1); S.bannerT = 2.2; }
    if (!S.daily && k === FREE_LEVELS + 1) {
      S.banner = 'LEVEL ' + k + ' · CLOCK ON'; S.bannerSub = 'Finished machines add time'; S.bannerT = 2.8;
      TA.tone({ f: 330, f2: 660, d: 0.2, type: 'triangle', v: 0.14, at: 0.1 });
    }
    S.msgT = 0;
  }
  function trayHasBig() { return S.L.tray[1] > 0; }
  function hasBolts() { for (var i = 0; i < N; i++) if (S.L.kind[i] === KIND_BOLT) return true; return false; }
  function used(s) { var n0 = 0; for (var i = 0; i < N; i++) if (S.L.kind[i] === KIND_FREE && S.sz[i] === s) n0++; return n0; }
  function placedCount() { return used(0) + used(1); }
  function left(s) { return S.L.tray[s] - used(s); }

  /* re-evaluate the machine after a change and play the right feedback */
  function refresh(g, silent) {
    var L = S.L, old = S.ev, ev = evaluate(L, S.sz), i;
    S.ev = ev;
    var newlyDriven = [];
    for (i = 0; i < N; i++) {
      var gv = S.gv[i], sg = S.sz[i] >= 0 && !jammedAt(ev, i) ? ev.sign[i] : 0;
      if (sg !== 0 && gv.wasSign === 0) newlyDriven.push(i);
      if (sg !== 0 && gv.wasSign !== 0 && sg !== gv.wasSign) newlyDriven.push(i);
      gv.wasSign = sg;
    }
    /* phase-lock new gears to the gear that drives them so the teeth interleave */
    newlyDriven.sort(function (a, b) { return depthOf(ev, a) - depthOf(ev, b); });
    for (var n0 = 0; n0 < newlyDriven.length; n0++) {
      var j = newlyDriven[n0], p = ev.par[j];
      if (p < 0) continue;
      var phi = Math.atan2(PY[j] - PY[p], PX[j] - PX[p]), rA = RAD[S.sz[p]], rB = RAD[S.sz[j]];
      var sigA = (phi - S.gv[p].ang) * rA;
      var want = phi + Math.PI - (PITCH / 2 - sigA) / rB, step = TAU / TEETH[S.sz[j]];
      var cur = S.gv[j].ang + S.gv[j].off;
      var k = Math.round((cur - want) / step);
      var target = want + k * step;
      S.gv[j].off = cur - target; S.gv[j].ang = target;
      if (!silent) {
        var cx = (PX[p] * rB + PX[j] * rA) / (rA + rB), cy = (PY[p] * rB + PY[j] * rA) / (rA + rB);
        g.fx.spray(cx, cy, COL.gold, 5, phi + Math.PI / 2 * ev.sign[j], 1.2, 140);
      }
    }
    if (silent) return;
    var jamNow = ev.jam, jamBefore = old && old.jam;
    if (jamNow && !jamBefore) {
      S.jams++; S.jamT = 0.45;
      for (i = 0; i < N; i++) if (S.sz[i] >= 0 && jammedAt(ev, i)) S.gv[i].jam = 0.45;
      clank(g);
      var e = ev.jamEdge;
      if (e) {
        var jx = (PX[e[0]] + PX[e[1]]) / 2, jy = (PY[e[0]] + PY[e[1]]) / 2;
        g.fx.burst(jx, jy, COL.red, 18, 240, 2.6, 0.5);
        g.fx.text(C(jx, 60, W - 60), jy - 30, 'JAM!', COL.red, 24);
      }
      say(L.motors.length > 1 && ev.jamEdge && (L.kind[ev.jamEdge[0]] === KIND_MOTOR || L.kind[ev.jamEdge[1]] === KIND_MOTOR) ? 'Jammed: those two motors fight each other' : 'Jammed: a loop of odd length locks the gears', COL.red);
    } else if (!jamNow && jamBefore) {
      TA.tone({ f: 300, f2: 700, d: 0.14, type: 'triangle', v: 0.14 });
      say('Unjammed', COL.cyan, 1.2);
    }
    var okBefore = old ? old.ok : 0, wrongBefore = old ? old.wrong : 0;
    if (ev.ok > okBefore && !ev.allOk) {
      g.sfx('coin', 2 + ev.ok * 2);
      for (i = 0; i < L.targets.length; i++) {
        var t = L.targets[i];
        if (!jammedAt(ev, t) && ev.sign[t] === L.dir[t] && !(old && old.sign[t] === L.dir[t] && !jammedAt(old, t))) {
          g.fx.ring(PX[t], PY[t], COL.green, RAD[S.sz[t]] * 1.8, 0.5);
          g.fx.burst(PX[t], PY[t], COL.green, 12, 180, 2.4, 0.5);
        }
      }
    }
    if (ev.wrong > wrongBefore) {
      g.sfx('miss');
      say('Wrong way: that pink gear needs the other direction', COL.pink);
      for (i = 0; i < L.targets.length; i++) {
        var tt = L.targets[i];
        if (!jammedAt(ev, tt) && ev.sign[tt] && ev.sign[tt] !== L.dir[tt]) g.fx.ring(PX[tt], PY[tt], COL.red, RAD[S.sz[tt]] * 1.6, 0.4);
      }
    }
    if (newlyDriven.length && !jamNow) {
      TA.tone({ noise: true, f: 700, f2: 2600, d: 0.16, v: 0.06, hp: true });
    }
    if (ev.allOk && S.phase === 'play') solved(g);
  }
  function depthOf(ev, i) { var d = 0; while (i >= 0 && d < 60) { i = ev.par[i]; d++; } return d; }
  function say(str, col, t) { S.msg = str; S.msgCol = col || COL.ink; S.msgT = t || 2.6; }

  function clank(g) {
    TA.tone({ noise: true, f: 1400, f2: 90, d: 0.28, v: 0.34 });
    TA.tone({ f: 150, f2: 48, d: 0.24, type: 'sawtooth', v: 0.24 });
    TA.tone({ f: 620, f2: 380, d: 0.06, type: 'square', v: 0.12 });
    TA.tone({ f: 540, f2: 300, d: 0.06, type: 'square', v: 0.1, at: 0.07 });
    g.fx.shake(7, 0.3); g.fx.flash(COL.red, 0.18); g.fx.hitstop(0.05); g.buzz(50);
  }

  /* ---------- player actions ---------- */
  function tapPeg(g, i) {
    var L = S.L;
    if (S.phase !== 'play' || i < 0) return;
    S.cur = i;
    if (L.kind[i] !== KIND_FREE) {
      S.gv[i].wig = 0.3; g.sfx('tick');
      say(L.kind[i] === KIND_MOTOR ? 'The gold motor drives the train' : L.kind[i] === KIND_TARGET ? 'Pink targets are fixed: reach them' : 'Grey gears are bolted down', COL.dim, 1.6);
      return;
    }
    var cur = S.sz[i], pref = S.pref, other = 1 - pref, next;
    S.sz[i] = -1;
    function can(s) { return left(s) > 0 && legal(S.sz, i, s); }
    if (cur < 0 && S.hint && S.hint.i === i && S.hint.act === 'place' && can(S.hint.s)) next = S.hint.s;
    else if (cur < 0) next = can(pref) ? pref : can(other) ? other : -2;
    else if (cur === pref) next = can(other) ? other : -1;
    else next = -1;
    if (next === -2) {
      /* nothing fits: say why */
      var bl = blockers(S.sz, i, pref);
      if (!bl.length && left(pref) <= 0) {
        S.btnFlash[pref ? 'l' : 's'] = 0.5;
        var bl2 = blockers(S.sz, i, other);
        if (left(other) > 0 && bl2.length) { bl2.forEach(function (b) { S.gv[b].flash = 0.6; }); say('No ' + (pref ? 'big' : 'small') + ' gears left, and a ' + (other ? 'big' : 'small') + ' one would hit a gear', COL.gold); }
        else say('No ' + (pref ? 'big' : 'small') + ' gears left' + (left(other) > 0 ? '' : ' in the tray'), COL.gold);
      } else {
        (bl.length ? bl : blockers(S.sz, i, other)).forEach(function (b) { S.gv[b].flash = 0.6; });
        say('No room: a gear there would hit the one in red', COL.red, 1.8);
      }
      g.sfx('miss'); g.buzz(12);
      return;
    }
    S.sz[i] = next;
    var gv = S.gv[i];
    if (next >= 0) {
      gv.pop = 0.35; gv.off = 0;
      gv.ang = hash(i, S.n + placedCount()) * TAU;
      if (next === 0) { TA.tone({ f: 1500, f2: 820, d: 0.05, type: 'square', v: 0.1 }); TA.tone({ noise: true, f: 4200, f2: 1600, d: 0.05, v: 0.1, hp: true }); }
      else { TA.tone({ f: 520, f2: 260, d: 0.09, type: 'square', v: 0.12 }); TA.tone({ noise: true, f: 2400, f2: 500, d: 0.09, v: 0.14 }); }
      g.fx.burst(PX[i], PY[i], next ? COL.violet : COL.cyan, next ? 14 : 9, next ? 200 : 150, 2.2, 0.4);
      g.buzz(6);
    } else {
      TA.tone({ f: 700, f2: 300, d: 0.08, type: 'triangle', v: 0.12 });
      g.fx.burst(PX[i], PY[i], COL.dim, 6, 120, 2, 0.3);
    }
    if (S.hint && S.hint.i === i) S.hint = null;
    if (S.bannerT > 0.35) S.bannerT = 0.35;
    refresh(g);
  }

  function removeAt(g, i) {
    if (S.phase !== 'play' || i < 0 || S.L.kind[i] !== KIND_FREE || S.sz[i] < 0) { g.sfx('tick'); return; }
    S.sz[i] = -1;
    TA.tone({ f: 700, f2: 300, d: 0.08, type: 'triangle', v: 0.12 });
    g.fx.burst(PX[i], PY[i], COL.dim, 6, 120, 2, 0.3);
    if (S.hint && S.hint.i === i) S.hint = null;
    refresh(g);
  }

  function clearAll(g) {
    if (S.phase !== 'play') return;
    var any = false;
    for (var i = 0; i < N; i++) if (S.L.kind[i] === KIND_FREE && S.sz[i] >= 0) { any = true; S.sz[i] = -1; g.fx.burst(PX[i], PY[i], COL.dim, 5, 120, 2, 0.3); }
    S.btnFlash.clear = 0.3;
    if (!any) { g.sfx('tick'); return; }
    g.sfx('whoosh');
    S.hint = null;
    refresh(g);
  }

  function setPref(g, s) {
    S.pref = s; S.btnFlash[s ? 'l' : 's'] = 0.3; g.sfx('click');
    say((s ? 'Big' : 'Small') + ' gears go on first', s ? COL.violet : COL.cyan, 1.2);
  }

  /* hint: point at the next gear of a known solution, or a gear in the way */
  function giveHint(g) {
    if (S.phase !== 'play') return;
    var L = S.L, sol = L.sol, i, inSol = {};
    sol.forEach(function (x) { inSol[x.i] = x.s; });
    var h = null;
    for (var k = 0; k < sol.length && !h; k++) {
      var gi = sol[k].i, gs = sol[k].s;
      if (S.sz[gi] === gs) continue;
      if (S.sz[gi] >= 0) { h = { i: gi, act: 'remove' }; break; }
      var bl = blockers(S.sz, gi, gs).filter(function (b) { return L.kind[b] === KIND_FREE; });
      if (bl.length) { h = { i: bl[0], act: 'remove' }; break; }
      if (left(gs) <= 0) {
        for (i = 0; i < N; i++) if (L.kind[i] === KIND_FREE && S.sz[i] === gs && inSol[i] !== gs) { h = { i: i, act: 'remove' }; break; }
        if (h) break;
      }
      h = { i: gi, act: 'place', s: gs };
    }
    if (!h) for (i = 0; i < N; i++) if (L.kind[i] === KIND_FREE && S.sz[i] >= 0 && inSol[i] !== S.sz[i]) { h = { i: i, act: 'remove' }; break; }
    if (!h) return;
    S.hint = { i: h.i, act: h.act, s: h.s, t: 0 };
    S.hints++; S.hintsTotal++; S.btnFlash.hint = 0.3;
    if (clockOn()) { S.clock -= 10; g.fx.text(W - 70, 70, '-10s', COL.red, 16); }
    else if (!S.daily) g.fx.text(W - 70, 70, 'free', COL.green, 16);
    else g.fx.text(BTN.hint.x + BTN.hint.w / 2, BTN.hint.y - 8, '-60', COL.red, 16);
    g.sfx('select');
    g.fx.ring(PX[h.i], PY[h.i], h.act === 'remove' ? COL.red : COL.gold, 40, 0.5);
    say(h.act === 'remove' ? 'Hint: take the marked gear off' : 'Hint: a ' + (h.s ? 'big' : 'small') + ' gear goes on the marked peg', COL.gold, 2.4);
  }

  function solved(g) {
    S.phase = 'solved'; S.phaseT = 0; S.hint = null;
    g.sfx('power');
    g.fx.flash(COL.green, 0.12);
    var L = S.L;
    for (var i = 0; i < L.targets.length; i++) {
      var t = L.targets[i];
      g.fx.ring(PX[t], PY[t], COL.green, RAD[S.sz[t]] * 2.2, 0.6);
      g.fx.burst(PX[t], PY[t], COL.green, 16, 240, 2.6, 0.6);
    }
  }

  function clearLevel(g) {
    var L = S.L, usedN = placedCount(), over = usedN - L.par, perfect = over <= 0, pts;
    var secs = Math.round(S.lvlT);
    if (perfect) { S.streak++; S.perfects++; } else S.streak = 0;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    if (S.daily) {
      pts = 250 + (perfect ? 150 : -30 * over) + Math.max(0, Math.round((100 - S.lvlT) * 1.5)) - 60 * S.hints;
      pts = Math.max(50, pts);
    } else {
      var base = 100 + 20 * (S.n - 1);
      pts = perfect ? base + 40 * Math.min(5, S.streak) : Math.max(40, base - 20 * over);
    }
    var addT = !clockOn() ? 0 : Math.max(8, Math.round(12 + 3 * L.par + (perfect ? 5 : 0) - S.n * 0.45));
    if (clockOn()) { addT = Math.min(addT, Math.max(0, Math.ceil(CLOCK_CAP - S.clock))); S.clock = Math.min(CLOCK_CAP, S.clock + addT); }
    S.cleared++; S.totalGears += usedN; S.totalPar += L.par; S.totalTime += S.lvlT;
    g.addScore(pts);
    S.clearInfo = { pts: pts, perfect: perfect, over: over, used: usedN, par: L.par, streak: S.streak, addT: addT, secs: secs, hints: S.hints };
    S.phase = 'clear'; S.phaseT = 0;
    g.sfx(perfect ? 'win' : 'coin', 6);
    if (perfect && S.streak > 1) g.sfx('combo', S.streak);
    g.fx.burst(W / 2, 300, COL.gold, 20, 260, 3, 0.8);
    g.buzz(20);
  }

  function nextLevel(g) {
    if (S.daily && S.n >= 5) {
      S.phase = 'finished';
      g.over({
        title: 'Run complete', delay: 500,
        message: 'All five of today\'s machines built with ' + S.totalGears + ' gears (par ' + S.totalPar + ') in ' + fmtTime(S.totalTime) + '.',
        stats: [['Perfect', S.perfects + '/5'], ['Hints', S.hintsTotal], ['Jams', S.jams]]
      });
      return;
    }
    loadLevel(g, S.n + 1);
    g.sfx('select');
  }

  function timeUp(g) {
    S.phase = 'done';
    g.fx.shake(6, 0.3);
    clank(g);
    g.over({
      title: 'Out of time', delay: 800,
      message: 'The shift clock ran out on level ' + S.n + '. Fast, on-par machines add the most time.',
      stats: [['Levels', S.cleared], ['Perfect', S.perfects], ['Best streak', S.bestStreak]]
    });
  }

  /* ---------- input ---------- */
  function inRect(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
  function pegAt(x, y) {
    var best = -1, bd = 0.56 * U, i;
    for (i = 0; i < N; i++) {
      if (!S.L.has[i]) continue;
      var d = Math.hypot(x - PX[i], y - PY[i]);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) return best;
    for (i = 0; i < N; i++) if (S.sz[i] >= 0 && Math.hypot(x - PX[i], y - PY[i]) < RAD[S.sz[i]] + 2) return i;
    return -1;
  }
  function skipClear(g) { if (S.phase === 'clear' && S.phaseT > 0.5) nextLevel(g); }
  function down(g, p) { S.ptrStart = { x: p.x, y: p.y }; }
  function up(g, p, info) {
    var st = S.ptrStart; S.ptrStart = null;
    if (!st || info.travel > 28) return;
    S.kbd = false;
    if (S.phase === 'clear') { skipClear(g); return; }
    if (S.phase !== 'play') return;
    if (inRect(st, BTN.s)) { setPref(g, 0); return; }
    if (inRect(st, BTN.l)) { setPref(g, 1); return; }
    if (inRect(st, BTN.hint)) { giveHint(g); return; }
    if (inRect(st, BTN.clear)) { clearAll(g); return; }
    if (st.y > BOARD.y && st.y < BOARD.y + BOARD.h) tapPeg(g, pegAt(st.x, st.y));
  }
  var DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  function moveCursor(g, d) {
    var c = S.cur, best = -1, bs = 1e9;
    for (var i = 0; i < N; i++) {
      if (!S.L.has[i] || i === c) continue;
      var dx = PX[i] - PX[c], dy = PY[i] - PY[c], dist = Math.hypot(dx, dy), dot = (dx * d[0] + dy * d[1]) / dist;
      if (dot < 0.45) continue;
      var sc = dist * (2 - dot);
      if (sc < bs) { bs = sc; best = i; }
    }
    if (best >= 0) { S.cur = best; g.sfx('tick'); }
  }
  function key(g, code) {
    if (S.phase === 'clear') { if (code === 'Space' || code === 'Enter' || DIRS[code]) skipClear(g); return; }
    if (S.phase !== 'play') return;
    if (DIRS[code]) { if (!S.kbd) { S.kbd = true; g.sfx('tick'); } else moveCursor(g, DIRS[code]); return; }
    if (code === 'Space' || code === 'Enter') { S.kbd = true; tapPeg(g, S.cur); return; }
    if (code === 'KeyX' || code === 'Backspace' || code === 'Delete') {
      S.kbd = true;
      removeAt(g, S.cur);
      return;
    }
    if (code === 'Digit1' || code === 'KeyQ') setPref(g, 0);
    else if (code === 'Digit2' || code === 'KeyE') setPref(g, 1);
    else if (code === 'KeyH') giveHint(g);
    else if (code === 'KeyC' || code === 'KeyR') clearAll(g);
  }

  /* ---------- update ---------- */
  function spin(dt, mult) {
    S.theta += dt;
    var w = 2.1 * S.speed * (mult == null ? 1 : mult);
    for (var i = 0; i < N; i++) {
      var gv = S.gv[i];
      if (gv.pop < 1) gv.pop = Math.min(1, gv.pop + dt * 3.2);
      if (gv.off) { gv.off *= Math.exp(-dt * 18); if (Math.abs(gv.off) < 0.001) gv.off = 0; }
      if (gv.flash > 0) gv.flash -= dt;
      if (gv.wig > 0) gv.wig -= dt;
      if (gv.jam > 0) gv.jam -= dt;
      if (S.sz[i] < 0 || !S.ev) continue;
      var sg = jammedAt(S.ev, i) ? 0 : S.ev.sign[i];
      if (sg) gv.ang += sg * w * dt * RAD[0] / RAD[S.sz[i]];
    }
  }
  function update(g, dt) {
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.jamT > 0) S.jamT -= dt;
    for (var k in S.btnFlash) S.btnFlash[k] = Math.max(0, S.btnFlash[k] - dt);
    if (S.hint) { S.hint.t += dt; if (S.hint.t > 6) S.hint = null; }
    if (S.phase === 'solved') S.speed = Math.min(3, S.speed + dt * 4);
    else if (S.phase === 'play') S.speed = 1;
    spin(dt);
    if (S.phase === 'play') {
      S.lvlT += dt;
      if (clockOn()) {
        S.clock -= dt;
        if (S.clock <= 10 && S.clock > 0) {
          S.tickT -= dt;
          if (S.tickT <= 0) { S.tickT = S.clock < 5 ? 0.5 : 1; g.sfx('tick'); }
        }
        if (S.clock <= 0) { S.clock = 0; timeUp(g); return; }
      }
    } else if (S.phase === 'solved') {
      S.phaseT += dt;
      if (S.phaseT > 0.8) clearLevel(g);
    } else if (S.phase === 'clear') {
      S.phaseT += dt;
      if (S.phaseT > 2.4) nextLevel(g);
    }
  }
  function idle(g, dt) {
    if (!S || !S.L) return;
    spin(dt, g.state() === 'over' ? 0.35 : 1);
    if (S.msgT > 0) S.msgT -= dt;
  }

  /* ---------- drawing ---------- */
  function hash(i, k) { var h = Math.imul(i * 374761393 + k * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; }
  function fmtTime(t) { t = Math.max(0, Math.ceil(t)); var m = Math.floor(t / 60), s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

  /* gear sprites, drawn once per size and colour at 3x */
  var SS = 3, spriteCache = {};
  function gearPath(x, r, n, cx, cy) {
    var a = TAU / n, rt = r + TIP, rr = r - ROOT;
    x.beginPath();
    for (var k = 0; k < n; k++) {
      var c = k * a;
      var p = [[rr, c - 0.5 * a], [rr, c - 0.27 * a], [rt, c - 0.13 * a], [rt, c + 0.13 * a], [rr, c + 0.27 * a]];
      for (var j = 0; j < p.length; j++) {
        var px = cx + Math.cos(p[j][1]) * p[j][0], py = cy + Math.sin(p[j][1]) * p[j][0];
        if (k === 0 && j === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
    }
    x.closePath();
  }
  function sprite(s, color, solid) {
    var key = s + color + (solid ? 1 : 0);
    if (spriteCache[key]) return spriteCache[key];
    var r = RAD[s], half = Math.ceil(r + TIP + 3), c = document.createElement('canvas');
    c.width = c.height = half * 2 * SS;
    var x = c.getContext('2d');
    x.scale(SS, SS);
    var cx = half, cy = half;
    /* body */
    var gr = x.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r + TIP);
    gr.addColorStop(0, '#2a3160'); gr.addColorStop(0.7, '#151a33'); gr.addColorStop(1, '#0c0f1f');
    gearPath(x, r, TEETH[s], cx, cy);
    x.fillStyle = gr; x.fill();
    x.lineJoin = 'round'; x.strokeStyle = color; x.lineWidth = 2; x.stroke();
    /* inner rim */
    x.globalAlpha = 0.55; x.lineWidth = 1.3;
    x.beginPath(); x.arc(cx, cy, r - ROOT - 3, 0, TAU); x.stroke();
    x.globalAlpha = 1;
    /* lightening holes (spin with the gear, so turning is easy to see) */
    var holes = s ? 6 : 3, hr = s ? r * 0.17 : r * 0.17, hd = s ? r * 0.58 : r * 0.56;
    if (!solid || s) {
      for (var k = 0; k < holes; k++) {
        var a = k * TAU / holes + 0.3, hx = cx + Math.cos(a) * hd, hy = cy + Math.sin(a) * hd;
        x.beginPath(); x.arc(hx, hy, hr, 0, TAU);
        x.fillStyle = '#05060d'; x.fill();
        x.globalAlpha = 0.7; x.strokeStyle = color; x.lineWidth = 1.2; x.stroke(); x.globalAlpha = 1;
      }
    } else {
      /* small fixed gears: a notch mark instead of holes, leaving room for the arrow */
      x.fillStyle = color; x.globalAlpha = 0.8;
      x.beginPath(); x.arc(cx + r * 0.78, cy, 1.8, 0, TAU); x.fill(); x.globalAlpha = 1;
    }
    /* hub */
    x.beginPath(); x.arc(cx, cy, s ? 9 : 6, 0, TAU);
    x.fillStyle = '#0a0d1a'; x.fill(); x.strokeStyle = color; x.lineWidth = 1.6; x.stroke();
    spriteCache[key] = c;
    return c;
  }

  var bgCanvas = null;
  function buildBg() {
    bgCanvas = document.createElement('canvas'); bgCanvas.width = W * 2; bgCanvas.height = H * 2;
    var x = bgCanvas.getContext('2d'); x.scale(2, 2);
    var gr = x.createRadialGradient(W / 2, 300, 40, W / 2, 320, 460);
    gr.addColorStop(0, '#141a36'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    /* blueprint lattice */
    x.strokeStyle = 'rgba(77,141,255,0.07)'; x.lineWidth = 1;
    for (var i = 0; i < N; i++) for (var k = 0; k < D1[i].length; k++) {
      var j = D1[i][k]; if (j < i) continue;
      x.beginPath(); x.moveTo(PX[i], PY[i]); x.lineTo(PX[j], PY[j]); x.stroke();
    }
    x.fillStyle = 'rgba(77,141,255,0.18)';
    for (i = 0; i < N; i++) { x.beginPath(); x.arc(PX[i], PY[i], 1.6, 0, TAU); x.fill(); }
    x.strokeStyle = 'rgba(139,92,246,0.35)'; x.lineWidth = 1.5;
    TA.rrect(x, BOARD.x + 0.5, BOARD.y + 0.5, BOARD.w - 1, BOARD.h - 1, 18); x.stroke();
  }

  function drawArrow(ctx, x, y, r, dirn, color, lw) {
    /* a curved arrow on the gear's face, fixed (does not spin) */
    var a0 = -Math.PI * 0.75, span = Math.PI * 1.45;
    ctx.strokeStyle = color; ctx.lineWidth = lw || 3; ctx.lineCap = 'round';
    ctx.beginPath();
    if (dirn > 0) ctx.arc(x, y, r, a0, a0 + span); else ctx.arc(x, y, r, a0 + span, a0, true);
    ctx.stroke();
    var ae = dirn > 0 ? a0 + span : a0, ex = x + Math.cos(ae) * r, ey = y + Math.sin(ae) * r;
    var tx = -Math.sin(ae) * dirn, ty = Math.cos(ae) * dirn, nx = Math.cos(ae), ny = Math.sin(ae), hs = (lw || 3) * 1.9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(ex + tx * hs * 1.3, ey + ty * hs * 1.3);
    ctx.lineTo(ex + nx * hs - tx * hs * 0.4, ey + ny * hs - ty * hs * 0.4);
    ctx.lineTo(ex - nx * hs - tx * hs * 0.4, ey - ny * hs - ty * hs * 0.4);
    ctx.closePath(); ctx.fill();
  }

  function gearColor(i) {
    var L = S.L, ev = S.ev, jam = jammedAt(ev, i), sg = ev.sign[i];
    if (L.kind[i] === KIND_MOTOR) return jam ? COL.red : COL.gold;
    if (L.kind[i] === KIND_TARGET) return jam ? COL.red : !sg ? COL.pink : sg === L.dir[i] ? COL.green : COL.red;
    if (L.kind[i] === KIND_BOLT) return jam ? COL.red : sg ? '#b9c0e6' : COL.steel;
    return jam ? COL.red : sg ? COL.cyan : COL.blue;
  }

  function drawGear(ctx, i, t) {
    var s = S.sz[i], gv = S.gv[i], L = S.L, kind = L.kind[i], col = gearColor(i);
    var x = PX[i], y = PY[i], r = RAD[s];
    if (gv.wig > 0) x += Math.sin(gv.wig * 60) * 2.5 * gv.wig / 0.3;
    var ang = gv.ang + gv.off;
    if (gv.jam > 0) ang += Math.sin(gv.jam * 90) * 0.05 * gv.jam / 0.45;
    var sc = gv.pop < 1 ? 0.55 + 0.45 * TA.ease(gv.pop) + Math.sin(gv.pop * Math.PI) * 0.08 : 1;
    var driven = S.ev.sign[i] && !jammedAt(S.ev, i);
    if (driven || kind !== KIND_FREE) glow(ctx, x, y, (r + 14) * sc, col, driven ? 0.55 : 0.28);
    var sp = sprite(s, col, kind === KIND_MOTOR || kind === KIND_TARGET), sw = sp.width / SS;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
    ctx.drawImage(sp, -sw / 2, -sw / 2, sw, sw);
    ctx.restore();
    if (gv.flash > 0) {
      ctx.globalAlpha = C(gv.flash / 0.6, 0, 1) * (0.5 + 0.5 * Math.sin(t * 30));
      ctx.strokeStyle = COL.red; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r + TIP + 3, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* face markings that stay still */
    if (kind === KIND_TARGET || kind === KIND_MOTOR) {
      var ar = s ? r * 0.42 : r * 0.5;
      var acol = kind === KIND_MOTOR ? COL.gold : col;
      drawArrow(ctx, x, y, ar, L.dir[i], acol, s ? 4 : 2.6);
      if (kind === KIND_MOTOR) {
        ctx.fillStyle = COL.gold;
        ctx.beginPath(); ctx.moveTo(x + 1, y - 6); ctx.lineTo(x - 3.5, y + 1); ctx.lineTo(x, y + 1); ctx.lineTo(x - 1, y + 6); ctx.lineTo(x + 3.5, y - 1); ctx.lineTo(x, y - 1); ctx.closePath(); ctx.fill();
      }
    }
    if (kind === KIND_BOLT) {
      ctx.fillStyle = col;
      for (var k = 0; k < 6; k++) {
        var a = k * TAU / 6 + Math.PI / 6;
        ctx.fillRect(x + Math.cos(a) * (s ? 6 : 4) - 0.8, y + Math.sin(a) * (s ? 6 : 4) - 0.8, 1.6, 1.6);
      }
    }
  }

  function drawPeg(ctx, i, t) {
    var free = S.L.kind[i] === KIND_FREE;
    if (!free) return;
    var fits = (left(0) > 0 && legal(S.sz, i, 0)) || (left(1) > 0 && legal(S.sz, i, 1));
    ctx.fillStyle = '#0b0e1c';
    ctx.beginPath(); ctx.arc(PX[i], PY[i], 7.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = fits ? 'rgba(53,217,242,0.75)' : 'rgba(138,147,191,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(PX[i], PY[i], 7.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = fits ? 'rgba(223,230,255,0.75)' : 'rgba(138,147,191,0.35)';
    ctx.beginPath(); ctx.arc(PX[i], PY[i], 2.4, 0, TAU); ctx.fill();
  }

  function draw(g, ctx) {
    if (!bgCanvas) buildBg();
    ctx.drawImage(bgCanvas, 0, 0, W, H);
    if (!S || !S.L || !S.ev) return;
    var L = S.L, t = g.t + (performance.now() / 1000) * (g.state() === 'play' ? 0 : 1), i;
    /* pegs without gears */
    for (i = 0; i < N; i++) if (L.has[i] && S.sz[i] < 0) drawPeg(ctx, i, t);
    /* big gears below small ones */
    for (var pass = 1; pass >= 0; pass--) for (i = 0; i < N; i++) if (S.sz[i] === pass) drawGear(ctx, i, t);
    /* jam marker */
    if (S.ev.jam && S.ev.jamEdge && S.phase === 'play') {
      var e = S.ev.jamEdge, a = S.sz[e[0]], b = S.sz[e[1]];
      var jx = (PX[e[0]] * RAD[b] + PX[e[1]] * RAD[a]) / (RAD[a] + RAD[b]), jy = (PY[e[0]] * RAD[b] + PY[e[1]] * RAD[a]) / (RAD[a] + RAD[b]);
      var pulse = 0.6 + 0.4 * Math.sin(t * 9);
      glow(ctx, jx, jy, 26, COL.red, 0.7 * pulse);
      ctx.strokeStyle = COL.red; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(jx - 7, jy - 7); ctx.lineTo(jx + 7, jy + 7); ctx.moveTo(jx + 7, jy - 7); ctx.lineTo(jx - 7, jy + 7); ctx.stroke();
    }
    /* hint ghost */
    if (S.hint && S.phase === 'play') {
      var h = S.hint, hx = PX[h.i], hy = PY[h.i], al = 0.45 + 0.35 * Math.sin(h.t * 7);
      if (h.act === 'place') {
        ctx.save(); ctx.globalAlpha = al; ctx.translate(hx, hy); ctx.rotate(h.t);
        var sp = sprite(h.s, COL.gold, false), sw = sp.width / SS;
        ctx.drawImage(sp, -sw / 2, -sw / 2, sw, sw); ctx.restore();
      } else {
        ctx.globalAlpha = al; ctx.strokeStyle = COL.red; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(hx, hy, RAD[Math.max(0, S.sz[h.i])] + 8, h.t, h.t + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
    }
    /* keyboard cursor */
    if (S.kbd && S.phase === 'play' && S.cur >= 0) {
      var cr = S.sz[S.cur] >= 0 ? RAD[S.sz[S.cur]] + 7 : 15, ca = 0.65 + 0.35 * Math.sin(t * 6);
      ctx.globalAlpha = ca; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      for (var q = 0; q < 4; q++) { var qa = q * Math.PI / 2 + t; ctx.beginPath(); ctx.arc(PX[S.cur], PY[S.cur], cr, qa, qa + 0.9); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  }

  function trayIcon(ctx, s, x, y, scale, col) {
    var sp = sprite(s, col, false), sw = sp.width / SS * scale;
    ctx.save(); ctx.translate(x, y); ctx.rotate(S ? S.theta * (s ? 0.4 : 1) * 0.6 : 0);
    ctx.drawImage(sp, -sw / 2, -sw / 2, sw, sw); ctx.restore();
  }
  function panel(ctx, b, col, on, flash) {
    ctx.fillStyle = 'rgba(17,21,34,0.95)'; TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    if (flash > 0) { ctx.globalAlpha = C(flash / 0.3, 0, 1) * 0.45; ctx.fillStyle = col; TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = col; ctx.globalAlpha = on ? 1 : 0.35; ctx.lineWidth = on ? 2.2 : 1.5;
    TA.rrect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 13); ctx.stroke(); ctx.globalAlpha = 1;
  }

  function drawTop(g, ctx) {
    if (!S || !S.L || !S.ev) return;
    var L = S.L, t = g.t;
    /* top HUD */
    ctx.fillStyle = 'rgba(17,21,34,0.9)'; TA.rrect(ctx, 10, 10, W - 20, 66, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 10.5, 10.5, W - 21, 65, 16); ctx.stroke();
    TA.text(ctx, S.daily ? 'TODAY' : 'LEVEL', 26, 30, 12, COL.dim, 'left', '700');
    TA.text(ctx, S.daily ? S.n + ' / 5' : String(S.n), 26, 54, 26, '#ffffff', 'left', '900');
    var usedN = placedCount(), uc = usedN <= L.par ? COL.green : usedN - L.par <= 1 ? COL.gold : COL.pink;
    TA.text(ctx, 'GEARS', 132, 30, 12, COL.dim, 'center', '700');
    TA.text(ctx, String(usedN), 132, 54, 26, usedN ? uc : '#ffffff', 'center', '900');
    TA.text(ctx, 'PAR', 186, 30, 12, COL.dim, 'center', '700');
    TA.text(ctx, String(L.par), 186, 54, 26, '#ffffff', 'center', '900');
    /* targets */
    for (var i = 0; i < L.targets.length; i++) {
      var tg = L.targets[i], ok = !jammedAt(S.ev, tg) && S.ev.sign[tg] === L.dir[tg];
      var tx = 236 + i * 20;
      ctx.fillStyle = ok ? COL.green : 'rgba(244,114,182,0.25)';
      ctx.beginPath(); ctx.arc(tx, 43, 7, 0, TAU); ctx.fill();
      ctx.strokeStyle = ok ? COL.green : COL.pink; ctx.lineWidth = 1.6; ctx.stroke();
    }
    if (!S.daily) {
      var low = S.clock <= 10 && clockOn(), cc = low ? COL.red : clockOn() ? COL.cyan : COL.green;
      TA.text(ctx, clockOn() ? 'CLOCK' : 'CLOCK FROM L' + (FREE_LEVELS + 1), 374, 30, 12, COL.dim, 'right', '700');
      var pulse = low ? 1 + Math.sin(t * 10) * 0.08 : 1;
      ctx.save(); ctx.translate(374, 54); ctx.scale(pulse, pulse);
      TA.text(ctx, fmtTime(S.clock), 0, 0, 26, cc, 'right', '900'); ctx.restore();
    } else {
      TA.text(ctx, 'TIME', 374, 30, 12, COL.dim, 'right', '700');
      TA.text(ctx, fmtTime(S.lvlT), 374, 54, 22, COL.cyan, 'right', '900');
      for (var k = 0; k < 5; k++) {
        var dx = 232 + k * 12, done = k < S.n - 1 || (k === S.n - 1 && (S.phase === 'clear' || S.phase === 'finished'));
        ctx.fillStyle = done ? COL.green : k === S.n - 1 ? COL.cyan : 'rgba(255,255,255,0.15)';
        ctx.beginPath(); ctx.arc(dx, 64, 3.5, 0, TAU); ctx.fill();
      }
    }
    /* tray */
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, TRAY.x, TRAY.y, TRAY.w, TRAY.h, 18); ctx.fill();
    var ls = left(0), ll = left(1), playing = S.phase === 'play';
    panel(ctx, BTN.s, COL.cyan, S.pref === 0, S.btnFlash.s);
    trayIcon(ctx, 0, BTN.s.x + 30, BTN.s.y + 38, 0.95, ls > 0 ? COL.cyan : COL.dim);
    TA.text(ctx, '×' + ls, BTN.s.x + 72, BTN.s.y + 38, 22, ls > 0 ? '#ffffff' : COL.dim, 'center', '900');
    TA.text(ctx, S.pref === 0 ? 'SMALL ✓' : 'SMALL', BTN.s.x + BTN.s.w / 2, BTN.s.y + 68, 10, S.pref === 0 ? COL.cyan : COL.dim, 'center', '800');
    panel(ctx, BTN.l, COL.violet, S.pref === 1, S.btnFlash.l);
    if (L.tray[1] > 0) {
      ctx.save(); ctx.beginPath(); TA.rrect(ctx, BTN.l.x + 2, BTN.l.y + 2, BTN.l.w - 4, BTN.l.h - 4, 12); ctx.clip();
      trayIcon(ctx, 1, BTN.l.x + 32, BTN.l.y + 36, 0.48, ll > 0 ? COL.violet : COL.dim);
      ctx.restore();
      TA.text(ctx, '×' + ll, BTN.l.x + 78, BTN.l.y + 38, 22, ll > 0 ? '#ffffff' : COL.dim, 'center', '900');
    } else TA.text(ctx, 'none', BTN.l.x + BTN.l.w / 2, BTN.l.y + 36, 15, COL.dim, 'center', '800');
    TA.text(ctx, S.pref === 1 ? 'BIG ✓' : 'BIG', BTN.l.x + BTN.l.w / 2, BTN.l.y + 68, 10, S.pref === 1 ? COL.violet : COL.dim, 'center', '800');
    panel(ctx, BTN.hint, COL.gold, playing, S.btnFlash.hint);
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    var hx = BTN.hint.x + BTN.hint.w / 2, hy = BTN.hint.y + 30;
    ctx.beginPath(); ctx.arc(hx, hy - 3, 9, Math.PI * 0.8, Math.PI * 2.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 4, hy + 9); ctx.lineTo(hx + 4, hy + 9); ctx.moveTo(hx - 3, hy + 13); ctx.lineTo(hx + 3, hy + 13); ctx.stroke();
    TA.text(ctx, S.daily ? 'HINT -60' : 'HINT ' + (clockOn() ? '-10s' : 'FREE'), hx, BTN.hint.y + 64, 10, COL.gold, 'center', '800');
    panel(ctx, BTN.clear, COL.pink, playing && usedN > 0, S.btnFlash.clear);
    var cx2 = BTN.clear.x + BTN.clear.w / 2, cy2 = BTN.clear.y + 30;
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx2, cy2, 10, -Math.PI * 0.35, Math.PI * 1.45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx2 + 2, cy2 - 15); ctx.lineTo(cx2 + 8, cy2 - 9); ctx.lineTo(cx2 + 1, cy2 - 5); ctx.stroke();
    TA.text(ctx, 'CLEAR', cx2, BTN.clear.y + 64, 10, COL.pink, 'center', '800');
    /* message pill */
    if (S.msgT > 0 && (S.phase === 'play' || g.state() !== 'play')) {
      var ma = C(S.msgT / 0.4, 0, 1);
      ctx.globalAlpha = ma;
      ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      var mw = Math.min(W - 40, ctx.measureText(S.msg).width + 30);
      ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, W / 2 - mw / 2, 488, mw, 26, 13); ctx.fill();
      ctx.strokeStyle = S.msgCol; ctx.lineWidth = 1.5; TA.rrect(ctx, W / 2 - mw / 2, 488, mw, 26, 13); ctx.stroke();
      TA.text(ctx, S.msg, W / 2, 501.5, 13, S.msgCol === COL.dim ? COL.ink : S.msgCol, 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* level banner */
    if (S.bannerT > 0 && S.phase === 'play') {
      var ba = C(S.bannerT / 0.4, 0, 1), by = 96;
      ctx.globalAlpha = ba;
      ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, 30, by, W - 60, 58, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 30, by, W - 60, 58, 16); ctx.stroke();
      TA.text(ctx, S.banner, W / 2, by + 20, 20, '#ffffff', 'center', '900');
      TA.text(ctx, S.bannerSub, W / 2, by + 42, 13, COL.cyan, 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* first level hint */
    if (S.n === 1 && usedN === 0 && S.phase === 'play' && S.bannerT <= 0 && S.msgT <= 0) {
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 4);
      TA.text(ctx, 'Tap pegs to add gears from the gold motor', W / 2, 492, 13, COL.ink, 'center', '700');
      TA.text(ctx, 'to the pink gear. Match its arrow.', W / 2, 509, 13, COL.ink, 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* clear card */
    if (S.phase === 'clear' && S.clearInfo) {
      var ci = S.clearInfo, e = TA.ease(S.phaseT / 0.35), cy = 250 + (1 - e) * 30;
      ctx.globalAlpha = C(S.phaseT / 0.25, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.93)'; TA.rrect(ctx, 46, cy, W - 92, 150, 20); ctx.fill();
      ctx.strokeStyle = ci.perfect ? COL.green : COL.cyan; ctx.lineWidth = 2; TA.rrect(ctx, 46, cy, W - 92, 150, 20); ctx.stroke();
      TA.text(ctx, ci.perfect ? (ci.streak > 1 ? 'PERFECT x' + ci.streak : 'PERFECT') : 'IT TURNS!', W / 2, cy + 32, 28, ci.perfect ? COL.green : '#ffffff', 'center', '900');
      TA.text(ctx, ci.used + ' gear' + (ci.used === 1 ? '' : 's') + ' · par ' + ci.par + (S.daily ? ' · ' + fmtTime(ci.secs) : ''), W / 2, cy + 64, 15, COL.ink, 'center', '700');
      TA.text(ctx, '+' + ci.pts, W / 2, cy + 94, 22, COL.gold, 'center', '900');
      var sub = S.daily ? (ci.hints ? ci.hints + ' hint' + (ci.hints > 1 ? 's' : '') + ' used' : 'No hints') : S.n < FREE_LEVELS ? 'Practice level: no clock yet' : S.n === FREE_LEVELS ? 'The shift clock starts next level' : ci.addT > 0 ? '+' + ci.addT + 's on the clock' : 'Clock is full';
      TA.text(ctx, sub, W / 2, cy + 124, 13, COL.cyan, 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- go ---------- */
  TA.run({
    slug: 'gear-link', width: W, height: H, maxScale: 1.25, seedSalt: 31,
    coach: 'Tap a peg to add a gear, tap again to change or remove it. Keys: arrows pick a peg, Space places, X removes.',
    coachAt: 0.3,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Machines keep coming against a shift clock. Every finished machine adds time, more for building it in par.' },
      { id: 'daily', label: "Today's run", hint: 'The same five machines for everyone today. Fewer gears and faster builds score more.' }
    ],
    setup: function (g) { newRun(g); },
    update: update, draw: draw, drawTop: drawTop, idle: idle,
    down: down, up: up, key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__gear = function () { return S; };
    window.__gearApi = { loadLevel: function (k) { loadLevel(TA.current, k); }, generate: generate, params: params, solve: solve, evaluate: evaluate, legal: legal, PX: PX, PY: PY, N: N, RAD: RAD, BTN: BTN, DAILY_SET: DAILY_SET, tapPeg: tapPeg, U: U };
  }
})();
