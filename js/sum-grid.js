/* Sum Surge: a fast number grid. Drag through touching tiles (diagonals too)
   whose numbers add up to the target, then let go to clear them. Long paths
   score length squared, every clear buys time, refills can set off chain
   clears that leave bonus tiles behind, and the clock drains faster as the
   targets grow. After every refill the board is searched so the current
   target always has at least one answer (the target is redrawn, never the
   board). Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var COLS = 6, ROWS = 7, N = COLS * ROWS, CELL = 62, TILE = 54;
  var GX = (W - COLS * CELL) / 2, GY = 162;
  var NUM = [null, '#3df5ff', '#3dbbff', '#5b8cff', '#9a6bff', '#d05cff', '#ff52c4', '#ff5277', '#ff8c42', '#ffd447'];
  var GOLD = '#ffd84a', RED = '#ff4d6d', CY = '#7df9ff', MAG = '#ff5cf0', ORANGE = '#ff8a2e', LIME = '#b8ff5c';
  var STREAK_WIN = 5, LEVEL_EVERY = 6, MAX_TIME = 30, START_TIME = 24;
  var PRIMES = { 2: 1, 3: 1, 5: 1, 7: 1 };

  /* ---------- colour + glow helpers ---------- */
  var rgbaCache = {};
  function rgba(hex, a) {
    var key = hex + a;
    if (rgbaCache[key]) return rgbaCache[key];
    var n = parseInt(hex.slice(1), 16);
    return (rgbaCache[key] = 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')');
  }
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (glowCache[color] = c);
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function tone(o) { TA.tone(o); }
  /* floating text kept inside the screen */
  function ftext(g, x, y, str, col, size) {
    var half = Math.min(W / 2 - 4, str.length * size * 0.29 + 6);
    g.fx.text(C(x, half, W - half), y, str, col, size);
  }
  /* text is the costliest thing to draw, so tile faces are cached as 3x sprites */
  var faceCache = {};
  function textSprite(str, size, color, outline) {
    var key = str + '|' + size + '|' + color;
    if (faceCache[key]) return faceCache[key];
    var R = 3, w = Math.ceil(size * (str.length > 1 ? 2.4 : 1.5)), h = Math.ceil(size * 1.5), c = document.createElement('canvas');
    c.width = w * R; c.height = h * R;
    var x = c.getContext('2d'); x.scale(R, R);
    x.font = '800 ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (outline) { x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,0.35)'; x.strokeText(str, w / 2, h / 2 + 1); }
    x.fillStyle = color; x.fillText(str, w / 2, h / 2 + 1);
    c.ww = w; c.hh = h;
    return (faceCache[key] = c);
  }
  function drawSprite(ctx, spr, x, y, s) { ctx.drawImage(spr, x - spr.ww / 2 * s, y - spr.hh / 2 * s, spr.ww * s, spr.hh * s); }
  var bgCanvas = null;
  function background() {
    if (bgCanvas) return bgCanvas;
    var R = 2, c = document.createElement('canvas'); c.width = W * R; c.height = H * R;
    var x = c.getContext('2d'); x.scale(R, R);
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#080b20'); gr.addColorStop(1, '#03040c');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(120,140,255,0.06)';
    for (var gx = 10; gx < W; gx += 26) for (var gy = 10; gy < H; gy += 26) x.fillRect(gx, gy, 1.5, 1.5);
    return (bgCanvas = c);
  }

  /* ---------- board logic (pure: works on a flat array, used by the game and the tests) ---------- */
  var WEIGHT = [0, 12, 12, 11, 11, 11, 11, 11, 10, 10], WSUM = 99, uid = 0;
  function cx(i) { return GX + (i % COLS) * CELL + CELL / 2; }
  function cyRow(r) { return GY + r * CELL + CELL / 2; }
  function cy(i) { return cyRow((i / COLS) | 0); }
  function digit(r) { var x = r() * WSUM; for (var i = 1; i < 9; i++) { x -= WEIGHT[i]; if (x < 0) return i; } return 9; }
  function tile(k, v) { return { id: ++uid, k: k, v: v, y: 0, vy: 0, wait: 0, born: 0, sel: 0, land: 0, glint: 0, bad: 0 }; }
  function isWild(t) { return t.k === 'wild'; }
  function count(B, k) { var n = 0; for (var i = 0; i < N; i++) if (B[i] && B[i].k === k) n++; return n; }
  function spawn(B, r, level) {
    var a = r(), v = digit(r);
    if (a < 0.028 && count(B, 'wild') < 2) return tile('wild', 0);
    if (a < 0.056 && level >= 2 && count(B, 'bomb') < 2) return tile('bomb', v);
    if (a < 0.1 && count(B, 'x2') < 2) return tile('x2', v);
    return tile('n', v);
  }
  function sameDigit(a, b) { return a && b && !isWild(a) && !isWild(b) && a.v === b.v; }
  function makesRun(B, i) {
    var r = (i / COLS) | 0, c = i % COLS;
    return (c >= 2 && sameDigit(B[i], B[i - 1]) && sameDigit(B[i], B[i - 2])) ||
      (r >= 2 && sameDigit(B[i], B[i - COLS]) && sameDigit(B[i], B[i - 2 * COLS]));
  }
  function newBoard(r) {
    var B = new Array(N);
    for (var i = 0; i < N; i++) { var tries = 0; do { B[i] = spawn(B, r, 1); } while (makesRun(B, i) && ++tries < 12); }
    return B;
  }
  function adjacent(a, b) {
    var ar = (a / COLS) | 0, br = (b / COLS) | 0;
    return a !== b && Math.abs(ar - br) <= 1 && Math.abs(a % COLS - b % COLS) <= 1;
  }
  /* Find a path of touching tiles (length 2+) whose numbers make T. Wild tiles
     stand for any number 1 to 9. Returns an array of cell indexes or null.
     With longest set it keeps searching (within the budget) for the longest. */
  function solve(B, T, longest, budget) {
    var used = new Uint8Array(N), path = [], nodes = 0, best = null, lim = budget || 200000, stop = false;
    function dfs(i, s, w) {
      if (++nodes > lim) { stop = true; return; }
      var n = path.length;
      if (n >= 2) {
        var rem = T - s;
        if (w ? (rem >= w && rem <= 9 * w) : rem === 0) {
          if (!best || n > best.length) best = path.slice();
          if (!longest) { stop = true; return; }
        }
      }
      var r = (i / COLS) | 0, c = i % COLS;
      for (var dr = -1; dr <= 1; dr++) {
        var nr = r + dr; if (nr < 0 || nr >= ROWS) continue;
        for (var dc = -1; dc <= 1; dc++) {
          var nc = c + dc; if ((!dr && !dc) || nc < 0 || nc >= COLS) continue;
          var j = nr * COLS + nc, t = B[j]; if (used[j] || !t) continue;
          var wi = isWild(t) ? 1 : 0, ns = s + (wi ? 0 : t.v);
          if (ns + w + wi > T) continue;
          used[j] = 1; path.push(j);
          dfs(j, ns, w + wi);
          path.pop(); used[j] = 0;
          if (stop) return;
        }
      }
    }
    for (var i = 0; i < N && !stop; i++) {
      var t = B[i]; if (!t) continue;
      var wi = isWild(t) ? 1 : 0, s0 = wi ? 0 : t.v;
      if (s0 + wi > T) continue;
      used[i] = 1; path.push(i); dfs(i, s0, wi); path.pop(); used[i] = 0;
    }
    return best;
  }
  function targetRange(level) { return [Math.min(30, 8 + level * 2), Math.min(44, 12 + level * 3)]; }
  /* Draw a target for this board: random inside the level's range, but only
     one that has an answer. Never touches the board. */
  function pickTarget(B, level, r, prev) {
    var rg = targetRange(level), lo = rg[0], hi = rg[1], list = [], T, k, p;
    for (T = lo; T <= hi; T++) if (T !== prev) list.push(T);
    for (k = list.length - 1; k > 0; k--) { var j = Math.floor(r() * (k + 1)), tmp = list[k]; list[k] = list[j]; list[j] = tmp; }
    if (prev >= lo && prev <= hi) list.push(prev);
    for (k = 0; k < list.length; k++) { p = solve(B, list[k]); if (p) return { t: list[k], path: p, rerolls: k }; }
    for (T = lo - 1; T >= 3; T--) { p = solve(B, T); if (p) return { t: T, path: p, rerolls: k + lo - T }; }
    for (T = hi + 1; T <= 60; T++) { p = solve(B, T); if (p) return { t: T, path: p, rerolls: 99 }; }
    // two touching tiles always make something
    var a = B[0], b = B[1];
    return { t: (isWild(a) ? 1 : a.v) + (isWild(b) ? 1 : b.v), path: [0, 1], rerolls: 999 };
  }
  /* bombs in a marked set blast their whole row (mark 2), which can reach more bombs */
  function expandBombs(B, mark) {
    var rows = [], grew = true;
    while (grew) {
      grew = false;
      for (var i = 0; i < N; i++) {
        var row = (i / COLS) | 0;
        if (mark[i] && B[i] && B[i].k === 'bomb' && rows.indexOf(row) < 0) {
          rows.push(row); grew = true;
          for (var c = 0; c < COLS; c++) if (!mark[row * COLS + c]) mark[row * COLS + c] = 2;
        }
      }
    }
    return rows;
  }
  function removeMarked(B, mark) {
    var out = [];
    for (var i = 0; i < N; i++) if (mark[i] && B[i]) { out.push({ i: i, t: B[i], by: mark[i] }); B[i] = null; }
    return out;
  }
  /* tiles fall, new ones fill the top; returns the new tiles with their drop gap */
  function gravity(B, r, level) {
    var fresh = [];
    for (var c = 0; c < COLS; c++) {
      var stack = [], row, k;
      for (row = ROWS - 1; row >= 0; row--) { var i = row * COLS + c; if (B[i]) stack.push(B[i]); B[i] = null; }
      for (row = ROWS - 1, k = 0; k < stack.length; row--, k++) B[row * COLS + c] = stack[k];
      var gap = ROWS - stack.length;
      for (row = gap - 1; row >= 0; row--) { var t = spawn(B, r, level); B[row * COLS + c] = t; fresh.push({ t: t, i: row * COLS + c, gap: gap }); }
    }
    return fresh;
  }
  /* straight lines of 3+ equal digits after a refill: a chain clear */
  function findRuns(B) {
    var mark = new Uint8Array(N), runs = [];
    function scan(start, step, len) {
      var k = 0;
      while (k < len) {
        var t = B[start + k * step], e = k + 1;
        if (t && !isWild(t)) while (e < len && sameDigit(t, B[start + e * step])) e++;
        if (e - k >= 3) {
          var cells = [];
          for (var q = k; q < e; q++) { cells.push(start + q * step); mark[start + q * step] = 1; }
          runs.push({ cells: cells, v: t.v });
        }
        k = e;
      }
    }
    for (var r = 0; r < ROWS; r++) scan(r * COLS, 1, COLS);
    for (var c = 0; c < COLS; c++) scan(c, COLS, ROWS);
    return runs.length ? { runs: runs, mark: mark } : null;
  }
  /* clear the runs; the middle of each run becomes a bonus tile (3: x2, 4+: wild) */
  function applyRuns(B, f) {
    var mark = f.mark, converts = [];
    for (var k = 0; k < f.runs.length; k++) {
      var run = f.runs[k], mid = run.cells[Math.floor(run.cells.length / 2)];
      if (converts.some(function (cv) { return cv.i === mid; })) continue;
      converts.push({ i: mid, kind: run.cells.length >= 4 ? 'wild' : 'x2', len: run.cells.length });
    }
    var rows = expandBombs(B, mark);
    for (k = 0; k < converts.length; k++) {
      var cv = converts[k], t = B[cv.i];
      mark[cv.i] = 0;
      if (t) { t.k = cv.kind; if (cv.kind === 'wild') t.v = 0; cv.t = t; }
    }
    return { removed: removeMarked(B, mark), converts: converts, rows: rows };
  }
  function settleInstant(B, r, level) {
    var chains = 0, f;
    while (chains < 8 && (f = findRuns(B))) { chains++; applyRuns(B, f); gravity(B, r, level); }
    return chains;
  }
  function clearInstant(B, cells, r, level) {
    var mark = new Uint8Array(N);
    for (var k = 0; k < cells.length; k++) mark[cells[k]] = 1;
    expandBombs(B, mark); removeMarked(B, mark); gravity(B, r, level);
    return settleInstant(B, r, level);
  }

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    S = {
      brng: TA.rng(Math.floor(g.rng() * 4294967296)), trng: TA.rng(Math.floor(g.rng() * 4294967296)),
      B: null, path: [], dragging: false, lastPt: null, wantStart: false,
      phase: 'resolve', res: 'fall', resT: 0, chain: 0, runs: null, intro: true, fallDelay: 0,
      target: 0, witness: null, level: 1, clears: 0, time: START_TIME, gain: 0, gainT: 0,
      streak: 0, bestStreak: 0, lastClear: -99, playT: 0, at: 0, idleT: 0, longest: 0, chainsTotal: 0,
      specialsUsed: 0, rerolls: 0, dying: [], cur: 2 * COLS + 2, kbd: false, bad: 0, badMsg: '',
      banner: '', bannerSub: '', bannerT: 0, tpop: 0, roll: 0, lastTick: 99, eq: '', eqT: 0,
      deadT: 0, overSent: false, bestShown: false, seen: {}, tip: '', tipT: 0, landSnd: 0, streakPop: 0, lvlPop: 0
    };
    S.B = newBoard(S.brng);
    for (var i = 0; i < N; i++) {
      var t = S.B[i], row = (i / COLS) | 0;
      t.y = cyRow(row) - 470; t.vy = 0; t.wait = (ROWS - 1 - row) * 0.03 + (i % COLS) * 0.012;
    }
    var pt = pickTarget(S.B, 1, S.trng, 0);
    S.target = pt.t; S.witness = pt.path;
    g.stat('target', S.target);
  }

  function drain() { return 1 + 0.09 * (S.level - 1); }
  function streakMult(n) { return 1 + 0.25 * Math.min(8, Math.max(0, n - 1)); }
  function fmtMult(m) { return 'x' + (Math.round(m * 100) / 100); }

  function evalPath() {
    var s = 0, w = 0, n = S.path.length;
    for (var i = 0; i < n; i++) { var t = S.B[S.path[i]]; if (!t) continue; if (isWild(t)) w++; else s += t.v; }
    var rem = S.target - s, ok, over, disp;
    if (w) { ok = rem >= w && rem <= 9 * w; over = rem < w; disp = ok ? String(S.target) : over ? String(s + w) : (s ? s + '+?' : '?'); }
    else { ok = rem === 0; over = rem < 0; disp = String(s); }
    if (n < 2) ok = false;
    return { s: s, w: w, n: n, ok: ok, over: over, disp: disp };
  }
  function wildValues(path, target) {
    var s = 0, w = 0, i, t, out = [];
    for (i = 0; i < path.length; i++) { t = S.B[path[i]]; if (isWild(t)) w++; else s += t.v; }
    var rem = target - s;
    for (i = 0; i < path.length; i++) {
      t = S.B[path[i]];
      if (isWild(t)) { w--; var v = Math.min(9, rem - w); out.push(v); rem -= v; } else out.push(t.v);
    }
    return out;
  }

  /* ---------- path building ---------- */
  function cellAt(x, y, rad) {
    var c = Math.floor((x - GX) / CELL), r = Math.floor((y - GY) / CELL);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return -1;
    var i = r * COLS + c;
    if (TA.dist(x, y, cx(i), cyRow(r)) > rad) return -1;
    return i;
  }
  function beginPath(g, i) {
    if (!S.B[i]) return;
    S.path = [i]; S.idleT = 0;
    onAdd(g, false, false);
  }
  function onAdd(g, wasOk, wasOver) {
    var n = S.path.length, i = S.path[n - 1], t = S.B[i], ev = evalPath();
    t.sel = 1;
    tone({ f: TA.note(Math.min(13, n + 1), 262), d: 0.1, type: 'triangle', v: 0.16 });
    if (ev.ok && !wasOk) {
      tone({ f: TA.note(Math.min(13, n + 4), 523), d: 0.18, type: 'sine', v: 0.13, at: 0.03 });
      tone({ f: TA.note(Math.min(13, n + 6), 523), d: 0.2, type: 'sine', v: 0.09, at: 0.07 });
      g.fx.burst(cx(i), cy(i), GOLD, 8, 140, 2.2, 0.35);
    } else if (ev.over && !wasOver) {
      tone({ f: 190, f2: 120, d: 0.14, type: 'square', v: 0.07 });
    } else {
      g.fx.burst(cx(i), cy(i), t.k === 'wild' ? LIME : NUM[t.v], 4, 90, 1.8, 0.3);
    }
    g.buzz(5);
  }
  function tryCell(g, i) {
    var p = S.path, n = p.length;
    if (i < 0 || !n || !S.B[i] || i === p[n - 1]) return;
    var before = evalPath();
    if (n >= 2 && i === p[n - 2]) {
      p.pop();
      tone({ f: TA.note(Math.max(0, n - 1), 262) * 0.94, d: 0.06, type: 'triangle', v: 0.09 });
      return;
    }
    if (p.indexOf(i) > -1 || !adjacent(p[n - 1], i)) return;
    p.push(i); onAdd(g, before.ok, before.over);
  }
  function cancelPath(g, feedback) {
    var ev = evalPath();
    if (feedback && S.path.length >= 2) {
      for (var k = 0; k < S.path.length; k++) { var t = S.B[S.path[k]]; if (t) t.bad = 0.35; }
      var diff = ev.w ? 0 : Math.abs(S.target - ev.s);
      S.badMsg = ev.w ? 'Not quite' : ev.over ? diff + ' too many' : diff + ' short';
      S.bad = 0.9;
      g.sfx('miss'); g.buzz(14);
    }
    S.path = []; S.dragging = false;
  }
  function finishPath(g) {
    var ev = evalPath();
    if (ev.ok) submit(g); else cancelPath(g, true);
  }

  /* ---------- clearing ---------- */
  function addDying(t, i, delay, kind, val) {
    S.dying.push({ x: cx(i), y: t.y, t: -delay, k: t.k, v: val == null ? t.v : val, col: t.k === 'wild' ? LIME : NUM[t.v], kind: kind, fired: false, step: 0 });
  }
  function initFresh(fresh) {
    for (var k = 0; k < fresh.length; k++) {
      var f = fresh[k];
      f.t.y = cy(f.i) - f.gap * CELL - 26; f.t.vy = 0; f.t.wait = (f.i % COLS) * 0.012;
    }
  }
  function submit(g) {
    var p = S.path.slice(), n = p.length, B = S.B, i, k, t;
    var vals = wildValues(p, S.target);
    S.path = []; S.dragging = false; S.bad = 0;
    var x2 = 0, nonWild = 0, allPrime = true, wilds = 0, hasBomb = false;
    for (k = 0; k < n; k++) {
      t = B[p[k]];
      if (t.k === 'x2') x2++;
      if (t.k === 'bomb') hasBomb = true;
      if (isWild(t)) wilds++; else { nonWild++; if (!PRIMES[t.v]) allPrime = false; }
      if (t.k !== 'n') S.specialsUsed++;
    }
    var up = true, down = true;
    for (k = 1; k < n; k++) { if (vals[k] !== vals[k - 1] + 1) up = false; if (vals[k] !== vals[k - 1] - 1) down = false; }
    var steps = n >= 3 && !wilds && (up || down), prime = nonWild >= 3 && allPrime;
    var tm = Math.min(8, Math.pow(2, x2));
    var quick = S.playT - S.lastClear <= STREAK_WIN;
    S.streak = quick ? S.streak + 1 : 1;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    var cm = streakMult(S.streak), bonus = 1, tags = [];
    if (prime) { bonus *= 1.5; tags.push('Prime path!'); }
    if (steps) { bonus *= 1.5; tags.push('Number steps!'); }
    var pts = Math.round(n * n * 10 * tm * cm * bonus);

    var mark = new Uint8Array(N);
    for (k = 0; k < n; k++) mark[p[k]] = 1;
    var rows = expandBombs(B, mark), extra = 0;
    for (i = 0; i < N; i++) if (mark[i] === 2 && B[i]) extra++;
    pts += extra * 25 * tm;

    // equation shown above the board for a moment
    S.eq = vals.join(' + ') + ' = ' + S.target; S.eqT = 1.3;

    // effects, in path order, each tile pops with a rising note
    var sx = 0, sy = 0;
    for (k = 0; k < n; k++) { t = B[p[k]]; addDying(t, p[k], k * 0.035, 'path', vals[k]); S.dying[S.dying.length - 1].step = k; sx += cx(p[k]); sy += t.y; }
    sx /= n; sy /= n;
    var maxDelay = (n - 1) * 0.035, blastAt = maxDelay + 0.06, bombCol = {};
    for (i = 0; i < N; i++) if (mark[i] && B[i] && B[i].k === 'bomb' && bombCol[(i / COLS) | 0] == null) bombCol[(i / COLS) | 0] = i % COLS;
    for (i = 0; i < N; i++) {
      if (mark[i] !== 2 || !B[i]) continue;
      var bc = bombCol[(i / COLS) | 0], d = blastAt + Math.abs((i % COLS) - (bc == null ? 2.5 : bc)) * 0.035;
      addDying(B[i], i, d, 'blast'); maxDelay = Math.max(maxDelay, d);
    }
    removeMarked(B, mark);
    initFresh(gravity(B, S.brng, S.level));
    S.fallDelay = Math.min(0.42, maxDelay + 0.08);

    g.addScore(pts);
    var add = Math.min(7, 0.4 + 0.6 * n) + extra * 0.1;
    S.time = Math.min(MAX_TIME, S.time + add); S.gain = add; S.gainT = 1;
    S.clears++; S.longest = Math.max(S.longest, n);
    S.lastClear = S.playT; S.idleT = 0;

    var big = n >= 6 || rows.length > 0;
    sy = C(sy, GY + 30, GY + ROWS * CELL - 110);
    ftext(g, sx, sy - 8, '+' + pts, tm > 1 || bonus > 1 ? GOLD : '#ffffff', 18 + Math.min(16, n * 2));
    var word = n >= 9 ? 'Legendary!' : n >= 8 ? 'Amazing!' : n >= 7 ? 'Superb!' : n >= 6 ? 'Great!' : n >= 5 ? 'Nice!' : '';
    var ty = sy + 16 + Math.min(16, n * 2);
    if (word) { ftext(g, sx, ty, word, CY, 16 + Math.min(10, (n - 5) * 3)); ty += 24; }
    if (tm > 1) { ftext(g, sx, ty, 'x' + tm + ' points', MAG, 15); ty += 20; }
    for (k = 0; k < tags.length; k++) { ftext(g, sx, ty, tags[k], GOLD, 15); ty += 20; }
    if (S.streak >= 2) { ftext(g, sx, ty, 'Streak ' + S.streak + '!', GOLD, 15); S.streakPop = 1; if (S.streak >= 3) g.sfx('combo', S.streak); }
    g.fx.text(W / 2, 30, '+' + add.toFixed(1) + 's', '#9dffcf', 13);
    g.buzz(big ? 30 : 10 + n * 2);
    g.sfx('coin', Math.min(9, n));
    if (big) {
      tone({ noise: true, f: 300, f2: 5200, d: 0.42, v: 0.22, hp: true });
      tone({ f: 160, f2: 820, d: 0.34, type: 'sine', v: 0.16 });
      g.fx.flash(rows.length ? ORANGE : GOLD, rows.length ? 0.28 : 0.2);
      g.fx.shake(rows.length ? 9 : 6, 0.3);
      g.fx.ring(sx, sy, GOLD, 150, 0.5);
    } else if (n >= 4) g.fx.shake(2.5, 0.12);
    if (rows.length) { g.sfx('boom'); g.fx.hitstop(0.05); }
    if (!S.bestShown && g.best > 0 && g.score > g.best) { S.bestShown = true; g.fx.text(W / 2, GY + 40, 'New best!', GOLD, 24); g.sfx('win'); }

    if (S.clears % LEVEL_EVERY === 0) {
      S.level++;
      S.banner = 'Level ' + S.level; S.bannerSub = 'Bigger targets, faster clock'; S.bannerT = 1.4; S.lvlPop = 1;
      g.sfx('power');
    }
    S.phase = 'resolve'; S.res = 'fall'; S.resT = 0; S.chain = 0;
  }

  function settled() {
    for (var i = 0; i < N; i++) { var t = S.B[i]; if (t && (t.vy !== 0 || t.wait > 0 || t.y !== cy(i))) return false; }
    return true;
  }
  function stepResolve(g, dt) {
    S.resT += dt;
    if (S.res === 'fall') {
      if (S.resT < 0.1 || S.fallDelay > 0 || !settled()) return;
      var f = S.chain < 8 ? findRuns(S.B) : null;
      if (f) {
        S.chain++; S.chainsTotal++; S.runs = f; S.res = 'glint'; S.resT = 0;
        for (var i = 0; i < N; i++) if (f.mark[i]) S.B[i].glint = 1;
        tone({ f: TA.note(Math.min(13, 4 + S.chain * 2), 523), d: 0.22, type: 'sine', v: 0.14 });
        return;
      }
      finishResolve(g);
    } else if (S.res === 'glint') {
      if (S.resT < 0.36) return;
      var info = applyRuns(S.B, S.runs), sx = 0, sy = 0, k;
      for (k = 0; k < info.removed.length; k++) {
        var rm = info.removed[k];
        addDying(rm.t, rm.i, (rm.by === 2 ? 0.08 : 0) + k * 0.02, rm.by === 2 ? 'blast' : 'chain');
        sx += cx(rm.i); sy += rm.t.y;
      }
      var nrm = Math.max(1, info.removed.length); sx /= nrm; sy /= nrm;
      for (k = 0; k < info.converts.length; k++) {
        var cv = info.converts[k];
        if (!cv.t) continue;
        cv.t.born = 1;
        g.fx.ring(cx(cv.i), cy(cv.i), cv.kind === 'wild' ? LIME : MAG, 46, 0.4);
        ftext(g, cx(cv.i), cy(cv.i) + 30, cv.kind === 'wild' ? 'Wild tile!' : 'x2 tile!', cv.kind === 'wild' ? LIME : MAG, 13);
      }
      var pts = 25 * info.removed.length * S.chain;
      g.addScore(pts);
      S.time = Math.min(MAX_TIME, S.time + 0.5); S.gain = 0.5; S.gainT = 1;
      ftext(g, sx, sy - 10, (S.chain > 1 ? 'Chain x' + S.chain : 'Chain!') + '  +' + pts, CY, 20 + S.chain * 2);
      g.sfx('combo', 2 + S.chain * 2); g.fx.shake(4 + S.chain, 0.2); g.fx.flash(CY, 0.12);
      if (info.rows.length) g.sfx('boom');
      initFresh(gravity(S.B, S.brng, S.level));
      S.fallDelay = 0.12;
      S.res = 'fall'; S.resT = 0;
    }
  }
  function finishResolve(g) {
    if (S.intro) { S.intro = false; }
    else {
      var pt = pickTarget(S.B, S.level, S.trng, S.target);
      S.target = pt.t; S.witness = pt.path;
      if (pt.rerolls > 0) S.rerolls++;
      S.roll = 0.26; S.tpop = 0;
      g.stat('target', S.target);
    }
    S.phase = 'play'; S.res = ''; S.idleT = 0;
    if (S.dragging) S.dragging = false;
  }

  function die(g) {
    S.phase = 'dead'; S.time = 0; S.deadT = 0;
    S.path = []; S.dragging = false;
    tone({ f: 520, f2: 90, d: 0.7, type: 'sawtooth', v: 0.14 });
    tone({ noise: true, f: 1400, f2: 120, d: 0.5, v: 0.16 });
    g.fx.flash(RED, 0.32); g.fx.shake(8, 0.35); g.buzz([40, 40, 80]);
  }
  function overNow(g) {
    var tip = S.longest < 4 ? 'Tip: long paths of small numbers score far more.' :
      S.specialsUsed === 0 ? 'Tip: x2, wild and bomb tiles make big scores.' :
        S.bestStreak < 3 ? 'Tip: clear within 5 seconds to build a streak.' : 'Tip: all primes or number steps like 3, 4, 5 earn a bonus.';
    g.over({
      title: "Time's up",
      message: 'You reached level ' + S.level + '. ' + tip,
      stats: [['Paths', S.clears], ['Longest', S.longest], ['Best streak', S.bestStreak]],
      delay: 300
    });
  }

  /* ---------- per frame ---------- */
  function animate(g, dt) {
    S.at += dt;
    var i, t;
    if (S.fallDelay > 0) S.fallDelay -= dt;
    S.landSnd -= dt;
    for (i = 0; i < N; i++) {
      t = S.B[i]; if (!t) continue;
      if (t.sel > 0) t.sel = Math.max(0, t.sel - dt * 6);
      if (t.land > 0) t.land = Math.max(0, t.land - dt);
      if (t.born > 0) t.born = Math.max(0, t.born - dt * 2.5);
      if (t.glint > 0 && S.res !== 'glint') t.glint = Math.max(0, t.glint - dt * 4);
      if (t.bad > 0) t.bad = Math.max(0, t.bad - dt);
      if (S.fallDelay > 0) continue;
      if (t.wait > 0) { t.wait -= dt; continue; }
      var ty = cy(i);
      if (t.y < ty || t.vy !== 0) {
        t.vy += 3200 * dt; t.y += t.vy * dt;
        if (t.y >= ty && t.vy > 0) {
          t.y = ty;
          if (t.vy > 520) {
            t.land = 0.14; t.vy = -t.vy * 0.16;
            if (S.landSnd <= 0 && S.phase !== 'dead') { tone({ noise: true, f: 700, f2: 160, d: 0.05, v: 0.06 }); S.landSnd = 0.07; }
          } else t.vy = 0;
        }
      }
    }
    for (i = S.dying.length - 1; i >= 0; i--) {
      var d = S.dying[i];
      d.t += dt;
      if (!d.fired && d.t >= 0) {
        d.fired = true;
        var col = d.kind === 'blast' ? ORANGE : d.kind === 'chain' ? CY : d.col;
        g.fx.burst(d.x, d.y, col, d.kind === 'path' ? 12 : 8, 230, 3, 0.5);
        g.fx.burst(d.x, d.y, '#ffffff', 3, 120, 2, 0.25);
        if (d.kind === 'path') tone({ f: TA.note(Math.min(13, d.step + 2), 392), d: 0.12, type: 'square', v: 0.075 });
        else if (d.kind === 'blast') tone({ noise: true, f: 900, f2: 200, d: 0.08, v: 0.08 });
        else tone({ f: TA.note(Math.min(13, 6 + S.chain), 392), d: 0.08, type: 'triangle', v: 0.07 });
      }
      if (d.t > 0.24) S.dying.splice(i, 1);
    }
    if (S.roll > 0) { S.roll -= dt; if (S.roll <= 0) { S.tpop = 1; tone({ f: 880, f2: 1320, d: 0.07, type: 'triangle', v: 0.08 }); } }
    if (S.tpop > 0) S.tpop = Math.max(0, S.tpop - dt * 3);
    if (S.gainT > 0) S.gainT = Math.max(0, S.gainT - dt * 1.6);
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.eqT > 0) S.eqT -= dt;
    if (S.bad > 0) S.bad -= dt;
    if (S.streakPop > 0) S.streakPop = Math.max(0, S.streakPop - dt * 3);
    if (S.lvlPop > 0) S.lvlPop = Math.max(0, S.lvlPop - dt * 2);
    if (S.tipT > 0) S.tipT -= dt;
  }

  function update(g, dt) {
    animate(g, dt);
    if (S.phase === 'dead') {
      S.deadT += dt;
      if (S.deadT > 1.0 && !S.overSent) { S.overSent = true; overNow(g); }
      return;
    }
    if (S.phase === 'resolve') stepResolve(g, dt);
    // the clock runs all the time, except for the opening drop and while a chain clear glints
    if (!S.intro && S.res !== 'glint') {
      S.playT += dt;
      S.time -= dt * drain();
      if (S.time < 5.5) {
        var sec = Math.ceil(S.time);
        if (sec < S.lastTick && sec > 0) { S.lastTick = sec; g.sfx('tick'); if (sec <= 3) tone({ f: 70, f2: 45, d: 0.12, type: 'sine', v: 0.3 }); }
      } else S.lastTick = 99;
      if (S.time <= 0) { die(g); return; }
    }
    if (S.phase === 'play' && !S.path.length) S.idleT += dt;
    if (S.streak > 0 && S.playT - S.lastClear > STREAK_WIN) S.streak = 0;
    if (S.phase === 'play' && S.wantStart && g.ptr.down && !S.path.length) {
      S.wantStart = false;
      var i = cellAt(g.ptr.x, g.ptr.y, 99);
      if (i > -1) { beginPath(g, i); S.dragging = true; S.lastPt = { x: g.ptr.x, y: g.ptr.y }; }
    }
    // tips for tiles the player has not met yet in this run
    var kinds = ['wild', 'x2', 'bomb'];
    for (var k = 0; k < kinds.length; k++) {
      if (!S.seen[kinds[k]] && count(S.B, kinds[k])) { S.seen[kinds[k]] = 1; S.tip = kinds[k]; S.tipT = 7; break; }
    }
  }

  /* ---------- drawing ---------- */
  var barGrad = null;
  function tileColor(t) { return isWild(t) ? 'hsl(' + Math.round((S.at * 120 + t.id * 47) % 360) + ',100%,66%)' : NUM[t.v]; }
  function drawStar(ctx, x, y, r, col) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  function tileScale(t, on) {
    var s = 1;
    if (on) s *= 1.06 + t.sel * 0.1;
    if (t.born > 0) s *= 1 + Math.sin(t.born * Math.PI) * 0.25;
    if (t.glint > 0) s *= 1 + 0.08 * Math.sin(S.at * 40);
    return s;
  }
  function drawTileBody(ctx, t, x, y, st, s, dim) {
    var col = tileColor(t), half = TILE / 2 * s, sq = t.land > 0 ? t.land / 0.14 * 0.08 : 0;
    var hw = half * (1 + sq), hh = half * (1 - sq), yy = y + half * sq;
    if (st) glow(ctx, x, yy, 48 * s, st === 2 ? GOLD : st === 3 ? RED : isWild(t) ? LIME : col, 0.55);
    if (t.glint > 0) glow(ctx, x, yy, 50, '#ffffff', 0.5 * t.glint);
    ctx.globalAlpha = dim;
    TA.rrect(ctx, x - hw, yy - hh, hw * 2, hh * 2, 12);
    ctx.fillStyle = '#0c1130'; ctx.fill();
    ctx.globalAlpha = dim * (st ? 0.5 : t.bad > 0 ? 0.35 : 0.15);
    ctx.fillStyle = t.bad > 0 ? RED : st === 2 ? GOLD : st === 3 ? RED : col; ctx.fill();
    ctx.globalAlpha = dim * 0.05; ctx.fillStyle = '#ffffff';
    TA.rrect(ctx, x - hw + 4, yy - hh + 4, hw * 2 - 8, hh * 0.42, 8); ctx.fill();
    ctx.globalAlpha = dim;
    ctx.lineWidth = st ? 3 : 2;
    ctx.strokeStyle = t.glint > 0 ? '#ffffff' : st === 2 ? GOLD : st === 3 ? RED : col;
    TA.rrect(ctx, x - hw, yy - hh, hw * 2, hh * 2, 12); ctx.stroke();
    if (t.k === 'x2' || t.k === 'bomb') {
      ctx.lineWidth = 1.5; ctx.strokeStyle = t.k === 'x2' ? MAG : ORANGE; ctx.globalAlpha = dim * 0.55;
      TA.rrect(ctx, x - hw + 4, yy - hh + 4, hw * 2 - 8, hh * 2 - 8, 9); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawTileFace(ctx, t, x, y, st, s, dim, shown) {
    var half = TILE / 2 * s, sq = t.land > 0 ? t.land / 0.14 * 0.08 : 0, yy = y + half * sq;
    ctx.globalAlpha = dim;
    if (isWild(t) && shown == null) {
      drawStar(ctx, x, yy - 2, 15 * s, st ? '#ffffff' : tileColor(t));
      drawSprite(ctx, textSprite('ANY', 8, 'rgba(255,255,255,0.75)', false), x, yy + half - 9, 1);
    } else {
      drawSprite(ctx, textSprite(String(shown != null ? shown : t.v), 28, '#ffffff', true), x, yy, s);
    }
    if (t.k === 'x2') {
      ctx.fillStyle = MAG; TA.rrect(ctx, x + half - 23, yy - half + 4, 19, 13, 6); ctx.fill();
      drawSprite(ctx, textSprite('x2', 9, '#1a0620', false), x + half - 13.5, yy - half + 10.3, 1);
    } else if (t.k === 'bomb') {
      var bx = x - half + 12, by = yy - half + 13;
      ctx.fillStyle = ORANGE; ctx.beginPath(); ctx.arc(bx, by + 1, 6.5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = ORANGE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx + 3, by - 4); ctx.quadraticCurveTo(bx + 6, by - 9, bx + 9, by - 7); ctx.stroke();
      var fl = 0.5 + 0.5 * Math.sin(S.at * 18 + t.id);
      ctx.fillStyle = 'rgba(255,240,170,' + (0.5 + fl * 0.5) + ')'; ctx.beginPath(); ctx.arc(bx + 9, by - 7, 1.6 + fl, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function pathState(ev) { return ev.ok ? 2 : ev.over ? 3 : 1; }

  function draw(g, ctx) {
    if (!S) return;
    var i, t, k;
    if (!barGrad) { barGrad = ctx.createLinearGradient(16, 0, W - 50, 0); barGrad.addColorStop(0, '#3dbbff'); barGrad.addColorStop(1, CY); }
    ctx.drawImage(background(), 0, 0, W, H);
    var ev = evalPath(), pst = S.path.length ? pathState(ev) : 0;
    var low = S.phase === 'play' && S.time < 5;
    var lowPulse = low ? 0.5 + 0.5 * Math.sin(S.at * 10) : 0;

    /* board panel */
    var bw = COLS * CELL + 14, bh = ROWS * CELL + 14, bx0 = GX - 7, by0 = GY - 7;
    glow(ctx, W / 2, GY + bh / 2, 260, pst === 2 ? '#3a3000' : '#0f1a4a', 0.6);
    TA.rrect(ctx, bx0, by0, bw, bh, 18); ctx.fillStyle = 'rgba(14,19,50,0.72)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = low ? rgba(RED, (0.25 + 0.5 * lowPulse).toFixed(2)) : 'rgba(125,249,255,0.14)'; ctx.stroke();

    ctx.save();
    TA.rrect(ctx, bx0, by0, bw, bh, 18); ctx.clip();
    var inPath = {};
    for (k = 0; k < S.path.length; k++) inPath[S.path[k]] = 1;
    var dimAt = function (i2) {
      if (S.phase !== 'dead') return 1;
      var wave = C((S.deadT * 2.2) - ((ROWS - 1 - ((i2 / COLS) | 0)) * 0.08), 0, 1);
      return 1 - wave * 0.62;
    };
    // tile bodies
    for (i = 0; i < N; i++) {
      t = S.B[i]; if (!t) continue;
      var on = inPath[i] ? pst : 0;
      var sc = tileScale(t, on);
      var ox = t.bad > 0 ? Math.sin(t.bad * 60) * 4 * (t.bad / 0.35) : 0;
      drawTileBody(ctx, t, cx(i) + ox, t.y, on, sc, dimAt(i));
    }
    // dying tiles (popping)
    for (k = 0; k < S.dying.length; k++) {
      var d = S.dying[k], dc = d.kind === 'blast' ? ORANGE : d.kind === 'chain' ? CY : GOLD;
      if (d.t < 0) {
        var fake = { k: d.k, v: d.v, id: 0, land: 0, born: 0, glint: d.kind === 'path' ? 0 : 0.6, bad: 0, sel: 0 };
        drawTileBody(ctx, fake, d.x, d.y, d.kind === 'path' ? 2 : 0, 1.08, 1);
        drawTileFace(ctx, fake, d.x, d.y, 2, 1.08, 1, d.k === 'wild' && d.kind !== 'path' ? null : d.v);
      } else {
        var q = d.t / 0.24, s2 = 1.08 + q * 0.45;
        ctx.globalAlpha = (1 - q) * (1 - q) * 0.85;
        TA.rrect(ctx, d.x - TILE / 2 * s2, d.y - TILE / 2 * s2, TILE * s2, TILE * s2, 14);
        ctx.fillStyle = q < 0.3 ? '#ffffff' : dc; ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // path line
    if (S.path.length) {
      var pc = pst === 2 ? GOLD : pst === 3 ? RED : CY;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      for (k = 0; k < S.path.length; k++) { var pi = S.path[k], py = S.B[pi] ? S.B[pi].y : cy(pi); if (k) ctx.lineTo(cx(pi), py); else ctx.moveTo(cx(pi), py); }
      ctx.strokeStyle = rgba(pc, 0.22); ctx.lineWidth = 18; ctx.stroke();
      ctx.strokeStyle = rgba(pc, 0.85); ctx.lineWidth = 5; ctx.stroke();
      if (S.dragging && g.ptr.down) {
        var last = S.path[S.path.length - 1];
        ctx.setLineDash([4, 7]); ctx.strokeStyle = rgba(pc, 0.45); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx(last), cy(last)); ctx.lineTo(g.ptr.x, g.ptr.y); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
    }
    // tile faces
    var wv = null;
    if (pst === 2 && ev.w) wv = wildValues(S.path, S.target);
    for (i = 0; i < N; i++) {
      t = S.B[i]; if (!t) continue;
      var on2 = inPath[i] ? pst : 0, sc2 = tileScale(t, on2), ox2 = t.bad > 0 ? Math.sin(t.bad * 60) * 4 * (t.bad / 0.35) : 0;
      var shown = null;
      if (wv && isWild(t) && inPath[i]) shown = wv[S.path.indexOf(i)];
      drawTileFace(ctx, t, cx(i) + ox2, t.y, on2, sc2, dimAt(i), shown);
    }
    // hint after a long pause: the first two tiles of a known answer breathe
    if (S.phase === 'play' && !S.path.length && S.idleT > 8 && S.witness) {
      var ha = 0.35 + 0.35 * Math.sin(S.at * 5);
      for (k = 0; k < Math.min(2, S.witness.length); k++) {
        var hi = S.witness[k];
        ctx.strokeStyle = 'rgba(255,255,255,' + ha.toFixed(2) + ')'; ctx.lineWidth = 2.5;
        TA.rrect(ctx, cx(hi) - TILE / 2 - 3, cy(hi) - TILE / 2 - 3, TILE + 6, TILE + 6, 14); ctx.stroke();
      }
    }
    // keyboard cursor
    if (S.kbd && S.phase !== 'dead') {
      var ca = 0.55 + 0.45 * Math.sin(S.at * 8);
      ctx.setLineDash([6, 5]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,' + ca.toFixed(2) + ')';
      TA.rrect(ctx, cx(S.cur) - TILE / 2 - 4, cy(S.cur) - TILE / 2 - 4, TILE + 8, TILE + 8, 15); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();

    drawHud(g, ctx, ev, pst, low, lowPulse);
  }

  function drawHud(g, ctx, ev, pst, low, lowPulse) {
    /* timer bar */
    var tx = 16, tw = W - 66, ty = 10, th = 14, f = C(S.time / MAX_TIME, 0, 1);
    TA.rrect(ctx, tx, ty, tw, th, 7); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.save(); TA.rrect(ctx, tx, ty, tw, th, 7); ctx.clip();
    ctx.fillStyle = low ? (lowPulse > 0.5 ? RED : '#ff9aaa') : S.time < 9 ? '#ffb347' : barGrad;
    ctx.fillRect(tx, ty, tw * f, th);
    if (S.gainT > 0 && S.phase !== 'dead') {
      var gw = tw * C(S.gain / MAX_TIME, 0, f);
      ctx.globalAlpha = S.gainT * 0.8; ctx.fillStyle = '#ffffff'; ctx.fillRect(tx + tw * f - gw, ty, gw, th); ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (low) glow(ctx, tx + tw * f, ty + th / 2, 26, RED, 0.6 * lowPulse);
    TA.text(ctx, Math.max(0, Math.ceil(S.time)) + 's', W - 16, ty + th / 2 + 1, 14, low ? (lowPulse > 0.5 ? RED : '#ffffff') : '#dfe6ff', 'right', '800');

    /* target panel */
    var pw = 132, ph = 86, px = W / 2 - pw / 2, py = 34, ok = pst === 2;
    var sc = 1 + S.tpop * 0.12;
    if (ok) glow(ctx, W / 2, py + ph / 2, 110, GOLD, 0.45);
    ctx.save(); ctx.translate(W / 2, py + ph / 2); ctx.scale(sc, sc);
    TA.rrect(ctx, -pw / 2, -ph / 2, pw, ph, 18); ctx.fillStyle = 'rgba(18,23,58,0.95)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = ok ? GOLD : pst === 3 ? rgba(RED, 0.7) : 'rgba(125,249,255,0.35)'; ctx.stroke();
    TA.text(ctx, 'TARGET', 0, -27, 11, '#8f9ad0', 'center', '800');
    var tstr = S.roll > 0 ? String(10 + Math.floor(Math.random() * 30)) : String(S.target);
    TA.text(ctx, tstr, 0, 10, 50, S.roll > 0 ? 'rgba(200,210,255,0.45)' : ok ? GOLD : '#ffffff', 'center', '800');
    ctx.restore();

    /* level, left */
    var lp = 1 + S.lvlPop * 0.2;
    TA.text(ctx, 'LEVEL', 18, 48, 11, '#8f9ad0', 'left', '800');
    ctx.save(); ctx.translate(18, 76); ctx.scale(lp, lp); TA.text(ctx, String(S.level), 0, 0, 28, '#ffffff', 'left', '800'); ctx.restore();
    var lf = (S.clears % LEVEL_EVERY) / LEVEL_EVERY;
    TA.rrect(ctx, 18, 98, 100, 5, 2.5); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    if (lf > 0) { TA.rrect(ctx, 18, 98, 100 * lf, 5, 2.5); ctx.fillStyle = CY; ctx.fill(); }
    TA.text(ctx, (LEVEL_EVERY - S.clears % LEVEL_EVERY) + ' to next', 18, 114, 10, '#6c76a8', 'left', '700');

    /* streak, right */
    var sk = S.streak >= 2 && S.phase !== 'dead';
    TA.text(ctx, 'STREAK', W - 18, 48, 11, '#8f9ad0', 'right', '800');
    var sp = 1 + S.streakPop * 0.25;
    ctx.save(); ctx.translate(W - 18, 76); ctx.scale(sp, sp);
    TA.text(ctx, sk ? fmtMult(streakMult(S.streak)) : 'x1', 0, 0, 28, sk ? GOLD : 'rgba(255,255,255,0.35)', 'right', '800');
    ctx.restore();
    var wf = S.streak > 0 && S.phase !== 'dead' ? C(1 - (S.playT - S.lastClear) / STREAK_WIN, 0, 1) : 0;
    TA.rrect(ctx, W - 118, 98, 100, 5, 2.5); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();
    if (wf > 0) { TA.rrect(ctx, W - 18 - 100 * wf, 98, 100 * wf, 5, 2.5); ctx.fillStyle = GOLD; ctx.fill(); }
    TA.text(ctx, S.streak >= 1 ? S.streak + ' in a row' : 'clear fast', W - 18, 114, 10, '#6c76a8', 'right', '700');

    /* equation line */
    var eqY = 140, eqStr = '', eqCol = '#9aa3c7';
    if (S.path.length && S.phase === 'play') {
      var parts = [], wvals = ev.ok && ev.w ? wildValues(S.path, S.target) : null;
      for (var k = 0; k < S.path.length; k++) { var t = S.B[S.path[k]]; parts.push(isWild(t) ? (wvals ? String(wvals[k]) : '?') : String(t.v)); }
      eqStr = parts.join(' + ') + ' = ' + ev.disp;
      ctx.font = '800 16px system-ui, -apple-system, Segoe UI, sans-serif';
      while (ctx.measureText(eqStr).width > W - 30 && parts.length > 2) { parts.shift(); eqStr = '… + ' + parts.join(' + ') + ' = ' + ev.disp; }
      eqCol = ev.ok ? GOLD : ev.over ? RED : '#dfe6ff';
    } else if (S.bad > 0) { eqStr = S.badMsg; eqCol = RED; }
    else if (S.eqT > 0) { eqStr = S.eq; eqCol = GOLD; ctx.globalAlpha = C(S.eqT / 0.4, 0, 1); }
    else if (S.clears === 0 && S.phase !== 'dead') { eqStr = 'Make ' + S.target + ' with touching tiles'; }
    if (eqStr) TA.text(ctx, eqStr, W / 2, eqY, 16, eqCol, 'center', '800');
    ctx.globalAlpha = 1;

    /* tip line under the board */
    var tip = '';
    if (S.tipT > 0) tip = S.tip === 'wild' ? 'Rainbow star tiles count as any number you need' : S.tip === 'x2' ? 'x2 tiles double the points for the whole path' : 'Bomb tiles clear their whole row';
    else if (S.clears === 0) tip = 'Drag through tiles that add up to the target, diagonals too';
    else if (S.clears < 3) tip = 'Longer paths score much more. Drag back to undo';
    else {
      var tips = ['Longer paths score much more', 'Clear within 5 seconds to keep your streak', 'All prime numbers, or steps like 3 4 5, earn a bonus', 'Three in a line after a refill sets off a chain'];
      tip = tips[Math.floor(S.playT / 7) % tips.length];
    }
    if (S.phase !== 'dead') TA.text(ctx, tip, W / 2, GY + ROWS * CELL + 24, 12, S.tipT > 0 ? '#e6ecff' : '#6c76a8', 'center', '700');
  }

  function drawTop(g, ctx) {
    if (!S) return;
    /* running sum next to the finger */
    if (S.path.length && S.phase === 'play') {
      var ev = evalPath(), last = S.path[S.path.length - 1], bx, by;
      if (S.dragging && g.ptr.down) {
        if (g.ptr.type === 'mouse') { bx = g.ptr.x + 40; by = g.ptr.y - 38; }
        else { bx = g.ptr.x; by = g.ptr.y - 74; }
      } else { bx = cx(last); by = cy(last) - 52; }
      bx = C(bx, 40, W - 40); by = C(by, 30, H - 26);
      var col = ev.ok ? GOLD : ev.over ? RED : CY, pw = Math.max(58, 18 + ev.disp.length * 14), ph = 40;
      var pulse = ev.ok ? 1 + 0.06 * Math.sin(S.at * 14) : 1;
      if (ev.ok) glow(ctx, bx, by, 60, GOLD, 0.6);
      ctx.save(); ctx.translate(bx, by); ctx.scale(pulse, pulse);
      TA.rrect(ctx, -pw / 2, -ph / 2, pw, ph, 20); ctx.fillStyle = 'rgba(8,10,28,0.82)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke();
      TA.text(ctx, ev.disp, 0, 1, 22, col, 'center', '800');
      ctx.restore();
    }
    /* level banner */
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.4, 0, 1) * C((1.4 - S.bannerT) / 0.12, 0, 1), s = 1 + Math.max(0, S.bannerT - 1.2) * 1.5;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(4,6,18,0.45)'; ctx.fillRect(0, GY + 150, W, 96);
      ctx.save(); ctx.translate(W / 2, GY + 186); ctx.scale(s, s); TA.text(ctx, S.banner, 0, 0, 36, CY, 'center', '800'); ctx.restore();
      TA.text(ctx, S.bannerSub, W / 2, GY + 222, 14, '#dfe6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* low time vignette */
    if (S.phase === 'play' && S.time < 5) {
      var la = (0.25 + 0.25 * Math.sin(S.at * 10)) * (1 - S.time / 5);
      ctx.save(); ctx.globalAlpha = Math.max(0, la); ctx.strokeStyle = RED; ctx.lineWidth = 14; ctx.strokeRect(0, 0, W, H); ctx.restore();
    }
    /* time out */
    if (S.phase === 'dead') {
      var da = C(S.deadT / 0.35, 0, 1);
      ctx.globalAlpha = da;
      ctx.fillStyle = 'rgba(4,6,18,0.55)'; ctx.fillRect(0, GY + 160, W, 90);
      var ds = 1 + Math.max(0, 0.3 - S.deadT) * 1.5;
      ctx.save(); ctx.translate(W / 2, GY + 205); ctx.scale(ds, ds); TA.text(ctx, "Time's up!", 0, 0, 40, RED, 'center', '800'); ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- keyboard ---------- */
  function keyMove(g, dc, dr) {
    var r = (S.cur / COLS) | 0, c = S.cur % COLS;
    r = C(r + dr, 0, ROWS - 1); c = C(c + dc, 0, COLS - 1);
    var next = r * COLS + c;
    if (next === S.cur) { tone({ f: 300, d: 0.03, type: 'square', v: 0.04 }); return; }
    S.cur = next;
    if (g.keys.Space && S.path.length && S.phase === 'play') tryCell(g, S.cur);
    else tone({ f: 1200, d: 0.02, type: 'square', v: 0.05 });
  }
  function keySpace(g) {
    if (S.phase !== 'play') return;
    var p = S.path, n = p.length, i = S.cur;
    if (!n) { beginPath(g, i); return; }
    if (i === p[n - 1]) return;
    if ((n >= 2 && i === p[n - 2]) || (p.indexOf(i) < 0 && adjacent(p[n - 1], i))) { tryCell(g, i); return; }
    beginPath(g, i);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__sumgrid = function () { return S; };
    window.__sumgrid.logic = { COLS: COLS, ROWS: ROWS, N: N, CELL: CELL, GX: GX, GY: GY, newBoard: newBoard, solve: solve, pickTarget: pickTarget, targetRange: targetRange, clearInstant: clearInstant, findRuns: findRuns, cx: cx, cy: cy, adjacent: adjacent };
  }

  TA.run({
    slug: 'sum-grid', width: W, height: H, maxScale: 1.25,
    coachAt: 0.84,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Targets keep growing and the clock keeps speeding up. How long can you last?' },
      { id: 'daily', label: "Today's run", hint: 'Everyone gets the same tiles and targets today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S) { animate(g, dt); if (S.phase === 'dead') S.deadT += dt; } },
    onResume: function (g) { if (S && S.dragging && !g.ptr.down) { S.dragging = false; S.path = []; } },
    down: function (g, p) {
      S.kbd = false;
      if (S.phase === 'resolve') { S.wantStart = true; return; }
      if (S.phase !== 'play') return;
      var i = cellAt(p.x, p.y, 99);
      if (i < 0) return;
      beginPath(g, i); S.dragging = true; S.lastPt = { x: p.x, y: p.y };
    },
    move: function (g, p) {
      if (!S.dragging || S.phase !== 'play') return;
      var a = S.lastPt || p, dist = TA.dist(a.x, a.y, p.x, p.y), steps = Math.max(1, Math.ceil(dist / 7));
      for (var k = 1; k <= steps; k++) tryCell(g, cellAt(a.x + (p.x - a.x) * k / steps, a.y + (p.y - a.y) * k / steps, 27));
      S.lastPt = { x: p.x, y: p.y };
    },
    up: function (g, p) {
      S.wantStart = false;
      if (!S.dragging) return;
      S.dragging = false;
      if (S.phase !== 'play') { S.path = []; return; }
      finishPath(g);
    },
    key: function (g, k, e) {
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'Space' || k === 'Enter' || k === 'NumpadEnter' || k === 'Backspace' || k === 'Delete' || k === 'KeyX') {
        if (e && e.preventDefault) e.preventDefault();
        if (!S.kbd) { S.kbd = true; if (S.path.length && !S.dragging) S.cur = S.path[S.path.length - 1]; if (k !== 'Space' && k !== 'Enter' && k !== 'NumpadEnter' && k !== 'Backspace') return; }
      }
      if (S.dragging) return;
      if (k === 'ArrowLeft') keyMove(g, -1, 0);
      else if (k === 'ArrowRight') keyMove(g, 1, 0);
      else if (k === 'ArrowUp') keyMove(g, 0, -1);
      else if (k === 'ArrowDown') keyMove(g, 0, 1);
      else if (k === 'Space') keySpace(g);
      else if (k === 'Enter' || k === 'NumpadEnter') { if (S.path.length && S.phase === 'play') finishPath(g); }
      else if (k === 'Backspace') {
        if (S.path.length) { S.path.pop(); tone({ f: 330, d: 0.06, type: 'triangle', v: 0.09 }); if (S.path.length) S.cur = S.path[S.path.length - 1]; }
      } else if (k === 'Delete' || k === 'KeyX') { if (S.path.length) cancelPath(g, false); }
    }
  });
})();
