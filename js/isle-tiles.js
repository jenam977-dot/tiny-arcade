/* Atoll Atlas — a calm island-building tile game.
   Drop shaped pieces of land on a sea grid. Every piece carries forest,
   field, village or lake squares, and the board scores as a whole: forests
   of 3 or more score 2 a square, fields score 1, villages score 2 for each
   field touching them, a lake with no sea touching it scores 3 a square.
   One new rule per chart (lighthouses, harbours, volcanoes), seven charts to
   the Archipelago, then Open Sea charts go on.
   Every chart is checked before you see it: a beam search plays the exact
   board and pieces, and the goal is set below the best score it found, so
   every goal can be reached.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 420, H = 720;
  var TOPB = 84, BX = 24, BY = 92, BS = 372, TY = 474;
  var LIFT = 78, BANK = 4, BIG_BONUS = 6, FINAL = 7, SALT = 61;
  /* square kinds */
  var SEA = 0, FOR = 1, FLD = 2, VIL = 3, LAK = 4, LIT = 5, HAR = 6, VOL = 7, ROK = 8;
  var KNAME = { forest: FOR, field: FLD, village: VIL, lake: LAK, light: LIT, harbour: HAR };
  var COL = { 1: '#A3E635', 2: '#FFD166', 3: '#F472B6', 4: '#35D9F2', 5: '#FFE9A8', 6: '#4D8DFF', 7: '#FF7A59' };
  var BASE = { 1: '#16300f', 2: '#33290c', 3: '#341230', 4: '#0b2f3d', 5: '#262140', 6: '#0f2147', 7: '#2c0f12' };
  /* score categories: field forest village lake light harbour ash bonus */
  var CAT_COL = ['#FFD166', '#A3E635', '#F472B6', '#35D9F2', '#FFE9A8', '#4D8DFF', '#FF7A59', '#FFD166'];
  var CAT_WORD = ['field', 'forest', 'village', 'lake', 'lighthouse', 'harbour', 'ash', 'bonus'];

  /* ---------- the seven charts ---------- */
  var STAGES = [
    { name: 'First Shore', n: 6, kinds: ['forest', 'field'], rocks: 0, volc: 0, pieces: 7, big: 0, light: 0, harbour: 0, frac: 0.5, tip: 'start' },
    { name: 'Hamlet Bay', n: 7, kinds: ['forest', 'field', 'village'], rocks: 2, volc: 0, pieces: 8, big: 1, light: 0, harbour: 0, frac: 0.58, tip: 'village' },
    { name: 'Still Lakes', n: 7, kinds: ['forest', 'field', 'village', 'lake'], rocks: 2, volc: 0, pieces: 9, big: 1, light: 0, harbour: 0, frac: 0.62, tip: 'lake' },
    { name: 'Beacon Point', n: 8, kinds: ['forest', 'field', 'village', 'lake'], rocks: 3, volc: 0, pieces: 10, big: 1, light: 2, harbour: 0, frac: 0.66, tip: 'light' },
    { name: 'Trade Winds', n: 8, kinds: ['forest', 'field', 'village', 'lake'], rocks: 3, volc: 0, pieces: 10, big: 1, light: 1, harbour: 3, frac: 0.68, tip: 'harbour' },
    { name: 'Ember Isle', n: 8, kinds: ['forest', 'field', 'village', 'lake'], rocks: 2, volc: 2, pieces: 11, big: 2, light: 1, harbour: 2, frac: 0.7, tip: 'volcano' },
    { name: 'The Archipelago', n: 8, kinds: ['forest', 'field', 'village', 'lake'], rocks: 3, volc: 1, pieces: 13, big: 2, light: 2, harbour: 3, frac: 0.74, tip: 'final' }
  ];
  function stageDef(k) {
    if (k <= FINAL) return STAGES[k - 1];
    var o = k - FINAL, r = TA.rng(9001 + k * 31);
    return { name: 'Open Sea ' + o, n: 8, kinds: ['forest', 'field', 'village', 'lake'], rocks: 2 + r.int(0, 2), volc: r.int(0, 2), pieces: 12, big: 2, light: r.int(1, 2), harbour: r.int(2, 3), frac: Math.min(0.99, 0.8 + 0.04 * o), tip: o === 1 ? 'open' : null };
  }
  var TIPS = {
    start: { t: 'HOW IT WORKS', s: 'Drop land on the sea. Forests of 3 or more score 2 a square. Fields score 1.', k: FOR },
    village: { t: 'NEW: VILLAGES', s: '+2 for every field touching a village. Reefs (grey) cannot be built on.', k: VIL },
    lake: { t: 'NEW: LAKES', s: 'A lake with no sea touching it scores 3 a square. Ring it with land.', k: LAK },
    light: { t: 'NEW: LIGHTHOUSE', s: '+3 for every village on the same island. Join villages to it.', k: LIT },
    harbour: { t: 'NEW: HARBOURS', s: 'Each harbour scores +4 for every other island with a harbour. Keep them apart.', k: HAR },
    volcano: { t: 'NEW: VOLCANO', s: 'Ash makes rich soil: a field touching a volcano scores 3 more.', k: VOL },
    final: { t: 'FINAL CHART', s: 'Every rule at once. Chart the Archipelago to finish the atlas.', k: LIT },
    open: { t: 'OPEN SEA', s: 'Charts go on, and each goal is a little higher. How far can you sail?', k: HAR },
    big: { t: 'GOLD PIECE', s: 'Big and awkward, but worth +' + BIG_BONUS + ' when placed. Keep it in Reserve until it fits.', k: 0 },
    goal: { t: 'GOAL REACHED', s: 'Sail on now to bank +' + BANK + ' a piece, or keep building for more.', k: 0 }
  };
  var LEGEND = {
    1: '3+ \u00d72', 2: '1 each', 3: '+2/field', 4: 'closed \u00d73', 5: '+3/village', 6: '+4/isle', 7: 'field +3'
  };

  /* ---------- shapes ---------- */
  var SHAPES = {
    2: [[[0, 0], [1, 0]]],
    3: [[[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1]]],
    4: [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]],
        [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[1, 0], [1, 1], [1, 2], [0, 2]]],
    5: [[[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
        [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]], [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]]]
  };
  function mkPiece(cells, big) {
    var w = 0, h = 0;
    cells.forEach(function (c) { w = Math.max(w, c[0] + 1); h = Math.max(h, c[1] + 1); });
    return { cells: cells, w: w, h: h, big: !!big, bonus: big ? BIG_BONUS : 0 };
  }
  function rotPiece(p) {
    var cells = p.cells.map(function (c) { return [p.h - 1 - c[1], c[0], c[2]]; });
    var q = mkPiece(cells, p.big); q.id = p.id; return q;
  }
  function pieceKey(p) { return p.cells.map(function (c) { return c[0] + ',' + c[1] + ',' + c[2]; }).sort().join(';'); }
  function rotations(p) {
    var out = [], seen = {}, q = p;
    for (var r = 0; r < 4; r++) {
      var k = pieceKey(q);
      if (!seen[k]) { seen[k] = 1; out.push({ r: r, p: q }); }
      q = rotPiece(q);
    }
    return out;
  }

  /* ---------- scoring: the board is scored as a whole ---------- */
  var BUF = { seen: new Int16Array(100), stack: new Int16Array(100), comp: new Int16Array(100) };
  function isLand(t) { return t >= FOR && t <= VOL; }
  function evalBoard(a, n, det) {
    var N = n * n, tot = 0, i, j, t, x, y;
    var cat = det ? [0, 0, 0, 0, 0, 0, 0, 0] : null, cell = det ? new Int16Array(N) : null;
    var grove = det ? new Uint8Array(N) : null, closed = det ? new Uint8Array(N) : null, openLake = det ? new Uint8Array(N) : null;
    function nb(idx, kind) {
      var cx = idx % n, cy = (idx / n) | 0, c = 0;
      if (cx > 0 && a[idx - 1] === kind) c++;
      if (cx < n - 1 && a[idx + 1] === kind) c++;
      if (cy > 0 && a[idx - n] === kind) c++;
      if (cy < n - 1 && a[idx + n] === kind) c++;
      return c;
    }
    for (i = 0; i < N; i++) {
      t = a[i];
      if (t === FLD) {
        tot += 1; if (det) { cat[0] += 1; cell[i] += 1; }
        if (nb(i, VOL)) { tot += 3; if (det) { cat[6] += 3; cell[i] += 3; } }
      } else if (t === VIL) {
        var v = 2 * nb(i, FLD); tot += v; if (det) { cat[2] += v; cell[i] += v; }
      }
    }
    /* forests and lakes (regions of one kind) */
    var seen = BUF.seen, st = BUF.stack;
    for (i = 0; i < N; i++) seen[i] = 0;
    for (i = 0; i < N; i++) {
      t = a[i];
      if ((t !== FOR && t !== LAK) || seen[i]) continue;
      var sp = 0, size = 0, touchSea = false, start = i;
      st[sp++] = i; seen[i] = 1;
      var list = det ? [] : null;
      while (sp) {
        var c = st[--sp]; size++; if (det) list.push(c);
        x = c % n; y = (c / n) | 0;
        var ns = [x > 0 ? c - 1 : -1, x < n - 1 ? c + 1 : -1, y > 0 ? c - n : -1, y < n - 1 ? c + n : -1];
        for (j = 0; j < 4; j++) {
          var d = ns[j]; if (d < 0) continue;
          if (a[d] === SEA) touchSea = true;
          if (a[d] === t && !seen[d]) { seen[d] = 1; st[sp++] = d; }
        }
      }
      if (t === FOR && size >= 3) {
        tot += 2 * size;
        if (det) { cat[1] += 2 * size; list.forEach(function (q) { cell[q] += 2; grove[q] = 1; }); }
      }
      if (t === LAK) {
        if (!touchSea) { tot += 3 * size; if (det) { cat[3] += 3 * size; list.forEach(function (q) { cell[q] += 3; closed[q] = 1; }); } }
        else if (det) list.forEach(function (q) { openLake[q] = 1; });
      }
    }
    /* islands: lighthouses and harbours */
    var comp = BUF.comp, nc = 0, vil = [], lit = [], har = [];
    for (i = 0; i < N; i++) comp[i] = -1;
    for (i = 0; i < N; i++) {
      if (!isLand(a[i]) || comp[i] >= 0) continue;
      var id = nc++, sp2 = 0; vil[id] = 0; lit[id] = 0; har[id] = 0;
      st[sp2++] = i; comp[i] = id;
      while (sp2) {
        var c2 = st[--sp2], t2 = a[c2];
        if (t2 === VIL) vil[id]++; else if (t2 === LIT) lit[id]++; else if (t2 === HAR) har[id]++;
        x = c2 % n; y = (c2 / n) | 0;
        if (x > 0 && isLand(a[c2 - 1]) && comp[c2 - 1] < 0) { comp[c2 - 1] = id; st[sp2++] = c2 - 1; }
        if (x < n - 1 && isLand(a[c2 + 1]) && comp[c2 + 1] < 0) { comp[c2 + 1] = id; st[sp2++] = c2 + 1; }
        if (y > 0 && isLand(a[c2 - n]) && comp[c2 - n] < 0) { comp[c2 - n] = id; st[sp2++] = c2 - n; }
        if (y < n - 1 && isLand(a[c2 + n]) && comp[c2 + n] < 0) { comp[c2 + n] = id; st[sp2++] = c2 + n; }
      }
    }
    var hIsles = 0;
    for (j = 0; j < nc; j++) {
      if (lit[j] && vil[j]) tot += 3 * lit[j] * vil[j];
      if (har[j]) hIsles++;
    }
    var nHar = 0;
    for (j = 0; j < nc; j++) nHar += har[j];
    if (hIsles > 1) tot += 4 * (hIsles - 1) * nHar;
    if (det) {
      for (i = 0; i < N; i++) {
        if (a[i] === LIT) { var lv = 3 * vil[comp[i]]; cat[4] += lv; cell[i] += lv; }
        if (a[i] === HAR && hIsles > 1) { var hv = 4 * (hIsles - 1); cat[5] += hv; cell[i] += hv; }
      }
      return { total: tot, cat: cat, cell: cell, grove: grove, closed: closed, openLake: openLake, isles: nc, comp: comp.slice(0, N) };
    }
    return tot;
  }
  function fits(a, n, p, x, y) {
    if (x < 0 || y < 0 || x + p.w > n || y + p.h > n) return false;
    for (var i = 0; i < p.cells.length; i++) if (a[(y + p.cells[i][1]) * n + x + p.cells[i][0]] !== SEA) return false;
    return true;
  }
  function apply(a, n, p, x, y) { for (var i = 0; i < p.cells.length; i++) a[(y + p.cells[i][1]) * n + x + p.cells[i][0]] = p.cells[i][2]; }
  function placements(a, n, p) {
    var out = [];
    rotations(p).forEach(function (ro) {
      for (var y = 0; y + ro.p.h <= n; y++) for (var x = 0; x + ro.p.w <= n; x++) if (fits(a, n, ro.p, x, y)) out.push({ r: ro.r, p: ro.p, x: x, y: y });
    });
    return out;
  }
  function canPlace(a, n, p) {
    var rs = rotations(p);
    for (var k = 0; k < rs.length; k++) for (var y = 0; y + rs[k].p.h <= n; y++) for (var x = 0; x + rs[k].p.w <= n; x++) if (fits(a, n, rs[k].p, x, y)) return true;
    return false;
  }
  /* beam search over the exact board and piece queue: proves each goal can be reached */
  function solve(board, n, pieces, B) {
    var beams = [{ a: board, s: evalBoard(board, n), b: 0 }], base = beams[0].s;
    for (var k = 0; k < pieces.length; k++) {
      var next = [], seenK = {};
      for (var m = 0; m < beams.length; m++) {
        var st = beams[m], cand = placements(st.a, n, pieces[k]);
        if (!cand.length) { next.push(st); continue; }
        for (var c = 0; c < cand.length; c++) {
          var na = st.a.slice(); apply(na, n, cand[c].p, cand[c].x, cand[c].y);
          var key = na.join('');
          if (seenK[key]) continue; seenK[key] = 1;
          next.push({ a: na, s: evalBoard(na, n), b: st.b + pieces[k].bonus });
        }
      }
      next.sort(function (p, q) { return (q.s + q.b) - (p.s + p.b); });
      beams = next.slice(0, B);
    }
    return beams[0].s + beams[0].b - base;
  }

  /* ---------- chart generation (seeded per chart, never by player actions) ---------- */
  function weighted(r, kinds) {
    var wts = { forest: 3, field: 3, village: 2, lake: 1.6 }, sum = 0, i;
    for (i = 0; i < kinds.length; i++) sum += wts[kinds[i]];
    var v = r() * sum;
    for (i = 0; i < kinds.length; i++) { v -= wts[kinds[i]]; if (v <= 0) return kinds[i]; }
    return kinds[kinds.length - 1];
  }
  function genStage(k, seedBase) {
    var D = stageDef(k), r = TA.rng((seedBase + k * 7919) >>> 0), n = D.n, a = new Int8Array(n * n), i, tries;
    for (i = 0; i < D.volc; i++) {
      for (tries = 0; tries < 50; tries++) {
        var vx = r.int(1, n - 2), vy = r.int(1, n - 2), vi = vy * n + vx;
        if (a[vi] === SEA) { a[vi] = VOL; break; }
      }
    }
    for (i = 0; i < D.rocks; i++) {
      for (tries = 0; tries < 50; tries++) {
        var rx = r.int(0, n - 1), ry = r.int(0, n - 1), ri = ry * n + rx;
        if (a[ri] === SEA && (rx + ry) % 2 === i % 2) { a[ri] = ROK; break; }
      }
    }
    var sizes = [];
    for (i = 0; i < D.pieces; i++) sizes.push(k === 1 ? [3, 2, 3, 3, 2, 4, 3][i] || 3 : (function () { var v = r(); return v < 0.18 ? 2 : v < 0.55 ? 3 : 4; })());
    var bigAt = [];
    for (i = 0; i < D.big; i++) { var at; do at = r.int(2, D.pieces - 2); while (bigAt.indexOf(at) > -1); bigAt.push(at); }
    var pieces = [];
    for (i = 0; i < D.pieces; i++) {
      var big = bigAt.indexOf(i) > -1, size = big ? 5 : sizes[i];
      var sh = r.pick(SHAPES[size]), pri = weighted(r, D.kinds), sec = weighted(r, D.kinds), ter = weighted(r, D.kinds);
      if (k === 1 && i === 0) { sh = SHAPES[3][1]; pri = sec = 'forest'; }
      if (k === 1 && i === 1) { sh = SHAPES[2][0]; pri = sec = 'field'; }
      var cells = sh.map(function (c, j) {
        var kind = big ? (j % 3 === 0 ? pri : j % 3 === 1 ? sec : ter) : (r() < 0.62 ? pri : sec);
        return [c[0], c[1], KNAME[kind]];
      });
      var p = mkPiece(cells, big);
      var spin = r.int(0, 3); while (spin--) p = rotPiece(p);
      pieces.push(p);
    }
    /* the chart's new kind shows up in the first two pieces */
    var newKind = { village: VIL, lake: LAK }[D.tip];
    if (newKind) { pieces[0].cells[0][2] = newKind; if (newKind === LAK && pieces[0].cells.length > 1) pieces[0].cells[1][2] = LAK; pieces[1].cells[pieces[1].cells.length - 1][2] = newKind; }
    function special(kind, count, from) {
      for (var s = 0; s < count; s++) {
        for (tries = 0; tries < 40; tries++) {
          var pi = r.int(from, D.pieces - 1), pc = pieces[pi];
          if (pc.big || pc.cells.some(function (c) { return c[2] === LIT || c[2] === HAR; })) continue;
          pc.cells[r.int(0, pc.cells.length - 1)][2] = kind; break;
        }
      }
    }
    special(LIT, D.light, D.tip === 'light' ? 0 : 1);
    special(HAR, D.harbour, D.tip === 'harbour' ? 0 : 1);
    if (D.tip === 'light') pieces[0].cells[0][2] = LIT;
    if (D.tip === 'harbour') pieces[0].cells[0][2] = HAR;
    pieces.forEach(function (p, j) { p.id = k * 100 + j; });
    var best = solve(a, n, pieces, 6);
    var goal = Math.max(6, Math.round(best * D.frac));
    return { k: k, D: D, n: n, board: a, pieces: pieces, goal: goal, best: best };
  }

  /* ---------- sound ---------- */
  function sndPlace(pts) { TA.tone({ noise: true, f: 700, f2: 160, d: 0.12, v: 0.12 }); TA.tone({ f: TA.note(C(Math.round(pts / 3), 0, 12), 262), d: 0.35, type: 'triangle', v: 0.13, at: 0.02 }); }
  function sndSplash() { TA.tone({ noise: true, f: 2400, f2: 300, d: 0.35, v: 0.14 }); TA.tone({ f: 180, f2: 90, d: 0.25, type: 'sine', v: 0.12 }); }
  function sndChord(win) {
    var b = win ? 262 : 196;
    [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, b), d: 0.6, type: 'triangle', v: 0.1, at: i * 0.07 }); });
  }
  var MUS = { t: 0, b: -1 };
  var CHORDS = [130.81, 110, 87.31, 98];
  function music(raw) {
    MUS.t += raw;
    var b = Math.floor(MUS.t / 1.2);
    if (b === MUS.b) return;
    MUS.b = b;
    if (TA.isMuted && TA.isMuted()) return;
    var root = CHORDS[Math.floor(b / 2) % 4];
    if (b % 2 === 0) { TA.tone({ f: root * 2, d: 2.6, type: 'sine', v: 0.022 }); TA.tone({ f: root * 3, d: 2.6, type: 'sine', v: 0.014, at: 0.03 }); }
    TA.tone({ f: root * [4, 5, 6, 8][b % 4], d: 0.5, type: 'triangle', v: 0.011, at: 0.3 });
  }

  /* ---------- run state ---------- */
  var S, clock = 0;
  function newRun(g) {
    S = {
      seedBase: Math.floor(g.rng() * 4294967296) >>> 0, k: 1, ch: null, a: null, born: null, n: 6, cs: 62,
      queue: [], cur: null, reserve: null, stagePts: 0, goal: 10, goalMet: false, phase: 'play', phaseT: 0,
      ghost: null, drag: null, adjust: null, press: null, mouseIn: false, hover: null,
      banner: null, bannerT: 0, tip: null, tipT: 0, tipQ: [], seen: {}, skipArm: 0, noRoomT: 0,
      det: null, preview: null, placedRun: 0, placedStage: 0, cleared: 0, totalBanked: 0, bestPiece: 0, groves: 0, lakes: 0,
      clear: null, btns: [], ended: false, stars: 0, boardT: 0, shake: 0, overCalled: false, stagePlacedPts: 0
    };
    MUS.t = 0; MUS.b = -1;
    startStage(g, 1);
  }
  function startStage(g, k) {
    var ch = S.pre && S.pre.k === k ? S.pre : genStage(k, S.seedBase);
    S.pre = null;
    S.k = k; S.ch = ch; S.n = ch.n; S.cs = BS / ch.n;
    S.a = ch.board.slice(); S.born = new Float32Array(ch.n * ch.n).fill(-9);
    for (var i = 0; i < S.a.length; i++) if (S.a[i]) S.born[i] = clock + 0.1 + (i % ch.n + ((i / ch.n) | 0)) * 0.05;
    S.queue = ch.pieces.map(function (p) { return p; });
    if (S.reserve) S.reserve = null;
    S.cur = S.queue.shift();
    S.stagePts = 0; S.goal = ch.goal; S.goalMet = false; S.phase = 'play'; S.phaseT = 0;
    S.ghost = null; S.drag = null; S.adjust = null; S.press = null; S.skipArm = 0; S.noRoomT = 0;
    S.placedStage = 0; S.clear = null; S.btns = []; S.boardT = 0;
    S.banner = { k: k > FINAL ? 'OPEN SEA' : k === FINAL ? 'FINAL CHART' : 'CHART ' + k + ' OF ' + FINAL, t: ch.D.name, s: 'Goal ' + ch.goal + ' points \u00b7 ' + ch.pieces.length + ' pieces' };
    S.bannerT = 2.8;
    S.tipQ = [];
    if (ch.D.tip && !S.seen[ch.D.tip]) { S.seen[ch.D.tip] = 1; showTip(ch.D.tip); }
    S.det = evalBoard(S.a, S.n, true);
    g.stat('chart', k);
    updatePreview();
  }
  function showTip(id) {
    if (S.tip && S.tipT > 0) { if (S.tipQ.indexOf(id) < 0) S.tipQ.push(id); return; }
    S.tip = { id: id, t: TIPS[id].t, s: TIPS[id].s, k: TIPS[id].k }; S.tipT = 9; S.tipAge = 0;
  }
  function remaining() { return S.queue.length + (S.cur ? 1 : 0) + (S.reserve ? 1 : 0); }

  /* ---------- placing ---------- */
  function ghostFromPoint(px, py, p) {
    var cs = S.cs, n = S.n;
    var x = Math.round((px - BX) / cs - p.w / 2), y = Math.round((py - BY) / cs - p.h / 2);
    return { x: C(x, 0, n - p.w), y: C(y, 0, n - p.h) };
  }
  function setGhost(x, y, src) {
    if (!S.cur) { S.ghost = null; return; }
    var old = S.ghost, nx = C(x, 0, S.n - S.cur.w), ny = C(y, 0, S.n - S.cur.h);
    if (old && old.x === nx && old.y === ny) { old.src = src; return; }
    S.ghost = { x: nx, y: ny, src: src };
    updatePreview();
    if (old && src !== 'mouse') TA.sfx('tick');
  }
  function updatePreview() {
    S.preview = null;
    if (!S.ghost || !S.cur) return;
    var gh = S.ghost;
    gh.valid = fits(S.a, S.n, S.cur, gh.x, gh.y);
    if (!gh.valid) return;
    var na = S.a.slice(); apply(na, S.n, S.cur, gh.x, gh.y);
    S.preview = { pts: evalBoard(na, S.n) - S.det.total + S.cur.bonus };
  }
  function cellXY(i) { return { x: BX + (i % S.n + 0.5) * S.cs, y: BY + (((i / S.n) | 0) + 0.5) * S.cs }; }
  function place(g, x, y) {
    var p = S.cur;
    if (!p || !fits(S.a, S.n, p, x, y)) { g.sfx('miss'); g.fx.shake(3, 0.12); return false; }
    var before = S.det;
    apply(S.a, S.n, p, x, y);
    var placed = [];
    p.cells.forEach(function (c, j) { var i = (y + c[1]) * S.n + x + c[0]; S.born[i] = clock + j * 0.035; placed.push(i); });
    var after = evalBoard(S.a, S.n, true);
    S.det = after;
    var delta = after.total - before.total + p.bonus;
    S.stagePts += delta; S.stagePlacedPts += delta;
    g.addScore(delta);
    S.bestPiece = Math.max(S.bestPiece, delta);
    S.placedRun++; S.placedStage++;
    /* feedback: where the points came from */
    var cx = 0, cy = 0;
    placed.forEach(function (i) { var q = cellXY(i); cx += q.x; cy += q.y; });
    cx /= placed.length; cy /= placed.length;
    placed.forEach(function (i) { var q = cellXY(i); g.fx.burst(q.x, q.y, COL[S.a[i]] || '#fff', 5, 120, 2.4, 0.45); });
    coastSplash(g, placed);
    var ty = cy - 18, any = false;
    for (var c = 0; c < 7; c++) {
      var dv = after.cat[c] - before.cat[c];
      if (!dv) continue;
      var mx = 0, my = 0, m = 0;
      for (var i2 = 0; i2 < after.cell.length; i2++) if (after.cell[i2] !== before.cell[i2] && catOf(S.a[i2], c)) { var q2 = cellXY(i2); mx += q2.x; my += q2.y; m++; }
      if (!m) { mx = cx; my = cy; m = 1; }
      g.fx.text(C(mx / m, 40, W - 40), C(my / m - 10, BY + 14, BY + BS - 10), (dv > 0 ? '+' : '') + dv, dv > 0 ? CAT_COL[c] : '#ff8fa3', 15 + Math.min(10, Math.abs(dv) / 2));
      any = true;
    }
    if (p.bonus) { g.fx.text(cx, ty - 22, '+' + p.bonus + ' gold piece', '#FFD166', 17); any = true; }
    /* region events */
    var newGrove = 0, newLake = 0, gx = 0, gy = 0, lx = 0, ly = 0;
    for (var i3 = 0; i3 < after.cell.length; i3++) {
      if (after.grove[i3] && !before.grove[i3]) { newGrove++; var q3 = cellXY(i3); gx += q3.x; gy += q3.y; }
      if (after.closed[i3] && !before.closed[i3]) { newLake++; var q4 = cellXY(i3); lx += q4.x; ly += q4.y; }
    }
    var big = false;
    if (newGrove >= 3) {
      S.groves++; big = true;
      g.fx.ring(gx / newGrove, gy / newGrove, '#A3E635', 70, 0.5); g.fx.text(gx / newGrove, gy / newGrove - 30, 'Grove!', '#d9ff8a', 22);
      g.fx.burst(gx / newGrove, gy / newGrove, '#A3E635', 22, 220, 3, 0.7);
    }
    if (newLake) {
      S.lakes++; big = true;
      g.fx.ring(lx / newLake, ly / newLake, '#35D9F2', 70, 0.55); g.fx.text(lx / newLake, ly / newLake - 30, 'Lake closed!', '#a6f4ff', 21);
      g.fx.burst(lx / newLake, ly / newLake, '#35D9F2', 24, 200, 3, 0.75);
    }
    if (big) { g.sfx('power'); g.fx.shake(4, 0.18); }
    else if (delta >= 10) g.fx.shake(3, 0.14);
    sndPlace(Math.max(0, delta));
    if (delta > 0) TA.tone({ f: TA.note(C(Math.round(delta / 2), 0, 13), 523), d: 0.12, type: 'square', v: 0.06, at: 0.1 });
    if (!any && delta === 0) g.fx.text(cx, cy - 16, '+0', '#8aa0c8', 14);
    g.buzz(12);
    if (!S.goalMet && S.stagePts >= S.goal) {
      S.goalMet = true; g.sfx('combo', 6); sndChord(true);
      g.fx.flash('#A3E635', 0.12);
      g.fx.text(W / 2, BY + BS / 2, 'GOAL REACHED!', '#d9ff8a', 28);
      if (S.queue.length + (S.reserve ? 1 : 0) > 0 && !S.seen.goal) { S.seen.goal = 1; showTip('goal'); }
    }
    if (S.tip && S.tipT > 1.2 && S.tipAge > 1.2) S.tipT = 1.2;
    S.bannerT = Math.min(S.bannerT, 0.5);
    S.ghost = null; S.preview = null; S.drag = null; S.adjust = null;
    nextPiece(g);
    return true;
  }
  function catOf(t, c) { return (c === 0 && t === FLD) || (c === 1 && t === FOR) || (c === 2 && t === VIL) || (c === 3 && t === LAK) || (c === 4 && t === LIT) || (c === 5 && t === HAR) || (c === 6 && t === FLD); }
  function coastSplash(g, placed) {
    var n = S.n;
    placed.forEach(function (i) {
      var x = i % n, y = (i / n) | 0, q = cellXY(i);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = x + d[0], ny = y + d[1];
        if (nx < 0 || ny < 0 || nx >= n || ny >= n || S.a[ny * n + nx] === SEA) g.fx.spray(q.x + d[0] * S.cs * 0.5, q.y + d[1] * S.cs * 0.5, '#9fe9ff', 2, Math.atan2(d[1], d[0]), 0.9, 90, 0);
      });
    });
  }
  function nextPiece(g) {
    S.cur = S.queue.shift() || null;
    if (!S.cur && S.reserve) { S.cur = S.reserve; S.reserve = null; g.fx.text(W / 2, TY - 14, 'Last piece: your reserve', '#cfd8ff', 14); }
    S.skipArm = 0;
    if (!S.cur) { endStage(g, false); return; }
    if (S.cur.big && !S.seen.big) { S.seen.big = 1; showTip('big'); }
    if (S.queue.slice(0, 3).some(function (p) { return p.big; }) && !S.seen.big) { S.seen.big = 1; showTip('big'); }
    S.noRoomT = canPlace(S.a, S.n, S.cur) ? 0 : 1.6;
  }
  function rotate(g) {
    if (!S.cur) return;
    var p = S.cur, cx, cy;
    if (S.ghost) { cx = S.ghost.x + p.w / 2; cy = S.ghost.y + p.h / 2; }
    S.cur = rotPiece(p);
    S.rotAnim = 1;
    g.sfx('click');
    if (S.ghost) { S.ghost = { x: C(Math.round(cx - S.cur.w / 2), 0, S.n - S.cur.w), y: C(Math.round(cy - S.cur.h / 2), 0, S.n - S.cur.h), src: S.ghost.src }; updatePreview(); }
  }
  function hold(g) {
    if (!S.cur) return;
    var p = S.cur;
    if (S.reserve) { S.cur = S.reserve; S.reserve = p; }
    else { S.reserve = p; S.cur = S.queue.shift() || null; if (!S.cur) { S.cur = S.reserve; S.reserve = null; g.sfx('miss'); return; } }
    g.sfx('whoosh');
    g.fx.burst(349, 622, '#8B5CF6', 12, 160, 2.6, 0.45);
    S.holdAnim = 1; S.skipArm = 0;
    if (S.cur.big && !S.seen.big) { S.seen.big = 1; showTip('big'); }
    S.noRoomT = canPlace(S.a, S.n, S.cur) ? 0 : 1.6;
    if (S.ghost) { var og = S.ghost; S.ghost = null; setGhost(og.x, og.y, og.src); }
  }
  function skip(g, force) {
    if (!S.cur) return;
    if (!force && S.skipArm <= 0) { S.skipArm = 2.2; g.sfx('tick'); return; }
    sndSplash();
    g.fx.spray(W / 2, BY + BS - 10, '#35D9F2', 18, -Math.PI / 2, 1.4, 200, 300);
    g.fx.text(W / 2, BY + BS - 30, force ? 'No room: the piece sinks' : 'Piece sunk', '#9fe9ff', 16);
    S.ghost = null; S.preview = null; S.drag = null;
    nextPiece(g);
  }
  function bank(g) {
    if (!S.goalMet || S.phase !== 'play') return;
    endStage(g, true);
  }
  function endStage(g, banked) {
    var left = banked ? remaining() : 0, bonus = left * BANK, clearB = 5 * S.k;
    S.ghost = null; S.preview = null; S.drag = null;
    if (S.stagePts < S.goal) {
      S.phase = 'fail'; S.phaseT = 0;
      g.sfx('lose'); g.fx.shake(6, 0.3);
      return;
    }
    var ratio = S.stagePts / S.goal, stars = ratio >= 1.5 ? 3 : ratio >= 1.25 ? 2 : 1;
    S.stars += stars;
    g.addScore(bonus + clearB);
    S.totalBanked += left; S.cleared++;
    S.clear = { pts: S.stagePts, goal: S.goal, left: left, bonus: bonus, clearB: clearB, stars: stars, final: S.k === FINAL };
    S.queue = []; S.cur = null; S.reserve = null;
    S.phase = 'clear'; S.phaseT = 0;
    sndChord(true); g.sfx('win');
    var isl = S.det.isles;
    for (var i = 0; i < Math.min(6, isl + 2); i++) g.fx.burst(BX + 40 + Math.random() * (BS - 80), BY + 40 + Math.random() * (BS - 80), ['#A3E635', '#FFD166', '#35D9F2', '#F472B6'][i % 4], 16, 200, 3, 0.8);
  }
  function continueOn(g) {
    if (S.phase !== 'clear' || S.phaseT < 0.45) return;
    if (S.clear.final && !S.ended) { S.phase = 'ending'; S.phaseT = 0; S.ended = true; sndChord(true); g.sfx('power'); celebrate(g); return; }
    startStage(g, S.k + 1);
    g.sfx('whoosh');
  }
  function celebrate(g) {
    for (var i = 0; i < 10; i++) g.fx.burst(30 + Math.random() * (W - 60), 120 + Math.random() * 400, ['#A3E635', '#FFD166', '#35D9F2', '#F472B6', '#8B5CF6'][i % 5], 22, 260, 3.2, 1);
    g.fx.flash('#FFD166', 0.2); g.fx.shake(5, 0.3);
  }
  function finishRun(g, title) {
    if (S.overCalled) return;
    S.overCalled = true;
    var extra = S.k - 1 - FINAL;
    var msg = S.ended ? (S.phase === 'fail' ? 'Atlas charted' + (extra > 0 ? ', plus ' + extra + ' Open Sea chart' + (extra === 1 ? '' : 's') : '') + '. ' + S.ch.D.name + ' needed ' + S.goal + '.' : 'You charted the whole Archipelago.') :
      'Chart ' + S.k + ' needed ' + S.goal + ', you made ' + S.stagePts + '.';
    g.over({ title: title || 'Out of pieces', message: msg, stats: [['Charts', S.cleared], ['Stars', S.stars], ['Groves', S.groves], ['Lakes', S.lakes], ['Best piece', '+' + S.bestPiece]], delay: 700 });
  }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    clock += raw;
    music(raw);
    S.phaseT += raw; S.boardT += raw;
    if (S.bannerT > 0) S.bannerT -= raw;
    if (S.tip) {
      S.tipAge += raw;
      S.tipT -= raw;
      if (S.tipT <= 0) { S.tip = null; if (S.tipQ.length) showTip(S.tipQ.shift()); }
    }
    if (S.skipArm > 0) S.skipArm -= raw;
    if (S.rotAnim > 0) S.rotAnim = Math.max(0, S.rotAnim - raw * 6);
    if (S.holdAnim > 0) S.holdAnim = Math.max(0, S.holdAnim - raw * 4);
    if (S.phase === 'play' && S.noRoomT > 0 && !S.drag) {
      S.noRoomT -= raw;
      if (S.noRoomT <= 0) {
        if (S.reserve && canPlace(S.a, S.n, S.reserve)) hold(g); else skip(g, true);
      }
    }
    if (S.phase === 'fail' && S.phaseT > 1.4) finishRun(g, 'Out of pieces');
    /* build the next chart while the result card is up, so the tap to go on is instant */
    if (S.phase === 'clear' && S.phaseT > 0.15 && !S.pre) S.pre = genStage(S.k + 1, S.seedBase);
    /* drifting volcano smoke */
    if (Math.random() < raw * 3) for (var i = 0; i < S.a.length; i++) if (S.a[i] === VOL && Math.random() < 0.5) {
      var q = cellXY(i); g.fx.parts.push({ x: q.x + (Math.random() - 0.5) * 6, y: q.y - S.cs * 0.25, vx: (Math.random() - 0.3) * 10, vy: -22, life: 1.4, max: 1.4, size: 3 + Math.random() * 3, color: '#5a3a4a', drag: 0.4, g: -4 });
    }
  }

  /* ---------- background ---------- */
  var bgCache = null;
  function bg() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(0.5, '#080A12'); gr.addColorStop(1, '#111522');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    function blob(cx, cy, r, col) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, r); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); }
    blob(W * 0.15, 140, 260, 'rgba(139,92,246,0.22)');
    blob(W * 0.9, 380, 280, 'rgba(53,217,242,0.14)');
    blob(W * 0.5, 690, 300, 'rgba(77,141,255,0.16)');
    var r = TA.rng(5);
    for (var i = 0; i < 70; i++) { x.globalAlpha = 0.2 + r() * 0.5; x.fillStyle = '#cfe3ff'; x.fillRect(r() * W, r() * H, 1.3, 1.3); }
    x.globalAlpha = 1;
    bgCache = c; return c;
  }

  /* ---------- tiles ---------- */
  function tile(ctx, t, x, y, s, a, ph) {
    ctx.save();
    ctx.globalAlpha = a == null ? 1 : a;
    var pad = s * 0.07, w = s - pad * 2, X = x + pad, Y = y + pad, cx = x + s / 2, cy = y + s / 2;
    if (t === ROK) {
      ctx.fillStyle = 'rgba(159,233,255,' + (0.12 + 0.06 * Math.sin(clock * 2 + ph)) + ')';
      ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.12, s * 0.42, s * 0.2, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#4a4766'; ctx.strokeStyle = '#7c78a6'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.32, cy + s * 0.16); ctx.lineTo(cx - s * 0.16, cy - s * 0.18); ctx.lineTo(cx - s * 0.02, cy - s * 0.04); ctx.lineTo(cx + s * 0.12, cy - s * 0.26); ctx.lineTo(cx + s * 0.32, cy + s * 0.16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore(); return;
    }
    var col = COL[t];
    TA.rrect(ctx, X, Y, w, w, s * 0.16);
    ctx.fillStyle = BASE[t]; ctx.fill();
    ctx.strokeStyle = col; ctx.globalAlpha *= 0.75; ctx.lineWidth = Math.max(1.2, s * 0.04); ctx.stroke();
    ctx.globalAlpha = a == null ? 1 : a;
    var u = s / 48;
    if (t === FOR) {
      [[-0.18, 0.06, 1], [0.16, 0.12, 0.85], [0.0, -0.12, 0.95]].forEach(function (tr) {
        var tx = cx + tr[0] * s, ty = cy + tr[1] * s, k = tr[2] * u, sw = Math.sin(clock * 1.6 + ph + tr[0] * 5) * 1.2 * u;
        ctx.fillStyle = '#5c8f1e';
        ctx.beginPath(); ctx.moveTo(tx + sw, ty - 13 * k); ctx.lineTo(tx + 8 * k, ty + 5 * k); ctx.lineTo(tx - 8 * k, ty + 5 * k); ctx.closePath(); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(tx + sw, ty - 15 * k); ctx.lineTo(tx + 6 * k, ty - 1 * k); ctx.lineTo(tx - 6 * k, ty - 1 * k); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6b4a2a'; ctx.fillRect(tx - 1.2 * k, ty + 5 * k, 2.4 * k, 4 * k);
      });
    } else if (t === FLD) {
      ctx.save(); TA.rrect(ctx, X, Y, w, w, s * 0.16); ctx.clip();
      ctx.strokeStyle = col; ctx.lineWidth = 2.6 * u; ctx.lineCap = 'round';
      for (var i = -2; i <= 2; i++) {
        var o = i * 9 * u;
        ctx.globalAlpha = (a == null ? 1 : a) * (0.55 + 0.25 * Math.sin(clock * 2 + ph + i));
        ctx.beginPath(); ctx.moveTo(cx - 14 * u + o, cy + 14 * u); ctx.lineTo(cx + 14 * u + o, cy - 14 * u); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx + 9 * u, cy - 9 * u, 2 * u, 0, 6.283); ctx.fill();
    } else if (t === VIL) {
      [[-8, 4, 1], [8, 6, 0.85], [1, -8, 0.8]].forEach(function (hs) {
        var hx = cx + hs[0] * u, hy = cy + hs[1] * u, k = hs[2] * u;
        ctx.fillStyle = '#f9d1e6'; ctx.fillRect(hx - 6 * k, hy - 3 * k, 12 * k, 9 * k);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(hx - 8 * k, hy - 3 * k); ctx.lineTo(hx, hy - 11 * k); ctx.lineTo(hx + 8 * k, hy - 3 * k); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,209,102,' + (0.7 + 0.3 * Math.sin(clock * 3 + ph + hs[0])) + ')'; ctx.fillRect(hx - 1.8 * k, hy, 3.6 * k, 3.6 * k);
      });
    } else if (t === LAK) {
      ctx.fillStyle = '#145a73'; ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.36, w * 0.3, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2 * u; ctx.stroke();
      var rr = ((clock * 0.6 + ph) % 1);
      ctx.globalAlpha = (a == null ? 1 : a) * (1 - rr) * 0.8;
      ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.3 * rr + 2, w * 0.24 * rr + 1.5, 0, 0, 6.283); ctx.stroke();
    } else if (t === LIT) {
      ctx.fillStyle = '#e9e4ff';
      ctx.beginPath(); ctx.moveTo(cx - 6 * u, cy + 15 * u); ctx.lineTo(cx - 3.5 * u, cy - 8 * u); ctx.lineTo(cx + 3.5 * u, cy - 8 * u); ctx.lineTo(cx + 6 * u, cy + 15 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#F472B6'; ctx.fillRect(cx - 5 * u, cy + 1 * u, 10 * u, 3.5 * u); ctx.fillRect(cx - 4.2 * u, cy - 5 * u, 8.4 * u, 3 * u);
      ctx.fillStyle = '#FFD166'; ctx.fillRect(cx - 4 * u, cy - 14 * u, 8 * u, 6 * u);
      TA.glow(ctx, cx, cy - 11 * u, 14 * u, '#FFD166', 0.7 + 0.2 * Math.sin(clock * 4 + ph));
    } else if (t === HAR) {
      ctx.strokeStyle = '#8fb5ff'; ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.moveTo(cx - 14 * u, cy - 6 * u); ctx.lineTo(cx + 6 * u, cy - 6 * u); ctx.lineTo(cx + 6 * u, cy + 14 * u); ctx.stroke();
      var by = Math.sin(clock * 2.2 + ph) * 1.6 * u;
      ctx.fillStyle = '#f2f5ff'; ctx.beginPath(); ctx.moveTo(cx - 10 * u, cy + 6 * u + by); ctx.lineTo(cx + 1 * u, cy + 6 * u + by); ctx.lineTo(cx - 2 * u, cy + 10 * u + by); ctx.lineTo(cx - 8 * u, cy + 10 * u + by); ctx.closePath(); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - 5 * u, cy + 5 * u + by); ctx.lineTo(cx - 5 * u, cy - 3 * u + by); ctx.lineTo(cx + 1 * u, cy + 4 * u + by); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(cx + 6 * u, cy - 8 * u, 2.2 * u, 0, 6.283); ctx.fill();
    } else if (t === VOL) {
      ctx.fillStyle = '#3d1c22';
      ctx.beginPath(); ctx.moveTo(cx - 16 * u, cy + 13 * u); ctx.lineTo(cx - 5 * u, cy - 9 * u); ctx.lineTo(cx + 5 * u, cy - 9 * u); ctx.lineTo(cx + 16 * u, cy + 13 * u); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.6 * u; ctx.stroke();
      var gl = 0.6 + 0.4 * Math.sin(clock * 3 + ph);
      ctx.fillStyle = '#FF7A59'; ctx.beginPath(); ctx.moveTo(cx - 4 * u, cy - 9 * u); ctx.lineTo(cx + 4 * u, cy - 9 * u); ctx.lineTo(cx + 1.5 * u, cy + 2 * u); ctx.lineTo(cx - 1 * u, cy - 2 * u); ctx.closePath(); ctx.fill();
      TA.glow(ctx, cx, cy - 9 * u, 18 * u, '#FF7A59', 0.5 * gl);
    }
    ctx.restore();
  }
  function drawPiece(ctx, p, cx, cy, s, a, opts) {
    opts = opts || {};
    var ox = cx - p.w * s / 2, oy = cy - p.h * s / 2;
    if (p.big && !opts.noFrame) {
      ctx.save(); ctx.globalAlpha = (a == null ? 1 : a) * (0.5 + 0.3 * Math.sin(clock * 4));
      p.cells.forEach(function (c) { TA.rrect(ctx, ox + c[0] * s - 2, oy + c[1] * s - 2, s + 4, s + 4, s * 0.2); ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2; ctx.stroke(); });
      ctx.restore();
    }
    p.cells.forEach(function (c, j) { tile(ctx, c[2], ox + c[0] * s, oy + c[1] * s, s, a, j * 1.7 + (p.id || 0)); });
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    ctx.drawImage(bg(), 0, 0);
    /* mist bands */
    ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = '#8B5CF6';
    for (var m = 0; m < 3; m++) { var my = 120 + m * 210 + Math.sin(clock * 0.2 + m) * 20; ctx.beginPath(); ctx.ellipse(((clock * 8 + m * 160) % (W + 300)) - 150, my, 160, 26, 0, 0, 6.283); ctx.fill(); }
    ctx.restore();
    if (!S) return;
    drawBoard(g, ctx);
  }
  function drawBoard(g, ctx) {
    var n = S.n, cs = S.cs, a = S.a, i, x, y;
    /* sea panel */
    ctx.save();
    TA.rrect(ctx, BX - 6, BY - 6, BS + 12, BS + 12, 16);
    var sg = ctx.createLinearGradient(0, BY, 0, BY + BS); sg.addColorStop(0, '#0b1f3f'); sg.addColorStop(1, '#071430');
    ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = 'rgba(77,141,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = 'rgba(53,217,242,0.10)'; ctx.lineWidth = 1.4;
    for (var wv = 0; wv < 9; wv++) {
      var wy = BY + wv * BS / 8 + 10;
      ctx.beginPath();
      for (var wx = 0; wx <= BS + 12; wx += 12) {
        var yy = wy + Math.sin(wx * 0.045 + clock * 1.1 + wv * 1.7) * 4;
        if (wx === 0) ctx.moveTo(BX - 6 + wx, yy); else ctx.lineTo(BX - 6 + wx, yy);
      }
      ctx.stroke();
    }
    for (var sp = 0; sp < 14; sp++) {
      var ph2 = (clock * 0.35 + sp * 0.137) % 1, sx2 = BX + ((sp * 97.3) % BS), sy2 = BY + ((sp * 61.7 + Math.floor(clock * 0.35 + sp * 0.137) * 37) % BS);
      ctx.globalAlpha = Math.sin(ph2 * Math.PI) * 0.5; ctx.fillStyle = '#bfefff';
      ctx.fillRect(sx2 - 3, sy2, 6, 1.2); ctx.fillRect(sx2, sy2 - 3, 1.2, 6);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(160,200,255,0.16)';
    for (y = 0; y <= n; y++) for (x = 0; x <= n; x++) { ctx.beginPath(); ctx.arc(BX + x * cs, BY + y * cs, 1.4, 0, 6.283); ctx.fill(); }
    /* islands: shared ground under the tiles, with surf on the coast */
    for (i = 0; i < a.length; i++) {
      if (!isLand(a[i])) continue;
      x = i % n; y = (i / n) | 0;
      var pop = popScale(i);
      if (pop <= 0) continue;
      var X = BX + x * cs, Y = BY + y * cs;
      var e = cs * 0.04;
      ctx.fillStyle = 'rgba(255,224,160,' + (0.22 * Math.min(1, pop)) + ')';
      ctx.fillRect(X - 2, Y - 2, cs + 4, cs + 4);
      ctx.fillStyle = 'rgba(52,58,92,' + (0.97 * Math.min(1, pop)) + ')';
      var L = x > 0 && isLand(a[i - 1]), R = x < n - 1 && isLand(a[i + 1]), U = y > 0 && isLand(a[i - n]), D = y < n - 1 && isLand(a[i + n]);
      ctx.fillRect(X + (L ? 0 : e), Y + (U ? 0 : e), cs - (L ? 0 : e) - (R ? 0 : e), cs - (U ? 0 : e) - (D ? 0 : e));
    }
    ctx.lineCap = 'round';
    for (i = 0; i < a.length; i++) {
      if (!isLand(a[i]) || popScale(i) < 0.9) continue;
      x = i % n; y = (i / n) | 0;
      var X2 = BX + x * cs, Y2 = BY + y * cs, k = 0.25 + 0.15 * Math.sin(clock * 1.8 + x * 0.9 + y * 1.3);
      ctx.strokeStyle = 'rgba(190,240,255,' + k + ')'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      if (!(x > 0 && isLand(a[i - 1]))) { ctx.moveTo(X2 + 1, Y2 + 4); ctx.lineTo(X2 + 1, Y2 + cs - 4); }
      if (!(x < n - 1 && isLand(a[i + 1]))) { ctx.moveTo(X2 + cs - 1, Y2 + 4); ctx.lineTo(X2 + cs - 1, Y2 + cs - 4); }
      if (!(y > 0 && isLand(a[i - n]))) { ctx.moveTo(X2 + 4, Y2 + 1); ctx.lineTo(X2 + cs - 4, Y2 + 1); }
      if (!(y < n - 1 && isLand(a[i + n]))) { ctx.moveTo(X2 + 4, Y2 + cs - 1); ctx.lineTo(X2 + cs - 4, Y2 + cs - 1); }
      ctx.stroke();
    }
    /* scoring glow: groves and closed lakes */
    var det = S.det;
    if (det) for (i = 0; i < a.length; i++) {
      if (det.grove[i] || det.closed[i]) { var q = cellXY(i); TA.glow(ctx, q.x, q.y, cs * 0.75, det.grove[i] ? '#A3E635' : '#35D9F2', 0.22 + 0.06 * Math.sin(clock * 2 + i)); }
    }
    /* tiles */
    for (i = 0; i < a.length; i++) {
      if (!a[i]) continue;
      var ps = popScale(i);
      if (ps <= 0) continue;
      x = i % n; y = (i / n) | 0;
      ctx.save();
      var ccx = BX + (x + 0.5) * cs, ccy = BY + (y + 0.5) * cs;
      ctx.translate(ccx, ccy); ctx.scale(ps, ps); ctx.translate(-ccx, -ccy);
      tile(ctx, a[i], BX + x * cs, BY + y * cs, cs, Math.min(1, ps * 1.3), i * 1.37);
      ctx.restore();
      if (det && det.openLake[i]) {
        ctx.save(); ctx.setLineDash([4, 4]); ctx.lineDashOffset = -clock * 10; ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 1.5;
        TA.rrect(ctx, BX + x * cs + 3, BY + y * cs + 3, cs - 6, cs - 6, cs * 0.18); ctx.stroke(); ctx.restore();
      }
    }
    /* lighthouse beams */
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < a.length; i++) {
      if (a[i] !== LIT || popScale(i) < 0.9) continue;
      var lq = cellXY(i), ang = clock * 0.9 + i;
      var bgr = ctx.createRadialGradient(lq.x, lq.y - cs * 0.2, 2, lq.x, lq.y - cs * 0.2, cs * 3.2);
      bgr.addColorStop(0, 'rgba(255,209,102,0.32)'); bgr.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = bgr;
      ctx.beginPath(); ctx.moveTo(lq.x, lq.y - cs * 0.2); ctx.arc(lq.x, lq.y - cs * 0.2, cs * 3.2, ang - 0.22, ang + 0.22); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    /* ghost */
    if (S.ghost && S.cur && S.phase === 'play') {
      var gh = S.ghost, p = S.cur, valid = gh.valid;
      p.cells.forEach(function (c, j) {
        var gx = BX + (gh.x + c[0]) * cs, gy = BY + (gh.y + c[1]) * cs, occ = a[(gh.y + c[1]) * n + gh.x + c[0]] !== SEA;
        if (!occ) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; TA.rrect(ctx, gx + 4, gy + 6, cs - 6, cs - 6, cs * 0.18); ctx.fill(); tile(ctx, c[2], gx, gy - 3, cs, 0.5, j * 1.7); }
        TA.rrect(ctx, gx + 2, gy - 1, cs - 4, cs - 4, cs * 0.18);
        ctx.strokeStyle = valid ? 'rgba(255,255,255,' + (0.7 + 0.3 * Math.sin(clock * 6)) + ')' : (occ ? 'rgba(255,90,120,0.95)' : 'rgba(255,90,120,0.5)');
        ctx.lineWidth = 2.4; ctx.stroke();
        if (!valid && occ) { ctx.fillStyle = 'rgba(255,60,100,0.25)'; ctx.fill(); }
      });
    }
    ctx.restore();
  }
  function popScale(i) {
    var t = clock - S.born[i];
    if (t < 0) return 0;
    if (t > 0.4) return 1;
    var k = t / 0.4;
    return 1 + Math.sin(k * Math.PI) * 0.18 * (1 - k) + (k < 0.25 ? (k / 0.25 - 1) * 0.6 : 0);
  }

  /* ---------- HUD and tray ---------- */
  var BOX = {
    left: { x: 14, y: 478, w: 104, h: 50 },
    cur: { x: 14, y: 538, w: 170, h: 170 },
    rot: { x: 238, y: 592, r: 40 },
    skip: { x: 198, y: 656, w: 80, h: 44 },
    res: { x: 292, y: 538, w: 114, h: 170 }
  };
  function inBox(b, x, y) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
  function zoneAt(x, y) {
    if (S.phase !== 'play') return 'none';
    if (x >= BX - 6 && x <= BX + BS + 6 && y >= BY - 6 && y <= BY + BS + 6) return 'grid';
    if (inBox(BOX.cur, x, y)) return 'cur';
    if (TA.dist(x, y, BOX.rot.x, BOX.rot.y) <= BOX.rot.r + 10) return 'rot';
    if (inBox(BOX.skip, x, y)) return 'skip';
    if (inBox(BOX.res, x, y)) return 'res';
    if (S.goalMet && inBox(BOX.left, x, y)) return 'sail';
    return 'none';
  }
  function label(ctx, s, x, y, size, col, align, wt) {
    ctx.font = (wt || '900') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = 'rgba(4,6,14,0.85)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function panel(ctx, x, y, w, h, r, stroke, fill) {
    TA.rrect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill || 'rgba(17,21,34,0.92)'; ctx.fill();
    ctx.strokeStyle = stroke || 'rgba(139,92,246,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  function wrap(ctx, s, maxW, size) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = s.split(' '), lines = [], line = '';
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    return lines;
  }
  function drawHud(g, ctx) {
    var D = S.ch.D;
    label(ctx, S.k > FINAL ? 'CHART ' + S.k : 'CHART ' + S.k + '/' + FINAL, 18, 16, 11, '#b9a6ff', 'left');
    label(ctx, D.name, 18 + (S.k > 9 ? 70 : 66), 16, 15, '#ffffff', 'left');
    label(ctx, '\u2605 ' + S.stars, W - 18, 16, 13, '#FFD166', 'right');
    /* goal bar with the dropped piece's preview */
    var bx = 18, by = 30, bw = W - 36, bh = 18, ratio = C(S.stagePts / S.goal, 0, 1);
    TA.rrect(ctx, bx, by, bw, bh, 9); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
    if (S.preview && S.preview.pts > 0) {
      var pr = C((S.stagePts + S.preview.pts) / S.goal, 0, 1);
      TA.rrect(ctx, bx, by, Math.max(18, bw * pr), bh, 9); ctx.fillStyle = 'rgba(255,209,102,' + (0.28 + 0.12 * Math.sin(clock * 6)) + ')'; ctx.fill();
    }
    if (ratio > 0) {
      TA.rrect(ctx, bx, by, Math.max(18, bw * ratio), bh, 9);
      var gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, S.goalMet ? '#A3E635' : '#4D8DFF'); gr.addColorStop(1, S.goalMet ? '#d9ff8a' : '#35D9F2');
      ctx.fillStyle = gr; ctx.fill();
    }
    TA.rrect(ctx, bx, by, bw, bh, 9); ctx.strokeStyle = S.goalMet ? 'rgba(163,230,53,0.8)' : 'rgba(53,217,242,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
    var txt = S.stagePts + ' / ' + S.goal + (S.goalMet ? '  \u2713' : '');
    if (S.preview && S.phase === 'play') txt += '   ' + (S.preview.pts >= 0 ? '+' : '') + S.preview.pts;
    label(ctx, txt, W / 2, by + bh / 2 + 0.5, 12, '#ffffff');
    /* rules in play */
    var kinds = [FOR, FLD];
    if (D.kinds.indexOf('village') > -1) kinds.push(VIL);
    if (D.kinds.indexOf('lake') > -1) kinds.push(LAK);
    if (D.light) kinds.push(LIT);
    if (D.harbour) kinds.push(HAR);
    if (D.volc) kinds.push(VOL);
    ctx.font = '800 10px system-ui, -apple-system, "Segoe UI", sans-serif';
    var widths = kinds.map(function (k) { return 18 + ctx.measureText(LEGEND[k]).width + 8; }), tw = widths.reduce(function (s, v) { return s + v; }, 0);
    var sc = Math.min(1, (W - 24) / tw), lx = W / 2 - tw * sc / 2, ly = 66;
    ctx.save(); ctx.translate(lx, ly); ctx.scale(sc, sc);
    var ox = 0;
    kinds.forEach(function (k, j) {
      tile(ctx, k, ox - 1, -9, 18, 1, j);
      ctx.font = '800 10px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#cfd8f0'; ctx.fillText(LEGEND[k], ox + 18, 0);
      ox += widths[j];
    });
    ctx.restore();
  }
  function drawTray(g, ctx) {
    /* pieces left or sail on */
    var L = BOX.left;
    if (S.goalMet && S.phase === 'play') {
      var pulse = 0.5 + 0.5 * Math.sin(clock * 4);
      panel(ctx, L.x, L.y, L.w, L.h, 12, 'rgba(163,230,53,' + (0.6 + 0.4 * pulse) + ')', 'rgba(40,64,14,0.9)');
      label(ctx, 'SAIL ON \u25b8', L.x + L.w / 2, L.y + 17, 13, '#d9ff8a');
      label(ctx, 'bank +' + remaining() * BANK, L.x + L.w / 2, L.y + 35, 11, '#ffffff', 'center', '800');
    } else {
      panel(ctx, L.x, L.y, L.w, L.h, 12, 'rgba(77,141,255,0.35)');
      label(ctx, String(remaining()), L.x + 30, L.y + L.h / 2, 22, '#ffffff');
      label(ctx, 'pieces', L.x + 72, L.y + 18, 11, '#9fb0d8', 'center', '800');
      label(ctx, 'left', L.x + 72, L.y + 33, 11, '#9fb0d8', 'center', '800');
    }
    ctx.save(); ctx.translate(123, 503); ctx.rotate(-Math.PI / 2); label(ctx, 'NEXT', 0, 0, 9, '#9fb0d8', 'center', '800'); ctx.restore();
    for (var i = 0; i < 3; i++) {
      var bx = 132 + i * 92, by = 478, p = S.queue[i];
      panel(ctx, bx, by, 84, 50, 10, p && p.big ? 'rgba(255,209,102,0.7)' : 'rgba(139,92,246,0.3)', 'rgba(12,15,28,0.85)');
      if (p) { var s = Math.min(13, 40 / p.h, 70 / p.w); drawPiece(ctx, p, bx + 42, by + 25, s, 0.95, { noFrame: true }); }
    }
    /* current piece */
    var B = BOX.cur, cur = S.cur, glow = S.phase === 'play' && cur;
    panel(ctx, B.x, B.y, B.w, B.h, 16, cur && cur.big ? 'rgba(255,209,102,0.9)' : 'rgba(53,217,242,' + (glow ? 0.55 + 0.2 * Math.sin(clock * 3) : 0.3) + ')', 'rgba(12,16,30,0.94)');
    if (cur) {
      var dragging = S.drag && S.drag.moved;
      var cs = Math.min(34, (B.w - 30) / cur.w, (B.h - 46) / cur.h);
      ctx.save();
      var ccx = B.x + B.w / 2, ccy = B.y + B.h / 2 - 6;
      if (S.rotAnim > 0) { ctx.translate(ccx, ccy); ctx.rotate(-S.rotAnim * Math.PI / 2); ctx.translate(-ccx, -ccy); }
      drawPiece(ctx, cur, ccx, ccy, cs, dragging ? 0.25 : 1);
      ctx.restore();
      if (cur.big) label(ctx, '+' + BIG_BONUS + ' GOLD', B.x + B.w / 2, B.y + 14, 11, '#FFD166');
      label(ctx, S.placedRun < 2 ? 'DRAG ME' : 'tap to rotate', B.x + B.w / 2, B.y + B.h - 14, 10, S.placedRun < 2 ? '#7ff0ff' : '#7f8db0', 'center', '800');
    }
    if (S.noRoomT > 0 && cur) label(ctx, 'No room for this piece', B.x + B.w / 2, B.y - 2, 12, '#ff9fb5');
    /* rotate */
    var R = BOX.rot;
    ctx.save();
    ctx.beginPath(); ctx.arc(R.x, R.y, R.r, 0, 6.283); ctx.fillStyle = 'rgba(17,21,40,0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(53,217,242,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.translate(R.x, R.y); ctx.rotate(-(S.rotAnim || 0) * 1.2);
    ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -2, 15, -2.6, 1.4); ctx.stroke();
    ctx.fillStyle = '#35D9F2'; ctx.beginPath(); ctx.moveTo(3, 16); ctx.lineTo(-7, 11); ctx.lineTo(4, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, 'ROTATE', R.x, R.y + R.r + 8, 9, '#9fdcf0', 'center', '800');
    /* skip */
    var K = BOX.skip, armed = S.skipArm > 0;
    panel(ctx, K.x, K.y, K.w, K.h, 12, armed ? 'rgba(244,114,182,0.95)' : 'rgba(244,114,182,0.35)', armed ? 'rgba(70,16,44,0.95)' : 'rgba(17,21,34,0.9)');
    label(ctx, armed ? 'TAP AGAIN' : 'SKIP', K.x + K.w / 2, K.y + K.h / 2, armed ? 10 : 12, armed ? '#ffd0e6' : '#e7a3c6');
    /* reserve */
    var Rs = BOX.res;
    panel(ctx, Rs.x, Rs.y, Rs.w, Rs.h, 16, 'rgba(139,92,246,' + (0.45 + 0.4 * (S.holdAnim || 0)) + ')', 'rgba(20,14,40,0.92)');
    label(ctx, 'RESERVE', Rs.x + Rs.w / 2, Rs.y + 14, 10, '#c9b8ff', 'center', '800');
    if (S.reserve) {
      var rp = S.reserve, rs = Math.min(24, (Rs.w - 22) / rp.w, (Rs.h - 56) / rp.h);
      drawPiece(ctx, rp, Rs.x + Rs.w / 2, Rs.y + Rs.h / 2 + 2, rs, 1);
      label(ctx, 'tap to swap', Rs.x + Rs.w / 2, Rs.y + Rs.h - 14, 10, '#9a8acc', 'center', '800');
    } else {
      ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(139,92,246,0.4)'; ctx.lineWidth = 1.5;
      TA.rrect(ctx, Rs.x + 22, Rs.y + 42, Rs.w - 44, Rs.h - 84, 10); ctx.stroke(); ctx.restore();
      label(ctx, 'tap to keep', Rs.x + Rs.w / 2, Rs.y + Rs.h / 2, 10, '#9a8acc', 'center', '800');
      label(ctx, 'a piece', Rs.x + Rs.w / 2, Rs.y + Rs.h / 2 + 14, 10, '#9a8acc', 'center', '800');
    }
  }
  function drawDragPiece(ctx) {
    if (!S.drag || !S.drag.moved || !S.cur || S.ghost) return;
    var cs = Math.min(S.cs, 46);
    drawPiece(ctx, S.cur, S.drag.x, S.drag.y - S.drag.lift, cs, 0.85);
  }
  function drawPreviewTag(ctx) {
    if (!S.ghost || !S.cur || S.phase !== 'play') return;
    var gh = S.ghost, cs = S.cs, x = BX + (gh.x + S.cur.w / 2) * cs, y = BY + gh.y * cs - 14;
    if (y < BY + 8) y = BY + (gh.y + S.cur.h) * cs + 14;
    if (!gh.valid) { label(ctx, 'blocked', x, y, 13, '#ff8fa3'); return; }
    var pts = S.preview ? S.preview.pts : 0, s = (pts >= 0 ? '+' : '') + pts;
    ctx.font = '900 16px system-ui, -apple-system, "Segoe UI", sans-serif';
    var w = ctx.measureText(s).width + 18;
    panel(ctx, x - w / 2, y - 12, w, 24, 12, pts > 0 ? 'rgba(255,209,102,0.8)' : 'rgba(150,160,200,0.6)', 'rgba(10,12,24,0.88)');
    label(ctx, s, x, y + 0.5, 15, pts > 0 ? '#FFD166' : pts < 0 ? '#ff8fa3' : '#b8c2e0');
    if (gh.src === 'tap' && !(S.drag && S.drag.moved)) label(ctx, 'tap again to drop', x, y - 22, 10, '#cfe9ff', 'center', '800');
  }
  function drawBanner(ctx) {
    if (!S.banner || S.bannerT <= 0 || S.phase !== 'play') return;
    var a = C(S.bannerT / 0.5, 0, 1), y = BY + BS * 0.42;
    ctx.save(); ctx.globalAlpha = a;
    var gr = ctx.createLinearGradient(0, y - 60, 0, y + 60); gr.addColorStop(0, 'rgba(8,10,18,0)'); gr.addColorStop(0.5, 'rgba(8,10,18,0.78)'); gr.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = gr; ctx.fillRect(BX, y - 64, BS, 128);
    label(ctx, S.banner.k, W / 2, y - 34, 12, S.k === FINAL ? '#FFD166' : '#b9a6ff');
    label(ctx, S.banner.t, W / 2, y, 30, '#ffffff');
    label(ctx, S.banner.s, W / 2, y + 32, 15, '#7ff0ff', 'center', '800');
    ctx.restore();
  }
  function drawTip(ctx) {
    if (!S.tip || S.phase !== 'play' || S.bannerT > 0.6) return;
    var tp = S.tip, lines = wrap(ctx, tp.s, 290, 13), h = 30 + lines.length * 17, x = BX + 4, y = BY + BS - h - 6, w = BS - 8;
    var a = C(S.tipT / 0.4, 0, 1) * C(S.tipAge * 3, 0, 1);
    var near = (S.ghost && BY + (S.ghost.y + S.cur.h) * S.cs > y) || (S.drag && S.drag.moved && S.drag.y - S.drag.lift > y - 30);
    if (near) a *= 0.3;
    ctx.save(); ctx.globalAlpha = a;
    panel(ctx, x, y, w, h, 14, tp.id === 'goal' ? 'rgba(163,230,53,0.8)' : 'rgba(255,209,102,0.7)', 'rgba(14,16,30,0.94)');
    if (tp.k) tile(ctx, tp.k, x + 10, y + h / 2 - 20, 40, 1, 0);
    else if (tp.id === 'big') { var bp = mkPiece([[0, 0, FOR], [1, 0, FLD], [1, 1, VIL]], true); drawPiece(ctx, bp, x + 30, y + h / 2, 15, 1); }
    else { ctx.fillStyle = '#A3E635'; ctx.beginPath(); ctx.arc(x + 30, y + h / 2, 12, 0, 6.283); ctx.fill(); label(ctx, '\u2713', x + 30, y + h / 2, 14, '#0b1a05'); }
    label(ctx, tp.t, x + 62, y + 15, 12, tp.id === 'goal' ? '#d9ff8a' : '#FFD166', 'left');
    lines.forEach(function (ln, j) { label(ctx, ln, x + 62, y + 33 + j * 17, 13, '#e6ebff', 'left', '700'); });
    ctx.restore();
  }
  function drawHand(ctx) {
    if (S.k !== 1 || S.placedRun > 0 || S.phase !== 'play' || (S.drag && S.drag.moved) || S.ghost || S.bannerT > 0.4) return;
    var t = (clock % 2.2) / 2.2, k = TA.ease(C(t / 0.75, 0, 1));
    var sx = BOX.cur.x + BOX.cur.w / 2, sy = BOX.cur.y + 70, ex = BX + BS * 0.5, ey = BY + BS * 0.55;
    var x = TA.lerp(sx, ex, k), y = TA.lerp(sy, ey, k) - Math.sin(k * Math.PI) * 60;
    ctx.save(); ctx.globalAlpha = 0.8 * (t < 0.85 ? 1 : (1 - t) / 0.15);
    ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(127,240,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) / 2, Math.min(sy, ey) - 90, ex, ey); ctx.stroke(); ctx.setLineDash([]);
    TA.glow(ctx, x, y, 34, '#35D9F2', 0.6);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(127,240,255,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 16 + 6 * Math.sin(clock * 8), 0, 6.283); ctx.stroke();
    drawPiece(ctx, S.cur || mkPiece([[0, 0, FOR]]), x, y - 46, 20, 0.7);
    ctx.restore();
    label(ctx, 'Drag a piece onto the sea', W / 2, BY + BS * 0.78, 15, '#7ff0ff');
  }
  function button(ctx, id, x, y, w, h, txt, primary) {
    panel(ctx, x, y, w, h, 14, primary ? 'rgba(163,230,53,0.9)' : 'rgba(139,92,246,0.7)', primary ? 'rgba(36,60,12,0.95)' : 'rgba(26,18,52,0.95)');
    label(ctx, txt, x + w / 2, y + h / 2, 15, primary ? '#e4ffb0' : '#e0d6ff');
    S.btns.push({ id: id, x: x, y: y, w: w, h: h });
  }
  function star(ctx, x, y, r, on) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = on ? '#FFD166' : 'rgba(255,255,255,0.12)'; ctx.fill();
    if (on) TA.glow(ctx, x, y, r * 1.8, '#FFD166', 0.4);
  }
  function drawClear(g, ctx) {
    var c = S.clear, a = C(S.phaseT * 3, 0, 1), x = 40, y = 150, w = W - 80, h = 300;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,6,14,0.55)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, x, y, w, h, 20, 'rgba(163,230,53,0.8)', 'rgba(14,18,32,0.97)');
    label(ctx, c.final ? 'FINAL CHART CLEAR' : 'CHART CLEAR', W / 2, y + 30, 13, '#A3E635');
    label(ctx, S.ch.D.name, W / 2, y + 60, 26, '#ffffff');
    for (var i = 0; i < 3; i++) star(ctx, W / 2 + (i - 1) * 44, y + 104, 17, i < c.stars && S.phaseT > 0.3 + i * 0.18);
    var rows = [['Chart points', c.pts + ' / ' + c.goal], ['Pieces banked', c.left ? c.left + ' \u00d7 ' + BANK + ' = +' + c.bonus : '\u2014'], ['Chart bonus', '+' + c.clearB], ['Score', String(g.score)]];
    rows.forEach(function (r, j) {
      var ry = y + 146 + j * 28;
      label(ctx, r[0], x + 26, ry, 14, '#aab6d8', 'left', '800');
      label(ctx, r[1], x + w - 26, ry, 15, j === 3 ? '#FFD166' : '#ffffff', 'right');
    });
    label(ctx, c.final ? 'Tap to finish the atlas \u25b8' : 'Tap for the next chart \u25b8', W / 2, y + h - 26, 14, S.phaseT > 0.45 ? '#7ff0ff' : '#44506e');
    ctx.restore();
  }
  function drawEnding(g, ctx) {
    var a = C(S.phaseT * 2, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,6,14,0.6)'; ctx.fillRect(0, 0, W, H);
    var x = 34, y = 130, w = W - 68, h = 380;
    panel(ctx, x, y, w, h, 22, 'rgba(255,209,102,0.9)', 'rgba(16,14,30,0.97)');
    TA.glow(ctx, W / 2, y + 70, 90, '#FFD166', 0.35 + 0.1 * Math.sin(clock * 2));
    tile(ctx, LIT, W / 2 - 30, y + 36, 60, 1, 0);
    label(ctx, 'ARCHIPELAGO CHARTED', W / 2, y + 122, 22, '#FFD166');
    label(ctx, 'All seven charts of the atlas are done.', W / 2, y + 152, 14, '#e6ebff', 'center', '700');
    label(ctx, 'Score ' + g.score + '   \u2605 ' + S.stars + ' of 21', W / 2, y + 182, 16, '#ffffff');
    label(ctx, 'Open Sea charts go on, each goal a little higher.', W / 2, y + 214, 12, '#9fb0d8', 'center', '700');
    S.btns = [];
    button(ctx, 'sail', x + 24, y + 244, w - 48, 52, 'Keep sailing \u25b8', true);
    button(ctx, 'finish', x + 24, y + 308, w - 48, 48, 'Finish the run', false);
    ctx.restore();
  }
  function drawFail(ctx) {
    var a = C(S.phaseT * 3, 0, 1), y = BY + BS / 2;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.7)'; ctx.fillRect(BX, y - 56, BS, 112);
    label(ctx, 'OUT OF PIECES', W / 2, y - 18, 26, '#ff9fb5');
    label(ctx, 'Needed ' + S.goal + ', made ' + S.stagePts, W / 2, y + 18, 16, '#ffffff', 'center', '800');
    ctx.restore();
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawHud(g, ctx);
    drawTray(g, ctx);
    if (g.state() !== 'play') return;
    drawPreviewTag(ctx);
    drawDragPiece(ctx);
    drawHand(ctx);
    drawBanner(ctx);
    drawTip(ctx);
    if (S.phase === 'fail') drawFail(ctx);
    if (S.phase === 'clear') drawClear(g, ctx);
    if (S.phase === 'ending') drawEnding(g, ctx);
  }

  /* ---------- input ---------- */
  function hitBtn(x, y) { for (var i = 0; i < S.btns.length; i++) { var b = S.btns[i]; if (inBox(b, x, y)) return b.id; } return null; }
  function onGhost(x, y) {
    if (!S.ghost || !S.cur) return false;
    var cx = Math.floor((x - BX) / S.cs) - S.ghost.x, cy = Math.floor((y - BY) / S.cs) - S.ghost.y;
    return S.cur.cells.some(function (c) { return c[0] === cx && c[1] === cy; });
  }
  function down(g, p, e) {
    var mouse = e && e.pointerType === 'mouse';
    if (S.phase === 'clear') { continueOn(g); return; }
    if (S.phase === 'ending') {
      if (S.phaseT < 0.5) return;
      var id = hitBtn(p.x, p.y);
      if (id === 'sail') { startStage(g, S.k + 1); g.sfx('whoosh'); }
      if (id === 'finish') finishRun(g, 'Archipelago charted!');
      return;
    }
    if (S.phase !== 'play') return;
    if (mouse && e.button === 2) { rotate(g); return; }
    var z = zoneAt(p.x, p.y);
    S.press = { z: z, x: p.x, y: p.y, mouse: mouse, onGhost: false, newGhost: false };
    if (z === 'grid' || z === 'cur') S.bannerT = Math.min(S.bannerT, 0.35);
    if (z === 'cur' && S.cur) S.drag = { x: p.x, y: p.y, sx: p.x, sy: p.y, lift: mouse ? 0 : LIFT, moved: false };
    else if (z === 'grid' && S.cur) {
      if (mouse) { var gm = ghostFromPoint(p.x, p.y, S.cur); setGhost(gm.x, gm.y, 'mouse'); }
      else if (onGhost(p.x, p.y)) { S.press.onGhost = true; S.adjust = { gx: S.ghost.x, gy: S.ghost.y, px: p.x, py: p.y }; }
      else {
        var gt = ghostFromPoint(p.x, p.y, S.cur); setGhost(gt.x, gt.y, 'tap'); S.press.newGhost = true;
        S.adjust = { gx: S.ghost.x, gy: S.ghost.y, px: p.x, py: p.y };
        g.sfx('blip');
      }
    }
  }
  function move(g, p, dx, dy, e) {
    var mouse = e && e.pointerType === 'mouse';
    if (S.phase !== 'play' || !S.cur) return;
    if (S.drag) {
      S.drag.x = p.x; S.drag.y = p.y;
      if (!S.drag.moved && TA.dist(p.x, p.y, S.drag.sx, S.drag.sy) > 10) { S.drag.moved = true; S.ghost = null; }
      if (S.drag.moved) {
        var ty = p.y - S.drag.lift;
        if (ty < BY + BS + S.cs * 0.6 && p.x > BX - S.cs && p.x < BX + BS + S.cs) { var gd = ghostFromPoint(p.x, ty, S.cur); setGhost(gd.x, gd.y, 'drag'); }
        else if (S.ghost) { S.ghost = null; S.preview = null; }
      }
      return;
    }
    if (S.adjust && g.ptr.down && !mouse) {
      var nx = S.adjust.gx + Math.round((p.x - S.adjust.px) / S.cs), ny = S.adjust.gy + Math.round((p.y - S.adjust.py) / S.cs);
      if (Math.abs(p.x - S.adjust.px) + Math.abs(p.y - S.adjust.py) > 8) S.press && (S.press.moved = true);
      setGhost(nx, ny, 'tap');
      return;
    }
    if (mouse && !g.ptr.down) {
      if (zoneAt(p.x, p.y) === 'grid') { var gm = ghostFromPoint(p.x, p.y, S.cur); setGhost(gm.x, gm.y, 'mouse'); }
      else if (S.ghost && S.ghost.src === 'mouse') { S.ghost = null; S.preview = null; }
    }
  }
  function up(g, p, info, e) {
    var pr = S.press; S.press = null;
    if (S.phase !== 'play') { S.drag = null; S.adjust = null; return; }
    if (S.drag) {
      var d = S.drag; S.drag = null;
      if (!d.moved) { rotate(g); return; }
      if (S.ghost && S.ghost.src === 'drag') {
        if (S.ghost.valid) place(g, S.ghost.x, S.ghost.y);
        else { g.sfx('miss'); S.ghost = null; S.preview = null; }
      } else g.sfx('whoosh');
      return;
    }
    S.adjust = null;
    if (!pr) return;
    var z = zoneAt(p.x, p.y);
    if (pr.z === 'grid') {
      if (pr.mouse) { if (info.travel < 20 && S.ghost) place(g, S.ghost.x, S.ghost.y); return; }
      if (pr.onGhost && info.tap && !pr.moved) { if (S.ghost.valid) place(g, S.ghost.x, S.ghost.y); else { g.sfx('miss'); g.fx.shake(2, 0.1); } }
      return;
    }
    if (z !== pr.z || info.travel > 30) return;
    if (z === 'rot') rotate(g);
    else if (z === 'res') hold(g);
    else if (z === 'skip') skip(g, false);
    else if (z === 'sail') bank(g);
  }
  function key(g, k) {
    if (S.phase === 'clear') { if (k === 'Space' || k === 'Enter') continueOn(g); return; }
    if (S.phase === 'ending') {
      if (S.phaseT < 0.5) return;
      if (k === 'Space' || k === 'Enter') { startStage(g, S.k + 1); g.sfx('whoosh'); }
      else if (k === 'KeyF') finishRun(g, 'Archipelago charted!');
      return;
    }
    if (S.phase !== 'play' || !S.cur) return;
    var gh = S.ghost && S.ghost.src === 'key' ? S.ghost : null;
    var base = gh || S.ghost || { x: Math.floor((S.n - S.cur.w) / 2), y: Math.floor((S.n - S.cur.h) / 2) };
    if (/^Arrow|^Key[WASD]$/.test(k) && k !== 'KeyR') {
      var dx = (k === 'ArrowLeft' || k === 'KeyA') ? -1 : (k === 'ArrowRight' || k === 'KeyD') ? 1 : 0;
      var dy = (k === 'ArrowUp' || k === 'KeyW') ? -1 : (k === 'ArrowDown' || k === 'KeyS') ? 1 : 0;
      if (!S.ghost) setGhost(base.x, base.y, 'key'); else setGhost(base.x + dx, base.y + dy, 'key');
      if (!S.ghost) return;
      S.ghost.src = 'key';
      return;
    }
    if (k === 'KeyR' || k === 'KeyE' || k === 'KeyX' || k === 'KeyQ') { rotate(g); return; }
    if (k === 'Space' || k === 'Enter') {
      if (!S.ghost) { setGhost(base.x, base.y, 'key'); return; }
      if (S.ghost.valid) place(g, S.ghost.x, S.ghost.y); else { g.sfx('miss'); g.fx.shake(2, 0.1); }
      return;
    }
    if (k === 'KeyH' || k === 'KeyC' || k === 'ShiftLeft' || k === 'ShiftRight') { hold(g); return; }
    if (k === 'Backspace' || k === 'Delete' || k === 'KeyK') { skip(g, false); return; }
    if (k === 'KeyB') bank(g);
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__isle = function () { return S; };
    window.__isleCore = { evalBoard: evalBoard, placements: placements, fits: fits, apply: apply, rotPiece: rotPiece, rotations: rotations, canPlace: canPlace, solve: solve, genStage: genStage, stageDef: stageDef,
      BX: BX, BY: BY, BS: BS, BOX: BOX, LIFT: LIFT, FINAL: FINAL, BANK: BANK, jump: function (k) { startStage(TA.current, k); } };
  }
  TA.run({
    slug: 'isle-tiles', width: W, height: H, maxScale: 1.25,
    waitAt: 0.63,
    coachAt: 0.16,
    waitForInput: true,
    coach: 'Phone: drag a piece onto the sea, or tap a spot and tap again to drop. Tap the piece to rotate. Mouse: point and click to drop, right-click to rotate. Keys: arrows move, R rotates, Space drops, H keeps a piece.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Seven charts to the Archipelago, then Open Sea charts with higher goals.' },
      { id: 'daily', label: "Today's run", hint: 'Same charts and pieces for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; },
    onPause: function () { S.drag = null; S.adjust = null; S.press = null; },
    down: down, move: move, up: up, key: key
  });
})();
