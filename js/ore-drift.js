/* Ore Drift — a little mining ship in a drifting rock field. The ship
   thrusts toward your finger (or the keys) with real inertia, and its mining
   laser fires by itself at the nearest rock. Rocks split and drop glowing ore;
   fly through the ore to collect it. Ore refills the fuel that slowly drains,
   fills the sector quota, and buys an upgrade between sectors. Mines, a
   sweeping solar flare and hunter drones join as the sectors climb.
   Everything that can hurt you enters from an edge after a warning.
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, C = TA.clamp;
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', ship: '#35D9F2', rock: '#8f97c9',
    mine: '#F472B6', drone: '#4D8DFF', flare: '#FFB347', bullet: '#ff8fc8'
  };
  var TOP = 46;                         // HUD strip height (the field still runs under it)
  var VMAX = 250, ACC = 560;            // ship top speed and thrust
  var SHIP_R = 10;
  var ROCK_R = [0, 11, 19, 30, 64];     // radius by size (4: the Motherlode)
  var ROCK_HP = [0, 0.32, 0.62, 1.05, 14];  // laser seconds by size
  var ROCK_PTS = [0, 5, 10, 15, 0];
  var HOT = 62;                         // beam edge distance where the laser runs hot
  var HOT_MULT = 2.6, FAR_MULT = 0.2;   // close mining is fast, far mining is slow
  var LODE_SECTOR = 6;                  // the Motherlode: the drift's milestone
  /* each sector brings one new thing, introduced on its own */
  var SECTORS = [
    null,
    { name: 'Ore Belt', sub: 'Fly close: a gold beam mines 3x faster' },
    { name: 'Minefield', sub: 'New: homing mines. Lure them into rock' },
    { name: 'Flare Zone', sub: 'New: solar flares. Hide in the blue lane' },
    { name: 'Drone Nest', sub: 'New: hunter drones. Dodge the shots' },
    { name: 'Iron Belt', sub: 'New: iron rocks. Only a gold beam cuts them' },
    { name: 'The Motherlode', sub: 'Crack the giant rock up close' }
  ];
  function sectorName(n) { return n < SECTORS.length ? SECTORS[n].name : 'Deep Drift'; }
  var ORE_FUEL = 5;
  var COMBO_T = 1.3;
  var FLARE_WARN = 2.0;
  var ROCK_VMAX = 220;                  // rocks never outrun the ship (VMAX 250)

  /* glow sprites, cached per colour */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  var UPGRADES = [
    { id: 'magnet', name: 'Ore Magnet', desc: 'Pull ore in from much farther away', max: 3, cost: 14 },
    { id: 'shield', name: 'Deflector', desc: 'Block the first hit in every sector', max: 1, cost: 22 },
    { id: 'twin', name: 'Twin Laser', desc: 'One more beam mines another target', max: 2, cost: 24 },
    { id: 'tank', name: 'Fuel Tank', desc: '+30 max fuel, and it drains slower', max: 3, cost: 14 },
    { id: 'power', name: 'Beam Power', desc: 'The laser mines 35% faster', max: 3, cost: 16 },
    { id: 'range', name: 'Long Focus', desc: 'The beam reaches and runs hot farther', max: 2, cost: 12 },
    { id: 'patch', name: 'Hull Patch', desc: 'Repair one hull point', max: 99, cost: 20 }
  ];

  var S; // run state

  function lvl(id) { return S.up[id] || 0; }
  function magnetR() { return [30, 72, 106, 140][lvl('magnet')]; }
  function laserRange() { return 150 * (1 + 0.25 * lvl('range')); }
  function hotR() { return HOT * (1 + 0.15 * lvl('range')); }
  function laserDps() { return 1 + 0.35 * lvl('power'); }
  function beams() { return 1 + lvl('twin'); }
  function maxFuel() { return 100 + 30 * lvl('tank'); }
  function drain() { var n = S.sector; return (3.5 + 0.22 * Math.min(20, n - 1) + (n > LODE_SECTOR ? 0.5 * (n - LODE_SECTOR) : 0)) * Math.pow(0.86, lvl('tank')); }
  function mult() { return Math.min(5, 1 + Math.floor(S.combo / 10)); }
  function quotaFor(n) { return n === LODE_SECTOR ? 0 : n < LODE_SECTOR ? 10 + 10 * n : Math.min(90, 50 + 6 * (n - LODE_SECTOR - 1)); }
  function costOf(u) { return Math.round(u.cost * (1 + (u.id === 'patch' ? 0.75 : 0.5) * lvl(u.id))); }

  /* difficulty per sector */
  function rockSpeed(n) { return 40 + 9 * Math.min(24, n); }
  function rockTarget(n) { return n === LODE_SECTOR ? 5 : Math.min(18, 3 + n); }
  function mineEvery(n) { return n < 2 ? 0 : Math.max(2.4, 7.5 - n * 0.6); }
  function mineMax(n) { return n < 2 ? 0 : Math.min(8, Math.floor((n + 1) / 2)); }
  function mineSpeed(n) { return Math.min(190, 80 + 9 * n); }
  function flareEvery(n) { return n < 3 ? 0 : Math.max(5, 13 - n); }
  function flareGap(n) { return Math.max(96, 150 - 6 * n); }
  function droneEvery(n) { return n < 4 ? 0 : Math.max(4, 10 - n); }
  function droneMax(n) { return n < 4 ? 0 : Math.min(5, Math.floor(n / 2)); }
  function droneSpeed(n) { return Math.min(175, 100 + 7 * n); }

  /* ---------- ship physics (shared with the tests) ---------- */
  /* ax, ay: wanted velocity direction * strength 0..1, or a target point. */
  function shipStep(p, want, dt) {
    var thr = 0;
    if (want) {
      var dvx = want.vx - p.vx, dvy = want.vy - p.vy, dl = Math.hypot(dvx, dvy);
      if (dl > 0.01) {
        var a = Math.min(ACC * dt, dl);
        p.vx += dvx / dl * a; p.vy += dvy / dl * a;
        thr = Math.min(1, dl / 60);
      }
    } else {
      var k = Math.exp(-0.55 * dt); p.vx *= k; p.vy *= k;
    }
    var sp = Math.hypot(p.vx, p.vy);
    if (sp > VMAX) { p.vx *= VMAX / sp; p.vy *= VMAX / sp; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < SHIP_R) { p.x = SHIP_R; p.vx = Math.abs(p.vx) * 0.4; }
    if (p.x > W - SHIP_R) { p.x = W - SHIP_R; p.vx = -Math.abs(p.vx) * 0.4; }
    if (p.y < SHIP_R) { p.y = SHIP_R; p.vy = Math.abs(p.vy) * 0.4; }
    if (p.y > H - SHIP_R) { p.y = H - SHIP_R; p.vy = -Math.abs(p.vy) * 0.4; }
    return thr;
  }
  function wantToward(p, tx, ty) {
    var dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 0.5) return { vx: 0, vy: 0 };
    var s = Math.min(VMAX, d * 3.2);
    return { vx: dx / d * s, vy: dy / d * s };
  }

  /* ---------- run ---------- */
  function makeStars() {
    var st = [];
    for (var i = 0; i < 70; i++) st.push({ x: Math.random() * W, y: Math.random() * H, z: Math.random() });
    return st;
  }
  function newRun(g) {
    S = {
      p: { x: W / 2, y: H * 0.62, vx: 0, vy: 0, ang: -Math.PI / 2, inv: 0, thr: 0, trail: [] },
      hull: 3, maxHull: 3, fuel: 100, shield: 0, up: {},
      rocks: [], ores: [], mines: [], drones: [], bullets: [], flare: null, warns: [], beams: [],
      sector: 0, quota: 0, got: 0, wallet: 0, totalOre: 0, rocksMined: 0, kills: 0,
      combo: 0, comboT: 0, bestCombo: 0, hitsThisSector: 0, hits: 0, hitLog: [],
      phase: 'play', phaseT: 0, secT: 0, banner: '', bannerT: 0, sub: '',
      rockT: 0.4, mineT: 0, flareT: 0, droneT: 0,
      steer: null, laserSnd: 0, oreSnd: 0, lowSnd: 0, idc: 0, choices: [], hover: -1,
      stars: (S && S.stars) || makeStars(), deathT: 0, flares: 0, wreck: null,
      seen: {}, callouts: [], lode: null, won: false, finishT: 0, hotT: 0, hotTime: 0, beamTime: 0, bannerCol: '#ffffff'
    };
    beginSector(g);
    // a starting cluster so there is something to mine at once
    for (var i = 0; i < 2; i++) {
      var rk = makeRock(g, 3, 80 + i * 240, 190 + i * 40);
      rk.vx = (i ? -1 : 1) * 12; rk.vy = 14; S.rocks.push(rk);
    }
  }

  function beginSector(g) {
    S.sector++;
    S.quota = quotaFor(S.sector); S.got = 0; S.secT = 0; S.hitsThisSector = 0;
    S.shield = lvl('shield');
    S.fuel = maxFuel();
    S.phase = 'play'; S.phaseT = 0;
    var n = S.sector;
    S.banner = 'SECTOR ' + n + ': ' + sectorName(n).toUpperCase(); S.bannerT = 2.4; S.bannerCol = n === LODE_SECTOR ? COL.gold : '#ffffff';
    S.sub = n < SECTORS.length ? SECTORS[n].sub : 'Every hazard at once. Keep mining';
    if (n === LODE_SECTOR) {
      var lr = makeRock(g, 4, W / 2, -ROCK_R[4] - 10);
      lr.vx = 0; lr.vy = 46; lr.iron = true; lr.lode = true; lr.shed = 3; lr.spin = 0.18;
      S.rocks.push(lr); S.lode = lr;
    }
    S.mineT = mineEvery(n) ? 3.5 : 0;
    S.flareT = flareEvery(n) ? 6 : 0;
    S.droneT = droneEvery(n) ? 5 : 0;
    S.rockT = 0.3;
    // clear the space right around the ship
    for (var i = S.rocks.length - 1; i >= 0; i--) if (TA.dist(S.rocks[i].x, S.rocks[i].y, S.p.x, S.p.y) < S.rocks[i].r + 70) S.rocks.splice(i, 1);
    S.p.inv = Math.max(S.p.inv, 1.0);
    g.stat('sector', S.sector); g.stat('ore', S.wallet);
    if (n > 1) g.sfx('power');
  }

  function makeRock(g, size, x, y) {
    var r = ROCK_R[size], pts = [], n = 7 + Math.min(3, size) * 2 + (size === 4 ? 8 : 0);
    for (var i = 0; i < n; i++) pts.push(0.72 + Math.random() * 0.34);
    var veins = [];
    for (var v = 0; v < size + 1; v++) { var a = Math.random() * 6.283, d = Math.random() * 0.55; veins.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.8 + Math.random() }); }
    return { id: ++S.idc, size: size, r: r, x: x, y: y, vx: 0, vy: 0, hp: ROCK_HP[size], maxHp: ROCK_HP[size], rot: Math.random() * 6.283, spin: (g.rng() - 0.5) * 1.4, pts: pts, veins: veins, grace: 0, hitT: 0, inField: false, iron: false, deflT: 0 };
  }

  /* edge entry: entry point on the border, spawn point just outside it, and the inward heading */
  function edgeEntry(g, margin) {
    var r = g.rng, best = null;
    for (var tries = 0; tries < 14; tries++) {
      var side = r.int(0, 3), x, y, nx, ny;
      if (side === 0) { x = 20 + r() * (W - 40); y = 0; nx = 0; ny = -1; }
      else if (side === 1) { x = W; y = TOP + 30 + r() * (H - TOP - 60); nx = 1; ny = 0; }
      else if (side === 2) { x = 20 + r() * (W - 40); y = H; nx = 0; ny = 1; }
      else { x = 0; y = TOP + 30 + r() * (H - TOP - 60); nx = -1; ny = 0; }
      var d = TA.dist(x, y, S.p.x, S.p.y);
      if (!best || d > best.d) best = { x: x, y: y, nx: nx, ny: ny, side: side, d: d };
      if (d >= 190) break;
    }
    return best;
  }

  function queueRock(g) {
    var e = edgeEntry(g), n = S.sector, r = g.rng;
    var size = r() < Math.min(0.55, 0.25 + n * 0.04) ? 2 : 3;
    if (n >= 3 && r() < 0.15) size = 1;
    var rad = ROCK_R[size];
    // aim at a random interior point, never straight at the ship
    var tx = W / 2 + (r() - 0.5) * 240, ty = TOP + (H - TOP) / 2 + (r() - 0.5) * 300;
    var sx = e.x + e.nx * (rad + 8), sy = e.y + e.ny * (rad + 8);
    var dx = tx - sx, dy = ty - sy, dl = Math.hypot(dx, dy);
    var sp = Math.min(ROCK_VMAX, rockSpeed(n) * (0.75 + r() * 0.5) * (size === 1 ? 1.35 : size === 2 ? 1.12 : 1));
    var iron = n >= 5 && n !== LODE_SECTOR && size >= 2 && r() < 0.3;
    S.warns.push({ kind: 'rock', size: size, iron: iron, x: e.x, y: e.y, nx: e.nx, ny: e.ny, sx: sx, sy: sy, vx: dx / dl * sp * (iron ? 0.8 : 1), vy: dy / dl * sp * (iron ? 0.8 : 1), t: 0, dur: 1.0 });
  }
  function queueMine(g) {
    var e = edgeEntry(g);
    S.warns.push({ kind: 'mine', x: e.x, y: e.y, nx: e.nx, ny: e.ny, sx: e.x + e.nx * 14, sy: e.y + e.ny * 14, vx: -e.nx * 60, vy: -e.ny * 60, t: 0, dur: 1.3 });
  }
  function queueDrone(g) {
    var e = edgeEntry(g);
    S.warns.push({ kind: 'drone', x: e.x, y: e.y, nx: e.nx, ny: e.ny, sx: e.x + e.nx * 18, sy: e.y + e.ny * 18, vx: -e.nx * 90, vy: -e.ny * 90, t: 0, dur: 1.4 });
  }

  /* Solar flare: a burning band sweeps across the field with one safe gap.
     It starts from the edge farther from the ship, and the gap is placed
     within easy reach, so a 2 second warning is always enough. */
  function planFlare(r, n, p) {
    var gw = flareGap(n), f;
    if (r() < 0.55) {
      var down = p.y > (TOP + H) / 2;
      var gc = C(p.x + (r() * 2 - 1) * 170, gw / 2 + 8, W - gw / 2 - 8);
      f = { dir: 'h', sign: down ? 1 : -1, pos: down ? -16 : H + 16, end: down ? H + 20 : -20, speed: 200 + 4 * Math.min(20, n), gapC: gc, gapW: gw };
    } else {
      var right = p.x > W / 2;
      var gc2 = C(p.y + (r() * 2 - 1) * 200, TOP + gw / 2 + 8, H - gw / 2 - 8);
      f = { dir: 'v', sign: right ? 1 : -1, pos: right ? -16 : W + 16, end: right ? W + 20 : -20, speed: 150 + 3 * Math.min(20, n), gapC: gc2, gapW: gw };
    }
    f.warn = FLARE_WARN; f.state = 'warn'; f.t = 0;
    return f;
  }
  function startFlare(g) {
    S.flare = planFlare(g.rng, S.sector, S.p); S.flares++;
    g.sfx('whoosh');
    tone({ f: 220, f2: 440, d: 0.5, type: 'triangle', v: 0.1 });
  }
  function tone(o) { try { TA.tone(o); } catch (e) {} }

  /* band test: true when (x, y) with radius rr is burned by the flare */
  function flareHits(f, x, y, rr) {
    var along = f.dir === 'h' ? y : x, across = f.dir === 'h' ? x : y;
    if (Math.abs(along - f.pos) > 13 + rr) return false;
    return Math.abs(across - f.gapC) > f.gapW / 2 - rr * 0.6;
  }

  /* ---------- combat ---------- */
  function hurt(g, src, why) {
    if (S.phase !== 'play' || S.p.inv > 0) return false;
    var p = S.p;
    var a = src ? Math.atan2(p.y - src.y, p.x - src.x) : -Math.PI / 2;
    if (S.shield > 0) {
      S.shield--; p.inv = 1.0;
      g.fx.ring(p.x, p.y, COL.cyan, 60, 0.4); g.sfx('spring'); g.fx.shake(4, 0.15);
      g.fx.text(C(p.x, 50, W - 50), Math.max(TOP + 26, p.y - 26), 'DEFLECTED', COL.cyan, 15);
      p.vx += Math.cos(a) * 180; p.vy += Math.sin(a) * 180;
      return true;
    }
    S.hull--; S.hitsThisSector++; S.hits++; S.hitLog.push(why || 'hit');
    S.combo = 0; S.comboT = 0;
    p.inv = 1.5;
    p.vx += Math.cos(a) * 260; p.vy += Math.sin(a) * 260;
    g.fx.flash('#ff2e6b', 0.35); g.fx.shake(10, 0.35); g.fx.hitstop(0.08);
    g.sfx('hurt'); g.buzz([30, 30, 60]);
    g.fx.burst(p.x, p.y, COL.pink, 22, 260);
    g.fx.text(C(p.x, 60, W - 60), Math.max(TOP + 26, p.y - 26), why === 'fuel' ? 'OUT OF FUEL' : 'HULL HIT', COL.pink, 16);
    if (S.hull <= 0) {
      S.phase = 'dead'; S.phaseT = 0; g.timeScale = 0.35;
      g.fx.burst(p.x, p.y, COL.cyan, 60, 360, 4); g.fx.burst(p.x, p.y, COL.gold, 30, 260, 3);
      S.wreck = [];
      for (var w = 0; w < 7; w++) { var wa = w / 7 * 6.283 + Math.random(); S.wreck.push({ x: p.x, y: p.y, vx: Math.cos(wa) * (30 + Math.random() * 50) + p.vx * 0.3, vy: Math.sin(wa) * (30 + Math.random() * 50) + p.vy * 0.3, a: Math.random() * 6, va: (Math.random() - 0.5) * 6, l: 4 + Math.random() * 6 }); }
      g.sfx('boom');
    }
    return true;
  }

  function dropOre(g, x, y, n, away, richN) {
    if (S.ores.length > 110) S.ores.splice(0, S.ores.length - 110);
    for (var i = 0; i < n + (richN || 0); i++) {
      var a = g.rng() * 6.283, s = 40 + g.rng() * 80;
      var rich = i >= n || g.rng() < 0.1;
      S.ores.push({ x: x, y: y, vx: Math.cos(a) * s + (away ? away.x : 0), vy: Math.sin(a) * s + (away ? away.y : 0), life: 6, val: rich ? 3 : 1, rich: rich, rot: Math.random() * 6 });
    }
  }

  function breakRock(g, rk) {
    if (rk.lode) { crackLode(g, rk); return; }
    var i = S.rocks.indexOf(rk);
    if (i > -1) S.rocks.splice(i, 1);
    S.rocksMined++;
    if (rk.iron) { g.addScore(25 * rk.size); g.fx.text(rk.x, rk.y - rk.r - 6, 'IRON +' + 25 * rk.size, '#cfe0ff', 14); }
    g.addScore(ROCK_PTS[rk.size]);
    g.fx.burst(rk.x, rk.y, COL.rock, 8 + rk.size * 5, 150 + rk.size * 40, 2.6);
    g.fx.burst(rk.x, rk.y, COL.gold, 4 + rk.size * 2, 120, 2);
    g.fx.ring(rk.x, rk.y, COL.violet, rk.r * 1.8, 0.3);
    g.fx.shake(1.5 + rk.size, 0.1);
    g.sfx('pop', 4 - rk.size);
    tone({ noise: true, f: 900, f2: 200, d: 0.12 + rk.size * 0.05, v: 0.12 + rk.size * 0.04 });
    var p = S.p, aw = Math.atan2(rk.y - p.y, rk.x - p.x);
    dropOre(g, rk.x, rk.y, 1, null, rk.iron ? 2 : 0);
    if (rk.size > 1) {
      // halves fly sideways and away from the ship, never toward it
      for (var k = 0; k < 2; k++) {
        var h = makeRock(g, rk.size - 1, rk.x, rk.y);
        var side = aw + (k ? 1 : -1) * (0.6 + g.rng() * 0.5);
        var sp = 40 + g.rng() * 30 + Math.hypot(rk.vx, rk.vy) * 0.6;
        h.x += Math.cos(side) * h.r * 0.8; h.y += Math.sin(side) * h.r * 0.8;
        h.vx = Math.cos(side) * sp; h.vy = Math.sin(side) * sp;
        h.grace = 0.45; h.inField = true;
        S.rocks.push(h);
      }
    }
  }

  /* the Motherlode sheds splinters as it is cut, and cracks open at the end */
  function lodeShed(g, rk) {
    var f = rk.hp / rk.maxHp;
    while (rk.shed > 0 && f < rk.shed / 4) {
      rk.shed--;
      g.fx.shake(6, 0.25); g.sfx('boom'); g.fx.ring(rk.x, rk.y, COL.gold, rk.r * 1.6, 0.4);
      dropOre(g, rk.x, rk.y, 4, null, 1);
      for (var k = 0; k < 3; k++) {
        var a = (k / 3) * 6.283 + g.rng() * 1.2, h = makeRock(g, 1 + (k === 0 ? 1 : 0), rk.x + Math.cos(a) * rk.r, rk.y + Math.sin(a) * rk.r);
        h.vx = Math.cos(a) * 70; h.vy = Math.sin(a) * 70; h.grace = 0.6; h.inField = true;
        S.rocks.push(h);
      }
      g.fx.text(rk.x, rk.y - rk.r - 10, Math.round(f * 100) + '% LEFT', COL.gold, 16);
    }
  }
  function crackLode(g, rk) {
    var i = S.rocks.indexOf(rk);
    if (i > -1) S.rocks.splice(i, 1);
    S.lode = null; S.rocksMined++;
    var bonus = 1500 + 300 * S.hull;
    g.addScore(bonus);
    for (var k = 0; k < 4; k++) g.fx.ring(rk.x, rk.y, [COL.gold, COL.cyan, COL.pink, COL.green][k], 90 + k * 50, 0.5 + k * 0.15);
    g.fx.burst(rk.x, rk.y, COL.gold, 50, 380, 3.4, 0.9); g.fx.burst(rk.x, rk.y, COL.rock, 30, 300, 3);
    g.fx.flash('#fff0c0', 0.35); g.fx.shake(12, 0.5); g.fx.hitstop(0.12); g.buzz([40, 40, 80]);
    g.sfx('win');
    for (var n = 0; n < 6; n++) tone({ f: TA.note([0, 2, 4, 7, 9, 12][n], 330), d: 0.3, type: 'triangle', v: 0.12, at: n * 0.08 });
    dropOre(g, rk.x, rk.y, 16, null, 4);
    S.won = true; S.lodeBonus = bonus;
    S.mines.forEach(function (m) { g.fx.burst(m.x, m.y, COL.mine, 10, 160); }); S.mines.length = 0;
    S.drones.forEach(function (d) { g.fx.burst(d.x, d.y, COL.drone, 12, 160); }); S.drones.length = 0;
    S.bullets.length = 0; S.flare = null; S.warns.length = 0;
    S.phase = 'clear'; S.phaseT = -1.4;
    S.banner = 'MOTHERLODE CRACKED'; S.sub = 'You beat the drift! +' + bonus; S.bannerT = 3.0; S.bannerCol = COL.gold;
    if (g.mode === 'daily') S.finishT = 3.2;
  }

  function killThing(g, list, e, color, pts, ore) {
    var i = list.indexOf(e);
    if (i > -1) list.splice(i, 1);
    S.kills++;
    g.addScore(pts);
    g.fx.burst(e.x, e.y, color, 20, 260, 3); g.fx.ring(e.x, e.y, color, 50, 0.35);
    g.fx.text(e.x, e.y - 16, '+' + pts, '#ffffff', 15);
    g.fx.shake(4, 0.15); g.sfx('hit');
    if (ore) dropOre(g, e.x, e.y, ore);
  }

  function touchRock(e) {
    for (var j = 0; j < S.rocks.length; j++) { var rk = S.rocks[j]; if (TA.dist(rk.x, rk.y, e.x, e.y) < rk.r * 0.86 + e.r - 2) return rk; }
    return null;
  }
  function lured(g, list, e, color, pts, ore, label) {
    killThing(g, list, e, color, pts * mult(), ore);
    g.fx.text(e.x, e.y + 8, label, color, 13);
    g.sfx('boom');
  }

  function collect(g, o) {
    S.wallet += o.val; S.totalOre += o.val; S.got += o.val;
    S.fuel = Math.min(maxFuel(), S.fuel + ORE_FUEL * o.val);
    S.combo++; S.comboT = COMBO_T;
    if (S.combo > S.bestCombo) S.bestCombo = S.combo;
    var m = mult(), pts = 10 * o.val * m;
    g.addScore(pts);
    g.fx.burst(o.x, o.y, o.rich ? COL.green : COL.gold, o.rich ? 10 : 5, 120, 2);
    if (o.rich || m > 1 || S.combo % 4 === 0) g.fx.text(o.x, o.y - 12, '+' + pts, o.rich ? COL.green : m > 1 ? COL.gold : '#ffffff', 12 + Math.min(8, m * 1.6));
    if (S.combo > 0 && S.combo % 8 === 0) { g.fx.text(W / 2, 120, 'x' + m + ' COMBO', COL.gold, 24); g.sfx('combo', m * 2); }
    if (S.oreSnd <= 0) { g.sfx('coin', Math.min(12, Math.floor(S.combo / 2))); S.oreSnd = 0.06; }
    g.stat('ore', S.wallet);
  }

  /* ---------- first-sight callouts ---------- */
  var CALL = {
    ore: ['FLY THROUGH ORE: FUEL + POINTS', COL.gold], hot: ['GOLD BEAM: 3X FASTER UP CLOSE', COL.gold],
    mine: ['MINE: LURE IT INTO A ROCK', COL.pink], flare: ['FLARE: GET IN THE BLUE LANE', COL.flare],
    drone: ['DRONE: DODGE ITS SHOTS', COL.blue], iron: ['IRON: ONLY A GOLD BEAM CUTS IT', '#cfe0ff'],
    lode: ['MOTHERLODE: GET CLOSE AND CUT', COL.gold]
  };
  function seeOnce(kind, ref) {
    if (S.seen[kind]) return;
    S.seen[kind] = true;
    S.callouts.push({ kind: kind, ref: ref, t: 0, dur: 2.8 });
    if (S.callouts.length === 1) tone({ f: 880, f2: 1320, d: 0.09, type: 'sine', v: 0.06 });
  }
  function inField(e, m) { return e.x > m && e.x < W - m && e.y > TOP + m && e.y < H - m; }
  function scanCallouts() {
    var i;
    for (i = 0; i < S.ores.length; i++) if (inField(S.ores[i], 30)) { seeOnce('ore', S.ores[i]); break; }
    for (i = 0; i < S.mines.length; i++) if (inField(S.mines[i], 30)) seeOnce('mine', S.mines[i]);
    for (i = 0; i < S.drones.length; i++) if (inField(S.drones[i], 30)) seeOnce('drone', S.drones[i]);
    if (S.flare) seeOnce('flare', S.flare);
    if (S.lode && S.lode.y > 90) seeOnce('lode', S.lode);
    for (i = 0; i < S.rocks.length; i++) if (S.rocks[i].iron && !S.rocks[i].lode && inField(S.rocks[i], 40)) { seeOnce('iron', S.rocks[i]); break; }
  }
  function calloutXY(c) {
    var r = c.ref;
    if (c.kind === 'flare') return r.dir === 'h' ? { x: r.gapC, y: (TOP + H) / 2 + 90 } : { x: W / 2, y: C(r.gapC + 70, TOP + 70, H - 60) };
    if (c.kind === 'hot') return { x: S.p.x, y: S.p.y - 16 };
    return { x: r.x, y: r.y - (r.r || 8) - 4 };
  }
  function drawCallout(ctx, c) {
    var q = calloutXY(c), a = C(Math.min(c.t / 0.2, (c.dur - c.t) / 0.4), 0, 1), txt = CALL[c.kind][0], col = CALL[c.kind][1];
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    var w = ctx.measureText(txt).width + 22, h = 24;
    var px = C(q.x, w / 2 + 6, W - w / 2 - 6), py = C(q.y - 22, TOP + 58, H - 40);
    ctx.fillStyle = 'rgba(8,10,18,0.88)'; TA.rrect(ctx, px - w / 2, py - h / 2, w, h, 12); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
    if (q.y - 22 >= TOP + 58) {
      var tipX = C(q.x, px - w / 2 + 12, px + w / 2 - 12);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(tipX - 6, py + h / 2); ctx.lineTo(tipX + 6, py + h / 2); ctx.lineTo(tipX, py + h / 2 + 7); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, px, py + 1);
    ctx.restore();
  }

  /* ---------- shop ---------- */
  function openShop(g) {
    var pool = UPGRADES.filter(function (u) { return u.id === 'patch' ? S.hull < S.maxHull : lvl(u.id) < u.max; });
    var picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(g.rng() * pool.length), 1)[0]);
    S.choices = picks; S.hover = -1;
    S.phase = 'shop'; S.phaseT = 0;
  }
  function buy(g, i) {
    if (S.phase !== 'shop' || S.phaseT < 0.35) return;
    if (i === 3) { // save the ore
      g.sfx('click'); g.fx.text(W / 2, H / 2, 'ORE SAVED', COL.gold, 22);
      beginSector(g); return;
    }
    var u = S.choices[i];
    if (!u) return;
    var c = costOf(u);
    if (S.wallet < c) { g.sfx('miss'); S.deny = 0.35; S.denyI = i; return; }
    S.wallet -= c;
    S.up[u.id] = (S.up[u.id] || 0) + 1;
    if (u.id === 'patch') S.hull = Math.min(S.maxHull, S.hull + 1);
    g.sfx('power');
    g.fx.text(W / 2, H / 2, u.name.toUpperCase(), COL.cyan, 24);
    g.fx.flash(COL.cyan, 0.15);
    beginSector(g);
  }
  function cardRect(i) { return i === 3 ? { x: 110, y: 520, w: 180, h: 46 } : { x: 28, y: 200 + i * 102, w: W - 56, h: 90 }; }
  function cardAt(x, y) {
    for (var i = 0; i < 4; i++) {
      if (i < 3 && !S.choices[i]) continue;
      var r = cardRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
    }
    return -1;
  }

  /* ---------- update ---------- */
  function pointerWant() {
    var st = S.steer;
    if (!st) return null;
    var tx = st.x, ty = st.y;
    if (st.type !== 'mouse') {
      // keep the ship just above the thumb, easing to zero near the bottom edge
      ty = st.y - 56 * C((H - st.y) / 120, 0, 1);
    }
    st.tx = C(tx, SHIP_R, W - SHIP_R); st.ty = C(ty, SHIP_R, H - SHIP_R);
    return wantToward(S.p, st.tx, st.ty);
  }
  function keyWant(g) {
    var k = g.keys, ax = 0, ay = 0;
    if (k.ArrowLeft || k.KeyA) ax -= 1;
    if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1;
    if (k.ArrowDown || k.KeyS) ay += 1;
    if (!ax && !ay) return null;
    var l = Math.hypot(ax, ay);
    return { vx: ax / l * VMAX, vy: ay / l * VMAX };
  }

  function update(g, dt) {
    var p = S.p, i, n = S.sector;
    S.phaseT += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.hotT > 0) S.hotT -= dt;
    // a callout waits until the sector banner has gone, so the two never sit on each other
    if (S.callouts.length && S.bannerT <= 0.2) { S.callouts[0].t += dt; if (S.callouts[0].t > S.callouts[0].dur || S.phase === 'shop') S.callouts.shift(); }
    if (S.deny > 0) S.deny -= dt;
    updateStars(dt);

    if (S.phase === 'dead') {
      updateDrift(g, dt);
      if (S.phaseT > 0.75) {
        g.timeScale = 1;
        g.over({
          message: 'Hull breached in sector ' + S.sector + ', ' + sectorName(S.sector) + (S.won ? ', after you beat the drift.' : S.sector === LODE_SECTOR && S.lode ? ', with the Motherlode at ' + Math.round(S.lode.hp / S.lode.maxHp * 100) + '%.' : '.') + (S.sector < LODE_SECTOR ? ' The Motherlode waits in sector ' + LODE_SECTOR + '.' : ''),
          stats: [['Sector', S.sector], ['Ore mined', S.totalOre], ['Best combo', S.bestCombo]],
          delay: 250
        });
      }
      return;
    }
    if (S.phase === 'shop') { updateDrift(g, dt * 0.25); return; }

    /* ship */
    var want = keyWant(g) || pointerWant();
    p.thr = TA.lerp(p.thr, shipStep(p, want, dt), 1 - Math.exp(-12 * dt));
    if (want && (Math.abs(want.vx) + Math.abs(want.vy) > 1)) {
      var ta = Math.atan2(want.vy - p.vy * 0.3, want.vx - p.vx * 0.3), da = Math.atan2(Math.sin(ta - p.ang), Math.cos(ta - p.ang));
      p.ang += da * Math.min(1, 10 * dt);
    } else if (Math.hypot(p.vx, p.vy) > 30) {
      var va = Math.atan2(p.vy, p.vx), db = Math.atan2(Math.sin(va - p.ang), Math.cos(va - p.ang));
      p.ang += db * Math.min(1, 3 * dt);
    }
    if (p.thr > 0.15 && Math.random() < 0.7) {
      g.fx.spray(p.x - Math.cos(p.ang) * 9, p.y - Math.sin(p.ang) * 9, Math.random() < 0.5 ? COL.pink : COL.violet, 1, p.ang + Math.PI, 0.5, 120 * p.thr);
    }
    if (p.inv > 0) p.inv -= dt;
    p.trail.push({ x: p.x, y: p.y, a: 1 });
    if (p.trail.length > 14) p.trail.shift();

    if (S.phase === 'play') {
      S.secT += dt; S.runT = (S.runT || 0) + dt;
      /* fuel */
      S.fuel -= drain() * dt;
      if (S.fuel <= 0) { S.fuel = 0; if (hurt(g, null, 'fuel')) S.fuel = maxFuel() * 0.25; else S.fuel = 1; }
      if (S.fuel < maxFuel() * 0.22) { S.lowSnd -= dt; if (S.lowSnd <= 0) { S.lowSnd = 0.6; tone({ f: 880, f2: 660, d: 0.08, type: 'square', v: 0.06 }); } }
      if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) S.combo = 0; }

      /* spawning */
      var pendR = 0;
      for (i = 0; i < S.warns.length; i++) if (S.warns[i].kind === 'rock') pendR++;
      var big = 0;
      for (i = 0; i < S.rocks.length; i++) big += S.rocks[i].size === 3 ? 1 : S.rocks[i].size === 2 ? 0.5 : 0.25;
      S.rockT -= dt;
      if (S.rockT <= 0 && big + pendR < rockTarget(n)) { queueRock(g); S.rockT = Math.max(0.35, 1.6 - n * 0.09) * (0.7 + g.rng() * 0.6); }
      if (mineEvery(n)) {
        S.mineT -= dt;
        var pm = S.warns.filter(function (w) { return w.kind === 'mine'; }).length;
        if (S.mineT <= 0) { if (S.mines.length + pm < mineMax(n)) queueMine(g); S.mineT = mineEvery(n) * (0.75 + g.rng() * 0.5); }
      }
      if (droneEvery(n)) {
        S.droneT -= dt;
        var pd = S.warns.filter(function (w) { return w.kind === 'drone'; }).length;
        if (S.droneT <= 0) { if (S.drones.length + pd < droneMax(n)) queueDrone(g); S.droneT = droneEvery(n) * (0.75 + g.rng() * 0.5); }
      }
      if (flareEvery(n) && !S.flare) {
        S.flareT -= dt;
        if (S.flareT <= 0) { startFlare(g); S.flareT = flareEvery(n) * (0.8 + g.rng() * 0.4); }
      }
      for (i = S.warns.length - 1; i >= 0; i--) {
        var w = S.warns[i]; w.t += dt;
        // never pop in on top of the ship: if it flew to the arrow, hold the spawn a moment
        if (w.t >= w.dur && TA.dist(w.sx, w.sy, p.x, p.y) < (w.kind === 'rock' ? ROCK_R[w.size] : 14) + SHIP_R + 60) { w.t = w.dur - 0.25; continue; }
        if (w.t >= w.dur) {
          S.warns.splice(i, 1);
          if (w.kind === 'rock') { var rk = makeRock(g, w.size, w.sx, w.sy); rk.vx = w.vx; rk.vy = w.vy; rk.iron = !!w.iron; if (rk.iron) { rk.hp = rk.maxHp = rk.maxHp * 1.3; } S.rocks.push(rk); }
          if (w.kind === 'mine') S.mines.push({ id: ++S.idc, x: w.sx, y: w.sy, vx: w.vx, vy: w.vy, life: 9, t: 0, r: 9 });
          if (w.kind === 'drone') S.drones.push({ id: ++S.idc, x: w.sx, y: w.sy, vx: w.vx, vy: w.vy, life: 13, fire: 2.2, t: 0, r: 12, orbit: g.rng() * 6.283, odir: g.rng() < 0.5 ? 1 : -1, hitT: 0 });
          if (w.kind !== 'rock') g.sfx('blip');
        }
      }

      /* lasers */
      laser(g, dt);
      scanCallouts();

      /* sector quota */
      if (S.sector !== LODE_SECTOR && S.got >= S.quota) {
        S.phase = 'clear'; S.phaseT = 0;
        var bonus = 150 * n + (S.hitsThisSector ? 0 : 100 + 40 * n);
        g.addScore(bonus);
        S.banner = S.hitsThisSector ? 'SECTOR CLEAR' : 'FLAWLESS SECTOR'; S.sub = '+' + bonus; S.bannerT = 1.6;
        g.sfx('win'); g.fx.flash(COL.gold, 0.12);
        S.beams = [];
        S.warns.length = 0;
        S.mines.forEach(function (m) { g.fx.burst(m.x, m.y, COL.mine, 10, 160); }); S.mines.length = 0;
        S.drones.forEach(function (d) { g.fx.burst(d.x, d.y, COL.drone, 12, 160); }); S.drones.length = 0;
        S.bullets.length = 0;
        if (S.flare) { S.flare = null; }
      }
    } else if (S.phase === 'clear') {
      if (S.finishT > 0) {
        S.finishT -= dt;
        if (S.finishT <= 0) {
          g.over({ title: 'You beat the drift!', message: 'You cracked the Motherlode in ' + fmtT(S.runT) + ' with ' + S.hull + ' hull left.', stats: [['Sectors', S.sector], ['Ore mined', S.totalOre], ['Best combo', S.bestCombo]], delay: 250 });
          S.phase = 'done';
        }
        updateDrift(g, dt); return;
      }
      if (S.phaseT > 1.6) { S.ores.length = 0; openShop(g); return; }
    }

    updateDrift(g, dt);
    if (S.phase === 'play') { updateHazards(g, dt); collide(g); }
    if (S.oreSnd > 0) S.oreSnd -= dt;
  }

  function fmtT(t) { t = Math.round(t || 0); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); }

  function laser(g, dt) {
    var p = S.p, R = laserRange(), used = {}, nb = beams();
    S.beams = [];
    var groups = [['r', S.rocks]];   // a mining laser: it only cuts rock
    for (var b = 0; b < nb; b++) {
      var best = null, bd = 1e9, kind = null;
      for (var gi = 0; gi < groups.length; gi++) {
        var arr = groups[gi][1];
        for (var i = 0; i < arr.length; i++) {
          var e = arr[i];
          if (used[e.id]) continue;
          if (e.x < 0 || e.x > W || e.y < 0 || e.y > H) continue;
          var d = TA.dist(e.x, e.y, p.x, p.y) - e.r;
          if (d < R && d < bd) { bd = d; best = e; kind = groups[gi][0]; }
        }
      }
      if (!best) break;
      used[best.id] = true;
      /* the skill lever: up close the beam runs hot (gold, 2.6x); far away it barely scratches */
      var hr = hotR(), hot = bd < hr, m = hot ? HOT_MULT : TA.lerp(1, FAR_MULT, C((bd - hr) / (R - hr), 0, 1));
      if (best.iron && !hot) m = 0;
      S.beams.push({ e: best, hot: hot, dead: m === 0 });
      S.beamTime += dt; if (hot) { S.hotTime += dt; S.hotT = 0.15; }
      best.hp -= laserDps() * m * dt; best.hitT = m ? 0.06 : 0; if (!m) best.deflT = 0.1;
      var a = Math.atan2(p.y - best.y, p.x - best.x), hx = best.x + Math.cos(a) * best.r * 0.8, hy = best.y + Math.sin(a) * best.r * 0.8;
      if (Math.random() < (hot ? 0.9 : 0.4)) g.fx.spray(hx, hy, hot ? (Math.random() < 0.6 ? COL.gold : '#ffffff') : (m ? '#9fe8ff' : '#8a93bf'), hot ? 2 : 1, a, 1.4, hot ? 220 : 120);
      if (hot) seeOnce('hot', p);
      if (best.iron && !best.lode) seeOnce('iron', best);
      if (best.lode) lodeShed(g, best);
      if (best.hp <= 0) {
        breakRock(g, best);
      }
    }
    if (S.beams.length) {
      S.laserSnd -= dt;
      var anyHot = S.beams.some(function (b) { return b.hot; });
      if (S.laserSnd <= 0) { S.laserSnd = anyHot ? 0.07 : 0.13; tone({ noise: true, f: anyHot ? 1800 + Math.random() * 400 : 2800 + Math.random() * 600, f2: anyHot ? 700 : 1500, d: 0.06, v: anyHot ? 0.07 : 0.035, hp: true }); }
    }
  }

  function updateStars(dt) {
    for (var i = 0; i < S.stars.length; i++) {
      var s = S.stars[i]; s.y += (6 + s.z * 22) * dt;
      if (s.y > H) { s.y -= H; s.x = Math.random() * W; }
    }
  }

  /* rocks and ore keep drifting on every screen */
  function updateDrift(g, dt) {
    var i, p = S.p;
    for (i = S.rocks.length - 1; i >= 0; i--) {
      var rk = S.rocks[i];
      if (rk.lode) { // the Motherlode floats in from the top, then wanders slowly in the middle
        rk.lt = (rk.lt || 0) + dt;
        if (rk.y < 230) { rk.vy = 46; rk.vx = 0; }
        else { rk.vx = Math.sin(rk.lt * 0.35) * 22; rk.vy = Math.sin(rk.lt * 0.23 + 1) * 14; }
        rk.x = C(rk.x + rk.vx * dt, rk.r + 4, W - rk.r - 4); rk.y += rk.vy * dt; rk.rot += rk.spin * dt;
        if (rk.y > 230) rk.y = C(rk.y, 200, H - rk.r - 40);
        if (rk.hitT > 0) rk.hitT -= dt; if (rk.deflT > 0) rk.deflT -= dt;
        continue;
      }
      rk.x += rk.vx * dt; rk.y += rk.vy * dt; rk.rot += rk.spin * dt;
      if (rk.grace > 0) rk.grace -= dt;
      if (rk.hitT > 0) rk.hitT -= dt; if (rk.deflT > 0) rk.deflT -= dt;
      var inside = rk.x > rk.r && rk.x < W - rk.r && rk.y > rk.r && rk.y < H - rk.r;
      if (inside) rk.inField = true;
      var m = rk.r + 40;
      if (rk.x < -m || rk.x > W + m || rk.y < -m || rk.y > H + m) S.rocks.splice(i, 1);
    }
    var mag = magnetR();
    if (S.phase === 'clear') mag = 2000;
    for (i = S.ores.length - 1; i >= 0; i--) {
      var o = S.ores[i];
      o.life -= dt; o.rot += dt * 3;
      var d = TA.dist(o.x, o.y, p.x, p.y);
      if (d < mag && S.phase !== 'dead' && S.phase !== 'shop') {
        var pull = 520 * (1 - d / (mag + 1)) + 160;
        o.vx = TA.lerp(o.vx, (p.x - o.x) / d * pull, 1 - Math.exp(-7 * dt));
        o.vy = TA.lerp(o.vy, (p.y - o.y) / d * pull, 1 - Math.exp(-7 * dt));
      } else { var k = Math.exp(-1.6 * dt); o.vx *= k; o.vy *= k; o.vy += 6 * dt; }
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.x < 4) { o.x = 4; o.vx = Math.abs(o.vx); } if (o.x > W - 4) { o.x = W - 4; o.vx = -Math.abs(o.vx); }
      if (o.y < 4) { o.y = 4; o.vy = Math.abs(o.vy); } if (o.y > H - 4) { o.y = H - 4; o.vy = -Math.abs(o.vy); }
      if ((S.phase === 'play' || S.phase === 'clear') && d < SHIP_R + 9) { S.ores.splice(i, 1); collect(g, o); continue; }
      if (o.life <= 0) S.ores.splice(i, 1);
    }
    for (i = 0; i < p.trail.length; i++) p.trail[i].a -= dt * 4;
    if (S.wreck) for (i = 0; i < S.wreck.length; i++) { var wk = S.wreck[i], kk = Math.exp(-0.4 * dt); wk.vx *= kk; wk.vy *= kk; wk.x += wk.vx * dt; wk.y += wk.vy * dt; wk.a += wk.va * dt; }
  }

  function updateHazards(g, dt) {
    var p = S.p, i, n = S.sector;
    for (i = S.mines.length - 1; i >= 0; i--) {
      var m = S.mines[i]; m.t += dt; m.life -= dt;
      var dx = p.x - m.x, dy = p.y - m.y, dl = Math.hypot(dx, dy) || 1, ms = mineSpeed(n);
      var k = 1 - Math.exp(-1.5 * dt);
      m.vx = TA.lerp(m.vx, dx / dl * ms, k); m.vy = TA.lerp(m.vy, dy / dl * ms, k);
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.hitT > 0) m.hitT -= dt;
      if (m.life <= 0) { g.fx.burst(m.x, m.y, COL.mine, 10, 140); g.sfx('pop', 0); S.mines.splice(i, 1); }
    }
    for (i = S.drones.length - 1; i >= 0; i--) {
      var d = S.drones[i]; d.t += dt; if (d.hitT > 0) d.hitT -= dt;
      d.life -= dt;
      if (d.life <= 0) { // out of time: the drone flies off the nearest edge
        if (!d.leaving) { d.leaving = true; var lx = d.x < W / 2 ? -1 : 1; d.lx = lx; }
        d.vx = TA.lerp(d.vx, d.lx * 260, 1 - Math.exp(-3 * dt)); d.vy *= Math.exp(-3 * dt);
        d.x += d.vx * dt; d.y += d.vy * dt;
        if (d.x < -30 || d.x > W + 30) S.drones.splice(i, 1);
        continue;
      }
      d.orbit += dt * 0.7 * d.odir;
      var gx = p.x + Math.cos(d.orbit) * 135, gy = p.y + Math.sin(d.orbit) * 135;
      gx = C(gx, 20, W - 20); gy = C(gy, TOP, H - 20);
      var ex = gx - d.x, ey = gy - d.y, el = Math.hypot(ex, ey) || 1, ds = Math.min(droneSpeed(n), el * 2.5);
      var k2 = 1 - Math.exp(-2.2 * dt);
      d.vx = TA.lerp(d.vx, ex / el * ds, k2); d.vy = TA.lerp(d.vy, ey / el * ds, k2);
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.fire -= dt;
      if (d.fire <= 0) {
        d.fire = Math.max(1.1, 2.8 - n * 0.1);
        var ba = Math.atan2(p.y - d.y, p.x - d.x), bs = 165 + Math.min(80, n * 5);
        S.bullets.push({ x: d.x + Math.cos(ba) * 12, y: d.y + Math.sin(ba) * 12, vx: Math.cos(ba) * bs, vy: Math.sin(ba) * bs, life: 4, r: 4 });
        tone({ f: 980, f2: 420, d: 0.1, type: 'square', v: 0.07 });
      }
    }
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) S.bullets.splice(i, 1);
    }
    // lure them into rock: mines and drones that touch a rock blow up
    for (i = S.mines.length - 1; i >= 0; i--) { var rk1 = touchRock(S.mines[i]); if (rk1) { rk1.hp -= 0.25; rk1.hitT = 0.1; lured(g, S.mines, S.mines[i], COL.mine, 40, 1, 'CRUSHED'); if (rk1.hp <= 0) breakRock(g, rk1); } }
    for (i = S.drones.length - 1; i >= 0; i--) { var rk2 = touchRock(S.drones[i]); if (rk2) { rk2.hp -= 0.25; rk2.hitT = 0.1; lured(g, S.drones, S.drones[i], COL.drone, 100, 3, 'CRUSHED'); if (rk2.hp <= 0) breakRock(g, rk2); } }
    var f = S.flare;
    if (f) {
      f.t += dt;
      if (f.state === 'warn') {
        if (f.t >= f.warn) { f.state = 'burn'; g.sfx('boom'); g.fx.shake(5, 0.3); g.fx.flash(COL.flare, 0.12); }
        else if (Math.floor((f.t - dt) * 2) !== Math.floor(f.t * 2)) g.sfx('tick');
      } else {
        f.pos += f.sign * f.speed * dt;
        // burn sparks along the band
        for (var s = 0; s < 3; s++) {
          var q = Math.random() * (f.dir === 'h' ? W : H);
          if (Math.abs(q - f.gapC) < f.gapW / 2) continue;
          var sx = f.dir === 'h' ? q : f.pos, sy = f.dir === 'h' ? f.pos : q;
          g.fx.spray(sx, sy, Math.random() < 0.5 ? COL.flare : COL.gold, 1, f.dir === 'h' ? (f.sign > 0 ? Math.PI / 2 : -Math.PI / 2) : (f.sign > 0 ? 0 : Math.PI), 1.2, 140);
        }
        for (i = S.mines.length - 1; i >= 0; i--) if (flareHits(f, S.mines[i].x, S.mines[i].y, S.mines[i].r)) lured(g, S.mines, S.mines[i], COL.mine, 40, 1, 'BURNED');
        for (i = S.drones.length - 1; i >= 0; i--) if (flareHits(f, S.drones[i].x, S.drones[i].y, S.drones[i].r)) lured(g, S.drones, S.drones[i], COL.drone, 100, 3, 'BURNED');
        for (i = S.bullets.length - 1; i >= 0; i--) if (flareHits(f, S.bullets[i].x, S.bullets[i].y, 4)) S.bullets.splice(i, 1);
        if (flareHits(f, p.x, p.y, SHIP_R)) hurt(g, { x: f.dir === 'v' ? f.pos : p.x, y: f.dir === 'h' ? f.pos : p.y }, 'flare');
        if ((f.sign > 0 && f.pos > f.end) || (f.sign < 0 && f.pos < f.end)) {
          S.flare = null;
          if (S.phase === 'play') { g.addScore(30); g.fx.text(p.x, p.y - 24, 'SURVIVED +30', COL.gold, 13); }
        }
      }
    }
  }

  function collide(g) {
    var p = S.p, i;
    if (S.phase !== 'play') return;
    for (i = 0; i < S.rocks.length; i++) {
      var rk = S.rocks[i];
      if (rk.grace > 0) continue;
      var d = TA.dist(rk.x, rk.y, p.x, p.y);
      if (d < rk.r * 0.86 + SHIP_R - 2) {
        var a = Math.atan2(rk.y - p.y, rk.x - p.x);
        if (hurt(g, rk, 'rock')) { rk.vx += Math.cos(a) * 60; rk.vy += Math.sin(a) * 60; }
        // never stay inside a rock
        p.x = rk.x - Math.cos(a) * (rk.r * 0.86 + SHIP_R); p.y = rk.y - Math.sin(a) * (rk.r * 0.86 + SHIP_R);
        p.x = C(p.x, SHIP_R, W - SHIP_R); p.y = C(p.y, SHIP_R, H - SHIP_R);
        if (S.phase !== 'play') return;
      }
    }
    for (i = S.mines.length - 1; i >= 0; i--) {
      var m = S.mines[i];
      if (TA.dist(m.x, m.y, p.x, p.y) < m.r + SHIP_R - 1) {
        if (p.inv > 0) continue;
        S.mines.splice(i, 1);
        g.fx.burst(m.x, m.y, COL.mine, 24, 280); g.fx.ring(m.x, m.y, COL.mine, 60, 0.35);
        hurt(g, m, 'mine');
        if (S.phase !== 'play') return;
      }
    }
    for (i = S.drones.length - 1; i >= 0; i--) {
      var d2 = S.drones[i];
      if (TA.dist(d2.x, d2.y, p.x, p.y) < d2.r + SHIP_R - 2 && p.inv <= 0) { S.drones.splice(i, 1); g.fx.burst(d2.x, d2.y, COL.drone, 20, 240); hurt(g, d2, 'drone'); if (S.phase !== 'play') return; }
    }
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      if (TA.dist(b.x, b.y, p.x, p.y) < b.r + SHIP_R - 3 && p.inv <= 0) { S.bullets.splice(i, 1); hurt(g, b, 'bullet'); if (S.phase !== 'play') return; }
    }
  }

  /* ---------- draw ---------- */
  function drawBg(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, COL.bg1); gr.addColorStop(1, COL.bg0);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 330, 150, 190, '#3b2a7a', 0.45);
    glow(ctx, 60, 520, 170, '#123a5a', 0.4);
    for (var i = 0; i < S.stars.length; i++) {
      var s = S.stars[i];
      ctx.globalAlpha = 0.25 + s.z * 0.6;
      ctx.fillStyle = s.z > 0.8 ? '#cfe8ff' : '#8ea0d8';
      ctx.fillRect(s.x, s.y, 1 + s.z * 1.4, 1 + s.z * 1.4);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawRock(ctx, rk) {
    var n = rk.pts.length, hit = rk.hitT > 0;
    ctx.save();
    ctx.translate(rk.x, rk.y); ctx.rotate(rk.rot);
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.283, rr = rk.r * rk.pts[i];
      if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    if (rk.lode) {
      var lg = ctx.createRadialGradient(-rk.r * 0.3, -rk.r * 0.3, 4, 0, 0, rk.r);
      lg.addColorStop(0, '#3a2f5c'); lg.addColorStop(1, '#14112a');
      ctx.fillStyle = lg; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = hit ? '#fff1c4' : COL.gold; ctx.stroke();
    } else if (rk.iron) {
      ctx.fillStyle = '#1d2a44'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = hit ? '#ffffff' : '#a9bfe6'; ctx.stroke();
      // riveted plates
      ctx.strokeStyle = 'rgba(169,191,230,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-rk.r * 0.7, -rk.r * 0.1); ctx.lineTo(rk.r * 0.7, rk.r * 0.15); ctx.moveTo(-rk.r * 0.1, -rk.r * 0.7); ctx.lineTo(rk.r * 0.05, rk.r * 0.7); ctx.stroke();
      ctx.fillStyle = '#cfe0ff';
      for (var rv = 0; rv < 4; rv++) { var ra = rv * 1.571 + 0.6; ctx.beginPath(); ctx.arc(Math.cos(ra) * rk.r * 0.5, Math.sin(ra) * rk.r * 0.5, 1.6, 0, 6.283); ctx.fill(); }
    } else {
      ctx.fillStyle = '#1a1e36'; ctx.fill();
      ctx.lineWidth = rk.size === 3 ? 2.5 : 2;
      ctx.strokeStyle = hit ? '#ffe7a8' : COL.rock; ctx.stroke();
      // inner facet
      ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-rk.r * 0.4, -rk.r * 0.2); ctx.lineTo(rk.r * 0.1, rk.r * 0.3); ctx.lineTo(rk.r * 0.45, -rk.r * 0.1); ctx.stroke();
    }
    // ore veins
    for (var v = 0; v < rk.veins.length; v++) {
      var ve = rk.veins[v];
      ctx.fillStyle = rk.iron ? COL.green : COL.gold;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(ve.x * rk.r, ve.y * rk.r, (rk.lode ? 3 : 1.6) * ve.s, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (rk.lode) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, rk.x, rk.y, rk.r * 1.5, COL.gold, 0.22 + 0.08 * Math.sin((rk.lt || 0) * 3)); ctx.restore();
    }
    // damage crack ring while being mined
    if (rk.hp < rk.maxHp) {
      var f = 1 - C(rk.hp / rk.maxHp, 0, 1);
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.35 + 0.5 * f) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rk.x, rk.y, rk.r + 4, -Math.PI / 2, -Math.PI / 2 + f * 6.283); ctx.stroke();
    }
  }

  function drawWarn(ctx, w, t) {
    var k = w.t / w.dur, col = w.kind === 'rock' ? COL.rock : w.kind === 'mine' ? COL.mine : COL.drone;
    var x = C(w.x, 14, W - 14), y = C(w.y, TOP + 12, H - 14);
    if (w.ny === -1) y = TOP + 12;
    var ang = Math.atan2(-w.ny, -w.nx); // pointing inward
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.globalAlpha = 0.45 + 0.5 * Math.abs(Math.sin(t * 12));
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    for (var c = 0; c < 2; c++) {
      var o = c * 8 + k * 6;
      ctx.beginPath(); ctx.moveTo(-6 + o, -8); ctx.lineTo(2 + o, 0); ctx.lineTo(-6 + o, 8); ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 15, -Math.PI / 2, -Math.PI / 2 + k * 6.283); ctx.stroke();
    if (w.kind !== 'rock') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 26, col, 0.5 + 0.3 * Math.sin(t * 16)); ctx.restore(); }
  }

  function drawFlare(ctx, f, t) {
    var hz = f.dir === 'h', g0 = f.gapC - f.gapW / 2, g1 = f.gapC + f.gapW / 2;
    ctx.save();
    // the safe lane runs through the whole field in the direction of travel
    var la = f.state === 'warn' ? 0.10 + 0.06 * Math.sin(t * 10) : 0.08;
    ctx.fillStyle = 'rgba(53,217,242,' + la + ')';
    if (hz) ctx.fillRect(g0, 0, f.gapW, H); else ctx.fillRect(0, g0, W, f.gapW);
    ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]);
    ctx.beginPath();
    if (hz) { ctx.moveTo(g0, 0); ctx.lineTo(g0, H); ctx.moveTo(g1, 0); ctx.lineTo(g1, H); }
    else { ctx.moveTo(0, g0); ctx.lineTo(W, g0); ctx.moveTo(0, g1); ctx.lineTo(W, g1); }
    ctx.stroke(); ctx.setLineDash([]);
    if (f.state === 'warn') {
      var k = f.t / f.warn;
      // glowing edge where the flare will rise
      ctx.globalCompositeOperation = 'lighter';
      var a = 0.25 + 0.55 * k * (0.6 + 0.4 * Math.sin(t * 18));
      ctx.fillStyle = 'rgba(255,179,71,' + a + ')';
      var thick = 10 + 14 * k;
      if (hz) { var ey = f.sign > 0 ? TOP : H - thick; ctx.fillRect(0, ey, g0, thick); ctx.fillRect(g1, ey, W - g1, thick); }
      else { ctx.fillRect(f.sign > 0 ? 0 : W - thick, 0, thick, g0); ctx.fillRect(f.sign > 0 ? 0 : W - thick, g1, thick, H - g1); }
      ctx.globalCompositeOperation = 'source-over';
      // countdown and label in the lane
      var cx = hz ? f.gapC : W / 2, cy = hz ? (TOP + H) / 2 : f.gapC;
      TA.text(ctx, 'FLARE', cx, cy - 12, 14, COL.flare);
      TA.text(ctx, (f.warn - f.t).toFixed(1), cx, cy + 8, 13, '#ffe2b0', 'center', '700');
      // arrows showing which way it sweeps
      ctx.strokeStyle = COL.flare; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.8;
      for (var i = 0; i < 2; i++) {
        var ax = hz ? (i ? (g1 + W) / 2 : g0 / 2) : (f.sign > 0 ? 28 : W - 28), ay = hz ? (f.sign > 0 ? 28 + TOP : H - 28) : (i ? (g1 + H) / 2 : (TOP + g0) / 2);
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(hz ? (f.sign > 0 ? Math.PI / 2 : -Math.PI / 2) : (f.sign > 0 ? 0 : Math.PI));
        ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(4, 0); ctx.lineTo(-6, 8); ctx.stroke(); ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.globalCompositeOperation = 'lighter';
      var grd;
      if (hz) {
        grd = ctx.createLinearGradient(0, f.pos - 30, 0, f.pos + 30);
      } else grd = ctx.createLinearGradient(f.pos - 30, 0, f.pos + 30, 0);
      grd.addColorStop(0, 'rgba(255,120,60,0)'); grd.addColorStop(0.38, 'rgba(255,150,70,0.7)');
      grd.addColorStop(0.5, 'rgba(255,240,200,1)'); grd.addColorStop(0.62, 'rgba(255,150,70,0.7)'); grd.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.fillStyle = grd;
      if (hz) { ctx.fillRect(0, f.pos - 30, g0, 60); ctx.fillRect(g1, f.pos - 30, W - g1, 60); }
      else { ctx.fillRect(f.pos - 30, 0, 60, g0); ctx.fillRect(f.pos - 30, g1, 60, H - g1); }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  function drawShip(ctx, g) {
    var p = S.p, t = g.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 1; i < p.trail.length; i++) {
      var a0 = p.trail[i - 1], a1 = p.trail[i];
      if (a1.a <= 0) continue;
      ctx.strokeStyle = 'rgba(53,217,242,' + (0.3 * a1.a) + ')';
      ctx.lineWidth = 5 * (i / p.trail.length); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
    }
    ctx.restore();
    var blink = p.inv > 0 && S.phase === 'play' && g.state() === 'play' && g.begun !== false && Math.floor(t * 16) % 2 === 0;
    if (blink) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, p.x, p.y, 30, COL.cyan, 0.7);
    ctx.restore();
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.scale(1.25, 1.25);
    // flame
    if (p.thr > 0.05) {
      var fl = 8 + p.thr * 12 + Math.random() * 4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(244,114,182,0.85)';
      ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-7 - fl, 0); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,250,0.9)';
      ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-7 - fl * 0.5, 0); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#0d2733'; ctx.strokeStyle = '#bff6ff'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(3, 0, 2.6, 0, 6.283); ctx.fill();
    ctx.restore();
    if (S.shield > 0) {
      ctx.strokeStyle = 'rgba(53,217,242,' + (0.5 + 0.2 * Math.sin(t * 5)) + ')'; ctx.lineWidth = 1.5;
      for (var s = 0; s < S.shield; s++) { ctx.beginPath(); ctx.arc(p.x, p.y, 18 + s * 4, 0, 6.283); ctx.stroke(); }
    }
  }

  function drawBeams(ctx, g) {
    var p = S.p;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (var i = 0; i < S.beams.length; i++) {
      var bm = S.beams[i], e = bm.e;
      var a = Math.atan2(e.y - p.y, e.x - p.x), sx = p.x + Math.cos(a) * 10, sy = p.y + Math.sin(a) * 10;
      var ex = e.x - Math.cos(a) * (e.r || 8) * 0.8, ey = e.y - Math.sin(a) * (e.r || 8) * 0.8;
      var jit = Math.sin(g.t * 70 + i) * 1.2;
      if (bm.hot) {
        ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 12 + jit * 2;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,248,220,1)'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        glow(ctx, ex, ey, 22 + jit * 3, COL.gold, 1);
      } else {
        ctx.strokeStyle = bm.dead ? 'rgba(138,147,191,0.3)' : 'rgba(53,217,242,0.28)'; ctx.lineWidth = 5 + jit;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = bm.dead ? 'rgba(180,190,220,0.6)' : 'rgba(220,252,255,0.8)'; ctx.lineWidth = 1.4;
        ctx.setLineDash(bm.dead ? [3, 5] : []);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
        glow(ctx, ex, ey, 10 + jit * 2, bm.dead ? '#8a93bf' : COL.cyan, 0.7);
      }
    }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    var i, t = g.t;
    drawBg(g, ctx);
    if (S.flare) drawFlare(ctx, S.flare, t);
    // laser range hint (very faint)
    if (S.phase === 'play') {
      ctx.strokeStyle = 'rgba(53,217,242,0.08)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(S.p.x, S.p.y, laserRange(), 0, 6.283); ctx.stroke();
      // the hot ring: rocks whose edge is inside it are cut fast
      ctx.strokeStyle = 'rgba(255,209,102,' + (S.hotT > 0 ? 0.32 : 0.16) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(S.p.x, S.p.y, hotR() + 4, g.t * 0.6, g.t * 0.6 + 6.283); ctx.stroke(); ctx.setLineDash([]);
    }
    // ore
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.ores.length; i++) {
      var o = S.ores[i];
      if (o.life < 2 && Math.floor(o.life * 8) % 2) continue;
      var oc = o.rich ? COL.green : COL.gold, sz = o.rich ? 5 : 3.6;
      glow(ctx, o.x, o.y, o.rich ? 15 : 11, oc, 0.75);
      ctx.fillStyle = oc;
      ctx.beginPath();
      ctx.moveTo(o.x + Math.cos(o.rot) * sz, o.y + Math.sin(o.rot) * sz);
      ctx.lineTo(o.x + Math.cos(o.rot + 1.57) * sz * 0.6, o.y + Math.sin(o.rot + 1.57) * sz * 0.6);
      ctx.lineTo(o.x + Math.cos(o.rot + 3.14) * sz, o.y + Math.sin(o.rot + 3.14) * sz);
      ctx.lineTo(o.x + Math.cos(o.rot + 4.71) * sz * 0.6, o.y + Math.sin(o.rot + 4.71) * sz * 0.6);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    for (i = 0; i < S.rocks.length; i++) drawRock(ctx, S.rocks[i]);
    // mines
    for (i = 0; i < S.mines.length; i++) {
      var m = S.mines[i], near = TA.dist(m.x, m.y, S.p.x, S.p.y) < 90;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, m.x, m.y, 24, COL.mine, near ? 0.9 : 0.55); ctx.restore();
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.t * 2);
      ctx.strokeStyle = m.hitT > 0 ? '#fff' : COL.mine; ctx.lineWidth = 2;
      for (var sp = 0; sp < 6; sp++) { var a = sp / 6 * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.stroke(); }
      ctx.fillStyle = '#2a0f22'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = Math.floor(m.t * (near ? 10 : 4)) % 2 ? '#ffffff' : COL.mine;
      ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    // drones
    for (i = 0; i < S.drones.length; i++) {
      var d = S.drones[i], ch = d.fire < 0.6 ? 1 - d.fire / 0.6 : 0, da = Math.atan2(S.p.y - d.y, S.p.x - d.x);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, d.x, d.y, 28, COL.drone, 0.6); ctx.restore();
      ctx.save(); ctx.translate(d.x, d.y);
      ctx.strokeStyle = d.hitT > 0 ? '#fff' : COL.drone; ctx.fillStyle = '#0c1638'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (var h = 0; h < 6; h++) { var ha = h / 6 * 6.283 + d.t; if (h) ctx.lineTo(Math.cos(ha) * 12, Math.sin(ha) * 12); else ctx.moveTo(Math.cos(ha) * 12, Math.sin(ha) * 12); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ch ? '#ffd1ea' : COL.cyan;
      ctx.beginPath(); ctx.arc(Math.cos(da) * 4, Math.sin(da) * 4, 3 + ch * 3, 0, 6.283); ctx.fill();
      ctx.restore();
      if (ch > 0) { // aim line before a shot
        ctx.strokeStyle = 'rgba(255,143,200,' + (0.15 + 0.4 * ch) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]);
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + Math.cos(da) * 90, d.y + Math.sin(da) * 90); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // bullets
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.bullets.length; i++) {
      var b = S.bullets[i];
      glow(ctx, b.x, b.y, 12, COL.bullet, 0.9);
      ctx.fillStyle = '#ffe3f1'; ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    for (i = 0; i < S.warns.length; i++) drawWarn(ctx, S.warns[i], t);
    if (S.phase !== 'dead') { drawBeams(ctx, g); drawShip(ctx, g); }
    else if (S.wreck) {
      ctx.strokeStyle = '#bff6ff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (i = 0; i < S.wreck.length; i++) {
        var wk = S.wreck[i];
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, wk.x, wk.y, 10, COL.cyan, 0.5); ctx.restore();
        ctx.beginPath(); ctx.moveTo(wk.x - Math.cos(wk.a) * wk.l, wk.y - Math.sin(wk.a) * wk.l); ctx.lineTo(wk.x + Math.cos(wk.a) * wk.l, wk.y + Math.sin(wk.a) * wk.l); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(8,10,18,0.7)'; ctx.fillRect(0, H * 0.42 - 26, W, 52);
      TA.text(ctx, 'HULL BREACHED', W / 2, H * 0.42, 26, COL.pink);
    }
    // touch target marker
    if (S.steer && S.steer.tx != null && S.phase === 'play') {
      ctx.strokeStyle = 'rgba(53,217,242,0.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(S.steer.tx, S.steer.ty, 7, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(S.steer.tx - 11, S.steer.ty); ctx.lineTo(S.steer.tx - 5, S.steer.ty); ctx.moveTo(S.steer.tx + 5, S.steer.ty); ctx.lineTo(S.steer.tx + 11, S.steer.ty); ctx.stroke();
    }
  }

  function drawIcon(ctx, id, x, y, col) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 'magnet') {
      ctx.beginPath(); ctx.arc(0, -2, 10, Math.PI, 0); ctx.lineTo(10, 10); ctx.moveTo(-10, -2); ctx.lineTo(-10, 10); ctx.stroke();
      ctx.fillStyle = COL.pink; ctx.fillRect(-13, 8, 6, 5); ctx.fillRect(7, 8, 6, 5);
    } else if (id === 'shield') {
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(11, -7); ctx.lineTo(9, 5); ctx.lineTo(0, 13); ctx.lineTo(-9, 5); ctx.lineTo(-11, -7); ctx.closePath(); ctx.stroke();
    } else if (id === 'twin') {
      ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(12, -10); ctx.moveTo(-12, 13); ctx.lineTo(12, 2); ctx.stroke();
    } else if (id === 'tank') {
      TA.rrect(ctx, -8, -12, 16, 24, 4); ctx.stroke(); ctx.fillRect(-4, -2, 8, 10); ctx.fillRect(-3, -16, 6, 4);
    } else if (id === 'power') {
      ctx.beginPath(); ctx.moveTo(3, -14); ctx.lineTo(-7, 2); ctx.lineTo(1, 2); ctx.lineTo(-3, 14); ctx.lineTo(8, -3); ctx.lineTo(0, -3); ctx.closePath(); ctx.fill();
    } else if (id === 'range') {
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-12, 0); ctx.moveTo(12, 0); ctx.lineTo(16, 0); ctx.stroke();
    } else if (id === 'patch') {
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
    }
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var t = g.t;
    // HUD strip
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fillRect(0, 0, W, TOP);
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, TOP + 0.5); ctx.lineTo(W, TOP + 0.5); ctx.stroke();
    // hull pips
    TA.text(ctx, 'HULL', 10, 12, 11, '#9aa3cc', 'left', '800');
    for (var i = 0; i < S.maxHull; i++) {
      var on = i < S.hull, x = 17 + i * 18, y = 31;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2);
      ctx.globalAlpha = on && S.hull === 1 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 6)) : 1;
      ctx.fillStyle = on ? COL.cyan : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // fuel
    var fx0 = 72, fw = 146, fr = C(S.fuel / maxFuel(), 0, 1), low = fr < 0.22 && S.phase === 'play';
    if (low) { ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 8); TA.text(ctx, 'FUEL LOW: GRAB ORE', fx0, 12, 11, COL.pink, 'left', '800'); ctx.globalAlpha = 1; }
    else TA.text(ctx, 'FUEL', fx0, 12, 11, '#9aa3cc', 'left', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, fx0, 23, fw, 14, 7); ctx.fill();
    ctx.fillStyle = low ? (Math.floor(t * 6) % 2 ? COL.pink : '#ff9acb') : fr < 0.45 ? COL.gold : COL.cyan;
    if (fr > 0.01) { TA.rrect(ctx, fx0, 23, Math.max(14, fw * fr), 14, 7); ctx.fill(); }
    // sector goal
    var qx = 232, qw = W - qx - 10;
    TA.text(ctx, 'SECTOR ' + S.sector, qx, 12, 11, '#9aa3cc', 'left', '800');
    var qr, ql, qc = COL.gold;
    if (S.sector === LODE_SECTOR) { qr = S.won ? 1 : S.lode ? C(1 - S.lode.hp / S.lode.maxHp, 0, 1) : 0; ql = S.won ? 'lode cracked' : 'lode ' + Math.round(qr * 100) + '%'; qc = '#ffe7a8'; }
    else { qr = C(S.got / Math.max(1, S.quota), 0, 1); ql = Math.min(S.got, S.quota) + '/' + S.quota + ' ore'; }
    TA.text(ctx, ql, W - 10, 12, 11, qc, 'right', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, qx, 23, qw, 14, 7); ctx.fill();
    ctx.fillStyle = qc; if (qr > 0.01) { TA.rrect(ctx, qx, 23, Math.max(14, qw * qr), 14, 7); ctx.fill(); }
    // combo
    if (S.combo > 2 && S.phase === 'play') {
      var m = mult();
      TA.text(ctx, S.combo + ' ore chain' + (m > 1 ? '  x' + m : ''), W - 12, TOP + 18, 14, m > 1 ? COL.gold : '#c9d6ff', 'right');
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 112, TOP + 30, 100, 3);
      ctx.fillStyle = COL.gold; ctx.fillRect(W - 112, TOP + 30, 100 * C(S.comboT / COMBO_T, 0, 1), 3);
    }
    if (S.callouts.length && S.phase === 'play' && S.bannerT <= 0.2) drawCallout(ctx, S.callouts[0]);
    // banner: mid-field, on its own dark band, never on the HUD
    if (S.bannerT > 0 && S.phase !== 'shop') {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - (S.bannerT > 2.6 ? 2.8 : 2.2)) * 0.6;
      var by = H * 0.40;
      ctx.globalAlpha = a * 0.75; ctx.fillStyle = 'rgba(8,10,18,0.8)'; ctx.fillRect(0, by - 30, W, S.sub ? 76 : 56);
      ctx.globalAlpha = a;
      ctx.font = '800 26px system-ui, -apple-system, "Segoe UI", sans-serif';
      var bw = ctx.measureText(S.banner).width, fs = Math.min(26, Math.floor(26 * (W - 30) / Math.max(1, bw)));
      TA.text(ctx, S.banner, W / 2, by, Math.round(fs * sc), S.banner.indexOf('FLAWLESS') === 0 ? COL.gold : S.bannerCol);
      if (S.sub) TA.text(ctx, S.sub, W / 2, by + 30, 14, S.banner.indexOf('SECTOR ') === 0 ? '#c9d2f0' : COL.gold, 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'shop') drawShop(g, ctx);
  }

  function drawShop(g, ctx) {
    var k = C(S.phaseT * 3, 0, 1);
    ctx.fillStyle = 'rgba(6,7,14,' + (0.86 * k) + ')'; ctx.fillRect(0, TOP, W, H - TOP);
    TA.text(ctx, 'SECTOR ' + S.sector + ' CLEAR', W / 2, 110, 24, '#ffffff');
    TA.text(ctx, 'Spend ore on one upgrade', W / 2, 140, 13, '#9aa3c7', 'center', '600');
    // wallet
    var wl = S.wallet + ' ore in the hold';
    ctx.font = '800 15px system-ui, -apple-system, "Segoe UI", sans-serif';
    var tw = ctx.measureText(wl).width, ix = W / 2 - (tw + 20) / 2 + 5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, ix, 170, 14, COL.gold, 0.8); ctx.restore();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(ix, 163); ctx.lineTo(ix + 5, 170); ctx.lineTo(ix, 177); ctx.lineTo(ix - 5, 170); ctx.closePath(); ctx.fill();
    TA.text(ctx, wl, ix + 15, 170, 15, COL.gold, 'left');
    for (var c = 0; c < 4; c++) {
      if (c < 3 && !S.choices[c]) continue;
      var r = cardRect(c), pop = TA.ease((S.phaseT - c * 0.07) * 4);
      if (pop <= 0) continue;
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(pop, pop); ctx.translate(-r.w / 2, -r.h / 2);
      var hov = S.hover === c, shakeX = S.deny > 0 && S.denyI === c ? Math.sin(S.deny * 60) * 4 : 0;
      ctx.translate(shakeX, 0);
      if (c === 3) {
        ctx.fillStyle = hov ? '#1c2142' : '#12152a'; TA.rrect(ctx, 0, 0, r.w, r.h, 23); ctx.fill();
        ctx.strokeStyle = hov ? COL.gold : 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
        TA.text(ctx, 'Save ore', r.w / 2, r.h / 2, 15, COL.gold);
        TA.text(ctx, '4', 18, r.h / 2, 11, '#7a84ad', 'center', '700');
        ctx.restore(); continue;
      }
      var u = S.choices[c], cost = costOf(u), can = S.wallet >= cost;
      ctx.fillStyle = hov ? '#1d2350' : '#141836';
      TA.rrect(ctx, 0, 0, r.w, r.h, 14); ctx.fill();
      ctx.strokeStyle = can ? (hov ? COL.cyan : 'rgba(53,217,242,0.45)') : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = can ? 1 : 0.5;
      ctx.fillStyle = 'rgba(53,217,242,0.1)'; ctx.beginPath(); ctx.arc(44, r.h / 2, 26, 0, 6.283); ctx.fill();
      drawIcon(ctx, u.id, 44, r.h / 2, COL.cyan);
      TA.text(ctx, u.name, 84, 28, 17, '#ffffff', 'left');
      TA.text(ctx, u.desc, 84, 52, 12, '#b9c2e6', 'left', '600');
      var lv = lvl(u.id);
      if (u.max > 1 && u.max < 99) TA.text(ctx, 'Level ' + (lv + 1) + ' of ' + u.max, 84, 72, 10.5, '#7a84ad', 'left', '700');
      ctx.globalAlpha = 1;
      // price tag
      ctx.fillStyle = can ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.06)'; TA.rrect(ctx, r.w - 70, 58, 58, 22, 11); ctx.fill();
      TA.text(ctx, cost + ' ore', r.w - 41, 69, 12, can ? COL.gold : '#7a84ad', 'center', '800');
      TA.text(ctx, String(c + 1), r.w - 14, 14, 11, '#7a84ad', 'center', '700');
      ctx.restore();
    }
    TA.text(ctx, 'Tap a card, or press 1, 2, 3 (4 or Space saves ore)', W / 2, 590, 11.5, '#7a84ad', 'center', '600');
  }

  /* ---------- attract screen ---------- */
  function idle(g, dt) {
    if (!S) return;
    updateStars(dt);
    if (S.phase === 'dead') { updateDrift(g, dt); return; }
    if (S.phase === 'play' && g.state() === 'ready') {
      for (var i = 0; i < S.rocks.length; i++) { var rk = S.rocks[i]; rk.rot += rk.spin * dt; }
      S.p.ang = -Math.PI / 2 + Math.sin(performance.now() / 900) * 0.15;
    }
  }

  /* ---------- input ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__oreDrift = {
      S: function () { return S; }, shipStep: shipStep, planFlare: planFlare, wantToward: wantToward, flareHits: flareHits,
      K: { W: W, H: H, VMAX: VMAX, ACC: ACC, SHIP_R: SHIP_R, FLARE_WARN: FLARE_WARN, TOP: TOP, ROCK_VMAX: ROCK_VMAX },
      diff: { rockSpeed: rockSpeed, rockTarget: rockTarget, mineSpeed: mineSpeed, droneSpeed: droneSpeed, flareGap: flareGap, quotaFor: quotaFor, drain: drain },
      hotR: hotR, magnetR: magnetR, LODE_SECTOR: LODE_SECTOR,
      laserRange: laserRange, costOf: costOf, buy: function (i) { buy(TA.current, i); }
    };
  }
  TA.run({
    slug: 'ore-drift', width: W, height: H, maxScale: 1.25,
    coachAt: 0.1,
    /* the ship waits for the first touch, so fuel never drains before the player acts */
    waitForInput: true, coachIn: 'pill', waitAt: 0.72,
    get waitText() { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'Touch and drag to fly' : 'Hold the mouse or press an arrow key to fly'; },
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Five sectors, each with one new danger, then the Motherlode in sector 6. The drift goes on after it.' },
      { id: 'daily', label: "Today's run", hint: 'The same rock field and upgrade offers for everyone today. Crack the Motherlode to finish. Your best for today is kept.' }
    ],
    seedSalt: 43,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) {
      if (S.phase === 'shop') { var c = cardAt(p.x, p.y); if (c > -1) { S.hover = c; buy(g, c); } return; }
      S.steer = { x: p.x, y: p.y, type: e.pointerType || 'mouse', held: true };
    },
    move: function (g, p, dx, dy, e) {
      if (S.phase === 'shop') { if ((e.pointerType || 'mouse') === 'mouse') S.hover = cardAt(p.x, p.y); return; }
      if (S.steer) { S.steer.x = p.x; S.steer.y = p.y; }
    },
    up: function () { S.steer = null; },
    key: function (g, k) {
      if (S.phase === 'shop') {
        if (k === 'Digit1' || k === 'Numpad1') buy(g, 0);
        if (k === 'Digit2' || k === 'Numpad2') buy(g, 1);
        if (k === 'Digit3' || k === 'Numpad3') buy(g, 2);
        if (k === 'Digit4' || k === 'Numpad4' || k === 'Space') buy(g, 3);
      }
    }
  });
})();
