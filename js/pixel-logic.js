/* Lumigrid — picture logic puzzles in neon. Number clues on every row and
   column give the lengths of the lit runs in that line, in order; light the
   right cells (tap, or drag along a line) and a little hand-drawn neon picture
   appears. Five chapters grow from 5x5 to 10x10, colours arrive in chapter 4,
   and a final 12x12 picture opens the gallery; endless encore glyphs follow.
   Three hearts per run: a wrong cell costs one, a hint costs one, and perfect
   pictures build a streak multiplier and give a heart back.
   Every puzzle, hand-made or generated, is proved solvable by line logic alone
   (the solver below), so it has exactly one answer and never needs a guess.
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, C = TA.clamp;
/*CORE-START*/
  /* ---------- puzzle core: clues, a line solver, a whole-grid solver, a generator ----------
     A cell's possible values are a bitmask: bit 0 = empty, bit k = colour k.
     The line solver finds, for every cell of one row or column, every value it can
     still take in some placement of the clue's runs that fits what is known. Repeating
     it over all rows and columns until nothing changes is "line logic". A puzzle is only
     used when line logic alone fills in every cell, which proves it has exactly one
     solution and that nobody ever has to guess. */
  var CORE = (function () {
    function cluesOf(line) {
      var out = [], i = 0, n = line.length;
      while (i < n) {
        var v = line[i];
        if (!v) { i++; continue; }
        var j = i; while (j < n && line[j] === v) j++;
        out.push({ n: j - i, c: v }); i = j;
      }
      return out;
    }
    /* clue: [{n,c}], cells: array of masks. Returns new masks, or null when no placement fits. */
    function solveLine(clue, cells) {
      var n = cells.length, m = clue.length, i, j, k;
      /* bad[c][i] = count of cells in [0,i) that cannot be colour c */
      var cols = {}, bad = {};
      for (j = 0; j < m; j++) cols[clue[j].c] = 1;
      for (var c in cols) {
        var bc = new Int16Array(n + 1), bit = 1 << c;
        for (i = 0; i < n; i++) bc[i + 1] = bc[i] + ((cells[i] & bit) ? 0 : 1);
        bad[c] = bc;
      }
      var fits = function (s, jj) { var L = clue[jj].n; if (s + L > n) return false; var b = bad[clue[jj].c]; return b[s + L] - b[s] === 0; };
      var canE = function (ii) { return (cells[ii] & 1) !== 0; };
      var sameAsPrev = function (jj) { return jj > 0 && clue[jj - 1].c === clue[jj].c; };
      /* backward: G[t][i*(m+1)+j] = can finish from cell i, block j, state t (0: after empty/start, 1: right after a block) */
      var S = m + 1, G0 = new Uint8Array((n + 1) * S), G1 = new Uint8Array((n + 1) * S);
      G0[n * S + m] = 1; G1[n * S + m] = 1;
      for (i = n - 1; i >= 0; i--) {
        for (j = m; j >= 0; j--) {
          var viaE = canE(i) && G0[(i + 1) * S + j];
          var viaB = j < m && fits(i, j) && G1[(i + clue[j].n) * S + j + 1];
          G0[i * S + j] = (viaE || viaB) ? 1 : 0;
          G1[i * S + j] = (viaE || (viaB && !sameAsPrev(j))) ? 1 : 0;
        }
      }
      if (!G0[0 * S + 0]) return null;
      /* forward over reachable states, marking values used by complete paths */
      var F0 = new Uint8Array((n + 1) * S), F1 = new Uint8Array((n + 1) * S);
      F0[0] = 1;
      var out = new Int32Array(n), diff = {};
      for (var cc in cols) diff[cc] = new Int16Array(n + 1);
      for (i = 0; i < n; i++) {
        for (j = 0; j <= m; j++) {
          var f0 = F0[i * S + j], f1 = F1[i * S + j];
          if (!f0 && !f1) continue;
          if (canE(i) && G0[(i + 1) * S + j]) { F0[(i + 1) * S + j] = 1; out[i] |= 1; }
          if (j < m && fits(i, j) && G1[(i + clue[j].n) * S + j + 1] && (f0 || (f1 && !sameAsPrev(j)))) {
            F1[(i + clue[j].n) * S + j + 1] = 1;
            var d = diff[clue[j].c]; d[i]++; d[i + clue[j].n]--;
          }
        }
      }
      for (var c2 in diff) { var run = 0, dd = diff[c2], b2 = 1 << c2; for (i = 0; i < n; i++) { run += dd[i]; if (run > 0) out[i] |= b2; } }
      for (i = 0; i < n; i++) { out[i] &= cells[i]; if (!out[i]) return null; }
      return Array.prototype.slice.call(out);
    }

    function single(mask) { return mask && !(mask & (mask - 1)); }
    function valOf(mask) { var v = 0; while (mask > 1) { mask >>= 1; v++; } return v; }
    /* grid (rows of colour numbers, 0 = empty) -> a puzzle with row and column clues */
    function make(grid, name) {
      var h = grid.length, w = grid[0].length, rows = [], cols = [], x, y, used = {}, all = 1, colors = [], filled = 0;
      for (y = 0; y < h; y++) rows.push(cluesOf(grid[y]));
      for (x = 0; x < w; x++) { var col = []; for (y = 0; y < h; y++) col.push(grid[y][x]); cols.push(cluesOf(col)); }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var v = grid[y][x]; if (v) { filled++; if (!used[v]) { used[v] = 1; colors.push(v); all |= 1 << v; } } }
      colors.sort(function (a, b) { return a - b; });
      return { w: w, h: h, grid: grid, rows: rows, cols: cols, name: name || '', colors: colors, all: all, filled: filled };
    }
    function getLine(st, P, isRow, k) { var a = [], i; if (isRow) for (i = 0; i < P.w; i++) a.push(st[k * P.w + i]); else for (i = 0; i < P.h; i++) a.push(st[i * P.w + k]); return a; }
    function setLine(st, P, isRow, k, vals) { var i, ch = 0; for (i = 0; i < vals.length; i++) { var idx = isRow ? k * P.w + i : i * P.w + k; if (st[idx] !== vals[i]) { st[idx] = vals[i]; ch++; } } return ch; }
    /* full line-logic solve from a state (array of masks). Returns {ok, done, passes, state} */
    function solve(P, start) {
      var st = start ? start.slice() : [], i, all = P.all;
      if (!start) for (i = 0; i < P.w * P.h; i++) st.push(all);
      var dirtyR = [], dirtyC = [], passes = 0, changed = true;
      for (i = 0; i < P.h; i++) dirtyR[i] = 1; for (i = 0; i < P.w; i++) dirtyC[i] = 1;
      while (changed) {
        changed = false; passes++;
        for (var pass = 0; pass < 2; pass++) {
          var isRow = pass === 0, cnt = isRow ? P.h : P.w, dirty = isRow ? dirtyR : dirtyC;
          for (var k = 0; k < cnt; k++) {
            if (!dirty[k]) continue; dirty[k] = 0;
            var before = getLine(st, P, isRow, k), res = solveLine(isRow ? P.rows[k] : P.cols[k], before);
            if (!res) return { ok: false, done: false, passes: passes, state: st };
            for (var q = 0; q < res.length; q++) if (res[q] !== before[q]) { changed = true; if (isRow) dirtyC[q] = 1; else dirtyR[q] = 1; }
            setLine(st, P, isRow, k, res);
          }
        }
        if (passes > 400) break;
      }
      var done = true; for (i = 0; i < st.length; i++) if (!single(st[i])) { done = false; break; }
      return { ok: true, done: done, passes: passes, state: st };
    }
    /* does line logic alone fill the whole grid, matching the picture? */
    function check(P) {
      var r = solve(P);
      if (!r.ok || !r.done) return { ok: false, passes: r.passes, left: r.state.filter(function (m) { return !single(m); }).length };
      for (var y = 0; y < P.h; y++) for (var x = 0; x < P.w; x++) if (valOf(r.state[y * P.w + x]) !== P.grid[y][x]) return { ok: false, mismatch: true };
      return { ok: true, passes: r.passes };
    }
    /* best single-line hint from a player's known state: the line where line logic
       learns the most cells right now (ties: the shortest clue work). */
    function bestLine(P, st) {
      var best = null;
      for (var pass = 0; pass < 2; pass++) {
        var isRow = pass === 0, cnt = isRow ? P.h : P.w;
        for (var k = 0; k < cnt; k++) {
          var before = getLine(st, P, isRow, k), res = solveLine(isRow ? P.rows[k] : P.cols[k], before);
          if (!res) continue;
          var gain = 0;
          for (var q = 0; q < res.length; q++) if (single(res[q]) && !single(before[q])) gain++;
          if (gain && (!best || gain > best.gain)) best = { isRow: isRow, k: k, gain: gain, res: res };
        }
      }
      return best;
    }
    /* ---- generator: mirror-symmetric little glyphs, kept only when line logic solves them ---- */
    function gen(r, w, h, pal, density, maxR, maxC) {
      var nc = pal.length, pick1 = function () { return pal[Math.floor(r() * nc)]; };
      for (var tries = 0; tries < 400; tries++) {
        var grid = [], x, y, half = Math.ceil(w / 2);
        for (y = 0; y < h; y++) { grid.push([]); for (x = 0; x < w; x++) grid[y].push(0); }
        /* seeded blobs give shapes rather than static */
        var blobs = 2 + Math.floor(r() * 3);
        for (var b = 0; b < blobs; b++) {
          var cx = r() * half, cy = r() * h, rx = 1 + r() * half * 0.7, ry = 1 + r() * h * 0.35, col = pick1();
          for (y = 0; y < h; y++) for (x = 0; x < half; x++) {
            var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
            if (dx * dx + dy * dy < 1) grid[y][x] = col;
          }
        }
        for (y = 0; y < h; y++) for (x = 0; x < half; x++) if (r() < 0.12) grid[y][x] = grid[y][x] ? 0 : pick1();
        for (y = 0; y < h; y++) for (x = 0; x < half; x++) grid[y][w - 1 - x] = grid[y][x];
        var filled = 0;
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (grid[y][x]) filled++;
        var fr = filled / (w * h);
        if (fr < density - 0.15 || fr > density + 0.2) continue;
        var rowsEmpty = 0; for (y = 0; y < h; y++) if (grid[y].every(function (v) { return !v; })) rowsEmpty++;
        if (rowsEmpty > 1) continue;
        /* repair: flip undetermined cells (and their mirror) toward filled, a few times */
        for (var fix = 0; fix < 8; fix++) {
          var P = make(grid), res = solve(P);
          if (res.ok && res.done) {
            if (P.colors.length < nc) break;
            var mr = 0, mc = 0, q;
            for (q = 0; q < h; q++) mr = Math.max(mr, P.rows[q].length);
            for (q = 0; q < w; q++) mc = Math.max(mc, P.cols[q].length);
            if (mr > (maxR || 9) || mc > (maxC || 9)) break;
            return P;
          }
          var und = []; for (var i = 0; i < res.state.length; i++) if (!single(res.state[i])) und.push(i);
          if (!und.length) break;
          var pick = und[Math.floor(r() * und.length)], px = pick % w, py = (pick / w) | 0;
          var nv = grid[py][px] ? 0 : pick1();
          grid[py][px] = nv; grid[py][w - 1 - px] = nv;
        }
      }
      return null;
    }
    return { cluesOf: cluesOf, solveLine: solveLine, solve: solve, check: check, make: make, bestLine: bestLine, gen: gen, single: single, valOf: valOf, getLine: getLine };
  })();
/*CORE-END*/

  /* ---------- palette and pictures ---------- */
  var INK = ['', '#35D9F2', '#F472B6', '#FFD166', '#A3E635', '#8B5CF6', '#4D8DFF'];
  var LIT = ['', '#c4f8ff', '#ffd0ea', '#fff0c2', '#e4fbb4', '#d6c9ff', '#bcd4ff'];
  var DEEP = ['', '#0f4b57', '#5b1d43', '#5c4310', '#3a5410', '#33206b', '#163a7a'];
  var CNAME = ['', 'Cyan', 'Pink', 'Gold', 'Lime', 'Violet', 'Blue'];
  var MAP = { '.': 0, c: 1, p: 2, g: 3, l: 4, v: 5, b: 6 };
  function pic(name, ink, rows) {
    return { name: name, grid: rows.map(function (r) { return r.split('').map(function (ch) { return ch === '#' ? ink : MAP[ch]; }); }) };
  }
  /* five chapters and a final picture; every one is checked by the line solver
     (see tests), so each has one solution that line logic alone reaches */
  var CHAPTERS = [
    { name: 'First Light', tint: '#35D9F2', pics: [
      pic('Heart', 2, ['.#.#.', '#####', '#####', '.###.', '..#..']),
      pic('Bell', 3, ['..#..', '.###.', '.###.', '#####', '..#..']),
      pic('Sprout', 4, ['##.##', '.#.#.', '..#..', '..#..', '.###.'])] },
    { name: 'Night Garden', tint: '#8B5CF6', pics: [
      pic('Cat', 5, ['#.....#', '##...##', '#######', '#.#.#.#', '#######', '.#####.', '..#.#..']),
      pic('Moon', 3, ['...###.', '..##...', '.##..#.', '.##.###', '.##..#.', '..##...', '...###.']),
      pic('Mushroom', 2, ['..###..', '.#####.', '##.#.##', '#######', '..#.#..', '..###..', '..###..'])] },
    { name: 'Harbour Lights', tint: '#4D8DFF', pics: [
      pic('Rocket', 1, ['...##...', '..####..', '..#..#..', '..####..', '..####..', '.######.', '##.##.##', '.#.##.#.']),
      pic('Sailboat', 6, ['...#....', '...##...', '...###..', '...####.', '...#....', '########', '.######.', '..####..']),
      pic('Ghost', 5, ['..####..', '.######.', '##.##.##', '##.##.##', '########', '########', '########', '#.##.##.'])] },
    { name: 'Colour Bloom', tint: '#F472B6', colour: true, pics: [
      pic('Flower', 0, ['.pp..pp.', 'pppppppp', '.ppggpp.', '.ppggpp.', 'pppppppp', '.pp..pp.', '...ll...', 'll.ll.ll']),
      pic('Fish', 0, ['...ggg..', '..cccccg', '.cpccccg', 'cccccccg', '.ccccccg', '..ccccc.', '...ggg..', '........']),
      pic('Potion', 0, ['...gg...', '..cccc..', '...cc...', '..cvvc..', '.cvvvvc.', 'cvvvvvvc', 'cvvvvvvc', '.cccccc.'])] },
    { name: 'Big Sky', tint: '#FFD166', pics: [
      pic('Snail', 4, ['..........', '.####.....', '#....#....', '#.##..#...', '#.#.#.#..#', '#.#...#.#.', '#..###.##.', '.#....##..', '#########.', '.########.']),
      pic('Owl', 0, ['v........v', 'vv......vv', 'vvvvvvvvvv', 'v..vvvv..v', 'v.g.vv.g.v', 'v..vvgv..v', 'vvvvvvvvvv', '.vvvvvvvv.', '..vvvvvv..', '..g....g..']),
      pic('Lighthouse', 0, ['....gg....', 'gg.pppp.gg', '...pppp...', '...cccc...', '...cccc...', '...pppp...', '..pppppp..', '..cccccc..', 'bbbbbbbbbb', '.bb.bb.bb.'])] },
    { name: 'The Last Lantern', tint: '#A3E635', final: true, pics: [
      pic('Lumi', 0, ['..vv....vv..', '...v....v...', 'cc..gggg..cc', 'cccggggggccc', 'ccgg.gg.ggcc', '.cgg.gg.ggc.', '..gpggggpg..', '..gggppggg..', '...gggggg...', '....gggg....', '...v.gg.v...', '..vv....vv..'])] }
  ];
  var FINAL_CH = CHAPTERS.length - 1, ENCORE = CHAPTERS.length;
  var ALL_PICS = [];
  CHAPTERS.forEach(function (c, ci) { c.pics.forEach(function (p) { p.ch = ci; ALL_PICS.push(p); }); });
  var ENC_TINT = '#35D9F2';

  var TIPS = {
    how: { t: 'HOW IT WORKS', s: 'Numbers say how many cells in a row are lit, in order. This row says 5: light all five.' },
    mark: { t: 'NEW: X MARKS', s: 'Switch to ✕ to mark cells you know stay dark. A wrong mark costs a heart too.' },
    auto: { t: 'LINE DONE', s: 'When a line has all its lit cells, its other cells cross out by themselves.' },
    gap: { t: 'NEW: GAPS', s: '"2 1" means a run of 2, at least one dark cell, then a run of 1.' },
    hint: { t: 'NEW: HINTS', s: 'Stuck? The bulb lights a whole line, but costs a heart and your streak.' },
    streak: { t: 'PERFECT STREAK', s: 'No mistakes and no hints: +1 heart and your score multiplier grows.' },
    colour: { t: 'NEW: COLOURS', s: 'Pick a colour, then fill. Runs of different colours may touch with no gap.' },
    big: { t: 'BIGGER BOARDS', s: 'Drag along a row or column to light many cells at once. Lift off the board to cancel.' },
    final: { t: 'FINAL PICTURE', s: '12x12. Light it to open the whole gallery.' },
    encore: { t: 'ENCORE', s: 'New glyphs that never end. Hearts come back only for perfect pictures.' },
    daily: { t: "TODAY'S PUZZLES", s: 'Five pictures, the same for everyone today. Three hearts for all five.' }
  };

  /* ---------- run state ---------- */
  var S = null, clock = 0, BOT = null;
  var HUD_H = 58, TB_Y = H - 74, TB_H = 60;
  var KEY_BEST = 'tinyarcade_pixel-logic_best', KEY_CH = 'tinyarcade_pixel-logic_checkpoint', KEY_GAL = 'tinyarcade_pixel-logic_gallery';

  function newRun(g) {
    var unlocked = C(TA.store.get(KEY_CH, 0) | 0, 0, FINAL_CH);
    S = {
      mode: g.mode, phase: 'pick', phaseT: 0, ch: 0, pi: 0, enc: 0, P: null, L: null,
      hearts: 3, streak: 0, bestStreak: 0, lit: 0, perfects: 0, tool: 'fill', col: 1,
      stroke: null, hover: null, cursor: { x: 0, y: 0 }, input: 'touch', tip: null, tipsSeen: {}, tipQueue: [],
      pops: [], lumi: { x: W - 38, y: 30, tx: W - 38, ty: 30, mood: '', moodT: 0, wing: 0, back: 0 },
      unlocked: unlocked, pickSel: 0, daily: null, dailyN: 0, actions: 0, keyHold: null, msg: null, gallery: TA.store.get(KEY_GAL, []) || [],
      startCh: 0
    };
    if (!Array.isArray(S.gallery)) S.gallery = [];
    if (g.mode === 'daily') {
      /* the same five glyphs for everyone today (g.rng is seeded by the date) */
      var spec = [[6, [2]], [7, [5]], [8, [1, 3]], [9, [6]], [10, [2, 4]]];
      S.daily = spec.map(function (sp, i) {
        var P = null, tries = 0;
        while (!P && tries++ < 60) P = CORE.gen(g.rng, sp[0], sp[0], sp[1], 0.58, 5, 6);
        if (!P) P = CORE.make(ALL_PICS[i * 3 % ALL_PICS.length].grid);
        P.name = 'Glyph ' + (i + 1); return P;
      });
      S.phase = 'play';
      startPuzzle(g);
    } else if (unlocked < 1) {
      S.phase = 'play';
      startPuzzle(g);
    } else {
      S.pickSel = 0;
    }
    g.stat('lvl', g.mode === 'daily' ? 'Day' : S.ch + 1);
    g.stat('hearts', S.hearts);
  }

  function chapterOf() { return S.ch >= ENCORE ? null : CHAPTERS[S.ch]; }
  function tint() { if (S && S.mode === 'daily') return '#F472B6'; var c = S && chapterOf(); return c ? c.tint : ENC_TINT; }

  function nextPuzzleData(g) {
    if (S.mode === 'daily') return S.daily[S.dailyN];
    if (S.ch < ENCORE) { var p = CHAPTERS[S.ch].pics[S.pi], P = CORE.make(p.grid, p.name); P.src = p; return P; }
    /* encore: rising size, more colours */
    var e = S.enc, n = Math.min(12, 9 + Math.floor(e / 2)), pal;
    var pals = [[1], [2, 3], [5], [1, 2], [4, 6], [3], [2, 5, 3], [1, 4, 5]];
    pal = pals[e % pals.length];
    var P2 = null, tries = 0;
    while (!P2 && tries++ < 20) P2 = CORE.gen(g.rng, n, n, pal, 0.58, 5, 6);
    if (!P2) P2 = CORE.gen(g.rng, 8, 8, [1], 0.58, 5, 6) || CORE.make(ALL_PICS[e % ALL_PICS.length].grid);
    P2.name = 'Glyph ' + (e + 1);
    return P2;
  }

  function startPuzzle(g) {
    var P = nextPuzzleData(g);
    S.P = P; S.L = layout(P);
    S.known = new Int8Array(P.w * P.h); for (var i = 0; i < S.known.length; i++) S.known[i] = -1;
    S.rowDone = []; S.colDone = []; S.found = 0;
    S.puzT = 0; S.mistakes = 0; S.hints = 0; S.stroke = null; S.pops = []; S.lineFx = [];
    S.col = P.colors[0]; S.tool = 'fill';
    S.cursor = { x: Math.floor(P.w / 2), y: Math.floor(P.h / 2) };
    S.phase = 'play'; S.phaseT = 0;
    /* each new thing gets one callout, the first time it shows up in a run */
    if (S.mode === 'daily') { if (S.dailyN === 0) queueTip('daily'); else if (S.dailyN === 1) queueTip('hint'); else if (S.dailyN === 2) queueTip('colour'); }
    else if (S.ch === 0 && S.pi === 0) queueTip('how');
    else if (S.ch === 0 && S.pi === 1) queueTip('mark');
    else if (S.ch === 1 && S.pi === 0) queueTip('gap');
    else if (S.ch === 1 && S.pi === 1) queueTip('hint');
    else if (S.ch === 2 && S.pi === 0) queueTip('big');
    else if (S.ch === 3 && S.pi === 0) queueTip('colour');
    else if (S.ch === FINAL_CH) queueTip('final');
    else if (S.ch === ENCORE && S.enc === 0) queueTip('encore');
    if (P.colors.length > 1 && !S.tipsSeen.colour) queueTip('colour');
    if (S.ch >= 1 && !S.tipsSeen.hint && S.mode !== 'daily') queueTip('hint');
    g.stat('lvl', S.mode === 'daily' ? 'Day' : S.ch >= ENCORE ? 'E' + (S.enc + 1) : S.ch + 1);
  }

  function queueTip(id) {
    if (S.tipsSeen[id]) return;
    S.tipsSeen[id] = 1;
    S.tipQueue.push(id);
  }

  /* ---------- layout: big cells, compact clues ---------- */
  function layout(P) {
    var n = Math.max(P.w, P.h), mr = 1, mc = 1, i;
    for (i = 0; i < P.h; i++) mr = Math.max(mr, P.rows[i].length);
    for (i = 0; i < P.w; i++) mc = Math.max(mc, P.cols[i].length);
    var colour = P.colors.length > 1;
    var cs = 56, sx, sy, left, top;
    for (var it = 0; it < 6; it++) {
      sx = C(Math.round(cs * 0.52), colour ? 15 : 13, 22); sy = C(Math.round(cs * 0.5), colour ? 15 : 13, 22);
      left = mr * sx + 8; top = mc * sy + 6;
      var availH = TB_Y - 70 - (HUD_H + 6) - top;
      cs = Math.min(56, Math.floor((W - 12 - left) / P.w), Math.floor(availH / P.h));
    }
    var gw = P.w * cs, gh = P.h * cs, total = left + gw;
    var x0 = Math.round((W - total) / 2 + left);
    var areaTop = HUD_H + 6, areaBot = TB_Y - 70;
    var y0 = Math.round(areaTop + top + Math.max(0, (areaBot - areaTop - top - gh) * 0.35));
    return { cs: cs, x0: x0, y0: y0, gw: gw, gh: gh, left: left, top: top, sx: sx, sy: sy, font: C(Math.round(Math.min(sx, sy) * 0.82), 11, 18), colour: colour, bottom: y0 + gh };
  }
  function cellAt(x, y, slack) {
    var L = S.L, P = S.P; slack = slack || 0;
    var cx = Math.floor((x - L.x0) / L.cs), cy = Math.floor((y - L.y0) / L.cs);
    if (x < L.x0 - slack || y < L.y0 - slack || x > L.x0 + L.gw + slack || y > L.y0 + L.gh + slack) return null;
    return { x: C(cx, 0, P.w - 1), y: C(cy, 0, P.h - 1) };
  }

  /* ---------- toolbar ---------- */
  function buttons() {
    var P = S.P, out = [], x = 10, y = TB_Y, h = TB_H, gap = 8;
    if (!P) return out;
    var hintW = 86, markW = P.colors.length > 2 ? 76 : 96;
    var rest = W - 20 - hintW - markW - gap * 2;
    if (P.colors.length === 1) {
      out.push({ id: 'fill', col: P.colors[0], x: x, y: y, w: rest, h: h });
    } else {
      var k = P.colors.length, bw = (rest - gap * (k - 1)) / k;
      for (var i = 0; i < k; i++) out.push({ id: 'fill', col: P.colors[i], x: x + i * (bw + gap), y: y, w: bw, h: h });
    }
    out.push({ id: 'mark', x: x + rest + gap, y: y, w: markW, h: h });
    out.push({ id: 'hint', x: x + rest + gap + markW + gap, y: y, w: hintW, h: h });
    return out;
  }
  function buttonAt(px, py) {
    var b = buttons();
    for (var i = 0; i < b.length; i++) { var r = b[i]; if (px >= r.x - 3 && px <= r.x + r.w + 3 && py >= r.y - 8 && py <= r.y + r.h + 8) return r; }
    return null;
  }
  function pressButton(g, b) {
    if (b.id === 'fill') { S.tool = 'fill'; S.col = b.col; g.sfx('click'); }
    else if (b.id === 'mark') { S.tool = S.tool === 'mark' ? 'fill' : 'mark'; g.sfx('click'); }
    else if (b.id === 'hint') useHint(g);
    S.btnFlash = { id: b.id, col: b.col, t: 0.25 };
  }

  /* ---------- playing cells ---------- */
  function solAt(x, y) { return S.P.grid[y][x]; }
  function idx(x, y) { return y * S.P.w + x; }
  function mult() { return 1 + 0.25 * Math.min(8, S.streak); }

  /* apply one action; returns false when it was a mistake (stroke stops there) */
  function act(g, x, y, kind, col, k) {
    var i = idx(x, y);
    if (S.known[i] !== -1) return true;
    var sol = solAt(x, y), L = S.L, cx = L.x0 + (x + 0.5) * L.cs, cy = L.y0 + (y + 0.5) * L.cs;
    S.actions++;
    if (kind === 'fill') {
      if (sol === col) {
        S.known[i] = sol; S.found++;
        g.addScore(5 * mult());
        S.pops.push({ x: x, y: y, t: 0, d: (k || 0) * 0.025 });
        TA.tone({ f: TA.note(Math.min(12, (k || 0) + 2), 330), d: 0.07, type: 'triangle', v: 0.12, at: (k || 0) * 0.025 });
        if (Math.random() < 0.5) g.fx.burst(cx, cy, INK[sol], 3, 70, 2, 0.35);
        checkLines(g, x, y);
        return true;
      }
      mistake(g, x, y, sol, sol ? 'wrong colour' : 'that one stays dark');
      return false;
    }
    /* mark */
    if (sol === 0) {
      S.known[i] = 0;
      S.pops.push({ x: x, y: y, t: 0, d: (k || 0) * 0.02, mark: 1 });
      if (!k || k % 2 === 0) TA.tone({ f: 1100 - Math.min(8, k || 0) * 40, d: 0.03, type: 'square', v: 0.05, at: (k || 0) * 0.02 });
      return true;
    }
    mistake(g, x, y, sol, 'that one is lit');
    return false;
  }

  function mistake(g, x, y, sol, why) {
    var i = idx(x, y), L = S.L, cx = L.x0 + (x + 0.5) * L.cs, cy = L.y0 + (y + 0.5) * L.cs;
    S.known[i] = sol; if (sol) S.found++;
    S.mistakes++; S.hearts--; S.streak = 0;
    S.pops.push({ x: x, y: y, t: 0, d: 0, bad: 1 });
    g.sfx('hurt'); g.buzz(60);
    g.fx.shake(7, 0.3); g.fx.flash('#ff2d55', 0.18);
    g.fx.burst(cx, cy, '#ff5577', 14, 160, 3, 0.5);
    g.fx.text(cx, cy - 18, why === 'wrong colour' ? 'Wrong colour!' : 'Oops!', '#ff7a93', 16);
    S.lumi.mood = 'ouch'; S.lumi.moodT = 0.8;
    g.stat('hearts', S.hearts);
    if (S.hearts <= 0) { S.phase = 'lost'; S.phaseT = 0; S.stroke = null; g.sfx('lose'); }
    if (sol) checkLines(g, x, y);
  }

  function rowFilled(y) { var P = S.P, n = 0, k = 0; for (var x = 0; x < P.w; x++) { if (P.grid[y][x]) { n++; if (S.known[idx(x, y)] > 0) k++; } } return k === n; }
  function colFilled(x) { var P = S.P, n = 0, k = 0; for (var y = 0; y < P.h; y++) { if (P.grid[y][x]) { n++; if (S.known[idx(x, y)] > 0) k++; } } return k === n; }
  function checkLines(g, x, y) {
    var done = 0;
    if (!S.rowDone[y] && rowFilled(y)) { S.rowDone[y] = 1; finishLine(g, true, y); done++; }
    if (!S.colDone[x] && colFilled(x)) { S.colDone[x] = 1; finishLine(g, false, x); done++; }
    if (S.found >= S.P.filled && S.phase === 'play') solved(g);
    return done;
  }
  function finishLine(g, isRow, k) {
    var P = S.P, L = S.L, n = isRow ? P.w : P.h, i;
    for (i = 0; i < n; i++) { var x = isRow ? i : k, y = isRow ? k : i, j = idx(x, y); if (S.known[j] === -1) { S.known[j] = 0; S.pops.push({ x: x, y: y, t: 0, d: 0.15 + i * 0.015, mark: 1, auto: 1 }); } }
    /* crossing out may finish lines the other way */
    for (i = 0; i < n; i++) {
      var xx = isRow ? i : k, yy = isRow ? k : i;
      if (isRow && !S.colDone[xx] && colFilled(xx)) { S.colDone[xx] = 1; finishLine(g, false, xx); }
      if (!isRow && !S.rowDone[yy] && rowFilled(yy)) { S.rowDone[yy] = 1; finishLine(g, true, yy); }
    }
    S.lineFx.push({ isRow: isRow, k: k, t: 0 });
    var m = mult();
    g.addScore(15 * m);
    var lx = isRow ? L.x0 - L.left / 2 : L.x0 + (k + 0.5) * L.cs, ly = isRow ? L.y0 + (k + 0.5) * L.cs : L.y0 - L.top / 2;
    g.fx.text(lx, ly, '+' + Math.round(15 * m), '#ffffff', 13);
    S.linesThis = (S.linesThis || 0) + 1;
    g.sfx('coin', Math.min(10, S.linesThis % 11));
    S.lumi.mood = 'joy'; S.lumi.moodT = 0.5;
    /* a spark flies from the finished line up to Lumi */
    g.fx.spray(lx, ly, '#FFD166', 6, Math.atan2(S.lumi.y - ly, S.lumi.x - lx), 0.5, 380, 0);
    if (!S.tipsSeen.auto && S.mode !== 'daily' && S.found < S.P.filled) { queueTip('auto'); }
  }

  function useHint(g) {
    if (S.phase !== 'play') return;
    if (S.hearts <= 1) { g.sfx('miss'); S.msg = { s: 'Hints need 2 hearts', t: 1.6 }; return; }
    var P = S.P, st = [], i;
    for (i = 0; i < S.known.length; i++) st.push(S.known[i] === -1 ? P.all : 1 << S.known[i]);
    var best = CORE.bestLine(P, st), cells = [];
    if (best) {
      for (i = 0; i < best.res.length; i++) {
        var x = best.isRow ? i : best.k, y = best.isRow ? best.k : i;
        if (S.known[idx(x, y)] === -1 && CORE.single(best.res[i])) cells.push({ x: x, y: y, v: CORE.valOf(best.res[i]) });
      }
    }
    if (!cells.length) { for (i = 0; i < S.known.length; i++) if (S.known[i] === -1) { cells.push({ x: i % P.w, y: (i / P.w) | 0, v: P.grid[(i / P.w) | 0][i % P.w] }); break; } }
    S.hearts--; S.hints++; S.streak = 0;
    g.stat('hearts', S.hearts);
    g.sfx('power');
    S.hintFx = { isRow: best ? best.isRow : true, k: best ? best.k : cells[0].y, t: 0 };
    cells.forEach(function (c, n) {
      var j = idx(c.x, c.y); S.known[j] = c.v;
      if (c.v) S.found++;
      S.pops.push({ x: c.x, y: c.y, t: 0, d: n * 0.04, mark: c.v ? 0 : 1, hint: 1 });
    });
    cells.forEach(function (c) { if (c.v) checkLines(g, c.x, c.y); });
    if (S.found >= P.filled && S.phase === 'play') solved(g);
  }

  /* ---------- solving a picture ---------- */
  function solved(g) {
    var P = S.P, n = P.w * P.h, i;
    for (i = 0; i < S.known.length; i++) if (S.known[i] === -1) S.known[i] = 0;
    var perfect = S.mistakes === 0 && S.hints === 0;
    if (perfect) { S.streak++; S.perfects++; }
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    var m = mult(), par = n * 1.25;
    var clear = Math.round(n * 3), speed = Math.round(Math.max(0, 1 - S.puzT / par) * n * 3), perf = perfect ? Math.round(clear * 0.5) : 0;
    var total = Math.round((clear + speed + perf) * m);
    g.addScore(total);
    S.lit++;
    var heartBack = perfect && S.hearts < 3;
    if (heartBack) { S.hearts++; g.stat('hearts', S.hearts); }
    S.reveal = { clear: clear, speed: speed, perf: perf, m: m, total: total, perfect: perfect, heart: heartBack, time: S.puzT };
    S.phase = 'reveal'; S.phaseT = 0; S.stroke = null;
    if (P.src && S.gallery.indexOf(P.src.name) < 0) { S.gallery.push(P.src.name); TA.store.set(KEY_GAL, S.gallery); }
    if (perfect && S.perfects === 1 && S.mode !== 'daily') queueTip('streak');
    g.sfx('win');
    [0, 4, 7, 11, 14].forEach(function (s, k) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'triangle', v: 0.1, at: 0.25 + k * 0.07 }); });
    var L = S.L;
    g.fx.flash(tint(), 0.12);
    for (i = 0; i < 6; i++) g.fx.burst(L.x0 + Math.random() * L.gw, L.y0 + Math.random() * L.gh, INK[P.colors[i % P.colors.length]], 10, 200, 3, 0.8);
    S.lumi.mood = 'joy'; S.lumi.moodT = 1.6;
    saveBest(g);
  }
  /* long puzzle runs: keep the best safe as you go (the kit also saves it at game over) */
  function saveBest(g) {
    var key = S.mode === 'daily' ? 'tinyarcade_pixel-logic_daily_' + TA.todaySeed() : KEY_BEST;
    var old = TA.store.get(key, 0); if (typeof old !== 'number') old = 0;
    if (g.score > old) TA.store.set(key, g.score);
  }

  function advance(g) {
    /* after the reveal: next picture, a chapter card, the gallery, or the end of today's run */
    if (S.mode === 'daily') {
      S.dailyN++;
      if (S.dailyN >= S.daily.length) { endRun(g, true); return; }
      startPuzzle(g); return;
    }
    if (S.ch >= ENCORE) { S.enc++; startPuzzle(g); return; }
    S.pi++;
    if (S.pi >= CHAPTERS[S.ch].pics.length) {
      if (S.ch === FINAL_CH) { S.phase = 'gallery'; S.phaseT = 0; galleryFx(g); return; }
      S.ch++; S.pi = 0;
      S.hearts = 3; g.stat('hearts', S.hearts);
      if (S.ch > S.unlocked) { S.unlocked = S.ch; TA.store.set(KEY_CH, S.ch); }
      S.phase = 'chapter'; S.phaseT = 0;
      g.sfx('power');
      [0, 2, 4, 7].forEach(function (s, k) { TA.tone({ f: TA.note(s, 262), d: 0.5, type: 'sine', v: 0.12, at: k * 0.12 }); });
      g.stat('lvl', S.ch + 1);
      return;
    }
    startPuzzle(g);
  }
  function galleryFx(g) {
    var bonus = Math.round(1500 * mult());
    g.addScore(bonus); S.galleryBonus = bonus; saveBest(g);
    g.sfx('win');
    for (var k = 0; k < 10; k++) TA.tone({ f: TA.note(k % 12, 262) * (k > 5 ? 2 : 1), d: 0.4, type: 'triangle', v: 0.1, at: 0.2 + k * 0.09 });
    for (var i = 0; i < 10; i++) g.fx.burst(40 + Math.random() * (W - 80), 120 + Math.random() * 360, INK[1 + (i % 6)], 16, 260, 3, 1.1);
    g.fx.flash('#ffffff', 0.25);
    S.won = true;
  }
  function endRun(g, finished) {
    var stats = [['Pictures', S.lit], ['Best streak', S.bestStreak]];
    if (S.mode !== 'daily') stats.push(['Chapter', S.ch >= ENCORE ? 'Encore ' + (S.enc + 1) : (S.ch + 1) + ' of ' + CHAPTERS.length]);
    var msg;
    if (S.mode === 'daily') msg = finished ? 'All five of today\'s pictures lit, with ' + S.hearts + ' heart' + (S.hearts === 1 ? '' : 's') + ' left.' : 'Out of hearts on picture ' + (S.dailyN + 1) + ' of 5. Same puzzles all day.';
    else if (S.won) msg = 'You lit the whole gallery and ' + S.enc + ' encore glyph' + (S.enc === 1 ? '' : 's') + '.';
    else if (S.unlocked > 0) msg = 'Out of hearts in ' + (CHAPTERS[S.ch] ? CHAPTERS[S.ch].name : 'Encore') + '. Next run, you can start from any chapter you reached.';
    saveBest(g);
    S.phase = 'done';
    g.over({ title: finished ? "Today's pictures done!" : 'Out of hearts', message: msg, stats: stats, delay: 500 });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    S.phaseT += dt;
    var lu = S.lumi;
    lu.wing += dt * 22;
    if (lu.back > 0) { lu.back -= dt; if (lu.back <= 0) { lu.tx = W - 38; lu.ty = 30; } }
    lu.x += (lu.tx - lu.x) * Math.min(1, dt * 5); lu.y += (lu.ty - lu.y) * Math.min(1, dt * 5);
    if (lu.moodT > 0) { lu.moodT -= dt; if (lu.moodT <= 0) lu.mood = ''; }
    if (S.msg) { S.msg.t -= dt; if (S.msg.t <= 0) S.msg = null; }
    if (S.btnFlash) { S.btnFlash.t -= dt; if (S.btnFlash.t <= 0) S.btnFlash = null; }
    var i;
    for (i = S.pops.length - 1; i >= 0; i--) { var p = S.pops[i]; if (p.d > 0) p.d -= dt; else p.t += dt; if (p.t > 0.6) S.pops.splice(i, 1); }
    for (i = (S.lineFx || []).length - 1; i >= 0; i--) { S.lineFx[i].t += dt; if (S.lineFx[i].t > 0.7) S.lineFx.splice(i, 1); }
    if (S.hintFx) { S.hintFx.t += dt; if (S.hintFx.t > 1) S.hintFx = null; }
    /* tips: show one at a time; each stays a while, or until a few actions later */
    if (!S.tip && S.tipQueue.length && S.phase === 'play') { S.tip = { id: S.tipQueue.shift(), t: 0, a0: S.actions }; g.sfx('select'); }
    if (S.tip) { S.tip.t += dt; if (S.tip.t > 9 || (S.tip.t > 3.2 && S.actions - S.tip.a0 >= 4)) S.tip.out = (S.tip.out || 0) + dt; if (S.tip.out > 0.3) S.tip = null; }
    if (S.phase === 'play') S.puzT += dt;
    if (S.phase !== 'play' && S.tip) S.tip = null;
    if (S.phase === 'lost' && S.phaseT > 1.3) endRun(g, false);
  }

  /* ---------- background ---------- */
  var bgCache = {}, dust = null;
  function bgBase(col) {
    if (bgCache[col]) return bgCache[col];
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0d1122'); gr.addColorStop(0.6, '#080A12'); gr.addColorStop(1, '#0b0f1e');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, cc, a) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, r); g2.addColorStop(0, cc); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = g2; x.fillRect(0, 0, W, H); x.globalAlpha = 1; };
    blob(W * 0.5, H * 0.42, 330, col, 0.16);
    blob(W * 0.08, H * 0.9, 260, '#8B5CF6', 0.12);
    blob(W * 0.95, H * 0.12, 220, '#4D8DFF', 0.1);
    /* faint pixel lattice */
    x.fillStyle = 'rgba(160,180,255,0.05)';
    for (var yy = 8; yy < H; yy += 16) for (var xx = 8; xx < W; xx += 16) x.fillRect(xx, yy, 1.5, 1.5);
    bgCache[col] = c; return c;
  }
  function dustLayer() {
    if (dust) return dust;
    var r = TA.rng(4242); dust = [];
    for (var i = 0; i < 34; i++) dust.push({ x: r() * W, y: r() * H, s: 1.5 + r() * 3.5, v: 6 + r() * 16, c: INK[1 + Math.floor(r() * 6)], p: r() * 6.28, layer: i % 3 });
    return dust;
  }
  function drawBg(ctx) {
    var col = S ? tint() : '#35D9F2';
    ctx.drawImage(bgBase(col), 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    TA.glow(ctx, W * 0.5 + Math.sin(clock * 0.13) * 70, H * 0.45 + Math.cos(clock * 0.09) * 50, 220, col, 0.08);
    var D = dustLayer();
    for (var i = 0; i < D.length; i++) {
      var d = D[i], y = ((d.y - clock * d.v) % H + H) % H, a = 0.12 + 0.12 * Math.sin(clock * 1.3 + d.p);
      ctx.globalAlpha = a * (d.layer + 1) / 3; ctx.fillStyle = d.c;
      ctx.fillRect(d.x + Math.sin(clock * 0.4 + d.p) * 6, y, d.s, d.s);
    }
    ctx.restore();
  }

  /* ---------- drawing the board ---------- */
  var DEBUG = /[?&]debug\b/.test(location.search);
  function draw(g, ctx) {
    if (DEBUG && window.__pixelLogicFast) return; /* bots in tests skip drawing */
    drawBg(ctx);
    if (!S) return;
    if (S.phase === 'pick') { drawPick(ctx); return; }
    if (S.phase === 'chapter') { drawChapter(ctx); return; }
    if (S.phase === 'gallery') { drawGallery(ctx); return; }
    if (!S.P) return;
    drawBoard(ctx);
    drawToolbar(ctx);
  }

  function lineOfStroke(st) {
    st = st || S.stroke; if (!st) return [];
    var out = [], dx = st.ex - st.sx, dy = st.ey - st.sy;
    if (st.axis === 'row') dy = 0; else if (st.axis === 'col') dx = 0; else { dx = 0; dy = 0; }
    var n = Math.max(Math.abs(dx), Math.abs(dy)), ux = Math.sign(dx), uy = Math.sign(dy);
    for (var k = 0; k <= n; k++) out.push({ x: st.sx + ux * k, y: st.sy + uy * k });
    return out;
  }

  function drawBoard(ctx) {
    var P = S.P, L = S.L, cs = L.cs, x, y, i;
    var rev = S.phase === 'reveal' || S.phase === 'lost' ? S.phaseT : 0;
    var showRev = S.phase === 'reveal';
    var sweepY = showRev ? L.y0 - cs + (P.h * cs + cs * 2) * TA.ease(C((rev - 0.15) / 0.75, 0, 1)) : -1;
    /* board plate */
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.78)';
    TA.rrect(ctx, L.x0 - L.left - 6, L.y0 - L.top - 6, L.gw + L.left + 12, L.gh + L.top + 12, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    /* highlight of the current row and column */
    var hl = S.stroke ? { x: S.stroke.ex, y: S.stroke.ey } : (S.input === 'keys' ? S.cursor : S.hover);
    if (S.phase === 'play' && hl) {
      ctx.save(); ctx.fillStyle = 'rgba(77,141,255,0.13)';
      ctx.fillRect(L.x0 - L.left, L.y0 + hl.y * cs, L.gw + L.left, cs);
      ctx.fillRect(L.x0 + hl.x * cs, L.y0 - L.top, cs, L.gh + L.top);
      ctx.restore();
    }
    /* clues */
    ctx.save(); if (showRev) ctx.globalAlpha = C(1 - rev / 0.8, 0.2, 1);
    drawClues(ctx, hl);
    ctx.restore();
    /* cells */
    var fadeGrid = showRev ? C(1 - rev / 0.6, 0, 1) : 1;
    ctx.save();
    ctx.fillStyle = 'rgba(22,27,48,' + (0.9 * fadeGrid + 0.1) + ')';
    ctx.fillRect(L.x0, L.y0, L.gw, L.gh);
    var popOf = {};
    for (i = 0; i < S.pops.length; i++) popOf[idx(S.pops[i].x, S.pops[i].y)] = S.pops[i];
    for (y = 0; y < P.h; y++) for (x = 0; x < P.w; x++) {
      var v = S.known[idx(x, y)], px = L.x0 + x * cs, py = L.y0 + y * cs, pp = popOf[idx(x, y)];
      if (pp && pp.d > 0 && !pp.bad) v = -1;
      if (v > 0 && showRev && py + cs < sweepY) continue;
      if (v > 0) {
        var sc = 1;
        if (pp && !pp.mark) sc = pp.t < 0.12 ? 0.55 + pp.t / 0.12 * 0.6 : 1.15 - Math.min(0.15, (pp.t - 0.12) * 0.6);
        var inset = Math.max(1.5, cs * 0.07);
        var s2 = (cs - inset * 2) * sc, ox = px + cs / 2 - s2 / 2, oy = py + cs / 2 - s2 / 2;
        ctx.fillStyle = INK[v];
        TA.rrect(ctx, ox, oy, s2, s2, Math.max(2, cs * 0.16)); ctx.fill();
        {
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(ox + s2 * 0.18, oy + s2 * 0.14, s2 * 0.64, Math.max(1.5, s2 * 0.12));
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(ox + s2 * 0.12, oy + s2 * 0.8, s2 * 0.76, Math.max(1.5, s2 * 0.1));
        }
        if (pp && pp.bad) { ctx.strokeStyle = 'rgba(255,60,90,' + (1 - pp.t / 0.6) + ')'; ctx.lineWidth = 3; ctx.strokeRect(px + 1, py + 1, cs - 2, cs - 2); }
        if (pp && pp.hint) { ctx.strokeStyle = 'rgba(255,209,102,' + (1 - pp.t / 0.6) + ')'; ctx.lineWidth = 2.5; ctx.strokeRect(px + 2, py + 2, cs - 4, cs - 4); }
      } else if (v === 0 && fadeGrid > 0) {
        var a = (pp && pp.auto ? 0.35 : 0.6) * fadeGrid, m = cs * 0.3;
        if (pp && pp.bad) { ctx.fillStyle = 'rgba(255,60,90,' + (0.4 * (1 - pp.t / 0.6)) + ')'; ctx.fillRect(px, py, cs, cs); a = 0.9; }
        ctx.strokeStyle = pp && pp.hint ? 'rgba(255,209,102,0.9)' : 'rgba(150,165,215,' + a + ')';
        ctx.lineWidth = Math.max(1.5, cs * 0.07); ctx.lineCap = 'round';
        var sm = pp && !pp.auto && pp.t < 0.1 ? 1.3 - pp.t * 3 : 1;
        var cxm = px + cs / 2, cym = py + cs / 2, mm = (cs / 2 - m) * sm;
        ctx.beginPath(); ctx.moveTo(cxm - mm, cym - mm); ctx.lineTo(cxm + mm, cym + mm); ctx.moveTo(cxm + mm, cym - mm); ctx.lineTo(cxm - mm, cym + mm); ctx.stroke();
      }
    }
    /* grid lines, thicker every five */
    if (fadeGrid > 0) {
      ctx.globalAlpha = fadeGrid;
      for (i = 0; i <= P.w; i++) { ctx.fillStyle = i % 5 === 0 || i === P.w ? 'rgba(139,150,220,0.55)' : 'rgba(139,150,220,0.2)'; ctx.fillRect(L.x0 + i * cs - (i % 5 === 0 ? 1 : 0.5), L.y0, i % 5 === 0 ? 2 : 1, L.gh); }
      for (i = 0; i <= P.h; i++) { ctx.fillStyle = i % 5 === 0 || i === P.h ? 'rgba(139,150,220,0.55)' : 'rgba(139,150,220,0.2)'; ctx.fillRect(L.x0, L.y0 + i * cs - (i % 5 === 0 ? 1 : 0.5), L.gw, i % 5 === 0 ? 2 : 1); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    /* finished-line sweeps */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    (S.lineFx || []).forEach(function (f) {
      var a = 1 - f.t / 0.7, s = TA.ease(f.t / 0.45);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.25 * a) + ')';
      if (f.isRow) ctx.fillRect(L.x0, L.y0 + f.k * cs, L.gw * s, cs);
      else ctx.fillRect(L.x0 + f.k * cs, L.y0, cs, L.gh * s);
    });
    if (S.hintFx) {
      var hf = S.hintFx, ha = 1 - hf.t;
      ctx.strokeStyle = 'rgba(255,209,102,' + ha + ')'; ctx.lineWidth = 3;
      if (hf.isRow) ctx.strokeRect(L.x0 - 2, L.y0 + hf.k * cs - 2, L.gw + 4, cs + 4); else ctx.strokeRect(L.x0 + hf.k * cs - 2, L.y0 - 2, cs + 4, L.gh + 4);
    }
    ctx.restore();
    /* the stroke preview */
    if (S.stroke && S.phase === 'play') {
      var cells = lineOfStroke(), st = S.stroke, col = st.kind === 'fill' ? INK[st.col] : '#cdd6ff';
      ctx.save();
      for (i = 0; i < cells.length; i++) {
        var c = cells[i], kv = S.known[idx(c.x, c.y)];
        var qx = L.x0 + c.x * cs, qy = L.y0 + c.y * cs;
        ctx.globalAlpha = kv === -1 ? 0.5 + 0.15 * Math.sin(clock * 14) : 0.15;
        ctx.strokeStyle = col; ctx.lineWidth = 2.5;
        TA.rrect(ctx, qx + 3, qy + 3, cs - 6, cs - 6, 4); ctx.stroke();
        if (kv === -1) { ctx.globalAlpha = 0.22; ctx.fillStyle = col; ctx.fill(); }
      }
      ctx.restore();
      if (cells.length > 1) {
        var last = cells[cells.length - 1];
        TA.text(ctx, String(cells.length), L.x0 + (last.x + 0.5) * cs + (st.axis === 'row' ? 0 : cs * 0.9), L.y0 + (last.y + 0.5) * cs - (st.axis === 'row' ? cs * 0.95 : 0), 15, '#ffffff', 'center', '900');
      }
    }
    /* keyboard cursor */
    if (S.input === 'keys' && S.phase === 'play') {
      var kc = S.cursor; ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(clock * 6);
      ctx.strokeRect(L.x0 + kc.x * cs + 1.5, L.y0 + kc.y * cs + 1.5, cs - 3, cs - 3); ctx.restore();
    }
    /* the neon outline is drawn in as the picture is revealed */
    if (showRev) drawShape(ctx, P, L.x0, L.y0, cs, C((rev - 0.15) / 0.75, 0, 1));
    if (showRev && rev > 1) twinkles(ctx, P, L);
    if (S.stroke && S.phase === 'play' && S.input === 'touch' && cs < 36) drawLoupe(ctx, P, L);
    if (S.phase === 'lost') {
      ctx.save(); ctx.globalAlpha = C(S.phaseT / 0.5, 0, 0.6); ctx.fillStyle = '#080A12'; ctx.fillRect(L.x0, L.y0, L.gw, L.gh); ctx.restore();
    }
  }

  /* the finished picture: cells merge, outer corners round off and a neon rim
     is drawn in, sweeping down the board like a pen */
  function cellPath(ctx, P, x, y, px, py, cs, grow, jit) {
    var v = P.grid[y][x];
    var at = function (xx, yy) { return xx < 0 || yy < 0 || xx >= P.w || yy >= P.h ? 0 : P.grid[yy][xx]; };
    var r = cs * 0.4, k = (y * 31 + x * 17) % 7 / 7;
    var tl = at(x - 1, y) !== v && at(x, y - 1) !== v ? r * (0.8 + jit * k) + grow : 0;
    var tr = at(x + 1, y) !== v && at(x, y - 1) !== v ? r * (0.8 + jit * (1 - k)) + grow : 0;
    var br = at(x + 1, y) !== v && at(x, y + 1) !== v ? r * (0.8 + jit * k) + grow : 0;
    var bl = at(x - 1, y) !== v && at(x, y + 1) !== v ? r * (0.8 + jit * (1 - k)) + grow : 0;
    var x0 = px - grow, y0 = py - grow, x1 = px + cs + grow, y1 = py + cs + grow;
    ctx.moveTo(x0 + tl, y0);
    ctx.lineTo(x1 - tr, y0); if (tr) ctx.arcTo(x1, y0, x1, y0 + tr, tr);
    ctx.lineTo(x1, y1 - br); if (br) ctx.arcTo(x1, y1, x1 - br, y1, br);
    ctx.lineTo(x0 + bl, y1); if (bl) ctx.arcTo(x0, y1, x0, y1 - bl, bl);
    ctx.lineTo(x0, y0 + tl); if (tl) ctx.arcTo(x0, y0, x0 + tl, y0, tl);
    ctx.closePath();
  }
  function shapePass(ctx, P, ox, oy, cs, grow, pal, alpha) {
    for (var ci = 0; ci < P.colors.length; ci++) {
      var c = P.colors[ci];
      ctx.beginPath();
      for (var y = 0; y < P.h; y++) for (var x = 0; x < P.w; x++) if (P.grid[y][x] === c) cellPath(ctx, P, x, y, ox + x * cs, oy + y * cs, cs, grow, 0.35);
      ctx.globalAlpha = alpha; ctx.fillStyle = pal[c]; ctx.fill();
    }
  }
  function drawShape(ctx, P, ox, oy, cs, prog) {
    if (prog <= 0) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - cs, oy - cs, P.w * cs + cs * 2, (P.h * cs + cs * 2) * TA.ease(prog)); ctx.clip();
    shapePass(ctx, P, ox, oy, cs, Math.max(4, cs * 0.26), INK, 0.28);
    shapePass(ctx, P, ox, oy, cs, Math.max(2, cs * 0.09), LIT, 1);
    shapePass(ctx, P, ox, oy, cs, 0, INK, 1);
    ctx.restore();
    /* the pen tip of light */
    if (prog < 1) {
      var py = oy - cs + (P.h * cs + cs * 2) * TA.ease(prog);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var gr = ctx.createLinearGradient(0, py - 18, 0, py + 4); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.35)');
      ctx.fillStyle = gr; ctx.fillRect(ox - 6, py - 18, P.w * cs + 12, 22); ctx.restore();
    }
  }

  /* sparkles on a finished picture */
  function twinkles(ctx, P, L) {
    var r = TA.rng(P.filled * 13 + P.w), n = 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var tries = 0; tries < 60 && n < 5; tries++) {
      var x = Math.floor(r() * P.w), y = Math.floor(r() * P.h); if (!P.grid[y][x]) continue;
      n++;
      var ph = (clock * 0.9 + r()) % 1, a = Math.sin(ph * Math.PI), sz = L.cs * 0.45 * a;
      var cx = L.x0 + (x + r()) * L.cs, cy = L.y0 + (y + r()) * L.cs;
      ctx.globalAlpha = a; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(cx, cy - sz); ctx.lineTo(cx + sz * 0.22, cy); ctx.lineTo(cx, cy + sz); ctx.lineTo(cx - sz * 0.22, cy); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - sz, cy); ctx.lineTo(cx, cy + sz * 0.22); ctx.lineTo(cx + sz, cy); ctx.lineTo(cx, cy - sz * 0.22); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /* on small cells, a loupe above the thumb shows the cells under it */
  function drawLoupe(ctx, P, L) {
    var st = S.stroke, cx = st.ex, cy = st.ey, z = 30, n = 2, size = z * (n * 2 + 1);
    var fx = L.x0 + (cx + 0.5) * L.cs, fy = L.y0 + (cy + 0.5) * L.cs;
    var bx = C(fx - size / 2, 6, W - size - 6), by = fy - size - 46;
    if (by < 4) by = fy + 46;
    var inLine = {}; lineOfStroke(st).forEach(function (c) { inLine[c.y * P.w + c.x] = 1; });
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.94)'; TA.rrect(ctx, bx - 6, by - 6, size + 12, size + 12, 12); ctx.fill();
    ctx.strokeStyle = st.kind === 'fill' ? INK[st.col] : '#cdd6ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.rect(bx, by, size, size); ctx.clip();
    for (var dy = -n; dy <= n; dy++) for (var dx = -n; dx <= n; dx++) {
      var x = cx + dx, y = cy + dy, px = bx + (dx + n) * z, py = by + (dy + n) * z;
      if (x < 0 || y < 0 || x >= P.w || y >= P.h) { ctx.fillStyle = 'rgba(30,34,60,0.4)'; ctx.fillRect(px, py, z, z); continue; }
      var v = S.known[y * P.w + x];
      ctx.fillStyle = '#161b30'; ctx.fillRect(px, py, z, z);
      if (v > 0) { ctx.fillStyle = INK[v]; TA.rrect(ctx, px + 2, py + 2, z - 4, z - 4, 5); ctx.fill(); }
      else if (v === 0) { ctx.strokeStyle = 'rgba(150,165,215,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 9, py + 9); ctx.lineTo(px + z - 9, py + z - 9); ctx.moveTo(px + z - 9, py + 9); ctx.lineTo(px + 9, py + z - 9); ctx.stroke(); }
      if (inLine[y * P.w + x] && v === -1) { ctx.globalAlpha = 0.35; ctx.fillStyle = st.kind === 'fill' ? INK[st.col] : '#cdd6ff'; ctx.fillRect(px + 2, py + 2, z - 4, z - 4); ctx.globalAlpha = 1; }
      ctx.strokeStyle = 'rgba(139,150,220,0.3)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, z - 1, z - 1);
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.strokeRect(bx + n * z + 1.5, by + n * z + 1.5, z - 3, z - 3);
    ctx.restore();
  }

  function drawClues(ctx, hl) {
    var P = S.P, L = S.L, cs = L.cs, i, j, f = L.font;
    ctx.save();
    ctx.font = '800 ' + f + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var chip = function (str, cx, cy, c, dim, hot) {
      if (L.colour) {
        var w = Math.min(L.sx, L.sy) - 2;
        ctx.globalAlpha = dim ? 0.28 : 1;
        ctx.fillStyle = INK[c]; TA.rrect(ctx, cx - w / 2, cy - w / 2, w, w, 4); ctx.fill();
        ctx.fillStyle = '#0b0e1a'; ctx.fillText(str, cx, cy + 0.5);
      } else {
        ctx.globalAlpha = dim ? 0.3 : 1;
        ctx.fillStyle = hot ? '#ffffff' : '#d9def7'; ctx.fillText(str, cx, cy + 0.5);
      }
    };
    for (i = 0; i < P.h; i++) {
      var rc = P.rows[i], dim = S.rowDone[i], hot = hl && hl.y === i;
      var cy = L.y0 + (i + 0.5) * cs;
      if (!rc.length) { chip('0', L.x0 - L.sx / 2 - 4, cy, 0, true, hot); continue; }
      for (j = 0; j < rc.length; j++) chip(String(rc[j].n), L.x0 - 4 - (rc.length - j - 0.5) * L.sx, cy, rc[j].c, dim, hot);
    }
    for (i = 0; i < P.w; i++) {
      var cc = P.cols[i], dimc = S.colDone[i], hotc = hl && hl.x === i;
      var cx = L.x0 + (i + 0.5) * cs;
      if (!cc.length) { chip('0', cx, L.y0 - L.sy / 2 - 3, 0, true, hotc); continue; }
      for (j = 0; j < cc.length; j++) chip(String(cc[j].n), cx, L.y0 - 3 - (cc.length - j - 0.5) * L.sy, cc[j].c, dimc, hotc);
    }
    ctx.restore();
  }

  function drawToolbar(ctx) {
    if (S.phase !== 'play' && S.phase !== 'lost') return;
    var bs = buttons();
    bs.forEach(function (b) {
      var on = b.id === 'fill' ? (S.tool === 'fill' && S.col === b.col) : b.id === 'mark' ? S.tool === 'mark' : false;
      var flash = S.btnFlash && S.btnFlash.id === b.id && (b.id !== 'fill' || S.btnFlash.col === b.col) ? S.btnFlash.t / 0.25 : 0;
      var dis = b.id === 'hint' && S.hearts <= 1;
      ctx.save();
      ctx.fillStyle = on ? 'rgba(40,46,82,0.96)' : 'rgba(17,21,34,0.92)';
      TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
      var edge = b.id === 'fill' ? INK[b.col] : b.id === 'mark' ? '#cdd6ff' : '#FFD166';
      ctx.strokeStyle = edge; ctx.globalAlpha = dis ? 0.3 : on ? 1 : 0.45; ctx.lineWidth = on ? 3 : 1.5; ctx.stroke();
      if (on) { TA.glow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.7, edge, 0.18); }
      if (flash) { ctx.globalAlpha = flash * 0.3; ctx.fillStyle = '#fff'; ctx.fill(); }
      ctx.globalAlpha = dis ? 0.4 : 1;
      var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (b.id === 'fill') {
        var sq = 20;
        ctx.fillStyle = INK[b.col]; TA.rrect(ctx, cx - sq / 2 - (b.w > 90 ? 22 : 0), cy - sq / 2 - (b.w > 90 ? 0 : 7), sq, sq, 5); ctx.fill();
        if (b.w > 90) TA.text(ctx, 'Fill', cx + 16, cy, 17, on ? '#ffffff' : '#c9cfee');
        else TA.text(ctx, CNAME[b.col], cx, cy + 15, 11, on ? '#ffffff' : '#aab2d8', 'center', '700');
      } else if (b.id === 'mark') {
        ctx.strokeStyle = on ? '#ffffff' : '#c9cfee'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        var mx = cx - (b.w > 90 ? 24 : 0), my = cy - (b.w > 90 ? 0 : 7);
        ctx.beginPath(); ctx.moveTo(mx - 8, my - 8); ctx.lineTo(mx + 8, my + 8); ctx.moveTo(mx + 8, my - 8); ctx.lineTo(mx - 8, my + 8); ctx.stroke();
        if (b.w > 90) TA.text(ctx, 'Mark', cx + 14, cy, 16, on ? '#ffffff' : '#c9cfee');
        else TA.text(ctx, 'Mark', cx, cy + 15, 11, on ? '#ffffff' : '#aab2d8', 'center', '700');
      } else {
        drawBulb(ctx, cx - 14, cy - 1, dis ? '#7a7f99' : '#FFD166');
        TA.text(ctx, '−1', cx + 14, cy - 8, 13, '#ff7a93');
        drawHeart(ctx, cx + 14, cy + 10, 6, '#ff4f7b', 1);
      }
      ctx.restore();
    });
    if (S.msg) { ctx.save(); ctx.globalAlpha = C(S.msg.t / 0.3, 0, 1); TA.text(ctx, S.msg.s, W / 2, TB_Y - 14, 15, '#ffb3c1'); ctx.restore(); }
  }

  function drawBulb(ctx, x, y, col) {
    ctx.save();
    TA.glow(ctx, x, y - 3, 18, col, 0.35);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - 4, 8, 0, 6.283); ctx.fill();
    ctx.fillRect(x - 4, y + 3, 8, 4);
    ctx.fillStyle = '#5b6080'; ctx.fillRect(x - 4, y + 8, 8, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x - 4, y - 8, 3, 4);
    ctx.restore();
  }
  function drawHeart(ctx, x, y, r, col, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.3, x, y - r * 0.45);
    ctx.bezierCurveTo(x + r * 0.9, y - r * 1.3, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
    ctx.fill(); ctx.restore();
  }

  /* Lumi, the firefly who lights each picture */
  function drawLumi(ctx, x, y, s, mood, wing) {
    var bob = Math.sin(clock * 3) * 2, shakeX = mood === 'ouch' ? Math.sin(clock * 60) * 2.5 : 0;
    x += shakeX; y += bob;
    var jump = mood === 'joy' ? -Math.abs(Math.sin(clock * 9)) * 4 : 0; y += jump;
    ctx.save();
    TA.glow(ctx, x, y + 3 * s, 26 * s, mood === 'ouch' ? '#ff4f7b' : '#FFD166', 0.4 + 0.15 * Math.sin(clock * 4));
    /* wings */
    var fl = Math.sin(wing) * 0.5 + 0.5;
    ctx.fillStyle = 'rgba(53,217,242,0.55)';
    ctx.beginPath(); ctx.ellipse(x - 8 * s, y - 5 * s, 7 * s, (3 + fl * 3) * s, -0.5, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 8 * s, y - 5 * s, 7 * s, (3 + fl * 3) * s, 0.5, 0, 6.283); ctx.fill();
    /* antennae */
    ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 3 * s, y - 8 * s); ctx.quadraticCurveTo(x - 6 * s, y - 14 * s, x - 8 * s, y - 15 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 3 * s, y - 8 * s); ctx.quadraticCurveTo(x + 6 * s, y - 14 * s, x + 8 * s, y - 15 * s); ctx.stroke();
    ctx.fillStyle = '#c4b5fd'; ctx.beginPath(); ctx.arc(x - 8 * s, y - 15 * s, 1.8 * s, 0, 6.283); ctx.arc(x + 8 * s, y - 15 * s, 1.8 * s, 0, 6.283); ctx.fill();
    /* body */
    var gr = ctx.createRadialGradient(x - 3 * s, y - 3 * s, 1, x, y, 10 * s);
    gr.addColorStop(0, '#fff6d6'); gr.addColorStop(0.5, '#FFD166'); gr.addColorStop(1, '#e09b2d');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 9 * s, 0, 6.283); ctx.fill();
    /* face */
    var blink = (clock % 3.7) < 0.12;
    ctx.fillStyle = '#1a1030';
    if (mood === 'ouch') {
      ctx.strokeStyle = '#1a1030'; ctx.lineWidth = 1.5 * s;
      ctx.beginPath(); ctx.moveTo(x - 5 * s, y - 3 * s); ctx.lineTo(x - 2 * s, y - 1 * s); ctx.moveTo(x + 5 * s, y - 3 * s); ctx.lineTo(x + 2 * s, y - 1 * s); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y + 4 * s, 2 * s, 0, 6.283); ctx.fill();
    } else {
      if (blink) { ctx.fillRect(x - 5 * s, y - 2 * s, 3 * s, 1.2 * s); ctx.fillRect(x + 2 * s, y - 2 * s, 3 * s, 1.2 * s); }
      else { ctx.beginPath(); ctx.arc(x - 3.5 * s, y - 1.5 * s, 1.8 * s, 0, 6.283); ctx.arc(x + 3.5 * s, y - 1.5 * s, 1.8 * s, 0, 6.283); ctx.fill(); }
      ctx.strokeStyle = '#1a1030'; ctx.lineWidth = 1.3 * s;
      ctx.beginPath(); ctx.arc(x, y + 2 * s, (mood === 'joy' ? 3.2 : 2.2) * s, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.fillStyle = 'rgba(244,114,182,0.7)'; ctx.beginPath(); ctx.arc(x - 6 * s, y + 2 * s, 1.6 * s, 0, 6.283); ctx.arc(x + 6 * s, y + 2 * s, 1.6 * s, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- HUD and overlays ---------- */
  function drawTop(g, ctx) {
    if (!S || (DEBUG && window.__pixelLogicFast)) return;
    if (S.P && (S.phase === 'play' || S.phase === 'reveal' || S.phase === 'lost' || S.phase === 'done')) drawHud(ctx);
    if (S.phase === 'reveal') drawRevealCard(ctx);
    if (S.tip && S.phase === 'play') drawTip(ctx);
    var lu = S.lumi;
    if (S.phase !== 'gallery' && S.phase !== 'chapter' && S.phase !== 'pick') drawLumi(ctx, lu.x, lu.y, 1, lu.mood, lu.wing);
  }

  function drawHud(ctx) {
    ctx.save();
    var gr = ctx.createLinearGradient(0, 0, 0, HUD_H); gr.addColorStop(0, 'rgba(8,10,18,0.9)'); gr.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, HUD_H);
    var title, sub;
    var t = Math.floor(S.puzT), clk = Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60);
    if (S.mode === 'daily') { title = "TODAY'S PUZZLES"; sub = 'Picture ' + (S.dailyN + 1) + ' of 5 · ' + S.P.w + 'x' + S.P.h; }
    else if (S.ch >= ENCORE) { title = 'ENCORE'; sub = S.P.name + ' · ' + S.P.w + 'x' + S.P.h; }
    else { var ch = CHAPTERS[S.ch]; title = (ch.final ? 'FINAL · ' : 'CH ' + (S.ch + 1) + ' · ') + ch.name.toUpperCase(); sub = ch.final ? 'Light the last picture · 12x12' : 'Picture ' + (S.pi + 1) + ' of ' + ch.pics.length + ' · ' + S.P.w + 'x' + S.P.h; }
    TA.text(ctx, title, 12, 18, 14, tint(), 'left', '900');
    TA.text(ctx, sub + '  ·  ' + clk, 12, 38, 13, '#aab2d8', 'left', '700');
    /* hearts */
    for (var i = 0; i < 3; i++) {
      var full = i < S.hearts, pulse = full && S.hearts === 1 ? 1 + 0.12 * Math.sin(clock * 8) : 1;
      drawHeart(ctx, W - 150 + i * 24, 20, 8 * pulse, full ? '#ff4f7b' : '#3a3f5c', 1);
    }
    var m = mult();
    TA.text(ctx, S.streak ? 'STREAK x' + m.toFixed(2).replace(/\.?0+$/, '') : 'NO STREAK', W - 126, 41, 11, S.streak ? '#A3E635' : '#6b7192', 'center', '800');
    ctx.restore();
  }

  function wrapText(ctx, str, x, y, maxW, size, color, lh, weight) {
    ctx.font = (weight || '600') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) { var test = line ? line + ' ' + words[i] : words[i]; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test; }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', weight || '600');
    return lines.length;
  }

  function drawTip(ctx) {
    var tp = S.tip, T = TIPS[tp.id]; if (!T) return;
    var a = C(tp.t / 0.25, 0, 1) * (1 - C((tp.out || 0) / 0.3, 0, 1));
    var bottom = S.phase === 'reveal' ? 132 : Math.max(S.L.bottom + 12, TB_Y - 72);
    var h = 62, y = S.phase === 'reveal' ? 70 : Math.min(bottom, TB_Y - h - 6);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(17,21,34,0.95)'; TA.rrect(ctx, 14, y, W - 28, h, 12); ctx.fill();
    ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 1.5; ctx.stroke();
    TA.text(ctx, T.t, W / 2, y + 14, 12, '#FFD166', 'center', '900');
    wrapText(ctx, T.s, W / 2, y + 32, W - 70, 13, '#e6e9fb', 16, '600');
    ctx.restore();
    /* the very first tip points at a full row */
    if (tp.id === 'how' && S.P && S.phase === 'play') {
      var L = S.L, row = -1;
      for (var r = 0; r < S.P.h; r++) if (S.P.rows[r].length === 1 && S.P.rows[r][0].n === S.P.w && !S.rowDone[r]) { row = r; break; }
      if (row > -1) {
        ctx.save(); ctx.globalAlpha = a * (0.55 + 0.45 * Math.sin(clock * 5));
        ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3;
        TA.rrect(ctx, L.x0 - L.left + 2, L.y0 + row * L.cs + 2, L.gw + L.left - 4, L.cs - 4, 8); ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawRevealCard(ctx) {
    var R = S.reveal, t = S.phaseT, P = S.P, L = S.L;
    var a = C((t - 0.5) / 0.3, 0, 1);
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a;
    var name = P.name.toUpperCase();
    var ny = Math.max(HUD_H + 18, L.y0 - L.top - 22);
    ctx.font = '900 30px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(name, W / 2, ny); TA.text(ctx, name, W / 2, ny, 30, LIT[P.colors[0]], 'center', '900');
    var cx0 = 18, cw = W - 36, ch = 116, cy0 = H - 10 - ch;
    ctx.fillStyle = 'rgba(12,15,28,0.96)'; TA.rrect(ctx, cx0, cy0, cw, ch, 16); ctx.fill();
    ctx.strokeStyle = R.perfect ? '#A3E635' : 'rgba(139,92,246,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    /* one line of parts, then the total */
    var parts = [['Lit', R.clear, '#c9cfee'], ['Speed ' + fmt(R.time), R.speed, '#c9cfee']];
    if (R.perfect) parts.push(['Perfect', R.perf, '#A3E635']);
    var slot = cw / parts.length;
    parts.forEach(function (pt, i) {
      var ra = C((t - 0.7 - i * 0.18) / 0.2, 0, 1); ctx.globalAlpha = a * ra;
      var px = cx0 + slot * (i + 0.5);
      TA.text(ctx, pt[0], px, cy0 + 18, 12, '#8a92b8', 'center', '700');
      TA.text(ctx, '+' + pt[1], px, cy0 + 36, 16, pt[2] === '#A3E635' ? '#A3E635' : '#ffffff', 'center', '800');
    });
    var ta = C((t - 1.3) / 0.25, 0, 1); ctx.globalAlpha = a * ta;
    var line = 'x' + R.m.toFixed(2).replace(/\.?0+$/, '') + ' streak  =  +' + R.total;
    TA.text(ctx, line, W / 2, cy0 + 62, 19, R.perfect ? '#A3E635' : '#FFD166', 'center', '900');
    if (R.heart) { drawHeart(ctx, W / 2 - 98, cy0 + 84, 6, '#ff4f7b', a * ta); TA.text(ctx, '+1 heart for a perfect picture', W / 2 + 8, cy0 + 84, 12, '#ffb3c1', 'center', '700'); }
    else if (!R.perfect) TA.text(ctx, 'No mistakes and no hints build a streak', W / 2, cy0 + 84, 12, '#8a92b8', 'center', '700');
    else TA.text(ctx, 'Perfect streak: ' + S.streak, W / 2, cy0 + 84, 12, '#A3E635', 'center', '700');
    if (t > 1.4) { ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(clock * 4)); TA.text(ctx, 'Tap to continue', W / 2, cy0 + 104, 14, '#ffffff', 'center', '800'); }
    ctx.restore();
  }
  function fmt(t) { t = Math.floor(t); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); }

  /* small picture thumbnail */
  function thumb(ctx, p, x, y, size, lit) {
    var h = p.grid.length, w = p.grid[0].length, cs = size / Math.max(w, h), ox = x + (size - w * cs) / 2, oy = y + (size - h * cs) / 2;
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var v = p.grid[yy][xx]; if (!v) continue;
      ctx.fillStyle = lit ? INK[v] : 'rgba(120,130,170,0.18)';
      ctx.fillRect(ox + xx * cs, oy + yy * cs, cs + 0.4, cs + 0.4);
    }
  }

  function drawChapter(ctx) {
    var ch = CHAPTERS[S.ch], t = S.phaseT, a = C(t / 0.4, 0, 1), i;
    ctx.save(); ctx.globalAlpha = a;
    TA.text(ctx, ch.final ? 'THE FINAL PICTURE' : 'CHAPTER ' + (S.ch + 1), W / 2, 120, 16, '#aab2d8', 'center', '800');
    ctx.font = '900 38px system-ui, -apple-system, "Segoe UI", sans-serif';
    TA.glow(ctx, W / 2, 170, 160, ch.tint, 0.18);
    TA.text(ctx, ch.name, W / 2, 168, 36, ch.tint, 'center', '900');
    var size = ch.pics[0].grid.length;
    TA.text(ctx, size + 'x' + size + ' · ' + ch.pics.length + (ch.pics.length === 1 ? ' picture' : ' pictures') + (ch.colour ? ' · now in colour' : ''), W / 2, 206, 15, '#e6e9fb', 'center', '700');
    /* the gallery so far: chapters before this one lit */
    TA.text(ctx, 'YOUR GALLERY', W / 2, 262, 12, '#8a92b8', 'center', '800');
    var n = ALL_PICS.length, cols = 6, ts = 46, gapx = 12, gx = (W - (cols * ts + (cols - 1) * gapx)) / 2;
    for (i = 0; i < n; i++) {
      var p = ALL_PICS[i], cx = gx + (i % cols) * (ts + gapx), cy = 282 + Math.floor(i / cols) * (ts + 12);
      var lit = p.ch < S.ch || S.gallery.indexOf(p.name) > -1, isNext = p.ch === S.ch;
      ctx.fillStyle = 'rgba(17,21,34,0.9)'; TA.rrect(ctx, cx - 3, cy - 3, ts + 6, ts + 6, 7); ctx.fill();
      if (isNext) { ctx.strokeStyle = ch.tint; ctx.lineWidth = 1.5; ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin(clock * 4)); ctx.stroke(); ctx.globalAlpha = a; }
      if (lit) thumb(ctx, p, cx + 4, cy + 4, ts - 8, true);
      else TA.text(ctx, '?', cx + ts / 2, cy + ts / 2 + 1, 22, isNext ? ch.tint : '#3a4066', 'center', '900');
    }
    TA.text(ctx, 'Hearts refilled', W / 2, 470, 14, '#ffb3c1', 'center', '700');
    for (i = 0; i < 3; i++) drawHeart(ctx, W / 2 - 24 + i * 24, 496, 8, '#ff4f7b', a);
    if (t > 0.9) { ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(clock * 4)); TA.text(ctx, 'Tap to begin', W / 2, 560, 17, '#ffffff', 'center', '800'); }
    ctx.restore();
    drawLumi(ctx, W / 2 + Math.sin(clock * 1.2) * 120, 80 + Math.cos(clock * 2) * 10, 1.3, 'joy', S.lumi.wing);
  }

  function drawGallery(ctx) {
    var t = S.phaseT, a = C(t / 0.5, 0, 1), i;
    ctx.save(); ctx.globalAlpha = a;
    TA.glow(ctx, W / 2, 120, 220, '#FFD166', 0.2);
    TA.text(ctx, 'THE GALLERY IS LIT', W / 2, 92, 28, '#FFD166', 'center', '900');
    TA.text(ctx, 'You beat Lumigrid: all ' + ALL_PICS.length + ' pictures glow.', W / 2, 126, 14, '#e6e9fb', 'center', '700');
    var cols = 4, ts = 70, gapx = 14, gx = (W - (cols * ts + (cols - 1) * gapx)) / 2;
    for (i = 0; i < ALL_PICS.length; i++) {
      var p = ALL_PICS[i], cx = gx + (i % cols) * (ts + gapx), cy = 156 + Math.floor(i / cols) * (ts + 14);
      var la = C((t - 0.4 - i * 0.12) / 0.3, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(17,21,34,0.92)'; TA.rrect(ctx, cx - 3, cy - 3, ts + 6, ts + 6, 9); ctx.fill();
      ctx.strokeStyle = INK[p.grid.reduce(function (m, r) { return m || r.filter(function (v) { return v; })[0]; }, 0) || 1]; ctx.lineWidth = 1.5; ctx.globalAlpha = a * la; ctx.stroke();
      thumb(ctx, p, cx + 5, cy + 5, ts - 10, false);
      ctx.globalAlpha = a * la; thumb(ctx, p, cx + 5, cy + 5, ts - 10, true);
    }
    ctx.globalAlpha = a * C((t - 2.4) / 0.4, 0, 1);
    TA.text(ctx, 'Gallery bonus +' + (S.galleryBonus || 0), W / 2, 506, 18, '#A3E635', 'center', '900');
    TA.text(ctx, 'Encore: new glyphs go on for score', W / 2, 534, 13, '#aab2d8', 'center', '700');
    if (t > 2.6) { ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(clock * 4)); TA.text(ctx, 'Tap for the encore', W / 2, 580, 17, '#ffffff', 'center', '800'); }
    ctx.restore();
    drawLumi(ctx, W / 2 + Math.sin(clock * 1.5) * 140, 46 + Math.cos(clock * 3) * 8, 1.4, 'joy', S.lumi.wing);
  }

  function pickRects() {
    var n = S.unlocked + 1, out = [], h = 56, gap = 10, y0 = 150;
    for (var i = 0; i < n; i++) out.push({ ch: i, x: 30, y: y0 + i * (h + gap), w: W - 60, h: h });
    return out;
  }
  function drawPick(ctx) {
    var t = S.phaseT, a = C(t / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    TA.text(ctx, 'WHERE TO START?', W / 2, 92, 22, '#ffffff', 'center', '900');
    TA.text(ctx, 'Chapter 1 scores the most. Later chapters skip ahead.', W / 2, 120, 13, '#aab2d8', 'center', '600');
    pickRects().forEach(function (r, i) {
      var ch = CHAPTERS[r.ch], on = S.pickSel === i, sz = ch.pics[0].grid.length;
      ctx.fillStyle = on ? 'rgba(40,46,82,0.96)' : 'rgba(17,21,34,0.92)'; TA.rrect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.strokeStyle = ch.tint; ctx.lineWidth = on ? 3 : 1.5; ctx.globalAlpha = a * (on ? 1 : 0.6); ctx.stroke(); ctx.globalAlpha = a;
      TA.text(ctx, (ch.final ? 'Final' : 'Ch ' + (r.ch + 1)) + '  ' + ch.name, r.x + 18, r.y + r.h / 2 - 7, 17, ch.tint, 'left', '900');
      TA.text(ctx, sz + 'x' + sz + (ch.colour ? ' · colour' : '') + (r.ch === 0 ? ' · full run' : ''), r.x + 18, r.y + r.h / 2 + 13, 12, '#aab2d8', 'left', '700');
      thumb(ctx, ch.pics[0], r.x + r.w - 52, r.y + 8, 40, true);
    });
    ctx.restore();
    drawLumi(ctx, W / 2 + Math.sin(clock * 1.2) * 100, 50, 1.2, '', S.lumi.wing);
  }

  /* ---------- input ---------- */
  function continueTap(g) {
    if (S.phase === 'reveal' && S.phaseT > 1.4) { g.sfx('select'); advance(g); return true; }
    if (S.phase === 'chapter' && S.phaseT > 0.9) { g.sfx('select'); startPuzzle(g); return true; }
    if (S.phase === 'gallery' && S.phaseT > 2.6) { g.sfx('select'); S.ch = ENCORE; S.enc = 0; startPuzzle(g); return true; }
    return false;
  }
  function pickChapter(g, i) {
    S.ch = i; S.pi = 0; S.startCh = i; g.sfx('select');
    startPuzzle(g);
  }

  function down(g, p, e) {
    S.input = e && e.pointerType === 'mouse' ? 'mouse' : 'touch';
    if (S.phase === 'pick') {
      var rs = pickRects();
      for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y - 4 && p.y <= r.y + r.h + 4) { S.pickSel = i; pickChapter(g, r.ch); return; } }
      return;
    }
    if (continueTap(g)) return;
    if (S.phase !== 'play') return;
    if (S.tip && p.y > TB_Y - 80 && p.y < TB_Y - 4 && !cellAt(p.x, p.y, 0)) { S.tip.out = 0.01; return; }
    var b = buttonAt(p.x, p.y);
    if (b) { pressButton(g, b); return; }
    var c = cellAt(p.x, p.y, 4);
    if (!c) return;
    var kind = S.tool;
    if (e && e.pointerType === 'mouse' && e.button === 2) kind = 'mark';
    S.stroke = { sx: c.x, sy: c.y, ex: c.x, ey: c.y, axis: null, kind: kind, col: S.col, off: false };
    S.hover = c;
    TA.tone({ f: 520, d: 0.025, type: 'sine', v: 0.06 });
  }
  function move(g, p, dx, dy, e) {
    if (e && e.pointerType === 'mouse') S.input = 'mouse';
    if (S.phase === 'pick') { var rs = pickRects(); for (var i = 0; i < rs.length; i++) if (p.y >= rs[i].y && p.y <= rs[i].y + rs[i].h) S.pickSel = i; return; }
    if (S.phase !== 'play') return;
    var c = cellAt(p.x, p.y, 0);
    S.hover = c;
    var st = S.stroke; if (!st) return;
    var near = cellAt(p.x, p.y, 34);
    st.off = !near;
    if (!near) return;
    if (!st.axis && (near.x !== st.sx || near.y !== st.sy)) st.axis = Math.abs(near.x - st.sx) >= Math.abs(near.y - st.sy) ? 'row' : 'col';
    var px = st.ex, py = st.ey;
    if (st.axis === 'row') { st.ex = near.x; st.ey = st.sy; }
    else if (st.axis === 'col') { st.ex = st.sx; st.ey = near.y; }
    if (st.ex !== px || st.ey !== py) TA.tone({ f: 600 + lineOfStroke().length * 40, d: 0.02, type: 'sine', v: 0.04 });
  }
  function up(g, p, info, e) {
    var st = S.stroke;
    if (!st || S.phase !== 'play') { S.stroke = null; return; }
    S.stroke = null;
    if (st.off) { g.sfx('whoosh'); return; }
    commit(g, st);
    if (e && e.pointerType !== 'mouse') S.hover = null;
  }
  function commit(g, st) {
    var cells = lineOfStroke(st), k = 0;
    for (var i = 0; i < cells.length; i++) {
      if (S.known[idx(cells[i].x, cells[i].y)] !== -1) continue;
      if (!act(g, cells[i].x, cells[i].y, st.kind, st.col, k++)) break;
      if (S.phase !== 'play') break;
    }
  }

  function key(g, k) {
    if (S.phase === 'pick') {
      var n = S.unlocked + 1;
      if (k === 'ArrowUp' || k === 'KeyW') S.pickSel = (S.pickSel + n - 1) % n;
      if (k === 'ArrowDown' || k === 'KeyS') S.pickSel = (S.pickSel + 1) % n;
      var dg = /^Digit([1-9])$/.exec(k); if (dg && +dg[1] <= n) { pickChapter(g, +dg[1] - 1); return; }
      if (k === 'Space' || k === 'Enter') pickChapter(g, S.pickSel);
      return;
    }
    if (k === 'Space' || k === 'Enter') { if (continueTap(g)) return; }
    if (S.phase !== 'play') return;
    var P = S.P, cu = S.cursor, moved = false;
    if (/^(Arrow|Key[WASD]$)/.test(k)) {
      S.input = 'keys';
      if (k === 'ArrowLeft' || k === 'KeyA') cu.x = (cu.x + P.w - 1) % P.w;
      if (k === 'ArrowRight' || k === 'KeyD') cu.x = (cu.x + 1) % P.w;
      if (k === 'ArrowUp' || k === 'KeyW') cu.y = (cu.y + P.h - 1) % P.h;
      if (k === 'ArrowDown' || k === 'KeyS') cu.y = (cu.y + 1) % P.h;
      moved = true; g.sfx('tick');
      /* holding Space / F or X while moving paints along */
      if (g.keys.Space || g.keys.Enter || g.keys.KeyF) act(g, cu.x, cu.y, 'fill', S.col, 0);
      else if (g.keys.KeyX) act(g, cu.x, cu.y, 'mark', S.col, 0);
      return;
    }
    var dg2 = /^Digit([1-6])$/.exec(k);
    if (dg2 && +dg2[1] <= P.colors.length) { S.col = P.colors[+dg2[1] - 1]; S.tool = 'fill'; g.sfx('click'); return; }
    if (k === 'KeyC' || k === 'Tab') { var ci = P.colors.indexOf(S.col); S.col = P.colors[(ci + 1) % P.colors.length]; S.tool = 'fill'; g.sfx('click'); return; }
    if (k === 'KeyM') { S.tool = S.tool === 'mark' ? 'fill' : 'mark'; g.sfx('click'); return; }
    if (k === 'KeyH') { useHint(g); return; }
    if (k === 'Space' || k === 'Enter' || k === 'KeyF') { S.input = 'keys'; act(g, cu.x, cu.y, S.tool === 'mark' && k !== 'KeyF' ? 'mark' : 'fill', S.col, 0); return; }
    if (k === 'KeyX') { S.input = 'keys'; act(g, cu.x, cu.y, 'mark', S.col, 0); return; }
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__pixelLogic = function () { return S; };
    window.__pixelLogicCore = CORE;
    window.__pixelLogicApi = { buttons: buttons, pickRects: pickRects, chapters: CHAPTERS };
  }

  TA.run({
    slug: 'pixel-logic', width: W, height: H, maxScale: 1.3,
    waitAt: 0.765,
    coachIn: 'pill',
    waitForInput: true,
    waitText: 'Tap the game to begin',
    coach: 'Tap or drag along a row to light cells. Switch to ✕ to mark dark cells.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Five chapters from 5x5 to 10x10, a final 12x12 picture and the gallery, then endless encore glyphs.' },
      { id: 'daily', label: "Today's run", hint: 'Five picture puzzles, the same for everyone today, with three hearts for all five.' }
    ],
    seedSalt: 17,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) { S.lumi.wing += dt * 22; } },
    down: down, move: move, up: up, key: key,
    onMode: function (g) { newRun(g); }
  });
})();
