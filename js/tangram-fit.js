/* Shard Shape — a dissection puzzle. A glowing silhouette (a boat, a gem, a
   fox, a castle) appears, and you drag flat glass shards into it. Tap a shard
   to turn it 45 degrees, double-tap it (or FLIP) to mirror it. Shards snap to
   the shape's corners, to each other and to a coarse grid, so a thumb is
   precise enough; the shape lights up when it is covered with no overlap.
   Five stages of five figures bring one new thing at a time: the slant shard
   and mirroring, the star time, the big triangle, pinned shards, holes, the
   wedge, two shapes at once and a spare shard. Then the grand figure, then
   endless Encore figures. Each figure has a glow clock: let it fade and you
   lose a heart. A hint places a shard but costs points and the star.
   Every figure is defined by its own solution (a list of placed shards), and
   Encore figures are grown shard by shard from a solution, so every one can
   be built. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, PI = Math.PI, HH = Math.SQRT1_2, C = TA.clamp;
  var GOLD = '#FFD166', CYAN = '#35D9F2', PINK = '#F472B6', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', GREEN = '#A3E635', SILVER = '#C9D4EE';
  var BOARD = { x: 6, y: 62, w: 388, h: 350 }, BAND_Y = 431, TRAY = { x: 8, y: 452, w: 384, h: 136 }, BTN_Y = 594, BTN_H = 42;
  var SLOT_R = 1.05, VERT_R = 0.62, LIFT = 54, HEARTS = 3, PER_STAGE = 5, GRAND = 6, ENCORE = 7;
  var STAGES = [null,
    { name: 'First Light', col: CYAN },
    { name: 'Mirror Glass', col: PINK },
    { name: 'Anchors', col: VIOLET },
    { name: 'Hollow', col: GREEN },
    { name: 'Twins', col: BLUE },
    { name: 'Grand Figure', col: GOLD },
    { name: 'Encore', col: GOLD }];

  /* ---------- shards ---------- */
  var KIND = {
    S: { pts: [[0, 0], [1, 0], [0, 1]], col: CYAN, name: 'small triangle' },
    M: { pts: [[0, 0], [2, 0], [1, 1]], col: BLUE, name: 'wide triangle' },
    L: { pts: [[0, 0], [2, 0], [0, 2]], col: VIOLET, name: 'big triangle' },
    Q: { pts: [[0, 0], [1, 0], [1, 1], [0, 1]], col: GREEN, name: 'square' },
    P: { pts: [[0, 0], [1, 0], [2, 1], [1, 1]], col: PINK, name: 'slant' },
    W: { pts: [[0, 0], [2, 0], [1, 1], [0, 1]], col: GOLD, name: 'wedge' }
  };
  var CHIRAL = { P: 1, W: 1 };
  var CS = [1, HH, 0, -HH, -1, -HH, 0, HH], SN = [0, HH, 1, HH, 0, -HH, -1, -HH];
  var shapeCache = {};
  function pip(x, y, v) {
    var ins = false;
    for (var i = 0, j = v.length - 1; i < v.length; j = i++) {
      var xi = v[i][0], yi = v[i][1], xj = v[j][0], yj = v[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? C(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }
  function edgeDist(x, y, v) {
    var m = 1e9;
    for (var i = 0; i < v.length; i++) { var b = v[(i + 1) % v.length]; m = Math.min(m, segDist(x, y, v[i][0], v[i][1], b[0], b[1])); }
    return m;
  }
  function area(v) { var a = 0; for (var i = 0; i < v.length; i++) { var b = v[(i + 1) % v.length]; a += v[i][0] * b[1] - b[0] * v[i][1]; } return Math.abs(a) / 2; }
  function keyOf(v) { return v.map(function (p) { return Math.round(p[0] * 1000) + ',' + Math.round(p[1] * 1000); }).sort().join(' '); }
  /* the shard's corners at orientation r (0..7, steps of 45 degrees clockwise)
     and mirror f, relative to the mean of its corners */
  function shape(k, r, f) {
    var id = k + r + f;
    if (shapeCache[id]) return shapeCache[id];
    var pts = KIND[k].pts, n = pts.length, mx = 0, my = 0, i;
    for (i = 0; i < n; i++) { mx += pts[i][0]; my += pts[i][1]; }
    mx /= n; my /= n;
    var v = pts.map(function (p) { var x = p[0] - mx, y = p[1] - my; if (f) x = -x; return [x * CS[r] - y * SN[r], x * SN[r] + y * CS[r]]; });
    var R = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    v.forEach(function (p) { R = Math.max(R, Math.hypot(p[0], p[1])); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    var smp = [], st = 0.13;
    for (var sx = x0 + st / 2; sx < x1; sx += st) for (var sy = y0 + st / 2; sy < y1; sy += st) if (pip(sx, sy, v) && edgeDist(sx, sy, v) > 0.04) smp.push([sx, sy]);
    if (!smp.length) smp.push([0, 0]);
    var o = { v: v, key: keyOf(v), R: R, area: area(v), smp: smp, bb: [x0, y0, x1, y1] };
    shapeCache[id] = o;
    return o;
  }
  function vertsAt(k, r, f, x, y) { return shape(k, r, f).v.map(function (p) { return [p[0] + x, p[1] + y]; }); }
  function matchSlot(k, pts) {
    var n = pts.length, mx = 0, my = 0, i;
    for (i = 0; i < n; i++) { mx += pts[i][0]; my += pts[i][1]; }
    mx /= n; my /= n;
    var key = keyOf(pts.map(function (p) { return [p[0] - mx, p[1] - my]; }));
    for (var r = 0; r < 8; r++) for (var f = 0; f < 2; f++) if (shape(k, r, f).key === key) return { kind: k, r: r, f: f, x: mx, y: my };
    throw new Error('Shard Shape: no ' + k + ' fits ' + JSON.stringify(pts));
  }

  /* ---------- figures, each written as its own solution ----------
     Each shard is [kind, x1, y1, x2, y2, ...] in grid units (1 = the short
     side of the small triangle). hg: coordinates are in half-diagonal units,
     for figures built from shards turned 45 degrees. */
  function D(name, list, o) { o = o || {}; return { name: name, list: list, hg: !!o.hg, pin: o.pin || [], spare: o.spare || [], hole: !!o.hole }; }
  var LIB = {
    roof: D('Roof', [['S', 1, 0, 1, 1, 0, 1], ['S', 1, 0, 2, 1, 1, 1]]),
    gem: D('Gem', [['Q', 1, 1, 2, 2, 1, 3, 0, 2], ['S', -1, 1, 1, 1, 0, 2], ['S', 1, 1, 3, 1, 2, 2]], { hg: true }),
    boat: D('Boat', [['M', 0, 2, 2, 2, 1, 3], ['S', 1, 1, 1, 2, 2, 2], ['S', 1, 0, 1, 1, 2, 1]]),
    house: D('House', [['S', 1, 0, 1, 1, 0, 1], ['S', 1, 0, 2, 1, 1, 1], ['Q', 0, 1, 1, 1, 1, 2, 0, 2], ['Q', 1, 1, 2, 1, 2, 2, 1, 2]]),
    fish: D('Fish', [['M', 0, 1, 2, 1, 1, 0], ['M', 0, 1, 2, 1, 1, 2], ['S', 0, 1, -1, 0, -1, 1], ['S', 0, 1, -1, 1, -1, 2]]),
    arrow: D('Arrow', [['Q', 0, 1, 1, 1, 1, 2, 0, 2], ['Q', 1, 1, 2, 1, 2, 2, 1, 2], ['M', 2, 0.5, 2, 2.5, 3, 1.5], ['S', 0, 1, -1, 1, 0, 0], ['S', 0, 2, -1, 2, 0, 3]]),
    rocket: D('Rocket', [['M', 0, 1, 2, 1, 1, 0], ['Q', 0, 1, 1, 1, 1, 2, 0, 2], ['Q', 1, 1, 2, 1, 2, 2, 1, 2], ['S', 0, 2, 1, 2, 0, 3], ['S', 1, 2, 2, 2, 2, 3]]),
    envelope: D('Envelope', [['P', 0, 0, 1, 0, 2, 1, 1, 1], ['S', 0, 0, 1, 1, 0, 1], ['S', 1, 0, 2, 0, 2, 1]]),
    bolt: D('Bolt', [['P', 1, 0, 2, 0, 1, 1, 0, 1], ['P', 0, 1, 1, 1, 2, 2, 1, 2], ['P', 1, 2, 2, 2, 1, 3, 0, 3], ['S', 0, 3, 1, 3, 0, 4]]),
    jet: D('Jet', [['Q', 0, 1, 1, 1, 1, 2, 0, 2], ['Q', 1, 1, 2, 1, 2, 2, 1, 2], ['S', 2, 1, 2, 2, 3, 2], ['P', 0, 0, 1, 0, 2, 1, 1, 1], ['P', 1, 2, 2, 2, 1, 3, 0, 3]]),
    duck: D('Duck', [['Q', 2, 0, 3, 0, 3, 1, 2, 1], ['S', 3, 0, 3, 1, 4, 1], ['P', 2, 1, 3, 1, 2, 2, 1, 2], ['M', 0, 2, 2, 2, 1, 3], ['S', 0, 1, 0, 2, 1, 2]]),
    tulip: D('Tulip', [['M', 0, 1, 2, 1, 1, 2], ['S', 0, 1, 0, 0, 1, 1], ['S', 2, 1, 2, 0, 1, 1], ['P', 1, 2, 1, 3, 0, 4, 0, 3], ['S', 1, 3, 2, 3, 1, 2]]),
    kite: D('Kite', [['M', 0, 2, 2, 2, 2, 0], ['M', 2, 0, 2, 2, 4, 2], ['M', 0, 2, 2, 2, 2, 4], ['M', 2, 2, 4, 2, 2, 4], ['P', 2, 4, 3, 5, 3, 7, 2, 6], ['S', 1, 7, 2, 6, 3, 7]], { hg: true }),
    pine: D('Pine', [['L', 2, 0, 2, 2, 0, 2], ['L', 2, 0, 4, 2, 2, 2], ['Q', 1.5, 2, 2.5, 2, 2.5, 3, 1.5, 3]]),
    fox: D('Fox', [['L', 0, 0, 2, 0, 2, 2], ['L', 2, 0, 4, 0, 2, 2], ['S', 0, 0, 1, 0, 0, -1], ['S', 3, 0, 4, 0, 4, -1], ['M', 1, 0, 3, 0, 2, -1]]),
    rocket2: D('Star Rocket', [['M', 0, 1, 2, 1, 1, 0], ['L', 0, 1, 2, 1, 0, 3], ['L', 2, 1, 2, 3, 0, 3], ['S', 0, 2, 0, 3, -1, 3], ['S', 2, 2, 2, 3, 3, 3], ['M', 0, 3, 2, 3, 1, 4]], { pin: [1] }),
    sailboat: D('Sailboat', [['L', 1, 0, 1, 2, 3, 2], ['S', 1, 1, 1, 2, 0, 2], ['S', 0, 2, 1, 2, 1, 3], ['Q', 1, 2, 2, 2, 2, 3, 1, 3], ['Q', 2, 2, 3, 2, 3, 3, 2, 3], ['S', 3, 2, 4, 2, 3, 3]], { pin: [3] }),
    cottage: D('Cottage', [['L', 2, 0, 2, 2, 0, 2], ['L', 2, 0, 4, 2, 2, 2], ['Q', 0, 2, 1, 2, 1, 3, 0, 3], ['S', 1, 2, 2, 3, 1, 3], ['P', 1, 2, 2, 2, 3, 3, 2, 3], ['S', 2, 2, 3, 2, 3, 3], ['Q', 3, 2, 4, 2, 4, 3, 3, 3]], { pin: [4] }),
    mug: D('Mug', [['L', 0, 0, 2, 0, 0, 2], ['L', 2, 0, 2, 2, 0, 2], ['S', 2, 0, 2, 1, 3, 1], ['S', 3, 0, 3, 1, 4, 1], ['Q', 3, 1, 4, 1, 4, 2, 3, 2], ['S', 2, 2, 3, 2, 2, 3], ['S', 3, 2, 4, 2, 3, 3]], { hole: true }),
    halo: D('Halo', [['Q', 1, 0, 2, 0, 2, 1, 1, 1], ['Q', 0, 1, 1, 1, 1, 2, 0, 2], ['Q', 2, 1, 3, 1, 3, 2, 2, 2], ['Q', 1, 2, 2, 2, 2, 3, 1, 3], ['S', 1, 0, 1, 1, 0, 1], ['S', 2, 0, 3, 1, 2, 1], ['S', 0, 2, 1, 2, 1, 3], ['S', 2, 2, 3, 2, 2, 3]], { hole: true }),
    steamer: D('Steamer', [['W', 0, 2, 2, 2, 2, 3, 1, 3], ['W', 2, 2, 4, 2, 3, 3, 2, 3], ['Q', 1, 1, 2, 1, 2, 2, 1, 2], ['Q', 2, 1, 3, 1, 3, 2, 2, 2], ['S', 2, 0, 2, 1, 3, 1]]),
    key: D('Key', [['Q', 0, 1, 1, 1, 1, 2, 0, 2], ['Q', 2, 1, 3, 1, 3, 2, 2, 2], ['M', 0.5, 1, 2.5, 1, 1.5, 0], ['M', 0.5, 2, 2.5, 2, 1.5, 3], ['W', 3, 1, 5, 1, 4, 2, 3, 2], ['S', 3, 2, 4, 2, 4, 3]], { hole: true }),
    bridge: D('Bridge', [['W', 0, 0, 2, 0, 2, 1, 1, 1], ['Q', 2, 0, 3, 0, 3, 1, 2, 1], ['W', 3, 0, 5, 0, 4, 1, 3, 1], ['Q', 1, 1, 2, 1, 2, 2, 1, 2], ['Q', 3, 1, 4, 1, 4, 2, 3, 2], ['M', 1.5, 2, 3.5, 2, 2.5, 3]], { hole: true })
  };
  /* the grand figure: two towers, a wall, a gate (a hole) and a ramp */
  LIB.castle = D('Glass Castle', [
    ['M', 0, 1, 2, 1, 1, 0], ['L', 0, 1, 2, 1, 0, 3], ['L', 2, 1, 2, 3, 0, 3],
    ['M', 4, 1, 6, 1, 5, 0], ['L', 4, 1, 6, 1, 6, 3], ['L', 4, 1, 4, 3, 6, 3],
    ['W', 2, 1, 4, 1, 3, 2, 2, 2], ['S', 3, 2, 4, 1, 4, 2],
    ['W', 0, 3, 2, 3, 2, 4, 1, 4], ['Q', 2, 3, 3, 3, 3, 4, 2, 4], ['Q', 3, 3, 4, 3, 4, 4, 3, 4], ['W', 4, 3, 6, 3, 5, 4, 4, 4]
  ], { hole: true });
  var TWINS = [['boat', 'gem'], ['fish', 'roof'], ['bolt', 'house'], ['envelope', 'tulip'], ['duck', 'roof'], ['arrow', 'gem'], ['rocket', 'boat']];

  /* ---------- building a figure from its solution ---------- */
  function rawPieces(def, dx, dy, mir) {
    var s = def.hg ? HH : 1;
    return def.list.map(function (it, i) {
      var pts = [];
      for (var j = 1; j < it.length; j += 2) pts.push([(mir ? -it[j] : it[j]) * s + dx, it[j + 1] * s + dy]);
      return { kind: it[0], pts: pts, pin: def.pin.indexOf(i) > -1 };
    });
  }
  function bboxOf(list) {
    var b = [1e9, 1e9, -1e9, -1e9];
    list.forEach(function (p) { p.pts.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); });
    return b;
  }
  function figFromDef(def, mir) { return makeFig(def.name, rawPieces(def, 0, 0, mir), def.spare, { hole: def.hole }); }
  function twinFig(a, b, mir) {
    var pa = rawPieces(LIB[a], 0, 0, mir), ba = bboxOf(pa), pb = rawPieces(LIB[b], 0, 0, !mir), bb = bboxOf(pb);
    var dx = ba[2] + 1 - bb[0], dy = (ba[1] + ba[3]) / 2 - (bb[1] + bb[3]) / 2;
    pb.forEach(function (p) { p.pts = p.pts.map(function (q) { return [q[0] + dx, q[1] + dy]; }); });
    return makeFig(LIB[a].name + ' & ' + LIB[b].name, pa.concat(pb), [], { twin: true, hole: LIB[a].hole || LIB[b].hole });
  }
  function makeFig(name, raw, spare, o) {
    o = o || {};
    var slots = raw.map(function (p) { var s = matchSlot(p.kind, p.pts); s.pin = !!p.pin; s.v = vertsAt(s.kind, s.r, s.f, s.x, s.y); return s; });
    var bb = bboxOf(raw), verts = [], i, j;
    slots.forEach(function (s) { s.v.forEach(function (q) { if (!verts.some(function (w) { return Math.abs(w[0] - q[0]) < 1e-6 && Math.abs(w[1] - q[1]) < 1e-6; })) verts.push(q); }); });
    /* samples for the "is it covered" check */
    var st = 0.1, smp = [];
    for (var x = bb[0] - 0.3 + st / 2 + 0.0113; x < bb[2] + 0.3; x += st) for (var y = bb[1] - 0.3 + st / 2 + 0.0071; y < bb[3] + 0.3; y += st) {
      var ins = false;
      for (i = 0; i < slots.length && !ins; i++) ins = pip(x, y, slots[i].v);
      smp.push([x, y, ins]);
    }
    var ar = 0; slots.forEach(function (s) { ar += shape(s.kind, s.r, s.f).area; });
    return { name: name, slots: slots, spare: spare || [], verts: verts, bb: bb, smp: smp, area: ar, outline: outlineOf(slots), twin: !!o.twin, hole: !!o.hole, enc: !!o.enc };
  }
  /* the outline of the union: every shard edge minus the parts another shard's edge lies on */
  function outlineOf(slots) {
    var segs = [];
    slots.forEach(function (s, si) {
      for (var i = 0; i < s.v.length; i++) {
        var a = s.v[i], b = s.v[(i + 1) % s.v.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
        var cut = [];
        slots.forEach(function (o, oi) {
          if (oi === si) return;
          for (var j = 0; j < o.v.length; j++) {
            var c = o.v[j], d = o.v[(j + 1) % o.v.length];
            if (Math.abs((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / L > 1e-6 || Math.abs((d[0] - a[0]) * dy - (d[1] - a[1]) * dx) / L > 1e-6) continue;
            var t1 = ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / (L * L), t2 = ((d[0] - a[0]) * dx + (d[1] - a[1]) * dy) / (L * L);
            var lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(1, Math.max(t1, t2));
            if (hi - lo > 1e-6) cut.push([lo, hi]);
          }
        });
        cut.sort(function (p, q) { return p[0] - q[0]; });
        var t = 0;
        cut.forEach(function (cc) { if (cc[0] > t + 1e-6) segs.push([a[0] + dx * t, a[1] + dy * t, a[0] + dx * cc[0], a[1] + dy * cc[0]]); t = Math.max(t, cc[1]); });
        if (t < 1 - 1e-6) segs.push([a[0] + dx * t, a[1] + dy * t, b[0], b[1]]);
      }
    });
    return segs;
  }
  /* Encore figures: grow a shape shard by shard, each new shard laid edge to
     edge against one already there and never overlapping, so the list of
     placed shards is itself the solution. */
  var ENC_NAMES = ['Prism', 'Comet', 'Ember', 'Quartz', 'Aurora', 'Nebula', 'Glint', 'Beacon', 'Spire', 'Nova', 'Shard Moth', 'Lantern'];
  var GEN_KINDS = ['S', 'S', 'M', 'L', 'Q', 'P', 'W', 'S', 'M', 'Q'];
  function overlapsAny(k, r, f, x, y, slots) {
    var sh = shape(k, r, f);
    for (var i = 0; i < slots.length; i++) {
      var o = slots[i];
      if (Math.hypot(o.x - x, o.y - y) > sh.R + shape(o.kind, o.r, o.f).R) continue;
      for (var j = 0; j < sh.smp.length; j++) if (pip(sh.smp[j][0] + x, sh.smp[j][1] + y, o.v)) return true;
      var os = shape(o.kind, o.r, o.f).smp, v = vertsAt(k, r, f, x, y);
      for (j = 0; j < os.length; j++) if (pip(os[j][0] + o.x, os[j][1] + o.y, v)) return true;
    }
    return false;
  }
  function genFig(rng, n, name) {
    for (var attempt = 0; attempt < 40; attempt++) {
      var fam = rng() < 0.55 ? 0 : 1, slots = [], tries = 0;
      var k0 = rng.pick(['L', 'M', 'Q', 'W']), r0 = fam + 2 * rng.int(0, 3), f0 = rng.int(0, 1);
      slots.push({ kind: k0, r: r0, f: f0, x: 0, y: 0, v: vertsAt(k0, r0, f0, 0, 0) });
      while (slots.length < n && tries++ < 300) {
        var k = rng.pick(GEN_KINDS), r = fam + 2 * rng.int(0, 3), f = rng.int(0, 1), sh = shape(k, r, f);
        var base = rng.pick(slots), ei = rng.int(0, base.v.length - 1), a = base.v[ei], b = base.v[(ei + 1) % base.v.length];
        var ex = b[0] - a[0], ey = b[1] - a[1], el = Math.hypot(ex, ey), cands = [];
        for (var j = 0; j < sh.v.length; j++) {
          var c = sh.v[j], d = sh.v[(j + 1) % sh.v.length], nx = d[0] - c[0], ny = d[1] - c[1], nl = Math.hypot(nx, ny);
          if (Math.abs(ex * ny - ey * nx) / (el * nl) > 1e-6) continue;
          [[a, c], [a, d], [b, c], [b, d]].forEach(function (pr) { cands.push([pr[0][0] - pr[1][0], pr[0][1] - pr[1][1]]); });
        }
        if (!cands.length) continue;
        var t = rng.pick(cands), x = t[0], y = t[1];
        if (overlapsAny(k, r, f, x, y, slots)) continue;
        var nv = vertsAt(k, r, f, x, y), shared = 0;
        /* must share a real stretch of edge with the base shard */
        for (j = 0; j < nv.length; j++) {
          var p = nv[j], q = nv[(j + 1) % nv.length];
          var m1 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          if (segDist(m1[0], m1[1], a[0], a[1], b[0], b[1]) < 1e-6 || segDist((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, p[0], p[1], q[0], q[1]) < 1e-6) shared++;
        }
        if (!shared) continue;
        var all = slots.concat([{ v: nv }]), bb = bboxOf(all.map(function (s) { return { pts: s.v }; }));
        if (bb[2] - bb[0] > 6.4 || bb[3] - bb[1] > 5.8) continue;
        slots.push({ kind: k, r: r, f: f, x: x, y: y, v: nv });
      }
      if (slots.length === n) return makeFig(name, slots.map(function (s) { return { kind: s.kind, pts: s.v }; }), [], { enc: true });
    }
    return figFromDef(LIB.house, false);
  }

  /* ---------- the run ---------- */
  var S = null, clock = 0;
  var TIPS = {
    drag: ['HOW TO PLAY', 'Drag the shards into the glowing shape.'],
    turn: ['TURN', 'Tap a shard to turn it 45 degrees.'],
    glow: ['THE GLOW', 'The bar is your clock. Let it fade and you lose a heart.'],
    P: ['NEW: SLANT', 'Double-tap a slant, or press FLIP, to mirror it.'],
    star: ['STAR TIME', 'Finish before the star on the bar for a big bonus.'],
    L: ['NEW: BIG TRIANGLE', 'The biggest shard. It fills a lot at once.'],
    pin: ['NEW: PINNED SHARD', 'Silver shards are pinned. Build around them.'],
    hole: ['NEW: HOLE', 'This shape has a hole. Leave it empty.'],
    W: ['NEW: WEDGE', 'Double-tap or FLIP mirrors it too.'],
    twin: ['TWO SHAPES', 'Fill both shapes with one set of shards.'],
    spare: ['SPARE SHARD', 'One shard is not needed. Leave it in the tray.'],
    grand: ['GRAND FIGURE', 'Every kind of shard. Build the castle to win.'],
    encore: ['ENCORE', 'New shapes forever. The glow gets shorter.']
  };
  function shuffle(rng, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function size(k) { return LIB[k].list.length; }
  function buildPlan(rng) {
    function pick(fixed, pool, n) { var p = shuffle(rng, pool.slice()).slice(0, n).sort(function (a, b) { return size(a) - size(b); }); return fixed.concat(p); }
    var plan = [null];
    plan[1] = pick(['roof', 'gem'], ['boat', 'house', 'fish', 'arrow', 'rocket'], 3);
    plan[2] = pick(['envelope', 'bolt'], ['jet', 'duck', 'tulip', 'kite'], 3);
    plan[3] = ['pine', 'fox', 'rocket2'].concat(shuffle(rng, ['sailboat', 'cottage']));
    plan[4] = ['mug', 'halo', 'steamer'].concat(shuffle(rng, ['key', 'bridge']));
    plan[5] = shuffle(rng, TWINS.slice()).slice(0, 5).map(function (t) { return 'twin:' + t[0] + ':' + t[1]; });
    plan[6] = ['castle'];
    return plan;
  }
  function newRun(g) {
    S = {
      plan: buildPlan(g.rng), stage: 1, idx: 0, figs: 0, hearts: HEARTS, stars: 0, chain: 0, hints: 0, enc: 0,
      fig: null, pieces: [], sel: null, grab: null, lastTap: null, phase: 'play', pt: 0, intro: 0,
      glow: 1, glowMax: 60, starT: 0, used: 0, figHints: 0, tips: {}, tip: null, tipQ: [], flashT: 0, solvedT: 0,
      warnT: 0, msg: null, U: 40, ox: 200, oy: 230, trayK: 0.6, beat: false, best: null, timeouts: 0,
      shards: [], nextId: 1
    };
    for (var i = 0; i < 14; i++) S.shards.push({ x: g.rng() * W, y: g.rng() * H, r: 18 + g.rng() * 46, a: g.rng() * 6.28, s: (g.rng() - 0.5) * 0.25, c: [CYAN, VIOLET, BLUE, PINK][i % 4], vy: 4 + g.rng() * 9 });
    loadFigure(g, true);
  }
  function tipOnce(id) {
    if (S.tips[id]) return;
    S.tips[id] = 1;
    S.tipQ.push({ t: TIPS[id][0], s: TIPS[id][1], life: 4.2 });
  }
  function loadFigure(g, first) {
    var st = S.stage, rng = g.rng, def, F, mir = !(st === 1 && S.idx === 0) && rng() < 0.5;
    if (st <= GRAND) {
      var key = S.plan[st][S.idx];
      if (key.indexOf('twin:') === 0) { var tk = key.split(':'); F = twinFig(tk[1], tk[2], mir); def = null; }
      else { def = LIB[key]; F = figFromDef(def, mir); }
    } else {
      var n = Math.min(10, 5 + Math.floor(S.enc / 2));
      F = genFig(rng, n, ENC_NAMES[S.enc % ENC_NAMES.length]);
      if (S.enc % 3 === 1) { var ps = rng.int(0, F.slots.length - 1); F.slots[ps].pin = true; }
    }
    /* stage 5 adds a spare shard from its third figure; its last figure pins one */
    if (st === 5 && S.idx >= 2) F.spare = [rng.pick(['S', 'M', 'Q'])];
    if (st === 5 && S.idx === 4) F.slots[rng.int(0, F.slots.length - 1)].pin = true;
    if (st === ENCORE && S.enc % 4 === 2) F.spare = [rng.pick(['S', 'M', 'Q', 'P'])];
    S.fig = F;
    /* board scale */
    var bw = F.bb[2] - F.bb[0], bh = F.bb[3] - F.bb[1];
    S.U = Math.min(48, (BOARD.w - 40) / bw, (BOARD.h - 40) / bh);
    S.ox = BOARD.x + BOARD.w / 2 - S.U * (F.bb[0] + F.bb[2]) / 2;
    S.oy = BOARD.y + BOARD.h / 2 - S.U * (F.bb[1] + F.bb[3]) / 2;
    /* pieces: one per slot, plus spares; pinned ones start in place */
    S.pieces = [];
    var trayList = [];
    F.slots.forEach(function (s) {
      var p = { id: S.nextId++, kind: s.kind, r: s.r, f: s.f, x: s.x, y: s.y, on: !!s.pin, pin: !!s.pin, tray: -1, dx: 0, dy: 0, ds: 1, da: 0, sx: 1, glow: 0, bad: 0 };
      if (!s.pin) {
        var spin = st === 1 ? (S.idx === 0 ? 0 : S.idx === 1 ? 1 : rng.int(0, 2)) : rng.int(1, 7);
        if (CHIRAL[s.kind] === undefined && st > 1 && (spin % 2 === 0) && rng() < 0.3) spin = (spin + 1) % 8;
        p.r = (s.r + spin) % 8;
        if (st >= 2 && rng() < 0.5) { p.f = 1 - p.f; p.r = (8 - p.r) % 8; }
        if (st === 2 && S.idx === 0 && s.kind === 'P') {
          /* the first slant always starts mirrored, so the player learns FLIP */
          var turnsOnly = false;
          for (var rr = 0; rr < 8; rr++) if (shape('P', rr, p.f).key === shape('P', s.r, s.f).key) turnsOnly = true;
          if (turnsOnly) { p.f = 1 - p.f; p.r = (8 - p.r) % 8; }
        }
        trayList.push(p);
      }
      S.pieces.push(p);
    });
    F.spare.forEach(function (k) { var p = { id: S.nextId++, kind: k, r: rng.int(0, 7), f: rng.int(0, 1), x: 0, y: 0, on: false, pin: false, tray: -1, dx: 0, dy: 0, ds: 1, da: 0, sx: 1, glow: 0, bad: 0, spare: true }; S.pieces.push(p); trayList.push(p); });
    shuffle(rng, trayList).forEach(function (p, i) { p.tray = i; });
    S.nTray = trayList.length;
    layoutTray();
    S.pieces.forEach(function (p) { var t = targetOf(p); p.dx = t.x; p.dy = t.y + (first ? 0 : 60); p.ds = t.s; });
    S.sel = trayList.length ? trayList[0] : null;
    S.grab = null; S.lastTap = null;
    var nMove = trayList.length - F.spare.length;
    var sf = st === 1 ? 1.45 : st === 2 ? 1.2 : st === 3 ? 1.08 : st === 4 ? 1 : st === 5 ? 0.96 : st === GRAND ? 1.15 : Math.max(0.42, 0.9 - 0.04 * S.enc);
    S.glowMax = Math.round((22 + 9 * nMove + (F.spare.length ? 6 : 0)) * sf);
    S.starOn = st > 2 || (st === 2 && S.idx >= 2);
    S.starT = 3 + 2.6 * nMove + (F.spare.length ? 3 : 0);
    S.used = 0; S.figHints = 0; S.phase = 'play'; S.pt = 0; S.solvedT = 0; S.warnT = 0;
    S.intro = (S.idx === 0) ? 1.7 : 0;
    if (S.idx === 0 && !first) { S.tip = null; }
    S.enterT = 0;
    /* callouts for new things, one at a time */
    if (st === 1 && S.idx === 0) tipOnce('drag');
    if (st === 1 && S.idx === 1) tipOnce('turn');
    if (st === 1 && S.idx === 2) tipOnce('glow');
    if (st === GRAND) tipOnce('grand');
    if (st === ENCORE && S.enc === 0) tipOnce('encore');
    if (S.starOn) tipOnce('star');
    var kinds = {}; S.pieces.forEach(function (p) { kinds[p.kind] = 1; });
    ['P', 'L', 'W'].forEach(function (k) { if (kinds[k]) tipOnce(k); });
    if (S.pieces.some(function (p) { return p.pin; })) tipOnce('pin');
    if (F.hole) tipOnce('hole');
    if (F.twin) tipOnce('twin');
    if (F.spare.length) tipOnce('spare');
    if (!first) g.sfx('whoosh');
    paintStats(g);
  }
  function paintStats(g) {
    g.stat('lvl', S.stage <= 5 ? S.stage + '-' + (S.idx + 1) : S.stage === GRAND ? 'Grand' : 'E' + (S.enc + 1));
    g.stat('stars', S.stars);
  }

  /* ---------- geometry helpers for the board ---------- */
  function toScr(x, y) { return [S.ox + x * S.U, S.oy + y * S.U]; }
  function toUnit(px, py) { return [(px - S.ox) / S.U, (py - S.oy) / S.U]; }
  function layoutTray() {
    var n = Math.max(1, S.nTray), rows = n > 5 ? 2 : 1, cols = Math.ceil(n / rows);
    S.trayRows = rows; S.trayCols = cols;
    var sw = TRAY.w / cols, shh = TRAY.h / rows, k = 0.75, room = Math.min(sw, shh) - 12;
    function maxR(p) { var R = 0; for (var r = 0; r < 8; r++) R = Math.max(R, shape(p.kind, r, 0).R); return R; }
    S.pieces.forEach(function (p) { if (p.tray > -1) k = Math.min(k, room / (2 * maxR(p) * S.U)); });
    k = Math.max(0.3, k);
    /* each shard between the shared scale and its own best fit, so small
       shards stay easy to see but big ones still look bigger */
    S.pieces.forEach(function (p) { if (p.tray > -1) p.tk = Math.min(0.75, Math.sqrt(k * Math.max(k, room / (2 * maxR(p) * S.U)))); });
    S.trayK = k;
  }
  function traySlot(i) {
    var rows = S.trayRows, cols = S.trayCols, sw = TRAY.w / cols, shh = TRAY.h / rows;
    var row = Math.floor(i / cols), col = i % cols, inRow = row === rows - 1 ? S.nTray - cols * (rows - 1) : cols;
    var off = (cols - inRow) * sw / 2;
    return { x: TRAY.x + off + col * sw, y: TRAY.y + row * shh, w: sw, h: shh, cx: TRAY.x + off + col * sw + sw / 2, cy: TRAY.y + row * shh + shh / 2 };
  }
  function targetOf(p) {
    if (S.grab && S.grab.drag && S.grab.p === p) return { x: S.grab.px, y: S.grab.py, s: 1 };
    if (p.on) { var q = toScr(p.x, p.y); return { x: q[0], y: q[1], s: 1 }; }
    var t = traySlot(p.tray); return { x: t.cx, y: t.cy, s: p.tk || S.trayK };
  }
  function pVerts(p) { return vertsAt(p.kind, p.r, p.f, p.x, p.y); }
  function onBoard() { return S.pieces.filter(function (p) { return p.on; }); }
  function inSil(x, y) { var sl = S.fig.slots; for (var i = 0; i < sl.length; i++) if (pip(x, y, sl[i].v)) return true; return false; }
  function overlapCost(p, sh, x, y) {
    var others = onBoard().filter(function (o) { return o !== p; }).map(function (o) { return { o: o, v: pVerts(o) }; });
    var ov = 0, out = 0;
    for (var i = 0; i < sh.smp.length; i++) {
      var sx = sh.smp[i][0] + x, sy = sh.smp[i][1] + y;
      if (!inSil(sx, sy)) out++;
      for (var j = 0; j < others.length; j++) if (Math.hypot(others[j].o.x - x, others[j].o.y - y) < 4 && pip(sx, sy, others[j].v)) { ov++; break; }
    }
    return 2.6 * ov / sh.smp.length + 0.9 * out / sh.smp.length;
  }
  /* where a dropped shard settles: a matching slot close by, else a corner of
     the shape or of another shard, else the half-unit grid, else where it fell */
  function snap(p, x, y, vr, sr) {
    var sh = shape(p.kind, p.r, p.f), best = null, pts = S.fig.verts.slice();
    onBoard().forEach(function (o) { if (o !== p) pVerts(o).forEach(function (q) { pts.push(q); }); });
    function consider(nx, ny, bonus, type) {
      var c = Math.hypot(nx - x, ny - y) + overlapCost(p, sh, nx, ny) - bonus;
      if (!best || c < best.c) best = { x: nx, y: ny, c: c, type: type };
    }
    consider(x, y, -0.4, 'none');
    S.fig.slots.forEach(function (s) {
      if (s.kind === p.kind && shape(s.kind, s.r, s.f).key === sh.key && Math.hypot(s.x - x, s.y - y) < sr) consider(s.x, s.y, 1.1, 'slot');
    });
    var seen = {};
    sh.v.forEach(function (v) {
      var vx = v[0] + x, vy = v[1] + y;
      pts.forEach(function (q) {
        if (Math.hypot(q[0] - vx, q[1] - vy) >= vr) return;
        var nx = x + q[0] - vx, ny = y + q[1] - vy, id = Math.round(nx * 1e4) + ':' + Math.round(ny * 1e4);
        if (seen[id]) return; seen[id] = 1;
        var hits = 0;
        sh.v.forEach(function (w) { var wx = w[0] + nx, wy = w[1] + ny; if (pts.some(function (z) { return Math.abs(z[0] - wx) < 1e-4 && Math.abs(z[1] - wy) < 1e-4; })) hits++; });
        consider(nx, ny, 0.22 + 0.14 * hits, 'vertex');
      });
      var gx = Math.round(vx * 2) / 2, gy = Math.round(vy * 2) / 2;
      if (Math.hypot(gx - vx, gy - vy) < vr * 0.8) consider(x + gx - vx, y + gy - vy, 0.12, 'grid');
    });
    return best;
  }
  function slotOf(p) {
    if (!p.on) return -1;
    var key = shape(p.kind, p.r, p.f).key, sl = S.fig.slots;
    for (var i = 0; i < sl.length; i++) if (sl[i].kind === p.kind && Math.abs(sl[i].x - p.x) < 1e-3 && Math.abs(sl[i].y - p.y) < 1e-3 && shape(sl[i].kind, sl[i].r, sl[i].f).key === key) return i;
    return -1;
  }
  /* covered exactly once inside, nothing outside, nothing left over */
  function covered() {
    var on = onBoard(), A = 0, i;
    on.forEach(function (p) { A += shape(p.kind, p.r, p.f).area; });
    if (Math.abs(A - S.fig.area) > 0.02) return false;
    var vs = on.map(pVerts), bad = 0, sm = S.fig.smp;
    for (i = 0; i < sm.length; i++) {
      var c = 0;
      for (var j = 0; j < vs.length && c < 2; j++) if (pip(sm[i][0], sm[i][1], vs[j])) c++;
      if (sm[i][2] ? c !== 1 : c > 0) { if (++bad > 2) return false; }
    }
    return true;
  }
  function markBad() {
    var on = onBoard();
    on.forEach(function (p) {
      var sh = shape(p.kind, p.r, p.f), out = 0, ov = 0;
      sh.smp.forEach(function (s) {
        var x = s[0] + p.x, y = s[1] + p.y;
        if (!inSil(x, y)) out++;
        else for (var j = 0; j < on.length; j++) if (on[j] !== p && pip(x, y, pVerts(on[j]))) { ov++; break; }
      });
      p.bad = (out + ov) / sh.smp.length > 0.08 ? 1 : 0;
    });
  }

  /* ---------- actions ---------- */
  function glassTink(p, hi) {
    var step = { S: 7, M: 5, L: 2, Q: 4, P: 9, W: 6 }[p.kind] + (hi ? 3 : 0);
    TA.tone({ f: TA.note(step, 660), d: 0.12, type: 'triangle', v: 0.15 });
    TA.tone({ f: TA.note(step + 4, 1320), d: 0.22, type: 'sine', v: 0.06, at: 0.025 });
  }
  function bringTop(p) { var i = S.pieces.indexOf(p); if (i > -1) { S.pieces.splice(i, 1); S.pieces.push(p); } }
  function settle(g, p, x, y, quiet, vr, sr) {
    var b = snap(p, x, y, vr == null ? VERT_R : vr, sr == null ? SLOT_R : sr);
    p.x = b.x; p.y = b.y; p.on = true;
    var q = toScr(p.x, p.y);
    if (!quiet) {
      if (b.type !== 'none') { glassTink(p, b.type === 'slot'); g.fx.burst(q[0], q[1], KIND[p.kind].col, 8, 120, 2.2, 0.35); }
      else g.sfx('land');
      g.buzz(8);
    }
    afterChange(g);
  }
  function toTray(g, p) { p.on = false; g.sfx('whoosh'); afterChange(g); }
  function turn(g, p, dir) {
    if (!p || p.pin) return;
    p.r = (p.r + dir + 8) % 8; p.da = -dir * PI / 4;
    g.sfx('click');
    if (p.on) settle(g, p, p.x, p.y, true, 0.3, SLOT_R);
    else afterChange(g);
  }
  function flip(g, p) {
    if (!p || p.pin) return;
    p.f = 1 - p.f; p.r = (8 - p.r) % 8; p.sx = -1;
    TA.tone({ noise: true, f: 900, f2: 3600, d: 0.12, v: 0.08, hp: true }); TA.tone({ f: 500, f2: 900, d: 0.1, type: 'triangle', v: 0.1 });
    if (p.on) settle(g, p, p.x, p.y, true, 0.3, SLOT_R);
    else afterChange(g);
  }
  function afterChange(g) {
    markBad();
    if (S.phase === 'play' && covered()) solved(g);
  }
  function hintCost() { return 25 * (1 + S.figHints) + 10 * Math.min(S.stage, 6); }
  function hint(g) {
    if (S.phase !== 'play') return;
    var sl = S.fig.slots, taken = {};
    S.pieces.forEach(function (p) { var i = slotOf(p); if (i > -1) taken[i] = p; });
    var free = [];
    sl.forEach(function (s, i) { if (!taken[i]) free.push(i); });
    if (!free.length) { g.sfx('miss'); return; }
    /* prefer a slot the selected shard can fill */
    var si = free[0];
    if (S.sel && !S.sel.pin && slotOf(S.sel) < 0) { var m = free.filter(function (i) { return sl[i].kind === S.sel.kind; }); if (m.length) si = m[0]; }
    var s = sl[si];
    var cand = S.pieces.filter(function (p) { return p.kind === s.kind && !p.pin && slotOf(p) < 0; });
    cand.sort(function (a, b) { return (a.on ? 1 : 0) - (b.on ? 1 : 0); });
    var p = cand[0];
    if (!p) { g.sfx('miss'); return; }
    var cost = hintCost();
    g.addScore(-cost); S.figHints++; S.hints++;
    p.r = s.r; p.f = s.f; p.x = s.x; p.y = s.y; p.on = true; p.glow = 1.2;
    bringTop(p);
    /* shards in the way go back to the tray */
    var hv = s.v;
    onBoard().forEach(function (o) {
      if (o === p || o.pin || slotOf(o) > -1) return;
      var sh = shape(o.kind, o.r, o.f);
      if (sh.smp.some(function (q) { return pip(q[0] + o.x, q[1] + o.y, hv); })) o.on = false;
    });
    var q = toScr(s.x, s.y);
    g.fx.ring(q[0], q[1], GOLD, 60, 0.5); g.fx.burst(q[0], q[1], GOLD, 16, 160, 2.6, 0.5);
    g.fx.text(q[0], q[1] - 26, '-' + cost, PINK, 18);
    g.sfx('power');
    S.sel = p;
    afterChange(g);
  }
  function solved(g) {
    S.phase = 'solved'; S.pt = 0;
    var F = S.fig, nMove = S.pieces.filter(function (p) { return !p.pin && !p.spare; }).length;
    var left = Math.max(0, S.glowMax - S.used);
    var base = 20 * nMove + 10 * Math.min(S.stage, 6), tb = Math.ceil(left), star = S.starOn && S.used <= S.starT && !S.figHints;
    var pts = base + tb, cx = BOARD.x + BOARD.w / 2, cy = BOARD.y + BOARD.h / 2;
    if (star) { S.chain++; S.stars++; var sb = 12 * nMove * Math.min(4, S.chain); pts += sb; S.lastStar = { n: sb, chain: S.chain }; }
    else { S.chain = 0; S.lastStar = null; }
    if (F.spare.length) pts += 30;
    S.gain = pts; S.figs++;
    g.addScore(pts);
    S.pieces.forEach(function (p) { if (p.on) p.glow = 1.4; });
    g.fx.flash('#fff6d8', 0.22); g.fx.shake(4, 0.2);
    F.outline.forEach(function (sg, i) {
      if (i % 2) return;
      var a = toScr((sg[0] + sg[2]) / 2, (sg[1] + sg[3]) / 2);
      g.fx.burst(a[0], a[1], i % 4 ? GOLD : CYAN, 4, 150, 2.4, 0.6);
    });
    g.fx.text(cx, cy - 10, '+' + pts, GOLD, 30);
    if (star) g.fx.text(cx, cy + 26, S.chain > 1 ? 'STAR x' + Math.min(4, S.chain) : 'STAR!', GOLD, 20);
    g.sfx('win'); g.buzz(25);
    if (star) TA.tone({ f: 1568, d: 0.3, type: 'sine', v: 0.1, at: 0.32 });
    paintStats(g);
  }
  function timeout(g) {
    S.phase = 'fail'; S.pt = 0; S.chain = 0; S.hearts--; S.timeouts++;
    /* show the answer: every slot gets a shard of its kind */
    var used = {};
    S.fig.slots.forEach(function (s) {
      var p = S.pieces.filter(function (q) { return !used[q.id] && q.kind === s.kind && (q.pin ? q.x === s.x && q.y === s.y : true); }).sort(function (a, b) { return (slotOf(b) > -1 ? 1 : 0) - (slotOf(a) > -1 ? 1 : 0); })[0];
      if (!p) return;
      used[p.id] = 1; p.r = s.r; p.f = s.f; p.x = s.x; p.y = s.y; p.on = true; p.bad = 0;
    });
    S.pieces.forEach(function (p) { if (!used[p.id]) p.on = false; });
    g.fx.shake(8, 0.35); g.fx.flash('#3a1030', 0.35);
    g.sfx('hurt'); g.buzz(60);
    var cx = BOARD.x + BOARD.w / 2;
    g.fx.text(cx, BOARD.y + 40, S.hearts > 0 ? 'The glow faded' : 'Out of hearts', PINK, 22);
  }
  function nextFigure(g) {
    var st = S.stage;
    if (st <= 5) {
      S.idx++;
      if (S.idx >= PER_STAGE) {
        var bonus = 100 * st, healed = S.hearts < HEARTS;
        g.addScore(bonus);
        S.hearts = Math.min(HEARTS, S.hearts + 1);
        S.banner = { t: 'STAGE ' + st + ' CLEAR', s: '+' + bonus + (healed ? '  and a heart back' : '  stage bonus'), life: 2.4, c: STAGES[st].col };
        g.sfx('power');
        S.stage++; S.idx = 0;
      }
    } else if (st === GRAND) {
      S.beat = true;
      g.addScore(1000);
      S.banner = { t: 'YOU BUILT IT!', s: 'The Glass Castle stands. +1000', life: 3.4, c: GOLD, big: true };
      fireworks(g);
      S.stage = ENCORE; S.idx = 0; S.enc = 0;
      S.hearts = HEARTS;
    } else { S.enc++; S.idx = S.enc; }
    loadFigure(g, false);
  }
  function fireworks(g) {
    [0, 0.25, 0.5, 0.75, 1.0].forEach(function (d, i) {
      setTimeout(function () {
        if (!S) return;
        var x = 60 + Math.random() * 280, y = 100 + Math.random() * 200, c = [GOLD, CYAN, PINK, GREEN, VIOLET][i % 5];
        g.fx.burst(x, y, c, 30, 260, 3, 0.9); g.fx.ring(x, y, c, 80, 0.6);
        TA.tone({ f: TA.note(4 + i, 523), d: 0.25, type: 'triangle', v: 0.12 });
      }, d * 1000);
    });
    [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'square', v: 0.09, at: i * 0.11 }); });
    g.fx.flash('#fff2c4', 0.4); g.fx.shake(6, 0.4);
  }
  function endRun(g) {
    var where = S.stage <= 5 ? 'Stage ' + S.stage + ', figure ' + (S.idx + 1) : S.stage === GRAND ? 'the grand figure' : 'Encore ' + (S.enc + 1);
    g.over({
      title: S.beat ? 'Castle built!' : 'Glow out',
      message: S.beat ? 'You beat the journey and reached Encore ' + (S.enc + 1) + '.' : 'You reached ' + where + '.',
      stats: [['Shapes', S.figs], ['Stars', S.stars], ['Hints', S.hints]],
      delay: 700
    });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    animate(dt);
    if (S.banner) { S.banner.life -= dt; if (S.banner.life <= 0) S.banner = null; }
    if (S.tip) { S.tip.life -= dt; if (S.tip.life <= 0) S.tip = null; }
    if (!S.tip && S.tipQ.length && S.phase === 'play') S.tip = S.tipQ.shift();
    S.enterT = Math.min(1, S.enterT + dt / 0.45);
    if (S.phase === 'play') {
      if (S.banner && S.banner.big) return;
      if (S.intro > 0) { S.intro -= dt; return; }
      S.used += dt;
      var left = S.glowMax - S.used;
      if (left < 10 && Math.ceil(left) !== Math.ceil(left + dt)) { g.sfx('tick'); }
      if (left <= 0) timeout(g);
    } else if (S.phase === 'solved') {
      S.pt += dt;
      if (S.pt > 1.35) nextFigure(g);
    } else if (S.phase === 'fail') {
      S.pt += dt;
      if (S.pt > 1.7) { if (S.hearts <= 0) { S.phase = 'over'; endRun(g); } else nextFigure(g); }
    }
  }
  function animate(dt) {
    var k = 1 - Math.exp(-16 * dt), kd = 1 - Math.exp(-38 * dt);
    S.pieces.forEach(function (p) {
      var t = targetOf(p), kk = S.grab && S.grab.drag && S.grab.p === p ? kd : k;
      p.dx += (t.x - p.dx) * kk; p.dy += (t.y - p.dy) * kk; p.ds += (t.s - p.ds) * k;
      p.da *= Math.exp(-14 * dt); if (Math.abs(p.da) < 0.002) p.da = 0;
      p.sx += (1 - p.sx) * (1 - Math.exp(-14 * dt));
      if (p.glow > 0) p.glow = Math.max(0, p.glow - dt);
    });
    if (S.grab && S.grab.drag) {
      S.grab.lift += ((S.grab.touch ? LIFT : 0) - S.grab.lift) * (1 - Math.exp(-14 * dt));
      S.grab.px = S.grab.fx + S.grab.ox; S.grab.py = S.grab.fy + S.grab.oy - S.grab.lift;
    }
    S.shards.forEach(function (s) { s.a += s.s * dt; s.y -= s.vy * dt; if (s.y < -60) { s.y = H + 60; s.x = Math.random() * W; } });
  }

  /* ---------- input ---------- */
  function buttons() {
    var bw = 90, gap = 8, x0 = (W - (4 * bw + 3 * gap)) / 2;
    return [
      { id: 'ccw', x: x0, label: '⟲' }, { id: 'flip', x: x0 + bw + gap, label: 'FLIP' },
      { id: 'hint', x: x0 + 2 * (bw + gap), label: 'HINT' }, { id: 'cw', x: x0 + 3 * (bw + gap), label: '⟳' }
    ].map(function (b) { b.y = BTN_Y; b.w = bw; b.h = BTN_H; return b; });
  }
  function hitBtn(x, y) { var bs = buttons(); for (var i = 0; i < bs.length; i++) { var b = bs[i]; if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 4 && y <= b.y + b.h + 6) return b.id; } return null; }
  function hitPiece(x, y) {
    for (var i = S.pieces.length - 1; i >= 0; i--) {
      var p = S.pieces[i];
      if (!p.on) continue;
      var v = pVerts(p).map(function (q) { return toScr(q[0], q[1]); });
      if (pip(x, y, v) || edgeDist(x, y, v) < 11) return p;
    }
    if (y >= TRAY.y - 6) for (i = 0; i < S.pieces.length; i++) {
      p = S.pieces[i];
      if (p.on || p.tray < 0) continue;
      var t = traySlot(p.tray);
      if (x >= t.x && x <= t.x + t.w && y >= t.y - 6 && y <= t.y + t.h + 4) return p;
    }
    return null;
  }
  function button(g, id) {
    S.pressT = 0.15; S.pressId = id;
    if (id === 'hint') { hint(g); return; }
    if (!S.sel || S.sel.pin) { g.sfx('miss'); S.msg = { s: 'Pick a shard first', life: 1.2 }; return; }
    if (id === 'cw') turn(g, S.sel, 1);
    else if (id === 'ccw') turn(g, S.sel, -1);
    else if (id === 'flip') flip(g, S.sel);
  }
  function down(g, p, e) {
    if (S.phase !== 'play') return;
    if (S.intro > 0) { S.intro = 0; }
    var b = hitBtn(p.x, p.y);
    if (b) { button(g, b); return; }
    var pc = hitPiece(p.x, p.y);
    if (!pc) return;
    if (pc.pin) {
      var q = toScr(pc.x, pc.y);
      g.sfx('miss'); g.fx.ring(q[0], q[1], SILVER, 30, 0.3); S.msg = { s: 'Pinned shards stay put', life: 1.2 };
      return;
    }
    S.grab = { p: pc, sx: p.x, sy: p.y, fx: p.x, fy: p.y, drag: false, touch: (e && e.pointerType) === 'touch' || (e && e.pointerType) === 'pen', lift: 0, ox: 0, oy: 0, px: pc.dx, py: pc.dy };
    S.sel = pc;
  }
  function move(g, p) {
    var gr = S.grab;
    if (!gr || S.phase !== 'play') return;
    gr.fx = p.x; gr.fy = p.y;
    if (!gr.drag && Math.hypot(p.x - gr.sx, p.y - gr.sy) > 9) {
      gr.drag = true;
      var pc = gr.p;
      if (pc.on) { gr.ox = pc.dx - gr.sx; gr.oy = pc.dy - gr.sy; } else { gr.ox = 0; gr.oy = 0; }
      pc.on = false; bringTop(pc);
      g.sfx('pop', 3);
      markBad();
    }
  }
  function up(g, p, info) {
    var gr = S.grab;
    S.grab = null;
    if (!gr || S.phase !== 'play') return;
    var pc = gr.p;
    if (gr.drag) {
      var px = p.x + gr.ox, py = p.y + gr.oy - gr.lift;
      pc.dx = px; pc.dy = py;
      if (py > BOARD.y + BOARD.h + 6) { toTray(g, pc); return; }
      px = C(px, BOARD.x + 10, BOARD.x + BOARD.w - 10); py = C(py, BOARD.y + 8, BOARD.y + BOARD.h);
      var u = toUnit(px, py);
      settle(g, pc, u[0], u[1]);
      return;
    }
    /* a tap: turn; a quick second tap on a slant or wedge: mirror it instead
       (other shards look the same mirrored, so quick taps just keep turning) */
    var now = clock;
    if (CHIRAL[pc.kind] && S.lastTap && S.lastTap.p === pc && now - S.lastTap.t < 0.27) {
      S.lastTap = null;
      pc.r = (pc.r + 7) % 8; pc.da = 0;
      flip(g, pc);
      return;
    }
    S.lastTap = { p: pc, t: now };
    turn(g, pc, 1);
  }
  function pickables() { return S.pieces.filter(function (p) { return !p.pin; }); }
  function key(g, k, e) {
    if (k === 'Tab' && e && e.preventDefault) e.preventDefault();
    if (S.phase !== 'play') return;
    if (S.intro > 0) S.intro = 0;
    var list = pickables();
    if (k === 'Tab' || k === 'KeyN') { if (list.length) { var i = list.indexOf(S.sel); S.sel = list[(i + 1) % list.length]; g.sfx('blip'); } return; }
    if (k === 'KeyH') { hint(g); return; }
    var p = S.sel;
    if (!p || p.pin) return;
    if (k === 'KeyE' || k === 'KeyX' || k === 'KeyR') turn(g, p, 1);
    else if (k === 'KeyQ' || k === 'KeyZ') turn(g, p, -1);
    else if (k === 'KeyF') flip(g, p);
    else if (k === 'Backspace' || k === 'Delete') { if (p.on) toTray(g, p); }
    else if (k === 'Space' || k === 'Enter') {
      if (!p.on) { var c = toUnit(BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2); bringTop(p); settle(g, p, c[0], c[1]); }
      else settle(g, p, p.x, p.y);
    } else if (/^Arrow/.test(k)) {
      if (!p.on) { var c2 = toUnit(BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2); p.x = c2[0]; p.y = c2[1]; p.on = true; bringTop(p); }
      var st = 0.5;
      if (k === 'ArrowLeft') p.x -= st; else if (k === 'ArrowRight') p.x += st; else if (k === 'ArrowUp') p.y -= st; else p.y += st;
      g.sfx('tick');
      settle(g, p, p.x, p.y, true, 0.27, 0.3);
    }
  }

  /* ---------- drawing ---------- */
  function bg(ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(0.55, '#080A12'); gr.addColorStop(1, '#111522');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    var col = S ? STAGES[Math.min(S.stage, 7)].col : VIOLET;
    TA.glow(ctx, 200, 230, 260, col, 0.08);
    TA.glow(ctx, 60, 560, 160, VIOLET, 0.08);
    ctx.save();
    if (S) S.shards.forEach(function (s) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
      ctx.globalAlpha = 0.07; ctx.fillStyle = s.c; ctx.strokeStyle = s.c; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-s.r * 0.6, s.r * 0.5); ctx.lineTo(s.r * 0.7, s.r * 0.35); ctx.lineTo(-s.r * 0.1, -s.r * 0.7); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.14; ctx.stroke(); ctx.restore();
    });
    ctx.restore();
  }
  function drawBoard(g, ctx) {
    ctx.save();
    TA.rrect(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 18);
    ctx.fillStyle = 'rgba(14,17,30,0.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.clip();
    /* dot grid at whole units */
    ctx.fillStyle = 'rgba(120,140,220,0.16)';
    var x0 = Math.floor((BOARD.x - S.ox) / S.U), x1 = Math.ceil((BOARD.x + BOARD.w - S.ox) / S.U), y0 = Math.floor((BOARD.y - S.oy) / S.U), y1 = Math.ceil((BOARD.y + BOARD.h - S.oy) / S.U);
    for (var gx = x0; gx <= x1; gx++) for (var gy = y0; gy <= y1; gy++) { ctx.fillRect(S.ox + gx * S.U - 1, S.oy + gy * S.U - 1, 2, 2); }
    ctx.restore();
  }
  function drawSil(g, ctx) {
    var F = S.fig, e = TA.ease(S.enterT), pulse = 0.5 + 0.5 * Math.sin(clock * 2.4);
    var lit = S.phase === 'solved' ? Math.max(0, 1 - S.pt / 1.2) : 0;
    var col = S.phase === 'fail' ? PINK : STAGES[Math.min(S.stage, 7)].col;
    ctx.save();
    ctx.globalAlpha = e;
    /* opaque fill so the seams between solution shards never show */
    var fc = S.phase === 'solved' ? mix([34, 40, 78], [255, 214, 120], 0.25 + 0.55 * lit) : [34, 40, 78];
    ctx.fillStyle = 'rgb(' + fc.join(',') + ')';
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
    F.slots.forEach(function (s) {
      ctx.beginPath(); s.v.forEach(function (q, i) { var a = toScr(q[0], q[1]); if (i) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    /* glowing outline */
    ctx.lineCap = 'round';
    [[9, 0.08 + 0.05 * pulse], [4.5, 0.22], [2, 0.95]].forEach(function (L) {
      ctx.globalAlpha = e * L[1]; ctx.strokeStyle = L[0] < 3 ? (lit > 0 ? '#fff4d0' : col) : col; ctx.lineWidth = L[0];
      ctx.beginPath();
      F.outline.forEach(function (sg) { var a = toScr(sg[0], sg[1]), b = toScr(sg[2], sg[3]); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); });
      ctx.stroke();
    });
    /* travelling spark along the outline */
    if (F.outline.length) {
      var sg = F.outline[Math.floor(clock * 3) % F.outline.length], tt = (clock * 3) % 1, a = toScr(sg[0] + (sg[2] - sg[0]) * tt, sg[1] + (sg[3] - sg[1]) * tt);
      ctx.globalAlpha = 1; TA.glow(ctx, a[0], a[1], 10, '#ffffff', 0.5);
    }
    ctx.restore();
  }
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }
  function shardPath(ctx, p) {
    var sh = shape(p.kind, p.r, p.f), U = S.U * p.ds, c = Math.cos(p.da), s = Math.sin(p.da);
    ctx.beginPath();
    var out = [];
    sh.v.forEach(function (q, i) {
      var x = q[0] * p.sx, y = q[1], X = p.dx + (x * c - y * s) * U, Y = p.dy + (x * s + y * c) * U;
      out.push([X, Y]);
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    });
    ctx.closePath();
    return out;
  }
  function drawShard(g, ctx, p) {
    var col = p.pin ? SILVER : KIND[p.kind].col, lifted = S.grab && S.grab.drag && S.grab.p === p;
    ctx.save();
    if (lifted) {
      ctx.save(); ctx.translate(6, 10); ctx.globalAlpha = 0.35; shardPath(ctx, p); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    }
    var v = shardPath(ctx, p), cx = p.dx, cy = p.dy;
    var gr = ctx.createLinearGradient(cx - 30, cy - 30, cx + 30, cy + 30);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(10,12,24,0.9)');
    ctx.globalAlpha = p.pin ? 0.55 : 0.5; ctx.fillStyle = gr; ctx.fill();
    ctx.globalAlpha = 0.18; ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = 1; ctx.lineJoin = 'round';
    if (p.bad && p.on && !lifted) { ctx.setLineDash([5, 4]); ctx.strokeStyle = PINK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.setLineDash([]); }
    else { ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.stroke(); }
    /* inner shine on the first edge, and a glint */
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    var a = v[0], b = v[1], ix = (cx - a[0]) * 0.18, iy = (cy - a[1]) * 0.18, jx = (cx - b[0]) * 0.18, jy = (cy - b[1]) * 0.18;
    ctx.beginPath(); ctx.moveTo(a[0] + ix, a[1] + iy); ctx.lineTo(b[0] + jx, b[1] + jy); ctx.stroke();
    var gl = 0.5 + 0.5 * Math.sin(clock * 3 + p.id);
    ctx.globalAlpha = 0.25 + 0.35 * gl; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(a[0] + ix * 1.6, a[1] + iy * 1.6, 1.6 * p.ds + 0.6, 0, 6.283); ctx.fill();
    if (p.pin) {
      ctx.globalAlpha = 1; ctx.fillStyle = '#0b0e1c'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 6.283); ctx.fill();
      ctx.strokeStyle = SILVER; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = SILVER; ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, 6.283); ctx.fill();
    }
    if (p.glow > 0) { ctx.globalAlpha = Math.min(1, p.glow); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; shardPath(ctx, p); ctx.stroke(); }
    if (S.sel === p && S.phase === 'play' && !p.pin) {
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(clock * 6); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, shape(p.kind, p.r, p.f).R * S.U * p.ds + 7, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function drawTray(g, ctx) {
    ctx.save();
    TA.rrect(ctx, TRAY.x - 2, TRAY.y - 4, TRAY.w + 4, TRAY.h + 6, 16);
    var gr = ctx.createLinearGradient(0, TRAY.y, 0, TRAY.y + TRAY.h);
    gr.addColorStop(0, 'rgba(30,36,64,0.75)'); gr.addColorStop(1, 'rgba(17,21,34,0.8)');
    ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = 'rgba(77,141,255,0.22)'; ctx.lineWidth = 1.2; ctx.stroke();
    for (var i = 0; i < S.nTray; i++) {
      var t = traySlot(i);
      ctx.globalAlpha = 0.5; ctx.fillStyle = 'rgba(255,255,255,0.035)';
      TA.rrect(ctx, t.x + 4, t.y + 3, t.w - 8, t.h - 6, 10); ctx.fill();
    }
    ctx.restore();
  }
  function drawButtons(g, ctx) {
    buttons().forEach(function (b) {
      var pressed = S.pressId === b.id && S.pressT > 0, cost = b.id === 'hint';
      ctx.save();
      TA.rrect(ctx, b.x, b.y + (pressed ? 2 : 0), b.w, b.h, 12);
      ctx.fillStyle = cost ? 'rgba(255,209,102,0.12)' : 'rgba(139,92,246,0.14)'; ctx.fill();
      ctx.strokeStyle = cost ? 'rgba(255,209,102,0.55)' : 'rgba(139,92,246,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      var cy = b.y + b.h / 2 + (pressed ? 2 : 0);
      if (cost) {
        TA.text(ctx, 'HINT', b.x + b.w / 2, cy - 7, 14, GOLD, 'center', '800');
        TA.text(ctx, '-' + hintCost() + ' pts', b.x + b.w / 2, cy + 10, 10.5, 'rgba(255,209,102,0.8)', 'center', '700');
      } else if (b.id === 'flip') {
        TA.text(ctx, '⇋ FLIP', b.x + b.w / 2, cy, 15, '#e9e4ff', 'center', '800');
      } else {
        arrowIcon(ctx, b.x + b.w / 2, cy, b.id === 'cw' ? 1 : -1);
      }
      ctx.restore();
    });
  }
  function arrowIcon(ctx, x, y, dir) {
    ctx.save(); ctx.strokeStyle = '#e9e4ff'; ctx.fillStyle = '#e9e4ff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    var r = 10, a0 = -PI / 2 + dir * 0.45, a1 = a0 + dir * PI * 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, a0, a1, dir < 0); ctx.stroke();
    var ex = x + Math.cos(a1) * r, ey = y + Math.sin(a1) * r, tx = -Math.sin(a1) * dir, ty = Math.cos(a1) * dir, nx = Math.cos(a1), ny = Math.sin(a1);
    ctx.beginPath(); ctx.moveTo(ex + tx * 7, ey + ty * 7); ctx.lineTo(ex + nx * 5.5, ey + ny * 5.5); ctx.lineTo(ex - nx * 5.5, ey - ny * 5.5); ctx.closePath(); ctx.fill();
    TA.text(ctx, '45°', x + (dir > 0 ? 25 : -25), y + 1, 10, 'rgba(233,228,255,0.6)', 'center', '700');
    ctx.restore();
  }
  function heart(ctx, x, y, s, on) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-12, -2, -6, -11, 0, -4); ctx.bezierCurveTo(6, -11, 12, -2, 0, 6); ctx.closePath();
    ctx.fillStyle = on ? PINK : 'rgba(244,114,182,0.12)'; ctx.fill();
    ctx.strokeStyle = on ? '#ffd0e8' : 'rgba(244,114,182,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  function coachUp() { try { return !!document.querySelector('.ta-coach:not(.is-out)'); } catch (e) { return false; } }
  function drawHud(g, ctx) {
    var st = S.stage, col = STAGES[Math.min(st, 7)].col;
    var hideText = coachUp();
    if (!hideText) {
      var label = st <= 5 ? 'STAGE ' + st + ' · ' + STAGES[st].name.toUpperCase() : st === GRAND ? 'GRAND FIGURE' : 'ENCORE ' + (S.enc + 1);
      TA.text(ctx, label, 16, 20, 12.5, col, 'left', '800');
      TA.text(ctx, S.fig.name, 16, 38, 15, '#f3f1ff', 'left', '800');
      /* stage progress pips */
      if (st <= 5) for (var i = 0; i < PER_STAGE; i++) {
        ctx.beginPath(); ctx.arc(250 + i * 13, 20, 4, 0, 6.283);
        ctx.fillStyle = i < S.idx ? col : i === S.idx ? '#ffffff' : 'rgba(255,255,255,0.15)'; ctx.fill();
      }
    }
    for (var hI = 0; hI < HEARTS; hI++) heart(ctx, 336 + hI * 22, 21, 0.95, hI < S.hearts);
    /* glow bar */
    var bx = 152, bw = 232, by = 35, bh = 9, left = C(1 - S.used / S.glowMax, 0, 1);
    TA.rrect(ctx, bx, by, bw, bh, 5); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    var low = S.glowMax - S.used < 10 && S.phase === 'play';
    var bc = low ? (Math.sin(clock * 12) > 0 ? PINK : '#ff9fcf') : col;
    if (left > 0) { TA.rrect(ctx, bx, by, Math.max(6, bw * left), bh, 5); ctx.fillStyle = bc; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1; TA.glow(ctx, bx + bw * left, by + bh / 2, 14, bc, 0.5); }
    if (S.starOn) {
      var sx = bx + bw * (1 - S.starT / S.glowMax), gone = S.used > S.starT || S.figHints > 0;
      star(ctx, sx, by + bh / 2, 7.5, gone ? 'rgba(255,209,102,0.25)' : GOLD);
    }
  }
  function star(ctx, x, y, r, c) {
    ctx.save(); ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  }
  function drawBand(g, ctx) {
    var y = BAND_Y;
    if (S.tip) {
      var a = C(Math.min(S.tip.life / 0.3, (4.2 - S.tip.life) / 0.25), 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      TA.rrect(ctx, 10, y - 17, W - 20, 34, 12); ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.font = '800 10.5px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw = ctx.measureText(S.tip.t).width + 14;
      TA.rrect(ctx, 18, y - 10, tw, 20, 7); ctx.fillStyle = GOLD; ctx.fill();
      TA.text(ctx, S.tip.t, 18 + tw / 2, y + 0.5, 10.5, '#141018', 'center', '800');
      fitText(ctx, S.tip.s, 26 + tw, y + 0.5, W - 40 - tw, 13, '#f3f1ff');
      ctx.restore();
    } else if (S.msg) {
      TA.text(ctx, S.msg.s, W / 2, y, 13.5, '#ffb3d9', 'center', '700');
    } else {
      var F = S.fig, n = S.pieces.filter(function (p) { return !p.pin; }).length;
      TA.text(ctx, n + ' shards' + (F.spare.length ? ' · 1 spare' : '') + (S.starOn ? ' · star at ' + Math.round(S.starT) + 's' : ''), W / 2, y, 12, 'rgba(220,220,255,0.55)', 'center', '700');
    }
  }
  function fitText(ctx, s, x, y, maxW, size, col) {
    var sz = size;
    ctx.font = '700 ' + sz + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    while (ctx.measureText(s).width > maxW && sz > 9) { sz -= 0.5; ctx.font = '700 ' + sz + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function draw(g, ctx) {
    bg(ctx);
    if (!S) return;
    drawBoard(g, ctx);
    drawSil(g, ctx);
    drawTray(g, ctx);
    var lifted = null;
    S.pieces.forEach(function (p) { if (S.grab && S.grab.drag && S.grab.p === p) lifted = p; else drawShard(g, ctx, p); });
    if (lifted) drawShard(g, ctx, lifted);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawHud(g, ctx);
    drawBand(g, ctx);
    drawButtons(g, ctx);
    if (S.pressT > 0) S.pressT -= 1 / 60;
    if (S.msg) { S.msg.life -= 1 / 60; if (S.msg.life <= 0) S.msg = null; }
    var cx = W / 2, cy = BOARD.y + BOARD.h / 2;
    if (S.intro > 0 && S.phase === 'play' && !(S.banner && S.banner.big)) {
      var a = C(Math.min(S.intro / 0.3, 1), 0, 1), st = S.stage, col = STAGES[Math.min(st, 7)].col;
      ctx.save(); ctx.globalAlpha = a;
      TA.rrect(ctx, 40, cy - 52, W - 80, 104, 18); ctx.fillStyle = 'rgba(8,10,18,0.88)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, st <= 5 ? 'STAGE ' + st : st === GRAND ? 'FINAL' : 'ENCORE', cx, cy - 26, 13, col, 'center', '800');
      TA.text(ctx, STAGES[Math.min(st, 7)].name, cx, cy + 2, 26, '#ffffff', 'center', '800');
      TA.text(ctx, st <= 5 ? 'Build ' + PER_STAGE + ' shapes' : st === GRAND ? 'One last shape' : 'How far can you go?', cx, cy + 30, 13, 'rgba(230,230,255,0.75)', 'center', '700');
      ctx.restore();
    }
    if (S.banner) {
      var b = S.banner, al = C(Math.min(b.life / 0.4, 1), 0, 1), by = b.big ? cy : BOARD.y + 70;
      ctx.save(); ctx.globalAlpha = al;
      TA.rrect(ctx, 30, by - 36, W - 60, 72, 16); ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fill(); ctx.strokeStyle = b.c; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, b.t, cx, by - 10, b.big ? 26 : 22, b.c, 'center', '800');
      TA.text(ctx, b.s, cx, by + 16, 13, '#f3f1ff', 'center', '700');
      ctx.restore();
    }
  }

  TA.run({
    slug: 'tangram-fit', width: W, height: H, maxScale: 1.25,
    waitAt: 0.58,
    waitForInput: true,
    coach: 'Drag shards into the glowing shape. Tap a shard to turn it.',
    modes: [
      { id: 'endless', label: 'Journey', hint: 'Five stages of five shapes, the grand figure, then endless Encore shapes.' },
      { id: 'daily', label: "Today's run", hint: 'The same shapes and shards for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) { animate(dt); S.enterT = Math.min(1, S.enterT + dt / 0.45); } },
    down: down, move: move, up: up, key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__shard = function () { return S; };
    window.__shardLib = { LIB: LIB, TWINS: TWINS, shape: shape, vertsAt: vertsAt, figFromDef: figFromDef, twinFig: twinFig, genFig: genFig, covered: covered, slotOf: slotOf, toScr: toScr, snap: snap, traySlot: traySlot, buttons: buttons, pip: pip, LIFT: LIFT, BOARD: BOARD, TRAY: TRAY,
      jump: function (st, idx) { S.stage = st; S.idx = st === ENCORE ? 0 : idx; S.enc = st === ENCORE ? idx : 0; loadFigure(TA.current, true); } };
  }
})();
