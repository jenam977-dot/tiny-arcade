/* Chain Pop — one tap, one huge chain reaction. Little glowing orbs drift
   across the sky; your tap sets off a blast, every orb it touches pops and
   blasts too, and each pop plays the next note of a rising scale.
   Fifteen levels in three skies, a new kind of orb on the way, and a final
   level with the Heart of the sky. After that, Encore levels go on.
   Every level is checked before you see it: the game simulates many taps
   from the real starting state at several moments in time and only keeps
   layouts where the best tap beats the target with room to spare.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TOP = 66, BAND = 56, FB = H - BAND, DT = 1 / 60;
  var TAP_R = 64, READY_AT = 0.5, SPARK_MAX = 3, FINAL = 15;
  var COL = { big: '#ff4fa3', splitter: '#3ddc97', mini: '#a6ffd6', shield: '#cdeaff', gold: '#ffd166', comet: '#ff9f43', void: '#2a1546', heart: '#ff6b9a', tap: '#ffffff' };
  var SPEC = { normal: 57, big: 98, shield: 62, gold: 57, splitter: 44, mini: 41, comet: 34, heart: 170 };
  var ORB_R = { normal: 9, big: 14, shield: 10.5, gold: 9.5, splitter: 10.5, mini: 5, comet: 9.5, void: 13, heart: 22 };
  var MOMENTUM = 0.008, MOMENTUM_MAX = 0.4;
  var MINI_DECAY = Math.exp(-1.3 * DT), COMET_SPEED = 330, SNUFF_T = 0.22;
  /* moments (seconds after a level appears) at which every level is checked */
  var OFFSETS = [0.5, 1.3, 2.2, 3.1, 4.0, 5.0, 6.0, 7.2, 8.5, 10];

  /* three skies, then Encore; each has its own colours and chords */
  var ZONES = [
    { name: 'Dawn Drift', from: 1, normals: ['#7df9ff', '#5ab8ff', '#a8dcff'], accent: '#7df9ff', base: '#050a18', g1: 'rgba(40,96,190,0.46)', g2: 'rgba(53,217,242,0.16)', g3: 'rgba(77,141,255,0.14)', chords: [130.81, 110, 87.31, 98] },
    { name: 'Violet Deep', from: 6, normals: ['#b39bff', '#8b5cf6', '#8fa6ff'], accent: '#b39bff', base: '#0a0618', g1: 'rgba(110,60,220,0.46)', g2: 'rgba(244,114,182,0.16)', g3: 'rgba(139,92,246,0.16)', chords: [110, 87.31, 130.81, 98] },
    { name: 'Star Core', from: 11, normals: ['#6be0ff', '#9ab0ff', '#c6f3ff'], accent: '#ffd166', base: '#110a12', g1: 'rgba(200,110,40,0.36)', g2: 'rgba(255,209,102,0.16)', g3: 'rgba(244,114,182,0.14)', chords: [87.31, 98, 110, 130.81] },
    { name: 'Encore', from: 16, normals: ['#7df9ff', '#b39bff', '#5ab8ff'], accent: '#a3e635', base: '#03100f', g1: 'rgba(40,160,140,0.34)', g2: 'rgba(163,230,53,0.13)', g3: 'rgba(77,141,255,0.14)', chords: [130.81, 98, 110, 87.31] }
  ];
  function zoneOf(L) { for (var i = ZONES.length - 1; i >= 0; i--) if (L >= ZONES[i].from) return i; return 0; }

  /* each new thing gets one callout the first time it shows up in a run */
  var TIPS = {
    normal: { t: 'HOW IT WORKS', s: 'Tap near a crowd. Every orb the blast touches pops and blasts too.' },
    gold: { t: 'NEW: GOLD ORB', s: 'Worth 5 times the points. Catch it in your chain.' },
    big: { t: 'NEW: BIG ORB', s: 'Big pink orbs make a much bigger blast.' },
    splitter: { t: 'NEW: SPLITTER', s: 'Bursts into 3 fast little orbs that carry the chain on.' },
    shield: { t: 'NEW: SHIELDED ORB', s: 'Needs two different blasts. The first one cracks the shield.' },
    comet: { t: 'NEW: COMET', s: 'Its blast shoots off in a line, straight across the sky.' },
    void: { t: 'NEW: DARK ORB', s: 'Snuffs out any blast that touches it, yours too. Steer clear.' },
    heart: { t: 'FINAL LEVEL: THE HEART', s: 'Pop the Heart to light the sky. It takes three blasts.' },
    two: { t: 'TWO TAPS', s: 'Two taps here. A tap you do not need is kept as a spark.' }
  };
  var TIP_ORDER = ['normal', 'gold', 'big', 'splitter', 'shield', 'comet', 'void', 'heart'];
  var MILESTONES = { 10: 'Nice chain!', 20: 'Great chain!', 30: 'Huge chain!', 40: 'Massive!', 50: 'Unreal!', 60: 'Legendary!' };

  /* ---------- glow sprites, cached per colour ---------- */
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

  /* ---------- layered sky: a still base per zone, two star layers drifting at different speeds ---------- */
  var baseCache = {}, starLayers = null, bgT = 0;
  function zoneBase(zi) {
    if (baseCache[zi]) return baseCache[zi];
    var z = ZONES[zi], c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = z.base; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, col) { var gr = x.createRadialGradient(cx, cy, 10, cx, cy, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); };
    blob(W / 2, H * 0.62, H * 0.78, z.g1);
    blob(W * 0.18, H * 0.28, 240, z.g2);
    blob(W * 0.88, H * 0.82, 260, z.g3);
    x.strokeStyle = 'rgba(140,160,255,0.05)'; x.lineWidth = 1;
    for (var gx = 0; gx <= W; gx += 50) { x.beginPath(); x.moveTo(gx, TOP); x.lineTo(gx, FB); x.stroke(); }
    for (var gy = TOP; gy <= FB; gy += 50) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
    baseCache[zi] = c; return c;
  }
  function stars() {
    if (starLayers) return starLayers;
    var r = TA.rng(77);
    starLayers = [0, 1].map(function (layer) {
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var x = c.getContext('2d'), n = layer ? 26 : 80;
      for (var i = 0; i < n; i++) {
        var sx = r() * W, sy = r() * H, sr = layer ? 0.9 + r() * 1.1 : 0.3 + r() * 0.9;
        x.globalAlpha = layer ? 0.45 + r() * 0.4 : 0.15 + r() * 0.4;
        x.fillStyle = r() < 0.2 ? '#ffd9f0' : '#d4e2ff';
        x.beginPath(); x.arc(sx, sy, sr, 0, 6.283); x.fill();
        if (layer && r() < 0.5) { x.globalAlpha *= 0.5; x.fillRect(sx - sr * 3, sy - 0.4, sr * 6, 0.8); x.fillRect(sx - 0.4, sy - sr * 3, 0.8, sr * 6); }
      }
      return c;
    });
    return starLayers;
  }
  function drawSky(ctx) {
    var zi = S ? S.zone : 0, z = ZONES[zi];
    ctx.drawImage(zoneBase(zi), 0, 0);
    if (S && S.zoneFade < 1 && S.zonePrev != null) { ctx.globalAlpha = 1 - S.zoneFade; ctx.drawImage(zoneBase(S.zonePrev), 0, 0); ctx.globalAlpha = 1; }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, W * 0.5 + Math.sin(bgT * 0.07) * 90, H * 0.46 + Math.cos(bgT * 0.05) * 70, 300, z.accent, 0.07);
    glow(ctx, W * 0.3 + Math.cos(bgT * 0.04) * 70, H * 0.7 + Math.sin(bgT * 0.06) * 50, 200, '#f472b6', 0.05);
    ctx.restore();
    var L = stars();
    for (var i = 0; i < 2; i++) {
      var off = (bgT * (i ? 11 : 4)) % H;
      ctx.drawImage(L[i], 0, off - H); ctx.drawImage(L[i], 0, off);
    }
  }

  /* ---------- level design ---------- */
  //            count speed hold  rs    frac  gold big split shield comet void taps
  var TABLE = [null,
    [28, 36, 1.60, 1.00, 0.36, 0, 0, 0, 0, 0, 0, 1],   // 1  plain orbs
    [30, 40, 1.50, 0.98, 0.48, 2, 0, 0, 0, 0, 0, 1],   // 2  gold
    [32, 43, 1.45, 0.92, 0.58, 1, 3, 0, 0, 0, 0, 1],   // 3  big
    [31, 46, 1.40, 0.87, 0.66, 1, 2, 3, 0, 0, 0, 1],   // 4  splitter
    [32, 48, 1.35, 0.85, 0.70, 1, 2, 2, 5, 0, 0, 1],   // 5  shield
    [32, 50, 1.30, 0.83, 0.72, 1, 2, 2, 3, 3, 0, 1],   // 6  Violet Deep: comet
    [36, 52, 1.25, 0.81, 0.76, 1, 2, 2, 5, 3, 0, 1],   // 7
    [36, 54, 1.20, 0.79, 0.82, 2, 2, 2, 5, 3, 0, 2],   // 8  two taps
    [40, 56, 1.15, 0.77, 0.80, 1, 3, 3, 6, 3, 0, 1],   // 9
    [40, 58, 1.10, 0.76, 0.85, 2, 2, 3, 7, 4, 0, 2],   // 10 two taps
    [38, 56, 1.12, 0.77, 0.78, 1, 3, 2, 5, 3, 2, 1],   // 11 Star Core: dark orbs
    [41, 58, 1.05, 0.75, 0.82, 1, 3, 3, 6, 3, 3, 1],   // 12
    [41, 60, 1.00, 0.73, 0.86, 2, 3, 3, 7, 4, 3, 2],   // 13 two taps
    [43, 62, 0.95, 0.71, 0.84, 1, 3, 3, 8, 4, 3, 1],   // 14
    [40, 50, 1.10, 0.76, 0.84, 2, 3, 3, 6, 4, 2, 2]    // 15 the Heart
  ];
  var TUNE = null; // test hook (debug only)
  function levelParams(L) { return TUNE ? TUNE(L, baseParams(L)) : baseParams(L); }
  function baseParams(L) {
    var r;
    if (L <= FINAL) r = TABLE[L];
    else {
      var E = L - FINAL;
      r = [Math.min(50, 43 + E), Math.min(80, 62 + 2 * E), Math.max(0.7, 0.95 - 0.03 * E), Math.max(0.58, 0.71 - 0.012 * E), Math.min(0.94, 0.86 + 0.012 * E),
        1, 3, 3, Math.min(12, 8 + (E >> 1)), 4, Math.min(6, 3 + Math.floor(E / 3)), E % 3 === 0 ? 2 : 1];
    }
    return { L: L, count: r[0], speed: r[1], hold: r[2], rs: r[3], frac: r[4], gold: r[5], big: r[6], split: r[7], shield: r[8], comet: r[9], voids: r[10], taps: r[11], two: r[11] > 1, heart: L === FINAL };
  }

  function genTemplate(P, r) {
    var types = [], k, zone = ZONES[zoneOf(P.L)];
    if (P.heart) types.push('heart');
    for (k = 0; k < P.gold; k++) types.push('gold');
    for (k = 0; k < P.big; k++) types.push('big');
    for (k = 0; k < P.split; k++) types.push('splitter');
    for (k = 0; k < P.shield; k++) types.push('shield');
    for (k = 0; k < P.comet; k++) types.push('comet');
    while (types.length < P.count) types.push('normal');
    for (k = 0; k < P.voids; k++) types.push('void');
    var orbs = [], voids = [], placed = [];
    for (var i = 0; i < types.length; i++) {
      var type = types[i], rad = ORB_R[type], x, y, tries = 0, ok;
      do {
        if (type === 'heart') { x = W / 2 + (r() - 0.5) * 60; y = (TOP + FB) / 2 + (r() - 0.5) * 60; }
        else { x = rad + 6 + r() * (W - 2 * rad - 12); y = TOP + rad + 6 + r() * (FB - TOP - 2 * rad - 12); }
        ok = true;
        for (var j = 0; j < placed.length; j++) {
          var o = placed[j], md = o.r + rad + (type === 'void' || o.type === 'void' ? 26 : 10);
          if ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < md * md) { ok = false; break; }
        }
      } while (!ok && ++tries < 25);
      var a = r() * Math.PI * 2, f = { big: 0.75, gold: 1.15, void: 0.5, heart: 0.25, comet: 1.2 }[type] || 1, sp = P.speed * (0.7 + r() * 0.6) * f;
      var rec = { x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rad, type: type, shield: type === 'shield' ? 1 : type === 'heart' ? 2 : 0, col: type === 'normal' ? zone.normals[Math.floor(r() * 3)] : COL[type] };
      placed.push(rec);
      (type === 'void' ? voids : orbs).push(rec);
    }
    return { L: P.L, orbs: orbs, voids: voids, hold: P.hold, rs: P.rs, speed: P.speed, taps: P.taps, two: P.two, heart: P.heart, count: orbs.length, max: orbs.length + P.split * 3 };
  }

  /* ---------- the simulation (shared by the game and the level checker) ---------- */
  function mkOrb(w, o, i) {
    return { id: w.nid++, x: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r, type: o.type, shield: o.shield, col: o.col, alive: true, immune: 0, immune2: 0, hit: o.shield ? [] : null, sp: 0, bs: 0, idx: i, hitT: 0 };
  }
  function makeWorld(tpl) {
    var w = { orbs: [], voids: [], blasts: [], hold: tpl.hold, rs: tpl.rs, speed: tpl.speed, nid: 1, pops: 0, steps: 0, cn: 0, heartDone: false };
    for (var i = 0; i < tpl.orbs.length; i++) w.orbs.push(mkOrb(w, tpl.orbs[i], i));
    for (i = 0; i < (tpl.voids || []).length; i++) w.voids.push(mkOrb(w, tpl.voids[i], tpl.orbs.length + i));
    return w;
  }
  function cloneOrb(o) {
    return { id: o.id, x: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r, type: o.type, shield: o.shield, col: o.col, alive: o.alive, immune: o.immune, immune2: o.immune2, hit: o.hit ? o.hit.slice() : null, sp: o.sp, bs: o.bs, idx: o.idx, hitT: 0 };
  }
  function cloneWorld(w) {
    var c = { orbs: new Array(w.orbs.length), voids: new Array(w.voids.length), blasts: new Array(w.blasts.length), hold: w.hold, rs: w.rs, speed: w.speed, nid: w.nid, pops: w.pops, steps: w.steps, cn: w.cn || 0, heartDone: w.heartDone };
    var i, b;
    for (i = 0; i < w.orbs.length; i++) c.orbs[i] = cloneOrb(w.orbs[i]);
    for (i = 0; i < w.voids.length; i++) c.voids[i] = cloneOrb(w.voids[i]);
    for (i = 0; i < w.blasts.length; i++) {
      b = w.blasts[i];
      c.blasts[i] = { id: b.id, x: b.x, y: b.y, R: b.R, g: b.g, h: b.h, s: b.s, t: b.t, kind: b.kind, col: b.col, vx: b.vx, vy: b.vy, sn: b.sn, st: b.st };
    }
    return c;
  }
  function blastR(b) {
    if (b.sn != null) return b.sn * Math.max(0, 1 - (b.t - b.st) / SNUFF_T);
    var t = b.t;
    if (t < b.g) return b.R * TA.ease(t / b.g);
    t -= b.g;
    if (t < b.h) return b.R;
    t -= b.h;
    return b.R * Math.max(0, 1 - t / b.s);
  }
  function blastDone(b) { return b.sn != null ? b.t - b.st >= SNUFF_T : b.t >= b.g + b.h + b.s; }
  function addTap(w, x, y) {
    if (!w.blasts.length) w.cn = 0; // a fresh chain
    var b = { id: w.nid++, x: x, y: y, R: TAP_R, g: 0.3, h: 1.0, s: 0.35, t: 0, kind: 'tap', col: COL.tap };
    w.blasts.push(b);
    return b;
  }
  function popOrb(w, o, src, ev) {
    o.alive = false; w.pops++; w.cn = (w.cn || 0) + 1;
    // chain momentum: blasts grow a little as the chain gets longer
    var mom = 1 + Math.min(MOMENTUM_MAX, w.cn * MOMENTUM), nb;
    if (o.type === 'comet') {
      var sp = Math.hypot(o.vx, o.vy) || 1;
      nb = { id: w.nid++, x: o.x, y: o.y, R: SPEC.comet * w.rs * mom, g: 0.1, h: 0.85, s: 0.25, t: 0, kind: 'comet', col: o.col, vx: o.vx / sp * COMET_SPEED, vy: o.vy / sp * COMET_SPEED };
    } else if (o.type === 'heart') {
      w.heartDone = true;
      nb = { id: w.nid++, x: o.x, y: o.y, R: SPEC.heart, g: 0.45, h: 1.1, s: 0.4, t: 0, kind: 'heart', col: o.col };
    } else {
      nb = { id: w.nid++, x: o.x, y: o.y, R: SPEC[o.type] * w.rs * mom, g: 0.22, h: w.hold * (o.type === 'big' ? 1.2 : 1), s: 0.3, t: 0, kind: o.type, col: o.col };
    }
    w.blasts.push(nb);
    if (o.type === 'splitter') {
      var a0 = Math.atan2(o.vy, o.vx) + 0.5;
      for (var k = 0; k < 3; k++) {
        var a = a0 + k * 2.0944, s = 190;
        w.orbs.push({ id: w.nid++, x: o.x, y: o.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: ORB_R.mini, type: 'mini', shield: 0, col: COL.mini, alive: true, immune: nb.id, immune2: src.id, hit: null, sp: s, bs: w.speed * 1.2, idx: -1, hitT: 0 });
      }
    }
    if (ev) ev.push({ k: 'pop', o: o, x: o.x, y: o.y, b: nb });
  }
  function moveOrb(o) {
    if (o.sp > 0) { // a fast mini slowing down
      var ns = Math.max(o.bs, o.sp * MINI_DECAY), k = ns / o.sp;
      o.vx *= k; o.vy *= k; o.sp = ns > o.bs ? ns : 0;
    }
    o.x += o.vx * DT; o.y += o.vy * DT;
    if (o.x < o.r) { o.x = o.r; o.vx = Math.abs(o.vx); } else if (o.x > W - o.r) { o.x = W - o.r; o.vx = -Math.abs(o.vx); }
    if (o.y < TOP + o.r) { o.y = TOP + o.r; o.vy = Math.abs(o.vy); } else if (o.y > FB - o.r) { o.y = FB - o.r; o.vy = -Math.abs(o.vy); }
  }
  function stepWorld(w, ev) {
    var orbs = w.orbs, bl = w.blasts, vs = w.voids, i, j, o, b, r;
    w.steps++;
    for (i = 0; i < orbs.length; i++) moveOrb(orbs[i]);
    for (i = 0; i < vs.length; i++) moveOrb(vs[i]);
    for (i = bl.length - 1; i >= 0; i--) {
      b = bl[i]; b.t += DT;
      if (b.vx) { // comet blasts travel and bounce
        b.x += b.vx * DT; b.y += b.vy * DT;
        if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); } else if (b.x > W) { b.x = W; b.vx = -Math.abs(b.vx); }
        if (b.y < TOP) { b.y = TOP; b.vy = Math.abs(b.vy); } else if (b.y > FB) { b.y = FB; b.vy = -Math.abs(b.vy); }
      }
      if (blastDone(b)) bl.splice(i, 1);
    }
    // dark orbs snuff out any blast that reaches them
    if (vs.length) for (i = 0; i < bl.length; i++) {
      b = bl[i];
      if (b.sn != null) continue;
      r = blastR(b);
      for (j = 0; j < vs.length; j++) {
        o = vs[j];
        var vx = o.x - b.x, vy = o.y - b.y, vr = r + o.r - 3;
        if (vr > 0 && vx * vx + vy * vy < vr * vr) { b.sn = r; b.st = b.t; if (b.vx) { b.vx = 0; b.vy = 0; } if (ev) ev.push({ k: 'snuff', o: o, x: o.x, y: o.y, b: b }); break; }
      }
    }
    var nb = bl.length, dead = false;
    for (i = 0; i < nb; i++) {
      b = bl[i];
      r = blastR(b);
      if (r < 2) continue;
      for (j = 0; j < orbs.length; j++) {
        o = orbs[j];
        if (!o.alive || o.immune === b.id || o.immune2 === b.id || (o.hit && o.hit.indexOf(b.id) >= 0)) continue;
        var dx = o.x - b.x, dy = o.y - b.y, rr = r + o.r;
        if (dx * dx + dy * dy < rr * rr) {
          if (o.shield) { o.shield--; o.immune = b.id; o.hit.push(b.id); if (ev) ev.push({ k: 'shield', o: o, x: o.x, y: o.y }); }
          else { popOrb(w, o, b, ev); dead = true; }
        }
      }
    }
    if (dead) for (i = orbs.length - 1; i >= 0; i--) if (!orbs[i].alive) orbs.splice(i, 1);
  }
  function simTap(w0, x, y) {
    var w = cloneWorld(w0), guard = 0;
    w.pops = 0;
    addTap(w, x, y);
    while (w.blasts.length && guard++ < 1500) stepWorld(w, null);
    return w;
  }
  /* promising tap points: a coarse grid plus every orb, ranked by how much sits within reach */
  function candidates(w, K) {
    var pts = [], i, j, o, p;
    for (i = 0; i < 6; i++) for (j = 0; j < 7; j++) pts.push({ x: 40 + i * 64, y: TOP + 36 + j * 72, s: 0 });
    for (i = 0; i < w.orbs.length; i++) pts.push({ x: w.orbs[i].x, y: w.orbs[i].y, s: 0 });
    var reach = TAP_R + 34, r2 = reach * reach;
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      for (j = 0; j < w.orbs.length; j++) {
        o = w.orbs[j];
        var dx = o.x - p.x, dy = o.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < r2) p.s += (o.type === 'big' ? 2.2 : o.type === 'heart' ? 3 : o.type === 'shield' ? 0.4 : 1) * (1 - Math.sqrt(d2) / reach * 0.5);
      }
      for (j = 0; j < w.voids.length; j++) {
        o = w.voids[j];
        var vx = o.x - p.x, vy = o.y - p.y;
        if (vx * vx + vy * vy < (TAP_R + 20) * (TAP_R + 20)) p.s -= 4;
      }
    }
    pts.sort(function (a, b) { return b.s - a.s; });
    var out = [];
    for (i = 0; i < pts.length && out.length < K; i++) {
      var far = true;
      for (j = 0; j < out.length; j++) if (Math.abs(out[j].x - pts[i].x) < 22 && Math.abs(out[j].y - pts[i].y) < 22) { far = false; break; }
      if (far) out.push(pts[i]);
    }
    return out;
  }
  function value(e) { return e.pops + (e.heartDone ? 1000 : 0); }
  /* best tap found from a world state; with two taps, the second is chosen after the first chain dies */
  function bestTap(w, taps, K) {
    var pts = candidates(w, K || 12), best = { pops: -1, v: -1, x: W / 2, y: H / 2, end: null, sims: 0 };
    for (var i = 0; i < pts.length; i++) {
      var e = simTap(w, pts[i].x, pts[i].y); best.sims++;
      if (value(e) > best.v) { best.v = value(e); best.pops = e.pops; best.x = pts[i].x; best.y = pts[i].y; best.end = e; }
    }
    if (taps > 1 && best.end && best.end.orbs.length) {
      var p2 = candidates(best.end, 8), b2 = 0;
      for (var k = 0; k < p2.length; k++) { var e2 = simTap(best.end, p2[k].x, p2[k].y); best.sims++; if (e2.pops > b2) b2 = e2.pops; }
      best.first = best.pops; best.pops += b2;
    }
    return best;
  }

  /* builds a level a little at a time so the game never stalls */
  function Planner(L, seed) {
    this.P = levelParams(L); this.seed = seed >>> 0; this.attempt = 0;
    this.minBest = Math.max(6, Math.ceil(this.P.count * 0.4));
    this.keep = null; this.done = null; this.sims = 0;
    this.next();
  }
  Planner.prototype.next = function () {
    var r = TA.rng((this.seed + this.attempt * 7919 + 1) >>> 0);
    this.attempt++;
    var tpl = genTemplate(this.P, r);
    this.c = { tpl: tpl, w: makeWorld(tpl), oi: 0, res: [] };
  };
  /* one unit of work is one simulated tap, so the cost per frame stays small */
  Planner.prototype.work = function (budget) {
    var P = this.P;
    while (!this.done && budget > 0) {
      var c = this.c, e;
      if (!c.pts) {
        var until = Math.round(OFFSETS[c.oi] / DT);
        while (c.w.steps < until) stepWorld(c.w, null);
        c.pts = candidates(c.w, 16); c.pi = 0; c.stage = 1; c.best = { pops: -1, v: -1, x: W / 2, y: H / 2, end: null }; c.p2 = 0; c.h2 = false;
      }
      if (c.stage === 1) {
        if (c.pi < c.pts.length) {
          e = simTap(c.w, c.pts[c.pi].x, c.pts[c.pi].y); budget--; this.sims++;
          if (value(e) > c.best.v) { c.best.v = value(e); c.best.pops = e.pops; c.best.x = c.pts[c.pi].x; c.best.y = c.pts[c.pi].y; c.best.end = e; }
          c.pi++;
          continue;
        }
        c.heartOk = !P.heart || !!(c.best.end && c.best.end.heartDone);
        if (P.taps > 1 && c.best.end && c.best.end.orbs.length) { c.pts2 = candidates(c.best.end, 8); c.pi = 0; c.b2 = 0; c.stage = 2; }
        else c.stage = 3;
        continue;
      }
      if (c.stage === 2) {
        if (c.pi < c.pts2.length) {
          e = simTap(c.best.end, c.pts2[c.pi].x, c.pts2[c.pi].y); budget--; this.sims++;
          var hv = e.heartDone ? 1000 : 0;
          if (e.pops + hv > c.b2) { c.b2 = e.pops + hv; c.h2 = !!e.heartDone; c.p2 = e.pops; }
          c.pi++;
          continue;
        }
        c.best.pops += c.p2 || 0;
        if (c.h2) c.heartOk = true;
        c.stage = 3;
      }
      // stage 3: this moment is checked
      var got = c.heartOk ? c.best.pops : -1;
      c.res.push(got);
      if (c.oi === 0) c.tpl.hint = { x: c.best.x, y: c.best.y, pops: c.best.pops };
      c.oi++; c.pts = null;
      var low = got < this.minBest;
      if (low || c.oi === OFFSETS.length) this.finish(low);
    }
    return !!this.done;
  };
  Planner.prototype.finish = function (low) {
    var c = this.c, robust = Math.min.apply(null, c.res);
    var full = !low && c.res.length === OFFSETS.length;
    if (full && (!this.keep || robust / c.tpl.max > this.keep.robust / this.keep.tpl.max)) this.keep = { tpl: c.tpl, robust: robust };
    if (full && robust >= this.minBest) return this.accept(c.tpl, robust);
    if (this.attempt >= 10 && this.keep) return this.accept(this.keep.tpl, this.keep.robust);
    if (this.attempt >= 24) { // very unlikely: fall back to whatever was checked last
      return this.accept(c.tpl, Math.max(3, robust));
    }
    this.next();
  };
  Planner.prototype.accept = function (tpl, robust) {
    tpl.robust = robust;
    tpl.target = Math.max(Math.min(3, robust), Math.min(robust - 2, Math.floor(robust * this.P.frac)));
    tpl.checks = OFFSETS.length; tpl.attempts = this.attempt;
    this.done = tpl;
  };

  /* ---------- sound ---------- */
  var lastNoteAt = -1;
  function chainFreq(i) {
    if (i < 14) return TA.note(i, 262);
    return TA.note(8 + (i - 14) % 6, 262);
  }
  function chainNote(i, type, soft) {
    var now = performance.now();
    if (now - lastNoteAt < 34) return;
    lastNoteAt = now;
    var f = chainFreq(i), v = soft ? 0.35 : 1;
    TA.tone({ f: f, d: 0.24, type: 'triangle', v: 0.17 * v });
    TA.tone({ f: f * 2, d: 0.12, type: 'sine', v: 0.06 * v, at: 0.004 });
    if (soft) return;
    TA.tone({ noise: true, f: 5200, f2: 1800, d: 0.04, v: 0.05, hp: true });
    if (i >= 14 && (i - 14) % 6 === 0) TA.tone({ f: TA.note(0, 131), d: 0.4, type: 'sine', v: 0.18 });
    if (type === 'big') TA.tone({ f: f / 4, f2: f / 8, d: 0.35, type: 'sine', v: 0.26 });
    if (type === 'gold') { TA.tone({ f: f * 1.5, d: 0.14, type: 'square', v: 0.06, at: 0.05 }); TA.tone({ f: f * 2, d: 0.18, type: 'square', v: 0.05, at: 0.1 }); }
    if (type === 'splitter') for (var k = 0; k < 3; k++) TA.tone({ f: f * [1.25, 1.5, 2][k], d: 0.06, type: 'square', v: 0.05, at: 0.03 * (k + 1) });
    if (type === 'comet') TA.tone({ noise: true, f: 700, f2: 4200, d: 0.3, v: 0.13, hp: true });
  }
  function sndTap() { TA.tone({ f: 200, f2: 55, d: 0.4, type: 'sine', v: 0.34 }); TA.tone({ noise: true, f: 500, f2: 3000, d: 0.22, v: 0.12 }); }
  function sndShield() { TA.tone({ f: 2100, f2: 1300, d: 0.09, type: 'square', v: 0.07 }); TA.tone({ noise: true, f: 4000, d: 0.06, v: 0.1, hp: true }); }
  function sndSnuff() { TA.tone({ f: 150, f2: 50, d: 0.25, type: 'sine', v: 0.2 }); TA.tone({ noise: true, f: 900, f2: 120, d: 0.2, v: 0.12 }); }
  function sndHeartHit() { TA.tone({ f: 98, f2: 82, d: 0.7, type: 'sine', v: 0.3 }); TA.tone({ f: 392, d: 0.5, type: 'triangle', v: 0.1 }); TA.tone({ f: 588, d: 0.6, type: 'triangle', v: 0.06, at: 0.05 }); }
  function sndHeartPop() { TA.sfx('boom'); [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.5, type: 'triangle', v: 0.13, at: 0.1 + i * 0.07 }); }); }
  function sndSpark() { [4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'sine', v: 0.14, at: i * 0.05 }); }); TA.tone({ noise: true, f: 6000, d: 0.12, v: 0.05, hp: true, at: 0.1 }); }
  function sndTarget() { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.3, type: 'triangle', v: 0.13, at: i * 0.05 }); }); }
  function sndPad(win) {
    var base = win ? 196 : 165;
    TA.tone({ f: base, d: 0.9, type: 'sine', v: 0.08 }); TA.tone({ f: base * 1.5, d: 0.9, type: 'sine', v: 0.05, at: 0.05 });
  }
  /* soft music: a pad on each bar and a quiet arpeggio, chords per sky */
  var MUS = { t: 0, beat: -1 };
  function music(raw) {
    MUS.t += raw;
    var b = Math.floor(MUS.t / 0.625);
    if (b === MUS.beat) return;
    MUS.beat = b;
    if (TA.isMuted && TA.isMuted()) return;
    var z = ZONES[S.zone], root = z.chords[Math.floor(b / 4) % 4], beat = b % 4;
    if (beat === 0) {
      TA.tone({ f: root * 2, d: 2.4, type: 'sine', v: 0.03 });
      TA.tone({ f: root * 3, d: 2.4, type: 'sine', v: 0.018, at: 0.02 });
      TA.tone({ f: root, d: 0.5, type: 'triangle', v: 0.05 });
    }
    if (S.phase === 'chain' || S.slow > 0.3) return;
    TA.tone({ f: root * [4, 6, 8, 6][beat], d: 0.3, type: 'triangle', v: 0.016 });
  }

  /* ---------- run state ---------- */
  var S;
  /* the first level of the next run is built on the start and game over screens, so Start is instant */
  var pre = null, booted = false, SALT = 53;
  function predictedDailySeed() { return Math.floor(TA.rng(TA.todaySeed() * 7919 + SALT)() * 4294967296) >>> 0; }
  function prepNext(g) {
    if (!pre || pre.mode !== g.mode) {
      var sd = g.mode === 'daily' ? predictedDailySeed() : Math.floor(Math.random() * 4294967296) >>> 0;
      pre = { mode: g.mode, seed: sd, planner: new Planner(1, sd + 1) };
    }
    if (!pre.planner.done) pre.planner.work(6);
  }
  function newRun(g) {
    var seed = Math.floor(g.rng() * 4294967296) >>> 0; // fixed for the day in Today's run
    if (g.mode !== 'daily' && pre && pre.mode === g.mode && pre.planner.done) seed = pre.seed;
    S = {
      L: 1, lives: 3, sparks: 0, phase: 'intro', phaseT: 0, world: null, tpl: null, planner: null, nextTpl: null,
      seedBase: seed, zone: 0, zonePrev: null, zoneFade: 1,
      tapsLeft: 1, levelPops: 0, levelPts: 0, chain: null, chainShowT: 0, levelBest: null, runBest: null, runBestL: 1,
      fullClears: 0, totalPops: 0, met: false, cleared: false, res: null, acc: 0, slow: 0, zx: W / 2, zy: H / 2,
      cross: { x: W / 2, y: (TOP + FB) / 2, vis: false, kb: false, hold: 0 }, aimDown: null, pulses: [], seen: {}, tip: null, tipT: 0,
      banner: '', sub: '', kicker: '', bannerT: 0, wantNext: false, heartAnim: [0, 0, 0], sparkAnim: [0, 0, 0], tickT: 0, replayN: 0, demoT: 1.2,
      taught: TA.store.get('tinyarcade_chain-pop_taught', false) === true, retry: false, levelsCleared: 0,
      ann: [null, null], lit: false, sparksEarned: 0, sparksUsed: 0, superGot: false, tapped: false, hintP: null, hintT: 0, btns: [], fireT: 0, overCalled: false
    };
    MUS.t = 0; MUS.beat = -1;
    var tpl;
    if (!booted) { // page load: just a field of orbs for the start screen
      booted = true;
      tpl = genTemplate(levelParams(1), TA.rng(seed + 1)); tpl.target = 8; tpl.robust = 0;
    } else if (pre && pre.seed === seed && pre.planner.done) tpl = pre.planner.done;
    else { var p = new Planner(1, seed + 1); p.work(Infinity); tpl = p.done; }
    pre = null;
    beginLevel(g, tpl, false);
    g.stat('lives', S.lives);
  }

  function levelName(L) { return L > FINAL ? 'Encore ' + (L - FINAL) : L === FINAL ? 'Final level' : 'Level ' + L; }

  function beginLevel(g, tpl, retry) {
    S.tpl = tpl; S.L = tpl.L; S.world = makeWorld(tpl); S.acc = 0;
    S.phase = 'intro'; S.phaseT = 0; S.tapsLeft = tpl.taps; S.levelPops = 0; S.levelPts = 0;
    S.chain = null; S.chainShowT = 0; S.levelBest = null; S.met = false; S.cleared = false; S.res = null;
    S.wantNext = false; S.retry = retry; S.superGot = false; S.tapped = false; S.hintP = null; S.hintT = 0; S.btns = [];
    // start building the next level now, in small slices, so it is ready when this one is won
    if (!(S.nextTpl && S.nextTpl.L === tpl.L + 1) && !(S.planner && S.planner.P.L === tpl.L + 1)) { S.nextTpl = null; S.planner = new Planner(tpl.L + 1, nextLevelSeed(tpl.L + 1)); }
    var z = zoneOf(tpl.L);
    S.kicker = '';
    if (z !== S.zone) {
      S.zonePrev = S.zone; S.zone = z; S.zoneFade = 0;
      if (g.state() === 'play') { g.sfx('whoosh'); g.fx.flash(ZONES[z].accent, 0.16); }
    }
    if (!retry && (tpl.L === ZONES[z].from || tpl.L === 1)) S.kicker = z === 3 ? 'ENCORE: THE SKY GOES ON' : 'SKY ' + (z + 1) + ' OF 3 · ' + ZONES[z].name.toUpperCase();
    S.banner = levelName(tpl.L);
    S.sub = (retry ? 'Try again: pop ' : 'Pop ') + tpl.target + (tpl.heart ? ' and the Heart' : ' to clear');
    S.bannerT = S.kicker ? 2.3 : 1.9;
    g.stat('level', tpl.L);
    // a callout for anything new this run
    S.tip = null;
    for (var i = 0; i < TIP_ORDER.length && !S.tip; i++) {
      var t = TIP_ORDER[i];
      if (S.seen[t] || (t === 'normal' && S.taught)) continue;
      var list = tpl.orbs.concat(tpl.voids || []);
      for (var j = 0; j < list.length; j++) if (list[j].type === t) { S.tip = { type: t, t: TIPS[t].t, s: TIPS[t].s }; S.seen[t] = 1; break; }
    }
    if (!S.tip && tpl.taps > 1 && !S.seen.two) { S.tip = { type: 'two', t: TIPS.two.t, s: TIPS.two.s }; S.seen.two = 1; }
    S.tipT = S.tip ? 8 : 0;
    if (g.state() === 'play') sndPad(!retry);
  }

  function nextLevelSeed(L) { return (S.seedBase + L * 104729) >>> 0; }

  /* two fixed lines under the top bar for big moments, so they never pile up */
  function announce(slot, str, col, size) { S.ann[slot] = { s: str, c: col, z: size, t: 0 }; }
  function drawAnnounce(ctx) {
    for (var i = 0; i < 2; i++) {
      var a = S.ann[i];
      if (!a) continue;
      var k = a.t < 0.12 ? 0.7 + a.t / 0.12 * 0.4 : 1.1 - Math.min(0.1, a.t - 0.12), al = C((1.5 - a.t) / 0.35, 0, 1);
      if (al <= 0) { S.ann[i] = null; continue; }
      ctx.save(); ctx.globalAlpha = al; label(ctx, a.s, W / 2, TOP + 34 + i * 34 - a.t * 8, Math.round(a.z * k), a.c); ctx.restore();
    }
  }
  function addSpark(g, x, y, why) {
    if (S.sparks >= SPARK_MAX) return false;
    S.sparks++; S.sparksEarned++; S.sparkAnim[S.sparks - 1] = 1;
    sndSpark(); g.buzz(15);
    announce(1, why + ' +1 spark', '#ffd166', 17);
    g.fx.burst(24 + (S.sparks - 1) * 26, FB + 36, '#ffd166', 14, 160, 2.2, 0.5);
    return true;
  }

  /* ---------- input actions ---------- */
  function canTap() {
    if (!S.world.orbs.length || S.world.steps * DT < READY_AT - 1e-6) return false;
    if (S.phase === 'choice') return S.tapsLeft > 0 || S.sparks > 0;
    return (S.phase === 'intro' || S.phase === 'aim' || S.phase === 'chain') && S.tapsLeft > 0;
  }
  function tap(g, x, y) {
    if (!canTap()) return false;
    x = C(x, 4, W - 4); y = C(y, TOP + 4, FB - 4);
    if (S.phase === 'choice' && S.tapsLeft <= 0) { // a bonus blast costs a spark
      S.sparkAnim[S.sparks - 1] = -1; S.sparks--; S.sparksUsed++; S.tapsLeft = 1;
      g.fx.text(x, y - 30, '-1 spark', '#ffd166', 15);
    }
    var b = addTap(S.world, x, y);
    S.tapsLeft--; S.tapped = true;
    var alive = S.phase === 'chain' && S.chain && S.world.blasts.length > 1;
    S.phase = 'chain'; S.phaseT = 0;
    // a second tap while the first chain is still going feeds the same chain
    if (!alive) S.chain = { n: 0, pts: 0, t0: S.world.steps, notes: [], gold: 0, shields: 0, splits: 0, bigs: 0, comets: 0, x: x, y: y, dur: 0 };
    S.chainShowT = 0;
    S.tipT = Math.min(S.tipT, 0.4); S.bannerT = Math.min(S.bannerT, 0.3);
    if (!S.taught) { S.taught = true; TA.store.set('tinyarcade_chain-pop_taught', true); }
    sndTap(); g.buzz(12);
    g.fx.ring(x, y, '#ffffff', TAP_R * 1.15, 0.45);
    g.fx.burst(x, y, '#ffffff', 16, 260, 2.6, 0.5);
    g.fx.shake(3, 0.15);
    S.pulses.push({ x: x, y: y, t: 0, c: '#ffffff', big: true });
    return b;
  }

  function hitBtn(x, y) {
    for (var i = 0; i < S.btns.length; i++) { var b = S.btns[i]; if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 8 && y <= b.y + b.h + 8) return b.id; }
    return null;
  }

  /* "Next" in the choice phase: any spare tap is kept as a spark */
  function bankAndNext(g) {
    if (S.phase !== 'choice') return;
    var kept = S.tapsLeft > 0 ? (addSpark(g, W / 2, FB - 70, 'Tap kept:') ? 1 : -1) : 0;
    S.tapsLeft = 0;
    g.sfx('select');
    endLevel(g, true);
    S.res.kept = kept;
  }

  function continueOn(g) {
    if (S.phase !== 'result' || S.phaseT < 0.7 || !S.res || S.res.over) return;
    if (S.res.win) {
      if (!S.nextTpl) { S.wantNext = true; return; }
      beginLevel(g, S.nextTpl, false);
    } else beginLevel(g, S.tpl, true);
    g.sfx('click');
  }
  function encore(g) {
    if (S.phase !== 'ending' || S.phaseT < 1.2) return;
    if (!S.nextTpl) { S.wantNext = true; return; }
    g.sfx('select');
    beginLevel(g, S.nextTpl, false);
  }
  function finishRun(g) {
    if (S.phase !== 'ending' || S.phaseT < 1.2 || S.overCalled) return;
    S.overCalled = true;
    var rb = S.runBest;
    g.over({
      title: 'Sky lit!',
      message: 'You beat all ' + FINAL + ' levels and lit the Heart of the sky' + (rb && rb.n ? '. Best chain: ' + rb.n + ' pops.' : '.'),
      stats: [['Levels', FINAL], ['Best chain', rb ? rb.n : 0], ['Full clears', S.fullClears]],
      delay: 300
    });
  }

  /* ---------- events from the simulation ---------- */
  function onEvents(g, ev, silent) {
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i], o = e.o;
      if (e.k === 'snuff') {
        g.fx.burst(e.x, e.y, '#9a5cff', 8, 120, 2, 0.4);
        g.fx.ring(e.x, e.y, '#6a3fbf', 30, 0.35);
        o.hitT = 0.3;
        if (!silent) sndSnuff();
        continue;
      }
      if (e.k === 'shield') {
        o.hitT = 0.25;
        if (o.type === 'heart') {
          g.fx.burst(e.x, e.y, '#ffb3cb', 18, 220, 2.6, 0.6); g.fx.ring(e.x, e.y, '#ff6b9a', 60, 0.5);
          if (!silent) { sndHeartHit(); g.fx.shake(6, 0.25); }
          continue;
        }
        if (!silent) { sndShield(); if (S.chain) S.chain.shields++; }
        g.fx.burst(e.x, e.y, '#e4f3ff', 10, 200, 2, 0.4);
        g.fx.ring(e.x, e.y, '#e4f3ff', 26, 0.3);
        continue;
      }
      // pop
      var big = o.type === 'big' || o.type === 'heart';
      g.fx.burst(e.x, e.y, o.col, big ? 22 : 9, big ? 280 : 170, big ? 3.2 : 2.4, 0.5);
      if (o.type === 'comet') g.fx.spray(e.x, e.y, '#ffd08a', 12, Math.atan2(o.vy, o.vx) + Math.PI, 0.6, 220, 0);
      if (S.pulses.length < 14) S.pulses.push({ x: e.x, y: e.y, t: 0, c: o.col, big: big });
      if (silent) continue;
      var ch = S.chain;
      if (!ch) continue;
      ch.n++; S.levelPops++; S.totalPops++;
      var gold = o.type === 'gold', pts = o.type === 'heart' ? 5000 : 10 * ch.n * (gold ? 5 : 1);
      ch.pts += pts; S.levelPts += pts;
      g.addScore(pts);
      if (gold) ch.gold++;
      if (o.type === 'splitter') ch.splits++;
      if (o.type === 'big') ch.bigs++;
      if (o.type === 'comet') ch.comets++;
      if (ch.notes.length < 120) ch.notes.push({ t: (S.world.steps - ch.t0) * DT, i: ch.n - 1, c: o.col });
      chainNote(ch.n - 1, o.type, false);
      if (o.type === 'heart') {
        sndHeartPop(); g.fx.flash('#ffd6e4', 0.5); g.fx.shake(16, 0.6); g.fx.hitstop(0.08); g.buzz([40, 30, 60]);
        g.fx.text(e.x, e.y - 20, 'HEART +5000', '#ffd166', 26);
        for (var q = 0; q < 3; q++) g.fx.ring(e.x, e.y, ['#ff6b9a', '#ffd166', '#7df9ff'][q], 120 + q * 70, 0.6 + q * 0.2);
      } else if (ch.n < 25 || gold || ch.n % 3 === 0) g.fx.text(e.x, e.y - 12, '+' + pts, gold ? '#ffd166' : '#ffffff', gold ? 17 : 12 + Math.min(6, ch.n * 0.2));
      g.fx.shake(Math.min(9, 1.2 + ch.n * 0.16), 0.16);
      if (gold) { g.fx.hitstop(0.025); g.fx.ring(e.x, e.y, '#ffd166', 50, 0.4); }
      if (o.type === 'big') g.fx.shake(Math.min(11, 5 + ch.n * 0.16), 0.25);
      S.chainShowT = 0; S.counterPulse = 1;
      if (MILESTONES[ch.n] || (ch.n > 60 && ch.n % 10 === 0)) {
        announce(0, MILESTONES[ch.n] || 'Legendary!', '#ffe27a', 26);
        g.sfx('combo', Math.min(13, ch.n / 5)); g.buzz(10);
      }
      if (!S.superGot && ch.n >= superAt()) { S.superGot = true; addSpark(g, W / 2, TOP + 150, 'Super chain!'); }
      if (!S.met && targetMet()) {
        S.met = true; S.metT = 1.2;
        sndTarget(); g.fx.flash('#ffd166', 0.18); g.buzz(25);
        announce(0, 'Target met!', '#ffd166', 28);
      }
      if (!S.cleared && S.world.orbs.length === 0) {
        S.cleared = true;
        g.fx.flash('#ffffff', 0.4); g.fx.shake(14, 0.5); g.sfx('win'); g.buzz(40);
        g.fx.text(W / 2, (TOP + FB) / 2 + 6, 'FULL CLEAR', '#ffffff', 34);
      }
    }
  }
  /* one chain this long earns a spark: the reward for waiting for the right moment */
  function superAt() { return Math.max(18, Math.ceil(S.tpl.target + 0.7 * (S.tpl.max - S.tpl.target))); }
  function targetMet() { return S.levelPops >= S.tpl.target && (!S.tpl.heart || S.world.heartDone); }
  function heartAlive() { for (var i = 0; i < S.world.orbs.length; i++) if (S.world.orbs[i].type === 'heart') return true; return false; }

  /* ---------- level end ---------- */
  function endLevel(g, win) {
    var tpl = S.tpl, full = S.world.orbs.length === 0;
    var bonus = 0, clearBonus = 0, heart = false, spark = false, endBonus = 0;
    if (win) { bonus = 100 * tpl.L; S.levelsCleared++; }
    if (win && full) {
      clearBonus = 1000 + 250 * tpl.L + S.levelPts; S.fullClears++;
      if (S.lives < 3) { S.lives++; heart = true; S.heartAnim[S.lives - 1] = 1; g.stat('lives', S.lives); }
      else spark = addSpark(g, W / 2, (TOP + FB) / 2 + 40, 'Full clear:');
    }
    var ending = win && tpl.L === FINAL;
    if (ending) { endBonus = 5000 + 1000 * S.lives + 500 * S.sparks; S.lit = true; }
    g.addScore(bonus + clearBonus + endBonus);
    var lb = S.levelBest;
    S.res = { win: win, full: full, bonus: bonus, clearBonus: clearBonus, endBonus: endBonus, heart: heart, spark: spark, pops: S.levelPops, target: tpl.target, pts: S.levelPts + bonus + clearBonus, best: lb, short: Math.max(0, tpl.target - S.levelPops), heartMiss: tpl.heart && !S.world.heartDone, over: false };
    S.phase = ending ? 'ending' : 'result'; S.phaseT = 0; S.replayN = 0; S.fireT = 0;
    g.timeScale = 1;
    if (ending) {
      g.sfx('win'); g.fx.flash('#ffffff', 0.5); g.buzz([40, 40, 80]);
      [0, 4, 7, 12, 16].forEach(function (s, i) { TA.tone({ f: TA.note(s, 262), d: 0.9, type: 'triangle', v: 0.12, at: 0.35 + i * 0.12 }); });
    } else if (win) {
      g.sfx(full ? 'power' : 'coin', 4);
    } else {
      S.lives--; g.stat('lives', S.lives);
      S.heartAnim[S.lives] = -1;
      g.sfx('hurt'); g.fx.flash('#ff2e5b', 0.3); g.fx.shake(8, 0.3); g.buzz([30, 30, 50]);
      g.fx.burst(20 + S.lives * 24, 21, '#ff4f7b', 22, 200, 2.6, 0.7);
      if (S.lives <= 0) S.res.over = true;
    }
  }

  function finishChain() {
    var ch = S.chain;
    if (!ch) return;
    ch.dur = (S.world.steps - ch.t0) * DT;
    if (!S.levelBest || ch.n > S.levelBest.n) S.levelBest = ch;
    if (!S.runBest || ch.n > S.runBest.n) { S.runBest = ch; S.runBestL = S.L; }
  }

  /* what happens when a chain has died out */
  function afterChain(g) {
    finishChain();
    var met = targetMet(), left = S.world.orbs.length, need = S.tpl.target - S.levelPops;
    if (!met) {
      var impossible = left < need || (S.tpl.heart && !S.world.heartDone && !heartAlive());
      if (!impossible && S.tapsLeft > 0) {
        setAim(g, 'One more tap', need > 0 ? need + ' more to go' : 'Now pop the Heart');
      } else if (!impossible && S.sparks > 0) {
        S.sparkAnim[S.sparks - 1] = -1; S.sparks--; S.sparksUsed++; S.tapsLeft = 1;
        setAim(g, 'Spark used!', 'One more tap: ' + (need > 0 ? need + ' to go' : 'pop the Heart'));
        sndSpark(); g.fx.flash('#ffd166', 0.15);
      } else endLevel(g, false);
    } else if (!left) endLevel(g, true);
    else if (S.tapsLeft > 0 || S.sparks > 0) {
      S.phase = 'choice'; S.phaseT = 0; g.sfx('select');
    } else endLevel(g, true);
  }
  function setAim(g, banner, sub) {
    S.phase = 'aim'; S.phaseT = 0;
    S.banner = banner; S.sub = sub; S.kicker = ''; S.bannerT = 1.5;
    g.sfx('select');
  }

  function describe(ch) {
    if (!ch || !ch.n) return 'No pops that time.';
    var bits = [];
    if (ch.gold) bits.push(ch.gold + ' gold');
    if (ch.bigs) bits.push(ch.bigs + ' big');
    if (ch.comets) bits.push(ch.comets + ' comet' + (ch.comets > 1 ? 's' : ''));
    if (ch.splits) bits.push(ch.splits + ' split');
    if (ch.shields) bits.push(ch.shields + ' shield' + (ch.shields > 1 ? 's' : '') + ' broken');
    var s = 'Best chain: ' + ch.n + ' pop' + (ch.n > 1 ? 's' : '') + ' in ' + ch.dur.toFixed(1) + ' s';
    return bits.length ? s + ', ' + bits.slice(0, 2).join(', ') : s;
  }

  /* ---------- update ---------- */
  function advanceWorld(g, dt, silent) {
    S.acc += dt;
    var ev = [], n = 0;
    while (S.acc >= DT && n < 8) { stepWorld(S.world, ev); S.acc -= DT; n++; }
    if (n >= 8) S.acc = 0;
    if (ev.length) onEvents(g, ev, silent);
    var i, w = S.world;
    for (i = 0; i < w.orbs.length; i++) if (w.orbs[i].hitT > 0) w.orbs[i].hitT -= dt;
    for (i = 0; i < w.voids.length; i++) if (w.voids[i].hitT > 0) w.voids[i].hitT -= dt;
  }

  function update(g, dt, raw) {
    bgT += raw;
    S.phaseT += raw;
    if (S.zoneFade < 1) S.zoneFade = Math.min(1, S.zoneFade + raw / 1.4);
    if (S.bannerT > 0) S.bannerT -= raw;
    if (S.tipT > 0) S.tipT -= raw * (S.phase === 'result' ? 4 : S.phase === 'chain' ? 2 : 1);
    if (S.metT > 0) S.metT -= raw;
    if (S.counterPulse > 0) S.counterPulse = Math.max(0, S.counterPulse - raw * 5);
    for (var h = 0; h < 3; h++) {
      if (S.heartAnim[h]) S.heartAnim[h] = S.heartAnim[h] > 0 ? Math.max(0, S.heartAnim[h] - raw * 1.5) : Math.min(0, S.heartAnim[h] + raw * 1.5);
      if (S.sparkAnim[h]) S.sparkAnim[h] = S.sparkAnim[h] > 0 ? Math.max(0, S.sparkAnim[h] - raw * 1.5) : Math.min(0, S.sparkAnim[h] + raw * 1.5);
    }
    for (var i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += raw; if (S.pulses[i].t > 0.9) S.pulses.splice(i, 1); }
    music(raw);
    for (var an = 0; an < 2; an++) if (S.ann[an]) S.ann[an].t += raw;

    // keyboard crosshair
    var k = g.keys, ax = 0, ay = 0;
    if (k.ArrowLeft || k.KeyA) ax -= 1; if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1; if (k.ArrowDown || k.KeyS) ay += 1;
    if (ax || ay) {
      S.cross.hold += raw;
      var sp = 200 + Math.min(260, S.cross.hold * 320), al = Math.hypot(ax, ay);
      S.cross.x = C(S.cross.x + ax / al * sp * raw, 4, W - 4); S.cross.y = C(S.cross.y + ay / al * sp * raw, TOP + 4, FB - 4);
      S.cross.vis = true; S.cross.kb = true;
    } else S.cross.hold = 0;

    // slow motion for the last few pops before the target
    var want = 1;
    if (S.phase === 'chain' && S.chain && S.world.blasts.length) {
      var left = S.tpl.target - S.levelPops;
      if (left > 0 && left <= 3 && S.tapsLeft === 0 && S.sparks === 0) want = 0.32;
      if (S.metT > 0.85) want = 0.4;
    }
    S.slow = TA.lerp(S.slow, want < 1 ? 1 : 0, 1 - Math.exp(-(want < 1 ? 10 : 4) * raw));
    g.timeScale = TA.lerp(1, 0.32, S.slow);
    if (S.slow > 0.5) { S.tickT -= raw; if (S.tickT <= 0) { S.tickT = 0.32; g.sfx('tick'); } }

    if (S.planner && !S.nextTpl) { if (S.planner.work(S.phase === 'result' || S.phase === 'ending' ? 4 : S.phase === 'chain' ? 1 : 2)) { S.nextTpl = S.planner.done; S.planner = null; } }
    if (S.phase === 'ending') {
      advanceWorld(g, dt, true);
      S.fireT -= raw;
      if (S.fireT <= 0) { // fireworks over the lit sky
        S.fireT = 0.3 + Math.random() * 0.25;
        var fx = 40 + Math.random() * (W - 80), fy = TOP + 30 + Math.random() * 100, cols = ['#ffd166', '#f472b6', '#7df9ff', '#a3e635', '#b39bff'];
        g.fx.burst(fx, fy, cols[Math.floor(Math.random() * cols.length)], 26, 240, 2.6, 0.9); g.fx.ring(fx, fy, '#ffffff', 50, 0.4);
        chainNote(Math.floor(Math.random() * 10), 'normal', true);
      }
      if (S.wantNext && S.nextTpl) { S.wantNext = false; encore(g); }
      return;
    }
    if (S.phase === 'result') {
      advanceWorld(g, dt, true);
      if (S.res.over) {
        if (S.phaseT > 1.7 && !S.overCalled) {
          S.overCalled = true;
          var rb = S.runBest, where = S.L > FINAL ? 'Encore ' + (S.L - FINAL) : 'level ' + S.L + ' of ' + FINAL;
          g.over({
            title: S.lit ? 'Encore over' : 'Out of lives',
            message: (S.lit ? 'You lit the sky, then reached ' + where + '.' : 'You reached ' + where + '.') + (rb && rb.n ? ' Best chain: ' + rb.n + ' pops.' : ''),
            stats: [['Level', S.L], ['Best chain', rb ? rb.n : 0], ['Full clears', S.fullClears]],
            delay: 500
          });
        }
      } else if (S.phaseT > 0.7 && (S.wantNext || S.phaseT > 6)) {
        if (!S.res.win || S.nextTpl) { S.phaseT = Math.max(S.phaseT, 0.7); continueOn(g); }
      }
      replaySound();
      return;
    }

    advanceWorld(g, dt, false);
    if (S.phase === 'intro' && S.world.steps * DT >= READY_AT) { S.phase = 'aim'; S.phaseT = 0; }
    // first level, nothing tapped yet: after a few seconds, show a good spot
    if (S.L === 1 && !S.tapped && S.phase === 'aim' && S.phaseT > 3.5) {
      S.hintT -= raw;
      if (S.hintT <= 0) { S.hintT = 0.6; var hp = candidates(S.world, 1)[0]; if (hp) S.hintP = S.hintP ? { x: TA.lerp(S.hintP.x, hp.x, 0.5), y: TA.lerp(S.hintP.y, hp.y, 0.5) } : { x: hp.x, y: hp.y }; }
    } else S.hintP = null;

    if (S.phase === 'chain') {
      // smooth camera focus on the live blasts
      var bl = S.world.blasts, mx = 0, my = 0;
      for (var b = 0; b < bl.length; b++) { mx += bl[b].x; my += bl[b].y; }
      if (bl.length) { mx /= bl.length; my /= bl.length; S.zx = TA.lerp(S.zx, mx, 1 - Math.exp(-3 * raw)); S.zy = TA.lerp(S.zy, my, 1 - Math.exp(-3 * raw)); }
      if (!bl.length) afterChain(g);
    }
    S.chainShowT += raw;
  }

  function replaySound() {
    var lb = S.res && S.res.best;
    if (!lb || lb.notes.length < 6) return;
    var n = Math.floor(lb.notes.length * C((S.phaseT - 0.5) / 1.3, 0, 1));
    while (S.replayN < n) { var nt = lb.notes[S.replayN]; if (S.replayN % 2 === 0) chainNote(nt.i, 'normal', true); S.replayN++; }
  }

  function idle(g, dt) {
    if (!S || !S.world) return;
    bgT += dt;
    prepNext(g);
    S.phaseT += dt;
    if (S.zoneFade < 1) S.zoneFade = Math.min(1, S.zoneFade + dt / 1.4);
    for (var i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += dt; if (S.pulses[i].t > 0.9) S.pulses.splice(i, 1); }
    advanceWorld(g, dt * 0.7, true);
    if (g.state() === 'ready') {
      // attract mode: silent demo chains behind the start card
      S.demoT -= dt;
      if (S.demoT <= 0 && !S.world.blasts.length) {
        if (S.world.orbs.length < 6) S.world = makeWorld(S.tpl);
        var p = candidates(S.world, 1)[0];
        if (p) addTap(S.world, p.x, p.y);
        S.demoT = 3.2;
      }
    }
  }

  /* ---------- draw ---------- */
  function drawOrbGlow(ctx, o, k) {
    var r = o.r * k;
    if (r > 0.3) glow(ctx, o.x, o.y, r * (o.type === 'heart' ? 4.4 : 3.6), o.col, o.type === 'gold' || o.type === 'heart' ? 0.9 : 0.6);
  }
  /* little faces: eyes that blink and follow your finger, a worried mouth while a chain runs */
  function drawFace(ctx, x, y, r, id, t, look, worried) {
    var ex = r * 0.36, ey = -r * 0.06, er = r * 0.27, pr = r * 0.15, dx = 0, dy = 0;
    if (look) { var lx = look.x - x, ly = look.y - y, d = Math.hypot(lx, ly) || 1; dx = lx / d * er * 0.42; dy = ly / d * er * 0.42; }
    var blink = ((t * 0.29 + id * 0.6180339) % 1) < 0.03;
    ctx.fillStyle = 'rgba(8,10,30,0.85)';
    if (blink) {
      ctx.fillRect(x - ex - er, y + ey - 0.6, er * 2, 1.3); ctx.fillRect(x + ex - er, y + ey - 0.6, er * 2, 1.3);
    } else {
      var we = worried ? er * 1.18 : er;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - ex, y + ey, we, 0, 6.283); ctx.arc(x + ex, y + ey, we, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#0a0c22';
      ctx.beginPath(); ctx.arc(x - ex + dx, y + ey + dy, pr, 0, 6.283); ctx.arc(x + ex + dx, y + ey + dy, pr, 0, 6.283); ctx.fill();
    }
    if (r < 9) return;
    ctx.strokeStyle = 'rgba(8,10,30,0.7)'; ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    if (worried) ctx.arc(x, y + r * 0.42, r * 0.12, 0, 6.283);
    else ctx.arc(x, y + r * 0.24, r * 0.2, 0.35, Math.PI - 0.35);
    ctx.stroke();
  }
  function drawOrb(ctx, o, t, k, look, worried) {
    var r = o.r * k, x = o.x, y = o.y;
    if (r <= 0.3) return;
    if (o.type === 'void') { drawVoid(ctx, o, t, r); return; }
    if (o.type === 'heart') { drawHeart(ctx, o, t, r, look); return; }
    if (o.type === 'comet') { // a short tail behind it
      var sp = Math.hypot(o.vx, o.vy) || 1, tx = -o.vx / sp, ty = -o.vy / sp;
      var gr = ctx.createLinearGradient(x, y, x + tx * r * 4, y + ty * r * 4);
      gr.addColorStop(0, 'rgba(255,190,110,0.8)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(x - ty * r * 0.8, y + tx * r * 0.8); ctx.lineTo(x + tx * r * 4.2, y + ty * r * 4.2); ctx.lineTo(x + ty * r * 0.8, y - tx * r * 0.8); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = o.hitT > 0 ? '#ffffff' : o.col;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(x - r * 0.34, y - r * 0.42, r * 0.26, 0, 6.283); ctx.fill();
    if (o.type === 'big') {
      ctx.strokeStyle = 'rgba(255,190,225,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r + 4 + Math.sin(t * 4 + o.id) * 1.2, 0, 6.283); ctx.stroke();
    } else if (o.type === 'splitter') {
      ctx.fillStyle = '#a6ffd6';
      for (var s = 0; s < 3; s++) { var a = t * 3 + o.id + s * 2.094; ctx.beginPath(); ctx.arc(x + Math.cos(a) * (r + 3.5), y + Math.sin(a) * (r + 3.5), 2.2, 0, 6.283); ctx.fill(); }
    } else if (o.type === 'shield' && o.shield) {
      ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (var q = 0; q < 6; q++) { var a2 = t * 1.2 + o.id + q * 1.0472, px = x + Math.cos(a2) * (r + 5), py = y + Math.sin(a2) * (r + 5); if (q) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.closePath(); ctx.stroke();
    } else if (o.type === 'gold') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5 + o.id);
      ctx.fillStyle = 'rgba(255,248,220,0.9)';
      ctx.beginPath();
      for (var p = 0; p < 8; p++) { var rr = p % 2 ? r * 1.15 : r * 1.9, a3 = p * 0.7854; if (p) ctx.lineTo(Math.cos(a3) * rr, Math.sin(a3) * rr); else ctx.moveTo(rr, 0); }
      ctx.closePath(); ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1;
      ctx.restore();
    }
    if (o.type !== 'mini') drawFace(ctx, x, y, r, o.id, t, look, worried);
  }
  function drawVoid(ctx, o, t, r) {
    var x = o.x, y = o.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(154,92,255,0.35)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]); ctx.lineDashOffset = t * 8;
    ctx.beginPath(); ctx.arc(x, y, r + 9, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = o.hitT > 0 ? '#5a2f9a' : '#140a26';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#9a5cff'; ctx.lineWidth = 2; ctx.stroke();
    for (var s = 0; s < 3; s++) { // a slow swirl inside
      var a = -t * 1.6 + s * 2.094;
      ctx.strokeStyle = 'rgba(154,92,255,0.45)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, y, r * 0.62, a, a + 1.2); ctx.stroke();
    }
    ctx.fillStyle = '#ff5cd6';
    ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.1, r * 0.2, r * 0.08, 0.35, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * 0.35, y - r * 0.1, r * 0.2, r * 0.08, -0.35, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawHeart(ctx, o, t, r, look) {
    var x = o.x, y = o.y, beat = 1 + Math.max(0, Math.sin(t * 5)) * 0.06;
    for (var q = 0; q < o.shield; q++) { // one ring per hit still needed
      var a0 = t * (q ? -1 : 1.3);
      ctx.strokeStyle = q ? 'rgba(255,209,102,0.7)' : 'rgba(255,179,203,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r + 7 + q * 7, a0, a0 + 5.2); ctx.stroke();
    }
    ctx.fillStyle = o.hitT > 0 ? '#ffffff' : o.col;
    ctx.beginPath(); ctx.arc(x, y, r * beat, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.42, r * 0.24, 0, 6.283); ctx.fill();
    lifeHeart(ctx, x, y + r * 0.42, r * 0.05 * beat, 'rgba(255,240,246,0.85)');
    drawFace(ctx, x, y - r * 0.14, r * 0.85, o.id, t, look, false);
  }

  function blastFade(b) { if (b.sn != null) return Math.max(0, 1 - (b.t - b.st) / SNUFF_T); return b.t > b.g + b.h ? 1 - (b.t - b.g - b.h) / b.s : 1; }
  function drawBlastFill(ctx, b) {
    var r = blastR(b);
    if (r < 1) return;
    ctx.globalAlpha = 0.13 * blastFade(b);
    ctx.fillStyle = b.col;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function drawBlast(ctx, b) {
    var r = blastR(b);
    if (r < 1) return;
    var fade = blastFade(b), fresh = C(1 - b.t / 0.3, 0, 1);
    if (b.vx || b.vy) { // a comet's streak
      ctx.globalAlpha = 0.45 * fade; ctx.strokeStyle = '#ffd08a'; ctx.lineWidth = r * 0.9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.12, b.y - b.vy * 0.12); ctx.stroke(); ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = 0.75 * fade;
    ctx.strokeStyle = b.sn != null ? '#9a5cff' : b.col; ctx.lineWidth = b.kind === 'tap' ? 3 : 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.stroke();
    ctx.globalAlpha = 0.25 * fade; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(0, r - 4), 0, 6.283); ctx.stroke();
    if (fresh > 0) glow(ctx, b.x, b.y, r * 0.9, '#ffffff', fresh * 0.7);
    ctx.globalAlpha = 1;
  }

  function label(ctx, str, x, y, size, col) {
    ctx.font = '800 ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5,6,15,0.85)'; ctx.strokeText(str, x, y);
    ctx.fillStyle = col; ctx.fillText(str, x, y);
  }

  /* the aim ring: what your blast will reach, and a count of orbs inside it right now */
  function drawReticle(ctx, g, x, y) {
    var t = g.t + S.phaseT, pulse = 1 + Math.sin(t * 6) * 0.03, w = S.world, n = 0, bad = false, i, o;
    y = C(y, TOP + 4, FB - 4);
    ctx.save();
    for (i = 0; i < w.orbs.length; i++) {
      o = w.orbs[i];
      var dx = o.x - x, dy = o.y - y, rr = TAP_R + o.r;
      if (dx * dx + dy * dy < rr * rr) { n++; ctx.globalAlpha = 0.85; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 3.5, 0, 6.283); ctx.stroke(); }
    }
    for (i = 0; i < w.voids.length; i++) {
      o = w.voids[i];
      var vx = o.x - x, vy = o.y - y, vr = TAP_R + o.r;
      if (vx * vx + vy * vy < vr * vr) { bad = true; ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ff5c8a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 5, 0, 6.283); ctx.stroke(); }
    }
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = bad ? '#ff8fb0' : '#ffffff'; ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.arc(x, y, TAP_R * pulse, 0, 6.283); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x - 3, y); ctx.moveTo(x + 3, y); ctx.lineTo(x + 9, y); ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 3); ctx.moveTo(x, y + 3); ctx.lineTo(x, y + 9); ctx.stroke();
    var ly = y - TAP_R - 14 < TOP + 10 ? y + TAP_R + 14 : y - TAP_R - 14;
    ctx.globalAlpha = 1;
    label(ctx, n + (n === 1 ? ' orb' : ' orbs') + (bad ? ' · dark orb!' : ''), x, ly, 13, bad ? '#ff8fb0' : '#ffffff');
    ctx.restore();
  }

  function lookPoint() {
    if (S.aimDown) return S.aimDown;
    if (S.cross.vis) return S.cross;
    var bl = S.world.blasts;
    if (bl.length) return bl[bl.length - 1];
    return null;
  }

  function draw(g, ctx) {
    ctx.save(); // balanced by the restore at the start of drawTop (camera zoom)
    drawSky(ctx);
    if (!S || !S.world) return;
    drawCounter(g, ctx);
    var z = 1 + 0.06 * S.slow;
    if (z > 1.001) { ctx.translate(S.zx, S.zy); ctx.scale(z, z); ctx.translate(-S.zx, -S.zy); }
    var i, w = S.world;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.pulses.length; i++) {
      var pu = S.pulses[i], k = pu.t / 0.9;
      ctx.globalAlpha = 0.22 * (1 - k); ctx.strokeStyle = pu.c; ctx.lineWidth = pu.big ? 4 : 1.5;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, (pu.big ? 240 : 120) * TA.ease(k), 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < w.blasts.length; i++) drawBlastFill(ctx, w.blasts[i]);
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < w.blasts.length; i++) drawBlast(ctx, w.blasts[i]);
    var age = w.steps * DT, clock = (g.state() === 'play' ? g.t : S.phaseT), o;
    function sk(o) { return o.idx >= 0 ? TA.ease((age - (o.idx % 12) * 0.025) / 0.35) : 1; }
    for (i = 0; i < w.orbs.length; i++) drawOrbGlow(ctx, w.orbs[i], sk(w.orbs[i]));
    ctx.restore();
    var look = g.state() === 'play' ? lookPoint() : null, worried = S.phase === 'chain' && w.blasts.length > 0;
    for (i = 0; i < w.voids.length; i++) drawOrb(ctx, w.voids[i], clock, sk(w.voids[i]), null, false);
    for (i = 0; i < w.orbs.length; i++) { o = w.orbs[i]; drawOrb(ctx, o, clock, sk(o), look, worried); }
    if (S.hintP && !S.aimDown) {
      var hp = 0.5 + 0.5 * Math.sin(g.t * 5);
      ctx.save(); ctx.globalAlpha = 0.35 + 0.35 * hp; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(S.hintP.x, S.hintP.y, TAP_R * (0.9 + 0.1 * hp), 0, 6.283); ctx.stroke();
      ctx.restore();
      label(ctx, 'Try here', S.hintP.x, C(S.hintP.y, TOP + 20, FB - 20), 14, '#ffd166');
    }
    if (g.state() === 'play' && canTap()) {
      if (S.aimDown) drawReticle(ctx, g, S.aimDown.x, S.aimDown.y);
      else if (S.cross.vis) drawReticle(ctx, g, S.cross.x, S.cross.y);
    }
  }

  function lifeHeart(ctx, x, y, s, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y + 6 * s); ctx.bezierCurveTo(x - 10 * s, y - 2 * s, x - 5 * s, y - 10 * s, x, y - 4 * s); ctx.bezierCurveTo(x + 5 * s, y - 10 * s, x + 10 * s, y - 2 * s, x, y + 6 * s); ctx.fill();
  }
  function diamond(ctx, x, y, s, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.72, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.72, y); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }
  }

  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function drawHud(g, ctx) {
    var tpl = S.tpl, z = ZONES[S.zone];
    var gr = ctx.createLinearGradient(0, 0, 0, TOP);
    gr.addColorStop(0, 'rgba(10,12,34,0.96)'); gr.addColorStop(1, 'rgba(8,10,28,0.88)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = z.accent; ctx.globalAlpha = 0.3; ctx.fillRect(0, TOP - 1, W, 1); ctx.globalAlpha = 1;
    // lives
    for (var i = 0; i < 3; i++) {
      var on = i < S.lives, a = S.heartAnim[i], s = 1 + (a > 0 ? a * 0.6 : 0);
      if (on && S.lives === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(g.t * 5));
      lifeHeart(ctx, 20 + i * 24, 21, s, on ? '#ff4f7b' : 'rgba(255,255,255,0.15)');
      ctx.globalAlpha = 1;
    }
    TA.text(ctx, (tpl.L > FINAL ? 'ENCORE ' + (tpl.L - FINAL) : 'LEVEL ' + tpl.L + ' / ' + FINAL), W / 2, 20, 14, '#ffffff', 'center', '800');
    // taps left this level
    TA.text(ctx, 'TAP', W - 18 - tpl.taps * 18, 20, 10, '#8f9ac6', 'right', '800');
    for (var tp = 0; tp < tpl.taps; tp++) {
      var cx = W - 18 - tp * 18, live = tp < S.tapsLeft;
      if (live) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, 20, 16, '#ffffff', 0.5); ctx.restore(); }
      ctx.strokeStyle = live ? '#ffffff' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, 20, 6, 0, 6.283); ctx.stroke();
      if (live) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, 20, 2.5, 0, 6.283); ctx.fill(); }
    }
    // progress toward the target, out of every orb that can pop
    var bx = 16, by = 38, bw = W - 32, bh = 16, max = tpl.max, f = C(S.levelPops / max, 0, 1), tx = bx + bw * tpl.target / max;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, bh, 8); ctx.fill();
    if (f > 0) {
      var fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (S.met) { fg.addColorStop(0, '#ffb347'); fg.addColorStop(1, '#ffe27a'); } else { fg.addColorStop(0, '#5ab8ff'); fg.addColorStop(1, '#7df9ff'); }
      ctx.fillStyle = fg; TA.rrect(ctx, bx, by, Math.max(bh, bw * f), bh, 8); ctx.fill();
    }
    ctx.fillStyle = S.met ? '#ffe27a' : '#ffffff';
    ctx.fillRect(tx - 1.5, by - 5, 3, 6); ctx.fillRect(tx - 1.5, by + bh - 1, 3, 6);
    var txt = S.met ? (S.levelPops >= max ? 'Everything popped!' : S.levelPops + ' popped, target met') : S.levelPops + ' of ' + tpl.target + ' to pop' + (tpl.heart ? (S.world.heartDone ? ', Heart lit' : ' + the Heart') : '');
    label(ctx, txt, W / 2, by + bh / 2 + 0.5, 11, '#ffffff');
  }

  /* bottom strip: your sparks on the left, the Next button when there is a choice */
  function drawBand(g, ctx) {
    var gr = ctx.createLinearGradient(0, FB, 0, H);
    gr.addColorStop(0, 'rgba(8,10,28,0.9)'); gr.addColorStop(1, 'rgba(10,12,34,0.98)');
    ctx.fillStyle = gr; ctx.fillRect(0, FB, W, BAND);
    ctx.fillStyle = 'rgba(255,209,102,0.22)'; ctx.fillRect(0, FB, W, 1);
    TA.text(ctx, 'SPARKS', 14, FB + 15, 10, '#c9b27a', 'left', '800');
    for (var i = 0; i < SPARK_MAX; i++) {
      var on = i < S.sparks, a = S.sparkAnim[i], s = 9 * (1 + (a > 0 ? a * 0.7 : 0)), x = 22 + i * 26, y = FB + 36;
      if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 18, '#ffd166', 0.55); ctx.restore(); }
      diamond(ctx, x, y, s, on ? '#ffd166' : null, on ? '#fff3c4' : 'rgba(255,255,255,0.22)');
    }
    S.btns = [];
    if (g.state() !== 'play') return;
    var bx = 104, by = FB + 9, bw = W - bx - 12, bh = 38;
    if (S.phase === 'choice') {
      var pulse = 0.5 + 0.5 * Math.sin(S.phaseT * 5);
      var bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      bg.addColorStop(0, '#4d8dff'); bg.addColorStop(1, '#35d9f2');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx + bw / 2, by + bh / 2, bw * 0.6, '#35d9f2', 0.18 + 0.14 * pulse); ctx.restore();
      ctx.fillStyle = bg; TA.rrect(ctx, bx, by, bw, bh, 19); ctx.fill();
      TA.text(ctx, S.tapsLeft > 0 && S.sparks < SPARK_MAX ? 'Keep tap as spark · Next ▶' : 'Next level ▶', bx + bw / 2, by + bh / 2 + 1, 15, '#06102a', 'center', '900');
      S.btns.push({ id: 'next', x: bx, y: by, w: bw, h: bh });
    } else {
      var msg = '';
      if (S.phase === 'aim' || S.phase === 'intro') msg = S.tapsLeft > 1 ? '2 taps this level' : S.L === 1 && !S.tapped ? 'Tap where the orbs crowd together' : 'Pick your moment, then tap';
      else if (S.phase === 'chain') msg = S.tapsLeft > 0 ? 'Tap again any time' : '';
      if (msg) TA.text(ctx, msg, bx + bw / 2, by + bh / 2, 13, '#aab4dc', 'center', '700');
    }
  }

  function counterColor(n) { return n >= 40 ? '#ff7ad9' : n >= 25 ? '#ffd166' : n >= 12 ? '#7df9ff' : '#ffffff'; }

  /* the chain counter: a big number behind the action that grows with the chain */
  function drawCounter(g, ctx) {
    var ch = S.chain;
    if (!ch || ch.n < 2 || g.state() !== 'play') return;
    var a = S.phase === 'chain' ? 1 : C(1 - (S.chainShowT - 0.5) / 0.6, 0, 1);
    if (S.phase === 'result' || S.phase === 'ending') a = 0;
    if (a <= 0) return;
    var p = S.counterPulse || 0, size = Math.round((70 + Math.min(120, ch.n * 2.4)) * (1 + 0.12 * p));
    var y = TOP + (FB - TOP) * 0.48, col = counterColor(ch.n);
    ctx.save();
    ctx.font = '900 ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = (0.2 + 0.14 * p) * a;
    ctx.fillStyle = col; ctx.fillText(String(ch.n), W / 2, y);
    ctx.globalAlpha = 0.35 * a;
    TA.text(ctx, 'CHAIN', W / 2, y + size * 0.5 + 8, 14, col, 'center', '800');
    ctx.restore();
  }

  function wrap(ctx, str, maxW, size, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    return lines;
  }

  /* the callout for something new: a card under the top bar with a line to one real example */
  function drawTip(g, ctx) {
    if (!S.tip || S.tipT <= 0 || S.phase === 'result' || S.phase === 'ending') return;
    var a = C(S.tipT / 0.4, 0, 1) * C(S.phaseT * 3 + (S.phase === 'intro' ? 0 : 1), 0, 1);
    if (S.aimDown || (S.cross.vis && S.cross.y < TOP + 150)) a *= 0.2; // out of the way while aiming
    if (a <= 0.01) return;
    var lines = wrap(ctx, S.tip.s, 268, 13, '700'), h = 34 + lines.length * 17, y = TOP + 10;
    var type = S.tip.type === 'two' ? 'normal' : S.tip.type;
    var target = null, list = S.world.orbs.concat(S.world.voids), best = 1e9;
    if (S.tip.type !== 'two' && S.tip.type !== 'normal') for (var j = 0; j < list.length; j++) if (list[j].type === type) { var d = Math.abs(list[j].y - (y + h + 60)); if (d < best) { best = d; target = list[j]; } }
    ctx.save(); ctx.globalAlpha = a;
    if (target) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); ctx.lineDashOffset = -g.t * 20;
      ctx.beginPath(); ctx.moveTo(W / 2, y + h); ctx.lineTo(target.x, target.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(target.x, target.y, target.r + 8 + Math.sin(g.t * 6) * 2, 0, 6.283); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(12,14,40,0.94)'; TA.rrect(ctx, 20, y, W - 40, h, 14); ctx.fill();
    ctx.strokeStyle = S.tip.type === 'heart' ? 'rgba(255,107,154,0.7)' : 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    var demo = { type: type, r: Math.min(13, ORB_R[type] || 9), x: 50, y: y + h / 2, vx: -1, vy: 0, col: type === 'normal' ? ZONES[S.zone].normals[0] : COL[type], shield: type === 'shield' ? 1 : type === 'heart' ? 2 : 0, id: 3, hitT: 0 };
    ctx.globalCompositeOperation = 'lighter'; if (type !== 'void') drawOrbGlow(ctx, demo, 1); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
    if (S.tip.type === 'two') diamond(ctx, 50, y + h / 2, 11, '#ffd166', '#fff3c4'); else drawOrb(ctx, demo, g.t, 1, null, false);
    TA.text(ctx, S.tip.t, 80, y + 17, 12, S.tip.type === 'heart' ? '#ff9fbd' : '#ffd166', 'left', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], 80, y + 35 + i * 17, 13, '#e8ecff', 'left', '700');
    ctx.restore();
  }

  function drawChoice(g, ctx) {
    if (S.phase !== 'choice') return;
    var a = C(S.phaseT * 3, 0, 1), y = TOP + 38;
    var line1 = S.tapsLeft > 0 ? 'Target met, and you still have a tap!' : 'Target met! Want a bonus blast?';
    var line2 = S.tapsLeft > 0 ? (S.sparks < SPARK_MAX ? 'Use it on the orbs left, or keep it for later.' : 'Use it on the orbs left. Your sparks are full.') : 'Tap the orbs for 1 spark. Pop them all for a big bonus.';
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,14,40,0.88)'; TA.rrect(ctx, 16, y - 26, W - 32, 52, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    TA.text(ctx, line1, W / 2, y - 9, 14, '#ffe27a', 'center', '800');
    TA.text(ctx, line2, W / 2, y + 10, 12, '#c9d2f5', 'center', '700');
    ctx.restore();
  }

  function drawResult(g, ctx) {
    var R = S.res, k = TA.ease(S.phaseT / 0.35);
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(4,5,14,0.55)'; ctx.fillRect(0, TOP, W, FB - TOP);
    var extra = (R.full || R.kept ? 24 : 0), cw = 344, ch = 292 + extra, cx = (W - cw) / 2, cy = 178 - extra / 2 + (1 - k) * 30;
    ctx.fillStyle = 'rgba(16,19,48,0.96)'; TA.rrect(ctx, cx, cy, cw, ch, 18); ctx.fill();
    ctx.strokeStyle = R.win ? 'rgba(125,249,255,0.55)' : 'rgba(255,79,123,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    var title = R.over ? 'Out of lives' : R.full ? 'Full clear!' : R.win ? levelName(S.tpl.L) + ' clear!' : R.heartMiss && R.short === 0 ? 'The Heart held' : R.short === 1 ? 'So close!' : 'Short by ' + R.short;
    var y = cy + 36;
    TA.text(ctx, title, W / 2, y, 28, R.win ? (R.full ? '#ffe27a' : '#7df9ff') : '#ff6b95', 'center', '900');
    y += 30;
    TA.text(ctx, R.pops + ' popped, target ' + R.target + (R.win ? '' : (R.short === 1 ? '. Just one more!' : '')), W / 2, y, 14, '#c9d2f5', 'center', '700');
    y += 26;
    TA.text(ctx, '+' + fmt(R.pts) + ' points', W / 2, y, 18, '#ffffff', 'center', '800');
    if (R.full) { y += 24; TA.text(ctx, 'Full clear bonus +' + fmt(R.clearBonus) + (R.heart ? ', life back' : R.spark ? ', +1 spark' : ''), W / 2, y, 13, '#ffd166', 'center', '800'); }
    else if (R.kept) { y += 24; TA.text(ctx, R.kept > 0 ? 'Spare tap kept as a spark' : 'Sparks full: spare tap not kept', W / 2, y, 13, '#ffd166', 'center', '800'); }
    // melody of the best chain, revealed like a replay
    y += 22;
    var lb = R.best, sx = cx + 26, sw = cw - 52, sy = y, sh = 66;
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; TA.rrect(ctx, sx - 8, sy, sw + 16, sh, 10); ctx.fill();
    if (lb && lb.notes.length) {
      var dur = Math.max(0.6, lb.notes[lb.notes.length - 1].t), shown = Math.max(1, Math.floor(lb.notes.length * C((S.phaseT - 0.5) / 1.3, 0, 1)));
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5; ctx.beginPath();
      var pts = [];
      for (var i = 0; i < lb.notes.length; i++) {
        var nt = lb.notes[i], pitch = nt.i < 14 ? nt.i : 8 + (nt.i - 14) % 6;
        pts.push([sx + sw * nt.t / dur, sy + sh - 10 - (sh - 20) * pitch / 13, nt.c]);
      }
      for (i = 0; i < shown; i++) { if (i) ctx.lineTo(pts[i][0], pts[i][1]); else ctx.moveTo(pts[i][0], pts[i][1]); }
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < shown; i++) {
        glow(ctx, pts[i][0], pts[i][1], 9, pts[i][2], 0.8 * k);
        ctx.fillStyle = pts[i][2]; ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], 2.6, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    } else TA.text(ctx, 'Nothing popped that time', W / 2, sy + sh / 2, 12, '#7a84ad', 'center', '700');
    y = sy + sh + 22;
    TA.text(ctx, lb && lb.n ? describe(lb) : 'Tip: wait for orbs to bunch up, then tap the crowd.', W / 2, y, 13, lb && lb.n ? '#e8ecff' : '#ffd166', 'center', '700');
    y += 34;
    var nextName = levelName(S.tpl.L + 1).toLowerCase();
    var foot = R.over ? '' : (R.win && !S.nextTpl && S.wantNext) ? 'Mixing the next level...' : S.phaseT > 0.7 ? (R.win ? 'Tap for ' + nextName : 'Tap to try this level again') : '';
    if (foot) { ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(S.phaseT * 5)); TA.text(ctx, foot, W / 2, y, 14, R.win ? '#7df9ff' : '#ffb0c4', 'center', '800'); }
    if (!R.win && !R.over) { ctx.globalAlpha = k * 0.8; TA.text(ctx, S.lives + (S.lives === 1 ? ' life' : ' lives') + ' left', W / 2, y + 22, 12, '#8f9ac6', 'center', '700'); }
    ctx.restore();
  }

  /* the ending: you lit the sky. Finish the run here, or play on into Encore levels */
  function drawEnding(g, ctx) {
    var R = S.res, k = TA.ease(S.phaseT / 0.6);
    ctx.save();
    ctx.globalAlpha = k * 0.3; ctx.fillStyle = '#04050e'; ctx.fillRect(0, TOP, W, FB - TOP);
    ctx.globalAlpha = k;
    var cw = 348, ch = 330, cx = (W - cw) / 2, cy = 196 + (1 - k) * 40;
    ctx.fillStyle = 'rgba(16,19,48,0.96)'; TA.rrect(ctx, cx, cy, cw, ch, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, W / 2, cy + 50, 150, '#ffd166', 0.35 + 0.1 * Math.sin(S.phaseT * 3)); ctx.restore();
    ctx.globalAlpha = k;
    var sc = 1 + Math.max(0, 0.4 - S.phaseT) * 1.2;
    TA.text(ctx, 'SKY LIT!', W / 2, cy + 50, Math.round(44 * sc), '#ffe27a', 'center', '900');
    TA.text(ctx, 'You beat all ' + FINAL + ' levels and popped the Heart.', W / 2, cy + 92, 14, '#e8ecff', 'center', '700');
    var y = cy + 126;
    TA.text(ctx, 'Ending bonus +' + fmt(R.endBonus), W / 2, y, 18, '#ffffff', 'center', '800');
    TA.text(ctx, '5,000 + 1,000 per life + 500 per spark', W / 2, y + 22, 12, '#8f9ac6', 'center', '700');
    var rb = S.runBest;
    TA.text(ctx, 'Best chain ' + (rb ? rb.n : 0) + ' · Full clears ' + S.fullClears + ' · Score ' + fmt(g.score), W / 2, y + 52, 13, '#c9d2f5', 'center', '700');
    TA.text(ctx, 'Encore levels keep going and get harder.', W / 2, y + 84, 13, '#a3e635', 'center', '700');
    S.btns = [];
    if (S.phaseT > 1.2) {
      var bw = 146, bh = 46, by = cy + ch - bh - 22, b1 = cx + 18, b2 = cx + cw - 18 - bw;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, b1, by, bw, bh, 23); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, 'Finish run', b1 + bw / 2, by + bh / 2 + 1, 16, '#ffffff', 'center', '800');
      var gr = ctx.createLinearGradient(b2, 0, b2 + bw, 0); gr.addColorStop(0, '#a3e635'); gr.addColorStop(1, '#35d9f2');
      ctx.fillStyle = S.nextTpl ? gr : 'rgba(163,230,53,0.4)'; TA.rrect(ctx, b2, by, bw, bh, 23); ctx.fill();
      TA.text(ctx, S.wantNext && !S.nextTpl ? 'Mixing...' : 'Encore ▶', b2 + bw / 2, by + bh / 2 + 1, 16, '#06102a', 'center', '900');
      S.btns.push({ id: 'finish', x: b1, y: by, w: bw, h: bh }, { id: 'encore', x: b2, y: by, w: bw, h: bh });
    }
    ctx.restore();
  }

  function drawTop(g, ctx) {
    ctx.restore(); // ends the camera transform started in draw()
    if (!S || !S.world) return;
    if (S.slow > 0.02) {
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(30,0,40,' + (0.55 * S.slow) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, TOP, W, FB - TOP);
    }
    if (g.state() !== 'ready') { drawHud(g, ctx); drawBand(g, ctx); }
    if (g.state() !== 'play') return;
    if (S.bannerT > 0 && S.phase !== 'result' && S.phase !== 'ending') {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - (S.kicker ? 2.0 : 1.6)) * 0.8, by = (TOP + FB) * 0.5;
      ctx.save(); ctx.globalAlpha = a;
      if (S.kicker) label(ctx, S.kicker, W / 2, by - 40, 13, ZONES[S.zone].accent);
      label(ctx, S.banner, W / 2, by, Math.round(34 * sc), '#ffffff');
      label(ctx, S.sub, W / 2, by + 34, 17, S.tpl.heart ? '#ff9fbd' : '#7df9ff');
      ctx.restore();
    }
    drawTip(g, ctx);
    drawChoice(g, ctx);
    if (S.phase !== 'result' && S.phase !== 'ending') drawAnnounce(ctx);
    if (S.phase === 'result') drawResult(g, ctx);
    if (S.phase === 'ending') drawEnding(g, ctx);
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__chainpop = function () { return S; };
    window.__chainpopCore = { makeWorld: makeWorld, cloneWorld: cloneWorld, stepWorld: stepWorld, simTap: simTap, bestTap: bestTap, candidates: candidates, Planner: Planner, levelParams: levelParams, genTemplate: genTemplate, DT: DT, TOP: TOP, FB: FB, FINAL: FINAL, TAP_R: TAP_R, SPEC: SPEC, tune: function (f) { TUNE = f; },
      jump: function (L) { var p = new Planner(L, nextLevelSeed(L)); p.work(Infinity); S.nextTpl = null; S.planner = null; beginLevel(TA.current, p.done, false); } };
  }
  TA.run({
    slug: 'chain-pop', width: W, height: H, maxScale: 1.25,
    coachAt: 0.27,
    modes: [
      { id: 'endless', label: 'Endless', hint: '15 levels across three skies, then Encore levels that keep getting harder. Three lives.' },
      { id: 'daily', label: "Today's run", hint: 'Same levels for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onPause: function () { S.aimDown = null; },
    down: function (g, p, e) {
      if (S.phase === 'result') { continueOn(g); return; }
      if (S.phase === 'ending' || S.phase === 'choice') {
        var id = hitBtn(p.x, p.y);
        if (id === 'finish') { finishRun(g); return; }
        if (id === 'encore') { encore(g); return; }
        if (id === 'next') { bankAndNext(g); return; }
        if (S.phase === 'ending') return;
      }
      if (p.y > FB + 2) return; // the bottom strip is not part of the sky
      S.aimDown = { x: p.x, y: p.y };
      S.cross.kb = false; S.cross.vis = !!(e && e.pointerType === 'mouse');
    },
    move: function (g, p, dx, dy, e) {
      if (S.aimDown) { S.aimDown.x = p.x; S.aimDown.y = Math.min(p.y, FB - 4); }
      if (e && e.pointerType === 'mouse') { S.cross.x = p.x; S.cross.y = C(p.y, TOP + 4, FB - 4); S.cross.vis = p.y < FB; S.cross.kb = false; }
    },
    up: function (g, p, info, e) {
      if (!S.aimDown) return;
      var at = S.aimDown;
      S.aimDown = null;
      if (e && e.pointerType === 'mouse') { S.cross.x = at.x; S.cross.y = at.y; S.cross.vis = true; }
      if (!tap(g, at.x, at.y) && S.phase !== 'result' && S.phase !== 'ending' && S.tapsLeft > 0) g.sfx('miss');
    },
    key: function (g, k) {
      if (S.phase === 'result') { if (k === 'Space' || k === 'Enter') continueOn(g); return; }
      if (S.phase === 'ending') { if (k === 'Space' || k === 'Enter') encore(g); else if (k === 'KeyF') finishRun(g); return; }
      if (S.phase === 'choice' && (k === 'Enter' || k === 'KeyN')) { bankAndNext(g); return; }
      if (k === 'Space' || k === 'Enter') {
        S.cross.vis = true; S.cross.kb = true;
        if (!tap(g, S.cross.x, S.cross.y) && S.tapsLeft > 0) g.sfx('miss');
      }
    }
  });
})();
