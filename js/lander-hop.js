/* Moonpad Hop — a thumb-friendly lander game. Hold the left half of the
   screen to fire the left thruster (you drift left), the right half for the
   right thruster, both halves to rise straight up. Hop from pad to pad on a
   chain of rugged moons, land slowly and level, refuel on every pad. Each
   moon adds one new thing (bonus pads, wind, low gravity, caves, moving pads,
   cargo); the seventh stop is the mothership dock, then the deep-sky moons go
   on for score. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, L = TA.lerp, W = 400, H = 640, TAU = Math.PI * 2, STEP = 10, N = W / STEP + 1;
  var G0 = 52, TU = 62, TL = 72, BURN = 7, FOOT_DX = 12, FOOT_DY = 13, BODY_R = 11, ROPE = 34, CMASS = 0.45;
  var HOPS = 3, SY = 46; /* SY: the mothership hangs this far below the HUD */
  var MOONS = [
    { name: 'Pebble', feat: {}, a: '#35D9F2', b: '#4D8DFF', sky: '#0d1433', rock: '#1b2550', rock2: '#0b0f22', planet: '#4D8DFF', ring: '#35D9F2',
      goal: 'Hop to 3 pads. Land slowly.' },
    { name: 'Gale', feat: { wind: 1 }, a: '#F472B6', b: '#8B5CF6', sky: '#1a0d2c', rock: '#3a1d45', rock2: '#140a1c', planet: '#F472B6', ring: '#FFD166',
      goal: 'Wind pushes you. Lean into it.' },
    { name: 'Drift', feat: { lowg: 1 }, a: '#8B5CF6', b: '#35D9F2', sky: '#120d33', rock: '#2a2058', rock2: '#0d0a22', planet: '#8B5CF6', ring: '#35D9F2',
      goal: 'Low gravity: slow to fall, slow to stop.' },
    { name: 'Hollow', feat: { cave: 1 }, a: '#A3E635', b: '#35D9F2', sky: '#0b1a1c', rock: '#1d3a34', rock2: '#081412', planet: '#A3E635', ring: '#35D9F2',
      goal: 'Caves: mind the ceiling.' },
    { name: 'Carousel', feat: { moving: 1 }, a: '#FFD166', b: '#F472B6', sky: '#1d130b', rock: '#40301c', rock2: '#140d06', planet: '#FFD166', ring: '#F472B6',
      goal: 'Moving pads over crystal pits.' },
    { name: 'Haul', feat: { cargo: 1 }, a: '#4D8DFF', b: '#A3E635', sky: '#0b1430', rock: '#1f2e5c', rock2: '#0a1024', planet: '#A3E635', ring: '#4D8DFF',
      goal: 'Carry the cargo pod to each pad.' }
  ];
  var DOCK = { name: 'Mothership', a: '#FFD166', b: '#35D9F2', sky: '#0a0c1e', rock: '#252a4a', rock2: '#0a0c18', planet: '#35D9F2', ring: '#FFD166',
    goal: 'Rise gently into the docking bay.' };
  var DEEP_NAMES = ['Umbra', 'Vesper', 'Quill', 'Cinder', 'Hush', 'Lumen', 'Brine', 'Ashen', 'Mote', 'Rime', 'Ember', 'Gloam'];
  var DEEP_PAL = [
    { a: '#35D9F2', b: '#F472B6', sky: '#0c1028', rock: '#232850', rock2: '#0a0c1c', planet: '#F472B6', ring: '#35D9F2' },
    { a: '#A3E635', b: '#8B5CF6', sky: '#0d1220', rock: '#263a3a', rock2: '#0a1212', planet: '#8B5CF6', ring: '#A3E635' },
    { a: '#F472B6', b: '#FFD166', sky: '#1c0c20', rock: '#3c1e3e', rock2: '#120814', planet: '#FFD166', ring: '#F472B6' },
    { a: '#FFD166', b: '#4D8DFF', sky: '#14110a', rock: '#3a3018', rock2: '#100c04', planet: '#4D8DFF', ring: '#FFD166' }
  ];
  var CALL = {
    bonus: { t: 'BONUS PAD', l: 'x2 and x3 pads are harder to reach. Worth it?', c: '#FFD166' },
    wind: { t: 'WIND', l: 'Gusts push you sideways. Watch the streaks.', c: '#F472B6' },
    lowg: { t: 'LOW GRAVITY', l: 'You fall slowly, but you also stop slowly.', c: '#8B5CF6' },
    cave: { t: 'CAVES', l: 'Rock above and below. Fly low and steady.', c: '#A3E635' },
    moving: { t: 'MOVING PADS', l: 'Match the pad\'s speed. Crystals below break you.', c: '#FFD166' },
    cargo: { t: 'CARGO POD', l: 'It hangs on a rope. Deliver it for a big bonus.', c: '#4D8DFF' },
    dock: { t: 'THE MOTHERSHIP', l: 'Rise slowly into the glowing bay to dock.', c: '#35D9F2' },
    deep: { t: 'DEEP SKY', l: 'Every moon mixes everything. How far can you go?', c: '#F472B6' }
  };

  var S, clock = 0, starsA = null;

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function mix(h1, h2, t) {
    var a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
    var r = Math.round(L(a >> 16 & 255, b >> 16 & 255, t)), gg = Math.round(L(a >> 8 & 255, b >> 8 & 255, t)), bb = Math.round(L(a & 255, b & 255, t));
    return 'rgb(' + r + ',' + gg + ',' + bb + ')';
  }
  function ri(r, a, b) { return Math.round(a + r() * (b - a)); }
  function snap(v) { return Math.round(v / STEP) * STEP; }
  function smooth(t) { t = C(t, 0, 1); return t * t * (3 - 2 * t); }
  function plays() { return TA.store.get('tinyarcade_plays_lander-hop', 0) || 0; }
  function isTouch() { return S && S.input ? S.input === 'touch' : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }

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
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* own sounds */
  var snd = {
    thrust: function (n, low) { TA.tone({ noise: true, f: low ? 520 : 760 + n * 260, f2: 260, d: 0.09, v: 0.035 + n * 0.022 }); },
    lift: function () { TA.tone({ f: 180, f2: 420, d: 0.16, type: 'triangle', v: 0.12 }); },
    land: function (p) { TA.tone({ f: TA.note(p, 392), d: 0.12, type: 'triangle', v: 0.16 }); TA.tone({ f: TA.note(p + 2, 392), d: 0.18, type: 'triangle', v: 0.14, at: 0.08 }); TA.tone({ f: TA.note(p + 4, 392), d: 0.24, type: 'square', v: 0.08, at: 0.16 }); },
    feather: function () { [0, 2, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s + 3, 523), d: 0.16, type: 'sine', v: 0.14, at: i * 0.05 }); }); },
    refuel: function () { for (var i = 0; i < 5; i++) TA.tone({ f: 300 + i * 90, d: 0.05, type: 'square', v: 0.05, at: 0.3 + i * 0.07 }); },
    low: function () { TA.tone({ f: 880, d: 0.06, type: 'square', v: 0.07 }); TA.tone({ f: 660, d: 0.06, type: 'square', v: 0.06, at: 0.08 }); },
    alert: function () { TA.tone({ f: 660, d: 0.09, type: 'triangle', v: 0.15 }); TA.tone({ f: 990, d: 0.14, type: 'triangle', v: 0.13, at: 0.09 }); },
    moon: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.3, type: 'triangle', v: 0.12, at: i * 0.11 }); }); },
    bump: function () { TA.tone({ f: 140, f2: 90, d: 0.08, type: 'triangle', v: 0.12 }); TA.tone({ noise: true, f: 900, f2: 200, d: 0.06, v: 0.08 }); },
    hook: function () { TA.tone({ f: 1200, f2: 700, d: 0.05, type: 'square', v: 0.07 }); },
    crate: function () { TA.tone({ f: 200, f2: 70, d: 0.2, type: 'sawtooth', v: 0.14 }); TA.tone({ noise: true, f: 2400, f2: 300, d: 0.18, v: 0.14 }); },
    dock: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.32, type: 'square', v: 0.09, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.32, type: 'triangle', v: 0.1, at: i * 0.1 }); }); }
  };

  /* ---------- the run ---------- */
  function newRun(g) {
    var prevInput = S ? S.input : null;
    S = {
      seed: Math.floor(g.rng() * 1e9), hopNo: 0, moon: 0, k: 0, ships: 3, maxShips: 5,
      p: null, hop: null, crate: null, phase: 'fly', phaseT: 0, ht: 0,
      ptrs: {}, inL: false, inR: false, thrT: 0, lowT: 0, windT: 0, noFuelT: 0,
      card: null, callout: null, seen: {}, docked: false, deep: 0,
      pads: 0, feathers: 0, streak: 0, bestStreak: 0, crashes: 0, delivered: 0, bonusPads: 0,
      fade: 0, msg: '', msgT: 0, input: prevInput, tutor: g.mode !== 'daily' && plays() <= 3, liftedOnce: false,
      trail: [], dust: 0
    };
    g.stat('lvl', 1);
    startMoon(g, 0, true);
  }

  function moonInfo(m) {
    if (m < MOONS.length) return MOONS[m];
    if (m === MOONS.length) return DOCK;
    var j = m - MOONS.length - 1, pal = DEEP_PAL[j % DEEP_PAL.length];
    var r = TA.rng(S.seed + 7177 * (j + 1));
    var pool = ['wind', 'lowg', 'cave', 'moving', 'cargo'], feat = {}, n = Math.min(3, 1 + Math.floor(j / 2) + (r() < 0.5 ? 1 : 0));
    var layouts = 0;
    while (Object.keys(feat).length < n) {
      var f = pool[Math.floor(r() * pool.length)];
      if ((f === 'cave' || f === 'moving') && layouts) continue;
      if (f === 'cave' || f === 'moving') layouts++;
      feat[f] = 1;
    }
    return { name: DEEP_NAMES[j % DEEP_NAMES.length] + (j >= DEEP_NAMES.length ? ' ' + (Math.floor(j / DEEP_NAMES.length) + 1) : ''), feat: feat, a: pal.a, b: pal.b, sky: pal.sky, rock: pal.rock, rock2: pal.rock2, planet: pal.planet, ring: pal.ring, deep: j + 1,
      goal: 'Deep sky moon ' + (j + 1) + ': ' + Object.keys(feat).map(function (k) { return { wind: 'wind', lowg: 'low gravity', cave: 'caves', moving: 'moving pads', cargo: 'cargo' }[k]; }).join(', ') + '.' };
  }
  function isDock() { return S.moon === MOONS.length; }
  function hopsIn(m) { return m === MOONS.length ? 1 : HOPS; }
  function difficulty() {
    if (S.moon < MOONS.length) return S.moon * 0.12 + S.k * 0.04;
    var j = S.moon - MOONS.length - 1;
    return Math.min(1.2, 0.66 + Math.max(0, j) * 0.1 + S.k * 0.03);
  }
  function safeV() { var m = S.moon; if (m < MOONS.length) return [88, 80, 78, 74, 72, 72][m]; return Math.max(50, 68 - 3 * (m - MOONS.length)); }
  function safeH() { var m = S.moon; return m < 2 ? 62 : m < MOONS.length ? 56 : Math.max(38, 52 - 1.5 * (m - MOONS.length)); }

  function startMoon(g, m, first) {
    S.moon = m; S.k = 0;
    S.info = moonInfo(m);
    g.stat('lvl', m + 1);
    S.card = { t: 0, first: !!first };
    snd.moon();
    buildHop(g, true);
    if (S.info.deep === 1) queueCall('deep');
    if (m === MOONS.length) queueCall('dock');
  }

  function queueCall(id) {
    if (S.seen[id]) return;
    S.seen[id] = 1;
    S.callQ = S.callQ || [];
    S.callQ.push(id);
  }

  function buildHop(g, fresh) {
    S.hopNo++;
    var info = { seed: S.seed + S.hopNo * 7919, d: difficulty(), feat: S.info.feat || {}, first: S.moon === 0 && S.k === 0, dock: isDock(),
      forceBonus: S.moon === 0 && S.k === 2, moonIdx: S.moon, deep: S.info.deep || 0 };
    S.hop = genHop(info);
    S.ht = 0;
    var f = S.hop.feat;
    for (var key in f) if (f[key]) queueCall(key);
    if (S.hop.hasBonus) queueCall('bonus');
    placeLander(g, fresh);
  }

  function placeLander(g, fresh) {
    var pad = S.hop.pads[0];
    var x = (pad.x0 + pad.x1) / 2;
    S.p = { x: x, y: pad.y - FOOT_DY, vx: 0, vy: 0, tilt: 0, rest: { kind: 'pad', pad: pad }, fuel: S.hop.fuelMax, alive: true, flick: 0, blink: 0 };
    S.crate = S.hop.cargo ? { x: x, y: pad.y - 7, vx: 0, vy: 0, on: true, rest: true, lost: false } : null;
    S.noFuelT = 0; S.trail.length = 0;
    S.phase = 'fly'; S.phaseT = 0;
  }

  /* ---------- level generation ---------- */
  function genHop(info) {
    var r = TA.rng(info.seed), d = C(info.d, 0, 1.2), feat = info.feat, i;
    var h = { g: G0, ts: 1, wind: null, ground: new Array(N), ceil: null, pads: [], plats: [], hazard: [], cargo: !!feat.cargo && !info.dock,
      ship: null, layout: 'normal', craters: [], far1: [], far2: [], feat: {}, fuelMax: 100, hasBonus: false };
    if (feat.lowg && !info.dock) { h.g = 25; h.ts = 0.6; h.feat.lowg = 1; }
    if (feat.wind || (info.dock && false)) {
      h.feat.wind = 1;
      h.wind = { base: (r() < 0.5 ? -1 : 1) * L(13, 26, C(d, 0, 1)) * (0.85 + r() * 0.2) * h.ts, gust: (6 + r() * 7) * h.ts, w: 0.8 + r() * 0.7, ph: r() * TAU };
    }
    if (h.cargo) { h.feat.cargo = 1; h.fuelMax = 125; }
    if (h.feat.lowg) h.fuelMax = Math.max(h.fuelMax, 120);
    if (info.dock) genDock(h, r, d);
    else if (feat.moving) { genMoving(h, r, d); h.feat.moving = 1; }
    else if (feat.cave) { genCave(h, r, d); h.feat.cave = 1; }
    else genNormal(h, r, d, info);
    if (!info.first && !info.dock && r() < 0.5) mirror(h);
    if (info.deep) h.fuelMax = Math.round(h.fuelMax * Math.max(0.68, 1 - 0.05 * info.deep));
    if (h.feat.lowg && h.feat.moving) h.fuelMax = Math.max(h.fuelMax, 125); /* slow pads in low gravity take longer to catch */
    /* decoration */
    for (i = 0; i < 9; i++) h.craters.push({ x: r() * W, dy: 18 + r() * 60, rx: 6 + r() * 14, ry: 2 + r() * 4 });
    var b1 = r() * TAU, b2 = r() * TAU;
    for (i = 0; i <= 20; i++) {
      h.far1.push(300 + Math.sin(i * 0.7 + b1) * 30 + Math.sin(i * 1.9 + b2) * 14 + r() * 10);
      h.far2.push(370 + Math.sin(i * 0.5 + b2) * 26 + Math.sin(i * 1.3 + b1) * 12 + r() * 8);
    }
    return h;
  }

  function span(c, w) { var x0 = snap(c - w / 2); return { x0: x0, x1: x0 + snap(w) }; }
  function setFlat(h, x0, x1, y) { for (var i = Math.round(x0 / STEP); i <= Math.round(x1 / STEP); i++) if (i >= 0 && i < N) h.ground[i] = y; }
  function noiseFn(r) { var p1 = r() * TAU, p2 = r() * TAU; return function (x) { return 7 * Math.sin(x * 0.09 + p1) + 4 * Math.sin(x * 0.23 + p2) + (r() - 0.5) * 8; }; }
  function knotY(knots, x) {
    for (var k = 0; k < knots.length - 1; k++) {
      var a = knots[k], b = knots[k + 1];
      if (x >= a[0] && x <= b[0]) return L(a[1], b[1], smooth((x - a[0]) / Math.max(1, b[0] - a[0])));
    }
    return knots[knots.length - 1][1];
  }

  function genNormal(h, r, d, info) {
    var dd = C(d, 0, 1);
    var Ly = ri(r, 490, 560), Lp = span(60, 80);
    var Gw = info.first ? 100 : snap(L(100, 64, dd)), Gc = info.first ? 280 : ri(r, 300, 335), Gy = info.first ? Ly - ri(r, 0, 20) : ri(r, 440, 560);
    var G = span(Gc, Gw);
    if (G.x1 > 390) { G.x0 -= G.x1 - 390; G.x1 = 390; }
    var bonus = null;
    if (!info.first && (info.forceBonus || (info.moonIdx >= 1 && r() < 0.6))) bonus = info.forceBonus ? 'peak' : (dd > 0.25 && r() < 0.45 ? 'pillar' : 'peak');
    var ridgeX = bonus === 'pillar' ? ri(r, 150, 175) : ri(r, 175, 225);
    var ridgeH = info.first ? 24 : L(55, 200, dd) * (0.75 + r() * 0.35);
    if (bonus === 'pillar') ridgeH *= 0.55;
    if (info.forceBonus) ridgeH = Math.max(ridgeH, 90);
    var Ry = Math.max(235, Math.min(Ly, Gy) - ridgeH);
    var v1 = ri(r, 0, 40), v2 = ri(r, 0, 40), nz = noiseFn(r);
    var knots = [[Lp.x1, Ly], [(Lp.x1 + ridgeX) / 2, Math.min(605, Ly + v1)], [ridgeX, Ry], [(ridgeX + G.x0) / 2, Math.min(605, Gy + v2)], [G.x0, Gy]];
    for (var i = 0; i < N; i++) {
      var x = i * STEP, y;
      if (x <= Lp.x0) y = Ly - (Lp.x0 - x) * 1.4 + nz(x) * 0.4;
      else if (x >= G.x1) y = Gy - (x - G.x1) * 1.4 + nz(x) * 0.4;
      else if (x <= Lp.x1) y = Ly;
      else if (x >= G.x0) y = Gy;
      else {
        var fade = C(Math.min(x - Lp.x1, G.x0 - x) / 24, 0, 1);
        y = knotY(knots, x) + nz(x) * fade;
      }
      h.ground[i] = C(y, 200, 612);
    }
    setFlat(h, Lp.x0, Lp.x1, Ly); setFlat(h, G.x0, G.x1, Gy);
    h.pads.push({ x0: Lp.x0, x1: Lp.x1, y: Ly, kind: 'launch', mult: 1 });
    h.pads.push({ x0: G.x0, x1: G.x1, y: Gy, kind: 'goal', mult: 1 });
    if (bonus === 'peak') {
      var w = snap(L(50, 40, dd)), x0 = C(snap(ridgeX - w / 2), Lp.x1 + 30, G.x0 - w - 30), top = Math.round(Ry - 6);
      setFlat(h, x0, x0 + w, top);
      var il = Math.round(x0 / STEP) - 1, ir = Math.round((x0 + w) / STEP) + 1;
      h.ground[il] = Math.max(h.ground[il], top + 20); h.ground[ir] = Math.max(h.ground[ir], top + 20);
      h.pads.push({ x0: x0, x1: x0 + w, y: top, kind: 'bonus', mult: 2 });
      h.hasBonus = true;
      setFlat(h, Lp.x0, Lp.x1, Ly); setFlat(h, G.x0, G.x1, Gy);
    } else if (bonus === 'pillar') {
      var pc = G.x0 - 40, ptop = Math.max(215, Gy - ri(r, 150, 190));
      setFlat(h, pc - 20, pc + 20, ptop);
      h.pads.push({ x0: pc - 20, x1: pc + 20, y: ptop, kind: 'bonus', mult: 3 });
      h.hasBonus = true;
    }
  }

  function genCave(h, r, d) {
    var dd = C(d, 0, 1), i, x;
    var Ly = ri(r, 500, 555), Lp = span(60, 80);
    var Gy = ri(r, 505, 565), G = span(ri(r, 300, 330), snap(L(96, 66, dd)));
    if (G.x1 > 390) { G.x0 -= G.x1 - 390; G.x1 = 390; }
    var floor = Math.max(Ly, Gy) + ri(r, 5, 28), nz = noiseFn(r), moundX = ri(r, 170, 240), moundH = ri(r, 15, 45);
    for (i = 0; i < N; i++) {
      x = i * STEP;
      var y;
      if (x <= Lp.x0) y = Ly - (Lp.x0 - x) * 1.4;
      else if (x >= G.x1) y = Gy - (x - G.x1) * 0.6;
      else if (x <= Lp.x1) y = Ly;
      else if (x >= G.x0) y = Gy;
      else {
        var fade = C(Math.min(x - Lp.x1, G.x0 - x) / 20, 0, 1);
        y = L(Math.min(Ly, Gy), floor, fade) - moundH * Math.max(0, 1 - Math.abs(x - moundX) / 40) + nz(x) * 0.6 * fade;
      }
      h.ground[i] = C(y, 300, 612);
    }
    setFlat(h, Lp.x0, Lp.x1, Ly); setFlat(h, G.x0, G.x1, Gy);
    h.pads.push({ x0: Lp.x0, x1: Lp.x1, y: Ly, kind: 'launch', mult: 1 });
    h.pads.push({ x0: G.x0, x1: G.x1, y: Gy, kind: 'goal', mult: 1 });
    var bonus = r() < 0.55;
    var sx = ri(r, 205, 235), sw = 44;
    if (bonus) {
      var sy = Math.round(Math.min(h.ground[Math.round(sx / STEP)], Gy) - ri(r, 40, 60));
      for (i = Math.round((sx - sw / 2 - 10) / STEP); i <= Math.round((sx + sw / 2 + 10) / STEP); i++) h.ground[i] = Math.max(h.ground[i], sy + 26);
      setFlat(h, snap(sx - sw / 2), snap(sx - sw / 2) + 40, sy);
      h.pads.push({ x0: snap(sx - sw / 2), x1: snap(sx - sw / 2) + 40, y: sy, kind: 'bonus', mult: 2 });
      h.hasBonus = true;
    }
    var cx0 = snap(ri(r, 115, 150)), gap = L(168, 124, dd);
    h.ceil = new Array(N);
    var b1 = ri(r, 170, 260), b2 = ri(r, 230, 330), bh1 = ri(r, 8, 26), bh2 = ri(r, 6, 22);
    for (i = 0; i < N; i++) {
      x = i * STEP;
      if (x < cx0) { h.ceil[i] = null; continue; }
      var gnd = Math.min(h.ground[i], h.ground[Math.max(0, i - 1)], h.ground[Math.min(N - 1, i + 1)]);
      var c = gnd - gap - (r() - 0.5) * 10;
      c += bh1 * Math.max(0, 1 - Math.abs(x - b1) / 30) + bh2 * Math.max(0, 1 - Math.abs(x - b2) / 26);
      if (x >= G.x0 - 20 && x <= G.x1 + 10) c = Math.min(c, Gy - 140);
      if (bonus && x >= sx - 40 && x <= sx + 40) c = Math.min(c, h.ground[Math.round(sx / STEP)] - 105);
      c = Math.min(c, gnd - 106);
      h.ceil[i] = Math.max(90, Math.round(c));
    }
    /* the cave mouth slopes in from the sky, so drifting into it deflects you */
    var m0 = Math.round(cx0 / STEP);
    for (i = 0; i < 8 && m0 + i < N; i++) h.ceil[m0 + i] = Math.round(L(64, h.ceil[m0 + i], smooth((i + 1) / 8)));
    h.fuelMax = Math.max(h.fuelMax, 115);
  }

  function genMoving(h, r, d) {
    var dd = C(d, 0, 1), i;
    var Ly = ri(r, 470, 530), Lp = span(60, 80), pit = 612;
    for (i = 0; i < N; i++) {
      var x = i * STEP, y;
      if (x <= Lp.x0) y = Ly - (Lp.x0 - x) * 1.4;
      else if (x <= Lp.x1) y = Ly;
      else if (x < 130) y = L(Ly, pit, smooth((x - Lp.x1) / (130 - Lp.x1)));
      else if (x <= 380) y = pit + (r() - 0.5) * 8;
      else y = L(pit, 440, (x - 380) / 20);
      h.ground[i] = y;
    }
    setFlat(h, Lp.x0, Lp.x1, Ly);
    h.hazard.push([124, 386]);
    h.pads.push({ x0: Lp.x0, x1: Lp.x1, y: Ly, kind: 'launch', mult: 1 });
    var w = snap(L(100, 70, dd)), py = ri(r, 445, 515), xmin = 140 + w / 2, xmax = 372 - w / 2;
    var amp = (xmax - xmin) / 2 * (0.75 + r() * 0.25), om = L(0.36, 0.72, dd);
    h.plats.push({ c: (xmin + xmax) / 2, amp: amp, om: om, ph: r() * TAU, w: w, y: py, x: 0, vx: 0, kind: 'goal', mult: 1 });
    if (dd > 0.3 && r() < 0.6) {
      var w2 = 50, a2 = (372 - 140 - w2) / 2 * 0.8;
      h.plats.push({ c: 256, amp: a2, om: om * 1.35, ph: r() * TAU, w: w2, y: py - ri(r, 120, 150), x: 0, vx: 0, kind: 'bonus', mult: 2 });
      h.hasBonus = true;
    }
    updatePlats(h, 0);
  }

  function genDock(h, r) {
    var nz = noiseFn(r), P = span(200, 100), y0 = 560;
    for (var i = 0; i < N; i++) { var x = i * STEP; h.ground[i] = C(y0 + Math.abs(x - 200) * 0.12 + nz(x) * 0.8 - (x < 30 || x > 370 ? 40 : 0), 420, 612); }
    setFlat(h, P.x0, P.x1, y0);
    h.pads.push({ x0: P.x0, x1: P.x1, y: y0, kind: 'launch', mult: 1 });
    h.ship = { cx: 200, amp: 80, om: 0.32, vx: 0, y: 30 };
    h.fuelMax = 130; h.layout = 'dock';
  }

  function mirror(h) {
    h.ground.reverse(); if (h.ceil) h.ceil.reverse();
    h.pads.forEach(function (p) { var a = W - p.x1, b = W - p.x0; p.x0 = a; p.x1 = b; });
    h.plats.forEach(function (p) { p.c = W - p.c; p.ph += Math.PI; });
    h.hazard = h.hazard.map(function (z) { return [W - z[1], W - z[0]]; });
    if (h.plats.length) updatePlats(h, 0);
  }

  function updatePlats(h, t) {
    for (var i = 0; i < h.plats.length; i++) {
      var p = h.plats[i], nx = p.c + p.amp * Math.sin(t * p.om + p.ph);
      p.vx = p.amp * p.om * Math.cos(t * p.om + p.ph);
      p.dx = nx - (p.x || nx); p.x = nx;
    }
    if (h.ship) { h.ship.cx = 200 + h.ship.amp * Math.sin(t * h.ship.om); h.ship.vx = h.ship.amp * h.ship.om * Math.cos(t * h.ship.om); }
  }

  /* ---------- world queries ---------- */
  function groundAt(x, h) {
    h = h || S.hop;
    var f = C(x, 0, W) / STEP, i = Math.min(N - 2, Math.floor(f)), t = f - i;
    return L(h.ground[i], h.ground[i + 1], t);
  }
  function ceilAt(x, h) {
    h = h || S.hop;
    if (!h.ceil) return null;
    var f = C(x, 0, W) / STEP, i = Math.min(N - 2, Math.floor(f)), t = f - i;
    var a = h.ceil[i], b = h.ceil[i + 1];
    if (a == null && b == null) return null;
    if (a == null) return t > 0.01 ? b : null;
    if (b == null) return t < 0.99 ? a : null;
    return L(a, b, t);
  }
  function inHazard(x) { var z = S.hop.hazard; for (var i = 0; i < z.length; i++) if (x >= z[i][0] && x <= z[i][1]) return true; return false; }
  function windAt(t) { var w = S.hop.wind; return w ? w.base + w.gust * Math.sin(t * w.w + w.ph) : 0; }
  function shipRects() {
    var s = S.hop.ship; if (!s) return null;
    return { hull: [s.cx - 150, 18 + SY, s.cx + 150, 116 + SY], bay: [s.cx - 46, 60 + SY, s.cx + 46, 116 + SY] };
  }
  function bodyPts(p) {
    var out = [], c = Math.cos(p.tilt), s = Math.sin(p.tilt);
    for (var k = 0; k < 8; k++) {
      var a = k / 8 * TAU, lx = Math.cos(a) * BODY_R, ly = Math.sin(a) * BODY_R * 0.85 - 1;
      out.push({ x: p.x + lx * c - ly * s, y: p.y + lx * s + ly * c });
    }
    return out;
  }
  function footPts(p) {
    var c = Math.cos(p.tilt), s = Math.sin(p.tilt);
    return [{ x: p.x - FOOT_DX * c - FOOT_DY * s, y: p.y - FOOT_DX * s + FOOT_DY * c }, { x: p.x + FOOT_DX * c - FOOT_DY * s, y: p.y + FOOT_DX * s + FOOT_DY * c }];
  }

  /* ---------- update ---------- */
  function readInput(g) {
    var l = false, r = false, k = g.keys;
    for (var id in S.ptrs) { if (S.ptrs[id] === 'L') l = true; else if (S.ptrs[id] === 'R') r = true; }
    if (k.ArrowLeft || k.KeyA) l = true;
    if (k.ArrowRight || k.KeyD) r = true;
    if (k.ArrowUp || k.KeyW || k.Space) { l = true; r = true; }
    S.inL = l; S.inR = r;
  }

  function update(g, dt, rawDt) {
    clock += rawDt;
    readInput(g);
    if (S.card) { S.card.t += rawDt; if (S.card.t > 3.2) S.card = null; }
    if (!S.callout && S.callQ && S.callQ.length && (!S.card || S.card.t > 1.4)) { S.callout = { id: S.callQ.shift(), t: 0 }; snd.alert(); }
    if (S.callout) { S.callout.t += rawDt; if (S.callout.t > 4.2) S.callout = null; }
    if (S.msgT > 0) S.msgT -= rawDt;
    S.phaseT += dt;
    if (S.phase === 'fade') {
      S.fade = C(S.phaseT / 0.35, 0, 1);
      if (S.phaseT >= 0.35 && !S.faded) { S.faded = true; S.next(g); S.phase = 'fadein'; S.phaseT = 0; }
      return;
    }
    if (S.phase === 'fadein') { S.fade = 1 - C(S.phaseT / 0.35, 0, 1); if (S.phaseT >= 0.35) { S.phase = 'fly'; S.fade = 0; } }
    S.ht += dt;
    updatePlats(S.hop, S.ht);
    if (S.phase === 'crash') {
      if (S.phaseT > 1.5) {
        if (S.ships <= 0) { finish(g); S.phase = 'dead'; }
        else { placeLander(g, false); S.phase = 'fadein'; S.phaseT = 0; S.fade = 1; g.sfx('select'); }
      }
      return;
    }
    if (S.phase === 'dead') return;
    if (S.phase === 'landed') {
      followRest(dt);
      updateCrate(g, dt);
      if (S.phaseT > 1.35) advance(g);
      return;
    }
    if (S.phase === 'docked') {
      var sh = S.hop.ship; S.p.x = sh.cx; S.p.y = L(S.p.y, 82 + SY, 1 - Math.exp(-dt * 4));
      if (S.phaseT > 3.0) advance(g);
      return;
    }
    var sub = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / sub;
    for (var i = 0; i < sub; i++) {
      if (S.phase !== 'fly' && S.phase !== 'fadein') break;
      stepLander(g, h);
    }
    effects(g, dt);
  }

  function thrusting() { return S.p.fuel > 0 && S.p.alive ? (S.inL ? 1 : 0) + (S.inR ? 1 : 0) : 0; }

  function stepLander(g, dt) {
    var p = S.p, hop = S.hop, n = thrusting(), fl = S.inL && p.fuel > 0, fr = S.inR && p.fuel > 0;
    var tu = TU * hop.ts, tl = TL * hop.ts;
    var ax = 0, ay = hop.g;
    if (fl && !fr) { ax -= tl; ay -= tu; }
    else if (fr && !fl) { ax += tl; ay -= tu; }
    else if (fl && fr) { ay -= tu * 2; }
    if (n) p.fuel = Math.max(0, p.fuel - BURN * n * dt);
    if (n && !S.liftedOnce) S.liftedOnce = true;
    var targetTilt = fl && !fr ? -0.3 : fr && !fl ? 0.3 : 0;
    p.tilt += (targetTilt - p.tilt) * (1 - Math.exp(-dt * 7));
    if (p.rest) {
      /* lift off only when the thrust beats the weight */
      var weight = hop.g * (S.crate && S.crate.on && !S.crate.rest && !S.crate.lost ? 1 + CMASS : 1);
      if (n && tu * n > weight) {
        p.rest = null; p.vy = -18; p.vx += (fl && !fr ? -12 : fr && !fl ? 12 : 0);
        snd.lift();
        g.fx.spray(p.x, p.y + FOOT_DY, '#cbd5ff', 10, -Math.PI / 2, 2.6, 90, 40);
      } else { followRest(dt); updateCrate(g, dt); restChecks(g, dt); return; }
    }
    if (hop.wind) ax += windAt(S.ht);
    /* tractor beam under the mothership bay */
    if (hop.ship) {
      var sh = hop.ship, bx = p.x - sh.cx;
      if (Math.abs(bx) < 70 && p.y > 116 + SY && p.y < 300 + SY) {
        var k = (1 - Math.abs(bx) / 70) * C((300 + SY - p.y) / 120, 0, 1);
        ax += (-bx * 1.6 + (sh.vx - p.vx) * 1.2) * k;
        if (p.vy < -70) ay += (-70 - p.vy) * 2 * k;
      }
    }
    /* rope pull from the cargo pod */
    var cr = S.crate;
    if (cr && cr.on && !cr.lost) {
      var hx = p.x, hy = p.y + 6, dx = cr.x - hx, dy = cr.y - hy, dist = Math.hypot(dx, dy);
      if (dist > ROPE) {
        var nx = dx / dist, ny = dy / dist, rel = (cr.vx - p.vx) * nx + (cr.vy - p.vy) * ny;
        var T = Math.max(0, 90 * (dist - ROPE) + 10 * rel);
        ax += T * nx * CMASS; ay += T * ny * CMASS;
        cr.T = T; cr.nx = nx; cr.ny = ny;
      } else cr.T = 0;
    }
    p.vx += ax * dt; p.vy += ay * dt;
    p.vx *= Math.exp(-0.3 * dt); p.vy *= Math.exp(-0.06 * dt);
    p.vx = C(p.vx, -240, 240); p.vy = C(p.vy, -240, 260);
    p.x += p.vx * dt; p.y += p.vy * dt;
    /* soft edges */
    if (p.x < 14) { p.x = 14; p.vx = Math.abs(p.vx) * 0.3; }
    if (p.x > W - 14) { p.x = W - 14; p.vx = -Math.abs(p.vx) * 0.3; }
    var topY = 70;
    if (p.y < topY) { p.y = topY; p.vy = Math.max(0, p.vy) + 10; }
    updateCrate(g, dt);
    collide(g);
  }

  function followRest(dt) {
    var p = S.p, rs = p.rest;
    if (!rs) return;
    p.tilt *= Math.exp(-dt * 8);
    if (rs.kind === 'plat') { p.x += rs.plat.dx || 0; p.y = rs.plat.y - FOOT_DY; p.vx = rs.plat.vx; p.vy = 0; }
    else { p.vx = 0; p.vy = 0; }
  }

  function restChecks(g, dt) {
    var p = S.p;
    if (p.rest && p.rest.kind === 'ground' && p.fuel <= 0) {
      S.noFuelT += dt;
      if (S.noFuelT > 1.6) crash(g, 'Out of fuel');
    } else S.noFuelT = 0;
    if (p.rest && p.rest.kind === 'pad' && p.fuel < S.hop.fuelMax) p.fuel = Math.min(S.hop.fuelMax, p.fuel + 60 * dt);
  }

  function updateCrate(g, dt) {
    var cr = S.crate, p = S.p;
    if (!cr || !cr.on || cr.lost) return;
    var hx = p.x, hy = p.y + 6, dx = cr.x - hx, dy = cr.y - hy, dist = Math.hypot(dx, dy);
    if (cr.rest) {
      if (dist > ROPE) { cr.rest = false; cr.vy = -20; snd.hook(); }
      else {
        if (p.rest && p.rest.kind === 'plat') cr.x += p.rest.plat.dx || 0;
        return;
      }
    }
    var ax = 0, ay = S.hop.g;
    if (S.hop.wind) ax += windAt(S.ht) * 0.6;
    if (dist > ROPE) {
      var nx = dx / dist, ny = dy / dist, rel = (cr.vx - p.vx) * nx + (cr.vy - p.vy) * ny;
      var T = Math.max(0, 90 * (dist - ROPE) + 10 * rel);
      ax -= T * nx; ay -= T * ny;
      if (dist > ROPE * 1.6) { cr.x = hx + nx * ROPE * 1.6; cr.y = hy + ny * ROPE * 1.6; }
    }
    cr.vx += ax * dt; cr.vy += ay * dt;
    cr.vx *= Math.exp(-0.5 * dt);
    cr.x += cr.vx * dt; cr.y += cr.vy * dt;
    cr.x = C(cr.x, 8, W - 8);
    /* collisions: pod is a box 16 x 14 */
    var sp = Math.hypot(cr.vx, cr.vy), bottom = cr.y + 7;
    var gy = Math.min(groundAt(cr.x - 7), groundAt(cr.x + 7)), gc = groundAt(cr.x);
    var on = null;
    for (var i = 0; i < S.hop.plats.length; i++) {
      var pl = S.hop.plats[i];
      if (Math.abs(cr.x - pl.x) < pl.w / 2 + 6 && bottom >= pl.y && bottom <= pl.y + 14) on = pl;
    }
    var ceil = ceilAt(cr.x);
    if (ceil != null && cr.y - 7 < ceil) { if (sp > 70) return loseCrate(g, 'Pod hit the roof'); cr.y = ceil + 7; cr.vy = Math.abs(cr.vy) * 0.3; }
    var rs = shipRects();
    if (rs && cr.y - 7 < rs.hull[3] && cr.x > rs.hull[0] && cr.x < rs.hull[2]) { cr.y = rs.hull[3] + 7; cr.vy = Math.abs(cr.vy) * 0.3; }
    if (on) {
      var rv = cr.vy;
      if (rv > 120) return loseCrate(g, 'Pod smashed');
      cr.y = on.y - 7; cr.vy = 0; cr.vx = on.vx; cr.rest = dist <= ROPE;
    } else if (bottom >= gy) {
      var slope = Math.abs(groundAt(cr.x + 8) - groundAt(cr.x - 8)) / 16;
      if (inHazard(cr.x)) return loseCrate(g, 'Pod lost in the crystals');
      if (sp > 120 || (slope > 0.9 && sp > 70)) return loseCrate(g, 'Pod smashed');
      cr.y = Math.min(gy, gc) - 7; cr.vy = Math.min(0, cr.vy) * -0.15; cr.vx *= 0.7;
      if (Math.abs(cr.vx) < 8 && dist <= ROPE) { cr.rest = true; cr.vx = 0; cr.vy = 0; }
    }
  }

  function loseCrate(g, why) {
    var cr = S.crate; cr.lost = true; cr.on = false;
    snd.crate(); g.fx.burst(cr.x, cr.y, '#4D8DFF', 18, 200, 3); g.fx.burst(cr.x, cr.y, '#FFD166', 10, 150, 2.5); g.fx.shake(5, 0.2);
    say(why + ': no cargo bonus', '#ff8fab');
  }

  function say(m, col) { S.msg = m; S.msgCol = col || '#fff'; S.msgT = 2.2; }

  function collide(g) {
    var p = S.p, hop = S.hop, bp = bodyPts(p), fp = footPts(p), i, j, pt;
    var speed = Math.hypot(p.vx, p.vy);
    /* mothership */
    var rs = shipRects();
    if (rs) {
      var bay = rs.bay, hull = rs.hull;
      if (p.x > bay[0] + 8 && p.x < bay[2] - 8 && p.y - BODY_R < bay[3] - 4) {
        var up = -p.vy, side = Math.abs(p.vx - hop.ship.vx);
        if (up < 110 && side < 60) return dock(g);
        return crash(g, up >= 110 ? 'Too fast into the bay' : 'Hit the bay wall');
      }
      for (i = 0; i < bp.length; i++) {
        pt = bp[i];
        if (pt.x > hull[0] && pt.x < hull[2] && pt.y > hull[1] && pt.y < hull[3] && !(pt.x > bay[0] && pt.x < bay[2] && pt.y > bay[1])) return crash(g, 'Hit the mothership');
      }
    }
    /* ceiling */
    for (i = 0; i < bp.length; i++) {
      pt = bp[i];
      var c = ceilAt(pt.x);
      if (c != null && pt.y < c) {
        if (Math.max(0, -p.vy) + Math.abs(p.vx) * 0.4 > 58) return crash(g, 'Hit the cave roof');
        p.y += c - pt.y + 0.5; p.vy = Math.abs(p.vy) * 0.3 + 6; p.vx *= 0.6; bump(g); return;
      }
    }
    /* moving pads */
    for (j = 0; j < hop.plats.length; j++) {
      var pl = hop.plats[j], x0 = pl.x - pl.w / 2, x1 = pl.x + pl.w / 2;
      var onTop = (fp[0].x > x0 - 2 && fp[0].x < x1 + 2 && fp[0].y >= pl.y && fp[0].y <= pl.y + 16) || (fp[1].x > x0 - 2 && fp[1].x < x1 + 2 && fp[1].y >= pl.y && fp[1].y <= pl.y + 16);
      if (onTop && p.vy >= -5 && p.x > x0 - 6 && p.x < x1 + 6) return touchdown(g, { kind: 'plat', plat: pl, y: pl.y, vx: pl.vx });
      for (i = 0; i < bp.length; i++) {
        pt = bp[i];
        if (pt.x > x0 && pt.x < x1 && pt.y > pl.y && pt.y < pl.y + 12) {
          /* feet almost level with the deck and over its end: count it as a landing */
          if (p.y + FOOT_DY - pl.y < 9 && p.x > x0 - 10 && p.x < x1 + 10 && p.vy >= -5) { p.y = pl.y - FOOT_DY; return touchdown(g, { kind: 'plat', plat: pl, y: pl.y, vx: pl.vx }); }
          /* a pad sliding into you shoves you aside; only a fast hit of your own breaks you */
          var own = Math.hypot(p.vx - pl.vx, p.vy), side = p.x < pl.x ? -1 : 1;
          if (own > 110) return crash(g, 'Hit the pad edge');
          if (pt.y > pl.y + 6) { p.vy = Math.abs(p.vy) * 0.3 + 10; } else { p.vy = -Math.abs(p.vy) * 0.3; }
          p.vx = side * 45 + pl.vx; p.x += side * 2; bump(g); return;
        }
      }
    }
    /* ground: a body point under the surface is a side hit */
    for (i = 0; i < bp.length; i++) {
      pt = bp[i];
      var gy = groundAt(pt.x);
      if (pt.y > gy + 1) {
        if (inHazard(pt.x)) return crash(g, 'Crystals!');
        if (speed > 48) return crash(g, 'Hit the rocks');
        p.y -= pt.y - gy + 0.5; p.vy = -Math.abs(p.vy) * 0.25 - 8; p.vx = -p.vx * 0.3 + (pt.x < p.x ? 20 : -20); bump(g); return;
      }
    }
    for (i = 0; i < 2; i++) {
      if (fp[i].y >= groundAt(fp[i].x)) {
        if (p.vy < -5) { p.y -= fp[i].y - groundAt(fp[i].x); return; }
        return touchdown(g, { kind: 'ground' });
      }
    }
  }

  function bump(g) {
    if (S.bumpT > 0) return;
    S.bumpT = 0.25; snd.bump(); g.fx.shake(3, 0.12);
    g.fx.burst(S.p.x, S.p.y + 8, '#c9d6ff', 8, 120, 2);
  }

  function padUnder(x) {
    var ps = S.hop.pads;
    for (var i = 0; i < ps.length; i++) {
      var pd = ps[i];
      if (x >= pd.x0 - 5 && x <= pd.x1 + 5 && Math.abs(groundAt(C(x, pd.x0, pd.x1)) - pd.y) < 2) return pd;
    }
    return null;
  }

  function touchdown(g, surf) {
    var p = S.p, rvx = p.vx - (surf.vx || 0), rvy = p.vy;
    var pad = surf.kind === 'plat' ? surf.plat : padUnder(p.x);
    if (surf.kind === 'ground' && !pad && inHazard(p.x)) return crash(g, 'Crystals!');
    if (rvy > safeV()) return crash(g, 'Too fast: ' + Math.round(rvy) + ' (safe ' + safeV() + ')');
    if (Math.abs(rvx) > safeH()) return crash(g, 'Sliding sideways');
    var fp = footPts(p);
    if (surf.kind === 'ground' && !pad) {
      var slope = Math.abs(groundAt(p.x + 12) - groundAt(p.x - 12)) / 24;
      if (slope > 0.75) return crash(g, 'Too steep to land');
      var sy = Math.min(groundAt(fp[0].x), groundAt(fp[1].x));
      p.y = sy - FOOT_DY;
      p.rest = { kind: 'ground' }; p.vx = 0; p.vy = 0;
      g.sfx('land'); g.fx.spray(p.x, p.y + FOOT_DY, '#9aa3c7', 8, -Math.PI / 2, 2.4, 70, 60);
      if (rvy > 20 && S.tutor) say('Only pads refuel you', '#c9d6ff');
      return;
    }
    if (surf.kind === 'plat') { p.y = pad.y - FOOT_DY; p.rest = { kind: 'plat', plat: pad }; p.vx = pad.vx; }
    else { p.y = pad.y - FOOT_DY; p.rest = { kind: 'pad', pad: pad }; p.vx = 0; }
    p.vy = 0;
    if (pad.kind === 'launch') { g.sfx('land'); g.fx.spray(p.x, pad.y, '#9aa3c7', 8, -Math.PI / 2, 2.4, 70, 60); return; }
    landed(g, pad, rvy, rvx);
  }

  function landed(g, pad, rvy, rvx) {
    var p = S.p, m = pad.mult;
    var feather = rvy < 26 && Math.abs(rvx) < 20 && Math.abs(p.tilt) < 0.14;
    var pts = 100 * m, y = p.y - 34;
    S.pads++;
    if (m > 1) S.bonusPads++;
    g.addScore(pts);
    g.fx.text(p.x, y, (m > 1 ? 'x' + m + ' PAD ' : 'PAD ') + '+' + pts, m === 3 ? '#F472B6' : m === 2 ? '#FFD166' : '#A3E635', 20);
    if (feather) {
      S.feathers++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
      var fb = 60 * m + 20 * (S.streak - 1);
      g.addScore(fb);
      g.fx.text(p.x, y - 24, 'FEATHER +' + fb + (S.streak > 1 ? ' · streak ' + S.streak : ''), '#35D9F2', 16);
      snd.feather();
    } else { S.streak = 0; snd.land(m); }
    var fuelPts = Math.round(p.fuel);
    if (fuelPts > 0) { g.addScore(fuelPts); g.fx.text(p.x, y + 22, 'fuel +' + fuelPts, '#c9d6ff', 12); }
    if (S.crate && S.crate.on && !S.crate.lost) {
      var cb = 200 * m; S.delivered++; g.addScore(cb);
      g.fx.text(p.x, y - 48, 'CARGO +' + cb, '#4D8DFF', 18);
      g.fx.ring(S.crate.x, S.crate.y, '#4D8DFF', 40, 0.5);
    }
    var col = m === 3 ? '#F472B6' : m === 2 ? '#FFD166' : '#A3E635';
    g.fx.ring(p.x, pad.y, col, 70, 0.6);
    g.fx.spray(p.x, pad.y, col, 16, -Math.PI / 2, 2.8, 160, 120);
    g.fx.spray(p.x, pad.y, '#9aa3c7', 10, -Math.PI / 2, 2.8, 90, 60);
    g.buzz(25);
    snd.refuel();
    S.phase = 'landed'; S.phaseT = 0; S.landedPad = pad;
  }

  function advance(g) {
    S.k++;
    var done = S.k >= hopsIn(S.moon);
    if (done) {
      if (!isDock()) {
        var mb = 250 * (S.moon + 1);
        g.addScore(mb);
        if (S.ships < S.maxShips && (S.moon < MOONS.length || S.info.deep % 3 === 0)) { S.ships++; say('Moon cleared +' + mb + ' · extra lander!', '#A3E635'); }
        else say('Moon cleared +' + mb, '#A3E635');
      }
    }
    S.phase = 'fade'; S.phaseT = 0; S.faded = false;
    g.sfx('whoosh');
    S.next = function (g2) {
      if (done) startMoon(g2, S.moon + 1, false);
      else buildHop(g2, false);
    };
  }

  function dock(g) {
    var p = S.p;
    S.docked = true; S.phase = 'docked'; S.phaseT = 0; p.vx = 0; p.vy = 0;
    var bonus = 2500 + Math.round(p.fuel) * 3;
    g.addScore(bonus);
    snd.dock(); g.fx.flash('#35D9F2', 0.35); g.fx.shake(6, 0.3);
    g.fx.burst(p.x, p.y, '#FFD166', 40, 260, 3.5, 0.9); g.fx.burst(p.x, p.y, '#35D9F2', 30, 200, 3, 0.9);
    g.fx.text(W / 2, 200, 'DOCKED +' + bonus, '#FFD166', 26);
    S.pads++;
    if (S.ships < S.maxShips) S.ships++;
  }

  function crash(g, why) {
    var p = S.p;
    if (!p.alive) return;
    p.alive = false; S.crashes++; S.ships--; S.streak = 0;
    S.phase = 'crash'; S.phaseT = 0; S.crashWhy = why;
    g.sfx('boom'); g.buzz(80);
    g.fx.shake(10, 0.4); g.fx.flash('#F472B6', 0.25); g.fx.hitstop(0.06);
    g.fx.burst(p.x, p.y, '#FFD166', 26, 260, 3.5, 0.8);
    g.fx.burst(p.x, p.y, '#F472B6', 20, 200, 3, 0.7);
    g.fx.burst(p.x, p.y, '#e9f1ff', 14, 320, 2.2, 0.6);
    g.fx.ring(p.x, p.y, '#FFD166', 60, 0.4);
    S.debris = [];
    for (var i = 0; i < 7; i++) S.debris.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 160, a: Math.random() * TAU, w: (Math.random() - 0.5) * 12, s: 3 + Math.random() * 4 });
    if (S.crate && S.crate.on) { S.crate.on = false; }
    say(why, '#ff8fab');
  }

  function finish(g) {
    var reach = S.docked ? 'You docked with the mothership and reached ' + S.info.name + '.' :
      'You reached Moon ' + (S.moon + 1) + ' · ' + S.info.name + '. The mothership waits at stop 7.';
    g.over({
      title: S.docked ? 'Lost in deep sky' : 'Out of landers',
      message: reach,
      stats: [['Moon', String(S.moon + 1)], ['Pads', String(S.pads)], ['Feathers', String(S.feathers)]],
      delay: 500
    });
  }

  function effects(g, dt) {
    var p = S.p, n = thrusting();
    if (S.bumpT > 0) S.bumpT -= dt;
    if (n && p.alive) {
      S.thrT -= dt;
      if (S.thrT <= 0) { S.thrT = 0.075; snd.thrust(n, S.hop.ts < 1); }
      if (p.fuel < 22) { S.lowT -= dt; if (S.lowT <= 0) { S.lowT = 0.7; snd.low(); } }
      /* exhaust */
      var c = Math.cos(p.tilt), s = Math.sin(p.tilt), dirx = -s, diry = c;
      var sides = [];
      if (S.inL) sides.push(-1); if (S.inR) sides.push(1);
      for (var i = 0; i < sides.length; i++) {
        var lx = sides[i] * 8, ly = 9, ex = p.x + lx * c - ly * s, ey = p.y + lx * s + ly * c;
        if (Math.random() < 0.7) g.fx.spray(ex, ey, Math.random() < 0.5 ? '#FFD166' : '#F472B6', 1, Math.atan2(diry, dirx), 0.5, 140, 0);
      }
      /* dust when close to the ground */
      var gy = groundAt(p.x), hgt = gy - (p.y + FOOT_DY);
      if (hgt < 70 && hgt > -2) {
        S.dust -= dt;
        if (S.dust <= 0) { S.dust = 0.05; var a = Math.random() < 0.5 ? Math.PI * 1.05 : -0.05; g.fx.spray(p.x, gy - 2, '#8d96bd', 2, a, 0.5, 120 * (1 - hgt / 80), 0); }
      }
    }
    if (S.hop.wind) {
      S.windT -= dt;
      if (S.windT <= 0) { S.windT = 0.9 + Math.random(); if (Math.random() < 0.35) TA.tone({ noise: true, f: 300, f2: 900, d: 0.4, v: 0.03 }); }
    }
    S.trail.push({ x: p.x, y: p.y }); if (S.trail.length > 16) S.trail.shift();
  }

  /* ---------- drawing ---------- */
  function initStars() {
    var r = TA.rng(4242); starsA = [];
    for (var i = 0; i < 110; i++) starsA.push({ x: r() * W, y: r() * H * 0.8, s: r() < 0.12 ? 1.8 : 0.6 + r(), tw: r() * TAU, sp: 0.5 + r() * 2 });
  }

  var bgCache = { key: '', grad: null };
  function drawSky(ctx, info) {
    if (bgCache.key !== info.sky) {
      var gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#05060d'); gr.addColorStop(0.55, info.sky); gr.addColorStop(1, '#080A12');
      bgCache = { key: info.sky, grad: gr };
    }
    ctx.fillStyle = bgCache.grad; ctx.fillRect(0, 0, W, H);
    if (!starsA) initStars();
    for (var i = 0; i < starsA.length; i++) {
      var st = starsA[i], a = 0.35 + 0.65 * Math.abs(Math.sin(clock * st.sp + st.tw));
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = i % 9 === 0 ? info.a : '#dfe6ff';
      ctx.fillRect(st.x, st.y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    /* parent planet with a ring */
    var px = 300 + Math.sin(clock * 0.05) * 6, py = 190, pr = 58;
    glow(ctx, px, py, pr * 2.1, info.planet, 0.35);
    var pg = ctx.createRadialGradient(px - 20, py - 22, 6, px, py, pr);
    pg.addColorStop(0, mix(info.planet, '#ffffff', 0.35)); pg.addColorStop(0.6, info.planet); pg.addColorStop(1, mix(info.planet, '#080A12', 0.75));
    ctx.save();
    ctx.translate(px, py); ctx.rotate(-0.35);
    ctx.strokeStyle = hexA(info.ring, 0.5); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.75, pr * 0.42, 0, Math.PI, TAU); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.clip();
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#080A12';
    for (var b = 0; b < 4; b++) ctx.fillRect(px - pr, py - 40 + b * 22 + Math.sin(clock * 0.3 + b) * 2, pr * 2, 6);
    ctx.restore(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-0.35);
    ctx.strokeStyle = hexA(info.ring, 0.75); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.75, pr * 0.42, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
    /* small far moon */
    ctx.fillStyle = hexA(info.b, 0.5); ctx.beginPath(); ctx.arc(70, 130, 9, 0, TAU); ctx.fill();
  }

  function drawFar(ctx, hop, info) {
    var layers = [[hop.far1, mix(info.rock2, info.sky, 0.25), 0.9], [hop.far2, mix(info.rock2, info.rock, 0.4), 1]];
    for (var k = 0; k < 2; k++) {
      var arr = layers[k][0];
      ctx.fillStyle = layers[k][1]; ctx.globalAlpha = layers[k][2];
      ctx.beginPath(); ctx.moveTo(0, H);
      for (var i = 0; i < arr.length; i++) ctx.lineTo(i * 20, arr[i]);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function terrainGrad(ctx, info) {
    var gr = ctx.createLinearGradient(0, 300, 0, H);
    gr.addColorStop(0, info.rock); gr.addColorStop(1, info.rock2);
    return gr;
  }

  function drawTerrain(ctx, hop, info) {
    var i;
    ctx.fillStyle = terrainGrad(ctx, info);
    ctx.beginPath(); ctx.moveTo(0, H);
    for (i = 0; i < N; i++) ctx.lineTo(i * STEP, hop.ground[i]);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    /* craters and strata clipped to the rock */
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (i = 0; i < hop.craters.length; i++) {
      var cr = hop.craters[i], gy = groundAt(cr.x, hop) + cr.dy;
      ctx.beginPath(); ctx.ellipse(cr.x, gy, cr.rx, cr.ry, 0, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 2;
    for (var s = 1; s < 4; s++) {
      ctx.beginPath();
      for (i = 0; i < N; i++) { var yy = hop.ground[i] + s * 26 + Math.sin(i * 0.6 + s) * 4; if (i) ctx.lineTo(i * STEP, yy); else ctx.moveTo(0, yy); }
      ctx.stroke();
    }
    ctx.restore();
    /* glowing rim */
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hexA(info.a, 0.18); ctx.lineWidth = 7;
    ctx.beginPath(); for (i = 0; i < N; i++) { if (i) ctx.lineTo(i * STEP, hop.ground[i]); else ctx.moveTo(0, hop.ground[0]); } ctx.stroke();
    ctx.strokeStyle = hexA(info.a, 0.8); ctx.lineWidth = 2; ctx.stroke();
    /* crystals in pits */
    for (i = 0; i < hop.hazard.length; i++) {
      var z = hop.hazard[i];
      for (var x = z[0] + 6; x < z[1] - 4; x += 13) {
        var gy2 = groundAt(x, hop), hh = 12 + ((x * 7) % 11);
        ctx.fillStyle = (x / 13 | 0) % 2 ? '#F472B6' : '#8B5CF6';
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.moveTo(x - 6, gy2 + 2); ctx.lineTo(x, gy2 - hh); ctx.lineTo(x + 6, gy2 + 2); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
      glow(ctx, (z[0] + z[1]) / 2, groundAt((z[0] + z[1]) / 2, hop) - 6, 150, '#F472B6', 0.25 + 0.08 * Math.sin(clock * 3));
    }
    /* cave roof */
    if (hop.ceil) {
      ctx.fillStyle = terrainGrad(ctx, info);
      var run = null;
      for (i = 0; i <= N; i++) {
        var v = i < N ? hop.ceil[i] : null;
        if (v != null && !run) run = [i];
        if ((v == null || i === N) && run) {
          var a0 = run[0], a1 = (v == null ? i - 1 : i - 1);
          ctx.beginPath(); ctx.moveTo(a0 * STEP, 0);
          for (var q = a0; q <= a1; q++) ctx.lineTo(q * STEP, hop.ceil[q]);
          ctx.lineTo(a1 * STEP, 0); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = hexA(info.a, 0.18); ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(a0 * STEP, 0); for (q = a0; q <= a1; q++) ctx.lineTo(q * STEP, hop.ceil[q]); ctx.lineTo(a1 * STEP, 0); ctx.stroke();
          ctx.strokeStyle = hexA(info.a, 0.8); ctx.lineWidth = 2; ctx.stroke();
          /* stalactite tips */
          ctx.fillStyle = hexA(info.a, 0.35);
          for (q = a0 + 1; q < a1; q += 3) { var cy = hop.ceil[q]; ctx.beginPath(); ctx.moveTo(q * STEP - 4, cy - 1); ctx.lineTo(q * STEP, cy + 5); ctx.lineTo(q * STEP + 4, cy - 1); ctx.fill(); }
          ctx.fillStyle = terrainGrad(ctx, info);
          run = null;
        }
      }
    }
  }

  function padColor(pd) { return pd.kind === 'launch' ? '#4D8DFF' : pd.mult === 3 ? '#F472B6' : pd.mult === 2 ? '#FFD166' : '#A3E635'; }

  function drawPad(ctx, x0, x1, y, pd, floating) {
    var col = padColor(pd), w = x1 - x0, live = pd.kind !== 'launch' && S.phase !== 'landed';
    if (live) glow(ctx, (x0 + x1) / 2, y, w * 0.9, col, 0.35 + 0.15 * Math.sin(clock * 4));
    ctx.fillStyle = '#0d1124'; ctx.fillRect(x0, y, w, floating ? 10 : 7);
    ctx.fillStyle = col; ctx.fillRect(x0, y - 1, w, 3);
    if (!floating) { ctx.fillStyle = hexA(col, 0.5); ctx.fillRect(x0 + 4, y + 7, 3, 10); ctx.fillRect(x1 - 7, y + 7, 3, 10); }
    /* beacon lights */
    var on = Math.floor(clock * 3) % 2;
    ctx.fillStyle = on ? col : hexA(col, 0.35);
    ctx.beginPath(); ctx.arc(x0 + 3, y - 3, 2.5, 0, TAU); ctx.arc(x1 - 3, y - 3, 2.5, 0, TAU); ctx.fill();
    if (pd.kind === 'launch') return;
    if (!live) return;
    /* tag and chevron */
    var cx = (x0 + x1) / 2, by = y - 40 + Math.sin(clock * 3 + x0) * 3;
    var label = pd.mult > 1 ? 'x' + pd.mult : 'LAND';
    ctx.font = '900 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    var tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = hexA(col, 0.92); TA.rrect(ctx, cx - tw / 2, by - 10, tw, 20, 8); ctx.fill();
    TA.text(ctx, label, cx, by + 0.5, 13, '#0b0d18', 'center', '900');
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(cx - 6, by + 14); ctx.lineTo(cx + 6, by + 14); ctx.lineTo(cx, by + 21); ctx.fill();
  }

  function drawPlat(ctx, pl) {
    var x0 = pl.x - pl.w / 2, x1 = pl.x + pl.w / 2, col = padColor(pl);
    /* rail */
    ctx.strokeStyle = hexA(col, 0.18); ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(pl.c - pl.amp - pl.w / 2, pl.y + 5); ctx.lineTo(pl.c + pl.amp + pl.w / 2, pl.y + 5); ctx.stroke();
    ctx.setLineDash([]);
    /* hover jets */
    for (var k = 0; k < 2; k++) {
      var jx = k ? x1 - 10 : x0 + 10, fl = 8 + Math.sin(clock * 30 + k * 2) * 3;
      glow(ctx, jx, pl.y + 14, 12, '#35D9F2', 0.6);
      ctx.fillStyle = hexA('#35D9F2', 0.7); ctx.beginPath(); ctx.moveTo(jx - 4, pl.y + 10); ctx.lineTo(jx + 4, pl.y + 10); ctx.lineTo(jx, pl.y + 10 + fl); ctx.fill();
    }
    drawPad(ctx, x0, x1, pl.y, pl, true);
  }

  function drawShip(ctx, hop) {
    var s = hop.ship, cx = s.cx;
    ctx.save(); ctx.translate(0, SY);
    /* beam */
    var bg = ctx.createLinearGradient(0, 116, 0, 330);
    bg.addColorStop(0, 'rgba(53,217,242,0.32)'); bg.addColorStop(1, 'rgba(53,217,242,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(cx - 40, 116); ctx.lineTo(cx + 40, 116); ctx.lineTo(cx + 75, 330); ctx.lineTo(cx - 75, 330); ctx.closePath(); ctx.fill();
    for (var k = 0; k < 4; k++) {
      var t = (clock * 0.6 + k / 4) % 1, yy = 330 - t * 210, ww = L(75, 40, t);
      ctx.strokeStyle = 'rgba(53,217,242,' + (0.35 * (1 - t)) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - ww, yy); ctx.lineTo(cx + ww, yy); ctx.stroke();
    }
    /* hull */
    glow(ctx, cx, 70, 190, '#4D8DFF', 0.25);
    var hg = ctx.createLinearGradient(0, 18, 0, 116);
    hg.addColorStop(0, '#3a4380'); hg.addColorStop(1, '#141836');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(cx - 150, 80); ctx.quadraticCurveTo(cx - 140, 20, cx - 60, 18); ctx.lineTo(cx + 60, 18); ctx.quadraticCurveTo(cx + 140, 20, cx + 150, 80);
    ctx.lineTo(cx + 150, 116); ctx.lineTo(cx + 46, 116); ctx.lineTo(cx + 46, 60); ctx.lineTo(cx - 46, 60); ctx.lineTo(cx - 46, 116); ctx.lineTo(cx - 150, 116); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 2; ctx.stroke();
    /* windows */
    for (var i = 0; i < 9; i++) {
      var wx = cx - 128 + i * 32; if (Math.abs(wx - cx) < 56) continue;
      ctx.fillStyle = (Math.floor(clock * 2 + i) % 5) ? '#FFD166' : '#35D9F2';
      ctx.fillRect(wx - 5, 40, 10, 6);
    }
    /* bay glow */
    var bay = ctx.createLinearGradient(0, 60, 0, 116);
    bay.addColorStop(0, 'rgba(53,217,242,0.7)'); bay.addColorStop(1, 'rgba(53,217,242,0.15)');
    ctx.fillStyle = bay; ctx.fillRect(cx - 44, 62, 88, 54);
    ctx.fillStyle = '#FFD166';
    for (k = 0; k < 4; k++) { var on = Math.floor(clock * 4 + k) % 4 === 0; ctx.globalAlpha = on ? 1 : 0.35; ctx.fillRect(cx - 50, 70 + k * 12, 4, 6); ctx.fillRect(cx + 46, 70 + k * 12, 4, 6); }
    ctx.globalAlpha = 1;
    TA.text(ctx, 'DOCK', cx, 76, 12, '#e9feff', 'center', '900');
    /* engines */
    for (k = -1; k <= 1; k += 2) { glow(ctx, cx + k * 120, 120, 22, '#F472B6', 0.7 + 0.2 * Math.sin(clock * 20)); }
    ctx.restore();
  }

  function drawLander(ctx, p, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.translate(p.x, p.y); ctx.rotate(p.tilt);
    var fuelOk = p.fuel > 0;
    /* flames */
    var sides = [];
    if (S.inL && fuelOk && p.alive && (S.phase === 'fly' || S.phase === 'fadein')) sides.push(-1);
    if (S.inR && fuelOk && p.alive && (S.phase === 'fly' || S.phase === 'fadein')) sides.push(1);
    for (var i = 0; i < sides.length; i++) {
      var fx = sides[i] * 8, len = 16 + Math.random() * 9 + (sides.length === 2 ? 4 : 0);
      var fg = ctx.createLinearGradient(0, 10, 0, 10 + len);
      fg.addColorStop(0, '#fff6d8'); fg.addColorStop(0.35, '#FFD166'); fg.addColorStop(1, 'rgba(244,114,182,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(fx - 4.5, 10); ctx.quadraticCurveTo(fx, 10 + len * 1.15, fx + 4.5, 10); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glowSprite('#FFD166'), fx - 12, 6, 24, 24);
      ctx.globalCompositeOperation = 'source-over';
    }
    /* legs */
    ctx.strokeStyle = '#9aa7d6'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-7, 4); ctx.lineTo(-FOOT_DX, FOOT_DY - 1); ctx.moveTo(7, 4); ctx.lineTo(FOOT_DX, FOOT_DY - 1); ctx.stroke();
    ctx.fillStyle = '#c9d6ff'; ctx.fillRect(-FOOT_DX - 4, FOOT_DY - 2, 7, 2.5); ctx.fillRect(FOOT_DX - 3, FOOT_DY - 2, 7, 2.5);
    /* nozzles */
    ctx.fillStyle = '#4a5590';
    ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(-5, 6); ctx.lineTo(-4, 11); ctx.lineTo(-12, 11); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, 6); ctx.lineTo(11, 6); ctx.lineTo(12, 11); ctx.lineTo(4, 11); ctx.fill();
    /* body */
    var bg = ctx.createLinearGradient(0, -12, 0, 8);
    bg.addColorStop(0, '#f4f7ff'); bg.addColorStop(1, '#8e9bd0');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-10, -7); ctx.quadraticCurveTo(0, -15, 10, -7); ctx.lineTo(13, 2); ctx.quadraticCurveTo(0, 9, -13, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4D8DFF'; ctx.lineWidth = 1.2; ctx.stroke();
    /* visor shows how safe the descent is */
    var sv = safeV(), ratio = p.rest ? 0 : C(p.vy / sv, 0, 1.3), vc = ratio < 0.6 ? '#A3E635' : ratio < 1 ? '#FFD166' : '#ff4f7b';
    if (S.phase === 'landed') vc = '#A3E635';
    ctx.fillStyle = '#0b0f22'; ctx.beginPath(); ctx.ellipse(0, -4, 7.5, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = vc; ctx.globalAlpha *= 0.95;
    p.blink = (p.blink || 0);
    var eyeH = (Math.floor(clock * 0.5) % 6 === 0 && (clock % 2) < 0.12) ? 0.6 : 2.4;
    ctx.beginPath(); ctx.ellipse(-3, -4, 1.7, eyeH, 0, 0, TAU); ctx.ellipse(3, -4, 1.7, eyeH, 0, 0, TAU); ctx.fill();
    /* antenna */
    ctx.strokeStyle = '#c9d6ff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, -17); ctx.stroke();
    ctx.fillStyle = Math.floor(clock * 2) % 2 ? '#F472B6' : '#FFD166'; ctx.beginPath(); ctx.arc(0, -18, 2, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawCrate(ctx) {
    var cr = S.crate, p = S.p;
    if (!cr || cr.lost) return;
    if (cr.on && p.alive) {
      ctx.strokeStyle = cr.T > 0 ? '#c9d6ff' : 'rgba(201,214,255,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y + 6);
      var mx = (p.x + cr.x) / 2, my = (p.y + 6 + cr.y - 7) / 2 + (cr.T > 0 ? 0 : 8);
      ctx.quadraticCurveTo(mx, my, cr.x, cr.y - 7); ctx.stroke();
    }
    ctx.save(); ctx.translate(cr.x, cr.y);
    glow(ctx, 0, 0, 20, '#4D8DFF', 0.4);
    ctx.fillStyle = '#1f2e5c'; TA.rrect(ctx, -8, -7, 16, 14, 3); ctx.fill();
    ctx.strokeStyle = '#4D8DFF'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#A3E635'; ctx.fillRect(-2, -5, 4, 10); ctx.fillRect(-6, -1, 12, 2);
    ctx.restore();
  }

  function drawWorld(ctx, hop) {
    var info = S.info;
    drawFar(ctx, hop, info);
    if (hop.wind) drawWind(ctx, hop);
    if (hop.ship) drawShip(ctx, hop);
    drawTerrain(ctx, hop, info);
    for (var i = 0; i < hop.pads.length; i++) { var pd = hop.pads[i]; drawPad(ctx, pd.x0, pd.x1, pd.y, pd, false); }
    for (i = 0; i < hop.plats.length; i++) drawPlat(ctx, hop.plats[i]);
  }

  function drawWind(ctx, hop) {
    var w = windAt(S.ht), dir = w < 0 ? -1 : 1, mag = Math.abs(w);
    ctx.strokeStyle = 'rgba(244,114,182,' + C(0.18 + mag / 90, 0, 0.55) + ')'; ctx.lineWidth = 2;
    for (var i = 0; i < 16; i++) {
      var y = 90 + ((i * 97) % 470), sp = 60 + mag * 5, x = ((i * 53 + clock * sp * dir) % (W + 120) + W + 120) % (W + 120) - 60, len = 14 + mag * 0.9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dir * len, y); ctx.stroke();
    }
  }

  function drawDescent(ctx) {
    var p = S.p;
    if (!p.alive || p.rest || S.phase !== 'fly') return;
    var gy = groundAt(p.x), hgt = gy - p.y;
    if (hgt > 230 || p.vy < 4) return;
    var sv = safeV(), ratio = C(p.vy / sv, 0, 1.3), col = ratio < 0.6 ? '#A3E635' : ratio < 1 ? '#FFD166' : '#ff4f7b';
    var x = p.x + 24, y0 = p.y - 14, hh = 28;
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, x - 3, y0 - 3, 10, hh + 6, 4); ctx.fill();
    ctx.fillStyle = 'rgba(163,230,53,0.25)'; ctx.fillRect(x, y0 + hh * (1 - 1 / 1.3), 4, hh / 1.3);
    ctx.fillStyle = col; var fh = hh * ratio / 1.3; ctx.fillRect(x, y0 + hh - fh, 4, fh);
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, y0 + hh * (1 - 1 / 1.3) - 1, 8, 2);
  }

  function draw(g, ctx) {
    if (!S) return;
    var info = S.info;
    drawSky(ctx, info);
    drawWorld(ctx, S.hop);
    /* trail */
    var p = S.p;
    if (p.alive && !p.rest) {
      for (var i = 1; i < S.trail.length; i++) {
        ctx.globalAlpha = i / S.trail.length * 0.25; ctx.fillStyle = info.a;
        ctx.beginPath(); ctx.arc(S.trail[i].x, S.trail[i].y, 2 + i / S.trail.length * 2, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    drawCrate(ctx);
    if (p.alive) drawLander(ctx, p);
    else if (S.debris) {
      for (i = 0; i < S.debris.length; i++) {
        var d = S.debris[i], t = S.phaseT;
        var dx = d.x + d.vx * t, dy = d.y + d.vy * t + 0.5 * S.hop.g * 3 * t * t;
        dy = Math.min(dy, groundAt(dx) - 2);
        ctx.save(); ctx.translate(dx, dy); ctx.rotate(d.a + d.w * t);
        ctx.globalAlpha = C(1.6 - t, 0, 1);
        ctx.fillStyle = i % 2 ? '#c9d6ff' : '#8e9bd0'; ctx.fillRect(-d.s, -d.s / 2, d.s * 2, d.s);
        ctx.restore();
      }
    }
    drawDescent(ctx);
    if (S.fade > 0) { ctx.fillStyle = 'rgba(5,6,13,' + S.fade + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function shipIcon(ctx, x, y, on) {
    ctx.fillStyle = on ? '#e9f1ff' : 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.moveTo(x - 7, y + 2); ctx.lineTo(x - 5, y - 4); ctx.quadraticCurveTo(x, y - 8, x + 5, y - 4); ctx.lineTo(x + 7, y + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = on ? '#9aa7d6' : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x - 7, y + 7); ctx.moveTo(x + 4, y + 2); ctx.lineTo(x + 7, y + 7); ctx.stroke();
  }

  function drawHud(g, ctx) {
    var info = S.info, i;
    var hg = ctx.createLinearGradient(0, 0, 0, 64);
    hg.addColorStop(0, 'rgba(5,6,13,0.85)'); hg.addColorStop(1, 'rgba(5,6,13,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, 64);
    var label = isDock() ? 'STOP 7 · MOTHERSHIP' : (S.moon < MOONS.length ? 'MOON ' + (S.moon + 1) + ' · ' : 'DEEP ' + info.deep + ' · ') + info.name.toUpperCase();
    TA.text(ctx, label, 12, 17, 13, info.a, 'left', '900');
    /* pad pips */
    var nh = hopsIn(S.moon);
    TA.text(ctx, isDock() ? 'DOCK' : 'PADS', 12, 40, 11, '#9aa3c7', 'left', '800');
    for (i = 0; i < nh; i++) {
      var done = i < S.k || (i === S.k && (S.phase === 'landed' || S.phase === 'docked')), cur = i === S.k && !done;
      ctx.fillStyle = done ? info.a : cur ? '#ffffff' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(58 + i * 16, 40, cur ? 5 : 4, 0, TAU); ctx.fill();
      if (cur) { ctx.strokeStyle = info.a; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(58 + i * 16, 40, 8 + Math.sin(clock * 5) * 1.2, 0, TAU); ctx.stroke(); }
    }
    /* score, centre */
    TA.text(ctx, String(g.score), W / 2 + 6, 17, 16, '#ffffff', 'center', '900');
    /* ships */
    for (i = 0; i < S.maxShips; i++) if (i < Math.max(3, S.ships)) shipIcon(ctx, W - 16 - i * 20, 15, i < S.ships);
    /* fuel */
    var fx0 = W - 160, fw = 146, f = C(S.p.fuel / S.hop.fuelMax, 0, 1), low = S.p.fuel < 22;
    TA.text(ctx, 'FUEL', fx0 - 8, 40, 11, low && Math.floor(clock * 4) % 2 ? '#ff4f7b' : '#9aa3c7', 'right', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; TA.rrect(ctx, fx0, 35, fw, 10, 5); ctx.fill();
    ctx.fillStyle = low ? '#ff4f7b' : f < 0.45 ? '#FFD166' : '#A3E635';
    if (f > 0) { TA.rrect(ctx, fx0, 35, Math.max(8, fw * f), 10, 5); ctx.fill(); }
    if (S.hop.wind) {
      var w = windAt(S.ht), dir = w < 0 ? -1 : 1, len = 10 + Math.abs(w) * 1.2, cx = 140;
      ctx.strokeStyle = '#F472B6'; ctx.fillStyle = '#F472B6'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cx - dir * len / 2, 40); ctx.lineTo(cx + dir * len / 2, 40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + dir * (len / 2 + 6), 40); ctx.lineTo(cx + dir * len / 2, 35); ctx.lineTo(cx + dir * len / 2, 45); ctx.fill();
      TA.text(ctx, 'WIND', cx, 54, 9, '#F472B6', 'center', '800');
    }
  }

  function drawTouchZones(ctx) {
    var touch = isTouch() || !S.input;
    if (S.input === 'key') touch = false;
    var y = H - 34, hh = 26, fresh = S.moon === 0 || S.tutor && S.moon < 2;
    for (var k = 0; k < 2; k++) {
      var on = k ? S.inR : S.inL, x = k ? W / 2 + 4 : 8, w = W / 2 - 12;
      ctx.fillStyle = on ? 'rgba(53,217,242,0.28)' : 'rgba(255,255,255,0.06)';
      TA.rrect(ctx, x, y, w, hh, 10); ctx.fill();
      ctx.strokeStyle = on ? 'rgba(53,217,242,0.8)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.5; ctx.stroke();
      var lab = touch ? (k ? 'HOLD RIGHT ▶' : '◀ HOLD LEFT') : (k ? '→ or D' : '← or A');
      TA.text(ctx, lab, x + w / 2, y + hh / 2 + 0.5, 11, on ? '#e9feff' : fresh ? 'rgba(223,230,255,0.6)' : 'rgba(223,230,255,0.3)', 'center', '800');
    }
    if (fresh) TA.text(ctx, touch ? 'both = straight up' : '↑, W or Space = both', W / 2, y - 9, 10, 'rgba(223,230,255,0.5)', 'center', '700');
  }

  function drawTutor(ctx) {
    if (!S.tutor || S.moon !== 0 || S.k !== 0 || S.liftedOnce || S.phase !== 'fly') return;
    var a = 0.75 + 0.25 * Math.sin(clock * 5), touch = S.input !== 'key' && (isTouch() || !S.input);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.75)'; TA.rrect(ctx, 50, 336, W - 100, 62, 14); ctx.fill();
    TA.text(ctx, touch ? 'Hold BOTH sides to lift off' : 'Hold ↑ or Space to lift off', W / 2, 357, 16, '#35D9F2');
    TA.text(ctx, 'One side drifts you that way. Land on the green pad.', W / 2, 380, 11.5, '#c9d6ff', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function wrap(ctx, str, x, y, maxW, lh, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', '600');
    return lines.length;
  }

  function drawCard(ctx) {
    var c = S.card; if (!c) return;
    var t = c.t, a = C(t * 3, 0, 1) * C((3.2 - t) / 0.5, 0, 1), info = S.info, slide = (1 - TA.ease(t * 2.5)) * 30;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,6,13,0.55)'; TA.rrect(ctx, 30, 186 - slide, W - 60, 128, 18); ctx.fill();
    ctx.strokeStyle = hexA(info.a, 0.6); ctx.lineWidth = 2; ctx.stroke();
    var top = isDock() ? 'STOP 7 OF 7' : S.moon < MOONS.length ? 'MOON ' + (S.moon + 1) + ' OF 6' : 'DEEP SKY ' + info.deep;
    TA.text(ctx, top, W / 2, 210 - slide, 13, '#dfe6ff', 'center', '800');
    TA.text(ctx, info.name.toUpperCase(), W / 2, 244 - slide, 32, info.a, 'center', '900');
    wrap(ctx, info.goal, W / 2, 278 - slide, W - 90, 16, 13, '#c9d6ff');
    /* the road to the mothership */
    if (S.moon <= MOONS.length) {
      var y = 300 - slide, x0 = W / 2 - 108;
      for (var i = 0; i < 7; i++) {
        var x = x0 + i * 36, done = i < S.moon, cur = i === S.moon, col = i < 6 ? MOONS[i].a : DOCK.a;
        if (i < 6) { ctx.strokeStyle = done ? col : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, y); ctx.lineTo(x + 30, y); ctx.stroke(); }
        ctx.fillStyle = done ? col : cur ? '#fff' : 'rgba(255,255,255,0.15)';
        if (i === 6) { ctx.beginPath(); ctx.moveTo(x - 7, y + 4); ctx.lineTo(x, y - 6); ctx.lineTo(x + 7, y + 4); ctx.closePath(); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(x, y, cur ? 5.5 : 4, 0, TAU); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawCallout(ctx) {
    var c = S.callout; if (!c) return;
    var d = CALL[c.id], a = C(c.t / 0.2, 0, 1) * C((4.2 - c.t) / 0.4, 0, 1), y0 = 74 + (1 - TA.ease(c.t * 4)) * -16;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 24, y0, W - 48, 54, 12); ctx.fill();
    ctx.strokeStyle = d.c; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, 'NEW · ' + d.t, W / 2, y0 + 17, 14, d.c, 'center', '900');
    TA.text(ctx, d.l, W / 2, y0 + 37, 11.5, '#dfe6ff', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function drawTop(g, ctx) {
    if (!S) return;
    drawHud(g, ctx);
    drawTouchZones(ctx);
    drawTutor(ctx);
    drawCard(ctx);
    drawCallout(ctx);
    if (S.msgT > 0 && !S.card) {
      var a = C(S.msgT / 0.4, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '800 15px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw = ctx.measureText(S.msg).width + 28;
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, W / 2 - tw / 2, 146, tw, 30, 12); ctx.fill();
      TA.text(ctx, S.msg, W / 2, 161, 15, S.msgCol, 'center', '800');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'docked') {
      var t = S.phaseT, al = C(t * 2, 0, 1) * C((3 - t) / 0.4, 0, 1);
      ctx.globalAlpha = al;
      ctx.fillStyle = 'rgba(5,6,13,0.5)'; ctx.fillRect(0, 230, W, 120);
      TA.text(ctx, 'DOCKED!', W / 2, 268, 40 * (1 + Math.max(0, 0.3 - t)), '#FFD166', 'center', '900');
      TA.text(ctx, 'You beat Moonpad Hop. The deep sky is next.', W / 2, 306, 13.5, '#ffffff', 'center', '700');
      TA.text(ctx, 'Keep hopping for score.', W / 2, 328, 12, '#c9d6ff', 'center', '600');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- input ---------- */
  function sideOf(x) { return x < W / 2 ? 'L' : 'R'; }
  var canvas = document.getElementById('game');
  function release(e) { if (S && S.ptrs) delete S.ptrs[e.pointerId]; }
  if (canvas) {
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
  }
  window.addEventListener('blur', function () { if (S) S.ptrs = {}; });

  if (/[?&]debug\b/.test(location.search)) {
    window.__landerHop = function () { return S; };
    window.__landerHopApi = { groundAt: groundAt, ceilAt: ceilAt, safeV: safeV, safeH: safeH, windAt: windAt, footPts: footPts, bodyPts: bodyPts, inHazard: inHazard, TU: TU, TL: TL, G0: G0, BURN: BURN, W: W, H: H, genHop: genHop, moonInfo: moonInfo,
      jump: function (m, k) { var g = TA.current; startMoon(g, m, false); if (k) { S.k = k; S.hopNo--; buildHop(g, false); } } };
  }

  TA.run({
    slug: 'lander-hop', width: W, height: H, maxScale: 1.25,
    waitAt: 0.3,
    coachAt: 0.14,
    waitForInput: true,
    coach: 'Phone: hold the left or right half to fire that thruster, both halves to rise. Keys: ← and → fire one thruster, ↑ or Space fires both.',
    modes: [
      { id: 'endless', label: 'Endless run', hint: 'Six moons, then dock with the mothership. The deep sky goes on after that.' },
      { id: 'daily', label: "Today's run", hint: 'Same moons and pads for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      clock += dt;
      if (S && S.hop) { S.ht += dt; updatePlats(S.hop, S.ht); if (S.phase === 'dead') S.phaseT += dt; }
    },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      S.ptrs[e.pointerId] = sideOf(p.x);
      if (S.card && S.card.t > 0.8) S.card.t = Math.max(S.card.t, 2.7);
    },
    move: function (g, p, dx, dy, e) {
      if (S.ptrs[e.pointerId]) S.ptrs[e.pointerId] = sideOf(p.x);
    },
    up: function (g, p, info, e) { release(e); },
    key: function (g, code) {
      if (/^(Arrow|Key[ADW]$|Space$)/.test(code)) S.input = 'key';
    }
  });
})();
