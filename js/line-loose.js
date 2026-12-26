/* Line Loose — a calm untangle puzzle. Glowing dots are joined by lines that
   cross each other; drag the dots until no two lines cross. Every level is
   built from a planar graph (random points, a Delaunay triangulation, then a
   pruned subset of its edges), so the original layout is always a solution.
   The dots are then scrambled. Pinned dots stay at their solved spots, so a
   level with pins is still solvable. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = { bg: '#080A12', panel: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', ink: '#aab3dd', dim: '#7c86b8' };
  var FIELD = { x: 12, y: 92, w: 376, h: 512 };              // the drawn play panel
  var BOX = { x0: 28, y0: 108, x1: 372, y1: 588 };          // dot centres stay inside this
  var SOLVE = { x0: 46, y0: 124, x1: 354, y1: 572 };        // solved layouts are built inside this
  var DOT_R = 11, DAILY_LEVELS = 5, START_BANK = 30, MAX_CARRY = 60;
  /* Endless warm-up: the first webs have no clock, so a new player can learn the idea */
  var FREE_LEVELS = 3;
  var DAILY = [{ N: 8, pins: 0 }, { N: 11, pins: 0 }, { N: 14, pins: 1 }, { N: 18, pins: 2 }, { N: 22, pins: 3 }];
  /* chord roots in semitones above C4 and whether they are minor: a soft I-vi-IV-V-ii-iii walk */
  var CHORDS = [[0, 0], [9, 1], [5, 0], [7, 0], [2, 1], [4, 1]];

  /* ---------- glow sprites (cached; radial gradients each frame are slow on phones) ---------- */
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
  function background() {
    if (bgCanvas) return bgCanvas;
    var c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    var x = c.getContext('2d'); x.scale(2, 2);
    x.fillStyle = COL.bg; x.fillRect(0, 0, W, H);
    var gr = x.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.42, H * 0.7);
    gr.addColorStop(0, 'rgba(139,92,246,0.20)'); gr.addColorStop(0.5, 'rgba(77,141,255,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var r = TA.rng(9127);
    for (var i = 0; i < 90; i++) {
      x.globalAlpha = 0.15 + r() * 0.45; x.fillStyle = r() < 0.2 ? COL.cyan : '#c9d2ff';
      x.beginPath(); x.arc(r() * W, r() * H, 0.4 + r() * 1.1, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
    bgCanvas = c; return c;
  }

  /* ---------- geometry ---------- */
  function orient(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
  function onSeg(ax, ay, bx, by, px, py) { return Math.min(ax, bx) - 1e-7 <= px && px <= Math.max(ax, bx) + 1e-7 && Math.min(ay, by) - 1e-7 <= py && py <= Math.max(ay, by) + 1e-7; }
  /* true when segments ab and cd cross or touch (callers skip pairs that share a dot) */
  function segCross(ax, ay, bx, by, cx, cy, dx, dy) {
    var d1 = orient(cx, cy, dx, dy, ax, ay), d2 = orient(cx, cy, dx, dy, bx, by);
    var d3 = orient(ax, ay, bx, by, cx, cy), d4 = orient(ax, ay, bx, by, dx, dy);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
    var e = 1e-9;
    if (Math.abs(d1) < e && onSeg(cx, cy, dx, dy, ax, ay)) return true;
    if (Math.abs(d2) < e && onSeg(cx, cy, dx, dy, bx, by)) return true;
    if (Math.abs(d3) < e && onSeg(ax, ay, bx, by, cx, cy)) return true;
    if (Math.abs(d4) < e && onSeg(ax, ay, bx, by, dx, dy)) return true;
    return false;
  }
  /* counts crossing pairs; fills bad[] per edge and pts[] with crossing points when given */
  function crossings(pos, edges, bad, pts) {
    var n = 0, i, j;
    if (bad) for (i = 0; i < edges.length; i++) bad[i] = 0;
    if (pts) pts.length = 0;
    for (i = 0; i < edges.length; i++) {
      var a = edges[i][0], b = edges[i][1], A = pos[a], B = pos[b];
      for (j = i + 1; j < edges.length; j++) {
        var c = edges[j][0], d = edges[j][1];
        if (c === a || c === b || d === a || d === b) continue;
        var Cc = pos[c], D = pos[d];
        if (segCross(A.x, A.y, B.x, B.y, Cc.x, Cc.y, D.x, D.y)) {
          n++;
          if (bad) { bad[i]++; bad[j]++; }
          if (pts && pts.length < 60) {
            var den = (A.x - B.x) * (Cc.y - D.y) - (A.y - B.y) * (Cc.x - D.x);
            if (Math.abs(den) > 1e-9) {
              var t = ((A.x - Cc.x) * (Cc.y - D.y) - (A.y - Cc.y) * (Cc.x - D.x)) / den;
              pts.push({ x: A.x + t * (B.x - A.x), y: A.y + t * (B.y - A.y) });
            }
          }
        }
      }
    }
    return n;
  }
  function segDist(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    var t = l2 ? C(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1) : 0;
    return Math.hypot(px - ax - t * vx, py - ay - t * vy);
  }

  /* Bowyer-Watson Delaunay triangulation; returns unique edges [i, j] */
  function delaunay(pts) {
    var n = pts.length, P = pts.slice();
    P.push({ x: -4000, y: -4000 }, { x: 4400, y: -4000 }, { x: 200, y: 5000 });
    function tri(a, b, c) {
      var A = P[a], B = P[b], Cc = P[c];
      var d = 2 * (A.x * (B.y - Cc.y) + B.x * (Cc.y - A.y) + Cc.x * (A.y - B.y));
      var ux = ((A.x * A.x + A.y * A.y) * (B.y - Cc.y) + (B.x * B.x + B.y * B.y) * (Cc.y - A.y) + (Cc.x * Cc.x + Cc.y * Cc.y) * (A.y - B.y)) / d;
      var uy = ((A.x * A.x + A.y * A.y) * (Cc.x - B.x) + (B.x * B.x + B.y * B.y) * (A.x - Cc.x) + (Cc.x * Cc.x + Cc.y * Cc.y) * (B.x - A.x)) / d;
      return { v: [a, b, c], x: ux, y: uy, r2: (A.x - ux) * (A.x - ux) + (A.y - uy) * (A.y - uy) };
    }
    var tris = [tri(n, n + 1, n + 2)];
    for (var i = 0; i < n; i++) {
      var p = P[i], bad = [], keep = [];
      for (var k = 0; k < tris.length; k++) {
        var T = tris[k];
        if ((p.x - T.x) * (p.x - T.x) + (p.y - T.y) * (p.y - T.y) < T.r2) bad.push(T); else keep.push(T);
      }
      var cnt = {};
      bad.forEach(function (T) {
        for (var e = 0; e < 3; e++) {
          var a = T.v[e], b = T.v[(e + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a;
          cnt[key] = (cnt[key] || 0) + 1;
        }
      });
      Object.keys(cnt).forEach(function (key) {
        if (cnt[key] !== 1) return;
        var ab = key.split(','); keep.push(tri(+ab[0], +ab[1], i));
      });
      tris = keep;
    }
    var seen = {}, edges = [];
    tris.forEach(function (T) {
      for (var e = 0; e < 3; e++) {
        var a = T.v[e], b = T.v[(e + 1) % 3];
        if (a >= n || b >= n) continue;
        var key = a < b ? a + ',' + b : b + ',' + a;
        if (!seen[key]) { seen[key] = 1; edges.push(a < b ? [a, b] : [b, a]); }
      }
    });
    return edges;
  }
  function connected(n, edges, skip) {
    var adj = [], i;
    for (i = 0; i < n; i++) adj.push([]);
    for (i = 0; i < edges.length; i++) if (i !== skip) { adj[edges[i][0]].push(edges[i][1]); adj[edges[i][1]].push(edges[i][0]); }
    var seen = [true], st = [0], c = 1;
    while (st.length) { var v = st.pop(); for (var k = 0; k < adj[v].length; k++) { var w = adj[v][k]; if (!seen[w]) { seen[w] = true; c++; st.push(w); } } }
    return c === n;
  }
  function shuffle(a, r) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- levels ---------- */
  function levelParams(n, mode) {
    if (mode === 'daily') {
      var d = DAILY[Math.min(n, DAILY_LEVELS) - 1];
      return { n: n, N: d.N, pins: d.pins, ratio: 1.5 + n * 0.08, tangle: 0.9 + n * 0.15, grant: 0 };
    }
    var N = Math.min(30, 5 + Math.round((n - 1) * 1.3));
    var pins = n < 6 ? 0 : Math.min(5, 1 + Math.floor((n - 6) / 4));
    return {
      n: n, N: N, pins: pins,
      ratio: Math.min(2.05, 1.45 + (n - 1) * 0.04),          // lines per dot
      tangle: Math.min(2.4, 0.8 + (n - 1) * 0.06),           // target crossings per dot
      grant: (10 + N * 3.6) * Math.max(0.3, 1 - 0.015 * (n - 1))
    };
  }
  function parFor(P, L) {
    var m = L ? L.moved : P.N - P.pins;
    return { time: Math.round((4 + P.N * 2.4) * (1 + P.pins * 0.03)), moves: Math.max(2, Math.ceil(m * 1.25)) };
  }

  function samplePoints(N, box, d, r) {
    var pts = [];
    for (var t = 0; t < 4000 && pts.length < N; t++) {
      var x = r.range(box.x0, box.x1), y = r.range(box.y0, box.y1), ok = true;
      for (var k = 0; k < pts.length; k++) if (Math.hypot(pts[k].x - x, pts[k].y - y) < d) { ok = false; break; }
      if (ok) pts.push({ x: x, y: y });
    }
    return pts;
  }

  function genLevel(P, r) {
    var N = P.N, area = (SOLVE.x1 - SOLVE.x0) * (SOLVE.y1 - SOLVE.y0);
    var d = C(Math.sqrt(area / N) * 0.7, 40, 80);
    for (var attempt = 0; attempt < 200; attempt++) {
      var dd = attempt > 100 ? d * 0.85 : d;
      var pts = samplePoints(N, SOLVE, dd, r);
      if (pts.length < N) continue;
      var edges = delaunay(pts);
      // drop long hull edges and edges that pass close to another dot (keeps the solution clean)
      edges = edges.filter(function (e) {
        var A = pts[e[0]], B = pts[e[1]];
        if (Math.hypot(A.x - B.x, A.y - B.y) > Math.max(2.6 * dd, 120)) return false;
        for (var k = 0; k < N; k++) {
          if (k === e[0] || k === e[1]) continue;
          if (segDist(pts[k].x, pts[k].y, A.x, A.y, B.x, B.y) < 20) return false;
        }
        return true;
      });
      var deg = [], i;
      for (i = 0; i < N; i++) deg.push(0);
      edges.forEach(function (e) { deg[e[0]]++; deg[e[1]]++; });
      if (deg.some(function (v) { return v < 2; }) || !connected(N, edges, -1)) continue;
      // prune toward the target edge count, keeping every dot at degree 2+ and the web in one piece
      var target = Math.round(N * P.ratio), order = shuffle(edges.map(function (e, k) { return k; }), r);
      var live = edges.slice();
      for (var q = 0; q < order.length && live.length > target; q++) {
        var e = edges[order[q]];
        if (deg[e[0]] <= 2 || deg[e[1]] <= 2) continue;
        var idx = live.indexOf(e);
        if (!connected(N, live, idx)) continue;
        live.splice(idx, 1); deg[e[0]]--; deg[e[1]]--;
      }
      edges = live;
      if (crossings(pts, edges) !== 0) continue; // never happens with a triangulation subset; guard anyway
      var pins = shuffle(pts.map(function (p, k) { return k; }), r).slice(0, P.pins);
      var isPin = []; for (i = 0; i < N; i++) isPin.push(pins.indexOf(i) > -1);
      var sc = scramble(pts, edges, isPin, P, r);
      if (!sc) continue;
      return { N: N, solved: pts, edges: edges, pin: isPin, start: sc.pos, cross: sc.cross, layout: sc.layout, moved: sc.moved };
    }
    return null;
  }

  /* Scramble by swapping the solved spots of free dots (so the web stays evenly spread),
     plus a little jitter, until the crossing count reaches the level's target. Small webs
     sometimes use the classic ring instead. */
  function scramble(solved, edges, isPin, P, r) {
    var N = solved.length, i, free = [];
    for (i = 0; i < N; i++) if (!isPin[i]) free.push(i);
    var target = Math.max(2, Math.round(P.N * P.tangle));
    var minMoved = Math.max(2, Math.ceil(free.length * 0.45));
    function spaced(pos) {
      for (var i2 = 0; i2 < N; i2++) for (var j = i2 + 1; j < N; j++) if (Math.hypot(pos[i2].x - pos[j].x, pos[i2].y - pos[j].y) < 30) return false;
      return true;
    }
    function moved(pos) { var c = 0; for (var k = 0; k < free.length; k++) { var q = free[k]; if (Math.hypot(pos[q].x - solved[q].x, pos[q].y - solved[q].y) > 30) c++; } return c; }
    if (P.N <= 12 && r() < 0.35) {
      for (var t0 = 0; t0 < 30; t0++) {
        var pos0 = solved.map(function (p) { return { x: p.x, y: p.y }; }), order = shuffle(free.slice(), r);
        var cx = (BOX.x0 + BOX.x1) / 2, cy = (BOX.y0 + BOX.y1) / 2, rad = Math.min(BOX.x1 - BOX.x0, BOX.y1 - BOX.y0) / 2 - 10, a0 = r() * TAU;
        for (var k = 0; k < order.length; k++) {
          var an = a0 + k / order.length * TAU;
          pos0[order[k]] = { x: cx + Math.cos(an) * rad, y: cy + Math.sin(an) * rad * 1.2 };
        }
        var c0 = crossings(pos0, edges);
        if (spaced(pos0) && c0 >= target) return { pos: pos0, cross: c0, layout: 'ring', moved: moved(pos0) };
      }
    }
    for (var t = 0; t < 40; t++) {
      var pos = solved.map(function (p) { return { x: p.x, y: p.y }; }), c = 0, k;
      for (var sw = 0; sw < 400; sw++) {
        // swap a dot with one of its nearest free neighbours: a local knot, not a random mess
        var a = free[Math.floor(r() * free.length)], near = [];
        for (k = 0; k < free.length; k++) if (free[k] !== a) near.push(free[k]);
        near.sort(function (u, v) { return Math.hypot(pos[u].x - pos[a].x, pos[u].y - pos[a].y) - Math.hypot(pos[v].x - pos[a].x, pos[v].y - pos[a].y); });
        var b = near[Math.floor(r() * Math.min(near.length, 4))];
        if (b == null) continue;
        var tx = pos[a].x, ty = pos[a].y; pos[a].x = pos[b].x; pos[a].y = pos[b].y; pos[b].x = tx; pos[b].y = ty;
        c = crossings(pos, edges);
        if (c >= target && moved(pos) >= minMoved) break;
      }
      for (k = 0; k < free.length; k++) {
        var q = free[k];
        pos[q].x = C(pos[q].x + r.range(-14, 14), BOX.x0 + 4, BOX.x1 - 4);
        pos[q].y = C(pos[q].y + r.range(-14, 14), BOX.y0 + 4, BOX.y1 - 4);
      }
      c = crossings(pos, edges);
      if (c >= Math.max(1, Math.round(target * 0.8)) && moved(pos) >= Math.min(minMoved, free.length) && spaced(pos)) return { pos: pos, cross: c, layout: 'swap', moved: moved(pos) };
    }
    return null;
  }

  /* ---------- run state ---------- */
  var S = null;

  function newRun(g) {
    S = {
      level: 0, phase: 'intro', phaseT: 0, vt: 0, clock: START_BANK, totalT: 0, totalPar: 0,
      dots: [], edges: [], bad: [], prevBad: [], xpts: [], cross: 0, cross0: 1,
      moves: 0, levelT: 0, par: null, P: null, sel: -1, hover: -1, drag: null,
      kbd: { dirty: false, idle: 0, hold: 0 }, sndT: 0, tickT: 0,
      cleared: 0, underPar: 0, movesTotal: 0, freedTotal: 0, pulse: null, banner: '', bannerSub: '', bannerT: 0,
      clearInfo: null, timeupT: 0, pinsSeen: false, eflash: [], clearT: 0
    };
    if (g.mode === 'daily') for (var k = 1; k <= DAILY_LEVELS; k++) S.totalPar += parFor(levelParams(k, 'daily')).time;
    g.stat('level', 1);
    g.stat('moves', 0);
    nextLevel(g);
  }

  function nextLevel(g) {
    S.level++;
    var P = levelParams(S.level, g.mode), L = null;
    while (!L) L = genLevel(P, g.rng);
    S.P = P; S.L = L; S.par = parFor(P, L);
    S.dots = L.start.map(function (p, i) {
      return { x: p.x, y: p.y, pin: L.pin[i], sx: L.solved[i].x, sy: L.solved[i].y, wob: 0, pop: 0, delay: Math.random() * 0.25, flare: 0 };
    });
    S.edges = L.edges; S.bad = []; S.prevBad = [];
    S.cross = crossings(S.dots, S.edges, S.bad, S.xpts); S.cross0 = Math.max(1, S.cross);
    S.prevBad = S.bad.slice();
    S.moves = 0; S.levelT = 0; S.sel = -1; S.drag = null; S.kbd.dirty = false; S.pulse = null; S.clearInfo = null;
    S.eflash = S.edges.map(function () { return 0; });
    if (g.mode !== 'daily') {
      if (S.level <= FREE_LEVELS) { S.banked = 0; S.clock = START_BANK; }
      else { S.banked = Math.min(S.clock, MAX_CARRY); S.clock = S.banked + P.grant; }
    }
    S.phase = 'intro'; S.phaseT = 0;
    S.banner = 'LEVEL ' + S.level;
    S.bannerSub = P.N + ' dots' + (P.pins ? ' · ' + P.pins + ' pinned' : '');
    S.bannerT = 1.3;
    if (g.mode !== 'daily' && S.level <= FREE_LEVELS) S.bannerSub += ' · no clock yet';
    if (g.mode !== 'daily' && S.level === FREE_LEVELS + 1) {
      /* the moment the clock switches on gets its own callout */
      S.banner = 'CLOCK ON'; S.bannerSub = 'Level ' + S.level + ' · fast clears bank time'; S.bannerT = 2.4;
      TA.tone({ f: 660, d: 0.08, type: 'square', v: 0.05 }); TA.tone({ f: 880, d: 0.1, type: 'square', v: 0.05, at: 0.1 });
    }
    S.hint = S.level === 1 ? 'Drag the dots until no lines cross.'
      : (g.mode !== 'daily' && S.level === FREE_LEVELS + 1) ? 'From here the clock runs. Clear webs fast to bank time.'
      : (P.pins && !S.pinsSeen) ? 'Violet hexagons are pinned. They can\'t move.'
        : L.layout === 'ring' ? 'Pull dots out of the ring one at a time.' : 'Pink lines cross. Cyan lines are free.';
    if (P.pins) S.pinsSeen = true;
    g.stat('level', g.mode === 'daily' ? S.level + '/' + DAILY_LEVELS : S.level);
    g.stat('moves', 0);
    if (S.level > 1) TA.tone({ f: 330, f2: 660, d: 0.25, type: 'sine', v: 0.08 });
  }

  /* ---------- sound ---------- */
  function chord(level) {
    var c = CHORDS[(level - 1) % CHORDS.length], base = 261.63 * Math.pow(2, c[0] / 12);
    var iv = c[1] ? [0, 3, 7, 12, 15, 19] : [0, 4, 7, 12, 16, 19];
    iv.forEach(function (s, i) {
      var f = base * Math.pow(2, s / 12);
      TA.tone({ f: f, d: 1.7 - i * 0.08, type: 'triangle', v: 0.075, at: i * 0.045 });
      TA.tone({ f: f * 2, d: 0.9, type: 'sine', v: 0.03, at: i * 0.045 + 0.02 });
    });
    TA.tone({ f: base / 2, d: 2.0, type: 'sine', v: 0.12 });
  }
  function freedNote(k) {
    if (S.sndT > 0) return;
    S.sndT = 0.06;
    var step = C(Math.round((1 - S.cross / S.cross0) * 11), 0, 13);
    /* one rising note for each line freed by this move (up to four) */
    for (var n = 0; n < Math.min(4, k); n++) {
      TA.tone({ f: TA.note(step + n, 392), d: 0.14, type: 'triangle', v: 0.09 + Math.min(0.04, n * 0.01), at: n * 0.055 });
    }
    TA.tone({ f: TA.note(step, 784), d: 0.05, type: 'sine', v: 0.04 });
  }
  function tangleNote() {
    if (S.sndT > 0) return;
    S.sndT = 0.08;
    TA.tone({ f: 196, f2: 165, d: 0.08, type: 'triangle', v: 0.05 });
  }

  /* ---------- moving dots ---------- */
  function recount(g) {
    S.cross = crossings(S.dots, S.edges, S.bad, S.xpts);
    var freed = 0, tangled = 0;
    for (var i = 0; i < S.edges.length; i++) {
      if (S.prevBad[i] && !S.bad[i]) {
        freed++;
        S.eflash[i] = 1;
        if (freed <= 5) {
          /* every freed line gets its own small burst and a flash along it */
          var a = S.dots[S.edges[i][0]], b = S.dots[S.edges[i][1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          g.fx.burst(mx, my, COL.cyan, 7, 110, 2.2, 0.4);
          g.fx.spray(mx, my, '#ffffff', 3, Math.random() * TAU, TAU, 70, 0);
        }
      } else if (!S.prevBad[i] && S.bad[i]) tangled++;
    }
    if (freed) { S.freedTotal += freed; freedNote(freed); if (freed >= 3) g.fx.shake(2, 0.1); }
    else if (tangled) tangleNote();
    S.prevBad = S.bad.slice();
  }
  function placeDot(g, i, x, y) {
    var d = S.dots[i];
    d.x = C(x, BOX.x0, BOX.x1); d.y = C(y, BOX.y0, BOX.y1);
    recount(g);
  }
  function commitMove(g, i) {
    S.moves++; S.movesTotal++;
    g.stat('moves', S.moves);
    if (S.cross === 0) clearLevel(g, i);
  }

  function clearLevel(g, last) {
    if (S.phase !== 'play') return;
    var P = S.P, par = S.par, t = S.levelT;
    var base = 25 * P.N + 40 * P.pins;
    var tb = Math.max(0, Math.round((par.time - t) * 6));
    var mb = Math.max(0, (par.moves - S.moves) * 15);
    var under = t <= par.time && S.moves <= par.moves;
    var pts = base + tb + mb + (under ? Math.round(base * 0.5) : 0);
    S.cleared++; if (under) S.underPar++;
    g.addScore(pts);
    var d = S.dots[last] || S.dots[0];
    S.pulse = { x: d.x, y: d.y, t: 0 };
    S.clearInfo = { pts: pts, under: under, t: t, moves: S.moves, time: under };
    S.phase = 'clear'; S.phaseT = 0; S.drag = null;
    chord(S.level);
    g.buzz([20, 30, 40]);
    g.fx.flash(COL.cyan, 0.2);
    g.fx.shake(6, 0.3); g.fx.hitstop(0.07);
    g.sfx('win');
    S.clearT = 1.6;
    /* a fountain of sparks from every dot, and confetti from the panel's lower corners */
    S.dots.forEach(function (dt, k) { if (k < 24) g.fx.burst(dt.x, dt.y, k % 3 ? COL.cyan : COL.gold, 5, 150, 2.4, 0.6); });
    g.fx.spray(FIELD.x + 20, FIELD.y + FIELD.h - 10, COL.gold, 16, -Math.PI / 3, 0.7, 420, 520);
    g.fx.spray(FIELD.x + FIELD.w - 20, FIELD.y + FIELD.h - 10, COL.pink, 16, -Math.PI * 2 / 3, 0.7, 420, 520);
    S.dots.forEach(function (dt, k) { dt.flare = 1; if (k % 2 === 0) g.fx.ring(dt.x, dt.y, k % 4 ? COL.cyan : COL.gold, 34, 0.6); });
    var cx = 0, cy = 0; S.dots.forEach(function (dt) { cx += dt.x; cy += dt.y; }); cx /= S.dots.length; cy /= S.dots.length;
    g.fx.burst(d.x, d.y, COL.gold, 18, 240, 3, 0.7);
    g.fx.text(cx, cy - 10, '+' + pts, COL.gold, 30);
  }

  /* ---------- update ---------- */
  function animate(dt, idle) {
    S.vt += dt;
    if (S.sndT > 0) S.sndT -= dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    for (var i = 0; i < S.dots.length; i++) {
      var d = S.dots[i];
      d.pop = TA.ease((S.phaseT + (S.phase === 'intro' ? 0 : 1) - d.delay) / 0.45);
      if (S.phase !== 'intro' || idle) d.pop = 1;
      if (d.wob > 0) d.wob = Math.max(0, d.wob - dt * 2.5);
      if (d.flare > 0) d.flare = Math.max(0, d.flare - dt * 0.9);
    }
    if (S.pulse) S.pulse.t += dt;
    if (S.clearT > 0) S.clearT = Math.max(0, S.clearT - dt);
    for (var e = 0; e < S.eflash.length; e++) if (S.eflash[e] > 0) S.eflash[e] = Math.max(0, S.eflash[e] - dt * 2.2);
  }

  var ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
  function heldDir(g) {
    var x = 0, y = 0;
    for (var k in ARROWS) if (g.keys[k]) { x += ARROWS[k][0]; y += ARROWS[k][1]; }
    return [C(x, -1, 1), C(y, -1, 1)];
  }

  function update(g, dt) {
    animate(dt);
    S.phaseT += dt;
    if (S.phase === 'intro') {
      if (S.phaseT > 0.55) { S.phase = 'play'; S.phaseT = 0; }
    } else if (S.phase === 'play') {
      S.levelT += dt;
      if (g.mode === 'daily') S.totalT += dt;
      else if (S.level > FREE_LEVELS) {
        S.clock -= dt;
        if (S.clock < 10) {
          S.tickT -= dt;
          if (S.tickT <= 0) { S.tickT = S.clock < 5 ? 0.5 : 1; TA.tone({ f: S.clock < 5 ? 990 : 820, d: 0.04, type: 'square', v: 0.05 }); }
        }
        if (S.clock <= 0) {
          S.clock = 0; S.phase = 'timeup'; S.phaseT = 0; S.drag = null;
          g.fx.flash(COL.pink, 0.25); g.fx.shake(5, 0.3); g.sfx('miss');
          return;
        }
      }
      // keyboard: hold arrows to glide the selected dot
      var dir = heldDir(g);
      if (S.sel >= 0 && (dir[0] || dir[1])) {
        S.kbd.hold += dt; S.kbd.idle = 0;
        if (S.kbd.hold > 0.15) {
          var slow = g.keys.ShiftLeft || g.keys.ShiftRight;
          var sp = slow ? 45 : 130 + 230 * C((S.kbd.hold - 0.15) / 0.8, 0, 1);
          var len = Math.hypot(dir[0], dir[1]);
          var d = S.dots[S.sel];
          placeDot(g, S.sel, d.x + dir[0] / len * sp * dt, d.y + dir[1] / len * sp * dt);
          S.kbd.dirty = true;
        }
      } else {
        S.kbd.hold = 0;
        if (S.kbd.dirty) {
          S.kbd.idle += dt;
          if (S.kbd.idle > 0.3) { S.kbd.dirty = false; commitMove(g, S.sel); }
        }
      }
    } else if (S.phase === 'clear') {
      if (S.phaseT > 1.9) {
        if (g.mode === 'daily' && S.level >= DAILY_LEVELS) { S.phase = 'done'; endRun(g, true); }
        else nextLevel(g);
      }
    } else if (S.phase === 'timeup') {
      if (S.phaseT > 1.3) { S.phase = 'done'; endRun(g, false); }
    }
  }

  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function fmt1(s) { s = Math.max(0, s); var m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }

  function endRun(g, won) {
    if (won) {
      var beat = S.totalT <= S.totalPar;
      if (beat) { g.addScore(300); g.fx.text(W / 2, 330, 'BEAT THE CLOCK +300', COL.gold, 20); }
      g.over({
        title: 'Today\'s run complete',
        message: 'Total time ' + fmt1(S.totalT) + (beat ? ', under the ' + fmt(S.totalPar) + ' par. ' : ' against a par of ' + fmt(S.totalPar) + '. ') + 'New webs tomorrow.',
        stats: [['Time', fmt1(S.totalT)], ['Par', fmt(S.totalPar)], ['Moves', S.movesTotal], ['Under par', S.underPar + '/' + DAILY_LEVELS]],
        delay: 450
      });
    } else {
      g.over({
        title: 'Time\'s up',
        message: 'The clock ran out on level ' + S.level + '. Clear levels quickly to bank time for the bigger webs.',
        stats: [['Level', S.level], ['Cleared', S.cleared], ['Under par', S.underPar], ['Lines freed', S.freedTotal]],
        delay: 250
      });
    }
  }

  /* ---------- input ---------- */
  function screenScale() {
    var c = document.getElementById('game'), r = c && c.getBoundingClientRect();
    return r && r.width ? r.width / W : 1;
  }
  function pick(x, y) {
    var R = Math.max(26, 44 / screenScale()), best = -1, bd = 1e9, near = -1, nd = 1e9;
    for (var i = 0; i < S.dots.length; i++) {
      var d = Math.hypot(S.dots[i].x - x, S.dots[i].y - y);
      if (d < nd) { nd = d; near = i; }
      if (!S.dots[i].pin && d < bd) { bd = d; best = i; }
    }
    if (near >= 0 && S.dots[near].pin && nd < DOT_R + 10) return { pin: near };
    if (best >= 0 && bd <= R) return { i: best };
    if (near >= 0 && S.dots[near].pin && nd <= R) return { pin: near };
    return null;
  }
  function bumpPin(g, i) {
    var d = S.dots[i];
    d.wob = 1; g.sfx('miss'); g.buzz(12);
    g.fx.text(d.x, d.y - 26, 'pinned', COL.violet, 13);
  }
  function selectNext(g, back) {
    if (S.kbd.dirty) { S.kbd.dirty = false; commitMove(g, S.sel); if (S.phase !== 'play') return; }
    var n = S.dots.length, i = S.sel;
    for (var k = 0; k < n; k++) {
      i = ((i < 0 ? (back ? 0 : -1) : i) + (back ? -1 : 1) + n) % n;
      if (!S.dots[i].pin) break;
    }
    S.sel = i;
    var d = S.dots[i];
    g.fx.ring(d.x, d.y, COL.gold, 26, 0.3);
    TA.tone({ f: 740, d: 0.03, type: 'square', v: 0.04 });
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__lineLoose = function () { return S; };
    window.__lineLooseApi = {
      genLevel: genLevel, levelParams: levelParams, parFor: parFor, crossings: crossings, BOX: BOX, SOLVE: SOLVE,
      gotoLevel: function (n) { S.level = n - 1; nextLevel(TA.current); }
    };
  }

  /* ---------- drawing ---------- */
  function drawPos(d, i) {
    var x = d.x, y = d.y;
    if (S.phase === 'intro' && d.pop < 1) {
      var cx = W / 2, cy = (BOX.y0 + BOX.y1) / 2;
      x = TA.lerp(cx, x, d.pop); y = TA.lerp(cy, y, d.pop);
    }
    if (S.idleBob) { x += Math.sin(S.vt * 0.9 + i * 1.7) * 2.2; y += Math.cos(S.vt * 0.8 + i * 2.3) * 2.2; }
    if (d.wob > 0) x += Math.sin(d.wob * 40) * 4 * d.wob;
    return { x: x, y: y };
  }

  function draw(g, ctx) {
    ctx.drawImage(background(), 0, 0, W, H);
    if (!S) return;
    S.idleBob = g.state() !== 'play';
    // panel
    ctx.fillStyle = 'rgba(17,21,34,0.55)'; TA.rrect(ctx, FIELD.x, FIELD.y, FIELD.w, FIELD.h, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();

    var P = S.dots.map(drawPos), vt = S.vt, i;
    var solved = S.phase === 'clear' || (S.phase === 'done' && S.cross === 0);
    var pulseR = S.pulse ? S.pulse.t * 620 : -1;
    var dim = S.phase === 'timeup' || (S.phase === 'done' && !solved) ? 0.45 : 1;
    var pinkA = 0.75 + 0.25 * Math.sin(vt * 6);

    // lines: wide soft glow pass, then a bright core
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    for (var pass = 0; pass < 2; pass++) {
      for (i = 0; i < S.edges.length; i++) {
        var a = P[S.edges[i][0]], b = P[S.edges[i][1]];
        var bad = S.bad[i] > 0, col = bad ? COL.pink : COL.cyan, wave = 0;
        if (solved && S.pulse) {
          var md = Math.hypot((a.x + b.x) / 2 - S.pulse.x, (a.y + b.y) / 2 - S.pulse.y);
          wave = Math.exp(-Math.pow((pulseR - md) / 70, 2));
          col = wave > 0.35 ? COL.gold : COL.cyan;
        }
        var fl = S.eflash[i] || 0;
        if (fl > 0 && !bad) { col = fl > 0.5 ? '#ffffff' : COL.cyan; wave = Math.max(wave, fl * 0.8); }
        var al = (bad ? pinkA : 0.9) * dim;
        if (S.drag && !bad && (S.edges[i][0] === S.drag.i || S.edges[i][1] === S.drag.i)) al = 1;
        ctx.strokeStyle = col;
        if (pass === 0) { ctx.globalAlpha = (bad ? 0.22 : 0.16) * dim + wave * 0.35; ctx.lineWidth = 9 + wave * 8; }
        else { ctx.globalAlpha = Math.min(1, al + wave * 0.3); ctx.lineWidth = bad ? 2.6 : 2.2 + wave * 1.5; }
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    ctx.restore();

    // crossing sparks
    if (S.phase === 'play' || S.phase === 'intro' || S.idleBob) {
      for (i = 0; i < S.xpts.length; i++) {
        var xp = S.xpts[i], s = 3 + Math.sin(vt * 7 + i) * 1;
        glow(ctx, xp.x, xp.y, 12, COL.pink, 0.55 * dim);
        ctx.fillStyle = '#ffe3f1'; ctx.globalAlpha = 0.9 * dim;
        ctx.beginPath(); ctx.moveTo(xp.x, xp.y - s); ctx.lineTo(xp.x + s * 0.35, xp.y); ctx.lineTo(xp.x, xp.y + s); ctx.lineTo(xp.x - s * 0.35, xp.y); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // dot state: does it touch a crossing line?
    var hot = [];
    for (i = 0; i < S.dots.length; i++) hot.push(false);
    for (i = 0; i < S.edges.length; i++) if (S.bad[i]) { hot[S.edges[i][0]] = true; hot[S.edges[i][1]] = true; }

    for (i = 0; i < S.dots.length; i++) {
      var d = S.dots[i], p = P[i], sc = d.pop, dragged = S.drag && S.drag.i === i;
      if (sc <= 0.01) continue;
      var r = DOT_R * sc * (dragged ? 1.25 : 1);
      var ring = solved ? COL.gold : hot[i] ? COL.pink : COL.cyan;
      if (d.flare > 0) glow(ctx, p.x, p.y, 34 + d.flare * 20, COL.gold, d.flare * 0.8);
      glow(ctx, p.x, p.y, r * (dragged ? 3.4 : 2.6), d.pin ? COL.violet : ring, (dragged ? 0.7 : 0.45) * dim);
      ctx.globalAlpha = dim;
      if (d.pin) {
        ctx.fillStyle = '#1c1636';
        ctx.beginPath();
        for (var k = 0; k < 6; k++) { var an = k / 6 * TAU + Math.PI / 6; ctx[k ? 'lineTo' : 'moveTo'](p.x + Math.cos(an) * r * 1.15, p.y + Math.sin(an) * r * 1.15); }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = COL.violet; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = solved ? COL.gold : '#d9ccff';
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.32, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = COL.panel;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = ring; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.45, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if ((i === S.sel && S.phase === 'play' && !dragged) || (i === S.hover && !S.drag && S.phase === 'play' && !d.pin)) {
        ctx.save();
        ctx.strokeStyle = i === S.sel ? COL.gold : 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]); ctx.lineDashOffset = -vt * 20;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 8, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var ph = S.phase, daily = g.mode === 'daily';
    // left: level
    TA.text(ctx, 'LEVEL', 18, 18, 11, COL.dim, 'left', '800');
    TA.text(ctx, String(S.level), 18, 43, 28, '#ffffff', 'left', '800');
    if (daily) TA.text(ctx, 'of ' + DAILY_LEVELS, 18 + ctx.measureText(String(S.level)).width + 6, 47, 12, COL.dim, 'left', '700');
    // centre: crossings
    var solved = ph === 'clear' || S.cross === 0;
    TA.text(ctx, solved ? 'UNTANGLED' : 'CROSSINGS', W / 2, 18, 11, solved ? COL.green : COL.dim, 'center', '800');
    TA.text(ctx, String(S.cross), W / 2, 43, 28, solved ? COL.green : COL.pink, 'center', '800');
    // right: clock
    if (daily) {
      TA.text(ctx, 'TIME  ·  PAR ' + fmt(S.totalPar), W - 18, 18, 11, COL.dim, 'right', '800');
      var over = S.totalT > S.totalPar;
      TA.text(ctx, fmt1(S.totalT), W - 18, 43, 24, over ? '#ff9ccc' : '#ffffff', 'right', '800');
    } else {
      if (S.level <= FREE_LEVELS) {
        TA.text(ctx, 'CLOCK', W - 18, 18, 11, COL.dim, 'right', '800');
        TA.text(ctx, 'OFF', W - 18, 43, 22, COL.green, 'right', '800');
      } else {
        var low = S.clock < 10 && (ph === 'play' || ph === 'timeup');
        TA.text(ctx, 'CLOCK', W - 18, 18, 11, low ? COL.pink : COL.dim, 'right', '800');
        var pop = low ? 1 + 0.12 * Math.max(0, Math.sin(S.vt * TAU)) : 1;
        TA.text(ctx, fmt(S.clock), W - 18, 43, Math.round(26 * pop), low ? COL.pink : '#ffffff', 'right', '800');
      }
    }
    // par line
    var par = S.par, mOk = S.moves <= par.moves, tOk = S.levelT <= par.time;
    TA.text(ctx, 'Moves ' + S.moves + ' / par ' + par.moves, 18, 70, 12, mOk ? COL.ink : '#ff9ccc', 'left', '700');
    TA.text(ctx, 'Time ' + fmt(S.levelT) + ' / par ' + fmt(par.time), W - 18, 70, 12, tOk ? COL.ink : '#ff9ccc', 'right', '700');
    // progress
    var bx = 18, bw = W - 36, by = 80, fr = solved ? 1 : 1 - S.cross / S.cross0;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, 5, 2.5); ctx.fill();
    if (fr > 0) { ctx.fillStyle = solved ? COL.green : COL.cyan; TA.rrect(ctx, bx, by, Math.max(5, bw * C(fr, 0, 1)), 5, 2.5); ctx.fill(); }

    // hint
    var hint = S.hint;
    if (ph === 'clear') hint = S.clearInfo && S.clearInfo.under ? 'Under par on moves and time!' : 'Untangled! Next web coming up.';
    else if (ph === 'timeup' || (ph === 'done' && !solved)) hint = 'The clock ran out.';
    else if (ph === 'play' && S.cross > 0 && S.cross <= 2 && S.level > 1) hint = S.cross === 1 ? 'One crossing left!' : 'Two crossings left.';
    /* the kit's coach tip sits on this line on a first run and says the same */
    if (!(g.coachUp && hint === S.hint)) TA.text(ctx, hint, W / 2, 622, 12.5, ph === 'timeup' ? '#ff9ccc' : ph === 'clear' ? COL.green : COL.ink, 'center', '700');

    // banner
    if (S.bannerT > 0 && g.state() === 'play' && (ph === 'intro' || ph === 'play')) {
      var a = C(S.bannerT / 0.35, 0, 1), cy = 150;
      ctx.save(); ctx.globalAlpha = a * 0.92;
      ctx.fillStyle = 'rgba(8,10,18,0.78)'; TA.rrect(ctx, 90, cy - 30, W - 180, 60, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.banner, W / 2, cy - 8, 22, '#ffffff', 'center', '800');
      TA.text(ctx, S.bannerSub, W / 2, cy + 15, 12.5, COL.cyan, 'center', '700');
      ctx.restore();
    }
    if (ph === 'clear' && S.clearT > 0) {
      var ca = C(S.clearT / 0.4, 0, 1), age = 1.6 - S.clearT, csc = age < 0.2 ? 0.7 + 1.5 * age : 1;
      ctx.save(); ctx.globalAlpha = ca;
      ctx.translate(W / 2, 214); ctx.scale(csc, csc);
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, -140, -30, 280, 60, 18); ctx.fill();
      ctx.strokeStyle = S.clearInfo && S.clearInfo.under ? COL.green : COL.gold; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.clearInfo && S.clearInfo.under ? 'UNDER PAR!' : 'UNTANGLED!', 0, -6, 26, S.clearInfo && S.clearInfo.under ? COL.green : COL.gold, 'center', '900');
      TA.text(ctx, 'Level ' + S.level + ' clear', 0, 17, 12, '#e6ebff', 'center', '700');
      ctx.restore();
    }
    if (ph === 'timeup') {
      ctx.save(); ctx.globalAlpha = C(S.phaseT / 0.3, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; TA.rrect(ctx, 70, 300, W - 140, 64, 18); ctx.fill();
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'TIME\'S UP', W / 2, 332, 28, COL.pink, 'center', '800');
      ctx.restore();
    }
  }

  TA.run({
    slug: 'line-loose', width: W, height: H, maxScale: 1.25,
    coachAt: 'bottom',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Webs grow from 5 to 30 dots. No clock for the first 3; then each level adds time and fast clears bank it.' },
      { id: 'daily', label: "Today's run", hint: 'The same 5 webs for everyone today, against a total par time.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    onMode: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (!S) return; animate(dt, true); },
    down: function (g, p) {
      if (S.phase !== 'play' && S.phase !== 'intro') return;
      if (S.kbd.dirty) { S.kbd.dirty = false; commitMove(g, S.sel); if (S.phase !== 'play') return; }
      var hit = pick(p.x, p.y);
      if (!hit) return;
      if (hit.pin != null) { bumpPin(g, hit.pin); return; }
      var d = S.dots[hit.i];
      S.drag = { i: hit.i, ox: d.x - p.x, oy: d.y - p.y, sx: d.x, sy: d.y };
      S.sel = hit.i;
      TA.tone({ f: 520, f2: 700, d: 0.06, type: 'sine', v: 0.08 });
    },
    move: function (g, p, dx, dy, e) {
      if (S.drag) { placeDot(g, S.drag.i, p.x + S.drag.ox, p.y + S.drag.oy); return; }
      if (e && e.pointerType === 'mouse') { var h = pick(p.x, p.y); S.hover = h && h.i != null ? h.i : -1; }
    },
    up: function (g) {
      if (!S.drag) return;
      var dr = S.drag, d = S.dots[dr.i];
      S.drag = null;
      if (S.phase !== 'play' && S.phase !== 'intro') return;
      if (Math.hypot(d.x - dr.sx, d.y - dr.sy) > 3) {
        TA.tone({ f: 640, f2: 480, d: 0.05, type: 'triangle', v: 0.07 });
        if (S.phase === 'intro') { S.phase = 'play'; S.phaseT = 0; }
        commitMove(g, dr.i);
      }
    },
    key: function (g, k, e) {
      if (k === 'Tab') {
        if (e) e.preventDefault();
        if (S.phase === 'play' || S.phase === 'intro') selectNext(g, e && e.shiftKey);
        return;
      }
      if (ARROWS[k] && S.phase === 'play') {
        if (S.sel < 0) selectNext(g, false);
        var d = S.dots[S.sel], fine = g.keys.ShiftLeft || g.keys.ShiftRight ? 1 : 4;
        placeDot(g, S.sel, d.x + ARROWS[k][0] * fine, d.y + ARROWS[k][1] * fine);
        S.kbd.dirty = true; S.kbd.idle = 0;
      }
    }
  });
})();
