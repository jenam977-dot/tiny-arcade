/* Tumbler Vault — a safecracking deduction game.
   Each lock hides a code of glowing symbols. Set a guess on the tumblers and
   press TRY: gold dots count symbols in the right spot, rings count the right
   symbol in the wrong spot. Crack the code before the tries run out.
   Eight stages grow the code (3 to 5 tumblers, 4 to 8 symbols, then repeats),
   ending at the Master Vault; Deep vaults go on after it, with a cash-out
   choice after each one.
   Risk and reward: fewer tries pay far more, a quick-crack bar pays a time
   bonus, hints cost points and break the streak.
   Fair: every stage's tries were checked against a solver that cracks every
   possible code of that stage within fewer tries than the limit (see the
   test folder for the proof run).
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 720;
  var SALT = 53;

  /* ---------- symbols: each has its own shape and colour ---------- */
  var SYM = [
    { name: 'Orb', col: '#35D9F2', shape: 'circle' },
    { name: 'Spike', col: '#F472B6', shape: 'tri' },
    { name: 'Block', col: '#A3E635', shape: 'square' },
    { name: 'Gem', col: '#FFD166', shape: 'diamond' },
    { name: 'Star', col: '#B48CFF', shape: 'star' },
    { name: 'Hex', col: '#5C9BFF', shape: 'hex' },
    { name: 'Heart', col: '#FF9F5A', shape: 'heart' },
    { name: 'Cross', col: '#E8F0FF', shape: 'plus' }
  ];

  /* ---------- stages ----------
     slots, symbols, repeats, tries, locks, value, quick seconds.
     Solver worst cases (tries needed for the hardest code): 4,4,5,5,5,6,7,7
     (proved over every possible code in the test folder); every limit up to the
     Master Vault leaves 2 or more tries spare. Deep vaults: 5/8 with repeats, 9 tries, then 8. */
  var STAGES = [null,
    { n: 3, k: 4, rep: false, L: 6, locks: 2, val: 100, T: 30 },
    { n: 3, k: 5, rep: false, L: 7, locks: 2, val: 150, T: 35 },
    { n: 4, k: 5, rep: false, L: 8, locks: 2, val: 220, T: 45 },
    { n: 4, k: 6, rep: false, L: 8, locks: 2, val: 300, T: 50 },
    { n: 4, k: 6, rep: true, L: 9, locks: 2, val: 400, T: 60 },
    { n: 5, k: 6, rep: true, L: 9, locks: 2, val: 520, T: 75 },
    { n: 5, k: 7, rep: true, L: 9, locks: 2, val: 650, T: 85 },
    { n: 5, k: 8, rep: true, L: 10, locks: 1, val: 1200, T: 110, master: true }
  ];
  var FINAL = 8;
  function stageCfg(s) {
    if (s <= FINAL) return STAGES[s];
    var d = s - FINAL; /* Deep vault d: 9 tries, 8 from Deep 4 (solver worst is 7), bigger pay, less quick-bonus time */
    return { n: 5, k: 8, rep: true, L: d >= 4 ? 8 : 9, locks: 2, val: 900 + 150 * d, T: Math.max(50, 95 - 5 * d), deep: d };
  }
  function stageName(s) { return s === FINAL ? 'MASTER VAULT' : s > FINAL ? 'DEEP VAULT ' + (s - FINAL) : 'STAGE ' + s; }

  var TIPS = {
    how: ['CRACK THE LOCK', 'Tap 3 symbols to set the tumblers, then press TRY. Each symbol is used once.'],
    pips: ['READ THE PIPS', 'Gold dot: right symbol in the right spot. Ring: right symbol, wrong spot.'],
    zero: ['NO PIPS? GOOD NEWS', 'None of those symbols are in the code, so they are crossed off below.'],
    quick: ['QUICK CRACK', 'The bar under the lock is a time bonus. It starts on your first tap.'],
    notes: ['NOTES', 'Hold a symbol button to cross it off yourself. Hold again to bring it back.'],
    hint: ['HINT FOR SALE', 'HINT opens one tumbler for points. It also breaks your streak.'],
    streak: ['STREAK', 'Crack locks back to back with no hint and no alarm: up to x2 points.'],
    sym: ['NEW SYMBOL', ''],
    slots: ['NEW TUMBLER', ''],
    rep: ['NEW: REPEATS', 'A symbol can now appear more than once in the code. Try it in your guesses too.'],
    master: ['THE MASTER VAULT', '5 tumblers, 8 symbols, repeats, 10 tries. One lock. Crack it.'],
    deep: ['DEEP VAULT', '']
  };

  var S = null;
  var PLAYS = 0;

  /* ---------- feedback rule (also used by the tests) ---------- */
  function feedback(guess, code) {
    var ex = 0, ca = [0, 0, 0, 0, 0, 0, 0, 0], cb = [0, 0, 0, 0, 0, 0, 0, 0], i, com = 0;
    for (i = 0; i < code.length; i++) { if (guess[i] === code[i]) ex++; ca[guess[i]]++; cb[code[i]]++; }
    for (i = 0; i < 8; i++) com += Math.min(ca[i], cb[i]);
    return { ex: ex, nr: com - ex };
  }

  /* ---------- glow sprites ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.45; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- glyphs ---------- */
  function poly(ctx, x, y, r, n, rot, inner) {
    ctx.beginPath();
    var m = inner ? n * 2 : n;
    for (var i = 0; i < m; i++) {
      var a = rot + i * Math.PI * 2 / m, rr = inner && i % 2 ? r * inner : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function glyphPath(ctx, shape, x, y, r) {
    switch (shape) {
      case 'circle': ctx.beginPath(); ctx.arc(x, y, r * 0.84, 0, 6.2832); break;
      case 'tri': poly(ctx, x, y + r * 0.12, r * 1.02, 3, -Math.PI / 2); break;
      case 'square': TA.rrect(ctx, x - r * 0.74, y - r * 0.74, r * 1.48, r * 1.48, r * 0.22); break;
      case 'diamond': ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.78, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.78, y); ctx.closePath(); break;
      case 'star': poly(ctx, x, y + r * 0.06, r * 1.02, 5, -Math.PI / 2, 0.46); break;
      case 'hex': poly(ctx, x, y, r * 0.9, 6, 0); break;
      case 'heart':
        ctx.beginPath();
        ctx.moveTo(x, y + r * 0.86);
        ctx.bezierCurveTo(x - r * 1.25, y - r * 0.05, x - r * 0.62, y - r * 1.05, x, y - r * 0.42);
        ctx.bezierCurveTo(x + r * 0.62, y - r * 1.05, x + r * 1.25, y - r * 0.05, x, y + r * 0.86);
        ctx.closePath(); break;
      case 'plus':
        var t = r * 0.32;
        ctx.beginPath();
        ctx.moveTo(x - t, y - r * 0.86); ctx.lineTo(x + t, y - r * 0.86); ctx.lineTo(x + t, y - t); ctx.lineTo(x + r * 0.86, y - t);
        ctx.lineTo(x + r * 0.86, y + t); ctx.lineTo(x + t, y + t); ctx.lineTo(x + t, y + r * 0.86); ctx.lineTo(x - t, y + r * 0.86);
        ctx.lineTo(x - t, y + t); ctx.lineTo(x - r * 0.86, y + t); ctx.lineTo(x - r * 0.86, y - t); ctx.lineTo(x - t, y - t);
        ctx.closePath(); break;
    }
  }
  function drawGlyph(ctx, s, x, y, r, a, noGlow) {
    if (s < 0) return;
    var d = SYM[s];
    a = a == null ? 1 : a;
    if (!noGlow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2.1, d.col, 0.55 * a); ctx.restore(); }
    ctx.save();
    ctx.globalAlpha = a;
    glyphPath(ctx, d.shape, x, y, r);
    var gr = ctx.createLinearGradient(x, y - r, x, y + r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.28, d.col); gr.addColorStop(1, d.col);
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.11); ctx.strokeStyle = 'rgba(8,10,18,0.55)'; ctx.stroke();
    ctx.restore();
  }

  /* ---------- background: steel vault room, slow dial, laser sweep, dust ---------- */
  var baseCache = {}, dust = null, bgT = 0;
  function base(gold) {
    var key = gold ? 'g' : 'n';
    if (baseCache[key]) return baseCache[key];
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, gold ? '#14100a' : '#0b0e1a'); gr.addColorStop(0.5, gold ? '#1a140c' : '#111522'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    /* wall plates with rivets */
    for (var py = 0; py < H; py += 90) for (var px = (py / 90) % 2 ? -50 : 0; px < W; px += 100) {
      x.strokeStyle = gold ? 'rgba(255,209,102,0.05)' : 'rgba(120,150,255,0.05)'; x.lineWidth = 1;
      x.strokeRect(px + 2, py + 2, 96, 86);
      x.fillStyle = gold ? 'rgba(255,209,102,0.07)' : 'rgba(150,170,255,0.08)';
      [[8, 8], [92, 8], [8, 82], [92, 82]].forEach(function (q) { x.beginPath(); x.arc(px + q[0], py + q[1], 1.6, 0, 6.283); x.fill(); });
    }
    var blob = function (cx, cy, r, col) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, r); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(W * 0.5, 300, 330, gold ? 'rgba(255,190,80,0.16)' : 'rgba(139,92,246,0.16)');
    blob(W * 0.1, 640, 260, gold ? 'rgba(255,120,60,0.08)' : 'rgba(53,217,242,0.07)');
    blob(W * 0.95, 120, 220, 'rgba(244,114,182,0.07)');
    var v = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
    x.fillStyle = v; x.fillRect(0, 0, W, H);
    baseCache[key] = c; return c;
  }
  function drawBg(ctx) {
    var gold = S && (S.cfg.master || S.cfg.deep);
    ctx.drawImage(base(gold), 0, 0);
    /* the giant dial behind the board */
    ctx.save();
    ctx.translate(W / 2, 300);
    ctx.rotate(bgT * 0.05 + (S ? S.dialSpin * 0.25 : 0));
    ctx.strokeStyle = gold ? 'rgba(255,209,102,0.07)' : 'rgba(140,160,255,0.07)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 210, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 170, 0, 6.283); ctx.stroke();
    for (var i = 0; i < 60; i++) {
      var a = i * Math.PI / 30, l = i % 5 ? 8 : 18;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 210, Math.sin(a) * 210); ctx.lineTo(Math.cos(a) * (210 - l), Math.sin(a) * (210 - l)); ctx.stroke();
    }
    for (i = 0; i < 8; i++) { var b = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(b) * 40, Math.sin(b) * 40); ctx.lineTo(Math.cos(b) * 165, Math.sin(b) * 165); ctx.stroke(); }
    ctx.restore();
    /* laser sweep */
    var ly = 150 + ((bgT * 40) % 520);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var lg = ctx.createLinearGradient(0, ly - 10, 0, ly + 10);
    lg.addColorStop(0, 'rgba(244,114,182,0)'); lg.addColorStop(0.5, S && S.danger ? 'rgba(255,80,110,0.16)' : 'rgba(244,114,182,0.07)'); lg.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, ly - 10, W, 20);
    /* dust */
    if (!dust) { var r = TA.rng(9); dust = []; for (var d = 0; d < 34; d++) dust.push({ x: r() * W, y: r() * H, s: 0.5 + r() * 1.4, v: 4 + r() * 10, p: r() * 6 }); }
    for (d = 0; d < dust.length; d++) {
      var q = dust[d], yy = (q.y - bgT * q.v) % H; if (yy < 0) yy += H;
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(bgT + q.p);
      ctx.fillStyle = gold ? '#ffe2a0' : '#bcd0ff';
      ctx.beginPath(); ctx.arc(q.x + Math.sin(bgT * 0.3 + q.p) * 6, yy, q.s, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- layout ---------- */
  var BOARD_T = 158, BOARD_B = 438, GUESS_Y = 446, GUESS_S = 54;
  function layout() {
    var c = S.cfg, n = c.n, b = [];
    /* tumbler windows in the vault panel */
    var ww = 36, wg = 6, tw = n * ww + (n - 1) * wg;
    S.winX = 200 - tw / 2 + 4; S.winW = ww; S.winG = wg;
    /* board rows */
    S.rowH = Math.min(40, (BOARD_B - BOARD_T) / c.L);
    S.rowR = Math.min(12, S.rowH * 0.34);
    S.rowGX = Math.max(30, S.rowR * 2.9);
    var contentW = n * S.rowGX + 20 + (n - 1) * 14, x0 = Math.max(56, 214 - contentW / 2);
    S.rowX0 = x0 + S.rowGX / 2;
    S.pipX0 = x0 + n * S.rowGX + 20;
    /* guess slots */
    var gg = 10, gw = n * GUESS_S + (n - 1) * gg, gx = 200 - gw / 2;
    for (var i = 0; i < n; i++) b.push({ id: 'slot', v: i, x: gx + i * (GUESS_S + gg), y: GUESS_Y, w: GUESS_S, h: GUESS_S });
    /* symbol buttons */
    var k = c.k, rows = k <= 4 ? 1 : 2, per = Math.ceil(k / rows);
    var bh = rows === 1 ? 78 : 64, top = rows === 1 ? 516 : 510;
    for (i = 0; i < k; i++) {
      var r = Math.floor(i / per), col = i % per, inRow = r === rows - 1 ? k - per * (rows - 1) : per;
      var bw = (376 - (per - 1) * 8) / per, rowW2 = inRow * bw + (inRow - 1) * 8, x0 = 200 - rowW2 / 2;
      b.push({ id: 'sym', v: i, x: x0 + col * (bw + 8), y: top + r * (bh + 6), w: bw, h: bh });
    }
    b.push({ id: 'undo', x: 12, y: 652, w: 104, h: 58 });
    b.push({ id: 'hint', x: 124, y: 652, w: 118, h: 58 });
    b.push({ id: 'try', x: 250, y: 652, w: 138, h: 58 });
    S.btns = b;
  }
  function hitBtn(x, y, list) {
    list = list || S.btns;
    for (var i = 0; i < list.length; i++) { var q = list[i]; if (x >= q.x - 3 && x <= q.x + q.w + 3 && y >= q.y - 3 && y <= q.y + q.h + 3) return q; }
    return null;
  }
  function endBtns() {
    return [{ id: 'deep', x: 60, y: 452, w: 280, h: 62 }, { id: 'cash', x: 60, y: 528, w: 280, h: 56 }];
  }

  /* ---------- run / stage / lock ---------- */
  function newRun(g) {
    PLAYS = TA.store.get('tinyarcade_plays_code-crack', 0) || 0;
    S = {
      seed: Math.floor(g.rng() * 4294967296) >>> 0, serial: 0,
      stage: 1, cfg: STAGES[1], lockNo: 0, alarms: 3, failsStage: 0, streak: 0, cracked: 0, fewest: 0, hintsUsed: 0,
      code: [], rows: [], cur: [], hinted: [], order: [], cursor: 0, notes: [], hints: 0,
      phase: 'input', phaseT: 0, clock: 0, clockOn: false, lastTick: 99,
      tips: [], tip: null, seen: {}, press: null, dialSpin: 0, dialV: 0, enterT: 0, openT: 0,
      eye: 'calm', eyeT: 0, nudge: 0, nudgeTry: 0, danger: false, reveal: null, banner: null, payout: null, cash: 0, deepDone: 0, lastPay: 0
    };
    startStage(g, 1);
    if (S.tips.length) S.tip = S.tips.shift();
  }
  function startStage(g, s) {
    var prev = S.cfg, c = stageCfg(s);
    S.stage = s; S.cfg = c; S.lockNo = 0; S.failsStage = 0;
    g.stat('level', s > FINAL ? 'D' + (s - FINAL) : s === FINAL ? 'M' : s);
    if (s === 1) { if (PLAYS <= 4) queueTip('how'); }
    else if (c.master) queueTip('master');
    else if (c.deep) queueTip('deep', 'DEEP VAULT ' + c.deep, c.L + ' tries per lock, ' + c.val + ' points a lock, less time for the quick bonus. Cash out after each one, or go deeper.');
    else {
      if (c.n > prev.n) queueTip('slots', 'NEW: ' + c.n + ' TUMBLERS', 'Codes are ' + c.n + ' symbols long now. You get ' + c.L + ' tries.');
      if (c.k > prev.k) queueTip('sym', 'NEW SYMBOL: ' + SYM[c.k - 1].name.toUpperCase(), 'One more symbol the code can use: the ' + SYM[c.k - 1].name + '.', c.k - 1);
      if (c.rep && !prev.rep) queueTip('rep');
      if (s === 2 && !S.seen.notes) queueTip('notes');
    }
    S.banner = { t: stageName(s), s: goalText(), life: 2.2 };
    newLock(g);
  }
  function goalText() { var c = S.cfg; return c.master ? 'Crack the vault' : 'Crack ' + c.locks + ' locks'; }
  function newLock(g) {
    var c = S.cfg;
    S.serial++;
    var r = TA.rng((S.seed + S.serial * 7919) >>> 0), code = [], i;
    if (c.rep) for (i = 0; i < c.n; i++) code.push(r.int(0, c.k - 1));
    else { var pool = []; for (i = 0; i < c.k; i++) pool.push(i); for (i = pool.length - 1; i > 0; i--) { var j = r.int(0, i), t = pool[i]; pool[i] = pool[j]; pool[j] = t; } code = pool.slice(0, c.n); }
    S.code = code; S.rows = []; S.cur = []; S.hinted = []; S.order = []; S.notes = []; S.hints = 0;
    for (i = 0; i < c.n; i++) { S.cur.push(-1); S.hinted.push(false); }
    for (i = 0; i < 8; i++) S.notes.push(false);
    S.cursor = 0; S.clock = c.T; S.clockOn = false; S.lastTick = 99;
    S.phase = 'input'; S.phaseT = 0; S.enterT = S.serial === 1 ? 1 : 0; S.openT = 0; S.reveal = null; S.danger = false; S.eye = 'calm';
    if (S.stage === 1 && S.lockNo === 1) queueTip('quick');
    layout();
  }
  function queueTip(type, t, s, sym) {
    if (S.seen[type] && type !== 'sym' && type !== 'slots' && type !== 'deep') return;
    S.seen[type] = 1;
    var d = TIPS[type];
    S.tips.push({ type: type, t: t || d[0], s: s || d[1], sym: sym == null ? -1 : sym, age: 0, out: 0 });
  }
  function tipDone() { if (S.tip && S.tip.age > 1.2) S.tip.out = Math.max(S.tip.out, 0.001); }

  /* ---------- actions ---------- */
  function startClock() { if (!S.clockOn) S.clockOn = true; }
  function nextEmpty(from) {
    var n = S.cfg.n;
    for (var d = 0; d < n; d++) { var i = (from + d) % n; if (S.cur[i] < 0 && !S.hinted[i]) return i; }
    return -1;
  }
  function hintCost() { return Math.round(S.cfg.val * 2 * (1 + S.hints * 0.5)); }
  function canHint(g) { return S.phase === 'input' && S.hints < S.cfg.n - 1 && g.score >= hintCost(); }
  function mult() { return Math.max(1, S.cfg.L - S.rows.length); }
  /* the streak pays from the 2nd lock in a row: x1.25, x1.5 ... up to x2 */
  function streakMul(n) { return 1 + 0.25 * Math.min(4, Math.max(0, (n == null ? S.streak : n) - 1)); }

  function addSym(g, s) {
    if (S.phase !== 'input') return;
    startClock(); tipDone();
    var c = S.cfg;
    if (S.cursor < 0 || S.cur[S.cursor] >= 0 || S.hinted[S.cursor]) S.cursor = nextEmpty(0);
    if (S.cursor < 0) { S.nudgeTry = 0.6; g.sfx('miss'); textAt(g, 319, 640, 'Press TRY', '#FFD166'); return; }
    if (!c.rep && S.cur.indexOf(s) > -1) {
      g.sfx('miss'); S.nudge = 0.4; textAt(g, 200, GUESS_Y - 8, 'Each symbol once here', '#F472B6'); return;
    }
    var i = S.cursor;
    S.cur[i] = s; S.order.push(i);
    S.cursor = nextEmpty(i + 1);
    S.dialV += 6 + s;
    TA.tone({ f: TA.note(s + 2, 330), d: 0.09, type: 'triangle', v: 0.17 });
    TA.tone({ noise: true, f: 4200, f2: 1500, d: 0.03, v: 0.08, hp: true });
    var q = S.btns[i];
    g.fx.burst(q.x + q.w / 2, q.y + q.h / 2, SYM[s].col, 8, 120, 2.4, 0.35);
    g.fx.ring(q.x + q.w / 2, q.y + q.h / 2, SYM[s].col, 34, 0.25);
    if (S.cursor < 0) S.nudgeTry = 0.8;
  }
  function clearSlot(g, i) {
    if (S.phase !== 'input' || S.hinted[i]) return;
    startClock();
    if (S.cur[i] >= 0) {
      S.cur[i] = -1; var o = S.order.indexOf(i); if (o > -1) S.order.splice(o, 1);
      g.sfx('click'); S.dialV -= 4;
    } else g.sfx('tick');
    S.cursor = i;
  }
  function undo(g) {
    if (S.phase !== 'input') return;
    if (!S.order.length) { g.sfx('miss'); return; }
    var i = S.order.pop();
    S.cur[i] = -1; S.cursor = i;
    g.sfx('click'); S.dialV -= 5;
  }
  function moveCursor(g, d) {
    var n = S.cfg.n, i = S.cursor < 0 ? (d > 0 ? -1 : 0) : S.cursor;
    for (var t = 0; t < n; t++) { i = (i + d + n) % n; if (!S.hinted[i]) { S.cursor = i; g.sfx('tick'); return; } }
  }
  function toggleNote(g, s) {
    S.notes[s] = !S.notes[s];
    S.seen.notes = 1;
    TA.tone({ f: S.notes[s] ? 300 : 520, f2: S.notes[s] ? 180 : 760, d: 0.08, type: 'square', v: 0.09 });
    g.buzz(12);
    var q = btnOf('sym', s); if (q) g.fx.burst(q.x + q.w / 2, q.y + q.h / 2, '#9aa6c8', 6, 90, 2, 0.3);
  }
  function btnOf(id, v) { for (var i = 0; i < S.btns.length; i++) if (S.btns[i].id === id && (v == null || S.btns[i].v === v)) return S.btns[i]; return null; }
  function fmt(x) { return String(Math.round(x * 100) / 100); }
  function textAt(g, x, y, s, col, size) { g.fx.text(x, y, s, col || '#fff', size || 16); }

  function hint(g) {
    if (S.phase !== 'input') return;
    if (!canHint(g)) {
      g.sfx('miss');
      var q = btnOf('hint');
      textAt(g, q.x + q.w / 2, q.y - 10, S.hints >= S.cfg.n - 1 ? 'No more hints here' : 'Need ' + hintCost() + ' points', '#9aa6c8', 13);
      return;
    }
    startClock(); tipDone();
    var open = [];
    for (var i = 0; i < S.cfg.n; i++) if (!S.hinted[i]) open.push(i);
    var at = open[Math.floor(Math.random() * open.length)];
    var cost = hintCost();
    g.addScore(-cost);
    S.hints++; S.hintsUsed++;
    S.streak = 0;
    /* a unique code can't hold the hinted symbol anywhere else */
    if (!S.cfg.rep) for (i = 0; i < S.cfg.n; i++) if (i !== at && S.cur[i] === S.code[at]) { S.cur[i] = -1; var o = S.order.indexOf(i); if (o > -1) S.order.splice(o, 1); }
    var o2 = S.order.indexOf(at); if (o2 > -1) S.order.splice(o2, 1);
    S.hinted[at] = true; S.cur[at] = S.code[at];
    if (S.cursor === at || S.cursor < 0) S.cursor = nextEmpty(0);
    g.sfx('power');
    var wx = S.winX + at * (S.winW + S.winG) + S.winW / 2;
    g.fx.burst(wx, 103, '#FFD166', 18, 180, 3, 0.5);
    g.fx.ring(wx, 103, '#FFD166', 40, 0.4);
    textAt(g, 200, 640, '-' + cost, '#F472B6', 18);
    g.fx.flash('#FFD166', 0.12);
  }

  function submit(g) {
    if (S.phase !== 'input') return;
    if (S.cur.indexOf(-1) > -1) {
      S.nudge = 0.45; g.sfx('miss');
      textAt(g, 200, GUESS_Y - 8, 'Fill every tumbler first', '#9aa6c8', 14);
      return;
    }
    startClock();
    if (S.tip && S.tip.age > 0.3) S.tip.out = Math.max(S.tip.out, 0.001);
    var f = feedback(S.cur, S.code);
    S.rows.push({ g: S.cur.slice(), ex: f.ex, nr: f.nr, age: 0 });
    S.phase = 'reveal'; S.phaseT = 0;
    S.reveal = { f: f, shown: 0 };
    S.dialV += 14;
    TA.sfx('whoosh');
    TA.tone({ noise: true, f: 900, f2: 200, d: 0.12, v: 0.14 });
  }
  function revealStep(g) {
    var R = S.reveal, row = S.rows[S.rows.length - 1], tot = R.f.ex + R.f.nr;
    var y = rowY(S.rows.length - 1) + S.rowH / 2;
    if (R.shown < tot) {
      var px = S.pipX0 + R.shown * 14;
      if (R.shown < R.f.ex) { TA.tone({ f: TA.note(5 + R.shown, 523), d: 0.14, type: 'square', v: 0.13 }); g.fx.burst(px, y, '#FFD166', 7, 90, 2, 0.35); }
      else { TA.tone({ f: TA.note(2 + R.shown, 392), d: 0.1, type: 'triangle', v: 0.14 }); g.fx.ring(px, y, '#35D9F2', 12, 0.3); }
      R.shown++;
      return false;
    }
    return true;
  }
  function afterReveal(g) {
    var R = S.reveal, c = S.cfg, f = R.f;
    if (f.ex === c.n) { crack(g); return; }
    if (S.rows.length === 1) queueTip('pips');
    if (f.ex + f.nr === 0) {
      var row = S.rows[S.rows.length - 1].g, any = false;
      for (var i = 0; i < row.length; i++) if (!S.notes[row[i]]) { S.notes[row[i]] = true; any = true; }
      if (any) { queueTip('zero'); TA.tone({ f: 300, f2: 180, d: 0.12, type: 'square', v: 0.1 }); textAt(g, 200, 500, 'Crossed off!', '#9aa6c8', 15); }
      S.eye = 'calm';
    } else if (f.ex > 0) { S.eye = 'happy'; S.eyeT = 1.2; textAt(g, S.pipX0 + 30, rowY(S.rows.length - 1) + 4, f.ex === c.n - 1 ? 'So close!' : 'Click!', '#FFD166', 14); }
    if (S.rows.length >= c.L) { alarm(g); return; }
    S.danger = c.L - S.rows.length <= 2;
    if (S.danger) { S.eye = 'worried'; TA.tone({ f: 880, d: 0.06, type: 'square', v: 0.08 }); TA.tone({ f: 660, d: 0.08, type: 'square', v: 0.08, at: 0.08 }); }
    /* fresh tumblers: hinted ones stay */
    S.order = [];
    for (i = 0; i < c.n; i++) if (!S.hinted[i]) S.cur[i] = -1;
    S.cursor = nextEmpty(0);
    S.phase = 'input'; S.phaseT = 0;
    if (!S.seen.hint && canHint(g) && S.rows.length >= 2) queueTip('hint');
  }
  function crack(g) {
    var c = S.cfg, used = S.rows.length, m = Math.max(1, c.L - used + 1); /* same x shown before this try */
    var basePts = c.val * m, quick = S.clockOn ? Math.round(C(S.clock / c.T, 0, 1) * c.val * 2) : c.val * 2;
    S.streak++;
    var sm = streakMul(), total = Math.round((basePts + quick) * sm);
    g.addScore(total);
    S.cracked++; S.lockNo++;
    if (!S.fewest || used < S.fewest) S.fewest = used;
    S.payout = { used: used, m: m, base: basePts, quick: quick, sm: sm, total: total };
    S.phase = 'open'; S.phaseT = 0; S.openT = 0; S.eye = 'happy'; S.eyeT = 3; S.danger = false;
    g.sfx('win');
    [0, 0.12, 0.24].forEach(function (at, i) { TA.tone({ noise: true, f: 700 - i * 150, f2: 120, d: 0.09, v: 0.2, at: 0.25 + at }); TA.tone({ f: 120 - i * 15, f2: 60, d: 0.1, type: 'sine', v: 0.3, at: 0.25 + at }); });
    g.fx.shake(c.master ? 10 : 5, 0.3);
    g.fx.flash(c.master ? '#FFD166' : '#A3E635', c.master ? 0.45 : 0.18);
    for (var i = 0; i < c.n; i++) {
      var wx = S.winX + i * (S.winW + S.winG) + S.winW / 2;
      g.fx.burst(wx, 103, SYM[S.code[i]].col, 14, 220, 3, 0.6);
    }
    g.fx.spray(200, 110, '#FFD166', c.master ? 60 : 26, -Math.PI / 2, 2.4, 320, 500);
    textAt(g, 200, 196, '+' + total, '#FFD166', c.master ? 34 : 28);
    if (S.streak === 2) queueTip('streak');
    g.buzz(30);
  }
  function alarm(g) {
    S.alarms--; S.failsStage++; S.streak = 0;
    g.stat('alarms', S.alarms);
    S.phase = 'alarm'; S.phaseT = 0; S.eye = 'shock'; S.eyeT = 3; S.danger = false;
    g.sfx('hurt');
    for (var i = 0; i < 6; i++) TA.tone({ f: i % 2 ? 620 : 880, d: 0.16, type: 'square', v: 0.1, at: i * 0.18 });
    g.fx.shake(9, 0.45); g.fx.flash('#ff3355', 0.35);
    g.buzz(120);
  }
  function afterOpen(g) {
    var c = S.cfg;
    if (S.lockNo >= c.locks) {
      if (S.failsStage === 0 && S.alarms < 3) { S.alarms++; g.stat('alarms', S.alarms); S.alarmBack = 1.6; TA.sfx('power'); }
      if (c.master || c.deep) {
        if (c.deep) S.deepDone = c.deep;
        S.phase = 'ending'; S.phaseT = 0;
        TA.sfx('power');
        return;
      }
      startStage(g, S.stage + 1);
      TA.sfx('select');
    } else newLock(g);
  }
  function cashValue() { return S.alarms * (800 + 400 * S.deepDone); }
  function cashOut(g) {
    var v = cashValue();
    g.addScore(v);
    S.cash = v;
    g.sfx('coin', 6);
    finish(g, true);
  }
  function finish(g, won) {
    S.phase = 'done'; S.phaseT = 0;
    var where = stageName(S.stage).toLowerCase().replace(/^./, function (m) { return m.toUpperCase(); });
    var msg;
    if (won) msg = 'You walked out of the vault with ' + S.alarms + ' alarm' + (S.alarms === 1 ? '' : 's') + ' to spare' + (S.cash ? ' (+' + S.cash + ' cash-out).' : '.');
    else msg = 'The alarms caught you at ' + where + '. ' + S.cracked + ' lock' + (S.cracked === 1 ? '' : 's') + ' cracked.';
    var best = g.best;
    g.over({
      title: won ? 'Master thief!' : 'Alarm!',
      message: g.score > best && best > 0 ? '' : msg,
      stats: [['Reached', S.stage > FINAL ? 'Deep ' + (S.stage - FINAL) : S.stage === FINAL ? 'Master' : 'Stage ' + S.stage], ['Locks', S.cracked], ['Fewest tries', S.fewest || '-']],
      delay: 900
    });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    bgT += dt;
    S.phaseT += dt;
    S.enterT = Math.min(1, S.enterT + dt * 3);
    S.dialSpin += S.dialV * dt * 0.08; S.dialV *= Math.exp(-3 * dt);
    if (S.nudge > 0) S.nudge -= dt;
    if (S.nudgeTry > 0) S.nudgeTry -= dt * 0.5;
    if (S.eyeT > 0) { S.eyeT -= dt; if (S.eyeT <= 0) S.eye = S.danger ? 'worried' : 'calm'; }
    if (S.alarmBack > 0) S.alarmBack -= dt;
    if (S.banner) { S.banner.life -= dt; if (S.banner.life <= 0) S.banner = null; }
    for (var i = 0; i < S.rows.length; i++) S.rows[i].age += dt;
    /* tips */
    if (!S.tip && S.tips.length) S.tip = S.tips.shift();
    if (S.tip) {
      S.tip.age += dt;
      if (S.tip.age > 7) S.tip.out = Math.max(S.tip.out, 0.001);
      if (S.tip.out > 0) { S.tip.out += dt * 3; if (S.tip.out >= 1) S.tip = null; }
    }
    /* long press on a symbol = note */
    if (S.press && !S.press.fired) {
      S.press.t += dt;
      if (S.press.b.id === 'sym' && S.press.t >= 0.42 && S.phase === 'input') { S.press.fired = true; toggleNote(g, S.press.b.v); }
    }
    /* quick-crack clock */
    if (S.clockOn && (S.phase === 'input' || S.phase === 'reveal') && S.clock > 0) {
      S.clock = Math.max(0, S.clock - dt);
      var sec = Math.ceil(S.clock);
      if (sec <= 5 && sec < S.lastTick && S.clock > 0) { S.lastTick = sec; g.sfx('tick'); }
      if (S.clock === 0) { TA.tone({ f: 330, f2: 200, d: 0.2, type: 'triangle', v: 0.12 }); textAt(g, 200, 152, 'Quick bonus gone', '#9aa6c8', 13); }
    }
    if (S.phase === 'reveal') {
      if (S.phaseT > 0.16 + S.reveal.shown * 0.13) {
        if (revealStep(g) && S.phaseT > 0.3 + (S.reveal.f.ex + S.reveal.f.nr) * 0.13) afterReveal(g);
      }
    } else if (S.phase === 'open') {
      S.openT = Math.min(1, S.openT + dt * 1.6);
      if (S.phaseT > (S.cfg.master ? 2.6 : 1.9)) afterOpen(g);
    } else if (S.phase === 'alarm') {
      if (S.phaseT > 2.3) {
        if (S.alarms <= 0) finish(g, false);
        else newLock(g);
      }
    }
  }
  function idle(g, dt) { bgT += dt; if (S) { S.dialSpin += dt * 0.2; } }

  /* ---------- drawing ---------- */
  function rowY(i) { return BOARD_T + i * S.rowH; }
  function draw(g, ctx) {
    drawBg(ctx);
    drawHeader(g, ctx);
    drawVault(g, ctx);
    drawBoard(g, ctx);
    drawGuess(g, ctx);
    drawButtons(g, ctx);
  }
  function drawHeader(g, ctx) {
    var c = S.cfg, gold = c.master || c.deep;
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fillRect(0, 0, W, 52);
    ctx.fillStyle = gold ? 'rgba(255,209,102,0.35)' : 'rgba(139,92,246,0.35)'; ctx.fillRect(0, 51, W, 1);
    TA.text(ctx, stageName(S.stage), 14, 16, 13, gold ? '#FFD166' : '#35D9F2', 'left', '900');
    TA.text(ctx, goalText(), 14, 35, 13, '#c9d3f2', 'left', '700');
    /* lock progress icons */
    ctx.font = '700 13px system-ui, sans-serif';
    var gx = 14 + ctx.measureText(goalText()).width + 10;
    for (var i = 0; i < c.locks; i++) {
      var done = i < S.lockNo;
      padlock(ctx, gx + i * 18, 35, 6, done ? '#A3E635' : 'rgba(200,210,240,0.35)', done);
    }
    /* score */
    TA.text(ctx, String(g.score), 214, 22, 22, '#ffffff', 'center', '900');
    if (S.streak > 0) TA.text(ctx, 'STREAK ' + S.streak + '  next x' + fmt(streakMul(S.streak + 1)), 214, 42, 11, '#F472B6', 'center', '800');
    /* alarms */
    TA.text(ctx, 'ALARMS', 386, 14, 10, '#9aa6c8', 'right', '800');
    for (i = 0; i < 3; i++) {
      var on = i < S.alarms, x = 386 - 9 - (2 - i) * 22, y = 33;
      var flick = S.phase === 'alarm' && i === S.alarms ? (Math.sin(S.phaseT * 30) > 0 ? 1 : 0.2) : 1;
      if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 16, '#35D9F2', 0.5); ctx.restore(); }
      ctx.globalAlpha = flick;
      ctx.fillStyle = on ? '#35D9F2' : (S.phase === 'alarm' && i === S.alarms ? '#ff3355' : 'rgba(120,130,160,0.35)');
      ctx.beginPath(); ctx.arc(x, y + 2, 7, Math.PI, 0); ctx.lineTo(x + 7, y + 6); ctx.lineTo(x - 7, y + 6); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - 9, y + 6, 18, 3);
      ctx.globalAlpha = 1;
    }
    if (S.alarmBack > 0) TA.text(ctx, '+1 alarm back', 330, 58 + (1.6 - S.alarmBack) * -6, 11, '#35D9F2', 'center', '800');
    ctx.restore();
  }
  function padlock(ctx, x, y, r, col, closedGlow) {
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 0.6, Math.PI, 0); ctx.stroke();
    TA.rrect(ctx, x - r, y - r * 0.3, r * 2, r * 1.5, 2); ctx.fill();
    ctx.restore();
  }
  function drawVault(g, ctx) {
    var c = S.cfg, gold = c.master || c.deep, slide = (1 - TA.ease(S.enterT)) * 420;
    var open = S.phase === 'open' ? TA.ease(S.openT) : 0, al = S.phase === 'alarm' || (S.phase === 'done' && S.alarms <= 0);
    ctx.save();
    ctx.translate(slide, 0);
    /* panel */
    var px = 10, py = 58, pw = 380, ph = 92;
    var pg = ctx.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, gold ? '#3a2c14' : '#262c44'); pg.addColorStop(0.5, gold ? '#24190a' : '#171b2c'); pg.addColorStop(1, gold ? '#1a1208' : '#0f1220');
    TA.rrect(ctx, px, py, pw, ph, 16); ctx.fillStyle = pg; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = al ? (Math.sin(S.phaseT * 24) > 0 ? '#ff3355' : '#661828') : open ? '#A3E635' : gold ? 'rgba(255,209,102,0.7)' : 'rgba(139,92,246,0.6)'; ctx.stroke();
    /* rivets */
    ctx.fillStyle = gold ? 'rgba(255,220,150,0.35)' : 'rgba(180,190,230,0.3)';
    [[22, 70], [378, 70], [22, 138], [378, 138]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 2.2, 0, 6.283); ctx.fill(); });
    /* bolts that slide out when it opens */
    for (var b = 0; b < 3; b++) {
      var by = 74 + b * 26, bx = 12 - open * 14;
      ctx.fillStyle = gold ? '#c9a048' : '#8892b8';
      TA.rrect(ctx, bx - 8, by, 14, 10, 3); ctx.fill();
      TA.rrect(ctx, W - 14 + open * 14 - 6, by, 14, 10, 3); ctx.fill();
    }
    /* dial with an eye in the middle (the vault watches you) */
    var dx = 56, dy = 104, dr = 34;
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(S.dialSpin + open * 6);
    var dg = ctx.createRadialGradient(-8, -10, 4, 0, 0, dr);
    dg.addColorStop(0, gold ? '#f6d48a' : '#a9b4e0'); dg.addColorStop(1, gold ? '#6b4a12' : '#3a4266');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 0, dr, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,0.6)'; ctx.lineWidth = 1.5;
    for (var t = 0; t < 24; t++) { var a = t * Math.PI / 12, l = t % 6 ? 4 : 8; ctx.beginPath(); ctx.moveTo(Math.cos(a) * dr, Math.sin(a) * dr); ctx.lineTo(Math.cos(a) * (dr - l), Math.sin(a) * (dr - l)); ctx.stroke(); }
    ctx.restore();
    drawEye(ctx, dx, dy, 18, g);
    /* tumbler windows */
    for (var i = 0; i < c.n; i++) {
      var wx = S.winX + i * (S.winW + S.winG), wy = 74, ww = S.winW, wh = 48;
      TA.rrect(ctx, wx, wy, ww, wh, 8);
      ctx.fillStyle = '#05060c'; ctx.fill();
      var show = S.phase === 'open' || al ? S.code[i] : S.hinted[i] ? S.code[i] : -1;
      ctx.lineWidth = 2;
      ctx.strokeStyle = S.hinted[i] ? '#FFD166' : open ? '#A3E635' : al ? '#ff3355' : 'rgba(150,165,220,0.45)';
      ctx.stroke();
      if (show >= 0) {
        var pop = S.phase === 'done' ? 1 : S.phase === 'open' || al ? TA.ease(C(S.phaseT * 3 - i * 0.25, 0, 1)) : 1;
        if (pop > 0) drawGlyph(ctx, show, wx + ww / 2, wy + wh / 2, 12 * pop);
      } else {
        /* spinning tumbler drum */
        ctx.save();
        TA.rrect(ctx, wx + 2, wy + 2, ww - 4, wh - 4, 6); ctx.clip();
        var off = ((S.dialSpin * 30 + i * 13) % 16 + 16) % 16;
        ctx.strokeStyle = 'rgba(140,160,255,0.12)'; ctx.lineWidth = 1;
        for (var ly = wy - 16 + off; ly < wy + wh; ly += 16) { ctx.beginPath(); ctx.moveTo(wx, ly); ctx.lineTo(wx + ww, ly); ctx.stroke(); }
        TA.text(ctx, '?', wx + ww / 2, wy + wh / 2 + 1, 20, 'rgba(190,205,255,0.55)', 'center', '900');
        ctx.restore();
      }
    }
    /* multiplier for a crack on this try */
    var mx = 347;
    var m = S.phase === 'open' && S.payout ? S.payout.m : mult();
    TA.text(ctx, 'CRACK NOW', mx, 78, 10, '#9aa6c8', 'center', '800');
    var mcol = m >= 4 ? '#FFD166' : m >= 2 ? '#35D9F2' : '#F472B6';
    TA.text(ctx, 'x' + m, mx, 101, 26, mcol, 'center', '900');
    var left = c.L - S.rows.length;
    TA.text(ctx, left + (left === 1 ? ' try left' : ' tries left'), mx, 124, 11, S.danger ? '#ff6b86' : '#c9d3f2', 'center', '800');
    /* quick-crack bar */
    var bx0 = 96, bw = 214, byy = 132, f = C(S.clock / c.T, 0, 1);
    TA.rrect(ctx, bx0, byy, bw, 8, 4); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    if (f > 0) {
      TA.rrect(ctx, bx0, byy, Math.max(8, bw * f), 8, 4);
      ctx.fillStyle = f > 0.35 ? '#A3E635' : (Math.sin(bgT * 14) > 0 ? '#FFD166' : '#F472B6'); ctx.fill();
    }
    var qv = S.clockOn ? Math.round(f * c.val * 2) : c.val * 2;
    TA.text(ctx, S.clockOn ? 'QUICK BONUS +' + qv : 'QUICK BONUS +' + qv + ' (starts on first tap)', bx0 + bw / 2, byy + 16, 10, '#c9d3f2', 'center', '800');
    /* light spill when open */
    if (open > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 200, 100, 160 * open, gold ? '#FFD166' : '#A3E635', 0.5 * open);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawEye(ctx, x, y, r, g) {
    ctx.save();
    ctx.fillStyle = '#0a0c16'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    var col = S.eye === 'happy' ? '#A3E635' : S.eye === 'shock' ? '#ff3355' : S.eye === 'worried' ? '#FFD166' : '#35D9F2';
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 1.8, col, 0.45); ctx.restore();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
    var blink = (bgT % 4.2) < 0.12;
    var lx = C((g.ptr.x - x) / 200, -1, 1) * 4, lyy = C((g.ptr.y - y) / 400, -1, 1) * 3;
    if (S.eye === 'happy') { ctx.beginPath(); ctx.arc(x, y + 3, 8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else if (S.eye === 'shock') { ctx.beginPath(); ctx.arc(x, y, 8 + Math.sin(bgT * 30) * 1.5, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 6.283); ctx.fill(); }
    else if (blink) { ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.stroke(); }
    else {
      ctx.beginPath(); ctx.arc(x + lx, y + lyy, S.eye === 'worried' ? 4 : 5.5, 0, 6.283); ctx.fill();
      if (S.eye === 'worried') { ctx.beginPath(); ctx.moveTo(x - 9, y - 9); ctx.lineTo(x + 2, y - 12); ctx.stroke(); }
    }
    ctx.restore();
  }
  function drawBoard(g, ctx) {
    var c = S.cfg, n = c.n;
    ctx.save();
    TA.rrect(ctx, 10, BOARD_T - 4, 380, BOARD_B - BOARD_T + 6, 12);
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.18)'; ctx.lineWidth = 1; ctx.stroke();
    for (var i = 0; i < c.L; i++) {
      var y = rowY(i), cy = y + S.rowH / 2, row = S.rows[i];
      var isNext = i === S.rows.length && (S.phase === 'input');
      var last = i >= c.L - 2;
      if (isNext) {
        TA.rrect(ctx, 14, y + 1, 372, S.rowH - 2, 8);
        ctx.fillStyle = 'rgba(53,217,242,0.07)'; ctx.fill();
        ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.stroke();
      }
      TA.text(ctx, String(i + 1), 34, cy, Math.min(13, S.rowH * 0.42), row ? '#c9d3f2' : last ? 'rgba(255,107,134,0.6)' : 'rgba(150,160,200,0.4)', 'center', '800');
      for (var j = 0; j < n; j++) {
        var x = S.rowX0 + j * S.rowGX;
        if (row) {
          var pop = TA.ease(C(row.age * 6 - j * 0.3, 0, 1));
          drawGlyph(ctx, row.g[j], x, cy, S.rowR * (0.6 + 0.4 * pop), 1, S.rows.length - i > 3);
        } else {
          ctx.fillStyle = last ? 'rgba(255,107,134,0.12)' : 'rgba(150,165,220,0.1)';
          ctx.beginPath(); ctx.arc(x, cy, S.rowR * 0.45, 0, 6.283); ctx.fill();
        }
      }
      /* pips */
      if (row) {
        var shown = i === S.rows.length - 1 && S.phase === 'reveal' ? S.reveal.shown : n;
        for (j = 0; j < n; j++) {
          var px = S.pipX0 + j * 14;
          if (j < Math.min(shown, row.ex)) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, cy, 12, '#FFD166', 0.6); ctx.restore();
            ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(px, cy, 5, 0, 6.283); ctx.fill();
          } else if (j < Math.min(shown, row.ex + row.nr)) {
            ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(px, cy, 4.4, 0, 6.283); ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(150,165,220,0.22)'; ctx.beginPath(); ctx.arc(px, cy, 2, 0, 6.283); ctx.fill();
          }
        }
      }
    }
    ctx.restore();
    drawTip(g, ctx);
  }
  function wrap(ctx, s, maxW, size, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = s.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function drawTip(g, ctx) {
    var T = S.tip;
    if (!T || S.phase === 'ending') return;
    var fin = g.begun === false ? 1 : C(T.age * 4, 0, 1);
    var a = fin * (1 - C(T.out, 0, 1));
    if (a <= 0) return;
    var lines = wrap(ctx, T.s, 300, 13, '700'), h = 36 + lines.length * 17;
    var y = BOARD_T + Math.max(1, S.rows.length + 0.4) * S.rowH + 4;
    if (y + h > BOARD_B - 4) y = BOARD_T + 6;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - fin) * 10);
    TA.rrect(ctx, 22, y, 356, h, 12);
    ctx.fillStyle = 'rgba(12,14,28,0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    var tx = 40;
    if (T.type === 'pips') {
      ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(46, y + 19, 6, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(64, y + 19, 5, 0, 6.283); ctx.stroke();
      tx = 80;
    } else if (T.sym >= 0) { drawGlyph(ctx, T.sym, 50, y + 19, 10); tx = 68; }
    TA.text(ctx, T.t, tx, y + 19, 13, '#FFD166', 'left', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], 38, y + 40 + i * 17, 13, '#e6ecff', 'left', '700');
    ctx.restore();
  }
  function drawGuess(g, ctx) {
    var c = S.cfg, sh = S.nudge > 0 ? Math.sin(S.nudge * 60) * 4 * (S.nudge / 0.45) : 0;
    ctx.save(); ctx.translate(sh, 0);
    for (var i = 0; i < c.n; i++) {
      var q = S.btns[i], cx = q.x + q.w / 2, cy = q.y + q.h / 2;
      var on = S.cursor === i && S.phase === 'input';
      var pressed = S.press && S.press.b === q;
      ctx.save();
      if (pressed) { ctx.translate(cx, cy); ctx.scale(0.94, 0.94); ctx.translate(-cx, -cy); }
      TA.rrect(ctx, q.x, q.y, q.w, q.h, 12);
      var sg = ctx.createLinearGradient(0, q.y, 0, q.y + q.h);
      sg.addColorStop(0, '#1b2036'); sg.addColorStop(1, '#0d1020');
      ctx.fillStyle = sg; ctx.fill();
      ctx.lineWidth = on ? 3 : 2;
      ctx.strokeStyle = S.hinted[i] ? '#FFD166' : on ? 'rgba(53,217,242,' + (0.6 + 0.4 * Math.sin(bgT * 6)) + ')' : 'rgba(150,165,220,0.35)';
      ctx.stroke();
      if (S.cur[i] >= 0) drawGlyph(ctx, S.cur[i], cx, cy, 16);
      else if (on) { ctx.fillStyle = 'rgba(53,217,242,0.5)'; ctx.fillRect(cx - 10, cy + 12, 20, 3); }
      if (S.hinted[i]) TA.text(ctx, 'HINT', cx, q.y + q.h - 7, 8, '#FFD166', 'center', '900');
      ctx.restore();
    }
    ctx.restore();
  }
  function drawButtons(g, ctx) {
    var c = S.cfg, inp = S.phase === 'input';
    for (var i = 0; i < S.btns.length; i++) {
      var q = S.btns[i];
      if (q.id === 'slot') continue;
      var pressed = S.press && S.press.b === q, cx = q.x + q.w / 2, cy = q.y + q.h / 2;
      ctx.save();
      if (pressed) { ctx.translate(cx, cy); ctx.scale(0.94, 0.94); ctx.translate(-cx, -cy); }
      if (q.id === 'sym') {
        var used = !c.rep && S.cur.indexOf(q.v) > -1, crossed = S.notes[q.v];
        TA.rrect(ctx, q.x, q.y, q.w, q.h, 14);
        var bg = ctx.createLinearGradient(0, q.y, 0, q.y + q.h);
        bg.addColorStop(0, '#20263f'); bg.addColorStop(1, '#10131f');
        ctx.fillStyle = bg; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = crossed ? 'rgba(120,130,160,0.3)' : SYM[q.v].col; ctx.globalAlpha = crossed ? 1 : 0.55; ctx.stroke(); ctx.globalAlpha = 1;
        drawGlyph(ctx, q.v, cx, cy - 3, Math.min(20, q.h * 0.3), crossed ? 0.28 : used ? 0.45 : 1, crossed);
        TA.text(ctx, String(q.v + 1), q.x + 11, q.y + 12, 10, 'rgba(200,210,240,0.45)', 'center', '800');
        if (crossed) {
          ctx.strokeStyle = 'rgba(255,107,134,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cx - 16, cy - 16); ctx.lineTo(cx + 16, cy + 10); ctx.stroke();
        }
        if (pressed && !S.press.fired && S.press.t > 0.12) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy - 3, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * C((S.press.t - 0.12) / 0.3, 0, 1)); ctx.stroke();
        }
      } else {
        var label, sub = '', col, fill, en = inp;
        if (q.id === 'undo') { label = 'UNDO'; col = '#c9d3f2'; fill = '#1a1f33'; en = inp && S.order.length > 0; }
        else if (q.id === 'hint') { label = 'HINT'; sub = '-' + hintCost(); col = '#FFD166'; fill = '#2a2210'; en = canHint(g); }
        else { label = 'TRY'; col = '#0b0e1a'; fill = '#A3E635'; en = inp && S.cur.indexOf(-1) < 0; }
        TA.rrect(ctx, q.x, q.y, q.w, q.h, 14);
        ctx.globalAlpha = en ? 1 : 0.4;
        if (q.id === 'try' && en) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, 90, '#A3E635', 0.35 + 0.2 * Math.sin(bgT * 5) + S.nudgeTry * 0.3); ctx.restore(); TA.rrect(ctx, q.x, q.y, q.w, q.h, 14); }
        ctx.fillStyle = q.id === 'try' && !en ? '#263018' : fill; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = q.id === 'try' ? '#d6ff8a' : col; ctx.stroke();
        TA.text(ctx, label, cx, sub ? cy - 7 : cy, q.id === 'try' ? 22 : 15, q.id === 'try' && !en ? '#7d8f5a' : col, 'center', '900');
        if (sub) TA.text(ctx, sub + ' pts', cx, cy + 12, 10, col, 'center', '800');
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }
  function drawTop(g, ctx) {
    /* stage banner */
    if (S.banner && S.phase !== 'ending') {
      var b = S.banner, a = C(b.life / 0.4, 0, 1) * C((2.2 - b.life) * 4, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.82)'; ctx.fillRect(0, 300, W, 110);
      var gold = S.cfg.master || S.cfg.deep;
      ctx.fillStyle = gold ? '#FFD166' : '#8B5CF6'; ctx.fillRect(0, 300, W, 2); ctx.fillRect(0, 408, W, 2);
      TA.text(ctx, b.t, 200, 342, 32, gold ? '#FFD166' : '#ffffff', 'center', '900');
      TA.text(ctx, b.s, 200, 378, 16, gold ? '#ffe7a8' : '#35D9F2', 'center', '800');
      ctx.restore();
    }
    /* payout after a crack */
    if (S.phase === 'open' && S.payout) {
      var p = S.payout, k = TA.ease(C(S.phaseT * 3, 0, 1));
      ctx.save(); ctx.globalAlpha = k;
      var y = 236;
      TA.rrect(ctx, 50, y, 300, 128, 16); ctx.fillStyle = 'rgba(10,12,24,0.94)'; ctx.fill();
      ctx.strokeStyle = S.cfg.master ? '#FFD166' : '#A3E635'; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.cfg.master ? 'MASTER VAULT OPEN!' : 'CRACKED IN ' + p.used + '!', 200, y + 26, S.cfg.master ? 22 : 24, S.cfg.master ? '#FFD166' : '#A3E635', 'center', '900');
      TA.text(ctx, 'Lock ' + S.cfg.val + ' x' + p.m + ' = ' + p.base, 200, y + 56, 14, '#e6ecff', 'center', '700');
      TA.text(ctx, 'Quick bonus +' + p.quick + (p.sm > 1 ? '   Streak x' + fmt(p.sm) : ''), 200, y + 78, 13, '#c9d3f2', 'center', '700');
      TA.text(ctx, '+' + p.total, 200, y + 106, 22, '#FFD166', 'center', '900');
      ctx.restore();
    }
    if (S.phase === 'alarm') {
      var a2 = TA.ease(C(S.phaseT * 3, 0, 1));
      ctx.save(); ctx.globalAlpha = a2;
      TA.rrect(ctx, 50, 246, 300, 104, 16); ctx.fillStyle = 'rgba(30,6,12,0.94)'; ctx.fill();
      ctx.strokeStyle = '#ff3355'; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'ALARM!', 200, 274, 28, '#ff6b86', 'center', '900');
      TA.text(ctx, 'Out of tries. The code was:', 200, 300, 13, '#ffd0d8', 'center', '700');
      var n = S.cfg.n;
      for (var i = 0; i < n; i++) drawGlyph(ctx, S.code[i], 200 - (n - 1) * 15 + i * 30, 326, 10);
      ctx.restore();
    }
    if (S.phase === 'ending') drawEnding(g, ctx);
  }
  function drawEnding(g, ctx) {
    var a = TA.ease(C(S.phaseT * 2.5, 0, 1));
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(6,7,14,0.93)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 200, 236, 240, '#FFD166', 0.35 + 0.08 * Math.sin(bgT * 2));
    ctx.globalCompositeOperation = 'source-over';
    /* open vault door */
    ctx.save(); ctx.translate(200, 236);
    ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 78, 0, 6.283); ctx.stroke();
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    for (var i = 0; i < 12; i++) { var bo = i * Math.PI / 6; ctx.beginPath(); ctx.arc(Math.cos(bo) * 90, Math.sin(bo) * 90, 4, 0, 6.283); ctx.fill(); }
    ctx.rotate(bgT * 0.6);
    for (i = 0; i < 6; i++) { var an = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(Math.cos(an) * 20, Math.sin(an) * 20); ctx.lineTo(Math.cos(an) * 64, Math.sin(an) * 64); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 6.283); ctx.fill();
    ctx.restore();
    for (i = 0; i < 5; i++) drawGlyph(ctx, (i * 3 + Math.floor(bgT)) % 8, 200 + Math.cos(bgT + i * 1.256) * 110, 236 + Math.sin(bgT + i * 1.256) * 40, 9);
    var first = S.deepDone === 0;
    TA.text(ctx, first ? 'YOU CRACKED THE' : 'DEEP VAULT ' + S.deepDone + ' CLEARED', 200, first ? 84 : 110, first ? 18 : 24, '#ffe7a8', 'center', '900');
    if (first) TA.text(ctx, 'MASTER VAULT', 200, 118, 38, '#FFD166', 'center', '900');
    TA.text(ctx, 'Score ' + g.score, 200, 336, 20, '#ffffff', 'center', '900');
    TA.text(ctx, 'Go deeper for bigger locks with fewer tries,', 200, 372, 13, '#c9d3f2', 'center', '700');
    TA.text(ctx, 'or cash out now: +' + cashValue() + ' for ' + S.alarms + ' alarm' + (S.alarms === 1 ? '' : 's') + ' left.', 200, 392, 13, '#c9d3f2', 'center', '700');
    TA.text(ctx, 'An alarm-out later loses the cash-out.', 200, 412, 12, '#F472B6', 'center', '700');
    var bs = endBtns();
    for (i = 0; i < bs.length; i++) {
      var q = bs[i], deep = q.id === 'deep';
      TA.rrect(ctx, q.x, q.y, q.w, q.h, 16);
      ctx.fillStyle = deep ? '#8B5CF6' : '#2a2210'; ctx.fill();
      ctx.strokeStyle = deep ? '#d9c8ff' : '#FFD166'; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, deep ? 'GO DEEPER  >' : 'CASH OUT +' + cashValue(), 200, q.y + q.h / 2, deep ? 20 : 17, deep ? '#ffffff' : '#FFD166', 'center', '900');
    }
    TA.text(ctx, 'Keys: Enter goes deeper, C cashes out', 200, 610, 11, '#7f8bb0', 'center', '700');
    ctx.restore();
  }

  /* ---------- input ---------- */
  function act(g, b) {
    if (b.id === 'sym') addSym(g, b.v);
    else if (b.id === 'slot') clearSlot(g, b.v);
    else if (b.id === 'undo') undo(g);
    else if (b.id === 'hint') hint(g);
    else if (b.id === 'try') submit(g);
  }
  function skip() {
    if (S.phase === 'open' && S.phaseT > 0.7) S.phaseT = 99;
    if (S.phase === 'alarm' && S.phaseT > 1.2 && S.alarms > 0) S.phaseT = 99;
  }
  function endChoice(g, id) {
    if (S.phase !== 'ending' || S.phaseT < 0.6) return;
    if (id === 'deep') { TA.sfx('select'); startStage(g, S.stage + 1); }
    else if (id === 'cash') cashOut(g);
  }

  if (/[?&]debug\b/.test(location.search)) window.__codeCrack = function () { return { S: S, feedback: feedback, STAGES: STAGES, stageCfg: stageCfg, endBtns: endBtns, hintCost: hintCost, jump: function (s) { S.tips = []; S.tip = null; startStage(TA.current, s); } }; };

  TA.run({
    slug: 'code-crack', width: W, height: H, maxScale: 1.25, waitForInput: true,
    waitAt: 0.47,
    coachAt: 0.575,
    waitText: 'Tap a symbol to begin',
    coach: 'Phone: tap symbols, then TRY. Gold dot = right spot, ring = wrong spot. Keys: 1-8 pick symbols, Enter tries, Backspace undoes.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Eight stages up to the Master Vault, then Deep vaults. Three alarms.' },
      { id: 'daily', label: "Today's run", hint: 'Same codes for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); g.stat('alarms', 3); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onPause: function () { S.press = null; },
    down: function (g, p) {
      if (S.phase === 'ending') { var e = hitBtn(p.x, p.y, endBtns()); if (e) endChoice(g, e.id); return; }
      if (S.phase === 'open' || S.phase === 'alarm') { skip(); return; }
      var b = hitBtn(p.x, p.y);
      S.press = b ? { b: b, t: 0, fired: false } : null;
      if (b && b.id === 'sym') TA.tone({ f: 1400, d: 0.015, type: 'square', v: 0.04 });
    },
    up: function (g, p) {
      var pr = S.press; S.press = null;
      if (!pr || pr.fired) return;
      var b = hitBtn(p.x, p.y);
      if (b === pr.b || (pr.b && TA.dist(p.x, p.y, pr.b.x + pr.b.w / 2, pr.b.y + pr.b.h / 2) < Math.max(pr.b.w, pr.b.h))) act(g, pr.b);
    },
    key: function (g, k, e) {
      if (S.phase === 'ending') { if (k === 'Enter' || k === 'Space') endChoice(g, 'deep'); else if (k === 'KeyC') endChoice(g, 'cash'); return; }
      if (S.phase === 'open' || S.phase === 'alarm') { if (k === 'Enter' || k === 'Space') skip(); return; }
      var m = /^(?:Digit|Numpad)([1-8])$/.exec(k);
      if (m) {
        var s = +m[1] - 1;
        if (s < S.cfg.k) { if (e && e.shiftKey) toggleNote(g, s); else addSym(g, s); }
        return;
      }
      if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') submit(g);
      else if (k === 'Backspace' || k === 'Delete' || k === 'KeyZ') undo(g);
      else if (k === 'KeyH') hint(g);
      else if (k === 'ArrowLeft') moveCursor(g, -1);
      else if (k === 'ArrowRight') moveCursor(g, 1);
    }
  });
})();
