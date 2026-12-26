/* Kite Drift — a calm one-touch kite game over a night city.
   Hold to pull the string and the kite climbs into the wind along its arc;
   let go and it drifts down and out. Wind streams push it sideways, lantern
   streaks grow its tail (which is also its shield), birds and power lines
   end the flight. The course is built around a "guide" kite that flies with
   exactly the player's physics, so a safe line always exists: the lanterns
   mark it. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, lerp = TA.lerp, W = 480, H = 640;   /* the flight itself is simulated in a 480x640 space... */
  var VW = 400, VH = 640, SC = VW / W, OY = VH - H * SC; /* ...drawn at 5/6 size along the bottom of a 400x640 portrait screen; the band on top holds the HUD and callouts */
  var AX = 66, AY = 574, L = 392;          // the flyer's hand (string anchor) and string length
  var KR = 11, BR = 10;                      // kite and bird hit radii
  var HS = 1 / 120;                          // fixed physics step
  var PXM = 12, DAILY_M = 1500;              // pixels per metre, Today's run length
  var WIND = 170, GRAV = 250, PULL = 860, OUT = 270, SINK = 110, DRAGK = Math.exp(-1.9 * HS);
  var FLOOR = 508, XMIN = 26;
  var HORIZON = 14;                          // the guide flies this many seconds ahead of you
  var WARN = 1.6;                            // edge warnings this long before a hazard enters
  var MAX_BOWS = 10;
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166' };
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  /* ---------- difficulty (cam = scrolled distance in px) ---------- */
  /* ---------- legs: named stretches of the flight, each ending at a lantern gate ---------- */
  var LEGS_E = [
    { name: 'Rooftops', end: 200, intro: 'bird' },
    { name: 'Wind Alley', end: 500, intro: 'gust' },
    { name: 'Power Row', end: 850, intro: 'wire' },
    { name: 'Bird Market', end: 1250, intro: 'flock' },
    { name: 'Storm Front', end: 1700 },
    { name: 'Moon Gate', end: 2200, final: true }
  ];
  var LEGS_D = [{ name: 'Harbour Run', end: 300 }, { name: 'Old Town', end: 850 }, { name: 'Finish Stretch', end: 1500, final: true }];
  var DSTEP = [0.02, 0.1, 0.2, 0.32, 0.45, 0.58, 0.72];   /* endless difficulty at each gate */
  var OPEN_LEG = 500, CITY_M = 2200;
  function legsOf(daily) { return daily ? LEGS_D : LEGS_E; }
  function legEnd(i, daily) { var L = legsOf(daily); return i < L.length ? L[i].end : L[L.length - 1].end + OPEN_LEG * (i - L.length + 1); }
  function legStart(i, daily) { return i > 0 ? legEnd(i - 1, daily) : 0; }
  function legIdx(m, daily) { var i = 0; while (m >= legEnd(i, daily) && i < 400) i++; return i; }
  function legName(i, daily) { var L = legsOf(daily); return i < L.length ? L[i].name : 'Open Sky ' + (i - L.length + 1); }
  function diffAt(cam, daily) {
    var m = cam / PXM;
    if (daily) return 0.9 * Math.pow(C(m / DAILY_M, 0, 1), 1.3);   /* a gentle first leg, the same top speed at the finish */
    if (m >= CITY_M) return 0.72 + 0.28 * (1 - Math.exp(-(m - CITY_M) / 1600));
    var i = legIdx(m, false), a = legStart(i, false), b = legEnd(i, false);
    return lerp(DSTEP[i], DSTEP[i + 1], (m - a) / (b - a));
  }
  /* a calm stretch around every gate in Endless: no new birds or pylons from a little before it to just after */
  function nearGate(c0, c1, daily) {
    if (daily) return false;
    var i = legIdx(Math.max(0, c0) / PXM, false);
    for (var k = Math.max(0, i - 1); k <= i + 1; k++) { var gx = legEnd(k, false) * PXM; if (gx > c0 && gx < c1) return true; }
    return false;
  }
  function speedAt(cam, daily) { return 118 + 124 * diffAt(cam, daily); }

  /* ---------- course rng (state lives in S so the course is reproducible) ---------- */
  function rnd(S) {
    S.rs = (S.rs + 0x6d2b79f5) >>> 0;
    var t = S.rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /* ---------- the one physics step: player, guide and tests ---------- */
  function gustForce(gusts, wx, y) {
    var f = 0;
    for (var i = 0; i < gusts.length; i++) {
      var z = gusts[i];
      if (wx > z.x0 && wx < z.x1 && y > z.y0 && y < z.y1) {
        f += z.f * Math.min(1, Math.min(wx - z.x0, z.x1 - wx) / 50) * Math.min(1, Math.min(y - z.y0, z.y1 - y) / 24);
      }
    }
    return f;
  }
  function physStep(k, hold, gf) {
    var rx = k.x - AX, ry = k.y - AY, d = Math.sqrt(rx * rx + ry * ry) || 1, ux = rx / d, uy = ry / d;
    var ax = WIND + gf + OUT * ux, ay = GRAV + OUT * uy;   /* the kite always pulls the line taut */
    if (hold) {
      var th = Math.atan2(-ry, rx);
      var p = PULL * C((1.6 - th) / 0.38, 0, 1);
      ax += p * uy; ay -= p * ux;            // along the arc, up and back toward the flyer
    } else { ax -= SINK * uy; ay += SINK * ux; }   // let go: the kite settles down its arc
    k.vx = (k.vx + ax * HS) * DRAGK; k.vy = (k.vy + ay * HS) * DRAGK;
    k.x += k.vx * HS; k.y += k.vy * HS;
    rx = k.x - AX; ry = k.y - AY; d = Math.sqrt(rx * rx + ry * ry) || 1;
    if (d > L) {
      ux = rx / d; uy = ry / d;
      k.x = AX + ux * L; k.y = AY + uy * L;
      var vr = k.vx * ux + k.vy * uy;
      if (vr > 0) { k.vx -= vr * ux; k.vy -= vr * uy; }
    }
    if (k.y > FLOOR) { k.y = FLOOR; if (k.vy > 0) k.vy = 0; }
    if (k.x < XMIN) { k.x = XMIN; if (k.vx < 0) k.vx = 0; }
  }

  /* power line: pylons at xs (world), tops ys, sag per span. Returns the wire's
     height at world x (the kite must stay above it), or a big number. */
  function wireFloor(w, wx) {
    var xs = w.xs, n = xs.length;
    if (wx < xs[0] - 9 || wx > xs[n - 1] + 9) return 1e9;
    if (wx <= xs[0]) return w.ys[0] - 2;
    for (var i = 0; i < n - 1; i++) {
      if (wx <= xs[i + 1]) {
        var u = (wx - xs[i]) / (xs[i + 1] - xs[i]);
        return w.ys[i] + (w.ys[i + 1] - w.ys[i]) * u + w.sag[i] * 4 * u * (1 - u);
      }
    }
    return w.ys[n - 1] - 2;
  }
  /* smallest clearance between the kite and any hazard (negative = hit).
     vis: optional time; hazards that appear after it are ignored (for bots). */
  var hitRef = null;
  function hazardMargin(S, k, t, cam, vis) {
    var m = 1e9, i;
    hitRef = null;
    for (i = 0; i < S.birds.length; i++) {
      var b = S.birds[i];
      if (t < b.ts || (vis != null && b.ts > vis)) continue;
      var a = t - b.ts, bx = b.x0 - b.v * a - cam;
      if (bx < -40 || bx > W + 80) continue;
      var by = b.y0 + b.A * Math.sin(b.w * a + b.ph);
      var dx = bx - k.x, dy = by - k.y, dd = Math.sqrt(dx * dx + dy * dy) - KR - BR;
      if (dd < m) { m = dd; hitRef = b; }
    }
    var wx = cam + k.x;
    for (i = 0; i < S.wires.length; i++) {
      var w = S.wires[i];
      if (vis != null && w.ts > vis) continue;
      var f = wireFloor(w, wx);
      if (f > 1e8) continue;
      var dm = f - (k.y + KR);
      if (dm < m) { m = dm; hitRef = w; }
    }
    return m;
  }

  /* ---------- the guide kite and course generation ---------- */
  function sIdx(S, n) { return n - S.s0; }
  function guideStep(S) {
    var gd = S.gd, k = gd.k, t = gd.n * HS, diff = diffAt(gd.cam, S.daily);
    while (S.gX < gd.cam + W + 520) genGust(S);
    /* controller: chase a target height with a little lead, never faster than a human */
    gd.tt -= HS;
    if (gd.tt <= 0) {
      var lo = lerp(270, 205, diff), hi = lerp(470, 492, diff);
      gd.ty = lo + rnd(S) * (hi - lo);
      gd.tt = 0.7 + rnd(S) * 2.0;
    }
    gd.sw -= HS;
    var want = k.y + k.vy * 0.3 > gd.ty;
    if (want !== gd.hold && gd.sw <= 0) { gd.hold = want; gd.sw = 0.16; }
    if (S.rec) S.rec.push(gd.hold ? 1 : 0);
    physStep(k, gd.hold, gustForce(S.gusts, gd.cam + k.x, k.y));
    gd.cam += speedAt(gd.cam, S.daily) * HS;
    gd.n++;
    S.sc.push(gd.cam); S.sx.push(k.x); S.sy.push(k.y);
    t = gd.n * HS;
    var fin = S.daily && gd.cam > DAILY_M * PXM - 40;
    /* lanterns sit on the guide's line */
    if (t >= S.nl) {
      if (t > 1.6 && !fin) S.lanterns.push({ x: gd.cam + k.x, y: k.y, got: false, miss: false, ph: rnd(S) * 6.28 });
      S.nl = t + lerp(1.25, 0.95, diff) * (0.85 + rnd(S) * 0.3);
    }
    /* stars at the guide's high points */
    if (gd.pvy < 0 && k.vy >= 0 && k.y < 330 && t >= S.ns && !fin) {
      S.stars.push({ x: gd.cam + k.x, y: k.y - 4, got: false, ph: rnd(S) * 6.28 });
      S.ns = t + 4 + rnd(S) * 4;
    }
    gd.pvy = k.vy;
    /* birds, decided once the guide has flown past their whole flight */
    while (t >= S.nb + 4.4) {
      tryBirds(S, S.nb);
      var bd = diffAt(S.sc[sIdx(S, Math.round(S.nb / HS))], S.daily);
      var bm = S.sc[sIdx(S, Math.round(S.nb / HS))] / PXM;
      S.nb += lerp(2.5, 0.74, bd) * (0.7 + rnd(S) * 0.6) * (bm < LEGS_E[0].end ? 1.45 : 1);   /* fewer birds on the first 200 m, in both modes */
    }
    /* power lines: queued as they come in, decided once the guide has flown past them */
    if (t >= S.nw && gd.cam > (S.daily ? 300 : LEGS_E[1].end + 25) * PXM && !fin) {
      var np = 2 + (rnd(S) < 0.3 + 0.4 * diff ? 1 : 0) + (diff > 0.5 && rnd(S) < 0.3 ? 1 : 0);
      var x0 = Math.max(gd.cam + W + 40, S.wEnd + 200), xs = [x0], tot = 0;
      for (var j = 1; j < np; j++) { var sp = 150 + rnd(S) * 150; if (tot + sp > 700) break; tot += sp; xs.push(x0 + tot); }
      S.pws.push({ ts: t + (x0 - gd.cam - W - 40) / speedAt(gd.cam, S.daily), xs: xs, diff: diff });
      S.wEnd = xs[xs.length - 1];
      S.nw = t + lerp(8, 3.4, diff) * (0.8 + rnd(S) * 0.5);
    }
    while (S.pws.length && gd.cam > S.pws[0].xs[S.pws[0].xs.length - 1] + 20) tryWire(S, S.pws.shift());
  }

  function genGust(S) {
    var diff = diffAt(S.gX, S.daily);
    var gap = lerp(950, 330, diff) * (0.6 + rnd(S) * 0.8);
    var g0 = (S.daily ? 150 : LEGS_E[0].end + 30) * PXM;
    if (S.gX < g0) gap = g0 - S.gX + 200 * rnd(S);
    var x0 = S.gX + gap, len = 230 + rnd(S) * 380;
    var yc = 215 + rnd(S) * 285, hh = 32 + rnd(S) * 30;
    var f = (rnd(S) < 0.5 ? -1 : 1) * (70 + 230 * diff) * (0.7 + rnd(S) * 0.6);
    S.gX = x0 + len;
    if (S.daily && x0 > DAILY_M * PXM + 100) return;
    S.gusts.push({ x0: x0, x1: x0 + len, y0: yc - hh, y1: yc + hh, f: f, ph: rnd(S) * 100 });
  }

  function tryBirds(S, ts) {
    var n0 = Math.round(ts / HS), i0 = sIdx(S, n0);
    if (i0 < 0 || ts - WARN - 0.2 < S.n * HS) return;
    var cam0 = S.sc[i0], diff = diffAt(cam0, S.daily);
    if (S.daily && cam0 > DAILY_M * PXM - W) return;
    if (nearGate(cam0 - 0.4 * W, cam0 + 1.15 * W, S.daily)) return;
    var clr = lerp(52, 34, diff);
    var flock = (S.daily ? diff > 0.22 : cam0 / PXM >= LEGS_E[2].end) && rnd(S) < 0.1 + 0.38 * diff ? 3 + Math.floor(rnd(S) * 3) : 1;
    var v = 18 + rnd(S) * (25 + 60 * diff);
    var A = rnd(S) < 0.5 ? 0 : 8 + rnd(S) * (14 + 40 * diff), w = 1.6 + rnd(S) * 1.6, ph = rnd(S) * 6.28;
    for (var tries = 0; tries < 7; tries++) {
      var size = tries >= 4 ? 1 : flock, y0;
      var te = ts + 1.2 + rnd(S) * 1.6, ie = sIdx(S, Math.round(te / HS));
      if (rnd(S) < 0.55 && ie < S.sy.length) y0 = S.sy[ie] + (rnd(S) < 0.5 ? -1 : 1) * (clr + 6 + rnd(S) * 70);
      else y0 = 185 + rnd(S) * 320;
      y0 = C(y0, 178, 505);
      var list = [];
      for (var j = 0; j < size; j++) {
        var side = j % 2 ? 1 : -1, row = Math.ceil(j / 2);
        list.push({ ts: ts, x0: cam0 + W + 30 + row * 30, v: v, y0: C(y0 + side * row * 20, 170, 510), A: A, w: w, ph: ph, near: false, fl: rnd(S) * 6.28 });
      }
      var ok = true;
      for (j = 0; j < list.length && ok; j++) ok = birdClear(S, list[j], clr);
      if (ok) { for (j = 0; j < list.length; j++) S.birds.push(list[j]); return; }
    }
  }
  function birdClear(S, b, clr) {
    var c2 = clr * clr, n0 = Math.round(b.ts / HS), n1 = S.gd.n;
    for (var n = n0; n <= n1; n += 2) {
      var i = n - S.s0, a = n * HS - b.ts, bx = b.x0 - b.v * a - S.sc[i];
      if (bx < -40) return true;
      var by = b.y0 + b.A * Math.sin(b.w * a + b.ph), dx = bx - S.sx[i], dy = by - S.sy[i];
      if (dx * dx + dy * dy < c2) return false;
    }
    return false; /* not sure it has left: don't place it */
  }

  function tryWire(S, pw) {
    var xs = pw.xs, n = xs.length, clr = lerp(42, 27, pw.diff);
    var i0 = Math.max(0, sIdx(S, Math.round(pw.ts / HS)) - 240), i1 = S.sc.length - 1, i, j;
    if (xs[0] - S.cam - W - 30 < WARN * speedAt(S.cam, S.daily) + 20) return;
    if (nearGate(xs[0] - 260, xs[n - 1] + 200, S.daily)) return;
    var mg = [];
    for (j = 0; j < n; j++) mg.push(0);
    for (i = i0; i <= i1; i++) {
      var wx = S.sc[i] + S.sx[i];
      for (j = 0; j < n; j++) if (Math.abs(wx - xs[j]) < 34 && S.sy[i] > mg[j]) mg[j] = S.sy[i];
    }
    for (var tries = 0; tries < 6; tries++) {
      var w = { ts: pw.ts, xs: xs, ys: [], sag: [], sp: rnd(S) * 6.28 };
      var low = lerp(445, 262, C(pw.diff / 0.45, 0, 1));   /* the first power lines stand low */
      if ((S.wiresN || 0) < 2) low = Math.max(low, 462);   /* and the first two of a run stand lower still */
      for (j = 0; j < n; j++) w.ys.push(C(Math.max(low - rnd(S) * 30, mg[j] + clr + 6 + rnd(S) * (tries < 3 ? 46 : 12)), 262, 494));
      for (j = 0; j < n - 1; j++) w.sag.push(tries < 3 ? 10 + rnd(S) * 30 : 0);
      var ok = true;
      for (i = i0; i <= i1 && ok; i++) {
        var f = wireFloor(w, S.sc[i] + S.sx[i]);
        if (f < 1e8 && S.sy[i] + clr > f) ok = false;
      }
      if (ok) { S.wires.push(w); S.wiresN = (S.wiresN || 0) + 1; return; }
    }
  }

  /* prune what both kites have left behind */
  function prune(S) {
    var cut = S.n - 360;
    if (cut - S.s0 > 600) {
      var k = cut - S.s0;
      S.sc.splice(0, k); S.sx.splice(0, k); S.sy.splice(0, k); S.s0 = cut;
    }
    var c = S.cam;
    S.gusts = S.gusts.filter(function (z) { return z.x1 > c - 60; });
    S.wires = S.wires.filter(function (w) { return w.xs[w.xs.length - 1] > c - 60; });
    S.lanterns = S.lanterns.filter(function (l) { return l.x > c - 80 || (l.got && l.gt < 0.6); });
    S.stars = S.stars.filter(function (s) { return s.x > c - 80; });
    S.birds = S.birds.filter(function (b) { return S.n * HS < b.ts || b.x0 - b.v * (S.n * HS - b.ts) - c > -60; });
  }

  /* ---------- run state ---------- */
  var S, sky = null;
  function newRun(g) {
    var daily = g.mode === 'daily';
    var k0 = { x: AX + L * Math.cos(0.8), y: AY - L * Math.sin(0.8), vx: 0, vy: 0 };
    S = {
      daily: daily, rs: Math.floor(g.rng() * 4294967296) >>> 0,
      k: { x: k0.x, y: k0.y, vx: 0, vy: 0 }, n: 0, cam: 0, acc: 0,
      gd: { k: { x: k0.x, y: k0.y, vx: 0, vy: 0 }, n: 0, cam: 0, hold: false, tt: 0, ty: 330, sw: 0, pvy: 0 },
      sc: [0], sx: [k0.x], sy: [k0.y], s0: 0,
      gusts: [], gX: 0, birds: [], wires: [], lanterns: [], stars: [], pws: [], wEnd: 0,
      nl: 1.0, ns: 5, nb: 3.2, nw: 4,
      rec: DEBUG ? [] : null, force: null,
      hold: false, wasHold: false, tugT: 0, inv: 0, spin: 0,
      bows: 0, streak: 0, bestBows: 0, lanternsGot: 0, starsGot: 0, close: 0, hits: 0,
      phase: 'fly', deadT: 0, m: 0, nextMile: 250, ban: null, intro: 4,
      tail: [], gustNow: 0, bellT: 1.5, bellStep: 4, walk: 0, snap: null, fin: false,
      winds: [],
      leg: 0, seen: {}, call: null, callQ: [], slowT: 0, spare: 1, spareGone: false, crossed: false,
      legCard: 3.2, gateGlow: 0, lastGate: -1, newbie: TA.store.get('tinyarcade_plays_kite-drift', 0) <= 3
    };
    for (var i = 0; i < 12; i++) S.winds.push({ x: Math.random() * W, y: 180 + Math.random() * 340, l: 30 + Math.random() * 60, s: 0.6 + Math.random() * 0.8 });
    while (S.gd.n * HS < HORIZON) guideStep(S);
    g.stat('dist', '0 m'); g.stat('tail', 0);
  }
  function mult() { return 1 + S.bows; }
  var SPARE_M = 850;   /* a spare kite catches the first fall before this distance */
  /* effects are spawned in flight space and shown in screen space */
  var FX = null;
  function X(x) { return x * SC; }
  function Y(y) { return OY + y * SC; }
  function wrapFx(f) {
    return {
      burst: function (x, y, c, n, sp, sz, l) { f.burst(X(x), Y(y), c, n, (sp || 220) * SC, (sz || 3.2) * 0.95, l); },
      spray: function (x, y, c, n, a, spr, sp, gr) { f.spray(X(x), Y(y), c, n, a, spr, sp * SC, (gr || 0) * SC); },
      ring: function (x, y, c, r, l) { f.ring(X(x), Y(y), c, (r || 60) * SC, l); },
      text: function (x, y, str, c, sz) { f.text(C(X(x), 60, VW - 60), Math.max(OY + 20, Y(y)), str, c, Math.round((sz || 18) * 1.05)); }
    };
  }
  /* new things get a short card in the sky band the first time they show */
  var CALLS = {
    bird: { title: 'BIRD', sub: 'Fly over or under it. A hit tears off your tail.', col: COL.pink },
    gust: { title: 'WIND STREAM', sub: 'Blue pushes you forward and down, violet back and up.', col: COL.cyan },
    wire: { title: 'POWER LINE', sub: 'Stay above the glowing wire between the pylons.', col: COL.pink },
    flock: { title: 'FLOCK', sub: 'Several birds at once. Find the gap the lanterns show.', col: COL.gold }
  };
  function callout(g, type) {
    if (S.seen[type]) return;
    S.seen[type] = true;
    S.callQ.push(type);
  }
  function legCardOn() { S.legCard = 3.2; }
  function banner(txt, col, dur) { S.ban = { txt: txt, col: col || '#fff', t: dur || 1.4, max: dur || 1.4 }; }

  /* ---------- sound ---------- */
  var wind = null, windTries = 0;
  function windInit() {
    if (wind || !TA.audioContext || windTries > 3) return;
    windTries++;
    var a = TA.audioContext();
    if (!a || !a.createBufferSource) return;
    try {
      var len = Math.floor(a.sampleRate * 2), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; }
      var src = a.createBufferSource(); src.buffer = buf; src.loop = true;
      var bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.7;
      var gn = a.createGain(); gn.gain.value = 0.0001;
      src.connect(bp); bp.connect(gn); gn.connect(a.destination);
      src.start(0);
      wind = { a: a, bp: bp, g: gn };
    } catch (e) { wind = null; }
  }
  function windSet(level, freq) {
    if (!wind) return;
    try {
      var t = wind.a.currentTime;
      wind.g.gain.setTargetAtTime(TA.isMuted() ? 0 : level, t, 0.18);
      if (freq) wind.bp.frequency.setTargetAtTime(freq, t, 0.25);
    } catch (e) {}
  }
  function chime(step, v) { TA.tone({ f: TA.note(step, 392), d: 0.5, type: 'sine', v: v || 0.12 }); TA.tone({ f: TA.note(step, 392) * 2, d: 0.35, type: 'triangle', v: (v || 0.12) * 0.35, at: 0.02 }); }

  /* ---------- update ---------- */
  function liveStep(g) {
    var hold = S.force ? !!S.force[S.n] : S.hold;
    if (S.phase !== 'fly') hold = false;
    if (hold) S.pressed = true;
    if (!S.pressed && !S.force && S.n * HS < 2.5) { S.k.vx = S.k.vy = 0; hold = false; }   /* hover until the first press */
    var gf = gustForce(S.gusts, S.cam + S.k.x, S.k.y);
    S.gustNow = gf;
    if (S.pressed || S.force || S.n * HS >= 2.5) physStep(S.k, hold, gf);
    S.cam += speedAt(S.cam, S.daily) * HS;
    S.n++;
    S.wasHoldPhys = hold;
  }

  function update(g, dt) {
    var i, k = S.k, t;
    S.hold = !!(g.ptr.down || g.keys.Space || g.keys.ArrowUp || g.keys.KeyW);
    windInit();
    if (S.ban) { S.ban.t -= dt; if (S.ban.t <= 0) S.ban = null; }
    if (S.intro > 0 && g.begun) S.intro -= dt;
    if (S.legCard > 0 && g.begun && S.phase === 'fly') S.legCard -= dt;
    if (S.gateGlow > 0) S.gateGlow -= dt;
    if (S.call) { S.call.t -= dt; if (S.call.t <= 0) S.call = null; }
    if (!S.call && S.callQ.length && S.legCard <= 0.4 && !(S.legCardLate > 0)) {
      var ct = S.callQ.shift();
      S.call = { type: ct, t: 3.0, max: 3.0 };
      TA.tone({ f: 660, f2: 990, d: 0.12, type: 'triangle', v: 0.1 }); TA.tone({ f: 990, d: 0.16, type: 'sine', v: 0.08, at: 0.1 });
      if (S.newbie && (ct === 'bird' || ct === 'wire' || ct === 'flock')) S.slowT = 1.1;
    }
    if (S.slowT > 0) { S.slowT -= dt; g.timeScale = S.slowT > 0 && S.phase === 'fly' ? 0.55 : 1; }
    if (S.inv > 0) S.inv -= dt;
    if (S.spin > 0) S.spin = Math.max(0, S.spin - dt * 1.4);

    if (S.phase === 'dead') {
      S.deadT += dt;
      k.vy += 420 * dt; k.vx += (WIND * 0.6 - k.vx) * dt; k.x += k.vx * dt; k.y += k.vy * dt;
      S.cam += speedAt(S.cam, S.daily) * dt * 0.3;
      updateTail(dt);
      windSet(0.004, 300);
      if (S.deadT > 1.15) {
        g.timeScale = 1;
        var togo = legEnd(S.leg, S.daily) - S.m;
        g.over({
          title: S.crossed ? 'Flew past the city' : 'The kite came down',
          message: 'Leg ' + (S.leg + 1) + ' · ' + legName(S.leg, S.daily) + ': ' + togo + ' m short of the gate.' + (S.crossed ? ' You crossed the whole city.' : S.daily ? '' : ' Cross all 6 legs to clear the city.'),
          stats: [['Distance', S.m + ' m'], ['Legs cleared', S.leg], ['Lanterns', S.lanternsGot], ['Best tail', S.bestBows]],
          delay: 250
        });
      }
      return;
    }
    if (S.phase === 'done') {
      S.deadT += dt;
      S.acc += dt;
      while (S.acc >= HS) { S.acc -= HS; liveStep(g); }
      updateTail(dt);
      if (Math.random() < dt * 9) fireworkAt(g, 140 + Math.random() * 300, 150 + Math.random() * 200);
      windSet(0.02, 420);
      if (S.deadT > 2.4) {
        g.over({
          title: 'Course complete!',
          message: 'You flew all ' + DAILY_M + ' m of today\'s course.',
          stats: [['Legs cleared', LEGS_D.length], ['Lanterns', S.lanternsGot], ['Best tail', S.bestBows], ['Stars', S.starsGot]],
          delay: 300
        });
      }
      return;
    }

    /* hold feedback */
    if (S.hold && !S.wasHold && S.tugT <= 0) {
      TA.tone({ f: 190, f2: 300, d: 0.09, type: 'triangle', v: 0.07 });
      FX.spray(k.x, k.y + 10, 'rgba(53,217,242,0.9)', 4, Math.atan2(AY - k.y, AX - k.x), 0.5, 90);
      S.tugT = 0.12;
    }
    if (S.tugT > 0) S.tugT -= dt;
    S.wasHold = S.hold;

    S.acc += dt;
    var steps = 0;
    while (S.acc >= HS && steps < 12) {
      S.acc -= HS; steps++;
      liveStep(g);
      if (collide(g)) break;
    }
    if (S.acc > HS * 12) S.acc = 0;
    if (S.phase !== 'fly') return;

    while (S.gd.n < S.n + Math.round(HORIZON / HS)) guideStep(S);
    S.pruneT = (S.pruneT || 0) - dt;
    if (S.pruneT <= 0) { prune(S); S.pruneT = 0.25; }
    t = S.n * HS;
    watchNew(g);
    if (S.legCardLate > 0) { S.legCardLate -= dt; if (S.legCardLate <= 0) S.legCard = 3.4; }

    /* distance score */
    var m = Math.floor(S.cam / PXM);
    if (m > S.m) { g.addScore(m - S.m); S.m = m; g.stat('dist', m + ' m'); }
    if (S.m >= legEnd(S.leg, S.daily) && !(S.daily && S.m >= DAILY_M)) passGate(g);
    if (S.spare > 0 && S.m >= SPARE_M) { S.spare = 0; g.fx.text(VW / 2, 232, 'Spare kite flies home', COL.cyan, 15); }
    if (S.daily && S.m >= DAILY_M && !S.fin) {
      S.leg = LEGS_D.length;
      S.fin = true; S.phase = 'done'; S.deadT = 0;
      var bonus = 300 + 50 * S.bows;
      g.addScore(bonus);
      banner('COURSE COMPLETE  +' + bonus, COL.gold, 2.4);
      TA.sfx('win'); g.fx.flash(COL.gold, 0.25);
      for (i = 0; i < 4; i++) fireworkAt(g, 120 + i * 80, 160 + Math.random() * 120);
      return;
    }

    /* pickups */
    for (i = 0; i < S.lanterns.length; i++) {
      var ln = S.lanterns[i];
      if (ln.got) { ln.gt += dt; continue; }
      var lx = ln.x - S.cam, ly = ln.y + Math.sin(t * 2 + ln.ph) * 3;
      if (!ln.miss && Math.hypot(lx - k.x, ly - k.y) < KR + 17) {
        ln.got = true; ln.gt = 0;
        S.lanternsGot++; S.streak++;
        var pts = 5 * mult();
        g.addScore(pts);
        FX.burst(lx, ly, COL.gold, 12, 170, 2.6, 0.6);
        FX.ring(lx, ly, COL.gold, 30, 0.35);
        FX.text(lx, ly - 20, '+' + pts, COL.gold, 15 + Math.min(8, S.bows));
        chime(Math.min(13, S.streak % 14), 0.11);
        if (S.streak % 3 === 0 && S.bows < MAX_BOWS) {
          S.bows++; S.bestBows = Math.max(S.bestBows, S.bows);
          g.stat('tail', S.bows);
          FX.text(k.x, k.y - 52, 'TAIL +1  x' + mult(), COL.pink, 18);
          TA.sfx('power');
          FX.burst(k.x, k.y + 18, COL.pink, 10, 120, 2.2);
        }
      } else if (!ln.miss && lx < XMIN - 12) {
        ln.miss = true;
        if (S.streak > 0) { S.streak = 0; TA.tone({ f: 330, f2: 220, d: 0.25, type: 'sine', v: 0.06 }); }
      }
    }
    for (i = 0; i < S.stars.length; i++) {
      var st = S.stars[i];
      if (st.got) continue;
      var sx = st.x - S.cam;
      if (Math.hypot(sx - k.x, st.y - k.y) < KR + 16) {
        st.got = true; S.starsGot++;
        var sp = 25 * mult();
        g.addScore(sp);
        FX.burst(sx, st.y, COL.cyan, 18, 230, 2.4, 0.7);
        FX.ring(sx, st.y, '#ffffff', 44, 0.4);
        FX.text(sx, st.y - 22, 'STAR +' + sp, COL.cyan, 18);
        g.fx.flash(COL.cyan, 0.08);
        TA.tone({ f: 1320, d: 0.12, type: 'triangle', v: 0.1 }); TA.tone({ f: 1760, d: 0.22, type: 'triangle', v: 0.09, at: 0.07 }); TA.tone({ f: 2640, d: 0.3, type: 'sine', v: 0.06, at: 0.14 });
      }
    }
    /* close calls with birds */
    for (i = 0; i < S.birds.length; i++) {
      var b = S.birds[i];
      if (b.near === 2 || t < b.ts) continue;
      var a = t - b.ts, bx = b.x0 - b.v * a - S.cam, by = b.y0 + b.A * Math.sin(b.w * a + b.ph);
      var dd = Math.hypot(bx - k.x, by - k.y);
      if (dd < KR + BR + 20 && S.inv <= 0) b.near = 1;
      else if (b.near === 1 && dd > KR + BR + 30) {
        b.near = 2; S.close++;
        var cp = 3 * mult(); g.addScore(cp);
        FX.text(k.x, k.y - 28, 'Close! +' + cp, '#ffffff', 14);
        TA.sfx('whoosh');
      }
    }

    /* gust feel */
    if (Math.abs(S.gustNow) > 40 && !S.inGust) {
      S.inGust = true;
      TA.tone({ noise: true, f: 500, f2: 1800, d: 0.45, v: 0.07 });
      FX.spray(k.x, k.y, S.gustNow > 0 ? 'rgba(53,217,242,0.8)' : 'rgba(139,92,246,0.9)', 8, S.gustNow > 0 ? 0 : Math.PI, 0.5, 160);
    } else if (Math.abs(S.gustNow) < 10) S.inGust = false;

    /* tail, wind and soft bells */
    updateTail(dt);
    var spd = speedAt(S.cam, S.daily);
    windSet(0.022 + (S.hold ? 0.014 : 0) + Math.min(0.05, Math.abs(S.gustNow) / 5000), 320 + spd * 1.3 + (S.hold ? 260 : 0) + Math.abs(S.gustNow));
    S.bellT -= dt;
    if (S.bellT <= 0) {
      S.bellStep = C(S.bellStep + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2)), 0, 9);
      TA.tone({ f: TA.note(S.bellStep, 196), d: 1.6, type: 'sine', v: 0.05 });
      S.bellT = 2.2 + Math.random() * 1.4;
    }
    S.walk += dt * spd / 40;
  }

  function passGate(g) {
    var i = S.leg, L = legsOf(S.daily), fin = !S.daily && i === L.length - 1, open = i >= L.length;
    var bonus = S.daily ? 100 * (i + 1) : fin ? 500 : open ? 300 : 50 * (i + 1);
    g.addScore(bonus);
    S.leg++; S.lastGate = i; S.gateGlow = 1.2;
    var gx = legEnd(i, S.daily) * PXM + AX - S.cam;
    if (fin) {
      S.crossed = true;
      banner('CITY CROSSED!  +' + bonus, COL.gold, 2.8);
      TA.sfx('win'); g.fx.flash(COL.gold, 0.3); g.fx.shake(5, 0.3);
      for (var f = 0; f < 5; f++) fireworkAt(g, 90 + f * 80, 170 + Math.random() * 140);
    } else {
      banner('LEG ' + (i + 1) + ' CLEAR  +' + bonus, COL.gold, 2.0);
      TA.sfx('power'); chime(7, 0.1); chime(9, 0.08); g.fx.flash(COL.gold, 0.12);
      for (var f2 = 0; f2 < 2; f2++) fireworkAt(g, C(gx, 120, 420) + (f2 ? 40 : -40), 200 + Math.random() * 80);
    }
    S.legCard = 0; S.legCardLate = fin ? 3.0 : 1.7;
  }
  /* is a new kind of hazard about to show for the first time? */
  function watchNew(g) {
    var t = S.n * HS, cam = S.cam, spd = speedAt(cam, S.daily), i;
    if (!S.seen.bird || !S.seen.flock) {
      for (i = 0; i < S.birds.length; i++) {
        var b = S.birds[i], x = b.x0 - b.v * (t - b.ts) - cam, lead = (x - W + 4) / (spd + b.v);
        if (lead > WARN) continue;
        if (!S.seen.bird) callout(g, 'bird');
        var same = 0;
        for (var j = 0; j < S.birds.length; j++) if (S.birds[j].ts === b.ts) same++;
        if (same >= 3 && !S.seen.flock) callout(g, 'flock');
      }
    }
    if (!S.seen.wire) for (i = 0; i < S.wires.length; i++) if ((S.wires[i].xs[0] - 14 - cam - W) / spd < WARN) { callout(g, 'wire'); break; }
    if (!S.seen.gust) for (i = 0; i < S.gusts.length; i++) if (S.gusts[i].x0 - cam < W - 60 && S.gusts[i].x1 - cam > 0) { callout(g, 'gust'); break; }
  }

  function collide(g) {
    if (S.phase !== 'fly') return true;
    var m = hazardMargin(S, S.k, S.n * HS, S.cam);
    if (m >= 0 || S.inv > 0) return false;
    var k = S.k, isBird = hitRef && hitRef.v != null;
    if (S.bows > 0) {
      var lost = S.bows;
      S.hits++;
      for (var i = 0; i < S.tail.length; i += 3) FX.burst(S.tail[i].x, S.tail[i].y, i % 2 ? COL.gold : COL.pink, 4, 160, 2.4);
      S.bows = 0; S.streak = 0; S.inv = 1.8; S.spin = 1;
      g.stat('tail', 0);
      k.vx -= 90; k.vy += isBird ? 60 : -140;
      g.fx.shake(7, 0.3); g.fx.flash(COL.pink, 0.22); g.fx.hitstop(0.06);
      TA.sfx('hit'); TA.tone({ noise: true, f: 2400, f2: 500, d: 0.3, v: 0.16, hp: true }); g.buzz(30);
      banner('TAIL LOST  (' + lost + ')', COL.pink, 1.3);
      FX.burst(k.x, k.y, '#ffffff', 10, 200, 2);
      return false;
    }
    if (S.spare > 0 && S.m < SPARE_M) {
      S.spare = 0; S.hits++; S.streak = 0; S.inv = 2.2; S.spin = 1;
      k.vx -= 60; k.vy += isBird ? 40 : -150;
      g.fx.shake(6, 0.3); g.fx.flash(COL.cyan, 0.22); g.fx.hitstop(0.06);
      FX.burst(k.x, k.y, COL.cyan, 18, 220, 2.6); FX.ring(k.x, k.y, COL.cyan, 60, 0.45);
      TA.sfx('hit'); TA.tone({ f: 392, f2: 784, d: 0.3, type: 'triangle', v: 0.14, at: 0.08 }); g.buzz(30);
      banner('SPARE KITE SAVED YOU', COL.cyan, 1.8);
      return false;
    }
    S.phase = 'dead'; S.deadT = 0; S.hits++;
    S.snap = { x: k.x, y: k.y };
    k.vx = isBird ? -60 : 40; k.vy = -120;
    g.timeScale = 0.55;
    g.fx.shake(12, 0.45); g.fx.flash(COL.pink, 0.35); g.fx.hitstop(0.1);
    FX.burst(k.x, k.y, COL.pink, 26, 260, 3); FX.burst(k.x, k.y, COL.violet, 18, 200, 3);
    if (!isBird) FX.spray(k.x, k.y + 8, COL.gold, 18, -Math.PI / 2, 2.4, 260, 500);
    TA.sfx('hurt'); TA.tone({ noise: true, f: 3000, f2: 200, d: 0.4, v: 0.18 }); g.buzz([40, 30, 80]);
    return true;
  }

  function fireworkAt(g, x, y) {
    var c = [COL.gold, COL.pink, COL.cyan, COL.green, COL.violet][Math.floor(Math.random() * 5)];
    FX.burst(x, y, c, 22, 240, 2.4, 0.9); FX.ring(x, y, c, 60, 0.5);
    TA.tone({ noise: true, f: 1800, f2: 300, d: 0.35, v: 0.08 });
  }

  /* tail: a rope of points trailing downwind from the kite's lower tip */
  function updateTail(dt) {
    var k = S.k, want = 6 + S.bows * 3, tl = S.tail, seg = 8.5;
    while (tl.length < want) { var last = tl.length ? tl[tl.length - 1] : { x: k.x, y: k.y + 16 }; tl.push({ x: last.x + 2, y: last.y + 6, px: last.x + 2, py: last.y + 6 }); }
    if (tl.length > want) tl.length = want;
    var tip = kiteTip(k);
    tl[0].x = tip.x; tl[0].y = tip.y; tl[0].px = tip.x; tl[0].py = tip.y;
    var dt2 = Math.min(dt, 1 / 30);
    for (var i = 1; i < tl.length; i++) {
      var p = tl[i], vx = (p.x - p.px) * 0.9, vy = (p.y - p.py) * 0.9;
      p.px = p.x; p.py = p.y;
      p.x += vx + (1000 + Math.sin(S.n * HS * 3 + i * 0.6) * 380) * dt2 * dt2;
      p.y += vy + (720 + Math.cos(S.n * HS * 2.3 + i * 0.5) * 200) * dt2 * dt2;
    }
    for (var it = 0; it < 2; it++) {
      for (i = 1; i < tl.length; i++) {
        var a = tl[i - 1], b = tl[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, f = (d - seg) / d;
        if (i === 1) { b.x -= dx * f; b.y -= dy * f; }
        else { a.x += dx * f * 0.5; a.y += dy * f * 0.5; b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; }
      }
    }
  }
  function kiteAngle(k) { var th = Math.atan2(AY - k.y, k.x - AX); return (0.78 - th) * 0.55 + (S.spin > 0 ? Math.sin(S.spin * 18) * S.spin * 1.4 : 0) + (S.phase === 'dead' ? S.deadT * 9 : 0); }
  function kiteTip(k) { var a = kiteAngle(k); return { x: k.x - Math.sin(a) * 20, y: k.y + Math.cos(a) * 20 }; }

  /* ---------- drawing ---------- */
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

  /* skyline layers are painted once into tiles and scrolled */
  function makeSky() {
    var r = TA.rng(4242), layers = [];
    function layer(w, h, base, var_, col, winCols, winP, roof) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'), px = 0;
      while (px < w) {
        var bw = 26 + r() * 50, bh = base + r() * var_;
        if (px + bw > w) bw = w - px;
        x.fillStyle = col; x.fillRect(px, h - bh, bw, bh);
        if (roof && r() < 0.35) { x.fillRect(px + bw * 0.4, h - bh - 10 - r() * 14, 2, 24); }
        if (roof && r() < 0.2) { x.beginPath(); x.moveTo(px, h - bh); x.lineTo(px + bw / 2, h - bh - 12); x.lineTo(px + bw, h - bh); x.fill(); }
        for (var wy = h - bh + 8; wy < h - 6; wy += 9) {
          for (var wx = px + 5; wx < px + bw - 5; wx += 7) {
            if (r() < winP) { x.fillStyle = winCols[Math.floor(r() * winCols.length)]; x.globalAlpha = 0.35 + r() * 0.55; x.fillRect(wx, wy, 3, 4); x.globalAlpha = 1; }
          }
        }
        px += bw + (r() < 0.3 ? 4 + r() * 10 : 0);
      }
      return c;
    }
    layers.push({ c: layer(960, 230, 60, 150, '#121733', ['#4D8DFF', '#8B5CF6', '#35D9F2'], 0.12, true), y: H - 230 - 40, p: 0.1 });
    layers.push({ c: layer(960, 190, 40, 120, '#0c1024', ['#FFD166', '#35D9F2', '#F472B6', '#FFD166'], 0.16, true), y: H - 190 - 22, p: 0.28 });
    var st = [];
    for (var i = 0; i < 80; i++) st.push({ x: r() * W, y: r() * 420, s: 0.6 + r() * 1.4, ph: r() * 6.28 });
    var cl = [];
    for (i = 0; i < 6; i++) cl.push({ x: r() * 900, y: 150 + r() * 220, w: 120 + r() * 160, h: 18 + r() * 16 });
    var roofs = [];
    for (i = 0; i < 30; i++) roofs.push({ x: i * 60 + r() * 30, k: Math.floor(r() * 4), h: 8 + r() * 18 });
    return { layers: layers, stars: st, clouds: cl, roofs: roofs };
  }

  function drawBg(g, ctx) {
    if (!sky) sky = makeSky();
    var t = g.t, cam = S.cam, i;
    /* stars */
    for (i = 0; i < sky.stars.length; i++) {
      var s = sky.stars[i], x = ((s.x - cam * 0.02) % W + W) % W;
      ctx.globalAlpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.ph));
      ctx.fillStyle = '#dfe8ff'; ctx.fillRect(x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    /* clouds */
    for (i = 0; i < sky.clouds.length; i++) {
      var c = sky.clouds[i], cx = ((c.x - cam * 0.06 - t * 4) % 1100 + 1100) % 1100 - 200;
      ctx.globalAlpha = 0.22; ctx.drawImage(glowSprite('#8B5CF6'), cx, c.y - c.h, c.w, c.h * 2.4);
      ctx.drawImage(glowSprite('#4D8DFF'), cx + c.w * 0.25, c.y - c.h * 1.4, c.w * 0.55, c.h * 2.2); ctx.globalAlpha = 1;
    }
    /* skylines */
    for (i = 0; i < sky.layers.length; i++) {
      var ly = sky.layers[i], off = -((cam * ly.p) % ly.c.width);
      ctx.drawImage(ly.c, off, ly.y); ctx.drawImage(ly.c, off + ly.c.width, ly.y);
    }
    ctx.fillStyle = 'rgba(77,141,255,0.05)'; ctx.fillRect(0, H - 120, W, 120);
  }

  function drawGusts(g, ctx) {
    var cam = S.cam, t = g.t;
    for (var i = 0; i < S.gusts.length; i++) {
      var z = S.gusts[i], x0 = z.x0 - cam, x1 = z.x1 - cam;
      if (x1 < -20 || x0 > W + 20) continue;
      var right = z.f > 0, col = right ? '53,217,242' : '139,92,246', h = z.y1 - z.y0, str = Math.min(1, Math.abs(z.f) / 260);
      var gr = ctx.createLinearGradient(0, z.y0, 0, z.y1);
      gr.addColorStop(0, 'rgba(' + col + ',0)'); gr.addColorStop(0.5, 'rgba(' + col + ',' + (0.05 + 0.06 * str) + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = gr; ctx.fillRect(x0, z.y0, x1 - x0, h);
      ctx.save();
      ctx.beginPath(); ctx.rect(Math.max(0, x0), z.y0, Math.min(W, x1) - Math.max(0, x0), h); ctx.clip();
      ctx.lineCap = 'round';
      var dir = right ? 1 : -1, flow = (t * (90 + 120 * str) * dir) % 120;
      for (var r = 0; r < 5; r++) {
        var yy = z.y0 + h * (0.18 + r * 0.16) + Math.sin(t * 1.5 + r + z.ph) * 4;
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.22 + 0.25 * str) + ')'; ctx.lineWidth = 2;
        for (var xx = x0 - 120 + flow + (r % 2) * 50; xx < x1 + 120; xx += 120) {
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 25, yy - 4 * dir, xx + 50, yy); ctx.stroke();
          /* chevron tip */
          var tx = right ? xx + 50 : xx;
          ctx.beginPath(); ctx.moveTo(tx - 6 * dir, yy - 4); ctx.lineTo(tx, yy); ctx.lineTo(tx - 6 * dir, yy + 4); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawWires(g, ctx) {
    var cam = S.cam, t = g.t;
    for (var i = 0; i < S.wires.length; i++) {
      var w = S.wires[i], n = w.xs.length;
      if (w.xs[n - 1] - cam < -30 || w.xs[0] - cam > W + 30) continue;
      /* pylons */
      for (var j = 0; j < n; j++) {
        var px = w.xs[j] - cam, top = w.ys[j];
        ctx.fillStyle = '#171233'; ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px - 13, H); ctx.lineTo(px - 3, top); ctx.lineTo(px + 3, top); ctx.lineTo(px + 13, H); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        for (var yy = top + 16, s = 0; yy < H; yy += 22, s++) {
          var hw = 3 + (yy - top) / (H - top) * 10, hw2 = 3 + (yy + 22 - top) / (H - top) * 10;
          ctx.moveTo(px - hw, yy); ctx.lineTo(px + hw2, yy + 22); ctx.moveTo(px + hw, yy); ctx.lineTo(px - hw2, yy + 22);
        }
        ctx.strokeStyle = 'rgba(139,92,246,0.3)'; ctx.stroke();
        ctx.fillStyle = '#2a2050'; ctx.fillRect(px - 11, top + 2, 22, 3);
        var blink = 0.5 + 0.5 * Math.sin(t * 4 + j * 1.7 + w.sp);
        glow(ctx, px, top - 3, 14, COL.pink, 0.4 + 0.5 * blink);
        ctx.fillStyle = '#ffd1e8'; ctx.beginPath(); ctx.arc(px, top - 3, 2.6, 0, 6.283); ctx.fill();
      }
      /* wires: glow + core */
      for (var pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (j = 0; j < n - 1; j++) {
          var xa = w.xs[j] - cam, xb = w.xs[j + 1] - cam, ya = w.ys[j], yb = w.ys[j + 1];
          ctx.moveTo(xa, ya - 2);
          ctx.quadraticCurveTo((xa + xb) / 2, (ya + yb) / 2 + w.sag[j] * 2 - 2, xb, yb - 2);
        }
        ctx.strokeStyle = pass ? '#ffd1e8' : 'rgba(244,114,182,0.35)'; ctx.lineWidth = pass ? 2 : 7; ctx.stroke();
      }
      /* sparks travelling along the wire */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (j = 0; j < n - 1; j++) {
        var u = ((t * 0.45 + j * 0.37 + w.sp) % 1), sxw = lerp(w.xs[j], w.xs[j + 1], u);
        var sy = wireFloor(w, sxw);
        glow(ctx, sxw - cam, sy, 12, COL.pink, 0.9);
      }
      ctx.restore();
    }
  }

  function drawLantern(ctx, x, y, t, ph, a) {
    var sw = Math.sin(t * 1.8 + ph) * 0.12;
    glow(ctx, x, y, 34, COL.gold, 0.55 * a);
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw); ctx.globalAlpha = a;
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 12, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.ellipse(0, 1, 6, 8, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(120,40,20,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.moveTo(-8, -6); ctx.lineTo(8, -6); ctx.moveTo(-8, 6); ctx.lineTo(8, 6); ctx.stroke();
    ctx.fillStyle = '#7a3b1e'; ctx.fillRect(-5, -14, 10, 3); ctx.fillRect(-4, 11, 8, 3);
    ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.arc(0, 2 + Math.sin(t * 9 + ph) * 0.8, 2.2, 0, 6.283); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function star5(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }

  function drawPickups(g, ctx) {
    var cam = S.cam, t = g.t, i;
    for (i = 0; i < S.lanterns.length; i++) {
      var l = S.lanterns[i], x = l.x - cam;
      if (x < -30 || x > W + 30) continue;
      if (l.got) {
        var k2 = l.gt / 0.6; if (k2 >= 1) continue;
        drawLantern(ctx, x, l.y - k2 * 60, t, l.ph, 1 - k2); continue;
      }
      drawLantern(ctx, x, l.y + Math.sin(t * 2 + l.ph) * 3, t, l.ph, l.miss ? 0.35 : (x < S.k.x - 40 ? 0.6 : 1));
    }
    for (i = 0; i < S.stars.length; i++) {
      var s = S.stars[i], sx = s.x - cam;
      if (s.got || sx < -30 || sx > W + 30) continue;
      var tw = 0.75 + 0.25 * Math.sin(t * 5 + s.ph);
      glow(ctx, sx, s.y, 30 * tw, COL.cyan, 0.7);
      ctx.fillStyle = '#e8fbff'; star5(ctx, sx, s.y, 10 * tw + 2, t * 0.8); ctx.fill();
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  function drawBirds(g, ctx) {
    var t = S.n * HS, cam = S.cam;
    for (var i = 0; i < S.birds.length; i++) {
      var b = S.birds[i];
      if (t < b.ts) continue;
      var a = t - b.ts, x = b.x0 - b.v * a - cam, y = b.y0 + b.A * Math.sin(b.w * a + b.ph);
      if (x < -30 || x > W + 30) continue;
      var flap = Math.sin(g.t * 11 + b.fl) * 7;
      glow(ctx, x, y, 28, COL.pink, 0.3);
      ctx.fillStyle = '#1d1233'; ctx.strokeStyle = COL.pink; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y - 1);
      ctx.quadraticCurveTo(x - 8, y - 11 - flap, x - 18, y - 5 - flap * 1.2);
      ctx.quadraticCurveTo(x - 9, y - 4 - flap * 0.4, x - 1, y + 3);
      ctx.lineTo(x + 1, y + 3);
      ctx.quadraticCurveTo(x + 9, y - 4 - flap * 0.4, x + 18, y - 5 - flap * 1.2);
      ctx.quadraticCurveTo(x + 8, y - 11 - flap, x, y - 1);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x - 1, y + 2, 8, 4, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(x - 9, y + 0.5); ctx.lineTo(x - 14, y + 2.5); ctx.lineTo(x - 9, y + 4); ctx.fill();
      ctx.fillStyle = '#ffd1e8'; ctx.beginPath(); ctx.arc(x - 5.5, y + 1, 1.5, 0, 6.283); ctx.fill();
    }
  }

  function drawKite(g, ctx) {
    var k = S.k, i, tl = S.tail;
    var dead = S.phase === 'dead';
    var hand = { x: AX, y: AY };
    /* string */
    if (!dead) {
      var dx = k.x - hand.x, dy = k.y - hand.y, d = Math.hypot(dx, dy), slack = Math.max(0, L - d);
      var sag = (S.wasHoldPhys ? 6 : 16) + slack * 0.6;
      var mx = (hand.x + k.x) / 2 + 0, my = (hand.y + k.y) / 2 + sag;
      ctx.strokeStyle = S.hold ? 'rgba(232,251,255,0.85)' : 'rgba(200,215,255,0.5)'; ctx.lineWidth = S.hold ? 1.6 : 1.2;
      ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.quadraticCurveTo(mx, my, k.x, k.y + 2); ctx.stroke();
    } else if (S.snap) {
      ctx.strokeStyle = 'rgba(200,215,255,0.45)'; ctx.lineWidth = 1.2;
      var fall = Math.min(1, S.deadT * 1.5);
      ctx.beginPath(); ctx.moveTo(hand.x, hand.y);
      ctx.quadraticCurveTo(hand.x + 60, hand.y - 80 * (1 - fall), hand.x + 120 - fall * 40, hand.y - 120 * (1 - fall) + 30 * fall); ctx.stroke();
    }
    /* tail */
    if (tl.length > 1) {
      ctx.strokeStyle = 'rgba(244,114,182,0.75)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(tl[0].x, tl[0].y);
      for (i = 1; i < tl.length; i++) ctx.lineTo(tl[i].x, tl[i].y);
      ctx.stroke();
      for (i = 3; i < tl.length && i / 3 <= S.bows; i += 3) {
        var p = tl[i], q = tl[i - 1], ang = Math.atan2(p.y - q.y, p.x - q.x) + Math.PI / 2;
        var bc = [COL.pink, COL.gold, COL.cyan][(i / 3) % 3];
        glow(ctx, p.x, p.y, 10, bc, 0.5);
        ctx.fillStyle = bc; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-6, -4); ctx.lineTo(-6, 4); ctx.closePath(); ctx.moveTo(0, 0); ctx.lineTo(6, -4); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    /* kite */
    var blink = S.inv > 0 && Math.floor(g.t * 14) % 2 === 0;
    var a = kiteAngle(k);
    glow(ctx, k.x, k.y, 52, S.hold ? COL.cyan : COL.violet, blink ? 0.2 : 0.55);
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(a); ctx.scale(1.2, 1.2); ctx.globalAlpha = blink ? 0.45 : 1;
    var T = -21, R = 14, B = 17, Y = -5;
    ctx.fillStyle = COL.violet; ctx.beginPath(); ctx.moveTo(0, T); ctx.lineTo(-R, Y); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.moveTo(0, T); ctx.lineTo(R, Y); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.blue; ctx.beginPath(); ctx.moveTo(-R, Y); ctx.lineTo(0, B); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.moveTo(R, Y); ctx.lineTo(0, B); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, T); ctx.lineTo(R, Y); ctx.lineTo(0, B); ctx.lineTo(-R, Y); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(8,10,18,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, T); ctx.lineTo(0, B); ctx.moveTo(-R, Y); ctx.lineTo(R, Y); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawRoof(g, ctx) {
    var cam = S.cam, i, roofY = AY + 26;
    /* foreground roofline the flyer walks on */
    ctx.fillStyle = '#05060c'; ctx.fillRect(0, roofY, W, H - roofY);
    for (i = 0; i < sky.roofs.length; i++) {
      var r = sky.roofs[i], x = ((r.x - cam) % 1800 + 1800) % 1800 - 60;
      if (x < -60 || x > W + 60) continue;
      ctx.fillStyle = '#05060c';
      if (r.k === 0) ctx.fillRect(x, roofY - r.h, 16, r.h);                           /* chimney */
      else if (r.k === 1) { ctx.fillRect(x, roofY - 26, 28, 26); ctx.fillRect(x + 4, roofY - 34, 20, 8); ctx.fillRect(x + 2, roofY - 2, 3, 2); } /* water tank */
      else if (r.k === 2) { ctx.fillRect(x + 10, roofY - 40, 2, 40); ctx.fillRect(x + 4, roofY - 34, 14, 2); glow(ctx, x + 11, roofY - 41, 8, COL.pink, 0.5); } /* antenna */
      else { ctx.fillRect(x, roofY - 10, 34, 10); }
    }
    ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, roofY + 0.5); ctx.lineTo(W, roofY + 0.5); ctx.stroke();
    /* the flyer */
    var fx = AX - 6, fy = roofY, w = S.phase === 'fly' || S.phase === 'done' ? S.walk : 0, pull = S.hold && S.phase === 'fly';
    ctx.fillStyle = '#0a0c18'; ctx.strokeStyle = '#0a0c18'; ctx.lineCap = 'round'; ctx.lineWidth = 4;
    var l1 = Math.sin(w) * 7, l2 = -l1;
    ctx.beginPath(); ctx.moveTo(fx, fy - 18); ctx.lineTo(fx + l1, fy - 1); ctx.moveTo(fx, fy - 18); ctx.lineTo(fx + l2, fy - 1); ctx.stroke();
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(fx, fy - 18); ctx.lineTo(fx - (pull ? 3 : 0), fy - 36); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(fx - (pull ? 3 : 0), fy - 32); ctx.lineTo(AX, AY + (pull ? 2 : 0)); ctx.stroke();
    ctx.beginPath(); ctx.arc(fx - (pull ? 3 : 0), fy - 42, 6, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(fx - (pull ? 3 : 0), fy - 42, 6.5, -2.4, 0.4); ctx.stroke();
  }

  function drawWarnings(g, ctx) {
    var t = S.n * HS, i, cam = S.cam, spd = speedAt(cam, S.daily);
    for (i = 0; i < S.birds.length; i++) {
      var b = S.birds[i], a0 = t - b.ts, x = b.x0 - b.v * a0 - cam;
      var lead = (x - W + 4) / (spd + b.v);
      if (lead <= 0 || lead > WARN) continue;
      var y = b.y0 + b.A * Math.sin(b.w * Math.max(0, a0) + b.ph), a = 1 - lead / WARN;
      ctx.globalAlpha = 0.3 + 0.6 * a * (0.6 + 0.4 * Math.sin(g.t * 16));
      glow(ctx, W - 6, y, 18, COL.pink, 0.6);
      ctx.fillStyle = COL.pink;
      ctx.beginPath(); ctx.moveTo(W - 3, y); ctx.lineTo(W - 14, y - 7); ctx.lineTo(W - 14, y + 7); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < S.wires.length; i++) {
      var w = S.wires[i], dx = w.xs[0] - 14 - cam - W, lead2 = dx / spd;
      if (dx <= 0 || lead2 > WARN) continue;
      ctx.globalAlpha = 0.35 + 0.55 * (1 - lead2 / WARN) * (0.7 + 0.3 * Math.sin(g.t * 12));
      ctx.fillStyle = 'rgba(244,114,182,0.35)'; ctx.fillRect(W - 6, w.ys[0], 6, H - w.ys[0]);
      ctx.fillStyle = COL.pink; ctx.fillRect(W - 18, w.ys[0] - 2, 18, 3);
      ctx.globalAlpha = 1;
    }
  }

  /* lantern gates: the end of every leg (the last one is the finish) */
  function drawGates(g, ctx) {
    var t = g.t, L = legsOf(S.daily);
    for (var i = Math.max(0, S.leg - 1); i <= S.leg; i++) {
      if (S.daily && i >= L.length) continue;
      var x = legEnd(i, S.daily) * PXM + AX - S.cam;
      if (x < -70 || x > W + 70) continue;
      var fin = i === L.length - 1, passed = i < S.leg, col = fin ? COL.gold : COL.cyan;
      var lit = passed ? 1 : 0.75 + 0.25 * Math.sin(t * 4);
      glow(ctx, x, 330, 150, col, 0.12 * lit);
      ctx.strokeStyle = fin ? 'rgba(255,209,102,0.45)' : 'rgba(53,217,242,0.4)'; ctx.lineWidth = 3; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.moveTo(x, 150); ctx.lineTo(x, AY + 26); ctx.stroke(); ctx.setLineDash([]);
      for (var j = 0; j < 9; j++) drawLantern(ctx, x + Math.sin(j * 1.3 + t * 0.8) * 6, 170 + j * 44, t, j, passed ? 0.55 : 0.95);
      /* flag on top */
      var lab = fin ? (S.daily ? 'FINISH' : 'CITY GATE') : 'GATE ' + (i + 1);
      ctx.font = '900 22px ' + FONT;
      var fw = ctx.measureText(lab).width + 26;
      ctx.fillStyle = 'rgba(8,10,18,0.85)'; TA.rrect(ctx, x - fw / 2, 112, fw, 32, 10); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, passed ? lab + ' ✓' : lab, x, 129, 20, col, 'center', '900');
    }
  }

  /* the whole sky, behind the flight space (screen coords) */
  var bandStars = null;
  function drawSky(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, VH);
    gr.addColorStop(0, '#05060c'); gr.addColorStop(OY / VH, '#080A12'); gr.addColorStop(0.625, '#111522'); gr.addColorStop(0.875, '#1c1638'); gr.addColorStop(1, '#2a1a40');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
    if (!bandStars) { var r = TA.rng(99); bandStars = []; for (var i = 0; i < 40; i++) bandStars.push({ x: r() * VW, y: r() * (OY + 10), s: 0.6 + r() * 1.2, ph: r() * 6.28 }); }
    for (var k = 0; k < bandStars.length; k++) {
      var st = bandStars[k], x = ((st.x - S.cam * 0.015) % VW + VW) % VW;
      ctx.globalAlpha = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(g.t * 1.1 + st.ph));
      ctx.fillStyle = '#dfe8ff'; ctx.fillRect(x, st.y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    /* moon, up in the band where nothing flies */
    var mx = 338, my = 126;
    glow(ctx, mx, my, 100, '#8B5CF6', 0.3);
    glow(ctx, mx, my, 50, '#FFD166', 0.4);
    ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.arc(mx, my, 21, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(200,180,140,0.25)';
    ctx.beginPath(); ctx.arc(mx - 7, my - 5, 5, 0, 6.283); ctx.arc(mx + 7, my + 7, 3.4, 0, 6.283); ctx.arc(mx + 5, my - 10, 2.6, 0, 6.283); ctx.fill();
  }

  function draw(g, ctx) {
    if (!S) return;
    if (DEBUG && window.__kiteDriftNoDraw) return;
    drawSky(g, ctx);
    ctx.save(); ctx.translate(0, OY); ctx.scale(SC, SC);
    drawBg(g, ctx);
    drawGusts(g, ctx);
    drawGates(g, ctx);
    drawWires(g, ctx);
    drawPickups(g, ctx);
    drawBirds(g, ctx);
    drawKite(g, ctx);
    drawRoof(g, ctx);
    drawWarnings(g, ctx);
    ctx.restore();
  }

  function bowIcon(ctx, x, y, c, s) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6 * s, y - 4 * s); ctx.lineTo(x - 6 * s, y + 4 * s); ctx.closePath();
    ctx.moveTo(x, y); ctx.lineTo(x + 6 * s, y - 4 * s); ctx.lineTo(x + 6 * s, y + 4 * s); ctx.closePath(); ctx.fill();
  }
  function fitText(ctx, str, x, y, size, maxW, col, align, weight) {
    var sz = size;
    ctx.font = (weight || '800') + ' ' + sz + 'px ' + FONT;
    while (sz > 10 && ctx.measureText(str).width > maxW) { sz -= 0.5; ctx.font = (weight || '800') + ' ' + sz + 'px ' + FONT; }
    TA.text(ctx, str, x, y, sz, col, align || 'center', weight || '800');
  }
  function miniKite(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, -2); ctx.lineTo(0, 8); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  /* small pictures of each new thing for the callout card */
  function callIcon(ctx, type, x, y, t) {
    ctx.save(); ctx.translate(x, y);
    if (type === 'bird' || type === 'flock') {
      var n = type === 'flock' ? 3 : 1;
      for (var i = 0; i < n; i++) {
        var bx = n > 1 ? (i - 1) * 12 : 0, by = n > 1 ? (i === 1 ? -6 : 5) : 0, fl = Math.sin(t * 11 + i) * 4, s = n > 1 ? 0.7 : 1;
        ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
        ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-14, -3 - fl); ctx.quadraticCurveTo(-6, -9 - fl, 0, 1); ctx.quadraticCurveTo(6, -9 - fl, 14, -3 - fl); ctx.stroke();
        ctx.restore();
      }
    } else if (type === 'gust') {
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (var r = 0; r < 3; r++) {
        var o = ((t * 30 + r * 9) % 18) - 9;
        ctx.beginPath(); ctx.moveTo(-14 + o * 0.3, -8 + r * 8); ctx.lineTo(10 + o * 0.3, -8 + r * 8); ctx.stroke();
      }
      ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(9, -5); ctx.lineTo(9, 5); ctx.fill();
    } else {
      ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-12, 14); ctx.lineTo(-10, -10); ctx.moveTo(12, 14); ctx.lineTo(10, -10); ctx.stroke();
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-10, -10); ctx.quadraticCurveTo(0, -1, 10, -10); ctx.stroke();
      glow(ctx, 0, -5, 10, COL.pink, 0.8);
    }
    ctx.restore();
  }
  function legGoal(i) {
    var L = legsOf(S.daily), end = legEnd(i, S.daily);
    if (i === 0) return 'Hold to climb, let go to drift · gate at ' + end + ' m';
    if (!S.daily && i < L.length) {
      var nw = L[i].intro, extra = nw === 'gust' ? ' · new: wind streams' : nw === 'wire' ? ' · new: power lines' : nw === 'flock' ? ' · new: flocks' : '';
      return (L[i].final ? 'Final leg · cross the city gate at ' : 'Reach the gate at ') + end + ' m' + extra;
    }
    if (S.daily) return (i === L.length - 1 ? 'Last leg · the finish is at ' : 'Reach the gate at ') + end + ' m';
    return 'Bonus gate at ' + end + ' m · the sky only gets busier';
  }
  function drawTop(g, ctx) {
    if (!S) return;
    if (DEBUG && window.__kiteDriftNoDraw) return;
    var i, t = g.t;
    /* tail, streak and multiplier */
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, 8, 8, 236, 52, 12); ctx.fill();
    TA.text(ctx, 'TAIL', 18, 22, 12, '#aab3d6', 'left', '800');
    for (i = 0; i < MAX_BOWS; i++) {
      var c = i < S.bows ? [COL.pink, COL.gold, COL.cyan][i % 3] : 'rgba(255,255,255,0.28)';
      bowIcon(ctx, 64 + i * 13, 22, c, i < S.bows ? 0.95 : 0.8);
    }
    TA.text(ctx, 'STREAK', 18, 45, 12, '#aab3d6', 'left', '800');
    for (i = 0; i < 3; i++) {
      var on = i < S.streak % 3;
      if (on) glow(ctx, 78 + i * 15, 45, 10, COL.gold, 0.6);
      ctx.fillStyle = on ? COL.gold : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(78 + i * 15, 45, 5, 0, 6.283); ctx.fill();
    }
    TA.text(ctx, S.bows >= MAX_BOWS ? 'tail full' : '→ bow', 122, 45, 12, S.bows >= MAX_BOWS ? COL.pink : '#7f89b4', 'left', '700');
    TA.text(ctx, 'x' + mult(), 234, 36, 24, S.bows ? COL.gold : '#c9d2f0', 'right', '900');
    /* distance and spare kite */
    TA.text(ctx, S.m + ' m', VW - 14, 24, 21, '#ffffff', 'right', '900');
    if (S.spare > 0 && S.m < SPARE_M && S.phase === 'fly') {
      miniKite(ctx, VW - 94, 46, 0.9, COL.cyan);
      TA.text(ctx, 'SPARE KITE', VW - 14, 47, 12, COL.cyan, 'right', '800');
    } else if (S.daily) TA.text(ctx, "TODAY'S COURSE", VW - 14, 47, 12, COL.gold, 'right', '800');
    /* the leg and its gate */
    var L = legsOf(S.daily), li = Math.min(S.leg, S.daily ? L.length - 1 : 1e9), a = legStart(li, S.daily), b = legEnd(li, S.daily);
    var pr = C((S.m - a) / (b - a), 0, 1), fin = li === L.length - 1, open = li >= L.length;
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, 8, 66, VW - 16, 36, 11); ctx.fill();
    var head = (open ? '' : 'LEG ' + (li + 1) + (S.daily ? '/' + L.length : '/6') + ' · ') + legName(li, S.daily).toUpperCase();
    fitText(ctx, head, 18, 78, 13, 230, fin ? COL.gold : '#e8ecff', 'left', '900');
    TA.text(ctx, Math.max(0, b - S.m) + ' m to ' + (fin ? (S.daily ? 'finish' : 'city gate') : 'gate'), VW - 42, 78, 12, fin ? COL.gold : COL.cyan, 'right', '800');
    var bx = 18, bw = VW - 58, by = 93;
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; TA.rrect(ctx, bx, by - 3, bw, 6, 3); ctx.fill();
    ctx.fillStyle = fin ? COL.gold : COL.cyan; TA.rrect(ctx, bx, by - 3, Math.max(6, bw * pr), 6, 3); ctx.fill();
    drawLantern(ctx, VW - 25, 84, t, 0, 0.9 + 0.1 * Math.sin(t * 4));
    /* banner */
    if (S.ban) {
      var ba = C(S.ban.t / 0.4, 0, 1), sc = 1 + Math.max(0, S.ban.t - (S.ban.max - 0.15)) * 2;
      ctx.globalAlpha = ba;
      var bs = 27;
      ctx.font = '900 ' + bs + 'px ' + FONT;
      while (bs > 14 && ctx.measureText(S.ban.txt).width > VW - 36) { bs -= 1; ctx.font = '900 ' + bs + 'px ' + FONT; }
      ctx.font = '900 ' + Math.round(bs * sc) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,10,18,0.7)'; ctx.strokeText(S.ban.txt, VW / 2, 132);
      ctx.fillStyle = S.ban.col; ctx.fillText(S.ban.txt, VW / 2, 132);
      ctx.globalAlpha = 1;
    }
    /* leg card, or a callout for something new */
    var cardY = 156;
    if (S.legCard > 0 && S.phase === 'fly') {
      var la = C(S.legCard / 0.4, 0, 1) * C((3.4 - S.legCard) / 0.25 + 0.4, 0, 1);
      ctx.globalAlpha = la;
      ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 24, cardY, VW - 48, 56, 14); ctx.fill();
      ctx.strokeStyle = fin && !open ? COL.gold : 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      fitText(ctx, (open ? '' : 'LEG ' + (li + 1) + '  ·  ') + legName(li, S.daily).toUpperCase(), VW / 2, cardY + 19, 19, VW - 70, fin && !open ? COL.gold : '#ffffff', 'center', '900');
      fitText(ctx, legGoal(li), VW / 2, cardY + 40, 13, VW - 70, '#b9c4ee', 'center', '700');
      ctx.globalAlpha = 1;
    } else if (S.call && S.phase === 'fly') {
      var cd = CALLS[S.call.type], ca = C(S.call.t / 0.35, 0, 1) * C((S.call.max - S.call.t) / 0.2, 0, 1);
      ctx.globalAlpha = ca;
      ctx.fillStyle = 'rgba(8,10,18,0.92)'; TA.rrect(ctx, 16, cardY, VW - 32, 56, 14); ctx.fill();
      ctx.strokeStyle = cd.col; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = cd.col; TA.rrect(ctx, 28, cardY + 8, 40, 40, 10); ctx.globalAlpha = ca * 0.16; ctx.fill(); ctx.globalAlpha = ca;
      callIcon(ctx, S.call.type, 48, cardY + 28, t);
      TA.text(ctx, 'NEW', 80, cardY + 18, 12, cd.col, 'left', '900');
      TA.text(ctx, cd.title, 112, cardY + 18, 16, '#ffffff', 'left', '900');
      fitText(ctx, cd.sub, 80, cardY + 39, 13, VW - 112, '#c9d2f0', 'left', '700');
      ctx.globalAlpha = 1;
    }
  }

  /* start / game-over screens: the kite keeps flying on its own */
  function idle(g, dt) {
    if (!S) return;
    if (g.state() === 'ready') {
      windSet(0, 0);
      S.acc += dt;
      while (S.acc >= HS) {
        S.acc -= HS;
        var k = S.k, want = k.y + k.vy * 0.3 > 300 + Math.sin(S.n * HS * 0.7) * 90;
        physStep(k, want, 0);
        S.hold = want; S.wasHoldPhys = want;
        S.cam += 40 * HS; S.n++;
      }
      S.walk += dt;
      updateTail(dt);
    } else if (S.phase === 'dead') {
      windSet(0, 0);
      var kk = S.k; kk.vy += 420 * dt; kk.x += kk.vx * dt; kk.y += kk.vy * dt; S.deadT += dt;
      updateTail(dt);
    } else windSet(0, 0);
  }

  var DEBUG = /[?&]debug\b/.test(location.search);
  if (DEBUG) window.__kiteDrift = {
    S: function () { return S; }, physStep: physStep, gustForce: gustForce, speedAt: speedAt, diffAt: diffAt,
    hazardMargin: hazardMargin, wireFloor: wireFloor, legEnd: legEnd, legIdx: legIdx, HS: HS, AX: AX, AY: AY, L: L, KR: KR, PXM: PXM, DAILY_M: DAILY_M, WARN: WARN, FLOOR: FLOOR
  };

  TA.run({
    slug: 'kite-drift', width: VW, height: VH, maxScale: 1.25, waitForInput: true,
    coachIn: 'pill',
    modes: [
      { id: 'endless', label: 'Endless flight', hint: 'Six legs across the night city, each ending at a lantern gate. Clear the city gate at 2200 m, then fly on for bonus gates.' },
      { id: 'daily', label: "Today's run", hint: 'One fixed 1500 m course in three legs for everyone today. Reach the finish lanterns. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { FX = wrapFx(g.fx); newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onPause: function () { windSet(0, 0); },
    onMode: function (g) { FX = wrapFx(g.fx); newRun(g); },
    down: function () {},
    key: function () {}
  });
})();
