/* Pipe Spin — fast pipe puzzle. Turn pipe tiles so the glowing liquid runs
   from the source into every drain before it spills. Boards are carved as a
   path tree from the source to the drains, then scrambled and padded with
   decoys, so every board has a solution. Later boards add locked tiles,
   bonus stars and two colours that must not mix. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // sides 0..3 = up, right, down, left; bit = 1 << side
  var LIQ = ['#3ef0ff', '#ff5fb8'], LIQ_HI = ['#d6fdff', '#ffd6ee'], LIQ_NAME = ['blue', 'pink'];
  var STAR = '#ffe27a', BAD = '#ff3b5c';
  var GRID_TOP = 86, GRID_H = 452, GRID_W = 376;
  var BTN = { x: 56, y: 570, w: 288, h: 54 };
  var DAILY_LEVELS = 10;

  /* glow sprites, cached per colour (radial gradients every frame are slow on phones) */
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

  function rotCW(m) { return ((m << 1) | (m >> 3)) & 15; }
  function opp(s) { return (s + 2) & 3; }
  function bits(m) { var c = 0; for (var s = 0; s < 4; s++) if (m & (1 << s)) c++; return c; }
  function shapeOf(m) {
    var b = bits(m);
    if (b === 4) return 'cross';
    if (b === 3) return 'tee';
    if (b === 1) return 'end';
    return (m === 5 || m === 10) ? 'straight' : 'corner';
  }
  function tapsTo(from, to) { var m = from; for (var k = 0; k < 4; k++) { if (m === to) return k; m = rotCW(m); } return -1; }

  /* ---------- level generation ---------- */
  var SIZES = [[5, 5], [5, 6], [6, 6], [6, 7], [6, 7], [7, 7], [7, 8]];
  function levelParams(n, r) {
    var sz = SIZES[Math.min(n - 1, SIZES.length - 1)];
    var p = { n: n, cols: sz[0], rows: sz[1] };
    if (n === 1) p.drains = [1];
    else if (n <= 4) p.drains = [2];
    else if (n === 5) p.drains = [1, 1];
    else if (n === 6) p.drains = [3];
    else if (r() < 0.55) p.drains = [n >= 10 && r() < 0.5 ? 2 : 1, n >= 13 && r() < 0.4 ? 2 : 1];
    else p.drains = [n >= 9 && r() < 0.6 ? 3 : 2];
    p.stars = n < 3 ? 0 : Math.min(3, 1 + Math.floor((n - 3) / 3));
    p.locks = n < 4 ? 0 : Math.min(7, 2 + Math.floor((n - 4) / 2));
    p.cross = n >= 6;
    p.tileTime = Math.max(0.42, 1.25 * Math.pow(0.94, n - 1));
    return p;
  }

  function walk(r, free, cols, rows, start, len) {
    for (var tries = 0; tries < 30; tries++) {
      var used = {}, path = [], cur = start, last = -1, ok = true;
      for (var k = 0; k < len; k++) {
        var opts = [], tw = 0;
        for (var s = 0; s < 4; s++) {
          var x = cur % cols + DX[s], y = Math.floor(cur / cols) + DY[s];
          if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
          var j = y * cols + x;
          if (!free[j] || used[j]) continue;
          var w = s === last ? 0.75 : 1.25;
          opts.push([j, s, w]); tw += w;
        }
        if (!opts.length) { ok = false; break; }
        var pk = r() * tw, o = opts[opts.length - 1];
        for (var q = 0; q < opts.length; q++) { pk -= opts[q][2]; if (pk <= 0) { o = opts[q]; break; } }
        used[o[0]] = true; path.push({ j: o[0], s: o[1] }); cur = o[0]; last = o[1];
      }
      if (ok) return path;
    }
    return null;
  }

  function hasFreeNb(i, free, cols, rows) {
    for (var s = 0; s < 4; s++) {
      var x = i % cols + DX[s], y = Math.floor(i / cols) + DY[s];
      if (x >= 0 && y >= 0 && x < cols && y < rows && free[y * cols + x]) return true;
    }
    return false;
  }

  function tryBuild(P, r) {
    var cols = P.cols, rows = P.rows, cells = cols * rows, i;
    var mask = [], kind = [], col = [], free = [], tree = [];
    for (i = 0; i < cells; i++) { mask.push(0); kind.push('pipe'); col.push(-1); free.push(true); tree.push(false); }
    var nSrc = P.drains.length;
    var share = cells * (0.36 + Math.min(0.12, P.n * 0.008)) / nSrc;
    function link(start, path, k) {
      var prev = start;
      for (var q = 0; q < path.length; q++) {
        var st = path[q];
        mask[prev] |= 1 << st.s; mask[st.j] |= 1 << opp(st.s);
        free[st.j] = false; tree[st.j] = true; col[st.j] = k; prev = st.j;
      }
      return prev;
    }
    for (var k = 0; k < nSrc; k++) {
      var lo = 0, hi = rows - 1;
      if (nSrc === 2) { if (k === 0) hi = (rows >> 1) - 1; else lo = rows >> 1; }
      var src = -1;
      for (var t = 0; t < 40 && src < 0; t++) {
        var c0 = r.int(0, cols - 1), r0 = r.int(lo, hi), j0 = r0 * cols + c0;
        if (free[j0] && hasFreeNb(j0, free, cols, rows)) src = j0;
      }
      if (src < 0) return null;
      kind[src] = 'src'; col[src] = k; free[src] = false; tree[src] = true;
      var nd = P.drains[k];
      var mainLen = Math.max(4, Math.round(share * (nd === 1 ? 1 : 0.55) * r.range(0.85, 1.15)));
      var path = walk(r, free, cols, rows, src, mainLen);
      if (!path) return null;
      var end = link(src, path, k);
      kind[end] = 'drain';
      for (var d = 1; d < nd; d++) {
        var cands = [];
        for (i = 0; i < cells; i++) {
          if (!tree[i] || col[i] !== k || kind[i] !== 'pipe') continue;
          var b = bits(mask[i]);
          if ((b <= 2 || (b === 3 && P.cross)) && hasFreeNb(i, free, cols, rows)) { cands.push(i); if (b === 2) cands.push(i); }
        }
        if (!cands.length) return null;
        var c = r.pick(cands);
        var bl = Math.max(2, Math.round(share * 0.45 / (nd - 1) * r.range(0.8, 1.2)));
        var bp = walk(r, free, cols, rows, c, bl);
        if (!bp) return null;
        kind[link(c, bp, k)] = 'drain';
      }
    }
    // decoys fill the rest
    var tiles = [];
    for (i = 0; i < cells; i++) {
      var m = mask[i];
      if (!tree[i]) {
        var u = r();
        m = u < 0.42 ? 3 : u < 0.72 ? 5 : u < 0.94 ? 7 : 15;
        var rr = r.int(0, 3); for (var q = 0; q < rr; q++) m = rotCW(m);
      }
      tiles.push({ kind: kind[i], mask: m, sol: tree[i] ? mask[i] : -1, col: col[i], tree: tree[i], locked: false, star: false });
    }
    // stars on the solution route (never on the first tile after a source)
    var srcAdj = {};
    for (i = 0; i < cells; i++) if (tiles[i].kind === 'src') for (var s2 = 0; s2 < 4; s2++) if (tiles[i].mask & (1 << s2)) srcAdj[i + DX[s2] + DY[s2] * cols] = true;
    var pool = [];
    for (i = 0; i < cells; i++) if (tiles[i].tree && tiles[i].kind === 'pipe' && !srcAdj[i]) pool.push(i);
    for (var sN = 0; sN < P.stars && pool.length; sN++) tiles[pool.splice(Math.floor(r() * pool.length), 1)[0]].star = true;
    // locks: half on the route (already turned the right way), half on decoys
    var treeP = [], decoyP = [];
    for (i = 0; i < cells; i++) {
      if (tiles[i].kind !== 'pipe') continue;
      if (tiles[i].tree) { if (tiles[i].mask !== 15) treeP.push(i); } else decoyP.push(i);
    }
    for (var l = 0; l < P.locks; l++) {
      var fromTree = l % 2 === 0 ? treeP : decoyP;
      if (!fromTree.length) fromTree = treeP.length ? treeP : decoyP;
      if (!fromTree.length) break;
      var li = fromTree.splice(Math.floor(r() * fromTree.length), 1)[0];
      tiles[li].locked = true;
    }
    // scramble
    var rot = [];
    for (i = 0; i < cells; i++) {
      var tl = tiles[i];
      if (tl.kind !== 'pipe' || tl.locked) continue;
      var turns = r.int(0, 3);
      for (var q2 = 0; q2 < turns; q2++) tl.mask = rotCW(tl.mask);
      if (tl.tree && tl.sol !== 15) rot.push(i);
    }
    var wrong = rot.filter(function (j) { return tiles[j].mask !== tiles[j].sol; }).length;
    var want = Math.max(Math.min(2, rot.length), Math.ceil(rot.length * 0.6));
    var right = rot.filter(function (j) { return tiles[j].mask === tiles[j].sol; });
    while (wrong < want && right.length) {
      var w = right.splice(Math.floor(r() * right.length), 1)[0];
      tiles[w].mask = rotCW(tiles[w].mask); wrong++;
    }
    var need = 0;
    for (i = 0; i < cells; i++) if (tiles[i].tree && tiles[i].kind === 'pipe') need += tapsTo(tiles[i].mask, tiles[i].sol);
    return { cols: cols, rows: rows, tiles: tiles, need: need };
  }

  function genBoard(n, seed) {
    var r = TA.rng(seed);
    var P = levelParams(n, r), b = null, tries = 0;
    while (!b && tries < 400) { b = tryBuild(P, r); tries++; }
    while (!b) { // very unlikely: fall back to fewer drains
      P.drains = P.drains.length > 1 ? [1] : [Math.max(1, P.drains[0] - 1)];
      b = tryBuild(P, r);
    }
    b.params = P; b.tries = tries;
    b.tileTime = P.tileTime;
    b.countdown = C(4.5 + b.need * 0.6 * Math.pow(0.965, n - 1), n <= 3 ? 12 : 7, 16);
    return b;
  }

  function hintFor(n, P) {
    if (n === 1) return 'Tap pipes to turn them. Link the source to the drain.';
    if (n === 2) return 'Two drains now. The flow splits at a T pipe.';
    if (n === 3) return 'Send the flow through the star for bonus points.';
    if (n === 4) return 'Pipes with rivets are locked and cannot turn.';
    if (n === 5) return 'Two colours! Keep blue and pink apart.';
    if (P.drains.length > 1) return 'Keep blue and pink apart. Fill every drain.';
    return P.drains[0] === 2 ? 'Fill both drains.' : 'Fill all ' + P.drains[0] + ' drains.';
  }

  /* ---------- run state ---------- */
  var S;

  function newRun(g) {
    S = {
      level: 0, seedBase: Math.floor(g.rng() * 4294967296),
      streak: 0, bestStreak: 0, tilesTotal: 0, starsTotal: 0, clears: 0,
      cur: 0, kbd: false, hover: -1, vt: 0, btnBump: 0, fillSnd: 0, warnSnd: 0
    };
    g.stat('level', 1);
    nextLevel(g);
  }

  function nextLevel(g) {
    S.level++;
    g.stat('level', S.level);
    var b = genBoard(S.level, (S.seedBase + S.level * 7919) >>> 0);
    S.board = b;
    S.cols = b.cols; S.rows = b.rows;
    S.ts = Math.floor(Math.min(GRID_W / b.cols, GRID_H / b.rows, 70));
    S.ox = Math.round((W - b.cols * S.ts) / 2);
    S.oy = Math.round(GRID_TOP + (GRID_H - b.rows * S.ts) / 2);
    S.tiles = b.tiles.map(function (t, i) {
      return { kind: t.kind, mask: t.mask, col: t.col, locked: t.locked, star: t.star, starGot: false, fill: null, va: 0, vv: 0, bump: 0, deny: 0, pop: 0, delay: ((i % b.cols) + Math.floor(i / b.cols)) * 0.028, doneT: 0, warn: 0 };
    });
    S.drains = 0; S.drainsFilled = 0; S.starsHere = 0; S.starsGot = 0;
    for (var i = 0; i < S.tiles.length; i++) { if (S.tiles[i].kind === 'drain') S.drains++; if (S.tiles[i].star) S.starsHere++; }
    S.twin = b.params.drains.length > 1;
    S.tileTime = b.tileTime;
    S.countdown = b.countdown; S.countT = b.countdown;
    S.phase = 'intro'; S.phaseT = 0; S.introT = 0;
    S.filling = []; S.rush = false; S.early = false; S.earlyBonus = 0; S.levelPts = 0; S.tilesHere = 0;
    S.fail = null; S.warns = []; S.lastTick = 99;
    S.hint = hintFor(S.level, b.params);
    S.banner = 'LEVEL ' + S.level; S.bannerSub = S.level === 1 ? '' : b.cols + ' by ' + b.rows; S.bannerT = 0.95;
    if (S.cur >= S.tiles.length) S.cur = 0;
    if (g.state() === 'play') g.sfx('power');
  }

  function tileXY(i) { return { x: S.ox + (i % S.cols + 0.5) * S.ts, y: S.oy + (Math.floor(i / S.cols) + 0.5) * S.ts }; }
  function tileAt(x, y) {
    var c = Math.floor((x - S.ox) / S.ts), r = Math.floor((y - S.oy) / S.ts);
    if (c < 0 || r < 0 || c >= S.cols || r >= S.rows) return -1;
    return r * S.cols + c;
  }
  function nbOf(i, s) {
    var x = i % S.cols + DX[s], y = Math.floor(i / S.cols) + DY[s];
    if (x < 0 || y < 0 || x >= S.cols || y >= S.rows) return -1;
    return y * S.cols + x;
  }
  function inBtn(x, y) { return x >= BTN.x - 6 && x <= BTN.x + BTN.w + 6 && y >= BTN.y - 6 && y <= BTN.y + BTN.h + 6; }

  /* ---------- sound ---------- */
  function sndRotate() {
    TA.tone({ f: 620, f2: 1050, d: 0.05, type: 'triangle', v: 0.13 });
    TA.tone({ noise: true, f: 3500, d: 0.03, v: 0.07, hp: true });
  }
  function sndFill(step) {
    if (S.fillSnd > 0) return;
    S.fillSnd = 0.05;
    var f = TA.note(Math.min(13, step), 262);
    TA.tone({ f: f, f2: f * 1.3, d: 0.08, type: 'sine', v: 0.11 });
  }
  function sndChord(k) {
    var base = k === 1 ? 440 : 392;
    [0, 2, 3, 5].forEach(function (s, i) {
      TA.tone({ f: TA.note(s, base), d: 0.55, type: 'triangle', v: 0.1, at: i * 0.025 });
      TA.tone({ f: TA.note(s, base) * 2, d: 0.3, type: 'sine', v: 0.05, at: 0.04 + i * 0.025 });
    });
  }
  function sndSplash() {
    TA.tone({ noise: true, f: 1600, f2: 180, d: 0.6, v: 0.34 });
    TA.tone({ f: 180, f2: 50, d: 0.45, type: 'sawtooth', v: 0.18 });
  }

  /* floating text kept inside the world so it never clips at the edges */
  function ftext(g, x, y, str, color, size) {
    var half = String(str).length * size * 0.33 + 6;
    g.fx.text(C(x, half, W - half), Math.max(size, y), str, color, size);
  }

  /* ---------- actions ---------- */
  function rotate(g, i, ccw) {
    if (i < 0 || S.phase === 'clear' || S.phase === 'spill' || S.phase === 'done') return;
    var t = S.tiles[i];
    if (t.kind !== 'pipe' || t.locked || t.fill) {
      t.deny = 0.3; g.sfx('miss');
      return;
    }
    if (ccw) { t.mask = rotCW(rotCW(rotCW(t.mask))); t.va += Math.PI / 2; }
    else { t.mask = rotCW(t.mask); t.va -= Math.PI / 2; }
    if (Math.abs(t.va) > Math.PI) t.va = (t.va > 0 ? 1 : -1) * Math.PI;
    t.bump = 1;
    sndRotate(); g.buzz(5);
  }

  function pressButton(g) {
    if (S.phase === 'count' || S.phase === 'intro') { S.btnBump = 1; startFlow(g, true); }
    else if (S.phase === 'flow') {
      S.rush = !S.rush; S.btnBump = 1;
      g.sfx(S.rush ? 'dash' : 'click');
    }
  }

  function startFlow(g, early) {
    if (S.phase !== 'count' && S.phase !== 'intro') return;
    if (early) {
      var rem = Math.max(1, Math.ceil(S.countT));
      /* the early bonus is only a promise: it is paid when the flow
         reaches every drain, and lost if it spills */
      S.early = true; S.earlyBonus = rem * 25;
      ftext(g, W / 2, BTN.y - 46, 'EARLY +' + S.earlyBonus + ' if it flows', STAR, 18);
      g.fx.burst(W / 2, BTN.y + BTN.h / 2, STAR, 16, 220);
    }
    S.phase = 'flow'; S.phaseT = 0;
    for (var i = 0; i < S.tiles.length; i++) {
      var t = S.tiles[i];
      if (t.kind === 'src') {
        t.fill = { col: t.col, entry: -1, p: 0, done: false };
        S.filling.push(i);
        var c = tileXY(i);
        g.fx.ring(c.x, c.y, LIQ[t.col], S.ts, 0.4);
      }
    }
    g.sfx('whoosh');
    TA.tone({ f: 200, f2: 420, d: 0.25, type: 'sine', v: 0.16 });
  }

  function failAt(g, i, s, reason) {
    var t = S.tiles[i], c = tileXY(i), h = S.ts / 2;
    var x = c.x + (s >= 0 ? DX[s] * h : 0), y = c.y + (s >= 0 ? DY[s] * h : 0);
    var col = t.fill ? t.fill.col : t.col;
    S.phase = 'spill'; S.phaseT = 0; S.rush = false;
    S.fail = { i: i, s: s, reason: reason, x: x, y: y, col: col < 0 ? 0 : col, t: 0 };
    var lc = LIQ[S.fail.col];
    var ang = s >= 0 ? Math.atan2(DY[s], DX[s]) : -Math.PI / 2;
    g.fx.spray(x, y, lc, 40, ang, 1.6, 320, 520);
    g.fx.burst(x, y, reason === 'mix' ? '#ffffff' : lc, 24, 260, 3.5);
    if (reason === 'mix') g.fx.burst(x, y, LIQ[1 - S.fail.col], 24, 260, 3.5);
    g.fx.shake(10, 0.4); g.fx.flash(BAD, 0.3); g.fx.hitstop(0.08);
    sndSplash(); g.sfx('hurt'); g.buzz([40, 30, 80]);
    S.streak = 0;
  }

  function collectStar(g, i) {
    var t = S.tiles[i], c = tileXY(i);
    t.starGot = true; S.starsGot++; S.starsTotal++;
    g.addScore(100); S.levelPts += 100;
    ftext(g, c.x, c.y - 14, '+100', STAR, 20);
    g.fx.burst(c.x, c.y, STAR, 18, 240, 3);
    g.fx.ring(c.x, c.y, STAR, S.ts * 0.9, 0.35);
    g.sfx('coin', 6);
  }

  function complete(g, i) {
    var t = S.tiles[i], c = tileXY(i);
    t.doneT = 0.001;
    if (t.kind !== 'src') {
      var pts = S.rush ? 20 : 10;
      g.addScore(pts); S.levelPts += pts; S.tilesHere++; S.tilesTotal++;
      if (t.kind !== 'drain') ftext(g, c.x, c.y - 8, '+' + pts, S.rush ? '#ffd6ee' : '#c8f6ff', 12);
      sndFill(Math.floor(S.tilesHere / 2));
    }
    if (t.kind === 'drain') {
      S.drainsFilled++;
      sndChord(t.col);
      g.fx.ring(c.x, c.y, LIQ[t.col], S.ts * 1.3, 0.5);
      g.fx.burst(c.x, c.y, LIQ[t.col], 26, 260, 3);
      g.fx.burst(c.x, c.y, '#ffffff', 8, 160, 2);
      g.addScore(50); S.levelPts += 50;
      ftext(g, c.x, c.y - 24, 'DRAIN +50', LIQ_HI[t.col], 16);
      g.fx.shake(3, 0.12); g.buzz(15);
      return true;
    }
    for (var s = 0; s < 4; s++) {
      if (!(t.mask & (1 << s)) || s === t.fill.entry) continue;
      var j = nbOf(i, s);
      if (j < 0) { failAt(g, i, s, 'spill'); return false; }
      var nb = S.tiles[j];
      if (!(nb.mask & (1 << opp(s)))) { failAt(g, i, s, 'spill'); return false; }
      if (nb.fill) { if (nb.fill.col !== t.fill.col) { failAt(g, i, s, 'mix'); return false; } continue; }
      if (nb.kind === 'drain' && nb.col !== t.fill.col) { failAt(g, i, s, 'mix'); return false; }
      nb.fill = { col: t.fill.col, entry: opp(s), p: 0, done: false };
      nb.va = 0; nb.vv = 0;
      S.filling.push(j);
    }
    return true;
  }

  function wouldFail(i, s) {
    var t = S.tiles[i], j = nbOf(i, s);
    if (j < 0) return true;
    var nb = S.tiles[j];
    if (!(nb.mask & (1 << opp(s)))) return true;
    if (nb.fill && nb.fill.col !== t.fill.col) return true;
    if (nb.kind === 'drain' && nb.col !== t.fill.col) return true;
    return false;
  }

  function finishLevel(g) {
    if (S.drainsFilled < S.drains) {
      for (var i = 0; i < S.tiles.length; i++) if (S.tiles[i].kind === 'drain' && !S.tiles[i].fill) { failAt(g, i, -1, 'dry'); return; }
    }
    if (S.early && S.earlyBonus > 0) {
      g.addScore(S.earlyBonus); S.levelPts += S.earlyBonus;
      ftext(g, W / 2, BTN.y - 46, 'EARLY +' + S.earlyBonus, STAR, 20);
      g.fx.burst(W / 2, BTN.y + BTN.h / 2, STAR, 16, 220);
    }
    var perfect = S.early && S.starsGot === S.starsHere;
    if (perfect) { S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else S.streak = 0;
    var mult = Math.min(5, 1 + S.streak);
    var bonus = (150 + 30 * S.level) * mult;
    g.addScore(bonus); S.levelPts += bonus;
    S.clears++;
    S.phase = 'clear'; S.phaseT = 0; S.rush = false;
    S.banner = perfect ? 'PERFECT' : 'LEVEL CLEAR';
    S.bannerSub = '+' + bonus + (mult > 1 ? '  (x' + mult + ' streak)' : '');
    S.bannerT = 1.8;
    S.clearPerfect = perfect;
    g.sfx('win'); if (perfect) g.sfx('combo', S.streak + 3);
    g.fx.flash(perfect ? STAR : '#7df9ff', 0.22);
    for (var k = 0; k < S.tiles.length; k++) {
      var t = S.tiles[k];
      if (t.kind === 'drain') { var c = tileXY(k); g.fx.spray(c.x, c.y, LIQ[t.col], 20, -Math.PI / 2, 1.4, 340, 420); g.fx.spray(c.x, c.y, STAR, 10, -Math.PI / 2, 1.2, 300, 420); }
    }
  }

  /* ---------- update ---------- */
  function animate(dt) {
    S.vt += dt;
    if (S.btnBump > 0) S.btnBump = Math.max(0, S.btnBump - dt * 5);
    if (S.fillSnd > 0) S.fillSnd -= dt;
    var steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
    for (var i = 0; i < S.tiles.length; i++) {
      var t = S.tiles[i];
      if (t.va !== 0 || t.vv !== 0) {
        for (var k = 0; k < steps; k++) { t.vv += (-900 * t.va - 34 * t.vv) * h; t.va += t.vv * h; }
        if (Math.abs(t.va) < 0.002 && Math.abs(t.vv) < 0.02) { t.va = 0; t.vv = 0; }
      }
      if (t.bump > 0) t.bump = Math.max(0, t.bump - dt * 6);
      if (t.deny > 0) t.deny = Math.max(0, t.deny - dt);
      if (t.doneT > 0) t.doneT += dt;
      t.pop = TA.ease((S.introT - t.delay) / 0.32);
    }
    if (S.fail) S.fail.t += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
  }

  function update(g, dt) {
    animate(dt);
    S.phaseT += dt;
    S.introT += dt;
    if (S.phase === 'intro') {
      if (S.phaseT > 0.9) { S.phase = 'count'; S.phaseT = 0; }
    } else if (S.phase === 'count') {
      S.countT -= dt;
      var whole = Math.ceil(S.countT);
      if (whole < S.lastTick && whole <= 3 && whole >= 1) { g.sfx('tick'); TA.tone({ f: 880, d: 0.05, type: 'square', v: 0.06 }); }
      S.lastTick = whole;
      if (S.countT <= 0) { S.countT = 0; startFlow(g, false); }
    } else if (S.phase === 'flow') {
      var sp = dt / S.tileTime * (S.rush ? 4 : 1);
      var list = S.filling.slice();
      S.filling.length = 0;
      var keep = [];
      for (var q = 0; q < list.length; q++) {
        var i = list[q], t = S.tiles[i], f = t.fill;
        f.p += sp * (t.kind === 'src' ? 2 : 1);
        if (t.star && !t.starGot && f.p >= 0.5) collectStar(g, i);
        if (f.p >= 1) {
          f.p = 1; f.done = true;
          if (!complete(g, i)) return;
        } else keep.push(i);
      }
      S.filling = keep.concat(S.filling);
      // warnings for exits that would spill
      S.warns.length = 0;
      for (var w = 0; w < S.filling.length; w++) {
        var wi = S.filling[w], wt = S.tiles[wi];
        if (wt.kind === 'drain') continue;
        for (var s = 0; s < 4; s++) if ((wt.mask & (1 << s)) && s !== wt.fill.entry && wouldFail(wi, s)) S.warns.push({ i: wi, s: s, urgent: wt.fill.p > 0.6 });
      }
      if (S.warns.length) {
        S.warnSnd -= dt;
        if (S.warnSnd <= 0) { S.warnSnd = 0.45; TA.tone({ f: 520, f2: 440, d: 0.06, type: 'square', v: 0.05 }); }
      } else S.warnSnd = 0;
      if (!S.filling.length && S.phase === 'flow') finishLevel(g);
    } else if (S.phase === 'clear') {
      if (S.phaseT > 1.9) {
        if (g.mode === 'daily' && S.level >= DAILY_LEVELS) { S.phase = 'done'; endRun(g, true); }
        else nextLevel(g);
      }
    } else if (S.phase === 'spill') {
      var F = S.fail;
      if (F && F.reason !== 'dry' && F.t < 0.9 && Math.random() < 0.7) {
        var ang = F.s >= 0 ? Math.atan2(DY[F.s], DX[F.s]) : -Math.PI / 2;
        g.fx.spray(F.x, F.y, LIQ[F.col], 2, ang, 1.2, 200, 500);
      }
      if (S.phaseT > 1.35) { S.phase = 'done'; endRun(g, false); }
    }
  }

  function endRun(g, won) {
    var F = S.fail;
    var msg = won ? 'You cleared all ' + DAILY_LEVELS + ' of today\'s boards. Come back tomorrow for new ones.'
      : !F ? '' : F.reason === 'mix' ? 'The colours mixed on level ' + S.level + '.'
        : F.reason === 'dry' ? 'A drain stayed dry on level ' + S.level + '.'
          : 'The flow spilled on level ' + S.level + '.';
    g.over({
      title: won ? 'Today\'s run complete' : 'Spilled!',
      message: msg,
      stats: [['Level', S.level], ['Tiles filled', S.tilesTotal], ['Stars', S.starsTotal], ['Best streak', S.bestStreak]],
      delay: 250
    });
  }

  /* ---------- drawing ---------- */
  function armPath(ctx, s, h, f0, f1) {
    ctx.moveTo(DX[s] * h * f0, DY[s] * h * f0);
    ctx.lineTo(DX[s] * h * f1, DY[s] * h * f1);
  }
  function cornerSides(m) { var a = -1, b = -1; for (var s = 0; s < 4; s++) if (m & (1 << s)) { if (a < 0) a = s; else b = s; } return [a, b]; }
  function arcPath(ctx, h, e, o, p) {
    var cx = (DX[e] + DX[o]) * h, cy = (DY[e] + DY[o]) * h;
    var a0 = Math.atan2(-DY[o], -DX[o]), a1 = Math.atan2(-DY[e], -DX[e]);
    var d = a1 - a0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    ctx.moveTo(cx + Math.cos(a0) * h, cy + Math.sin(a0) * h);
    ctx.arc(cx, cy, h, a0, a0 + d * p, d < 0);
  }
  function shapePath(ctx, m, h) {
    var sh = shapeOf(m);
    if (sh === 'corner') { var cs = cornerSides(m); arcPath(ctx, h, cs[0], cs[1], 1); return; }
    for (var s = 0; s < 4; s++) if (m & (1 << s)) armPath(ctx, s, h, 0, 1);
  }

  function liquidPath(ctx, t, h) {
    var f = t.fill, m = t.mask, p = f.done ? 1 : f.p, s;
    if (t.kind === 'src') { for (s = 0; s < 4; s++) if (m & (1 << s)) armPath(ctx, s, h, 0, p); return; }
    if (t.kind === 'drain') { armPath(ctx, f.entry, h, 1, 1 - p); return; }
    if (shapeOf(m) === 'corner') { var cs = cornerSides(m), o = cs[0] === f.entry ? cs[1] : cs[0]; arcPath(ctx, h, f.entry, o, p); return; }
    var a = Math.min(1, p * 2), first = true;
    armPath(ctx, f.entry, h, 1, 1 - a);
    if (p > 0.5) {
      var b = (p - 0.5) * 2;
      for (s = 0; s < 4; s++) {
        if (!(m & (1 << s)) || s === f.entry) continue;
        if (first) { ctx.lineTo(DX[s] * h * b, DY[s] * h * b); first = false; } // one joined stroke through the centre
        else armPath(ctx, s, h, 0, b);
      }
    }
  }
  function headPoints(t, h) {
    var f = t.fill, m = t.mask, p = f.p, out = [], s;
    if (f.done) return out;
    if (t.kind === 'src') { for (s = 0; s < 4; s++) if (m & (1 << s)) out.push([DX[s] * h * p, DY[s] * h * p]); return out; }
    if (t.kind === 'drain') return [[DX[f.entry] * h * (1 - p), DY[f.entry] * h * (1 - p)]];
    if (shapeOf(m) === 'corner') {
      var cs = cornerSides(m), o = cs[0] === f.entry ? cs[1] : cs[0];
      var cx = (DX[f.entry] + DX[o]) * h, cy = (DY[f.entry] + DY[o]) * h;
      var a0 = Math.atan2(-DY[o], -DX[o]), a1 = Math.atan2(-DY[f.entry], -DX[f.entry]);
      var d = a1 - a0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      return [[cx + Math.cos(a0 + d * p) * h, cy + Math.sin(a0 + d * p) * h]];
    }
    if (p <= 0.5) return [[DX[f.entry] * h * (1 - p * 2), DY[f.entry] * h * (1 - p * 2)]];
    var b = (p - 0.5) * 2;
    for (s = 0; s < 4; s++) if ((m & (1 << s)) && s !== f.entry) out.push([DX[s] * h * b, DY[s] * h * b]);
    return out;
  }

  function starPath(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = rot + k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  var bgCanvas = null;
  function drawBg(ctx) {
    if (!bgCanvas) {
      bgCanvas = document.createElement('canvas'); bgCanvas.width = W * 2; bgCanvas.height = H * 2;
      var bx = bgCanvas.getContext('2d'); bx.scale(2, 2); paintBg(bx);
    }
    ctx.drawImage(bgCanvas, 0, 0, W, H);
  }
  function paintBg(ctx) {
    ctx.fillStyle = '#060818'; ctx.fillRect(0, 0, W, H);
    var gr = ctx.createRadialGradient(W / 2, 310, 30, W / 2, 310, 380);
    gr.addColorStop(0, 'rgba(40,60,160,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(90,120,255,0.06)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x <= W; x += 32) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
    for (var y = 0; y <= H; y += 32) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.stroke();
  }

  function tileTransform(ctx, t, c) {
    var sc = t.pop * (1 + 0.09 * Math.sin(t.bump * Math.PI));
    var shx = t.deny > 0 ? Math.sin(t.deny * 60) * 3 * (t.deny / 0.3) : 0;
    ctx.translate(c.x + shx, c.y);
    if (sc !== 1) ctx.scale(sc, sc);
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(ctx);
    var ts = S.ts, h = ts / 2, i, t, c, vt = S.vt;
    // board frame
    ctx.save();
    ctx.strokeStyle = 'rgba(125,160,255,0.28)'; ctx.lineWidth = 2;
    TA.rrect(ctx, S.ox - 7, S.oy - 7, S.cols * ts + 14, S.rows * ts + 14, 14); ctx.stroke();
    ctx.fillStyle = 'rgba(8,11,30,0.9)'; ctx.fill();
    ctx.restore();

    var rim = Math.round(ts * 0.44), chan = Math.round(ts * 0.36), groove = Math.round(ts * 0.17);
    // pass 1: tile backs and pipe bodies
    for (i = 0; i < S.tiles.length; i++) {
      t = S.tiles[i]; c = tileXY(i);
      if (t.pop <= 0.01) continue;
      ctx.save();
      tileTransform(ctx, t, c);
      var lockedish = t.locked || t.kind !== 'pipe';
      ctx.fillStyle = t.locked ? '#171c3d' : t.kind !== 'pipe' ? '#10153a' : '#0d1232';
      TA.rrect(ctx, -h + 2, -h + 2, ts - 4, ts - 4, Math.max(6, ts * 0.14)); ctx.fill();
      if (t.fill && t.fill.done) {
        ctx.fillStyle = t.fill.col ? 'rgba(255,95,184,0.10)' : 'rgba(62,240,255,0.09)'; ctx.fill();
      }
      if (i === S.hover && !t.fill && t.kind === 'pipe' && !t.locked && (S.phase === 'count' || S.phase === 'flow' || S.phase === 'intro')) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
      }
      ctx.strokeStyle = t.locked ? 'rgba(190,200,235,0.22)' : 'rgba(120,140,255,0.13)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (t.locked) {
        ctx.fillStyle = 'rgba(205,214,245,0.75)';
        var rv = h - Math.max(6, ts * 0.12);
        for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc((k & 1 ? 1 : -1) * rv, (k & 2 ? 1 : -1) * rv, Math.max(2, ts * 0.04), 0, TAU); ctx.fill(); }
      }
      if (t.va) ctx.rotate(t.va);
      ctx.lineCap = 'butt';
      var rimCol = t.kind !== 'pipe' ? LIQ[t.col] : lockedish ? '#7d86ad' : '#5a6fd6';
      ctx.globalAlpha = t.kind !== 'pipe' ? 0.75 : 1;
      ctx.strokeStyle = rimCol; ctx.lineWidth = rim;
      ctx.beginPath(); shapePath(ctx, t.mask, h); ctx.stroke();
      ctx.globalAlpha = 1;
      var junction = shapeOf(t.mask) === 'tee' || shapeOf(t.mask) === 'cross';
      ctx.strokeStyle = lockedish ? '#262c4f' : '#1e2860'; ctx.lineWidth = chan;
      ctx.beginPath(); shapePath(ctx, t.mask, h); ctx.stroke();
      if (junction) { ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(0, 0, chan / 2, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = '#070a1d'; ctx.lineWidth = groove;
      ctx.beginPath(); shapePath(ctx, t.mask, h); ctx.stroke();
      if (junction) { ctx.fillStyle = '#070a1d'; ctx.beginPath(); ctx.arc(0, 0, groove / 2, 0, TAU); ctx.fill(); }
      if (t.kind === 'src' || t.kind === 'drain') {
        var R = h * (t.kind === 'src' ? 0.56 : 0.5);
        ctx.fillStyle = '#070a1d'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
        ctx.strokeStyle = LIQ[t.col]; ctx.lineWidth = Math.max(2.5, ts * 0.06);
        if (t.kind === 'drain' && !(t.fill && t.fill.done)) { ctx.setLineDash([ts * 0.1, ts * 0.07]); ctx.lineDashOffset = -vt * 12; }
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // pass 2: liquid, icons
    ctx.save();
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    for (i = 0; i < S.tiles.length; i++) {
      t = S.tiles[i]; c = tileXY(i);
      if (t.pop <= 0.01) continue;
      ctx.save();
      tileTransform(ctx, t, c);
      var lc = t.col >= 0 ? LIQ[t.col] : LIQ[0];
      if (t.fill) {
        lc = LIQ[t.fill.col];
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = lc; ctx.globalAlpha = 0.22; ctx.lineWidth = ts * 0.4;
        ctx.beginPath(); liquidPath(ctx, t, h); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineWidth = ts * 0.19;
        ctx.beginPath(); liquidPath(ctx, t, h); ctx.stroke();
        ctx.strokeStyle = LIQ_HI[t.fill.col]; ctx.globalAlpha = 0.55; ctx.lineWidth = ts * 0.06;
        ctx.setLineDash([ts * 0.1, ts * 0.2]); ctx.lineDashOffset = -vt * ts * 1.4;
        ctx.beginPath(); liquidPath(ctx, t, h); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        var hp = headPoints(t, h);
        for (var q = 0; q < hp.length; q++) {
          glow(ctx, hp[q][0], hp[q][1], ts * 0.36, lc, 0.7);
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hp[q][0], hp[q][1], ts * 0.07, 0, TAU); ctx.fill();
        }
        if (S.phase === 'clear' && t.fill.done) {
          var wave = Math.sin(S.phaseT * 9 - ((i % S.cols) + Math.floor(i / S.cols)) * 0.8);
          if (wave > 0) { ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = wave * 0.45; ctx.lineWidth = ts * 0.12; ctx.beginPath(); liquidPath(ctx, t, h); ctx.stroke(); ctx.globalAlpha = 1; }
        }
        if (t.doneT > 0 && t.doneT < 0.35) {
          ctx.globalAlpha = 1 - t.doneT / 0.35;
          ctx.fillStyle = lc; TA.rrect(ctx, -h + 2, -h + 2, ts - 4, ts - 4, ts * 0.14); ctx.globalAlpha *= 0.25; ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      if (t.kind === 'src') {
        var pulse = 0.5 + 0.5 * Math.sin(vt * 5);
        var full = !!t.fill;
        glow(ctx, 0, 0, h * (full ? 1.1 : 0.85 + pulse * 0.15), lc, full ? 0.75 : 0.45);
        ctx.fillStyle = lc; ctx.globalAlpha = full ? 1 : 0.55 + 0.35 * pulse;
        ctx.beginPath(); ctx.arc(0, 0, h * 0.36, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-h * 0.1, -h * 0.1, h * 0.1, 0, TAU); ctx.fill();
        if (!full && (S.phase === 'count' || S.phase === 'intro')) {
          var fr = C(S.countT / S.countdown, 0, 1);
          ctx.strokeStyle = S.countT < 3 ? '#ffffff' : 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(2.5, ts * 0.06);
          ctx.beginPath(); ctx.arc(0, 0, h * 0.78, -Math.PI / 2, -Math.PI / 2 + TAU * fr); ctx.stroke();
        }
      } else if (t.kind === 'drain') {
        var filled = t.fill && t.fill.done;
        if (filled) {
          var k2 = Math.min(1, t.doneT * 3);
          glow(ctx, 0, 0, h * (1 + 0.1 * Math.sin(vt * 4)), lc, 0.7);
          ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(0, 0, h * 0.42 * k2, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-h * 0.18, 0); ctx.lineTo(-h * 0.04, h * 0.14); ctx.lineTo(h * 0.2, -h * 0.14); ctx.stroke();
        } else {
          ctx.strokeStyle = lc; ctx.lineWidth = Math.max(2, ts * 0.05); ctx.globalAlpha = 0.85;
          var bob = Math.sin(vt * 4) * h * 0.05;
          ctx.beginPath(); ctx.moveTo(-h * 0.16, -h * 0.08 + bob); ctx.lineTo(0, h * 0.1 + bob); ctx.lineTo(h * 0.16, -h * 0.08 + bob); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      if (t.star && !t.starGot) {
        var sp = 1 + 0.12 * Math.sin(vt * 6 + i);
        glow(ctx, 0, 0, h * 0.75, STAR, 0.5);
        ctx.fillStyle = STAR; starPath(ctx, 0, 0, h * 0.32 * sp, vt * 0.8); ctx.fill();
        ctx.strokeStyle = '#2a1e00'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // warnings: exits of filling pipes that would spill
    for (i = 0; i < S.warns.length; i++) {
      var wn = S.warns[i]; c = tileXY(wn.i);
      var ex = c.x + DX[wn.s] * h, ey = c.y + DY[wn.s] * h;
      var a = 0.5 + 0.5 * Math.sin(vt * (wn.urgent ? 22 : 12));
      glow(ctx, ex, ey, ts * 0.45, BAD, 0.5 + 0.4 * a);
      var j = nbOf(wn.i, wn.s);
      if (j >= 0) {
        var nc = tileXY(j);
        ctx.strokeStyle = 'rgba(255,59,92,' + (0.35 + 0.5 * a) + ')'; ctx.lineWidth = 3;
        TA.rrect(ctx, nc.x - h + 3, nc.y - h + 3, ts - 6, ts - 6, ts * 0.14); ctx.stroke();
      }
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.atan2(DY[wn.s], DX[wn.s]));
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.6 + 0.4 * a;
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // dry drain marker
    if (S.fail && S.fail.reason === 'dry') {
      c = tileXY(S.fail.i);
      ctx.strokeStyle = BAD; ctx.lineWidth = 3; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(vt * 14);
      ctx.beginPath(); ctx.arc(c.x, c.y, h * (0.8 + 0.1 * Math.sin(vt * 7)), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // puddle
    if (S.fail && S.fail.reason !== 'dry') {
      var F = S.fail, grow = TA.ease(F.t / 0.9), col = LIQ[F.col];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, F.x, F.y, ts * (0.6 + grow * 0.9), col, 0.7);
      ctx.fillStyle = col; ctx.globalAlpha = 0.75;
      ctx.beginPath();
      for (var b = 0; b <= 18; b++) {
        var an = b / 18 * TAU, rr = ts * 0.42 * grow * (1 + 0.18 * Math.sin(an * 3 + vt * 5) + 0.1 * Math.sin(an * 5 - vt * 3));
        if (b) ctx.lineTo(F.x + Math.cos(an) * rr, F.y + Math.sin(an) * rr); else ctx.moveTo(F.x + Math.cos(an) * rr, F.y + Math.sin(an) * rr);
      }
      ctx.fill();
      if (F.reason === 'mix') { ctx.fillStyle = LIQ[1 - F.col]; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(F.x + 4, F.y + 3, ts * 0.25 * grow, 0, TAU); ctx.fill(); }
      ctx.restore();
    }

    // keyboard cursor
    if (S.kbd && S.phase !== 'done') {
      c = tileXY(S.cur);
      var pa = 0.6 + 0.4 * Math.sin(vt * 7);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,' + pa + ')'; ctx.lineWidth = 3;
      TA.rrect(ctx, c.x - h + 1, c.y - h + 1, ts - 2, ts - 2, ts * 0.16); ctx.stroke();
      ctx.restore();
    }
  }

  function drawButton(ctx) {
    var ph = S.phase, label, sub, fill, txt, stroke, on = true;
    if (ph === 'intro' || ph === 'count') {
      label = 'FLOW NOW'; sub = '+' + Math.max(1, Math.ceil(S.countT)) * 25 + ' early bonus';
      fill = '#3ef0ff'; txt = '#04131a'; stroke = null;
    } else if (ph === 'flow') {
      if (S.rush) { label = 'RUSHING'; sub = 'double points, tap to slow'; fill = '#ff5fb8'; txt = '#25041a'; }
      else { label = 'RUSH'; sub = 'speed up for double points'; fill = 'rgba(255,95,184,0.12)'; txt = '#ffd6ee'; stroke = '#ff5fb8'; }
    } else { on = false; label = ph === 'clear' ? 'NICE!' : S.fail ? 'SPILLED' : 'FLOW NOW'; sub = ''; fill = 'rgba(255,255,255,0.05)'; txt = '#6a7299'; stroke = 'rgba(255,255,255,0.12)'; }
    var sc = 1 + 0.06 * Math.sin(S.btnBump * Math.PI);
    var pulse = (ph === 'count' && S.countT < 3) ? 0.5 + 0.5 * Math.sin(S.vt * 10) : 0;
    ctx.save();
    ctx.translate(BTN.x + BTN.w / 2, BTN.y + BTN.h / 2); ctx.scale(sc, sc);
    if (on && (ph !== 'flow' || S.rush)) glow(ctx, 0, 0, BTN.w * 0.55, fill, 0.18 + pulse * 0.15);
    ctx.fillStyle = fill; TA.rrect(ctx, -BTN.w / 2, -BTN.h / 2, BTN.w, BTN.h, 16); ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
    TA.text(ctx, label, 0, sub ? -7 : 0, 19, txt, 'center', '800');
    if (sub) { ctx.globalAlpha = 0.8; TA.text(ctx, sub, 0, 14, 11, txt, 'center', '700'); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var vt = S.vt;
    // header
    TA.text(ctx, 'LEVEL', 18, 20, 11, '#8a93c2', 'left', '800');
    TA.text(ctx, String(S.level), 18, 44, 28, '#ffffff', 'left', '800');
    if (g.mode === 'daily') TA.text(ctx, 'of ' + DAILY_LEVELS, 18 + ctx.measureText(String(S.level)).width + 6, 48, 12, '#8a93c2', 'left', '700');
    var ph = S.phase;
    if (ph === 'intro' || ph === 'count') {
      var n = Math.max(1, Math.ceil(S.countT)), urgent = S.countT < 3;
      TA.text(ctx, 'FLOW IN', W / 2, 18, 11, '#8a93c2', 'center', '800');
      var pop = urgent ? 1 + 0.25 * Math.max(0, (S.countT % 1) - 0.6) / 0.4 : 1;
      TA.text(ctx, String(n), W / 2, 44, Math.round(30 * pop), urgent ? '#ff8aa0' : '#ffffff', 'center', '800');
    } else if (ph === 'flow') {
      TA.text(ctx, S.rush ? 'RUSHING  ·  DRAINS' : 'DRAINS FILLED', W / 2, 18, 11, S.rush ? '#ff8fcf' : '#8a93c2', 'center', '800');
      TA.text(ctx, S.drainsFilled + ' / ' + S.drains, W / 2, 44, 26, '#ffffff', 'center', '800');
    } else if (ph === 'clear') {
      TA.text(ctx, 'CLEAR', W / 2, 18, 11, '#7dffb8', 'center', '800');
      TA.text(ctx, S.drainsFilled + ' / ' + S.drains, W / 2, 44, 26, '#7dffb8', 'center', '800');
    }
    // right side: stars and streak
    var ry = 20;
    if (S.starsHere) {
      ctx.fillStyle = STAR; starPath(ctx, W - 66, ry, 7, 0); ctx.fill();
      TA.text(ctx, S.starsGot + ' / ' + S.starsHere, W - 16, ry, 14, STAR, 'right', '800');
      ry += 24;
    }
    if (S.streak > 0) {
      TA.text(ctx, 'Perfect streak ' + S.streak, W - 16, ry + (S.starsHere ? 0 : 6), 12.5, STAR, 'right', '800');
      TA.text(ctx, 'next one x' + Math.min(5, 2 + S.streak), W - 16, ry + (S.starsHere ? 16 : 22), 10.5, '#b9a75a', 'right', '700');
    } else if (S.twin && !S.starsHere) TA.text(ctx, 'Two colours', W - 16, 40, 12, '#8a93c2', 'right', '700');
    // progress bar
    var bx = 16, bw = W - 32, by = 66;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, 5, 2.5); ctx.fill();
    var fr = 0, bc = '#ffffff';
    if (ph === 'intro' || ph === 'count') { fr = S.countT / S.countdown; bc = S.countT < 3 ? '#ff8aa0' : '#ffffff'; }
    else if (ph === 'flow' || ph === 'clear') { fr = S.drains ? S.drainsFilled / S.drains : 0; bc = ph === 'clear' ? '#7dffb8' : LIQ[0]; }
    if (fr > 0) { ctx.fillStyle = bc; TA.rrect(ctx, bx, by, Math.max(5, bw * C(fr, 0, 1)), 5, 2.5); ctx.fill(); }

    // hint line
    var hint = ph === 'flow' ? (S.warns.length ? 'Quick! Turn the red tile before the flow gets there.' : 'Keep fixing pipes ahead of the flow.') : ph === 'clear' ? '' : S.hint;
    if ((ph === 'spill' || ph === 'done') && S.fail) hint = S.fail.reason === 'mix' ? 'The colours mixed!' : S.fail.reason === 'dry' ? 'A drain stayed dry!' : 'Spilled!';
    /* on a first run the kit's coach tip sits on this line and says the same */
    if (hint && !(g.coachUp && hint === S.hint)) TA.text(ctx, hint, W / 2, 553, 12.5, ph === 'spill' || ph === 'done' || (ph === 'flow' && S.warns.length) ? '#ff8aa0' : '#aab3dd', 'center', '700');
    drawButton(ctx);

    // banner
    if (S.bannerT > 0 && g.state() === 'play' && (ph === 'intro' || ph === 'count' || ph === 'clear')) {
      var a = C(S.bannerT / 0.3, 0, 1), sc = 1 + Math.max(0, S.bannerT - (ph === 'clear' ? 1.6 : 0.75)) * 1.5;
      ctx.save(); ctx.globalAlpha = a;
      var cy = S.oy + S.rows * S.ts / 2;
      ctx.fillStyle = 'rgba(4,6,18,0.72)'; TA.rrect(ctx, 40, cy - 46, W - 80, S.bannerSub ? 92 : 70, 18); ctx.fill();
      ctx.strokeStyle = ph === 'clear' ? (S.clearPerfect ? STAR : '#7dffb8') : 'rgba(125,249,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.translate(W / 2, cy - 12); ctx.scale(sc, sc);
      TA.text(ctx, S.banner, 0, 0, 30, ph === 'clear' ? (S.clearPerfect ? STAR : '#7dffb8') : '#ffffff', 'center', '800');
      ctx.restore();
      if (S.bannerSub) { ctx.globalAlpha = a; TA.text(ctx, S.bannerSub, W / 2, cy + 24, 15, '#c9d6ff', 'center', '800'); ctx.globalAlpha = 1; }
    }
    void vt;
  }

  /* ---------- input ---------- */
  function moveCursor(dx, dy) {
    var x = C(S.cur % S.cols + dx, 0, S.cols - 1), y = C(Math.floor(S.cur / S.cols) + dy, 0, S.rows - 1);
    S.cur = y * S.cols + x; S.kbd = true;
    TA.tone({ f: 1100, d: 0.02, type: 'square', v: 0.04 });
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__pipe = function () { return S; };
    window.__pipeApi = { gotoLevel: function (n) { S.level = n - 1; nextLevel(TA.current); }, genBoard: genBoard, levelParams: levelParams, tileXY: tileXY, rotCW: rotCW, BTN: BTN, DX: DX, DY: DY };
  }

  TA.run({
    slug: 'pipe-spin', width: W, height: H, maxScale: 1.25,
    coach: 'Phone: tap a pipe to turn it. Mouse: click a pipe to turn it. Keys: arrows, Space.',
    coachAt: 0.864,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Boards grow and the flow speeds up. One spill ends the run.' },
      { id: 'daily', label: "Today's run", hint: 'The same 10 boards for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 47,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (!S) return; S.introT += dt; animate(dt); },
    down: function (g, p, e) {
      if (inBtn(p.x, p.y)) { pressButton(g); return; }
      var i = tileAt(p.x, p.y);
      if (i < 0) return;
      if (e.pointerType !== 'mouse' || !S.kbd) S.kbd = false;
      S.cur = i;
      rotate(g, i, e.button === 2);
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') { S.hover = tileAt(p.x, p.y); if (Math.abs(dx) + Math.abs(dy) > 2) S.kbd = false; }
    },
    key: function (g, k) {
      if (k === 'ArrowLeft' || k === 'KeyA') moveCursor(-1, 0);
      else if (k === 'ArrowRight' || k === 'KeyD') moveCursor(1, 0);
      else if (k === 'ArrowUp' || k === 'KeyW') moveCursor(0, -1);
      else if (k === 'ArrowDown' || k === 'KeyS') moveCursor(0, 1);
      else if (k === 'Space' || k === 'KeyZ' || k === 'KeyJ') { S.kbd = true; rotate(g, S.cur, false); }
      else if (k === 'KeyX' || k === 'KeyK') { S.kbd = true; rotate(g, S.cur, true); }
      else if (k === 'KeyF' || k === 'Enter' || k === 'NumpadEnter') pressButton(g);
    }
  });
})();
