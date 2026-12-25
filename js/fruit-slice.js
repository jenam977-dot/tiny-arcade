/* Fruit Slice: a night-orchard run of eight stages with a final boss, then an
   endless encore. Swipe to cut; every stage has one goal shown at the top;
   each stage brings one new thing, introduced on its own with a callout.
   Own loop (not a kit game). Best score key: tinyarcade_fruit_best. */
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var scoreEl = document.getElementById('score');
  var livesEl = document.getElementById('lives');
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
  var BEST_KEY = 'tinyarcade_fruit_best';
  var DEBUG = /[?&]debug\b/.test(location.search);
  var NODRAW = DEBUG && /[?&]nodraw\b/.test(location.search); /* test bots only */
  var W = 400, H = 580, U = 1, DPR = 1;
  var best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}
  var globalBest = null;
  if (window.TinyArcadeScores) {
    window.TinyArcadeScores.fetchBest('fruit-slice', function (b) {
      globalBest = b;
      if (b !== null && finalGlobalBest) finalGlobalBest.textContent = b;
    });
  }
  bestEl.textContent = best;

  var TA = window.TA;
  function sfx(name, p) { if (TA) TA.sfx(name, p); }
  function tone(o) { if (TA) TA.tone(o); }
  function buzz(ms) { if (TA) TA.buzz(ms); }
  if (TA) TA.bindMuteButton(document.getElementById('muteBtn'));

  function rand(a, b) { return a + Math.random() * (b - a); }
  function irand(a, b) { return Math.floor(rand(a, b + 1)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function pick(w) { var k, tot = 0; for (k in w) tot += w[k]; var r = Math.random() * tot; for (k in w) { r -= w[k]; if (r <= 0) return k; } return k; }

  /* ---------- palette + zones ---------- */
  var C = { bg: '#080A12', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#FF5A6E' };
  var ZONES = [
    { top: '#24124a', mid: '#130d2c', low: '#080A12', hill: '#1d143e', tree: '#0d0a1e', moon: '#F472B6', star: '#c9b8ff', fly: '#FFD166' },
    { top: '#0e1f4a', mid: '#0a1430', low: '#080A12', hill: '#122448', tree: '#070d20', moon: '#4D8DFF', star: '#a9c8ff', fly: '#F472B6' },
    { top: '#3a1a3a', mid: '#1c0f26', low: '#0a0812', hill: '#2c1832', tree: '#120a18', moon: '#FFD166', star: '#ffe2a8', fly: '#FFD166' },
    { top: '#06303a', mid: '#071a26', low: '#060a10', hill: '#0c2c36', tree: '#05121a', moon: '#35D9F2', star: '#b8f4ff', fly: '#A3E635' },
    { top: '#1c2350', mid: '#0f1330', low: '#080A12', hill: '#1c2248', tree: '#0a0d22', moon: '#eef2ff', star: '#ffffff', fly: '#35D9F2' }
  ];

  /* ---------- the stages ---------- */
  var STAGES = [
    { name: 'Orchard Gate', zone: 0, goal: { t: 'slice', n: 8 }, types: { plum: 1 }, vol: [1, 1], gap: [1.05, 1.45], T: 1.75, maxLive: 2, intro: 'plum' },
    { name: 'Low Branches', zone: 0, goal: { t: 'slice', n: 14 }, types: { plum: 0.6, twin: 0.4 }, vol: [1, 2], gap: [1.0, 1.4], T: 1.6, maxLive: 3, intro: 'twin' },
    { name: 'Thorn Row', zone: 1, goal: { t: 'slice', n: 16 }, types: { plum: 0.6, twin: 0.4 }, vol: [1, 2], gap: [0.95, 1.3], T: 1.5, maxLive: 3, mine: 0.4, intro: 'mine' },
    { name: 'Double Cut', zone: 1, goal: { t: 'combo', n: 3 }, types: { plum: 0.7, twin: 0.3 }, vol: [1, 2], gap: [1.0, 1.35], T: 1.45, maxLive: 4, mine: 0.25, pairs: 0.75, intro: 'combo' },
    { name: 'Gold Hour', zone: 2, goal: { t: 'slice', n: 18 }, types: { plum: 0.6, twin: 0.4 }, vol: [1, 2], gap: [0.9, 1.25], T: 1.36, maxLive: 4, mine: 0.35, pairs: 0.25, gold: [5, 8], intro: 'gold' },
    { name: 'Heavy Branch', zone: 2, goal: { t: 'slice', n: 18 }, types: { plum: 0.5, twin: 0.25, melon: 0.25 }, vol: [1, 2], gap: [0.9, 1.25], T: 1.33, maxLive: 4, mine: 0.4, pairs: 0.25, gold: [8, 12], intro: 'melon' },
    { name: 'Thorn Storm', zone: 3, goal: { t: 'waves', n: 3 }, types: { plum: 0.6, twin: 0.25, melon: 0.15 }, vol: [1, 1], gap: [1.1, 1.5], T: 1.33, maxLive: 3, mine: 0.2, intro: 'frost' },
    { name: 'Moon Melon', zone: 4, goal: { t: 'boss', n: 12 }, T: 1.33, intro: 'boss', boss: true }
  ];
  function encoreStage(k) {
    return {
      name: ['Midnight Rush', 'Thorn Tide', 'Gold Rain', 'Storm Harvest'][(k - 1) % 4] + (k > 4 ? ' ' + (Math.floor((k - 1) / 4) + 1) : ''), zone: (k - 1) % 4, encore: k,
      goal: { t: 'slice', n: 20 + 4 * k },
      types: { plum: 0.45, twin: 0.25, melon: 0.18, frost: 0.06 },
      vol: [1, Math.min(4, 2 + (k >> 1))], gap: [Math.max(0.45, 0.85 * Math.pow(0.9, k)), Math.max(0.7, 1.15 * Math.pow(0.9, k))],
      T: Math.max(0.98, 1.3 * Math.pow(0.95, k)), maxLive: Math.min(7, 4 + k), mine: Math.min(0.7, 0.4 + 0.06 * k), pairs: 0.3,
      gold: [7, 11], waveEvery: k >= 2 ? [12, 18] : null
    };
  }
  var INTRO = {
    plum: { title: 'GLOW PLUM', text: 'Swipe through it. Don\'t let it drop.', color: C.violet },
    twin: { title: 'TWIN BERRY', text: 'Splits in two. Cut both halves for more.', color: C.cyan },
    mine: { title: 'THORN MINE', text: 'Never touch it. It costs a heart.', color: C.pink },
    combo: { title: 'COMBO CUT', text: 'Slice 2 or more in one swipe.', color: C.pink },
    gold: { title: 'SUN FIG  +100', text: 'Optional! Mines guard it: cut through the gap.', color: C.gold },
    melon: { title: 'BOULDER MELON', text: 'Takes 3 cuts. Each cut bumps it up.', color: C.green },
    frost: { title: 'FROST PEAR', text: 'Cut it to slow time. Mine waves are coming.', color: C.cyan },
    boss: { title: 'MOON MELON', text: 'Cut it 12 times. Mind the mines.', color: '#dfe6ff' }
  };
  var PENALTY = { plum: 1, twin: 1, melon: 1, frost: 1 };
  var POINTS = { plum: 10, twin: 10, berry: 10, frost: 10, melon: 30, gold: 100 };
  var BANNER_T = 1.5, CLEAR_T = 1.9;

  /* ---------- run state ---------- */
  var S = null;
  var running = false, paused = false, last = 0, uid = 1;
  var trail = [], stroke = null, kb = { x: 0, y: 0, on: false, dx: 0, dy: 0 };
  var parts = [], pops = [], rings = [], marks = [];
  var flashA = 0, flashC = '#fff', shakeT = 0, shakeM = 0, idleT = 0;

  function newRun() {
    return {
      t: 0, stageIx: 0, def: null, goal: 0, objs: [], halves: [], queue: [],
      score: 0, hearts: 3, maxHearts: 3, phase: 'banner', phaseT: 0,
      spawnT: 0, goldT: 0, waveT: 0, frostT: 0, slow: 0, grace: 0, inv: 0, stop: 0, dieT: 0,
      callout: null, introDone: false, waveId: 0, wavesLive: {}, bossBeaten: false, boss: null,
      zone: 0, zoneFrom: 0, zoneMix: 1, g: 900, hold: null, clearText: null,
      stats: { sliced: 0, combos: 0, bestCombo: 0, golds: 0, missed: 0, mines: 0, rerolls: 0, dropped: 0, maxStage: 1 }
    };
  }

  /* ---------- sizing: tall on a phone held upright, wide on a computer ---------- */
  var bgCache = {};
  function resize() {
    var wrap = canvas.parentElement;
    var fs = document.fullscreenElement === wrap || document.webkitFullscreenElement === wrap || wrap.classList.contains('is-pseudo-fs');
    var ow = W, oh = H, ou = U;
    W = wrap.clientWidth || window.innerWidth || 400;
    if (fs) H = wrap.clientHeight || window.innerHeight;
    else if (W < 640) H = Math.round(clamp(Math.min(W * 1.45, (window.innerHeight || 800) - 210), 420, 680));
    else H = Math.round(clamp(W * 0.64, 380, 560));
    U = clamp(Math.min(W / 400, H / 580), 0.72, 1.3);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgCache = {}; attract.length = 0;
    if (S && (ow !== W || oh !== H)) {
      var sx = W / ow, sy = H / oh, su = U / ou;
      S.g *= sy;
      var fix = function (o) { o.x *= sx; o.y *= sy; o.vx *= sx; o.vy *= sy; o.g *= sy; o.r *= su; if (o.orbitR) o.orbitR *= su; };
      S.objs.forEach(fix);
      S.queue.forEach(function (q) { fix(q.o); if (q.extra) q.extra.forEach(fix); });
    }
  }
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', function () { requestAnimationFrame(resize); });
  document.addEventListener('webkitfullscreenchange', function () { requestAnimationFrame(resize); });

  /* ---------- objects ---------- */
  var RADIUS = { plum: 29, twin: 33, berry: 21, mine: 22, melon: 40, gold: 24, frost: 28, guard: 17, boss: 66 };
  function isHaz(o) { return (o.kind === 'mine' || o.kind === 'guard') && !o.dud; }
  function mk(kind) {
    var o = { id: uid++, kind: kind, x: 0, y: 0, vx: 0, vy: 0, g: S.g, r: RADIUS[kind] * U, rot: rand(0, 6.28), vr: rand(-1.6, 1.6), hp: 1, maxHp: 1, lastHit: -9, age: 0, clearT: 0, bonus: false, dud: false, wob: 0, armed: 0 };
    if (kind === 'melon') { o.hp = o.maxHp = 3; o.vr *= 0.5; }
    if (kind === 'mine') o.vr *= 0.6;
    if (kind === 'boss') { o.hp = o.maxHp = 12; o.vr = 0; o.rot = 0; }
    return o;
  }
  /* Launch from below the screen so the object tops out at apexY. */
  function ballistic(o, x0, x1, apexY, gScale) {
    o.g = S.g * (gScale || 1);
    o.x = x0; o.y = H + o.r + 6;
    var h = Math.max(60 * U, o.y - apexY);
    o.vy = -Math.sqrt(2 * o.g * h);
    var tTot = 2 * Math.sqrt(2 * h / o.g) + (o.r * 2 + 12) / -o.vy;
    o.vx = (x1 - x0) / tTot;
    return o;
  }
  function addGuards(o, n, R, spin) {
    var gs = [];
    for (var i = 0; i < n; i++) {
      var gd = mk('guard');
      gd.parent = o; gd.orbitR = R; gd.ang = i * Math.PI * 2 / n; gd.spin = spin;
      gd.x = o.x + Math.cos(gd.ang) * R; gd.y = o.y + Math.sin(gd.ang) * R;
      gs.push(gd);
    }
    return gs;
  }
  function liveCount() {
    var n = 0, i;
    for (i = 0; i < S.objs.length; i++) if (PENALTY[S.objs[i].kind] && !S.objs[i].bonus) n++;
    for (i = 0; i < S.queue.length; i++) if (PENALTY[S.queue[i].o.kind]) n++;
    return n;
  }
  function hasKind(k) {
    var i;
    for (i = 0; i < S.objs.length; i++) if (S.objs[i].kind === k) return true;
    for (i = 0; i < S.queue.length; i++) if (S.queue[i].o.kind === k) return true;
    return false;
  }

  /* ---------- fairness: every fruit that costs a heart gets a clear moment ----------
     Predict where everything will be. A fruit is fair if, for at least 0.3 s,
     it is on screen and no mine is within (both radii + a blade's width).
     A volley that fails is re-rolled; a mine that cannot be placed is dropped. */
  function predict(o, delay, tau) {
    if (tau < delay) return null;
    var s = tau - delay;
    if (o.kind === 'guard') {
      var p = predict(o.parent, o.parent._d || 0, tau);
      if (!p) return null;
      var a = o.ang + o.spin * s;
      return { x: p.x + Math.cos(a) * o.orbitR, y: p.y + Math.sin(a) * o.orbitR };
    }
    if (o.kind === 'boss' || o.hover) return { x: o.x, y: o.y };
    return { x: o.x + o.vx * s, y: o.y + o.vy * s + 0.5 * o.g * s * s };
  }
  function fairVolley(items) {
    var hz = [], fr = [], i, j, k;
    function add(o, d, isNew) {
      o._d = d;
      if (isHaz(o)) hz.push({ o: o, d: d });
      else if (PENALTY[o.kind] && !o.bonus && (isNew || o.clearT < 0.35)) fr.push({ o: o, d: d });
    }
    function addAll(o, extra, d, isNew) { add(o, d, isNew); if (extra) for (var e = 0; e < extra.length; e++) add(extra[e], d, isNew); }
    for (i = 0; i < S.objs.length; i++) add(S.objs[i], 0, false);
    for (i = 0; i < S.queue.length; i++) addAll(S.queue[i].o, S.queue[i].extra, Math.max(0, S.queue[i].at - S.t), true);
    for (i = 0; i < items.length; i++) addAll(items[i].o, items[i].extra, items[i].d, true);
    if (!hz.length) return true;
    var dt = 1 / 30, span = 0.4, m = 26 * U;
    for (i = 0; i < fr.length; i++) {
      var f = fr[i], run = 0, ok = false;
      for (k = 0; k < 150 && !ok; k++) {
        var tau = k * dt, p = predict(f.o, f.d, tau);
        if (!p) continue;
        var clear = p.y < H - f.o.r * 0.6 && p.y > f.o.r + 30 * U && p.x > f.o.r * 0.5 && p.x < W - f.o.r * 0.5;
        for (j = 0; j < hz.length && clear; j++) {
          var q = predict(hz[j].o, hz[j].d, tau);
          if (q && Math.hypot(q.x - p.x, q.y - p.y) < f.o.r + hz[j].o.r + m) clear = false;
        }
        run = clear ? run + dt : 0;
        if (run >= span - 1e-6) ok = true;
        if (k > 5 && p.y > H + f.o.r + 20 && (f.o.vy + f.o.g * (tau - f.d)) > 0) break;
      }
      if (!ok) return false;
    }
    return true;
  }

  /* ---------- volleys ---------- */
  function apex() { return rand(H * 0.16 + 40 * U, H * 0.46); }
  function lane(lo, hi) { return rand(W * lo, W * hi); }
  function fruitKind(def) { return pick(def.types); }
  function queueItems(items) {
    for (var i = 0; i < items.length; i++) S.queue.push({ at: S.t + items[i].d, o: items[i].o, extra: items[i].extra });
  }
  /* Queue a volley only if it is fair; re-roll positions, then drop the mines, then skip. */
  function launchFair(makeFruits, mineCount) {
    for (var tries = 0; tries < 12; tries++) {
      var fruits = makeFruits(), items = fruits.slice(), mines = tries < 8 ? mineCount : 0;
      for (var m = 0; m < mines; m++) items.push(mineItem());
      if (fairVolley(items)) { if (mines < mineCount) S.stats.dropped++; queueItems(items); return true; }
      S.stats.rerolls++;
    }
    S.stats.dropped++;
    return false;
  }
  function single(kind, d, x0) {
    var o = mk(kind);
    x0 = x0 == null ? lane(0.14, 0.86) : x0;
    var x1 = clamp(x0 + rand(-0.3, 0.3) * W, W * 0.12, W * 0.88);
    ballistic(o, x0, x1, apex());
    return { o: o, d: d || 0 };
  }
  function mineItem(d) {
    var o = mk('mine'), x0 = lane(0.12, 0.88);
    ballistic(o, x0, clamp(x0 + rand(-0.25, 0.25) * W, W * 0.12, W * 0.88), apex());
    return { o: o, d: d == null ? rand(0, 0.6) : d };
  }
  function pairItems(def, d) {
    var a = mk(fruitKind(def)), b = mk(fruitKind(def));
    var x0 = lane(0.25, 0.75), drift = rand(-0.18, 0.18) * W, ap = apex();
    var sep = (a.r + b.r) * 1.05 + 8 * U;
    if (Math.random() < 0.5) {
      ballistic(a, x0 - sep / 2, x0 - sep / 2 + drift, ap);
      ballistic(b, x0 + sep / 2, x0 + sep / 2 + drift, ap);
      return [{ o: a, d: d }, { o: b, d: d }];
    }
    ballistic(a, x0, x0 + drift, ap);
    ballistic(b, x0, x0 + drift, ap + sep);
    return [{ o: a, d: d }, { o: b, d: d + sep / -a.vy }];
  }
  function goldItems() {
    var o = mk('gold'), x0 = lane(0.3, 0.7);
    ballistic(o, x0, clamp(x0 + rand(-0.2, 0.2) * W, W * 0.25, W * 0.75), rand(H * 0.2 + 40 * U, H * 0.34), 0.72);
    var gs = addGuards(o, 2, 64 * U, rand(2.0, 2.5) * (Math.random() < 0.5 ? -1 : 1));
    return [{ o: o, d: 0, extra: gs }];
  }
  function waveItems(mines) {
    /* A curtain of mines rising together, with fruit in the gaps a moment later. */
    S.waveId++;
    var id = S.waveId, items = [], i;
    var ap = rand(H * 0.3, H * 0.42);
    for (i = 0; i < mines; i++) {
      var o = mk('mine'), x = W * (0.14 + 0.72 * i / (mines - 1)) + rand(-10, 10) * U;
      ballistic(o, x, x + rand(-8, 8) * U, ap);
      o.wave = id; items.push({ o: o, d: 0 });
    }
    for (i = 0; i < mines - 1; i++) {
      var f = mk(Math.random() < 0.75 ? 'plum' : 'twin'), fx = W * (0.14 + 0.72 * (i + 0.5) / (mines - 1));
      ballistic(f, fx, fx + rand(-6, 6) * U, ap + rand(-0.12, 0.12) * H);
      f.wave = id; items.push({ o: f, d: 0.5 + i * 0.25 });
    }
    return { id: id, items: items };
  }
  function spawnVolley() {
    var def = S.def, n = irand(def.vol[0], def.vol[1]), i, kinds = [];
    var asPair = def.pairs && Math.random() < def.pairs;
    for (i = 0; i < n; i++) {
      var k = fruitKind(def);
      if (k === 'frost' && (hasKind('frost') || S.t < S.frostT || kinds.indexOf('frost') >= 0)) k = 'plum';
      kinds.push(k);
    }
    if (kinds.indexOf('frost') >= 0) S.frostT = S.t + 8;
    var make = function () {
      var fruits = [], used = [];
      if (asPair) {
        fruits = pairItems(def, 0);
        for (i = 2; i < n; i++) fruits.push(single(kinds[i], 0.35 * i));
        return fruits;
      }
      for (i = 0; i < n; i++) {
        var x0 = lane(0.14, 0.86), tries = 0;
        while (tries++ < 6 && used.some(function (u) { return Math.abs(u - x0) < W * 0.18; })) x0 = lane(0.14, 0.86);
        used.push(x0);
        fruits.push(single(kinds[i], i * rand(0.2, 0.45), x0));
      }
      return fruits;
    };
    var mines = 0;
    if (def.mine && Math.random() < def.mine) mines = 1;
    if (def.encore && def.encore >= 3 && Math.random() < 0.3) mines++;
    if (!launchFair(make, mines)) S.spawnT = 0.3;
  }

  /* ---------- stage flow ---------- */
  function stageDef(ix) { return ix < STAGES.length ? STAGES[ix] : encoreStage(ix - STAGES.length + 1); }
  function enterStage(ix) {
    S.stageIx = ix; S.def = stageDef(ix); S.goal = 0;
    S.stats.maxStage = Math.max(S.stats.maxStage, ix + 1);
    S.g = 2 * (H * 0.62) / (S.def.T * S.def.T);
    if (S.def.zone !== S.zone) { S.zoneFrom = S.zone; S.zone = S.def.zone; S.zoneMix = 0; }
    S.phase = 'banner'; S.phaseT = 0; S.introDone = !S.def.intro; S.callout = null;
    S.spawnT = 0.4; S.goldT = S.def.gold ? rand(S.def.gold[0], S.def.gold[1]) * 0.6 : 0;
    S.waveT = S.def.goal.t === 'waves' ? 3.2 : (S.def.waveEvery ? rand(S.def.waveEvery[0], S.def.waveEvery[1]) : 0);
    S.wavesLive = {};
    tone({ f: 330, f2: 660, d: 0.18, type: 'triangle', v: 0.14 });
    tone({ f: 495, f2: 990, d: 0.22, type: 'triangle', v: 0.1, at: 0.12 });
  }
  function startIntro() {
    var k = S.def.intro;
    S.introDone = true;
    S.callout = { kind: k, t: 0, life: 3.4 };
    sfx('power');
    S.phase = 'play';
    if (k === 'plum') {
      var o = mk('plum');
      o.x = W / 2; o.y = H * 0.5; o.hover = true; o.g = 0;
      S.objs.push(o); S.hold = o; S.phase = 'hold';
    } else if (k === 'twin') { queueItems([single('twin', 0.3, W * 0.5)]); S.spawnT = 1.8; }
    else if (k === 'mine') {
      var lone = mineItem(0.2); ballistic(lone.o, W * 0.5, W * 0.5, H * 0.3);
      queueItems([lone, single('plum', 1.4, W * 0.2), single('plum', 1.7, W * 0.8)]);
      S.spawnT = 2.8;
    } else if (k === 'combo') { queueItems(pairItems(S.def, 0.4)); S.spawnT = 2.2; }
    else if (k === 'gold') { queueGold(0.3); S.spawnT = 2.4; S.goldT = rand(S.def.gold[0], S.def.gold[1]); }
    else if (k === 'melon') { queueItems([single('melon', 0.3, W * 0.5)]); S.spawnT = 2.4; }
    else if (k === 'frost') { queueItems([single('frost', 0.3, W * 0.5)]); S.frostT = S.t + 6; S.spawnT = 2.0; }
    else if (k === 'boss') spawnBoss();
  }
  function queueGold(d) {
    for (var tries = 0; tries < 6; tries++) {
      var items = goldItems();
      items[0].d = d || 0;
      if (fairVolley(items)) { queueItems(items); return; }
      S.stats.rerolls++;
    }
  }
  function goalMet() { return S.goal >= S.def.goal.n; }
  function stageClear() {
    S.phase = 'clear'; S.phaseT = 0;
    for (var i = S.objs.length - 1; i >= 0; i--) {
      var o = S.objs[i];
      if (o.kind === 'mine' || o.kind === 'guard') { fizzle(o); S.objs.splice(i, 1); }
      else o.bonus = true;
    }
    S.queue = S.queue.filter(function (q) { return q.o.kind !== 'mine'; });
    S.queue.forEach(function (q) { q.o.bonus = true; q.extra = null; });
    S.wavesLive = {};
    var bonus = 20 * (S.stageIx + 1) + 20 * S.hearts;
    addScore(bonus);
    var healed = S.hearts < S.maxHearts;
    if (healed) S.hearts++;
    S.clearText = { bonus: bonus, healed: healed };
    sfx('win');
    flash(C.gold, 0.12);
    burst(W / 2, H * 0.42, C.gold, 26, 380 * U, 4, 0.9);
    updateHud();
  }

  /* ---------- the boss ---------- */
  function spawnBoss() {
    var b = mk('boss');
    b.x = W / 2; b.y = H + b.r; b.enter = 0; b.tossT = 2.4; b.shieldT = 0; b.nextShield = 3; b.phase0 = rand(0, 6);
    b.g = 0;
    S.objs.push(b); S.boss = b;
    tone({ f: 110, f2: 220, d: 0.8, type: 'sine', v: 0.2 });
  }
  function updateBoss(b, dt) {
    if (b.enter < 1) {
      b.enter = Math.min(1, b.enter + dt / 1.6);
      b.y = H + b.r - (H + b.r - H * 0.34) * ease(b.enter);
      return;
    }
    var span = Math.max(0, W / 2 - b.r - 30 * U) * 0.8;
    b.x = W / 2 + Math.sin(b.age * 0.6 + b.phase0) * span;
    b.y = H * 0.34 + Math.sin(b.age * 1.3) * 16 * U;
    if (b.shieldT > 0) {
      b.shieldT -= dt;
      if (b.shieldT <= 0) {
        for (var i = S.objs.length - 1; i >= 0; i--) if (S.objs[i].parent === b) { fizzle(S.objs[i]); S.objs.splice(i, 1); }
        tone({ f: 700, f2: 300, d: 0.2, type: 'sine', v: 0.12 });
      }
    }
    b.tossT -= dt;
    if (b.tossT <= 0 && liveCount() < 3) {
      b.tossT = rand(1.7, 2.5) - (12 - b.hp) * 0.05;
      bossToss(b);
    }
  }
  function bossToss(b) {
    var n = b.hp > 6 ? 1 : 2, kinds = [Math.random() < 0.7 ? 'plum' : 'twin', Math.random() < 0.7 ? 'plum' : 'twin'];
    launchFair(function () {
      var items = [];
      for (var i = 0; i < n; i++) {
        var o = mk(kinds[i]);
        ballistic(o, lane(0.14, 0.86), lane(0.14, 0.86), apex());
        items.push({ o: o, d: i * 0.4 });
      }
      return items;
    }, Math.random() < 0.55 ? 1 : 0);
    b.wob = 0.6;
    tone({ f: 180, f2: 90, d: 0.2, type: 'sine', v: 0.14 });
  }
  function hitBoss(b, ang) {
    if (S.t - b.lastHit < 0.22 || b.enter < 1) return;
    b.lastHit = S.t; b.hp--; b.wob = 1;
    S.goal = b.maxHp - b.hp;
    addScore(20);
    sfx('hit'); tone({ f: 120, f2: 60, d: 0.16, type: 'sine', v: 0.3 });
    hitstop(0.05); shake(5, 0.15);
    spray(b.x, b.y, '#e8ecff', 14, ang + Math.PI / 2, 2.4, 380 * U);
    spray(b.x, b.y, C.cyan, 10, ang - Math.PI / 2, 2.4, 300 * U);
    rings.push({ slash: true, x: b.x, y: b.y, ang: ang, len: b.r * 2.4, color: '#fff', life: 0.22, max: 0.22 });
    pop(b.x, b.y - b.r - 22 * U, '+20', '#e8ecff', 18);
    if (b.hp <= 0) { beatBoss(b); return; }
    if (b.maxHp - b.hp >= b.nextShield && b.shieldT <= 0) {
      b.nextShield += 4;
      b.shieldT = 3.4;
      var gs = addGuards(b, 3, b.r + 36 * U, 1.7 * (Math.random() < 0.5 ? -1 : 1));
      gs.forEach(function (gd) { gd.armed = 0.6; S.objs.push(gd); });
      pop(b.x, Math.min(H - 40 * U, b.y + b.r + 60 * U), 'SHIELD! Cut between the mines', C.pink, 15);
      sfx('power');
    }
  }
  function beatBoss(b) {
    var i;
    for (i = S.objs.length - 1; i >= 0; i--) { var o = S.objs[i]; if (o.kind === 'mine' || o.kind === 'guard') { fizzle(o); S.objs.splice(i, 1); } }
    S.objs.splice(S.objs.indexOf(b), 1);
    S.boss = null; S.bossBeaten = true;
    addScore(500);
    for (i = 0; i < 4; i++) burst(b.x + rand(-30, 30) * U, b.y + rand(-30, 30) * U, i % 2 ? C.cyan : '#e8ecff', 30, 520 * U, 5, 1.2);
    ring(b.x, b.y, '#ffffff', b.r * 3, 0.8);
    flash('#ffffff', 0.5); shake(12, 0.5); hitstop(0.18);
    sfx('boom'); setTimeout(function () { sfx('win'); }, 220);
    pop(W / 2, H * 0.3, 'HARVESTED  +500', C.gold, 26);
    S.hearts = S.maxHearts; updateHud();
    S.goal = S.def.goal.n;
  }

  /* ---------- cutting ---------- */
  function segDist(x1, y1, x2, y2, px, py) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function cutSegment(x1, y1, x2, y2) {
    if (!S || S.phase === 'dying') return;
    var ang = Math.atan2(y2 - y1, x2 - x1), i;
    /* a forgiving blade: wider early on, never wider for mines */
    var pad = (S.stageIx < 2 ? 16 : S.stageIx < 4 ? 12 : 9) * U;
    for (i = S.objs.length - 1; i >= 0; i--) {
      var o = S.objs[i];
      if (!o || o.dead) continue;
      var d = segDist(x1, y1, x2, y2, o.x, o.y);
      if (o.kind === 'mine' || o.kind === 'guard') {
        /* a mine still rising out of the bottom edge can't be hit yet */
        if (o.dud || o.armed > 0 || S.inv > 0 || o.y > H - o.r * 0.3) continue;
        if (d < o.r * 0.78) { mineHit(o); return; }
        continue;
      }
      if (o.kind === 'boss') { if (d < o.r * 0.92) hitBoss(o, ang); continue; }
      if (d < o.r + pad) cutFruit(o, ang);
    }
  }
  function cutFruit(o, ang) {
    if (o.kind === 'melon') {
      if (S.t - o.lastHit < 0.16) return;
      o.lastHit = S.t; o.hp--;
      if (o.hp > 0) {
        o.vy = Math.min(o.vy, 0) - 170 * U; o.vr += rand(-3, 3); o.wob = 1;
        addScore(5);
        spray(o.x, o.y, C.green, 10, ang + Math.PI / 2, 2, 260 * U, 600 * U);
        pop(o.x, o.y - o.r, '+5', C.green, 16);
        tone({ f: 200, f2: 120, d: 0.1, type: 'triangle', v: 0.22 });
        tone({ noise: true, f: 1400, f2: 300, d: 0.08, v: 0.12 });
        shake(2, 0.08);
        return;
      }
    }
    o.dead = true;
    S.objs.splice(S.objs.indexOf(o), 1);
    if (S.hold === o) { S.hold = null; S.phase = 'play'; S.spawnT = 0.9; }
    var pts = POINTS[o.kind] || 10;
    addScore(pts);
    S.stats.sliced++;
    if (S.def.goal.t === 'slice' && S.phase !== 'clear') S.goal++;
    if (stroke) { stroke.cuts++; stroke.lastCut = S.t; stroke.x = o.x; stroke.y = o.y; }
    var col = fruitColor(o.kind);
    makeHalves(o, ang);
    spray(o.x, o.y, col, 16, ang + Math.PI / 2, 2.2, 330 * U, 700 * U);
    spray(o.x, o.y, col, 10, ang - Math.PI / 2, 2.2, 260 * U, 700 * U);
    burst(o.x, o.y, '#ffffff', 5, 200 * U, 2.2, 0.3);
    rings.push({ slash: true, x: o.x, y: o.y, ang: ang, len: o.r * 2.6, color: col, life: 0.22, max: 0.22 });
    cutSound();
    if (o.kind === 'gold') {
      S.stats.golds++;
      sfx('coin', 6); setTimeout(function () { sfx('coin', 9); }, 90);
      flash(C.gold, 0.22); ring(o.x, o.y, C.gold, 90 * U, 0.5); hitstop(0.07);
      pop(o.x, o.y - o.r, '+100 SUN FIG', C.gold, 22);
      for (var i = S.objs.length - 1; i >= 0; i--) if (S.objs[i].parent === o) { fizzle(S.objs[i]); S.objs.splice(i, 1); }
    } else if (o.kind === 'frost') {
      S.slow = 4.5;
      flash(C.cyan, 0.25); ring(o.x, o.y, C.cyan, 140 * U, 0.6);
      tone({ f: 1400, f2: 500, d: 0.5, type: 'sine', v: 0.16 });
      tone({ f: 2100, f2: 900, d: 0.4, type: 'triangle', v: 0.08, at: 0.05 });
      pop(o.x, o.y - o.r, 'SLOW TIME', C.cyan, 20);
    } else pop(o.x, o.y - o.r * 0.6, '+' + pts, '#ffffff', 17);
    if (o.kind === 'twin') {
      for (var s = -1; s <= 1; s += 2) {
        var b = mk('berry');
        b.x = o.x + s * o.r * 0.45; b.y = o.y; b.g = o.g;
        b.vx = o.vx * 0.5 + s * rand(110, 160) * U; b.vy = Math.min(o.vy, 0) * 0.4 - rand(260, 330) * U;
        b.bonus = true; b.wave = o.wave;
        S.objs.push(b);
      }
    }
    if (S.phase === 'play' && goalMet()) stageClear();
  }
  function mineHit(o) {
    S.objs.splice(S.objs.indexOf(o), 1);
    S.stats.mines++;
    boomFx(o.x, o.y);
    for (var i = S.objs.length - 1; i >= 0; i--) {
      var m = S.objs[i];
      if ((m.kind === 'mine' || (m.kind === 'guard' && m.parent && m.parent.kind !== 'boss')) && Math.hypot(m.x - o.x, m.y - o.y) < 160 * U) { fizzle(m); S.objs.splice(i, 1); }
    }
    loseHeart('mine', o.x, o.y);
    S.inv = 0.9;
    if (stroke) stroke.cuts = 0;
  }
  function loseHeart(why, x) {
    if (S.phase === 'dying') return;
    S.hearts = Math.max(0, S.hearts - 1);
    updateHud();
    if (why === 'miss') {
      S.stats.missed++;
      marks.push({ x: clamp(x, 20, W - 20), life: 1.2 });
      sfx('miss'); tone({ f: 220, f2: 110, d: 0.25, type: 'square', v: 0.1 });
      flash(C.red, 0.16); shake(3, 0.12);
      S.grace = 0.9;
    }
    buzz(why === 'mine' ? 140 : 50);
    if (S.hearts <= 0) { S.phase = 'dying'; S.dieT = 0; sfx('lose'); }
  }

  /* ---------- scoring + hud ---------- */
  function addScore(n) { S.score += n; updateHud(); }
  function updateHud() {
    scoreEl.textContent = S ? S.score : 0;
    livesEl.textContent = S ? Math.max(0, S.hearts) : 3;
    bestEl.textContent = Math.max(best, S ? S.score : 0);
  }
  function resolveCombo() {
    if (!stroke) return;
    var n = stroke.cuts;
    stroke.cuts = 0;
    if (n < 2 || !S) return;
    var bonus = n * (n - 1) * 10;
    addScore(bonus);
    S.stats.combos++;
    S.stats.bestCombo = Math.max(S.stats.bestCombo, n);
    if (S.def.goal.t === 'combo' && S.phase === 'play') S.goal++;
    pop(clamp(stroke.x, 80 * U, W - 80 * U), Math.max(130 * U, stroke.y - 50 * U), n + '\u00d7 COMBO  +' + bonus, n >= 3 ? C.gold : C.pink, 22 + Math.min(10, n * 2));
    sfx('combo', n * 2);
    tone({ f: TA ? TA.note(Math.min(12, n + 3), 392) : 600, d: 0.18, type: 'triangle', v: 0.12, at: 0.08 });
    flash(n >= 3 ? C.gold : C.pink, 0.1);
    hitstop(0.04 + Math.min(0.06, n * 0.015));
    if (S.phase === 'play' && goalMet()) stageClear();
  }

  /* ---------- sound helpers ---------- */
  var streak = 0, lastCutT = -1e9, lastWhooshT = -1e9;
  function cutSound() {
    var now = performance.now();
    streak = now - lastCutT < 700 ? Math.min(13, streak + 1) : 0;
    lastCutT = now;
    sfx('pop', streak);
    tone({ noise: true, f: 2600, f2: 500, d: 0.09, v: 0.1 });
  }
  function swipeSound(len, dtMs) {
    var now = performance.now();
    if (now - lastWhooshT < 240) return;
    if (len / Math.max(8, dtMs) < 1.0) return;
    lastWhooshT = now;
    sfx('whoosh');
  }

  /* ---------- effects ---------- */
  function burst(x, y, col, n, sp, size, life) {
    for (var i = 0; i < n && parts.length < 360; i++) {
      var a = Math.random() * 6.283, s = sp * rand(0.3, 1);
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0, drag: 2.6, life: (life || 0.6) * rand(0.6, 1.2), max: life || 0.6, size: (size || 3) * rand(0.6, 1.3), color: col });
    }
  }
  function spray(x, y, col, n, ang, spread, sp, g) {
    for (var i = 0; i < n && parts.length < 360; i++) {
      var a = ang + (Math.random() - 0.5) * spread, s = sp * rand(0.35, 1.1);
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: g || 0, drag: 1.2, life: rand(0.45, 0.9), max: 0.9, size: rand(2.2, 5) * U, color: col });
    }
  }
  function ring(x, y, col, r, life) { rings.push({ x: x, y: y, color: col, r: r, life: life, max: life }); }
  function pop(x, y, text, col, size) { pops.push({ x: x, y: y, text: text, color: col || '#fff', size: (size || 18) * clamp(U, 0.85, 1.15), life: 1.0 }); }
  function flash(col, a) { flashC = col; flashA = Math.max(flashA, a); }
  function shake(m, t) { shakeM = Math.max(shakeM, m); shakeT = Math.max(shakeT, t); }
  function hitstop(s) { if (S) S.stop = Math.max(S.stop, s); }
  function fizzle(o) { burst(o.x, o.y, '#9aa2b8', 8, 120 * U, 2.4, 0.4); }
  function boomFx(x, y) {
    burst(x, y, C.pink, 26, 480 * U, 4.5, 0.8);
    burst(x, y, '#ffb4c8', 14, 300 * U, 3, 0.6);
    burst(x, y, '#ffffff', 8, 200 * U, 2.5, 0.4);
    ring(x, y, C.pink, 130 * U, 0.45);
    flash(C.red, 0.4); shake(11, 0.4); hitstop(0.12);
    sfx('boom');
  }
  function makeHalves(o, ang) {
    for (var s = 0; s < 2; s++) {
      var nx = Math.cos(ang + Math.PI / 2) * (s ? 1 : -1), ny = Math.sin(ang + Math.PI / 2) * (s ? 1 : -1);
      S.halves.push({
        kind: o.kind, x: o.x, y: o.y, r: o.r, rot: o.rot, cut: ang - o.rot, side: s,
        vx: o.vx * 0.6 + nx * 120 * U, vy: Math.min(o.vy, 60 * U) * 0.4 + ny * 120 * U - 80 * U,
        vr: (s ? 1 : -1) * rand(2, 4), g: Math.max(o.g, S.g), life: 1.3
      });
    }
    if (S.halves.length > 24) S.halves.splice(0, S.halves.length - 24);
  }
  function fruitColor(k) { return { plum: '#b48cff', twin: C.cyan, berry: C.cyan, melon: C.green, gold: C.gold, frost: '#bff6ff' }[k] || '#ffffff'; }

  /* ---------- sprites: every fruit is drawn here, once per size ---------- */
  var sprites = {};
  function spriteFor(kind, r) {
    var key = kind + ':' + Math.round(r) + ':' + DPR;
    if (sprites[key]) return sprites[key];
    var pad = Math.ceil(r * 0.9) + 6, size = Math.ceil((r + pad) * 2);
    var c = document.createElement('canvas');
    c.width = Math.ceil(size * DPR); c.height = Math.ceil(size * DPR);
    var g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.translate(size / 2, size / 2);
    drawKind(g, kind, r);
    sprites[key] = { c: c, size: size };
    return sprites[key];
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }
  function glowDisc(g, r, col, a) {
    var gr = g.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.7);
    gr.addColorStop(0, hexA(col, a)); gr.addColorStop(1, hexA(col, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r * 1.7, 0, 6.283); g.fill();
  }
  function shine(g, x, y, rx, ry) {
    g.fillStyle = 'rgba(255,255,255,0.42)';
    g.beginPath(); g.ellipse(x, y, rx, ry, -0.6, 0, 6.283); g.fill();
  }
  function leaf(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = C.green;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.6, -s * 0.55, s * 1.3, 0); g.quadraticCurveTo(s * 0.6, s * 0.4, 0, 0); g.fill();
    g.strokeStyle = '#4d7c0f'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 1.1, 0); g.stroke();
    g.restore();
  }
  function stem(g, x0, y0, x1, y1, x2, y2) {
    g.strokeStyle = '#7a5a3a'; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke();
  }
  function drawKind(g, kind, r) {
    var gr, i;
    if (kind === 'plum') {
      glowDisc(g, r, C.violet, 0.35);
      gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
      gr.addColorStop(0, '#d9c7ff'); gr.addColorStop(0.35, '#a47bff'); gr.addColorStop(0.8, '#6a3fd6'); gr.addColorStop(1, '#3d2290');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, r * 0.03, r * 0.98, r * 0.94, 0, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(61,34,144,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(r * 0.05, -r * 0.85); g.quadraticCurveTo(r * 0.38, 0, r * 0.08, r * 0.88); g.stroke();
      g.strokeStyle = 'rgba(217,199,255,0.85)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, r * 0.03, r * 0.98, r * 0.94, 0, 0, 6.283); g.stroke();
      shine(g, -r * 0.38, -r * 0.42, r * 0.24, r * 0.13);
      stem(g, 0, -r * 0.85, r * 0.05, -r * 1.12, r * 0.2, -r * 1.22);
      leaf(g, r * 0.08, -r * 1.05, r * 0.5, -0.5);
    } else if (kind === 'twin' || kind === 'berry') {
      glowDisc(g, r, C.cyan, 0.3);
      var balls = kind === 'twin' ? [[-r * 0.42, r * 0.12, r * 0.6], [r * 0.42, -r * 0.1, r * 0.6]] : [[0, 0, r * 0.95]];
      balls.forEach(function (b) {
        var bg = g.createRadialGradient(b[0] - b[2] * 0.35, b[1] - b[2] * 0.4, b[2] * 0.1, b[0], b[1], b[2]);
        bg.addColorStop(0, '#e1fbff'); bg.addColorStop(0.4, '#5fe3f7'); bg.addColorStop(1, '#156f8f');
        g.fillStyle = bg; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 6.283); g.fill();
        g.strokeStyle = 'rgba(200,248,255,0.85)'; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = 'rgba(10,60,80,0.55)';
        for (var j = 0; j < 5; j++) { var a = j * 1.3 + 0.4, d = b[2] * 0.55; g.beginPath(); g.arc(b[0] + Math.cos(a) * d, b[1] + Math.sin(a) * d, b[2] * 0.06 + 0.6, 0, 6.283); g.fill(); }
        shine(g, b[0] - b[2] * 0.35, b[1] - b[2] * 0.42, b[2] * 0.26, b[2] * 0.14);
      });
      if (kind === 'twin') {
        stem(g, -r * 0.3, -r * 0.42, 0, -r * 0.95, r * 0.3, -r * 0.62);
        leaf(g, 0, -r * 0.82, r * 0.42, -1.2);
      } else leaf(g, 0, -r * 0.9, r * 0.5, -1.0);
    } else if (kind === 'mine' || kind === 'guard') {
      glowDisc(g, r, C.pink, 0.22);
      for (i = 0; i < 10; i++) {
        var an = i / 10 * 6.283;
        g.fillStyle = '#2a2140';
        g.beginPath();
        g.moveTo(Math.cos(an - 0.2) * r * 0.8, Math.sin(an - 0.2) * r * 0.8);
        g.lineTo(Math.cos(an) * r * 1.32, Math.sin(an) * r * 1.32);
        g.lineTo(Math.cos(an + 0.2) * r * 0.8, Math.sin(an + 0.2) * r * 0.8);
        g.fill();
        g.fillStyle = C.pink; g.beginPath(); g.arc(Math.cos(an) * r * 1.28, Math.sin(an) * r * 1.28, 1.8, 0, 6.283); g.fill();
      }
      gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      gr.addColorStop(0, '#5a4a7a'); gr.addColorStop(1, '#120e1e');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r * 0.88, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(244,114,182,0.8)'; g.lineWidth = 2; g.stroke();
    } else if (kind === 'melon') {
      glowDisc(g, r, C.green, 0.25);
      gr = g.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
      gr.addColorStop(0, '#e4ff9e'); gr.addColorStop(0.45, '#8fcf2a'); gr.addColorStop(1, '#2f5208');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r * 1.08, r * 0.9, 0, 0, 6.283); g.fill();
      g.save(); g.beginPath(); g.ellipse(0, 0, r * 1.08, r * 0.9, 0, 0, 6.283); g.clip();
      g.strokeStyle = 'rgba(30,60,5,0.5)'; g.lineWidth = r * 0.1;
      for (var k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(k * r * 0.36, 0, r * 0.16, r * 1.0, 0, 0, 6.283); g.stroke(); }
      g.restore();
      g.strokeStyle = 'rgba(228,255,158,0.8)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, 0, r * 1.08, r * 0.9, 0, 0, 6.283); g.stroke();
      shine(g, -r * 0.45, -r * 0.45, r * 0.3, r * 0.14);
      stem(g, 0, -r * 0.88, r * 0.05, -r * 1.02, -r * 0.05, -r * 1.12);
    } else if (kind === 'gold') {
      glowDisc(g, r, C.gold, 0.55);
      var fig = function () { g.beginPath(); g.moveTo(0, -r * 1.15); g.bezierCurveTo(r * 0.5, -r * 0.7, r * 1.0, -r * 0.1, r * 0.92, r * 0.35); g.bezierCurveTo(r * 0.8, r * 1.0, -r * 0.8, r * 1.0, -r * 0.92, r * 0.35); g.bezierCurveTo(-r * 1.0, -r * 0.1, -r * 0.5, -r * 0.7, 0, -r * 1.15); g.closePath(); };
      gr = g.createRadialGradient(-r * 0.3, -r * 0.2, r * 0.1, 0, r * 0.2, r * 1.1);
      gr.addColorStop(0, '#fff6d6'); gr.addColorStop(0.45, '#FFD166'); gr.addColorStop(1, '#a8701a');
      fig(); g.fillStyle = gr; g.fill();
      g.strokeStyle = '#fff1c2'; g.lineWidth = 2; fig(); g.stroke();
      shine(g, -r * 0.35, -r * 0.1, r * 0.22, r * 0.12);
      stem(g, 0, -r * 1.12, r * 0.05, -r * 1.25, r * 0.15, -r * 1.35);
    } else if (kind === 'frost') {
      glowDisc(g, r, C.cyan, 0.4);
      gr = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, r * 0.1, r * 1.1);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#9eeefa'); gr.addColorStop(1, '#2a6fd6');
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, r * 0.28, r * 0.72, 0, 6.283); g.fill();
      g.beginPath(); g.arc(0, -r * 0.42, r * 0.44, 0, 6.283); g.fill();
      g.beginPath(); g.moveTo(-r * 0.42, -r * 0.4); g.lineTo(r * 0.42, -r * 0.4); g.lineTo(r * 0.68, r * 0.15); g.lineTo(-r * 0.68, r * 0.15); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(230,252,255,0.9)'; g.lineWidth = 1.4;
      for (var j = 0; j < 3; j++) {
        var cx = [-r * 0.3, r * 0.32, 0][j], cy = [r * 0.35, r * 0.25, -r * 0.4][j], s = r * 0.13;
        for (var q = 0; q < 3; q++) { var aa = q * 1.047; g.beginPath(); g.moveTo(cx - Math.cos(aa) * s, cy - Math.sin(aa) * s); g.lineTo(cx + Math.cos(aa) * s, cy + Math.sin(aa) * s); g.stroke(); }
      }
      shine(g, -r * 0.3, -r * 0.05, r * 0.2, r * 0.1);
      stem(g, 0, -r * 0.84, r * 0.1, -r * 1.1, -r * 0.05, -r * 1.25);
    }
  }
  function drawObj(o) {
    if (o.kind === 'boss') { drawBoss(o); return; }
    var sp = spriteFor(o.kind, o.r);
    var wob = o.wob ? 1 + Math.sin(o.wob * 20) * 0.08 * o.wob : 1;
    ctx.save();
    ctx.translate(o.x, o.y); ctx.rotate(o.rot); ctx.scale(wob, 2 - wob);
    if (isHaz(o) && o.armed > 0) ctx.globalAlpha = 0.45;
    ctx.drawImage(sp.c, -sp.size / 2, -sp.size / 2, sp.size, sp.size);
    ctx.restore();
    if (isHaz(o)) {
      var pulse = 0.55 + 0.45 * Math.sin(S.t * 9 + o.id);
      ctx.save(); ctx.translate(o.x, o.y);
      var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, o.r * 0.62);
      gr.addColorStop(0, 'rgba(255,220,235,' + (0.9 * pulse) + ')'); gr.addColorStop(0.5, 'rgba(244,114,182,' + (0.7 * pulse) + ')'); gr.addColorStop(1, 'rgba(244,114,182,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.62, 0, 6.283); ctx.fill();
      ctx.restore();
    } else if (o.kind === 'melon') {
      if (o.hp < o.maxHp) {
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot);
        ctx.strokeStyle = '#f7ffd9'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(-o.r * 0.7, -o.r * 0.2); ctx.lineTo(-o.r * 0.25, o.r * 0.05); ctx.lineTo(-o.r * 0.05, -o.r * 0.3); ctx.lineTo(o.r * 0.35, o.r * 0.1); ctx.stroke();
        if (o.hp < o.maxHp - 1) { ctx.beginPath(); ctx.moveTo(-o.r * 0.2, o.r * 0.7); ctx.lineTo(0, o.r * 0.3); ctx.lineTo(o.r * 0.3, o.r * 0.45); ctx.lineTo(o.r * 0.7, o.r * 0.05); ctx.stroke(); }
        ctx.restore();
      }
      dots(o.x, o.y + o.r + 10 * U, o.maxHp, o.hp, C.green);
    } else if (o.kind === 'gold') {
      var tw = (S.t * 3) % 1;
      ctx.save(); ctx.translate(o.x + o.r * 0.6, o.y - o.r * 0.6); ctx.rotate(S.t * 2);
      ctx.fillStyle = 'rgba(255,255,255,' + (1 - tw) + ')';
      star(ctx, 0, 0, 7 * U * (0.6 + tw), 2 * U);
      ctx.restore();
    }
    if (o === S.hold) drawHoldHint(o);
  }
  function dots(x, y, n, k, col) {
    for (var i = 0; i < n; i++) {
      ctx.fillStyle = i < k ? col : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(x + (i - (n - 1) / 2) * 11 * U, y, 3.4 * U, 0, 6.283); ctx.fill();
    }
  }
  function star(g, x, y, R, r) {
    g.beginPath();
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, d = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.closePath(); g.fill();
  }
  function drawHalf(h) {
    var sp = spriteFor(h.kind, h.r);
    ctx.save();
    ctx.globalAlpha = clamp(h.life / 0.5, 0, 1);
    ctx.translate(h.x, h.y); ctx.rotate(h.rot + h.cut);
    ctx.beginPath();
    if (h.side) ctx.rect(-sp.size, 0, sp.size * 2, sp.size); else ctx.rect(-sp.size, -sp.size, sp.size * 2, sp.size);
    ctx.clip();
    ctx.rotate(-h.cut);
    ctx.drawImage(sp.c, -sp.size / 2, -sp.size / 2, sp.size, sp.size);
    ctx.rotate(h.cut);
    ctx.fillStyle = h.kind === 'melon' ? '#ff6f8a' : h.kind === 'gold' ? '#fff1c2' : h.kind === 'plum' ? '#f3d27a' : '#e9fdff';
    ctx.beginPath(); ctx.ellipse(0, 0, h.r * 0.86, h.r * 0.15, 0, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawHoldHint(o) {
    var t = S.t, k = (t * 0.8) % 1;
    var x1 = o.x - 110 * U, x2 = o.x + 110 * U, y1 = o.y + 40 * U, y2 = o.y - 40 * U;
    ctx.save();
    ctx.setLineDash([8 * U, 8 * U]); ctx.lineDashOffset = -t * 40;
    ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 3 * U; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
    var fx = x1 + (x2 - x1) * k, fy = y1 + (y2 - y1) * k;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.9 - k * 0.6) + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 11 * U, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(53,217,242,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    txt('Swipe through the plum', o.x, o.y + o.r + 58 * U, 18 * U, '#ffffff', 'center', 800);
    txt('one finger, any direction', o.x, o.y + o.r + 82 * U, 13 * U, 'rgba(201,206,224,0.85)', 'center', 600);
  }
  function drawBoss(b) {
    var r = b.r, hurt = 1 - b.hp / b.maxHp, wob = b.wob || 0;
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.scale(1 + Math.sin(wob * 22) * 0.06 * wob, 1 - Math.sin(wob * 22) * 0.06 * wob);
    var gl = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.8);
    gl.addColorStop(0, 'rgba(200,215,255,0.35)'); gl.addColorStop(1, 'rgba(200,215,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, 6.283); ctx.fill();
    var gr = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#cfd8ff'); gr.addColorStop(1, '#6f7cc4');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(111,124,196,0.45)';
    [[-0.45, -0.55, 0.15], [0.55, -0.4, 0.12], [0.6, 0.5, 0.16], [-0.62, 0.42, 0.1], [0.1, 0.75, 0.09]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0] * r, c[1] * r, c[2] * r, 0, 6.283); ctx.fill(); });
    ctx.strokeStyle = 'rgba(77,141,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = 'rgba(53,217,242,0.95)'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    var cracks = Math.floor(hurt * 7);
    for (var i = 0; i < cracks; i++) {
      var a = i * 1.07 + 0.3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + 0.2) * r * 0.68, Math.sin(a + 0.2) * r * 0.68);
      ctx.lineTo(Math.cos(a - 0.1) * r * 0.45, Math.sin(a - 0.1) * r * 0.45);
      ctx.stroke();
    }
    var blink = (b.age % 3.2) < 0.12 ? 0.1 : 1;
    var look = trail.length ? clamp((trail[trail.length - 1].x - b.x) / W, -0.5, 0.5) * r * 0.14 : 0;
    var angry = b.shieldT > 0 || hurt > 0.6;
    ctx.fillStyle = '#1b1f45';
    ctx.beginPath(); ctx.ellipse(-r * 0.3 + look, -r * 0.08, r * 0.11, r * 0.15 * blink, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.3 + look, -r * 0.08, r * 0.11, r * 0.15 * blink, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-r * 0.33 + look, -r * 0.13, r * 0.035, 0, 6.283); ctx.arc(r * 0.27 + look, -r * 0.13, r * 0.035, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#1b1f45'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    if (angry) {
      ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.36); ctx.lineTo(-r * 0.16, -r * 0.26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.45, -r * 0.36); ctx.lineTo(r * 0.16, -r * 0.26); ctx.stroke();
    }
    ctx.beginPath();
    if (hurt > 0.5) ctx.arc(0, r * 0.42, r * 0.18, Math.PI * 1.15, Math.PI * 1.85);
    else ctx.arc(0, r * 0.14, r * 0.2, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.fillStyle = 'rgba(244,114,182,0.35)';
    ctx.beginPath(); ctx.arc(-r * 0.52, r * 0.18, r * 0.1, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.52, r * 0.18, r * 0.1, 0, 6.283); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(b.x, b.y);
    for (var k = 0; k < b.maxHp; k++) {
      var a0 = -Math.PI / 2 + k / b.maxHp * 6.283 + 0.04, a1 = a0 + 6.283 / b.maxHp - 0.08;
      ctx.strokeStyle = k < b.hp ? C.cyan : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 5 * U;
      ctx.beginPath(); ctx.arc(0, 0, r + 12 * U, a0, a1); ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- background: cached layers with slow parallax ---------- */
  function bgLayers(zi) {
    if (bgCache[zi]) return bgCache[zi];
    var z = ZONES[zi], seed = 7 + zi * 13, i;
    function rr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function mkC(w, h) { var c = document.createElement('canvas'); c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR); var g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); return { c: c, g: g }; }
    var sky = mkC(W, H), g = sky.g;
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, z.top); gr.addColorStop(0.55, z.mid); gr.addColorStop(1, z.low);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (i = 0; i < 80; i++) { g.fillStyle = hexA(z.star, 0.2 + rr() * 0.55); var ss = rr() < 0.15 ? 2.2 : 1.3; g.fillRect(rr() * W, rr() * H * 0.62, ss, ss); }
    var mx = W * 0.8, my = H * 0.2, mr = 30 * U;
    var mg = g.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4);
    mg.addColorStop(0, hexA(z.moon, 0.28)); mg.addColorStop(1, hexA(z.moon, 0));
    g.fillStyle = mg; g.fillRect(0, 0, W, H);
    g.fillStyle = hexA(z.moon, 0.85); g.beginPath(); g.arc(mx, my, mr, 0, 6.283); g.fill();
    if (zi !== 4) { g.fillStyle = z.top; g.beginPath(); g.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.85, 0, 6.283); g.fill(); }
    var far = mkC(W + 60, H), fg = far.g;
    fg.fillStyle = z.hill;
    fg.beginPath(); fg.moveTo(0, H);
    for (i = 0; i <= 12; i++) fg.lineTo(i / 12 * (W + 60), H * 0.74 - Math.sin(i * 1.3 + zi) * 24 * U - rr() * 26 * U);
    fg.lineTo(W + 60, H); fg.fill();
    var near = mkC(W + 120, H), ng = near.g;
    ng.fillStyle = z.tree;
    ng.beginPath(); ng.moveTo(0, H);
    for (i = 0; i <= 16; i++) ng.lineTo(i / 16 * (W + 120), H * 0.9 - Math.sin(i * 0.9 + zi * 2) * 10 * U - rr() * 8 * U);
    ng.lineTo(W + 120, H); ng.fill();
    var trees = Math.max(3, Math.round(W / 130));
    for (i = 0; i < trees; i++) {
      var tx = (i + 0.5) / trees * (W + 120) + (rr() - 0.5) * 50, ty = H * 0.9, th = (70 + rr() * 60) * U;
      ng.fillRect(tx - 4 * U, ty - th, 8 * U, th);
      ng.strokeStyle = z.tree; ng.lineWidth = 4 * U; ng.lineCap = 'round';
      ng.beginPath(); ng.moveTo(tx, ty - th * 0.55); ng.lineTo(tx + 26 * U, ty - th * 0.85); ng.stroke();
      ng.beginPath(); ng.moveTo(tx, ty - th * 0.45); ng.lineTo(tx - 24 * U, ty - th * 0.75); ng.stroke();
      for (var b = 0; b < 4; b++) { ng.beginPath(); ng.arc(tx + (rr() - 0.5) * 50 * U, ty - th - rr() * 18 * U + 8 * U, (22 + rr() * 18) * U, 0, 6.283); ng.fill(); }
      for (var f = 0; f < 3; f++) {
        ng.fillStyle = hexA(z.fly, 0.35); ng.beginPath(); ng.arc(tx + (rr() - 0.5) * 60 * U, ty - th - rr() * 10 * U, 3 * U, 0, 6.283); ng.fill();
        ng.fillStyle = z.tree;
      }
    }
    var flies = [];
    for (i = 0; i < 14; i++) flies.push({ x: rr() * W, y: H * (0.45 + rr() * 0.45), p: rr() * 6, s: 0.3 + rr() * 0.6 });
    bgCache[zi] = { sky: sky, far: far, near: near, flies: flies };
    return bgCache[zi];
  }
  function drawBg(zi, a, t) {
    var L = bgLayers(zi), z = ZONES[zi];
    ctx.globalAlpha = a;
    ctx.drawImage(L.sky.c, 0, 0, W, H);
    ctx.drawImage(L.far.c, -30 + Math.sin(t * 0.07) * 24, 0, W + 60, H);
    for (var i = 0; i < L.flies.length; i++) {
      var f = L.flies[i], fx = f.x + Math.sin(t * f.s + f.p) * 30, fy = f.y + Math.cos(t * f.s * 1.3 + f.p) * 16;
      var al = (0.35 + 0.35 * Math.sin(t * 2 + f.p * 3)) * a;
      ctx.fillStyle = hexA(z.fly, al * 0.35); ctx.beginPath(); ctx.arc(fx, fy, 5, 0, 6.283); ctx.fill();
      ctx.fillStyle = hexA(z.fly, al); ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, 6.283); ctx.fill();
    }
    ctx.drawImage(L.near.c, -60 + Math.sin(t * 0.11) * 50, 0, W + 120, H);
    ctx.globalAlpha = 1;
  }

  /* ---------- text + HUD ---------- */
  function txt(s, x, y, size, col, align, weight) {
    ctx.font = (weight || 800) + ' ' + Math.round(size) + 'px system-ui, sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function heart(x, y, s, full) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-13, -1, -9, -13, 0, -5); ctx.bezierCurveTo(9, -13, 13, -1, 0, 8); ctx.closePath();
    ctx.fillStyle = full ? C.pink : 'rgba(255,255,255,0.1)'; ctx.fill();
    ctx.strokeStyle = full ? '#ffd0e6' : 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  function goalText(def, n) {
    var g = def.goal, m = Math.min(n, g.n);
    if (g.t === 'slice') return 'Slice ' + m + ' / ' + g.n;
    if (g.t === 'combo') return 'Combos ' + m + ' / ' + g.n;
    if (g.t === 'waves') return 'Mine waves ' + m + ' / ' + g.n;
    return 'Cuts ' + m + ' / ' + g.n;
  }
  function goalLong(def) {
    var g = def.goal;
    if (g.t === 'slice') return 'Slice ' + g.n + ' fruit';
    if (g.t === 'combo') return 'Land ' + g.n + ' combos (2+ in one swipe)';
    if (g.t === 'waves') return 'Survive ' + g.n + ' mine waves';
    return 'Cut the Moon Melon ' + g.n + ' times';
  }
  function drawHud() {
    var def = S.def, pad = 12 * U, fsz = clamp(13 * U, 11, 15);
    ctx.fillStyle = 'rgba(8,10,18,0.35)'; ctx.fillRect(0, 0, W, pad + fsz * 4.6);
    var lbl = def.encore ? 'ENCORE ' + def.encore : 'STAGE ' + (S.stageIx + 1) + ' OF ' + STAGES.length;
    txt(lbl, pad, pad + 6, fsz * 0.85, C.cyan, 'left', 800);
    txt(def.name, pad, pad + 6 + fsz * 1.25, fsz * 1.2, '#ffffff', 'left', 800);
    var bw = Math.min(170 * U, W * 0.42), by = pad + 6 + fsz * 2.4;
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; rrect(pad, by, bw, 7 * U, 3.5 * U); ctx.fill();
    var prog = clamp(S.goal / def.goal.n, 0, 1);
    if (prog > 0) { ctx.fillStyle = prog >= 1 ? C.gold : C.green; rrect(pad, by, Math.max(7 * U, bw * prog), 7 * U, 3.5 * U); ctx.fill(); }
    txt(goalText(def, S.goal), pad, by + 7 * U + fsz * 0.95, fsz * 0.95, 'rgba(230,234,248,0.92)', 'left', 700);
    for (var i = 0; i < S.maxHearts; i++) heart(W - pad - 12 * U - i * 27 * U, pad + 11 * U, 22 * U, i < S.hearts);
    txt(String(S.score), W - pad, pad + 11 * U + fsz * 1.95, fsz * 1.55, '#ffffff', 'right', 900);
    if (S.slow > 0) txt('SLOW ' + S.slow.toFixed(1) + 's', W - pad, pad + 11 * U + fsz * 3.35, fsz * 0.9, C.cyan, 'right', 800);
  }
  function card(cx, cy, w, h, col) {
    ctx.fillStyle = 'rgba(8,10,18,0.84)'; rrect(cx - w / 2, cy - h / 2, w, h, 16 * U); ctx.fill();
    ctx.strokeStyle = hexA(col, 0.75); ctx.lineWidth = 2; ctx.stroke();
  }
  function drawBanner() {
    if (S.phase !== 'banner') return;
    var a = clamp(Math.min(S.phaseT / 0.25, (BANNER_T - S.phaseT) / 0.3), 0, 1);
    if (a <= 0) return;
    var def = S.def, w = Math.min(W - 40, 360 * U), h = 132 * U, cy = H * 0.44;
    ctx.globalAlpha = a;
    var col = def.boss ? '#dfe6ff' : def.encore ? C.pink : C.cyan;
    card(W / 2, cy, w, h, col);
    txt(def.encore ? 'ENCORE ' + def.encore : (def.boss ? 'FINAL STAGE' : 'STAGE ' + (S.stageIx + 1)), W / 2, cy - h * 0.3, 15 * U, col, 'center', 800);
    txt(def.name, W / 2, cy - h * 0.03, 30 * U, '#ffffff', 'center', 900);
    txt(goalLong(def), W / 2, cy + h * 0.29, 15 * U, C.gold, 'center', 700);
    ctx.globalAlpha = 1;
  }
  function drawClear() {
    if (S.phase !== 'clear' || !S.clearText) return;
    var a = clamp(Math.min(S.phaseT / 0.2, (CLEAR_T - S.phaseT) / 0.3), 0, 1);
    var cy = H * 0.44, k = ease(S.phaseT / 0.35);
    ctx.globalAlpha = a;
    var boss = S.def.boss;
    var title = boss ? 'YOU BEAT THE ORCHARD!' : 'STAGE CLEAR';
    var size = Math.min((boss ? 28 : 36) * U, W / (title.length * 0.62));
    ctx.font = '900 ' + Math.round(size) + 'px system-ui, sans-serif';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,10,18,0.8)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(title, W / 2, cy - 18 * U);
    txt(title, W / 2, cy - 18 * U, size * (0.75 + 0.25 * k), C.gold, 'center', 900);
    var line = boss ? 'Encore begins. How far can you go?' : '+' + S.clearText.bonus + ' bonus' + (S.clearText.healed ? '   +1 heart' : '');
    txt(line, W / 2, cy + 22 * U, 16 * U, '#ffffff', 'center', 700);
    ctx.globalAlpha = 1;
  }
  function drawCallout() {
    var c = S.callout;
    if (!c) return;
    var a = clamp(Math.min(c.t / 0.25, (c.life - c.t) / 0.4), 0, 1);
    if (a <= 0) return;
    var info = INTRO[c.kind], w = Math.min(W - 24, 380 * U), h = 62 * U, cx = W / 2;
    var cy = 122 * U - (1 - ease(c.t / 0.3)) * 20;
    ctx.globalAlpha = a;
    card(cx, cy, w, h, info.color);
    ctx.fillStyle = info.color; rrect(cx - w / 2 + 12 * U, cy - h / 2 - 8 * U, 36 * U, 16 * U, 6 * U); ctx.fill();
    txt('NEW', cx - w / 2 + 30 * U, cy - h / 2, 10 * U, '#080A12', 'center', 900);
    var ix = cx - w / 2 + 36 * U;
    ctx.save(); ctx.translate(ix, cy + 2 * U);
    if (c.kind === 'combo') {
      var sp1 = spriteFor('plum', 10 * U);
      ctx.drawImage(sp1.c, -11 * U - sp1.size / 2, 7 * U - sp1.size / 2, sp1.size, sp1.size);
      ctx.drawImage(sp1.c, 11 * U - sp1.size / 2, -7 * U - sp1.size / 2, sp1.size, sp1.size);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 * U; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-22 * U, 16 * U); ctx.lineTo(22 * U, -16 * U); ctx.stroke();
    } else if (c.kind === 'boss') {
      ctx.fillStyle = '#cfd8ff'; ctx.beginPath(); ctx.arc(0, 0, 18 * U, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#1b1f45'; ctx.beginPath(); ctx.arc(-6 * U, -3 * U, 2.6 * U, 0, 6.283); ctx.arc(6 * U, -3 * U, 2.6 * U, 0, 6.283); ctx.fill();
    } else {
      var sp = spriteFor(c.kind, 16 * U); ctx.drawImage(sp.c, -sp.size / 2, -sp.size / 2, sp.size, sp.size);
    }
    ctx.restore();
    var tx = cx - w / 2 + 66 * U;
    txt(info.title, tx, cy - 11 * U, 15 * U, info.color, 'left', 900);
    ctx.font = '600 ' + Math.round(12.5 * U) + 'px system-ui, sans-serif';
    var line = info.text, maxW = w - 76 * U;
    if (ctx.measureText(line).width > maxW) {
      while (ctx.measureText(line + '\u2026').width > maxW && line.length > 8) line = line.replace(/\s*\S+$/, '');
      line += '\u2026';
    }
    txt(line, tx, cy + 12 * U, 12.5 * U, 'rgba(230,234,248,0.92)', 'left', 600);
    ctx.globalAlpha = 1;
  }
  function drawTrail() {
    if (trail.length < 2) return;
    var now = performance.now(), n = stroke ? stroke.cuts : 0;
    var col = n >= 3 ? C.gold : n >= 2 ? C.pink : C.cyan;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 1; i < trail.length; i++) {
        var a = trail[i - 1], b = trail[i], age = (now - b.t) / 140;
        if (age >= 1) continue;
        var k = i / trail.length;
        if (pass === 0) { ctx.strokeStyle = hexA(col, 0.4 * (1 - age)); ctx.lineWidth = (16 * k * (1 - age) + 3) * U; }
        else { ctx.strokeStyle = 'rgba(255,255,255,' + (0.95 * (1 - age)) + ')'; ctx.lineWidth = (5 * k * (1 - age) + 1) * U; }
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }

  /* ---------- update ---------- */
  function wavePending() { return S.def.goal.t === 'waves' || S.def.waveEvery ? S.waveT <= 0 : false; }
  function update(rdt) {
    if (S.stop > 0) { S.stop -= rdt; return; }
    var dt = rdt * (S.slow > 0 ? 0.5 : 1) * (S.phase === 'dying' ? 0.35 : 1), i;
    S.t += dt;
    if (S.slow > 0) S.slow = Math.max(0, S.slow - rdt);
    if (S.grace > 0) S.grace -= dt;
    if (S.inv > 0) S.inv -= dt;
    if (S.zoneMix < 1) S.zoneMix = Math.min(1, S.zoneMix + rdt / 1.2);
    if (S.callout) { S.callout.t += rdt; if (S.callout.t > S.callout.life) S.callout = null; }
    S.phaseT += rdt;
    if (S.phase === 'banner' && S.phaseT >= BANNER_T) {
      S.phase = 'play'; S.phaseT = 0;
      if (!S.introDone) startIntro();
    } else if (S.phase === 'clear' && S.phaseT >= CLEAR_T) {
      enterStage(S.stageIx + 1);
    } else if (S.phase === 'dying') {
      S.dieT += rdt;
      if (S.dieT > 1.1) { endGame(); return; }
    }
    if (stroke && stroke.cuts && S.t - stroke.lastCut > 0.3) resolveCombo();
    /* director */
    if (S.phase === 'play' && !S.def.boss) {
      S.spawnT -= dt;
      if (S.def.goal.t === 'waves' || S.def.waveEvery) {
        S.waveT -= dt;
        if (S.waveT <= 0 && !Object.keys(S.wavesLive).length && liveCount() === 0) {
          var w = waveItems(S.def.encore ? Math.min(4, 3 + (S.def.encore >> 2)) : 3), wi = w.items;
          if (S.def.goal.t === 'waves' && !hasKind('frost')) {
            wi.forEach(function (it) { it.d += 1.0; });
            wi.unshift({ o: ballistic(mk('frost'), W * 0.5, W * 0.5, H * 0.42), d: 0 });
          }
          if (fairVolley(wi)) { queueItems(wi); S.wavesLive[w.id] = true; pop(W / 2, H * 0.56, 'MINE WAVE!', C.pink, 24); tone({ f: 300, f2: 150, d: 0.3, type: 'sawtooth', v: 0.08 }); }
          else S.stats.dropped++;
          S.waveT = S.def.goal.t === 'waves' ? 5.0 : rand(S.def.waveEvery[0], S.def.waveEvery[1]);
          S.spawnT = Math.max(S.spawnT, 3.2);
        }
      }
      if (S.def.gold) {
        S.goldT -= dt;
        if (S.goldT <= 0 && !hasKind('gold') && !wavePending()) { queueGold(0); S.goldT = rand(S.def.gold[0], S.def.gold[1]); }
      }
      if (S.spawnT <= 0 && liveCount() < S.def.maxLive && !Object.keys(S.wavesLive).length && !wavePending()) {
        spawnVolley();
        S.spawnT = rand(S.def.gap[0], S.def.gap[1]);
      }
    }
    /* queued launches */
    for (i = S.queue.length - 1; i >= 0; i--) {
      if (S.queue[i].at <= S.t) {
        var q = S.queue.splice(i, 1)[0];
        /* catch up the part of a frame it was late, so it flies exactly as predicted */
        var late = S.t - q.at;
        if (late > 0 && !q.o.hover) { q.o.x += q.o.vx * late; q.o.y += q.o.vy * late + 0.5 * q.o.g * late * late; q.o.vy += q.o.g * late; }
        if (DEBUG) q.o._born = Math.round(S.t * 100) / 100;
        S.objs.push(q.o);
        if (q.extra) q.extra.forEach(function (gd) { S.objs.push(gd); });
        if (q.o.kind === 'mine') tone({ f: 90, f2: 160, d: 0.12, type: 'sine', v: 0.08 });
        else tone({ f: 160, f2: 320, d: 0.07, type: 'sine', v: 0.05 });
      }
    }
    /* objects */
    for (i = S.objs.length - 1; i >= 0; i--) {
      var o = S.objs[i];
      if (!o) continue;
      o.age += dt;
      if (o.wob) o.wob = Math.max(0, o.wob - dt * 2.5);
      if (o.armed > 0) o.armed -= dt;
      if (o.kind === 'boss') { updateBoss(o, dt); continue; }
      if (o.kind === 'guard') {
        var p = o.parent;
        if (S.objs.indexOf(p) < 0) { fizzle(o); S.objs.splice(i, 1); continue; }
        o.ang += o.spin * dt;
        o.x = p.x + Math.cos(o.ang) * o.orbitR; o.y = p.y + Math.sin(o.ang) * o.orbitR;
        o.rot += dt * 2;
        continue;
      }
      if (o.hover) { o.y = H * 0.5 + Math.sin(S.t * 2.2) * 10 * U; o.rot = Math.sin(S.t * 1.4) * 0.25; continue; }
      o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
      if (o.x < o.r * 0.6 && o.vx < 0) o.vx = -o.vx * 0.6;
      if (o.x > W - o.r * 0.6 && o.vx > 0) o.vx = -o.vx * 0.6;
      if (PENALTY[o.kind] && !o.bonus) {
        var clear = o.y < H - o.r * 0.6 && o.y > o.r + 30 * U;
        for (var j = 0; j < S.objs.length && clear; j++) { var m = S.objs[j]; if (isHaz(m) && Math.hypot(m.x - o.x, m.y - o.y) < o.r + m.r + 26 * U) clear = false; }
        o.clearRun = clear ? (o.clearRun || 0) + dt : 0;
        if (o.clearRun > o.clearT) o.clearT = o.clearRun;
      }
      if (o.y > H + o.r + 24 && o.vy > 0) {
        S.objs.splice(i, 1);
        if (PENALTY[o.kind] && !o.bonus && S.phase !== 'clear') {
          if (S.grace > 0) { pop(o.x, H - 40 * U, 'saved', 'rgba(201,206,224,0.9)', 14); S.grace = Math.min(S.grace, 0.3); }
          else loseHeart('miss', o.x);
        }
      }
    }
    /* a wave ends when all its pieces are gone */
    for (var wid in S.wavesLive) {
      var alive = S.objs.some(function (x) { return x.wave == wid; }) || S.queue.some(function (qq) { return qq.o.wave == wid; });
      if (!alive) {
        delete S.wavesLive[wid];
        if (S.def.goal.t === 'waves' && S.phase === 'play') {
          S.goal++;
          pop(W / 2, H * 0.5, 'WAVE SURVIVED', C.green, 22); sfx('power');
          if (goalMet()) stageClear();
        }
      }
    }
    if (S.def.boss && S.phase === 'play' && S.bossBeaten) stageClear();
    for (i = S.halves.length - 1; i >= 0; i--) {
      var h = S.halves[i];
      h.vy += h.g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; h.life -= dt;
      if (h.life <= 0 || h.y > H + h.r * 2) S.halves.splice(i, 1);
    }
    if (kb.on && (kb.dx || kb.dy)) {
      var sp = 820 * U;
      bladeTo(clamp(kb.x + kb.dx * sp * rdt, 0, W), clamp(kb.y + kb.dy * sp * rdt, 0, H));
    }
  }
  function updateFx(rdt) {
    var i;
    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life -= rdt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      var dr = Math.exp(-p.drag * rdt);
      p.vx *= dr; p.vy = p.vy * dr + p.g * rdt;
      p.x += p.vx * rdt; p.y += p.vy * rdt;
    }
    for (i = pops.length - 1; i >= 0; i--) { pops[i].life -= rdt; pops[i].y -= 34 * rdt; if (pops[i].life <= 0) pops.splice(i, 1); }
    for (i = rings.length - 1; i >= 0; i--) { rings[i].life -= rdt; if (rings[i].life <= 0) rings.splice(i, 1); }
    for (i = marks.length - 1; i >= 0; i--) { marks[i].life -= rdt; if (marks[i].life <= 0) marks.splice(i, 1); }
    if (flashA > 0) flashA = Math.max(0, flashA - rdt * 1.8);
    if (shakeT > 0) { shakeT -= rdt; if (shakeT <= 0) shakeM = 0; }
    var cutoff = performance.now() - 140;
    while (trail.length && trail[0].t < cutoff) trail.shift();
  }

  /* ---------- draw ---------- */
  function draw() {
    var t = S ? S.t : idleT, i;
    ctx.save();
    if (shakeT > 0) ctx.translate(rand(-shakeM, shakeM) * 0.5, rand(-shakeM, shakeM) * 0.5);
    var zi = S ? S.zone : 0;
    if (S && S.zoneMix < 1) { drawBg(S.zoneFrom, 1, t); drawBg(zi, S.zoneMix, t); } else drawBg(zi, 1, t);
    if (S && S.slow > 0) { ctx.fillStyle = 'rgba(53,217,242,' + (0.08 + 0.04 * Math.sin(t * 6)) + ')'; ctx.fillRect(0, 0, W, H); }
    if (S) {
      for (i = 0; i < S.halves.length; i++) drawHalf(S.halves[i]);
      if (S.boss) drawObj(S.boss);
      for (i = 0; i < S.objs.length; i++) if (S.objs[i].kind !== 'boss') drawObj(S.objs[i]);
    } else drawAttract(t);
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < parts.length; i++) {
      var p = parts[i], a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * a), 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (i = 0; i < rings.length; i++) {
      var r = rings[i], k = 1 - r.life / r.max;
      if (r.slash) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 5 * (1 - k) + 1; ctx.lineCap = 'round';
        var dx = Math.cos(r.ang) * r.len / 2, dy = Math.sin(r.ang) * r.len / 2;
        ctx.beginPath(); ctx.moveTo(r.x - dx, r.y - dy); ctx.lineTo(r.x + dx, r.y + dy); ctx.stroke();
      } else {
        ctx.strokeStyle = hexA(r.color, 0.8 * (1 - k)); ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r * ease(k), 0, 6.283); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    drawTrail();
    if (kb.on && S) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(kb.x, kb.y, 9 * U, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(kb.x - 14 * U, kb.y); ctx.lineTo(kb.x + 14 * U, kb.y); ctx.moveTo(kb.x, kb.y - 14 * U); ctx.lineTo(kb.x, kb.y + 14 * U); ctx.stroke();
    }
    for (i = 0; i < marks.length; i++) {
      var mk2 = marks[i], ma = clamp(mk2.life / 0.4, 0, 1), s = 12 * U, my = H - 28 * U;
      ctx.strokeStyle = 'rgba(255,90,110,' + ma + ')'; ctx.lineWidth = 4 * U; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(mk2.x - s, my - s); ctx.lineTo(mk2.x + s, my + s); ctx.moveTo(mk2.x + s, my - s); ctx.lineTo(mk2.x - s, my + s); ctx.stroke();
    }
    for (i = 0; i < pops.length; i++) {
      var po = pops[i], pa = clamp(po.life / 0.35, 0, 1), sc = 1 + Math.max(0, (po.life - 0.85) / 0.15) * 0.4;
      ctx.globalAlpha = pa;
      ctx.font = '900 ' + Math.round(po.size * sc) + 'px system-ui, sans-serif';
      var tw = ctx.measureText(po.text).width / 2, px = clamp(po.x, tw + 6, W - tw - 6);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,10,18,0.75)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(po.text, px, po.y);
      txt(po.text, px, po.y, po.size * sc, po.color, 'center', 900);
    }
    ctx.globalAlpha = 1;
    if (S) { drawHud(); drawCallout(); drawBanner(); drawClear(); }
    if (flashA > 0) { ctx.fillStyle = hexA(flashC, flashA); ctx.fillRect(-20, -20, W + 40, H + 40); }
    if (S && S.phase === 'dying') { ctx.fillStyle = 'rgba(8,10,18,' + clamp(S.dieT / 1.1, 0, 0.6) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  /* Behind the start card: the cast drifting in a slow ring. */
  var attract = [];
  function drawAttract(t) {
    if (!attract.length) ['plum', 'twin', 'gold', 'melon', 'frost', 'mine'].forEach(function (k, i) { attract.push({ kind: k, p: i * 1.047, r: RADIUS[k] * U }); });
    for (var i = 0; i < attract.length; i++) {
      var a = attract[i], ang = t * 0.25 + a.p;
      var x = W / 2 + Math.cos(ang) * W * 0.36, y = H * 0.48 + Math.sin(ang) * H * 0.3;
      var sp = spriteFor(a.kind, a.r);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.8 + a.p) * 0.4); ctx.globalAlpha = 0.85;
      ctx.drawImage(sp.c, -sp.size / 2, -sp.size / 2, sp.size, sp.size); ctx.restore();
    }
  }

  /* ---------- run control ---------- */
  function endGame() {
    if (!running) return;
    running = false; paused = false;
    pauseOverlay.classList.add('hidden');
    resolveCombo();
    var score = S.score, oldBest = best, newBest = score > best;
    if (score > best) { best = score; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {} }
    bestEl.textContent = best;
    finalScore.textContent = score;
    finalBest.textContent = best;
    if (finalGlobalBest) finalGlobalBest.textContent = globalBest === null ? '\u2014' : globalBest;
    if (window.TinyArcadeScores && score > 0) {
      window.TinyArcadeScores.submitScore('fruit-slice', score, function (b) {
        if (b !== null) { globalBest = b; if (finalGlobalBest) finalGlobalBest.textContent = b; }
      });
    }
    var h2 = gameoverEl.querySelector('h2');
    if (h2) h2.textContent = S.def.encore ? 'Encore ' + S.def.encore + ' reached' : S.bossBeaten ? 'Orchard harvested!' : 'Fell at stage ' + (S.stageIx + 1);
    var msg = gameoverEl.querySelector('.fs-over-msg');
    if (!msg) {
      msg = document.createElement('p'); msg.className = 'fs-over-msg';
      var st = gameoverEl.querySelector('.ov-stats');
      if (st && st.parentNode) st.parentNode.insertBefore(msg, st.nextSibling);
      else { var cardEl = gameoverEl.querySelector('.overlay-card'); if (cardEl) cardEl.appendChild(msg); }
    }
    msg.textContent = overMessage(score, oldBest, newBest);
    gameoverEl.classList.remove('hidden');
    if (window.TAGamePage) try { window.TAGamePage.over(gameoverEl, newBest); } catch (e) {}
    if (DEBUG) window.__fruitLast = { score: score, stage: S.stageIx + 1, t: S.t, stats: S.stats, boss: S.bossBeaten };
  }
  function overMessage(score, oldBest, newBest) {
    var def = S.def, left = def.goal.n - S.goal, s = S.stats, bits = [];
    if (newBest && oldBest > 0) bits.push('New best, ' + (score - oldBest) + ' over your old one!');
    else if (!newBest && oldBest > 0 && score >= oldBest * 0.8) bits.push('Only ' + (oldBest - score) + ' short of your best.');
    if (left > 0 && left <= 4) {
      var unit = def.goal.t === 'slice' ? 'fruit' : def.goal.t === 'combo' ? (left > 1 ? 'combos' : 'combo') : def.goal.t === 'waves' ? (left > 1 ? 'waves' : 'wave') : (left > 1 ? 'cuts' : 'cut');
      bits.push(left + ' more ' + unit + ' would have cleared ' + def.name + '.');
    }
    bits.push('Sliced ' + s.sliced + ', best combo ' + Math.max(1, s.bestCombo) + (s.golds ? ', sun figs ' + s.golds : '') + '.');
    return bits.join(' ');
  }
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

  function start() {
    S = newRun();
    parts.length = 0; pops.length = 0; rings.length = 0; marks.length = 0; trail.length = 0; stroke = null;
    flashA = 0; shakeT = 0; shakeM = 0;
    kb.on = false; kb.x = W / 2; kb.y = H * 0.72;
    for (var k in held) held[k] = false;
    keyDirs();
    enterStage(0);
    S.zoneMix = 1;
    updateHud();
    overlay.classList.add('hidden');
    gameoverEl.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    running = true; paused = false;
    streak = 0; lastCutT = -1e9;
    sfx('select');
    last = performance.now();
    bringIntoView();
  }
  startBtn.addEventListener('click', start);
  restartBtn.addEventListener('click', start);

  function showPause() {
    if (!running || paused) return;
    paused = true;
    pauseOverlay.classList.remove('hidden');
  }
  function hidePause() {
    if (!paused) return;
    paused = false;
    pauseOverlay.classList.add('hidden');
    last = performance.now();
  }
  pauseBtn.addEventListener('click', showPause);
  resumeBtn.addEventListener('click', hidePause);
  pauseRestartBtn.addEventListener('click', function () { pauseOverlay.classList.add('hidden'); start(); });

  /* ---------- input: finger / mouse swipes, or arrow keys steer a blade ---------- */
  var KEYDIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  var held = {};
  function keyDirs() {
    kb.dx = 0; kb.dy = 0;
    for (var k in held) if (held[k] && KEYDIR[k]) { kb.dx += KEYDIR[k][0]; kb.dy += KEYDIR[k][1]; }
    var l = Math.hypot(kb.dx, kb.dy); if (l) { kb.dx /= l; kb.dy /= l; }
  }
  document.addEventListener('keydown', function (e) {
    var k = e.key, code = e.code || e.key;
    if (k === 'p' || k === 'P' || k === 'Escape' || code === 'KeyP') { if (paused) hidePause(); else showPause(); return; }
    var tag = e.target && e.target.tagName;
    if (!running && (code === 'Enter' || code === 'Space' || k === ' ') && tag !== 'BUTTON' && tag !== 'A' && tag !== 'INPUT') {
      if (!overlay.classList.contains('hidden') || !gameoverEl.classList.contains('hidden')) { if (e.preventDefault) e.preventDefault(); start(); }
      return;
    }
    if (!running || paused || !KEYDIR[code]) return;
    if (e.preventDefault) e.preventDefault();
    if (held[code]) return;
    held[code] = true;
    if (!kb.on) { kb.on = true; trail = [{ x: kb.x, y: kb.y, t: performance.now() }]; stroke = { cuts: 0, lastCut: 0, x: kb.x, y: kb.y }; }
    keyDirs();
  });
  document.addEventListener('keyup', function (e) {
    var code = e.code || e.key;
    if (!KEYDIR[code]) return;
    held[code] = false; keyDirs();
  });
  function bladeTo(x, y) {
    var now = performance.now(), prev = trail[trail.length - 1];
    trail.push({ x: x, y: y, t: now });
    if (trail.length > 40) trail.shift();
    if (prev) {
      var len = Math.hypot(x - prev.x, y - prev.y);
      swipeSound(len, now - prev.t);
      if (len > 0.5) cutSegment(prev.x, prev.y, x, y);
    }
    kb.x = x; kb.y = y;
  }
  function pos(e) {
    var r = canvas.getBoundingClientRect(), sx = r.width ? W / r.width : 1, sy = r.height ? H / r.height : 1;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  }
  var down = false;
  canvas.addEventListener('pointerdown', function (e) {
    if (!running || paused) return;
    down = true; kb.on = false;
    try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
    var p = pos(e);
    resolveCombo();
    stroke = { cuts: 0, lastCut: 0, x: p.x, y: p.y };
    trail = [{ x: p.x, y: p.y, t: performance.now() }];
    if (e.cancelable) e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!running || paused) return;
    if (e.pointerType === 'mouse' ? !(e.buttons & 1) : !down) return;
    if (!stroke) stroke = { cuts: 0, lastCut: 0, x: 0, y: 0 };
    var p = pos(e);
    if (!trail.length) { trail.push({ x: p.x, y: p.y, t: performance.now() }); return; }
    bladeTo(p.x, p.y);
  });
  function endStroke() { down = false; resolveCombo(); }
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  document.addEventListener('visibilitychange', function () { if (document.hidden) showPause(); });

  /* ---------- loop ---------- */
  function step(now) {
    requestAnimationFrame(step);
    var rdt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    idleT += rdt;
    if (running && !paused) update(rdt);
    if (!paused) updateFx(rdt);
    if (!NODRAW) draw();
  }
  if (DEBUG) {
    window.__fruit = function () { return S; };
    window.__fruitDbg = { W: function () { return W; }, H: function () { return H; }, U: function () { return U; }, running: function () { return running; }, stages: STAGES, enter: function (ix) { S.objs.length = 0; S.queue.length = 0; S.boss = null; S.hold = null; enterStage(ix); } };
  }
  resize();
  requestAnimationFrame(function (now) { last = now; requestAnimationFrame(step); });
  draw();
})();
