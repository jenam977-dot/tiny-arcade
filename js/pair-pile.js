/* Pair Pile — a tile-matching solitaire on stacked layers.
   Glowing tiles with drawn signs are piled into shapes (a shrine, a lantern,
   a wave ... the Grand Temple). A tile is free when nothing sits on it and
   its left or right side is open. Tap two free tiles with the same sign to
   clear them. A small pocket can park free tiles, shuffles re-deal a stuck
   pile, and each shuffle you keep pays points when you clear a stage.
   Ten stages, one new thing at a time (pocket, combos, shuffles, star tiles,
   locked tiles, a bigger pocket, two-sign tiles), then Encore piles.
   Every deal is built from a full solution (pairs taken off the shape one
   by one, then played back in reverse), and the game replays that solution
   before it shows the pile, so every pile can be cleared. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var TOP = 88, BOT = 524;                       // board area
  var TW = 50, TH = 62, FW = 47, FH = 55, DEP = 6, ZX = -4, ZY = -7;
  var INC_MAX = 30, COMBO_T = 2.6, FINAL = 10, HEARTS = 3, MAX_SHUF = 3, SALT = 61;
  var PK_Y = 556, PK_W = 54, PK_H = 64;          // pocket slots
  var SH_BTN = { x: 284, y: 556, w: 104, h: 64 }; // shuffle button
  var FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
  function T(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || '800') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#fff'; ctx.fillText(str, x, y);
  }
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166' };

  /* ---------- signs: 12 drawn symbols, two per palette colour ---------- */
  var SIGNS = [
    { n: 'sun', c: COL.gold }, { n: 'moon', c: COL.blue }, { n: 'wave', c: COL.cyan },
    { n: 'leaf', c: COL.green }, { n: 'flame', c: COL.pink }, { n: 'lotus', c: COL.violet },
    { n: 'bell', c: COL.gold }, { n: 'fish', c: COL.blue }, { n: 'bolt', c: COL.cyan },
    { n: 'peak', c: COL.green }, { n: 'eye', c: COL.pink }, { n: 'gem', c: COL.violet }
  ];
  function drawSign(x, n, r) {
    var i;
    x.beginPath();
    switch (n) {
      case 'sun':
        x.arc(0, 0, r * 0.42, 0, 6.2832); x.fill();
        x.lineWidth = r * 0.16; x.lineCap = 'round';
        for (i = 0; i < 8; i++) { var a = i * Math.PI / 4; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64); x.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); x.stroke(); }
        break;
      case 'moon':
        x.arc(0, 0, r * 0.85, 0, 6.2832); x.fill();
        x.globalCompositeOperation = 'destination-out';
        x.beginPath(); x.arc(r * 0.42, -r * 0.22, r * 0.7, 0, 6.2832); x.fill();
        x.globalCompositeOperation = 'source-over';
        break;
      case 'wave':
        x.lineWidth = r * 0.2; x.lineCap = 'round';
        for (i = -1; i <= 1; i++) {
          var y = i * r * 0.52; x.beginPath(); x.moveTo(-r * 0.9, y);
          x.bezierCurveTo(-r * 0.45, y - r * 0.42, -r * 0.1, y + r * 0.42, r * 0.25, y);
          x.bezierCurveTo(r * 0.5, y - r * 0.3, r * 0.75, y - r * 0.2, r * 0.9, y + r * 0.05); x.stroke();
        }
        break;
      case 'leaf':
        x.moveTo(0, -r * 0.95); x.quadraticCurveTo(r * 0.95, -r * 0.15, 0, r * 0.95); x.quadraticCurveTo(-r * 0.95, -r * 0.15, 0, -r * 0.95); x.fill();
        x.strokeStyle = 'rgba(8,10,18,0.7)'; x.lineWidth = r * 0.1; x.beginPath(); x.moveTo(0, -r * 0.6); x.lineTo(0, r * 0.7);
        x.moveTo(0, -r * 0.1); x.lineTo(r * 0.32, -r * 0.38); x.moveTo(0, r * 0.25); x.lineTo(-r * 0.32, -r * 0.02); x.stroke();
        break;
      case 'flame':
        x.moveTo(0, -r * 0.98); x.bezierCurveTo(r * 0.3, -r * 0.5, r * 0.85, -r * 0.1, r * 0.62, r * 0.42);
        x.arc(0, r * 0.38, r * 0.62, 0, Math.PI); x.bezierCurveTo(-r * 0.75, -r * 0.05, -r * 0.2, -r * 0.3, 0, -r * 0.98); x.fill();
        x.fillStyle = 'rgba(8,10,18,0.55)'; x.beginPath(); x.moveTo(0, -r * 0.2); x.bezierCurveTo(r * 0.35, r * 0.15, r * 0.3, r * 0.75, 0, r * 0.72);
        x.bezierCurveTo(-r * 0.3, r * 0.75, -r * 0.3, r * 0.2, 0, -r * 0.2); x.fill();
        break;
      case 'lotus':
        for (i = -1; i <= 1; i++) { x.save(); x.rotate(i * 0.72); x.beginPath(); x.ellipse(0, -r * 0.3, r * 0.26, r * 0.62, 0, 0, 6.2832); x.fill(); x.restore(); }
        x.beginPath(); x.ellipse(0, r * 0.55, r * 0.85, r * 0.22, 0, 0, 6.2832); x.fill();
        break;
      case 'bell':
        x.moveTo(-r * 0.7, r * 0.55); x.quadraticCurveTo(-r * 0.62, -r * 0.75, 0, -r * 0.78); x.quadraticCurveTo(r * 0.62, -r * 0.75, r * 0.7, r * 0.55);
        x.lineTo(r * 0.9, r * 0.6); x.lineTo(-r * 0.9, r * 0.6); x.closePath(); x.fill();
        x.beginPath(); x.arc(0, r * 0.78, r * 0.2, 0, 6.2832); x.fill();
        x.beginPath(); x.arc(0, -r * 0.88, r * 0.13, 0, 6.2832); x.fill();
        break;
      case 'fish':
        x.ellipse(-r * 0.12, 0, r * 0.62, r * 0.42, 0, 0, 6.2832); x.fill();
        x.beginPath(); x.moveTo(r * 0.38, 0); x.lineTo(r * 0.95, -r * 0.48); x.lineTo(r * 0.95, r * 0.48); x.closePath(); x.fill();
        x.fillStyle = 'rgba(8,10,18,0.85)'; x.beginPath(); x.arc(-r * 0.42, -r * 0.08, r * 0.1, 0, 6.2832); x.fill();
        break;
      case 'bolt':
        x.moveTo(r * 0.18, -r * 0.98); x.lineTo(-r * 0.6, r * 0.12); x.lineTo(-r * 0.04, r * 0.12); x.lineTo(-r * 0.22, r * 0.98);
        x.lineTo(r * 0.62, -r * 0.18); x.lineTo(r * 0.06, -r * 0.18); x.closePath(); x.fill();
        break;
      case 'peak':
        x.moveTo(-r * 0.95, r * 0.7); x.lineTo(-r * 0.25, -r * 0.75); x.lineTo(r * 0.2, r * 0.1); x.lineTo(r * 0.45, -r * 0.3); x.lineTo(r * 0.95, r * 0.7); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.75)'; x.beginPath(); x.moveTo(-r * 0.25, -r * 0.75); x.lineTo(-r * 0.47, -r * 0.3); x.lineTo(-r * 0.03, -r * 0.3); x.closePath(); x.fill();
        break;
      case 'eye':
        x.moveTo(-r * 0.95, 0); x.quadraticCurveTo(0, -r * 0.9, r * 0.95, 0); x.quadraticCurveTo(0, r * 0.9, -r * 0.95, 0); x.fill();
        x.fillStyle = 'rgba(8,10,18,0.9)'; x.beginPath(); x.arc(0, 0, r * 0.3, 0, 6.2832); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(r * 0.1, -r * 0.1, r * 0.09, 0, 6.2832); x.fill();
        break;
      case 'gem':
        x.moveTo(-r * 0.85, -r * 0.25); x.lineTo(-r * 0.45, -r * 0.72); x.lineTo(r * 0.45, -r * 0.72); x.lineTo(r * 0.85, -r * 0.25); x.lineTo(0, r * 0.9); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(8,10,18,0.55)'; x.lineWidth = r * 0.07; x.beginPath(); x.moveTo(-r * 0.85, -r * 0.25); x.lineTo(r * 0.85, -r * 0.25);
        x.moveTo(-r * 0.3, -r * 0.25); x.lineTo(0, r * 0.9); x.lineTo(r * 0.3, -r * 0.25); x.moveTo(-r * 0.45, -r * 0.72); x.lineTo(-r * 0.3, -r * 0.25);
        x.moveTo(r * 0.45, -r * 0.72); x.lineTo(r * 0.3, -r * 0.25); x.stroke();
        break;
      case 'star':
        for (i = 0; i < 10; i++) { var rr = i % 2 ? r * 0.42 : r * 0.98, aa = -Math.PI / 2 + i * Math.PI / 5; if (i) x.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); else x.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
        x.closePath(); x.fill();
        break;
    }
  }
  var SPR = 96, signCache = {};
  function signSprite(n, col) {
    var k = n + col;
    if (signCache[k]) return signCache[k];
    var c = document.createElement('canvas'); c.width = c.height = SPR;
    var x = c.getContext('2d');
    // glow pass, then crisp pass
    var g = document.createElement('canvas'); g.width = g.height = SPR;
    var gx = g.getContext('2d'); gx.translate(SPR / 2, SPR / 2); gx.fillStyle = col; gx.strokeStyle = col; drawSign(gx, n, 30);
    x.globalAlpha = 0.55; x.filter = 'blur(4px)'; x.drawImage(g, 0, 0); x.filter = 'none';
    x.globalAlpha = 0.35; x.drawImage(g, -2, -2, SPR + 4, SPR + 4);
    x.globalAlpha = 1; x.drawImage(g, 0, 0);
    signCache[k] = c; return c;
  }

  /* ---------- layouts (half-tile grid: a tile covers 2x2 cells) ---------- */
  function R(z, x0, y0, c, r) { var o = []; for (var j = 0; j < r; j++) for (var i = 0; i < c; i++) o.push([x0 + 2 * i, y0 + 2 * j, z]); return o; }
  function P(z, y, xs) { return xs.map(function (x) { return [x, y, z]; }); }
  function cat() { return [].concat.apply([], arguments); }
  var SHAPES = {
    shrine: cat(R(0, 0, 0, 4, 2), R(1, 1, 1, 3, 1), R(2, 3, 1, 1, 1)),
    lantern: cat(R(0, 2, 0, 2, 1), R(0, 0, 2, 4, 3), R(0, 2, 8, 2, 1), R(1, 2, 3, 2, 1)),
    wave: cat(P(0, 0, [8, 10]), P(0, 2, [6, 8, 10]), P(0, 4, [2, 4, 6, 8]), P(0, 6, [0, 2, 4, 6]), P(0, 8, [0, 2, 4]), P(1, 1, [9]), P(1, 3, [7]), P(1, 5, [3, 5]), P(1, 7, [1]), P(2, 4, [6])),
    gate: cat(R(0, 0, 0, 6, 1), R(0, 0, 2, 2, 4), R(0, 8, 2, 2, 4), R(1, 2, 0, 4, 1), P(1, 7, [1, 9])),
    bridge: cat(R(0, 0, 4, 7, 2), P(0, 2, [0, 12]), P(0, 8, [0, 12]), R(1, 1, 5, 6, 1), P(1, 3, [0, 12]), R(2, 3, 5, 4, 1)),
    lotus: cat(P(0, 0, [4, 6]), R(0, 0, 2, 6, 1), R(0, 0, 4, 6, 1), R(0, 0, 6, 6, 1), P(0, 8, [4, 6]), P(1, 3, [1, 9]), R(1, 3, 3, 3, 1), R(1, 3, 5, 3, 1), P(2, 4, [4, 6])),
    pagoda: cat(R(0, 0, 8, 6, 2), R(0, 2, 4, 4, 2), R(0, 4, 0, 2, 2), R(1, 1, 9, 5, 1), R(1, 3, 5, 3, 1), R(1, 5, 1, 1, 1), P(2, 9, [4, 6]), P(3, 9, [5])),
    bell: cat(P(0, 0, [4, 6]), R(0, 2, 2, 4, 1), R(0, 2, 4, 4, 1), R(0, 0, 6, 6, 1), R(0, 0, 8, 6, 1), P(0, 10, [3, 5, 7]), R(1, 3, 3, 3, 1), R(1, 1, 7, 5, 1), P(2, 7, [4, 6]), P(1, 1, [5]), P(2, 3, [4, 6]), P(1, 9, [2, 8])),
    towers: cat(R(0, 0, 0, 2, 6), R(0, 8, 0, 2, 6), P(0, 0, [5]), P(0, 4, [5]), P(0, 6, [5]), P(0, 10, [5]), R(1, 1, 1, 1, 5), R(1, 9, 1, 1, 5), P(1, 5, [5]), P(2, 2, [1, 9]), P(2, 6, [1, 9])),
    grand: cat(R(0, 0, 6, 7, 3), R(0, 2, 2, 5, 2), P(0, 0, [6]), R(1, 1, 7, 6, 2), R(1, 3, 3, 4, 1), P(1, 1, [6]), R(2, 2, 8, 5, 1), R(2, 4, 4, 3, 1), P(2, 6, [6]), P(3, 8, [5, 7]))
  };
  var LAYOUTS = {};
  function layout(name, mirror) {
    var key = name + (mirror ? '~' : '');
    if (LAYOUTS[key]) return LAYOUTS[key];
    var src = SHAPES[name], mx = 0, i, j;
    src.forEach(function (p) { mx = Math.max(mx, p[0]); });
    var pos = src.map(function (p) { return { x: mirror ? mx - p[0] : p[0], y: p[1], z: p[2] }; });
    var n = pos.length, above = [], left = [], right = [];
    for (i = 0; i < n; i++) { above.push([]); left.push([]); right.push([]); }
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      if (i === j) continue;
      var a = pos[i], b = pos[j], dx = b.x - a.x, dy = Math.abs(b.y - a.y);
      if (b.z === a.z + 1 && Math.abs(dx) < 2 && dy < 2) above[i].push(j);
      if (b.z === a.z && dy < 2 && dx === -2) left[i].push(j);
      if (b.z === a.z && dy < 2 && dx === 2) right[i].push(j);
    }
    var L = { name: name, key: key, pos: pos, n: n, above: above, left: left, right: right };
    LAYOUTS[key] = L; return L;
  }

  /* ---------- stages ---------- */
  var STAGES = [
    null,
    { name: 'Little Shrine', shape: 'shrine', kinds: 3, tip: 'start' },
    { name: 'Paper Lantern', shape: 'lantern', kinds: 4, tip: 'pocket' },
    { name: 'Rolling Wave', shape: 'wave', kinds: 5, tip: 'incense' },
    { name: 'Moon Gate', shape: 'gate', kinds: 5, tip: 'shuffle' },
    { name: 'Rain Bridge', shape: 'bridge', kinds: 6, stars: 1, tip: 'star' },
    { name: 'Lotus Pool', shape: 'lotus', kinds: 6 },
    { name: 'Cloud Pagoda', shape: 'pagoda', kinds: 7, locks: 3, tip: 'lock' },
    { name: 'Dawn Bell', shape: 'bell', kinds: 7, locks: 3, stars: 1, tip: 'pocket3' },
    { name: 'Twin Towers', shape: 'towers', kinds: 8, duals: 3, locks: 2, stars: 1, tip: 'dual' },
    { name: 'Grand Temple', shape: 'grand', kinds: 8, duals: 2, locks: 4, stars: 1, tip: 'final' }
  ];
  var ENCORE_SHAPES = ['bridge', 'lotus', 'pagoda', 'bell', 'towers', 'grand', 'gate'];
  var ENCORE_NAMES = { bridge: 'Rain Bridge', lotus: 'Lotus Pool', pagoda: 'Cloud Pagoda', bell: 'Dawn Bell', towers: 'Twin Towers', grand: 'Grand Temple', gate: 'Moon Gate' };
  function stageCfg(s, rng) {
    if (s <= FINAL) return STAGES[s];
    var e = s - FINAL, shape = ENCORE_SHAPES[(e - 1 + Math.floor(rng() * 3)) % ENCORE_SHAPES.length];
    return { name: 'Encore ' + e + ' · ' + ENCORE_NAMES[shape], shape: shape, mirror: rng() < 0.5, kinds: Math.min(10, 8 + Math.floor(e / 2)), duals: 1 + Math.floor(rng() * 3), locks: Math.min(7, 3 + Math.floor(e / 2)), stars: 1, tip: e === 1 ? 'encore' : null };
  }
  function pocketCap(s) { return s < 2 ? 0 : s < 8 ? 2 : 3; }
  var TIPS = {
    start: { t: 'MATCH FREE PAIRS', s: 'Bright tiles are free: nothing on top, a side open. Tap two with the same sign.' },
    pocket: { t: 'NEW: POCKET', s: 'Tap a free tile, then an empty pocket slot to park it. Parked tiles still match.' },
    incense: { t: 'NEW: INCENSE', s: 'From now on the incense burns down. Every pair adds time. If it burns out, you lose a heart.' },
    combo: { t: 'COMBO', s: 'Pairs made quickly one after another raise the multiplier, up to x4.' },
    shuffle: { t: 'NEW: SHUFFLE', s: 'Re-deals the pile when stuck. Every shuffle you keep pays points at each stage clear.' },
    star: { t: 'NEW: STAR TILE', s: 'Match a star with any tile, and that tile\u2019s twin vanishes too, wherever it hides.' },
    lock: { t: 'NEW: LOCKED TILES', s: 'The number counts down with every pair you make. At 0 the tile opens.' },
    pocket3: { t: 'POCKET +1', s: 'Your pocket now holds three tiles.' },
    dual: { t: 'NEW: TWO-SIGN TILES', s: 'Match it twice: once for each sign. The first match peels one sign off.' },
    final: { t: 'FINAL STAGE: GRAND TEMPLE', s: 'Clear the temple to beat the game.' },
    encore: { t: 'ENCORE PILES', s: 'Bigger piles, more locks, more signs. How far can you go?' }
  };

  /* ---------- core rules (pure: used by the game, the deal builder and the solver) ---------- */
  function onBoard(B) { return B.tiles.filter(function (t) { return t.where === 'board'; }); }
  function occ(B) { var o = new Array(B.L.n); for (var k = 0; k < B.tiles.length; k++) { var t = B.tiles[k]; if (t.where === 'board') o[t.i] = t; } return o; }
  function freeAt(L, o, i) {
    var a = L.above[i], k;
    for (k = 0; k < a.length; k++) if (o[a[k]]) return false;
    var lo = true, ro = true;
    for (k = 0; k < L.left[i].length; k++) if (o[L.left[i][k]]) { lo = false; break; }
    if (lo) return true;
    for (k = 0; k < L.right[i].length; k++) if (o[L.right[i][k]]) { ro = false; break; }
    return ro;
  }
  function canMatch(a, b) {
    if (!a || !b || a === b) return false;
    if (a.kind === 's' && b.kind === 's') return true;
    if (a.kind === 's') return b.u.length === 1;
    if (b.kind === 's') return a.u.length === 1;
    for (var k = 0; k < a.u.length; k++) if (b.u.indexOf(a.u[k]) > -1) return true;
    return false;
  }
  /* items you can use right now: free unlocked board tiles + pocket tiles */
  function items(B) {
    var o = occ(B), out = [];
    for (var k = 0; k < B.tiles.length; k++) {
      var t = B.tiles[k];
      if (t.where === 'board' && t.lock <= 0 && freeAt(B.L, o, t.i)) out.push(t);
      else if (t.where === 'pocket') out.push(t);
    }
    return out;
  }
  function moves(B) {
    var it = items(B), m = [];
    for (var a = 0; a < it.length; a++) for (var b = a + 1; b < it.length; b++) if (canMatch(it[a], it[b])) m.push([it[a], it[b]]);
    return m;
  }
  function canPark(B) {
    if (!B.pocket.length || B.pocket.indexOf(null) < 0) return false;
    return items(B).some(function (t) { return t.where === 'board'; });
  }
  /* the "other" unit a star takes: a pocket tile first, then the most buried plain tile, then a two-sign tile */
  function otherUnit(B, sym, x) {
    var o = occ(B), best = null, bs = -1, k, t;
    for (k = 0; k < B.tiles.length; k++) {
      t = B.tiles[k];
      if (t === x || t.where === 'gone' || t.kind === 's' || t.u.length !== 1 || t.u[0] !== sym) continue;
      var sc = t.where === 'pocket' ? 1000 : (freeAt(B.L, o, t.i) ? 0 : 10) + countCover(B, o, t.i);
      if (sc > bs) { bs = sc; best = t; }
    }
    if (best) return best;
    for (k = 0; k < B.tiles.length; k++) { t = B.tiles[k]; if (t !== x && t.where !== 'gone' && t.kind === 'd' && t.u.indexOf(sym) > -1) return t; }
    return null;
  }
  function countCover(B, o, i) { var n = 0, a = B.L.above[i]; for (var k = 0; k < a.length; k++) if (o[a[k]]) n++; return n; }
  function removeT(B, t, ev) {
    if (t.where === 'pocket') B.pocket[B.pocket.indexOf(t)] = null;
    t.where = 'gone'; ev.gone.push(t);
  }
  function halveT(t, s, ev) { t.u.splice(t.u.indexOf(s), 1); t.kind = 'p'; ev.half.push(t); }
  function applyMatch(B, a, b) {
    var ev = { gone: [], half: [], wild: null, burn: [], a: a, b: b };
    if (a.kind === 's' && b.kind === 's') { removeT(B, a, ev); removeT(B, b, ev); }
    else if (a.kind === 's' || b.kind === 's') {
      var st = a.kind === 's' ? a : b, x = st === a ? b : a, sym = x.u[0];
      removeT(B, st, ev); removeT(B, x, ev);
      var ot = otherUnit(B, sym, x);
      if (ot) { if (ot.u.length === 1) removeT(B, ot, ev); else halveT(ot, sym, ev); ev.wild = ot; }
    } else {
      var s = null;
      for (var k = 0; k < a.u.length; k++) if (b.u.indexOf(a.u[k]) > -1) { s = a.u[k]; break; }
      [a, b].forEach(function (t) { if (t.u.length === 1) removeT(B, t, ev); else halveT(t, s, ev); });
    }
    B.events++;
    B.tiles.forEach(function (t) { if (t.where === 'board' && t.lock > 0) t.lock--; });
    var left = B.tiles.filter(function (t) { return t.where !== 'gone'; });
    if (left.length && left.every(function (t) { return t.kind === 's'; })) left.forEach(function (t) { removeT(B, t, ev); ev.burn.push(t); });
    return ev;
  }
  function remaining(B) { var n = 0; for (var k = 0; k < B.tiles.length; k++) if (B.tiles[k].where !== 'gone') n++; return n; }
  function cloneB(B) {
    var map = new Map();
    var tiles = B.tiles.map(function (t) { var c = { id: t.id, i: t.i, kind: t.kind, u: t.u.slice(), lock: t.lock, where: t.where }; map.set(t, c); return c; });
    return { L: B.L, tiles: tiles, pocket: B.pocket.map(function (t) { return t ? map.get(t) : null; }), events: B.events, map: map };
  }

  /* ---------- deal builder: take pairs off the full shape at random until it is empty,
     then the deal is that plan played back in reverse (so a solution always exists) ---------- */
  function buildPlan(L, duals, rng) {
    var present = new Array(L.n), pend = [], ev = [], i;
    for (var tries = 0; tries < 600; tries++) {
      for (i = 0; i < L.n; i++) present[i] = true;
      pend = []; ev = [];
      var dl = duals, cnt = L.n, ok = true;
      while (cnt > 0) {
        var F = [], pf = [];
        for (i = 0; i < L.n; i++) if (present[i] && freeAt(L, present, i)) { if (pend.indexOf(i) > -1) pf.push(i); else F.push(i); }
        var rn = cnt - pend.length, pairsLeft = (rn - pend.length - 3 * dl) / 2;
        var opts = [];
        if (pf.length && F.length) opts.push('second');
        if (dl > 0 && F.length >= 2) opts.push('first');
        if (pairsLeft > 0 && F.length >= 2) opts.push('pair');
        if (!opts.length) { ok = false; break; }
        var pick = opts.indexOf('second') > -1 && (rng() < 0.45 || opts.length === 1) ? 'second' :
          opts.indexOf('first') > -1 && (rng() < 0.3 || opts.indexOf('pair') < 0) ? 'first' : (opts.indexOf('pair') > -1 ? 'pair' : opts[0]);
        var a = F.splice(Math.floor(rng() * F.length), 1)[0];
        if (pick === 'pair') { var b = F[Math.floor(rng() * F.length)]; present[a] = present[b] = false; cnt -= 2; ev.push({ t: 'pair', a: a, b: b }); }
        else if (pick === 'first') { var d = F[Math.floor(rng() * F.length)]; present[a] = false; cnt -= 1; pend.push(d); dl--; ev.push({ t: 'first', a: a, d: d }); }
        else { var dd = pf[Math.floor(rng() * pf.length)]; present[a] = present[dd] = false; cnt -= 2; pend.splice(pend.indexOf(dd), 1); ev.push({ t: 'second', a: a, d: dd }); }
      }
      if (ok && !pend.length) return ev;
    }
    return null;
  }
  function deal(L, cfg, rng) {
    var duals = cfg.duals || 0;
    if ((L.n - 3 * duals) % 2) duals = Math.max(0, duals - 1);
    if ((L.n - 3 * duals) % 2) duals++;
    for (var attempt = 0; attempt < 40; attempt++) {
      var plan = buildPlan(L, duals, rng);
      if (!plan) continue;
      // signs: an even spread of the stage's kinds, shuffled
      var kinds = pickKinds(cfg.kinds, rng), slots = plan.length, syms = [], i;
      for (i = 0; i < slots; i++) syms.push(kinds[i % kinds.length]);
      shuffleArr(syms, rng);
      var tiles = [], at = {};
      var mk = function (i, kind, u) { var t = { id: tiles.length, i: i, kind: kind, u: u, lock: 0, where: 'board' }; tiles.push(t); at[i] = t; return t; };
      var starEv = -1;
      if (cfg.stars) {
        var pairs = []; plan.forEach(function (e, k) { if (e.t === 'pair' && k >= plan.length * 0.25 && k <= plan.length * 0.8) pairs.push(k); });
        if (pairs.length) starEv = pairs[Math.floor(rng() * pairs.length)];
      }
      var dualPairs = {}, bad = false;
      plan.forEach(function (e, k) {
        var s = syms[k];
        if (e.t === 'pair') { if (k === starEv) { mk(e.a, 's', []); mk(e.b, 's', []); } else { mk(e.a, 'p', [s]); mk(e.b, 'p', [s]); } }
        else if (e.t === 'first') { mk(e.a, 'p', [s]); mk(e.d, 'd', [s]); }
        else {
          var D = at[e.d];
          if (D.u[0] === s) { // the second sign must differ: swap with a later plain event's sign
            for (var q = k + 1; q < plan.length; q++) if (plan[q].t === 'pair' && q !== starEv && syms[q] !== s) { var tmp = syms[q]; syms[q] = s; s = tmp; break; }
            if (D.u[0] === s) { bad = true; return; }
          }
          var key = [D.u[0], s].sort().join('|');
          if (dualPairs[key]) { bad = true; return; }
          dualPairs[key] = 1;
          D.u.push(s); mk(e.a, 'p', [s]);
        }
      });
      if (bad) continue;
      // locks: a lock never opens later than the plan needs that tile
      var locks = cfg.locks || 0, cand = [];
      plan.forEach(function (e, k) { if (e.t === 'pair' && k !== starEv && k >= 3) cand.push(k); });
      shuffleArr(cand, rng);
      for (i = 0; i < locks && i < cand.length; i++) { var k2 = cand[i], tl = at[plan[k2].b]; tl.lock = Math.min(k2, 2 + Math.floor(rng() * 4)); }
      tiles.sort(function (p, q) { return p.i - q.i; });
      tiles.forEach(function (t, k) { t.id = k; });
      var B = { L: L, tiles: tiles, pocket: [], events: 0, plan: plan };
      if (replayPlan(B)) return B;
    }
    return null;
  }
  function replayPlan(B) {
    var c = cloneB(B), at = {};
    c.tiles.forEach(function (t) { at[t.i] = t; });
    var o;
    for (var k = 0; k < B.plan.length; k++) {
      var e = B.plan[k], a = at[e.a], b = e.t === 'pair' ? at[e.b] : at[e.d];
      o = occ(c);
      if (a.where !== 'board' || b.where !== 'board') return false;
      if (a.lock > 0 || b.lock > 0 || !freeAt(c.L, o, a.i) || !freeAt(c.L, o, b.i) || !canMatch(a, b)) return false;
      applyMatch(c, a, b);
    }
    return remaining(c) === 0;
  }
  function pickKinds(k, rng) {
    var first = [0, 1, 2, 3, 4, 5], second = [6, 7, 8, 9, 10, 11];
    shuffleArr(first, rng); shuffleArr(second, rng);
    return first.concat(second).slice(0, Math.min(12, k));
  }
  function shuffleArr(a, rng) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- shuffle: re-deal what is left onto the same places so that it can be cleared.
     Tiles are linked by matching signs into chains; each chain is put on places that are
     free together, then the next chain, and so on. Locks break. ---------- */
  function shuffleBoard(B, rng) {
    var board = onBoard(B), pocket = B.pocket.filter(Boolean);
    var places = board.map(function (t) { return t.i; });
    for (var tries = 0; tries < 80; tries++) {
      var nodes = board.concat(pocket).filter(function (t) { return t.kind !== 's'; });
      var stars = board.concat(pocket).filter(function (t) { return t.kind === 's'; });
      // pair up units of each sign
      var bySym = {}, adj = new Map(), k;
      nodes.forEach(function (t) { adj.set(t, []); t.u.forEach(function (s) { (bySym[s] = bySym[s] || []).push(t); }); });
      var okPair = true;
      Object.keys(bySym).forEach(function (s) {
        var l = shuffleArr(bySym[s].slice(), rng);
        if (l.length % 2) okPair = false;
        for (k = 0; k + 1 < l.length; k += 2) { if (l[k] === l[k + 1]) okPair = false; adj.get(l[k]).push(l[k + 1]); adj.get(l[k + 1]).push(l[k]); }
      });
      if (!okPair) return false;
      // chains (paths or loops)
      var seen = new Set(), comps = [];
      nodes.forEach(function (t) {
        if (seen.has(t)) return;
        var list = [], st = [t]; seen.add(t);
        while (st.length) { var c = st.pop(); list.push(c); adj.get(c).forEach(function (q) { if (!seen.has(q)) { seen.add(q); st.push(q); } }); }
        comps.push(list);
      });
      var sb = stars.filter(function (t) { return t.where === 'board'; }), sp = stars.filter(function (t) { return t.where === 'pocket'; });
      var lone = null, sAll = stars.slice();
      while (sAll.length >= 2) comps.push([sAll.pop(), sAll.pop()]);
      if (sAll.length) lone = sAll[0];
      void sb; void sp;
      shuffleArr(comps, rng);
      var present = new Array(B.L.n), cnt = 0;
      places.forEach(function (i) { present[i] = true; cnt++; });
      var assign = new Map(), order = [], fail = false;
      var todo = comps.slice();
      while (todo.length) {
        var F = []; for (k = 0; k < places.length; k++) { var i2 = places[k]; if (present[i2] && freeAt(B.L, present, i2)) F.push(i2); }
        var fit = todo.filter(function (cp) { var nb = cp.filter(function (t) { return t.where === 'board'; }).length; return nb <= F.length; });
        if (!fit.length) { fail = true; break; }
        var cp = fit[Math.floor(rng() * fit.length)];
        todo.splice(todo.indexOf(cp), 1);
        shuffleArr(F, rng);
        cp.forEach(function (t) { if (t.where === 'board') { var at = F.pop(); assign.set(t, at); present[at] = false; cnt--; } });
        order.push(cp);
      }
      if (fail) continue;
      if (lone && lone.where === 'board') { var rest = places.filter(function (i3) { return present[i3]; }); if (rest.length !== 1) continue; assign.set(lone, rest[0]); }
      // check by playing it through on a copy
      var keep = board.map(function (t) { return t.i; });
      board.forEach(function (t) { t.i = assign.get(t); });
      var locks = board.map(function (t) { return t.lock; });
      board.forEach(function (t) { t.lock = 0; });
      if (playChains(B, order, adj)) return true;
      board.forEach(function (t, q) { t.i = keep[q]; t.lock = locks[q]; });
    }
    return false;
  }
  function chainOrder(cp, adj) {
    if (cp.length === 2 && cp[0].kind === 's') return [[cp[0], cp[1]]];
    var start = cp.filter(function (t) { return adj.get(t).length === 1; })[0] || cp[0];
    var seq = [start], prev = null, cur = start;
    while (seq.length < cp.length) {
      var nx = adj.get(cur).filter(function (q) { return q !== prev && seq.indexOf(q) < 0; })[0];
      if (!nx) break; seq.push(nx); prev = cur; cur = nx;
    }
    var pairs = [];
    for (var k = 0; k + 1 < seq.length; k++) pairs.push([seq[k], seq[k + 1]]);
    if (seq.length > 2 && adj.get(seq[seq.length - 1]).indexOf(seq[0]) > -1 && adj.get(start).length === 2) pairs.push([seq[seq.length - 1], seq[0]]);
    return pairs;
  }
  function playChains(B, order, adj) {
    var c = cloneB(B);
    for (var k = 0; k < order.length; k++) {
      var steps = chainOrder(order[k], adj);
      for (var s = 0; s < steps.length; s++) {
        var a = c.map.get(steps[s][0]), b = c.map.get(steps[s][1]);
        if (a.where === 'gone' || b.where === 'gone') return false;
        var o = occ(c);
        if ((a.where === 'board' && !freeAt(c.L, o, a.i)) || (b.where === 'board' && !freeAt(c.L, o, b.i)) || !canMatch(a, b)) return false;
        applyMatch(c, a, b);
      }
    }
    return remaining(c) === 0;
  }

  /* ---------- solver (tests and the hint): depth-first with memory ---------- */
  function solve(B0, budget) {
    var memo = new Set(), nodes = 0, path = [];
    budget = budget || 40000;
    function key(B) {
      var s = '';
      for (var k = 0; k < B.tiles.length; k++) { var t = B.tiles[k]; s += t.where === 'gone' ? '.' : t.where === 'pocket' ? 'P' + t.u.join('') : (t.kind === 'd' ? 'D' + t.u.join('') : t.u.length ? 'o' : 's'); }
      return s + '#' + B.events;
    }
    function rank(B, m) {
      var o = occ(B), sc = 0;
      m.forEach(function (t) { if (t.where === 'board') sc += countCover(B, o, t.i) * 0 + B.L.pos[t.i].z * 2 + 1; else sc += 3; });
      var s = m[0].u[0];
      if (s != null && m[0].u.length === 1 && m[1].u.length === 1) {
        var n = 0; B.tiles.forEach(function (t) { if (t.where !== 'gone' && t.u.indexOf(s) > -1) n++; });
        if (n === 2) sc += 20;
      }
      return sc;
    }
    function rec(B) {
      if (remaining(B) === 0) return true;
      if (++nodes > budget) throw 'budget';
      var k = key(B);
      if (memo.has(k)) return false;
      memo.add(k);
      var ms = moves(B).map(function (m) { return { m: m, r: rank(B, m) }; }).sort(function (p, q) { return q.r - p.r; });
      for (var q = 0; q < ms.length; q++) {
        var c = cloneB(B), a = c.map.get(ms[q].m[0]), b = c.map.get(ms[q].m[1]);
        applyMatch(c, a, b);
        path.push([ms[q].m[0].id, ms[q].m[1].id]);
        if (rec(c)) return true;
        path.pop();
      }
      return false;
    }
    try { var ok = rec(B0); return { ok: ok, nodes: nodes, path: ok ? path.slice() : null }; }
    catch (e) { if (e === 'budget') return { ok: null, nodes: nodes }; throw e; }
  }

  /* ---------- run state ---------- */
  var S = null;
  function newRun(g) {
    S = {
      stage: 1, hearts: HEARTS, shuffles: 0, phase: 'build', phaseT: 0, t: 0,
      combo: 0, lastPair: -99, bestCombo: 0, pairs: 0, seen: {}, tip: null, tipT: 0,
      sel: null, B: null, cfg: null, idleT: 0, hint: null, cursor: null, kb: false,
      flyers: [], stageSeed: 0, runSeed: Math.floor(g.rng() * 1e9), shufCount: 0,
      stageUsedShuffle: false, result: null, ended: false, msg: null, msgT: 0,
      parkedAny: false, totalTime: 0, deadT: 0
    };
    beginStage(g, 1);
    // the first pile is already in place while the run waits for the first touch
    S.B.tiles.forEach(function (t) { t.drop = 0; });
    S.phase = 'play'; S.phaseT = 0; showTip('start'); S.pendingTip = null;
  }
  function stageRng(s, extra) { return TA.rng((S.runSeed * 31 + s * 977 + (extra || 0) * 7919) >>> 0); }
  function beginStage(g, s) {
    S.stage = s;
    var r = stageRng(s, 0);
    var cfg = stageCfg(s, r);
    var L = layout(cfg.shape, !!cfg.mirror);
    var B = deal(L, cfg, r);
    if (!B) B = deal(L, { kinds: cfg.kinds }, stageRng(s, 99)); // never expected; plain deal as a safety net
    B.pocket = []; for (var k = 0; k < pocketCap(s); k++) B.pocket.push(null);
    S.B = B; S.cfg = cfg; S.sel = null; S.hint = null; S.idleT = 0; S.flyers = [];
    S.phase = 'build'; S.phaseT = 0; S.stageUsedShuffle = false; S.stageT = 0; S.shufCount = 0; S.result = null; S.stuck = false;
    if (s === 4 && S.shuffles < 1) S.shuffles = 1;
    if (s <= 3 || S.inc == null) S.inc = INC_MAX; S.incWarn = 0; // the incense carries over between stages
    S.combo = 0; S.lastPair = -99;
    computeGeom();
    B.tiles.forEach(function (t, k) { t.lift = 0; t.wob = 0; t.drop = 1; t.delay = 0.02 * k + B.L.pos[t.i].z * 0.12; t.px = null; t.flash = 0; });
    if (cfg.tip && !S.seen[cfg.tip]) { S.seen[cfg.tip] = 1; S.pendingTip = cfg.tip; } else S.pendingTip = null;
    g.stat('lvl', s > FINAL ? 'E' + (s - FINAL) : s);
    g.stat('hearts', S.hearts);
    g.sfx('whoosh');
  }
  /* board geometry: centre the pile in the board area, bigger tiles on small piles */
  var GEO = { sc: 1, ox: 0, oy: 0 };
  function computeGeom() {
    var L = S.B.L, minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    L.pos.forEach(function (p) {
      var x = p.x * TW / 2 + p.z * ZX, y = p.y * TH / 2 + p.z * ZY;
      minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x + FW); maxY = Math.max(maxY, y + FH + DEP);
    });
    var bw = maxX - minX, bh = maxY - minY, aw = W - 20, ah = BOT - TOP - 8;
    var sc = Math.min(1.22, aw / bw, ah / bh);
    GEO.sc = sc;
    GEO.ox = W / 2 - (bw * sc) / 2 - minX * sc;
    GEO.oy = TOP + 4 + (ah - bh * sc) / 2 - minY * sc;
    if (S.stage === 1) GEO.oy = 292 - minY * sc; // the first pile sits low, under its stage card
  }
  function tilePos(i) {
    var p = S.B.L.pos[i];
    return { x: GEO.ox + (p.x * TW / 2 + p.z * ZX) * GEO.sc, y: GEO.oy + (p.y * TH / 2 + p.z * ZY) * GEO.sc, w: FW * GEO.sc, h: FH * GEO.sc };
  }
  function slotRect(k) {
    var n = S.B.pocket.length, gap = 10, x0 = 14 + (3 - n) * 0;
    return { x: x0 + k * (PK_W + gap), y: PK_Y, w: PK_W, h: PK_H };
  }
  function isFreeT(t) { return t.where === 'board' && freeAt(S.B.L, occ(S.B), t.i); }
  function usable(t) { return t.where === 'pocket' || (t.where === 'board' && t.lock <= 0 && isFreeT(t)); }

  /* ---------- actions ---------- */
  function say(str, col) { S.msg = { s: str, c: col || '#fff' }; S.msgT = 2.2; }
  function pickTile(g, t) {
    if (S.phase !== 'play') return;
    S.idleT = 0; S.hint = null;
    if (t.where === 'board' && !isFreeT(t)) {
      t.wob = 1; g.sfx('miss'); g.buzz(12);
      if (S.stage <= 2 || !S.blockSaid) { say(S.stage <= 2 ? 'Blocked: it needs nothing on top and a side open' : 'That tile is blocked', '#c9d3ff'); S.blockSaid = true; }
      return;
    }
    if (t.where === 'board' && t.lock > 0) { t.wob = 1; g.sfx('miss'); say('Locked: ' + t.lock + ' more pair' + (t.lock > 1 ? 's' : '') + ' to open', COL.gold); return; }
    if (!S.sel) { S.sel = t; g.sfx('click'); return; }
    if (S.sel === t) { S.sel = null; g.sfx('tick'); return; }
    if (canMatch(S.sel, t)) { match(g, S.sel, t); return; }
    S.sel = t; g.sfx('click');
  }
  function tapSlot(g, k) {
    if (S.phase !== 'play') return;
    var it = S.B.pocket[k];
    if (it) { pickTile(g, it); return; }
    if (S.sel && S.sel.where === 'board') {
      var t = S.sel, r = tilePos(t.i), sr = slotRect(k);
      S.B.pocket[k] = t; t.where = 'pocket'; S.sel = null; S.parkedAny = true;
      S.flyers.push({ t: t, x0: r.x, y0: r.y, x1: sr.x + (PK_W - FW) / 2, y1: sr.y + 2, s0: GEO.sc, s1: 1, life: 0.22, max: 0.22, park: true });
      t.parking = 0.22;
      g.sfx('land'); TA.tone({ f: 380, f2: 240, d: 0.09, type: 'triangle', v: 0.14 });
      g.fx.ring(sr.x + sr.w / 2, sr.y + sr.h / 2, COL.cyan, 40, 0.3);
      afterMove(g);
      return;
    }
    g.sfx('miss');
    say(S.sel ? 'That tile is already parked' : 'Tap a free tile first, then an empty slot', '#c9d3ff');
  }
  function itemCenter(t) {
    if (t.where === 'pocket' || (t.where === 'gone' && t.slot != null)) { var sr = slotRect(t.where === 'pocket' ? S.B.pocket.indexOf(t) : t.slot); return { x: sr.x + sr.w / 2, y: sr.y + sr.h / 2 }; }
    var r = tilePos(t.i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
  function match(g, a, b) {
    var ca = itemCenter(a), cb = itemCenter(b), shared = null;
    if (a.kind !== 's' && b.kind !== 's') for (var q = 0; q < a.u.length; q++) if (b.u.indexOf(a.u[q]) > -1) { shared = a.u[q]; break; }
    var wasWhere = {};
    S.B.tiles.forEach(function (t) { wasWhere[t.id] = { w: t.where, slot: t.where === 'pocket' ? S.B.pocket.indexOf(t) : null }; });
    var ev = applyMatch(S.B, a, b);
    S.sel = null; S.hint = null; S.idleT = 0;
    // combo
    var quick = S.t - S.lastPair <= COMBO_T;
    S.combo = quick ? S.combo + 1 : 1; S.lastPair = S.t;
    S.bestCombo = Math.max(S.bestCombo, S.combo); S.pairs++;
    var mult = 1 + 0.5 * Math.min(6, S.combo - 1);
    var pts = Math.round((10 + 2 * Math.min(S.stage, 20)) * mult);
    var mx = (ca.x + cb.x) / 2, my = (ca.y + cb.y) / 2;
    var col = shared == null ? COL.gold : SIGNS[shared].c;
    ev.gone.forEach(function (t) {
      var ww = wasWhere[t.id], c0;
      if (ww.w === 'pocket') { var sr = slotRect(ww.slot); c0 = { x: sr.x + (sr.w - FW * GEO.sc) / 2, y: sr.y + 2 }; }
      else { var r = tilePos(t.i); c0 = { x: r.x, y: r.y }; }
      var toward = ev.wild === t ? { x: c0.x, y: c0.y - 30 } : { x: mx - FW * GEO.sc / 2, y: my - FH * GEO.sc / 2 };
      S.flyers.push({ t: t, x0: c0.x, y0: c0.y, x1: toward.x, y1: toward.y, s0: ww.w === 'pocket' ? 1 : GEO.sc, s1: GEO.sc * 0.6, life: 0.2, max: 0.2, gone: true, u: t.u.slice(), kind: t.kind });
    });
    ev.half.forEach(function (t) { t.flash = 1; });
    g.fx.burst(mx, my, col, 18, 240, 3.4, 0.6);
    g.fx.burst(mx, my, '#ffffff', 6, 120, 2.2, 0.4);
    g.fx.ring(mx, my, col, 70, 0.4);
    if (S.combo >= 2) {
      g.sfx('combo', S.combo); g.fx.text(mx, my - 26, '+' + pts + '  x' + mult, S.combo >= 5 ? COL.gold : COL.cyan, 18 + Math.min(8, S.combo));
      if (S.combo === 2 && !S.seen.combo) { S.seen.combo = 1; showTip('combo'); }
      if (S.combo === 7) { g.fx.text(W / 2, TOP + 30, 'Blazing combo!', COL.gold, 26); g.fx.flash(COL.gold, 0.12); }
    } else { g.sfx('pop', Math.min(8, S.pairs % 9)); g.fx.text(mx, my - 26, '+' + pts, '#ffffff', 18); }
    TA.tone({ f: TA.note(Math.min(12, S.combo + 1), 330), d: 0.16, type: 'sine', v: 0.12, at: 0.04 });
    g.addScore(pts);
    if (incOn()) { var gain = (S.stage > FINAL ? Math.max(1.4, 2.6 - 0.1 * (S.stage - FINAL)) : 2.6) + (S.combo >= 3 ? 0.8 : 0) + (ev.wild ? 2 : 0); S.inc = Math.min(INC_MAX, S.inc + gain); S.incGlow = 1; }
    if (ev.wild) {
      var wc = ev.wild.where === 'gone' ? null : itemCenter(ev.wild);
      var wpos = wc || (function () { var f = S.flyers[S.flyers.length - 1]; return { x: f.x0 + 24, y: f.y0 + 28 }; })();
      g.fx.burst(wpos.x, wpos.y, COL.gold, 22, 260, 3.6, 0.7); g.fx.ring(wpos.x, wpos.y, COL.gold, 60, 0.5);
      g.fx.text(wpos.x, wpos.y - 30, 'STAR! +30', COL.gold, 20); g.addScore(30); g.sfx('power'); g.fx.shake(4, 0.2);
    }
    if (ev.burn.length) { g.addScore(50 * ev.burn.length); g.fx.text(W / 2, H / 2, 'Lone star burns: +' + 50 * ev.burn.length, COL.gold, 20); g.sfx('power'); }
    g.fx.hitstop(0.03); g.buzz(10);
    afterMove(g);
  }
  function afterMove(g) {
    if (remaining(S.B) === 0) { stageClear(g); return; }
    checkStuck(g);
  }
  function checkStuck(g) {
    if (moves(S.B).length || canPark(S.B)) { S.stuck = false; return; }
    S.stuck = true; S.phase = 'stuck'; S.phaseT = 0; S.sel = null;
    g.sfx('miss'); TA.tone({ f: 200, f2: 130, d: 0.3, type: 'triangle', v: 0.16, at: 0.08 });
  }
  function doShuffle(g, paid) {
    S.shufCount++;
    var r = stageRng(S.stage, 1000 + S.shufCount);
    var before = {}; onBoard(S.B).forEach(function (t) { before[t.id] = tilePos(t.i); });
    var ok = shuffleBoard(S.B, r);
    if (!ok) { say('This pile can\u2019t be re-dealt right now', '#c9d3ff'); g.sfx('miss'); S.shuffleFails = (S.shuffleFails || 0) + 1; return false; }
    onBoard(S.B).forEach(function (t) { var b = before[t.id], a = tilePos(t.i); t.sx = b.x - a.x; t.sy = b.y - a.y; t.slide = 1; });
    S.sel = null; S.hint = null; S.idleT = 0;
    if (paid) { S.shuffles--; S.stageUsedShuffle = true; }
    g.sfx('whoosh'); g.sfx('spring'); g.fx.flash(COL.violet, 0.18); g.fx.shake(3, 0.2);
    S.phase = 'play'; S.stuck = false;
    checkStuck(g);
    return true;
  }
  function stuckChoice(g, id) {
    if (S.phase !== 'stuck' || S.phaseT < 0.35) return;
    if (id === 'shuffle' && S.shuffles > 0) { doShuffle(g, true); return; }
    if (id === 'free' && S.stage <= 3) { if (doShuffle(g, false)) say('Free re-deal in the first stages', COL.cyan); else { S.phase = 'play'; giftPair(g); } return; }
    if (id === 'heart') {
      S.hearts--; g.stat('hearts', S.hearts);
      g.sfx('hurt'); g.fx.shake(8, 0.35); g.fx.flash(COL.pink, 0.25); g.buzz(60);
      S.stageUsedShuffle = true;
      if (S.hearts <= 0) { endRun(g, false); return; }
      if (!doShuffle(g, false)) { S.phase = 'play'; giftPair(g); }
    }
  }
  /* safety net if a rescue re-deal ever fails: clear one matching pair wherever it is */
  function giftPair(g) {
    var live = S.B.tiles.filter(function (t) { return t.where !== 'gone'; });
    for (var a = 0; a < live.length; a++) for (var b = a + 1; b < live.length; b++) if (canMatch(live[a], live[b])) { S.gifts = (S.gifts || 0) + 1; match(g, live[a], live[b]); return; }
  }
  function stageClear(g) {
    var R0, s = S.stage, held = S.shuffles;
    var base = 100 + 25 * Math.min(s, 30), interest = held * 30 * Math.min(s, 30), clean = S.stageUsedShuffle ? 0 : 40 * Math.min(s, 30);
    var lines = [['Stage bonus', base]];
    if (interest) lines.push(['Kept shuffles x' + held, interest]);
    if (clean) lines.push(['No re-deal', clean]);
    var gain = 0; lines.forEach(function (l) { gain += l[1]; });
    var earned = s >= 4 && S.shuffles < MAX_SHUF;
    S.result = { lines: lines, gain: gain, earned: earned, final: s === FINAL };
    g.addScore(gain);
    if (earned) S.shuffles++;
    if (incOn()) { R0 = Math.min(INC_MAX, S.inc + 10) - S.inc; S.inc += R0; S.result.inc = Math.round(R0); }
    S.phase = s === FINAL ? 'ending' : 'clear'; S.phaseT = 0;
    g.sfx('win'); g.fx.flash('#ffffff', 0.25); g.fx.shake(5, 0.3);
    for (var k = 0; k < 6; k++) g.fx.burst(60 + k * 56, 200 + (k % 2) * 120, [COL.cyan, COL.pink, COL.gold, COL.green, COL.violet, COL.blue][k], 16, 260, 3.4, 0.9);
    if (s === FINAL) { [0, 3, 5, 7, 9].forEach(function (st, i) { TA.tone({ f: TA.note(st, 392), d: 0.3, type: 'triangle', v: 0.14, at: 0.25 + i * 0.12 }); }); }
  }
  function continueOn(g) {
    if (S.phase === 'clear' && S.phaseT > 0.5) beginStage(g, S.stage + 1);
  }
  function encore(g) { if (S.phase === 'ending' && S.phaseT > 0.6) { S.encore = true; beginStage(g, S.stage + 1); } }
  function endRun(g, won) {
    if (S.ended) return;
    S.ended = true; S.phase = 'dead';
    var st = S.stage > FINAL ? 'Encore ' + (S.stage - FINAL) : 'Stage ' + S.stage + ' of ' + FINAL;
    var msg = won ? 'You cleared the Grand Temple and beat Pair Pile.' :
      S.stage > FINAL ? 'You beat the game and reached ' + st + '.' : 'Out of hearts on ' + S.cfg.name + ' (' + st + ').';
    g.over({ title: won ? 'Temple cleared!' : 'Out of hearts', message: msg, delay: 900,
      stats: [['Stage', S.stage > FINAL ? 'E' + (S.stage - FINAL) : S.stage], ['Pairs', S.pairs], ['Best combo', 'x' + (1 + 0.5 * Math.min(6, Math.max(0, S.bestCombo - 1)))]] });
  }
  function incOn() { return S.stage >= 3; }
  function incRate() { var s = S.stage; return s <= 3 ? 0.8 : s <= 4 ? 1 : s <= 6 ? 1.25 : s <= 8 ? 1.45 : s <= FINAL ? 1.6 : 1.7 + 0.2 * (s - FINAL); }
  function burnOut(g) {
    S.hearts--; g.stat('hearts', S.hearts);
    g.sfx('hurt'); g.fx.shake(8, 0.35); g.fx.flash(COL.pink, 0.25); g.buzz(60);
    g.fx.text(W / 2, 110, 'Incense out: -1 heart', COL.pink, 20);
    S.burnouts = (S.burnouts || 0) + 1;
    if (S.hearts <= 0) { endRun(g, false); return; }
    S.inc = INC_MAX; S.sel = null; g.sfx('power');
  }
  function showTip(id) { S.tip = TIPS[id]; S.tipId = id; S.tipT = id === 'start' ? 4 : 4; }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.t += dt; S.phaseT += dt; S.totalTime += dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.tipT > 0) S.tipT -= dt;
    var B = S.B;
    B.tiles.forEach(function (t) {
      if (t.drop > 0 && S.phase === 'build') { if (S.phaseT > t.delay) t.drop = Math.max(0, t.drop - dt * 4.2); }
      var want = S.sel === t ? 1 : 0; t.lift += (want - t.lift) * Math.min(1, dt * 18);
      if (t.wob > 0) t.wob = Math.max(0, t.wob - dt * 3);
      if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 2);
      if (t.slide > 0) t.slide = Math.max(0, t.slide - dt * 3.2);
      if (t.parking > 0) t.parking = Math.max(0, t.parking - dt);
    });
    for (var k = S.flyers.length - 1; k >= 0; k--) {
      var f = S.flyers[k]; f.life -= dt;
      if (f.life <= 0) { S.flyers.splice(k, 1); if (f.gone) { g.fx.burst(f.x1 + 20, f.y1 + 26, '#ffffff', 5, 140, 2, 0.35); } }
    }
    if (S.phase === 'build') {
      if (B.tiles.every(function (t) { return t.drop <= 0; }) && S.phaseT > 0.4) {
        S.phaseT = 0; g.sfx('land');
        if (S.pendingTip) { S.phase = 'intro'; S.introTip = S.pendingTip; S.pendingTip = null; g.sfx('power'); }
        else { S.phase = 'play'; checkStuck(g); }
      }
      return;
    }
    if (S.phase === 'play') {
      S.stageT += dt; S.idleT += dt;
      if (S.incGlow > 0) S.incGlow = Math.max(0, S.incGlow - dt * 2);
      if (incOn() && S.phaseT > 0.6) {
        S.inc -= dt * incRate();
        if (S.inc < 8 && Math.ceil(S.inc) !== S.incWarn) { S.incWarn = Math.ceil(S.inc); g.sfx('tick'); }
        if (S.inc <= 0) { burnOut(g); if (S.phase === 'dead') return; }
      }
      var hd = S.stage <= 2 ? 4 : 9;
      if (S.idleT > hd && !S.hint) { var m = moves(B); m.sort(function (p, q) { return (q[0].where === 'board') + (q[1].where === 'board') - (p[0].where === 'board') - (p[1].where === 'board'); }); if (m.length) S.hint = m[0]; }
    }
    if (S.phase === 'clear' && S.phaseT > 4.5) continueOn(g);
  }

  /* ---------- drawing ---------- */
  var THEMES = [
    { from: 1, base: '#080A12', a: 'rgba(53,217,242,0.20)', b: 'rgba(77,141,255,0.18)', glow: COL.cyan, mote: '#9ff3ff' },
    { from: 4, base: '#0c0816', a: 'rgba(139,92,246,0.26)', b: 'rgba(244,114,182,0.16)', glow: COL.violet, mote: '#f6b8de' },
    { from: 8, base: '#110d0c', a: 'rgba(255,209,102,0.20)', b: 'rgba(244,114,182,0.14)', glow: COL.gold, mote: '#ffe3a1' },
    { from: 11, base: '#06100c', a: 'rgba(163,230,53,0.18)', b: 'rgba(53,217,242,0.14)', glow: COL.green, mote: '#d7ff9a' }
  ];
  function themeOf(s) { for (var i = THEMES.length - 1; i >= 0; i--) if (s >= THEMES[i].from) return i; return 0; }
  var bgCache = {};
  function bgBase(ti) {
    if (bgCache[ti]) return bgCache[ti];
    var th = THEMES[ti], c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var lg = x.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, th.base); lg.addColorStop(1, '#111522');
    x.fillStyle = lg; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, col) { var gr = x.createRadialGradient(cx, cy, 8, cx, cy, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); };
    blob(W * 0.5, H * 0.42, 330, th.a); blob(W * 0.1, H * 0.12, 220, th.b); blob(W * 0.92, H * 0.78, 240, th.b);
    // distant temple silhouette
    x.save(); x.globalAlpha = 0.5; x.fillStyle = '#05060c'; x.strokeStyle = th.glow; x.lineWidth = 1.2;
    var roof = function (cx, y, w, h) { x.beginPath(); x.moveTo(cx - w / 2 - 14, y + h); x.quadraticCurveTo(cx - w / 4, y + h - 4, cx, y); x.quadraticCurveTo(cx + w / 4, y + h - 4, cx + w / 2 + 14, y + h); x.closePath(); x.fill(); x.globalAlpha = 0.22; x.stroke(); x.globalAlpha = 0.5; };
    var cx0 = W / 2, y0 = 470;
    for (var k = 0; k < 5; k++) { var w = 250 - k * 44, yy = y0 - k * 66; x.fillRect(cx0 - w / 2 + 20, yy + 18, w - 40, 50); roof(cx0, yy, w, 22); }
    x.fillRect(cx0 - 3, y0 - 5 * 66 - 26, 6, 30);
    x.restore();
    // floor glow
    var fg = x.createLinearGradient(0, BOT - 10, 0, H); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(8,10,18,0.9)');
    x.fillStyle = fg; x.fillRect(0, BOT - 10, W, H - BOT + 10);
    bgCache[ti] = c; return c;
  }
  var motes = null;
  function drawBg(g, ctx) {
    var ti = themeOf(S ? S.stage : 1), th = THEMES[ti];
    ctx.drawImage(bgBase(ti), 0, 0);
    if (!motes) { var r = TA.rng(5); motes = []; for (var k = 0; k < 26; k++) motes.push({ x: r() * W, y: r() * H, s: 0.6 + r() * 1.8, v: 6 + r() * 16, p: r() * 6 }); }
    var t = g.t + (S ? S.t * 0 : 0) + (bgClock);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    motes.forEach(function (m) {
      var y = ((m.y - t * m.v) % H + H) % H, x = m.x + Math.sin(t * 0.6 + m.p) * 10;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.4 + m.p);
      ctx.fillStyle = th.mote; ctx.beginPath(); ctx.arc(x, y, m.s, 0, 6.2832); ctx.fill();
    });
    // slow light sweep
    ctx.globalAlpha = 0.05; ctx.fillStyle = th.glow;
    var sx = (t * 18) % (W + 300) - 150;
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 70, 0); ctx.lineTo(sx - 80, H); ctx.lineTo(sx - 150, H); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  var bgClock = 0;

  /* tile faces, cached per size */
  var faceCache = {};
  function face(state, w, h) {
    var k = state + '|' + Math.round(w * 10);
    if (faceCache[k]) return faceCache[k];
    var pad = 10, c = document.createElement('canvas'), S2 = 2;
    c.width = Math.ceil((w + pad * 2) * S2); c.height = Math.ceil((h + DEP * GEO.sc + pad * 2) * S2);
    var x = c.getContext('2d'); x.scale(S2, S2); x.translate(pad, pad);
    var rr = 7 * (w / FW), d = DEP * (w / FW);
    // side (thickness)
    var sg = x.createLinearGradient(0, h - 4, 0, h + d);
    sg.addColorStop(0, state === 'blocked' ? '#231b45' : '#3b2a7a'); sg.addColorStop(1, state === 'blocked' ? '#140f2a' : '#1c1540');
    x.fillStyle = sg; TA.rrect(x, 0, 4, w, h + d - 4, rr); x.fill();
    // face
    var fg = x.createLinearGradient(0, 0, w, h);
    if (state === 'blocked') { fg.addColorStop(0, '#171b33'); fg.addColorStop(1, '#0f1224'); }
    else if (state === 'sel') { fg.addColorStop(0, '#3a3466'); fg.addColorStop(1, '#221d48'); }
    else { fg.addColorStop(0, '#262d58'); fg.addColorStop(1, '#161a38'); }
    x.fillStyle = fg; TA.rrect(x, 0, 0, w, h, rr); x.fill();
    // inner bevel
    x.strokeStyle = state === 'blocked' ? 'rgba(120,130,200,0.12)' : 'rgba(200,210,255,0.22)'; x.lineWidth = 1;
    TA.rrect(x, 3, 3, w - 6, h - 6, rr - 2); x.stroke();
    // rim
    x.strokeStyle = state === 'blocked' ? 'rgba(90,100,170,0.55)' : state === 'sel' ? '#fff3c4' : 'rgba(170,190,255,0.95)';
    x.lineWidth = state === 'sel' ? 2.6 : state === 'blocked' ? 1.2 : 1.8;
    TA.rrect(x, 0.5, 0.5, w - 1, h - 1, rr); x.stroke();
    // top shine
    if (state !== 'blocked') { var sh = x.createLinearGradient(0, 0, 0, h * 0.5); sh.addColorStop(0, 'rgba(255,255,255,0.13)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = sh; TA.rrect(x, 2, 2, w - 4, h * 0.45, rr - 2); x.fill(); }
    var out = { c: c, pad: pad, s: S2 };
    faceCache[k] = out; return out;
  }
  function drawTileAt(ctx, t, x, y, sc, st, alpha) {
    var w = FW * sc, h = FH * sc;
    var f = face(st, w, h);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.drawImage(f.c, x - f.pad, y - f.pad, f.c.width / f.s, f.c.height / f.s);
    var dim = st === 'blocked';
    var cx = x + w / 2, cy = y + h / 2, sz = w * 0.86;
    if (t.kind === 's') {
      var spin = Math.sin(bgClock * 3 + t.id) * 0.08;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(spin);
      var star = signSprite('star', COL.gold);
      ctx.globalAlpha = (alpha == null ? 1 : alpha) * (dim ? 0.5 : 1);
      ctx.drawImage(star, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
      if (!dim) { ctx.globalAlpha = 0.35 + 0.2 * Math.sin(bgClock * 4 + t.id); ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; TA.rrect(ctx, x + 2, y + 2, w - 4, h - 4, 6 * sc); ctx.stroke(); }
    } else if (t.u.length === 2) {
      ctx.globalAlpha = (alpha == null ? 1 : alpha) * (dim ? 0.45 : 1);
      var s1 = SIGNS[t.u[0]], s2 = SIGNS[t.u[1]], sm = sz * 0.6;
      ctx.drawImage(signSprite(s1.n, s1.c), cx - sm / 2, y + h * 0.27 - sm / 2, sm, sm);
      ctx.drawImage(signSprite(s2.n, s2.c), cx - sm / 2, y + h * 0.73 - sm / 2, sm, sm);
      ctx.strokeStyle = 'rgba(220,225,255,0.55)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(x + 6, cy); ctx.lineTo(x + w - 6, cy); ctx.stroke(); ctx.setLineDash([]);
    } else {
      var sg = SIGNS[t.u[0]];
      ctx.globalAlpha = (alpha == null ? 1 : alpha) * (dim ? 0.42 : 1);
      ctx.drawImage(signSprite(sg.n, sg.c), cx - sz / 2, cy - sz / 2, sz, sz);
    }
    if (t.flash > 0) { ctx.globalAlpha = t.flash * 0.6; ctx.fillStyle = '#fff'; TA.rrect(ctx, x, y, w, h, 7 * sc); ctx.fill(); }
    if (t.lock > 0 && t.where === 'board') {
      ctx.globalAlpha = 0.72; ctx.fillStyle = '#080A12'; TA.rrect(ctx, x, y, w, h, 7 * sc); ctx.fill();
      ctx.globalAlpha = 1;
      var lx = x + w * 0.62, ly = y + h * 0.6; // low and right: the part an upper tile covers last
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.6 * sc; ctx.beginPath(); ctx.arc(lx, ly - 7 * sc, 7 * sc, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = COL.gold; TA.rrect(ctx, lx - 11 * sc, ly - 7 * sc, 22 * sc, 19 * sc, 4 * sc); ctx.fill();
      T(ctx, String(t.lock), lx, ly + 3 * sc, 15 * sc, '#1a1206', 'center', '900');
    }
    ctx.globalAlpha = 1;
  }
  function stateOf(t, o) {
    if (S.sel === t) return 'sel';
    if (t.where === 'pocket') return 'free';
    return freeAt(S.B.L, o, t.i) && t.lock <= 0 ? 'free' : (freeAt(S.B.L, o, t.i) ? 'free' : 'blocked');
  }
  function drawBoard(g, ctx) {
    var B = S.B, o = occ(B), sc = GEO.sc;
    var list = B.tiles.filter(function (t) { return t.where === 'board'; });
    list.sort(function (a, b) { var p = B.L.pos[a.i], q = B.L.pos[b.i]; return p.z - q.z || p.y - q.y || p.x - q.x; });
    var hintOn = S.hint && S.phase === 'play' ? (0.5 + 0.5 * Math.sin(S.t * 6)) : 0;
    var curZ = -1;
    list.forEach(function (t) {
      var p = B.L.pos[t.i], r = tilePos(t.i);
      if (p.z !== curZ) { curZ = p.z; }
      var x = r.x, y = r.y;
      if (t.drop > 0) { var e = t.drop * t.drop; y -= e * 220; }
      if (t.slide > 0) { var k = TA.ease(1 - t.slide); x += t.sx * (1 - k); y += t.sy * (1 - k); }
      if (t.wob > 0) x += Math.sin(t.wob * 30) * 4 * t.wob;
      y -= t.lift * 7;
      var a = t.drop > 0 ? 1 - t.drop : 1;
      // shadow on the layer below
      if (p.z > 0) { ctx.globalAlpha = 0.35 * a; ctx.fillStyle = '#000'; TA.rrect(ctx, x + 5 * sc, y + 8 * sc, r.w, r.h, 7 * sc); ctx.fill(); ctx.globalAlpha = 1; }
      var st = stateOf(t, o);
      if (st !== 'blocked' && t.lock <= 0 && S.phase !== 'build') TA.glow(ctx, x + r.w / 2, y + r.h / 2, r.w * 0.9, S.sel === t ? COL.gold : 'rgba(120,150,255,0.6)', S.sel === t ? 0.45 : 0.13);
      drawTileAt(ctx, t, x, y, sc, st, a);
      if (hintOn && S.hint && (S.hint[0] === t || S.hint[1] === t)) { ctx.globalAlpha = hintOn * 0.9; ctx.strokeStyle = COL.green; ctx.lineWidth = 3; TA.rrect(ctx, x - 3, y - 3, r.w + 6, r.h + 6, 9); ctx.stroke(); ctx.globalAlpha = 1; }
      if (S.kb && S.cursor === t) drawCursor(ctx, x, y, r.w, r.h);
    });
  }
  function drawCursor(ctx, x, y, w, h) {
    var p = 0.6 + 0.4 * Math.sin(bgClock * 8);
    ctx.globalAlpha = p; ctx.strokeStyle = COL.pink; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    TA.rrect(ctx, x - 5, y - 5, w + 10, h + 10, 10); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  function drawFlyers(ctx) {
    S.flyers.forEach(function (f) {
      var k = TA.ease(1 - f.life / f.max);
      var x = TA.lerp(f.x0, f.x1, k), y = TA.lerp(f.y0, f.y1, k), sc = TA.lerp(f.s0, f.park ? f.s1 : f.s0, k);
      var t = f.gone ? { id: f.t.id, kind: f.kind, u: f.u, lock: 0, where: 'gone', flash: k } : f.t;
      if (f.gone) { sc = f.s0 * (1 - 0.35 * k); }
      drawTileAt(ctx, t, x, y, sc, 'free', f.gone ? 1 - k * 0.8 : 1);
    });
  }
  function drawPocket(g, ctx) {
    var B = S.B, n = B.pocket.length;
    if (!n) {
      if (S.stage === 1 && S.phase !== 'build' && !domBox('.ta-ready')) T(ctx, 'Clear all ' + B.L.n + ' tiles to finish the stage', W / 2, 596, 14, 'rgba(210,220,255,0.7)', 'center', '700');
      return;
    }
    T(ctx, 'POCKET', 14, 543, 11, 'rgba(180,195,255,0.75)', 'left', '800');
    for (var k = 0; k < n; k++) {
      var r = slotRect(k), it = B.pocket[k];
      ctx.fillStyle = 'rgba(8,10,18,0.75)'; TA.rrect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 10); ctx.fill();
      ctx.strokeStyle = it ? 'rgba(53,217,242,0.5)' : 'rgba(140,155,230,0.4)'; ctx.lineWidth = 1.5; ctx.setLineDash(it ? [] : [5, 4]);
      TA.rrect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 10); ctx.stroke(); ctx.setLineDash([]);
      if (it && !(it.parking > 0)) {
        var sx = r.x + (r.w - FW * GEO.sc) / 2;
        var tx = r.x + (r.w - FW) / 2;
        drawTileAt(ctx, it, tx, r.y + 2 - (S.sel === it ? 5 : 0), 1, S.sel === it ? 'sel' : 'free', 1);
        void sx;
        if (S.hint && (S.hint[0] === it || S.hint[1] === it)) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(S.t * 6); ctx.strokeStyle = COL.green; ctx.lineWidth = 3; TA.rrect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10); ctx.stroke(); ctx.globalAlpha = 1; }
      } else if (!it && S.sel && S.sel.where === 'board') {
        ctx.globalAlpha = 0.5 + 0.4 * Math.sin(bgClock * 6); T(ctx, '+', r.x + r.w / 2, r.y + r.h / 2 + 1, 30, COL.cyan, 'center', '800'); ctx.globalAlpha = 1;
      }
      if (S.kb && S.cursor === 'slot' + k) drawCursor(ctx, r.x, r.y, r.w, r.h);
    }
    // shuffle button (from stage 4)
    if (S.stage >= 4) {
      var b = SH_BTN, can = S.shuffles > 0 && (S.phase === 'play' || S.phase === 'stuck');
      var pulse = S.phase === 'stuck' && S.shuffles > 0 ? 0.5 + 0.5 * Math.sin(bgClock * 7) : 0;
      ctx.fillStyle = can ? 'rgba(139,92,246,' + (0.22 + pulse * 0.3) + ')' : 'rgba(40,44,70,0.6)';
      TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
      ctx.strokeStyle = can ? COL.violet : 'rgba(120,130,180,0.4)'; ctx.lineWidth = 2; TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke();
      // two arrows icon
      ctx.save(); ctx.translate(b.x + 26, b.y + b.h / 2); ctx.strokeStyle = can ? '#e6dcff' : '#6b7090'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 11, -2.6, 0.4); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 11, 0.55, 3.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, 6); ctx.lineTo(11, 0); ctx.lineTo(15, 5); ctx.stroke(); ctx.restore();
      T(ctx, 'SHUFFLE', b.x + 70, b.y + 23, 11, can ? '#e6dcff' : '#6b7090', 'center', '800');
      var pips = '';
      for (var q = 0; q < MAX_SHUF; q++) {
        ctx.fillStyle = q < S.shuffles ? COL.gold : 'rgba(120,130,180,0.35)';
        ctx.beginPath(); ctx.arc(b.x + 56 + q * 14, b.y + 43, 4.6, 0, 6.2832); ctx.fill();
      }
      void pips;
      if (S.kb && S.cursor === 'shuffle') drawCursor(ctx, b.x, b.y, b.w, b.h);
    }
  }
  /* the kit's coach tip (top) and ready pill (bottom) are page elements; keep our text out from under them */
  var domQ = {}, domQT = -1, domFrame = 0;
  function domBox(sel) {
    if (domQT !== domFrame) { domQ = {}; domQT = domFrame; }
    if (domQ[sel] == null) { var e = document.querySelector('#stage ' + sel); domQ[sel] = !!(e && !e.classList.contains('is-out')); }
    return domQ[sel];
  }
  function drawHud(g, ctx) {
    var coach = domBox('.ta-coach');
    var a = coach ? 0 : 1;
    if (!a) return;
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, 0, W, 76);
    ctx.fillStyle = 'rgba(139,92,246,0.35)'; ctx.fillRect(0, 76, W, 1);
    var s = S.stage, label = s > FINAL ? 'ENCORE ' + (s - FINAL) : 'STAGE ' + s + '/' + FINAL;
    T(ctx, label, 14, 20, 12, COL.cyan, 'left', '800');
    var nm = S.cfg.name.replace(/^Encore \d+ · /, '');
    T(ctx, nm, 14, 42, 19, '#ffffff', 'left', '800');
    // hearts
    for (var k = 0; k < HEARTS; k++) heart(ctx, W - 22 - k * 26, 22, 9, k < S.hearts ? COL.pink : 'rgba(120,130,180,0.3)');
    // tiles cleared: a thin line along the bottom of the bar
    var left = remaining(S.B), tot = S.B.tiles.length, f = 1 - left / tot;
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, 74, W, 3);
    var gr = ctx.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, COL.cyan); gr.addColorStop(1, COL.violet);
    ctx.fillStyle = gr; ctx.fillRect(0, 74, W * f, 3);
    T(ctx, left + ' tiles left', W - 14, 44, 13, 'rgba(220,228,255,0.85)', 'right', '700');
    if (incOn()) drawIncense(ctx);
    // combo meter
    var since = S.t - S.lastPair;
    if (S.combo >= 2 && since < COMBO_T && S.phase === 'play') {
      var m = 1 + 0.5 * Math.min(6, S.combo - 1), k2 = 1 - since / COMBO_T;
      var cx = W / 2 + 64, cy = 30;
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = S.combo >= 5 ? COL.gold : COL.cyan; ctx.beginPath(); ctx.arc(cx, cy, 17, -Math.PI / 2, -Math.PI / 2 + 6.2832 * k2); ctx.stroke();
      T(ctx, 'x' + m, cx, cy + 1, 13, '#fff', 'center', '900');
    }
  }
  function drawIncense(ctx) {
    var x0 = 14, x1 = W - 14, y = 60, k = C(S.inc / INC_MAX, 0, 1), ex = x0 + (x1 - x0) * k;
    var low = S.inc < 8, blink = low ? 0.5 + 0.5 * Math.sin(bgClock * 14) : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; TA.rrect(ctx, x0, y - 3, x1 - x0, 6, 3); ctx.fill();
    var sg = ctx.createLinearGradient(x0, 0, ex, 0); sg.addColorStop(0, '#6b3f2a'); sg.addColorStop(1, low ? '#ff6b6b' : '#c98a5a');
    ctx.fillStyle = sg; TA.rrect(ctx, x0, y - 3, Math.max(6, ex - x0), 6, 3); ctx.fill();
    TA.glow(ctx, ex, y, 16 + (S.incGlow || 0) * 12, low ? '#ff5050' : COL.gold, 0.6 * blink + (S.incGlow || 0) * 0.4);
    ctx.fillStyle = low ? '#ffd0d0' : '#fff3c4'; ctx.beginPath(); ctx.arc(ex, y, 3.4, 0, 6.2832); ctx.fill();
    // smoke wisp
    ctx.save(); ctx.globalAlpha = 0.25; ctx.strokeStyle = '#d8dcff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex, y - 3);
    for (var q = 1; q <= 6; q++) ctx.lineTo(ex + Math.sin(bgClock * 2 + q) * 3, y - 3 - q * 2.2);
    ctx.stroke(); ctx.restore();
  }
  function heart(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.3, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.6, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9); ctx.fill();
  }
  function panel(ctx, x, y, w, h, col) {
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = col || COL.violet; ctx.lineWidth = 2; TA.rrect(ctx, x, y, w, h, 16); ctx.stroke();
  }
  function wrap(ctx, str, x, y, maxW, size, col, lh) {
    ctx.font = '600 ' + size + 'px ' + FONT;
    var words = str.split(' '), line = '', lines = [];
    words.forEach(function (w) { var tst = line ? line + ' ' + w : w; if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = w; } else line = tst; });
    if (line) lines.push(line);
    lines.forEach(function (l, i) { T(ctx, l, x, y + i * (lh || size * 1.3), size, col, 'center', '600'); });
    return lines.length;
  }
  /* buttons of the stuck panel and the ending card (one layout for drawing and for taps) */
  function btnLayout() {
    var out = [];
    if (S.phase === 'stuck') {
      var ay = 214;
      if (S.stage <= 3 && S.shuffles <= 0) out.push({ id: 'free', x: 80, y: ay + 82, w: W - 160, h: 52, label: 'Re-deal (free)', col: COL.cyan, primary: true });
      else {
        if (S.shuffles > 0) out.push({ id: 'shuffle', x: 60, y: ay + 80, w: W - 120, h: 48, label: 'Shuffle (' + S.shuffles + ' left)', col: COL.violet, primary: true });
        out.push({ id: 'heart', x: 60, y: ay + 136, w: W - 120, h: 44, label: S.hearts > 1 ? 'Spend a heart instead' : 'Spend last heart', col: COL.pink, primary: S.shuffles <= 0 });
      }
    } else if (S.phase === 'ending' && S.result) {
      var ey = 150 + 140 + S.result.lines.length * 22 + 6;
      out.push({ id: 'encore', x: 60, y: ey + 30, w: W - 120, h: 50, label: 'Encore piles', col: COL.green, primary: true });
      out.push({ id: 'finish', x: 60, y: ey + 92, w: W - 120, h: 44, label: 'Finish and bank score', col: COL.gold, primary: false });
    }
    return out;
  }
  function button(ctx, b) {
    var x = b.x, y = b.y, w = b.w, h = b.h, col = b.col;
    ctx.fillStyle = b.primary ? col : 'rgba(255,255,255,0.06)'; TA.rrect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; TA.rrect(ctx, x, y, w, h, 12); ctx.stroke();
    T(ctx, b.label, x + w / 2, y + h / 2 + 1, 15, b.primary ? '#0b0d18' : '#fff', 'center', '800');
    if (S.kb && S.cursor === 'btn:' + b.id) drawCursor(ctx, x, y, w, h);
  }
  /* the stage card: stage, name, goal and the new thing it brings; above the pile when there is room */
  function stageCard(ctx, tipId, alpha, prompt) {
    var tip = tipId ? TIPS[tipId] : null, th = THEMES[themeOf(S.stage)];
    var lines = tip ? measureLines(ctx, tip.s, W - 80, 14) : 0;
    var h = 92 + (tip ? 34 + lines * 18 : 0) + (prompt ? 30 : 0);
    var top = boardTop(), y = top - TOP - 8 >= h ? TOP + Math.max(4, (top - TOP - h) / 2 - 4) : Math.max(TOP + 6, (TOP + BOT - h) / 2 - 10);
    if (domBox('.ta-coach')) y = Math.max(y, 108);
    ctx.globalAlpha = alpha;
    panel(ctx, 26, y, W - 52, h, tip ? COL.gold : th.glow);
    T(ctx, S.stage > FINAL ? 'ENCORE ' + (S.stage - FINAL) : 'STAGE ' + S.stage + ' OF ' + FINAL, W / 2, y + 24, 13, COL.cyan, 'center', '800');
    T(ctx, S.cfg.name.replace(/^Encore \d+ · /, ''), W / 2, y + 50, 24, '#fff', 'center', '900');
    T(ctx, 'Clear all ' + S.B.L.n + ' tiles', W / 2, y + 75, 14, 'rgba(220,228,255,0.85)', 'center', '700');
    var yy = y + 92;
    if (tip) {
      ctx.fillStyle = 'rgba(255,209,102,0.25)'; ctx.fillRect(50, yy - 6, W - 100, 1);
      T(ctx, tip.t, W / 2, yy + 14, 16, COL.gold, 'center', '900');
      wrap(ctx, tip.s, W / 2, yy + 38, W - 80, 14, '#e8ecff', 18);
      yy += 34 + lines * 18;
    }
    if (prompt) { ctx.globalAlpha = alpha * (0.6 + 0.4 * Math.sin(bgClock * 4)); T(ctx, prompt, W / 2, yy + 12, 14, '#ffffff', 'center', '800'); }
    ctx.globalAlpha = 1;
  }
  function boardTop() { var m = 1e9; S.B.tiles.forEach(function (t) { if (t.where === 'board') m = Math.min(m, tilePos(t.i).y); }); return m === 1e9 ? TOP : m; }
  function measureLines(ctx, str, maxW, size) {
    ctx.font = '600 ' + size + 'px ' + FONT;
    var words = str.split(' '), line = '', n = 0;
    words.forEach(function (w) { var tst = line ? line + ' ' + w : w; if (ctx.measureText(tst).width > maxW && line) { n++; line = w; } else line = tst; });
    return n + (line ? 1 : 0);
  }
  function drawOverlays(g, ctx) {
    if (!g.begun && S.stage === 1) stageCard(ctx, 'start', 1, null);
    else if (S.phase === 'build') stageCard(ctx, null, C(S.phaseT * 3, 0, 1), null);
    else if (S.phase === 'intro') stageCard(ctx, S.introTip, C(S.phaseT * 4, 0, 1), 'Tap to start');
    else if (S.stage === 1 && S.tipT > 0 && S.tipId === 'start') stageCard(ctx, 'start', C(S.tipT * 2, 0, 1), null);
    else if (S.tipT > 0 && S.tip) {
      // a short toast for things that show up mid-play (combo)
      var y0 = domBox('.ta-coach') ? 108 : 86, al = C(S.tipT * 2, 0, 1) * C((4 - S.tipT) * 4, 0, 1);
      var ln = measureLines(ctx, S.tip.s, W - 64, 13);
      ctx.globalAlpha = al;
      panel(ctx, 20, y0, W - 40, 34 + ln * 17, COL.gold);
      T(ctx, S.tip.t, W / 2, y0 + 16, 14, COL.gold, 'center', '900');
      wrap(ctx, S.tip.s, W / 2, y0 + 34, W - 64, 13, '#e8ecff', 17);
      ctx.globalAlpha = 1;
    }
    if (S.msgT > 0 && S.msg && S.phase === 'play') {
      ctx.globalAlpha = C(S.msgT * 3, 0, 1);
      ctx.font = '700 14px ' + FONT; var mw = ctx.measureText(S.msg.s).width + 28;
      var my = S.B.pocket.length ? 512 : 560;
      if (my > 470 && domBox('.ta-ready')) my = 440;
      ctx.fillStyle = 'rgba(8,10,18,0.85)'; TA.rrect(ctx, W / 2 - mw / 2, my - 15, mw, 30, 15); ctx.fill();
      T(ctx, S.msg.s, W / 2, my + 1, 14, S.msg.c, 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'stuck') {
      var ay = 214;
      ctx.globalAlpha = C(S.phaseT * 4, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.45)'; ctx.fillRect(0, TOP - 10, W, BOT - TOP + 10);
      var free = S.stage <= 3 && S.shuffles <= 0;
      panel(ctx, 34, ay, W - 68, free ? 160 : 196, COL.pink);
      T(ctx, 'NO MOVES LEFT', W / 2, ay + 30, 20, COL.pink, 'center', '900');
      T(ctx, 'No free pair and no room to park.', W / 2, ay + 56, 14, '#dfe4ff', 'center', '600');
      btnLayout().forEach(function (b) { button(ctx, b); });
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'clear' || S.phase === 'ending') {
      var R = S.result, fin = S.phase === 'ending';
      var py = fin ? 150 : 180, ph2 = (fin ? 300 : 160) + R.lines.length * 22;
      ctx.globalAlpha = C(S.phaseT * 4, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.5)'; ctx.fillRect(0, 0, W, H);
      panel(ctx, 30, py, W - 60, ph2, fin ? COL.gold : COL.green);
      if (fin) {
        drawCrown(ctx, W / 2, py + 40);
        T(ctx, 'GRAND TEMPLE CLEARED', W / 2, py + 82, 20, COL.gold, 'center', '900');
        T(ctx, 'You beat Pair Pile!', W / 2, py + 108, 16, '#fff', 'center', '700');
      } else {
        T(ctx, 'STAGE CLEAR', W / 2, py + 34, 24, COL.green, 'center', '900');
        T(ctx, S.cfg.name.replace(/^Encore \d+ · /, ''), W / 2, py + 60, 15, '#dfe4ff', 'center', '700');
      }
      var ly = py + (fin ? 140 : 92);
      R.lines.forEach(function (l, i) {
        T(ctx, l[0], 60, ly + i * 22, 14, '#cfd6ff', 'left', '600');
        T(ctx, '+' + l[1], W - 60, ly + i * 22, 14, '#fff', 'right', '800');
      });
      var ey = ly + R.lines.length * 22 + 6;
      var extra = [];
      if (R.earned) extra.push('+1 shuffle (' + S.shuffles + ' held)');
      if (R.inc) extra.push('+' + R.inc + 's incense');
      if (extra.length) T(ctx, extra.join('   '), W / 2, ey + 4, 14, COL.gold, 'center', '800');
      if (fin) {
        btnLayout().forEach(function (b) { button(ctx, b); });
      } else {
        ctx.globalAlpha *= 0.6 + 0.4 * Math.sin(bgClock * 4);
        T(ctx, 'Tap to continue', W / 2, py + ph2 - 26, 14, '#ffffff', 'center', '700');
      }
      ctx.globalAlpha = 1;
    }
  }
  function drawCrown(ctx, x, y) {
    ctx.save(); ctx.translate(x, y);
    TA.glow(ctx, 0, 0, 60, COL.gold, 0.5);
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(-34, 16); ctx.lineTo(-38, -14); ctx.lineTo(-18, 2); ctx.lineTo(0, -22); ctx.lineTo(18, 2); ctx.lineTo(38, -14); ctx.lineTo(34, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(0, 4, 5, 0, 6.2832); ctx.fill();
    ctx.restore();
  }
  var NODRAW = /[?&]debug\b/.test(location.search) && /[?&]nodraw\b/.test(location.search); // fast bot runs only
  function draw(g, ctx) {
    if (NODRAW) return;
    drawBg(g, ctx);
    if (!S) return;
    drawBoard(g, ctx);
    drawFlyers(ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    domFrame++;
    if (NODRAW) return;
    drawHud(g, ctx);
    drawPocket(g, ctx);
    drawOverlays(g, ctx);
  }
  function idle(g, dt) { bgClock += dt; if (S) S.B.tiles.forEach(function (t) { if (t.drop > 0) t.drop = 0; }); }

  /* ---------- input ---------- */
  function hitButton(x, y) { var bl = btnLayout(); for (var k = 0; k < bl.length; k++) { var b = bl[k]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; } return null; }
  function hitTile(x, y) {
    var B = S.B, list = B.tiles.filter(function (t) { return t.where === 'board'; });
    list.sort(function (a, b) { var p = B.L.pos[a.i], q = B.L.pos[b.i]; return q.z - p.z || q.y - p.y || q.x - p.x; });
    for (var k = 0; k < list.length; k++) { var r = tilePos(list[k].i); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h + DEP * GEO.sc) return list[k]; }
    // forgiving: the nearest free tile within reach
    var best = null, bd = 26 * 26, o = occ(B);
    list.forEach(function (t) { if (!freeAt(B.L, o, t.i)) return; var r = tilePos(t.i), dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h); var d = dx * dx + dy * dy; if (d < bd) { bd = d; best = t; } });
    return best;
  }
  function hitSlot(x, y) {
    for (var k = 0; k < S.B.pocket.length; k++) { var r = slotRect(k); if (x >= r.x - 6 && x <= r.x + r.w + 6 && y >= r.y - 8 && y <= r.y + r.h + 10) return k; }
    return -1;
  }
  function inShuffle(x, y) { var b = SH_BTN; return S.stage >= 4 && x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 8 && y <= b.y + b.h + 10; }
  function leaveIntro(g) { if (S.phase === 'intro' && S.phaseT > 0.45) { S.phase = 'play'; S.phaseT = 0; g.sfx('select'); checkStuck(g); } }
  function tapAt(g, x, y) {
    if (S.phase === 'intro') { leaveIntro(g); return; }
    if (S.phase === 'clear') { continueOn(g); return; }
    if (S.phase === 'ending') { var id0 = hitButton(x, y); if (id0 === 'encore') encore(g); else if (id0 === 'finish' && S.phaseT > 0.6) endRun(g, true); return; }
    if (S.phase === 'stuck') { var id = hitButton(x, y); if (id) stuckChoice(g, id); else if (inShuffle(x, y) && S.shuffles > 0) stuckChoice(g, 'shuffle'); return; }
    if (S.phase !== 'play') return;
    if (inShuffle(x, y)) {
      if (S.shuffles > 0) doShuffle(g, true); else { g.sfx('miss'); say('No shuffles left: clear a stage to earn one', '#c9d3ff'); }
      return;
    }
    var k = hitSlot(x, y);
    if (k >= 0) { tapSlot(g, k); return; }
    var t = hitTile(x, y);
    if (t) { pickTile(g, t); return; }
    if (S.sel) { S.sel = null; g.sfx('tick'); }
  }
  /* keyboard: a cursor over everything you can press */
  function targets() {
    var out = [], o = occ(S.B);
    if (S.phase === 'play') {
      S.B.tiles.forEach(function (t) { if (t.where === 'board' && freeAt(S.B.L, o, t.i)) { var r = tilePos(t.i); out.push({ id: t, x: r.x + r.w / 2, y: r.y + r.h / 2 }); } });
      S.B.pocket.forEach(function (it, k) { var r = slotRect(k); out.push({ id: 'slot' + k, x: r.x + r.w / 2, y: r.y + r.h / 2 }); });
      if (S.stage >= 4) out.push({ id: 'shuffle', x: SH_BTN.x + SH_BTN.w / 2, y: SH_BTN.y + SH_BTN.h / 2 });
    } else btnLayout().forEach(function (b) { out.push({ id: 'btn:' + b.id, x: b.x + b.w / 2, y: b.y + b.h / 2 }); });
    return out;
  }
  function curPos() { var tg = targets(); for (var k = 0; k < tg.length; k++) if (tg[k].id === S.cursor) return tg[k]; return null; }
  function moveCursor(dx, dy) {
    var tg = targets(); if (!tg.length) return;
    var cur = curPos();
    if (!cur) { S.cursor = tg[0].id; return; }
    var best = null, bs = 1e9;
    tg.forEach(function (p) {
      if (p.id === cur.id) return;
      var vx = p.x - cur.x, vy = p.y - cur.y, along = vx * dx + vy * dy;
      if (along <= 4) return;
      var side = Math.abs(vx * dy - vy * dx);
      if (side > along * 2.2) return;
      var sc = along + side * 1.1;
      if (sc < bs) { bs = sc; best = p; }
    });
    if (best) { S.cursor = best.id; TA.sfx('tick'); }
  }
  function pressCursor(g) {
    var c = S.cursor;
    if (S.phase === 'intro') { leaveIntro(g); return; }
    if (S.phase === 'clear') { continueOn(g); return; }
    if (S.phase === 'stuck' || S.phase === 'ending') {
      if (typeof c === 'string' && c.indexOf('btn:') === 0) { var id = c.slice(4); if (S.phase === 'stuck') stuckChoice(g, id); else if (id === 'encore') encore(g); else if (id === 'finish' && S.phaseT > 0.6) endRun(g, true); }
      else { var tg = targets(); if (tg.length) S.cursor = tg[0].id; }
      return;
    }
    if (S.phase !== 'play') return;
    if (!c || !curPos()) { var tg2 = targets(); if (tg2.length) S.cursor = tg2[0].id; return; }
    if (c === 'shuffle') { if (S.shuffles > 0) doShuffle(g, true); else g.sfx('miss'); return; }
    if (typeof c === 'string' && c.indexOf('slot') === 0) { tapSlot(g, +c.slice(4)); return; }
    pickTile(g, c);
    if (c.where !== 'board' || !curPos()) { var tg3 = targets(); if (tg3.length) S.cursor = tg3[0].id; }
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__pairpile = function () { return S; };
    window.__pairpileCore = { layout: layout, SHAPES: SHAPES, STAGES: STAGES, stageCfg: stageCfg, deal: deal, replayPlan: replayPlan, solve: solve, moves: moves, items: items, canMatch: canMatch, applyMatch: applyMatch,
      cloneB: cloneB, occ: occ, freeAt: freeAt, shuffleBoard: shuffleBoard, remaining: remaining, canPark: canPark, tilePos: tilePos, slotRect: slotRect, SH_BTN: SH_BTN, FINAL: FINAL, pocketCap: pocketCap,
      btnLayout: function () { return btnLayout(); }, jump: function (s) { beginStage(TA.current, s); } };
  }
  TA.run({
    slug: 'pair-pile', width: W, height: H, maxScale: 1.25,
    waitForInput: true,
    coach: 'Tap two bright tiles with the same sign to clear them.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Ten piles up to the Grand Temple, then Encore piles. Three hearts.' },
      { id: 'daily', label: "Today's run", hint: 'Same piles and shuffles for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); },
    update: function (g, dt, raw) { bgClock += raw; update(g, dt); },
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) { S.kb = false; tapAt(g, p.x, p.y); void e; },
    key: function (g, k) {
      if (k === 'ArrowLeft' || k === 'KeyA') { S.kb = true; moveCursor(-1, 0); return; }
      if (k === 'ArrowRight' || k === 'KeyD') { S.kb = true; moveCursor(1, 0); return; }
      if (k === 'ArrowUp' || k === 'KeyW') { S.kb = true; moveCursor(0, -1); return; }
      if (k === 'ArrowDown' || k === 'KeyS') { S.kb = true; moveCursor(0, 1); return; }
      if (k === 'Space' || k === 'Enter') { S.kb = true; pressCursor(TA.current); return; }
      if (k === 'KeyR' || k === 'KeyX') { if (S.phase === 'play' && S.stage >= 4) { if (S.shuffles > 0) doShuffle(g, true); else g.sfx('miss'); } else if (S.phase === 'stuck') stuckChoice(g, S.shuffles > 0 ? 'shuffle' : (S.stage <= 3 ? 'free' : 'heart')); return; }
      if (/^Digit[1-3]$/.test(k) && S.phase === 'play') { var n = +k.slice(5) - 1; if (n < S.B.pocket.length) tapSlot(g, n); return; }
      if (k === 'KeyF' && S.phase === 'ending' && S.phaseT > 0.6) endRun(g, true);
    }
  });
})();
