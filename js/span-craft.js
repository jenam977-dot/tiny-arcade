/* Span Craft — build a bridge, then watch it hold. Drag beams between joints
   over a gap within a budget, press TEST, and a little cart drives across
   while the truss flexes and glows green, amber, red, then snaps.
   Twenty levels in four places (wood, then steel, cables, a heavier truck and
   a tall-ship lane), ending with the Great Span; Encore spans follow.
   Every level ships with a reference bridge under its gold price that this
   same simulation carries across (checked again at runtime for Encore spans
   and mirrored Today's-run layouts). Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp;
  var W = 400, H = 640, G = 40, DECK = 7, DECKY = DECK * G, WATER = 500, TOP = 64, FB = 532;
  var ROWMIN = 2, ROWMAX = 12, STEP = 1 / 60, SUB = 16, GRAV = 600;

  /* ---------- materials ---------- */
  // cost per grid cell of length, max length in cells, stiffness, strength, mass per cell
  var MATS = {
    road: { id: 'road', name: 'Road', cost: 30, max: 3, E: 6000, str: 6600, mass: 0.5, col: '#ffd166', key: 'Digit1' },
    wood: { id: 'wood', name: 'Wood', cost: 20, max: 3, E: 5000, str: 6000, mass: 0.35, col: '#e8a25c', key: 'Digit2' },
    steel: { id: 'steel', name: 'Steel', cost: 50, max: 4, E: 14000, str: 16000, mass: 0.7, col: '#8fb4ff', key: 'Digit3' },
    cable: { id: 'cable', name: 'Cable', cost: 15, max: 10, E: 12000, str: 6000, mass: 0.1, col: '#35d9f2', key: 'Digit4', tension: true }
  };
  var MAT_ORDER = ['road', 'wood', 'steel', 'cable'];
  var LOADS = {
    car: { id: 'car', name: 'Cart', mass: 5, speed: 92, half: 15, len: 40 },
    truck: { id: 'truck', name: 'Truck', mass: 11, speed: 70, half: 24, len: 62 }
  };

  /* ---------- levels ----------
     L, R: cliff edge columns. anchors: extra fixed joints [col,row].
     mats: what can be built. load: car or truck. lane: [c1,c2] ship lane (no build under the deck).
     ref: the checked reference bridge [c1,r1,c2,r2,mat] (r=road w=wood s=steel c=cable). */
  function road(r) { var c = [].slice.call(arguments, 1), o = []; for (var i = 0; i < c.length - 1; i++) o.push([c[i], r, c[i + 1], r, 'r']); return o; }
  function M(m, list) { return list.map(function (q) { return [q[0], q[1], q[2], q[3], m]; }); }
  function cat() { return [].concat.apply([], arguments); }
  var RW = ['road', 'wood'], RWS = ['road', 'wood', 'steel'], ALL = ['road', 'wood', 'steel', 'cable'];
  var LEVELS = [
    // Stage 1: Timber Creek
    { name: 'First Plank', L: 3, R: 7, anchors: [[5, 7]], mats: ['road'], slack: 2, ref: road(7, 3, 5, 7) },
    { name: 'Prop It Up', L: 3, R: 7, anchors: [[3, 9], [7, 9]], mats: RW, slack: 2, ref: cat(road(7, 3, 5, 7), M('w', [[3, 9, 5, 7], [7, 9, 5, 7]])) },
    { name: 'Wider Creek', L: 2, R: 8, anchors: [[2, 9], [2, 10], [8, 9], [8, 10]], mats: RW, tip: 'stars', ref: cat(road(7, 2, 4, 6, 8), M('w', [[2, 9, 4, 7], [8, 9, 6, 7]])) },
    { name: 'Over the Top', L: 2, R: 8, anchors: [], mats: RW, tip: 'above', ref: cat(road(7, 2, 4, 6, 8), M('w', [[2, 7, 3, 5], [3, 5, 4, 7], [4, 7, 5, 5], [5, 5, 6, 7], [6, 7, 7, 5], [7, 5, 8, 7], [3, 5, 5, 5], [5, 5, 7, 5]])) },
    { name: 'Timber Trestle', L: 1, R: 9, anchors: [[1, 9], [9, 9], [5, 10]], mats: RW, ref: cat(road(7, 1, 3, 5, 7, 9), M('w', [[1, 9, 3, 7], [9, 9, 7, 7], [5, 10, 5, 7]])) },
    // Stage 2: Iron Ravine
    { name: 'Steel Arrives', L: 2, R: 8, anchors: [[2, 10], [8, 10]], mats: RWS, ref: cat(road(7, 2, 4, 6, 8), M('s', [[2, 10, 4, 7], [8, 10, 6, 7]])) },
    { name: 'Deep Ravine', L: 1, R: 9, anchors: [[1, 10], [9, 10]], mats: RWS, ref: cat(road(7, 1, 3, 5, 7, 9), M('s', [[1, 10, 3, 7], [9, 10, 7, 7]]), M('w', [[3, 7, 4, 9], [4, 9, 5, 7], [7, 7, 6, 9], [6, 9, 5, 7], [4, 9, 6, 9]])) },
    { name: 'Heavy Load', L: 2, R: 8, anchors: [[2, 9], [8, 9]], mats: RWS, load: 'truck', ref: cat(road(7, 2, 4, 6, 8), M('s', [[2, 9, 4, 7], [8, 9, 6, 7]])) },
    { name: 'Freight Trestle', L: 1, R: 9, anchors: [[1, 9], [9, 9], [5, 11]], mats: RWS, load: 'truck', ref: cat(road(7, 1, 3, 5, 7, 9), M('s', [[1, 9, 3, 7], [9, 9, 7, 7], [5, 11, 5, 7]])) },
    { name: 'Iron Gorge', L: 1, R: 9, anchors: [], mats: RWS, load: 'truck', ref: cat(road(7, 1, 3, 5, 7, 9), M('s', [[1, 7, 3, 5], [3, 5, 5, 5], [5, 5, 7, 5], [7, 5, 9, 7], [3, 5, 5, 7], [7, 5, 5, 7]]), M('w', [[3, 5, 3, 7], [5, 5, 5, 7], [7, 5, 7, 7]])) },
    // Stage 3: Cable Canyon
    { name: 'Hang It', L: 2, R: 8, anchors: [[2, 3], [8, 3]], mats: ALL, ref: cat(road(7, 2, 4, 6, 8), M('c', [[2, 3, 4, 7], [8, 3, 6, 7]])) },
    { name: 'Fan Out', L: 1, R: 9, anchors: [[1, 3], [9, 3]], mats: ALL, ref: cat(road(7, 1, 3, 5, 7, 9), M('c', [[1, 3, 3, 7], [1, 3, 5, 7], [9, 3, 7, 7], [9, 3, 5, 7]])) },
    { name: 'Cable Freight', L: 1, R: 9, anchors: [[1, 4], [9, 4]], mats: ALL, load: 'truck', ref: cat(road(7, 1, 2, 3, 4, 5, 6, 7, 8, 9), M('c', [[1, 4, 2, 7], [1, 4, 3, 7], [1, 4, 4, 7], [1, 4, 5, 7], [9, 4, 8, 7], [9, 4, 7, 7], [9, 4, 6, 7], [9, 4, 5, 7]])) },
    { name: 'One Tower', L: 1, R: 9, anchors: [[1, 2], [9, 10]], mats: ALL, load: 'truck', ref: cat(road(7, 1, 2, 3, 4, 5, 6, 7, 8, 9), M('c', [[1, 2, 2, 7], [1, 2, 3, 7], [1, 2, 4, 7], [1, 2, 5, 7], [1, 2, 6, 7]]), M('s', [[9, 10, 7, 7], [9, 10, 8, 7]])) },
    { name: 'Canyon Crossing', L: 1, R: 9, anchors: [[1, 3], [9, 3], [5, 11]], mats: ALL, load: 'truck', ref: cat(road(7, 1, 2, 3, 4, 5, 6, 7, 8, 9), M('c', [[1, 3, 2, 7], [1, 3, 3, 7], [1, 3, 4, 7], [9, 3, 8, 7], [9, 3, 7, 7], [9, 3, 6, 7]]), M('s', [[5, 11, 5, 7]])) },
    // Stage 4: Ship Lane
    { name: 'Tall Ship', L: 2, R: 8, anchors: [[2, 4], [8, 4], [2, 9], [8, 9]], lane: [3, 7], mats: ALL, ref: cat(road(7, 2, 4, 6, 8), M('c', [[2, 4, 4, 7], [8, 4, 6, 7]])) },
    { name: 'Harbor Freight', L: 2, R: 8, anchors: [[2, 4], [8, 4], [2, 9], [8, 9]], lane: [3, 7], mats: ALL, load: 'truck', ref: cat(road(7, 2, 4, 6, 8), M('c', [[2, 4, 4, 7], [8, 4, 6, 7], [2, 4, 6, 7], [8, 4, 4, 7]])) },
    { name: 'Wide Lane', L: 1, R: 9, anchors: [[1, 3], [9, 3]], lane: [2, 8], mats: ALL, load: 'truck', ref: cat(road(7, 1, 3, 5, 7, 9), M('c', [[1, 3, 3, 7], [1, 3, 5, 7], [9, 3, 7, 7], [9, 3, 5, 7], [1, 3, 7, 7], [9, 3, 3, 7]])) },
    { name: 'Arch Over', L: 1, R: 9, anchors: [[1, 9], [9, 9]], lane: [2, 8], mats: ALL, load: 'truck', ref: cat(road(7, 1, 3, 5, 7, 9), M('s', [[1, 7, 3, 5], [3, 5, 5, 4], [5, 4, 7, 5], [7, 5, 9, 7], [5, 4, 5, 7]]), M('c', [[3, 5, 3, 7], [7, 5, 7, 7]]), M('w', [[3, 5, 5, 7], [7, 5, 5, 7]])) },
    { name: 'The Great Span', L: 1, R: 9, anchors: [[1, 2], [9, 2], [1, 9], [9, 9]], lane: [2, 8], mats: ALL, load: 'truck', slack: 1.6, tip: 'final', ref: cat(road(7, 1, 2, 3, 4, 5, 6, 7, 8, 9), M('c', [[1, 2, 2, 7], [1, 2, 3, 7], [1, 2, 4, 7], [1, 2, 5, 7], [9, 2, 8, 7], [9, 2, 7, 7], [9, 2, 6, 7], [9, 2, 5, 7]])) }
  ];
  var FINAL = LEVELS.length;

  /* ---------- geometry helpers ---------- */
  function key(c, r) { return c + ',' + r; }
  function cellLen(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }
  function beamCost(b) { return Math.round(cellLen(b.a, b.b) * MATS[b.m].cost); }
  function designCost(d) { var s = 0; for (var i = 0; i < d.length; i++) s += beamCost(d[i]); return s; }
  var MCODE = { r: 'road', w: 'wood', s: 'steel', c: 'cable' };
  function refDesign(lv) { return lv.ref.map(function (q) { return { a: [q[0], q[1]], b: [q[2], q[3]], m: MCODE[q[4]] }; }); }

  /* resolve a level (mirror optional) into what the sim and the view use */
  function resolve(def, idx, mirror) {
    var mx = function (c) { return mirror ? 10 - c : c; };
    var L = mirror ? 10 - def.R : def.L, R = mirror ? 10 - def.L : def.R;
    var anchors = [[L, DECK], [R, DECK]];
    (def.anchors || []).forEach(function (a) { anchors.push([mx(a[0]), a[1]]); });
    var lv = {
      idx: idx, n: idx + 1, def: def, name: def.name, L: L, R: R, mirror: !!mirror,
      anchors: anchors, mats: def.mats, load: def.load || 'car',
      lane: def.lane ? (mirror ? [10 - def.lane[1], 10 - def.lane[0]] : def.lane.slice()) : null,
      ref: def.ref.map(function (q) { return [mx(q[0]), q[1], mx(q[2]), q[3], q[4]]; })
    };
    lv.refCost = designCost(refDesign(lv));
    var r10 = function (v) { return Math.ceil(v / 10) * 10; };
    lv.gold = r10(lv.refCost * 1.06);
    lv.silver = r10(lv.refCost * 1.3);
    lv.budget = r10(lv.refCost * (def.slack || 1.75));
    return lv;
  }
  function isAnchor(lv, c, r) { for (var i = 0; i < lv.anchors.length; i++) if (lv.anchors[i][0] === c && lv.anchors[i][1] === r) return true; return false; }
  /* a beam may not pass under the deck inside a ship lane */
  function crossesLane(lv, a, b) {
    if (!lv.lane) return false;
    var x1 = lv.lane[0] * G + 2, x2 = lv.lane[1] * G - 2, y1 = DECKY + 4, y2 = WATER;
    var ax = a[0] * G, ay = a[1] * G, bx = b[0] * G, by = b[1] * G;
    for (var i = 0; i <= 24; i++) {
      var t = i / 24, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (x > x1 && x < x2 && y > y1 && y < y2) return true;
    }
    return false;
  }
  /* a joint may sit on any grid point in the sky, not inside the rock */
  function pointOK(lv, c, r) {
    if (r < ROWMIN || r > ROWMAX || c < 0 || c > 10) return false;
    if (isAnchor(lv, c, r)) return true;
    if (c <= lv.L && r >= DECK) return false;
    if (c >= lv.R && r >= DECK) return false;
    if (c < 0 || c > 10) return false;
    return true;
  }

  /* add a beam to a design: splits at joints it passes through, skips duplicates.
     returns { ok, reason, added:[beams] } without changing d when not ok */
  function tryAdd(lv, d, a, b, m) {
    if (a[0] === b[0] && a[1] === b[1]) return { ok: false, reason: 'short' };
    if (!pointOK(lv, a[0], a[1]) || !pointOK(lv, b[0], b[1])) return { ok: false, reason: 'rock' };
    if (cellLen(a, b) > MATS[m].max + 1e-6) return { ok: false, reason: 'long' };
    if (crossesLane(lv, a, b)) return { ok: false, reason: 'lane' };
    // existing joints strictly inside the segment
    var joints = jointsOf(lv, d), cuts = [0, 1];
    var dx = b[0] - a[0], dy = b[1] - a[1];
    for (var k in joints) {
      var p = joints[k];
      var t = Math.abs(dx) >= Math.abs(dy) ? (p[0] - a[0]) / dx : (p[1] - a[1]) / dy;
      if (t <= 1e-6 || t >= 1 - 1e-6) continue;
      if (Math.abs(a[0] + dx * t - p[0]) < 1e-6 && Math.abs(a[1] + dy * t - p[1]) < 1e-6) cuts.push(t);
    }
    cuts.sort(function (x, y) { return x - y; });
    var added = [];
    for (var i = 0; i < cuts.length - 1; i++) {
      var pa = [Math.round(a[0] + dx * cuts[i]), Math.round(a[1] + dy * cuts[i])];
      var pb = [Math.round(a[0] + dx * cuts[i + 1]), Math.round(a[1] + dy * cuts[i + 1])];
      if (hasBeam(d, pa, pb) || hasBeam(added, pa, pb)) continue;
      added.push({ a: pa, b: pb, m: m });
    }
    if (!added.length) return { ok: false, reason: 'dup' };
    return { ok: true, added: added };
  }
  /* a new joint that lands in the middle of an old beam splits that beam, so beams never overlap */
  function splitAtNewJoints(d, added) {
    var pts = [], out = [];
    added.forEach(function (q) { pts.push(q.a, q.b); });
    for (var i = d.length - 1; i >= 0; i--) {
      var q = d[i];
      if (added.indexOf(q) > -1) continue;
      var dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], hit = null;
      for (var k = 0; k < pts.length && !hit; k++) {
        var p = pts[k], t = Math.abs(dx) >= Math.abs(dy) ? (p[0] - q.a[0]) / dx : (p[1] - q.a[1]) / dy;
        if (t <= 1e-6 || t >= 1 - 1e-6) continue;
        if (Math.abs(q.a[0] + dx * t - p[0]) < 1e-6 && Math.abs(q.a[1] + dy * t - p[1]) < 1e-6) hit = p;
      }
      if (!hit) continue;
      d.splice(i, 1);
      var parts = [];
      [[q.a, hit], [hit, q.b]].forEach(function (ab) { if (!hasBeam(d, ab[0], ab[1])) { var nq = { a: ab[0], b: ab[1], m: q.m }; d.push(nq); parts.push(nq); } });
      out.push({ old: q, parts: parts });
      i = d.length; // look again: a beam may need more than one cut
    }
    return out;
  }
  function hasBeam(d, a, b) {
    for (var i = 0; i < d.length; i++) {
      var q = d[i];
      if ((q.a[0] === a[0] && q.a[1] === a[1] && q.b[0] === b[0] && q.b[1] === b[1]) || (q.a[0] === b[0] && q.a[1] === b[1] && q.b[0] === a[0] && q.b[1] === a[1])) return true;
    }
    return false;
  }
  function jointsOf(lv, d) {
    var j = {};
    lv.anchors.forEach(function (a) { j[key(a[0], a[1])] = a; });
    d.forEach(function (q) { j[key(q.a[0], q.a[1])] = q.a; j[key(q.b[0], q.b[1])] = q.b; });
    return j;
  }

  /* ---------- the simulation (one code path for the game, the bots and the proofs) ---------- */
  function makeSim(lv, d, loadId) {
    var s = { lv: lv, nodes: [], beams: [], map: {}, t: 0, events: [], result: null, maxRatio: 0, broke: 0 };
    function node(p) {
      var k = key(p[0], p[1]);
      if (s.map[k] != null) return s.map[k];
      var fixed = isAnchor(lv, p[0], p[1]);
      s.nodes.push({ x: p[0] * G, y: p[1] * G, px: p[0] * G, py: p[1] * G, vx: 0, vy: 0, m: 0.25, w: 0, fixed: fixed, fx: 0, fy: 0, c: p[0], r: p[1] });
      return (s.map[k] = s.nodes.length - 1);
    }
    lv.anchors.forEach(function (a) { node(a); });
    d.forEach(function (q) {
      var ia = node(q.a), ib = node(q.b), M = MATS[q.m], L0 = cellLen(q.a, q.b) * G;
      var k = M.E * G / L0;
      s.beams.push({ a: ia, b: ib, m: q.m, L0: L0, alpha: 1 / k, f: 0, fs: 0, ratio: 0, broken: false, src: q, slack: false });
      var mass = M.mass * L0 / G;
      s.nodes[ia].m += mass / 2; s.nodes[ib].m += mass / 2;
    });
    s.nodes.forEach(function (n) { n.w = n.fixed ? 0 : 1 / n.m; });
    var LD = LOADS[loadId || lv.load];
    s.cart = { ld: LD, x: -LD.len, y: DECKY, vx: 0, vy: 0, ang: 0, va: 0, state: 'wait', wheels: [{ off: -LD.half, y: DECKY }, { off: LD.half, y: DECKY }], wait: 0.9 };
    return s;
  }
  function support(s, x, prevY) {
    var lv = s.lv, best = null, bd = 1e9;
    if (x <= lv.L * G + 0.5 || x >= lv.R * G - 0.5) { best = { y: DECKY, beam: -1, t: 0 }; bd = Math.abs(DECKY - prevY); if (bd > 18) { best = null; bd = 1e9; } }
    for (var i = 0; i < s.beams.length; i++) {
      var b = s.beams[i];
      if (b.broken || b.m !== 'road') continue;
      var A = s.nodes[b.a], B = s.nodes[b.b];
      var dx = B.x - A.x;
      if (Math.abs(dx) < 8) continue;
      var t = (x - A.x) / dx;
      if (t < 0 || t > 1) continue;
      var y = A.y + (B.y - A.y) * t, dy = y - prevY;
      if (dy < -14 || dy > 18) continue;
      if (Math.abs(dy) < bd) { bd = Math.abs(dy); best = { y: y, beam: i, t: t }; }
    }
    return best;
  }
  function stepSim(s) {
    var i, j, n, b, A, B, cart = s.cart, LD = cart.ld;
    s.t += STEP;
    s.events.length = 0;
    for (i = 0; i < s.nodes.length; i++) { s.nodes[i].fx = 0; s.nodes[i].fy = 0; }
    // the cart: wait for the bridge to settle, drive, or fall
    if (cart.state === 'wait') { cart.wait -= STEP; if (cart.wait <= 0) cart.state = 'drive'; }
    if (cart.state === 'drive') {
      cart.x += LD.speed * STEP;
      var ok = true, ys = [];
      for (j = 0; j < 2; j++) {
        var wh = cart.wheels[j], sp = support(s, cart.x + wh.off, wh.y);
        if (!sp) { ok = false; break; }
        wh.y = sp.y; ys.push(sp);
      }
      if (!ok) {
        cart.state = 'fall'; cart.vx = LD.speed * 0.8; cart.vy = -20; cart.va = 2.2;
        s.events.push({ type: 'fall', x: cart.x, y: cart.y });
      } else {
        var wl = LD.mass * GRAV / 2;
        for (j = 0; j < 2; j++) {
          var q = ys[j];
          if (q.beam < 0) continue;
          b = s.beams[q.beam];
          s.nodes[b.a].fy += wl * (1 - q.t); s.nodes[b.b].fy += wl * q.t;
        }
        cart.y = (cart.wheels[0].y + cart.wheels[1].y) / 2;
        cart.ang = Math.atan2(cart.wheels[1].y - cart.wheels[0].y, LD.half * 2);
        if (cart.x - LD.half > s.lv.R * G + 36) { cart.state = 'done'; s.result = 'pass'; }
      }
    } else if (cart.state === 'fall') {
      cart.vy += GRAV * STEP; cart.x += cart.vx * STEP; cart.y += cart.vy * STEP; cart.ang += cart.va * STEP;
      if (cart.y > WATER + 6) { cart.state = 'sunk'; s.result = 'fail'; s.events.push({ type: 'splash', x: cart.x, y: WATER }); }
    }
    // the truss: small-step XPBD, SUB substeps of one iteration each
    var h = STEP / SUB, h2 = h * h, damp = Math.exp(-4 * h);
    for (i = 0; i < s.beams.length; i++) s.beams[i].f = 0;
    for (var k = 0; k < SUB; k++) {
      for (i = 0; i < s.nodes.length; i++) {
        n = s.nodes[i];
        if (n.fixed) continue;
        n.vx = (n.vx + n.fx * n.w * h) * damp;
        n.vy = (n.vy + (GRAV + n.fy * n.w) * h) * damp;
        n.px = n.x; n.py = n.y;
        n.x += n.vx * h; n.y += n.vy * h;
      }
      for (i = 0; i < s.beams.length; i++) {
        b = s.beams[i];
        if (b.broken) continue;
        A = s.nodes[b.a]; B = s.nodes[b.b];
        var ws = A.w + B.w;
        if (ws === 0) continue;
        var dx = B.x - A.x, dy = B.y - A.y, len = Math.sqrt(dx * dx + dy * dy) || 1e-6, Cn = len - b.L0;
        if (MATS[b.m].tension && Cn < 0) { b.slack = true; continue; }
        b.slack = false;
        var at = b.alpha / h2, sc = Cn / (ws + at), nx = dx / len, ny = dy / len;
        A.x += A.w * sc * nx; A.y += A.w * sc * ny;
        B.x -= B.w * sc * nx; B.y -= B.w * sc * ny;
        b.f += sc / h2;
      }
      for (i = 0; i < s.nodes.length; i++) {
        n = s.nodes[i];
        if (n.fixed) continue;
        n.vx = (n.x - n.px) / h; n.vy = (n.y - n.py) / h;
        if (n.y > WATER + 400) { n.y = WATER + 400; n.vy = 0; n.vx = 0; }
      }
    }
    for (i = 0; i < s.beams.length; i++) {
      b = s.beams[i];
      if (b.broken) continue;
      b.f /= SUB;
      b.fs += (b.f - b.fs) * 0.3;
      b.ratio = Math.abs(b.fs) / MATS[b.m].str;
      if (b.ratio > s.maxRatio && s.t > 0.3) s.maxRatio = b.ratio;
      if (b.ratio > 1 && s.t > 0.05) {
        b.broken = true; s.broke++;
        A = s.nodes[b.a]; B = s.nodes[b.b];
        s.events.push({ type: 'snap', x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, m: b.m, beam: i });
      }
    }
    if (!s.result && s.t > 20) { s.result = 'fail'; }
  }
  function runHeadless(lv, d, loadId) {
    var s = makeSim(lv, d, loadId);
    while (!s.result) stepSim(s);
    return { pass: s.result === 'pass', maxRatio: s.maxRatio, broke: s.broke, t: s.t };
  }


  /* road must run from the near edge to the far edge before a test */
  function roadConnected(lv, d) {
    var adj = {}, k;
    d.forEach(function (q) {
      if (q.m !== 'road') return;
      var a = key(q.a[0], q.a[1]), b = key(q.b[0], q.b[1]);
      (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a);
    });
    var start = key(lv.L, DECK), goal = key(lv.R, DECK), seen = {}, st = [start];
    seen[start] = 1;
    while (st.length) { k = st.pop(); if (k === goal) return true; (adj[k] || []).forEach(function (n) { if (!seen[n]) { seen[n] = 1; st.push(n); } }); }
    return false;
  }

  /* ---------- run plan: which level comes next ---------- */
  var STAGES = [
    { name: 'Timber Creek', accent: '#A3E635', sky: ['#07121a', '#0e1f2a'], rock: '#1b2430', edge: '#A3E635', hill: 'rgba(80,160,110,0.18)', hill2: 'rgba(40,110,80,0.22)' },
    { name: 'Iron Ravine', accent: '#FFD166', sky: ['#120c10', '#21141c'], rock: '#2a1c22', edge: '#FFB347', hill: 'rgba(200,110,60,0.16)', hill2: 'rgba(150,70,50,0.2)' },
    { name: 'Cable Canyon', accent: '#35D9F2', sky: ['#080a18', '#151a36'], rock: '#1c1f38', edge: '#35D9F2', hill: 'rgba(77,141,255,0.16)', hill2: 'rgba(139,92,246,0.2)' },
    { name: 'Ship Lane', accent: '#F472B6', sky: ['#0b0816', '#1d1230'], rock: '#221a34', edge: '#F472B6', hill: 'rgba(244,114,182,0.14)', hill2: 'rgba(139,92,246,0.2)' },
    { name: 'Encore', accent: '#8B5CF6', sky: ['#080A12', '#161a33'], rock: '#1d1a33', edge: '#8B5CF6', hill: 'rgba(139,92,246,0.18)', hill2: 'rgba(77,141,255,0.18)' }
  ];
  function stageOf(n) { return n > FINAL ? 4 : Math.floor((n - 1) / 5); }
  /* Encore k: a remix of levels 6-20, mirrored on odd rounds, the truck when the
     reference still holds it, and a tighter budget each round. Checked here. */
  var checkCache = {};
  function refHolds(lv, loadId) {
    var k = lv.idx + ':' + (lv.mirror ? 1 : 0) + ':' + loadId;
    if (checkCache[k] == null) checkCache[k] = runHeadless(lv, refDesign(lv), loadId).pass;
    return checkCache[k];
  }
  function levelFor(seqEntry, n) {
    var lv = resolve(LEVELS[seqEntry.i], seqEntry.i, seqEntry.mirror);
    if (seqEntry.mirror && !refHolds(lv, lv.load)) lv = resolve(LEVELS[seqEntry.i], seqEntry.i, false);
    lv.n = n;
    if (n > FINAL) {
      var k = n - FINAL;
      if (lv.load === 'car' && refHolds(lv, 'truck')) lv.load = 'truck';
      var slack = Math.max(1.2, 1.6 - 0.04 * k), r10 = function (v) { return Math.ceil(v / 10) * 10; };
      lv.budget = Math.max(lv.silver, r10(lv.refCost * slack));
      lv.name = lv.name;
    }
    return lv;
  }
  function planRun(rng, daily) {
    var seq = [], s, i;
    for (s = 0; s < 4; s++) {
      var mid = [s * 5 + 1, s * 5 + 2, s * 5 + 3];
      if (daily) for (i = mid.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = mid[i]; mid[i] = mid[j]; mid[j] = t; }
      [s * 5].concat(mid, [s * 5 + 4]).forEach(function (idx) { seq.push({ i: idx, mirror: daily && idx > 0 && rng() < 0.5 }); });
    }
    return seq;
  }
  function encoreEntry(k) { return { i: 5 + ((k - 1) % 15), mirror: Math.floor((k - 1) / 15) % 2 === 0 ? (k % 2 === 1) : (k % 2 === 0) }; }

  var CORE = { MATS: MATS, LOADS: LOADS, LEVELS: LEVELS, FINAL: FINAL, resolve: resolve, refDesign: refDesign, designCost: designCost, beamCost: beamCost, tryAdd: tryAdd, makeSim: makeSim, stepSim: stepSim, runHeadless: runHeadless, roadConnected: roadConnected, planRun: planRun, levelFor: levelFor, encoreEntry: encoreEntry, G: G, DECK: DECK, pointOK: pointOK, crossesLane: crossesLane, refHolds: refHolds };
  if (typeof window !== 'undefined' && window.__spancraftNode) { window.__spancraftNode(CORE); return; }

  /* =====================================================================
     The game
     ===================================================================== */
  var S = null;
  /* test-only: ?debug&nodraw skips drawing so bots run fast */
  var NODRAW = /[?&]debug\b/.test(location.search) && /[?&]nodraw\b/.test(location.search);
  var TIPS = {
    road: { t: 'BUILD A ROAD', s: 'Drag from a glowing joint to another joint. The cart drives on road.' },
    wood: { t: 'NEW: WOOD', s: 'Wood holds the road up. Brace it from the cliff: triangles are strong.' },
    stars: { t: 'STARS', s: 'Cheaper bridges score more. Gold price or less wins all three stars.' },
    above: { t: 'NO FOOTING', s: 'No joints below the road here. Build your frame above it.' },
    steel: { t: 'NEW: STEEL', s: 'Twice as strong as wood and reaches 4 squares. It costs more.' },
    truck: { t: 'NEW: TRUCK', s: 'More than twice as heavy as the cart. Find the weak spots.' },
    cable: { t: 'NEW: CABLE', s: 'Cheap and long, but it only pulls. Hang the road from a tower.' },
    lane: { t: 'NEW: SHIP LANE', s: 'A tall ship sails under. Nothing may cross the striped water.' },
    final: { t: 'FINAL: THE GREAT SPAN', s: 'The widest gap, the truck and the ship. Build it to win.' },
    encore: { t: 'ENCORE', s: 'Old gaps, heavier loads, tighter budgets. How far can you go?' }
  };
  var BAD = { long: 'Too long for ', rock: 'Joints sit in the sky, not in the rock', lane: 'Keep the ship lane clear', dup: 'There is a beam there already', short: '', budget: 'Over budget: remove a beam first' };

  /* ---------- layout of the bottom band ---------- */
  function bandButtons() {
    var mats = S.lv.mats, out = [], n = mats.length, bw = Math.min(92, (W - 24 - (n - 1) * 8) / n), x0 = (W - (bw * n + (n - 1) * 8)) / 2;
    mats.forEach(function (m, i) { out.push({ id: 'mat:' + m, x: x0 + i * (bw + 8), y: FB + 8, w: bw, h: 44, m: m }); });
    out.push({ id: 'undo', x: 12, y: FB + 58, w: 84, h: 44 });
    out.push({ id: 'hint', x: 104, y: FB + 58, w: 84, h: 44 });
    out.push({ id: 'test', x: 196, y: FB + 58, w: W - 208, h: 44 });
    return out;
  }
  function hitIn(list, x, y) { for (var i = 0; i < list.length; i++) { var b = list[i]; if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3) return b.id; } return null; }

  /* ---------- run / level flow ---------- */
  function newRun(g) {
    S = {
      seq: planRun(g.rng, g.mode === 'daily'), n: 1, lives: 3, stars: 0, built: 0, fails: 0, stageFails: 0,
      lv: null, design: [], undo: [], phase: 'build', mat: 'road', drag: null, sim: null, simAcc: 0,
      cursor: { c: 3, r: 7, vis: false }, kbFrom: null, msg: null, tip: null, seen: {}, hint: false, levelFails: 0,
      broken: {}, at: 0, card: null, btns: [], press: null, cartSfx: 0, creakT: 0, ship: null, stageCard: null, best: g.best, done: false, lastStars: 0
    };
    loadLevel(g);
  }
  function curEntry() { return S.n <= FINAL ? S.seq[S.n - 1] : encoreEntry(S.n - FINAL); }
  function loadLevel(g) {
    S.lv = levelFor(curEntry(), S.n);
    S.design = []; S.undo = []; S.phase = 'build'; S.sim = null; S.drag = null; S.kbFrom = null;
    S.hint = S.n <= 2; S.levelFails = 0; S.broken = {}; S.card = null; S.msg = null;
    if (S.lv.mats.indexOf(S.mat) < 0) S.mat = 'road';
    S.cursor.c = S.lv.L; S.cursor.r = DECK;
    S.ship = S.lv.lane ? { x: S.lv.lane[0] * G - 30, bob: 0 } : null;
    g.stat('lvl', S.n > FINAL ? 'E' + (S.n - FINAL) : S.n);
    g.stat('lives', S.lives);
    g.stat('stars', S.stars);
    // one callout for each new thing, the first time it shows up this run
    var t = null, lv = S.lv;
    if (S.n === 1) t = 'road';
    var newMat = lv.mats.filter(function (m) { return m !== 'road' && !S.seen['mat:' + m]; })[0];
    lv.mats.forEach(function (m) { S.seen['mat:' + m] = 1; });
    if (newMat) t = newMat;
    else if (lv.load === 'truck' && !S.seen.truck) t = 'truck';
    else if (lv.lane && !S.seen.lane) t = 'lane';
    else if (lv.def.tip && !S.seen[lv.def.tip]) t = lv.def.tip;
    if (S.n === FINAL + 1) t = 'encore';
    if (lv.load === 'truck') S.seen.truck = 1;
    if (lv.lane) S.seen.lane = 1;
    if (t) { S.seen[t] = 1; S.tip = { k: t, t: 0, life: t === 'road' ? 7 : 5.5 }; }
    else S.tip = null;
    if (newMat) S.mat = newMat === 'cable' || newMat === 'steel' || newMat === 'wood' ? newMat : S.mat;
    S.btns = bandButtons();
  }
  function say(text, col) { S.msg = { text: text, t: 0, col: col || '#ffffff' }; }

  function addBeam(g, a, b) {
    var m = S.mat, res = tryAdd(S.lv, S.design, a, b, m);
    if (!res.ok) {
      if (res.reason === 'short') return false;
      say(res.reason === 'long' ? BAD.long + MATS[m].name.toLowerCase() + ': ' + MATS[m].max + ' squares at most' : BAD[res.reason], '#ff8aa8');
      g.sfx('miss'); return false;
    }
    var cost = designCost(res.added);
    if (designCost(S.design) + cost > S.lv.budget) { say(BAD.budget, '#ff8aa8'); g.sfx('miss'); g.fx.shake(3, 0.12); return false; }
    res.added.forEach(function (q) { S.design.push(q); });
    var splits = splitAtNewJoints(S.design, res.added);
    S.undo.push({ type: 'add', beams: res.added, splits: splits });
    S.broken = {};
    sndPlace(m);
    var ax = a[0] * G, ay = a[1] * G, bx = b[0] * G, by = b[1] * G;
    g.fx.burst(bx, by, MATS[m].col, 8, 120, 2.4, 0.4);
    g.fx.burst(ax, ay, MATS[m].col, 4, 80, 2, 0.3);
    g.fx.text((ax + bx) / 2, (ay + by) / 2 - 14, '-$' + cost, '#ffd166', 13);
    if (S.tip && S.tip.k === 'road' && S.design.length >= 1) S.tip.life = Math.min(S.tip.life, S.tip.t + 1.2);
    return true;
  }
  function removeBeam(g, idx) {
    var q = S.design[idx];
    S.design.splice(idx, 1);
    S.undo.push({ type: 'remove', beams: [q] });
    var ax = q.a[0] * G, ay = q.a[1] * G, bx = q.b[0] * G, by = q.b[1] * G;
    g.fx.burst((ax + bx) / 2, (ay + by) / 2, MATS[q.m].col, 10, 140, 2.2, 0.4);
    g.fx.text((ax + bx) / 2, (ay + by) / 2 - 14, '+$' + beamCost(q), '#a3e635', 13);
    TA.tone({ f: 520, f2: 260, d: 0.09, type: 'triangle', v: 0.16 });
    S.broken = {};
  }
  function undo(g) {
    var u = S.undo.pop();
    if (!u) { g.sfx('miss'); say('Nothing to undo'); return; }
    if (u.type === 'add') {
      u.beams.forEach(function (q) { var i = S.design.indexOf(q); if (i > -1) S.design.splice(i, 1); });
      (u.splits || []).forEach(function (sp) { sp.parts.forEach(function (q) { var i = S.design.indexOf(q); if (i > -1) S.design.splice(i, 1); }); S.design.push(sp.old); });
    }
    else u.beams.forEach(function (q) { S.design.push(q); });
    S.broken = {};
    g.sfx('whoosh');
  }
  function useHint(g) {
    if (S.hint) { say(S.n <= 2 ? 'The dashed lines show one way across' : 'Hint is on: follow the dashed lines'); return; }
    S.hint = true; S.hintCost = true;
    g.sfx('power'); g.fx.flash('#8B5CF6', 0.12);
    say('Hint on: one star at most on this level', '#c9b6ff');
  }

  function startTest(g) {
    if (!roadConnected(S.lv, S.design)) {
      say('The road must reach the far side', '#ff8aa8'); g.sfx('miss'); S.roadWarn = 1.4; return;
    }
    S.phase = 'test';
    S.sim = makeSim(S.lv, S.design);
    S.simAcc = 0; S.testT = 0; S.stopped = false; S.snaps = 0;
    S.tip = null; S.drag = null; S.kbFrom = null;
    if (S.ship) S.ship.x = S.lv.lane[0] * G - 40;
    g.sfx('power');
    TA.tone({ f: 110, f2: 160, d: 0.5, type: 'sawtooth', v: 0.08 });
  }
  function simEvents(g) {
    var ev = S.sim.events;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type === 'snap') {
        S.snaps++;
        S.broken[key(S.sim.beams[e.beam].src.a[0], S.sim.beams[e.beam].src.a[1]) + '|' + key(S.sim.beams[e.beam].src.b[0], S.sim.beams[e.beam].src.b[1])] = 1;
        g.fx.burst(e.x, e.y, MATS[e.m].col, 22, 260, 3, 0.7);
        g.fx.burst(e.x, e.y, '#ff4f6b', 10, 180, 2.4, 0.5);
        g.fx.shake(7, 0.3); g.fx.hitstop(0.05);
        sndSnap(e.m); g.buzz(30);
        g.fx.text(e.x, e.y - 18, 'SNAP!', '#ff6b8a', 16);
      } else if (e.type === 'fall') {
        g.sfx('whoosh');
      } else if (e.type === 'splash') {
        g.fx.spray(e.x, WATER, '#35d9f2', 26, -Math.PI / 2, 1.3, 320, 700);
        g.fx.spray(e.x, WATER, '#ffffff', 10, -Math.PI / 2, 0.8, 260, 700);
        g.fx.shake(6, 0.3);
        TA.tone({ noise: true, f: 1400, f2: 120, d: 0.6, v: 0.32 });
        TA.tone({ f: 120, f2: 50, d: 0.4, type: 'sine', v: 0.3 });
      }
    }
  }
  function updateTest(g, dt) {
    var s = S.sim, cart = s.cart;
    S.simAcc += dt;
    var n = 0;
    while (S.simAcc >= STEP && n < 4 && !s.result) {
      S.simAcc -= STEP; n++;
      var before = cart.state;
      // the driver stays home if the bridge gives way before the cart rolls on
      if (S.snaps > 0 && (cart.state === 'wait' || (cart.state === 'drive' && cart.x + cart.ld.half < S.lv.L * G - 6))) { s.result = 'home'; break; }
      stepSim(s);
      simEvents(g);
      if (before === 'wait' && cart.state === 'drive') TA.tone({ f: 140, f2: 220, d: 0.3, type: 'square', v: 0.07 });
    }
    S.testT += dt;
    if (S.ship) S.ship.x += 60 * dt;
    // engine rumble and creaks
    if (cart.state === 'drive') {
      S.cartSfx -= dt;
      if (S.cartSfx <= 0) { S.cartSfx = cart.ld.id === 'truck' ? 0.16 : 0.12; TA.tone({ noise: true, f: cart.ld.id === 'truck' ? 260 : 420, f2: 120, d: 0.07, v: 0.05 }); }
      var hi = 0;
      for (var i = 0; i < s.beams.length; i++) if (!s.beams[i].broken && s.beams[i].ratio > hi) hi = s.beams[i].ratio;
      S.creakT -= dt;
      if (hi > 0.72 && S.creakT <= 0) { S.creakT = 0.25 + Math.random() * 0.3; TA.tone({ f: 180 + Math.random() * 60, f2: 120, d: 0.16, type: 'sawtooth', v: 0.05 + (hi - 0.72) * 0.25 }); }
    }
    if (s.result) finishTest(g, s.result);
  }
  function finishTest(g, res) {
    var lv = S.lv, cost = designCost(S.design);
    if (res === 'pass') {
      var stars = S.hintCost ? 1 : cost <= lv.gold ? 3 : cost <= lv.silver ? 2 : 1;
      var base = 100 + 25 * S.n, save = S.hintCost ? 0 : Math.max(0, lv.budget - cost), first = S.levelFails === 0;
      var pts = Math.round((base + stars * 100 + save) * (first ? 1.5 : 1));
      g.addScore(pts);
      S.stars += stars; S.built++; S.lastStars = stars;
      g.stat('stars', S.stars);
      var stageEnd = S.n <= FINAL && S.n % 5 === 0, lifeBack = false;
      if (stageEnd && S.stageFails === 0 && S.lives < 3) { S.lives++; lifeBack = true; g.stat('lives', S.lives); }
      S.card = { kind: 'pass', stars: stars, cost: cost, base: base, save: save, first: first, pts: pts, t: 0, stageEnd: stageEnd, lifeBack: lifeBack };
      S.phase = 'result';
      g.sfx('win');
      g.fx.flash(STAGES[stageOf(S.n)].accent, 0.18);
      for (var i = 0; i < 3; i++) g.fx.burst(lv.R * G + 40, DECKY - 20, ['#ffd166', '#f472b6', '#35d9f2'][i], 16, 240, 3, 0.9);
      S.card.btns = [{ id: 'next', x: 70, y: 430, w: 260, h: 52 }];
      if (S.n === FINAL) { S.card.kind = 'ending'; S.card.btns = [{ id: 'encore', x: 50, y: 430, w: 140, h: 52 }, { id: 'finish', x: 210, y: 430, w: 140, h: 52 }]; }
    } else if (res === 'home') {
      S.phase = 'result';
      S.card = { kind: 'home', t: 0, btns: [{ id: 'fix', x: 70, y: 430, w: 260, h: 52 }] };
      g.sfx('miss');
    } else {
      S.lives--; S.fails++; S.levelFails++; S.stageFails++;
      g.stat('lives', S.lives);
      g.fx.flash('#ff4f6b', 0.2);
      if (S.lives <= 0) {
        S.phase = 'over';
        g.over({ title: 'The river wins', message: 'You built ' + S.built + (S.built === 1 ? ' bridge' : ' bridges') + ' and reached ' + (S.n > FINAL ? 'Encore ' + (S.n - FINAL) : 'level ' + S.n) + '.', stats: [['Level', S.n > FINAL ? 'E' + (S.n - FINAL) : S.n], ['Stars', S.stars], ['Bridges', S.built]], delay: 1100 });
        return;
      }
      S.phase = 'result';
      S.card = { kind: 'fail', t: 0, btns: [{ id: 'fix', x: 70, y: 430, w: 260, h: 52 }] };
    }
  }
  function backToBuild(g) {
    S.phase = 'build'; S.sim = null; S.card = null; g.sfx('click');
    if (S.ship) S.ship.x = S.lv.lane[0] * G - 30;
  }
  function nextLevel(g) {
    if (S.n % 5 === 0) S.stageFails = 0;
    S.n++; S.hintCost = false;
    loadLevel(g);
    g.sfx('select');
    if (S.n <= FINAL && (S.n - 1) % 5 === 0 || S.n === FINAL + 1) S.stageCard = { t: 0, n: S.n };
  }
  function finishRun(g) {
    S.done = true; S.phase = 'over';
    g.over({ title: 'You beat it!', message: 'The Great Span holds. ' + S.stars + ' of ' + FINAL * 3 + ' stars.', stats: [['Stars', S.stars], ['Bridges', S.built], ['Lives left', S.lives]], delay: 700 });
  }
  function cardButton(g, id) {
    if (id === 'next') nextLevel(g);
    else if (id === 'fix') backToBuild(g);
    else if (id === 'encore') nextLevel(g);
    else if (id === 'finish') finishRun(g);
  }

  /* ---------- sounds ---------- */
  function sndPlace(m) {
    if (m === 'road') { TA.tone({ f: 200, f2: 120, d: 0.1, type: 'square', v: 0.14 }); TA.tone({ noise: true, f: 900, f2: 300, d: 0.06, v: 0.12 }); }
    else if (m === 'wood') { TA.tone({ f: 330, f2: 220, d: 0.08, type: 'triangle', v: 0.22 }); TA.tone({ noise: true, f: 2200, f2: 600, d: 0.04, v: 0.1 }); }
    else if (m === 'steel') { TA.tone({ f: 880, f2: 840, d: 0.18, type: 'square', v: 0.08 }); TA.tone({ f: 1320, d: 0.12, type: 'triangle', v: 0.08, at: 0.01 }); }
    else { TA.tone({ f: 1400, f2: 700, d: 0.16, type: 'sine', v: 0.14 }); }
  }
  function sndSnap(m) {
    TA.tone({ noise: true, f: 4000, f2: 300, d: 0.22, v: 0.3, hp: true });
    TA.tone({ f: m === 'steel' ? 500 : 240, f2: 60, d: 0.25, type: 'sawtooth', v: 0.2 });
  }

  /* ---------- input ---------- */
  function nearestJoint(x, y, maxD) {
    var j = jointsOf(S.lv, S.design), best = null, bd = maxD;
    for (var k in j) { var p = j[k], d = Math.hypot(p[0] * G - x, p[1] * G - y); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function beamAt(x, y, out) {
    var best = -1, bd = 13;
    for (var i = 0; i < S.design.length; i++) {
      var q = S.design[i], ax = q.a[0] * G, ay = q.a[1] * G, bx = q.b[0] * G, by = q.b[1] * G;
      var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, t = C(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
      if (t < 0.12 || t > 0.88) continue;
      var d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
      if (d < bd) { bd = d; best = i; }
    }
    if (out) out.d = bd;
    return best;
  }
  /* the grid point a drag would end on: nearest valid point, pulled back inside the material's reach */
  function dragTarget(from, x, y) {
    var c = Math.round(x / G), r = Math.round(y / G), max = MATS[S.mat].max;
    var best = null, bd = 1e9;
    for (var cc = c - 3; cc <= c + 3; cc++) for (var rr = r - 3; rr <= r + 3; rr++) {
      if (!pointOK(S.lv, cc, rr)) continue;
      var len = cellLen(from, [cc, rr]);
      if (len > max + 1e-6 || len === 0) continue;
      var d = Math.hypot(cc * G - x, rr * G - y);
      if (d < bd) { bd = d; best = [cc, rr]; }
    }
    if (!best) {
      // pointer far out of reach: walk along the drag direction
      var dx = x - from[0] * G, dy = y - from[1] * G, L = Math.hypot(dx, dy) || 1;
      for (var f = max; f >= 1; f -= 0.25) {
        var px = from[0] + dx / L * f, py = from[1] + dy / L * f, pc = Math.round(px), pr = Math.round(py);
        if (pointOK(S.lv, pc, pr) && cellLen(from, [pc, pr]) <= max + 1e-6 && (pc !== from[0] || pr !== from[1])) return [pc, pr];
      }
    }
    return best;
  }
  function down(g, p, e) {
    S.press = null;
    if (S.stageCard) { if (S.stageCard.t > 0.35) { S.stageCard = null; g.sfx('click'); } return; }
    if (S.phase === 'result') {
      if (S.card.t < 0.5) return;
      var id = hitIn(S.card.btns, p.x, p.y);
      if (id) { cardButton(g, id); return; }
      if (S.card.kind !== 'ending') cardButton(g, S.card.btns[0].id);
      return;
    }
    if (S.phase !== 'build' && S.phase !== 'test') return;
    if (p.y > FB) {
      var b = hitIn(S.btns, p.x, p.y);
      if (!b) return;
      S.press = { id: b, t: 0 };
      bandPress(g, b);
      return;
    }
    if (S.phase !== 'build') return;
    if (S.tip && S.tip.k !== 'road') S.tip.life = Math.min(S.tip.life, S.tip.t + 0.4);
    S.cursor.vis = !!(e && e.pointerType === 'mouse') && false;
    var tapFrom = S.kbFrom; S.kbFrom = null;
    var j = nearestJoint(p.x, p.y, 30), bo = {}, bi = beamAt(p.x, p.y, bo);
    // a press on the middle of a beam (well clear of its joints) picks the beam: a tap removes it,
    // a drag that starts there still builds from the nearest joint, so short beams stay removable
    var jd = j ? Math.hypot(j[0] * G - p.x, j[1] * G - p.y) : 1e9;
    if (bi > -1 && jd > 15 && bo.d < jd) { S.drag = { beam: bi, x: p.x, y: p.y, joint: j }; return; }
    if (j) { S.drag = { from: j, to: null, x: p.x, y: p.y, moved: false, tapFrom: tapFrom }; TA.tone({ f: 700, d: 0.03, type: 'triangle', v: 0.08 }); return; }
    if (tapFrom) { S.drag = { tapFrom: tapFrom, x: p.x, y: p.y, moved: false }; return; }
    if (bi > -1) { S.drag = { beam: bi, x: p.x, y: p.y }; return; }
    S.pulse = 1; say('Start from a glowing joint'); g.sfx('tick');
  }
  function bandPress(g, id) {
    if (id.indexOf('mat:') === 0) {
      if (S.phase !== 'build') return;
      S.mat = id.slice(4); sndPlace(S.mat); return;
    }
    if (id === 'test') {
      if (S.phase === 'build') startTest(g);
      else if (S.phase === 'test' && S.sim && S.sim.cart.x + S.sim.cart.ld.half < S.lv.L * G - 6) { S.sim.result = 'home'; finishTest(g, 'home'); }
      return;
    }
    if (S.phase !== 'build') return;
    if (id === 'undo') undo(g);
    else if (id === 'hint') useHint(g);
  }
  function move(g, p) {
    if (!S.drag) return;
    if (S.drag.beam != null && S.drag.joint && Math.hypot(p.x - S.drag.x, p.y - S.drag.y) > 16) S.drag = { from: S.drag.joint, to: null, x: p.x, y: p.y, moved: false };
    S.drag.x = p.x; S.drag.y = p.y;
    if (S.drag.from) {
      if (Math.hypot(p.x - S.drag.from[0] * G, p.y - S.drag.from[1] * G) > 14) S.drag.moved = true;
      var t = dragTarget(S.drag.from, p.x, p.y);
      if (t && (!S.drag.to || t[0] !== S.drag.to[0] || t[1] !== S.drag.to[1]) && S.drag.moved) TA.tone({ f: 1100, d: 0.02, type: 'square', v: 0.04 });
      S.drag.to = S.drag.moved ? t : null;
    }
  }
  function up(g, p, info) {
    var d = S.drag;
    S.drag = null;
    if (!d || S.phase !== 'build') return;
    if (d.beam != null) {
      if (info.travel < 16 && beamAt(p.x, p.y) === d.beam) removeBeam(g, d.beam);
      return;
    }
    if (d.from && d.moved) { if (d.to) addBeam(g, d.from, d.to); return; }
    if (d.tapFrom) {
      // second tap of tap-tap building: from the first joint to this point
      if (d.from && d.from[0] === d.tapFrom[0] && d.from[1] === d.tapFrom[1]) { g.sfx('click'); return; }
      var t = d.from || dragTarget(d.tapFrom, p.x, p.y);
      if (t && cellLen(d.tapFrom, t) <= MATS[S.mat].max + 1e-6) addBeam(g, d.tapFrom, t);
      else { say('Too far for ' + MATS[S.mat].name.toLowerCase() + ': ' + MATS[S.mat].max + ' squares at most', '#ff8aa8'); g.sfx('miss'); }
      return;
    }
    if (d.from) { S.kbFrom = d.from; S.cursor.c = d.from[0]; S.cursor.r = d.from[1]; }
  }

  /* ---------- keyboard ---------- */
  function keyDown(g, k) {
    if (S.stageCard) { if (k === 'Space' || k === 'Enter') { S.stageCard = null; g.sfx('click'); } return; }
    if (S.phase === 'result') {
      if (S.card.t < 0.5) return;
      if (S.card.kind === 'ending') { if (k === 'Space' || k === 'Enter') cardButton(g, 'encore'); else if (k === 'KeyF') cardButton(g, 'finish'); return; }
      if (k === 'Space' || k === 'Enter') cardButton(g, S.card.btns[0].id);
      return;
    }
    if (S.phase === 'test') { if (k === 'KeyT' || k === 'Enter') bandPress(g, 'test'); return; }
    if (S.phase !== 'build') return;
    var cur = S.cursor, dc = 0, dr = 0;
    if (k === 'ArrowLeft' || k === 'KeyA') dc = -1;
    else if (k === 'ArrowRight' || k === 'KeyD') dc = 1;
    else if (k === 'ArrowUp' || k === 'KeyW') dr = -1;
    else if (k === 'ArrowDown' || k === 'KeyS') dr = 1;
    if (dc || dr) {
      if (!cur.vis) { cur.vis = true; } else { cur.c = C(cur.c + dc, 0, 10); cur.r = C(cur.r + dr, ROWMIN, ROWMAX); }
      g.sfx('tick'); return;
    }
    for (var i = 0; i < S.lv.mats.length; i++) if (k === 'Digit' + (i + 1)) { bandPress(g, 'mat:' + S.lv.mats[i]); return; }
    if (k === 'Space') {
      cur.vis = true;
      var here = [cur.c, cur.r];
      if (S.kbFrom) {
        if (S.kbFrom[0] === cur.c && S.kbFrom[1] === cur.r) { S.kbFrom = null; g.sfx('click'); return; }
        var from = S.kbFrom;
        if (cellLen(from, here) > MATS[S.mat].max + 1e-6) { say('Too far for ' + MATS[S.mat].name.toLowerCase() + ': ' + MATS[S.mat].max + ' squares at most', '#ff8aa8'); g.sfx('miss'); return; }
        if (addBeam(g, from, here)) S.kbFrom = here; // keep building from the new end
        return;
      }
      var js = jointsOf(S.lv, S.design);
      if (js[key(cur.c, cur.r)]) { S.kbFrom = here; TA.tone({ f: 700, d: 0.03, type: 'triangle', v: 0.08 }); }
      else { say('Start from a glowing joint'); S.pulse = 1; g.sfx('tick'); }
      return;
    }
    if (k === 'KeyX' || k === 'Backspace' || k === 'KeyZ') { if (S.kbFrom) { S.kbFrom = null; g.sfx('click'); } else undo(g); return; }
    if (k === 'KeyR') { // remove the beam the cursor is on
      var bi = -1;
      for (var q = 0; q < S.design.length; q++) { var bm = S.design[q]; if ((bm.a[0] === cur.c && bm.a[1] === cur.r) || (bm.b[0] === cur.c && bm.b[1] === cur.r)) bi = q; }
      if (bi > -1) removeBeam(g, bi); else g.sfx('miss');
      return;
    }
    if (k === 'KeyT' || k === 'Enter') { bandPress(g, 'test'); return; }
    if (k === 'KeyH') { bandPress(g, 'hint'); return; }
  }

  /* ---------- update ---------- */
  function tick(g, dt) {
    S.at += dt;
    if (S.msg) { S.msg.t += dt; if (S.msg.t > 2.4) S.msg = null; }
    if (S.tip) { S.tip.t += dt; if (S.tip.t > S.tip.life) S.tip = null; }
    if (S.card) {
      S.card.t += dt;
      if (S.card.kind === 'ending' && g && g.fx) {
        S.card.fw = (S.card.fw || 0) - dt;
        if (S.card.fw <= 0) {
          S.card.fw = 0.35 + Math.random() * 0.3;
          var fx0 = 40 + Math.random() * (W - 80), fy0 = TOP + 20 + Math.random() * 60, cols = ['#ffd166', '#f472b6', '#35d9f2', '#a3e635', '#8b5cf6'];
          g.fx.burst(fx0, fy0, cols[Math.floor(Math.random() * cols.length)], 26, 220, 2.6, 1.1);
          TA.tone({ noise: true, f: 2400, f2: 400, d: 0.18, v: 0.08 });
        }
      }
    }
    if (S.stageCard) { S.stageCard.t += dt; if (S.stageCard.t > 3.2) S.stageCard = null; }
    if (S.press) { S.press.t += dt; if (S.press.t > 0.18) S.press = null; }
    if (S.pulse) S.pulse = Math.max(0, S.pulse - dt * 1.5);
    if (S.roadWarn) S.roadWarn = Math.max(0, S.roadWarn - dt);
    if (S.ship && S.phase !== 'test') S.ship.bob += dt;
  }
  function update(g, dt) {
    tick(g, dt);
    if (S.phase === 'test' && !S.stageCard) updateTest(g, dt);
    else if (S.phase === 'result' && S.sim && !S.sim.done) {
      // let the wreck keep falling behind the card
      S.simAcc += dt;
      var n = 0;
      while (S.simAcc >= STEP && n < 2) { S.simAcc -= STEP; n++; stepSim(S.sim); simEvents(g); }
      if (S.sim.t > 30) S.sim.done = true;
    }
  }

  /* ---------- drawing ---------- */
  var bgCache = {};
  function stageBg(si) {
    if (bgCache[si]) return bgCache[si];
    var st = STAGES[si], c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), r = TA.rng(31 + si * 7);
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, st.sky[0]); gr.addColorStop(0.7, st.sky[1]); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    for (var i = 0; i < 90; i++) {
      x.globalAlpha = 0.15 + r() * 0.55; x.fillStyle = r() < 0.2 ? '#ffe3f1' : '#dbe6ff';
      x.beginPath(); x.arc(r() * W, TOP + r() * 300, 0.4 + r() * 1.1, 0, 6.283); x.fill();
    }
    x.globalAlpha = 1;
    // moon
    var mx = 300 - si * 50, my = 120 + si * 6, mg = x.createRadialGradient(mx, my, 4, mx, my, 70);
    mg.addColorStop(0, 'rgba(255,240,220,0.5)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = mg; x.fillRect(0, 0, W, H);
    x.fillStyle = '#f6efe2'; x.globalAlpha = 0.85; x.beginPath(); x.arc(mx, my, 13, 0, 6.283); x.fill();
    x.fillStyle = st.sky[1]; x.globalAlpha = 0.9; x.beginPath(); x.arc(mx + 5, my - 3, 11, 0, 6.283); x.fill(); x.globalAlpha = 1;
    // two mountain layers
    [[st.hill, 250, 70, 0.9], [st.hill2, 330, 50, 1.6]].forEach(function (L, li) {
      x.fillStyle = L[0]; x.beginPath(); x.moveTo(0, H);
      for (var px = 0; px <= W; px += 20) x.lineTo(px, L[1] - Math.abs(Math.sin(px * 0.012 * L[3] + si + li * 2)) * L[2] - r() * 12);
      x.lineTo(W, H); x.closePath(); x.fill();
    });
    // stage dressing: pines, girders, mesas, harbour lights
    x.globalAlpha = 0.5;
    for (i = 0; i < 16; i++) {
      var tx = r() * W, ty = 330 + r() * 40;
      if (si === 0) { x.fillStyle = '#0d2a22'; x.beginPath(); x.moveTo(tx, ty - 34 - r() * 16); x.lineTo(tx - 10, ty); x.lineTo(tx + 10, ty); x.closePath(); x.fill(); }
      else if (si === 1) { x.strokeStyle = 'rgba(255,179,71,0.25)'; x.lineWidth = 2; x.strokeRect(tx, ty - 40, 14, 40); x.beginPath(); x.moveTo(tx, ty - 40); x.lineTo(tx + 14, ty); x.stroke(); }
      else if (si === 2) { x.fillStyle = 'rgba(60,70,140,0.5)'; x.fillRect(tx, ty - 26 - r() * 20, 26 + r() * 20, 60); }
      else { x.fillStyle = r() < 0.5 ? '#ffd166' : '#f472b6'; x.fillRect(tx, ty - r() * 30, 2, 2); }
    }
    x.globalAlpha = 1;
    bgCache[si] = c; return c;
  }
  function drawWater(ctx, t) {
    var gr = ctx.createLinearGradient(0, WATER, 0, FB);
    gr.addColorStop(0, '#0d3a52'); gr.addColorStop(1, '#061520');
    ctx.fillStyle = gr; ctx.fillRect(0, WATER, W, FB - WATER);
    ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x = 0; x <= W; x += 8) { var y = WATER + Math.sin(x * 0.05 + t * 2) * 2; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(53,217,242,0.18)'; ctx.lineWidth = 1;
    for (var k = 1; k < 4; k++) {
      ctx.beginPath();
      for (x = 0; x <= W; x += 10) { var yy = WATER + k * 8 + Math.sin(x * 0.04 - t * 1.4 + k) * 1.5; if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      ctx.stroke();
    }
  }
  function drawCliff(ctx, x0, x1, side, st) {
    var edge = side < 0 ? x1 : x0;
    ctx.fillStyle = st.rock;
    ctx.beginPath();
    if (side < 0) { ctx.moveTo(x0, DECKY); ctx.lineTo(x1, DECKY); ctx.lineTo(x1, DECKY + 30); ctx.lineTo(x1 - 6, DECKY + 90); ctx.lineTo(x1 + 2, DECKY + 150); ctx.lineTo(x1 - 8, WATER); ctx.lineTo(x0, WATER); }
    else { ctx.moveTo(x1, DECKY); ctx.lineTo(x0, DECKY); ctx.lineTo(x0, DECKY + 30); ctx.lineTo(x0 + 6, DECKY + 90); ctx.lineTo(x0 - 2, DECKY + 150); ctx.lineTo(x0 + 8, WATER); ctx.lineTo(x1, WATER); }
    ctx.closePath(); ctx.fill();
    // strata
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 6;
    for (var y = DECKY + 26; y < WATER; y += 34) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y + side * 6); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = st.edge; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(edge, DECKY + 2); ctx.lineTo(edge + (side < 0 ? -6 : 6) * 0, DECKY + 30); ctx.stroke(); ctx.globalAlpha = 1;
    // road surface on the cliff top
    ctx.fillStyle = '#2b2f45'; ctx.fillRect(x0, DECKY - 2, x1 - x0, 8);
    ctx.fillStyle = st.edge; ctx.fillRect(x0, DECKY - 3, x1 - x0, 2);
    ctx.fillStyle = 'rgba(255,209,102,0.5)';
    for (var dx = x0 + 6; dx < x1 - 6; dx += 18) ctx.fillRect(dx, DECKY + 1, 8, 1.5);
  }
  function drawPillar(ctx, x, y, st) {
    var gr = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    gr.addColorStop(0, '#2a3048'); gr.addColorStop(0.5, '#3a4262'); gr.addColorStop(1, '#22283c');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x + 15, WATER + 4); ctx.lineTo(x - 15, WATER + 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = st.edge; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
  }
  function drawTower(ctx, x, y, st, t) {
    ctx.strokeStyle = '#4a5578'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 10, DECKY - 2); ctx.lineTo(x, y); ctx.lineTo(x + 10, DECKY - 2); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#6b78a6';
    for (var yy = y + 20; yy < DECKY - 8; yy += 22) { var f = (yy - y) / (DECKY - y), w = 10 * f; ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy + 11); ctx.stroke(); }
    TA.glow(ctx, x, y - 4, 16, st.accent, 0.4 + 0.2 * Math.sin(t * 3));
    ctx.fillStyle = st.accent; ctx.beginPath(); ctx.arc(x, y - 6, 2.5, 0, 6.283); ctx.fill();
  }
  function stressCol(r) {
    if (r < 0.45) return '#a3e635';
    if (r < 0.7) return '#ffd166';
    if (r < 0.88) return '#ffb347';
    return '#ff4f6b';
  }
  function drawBeam(ctx, ax, ay, bx, by, m, ratio, alpha, slack) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineCap = 'round';
    var col = ratio == null ? MATS[m].col : stressCol(ratio);
    if (m === 'road') {
      ctx.strokeStyle = '#1a1d2c'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = ratio == null ? '#3b3f5c' : col; ctx.globalAlpha *= ratio == null ? 1 : 0.55; ctx.lineWidth = 7; ctx.stroke();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(ax, ay - 4); ctx.lineTo(bx, by - 4); ctx.stroke();
    } else if (m === 'wood') {
      ctx.strokeStyle = '#3d2412'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.stroke();
      if (ratio == null) { ctx.strokeStyle = 'rgba(80,40,10,0.5)'; ctx.lineWidth = 1; ctx.setLineDash([5, 7]); ctx.stroke(); ctx.setLineDash([]); }
    } else if (m === 'steel') {
      ctx.strokeStyle = '#1b2a55'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    } else {
      ctx.strokeStyle = col; ctx.lineWidth = slack ? 1.4 : 2.6; ctx.globalAlpha *= slack ? 0.6 : 1;
      ctx.beginPath(); ctx.moveTo(ax, ay);
      if (slack) { var mx = (ax + bx) / 2, my = (ay + by) / 2 + 8; ctx.quadraticCurveTo(mx, my, bx, by); } else ctx.lineTo(bx, by);
      ctx.stroke();
    }
    if (ratio != null && ratio > 0.7) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (alpha == null ? 1 : alpha) * C((ratio - 0.7) * 2.2, 0, 0.7);
      ctx.strokeStyle = col; ctx.lineWidth = m === 'cable' ? 6 : 12; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
    ctx.restore();
  }
  function drawJoint(ctx, x, y, anchor, live, t, st) {
    if (anchor) {
      if (live) TA.glow(ctx, x, y, 22, st.accent, 0.35 + 0.15 * Math.sin(t * 4));
      ctx.fillStyle = '#2a2f4a'; TA.rrect(ctx, x - 8, y - 8, 16, 16, 4); ctx.fill();
      ctx.strokeStyle = live ? st.accent : '#8b5cf6'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#cfd6ff'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 6.283); ctx.fill();
    } else {
      if (live) TA.glow(ctx, x, y, 16, '#35d9f2', 0.3 + 0.1 * Math.sin(t * 4 + x));
      ctx.fillStyle = '#e9f6ff'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#35d9f2'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  function drawCart(ctx, cart, t) {
    var ld = cart.ld, x = cart.x, y = cart.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(cart.ang);
    var h = ld.half, spin = cart.x / 6;
    TA.glow(ctx, h + 16, -14, 30, '#fff3c4', 0.25);
    if (ld.id === 'truck') {
      ctx.fillStyle = '#5b3fb8'; TA.rrect(ctx, -h - 10, -42, h * 2 - 6, 30, 4); ctx.fill();
      ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; for (var i = 0; i < 4; i++) ctx.fillRect(-h - 4 + i * 11, -38, 6, 22);
      ctx.fillStyle = '#4d8dff'; TA.rrect(ctx, h - 14, -34, 26, 22, 5); ctx.fill();
      ctx.fillStyle = '#bfe9ff'; TA.rrect(ctx, h - 6, -30, 14, 9, 2); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(h + 10, -18, 3, 4);
    } else {
      ctx.fillStyle = '#f472b6'; TA.rrect(ctx, -h - 6, -26, h * 2 + 12, 16, 6); ctx.fill();
      ctx.fillStyle = '#ff9fcf'; TA.rrect(ctx, -h + 2, -38, h + 4, 14, 5); ctx.fill();
      ctx.fillStyle = '#16182a'; ctx.beginPath(); ctx.arc(-h + 9, -31, 4.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-h + 10.5, -32, 1.6, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(h + 4, -22, 3, 4);
    }
    [-h, h].forEach(function (wx) {
      ctx.fillStyle = '#111322'; ctx.beginPath(); ctx.arc(wx, -6, 6.5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#cfd6ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(wx, -6, 3.5, spin, spin + 4.2); ctx.stroke();
    });
    ctx.restore();
  }
  function drawShip(ctx, x, t) {
    var y = WATER + 2 + Math.sin(t * 1.6) * 1.5;
    ctx.save();
    ctx.fillStyle = '#2a1a3c'; ctx.beginPath(); ctx.moveTo(x - 26, y - 12); ctx.lineTo(x + 30, y - 12); ctx.lineTo(x + 20, y + 4); ctx.lineTo(x - 18, y + 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, DECKY + 22); ctx.stroke();
    ctx.fillStyle = 'rgba(244,114,182,0.35)'; ctx.beginPath(); ctx.moveTo(x + 2, DECKY + 30); ctx.lineTo(x + 30, y - 20); ctx.lineTo(x + 2, y - 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(77,141,255,0.3)'; ctx.beginPath(); ctx.moveTo(x - 2, DECKY + 60); ctx.lineTo(x - 24, y - 20); ctx.lineTo(x - 2, y - 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, DECKY + 20, 2.5, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawFlag(ctx, x, t, st) {
    ctx.strokeStyle = '#cfd6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, DECKY - 2); ctx.lineTo(x, DECKY - 40); ctx.stroke();
    ctx.fillStyle = st.accent; ctx.beginPath(); ctx.moveTo(x, DECKY - 40);
    for (var i = 0; i <= 6; i++) ctx.lineTo(x + i * 3.5, DECKY - 40 + Math.sin(t * 5 + i) * 1.5);
    for (i = 6; i >= 0; i--) ctx.lineTo(x + i * 3.5, DECKY - 28 + Math.sin(t * 5 + i) * 1.5);
    ctx.closePath(); ctx.fill();
  }

  function draw(g, ctx) {
    if (NODRAW) return;
    var lv = S.lv, si = stageOf(lv.n), st = STAGES[si], t = S.at;
    ctx.drawImage(stageBg(si), 0, 0);
    TA.glow(ctx, 200 + Math.sin(t * 0.2) * 80, 200, 220, st.accent, 0.05);
    drawWater(ctx, t);
    // ship lane
    if (lv.lane) {
      var x1 = lv.lane[0] * G, x2 = lv.lane[1] * G;
      ctx.save(); ctx.beginPath(); ctx.rect(x1, DECKY + 6, x2 - x1, WATER - DECKY - 6); ctx.clip();
      ctx.fillStyle = 'rgba(244,114,182,0.06)'; ctx.fillRect(x1, DECKY, x2 - x1, WATER);
      ctx.strokeStyle = 'rgba(244,114,182,0.16)'; ctx.lineWidth = 6;
      for (var sx = x1 - 300; sx < x2; sx += 22) { ctx.beginPath(); ctx.moveTo(sx, WATER); ctx.lineTo(sx + 220, DECKY); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(244,114,182,0.5)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5;
      ctx.strokeRect(x1, DECKY + 6, x2 - x1, WATER - DECKY - 6); ctx.setLineDash([]);
      TA.text(ctx, 'SHIP LANE', (x1 + x2) / 2, WATER - 12, 10, 'rgba(244,114,182,0.8)', 'center', '800');
      if (S.ship) drawShip(ctx, S.phase === 'test' || (S.phase === 'result' && S.sim) ? S.ship.x : x1 - 10 + Math.sin(S.ship.bob) * 3, t);
    }
    // pillars and towers
    lv.anchors.forEach(function (a) {
      if (a[0] > lv.L && a[0] < lv.R && a[1] >= DECK) drawPillar(ctx, a[0] * G, a[1] * G, st);
      if (a[1] < DECK) drawTower(ctx, a[0] * G, a[1] * G, st, t);
    });
    drawCliff(ctx, -10, lv.L * G, -1, st);
    drawCliff(ctx, lv.R * G, W + 10, 1, st);
    drawFlag(ctx, Math.min(W - 18, lv.R * G + 40), t, st);
    var building = S.phase === 'build';
    // grid dots
    if (building) {
      for (var c = 0; c <= 10; c++) for (var r = ROWMIN; r <= ROWMAX; r++) {
        if (!pointOK(lv, c, r)) continue;
        ctx.fillStyle = 'rgba(180,200,255,0.18)'; ctx.fillRect(c * G - 1.5, r * G - 1.5, 3, 3);
      }
    }
    // hint ghost
    if (S.hint && building) {
      var gh = refDesign(lv), al = 0.35 + 0.2 * Math.sin(t * 3);
      ctx.save(); ctx.setLineDash([7, 6]); ctx.lineWidth = 3; ctx.lineCap = 'round';
      gh.forEach(function (q) {
        if (hasBeam(S.design, q.a, q.b)) return;
        ctx.strokeStyle = MATS[q.m].col; ctx.globalAlpha = al;
        ctx.beginPath(); ctx.moveTo(q.a[0] * G, q.a[1] * G); ctx.lineTo(q.b[0] * G, q.b[1] * G); ctx.stroke();
      });
      ctx.restore();
    }
    var sim = S.sim && (S.phase === 'test' || S.phase === 'result' || S.phase === 'over') ? S.sim : null;
    if (sim) {
      sim.beams.forEach(function (b) {
        var A = sim.nodes[b.a], B = sim.nodes[b.b];
        if (b.broken) { drawBeam(ctx, A.x, A.y, B.x, B.y, b.m, null, 0, false); return; }
        drawBeam(ctx, A.x, A.y, B.x, B.y, b.m, b.ratio, 1, b.slack);
      });
      sim.nodes.forEach(function (n) { if (!n.fixed) drawJoint(ctx, n.x, n.y, false, false, t, st); });
      lv.anchors.forEach(function (a) { drawJoint(ctx, a[0] * G, a[1] * G, true, false, t, st); });
      drawCart(ctx, sim.cart, t);
    } else {
      S.design.forEach(function (q) {
        var bad = S.broken[key(q.a[0], q.a[1]) + '|' + key(q.b[0], q.b[1])];
        if (bad) { ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 8); ctx.strokeStyle = '#ff4f6b'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.a[0] * G, q.a[1] * G); ctx.lineTo(q.b[0] * G, q.b[1] * G); ctx.stroke(); ctx.restore(); }
        drawBeam(ctx, q.a[0] * G, q.a[1] * G, q.b[0] * G, q.b[1] * G, q.m, null, 1);
      });
      if (S.drag && S.drag.from && S.drag.to) {
        var d = S.drag, a = d.from, b2 = d.to, res = tryAdd(lv, S.design, a, b2, S.mat), cost = res.ok ? designCost(res.added) : beamCost({ a: a, b: b2, m: S.mat });
        var ok = res.ok && designCost(S.design) + cost <= lv.budget;
        drawBeam(ctx, a[0] * G, a[1] * G, b2[0] * G, b2[1] * G, S.mat, null, ok ? 0.85 : 0.5);
        if (!ok) { ctx.strokeStyle = '#ff4f6b'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(a[0] * G, a[1] * G); ctx.lineTo(b2[0] * G, b2[1] * G); ctx.stroke(); ctx.setLineDash([]); }
        ctx.strokeStyle = ok ? '#ffffff' : '#ff4f6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b2[0] * G, b2[1] * G, 11, 0, 6.283); ctx.stroke();
        label(ctx, (ok ? '$' : 'X $') + cost, (a[0] + b2[0]) * G / 2, (a[1] + b2[1]) * G / 2 - 18, 12, ok ? '#ffd166' : '#ff8aa8');
        // reach ring
        ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(a[0] * G, a[1] * G, MATS[S.mat].max * G, 0, 6.283); ctx.stroke();
      }
      var js = jointsOf(lv, S.design), live = true;
      for (var k in js) drawJoint(ctx, js[k][0] * G, js[k][1] * G, isAnchor(lv, js[k][0], js[k][1]), live && (S.design.length < 2 || S.pulse > 0 || (S.kbFrom && S.kbFrom[0] === js[k][0] && S.kbFrom[1] === js[k][1])), t, st);
      if (S.kbFrom) {
        var fx0 = S.kbFrom[0] * G, fy0 = S.kbFrom[1] * G;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(fx0, fy0, 13 + Math.sin(t * 8) * 2, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(fx0, fy0, MATS[S.mat].max * G, 0, 6.283); ctx.stroke();
        if (S.cursor.vis && (S.cursor.c !== S.kbFrom[0] || S.cursor.r !== S.kbFrom[1])) drawBeam(ctx, fx0, fy0, S.cursor.c * G, S.cursor.r * G, S.mat, null, 0.45);
      }
      if (S.cursor.vis) {
        var cx = S.cursor.c * G, cy = S.cursor.r * G;
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.strokeRect(cx - 12, cy - 12, 24, 24);
      }
      // the cart waits on the near cliff
      drawCart(ctx, { ld: LOADS[lv.load], x: lv.L * G - LOADS[lv.load].half - 12, y: DECKY - 2, ang: 0 }, t);
      if (S.n === 1 && S.design.length === 0 && !S.drag) drawFinger(ctx, t, lv);
    }
  }
  function drawFinger(ctx, t, lv) {
    var ph = (t % 2.2) / 2.2, a = [lv.L * G, DECKY], b = [(lv.L + 2) * G, DECKY];
    var e = TA.ease(C((ph - 0.2) / 0.6, 0, 1)), x = a[0] + (b[0] - a[0]) * e, y = a[1] + 26 + (b[1] - a[1]) * e;
    ctx.save(); ctx.globalAlpha = ph < 0.9 ? 0.9 : (1 - ph) * 9;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.fill();
    ctx.fillRect(x - 4, y, 8, 22);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 26, 10 + 6 * Math.sin(t * 6), 0, 6.283); ctx.stroke();
    ctx.restore();
  }
  function label(ctx, str, x, y, size, col) {
    ctx.font = '800 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(str, x, y);
    ctx.fillStyle = col; ctx.fillText(str, x, y);
  }
  function star(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function drawHud(g, ctx) {
    var lv = S.lv, st = STAGES[stageOf(lv.n)], cost = designCost(S.design);
    var gr = ctx.createLinearGradient(0, 0, 0, TOP);
    gr.addColorStop(0, 'rgba(10,12,30,0.97)'); gr.addColorStop(1, 'rgba(8,10,24,0.9)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = st.accent; ctx.globalAlpha = 0.35; ctx.fillRect(0, TOP - 1, W, 1); ctx.globalAlpha = 1;
    var title = lv.n > FINAL ? 'ENCORE ' + (lv.n - FINAL) : 'LEVEL ' + lv.n + ' / ' + FINAL;
    TA.text(ctx, title, 14, 14, 13, '#ffffff', 'left', '800');
    ctx.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    var tw = ctx.measureText(title).width;
    if (lv.n <= FINAL) TA.text(ctx, '· STAGE ' + (stageOf(lv.n) + 1) + ' OF 4', 20 + tw, 14, 10, 'rgba(220,228,255,0.6)', 'left', '800');
    TA.text(ctx, lv.name + (lv.load === 'truck' ? '  ·  truck' : ''), 14, 31, 11, st.accent, 'left', '700');
    // lives as little carts
    for (var i = 0; i < 3; i++) {
      var on = i < S.lives, x = W - 20 - i * 26;
      ctx.globalAlpha = on ? (S.lives === 1 ? 0.65 + 0.35 * Math.sin(S.at * 5) : 1) : 0.18;
      ctx.fillStyle = on ? '#f472b6' : '#ffffff'; TA.rrect(ctx, x - 10, 8, 20, 10, 3); ctx.fill();
      ctx.fillStyle = '#111322'; ctx.beginPath(); ctx.arc(x - 5, 20, 3, 0, 6.283); ctx.arc(x + 5, 20, 3, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // money bar: spent, star prices, budget
    var bx = 14, by = 40, bw = W - 28, bh = 9, f = C(cost / lv.budget, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, bh, 6); ctx.fill();
    if (f > 0) {
      ctx.fillStyle = cost <= lv.gold ? '#ffd166' : cost <= lv.silver ? '#cfd6ff' : '#e8a25c';
      TA.rrect(ctx, bx, by, Math.max(bh, bw * f), bh, 6); ctx.fill();
    }
    // star prices under the bar: gold to the left of its mark, silver to the right
    [[lv.gold, 3], [lv.silver, 2]].forEach(function (q) {
      var tx = bx + bw * q[0] / lv.budget, got = cost <= q[0] && !S.hintCost;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(tx - 1, by - 2, 2, bh + 4);
      var sy = by + bh + 7, w = (q[1] - 1) * 8;
      var sx0 = q[1] === 3 ? tx - 6 - w : tx + 6;
      for (var s = 0; s < q[1]; s++) star(ctx, sx0 + s * 8, sy, 3.6, got ? '#ffd166' : 'rgba(255,209,102,0.4)');
      var lab = '$' + q[0];
      if (q[1] === 3) TA.text(ctx, lab, sx0 - 7, sy, 9, got ? '#ffd166' : 'rgba(255,209,102,0.75)', 'right', '800');
      else TA.text(ctx, lab, Math.min(W - 14 - 26, sx0 + w + 7), sy, 9, got ? '#e6eaff' : 'rgba(230,234,255,0.6)', 'left', '800');
    });
    TA.text(ctx, '$' + cost + ' of $' + lv.budget, W - 14, 31, 11, cost > lv.silver ? '#ffb38a' : '#dfe6ff', 'right', '800');
    if (S.hintCost) TA.text(ctx, 'HINT: 1 STAR', bx + 2, by + bh + 7, 9, '#c9b6ff', 'left', '800');
  }
  function drawBand(g, ctx) {
    ctx.fillStyle = 'rgba(8,10,22,0.96)'; ctx.fillRect(0, FB, W, H - FB);
    ctx.fillStyle = 'rgba(139,92,246,0.35)'; ctx.fillRect(0, FB, W, 1);
    var building = S.phase === 'build';
    S.btns.forEach(function (b) {
      var pressed = S.press && S.press.id === b.id, sel = b.m && b.m === S.mat;
      var dim = !building && !(b.id === 'test' && S.phase === 'test');
      ctx.save();
      ctx.globalAlpha = dim ? 0.35 : 1;
      if (pressed) { ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(0.94, 0.94); ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2)); }
      if (b.m) {
        var M2 = MATS[b.m];
        ctx.fillStyle = sel ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.05)'; TA.rrect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
        ctx.strokeStyle = sel ? M2.col : 'rgba(255,255,255,0.15)'; ctx.lineWidth = sel ? 2.5 : 1; ctx.stroke();
        if (sel) TA.glow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.6, M2.col, 0.15);
        drawBeam(ctx, b.x + 10, b.y + 15, b.x + b.w - 10, b.y + 15, b.m, null, 1);
        TA.text(ctx, M2.name, b.x + 10, b.y + 33, 12, sel ? '#ffffff' : '#c2c9e8', 'left', '800');
        TA.text(ctx, '$' + M2.cost, b.x + b.w - 8, b.y + 33, 10, '#ffd166', 'right', '700');
        if (S.tip && S.tip.k === b.m) { ctx.strokeStyle = M2.col; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(S.at * 8); TA.rrect(ctx, b.x - 3, b.y - 3, b.w + 6, b.h + 6, 12); ctx.stroke(); }
      } else if (b.id === 'test') {
        var testing = S.phase === 'test', canStop = testing && S.sim && S.sim.cart.x + S.sim.cart.ld.half < S.lv.L * G - 6;
        var gr = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
        if (testing) { gr.addColorStop(0, canStop ? '#5a3a6a' : '#2b2f45'); gr.addColorStop(1, canStop ? '#7a3a5a' : '#2b2f45'); }
        else { gr.addColorStop(0, '#7c4dff'); gr.addColorStop(1, '#f472b6'); }
        ctx.fillStyle = gr; TA.rrect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
        if (!testing) TA.glow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.55, '#f472b6', 0.18 + 0.08 * Math.sin(S.at * 4));
        TA.text(ctx, testing ? (canStop ? '■ STOP' : 'TESTING…') : '▶ TEST', b.x + b.w / 2, b.y + b.h / 2 + 1, 17, '#ffffff', 'center', '900');
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; TA.rrect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();
        var lbl = b.id === 'undo' ? '↶ Undo' : (S.hint ? 'Hint on' : '? Hint');
        TA.text(ctx, lbl, b.x + b.w / 2, b.y + b.h / 2 + 1, 13, b.id === 'hint' && S.hint ? '#c9b6ff' : '#e6eaff', 'center', '800');
      }
      ctx.restore();
    });
  }
  function panel(ctx, x, y, w, h, col) {
    ctx.fillStyle = 'rgba(10,12,28,0.94)'; TA.rrect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
  }
  function wrap(ctx, str, x, y, maxW, size, col, lh) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    words.forEach(function (w2) { var tst = line ? line + ' ' + w2 : w2; if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = w2; } else line = tst; });
    if (line) lines.push(line);
    lines.forEach(function (l, i) { TA.text(ctx, l, x, y + i * lh, size, col, 'center', '700'); });
    return lines.length;
  }
  function drawBtn(ctx, b, text, primary) {
    var gr = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    if (primary) { gr.addColorStop(0, '#7c4dff'); gr.addColorStop(1, '#f472b6'); } else { gr.addColorStop(0, '#2b2f50'); gr.addColorStop(1, '#3a3f66'); }
    ctx.fillStyle = gr; TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    TA.text(ctx, text, b.x + b.w / 2, b.y + b.h / 2 + 1, 17, '#ffffff', 'center', '900');
  }
  function drawCard(g, ctx) {
    var cd = S.card, st = STAGES[stageOf(S.lv.n)], a = C(cd.t / 0.25, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,5,12,0.45)'; ctx.fillRect(0, TOP, W, FB - TOP);
    var y0 = 150 + (1 - TA.ease(a)) * 30;
    ctx.translate(0, y0 - 150);
    if (cd.kind === 'pass' || cd.kind === 'ending') {
      var fin = cd.kind === 'ending';
      panel(ctx, 30, 130, W - 60, 370, fin ? '#ffd166' : st.accent);
      TA.text(ctx, fin ? 'THE GREAT SPAN HOLDS!' : 'IT HOLDS!', W / 2, 162, fin ? 22 : 26, fin ? '#ffd166' : '#ffffff', 'center', '900');
      for (var i = 0; i < 3; i++) {
        var on = i < cd.stars, pop = C((cd.t - 0.3 - i * 0.22) / 0.2, 0, 1), sc = on ? (pop < 1 ? 0.4 + pop * 0.9 : 1.15 - Math.min(0.15, (cd.t - 0.5 - i * 0.22))) : 1;
        if (on && pop > 0 && !cd['s' + i]) { cd['s' + i] = 1; g.sfx('coin', i * 2); g.fx.burst(W / 2 + (i - 1) * 64, 215, '#ffd166', 12, 200, 2.5, 0.6); }
        ctx.save(); ctx.translate(W / 2 + (i - 1) * 64, 215); ctx.scale(sc, sc);
        star(ctx, 0, 0, 24, on && pop > 0 ? '#ffd166' : 'rgba(255,255,255,0.1)', on && pop > 0 ? '#fff3c4' : 'rgba(255,255,255,0.25)');
        ctx.restore();
      }
      var lines = [['Bridge cost', '$' + cd.cost + (S.hintCost ? ' (hint)' : '')], ['Level', '+' + cd.base], ['Stars', '+' + cd.stars * 100], ['Money saved', '+' + cd.save]];
      if (cd.first) lines.push(['First try', 'x1.5']);
      lines.forEach(function (l, k) {
        TA.text(ctx, l[0], 70, 262 + k * 22, 13, '#aeb7dc', 'left', '700');
        TA.text(ctx, l[1], W - 70, 262 + k * 22, 13, '#ffffff', 'right', '800');
      });
      TA.text(ctx, '+' + cd.pts, W / 2, 262 + lines.length * 22 + 14, 26, '#ffd166', 'center', '900');
      var note = fin ? 'You beat it! Play on in Encore, or finish.' : cd.lifeBack ? 'Clean stage: a life comes back!' : cd.stars < 3 && !S.hintCost ? 'Gold stars at $' + S.lv.gold + ' or less.' : cd.stageEnd ? 'Stage clear!' : '';
      if (note) wrap(ctx, note, W / 2, 262 + lines.length * 22 + 42, W - 90, 12, fin ? '#ffd166' : cd.lifeBack ? '#a3e635' : '#c9d2f5', 16);
      if (fin) { drawBtn(ctx, cd.btns[0], 'Encore ▶', false); drawBtn(ctx, cd.btns[1], 'Finish ✓', true); }
      else drawBtn(ctx, cd.btns[0], cd.stageEnd ? 'Next stage ▶' : 'Next level ▶', true);
    } else {
      var home = cd.kind === 'home';
      panel(ctx, 30, 200, W - 60, 300, home ? '#ffd166' : '#ff4f6b');
      TA.text(ctx, home ? 'STOPPED IN TIME' : 'IT BROKE!', W / 2, 236, 26, home ? '#ffd166' : '#ff6b8a', 'center', '900');
      var msg = home ? 'The bridge gave way before the cart rolled on. No life lost.' : S.snaps ? 'The beams that snapped glow red. Make them stronger or add a brace.' : 'The cart fell through a gap or off a slope.';
      wrap(ctx, msg, W / 2, 280, W - 100, 13, '#dfe6ff', 18);
      if (!home) {
        TA.text(ctx, S.lives + (S.lives === 1 ? ' life left' : ' lives left'), W / 2, 350, 15, S.lives === 1 ? '#ff8aa8' : '#ffffff', 'center', '800');
        if (!S.hint && S.levelFails >= 1) TA.text(ctx, 'Stuck? Hint shows one way (1 star max).', W / 2, 382, 11, '#c9b6ff', 'center', '700');
      }
      drawBtn(ctx, cd.btns[0], 'Fix the bridge', true);
    }
    ctx.restore();
  }
  function drawTip(g, ctx) {
    var tp = S.tip, d = TIPS[tp.k], a = C(Math.min(tp.t / 0.3, (tp.life - tp.t) / 0.4), 0, 1), st = STAGES[stageOf(S.lv.n)];
    ctx.save(); ctx.globalAlpha = a;
    var y = TOP + 10 + (1 - TA.ease(a)) * -10;
    panel(ctx, 16, y, W - 32, 64, st.accent);
    TA.text(ctx, d.t, W / 2, y + 17, 14, st.accent, 'center', '900');
    var s2 = d.s;
    if (tp.k === 'stars') s2 = 'Cheaper bridges score more. $' + S.lv.gold + ' or less wins all three stars.';
    wrap(ctx, s2, W / 2, y + 36, W - 60, 11.5, '#e6eaff', 15);
    ctx.restore();
  }
  function drawStageCard(g, ctx) {
    var sc = S.stageCard, si = stageOf(sc.n), st = STAGES[si], a = C(Math.min(sc.t / 0.3, (3.2 - sc.t) / 0.4), 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,5,12,0.7)'; ctx.fillRect(0, 0, W, H);
    TA.text(ctx, sc.n > FINAL ? 'ENCORE' : 'STAGE ' + (si + 1) + ' OF 4', W / 2, 250, 14, '#aeb7dc', 'center', '800');
    TA.text(ctx, st.name, W / 2, 290, 34, st.accent, 'center', '900');
    var sub = ['', 'Steel joins the yard.', 'Cables hang the road from towers.', 'Ships need clear water.', 'Remixed gaps. Tighter budgets.'][si];
    TA.text(ctx, sub, W / 2, 328, 14, '#ffffff', 'center', '700');
    TA.text(ctx, 'Tap to build', W / 2, 380, 12, 'rgba(255,255,255,0.6)', 'center', '700');
    ctx.restore();
  }
  function drawTop(g, ctx) {
    if (NODRAW) return;
    drawHud(g, ctx);
    drawBand(g, ctx);
    if (S.roadWarn) {
      ctx.save(); ctx.globalAlpha = C(S.roadWarn, 0, 1) * (0.5 + 0.5 * Math.sin(S.at * 12));
      ctx.strokeStyle = '#ff4f6b'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(S.lv.L * G, DECKY); ctx.lineTo(S.lv.R * G, DECKY); ctx.stroke(); ctx.restore();
    }
    if (S.tip && S.phase === 'build') drawTip(g, ctx);
    if (S.msg && S.phase === 'build') {
      var a = C(Math.min(S.msg.t / 0.15, (2.4 - S.msg.t) / 0.4), 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      var w = Math.min(W - 24, ctx.measureText(S.msg.text).width + 28);
      ctx.fillStyle = 'rgba(10,12,28,0.92)'; TA.rrect(ctx, (W - w) / 2, FB - 44, w, 30, 15); ctx.fill();
      TA.text(ctx, S.msg.text, W / 2, FB - 29, 13, S.msg.col, 'center', '800');
      ctx.restore();
    }
    if (S.phase === 'test' && S.sim) {
      var cart = S.sim.cart;
      if (cart.state === 'wait') label(ctx, 'Settling…', W / 2, TOP + 22, 13, '#dfe6ff');
    }
    if (S.card) drawCard(g, ctx);
    if (S.stageCard) drawStageCard(g, ctx);
  }

  function idle(g, dt) {
    if (!S) return;
    tick(g, dt);
    if (S.phase === 'over' && S.sim && !S.sim.done) {
      S.simAcc += dt;
      var n = 0;
      while (S.simAcc >= STEP && n < 2) { S.simAcc -= STEP; n++; stepSim(S.sim); }
      if (S.sim.t > 30) S.sim.done = true;
    }
  }

  var SALT = 53;
  if (/[?&]debug\b/.test(location.search)) {
    window.__spancraft = function () { return S; };
    window.__spancraftCore = CORE;
    window.__spancraftGo = function (n) { S.n = n; S.seen = {}; if (n > 1) S.seen['mat:wood'] = S.seen.stars = 1; loadLevel(TA.current); };
  }
  TA.run({
    slug: 'span-craft', width: W, height: H, maxScale: 1.25,
    coachAt: 0.16,
    modes: [
      { id: 'endless', label: 'Endless', hint: '20 bridges across four places, then Encore spans that keep getting tougher. Three lives.' },
      { id: 'daily', label: "Today's run", hint: 'The same shuffled and mirrored gaps for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    waitForInput: true,
    waitText: 'Touch the game to start building',
    coach: 'Drag from a glowing joint to build. Tap a beam to remove it. Then press TEST.',
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onPause: function () { S.drag = null; },
    down: down,
    move: move,
    up: up,
    key: keyDown
  });
})();
