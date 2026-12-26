/* Tower Pulse: a compact tower defence on one winding glowing path.
   Tap a pad to build a Pulse (area slow), Spark (fast shots) or Beam
   (long piercing line), tap a tower to upgrade or sell it, and send waves
   early for bonus energy. A boss arrives every fifth wave, and beating it
   lets you pick one of three upgrades. Path, waves and upgrade offers come
   from their own seeded streams, so Today's run is the same for everyone.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var COLS = 8, ROWS = 10, CS = 50, FY = 50, FB = FY + ROWS * CS;
  var BY = 560, BH = 72, SLOT_W = 92, SLOT_X = [8, 106, 204, 302];
  var SPD = { x: 340, y: 8, w: 52, h: 34 };
  var P = { bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#FF5A7A', white: '#EEF2FF', dim: '#8C94BA', ink: '#0B0F1E' };
  var MAXL = 4, BREAK = 9, FIRST_WAIT = 18, START_ENERGY = 140, LIVES = 20;

  var TOWERS = {
    pulse: { name: 'Pulse', col: P.cyan, cost: 55, dmg: [6, 10, 15, 22], rate: [1.3, 1.15, 1.0, 0.9], range: [74, 82, 92, 100], slow: [0.35, 0.45, 0.55, 0.6], blurb: 'Area slow' },
    spark: { name: 'Spark', col: P.gold, cost: 45, dmg: [7, 11, 16, 24], rate: [0.42, 0.34, 0.27, 0.22], range: [92, 100, 110, 118], blurb: 'Fast shots' },
    beam: { name: 'Beam', col: P.pink, cost: 80, dmg: [30, 48, 72, 108], rate: [2.0, 1.8, 1.6, 1.45], range: [150, 165, 180, 195], blurb: 'Piercing line' }
  };
  var TYPES = ['pulse', 'spark', 'beam'];

  var EN = {
    swarm: { hp: 22, sp: 58, rw: 3, pts: 10, r: 7, col: P.green, arm: 0, lives: 1, cost: 1 },
    fast: { hp: 18, sp: 102, rw: 4, pts: 15, r: 7, col: P.gold, arm: 0, lives: 1, cost: 1.2 },
    armoured: { hp: 78, sp: 38, rw: 8, pts: 30, r: 11, col: P.blue, arm: 4, lives: 1, cost: 3.6 },
    splitter: { hp: 44, sp: 48, rw: 5, pts: 20, r: 10, col: P.pink, arm: 0, lives: 1, cost: 2.4 },
    shielded: { hp: 40, shield: 46, sp: 50, rw: 7, pts: 25, r: 10, col: P.violet, arm: 0, lives: 1, cost: 3 },
    mini: { hp: 11, sp: 70, rw: 1, pts: 5, r: 5, col: '#D9F99D', arm: 0, lives: 1, cost: 0 },
    boss: { hp: 660, sp: 27, rw: 70, pts: 500, r: 20, col: P.gold, arm: 4, lives: 5, cost: 0 }
  };
  var GAPS = { swarm: 0.5, fast: 0.55, armoured: 1.3, splitter: 1.0, shielded: 1.0 };

  var BOONS = [
    { id: 'dmg', name: 'Overcharge', desc: 'All towers deal 20% more damage', max: 3 },
    { id: 'rate', name: 'Rapid Cycle', desc: 'All towers fire 15% faster', max: 3 },
    { id: 'reach', name: 'Long Reach', desc: 'All towers reach 15% farther', max: 2 },
    { id: 'freeze', name: 'Deep Freeze', desc: 'Pulses slow harder and for longer', max: 2 },
    { id: 'chain', name: 'Chain Spark', desc: 'Spark shots jump to one more enemy', max: 2 },
    { id: 'wide', name: 'Wide Beam', desc: 'Beams are wider and hit 25% harder', max: 2 },
    { id: 'breaker', name: 'Shield Breaker', desc: 'Triple damage to shields, armour halved', max: 1 },
    { id: 'bounty', name: 'Bounty', desc: 'Kills give 25% more energy', max: 2 },
    { id: 'repair', name: 'Repair Core', desc: 'Restore 6 lives', max: 99 },
    { id: 'salvage', name: 'Salvage', desc: 'Towers and upgrades cost 15% less', max: 2 }
  ];

  var S, BG = null;

  /* ---------- drawing helpers ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function rgba(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function poly(ctx, x, y, r, n, rot) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) { var a = rot + i / n * Math.PI * 2; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function bolt(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x + 2 * s, y - 9 * s); ctx.lineTo(x - 5 * s, y + 1 * s); ctx.lineTo(x - 0.5 * s, y + 1 * s);
    ctx.lineTo(x - 2 * s, y + 9 * s); ctx.lineTo(x + 5 * s, y - 1.5 * s); ctx.lineTo(x + 0.5 * s, y - 1.5 * s); ctx.closePath();
  }
  function coreGem(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y - 9 * s); ctx.lineTo(x + 8 * s, y); ctx.lineTo(x, y + 9 * s); ctx.lineTo(x - 8 * s, y); ctx.closePath();
  }
  function txt(ctx, str, x, y, size, color, align, weight) { TA.text(ctx, str, x, y, size, color, align, weight); }
  function wrap(ctx, str, x, y, maxW, lh, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) txt(ctx, lines[j], x, y + j * lh, size, color, 'center', '600');
  }

  /* ---------- sounds (synth, no files) ---------- */
  var sndAt = {};
  function snd(name, gap, fn) {
    if (!S || S.preview) return;
    var now = S.clock;
    if (sndAt[name] != null && now - sndAt[name] < gap && now >= sndAt[name]) return;
    sndAt[name] = now; fn();
  }
  function sZap() { snd('zap', 0.07, function () { TA.tone({ f: 1500 + Math.random() * 300, f2: 700, d: 0.05, type: 'square', v: 0.045 }); }); }
  function sPulse() { snd('pulse', 0.12, function () { TA.tone({ f: 190, f2: 70, d: 0.24, type: 'sine', v: 0.2 }); TA.tone({ noise: true, f: 900, f2: 200, d: 0.16, v: 0.05 }); }); }
  function sBeam() { snd('beam', 0.1, function () { TA.tone({ f: 280, f2: 1600, d: 0.15, type: 'sawtooth', v: 0.06 }); TA.tone({ f: 1100, f2: 320, d: 0.22, type: 'triangle', v: 0.07, at: 0.03 }); }); }
  function sKill(n) { snd('kill', 0.05, function () { TA.tone({ f: TA.note(n % 10, 392), f2: TA.note(n % 10, 392) * 1.8, d: 0.08, type: 'triangle', v: 0.13 }); }); }
  function sShield() { snd('shield', 0.08, function () { TA.tone({ f: 1800, f2: 600, d: 0.12, type: 'sine', v: 0.1 }); TA.tone({ noise: true, f: 5000, f2: 1500, d: 0.08, v: 0.06, hp: true }); }); }
  function sBuild() { if (S.preview) return; TA.tone({ f: 330, f2: 660, d: 0.1, type: 'triangle', v: 0.18 }); TA.tone({ f: 660, f2: 990, d: 0.14, type: 'triangle', v: 0.14, at: 0.06 }); TA.tone({ noise: true, f: 400, f2: 2400, d: 0.12, v: 0.06 }); }
  function sUpgrade(l) { if (S.preview) return; [0, 2, 4].forEach(function (s, i) { TA.tone({ f: TA.note(s + l * 2, 523), d: 0.12, type: 'square', v: 0.09, at: i * 0.05 }); }); }
  function sSell() { if (S.preview) return; TA.sfx('whoosh'); TA.tone({ f: 700, f2: 300, d: 0.16, type: 'triangle', v: 0.12 }); }
  function sWave(boss) {
    if (S.preview) return;
    if (boss) { TA.tone({ f: 70, f2: 55, d: 0.9, type: 'sawtooth', v: 0.16 }); TA.tone({ f: 105, f2: 80, d: 0.9, type: 'sawtooth', v: 0.1, at: 0.05 }); TA.tone({ noise: true, f: 300, f2: 80, d: 0.8, v: 0.12 }); }
    else { TA.tone({ f: 330, f2: 494, d: 0.22, type: 'sawtooth', v: 0.06 }); TA.tone({ f: 494, d: 0.25, type: 'triangle', v: 0.1, at: 0.16 }); }
  }
  function sClear() { if (S.preview) return; [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'triangle', v: 0.12, at: i * 0.07 }); }); }

  /* ---------- the path ---------- */
  function cellX(c) { return c * CS + CS / 2; }
  function cellY(r) { return FY + r * CS + CS / 2; }
  function genPath(rng) {
    for (var tries = 0; tries < 800; tries++) {
      var cells = [], turns = [], c = rng.int(1, 6), r = rng.int(1, 2), i;
      for (i = 0; i <= r; i++) cells.push([c, i]);
      turns.push([c, 0]);
      var runs = 0, ok = true;
      while (true) {
        turns.push([c, r]);
        var nc, guard = 0;
        do { nc = rng.int(0, 7); guard++; } while (Math.abs(nc - c) < 3 && guard < 50);
        if (Math.abs(nc - c) < 3) { ok = false; break; }
        var step = nc > c ? 1 : -1;
        for (i = c + step; i !== nc + step; i += step) cells.push([i, r]);
        c = nc; runs++;
        turns.push([c, r]);
        var nr = r + rng.int(2, 3);
        if (nr > 8) { for (i = r + 1; i <= 9; i++) cells.push([c, i]); turns.push([c, 9]); break; }
        for (i = r + 1; i <= nr; i++) cells.push([c, i]);
        r = nr;
      }
      if (!ok || runs < 3 || cells.length < 26 || cells.length > 38) continue;
      var pts = [], last = null;
      turns.forEach(function (t) { if (!last || last[0] !== t[0] || last[1] !== t[1]) pts.push({ x: cellX(t[0]), y: cellY(t[1]) }); last = t; });
      var path = { cells: cells, pts: pts, set: {} };
      cells.forEach(function (q) { path.set[q[0] + ',' + q[1]] = true; });
      path.cum = [0];
      for (i = 1; i < pts.length; i++) path.cum.push(path.cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      path.len = path.cum[path.cum.length - 1];
      var pads = genPads(rng, path);
      if (pads.length < 14) continue;
      path.pads = pads;
      return path;
    }
    return null;
  }
  function pathPos(d, out) {
    var pts = S.path.pts, cum = S.path.cum;
    out = out || {};
    if (d <= 0) { out.x = pts[0].x; out.y = pts[0].y; out.a = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x); return out; }
    var i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    var a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1], k = seg ? C((d - cum[i - 1]) / seg, 0, 1) : 0;
    out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k; out.a = Math.atan2(b.y - a.y, b.x - a.x);
    return out;
  }
  function genPads(rng, path) {
    var samples = [], d, i, o = {}, pts = path.pts, cum = path.cum;
    for (d = 0; d <= path.len; d += 12) {
      var j = 1; while (j < cum.length - 1 && cum[j] < d) j++;
      var a = pts[j - 1], b = pts[j], seg = cum[j] - cum[j - 1], k = seg ? (d - cum[j - 1]) / seg : 0;
      samples.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    }
    var cand = [];
    for (var c = 0; c < COLS; c++) for (var r = 0; r < ROWS; r++) {
      if (path.set[c + ',' + r]) continue;
      var near = 99;
      path.cells.forEach(function (q) { near = Math.min(near, Math.max(Math.abs(q[0] - c), Math.abs(q[1] - r))); });
      if (near > 1) continue;
      var x = cellX(c), y = cellY(r), cov = 0;
      for (i = 0; i < samples.length; i++) if (Math.hypot(samples[i].x - x, samples[i].y - y) < 95) cov++;
      cand.push({ c: c, r: r, x: x, y: y, cov: cov + rng() * 3 });
    }
    cand.sort(function (p, q) { return q.cov - p.cov; });
    var out = [], taken = {};
    function adj(p) { return taken[(p.c - 1) + ',' + p.r] || taken[(p.c + 1) + ',' + p.r] || taken[p.c + ',' + (p.r - 1)] || taken[p.c + ',' + (p.r + 1)]; }
    for (i = 0; i < cand.length && out.length < 16; i++) if (!adj(cand[i])) { out.push(cand[i]); taken[cand[i].c + ',' + cand[i].r] = true; }
    for (i = 0; i < cand.length && out.length < 15; i++) if (!taken[cand[i].c + ',' + cand[i].r]) { out.push(cand[i]); taken[cand[i].c + ',' + cand[i].r] = true; }
    out.sort(function (p, q) { return p.r - q.r || p.c - q.c; });
    return out.map(function (p) { return { c: p.c, r: p.r, x: p.x, y: p.y, cov: Math.round(p.cov), tower: null }; });
  }

  /* ---------- waves ---------- */
  function hpMul(w) { return Math.pow(1.095, w - 1) * (1 + 0.03 * (w - 1)) * Math.pow(1.1, Math.max(0, w - 8)) * Math.pow(1.06, Math.max(0, w - 14)); }
  function makeWave(w, rng) {
    var q = [], t = 0.4, boss = w % 5 === 0;
    var gapK = Math.max(0.42, 1 - (w - 1) * 0.03);
    if (boss) {
      var nb = 1 + Math.floor((w - 5) / 20);
      for (var b = 0; b < nb; b++) { q.push({ type: 'boss', at: t }); t += 5; }
      var esc = Math.round(5 + w * 0.6);
      t = 2.5;
      for (var e = 0; e < esc; e++) { q.push({ type: w >= 10 && e % 3 === 2 ? 'fast' : 'swarm', at: t }); t += 0.6 * gapK; }
      q.sort(function (a, c) { return a.at - c.at; });
      return q;
    }
    var pool = ['swarm'], newest = 'swarm';
    if (w >= 2) { pool.push('fast'); newest = 'fast'; }
    if (w >= 3) { pool.push('armoured'); newest = 'armoured'; }
    if (w >= 4) { pool.push('splitter'); newest = 'splitter'; }
    if (w >= 6) { pool.push('shielded'); newest = 'shielded'; }
    var fresh = { 2: 'fast', 3: 'armoured', 4: 'splitter', 6: 'shielded' }[w];
    var budget = 10 + 6 * w;
    var ng = w < 2 ? 1 : w < 9 ? 2 : 3;
    for (var gI = 0; gI < ng; gI++) {
      var type = (gI === 0 && fresh) ? fresh : rng.pick(pool);
      if (w <= 2 && gI === 0 && !fresh) type = 'swarm';
      var share = budget / ng * (0.8 + rng() * 0.4);
      var n = Math.max(2, Math.round(share / EN[type].cost));
      if (fresh && gI === 0 && w < 8) n = Math.max(2, Math.round(n * 0.75));
      for (var k = 0; k < n; k++) { q.push({ type: type, at: t }); t += GAPS[type] * gapK; }
      t += 1.2;
    }
    return q;
  }
  function waveHp(w) { // effective HP of a wave (for tests and the HUD)
    var q = makeWave(w, TA.rng(w * 977 + 3)), s = 0, m = hpMul(w);
    q.forEach(function (it) { var d = EN[it.type]; s += (d.hp + (d.shield || 0) + (it.type === 'splitter' ? 2 * EN.mini.hp : 0)) * m * (it.type === 'boss' ? 1 : 1); });
    return Math.round(s);
  }

  /* ---------- run state ---------- */
  function newRun(g, preview, rng) {
    rng = rng || g.rng;
    var seeds = [rng() * 4294967296 >>> 0, rng() * 4294967296 >>> 0, rng() * 4294967296 >>> 0];
    var prng = TA.rng(seeds[0]);
    S = {
      preview: !!preview, clock: 0, path: null,
      pathRng: prng, waveRng: TA.rng(seeds[1]), upRng: TA.rng(seeds[2]),
      energy: START_ENERGY, lives: LIVES, wave: 0, cleared: 0, kills: 0, early: 0, leaks: 0, built: 0,
      enemies: [], bolts: [], beams: [], towers: [], queue: [], alive: {}, spawnedAll: {},
      nextT: FIRST_WAIT, phase: 'play', deadT: 0,
      sel: null, arm: null, hover: null, cur: { c: 3, r: 4 }, kbd: false,
      banner: '', sub: '', bannerT: 0, up: {}, choices: [], pick: -1, fast: false,
      idc: 0, killN: 0, lifePop: 0, energyPop: 0, denyT: 0, denySlot: -1, waveHist: [], bonusFloat: 0, boss: null
    };
    S.path = genPath(prng);
    S.pads = S.path.pads;
    BG = null;
    if (!preview) { g.stat('wave', 0); g.stat('lives', LIVES); S.banner = 'GET READY'; S.sub = 'Build towers, then tap START'; S.bannerT = 1.9; }
  }
  function lvl(id) { return S.up[id] || 0; }
  function dmgMul() { return 1 + 0.2 * lvl('dmg'); }
  function rateMul() { return 1 + 0.15 * lvl('rate'); }
  function rangeMul() { return 1 + 0.15 * lvl('reach'); }
  function costMul() { return 1 - 0.15 * lvl('salvage'); }
  function priceOf(type) { return Math.round(TOWERS[type].cost * costMul()); }
  function upPrice(t) { if (t.lvl >= MAXL) return 0; return Math.round(TOWERS[t.type].cost * [1.0, 1.8, 3.0][t.lvl - 1] * costMul()); }
  function refundOf(t) { return Math.floor(t.spent * 0.7); }
  function rangeOf(t) { return TOWERS[t.type].range[t.lvl - 1] * rangeMul(); }

  function sendWave(g, early) {
    if (S.phase !== 'play' || S.nextT == null) return;
    if (early) {
      var secs = Math.ceil(S.nextT), bonusE = Math.min(24, secs * 2), bonusS = secs * 15;
      if (S.wave === 0) { bonusE = Math.min(10, secs); bonusS = secs * 5; }
      if (secs > 0) {
        S.energy += bonusE; g.addScore(bonusS); S.early++; S.energyPop = 0.4;
        g.fx.text(SLOT_X[3] + SLOT_W / 2 - 20, BY - 48, '+' + bonusE + ' energy', P.gold, 15);
        g.fx.burst(SLOT_X[3] + SLOT_W / 2, BY + BH / 2, P.gold, 14, 200, 3, 0.5);
      }
    }
    S.wave++; S.nextT = null;
    var w = S.wave, list = makeWave(w, S.waveRng), base = S.clock;
    list.forEach(function (it) { S.queue.push({ type: it.type, at: base + it.at, wave: w }); });
    S.alive[w] = 0; S.spawnedAll[w] = false;
    var boss = w % 5 === 0;
    S.banner = boss ? 'BOSS WAVE ' + w : 'WAVE ' + w;
    S.sub = boss ? 'Beat it to choose an upgrade' : waveSub(w);
    S.bannerT = 1.7;
    g.stat('wave', w);
    sWave(boss);
    if (boss) { g.fx.shake(6, 0.5); g.fx.flash(P.gold, 0.12); }
    var p0 = S.path.pts[0];
    g.fx.ring(p0.x, p0.y, boss ? P.gold : P.violet, 70, 0.6);
  }
  function waveSub(w) {
    return { 1: 'Swarm incoming', 2: 'Fast darts: catch them early', 3: 'Armoured: beams pierce armour', 4: 'Splitters break in two', 6: 'Shielded: pulses pop shields' }[w] || '';
  }

  function spawn(type, wave, d) {
    var def = EN[type], m = hpMul(wave);
    if (type === 'boss') m *= 1 + Math.floor(wave / 10) * 0.1;
    var e = {
      id: ++S.idc, type: type, wave: wave, d: d || 0, x: 0, y: 0, a: 0,
      hp: def.hp * m, max: def.hp * m, shield: (def.shield || 0) * m, smax: (def.shield || 0) * m, shieldT: 0,
      arm: def.arm * (1 + Math.floor(wave / 10) * 0.5), sp: def.sp * (1 + Math.min(0.25, (wave - 1) * 0.008)), slowT: 0, slowK: 0, r: def.r, hitT: 0, spin: Math.random() * 6.28, dead: false
    };
    pathPos(e.d, e); e.a = e.a || 0;
    S.enemies.push(e);
    S.alive[wave] = (S.alive[wave] || 0) + 1;
    if (type === 'boss') S.boss = e;
    return e;
  }

  /* ---------- damage ---------- */
  function hurt(g, e, dmg, src) {
    if (e.dead) return;
    dmg *= dmgMul();
    if (e.shield > 0) {
      var mul = (src === 'pulse' ? 3 : 1) * (lvl('breaker') ? 3 : 1), sd = dmg * mul;
      e.shieldT = 2.5;
      if (sd >= e.shield) {
        dmg = (sd - e.shield) / mul; e.shield = 0;
        if (!S.preview) { g.fx.burst(e.x, e.y, P.violet, 10, 180, 2.5, 0.4); g.fx.ring(e.x, e.y, '#C4B5FD', e.r + 12, 0.3); }
        sShield();
      } else { e.shield -= sd; dmg = 0; }
    }
    if (dmg > 0) {
      var arm = src === 'beam' ? 0 : e.arm * (lvl('breaker') ? 0.5 : 1);
      dmg = Math.max(dmg * 0.25, dmg - arm);
      e.hp -= dmg;
    }
    e.hitT = 0.08;
    if (e.hp <= 0) kill(g, e);
  }
  function kill(g, e) {
    e.dead = true;
    var def = EN[e.type], w = e.wave;
    var rw = Math.max(1, Math.round(def.rw * (1 + 0.01 * (w - 1)) * (1 + 0.25 * lvl('bounty'))));
    S.energy += rw; S.kills++; S.killN++;
    g.addScore(def.pts + (e.type === 'boss' ? 100 * Math.floor(w / 5) : 0));
    if (!S.preview) {
      var big = e.type === 'boss';
      g.fx.burst(e.x, e.y, def.col, big ? 60 : 12, big ? 360 : 190, big ? 4.5 : 2.6, big ? 0.9 : 0.45);
      if (big) {
        g.fx.ring(e.x, e.y, P.gold, 140, 0.7); g.fx.ring(e.x, e.y, P.pink, 90, 0.5);
        g.fx.shake(10, 0.5); g.fx.hitstop(0.12); g.fx.flash('#ffffff', 0.25);
        g.fx.text(e.x, e.y - 30, 'BOSS DOWN', P.gold, 26);
        TA.sfx('boom'); g.buzz(60);
      }
      if (S.killN % 3 === 0 || rw >= 5) g.fx.text(e.x, e.y - 12, '+' + rw, P.gold, rw >= 8 ? 16 : 13);
      sKill(S.killN);
    }
    if (e.type === 'splitter') {
      for (var i = 0; i < 2; i++) { var m = spawn('mini', w, Math.max(0, e.d + (i ? 9 : -9))); m.hp = m.max = EN.mini.hp * hpMul(w); }
    }
    if (S.boss === e) S.boss = null;
  }

  /* ---------- towers ---------- */
  function build(g, pad, type) {
    var cost = priceOf(type);
    if (pad.tower) return false;
    if (S.energy < cost) { deny(g, TYPES.indexOf(type), cost); return false; }
    S.energy -= cost;
    var t = { type: type, lvl: 1, pad: pad, x: pad.x, y: pad.y, cd: 0.25, ang: -Math.PI / 2, age: 0, spent: cost, fire: 0, kills: 0 };
    pad.tower = t; S.towers.push(t); S.built++;
    S.sel = { kind: 'tower', pad: pad }; S.arm = null;
    g.fx.burst(pad.x, pad.y, TOWERS[type].col, 18, 200, 3, 0.5);
    g.fx.ring(pad.x, pad.y, TOWERS[type].col, rangeOf(t), 0.45);
    g.fx.text(pad.x, pad.y - 26, '-' + cost, '#ffb4c6', 13);
    sBuild();
    return true;
  }
  function upgrade(g, t) {
    if (!t || t.lvl >= MAXL) return false;
    var cost = upPrice(t);
    if (S.energy < cost) { deny(g, 0, cost); return false; }
    S.energy -= cost; t.spent += cost; t.lvl++; t.age = 0;
    g.fx.ring(t.x, t.y, TOWERS[t.type].col, rangeOf(t), 0.5);
    g.fx.spray(t.x, t.y, '#ffffff', 14, -Math.PI / 2, 1.6, 220, 300);
    g.fx.text(t.x, t.y - 28, t.lvl === MAXL ? 'ELITE' : 'LEVEL ' + t.lvl, TOWERS[t.type].col, 15);
    if (t.lvl === MAXL) { g.fx.burst(t.x, t.y, '#ffffff', 22, 260, 3, 0.6); g.fx.shake(3, 0.15); }
    sUpgrade(t.lvl);
    return true;
  }
  function sell(g, t) {
    if (!t) return;
    var back = refundOf(t);
    S.energy += back; S.energyPop = 0.3;
    t.pad.tower = null; S.towers.splice(S.towers.indexOf(t), 1);
    S.sel = { kind: 'pad', pad: t.pad };
    g.fx.spray(t.x, t.y, TOWERS[t.type].col, 18, -Math.PI / 2, 2.4, 200, 260);
    g.fx.text(t.x, t.y - 24, '+' + back, P.gold, 15);
    sSell();
  }
  function deny(g, slot, cost) {
    S.denyT = 0.35; S.denySlot = slot;
    g.sfx('miss');
    g.fx.text(W / 2, BY - 48, 'Need ' + Math.max(1, Math.ceil(cost - S.energy)) + ' more energy', P.red, 14);
  }

  function firstInRange(t, R) {
    var best = null, bd = -1;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      var dx = e.x - t.x, dy = e.y - t.y;
      if (dx * dx + dy * dy <= (R + e.r) * (R + e.r) && e.d > bd) { bd = e.d; best = e; }
    }
    return best;
  }
  function towerStep(g, t, dt) {
    var T = TOWERS[t.type], L = t.lvl - 1, R = rangeOf(t);
    t.age += dt; t.fire = Math.max(0, t.fire - dt);
    t.cd -= dt * rateMul();
    var tgt = (t.type !== 'pulse') ? firstInRange(t, R) : null;
    if (tgt) {
      var want = Math.atan2(tgt.y - t.y, tgt.x - t.x), da = Math.atan2(Math.sin(want - t.ang), Math.cos(want - t.ang));
      t.ang += da * Math.min(1, dt * 14);
    } else if (t.type !== 'pulse') t.ang += dt * 0.4;
    if (t.cd > 0) return;
    if (t.type === 'pulse') {
      var hits = 0, slow = Math.min(0.75, T.slow[L] + 0.12 * lvl('freeze')), dur = 1.6 + 0.6 * lvl('freeze');
      for (var i = 0; i < S.enemies.length; i++) {
        var e = S.enemies[i];
        if (e.dead) continue;
        var dx = e.x - t.x, dy = e.y - t.y;
        if (dx * dx + dy * dy <= (R + e.r) * (R + e.r)) {
          hits++;
          var k = e.type === 'boss' ? slow * 0.5 : slow;
          if (k >= e.slowK || e.slowT <= 0) { e.slowK = k; }
          e.slowT = Math.max(e.slowT, dur);
          hurt(g, e, T.dmg[L], 'pulse');
        }
      }
      if (!hits) { t.cd = 0; return; }
      t.cd = T.rate[L]; t.fire = 0.3;
      if (!S.preview) g.fx.ring(t.x, t.y, P.cyan, R, 0.4);
      sPulse();
    } else if (t.type === 'spark') {
      if (!tgt) { t.cd = 0; return; }
      t.cd = T.rate[L]; t.fire = 0.08;
      var mx = t.x + Math.cos(t.ang) * 16, my = t.y + Math.sin(t.ang) * 16;
      if (S.bolts.length < 160) S.bolts.push({ x: mx, y: my, px: mx, py: my, tgt: tgt, tx: tgt.x, ty: tgt.y, dmg: T.dmg[L], jumps: lvl('chain'), hit: {}, life: 1.2 });
      sZap();
    } else {
      if (!tgt) { t.cd = 0; return; }
      t.cd = T.rate[L]; t.fire = 0.2;
      var ang = Math.atan2(tgt.y - t.y, tgt.x - t.x); t.ang = ang;
      var len = R + 40, cx = Math.cos(ang), cy = Math.sin(ang), wid = 9 + 5 * lvl('wide'), dmg = T.dmg[L] * (1 + 0.25 * lvl('wide'));
      var n = 0;
      for (var j = 0; j < S.enemies.length; j++) {
        var en = S.enemies[j];
        if (en.dead) continue;
        var ex = en.x - t.x, ey = en.y - t.y, along = ex * cx + ey * cy;
        if (along < -en.r || along > len + en.r) continue;
        if (Math.abs(ex * cy - ey * cx) <= wid + en.r) { hurt(g, en, dmg, 'beam'); n++; }
      }
      S.beams.push({ x1: t.x + cx * 14, y1: t.y + cy * 14, x2: t.x + cx * len, y2: t.y + cy * len, life: 0.22, max: 0.22, w: wid });
      if (!S.preview) { g.fx.spray(tgt.x, tgt.y, P.pink, 6, ang, 0.8, 200, 0); if (n >= 3) g.fx.text(tgt.x, tgt.y - 18, 'x' + n, P.pink, 14); }
      sBeam();
    }
  }
  function boltStep(g, b, dt) {
    b.life -= dt;
    if (b.tgt && !b.tgt.dead) { b.tx = b.tgt.x; b.ty = b.tgt.y; }
    var dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy), v = 560 * dt;
    b.px = b.x; b.py = b.y;
    if (d <= v + (b.tgt ? b.tgt.r : 2)) {
      b.x = b.tx; b.y = b.ty;
      if (b.tgt && !b.tgt.dead) {
        var hitE = b.tgt;
        hurt(g, hitE, b.dmg, 'spark'); b.hit[hitE.id] = true;
        if (!S.preview) g.fx.burst(b.x, b.y, P.gold, 4, 120, 1.8, 0.25);
        if (b.jumps > 0) {
          var nb = null, nd = 80;
          for (var i = 0; i < S.enemies.length; i++) { var e = S.enemies[i]; if (e.dead || b.hit[e.id]) continue; var q = Math.hypot(e.x - b.x, e.y - b.y); if (q < nd) { nd = q; nb = e; } }
          if (nb) { b.jumps--; b.tgt = nb; b.dmg *= 0.8; b.life = 0.6; return true; }
        }
      }
      return false;
    }
    b.x += dx / d * v; b.y += dy / d * v;
    return b.life > 0;
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    if (!S) return;
    var steps = Math.max(1, Math.ceil(dt / (1 / 60) - 0.01)), h = dt / steps;
    for (var s = 0; s < steps; s++) step(g, h);
  }
  function step(g, dt) {
    S.bannerT = Math.max(0, S.bannerT - dt);
    S.lifePop = Math.max(0, S.lifePop - dt); S.energyPop = Math.max(0, S.energyPop - dt); S.denyT = Math.max(0, S.denyT - dt);
    if (S.phase === 'upgrade') { S.upT += dt; return; }
    if (S.phase === 'dead') {
      S.deadT += dt;
      if (S.deadT > 1.1 && !S.overSent) {
        S.overSent = true;
        g.over({ title: 'Core breached', message: S.cleared ? 'You held the core for ' + S.cleared + ' wave' + (S.cleared === 1 ? '' : 's') + '.' : 'The core fell on the first wave.', stats: [['Waves', S.cleared], ['Kills', S.kills], ['Early calls', S.early], ['Towers', S.towers.length]], delay: 300 });
      }
      return;
    }
    S.clock += dt;
    var i;
    // next wave timer
    if (S.nextT != null) { S.nextT -= dt; if (S.nextT <= 0) sendWave(g, false); }
    // spawns
    for (i = 0; i < S.queue.length; i++) {
      var it = S.queue[i];
      if (it.at <= S.clock) { spawn(it.type, it.wave, 0); S.queue.splice(i, 1); i--; }
    }
    if (S.wave > 0 && !S.spawnedAll[S.wave] && !S.queue.some(function (q) { return q.wave === S.wave; })) {
      S.spawnedAll[S.wave] = true;
      if (S.wave % 5 !== 0) S.nextT = BREAK;
    }
    // enemies
    var o = {};
    for (i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowK = 0; }
      e.hitT = Math.max(0, e.hitT - dt); e.spin += dt * (e.type === 'boss' ? 0.8 : 2.5);
      if (e.smax > 0 && e.shield < e.smax) { e.shieldT -= dt; if (e.shieldT <= 0) e.shield = Math.min(e.smax, e.shield + e.smax * 0.25 * dt); }
      e.d += e.sp * (1 - (e.slowT > 0 ? e.slowK : 0)) * dt;
      pathPos(e.d, o); e.x = o.x; e.y = o.y; e.a = o.a;
      if (e.d >= S.path.len) leak(g, e);
    }
    // towers
    for (i = 0; i < S.towers.length; i++) towerStep(g, S.towers[i], dt);
    // bolts and beams
    for (i = S.bolts.length - 1; i >= 0; i--) if (!boltStep(g, S.bolts[i], dt)) S.bolts.splice(i, 1);
    for (i = S.beams.length - 1; i >= 0; i--) { S.beams[i].life -= dt; if (S.beams[i].life <= 0) S.beams.splice(i, 1); }
    // remove the dead, count waves
    for (i = S.enemies.length - 1; i >= 0; i--) {
      var en = S.enemies[i];
      if (!en.dead) continue;
      S.enemies.splice(i, 1);
      S.alive[en.wave]--;
      if (S.alive[en.wave] <= 0 && S.spawnedAll[en.wave] && !S.queue.some(function (q) { return q.wave === en.wave; })) waveCleared(g, en.wave);
    }
    if (S.lives <= 0 && S.phase === 'play') die(g);
  }
  function leak(g, e) {
    e.dead = true;
    var n = EN[e.type].lives;
    S.lives = Math.max(0, S.lives - n); S.leaks += n; S.lifePop = 0.5;
    if (S.boss === e) S.boss = null;
    if (!S.preview) {
      g.stat('lives', S.lives);
      var end = S.path.pts[S.path.pts.length - 1];
      g.fx.burst(end.x, end.y, P.red, n > 1 ? 40 : 14, 240, 3, 0.5);
      g.fx.shake(n > 1 ? 12 : 5, 0.3); g.fx.flash(P.red, n > 1 ? 0.3 : 0.14);
      g.fx.text(end.x, end.y - 30, '-' + n + (n > 1 ? ' lives' : ' life'), P.red, 16);
      g.sfx('hurt'); g.buzz(n > 1 ? 80 : 30);
    }
  }
  function waveCleared(g, w) {
    if (S.waveHist[w]) return;
    S.waveHist[w] = true;
    S.cleared = Math.max(S.cleared, w);
    var bonus = 18 + 3 * w;
    S.energy += bonus; S.energyPop = 0.4;
    g.addScore(100 + 20 * w);
    if (!S.preview) {
      var end = S.path.pts[S.path.pts.length - 1];
      g.fx.text(W / 2, FY + 28, 'WAVE ' + w + ' CLEARED  +' + bonus, P.green, 17);
      g.fx.ring(end.x, end.y, P.gold, 60, 0.5);
      sClear();
    }
    if (w % 5 === 0 && S.lives > 0) offerUpgrades(g);
  }
  function offerUpgrades(g) {
    var pool = BOONS.filter(function (b) { return lvl(b.id) < b.max; }), picks = [];
    while (picks.length < 3 && pool.length) { var k = Math.floor(S.upRng() * pool.length); picks.push(pool[k]); pool.splice(k, 1); }
    S.choices = picks; S.pick = -1; S.phase = 'upgrade'; S.upT = 0; S.sel = null; S.arm = null;
    if (!S.preview) TA.sfx('power');
  }
  function choose(g, i) {
    if (S.phase !== 'upgrade' || !S.choices[i] || S.upT < 0.25) return;
    var b = S.choices[i];
    S.up[b.id] = lvl(b.id) + 1;
    if (b.id === 'repair') { S.lives += 6; S.lifePop = 0.5; g.stat('lives', S.lives); }
    S.phase = 'play'; S.choices = []; S.nextT = BREAK;
    g.fx.flash(P.violet, 0.18);
    g.fx.text(W / 2, H * 0.42, b.name.toUpperCase(), P.cyan, 24);
    S.towers.forEach(function (t) { g.fx.ring(t.x, t.y, TOWERS[t.type].col, 30, 0.5); });
    TA.sfx('win');
  }
  function die(g) {
    S.phase = 'dead'; S.deadT = 0; S.sel = null; S.arm = null;
    var end = S.path.pts[S.path.pts.length - 1];
    g.fx.burst(end.x, end.y, P.gold, 70, 380, 4.5, 1.0);
    g.fx.burst(end.x, end.y, P.red, 40, 260, 3.5, 0.9);
    g.fx.ring(end.x, end.y, P.red, 180, 0.9);
    g.fx.shake(16, 0.8); g.fx.flash(P.red, 0.4);
    TA.sfx('boom'); g.buzz(150);
  }

  /* ---------- input ---------- */
  function cellAt(x, y) {
    if (y < FY || y >= FB || x < 0 || x >= W) return null;
    return { c: Math.floor(x / CS), r: Math.floor((y - FY) / CS) };
  }
  function padAtCell(c, r) {
    for (var i = 0; i < S.pads.length; i++) if (S.pads[i].c === c && S.pads[i].r === r) return S.pads[i];
    return null;
  }
  function selTower() { return S.sel && S.sel.kind === 'tower' ? S.sel.pad.tower : null; }
  function selPad() { return S.sel && S.sel.kind === 'pad' && !S.sel.pad.tower ? S.sel.pad : null; }
  function slotAt(x, y) {
    if (y < BY - 4 || y > BY + BH + 6) return -1;
    for (var i = 0; i < 4; i++) if (x >= SLOT_X[i] - 3 && x <= SLOT_X[i] + SLOT_W + 3) return i;
    return -1;
  }
  function cardRect(i) { return { x: 12 + i * 129, y: 252, w: 118, h: 176 }; }
  function cardAt(x, y) {
    for (var i = 0; i < S.choices.length; i++) { var r = cardRect(i); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i; }
    return -1;
  }
  function canCall() { return S.phase === 'play' && S.nextT != null; }
  function pressSlot(g, i) {
    if (i === 3) { if (canCall()) sendWave(g, true); else g.sfx('miss'); return; }
    var t = selTower();
    if (t) {
      if (i === 0) upgrade(g, t);
      else if (i === 1) sell(g, t);
      else { S.sel = null; g.sfx('click'); }
      return;
    }
    var type = TYPES[i], pad = selPad();
    if (pad) { build(g, pad, type); return; }
    if (S.energy < priceOf(type)) { deny(g, i, priceOf(type)); return; }
    S.arm = S.arm === type ? null : type;
    g.sfx('click');
  }
  function tapField(g, x, y) {
    var cell = cellAt(x, y);
    if (!cell) return;
    S.cur = { c: cell.c, r: cell.r };
    var pad = padAtCell(cell.c, cell.r);
    if (!pad) { if (S.sel || S.arm) g.sfx('click'); S.sel = null; S.arm = null; return; }
    if (pad.tower) {
      if (S.sel && S.sel.kind === 'tower' && S.sel.pad === pad) S.sel = null;
      else S.sel = { kind: 'tower', pad: pad };
      S.arm = null; g.sfx('click');
      return;
    }
    if (S.arm) { build(g, pad, S.arm); return; }
    if (S.sel && S.sel.pad === pad) { S.sel = null; g.sfx('click'); return; }
    S.sel = { kind: 'pad', pad: pad }; g.sfx('select');
  }
  function tap(g, x, y) {
    if (!S || S.preview) return;
    S.kbd = false;
    if (S.phase === 'upgrade') { var c = cardAt(x, y); if (c > -1) choose(g, c); return; }
    if (S.phase !== 'play') return;
    if (x >= SPD.x - 4 && x <= SPD.x + SPD.w + 4 && y >= SPD.y - 6 && y <= SPD.y + SPD.h + 6) { toggleSpeed(g); return; }
    var sl = slotAt(x, y);
    if (sl > -1) { pressSlot(g, sl); return; }
    tapField(g, x, y);
  }
  function toggleSpeed(g) {
    S.fast = !S.fast; g.timeScale = S.fast ? 2 : 1;
    g.sfx(S.fast ? 'dash' : 'click');
  }
  function moveCursor(g, dc, dr) {
    S.kbd = true;
    var c = S.cur.c, r = S.cur.r, best = null, bs = 1e9;
    // jump to the nearest pad in that direction
    for (var i = 0; i < S.pads.length; i++) {
      var p = S.pads[i], ddc = p.c - c, ddr = p.r - r;
      var along = ddc * dc + ddr * dr, side = Math.abs(ddc * dr) + Math.abs(ddr * dc);
      if (along <= 0) continue;
      var s = along + side * 2.2;
      if (s < bs) { bs = s; best = p; }
    }
    if (best) { S.cur = { c: best.c, r: best.r }; selectCursor(); g.sfx('tick'); }
  }
  function selectCursor() {
    var pad = padAtCell(S.cur.c, S.cur.r);
    S.sel = pad ? { kind: pad.tower ? 'tower' : 'pad', pad: pad } : null;
  }

  /* ---------- background cache ---------- */
  function buildBg(k) {
    var c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); c.k = k;
    var x = c.getContext('2d');
    x.scale(k, k);
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0C1020'); gr.addColorStop(0.55, P.bg0); gr.addColorStop(1, '#0A0D19');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // field grid dots
    x.fillStyle = 'rgba(139,92,246,0.16)';
    for (var cc = 0; cc <= COLS; cc++) for (var rr = 0; rr <= ROWS; rr++) { x.beginPath(); x.arc(cc * CS, FY + rr * CS, 1.3, 0, 6.283); x.fill(); }
    // faint hex rings decoration in empty cells
    x.strokeStyle = 'rgba(77,141,255,0.05)'; x.lineWidth = 1;
    for (cc = 0; cc < COLS; cc++) for (rr = 0; rr < ROWS; rr++) {
      if (S.path.set[cc + ',' + rr] || padAtCell(cc, rr)) continue;
      if ((cc * 7 + rr * 3) % 4) continue;
      poly(x, cellX(cc), cellY(rr), 9, 6, 0); x.stroke();
    }
    // path band
    var pts = S.path.pts;
    function line(wd, col) {
      x.strokeStyle = col; x.lineWidth = wd; x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath(); x.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) x.lineTo(pts[i].x, pts[i].y);
      x.stroke();
    }
    line(46, 'rgba(139,92,246,0.10)');
    line(38, 'rgba(77,141,255,0.22)');
    line(34, '#131A36');
    line(30, '#0E1329');
    line(2, 'rgba(53,217,242,0.18)');
    // edges of the band
    x.save(); x.globalCompositeOperation = 'lighter'; line(36, 'rgba(53,217,242,0.07)'); x.restore();
    // pads
    S.pads.forEach(function (p) {
      x.fillStyle = '#0F1430'; TA.rrect(x, p.x - 20, p.y - 20, 40, 40, 10); x.fill();
      x.strokeStyle = 'rgba(139,92,246,0.55)'; x.lineWidth = 1.5; TA.rrect(x, p.x - 20, p.y - 20, 40, 40, 10); x.stroke();
      x.strokeStyle = 'rgba(139,92,246,0.18)'; x.lineWidth = 1; TA.rrect(x, p.x - 15, p.y - 15, 30, 30, 7); x.stroke();
    });
    // bars
    x.fillStyle = 'rgba(8,10,18,0.92)'; x.fillRect(0, 0, W, FY);
    x.fillStyle = 'rgba(8,10,18,0.94)'; x.fillRect(0, FB, W, H - FB);
    x.fillStyle = 'rgba(139,92,246,0.35)'; x.fillRect(0, FY - 1, W, 1); x.fillRect(0, FB, W, 1);
    BG = c;
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    if (!S) return;
    var bk = Math.max(1, Math.min(3, (ctx.canvas && ctx.canvas.width ? ctx.canvas.width / W : 2)));
    if (!BG || Math.abs(BG.k - bk) > 0.01) buildBg(bk);
    ctx.drawImage(BG, 0, 0, W, H);
    var t = g.t + (S.preview ? (performance.now() / 1000) : 0), pts = S.path.pts, i;
    // flowing path pulses
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var off = (S.preview ? performance.now() / 1000 : S.clock) * 46;
    var o = {};
    for (var d = (off % 46); d < S.path.len; d += 46) {
      pathPos(d, o);
      var k = d / S.path.len;
      ctx.fillStyle = k > 0.85 ? rgba(P.gold, 0.3) : rgba(P.cyan, 0.22);
      ctx.beginPath(); ctx.arc(o.x, o.y, 2.4, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    // portal
    var p0 = pts[0];
    glow(ctx, p0.x, p0.y, 44, P.violet, 0.7);
    ctx.save(); ctx.translate(p0.x, p0.y);
    for (i = 0; i < 3; i++) {
      ctx.rotate(t * (0.8 + i * 0.5) % 6.283);
      ctx.strokeStyle = i === 1 ? P.pink : P.violet; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 13 + i * 4, 0.3, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 13 + i * 4, 3.4, 5.5); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#05060D'; ctx.beginPath(); ctx.arc(p0.x, p0.y, 9, 0, 6.283); ctx.fill();
    // core
    var pe = pts[pts.length - 1], low = S.lives <= 5, beat = 0.5 + 0.5 * Math.sin(t * (low ? 9 : 3));
    glow(ctx, pe.x, pe.y, 46 + beat * 8, low ? P.red : P.gold, 0.75);
    ctx.save(); ctx.translate(pe.x, pe.y); ctx.rotate(Math.sin(t) * 0.1);
    ctx.fillStyle = '#1B1430'; coreGem(ctx, 0, 0, 2.2); ctx.fill();
    ctx.strokeStyle = low ? P.red : P.gold; ctx.lineWidth = 2.5; coreGem(ctx, 0, 0, 2.2); ctx.stroke();
    ctx.fillStyle = low ? P.red : P.gold; coreGem(ctx, 0, 0, 1.0 + beat * 0.25 + S.lifePop); ctx.fill();
    ctx.restore();
    // pads: highlight
    var tw = selTower(), sp = selPad();
    for (i = 0; i < S.pads.length; i++) {
      var pd = S.pads[i];
      if (pd.tower) continue;
      var lit = (S.arm || (S.built === 0 && S.wave <= 1)) ? 0.35 + 0.35 * Math.sin(t * 4 + i) : 0;
      if (sp === pd) lit = 1;
      if (S.hover && S.hover.c === pd.c && S.hover.r === pd.r) lit = Math.max(lit, 0.6);
      if (lit > 0) {
        ctx.strokeStyle = rgba(S.arm ? TOWERS[S.arm].col : P.violet, 0.35 + 0.6 * lit); ctx.lineWidth = 2.2;
        TA.rrect(ctx, pd.x - 20, pd.y - 20, 40, 40, 10); ctx.stroke();
      }
      ctx.fillStyle = rgba(P.violet, 0.35 + 0.3 * lit);
      ctx.fillRect(pd.x - 5, pd.y - 1, 10, 2); ctx.fillRect(pd.x - 1, pd.y - 5, 2, 10);
    }
    // range preview
    if (tw) rangeRing(ctx, tw.x, tw.y, rangeOf(tw), TOWERS[tw.type].col, t);
    else if (sp && S.arm) rangeRing(ctx, sp.x, sp.y, TOWERS[S.arm].range[0] * rangeMul(), TOWERS[S.arm].col, t);
    else if (sp) {
      ctx.strokeStyle = P.white; ctx.lineWidth = 2.5; TA.rrect(ctx, sp.x - 21, sp.y - 21, 42, 42, 11); ctx.stroke();
    }
    if (S.arm && S.hover) { var hp = padAtCell(S.hover.c, S.hover.r); if (hp && !hp.tower) rangeRing(ctx, hp.x, hp.y, TOWERS[S.arm].range[0] * rangeMul(), TOWERS[S.arm].col, t); }
    ctx.save(); ctx.beginPath(); ctx.rect(0, FY, W, FB - FY); ctx.clip();
    // enemies (slow tint aura under)
    for (i = 0; i < S.enemies.length; i++) drawEnemy(ctx, S.enemies[i], t);
    // towers
    for (i = 0; i < S.towers.length; i++) drawTower(ctx, S.towers[i], t, S.towers[i] === tw);
    // bolts
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (i = 0; i < S.bolts.length; i++) {
      var b = S.bolts[i];
      ctx.strokeStyle = rgba(P.gold, 0.5); ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(b.px - (b.x - b.px) * 0.6, b.py - (b.y - b.py) * 0.6); ctx.lineTo(b.x, b.y); ctx.stroke();
      glow(ctx, b.x, b.y, 9, P.gold, 0.8);
      ctx.fillStyle = '#FFF4D6'; ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 6.283); ctx.fill();
    }
    // beams
    for (i = 0; i < S.beams.length; i++) {
      var bm = S.beams[i], a = bm.life / bm.max;
      ctx.strokeStyle = rgba(P.pink, 0.35 * a); ctx.lineWidth = bm.w * 2.4 * (0.6 + 0.4 * a);
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.strokeStyle = rgba(P.pink, 0.8 * a); ctx.lineWidth = bm.w * 0.9;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,250,' + a + ')'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    // keyboard cursor
    if (S.kbd && S.phase === 'play' && !S.preview) {
      var cx = cellX(S.cur.c), cy = cellY(S.cur.r), pul = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.strokeStyle = rgba(P.white, 0.55 + 0.4 * pul); ctx.lineWidth = 2;
      var s = 24;
      ctx.beginPath();
      ctx.moveTo(cx - s, cy - s + 8); ctx.lineTo(cx - s, cy - s); ctx.lineTo(cx - s + 8, cy - s);
      ctx.moveTo(cx + s - 8, cy - s); ctx.lineTo(cx + s, cy - s); ctx.lineTo(cx + s, cy - s + 8);
      ctx.moveTo(cx + s, cy + s - 8); ctx.lineTo(cx + s, cy + s); ctx.lineTo(cx + s - 8, cy + s);
      ctx.moveTo(cx - s + 8, cy + s); ctx.lineTo(cx - s, cy + s); ctx.lineTo(cx - s, cy + s - 8);
      ctx.stroke();
    }
  }
  function rangeRing(ctx, x, y, r, col, t) {
    ctx.fillStyle = rgba(col, 0.07); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rgba(col, 0.55); ctx.lineWidth = 1.5;
    ctx.save(); ctx.setLineDash && ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
    ctx.restore();
  }
  function drawEnemy(ctx, e, t) {
    var def = EN[e.type], x = e.x, y = e.y, r = e.r, col = e.hitT > 0 ? '#ffffff' : def.col;
    if (e.slowT > 0) glow(ctx, x, y, r * 2.6, P.cyan, 0.6);
    else glow(ctx, x, y, r * 2.4, def.col, 0.55);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#0A0D1C'; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
    if (e.type === 'swarm' || e.type === 'mini') {
      ctx.rotate(e.a);
      ctx.beginPath(); ctx.moveTo(r * 1.3, 0); ctx.lineTo(-r * 0.9, r); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r * 0.9, -r); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    } else if (e.type === 'fast') {
      ctx.rotate(e.a);
      ctx.strokeStyle = rgba(P.gold, 0.4); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.lineTo(-r * 3.2, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 1.6, 0); ctx.lineTo(0, r * 0.75); ctx.lineTo(-r * 1.2, 0); ctx.lineTo(0, -r * 0.75); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    } else if (e.type === 'armoured') {
      ctx.rotate(e.spin * 0.3);
      TA.rrect(ctx, -r, -r, r * 2, r * 2, 3); ctx.fill(); ctx.lineWidth = 3.2; ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
    } else if (e.type === 'splitter') {
      ctx.rotate(e.spin * 0.5);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(-r * 0.38, 0, r * 0.38, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.38, 0, r * 0.38, 0, 6.283); ctx.fill();
    } else if (e.type === 'shielded') {
      poly(ctx, 0, 0, r, 6, e.spin * 0.4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; poly(ctx, 0, 0, r * 0.45, 6, e.spin * 0.4); ctx.fill();
      if (e.shield > 0) {
        var sa = 0.35 + 0.55 * (e.shield / e.smax);
        ctx.strokeStyle = 'rgba(196,181,253,' + sa + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, 6.283); ctx.stroke();
        ctx.fillStyle = 'rgba(139,92,246,' + (0.12 * sa) + ')'; ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, 6.283); ctx.fill();
      }
    } else if (e.type === 'boss') {
      glow(ctx, 0, 0, r * 2.6, P.pink, 0.5);
      ctx.save(); ctx.rotate(e.spin);
      poly(ctx, 0, 0, r, 6, 0); ctx.fill(); ctx.lineWidth = 3.5; ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.rotate(-e.spin * 1.4);
      ctx.strokeStyle = P.pink; ctx.lineWidth = 2.5; poly(ctx, 0, 0, r * 0.62, 6, 0); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = e.hitT > 0 ? '#fff' : P.gold; ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    // health bar
    if (e.hp < e.max || e.type === 'boss') {
      var bw = e.type === 'boss' ? 46 : Math.max(16, r * 2.4), by = y - r - (e.type === 'shielded' ? 13 : 8);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
      var k = C(e.hp / e.max, 0, 1);
      ctx.fillStyle = k > 0.5 ? P.green : k > 0.25 ? P.gold : P.red; ctx.fillRect(x - bw / 2, by, bw * k, 3);
    }
  }
  function drawTowerShape(ctx, type, x, y, ang, lvl, t, fire, scale) {
    var col = TOWERS[type].col, s = scale || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    glow(ctx, 0, 0, 30 + fire * 30, col, Math.min(1, 0.45 + fire));
    ctx.fillStyle = '#0B1024'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.283); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.283); ctx.stroke();
    if (lvl === MAXL) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5;
      for (var q = 0; q < 4; q++) { var qa = t * 0.9 + q * 1.5708; ctx.beginPath(); ctx.arc(0, 0, 20.5, qa, qa + 0.9); ctx.stroke(); }
    }
    if (type === 'pulse') {
      ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = 2;
      for (var i = 0; i < 3; i++) { var a0 = t * 1.6 + i * 2.094; ctx.beginPath(); ctx.arc(0, 0, 11.5, a0, a0 + 1.2); ctx.stroke(); }
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 5.5 + fire * 8, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#E9FDFF'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, 6.283); ctx.fill();
    } else if (type === 'spark') {
      ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.fillRect(4, -2.5, 13 - fire * 20, 5);
      ctx.beginPath();
      for (var j = 0; j < 8; j++) { var a = j * Math.PI / 4, rr = j % 2 ? 4 : 9; if (j) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(rr, 0); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF7E0'; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, 6.283); ctx.fill();
    } else {
      ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-8, 9); ctx.lineTo(-4, 0); ctx.lineTo(-8, -9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFE7F4'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-3, 3.5); ctx.lineTo(-3, -3.5); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // level pips
    if (lvl) for (var p = 0; p < MAXL; p++) {
      ctx.fillStyle = p < lvl ? (p === 3 ? '#ffffff' : col) : 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.arc(x - 10.5 + p * 7, y + 22 * s, 2.4, 0, 6.283); ctx.fill();
    }
  }
  function drawTower(ctx, tw, t, selected) {
    var pop = tw.age < 0.3 ? 0.6 + 0.4 * TA.ease(tw.age / 0.3) + Math.sin(tw.age / 0.3 * Math.PI) * 0.15 : 1;
    if (selected) { ctx.strokeStyle = P.white; ctx.lineWidth = 2.5; TA.rrect(ctx, tw.x - 22, tw.y - 22, 44, 44, 11); ctx.stroke(); }
    drawTowerShape(ctx, tw.type, tw.x, tw.y, tw.ang, tw.lvl, t, tw.fire, pop);
  }

  /* ---------- HUD ---------- */
  function slotBox(ctx, i, active, accent, deny) {
    var x = SLOT_X[i] + (deny ? Math.sin(S.denyT * 60) * 4 : 0), y = BY;
    ctx.fillStyle = active ? rgba(accent, 0.16) : '#10142A';
    TA.rrect(ctx, x, y, SLOT_W, BH, 14); ctx.fill();
    ctx.strokeStyle = deny ? P.red : active ? accent : rgba(accent, 0.35); ctx.lineWidth = active ? 2.5 : 1.5;
    TA.rrect(ctx, x, y, SLOT_W, BH, 14); ctx.stroke();
    return x;
  }
  function drawBar(g, ctx, t) {
    var tw = selTower(), i;
    if (tw) {
      var T = TOWERS[tw.type], up = upPrice(tw), can = tw.lvl < MAXL && S.energy >= up;
      var x0 = slotBox(ctx, 0, can, P.green, S.denyT > 0 && S.denySlot === 0);
      if (tw.lvl < MAXL) {
        txt(ctx, 'UPGRADE', x0 + SLOT_W / 2, BY + 20, 13, can ? P.white : P.dim);
        txt(ctx, tw.lvl + 1 === MAXL ? 'Elite' : 'Level ' + (tw.lvl + 1), x0 + SLOT_W / 2, BY + 37, 11, P.dim, 'center', '600');
        ctx.fillStyle = can ? P.gold : P.red; bolt(ctx, x0 + SLOT_W / 2 - 20, BY + 55, 0.75); ctx.fill();
        txt(ctx, String(up), x0 + SLOT_W / 2 - 11, BY + 55, 15, can ? P.gold : P.red, 'left');
      } else { txt(ctx, 'MAX', x0 + SLOT_W / 2, BY + 30, 16, P.green); txt(ctx, 'LEVEL', x0 + SLOT_W / 2, BY + 48, 11, P.dim, 'center', '600'); }
      var x1 = slotBox(ctx, 1, false, P.pink);
      txt(ctx, 'SELL', x1 + SLOT_W / 2, BY + 24, 13, P.white);
      txt(ctx, '+' + refundOf(tw), x1 + SLOT_W / 2 - 12, BY + 48, 15, P.gold, 'left');
      ctx.fillStyle = P.gold; bolt(ctx, x1 + SLOT_W / 2 - 21, BY + 48, 0.7); ctx.fill();
      var x2 = slotBox(ctx, 2, false, T.col);
      txt(ctx, T.name.toUpperCase() + ' ' + (tw.lvl === MAXL ? '★' : tw.lvl), x2 + SLOT_W / 2, BY + 18, 12, T.col);
      txt(ctx, T.blurb, x2 + SLOT_W / 2, BY + 35, 10.5, P.dim, 'center', '600');
      txt(ctx, 'Close ✕', x2 + SLOT_W / 2, BY + 56, 11.5, P.white, 'center', '700');
    } else {
      var sp = selPad();
      for (i = 0; i < 3; i++) {
        var type = TYPES[i], T2 = TOWERS[type], cost = priceOf(type), ok = S.energy >= cost, armed = S.arm === type;
        var xx = slotBox(ctx, i, armed || (sp && ok), T2.col, S.denyT > 0 && S.denySlot === i);
        ctx.globalAlpha = ok ? 1 : 0.5;
        drawTowerShape(ctx, type, xx + 24, BY + 30, -Math.PI / 2, 0, t, 0, 0.78);
        txt(ctx, T2.name.toUpperCase(), xx + 63, BY + 22, 12.5, P.white);
        ctx.fillStyle = ok ? P.gold : P.red; bolt(ctx, xx + 52, BY + 42, 0.62); ctx.fill();
        txt(ctx, String(cost), xx + 67, BY + 42, 14, ok ? P.gold : P.red);
        ctx.globalAlpha = 1;
        txt(ctx, T2.blurb, xx + SLOT_W / 2, BY + 61, 10.5, P.dim, 'center', '600');
      }
    }
    // wave button
    var can = canCall(), x3 = SLOT_X[3], first = S.wave === 0, pul = can ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    var acc = first ? P.green : P.gold;
    ctx.fillStyle = can ? rgba(acc, 0.14 + 0.08 * pul) : '#10142A';
    TA.rrect(ctx, x3, BY, SLOT_W, BH, 14); ctx.fill();
    ctx.strokeStyle = can ? acc : 'rgba(255,255,255,0.14)'; ctx.lineWidth = can ? 2.5 : 1.5;
    TA.rrect(ctx, x3, BY, SLOT_W, BH, 14); ctx.stroke();
    if (can) {
      var k = C(S.nextT / (first ? FIRST_WAIT : BREAK), 0, 1);
      ctx.strokeStyle = rgba(acc, 0.9); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x3 + 22, BY + 36, 13, -Math.PI / 2, -Math.PI / 2 + k * 6.283); ctx.stroke();
      ctx.fillStyle = acc; ctx.beginPath(); ctx.moveTo(x3 + 18, BY + 29); ctx.lineTo(x3 + 28, BY + 36); ctx.lineTo(x3 + 18, BY + 43); ctx.closePath(); ctx.fill();
      txt(ctx, first ? 'START' : 'EARLY', x3 + 62, BY + 22, 13, P.white);
      var secs = Math.ceil(S.nextT), bonus = first ? Math.min(10, secs) : Math.min(24, secs * 2);
      txt(ctx, '+' + bonus, x3 + 64, BY + 41, 14, P.gold);
      txt(ctx, Math.max(0, secs) + 's', x3 + 62, BY + 59, 11, P.dim, 'center', '700');
    } else {
      txt(ctx, S.phase === 'upgrade' ? 'PICK' : 'WAVE ' + S.wave, x3 + SLOT_W / 2, BY + 26, 13, P.dim);
      txt(ctx, S.wave % 5 === 0 && S.wave ? 'boss wave' : 'incoming', x3 + SLOT_W / 2, BY + 46, 11, P.dim, 'center', '600');
    }
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var t = g.t + (S.preview ? performance.now() / 1000 : 0);
    // lives
    var lp = S.lifePop > 0 ? 1 + S.lifePop : 1;
    ctx.save(); ctx.translate(20, 25); ctx.scale(lp, lp);
    ctx.fillStyle = S.lives <= 5 ? P.red : P.gold; coreGem(ctx, 0, 0, 1.15); ctx.fill();
    ctx.restore();
    txt(ctx, String(S.lives), 34, 25, 18, S.lives <= 5 ? P.red : P.white, 'left');
    // energy
    var ep = S.energyPop > 0 ? 1 + S.energyPop * 0.6 : 1;
    ctx.save(); ctx.translate(86, 25); ctx.scale(ep, ep);
    ctx.fillStyle = P.gold; bolt(ctx, 0, 0, 1.05); ctx.fill();
    ctx.restore();
    txt(ctx, String(Math.floor(S.energy)), 98, 25, 18, P.gold, 'left');
    // wave
    txt(ctx, S.wave ? 'WAVE ' + S.wave : 'GET READY', 228, 18, 14, P.white);
    var sub = S.nextT != null ? 'next in ' + Math.max(0, Math.ceil(S.nextT)) + 's' : (S.phase === 'upgrade' ? 'choose an upgrade' : S.queue.length ? 'incoming' : 'clear the field');
    txt(ctx, sub, 228, 36, 11, P.dim, 'center', '600');
    // speed toggle
    ctx.fillStyle = S.fast ? rgba(P.cyan, 0.2) : '#10142A';
    TA.rrect(ctx, SPD.x, SPD.y, SPD.w, SPD.h, 10); ctx.fill();
    ctx.strokeStyle = S.fast ? P.cyan : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; TA.rrect(ctx, SPD.x, SPD.y, SPD.w, SPD.h, 10); ctx.stroke();
    ctx.fillStyle = S.fast ? P.cyan : P.dim;
    for (var a = 0; a < 2; a++) { var ax = SPD.x + 15 + a * 11; ctx.beginPath(); ctx.moveTo(ax, SPD.y + 10); ctx.lineTo(ax + 10, SPD.y + 17); ctx.lineTo(ax, SPD.y + 24); ctx.closePath(); ctx.fill(); }
    // boss bar
    if (S.boss && !S.boss.dead) {
      var bk = C(S.boss.hp / S.boss.max, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; TA.rrect(ctx, 60, FY + 8, W - 120, 10, 5); ctx.fill();
      ctx.fillStyle = P.pink; TA.rrect(ctx, 61, FY + 9, Math.max(4, (W - 122) * bk), 8, 4); ctx.fill();
      txt(ctx, 'BOSS', W / 2, FY + 27, 10, P.gold, 'center', '800');
    }
    drawBar(g, ctx, t);
    // coaching
    if (!S.preview && S.phase === 'play') {
      if (S.built === 0) hint(ctx, S.arm ? 'Now tap a glowing pad to build' : 'Tap a glowing pad, then pick a tower', BY - 20, t);
      else if (S.wave === 0) hint(ctx, 'Tap START to send the first wave now', BY - 20, t);
      else if (S.wave === 1 && S.towers.length && !S.sel && S.clock < 30) hint(ctx, 'Tap a tower to upgrade or sell it', BY - 20, t);
    }
    // banner
    if (S.bannerT > 0) {
      var a2 = C(S.bannerT / 0.35, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.45) * 0.8;
      ctx.globalAlpha = a2;
      ctx.fillStyle = 'rgba(6,8,18,0.72)'; TA.rrect(ctx, 50, 236, W - 100, S.sub ? 76 : 58, 14); ctx.fill();
      txt(ctx, S.banner, W / 2, 262, Math.round(28 * sc), S.banner.indexOf('BOSS') === 0 ? P.gold : P.white);
      if (S.sub) txt(ctx, S.sub, W / 2, 292, 12.5, P.cyan, 'center', '700');
      ctx.globalAlpha = 1;
    }
    // upgrade picker
    if (S.phase === 'upgrade') {
      ctx.fillStyle = 'rgba(4,5,12,' + C(S.upT * 3, 0, 0.84) + ')'; ctx.fillRect(0, 0, W, H);
      txt(ctx, 'BOSS DOWN', W / 2, 192, 15, P.gold);
      txt(ctx, 'CHOOSE AN UPGRADE', W / 2, 216, 21, P.white);
      txt(ctx, 'Tap a card, or press 1, 2 or 3', W / 2, 238, 12, P.dim, 'center', '600');
      for (var c = 0; c < S.choices.length; c++) {
        var u = S.choices[c], r = cardRect(c), pop = TA.ease((S.upT - c * 0.08) * 4);
        if (pop <= 0) continue;
        ctx.save();
        ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(pop, pop); ctx.translate(-r.w / 2, -r.h / 2);
        var hov = S.pick === c;
        ctx.fillStyle = hov ? '#1D1A44' : '#13173A'; TA.rrect(ctx, 0, 0, r.w, r.h, 14); ctx.fill();
        ctx.strokeStyle = hov ? P.cyan : rgba(P.violet, 0.6); ctx.lineWidth = 2; TA.rrect(ctx, 0, 0, r.w, r.h, 14); ctx.stroke();
        glow(ctx, r.w / 2, 44, 34, P.violet, 0.5);
        boonIcon(ctx, u.id, r.w / 2, 44, t);
        txt(ctx, u.name, r.w / 2, 92, 14, P.white);
        wrap(ctx, u.desc, r.w / 2, 116, r.w - 18, 15, 11.5, '#B9C2E6');
        if (u.max > 1 && u.max < 99) txt(ctx, 'Level ' + (lvl(u.id) + 1) + ' of ' + u.max, r.w / 2, r.h - 15, 10.5, P.dim, 'center', '700');
        txt(ctx, String(c + 1), 14, 15, 11, P.dim, 'center', '700');
        ctx.restore();
      }
    }
    if (S.phase === 'dead') {
      ctx.fillStyle = 'rgba(30,4,12,' + (0.45 * C(S.deadT / 1.1, 0, 1)) + ')'; ctx.fillRect(0, 0, W, H);
    }
  }
  function hint(ctx, str, y, t) {
    ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    var w = Math.min(W - 20, ctx.measureText(str).width + 30);
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 4);
    ctx.fillStyle = 'rgba(8,10,22,0.9)'; TA.rrect(ctx, W / 2 - w / 2, y - 13, w, 26, 13); ctx.fill();
    ctx.strokeStyle = rgba(P.cyan, 0.5); ctx.lineWidth = 1; TA.rrect(ctx, W / 2 - w / 2, y - 13, w, 26, 13); ctx.stroke();
    txt(ctx, str, W / 2, y, 13, P.cyan, 'center', '700');
    ctx.globalAlpha = 1;
  }
  function boonIcon(ctx, id, x, y, t) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = P.cyan; ctx.fillStyle = P.cyan; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var i;
    if (id === 'dmg') { ctx.beginPath(); for (i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 7 : 17; if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
    else if (id === 'rate') { ctx.beginPath(); ctx.arc(0, 0, 13, 0.4, 5.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(14, -10); ctx.lineTo(13, 1); ctx.lineTo(3, -3); ctx.closePath(); ctx.fill(); }
    else if (id === 'reach') { for (i = 0; i < 3; i++) { ctx.globalAlpha = 1 - i * 0.3; ctx.beginPath(); ctx.arc(0, 0, 5 + i * 6, 0, 6.283); ctx.stroke(); } }
    else if (id === 'freeze') { for (i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * Math.PI / 3); ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.moveTo(10, -5); ctx.lineTo(14, 0); ctx.lineTo(10, 5); ctx.moveTo(-10, -5); ctx.lineTo(-14, 0); ctx.lineTo(-10, 5); ctx.stroke(); ctx.restore(); } }
    else if (id === 'chain') { ctx.strokeStyle = P.gold; ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(-4, 4); ctx.lineTo(2, -6); ctx.lineTo(16, 8); ctx.stroke(); ctx.fillStyle = P.gold; [[-16, -8], [2, -6], [16, 8]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, 6.283); ctx.fill(); }); }
    else if (id === 'wide') { ctx.strokeStyle = P.pink; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-17, 6); ctx.lineTo(17, -6); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    else if (id === 'breaker') { poly(ctx, 0, 0, 16, 6, t * 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(2, -2); ctx.lineTo(-3, 3); ctx.lineTo(4, 14); ctx.stroke(); }
    else if (id === 'bounty') { ctx.fillStyle = P.gold; bolt(ctx, 0, 0, 1.8); ctx.fill(); }
    else if (id === 'repair') { ctx.fillStyle = P.gold; coreGem(ctx, 0, 0, 1.8); ctx.fill(); ctx.fillStyle = '#0B0F1E'; ctx.fillRect(-2, -8, 4, 16); ctx.fillRect(-8, -2, 16, 4); }
    else if (id === 'salvage') { ctx.save(); ctx.rotate(t * 0.6); for (i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillRect(-3, -17, 6, 7); ctx.restore(); } ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }

  /* ---------- debug hook (tests only) ---------- */
  if (/[?&]debug\b/.test(location.search)) window.__towerPulse = function () {
    return {
      S: S, TOWERS: TOWERS, EN: EN, TYPES: TYPES, SLOT_X: SLOT_X, SLOT_W: SLOT_W, BY: BY, BH: BH, CS: CS, FY: FY, SPD: SPD, BREAK: BREAK,
      step: function (dt) { update(TA.current, dt); },
      makeWave: makeWave, hpMul: hpMul, waveHp: waveHp, genPath: genPath, priceOf: priceOf, upPrice: upPrice, rangeOf: rangeOf
    };
  };

  var MODES = [
    { id: 'endless', label: 'Endless', hint: 'A new path every run and waves that never stop getting harder.' },
    { id: 'daily', label: "Today's run", hint: 'Same path, waves and upgrade offers for everyone today. Your best for today is kept.' }
  ];
  function previewFor(g, mode) {
    var r = mode === 'daily' ? TA.rng(TA.todaySeed() * 7919 + 47) : TA.rng((Math.random() * 1e9) >>> 0);
    newRun(g, true, r);
  }
  TA.run({
    slug: 'tower-pulse', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    modes: MODES, seedSalt: 47,
    setup: function (g) {
      if (g.state() === 'ready' && !S) { previewFor(g, g.mode); return; }
      newRun(g, false); g.timeScale = 1;
    },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (S.phase === 'dead') { S.deadT += dt; S.clock += dt * 0.3; }
    },
    onMode: function (g, mode) { if (g.state() === 'ready') previewFor(g, mode); },
    onPause: function (g) { g.keys = {}; },
    down: function (g, p) { tap(g, p.x, p.y); },
    move: function (g, p, dx, dy, e) {
      if (!S || S.preview) return;
      if (e && e.pointerType === 'mouse') {
        S.hover = cellAt(p.x, p.y);
        if (S.phase === 'upgrade') S.pick = cardAt(p.x, p.y);
      }
    },
    key: function (g, k, e) {
      if (!S || S.preview) return;
      if (S.phase === 'upgrade') {
        var m = /^(Digit|Numpad)([1-3])$/.exec(k);
        if (m) choose(g, +m[2] - 1);
        return;
      }
      if (S.phase !== 'play') return;
      if (k === 'ArrowLeft' || k === 'KeyA') moveCursor(g, -1, 0);
      else if (k === 'ArrowRight' || k === 'KeyD') moveCursor(g, 1, 0);
      else if (k === 'ArrowUp' || k === 'KeyW') moveCursor(g, 0, -1);
      else if (k === 'ArrowDown' || k === 'KeyS') moveCursor(g, 0, 1);
      else if (k === 'Tab') { if (e && e.preventDefault) e.preventDefault(); var idx = 0, cp = padAtCell(S.cur.c, S.cur.r); if (cp) idx = (S.pads.indexOf(cp) + (e && e.shiftKey ? S.pads.length - 1 : 1)) % S.pads.length; S.cur = { c: S.pads[idx].c, r: S.pads[idx].r }; S.kbd = true; selectCursor(); g.sfx('tick'); }
      else if (k === 'Space') pressSlot(g, 3);
      else if (k === 'KeyF') toggleSpeed(g);
      else {
        var dm = /^(Digit|Numpad)([1-3])$/.exec(k);
        if (dm) {
          if (!S.kbd) { S.kbd = true; if (!padAtCell(S.cur.c, S.cur.r)) S.cur = { c: S.pads[0].c, r: S.pads[0].r }; }
          selectCursor();
          var pad = padAtCell(S.cur.c, S.cur.r), type = TYPES[+dm[2] - 1];
          if (pad && !pad.tower) build(g, pad, type);
          else if (pad && pad.tower) g.sfx('miss');
        } else if (k === 'KeyU' || k === 'KeyE' || k === 'Enter') { var tw = selTower(); if (tw) upgrade(g, tw); }
        else if (k === 'KeyX' || k === 'Backspace' || k === 'Delete') { var ts = selTower(); if (ts) sell(g, ts); }
      }
    }
  });
})();
