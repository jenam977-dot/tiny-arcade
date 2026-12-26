/* Dice Rows — a dice placement game on a 4x4 board. Every turn three dice
   are rolled; place each one in an empty cell. A row, column or diagonal that
   fills up scores by its pattern and clears in a burst. A full line with no
   pattern jams and stays until a crossing line clears through it. Clearing two
   lines with one die earns a reroll. Stones (dice you don't choose) start to
   land from level 2. The run ends when a die has nowhere to go.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 720;
  var BG0 = '#080A12', BG1 = '#111522', VIO = '#8B5CF6', BLU = '#4D8DFF', CY = '#35D9F2', PINK = '#F472B6', GRN = '#A3E635', GOLD = '#FFD166', RED = '#FF5C7A';
  var DIE_COL = [null, CY, BLU, VIO, PINK, GOLD, GRN];
  var STONE_COL = '#9AA3BF';

  /* ---------- board geometry ---------- */
  var N = 4, CELL = 86, GAP = 8, BOARD = N * CELL + (N - 1) * GAP;
  var BX = (W - BOARD) / 2, BY = 84;
  var HINT_Y = BY + BOARD + 20, HINT_H = 84, TRAY_Y = 606, TRAY_X = [92, 192, 292], RR_X = 404, RR_R = 36;
  function cx(i) { return BX + (i % N) * (CELL + GAP) + CELL / 2; }
  function cy(i) { return BY + ((i / N) | 0) * (CELL + GAP) + CELL / 2; }
  function cellAt(x, y) {
    var c = Math.floor((x - BX) / (CELL + GAP)), r = Math.floor((y - BY) / (CELL + GAP));
    if (c < 0 || c >= N || r < 0 || r >= N) return -1;
    var lx = x - BX - c * (CELL + GAP), ly = y - BY - r * (CELL + GAP);
    if (lx > CELL + GAP / 2 || ly > CELL + GAP / 2) return -1;
    return r * N + c;
  }

  /* ten lines: 4 rows, 4 columns, 2 diagonals (cells listed in line order) */
  var LINES = [], LINE_NAME = [], LINES_OF = [];
  (function () {
    var r, c, i;
    for (r = 0; r < N; r++) { LINES.push([r * 4, r * 4 + 1, r * 4 + 2, r * 4 + 3]); LINE_NAME.push('Row ' + (r + 1)); }
    for (c = 0; c < N; c++) { LINES.push([c, c + 4, c + 8, c + 12]); LINE_NAME.push('Column ' + (c + 1)); }
    LINES.push([0, 5, 10, 15]); LINE_NAME.push('Diagonal');
    LINES.push([3, 6, 9, 12]); LINE_NAME.push('Diagonal');
    for (i = 0; i < 16; i++) LINES_OF.push([]);
    LINES.forEach(function (L, li) { L.forEach(function (ci) { LINES_OF[ci].push(li); }); });
  })();

  /* ---------- patterns (pure) ---------- */
  var PAT = {
    quad: { name: 'QUAD', pts: 400, col: GOLD, rank: 6, desc: 'all four the same' },
    stairs: { name: 'STAIRS', pts: 300, col: GRN, rank: 5, desc: 'a run in order' },
    run: { name: 'RUN', pts: 180, col: CY, rank: 4, desc: 'four in a row' },
    triple: { name: 'TRIPLE', pts: 120, col: PINK, rank: 3, desc: 'three the same' },
    pairs: { name: '2 PAIRS', pts: 100, col: VIO, rank: 2, desc: 'two pairs' },
    odd: { name: 'ALL ODD', pts: 80, col: BLU, rank: 1, desc: 'all odd' },
    even: { name: 'ALL EVEN', pts: 80, col: BLU, rank: 1, desc: 'all even' }
  };
  var PAT_ORDER = ['quad', 'stairs', 'run', 'triple', 'pairs', 'odd', 'even'];
  /* Patterns that no longer clear at the current level (the bar rises as you level up). */
  var OFF = {};
  function setRules(level) {
    OFF = {};
    if (level >= TUNE.fadeOdd) { OFF.odd = 1; OFF.even = 1; }
    if (level >= TUNE.fadePairs) OFF.pairs = 1;
    return OFF;
  }
  /* vals: four dice values in line order. Returns the best pattern id that still clears, or null. */
  function patternOf(vals) {
    var cnt = [0, 0, 0, 0, 0, 0, 0], i, mx = 0, pairs = 0, odd = 0;
    for (i = 0; i < 4; i++) { cnt[vals[i]]++; if (vals[i] & 1) odd++; }
    for (i = 1; i <= 6; i++) { if (cnt[i] > mx) mx = cnt[i]; if (cnt[i] === 2) pairs++; }
    if (mx === 4) return 'quad';
    if (mx === 1) {
      var lo = Math.min(vals[0], vals[1], vals[2], vals[3]), hi = Math.max(vals[0], vals[1], vals[2], vals[3]);
      if (hi - lo === 3) {
        var up = vals[1] === vals[0] + 1 && vals[2] === vals[1] + 1 && vals[3] === vals[2] + 1;
        var dn = vals[1] === vals[0] - 1 && vals[2] === vals[1] - 1 && vals[3] === vals[2] - 1;
        return up || dn ? 'stairs' : 'run';
      }
    }
    if (mx === 3) return 'triple';
    if (pairs === 2 && !OFF.pairs) return 'pairs';
    if (odd === 4 && !OFF.odd) return 'odd';
    if (odd === 0 && !OFF.even) return 'even';
    return null;
  }
  function lineVals(b, li) { var L = LINES[li]; return [b[L[0]], b[L[1]], b[L[2]], b[L[3]]]; }
  function lineFull(b, li) { var L = LINES[li]; return b[L[0]] && b[L[1]] && b[L[2]] && b[L[3]]; }
  function lineScore(pat, vals) { return PAT[pat].pts + (vals[0] + vals[1] + vals[2] + vals[3]) * 5; }
  function multStr(chain) { var m = chainMult(chain); return String(Math.round(m * 100) / 100); }
  function chainMult(chain) { return 1 + 0.25 * Math.min(8, Math.max(0, chain - 1)); }
  /* What happens when the cell just set in b (values 0..6) completes lines.
     Does not change b. Returns matches [{li, pat, vals, pts}], cells to clear, jams (lines left full with no pattern). */
  function resolve(b, cell) {
    var res = { matches: [], clear: [], jams: [], base: 0 }, li, k, seen = {};
    var lines = LINES_OF[cell];
    for (k = 0; k < lines.length; k++) {
      li = lines[k];
      if (!lineFull(b, li)) continue;
      var vals = lineVals(b, li), pat = patternOf(vals);
      if (pat) {
        var pts = lineScore(pat, vals);
        res.matches.push({ li: li, pat: pat, vals: vals, pts: pts });
        res.base += pts;
        LINES[li].forEach(function (ci) { if (!seen[ci]) { seen[ci] = 1; res.clear.push(ci); } });
      }
    }
    for (k = 0; k < lines.length; k++) {
      li = lines[k];
      if (!lineFull(b, li) || patternOf(lineVals(b, li))) continue;
      // still full after the clear? then it jams
      var stays = LINES[li].every(function (ci) { return !seen[ci]; });
      if (stays) res.jams.push(li);
    }
    return res;
  }
  function totalFor(res, chain) {
    if (!res.matches.length) return 0;
    return Math.round(res.base * res.matches.length * chainMult(chain));
  }
  /* patterns a not-yet-full line can still become, after b (with the new die) */
  function possible(b, li) {
    var L = LINES[li], vals = lineVals(b, li), empty = [], out = {}, i;
    for (i = 0; i < 4; i++) if (!vals[i]) empty.push(i);
    var n = Math.pow(6, empty.length);
    for (var m = 0; m < n; m++) {
      var v = vals.slice(), q = m;
      for (i = 0; i < empty.length; i++) { v[empty[i]] = (q % 6) + 1; q = (q / 6) | 0; }
      var p = patternOf(v); if (p) out[p === 'even' ? 'odd' : p] = 1;
    }
    return PAT_ORDER.filter(function (p) { return out[p]; });
  }
  function jammedLines(b) { var out = []; for (var li = 0; li < LINES.length; li++) if (lineFull(b, li) && !patternOf(lineVals(b, li))) out.push(li); return out; }

  /* ---------- difficulty ---------- */
  var LINES_PER_LEVEL = 6;
  function levelFor(lines) { return 1 + Math.floor(lines / LINES_PER_LEVEL); }
  /* turns between stones: none on level 1, then every 4, 3, 2 turns, then every turn */
  var EVERY = [0, 0, 4, 3, 3, 2, 2, 2];
  function stoneEvery(level) { return level < EVERY.length ? EVERY[level] : 1; }
  /* stones per drop: one, then one more every few levels, so every run ends in the end */
  function stoneCount(level) { return level < TUNE.from ? 1 : 2 + Math.floor((level - TUNE.from) / TUNE.step); }
  var TUNE = { from: 10, step: 3, fadeOdd: 5, fadePairs: 9 };

  /* ---------- sprites ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (glowCache[color] = c);
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  var bgCanvas = null, bgR = 0;
  /* drawn at the screen's own pixel size, so stamping it each frame is a plain copy */
  function background(ctx) {
    var R = ctx && ctx.getTransform ? Math.min(3, Math.max(1, Math.round(ctx.getTransform().a * 100) / 100)) : 2;
    if (bgCanvas && bgR === R) return bgCanvas;
    bgR = R;
    var c = document.createElement('canvas'); c.width = Math.round(W * R); c.height = Math.round(H * R);
    var x = c.getContext('2d'); x.scale(R, R);
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, BG1); gr.addColorStop(1, BG0);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var rg = x.createRadialGradient(W / 2, BY + BOARD / 2, 20, W / 2, BY + BOARD / 2, 320);
    rg.addColorStop(0, 'rgba(139,92,246,0.16)'); rg.addColorStop(1, 'rgba(139,92,246,0)');
    x.fillStyle = rg; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(140,160,255,0.07)';
    for (var gx = 12; gx < W; gx += 24) for (var gy = 12; gy < H; gy += 24) x.fillRect(gx, gy, 1.4, 1.4);
    /* the panels that never change: board, cells, hint box, tray */
    TA.rrect(x, BX - 12, BY - 12, BOARD + 24, BOARD + 24, 22); x.fillStyle = 'rgba(12,15,32,0.85)'; x.fill();
    for (var i = 0; i < 16; i++) {
      TA.rrect(x, cx(i) - CELL / 2, cy(i) - CELL / 2, CELL, CELL, 16);
      x.fillStyle = 'rgba(30,36,66,0.55)'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(139,92,246,0.22)'; x.stroke();
    }
    TA.rrect(x, 22, HINT_Y, W - 44, HINT_H, 16); x.fillStyle = 'rgba(16,20,40,0.88)'; x.fill();
    TA.rrect(x, 22, TRAY_Y - 50, W - 44, 100, 22); x.fillStyle = 'rgba(16,20,40,0.88)'; x.fill();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(139,92,246,0.3)'; x.stroke();
    for (i = 0; i < 3; i++) { TA.rrect(x, TRAY_X[i] - 44, TRAY_Y - 44, 88, 88, 18); x.fillStyle = 'rgba(8,10,18,0.6)'; x.fill(); }
    return (bgCanvas = c);
  }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

  var PIPS = {
    1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]
  };
  /* die faces are drawn once per look into a small sprite, then stamped */
  var faceCache = {}, FS = 80, FR = 2, FPAD = 4;
  function dieFace(v, stone, ghost, flat) {
    var key = v + (stone ? 's' : '') + (ghost ? 'g' : '') + (flat ? 'f' : '');
    if (faceCache[key]) return faceCache[key];
    var c = document.createElement('canvas'), full = (FS + FPAD * 2) * FR;
    c.width = c.height = full;
    var ctx = c.getContext('2d');
    ctx.scale(FR, FR); ctx.translate(FS / 2 + FPAD, FS / 2 + FPAD);
    var s = FS, col = stone ? STONE_COL : DIE_COL[v] || '#fff', h = s / 2, r = s * 0.2;
    TA.rrect(ctx, -h, -h, s, s, r);
    var gr = ctx.createLinearGradient(0, -h, 0, h);
    if (stone) { gr.addColorStop(0, '#3a4058'); gr.addColorStop(1, '#232838'); }
    else { gr.addColorStop(0, '#1d2340'); gr.addColorStop(1, '#10142a'); }
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = 3.6; ctx.strokeStyle = col;
    if (ghost) ctx.setLineDash([8, 6]);
    ctx.stroke(); ctx.setLineDash([]);
    if (stone) { // a few cracks
      ctx.strokeStyle = 'rgba(200,208,230,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-h + 5, -h * 0.2); ctx.lineTo(-h * 0.45, -h * 0.05); ctx.lineTo(-h * 0.3, h * 0.35);
      ctx.moveTo(h - 6, h * 0.5); ctx.lineTo(h * 0.55, h * 0.25); ctx.stroke();
    }
    var p = PIPS[v] || [], d = s * 0.25, pr = s * 0.085, i;
    ctx.fillStyle = stone ? '#dfe3f0' : col;
    for (i = 0; i < p.length; i++) { ctx.beginPath(); ctx.arc(p[i][0] * d, p[i][1] * d, pr, 0, 6.2832); ctx.fill(); }
    if (!stone && !flat) {
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffffff';
      for (i = 0; i < p.length; i++) { ctx.beginPath(); ctx.arc(p[i][0] * d - pr * 0.25, p[i][1] * d - pr * 0.25, pr * 0.38, 0, 6.2832); ctx.fill(); }
    }
    return (faceCache[key] = c);
  }
  /* one die, centred at x,y, side s */
  function drawDie(ctx, x, y, s, v, o) {
    o = o || {};
    var col = o.stone ? STONE_COL : DIE_COL[v] || '#fff', a = o.alpha == null ? 1 : o.alpha;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.scale) ctx.scale(o.scale, o.scale);
    if (!o.flat) glow(ctx, 0, 0, s * 0.95, col, (o.glow == null ? 0.55 : o.glow) * a);
    ctx.globalAlpha = a;
    var k = s / FS, full = (FS + FPAD * 2) * k;
    ctx.drawImage(dieFace(v, o.stone, o.ghost, o.flat), -full / 2, -full / 2, full, full);
    ctx.restore();
  }

  /* ---------- run state ---------- */
  var S;
  function seedOf(r) { return Math.floor(r() * 4294967295) >>> 0; }
  function newRun(g) {
    S = {
      b: [], stone: [], born: [], dice: [], sel: 0, phase: 'roll', phaseT: 0, at: 0,
      turn: 1, lines: 0, level: 1, chain: 0, clearedThisTurn: false,
      rerolls: 1, rerollUsed: false, stoneIn: 0, stoneNext: 0, stonesDropped: 0,
      bestCombo: 0, topPat: null, patCount: {},
      dying: [], lineFx: [], jamFx: [], banner: '', bannerSub: '', bannerT: 0, bannerCol: GOLD,
      hover: -1, press: -1, drag: null, cur: 5, kbd: false, ver: 0, badges: null, badgeVer: -1,
      endT: 0, earnFx: 0, shakeTray: 0, levelFx: 0, hintMsg: '', hintT: 0, tutorial: true
    };
    setRules(1);
    for (var i = 0; i < 16; i++) { S.b.push(0); S.stone.push(false); S.born.push(-9); }
    /* three independent streams so Today's run gives everyone the same rolls */
    S.rDice = TA.rng(seedOf(g.rng)); S.rReroll = TA.rng(seedOf(g.rng)); S.rStone = TA.rng(seedOf(g.rng));
    S.stoneNext = S.rStone.int(1, 6);
    g.stat('level', 1); g.stat('lines', 0);
    roll(g);
  }
  function roll(g) {
    S.dice = [];
    for (var i = 0; i < 3; i++) S.dice.push({ v: S.rDice.int(1, 6), used: false, rollT: 0.42 + i * 0.07, face: 1 });
    S.sel = 0; S.rerollUsed = false; S.clearedThisTurn = false;
    S.phase = 'roll'; S.phaseT = 0; S.ver++;
    g.sfx('whoosh');
    for (i = 0; i < 4; i++) TA.tone({ noise: true, f: 2400, f2: 900, d: 0.035, v: 0.12, at: 0.05 + i * 0.08 });
  }
  function emptyCount() { var n = 0; for (var i = 0; i < 16; i++) if (!S.b[i]) n++; return n; }
  function unusedCount() { var n = 0; for (var i = 0; i < 3; i++) if (!S.dice[i].used) n++; return n; }
  function nextUnused(from) {
    for (var k = 0; k < 3; k++) { var i = (from + k) % 3; if (!S.dice[i].used) return i; }
    return -1;
  }

  /* apply a resolve() result: score, clear cells, effects */
  function applyClear(g, res, cell, fromStone) {
    var nl = res.matches.length;
    if (nl) {
      if (!fromStone && !S.clearedThisTurn) { S.clearedThisTurn = true; S.chain++; }
      var total = totalFor(res, fromStone ? Math.max(1, S.chain) : S.chain);
      g.addScore(total);
      S.lines += nl;
      if (nl > S.bestCombo) S.bestCombo = nl;
      res.matches.forEach(function (m, k) {
        S.patCount[m.pat] = (S.patCount[m.pat] || 0) + 1;
        if (!S.topPat || PAT[m.pat].rank > PAT[S.topPat].rank) S.topPat = m.pat;
        var L = LINES[m.li], mx = (cx(L[0]) + cx(L[3])) / 2, my = (cy(L[0]) + cy(L[3])) / 2;
        S.lineFx.push({ li: m.li, t: 0, col: PAT[m.pat].col });
        g.fx.text(C(mx, 100, W - 100), my - 6 - k * 30, PAT[m.pat].name + '  +' + m.pts, PAT[m.pat].col, 22);
      });
      var stoneHit = 0;
      res.clear.forEach(function (ci, k) {
        if (S.stone[ci]) stoneHit++;
        S.dying.push({ x: cx(ci), y: cy(ci), v: S.b[ci], stone: S.stone[ci], t: -k * 0.025 });
        var col = S.stone[ci] ? STONE_COL : DIE_COL[S.b[ci]];
        g.fx.burst(cx(ci), cy(ci), col, 10, 230, 3, 0.6);
        S.b[ci] = 0; S.stone[ci] = false;
      });
      var best = res.matches.reduce(function (a, m) { return PAT[m.pat].rank > PAT[a.pat].rank ? m : a; }, res.matches[0]);
      var bc = PAT[best.pat].col;
      g.fx.ring(cx(cell), cy(cell), bc, 120 + nl * 50, 0.45);
      g.fx.shake(4 + nl * 4 + PAT[best.pat].rank, 0.22 + nl * 0.08);
      g.fx.hitstop(0.04 + nl * 0.03);
      g.buzz(nl > 1 ? 40 : 18);
      /* a rising arpeggio, longer for better patterns and bigger combos */
      var steps = 2 + PAT[best.pat].rank + (nl - 1) * 2;
      for (var s = 0; s < Math.min(10, steps); s++) TA.tone({ f: TA.note(s, 392), d: 0.12, type: s % 2 ? 'triangle' : 'square', v: 0.11, at: s * 0.045 });
      if (nl > 1) {
        g.fx.flash(bc, 0.25);
        banner(nl === 2 ? 'DOUBLE!' : nl === 3 ? 'TRIPLE LINE!' : 'MEGA x' + nl, 'x' + nl + ' points, +1 reroll', bc);
        g.sfx('combo', nl * 3);
      } else if (best.pat === 'quad' || best.pat === 'stairs') {
        g.fx.flash(bc, 0.18);
        banner(PAT[best.pat].name + '!', '+1 reroll', bc);
      }
      if (stoneHit) { g.fx.text(cx(cell), cy(cell) + 34, 'STONE BREAK', STONE_COL, 16); TA.tone({ noise: true, f: 900, f2: 120, d: 0.25, v: 0.25 }); }
      if ((nl > 1 || best.pat === 'quad' || best.pat === 'stairs') && !fromStone) earnReroll(g);
      if (S.chain > 1 && !fromStone && S.chainFxTurn !== S.turn) { S.chainFx = 1; S.chainFxTurn = S.turn; g.sfx('coin', Math.min(8, S.chain)); }
      var lv = levelFor(S.lines);
      if (lv > S.level) {
        S.level = lv; g.stat('level', lv); S.levelFx = 1;
        var se = stoneEvery(lv);
        if (S.stoneIn <= 0 || S.stoneIn > se) S.stoneIn = se;
        setTimeout(function () { g.sfx('power'); }, 260);
        var sc = stoneCount(lv);
        setRules(lv);
        var sub = lv === 2 ? 'Stones start to land' : sc > stoneCount(lv - 1) ? sc + ' stones at a time' : se < stoneEvery(lv - 1) ? (se === 1 ? 'A stone every turn' : 'A stone every ' + se + ' turns') : 'Stones keep coming';
        if (lv === TUNE.fadeOdd) sub = 'ALL ODD and ALL EVEN no longer clear';
        if (lv === TUNE.fadePairs) sub = '2 PAIRS no longer clear';
        banner('LEVEL ' + lv, sub, VIO);
        if (lv === TUNE.fadeOdd || lv === TUNE.fadePairs) S.fadeFx = 2;
      }
      g.stat('lines', S.lines);
    }
    if (res.jams.length) {
      res.jams.forEach(function (li) { S.jamFx.push({ li: li, t: 0 }); });
      g.sfx('miss'); g.fx.shake(3, 0.12);
      var L0 = LINES[res.jams[0]];
      g.fx.text((cx(L0[0]) + cx(L0[3])) / 2, (cy(L0[0]) + cy(L0[3])) / 2, 'JAMMED', RED, 18);
    }
  }
  function earnReroll(g) {
    if (S.rerolls >= 3) { g.fx.text(RR_X, TRAY_Y - 56, 'MAX', '#cfd6ff', 14); return; }
    S.rerolls++; S.earnFx = 1;
    g.fx.text(RR_X, TRAY_Y - 56, '+1 REROLL', CY, 16);
    g.fx.ring(RR_X, TRAY_Y, CY, 60, 0.4);
  }
  function banner(t, sub, col) { S.banner = t; S.bannerSub = sub || ''; S.bannerT = 1.3; S.bannerCol = col || GOLD; }

  function place(g, di, cell) {
    if (S.phase !== 'place') return false;
    var d = S.dice[di];
    if (!d || d.used || cell < 0 || cell > 15 || S.b[cell]) { if (cell >= 0 && S.b[cell]) { g.sfx('miss'); S.hintMsg = 'That cell is taken'; S.hintT = 1.2; } return false; }
    S.tutorial = false;
    S.b[cell] = d.v; S.stone[cell] = false; S.born[cell] = S.at; d.used = true;
    g.sfx('land'); TA.tone({ f: 180 + d.v * 30, f2: 90, d: 0.08, type: 'triangle', v: 0.2 });
    g.fx.burst(cx(cell), cy(cell), DIE_COL[d.v], 6, 120, 2.2, 0.35);
    var res = resolve(S.b, cell);
    applyClear(g, res, cell, false);
    S.ver++; S.press = -1;
    var nx = nextUnused(di);
    if (nx < 0) { endTurn(g); return true; }
    S.sel = nx;
    if (!emptyCount()) jam(g);
    return true;
  }
  function endTurn(g) {
    if (!S.clearedThisTurn) { if (S.chain > 1) S.chainLost = 1.2; S.chain = 0; }
    S.turn++;
    var se = stoneEvery(S.level);
    if (se) {
      if (S.stoneIn <= 0) S.stoneIn = se;
      S.stoneIn--;
      if (S.stoneIn <= 0) {
        S.stoneIn = se;
        if (emptyCount() >= 4) { S.stonesLeft = stoneCount(S.level); S.phase = 'stone'; S.phaseT = 0; S.stoneCell = pickStoneCell(); return; }
        // board too full: the stone waits, so it can never end a run on its own
        S.stoneIn = 1;
      }
    }
    roll(g);
  }
  function pickStoneCell() {
    var e = []; for (var i = 0; i < 16; i++) if (!S.b[i]) e.push(i);
    return e[Math.floor(S.rStone() * e.length)];
  }
  function dropStone(g) {
    var cell = S.stoneCell, v = S.stoneNext;
    S.b[cell] = v; S.stone[cell] = true; S.born[cell] = S.at; S.stonesDropped++;
    S.stoneNext = S.rStone.int(1, 6);
    g.sfx('hit'); g.fx.shake(7, 0.2); g.buzz(25);
    g.fx.burst(cx(cell), cy(cell), STONE_COL, 16, 200, 3, 0.5);
    g.fx.ring(cx(cell), cy(cell), STONE_COL, 70, 0.3);
    applyClear(g, resolve(S.b, cell), cell, true);
    S.ver++;
    S.stonesLeft--;
    // more stones this turn? each one still needs four free cells, so three dice always fit
    if (S.stonesLeft > 0 && emptyCount() >= 4) { S.phaseT = 0.15; S.stoneCell = pickStoneCell(); return; }
    roll(g);
  }
  function reroll(g) {
    if (S.phase !== 'place') return false;
    if (S.rerolls <= 0) { g.sfx('miss'); S.shakeTray = 0.3; S.hintMsg = 'Clear 2 lines with one die to earn a reroll'; S.hintT = 2; return false; }
    if (S.rerollUsed) { g.sfx('miss'); S.shakeTray = 0.3; S.hintMsg = 'One reroll per turn'; S.hintT = 1.6; return false; }
    S.rerolls--; S.rerollUsed = true;
    for (var i = 0; i < 3; i++) {
      var d = S.dice[i];
      // always draw three values, so the k-th reroll is the same for everyone in Today's run
      var nv = S.rReroll.int(1, 6);
      if (!d.used) { d.v = nv; d.rollT = 0.32 + i * 0.06; }
    }
    S.ver++;
    g.sfx('dash'); g.fx.ring(RR_X, TRAY_Y, CY, 54, 0.35);
    for (i = 0; i < 3; i++) TA.tone({ noise: true, f: 2600, f2: 1000, d: 0.03, v: 0.1, at: i * 0.07 });
    S.phase = 'roll'; S.phaseT = 0.12;
    return true;
  }
  function jam(g) {
    if (S.phase === 'end') return;
    S.phase = 'end'; S.endT = 0;
    g.sfx('hurt'); g.fx.shake(10, 0.4); g.fx.flash(RED, 0.3); g.buzz([40, 40, 80]);
    banner('BOARD FULL', 'No cell left for the next die', RED);
  }

  /* ---------- previews for hints ---------- */
  function preview(cell, v) {
    var b = S.b.slice(); b[cell] = v;
    var res = resolve(b, cell);
    var chain = S.clearedThisTurn ? S.chain : S.chain + 1;
    var total = totalFor(res, chain);
    var lines = LINES_OF[cell].map(function (li) {
      var m = res.matches.filter(function (x) { return x.li === li; })[0];
      if (m) return { li: li, kind: 'clear', pat: m.pat, pts: m.pts };
      if (res.jams.indexOf(li) > -1) return { li: li, kind: 'jam' };
      if (lineFull(b, li)) return { li: li, kind: 'cut' }; // full, but a crossing line clears through it
      var filled = LINES[li].filter(function (ci) { return b[ci]; }).length;
      var out = { li: li, kind: 'open', filled: filled, can: filled >= 2 ? possible(b, li) : [] };
      if (filled === 3) { // which last die would finish it, and as what
        var hole = LINES[li].filter(function (ci) { return !b[ci]; })[0], by = {};
        for (var dv = 1; dv <= 6; dv++) {
          b[hole] = dv; var pp = patternOf(lineVals(b, li)); b[hole] = 0;
          if (pp) (by[pp] = by[pp] || []).push(dv);
        }
        out.needs = PAT_ORDER.filter(function (p2) { return by[p2]; }).map(function (p2) { return { pat: p2, vals: by[p2] }; });
      }
      return out;
    });
    return { res: res, total: total, lines: lines, mult: res.matches.length > 1 ? res.matches.length : 1, chain: chain };
  }
  function badges() {
    if (S.badgeVer === S.ver + ':' + S.sel) return S.badges;
    var d = S.dice[S.sel], out = [];
    for (var i = 0; i < 16; i++) {
      if (S.b[i] || !d || d.used) { out.push(null); continue; }
      var b = S.b.slice(); b[i] = d.v;
      var res = resolve(b, i);
      out.push(res.matches.length ? { pts: totalFor(res, S.clearedThisTurn ? S.chain : S.chain + 1), n: res.matches.length } : res.jams.length ? { jam: true } : null);
    }
    S.badgeVer = S.ver + ':' + S.sel; S.badges = out;
    return out;
  }
  function focusCell() {
    if (S.drag && S.drag.cell >= 0) return S.drag.cell;
    if (S.press >= 0) return S.press;
    if (S.hover >= 0) return S.hover;
    if (S.kbd) return S.cur;
    return -1;
  }

  /* ---------- update ---------- */
  function animate(g, dt) {
    S.at += dt;
    var i;
    for (i = S.dying.length - 1; i >= 0; i--) { S.dying[i].t += dt; if (S.dying[i].t > 0.4) S.dying.splice(i, 1); }
    for (i = S.lineFx.length - 1; i >= 0; i--) { S.lineFx[i].t += dt; if (S.lineFx[i].t > 0.55) S.lineFx.splice(i, 1); }
    for (i = S.jamFx.length - 1; i >= 0; i--) { S.jamFx[i].t += dt; if (S.jamFx[i].t > 0.6) S.jamFx.splice(i, 1); }
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.earnFx > 0) S.earnFx -= dt * 1.6;
    if (S.levelFx > 0) S.levelFx -= dt;
    if (S.fadeFx > 0) S.fadeFx -= dt;
    if (S.chainFx > 0) S.chainFx -= dt * 2;
    if (S.chainLost > 0) S.chainLost -= dt;
    if (S.shakeTray > 0) S.shakeTray -= dt;
    if (S.hintT > 0) S.hintT -= dt;
    for (i = 0; i < S.dice.length; i++) {
      var d = S.dice[i];
      if (d.rollT > 0) {
        d.rollT -= dt;
        d.flip = (d.flip || 0) - dt;
        if (d.flip <= 0) { d.flip = 0.06; d.face = 1 + Math.floor(Math.random() * 6); }
        if (d.rollT <= 0) { d.rollT = 0; g.sfx('click'); }
      }
    }
  }
  function update(g, dt) {
    animate(g, dt);
    S.phaseT += dt;
    if (S.phase === 'roll') {
      if (S.dice.every(function (d) { return d.rollT <= 0; })) {
        S.phase = 'place'; S.phaseT = 0; S.ver++;
        if (!emptyCount()) jam(g); // the last turn filled the board: nowhere for these dice
      }
    } else if (S.phase === 'stone') {
      if (S.phaseT > 0.55) dropStone(g);
    } else if (S.phase === 'end') {
      S.endT += dt;
      if (S.endT > 1.1) {
        var tp = S.topPat ? PAT[S.topPat].name : 'none';
        g.over({
          title: 'Board full',
          message: 'No cell left for a die on turn ' + S.turn + '.',
          stats: [['Turns', S.turn], ['Lines', S.lines], ['Level', S.level], ['Best combo', S.bestCombo ? 'x' + S.bestCombo : '-'], ['Top pattern', tp]],
          delay: 250
        });
      }
    }
  }

  /* ---------- drawing ---------- */
  function lineEnds(li, pad) {
    var L = LINES[li], x0 = cx(L[0]), y0 = cy(L[0]), x1 = cx(L[3]), y1 = cy(L[3]);
    var dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); dx /= l; dy /= l;
    return [x0 - dx * pad, y0 - dy * pad, x1 + dx * pad, y1 + dy * pad];
  }
  function strokeLine(ctx, li, col, wdt, a, pad) {
    var e = lineEnds(li, pad == null ? 30 : pad);
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.lineTo(e[2], e[3]); ctx.stroke(); ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    ctx.fillStyle = BG0; ctx.fillRect(-40, -40, W + 80, H + 80); // shake can move the picture: cover the edges too
    ctx.drawImage(background(ctx), 0, 0, W, H);
    var i, fc = focusCell(), live = S.phase === 'place' || S.phase === 'roll';
    var die = S.dice[S.sel], selV = die && !die.used ? die.v : 0;
    var pv = fc >= 0 && !S.b[fc] && selV && S.phase === 'place' ? preview(fc, selV) : null;

    drawTopStrip(g, ctx);

    /* board panel */
    TA.rrect(ctx, BX - 12, BY - 12, BOARD + 24, BOARD + 24, 22);
    ctx.lineWidth = 2; ctx.strokeStyle = S.phase === 'end' ? rgba(RED, 0.6) : rgba(VIO, 0.35 + (S.levelFx > 0 ? S.levelFx * 0.5 : 0)); ctx.stroke();

    /* lines through the focused cell */
    if (pv) {
      pv.lines.forEach(function (ln) {
        var col = ln.kind === 'clear' ? PAT[ln.pat].col : ln.kind === 'jam' ? RED : ln.kind === 'cut' ? '#8a93b8' : CY;
        strokeLine(ctx, ln.li, col, CELL * 0.86, ln.kind === 'open' ? 0.07 : 0.16, 0);
      });
    }
    /* cells */
    var bd = S.phase === 'place' ? badges() : null;
    for (i = 0; i < 16; i++) {
      var x = cx(i), y = cy(i);
      if (i === fc && live) {
        TA.rrect(ctx, x - CELL / 2, y - CELL / 2, CELL, CELL, 16);
        if (!S.b[i]) { ctx.fillStyle = 'rgba(53,217,242,0.10)'; ctx.fill(); }
        ctx.lineWidth = 2.5; ctx.strokeStyle = S.b[i] ? rgba(RED, 0.6) : rgba(CY, 0.85); ctx.stroke();
      }
      if (bd && bd[i] && !(pv && i === fc)) {
        if (bd[i].jam) {
          ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x + 22, y - 34); ctx.lineTo(x + 32, y - 24); ctx.moveTo(x + 32, y - 34); ctx.lineTo(x + 22, y - 24); ctx.stroke(); ctx.restore();
        } else {
          var bp = 0.75 + 0.25 * Math.sin(S.at * 5 + i);
          glow(ctx, x, y, CELL * 0.55, bd[i].n > 1 ? GOLD : GRN, 0.22 * bp);
          ctx.globalAlpha = 0.9;
          TA.text(ctx, '+' + bd[i].pts, x, y + 26, 15, bd[i].n > 1 ? GOLD : GRN, 'center', '800');
          if (bd[i].n > 1) TA.text(ctx, 'x' + bd[i].n, x, y - 26, 13, GOLD, 'center', '800');
          ctx.globalAlpha = 1;
        }
      }
    }
    /* jammed lines: a red strike through the dice */
    var jl = jammedLines(S.b);
    for (i = 0; i < jl.length; i++) {
      var pulse = 0.35 + 0.12 * Math.sin(S.at * 4 + i);
      strokeLine(ctx, jl[i], RED, 10, pulse * 0.45, 18);
    }
    /* dice on the board */
    for (i = 0; i < 16; i++) {
      if (!S.b[i]) continue;
      var age = S.at - S.born[i], sc = age < 0.18 ? 0.6 + 0.55 * TA.ease(age / 0.18) : age < 0.3 ? 1.15 - (age - 0.18) / 0.12 * 0.15 : 1;
      var drop = S.stone[i] && age < 0.2 ? -(1 - age / 0.2) * 40 : 0;
      drawDie(ctx, cx(i), cy(i) + drop, 66, S.b[i], { stone: S.stone[i], scale: sc, glow: S.phase === 'end' ? 0.25 : 0.5, alpha: S.phase === 'end' ? 0.75 : 1 });
    }
    for (i = 0; i < jl.length; i++) strokeLine(ctx, jl[i], RED, 3, 0.7, 18);
    /* stone falling */
    if (S.phase === 'stone') {
      var k = C(S.phaseT / 0.55, 0, 1), sx = cx(S.stoneCell), sy = cy(S.stoneCell);
      ctx.save(); ctx.globalAlpha = 0.4 + 0.4 * Math.sin(S.phaseT * 30);
      TA.rrect(ctx, sx - CELL / 2 + 3, sy - CELL / 2 + 3, CELL - 6, CELL - 6, 14); ctx.strokeStyle = STONE_COL; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.stroke(); ctx.restore();
      drawDie(ctx, sx, TA.lerp(-40, sy, k * k), 66, S.stoneNext, { stone: true, rot: (1 - k) * 2.2, alpha: 0.95 });
    }
    /* clearing dice */
    for (i = 0; i < S.dying.length; i++) {
      var dd = S.dying[i];
      if (dd.t < 0) { drawDie(ctx, dd.x, dd.y, 66, dd.v, { stone: dd.stone, scale: 1.08, glow: 0.9 }); continue; }
      var q = dd.t / 0.4;
      drawDie(ctx, dd.x, dd.y, 66, dd.v, { stone: dd.stone, scale: 1.08 + q * 0.5, alpha: (1 - q) * (1 - q), glow: 1.2 });
    }
    /* line sweep flashes */
    for (i = 0; i < S.lineFx.length; i++) {
      var lf = S.lineFx[i], lq = lf.t / 0.55;
      strokeLine(ctx, lf.li, lf.col, CELL * (0.9 + lq * 0.5), (1 - lq) * 0.35, 10);
      strokeLine(ctx, lf.li, '#ffffff', 6 * (1 - lq) + 1, (1 - lq) * 0.9, 34 * lq + 10);
    }
    for (i = 0; i < S.jamFx.length; i++) {
      var jf = S.jamFx[i], jq = jf.t / 0.6;
      strokeLine(ctx, jf.li, RED, 22 * (1 - jq) + 4, (1 - jq) * 0.7, 26);
    }
    /* ghost of the selected die on the focused cell */
    if (pv) {
      drawDie(ctx, cx(fc), cy(fc), 62, selV, { ghost: true, alpha: 0.55 + 0.15 * Math.sin(S.at * 8), glow: 0.3 });
    }

    drawHint(g, ctx, pv, fc);
    drawTray(g, ctx);
    drawLegend(ctx);
  }

  function drawTopStrip(g, ctx) {
    var y = 40;
    /* level + progress to the next level */
    TA.rrect(ctx, 18, y - 20, 128, 40, 14); ctx.fillStyle = 'rgba(20,24,48,0.9)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(VIO, 0.6 + (S.levelFx > 0 ? 0.4 : 0)); ctx.stroke();
    TA.text(ctx, 'LEVEL ' + S.level, 30, y - 5, 15, '#e8e4ff', 'left', '800');
    var prog = (S.lines % LINES_PER_LEVEL) / LINES_PER_LEVEL;
    TA.rrect(ctx, 30, y + 7, 104, 5, 3); ctx.fillStyle = 'rgba(139,92,246,0.25)'; ctx.fill();
    if (prog > 0) { TA.rrect(ctx, 30, y + 7, 104 * prog, 5, 3); ctx.fillStyle = VIO; ctx.fill(); }
    /* chain */
    var on = S.chain > 1, cf = S.chainFx > 0 ? S.chainFx : 0;
    if (on) glow(ctx, W / 2, y, 60 + cf * 30, GOLD, 0.25 + cf * 0.4);
    ctx.globalAlpha = on ? 1 : 0.5;
    if (S.chainLost > 0 && !on) TA.text(ctx, 'CHAIN LOST', W / 2, y - 7, 13, RED, 'center', '800');
    else TA.text(ctx, on ? 'CHAIN ' + S.chain : 'CHAIN', W / 2, y - 7, 13, on ? GOLD : '#9aa3bf', 'center', '800');
    ctx.save(); ctx.translate(W / 2, y + 11); ctx.scale(1 + cf * 0.5, 1 + cf * 0.5);
    TA.text(ctx, 'x' + multStr(S.chain), 0, 0, 18, on ? GOLD : '#9aa3bf', 'center', '800');
    ctx.restore();
    ctx.globalAlpha = 1;
    /* next stone */
    var se = stoneEvery(S.level), rx = W - 146;
    TA.rrect(ctx, rx, y - 20, 128, 40, 14); ctx.fillStyle = 'rgba(20,24,48,0.9)'; ctx.fill();
    var warn = se && S.stoneIn === 1 && S.phase !== 'end';
    ctx.lineWidth = 1.5; ctx.strokeStyle = warn ? rgba(STONE_COL, 0.6 + 0.4 * Math.sin(S.at * 8)) : 'rgba(154,163,191,0.35)'; ctx.stroke();
    if (!se) {
      TA.text(ctx, 'STONES', rx + 12, y - 6, 12, '#9aa3bf', 'left', '800');
      TA.text(ctx, 'from level 2', rx + 12, y + 9, 12, '#9aa3bf', 'left', '700');
    } else {
      var sn = stoneCount(S.level);
      TA.text(ctx, sn > 1 ? sn + ' STONES' : 'STONE', rx + 12, y - 6, 12, '#c9cede', 'left', '800');
      TA.text(ctx, S.phase === 'stone' ? 'landing!' : S.stoneIn === 1 ? 'next turn' : 'in ' + S.stoneIn + ' turns', rx + 12, y + 9, 12, warn ? '#ffffff' : '#c9cede', 'left', '700');
      drawDie(ctx, rx + 104, y, 28, S.stoneNext, { stone: true, flat: true });
    }
  }

  function drawHint(g, ctx, pv, fc) {
    var y0 = HINT_Y, x0 = 22, w = W - 44, h = HINT_H;
    TA.rrect(ctx, x0, y0, w, h, 16);
    ctx.lineWidth = 1.5; ctx.strokeStyle = pv && pv.total ? rgba(GOLD, 0.6) : 'rgba(77,141,255,0.25)'; ctx.stroke();
    if (S.phase === 'end') {
      TA.text(ctx, 'The board is full.', W / 2, y0 + h / 2, 18, RED, 'center', '800');
      return;
    }
    if (pv) {
      var rows = pv.lines, rh = 24, ry = y0 + 17;
      if (pv.total) {
        var subs = [];
        if (pv.mult > 1) subs.push('x' + pv.mult + ' lines');
        if (pv.chain > 1) subs.push('chain x' + multStr(pv.chain));
        TA.text(ctx, '+' + pv.total, W - x0 - 14, y0 + (subs.length ? 34 : h / 2), 24, GOLD, 'right', '900');
        if (subs.length) TA.text(ctx, subs.join('  '), W - x0 - 14, y0 + 58, 11, '#ffe6a8', 'right', '700');
      }
      for (var i = 0; i < rows.length; i++) {
        var ln = rows[i], yy = ry + i * rh;
        TA.text(ctx, LINE_NAME[ln.li], x0 + 14, yy, 13, '#8e98c4', 'left', '700');
        var tx = x0 + 104;
        if (ln.kind === 'clear') TA.text(ctx, PAT[ln.pat].name + '  +' + ln.pts, tx, yy, 14, PAT[ln.pat].col, 'left', '800');
        else if (ln.kind === 'jam') TA.text(ctx, pv.total ? 'no pattern: jams' : 'no pattern: it would jam', tx, yy, 14, RED, 'left', '800');
        else if (ln.kind === 'cut') TA.text(ctx, 'full, opened by the clear', tx, yy, 13, '#aab3d6', 'left', '700');
        else if (ln.filled <= 1) TA.text(ctx, ln.filled + '/4  open', tx, yy, 13, '#8e98c4', 'left', '700');
        else if (ln.needs) {
          var parts = ln.needs.slice(0, pv.total ? 1 : 2).map(function (n) { return n.vals.join('/') + ' \u2192 ' + PAT[n.pat].name; });
          TA.text(ctx, '3/4  ' + (parts.length ? parts.join('   ') : 'nothing finishes it'), tx, yy, 13, parts.length ? '#cfe9ff' : RED, 'left', '700');
        } else {
          var can = ln.can.slice(0, 3).map(function (p) { return p === 'odd' ? 'ODD/EVEN' : PAT[p].name; });
          TA.text(ctx, ln.filled + '/4  ' + (can.length ? 'can be ' + can.join(', ') : 'no pattern left'), tx, yy, 13, can.length ? '#cfe9ff' : RED, 'left', '700');
        }
      }
      return;
    }
    var msg, sub;
    if (S.hintT > 0 && S.hintMsg) { msg = S.hintMsg; sub = ''; }
    else if (S.phase === 'roll') { msg = 'Rolling...'; sub = ''; }
    else if (S.phase === 'stone') { msg = 'A stone is landing'; sub = 'Stones count like normal dice'; }
    else if (S.tutorial) { msg = 'Pick a die, then a cell.'; sub = 'Fill a row, column or diagonal with a pattern to clear it.'; }
    else if (g.ptr.type === 'mouse') { msg = 'Hover a cell to see what it scores'; sub = 'Green numbers: this die clears a line there'; }
    else { msg = 'Press a cell to see what it scores'; sub = 'Release to place. Green numbers mark a clear.'; }
    TA.text(ctx, msg, W / 2, y0 + (sub ? 31 : h / 2), 17, '#e8ecff', 'center', '800');
    if (sub) TA.text(ctx, sub, W / 2, y0 + 56, 13, '#9aa3c8', 'center', '700');
  }

  function drawTray(g, ctx) {
    var ty = TRAY_Y, shake = S.shakeTray > 0 ? Math.sin(S.shakeTray * 60) * 5 * (S.shakeTray / 0.3) : 0;
    for (var i = 0; i < 3; i++) {
      var d = S.dice[i], x = TRAY_X[i], y = ty;
      if (!d) continue;
      TA.rrect(ctx, x - 44, y - 44, 88, 88, 18);
      if (d.used) {
        ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(154,163,191,0.25)'; ctx.stroke(); ctx.setLineDash([]);
        continue;
      }
      var sel = i === S.sel && S.phase !== 'end';
      if (S.drag && S.drag.i === i && S.drag.moved) {
        ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.strokeStyle = rgba(CY, 0.5); ctx.stroke(); ctx.setLineDash([]);
        continue;
      }
      if (sel) {
        ctx.lineWidth = 3; ctx.strokeStyle = rgba(CY, 0.7 + 0.3 * Math.sin(S.at * 6)); ctx.stroke();
      }
      var rolling = d.rollT > 0;
      var lift = sel && !rolling ? -6 - 2 * Math.sin(S.at * 4) : 0;
      drawDie(ctx, x, y + lift, sel ? 70 : 62, rolling ? d.face : d.v, { rot: rolling ? d.rollT * 9 : 0, glow: sel ? 0.8 : 0.35, alpha: S.phase === 'end' ? 0.5 : 1 });
      TA.text(ctx, String(i + 1), x - 36, y + 37, 10, '#6f78a0', 'center', '800');
    }
    /* reroll button */
    var can = S.rerolls > 0 && !S.rerollUsed && S.phase === 'place';
    var rx = RR_X + shake, ry = ty;
    if (can) glow(ctx, rx, ry, RR_R * 1.8, CY, 0.35 + 0.15 * Math.sin(S.at * 4));
    if (S.earnFx > 0) glow(ctx, rx, ry, RR_R * 2.4, CY, S.earnFx);
    ctx.beginPath(); ctx.arc(rx, ry, RR_R, 0, 6.2832);
    ctx.fillStyle = can ? 'rgba(20,50,70,0.9)' : 'rgba(20,24,40,0.9)'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = can ? CY : 'rgba(154,163,191,0.35)'; ctx.stroke();
    /* circular arrow */
    ctx.save(); ctx.translate(rx, ry - 6); ctx.strokeStyle = can ? CY : '#6f78a0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 11, -2.6, 1.9); ctx.stroke();
    var ax = Math.cos(1.9) * 11, ay = Math.sin(1.9) * 11;
    ctx.beginPath(); ctx.moveTo(ax - 6, ay - 1); ctx.lineTo(ax, ay); ctx.lineTo(ax + 1, ay - 7); ctx.stroke();
    ctx.restore();
    /* reroll pips: up to 3 */
    for (i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(rx - 10 + i * 10, ry + 20, 3.5, 0, 6.2832);
      ctx.fillStyle = i < S.rerolls ? (can ? CY : '#aab3d6') : 'rgba(154,163,191,0.25)'; ctx.fill();
    }
    TA.text(ctx, 'REROLL', rx, ry + RR_R + 10, 10, can ? CY : '#6f78a0', 'center', '800');
  }

  var LEGEND = [['quad', 'QUAD'], ['stairs', 'STAIRS'], ['run', 'RUN'], ['triple', 'TRIPLE'], ['pairs', '2 PAIRS'], ['odd', 'ODD/EVEN']];
  function drawLegend(ctx) {
    var rowY = [H - 46, H - 19], cw = 138, gap = 8, x0 = (W - (cw * 3 + gap * 2)) / 2;
    var fade = S.fadeFx > 0 ? S.fadeFx : 0;
    for (var i = 0; i < LEGEND.length; i++) {
      var id = LEGEND[i][0], p = PAT[id], off = !!OFF[id];
      var x = x0 + (i % 3) * (cw + gap), y = rowY[(i / 3) | 0];
      ctx.globalAlpha = off ? 0.45 : 1;
      TA.rrect(ctx, x, y - 11, cw, 22, 11); ctx.fillStyle = rgba(off ? '#6f78a0' : p.col, 0.12); ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = rgba(off ? '#6f78a0' : p.col, off && fade ? 0.5 + 0.5 * Math.sin(S.at * 12) : 0.45); ctx.stroke();
      TA.text(ctx, LEGEND[i][1], x + 12, y + 0.5, 11, off ? '#8e98c4' : p.col, 'left', '800');
      TA.text(ctx, off ? 'no clear' : String(p.pts), x + cw - 12, y + 0.5, 11, off ? '#8e98c4' : p.col, 'right', '800');
      if (off) { ctx.strokeStyle = '#8e98c4'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 10, y + 1); ctx.lineTo(x + 12 + ctx.measureText(LEGEND[i][1]).width + 2, y + 1); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    /* the die being dragged */
    if (S.drag && S.drag.moved && S.dice[S.drag.i] && !S.dice[S.drag.i].used) {
      var off = S.drag.touch ? -58 : 0;
      drawDie(ctx, S.drag.x, S.drag.y + off, 66, S.dice[S.drag.i].v, { glow: 0.9, scale: 1.05 });
    }
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.35, 0, 1) * C((1.3 - S.bannerT) / 0.1, 0, 1), s = 1 + Math.max(0, S.bannerT - 1.15) * 2;
      var by = BY + BOARD / 2;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(6,8,18,0.62)'; ctx.fillRect(0, by - 46, W, 92);
      ctx.save(); ctx.translate(W / 2, by - 8); ctx.scale(s, s);
      ctx.font = '900 38px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.strokeText(S.banner, 0, 0);
      ctx.fillStyle = S.bannerCol; ctx.fillText(S.banner, 0, 0);
      ctx.restore();
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, by + 26, 15, '#e8ecff', 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- input ---------- */
  function trayAt(x, y) {
    if (Math.abs(y - TRAY_Y) > 48) return -1;
    for (var i = 0; i < 3; i++) if (Math.abs(x - TRAY_X[i]) < 48) return i;
    return -1;
  }
  function onReroll(x, y) { return TA.dist(x, y, RR_X, TRAY_Y) < RR_R + 10; }
  function select(g, i) {
    if (!S.dice[i] || S.dice[i].used || S.phase === 'end') return;
    if (S.sel !== i) { S.sel = i; g.sfx('blip'); }
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__diceRows = {
      S: function () { return S; },
      place: function (di, cell) { return place(TA.current, di, cell); },
      reroll: function () { return reroll(TA.current); },
      patternOf: patternOf, resolve: resolve, totalFor: totalFor, chainMult: chainMult, possible: possible,
      setRules: setRules, levelFor: levelFor, stoneEvery: stoneEvery, stoneCount: stoneCount, TUNE: TUNE, EVERY: EVERY, LINES: LINES, LINES_OF: LINES_OF, PAT: PAT, preview: function (c, v) { return preview(c, v); },
      geo: { cx: cx, cy: cy, TRAY_X: TRAY_X, TRAY_Y: TRAY_Y, RR_X: RR_X }
    };
  }

  TA.run({
    slug: 'dice-rows', width: W, height: H, maxScale: 1.25,
    coachAt: 0.15,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Score attack. Stones land faster as you level up.' },
      { id: 'daily', label: "Today's run", hint: 'Everyone gets the same dice, rerolls and stone numbers today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S) animate(g, dt); },
    down: function (g, p, e) {
      S.kbd = false;
      var touch = e && e.pointerType !== 'mouse';
      if (onReroll(p.x, p.y)) { reroll(g); return; }
      var ti = trayAt(p.x, p.y);
      if (ti > -1) {
        if (S.dice[ti] && !S.dice[ti].used) { select(g, ti); S.drag = { i: ti, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, cell: -1, touch: touch }; }
        return;
      }
      var c = cellAt(p.x, p.y);
      S.press = c;
      S.hover = touch ? -1 : c;
      if (c >= 0 && S.b[c] && S.phase === 'place') { S.hintMsg = 'That cell is taken'; S.hintT = 1; }
      else if (c >= 0) g.sfx('tick');
    },
    move: function (g, p) {
      if (S.drag) {
        S.drag.x = p.x; S.drag.y = p.y;
        if (TA.dist(p.x, p.y, S.drag.sx, S.drag.sy) > 10) S.drag.moved = true;
        var c = cellAt(p.x, p.y + (S.drag.touch ? -58 : 0));
        if (c !== S.drag.cell && c >= 0 && !S.b[c]) g.sfx('tick');
        S.drag.cell = S.drag.moved ? c : -1;
        return;
      }
      if (g.ptr.down) {
        var pc = cellAt(p.x, p.y);
        if (pc !== S.press && pc >= 0 && !S.b[pc]) g.sfx('tick');
        S.press = pc;
        if (g.ptr.type === 'mouse') S.hover = pc;
        return;
      }
      if (g.ptr.type === 'mouse') { var hc = cellAt(p.x, p.y); if (hc !== S.hover) S.kbd = false; S.hover = hc; }
    },
    up: function (g, p) {
      if (S.drag) {
        var d = S.drag; S.drag = null;
        if (d.moved && d.cell >= 0) place(g, d.i, d.cell);
        return;
      }
      var c = cellAt(p.x, p.y);
      if (S.press >= 0 && c === S.press) place(g, S.sel, c);
      S.press = -1;
      if (g.ptr.type !== 'mouse') S.hover = -1;
    },
    key: function (g, k) {
      var r = (S.cur / 4) | 0, c = S.cur % 4;
      if (k === 'ArrowLeft' || k === 'KeyA') { c = (c + 3) % 4; S.kbd = true; g.sfx('tick'); }
      else if (k === 'ArrowRight' || k === 'KeyD') { c = (c + 1) % 4; S.kbd = true; g.sfx('tick'); }
      else if (k === 'ArrowUp' || k === 'KeyW') { r = (r + 3) % 4; S.kbd = true; g.sfx('tick'); }
      else if (k === 'ArrowDown' || k === 'KeyS') { r = (r + 1) % 4; S.kbd = true; g.sfx('tick'); }
      else if (k === 'Digit1' || k === 'Numpad1') select(g, 0);
      else if (k === 'Digit2' || k === 'Numpad2') select(g, 1);
      else if (k === 'Digit3' || k === 'Numpad3') select(g, 2);
      else if (k === 'KeyQ' || k === 'KeyE') {
        var dir = k === 'KeyQ' ? 2 : 1;
        for (var n = 1; n <= 2; n++) { var j = (S.sel + dir * n) % 3; if (S.dice[j] && !S.dice[j].used) { select(g, j); break; } }
      }
      else if (k === 'KeyR') reroll(g);
      else if (k === 'Space' || k === 'Enter') { S.kbd = true; place(g, S.sel, S.cur); }
      S.cur = r * 4 + c;
      if (S.kbd) S.hover = -1;
    }
  });
})();
