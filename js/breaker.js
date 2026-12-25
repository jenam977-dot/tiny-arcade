/* Brick Breaker: eight hand-made walls ending at The Core, then endless
   Overdrive walls. Own loop (not a TA.run game); uses js/kit.js for sound
   and particles when it is there. */
(function () {
  'use strict';
  var DEBUG = /[?&]debug\b/.test(location.search);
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
  var levelOverlay = document.getElementById('levelOverlay');
  var nextLevelBtn = document.getElementById('nextLevelBtn');

  var TA = window.TA;
  var BEST_KEY = 'tinyarcade_breaker_best';
  function noop() {}
  var fx = TA && TA.Fx ? new TA.Fx() : { parts: [], burst: noop, spray: noop, ring: noop, text: noop, shake: noop, flash: noop, hitstop: noop, clear: noop, update: noop, draw: noop, shakeT: 0, shakeMag: 0, flashA: 0, stop: 0 };
  function sfx(name, p) { if (TA) TA.sfx(name, p); }
  function tone(o) { if (TA && TA.tone) try { TA.tone(o); } catch (e) {} }
  function buzz(ms) { if (TA) TA.buzz(ms); }
  if (TA) TA.bindMuteButton(document.getElementById('muteBtn'));
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }

  /* ---------- world (fixed logical size, scaled to the stage) ---------- */
  var WW = 420, HH = 640;
  var COLS = 10, CW = 40, X0 = 10, RH = 20, Y0 = 100, BW = 37, BH = 17;
  var CEIL = 80, PY = 566, PH = 12, BALL_R = 6, BASE_PW = 84, HIT_PAD = 8, NET_Y = 614, NET_WALLS = 3;
  var FINAL = 8, MAX_BALLS = 5, MAX_LIVES = 5;

  var TYPES = {
    g: { hp: 1, pts: 10, name: 'Glass', tip: 'One hit breaks it.' },
    a: { hp: 2, pts: 10, name: 'Armored', tip: 'Takes two hits. Watch it crack.' },
    f: { hp: 1, pts: 15, name: 'Fuse', tip: 'Blows up every brick around it.' },
    s: { hp: 0, pts: 0, name: 'Steel', tip: 'Never breaks. Bounce shots off it.' },
    d: { hp: 1, pts: 15, name: 'Drifter', tip: 'Its row slides side to side.' },
    p: { hp: 1, pts: 20, name: 'Prism', tip: 'Splits your ball in two.' },
    h: { hp: 1, pts: 20, name: 'Ghost', tip: 'Solid only while it glows.' },
    C: { name: 'The Core', tip: 'Hit it till it breaks. Dodge its embers.' }
  };
  var WALLS = [
    { name: 'First Light', intro: 'g', map: [
      '.gggggggg.',
      '...gggg...'] },
    { name: 'Plating', intro: 'a', caps: ['wide'], map: [
      '...aaaa...',
      'gggggggggg',
      'gg.a..a.gg'] },
    { name: 'Fuse Box', intro: 'f', caps: ['wide', 'triple'], map: [
      'gggg..gggg',
      'gfgg..ggfg',
      'gggg..gggg',
      '..aaffaa..',
      '.a.gggg.a.'] },
    { name: 'Steel Posts', intro: 's', caps: ['wide', 'triple', 'blaze'], map: [
      'gggggggggg',
      'gaggffggag',
      'g.s.gg.s.g',
      '..s....s..'] },
    { name: 'Drift', intro: 'd', caps: ['wide', 'triple', 'blaze', 'calm'], map: [
      'gg.gggg.gg',
      '..dddddd..',
      '..........',
      'aaaa..aaaa',
      '...dddd...',
      'f........f'] },
    { name: 'Prism Hall', intro: 'p', caps: ['wide', 'triple', 'blaze', 'calm', 'gem'], map: [
      'aaggggggaa',
      'g.gpggpg.g',
      'g.gggggg.g',
      'gs.aaaa.sg',
      '...gfgg...'] },
    { name: 'Haunt', intro: 'h', caps: ['wide', 'triple', 'blaze', 'calm', 'gem'], map: [
      'hhhh..hhhh',
      'g.g.gg.g.g',
      'hh.affa.hh',
      's........s'] },
    { name: 'The Core', intro: 'C', core: 12, caps: ['wide', 'triple', 'blaze', 'calm', 'gem'], map: [
      'aaaaaaaaaa',
      's..gggg..s',
      '..........',
      '..........',
      '.gfg..gfg.',
      's.aa..aa.s'] }
  ];
  var CAPS = {
    wide:   { color: '#4D8DFF', name: 'Wide', good: 'bigger paddle', cost: 'bricks score half', dur: 14 },
    triple: { color: '#A3E635', name: 'Triple', good: '3 balls, double points', cost: 'smaller paddle', dur: 0 },
    blaze:  { color: '#F472B6', name: 'Blaze', good: 'ball smashes through', cost: 'ball goes faster', dur: 7 },
    calm:   { color: '#35D9F2', name: 'Calm', good: 'ball slows down', cost: 'heat drops to x1', dur: 10 },
    gem:    { color: '#FFD166', name: 'Gem', good: '150 points x heat', cost: 'falls fast', dur: 0 }
  };
  var ZONES = [
    { a: '#8B5CF6', b: '#4D8DFF', top: '#120f2e', bot: '#080A12', glass: ['#8B5CF6', '#4D8DFF', '#35D9F2', '#F472B6', '#8B5CF6', '#4D8DFF'] },
    { a: '#35D9F2', b: '#A3E635', top: '#062026', bot: '#080A12', glass: ['#35D9F2', '#A3E635', '#4D8DFF', '#35D9F2', '#A3E635', '#4D8DFF'] },
    { a: '#F472B6', b: '#8B5CF6', top: '#24092a', bot: '#080A12', glass: ['#F472B6', '#8B5CF6', '#FFD166', '#F472B6', '#8B5CF6', '#FFD166'] },
    { a: '#FFD166', b: '#F472B6', top: '#2a1606', bot: '#0b0810', glass: ['#F472B6', '#8B5CF6', '#F472B6', '#8B5CF6', '#F472B6', '#8B5CF6'] }
  ];
  function zoneOf(w) {
    if (w > FINAL) return ZONES[(Math.floor((w - FINAL - 1) / 2)) % 3];
    return w <= 3 ? ZONES[0] : w <= 6 ? ZONES[1] : w === 7 ? ZONES[2] : ZONES[3];
  }

  /* ---------- screen ---------- */
  var W = 400, H = 600, dpr = 1, scale = 1, offX = 0, offY = 0;
  function resize() {
    var wrap = canvas.parentElement;
    var fs = document.fullscreenElement === wrap || document.webkitFullscreenElement === wrap || wrap.classList.contains('is-pseudo-fs');
    W = wrap.clientWidth || window.innerWidth || 400;
    if (fs) H = wrap.clientHeight || window.innerHeight || 640;
    else {
      var want = W * HH / WW;
      var maxH = Math.max(440, Math.min(780, (window.innerHeight || 800) * 0.8));
      H = Math.round(Math.max(420, Math.min(want, maxH)));
    }
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    scale = Math.min(W / WW, H / HH);
    offX = (W - WW * scale) / 2;
    offY = (H - HH * scale) / 2;
  }
  function worldX(e) {
    var r = canvas.getBoundingClientRect();
    return ((e.clientX - r.left) - offX) / scale;
  }

  /* ---------- state ---------- */
  var best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) {}
  var globalBest = null;
  if (window.TinyArcadeScores) {
    window.TinyArcadeScores.fetchBest('breaker', function (b) {
      globalBest = b;
      if (b !== null && finalGlobalBest) finalGlobalBest.textContent = b;
    });
  }
  var S = null;
  var paused = false, last = 0;
  var keys = { left: false, right: false };
  var lastInput = (('ontouchstart' in window) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) ? 'touch' : 'mouse';
  var ptr = { down: false, id: null, downInWait: false };
  var stars = [];
  (function () {
    var r = TA ? TA.rng(4242) : Math.random;
    for (var i = 0; i < 70; i++) stars.push({ x: r(), y: r(), z: 0.25 + r() * 0.75, tw: r() * 6.28 });
  })();

  function freshState() {
    return {
      state: 'ready', wall: 1, score: 0, lives: 3, heat: 0, t: 0, runT: 0,
      balls: [], bricks: [], rows: {}, core: null, embers: [], caps: [], pendingFuse: [],
      paddle: { x: WW / 2, w: BASE_PW, vx: 0, squash: 0, jam: 0 },
      phase: 'wait', phaseT: 0, aimT: 0, ramp: 0, stallT: 0,
      power: { wide: 0, blaze: 0, calm: 0 }, tripleOn: false,
      capCool: 4, seenCaps: {}, capBanner: null, banner: null, introCard: null,
      coreBeaten: false, wallsCleared: 0, overT: -1, overShown: false, newBest: false,
      bricksBroken: 0, bestHeat: 1, wallT: 0, info: null
    };
  }

  /* ---------- walls ---------- */
  function wallInfo(w) {
    if (w <= FINAL) return WALLS[w - 1];
    return genWall(w - FINAL);
  }
  /* Every breakable cell must connect to the open space under the wall
     through cells that are not steel, so no brick is ever sealed off. */
  function reachable(map) {
    var rows = map.length, seen = {}, q = [], c, r;
    for (c = 0; c < COLS; c++) q.push([c, rows]);
    while (q.length) {
      var p = q.pop(); c = p[0]; r = p[1];
      var k = c + ',' + r;
      if (seen[k] || c < 0 || c >= COLS || r < -1 || r > rows) continue;
      if (r >= 0 && r < rows && map[r][c] === 's') continue;
      seen[k] = 1;
      q.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
    }
    for (r = 0; r < rows; r++) for (c = 0; c < COLS; c++) {
      var ch = map[r][c];
      if (ch !== '.' && ch !== 's' && !seen[c + ',' + r]) return false;
    }
    return true;
  }
  var genCache = {};
  function genWall(n) {
    if (genCache[n]) return genCache[n];
    var rng = TA ? TA.rng(7000 + n * 131) : Math.random;
    var hasCore = n % 3 === 0;
    var map, tries = 0;
    do {
      map = [];
      var rows = hasCore ? 6 : 4 + Math.min(2, Math.floor(n / 3));
      for (var r = 0; r < rows; r++) {
        if (hasCore && (r === 2 || r === 3)) { map.push('..........'); continue; }
        var drift = !hasCore && r > 0 && rng() < 0.18;
        var half = '';
        for (var c = 0; c < 5; c++) {
          var x = rng(), ch;
          if (drift) ch = c >= 2 ? 'd' : '.';
          else if (x < 0.22) ch = '.';
          else if (x < 0.44) ch = 'g';
          else if (x < 0.66) ch = 'a';
          else if (x < 0.73) ch = 'f';
          else if (x < 0.79) ch = 'p';
          else if (x < 0.86) ch = 'h';
          else if (x < 0.89 && r > 1) ch = 's';
          else ch = 'g';
          half += ch;
        }
        map.push(half + half.split('').reverse().join(''));
      }
      tries++;
    } while (!reachable(map) && tries < 40);
    if (!reachable(map)) map = ['gggggggggg', 'aaaaaaaaaa', 'g.g.gg.g.g'];
    var info = { name: 'Overdrive ' + n, map: map, caps: ['wide', 'triple', 'blaze', 'calm', 'gem'] };
    if (hasCore) { info.core = 12 + n; info.name = 'Overdrive ' + n + ': Core'; }
    genCache[n] = info;
    return info;
  }

  function buildWall() {
    var info = wallInfo(S.wall), z = zoneOf(S.wall);
    S.info = info;
    S.bricks = [];
    S.rows = {};
    var map = info.map;
    /* hang each wall low enough that the ball reaches it quickly */
    S.yTop = Math.max(Y0, 330 - map.length * RH);
    for (var r = 0; r < map.length; r++) {
      var row = map[r], first = -1, lastC = -1;
      for (var c = 0; c < COLS; c++) {
        var ch = row[c];
        if (ch === '.') continue;
        var t = TYPES[ch];
        if (ch === 'd') { if (first < 0) first = c; lastC = c; }
        var bx = X0 + c * CW + (CW - BW) / 2;
        S.bricks.push({
          c: c, r: r, bx: bx, x: bx, y: S.yTop + r * RH, w: BW, h: BH,
          type: ch, hp: t.hp, max: t.hp, alive: true, flash: 0,
          color: ch === 'g' ? z.glass[r % z.glass.length] : null,
          drop: 0.05 * r + 0.02 * c
        });
      }
      if (first >= 0) {
        var free = Math.min(first, COLS - 1 - lastC);
        S.rows[r] = { amp: Math.min(1.5, free) * CW, ph: r * 1.7, sp: 0.9 + 0.1 * (r % 3) };
      }
    }
    S.core = null;
    if (info.core) {
      S.core = { x: WW / 2, y: S.yTop + 2 * RH + 1, w: 104, h: 37, hp: info.core, max: info.core, t: 0, fireT: 3.5, warn: 0, hit: 0, rebuilt: false, alive: true };
    }
    S.embers = []; S.caps = []; S.pendingFuse = [];
    S.wallT = 0; S.ramp = 0; S.stallT = 0;
    S.net = S.wall === 1 ? 2 : S.wall <= NET_WALLS ? 1 : 0;
    S.homing = false; S.lastFew = false;
    S.introCard = { type: info.intro || null, t: 0 };
    waitBall();
  }
  function breakablesLeft() {
    var n = 0;
    for (var i = 0; i < S.bricks.length; i++) { var b = S.bricks[i]; if (b.alive && b.type !== 's') n++; }
    return n;
  }

  /* ---------- balls ---------- */
  function baseSpeed() {
    var w = S.wall;
    return w <= FINAL ? 272 + 13 * (w - 1) : Math.min(460, 400 + 8 * (w - FINAL - 1));
  }
  function curSpeed() {
    return baseSpeed() * (1 + S.ramp) * (S.power.blaze > 0 ? 1.22 : 1) * (S.power.calm > 0 ? 0.75 : 1);
  }
  function waitBall() {
    S.balls = [{ x: S.paddle.x, y: PY - BALL_R - 1, vx: 0, vy: 0, stuck: true, trail: [] }];
    S.phase = 'wait';
    S.aimT = 0;
    ptr.downInWait = false;
  }
  /* The aim arrow sweeps slowly; the player picks the moment to fire. */
  function aimAngle() { return Math.sin(S.aimT * 2.2) * 0.85; }
  function launch() {
    if (!S || S.state !== 'play' || paused || S.phase !== 'wait') return;
    var b = S.balls[0], a = aimAngle(), sp = curSpeed();
    b.stuck = false;
    b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp;
    fixDir(b);
    S.phase = 'live';
    S.introCard = null;
    sfx('jump');
    fx.ring(b.x, b.y, '#35D9F2', 26, 0.3);
  }
  /* Never too flat (no endless side to side) and never dead vertical. */
  function fixDir(b) {
    var sp = Math.hypot(b.vx, b.vy) || curSpeed();
    var minY = 0.4 * sp;
    if (Math.abs(b.vy) < minY) {
      var sy = b.vy < 0 ? -1 : 1, sx = b.vx < 0 ? -1 : 1;
      b.vy = sy * minY; b.vx = sx * Math.sqrt(sp * sp - minY * minY);
    }
    if (Math.abs(b.vx) < 0.06 * sp) {
      var s2 = b.vx < 0 ? -1 : 1, nvx = 0.06 * sp;
      b.vx = s2 * nvx; b.vy = (b.vy < 0 ? -1 : 1) * Math.sqrt(sp * sp - nvx * nvx);
    }
  }
  function rotate(b, a) {
    var c = Math.cos(a), s = Math.sin(a), vx = b.vx;
    b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c;
  }
  function addBall(from, da) {
    if (S.balls.length >= MAX_BALLS) return;
    var nb = { x: from.x, y: from.y, vx: from.vx, vy: from.vy, stuck: false, trail: [] };
    rotate(nb, da); fixDir(nb);
    S.balls.push(nb);
  }

  /* ---------- scoring: heat climbs one step per 8 bricks, lost with a ball ---------- */
  function heatMult() { return Math.min(4, 1 + Math.floor(S.heat / 8)); }
  function mult() { return heatMult() * (S.power.wide > 0 ? 0.5 : 1) * (S.tripleOn ? 2 : 1); }
  function add(n) { S.score += Math.max(0, Math.round(n)); }

  /* ---------- bricks ---------- */
  function ghostSolid(b) { return ((S.t + b.c * 0.21 + b.r * 0.37) % 3.4) < 2.8; }
  function damage(b, ball, pierce) {
    if (b.type === 's') {
      b.flash = 0.15;
      tone({ f: 1500, f2: 1100, d: 0.05, type: 'triangle', v: 0.08 });
      return;
    }
    S.stallT = 0;
    b.hp -= pierce ? b.hp : 1;
    b.flash = 0.12;
    if (b.hp > 0) {
      add(TYPES[b.type].pts * mult());
      sfx('hit');
      fx.burst(b.x + b.w / 2, b.y + b.h / 2, '#c9d4ff', 6, 120, 2, 0.3);
      return;
    }
    breakBrick(b, ball);
  }
  function breakBrick(b, ball) {
    if (!b.alive) return;
    b.alive = false;
    S.bricksBroken++;
    var hm0 = heatMult();
    S.heat++;
    var pts = TYPES[b.type].pts * mult();
    add(pts);
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2, col = brickColor(b);
    fx.burst(cx, cy, col, 10, 200, 2.6, 0.45);
    fx.spray(cx, cy, col, 5, Math.PI / 2, 1.4, 140, 420);
    sfx('pop', Math.min(12, S.heat % 14));
    if (mult() >= 2) fx.text(cx, cy, '+' + Math.round(pts), col, 13);
    var hm = heatMult();
    if (hm > hm0) {
      fx.text(WW / 2, 250, 'HEAT x' + hm, '#FFD166', 22);
      if (hm === 3) fx.text(WW / 2, 276, 'glass shatters on touch', '#FFD166', 14);
      sfx('combo', hm * 2);
      if (hm > S.bestHeat) S.bestHeat = hm;
    }
    if (b.type === 'f') {
      fx.shake(5, 0.22); fx.ring(cx, cy, '#FFD166', 56, 0.35); sfx('boom'); buzz(25);
      S.pendingFuse.push({ c: b.c, r: b.r, t: 0.07 });
    } else if (b.type === 'p') {
      var src = ball && !ball.stuck ? ball : S.balls[0];
      if (src && !src.stuck) { addBall(src, 0.5); fx.ring(cx, cy, '#35D9F2', 40, 0.3); }
      tone({ f: 880, f2: 1760, d: 0.18, type: 'triangle', v: 0.14 });
    }
    checkClear();
    maybeCap(cx, cy);
  }
  function runFuses(dt) {
    if (!S.pendingFuse.length) return;
    for (var i = S.pendingFuse.length - 1; i >= 0; i--) {
      var f = S.pendingFuse[i];
      f.t -= dt;
      if (f.t > 0) continue;
      S.pendingFuse.splice(i, 1);
      for (var j = 0; j < S.bricks.length; j++) {
        var b = S.bricks[j];
        if (!b.alive || b.type === 's') continue;
        if (Math.abs(b.c - f.c) <= 1 && Math.abs(b.r - f.r) <= 1) breakBrick(b, null);
      }
      if (S.phase !== 'live') return;
    }
  }
  function brickColor(b) {
    switch (b.type) {
      case 'a': return '#b9c6e8';
      case 'f': return '#FFD166';
      case 's': return '#5b6378';
      case 'd': return '#A3E635';
      case 'p': return '#35D9F2';
      case 'h': return '#c4a5ff';
      default: return b.color || '#8B5CF6';
    }
  }
  function checkClear() {
    if (S.phase !== 'live') return;
    var done = S.core ? !S.core.alive : breakablesLeft() === 0;
    if (!done) return;
    var bonus = 100 + 50 * Math.min(S.wall, 12);
    var title = 'WALL ' + S.wall + ' CLEAR', sub = '+' + bonus + ' bonus';
    var finalWall = S.wall === FINAL;
    if (finalWall) {
      bonus = 1000 + 300 * S.lives;
      S.coreBeaten = true;
      title = 'CORE BROKEN!';
      sub = 'You beat all 8 walls  +' + bonus;
    } else if (S.wall > FINAL) {
      title = S.core ? 'CORE DOWN' : 'OVERDRIVE ' + (S.wall - FINAL) + ' CLEAR';
    }
    add(bonus);
    S.wallsCleared++;
    if ((S.wall === 3 || S.wall === 6) && S.lives < MAX_LIVES) { S.lives++; sub += '  \u00b7  +1 ball'; }
    S.phase = 'clear';
    S.phaseT = finalWall ? 3.4 : 1.7;
    S.banner = { title: title, sub: sub, t: 0, big: finalWall };
    S.caps = []; S.embers = [];
    for (var i = 0; i < S.balls.length; i++) fx.burst(S.balls[i].x, S.balls[i].y, '#ffffff', 12, 160, 2.4, 0.5);
    S.balls = [];
    sfx('win');
    if (finalWall) { tone({ f: 523, f2: 1046, d: 0.6, type: 'triangle', v: 0.14, at: 0.4 }); fx.flash('#FFD166', 0.4); fx.shake(8, 0.5); }
    else fx.flash('#ffffff', 0.12);
  }

  /* ---------- capsules: each one helps and costs ---------- */
  function maybeCap(x, y) {
    var list = S.info.caps;
    if (!list || S.capCool > 0 || S.caps.length || S.phase !== 'live') return;
    if (Math.random() > 0.18) return;
    var type = list[Math.floor(Math.random() * list.length)];
    if (type === 'triple' && S.balls.length > 2) type = 'wide';
    S.caps.push({ x: x, y: y, type: type, vy: type === 'gem' ? 190 : 115, t: 0 });
    S.capCool = 4;
    if (!S.seenCaps[type]) {
      S.seenCaps[type] = 1;
      S.capBanner = { type: type, t: 0 };
      tone({ f: 660, f2: 990, d: 0.12, type: 'sine', v: 0.1 });
    }
  }
  function catchCap(c) {
    var info = CAPS[c.type];
    sfx('power'); buzz(15);
    fx.ring(c.x, PY, info.color, 46, 0.35);
    fx.burst(c.x, PY, info.color, 14, 220, 2.6, 0.5);
    fx.text(c.x, PY - 26, info.name.toUpperCase(), info.color, 17);
    if (c.type === 'wide') S.power.wide = info.dur;
    else if (c.type === 'blaze') S.power.blaze = info.dur;
    else if (c.type === 'calm') { S.power.calm = info.dur; S.heat = 0; }
    else if (c.type === 'gem') { var g = 150 * heatMult(); add(g); fx.text(c.x, PY - 46, '+' + g, '#FFD166', 18); sfx('coin', 6); }
    else if (c.type === 'triple') {
      var src = null;
      for (var i = 0; i < S.balls.length; i++) if (!S.balls[i].stuck && (!src || S.balls[i].y < src.y)) src = S.balls[i];
      if (src) { addBall(src, 0.55); addBall(src, -0.55); S.tripleOn = true; }
    }
  }

  /* ---------- run flow ---------- */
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
    S = freshState();
    S.state = 'play';
    fx.clear();
    paused = false;
    overlay.classList.add('hidden');
    gameoverEl.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    if (levelOverlay) levelOverlay.classList.add('hidden');
    buildWall();
    sfx('select');
    last = performance.now();
    paintHud();
    bringIntoView();
  }
  function nextWall() {
    S.wall++;
    S.power.wide = 0; S.power.blaze = 0; S.power.calm = 0; S.tripleOn = false;
    S.paddle.jam = 0;
    buildWall();
    tone({ f: 330, f2: 660, d: 0.25, type: 'triangle', v: 0.12 });
  }
  function loseBall() {
    S.lives--;
    S.heat = 0;
    S.power.wide = 0; S.power.blaze = 0; S.power.calm = 0; S.tripleOn = false;
    S.caps = []; S.embers = [];
    sfx('hurt'); buzz(70);
    fx.shake(7, 0.3); fx.flash('#F472B6', 0.25);
    S.phase = 'lost';
    S.phaseT = 0.9;
    if (S.lives <= 0) endGame();
  }
  function endGame() {
    S.state = 'over';
    S.overT = 1.1;
    sfx('lose');
    buzz(120);
    paused = false;
    pauseOverlay.classList.add('hidden');
    var newBest = S.score > best;
    if (newBest) {
      best = S.score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {}
    }
    S.newBest = newBest;
    paintHud();
    finalScore.textContent = S.score;
    finalBest.textContent = best;
    if (finalGlobalBest) finalGlobalBest.textContent = globalBest === null ? '\u2014' : globalBest;
    var h2 = gameoverEl.querySelector('h2');
    if (h2) h2.textContent = S.coreBeaten ? 'Core broken!' : 'Game Over';
    var card = gameoverEl.querySelector('.overlay-card');
    var msg = gameoverEl.querySelector('.bb-over-msg');
    if (!msg && card && h2) {
      msg = document.createElement('p');
      msg.className = 'bb-over-msg';
      card.insertBefore(msg, h2.nextSibling);
    }
    if (msg) {
      var where = S.wall > FINAL ? 'You broke The Core and reached Overdrive ' + (S.wall - FINAL) + '.'
        : S.wall === FINAL ? 'You reached The Core and landed ' + (S.core ? S.core.max - S.core.hp : 0) + ' of ' + (S.core ? S.core.max : 12) + ' hits.'
        : 'You reached wall ' + S.wall + ' of 8: ' + WALLS[S.wall - 1].name + '.';
      msg.textContent = where + (newBest ? ' New best!' : '');
    }
    if (window.TinyArcadeScores && S.score > 0) {
      window.TinyArcadeScores.submitScore('breaker', S.score, function (b) {
        if (b !== null) {
          globalBest = b;
          if (finalGlobalBest) finalGlobalBest.textContent = b;
        }
      });
    }
  }
  function showOver() {
    S.overShown = true;
    gameoverEl.classList.remove('hidden');
    if (window.TAGamePage) try { window.TAGamePage.over(gameoverEl, S.newBest); } catch (e) {}
  }
  var hudCache = '';
  function paintHud() {
    var sc = S ? S.score : 0, lv = S ? Math.max(0, S.lives) : 3;
    var key = sc + '|' + lv + '|' + best;
    if (key === hudCache) return;
    hudCache = key;
    scoreEl.textContent = sc;
    livesEl.textContent = lv;
    bestEl.textContent = Math.max(best, sc);
  }

  function pauseGame() {
    if (!S || S.state !== 'play' || paused) return;
    paused = true;
    pauseOverlay.classList.remove('hidden');
  }
  function resumeGame() {
    if (!paused) return;
    paused = false;
    pauseOverlay.classList.add('hidden');
    last = performance.now();
  }

  /* ---------- update ---------- */
  function update(dt) {
    S.t += dt;
    S.runT += dt;
    S.wallT += dt;
    var p = S.paddle;
    var oldX = p.x;
    if (keys.left || keys.right) p.x += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 600 * dt;
    var tw = BASE_PW * (S.power.wide > 0 ? 1.45 : 1) * (S.tripleOn && S.balls.length > 1 ? 0.82 : 1) * (p.jam > 0 ? 0.7 : 1);
    p.w += (tw - p.w) * Math.min(1, dt * 10);
    p.x = clamp(p.x, p.w / 2, WW - p.w / 2);
    p.vx = (p.x - oldX) / Math.max(dt, 1e-3);
    p.squash = Math.max(0, p.squash - dt * 5);
    p.jam = Math.max(0, p.jam - dt);
    if (S.banner) S.banner.t += dt;
    if (S.capBanner) { S.capBanner.t += dt; if (S.capBanner.t > 3.2) S.capBanner = null; }
    if (S.introCard) S.introCard.t += dt;
    for (var bi = 0; bi < S.bricks.length; bi++) {
      var br = S.bricks[bi];
      if (br.flash > 0) br.flash -= dt;
      var row = S.rows[br.r];
      if (row && br.type === 'd') br.x = br.bx + Math.sin(S.t * row.sp + row.ph) * row.amp;
    }
    if (S.core && S.core.alive) {
      var co = S.core;
      co.t += dt;
      co.x = WW / 2 + Math.sin(co.t * 0.55) * 128;
      co.hit = Math.max(0, co.hit - dt);
    }

    if (S.phase === 'clear') {
      S.phaseT -= dt;
      if (S.phaseT <= 0) { S.banner = null; nextWall(); }
      return;
    }
    if (S.phase === 'lost') {
      S.phaseT -= dt;
      if (S.phaseT <= 0 && S.state === 'play') waitBall();
      return;
    }
    if (S.phase === 'wait') {
      S.aimT += dt;
      var b0 = S.balls[0];
      b0.x = p.x; b0.y = PY - BALL_R - 1;
      return;
    }

    /* live */
    S.stallT += dt;
    S.capCool -= dt;
    S.power.wide = Math.max(0, S.power.wide - dt);
    S.power.blaze = Math.max(0, S.power.blaze - dt);
    S.power.calm = Math.max(0, S.power.calm - dt);
    runFuses(dt);
    if (S.phase !== 'live') return;
    var sp = curSpeed();
    /* the last few bricks pull a rising ball toward them, so a wall never
       ends in a long hunt for one brick */
    var left = S.core ? 99 : breakablesLeft();
    S.lastFew = left > 0 && left <= 3;
    S.homing = S.lastFew || S.stallT > 8;
    for (var i = S.balls.length - 1; i >= 0; i--) {
      var b = S.balls[i];
      if (S.homing && (b.vy < 0 || S.stallT > 8)) homeBall(b, dt);
      var cur = Math.hypot(b.vx, b.vy) || sp;
      var k = (cur + (sp - cur) * Math.min(1, dt * 4)) / cur;
      b.vx *= k; b.vy *= k;
      var subs = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 3));
      for (var s = 0; s < subs; s++) {
        moveBall(b, dt / subs);
        if (b.dead || S.phase !== 'live') break;
      }
      if (S.phase !== 'live') return;
      b.trail.push(b.x, b.y);
      if (b.trail.length > 16) b.trail.splice(0, 2);
      if (b.dead) S.balls.splice(i, 1);
    }
    if (S.balls.length <= 1) S.tripleOn = false;
    if (!S.balls.length) { loseBall(); return; }
    for (var c = S.caps.length - 1; c >= 0; c--) {
      var cp = S.caps[c];
      cp.t += dt; cp.y += cp.vy * dt;
      if (cp.y + 9 >= PY && cp.y - 9 <= PY + PH && Math.abs(cp.x - p.x) <= p.w / 2 + 12) { S.caps.splice(c, 1); catchCap(cp); continue; }
      if (cp.y > HH + 12) { S.caps.splice(c, 1); sfx('miss'); }
    }
    if (S.core && S.core.alive) updateCore(dt);
    for (var e = S.embers.length - 1; e >= 0; e--) {
      var em = S.embers[e];
      em.y += em.vy * dt; em.t += dt;
      if (em.y + 7 >= PY && em.y - 7 <= PY + PH && Math.abs(em.x - p.x) <= p.w / 2 + 4) {
        S.embers.splice(e, 1);
        p.jam = 4;
        sfx('hit'); buzz(30); fx.shake(4, 0.2);
        fx.burst(em.x, PY, '#ff5d73', 12, 180, 2.4, 0.4);
        fx.text(p.x, PY - 24, 'JAMMED', '#ff5d73', 15);
        continue;
      }
      if (em.y > HH + 10) S.embers.splice(e, 1);
    }
  }

  function updateCore(dt) {
    var co = S.core;
    var rate = co.hp <= co.max / 2 ? 2.6 : 3.4;
    co.fireT -= dt;
    if (co.fireT < 0.7 && co.warn === 0) { co.warn = 1; tone({ f: 200, f2: 420, d: 0.5, type: 'sine', v: 0.06 }); }
    if (co.fireT <= 0) {
      co.fireT = rate; co.warn = 0;
      S.embers.push({ x: co.x, y: co.y + co.h, vy: 150, t: 0 });
      tone({ f: 300, f2: 120, d: 0.2, type: 'sawtooth', v: 0.08 });
    }
    if (!co.rebuilt && co.hp <= co.max / 2) {
      co.rebuilt = true;
      var made = 0, r = 4, z = zoneOf(S.wall);
      for (var c = 0; c < COLS; c++) {
        var taken = false;
        for (var i = 0; i < S.bricks.length; i++) { var b = S.bricks[i]; if (b.alive && b.r === r && b.c === c) taken = true; }
        if (taken) continue;
        var bx = X0 + c * CW + (CW - BW) / 2;
        var nb = { c: c, r: r, bx: bx, x: bx, y: S.yTop + r * RH, w: BW, h: BH, type: 'g', hp: 1, max: 1, alive: true, flash: 0.3, color: z.glass[c % 2], drop: 0 };
        var near = false;
        for (var j = 0; j < S.balls.length; j++) {
          var bl = S.balls[j];
          if (bl.x + BALL_R > nb.x - 4 && bl.x - BALL_R < nb.x + nb.w + 4 && bl.y + BALL_R > nb.y - 4 && bl.y - BALL_R < nb.y + nb.h + 4) near = true;
        }
        if (near) continue;
        S.bricks.push(nb); made++;
      }
      if (made) { fx.text(WW / 2, 300, 'THE CORE REBUILDS', '#FFD166', 18); sfx('spring'); }
    }
  }

  function hitRect(b, x, y, w, h, resolve) {
    var cx = clamp(b.x, x, x + w), cy = clamp(b.y, y, y + h);
    var dx = b.x - cx, dy = b.y - cy;
    if (dx * dx + dy * dy >= BALL_R * BALL_R) return false;
    if (!resolve) return true;
    var ox = (w / 2 + BALL_R) - Math.abs(b.x - (x + w / 2));
    var oy = (h / 2 + BALL_R) - Math.abs(b.y - (y + h / 2));
    if (ox < oy) { var sx = b.x < x + w / 2 ? -1 : 1; b.x += sx * ox; b.vx = sx * Math.abs(b.vx); }
    else { var sy = b.y < y + h / 2 ? -1 : 1; b.y += sy * oy; b.vy = sy * Math.abs(b.vy); }
    return true;
  }
  var lastWallSnd = -1;
  function wallBounce(b) {
    if (S.t - lastWallSnd > 0.07) { lastWallSnd = S.t; tone({ f: 520, f2: 380, d: 0.035, type: 'sine', v: 0.05 }); }
    if (S.stallT > 10) rotate(b, (Math.random() - 0.5) * 0.35);
    fixDir(b);
  }
  function moveBall(b, dt) {
    var p = S.paddle;
    var py0 = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); wallBounce(b); }
    if (b.x > WW - BALL_R) { b.x = WW - BALL_R; b.vx = -Math.abs(b.vx); wallBounce(b); }
    if (b.y < CEIL + BALL_R) { b.y = CEIL + BALL_R; b.vy = Math.abs(b.vy); wallBounce(b); }
    /* paddle: forgiving box; where it lands sets the angle (edges steer most) */
    var hw = p.w / 2 + HIT_PAD;
    if (b.vy > 0 && py0 + BALL_R <= PY + 4 && b.y + BALL_R >= PY && b.x >= p.x - hw && b.x <= p.x + hw) {
      var rel = clamp((b.x - p.x) / (p.w / 2 + HIT_PAD * 0.5), -1, 1);
      var sp = Math.hypot(b.vx, b.vy);
      var ang = rel * 1.05;
      b.vx = sp * Math.sin(ang); b.vy = -Math.abs(sp * Math.cos(ang));
      b.y = PY - BALL_R - 0.5;
      if (S.stallT > 10) rotate(b, (Math.random() - 0.5) * 0.3);
      fixDir(b);
      S.ramp = Math.min(S.wall === 1 ? 0.06 : 0.1, S.ramp + 0.01);
      p.squash = 1;
      var edge = Math.abs(rel);
      tone({ f: 380 + edge * 260, f2: 240 + edge * 200, d: 0.06, type: 'triangle', v: 0.14 });
      fx.spray(b.x, PY, '#35D9F2', 5, -Math.PI / 2 + ang, 0.9, 160, 300);
      if (edge > 0.75) fx.ring(b.x, PY, '#35D9F2', 18, 0.2);
    }
    var co = S.core;
    if (co && co.alive && hitRect(b, co.x - co.w / 2, co.y, co.w, co.h, true)) {
      fixDir(b);
      if (co.hit <= 0) {
        co.hit = 0.15;
        co.hp -= S.power.blaze > 0 ? 2 : 1;
        S.stallT = 0;
        S.heat++;
        add(50 * mult());
        fx.shake(4, 0.15); fx.hitstop(0.04);
        fx.burst(b.x, b.y, '#FFD166', 12, 220, 2.8, 0.45);
        tone({ f: 140, f2: 70, d: 0.18, type: 'square', v: 0.16 });
        sfx('hit');
        if (co.hp <= 0) {
          co.hp = 0; co.alive = false;
          fx.burst(co.x, co.y + co.h / 2, '#FFD166', 40, 360, 3.4, 0.9);
          fx.burst(co.x, co.y + co.h / 2, '#F472B6', 30, 300, 3, 0.8);
          fx.ring(co.x, co.y + co.h / 2, '#ffffff', 140, 0.6);
          sfx('boom'); buzz(90);
          for (var q = 0; q < S.bricks.length; q++) {
            var bb = S.bricks[q];
            if (bb.alive && bb.type !== 's') { bb.alive = false; add(TYPES[bb.type].pts); fx.burst(bb.x + bb.w / 2, bb.y + bb.h / 2, brickColor(bb), 5, 160, 2, 0.4); }
          }
          checkClear();
          return;
        }
      }
    }
    var pierce = S.power.blaze > 0;
    var hot = heatMult() >= 3;
    var resolved = false;
    for (var i = 0; i < S.bricks.length; i++) {
      var br = S.bricks[i];
      if (!br.alive) continue;
      if (br.type === 'h' && !ghostSolid(br)) continue;
      var solid = br.type === 's' || !(pierce || (hot && br.type === 'g'));
      if (solid && resolved) continue;
      if (!hitRect(b, br.x, br.y, br.w, br.h, solid)) continue;
      if (solid) { resolved = true; fixDir(b); if (br.type === 's' && S.stallT > 10) rotate(b, (Math.random() - 0.5) * 0.35); }
      damage(br, b, pierce || (hot && br.type === 'g'));
      if (S.phase !== 'live') return;
    }
    if (S.net > 0 && b.vy > 0 && b.y + BALL_R >= NET_Y) {
      S.net--;
      b.y = NET_Y - BALL_R; b.vy = -Math.abs(b.vy); fixDir(b);
      sfx('spring'); buzz(20);
      fx.burst(b.x, NET_Y, '#A3E635', 18, 220, 2.4, 0.5);
      fx.text(b.x, NET_Y - 24, 'SAVED BY THE NET', '#A3E635', 14);
    }
    if (b.y - BALL_R > HH + 10) b.dead = true;
  }
  function homeBall(b, dt) {
    var bestB = null, bd = 1e9;
    for (var i = 0; i < S.bricks.length; i++) {
      var br = S.bricks[i];
      if (!br.alive || br.type === 's') continue;
      var d = Math.hypot(br.x + br.w / 2 - b.x, br.y + br.h / 2 - b.y);
      if (d < bd) { bd = d; bestB = br; }
    }
    var tx, ty;
    if (S.core && S.core.alive) { tx = S.core.x; ty = S.core.y + S.core.h / 2; }
    else if (bestB) { tx = bestB.x + bestB.w / 2; ty = bestB.y + bestB.h / 2; }
    else return;
    var want = Math.atan2(ty - b.y, tx - b.x);
    var have = Math.atan2(b.vy, b.vx);
    var d2 = want - have;
    while (d2 > Math.PI) d2 -= 2 * Math.PI;
    while (d2 < -Math.PI) d2 += 2 * Math.PI;
    var turn = clamp(d2, -1.1 * dt, 1.1 * dt);
    rotate(b, turn);
  }

  /* ---------- drawing ---------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  }
  function glow(x, y, r, color, a) {
    var gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); ctx.restore();
  }
  function font(size, weight) { ctx.font = (weight || '800') + ' ' + size + 'px system-ui, "Segoe UI", Roboto, sans-serif'; }
  function txt(s, x, y, size, color, align, weight) {
    font(size, weight);
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function hexA(c, a) {
    var n = parseInt(c.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function drawBackground(z, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, z.top); g.addColorStop(1, z.bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var px = S ? (S.paddle.x - WW / 2) : 0;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var x = ((s.x * W - px * s.z * 0.12 * scale) % W + W) % W;
      var y = ((s.y * H + t * 10 * s.z * scale) % H + H) % H;
      ctx.globalAlpha = 0.25 + 0.35 * s.z * (0.6 + 0.4 * Math.sin(t * 1.3 + s.tw));
      ctx.fillStyle = s.z > 0.8 ? z.a : '#c9d4ff';
      ctx.fillRect(x, y, 1.2 + s.z, 1.2 + s.z);
    }
    ctx.globalAlpha = 1;
  }
  function drawField(z, t) {
    /* the playfield: a slow hex lattice that leans with the paddle */
    var g = ctx.createLinearGradient(0, 0, 0, HH);
    g.addColorStop(0, hexA(z.a, 0.07)); g.addColorStop(1, 'rgba(8,10,18,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, CEIL - 2, WW, HH - CEIL + 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, CEIL, WW, HH - CEIL); ctx.clip();
    var px = S ? (S.paddle.x - WW / 2) * 0.06 : 0;
    var hs = 26, hh = hs * 0.866;
    var oy = (t * 8) % (hh * 2);
    ctx.strokeStyle = hexA(z.b, 0.07);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var row = -1; row < 18; row++) {
      for (var col = -1; col < 13; col++) {
        var cx = col * hs * 1.5 - px, cy = CEIL + row * hh * 2 + (col % 2 ? hh : 0) + oy - hh * 2;
        for (var k = 0; k < 6; k++) {
          var a = k * Math.PI / 3;
          var x = cx + Math.cos(a) * hs * 0.55, y = cy + Math.sin(a) * hs * 0.55;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
    }
    ctx.stroke();
    var by = CEIL + ((t * 40) % (HH + 200)) - 100;
    var lg = ctx.createLinearGradient(0, by - 60, 0, by + 60);
    lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.5, hexA(z.a, 0.05)); lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, by - 60, WW, 120);
    ctx.restore();
    ctx.fillStyle = hexA(z.a, 0.55);
    ctx.fillRect(0, CEIL - 2, WW, 2);
    ctx.fillStyle = hexA(z.a, 0.3);
    ctx.fillRect(0, CEIL, 2, HH - CEIL);
    ctx.fillRect(WW - 2, CEIL, 2, HH - CEIL);
    var tz = ctx.createLinearGradient(0, PY + 24, 0, HH);
    tz.addColorStop(0, 'rgba(0,0,0,0)'); tz.addColorStop(1, hexA(z.b, 0.08));
    ctx.fillStyle = tz; ctx.fillRect(0, PY + 24, WW, HH - PY - 24);
  }

  function drawBrick(b, z, t, ox, oy, alpha) {
    var x = b.x + (ox || 0), y = b.y + (oy || 0), w = b.w, h = b.h;
    var col = brickColor(b);
    var A = alpha == null ? 1 : alpha;
    ctx.globalAlpha = A;
    if (b.type === 'h') {
      var solid = !S || ghostSolid(b);
      ctx.globalAlpha = A * (solid ? 0.95 : 0.25);
      ctx.fillStyle = hexA('#8B5CF6', solid ? 0.55 : 0.15);
      rr(x, y, w, h, 5); ctx.fill();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#d9c8ff'; ctx.lineWidth = 1.5;
      rr(x + 1, y + 1, w - 2, h - 2, 4); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + w / 2 - 6, y + 6, 3, 3); ctx.fillRect(x + w / 2 + 3, y + 6, 3, 3);
    } else if (b.type === 's') {
      var sg = ctx.createLinearGradient(x, y, x, y + h);
      sg.addColorStop(0, '#6b748c'); sg.addColorStop(1, '#2a3042');
      ctx.fillStyle = sg; rr(x, y, w, h, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 6, y + 4); ctx.lineTo(x + w - 6, y + h - 4); ctx.moveTo(x + w - 6, y + 4); ctx.lineTo(x + 6, y + h - 4); ctx.stroke();
      ctx.fillStyle = '#9aa3bd';
      ctx.fillRect(x + 3, y + 3, 2, 2); ctx.fillRect(x + w - 5, y + 3, 2, 2); ctx.fillRect(x + 3, y + h - 5, 2, 2); ctx.fillRect(x + w - 5, y + h - 5, 2, 2);
    } else {
      var g = ctx.createLinearGradient(x, y, x, y + h);
      if (b.type === 'a') { g.addColorStop(0, '#dfe6fb'); g.addColorStop(1, '#6c7aa3'); }
      else if (b.type === 'f') { g.addColorStop(0, '#3a2a10'); g.addColorStop(1, '#1d1408'); }
      else { g.addColorStop(0, col); g.addColorStop(1, hexA(col, 0.55)); }
      ctx.fillStyle = g; rr(x, y, w, h, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x + 4, y + 2.5, w - 8, 3);
      if (b.type === 'a') {
        ctx.strokeStyle = 'rgba(30,40,70,0.55)'; ctx.lineWidth = 1;
        rr(x + 3, y + 3, w - 6, h - 6, 3); ctx.stroke();
        if (b.hp < b.max) {
          ctx.strokeStyle = '#141a2e'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x + w * 0.3, y + 2); ctx.lineTo(x + w * 0.45, y + h * 0.5); ctx.lineTo(x + w * 0.38, y + h - 2);
          ctx.moveTo(x + w * 0.45, y + h * 0.5); ctx.lineTo(x + w * 0.7, y + h * 0.35); ctx.stroke();
        }
      } else if (b.type === 'f') {
        ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 1.5;
        rr(x + 0.75, y + 0.75, w - 1.5, h - 1.5, 5); ctx.stroke();
        ctx.fillStyle = '#FFD166';
        for (var k = 0; k < 3; k++) ctx.fillRect(x + 7 + k * 9, y + h / 2 - 1, 5, 2);
        var sp = 0.5 + 0.5 * Math.sin(t * 9 + b.c);
        glow(x + w - 6, y + 4, 7, '#FFD166', (0.4 + 0.5 * sp) * A);
      } else if (b.type === 'd') {
        ctx.fillStyle = 'rgba(8,20,4,0.7)';
        ctx.beginPath(); ctx.moveTo(x + 6, y + h / 2); ctx.lineTo(x + 11, y + h / 2 - 4); ctx.lineTo(x + 11, y + h / 2 + 4); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + w - 6, y + h / 2); ctx.lineTo(x + w - 11, y + h / 2 - 4); ctx.lineTo(x + w - 11, y + h / 2 + 4); ctx.fill();
      } else if (b.type === 'p') {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = A * 0.85;
        ctx.beginPath(); ctx.moveTo(x + w / 2, y + 2); ctx.lineTo(x + w / 2 + 7, y + h / 2); ctx.lineTo(x + w / 2, y + h - 2); ctx.lineTo(x + w / 2 - 7, y + h / 2); ctx.fill();
        glow(x + w / 2, y + h / 2, 14, '#35D9F2', (0.35 + 0.2 * Math.sin(t * 4 + b.c)) * A);
      }
    }
    if (b.flash > 0) {
      ctx.globalAlpha = Math.min(1, b.flash * 6) * A;
      ctx.fillStyle = '#ffffff'; rr(x, y, w, h, 5); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawCore(co, t) {
    var cx = co.x, cy = co.y + co.h / 2;
    var pulse = 0.5 + 0.5 * Math.sin(t * (co.warn ? 14 : 3));
    glow(cx, cy, 70, co.warn ? '#ff5d73' : '#FFD166', 0.25 + 0.25 * pulse);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.8);
    ctx.strokeStyle = hexA('#FFD166', 0.7); ctx.lineWidth = 2.5;
    for (var k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(0, 0, 30, k * 1.047, k * 1.047 + 0.6); ctx.stroke(); }
    ctx.rotate(-t * 0.8);
    var w = co.w / 2, h = co.h / 2;
    var g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, co.hit > 0 ? '#ffffff' : '#ffe7a3'); g.addColorStop(0.5, '#F472B6'); g.addColorStop(1, '#5b1a4a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w, 0); ctx.lineTo(-w + 16, -h); ctx.lineTo(w - 16, -h); ctx.lineTo(w, 0); ctx.lineTo(w - 16, h); ctx.lineTo(-w + 16, h); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff4d6'; ctx.lineWidth = 1.5; ctx.stroke();
    /* it watches the paddle */
    var look = S ? clamp((S.paddle.x - cx) / 120, -1, 1) * 6 : 0;
    ctx.fillStyle = '#1a0614';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = co.warn ? '#ff5d73' : '#FFD166';
    ctx.beginPath(); ctx.arc(look, 1, 5 + pulse * 1.5, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(look - 2, -2, 2, 2);
    ctx.restore();
    var n = co.max, pw = Math.min(6, 60 / n), tot = n * pw;
    for (var i = 0; i < n; i++) {
      ctx.fillStyle = i < co.hp ? '#FFD166' : 'rgba(255,255,255,0.15)';
      ctx.fillRect(cx - tot / 2 + i * pw + 1, cy + 12, pw - 2, 3);
    }
  }
  function drawCap(c, t) {
    var info = CAPS[c.type];
    var x = c.x, y = c.y;
    glow(x, y, 22, info.color, 0.5);
    ctx.fillStyle = '#0b0f1c';
    rr(x - 16, y - 8, 32, 16, 8); ctx.fill();
    ctx.strokeStyle = info.color; ctx.lineWidth = 2;
    rr(x - 16, y - 8, 32, 16, 8); ctx.stroke();
    ctx.fillStyle = info.color;
    var s = Math.sin(t * 6 + c.t * 3);
    if (c.type === 'wide') { ctx.fillRect(x - 10, y - 2, 20, 4); ctx.fillRect(x - 12, y - 4, 2, 8); ctx.fillRect(x + 10, y - 4, 2, 8); }
    else if (c.type === 'triple') { for (var k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(x + k * 7, y + (k === 0 ? -1 : 1), 2.6, 0, 6.28); ctx.fill(); } }
    else if (c.type === 'blaze') { ctx.beginPath(); ctx.moveTo(x - 4, y + 5); ctx.lineTo(x, y - 6 - s); ctx.lineTo(x + 4, y + 5); ctx.fill(); }
    else if (c.type === 'calm') { ctx.fillRect(x - 8, y - 3, 16, 2); ctx.fillRect(x - 5, y + 1, 10, 2); }
    else if (c.type === 'gem') { ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y); ctx.fill(); }
  }
  function drawPaddle(p, t) {
    var x = p.x, w = p.w, sq = p.squash;
    var h = PH * (1 - sq * 0.3), y = PY + PH * sq * 0.3;
    var tilt = clamp(p.vx / 2500, -0.08, 0.08);
    var col = S && S.power.wide > 0 ? '#4D8DFF' : p.jam > 0 ? '#ff5d73' : '#35D9F2';
    glow(x, PY + 14, w * 0.7, col, 0.22);
    ctx.save();
    ctx.translate(x, y + h / 2);
    ctx.rotate(tilt);
    var g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#f5f7ff'); g.addColorStop(1, '#8a95b8');
    ctx.fillStyle = g;
    rr(-w / 2, -h / 2, w, h, h / 2); ctx.fill();
    /* bright tips: the edges steer hardest */
    ctx.fillStyle = col;
    rr(-w / 2, -h / 2, 14, h, h / 2); ctx.fill();
    rr(w / 2 - 14, -h / 2, 14, h, h / 2); ctx.fill();
    ctx.fillStyle = hexA(col, 0.9);
    ctx.fillRect(-6, -h / 2 + 3, 12, h - 6);
    var fl = 3 + Math.sin(t * 30) * 1.5;
    ctx.fillStyle = hexA(col, 0.5);
    ctx.beginPath(); ctx.moveTo(-w / 4 - 4, h / 2); ctx.lineTo(-w / 4, h / 2 + fl + 3); ctx.lineTo(-w / 4 + 4, h / 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w / 4 - 4, h / 2); ctx.lineTo(w / 4, h / 2 + fl + 3); ctx.lineTo(w / 4 + 4, h / 2); ctx.fill();
    ctx.restore();
  }
  function drawBall(b, t) {
    var blaze = S && S.power.blaze > 0;
    var col = blaze ? '#F472B6' : S && S.heat >= 16 ? '#FFD166' : '#35D9F2';
    for (var i = 0; i < b.trail.length; i += 2) {
      var k = (i / 2 + 1) / (b.trail.length / 2 + 1);
      ctx.globalAlpha = k * (blaze ? 0.6 : 0.35);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(b.trail[i], b.trail[i + 1], BALL_R * (0.4 + 0.6 * k) * (blaze ? 1.3 : 1), 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    glow(b.x, b.y, blaze ? 26 : 18, col, 0.6);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, 6.2832); ctx.fill();
    ctx.fillStyle = hexA(col, 0.8);
    ctx.beginPath(); ctx.arc(b.x + 1.5, b.y + 1.5, BALL_R * 0.55, 0, 6.2832); ctx.fill();
  }
  function drawAim(b, t) {
    var a = aimAngle();
    var dx = Math.sin(a), dy = -Math.cos(a);
    ctx.save();
    ctx.strokeStyle = 'rgba(53,217,242,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(b.x + dx * 12, b.y + dy * 12); ctx.lineTo(b.x + dx * 64, b.y + dy * 64); ctx.stroke();
    ctx.setLineDash([]);
    var hx = b.x + dx * 70, hy = b.y + dy * 70;
    ctx.fillStyle = '#35D9F2';
    ctx.beginPath();
    ctx.moveTo(hx + dx * 8, hy + dy * 8);
    ctx.lineTo(hx - dy * 6, hy + dx * 6);
    ctx.lineTo(hx + dy * 6, hy - dx * 6);
    ctx.fill();
    ctx.restore();
  }
  function controlText() {
    if (lastInput === 'keys') return 'Press Space to launch';
    if (lastInput === 'mouse') return 'Click to launch';
    return 'Lift your finger to launch';
  }
  function moveText() {
    if (lastInput === 'keys') return '\u2190 \u2192 move the paddle';
    if (lastInput === 'mouse') return 'Move the mouse to steer';
    return 'Drag anywhere to steer';
  }
  function drawSample(type, x, y) {
    if (type === 'C') {
      ctx.fillStyle = '#F472B6';
      ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 14, y - 9); ctx.lineTo(x + 14, y - 9); ctx.lineTo(x + 22, y); ctx.lineTo(x + 14, y + 9); ctx.lineTo(x - 14, y + 9); ctx.fill();
      ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.28); ctx.fill();
      return;
    }
    var z = zoneOf(S.wall);
    drawBrick({ type: type, x: x - BW / 2, y: y - BH / 2, w: BW, h: BH, hp: 1, max: type === 'a' ? 2 : 1, c: 0, r: 0, flash: 0, color: z.glass[0] }, z, S.t, 0, 0, 1);
  }
  function drawIntro(t) {
    var ic = S.introCard;
    if (!ic) return;
    var a = ease(ic.t * 3);
    var info = S.info;
    var isNew = ic.type && ic.type !== 'g';
    var cy = 404, ch = isNew ? 118 : 100;
    var z = zoneOf(S.wall);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.84)';
    rr(36, cy - ch / 2, WW - 72, ch, 14); ctx.fill();
    ctx.strokeStyle = hexA(z.a, 0.6); ctx.lineWidth = 1.5;
    rr(36, cy - ch / 2, WW - 72, ch, 14); ctx.stroke();
    var top = cy - ch / 2;
    var label = S.wall <= FINAL ? 'WALL ' + S.wall + ' OF ' + FINAL : 'BEYOND THE CORE';
    txt(label, WW / 2, top + 18, 11, hexA(z.a, 0.95), 'center', '800');
    txt(info.name, WW / 2, top + 40, 24, '#f5f7ff', 'center', '900');
    var goal = S.core ? 'Break The Core: ' + S.core.hp + ' hits' : 'Break all ' + breakablesLeft() + ' bricks';
    if (isNew) {
      var tp = TYPES[ic.type];
      drawSample(ic.type, 88, top + 75);
      ctx.globalAlpha = a;
      txt('NEW: ' + tp.name, 118, top + 68, 14, '#FFD166', 'left', '800');
      txt(tp.tip, 118, top + 85, 12, '#c9cee0', 'left', '600');
      txt(goal, WW / 2, top + 105, 12, '#9aa2b8', 'center', '700');
    } else {
      txt(goal, WW / 2, top + 64, 14, '#c9cee0', 'center', '700');
      txt(S.wall === 1 ? moveText() : 'Heat climbs as you break bricks', WW / 2, top + 83, 12, '#9aa2b8', 'center', '600');
    }
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 5);
    txt(controlText(), WW / 2, PY + 32, 14, '#35D9F2', 'center', '800');
    ctx.globalAlpha = 1;
  }
  function drawHud(z) {
    ctx.fillStyle = 'rgba(8,10,18,0.55)';
    ctx.fillRect(0, 0, WW, CEIL - 2);
    var label = S.wall <= FINAL ? 'WALL ' + S.wall + '/' + FINAL : 'OVERDRIVE ' + (S.wall - FINAL);
    txt(label, 14, 22, 15, '#f5f7ff', 'left', '900');
    txt(S.wall <= FINAL ? S.info.name : (S.core ? 'Core wall' : 'Endless'), 14, 41, 12, hexA(z.a, 0.95), 'left', '700');
    var goal = S.core ? (S.core.alive ? 'Core ' + S.core.hp + '/' + S.core.max : 'Core down') : breakablesLeft() + ' left';
    txt(goal, WW / 2, 21, 15, '#f5f7ff', 'center', '800');
    for (var i = 1; i <= FINAL; i++) {
      var dx = WW / 2 - (FINAL - 1) * 7 + (i - 1) * 14, on = i < S.wall;
      ctx.fillStyle = i === S.wall ? '#FFD166' : on ? hexA(z.a, 0.9) : 'rgba(255,255,255,0.16)';
      if (i === FINAL) { ctx.beginPath(); ctx.moveTo(dx, 36); ctx.lineTo(dx + 5, 41); ctx.lineTo(dx, 46); ctx.lineTo(dx - 5, 41); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(dx, 41, 3.5, 0, 6.28); ctx.fill(); }
    }
    var hm = heatMult(), m = mult();
    var frac = hm >= 4 ? 1 : (S.heat % 8) / 8;
    var mx = WW - 14;
    var mstr = 'x' + (m % 1 ? m.toFixed(1) : m);
    txt(mstr, mx, 21, 18, m > 1 ? '#FFD166' : m < 1 ? '#4D8DFF' : '#c9cee0', 'right', '900');
    txt('HEAT', mx - 40, 22, 10, '#9aa2b8', 'right', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(mx - 92, 36, 92, 6);
    var hg = ctx.createLinearGradient(mx - 92, 0, mx, 0);
    hg.addColorStop(0, '#F472B6'); hg.addColorStop(1, '#FFD166');
    ctx.fillStyle = hg;
    ctx.fillRect(mx - 92, 36, 92 * frac, 6);
    for (var l = 0; l < S.lives; l++) {
      ctx.fillStyle = '#35D9F2';
      ctx.beginPath(); ctx.arc(mx - 4 - l * 11, 52, 3.5, 0, 6.28); ctx.fill();
    }
    var chips = [];
    if (S.power.wide > 0) chips.push(['WIDE ' + Math.ceil(S.power.wide), '#4D8DFF']);
    if (S.power.blaze > 0) chips.push(['BLAZE ' + Math.ceil(S.power.blaze), '#F472B6']);
    if (S.power.calm > 0) chips.push(['CALM ' + Math.ceil(S.power.calm), '#35D9F2']);
    if (S.tripleOn) chips.push(['TRIPLE', '#A3E635']);
    if (S.paddle.jam > 0) chips.push(['JAMMED', '#ff5d73']);
    if (S.homing) chips.push(['BALL SEEKS BRICKS', '#FFD166']);
    var cx = 14;
    for (var c = 0; c < chips.length; c++) {
      font(10, '800');
      var tw = ctx.measureText(chips[c][0]).width + 12;
      ctx.fillStyle = hexA(chips[c][1], 0.2); rr(cx, 55, tw, 16, 8); ctx.fill();
      txt(chips[c][0], cx + tw / 2, 63.5, 10, chips[c][1], 'center', '800');
      cx += tw + 6;
    }
  }
  function drawCapBanner() {
    var cb = S.capBanner;
    if (!cb) return;
    var info = CAPS[cb.type];
    var a = Math.min(1, cb.t * 4, (3.2 - cb.t) * 3);
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = 'rgba(8,10,18,0.85)';
    rr(30, 486, WW - 60, 48, 12); ctx.fill();
    ctx.strokeStyle = hexA(info.color, 0.8); ctx.lineWidth = 1.5;
    rr(30, 486, WW - 60, 48, 12); ctx.stroke();
    txt(info.name.toUpperCase() + ' capsule: catch it?', WW / 2, 502, 13, info.color, 'center', '900');
    txt('+ ' + info.good + '    \u2212 ' + info.cost, WW / 2, 521, 12, '#c9cee0', 'center', '600');
    ctx.globalAlpha = 1;
  }
  function drawBanner() {
    var bn = S.banner;
    if (!bn) return;
    var a = ease(bn.t * 3);
    var y = 300;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.72)';
    ctx.fillRect(0, y - 46, WW, bn.big ? 112 : 84);
    font(bn.big ? 38 : 30, '900');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    var sc = 0.8 + 0.2 * a;
    ctx.save(); ctx.translate(WW / 2, y - 10); ctx.scale(sc, sc);
    ctx.strokeText(bn.title, 0, 0);
    var g = ctx.createLinearGradient(-120, 0, 120, 0);
    g.addColorStop(0, '#FFD166'); g.addColorStop(1, '#F472B6');
    ctx.fillStyle = g; ctx.fillText(bn.title, 0, 0);
    ctx.restore();
    txt(bn.sub, WW / 2, y + 22, 14, '#f5f7ff', 'center', '700');
    if (bn.big) txt('Overdrive walls next. How far can you go?', WW / 2, y + 48, 12, '#c9cee0', 'center', '600');
    ctx.globalAlpha = 1;
  }
  function drawSidePanels(z) {
    /* wide screens only: the wall map on the left, capsules met on the right */
    var room = offX / scale;
    if (room < 150) return;
    var lx = -Math.min(room, 260) + 28, rx = WW + 28;
    txt('THE WALLS', lx, 120, 12, hexA(z.a, 0.95), 'left', '900');
    for (var i = 1; i <= FINAL; i++) {
      var y = 148 + (i - 1) * 30, cur = S.wall === i, done = S.wall > i;
      ctx.fillStyle = cur ? '#FFD166' : done ? hexA(z.a, 0.9) : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(lx + 6, y, 5, 0, 6.28); ctx.fill();
      txt(i + '. ' + WALLS[i - 1].name, lx + 20, y, 13, cur ? '#f5f7ff' : done ? '#c9cee0' : '#6c7488', 'left', cur ? '800' : '600');
    }
    if (S.wall > FINAL) txt('Overdrive ' + (S.wall - FINAL), lx + 20, 148 + FINAL * 30, 13, '#FFD166', 'left', '800');
    txt('CAPSULES', rx, 120, 12, hexA(z.a, 0.95), 'left', '900');
    var n = 0;
    for (var k in CAPS) {
      if (!S.seenCaps[k]) continue;
      var y2 = 152 + n * 48, info = CAPS[k];
      drawCap({ x: rx + 16, y: y2, type: k, t: 0 }, S.t);
      txt(info.name, rx + 40, y2 - 9, 13, info.color, 'left', '800');
      txt('+ ' + info.good, rx + 40, y2 + 6, 11, '#c9cee0', 'left', '600');
      txt('\u2212 ' + info.cost, rx + 40, y2 + 20, 11, '#9aa2b8', 'left', '600');
      n++;
    }
    if (!n) txt('Catch one to learn it.', rx, 148, 12, '#6c7488', 'left', '600');
  }
  function drawEmber(em, t) {
    glow(em.x, em.y, 16, '#ff5d73', 0.6);
    ctx.fillStyle = '#ffd0d6';
    ctx.beginPath(); ctx.arc(em.x, em.y, 5, 0, 6.28); ctx.fill();
    ctx.fillStyle = 'rgba(255,93,115,0.4)';
    ctx.beginPath(); ctx.moveTo(em.x - 4, em.y - 2); ctx.lineTo(em.x, em.y - 16 - Math.sin(t * 20) * 3); ctx.lineTo(em.x + 4, em.y - 2); ctx.fill();
  }

  var attract = { x: WW / 2, y: 420, vx: 150, vy: -210, px: WW / 2, t: 0 };
  function draw() {
    var t = S ? S.t : attract.t;
    var z = zoneOf(S ? S.wall : 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground(z, t);
    var sx = 0, sy = 0;
    if (fx.shakeT > 0) { sx = (Math.random() - 0.5) * fx.shakeMag * 2; sy = (Math.random() - 0.5) * fx.shakeMag * 2; }
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (offX + sx * scale), dpr * (offY + sy * scale));
    drawField(z, t);
    if (!S) { drawAttract(t); return; }
    var i;
    var dropping = S.phase === 'wait' && S.wallT < 1.2;
    for (i = 0; i < S.bricks.length; i++) {
      var b = S.bricks[i];
      if (!b.alive) continue;
      if (dropping) {
        var k = ease((S.wallT - b.drop) * 2.5);
        drawBrick(b, z, t, 0, -(1 - k) * 120, k);
      } else drawBrick(b, z, t);
    }
    if (S.lastFew && S.phase === 'live') {
      for (i = 0; i < S.bricks.length; i++) {
        var hb = S.bricks[i];
        if (!hb.alive || hb.type === 's') continue;
        var ph = (t * 1.6 + i * 0.3) % 1;
        ctx.globalAlpha = (1 - ph) * 0.8;
        ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2;
        rr(hb.x - ph * 10, hb.y - ph * 8, hb.w + ph * 20, hb.h + ph * 16, 7); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    if (S.net > 0) {
      var na = 0.55 + 0.25 * Math.sin(t * 3);
      ctx.save();
      ctx.globalAlpha = na;
      ctx.strokeStyle = '#A3E635'; ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.moveTo(4, NET_Y); ctx.lineTo(WW - 4, NET_Y); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 0.7;
      txt(S.net > 1 ? 'SAFETY NET x' + S.net : 'SAFETY NET', WW - 10, NET_Y + 12, 9, '#A3E635', 'right', '800');
      ctx.globalAlpha = 1;
    }
    if (S.core && S.core.alive) drawCore(S.core, t);
    for (i = 0; i < S.embers.length; i++) drawEmber(S.embers[i], t);
    for (i = 0; i < S.caps.length; i++) drawCap(S.caps[i], t);
    drawPaddle(S.paddle, t);
    for (i = 0; i < S.balls.length; i++) drawBall(S.balls[i], t);
    if (S.phase === 'wait' && S.state === 'play' && S.balls[0]) drawAim(S.balls[0], t);
    fx.draw(ctx);
    drawHud(z);
    if (S.phase === 'wait' && S.state === 'play') drawIntro(t);
    drawCapBanner();
    drawBanner();
    if (S.state === 'over' && !S.overShown) {
      ctx.globalAlpha = clamp(1.1 - S.overT, 0, 1) * 0.9;
      ctx.fillStyle = 'rgba(8,10,18,0.75)';
      ctx.fillRect(0, 296, WW, 68);
      txt('OUT OF BALLS', WW / 2, 330, 30, '#F472B6', 'center', '900');
      ctx.globalAlpha = 1;
    }
    drawSidePanels(z);
    if (fx.flashA > 0) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = fx.flashA; ctx.fillStyle = fx.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    }
  }
  function drawAttract(t) {
    /* title screen: the first wall hangs there and a ball plays itself */
    var z = ZONES[0];
    var map = WALLS[0].map;
    for (var r = 0; r < map.length; r++) for (var c = 0; c < COLS; c++) {
      if (map[r][c] === '.') continue;
      var bx = X0 + c * CW + (CW - BW) / 2, by = Y0 + r * RH + Math.sin(t * 1.5 + c * 0.5) * 2;
      drawBrick({ type: 'g', x: bx, y: by, w: BW, h: BH, hp: 1, max: 1, c: c, r: r, flash: 0, color: z.glass[r] }, z, t);
    }
    drawPaddle({ x: attract.px, w: BASE_PW, vx: 0, squash: 0, jam: 0 }, t);
    drawBall({ x: attract.x, y: attract.y, trail: [] }, t);
  }
  function idleTick(dt) {
    var a = attract;
    a.t += dt;
    a.x += a.vx * dt; a.y += a.vy * dt;
    if (a.x < 10 || a.x > WW - 10) { a.vx *= -1; a.x = clamp(a.x, 10, WW - 10); }
    if (a.y < 180) a.vy = Math.abs(a.vy);
    if (a.y > PY - BALL_R) a.vy = -Math.abs(a.vy);
    a.px += (a.x - a.px) * Math.min(1, dt * 6);
  }

  /* ---------- loop ---------- */
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    var skipDraw = DEBUG && window.__breakerNoDraw;
    if (!S) { idleTick(dt); if (!skipDraw) draw(); return; }
    if (!paused) {
      if (fx.stop > 0) fx.stop -= dt;
      else if (S.state === 'play') update(dt);
      else if (S.state === 'over') {
        S.t += dt;
        if (S.overT > 0) { S.overT -= dt; if (S.overT <= 0 && !S.overShown) showOver(); }
      }
      fx.update(dt);
    }
    paintHud();
    if (!skipDraw) draw();
  }

  /* ---------- input: the paddle sits exactly under the finger or mouse ---------- */
  function playing() { return S && S.state === 'play' && !paused; }
  function paddleTo(x) {
    if (!playing()) return;
    var p = S.paddle;
    p.x = clamp(x, p.w / 2, WW - p.w / 2);
  }
  canvas.addEventListener('pointerdown', function (e) {
    lastInput = e.pointerType === 'mouse' ? 'mouse' : 'touch';
    if (!playing()) return;
    ptr.down = true; ptr.id = e.pointerId;
    if (S.phase === 'wait') ptr.downInWait = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    paddleTo(worldX(e));
    if (e.cancelable) e.preventDefault();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!playing()) return;
    if (e.pointerType === 'mouse' || ptr.down) paddleTo(worldX(e));
  });
  function ptrUp(e) {
    if (!ptr.down) return;
    ptr.down = false;
    /* a finger still down from the last wall only launches once the new
       wall has been on screen for a moment */
    if (playing() && S.phase === 'wait' && (ptr.downInWait || S.aimT > 0.6) && e.type === 'pointerup') launch();
    ptr.downInWait = false;
  }
  canvas.addEventListener('pointerup', ptrUp);
  canvas.addEventListener('pointercancel', ptrUp);
  function keyName(e) { return e.code || e.key; }
  document.addEventListener('keydown', function (e) {
    var k = keyName(e), key = e.key;
    var tg = e.target;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
    if (key === 'p' || key === 'P' || k === 'KeyP' || key === 'Escape' || k === 'Escape') {
      if (paused) resumeGame(); else pauseGame();
      return;
    }
    if (k === 'ArrowLeft' || k === 'KeyA' || key === 'a' || key === 'A') { keys.left = true; lastInput = 'keys'; e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'KeyD' || key === 'd' || key === 'D') { keys.right = true; lastInput = 'keys'; e.preventDefault(); }
    else if (k === 'Space' || key === ' ' || k === 'ArrowUp' || k === 'KeyW' || key === 'w') {
      if (e.repeat) { e.preventDefault(); return; }
      if (!S || S.state === 'ready' || (S.state === 'over' && S.overShown)) {
        if (k === 'Space' || key === ' ') { start(); e.preventDefault(); }
        return;
      }
      if (S.state === 'play') { if (lastInput === 'touch') lastInput = 'keys'; launch(); e.preventDefault(); }
    }
  });
  document.addEventListener('keyup', function (e) {
    var k = keyName(e), key = e.key;
    if (k === 'ArrowLeft' || k === 'KeyA' || key === 'a' || key === 'A') keys.left = false;
    if (k === 'ArrowRight' || k === 'KeyD' || key === 'd' || key === 'D') keys.right = false;
  });

  pauseBtn.addEventListener('click', pauseGame);
  resumeBtn.addEventListener('click', resumeGame);
  pauseRestartBtn.addEventListener('click', function () { pauseOverlay.classList.add('hidden'); start(); });
  if (nextLevelBtn) nextLevelBtn.addEventListener('click', function () { levelOverlay.classList.add('hidden'); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseGame(); });
  startBtn.addEventListener('click', start);
  restartBtn.addEventListener('click', start);
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', function () { requestAnimationFrame(resize); });
  document.addEventListener('webkitfullscreenchange', function () { requestAnimationFrame(resize); });

  if (DEBUG) {
    window.__breaker = function () { return S; };
    window.__breakerInfo = { WW: WW, HH: HH, PY: PY, PH: PH, CEIL: CEIL, BALL_R: BALL_R, WALLS: WALLS, FINAL: FINAL, reachable: reachable, genWall: genWall, view: function () { return { scale: scale, offX: offX, offY: offY, W: W, H: H }; } };
  }

  resize();
  bestEl.textContent = best;
  requestAnimationFrame(function (now) { last = now; requestAnimationFrame(frame); });
  draw();
})();
