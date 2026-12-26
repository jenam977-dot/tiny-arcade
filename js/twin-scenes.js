/* Twin Scenes: spot the differences between two night scenes. The code
   draws each scene from parts (a harbour, a night market, a rooftop garden,
   an orbit station, and a grand festival), so every round is new. On a phone
   held upright the two pictures sit one above the other; tap a difference in
   either one. Each scene has a set number of differences and a timer; a wrong
   tap costs 3 seconds. New kinds of difference arrive one at a time: colour,
   missing, moved, flipped, size and a blinker that fades in and out. A hint
   costs 5 seconds; finding everything fast pays a time bonus. Clear the
   Festival Night grand scene to win, then Encore scenes go on for score.
   Every scene is checked by code: differences are large enough to see,
   never overlap each other, and objects never overlap. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 760, TAU = Math.PI * 2;
  var PW = 380, PH = 300, PX = 10, YA = 10, YB = 382;
  var STRIP = 310, BAR = 692;
  var HINT_COST = 5, WRONG_COST = 3, WRONG_CD = 0.3;
  var GOLD = '#FFD166', PINK = '#F472B6', CYAN = '#35D9F2', VIOLET = '#8B5CF6', GREEN = '#A3E635', BLUE = '#4D8DFF', RED = '#FF5C7A';
  var OUT = '#070812';

  /* ---------- palette for objects (hue used for the colour-change check) ---------- */
  function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mixc(a, b, t) {
    var x = hex(a), y = hex(b);
    return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' + Math.round(x[1] + (y[1] - x[1]) * t) + ',' + Math.round(x[2] + (y[2] - x[2]) * t) + ')';
  }
  var PALC = [['#35D9F2', 188], ['#4D8DFF', 219], ['#8B5CF6', 258], ['#F472B6', 330], ['#FF7A59', 12], ['#FFD166', 42], ['#A3E635', 82]].map(function (p) {
    return { c: p[0], h: p[1], lt: mixc(p[0], '#ffffff', 0.45), dk: mixc(p[0], '#0a0c18', 0.55) };
  });
  function hueDist(a, b) { var d = Math.abs(PALC[a].h - PALC[b].h) % 360; return d > 180 ? 360 - d : d; }

  /* ---------- kinds of difference ---------- */
  var KINDS = ['colour', 'missing', 'moved', 'flip', 'size', 'blink'];
  var KIND = {
    colour: { name: 'Colour change', desc: 'One thing has a different colour.', tip: 'Tip: compare colours one object at a time.' },
    missing: { name: 'Missing object', desc: 'Something is gone from one picture.', tip: 'Tip: count the objects along each row.' },
    moved: { name: 'Moved object', desc: 'Something moved. Tap either spot.', tip: 'Tip: a moved object leaves a gap where it was.' },
    flip: { name: 'Flipped object', desc: 'Something faces the other way.', tip: 'Tip: check which way boats, cats and arrows face.' },
    size: { name: 'Size change', desc: 'Something is bigger or smaller.', tip: 'Tip: size changes hide in plain sight. Compare heights.' },
    blink: { name: 'Blinker', desc: 'Something fades in and out. Watch it.', tip: 'Tip: blinkers fade out every two seconds. Wait a moment.' }
  };

  /* ---------- stages ---------- */
  var ALLK = KINDS.slice();
  var PLAN = [
    { theme: 'harbour', name: 'Moonlit Harbour', n: 3, objs: 10, kinds: ['colour'], nk: 'colour', tpd: 11 },
    { theme: 'market', name: 'Night Market', n: 4, objs: 11, kinds: ['colour', 'missing'], nk: 'missing', tpd: 10 },
    { theme: 'garden', name: 'Rooftop Garden', n: 4, objs: 12, kinds: ['colour', 'missing', 'moved'], nk: 'moved', tpd: 9.5 },
    { theme: 'station', name: 'Orbit Station', n: 5, objs: 13, kinds: ['colour', 'missing', 'moved', 'flip'], nk: 'flip', tpd: 9 },
    { theme: 'harbour', name: 'Fog Pier', n: 5, objs: 14, kinds: ['colour', 'missing', 'moved', 'flip', 'size'], nk: 'size', tpd: 8.5, v: 1 },
    { theme: 'market', name: 'Lantern Lane', n: 5, objs: 14, kinds: ALLK, nk: 'blink', tpd: 8.5, v: 1 },
    { theme: 'garden', name: 'Sky Terrace', n: 6, objs: 15, kinds: ALLK, tpd: 8, v: 1 },
    { theme: 'station', name: 'Dock Ring', n: 6, objs: 16, kinds: ALLK, tpd: 7.5, v: 1 },
    { theme: 'festival', name: 'Festival Night', n: 8, objs: 18, kinds: ALLK, tpd: 7.5, grand: true }
  ];
  var NAMES = { harbour: 'Harbour', market: 'Market', garden: 'Garden', station: 'Station', festival: 'Festival' };
  var ENCORE_THEMES = ['market', 'station', 'harbour', 'garden', 'festival'];
  function specFor(i) {
    if (i < PLAN.length) return PLAN[i];
    var k = i - PLAN.length + 1, th = ENCORE_THEMES[(k - 1) % ENCORE_THEMES.length];
    return { theme: th, name: 'Encore ' + k + ' · ' + NAMES[th], n: Math.min(8, 6 + Math.floor(k / 3)), objs: Math.min(20, 15 + k), kinds: ALLK, tpd: Math.max(3.2, 6.4 - 0.5 * k), encore: k, v: k % 2 };
  }
  function timeFor(spec) { return Math.round((spec.encore ? 8 : 12) + spec.n * spec.tpd); }
  var ACC = { harbour: CYAN, market: PINK, garden: GREEN, station: BLUE, festival: GOLD };

  /* ---------- drawing helpers ---------- */
  function poly(x, p) { x.beginPath(); x.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); }
  function ell(x, cx, cy, rx, ry, rot) { x.beginPath(); x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function circ(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); }
  function rr(x, a, b, w, h, r) { TA.rrect(x, a, b, w, h, r); }
  function fs(x, fill, stroke, lw) { x.fillStyle = fill; x.fill(); if (stroke) { x.lineWidth = lw || 2; x.strokeStyle = stroke; x.stroke(); } }
  function ln(x, a, b, c, d, col, lw) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.strokeStyle = col; x.lineWidth = lw || 2; x.stroke(); }
  function glow(x, cx, cy, r, col, a) { TA.glow(x, cx, cy, r, col, a); }
  var LEAF = '#4fcf74', LEAF2 = '#2f9e57', WOOD = '#6b5340', STEEL = '#8f99c2', WHITE = '#eef1ff';

  /* ---------- object types: half width, half height, mirror-asymmetric, animation ---------- */
  var TY = {};
  function def(name, hw, hh, asym, anim, fn) { TY[name] = { hw: hw, hh: hh, asym: asym, anim: anim || '', draw: fn }; }

  def('gull', 20, 11, true, 'flap', function (x, P, t) {
    var f = Math.sin(t * 7);
    x.fillStyle = P.lt;
    x.beginPath(); x.moveTo(-1, -1); x.quadraticCurveTo(-9, -9 - 2 * f, -17, -3 - 6 * f); x.lineTo(-4, 2); x.closePath(); x.fill();
    poly(x, [-8, 1, -17, -1, -15, 5]); fs(x, P.dk);
    ell(x, 0, 2, 10, 5); fs(x, P.c, OUT, 1.5);
    circ(x, 9, -1, 4.6); fs(x, P.c, OUT, 1.5);
    poly(x, [13, -2.5, 19.5, -0.5, 13, 1]); fs(x, GOLD);
    circ(x, 10, -2, 1.2); fs(x, OUT);
    x.fillStyle = P.lt;
    x.beginPath(); x.moveTo(1, -1); x.quadraticCurveTo(7, -8 - 2 * f, 13, -2 - 7 * f); x.lineTo(5, 1); x.closePath(); x.fill();
  });
  def('kite', 16, 24, true, 'sway', function (x, P) {
    poly(x, [0, -23, 14, -6, 0, 12, -14, -6]); fs(x, P.c, OUT, 2);
    poly(x, [0, -23, 14, -6, 0, -6]); x.globalAlpha *= 0.4; fs(x, P.lt); x.globalAlpha /= 0.4;
    ln(x, 0, -22, 0, 11, P.dk, 1.5); ln(x, -13, -6, 13, -6, P.dk, 1.5);
    x.beginPath(); x.moveTo(0, 12); x.quadraticCurveTo(-9, 15, -6, 19); x.quadraticCurveTo(-3, 23, -13, 23);
    x.strokeStyle = P.lt; x.lineWidth = 1.8; x.stroke();
    poly(x, [-7, 16, -3, 19, -8, 21]); fs(x, P.c);
    poly(x, [-13, 20, -9, 23, -14, 24]); fs(x, P.c);
  });
  def('skylantern', 12, 16, false, 'sway', function (x, P, t) {
    glow(x, 0, 2, 26, P.c, 0.35);
    poly(x, [-9, -15, 9, -15, 11, 12, -11, 12]); fs(x, P.c, OUT, 1.8);
    poly(x, [-4, -12, 4, -12, 5, 9, -5, 9]); x.globalAlpha *= 0.45; fs(x, '#fff7d6'); x.globalAlpha /= 0.45;
    ln(x, -4, -14, -5, 11, P.dk, 1.2); ln(x, 4, -14, 5, 11, P.dk, 1.2);
    rr(x, -11, 11, 22, 4, 1.5); fs(x, P.dk);
    ell(x, 0, 7, 2.4, 3.2 + Math.sin(t * 9) * 0.5); fs(x, GOLD);
  });
  def('lighthouse', 14, 42, false, '', function (x, P) {
    poly(x, [-11, 42, 11, 42, 7, -20, -7, -20]); fs(x, '#dfe6ff', OUT, 2);
    function band(y0, y1) { var w0 = 7 + (y0 + 20) / 62 * 4, w1 = 7 + (y1 + 20) / 62 * 4; poly(x, [-w0, y0, w0, y0, w1, y1, -w1, y1]); fs(x, P.c); }
    band(-12, -1); band(12, 24);
    rr(x, -3, 32, 6, 10, 2); fs(x, '#262a44');
    rr(x, -10, -23, 20, 4, 1); fs(x, '#262a44');
    glow(x, 0, -28, 22, GOLD, 0.45);
    rr(x, -6, -32, 12, 10, 2); fs(x, '#fff1b8', OUT, 1.5);
    poly(x, [-9, -32, 9, -32, 0, -42]); fs(x, P.c, OUT, 1.5);
  });
  def('crates', 20, 17, false, '', function (x, P) {
    function box(a, b, w, h) {
      rr(x, a, b, w, h, 2); fs(x, P.c, OUT, 2);
      ln(x, a + 2, b + 2, a + w - 2, b + h - 2, P.dk, 2); ln(x, a + w - 2, b + 2, a + 2, b + h - 2, P.dk, 2);
      ln(x, a + 1, b + 1.5, a + w - 1, b + 1.5, P.lt, 1.5);
    }
    box(-20, -5, 23, 22); box(4, 3, 16, 14); box(-15, -17, 13, 12);
  });
  def('barrel', 13, 16, false, '', function (x, P) {
    x.beginPath(); x.moveTo(-9, -15); x.quadraticCurveTo(-14, 0, -9, 16); x.lineTo(9, 16); x.quadraticCurveTo(14, 0, 9, -15); x.closePath(); fs(x, P.c, OUT, 2);
    ln(x, -11.5, -7, 11.5, -7, P.dk, 2.5); ln(x, -11.5, 8, 11.5, 8, P.dk, 2.5);
    ell(x, 0, -15, 9, 2.6); fs(x, P.lt);
  });
  def('lamp', 12, 36, true, '', function (x, P) {
    rr(x, -6, -30, 4, 64, 1.5); fs(x, '#3a4160');
    rr(x, -10, 30, 12, 6, 2); fs(x, '#2a3050');
    x.beginPath(); x.moveTo(-4, -28); x.quadraticCurveTo(-2, -35, 7, -30); x.strokeStyle = '#3a4160'; x.lineWidth = 3; x.stroke();
    glow(x, 7, -18, 22, P.c, 0.55);
    poly(x, [2, -29, 12, -29, 10, -19, 4, -19]); fs(x, P.c, OUT, 1.5);
    poly(x, [4, -27, 10, -27, 9, -21, 5, -21]); fs(x, P.lt);
  });
  def('boat', 32, 26, true, 'bob', function (x, P) {
    rr(x, -5, -25, 3, 31, 1); fs(x, '#cfd6ff');
    poly(x, [-1, -23, -1, 2, 26, 2]); fs(x, WHITE, OUT, 1.5);
    poly(x, [-7, -18, -7, 2, -22, 2]); fs(x, P.lt, OUT, 1.5);
    poly(x, [-4, -25, -4, -19, 5, -22]); fs(x, GOLD);
    poly(x, [-31, 6, 31, 6, 23, 22, -23, 22]); fs(x, P.c, OUT, 2);
    ln(x, -28, 10, 28, 10, P.lt, 2);
    [-12, 0, 12].forEach(function (a) { circ(x, a, 15, 2.6); fs(x, '#fff3c0'); });
  });
  def('buoy', 12, 18, false, 'bob', function (x, P, t) {
    poly(x, [-11, 16, 11, 16, 6, -8, -6, -8]); fs(x, P.c, OUT, 2);
    poly(x, [-8.5, 4, 8.5, 4, 7.6, -1, -7.6, -1]); fs(x, WHITE);
    rr(x, -3, -14, 6, 6, 1); fs(x, '#262a44');
    var on = Math.sin(t * 3) > 0;
    if (on) glow(x, 0, -15, 14, GOLD, 0.7);
    circ(x, 0, -15.5, 2.5); fs(x, on ? GOLD : '#6b5a2a');
  });
  def('fish', 17, 12, true, '', function (x, P) {
    poly(x, [-8, 1, -17, -6, -15, 8]); fs(x, P.c, OUT, 1.5);
    ell(x, 3, 0, 12, 7, -0.25); fs(x, P.c, OUT, 2);
    poly(x, [0, -6, 6, -11, 7, -5]); fs(x, P.lt);
    ell(x, 3, 1, 8, 3, -0.25); x.globalAlpha *= 0.35; fs(x, '#ffffff'); x.globalAlpha /= 0.35;
    circ(x, 10, -3, 1.6); fs(x, OUT);
    circ(x, -4, 10, 1.6); fs(x, '#bfe8ff'); circ(x, 2, 11, 1.2); fs(x, '#bfe8ff');
  });
  def('duck', 16, 13, true, 'bob', function (x, P) {
    poly(x, [-12, 3, -16, -4, -8, 0]); fs(x, P.c, OUT, 1.5);
    ell(x, -2, 5, 13, 7); fs(x, P.c, OUT, 2);
    ell(x, -3, 4, 7, 3.5); fs(x, P.lt);
    circ(x, 8, -5, 6); fs(x, P.c, OUT, 2);
    poly(x, [12.5, -7, 16, -4.5, 12.5, -2.5]); fs(x, GOLD);
    circ(x, 9, -6.5, 1.3); fs(x, OUT);
  });
  def('lantern', 14, 20, false, 'sway', function (x, P) {
    ln(x, 0, -20, 0, -14, '#cfd6ff', 1.2);
    glow(x, 0, 0, 28, P.c, 0.4);
    ell(x, 0, 0, 13, 13); fs(x, P.c, OUT, 2);
    ell(x, 0, 0, 7, 13); x.strokeStyle = P.dk; x.lineWidth = 1.3; x.stroke();
    ln(x, 0, -13, 0, 13, P.dk, 1.3);
    ell(x, -4, -3, 3, 5); x.globalAlpha *= 0.5; fs(x, '#fff7d6'); x.globalAlpha /= 0.5;
    rr(x, -6, -16, 12, 4, 1); fs(x, '#7a5a2a');
    rr(x, -6, 12, 12, 4, 1); fs(x, '#7a5a2a');
    ln(x, 0, 16, 0, 20, GOLD, 2);
  });
  def('pennant', 16, 18, true, 'sway', function (x, P) {
    rr(x, -16, -18, 3, 36, 1); fs(x, '#cfd6ff');
    poly(x, [-13, -16, 16, -8, -13, 2]); fs(x, P.c, OUT, 1.8);
    poly(x, [-13, -11, 6, -8, -13, -4]); fs(x, P.lt);
  });
  def('starlamp', 16, 16, false, 'sway', function (x, P) {
    ln(x, 0, -16, 0, -11, '#cfd6ff', 1.2);
    glow(x, 0, 3, 26, P.c, 0.45);
    function star(r1, r2) { x.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r2 : r1; x.lineTo(Math.cos(a) * r, 3 + Math.sin(a) * r); } x.closePath(); }
    star(13, 5.5); fs(x, P.c, OUT, 1.8); star(6, 2.6); fs(x, P.lt);
  });
  def('basket', 22, 15, false, '', function (x, P) {
    [['#ff8a5b', -11], ['#9be15d', 0], ['#ffd166', 11]].forEach(function (f) { circ(x, f[1], -8, 6.3); fs(x, f[0], OUT, 1.5); circ(x, f[1] - 2, -10, 1.8); fs(x, 'rgba(255,255,255,0.6)'); });
    poly(x, [-20, -2, 20, -2, 15, 15, -15, 15]); fs(x, P.c, OUT, 2);
    ln(x, -18, 4, 18, 4, P.dk, 1.6); ln(x, -16.5, 10, 16.5, 10, P.dk, 1.6);
    for (var i = -12; i <= 12; i += 6) ln(x, i, -1, i * 0.8, 14, P.dk, 1.2);
    rr(x, -21, -4, 42, 4, 2); fs(x, P.lt, OUT, 1.2);
  });
  def('teapot', 20, 16, true, '', function (x, P) {
    x.beginPath(); x.arc(-14, 3, 5, Math.PI * 0.5, Math.PI * 1.5); x.strokeStyle = P.c; x.lineWidth = 3.5; x.stroke();
    x.beginPath(); x.moveTo(8, 6); x.quadraticCurveTo(15, 3, 19, -8); x.lineTo(16, -9); x.quadraticCurveTo(12, -2, 7, -2); x.closePath(); fs(x, P.c, OUT, 1.6);
    ell(x, -2, 4, 13, 11); fs(x, P.c, OUT, 2);
    ell(x, -6, 1, 4, 6); x.globalAlpha *= 0.4; fs(x, '#ffffff'); x.globalAlpha /= 0.4;
    ell(x, -2, -7, 7, 3); fs(x, P.lt, OUT, 1.4);
    circ(x, -2, -12, 2.6); fs(x, P.dk, OUT, 1.2);
  });
  def('jar', 12, 18, false, '', function (x, P) {
    rr(x, -11, -13, 22, 31, 6); fs(x, P.c, OUT, 2);
    rr(x, -9, -18, 18, 6, 2); fs(x, P.dk, OUT, 1.4);
    rr(x, -7, -9, 3, 20, 1.5); x.globalAlpha *= 0.5; fs(x, '#ffffff'); x.globalAlpha /= 0.5;
    rr(x, -6, 1, 13, 8, 2); fs(x, 'rgba(244,240,255,0.8)');
  });
  def('cake', 17, 18, false, '', function (x, P, t) {
    ell(x, 0, 16, 17, 2.5); fs(x, '#cfd6ff');
    rr(x, -15, 2, 30, 13, 3); fs(x, P.c, OUT, 2);
    rr(x, -10, -9, 20, 12, 3); fs(x, P.lt, OUT, 2);
    ln(x, -14, 4, 14, 4, '#ffffff', 2); ln(x, -9, -7, 9, -7, '#ffffff', 2);
    [-4, 4].forEach(function (a, i) { rr(x, a - 1.2, -15, 2.4, 6, 1); fs(x, WHITE); ell(x, a, -16.5, 1.7, 2.5 + Math.sin(t * 10 + i) * 0.4); fs(x, GOLD); });
  });
  def('cat', 22, 17, true, '', function (x, P) {
    x.beginPath(); x.moveTo(-11, 13); x.quadraticCurveTo(-24, 11, -19, -6); x.strokeStyle = OUT; x.lineWidth = 6.5; x.lineCap = 'round'; x.stroke(); x.strokeStyle = P.c; x.lineWidth = 4; x.stroke(); x.lineCap = 'butt';
    ell(x, -3, 7, 13, 10); fs(x, P.c, OUT, 2);
    rr(x, 3, 10, 4, 7, 1.5); fs(x, P.c, OUT, 1.2); rr(x, 8, 10, 4, 7, 1.5); fs(x, P.c, OUT, 1.2);
    poly(x, [3, -10, 4, -17, 9, -12]); fs(x, P.c, OUT, 1.5); poly(x, [11, -12, 15, -17, 16, -9]); fs(x, P.c, OUT, 1.5);
    circ(x, 10, -5, 8); fs(x, P.c, OUT, 2);
    ell(x, 7, -5.5, 1.7, 2.3); fs(x, GOLD); ell(x, 13, -5.5, 1.7, 2.3); fs(x, GOLD);
    circ(x, 10, -2, 1.1); fs(x, PINK);
  });
  def('sack', 16, 18, false, '', function (x, P) {
    x.beginPath(); x.moveTo(-6, -11); x.quadraticCurveTo(-17, -4, -14, 12); x.quadraticCurveTo(0, 20, 14, 12); x.quadraticCurveTo(17, -4, 6, -11); x.closePath(); fs(x, P.c, OUT, 2);
    poly(x, [-7, -18, 7, -18, 4, -13, -4, -13]); fs(x, P.c, OUT, 1.5);
    rr(x, -6.5, -14, 13, 4, 1.5); fs(x, P.dk);
    ell(x, -5, 2, 4, 7, 0.2); x.globalAlpha *= 0.35; fs(x, '#ffffff'); x.globalAlpha /= 0.35;
  });
  def('sign', 18, 24, true, '', function (x, P) {
    rr(x, -2, -8, 4, 32, 1); fs(x, WOOD, OUT, 1.2);
    poly(x, [-17, -22, 9, -22, 18, -14, 9, -6, -17, -6]); fs(x, P.c, OUT, 2);
    ln(x, -12, -16, 4, -16, P.lt, 2); ln(x, -12, -11.5, -1, -11.5, P.lt, 2);
  });
  def('umbrella', 22, 24, true, '', function (x, P) {
    ln(x, 0, -3, 0, 18, '#cfd6ff', 2.2);
    x.beginPath(); x.arc(5, 18, 5, Math.PI, 0, true); x.strokeStyle = '#cfd6ff'; x.lineWidth = 2.2; x.stroke();
    x.beginPath(); x.arc(0, -3, 20, Math.PI, 0);
    for (var i = 4; i >= 1; i--) { var xa = -20 + i * 10, xb = xa - 10; x.quadraticCurveTo((xa + xb) / 2, -9, xb, -3); }
    x.closePath(); fs(x, P.c, OUT, 2);
    [-10, 0, 10].forEach(function (a) { ln(x, 0, -22, a, -4, P.dk, 1.3); });
    ln(x, 0, -23, 0, -26 + 2, '#cfd6ff', 2);
  });
  def('butterfly', 17, 13, false, 'flutter', function (x, P, t) {
    var f = 0.5 + 0.5 * Math.abs(Math.sin(t * 5));
    x.save(); x.scale(f, 1);
    ell(x, -8, -4, 8, 7, -0.4); fs(x, P.c, OUT, 1.5); ell(x, 8, -4, 8, 7, 0.4); fs(x, P.c, OUT, 1.5);
    ell(x, -6, 6, 5, 5); fs(x, P.lt, OUT, 1.2); ell(x, 6, 6, 5, 5); fs(x, P.lt, OUT, 1.2);
    circ(x, -9, -5, 2); fs(x, '#ffffff'); circ(x, 9, -5, 2); fs(x, '#ffffff');
    x.restore();
    rr(x, -1.5, -8, 3, 16, 1.5); fs(x, '#1a1d33');
    ln(x, 0, -8, -4, -13, '#cfd6ff', 1); ln(x, 0, -8, 4, -13, '#cfd6ff', 1);
  });
  def('watertower', 22, 38, false, '', function (x, P) {
    [[-14, -18], [14, 18], [-5, -6], [5, 6]].forEach(function (l) { ln(x, l[0], -6, l[1], 38, '#3a3550', 2.5); });
    ln(x, -16, 12, 16, 26, '#3a3550', 1.5); ln(x, 16, 12, -16, 26, '#3a3550', 1.5);
    rr(x, -18, -30, 36, 26, 4); fs(x, P.c, OUT, 2);
    ln(x, -18, -22, 18, -22, P.dk, 2); ln(x, -18, -12, 18, -12, P.dk, 2);
    poly(x, [-20, -30, 20, -30, 0, -38]); fs(x, P.dk, OUT, 1.5);
  });
  def('chimney', 13, 26, false, '', function (x, P, t) {
    var a = (t * 0.6) % 1;
    x.save(); x.globalAlpha *= 0.4 * (1 - a); circ(x, 3 + a * 4, -22 - a * 3, 2.5 + a * 1.5); fs(x, '#cfd6ff'); x.restore();
    rr(x, -11, -16, 22, 42, 1); fs(x, P.c, OUT, 2);
    for (var r = -10; r < 26; r += 7) { ln(x, -11, r, 11, r, P.dk, 1.3); var o = (r / 7 | 0) % 2 ? -4 : 4; ln(x, o, r, o, r + 7, P.dk, 1.3); }
    rr(x, -13, -20, 26, 5, 1); fs(x, P.dk, OUT, 1.4);
  });
  def('antenna', 16, 30, true, '', function (x, P, t) {
    rr(x, -1.5, -10, 3, 38, 1); fs(x, STEEL);
    rr(x, -8, 26, 16, 4, 1.5); fs(x, '#2a3050');
    ell(x, -4, -17, 11, 7, -0.5); fs(x, P.c, OUT, 2);
    ell(x, -4, -17, 6, 3.5, -0.5); fs(x, P.dk);
    ln(x, -4, -17, 8, -25, P.lt, 2);
    var on = Math.sin(t * 4) > 0.2; if (on) glow(x, 9, -26, 10, GOLD, 0.7);
    circ(x, 9, -26, 2.4); fs(x, on ? GOLD : '#6b5a2a');
  });
  def('birdhouse', 14, 22, false, '', function (x, P) {
    rr(x, -2, 6, 4, 16, 1); fs(x, WOOD, OUT, 1.2);
    poly(x, [-11, 8, 11, 8, 11, -8, 0, -18, -11, -8]); fs(x, P.c, OUT, 2);
    x.beginPath(); x.moveTo(-14, -6); x.lineTo(0, -21); x.lineTo(14, -6); x.strokeStyle = P.dk; x.lineWidth = 3.5; x.lineJoin = 'round'; x.stroke();
    circ(x, 0, -2, 3.6); fs(x, '#120c1c');
    ln(x, -4, 4, 4, 4, WOOD, 2);
  });
  def('plant', 16, 24, true, '', function (x, P) {
    ell(x, -6, -9, 4.5, 11, -0.5); fs(x, LEAF, OUT, 1.4);
    ell(x, 3, -13, 4.5, 11, 0.25); fs(x, LEAF2, OUT, 1.4);
    ell(x, 10, -4, 4, 9, 0.9); fs(x, LEAF, OUT, 1.4);
    poly(x, [-11, 6, 11, 6, 8, 24, -8, 24]); fs(x, P.c, OUT, 2);
    rr(x, -12, 4, 24, 4, 1.5); fs(x, P.lt, OUT, 1.2);
  });
  def('sunflower', 14, 32, true, 'sway', function (x, P) {
    x.beginPath(); x.moveTo(0, 32); x.quadraticCurveTo(-3, 8, 2, -14); x.strokeStyle = LEAF2; x.lineWidth = 3; x.stroke();
    ell(x, -5, 14, 6, 3, 0.5); fs(x, LEAF); ell(x, 5, 5, 6, 3, -0.5); fs(x, LEAF);
    for (var i = 0; i < 10; i++) { var a = i / 10 * TAU; ell(x, 2 + Math.cos(a) * 8, -19 + Math.sin(a) * 8, 4.2, 2.3, a); fs(x, P.c, OUT, 1); }
    circ(x, 2, -19, 5.5); fs(x, '#5a3a1e', OUT, 1.2);
    circ(x, 0.5, -20.5, 1); fs(x, '#a8743a'); circ(x, 3.5, -18, 1); fs(x, '#a8743a');
  });
  def('can', 22, 15, true, '', function (x, P) {
    x.beginPath(); x.arc(-4, -6, 8, Math.PI, 0); x.strokeStyle = P.c; x.lineWidth = 3; x.stroke();
    poly(x, [6, 4, 20, -10, 22, -7, 8, 10]); fs(x, P.c, OUT, 1.5);
    ell(x, 20.5, -10.5, 2.4, 3.6, 0.7); fs(x, P.lt, OUT, 1);
    rr(x, -15, -6, 23, 20, 3); fs(x, P.c, OUT, 2);
    ln(x, -14, 0, 7, 0, P.lt, 2);
  });
  def('snail', 18, 12, true, '', function (x, P) {
    x.beginPath(); x.moveTo(-15, 11); x.quadraticCurveTo(4, 13, 14, 9); x.lineTo(15, -1); x.quadraticCurveTo(11, -4, 9, 3); x.lineTo(-12, 6); x.closePath(); fs(x, '#bfe6c8', OUT, 1.5);
    ln(x, 12, -1, 13, -9, '#bfe6c8', 1.4); ln(x, 14, -1, 17, -8, '#bfe6c8', 1.4);
    circ(x, 13, -9.5, 1.4); fs(x, '#bfe6c8'); circ(x, 17, -8.5, 1.4); fs(x, '#bfe6c8');
    circ(x, -4, -1, 10); fs(x, P.c, OUT, 2);
    x.beginPath(); for (var i = 0; i < 26; i++) { var a = i * 0.45, r = 8 - i * 0.3; x.lineTo(-4 + Math.cos(a) * r, -1 + Math.sin(a) * r); } x.strokeStyle = P.dk; x.lineWidth = 1.6; x.stroke();
  });
  def('cactus', 12, 22, true, '', function (x, P) {
    rr(x, -11, -11, 5, 12, 2.5); fs(x, '#59c96b', OUT, 1.3); rr(x, -8, -2, 6, 4, 1); fs(x, '#59c96b');
    rr(x, 6, -3, 5, 9, 2.5); fs(x, '#59c96b', OUT, 1.3); rr(x, 3, 3, 5, 3.5, 1); fs(x, '#59c96b');
    rr(x, -4, -20, 8, 34, 4); fs(x, '#59c96b', OUT, 1.6);
    ln(x, 0, -17, 0, 10, '#3f9e55', 1.2);
    rr(x, -10, 11, 20, 11, 2); fs(x, P.c, OUT, 2);
    rr(x, -11, 10, 22, 3.5, 1); fs(x, P.lt);
  });
  def('satellite', 26, 14, true, '', function (x, P, t) {
    ln(x, -8, 0, 6, 0, STEEL, 2);
    rr(x, -26, -6, 18, 12, 1); fs(x, '#2b4aa0', OUT, 1.5);
    ln(x, -20, -6, -20, 6, '#7fb2ff', 1); ln(x, -14, -6, -14, 6, '#7fb2ff', 1); ln(x, -26, 0, -8, 0, '#7fb2ff', 1);
    rr(x, -6, -9, 13, 18, 2); fs(x, P.c, OUT, 2);
    ell(x, 14, -1, 4, 9, 0.2); fs(x, P.lt, OUT, 1.5);
    ln(x, 14, -1, 24, -9, STEEL, 1.5);
    var on = Math.sin(t * 5) > 0; circ(x, 24, -10, 2.2); fs(x, on ? GOLD : '#6b5a2a');
  });
  def('asteroid', 16, 14, false, '', function (x, P) {
    poly(x, [-15, -2, -9, -12, 2, -13, 12, -8, 16, 2, 9, 12, -3, 13, -13, 8]); fs(x, P.c, OUT, 2);
    poly(x, [-9, -10, 2, -11, 10, -7, -2, -3]); x.globalAlpha *= 0.35; fs(x, '#ffffff'); x.globalAlpha /= 0.35;
    circ(x, -5, 3, 3.5); fs(x, P.dk); circ(x, 6, 4, 2.4); fs(x, P.dk); circ(x, 3, -5, 1.8); fs(x, P.dk);
  });
  def('planet', 18, 18, true, '', function (x, P) {
    x.beginPath(); x.ellipse(0, 0, 18, 5, -0.45, Math.PI, TAU); x.strokeStyle = P.lt; x.lineWidth = 2.5; x.stroke();
    circ(x, 0, 0, 12.5); fs(x, P.c, OUT, 2);
    ell(x, -2, 2, 11, 3, -0.45); x.globalAlpha *= 0.45; fs(x, P.lt); x.globalAlpha /= 0.45;
    ell(x, -4, -5, 3, 2); fs(x, 'rgba(255,255,255,0.5)');
    x.beginPath(); x.ellipse(0, 0, 18, 5, -0.45, 0, Math.PI); x.strokeStyle = P.lt; x.lineWidth = 2.5; x.stroke();
  });
  def('rocket', 16, 28, true, '', function (x, P, t) {
    x.save(); x.rotate(0.28);
    ell(x, 0, 19, 3, 5 + Math.sin(t * 20) * 1.2); fs(x, GOLD);
    poly(x, [-6, 6, -12, 17, -6, 13]); fs(x, P.c, OUT, 1.4); poly(x, [6, 6, 12, 17, 6, 13]); fs(x, P.c, OUT, 1.4);
    rr(x, -6, -18, 12, 32, 5); fs(x, WHITE, OUT, 2);
    poly(x, [-6, -16, 6, -16, 0, -27]); fs(x, P.c, OUT, 1.6);
    circ(x, 0, -6, 3); fs(x, P.c, OUT, 1.2);
    x.restore();
  });
  def('comet', 22, 10, true, '', function (x, P) {
    poly(x, [14, -7, -22, -1.5, -22, 1.5, 14, 7]); x.globalAlpha *= 0.3; fs(x, P.lt); x.globalAlpha /= 0.3;
    poly(x, [14, -4, -12, -0.8, -12, 0.8, 14, 4]); x.globalAlpha *= 0.6; fs(x, P.c); x.globalAlpha /= 0.6;
    glow(x, 14, 0, 18, P.c, 0.6);
    circ(x, 14, 0, 6.5); fs(x, P.c, OUT, 1.6);
    circ(x, 12, -2, 2); fs(x, '#ffffff');
  });
  def('screen', 24, 16, false, '', function (x, P, t) {
    rr(x, -3, 9, 6, 7, 1); fs(x, '#1d2240');
    rr(x, -24, -16, 48, 26, 3); fs(x, '#1d2240', OUT, 2);
    rr(x, -20, -12, 40, 18, 2); fs(x, P.dk);
    x.beginPath(); for (var i = 0; i <= 20; i++) { var px = -18 + i * 1.8; x.lineTo(px, -3 + Math.sin(i * 0.8 + t * 3) * 4.5); } x.strokeStyle = P.c; x.lineWidth = 2; x.stroke();
  });
  def('panel', 24, 14, false, '', function (x, P, t) {
    rr(x, -24, -14, 48, 28, 4); fs(x, P.c, OUT, 2);
    rr(x, -20, -10, 40, 20, 3); fs(x, 'rgba(10,12,24,0.55)');
    var k = Math.floor(t * 2) % 3;
    [[-12, GOLD], [0, '#ff6b6b'], [12, '#7cf29a']].forEach(function (b, i) { circ(x, b[0], 0, 4.2); fs(x, b[1], OUT, 1.2); if (i === k) glow(x, b[0], 0, 10, b[1], 0.6); });
  });
  def('robot', 16, 26, true, '', function (x, P, t) {
    rr(x, -10, 18, 6, 8, 2); fs(x, '#2a3050'); rr(x, 4, 18, 6, 8, 2); fs(x, '#2a3050');
    rr(x, -15, 0, 4, 12, 2); fs(x, P.c, OUT, 1.3);
    rr(x, 11, -14, 4, 14, 2); fs(x, P.c, OUT, 1.3); circ(x, 13, -16, 3); fs(x, P.lt, OUT, 1.2);
    rr(x, -11, -4, 22, 22, 4); fs(x, P.c, OUT, 2);
    circ(x, 0, 7, 3.2); fs(x, Math.sin(t * 4) > 0 ? GOLD : '#a07b30');
    ln(x, 0, -19, 0, -24, STEEL, 1.8); circ(x, 0, -24.5, 2); fs(x, GOLD);
    rr(x, -8, -19, 16, 13, 3); fs(x, P.lt, OUT, 1.8);
    rr(x, -5, -15, 3, 4, 1); fs(x, OUT); rr(x, 2, -15, 3, 4, 1); fs(x, OUT);
  });
  def('astronaut', 15, 24, true, '', function (x, P) {
    rr(x, -14, -8, 6, 18, 2); fs(x, '#b8c0e0', OUT, 1.3);
    rr(x, -8, 14, 7, 10, 2); fs(x, WHITE, OUT, 1.3); rr(x, 1, 14, 7, 10, 2); fs(x, WHITE, OUT, 1.3);
    rr(x, -9, -6, 18, 22, 5); fs(x, WHITE, OUT, 2);
    rr(x, -4, 2, 8, 5, 1); fs(x, P.c);
    x.beginPath(); x.moveTo(7, -2); x.lineTo(13, -12); x.strokeStyle = OUT; x.lineWidth = 6; x.lineCap = 'round'; x.stroke(); x.strokeStyle = WHITE; x.lineWidth = 4; x.stroke(); x.lineCap = 'butt';
    circ(x, 13, -14, 2.6); fs(x, P.c);
    circ(x, 0, -14, 9); fs(x, WHITE, OUT, 2);
    ell(x, 1.5, -14, 6, 4.6); fs(x, P.c, OUT, 1.2);
    ell(x, -0.5, -15.5, 2, 1.2); fs(x, 'rgba(255,255,255,0.7)');
  });
  def('cargo', 18, 16, false, '', function (x, P) {
    rr(x, -18, -16, 36, 32, 2); fs(x, P.c, OUT, 2);
    rr(x, -14, -12, 28, 18, 1); fs(x, P.dk);
    x.save(); x.beginPath(); x.rect(-18, 8, 36, 8); x.clip();
    for (var i = -24; i < 24; i += 8) { poly(x, [i, 16, i + 4, 16, i + 12, 8, i + 8, 8]); fs(x, GOLD); }
    x.restore();
    ln(x, -10, -3, 10, -3, P.lt, 2);
  });
  def('drone', 20, 12, true, 'bob', function (x, P, t) {
    ln(x, -14, -4, 14, -4, STEEL, 2);
    var sp = 2 + 6 * Math.abs(Math.cos(t * 30));
    ell(x, -14, -7, sp, 1.8); fs(x, P.lt); ell(x, 14, -7, sp, 1.8); fs(x, P.lt);
    ln(x, -4, 4, -7, 9, STEEL, 1.5); rr(x, -11, 8, 7, 4, 1); fs(x, '#2a3050');
    ell(x, 0, 0, 10, 6); fs(x, P.c, OUT, 2);
    circ(x, 5, 0, 2.6); fs(x, GOLD);
  });
  def('plantpod', 14, 20, false, '', function (x, P) {
    ell(x, -4, 0, 3, 7, -0.4); fs(x, LEAF); ell(x, 3, -2, 3, 8, 0.3); fs(x, LEAF2);
    x.beginPath(); x.arc(0, 8, 12, Math.PI, 0); x.closePath(); fs(x, 'rgba(180,230,255,0.16)', P.lt, 1.6);
    rr(x, -13, 8, 26, 12, 3); fs(x, P.c, OUT, 2);
    rr(x, -9, 12, 18, 3, 1); fs(x, GOLD);
  });
  def('firework', 22, 22, false, '', function (x, P, t) {
    glow(x, 0, 0, 30, P.c, 0.35);
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * TAU, r = 15 + Math.sin(t * 3 + i) * 1.5;
      ln(x, Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * r, Math.sin(a) * r, P.c, 2.6);
      circ(x, Math.cos(a) * (r + 3), Math.sin(a) * (r + 3), 1.9); fs(x, P.lt);
    }
    circ(x, 0, 0, 4); fs(x, P.lt);
  });

  /* ---------- themes: zones are bounds for object boxes ---------- */
  var THEMES = {
    harbour: { zones: [
      { x0: 10, x1: 370, y0: 12, y1: 104, types: ['gull', 'kite', 'skylantern'], wt: 3 },
      { x0: 10, x1: 370, y0: 40, floor: 152, types: ['lighthouse', 'crates', 'barrel', 'lamp'], wt: 3 },
      { x0: 10, x1: 370, y0: 176, y1: 292, types: ['boat', 'buoy', 'fish', 'duck'], wt: 4 }
    ] },
    market: { zones: [
      { x0: 10, x1: 370, y0: 26, y1: 92, types: ['lantern', 'pennant', 'starlamp'], wt: 3 },
      { x0: 16, x1: 364, y0: 96, floor: 170, types: ['basket', 'teapot', 'jar', 'cake'], wt: 4 },
      { x0: 10, x1: 370, y0: 200, floor: 292, types: ['cat', 'sack', 'sign', 'umbrella'], wt: 4 }
    ] },
    garden: { zones: [
      { x0: 10, x1: 370, y0: 12, y1: 96, types: ['butterfly', 'skylantern', 'gull', 'kite'], wt: 3 },
      { x0: 10, x1: 370, y0: 100, floor: 202, types: ['watertower', 'chimney', 'antenna', 'birdhouse'], wt: 3 },
      { x0: 10, x1: 370, y0: 214, floor: 292, types: ['plant', 'sunflower', 'can', 'snail', 'cactus'], wt: 5 }
    ] },
    station: { zones: [
      { x0: 34, x1: 346, y0: 26, y1: 122, types: ['satellite', 'asteroid', 'planet', 'rocket', 'comet'], wt: 4 },
      { x0: 10, x1: 370, y0: 140, floor: 204, types: ['screen', 'panel', 'plantpod'], wt: 3 },
      { x0: 10, x1: 370, y0: 212, floor: 292, types: ['robot', 'astronaut', 'cargo', 'drone'], wt: 4 }
    ] },
    festival: { zones: [
      { x0: 10, x1: 370, y0: 10, y1: 104, types: ['firework', 'skylantern', 'kite', 'lantern', 'starlamp'], wt: 4 },
      { x0: 10, x1: 370, y0: 40, floor: 152, types: ['lamp', 'cat', 'barrel', 'crates', 'sign', 'umbrella', 'cake'], wt: 4 },
      { x0: 10, x1: 370, y0: 176, y1: 292, types: ['boat', 'buoy', 'fish', 'duck'], wt: 4 }
    ] }
  };

  /* ---------- scene generation ---------- */
  var GAP = 6, MIN_DIM = 22;
  function boxOf(type, x, y, s) { var T = TY[type]; return { x0: x - T.hw * s, x1: x + T.hw * s, y0: y - T.hh * s, y1: y + T.hh * s }; }
  function overlap(a, b, gap) { return a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap; }
  function inZone(b, z) { return b.x0 >= z.x0 && b.x1 <= z.x1 && b.y0 >= z.y0 && b.y1 <= (z.floor != null ? z.floor + 0.01 : z.y1) && b.x0 >= 6 && b.x1 <= PW - 6 && b.y0 >= 6 && b.y1 <= PH - 6; }
  function posFor(rng, type, z, s) {
    var T = TY[type], hw = T.hw * s, hh = T.hh * s;
    var x = rng.range(Math.max(z.x0, 6) + hw, Math.min(z.x1, PW - 6) - hw);
    var y = z.floor != null ? z.floor - hh : rng.range(z.y0 + hh, z.y1 - hh);
    return { x: x, y: y };
  }
  function regionR(type, s) { var T = TY[type]; return Math.max(28, Math.max(T.hw, T.hh) * s * 0.8 + 12); }

  function genScene(rng, spec) {
    var th = THEMES[spec.theme], zones = th.zones, wsum = 0, best = null;
    zones.forEach(function (z) { wsum += z.wt; });
    for (var attempt = 0; attempt < 120; attempt++) {
      var objs = [], tries = 0, typeCount = {};
      while (objs.length < spec.objs && tries < 500) {
        tries++;
        var r = rng() * wsum, zi = 0;
        while (r > zones[zi].wt) { r -= zones[zi].wt; zi++; }
        var z = zones[zi], type = rng.pick(z.types);
        if ((typeCount[type] || 0) >= 2) continue;
        var s = rng.range(0.92, 1.18), p = posFor(rng, type, z, s), b = boxOf(type, p.x, p.y, s);
        if (!inZone(b, z)) continue;
        var ok = true;
        for (var i = 0; i < objs.length; i++) if (overlap(b, objs[i].box, GAP)) { ok = false; break; }
        if (!ok) continue;
        typeCount[type] = (typeCount[type] || 0) + 1;
        objs.push({ id: objs.length, type: type, x: p.x, y: p.y, s: s, col: rng.int(0, PALC.length - 1), flip: rng.chance(0.5), ph: rng(), zi: zi, box: b });
      }
      if (objs.length < spec.n + 4) continue;
      var diffs = makeDiffs(rng, spec, objs, zones);
      if (!diffs) continue;
      var sc = { spec: spec, theme: spec.theme, objs: objs, diffs: diffs, seed: Math.floor(rng() * 1e9) };
      buildViews(sc);
      if (!validate(sc).length) return sc;
      best = sc;
    }
    return best;
  }

  function kindSeq(rng, spec) {
    var seq = [], i;
    if (spec.nk && spec.nk !== 'colour') { seq.push(spec.nk, spec.nk); }
    var pool = spec.kinds;
    while (seq.length < spec.n) {
      /* keep the mix varied: no kind more than twice in a scene unless the pool is small */
      var k = rng.pick(pool), cnt = 0;
      for (i = 0; i < seq.length; i++) if (seq[i] === k) cnt++;
      if (pool.length > 2 && cnt >= Math.ceil(spec.n / 3)) continue;
      seq.push(k);
    }
    for (i = seq.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), tmp = seq[i]; seq[i] = seq[j]; seq[j] = tmp; }
    return seq;
  }

  function makeDiffs(rng, spec, objs, zones) {
    var seq = kindSeq(rng, spec), diffs = [], used = {};
    var order = objs.map(function (o) { return o.id; });
    for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
    function regionsFree(regs) {
      for (var a = 0; a < diffs.length; a++) for (var b = 0; b < diffs[a].regions.length; b++) for (var c = 0; c < regs.length; c++) {
        var A = diffs[a].regions[b], R = regs[c];
        if (TA.dist(A.x, A.y, R.x, R.y) < A.r + R.r + 4) return false;
      }
      return true;
    }
    function boxFree(b, skip) {
      for (var a = 0; a < objs.length; a++) if (objs[a].id !== skip && overlap(b, objs[a].box, GAP)) return false;
      for (a = 0; a < diffs.length; a++) if (diffs[a].box2 && overlap(b, diffs[a].box2, GAP)) return false;
      return true;
    }
    for (var k = 0; k < seq.length; k++) {
      var kind = seq[k], made = null;
      for (var q = 0; q < order.length && !made; q++) {
        var o = objs[order[q]];
        if (used[o.id]) continue;
        var T = TY[o.type], d = { kind: kind, id: o.id, side: rng.chance(0.5) ? 'A' : 'B', found: false };
        var minDim = Math.min(T.hw, T.hh) * 2 * o.s;
        if (minDim < MIN_DIM) continue;
        if (kind === 'colour') {
          var opts = [];
          for (var c = 0; c < PALC.length; c++) if (hueDist(c, o.col) >= 70) opts.push(c);
          d.col = rng.pick(opts);
          d.regions = [{ x: o.x, y: o.y, r: regionR(o.type, o.s) }];
        } else if (kind === 'missing' || kind === 'blink') {
          d.regions = [{ x: o.x, y: o.y, r: regionR(o.type, o.s) }];
        } else if (kind === 'flip') {
          if (!T.asym || T.hw * o.s < 14) continue;
          d.regions = [{ x: o.x, y: o.y, r: regionR(o.type, o.s) }];
        } else if (kind === 'size') {
          var z = zones[o.zi], f = rng.chance(0.5) ? 1.5 : 0.64, done = false;
          for (var w = 0; w < 2 && !done; w++, f = f > 1 ? 0.64 : 1.5) {
            var ns = o.s * f;
            if (Math.min(T.hw, T.hh) * 2 * ns < 18) continue;
            var ny = z.floor != null ? z.floor - T.hh * ns : o.y, nb = boxOf(o.type, o.x, ny, ns);
            if (!inZone(nb, z) || !boxFree(nb, o.id)) continue;
            d.ns = ns; d.ny = ny; d.box2 = nb; done = true;
          }
          if (!done) continue;
          d.regions = [{ x: o.x, y: (o.y + d.ny) / 2, r: regionR(o.type, Math.max(o.s, d.ns)) }];
        } else if (kind === 'moved') {
          var zz = zones[o.zi], got = false;
          for (var m = 0; m < 40 && !got; m++) {
            var p = posFor(rng, o.type, zz, o.s), mb = boxOf(o.type, p.x, p.y, o.s);
            if (TA.dist(p.x, p.y, o.x, o.y) < Math.max(64, T.hw * o.s * 2 + 24)) continue;
            if (!inZone(mb, zz) || !boxFree(mb, o.id)) continue;
            var r0 = regionR(o.type, o.s);
            var regs = [{ x: o.x, y: o.y, r: r0 }, { x: p.x, y: p.y, r: r0 }];
            if (TA.dist(o.x, o.y, p.x, p.y) < r0 * 2 + 4) continue;
            if (!regionsFree(regs)) continue;
            d.nx = p.x; d.ny = p.y; d.box2 = mb; d.regions = regs; got = true;
          }
          if (!got) continue;
        }
        if (!regionsFree(d.regions)) { d.box2 = null; continue; }
        made = d;
      }
      if (!made) return null;
      used[made.id] = true;
      diffs.push(made);
    }
    return diffs;
  }

  function buildViews(sc) {
    function copy(o) { return { id: o.id, type: o.type, x: o.x, y: o.y, s: o.s, col: o.col, flip: o.flip, ph: o.ph, hidden: false, blink: false }; }
    sc.A = sc.objs.map(copy); sc.B = sc.objs.map(copy);
    sc.diffs.forEach(function (d) {
      var t = (d.side === 'A' ? sc.A : sc.B)[d.id];
      if (d.kind === 'colour') t.col = d.col;
      else if (d.kind === 'missing') t.hidden = true;
      else if (d.kind === 'moved') { t.x = d.nx; t.y = d.ny; }
      else if (d.kind === 'flip') t.flip = !t.flip;
      else if (d.kind === 'size') { t.s = d.ns; t.y = d.ny; }
      else if (d.kind === 'blink') t.blink = true;
    });
    sc.A.sort(function (a, b) { return a.y - b.y; }); sc.B.sort(function (a, b) { return a.y - b.y; });
  }

  /* Fairness check: run on every scene before it is used (and over many seeds in tests). */
  function validate(sc) {
    var errs = [], i, j;
    if (!sc || sc.diffs.length !== sc.spec.n) { errs.push('count'); return errs; }
    [sc.A, sc.B].forEach(function (view, vi) {
      var vis = view.filter(function (o) { return !o.hidden; });
      for (i = 0; i < vis.length; i++) {
        var b = boxOf(vis[i].type, vis[i].x, vis[i].y, vis[i].s);
        if (b.x0 < 4 || b.y0 < 4 || b.x1 > PW - 4 || b.y1 > PH - 4) errs.push('bounds ' + vi + ' ' + vis[i].type);
        for (j = i + 1; j < vis.length; j++) if (overlap(b, boxOf(vis[j].type, vis[j].x, vis[j].y, vis[j].s), 2)) errs.push('overlap ' + vi + ' ' + vis[i].type + '/' + vis[j].type);
      }
    });
    sc.diffs.forEach(function (d, di) {
      var o = sc.objs[d.id], T = TY[o.type];
      if (Math.min(T.hw, T.hh) * 2 * Math.min(o.s, d.ns || 9) < 18) errs.push('small ' + o.type);
      if (d.kind === 'colour' && hueDist(d.col, o.col) < 70) errs.push('colour close');
      if (d.kind === 'flip' && !T.asym) errs.push('flip sym');
      if (d.kind === 'moved' && TA.dist(o.x, o.y, d.nx, d.ny) < 60) errs.push('moved short');
      if (d.kind === 'size' && !(d.ns / o.s >= 1.45 || d.ns / o.s <= 0.68)) errs.push('size small');
      for (var e = di + 1; e < sc.diffs.length; e++) d.regions.forEach(function (A) { sc.diffs[e].regions.forEach(function (B) { if (TA.dist(A.x, A.y, B.x, B.y) < A.r + B.r) errs.push('regions touch'); }); });
    });
    return errs;
  }

  /* ---------- backgrounds (cached per scene) ---------- */
  var bgCache = { key: null, c: null };
  function sceneBg(sc) {
    var key = sc.seed + ':' + sc.theme;
    if (bgCache.key === key && bgCache.c) return bgCache.c;
    var c = document.createElement('canvas'); c.width = PW; c.height = PH;
    var x = c.getContext('2d'), r = TA.rng(sc.seed), v = sc.spec.v || 0;
    BG[sc.theme](x, r, v);
    bgCache.key = key; bgCache.c = c;
    return c;
  }
  function sky(x, a, b, h) { var gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); x.fillStyle = gr; x.fillRect(0, 0, PW, h); }
  function stars(x, r, n, h) { for (var i = 0; i < n; i++) { x.globalAlpha = 0.25 + r() * 0.7; x.fillStyle = r() < 0.2 ? '#ffe9b0' : '#dfe8ff'; x.fillRect(r() * PW, r() * h, r() < 0.15 ? 2 : 1.2, r() < 0.15 ? 2 : 1.2); } x.globalAlpha = 1; }
  function moon(x, mx, my, rad, col) {
    var gr = x.createRadialGradient(mx, my, 0, mx, my, rad * 3.2); gr.addColorStop(0, 'rgba(255,240,200,0.35)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(mx, my, rad * 3.2, 0, TAU); x.fill();
    x.fillStyle = col || '#fff1c9'; x.beginPath(); x.arc(mx, my, rad, 0, TAU); x.fill();
    x.fillStyle = 'rgba(200,180,140,0.35)'; x.beginPath(); x.arc(mx - rad * 0.3, my + rad * 0.2, rad * 0.22, 0, TAU); x.fill(); x.beginPath(); x.arc(mx + rad * 0.35, my - rad * 0.3, rad * 0.14, 0, TAU); x.fill();
  }
  function skyline(x, r, y0, y1, col, lit) {
    var px = -10;
    while (px < PW) {
      var w = 18 + r() * 34, h = y1 - y0 - r() * (y1 - y0) * 0.7;
      x.fillStyle = col; x.fillRect(px, y1 - h, w, h + 2);
      for (var wy = y1 - h + 6; wy < y1 - 4; wy += 8) for (var wx = px + 4; wx < px + w - 4; wx += 7) if (r() < lit) { x.fillStyle = r() < 0.7 ? 'rgba(255,209,102,0.75)' : 'rgba(53,217,242,0.6)'; x.fillRect(wx, wy, 3, 4); }
      px += w + 2 + r() * 6;
    }
  }
  function bunting(x, r, y, cols) {
    x.strokeStyle = 'rgba(230,230,255,0.45)'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(PW / 2, y + 16, PW, y); x.stroke();
    for (var i = 0; i < 22; i++) {
      var t = (i + 0.5) / 22, px = t * PW, py = y + 16 * 2 * t * (1 - t) * 1;
      x.fillStyle = cols[i % cols.length]; x.globalAlpha = 0.75;
      x.beginPath(); x.moveTo(px - 5, py); x.lineTo(px + 5, py); x.lineTo(px, py + 9); x.closePath(); x.fill();
    }
    x.globalAlpha = 1;
  }
  var BG = {
    harbour: function (x, r, v, fest) {
      sky(x, fest ? '#170a33' : v ? '#0d1530' : '#0a0f2e', fest ? '#3a1446' : v ? '#2a2a4a' : '#1d1748', 170);
      stars(x, r, fest ? 50 : 80, 140);
      if (!fest) moon(x, v ? 60 : 312, v ? 52 : 46, 15);
      else for (var f = 0; f < 4; f++) { var gx = r() * PW, gy = 20 + r() * 60, gr = x.createRadialGradient(gx, gy, 0, gx, gy, 70); gr.addColorStop(0, ['rgba(244,114,182,0.25)', 'rgba(255,209,102,0.22)', 'rgba(53,217,242,0.2)'][f % 3]); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, PW, 170); }
      skyline(x, r, 104, 152, fest ? '#221335' : '#141a36', 0.35);
      if (v) { var fg = x.createLinearGradient(0, 110, 0, 170); fg.addColorStop(0, 'rgba(180,190,230,0)'); fg.addColorStop(1, 'rgba(180,190,230,0.18)'); x.fillStyle = fg; x.fillRect(0, 110, PW, 60); }
      var wg = x.createLinearGradient(0, 160, 0, PH); wg.addColorStop(0, fest ? '#1c0f3a' : '#0c1a3c'); wg.addColorStop(1, '#050816'); x.fillStyle = wg; x.fillRect(0, 160, PW, PH - 160);
      x.fillStyle = '#2a1e2e'; x.fillRect(0, 152, PW, 14);
      x.fillStyle = '#3d2d3e'; x.fillRect(0, 152, PW, 3);
      for (var p = 8; p < PW; p += 34) { x.fillStyle = '#1d1422'; x.fillRect(p, 166, 6, 16); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(p, 152, 1, 14); }
      if (fest) bunting(x, r, 6, [PINK, GOLD, CYAN, GREEN, VIOLET]);
    },
    festival: function (x, r, v) { BG.harbour(x, r, v, true); },
    market: function (x, r, v) {
      sky(x, v ? '#120a26' : '#160d2a', '#24123a', 200);
      for (var b = 0; b < 5; b++) {
        var bx = b * 80 - 10 + r() * 10, bw = 72 + r() * 10, top = 6 + r() * 20;
        x.fillStyle = b % 2 ? '#1f1236' : '#241540'; x.fillRect(bx, top, bw, 200);
        for (var wy = top + 14; wy < 90; wy += 30) for (var wx = bx + 10; wx < bx + bw - 16; wx += 24) {
          x.fillStyle = r() < 0.55 ? 'rgba(255,190,110,0.55)' : 'rgba(80,70,130,0.6)';
          x.beginPath(); x.moveTo(wx, wy + 14); x.lineTo(wx, wy + 5); x.arc(wx + 6, wy + 5, 6, Math.PI, 0); x.lineTo(wx + 12, wy + 14); x.closePath(); x.fill();
        }
      }
      bunting(x, r, 14, v ? [GOLD, PINK] : [PINK, CYAN, GOLD, VIOLET]);
      /* awning */
      var ay = 100;
      for (var s = 0; s < 19; s++) { x.fillStyle = s % 2 ? (v ? '#5b2a7a' : '#7a2a5a') : '#e9e1ff'; x.globalAlpha = s % 2 ? 0.9 : 0.55; x.fillRect(s * 20, ay, 20, 16); x.beginPath(); x.arc(s * 20 + 10, ay + 16, 10, 0, Math.PI); x.fill(); }
      x.globalAlpha = 1;
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 126, PW, 44);
      /* counter */
      x.fillStyle = '#5a3a2c'; x.fillRect(0, 170, PW, 4);
      x.fillStyle = '#3a2430'; x.fillRect(0, 174, PW, 38);
      for (var pnl = 10; pnl < PW; pnl += 60) { x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 2; x.strokeRect(pnl, 180, 48, 26); }
      /* cobbles */
      x.fillStyle = '#120c1e'; x.fillRect(0, 212, PW, PH - 212);
      for (var cy = 220; cy < PH; cy += 12) for (var cx = (cy / 12 % 2) * 10; cx < PW; cx += 20) { x.fillStyle = 'rgba(90,80,140,' + (0.12 + r() * 0.12) + ')'; x.beginPath(); x.ellipse(cx, cy, 8, 4, 0, 0, TAU); x.fill(); }
      var lg = x.createRadialGradient(190, 170, 10, 190, 170, 220); lg.addColorStop(0, 'rgba(255,190,110,0.12)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = lg; x.fillRect(0, 0, PW, PH);
    },
    garden: function (x, r, v) {
      sky(x, v ? '#0b1430' : '#0b1030', v ? '#2b1a48' : '#24163f', 210);
      stars(x, r, 70, 120);
      moon(x, v ? 330 : 54, v ? 40 : 50, 13, v ? '#ffe2f0' : '#fff1c9');
      skyline(x, r, 110, 200, '#151b38', 0.3);
      skyline(x, r, 150, 200, '#1c2244', 0.25);
      /* string lights */
      x.strokeStyle = 'rgba(220,220,255,0.35)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, 108); x.quadraticCurveTo(190, 140, PW, 102); x.stroke();
      for (var i = 0; i < 16; i++) { var t = (i + 0.5) / 16, px = t * PW, py = (1 - t) * (1 - t) * 108 + 2 * (1 - t) * t * 140 + t * t * 102; var col = [GOLD, PINK, CYAN][i % 3]; var gr = x.createRadialGradient(px, py + 3, 0, px, py + 3, 8); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(px - 8, py - 5, 16, 16); x.fillStyle = col; x.beginPath(); x.arc(px, py + 3, 2, 0, TAU); x.fill(); }
      /* parapet + roof floor */
      x.fillStyle = '#2b2140'; x.fillRect(0, 202, PW, 14); x.fillStyle = '#3e3158'; x.fillRect(0, 202, PW, 3);
      var fg = x.createLinearGradient(0, 216, 0, PH); fg.addColorStop(0, '#1a1430'); fg.addColorStop(1, '#0c0a1a'); x.fillStyle = fg; x.fillRect(0, 216, PW, PH - 216);
      x.strokeStyle = 'rgba(140,120,200,0.14)'; x.lineWidth = 1;
      for (var k = -8; k <= 8; k++) { x.beginPath(); x.moveTo(190 + k * 22, 216); x.lineTo(190 + k * 60, PH); x.stroke(); }
      for (var yy = 230; yy < PH; yy += 16 + (yy - 216) * 0.15) { x.beginPath(); x.moveTo(0, yy); x.lineTo(PW, yy); x.stroke(); }
    },
    station: function (x, r, v) {
      x.fillStyle = v ? '#0f1530' : '#10142a'; x.fillRect(0, 0, PW, PH);
      for (var px = 0; px < PW; px += 48) { x.strokeStyle = 'rgba(120,140,220,0.12)'; x.lineWidth = 1; x.strokeRect(px + 2, 2, 44, 206); }
      /* window */
      x.save(); rr(x, 24, 16, 332, 112, 16); x.clip();
      var sg = x.createLinearGradient(0, 16, 0, 128); sg.addColorStop(0, '#04050f'); sg.addColorStop(1, v ? '#140a2a' : '#0a1230'); x.fillStyle = sg; x.fillRect(24, 16, 332, 112);
      for (var s = 0; s < 70; s++) { x.globalAlpha = 0.3 + r() * 0.7; x.fillStyle = '#e8eeff'; x.fillRect(24 + r() * 332, 16 + r() * 112, 1.3, 1.3); }
      x.globalAlpha = 1;
      var pcx = v ? 80 : 300, pg = x.createRadialGradient(pcx, 190, 60, pcx, 190, 150); pg.addColorStop(0, v ? '#5a2a7a' : '#1f4a8a'); pg.addColorStop(0.7, v ? '#2a1446' : '#12264a'); pg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = pg; x.beginPath(); x.arc(pcx, 200, 130, 0, TAU); x.fill();
      x.restore();
      rr(x, 24, 16, 332, 112, 16); x.strokeStyle = '#46507e'; x.lineWidth = 5; x.stroke();
      rr(x, 24, 16, 332, 112, 16); x.strokeStyle = 'rgba(53,217,242,0.35)'; x.lineWidth = 1.5; x.stroke();
      /* pipes */
      x.fillStyle = '#232a4c'; x.fillRect(0, 130, PW, 6); x.fillRect(0, 204, PW, 8);
      x.fillStyle = 'rgba(77,141,255,0.35)'; x.fillRect(0, 131, PW, 1.5);
      /* floor grating */
      x.fillStyle = '#0b0e1e'; x.fillRect(0, 212, PW, PH - 212);
      x.strokeStyle = 'rgba(120,140,220,0.16)'; x.lineWidth = 1;
      for (var gx = 0; gx < PW; gx += 14) { x.beginPath(); x.moveTo(gx, 212); x.lineTo(gx, PH); x.stroke(); }
      for (var gy = 220; gy < PH; gy += 14) { x.beginPath(); x.moveTo(0, gy); x.lineTo(PW, gy); x.stroke(); }
      for (var h = 0; h < PW; h += 16) { x.fillStyle = h / 16 % 2 ? '#1a1a2e' : 'rgba(255,209,102,0.6)'; x.fillRect(h, 212, 16, 4); }
    }
  };
  /* live layer: water shimmer, twinkles (same in both pictures) */
  function liveLayer(x, sc, t) {
    var th = sc.theme, i;
    if (th === 'harbour' || th === 'festival') {
      x.strokeStyle = 'rgba(140,200,255,0.18)'; x.lineWidth = 1.5;
      for (i = 0; i < 14; i++) { var yy = 176 + i * 9, off = Math.sin(t * 0.8 + i * 1.7) * 30; x.beginPath(); x.moveTo(20 + ((i * 53) % 300) + off, yy); x.lineTo(60 + ((i * 53) % 300) + off, yy); x.stroke(); }
      if (th === 'harbour' && !(sc.spec.v)) { x.fillStyle = 'rgba(255,240,200,0.22)'; for (i = 0; i < 9; i++) { var w = 14 - i, mx = 312 + Math.sin(t * 1.3 + i) * 3; x.fillRect(mx - w, 172 + i * 13, w * 2, 2); } }
    }
    if (th !== 'market') {
      for (i = 0; i < 6; i++) { var a = 0.5 + 0.5 * Math.sin(t * 2 + i * 2.1); x.globalAlpha = a * 0.8; x.fillStyle = '#ffffff'; var sx = (i * 67 + 31) % PW, sy = th === 'station' ? 24 + (i * 29) % 96 : 10 + (i * 23) % 80; x.fillRect(sx - 0.5, sy - 2, 1, 4); x.fillRect(sx - 2, sy - 0.5, 4, 1); }
      x.globalAlpha = 1;
    }
  }

  /* ---------- state ---------- */
  var S = null, clock = 0;
  function isTouch() { try { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }

  function newRun(g) {
    S = {
      seed: Math.floor(g.rng() * 1e9), idx: -1, phase: 'intro', phaseT: 0,
      scene: null, spec: null, timeLeft: 0, timeMax: 0, found: 0,
      streak: 0, bestStreak: 0, sinceFind: 0, wrongs: 0, hintsUsed: 0, flawless: true,
      totalFound: 0, wrongTotal: 0, hintTotal: 0, cleared: 0, won: false,
      marks: [], hint: null, cd: 0, lastTick: 99, fade: 0, bonus: null,
      cur: { x: PW / 2, y: PH / 2 }, kbd: false, seen: {}, hintBtnT: 0
    };
    nextStage(g);
  }
  function nextStage(g) {
    S.idx++;
    S.spec = specFor(S.idx);
    S.scene = genScene(TA.rng(S.seed + S.idx * 7919 + 13), S.spec);
    S.timeMax = timeFor(S.spec); S.timeLeft = S.timeMax;
    S.found = 0; S.wrongs = 0; S.hintsUsed = 0; S.flawless = true; S.streak = 0; S.sinceFind = 0;
    S.marks = []; S.hint = null; S.cd = 0; S.lastTick = 99; S.fade = 0; S.bonus = null;
    S.phase = 'intro'; S.phaseT = 0;
    if (S.idx === 0) S.fade = 1;
    S.newKind = S.spec.nk && !S.seen[S.spec.nk] ? S.spec.nk : null;
    if (S.newKind) S.seen[S.spec.nk] = true;
    g.stat('lvl', S.spec.encore ? 'E' + S.spec.encore : (S.idx + 1) + '/' + PLAN.length);
    g.stat('found', '0/' + S.spec.n);
    if (S.idx > 0) g.sfx('whoosh');
  }
  function startPlay(g) {
    if (S.phase !== 'intro') return;
    S.phase = 'play'; S.phaseT = 0; S.sinceFind = 0;
    g.sfx('select');
  }

  /* ---------- geometry ---------- */
  function picAt(p) {
    if (p.x >= PX && p.x <= PX + PW) {
      if (p.y >= YA && p.y <= YA + PH) return { pic: 'A', x: p.x - PX, y: p.y - YA };
      if (p.y >= YB && p.y <= YB + PH) return { pic: 'B', x: p.x - PX, y: p.y - YB };
    }
    return null;
  }
  var HINT_BTN = { x: 10, y: BAR + 2, w: 168, h: 56 };
  function inRect(p, r) { return p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6; }

  /* ---------- actions ---------- */
  function tapScene(g, q) {
    if (S.phase !== 'play') return;
    var best = null, bd = 1e9, i, j, d, R;
    for (i = 0; i < S.scene.diffs.length; i++) {
      d = S.scene.diffs[i];
      for (j = 0; j < d.regions.length; j++) {
        R = d.regions[j];
        var dd = TA.dist(q.x, q.y, R.x, R.y) / R.r;
        if (dd <= 1 && dd < bd) { bd = dd; best = d; }
      }
    }
    if (best && best.found) { g.sfx('click'); return; }
    if (best) { findDiff(g, best); return; }
    if (S.cd > 0) return;
    S.cd = WRONG_CD;
    S.timeLeft -= WRONG_COST; S.wrongs++; S.wrongTotal++; S.flawless = false; S.streak = 0;
    S.marks.push({ x: q.x, y: q.y, pic: q.pic, t: 0.9 });
    var wy = (q.pic === 'A' ? YA : YB) + q.y;
    g.fx.text(PX + q.x, wy - 18 < 20 ? wy + 22 : wy - 18, '−' + WRONG_COST + 's', RED, 18);
    g.fx.shake(4, 0.18); g.sfx('miss'); g.buzz(30);
    if (S.timeLeft <= 0) { S.timeLeft = 0; fail(g); }
  }
  function findDiff(g, d) {
    d.found = true; S.found++; S.totalFound++;
    var quick = S.sinceFind < 8 && S.streak > 0;
    S.streak = quick || S.streak === 0 ? S.streak + 1 : 1;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    var mult = Math.min(5, S.streak), pts = 100 * mult;
    g.addScore(pts);
    S.sinceFind = 0;
    if (S.hint && S.hint.d === d) S.hint = null;
    var col = ACC[S.scene.theme];
    d.regions.forEach(function (R, k) {
      [YA, YB].forEach(function (yy) {
        g.fx.burst(PX + R.x, yy + R.y, GREEN, 12, 170, 3, 0.5);
        g.fx.ring(PX + R.x, yy + R.y, col, R.r + 10, 0.4);
      });
      if (k === 0) g.fx.text(PX + R.x, YA + R.y - R.r - 6 < YA + 26 ? YA + R.y + R.r + 12 : YA + R.y - R.r - 6, '+' + pts + (mult > 1 ? ' x' + mult : ''), mult > 1 ? GOLD : '#ffffff', mult > 1 ? 20 : 17);
    });
    g.sfx('coin', Math.min(9, S.found + 1)); if (mult > 1) g.sfx('combo', mult); g.buzz(15);
    g.stat('found', S.found + '/' + S.spec.n);
    if (S.found >= S.spec.n) clearStage(g);
  }
  function useHint(g) {
    if (S.phase !== 'play' || S.timeLeft <= HINT_COST + 0.5) { if (S.phase === 'play') g.sfx('miss'); return; }
    var left = S.scene.diffs.filter(function (d) { return !d.found && !(S.hint && S.hint.d === d); });
    if (!left.length) return;
    var d = left[Math.floor(Math.random() * left.length)], R = d.regions[0];
    var ang = Math.random() * TAU, off = 10 + Math.random() * 14;
    S.hint = { d: d, x: C(R.x + Math.cos(ang) * off, 30, PW - 30), y: C(R.y + Math.sin(ang) * off, 30, PH - 30), r: Math.max(60, R.r + 28), t: 3.2 };
    S.timeLeft -= HINT_COST; S.hintsUsed++; S.hintTotal++; S.flawless = false;
    g.fx.text(HINT_BTN.x + HINT_BTN.w / 2, HINT_BTN.y - 8, '−' + HINT_COST + 's', GOLD, 18);
    g.sfx('power');
  }
  function clearStage(g) {
    var spec = S.spec, secs = Math.ceil(S.timeLeft), swift = S.timeLeft >= S.timeMax * 0.5;
    var tb = secs * 15 * (swift ? 2 : 1), fl = S.flawless ? 250 : 0, grand = spec.grand ? 1500 : 0;
    S.bonus = { secs: secs, tb: tb, swift: swift, fl: fl, grand: grand, total: tb + fl + grand, shown: 0 };
    g.addScore(S.bonus.total);
    S.cleared++;
    S.phase = spec.grand ? 'grand' : 'clear'; S.phaseT = 0; S.hint = null;
    if (spec.grand) { S.won = true; g.sfx('win'); g.fx.flash(GOLD, 0.35); g.fx.shake(6, 0.4); }
    else { g.sfx('power'); g.fx.flash('#ffffff', 0.12); }
  }
  function fail(g) {
    if (S.phase !== 'play') return;
    S.phase = 'fail'; S.phaseT = 0; S.hint = null;
    g.sfx('hurt'); g.fx.shake(8, 0.35); g.fx.flash(RED, 0.25); g.buzz(80);
  }
  function endRun(g) {
    var spec = S.spec, left = S.scene.diffs.filter(function (d) { return !d.found; });
    var where = (spec.encore ? spec.name : 'Stage ' + (S.idx + 1) + ' · ' + spec.name) + ', ' + S.found + ' of ' + spec.n + ' found.';
    var msg = (S.won ? 'Festival cleared! Time ran out in ' : 'Time ran out in ') + where;
    var gap = g.best - g.score;
    if (g.score > g.best) { /* the kit's title already says New best */ }
    else if (g.best > 0 && gap <= Math.max(1, g.best * 0.15)) msg += ' So close: ' + gap + ' short of your best.';
    else if (left.length) msg += ' ' + KIND[left[0].kind].tip;
    g.over({
      title: S.won ? 'Festival cleared!' : "Time's up",
      message: msg,
      stats: [['Scenes', S.cleared], ['Found', S.totalFound], ['Best streak', 'x' + Math.min(5, S.bestStreak)]],
      delay: 250
    });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    S.phaseT += dt; S.fade = Math.min(1, S.fade + dt * 3);
    if (S.cd > 0) S.cd -= dt;
    for (var i = S.marks.length - 1; i >= 0; i--) { S.marks[i].t -= dt; if (S.marks[i].t <= 0) S.marks.splice(i, 1); }
    if (S.hint) { S.hint.t -= dt; if (S.hint.t <= 0) S.hint = null; }
    /* keyboard cursor */
    var k = g.keys, ax = 0, ay = 0;
    if (k.ArrowLeft || k.KeyA) ax -= 1; if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1; if (k.ArrowDown || k.KeyS) ay += 1;
    if (ax || ay) { S.kbd = true; S.cur.x = C(S.cur.x + ax * 230 * dt, 6, PW - 6); S.cur.y = C(S.cur.y + ay * 230 * dt, 6, PH - 6); }
    if (S.phase === 'intro') { if (S.phaseT > 3.4) startPlay(g); return; }
    if (S.phase === 'play') {
      S.timeLeft -= dt; S.sinceFind += dt;
      var whole = Math.ceil(S.timeLeft);
      if (whole <= 5 && whole < S.lastTick && whole > 0) { S.lastTick = whole; g.sfx('tick'); }
      if (S.timeLeft <= 0) { S.timeLeft = 0; fail(g); }
      return;
    }
    if (S.phase === 'clear') {
      if (S.bonus) S.bonus.shown = Math.min(S.bonus.total, S.bonus.shown + dt * S.bonus.total * 1.6);
      if (S.phaseT > 2.6) nextStage(g);
      return;
    }
    if (S.phase === 'grand') {
      if (S.bonus) S.bonus.shown = Math.min(S.bonus.total, S.bonus.shown + dt * S.bonus.total * 0.8);
      if (Math.random() < dt * 5) { var fx = 40 + Math.random() * 320, fy = 60 + Math.random() * 600, c = [GOLD, PINK, CYAN, GREEN, VIOLET][Math.floor(Math.random() * 5)]; g.fx.burst(fx, fy, c, 26, 260, 3, 0.9); g.fx.ring(fx, fy, c, 50, 0.5); if (Math.random() < 0.5) g.sfx('pop', Math.floor(Math.random() * 8)); }
      if (S.phaseT > 5) nextStage(g);
      return;
    }
    if (S.phase === 'fail') { if (S.phaseT > 1.9) { S.phase = 'done'; endRun(g); } }
  }

  /* ---------- drawing ---------- */
  function blinkAlpha(o, t) {
    var p = (t * 0.45 + o.ph) % 1;
    if (p < 0.5) return 1; if (p < 0.6) return 1 - (p - 0.5) / 0.1; if (p < 0.88) return 0; return (p - 0.88) / 0.12;
  }
  function drawObj(x, o, t) {
    if (o.hidden) return;
    var T = TY[o.type], P = PALC[o.col], a = o.blink ? blinkAlpha(o, t) : 1;
    if (a <= 0.01) return;
    var tt = t + o.ph * 10, oy = 0, rot = 0;
    if (T.anim === 'bob') oy = Math.sin(tt * 1.6) * 1.6;
    if (T.anim === 'sway') rot = Math.sin(tt * 1.3) * 0.06;
    if (T.anim === 'flap' || T.anim === 'flutter') oy = Math.sin(tt * 1.1) * 1.4;
    x.save();
    x.globalAlpha = a;
    x.translate(o.x, o.y + oy);
    if (rot) { x.translate(0, -T.hh * o.s); x.rotate(rot); x.translate(0, T.hh * o.s); }
    x.scale(o.flip ? -o.s : o.s, o.s);
    x.lineJoin = 'round';
    T.draw(x, P, tt);
    x.restore();
  }
  function drawPicture(x, py, view, which) {
    var sc = S.scene, acc = ACC[sc.theme];
    x.save();
    x.translate(PX, py);
    rr(x, 0, 0, PW, PH, 12); x.save(); x.clip();
    x.drawImage(sceneBg(sc), 0, 0);
    liveLayer(x, sc, clock);
    for (var i = 0; i < view.length; i++) drawObj(x, view[i], clock);
    /* found rings */
    sc.diffs.forEach(function (d) {
      if (!d.found && !(S.phase === 'fail' || S.phase === 'done')) return;
      d.regions.forEach(function (R) {
        if (d.found) {
          x.beginPath(); x.arc(R.x, R.y, R.r - 4, 0, TAU); x.strokeStyle = 'rgba(7,8,18,0.7)'; x.lineWidth = 6; x.stroke();
          x.strokeStyle = GREEN; x.lineWidth = 3; x.stroke();
        } else {
          var pz = 0.5 + 0.5 * Math.sin(clock * 8);
          x.beginPath(); x.arc(R.x, R.y, R.r - 2 + pz * 4, 0, TAU); x.strokeStyle = RED; x.lineWidth = 3; x.setLineDash([7, 5]); x.stroke(); x.setLineDash([]);
        }
      });
    });
    /* hint */
    if (S.hint) {
      var h = S.hint, al = Math.min(1, h.t / 0.4), pr = 0.5 + 0.5 * Math.sin(clock * 6);
      x.globalAlpha = al;
      var gr = x.createRadialGradient(h.x, h.y, h.r * 0.3, h.x, h.y, h.r);
      gr.addColorStop(0, 'rgba(255,209,102,0)'); gr.addColorStop(1, 'rgba(255,209,102,0.22)');
      x.fillStyle = gr; x.beginPath(); x.arc(h.x, h.y, h.r, 0, TAU); x.fill();
      x.beginPath(); x.arc(h.x, h.y, h.r - pr * 4, 0, TAU); x.strokeStyle = GOLD; x.lineWidth = 2.5; x.setLineDash([10, 6]); x.stroke(); x.setLineDash([]);
      x.globalAlpha = 1;
    }
    /* wrong marks (in the picture that was tapped) */
    S.marks.forEach(function (m) {
      if (m.pic !== which) return;
      var a = Math.min(1, m.t / 0.3), s = 10;
      x.globalAlpha = a; x.lineCap = 'round';
      x.strokeStyle = 'rgba(7,8,18,0.8)'; x.lineWidth = 7;
      x.beginPath(); x.moveTo(m.x - s, m.y - s); x.lineTo(m.x + s, m.y + s); x.moveTo(m.x + s, m.y - s); x.lineTo(m.x - s, m.y + s); x.stroke();
      x.strokeStyle = RED; x.lineWidth = 4; x.stroke();
      x.lineCap = 'butt'; x.globalAlpha = 1;
    });
    /* keyboard cursor */
    if (S.kbd && S.phase === 'play') {
      var cx = S.cur.x, cy = S.cur.y;
      x.strokeStyle = 'rgba(7,8,18,0.7)'; x.lineWidth = 5;
      x.beginPath(); x.arc(cx, cy, 16, 0, TAU); x.stroke();
      x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.stroke();
      ln(x, cx - 24, cy, cx - 10, cy, '#ffffff', 2); ln(x, cx + 10, cy, cx + 24, cy, '#ffffff', 2);
      ln(x, cx, cy - 24, cx, cy - 10, '#ffffff', 2); ln(x, cx, cy + 10, cx, cy + 24, '#ffffff', 2);
    }
    /* fade in for a new scene */
    if (S.fade < 1) { x.globalAlpha = 1 - S.fade; x.fillStyle = '#080A12'; x.fillRect(0, 0, PW, PH); x.globalAlpha = 1; }
    x.restore();
    /* frame */
    rr(x, 0, 0, PW, PH, 12);
    x.strokeStyle = 'rgba(7,8,18,0.9)'; x.lineWidth = 5; x.stroke();
    x.globalAlpha = 0.85; x.strokeStyle = acc; x.lineWidth = 2; x.stroke(); x.globalAlpha = 1;
    x.restore();
  }

  var backdrop = null;
  function drawBackdrop(x) {
    if (!backdrop) {
      backdrop = document.createElement('canvas'); backdrop.width = W; backdrop.height = H;
      var b = backdrop.getContext('2d'), r = TA.rng(77);
      var gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(1, '#080A12'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
      for (var i = 0; i < 90; i++) { b.globalAlpha = 0.15 + r() * 0.4; b.fillStyle = r() < 0.5 ? '#8B5CF6' : '#35D9F2'; b.fillRect(r() * W, r() * H, 1.5, 1.5); }
      b.globalAlpha = 1;
    }
    x.drawImage(backdrop, 0, 0);
    var acc = S && S.scene ? ACC[S.scene.theme] : VIOLET;
    glow(x, W * 0.5 + Math.sin(clock * 0.3) * 80, STRIP + 36, 200, acc, 0.12);
  }

  function draw(g, x) {
    drawBackdrop(x);
    if (!S || !S.scene) return;
    drawPicture(x, YA, S.scene.A, 'A');
    drawPicture(x, YB, S.scene.B, 'B');
    drawStrip(g, x);
    drawBar(g, x);
  }

  function drawStrip(g, x) {
    var spec = S.spec, acc = ACC[S.scene.theme];
    var label = spec.encore ? spec.name.toUpperCase() : 'STAGE ' + (S.idx + 1) + ' · ' + spec.name.toUpperCase();
    x.save();
    x.font = '800 14px system-ui, -apple-system, "Segoe UI", sans-serif';
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = acc;
    x.fillText(label, PX + 2, STRIP + 20);
    /* pips */
    var n = spec.n, pr = n > 6 ? 6 : 7, gapx = pr * 2 + 5, px0 = PX + PW - 2 - pr - (n - 1) * gapx;
    for (var i = 0; i < n; i++) {
      var cx = px0 + i * gapx, on = i < S.found;
      x.beginPath(); x.arc(cx, STRIP + 20, pr, 0, TAU);
      if (on) { x.fillStyle = GREEN; x.fill(); } else { x.strokeStyle = 'rgba(220,225,255,0.55)'; x.lineWidth = 2; x.stroke(); }
    }
    /* timer bar */
    var bx = PX, by = STRIP + 38, bw = PW, bh = 20, f = C(S.timeLeft / S.timeMax, 0, 1);
    rr(x, bx, by, bw, bh, 10); x.fillStyle = 'rgba(255,255,255,0.07)'; x.fill();
    var low = S.timeLeft <= 8 && S.phase === 'play';
    var col = low ? (Math.sin(clock * 10) > 0 ? RED : '#ff9aaa') : S.timeLeft >= S.timeMax * 0.5 ? acc : GOLD;
    if (f > 0) { rr(x, bx, by, Math.max(bh, bw * f), bh, 10); x.fillStyle = col; x.globalAlpha = 0.9; x.fill(); x.globalAlpha = 1; }
    /* swift line */
    ln(x, bx + bw * 0.5, by - 3, bx + bw * 0.5, by + bh + 3, 'rgba(255,255,255,0.55)', 1.5);
    x.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    x.textAlign = 'right'; x.fillStyle = '#0b0d18';
    var tl = Math.ceil(S.timeLeft) + 's';
    if (bw * f > 60) x.fillText(tl, bx + bw * f - 8, by + bh / 2 + 1);
    else { x.textAlign = 'left'; x.fillStyle = '#ffffff'; x.fillText(tl, bx + Math.max(bh, bw * f) + 6, by + bh / 2 + 1); }
    if (S.phase === 'play' && S.timeLeft >= S.timeMax * 0.5) { x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,0.75)'; x.font = '700 10px system-ui, -apple-system, "Segoe UI", sans-serif'; x.fillText('SWIFT', bx + bw * 0.5, by + bh + 9); }
    x.restore();
  }

  function drawBar(g, x) {
    var b = HINT_BTN, can = S.phase === 'play' && S.timeLeft > HINT_COST + 0.5;
    var nudge = can && S.sinceFind > 14 ? 0.5 + 0.5 * Math.sin(clock * 6) : 0;
    x.save();
    rr(x, b.x, b.y, b.w, b.h, 14);
    x.fillStyle = can ? 'rgba(255,209,102,' + (0.14 + nudge * 0.16) + ')' : 'rgba(255,255,255,0.05)'; x.fill();
    x.strokeStyle = can ? GOLD : 'rgba(255,255,255,0.18)'; x.lineWidth = 2; x.stroke();
    /* bulb icon */
    var ix = b.x + 28, iy = b.y + b.h / 2 - 2;
    if (can) glow(x, ix, iy - 2, 18, GOLD, 0.35 + nudge * 0.3);
    circ(x, ix, iy - 3, 8); fs(x, can ? GOLD : '#555a70');
    rr(x, ix - 4, iy + 4, 8, 6, 2); fs(x, can ? '#b8b0a0' : '#444858');
    TA.text(x, 'HINT', b.x + 52, b.y + 20, 17, can ? '#ffffff' : '#8a8fa8', 'left', '800');
    TA.text(x, '−' + HINT_COST + ' seconds', b.x + 52, b.y + 39, 12, can ? GOLD : '#70758c', 'left', '700');
    /* streak */
    var m = Math.min(5, S.streak), rx = PX + PW;
    TA.text(x, 'STREAK', rx - 2, b.y + 15, 11, 'rgba(220,225,255,0.65)', 'right', '800');
    for (var i = 0; i < 5; i++) {
      var cx = rx - 12 - (4 - i) * 22, on = i < m;
      x.beginPath(); for (var k = 0; k < 10; k++) { var a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 3.8 : 9; x.lineTo(cx + Math.cos(a) * r, b.y + 38 + Math.sin(a) * r); } x.closePath();
      if (on) { x.fillStyle = GOLD; x.fill(); } else { x.strokeStyle = 'rgba(220,225,255,0.3)'; x.lineWidth = 1.5; x.stroke(); }
    }
    TA.text(x, 'x' + Math.max(1, m), rx - 128, b.y + 38, 16, m > 1 ? GOLD : 'rgba(220,225,255,0.6)', 'right', '800');
    x.restore();
  }

  /* mini picture of a kind of difference, for the intro card */
  function kindIcon(x, kind, cx, cy, t) {
    function dot(px, py, col, s, a) { x.globalAlpha = a == null ? 1 : a; circ(x, px, py, 9 * (s || 1)); fs(x, col, OUT, 1.5); x.globalAlpha = 1; }
    function flag(px, py, dir) { poly(x, [px - 8 * dir, py - 9, px + 9 * dir, py - 3, px - 8 * dir, py + 4]); fs(x, PINK, OUT, 1.5); ln(x, px - 8 * dir, py - 10, px - 8 * dir, py + 10, '#cfd6ff', 2); }
    rr(x, cx - 46, cy - 18, 40, 36, 8); fs(x, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.25)', 1);
    rr(x, cx + 6, cy - 18, 40, 36, 8); fs(x, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.25)', 1);
    var L = cx - 26, R = cx + 26;
    if (kind === 'colour') { dot(L, cy, CYAN); dot(R, cy, PINK); }
    else if (kind === 'missing') { dot(L, cy, CYAN); x.setLineDash([3, 3]); circ(x, R, cy, 9); x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 1.5; x.stroke(); x.setLineDash([]); }
    else if (kind === 'moved') { dot(L - 8, cy, CYAN); dot(R + 8, cy, CYAN); }
    else if (kind === 'flip') { flag(L, cy, 1); flag(R, cy, -1); }
    else if (kind === 'size') { dot(L, cy, CYAN, 0.6); dot(R, cy, CYAN, 1.35); }
    else if (kind === 'blink') { dot(L, cy, CYAN); dot(R, cy, CYAN, 1, blinkAlpha({ ph: 0 }, t)); }
  }
  function wrap(x, str, maxW) {
    var words = str.split(' '), lines = [], line = '';
    words.forEach(function (w) { var test = line ? line + ' ' + w : w; if (x.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; });
    if (line) lines.push(line);
    return lines;
  }

  function card(x, y, h, acc) {
    x.save();
    rr(x, 24, y, W - 48, h, 18);
    x.fillStyle = 'rgba(8,10,20,0.96)'; x.fill();
    x.strokeStyle = acc; x.lineWidth = 2; x.stroke();
    x.restore();
  }

  function drawTop(g, x) {
    if (!S || !S.scene) return;
    var spec = S.spec, acc = ACC[S.scene.theme], cx = W / 2;
    if (S.phase === 'intro') {
      var a = Math.min(1, S.phaseT / 0.25 + (g.begun ? 0 : 1));
      var lines = [];
      if (S.newKind) { x.font = '600 14px system-ui, -apple-system, "Segoe UI", sans-serif'; lines = wrap(x, KIND[S.newKind].desc, W - 90); }
      var hh = S.newKind ? 206 + lines.length * 18 : 150, y0 = STRIP + 36 - hh / 2;
      x.save(); x.globalAlpha = a;
      card(x, y0, hh, acc);
      var kick = spec.grand ? 'GRAND SCENE · EVERY KIND' : spec.encore ? 'ENCORE SCENE' : 'STAGE ' + (S.idx + 1) + ' OF ' + PLAN.length;
      TA.text(x, kick, cx, y0 + 24, 12, acc, 'center', '800');
      TA.text(x, spec.encore ? NAMES[spec.theme] + ' · Encore ' + spec.encore : spec.name, cx, y0 + 52, 26, '#ffffff', 'center', '900');
      TA.text(x, 'Find ' + spec.n + ' differences in ' + S.timeMax + 's', cx, y0 + 82, 16, '#dfe4ff', 'center', '700');
      if (S.newKind) {
        var K = KIND[S.newKind], ky = y0 + 102;
        var badge = 'NEW · ' + K.name.toUpperCase();
        x.font = '900 12px system-ui, -apple-system, "Segoe UI", sans-serif';
        var bw2 = x.measureText(badge).width + 28;
        rr(x, cx - bw2 / 2, ky, bw2, 22, 11); fs(x, acc);
        TA.text(x, badge, cx, ky + 11.5, 12, '#0b0d18', 'center', '900');
        kindIcon(x, S.newKind, cx, ky + 50, clock);
        lines.forEach(function (l, i) { TA.text(x, l, cx, ky + 86 + i * 17, 14, '#c9cfee', 'center', '600'); });
      }
      if (g.begun && S.phaseT > 0.6) TA.text(x, 'Tap to start', cx, y0 + hh - 16, 12, 'rgba(220,225,255,0.6)', 'center', '700');
      x.restore();
    } else if (S.phase === 'clear' || S.phase === 'grand') {
      var B = S.bonus, grand = S.phase === 'grand', h2 = grand ? 236 : 170, y1 = STRIP + 36 - h2 / 2;
      var pop = TA.ease(Math.min(1, S.phaseT / 0.3));
      x.save(); x.globalAlpha = pop;
      card(x, y1, h2, grand ? GOLD : acc);
      if (grand) {
        TA.text(x, 'YOU SPOTTED THEM ALL', cx, y1 + 30, 14, GOLD, 'center', '900');
        TA.text(x, 'Festival cleared!', cx, y1 + 62, 30, '#ffffff', 'center', '900');
      } else TA.text(x, 'Scene clear!', cx, y1 + 34, 28, '#ffffff', 'center', '900');
      var ly = y1 + (grand ? 96 : 68);
      var rows = [['Time left ' + B.secs + 's' + (B.swift ? '  SWIFT x2' : ''), B.tb, B.swift ? GOLD : '#dfe4ff']];
      if (B.fl) rows.push(['Flawless (no misses, no hints)', B.fl, GREEN]);
      if (B.grand) rows.push(['Grand scene', B.grand, GOLD]);
      rows.forEach(function (rw, i) {
        TA.text(x, rw[0], 44, ly + i * 22, 14, rw[2], 'left', '700');
        TA.text(x, '+' + rw[1], W - 44, ly + i * 22, 15, rw[2], 'right', '800');
      });
      TA.text(x, '+' + Math.round(B.shown), cx, y1 + h2 - (grand ? 46 : 26), 24, GOLD, 'center', '900');
      if (grand) TA.text(x, 'Encore scenes next. Keep going!', cx, y1 + h2 - 18, 13, '#c9cfee', 'center', '700');
      x.restore();
    } else if (S.phase === 'fail' || S.phase === 'done') {
      x.save();
      var y2 = STRIP + 6;
      rr(x, 40, y2, W - 80, 60, 14); x.fillStyle = 'rgba(8,10,20,0.92)'; x.fill(); x.strokeStyle = RED; x.lineWidth = 2; x.stroke();
      TA.text(x, "Time's up", cx, y2 + 22, 20, RED, 'center', '900');
      TA.text(x, 'The ones you missed are circled', cx, y2 + 44, 13, '#dfe4ff', 'center', '700');
      x.restore();
    }
  }

  /* idle animation on the start and game-over screens */
  function idle(g, dt) { clock += dt; }

  /* ---------- input ---------- */
  function onTap(g, p) {
    if (!S) return;
    if (S.phase === 'intro') { if (S.phaseT > 0.35 || !g.begun || S.idx === 0) startPlay(g); return; }
    if (S.phase === 'clear') { if (S.phaseT > 0.8) nextStage(g); return; }
    if (S.phase === 'grand') { if (S.phaseT > 2) nextStage(g); return; }
    if (S.phase !== 'play') return;
    if (inRect(p, HINT_BTN)) { useHint(g); return; }
    var q = picAt(p);
    if (q) tapScene(g, q);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__twin = function () { return S; };
    window.__twinE = { genScene: genScene, validate: validate, specFor: specFor, timeFor: timeFor, PLAN: PLAN, TY: TY, PX: PX, YA: YA, YB: YB, PW: PW, PH: PH, HINT_BTN: HINT_BTN,
      jump: function (g, i) { S.idx = i - 1; nextStage(g); }, rng: TA.rng };
  }

  TA.run({
    slug: 'twin-scenes', width: W, height: H, maxScale: 1.25,
    coachIn: 'pill',
    waitForInput: true,
    waitText: isTouch() ? 'Touch the game to begin' : 'Click or press Space to begin',
    coach: 'Tap what differs, in either picture.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Nine scenes up to the Festival Night, then Encore scenes for score.' },
      { id: 'daily', label: "Today's run", hint: 'The same scenes and differences for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) { if (e.pointerType !== 'mouse' && S) S.kbd = false; onTap(g, p); },
    key: function (g, k) {
      if (!S) return;
      if (k === 'KeyH') { if (S.phase === 'play') useHint(g); return; }
      if (k === 'Space' || k === 'Enter') {
        if (S.phase !== 'play') { onTap(g, { x: -99, y: -99 }); return; }
        S.kbd = true;
        tapScene(g, { pic: 'B', x: S.cur.x, y: S.cur.y });
      }
      if (/^Arrow|^Key[WASD]$/.test(k) && S.phase === 'intro' && S.phaseT > 0.35) startPlay(g);
    }
  });
})();
