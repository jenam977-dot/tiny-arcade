/* Snake — Tiny Arcade's own take on the classic.
   Eight hand-made stages: eat the stage's berries, then slide into the gate.
   New things arrive one at a time (stones, gold stars, portals, sparks, blue
   berries) and the eighth stage, The Core, is the ending. Overtime follows.
   Own loop (requestAnimationFrame), no kit runner; js/kit.js is used for sound
   when it is there, and the game still plays without it. */
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var stageEl = document.getElementById('stage');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var overlay = document.getElementById('overlay');
  var gameoverEl = document.getElementById('gameover');
  var finalScore = document.getElementById('finalScore');
  var finalBest = document.getElementById('finalBest');
  var finalGlobalBest = document.getElementById('finalGlobalBest');
  var startBtn = document.getElementById('startBtn');
  var restartBtn = document.getElementById('restartBtn');
  var pauseOverlay = document.getElementById('pauseOverlay');
  var pauseBtn = document.getElementById('pauseBtn');
  var resumeBtn = document.getElementById('resumeBtn');
  var pauseRestartBtn = document.getElementById('pauseRestartBtn');
  var overTitle = gameoverEl ? gameoverEl.querySelector('h2') : null;
  var overMsg = null;
  if (overTitle) {
    overMsg = document.createElement('p');
    overMsg.className = 'gp-over-msg';
    overTitle.parentNode.insertBefore(overMsg, overTitle.nextSibling);
  }

  /* ---------- world ---------- */
  var COLS = 17, ROWS = 21, CELL = 22, TOP = 48;
  var W = COLS * CELL, H = TOP + ROWS * CELL;      /* 374 x 510 */
  var FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  var BEST_KEY = 'tinyarcade_snake_best';
  var best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}
  var globalBest = null;

  var TA = window.TA;
  function sfx(name, p) { if (TA) TA.sfx(name, p); }
  function tone(o) { if (TA && TA.tone) try { TA.tone(o); } catch (e) {} }
  function note(s, b) { return TA && TA.note ? TA.note(s, b) : 440; }
  function buzz(ms) { if (TA) TA.buzz(ms); }
  if (TA) TA.bindMuteButton(document.getElementById('muteBtn'));
  if (window.TinyArcadeScores) {
    window.TinyArcadeScores.fetchBest('snake', function (b) {
      globalBest = b;
      if (b !== null && finalGlobalBest) finalGlobalBest.textContent = b;
    });
  }

  var GREEN = '#A3E635', CYAN = '#35D9F2', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', PINK = '#F472B6', GOLD = '#FFD166';

  /* ---------- stages ----------
     rects: [x, y, w, h] stones. gate: [x, y]. spawn: head cell, facing right,
     body trails to the left. sparks: [x, y, dx, dy]. portals: two cells. */
  var STAGES = [
    { name: 'Meadow', goal: 5, ms: 220, accent: GREEN, bg: '#0b1526', rects: [], gate: [8, 0], spawn: [4, 10],
      news: { icon: 'gate', title: 'The gate', text: 'It unlocks once you eat 5. Walls and your own tail cost a heart.' } },
    { name: 'Stone Garden', goal: 6, ms: 200, accent: VIOLET, bg: '#120d26',
      rects: [[3, 4, 2, 2], [12, 4, 2, 2], [3, 15, 2, 2], [12, 15, 2, 2], [7, 2, 3, 1]], gate: [8, 0], spawn: [4, 10],
      news: { icon: 'stone', title: 'Stones', text: 'Solid. Steer around them.' } },
    { name: 'Gold Rush', goal: 7, ms: 186, accent: GOLD, bg: '#1a1408',
      rects: [[4, 6, 9, 1], [4, 14, 9, 1]], gate: [8, 20], spawn: [4, 10], star: true,
      news: { icon: 'star', title: 'Gold star', text: 'Worth 25 or more, but it hugs the walls and fades fast.' } },
    { name: 'Warp Field', goal: 7, ms: 174, accent: BLUE, bg: '#081530',
      rects: [[8, 3, 1, 15]], portals: [[3, 5], [13, 15]], gate: [16, 10], spawn: [3, 10], star: true,
      news: { icon: 'portal', title: 'Portals', text: 'Go in one ring, come out of the other.' } },
    { name: 'Spark Alley', goal: 8, ms: 163, accent: PINK, bg: '#1d0a1d',
      rects: [[0, 10, 3, 1], [14, 10, 3, 1], [7, 9, 3, 3]], sparks: [[1, 4, 1, 0], [15, 16, -1, 0]], gate: [8, 0], spawn: [4, 13], star: true, grow: 2,
      news: { icon: 'spark', title: 'Sparks', text: 'They bounce off your body. Never touch one with your head.' } },
    { name: 'Berry Bend', goal: 9, ms: 153, accent: CYAN, bg: '#06191f',
      rects: [[5, 10, 7, 1], [8, 7, 1, 7]], sparks: [[15, 3, -1, 0]], gate: [8, 0], spawn: [4, 16], star: true, trim: true, grow: 2,
      news: { icon: 'trim', title: 'Blue berry', text: 'Shrinks your tail by 3. Grab it when you get long.' } },
    { name: 'Switchback', goal: 9, ms: 144, accent: VIOLET, bg: '#100c28',
      rects: [[0, 5, 13, 1], [4, 10, 13, 1], [0, 15, 13, 1]], sparks: [[2, 7, 1, 0], [14, 12, -1, 0]], portals: [[15, 2], [1, 18]],
      gate: [8, 0], spawn: [4, 18], star: true, trim: true, grow: 2,
      news: { icon: 'portal', title: 'Shortcut', text: 'Long lanes. The portals skip the switchbacks.' } },
    { name: 'The Core', goal: 10, ms: 136, accent: PINK, bg: '#1a0816', final: true,
      rects: [[4, 6, 4, 1], [9, 6, 4, 1], [4, 14, 4, 1], [9, 14, 4, 1], [4, 7, 1, 3], [4, 11, 1, 3], [12, 7, 1, 3], [12, 11, 1, 3]],
      sparks: [[0, 3, 1, 0], [16, 17, -1, 0]], portals: [[1, 1], [15, 19]], gate: [8, 10], spawn: [4, 19], star: true, trim: true, grow: 2,
      news: { icon: 'core', title: 'Into the Core', text: 'The last gate is inside the Core. Reach it to beat Snake.' } }
  ];
  var FINAL = STAGES.length - 1;

  function stageDef(i) {
    if (i <= FINAL) return STAGES[i];
    var k = i - STAGES.length, base = STAGES[1 + (k % 7)], loop = Math.floor(k / 7) + 1;
    var d = {};
    for (var p in base) d[p] = base[p];
    d.goal = base.goal + 1 + loop;
    d.ms = Math.max(86, 130 - 4 * (k + 1));
    d.overtime = k + 1;
    d.news = k === 0 ? { icon: 'core', title: 'Overtime', text: 'The stages come back, faster each time. Chase the score.' } : null;
    d.final = false;
    return d;
  }

  /* ---------- state ---------- */
  var S = {
    mode: 'title', paused: false, t: 0, score: 0, hearts: 3, stage: 0, def: STAGES[0],
    grid: null, snake: [], prev: [], dir: { x: 1, y: 0 }, queue: [], grow: 0, acc: 0, interval: 200,
    food: null, star: null, trim: null, eaten: 0, gateOpen: false, sparks: [], portals: [], gate: null,
    chain: 0, comboT: 0, bestMult: 1, stars: 0, graceUsed: false, warn: 0, warnCell: null,
    banner: null, modeT: 0, lumps: [], parts: [], texts: [], rings: [], shake: 0, flash: 0, flashC: '#fff',
    deaths: 0, stageT: 0, trimCd: 0, firstFood: true, started: false, blink: 2, beaten: false, respawn: false,
    motes: []
  };
  for (var mi = 0; mi < 34; mi++) S.motes.push({ x: Math.random() * W, y: TOP + Math.random() * (H - TOP), z: 0.3 + Math.random() * 0.7, ph: Math.random() * 6.28 });

  function idx(x, y) { return y * COLS + x; }
  function inB(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
  function isBlock(x, y) { return S.grid[idx(x, y)] === 1; }
  function isPortal(x, y) { for (var i = 0; i < S.portals.length; i++) if (S.portals[i].x === x && S.portals[i].y === y) return i; return -1; }
  function isGate(x, y) { return !!S.gate && S.gate.x === x && S.gate.y === y; }
  function onSnake(x, y, from, to) {
    var s = S.snake, n = to == null ? s.length : to;
    for (var i = from || 0; i < n; i++) if (s[i].x === x && s[i].y === y) return true;
    return false;
  }
  function sparkAt(x, y) { for (var i = 0; i < S.sparks.length; i++) if (S.sparks[i].x === x && S.sparks[i].y === y) return S.sparks[i]; return null; }
  /* static open cell: inside, not a stone, gate or portal */
  function staticOpen(x, y) { return inB(x, y) && !isBlock(x, y) && !isGate(x, y) && isPortal(x, y) < 0; }
  function openNeighbours(x, y) {
    var n = 0;
    if (staticOpen(x + 1, y)) n++;
    if (staticOpen(x - 1, y)) n++;
    if (staticOpen(x, y + 1)) n++;
    if (staticOpen(x, y - 1)) n++;
    return n;
  }

  function buildStage(i) {
    var d = stageDef(i);
    S.stage = i; S.def = d;
    S.grid = new Uint8Array(COLS * ROWS);
    (d.rects || []).forEach(function (r) {
      for (var x = r[0]; x < r[0] + r[2]; x++) for (var y = r[1]; y < r[1] + r[3]; y++) S.grid[idx(x, y)] = 1;
    });
    S.gate = { x: d.gate[0], y: d.gate[1] };
    S.portals = (d.portals || []).map(function (p) { return { x: p[0], y: p[1] }; });
    S.eaten = 0; S.gateOpen = false; S.star = null; S.trim = null; S.trimCd = 0; S.stageT = 0;
    S.starPlan = d.star ? [2, 5, 8] : [];
    S.food = null;
    S.respawn = false;
    spawnSnake();
  }

  function resetSparks() {
    var d = S.def;
    S.sparks = (d.sparks || []).map(function (s) { return { x: s[0], y: s[1], dx: s[2], dy: s[3], fx: s[0], fy: s[1], ph: Math.random() * 6 }; });
    S.sparkAcc = 0;
    S.sparkMs = S.stage > FINAL ? 0.24 : 0.3;
  }

  function spawnSnake() {
    var sp = S.def.spawn;
    S.snake = [{ x: sp[0], y: sp[1] }, { x: sp[0] - 1, y: sp[1] }, { x: sp[0] - 2, y: sp[1] }];
    S.prev = S.snake.map(function (c) { return { x: c.x, y: c.y }; });
    S.dir = { x: 1, y: 0 }; S.queue = []; S.grow = 0; S.acc = 0; S.graceUsed = false; S.warn = 0; S.lumps = [];
    S.chain = 0; S.comboT = 0;
    resetSparks();
    S.interval = S.def.ms;
    if (!S.food || onSnake(S.food.x, S.food.y)) placeFood();
    if (S.star && onSnake(S.star.x, S.star.y)) S.star = null;
    if (S.trim && onSnake(S.trim.x, S.trim.y)) S.trim = null;
  }

  /* ---------- placing things ---------- */
  function reachable() {
    /* cells the head can reach right now, the body counted as blocked */
    var seen = new Uint8Array(COLS * ROWS), h = S.snake[0], q = [h.x, h.y], dist = new Int16Array(COLS * ROWS);
    seen[idx(h.x, h.y)] = 1;
    for (var qi = 0; qi < q.length; qi += 2) {
      var x = q[qi], y = q[qi + 1], d0 = dist[idx(x, y)];
      for (var k = 0; k < 4; k++) {
        var ddx = k === 0 ? 1 : k === 1 ? -1 : 0, ddy = k === 2 ? 1 : k === 3 ? -1 : 0;
        var nx = x + ddx, ny = y + ddy;
        var pi = inB(nx, ny) ? isPortal(nx, ny) : -1;
        if (pi >= 0) { var o = S.portals[1 - pi]; nx = o.x + ddx; ny = o.y + ddy; }
        if (!staticOpen(nx, ny) || seen[idx(nx, ny)] || onSnake(nx, ny, 1)) continue;
        seen[idx(nx, ny)] = 1; dist[idx(nx, ny)] = d0 + 1; q.push(nx, ny);
      }
    }
    return { seen: seen, dist: dist };
  }
  function freeCell(x, y) {
    return staticOpen(x, y) && !onSnake(x, y) && !sparkAt(x, y) &&
      !(S.food && S.food.x === x && S.food.y === y) && !(S.star && S.star.x === x && S.star.y === y) && !(S.trim && S.trim.x === x && S.trim.y === y);
  }
  function pickCell(test, minDist) {
    var R = reachable(), list = [], h = S.snake[0], x, y, pass;
    /* pass 0: reachable, not in a pocket, not on top of the head; then relax */
    for (pass = 0; pass < 3 && !list.length; pass++) {
      if (pass && test) break;
      for (y = 0; y < ROWS; y++) for (x = 0; x < COLS; x++) {
        if (!freeCell(x, y) || !R.seen[idx(x, y)]) continue;
        if (pass < 2 && openNeighbours(x, y) < 2) continue;
        if (pass === 0 && Math.abs(x - h.x) + Math.abs(y - h.y) < (minDist || 3)) continue;
        if (test && !test(x, y)) continue;
        list.push({ x: x, y: y, d: R.dist[idx(x, y)] });
      }
    }
    if (!list.length && !test) {
      for (y = 0; y < ROWS; y++) for (x = 0; x < COLS; x++) if (freeCell(x, y)) list.push({ x: x, y: y, d: 20 });
    }
    return list.length ? list[(Math.random() * list.length) | 0] : null;
  }
  function placeFood() {
    var h = S.snake[0];
    if (S.firstFood) {
      /* the very first berry sits straight ahead: a first win in a second */
      S.firstFood = false;
      for (var k = 5; k >= 3; k--) if (freeCell(h.x + k, h.y)) { S.food = { x: h.x + k, y: h.y, born: S.t }; return; }
    }
    var c = pickCell(null, 4);
    S.food = c ? { x: c.x, y: c.y, born: S.t } : null;
  }
  function nearWall(x, y) {
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var i = 0; i < 4; i++) { var nx = x + dirs[i][0], ny = y + dirs[i][1]; if (!inB(nx, ny) || isBlock(nx, ny)) return true; }
    return false;
  }
  function placeStar() {
    var c = pickCell(function (x, y) { return nearWall(x, y); }, 5);
    if (!c) return;
    var life = Math.max(6, c.d * S.interval / 1000 * 1.6 + 2.5);
    S.star = { x: c.x, y: c.y, born: S.t, life: life };
    S.stars++;
    banner('GOLD STAR!', GOLD, 1.1);
    ring(cx(c.x), cy(c.y), GOLD, 46, 0.5);
    tone({ f: 1320, f2: 1760, d: 0.12, type: 'triangle', v: 0.1 });
  }
  function placeTrim() {
    var c = pickCell(null, 5);
    if (c) { S.trim = { x: c.x, y: c.y, born: S.t }; ring(cx(c.x), cy(c.y), BLUE, 40, 0.45); }
  }

  /* ---------- effects (own, so the game runs without kit.js) ---------- */
  function cx(x) { return x * CELL + CELL / 2; }
  function cy(y) { return TOP + y * CELL + CELL / 2; }
  function burst(x, y, color, n, speed, size, life) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = (speed || 160) * (0.3 + Math.random() * 0.8);
      S.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: (life || 0.6) * (0.6 + Math.random() * 0.6), max: life || 0.6, size: (size || 3) * (0.6 + Math.random() * 0.7), color: color });
    }
    if (S.parts.length > 420) S.parts.splice(0, S.parts.length - 420);
  }
  function ring(x, y, color, r, life) { S.rings.push({ x: x, y: y, color: color, r: r, life: life || 0.4, max: life || 0.4 }); }
  function floatText(x, y, str, color, size) { S.texts.push({ x: x, y: y, str: str, color: color, size: size || 16, life: 0.9, max: 0.9 }); }
  function banner(str, color, life, sub) {
    /* top or bottom band, whichever is clear of the head and of what you are chasing */
    var bands = [TOP + 50, H - 62], bestY = bands[0], bestCost = 1e9;
    bands.forEach(function (y) {
      var cost = 0, near = function (c, w) { if (c && Math.abs(cy(c.y) - y) < 58) cost += w; };
      near(S.snake[0], 3); near(S.star, 2); near(S.food, 1); near(S.gateOpen ? S.gate : null, 2);
      if (cost < bestCost) { bestCost = cost; bestY = y; }
    });
    S.banner = { str: str, color: color, life: life || 1.2, max: life || 1.2, sub: sub || '', y: bestY };
  }
  function shake(m) { S.shake = Math.max(S.shake, m); }
  function flash(c, a) { S.flashC = c; S.flash = Math.max(S.flash, a); }

  /* ---------- run flow ---------- */
  function paintHud() {
    if (scoreEl) scoreEl.textContent = S.score;
    if (bestEl) bestEl.textContent = Math.max(best, S.score);
  }
  function addScore(n) { S.score += n; paintHud(); }

  /* On a phone, and on a short laptop screen, the page header pushes the board
     down so the paddle, the snake or the falling fruit start below the screen.
     Scroll the game into view when a run starts, as the game kit does. */
  function bringIntoView() {
    try {
      var st = document.getElementById('stage');
      if (!st || document.fullscreenElement || st.classList.contains('is-pseudo-fs')) return;
      var r = st.getBoundingClientRect(), vh = window.innerHeight || 0;
      if (!vh || (r.top >= 0 && r.bottom <= vh)) return;
      var reduce = document.documentElement.classList.contains('reduce-motion');
      var y = (window.pageYOffset || 0) + r.top - Math.max(8, (vh - r.height) / 2);
      if (r.height > vh) y = (window.pageYOffset || 0) + r.top - 8;
      window.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
    } catch (e) {}
  }

  function startRun() {
    S.score = 0; S.hearts = 3; S.deaths = 0; S.stars = 0; S.bestMult = 1; S.firstFood = true; S.beaten = false;
    S.parts = []; S.texts = []; S.rings = []; S.banner = null; S.paused = false; S.started = true; S.heartGain = 0;
    S.food = null;
    buildStage(0);
    S.mode = 'ready'; S.modeT = 0;
    overlay.classList.add('hidden');
    gameoverEl.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    paintHud();
    sfx('select');
    bringIntoView();
  }

  function go() {
    S.mode = 'play'; S.modeT = 0; S.acc = S.interval * 0.55; S.respawn = false;
  }

  function nextStage() {
    var was = S.stage;
    buildStage(was + 1);
    if ((was === 3 || was === 6) && S.hearts < 3) { S.hearts++; S.heartGain = 1.6; sfx('power'); banner('+1 HEART', '#ff5a7a', 1.4); }
    S.mode = 'ready'; S.modeT = 0;
  }

  /* ---------- direction input ---------- */
  function lastDir() { return S.queue.length ? S.queue[S.queue.length - 1] : S.dir; }
  function setDir(x, y) {
    var l = lastDir();
    if (x === -l.x && y === -l.y) return false;
    if (x === l.x && y === l.y) return false;
    if (S.queue.length < 2) { S.queue.push({ x: x, y: y }); return true; }
    return false;
  }
  function press(x, y) {
    if (S.paused) return;
    if (S.mode === 'title' || S.mode === 'over') { startRun(); setDir(x, y); go(); return; }
    if (S.mode === 'ready') {
      var ok = setDir(x, y);
      if (ok || (x === S.dir.x && y === S.dir.y)) { if (ok) sfx('tick'); go(); }
      return;
    }
    if (S.mode !== 'play') return;
    if (setDir(x, y)) {
      sfx('tick');
      if (S.graceUsed) S.acc = Math.max(S.acc, S.interval); /* rescued during the held beat: go now */
    }
  }
  function goStraight() {
    if (S.paused) return;
    if (S.mode === 'title' || S.mode === 'over') { startRun(); return; }
    if (S.mode === 'ready') { sfx('tick'); go(); }
  }

  /* ---------- the step ---------- */
  function stepCell(x, y, d) {
    var nx = x + d.x, ny = y + d.y, warped = -1;
    if (inB(nx, ny)) {
      var pi = isPortal(nx, ny);
      if (pi >= 0) { var o = S.portals[1 - pi]; warped = pi; nx = o.x + d.x; ny = o.y + d.y; }
    }
    return { x: nx, y: ny, warped: warped };
  }
  function cellKind(x, y) {
    if (!inB(x, y)) return 'wall';
    if (isBlock(x, y)) return 'stone';
    if (isGate(x, y)) return S.gateOpen ? 'gate' : 'locked';
    if (isPortal(x, y) >= 0) return 'wall';
    if (sparkAt(x, y)) return 'spark';
    var tailMoves = S.grow === 0;
    if (onSnake(x, y, 1, tailMoves ? S.snake.length - 1 : S.snake.length)) return 'body';
    return 'open';
  }
  function savePrev() { S.prev = S.snake.map(function (c) { return { x: c.x, y: c.y }; }); }

  function tick() {
    var nd = S.queue.length ? S.queue.shift() : S.dir;
    var h = S.snake[0];
    var r = stepCell(h.x, h.y, nd);
    var kind = cellKind(r.x, r.y);
    if (kind === 'gate') { S.dir = nd; enterGate(); return; }
    if (kind !== 'open') {
      if (!S.graceUsed) {
        /* one held beat before a crash: a late swipe still saves you */
        S.graceUsed = true; S.dir = nd; S.warn = 1;
        S.acc -= Math.max(0, 430 - S.interval); /* hold at least ~0.43 s */
        savePrev();
        tone({ f: 180, d: 0.08, type: 'square', v: 0.1 });
        return;
      }
      crash(kind);
      return;
    }
    S.graceUsed = false; S.warn = 0;
    S.dir = nd;
    savePrev();
    S.snake.unshift({ x: r.x, y: r.y });
    if (S.grow > 0) S.grow--; else S.snake.pop();
    for (var i = 0; i < S.lumps.length; i++) S.lumps[i]++;
    while (S.lumps.length && S.lumps[S.lumps.length - 1] >= S.snake.length) S.lumps.pop();
    if (r.warped >= 0) {
      var a = S.portals[r.warped], b = S.portals[1 - r.warped];
      ring(cx(a.x), cy(a.y), VIOLET, 30, 0.35); ring(cx(b.x), cy(b.y), PINK, 30, 0.35);
      burst(cx(b.x), cy(b.y), PINK, 8, 120, 2.5, 0.4);
      sfx('whoosh');
    }
    eatChecks(r.x, r.y);
  }

  var COMBO_T = 5;
  function mult() { return Math.min(3, 1 + Math.floor(S.chain / 3)); }

  function eatChecks(x, y) {
    var X = cx(x), Y = cy(y);
    if (S.food && S.food.x === x && S.food.y === y) {
      S.chain = S.comboT > 0 ? S.chain + 1 : 1;
      S.comboT = COMBO_T;
      var m = mult(); S.bestMult = Math.max(S.bestMult, m);
      var pts = 10 * m * (S.gateOpen ? 2 : 1);
      addScore(pts);
      S.grow += S.def.grow || 1;
      S.lumps.unshift(0);
      S.eaten++;
      sfx('coin', Math.min(13, S.chain - 1));
      burst(X, Y, PINK, 14, 170, 3, 0.55);
      ring(X, Y, PINK, 26, 0.3);
      floatText(X, Y - 10, '+' + pts, m > 1 ? GOLD : '#fff', m > 1 ? 18 : 15);
      if (m > 1 && S.chain % 3 === 0) { floatText(X, Y - 30, 'x' + m + ' COMBO', GOLD, 14); sfx('combo', m); }
      S.interval = Math.max(70, S.interval - 1.5);
      if (!S.gateOpen && S.eaten >= S.def.goal) openGate();
      placeFood();
      while (S.starPlan.length && S.eaten > S.starPlan[0]) S.starPlan.shift();
      if (S.starPlan.length && S.eaten === S.starPlan[0]) { S.starPlan.shift(); if (!S.star) placeStar(); }
    }
    if (S.star && S.star.x === x && S.star.y === y) {
      var sp = 25 * mult();
      addScore(sp);
      S.star = null;
      sfx('power');
      burst(X, Y, GOLD, 26, 230, 3.4, 0.7);
      ring(X, Y, GOLD, 50, 0.45);
      floatText(X, Y - 12, '+' + sp, GOLD, 22);
      flash(GOLD, 0.18); shake(3);
    }
    if (S.trim && S.trim.x === x && S.trim.y === y) {
      S.trim = null; S.trimCd = 7;
      addScore(5);
      var cut = Math.min(3, S.snake.length - 3);
      for (var i = 0; i < cut; i++) {
        var tl = S.snake.pop(); S.prev.pop();
        burst(cx(tl.x), cy(tl.y), BLUE, 8, 120, 2.6, 0.5);
      }
      S.grow = 0;
      sfx('pop', 6); tone({ f: 700, f2: 300, d: 0.18, type: 'sine', v: 0.14, at: 0.05 });
      ring(X, Y, BLUE, 36, 0.4);
      floatText(X, Y - 12, 'TAIL -' + cut, BLUE, 16);
    }
  }

  function openGate() {
    S.gateOpen = true;
    var g = S.gate;
    banner(S.def.final ? 'THE CORE IS OPEN' : 'GATE OPEN', GREEN, 1.8, 'Go in now, or eat more for double points');
    ring(cx(g.x), cy(g.y), GREEN, 70, 0.7); ring(cx(g.x), cy(g.y), GREEN, 40, 0.5);
    burst(cx(g.x), cy(g.y), GREEN, 20, 160, 3, 0.7);
    [0, 2, 4].forEach(function (s, i) { tone({ f: note(s + 2, 523), d: 0.16, type: 'triangle', v: 0.14, at: i * 0.07 }); });
  }

  function enterGate() {
    var g = S.gate;
    var bonus = 20 + 10 * (S.stage + 1);
    addScore(bonus);
    floatText(cx(g.x), cy(g.y) - 24, '+' + bonus + ' CLEAR', GREEN, 20);
    S.lastBonus = bonus;
    savePrev();
    S.mode = 'enter'; S.modeT = 0; S.enterAcc = 0;
    S.food = null; S.star = null; S.trim = null; S.comboT = 0; S.chain = 0;
    sfx('win');
    burst(cx(g.x), cy(g.y), GREEN, 30, 220, 3.2, 0.8);
    flash(GREEN, 0.15);
  }

  function crash(kind) {
    S.mode = 'dying'; S.modeT = 0; S.deaths++;
    S.hearts--;
    S.deathKind = kind;
    S.dieIdx = 0;
    sfx('hurt'); buzz(60);
    shake(9); flash('#ff3355', 0.24);
    var h = S.snake[0];
    burst(cx(h.x), cy(h.y), '#ff5a7a', 22, 220, 3.4, 0.7);
    ring(cx(h.x), cy(h.y), '#ff5a7a', 44, 0.4);
    S.queue = [];
  }

  function gameOver() {
    S.mode = 'over';
    sfx('lose');
    buzz(90);
    S.paused = false;
    pauseOverlay.classList.add('hidden');
    var newBest = S.score > best;
    if (S.score > best) {
      best = S.score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {}
    }
    bestEl.textContent = best;
    finalScore.textContent = S.score;
    finalBest.textContent = best;
    if (finalGlobalBest) finalGlobalBest.textContent = globalBest === null ? '\u2014' : globalBest;
    if (overTitle) overTitle.textContent = S.beaten ? 'Core cleared!' : (newBest ? 'New best!' : 'Game Over');
    if (overMsg) {
      var where = S.stage > FINAL ? 'Overtime ' + (S.stage - FINAL) : 'stage ' + (S.stage + 1) + ' of ' + STAGES.length + ' (' + S.def.name + ')';
      var tip = S.beaten ? 'You beat Snake. Overtime is all yours.'
        : S.stage < FINAL ? (FINAL - S.stage) + ' more stage' + (FINAL - S.stage > 1 ? 's' : '') + ' to the Core.'
        : 'So close: one gate from the end.';
      overMsg.textContent = 'Reached ' + where + '. ' + tip + (S.bestMult > 1 ? ' Best combo x' + S.bestMult + '.' : '');
    }
    if (window.TinyArcadeScores && S.score > 0) {
      window.TinyArcadeScores.submitScore('snake', S.score, function (b) {
        if (b !== null) {
          globalBest = b;
          if (finalGlobalBest) finalGlobalBest.textContent = b;
        }
      });
    }
    gameoverEl.classList.remove('hidden');
    if (window.TAGamePage) try { window.TAGamePage.over(gameoverEl, newBest); } catch (e) {}
  }

  /* ---------- update ---------- */
  function moveSparks() {
    var ahead = null;
    if (S.mode === 'play' && S.snake.length) {
      var d = S.queue.length ? S.queue[0] : S.dir, h = S.snake[0];
      ahead = stepCell(h.x, h.y, d);
    }
    function blocked(x, y, self) {
      if (!staticOpen(x, y)) return true;
      if (onSnake(x, y)) return true;
      if (ahead && ahead.x === x && ahead.y === y) return true; /* never jump in front of the head */
      for (var i = 0; i < S.sparks.length; i++) if (S.sparks[i] !== self && S.sparks[i].x === x && S.sparks[i].y === y) return true;
      return false;
    }
    S.sparks.forEach(function (s) {
      s.fx = s.x; s.fy = s.y;
      if (blocked(s.x + s.dx, s.y + s.dy, s)) { s.dx = -s.dx; s.dy = -s.dy; }
      if (!blocked(s.x + s.dx, s.y + s.dy, s)) { s.x += s.dx; s.y += s.dy; }
    });
  }

  function update(dt) {
    S.t += dt; S.modeT += dt;
    var i, p;
    for (i = S.parts.length - 1; i >= 0; i--) {
      p = S.parts[i]; p.life -= dt;
      if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      var k = Math.exp(-3 * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = S.texts.length - 1; i >= 0; i--) { p = S.texts[i]; p.life -= dt; p.y -= 30 * dt; if (p.life <= 0) S.texts.splice(i, 1); }
    for (i = S.rings.length - 1; i >= 0; i--) { p = S.rings[i]; p.life -= dt; if (p.life <= 0) S.rings.splice(i, 1); }
    if (S.banner) { S.banner.life -= dt; if (S.banner.life <= 0) S.banner = null; }
    S.shake = Math.max(0, S.shake - dt * 30);
    S.flash = Math.max(0, S.flash - dt * 1.8);
    if (S.heartGain) S.heartGain = Math.max(0, S.heartGain - dt);
    S.blink -= dt; if (S.blink < -0.12) S.blink = 2 + Math.random() * 2.5;

    if (S.mode === 'play') {
      S.stageT += dt;
      if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.comboT = 0; S.chain = 0; } }
      if (S.star && S.t - S.star.born > S.star.life) {
        burst(cx(S.star.x), cy(S.star.y), GOLD, 10, 80, 2, 0.5);
        S.star = null; sfx('miss');
      }
      if (S.def.trim && !S.trim && S.snake.length >= 9) {
        S.trimCd -= dt;
        if (S.trimCd <= 0) placeTrim();
      }
      S.sparkAcc += dt;
      while (S.sparkAcc >= S.sparkMs) { S.sparkAcc -= S.sparkMs; moveSparks(); }
      S.acc += dt * 1000;
      var n = 0;
      while (S.acc >= S.interval && S.mode === 'play' && n < 3) { S.acc -= S.interval; tick(); n++; }
      if (S.mode !== 'play') S.acc = 0;
    } else if (S.mode === 'ready') {
      S.sparks.forEach(function (s) { s.fx = s.x; s.fy = s.y; });
    } else if (S.mode === 'enter') {
      S.enterAcc += dt;
      while (S.enterAcc >= 0.05 && S.snake.length) {
        S.enterAcc -= 0.05;
        savePrev();
        S.snake.unshift({ x: S.gate.x, y: S.gate.y });
        S.snake.pop();
        var allIn = S.snake.every(function (c) { return c.x === S.gate.x && c.y === S.gate.y; });
        if (allIn) S.snake = [];
        tone({ f: note(Math.max(0, 13 - S.snake.length), 392), d: 0.05, type: 'triangle', v: 0.06 });
      }
      if (!S.snake.length && S.modeT > 0.4) {
        if (S.stage === FINAL) {
          S.mode = 'win'; S.modeT = 0; S.beaten = true;
          addScore(200);
          banner('YOU BEAT THE CORE!', GOLD, 3.2, '+200 \u00b7 Overtime next');
          fanfare();
        } else { S.mode = 'cleared'; S.modeT = 0; banner('STAGE CLEAR', GREEN, 1.3, '+' + S.lastBonus + ' bonus'); }
      }
    } else if (S.mode === 'cleared') {
      if (S.modeT > 1.3) nextStage();
    } else if (S.mode === 'win') {
      if (Math.random() < dt * 9) {
        var fxx = 30 + Math.random() * (W - 60), fyy = TOP + 30 + Math.random() * (H - TOP - 120);
        var col = [GOLD, PINK, CYAN, GREEN, VIOLET][(Math.random() * 5) | 0];
        burst(fxx, fyy, col, 26, 200, 3, 0.9); ring(fxx, fyy, col, 40, 0.5);
        tone({ noise: true, f: 2400, f2: 300, d: 0.25, v: 0.08 });
      }
      if (S.modeT > 3.4) nextStage();
    } else if (S.mode === 'dying') {
      var step = 0.035, want = Math.floor(S.modeT / step);
      while (S.dieIdx < Math.min(want, S.snake.length)) {
        var c = S.snake[S.dieIdx++];
        burst(cx(c.x), cy(c.y), S.dieIdx % 2 ? GREEN : CYAN, 5, 120, 2.6, 0.5);
      }
      if (S.modeT > Math.max(1.0, S.snake.length * step + 0.45)) {
        if (S.hearts <= 0) gameOver();
        else { spawnSnake(); S.mode = 'ready'; S.modeT = 0; S.respawn = true; }
      }
    }
  }

  function fanfare() {
    [0, 2, 4, 7, 9, 12].forEach(function (s, i) { tone({ f: note(s, 392), d: 0.22, type: 'square', v: 0.1, at: i * 0.11 }); });
    [7, 9, 12].forEach(function (s, i) { tone({ f: note(s, 392), d: 0.5, type: 'triangle', v: 0.1, at: 0.7 + i * 0.02 }); });
  }

  /* ---------- drawing ---------- */
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function text(str, x, y, size, color, align, weight) {
    ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  function glow(x, y, r, color, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function drawBoard() {
    var d = S.def, acc = d.accent;
    var g = ctx.createLinearGradient(0, TOP, 0, H);
    g.addColorStop(0, d.bg); g.addColorStop(1, '#080A12');
    ctx.fillStyle = g; ctx.fillRect(0, TOP, W, H - TOP);
    /* soft tiles */
    ctx.fillStyle = 'rgba(255,255,255,0.022)';
    for (var y = 0; y < ROWS; y++) for (var x = (y & 1); x < COLS; x += 2) ctx.fillRect(x * CELL, TOP + y * CELL, CELL, CELL);
    /* big slow glow */
    glow(W * (0.5 + 0.3 * Math.sin(S.t * 0.15)), TOP + (H - TOP) * 0.45, 230, acc, 0.07);
    /* drifting motes, two depths */
    for (var i = 0; i < S.motes.length; i++) {
      var m = S.motes[i];
      var my = TOP + ((m.y - TOP + S.t * 8 * m.z) % (H - TOP));
      var mx = m.x + Math.sin(S.t * 0.6 + m.ph) * 6 * m.z;
      ctx.fillStyle = rgba(acc, 0.08 + 0.16 * m.z * (0.6 + 0.4 * Math.sin(S.t * 2 + m.ph)));
      ctx.beginPath(); ctx.arc(mx, my, 0.8 + 1.4 * m.z, 0, 6.283); ctx.fill();
    }
    /* border wall */
    ctx.strokeStyle = rgba(acc, 0.55); ctx.lineWidth = 2;
    ctx.strokeRect(1, TOP + 1, W - 2, H - TOP - 2);
    ctx.strokeStyle = rgba(acc, 0.12); ctx.lineWidth = 6;
    ctx.strokeRect(3, TOP + 3, W - 6, H - TOP - 6);
  }

  function drawStones() {
    var acc = S.def.accent;
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      if (!isBlock(x, y)) continue;
      var px = x * CELL, py = TOP + y * CELL;
      ctx.fillStyle = '#1a1f33'; rr(px + 1, py + 1, CELL - 2, CELL - 2, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(px + 3, py + 3, CELL - 6, (CELL - 6) * 0.45, 3); ctx.fill();
      ctx.strokeStyle = rgba(acc, 0.6); ctx.lineWidth = 1.5; rr(px + 1.5, py + 1.5, CELL - 3, CELL - 3, 5); ctx.stroke();
    }
  }

  function drawGate() {
    var g = S.gate; if (!g) return;
    var X = cx(g.x), Y = cy(g.y), t = S.t;
    if (S.gateOpen) {
      var pulse = 0.5 + 0.5 * Math.sin(t * 6);
      glow(X, Y, 44 + pulse * 10, GREEN, 0.35);
      ctx.save(); ctx.translate(X, Y);
      for (var k = 0; k < 3; k++) {
        ctx.rotate(t * (1.6 + k * 0.7));
        ctx.strokeStyle = rgba(k === 1 ? CYAN : GREEN, 0.9 - k * 0.2); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 9 + k * 3, 0, 4.2); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#eaffc7'; ctx.beginPath(); ctx.arc(X, Y, 3.5 + pulse * 1.5, 0, 6.283); ctx.fill();
      /* beacon so the eye finds it */
      ctx.strokeStyle = rgba(GREEN, 0.25 + 0.25 * pulse); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X, Y, 16 + ((t * 30) % 22), 0, 6.283); ctx.stroke();
    } else {
      ctx.fillStyle = '#141a2c'; rr(X - 10, Y - 10, 20, 20, 6); ctx.fill();
      ctx.strokeStyle = rgba(GREEN, 0.45); ctx.lineWidth = 1.5; rr(X - 10, Y - 10, 20, 20, 6); ctx.stroke();
      /* padlock */
      ctx.strokeStyle = rgba(GREEN, 0.7); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(X, Y - 2, 3.6, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = rgba(GREEN, 0.7); rr(X - 5, Y - 2, 10, 7, 2); ctx.fill();
      /* the ring fills as you eat toward the goal */
      var f = Math.min(1, S.eaten / S.def.goal);
      if (f > 0) {
        ctx.strokeStyle = rgba(GREEN, 0.85); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(X, Y, 13, -Math.PI / 2, -Math.PI / 2 + f * 6.283); ctx.stroke();
      }
    }
  }

  function drawPortals() {
    for (var i = 0; i < S.portals.length; i++) {
      var p = S.portals[i], X = cx(p.x), Y = cy(p.y), col = i ? PINK : VIOLET;
      glow(X, Y, 26, col, 0.35);
      ctx.save(); ctx.translate(X, Y); ctx.rotate(S.t * (i ? -2.2 : 2.2));
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(0, 0, 8.5, k * 1.571, k * 1.571 + 1.05); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#0b0614'; ctx.beginPath(); ctx.arc(X, Y, 5.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = rgba(col, 0.6 + 0.3 * Math.sin(S.t * 5 + i)); ctx.beginPath(); ctx.arc(X, Y, 2.4, 0, 6.283); ctx.fill();
    }
  }

  function drawSparks() {
    if (!S.sparks.length) return;
    var sp = S.mode === 'play' ? Math.min(1, S.sparkAcc / S.sparkMs) : 1;
    /* their tracks, faintly, so the danger is readable before it arrives */
    (S.def.sparks || []).forEach(function (s) {
      ctx.strokeStyle = rgba(PINK, 0.14); ctx.lineWidth = 2; ctx.setLineDash([3, 6]);
      ctx.beginPath();
      if (s[3] === 0) { ctx.moveTo(4, cy(s[1])); ctx.lineTo(W - 4, cy(s[1])); }
      else { ctx.moveTo(cx(s[0]), TOP + 4); ctx.lineTo(cx(s[0]), H - 4); }
      ctx.stroke(); ctx.setLineDash([]);
    });
    S.sparks.forEach(function (s) {
      var X = cx(s.fx + (s.x - s.fx) * sp), Y = cy(s.fy + (s.y - s.fy) * sp);
      glow(X, Y, 22, PINK, 0.45);
      ctx.strokeStyle = '#ffd6ec'; ctx.lineWidth = 1.6;
      for (var k = 0; k < 5; k++) {
        var a = S.t * 7 + k * 1.256 + s.ph, r1 = 4, r2 = 9 + Math.sin(S.t * 23 + k) * 2.5;
        ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * r1, Y + Math.sin(a) * r1);
        ctx.lineTo(X + Math.cos(a + 0.35) * (r1 + r2) / 2, Y + Math.sin(a + 0.35) * (r1 + r2) / 2);
        ctx.lineTo(X + Math.cos(a) * r2, Y + Math.sin(a) * r2); ctx.stroke();
      }
      ctx.fillStyle = PINK; ctx.beginPath(); ctx.arc(X, Y, 5.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X, Y, 2.6, 0, 6.283); ctx.fill();
    });
  }

  function drawBerryAt(X, Y, col, leaf, s) {
    glow(X, Y, 20, col, 0.4);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X, Y + 1, 7 * s, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(X - 2.4 * s, Y - 1.6 * s, 2 * s, 0, 6.283); ctx.fill();
    ctx.fillStyle = leaf;
    ctx.beginPath(); ctx.ellipse(X + 2.5 * s, Y - 6.5 * s, 3.6 * s, 1.8 * s, -0.6, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#3b2a14'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(X, Y - 5 * s); ctx.lineTo(X + 0.5, Y - 8 * s); ctx.stroke();
  }

  function starPath(X, Y, r1, r2, rot) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = rot + k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? r2 : r1;
      if (k) ctx.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); else ctx.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r);
    }
    ctx.closePath();
  }

  function drawItems() {
    if (S.food) {
      var age = Math.min(1, (S.t - S.food.born) * 5);
      drawBerryAt(cx(S.food.x), cy(S.food.y) + Math.sin(S.t * 4 + S.food.x) * 1.2, PINK, GREEN, 0.4 + 0.6 * age);
    }
    if (S.trim) {
      var tx = cx(S.trim.x), ty = cy(S.trim.y);
      glow(tx, ty, 20, BLUE, 0.45);
      ctx.fillStyle = BLUE;
      [[-3, 2], [3, 2], [0, -3]].forEach(function (o) { ctx.beginPath(); ctx.arc(tx + o[0], ty + o[1], 4.2, 0, 6.283); ctx.fill(); });
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(tx - 1, ty - 4, 1.4, 0, 6.283); ctx.fill();
      text('-3', tx, ty - 15 + Math.sin(S.t * 4) * 1.5, 10, '#cfe0ff', 'center', 800);
    }
    if (S.star) {
      var sx = cx(S.star.x), sy = cy(S.star.y), left = Math.max(0, 1 - (S.t - S.star.born) / S.star.life);
      var blinkOff = left < 0.3 && Math.sin(S.t * 30) < 0;
      glow(sx, sy, 28, GOLD, 0.5);
      if (!blinkOff) {
        ctx.fillStyle = GOLD; starPath(sx, sy, 9.5, 4.2, S.t * 1.5); ctx.fill();
        ctx.fillStyle = '#fff6d6'; starPath(sx, sy, 4, 1.8, S.t * 1.5); ctx.fill();
      }
      ctx.strokeStyle = rgba(GOLD, 0.85); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, 13, -Math.PI / 2, -Math.PI / 2 + left * 6.283); ctx.stroke();
    }
  }

  function lerpSeg(i, p) {
    var to = S.snake[i], from = S.prev[i] || S.prev[S.prev.length - 1] || to;
    if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) > 1) from = to;
    return { x: cx(from.x + (to.x - from.x) * p), y: cy(from.y + (to.y - from.y) * p), gx: to.x, gy: to.y };
  }
  function atGate(q) {
    return S.mode === 'enter' && S.gate && q.gx === S.gate.x && q.gy === S.gate.y &&
      Math.abs(q.x - cx(S.gate.x)) < 1 && Math.abs(q.y - cy(S.gate.y)) < 1;
  }
  function mixCol(f, k) {
    /* green #A3E635 -> cyan #35D9F2; k darkens for the rim */
    k = k || 1;
    var r = Math.round((163 + (53 - 163) * f) * k), g = Math.round((230 + (217 - 230) * f) * k), b = Math.round((53 + (242 - 53) * f) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawSnake(p) {
    var s = S.snake, n = s.length, i;
    if (!n || (S.mode === 'over' && S.hearts <= 0)) return;
    var dead = S.mode === 'dying';
    var pts = [];
    for (i = 0; i < n; i++) { var q = lerpSeg(i, p); if (!atGate(q)) pts.push(q); }
    var start = dead ? S.dieIdx : 0, m = pts.length;
    if (start >= m) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function linked(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= CELL * 1.5; }
    /* under-glow */
    ctx.strokeStyle = rgba(GREEN, 0.12); ctx.lineWidth = 24;
    for (i = m - 1; i > start; i--) {
      if (!linked(pts[i], pts[i - 1])) continue;
      ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[i - 1].x, pts[i - 1].y); ctx.stroke();
    }
    /* body, tail to head, tapering, green to cyan, with a darker rim */
    for (i = m - 1; i > start; i--) {
      var A = pts[i], B = pts[i - 1], f = i / Math.max(1, m - 1);
      if (!linked(A, B)) continue;
      var w = 16 - f * 6;
      ctx.strokeStyle = mixCol(f, 0.62); ctx.lineWidth = w + 3;
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      ctx.strokeStyle = mixCol(f); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    }
    /* a lone tail end (after a portal jump) still shows */
    if (m - 1 > start && !linked(pts[m - 1], pts[m - 2])) { ctx.fillStyle = mixCol(1); ctx.beginPath(); ctx.arc(pts[m - 1].x, pts[m - 1].y, 5, 0, 6.283); ctx.fill(); }
    /* lumps from meals travelling down the body + back spots */
    for (i = Math.max(1, start); i < m; i++) {
      var P = pts[i], ff = i / Math.max(1, m - 1);
      if (S.lumps.indexOf(i) >= 0) { ctx.fillStyle = mixCol(ff); ctx.beginPath(); ctx.arc(P.x, P.y, 10.5 - ff * 3, 0, 6.283); ctx.fill(); }
      if (i % 2 === 0) { ctx.fillStyle = 'rgba(8,10,18,0.25)'; ctx.beginPath(); ctx.arc(P.x, P.y, 2.4 - ff * 0.9, 0, 6.283); ctx.fill(); }
    }
    if (start > 0) return;
    drawHead(pts[0], m > 1 ? pts[1] : null);
  }

  function drawHead(h, neck) {
    var d = S.dir, ang;
    var nd = neck ? Math.abs(h.x - neck.x) + Math.abs(h.y - neck.y) : 0;
    if (neck && nd > 0.5 && nd < CELL * 1.5) ang = Math.atan2(h.y - neck.y, h.x - neck.x);
    else ang = Math.atan2(d.y, d.x);
    var X = h.x, Y = h.y;
    glow(X, Y, 26, GREEN, 0.3);
    ctx.save(); ctx.translate(X, Y); ctx.rotate(ang);
    /* tongue */
    var tk = (S.t % 1.7);
    if (tk < 0.16 && S.mode === 'play') {
      var L = 9 + tk * 40;
      ctx.strokeStyle = PINK; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(L, 0); ctx.lineTo(L + 3, -2.5); ctx.moveTo(L, 0); ctx.lineTo(L + 3, 2.5); ctx.stroke();
    }
    ctx.fillStyle = '#64a91f'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 10.5, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = GREEN; ctx.beginPath(); ctx.ellipse(0.5, 0, 10.6, 9.2, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.ellipse(-1, -3.5, 6, 3, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(8,10,18,0.5)';
    ctx.beginPath(); ctx.arc(8.5, -2, 0.9, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(8.5, 2, 0.9, 0, 6.283); ctx.fill();
    ctx.restore();
    /* the eyes look at the berry, or at the open gate: the goal without words */
    var tgt = S.food ? { x: cx(S.food.x), y: cy(S.food.y) } : null;
    if (S.gateOpen && S.gate) tgt = { x: cx(S.gate.x), y: cy(S.gate.y) };
    var la = tgt ? Math.atan2(tgt.y - Y, tgt.x - X) : ang;
    var shut = S.blink < 0 || S.mode === 'dying';
    for (var e = -1; e <= 1; e += 2) {
      var ex = X + Math.cos(ang) * 3 + Math.cos(ang + Math.PI / 2) * e * 5, ey = Y + Math.sin(ang) * 3 + Math.sin(ang + Math.PI / 2) * e * 5;
      if (shut) {
        ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(ex - 3, ey); ctx.lineTo(ex + 3, ey); ctx.stroke();
      } else {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, 3.6, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#0b1020'; ctx.beginPath(); ctx.arc(ex + Math.cos(la) * 1.6, ey + Math.sin(la) * 1.6, 1.9, 0, 6.283); ctx.fill();
      }
    }
  }

  function heartPath(x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.2);
    ctx.bezierCurveTo(x, y - s * 0.55, x - s * 0.55, y - s * 0.55, x - s * 0.55, y - s * 0.15);
    ctx.bezierCurveTo(x - s * 0.55, y + s * 0.15, x - s * 0.15, y + s * 0.3, x, y + s * 0.5);
    ctx.bezierCurveTo(x + s * 0.15, y + s * 0.3, x + s * 0.55, y + s * 0.15, x + s * 0.55, y - s * 0.15);
    ctx.bezierCurveTo(x + s * 0.55, y - s * 0.55, x, y - s * 0.55, x, y - s * 0.2);
    ctx.closePath();
  }

  function drawHud() {
    var d = S.def, acc = d.accent;
    ctx.fillStyle = '#0b0e1a'; ctx.fillRect(0, 0, W, TOP);
    var g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, rgba(acc, 0)); g.addColorStop(0.5, rgba(acc, 0.7)); g.addColorStop(1, rgba(acc, 0));
    ctx.fillStyle = g; ctx.fillRect(0, TOP - 2, W, 2);
    var label = S.stage > FINAL ? 'OVERTIME ' + (S.stage - FINAL) : 'STAGE ' + (S.stage + 1) + ' / ' + STAGES.length;
    text(label, 12, 16, 12, acc, 'left', 900);
    text(d.name, 12, 33, 13, '#e6e9f5', 'left', 800);
    /* goal pips */
    var goal = d.goal, gx = W / 2 + 2, pw = Math.min(11, 120 / goal);
    if (S.gateOpen) {
      var pul = 0.65 + 0.35 * Math.sin(S.t * 7);
      text(d.final ? 'CORE OPEN' : 'GATE OPEN', gx, 16, 12, rgba(GREEN, pul), 'center', 900);
    } else {
      for (var i = 0; i < goal; i++) {
        var px = gx - (goal - 1) * pw / 2 + i * pw;
        ctx.fillStyle = i < S.eaten ? PINK : 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(px, 16, Math.min(3.6, pw * 0.36), 0, 6.283); ctx.fill();
      }
    }
    /* combo meter, or what is left to do */
    if (S.chain > 0 && S.comboT > 0 && S.mode === 'play') {
      var m = mult(), bw = 80;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; rr(gx - bw / 2 - 10, 29, bw, 8, 4); ctx.fill();
      ctx.fillStyle = m > 1 ? GOLD : rgba(PINK, 0.85); rr(gx - bw / 2 - 10, 29, Math.max(8, bw * S.comboT / COMBO_T), 8, 4); ctx.fill();
      text('x' + m, gx + bw / 2 + 4, 33, 12, m > 1 ? GOLD : '#c9cee0', 'center', 900);
    } else {
      text(S.gateOpen ? 'extra berries x2' : Math.max(0, goal - S.eaten) + ' to open the gate', gx, 33, 11, '#9aa2b8', 'center', 700);
    }
    /* score + hearts */
    text(String(S.score), W - 12, 15, 15, '#f5f7ff', 'right', 900);
    for (var h = 0; h < 3; h++) {
      var hx = W - 19 - (2 - h) * 17, on = h < S.hearts;
      ctx.fillStyle = on ? (S.heartGain && h === S.hearts - 1 && Math.sin(S.t * 20) > 0 ? '#fff' : '#ff5a7a') : 'rgba(255,255,255,0.13)';
      heartPath(hx, 34, 14); ctx.fill();
    }
  }

  function drawIcon(kind, X, Y) {
    if (kind === 'berry') drawBerryAt(X, Y, PINK, GREEN, 1.15);
    else if (kind === 'stone') { ctx.fillStyle = '#1a1f33'; rr(X - 11, Y - 11, 22, 22, 5); ctx.fill(); ctx.strokeStyle = rgba(VIOLET, 0.8); ctx.lineWidth = 1.5; rr(X - 11, Y - 11, 22, 22, 5); ctx.stroke(); }
    else if (kind === 'star') { glow(X, Y, 22, GOLD, 0.5); ctx.fillStyle = GOLD; starPath(X, Y, 11, 4.8, S.t); ctx.fill(); }
    else if (kind === 'portal') { glow(X, Y, 20, VIOLET, 0.5); ctx.strokeStyle = VIOLET; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X, Y, 9, S.t * 2, S.t * 2 + 4.5); ctx.stroke(); ctx.fillStyle = PINK; ctx.beginPath(); ctx.arc(X, Y, 3, 0, 6.283); ctx.fill(); }
    else if (kind === 'spark') { glow(X, Y, 22, PINK, 0.55); ctx.fillStyle = PINK; ctx.beginPath(); ctx.arc(X, Y, 6.5, 0, 6.283); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X, Y, 3, 0, 6.283); ctx.fill(); }
    else if (kind === 'trim') { glow(X, Y, 20, BLUE, 0.5); ctx.fillStyle = BLUE; [[-3.5, 2.5], [3.5, 2.5], [0, -3.5]].forEach(function (o) { ctx.beginPath(); ctx.arc(X + o[0], Y + o[1], 5, 0, 6.283); ctx.fill(); }); }
    else if (kind === 'gate') { ctx.fillStyle = '#141a2c'; rr(X - 11, Y - 11, 22, 22, 6); ctx.fill(); ctx.strokeStyle = rgba(GREEN, 0.6); ctx.lineWidth = 1.5; rr(X - 11, Y - 11, 22, 22, 6); ctx.stroke(); ctx.strokeStyle = rgba(GREEN, 0.8); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(X, Y - 2, 3.8, Math.PI, 0); ctx.stroke(); ctx.fillStyle = rgba(GREEN, 0.8); rr(X - 5.5, Y - 2, 11, 7.5, 2); ctx.fill(); }
    else if (kind === 'core') { glow(X, Y, 24, GREEN, 0.5); ctx.strokeStyle = GREEN; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X, Y, 9, S.t * 3, S.t * 3 + 4.4); ctx.stroke(); ctx.fillStyle = '#eaffc7'; ctx.beginPath(); ctx.arc(X, Y, 3.5, 0, 6.283); ctx.fill(); }
  }

  function wrapLines(str, maxW, size, weight) {
    ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT;
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawReadyCard() {
    var d = S.def, acc = d.accent, a = Math.min(1, S.modeT * 4);
    ctx.save(); ctx.globalAlpha = a;
    var cw = 306, x0 = (W - cw) / 2;
    var news = !S.respawn && d.news;
    var lines = news ? wrapLines(news.text, cw - 92, 13, 600) : [];
    var ch = S.respawn ? 150 : 140 + (news ? 34 + lines.length * 17 : 0);
    var h = S.snake[0];
    /* keep the card off the snake's row so the player sees where they start */
    var cyMid = TOP + (H - TOP) * 0.5, sy = h ? cy(h.y) : cyMid;
    var y0 = sy > cyMid ? TOP + 18 : H - ch - 18;
    if (sy > cyMid && y0 + ch > sy - 22) y0 = Math.max(TOP + 6, sy - 22 - ch);
    if (sy <= cyMid && y0 < sy + 22) y0 = Math.min(H - ch - 6, sy + 22);
    ctx.fillStyle = 'rgba(8,10,18,0.88)'; rr(x0, y0, cw, ch, 16); ctx.fill();
    ctx.strokeStyle = rgba(acc, 0.6); ctx.lineWidth = 1.5; rr(x0, y0, cw, ch, 16); ctx.stroke();
    var y = y0 + 24;
    if (S.respawn) {
      text('OUCH!', W / 2, y, 13, '#ff8aa0', 'center', 900); y += 28;
      text(S.hearts + (S.hearts === 1 ? ' heart left' : ' hearts left'), W / 2, y, 22, '#f5f7ff', 'center', 900); y += 26;
      text('Your berries still count: ' + S.eaten + ' of ' + d.goal, W / 2, y, 13, '#c9cee0', 'center', 600); y += 32;
    } else {
      text(S.stage > FINAL ? 'OVERTIME ' + (S.stage - FINAL) : d.final ? 'FINAL STAGE' : 'STAGE ' + (S.stage + 1), W / 2, y, 13, acc, 'center', 900); y += 27;
      text(d.name, W / 2, y, 24, '#f5f7ff', 'center', 900); y += 27;
      text('Eat ' + d.goal + ' berries, then reach the gate', W / 2, y, 14, '#c9cee0', 'center', 700); y += 20;
      if (news) {
        var by = y + 4, bh = 24 + lines.length * 17;
        ctx.fillStyle = rgba(acc, 0.13); rr(x0 + 14, by, cw - 28, bh, 10); ctx.fill();
        drawIcon(news.icon, x0 + 42, by + bh / 2);
        text((d.overtime || S.stage === 0 || d.final ? '' : 'NEW: ') + news.title, x0 + 70, by + 13, 13, acc, 'left', 900);
        for (var i = 0; i < lines.length; i++) text(lines[i], x0 + 70, by + 30 + i * 17, 13, '#e6e9f5', 'left', 600);
        y = by + bh + 22;
      } else y += 14;
    }
    var bl = 0.6 + 0.4 * Math.sin(S.t * 5);
    text('Swipe, tap or press an arrow to go', W / 2, y, 13, rgba(GREEN, bl), 'center', 800);
    ctx.restore();
  }

  function drawBanner() {
    var b = S.banner; if (!b) return;
    var age = 1 - b.life / b.max, a = Math.min(1, b.life * 3, age * 8);
    var sc = age < 0.1 ? 0.7 + age * 3 : 1;
    var Y = b.y || TOP + 50;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, Y); ctx.scale(sc, sc);
    ctx.font = '900 22px ' + FONT;
    var tw = ctx.measureText(b.str).width;
    if (b.sub) { ctx.font = '700 12px ' + FONT; tw = Math.max(tw, ctx.measureText(b.sub).width); }
    tw += 36;
    var bh = b.sub ? 54 : 38;
    ctx.fillStyle = 'rgba(8,10,18,0.8)'; rr(-tw / 2, -19, tw, bh, 12); ctx.fill();
    ctx.strokeStyle = rgba(b.color, 0.7); ctx.lineWidth = 1.5; rr(-tw / 2, -19, tw, bh, 12); ctx.stroke();
    text(b.str, 0, 0, 22, b.color, 'center', 900);
    if (b.sub) text(b.sub, 0, 22, 12, '#e6e9f5', 'center', 700);
    ctx.restore();
  }

  function drawFx() {
    var i, p;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.parts.length; i++) {
      p = S.parts[i]; ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.283); ctx.fill();
    }
    for (i = 0; i < S.rings.length; i++) {
      p = S.rings[i]; var t = 1 - p.life / p.max;
      ctx.globalAlpha = 1 - t; ctx.strokeStyle = p.color; ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - Math.pow(1 - t, 3)), 0, 6.283); ctx.stroke();
    }
    ctx.restore();
    for (i = 0; i < S.texts.length; i++) {
      p = S.texts[i];
      ctx.globalAlpha = Math.min(1, p.life / 0.35);
      ctx.font = '900 ' + p.size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(p.str, p.x, p.y);
      ctx.fillStyle = p.color; ctx.fillText(p.str, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawWarn() {
    /* the cell you are about to hit glows red, harder during the held beat */
    if (S.mode !== 'play' || !S.snake.length) return;
    var d = S.queue.length ? S.queue[0] : S.dir, h = S.snake[0], r = stepCell(h.x, h.y, d);
    var k = cellKind(r.x, r.y);
    if (k === 'open' || k === 'gate') return;
    var X = Math.max(4, Math.min(W - 4, cx(r.x))), Y = Math.max(TOP + 4, Math.min(H - 4, cy(r.y)));
    var a = S.graceUsed ? 0.6 + 0.3 * Math.sin(S.t * 30) : 0.3;
    glow(X, Y, S.graceUsed ? 28 : 18, '#ff3355', a);
  }

  var R = 1;
  function render() {
    ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.globalAlpha = 1;
    var p = S.mode === 'play' ? Math.min(1, S.acc / S.interval) : 1;
    if (S.mode === 'play' && S.graceUsed) p = 1;
    ctx.save();
    if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    drawBoard();
    drawStones();
    drawGate();
    drawPortals();
    drawItems();
    drawSparks();
    drawWarn();
    drawSnake(p);
    drawFx();
    ctx.restore();
    drawHud();
    if (S.flash > 0) { ctx.globalAlpha = S.flash; ctx.fillStyle = S.flashC; ctx.fillRect(0, TOP, W, H - TOP); ctx.globalAlpha = 1; }
    if (S.mode === 'ready' && !S.paused) drawReadyCard();
    drawBanner();
    if (S.mode === 'title' || S.mode === 'over') { ctx.fillStyle = 'rgba(5,7,15,0.35)'; ctx.fillRect(0, TOP, W, H - TOP); }
  }

  /* ---------- size: crisp on any screen; fits in fullscreen ---------- */
  function isFs() {
    return document.fullscreenElement === stageEl || document.webkitFullscreenElement === stageEl || (stageEl && stageEl.classList.contains('is-pseudo-fs'));
  }
  function resize() {
    var sw = (stageEl && stageEl.clientWidth) || W;
    var dpr = window.devicePixelRatio || 1;
    var cssW = sw;
    /* fit the board's height: the whole screen in fullscreen, most of the window otherwise */
    var sh = isFs() ? ((stageEl && stageEl.clientHeight) || window.innerHeight || H) : Math.max(420, (window.innerHeight || H) * 0.86);
    cssW = Math.floor(Math.min(sw, sh * W / H));
    if (cssW < sw) { canvas.style.width = cssW + 'px'; canvas.style.margin = '0 auto'; }
    else { canvas.style.width = ''; canvas.style.margin = ''; }
    R = Math.max(1, Math.min(3, cssW * dpr / W));
    var cw = Math.round(W * R), ch = Math.round(H * R);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    render();
  }
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', function () { setTimeout(resize, 30); });
  document.addEventListener('webkitfullscreenchange', function () { setTimeout(resize, 30); });
  if (window.MutationObserver && stageEl) new MutationObserver(function () { resize(); }).observe(stageEl, { attributes: true, attributeFilter: ['class'] });

  /* ---------- loop ---------- */
  var last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    var dt = Math.min(0.1, Math.max(0, (ts - last) / 1000));
    last = ts;
    if (!S.paused) update(dt);
    render();
  }

  /* ---------- pause ---------- */
  function pauseGame() {
    if (!S.started || S.mode === 'over' || S.mode === 'title' || S.paused) return;
    S.paused = true;
    pauseOverlay.classList.remove('hidden');
  }
  function resumeGame() {
    if (!S.paused) return;
    S.paused = false;
    pauseOverlay.classList.add('hidden');
  }
  pauseBtn.addEventListener('click', pauseGame);
  resumeBtn.addEventListener('click', resumeGame);
  pauseRestartBtn.addEventListener('click', startRun);
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseGame(); });
  window.addEventListener('blur', function () { if (S.mode === 'play') pauseGame(); });

  /* ---------- keys ---------- */
  var KEYDIR = { ArrowUp: [0, -1], KeyW: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], d: [1, 0], D: [1, 0] };
  document.addEventListener('keydown', function (e) {
    var k = e.key, c = e.code;
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (k === 'p' || k === 'P' || k === 'Escape' || c === 'KeyP') { if (S.paused) resumeGame(); else pauseGame(); e.preventDefault(); return; }
    var dd = KEYDIR[k] || KEYDIR[c];
    if (dd) { press(dd[0], dd[1]); e.preventDefault(); return; }
    if (k === ' ' || k === 'Enter' || c === 'Space' || c === 'Enter' || k === 'Space') {
      if ((tag === 'BUTTON' || tag === 'A') && !e.target.closest('.dpad, .overlay.hidden')) return; /* a focused, visible button does its own thing */
      if (S.paused) return;
      goStraight(); e.preventDefault();
    }
  });

  /* ---------- on-screen pad: acts on press, not on release ---------- */
  var padBtns = document.querySelectorAll('[data-dir]');
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  for (var b = 0; b < padBtns.length; b++) {
    (function (btn) {
      var d = DIRS[btn.getAttribute('data-dir')], lastDown = -1e9;
      if (!d) return;
      btn.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button) return;
        lastDown = performance.now(); press(d[0], d[1]);
      });
      btn.addEventListener('click', function () {
        if (performance.now() - lastDown < 700) return;
        press(d[0], d[1]);
      });
    })(padBtns[b]);
  }

  /* ---------- swipe anywhere on the board, or tap toward a side ---------- */
  var sw = null;
  function overlayTarget(e) {
    var t = e.target;
    if (!t || !t.closest) return false;
    if (t.closest('button, a')) return true;
    var ov = t.closest('.overlay');
    return !!(ov && !ov.classList.contains('hidden'));
  }
  function toWorld(e) {
    var r = canvas.getBoundingClientRect();
    var w = r.width || (stageEl && stageEl.clientWidth) || W;
    var k = W / w;
    return { x: (e.clientX - (r.left || 0)) * k, y: (e.clientY - (r.top || 0)) * k };
  }
  function swipeDir(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) return [dx > 0 ? 1 : -1, 0];
    return [0, dy > 0 ? 1 : -1];
  }
  stageEl.addEventListener('pointerdown', function (e) {
    if (overlayTarget(e)) return;
    if (e.pointerType === 'mouse' && e.button) return;
    sw = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    if (e.pointerType !== 'mouse' && e.cancelable) e.preventDefault();
  });
  stageEl.addEventListener('pointermove', function (e) {
    if (!sw || e.pointerId !== sw.id) return;
    var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= 20) {
      var d = swipeDir(dx, dy);
      press(d[0], d[1]);
      sw.moved = true; sw.x = e.clientX; sw.y = e.clientY; /* keep dragging to chain turns */
    }
  });
  function endPointer(e) {
    if (!sw || e.pointerId !== sw.id) return;
    var s = sw; sw = null;
    if (e.type === 'pointercancel') return;
    var tdx = e.clientX - s.sx, tdy = e.clientY - s.sy, dist = Math.max(Math.abs(tdx), Math.abs(tdy));
    if (!s.moved && dist >= 12) { var d = swipeDir(tdx, tdy); press(d[0], d[1]); return; }
    if (s.moved || dist >= 12) return;
    /* a tap turns toward the side of the head you tapped */
    if (S.mode !== 'play' && S.mode !== 'ready') return;
    var w = toWorld(e), h = S.snake[0];
    if (!h) return;
    var ox = w.x - cx(h.x), oy = w.y - cy(h.y), l = lastDir();
    if (l.x !== 0) { if (Math.abs(oy) > CELL * 0.7) { press(0, oy > 0 ? 1 : -1); return; } }
    else if (Math.abs(ox) > CELL * 0.7) { press(ox > 0 ? 1 : -1, 0); return; }
    if (S.mode === 'ready') goStraight();
  }
  stageEl.addEventListener('pointerup', endPointer);
  stageEl.addEventListener('pointercancel', endPointer);

  startBtn.addEventListener('click', startRun);
  restartBtn.addEventListener('click', startRun);

  if (/[?&]debug\b/.test(location.search)) window.__snake = function () {
    return { S: S, COLS: COLS, ROWS: ROWS, CELL: CELL, TOP: TOP, W: W, H: H, cellKind: cellKind, stepCell: stepCell, staticOpen: staticOpen, stageDef: stageDef, STAGES: STAGES, buildStage: buildStage, render: render, placeFood: placeFood, placeStar: placeStar };
  };

  buildStage(0);
  S.mode = 'title';
  paintHud();
  resize();
  requestAnimationFrame(frame);
})();
