/* Cave Glider — one-touch flight down a glowing cave.
   Hold to rise, let go to fall. The cave is eight named zones of 500 m, each
   a step harder and each bringing one new thing (spikes, crystal gates, bats,
   narrows). Reach 4000 m to clear the cave, then fly on into the endless
   Beyond. Shields save you from a crash by carrying you back to the safe line.
   The cave is carved around a "ghost" pilot that flies with exactly the
   player's physics, so a passable line always exists. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 480, H = 640, PX = 120;          // world size; the glider sits at screen x = PX
  var DX = 6;                               // cave wall sample spacing (px)
  var STEP = 1 / 120;                       // fixed physics step
  var HOVER_T = 1.4;                        // the glider hovers this long at the start unless you press
  var R = 8;                                // glider hit radius
  var GRAV = 980, LIFT = 1080, VUP = 300, VDOWN = 345;   // a little floaty: forgiving for a thumb
  var NEAR = 15, NEAR_OUT = 19;             // close-call clearance (px beyond the hit radius)
  var COMBO_T = 2.8, MAX_MULT = 10;
  var CARVE = R + 10;                       // the ghost line keeps at least this much room from every wall
  var HUG = R + 12;                         // gem lines run this close to a wall
  var GT = 7;                               // half thickness of a crystal gate
  var BR = 10;                              // bat hit radius
  var M = 10;                               // pixels per metre
  var ZONE_M = 500, FINAL = 8;              // 8 zones; reaching 4000 m clears the cave
  var START_SHIELD = 2, MAX_SHIELD = 3, RESCUE_T = 0.9;
  var cl = TA.clamp, lerp = TA.lerp;

  /* ---------- zones: each one a readable step up, with one new thing ---------- */
  var ZONES = [
    { name: 'Glow Caves', speed: 190, gap: 285, pad: 40, bold: 0.05, spike: 0, gate: 0, bat: 0, narrow: 0, intro: null, mote: 0,
      edge: [94, 242, 255], rock: [14, 26, 60], gem: [255, 226, 122], crys: [255, 92, 214], bg: [5, 9, 26] },
    { name: 'Amethyst Hollow', speed: 212, gap: 245, pad: 32, bold: 0.22, spike: 1, gate: 0, bat: 0, narrow: 0, intro: 'spike', mote: 0,
      edge: [196, 124, 255], rock: [32, 16, 60], gem: [125, 249, 255], crys: [255, 214, 102], bg: [10, 5, 26] },
    { name: 'Ember Deep', speed: 230, gap: 224, pad: 26, bold: 0.36, spike: 1, gate: 1, bat: 0, narrow: 0, intro: 'gate', mote: -28,
      edge: [255, 154, 64], rock: [54, 20, 14], gem: [125, 249, 255], crys: [255, 90, 120], bg: [18, 6, 8] },
    { name: 'Moss Grotto', speed: 246, gap: 208, pad: 22, bold: 0.47, spike: 1, gate: 1, bat: 1, narrow: 0, intro: 'bat', mote: 0,
      edge: [104, 255, 170], rock: [10, 44, 34], gem: [255, 132, 210], crys: [255, 226, 122], bg: [3, 16, 14] },
    { name: 'Coral Vault', speed: 260, gap: 194, pad: 19, bold: 0.57, spike: 1, gate: 1, bat: 1, narrow: 1, intro: 'narrow', mote: 0,
      edge: [255, 106, 146], rock: [52, 14, 34], gem: [255, 236, 140], crys: [120, 230, 255], bg: [18, 4, 14] },
    { name: 'Frost Rift', speed: 274, gap: 181, pad: 17, bold: 0.67, spike: 1, gate: 1, bat: 1, narrow: 1, intro: null, mote: 34,
      edge: [160, 216, 255], rock: [20, 34, 64], gem: [255, 178, 92], crys: [255, 104, 220], bg: [6, 10, 24] },
    { name: 'Sun Vein', speed: 288, gap: 170, pad: 15, bold: 0.77, spike: 1, gate: 1, bat: 1, narrow: 1, intro: null, mote: -18,
      edge: [255, 222, 96], rock: [48, 36, 10], gem: [196, 132, 255], crys: [110, 240, 255], bg: [16, 12, 3] },
    { name: 'Void Heart', speed: 302, gap: 160, pad: 14, bold: 0.87, spike: 1, gate: 1, bat: 1, narrow: 1, intro: null, mote: 0,
      edge: [255, 78, 92], rock: [44, 8, 16], gem: [140, 255, 214], crys: [255, 214, 102], bg: [12, 2, 6] }
  ];
  var BEYOND = [];
  /* zone k (0-based). Past the Heart the cave keeps stepping up slowly, and cycles colours. */
  function zoneOf(k) {
    if (k < FINAL) return ZONES[k];
    var z = BEYOND[k];
    if (!z) {
      var j = k - FINAL + 1, b = ZONES[FINAL - 1], c = ZONES[k % FINAL];
      z = BEYOND[k] = { name: 'The Beyond ' + j, speed: Math.min(380, b.speed + 10 * j), gap: Math.max(112, b.gap - 8 * j), pad: 12,
        bold: Math.min(1, b.bold + 0.05 * j), spike: 1, gate: 1, bat: 1, narrow: 1, intro: null, mote: c.mote,
        edge: c.edge, rock: c.rock, gem: c.gem, crys: c.crys, bg: c.bg };
    }
    return z;
  }
  function zoneIdx(d) { return Math.max(0, Math.floor(d / M / ZONE_M)); }
  /* zone values blend over the first 50 m of a zone, so a step up is felt but never a jolt */
  function zval(d, key) {
    var m = d / M, k = zoneIdx(d), u = (m - k * ZONE_M) / 50;
    var v = zoneOf(k)[key];
    if (k === 0 || u >= 1) return v;
    u = u * u * (3 - 2 * u);
    return zoneOf(k - 1)[key] + (v - zoneOf(k - 1)[key]) * u;
  }
  function speedAt(d) { return zval(d, 'speed'); }
  function boldAt(d) { return zval(d, 'bold'); }
  function gapAt(d) { return zval(d, 'gap'); }
  function padAt(d) { return zval(d, 'pad'); }
  function batY(b, d) { return b.y0 + b.A * Math.sin(b.k * (d - b.x) + b.ph); }

  /* The one physics step, shared by the player, the ghost and the tests. */
  function phys(p, hold) {
    p.t += STEP;
    p.d += speedAt(p.d) * STEP;
    if (p.hover) {
      if (hold || p.t >= HOVER_T) p.hover = false;
      else { p.vy = 0; return; }
    }
    p.vy += (hold ? -LIFT : GRAV) * STEP;
    if (p.vy < -VUP) p.vy = -VUP;
    if (p.vy > VDOWN) p.vy = VDOWN;
    p.y += p.vy * STEP;
  }

  /* ---------- geometry helpers ---------- */
  function segD2(px, py, ax, ay, bx, by, o) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var x = ax + dx * t, y = ay + dy * t, ex = px - x, ey = py - y, d2 = ex * ex + ey * ey;
    if (d2 < o.d2) { o.d2 = d2; o.x = x; o.y = y; }
    return d2;
  }
  function pip(pts, x, y) {
    var ins = false;
    for (var i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      var xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function rectHit(px, py, x0, y0, x1, y1, o) {
    if (y1 <= y0) return false;
    var x = cl(px, x0, x1), y = cl(py, y0, y1), dx = px - x, dy = py - y, d2 = dx * dx + dy * dy;
    if (d2 < o.d2) { o.d2 = d2; o.x = x; o.y = y; }
    return px > x0 && px < x1 && py > y0 && py < y1;
  }
  function gateC(gt, d) { return gt.c0 + gt.s * gt.A * (Math.cos(gt.ph) - Math.cos(gt.k * (d - gt.x) + gt.ph)); }
  function hash(n) { var s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }

  /* ---------- the cave generator ---------- */
  function Cave(rng, opts) {
    opts = opts || {};
    this.rng = rng; this.keep = !!opts.keep; this.tapeOn = !!opts.tape;
    this.top = []; this.bot = []; this.gy = []; this.gv = []; this.base = 0; this.n = 0;
    this.pillars = []; this.gates = []; this.gems = []; this.bats = []; this.narrows = [];
    this.gh = { d: 0, y: H / 2, vy: 0, hover: true, t: 0 };
    this.tape = []; this.steps = 0;
    this.hold = false; this.lock = 0; this.ty = H / 2; this.seg = 820;
    this.f = 0.5; this.fT = 0.5; this.fSeg = 700; this.gm = 1; this.gmT = 1; this.gmSeg = 900;
    // the first gem line comes early, so the first small win is a few seconds in
    this.hug = 0; this.hugAge = 0; this.hugSide = -1; this.hugCool = 640; this.hugLine = null;
    this.nar = 0; this.narCool = 0; this.nf = 1; this.narLine = null; this.narObj = null;
    this.nextFeat = 2600 + rng() * 500;
    this.ph = [rng() * 100, rng() * 100, rng() * 100, rng() * 100];
    this.introDone = {}; this.orbDone = {};
  }
  Cave.prototype.at = function (arr, x) {
    var i = Math.floor(x / DX), k = x / DX - i, a = i - this.base;
    if (a < 0) a = 0, k = 0;
    if (a + 1 >= arr.length) return arr[arr.length - 1];
    return arr[a] + (arr[a + 1] - arr[a]) * k;
  };
  Cave.prototype.ensure = function (x) { while (this.n * DX <= x) this.stepGhost(); };
  Cave.prototype.stepGhost = function () {
    var gh = this.gh, pd = gh.d, py = gh.y, pv = gh.vy;
    if (this.lock > 0) this.lock -= STEP;
    else if (!gh.hover) {
      // time-optimal switching toward the target, with human-length presses (0.1 s minimum)
      var a = gh.vy < 0 ? GRAV : LIFT, stopY = gh.y + gh.vy * Math.abs(gh.vy) / (2 * a);
      var want = stopY > this.ty, vcap = lerp(150, VUP, boldAt(gh.d));
      // early on the ghost flies gently, so the cave bends gently; it gets bolder zone by zone
      if (want && gh.vy < -vcap) want = false;
      else if (!want && gh.vy > vcap) want = true;
      if (want !== this.hold) { this.hold = want; this.lock = 0.1; }
    }
    if (this.tapeOn) this.tape.push(this.hold ? 1 : 0);
    this.steps++;
    phys(gh, this.hold);
    while (this.n * DX <= gh.d) {
      var x = this.n * DX, k = (x - pd) / ((gh.d - pd) || 1);
      this.emit(py + (gh.y - py) * k, pv + (gh.vy - pv) * k);
    }
  };
  Cave.prototype.newTarget = function (G, d) {
    var rng = this.rng, bold = boldAt(d), f = this.f;
    var lo = 58 + f * G, hi = H - 58 - (1 - f) * G;
    if (lo > hi) lo = hi = H / 2;
    var amp = lerp(100, 330, bold), t = this.ty + rng.range(-amp, amp);
    if (rng() < 0.15 + 0.35 * bold) t = rng() < 0.5 ? lo : hi;   // a full swoop to one edge
    this.ty = cl(t, lo, hi);
    this.seg = rng.range(210, 520) * lerp(1.1, 0.55, bold);
  };
  Cave.prototype.emit = function (y, vy) {
    var rng = this.rng, i = this.n, x = i * DX, b = this.base;
    var k = zoneIdx(x), z = zoneOf(k), bold = boldAt(x), into = x - k * ZONE_M * M;
    var pad = padAt(x);
    if ((this.gmSeg -= DX) <= 0) { this.gmT = rng.range(0.86, 1.16); this.gmSeg = rng.range(300, 760); }
    this.gm += (this.gmT - this.gm) * 0.02;
    // narrows: from Coral Vault on, the cave pinches to a tight tube for a stretch
    if (this.nar > 0) {
      this.nar -= DX;
      if (this.nar <= 0) this.narLine = null;
    } else if (z.narrow && this.hug <= 0 && into > 700 && into < ZONE_M * M - 900 && (this.narCool -= DX) <= 0) {
      var len = rng.range(300, 460);
      this.nar = len;
      this.narCool = rng.range(1300, 2100) * lerp(1, 0.75, bold);
      this.narLine = { n: 0, got: 0, miss: false, done: false };
      this.narObj = { x0: x, x1: x + len + 160, intro: !this.introDone.narrow };
      this.introDone.narrow = true;
      this.narrows.push(this.narObj);
    }
    this.nf += ((this.nar > 0 ? Math.max(0.58, 84 / gapAt(x)) : 1) - this.nf) * 0.06;
    var G = gapAt(x) * this.gm * this.nf;
    if ((this.seg -= DX) <= 0) this.newTarget(G, x);
    // gem lines: the ghost hugs one wall for a stretch and leaves gems on its line
    if (this.hug > 0) {
      this.hug -= DX; this.hugAge += DX;
      if (this.hug <= 0) this.hugLine = null;
    } else if (this.nar <= 0 && this.nf > 0.95 && (this.hugCool -= DX) <= 0) {
      this.hug = rng.range(240, 430); this.hugAge = 0;
      this.hugSide = y < H / 2 ? (rng() < 0.7 ? -1 : 1) : (rng() < 0.7 ? 1 : -1);
      this.hugCool = rng.range(650, 1300) * lerp(1, 0.7, bold);
      this.hugLine = { n: 0, got: 0, miss: false, done: false };
    }
    // in the first zone gem lines keep a friendly distance from the rock
    var hugOff = k === 0 ? HUG + 22 : HUG;
    var fMin = (R + pad) / G, fHug = Math.min(0.5, hugOff / G), fT;
    if (this.hug > 0) fT = this.hugSide < 0 ? fHug : 1 - fHug;
    else if (this.nar > 0) fT = 0.5;
    else {
      if ((this.fSeg -= DX) <= 0) { this.fT = rng.range(0.25, 0.75); this.fSeg = rng.range(200, 600); }
      fT = cl(this.fT, fMin, 1 - fMin);
    }
    this.f = cl(this.f + (fT - this.f) * 0.05, Math.min(0.5, HUG / G), 1 - Math.min(0.5, HUG / G));
    var f = this.f, p = this.ph;
    var rt = 12 * (0.5 + 0.5 * Math.sin(i * 0.19 + p[0])) * (0.5 + 0.5 * Math.sin(i * 0.047 + p[1])) + rng() * 2.6;
    var rb = 12 * (0.5 + 0.5 * Math.sin(i * 0.23 + p[2])) * (0.5 + 0.5 * Math.sin(i * 0.053 + p[3])) + rng() * 2.6;
    var top = y - f * G - rt, bot = y + (1 - f) * G + rb;
    if (top < 12) top = Math.min(12 + rt * 0.6, y - CARVE - 4) - (12 - Math.max(top, 0)) * 0.15;
    if (bot > H - 12) bot = Math.max(H - 12 - rb * 0.6, y + CARVE + 4) + (Math.min(bot, H) - (H - 12)) * 0.15;
    // carve a circle of radius CARVE around every ghost sample, both directions
    var K = Math.ceil(CARVE / DX);
    for (var j = Math.max(b, i - K); j < i; j++) {
      var dx = (i - j) * DX; if (dx >= CARVE) continue;
      var h = Math.sqrt(CARVE * CARVE - dx * dx), a = j - b;
      if (top > this.gy[a] - h) top = this.gy[a] - h;
      if (bot < this.gy[a] + h) bot = this.gy[a] + h;
      if (this.top[a] > y - h) this.top[a] = y - h;
      if (this.bot[a] < y + h) this.bot[a] = y + h;
    }
    if (top > y - CARVE) top = y - CARVE;
    if (bot < y + CARVE) bot = y + CARVE;
    this.top.push(top); this.bot.push(bot); this.gy.push(y); this.gv.push(vy || 0);
    this.n++;
    if (this.hugLine && this.hugAge > 90 && this.hug > 30 && i % 6 === 0) {
      this.gems.push({ x: x, y: y, line: this.hugLine, got: false, miss: false, ph: hash(i) * 6, kind: 'gem' });
      this.hugLine.n++;
    }
    // gold gems run down the middle of a narrow, once it has pinched in
    if (this.narLine && this.nf < 0.7 && this.nar > 40 && i % 7 === 0) {
      this.gems.push({ x: x, y: y, line: this.narLine, got: false, miss: false, ph: hash(i) * 6, kind: 'gold' });
      this.narLine.n++;
    }
    if (x > this.nextFeat + 320) this.feature(this.nextFeat);
  };
  Cave.prototype.ghostRange = function (x0, x1) {
    var r = { min: 1e9, max: -1e9, pts: [] };
    for (var i = Math.floor(x0 / DX); i <= Math.ceil(x1 / DX); i++) {
      var a = i - this.base; if (a < 0 || a >= this.gy.length) continue;
      var v = this.gy[a]; if (v < r.min) r.min = v; if (v > r.max) r.max = v;
      r.pts.push(i * DX, v);
    }
    return r;
  };
  Cave.prototype.inNarrow = function (x0, x1) {
    for (var i = this.narrows.length - 1; i >= 0; i--) { var n = this.narrows[i]; if (x1 > n.x0 - 120 && x0 < n.x1) return true; }
    return false;
  };
  Cave.prototype.feature = function (x0) {
    var rng = this.rng, k = zoneIdx(x0), z = zoneOf(k), bold = boldAt(x0), into = x0 - k * ZONE_M * M;
    this.nextFeat = x0 + rng.range(380, 680) * lerp(1.3, 0.62, bold);
    if (!z.spike) return;                    // the first zone has no hazards: just learn to fly
    if (into < 900) return;                  // a calm stretch while the zone's banner shows
    if (this.inNarrow(x0 - 60, x0 + 140)) return;
    var made = null, want = z.intro && z.intro !== 'narrow' && !this.introDone[z.intro] ? z.intro : null;
    // a zone's new thing comes first, alone and in a gentle form
    if (want === 'spike') made = this.makePillar(x0, true);
    else if (want === 'gate') made = this.makeGate(x0, true);
    else if (want === 'bat') made = this.makeBat(x0, true);
    if (made) { this.introDone[want] = true; made.intro = want; }
    else {
      var r = rng();
      if (z.bat && r < 0.26) made = this.makeBat(x0);
      else if (z.gate && r < 0.6) made = this.makeGate(x0);
      if (!made && rng() < lerp(0.7, 0.92, bold)) made = this.makePillar(x0);
    }
    // a shield orb in every other zone, on the risky line past a hazard (none in the Beyond)
    if (made && k % 2 === 1 && k < FINAL && !this.orbDone[k] && into > 1800) {
      this.orbDone[k] = true;
      if (made.gem) made.gem.kind = 'orb';
      else {
        var ox = made.tx || made.x;
        this.gems.push({ x: ox, y: this.at(this.gy, ox), line: { n: 1, got: 0, miss: false, done: false }, got: false, miss: false, ph: rng() * 6, kind: 'orb' });
      }
    }
  };
  Cave.prototype.minDist = function (pts, test) {
    var o = { d2: 1e12, x: 0, y: 0 }, best = 1e9;
    for (var i = 0; i < pts.length; i += 2) { var v = test(pts[i], pts[i + 1], o); if (v < best) best = v; }
    return best;
  };
  Cave.prototype.makePillar = function (x0, gentle) {
    var rng = this.rng, m = x0 / M, w = rng.range(34, 64), xe = x0 + w;
    var gr = this.ghostRange(x0 - CARVE - 6, xe + CARVE + 6);
    var topMax = -1e9, botMin = 1e9;
    for (var x = x0; x <= xe; x += DX) { topMax = Math.max(topMax, this.at(this.top, x)); botMin = Math.min(botMin, this.at(this.bot, x)); }
    var padP = gentle ? 34 : lerp(28, 12, boldAt(x0));
    var side = (gr.min - topMax) > (botMin - gr.max) ? -1 : 1;
    if (!gentle && rng() < 0.22) side = -side;
    var tip = side < 0 ? gr.min - (R + padP) : gr.max + (R + padP);
    if (rng() < 0.3) tip += side * rng.range(0, 16);               // not every spike reaches all the way
    // leave a fair squeeze between the tip and the far wall: roomy early, tighter deeper down
    var squeeze = gentle ? 150 : lerp(115, 62, boldAt(x0));
    tip = side < 0 ? Math.min(tip, botMin - squeeze) : Math.max(tip, topMax + squeeze);
    var tx = x0 + w * rng.range(0.38, 0.62), j1 = rng.range(-4, 4), j2 = rng.range(-4, 4);
    var wl = this.at(side < 0 ? this.top : this.bot, x0), wr = this.at(side < 0 ? this.top : this.bot, xe);
    var pl = null;
    for (var tries = 0; tries < 14; tries++) {
      var protr = side < 0 ? tip - topMax : botMin - tip;
      if (protr < 20) return null;
      var e = side < 0 ? -1 : 1, far = side < 0 ? -60 : H + 60;
      var pts = [x0, wl + e * 14, x0 + w * 0.2, lerp(wl, tip, 0.45) + j1, tx, tip, xe - w * 0.2, lerp(wr, tip, 0.5) + j2, xe, wr + e * 14, xe, far, x0, far];
      var cand = { x0: x0, x1: xe, side: side, pts: pts, tip: tip, tx: tx, protr: protr };
      var md = this.minDist(gr.pts, function (px, py, o) {
        if (pip(pts, px, py)) return -1;
        o.d2 = 1e12;
        for (var q = 0; q < pts.length; q += 2) { var r = (q + 2) % pts.length; segD2(px, py, pts[q], pts[q + 1], pts[r], pts[r + 1], o); }
        return Math.sqrt(o.d2);
      });
      if (md >= R + 9) { pl = cand; break; }
      tip -= side * 4;
    }
    if (!pl) return null;
    this.pillars.push(pl);
    if (pl.protr > 36 && rng() < 0.65) {
      var line = { n: 1, got: 0, miss: false, done: false };
      pl.gem = { x: tx, y: this.at(this.gy, tx), line: line, got: false, miss: false, ph: rng() * 6, kind: 'gem' };
      this.gems.push(pl.gem);
    }
    return pl;
  };
  Cave.prototype.makeGate = function (gx, gentle) {
    var rng = this.rng, bold = boldAt(gx);
    var half = R + (gentle ? 40 : lerp(32, 22, bold));
    var c0 = this.at(this.gy, gx), tp = -1e9, bt = 1e9;
    for (var x = gx - GT; x <= gx + GT; x += 2) { tp = Math.max(tp, this.at(this.top, x)); bt = Math.min(bt, this.at(this.bot, x)); }
    var up = c0 - half - tp, dn = bt - c0 - half;
    if (up < -4 || dn < -4) return null;
    var s = dn > up ? 1 : -1, roomS = s > 0 ? dn : up, roomO = s > 0 ? up : dn;
    var ph = gentle ? 0.1 : rng.range(0, lerp(0.25, 1.25, bold));
    var A = gentle ? 46 : rng.range(40, 100);
    A = Math.min(A, (roomS + 10) / (Math.cos(ph) + 1), (roomO + 10) / Math.max(0.05, 1 - Math.cos(ph)));
    var gt = { x: gx, c0: c0, A: A, s: s, ph: ph, k: Math.PI * 2 / rng.range(380, 640), half: half, passed: false };
    var gr = this.ghostRange(gx - GT - CARVE - 6, gx + GT + CARVE + 6);
    for (var tries = 0; tries < 8; tries++) {
      if (gt.A < 22) return null;
      var md = this.minDist(gr.pts, function (px, py, o) {
        o.d2 = 1e12;
        var c = gateC(gt, px);
        if (rectHit(px, py, gt.x - GT, -400, gt.x + GT, c - gt.half, o) || rectHit(px, py, gt.x - GT, c + gt.half, gt.x + GT, H + 400, o)) return -1;
        return Math.sqrt(o.d2);
      });
      if (md >= R + 7) break;
      gt.A *= 0.75;
      if (tries === 7) return null;
    }
    this.gates.push(gt);
    var line = { n: 1, got: 0, miss: false, done: false };
    gt.gem = { x: gx, y: c0, gate: gt, line: line, got: false, miss: false, ph: rng() * 6, kind: 'gem' };
    this.gems.push(gt.gem);
    return gt;
  };
  /* Bats hang in the air and bob up and down as you approach. Their height is a function of
     your distance (like the gates), so it is checked against the ghost line: the safe line
     never meets a bat. */
  Cave.prototype.makeBat = function (bx, gentle) {
    var rng = this.rng, bold = boldAt(bx);
    var gyx = this.at(this.gy, bx), tp = -1e9, bt = 1e9;
    for (var x = bx - BR - 4; x <= bx + BR + 4; x += 2) { tp = Math.max(tp, this.at(this.top, x)); bt = Math.min(bt, this.at(this.bot, x)); }
    var A = gentle ? 12 : rng.range(16, 44) * lerp(0.6, 1, bold);
    var kk = Math.PI * 2 / rng.range(240, 420), ph = rng() * 6.283;
    var side = (gyx - tp) > (bt - gyx) ? -1 : 1;
    if (!gentle && rng() < 0.25) side = -side;
    var off = R + BR + (gentle ? 26 : 10 + rng.range(0, 12));
    var gr = this.ghostRange(bx - R - BR - 16, bx + R + BR + 16);
    for (var tries = 0; tries < 12; tries++) {
      var y0 = gyx + side * (off + A), lo = tp + BR + 6 + A, hi = bt - BR - 6 - A;
      if (y0 < lo || y0 > hi) {
        if (tries % 2 === 0) side = -side; else A *= 0.7;
        continue;
      }
      var b = { x: bx, y0: y0, A: A, k: kk, ph: ph, seen: false };
      var md = this.minDist(gr.pts, function (px, py) { return Math.hypot(px - b.x, py - batY(b, px)); });
      if (md >= R + BR + 8) { this.bats.push(b); return b; }
      off += 6;
    }
    return null;
  };
  /* Clearance from the glider (hit circle at world x d, height y) to the nearest solid thing.
     Negative means a crash. o receives the nearest point. */
  var SCR = { d2: 0, x: 0, y: 0 };
  Cave.prototype.clear = function (d, y, o) {
    o = o || SCR; o.d2 = 1e12; o.x = d; o.y = y;
    var top = this.top, bot = this.bot, b = this.base, inside = 0, i, a;
    var i0 = Math.floor((d - R - 2) / DX), i1 = Math.floor((d + R + 2) / DX);
    for (i = i0; i <= i1; i++) {
      a = i - b;
      if (a < 0 || a + 1 >= top.length) continue;
      var xa = i * DX, xb = xa + DX;
      segD2(d, y, xa, top[a], xb, top[a + 1], o);
      segD2(d, y, xa, bot[a], xb, bot[a + 1], o);
    }
    a = Math.floor(d / DX) - b;
    if (a >= 0 && a + 1 < top.length) {
      var k = d / DX - Math.floor(d / DX);
      var tY = top[a] + (top[a + 1] - top[a]) * k, bY = bot[a] + (bot[a + 1] - bot[a]) * k;
      if (y <= tY) inside = Math.max(inside, tY - y + 1);
      if (y >= bY) inside = Math.max(inside, y - bY + 1);
    }
    for (i = 0; i < this.pillars.length; i++) {
      var pl = this.pillars[i];
      if (d < pl.x0 - R - 2 || d > pl.x1 + R + 2) continue;
      var pts = pl.pts;
      if (pip(pts, d, y)) inside = Math.max(inside, 1);
      for (var q = 0; q < pts.length; q += 2) { var r = (q + 2) % pts.length; segD2(d, y, pts[q], pts[q + 1], pts[r], pts[r + 1], o); }
    }
    for (i = 0; i < this.gates.length; i++) {
      var gt = this.gates[i];
      if (Math.abs(d - gt.x) > GT + R + 2) continue;
      var c = gateC(gt, d);
      if (rectHit(d, y, gt.x - GT, -400, gt.x + GT, c - gt.half, o)) inside = Math.max(inside, 1);
      if (rectHit(d, y, gt.x - GT, c + gt.half, gt.x + GT, H + 400, o)) inside = Math.max(inside, 1);
    }
    for (i = 0; i < this.bats.length; i++) {
      var bb = this.bats[i];
      if (Math.abs(d - bb.x) > BR + R + 4) continue;
      var by = batY(bb, d), ex = d - bb.x, ey = y - by, dd = Math.sqrt(ex * ex + ey * ey);
      if (dd < BR) inside = Math.max(inside, 1);
      else {
        var od = (dd - BR) * (dd - BR);
        if (od < o.d2) { o.d2 = od; o.x = bb.x + ex * BR / dd; o.y = by + ey * BR / dd; }
      }
    }
    if (inside) { o.x = d; o.y = y; return -R - inside; }
    return Math.sqrt(o.d2) - R;
  };
  Cave.prototype.trim = function (d) {
    if (this.keep) return;
    var cut = Math.floor((d - PX - 80) / DX) - this.base;
    if (cut > 240) {
      this.top.splice(0, cut); this.bot.splice(0, cut); this.gy.splice(0, cut); this.gv.splice(0, cut); this.base += cut;
      var lim = d - PX - 100;
      this.pillars = this.pillars.filter(function (p) { return p.x1 > lim; });
      this.gates = this.gates.filter(function (p) { return p.x > lim; });
      this.gems = this.gems.filter(function (p) { return p.x > lim; });
      this.bats = this.bats.filter(function (p) { return p.x > lim; });
      this.narrows = this.narrows.filter(function (p) { return p.x1 > lim; });
    }
  };

  function copyPal(z) { return { edge: z.edge.slice(), rock: z.rock.slice(), gem: z.gem.slice(), crys: z.crys.slice(), bg: z.bg.slice() }; }
  function rgb(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
  function lighten(c, k) { return [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k]; }
  function scaleC(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  var glowCache = {};
  function glow(ctx, x, y, r, c, a) {
    var key = (c[0] >> 3) + ',' + (c[1] >> 3) + ',' + (c[2] >> 3), s = glowCache[key];
    if (!s) {
      s = document.createElement('canvas'); s.width = s.height = 64;
      var x2 = s.getContext('2d'), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, rgb(c, 1)); gr.addColorStop(0.3, rgb(c, 0.55)); gr.addColorStop(1, rgb(c, 0));
      x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
      glowCache[key] = s;
    }
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- run state ---------- */
  var S = null, NP = { d2: 0, x: 0, y: 0 };
  function bestDistKey(g) { return 'tinyarcade_cave-glider_dist_' + (g.mode === 'daily' ? 'daily_' + TA.todaySeed() : g.mode); }

  function newRun(g, demo) {
    var motes = [];
    for (var i = 0; i < 46; i++) motes.push({ x: Math.random() * W * 2, y: Math.random() * H, z: 0.15 + Math.random() * 0.55, r: 0.6 + Math.random() * 1.6, ph: Math.random() * 6 });
    S = {
      demo: !!demo, cave: new Cave(demo ? TA.rng((Math.random() * 1e9) | 0) : g.rng, { tape: demo, keep: demo }),
      p: { d: 0, y: H / 2, vy: 0, hover: true, t: 0 },
      acc: 0, steps: 0, wasHold: false, holdT: 0, time: 0,
      dead: false, deadT: 0, overSent: false, lc: 99, nx: 0, ny: 0,
      bonus: 0, gems: 0, gemStreak: 0, bestStreak: 0, chain: 0, bestChain: 0, comboT: 0, badgePop: 0,
      graze: null, closeCalls: 0, gatesPassed: 0, lastCloseD: -1e9,
      zone: 0, pal: copyPal(ZONES[0]), banner: null, mileNext: ZONE_M, callout: null, calloutSeen: {},
      shields: START_SHIELD, rescue: null, rescues: 0, lostInZone: false, slowT: 0, slowTo: 1, cleared: false, fireT: 0, fireK: 0,
      trail: [], sparks: [], drops: [], debris: [], motes: motes,
      lastM: -1, dripT: 1.5 + Math.random() * 2, tickT: 0, thrustT: 0,
      bestDist: demo ? 0 : TA.store.get(bestDistKey(g), 0) || 0, passedBest: false, record: false
    };
    S.cave.ensure(W + 600);
    if (!demo) {
      g.stat('dist', '0 m');
      S.banner = { title: 'ZONE 1', sub: ZONES[0].name, goal: 'Fly to 500 m · the soft walls here catch you', t: 3 };
    }
  }
  function slow(to, t) { if (S.demo) return; S.slowTo = Math.min(to, S.slowT > 0 ? S.slowTo : 1); S.slowT = Math.max(S.slowT, t); }
  function mult() { return 1 + Math.min(MAX_MULT - 1, Math.floor(S.chain / 2)); }
  function sfx(g, name, p) { if (!S.demo) g.sfx(name, p); }
  function tone(o) { if (!S.demo) TA.tone(o); }

  /* ---------- update ---------- */
  function stepWorld(g, dt, holdIn) {
    var p = S.p, cave = S.cave, pal = S.pal, hold = holdIn;
    cave.ensure(p.d + W + 600);
    S.acc += Math.min(dt, 0.05);
    var crashed = false;
    while (S.acc >= STEP) {
      S.acc -= STEP;
      if (S.demo) hold = !!cave.tape[S.steps];
      S.steps++;
      if (S.rescue) { rescueStep(g); continue; }
      phys(p, hold);
      var c = cave.clear(p.d, p.y, NP);
      S.lc = c; S.nx = NP.x; S.ny = NP.y;
      if (c < 0) {
        if ((S.shields > 0 || S.zone === 0) && !S.demo) { startRescue(g); continue; }
        crashed = true; break;
      }
    }
    if (crashed) { crash(g); return; }
    var cam = p.d - PX, m = p.d / M, speed = speedAt(p.d);
    if (S.rescue) hold = false;

    /* thrust */
    if (hold && !S.wasHold) {
      g.fx.spray(PX - 9, p.y + 3, rgb(lighten(pal.edge, 0.4)), 5, Math.PI * 0.82, 0.7, 150, 0);
      if (S.thrustT <= 0) { tone({ noise: true, f: 500, f2: 1500, d: 0.09, v: 0.045, hp: true }); S.thrustT = 0.12; }
    }
    if (S.thrustT > 0) S.thrustT -= dt;
    S.wasHold = hold;
    S.holdT = hold ? S.holdT + dt : 0;

    /* close calls: skim a wall without touching it */
    var lc = S.rescue ? 99 : S.lc;
    if (lc < NEAR && !p.hover) {
      if (!S.graze) S.graze = { t: 0, min: lc };
      S.graze.t += dt; if (lc < S.graze.min) S.graze.min = lc;
      var below = S.ny > p.y, ang = Math.PI + (below ? 0.45 : -0.45);
      g.fx.spray(S.nx - cam, S.ny, Math.random() < 0.5 ? '#fff6c8' : rgb(lighten(pal.edge, 0.3)), 2, ang, 0.7, speed * 0.9, below ? -240 : 380);
      S.sparks.push({ x: S.nx, y: S.ny, a: 1, k: S.graze });
      S.tickT -= dt;
      if (S.tickT <= 0) { S.tickT = 0.065; tone({ f: 900 + Math.min(900, S.graze.t * 900), d: 0.025, type: 'square', v: 0.035 }); }
    } else if (S.graze && lc > NEAR_OUT) {
      if (S.graze.t >= 0.06) closeCall(g, S.graze);
      S.graze = null;
    }
    if (S.chain > 0 && !S.graze) {
      S.comboT -= dt;
      if (S.comboT <= 0) {
        if (S.chain >= 2) g.fx.text(W - 70, 74, 'COMBO LOST', '#8d96c4', 14);
        S.chain = 0; sfx(g, 'miss');
      }
    }
    if (S.badgePop > 0) S.badgePop -= dt * 3;

    /* gems */
    for (var i = 0; i < cave.gems.length; i++) {
      var gm = cave.gems[i];
      if (gm.got || gm.miss) continue;
      if (gm.x > p.d + 40) continue;
      if (gm.gate) gm.y = gateC(gm.gate, p.d);
      var dd = TA.dist(gm.x, gm.y, p.d, p.y);
      if (dd < (gm.kind === 'orb' ? R + 13 : R + 10) && !S.rescue) collectGem(g, gm);
      else if (gm.x < p.d - 26) {
        gm.miss = true; gm.line.miss = true;
        if (gm.kind === 'orb') continue;
        if (S.gemStreak >= 3) g.fx.text(PX, p.y + 30, 'streak lost', '#8d96c4', 12);
        S.gemStreak = 0;
      }
    }
    /* bats squeak as you pass them */
    for (i = 0; i < cave.bats.length; i++) {
      var bt = cave.bats[i];
      if (!bt.passed && bt.x < p.d - BR - R) {
        bt.passed = true;
        if (Math.abs(batY(bt, p.d) - p.y) < 60) tone({ f: 2400, f2: 3400, d: 0.06, type: 'triangle', v: 0.05 });
      }
    }
    if (!S.demo) callouts(g, cam);
    /* gates */
    for (i = 0; i < cave.gates.length; i++) {
      var gt = cave.gates[i];
      if (!gt.passed && gt.x + GT + R < p.d) {
        gt.passed = true; S.gatesPassed++;
        var gp = 10 * mult(); S.bonus += gp;
        g.fx.text(PX + 6, p.y - 22, '+' + gp + ' GATE', rgb(lighten(pal.crys, 0.35)), 14);
        sfx(g, 'pop', 4);
      }
    }
    /* best distance marker */
    if (!S.demo && S.bestDist > 30 && !S.passedBest && m >= S.bestDist) {
      S.passedBest = true; S.record = true;
      g.fx.text(PX + 60, H * 0.3, 'NEW RECORD!', '#ffe27a', 24);
      g.fx.ring(PX, p.y, '#ffe27a', 90, 0.5);
      sfx(g, 'power');
    }
    /* milestones every 500 m */
    while (m >= S.mileNext) milestone(g);

    /* score and HUD */
    if (!S.demo) {
      var sc = Math.floor(m) + S.bonus;
      if (sc !== g.score) g.setScore(sc);
      var mi = Math.floor(m);
      if (mi !== S.lastM) { S.lastM = mi; g.stat('dist', mi + ' m'); }
    }
    ambient(g, dt);
    cave.trim(p.d);
    if (S.demo && p.d > 9000) { newRun(g, true); }
  }

  /* ---------- shields: a crash with a shield left carries you back to the safe line ---------- */
  function startRescue(g) {
    var p = S.p, x = PX, y = p.y, free = S.zone === 0;   // the first zone's soft glow walls catch you for free
    if (!free) S.shields--;
    S.rescues++; S.lostInZone = true;
    S.rescue = { t: 0, y0: p.y, vy0: p.vy };
    S.graze = null;
    if (S.chain >= 2) g.fx.text(W - 70, 74, 'COMBO LOST', '#8d96c4', 14);
    S.chain = 0; S.comboT = 0; S.gemStreak = 0;
    g.fx.burst(x, y, '#bff6ff', 22, 260, 2.6, 0.55);
    g.fx.ring(x, y, '#7ff0ff', 46, 0.4);
    g.fx.ring(x, y, '#ffffff', 26, 0.25);
    g.fx.shake(7, 0.3); g.fx.flash('#7ff0ff', 0.2); g.fx.hitstop(0.05);
    g.sfx('hit');
    TA.tone({ f: 520, f2: 1300, d: 0.25, type: 'triangle', v: 0.16, at: 0.04 });
    g.buzz(35);
    g.fx.text(PX + 34, y - 30, free ? 'CAUGHT! TRY AGAIN' : S.shields > 0 ? 'SHIELD SAVED YOU' : 'LAST SHIELD!', free || S.shields > 0 ? '#bff6ff' : '#ff9db0', 16);
    slow(0.5, RESCUE_T + 0.25);
  }
  function rescueStep(g) {
    var p = S.p, cave = S.cave, rs = S.rescue;
    rs.t += STEP; p.t += STEP; p.hover = false;
    p.d += speedAt(p.d) * STEP;
    var gy = cave.at(cave.gy, p.d), gv = cave.at(cave.gv, p.d), u = TA.ease(rs.t / 0.32);
    p.y = lerp(rs.y0, gy, u); p.vy = lerp(rs.vy0, gv, u);
    S.lc = 99;
    if (rs.t >= RESCUE_T) {
      p.y = gy; p.vy = gv; S.rescue = null;
      TA.tone({ f: 880, f2: 660, d: 0.12, type: 'sine', v: 0.08 });
    }
  }

  /* ---------- callouts: the first time a new thing comes on screen, name it ---------- */
  var CALL = {
    gem: ['GEMS', 'Fly through them. Grab a whole line for a bonus.'],
    spike: ['NEW: SPIKES', 'Rock spikes. Fly around the tip.'],
    gate: ['NEW: CRYSTAL GATES', 'The gap slides up and down. Go through it.'],
    bat: ['NEW: CAVE BATS', 'They bob as you come close. Slip past.'],
    narrow: ['NEW: NARROWS', 'A tight squeeze. Gold gems inside pay double.'],
    orb: ['SHIELD ORB', 'Grab it for one more shield.']
  };
  function showCall(g, kind, wx, wy) {
    if (S.calloutSeen[kind]) return;
    S.calloutSeen[kind] = true;
    var c = CALL[kind];
    S.callout = { title: c[0], sub: c[1], t: 3, wx: wx, wy: wy, kind: kind };
    [0, 4, 7].forEach(function (st, i) { TA.tone({ f: TA.note(st, 660), d: 0.14, type: 'triangle', v: 0.1, at: i * 0.07 }); });
    if (kind !== 'gem' && kind !== 'orb') slow(0.62, 1.1);
  }
  function callouts(g, cam) {
    var cave = S.cave, edge = cam + W - 24, i;
    for (i = 0; i < cave.pillars.length; i++) if (cave.pillars[i].intro && cave.pillars[i].x0 < edge) showCall(g, 'spike', cave.pillars[i].tx, cave.pillars[i].tip);
    for (i = 0; i < cave.gates.length; i++) if (cave.gates[i].intro && cave.gates[i].x < edge) showCall(g, 'gate', cave.gates[i].x, null);
    for (i = 0; i < cave.bats.length; i++) if (cave.bats[i].intro && cave.bats[i].x < edge) showCall(g, 'bat', cave.bats[i].x, null);
    for (i = 0; i < cave.narrows.length; i++) if (cave.narrows[i].intro && cave.narrows[i].x0 + 120 < edge) showCall(g, 'narrow', cave.narrows[i].x0 + 120, null);
    if (!S.calloutSeen.gem || !S.calloutSeen.orb) {
      for (i = 0; i < cave.gems.length; i++) {
        var gm = cave.gems[i];
        if (gm.x > edge || gm.got) continue;
        if (gm.kind === 'orb') showCall(g, 'orb', gm.x, null);
        else if (gm.line.n >= 3) showCall(g, 'gem', gm.x, null);
      }
    }
    if (S.callout) {
      var c = S.callout;
      if (c.kind === 'bat' || c.kind === 'gate') {
        var o = c.kind === 'bat' ? cave.bats.filter(function (b) { return b.intro; })[0] : cave.gates.filter(function (q) { return q.intro; })[0];
        if (o) c.wy = c.kind === 'bat' ? batY(o, S.p.d) : gateC(o, S.p.d);
      } else if (c.kind === 'narrow' || c.kind === 'gem' || c.kind === 'orb') c.wy = cave.at(cave.gy, c.wx);
    }
  }

  function closeCall(g, gz) {
    // two skims a moment apart count as one, so wiggling at the edge doesn't farm points
    if (S.p.d - S.lastCloseD < 70) { S.lastCloseD = S.p.d; S.comboT = COMBO_T; return; }
    S.lastCloseD = S.p.d;
    var tight = cl(1 - gz.min / NEAR, 0, 1), mu = mult();
    var pts = Math.round((6 + 12 * tight + 12 * Math.min(1, gz.t / 0.8)) * mu);
    S.bonus += pts; S.closeCalls++;
    var before = mu;
    S.chain++; if (S.chain > S.bestChain) S.bestChain = S.chain;
    S.comboT = COMBO_T; S.badgePop = mult() > before ? 1 : 0.4;
    var razor = tight > 0.6;
    g.fx.text(PX + 18, S.p.y + (S.ny > S.p.y ? -26 : 26), '+' + pts + (razor ? ' RAZOR' : ' CLOSE'), razor ? '#fff6c8' : rgb(lighten(S.pal.edge, 0.45)), 15 + Math.min(9, mu));
    sfx(g, 'combo', Math.min(13, S.chain));
    if (mult() > before) {
      if (!S.demo) g.buzz(6);
      if (mult() === MAX_MULT) { g.fx.text(W / 2, 120, 'MAX COMBO x' + MAX_MULT, '#ffe27a', 22); sfx(g, 'power'); }
      else if (mult() >= 3) g.fx.text(W - 58, 86, 'x' + mult() + '!', rgb(lighten(S.pal.gem, 0.2)), 16);
    }
  }

  function collectGem(g, gm) {
    gm.got = true; gm.line.got++;
    var col = rgb(S.pal.gem), sx = gm.x - (S.p.d - PX);
    if (gm.kind === 'orb') {
      if (S.demo) return;
      if (S.shields < MAX_SHIELD) {
        S.shields++;
        g.fx.text(sx + 10, gm.y - 22, '+1 SHIELD', '#bff6ff', 16);
        g.sfx('power');
      } else {
        S.bonus += 50;
        g.fx.text(sx + 10, gm.y - 22, 'SHIELDS FULL +50', '#bff6ff', 14);
        g.sfx('coin', 8);
      }
      g.fx.burst(sx, gm.y, '#bff6ff', 18, 220, 2.6, 0.5);
      g.fx.ring(sx, gm.y, '#7ff0ff', 40, 0.35);
      g.buzz(12);
      return;
    }
    S.gems++; S.gemStreak++; if (S.gemStreak > S.bestStreak) S.bestStreak = S.gemStreak;
    var mu = mult(), pts = (15 * mu + 2 * Math.min(20, S.gemStreak)) * (gm.kind === 'gold' ? 2 : 1);
    S.bonus += pts;
    if (S.chain > 0) S.comboT = COMBO_T;
    if (gm.kind === 'gold') col = '#ffd166';
    g.fx.burst(sx, gm.y, col, 10, 170, 2.4, 0.4);
    g.fx.ring(sx, gm.y, col, 22, 0.25);
    g.fx.text(sx + 8, gm.y - 18, '+' + pts, col, 13);
    sfx(g, 'coin', Math.min(13, S.gemStreak));
    var ln = gm.line;
    if (!ln.done && ln.n >= 3 && ln.got === ln.n && !ln.miss) {
      ln.done = true;
      var lp = 40 * mu * (gm.kind === 'gold' ? 2 : 1); S.bonus += lp;
      g.fx.text(W / 2, H * 0.24, 'PERFECT LINE +' + lp, gm.kind === 'gold' ? '#ffd166' : rgb(lighten(S.pal.gem, 0.3)), 20);
      sfx(g, 'power');
    }
  }

  function zoneGoal(k) {
    if (k < FINAL - 1) return 'Fly to ' + (k + 1) * ZONE_M + ' m';
    if (k === FINAL - 1) return 'Final zone: reach ' + FINAL * ZONE_M + ' m';
    return 'Endless: how far can you go?';
  }
  var NEWS = { spike: 'New: spikes', gate: 'New: crystal gates', bat: 'New: cave bats', narrow: 'New: narrows' };
  function milestone(g) {
    var k = Math.round(S.mileNext / ZONE_M);
    S.mileNext += ZONE_M;
    S.zone = k;
    var z = zoneOf(k);
    if (S.demo) return;
    var clean = !S.lostInZone;
    S.lostInZone = false;
    if (k === FINAL) {
      // the end of the cave: a real finish line, then the endless Beyond
      S.cleared = true; S.clearScore = Math.floor(S.p.d / M) + S.bonus;
      S.bonus += 1000;
      S.banner = { title: 'CAVE CLEARED!', sub: 'You reached the heart of the cave', goal: '+1000 · now fly on into the Beyond', t: 3.6, big: true };
      S.fireT = 2.6; S.fireK = 0;
      g.fx.flash('#ffffff', 0.35);
      g.fx.ring(PX, S.p.y, '#ffd166', 200, 0.9);
      g.fx.shake(6, 0.4);
      g.sfx('win');
      [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'triangle', v: 0.12, at: 0.25 + i * 0.08 }); });
      TA.tone({ f: TA.note(0, 196), d: 1.2, type: 'sine', v: 0.16, at: 0.25 });
      g.buzz([30, 40, 30, 40, 80]);
    } else {
      S.bonus += 100;
      S.banner = { title: k >= FINAL ? z.name.toUpperCase() : 'ZONE ' + (k + 1), sub: k >= FINAL ? (k * ZONE_M) + ' m' : z.name, goal: z.intro ? NEWS[z.intro] + ' · ' + zoneGoal(k) : zoneGoal(k), t: 3 };
      g.fx.flash(rgb(z.edge), 0.22);
      g.fx.ring(PX, S.p.y, rgb(z.edge), 140, 0.6);
      g.fx.text(PX + 40, S.p.y - 40, '+100 ZONE', rgb(lighten(z.edge, 0.3)), 18);
      [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.28, type: 'triangle', v: 0.12, at: i * 0.07 }); });
      TA.tone({ f: TA.note(7, 196), d: 0.6, type: 'sine', v: 0.14, at: 0.05 });
      g.buzz(20);
    }
    if (clean) {
      S.bonus += 100;
      g.fx.text(PX + 60, S.p.y - 64, 'NO SCRATCH +100', '#ffd166', 15);
    }
  }

  function visualTick(dt) {
    var pal = S.pal, z = zoneOf(S.zone), kk = 1 - Math.exp(-2.2 * dt);
    for (var key in pal) for (var c = 0; c < 3; c++) pal[key][c] += (z[key][c] - pal[key][c]) * kk;
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    if (S.callout) { S.callout.t -= dt; if (S.callout.t <= 0) S.callout = null; }
    for (var i = S.sparks.length - 1; i >= 0; i--) { S.sparks[i].a -= dt * 1.8; if (S.sparks[i].a <= 0) S.sparks.splice(i, 1); }
  }
  function ambient(g, dt) {
    var p = S.p, cam = p.d - PX, pal = S.pal;
    visualTick(dt);
    S.trail.push({ x: p.d, y: p.y });
    if (S.trail.length > 26) S.trail.shift();
    var i;
    if (S.sparks.length > 160) S.sparks.splice(0, S.sparks.length - 160);
    /* the finish: fireworks over the heart of the cave */
    if (S.fireT > 0) {
      S.fireT -= dt; S.fireK -= dt;
      if (S.fireK <= 0) {
        S.fireK = 0.22;
        var fx0 = 170 + Math.random() * 280, fy0 = 90 + Math.random() * 260;
        var cols = ['#ffd166', '#35d9f2', '#f472b6', '#a3e635', '#8b5cf6'];
        g.fx.burst(fx0, fy0, cols[(Math.random() * cols.length) | 0], 26, 280, 2.6, 0.9);
        g.fx.ring(fx0, fy0, '#ffffff', 40, 0.3);
        TA.tone({ noise: true, f: 2400, f2: 300, d: 0.25, v: 0.08 });
      }
    }
    /* dripping water: purely for looks and a soft plink */
    S.dripT -= dt;
    if (S.dripT <= 0) {
      S.dripT = 1.6 + Math.random() * 3;
      var wx = cam + PX + 80 + Math.random() * (W - PX - 60);
      S.drops.push({ x: wx, y: S.cave.at(S.cave.top, wx) + 2, vy: 0, hang: 0.5 });
    }
    for (i = S.drops.length - 1; i >= 0; i--) {
      var dr = S.drops[i];
      if (dr.hang > 0) { dr.hang -= dt; continue; }
      dr.vy += 900 * dt; dr.y += dr.vy * dt;
      var fl = S.cave.at(S.cave.bot, dr.x);
      if (dr.y >= fl || dr.x < cam - 20) {
        if (dr.y >= fl && dr.x > cam) {
          g.fx.spray(dr.x - cam, fl - 1, rgb(lighten(pal.edge, 0.5)), 6, -Math.PI / 2, 1.6, 110, 500);
          var st = Math.floor(Math.random() * 6) + 4;
          tone({ f: TA.note(st, 523), d: 0.35, type: 'sine', v: 0.045 });
          tone({ f: TA.note(st, 523), d: 0.3, type: 'sine', v: 0.018, at: 0.2 });
        }
        S.drops.splice(i, 1);
      }
    }
  }

  function crash(g) {
    if (S.dead) return;
    S.dead = true; S.deadT = 0;
    var p = S.p, pal = S.pal, x = PX, y = p.y;
    if (S.demo) { newRun(g, true); return; }
    g.setScore(Math.floor(p.d / M) + S.bonus); g.stat('dist', Math.floor(p.d / M) + ' m');
    g.timeScale = 0.35;
    g.fx.burst(x, y, '#ffffff', 26, 330, 3.2, 0.7);
    g.fx.burst(x, y, rgb(lighten(pal.edge, 0.2)), 30, 260, 3, 0.9);
    g.fx.ring(x, y, rgb(pal.edge), 80, 0.45);
    g.fx.shake(13, 0.45); g.fx.flash('#ff4f6d', 0.38); g.fx.hitstop(0.07);
    g.sfx('boom'); g.sfx('hurt'); g.buzz([40, 30, 70]);
    for (var i = 0; i < 7; i++) {
      var a = Math.random() * 6.283, s = 80 + Math.random() * 200;
      S.debris.push({ x: p.d, y: y, vx: Math.cos(a) * s - 60, vy: Math.sin(a) * s - 90, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, sz: 3 + Math.random() * 4 });
    }
    S.graze = null;
  }

  function deadUpdate(g, dt, raw) {
    S.deadT += raw;
    updateDebris(dt);
    visualTick(raw);
    if (S.deadT > 0.75 && !S.overSent) {
      S.overSent = true;
      g.timeScale = 1;
      var m = Math.floor(S.p.d / M);
      if (m > S.bestDist) TA.store.set(bestDistKey(g), m);
      var k = S.zone, z = zoneOf(k), msg;
      if (S.cleared) msg = 'You cleared the whole cave and flew ' + (m - FINAL * ZONE_M) + ' m into the Beyond.';
      else {
        var left = (k + 1) * ZONE_M - m, nz = k + 1 < FINAL ? zoneOf(k + 1).name : 'the heart of the cave';
        msg = 'Zone ' + (k + 1) + ', ' + z.name + '. ' + (left <= 60 ? 'Only ' + left + ' m short of ' + nz + '!' : 'Next: ' + nz + ' at ' + (k + 1) * ZONE_M + ' m.');
        if (S.record) msg = 'Your deepest flight yet. ' + msg;
      }
      g.over({
        title: S.cleared ? 'Cave cleared!' : S.record ? 'New record!' : 'Crashed!',
        message: msg,
        stats: [['Distance', m + ' m'], ['Zone', k < FINAL ? (k + 1) + ' of ' + FINAL : 'Beyond ' + (k - FINAL + 1)], ['Gems', S.gems], ['Best combo', S.bestChain]],
        delay: 250
      });
    }
  }
  function updateDebris(dt) {
    for (var i = 0; i < S.debris.length; i++) {
      var d = S.debris[i];
      d.vy += 700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.vr * dt;
      var fl = S.cave.at(S.cave.bot, d.x);
      if (d.y > fl - 2) { d.y = fl - 2; d.vy *= -0.35; d.vx *= 0.7; d.vr *= 0.6; }
    }
  }

  /* ---------- draw ---------- */
  function drawBack(ctx, cam, pal, t) {
    ctx.fillStyle = rgb(pal.bg); ctx.fillRect(0, 0, W, H);
    var gr = ctx.createRadialGradient(W * 0.62, H * 0.5, 20, W * 0.62, H * 0.5, H * 0.7);
    gr.addColorStop(0, rgb(pal.edge, 0.15)); gr.addColorStop(1, rgb(pal.edge, 0.03));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // two parallax layers of distant stalactites and stalagmites
    var layers = [[0.16, 54, scaleC(lighten(pal.rock, 0.06), 1), 0.55], [0.36, 74, lighten(pal.rock, 0.14), 0.7]];
    for (var L = 0; L < layers.length; L++) {
      var par = layers[L][0], cw = layers[L][1], off = cam * par, c0 = Math.floor(off / cw) - 1;
      ctx.fillStyle = rgb(layers[L][2], layers[L][3]);
      ctx.beginPath();
      for (var c = c0; c < c0 + W / cw + 3; c++) {
        var h1 = hash(c * 3.1 + L * 50), h2 = hash(c * 7.7 + 1 + L * 50), h3 = hash(c * 1.3 + 9 + L * 50), sx = c * cw - off;
        if (h1 < 0.75) {
          var len = 50 + h2 * (L ? 190 : 250), wd = 14 + h3 * 22;
          ctx.moveTo(sx - wd, -4); ctx.lineTo(sx + wd, -4); ctx.lineTo(sx + (h1 - 0.4) * 12, len); ctx.closePath();
        }
        if (h3 < 0.7) {
          var len2 = 40 + hash(c * 5.3 + L) * (L ? 170 : 230), wd2 = 16 + h1 * 22;
          ctx.moveTo(sx + 20 - wd2, H + 4); ctx.lineTo(sx + 20 + wd2, H + 4); ctx.lineTo(sx + 20 + (h2 - 0.5) * 14, H - len2); ctx.closePath();
        }
      }
      ctx.fill();
    }
    // floating motes: embers rise in Ember Deep, snow drifts down in Frost Rift
    var vy = zoneOf(S.zone).mote;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.motes.length; i++) {
      var mo = S.motes[i], x = ((mo.x - cam * mo.z) % (W + 40) + W + 40) % (W + 40) - 20;
      var y = (((mo.y + t * vy * (0.5 + mo.z)) % H) + H) % H + Math.sin(t * 0.7 + mo.ph) * 8;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 2 + mo.ph * 3);
      ctx.fillStyle = rgb(lighten(pal.edge, 0.4));
      ctx.fillRect(x, y, mo.r * (1 + mo.z * 3), mo.r);
    }
    ctx.restore();
  }

  /* at the very start the camera sees a little left of the cave's first sample:
     the walls simply carry on flat to the screen edge there */
  function wallPath(ctx, cave, arr, i0, i1, cam, edgeY) {
    ctx.beginPath();
    var x0 = i0 * DX - cam;
    if (cave.base === 0 && i0 === 0 && x0 > -10) { ctx.moveTo(-10, edgeY); ctx.lineTo(-10, arr[0]); }
    else ctx.moveTo(x0, edgeY);
    for (var i = i0; i <= i1; i++) ctx.lineTo(i * DX - cam, arr[i - cave.base]);
    ctx.lineTo(i1 * DX - cam, edgeY);
    ctx.closePath();
  }
  function edgeLine(ctx, cave, arr, i0, i1, cam, off) {
    ctx.beginPath();
    var lead = cave.base === 0 && i0 === 0 && -cam > -10;
    for (var i = i0; i <= i1; i++) {
      var y = arr[i - cave.base] + (off ? off * (0.7 + 0.3 * Math.sin(i * 0.37)) : 0);
      if (i === i0) { if (lead) { ctx.moveTo(-10, y); ctx.lineTo(i * DX - cam, y); } else ctx.moveTo(i * DX - cam, y); }
      else ctx.lineTo(i * DX - cam, y);
    }
  }
  function glowStroke(ctx, col, w) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    ctx.strokeStyle = rgb(col, 0.12); ctx.lineWidth = w * 4.5; ctx.stroke();
    ctx.strokeStyle = rgb(col, 0.4); ctx.lineWidth = w * 1.8; ctx.stroke();
    ctx.strokeStyle = rgb(lighten(col, 0.55), 0.95); ctx.lineWidth = w * 0.7; ctx.stroke();
    ctx.restore();
  }

  function drawCave(ctx, cam, pal, t) {
    var cave = S.cave, i0 = Math.max(cave.base, Math.floor(cam / DX) - 1), i1 = Math.min(cave.n - 1, Math.ceil((cam + W) / DX) + 1);
    var rockA = rgb(scaleC(pal.rock, 0.42)), rockB = rgb(lighten(pal.rock, 0.05));
    var i, k, pl, pts, sx;
    // pillars first: the wall fill then covers their roots
    for (k = 0; k < cave.pillars.length; k++) {
      pl = cave.pillars[k];
      if (pl.x1 < cam - 10 || pl.x0 > cam + W + 10) continue;
      pts = pl.pts;
      ctx.beginPath();
      for (i = 0; i < pts.length; i += 2) { if (i) ctx.lineTo(pts[i] - cam, pts[i + 1]); else ctx.moveTo(pts[i] - cam, pts[i + 1]); }
      ctx.closePath();
      var pg = ctx.createLinearGradient(0, pl.side < 0 ? pl.tip - pl.protr - 30 : pl.tip + pl.protr + 30, 0, pl.tip);
      pg.addColorStop(0, rockA); pg.addColorStop(1, rockB);
      ctx.fillStyle = pg; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.beginPath();
      for (i = 0; i <= 8; i += 2) { if (i) ctx.lineTo(pts[i] - cam, pts[i + 1]); else ctx.moveTo(pts[i] - cam, pts[i + 1]); }
      ctx.lineJoin = 'round'; ctx.strokeStyle = rgb(lighten(pal.rock, 0.1), 0.55); ctx.lineWidth = 22; ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      for (i = 0; i <= 8; i += 2) { if (i) ctx.lineTo(pts[i] - cam, pts[i + 1]); else ctx.moveTo(pts[i] - cam, pts[i + 1]); }
      glowStroke(ctx, pal.edge, 2.2);
      glow(ctx, pl.tx - cam, pl.tip, 16, lighten(pal.edge, 0.3), 0.45 + 0.2 * Math.sin(t * 4 + pl.x0));
    }
    // ceiling and floor rock, dark with a lit rim just inside the edge
    var rim = rgb(lighten(pal.rock, 0.1), 0.55), rim2 = rgb(pal.edge, 0.09);
    for (var side = 0; side < 2; side++) {
      var arr = side ? cave.bot : cave.top;
      ctx.save();
      wallPath(ctx, cave, arr, i0, i1, cam, side ? H + 20 : -20);
      ctx.fillStyle = rockA; ctx.fill();
      ctx.clip();
      edgeLine(ctx, cave, arr, i0, i1, cam, 0);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = rim; ctx.lineWidth = 54; ctx.stroke();
      ctx.strokeStyle = rim2; ctx.lineWidth = 20; ctx.stroke();
      ctx.restore();
    }
    // inner strata lines for depth
    ctx.save(); ctx.lineWidth = 1.2; ctx.strokeStyle = rgb(pal.edge, 0.13);
    edgeLine(ctx, cave, cave.top, i0, i1, cam, -16); ctx.stroke();
    edgeLine(ctx, cave, cave.bot, i0, i1, cam, 16); ctx.stroke();
    ctx.strokeStyle = rgb(pal.edge, 0.06);
    edgeLine(ctx, cave, cave.top, i0, i1, cam, -38); ctx.stroke();
    edgeLine(ctx, cave, cave.bot, i0, i1, cam, 38); ctx.stroke();
    ctx.restore();
    // crystals embedded in the rock
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = i0; i <= i1; i++) {
      var h = hash(i * 0.91);
      if (h > 0.085) continue;
      var up = hash(i * 2.3) < 0.5, wy = (up ? cave.top : cave.bot)[i - cave.base], dep = 10 + hash(i * 4.1) * 34;
      var cy = up ? wy - dep : wy + dep, cs = 3 + hash(i * 5.7) * 4; sx = i * DX - cam;
      // a small cluster of needle crystals growing out of the rock (decoration, not a gem)
      glow(ctx, sx, cy, cs * 3, pal.edge, 0.12 + 0.08 * Math.sin(t * 2 + i));
      ctx.fillStyle = rgb(lighten(pal.edge, 0.3), 0.42);
      ctx.beginPath();
      for (var nd = -1; nd <= 1; nd++) {
        var na = (up ? -Math.PI / 2 : Math.PI / 2) + nd * 0.55 + (hash(i + nd) - 0.5) * 0.3, nl = cs * (nd ? 1.6 : 2.4);
        var bx = sx + nd * cs * 0.5, ex = bx - Math.cos(na) * nl, ey = cy - Math.sin(na) * nl;
        var px2 = Math.cos(na + 1.57) * cs * 0.28, py2 = Math.sin(na + 1.57) * cs * 0.28;
        ctx.moveTo(bx + px2, cy + py2); ctx.lineTo(ex, ey); ctx.lineTo(bx - px2, cy - py2); ctx.closePath();
      }
      ctx.fill();
    }
    ctx.restore();
    // glowing edges
    edgeLine(ctx, cave, cave.top, i0, i1, cam, 0); glowStroke(ctx, pal.edge, 2.2);
    edgeLine(ctx, cave, cave.bot, i0, i1, cam, 0); glowStroke(ctx, pal.edge, 2.2);
  }

  function drawMarkers(ctx, cam, pal, t) {
    var cave = S.cave, k, x, sx;
    // milestone lines
    var k0 = Math.ceil(cam / (ZONE_M * M)), k1 = Math.floor((cam + W) / (ZONE_M * M));
    for (k = Math.max(1, k0); k <= k1; k++) {
      x = k * ZONE_M * M; sx = x - cam;
      var ty = cave.at(cave.top, x), by = cave.at(cave.bot, x);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (k === FINAL) {
        // the finish line at the heart of the cave
        var pu = 0.6 + 0.4 * Math.sin(t * 5);
        ctx.strokeStyle = 'rgba(255,209,102,' + (0.35 * pu) + ')'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(sx, ty); ctx.lineTo(sx, by); ctx.stroke();
        ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.moveTo(sx, ty); ctx.lineTo(sx, by); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        TA.text(ctx, 'THE HEART', sx, ty + 20, 14, '#ffd166', 'center', '900');
        TA.text(ctx, (k * ZONE_M) + ' m', sx, by - 16, 12, '#ffe9b0', 'center', '800');
        continue;
      }
      ctx.strokeStyle = rgb(zoneOf(k).edge, 0.4); ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(sx, ty); ctx.lineTo(sx, by); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      TA.text(ctx, k < FINAL ? 'ZONE ' + (k + 1) : 'BEYOND ' + (k - FINAL + 1), sx, by - 30, 11, rgb(lighten(zoneOf(k).edge, 0.4), 0.85), 'center', '900');
      TA.text(ctx, (k * ZONE_M) + ' m', sx, by - 16, 12, rgb(lighten(zoneOf(k).edge, 0.4), 0.85), 'center', '800');
    }
    // your best distance
    if (S.bestDist > 30) {
      x = S.bestDist * M; sx = x - cam;
      if (sx > -10 && sx < W + 10) {
        var ty2 = cave.at(cave.top, x), by2 = cave.at(cave.bot, x);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,226,122,' + (0.45 + 0.2 * Math.sin(t * 6)) + ')'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.moveTo(sx, ty2); ctx.lineTo(sx, by2); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        TA.text(ctx, 'BEST', sx, ty2 + 16, 12, '#ffe27a', 'center', '900');
      }
    }
  }

  function drawGates(ctx, cam, pal, t) {
    var cave = S.cave, d = S.p.d;
    for (var k = 0; k < cave.gates.length; k++) {
      var gt = cave.gates[k], sx = gt.x - cam;
      if (sx < -30 || sx > W + 30) continue;
      var c = gateC(gt, d), ty = cave.at(cave.top, gt.x) - 8, by = cave.at(cave.bot, gt.x) + 8;
      var y1 = c - gt.half, y2 = c + gt.half, col = pal.crys;
      ctx.save();
      for (var s = 0; s < 2; s++) {
        var a = s ? y2 : ty, b = s ? by : y1;
        if (b - a < 2) continue;
        ctx.fillStyle = rgb(col, 0.2);
        ctx.fillRect(sx - GT, a, GT * 2, b - a);
        ctx.beginPath(); ctx.rect(sx - GT, a, GT * 2, b - a);
        glowStroke(ctx, col, 1.6);
        // facets
        ctx.strokeStyle = rgb(lighten(col, 0.5), 0.35); ctx.lineWidth = 1;
        ctx.beginPath();
        for (var fy = a + 6; fy < b - 6; fy += 16) { ctx.moveTo(sx - GT, fy); ctx.lineTo(sx + GT, fy + 8); }
        ctx.stroke();
      }
      // bright caps on the opening edges
      ctx.globalCompositeOperation = 'lighter';
      var pulse = 0.6 + 0.4 * Math.sin(t * 8 + gt.x);
      [y1, y2].forEach(function (yy, j) {
        glow(ctx, sx, yy, 20, col, 0.8 * pulse);
        ctx.fillStyle = rgb(lighten(col, 0.7));
        ctx.beginPath(); ctx.moveTo(sx - GT - 3, yy); ctx.lineTo(sx, yy + (j ? 7 : -7)); ctx.lineTo(sx + GT + 3, yy); ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    }
  }

  function drawGems(ctx, cam, pal, t) {
    var cave = S.cave;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < cave.gems.length; k++) {
      var gm = cave.gems[k], sx = gm.x - cam;
      if (gm.got || sx < -20 || sx > W + 20) continue;
      if (gm.gate) gm.y = gateC(gm.gate, S.p.d);
      var bob = Math.sin(t * 3 + gm.ph) * 1.5, spin = Math.cos(t * 3.2 + gm.ph);
      var a = gm.miss ? 0.3 : 1;
      if (gm.kind === 'orb') {
        // shield orb: a ringed bubble with a cross of light
        var oy = gm.y + bob, pr = 9 + Math.sin(t * 5 + gm.ph) * 1.2;
        glow(ctx, sx, oy, 26, [127, 240, 255], 0.8 * a);
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#bff6ff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(sx, oy, pr, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = 'rgba(127,240,255,0.7)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse ? ctx.ellipse(sx, oy, pr + 5, (pr + 5) * 0.32, t * 2, 0, 6.283) : ctx.arc(sx, oy, pr + 5, 0, 6.283); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 1, oy - 4.5, 2, 9); ctx.fillRect(sx - 4.5, oy - 1, 9, 2);
        ctx.globalAlpha = 1;
        continue;
      }
      var gcol = gm.kind === 'gold' ? [255, 209, 102] : pal.gem;
      glow(ctx, sx, gm.y + bob, gm.kind === 'gold' ? 21 : 17, gcol, 0.75 * a);
      ctx.globalAlpha = a;
      ctx.fillStyle = rgb(lighten(gcol, 0.35));
      var w = 5.5 * (0.35 + 0.65 * Math.abs(spin));
      ctx.beginPath(); ctx.moveTo(sx, gm.y + bob - 7.5); ctx.lineTo(sx + w, gm.y + bob); ctx.lineTo(sx, gm.y + bob + 7.5); ctx.lineTo(sx - w, gm.y + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.moveTo(sx, gm.y + bob - 4); ctx.lineTo(sx + w * 0.4, gm.y + bob); ctx.lineTo(sx, gm.y + bob + 1); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawBats(ctx, cam, pal, t) {
    var cave = S.cave, d = S.p.d;
    for (var k = 0; k < cave.bats.length; k++) {
      var b = cave.bats[k], sx = b.x - cam;
      if (sx < -30 || sx > W + 30) continue;
      var by = batY(b, d), flap = Math.sin(t * 16 + b.ph * 3), wy = flap * 7;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, sx, by, 26, pal.crys, 0.35);
      ctx.restore();
      ctx.save(); ctx.translate(sx, by);
      // wings: two scalloped membranes
      ctx.fillStyle = rgb(scaleC(pal.rock, 0.5));
      ctx.strokeStyle = rgb(lighten(pal.crys, 0.2), 0.9); ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.beginPath();
        ctx.moveTo(sd * 3, -2);
        ctx.quadraticCurveTo(sd * 10, -6 - wy, sd * 19, -3 - wy * 1.2);
        ctx.lineTo(sd * 15, 1 - wy * 0.5); ctx.lineTo(sd * 12, -1 - wy * 0.4); ctx.lineTo(sd * 8, 3 - wy * 0.2);
        ctx.lineTo(sd * 3, 3);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // body and ears
      ctx.fillStyle = rgb(lighten(pal.rock, 0.12));
      ctx.beginPath(); ctx.ellipse ? ctx.ellipse(0, 0.5, 5.5, 7, 0, 0, 6.283) : ctx.arc(0, 0, 6, 0, 6.283); ctx.fill();
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(-3, -10); ctx.lineTo(-1, -6); ctx.moveTo(4, -5); ctx.lineTo(3, -10); ctx.lineTo(1, -6); ctx.stroke();
      // glowing eyes
      ctx.fillStyle = rgb(lighten(pal.crys, 0.5));
      ctx.beginPath(); ctx.arc(-2, -1.5, 1.3, 0, 6.283); ctx.arc(2, -1.5, 1.3, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  function drawGlider(ctx, cam, pal, t) {
    var p = S.p, i;
    // spark trail along the walls you skimmed
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (i = 1; i < S.sparks.length; i++) {
      var s0 = S.sparks[i - 1], s1 = S.sparks[i];
      if (s0.k !== s1.k || Math.abs(s1.x - s0.x) > 30) continue;
      ctx.strokeStyle = 'rgba(255,240,190,' + (0.9 * s1.a) + ')'; ctx.lineWidth = 1 + 2.2 * s1.a;
      ctx.beginPath(); ctx.moveTo(s0.x - cam, s0.y); ctx.lineTo(s1.x - cam, s1.y); ctx.stroke();
      ctx.strokeStyle = rgb(pal.edge, 0.35 * s1.a); ctx.lineWidth = 7 * s1.a;
      ctx.stroke();
    }
    ctx.restore();
    if (S.dead) {
      // wreckage
      ctx.save(); ctx.fillStyle = '#e9f6ff';
      for (i = 0; i < S.debris.length; i++) {
        var d = S.debris[i];
        ctx.save(); ctx.translate(d.x - cam, d.y); ctx.rotate(d.r);
        ctx.beginPath(); ctx.moveTo(d.sz, 0); ctx.lineTo(-d.sz, -d.sz * 0.6); ctx.lineTo(-d.sz * 0.5, d.sz * 0.7); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    // ribbon trail
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    var n = S.trail.length;
    for (i = 1; i < n; i++) {
      var a0 = S.trail[i - 1], a1 = S.trail[i], k = i / n;
      ctx.strokeStyle = rgb(lighten(pal.edge, 0.3), 0.5 * k);
      ctx.lineWidth = 1 + 6 * k;
      ctx.beginPath(); ctx.moveTo(a0.x - cam, a0.y); ctx.lineTo(a1.x - cam, a1.y); ctx.stroke();
    }
    ctx.restore();
    var bob = p.hover ? Math.sin(S.time * 5) * 2.5 : 0, y = p.y + bob;
    var ang = Math.atan2(p.vy, speedAt(p.d)) * 0.85;
    var holding = S.wasHold && !S.rescue;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, PX, y, S.graze ? 40 : 30, S.graze ? [255, 240, 190] : pal.edge, 0.85);
    // shields orbit the glider, so you always know how many are left
    for (i = 0; i < S.shields; i++) {
      var oa = t * 2.6 + i * 6.283 / Math.max(1, S.shields), ox = Math.cos(oa) * 17, oy = Math.sin(oa) * 9;
      glow(ctx, PX + ox, y + oy, 7, [127, 240, 255], 0.9);
      ctx.fillStyle = '#e8fdff'; ctx.beginPath(); ctx.arc(PX + ox, y + oy, 1.8, 0, 6.283); ctx.fill();
    }
    if (S.rescue) {
      var ra = 0.55 + 0.35 * Math.sin(t * 30);
      ctx.strokeStyle = 'rgba(191,246,255,' + ra + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(PX, y, 19, 0, 6.283); ctx.stroke();
      glow(ctx, PX, y, 34, [127, 240, 255], 0.5);
    }
    ctx.restore();
    ctx.save();
    ctx.translate(PX, y); ctx.rotate(ang); ctx.scale(1.2, 1.2);
    if (holding) {
      var fl = 9 + Math.random() * 7;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,214,120,0.9)';
      ctx.beginPath(); ctx.moveTo(-6, -2.5); ctx.lineTo(-6 - fl, 0); ctx.lineTo(-6, 2.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgb(pal.edge, 0.7);
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-6 - fl * 1.5, 0); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // delta wing
    ctx.fillStyle = '#f2fbff';
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-9, -8.5); ctx.lineTo(-5, 0); ctx.lineTo(-9, 8.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgb(pal.edge);
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-5, 0); ctx.lineTo(-9, 8.5); ctx.closePath(); ctx.fill();
    // canopy and blinking wingtip lights
    ctx.fillStyle = 'rgba(5,9,26,0.85)';
    ctx.beginPath(); ctx.arc(4, -1.2, 1.9, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(4.6, -1.8, 0.7, 0, 6.283); ctx.fill();
    if (Math.floor(t * 3) % 2 === 0) {
      ctx.fillStyle = '#ff6b8b'; ctx.fillRect(-10, -9.5, 2, 2);
      ctx.fillStyle = '#a3e635'; ctx.fillRect(-10, 7.5, 2, 2);
    }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    var cam = S.p.d - PX, pal = S.pal, t = S.time;
    drawBack(ctx, cam, pal, t);
    // falling drops
    ctx.save(); ctx.fillStyle = rgb(lighten(pal.edge, 0.6), 0.8);
    for (var i = 0; i < S.drops.length; i++) {
      var dr = S.drops[i], sx = dr.x - cam;
      ctx.beginPath(); ctx.ellipse ? ctx.ellipse(sx, dr.y, 1.6, 2.6 + Math.min(4, dr.vy / 120), 0, 0, 6.283) : ctx.arc(sx, dr.y, 2, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    drawCave(ctx, cam, pal, t);
    drawMarkers(ctx, cam, pal, t);
    drawGates(ctx, cam, pal, t);
    drawBats(ctx, cam, pal, t);
    drawGems(ctx, cam, pal, t);
    drawGlider(ctx, cam, pal, t);
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var pal = S.pal, m = S.p.d / M, t = S.time;
    if (S.demo) return;
    var k = S.zone, z = zoneOf(k);
    // progress through this zone, and the zone's goal
    var into = cl((m - k * ZONE_M) / ZONE_M, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, 0, W, 4);
    ctx.fillStyle = rgb(lighten(pal.edge, 0.2)); ctx.fillRect(0, 0, W * into, 4);
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,18,0.45)'; TA.rrect(ctx, W / 2 - 112, 9, 224, 38, 12); ctx.fill();
    TA.text(ctx, (k < FINAL ? 'ZONE ' + (k + 1) + '/' + FINAL + ' · ' : '') + z.name.toUpperCase(), W / 2, 20, 11, rgb(lighten(pal.edge, 0.45), 0.95), 'center', '900');
    TA.text(ctx, Math.floor(m) + ' / ' + (k + 1) * ZONE_M + ' m', W / 2, 36, 14, '#ffffff', 'center', '800');
    ctx.restore();
    // gems
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,18,0.5)'; TA.rrect(ctx, 10, 12, 92, 30, 15); ctx.fill();
    ctx.fillStyle = rgb(lighten(pal.gem, 0.3));
    ctx.beginPath(); ctx.moveTo(28, 18); ctx.lineTo(34, 27); ctx.lineTo(28, 36); ctx.lineTo(22, 27); ctx.closePath(); ctx.fill();
    TA.text(ctx, String(S.gems), 42, 27.5, 16, '#ffffff', 'left', '800');
    // shields
    for (var i = 0; i < MAX_SHIELD; i++) {
      var on = i < S.shields, sx = 22 + i * 19, sy = 56;
      ctx.beginPath(); ctx.arc(sx, sy, 6.5, 0, 6.283);
      ctx.fillStyle = on ? 'rgba(127,240,255,0.85)' : 'rgba(3,6,18,0.5)'; ctx.fill();
      ctx.strokeStyle = on ? '#e8fdff' : 'rgba(191,246,255,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    if (k === 0) TA.text(ctx, 'practice', 76, 56.5, 11, '#bff6ff', 'left', '800');
    else if (S.shields === 0 && Math.floor(t * 3) % 2 === 0) TA.text(ctx, 'no shield', 76, 56.5, 11, '#ff9db0', 'left', '800');
    if (S.gemStreak >= 2) TA.text(ctx, 'streak ' + S.gemStreak, 14, 78, 12, rgb(lighten(pal.gem, 0.4), 0.9), 'left', '700');
    ctx.restore();
    // combo badge
    if (S.chain > 0) {
      var mu = mult(), pop = 1 + Math.max(0, S.badgePop) * 0.35, x = W - 58, y = 32;
      var hot = !!S.graze;
      ctx.save();
      ctx.fillStyle = 'rgba(3,6,18,0.55)'; TA.rrect(ctx, W - 108, 12, 96, 52, 14); ctx.fill();
      ctx.translate(x, y); ctx.scale(pop, pop);
      TA.text(ctx, 'x' + mu, 0, 0, 26, hot ? '#fff6c8' : rgb(lighten(pal.gem, 0.2)), 'center', '900');
      ctx.restore();
      TA.text(ctx, S.chain + (S.chain === 1 ? ' close call' : ' close calls'), x, 50, 11, '#c9d2f2', 'center', '700');
      var fr = cl(S.comboT / COMBO_T, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 98, 58, 76, 3);
      ctx.fillStyle = hot ? '#fff6c8' : (fr < 0.3 && Math.floor(t * 10) % 2 ? '#ff6b8b' : rgb(lighten(pal.gem, 0.2)));
      ctx.fillRect(W - 98, 58, 76 * (hot ? 1 : fr), 3);
    }
    // new-thing callout, with a ring on the thing itself
    if (S.callout) {
      var c = S.callout, ca = cl(c.t / 0.4, 0, 1) * cl((3 - c.t) / 0.15, 0, 1), cam = S.p.d - PX;
      ctx.save(); ctx.globalAlpha = ca;
      // keep the box clear of the thing it points at
      if (c.boxY == null) c.boxY = c.wy != null && c.wy < H * 0.42 ? H - 150 : 92;
      var by0 = c.boxY;
      ctx.fillStyle = 'rgba(3,6,18,0.72)'; TA.rrect(ctx, W / 2 - 165, by0, 330, 50, 14); ctx.fill();
      ctx.strokeStyle = rgb(lighten(pal.edge, 0.3), 0.7); ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, c.title, W / 2, by0 + 16, 17, '#ffffff', 'center', '900');
      TA.text(ctx, c.sub, W / 2, by0 + 36, 12, '#c9d2f2', 'center', '700');
      if (c.wy != null) {
        var px = c.wx - cam, rr = 22 + 5 * Math.sin(t * 9);
        if (px > -20 && px < W + 20) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.arc(px, c.wy, rr, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }
    // zone banner
    if (S.banner) {
      var b = S.banner, T = b.big ? 3.6 : 3, a = cl(b.t / 0.5, 0, 1) * cl((T - b.t) / 0.2, 0, 1), sc = 1 + Math.max(0, b.t - (T - 0.3)) * 1.2;
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(W / 2, H * 0.34); ctx.scale(sc, sc);
      TA.text(ctx, b.title, 0, 0, b.big ? 44 : 40, b.big ? '#ffd166' : '#ffffff', 'center', '900');
      TA.text(ctx, b.sub, 0, 34, 17, rgb(lighten(pal.edge, 0.3)), 'center', '800');
      if (b.goal) TA.text(ctx, b.goal, 0, 58, 13, '#d7defa', 'center', '700');
      ctx.restore();
    }
    // start hints
    if (S.p.hover && !S.dead) {
      var al = 0.65 + 0.35 * Math.sin(t * 6);
      ctx.save(); ctx.globalAlpha = al;
      TA.text(ctx, 'Hold to rise', PX + 96, S.p.y + 44, 18, '#ffffff', 'center', '800');
      TA.text(ctx, 'let go to fall', PX + 96, S.p.y + 66, 13, '#b9c2e6', 'center', '700');
      ctx.restore();
    } else if (m > 30 && m < 120 && !S.dead) {
      ctx.save(); ctx.globalAlpha = cl((120 - m) / 20, 0, 1) * cl((m - 30) / 10, 0, 1) * 0.9;
      TA.text(ctx, 'Skim the walls for combo points', W / 2, H - 26, 13, '#d7defa', 'center', '700');
      ctx.restore();
    }
  }

  /* ---------- wire up ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__caveGlider = {
      S: function () { return S; }, Cave: Cave, phys: phys, speedAt: speedAt, gapAt: gapAt, padAt: padAt, gateC: gateC, batY: batY, zoneOf: zoneOf,
      K: { W: W, H: H, PX: PX, DX: DX, STEP: STEP, HOVER_T: HOVER_T, R: R, BR: BR, GRAV: GRAV, LIFT: LIFT, VUP: VUP, VDOWN: VDOWN, NEAR: NEAR, CARVE: CARVE, M: M, ZONE_M: ZONE_M, FINAL: FINAL }
    };
  }
  TA.run({
    slug: 'cave-glider', width: W, height: H, maxScale: 1.25, waitForInput: true,
    coachAt: 0.16,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new cave every flight: 8 zones to the heart, then the endless Beyond.' },
      { id: 'daily', label: "Today's run", hint: 'The same cave for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g, false); },
    update: function (g, dt, raw) {
      if (!S) return;
      S.time += raw;
      if (S.dead) { deadUpdate(g, dt, raw); return; }
      // short slow-motion moments: a shield save, or a new thing to meet
      if (S.slowT > 0) {
        S.slowT -= raw;
        g.timeScale = S.slowT > 0 ? S.slowTo + (1 - S.slowTo) * (1 - cl(S.slowT / 0.3, 0, 1)) : 1;
      }
      var hold = !!(g.ptr.down || g.keys.Space || g.keys.ArrowUp || g.keys.KeyW);
      stepWorld(g, dt, hold);
    },
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.time += dt;
      if (g.state() === 'ready') {
        if (!S.demo) newRun(g, true);
        stepWorld(g, dt, false);
      } else if (S.dead) {
        updateDebris(dt);
        visualTick(dt);
      }
    }
  });
})();
