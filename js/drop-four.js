/* Glowstack: a four-in-a-row duel against a ladder of rival characters.
   Drop glowing discs into a standing grid of glass tubes. Get four of yours
   in a line (across, up or slanted) to win a game; win two of three games to
   beat a rival. Each rival thinks a little deeper and brings one new twist,
   one at a time: a board that tips sideways, a bomb disc, stone blocks, a
   wide board, a mirror disc that swaps its neighbours and a double play. Astra the Champion waits at the
   end, then Encore duels mix the twists for more points.
   Your own Spark disc (once a game) turns the disc under it to your colour:
   spend it to save a game, or keep it for a bonus.
   Rivals are beatable on purpose: shallow search, a chance of mistakes, and
   on the first rivals the cell where they win next is shown.
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, C = TA.clamp;
  var BG0 = '#080A12', BG1 = '#111522', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166';
  var ORANGE = '#FF9F43', DIM = '#8790b8', INK = '#e8ecff';
  var YOU = 1, RIV = 2, STONE = 3, MIRROR = 4;
  var BOARD_BOT = 488, HUD_Y = 106, STATUS_Y = 508;
  var SPARK_BTN = { x: 16, y: 530, w: 178, h: 74 };
  var LADDER = 8;

  /* ---------- rivals ---------- */
  var RIVALS = [
    { id: 'pip', name: 'Pip', look: 'blob', col: GREEN, depth: 1, miss: 0.5, rand: true, noise: 30, twists: [], show: 2,
      kicker: 'STAGE 1 OF 8', head: 'GOAL', lines: ['Get four cyan discs in a row:', 'across, up or slanted.', 'Pip makes plenty of mistakes.'] },
    { id: 'tilda', name: 'Tilda', look: 'tall', col: VIOLET, depth: 2, miss: 0.36, rand: true, noise: 16, twists: ['tilt'], show: 2,
      head: 'NEW: TIPPING BOARD', lines: ['Once a game the board tips sideways', 'and every row slides over.', 'Watch the countdown and plan for it.'] },
    { id: 'fuse', name: 'Fuse', look: 'bomb', col: ORANGE, depth: 2, miss: 0.3, rand: true, noise: 12, twists: ['bomb'], show: 1,
      head: 'NEW: BOMB DISC', lines: ['Fuse has one bomb each game.', 'It clears the whole column', 'it lands in, discs and all.'] },
    { id: 'moss', name: 'Moss', look: 'block', col: '#7fd18b', depth: 3, miss: 0.26, rand: true, noise: 10, twists: ['stones'], show: 0,
      head: 'NEW: STONE BLOCKS', lines: ['Stones fill some cells. Discs stack', 'on top of them, and no line', 'can run through a stone.'] },
    { id: 'vasta', name: 'Vasta', look: 'wide', col: BLUE, depth: 3, miss: 0.22, rand: true, noise: 10, twists: ['wide'], show: 0,
      head: 'NEW: WIDE BOARD', lines: ['Nine columns instead of seven:', 'more room to build, more ways', 'to make a line.'] },
    { id: 'mirra', name: 'Mirra', look: 'gem', col: '#c084fc', depth: 4, miss: 0.16, rand: false, noise: 8, twists: ['flip'], show: 0,
      head: 'NEW: MIRROR DISC', lines: ['Once a game Mirra drops a mirror disc.', 'It swaps the two discs either side of it,', 'then blocks lines like a stone.'] },
    { id: 'duo', name: 'Duo', look: 'twin', col: PINK, depth: 4, miss: 0.13, rand: false, noise: 8, twists: ['twin'], show: 0,
      head: 'NEW: DOUBLE PLAY', lines: ['Once a game Duo drops two discs', 'in one turn. The second disc', 'can never finish a line.'] },
    { id: 'astra', name: 'Astra', look: 'star', col: GOLD, depth: 5, miss: 0.08, rand: false, noise: 5, twists: ['stones', 'tilt', 'bomb'], show: 0, champ: true,
      kicker: 'FINAL: THE CHAMPION', head: 'ALL SHE HAS', lines: ['Stones, a bomb and a tipping board.', 'Astra looks five moves ahead,', 'strong but not perfect.'] }
  ];
  var TWIST_NAME = { tilt: 'Tipping board', bomb: 'Bomb disc', stones: 'Stone blocks', wide: 'Wide board', flip: 'Mirror disc', twin: 'Double play' };
  var POOL = ['tilt', 'bomb', 'stones', 'wide', 'flip', 'twin'];

  var S = null;

  /* ---------- board engine (pure; also used by the tests) ---------- */
  var shapeCache = {};
  function shape(Cn, Rn, stones) {
    var key = Cn + 'x' + Rn + ':' + stones.join(',');
    if (shapeCache[key]) return shapeCache[key];
    var isStone = {}, i, c, r, k;
    stones.forEach(function (s) { isStone[s] = true; });
    var wins = [], byCell = [];
    for (i = 0; i < Cn * Rn; i++) byCell.push([]);
    var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (r = 0; r < Rn; r++) for (c = 0; c < Cn; c++) for (k = 0; k < 4; k++) {
      var dc = dirs[k][0], dr = dirs[k][1], ec = c + dc * 3, er = r + dr * 3;
      if (ec < 0 || ec >= Cn || er < 0 || er >= Rn) continue;
      var q = [], ok = true;
      for (var s = 0; s < 4; s++) { var ii = (r + dr * s) * Cn + c + dc * s; if (isStone[ii]) ok = false; q.push(ii); }
      if (!ok) continue;
      var wi = wins.length; wins.push(q);
      for (s = 0; s < 4; s++) byCell[q[s]].push(wi);
    }
    var order = [], mid = (Cn - 1) / 2;
    for (c = 0; c < Cn; c++) order.push(c);
    order.sort(function (a, b) { return Math.abs(a - mid) - Math.abs(b - mid) || a - b; });
    var cw = [];
    for (c = 0; c < Cn; c++) cw.push(Math.max(0, 4 - Math.abs(c - mid)) * (Cn > 7 ? 2 : 3));
    var sh = { C: Cn, R: Rn, wins: wins, byCell: byCell, order: order, cw: cw };
    shapeCache[key] = sh;
    return sh;
  }
  function mkBoard(Cn, Rn, stones) {
    var b = { C: Cn, R: Rn, cells: new Int8Array(Cn * Rn), moves: 0, tiltAt: -1, tiltDir: -1, tilted: false, sh: shape(Cn, Rn, stones || []) };
    (stones || []).forEach(function (s) { b.cells[s] = STONE; });
    return b;
  }
  function clone(b) { return { C: b.C, R: b.R, cells: new Int8Array(b.cells), moves: b.moves, tiltAt: b.tiltAt, tiltDir: b.tiltDir, tilted: b.tilted, sh: b.sh }; }
  function top(b, c) { for (var r = 0; r < b.R; r++) if (!b.cells[r * b.C + c]) return r; return -1; }
  function legal(b) { var out = []; for (var c = 0; c < b.C; c++) if (top(b, c) >= 0) out.push(c); return out; }
  function winsThrough(b, i, s) {
    var L = b.sh.byCell[i], w = b.sh.wins, cl = b.cells;
    for (var k = 0; k < L.length; k++) { var q = w[L[k]]; if (cl[q[0]] === s && cl[q[1]] === s && cl[q[2]] === s && cl[q[3]] === s) return true; }
    return false;
  }
  function anyWin(b, s) {
    var w = b.sh.wins, cl = b.cells;
    for (var k = 0; k < w.length; k++) { var q = w[k]; if (cl[q[0]] === s && cl[q[1]] === s && cl[q[2]] === s && cl[q[3]] === s) return true; }
    return false;
  }
  /* maximal runs of 4 or more, for highlighting and the "more lines" bonus */
  function runs(b, s) {
    var out = [], dirs = [[1, 0], [0, 1], [1, 1], [1, -1]], Cn = b.C, Rn = b.R, cl = b.cells;
    function at(c, r) { return c >= 0 && c < Cn && r >= 0 && r < Rn && cl[r * Cn + c] === s; }
    for (var r = 0; r < Rn; r++) for (var c = 0; c < Cn; c++) {
      if (!at(c, r)) continue;
      for (var k = 0; k < 4; k++) {
        var dc = dirs[k][0], dr = dirs[k][1];
        if (at(c - dc, r - dr)) continue;
        var L = [], cc = c, rr = r;
        while (at(cc, rr)) { L.push(rr * Cn + cc); cc += dc; rr += dr; }
        if (L.length >= 4) out.push(L);
      }
    }
    return out;
  }
  /* tip the board: every row slides to one side (stones stay), then discs settle */
  function tiltMap(b) {
    var Cn = b.C, Rn = b.R, cl = b.cells, from = new Int16Array(Cn * Rn).fill(-1), next = new Int8Array(cl.length), r, c;
    for (var i = 0; i < cl.length; i++) if (cl[i] === STONE) next[i] = STONE;
    var dir = b.tiltDir;
    for (r = 0; r < Rn; r++) {
      // segments between stones
      var c0 = 0;
      while (c0 < Cn) {
        while (c0 < Cn && cl[r * Cn + c0] === STONE) c0++;
        var c1 = c0;
        while (c1 < Cn && cl[r * Cn + c1] !== STONE) c1++;
        var list = [];
        for (c = c0; c < c1; c++) if (cl[r * Cn + c]) list.push(r * Cn + c);
        for (var k = 0; k < list.length; k++) {
          var nc = dir < 0 ? c0 + k : c1 - list.length + k;
          next[r * Cn + nc] = cl[list[k]]; from[r * Cn + nc] = list[k];
        }
        c0 = c1;
      }
    }
    // gravity
    var fin = new Int8Array(cl.length), fromF = new Int16Array(cl.length).fill(-1);
    for (c = 0; c < Cn; c++) {
      var wr = 0;
      for (r = 0; r < Rn; r++) {
        var ii = r * Cn + c;
        if (next[ii] === STONE) { fin[ii] = STONE; wr = r + 1; }
        else if (next[ii]) { fin[wr * Cn + c] = next[ii]; fromF[wr * Cn + c] = from[ii]; wr++; }
      }
    }
    return { cells: fin, from: fromF };
  }
  function applyTilt(b) { var m = tiltMap(b); b.cells = m.cells; b.tilted = true; return m.from; }
  /* after any disc lands: does the tip happen now? returns 0, a winner, or -1 for a tie */
  function afterMove(b) {
    if (b.tiltAt > 0 && !b.tilted && b.moves >= b.tiltAt) {
      applyTilt(b);
      var y = anyWin(b, YOU), z = anyWin(b, RIV);
      if (y && z) return -1;
      if (y) return YOU;
      if (z) return RIV;
    }
    return 0;
  }
  /* the mirror disc swaps the two discs on its left and right (only when they differ) */
  function flipCells(b, i) {
    var Cn = b.C, c = i % Cn;
    if (c <= 0 || c >= Cn - 1) return [];
    var l = b.cells[i - 1], r = b.cells[i + 1];
    if ((l === YOU || l === RIV) && (r === YOU || r === RIV) && l !== r) return [i - 1, i + 1];
    return [];
  }
  function flipAround(b, i) {
    var n = flipCells(b, i);
    for (var k = 0; k < n.length; k++) b.cells[n[k]] = 3 - b.cells[n[k]];
    return n;
  }
  function evalB(b, s) {
    var w = b.sh.wins, cl = b.cells, o = 3 - s, v = 0, k, q, a, d;
    for (k = 0; k < w.length; k++) {
      q = w[k]; a = 0; d = 0;
      for (var j = 0; j < 4; j++) { var x = cl[q[j]]; if (x === s) a++; else if (x === o) d++; else if (x) { d = -9; break; } }
      if (d < 0) continue;
      if (d === 0) v += a === 3 ? 40 : a === 2 ? 6 : a;
      else if (a === 0) v -= d === 3 ? 46 : d === 2 ? 6 : d;
    }
    var cw = b.sh.cw, Cn = b.C;
    for (k = 0; k < cl.length; k++) { if (cl[k] === s) v += cw[k % Cn]; else if (cl[k] === o) v -= cw[k % Cn]; }
    return v;
  }
  var WIN = 100000;
  function nm(b, d, al, be, s) {
    var o = 3 - s, best = -1e9, any = false, order = b.sh.order, Cn = b.C;
    for (var k = 0; k < order.length; k++) {
      var c = order[k], r = top(b, c);
      if (r < 0) continue;
      any = true;
      var b2 = clone(b), i = r * Cn + c, v;
      b2.cells[i] = s; b2.moves++;
      if (winsThrough(b2, i, s)) v = WIN + d;
      else {
        var res = afterMove(b2);
        if (res === s) v = WIN + d; else if (res === o) v = -WIN - d; else if (res === -1) v = 0;
        else if (d <= 1) v = evalB(b2, s);
        else v = -nm(b2, d - 1, -be, -al, o);
      }
      if (v > best) best = v;
      if (v > al) al = v;
      if (al >= be) break;
    }
    return any ? best : 0;
  }
  /* value of a position where it is o's turn, from s's side */
  function valueAfter(b2, d, s) {
    if (d <= 0) return evalB(b2, s);
    if (!legal(b2).length) return 0;
    return -nm(b2, d, -1e9, 1e9, 3 - s);
  }
  /* one plain drop at the root */
  function rootDrop(b, c, s, d) {
    var r = top(b, c);
    if (r < 0) return null;
    var b2 = clone(b), i = r * b.C + c;
    b2.cells[i] = s; b2.moves++;
    if (winsThrough(b2, i, s)) return WIN + d + 1;
    var res = afterMove(b2);
    if (res === s) return WIN + d + 1;
    if (res === 3 - s) return -WIN - d - 1;
    if (res === -1) return 0;
    return valueAfter(b2, d - 1, s);
  }
  function judge(b2, s, d) {
    var mine = anyWin(b2, s), theirs = anyWin(b2, 3 - s);
    if (mine) return WIN + d + 1;
    if (theirs) return -WIN - d - 1;
    var res = afterMove(b2);
    if (res === s) return WIN + d + 1;
    if (res === 3 - s) return -WIN - d - 1;
    if (res === -1) return 0;
    return valueAfter(b2, d - 1, s);
  }
  function rootSpecial(b, kind, s, d) {
    var out = [], c, r, b2, i;
    if (kind === 'bomb') {
      for (c = 0; c < b.C; c++) {
        var n = 0;
        for (r = 0; r < b.R; r++) { var x = b.cells[r * b.C + c]; if (x === YOU || x === RIV) n++; }
        if (n < 1) continue;
        b2 = clone(b); bombCol(b2, c); b2.moves++;
        var res = afterMove(b2), v;
        if (res === s) v = WIN + d; else if (res === 3 - s) v = -WIN - d; else if (res === -1) v = 0; else v = valueAfter(b2, d - 1, s);
        out.push({ kind: 'bomb', c: c, v: v });
      }
    } else if (kind === 'flip') {
      for (c = 0; c < b.C; c++) {
        r = top(b, c); if (r < 0) continue;
        b2 = clone(b); i = r * b.C + c; b2.cells[i] = MIRROR; b2.moves++;
        flipAround(b2, i);
        if (anyWin(b2, s)) continue; /* a flip may never finish the flipper's line */
        out.push({ kind: 'flip', c: c, v: judge(b2, s, d) });
      }
    } else if (kind === 'spark') {
      for (c = 0; c < b.C; c++) {
        r = top(b, c); if (r < 1) continue;
        var below = (r - 1) * b.C + c;
        if (b.cells[below] !== 3 - s) continue;
        b2 = clone(b); i = r * b.C + c; b2.cells[i] = s; b2.cells[below] = s; b2.moves++;
        out.push({ kind: 'spark', c: c, v: judge(b2, s, d) });
      }
    } else if (kind === 'twin') {
      var dd = Math.max(1, d - 1);
      for (c = 0; c < b.C; c++) {
        r = top(b, c); if (r < 0) continue;
        b2 = clone(b); i = r * b.C + c; b2.cells[i] = s; b2.moves++;
        if (winsThrough(b2, i, s)) continue; /* a plain drop already wins */
        if (afterMove(b2)) continue;
        for (var c2 = 0; c2 < b.C; c2++) {
          var r2 = top(b2, c2); if (r2 < 0) continue;
          var b3 = clone(b2), i2 = r2 * b.C + c2; b3.cells[i2] = s; b3.moves++;
          if (winsThrough(b3, i2, s)) continue; /* the second disc may not finish a line */
          var res2 = afterMove(b3), v2;
          if (res2 === s) continue; else if (res2 === 3 - s) v2 = -WIN; else if (res2 === -1) v2 = 0; else v2 = valueAfter(b3, dd - 1, s);
          out.push({ kind: 'twin', c: c, c2: c2, v: v2 });
        }
      }
    }
    return out;
  }
  function bombCol(b, c) {
    var cleared = [];
    for (var r = 0; r < b.R; r++) { var i = r * b.C + c, x = b.cells[i]; if (x === YOU || x === RIV || x === MIRROR) { b.cells[i] = 0; cleared.push(i); } }
    // stones are pillars from the bottom, so nothing above needs to fall
    return cleared;
  }
  /* cells where side s wins with its next plain drop */
  function threats(b, s) {
    var out = [];
    for (var c = 0; c < b.C; c++) {
      var r = top(b, c); if (r < 0) continue;
      var i = r * b.C + c;
      b.cells[i] = s;
      if (winsThrough(b, i, s)) out.push(i);
      b.cells[i] = 0;
    }
    return out;
  }
  /* the best plain move for s with a search of depth d (used by rivals, the demo and the test bots) */
  function bestDrops(b, s, d, rnd, noise) {
    var out = [];
    legal(b).forEach(function (c) { out.push({ kind: 'drop', c: c, v: rootDrop(b, c, s, d) + (noise ? rnd() * noise : 0) }); });
    out.sort(function (a, b2) { return b2.v - a.v; });
    return out;
  }

  /* ---------- run setup ---------- */
  function rivalFor(stage, rng) {
    if (stage < LADDER) return RIVALS[stage];
    var k = stage - LADDER + 1, base = RIVALS[(k * 3 + rng.int(0, 6)) % 7];
    var pool = POOL.slice(), tw = [];
    while (tw.length < 2) tw.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
    return { id: base.id, name: base.name, look: base.look, col: base.col, depth: 5, miss: Math.max(0.03, 0.08 - k * 0.012), rand: false, noise: Math.max(2, 5 - k),
      twists: tw, show: 0, encore: k, kicker: 'ENCORE DUEL ' + k, head: 'POINTS x' + (1 + 0.25 * k).toFixed(2).replace(/0$/, ''),
      lines: [base.name + ' is back with two twists:', TWIST_NAME[tw[0]] + ' and ' + TWIST_NAME[tw[1]] + '.', 'Sudden death: one game decides it.'] };
  }
  function has(rv, t) { return rv.twists.indexOf(t) >= 0; }

  function newRun(g, demo) {
    S = {
      demo: demo, stage: 0, seen: {}, gamesWon: 0, linesMade: 0, sparksUsed: 0, best2: 0,
      queue: [], banner: null, card: null, toast: null, toastT: 0, hover: -1, cursor: 3, kbd: false,
      vis: null, tiltAng: 0, tiltTarget: 0, bombVis: null, mood: 'idle', moodT: 0, say: '', sayT: 0, blink: 2,
      t: 0, phase: 'turn', phaseT: 0, armed: false, lostFirst: false, champBeaten: false, dying: 0
    };
    startStage(g);
  }
  function startStage(g) {
    S.rv = rivalFor(S.stage, g.rng);
    S.toast = null; S.toastT = 0; S.say = ''; S.sayT = 0;
    S.wins = [0, 0]; S.game = 0; S.draws = 0; S.lostFirst = false;
    S.mult = S.rv.encore ? 1 + 0.25 * S.rv.encore : 1;
    newGame(g);
    if (!S.demo) { S.phase = 'intro'; S.card = { kind: 'intro', t: 0, pre: S.stage === 0 }; if (S.stage) g.sfx('whoosh'); }
    paintStats(g);
  }
  /* stone pillars stand on the floor, mirrored left and right so neither side is favoured */
  function stoneCells(Cn, rng, champ) {
    var out = [], cols;
    if (champ) cols = [[rng.chance(0.5) ? 1 : 2, 1]];
    else {
      cols = [[rng.int(0, 1), rng.int(1, 2)]];
      if (rng.chance(0.6)) cols.push([2, 1]);
    }
    cols.forEach(function (p) {
      for (var r = 0; r < p[1]; r++) { out.push(r * Cn + p[0]); out.push(r * Cn + (Cn - 1 - p[0])); }
    });
    return out;
  }
  function newGame(g) {
    var rv = S.rv, wide = has(rv, 'wide'), Cn = wide ? 9 : 7, Rn = 6;
    var stones = has(rv, 'stones') ? stoneCells(Cn, g.rng, rv.champ) : [];
    var b = mkBoard(Cn, Rn, stones);
    if (has(rv, 'tilt')) { b.tiltAt = rv.champ ? 14 : 10 + (wide ? 2 : 0); b.tiltDir = S.game % 2 ? 1 : -1; }
    S.b = b;
    S.turn = (S.game + (rv.encore ? rv.encore - 1 : 0)) % 2 === 0 ? YOU : RIV;
    S.spark = true; S.armed = false;
    S.sp = { bomb: has(rv, 'bomb'), flip: has(rv, 'flip'), twin: has(rv, 'twin') };
    S.youMoves = 0; S.rivMoves = 0; S.winLine = null; S.lastI = -1;
    S.vis = []; for (var i = 0; i < Cn * Rn; i++) S.vis.push({ a: 0, v: 0, ox: 0, oy: 0, flip: 0, prev: 0, pop: 0 });
    S.sparkDisc = -1; S.flipDisc = -1; S.colFlash = null; S.bombVis = null; S.landPending = -1;
    S.thinkT = 0.8; S.phase = 'turn'; S.queue = [];
    S.cursor = (Cn - 1) >> 1; S.hover = -1;
    S.tiltAng = 0; S.tiltTarget = 0;
    S.threatR = []; S.threatY = [];
    refreshThreats();
    paintStats(g);
  }
  function paintStats(g) {
    if (S.demo) return;
    g.stat('lvl', S.rv.encore ? 'E' + S.rv.encore : (S.stage + 1) + '/' + LADDER);
    g.stat('match', S.wins[0] + '-' + S.wins[1]);
  }

  /* ---------- layout ---------- */
  function L() {
    var b = S.b, cell = b.C > 7 ? 40 : 52, bw = b.C * cell, bh = b.R * cell;
    return { cell: cell, bx: (W - bw) / 2, by: BOARD_BOT - bh, bw: bw, bh: bh };
  }
  function cellXY(i, l) {
    l = l || L();
    var c = i % S.b.C, r = (i / S.b.C) | 0;
    return { x: l.bx + (c + 0.5) * l.cell, y: l.by + l.bh - (r + 0.5) * l.cell };
  }
  function colAt(x, y) {
    var l = L();
    if (y < 128 || y > 524) return -1;
    var c = Math.floor((x - l.bx) / l.cell);
    if (x < l.bx - 14 || x > l.bx + l.bw + 14) return -1;
    return C(c, 0, S.b.C - 1);
  }
  function inSpark(x, y) { var s = SPARK_BTN; return x >= s.x && x <= s.x + s.w && y >= s.y - 4 && y <= s.y + s.h + 8; }

  /* ---------- actions (animated through a small queue) ---------- */
  function push(fn, wait) { S.queue.push({ fn: fn, wait: wait, t: 0, on: false }); }
  function pushFront(list) { S.queue.splice.apply(S.queue, [1, 0].concat(list)); }
  function settled() {
    for (var i = 0; i < S.vis.length; i++) { var v = S.vis[i]; if (v.a > 0.5 || Math.abs(v.v) > 1 || Math.abs(v.ox) > 0.5 || Math.abs(v.oy || 0) > 0.5 || v.flip > 0) return false; }
    return !S.bombVis && Math.abs(S.tiltAng - S.tiltTarget) < 0.01;
  }
  function dropVisual(i) {
    var l = L(), p = cellXY(i, l);
    var v = S.vis[i]; v.a = p.y - (l.by - l.cell * 0.55); v.v = 120; v.ox = 0; v.flip = 0; v.pop = 0;
  }
  function placeDisc(g, s, c, kind) {
    var b = S.b, r = top(b, c), i = r * b.C + c;
    b.cells[i] = s; b.moves++;
    dropVisual(i);
    S.lastI = i;
    if (s === YOU) S.youMoves++; else S.rivMoves++;
    TA.tone({ f: 520 + c * 40, f2: 300 + c * 30, d: 0.12, type: 'triangle', v: 0.14 });
    S.landPending = i;
    return i;
  }
  function act(g, s, a) {
    S.hover = -1;
    var b = S.b;
    if (a.kind === 'drop') {
      push(function () { S.lastAct = { s: s, i: placeDisc(g, s, a.c), kind: 'drop' }; }, 'settle');
    } else if (a.kind === 'spark') {
      S.spark = false; S.armed = false; S.sparksUsed++;
      push(function () { S.lastAct = { s: s, i: placeDisc(g, s, a.c), kind: 'spark' }; S.sparkDisc = S.lastAct.i; }, 'settle');
      push(function () {
        var i = S.lastAct.i, below = i - b.C;
        var p = cellXY(i);
        g.sfx('power'); g.fx.burst(p.x, p.y, GOLD, 18, 200, 3, 0.5);
        if (below >= 0 && b.cells[below] === 3 - s) {
          flipVis(below, b.cells[below]); b.cells[below] = s;
          var q = cellXY(below); g.fx.ring(q.x, q.y, CYAN, 40, 0.4); g.fx.text(q.x, q.y - 26, 'Spark!', GOLD, 18);
        } else g.fx.text(p.x, p.y - 26, 'Spark fizzled', DIM, 14);
        S.lastAct.kind = 'any';
      }, 0.45);
    } else if (a.kind === 'flip') {
      S.sp.flip = false;
      push(function () { S.lastAct = { s: s, i: placeDisc(g, s, a.c), kind: 'flip' }; S.flipDisc = S.lastAct.i; }, 'settle');
      push(function () {
        var i = S.lastAct.i, p = cellXY(i);
        flipVis(i, b.cells[i]); b.cells[i] = MIRROR;
        var n = flipCells(b, i);
        n.forEach(function (k) { flipVis(k, b.cells[k]); });
        flipAround(b, i);
        g.sfx('spring'); g.fx.ring(p.x, p.y, '#c084fc', 70, 0.5); g.fx.shake(4, 0.2);
        say('Mirror!', 1.4); callout('MIRROR DISC', n.length ? 'The discs either side of it swapped places.' : 'Nothing to swap. It blocks lines now.', '#c084fc');
        S.lastAct.kind = 'any';
      }, 0.5);
    } else if (a.kind === 'bomb') {
      S.sp.bomb = false;
      push(function () {
        var l = L(), r = top(b, a.c); if (r < 0) r = b.R;
        var y = l.by + l.bh - (r + 0.5) * l.cell;
        S.bombVis = { c: a.c, x: l.bx + (a.c + 0.5) * l.cell, y: l.by - l.cell * 0.55, ty: Math.min(y, l.by + l.bh - 0.5 * l.cell), v: 120 };
        TA.tone({ f: 300, f2: 140, d: 0.2, type: 'sawtooth', v: 0.1 });
        say('Boom!', 1.4);
      }, 'settle');
      push(function () {
        var cleared = bombCol(b, a.c), l = L();
        b.moves++; S.rivMoves++;
        var x = l.bx + (a.c + 0.5) * l.cell;
        g.sfx('boom'); g.fx.shake(10, 0.4); g.fx.flash(ORANGE, 0.25); g.fx.hitstop(0.05);
        cleared.forEach(function (i) { var p = cellXY(i); g.fx.burst(p.x, p.y, b.cells[i] === 0 ? ORANGE : PINK, 10, 260, 3.4, 0.6); S.vis[i].a = 0; });
        g.fx.burst(x, l.by + l.bh / 2, GOLD, 26, 340, 4, 0.7);
        S.colFlash = { c: a.c, t: 0.5 };
        callout('BOMB DISC', 'Column ' + (a.c + 1) + ' was cleared.', ORANGE);
        S.lastAct = { s: s, i: -1, kind: 'none' };
      }, 0.55);
    } else if (a.kind === 'twin') {
      S.sp.twin = false;
      push(function () { S.lastAct = { s: s, i: placeDisc(g, s, a.c), kind: 'drop' }; say('Two at once!', 1.6); callout('DOUBLE PLAY', 'Duo drops a second disc right away.', PINK); }, 'settle');
      push(function () { resolve(g, s, true); }, 0);
      push(function () {
        var c2 = a.c2;
        if (top(b, c2) < 0) c2 = legal(b)[0];
        if (c2 == null) return;
        S.lastAct = { s: s, i: placeDisc(g, s, c2), kind: 'drop' };
      }, 'settle');
    }
    push(function () { resolve(g, s, false); }, 0);
  }
  function flipVis(i, prev) { var v = S.vis[i]; v.flip = 0.45; v.prev = prev; }

  /* after a move: wins, the tip, a full board or the next turn.
     mid: the first disc of a double play (the second disc follows in the queue). */
  function resolve(g, s, mid) {
    var b = S.b, la = S.lastAct || {};
    var mine = la.kind === 'drop' && la.i >= 0 ? winsThrough(b, la.i, s) : anyWin(b, s);
    if (mine) { endGame(g, s, 'line'); return; }
    if (la.kind === 'any' && anyWin(b, 3 - s)) { endGame(g, 3 - s, 'line'); return; }
    if (b.tiltAt > 0 && !b.tilted && b.moves >= b.tiltAt) {
      pushFront(tiltSeq(g, function () {
        var y = anyWin(b, YOU), z = anyWin(b, RIV); /* both lined up: a draw, played again */
        if (y && z) { endGame(g, 0, 'tiltdraw'); return; }
        if (y) { endGame(g, YOU, 'tilt'); return; }
        if (z) { endGame(g, RIV, 'tilt'); return; }
        if (!mid) nextTurn(g, s);
      }));
      return;
    }
    if (!mid) nextTurn(g, s);
  }
  function item(fn, wait) { return { fn: fn, wait: wait, t: 0, on: false }; }
  function tiltSeq(g, after) {
    var b = S.b;
    return [
      item(function () {
        S.tiltTarget = b.tiltDir * 0.2;
        g.sfx('whoosh'); TA.tone({ f: 120, f2: 70, d: 0.45, type: 'sawtooth', v: 0.12 });
        mood('happy', 1.2);
      }, 0.42),
      item(function () {
        var l = L(), from = applyTilt(b);
        S.vis = [];
        for (var i = 0; i < b.cells.length; i++) {
          var v = { a: 0, v: 0, ox: 0, oy: 0, flip: 0, prev: 0, pop: 0 }, f = from[i];
          if (f >= 0 && f !== i) { var pf = cellXY(f, l), pt = cellXY(i, l); v.ox = pf.x - pt.x; v.oy = pf.y - pt.y; }
          S.vis.push(v);
        }
        S.lastI = -1; S.sparkDisc = -1; S.flipDisc = -1;
        S.tiltTarget = 0;
        g.fx.shake(7, 0.35); TA.tone({ noise: true, f: 900, f2: 200, d: 0.3, v: 0.16 });
        callout('THE BOARD TIPPED', 'Every row slid ' + (b.tiltDir < 0 ? 'left.' : 'right.'), VIOLET);
      }, 'settle'),
      item(after, 0.1)
    ];
  }
  function nextTurn(g, s) {
    var b = S.b;
    if (!legal(b).length) { endGame(g, 0, 'full'); return; }
    S.turn = 3 - s;
    S.thinkT = S.demo ? 0.55 : 0.45 + g.rng() * 0.35;
    refreshThreats();
    if (!S.demo && S.turn === YOU) {
      if (S.threatR.length && S.rv.show && !S.seen.threat) { S.seen.threat = 1; callout('PINK RING', S.rv.name + ' wins there next turn. Block it!', PINK, 3.4); }
      else if (S.threatY.length && S.rv.show > 1 && !S.seen.mine) { S.seen.mine = 1; callout('CYAN RING', 'You win if you drop there!', CYAN, 3.2); }
      else if (S.spark && !S.seen.spark && S.youMoves >= 2) { S.seen.spark = 1; callout('YOUR SPARK DISC', 'Once a game: it turns the disc under it to yours.', GOLD, 3.6); S.sparkPulse = 3; }
      if (b.tiltAt > 0 && !b.tilted && b.tiltAt - b.moves <= 2 && !S.seen['tilt' + S.game]) { S.seen['tilt' + S.game] = 1; callout('TIP COMING', 'The board tips ' + (b.tiltDir < 0 ? 'LEFT' : 'RIGHT') + ' after ' + (b.tiltAt - b.moves) + ' more disc' + (b.tiltAt - b.moves > 1 ? 's.' : '.'), VIOLET, 2.6); }
    }
    if (S.turn === RIV && S.threatY.length) mood('worried', 1.5);
  }
  function refreshThreats() {
    S.threatR = threats(S.b, RIV);
    S.threatY = threats(S.b, YOU);
  }

  function endGame(g, w, how) {
    S.queue.length = 0; S.queue.push({ fn: function () {}, wait: 0, t: 0, on: true });
    S.phase = 'gameEnd'; S.phaseT = 3.1; S.turn = 0; S.toast = null; S.toastT = 0;
    var b = S.b, bn = { w: w, how: how, lines: [], t: 0 };
    if (w) {
      var rr = runs(b, w);
      S.winLine = rr; bn.runs = rr.length;
      rr.forEach(function (L2) { L2.forEach(function (i) { S.vis[i].pop = 1; }); });
    }
    if (S.demo) { S.phaseT = 1.6; S.banner = null; return; }
    if (w === YOU) {
      S.wins[0]++; S.gamesWon++;
      var sn = S.rv.encore ? LADDER + S.rv.encore : S.stage + 1, m = S.mult;
      var base = Math.round((200 + 100 * sn) * m), fast = Math.round(Math.max(0, 16 - S.youMoves) * 20 * m);
      var extra = Math.round(Math.max(0, bn.runs - 1) * 300 * m), saved = S.spark ? Math.round(150 * m) : 0;
      S.linesMade += bn.runs;
      bn.lines.push(['Game won', base]);
      if (fast) bn.lines.push(['Fast win: ' + S.youMoves + ' discs', fast]);
      if (extra) bn.lines.push([bn.runs >= 3 ? 'Triple line!' : 'Double line!', extra]);
      if (saved) bn.lines.push(['Spark saved', saved]);
      bn.total = base + fast + extra + saved;
      g.addScore(bn.total);
      g.sfx('win'); g.fx.flash(CYAN, 0.18); g.fx.shake(6, 0.3);
      S.winLine.forEach(function (L2) { L2.forEach(function (i, k) { var p = cellXY(i); g.fx.burst(p.x, p.y, k % 2 ? GOLD : CYAN, 12, 240, 3.2, 0.7); }); });
      if (bn.runs > 1) g.sfx('combo', 6);
      mood('sad', 2.4); say(['Oh no!', 'Nice one.', 'Hmph.', 'Again!'][(g.rng() * 4) | 0], 2);
      g.buzz(30);
    } else if (w === RIV) {
      S.wins[1]++;
      if (S.game === 0 || (S.wins[0] === 0 && S.wins[1] === 1)) S.lostFirst = true;
      g.sfx('hurt'); g.fx.shake(8, 0.35); g.fx.flash(PINK, 0.16);
      mood('happy', 2.6); say(['Got you!', 'Ha!', 'Four!', 'Mine!'][(g.rng() * 4) | 0], 2);
      g.buzz(60);
    } else {
      S.draws++;
      g.sfx('miss');
    }
    S.banner = bn;
    paintStats(g);
  }
  function afterGame(g) {
    S.banner = null;
    if (S.demo) { S.game++; newGame(g); return; }
    var need = S.rv.encore ? 1 : 2;
    if (S.wins[0] >= need) { winMatch(g); return; }
    if (S.wins[1] >= need) { loseMatch(g); return; }
    S.game = S.wins[0] + S.wins[1];
    newGame(g);
    var starter = S.turn === YOU ? 'You start' : S.rv.name + ' starts';
    callout('GAME ' + (S.game + 1) + (S.wins[0] === 1 && S.wins[1] === 1 ? ': DECIDER' : ''), starter + '. Score ' + S.wins[0] + '-' + S.wins[1] + '.', S.turn === YOU ? CYAN : PINK, 2.2);
  }
  function winMatch(g) {
    var sn = S.rv.encore ? LADDER + S.rv.encore : S.stage + 1, m = S.mult, lines = [];
    var mb = Math.round((S.rv.encore ? 250 : 400) * sn * m); lines.push([(S.rv.encore ? 'Encore duel won' : 'Beat ' + S.rv.name), mb]);
    if (S.wins[1] === 0 && !S.rv.encore) lines.push(['Clean sweep 2-0', Math.round(250 * m)]);
    if (S.lostFirst) lines.push(['Comeback!', Math.round(500 * m)]);
    if (S.rv.champ) lines.push(['Champion beaten', 3000]);
    var tot = 0; lines.forEach(function (x) { tot += x[1]; });
    g.addScore(tot);
    S.best2 = Math.max(S.best2, S.stage + 1);
    if (S.rv.champ) S.champBeaten = true;
    S.phase = 'clear'; S.card = { kind: 'clear', t: 0, lines: lines, total: tot, champ: !!S.rv.champ };
    g.sfx(S.rv.champ ? 'power' : 'win');
    if (S.rv.champ) { g.fx.flash(GOLD, 0.35); for (var k = 0; k < 6; k++) g.fx.burst(60 + k * 56, 260 + (k % 2) * 80, k % 2 ? GOLD : CYAN, 24, 320, 4, 1); }
    else g.fx.burst(W / 2, 300, GOLD, 30, 300, 3.6, 0.9);
  }
  function loseMatch(g) {
    S.phase = 'lost'; S.phaseT = 0.9;
  }
  function finish(g) {
    var where = S.rv.encore ? 'Encore duel ' + S.rv.encore : 'stage ' + (S.stage + 1) + ' of ' + LADDER;
    var msg = S.rv.encore ? S.rv.name + ' won ' + where + '.' : S.rv.name + ' won the match ' + S.wins[1] + '-' + S.wins[0] + ' at ' + where + '.';
    if (S.champBeaten) msg = 'You beat the Champion! ' + msg;
    g.over({ title: 'Match lost', message: msg, stats: [['Rival', S.rv.encore ? 'Encore ' + S.rv.encore : (S.stage + 1) + '/' + LADDER], ['Games won', S.gamesWon], ['Lines', S.linesMade]], delay: 600 });
  }
  function nextStage(g) {
    S.card = null;
    S.stage++;
    startStage(g);
  }

  /* ---------- rival brain ---------- */
  function rivalMove(g) {
    var b = S.b, rv = S.rv, rnd = g.rng, d = rv.depth;
    if (S.demo) d = 2;
    var drops = bestDrops(b, RIV, d, rnd, rv.noise);
    if (!drops.length) return null;
    var pick = drops[0];
    var miss = S.demo ? 0.25 : rv.miss;
    var mistake = rnd() < miss;
    if (mistake) {
      if (rv.rand || S.demo) {
        var ws = drops.map(function (x) { return 1 + 3 - Math.min(3, Math.abs(x.c - (b.C - 1) / 2)); }), tot = 0, k;
        ws.forEach(function (w) { tot += w; });
        var r = rnd() * tot;
        for (k = 0; k < ws.length; k++) { r -= ws[k]; if (r <= 0) break; }
        pick = drops[Math.min(k, drops.length - 1)];
      } else if (drops.length > 1 && drops[1].v > -WIN / 2) pick = drops[1];
    }
    if (S.demo) return pick;
    // specials: used when clearly better, or more readily as the game goes on
    var best = null;
    ['bomb', 'flip', 'twin'].forEach(function (kind) {
      if (!S.sp[kind]) return;
      var dd = kind === 'twin' ? Math.min(d, 3) : Math.min(d, 4);
      rootSpecial(b, kind, RIV, dd).forEach(function (o) { if (!best || o.v > best.v) best = o; });
    });
    if (best) {
      var margin = Math.max(12, 90 - 11 * S.rivMoves);
      var plain = drops[0].v;
      if (best.v > plain + margin || (plain < -WIN / 2 && best.v > plain) || (S.rivMoves >= 9 && best.v >= plain - 10)) pick = best;
    }
    return pick;
  }

  /* ---------- player input ---------- */
  function playerDrop(g, c) {
    if (S.phase !== 'turn' || S.turn !== YOU || S.queue.length || S.demo) return;
    var b = S.b;
    if (top(b, c) < 0) { g.sfx('miss'); g.fx.text(L().bx + (c + 0.5) * L().cell, 150, 'Full', DIM, 14); return; }
    S.turn = 0;
    act(g, YOU, { kind: S.armed && S.spark ? 'spark' : 'drop', c: c });
  }
  function toggleSpark(g) {
    if (S.demo || S.phase !== 'turn' || S.turn !== YOU) return;
    if (!S.spark) { g.sfx('miss'); callout('SPARK USED', 'You get a new Spark next game.', DIM, 1.6); return; }
    S.armed = !S.armed;
    g.sfx(S.armed ? 'select' : 'click');
    if (S.armed && !S.seen.armed) { S.seen.armed = 1; callout('SPARK ARMED', 'Your next disc turns the disc under it to yours.', GOLD, 2.6); }
  }
  function dismiss(g) {
    if (S.card && (S.card.t > 0.25 || S.card.pre)) {
      if (S.card.kind === 'intro') { S.card = null; S.phase = 'turn'; g.sfx('select'); if (S.turn === RIV) S.thinkT = 0.7; return true; }
      if (S.card.kind === 'clear') { g.sfx('select'); nextStage(g); return true; }
    }
    if (S.phase === 'gameEnd' && S.phaseT < 2.2) { S.phaseT = Math.min(S.phaseT, 0.12); return true; }
    if (S.phase === 'gameEnd') return true;
    return !!S.card;
  }

  /* ---------- feedback helpers ---------- */
  function callout(h, s, col, dur) { if (S.demo) return; S.toast = { h: h, s: s, col: col || GOLD, dur: dur || 2.4 }; S.toastT = dur || 2.4; }
  function mood(m, t) { S.mood = m; S.moodT = t || 1.5; }
  function say(s, t) { if (S.demo) return; S.say = s; S.sayT = t || 1.5; }

  /* ---------- update ---------- */
  function updateVis(g, dt) {
    var i, v, landed = false;
    for (i = 0; i < S.vis.length; i++) {
      v = S.vis[i];
      if (v.a > 0 || v.v < 0) {
        v.v += 2600 * dt; v.a -= v.v * dt;
        if (v.a <= 0) {
          v.a = 0;
          if (v.v > 260) { v.v = -v.v * 0.26; landed = true; } else v.v = 0;
        }
      }
      if (v.ox) { var sp = 900 * dt; v.ox = Math.abs(v.ox) <= sp ? 0 : v.ox - Math.sign(v.ox) * sp; }
      if (v.oy) { var sy = 700 * dt; v.oy = Math.abs(v.oy) <= sy ? 0 : v.oy - Math.sign(v.oy) * sy; }
      if (v.flip > 0) v.flip = Math.max(0, v.flip - dt);
      if (v.pop > 0 && S.phase === 'turn') v.pop = Math.max(0, v.pop - dt);
    }
    if (landed) {
      TA.tone({ noise: true, f: 700, f2: 150, d: 0.07, v: 0.12 });
      if (S.landPending >= 0 && !S.demo) {
        var p = cellXY(S.landPending), cl = S.b.cells[S.landPending];
        g.fx.burst(p.x, p.y + L().cell * 0.3, cl === YOU ? CYAN : PINK, 6, 120, 2.2, 0.35);
        S.landPending = -1;
      }
    }
    if (S.bombVis) {
      var bv = S.bombVis; bv.v += 2600 * dt; bv.y += bv.v * dt;
      if (bv.y >= bv.ty) { S.bombVis = null; }
    }
    S.tiltAng += (S.tiltTarget - S.tiltAng) * Math.min(1, dt * 6);
    if (Math.abs(S.tiltAng - S.tiltTarget) < 0.01) S.tiltAng = S.tiltTarget;
    if (S.colFlash) { S.colFlash.t -= dt; if (S.colFlash.t <= 0) S.colFlash = null; }
  }
  function updateCosmetics(dt) {
    if (!S) return;
    S.t += dt;
    if (S.toastT > 0) S.toastT -= dt;
    if (S.sayT > 0) S.sayT -= dt;
    if (S.moodT > 0) { S.moodT -= dt; if (S.moodT <= 0) S.mood = 'idle'; }
    if (S.sparkPulse > 0) S.sparkPulse -= dt;
    S.blink -= dt; if (S.blink < -0.12) S.blink = 2 + Math.random() * 3;
    if (S.card) S.card.t += dt;
    if (S.banner) S.banner.t += dt;
  }
  function update(g, dt) {
    updateCosmetics(dt);
    updateVis(g, dt);
    if (S.queue.length) {
      var q = S.queue[0];
      if (!q.on) { q.on = true; q.fn(); }
      if (S.queue[0] !== q) return;
      q.t += dt;
      if (q.wait === 'settle' ? settled() : q.t >= q.wait) S.queue.shift();
      return;
    }
    if (S.phase === 'turn') {
      if (S.turn === RIV || (S.demo && S.turn === YOU)) {
        S.thinkT -= dt;
        if (S.turn === RIV && !S.demo && S.thinkT > 0 && ((S.t * 4) | 0) !== ((S.t * 4 - dt * 4) | 0)) g.sfx('tick');
        if (S.thinkT <= 0) {
          var side = S.turn, mv;
          if (side === YOU) { var dd = bestDrops(S.b, YOU, 2, g.rng, 10); mv = g.rng() < 0.25 ? dd[(g.rng() * dd.length) | 0] : dd[0]; }
          else mv = rivalMove(g);
          S.turn = 0;
          if (mv) act(g, side, mv); else endGame(g, 0, 'full');
        }
      }
    } else if (S.phase === 'gameEnd') {
      S.phaseT -= dt;
      if (S.phaseT <= 0) afterGame(g);
    } else if (S.phase === 'clear') {
      /* waits for a tap; on its own after a while */
      if (S.card && S.card.t > 9) nextStage(g);
    } else if (S.phase === 'lost') {
      S.phaseT -= dt;
      if (S.phaseT <= 0) { S.phase = 'done'; finish(g); }
    }
  }

  /* ---------- drawing ---------- */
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
  var bgCanvas = null, starsL = null;
  function bgBase() {
    if (bgCanvas) return bgCanvas;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, BG0); gr.addColorStop(0.55, BG1); gr.addColorStop(1, '#0b0e1a');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, col) { var g2 = x.createRadialGradient(cx, cy, 6, cx, cy, r); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(200, 330, 330, 'rgba(77,141,255,0.16)');
    blob(40, 120, 200, 'rgba(139,92,246,0.18)');
    blob(380, 560, 220, 'rgba(244,114,182,0.12)');
    // floor grid in perspective
    x.strokeStyle = 'rgba(139,92,246,0.16)'; x.lineWidth = 1;
    for (var k = -10; k <= 10; k++) { x.beginPath(); x.moveTo(200 + k * 14, 500); x.lineTo(200 + k * 70, H); x.stroke(); }
    for (var j = 0; j < 7; j++) { var yy = 500 + Math.pow(j / 6, 1.8) * 140; x.globalAlpha = 0.5 + j * 0.06; x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
    bgCanvas = c; return c;
  }
  function stars() {
    if (starsL) return starsL;
    var r = TA.rng(404); starsL = [];
    for (var i = 0; i < 70; i++) starsL.push({ x: r() * W, y: r() * 480, s: 0.6 + r() * 1.4, p: r() * 6.28, sp: 0.5 + r() * 1.5, z: r() < 0.5 ? 6 : 14 });
    return starsL;
  }
  function drawBg(ctx, t) {
    ctx.drawImage(bgBase(), 0, 0);
    var st = stars();
    for (var i = 0; i < st.length; i++) {
      var s = st[i], y = (s.y + t * s.z) % 480;
      ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * s.sp + s.p));
      ctx.fillStyle = i % 5 ? '#cfd8ff' : CYAN;
      ctx.fillRect(s.x, y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    // aurora ribbons
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 2; k++) {
      ctx.strokeStyle = k ? 'rgba(139,92,246,0.10)' : 'rgba(53,217,242,0.08)'; ctx.lineWidth = 26 - k * 8;
      ctx.beginPath();
      for (var x = -10; x <= W + 10; x += 20) {
        var yy = 70 + k * 34 + Math.sin(x * 0.018 + t * (0.4 + k * 0.25) + k * 2) * 16;
        if (x < 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function discColor(v) { return v === YOU ? CYAN : v === RIV ? PINK : '#5b6386'; }
  function drawDisc(ctx, x, y, r, v, opts) {
    opts = opts || {};
    if (v === STONE) {
      ctx.fillStyle = '#2a3050'; TA.rrect(ctx, x - r * 1.12, y - r * 1.12, r * 2.24, r * 2.24, 7); ctx.fill();
      var gs = ctx.createLinearGradient(x, y - r, x, y + r); gs.addColorStop(0, '#5a6388'); gs.addColorStop(1, '#343b5c');
      ctx.fillStyle = gs; TA.rrect(ctx, x - r, y - r, r * 2, r * 2, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.6); ctx.lineTo(x - r * 0.1, y - r * 0.1); ctx.lineTo(x - r * 0.35, y + r * 0.4); ctx.moveTo(x + r * 0.2, y + r * 0.6); ctx.lineTo(x + r * 0.55, y + r * 0.15); ctx.stroke();
      return;
    }
    var col = discColor(v), sx = opts.sx == null ? 1 : opts.sx;
    if (!opts.noGlow) glow(ctx, x, y, r * 2.1, col, opts.ghost ? 0.25 : 0.55 + (opts.pop || 0) * 0.45);
    ctx.save();
    ctx.translate(x, y); ctx.scale(Math.max(0.06, sx), 1);
    if (opts.ghost) ctx.globalAlpha = 0.42;
    var gr = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.28, v === YOU ? '#a6f3ff' : '#ffc4e4'); gr.addColorStop(1, v === YOU ? '#1aa6c4' : '#c2427f');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, 6.2832); ctx.stroke();
    if (opts.mark === 'spark') { star(ctx, 0, 0, r * 0.5, r * 0.22, GOLD); }
    else if (opts.mark === 'flip') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0.4, 5.2); ctx.stroke(); }
    ctx.restore();
  }
  function star(ctx, x, y, R, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    for (var k = 0; k < 10; k++) { var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  function drawBoard(g, ctx) {
    var b = S.b, l = L(), t = S.t, i, c, r;
    var cx = l.bx + l.bw / 2, cy = l.by + l.bh / 2;
    ctx.save();
    if (S.tiltAng) { ctx.translate(cx, cy + l.bh / 2); ctx.rotate(S.tiltAng); ctx.translate(-cx, -cy - l.bh / 2); }
    // frame
    glow(ctx, cx, cy, l.bw * 0.75, VIOLET, 0.35);
    ctx.fillStyle = 'rgba(14,18,36,0.92)'; TA.rrect(ctx, l.bx - 10, l.by - 10, l.bw + 20, l.bh + 20, 18); ctx.fill();
    var fr = ctx.createLinearGradient(l.bx, l.by, l.bx + l.bw, l.by + l.bh); fr.addColorStop(0, BLUE); fr.addColorStop(0.5, VIOLET); fr.addColorStop(1, PINK);
    ctx.strokeStyle = fr; ctx.lineWidth = 2.5; TA.rrect(ctx, l.bx - 10, l.by - 10, l.bw + 20, l.bh + 20, 18); ctx.stroke();
    // feet
    ctx.fillStyle = 'rgba(139,92,246,0.5)'; TA.rrect(ctx, l.bx - 2, l.by + l.bh + 10, 16, 8, 3); ctx.fill(); TA.rrect(ctx, l.bx + l.bw - 14, l.by + l.bh + 10, 16, 8, 3); ctx.fill();
    // tubes
    var hov = S.phase === 'turn' && S.turn === YOU && !S.demo && !S.queue.length ? (S.kbd ? S.cursor : S.hover) : -1;
    for (c = 0; c < b.C; c++) {
      var tx = l.bx + c * l.cell + 3, tw = l.cell - 6;
      var on = c === hov, full = top(b, c) < 0;
      ctx.fillStyle = on ? 'rgba(53,217,242,0.13)' : 'rgba(255,255,255,0.035)';
      TA.rrect(ctx, tx, l.by + 2, tw, l.bh - 4, tw / 2); ctx.fill();
      if (S.colFlash && S.colFlash.c === c) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var cf = ctx.createLinearGradient(0, l.by, 0, l.by + l.bh); cf.addColorStop(0, 'rgba(255,209,102,0)'); cf.addColorStop(0.6, 'rgba(255,159,67,0.9)'); cf.addColorStop(1, 'rgba(255,209,102,1)');
        ctx.globalAlpha = S.colFlash.t / 0.5; ctx.fillStyle = cf; TA.rrect(ctx, tx, l.by + 2, tw, l.bh - 4, tw / 2); ctx.fill(); ctx.restore();
      }
      ctx.strokeStyle = on ? (full ? 'rgba(255,90,110,0.6)' : 'rgba(53,217,242,0.75)') : 'rgba(150,170,255,0.16)'; ctx.lineWidth = on ? 2 : 1;
      TA.rrect(ctx, tx, l.by + 2, tw, l.bh - 4, tw / 2); ctx.stroke();
      // glass shine
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(tx + tw * 0.18, l.by + 14, 3, l.bh - 28);
    }
    // empty slots
    var rad = l.cell * 0.38;
    for (i = 0; i < b.cells.length; i++) {
      if (b.cells[i]) continue;
      var p = cellXY(i, l);
      ctx.strokeStyle = 'rgba(150,170,255,0.12)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.55, 0, 6.2832); ctx.stroke();
    }
    // threat rings (fair: only cells playable right now)
    var showR = S.rv.show >= 1 && !S.demo && S.phase === 'turn', showY = S.rv.show >= 2 && !S.demo && S.phase === 'turn' && S.turn === YOU;
    if (showR) S.threatR.forEach(function (k) {
      var p = cellXY(k, l), pu = 0.5 + 0.5 * Math.sin(t * 7);
      glow(ctx, p.x, p.y, rad * 2.2, PINK, 0.3 + pu * 0.3);
      ctx.strokeStyle = PINK; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * (0.95 + pu * 0.12), 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
      TA.text(ctx, '!', p.x, p.y + 1, 20, PINK, 'center', '900');
    });
    if (showY) S.threatY.forEach(function (k) {
      if (S.threatR.indexOf(k) >= 0) return;
      var p = cellXY(k, l), pu = 0.5 + 0.5 * Math.sin(t * 6 + 1);
      ctx.strokeStyle = CYAN; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * (0.9 + pu * 0.12), 0, 6.2832); ctx.stroke();
      star(ctx, p.x, p.y, rad * 0.34, rad * 0.15, CYAN);
    });
    // spark preview: which disc would turn
    if (hov >= 0 && S.armed && S.spark) {
      var rr2 = top(b, hov);
      if (rr2 > 0 && b.cells[(rr2 - 1) * b.C + hov] === RIV) {
        var pp = cellXY((rr2 - 1) * b.C + hov, l);
        ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(pp.x, pp.y, rad * 1.15, 0, 6.2832); ctx.stroke();
      }
    }
    // discs
    ctx.save();
    ctx.beginPath(); ctx.rect(l.bx - 8, l.by - l.cell * 1.2, l.bw + 16, l.bh + l.cell * 1.2 + 8); ctx.clip();
    for (i = 0; i < b.cells.length; i++) {
      var v = b.cells[i], vi = S.vis[i];
      if (!v) continue;
      var q = cellXY(i, l), x = q.x + (vi.ox || 0), y = q.y - vi.a + (vi.oy || 0);
      if (v === STONE) { drawDisc(ctx, x, y, rad * 1.05, STONE); continue; }
      if (v === MIRROR && !(vi.flip > 0)) { drawMirror(ctx, x, y, rad, t); continue; }
      var sx = 1, shown = v;
      if (vi.flip > 0) { var f = 1 - vi.flip / 0.45; sx = Math.abs(Math.cos(f * Math.PI)); if (f < 0.5) shown = vi.prev; }
      var pop = vi.pop > 0 ? (S.phase === 'gameEnd' || S.phase === 'lost' || S.phase === 'done' ? 0.6 + 0.4 * Math.sin(t * 9) : vi.pop) : 0;
      var mark = i === S.sparkDisc ? 'spark' : i === S.flipDisc ? 'flip' : null;
      drawDisc(ctx, x, y, rad * (1 + pop * 0.08), shown, { sx: sx, pop: pop, mark: mark });
      if (i === S.lastI && S.phase === 'turn' && !S.demo) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.2832); ctx.fill(); }
    }
    ctx.restore();
    // winning lines
    if (S.winLine && (S.phase === 'gameEnd' || S.phase === 'lost' || S.phase === 'done')) {
      var lw = S.banner && S.banner.w === RIV ? PINK : GOLD;
      S.winLine.forEach(function (L2) {
        var a = cellXY(L2[0], l), z = cellXY(L2[L2.length - 1], l);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = lw; ctx.globalAlpha = 0.35; ctx.lineWidth = 16; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke();
        ctx.globalAlpha = 0.95; ctx.lineWidth = 4; ctx.strokeStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke();
        ctx.restore();
      });
    }
    // bomb on its way down
    if (S.bombVis) drawBomb(ctx, S.bombVis.x, S.bombVis.y, rad, t);
    ctx.restore();
    // drop preview above the board
    if (hov >= 0 && !S.card) {
      var px = l.bx + (hov + 0.5) * l.cell, py = l.by - l.cell * 0.55 + Math.sin(t * 5) * 2;
      var fullC = top(b, hov) < 0;
      drawDisc(ctx, px, py, rad * 0.92, YOU, { ghost: fullC, mark: S.armed && S.spark ? 'spark' : null });
      ctx.fillStyle = fullC ? 'rgba(255,90,110,0.7)' : 'rgba(53,217,242,0.7)';
      ctx.beginPath(); ctx.moveTo(px - 7, l.by - 6); ctx.lineTo(px + 7, l.by - 6); ctx.lineTo(px, l.by + 2); ctx.fill();
    }
  }
  /* Mirra's flip disc becomes a mirror: it belongs to nobody and blocks lines */
  function drawMirror(ctx, x, y, r, t) {
    glow(ctx, x, y, r * 2, '#c084fc', 0.45);
    var gr = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    gr.addColorStop(0, '#f3edff'); gr.addColorStop(0.45, '#9aa3c7'); gr.addColorStop(0.55, '#d9d2f5'); gr.addColorStop(1, '#5d5a86');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - r * 0.45, y); ctx.lineTo(x + r * 0.45, y); ctx.moveTo(x - r * 0.45, y); ctx.lineTo(x - r * 0.22, y - r * 0.2); ctx.moveTo(x + r * 0.45, y); ctx.lineTo(x + r * 0.22, y + r * 0.2); ctx.stroke();
  }
  function drawBomb(ctx, x, y, r, t) {
    glow(ctx, x, y, r * 2.4, ORANGE, 0.6);
    ctx.fillStyle = '#26203a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = ORANGE; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = '#c9b79c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + r * 0.4, y - r * 0.8); ctx.quadraticCurveTo(x + r * 0.9, y - r * 1.4, x + r * 0.5, y - r * 1.6); ctx.stroke();
    glow(ctx, x + r * 0.5, y - r * 1.6, 10 + Math.sin(t * 30) * 3, GOLD, 0.9);
    TA.text(ctx, '!', x, y + 1, r * 0.9, ORANGE, 'center', '900');
  }

  /* rival characters: each its own shape, eyes follow your column, mood shows on the face */
  function drawChar(ctx, rv, x, y, s, t, opts) {
    opts = opts || {};
    var col = rv.col, bob = Math.sin(t * 2.2) * 2.5, md = opts.mood || 'idle';
    y += bob;
    glow(ctx, x, y, s * 2.3, col, 0.5);
    ctx.save(); ctx.translate(x, y);
    var lean = opts.lean || 0; ctx.rotate(lean);
    var body = ctx.createRadialGradient(-s * 0.3, -s * 0.4, s * 0.1, 0, 0, s * 1.2);
    body.addColorStop(0, '#ffffff'); body.addColorStop(0.25, col); body.addColorStop(1, shade(col));
    ctx.fillStyle = body; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
    var look = rv.look, k;
    ctx.beginPath();
    if (look === 'blob') {
      for (k = 0; k <= 24; k++) { var a = k / 24 * 6.2832, rr = s * (1 + 0.06 * Math.sin(a * 3 + t * 3)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.92 + s * 0.05); }
    } else if (look === 'tall') {
      ctx.ellipse(0, 0, s * 0.78, s * 1.08, 0, 0, 6.2832);
    } else if (look === 'bomb') {
      ctx.arc(0, s * 0.08, s, 0, 6.2832);
    } else if (look === 'block') {
      TA.rrect(ctx, -s, -s * 0.9, s * 2, s * 1.85, s * 0.32);
    } else if (look === 'wide') {
      ctx.ellipse(0, s * 0.1, s * 1.35, s * 0.82, 0, 0, 6.2832);
    } else if (look === 'gem') {
      ctx.moveTo(0, -s * 1.1); ctx.lineTo(s * 1.0, -s * 0.2); ctx.lineTo(0, s * 1.05); ctx.lineTo(-s * 1.0, -s * 0.2); ctx.closePath();
    } else if (look === 'twin') {
      ctx.arc(-s * 0.55, 0, s * 0.72, 0, 6.2832); ctx.moveTo(s * 1.27, 0); ctx.arc(s * 0.55, 0, s * 0.72, 0, 6.2832);
    } else if (look === 'star') {
      for (k = 0; k < 10; k++) { var a2 = -Math.PI / 2 + k * Math.PI / 5, r3 = k % 2 ? s * 0.62 : s * 1.12; ctx.lineTo(Math.cos(a2) * r3, Math.sin(a2) * r3 + s * 0.08); }
      ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
    // details
    if (look === 'blob') { ctx.strokeStyle = GREEN; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -s * 0.86); ctx.quadraticCurveTo(s * 0.2, -s * 1.3, s * 0.45, -s * 1.25); ctx.stroke(); ctx.fillStyle = GREEN; ctx.beginPath(); ctx.ellipse(s * 0.45, -s * 1.25, 6, 3.5, -0.4, 0, 6.2832); ctx.fill(); }
    if (look === 'tall') { ctx.strokeStyle = '#d9c8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -s * 1.06); ctx.lineTo(Math.sin(t * 3) * 6, -s * 1.5); ctx.stroke(); glow(ctx, Math.sin(t * 3) * 6, -s * 1.5, 9, PINK, 0.9); }
    if (look === 'bomb') { ctx.strokeStyle = '#d8c7a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.85); ctx.quadraticCurveTo(s * 0.7, -s * 1.4, s * 0.3, -s * 1.55); ctx.stroke(); glow(ctx, s * 0.3, -s * 1.55, 9 + Math.sin(t * 25) * 3, GOLD, 1); }
    if (look === 'block') { ctx.fillStyle = 'rgba(30,60,40,0.35)'; ctx.beginPath(); ctx.arc(-s * 0.55, s * 0.5, 4, 0, 6.2832); ctx.arc(s * 0.6, -s * 0.55, 3, 0, 6.2832); ctx.fill(); }
    if (look === 'gem') { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-s, -s * 0.2); ctx.lineTo(s, -s * 0.2); ctx.moveTo(0, -s * 1.1); ctx.lineTo(0, s * 1.05); ctx.stroke(); }
    if (look === 'star') { ctx.fillStyle = GOLD; ctx.strokeStyle = '#fff4c7'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-s * 0.42, -s * 0.7); ctx.lineTo(-s * 0.42, -s * 1.05); ctx.lineTo(-s * 0.2, -s * 0.85); ctx.lineTo(0, -s * 1.15); ctx.lineTo(s * 0.2, -s * 0.85); ctx.lineTo(s * 0.42, -s * 1.05); ctx.lineTo(s * 0.42, -s * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    // faces
    var faces = look === 'twin' ? [-s * 0.55, s * 0.55] : [0], es = look === 'twin' ? 0.62 : 1;
    var lookX = C(opts.lookX || 0, -1, 1), lookY = md === 'think' ? -0.7 : 0.2;
    faces.forEach(function (fx0, fi) {
      var ex = s * 0.33 * es, ey = -s * 0.12, er = s * 0.21 * es, blink = opts.blink;
      for (var e = -1; e <= 1; e += 2) {
        var xx = fx0 + e * ex;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(xx, ey, er, blink ? er * 0.12 : er * (md === 'happy' ? 0.7 : 1), 0, 0, 6.2832); ctx.fill();
        if (!blink) { ctx.fillStyle = '#141629'; ctx.beginPath(); ctx.arc(xx + lookX * er * 0.45 + (md === 'think' ? Math.sin(t * 2 + fi) * er * 0.3 : 0), ey + lookY * er * 0.45, er * 0.5, 0, 6.2832); ctx.fill(); }
        if (md === 'worried' || md === 'sad') { ctx.strokeStyle = '#141629'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xx - er, ey - er * 1.25 + (e < 0 ? er * 0.4 : 0)); ctx.lineTo(xx + er, ey - er * 1.25 + (e > 0 ? er * 0.4 : 0)); ctx.stroke(); }
      }
      ctx.strokeStyle = '#141629'; ctx.lineWidth = 2.5 * es + 0.5; ctx.lineCap = 'round';
      var my = s * 0.36;
      ctx.beginPath();
      if (md === 'happy') { ctx.arc(fx0, my - s * 0.1 * es, s * 0.24 * es, 0.2, Math.PI - 0.2); }
      else if (md === 'sad') { ctx.arc(fx0, my + s * 0.16 * es, s * 0.2 * es, Math.PI + 0.3, -0.3); }
      else if (md === 'worried') { ctx.moveTo(fx0 - s * 0.16 * es, my); ctx.quadraticCurveTo(fx0, my - 4, fx0 + s * 0.16 * es, my + 2); }
      else if (md === 'think') { ctx.moveTo(fx0 - s * 0.1 * es, my); ctx.lineTo(fx0 + s * 0.12 * es, my - 1); }
      else { ctx.arc(fx0, my - s * 0.14 * es, s * 0.16 * es, 0.5, Math.PI - 0.5); }
      ctx.stroke();
    });
    ctx.restore();
  }
  function shade(hex) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g2 = (n >> 8) & 255, b = n & 255;
    return 'rgb(' + (r * 0.35 | 0) + ',' + (g2 * 0.35 | 0) + ',' + (b * 0.4 | 0) + ')';
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(ctx, S.t);
    drawBoard(g, ctx);
  }

  function panel(ctx, x, y, w, h, stroke, fill) {
    ctx.fillStyle = fill || 'rgba(10,13,28,0.92)'; TA.rrect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = stroke || 'rgba(139,92,246,0.6)'; ctx.lineWidth = 2; TA.rrect(ctx, x, y, w, h, 16); ctx.stroke();
  }
  function pips(ctx, x, y, n, col, align) {
    for (var k = 0; k < (S.rv.encore ? 1 : 2); k++) {
      var px = align === 'right' ? x - k * 18 : x + k * 18;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, y, 6.5, 0, 6.2832); ctx.stroke();
      if (k < n) { glow(ctx, px, y, 14, col, 0.8); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, y, 5, 0, 6.2832); ctx.fill(); }
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var t = S.t, rv = S.rv, b = S.b, l = L();
    // rival character on top
    var hov = S.kbd ? S.cursor : S.hover;
    var lookX = hov >= 0 ? (hov - (b.C - 1) / 2) / ((b.C - 1) / 2) : Math.sin(t * 0.7) * 0.5;
    var md = S.mood;
    if (S.phase === 'turn' && S.turn === RIV && !S.queue.length && md === 'idle') md = 'think';
    drawChar(ctx, rv, 200, 46, 27, t, { mood: md, lookX: lookX, blink: S.blink < 0, lean: rv.look === 'tall' ? S.tiltAng * 1.5 : 0 });
    if (S.demo) return;
    if (S.sayT > 0) {
      ctx.globalAlpha = C(S.sayT / 0.25, 0, 1);
      ctx.font = '800 14px system-ui, -apple-system, "Segoe UI", sans-serif';
      var sw = ctx.measureText(S.say).width + 22;
      panel(ctx, 244, 20, sw, 30, rv.col, 'rgba(10,13,28,0.95)');
      ctx.fillStyle = 'rgba(10,13,28,0.95)'; ctx.beginPath(); ctx.moveTo(246, 38); ctx.lineTo(234, 46); ctx.lineTo(250, 44); ctx.fill();
      TA.text(ctx, S.say, 244 + sw / 2, 35, 14, INK, 'center', '800');
      ctx.globalAlpha = 1;
    }
    // info strip: stage + rival, match pips (fades while a callout covers it)
    var ta = S.toast && S.toastT > 0 ? C(S.toastT / 0.3, 0, 1) * C((S.toast.dur - S.toastT) / 0.15, 0, 1) : 0;
    ctx.globalAlpha = 1 - ta;
    ctx.fillStyle = 'rgba(10,13,28,0.78)'; TA.rrect(ctx, 10, HUD_Y - 20, W - 20, 40, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(150,170,255,0.18)'; ctx.lineWidth = 1; TA.rrect(ctx, 10, HUD_Y - 20, W - 20, 40, 14); ctx.stroke();
    var stageTxt = rv.encore ? 'ENCORE ' + rv.encore : rv.champ ? 'FINAL' : 'STAGE ' + (S.stage + 1) + '/' + LADDER;
    TA.text(ctx, stageTxt, 22, HUD_Y - 7, 10.5, rv.champ ? GOLD : DIM, 'left', '800');
    TA.text(ctx, 'vs ' + rv.name, 22, HUD_Y + 8, 15, rv.col, 'left', '900');
    TA.text(ctx, 'YOU', 168, HUD_Y - 7, 10, CYAN, 'center', '800');
    pips(ctx, 159, HUD_Y + 8, S.wins[0], CYAN, 'left');
    TA.text(ctx, rv.encore ? 'ONE GAME' : 'WIN 2 OF 3', 250, HUD_Y - 7, 10, rv.encore ? GREEN : DIM, 'center', '800');
    var tw = rv.twists.length ? rv.twists.map(function (x) { return TWIST_NAME[x]; }).join(' + ') : 'Classic';
    if (rv.twists.length > 1) tw = rv.twists.length + ' twists';
    TA.text(ctx, tw, 250, HUD_Y + 8, 11, INK, 'center', '700');
    TA.text(ctx, rv.name.toUpperCase(), 360, HUD_Y - 7, 10, PINK, 'center', '800');
    pips(ctx, 369, HUD_Y + 8, S.wins[1], PINK, 'right');
    ctx.globalAlpha = 1;
    // toast callout over the strip
    if (S.toast && S.toastT > 0) {
      var a = C(S.toastT / 0.3, 0, 1) * C((S.toast.dur - S.toastT) / 0.15, 0, 1);
      ctx.globalAlpha = a;
      panel(ctx, 14, HUD_Y - 24, W - 28, 48, S.toast.col, 'rgba(8,10,22,0.97)');
      TA.text(ctx, S.toast.h, W / 2, HUD_Y - 8, 13, S.toast.col, 'center', '900');
      TA.text(ctx, S.toast.s, W / 2, HUD_Y + 10, 12, INK, 'center', '700');
      ctx.globalAlpha = 1;
    }
    // status line (kept clear of the kit's start prompt until the run begins)
    if (g.begun && !S.card) {
      var st = '', sc = INK;
      if (S.phase === 'turn') {
        if (S.turn === YOU && !S.queue.length) { st = S.armed ? 'Spark armed: pick a column' : 'Your turn: tap a column'; sc = S.armed ? GOLD : CYAN; }
        else if (S.turn === RIV) { st = rv.name + ' is thinking' + '...'.slice(0, 1 + ((t * 3) | 0) % 3); sc = PINK; }
      }
      if (b.tiltAt > 0 && !b.tilted && S.phase === 'turn') {
        var left = b.tiltAt - b.moves;
        st = (st ? st + ' · ' : '') + (left > 0 ? 'tip ' + (b.tiltDir < 0 ? 'left' : 'right') + ' in ' + left : 'tipping!');
      }
      if (st) TA.text(ctx, st, W / 2, STATUS_Y, 14, sc, 'center', '800');
    }
    drawButtons(g, ctx);
    if (S.banner) drawBanner(g, ctx);
    if (S.card) drawCard(g, ctx);
  }

  function drawButtons(g, ctx) {
    var s = SPARK_BTN, t = S.t, myTurn = S.phase === 'turn' && S.turn === YOU && !S.queue.length;
    var on = S.spark, armed = S.armed && S.spark;
    ctx.fillStyle = armed ? 'rgba(255,209,102,0.2)' : 'rgba(14,18,36,0.9)'; TA.rrect(ctx, s.x, s.y, s.w, s.h, 18); ctx.fill();
    var pulse = S.sparkPulse > 0 ? 0.5 + 0.5 * Math.sin(t * 10) : 0;
    ctx.strokeStyle = on ? (armed ? GOLD : 'rgba(255,209,102,' + (0.55 + pulse * 0.45).toFixed(2) + ')') : 'rgba(130,140,180,0.3)'; ctx.lineWidth = armed ? 3 : 2;
    TA.rrect(ctx, s.x, s.y, s.w, s.h, 18); ctx.stroke();
    if (armed || pulse) glow(ctx, s.x + 34, s.y + s.h / 2, 40, GOLD, 0.5 + pulse * 0.3);
    drawDisc(ctx, s.x + 34, s.y + s.h / 2, 17, YOU, { mark: 'spark', ghost: !on, noGlow: !on });
    TA.text(ctx, on ? (armed ? 'ARMED' : 'SPARK') : 'SPARK USED', s.x + 62, s.y + 26, 15, on ? GOLD : DIM, 'left', '900');
    TA.text(ctx, on ? 'turns the disc under it' : 'new one next game', s.x + 62, s.y + 46, 10.5, on ? INK : DIM, 'left', '600');
    if (on && !myTurn) { ctx.fillStyle = 'rgba(8,10,18,0.35)'; TA.rrect(ctx, s.x, s.y, s.w, s.h, 18); ctx.fill(); }
    // rival's tricks panel
    var x = 206, y = s.y, w = 178, h = s.h, rv = S.rv;
    ctx.fillStyle = 'rgba(14,18,36,0.9)'; TA.rrect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(244,114,182,0.35)'; ctx.lineWidth = 2; TA.rrect(ctx, x, y, w, h, 18); ctx.stroke();
    var items = [];
    if (has(rv, 'bomb')) items.push(['Bomb', S.sp.bomb, ORANGE]);
    if (has(rv, 'flip')) items.push(['Mirror disc', S.sp.flip, '#c084fc']);
    if (has(rv, 'twin')) items.push(['Double play', S.sp.twin, PINK]);
    if (S.b.tiltAt > 0) items.push(['Tip ' + (S.b.tiltDir < 0 ? 'left' : 'right'), !S.b.tilted, VIOLET, S.b.tilted ? 0 : S.b.tiltAt - S.b.moves]);
    if (has(rv, 'stones')) items.push(['Stones', null, '#8a93b8']);
    if (has(rv, 'wide')) items.push(['9 columns', null, BLUE]);
    TA.text(ctx, rv.name.toUpperCase() + "'S TRICKS", x + w / 2, y + 15, 10, PINK, 'center', '800');
    if (!items.length) TA.text(ctx, 'none: just four in a row', x + w / 2, y + 42, 11.5, DIM, 'center', '700');
    items.slice(0, 3).forEach(function (it, k) {
      var yy = y + 33 + k * 15 - (items.length === 1 ? -8 : items.length === 2 ? -4 : 0);
      ctx.fillStyle = it[2]; ctx.beginPath(); ctx.arc(x + 18, yy, 4.5, 0, 6.2832); ctx.fill();
      var label = it[0] + (it[1] === true ? (it[3] != null ? (it[3] > 0 ? ' in ' + it[3] : ': now') : ': ready') : it[1] === false ? ': used' : '');
      TA.text(ctx, label, x + 30, yy, 11.5, it[1] === false ? DIM : INK, 'left', '700');
    });
  }

  function drawBanner(g, ctx) {
    if (S.banner.t < 0.7) return; /* let the winning line show first */
    var bn = S.banner, a = C((bn.t - 0.7) / 0.2, 0, 1), w = 300, x = (W - w) / 2, y = 222;
    var lines = bn.lines.length, h = bn.w === YOU ? 74 + lines * 20 : 96;
    ctx.globalAlpha = a;
    var col = bn.w === YOU ? CYAN : bn.w === RIV ? PINK : DIM;
    panel(ctx, x, y, w, h, col, 'rgba(8,10,22,0.93)');
    var title = bn.w === YOU ? (bn.how === 'tilt' ? 'THE TIP WON IT!' : 'YOU WIN THE GAME!') : bn.w === RIV ? S.rv.name.toUpperCase() + (bn.how === 'tilt' ? ' WINS ON THE TIP' : ' WINS THE GAME') : bn.how === 'tiltdraw' ? 'BOTH LINED UP: DRAW' : 'BOARD FULL: DRAW';
    TA.text(ctx, title, W / 2, y + 26, 18, col, 'center', '900');
    if (bn.w === YOU) {
      bn.lines.forEach(function (ln, k) {
        var yy = y + 52 + k * 20, show = bn.t > 0.95 + k * 0.18;
        if (!show) return;
        TA.text(ctx, ln[0], x + 22, yy, 13, INK, 'left', '700');
        TA.text(ctx, '+' + ln[1], x + w - 22, yy, 13, GOLD, 'right', '900');
      });
      TA.text(ctx, S.rv.encore ? 'Encore duel ' + S.rv.encore : 'Match ' + S.wins[0] + '-' + S.wins[1], W / 2, y + h - 14, 11, DIM, 'center', '700');
    } else {
      var done = S.wins[1] >= (S.rv.encore ? 1 : 2);
      TA.text(ctx, bn.w === RIV ? (S.rv.encore ? 'Sudden death: the run ends here' : 'Match ' + S.wins[0] + '-' + S.wins[1] + (done ? '' : ': you can still take it')) : 'Same game again', W / 2, y + 56, 13, INK, 'center', '700');
      if (bn.w === RIV && !done) TA.text(ctx, 'Next game: ' + ((S.wins[0] + S.wins[1]) % 2 === 0 ? 'you start' : S.rv.name + ' starts'), W / 2, y + 76, 11.5, DIM, 'center', '700');
    }
    ctx.globalAlpha = 1;
  }

  function drawCard(g, ctx) {
    var cd = S.card, rv = S.rv, a = C(cd.t / 0.25, 0, 1), x = 26, w = W - 52, y = 150, h = 336;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,7,14,0.55)'; ctx.fillRect(0, 0, W, H);
    if (cd.kind === 'intro') {
      panel(ctx, x, y, w, h, rv.champ ? GOLD : rv.col, 'rgba(9,12,26,0.97)');
      TA.text(ctx, rv.kicker || 'STAGE ' + (S.stage + 1) + ' OF ' + LADDER, W / 2, y + 26, 12, rv.champ ? GOLD : DIM, 'center', '900');
      drawChar(ctx, rv, W / 2, y + 80, 30, S.t, { mood: 'happy', lookX: Math.sin(S.t) * 0.6, blink: S.blink < 0 });
      TA.text(ctx, (rv.champ ? 'Astra the Champion' : rv.name), W / 2, y + 138, 26, rv.col, 'center', '900');
      TA.text(ctx, rv.head, W / 2, y + 170, 13, rv.encore ? GREEN : rv.twists.length ? GOLD : CYAN, 'center', '900');
      rv.lines.forEach(function (ln, k) { TA.text(ctx, ln, W / 2, y + 194 + k * 19, 13.5, INK, 'center', '600'); });
      TA.text(ctx, rv.encore ? (S.turn === YOU ? 'You start this one.' : rv.name + ' starts this one.') : 'Best of 3. You start games 1 and 3.', W / 2, y + 266, 12, DIM, 'center', '700');
      var pu = 0.6 + 0.4 * Math.sin(S.t * 4);
      ctx.globalAlpha = a * pu;
      TA.text(ctx, g.begun ? 'Tap to start' : '', W / 2, y + 302, 16, CYAN, 'center', '900');
      ctx.globalAlpha = a;
    } else if (cd.kind === 'clear') {
      panel(ctx, x, y, w, h, GOLD, 'rgba(9,12,26,0.97)');
      TA.text(ctx, cd.champ ? 'YOU BEAT THE CHAMPION!' : 'RIVAL BEATEN!', W / 2, y + 32, cd.champ ? 20 : 22, GOLD, 'center', '900');
      drawChar(ctx, rv, W / 2, y + 88, 28, S.t, { mood: 'sad', lookX: 0, blink: S.blink < 0 });
      TA.text(ctx, rv.encore ? 'Encore duel ' + rv.encore + ' won' : 'You beat ' + rv.name + ' ' + S.wins[0] + '-' + S.wins[1], W / 2, y + 142, 15, INK, 'center', '800');
      cd.lines.forEach(function (ln, k) {
        var yy = y + 172 + k * 21;
        TA.text(ctx, ln[0], x + 30, yy, 13.5, INK, 'left', '700');
        TA.text(ctx, '+' + ln[1], x + w - 30, yy, 13.5, GOLD, 'right', '900');
      });
      var nx = S.stage + 1 < LADDER ? 'Next: ' + RIVALS[S.stage + 1].name + (RIVALS[S.stage + 1].champ ? ' the Champion' : '') : 'Next: Encore duels, one game each';
      TA.text(ctx, nx, W / 2, y + 268, 13, DIM, 'center', '700');
      var pu2 = 0.6 + 0.4 * Math.sin(S.t * 4);
      ctx.globalAlpha = a * pu2;
      TA.text(ctx, 'Tap to go on', W / 2, y + 302, 16, CYAN, 'center', '900');
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- kit hookup ---------- */
  TA.run({
    slug: 'drop-four', width: W, height: H, maxScale: 1.25,
    waitForInput: true,
    coach: 'Phone or mouse: tap a column to drop a disc, tap Spark first to use it. Keys: arrows pick a column, Space drops, S arms the Spark.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Climb the ladder of eight rivals, then Encore duels.' },
      { id: 'daily', label: "Today's run", hint: 'The same boards and rival luck for everyone today.' }
    ],
    seedSalt: 44,
    setup: function (g) { newRun(g, false); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (g.state() === 'ready') {
        if (!S || !S.demo) newRun(g, true);
        update(g, dt);
      } else { updateCosmetics(dt); updateVis(g, dt); }
    },
    down: function (g, p) {
      if (!S || S.demo) return;
      S.press = { x: p.x, y: p.y, spark: inSpark(p.x, p.y) };
      var c = colAt(p.x, p.y);
      if (c >= 0) { S.hover = c; S.kbd = false; }
    },
    move: function (g, p) {
      if (!S || S.demo) return;
      var c = colAt(p.x, p.y);
      if (c >= 0 && (g.ptr.down || g.ptr.type === 'mouse')) { S.hover = c; S.kbd = false; }
      else if (!g.ptr.down && g.ptr.type === 'mouse') S.hover = -1;
    },
    up: function (g, p) {
      if (!S || S.demo) return;
      var pr = S.press; S.press = null;
      if (dismiss(g)) return;
      if (pr && pr.spark && inSpark(p.x, p.y)) { toggleSpark(g); return; }
      var c = colAt(p.x, p.y);
      if (c >= 0) { S.cursor = c; playerDrop(g, c); }
      if (g.ptr.type !== 'mouse') S.hover = -1;
    },
    key: function (g, k) {
      if (!S || S.demo) return;
      if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter' || k === 'ArrowDown') {
        if (dismiss(g)) return;
        S.kbd = true; playerDrop(g, S.cursor); return;
      }
      if (k === 'ArrowLeft' || k === 'KeyA') { S.kbd = true; S.cursor = (S.cursor + S.b.C - 1) % S.b.C; g.sfx('tick'); return; }
      if (k === 'ArrowRight' || k === 'KeyD') { S.kbd = true; S.cursor = (S.cursor + 1) % S.b.C; g.sfx('tick'); return; }
      if (k === 'KeyS' || k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyE') { toggleSpark(g); return; }
      var m = /^(?:Digit|Numpad)([1-9])$/.exec(k);
      if (m) { var c = +m[1] - 1; if (dismiss(g)) return; if (c < S.b.C) { S.kbd = true; S.cursor = c; playerDrop(g, c); } }
    }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__drop = function () { return S; };
    window.__dropApi = { mkBoard: mkBoard, clone: clone, top: top, legal: legal, winsThrough: winsThrough, anyWin: anyWin, runs: runs, afterMove: afterMove,
      applyTilt: applyTilt, flipAround: flipAround, bombCol: bombCol, nm: nm, rootDrop: rootDrop, rootSpecial: rootSpecial, bestDrops: bestDrops, threats: threats,
      evalB: evalB, RIVALS: RIVALS, rivalFor: rivalFor, stoneCells: stoneCells, layout: function () { return L(); }, jump: function (n) { S.stage = n; startStage(TA.current); }, cellXY: function (i) { return cellXY(i); }, SPARK_BTN: SPARK_BTN };
  }
})();
