/* Snowball Yard — roll a snowball around a snowy night yard seen from above.
   It grows on fresh snow and leaves a dark packed track behind, so fresh
   snow is a resource to route through. Bare ground shrinks it, lamps and warm
   vents melt it. Push a ball of the right size onto the build spot to stack a
   snowman: base, middle and head, each in its own size window. Eight yards
   bring one new thing each (bare paths, lamps, gold carrots, puddles, a dog,
   flurries, slopes), then the Giant Snowman, then Encore yards for score.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var YL = 12, YR = 388, YT = 12, YB = 588;          /* yard fence lines */
  var CS = 5, GX = 80, GY = 120;                      /* snow grid: 5px cells over 400x600 */
  var R0 = 8, RMAX = 60;
  var COL = {
    bg: '#080A12', panel: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', ink: '#eef2ff', dim: '#9aa6cf'
  };
  var SCARF = ['#F472B6', '#35D9F2', '#A3E635', '#FFD166', '#8B5CF6', '#4D8DFF'];
  var PART = ['BASE', 'MIDDLE', 'HEAD'];

  /* ---------- the yards ---------- */
  /* Coordinates are for the unmirrored layout; each run may mirror a yard left-right. */
  var YARDS = [
    { name: 'First Snow', goal: 1, time: 45, start: [200, 410], spots: [[200, 215]],
      trees: [[70, 110, 20], [332, 122, 18], [78, 512, 18], [334, 470, 15]] },
    { name: 'Garden Path', goal: 1, time: 45, intro: 'bare', start: [110, 320], spots: [[130, 190]],
      bare: [{ t: 'path', w: 36, pts: [[12, 480], [130, 430], [230, 380], [388, 300]] }, { t: 'disc', x: 300, y: 520, r: 34 }],
      trees: [[330, 140, 20], [60, 566, 15]], rects: [{ x: 230, y: 196, w: 70, h: 14, k: 'bench' }] },
    { name: 'Lamplight', goal: 2, time: 65, intro: 'lamp', start: [200, 440], spots: [[105, 150], [300, 455]],
      lamps: [[205, 300, 72], [68, 470, 56], [330, 130, 56]],
      bare: [{ t: 'path', w: 30, pts: [[12, 230], [120, 262], [150, 330]] }], trees: [[344, 566, 16]] },
    { name: 'Gold Carrot', goal: 2, time: 65, intro: 'carrot', carrot: true, start: [210, 390], spots: [[100, 180], [285, 470]],
      lamps: [[330, 300, 60]], bare: [{ t: 'path', w: 30, pts: [[60, 588], [160, 430], [120, 300]] }],
      rects: [{ x: 190, y: 120, w: 110, h: 12, k: 'fence' }], trees: [[40, 300, 14], [350, 560, 16]] },
    { name: 'Thaw Puddles', goal: 2, time: 62, intro: 'puddle', carrot: true, start: [200, 385], spots: [[310, 165], [205, 525]],
      puddles: [[200, 255, 60, 34], [105, 470, 46, 30], [322, 420, 40, 28]], lamps: [[62, 140, 50]],
      bare: [{ t: 'disc', x: 330, y: 560, r: 26 }], trees: [[160, 110, 16]] },
    { name: 'Good Dog', goal: 2, time: 62, intro: 'dog', carrot: true, dog: true, start: [200, 430], spots: [[100, 180], [300, 470]],
      bare: [{ t: 'path', w: 28, pts: [[12, 305], [388, 305]] }], lamps: [[200, 305, 50]], puddles: [[312, 150, 40, 26]],
      trees: [[60, 560, 15], [344, 560, 15]] },
    { name: 'Flurries', goal: 2, time: 60, intro: 'flurry', carrot: true, dog: true, flurry: true, start: [300, 420], spots: [[300, 150], [120, 515]],
      trees: [[200, 300, 24], [150, 342, 18], [252, 262, 18]], lamps: [[68, 100, 50], [332, 530, 50]], puddles: [[90, 405, 40, 26]] },
    { name: 'Hillside', goal: 2, time: 60, intro: 'slope', carrot: true, dog: true, flurry: true, start: [200, 340], spots: [[130, 135], [110, 420], [300, 560]],
      slopes: [{ x: 20, y: 200, w: 190, h: 80, a: 0 }, { x: 232, y: 370, w: 148, h: 150, a: -Math.PI / 2 }],
      rects: [{ x: 300, y: 110, w: 12, h: 100, k: 'fence' }], lamps: [[60, 520, 46]], puddles: [[60, 300, 34, 22]], trees: [[350, 60, 16]] },
    { name: 'The Giant', goal: 1, time: 80, giant: true, carrot: true, dog: true, flurry: true, start: [110, 510], spots: [[200, 330]],
      lamps: [[58, 80, 46], [342, 565, 46]], puddles: [[330, 112, 36, 24]], trees: [[344, 330, 14], [56, 330, 14]] }
  ];
  var FINAL = YARDS.length; /* stage number of the giant */
  var INTRO = {
    bare: ['BARE GROUND', 'Rolling here shrinks the ball. Use it to trim a ball that grew too big.', '#c9a27a'],
    lamp: ['LAMPS', 'Their warm glow melts your ball. Roll past quickly.', COL.gold],
    carrot: ['GOLD CARROT', 'Grab it: the snowman you are building scores double.', COL.gold],
    puddle: ['PUDDLES', 'Slush slows you down and melts the ball fast.', COL.cyan],
    dog: ['A DOG!', 'It runs along the dashed line and knocks snow off. Get out of the way.', COL.pink],
    flurry: ['FLURRIES', 'Fresh snow slowly covers your old tracks again.', '#dfe8ff'],
    slope: ['SLOPES', 'Arrows push you along. Fast into a fence can crack a big ball.', COL.violet],
    crack: ['BIG BALL', 'A big ball cracks if it hits a fence or tree hard. Slow down near them.', COL.pink],
    vent: ['WARM VENTS', 'They puff hot steam on a beat. Cross while they rest.', '#ff9f7a'],
    trim: ['TOO BIG', 'An oversized part gets trimmed and scores half. Shrink on bare ground first.', COL.pink]
  };

  var S = null, clock = 0;
  var snow = new Float32Array(GX * GY), cellK = new Uint8Array(GX * GY), noiseA = new Float32Array(GX * GY);
  /* cellK: 0 snow, 1 bare ground, 2 outside the yard, 3 water, 4 vent grate */
  for (var ni = 0; ni < noiseA.length; ni++) noiseA[ni] = Math.random();
  var snowCv = null, snowCtx = null, snowImg = null, snowBig = null, snowBigCtx = null, snowDirty = true;
  var sparkles = [], flakes = [];
  for (var si = 0; si < 170; si++) sparkles.push({ x: YL + Math.random() * (YR - YL), y: YT + Math.random() * (YB - YT), p: Math.random() * TAU, s: 0.6 + Math.random() * 1.2 });
  for (var fi = 0; fi < 150; fi++) flakes.push({ x: Math.random() * W, y: Math.random() * 600, s: 8 + Math.random() * 22, r: 0.6 + Math.random() * 1.6, p: Math.random() * TAU });

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.4, hexA(color, 0.45)); gr.addColorStop(1, hexA(color, 0));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? C(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }
  function plays() { return TA.store.get('tinyarcade_plays_snow-roll', 0) || 0; }
  function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function isEncore(n) { return n > FINAL; }
  function stageLabel(n) { return isEncore(n) ? 'Encore ' + (n - FINAL) : 'Stage ' + n; }
  function stageMul(n) { return 1 + (n - 1) * 0.12; }

  /* own sounds, on top of the kit presets */
  var snd = {
    crunch: function (k) { TA.tone({ noise: true, f: 900 + k * 900, f2: 300, d: 0.05, v: 0.05 + k * 0.03 }); },
    ready: function () { TA.tone({ f: 784, d: 0.08, type: 'triangle', v: 0.14 }); TA.tone({ f: 1175, d: 0.14, type: 'triangle', v: 0.12, at: 0.07 }); },
    over: function () { TA.tone({ f: 330, f2: 220, d: 0.16, type: 'square', v: 0.08 }); },
    place: function (k) { TA.tone({ f: 180, f2: 90, d: 0.16, type: 'sine', v: 0.3 }); TA.tone({ noise: true, f: 700, f2: 150, d: 0.18, v: 0.2 }); TA.tone({ f: TA.note(4 + k * 2, 392), d: 0.16, type: 'triangle', v: 0.14, at: 0.08 }); },
    perfect: function () { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s + 5, 392), d: 0.14, type: 'square', v: 0.09, at: i * 0.05 }); }); },
    done: function () { [0, 2, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s + 2, 392), d: 0.22, type: 'triangle', v: 0.15, at: i * 0.08 }); TA.tone({ f: TA.note(s, 196), d: 0.22, type: 'sine', v: 0.1, at: i * 0.08 }); }); },
    crack: function () { TA.tone({ noise: true, f: 3200, f2: 300, d: 0.22, v: 0.32 }); TA.tone({ f: 140, f2: 50, d: 0.3, type: 'sawtooth', v: 0.18 }); },
    thud: function (k) { TA.tone({ f: 120, f2: 60, d: 0.08, type: 'sine', v: 0.12 + k * 0.15 }); },
    splash: function () { TA.tone({ noise: true, f: 1500, f2: 250, d: 0.25, v: 0.16 }); },
    sizzle: function () { TA.tone({ noise: true, f: 5000, d: 0.08, v: 0.05, hp: true }); },
    bark: function () { TA.tone({ f: 420, f2: 260, d: 0.09, type: 'square', v: 0.12 }); TA.tone({ f: 460, f2: 280, d: 0.1, type: 'square', v: 0.12, at: 0.14 }); },
    alert: function () { TA.tone({ f: 660, d: 0.09, type: 'triangle', v: 0.15 }); TA.tone({ f: 990, d: 0.14, type: 'triangle', v: 0.13, at: 0.09 }); },
    stage: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.3, type: 'triangle', v: 0.12, at: i * 0.1 }); }); },
    victory: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'square', v: 0.09, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.3, type: 'triangle', v: 0.1, at: i * 0.1 }); }); },
    tick: function (k) { TA.tone({ f: k ? 1320 : 990, d: 0.04, type: 'square', v: 0.07 }); },
    poof: function () { TA.tone({ noise: true, f: 2400, f2: 700, d: 0.12, v: 0.1 }); }
  };

  /* ---------- layout ---------- */
  function mirrorYard(src, flip) {
    var L = JSON.parse(JSON.stringify(src));
    L.slopes = (src.slopes || []).map(function (s) { return { x: s.x, y: s.y, w: s.w, h: s.h, a: s.a }; });
    ['bare', 'lamps', 'puddles', 'slopes', 'rects', 'trees', 'vents', 'spots'].forEach(function (k) { if (!L[k]) L[k] = []; });
    if (!flip) return L;
    var fx = function (x) { return W - x; };
    L.start[0] = fx(L.start[0]);
    L.spots.forEach(function (p) { p[0] = fx(p[0]); });
    L.lamps.forEach(function (p) { p[0] = fx(p[0]); });
    L.puddles.forEach(function (p) { p[0] = fx(p[0]); });
    L.trees.forEach(function (p) { p[0] = fx(p[0]); });
    L.vents.forEach(function (p) { p[0] = fx(p[0]); });
    L.rects.forEach(function (r) { r.x = W - r.x - r.w; });
    L.slopes.forEach(function (s) { s.x = W - s.x - s.w; s.a = Math.PI - s.a; });
    L.bare.forEach(function (b) { if (b.t === 'disc') b.x = fx(b.x); else b.pts.forEach(function (p) { p[0] = fx(p[0]); }); });
    return L;
  }
  /* Encore yards: random mixes of everything, placed with clear room around spots */
  function encoreYard(k, r) {
    var L = { name: 'Encore ' + k, goal: 3, time: Math.max(45, 70 - k * 8), encore: true, carrot: true, dog: true, flurry: k % 2 === 0,
      start: [200, 330], spots: [], bare: [], lamps: [], puddles: [], slopes: [], rects: [], trees: [], vents: [], intro: k === 1 ? 'vent' : null };
    var taken = [[200, 330, 60]];
    function free(x, y, rad) { for (var i = 0; i < taken.length; i++) if (Math.hypot(x - taken[i][0], y - taken[i][1]) < rad + taken[i][2]) return false; return true; }
    function place(rad, margin) {
      for (var tries = 0; tries < 80; tries++) {
        var x = r.range(YL + margin, YR - margin), y = r.range(YT + margin, YB - margin);
        if (free(x, y, rad)) { taken.push([x, y, rad]); return [x, y]; }
      }
      return null;
    }
    var p, i;
    for (i = 0; i < 3; i++) { p = place(62, 56); if (p) L.spots.push(p); }
    while (L.spots.length < 3) L.spots.push([[110, 160], [290, 460], [110, 470]][L.spots.length]);
    var nl = 2 + (k > 2 ? 1 : 0);
    for (i = 0; i < nl; i++) { p = place(54, 40); if (p) L.lamps.push([p[0], p[1], 46 + r.int(0, 8)]); }
    for (i = 0; i < 1 + (k > 3 ? 1 : 0); i++) { p = place(46, 50); if (p) L.puddles.push([p[0], p[1], 34 + r.int(0, 10), 22 + r.int(0, 6)]); }
    for (i = 0; i < 1 + (k > 1 ? 1 : 0); i++) { p = place(44, 46); if (p) L.vents.push([p[0], p[1], 34, r.range(0, 3)]); }
    for (i = 0; i < 2; i++) { p = place(26, 30); if (p) L.trees.push([p[0], p[1], 14 + r.int(0, 6)]); }
    if (r() < 0.6) { p = place(40, 50); if (p) L.bare.push({ t: 'disc', x: p[0], y: p[1], r: 28 + r.int(0, 10) }); }
    if (k % 2 === 1) { p = place(70, 80); if (p) L.slopes.push({ x: p[0] - 60, y: p[1] - 45, w: 120, h: 90, a: r.pick([0, Math.PI, Math.PI / 2, -Math.PI / 2]) }); }
    return L;
  }
  function yardFor(n, r) {
    if (isEncore(n)) return encoreYard(n - FINAL, r);
    return mirrorYard(YARDS[n - 1], r() < 0.5);
  }

  /* ---------- snow field ---------- */
  function idx(cx, cy) { return cy * GX + cx; }
  function cellAt(x, y) { var cx = Math.floor(x / CS), cy = Math.floor(y / CS); if (cx < 0 || cy < 0 || cx >= GX || cy >= GY) return -1; return idx(cx, cy); }
  function inPuddle(x, y, pd) { var a = (x - pd[0]) / pd[2], b = (y - pd[1]) / pd[3]; return a * a + b * b < 1; }
  function inBare(x, y, L) {
    for (var i = 0; i < L.bare.length; i++) {
      var b = L.bare[i];
      if (b.t === 'disc') { if (Math.hypot(x - b.x, y - b.y) < b.r) return true; }
      else for (var j = 0; j < b.pts.length - 1; j++) if (segDist(x, y, b.pts[j][0], b.pts[j][1], b.pts[j + 1][0], b.pts[j + 1][1]) < b.w / 2) return true;
    }
    return false;
  }
  function fillSnow(L, keepKinds) {
    for (var cy = 0; cy < GY; cy++) for (var cx = 0; cx < GX; cx++) {
      var i = idx(cx, cy), x = cx * CS + CS / 2, y = cy * CS + CS / 2, k = 0, v = 1;
      if (x < YL || x > YR || y < YT || y > YB) k = 2;
      else {
        if (inBare(x, y, L)) k = 1;
        for (var p = 0; p < L.puddles.length; p++) if (inPuddle(x, y, L.puddles[p])) k = 3;
        for (var q = 0; q < L.vents.length; q++) if (Math.abs(x - L.vents[q][0]) < 15 && Math.abs(y - L.vents[q][1]) < 15) k = 4;
        for (var l = 0; l < L.lamps.length; l++) {
          var d = Math.hypot(x - L.lamps[l][0], y - L.lamps[l][1]), R = L.lamps[l][2];
          if (d < R) v = Math.min(v, 0.78 + 0.22 * C((d - 0.25 * R) / (0.75 * R), 0, 1));
        }
        v = Math.min(1, v * (0.92 + noiseA[i] * 0.08));
      }
      cellK[i] = k; snow[i] = k ? 0 : v;
    }
    snowDirty = true;
  }
  function ensureSnowCanvas() {
    if (snowCv) return;
    snowCv = document.createElement('canvas'); snowCv.width = GX; snowCv.height = GY;
    snowCtx = snowCv.getContext('2d');
    snowImg = snowCtx.createImageData(GX, GY);
    snowBig = document.createElement('canvas'); snowBig.width = 200; snowBig.height = 300;
    snowBigCtx = snowBig.getContext('2d');
  }
  function paintSnow() {
    ensureSnowCanvas();
    var d = snowImg.data;
    for (var i = 0; i < GX * GY; i++) {
      var k = cellK[i], n = noiseA[i], o = i * 4, r, gg, b;
      if (k === 2) { r = 9; gg = 11; b = 20; }
      else if (k === 1) { r = 46 + n * 14; gg = 36 + n * 10; b = 44 + n * 8; }
      else if (k === 3) { r = 16; gg = 32; b = 64; }
      else if (k === 4) { r = 40; gg = 30; b = 38; }
      else {
        var v = snow[i];
        /* packed track: deep blue; fresh: pale moonlit white */
        r = 46 + (210 - 46) * v + n * 10; gg = 56 + (222 - 56) * v + n * 10; b = 104 + (252 - 104) * v + n * 3;
      }
      d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
    }
    snowCtx.putImageData(snowImg, 0, 0);
    /* compose at half size with a cheap blur: soft offset copies hide the cell steps of the tracks */
    var b = snowBigCtx;
    b.imageSmoothingEnabled = true;
    b.globalAlpha = 1; b.drawImage(snowCv, 0, 0, GX, GY, 0, 0, 200, 300);
    b.globalAlpha = 0.33;
    b.drawImage(snowCv, 0, 0, GX, GY, -1.25, -0.75, 200, 300);
    b.drawImage(snowCv, 0, 0, GX, GY, 1.25, 0.75, 200, 300);
    b.globalAlpha = 0.25;
    b.drawImage(snowCv, 0, 0, GX, GY, 0.75, -1.25, 200, 300);
    b.drawImage(snowCv, 0, 0, GX, GY, -0.75, 1.25, 200, 300);
    b.globalAlpha = 1;
    snowDirty = false;
  }
  /* pick up the snow under the ball: returns snow gathered (in cells of full depth) */
  function gather(x, y, rad) {
    var c0x = Math.max(0, Math.floor((x - rad) / CS)), c1x = Math.min(GX - 1, Math.floor((x + rad) / CS));
    var c0y = Math.max(0, Math.floor((y - rad) / CS)), c1y = Math.min(GY - 1, Math.floor((y + rad) / CS));
    var got = 0, r2 = rad * rad;
    for (var cy = c0y; cy <= c1y; cy++) for (var cx = c0x; cx <= c1x; cx++) {
      var dx = cx * CS + CS / 2 - x, dy = cy * CS + CS / 2 - y;
      if (dx * dx + dy * dy > r2) continue;
      var i = idx(cx, cy);
      if (cellK[i] === 0 && snow[i] > 0.02) { got += snow[i]; snow[i] = 0; snowDirty = true; }
    }
    return got;
  }
  /* what the ground under the ball is like: fraction of bare cells near the centre */
  function bareUnder(x, y) {
    var n = 0, b = 0;
    for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
      var i = cellAt(x + ox * 4, y + oy * 4); n++;
      if (i >= 0 && cellK[i] === 1) b++;
    }
    return b / n;
  }
  function freshAround(x, y, rad) {
    var c0x = Math.max(0, Math.floor((x - rad) / CS)), c1x = Math.min(GX - 1, Math.floor((x + rad) / CS));
    var c0y = Math.max(0, Math.floor((y - rad) / CS)), c1y = Math.min(GY - 1, Math.floor((y + rad) / CS));
    var s = 0;
    for (var cy = c0y; cy <= c1y; cy++) for (var cx = c0x; cx <= c1x; cx++) { var i = idx(cx, cy); if (cellK[i] === 0) s += snow[i]; }
    return s;
  }

  /* ---------- size windows ---------- */
  function windowFor(part, parts, giant) {
    if (part === 0) return giant ? { min: 40, max: 52 } : { min: 22, max: 32 };
    if (part === 1) { var B = parts[0]; return { min: Math.max(14, B * 0.62), max: B * 0.82 }; }
    var M = parts[1], mn = Math.max(10, M * 0.62);
    return { min: mn, max: Math.max(mn + 3, M * 0.82) };
  }
  function curWindow() { return windowFor(S.build.parts.length, S.build.parts, S.L.giant); }
  function sizeState(r, w) { return r < w.min ? 'small' : r > w.max ? 'big' : 'ready'; }

  /* ---------- run / stage setup ---------- */
  function newRun(g) {
    var prevInput = S ? S.input : null;
    S = {
      stage: 1, hearts: 3, total: 0, phase: 'card', phaseT: 0, cardDur: 2.4,
      seedBase: g.mode === 'daily' ? TA.todaySeed() * 13 + 5 : Math.floor(Math.random() * 1e9),
      ball: null, men: [], build: null, built: 0, time: 0, L: null,
      stick: { x: 0, y: 0, mag: 0 }, anchor: null, input: prevInput,
      seen: {}, callout: null, callQ: [], banner: '', bannerSub: '', bannerT: 0, bannerCol: '#fff',
      carrot: null, carrotT: 0, dog: null, dogT: 0, crunchT: 0, msgT: 0, flurryT: 0, tickS: -1,
      perfects: 0, streak: 0, bestR: 0, cracks: 0, won: false, newbie: g.mode !== 'daily' && plays() <= 2,
      stageStats: null, deadT: 0, victoryT: 0, lastState: ''
    };
    g.stat('lvl', 1); g.stat('built', 0);
    setupStage(g, 1);
  }
  function setupStage(g, n) {
    S.stage = n;
    S.rng = TA.rng(S.seedBase + n * 977);
    S.L = yardFor(n, S.rng);
    fillSnow(S.L);
    S.men = []; S.built = 0;
    S.build = newBuild(0);
    S.ball = newBall(S.L.start[0], S.L.start[1]); S.ball.spawnT = 0;
    S.time = S.L.time; S.retryTime = 0;
    S.phase = 'card'; S.phaseT = 0; S.cardDur = n === 1 ? 2.6 : 2.2;
    S.carrot = null; S.carrotT = 7 + S.rng() * 6;
    S.dog = null; S.dogT = 6 + S.rng() * 4;
    S.tickS = -1; S.callout = null; S.callQ = [];
    S.vents = S.L.vents.map(function (v) { return { x: v[0], y: v[1], R: v[2], ph: v[3] || 0, on: false }; });
    g.stat('lvl', isEncore(n) ? 'E' + (n - FINAL) : n);
  }
  function newBuild(i) {
    var sp = S.L.spots[i % S.L.spots.length];
    return { x: sp[0], y: sp[1], parts: [], anim: [], scarf: SCARF[(S.total + i) % SCARF.length], carrot: false, done: false, doneT: 0, pts: 0 };
  }
  function newBall(x, y) {
    var pts = [];
    for (var i = 0; i < 14; i++) {
      var z = Math.random() * 2 - 1, a = Math.random() * TAU, q = Math.sqrt(1 - z * z);
      pts.push([q * Math.cos(a), q * Math.sin(a), z]);
    }
    return { x: x, y: y, vx: 0, vy: 0, r: R0, pts: pts, st: '', spawnT: 0.35, hitCd: 0, msgCd: 0, dogHit: false };
  }

  /* ---------- callouts / banners ---------- */
  function callout(type) {
    if (S.seen[type]) return;
    S.seen[type] = true;
    if (S.callout) { S.callQ.push(type); return; }
    S.callout = { type: type, t: 0 }; snd.alert();
  }
  function banner(t, sub, col, dur) { S.banner = t; S.bannerSub = sub || ''; S.bannerCol = col || '#fff'; S.bannerT = dur || 1.6; }

  /* ---------- update ---------- */
  function update(g, dt, rawDt) {
    clock += rawDt;
    S.phaseT += rawDt;
    if (S.bannerT > 0) S.bannerT -= rawDt;
    if (S.callout) {
      S.callout.t += rawDt;
      if (S.callout.t > 4.2) { S.callout = null; if (S.callQ.length) { S.callout = { type: S.callQ.shift(), t: 0 }; snd.alert(); } }
    }
    updateMen(dt);
    if (S.phase === 'card') {
      if (S.phaseT >= S.cardDur) {
        S.phase = 'play'; S.phaseT = 0;
        if (S.L.intro) callout(S.L.intro);
      }
      return;
    }
    if (S.phase === 'clear') {
      if (S.phaseT > 2.6) {
        if (S.stage === FINAL && !S.won) { S.won = true; S.phase = 'victory'; S.phaseT = 0; snd.victory(); g.fx.flash('#ffffff', 0.35); return; }
        setupStage(g, S.stage + 1); snd.stage();
      }
      return;
    }
    if (S.phase === 'victory') {
      if (S.phaseT > 0.1 && S.phaseT % 0.35 < rawDt) g.fx.burst(60 + Math.random() * 280, 120 + Math.random() * 300, SCARF[Math.floor(Math.random() * SCARF.length)], 18, 260, 3, 0.9);
      if (S.phaseT > 4.5) { setupStage(g, S.stage + 1); snd.stage(); }
      return;
    }
    if (S.phase === 'fail') {
      if (S.phaseT > 2.2) {
        if (S.hearts <= 0) { S.phase = 'dead'; S.deadT = 0; finish(g); return; }
        /* keep the snowmen already built; fresh snow falls and the clock refills */
        fillSnow(S.L); S.time = Math.round(S.L.time * 0.6); S.phase = 'play'; S.phaseT = 0; S.tickS = -1; S.retryTime = S.time;
        if (S.ball.r < R0) S.ball.r = R0;
        banner('FRESH SNOW', 'Try again · ' + S.hearts + (S.hearts === 1 ? ' heart' : ' hearts') + ' left', '#dfe8ff', 1.6);
      }
      return;
    }
    if (S.phase === 'dead') return;

    /* ---- play ---- */
    S.time -= dt;
    var secs = Math.ceil(S.time);
    if (S.time <= 10 && secs !== S.tickS && secs >= 0) { S.tickS = secs; snd.tick(secs <= 3); }
    if (S.time <= 0) {
      S.time = 0; S.hearts--; S.phase = 'fail'; S.phaseT = 0;
      banner('OUT OF TIME', S.hearts > 0 ? (S.L.goal - S.built) + ' snowm' + (S.L.goal - S.built === 1 ? 'an' : 'en') + ' short' : 'The yard is closing', COL.pink, 2.2);
      g.sfx('hurt'); g.fx.shake(6, 0.3); g.buzz(80);
      return;
    }
    updateBall(g, dt);
    updateVents(g, dt);
    updateCarrot(g, dt);
    updateDog(g, dt);
    if (S.L.flurry) {
      S.flurryT += dt;
      if (S.flurryT > 0.25) {
        var add = 0.045 * S.flurryT; S.flurryT = 0;
        for (var i = 0; i < snow.length; i++) if (cellK[i] === 0 && snow[i] < 1) snow[i] = Math.min(1, snow[i] + add * (0.6 + noiseA[i] * 0.8));
        snowDirty = true;
      }
    }
  }

  function readInput(g) {
    var ax = 0, ay = 0, k = g.keys;
    if (k.ArrowLeft || k.KeyA) ax -= 1;
    if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1;
    if (k.ArrowDown || k.KeyS) ay += 1;
    if (ax || ay) { var l = Math.hypot(ax, ay); return { x: ax / l, y: ay / l, mag: 1 }; }
    if (S.anchor && S.stick.mag > 0) return S.stick;
    return { x: 0, y: 0, mag: 0 };
  }

  function updateBall(g, dt) {
    var b = S.ball, L = S.L, inp = readInput(g), i;
    if (b.spawnT > 0) b.spawnT -= dt;
    if (b.hitCd > 0) b.hitCd -= dt;
    if (b.msgCd > 0) b.msgCd -= dt;
    var heavy = (b.r - R0) / 16;
    var acc = 600 / (1 + heavy), vmax = Math.max(100, 172 - (b.r - R0) * 1.15);
    b.vx += inp.x * inp.mag * acc * dt; b.vy += inp.y * inp.mag * acc * dt;
    var drag = inp.mag > 0.05 ? 0.5 : 1.7;
    /* slopes push the ball along their arrows */
    var onSlope = false;
    for (i = 0; i < L.slopes.length; i++) {
      var sl = L.slopes[i];
      if (b.x > sl.x && b.x < sl.x + sl.w && b.y > sl.y && b.y < sl.y + sl.h) {
        onSlope = true; b.vx += Math.cos(sl.a) * 250 * dt; b.vy += Math.sin(sl.a) * 250 * dt;
      }
    }
    /* puddles: slush */
    var wet = false;
    for (i = 0; i < L.puddles.length; i++) if (inPuddle(b.x, b.y, L.puddles[i])) wet = true;
    if (wet) {
      drag = 2.8;
      b.r -= 2.6 * dt;
      if (!b.wet) { snd.splash(); g.fx.burst(b.x, b.y, COL.cyan, 14, 160, 2.6, 0.5); }
      if (Math.random() < 0.3) g.fx.spray(b.x, b.y, '#7fd8ff', 1, Math.random() * TAU, 1, 90, 0);
    }
    b.wet = wet;
    var k = Math.exp(-drag * dt);
    b.vx *= k; b.vy *= k;
    var sp = Math.hypot(b.vx, b.vy), cap = onSlope ? vmax * 1.7 : vmax;
    if (sp > cap) { var f = cap / sp; b.vx = TA.lerp(b.vx, b.vx * f, onSlope ? 0.08 : 0.5); b.vy = TA.lerp(b.vy, b.vy * f, onSlope ? 0.08 : 0.5); }
    var ox = b.x, oy = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    collide(g, b);
    var moved = Math.hypot(b.x - ox, b.y - oy);
    /* roll the speckles on the sphere */
    if (moved > 0.01) {
      var ang = moved / b.r, ux = -(b.y - oy) / moved, uy = (b.x - ox) / moved, ca = Math.cos(ang), sa = Math.sin(ang);
      for (i = 0; i < b.pts.length; i++) {
        var p = b.pts[i], d = p[0] * ux + p[1] * uy;
        /* rotate p about axis (ux, uy, 0) by ang (Rodrigues) */
        var cx = uy * p[2], cy = -ux * p[2], cz = ux * p[1] - uy * p[0];
        var nx = p[0] * ca + cx * sa + ux * d * (1 - ca), ny = p[1] * ca + cy * sa + uy * d * (1 - ca), nz = p[2] * ca + cz * sa;
        p[0] = nx; p[1] = ny; p[2] = nz;
      }
    }
    /* grow on fresh snow */
    var got = gather(b.x, b.y, b.r * 0.7);
    if (got > 0) {
      b.r = Math.min(RMAX, Math.sqrt(b.r * b.r + got * 1.0));
      S.crunchT -= moved;
      if (S.crunchT <= 0) { S.crunchT = 18; snd.crunch(C(got / 6, 0, 1)); }
      if (Math.random() < 0.5) g.fx.spray(b.x - b.vx / Math.max(1, sp) * b.r * 0.8, b.y - b.vy / Math.max(1, sp) * b.r * 0.8, '#cfe0ff', 1, Math.atan2(-b.vy, -b.vx), 1.2, 60, 0);
    }
    /* shrink on bare ground */
    var bu = bareUnder(b.x, b.y);
    if (bu > 0.3 && moved > 0) {
      b.r -= 0.05 * moved * bu;
      if (Math.random() < 0.35) g.fx.spray(b.x, b.y, '#c9a27a', 1, Math.random() * TAU, 1, 50, 0);
      if (!S.seen.bare) callout('bare');
    }
    /* lamps and vents melt */
    var melt = 0;
    for (i = 0; i < L.lamps.length; i++) {
      var lp = L.lamps[i], dd = Math.hypot(b.x - lp[0], b.y - lp[1]);
      if (dd < lp[2]) melt += 5.2 * Math.pow(1 - dd / lp[2], 0.7);
    }
    for (i = 0; i < S.vents.length; i++) {
      var vn = S.vents[i];
      if (vn.on && Math.hypot(b.x - vn.x, b.y - vn.y) < vn.R + b.r * 0.4) melt += 8;
    }
    if (melt > 0) {
      b.r -= melt * dt;
      b.meltT = (b.meltT || 0) + dt;
      if (b.meltT > 0.18) { b.meltT = 0; snd.sizzle(); g.fx.spray(b.x, b.y - b.r * 0.5, '#ffe1b0', 2, -Math.PI / 2, 0.8, 70, -40); }
    }
    if (b.r < 6) {
      /* melted away: a fresh small ball pops up by the build spot */
      g.fx.burst(b.x, b.y, '#bfe7ff', 18, 160, 2.6, 0.6); g.fx.text(b.x, b.y - 14, 'Melted!', COL.pink, 18); g.sfx('miss');
      var sp2 = spawnPoint(S.build);
      S.ball = newBall(sp2[0], sp2[1]); snd.poof();
      return;
    }
    if (b.r > S.bestR) S.bestR = b.r;
    if (b.r >= 24 && !S.seen.crack && S.stage >= 1) callout('crack');
    /* size state changes */
    var w = curWindow(), st = sizeState(b.r, w);
    if (st !== b.st) {
      if (st === 'ready') { snd.ready(); g.fx.ring(b.x, b.y, COL.green, b.r + 18, 0.4); }
      else if (st === 'big' && b.st === 'ready') { snd.over(); g.fx.text(b.x, b.y - b.r - 12, 'Too big!', COL.pink, 16); }
      b.st = st;
    }
    tryPlace(g, b, w, st);
  }

  /* solid things: yard fence, fence pieces, benches, trees, lamp posts and snowmen */
  function collide(g, b) {
    var L = S.L, i, hit = null;
    function resolve(nx, ny, pen, hard) {
      b.x += nx * pen; b.y += ny * pen;
      var vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        var imp = -vn;
        b.vx -= (1 + 0.35) * vn * nx; b.vy -= (1 + 0.35) * vn * ny;
        if (!hit || imp > hit.imp) hit = { imp: imp, hard: hard, nx: nx, ny: ny };
      }
    }
    if (b.x - b.r < YL) resolve(1, 0, YL - (b.x - b.r), true);
    if (b.x + b.r > YR) resolve(-1, 0, b.x + b.r - YR, true);
    if (b.y - b.r < YT) resolve(0, 1, YT - (b.y - b.r), true);
    if (b.y + b.r > YB) resolve(0, -1, b.y + b.r - YB, true);
    for (i = 0; i < L.rects.length; i++) {
      var rc = L.rects[i], qx = C(b.x, rc.x, rc.x + rc.w), qy = C(b.y, rc.y, rc.y + rc.h), dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
      if (d < b.r) {
        if (d < 0.001) { dx = 0; dy = b.y < rc.y + rc.h / 2 ? -1 : 1; d = 1; resolve(dx, dy, b.r, true); }
        else resolve(dx / d, dy / d, b.r - d, true);
      }
    }
    var circ = function (x, y, r, hard) {
      var dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
      if (d < b.r + r) { if (d < 0.001) { dx = 0; dy = 1; d = 1; } resolve(dx / d, dy / d, b.r + r - d, hard); return true; }
      return false;
    };
    for (i = 0; i < L.trees.length; i++) circ(L.trees[i][0], L.trees[i][1], L.trees[i][2] * 0.7, true);
    for (i = 0; i < L.lamps.length; i++) circ(L.lamps[i][0], L.lamps[i][1], 7, true);
    for (i = 0; i < S.men.length; i++) circ(S.men[i].x, S.men[i].y, S.men[i].parts[0] * 0.95, false);
    if (hit && hit.imp > 25) {
      if (hit.hard && b.r >= 24 && hit.imp > 100 && b.hitCd <= 0) {
        /* crack: a big chunk falls off */
        var lost = b.r * 0.22;
        b.r -= lost; b.hitCd = 0.5; S.cracks++;
        snd.crack(); g.fx.shake(7, 0.3); g.fx.hitstop(0.05); g.buzz(60);
        g.fx.burst(b.x - hit.nx * b.r, b.y - hit.ny * b.r, '#e6eeff', 26, 260, 3.4, 0.7);
        g.fx.text(b.x, b.y - b.r - 14, 'CRACK!', COL.pink, 22);
      } else if (b.hitCd <= 0) {
        b.hitCd = 0.15; snd.thud(C(hit.imp / 150, 0, 1));
        if (hit.imp > 60) { g.fx.shake(2 + b.r / 12, 0.15); g.fx.burst(b.x - hit.nx * b.r, b.y - hit.ny * b.r, '#cfe0ff', 6, 120, 2, 0.4); }
      }
    }
  }

  function spawnPoint(build) {
    var L = S.L, base = build.parts.length ? build.parts[0] : 0, best = null, bestD = 1e9;
    for (var k = 0; k < 16; k++) {
      var a = Math.atan2(320 - build.y, 200 - build.x) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.39;
      var dist = base + 20 + (k > 10 ? 20 : 0), x = build.x + Math.cos(a) * dist, y = build.y + Math.sin(a) * dist;
      if (x < YL + 14 || x > YR - 14 || y < YT + 14 || y > YB - 14) continue;
      var bad = false, i;
      for (i = 0; i < L.lamps.length; i++) if (Math.hypot(x - L.lamps[i][0], y - L.lamps[i][1]) < L.lamps[i][2] * 0.8) bad = true;
      for (i = 0; i < L.puddles.length; i++) if (inPuddle(x, y, [L.puddles[i][0], L.puddles[i][1], L.puddles[i][2] + 12, L.puddles[i][3] + 12])) bad = true;
      for (i = 0; i < L.trees.length; i++) if (Math.hypot(x - L.trees[i][0], y - L.trees[i][1]) < L.trees[i][2] + 14) bad = true;
      for (i = 0; i < L.rects.length; i++) { var rc = L.rects[i]; if (x > rc.x - 14 && x < rc.x + rc.w + 14 && y > rc.y - 14 && y < rc.y + rc.h + 14) bad = true; }
      for (i = 0; i < S.men.length; i++) if (S.men[i] !== build && Math.hypot(x - S.men[i].x, y - S.men[i].y) < S.men[i].parts[0] + 16) bad = true;
      for (i = 0; i < S.vents.length; i++) if (Math.hypot(x - S.vents[i].x, y - S.vents[i].y) < S.vents[i].R + 12) bad = true;
      if (!bad) return [x, y];
      if (dist < bestD) { bestD = dist; best = [x, y]; }
    }
    return best || [L.start[0], L.start[1]];
  }

  function tryPlace(g, b, w, st) {
    var bd = S.build, n = bd.parts.length, d = Math.hypot(b.x - bd.x, b.y - bd.y);
    var touching = n === 0 ? d < (S.L.giant ? 30 : 22) : d < b.r + bd.parts[0] * 0.95 + 3;
    if (!touching || b.spawnT > 0) return;
    if (st === 'small') {
      if (b.msgCd <= 0) { b.msgCd = 1.4; g.fx.text(bd.x, bd.y - 30, 'Too small: grow to the ring', COL.cyan, 14); g.sfx('miss'); }
      return;
    }
    var r = b.r, trimmed = st === 'big', fit;
    if (trimmed) { r = w.max; fit = 0.5; callout('trim'); }
    else fit = 1 + (r - w.min) / Math.max(0.01, w.max - w.min);
    var perfect = !trimmed && (r - w.min) / Math.max(0.01, w.max - w.min) >= 0.8;
    var pts = Math.round(r * r * 0.4 * fit * stageMul(S.stage) * (bd.carrot ? 2 : 1));
    if (perfect) { S.streak++; S.perfects++; pts += 40 + 20 * Math.min(10, S.streak); } else S.streak = 0;
    bd.parts.push(r); bd.anim.push(0); bd.pts += pts;
    g.addScore(pts);
    var topY = partY(bd, n);
    g.fx.text(bd.x, topY - r - 16, (perfect ? 'PERFECT ' : trimmed ? 'TRIMMED ' : '') + '+' + pts, perfect ? COL.gold : trimmed ? COL.pink : '#ffffff', perfect ? 22 : 18);
    if (perfect && S.streak > 1) g.fx.text(bd.x, topY - r - 38, 'Perfect streak x' + S.streak, COL.gold, 14);
    g.fx.burst(bd.x, topY, perfect ? COL.gold : '#dfe8ff', perfect ? 26 : 16, 200, 3, 0.6);
    g.fx.shake(2 + r / 10, 0.2);
    snd.place(n); if (perfect) snd.perfect();
    g.buzz(30);
    if (n === 0) S.men.push(bd);
    if (bd.parts.length === 3) completeSnowman(g, bd);
    var spn = spawnPoint(bd);
    S.ball = newBall(spn[0], spn[1]);
    g.fx.burst(spn[0], spn[1], '#ffffff', 10, 90, 2.2, 0.4); snd.poof();
    if (bd.parts.length === 3 && S.phase === 'play') { S.ball.spawnT = 0.6; }
  }

  function completeSnowman(g, bd) {
    bd.done = true; bd.doneT = 0;
    var bonus = Math.round((S.L.giant ? 1500 : 150 + 40 * Math.min(12, S.stage)) * (bd.carrot ? 2 : 1));
    g.addScore(bonus);
    S.built++; S.total++;
    g.stat('built', S.total);
    snd.done();
    g.fx.ring(bd.x, bd.y - 30, bd.scarf, 90, 0.6);
    for (var i = 0; i < 4; i++) g.fx.spray(bd.x, bd.y - 40, SCARF[i], 8, -Math.PI / 2, 2.2, 260, 240);
    if (S.built >= S.L.goal) {
      var tb = Math.round(S.time * 5 * stageMul(S.stage));
      g.addScore(tb);
      S.phase = 'clear'; S.phaseT = 0;
      S.stageStats = { tb: tb };
      if (S.L.giant) banner('THE GIANT STANDS!', 'Time bonus +' + tb, COL.gold, 2.6);
      else banner(isEncore(S.stage) ? 'ENCORE CLEAR' : 'YARD CLEAR!', 'Time bonus +' + tb, COL.green, 2.6);
      g.sfx('win');
      S.carrot = null;
    } else {
      banner('SNOWMAN!', '+' + bonus + (bd.carrot ? ' · gold carrot x2' : '') + ' · ' + (S.L.goal - S.built) + ' to go', bd.carrot ? COL.gold : COL.green, 1.3);
      S.build = newBuild(S.built);
    }
  }

  function updateMen(dt) {
    for (var i = 0; i < S.men.length; i++) {
      var m = S.men[i];
      for (var j = 0; j < m.anim.length; j++) m.anim[j] = Math.min(1, m.anim[j] + dt * 3.2);
      if (m.done) m.doneT += dt;
    }
  }

  function updateVents(g, dt) {
    for (var i = 0; i < S.vents.length; i++) {
      var v = S.vents[i];
      v.ph = (v.ph + dt) % 4;
      var was = v.on;
      v.on = v.ph > 2.6;           /* rest 2.6 s (last 0.5 s glowing), puff 1.4 s */
      v.warn = v.ph > 2.1 && !v.on;
      if (v.on && !was) { TA.tone({ noise: true, f: 1200, f2: 4000, d: 0.3, v: 0.06, hp: true }); if (!S.seen.vent) callout('vent'); }
      if (v.on && Math.random() < 0.6) g.fx.spray(v.x + (Math.random() - 0.5) * 20, v.y, '#ffd2b8', 1, -Math.PI / 2, 0.6, 90, -30);
    }
  }

  function updateCarrot(g, dt) {
    if (!S.L.carrot) return;
    var b = S.ball;
    if (S.carrot) {
      S.carrot.t += dt;
      if (S.carrot.t > S.carrot.life) { S.carrot = null; S.carrotT = 10 + S.rng() * 8; return; }
      if (Math.hypot(b.x - S.carrot.x, b.y - S.carrot.y) < b.r + 12) {
        S.build.carrot = true;
        g.fx.burst(S.carrot.x, S.carrot.y, COL.gold, 22, 220, 3, 0.6); g.fx.text(S.carrot.x, S.carrot.y - 18, 'GOLD CARROT x2', COL.gold, 18);
        g.sfx('power'); S.carrot = null; S.carrotT = 16 + S.rng() * 8;
      }
      return;
    }
    if (S.build.carrot) return;
    S.carrotT -= dt;
    if (S.carrotT > 0) return;
    /* a spot on snow, clear of hazards and things, a fair way from the ball */
    for (var tries = 0; tries < 40; tries++) {
      var x = YL + 30 + S.rng() * (YR - YL - 60), y = YT + 40 + S.rng() * (YB - YT - 80);
      if (Math.hypot(x - b.x, y - b.y) < 90) continue;
      if (!clearSpot(x, y, 16)) continue;
      S.carrot = { x: x, y: y, t: 0, life: 12 };
      callout('carrot');
      TA.tone({ f: 1046, f2: 1568, d: 0.18, type: 'triangle', v: 0.12 });
      return;
    }
    S.carrotT = 2;
  }
  function clearSpot(x, y, pad) {
    var L = S.L, i;
    if (x < YL + pad || x > YR - pad || y < YT + pad || y > YB - pad) return false;
    for (i = 0; i < L.lamps.length; i++) if (Math.hypot(x - L.lamps[i][0], y - L.lamps[i][1]) < L.lamps[i][2] + pad * 0.5) return false;
    for (i = 0; i < L.puddles.length; i++) if (inPuddle(x, y, [L.puddles[i][0], L.puddles[i][1], L.puddles[i][2] + pad, L.puddles[i][3] + pad])) return false;
    for (i = 0; i < L.trees.length; i++) if (Math.hypot(x - L.trees[i][0], y - L.trees[i][1]) < L.trees[i][2] + pad) return false;
    for (i = 0; i < L.rects.length; i++) { var rc = L.rects[i]; if (x > rc.x - pad && x < rc.x + rc.w + pad && y > rc.y - pad && y < rc.y + rc.h + pad) return false; }
    for (i = 0; i < S.men.length; i++) if (Math.hypot(x - S.men[i].x, y - S.men[i].y) < S.men[i].parts[0] + pad + 10) return false;
    if (Math.hypot(x - S.build.x, y - S.build.y) < 50) return false;
    for (i = 0; i < S.vents.length; i++) if (Math.hypot(x - S.vents[i].x, y - S.vents[i].y) < S.vents[i].R + pad) return false;
    return true;
  }

  /* the dog: a warning line, then a dash across the yard */
  function updateDog(g, dt) {
    if (!S.L.dog) return;
    var b = S.ball;
    if (!S.dog) {
      S.dogT -= dt;
      if (S.dogT > 0) return;
      /* run along a line through (near) the ball, entering from one side */
      var horiz = S.rng() < 0.6, off = (S.rng() - 0.5) * 50, sx, sy, ex, ey;
      if (horiz) { var yy = C(b.y + off, YT + 20, YB - 20), lr = S.rng() < 0.5; sx = lr ? -30 : W + 30; ex = lr ? W + 30 : -30; sy = yy; ey = C(yy + (S.rng() - 0.5) * 120, YT + 20, YB - 20); }
      else { var xx = C(b.x + off, YL + 20, YR - 20), tb = S.rng() < 0.5; sy = tb ? -30 : 630; ey = tb ? 630 : -30; sx = xx; ex = C(xx + (S.rng() - 0.5) * 100, YL + 20, YR - 20); }
      S.dog = { sx: sx, sy: sy, ex: ex, ey: ey, t: 0, warn: 1.7, x: sx, y: sy, a: Math.atan2(ey - sy, ex - sx), len: Math.hypot(ex - sx, ey - sy), hit: false };
      snd.bark();
      callout('dog');
      return;
    }
    var dg = S.dog;
    dg.t += dt;
    if (dg.t < dg.warn) return;
    var run = (dg.t - dg.warn) * 250, k = run / dg.len;
    var px = dg.x, py = dg.y;
    dg.x = dg.sx + (dg.ex - dg.sx) * k; dg.y = dg.sy + (dg.ey - dg.sy) * k;
    /* paws pack a thin strip of snow */
    var steps = Math.ceil(Math.hypot(dg.x - px, dg.y - py) / 4);
    for (var s = 0; s < steps; s++) gather(px + (dg.x - px) * s / steps, py + (dg.y - py) * s / steps, 4);
    if (Math.random() < 0.4) g.fx.spray(dg.x, dg.y, '#dfe8ff', 1, dg.a + Math.PI, 0.8, 80, 0);
    if (!dg.hit && b.spawnT <= 0 && Math.hypot(b.x - dg.x, b.y - dg.y) < b.r + 11) {
      dg.hit = true;
      var lost = Math.max(2, b.r * 0.18);
      b.r = Math.max(R0, b.r - lost);
      b.vx += Math.cos(dg.a) * 200; b.vy += Math.sin(dg.a) * 200;
      g.fx.burst(b.x, b.y, '#e6eeff', 20, 220, 3, 0.6); g.fx.text(b.x, b.y - b.r - 14, 'Woof!', COL.pink, 18);
      g.fx.shake(5, 0.25); g.sfx('hit'); snd.bark(); g.buzz(50);
    }
    if (k >= 1) { S.dog = null; S.dogT = 9 + S.rng() * 6; }
  }

  function finish(g) {
    var st = isEncore(S.stage) ? 'Encore ' + (S.stage - FINAL) : 'Stage ' + S.stage;
    g.over({
      title: S.won ? 'Yard closed' : 'Out of hearts',
      message: S.won ? 'You built the Giant and ' + (S.total - 1 - countFinalMen()) + ' Encore snowmen. Chase a bigger score!' :
        'You built ' + S.total + ' snowm' + (S.total === 1 ? 'an' : 'en') + (S.stage === FINAL ? ' and reached the Giant yard. So close!' : ' and reached ' + st + '. The Giant waits at Stage ' + FINAL + '.'),
      stats: [['Reached', st], ['Snowmen', S.total], ['Perfect parts', S.perfects], ['Biggest ball', Math.round(S.bestR * 2) + ' cm']],
      delay: 900
    });
  }
  function countFinalMen() { var n = 0; for (var i = 0; i < FINAL - 1; i++) n += YARDS[i].goal; return n; }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    if (!S) return;
    var t = clock, L = S.L, i;
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
    if (snowDirty) paintSnow();
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(snowBig, 0, 0, 200, 300, 0, 0, W, 600);
    ctx.restore();
    /* moonlight: a soft cool wash from the top left, darker corners */
    var mg = ctx.createRadialGradient(110, 90, 40, 200, 300, 460);
    mg.addColorStop(0, 'rgba(77,141,255,0.10)'); mg.addColorStop(0.6, 'rgba(8,10,18,0)'); mg.addColorStop(1, 'rgba(8,10,18,0.5)');
    ctx.fillStyle = mg; ctx.fillRect(0, 0, W, 600);
    drawSparkles(ctx, t);
    drawSlopes(ctx, t);
    drawPuddles(ctx, t);
    drawBarePebbles(ctx);
    drawVents(ctx, t);
    drawLamps(ctx, t, false);
    drawFence(ctx);
    drawRects(ctx);
    drawSpot(ctx, t);
    if (S.dog && S.dog.t < S.dog.warn) drawDogWarn(ctx, t);
    drawCarrot(ctx, t);
    /* y-sorted: trees, snowmen, ball, dog */
    var list = [];
    for (i = 0; i < L.trees.length; i++) list.push({ y: L.trees[i][1], f: drawTree, a: L.trees[i] });
    for (i = 0; i < S.men.length; i++) list.push({ y: S.men[i].y, f: drawSnowman, a: S.men[i] });
    if (S.ball && S.phase !== 'dead') list.push({ y: S.ball.y, f: drawBall, a: S.ball });
    if (S.dog && S.dog.t >= S.dog.warn) list.push({ y: S.dog.y, f: drawDog, a: S.dog });
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) list[i].f(ctx, list[i].a, t);
    drawGhost(ctx, t);
    drawLamps(ctx, t, true);
    drawFlakes(ctx, t);
    if (S.ball && S.phase === 'play') drawSizeGuide(ctx, S.ball, t);
  }

  function drawSparkles(ctx, t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < sparkles.length; i++) {
      var s = sparkles[i], c = cellAt(s.x, s.y);
      if (c < 0 || cellK[c] !== 0 || snow[c] < 0.75) continue;
      var a = Math.pow(Math.max(0, Math.sin(t * s.s * 1.7 + s.p)), 6);
      if (a < 0.05) continue;
      ctx.globalAlpha = a * 0.9; ctx.fillStyle = i % 5 === 0 ? COL.cyan : '#ffffff';
      ctx.fillRect(s.x - 0.6, s.y - 2.2, 1.2, 4.4); ctx.fillRect(s.x - 2.2, s.y - 0.6, 4.4, 1.2);
    }
    ctx.restore();
  }
  function drawBarePebbles(ctx) {
    var L = S.L;
    ctx.save();
    for (var i = 0; i < L.bare.length; i++) {
      var b = L.bare[i];
      ctx.strokeStyle = 'rgba(201,162,122,0.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 7]);
      if (b.t === 'disc') { ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 2, 0, TAU); ctx.stroke(); }
      else { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); b.pts.forEach(function (p, j) { if (j) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.lineWidth = 2; ctx.stroke(); }
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function drawSlopes(ctx, t) {
    var L = S.L;
    for (var i = 0; i < L.slopes.length; i++) {
      var s = L.slopes[i];
      ctx.save();
      ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip();
      ctx.fillStyle = 'rgba(139,92,246,0.10)'; ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.translate(s.x + s.w / 2, s.y + s.h / 2); ctx.rotate(s.a);
      var span = Math.max(s.w, s.h) * 1.2, off = (t * 40) % 36;
      ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (var x = -span; x < span; x += 36) for (var y = -span; y < span; y += 30) {
        var px = x + off;
        ctx.beginPath(); ctx.moveTo(px - 6, y - 7); ctx.lineTo(px + 2, y); ctx.lineTo(px - 6, y + 7); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(139,92,246,0.4)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
      ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1); ctx.setLineDash([]);
    }
  }
  function drawPuddles(ctx, t) {
    var L = S.L;
    for (var i = 0; i < L.puddles.length; i++) {
      var p = L.puddles[i];
      ctx.save(); ctx.translate(p[0], p[1]);
      var gr = ctx.createRadialGradient(-p[2] * 0.3, -p[3] * 0.3, 2, 0, 0, p[2]);
      gr.addColorStop(0, '#1f4f86'); gr.addColorStop(1, '#0c1a38');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, p[2], p[3], 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(200,240,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, p[2] + 2, p[3] + 2, 0, 3.6, 4.6); ctx.stroke();
      for (var k = 0; k < 2; k++) {
        var ph = (t * 0.6 + k * 0.5 + i * 0.3) % 1;
        ctx.globalAlpha = (1 - ph) * 0.5; ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(p[2] * 0.2 * (k ? -1 : 1), 0, p[2] * 0.6 * ph, p[3] * 0.6 * ph, 0, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
  }
  function drawVents(ctx, t) {
    for (var i = 0; i < S.vents.length; i++) {
      var v = S.vents[i];
      var heat = v.on ? 1 : v.warn ? 0.5 + 0.5 * Math.sin(t * 20) : 0.15;
      glow(ctx, v.x, v.y, v.R * 1.5, '#ff7a59', 0.25 + heat * 0.55);
      ctx.fillStyle = '#1a1420'; TA.rrect(ctx, v.x - 15, v.y - 15, 30, 30, 4); ctx.fill();
      ctx.strokeStyle = hexA('#ff9f7a', 0.4 + heat * 0.6); ctx.lineWidth = 2; ctx.stroke();
      ctx.lineWidth = 2;
      for (var k = -9; k <= 9; k += 6) { ctx.beginPath(); ctx.moveTo(v.x + k, v.y - 10); ctx.lineTo(v.x + k, v.y + 10); ctx.stroke(); }
      if (v.on) {
        ctx.strokeStyle = 'rgba(255,210,184,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.arc(v.x, v.y, v.R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
    }
  }
  function drawLamps(ctx, t, top) {
    var L = S.L;
    for (var i = 0; i < L.lamps.length; i++) {
      var l = L.lamps[i], fl = 0.92 + 0.08 * Math.sin(t * 9 + i * 2) * Math.sin(t * 3.1 + i);
      if (!top) {
        /* warm light pool: tints the snow orange-gold (additive light would vanish on white snow) */
        var lg = ctx.createRadialGradient(l[0], l[1], 4, l[0], l[1], l[2] * 1.2);
        lg.addColorStop(0, 'rgba(255,205,120,' + (0.62 * fl) + ')'); lg.addColorStop(0.55, 'rgba(255,165,70,' + (0.3 * fl) + ')'); lg.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(l[0], l[1], l[2] * 1.2, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,209,102,0.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 8]);
        ctx.beginPath(); ctx.arc(l[0], l[1], l[2], 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(l[0] + 4, l[1] + 5, 8, 5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2b2f45'; ctx.beginPath(); ctx.arc(l[0], l[1], 8, 0, TAU); ctx.fill();
        ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.stroke();
        glow(ctx, l[0], l[1], 16, '#fff1c2', 0.9 * fl);
        ctx.fillStyle = '#fff6da'; ctx.beginPath(); ctx.arc(l[0], l[1], 4, 0, TAU); ctx.fill();
      }
    }
  }
  function drawFence(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 6;
    ctx.strokeRect(YL - 4, YT - 4, YR - YL + 8, YB - YT + 8);
    ctx.strokeStyle = '#3b2f52'; ctx.lineWidth = 4;
    ctx.strokeRect(YL - 3, YT - 3, YR - YL + 6, YB - YT + 6);
    ctx.strokeStyle = COL.violet; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.8;
    ctx.strokeRect(YL - 0.5, YT - 0.5, YR - YL + 1, YB - YT + 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#4a3a66';
    for (var x = YL; x <= YR + 1; x += 47) { post(x, YT - 3); post(x, YB + 3); }
    for (var y = YT + 47; y < YB; y += 48) { post(YL - 3, y); post(YR + 3, y); }
    ctx.restore();
    function post(x, y) {
      ctx.fillStyle = '#4a3a66'; ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = '#eef3ff'; ctx.fillRect(x - 4, y - 4, 8, 3);
    }
  }
  function drawRects(ctx) {
    var L = S.L;
    for (var i = 0; i < L.rects.length; i++) {
      var r = L.rects[i];
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(r.x + 4, r.y + 5, r.w, r.h);
      if (r.k === 'bench') {
        ctx.fillStyle = '#5b4370'; TA.rrect(ctx, r.x, r.y, r.w, r.h, 3); ctx.fill();
        ctx.fillStyle = '#eef3ff'; TA.rrect(ctx, r.x + 2, r.y + 1, r.w - 4, r.h * 0.45, 3); ctx.fill();
        ctx.strokeStyle = COL.pink; ctx.lineWidth = 1.2; TA.rrect(ctx, r.x, r.y, r.w, r.h, 3); ctx.stroke();
      } else {
        ctx.fillStyle = '#3b2f52'; ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = COL.violet; ctx.lineWidth = 1.2; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        var vert = r.h > r.w, n = Math.max(2, Math.round((vert ? r.h : r.w) / 24));
        for (var k = 0; k <= n; k++) {
          var px = vert ? r.x + r.w / 2 : r.x + k * r.w / n, py = vert ? r.y + k * r.h / n : r.y + r.h / 2;
          ctx.fillStyle = '#4a3a66'; ctx.fillRect(px - 4, py - 4, 8, 8);
          ctx.fillStyle = '#eef3ff'; ctx.fillRect(px - 4, py - 4, 8, 3);
        }
      }
    }
  }
  function partY(bd, i) {
    /* stacked parts: each sits a little into the one below (3/4 view) */
    var y = bd.y;
    for (var k = 1; k <= i; k++) y -= (bd.parts[k - 1] + bd.parts[k]) * 0.62;
    return y;
  }
  function drawSpot(ctx, t) {
    if (S.phase === 'clear' || S.phase === 'victory' || !S.build || S.build.done) return;
    var bd = S.build, n = bd.parts.length, w = curWindow(), b = S.ball;
    var st = b ? sizeState(b.r, w) : 'small', col = st === 'ready' ? COL.green : st === 'big' ? COL.pink : COL.cyan;
    var pulse = 0.5 + 0.5 * Math.sin(t * 4);
    if (n === 0) {
      var R = S.L.giant ? 44 : 30;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, bd.x, bd.y, R * 2, col, 0.25 + pulse * 0.2);
      ctx.restore();
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(bd.x, bd.y, R + pulse * 3, 0, TAU); ctx.stroke();
      ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.arc(bd.x, bd.y, w.min, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(bd.x, bd.y, w.max, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      /* little snowman sign in the middle */
      ctx.fillStyle = hexA(col, 0.85);
      ctx.beginPath(); ctx.arc(bd.x, bd.y + 5, 6, 0, TAU); ctx.arc(bd.x, bd.y - 4, 4.4, 0, TAU); ctx.arc(bd.x, bd.y - 11, 3.2, 0, TAU); ctx.fill();
    }
  }
  function drawGhost(ctx, t) {
    if (S.phase === 'clear' || S.phase === 'victory' || !S.build || S.build.done) return;
    var bd = S.build, n = bd.parts.length, w = curWindow(), b = S.ball;
    var st = b ? sizeState(b.r, w) : 'small', col = st === 'ready' ? COL.green : st === 'big' ? COL.pink : COL.cyan;
    var pulse = 0.5 + 0.5 * Math.sin(t * 4);
    if (n > 0) {
      /* ghost of the next part, sized to the window */
      var gy = partY({ y: bd.y, parts: bd.parts.concat([(w.min + w.max) / 2]) }, n);
      ctx.save();
      ctx.globalAlpha = 0.45 + pulse * 0.35; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(bd.x, gy, (w.min + w.max) / 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
  }
  function drawTree(ctx, tr, t) {
    var x = tr[0], y = tr[1], r = tr[2];
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.45, r * 1.05, r * 0.8, 0, 0, TAU); ctx.fill();
    var layers = [[1, '#123526'], [0.74, '#1a4a34'], [0.48, '#226043']];
    for (var k = 0; k < layers.length; k++) {
      var rr = r * layers[k][0];
      ctx.fillStyle = layers[k][1]; ctx.beginPath();
      for (var j = 0; j < 16; j++) { var a = j / 16 * TAU + k * 0.3, q = j % 2 ? rr * 0.72 : rr; ctx.lineTo(x + Math.cos(a) * q, y - k * r * 0.12 + Math.sin(a) * q); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(236,243,255,0.85)';
      for (var s = 0; s < 4; s++) { var aa = s / 4 * TAU + k + 0.6; ctx.beginPath(); ctx.arc(x + Math.cos(aa) * rr * 0.62, y - k * r * 0.12 + Math.sin(aa) * rr * 0.62, rr * 0.16, 0, TAU); ctx.fill(); }
    }
    ctx.strokeStyle = 'rgba(163,230,53,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#eef3ff'; ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 0.14, 0, TAU); ctx.fill();
  }
  function sphere(ctx, x, y, r, tint) {
    var gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, tint || '#dfe8ff'); gr.addColorStop(1, '#8796c8');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function drawSnowman(ctx, m, t) {
    var x = m.x, n = m.parts.length, i;
    var bob = m.done ? Math.sin(m.doneT * 3 + x) * 1.2 : 0;
    var wig = m.done && m.doneT < 1.2 ? Math.sin(m.doneT * 18) * (1.2 - m.doneT) * 0.15 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + m.parts[0] * 0.25, m.y + m.parts[0] * 0.55, m.parts[0] * 1.05, m.parts[0] * 0.5, 0, 0, TAU); ctx.fill();
    if (m.carrot) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, m.y - 20, m.parts[0] * 2.4, COL.gold, 0.25); ctx.restore(); }
    ctx.save();
    ctx.translate(x, m.y); ctx.rotate(wig); ctx.translate(-x, -m.y);
    for (i = 0; i < n; i++) {
      var r = m.parts[i], a = m.anim[i], drop = (1 - TA.ease(a)) * 40, sq = a < 1 ? 1 + Math.sin(a * Math.PI) * 0.12 : 1;
      var y = partY(m, i) - drop + (i ? bob * i : 0);
      ctx.save(); ctx.translate(x, y); ctx.scale(sq, 1 / sq);
      sphere(ctx, 0, 0, r);
      ctx.restore();
      if (i === 1) {
        /* arms and buttons */
        ctx.strokeStyle = '#6b4a35'; ctx.lineWidth = Math.max(2, r * 0.1); ctx.lineCap = 'round';
        var wave = m.done ? Math.sin(m.doneT * 6) * 0.25 : 0;
        ctx.beginPath(); ctx.moveTo(x - r * 0.8, y); ctx.lineTo(x - r * 1.7, y - r * (0.6 + wave)); ctx.moveTo(x - r * 1.45, y - r * (0.5 + wave * 0.8)); ctx.lineTo(x - r * 1.6, y - r * (0.95 + wave)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + r * 0.8, y); ctx.lineTo(x + r * 1.7, y - r * (0.6 - wave)); ctx.stroke();
        ctx.fillStyle = '#1d2033';
        for (var bt = -1; bt <= 1; bt++) { ctx.beginPath(); ctx.arc(x, y + bt * r * 0.36, Math.max(1.5, r * 0.09), 0, TAU); ctx.fill(); }
      }
      if (i === 2) {
        /* scarf at the neck, face */
        var sy = y + r * 0.82;
        ctx.fillStyle = m.scarf; TA.rrect(ctx, x - r * 0.95, sy - r * 0.2, r * 1.9, r * 0.38, r * 0.18); ctx.fill();
        ctx.fillRect(x + r * 0.35, sy, r * 0.34, r * 0.8);
        ctx.fillStyle = '#1d2033';
        var blink = m.done && (m.doneT % 3.4) > 3.25;
        if (blink) { ctx.fillRect(x - r * 0.42, y - r * 0.2, r * 0.26, 1.5); ctx.fillRect(x + r * 0.16, y - r * 0.2, r * 0.26, 1.5); }
        else { ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.2, Math.max(1.4, r * 0.11), 0, TAU); ctx.arc(x + r * 0.3, y - r * 0.2, Math.max(1.4, r * 0.11), 0, TAU); ctx.fill(); }
        for (var sm = -2; sm <= 2; sm++) { ctx.beginPath(); ctx.arc(x + sm * r * 0.16, y + r * 0.38 + Math.abs(sm) * -r * 0.06, Math.max(1, r * 0.06), 0, TAU); ctx.fill(); }
        ctx.fillStyle = m.carrot ? COL.gold : '#ff8a3d';
        if (m.carrot) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + r * 0.3, y + r * 0.08, r * 0.9, COL.gold, 0.7); ctx.restore(); }
        ctx.beginPath(); ctx.moveTo(x, y - r * 0.02); ctx.lineTo(x + r * 0.75, y + r * 0.1); ctx.lineTo(x, y + r * 0.2); ctx.closePath(); ctx.fill();
        if (m.done) {
          /* top hat */
          var hy = y - r * 0.78, hp = TA.ease(Math.min(1, m.doneT * 2.5)), hd = (1 - hp) * 30;
          ctx.fillStyle = '#241a3a'; ctx.fillRect(x - r * 0.85, hy - hd - r * 0.12, r * 1.7, r * 0.2);
          ctx.fillRect(x - r * 0.55, hy - hd - r * 0.95, r * 1.1, r * 0.88);
          ctx.fillStyle = m.scarf; ctx.fillRect(x - r * 0.55, hy - hd - r * 0.32, r * 1.1, r * 0.16);
          ctx.strokeStyle = COL.violet; ctx.lineWidth = 1; ctx.strokeRect(x - r * 0.55, hy - hd - r * 0.95, r * 1.1, r * 0.88);
        }
      }
    }
    ctx.restore();
  }
  function drawBall(ctx, b, t) {
    var sc = b.spawnT > 0 ? 1 - C(b.spawnT / 0.35, 0, 1) * 0.6 : 1, r = Math.max(1, b.r * sc);
    ctx.fillStyle = 'rgba(8,10,30,0.4)'; ctx.beginPath(); ctx.ellipse(b.x + r * 0.25, b.y + r * 0.35, r * 1.02, r * 0.78, 0, 0, TAU); ctx.fill();
    var w = curWindow(), st = sizeState(b.r, w), col = st === 'ready' ? COL.green : st === 'big' ? COL.pink : COL.cyan;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, r * 1.6, col, st === 'ready' ? 0.45 : 0.22); ctx.restore();
    sphere(ctx, b.x, b.y, r, b.wet ? '#bcd6f5' : '#e1e9ff');
    /* rolling speckles */
    ctx.fillStyle = 'rgba(105,120,175,0.55)';
    for (var i = 0; i < b.pts.length; i++) {
      var p = b.pts[i];
      if (p[2] < 0.1) continue;
      ctx.globalAlpha = Math.min(1, p[2] * 1.5) * 0.8;
      ctx.beginPath(); ctx.ellipse(b.x + p[0] * r * 0.92, b.y + p[1] * r * 0.92, Math.max(0.8, r * 0.07), Math.max(0.6, r * 0.07 * p[2]), Math.atan2(p[1], p[0]), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = hexA(col, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.stroke();
  }
  /* rings at the window's min and max size around the ball, and an arrow to the spot */
  function drawSizeGuide(ctx, b, t) {
    if (b.spawnT > 0) return;
    var w = curWindow(), st = sizeState(b.r, w), col = st === 'ready' ? COL.green : st === 'big' ? COL.pink : COL.cyan;
    ctx.save();
    ctx.globalAlpha = 0.16; ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(b.x, b.y, w.max, 0, TAU); ctx.arc(b.x, b.y, w.min, 0, TAU, true); ctx.fill();
    ctx.globalAlpha = 0.75; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(b.x, b.y, w.min, 0, TAU); ctx.stroke();
    ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(b.x, b.y, w.max, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (st !== 'small' && S.build) {
      var a = Math.atan2(S.build.y - b.y, S.build.x - b.x), d = Math.hypot(S.build.x - b.x, S.build.y - b.y);
      if (d > b.r + 40) {
        var rr = Math.max(w.max, b.r) + 10 + Math.sin(t * 8) * 3, ax = b.x + Math.cos(a) * rr, ay = b.y + Math.sin(a) * rr;
        ctx.globalAlpha = 0.95; ctx.fillStyle = col;
        ctx.translate(ax, ay); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-5, -8); ctx.lineTo(-1, 0); ctx.lineTo(-5, 8); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawCarrot(ctx, t) {
    var c = S.carrot;
    if (!c) return;
    if (c.life - c.t < 3 && Math.floor(c.t * 8) % 2) return;
    var y = c.y + Math.sin(t * 4) * 3;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, c.x, y, 30, COL.gold, 0.8); ctx.restore();
    ctx.save(); ctx.translate(c.x, y); ctx.rotate(-0.7 + Math.sin(t * 3) * 0.15);
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(5, -10); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b8862a'; ctx.lineWidth = 1; for (var k = -4; k < 8; k += 5) { ctx.beginPath(); ctx.moveTo(-3, k); ctx.lineTo(2, k + 1); ctx.stroke(); }
    ctx.fillStyle = COL.green; ctx.beginPath(); ctx.ellipse(-3, -13, 2.5, 5, -0.4, 0, TAU); ctx.ellipse(3, -13, 2.5, 5, 0.4, 0, TAU); ctx.fill();
    ctx.restore();
    /* timer ring */
    ctx.strokeStyle = hexA(COL.gold, 0.7); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, y, 17, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - c.t / c.life)); ctx.stroke();
  }
  function drawDogWarn(ctx, t) {
    var d = S.dog, k = d.t / d.warn;
    ctx.save();
    ctx.strokeStyle = COL.pink; ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 10)); ctx.lineWidth = 3 + k * 4;
    ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.moveTo(d.sx, d.sy); ctx.lineTo(d.ex, d.ey); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    var px = C(d.sx, YL + 16, YR - 16), py = C(d.sy, YT + 16, YB - 16);
    ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(px, py, 13, 0, TAU); ctx.fill();
    TA.text(ctx, '!', px, py + 1, 18, '#080A12', 'center', '900');
    ctx.restore();
  }
  function drawDog(ctx, d, t) {
    var leg = Math.sin(t * 30);
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(3, 6, 16, 7, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7a4f2c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(8 + leg * 6, -10); ctx.moveTo(8, 5); ctx.lineTo(8 - leg * 6, 10);
    ctx.moveTo(-8, -5); ctx.lineTo(-8 - leg * 6, -10); ctx.moveTo(-8, 5); ctx.lineTo(-8 + leg * 6, 10); ctx.stroke();
    ctx.strokeStyle = '#c98a4b'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.quadraticCurveTo(-20, Math.sin(t * 25) * 7, -24, Math.sin(t * 25 + 1) * 9); ctx.stroke();
    ctx.fillStyle = '#c98a4b'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e2ad73'; ctx.beginPath(); ctx.ellipse(-2, 0, 8, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.pink; ctx.fillRect(10, -5, 3, 10);
    ctx.fillStyle = '#c98a4b'; ctx.beginPath(); ctx.arc(17, 0, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7a4f2c'; ctx.beginPath(); ctx.ellipse(14, -7, 4, 2.5, 0.5, 0, TAU); ctx.ellipse(14, 7, 4, 2.5, -0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1d2033'; ctx.beginPath(); ctx.arc(24, 0, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -2.6, 1.2, 0, TAU); ctx.arc(19, 2.6, 1.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawFlakes(ctx, t) {
    var heavy = S.L && S.L.flurry, n = heavy ? flakes.length : 60;
    ctx.save(); ctx.fillStyle = '#ffffff';
    for (var i = 0; i < n; i++) {
      var f = flakes[i], y = (f.y + t * f.s * (heavy ? 1.6 : 1)) % 600, x = (f.x + Math.sin(t * 0.8 + f.p) * 14 + W) % W;
      ctx.globalAlpha = (heavy ? 0.75 : 0.5) * (0.4 + f.r / 2.2);
      ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* HUD strip, callouts, banners, stage card, thumb stick */
  function drawTop(g, ctx) {
    if (!S) return;
    var t = clock;
    drawHud(ctx, t);
    if (S.anchor && S.phase === 'play' && S.input !== 'mouse') drawStick(ctx);
    if (S.callout && S.phase === 'play') drawCallout(ctx);
    if (S.bannerT > 0 && S.phase !== 'card') {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - 2) * 0.3;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.55)'; TA.rrect(ctx, 40, 248, 320, 76, 16); ctx.fill();
      TA.text(ctx, S.banner, W / 2, 276, Math.round(28 * sc), S.bannerCol);
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, 306, 15, '#dfe6ff', 'center', '700');
      ctx.restore();
    }
    if (S.phase === 'card') drawCard(ctx, g);
    if (S.phase === 'victory') drawVictory(ctx);
  }
  function drawHud(ctx, t) {
    var y0 = 600;
    ctx.fillStyle = COL.panel; ctx.fillRect(0, y0, W, H - y0);
    ctx.fillStyle = 'rgba(139,92,246,0.5)'; ctx.fillRect(0, y0, W, 1.5);
    /* goal: snowman icons */
    var goal = S.L.goal;
    TA.text(ctx, stageLabel(S.stage).toUpperCase(), 12, y0 + 11, 11, COL.dim, 'left', '800');
    for (var i = 0; i < goal; i++) {
      var x = 18 + i * 22, y = y0 + 28, on = i < S.built;
      ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(x, y + 4, 6, 0, TAU); ctx.arc(x, y - 4, 4.5, 0, TAU); ctx.fill();
      if (on) { ctx.fillStyle = SCARF[i % SCARF.length]; ctx.fillRect(x - 4.5, y - 0.5, 9, 2); }
    }
    /* size gauge */
    var gx = 118, gw = 150, gy = y0 + 30, w = curWindow(), top = Math.max(w.max * 1.3, w.max + 8), b = S.ball;
    var X = function (r) { return gx + C((r - 6) / (top - 6), 0, 1) * gw; };
    TA.text(ctx, 'NEXT: ' + (S.build && !S.build.done ? PART[S.build.parts.length] : 'DONE'), gx, y0 + 11, 11, COL.dim, 'left', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, gx, gy - 5, gw, 10, 5); ctx.fill();
    ctx.fillStyle = hexA(COL.green, 0.5); ctx.fillRect(X(w.min), gy - 5, X(w.max) - X(w.min), 10);
    ctx.fillStyle = hexA(COL.gold, 0.8); ctx.fillRect(X(w.min + (w.max - w.min) * 0.8), gy - 5, X(w.max) - X(w.min + (w.max - w.min) * 0.8), 10);
    if (b && S.build && !S.build.done) {
      var st = sizeState(b.r, w), col = st === 'ready' ? COL.green : st === 'big' ? COL.pink : COL.cyan, mx = X(b.r);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(mx, gy - 6); ctx.lineTo(mx - 4.5, gy - 11); ctx.lineTo(mx + 4.5, gy - 11); ctx.closePath(); ctx.fill();
      ctx.fillRect(mx - 1.5, gy - 6, 3, 12);
      var lab = st === 'ready' ? 'READY' : st === 'big' ? 'TOO BIG' : 'GROW';
      TA.text(ctx, lab, gx + gw, y0 + 11, 11, col, 'right', '900');
    }
    /* clock and hearts */
    var low = S.time <= 10 && S.phase === 'play';
    TA.text(ctx, fmtTime(S.time), W - 12, y0 + 16, 18, low ? (Math.floor(t * 4) % 2 ? COL.pink : '#ffffff') : '#ffffff', 'right', '900');
    for (var h = 0; h < 3; h++) {
      var hx = W - 16 - h * 15, hy = y0 + 33;
      ctx.fillStyle = h < S.hearts ? COL.pink : 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.arc(hx - 2.6, hy - 1.5, 3.4, 0, TAU); ctx.arc(hx + 2.6, hy - 1.5, 3.4, 0, TAU); ctx.moveTo(hx - 6, hy); ctx.lineTo(hx, hy + 6); ctx.lineTo(hx + 6, hy); ctx.fill();
    }
    /* clock bar */
    var frac = C(S.time / (S.retryTime || S.L.time), 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, y0 + 2, W, 3);
    ctx.fillStyle = low ? COL.pink : COL.cyan; ctx.fillRect(0, y0 + 2, W * frac, 3);
  }
  function drawStick(ctx) {
    var a = S.anchor;
    ctx.save();
    ctx.globalAlpha = 0.28; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(a.x, a.y, 50, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(a.x + S.stick.x * S.stick.mag * 45, a.y + S.stick.y * S.stick.mag * 45, 15, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function wrapLines(ctx, str, maxW, size) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var tryS = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(tryS).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = tryS;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function drawCallout(ctx) {
    var c = S.callout, info = INTRO[c.type], al = C(c.t / 0.2, 0, 1) * C((4.2 - c.t) / 0.4, 0, 1);
    var lines = wrapLines(ctx, info[1], 300, 13), h = 40 + lines.length * 17, y = 104 + (1 - TA.ease(c.t * 4)) * -16;
    ctx.save(); ctx.globalAlpha = al;
    ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, 32, y, 336, h, 14); ctx.fill();
    ctx.strokeStyle = info[2]; ctx.lineWidth = 2; TA.rrect(ctx, 32, y, 336, h, 14); ctx.stroke();
    TA.text(ctx, 'NEW · ' + info[0], W / 2, y + 18, 15, info[2], 'center', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], W / 2, y + 38 + i * 17, 13, '#e7ecff', 'center', '600');
    ctx.restore();
  }
  function drawCard(ctx, g) {
    var k = g.begun ? (S.stage === 1 ? 1 : C(S.phaseT / 0.3, 0, 1)) * C((S.cardDur - S.phaseT) / 0.3, 0, 1) : 1;
    var L = S.L;
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(8,10,18,0.62)'; ctx.fillRect(0, 0, W, 600);
    var y = 230;
    ctx.fillStyle = 'rgba(17,21,34,0.92)'; TA.rrect(ctx, 40, y, 320, 150, 18); ctx.fill();
    ctx.strokeStyle = L.giant ? COL.gold : isEncore(S.stage) ? COL.pink : COL.cyan; ctx.lineWidth = 2; TA.rrect(ctx, 40, y, 320, 150, 18); ctx.stroke();
    TA.text(ctx, (L.giant ? 'FINAL · ' : '') + stageLabel(S.stage).toUpperCase() + (isEncore(S.stage) ? '' : ' OF ' + FINAL), W / 2, y + 26, 13, COL.dim, 'center', '800');
    TA.text(ctx, L.name, W / 2, y + 58, 28, L.giant ? COL.gold : '#ffffff', 'center', '900');
    var goalTxt = L.giant ? 'Build one GIANT snowman' : 'Build ' + L.goal + ' snowm' + (L.goal === 1 ? 'an' : 'en');
    TA.text(ctx, goalTxt, W / 2, y + 94, 17, COL.green, 'center', '800');
    TA.text(ctx, 'in ' + fmtTime(L.time) + (S.stage === 1 ? ' · grow the ball, push it to the ring' : ''), W / 2, y + 122, 13, '#dfe6ff', 'center', '600');
    ctx.restore();
  }
  function drawVictory(ctx) {
    var k = C(S.phaseT / 0.4, 0, 1) * C((4.5 - S.phaseT) / 0.4, 0, 1);
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, 0, W, 600);
    ctx.fillStyle = 'rgba(17,21,34,0.94)'; TA.rrect(ctx, 30, 220, 340, 160, 20); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5; TA.rrect(ctx, 30, 220, 340, 160, 20); ctx.stroke();
    TA.text(ctx, 'YOU BUILT THE GIANT!', W / 2, 262, 25, COL.gold, 'center', '900');
    TA.text(ctx, 'All ' + FINAL + ' yards done · ' + S.total + (S.total === 1 ? ' snowman' : ' snowmen'), W / 2, 298, 15, '#ffffff', 'center', '700');
    TA.text(ctx, 'Encore yards next: score keeps counting', W / 2, 330, 13, COL.cyan, 'center', '700');
    TA.text(ctx, S.hearts < 3 ? '+1 heart' : 'All hearts kept', W / 2, 354, 13, COL.pink, 'center', '700');
    ctx.restore();
  }

  /* ---------- start / idle screen backdrop ---------- */
  function idle(g, dt) {
    clock += dt;
    if (S && S.phase !== 'dead') {
      /* a slow demo roll behind the start card */
      var b = S.ball, a = clock * 0.45;
      b.vx = Math.cos(a) * 60; b.vy = Math.sin(a * 0.8) * 50;
      var ox = b.x, oy = b.y;
      b.x = C(b.x + b.vx * dt, YL + b.r, YR - b.r); b.y = C(b.y + b.vy * dt, YT + b.r, YB - b.r);
      var got = gather(b.x, b.y, b.r * 0.7);
      if (got > 0 && b.r < 18) b.r = Math.sqrt(b.r * b.r + got * 1.0);
      if (Math.hypot(b.x - ox, b.y - oy) > 0) { b.st = ''; }
    }
  }

  /* ---------- input ---------- */
  function down(g, p, e) {
    S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
    if (S.phase === 'card' && S.phaseT > 0.5) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25);
    S.anchor = { x: p.x, y: p.y };
    S.stick = { x: 0, y: 0, mag: 0 };
  }
  function move(g, p) {
    if (!S.anchor || !g.ptr.down) return;
    var dx = p.x - S.anchor.x, dy = p.y - S.anchor.y, l = Math.hypot(dx, dy), max = 50;
    if (l > max) { S.anchor.x = p.x - dx / l * max; S.anchor.y = p.y - dy / l * max; dx = p.x - S.anchor.x; dy = p.y - S.anchor.y; l = max; }
    if (l < 4) { S.stick = { x: 0, y: 0, mag: 0 }; return; }
    S.stick = { x: dx / l, y: dy / l, mag: C((l - 4) / 36, 0, 1) };
  }
  function up() { S.anchor = null; S.stick = { x: 0, y: 0, mag: 0 }; }
  function key(g, code) {
    if ((code === 'Space' || code === 'Enter') && S.phase === 'card' && S.phaseT > 0.5) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25);
  }

  /* hearts come back after the Giant */
  var baseUpdate = update;
  update = function (g, dt, rawDt) {
    var wasVictory = S.phase === 'victory';
    baseUpdate(g, dt, rawDt);
    if (wasVictory && S.phase === 'card') S.hearts = Math.min(3, S.hearts + 1);
  };

  if (/[?&]debug\b/.test(location.search)) window.__snowRoll = function () {
    return { S: S, snow: snow, cellK: cellK, GX: GX, GY: GY, CS: CS, YARDS: YARDS, FINAL: FINAL, windowFor: windowFor, curWindow: curWindow,
      jump: function (n) { setupStage(TA.current, n); }, mirrorYard: mirrorYard, encoreYard: encoreYard, inPuddle: inPuddle, inBare: inBare, fillSnow: fillSnow, freshAround: freshAround, bounds: [YL, YR, YT, YB] };
  };

  TA.run({
    slug: 'snow-roll', width: W, height: H, maxScale: 1.25,
    waitForInput: true,
    coach: 'Drag anywhere to steer the snowball. Grow it on fresh snow, then push it onto the glowing ring.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Eight yards, then the Giant Snowman. After that, Encore yards for score.' },
      { id: 'daily', label: "Today's run", hint: 'The same yards and surprises for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 23,
    setup: function (g) { newRun(g); },
    update: function (g, dt, rawDt) { update(g, dt, rawDt); },
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: down, move: move, up: up, key: key
  });
})();
