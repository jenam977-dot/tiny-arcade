/* Cave Glider — one-touch flight through an endless glowing cave.
   Hold to rise, let go to fall. Skim the walls for close-call combos, follow
   risky gem lines, and see how deep you can go. The cave is carved around a
   "ghost" pilot that flies with exactly the player's physics, so a passable
   line always exists. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 480, H = 640, PX = 120;          // world size; the glider sits at screen x = PX
  var DX = 6;                               // cave wall sample spacing (px)
  var STEP = 1 / 120;                       // fixed physics step
  var HOVER_T = 1.4;                        // the glider hovers this long at the start unless you press
  var R = 8;                                // glider hit radius
  var GRAV = 1150, LIFT = 1250, VUP = 330, VDOWN = 380;
  var NEAR = 15, NEAR_OUT = 19;             // close-call clearance (px beyond the hit radius)
  var COMBO_T = 2.8, MAX_MULT = 10;
  var CARVE = R + 10;                       // the ghost line keeps at least this much room from every wall
  var HUG = R + 12;                         // gem lines run this close to a wall
  var GT = 7;                               // half thickness of a crystal gate
  var M = 10;                               // pixels per metre
  var ZONE_M = 500;
  var cl = TA.clamp, lerp = TA.lerp;

  /* ---------- difficulty by distance (d in px) ---------- */
  function speedAt(d) { return 200 + 150 * (1 - Math.exp(-d / M / 1800)); }
  function diffAt(d) { return 1 - Math.exp(-d / M / 1500); }
  function gapAt(d) { return 125 + 165 * Math.exp(-d / M / 1300); }
  function padAt(d) { return 14 + 26 * Math.exp(-d / M / 1500); }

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
    this.top = []; this.bot = []; this.gy = []; this.base = 0; this.n = 0;
    this.pillars = []; this.gates = []; this.gems = [];
    this.gh = { d: 0, y: H / 2, vy: 0, hover: true, t: 0 };
    this.tape = []; this.steps = 0;
    this.hold = false; this.lock = 0; this.ty = H / 2; this.seg = 820;
    this.f = 0.5; this.fT = 0.5; this.fSeg = 700; this.gm = 1; this.gmT = 1; this.gmSeg = 900;
    this.hug = 0; this.hugAge = 0; this.hugSide = -1; this.hugCool = 1150; this.hugLine = null;
    this.nextFeat = 2600 + rng() * 500;
    this.ph = [rng() * 100, rng() * 100, rng() * 100, rng() * 100];
    this.minGhost = 1e9;
  }
  Cave.prototype.at = function (arr, x) {
    var i = Math.floor(x / DX), k = x / DX - i, a = i - this.base;
    if (a < 0) a = 0, k = 0;
    if (a + 1 >= arr.length) return arr[arr.length - 1];
    return arr[a] + (arr[a + 1] - arr[a]) * k;
  };
  Cave.prototype.ensure = function (x) { while (this.n * DX <= x) this.stepGhost(); };
  Cave.prototype.stepGhost = function () {
    var gh = this.gh, pd = gh.d, py = gh.y;
    if (this.lock > 0) this.lock -= STEP;
    else if (!gh.hover) {
      // time-optimal switching toward the target, with human-length presses (0.1 s minimum)
      var a = gh.vy < 0 ? GRAV : LIFT, stopY = gh.y + gh.vy * Math.abs(gh.vy) / (2 * a);
      var want = stopY > this.ty, vcap = lerp(165, VUP, diffAt(gh.d));
      // early on the ghost flies gently, so the cave bends gently; it gets bolder with depth
      if (want && gh.vy < -vcap) want = false;
      else if (!want && gh.vy > vcap) want = true;
      if (want !== this.hold) { this.hold = want; this.lock = 0.1; }
    }
    if (this.tapeOn) this.tape.push(this.hold ? 1 : 0);
    this.steps++;
    phys(gh, this.hold);
    while (this.n * DX <= gh.d) {
      var x = this.n * DX, k = (x - pd) / ((gh.d - pd) || 1);
      this.emit(py + (gh.y - py) * k);
    }
  };
  Cave.prototype.newTarget = function (G, d) {
    var rng = this.rng, diff = diffAt(d), f = this.f;
    var lo = 58 + f * G, hi = H - 58 - (1 - f) * G;
    if (lo > hi) lo = hi = H / 2;
    var amp = lerp(110, 330, diff), t = this.ty + rng.range(-amp, amp);
    if (rng() < 0.2 + 0.3 * diff) t = rng() < 0.5 ? lo : hi;   // a full swoop to one edge
    this.ty = cl(t, lo, hi);
    this.seg = rng.range(210, 520) * lerp(1, 0.55, diff);
  };
  Cave.prototype.emit = function (y) {
    var rng = this.rng, i = this.n, x = i * DX, b = this.base;
    var pad = padAt(x);
    if ((this.gmSeg -= DX) <= 0) { this.gmT = rng.range(0.86, 1.16); this.gmSeg = rng.range(300, 760); }
    this.gm += (this.gmT - this.gm) * 0.02;
    var G = gapAt(x) * this.gm;
    if ((this.seg -= DX) <= 0) this.newTarget(G, x);
    // gem lines: the ghost hugs one wall for a stretch and leaves gems on its line
    if (this.hug > 0) {
      this.hug -= DX; this.hugAge += DX;
      if (this.hug <= 0) this.hugLine = null;
    } else if ((this.hugCool -= DX) <= 0) {
      this.hug = rng.range(240, 430); this.hugAge = 0;
      this.hugSide = y < H / 2 ? (rng() < 0.7 ? -1 : 1) : (rng() < 0.7 ? 1 : -1);
      this.hugCool = rng.range(650, 1300) * lerp(1, 0.7, diffAt(x));
      this.hugLine = { n: 0, got: 0, miss: false, done: false };
    }
    var fMin = (R + pad) / G, fHug = HUG / G, fT;
    if (this.hug > 0) fT = this.hugSide < 0 ? fHug : 1 - fHug;
    else {
      if ((this.fSeg -= DX) <= 0) { this.fT = rng.range(0.25, 0.75); this.fSeg = rng.range(200, 600); }
      fT = cl(this.fT, fMin, 1 - fMin);
    }
    this.f = cl(this.f + (fT - this.f) * 0.05, fHug, 1 - fHug);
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
    this.top.push(top); this.bot.push(bot); this.gy.push(y);
    this.n++;
    if (this.hugLine && this.hugAge > 90 && this.hug > 30 && i % 6 === 0) {
      this.gems.push({ x: x, y: y, line: this.hugLine, got: false, miss: false, ph: hash(i) * 6 });
      this.hugLine.n++;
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
  Cave.prototype.feature = function (x0) {
    var rng = this.rng, m = x0 / M, diff = diffAt(x0);
    this.nextFeat = x0 + rng.range(380, 680) * lerp(1, 0.62, diff);
    if (m < 260) return;
    if (m >= 900 && rng() < 0.42 && this.makeGate(x0)) return;
    if (rng() < lerp(0.6, 0.92, diff)) this.makePillar(x0);
  };
  Cave.prototype.minDist = function (pts, test) {
    var o = { d2: 1e12, x: 0, y: 0 }, best = 1e9;
    for (var i = 0; i < pts.length; i += 2) { var v = test(pts[i], pts[i + 1], o); if (v < best) best = v; }
    return best;
  };
  Cave.prototype.makePillar = function (x0) {
    var rng = this.rng, m = x0 / M, w = rng.range(34, 64), xe = x0 + w;
    var gr = this.ghostRange(x0 - CARVE - 6, xe + CARVE + 6);
    var topMax = -1e9, botMin = 1e9;
    for (var x = x0; x <= xe; x += DX) { topMax = Math.max(topMax, this.at(this.top, x)); botMin = Math.min(botMin, this.at(this.bot, x)); }
    var padP = 12 + 16 * Math.exp(-m / 1500);
    var side = (gr.min - topMax) > (botMin - gr.max) ? -1 : 1;
    if (rng() < 0.22) side = -side;
    var tip = side < 0 ? gr.min - (R + padP) : gr.max + (R + padP);
    if (rng() < 0.3) tip += side * rng.range(0, 16);               // not every spike reaches all the way
    // leave a fair squeeze between the tip and the far wall: roomy early, tighter deeper down
    var squeeze = lerp(110, 62, diffAt(x0));
    tip = side < 0 ? Math.min(tip, botMin - squeeze) : Math.max(tip, topMax + squeeze);
    var tx = x0 + w * rng.range(0.38, 0.62), j1 = rng.range(-4, 4), j2 = rng.range(-4, 4);
    var wl = this.at(side < 0 ? this.top : this.bot, x0), wr = this.at(side < 0 ? this.top : this.bot, xe);
    var pl = null;
    for (var tries = 0; tries < 14; tries++) {
      var protr = side < 0 ? tip - topMax : botMin - tip;
      if (protr < 20) return false;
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
    if (!pl) return false;
    this.pillars.push(pl);
    if (pl.protr > 36 && rng() < 0.65) {
      var line = { n: 1, got: 0, miss: false, done: false };
      this.gems.push({ x: tx, y: this.at(this.gy, tx), line: line, got: false, miss: false, ph: rng() * 6 });
    }
    return true;
  };
  Cave.prototype.makeGate = function (gx) {
    var rng = this.rng, m = gx / M;
    var half = R + 22 + 12 * Math.exp(-m / 2000);
    var c0 = this.at(this.gy, gx), tp = -1e9, bt = 1e9;
    for (var x = gx - GT; x <= gx + GT; x += 2) { tp = Math.max(tp, this.at(this.top, x)); bt = Math.min(bt, this.at(this.bot, x)); }
    var up = c0 - half - tp, dn = bt - c0 - half;
    if (up < -4 || dn < -4) return false;
    var s = dn > up ? 1 : -1, roomS = s > 0 ? dn : up, roomO = s > 0 ? up : dn;
    var ph = rng.range(0, lerp(0.25, 1.25, diffAt(gx)));
    var A = rng.range(40, 100);
    A = Math.min(A, (roomS + 10) / (Math.cos(ph) + 1), (roomO + 10) / Math.max(0.05, 1 - Math.cos(ph)));
    var gt = { x: gx, c0: c0, A: A, s: s, ph: ph, k: Math.PI * 2 / rng.range(380, 640), half: half, passed: false };
    var gr = this.ghostRange(gx - GT - CARVE - 6, gx + GT + CARVE + 6);
    for (var tries = 0; tries < 8; tries++) {
      if (gt.A < 22) return false;
      var md = this.minDist(gr.pts, function (px, py, o) {
        o.d2 = 1e12;
        var c = gateC(gt, px);
        if (rectHit(px, py, gt.x - GT, -400, gt.x + GT, c - gt.half, o) || rectHit(px, py, gt.x - GT, c + gt.half, gt.x + GT, H + 400, o)) return -1;
        return Math.sqrt(o.d2);
      });
      if (md >= R + 7) break;
      gt.A *= 0.75;
      if (tries === 7) return false;
    }
    this.gates.push(gt);
    var line = { n: 1, got: 0, miss: false, done: false };
    this.gems.push({ x: gx, y: c0, gate: gt, line: line, got: false, miss: false, ph: rng() * 6 });
    return true;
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
    if (inside) { o.x = d; o.y = y; return -R - inside; }
    return Math.sqrt(o.d2) - R;
  };
  Cave.prototype.trim = function (d) {
    if (this.keep) return;
    var cut = Math.floor((d - PX - 80) / DX) - this.base;
    if (cut > 240) {
      this.top.splice(0, cut); this.bot.splice(0, cut); this.gy.splice(0, cut); this.base += cut;
      var lim = d - PX - 100;
      this.pillars = this.pillars.filter(function (p) { return p.x1 > lim; });
      this.gates = this.gates.filter(function (p) { return p.x > lim; });
      this.gems = this.gems.filter(function (p) { return p.x > lim; });
    }
  };

  /* ---------- zones: the cave changes colour every 500 m ---------- */
  var ZONES = [
    { name: 'Glow Caves', edge: [94, 242, 255], rock: [14, 26, 60], gem: [255, 226, 122], crys: [255, 92, 214], bg: [5, 9, 26] },
    { name: 'Amethyst Hollow', edge: [196, 124, 255], rock: [32, 16, 60], gem: [125, 249, 255], crys: [255, 214, 102], bg: [10, 5, 26] },
    { name: 'Ember Deep', edge: [255, 154, 64], rock: [54, 20, 14], gem: [125, 249, 255], crys: [255, 90, 120], bg: [18, 6, 8] },
    { name: 'Moss Grotto', edge: [104, 255, 170], rock: [10, 44, 34], gem: [255, 132, 210], crys: [255, 226, 122], bg: [3, 16, 14] },
    { name: 'Coral Vault', edge: [255, 106, 146], rock: [52, 14, 34], gem: [255, 236, 140], crys: [120, 230, 255], bg: [18, 4, 14] },
    { name: 'Frost Rift', edge: [160, 216, 255], rock: [20, 34, 64], gem: [255, 178, 92], crys: [255, 104, 220], bg: [6, 10, 24] },
    { name: 'Sun Vein', edge: [255, 222, 96], rock: [48, 36, 10], gem: [196, 132, 255], crys: [110, 240, 255], bg: [16, 12, 3] },
    { name: 'Void Heart', edge: [255, 78, 92], rock: [44, 8, 16], gem: [140, 255, 214], crys: [255, 214, 102], bg: [12, 2, 6] }
  ];
  function zoneOf(k) { return ZONES[k % ZONES.length]; }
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
      zone: 0, pal: copyPal(ZONES[0]), banner: null, mileNext: ZONE_M,
      trail: [], sparks: [], drops: [], debris: [], motes: motes,
      lastM: -1, dripT: 1.5 + Math.random() * 2, tickT: 0, thrustT: 0,
      bestDist: demo ? 0 : TA.store.get(bestDistKey(g), 0) || 0, passedBest: false, record: false
    };
    S.cave.ensure(W + 600);
    if (!demo) { g.stat('dist', '0 m'); }
  }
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
      phys(p, hold); S.steps++;
      var c = cave.clear(p.d, p.y, NP);
      S.lc = c; S.nx = NP.x; S.ny = NP.y;
      if (c < 0) { crashed = true; break; }
    }
    if (crashed) { crash(g); return; }
    var cam = p.d - PX, m = p.d / M, speed = speedAt(p.d);

    /* thrust */
    if (hold && !S.wasHold) {
      g.fx.spray(PX - 9, p.y + 3, rgb(lighten(pal.edge, 0.4)), 5, Math.PI * 0.82, 0.7, 150, 0);
      if (S.thrustT <= 0) { tone({ noise: true, f: 500, f2: 1500, d: 0.09, v: 0.045, hp: true }); S.thrustT = 0.12; }
    }
    if (S.thrustT > 0) S.thrustT -= dt;
    S.wasHold = hold;
    S.holdT = hold ? S.holdT + dt : 0;

    /* close calls: skim a wall without touching it */
    var lc = S.lc;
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
      if (dd < R + 10) collectGem(g, gm);
      else if (gm.x < p.d - 26) {
        gm.miss = true; gm.line.miss = true;
        if (S.gemStreak >= 3) g.fx.text(PX, p.y + 30, 'streak lost', '#8d96c4', 12);
        S.gemStreak = 0;
      }
    }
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
    S.gems++; S.gemStreak++; if (S.gemStreak > S.bestStreak) S.bestStreak = S.gemStreak;
    var mu = mult(), pts = 15 * mu + 2 * Math.min(20, S.gemStreak);
    S.bonus += pts;
    if (S.chain > 0) S.comboT = COMBO_T;
    var col = rgb(S.pal.gem), sx = gm.x - (S.p.d - PX);
    g.fx.burst(sx, gm.y, col, 10, 170, 2.4, 0.4);
    g.fx.ring(sx, gm.y, col, 22, 0.25);
    g.fx.text(sx + 8, gm.y - 18, '+' + pts, col, 13);
    sfx(g, 'coin', Math.min(13, S.gemStreak));
    var ln = gm.line;
    if (!ln.done && ln.n >= 3 && ln.got === ln.n && !ln.miss) {
      ln.done = true;
      var lp = 40 * mu; S.bonus += lp;
      g.fx.text(W / 2, H * 0.24, 'PERFECT LINE +' + lp, rgb(lighten(S.pal.gem, 0.3)), 20);
      sfx(g, 'power');
    }
  }

  function milestone(g) {
    var k = Math.round(S.mileNext / ZONE_M);
    S.mileNext += ZONE_M;
    S.zone = k;
    var z = zoneOf(k);
    S.banner = { title: (k * ZONE_M) + ' m', sub: z.name, t: 2.4 };
    if (S.demo) return;
    S.bonus += 100;
    g.fx.flash(rgb(z.edge), 0.22);
    g.fx.ring(PX, S.p.y, rgb(z.edge), 140, 0.6);
    g.fx.text(PX + 40, S.p.y - 40, '+100', rgb(lighten(z.edge, 0.3)), 18);
    [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.28, type: 'triangle', v: 0.12, at: i * 0.07 }); });
    TA.tone({ f: TA.note(7, 196), d: 0.6, type: 'sine', v: 0.14, at: 0.05 });
    g.buzz(20);
  }

  function visualTick(dt) {
    var pal = S.pal, z = zoneOf(S.zone), kk = 1 - Math.exp(-2.2 * dt);
    for (var key in pal) for (var c = 0; c < 3; c++) pal[key][c] += (z[key][c] - pal[key][c]) * kk;
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    for (var i = S.sparks.length - 1; i >= 0; i--) { S.sparks[i].a -= dt * 1.8; if (S.sparks[i].a <= 0) S.sparks.splice(i, 1); }
  }
  function ambient(g, dt) {
    var p = S.p, cam = p.d - PX, pal = S.pal;
    visualTick(dt);
    S.trail.push({ x: p.d, y: p.y });
    if (S.trail.length > 26) S.trail.shift();
    var i;
    if (S.sparks.length > 160) S.sparks.splice(0, S.sparks.length - 160);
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
      g.over({
        title: S.record ? 'New record!' : 'Crashed!',
        message: S.record ? 'You flew ' + m + ' m, deeper than ever before.' : 'You flew ' + m + ' m through ' + zoneOf(S.zone).name + '.',
        stats: [['Distance', m + ' m'], ['Gems', S.gems], ['Best combo', S.bestChain]],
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
    // floating motes
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.motes.length; i++) {
      var mo = S.motes[i], x = ((mo.x - cam * mo.z) % (W + 40) + W + 40) % (W + 40) - 20;
      var y = mo.y + Math.sin(t * 0.7 + mo.ph) * 8;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 2 + mo.ph * 3);
      ctx.fillStyle = rgb(lighten(pal.edge, 0.4));
      ctx.fillRect(x, y, mo.r * (1 + mo.z * 3), mo.r);
    }
    ctx.restore();
  }

  function wallPath(ctx, cave, arr, i0, i1, cam, edgeY) {
    ctx.beginPath();
    ctx.moveTo(i0 * DX - cam, edgeY);
    for (var i = i0; i <= i1; i++) ctx.lineTo(i * DX - cam, arr[i - cave.base]);
    ctx.lineTo(i1 * DX - cam, edgeY);
    ctx.closePath();
  }
  function edgeLine(ctx, cave, arr, i0, i1, cam, off) {
    ctx.beginPath();
    for (var i = i0; i <= i1; i++) {
      var y = arr[i - cave.base] + (off ? off * (0.7 + 0.3 * Math.sin(i * 0.37)) : 0);
      if (i === i0) ctx.moveTo(i * DX - cam, y); else ctx.lineTo(i * DX - cam, y);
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
      ctx.strokeStyle = rgb(zoneOf(k).edge, 0.35); ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(sx, ty); ctx.lineTo(sx, by); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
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
      glow(ctx, sx, gm.y + bob, 17, pal.gem, 0.75 * a);
      ctx.globalAlpha = a;
      ctx.fillStyle = rgb(lighten(pal.gem, 0.35));
      var w = 5.5 * (0.35 + 0.65 * Math.abs(spin));
      ctx.beginPath(); ctx.moveTo(sx, gm.y + bob - 7.5); ctx.lineTo(sx + w, gm.y + bob); ctx.lineTo(sx, gm.y + bob + 7.5); ctx.lineTo(sx - w, gm.y + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.moveTo(sx, gm.y + bob - 4); ctx.lineTo(sx + w * 0.4, gm.y + bob); ctx.lineTo(sx, gm.y + bob + 1); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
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
    var holding = S.wasHold;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, PX, y, S.graze ? 40 : 30, S.graze ? [255, 240, 190] : pal.edge, 0.85);
    ctx.restore();
    ctx.save();
    ctx.translate(PX, y); ctx.rotate(ang);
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
    ctx.fillStyle = 'rgba(5,9,26,0.85)';
    ctx.beginPath(); ctx.arc(4, -1.2, 1.9, 0, 6.283); ctx.fill();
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
    drawGems(ctx, cam, pal, t);
    drawGlider(ctx, cam, pal, t);
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var pal = S.pal, m = S.p.d / M, t = S.time;
    if (S.demo) return;
    // progress to the next 500 m
    var into = (m % ZONE_M) / ZONE_M;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, 0, W, 3);
    ctx.fillStyle = rgb(lighten(pal.edge, 0.2)); ctx.fillRect(0, 0, W * into, 3);
    // gems
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,18,0.5)'; TA.rrect(ctx, 10, 12, 92, 30, 15); ctx.fill();
    ctx.fillStyle = rgb(lighten(pal.gem, 0.3));
    ctx.beginPath(); ctx.moveTo(28, 18); ctx.lineTo(34, 27); ctx.lineTo(28, 36); ctx.lineTo(22, 27); ctx.closePath(); ctx.fill();
    TA.text(ctx, String(S.gems), 42, 27.5, 16, '#ffffff', 'left', '800');
    if (S.gemStreak >= 2) TA.text(ctx, 'streak ' + S.gemStreak, 16, 54, 12, rgb(lighten(pal.gem, 0.4), 0.9), 'left', '700');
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
    // milestone banner
    if (S.banner) {
      var b = S.banner, a = cl(b.t / 0.5, 0, 1) * cl((2.4 - b.t) / 0.2, 0, 1), sc = 1 + Math.max(0, b.t - 2.1) * 1.2;
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(W / 2, H * 0.34); ctx.scale(sc, sc);
      TA.text(ctx, b.title, 0, 0, 40, '#ffffff', 'center', '900');
      TA.text(ctx, b.sub, 0, 34, 16, rgb(lighten(pal.edge, 0.3)), 'center', '800');
      ctx.restore();
    }
    // start hints
    if (S.p.hover && !S.dead) {
      var al = 0.65 + 0.35 * Math.sin(t * 6);
      ctx.save(); ctx.globalAlpha = al;
      TA.text(ctx, 'Hold to rise', PX + 92, S.p.y - 40, 18, '#ffffff', 'center', '800');
      TA.text(ctx, 'let go to fall', PX + 92, S.p.y - 18, 12, '#b9c2e6', 'center', '700');
      ctx.restore();
    } else if (m < 90 && !S.dead) {
      ctx.save(); ctx.globalAlpha = cl((90 - m) / 20, 0, 1) * 0.9;
      TA.text(ctx, 'Skim the walls for combo points', W / 2, H - 26, 13, '#d7defa', 'center', '700');
      ctx.restore();
    }
  }

  /* ---------- wire up ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__caveGlider = {
      S: function () { return S; }, Cave: Cave, phys: phys, speedAt: speedAt, gapAt: gapAt, padAt: padAt, gateC: gateC,
      K: { W: W, H: H, PX: PX, DX: DX, STEP: STEP, HOVER_T: HOVER_T, R: R, GRAV: GRAV, LIFT: LIFT, VUP: VUP, VDOWN: VDOWN, NEAR: NEAR, CARVE: CARVE, M: M }
    };
  }
  TA.run({
    slug: 'cave-glider', width: W, height: H, maxScale: 1.25, waitForInput: true,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new cave every flight. It narrows and speeds up the deeper you go.' },
      { id: 'daily', label: "Today's run", hint: 'The same cave for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g, false); },
    update: function (g, dt, raw) {
      if (!S) return;
      S.time += raw;
      if (S.dead) { deadUpdate(g, dt, raw); return; }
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
