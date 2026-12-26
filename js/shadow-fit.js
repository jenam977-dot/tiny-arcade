/* Lamp Cast — a shadow puzzle. A little sculpture of glowing cubes floats in
   front of a lamp, and the wall behind it shows a target outline. Turn the
   sculpture a quarter turn at a time (swipe, arrow buttons or arrow keys)
   until its shadow would fill the outline exactly, then CAST: the lamp blazes
   and the shadow lands on the wall.
   Stage 1 keeps the lamp on, so you learn how a shadow follows the shape.
   From stage 2 the lamp is out while you turn: picture the shadow, or spend a
   spark to peek. Casting blind builds a score multiplier; a wrong cast costs
   a heart. Real 3D shapes, a second lamp over the floor (two shadows at once)
   and a move limit for stars arrive one at a time. Five stages of five
   puzzles end with the Eclipse set, then Afterglow puzzles go on. Time rush is
   the same puzzles against the clock.
   Every puzzle is built from a real turn of its own shape, and a search over
   all 24 ways the shape can face finds the fewest turns that fit, so every
   puzzle can be solved and the move limit is exact. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, PI = Math.PI;
  var GOLD = '#FFD166', CYAN = '#35D9F2', PINK = '#F472B6', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', GREEN = '#A3E635';
  var HEARTS = 3, SPARKS0 = 3, SPARK_MAX = 5, PER_STAGE = 5, FINAL = 5;
  var RUSH_T = 60, RUSH_PEEK = 3, RUSH_MISS = 6;
  var TURN_T = 0.17, CAST_T = 0.5, SOLVED_T = 1.15, MISS_T = 0.7, ENTER_T = 0.45;

  /* ---------- the 24 ways a shape can face ---------- */
  function mm(A, B) {
    var r = new Array(9);
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
      var s = 0;
      for (var k = 0; k < 3; k++) s += A[i * 3 + k] * B[k * 3 + j];
      r[i * 3 + j] = s;
    }
    return r;
  }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function ap(M, v) { return [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]]; }
  /* moves: 0 right (front face swings right), 1 left, 2 up (front face tips up), 3 down */
  var MOVE_ROT = [[rotY, PI / 2], [rotY, -PI / 2], [rotX, -PI / 2], [rotX, PI / 2]];
  var MOVE_NAME = ['right', 'left', 'up', 'down'];
  var GEN = [0, 1, 2, 3].map(function (m) { return MOVE_ROT[m][0](MOVE_ROT[m][1]).map(function (v) { return Math.round(v) || 0; }); });
  var ORI = [[1, 0, 0, 0, 1, 0, 0, 0, 1]], OKEY = { '1,0,0,0,1,0,0,0,1': 0 };
  for (var qi = 0; qi < ORI.length; qi++) for (var gm = 0; gm < 4; gm++) {
    var nm = mm(GEN[gm], ORI[qi]), nk = nm.join(',');
    if (OKEY[nk] == null) { OKEY[nk] = ORI.length; ORI.push(nm); }
  }
  var NEXT = ORI.map(function (o) { return GEN.map(function (gg) { return OKEY[mm(gg, o).join(',')]; }); });

  /* shadow of a shape: wall (front lamp, looking along z) or floor (top lamp, looking down y) */
  function proj(cubes, o, floor) {
    var M = ORI[o], seen = {}, pts = [], minx = 1e9, maxx = -1e9, mina = 1e9, maxa = -1e9, i;
    for (i = 0; i < cubes.length; i++) {
      var w = ap(M, cubes[i]), a = floor ? w[2] : w[1], k = w[0] + ',' + a;
      if (seen[k]) continue;
      seen[k] = 1; pts.push([w[0], a]);
      if (w[0] < minx) minx = w[0]; if (w[0] > maxx) maxx = w[0];
      if (a < mina) mina = a; if (a > maxa) maxa = a;
    }
    var cells = pts.map(function (p) { return [p[0] - minx, floor ? p[1] - mina : maxa - p[1]]; });
    cells.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
    var cols = maxx - minx + 1, rows = maxa - mina + 1, set = {};
    cells.forEach(function (c) { set[c[0] + ',' + c[1]] = 1; });
    return { cells: cells, cols: cols, rows: rows, set: set, key: cols + 'x' + rows + ':' + cells.map(function (c) { return c[0] + '.' + c[1]; }).join(' ') };
  }
  /* fewest turns from every facing to one that fits (the move graph is undirected) */
  function bfs(match) {
    var dist = [], fr = [], o, m;
    for (o = 0; o < 24; o++) { dist[o] = match[o] ? 0 : -1; if (match[o]) fr.push(o); }
    while (fr.length) {
      var nx = [];
      for (var i = 0; i < fr.length; i++) for (m = 0; m < 4; m++) {
        var t = NEXT[fr[i]][m];
        if (dist[t] < 0) { dist[t] = dist[fr[i]] + 1; nx.push(t); }
      }
      fr = nx;
    }
    return dist;
  }

  /* ---------- puzzles ---------- */
  var DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function grow(r, n, flat, ext) {
    var cubes = [[0, 0, 0]], has = { '0,0,0': 1 };
    for (var t = 0; t < 400 && cubes.length < n; t++) {
      var b = cubes[r.int(0, cubes.length - 1)], d = DIRS[r.int(0, flat ? 3 : 5)];
      var c = [b[0] + d[0], b[1] + d[1], b[2] + d[2]], k = c.join(',');
      if (has[k]) continue;
      var ok = true;
      for (var a = 0; a < 3 && ok; a++) {
        var lo = c[a], hi = c[a];
        for (var q = 0; q < cubes.length; q++) { lo = Math.min(lo, cubes[q][a]); hi = Math.max(hi, cubes[q][a]); }
        if (hi - lo + 1 > ext) ok = false;
      }
      if (!ok) continue;
      cubes.push(c); has[k] = 1;
    }
    var mn = [0, 1, 2].map(function (a) { return Math.min.apply(null, cubes.map(function (c) { return c[a]; })); });
    return cubes.map(function (c) { return [c[0] - mn[0], c[1] - mn[1], c[2] - mn[2]]; });
  }
  function planar(cubes) {
    for (var a = 0; a < 3; a++) { var v = cubes[0][a], same = true; for (var i = 1; i < cubes.length; i++) if (cubes[i][a] !== v) { same = false; break; } if (same) return true; }
    return false;
  }
  //   n range, flat, two lamps, par range, most facings that may fit, max size
  var SPECS = [null,
    { n: [3, 4], flat: 1, two: 0, par: [1, 1], maxM: 4, ext: 3 },   // 1 First Light (lamp on)
    { n: [4, 5], flat: 1, two: 0, par: [1, 2], maxM: 4, ext: 3 },   // 2 Lamp Out
    { n: [4, 5], flat: 0, two: 0, par: [2, 3], maxM: 3, ext: 3 },   // 3 Depth
    { n: [4, 5], flat: 0, two: 1, par: [2, 3], maxM: 2, ext: 3 },   // 4 Twin Lamps
    { n: [5, 6], flat: 0, two: 1, par: [3, 4], maxM: 2, ext: 3 }    // 5 Eclipse (final set)
  ];
  var STAGES = [null,
    { name: 'First Light', col: CYAN, rgb: [53, 217, 242] },
    { name: 'Lamp Out', col: BLUE, rgb: [77, 141, 255] },
    { name: 'Depth', col: VIOLET, rgb: [150, 110, 255] },
    { name: 'Twin Lamps', col: PINK, rgb: [244, 114, 182] },
    { name: 'Eclipse', col: GOLD, rgb: [255, 209, 102] }
  ];
  var AFTER_RGB = [[163, 230, 53], [53, 217, 242], [244, 114, 182], [255, 209, 102]];
  function specFor(stage, idx) {
    if (stage <= FINAL) return SPECS[stage];
    var k = stage - FINAL;
    return { n: [5, Math.min(7, 5 + (k >> 1))], flat: 0, two: (idx % 2 === 0 || k > 2) ? 1 : 0, par: [2 + (k > 1 ? 1 : 0), 4], maxM: 2, ext: 3 };
  }
  function rushSpec(k) {
    if (k < 2) return SPECS[2];
    if (k < 5) return SPECS[3];
    if (k < 9) return SPECS[4];
    if (k < 14) return SPECS[5];
    return specFor(FINAL + 1 + ((k - 14) >> 2), k);
  }
  function makePuzzle(r, sp, idx) {
    for (var tries = 0; tries < 800; tries++) {
      var n = r.int(sp.n[0], sp.n[1]);
      var cubes = grow(r, n, sp.flat, sp.ext);
      if (cubes.length < n || (!sp.flat && planar(cubes))) continue;
      var pa = [], pb = [], o;
      for (o = 0; o < 24; o++) { pa[o] = proj(cubes, o, false); if (sp.two) pb[o] = proj(cubes, o, true); }
      var sol = r.int(0, 23), tA = pa[sol], tB = sp.two ? pb[sol] : null;
      if (sp.flat && tA.cells.length !== n) continue;
      if (tA.cells.length < 3 || (sp.two && tB.cells.length < 2)) continue;
      var match = [], mc = 0;
      for (o = 0; o < 24; o++) { match[o] = pa[o].key === tA.key && (!sp.two || pb[o].key === tB.key); if (match[o]) mc++; }
      if (mc > sp.maxM) continue;
      var dist = bfs(match);
      var want = idx < 2 ? sp.par[0] : idx >= 4 ? sp.par[1] : r.int(sp.par[0], sp.par[1]), pick = [];
      for (var d = want; d >= sp.par[0] && !pick.length; d--) for (o = 0; o < 24; o++) if (dist[o] === d) pick.push(o);
      if (!pick.length) continue;
      var start = pick[r.int(0, pick.length - 1)];
      var ext = 1;
      for (o = 0; o < 24; o++) ext = Math.max(ext, pa[o].cols, pa[o].rows);
      return { cubes: cubes, two: !!sp.two, flat: !!sp.flat, tA: tA, tB: tB, pa: pa, pb: pb, match: match, dist: dist, start: start, par: dist[start], ext: ext, n: n, fits: mc };
    }
    return null;
  }
  function puzzleFor(r, sp, idx) {
    var p = makePuzzle(r, sp, idx);
    /* the builder has never failed in testing; this keeps a run going if it ever does */
    return p || makePuzzle(r, SPECS[1], 0) || makePuzzle(TA.rng(5), SPECS[1], 0);
  }

  /* ---------- run state ---------- */
  var S = null, clock = 0, motes = [];
  var TIPS = {
    how: { t: 'TURN, THEN CAST', s: 'Swipe or use the arrows to turn the shape. When its shadow fills the gold outline on the wall, tap CAST.' },
    lampout: { t: 'NEW: THE LAMP IS OUT', s: 'Now the shadow hides while you turn. Picture it, then cast. A wrong cast costs a heart. PEEK spends a spark to light the lamp.' },
    blind: { t: 'NEW: BLIND STREAK', s: 'You fitted it without peeking: points x1.5. Keep casting blind for up to x3. A peek or a miss resets it.' },
    depth: { t: 'NEW: REAL 3D SHAPES', s: 'Cubes can now hide behind each other, so the shadow can be smaller than the shape.' },
    stars: { t: 'NEW: MOVE LIMIT', s: 'Fit it in the fewest turns for 3 stars and bonus points. The limit is shown at the top.' },
    two: { t: 'NEW: SECOND LAMP', s: 'A lamp above throws a second shadow on the floor. Both shadows must fit at once.' },
    final: { t: 'FINAL SET: ECLIPSE', s: 'Bigger shapes, two lamps, and the move limit is 3 or 4 turns. Fit all five to beat the game.' },
    rush: { t: 'TIME RUSH', s: 'Fit as many shadows as you can. Each fit adds time. A peek costs 3 seconds, a wrong cast 6.' }
  };
  var TIP_SEEN_KEY = 'tinyarcade_shadow-fit_tips';

  function newRun(g) {
    var rush = g.mode === 'rush';
    S = {
      rush: rush, stage: 1, idx: 0, rk: 0, hearts: HEARTS, sparks: SPARKS0, streak: 0, best: 0,
      solvedN: 0, starsN: 0, blindN: 0, perfectN: 0, time: RUSH_T, won: false,
      phase: 'play', phaseT: 0, pz: null, o: 0, moves: 0, peeked: false, missed: false, lit: false,
      anim: null, queue: [], tip: null, tipQ: [], card: null, seen: {}, starsOn: rush, enterT: 0,
      castT: 0, missCells: null, fitFlash: 0, press: null, lastTick: 0, flare: 0, dead: false, hint: 0
    };
    if (rush) queueTip('rush');
    S.card = rush ? null : { t: 'STAGE 1', s: STAGES[1].name, s2: 'Fit 5 shadows', T: 1.5 };
    loadPuzzle(g);
  }
  function lampAlways() { return !S.rush && S.stage === 1; }
  function curSpec() { return S.rush ? rushSpec(S.rk) : specFor(S.stage, S.idx); }
  function stageRGB() {
    if (S.rush) return STAGES[Math.min(FINAL, 2 + Math.floor(S.rk / 4))].rgb;
    return S.stage <= FINAL ? STAGES[S.stage].rgb : AFTER_RGB[(S.stage - FINAL - 1) % AFTER_RGB.length];
  }
  function stageName() {
    if (S.rush) return 'Time rush';
    return S.stage <= FINAL ? STAGES[S.stage].name : 'Afterglow ' + (S.stage - FINAL);
  }
  function loadPuzzle(g) {
    S.pz = puzzleFor(g.rng, curSpec(), S.idx);
    S.o = S.pz.start; S.moves = 0; S.peeked = false; S.missed = false; S.lit = lampAlways();
    S.anim = null; S.queue = []; S.enterT = 0; S.missCells = null; S.phase = 'play'; S.phaseT = 0; S.hint = 0;
    buildFaces();
    /* each new thing gets a callout the first time it shows up in a run */
    if (!S.seen.how && !S.rush) queueTip('how');
    if (!lampAlways()) queueTip('lampout');
    if (!S.pz.flat) queueTip('depth');
    if (S.pz.two) queueTip('two');
    if (!S.rush && S.stage === FINAL && S.idx === 0) queueTip('final');
    if (!S.rush && S.stage === 3 && S.idx === 2 && !S.starsOn) { S.starsOn = true; queueTip('stars'); }
    if (S.stage > 3) S.starsOn = true;
    g.stat('lvl', S.rush ? String(S.rk + 1) : S.stage > FINAL ? 'A' + (S.stage - FINAL) : S.stage + '-' + (S.idx + 1));
    TA.tone({ f: 330, f2: 660, d: 0.16, type: 'triangle', v: 0.1 });
  }
  function queueTip(id) {
    if (S.seen[id]) return;
    S.seen[id] = 1;
    S.tipQ.push({ id: id, t: TIPS[id].t, s: TIPS[id].s, T: 0, soft: false });
  }

  /* ---------- the shape in 3D ---------- */
  var faces = [], centroid = [0, 0, 0], shapeRad = 1;
  function buildFaces() {
    var cubes = S.pz.cubes, has = {}, i, a;
    centroid = [0, 0, 0];
    cubes.forEach(function (c) { has[c.join(',')] = 1; for (a = 0; a < 3; a++) centroid[a] += c[a] / cubes.length; });
    faces = [];
    shapeRad = 0.5;
    for (i = 0; i < cubes.length; i++) {
      var c = cubes[i], cc = [c[0] - centroid[0], c[1] - centroid[1], c[2] - centroid[2]], fl = [];
      shapeRad = Math.max(shapeRad, Math.hypot(cc[0], cc[1], cc[2]) + 0.87);
      for (var d = 0; d < 6; d++) {
        var n = DIRS[d];
        if (has[(c[0] + n[0]) + ',' + (c[1] + n[1]) + ',' + (c[2] + n[2])]) continue;
        var ax = d >> 1, u = (ax + 1) % 3, v = (ax + 2) % 3, pts = [];
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) {
          var p = cc.slice(); p[ax] += n[ax] * 0.5; p[u] += s[0] * 0.5; p[v] += s[1] * 0.5; pts.push(p);
        });
        fl.push({ n: n, pts: pts });
      }
      faces.push({ c: cc, f: fl });
    }
  }
  var CA = Math.cos(-0.6), SA = Math.sin(-0.6), CB = Math.cos(0.5), SB = Math.sin(0.5);
  function view(p) {
    var x1 = p[0] * CA + p[2] * SA, z1 = -p[0] * SA + p[2] * CA;
    return [x1, p[1] * CB - z1 * SB, p[1] * SB + z1 * CB];
  }
  var LIGHT = (function () { var l = [0.25, 0.55, 1], m = Math.hypot(l[0], l[1], l[2]); return [l[0] / m, l[1] / m, l[2] / m]; })();
  function curMatrix() {
    var base = ORI[S.o];
    if (!S.anim) return base;
    var k = TA.ease(S.anim.t / TURN_T), mr = MOVE_ROT[S.anim.m];
    return mm(mr[0](mr[1] * k), base);
  }

  /* ---------- layout ---------- */
  function layout() {
    return S && S.pz && S.pz.two
      ? { wall: { x: 84, y: 62, w: 232, h: 140 }, floor: { cx: 200, y0: 452, y1: 540, top: 92, bot: 140 }, cx: 196, cy: 330, rad: 84, lampF: { x: 40, y: 414 }, lampT: { x: 336, y: 238 } }
      : { wall: { x: 56, y: 62, w: 288, h: 180 }, floor: null, cx: 196, cy: 392, rad: 100, lampF: { x: 200, y: 532 } };
  }
  var BTN = {
    left: { x: 6, y: 562, w: 72, h: 68 }, up: { x: 83, y: 562, w: 72, h: 68 }, cast: { x: 160, y: 562, w: 80, h: 68 },
    down: { x: 245, y: 562, w: 72, h: 68 }, right: { x: 322, y: 562, w: 72, h: 68 }
  };
  var PEEK = { x: 358, y: 312, r: 32 };
  function hitBtn(x, y) {
    for (var k in BTN) { var b = BTN[k]; if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 8 && y <= b.y + b.h + 8) return k; }
    if (!lampAlways() && Math.hypot(x - PEEK.x, y - PEEK.y) < PEEK.r + 12) return 'peek';
    return null;
  }

  /* ---------- actions ---------- */
  function blocking() { return !!(S.card || (S.tip && !S.tip.soft)); }
  function busy() { return S.phase !== 'play' || blocking() || S.dead; }
  function turn(g, m) {
    if (S.dead || S.phase === 'solved' || S.phase === 'cast') return;
    if (blocking()) return;
    if (S.anim) { if (S.queue.length < 2) S.queue.push(m); return; }
    S.anim = { m: m, t: 0 };
    S.moves++;
    if (S.lit && !lampAlways()) S.lit = false;
    S.missCells = null;
    TA.tone({ noise: true, f: 500, f2: 1800, d: 0.12, v: 0.08 });
    TA.tone({ f: 220 + m * 30, f2: 340 + m * 30, d: 0.1, type: 'triangle', v: 0.08 });
    var L = layout();
    g.fx.spray(L.cx, L.cy, 'rgba(' + stageRGB().join(',') + ',0.9)', 5, [0, PI, -PI / 2, PI / 2][m], 1.2, 140, 0);
  }
  function fitsNow() { return S.pz.match[S.o]; }
  function peek(g) {
    if (busy() || S.anim || lampAlways() || S.lit) return;
    if (S.rush) {
      S.time = Math.max(0.5, S.time - RUSH_PEEK);
      g.fx.text(PEEK.x, PEEK.y - 44, '-' + RUSH_PEEK + 's', PINK, 16);
    } else {
      if (S.sparks <= 0) { g.sfx('miss'); g.fx.text(PEEK.x - 20, PEEK.y - 44, 'No sparks', PINK, 15); g.fx.shake(3, 0.15); return; }
      S.sparks--;
    }
    S.lit = true; S.peeked = true;
    if (S.streak > 0) g.fx.text(200, 268, 'Streak reset', PINK, 15);
    S.streak = 0;
    TA.tone({ f: 880, f2: 1320, d: 0.16, type: 'sine', v: 0.14 });
    TA.tone({ noise: true, f: 3000, f2: 6000, d: 0.12, v: 0.05, hp: true });
    g.fx.burst(PEEK.x, PEEK.y, GOLD, 10, 140, 2.5, 0.4);
    S.flare = 0.4;
  }
  function cast(g) {
    if (busy()) return;
    if (S.anim) { S.queue.push('cast'); return; }
    S.phase = 'cast'; S.phaseT = 0; S.flare = 1;
    TA.tone({ f: 180, f2: 900, d: 0.32, type: 'sawtooth', v: 0.08 });
    TA.tone({ noise: true, f: 800, f2: 5000, d: 0.3, v: 0.08 });
    g.buzz(15);
  }
  function resolveCast(g) {
    var L = layout();
    if (fitsNow()) return solved(g, L);
    /* a wrong cast: the lamp shows where the shadow really fell */
    S.lit = true;
    S.missCells = true;
    S.phase = 'miss'; S.phaseT = 0;
    g.fx.shake(7, 0.3); g.fx.flash(PINK, 0.18); g.sfx('hurt'); g.buzz(60);
    g.fx.burst(L.wall.x + L.wall.w / 2, L.wall.y + L.wall.h / 2, PINK, 18, 200, 3, 0.5);
    if (S.streak > 0) g.fx.text(200, 268, 'Streak lost', PINK, 16);
    S.streak = 0; S.missed = true;
    if (S.rush) {
      S.time -= RUSH_MISS;
      g.fx.text(200, L.wall.y + L.wall.h + 18, '-' + RUSH_MISS + 's', PINK, 22);
      if (S.time <= 0) { S.time = 0; endRun(g); }
    } else if (lampAlways()) {
      g.fx.text(200, L.wall.y + L.wall.h + 18, 'Not yet: fill the outline', PINK, 17);
    } else {
      S.hearts--;
      g.fx.text(200, L.wall.y + L.wall.h + 18, '-1 heart', PINK, 22);
      if (S.hearts <= 0) endRun(g);
    }
  }
  function solved(g, L) {
    var P = S.pz, stars = S.moves <= P.par ? 3 : S.moves <= P.par + 2 ? 2 : 1;
    var blind = !lampAlways() && !S.peeked && !S.missed;
    var firstBlind = false;
    if (blind) { S.streak++; S.blindN++; if (!S.seen.blind) firstBlind = true; } else S.streak = 0;
    var mult = blind ? Math.min(3, 1 + 0.5 * S.streak) : 1;
    var lvl = S.rush ? 2 + Math.min(6, Math.floor(S.rk / 3)) : S.stage;
    var base = S.rush ? 40 + 15 * lvl : 50 + 25 * lvl, starBonus = S.starsOn ? (stars === 3 ? 60 : stars === 2 ? 30 : 0) : 0;
    var pts = Math.round((base + starBonus) * mult);
    g.addScore(pts);
    S.solvedN++; if (S.starsOn) S.starsN += stars; if (stars === 3 && !S.missed) S.perfectN++;
    S.best = Math.max(S.best, S.streak);
    S.lastStars = S.starsOn ? stars : 0; S.lastMult = mult; S.lastPts = pts;
    S.phase = 'solved'; S.phaseT = 0; S.lit = true; S.fitFlash = 1;
    var wx = L.wall.x + L.wall.w / 2, wy = L.wall.y + L.wall.h / 2;
    g.fx.burst(wx, wy, GOLD, 30, 260, 3.4, 0.7);
    g.fx.ring(wx, wy, GOLD, 120, 0.5);
    if (L.floor) { g.fx.burst(L.floor.cx, (L.floor.y0 + L.floor.y1) / 2, GOLD, 18, 200, 3, 0.6); }
    g.fx.text(wx, wy - 6, '+' + pts, '#fff', 28);
    if (mult > 1) g.fx.text(wx, wy + 26, 'Blind x' + mult.toFixed(1), CYAN, 17);
    g.fx.flash(GOLD, 0.16); g.fx.shake(3, 0.15);
    g.sfx('coin', Math.min(8, S.streak + 2));
    [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s + (stars === 3 ? 2 : 0), 392), d: 0.16, type: 'triangle', v: 0.12, at: 0.05 + i * 0.07 }); });
    if (S.rush) {
      /* fits buy back less time as the rush goes on, so even a quick eye runs out in the end */
      var add = Math.max(0, 5 - Math.floor(S.rk / 4)) + P.par + (stars === 3 && S.rk < 16 ? 1 : 0);
      S.time += add;
      g.fx.text(200, L.wall.y + L.wall.h + 20, '+' + add + 's', GREEN, 20);
    }
    if (firstBlind) queueTip('blind');
  }
  function nextPuzzle(g) {
    if (S.rush) { S.rk++; loadPuzzle(g); return; }
    S.idx++;
    if (S.idx >= PER_STAGE) {
      var cleared = S.stage;
      var bonus = 100 * cleared;
      S.stage++; S.idx = 0;
      if (cleared === FINAL) {
        S.won = true; bonus = 1000;
        S.card = { t: 'YOU BEAT IT!', s: 'All five stages lit', s2: 'Afterglow: puzzles go on', T: 3.2, big: true };
        g.sfx('win'); g.fx.flash(GOLD, 0.35); g.fx.shake(6, 0.4);
        for (var i = 0; i < 4; i++) g.fx.burst(60 + i * 93, 200 + (i % 2) * 120, [GOLD, CYAN, PINK, GREEN][i], 30, 300, 3.5, 1);
      } else {
        S.card = { t: S.stage <= FINAL ? 'STAGE ' + S.stage : 'AFTERGLOW ' + (S.stage - FINAL), s: stageName(), s2: S.stage === FINAL ? 'The final set: fit all 5' : 'Fit 5 shadows', T: 1.9, clear: cleared };
        g.sfx('power');
      }
      g.addScore(bonus);
      g.fx.text(200, 470, 'Stage bonus +' + bonus, GOLD, 20);
      /* stages 1-5 give a heart back; in the Afterglow only sparks come back */
      if (cleared <= FINAL && S.hearts < HEARTS) { S.hearts++; g.fx.text(200, 498, '+1 heart', PINK, 17); }
      if (S.sparks < SPARK_MAX) S.sparks++;
    }
    loadPuzzle(g);
  }
  function endRun(g) {
    if (S.dead) return;
    S.dead = true; S.phase = 'over'; S.phaseT = 0;
    g.fx.shake(8, 0.4);
    var where = S.rush ? S.solvedN + ' shadows fitted' : S.won ? 'Afterglow ' + (S.stage - FINAL) + ', puzzle ' + (S.idx + 1) : 'Stage ' + S.stage + ' (' + stageName() + '), puzzle ' + (S.idx + 1);
    var msg = S.rush ? 'Time ran out with ' + where + '.' : S.won ? 'You beat all five stages, then reached ' + where + '.' : 'The lamp went out at ' + where + '.';
    var stats = [['Fitted', S.solvedN], ['Blind fits', S.blindN], ['Best streak', S.best]];
    if (S.starsOn || S.rush) stats.push(['Stars', S.starsN]);
    g.over({ title: S.rush ? "Time's up" : 'Lamp out', message: msg, stats: stats, delay: 900 });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    if (S.dead) return;
    S.enterT = Math.min(1, S.enterT + dt / ENTER_T);
    S.flare = Math.max(0, S.flare - dt * 2.2);
    S.fitFlash = Math.max(0, S.fitFlash - dt * 1.2);
    if (S.card) {
      S.card.T -= dt;
      if (S.card.T <= 0) S.card = null;
      return;
    }
    if (!S.tip && S.tipQ.length && S.phase === 'play' && !S.anim) {
      /* a player who has read a callout before gets a short banner instead */
      S.tip = S.tipQ.shift();
      var known = TA.store.get(TIP_SEEN_KEY, {}) || {};
      S.tip.soft = !!known[S.tip.id];
      known[S.tip.id] = 1; TA.store.set(TIP_SEEN_KEY, known);
      TA.tone({ f: 660, f2: 990, d: 0.14, type: 'triangle', v: 0.1 });
    }
    if (S.tip) {
      S.tip.T += dt;
      if (S.tip.soft ? S.tip.T > 2.2 : S.tip.T > 6.5) S.tip = null;
      if (!S.tip || !S.tip.soft) return;
    }
    if (S.rush && S.phase !== 'solved') {
      S.time -= dt;
      if (S.time <= 5 && Math.ceil(S.time) !== S.lastTick) { S.lastTick = Math.ceil(S.time); g.sfx('tick'); }
      if (S.time <= 0) { S.time = 0; endRun(g); return; }
    }
    if (S.anim) {
      S.anim.t += dt;
      if (S.anim.t >= TURN_T) {
        S.o = NEXT[S.o][S.anim.m]; S.anim = null;
        if (lampAlways() && fitsNow()) { TA.tone({ f: 1046, d: 0.1, type: 'sine', v: 0.12 }); S.hint = 1; }
        var q = S.queue.shift();
        if (q === 'cast') cast(g); else if (q != null) turn(g, q);
      }
    }
    if (S.phase === 'cast') {
      S.phaseT += dt;
      if (S.phaseT >= CAST_T) resolveCast(g);
    } else if (S.phase === 'miss') {
      S.phaseT += dt;
      if (S.phaseT >= MISS_T) { S.phase = 'play'; }
    } else if (S.phase === 'solved') {
      S.phaseT += dt;
      if (S.phaseT >= SOLVED_T) nextPuzzle(g);
    }
    S.hint = Math.max(0, S.hint - dt * 0.6);
  }

  /* ---------- drawing ---------- */
  var bgCache = null;
  function bgBase() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(0.55, '#080A12'); gr.addColorStop(1, '#111522');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, col) { var b = x.createRadialGradient(cx, cy, 6, cx, cy, r); b.addColorStop(0, col); b.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = b; x.fillRect(0, 0, W, H); };
    blob(200, 150, 260, 'rgba(139,92,246,0.16)');
    blob(60, 520, 220, 'rgba(77,141,255,0.10)');
    blob(360, 440, 200, 'rgba(244,114,182,0.08)');
    /* a floor in perspective under everything */
    x.strokeStyle = 'rgba(120,140,255,0.07)'; x.lineWidth = 1;
    for (var i = -8; i <= 8; i++) { x.beginPath(); x.moveTo(200 + i * 18, 300); x.lineTo(200 + i * 70, H); x.stroke(); }
    for (var j = 0; j < 9; j++) { var yy = 300 + Math.pow(j / 8, 1.7) * (H - 300); x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
    var r = TA.rng(91);
    for (var k = 0; k < 60; k++) { x.globalAlpha = 0.1 + r() * 0.35; x.fillStyle = r() < 0.3 ? '#ffd9f0' : '#cfe0ff'; x.beginPath(); x.arc(r() * W, r() * 300, 0.4 + r() * 1.1, 0, 6.283); x.fill(); }
    x.globalAlpha = 1;
    bgCache = c; return c;
  }
  function initMotes() {
    if (motes.length) return;
    var r = TA.rng(12);
    for (var i = 0; i < 26; i++) motes.push({ u: r(), v: r(), s: 0.02 + r() * 0.05, p: r() * 6.28 });
  }
  var glowCache = {};
  function glow(ctx, x, y, r, color, a) {
    var c = glowCache[color];
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = 64;
      var x2 = c.getContext('2d'), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64); glowCache[color] = c;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = C(a == null ? 0.5 : a, 0, 1);
    ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.restore();
  }
  function rgba(rgb, a) { return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')'; }

  function lampLight() {
    /* how bright the lamp is right now (0 off .. 1 blazing) */
    if (!S) return 0;
    var base = S.lit ? 0.55 : 0.08;
    if (S.phase === 'cast') base = 0.3 + 0.7 * TA.ease(S.phaseT / CAST_T);
    if (S.phase === 'solved' || S.phase === 'miss') base = Math.max(base, 0.85);
    return C(base + S.flare * 0.4, 0, 1);
  }
  function drawBeam(ctx, from, a, b, power) {
    if (power <= 0.02) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var gr = ctx.createLinearGradient(from.x, from.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    gr.addColorStop(0, 'rgba(255,230,160,' + (0.28 * power) + ')');
    gr.addColorStop(1, 'rgba(255,209,102,' + (0.06 * power) + ')');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.closePath(); ctx.fill();
    /* dust in the light */
    initMotes();
    ctx.fillStyle = '#fff3d0';
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i], v = (m.v + clock * m.s) % 1, u = m.u + Math.sin(clock * 0.7 + m.p) * 0.04;
      var ex = a.x + (b.x - a.x) * C(u, 0, 1), ey = a.y + (b.y - a.y) * C(u, 0, 1);
      var px = from.x + (ex - from.x) * v, py = from.y + (ey - from.y) * v;
      ctx.globalAlpha = power * 0.5 * Math.sin(v * PI);
      ctx.beginPath(); ctx.arc(px, py, 1.2, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  function drawLamp(ctx, p, power, down) {
    ctx.save();
    glow(ctx, p.x, p.y, 26 + 30 * power, GOLD, 0.25 + power * 0.6);
    ctx.fillStyle = '#1b2034'; ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 1.5;
    /* a little hood, open toward the shape */
    ctx.translate(p.x, p.y);
    ctx.rotate(down ? PI : 0);
    ctx.beginPath(); ctx.moveTo(-15, 9); ctx.lineTo(-9, -6); ctx.lineTo(9, -6); ctx.lineTo(15, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = power > 0.3 ? '#fff6dc' : '#6b5a34';
    ctx.beginPath(); ctx.arc(0, -8, 6, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#3a4060'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(0, 18); ctx.stroke();
    ctx.restore();
  }

  /* panel geometry: wall is a flat rectangle, the floor a trapezoid seen from the front */
  function wallMap(R) { return { w: R.w, h: R.h, at: function (x, y) { return [R.x + x, R.y + y]; } }; }
  function floorMap(F) {
    var h = F.y1 - F.y0, w = F.top + F.bot;
    return { w: w, h: h, at: function (x, y) { var fy = y / h, hw = F.top + (F.bot - F.top) * fy; return [F.cx + (x / w - 0.5) * 2 * hw, F.y0 + y]; } };
  }
  function quad(ctx, map, x0, y0, x1, y1) {
    var a = map.at(x0, y0), b = map.at(x1, y0), c = map.at(x1, y1), d = map.at(x0, y1);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
  }
  function drawShadowPanel(ctx, map, target, shadow, power, mode) {
    var cs = Math.min(map.w * 0.84 / S.pz.ext, map.h * 0.84 / S.pz.ext, 40);
    var off = function (p) { return [(map.w - p.cols * cs) / 2, (map.h - p.rows * cs) / 2]; };
    var to = off(target), i, c;
    ctx.save(); quad(ctx, map, 2, 2, map.w - 2, map.h - 2); ctx.clip();
    var fit = mode === 'solved';
    var lit = shadow && power > 0.2 && !fit, al = lit ? align(shadow, target) : null;
    /* target cells: where light should still reach the wall */
    for (i = 0; i < target.cells.length; i++) {
      c = target.cells[i];
      quad(ctx, map, to[0] + c[0] * cs, to[1] + c[1] * cs, to[0] + (c[0] + 1) * cs, to[1] + (c[1] + 1) * cs);
      ctx.fillStyle = fit ? 'rgba(255,209,102,' + (0.35 + 0.5 * S.fitFlash) + ')' : lit ? 'rgba(255,214,120,0.42)' : 'rgba(255,209,102,0.12)';
      ctx.fill();
    }
    /* the live shadow (only while the lamp is lit) */
    if (lit) {
      var so = [to[0] + al[0] * cs, to[1] + al[1] * cs];
      for (i = 0; i < shadow.cells.length; i++) {
        c = shadow.cells[i];
        var inT = !!target.set[(c[0] + al[0]) + ',' + (c[1] + al[1])];
        quad(ctx, map, so[0] + c[0] * cs, so[1] + c[1] * cs, so[0] + (c[0] + 1) * cs, so[1] + (c[1] + 1) * cs);
        ctx.fillStyle = inT ? 'rgba(3,4,10,0.92)' : 'rgba(40,6,26,0.9)'; ctx.fill();
        if (!inT) { ctx.strokeStyle = 'rgba(244,114,182,0.85)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      }
    }
    /* outline of the target (cell edges with no neighbour) */
    ctx.save();
    ctx.strokeStyle = fit ? '#fff3c4' : (lit && shadow.key === target.key) ? GREEN : GOLD; ctx.lineWidth = fit ? 3 : 2.4; ctx.lineCap = 'round';
    if (!power || power < 0.2) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (i = 0; i < target.cells.length; i++) {
      c = target.cells[i];
      var x0 = to[0] + c[0] * cs, y0 = to[1] + c[1] * cs, x1 = x0 + cs, y1 = y0 + cs, p, q;
      var edge = function (nx, ny, ax, ay, bx, by) { if (!target.set[nx + ',' + ny]) { p = map.at(ax, ay); q = map.at(bx, by); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } };
      edge(c[0], c[1] - 1, x0, y0, x1, y0); edge(c[0] + 1, c[1], x1, y0, x1, y1);
      edge(c[0], c[1] + 1, x1, y1, x0, y1); edge(c[0] - 1, c[1], x0, y1, x0, y0);
    }
    var col = ctx.strokeStyle, lw = ctx.lineWidth;
    ctx.globalAlpha = 0.25 + 0.2 * power; ctx.lineWidth = lw + 6; ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  /* where to draw a live shadow against the target: the offset that overlaps it most */
  function align(sh, tg) {
    if (sh.al && sh.al.k === tg.key) return sh.al.v;
    var best = null, bs = -1, bd = 1e9;
    for (var dy = -sh.rows; dy <= tg.rows; dy++) for (var dx = -sh.cols; dx <= tg.cols; dx++) {
      var n = 0;
      for (var i = 0; i < sh.cells.length; i++) if (tg.set[(sh.cells[i][0] + dx) + ',' + (sh.cells[i][1] + dy)]) n++;
      var d = Math.abs(dx * 2 + sh.cols - tg.cols) + Math.abs(dy * 2 + sh.rows - tg.rows);
      if (n > bs || (n === bs && d < bd)) { bs = n; bd = d; best = [dx, dy]; }
    }
    sh.al = { k: tg.key, v: best };
    return best;
  }
  function shadowCovers(shadow, target, c) {
    if (shadow.cols !== target.cols || shadow.rows !== target.rows) return false;
    return !!shadow.set[c[0] + ',' + c[1]];
  }
  var frameCache = {};
  function panelFrame(ctx, L, power) {
    var k = L.floor ? 'two' : 'one', fc = frameCache[k];
    if (!fc) {
      fc = document.createElement('canvas'); fc.width = W * 2; fc.height = H * 2;
      var x = fc.getContext('2d'); x.scale(2, 2); panelStatic(x, L); frameCache[k] = fc;
    }
    ctx.drawImage(fc, 0, 0, W, H);
    var R = L.wall;
    if (power > 0.02) {
      ctx.save(); TA.rrect(ctx, R.x, R.y, R.w, R.h, 10); ctx.clip();
      glow(ctx, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.62, '#ffe6aa', 0.4 * power); ctx.restore();
      if (L.floor) glow(ctx, L.floor.cx, (L.floor.y0 + L.floor.y1) / 2, L.floor.bot, '#ffe6aa', 0.35 * power);
    }
    TA.rrect(ctx, R.x, R.y, R.w, R.h, 10);
    ctx.strokeStyle = 'rgba(139,92,246,' + (0.45 + 0.3 * power) + ')'; ctx.lineWidth = 2; ctx.stroke();
    if (L.floor) {
      var F = L.floor;
      ctx.beginPath(); ctx.moveTo(F.cx - F.top, F.y0); ctx.lineTo(F.cx + F.top, F.y0); ctx.lineTo(F.cx + F.bot, F.y1); ctx.lineTo(F.cx - F.bot, F.y1); ctx.closePath();
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.45 + 0.3 * power) + ')'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  function panelStatic(ctx, L) {
    var R = L.wall, power = 0;
    ctx.save();
    /* wall: dark stone with faint bricks and a lit patch */
    var gr = ctx.createLinearGradient(0, R.y, 0, R.y + R.h);
    gr.addColorStop(0, '#171b2e'); gr.addColorStop(1, '#10131f');
    TA.rrect(ctx, R.x, R.y, R.w, R.h, 10); ctx.fillStyle = gr; ctx.fill();
    ctx.save(); TA.rrect(ctx, R.x, R.y, R.w, R.h, 10); ctx.clip();
    ctx.strokeStyle = 'rgba(160,170,255,0.05)'; ctx.lineWidth = 1;
    for (var yy = R.y + 18, row = 0; yy < R.y + R.h; yy += 18, row++) {
      ctx.beginPath(); ctx.moveTo(R.x, yy); ctx.lineTo(R.x + R.w, yy); ctx.stroke();
      for (var xx = R.x + (row % 2 ? 18 : 0); xx < R.x + R.w; xx += 36) { ctx.beginPath(); ctx.moveTo(xx, yy - 18); ctx.lineTo(xx, yy); ctx.stroke(); }
    }
    if (power > 0.02) {
      var lg = ctx.createRadialGradient(R.x + R.w / 2, R.y + R.h / 2, 10, R.x + R.w / 2, R.y + R.h / 2, R.w * 0.6);
      lg.addColorStop(0, 'rgba(255,230,170,' + (0.32 * power) + ')'); lg.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = lg; ctx.fillRect(R.x, R.y, R.w, R.h);
    }
    ctx.restore();
    TA.rrect(ctx, R.x, R.y, R.w, R.h, 10);
    ctx.strokeStyle = 'rgba(139,92,246,' + (0.45 + 0.3 * power) + ')'; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, 'WALL', R.x + 10, R.y + 12, 10, 'rgba(200,190,255,0.7)', 'left', '800');
    if (L.floor) {
      var F = L.floor;
      ctx.beginPath(); ctx.moveTo(F.cx - F.top, F.y0); ctx.lineTo(F.cx + F.top, F.y0); ctx.lineTo(F.cx + F.bot, F.y1); ctx.lineTo(F.cx - F.bot, F.y1); ctx.closePath();
      var fg = ctx.createLinearGradient(0, F.y0, 0, F.y1); fg.addColorStop(0, '#12162a'); fg.addColorStop(1, '#191d33');
      ctx.fillStyle = fg; ctx.fill();
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.45 + 0.3 * power) + ')'; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(160,170,255,0.06)'; ctx.lineWidth = 1;
      for (var k = 1; k < 8; k++) { var t = k / 8; ctx.beginPath(); ctx.moveTo(F.cx - F.top + 2 * F.top * t, F.y0); ctx.lineTo(F.cx - F.bot + 2 * F.bot * t, F.y1); ctx.stroke(); }
      if (power > 0.02) { var fl = ctx.createRadialGradient(F.cx, (F.y0 + F.y1) / 2, 6, F.cx, (F.y0 + F.y1) / 2, F.bot); fl.addColorStop(0, 'rgba(255,230,170,' + (0.3 * power) + ')'); fl.addColorStop(1, 'rgba(255,209,102,0)'); ctx.fillStyle = fl; ctx.fillRect(F.cx - F.bot, F.y0, F.bot * 2, F.y1 - F.y0); }
      ctx.restore();
      TA.text(ctx, 'FLOOR', F.cx - F.bot + 30, F.y1 - 10, 10, 'rgba(255,190,225,0.75)', 'left', '800');
    }
    ctx.restore();
  }
  function drawShape(ctx, L) {
    var M = curMatrix(), rgb = stageRGB();
    var e = TA.ease(S.enterT), bob = Math.sin(clock * 1.7) * 3;
    var s = Math.min(44, L.rad / shapeRad) * (0.55 + 0.45 * e);
    var cx = L.cx, cy = L.cy + bob - (1 - e) * 30;
    if (S.phase === 'solved') { var k = S.phaseT / SOLVED_T; s *= 1 - 0.25 * TA.ease(C((k - 0.55) / 0.45, 0, 1)); }
    /* soft glow and a ground shadow below */
    glow(ctx, cx, cy, L.rad * 1.3, rgba(rgb, 1), 0.12);
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(cx, L.cy + L.rad + 16, L.rad * 0.7, 9, 0, 0, 6.283); ctx.fill(); ctx.restore();
    var list = faces.map(function (f) { return { f: f, z: view(ap(M, f.c))[2] }; });
    list.sort(function (a, b) { return a.z - b.z; });
    var power = lampLight(), alpha = C(e * 1.4, 0, 1);
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = 'round';
    for (var i = 0; i < list.length; i++) {
      var fl = list[i].f.f;
      for (var j = 0; j < fl.length; j++) {
        var nw = ap(M, fl[j].n), nv = view(nw);
        if (nv[2] <= 0.02) continue;
        var lit = 0.32 + 0.68 * Math.max(0, nw[0] * LIGHT[0] + nw[1] * LIGHT[1] + nw[2] * LIGHT[2]);
        lit = Math.min(1.15, lit + power * 0.12 * Math.max(0, nw[2]));
        ctx.beginPath();
        for (var q = 0; q < 4; q++) {
          var v = view(ap(M, fl[j].pts[q])), px = cx + v[0] * s, py = cy - v[1] * s;
          if (q) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgb(' + Math.round(12 + rgb[0] * 0.62 * lit) + ',' + Math.round(14 + rgb[1] * 0.62 * lit) + ',' + Math.round(30 + rgb[2] * 0.62 * lit) + ')';
        ctx.fill();
        ctx.strokeStyle = rgba([Math.min(255, rgb[0] + 70), Math.min(255, rgb[1] + 70), Math.min(255, rgb[2] + 70)], 0.85);
        ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
    ctx.restore();
  }
  function iconArrow(ctx, b, dir, on) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    ctx.save(); ctx.translate(cx, cy);
    ctx.rotate({ left: PI, right: 0, up: -PI / 2, down: PI / 2 }[dir]);
    ctx.strokeStyle = on ? '#fff' : '#d6e8ff'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(13, 0); ctx.moveTo(3, -11); ctx.lineTo(14, 0); ctx.lineTo(3, 11); ctx.stroke();
    ctx.restore();
  }
  function drawButtons(ctx) {
    var pressed = S.press;
    ['left', 'up', 'down', 'right'].forEach(function (k) {
      var b = BTN[k], on = pressed === k;
      TA.rrect(ctx, b.x, b.y + (on ? 2 : 0), b.w, b.h, 14);
      ctx.fillStyle = on ? 'rgba(77,141,255,0.38)' : 'rgba(27,32,56,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(77,141,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      iconArrow(ctx, { x: b.x, y: b.y + (on ? 2 : 0), w: b.w, h: b.h }, k, on);
    });
    var b = BTN.cast, ready = S.phase === 'play' && !S.card && !S.tip;
    var pulse = (lampAlways() && fitsNow() && !S.anim) || S.hint > 0 ? 0.5 + 0.5 * Math.sin(clock * 8) : 0;
    glow(ctx, b.x + b.w / 2, b.y + b.h / 2, 60, GOLD, 0.15 + pulse * 0.35);
    TA.rrect(ctx, b.x, b.y + (pressed === 'cast' ? 2 : 0), b.w, b.h, 16);
    var gr = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    gr.addColorStop(0, ready ? '#ffe39a' : '#8a7a52'); gr.addColorStop(1, ready ? '#f0a83a' : '#5d5238');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.5 + pulse * 2; ctx.stroke();
    TA.text(ctx, 'CAST', b.x + b.w / 2, b.y + b.h / 2 + 12, 17, '#2a1a05', 'center', '900');
    ctx.save(); ctx.translate(b.x + b.w / 2, b.y + 22);
    ctx.fillStyle = '#2a1a05'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 6.283); ctx.fill();
    ctx.fillRect(-4, 7, 8, 5);
    ctx.strokeStyle = '#2a1a05'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (var i = 0; i < 5; i++) { var a = -PI + i * PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.stroke(); }
    ctx.restore();
    if (!lampAlways()) {
      var can = S.rush || S.sparks > 0, lit = S.lit;
      glow(ctx, PEEK.x, PEEK.y, 50, CYAN, can && !lit ? 0.22 : 0.08);
      ctx.beginPath(); ctx.arc(PEEK.x, PEEK.y + (pressed === 'peek' ? 2 : 0), PEEK.r, 0, 6.283);
      ctx.fillStyle = lit ? 'rgba(53,217,242,0.35)' : 'rgba(18,30,48,0.92)'; ctx.fill();
      ctx.strokeStyle = can ? CYAN : 'rgba(53,217,242,0.3)'; ctx.lineWidth = 2; ctx.stroke();
      /* an eye */
      ctx.save(); ctx.translate(PEEK.x, PEEK.y - 6);
      ctx.strokeStyle = can ? '#dffbff' : 'rgba(200,230,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -11, 13, 0); ctx.quadraticCurveTo(0, 11, -13, 0); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 6.283); ctx.fill();
      ctx.restore();
      TA.text(ctx, S.rush ? 'PEEK -3s' : 'PEEK ' + S.sparks, PEEK.x, PEEK.y + 15, 10, can ? '#dffbff' : 'rgba(200,230,255,0.4)', 'center', '900');
    }
  }
  function heart(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 10, s / 10);
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-9, -3, -5, -10, 0, -5); ctx.bezierCurveTo(5, -10, 9, -3, 0, 4); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.restore();
  }
  function drawHud(ctx) {
    var rgb = stageRGB();
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fillRect(0, 0, W, 54);
    ctx.fillStyle = rgba(rgb, 0.6); ctx.fillRect(0, 53, W, 1.5);
    var label = S.rush ? 'TIME RUSH' : S.stage <= FINAL ? 'STAGE ' + S.stage + ' · ' + stageName().toUpperCase() : stageName().toUpperCase();
    TA.text(ctx, label, 12, 17, 13, rgba(rgb, 1), 'left', '900');
    if (S.rush) {
      TA.text(ctx, 'Fitted ' + S.solvedN, 12, 39, 12, '#cfd6ff', 'left', '700');
    } else {
      for (var i = 0; i < PER_STAGE; i++) {
        ctx.beginPath(); ctx.arc(18 + i * 16, 39, 5, 0, 6.283);
        ctx.fillStyle = i < S.idx ? GOLD : i === S.idx ? rgba(rgb, 1) : 'rgba(255,255,255,0.15)'; ctx.fill();
      }
    }
    /* right side: hearts and sparks, or the clock */
    if (S.rush) {
      var low = S.time < 10;
      TA.text(ctx, Math.ceil(S.time) + 's', W - 12, 22, 24, low ? (Math.sin(clock * 10) > 0 ? PINK : '#fff') : '#fff', 'right', '900');
    } else {
      for (var h = 0; h < HEARTS; h++) heart(ctx, W - 20 - h * 22, 17, 9, h < S.hearts ? PINK : 'rgba(255,255,255,0.14)');
      if (!lampAlways() || S.stage > 1) TA.text(ctx, '✦ ' + S.sparks, W - 86, 17, 13, CYAN, 'right', '900');
    }
    /* turns, move limit and streak */
    var parTxt = S.starsOn ? '  ·  ★★★ in ' + S.pz.par : '';
    TA.text(ctx, 'Turns ' + S.moves + parTxt, W - 12, S.rush ? 44 : 40, 12, S.starsOn && S.moves > S.pz.par ? '#ffb3d6' : '#cfd6ff', 'right', '700');
    if (S.streak > 0) TA.text(ctx, 'Blind x' + Math.min(3, 1 + 0.5 * S.streak).toFixed(1), 110, 39, 12, CYAN, 'left', '900');
    ctx.restore();
  }
  function wrapLines(ctx, str, maxW, size, weight) {
    ctx.font = (weight || '600') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    return lines;
  }
  function drawTip(ctx) {
    var tp = S.tip;
    if (tp.soft) {
      var a = C(Math.min(tp.T / 0.2, (2.2 - tp.T) / 0.3), 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      TA.rrect(ctx, 40, 258, 320, 30, 15); ctx.fillStyle = 'rgba(17,21,34,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, tp.t, 200, 273, 12, GOLD, 'center', '900');
      ctx.restore();
      return;
    }
    var k = TA.ease(C(tp.T / 0.25, 0, 1));
    var lines = tp.lines || (tp.lines = wrapLines(ctx, tp.s, 286, 15));
    var h = 86 + lines.length * 21, y = 300 - h / 2 + (1 - k) * 20;
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(4,5,10,0.45)'; ctx.fillRect(0, 54, W, 506);
    TA.rrect(ctx, 28, y, 344, h, 18);
    ctx.fillStyle = 'rgba(17,21,34,0.97)'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, tp.t, 200, y + 26, 17, GOLD, 'center', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], 200, y + 54 + i * 21, 15, '#e8ecff', 'center', '600');
    TA.text(ctx, 'Tap to go on', 200, y + h - 14, 11, 'rgba(200,210,255,' + (0.45 + 0.3 * Math.sin(clock * 4)) + ')', 'center', '700');
    ctx.restore();
  }
  function drawCard(ctx) {
    var cd = S.card, rgb = stageRGB();
    var a = C(Math.min((cd.big ? 3.2 : 1.9) - cd.T, cd.T) / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,5,10,0.55)'; ctx.fillRect(0, 54, W, 506);
    TA.rrect(ctx, 34, 220, 332, 150, 20); ctx.fillStyle = 'rgba(17,21,34,0.96)'; ctx.fill();
    ctx.strokeStyle = cd.big ? GOLD : rgba(rgb, 1); ctx.lineWidth = 2.5; ctx.stroke();
    if (cd.clear) TA.text(ctx, 'Stage ' + cd.clear + ' clear', 200, 244, 13, GOLD, 'center', '800');
    TA.text(ctx, cd.t, 200, 280, cd.big ? 34 : 30, cd.big ? GOLD : '#fff', 'center', '900');
    TA.text(ctx, cd.s, 200, 314, 18, cd.big ? '#fff' : rgba(rgb, 1), 'center', '800');
    TA.text(ctx, cd.s2, 200, 344, 13, '#c9d0f0', 'center', '600');
    ctx.restore();
  }
  function draw(g, ctx) {
    ctx.drawImage(bgBase(), 0, 0);
    if (!S || !S.pz) return;
    var L = layout(), power = lampLight();
    /* beams from the lamps to their panels, behind the shape */
    drawBeam(ctx, L.lampF, { x: L.wall.x + 10, y: L.wall.y + L.wall.h }, { x: L.wall.x + L.wall.w - 10, y: L.wall.y + L.wall.h }, power);
    if (L.floor) drawBeam(ctx, L.lampT, { x: L.floor.cx - L.floor.top, y: L.floor.y0 }, { x: L.floor.cx + L.floor.top, y: L.floor.y0 }, power * 0.8);
    panelFrame(ctx, L, power);
    var mode = S.phase === 'solved' ? 'solved' : S.missCells ? 'miss' : 'play';
    var lit = power > 0.2 && (S.lit || S.phase === 'solved' || S.phase === 'miss' || (S.phase === 'cast' && S.phaseT > CAST_T * 0.6));
    var sa = lit && !S.anim ? S.pz.pa[S.o] : null;
    drawShadowPanel(ctx, wallMap(L.wall), S.pz.tA, sa, power, mode);
    if (L.floor) drawShadowPanel(ctx, floorMap(L.floor), S.pz.tB, lit && !S.anim ? S.pz.pb[S.o] : null, power, mode);
    drawLamp(ctx, L.lampF, power, false);
    if (L.floor) drawLamp(ctx, L.lampT, power, true);
    drawShape(ctx, L);
    if (lampAlways() && fitsNow() && !S.anim && S.phase === 'play') {
      TA.text(ctx, 'It fits! Tap CAST', 200, L.wall.y + L.wall.h + 22, 15, GREEN, 'center', '900');
    } else if (S.phase === 'play' && !S.lit && !lampAlways() && S.moves === 0 && S.solvedN < 3 && !S.rush) {
      TA.text(ctx, 'Picture the shadow, then CAST', 200, L.wall.y + L.wall.h + 18, 12, 'rgba(220,225,255,0.6)', 'center', '700');
    }
  }
  function drawTop(g, ctx) {
    if (!S || !S.pz) return;
    drawButtons(ctx);
    drawHud(ctx);
    if (S.phase === 'solved' && S.lastStars) {
      var k = C(S.phaseT / 0.4, 0, 1);
      for (var i = 0; i < 3; i++) {
        var on = i < S.lastStars, x = 200 + (i - 1) * 36, y = layout().wall.y + layout().wall.h + 22 - Math.sin(k * PI) * 6;
        star(ctx, x, y, 14 * (0.6 + 0.4 * TA.ease(C(k * 3 - i, 0, 1))), on ? GOLD : 'rgba(255,255,255,0.18)');
      }
    }
    if (S.card) drawCard(ctx);
    else if (S.tip) drawTip(ctx);
  }
  function star(ctx, x, y, r, col) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }

  /* ---------- input ---------- */
  var downAt = null;
  function tapAction(g, k) {
    if (k === 'left') turn(g, 1); else if (k === 'right') turn(g, 0);
    else if (k === 'up') turn(g, 2); else if (k === 'down') turn(g, 3);
    else if (k === 'cast') cast(g); else if (k === 'peek') peek(g);
  }
  function dismiss() {
    if (S.card && S.card.T > 0.25 && !(S.card.big && S.card.T > 2.2)) { S.card.T = Math.min(S.card.T, 0.25); return true; }
    if (S.card) return true;
    if (S.tip && !S.tip.soft) { if (S.tip.T > 0.35) { S.tip = null; TA.sfx('click'); } return true; }
    return false;
  }
  if (/[?&]debug\b/.test(location.search)) window.__shadowfit = function () {
    return { jump: function (st, idx) { S.stage = st; S.idx = idx; loadPuzzle(TA.current); }, S: S, NEXT: NEXT, ORI: ORI, BTN: BTN, PEEK: PEEK, proj: proj, makePuzzle: makePuzzle, specFor: specFor, rushSpec: rushSpec, SPECS: SPECS, busy: busy, lampAlways: lampAlways };
  };
  TA.run({
    slug: 'shadow-fit', width: W, height: H, maxScale: 1.25,
    coachIn: 'pill',
    waitForInput: true,
    coach: 'Swipe or tap the arrows to turn the shape. Tap CAST when its shadow fits the outline.',
    modes: [
      { id: 'endless', label: 'Journey', hint: 'Five stages of five puzzles, then the endless Afterglow. A wrong cast costs a heart.' },
      { id: 'daily', label: "Today's run", hint: 'The same puzzles for everyone today. Your best for today is kept.' },
      { id: 'rush', label: 'Time rush', hint: 'Fit as many shadows as you can before the clock runs out. Fits add time.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) { S.enterT = Math.min(1, S.enterT + dt / ENTER_T); S.flare = Math.max(0, S.flare - dt * 2); } },
    down: function (g, p) {
      downAt = { x: p.x, y: p.y, k: hitBtn(p.x, p.y) };
      if (dismiss()) { downAt = null; return; }
      if (downAt.k) S.press = downAt.k;
    },
    up: function (g, p, info) {
      S.press = null;
      if (!downAt) return;
      var d = downAt; downAt = null;
      var dx = p.x - d.x, dy = p.y - d.y;
      if (info.travel > 26 && !(d.k && info.travel < 40)) {
        if (Math.abs(dx) > Math.abs(dy)) turn(g, dx > 0 ? 0 : 1); else turn(g, dy < 0 ? 2 : 3);
        return;
      }
      if (d.k && d.k === hitBtn(p.x, p.y)) tapAction(g, d.k);
    },
    key: function (g, k) {
      if (S.card || (S.tip && !S.tip.soft)) { if (k === 'Space' || k === 'Enter' || /^Arrow/.test(k)) dismiss(); return; }
      if (k === 'ArrowLeft' || k === 'KeyA') turn(g, 1);
      else if (k === 'ArrowRight' || k === 'KeyD') turn(g, 0);
      else if (k === 'ArrowUp' || k === 'KeyW') turn(g, 2);
      else if (k === 'ArrowDown' || k === 'KeyS') turn(g, 3);
      else if (k === 'Space' || k === 'Enter') cast(g);
      else if (k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyE' || k === 'KeyQ' || k === 'KeyF') peek(g);
    },
    onMode: function (g) { newRun(g); }
  });
})();
