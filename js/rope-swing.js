/* Rope Swing — a grappling swing across a glowing canyon, stage by stage.
   Hold to fire your rope at the nearest hook and swing; let go to fly.
   Real pendulum physics (gravity, a taut rope, a little self-pumping on the
   forward swing). Seven canyon stages, each ending at a beacon (a checkpoint
   you can stand on), with one new thing per stage: the collapse, the high
   road with its gems, sliding hooks, boost rings, crumbling hooks, then the
   Summit Gate. Past the gate the canyon goes on forever.
   Every new hook is placed only after a simulated swing on the hook before it
   proves a fair release window reaches it (wider windows in the first stages).
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640;
  var C = TA.clamp, lerp = TA.lerp;
  var G = 1500;            // gravity, px/s^2
  var GRAB = 235;          // base rope reach (early stages reach further)
  var LMIN = 100, LMAX = 160, REEL = 230, UNREEL = 170;  // rope reels in (or pays out) to between LMIN and LMAX: no frantic short swings
  var SNAP = 260, SNAP_KEEP = 150;  // catching while nearly still starts a 260 px/s forward swing
  var PUMP = 700;          // forward-swing push, px/s^2
  var VSWING = 960, VMAX = 1150;
  var STEP = 1 / 120;      // physics step
  var RB_MUL = 1.1, RB_ADD = 30, RING_R = 30;  // boost ring: speed x1.1 + 30, catch radius
    var FLOOR = H + 26;      // below this you are lost in the abyss
  var NET_Y = H - 66;      // the safety net of the first stages
  var LEDGE_X = 64, LEDGE_Y = 430;   // the start cliff
  var PILLAR_Y = 430, PILLAR_HW = 24; // beacon pillars: top height, half width
  var M = 20;              // pixels per metre
  var LIVES = 3;
  var COL = { bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EAF6FF' };
  var FINAL = 7;
  var NODRAW = /[?&]debug\b/.test(location.search) && /[?&]nodraw\b/.test(location.search);   // test speed-up only

  /* ---------- the canyon: seven stages, then endless deep canyon ---------- */
  var STAGES = [null,
    { name: 'First Swings', sub: 'A net below catches every fall', hooks: 10, dx: [132, 165], dy: 55, y: [190, 285], need: 16, reach: 258, net: 99, vs: 0, pal: 1 },
    { name: 'The Collapse', sub: 'The canyon falls in behind you: keep moving', hooks: 14, dx: [142, 182], dy: 65, y: [175, 295], need: 12, reach: 250, net: 3, vs: 38, gap: 540, pal: 2 },
    { name: 'High Road', sub: 'Gems up high, safe hooks down low', hooks: 16, dx: [148, 188], dy: 70, y: [170, 300], need: 10, reach: 245, net: 2, vs: 50, gap: 520, fork: [3, 10], pal: 3 },
    { name: 'Sliding Hooks', sub: 'Pink hooks slide along a track', hooks: 18, dx: [152, 195], dy: 75, y: [160, 305], need: 9, reach: 242, net: 1, vs: 60, gap: 500, moving: 0.45, amp: [20, 34], per: [3.2, 4.0], fork: [7, 13], pal: 4 },
    { name: 'Boost Rings', sub: 'Fly through green rings for speed', hooks: 20, dx: [160, 215], dy: 80, y: [150, 310], need: 8, reach: 240, vs: 70, gap: 500, moving: 0.22, amp: [22, 38], per: [3.0, 3.8], rings: 0.6, fork: [12], pal: 5 },
    { name: 'Crumbling Hooks', sub: 'Gold hooks break: swing and go', hooks: 20, dx: [155, 205], dy: 80, y: [150, 315], need: 7, reach: 238, vs: 78, gap: 480, moving: 0.18, amp: [22, 40], per: [3.0, 3.6], crumble: 0.38, crumbleT: 1.75, rings: 0.3, fork: [6, 14], pal: 6 },
    { name: "Canyon's End", sub: 'Everything at once. The Summit Gate waits', hooks: 24, dx: [160, 220], dy: 85, y: [140, 320], need: 6, reach: 236, vs: 90, gap: 470, moving: 0.3, amp: [24, 44], per: [2.8, 3.6], crumble: 0.3, crumbleT: 1.5, rings: 0.35, fork: [5, 12, 18], pal: 7, final: true }
  ];
  function stageSpec(n) {
    if (n <= FINAL) return STAGES[n];
    var k = n - FINAL;
    return { name: 'Deep Canyon ' + k, sub: 'Beyond the gate: how far can you go?', hooks: 16, dx: [185 + Math.min(60, 10 * k), Math.min(300, 240 + 12 * k)], dy: 95, y: [130, 330], need: Math.max(3, 5 - k), reach: 235,
      vs: Math.min(300, 130 + 18 * k), gap: Math.max(320, 440 - 15 * k), moving: Math.min(0.45, 0.32 + 0.03 * k), amp: [26, Math.min(64, 46 + 4 * k)], per: [Math.max(2.0, 2.7 - 0.12 * k), 3.2],
      crumble: Math.min(0.42, 0.3 + 0.03 * k), crumbleT: Math.max(0.9, 1.35 - 0.08 * k), rings: 0.3, fork: [3 + (k % 3) * 2, 11], pal: 2 + (k % 6), deep: true };
  }

  /* ---------- one physics step, shared by the player, the generator and tests ---------- */
  // b: {x,y,vx,vy,att,hx,hy,hvx,hvy,L,Lt}
  function phys(b, h) {
    b.vy += G * h;
    if (b.att) {
      var rx = b.x - b.hx, ry = b.y - b.hy, rl = Math.hypot(rx, ry) || 1;
      if (ry > 0) {                         // below the hook: pump the forward swing
        var tx = -ry / rl, ty = rx / rl;
        if (tx < 0) { tx = -tx; ty = -ty; }
        var vt = b.vx * tx + b.vy * ty, pk = vt > -25 ? PUMP : -PUMP * 0.55;
        b.vx += tx * pk * h; b.vy += ty * pk * h;
      }
      if (b.L > b.Lt) b.L = Math.max(b.Lt, b.L - REEL * h);
      else if (b.L < b.Lt) b.L = Math.min(b.Lt, b.L + UNREEL * h);
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > VSWING) { b.vx *= VSWING / sp; b.vy *= VSWING / sp; }
    } else {
      var k = Math.exp(-0.04 * h); b.vx *= k; b.vy *= k;
    }
    b.x += b.vx * h; b.y += b.vy * h;
    if (b.att) {
      var dx = b.x - b.hx, dy = b.y - b.hy, d = Math.hypot(dx, dy) || 1;
      if (d > b.L) {
        var ux = dx / d, uy = dy / d;
        b.x = b.hx + ux * b.L; b.y = b.hy + uy * b.L;
        var vr = (b.vx - (b.hvx || 0)) * ux + (b.vy - (b.hvy || 0)) * uy;
        if (vr > 0) { b.vx -= vr * ux; b.vy -= vr * uy; }
      }
    }
    var s2 = Math.hypot(b.vx, b.vy);
    if (s2 > VMAX) { b.vx *= VMAX / s2; b.vy *= VMAX / s2; }
  }
  function attachBody(b, hx, hy) {
    var d = Math.hypot(b.x - hx, b.y - hy) || 1;
    b.att = true; b.hx = hx; b.hy = hy; b.hvx = 0; b.hvy = 0;
    b.L = d; b.Lt = C(d, LMIN, LMAX);
    // the catch keeps only the swing part of your speed; a near-still catch gets a forward snap
    var ux = (b.x - hx) / d, uy = (b.y - hy) / d, tx = -uy, ty = ux;
    if (tx < 0) { tx = -tx; ty = -ty; }
    var vr = b.vx * ux + b.vy * uy, vt = b.vx * tx + b.vy * ty;
    if (vr > 0) vr = 0;
    if (vt > -SNAP_KEEP && vt < SNAP) vt = SNAP;
    b.vx = ux * vr + tx * vt; b.vy = uy * vr + ty * vt;
  }
  /* Which hooks a rope fired now could catch: above you, not far behind, in reach. */
  function canGrab(px, py, hx, hy, reach) { var r = reach || GRAB; return hy < py - 18 && hx > px - 60 && (hx - px) * (hx - px) + (hy - py) * (hy - py) < r * r; }

  /* ---------- the fairness check used while building the course ----------
     From a plain catch on hook A, try letting go on every frame. Count the
     longest run of consecutive frames whose free flight reaches a point where
     the rope would pick hook B (in reach, above you, nearer than A) while you
     are still well above the abyss. */
  function flightReaches(b, ax, ay, bx, by, margin, isRelease, rA, rB) {
    var f = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, att: false };
    if (isRelease) sweetRelease(f);
    var gr = (rB || GRAB) * margin, ra = rA || GRAB;
    for (var i = 0; i < 132; i++) {
      phys(f, STEP); phys(f, STEP);
      if (f.y > H - 90) return null;
      if (by < f.y - 24 && bx > f.x - 60) {
        var dB = Math.hypot(bx - f.x, by - f.y);
        if (dB < gr) {
          var dA = Math.hypot(ax - f.x, ay - f.y);
          if (!(ay < f.y - 18 && ax > f.x - 60 && dA < ra) || dB < dA) return { t: (i + 1) / 60, x: f.x, y: f.y };
        }
      }
    }
    return null;
  }
  var ENTRY_A = 0.7;   // a plain catch: 40 degrees behind the hook
  /* path (optional) gets the release state used to hang a ring or gems on:
     path.pick 'air' = the longest flight in the window, else its middle. */
  function releaseWindow(ax, ay, bx, by, L, maxT, need, path, v0, ang, rA, rB) {
    var ea = ang == null ? ENTRY_A : ang;
    var b = { x: ax - L * Math.sin(ea), y: ay + L * Math.cos(ea), vx: v0 * Math.cos(ea), vy: v0 * Math.sin(ea), att: true, hx: ax, hy: ay, hvx: 0, hvy: 0, L: L, Lt: L };
    var run = 0, best = 0, bestAir = 0, n = Math.round(maxT * 60), cur = [], keep = null;
    for (var fr = 0; fr < n; fr++) {
      phys(b, STEP); phys(b, STEP);
      if (b.vx <= 0) { run = 0; cur = []; continue; }
      var r = flightReaches(b, ax, ay, bx, by, 0.92, true, rA, rB);
      if (r) {
        run++;
        if (path) {
          var st = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, t: r.t };
          cur.push(st);
          if (path.pick === 'air') { if (r.t > bestAir) { bestAir = r.t; keep = st; } }
          else if (run > best) keep = cur[cur.length >> 1];
        }
        if (run > best) best = run;
        if (!path && best >= need) return best;
      } else { run = 0; cur = []; }
    }
    if (path && keep) { path.x = keep.x; path.y = keep.y; path.vx = keep.vx; path.vy = keep.vy; path.t = keep.t; }
    return best;
  }
  /* A plain catch (300 px/s) with a long and a short rope must both have a
     window of `need` frames (the short rope a bit less); a crumbling hook
     gives you only its crumble time, and must also work from a slow catch. */
  function reachCheck(a, bx, by, path, need, rB) {
    var nd = need || 5, rA = a.reach || GRAB;
    var maxT = a.crumble ? a.crumbleT * 0.92 : 3.0;
    if (releaseWindow(a.x, a.y, bx, by, 150, maxT, nd, path, 300, null, rA, rB) < nd) return false;
    var n2 = Math.max(3, Math.round(nd * 0.6));
    if (releaseWindow(a.x, a.y, bx, by, 100, maxT, n2, null, 300, null, rA, rB) < n2) return false;
    if (a.crumble && (releaseWindow(a.x, a.y, bx, by, 150, maxT, 3, null, 120, null, rA, rB) < 3 || releaseWindow(a.x, a.y, bx, by, 90, maxT, 3, null, 120, null, rA, rB) < 3 ||
        releaseWindow(a.x, a.y, bx, by, 150, maxT, 3, null, SNAP, 0, rA, rB) < 3 || releaseWindow(a.x, a.y, bx, by, 100, maxT, 3, null, SNAP, 0, rA, rB) < 3)) return false;
    return true;
  }

  /* ---------- run state ---------- */
  var S;
  function hookPos(hk, t) {
    if (!hk.mv) return { x: hk.x, y: hk.y, vx: 0, vy: 0 };
    var w = Math.PI * 2 / hk.per, s = Math.sin(t * w + hk.ph), c = Math.cos(t * w + hk.ph) * w * hk.amp;
    return hk.mv === 'x' ? { x: hk.x + s * hk.amp, y: hk.y, vx: c, vy: 0 } : { x: hk.x, y: hk.y + s * hk.amp, vx: 0, vy: c };
  }

  function newRun(g) {
    S = {
      g: g, time: 0, phase: 'ledge',
      b: { x: 36, y: LEDGE_Y - 11, vx: 0, vy: 0, att: false, hx: 0, hy: 0, hvx: 0, hvy: 0, L: 0, Lt: 0 },
      cur: null, hooks: [], rings: [], beacons: [], forks: [], nextId: 0, rng: g.rng, genFix: 0, genChecked: 0, genFail: 0,
      gen: { stage: 1, count: 0, tail: null },
      cam: { x: -60, y: 0 }, voidX: -900, voidOn: false, maxX: 36, standOn: null,
      ptrHold: false, keyHold: {}, hold: false, missT: 0, missA: 0, fireT: 0, missLock: false,
      airT: 0, flying: false, flightSkips: 0, apexY: 999, passed: {}, leftLane: 0, lastFlightStartX: 36,
      hangT: 0, chain: 0, style: 0, bonus: 0, meters: 0, ringCount: 0, gemCount: 0, gemRun: 0, gemTotal: 0,
      bestFlight: 0, hooksUsed: 0, sweet: 0, nextMile: 100,
      stage: 1, maxStage: 1, cp: null, lives: LIVES, netLeft: STAGES[1].net, netAnim: 0, netTear: 0, netCatches: 0,
      crossed: false, falls: 0, stageT: 0, palFrom: 1, palTo: 1, palK: 1,
      trail: [], banner: null, style_b: '', style_bT: 0, tip: 0, deathT: 0, deathBy: '', msg: '', msgT: 0,
      crackT: 0, warnT: 0, rumbleT: 0, stars: [], embers: [], motes: [], callouts: [], intro: {}, lastSwingSide: 0
    };
    var r = TA.rng(7);
    for (var i = 0; i < 80; i++) S.stars.push({ x: r() * 1400, y: r() * 440, s: 0.5 + r() * 1.5, p: r() * 6.28 });
    for (var j = 0; j < 18; j++) S.motes.push({ x: r() * W, y: r() * H, v: 6 + r() * 14, p: r() * 6.28 });
    // the first hook is fixed: in reach from the ledge
    var h0 = addHook({ x: 172, y: 246, type: 'static', stage: 1, lane: 0, reach: STAGES[1].reach, ord: 1 });
    S.gen.tail = h0; S.gen.count = 1;
    while (S.gen.tail.x < 1500) genNext();
    showBanner(1);
    g.stat('dist', '0 m');
    g.setScore(0);
  }

  function addHook(o) {
    var hk = { id: S.nextId++, x: o.x, y: o.y, type: o.type || 'static', mv: o.mv || null, amp: o.amp || 0, per: o.per || 3, ph: o.ph || 0, crumble: o.type === 'crumble', crumbleT: o.crumbleT || 1.5, left: o.crumbleT || 1.5, gone: false, used: false, pulse: 0,
      stage: o.stage || 1, lane: o.lane || 0, reach: o.reach || GRAB, ord: o.ord || 0, gems: 0, from: o.from == null ? null : o.from, need: o.need || 0 };
    S.hooks.push(hk);
    return hk;
  }
  function sortHooks() { S.hooks.sort(function (a, b) { return a.x - b.x; }); }

  /* place one hook after `prev`, proven reachable from it */
  function place(prev, o, path) {
    var r = S.rng;
    var dx = r.range(o.dx[0], o.dx[1]);
    var y = C(prev.y + r.range(-o.dy, o.dy), o.y[0], o.y[1]);
    var roll = r(), type = 'static', mv = null, amp = 0, per = 3, ph = r() * 6.283, cT = o.crumbleT || 1.5;
    if (roll < (o.crumble || 0) && !prev.crumble) type = 'crumble';
    else if (roll < (o.crumble || 0) + (o.moving || 0)) {
      type = 'moving'; mv = r() < 0.5 ? 'x' : 'y'; amp = r.range(o.amp[0], o.amp[1]); per = r.range(o.per[0], o.per[1]);
      if (mv === 'y') y = C(y, o.y[0] + amp * 0.3, Math.min(o.y[1], 360 - amp));
    }
    if (prev.crumble) dx *= 0.86;
    var x = prev.x + dx, ok = false, pth = path || { t: 0 };
    for (var tries = 0; tries < 9 && !ok; tries++) {
      S.genChecked++;
      ok = true;
      var spots = mv ? (mv === 'x' ? [[x - amp, y], [x, y], [x + amp, y]] : [[x, y - amp], [x, y], [x, y + amp]]) : [[x, y]];
      for (var s = 0; s < spots.length && ok; s++) ok = reachCheck(prev, spots[s][0], spots[s][1], s === (spots.length > 1 ? 1 : 0) ? pth : null, o.need, o.reach);
      if (!ok) { S.genFix++; x = prev.x + (x - prev.x) * 0.88; y = lerp(y, C(prev.y - 10, o.y[0], o.y[1]), 0.3); amp *= 0.7; }
    }
    for (var k = 0; !ok && k < 8; k++) {
      // fallback: a plain static hook a short, gentle step ahead
      type = 'static'; mv = null; amp = 0; S.genFix++;
      x = prev.x + 150 - k * 7; y = C(prev.y - 18 - k * 4, o.y[0], o.y[1]);
      ok = reachCheck(prev, x, y, pth, Math.max(4, o.need - k), o.reach);
    }
    if (!ok) S.genFail++;
    var hk = addHook({ x: x, y: y, type: type, mv: mv, amp: amp, per: per, ph: ph, crumbleT: cT, stage: o.stage, lane: o.lane || 0, reach: o.reach, ord: o.ord, from: [prev.id], need: ok ? o.need : 0 });
    return { hk: hk, path: pth, ok: ok };
  }

  function stageOpts(sp, n, extra) {
    var o = { dx: sp.dx, dy: sp.dy, y: sp.y, need: sp.need, reach: sp.reach, moving: sp.moving || 0, amp: sp.amp || [20, 30], per: sp.per || [3, 4], crumble: sp.crumble || 0, crumbleT: sp.crumbleT || 1.5, stage: n, lane: 0 };
    for (var k in extra) o[k] = extra[k];
    return o;
  }

  /* a free flight from a proven release state; f is advanced in place */
  function flyTo(f, frames, cb) {
    sweetRelease(f);
    for (var i = 0; i < frames; i++) { phys(f, STEP); phys(f, STEP); if (cb) cb(f, i); }
  }

  function addRing(path, prev, hk) {
    if (!(path.t > 0.45)) return;
    var f = { x: path.x, y: path.y, vx: path.vx, vy: path.vy, att: false };
    flyTo(f, Math.round(path.t * 60 * 0.45));
    if (f.y > 40 && f.y < H - 140) {
      var sp = Math.hypot(f.vx, f.vy) || 1, ns = Math.min(VMAX, sp * RB_MUL + RB_ADD);
      var fb = { x: f.x, y: f.y, vx: f.vx / sp * ns, vy: f.vy / sp * ns };
      if (flightReaches(fb, prev.x, prev.y, hk.x, hk.y, 0.85, false, prev.reach, hk.reach)) S.rings.push({ x: f.x, y: f.y, a: Math.atan2(f.vy, f.vx), hit: false, t: 0, id: hk.id });
    }
  }
  function genNext() {
    var GN = S.gen, sp = stageSpec(GN.stage), r = S.rng;
    if (GN.count >= sp.hooks) {
      // stage end: the beacon, then the first hook of the next stage in reach from its top
      var n2 = GN.stage + 1, nsp = stageSpec(n2);
      var res = place(GN.tail, stageOpts(sp, n2, { dx: [168, 192], dy: 45, y: [238, 286], moving: 0, crumble: 0, need: Math.max(nsp.need, 8), reach: nsp.reach, ord: 1 }));
      var hk = res.hk, bx = Math.max(GN.tail.x + 34, hk.x - 128);
      if (!canGrab(bx, PILLAR_Y - 11, hk.x, hk.y, hk.reach)) bx = Math.max(GN.tail.x + 20, hk.x - 96);
      S.beacons.push({ x: bx, stage: GN.stage, final: !!sp.final, lit: false, t: 0, first: hk });
      GN.stage = n2; GN.count = 1; GN.tail = hk;
      sortHooks();
      return;
    }
    if (sp.fork && [].concat(sp.fork).indexOf(GN.count) > -1 && GN.count + 4 < sp.hooks && GN.tail.lane === 0 && !GN.tail.crumble) { genFork(sp, GN.stage); return; }
    var wantRing = (sp.rings || 0) > 0 && r() < sp.rings;
    var path = { t: 0, pick: 'air' };
    var prev = GN.tail;
    var rs = place(prev, stageOpts(sp, GN.stage, { ord: GN.count + 1 }), path);
    if (wantRing) addRing(path, prev, rs.hk);
    GN.count++; GN.tail = rs.hk;
    sortHooks();
  }

  /* the high road (gems, wider gaps, the stage's tricky hooks) and the low
     road (plain hooks close together) split and meet again */
  function genFork(sp, n) {
    var GN = S.gen, P = GN.tail, r = S.rng, base = GN.count;
    var oh = stageOpts(sp, n, { dx: [sp.dx[0] + 22, sp.dx[1] + 22], dy: 28, y: [100, 150], need: Math.max(5, sp.need - 4), lane: 1, moving: (sp.moving || 0) * 1.3, crumble: (sp.crumble || 0) * 1.3 });
    var ol = stageOpts(sp, n, { dx: [138, 168], dy: 26, y: [272, 335], need: sp.need + 2, lane: 2, moving: 0, crumble: 0 });
    var hi = [], lo = [], t = P, path, res, q;
    for (q = 0; q < 3; q++) {
      path = { t: 0 };
      oh.ord = base + q + 1;
      res = place(t, oh, path); hi.push(res.hk); res.hk.gems = 3; S.gemTotal += 3; t = res.hk;
    }
    var hl = hi[hi.length - 1];
    t = P;
    do { ol.ord = base + 1 + lo.length * 0.8; res = place(t, ol); lo.push(res.hk); t = res.hk; } while (t.x < hl.x - 50 && lo.length < 6);
    // the meeting hook: proven from both roads
    var ok = false, mx = 0, my = 0, pathH = { t: 0 };
    for (var tries = 0; tries < 14 && !ok; tries++) {
      var ll = lo[lo.length - 1];
      if (tries === 6 && lo.length < 7) { ol.ord = base + 1 + lo.length * 0.8; res = place(ll, ol); lo.push(res.hk); ll = res.hk; }
      mx = Math.max(hl.x, ll.x) + r.range(140, 175) - (tries % 6) * 8;
      my = C(lerp(hl.y, ll.y, 0.5) + r.range(-25, 25), 195, 260);
      S.genChecked++;
      ok = reachCheck(hl, mx, my, pathH, oh.need, sp.reach) && reachCheck(ll, mx, my, null, ol.need - 2, sp.reach);
      if (!ok) S.genFix++;
    }
    if (!ok) S.genFail++;
    var mh = addHook({ x: mx, y: my, type: 'static', stage: n, lane: 0, reach: sp.reach, ord: base + 4, from: [hl.id, lo[lo.length - 1].id], need: ok ? oh.need : 0 });
    S.forks.push({ x: P.x, hi: hi, lo: lo, merge: mh, from: P });
    GN.count += 4; GN.tail = mh;
    sortHooks();
  }

  /* ---------- helpers ---------- */
  function hookNow(hk) { return hookPos(hk, S.time); }
  function targetFor(px, py) {
    var best = null, bd = 1e9;
    for (var i = 0; i < S.hooks.length; i++) {
      var hk = S.hooks[i];
      if (hk.gone) continue;
      if (hk.x - 80 > px + hk.reach) break;
      var p = hookNow(hk);
      if (!canGrab(px, py, p.x, p.y, hk.reach)) continue;
      var d = Math.hypot(p.x - px, p.y - py);
      if (d < bd) { bd = d; best = hk; }
    }
    return best;
  }
  function holding() { if (S.ptrHold) return true; for (var k in S.keyHold) if (S.keyHold[k]) return true; return false; }
  function nextBeacon() { return S.beacons[S.stage - 1] || null; }
  function stageStartX() { return S.stage === 1 ? 36 : S.beacons[S.stage - 2].x; }

  function showBanner(n) {
    var sp = stageSpec(n);
    S.banner = { top: n <= FINAL ? 'STAGE ' + n + ' / ' + FINAL : 'BEYOND THE SUMMIT GATE', name: sp.name, sub: sp.sub, goal: sp.final ? 'Goal: reach the Summit Gate' : 'Goal: reach the beacon', t: 3.4, pal: sp.pal };
  }
  function callout(x, y, title, sub, col, below, follow) {
    S.lastCallT = S.time;
    S.callouts.push({ x: x, y: y, title: title, sub: sub, col: col, t: 0, life: 3.6, below: !!below, follow: follow || null });
    TA.tone({ f: 880, f2: 1320, d: 0.12, type: 'triangle', v: 0.12 });
    TA.tone({ f: 1320, d: 0.1, type: 'sine', v: 0.08, at: 0.1 });
  }

  function grab(g, hk) {
    var p = hookNow(hk), b = S.b;
    attachBody(b, p.x, p.y);
    S.cur = hk; S.fireT = 0.09; hk.pulse = 1; S.hangT = 0; S.standOn = null;
    if (S.phase === 'ledge') { S.phase = 'swing'; if (S.tip === 0) S.tip = 1; }
    var sp = stageSpec(S.stage);
    if (!S.voidOn && sp.vs > 0) {
      S.voidOn = true; S.voidX = b.x - (sp.gap || 500);
      if (!S.intro.collapse) {
        S.intro.collapse = true;
        S.callouts.push({ screen: true, x: 112, y: 300, title: 'THE COLLAPSE', sub: 'it eats the canyon: keep moving →', col: COL.pink, t: 0, life: 4 });
        TA.tone({ f: 90, f2: 50, d: 0.6, type: 'sawtooth', v: 0.16 }); TA.tone({ noise: true, f: 500, f2: 80, d: 0.7, v: 0.2 });
        g.fx.shake(5, 0.4);
      }
    }
    if (S.flying) endFlight(g, hk);
    S.flying = false; S.gemRun = 0;
    if (!hk.used) { hk.used = true; S.hooksUsed++; }
    if (hk.gems > 0) collectGems(g, hk, p);
    if (hk.crumble && hk.left === hk.crumbleT) S.crackT = 0;
    var col = hk.crumble ? COL.gold : hk.mv ? COL.pink : COL.cyan;
    g.fx.burst(p.x, p.y, col, 12, 170, 2.4, 0.4);
    g.fx.ring(p.x, p.y, COL.white, 26, 0.25);
    TA.tone({ f: 520, f2: 260, d: 0.09, type: 'triangle', v: 0.18 });
    TA.tone({ noise: true, f: 2600, f2: 900, d: 0.05, v: 0.08, hp: true });
    g.buzz(6);
  }

  function release(g) {
    var b = S.b;
    if (!b.att) return;
    S.leftLane = S.cur ? S.cur.lane : 0;
    b.att = false; S.cur = null;
    S.flying = true; S.airT = 0; S.flightSkips = 0; S.apexY = b.y; S.passed = {};
    if (S.tip === 1) S.tip = 2;
    if (sweetRelease(b)) {
      S.sweet++;
      var pts = 5 * mult();
      S.style += pts; refreshScore(g);
      g.fx.text(b.x, b.y - 22, 'SWEET RELEASE +' + pts, COL.green, 15);
      g.fx.spray(b.x, b.y, COL.green, 12, Math.atan2(-b.vy, -b.vx), 0.7, 220);
      TA.tone({ f: 660, f2: 1320, d: 0.14, type: 'triangle', v: 0.16 });
    } else g.fx.spray(b.x, b.y, COL.cyan, 6, Math.atan2(-b.vy, -b.vx), 0.8, 160);
    g.sfx('whoosh');
  }

  /* Letting go while rising forward at speed (22 to 60 degrees up) is a sweet release: +7% speed. */
  function sweetRelease(b) {
    var sp = Math.hypot(b.vx, b.vy), ang = Math.atan2(-b.vy, b.vx);
    if (!(b.vx > 0 && sp > 520 && ang > 0.38 && ang < 1.05)) return false;
    var k = Math.min(1.07, VMAX / sp); b.vx *= k; b.vy *= k;
    return true;
  }
  function mult() { return 1 + Math.min(3, Math.floor(S.chain / 3)); }

  function endFlight(g, hk) {
    var a = S.airT, b = S.b;
    if (a > S.bestFlight) S.bestFlight = a;
    if (a >= 0.7) {
      S.chain++;
      var m = mult(), base = Math.round(14 * a * a) + 10 * S.flightSkips + (S.apexY < 40 ? 20 : 0);
      var pts = base * m;
      S.style += pts; refreshScore(g);
      var label = '+' + pts + (S.flightSkips ? '  SKIP' + (S.flightSkips > 1 ? ' x' + S.flightSkips : '') : '') + (S.apexY < 40 ? '  SKY HIGH' : '');
      g.fx.text(b.x, b.y - 26, label, m > 1 ? COL.gold : COL.white, 14 + Math.min(8, a * 4));
      g.sfx('combo', Math.min(12, S.chain));
      if (S.chain % 3 === 0 && S.chain <= 9) { S.style_b = 'STYLE x' + mult(); S.style_bT = 1.1; }
    }
  }

  function refreshScore(g) { g.setScore(S.meters + S.style + S.bonus); }

  /* ---------- update ---------- */
  function update(g, dt) {
    var b = S.b, i;
    S.time += dt; S.stageT += dt;
    if (S.banner && g.begun) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    if (S.style_bT > 0) S.style_bT -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.fireT > 0) S.fireT -= dt;
    if (S.missT > 0) S.missT -= dt;
    if (S.netAnim > 0) S.netAnim -= dt;
    if (S.netTear > 0) S.netTear -= dt;
    if (S.palK < 1) S.palK = Math.min(1, S.palK + dt / 1.6);
    for (i = 0; i < S.hooks.length; i++) if (S.hooks[i].pulse > 0) S.hooks[i].pulse -= dt * 3;
    for (i = S.callouts.length - 1; i >= 0; i--) { S.callouts[i].t += dt; if (S.callouts[i].t > S.callouts[i].life) S.callouts.splice(i, 1); }
    for (i = 0; i < S.beacons.length; i++) S.beacons[i].t += dt;

    if (S.phase === 'dead') {
      S.deathT += dt;
      if (S.deathBy === 'fall') { b.vy += G * 0.4 * dt; b.y += b.vy * dt * 0.3; }
      updateCam(dt);
      if (S.deathT > 0.9) {
        g.timeScale = 1;
        if (S.lives > 0) respawn(g);
        else finish(g);
      }
      return;
    }

    var hold = holding();
    S.hold = hold;
    if (S.phase === 'ledge') {
      if (hold) { var t0 = targetFor(b.x, b.y); if (t0) grab(g, t0); }
      if (S.phase === 'ledge') { collapse(g, dt); introCheck(g); updateCam(dt); return; }
    }

    /* rope: let go, or catch the nearest hook while held */
    if (!hold && b.att) release(g);
    if (hold && !b.att) {
      var ti = targetFor(b.x, b.y);
      if (ti) grab(g, ti);
      else if (!S.missLock) { S.missLock = true; S.missT = 0.18; S.missA = Math.atan2(-0.8, 0.6); g.sfx('miss'); }
    }
    if (!hold) S.missLock = false;

    /* crumbling hook */
    if (b.att && S.cur) {
      var hk = S.cur;
      S.hangT += dt;
      if (hk.crumble) {
        hk.left -= dt;
        S.crackT -= dt;
        if (S.crackT <= 0) { S.crackT = 0.22; TA.tone({ f: 1500 + Math.random() * 400, d: 0.025, type: 'square', v: 0.06 }); var cp = hookNow(hk); g.fx.burst(cp.x, cp.y - 14, COL.gold, 3, 60, 1.6, 0.4); }
        if (hk.left <= 0) {
          hk.gone = true;
          var hp = hookNow(hk);
          g.fx.burst(hp.x, hp.y, COL.gold, 22, 220, 3, 0.7);
          g.fx.spray(hp.x, hp.y, '#c9a24a', 10, Math.PI / 2, 1.2, 140, 600);
          g.sfx('hit'); g.fx.shake(4, 0.15);
          S.leftLane = hk.lane;
          b.att = false; S.cur = null; S.flying = true; S.airT = 0; S.flightSkips = 0; S.apexY = b.y; S.passed = {};
          S.missLock = true;
        }
      }
      if (S.hangT > 2.6 && S.chain > 0) { S.chain = 0; g.fx.text(b.x, b.y - 30, 'style lost', '#9aa3c7', 12); }
      // a soft rope creak at the bottom of each swing
      var side = b.x > b.hx ? 1 : -1;
      if (side !== S.lastSwingSide) { S.lastSwingSide = side; if (Math.abs(b.vx) > 160) TA.tone({ f: 180 + Math.abs(b.vx) * 0.12, f2: 120, d: 0.08, type: 'triangle', v: 0.05 }); }
    }

    /* physics */
    var n = Math.max(1, Math.ceil(dt / STEP - 1e-6)), h = dt / n;
    for (var s = 0; s < n; s++) {
      if (b.att && S.cur) { var hp2 = hookPos(S.cur, S.time - dt + h * (s + 1)); b.hx = hp2.x; b.hy = hp2.y; b.hvx = hp2.vx; b.hvy = hp2.vy; }
      phys(b, h);
      checkRings(g);
    }

    /* flight bookkeeping */
    if (S.flying) {
      S.airT += dt;
      if (b.y < S.apexY) S.apexY = b.y;
      for (i = 0; i < S.hooks.length; i++) {
        var k = S.hooks[i];
        if (k.gone || S.passed[k.id]) continue;
        var kp = hookNow(k);
        if (kp.x > b.x) break;
        if (kp.x < b.x - 40 || k.x < S.lastFlightStartX) continue;
        S.passed[k.id] = true;
        if (!k.used && (k.lane === 0 || k.lane === S.leftLane)) S.flightSkips++;
      }
      if (S.airT > 1.2 && Math.floor(S.airT * 4) !== Math.floor((S.airT - dt) * 4)) TA.tone({ f: 300 + S.airT * 120, d: 0.04, type: 'sine', v: 0.05 });
    }
    if (!S.flying) S.lastFlightStartX = b.x;

    /* distance, stages */
    if (b.x > S.maxX) {
      S.maxX = b.x;
      var m = Math.max(0, Math.floor((S.maxX - 36) / M));
      if (m !== S.meters) { S.meters = m; refreshScore(g); g.stat('dist', m + ' m'); }
      if (m >= S.nextMile) { TA.sfx('coin', 6); S.nextMile += 100; }
    }
    var bc = nextBeacon();
    if (bc && b.x > bc.x) stageClear(g, bc);
    collapse(g, dt);
    if (S.phase === 'dead') return;

    /* landing: the start cliff and the beacon tops are solid */
    if (!b.att && b.vy > 0) {
      if (b.x < LEDGE_X && b.y > LEDGE_Y - 11 && b.y < LEDGE_Y + 30) land(g, null);
      else for (i = 0; i < S.beacons.length; i++) {
        var P = S.beacons[i];
        if (Math.abs(b.x - P.x) < PILLAR_HW && b.y > PILLAR_Y - 11 && b.y < PILLAR_Y + 24) { land(g, P); break; }
        if (P.x > b.x + 100) break;
      }
    }
    /* the safety net */
    if (S.phase !== 'ledge' && !b.att && b.vy > 0 && b.y > NET_Y && S.netLeft > 0) netCatch(g);
    if (b.y > FLOOR) loseLife(g, 'fall');

    /* course upkeep */
    while (S.gen.tail.x < S.cam.x + W + 760) genNext();
    var keepX = Math.min(S.cp ? S.cp.x : 0, S.cam.x) - 320;
    while (S.hooks.length > 4 && S.hooks[0].x < keepX && S.hooks[0] !== S.cur) S.hooks.shift();
    for (i = S.rings.length - 1; i >= 0; i--) if (S.rings[i].x < keepX) S.rings.splice(i, 1);
    introCheck(g);

    /* trail */
    S.trail.push({ x: b.x, y: b.y });
    if (S.trail.length > 22) S.trail.shift();
    updateCam(dt);
  }

  function collapse(g, dt) {
    var b = S.b;
    if (!S.voidOn) return;
    var sp = stageSpec(S.stage);
    S.voidX += (sp.vs || 0) * dt;
    var gapMax = sp.gap || 500;
    if (S.voidX < b.x - gapMax) S.voidX = b.x - gapMax;
    var gap = b.x - S.voidX;
    if (gap < 190) { S.warnT -= dt; if (S.warnT <= 0) { S.warnT = 0.15 + gap / 400; g.sfx('tick'); } }
    S.rumbleT -= dt;
    if (S.rumbleT <= 0) { S.rumbleT = 1.1 + Math.random() * 0.8; if (gap < 360) TA.tone({ noise: true, f: 220, f2: 60, d: 0.5, v: 0.08 + 0.1 * (1 - gap / 360) }); }
    if (Math.random() < 0.6) g.fx.spray(S.voidX - 4, S.cam.y + Math.random() * H, Math.random() < 0.5 ? COL.violet : COL.pink, 1, Math.PI, 1.0, 90, -40);
    if (Math.random() < 0.08) g.fx.spray(S.voidX - 10, S.cam.y + Math.random() * 120, '#4a3a7a', 1, Math.PI / 2, 0.4, 60, 500);
    if (gap < 0) loseLife(g, 'void');
  }

  function land(g, P) {
    var b = S.b;
    b.vx = 0; b.vy = 0; b.att = false; S.cur = null; S.flying = false; S.chain = 0;
    if (P) { b.x = C(b.x, P.x - PILLAR_HW + 6, P.x + PILLAR_HW - 6); b.y = PILLAR_Y - 11; } else { b.y = LEDGE_Y - 11; b.x = Math.min(b.x, LEDGE_X - 8); }
    S.phase = 'ledge'; S.standOn = P;
    g.sfx('land'); g.fx.burst(b.x, b.y + 10, COL.cyan, 8, 90, 2, 0.35);
    if (P) g.fx.text(b.x, b.y - 34, 'SAFE LANDING', COL.cyan, 13);
  }

  function netCatch(g) {
    var b = S.b;
    S.netLeft--; S.netCatches++; S.netAnim = 0.6; S.chain = 0;
    if (S.netLeft <= 0) S.netTear = 1.2;
    b.y = NET_Y;
    // bounce up under the next hook ahead, so a held rope catches it on the way up
    var tgt = null;
    for (var i = 0; i < S.hooks.length; i++) { var hk = S.hooks[i]; if (!hk.gone && hk.x > b.x - 30 && hk.lane !== 1) { tgt = hk; break; } }
    var ty = tgt ? tgt.y + 72 : 330, rise = Math.max(120, NET_Y - ty);
    var vy = -Math.sqrt(2 * G * rise), tUp = -vy / G;
    b.vy = vy; b.vx = tgt ? C((tgt.x - 26 - b.x) / tUp, -160, 320) : 80;
    S.flying = true; S.airT = 0; S.flightSkips = 0; S.apexY = b.y; S.passed = {}; S.missLock = false;
    g.sfx('spring'); g.fx.burst(b.x, NET_Y, COL.cyan, 16, 200, 2.4, 0.5); g.buzz(12);
    g.fx.text(C(b.x, S.cam.x + 120, S.cam.x + W - 120), NET_Y - 40, S.netLeft > 0 ? 'NET CATCH! hold to grab' : 'LAST NET CATCH!', COL.cyan, 15);
  }

  function loseLife(g, by) {
    if (S.phase === 'dead') return;
    S.phase = 'dead'; S.deathBy = by; S.deathT = 0; S.b.att = false; S.cur = null;
    S.lives--; S.falls++;
    g.timeScale = 0.5;
    var b = S.b;
    if (by === 'fall') {
      g.fx.burst(b.x, H - 20, COL.pink, 30, 300, 3, 0.8);
      g.fx.spray(b.x, H - 20, COL.violet, 18, -Math.PI / 2, 0.8, 360, 700);
      g.sfx('hurt'); g.fx.shake(8, 0.35);
    } else {
      g.fx.burst(b.x, b.y, COL.violet, 40, 340, 3.5, 0.8);
      g.fx.flash(COL.violet, 0.35);
      g.sfx('boom'); g.fx.shake(12, 0.45);
    }
    g.buzz([30, 30, 60]);
  }

  function respawn(g) {
    var b = S.b, P = S.cp;
    S.phase = 'ledge'; S.standOn = P; S.deathBy = '';
    b.att = false; b.vx = 0; b.vy = 0; S.cur = null; S.flying = false; S.chain = 0; S.trail = []; S.hangT = 0;
    if (P) { b.x = P.x; b.y = PILLAR_Y - 11; } else { b.x = 36; b.y = LEDGE_Y - 11; }
    S.voidOn = false; S.voidX = b.x - 900;
    for (var i = 0; i < S.hooks.length; i++) { var hk = S.hooks[i]; if (hk.x > b.x - 40 && hk.crumble) { hk.gone = false; hk.left = hk.crumbleT; } }
    S.netLeft = stageSpec(S.stage).net || 0;
    S.cam.x = P ? b.x - 125 : -60; S.cam.y = 0;
    S.msg = S.lives === 1 ? 'Last rope! Back at the ' + (P ? 'beacon' : 'cliff') : 'Back at the ' + (P ? 'beacon' : 'cliff') + ' · ' + S.lives + ' ropes left'; S.msgT = 2.4;
    g.fx.ring(b.x, b.y, COL.cyan, 50, 0.5); g.sfx('select');
  }

  function stageClear(g, bc) {
    var n = S.stage;
    bc.lit = true; bc.t = 0;
    S.cp = bc;
    var pts = 50 * Math.min(n, 12);
    S.bonus += pts;
    g.fx.burst(bc.x + 14, PILLAR_Y - 70, COL.gold, 30, 260, 3, 0.9);
    g.fx.ring(bc.x + 14, PILLAR_Y - 70, COL.gold, 80, 0.6);
    [0, 2, 4, 7, 9].forEach(function (st, i) { TA.tone({ f: TA.note(st + (n % 3), 523), d: 0.16, type: 'triangle', v: 0.15, at: i * 0.07 }); });
    g.buzz(20);
    if (bc.final && !S.crossed) {
      S.crossed = true;
      var lb = 100 * S.lives;
      S.bonus += 300 + lb;
      S.msg = 'CANYON CROSSED!  +' + (300 + lb + pts); S.msgT = 3.4;
      g.fx.flash(COL.gold, 0.3); g.fx.shake(6, 0.4);
      for (var q = 0; q < 4; q++) g.fx.burst(S.cam.x + 60 + q * 90, S.cam.y + 140 + (q % 2) * 50, q % 2 ? COL.pink : COL.cyan, 24, 280, 3, 1.0);
      TA.sfx('win');
    } else {
      g.fx.text(C(bc.x, S.cam.x + 90, S.cam.x + W - 90), PILLAR_Y - 110, 'CHECKPOINT +' + pts, COL.gold, 18);
    }
    if ((n === 3 || n === 6) && S.lives < LIVES) { S.lives++; g.fx.text(S.b.x, S.b.y - 50, '+1 ROPE', COL.green, 16); TA.sfx('power'); }
    S.stage = n + 1; S.maxStage = Math.max(S.maxStage, S.stage); S.stageT = 0;
    var sp = stageSpec(S.stage);
    S.netLeft = sp.net || 0;
    S.palFrom = curPal(); S.palTo = sp.pal; S.palK = 0;
    showBanner(S.stage);
    refreshScore(g);
  }
  function curPal() { return S.palK >= 0.5 ? S.palTo : S.palFrom; }

  function finish(g) {
    var sp = stageSpec(S.maxStage);
    var where = S.crossed ? 'You crossed the canyon and reached ' + sp.name + '.' : 'You reached stage ' + S.maxStage + ' of ' + FINAL + ': ' + sp.name + '.';
    g.over({
      title: S.crossed ? 'Canyon crossed!' : (S.deathBy === 'void' ? 'Caught by the collapse' : 'Out of ropes'),
      message: where + ' ' + S.meters + ' m, ' + S.gemCount + ' gem' + (S.gemCount === 1 ? '' : 's') + '.',
      stats: [['Stage', S.maxStage > FINAL ? 'Deep ' + (S.maxStage - FINAL) : S.maxStage + ' / ' + FINAL], ['Distance', S.meters + ' m'], ['Gems', S.gemCount], ['Best flight', S.bestFlight.toFixed(1) + ' s']],
      delay: 250
    });
  }

  function checkRings(g) {
    var b = S.b;
    for (var i = 0; i < S.rings.length; i++) {
      var rg = S.rings[i];
      if (rg.hit) continue;
      if ((b.x - rg.x) * (b.x - rg.x) + (b.y - rg.y) * (b.y - rg.y) < RING_R * RING_R) {
        rg.hit = true; rg.t = 0; S.ringCount++;
        var sp = Math.hypot(b.vx, b.vy) || 1, ns = Math.min(VMAX, sp * RB_MUL + RB_ADD);
        b.vx = b.vx / sp * ns; b.vy = b.vy / sp * ns;
        var pts = 25 * mult();
        S.style += pts; refreshScore(g);
        g.fx.ring(rg.x, rg.y, COL.green, 60, 0.4);
        g.fx.burst(rg.x, rg.y, COL.green, 16, 240, 2.6, 0.5);
        g.fx.text(rg.x, rg.y - 30, 'BOOST +' + pts, COL.green, 16);
        g.fx.flash(COL.green, 0.08);
        g.sfx('power'); g.buzz(10);
      }
    }
  }
  /* each hook on the high road carries gems: catch the hook, keep the gems */
  function collectGems(g, hk, p) {
    var n = hk.gems, pts = 15 * n * mult();
    hk.gems = 0; hk.gemT = 0.5; S.gemCount += n; S.gemRun += n;
    S.bonus += pts; refreshScore(g);
    for (var q = 0; q < n; q++) {
      var a = S.time * 2 + q * 2.094;
      g.fx.burst(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20, COL.gold, 8, 150, 2.2, 0.45);
      TA.tone({ f: TA.note(Math.min(12, 3 + q * 2), 660), d: 0.09, type: 'square', v: 0.1, at: q * 0.06 });
    }
    g.fx.ring(p.x, p.y, COL.gold, 40, 0.35);
    g.fx.text(p.x, p.y - 40, '+' + n + ' GEMS  +' + pts, COL.gold, 15);
    g.buzz(8);
  }

  /* the first time something new comes into view, point at it */
  function introCheck(g) {
    var edge = S.cam.x + W - 30, i;
    if (!S.intro.beacon && S.beacons[0] && S.beacons[0].x < edge - 20) { S.intro.beacon = true; var b0 = S.beacons[0]; callout(b0.x + 14, PILLAR_Y - 70, 'BEACON', 'checkpoint: reach it to clear the stage', COL.gold, false); }
    if (!S.intro.net && S.stage === 1 && g.begun && S.time > 0.4) { S.intro.net = true; S.callouts.push({ x: 200, y: NET_Y, title: 'SAFETY NET', sub: 'catches you in the first stages', col: COL.cyan, t: 0, life: 3.4, below: false, netLabel: true }); }
    if (S.time - (S.lastCallT == null ? -9 : S.lastCallT) < 2.6) return;   // one new thing at a time
    for (i = 0; i < S.hooks.length; i++) {
      var hk = S.hooks[i];
      if (hk.x > edge) break;
      if (hk.x < S.cam.x + 40 || hk.gone) continue;
      if (hk.mv && !S.intro.moving) { S.intro.moving = true; callout(hk.x, hk.y, 'SLIDING HOOK', 'it moves: catch it as it passes', COL.pink, hk.y < 200, hk); return; }
      else if (hk.crumble && !S.intro.crumble) { S.intro.crumble = true; callout(hk.x, hk.y, 'CRUMBLING HOOK', 'breaks soon after you grab it', COL.gold, hk.y < 200, hk); return; }
    }
    for (i = 0; i < S.forks.length; i++) {
      var f = S.forks[i];
      if (S.intro.fork) break;
      if (f.hi[0].x < edge && f.hi[0].x > S.cam.x + 60) {
        S.intro.fork = true;
        callout(f.hi[0].x, f.hi[0].y, 'HIGH ROAD', 'gems, bigger gaps: fly high', COL.gold, false);
        callout(f.lo[0].x, f.lo[0].y, 'LOW ROAD', 'safe and steady', COL.cyan, true);
        return;
      }
    }
    if (!S.intro.ring) for (i = 0; i < S.rings.length; i++) { var rg = S.rings[i]; if (rg.x < edge && rg.x > S.cam.x + 40) { S.intro.ring = true; callout(rg.x, rg.y, 'BOOST RING', 'fly through it for speed', COL.green, rg.y < 220); break; } }
  }

  function updateCam(dt) {
    var b = S.b;
    var tx = b.x - 125 + C(b.vx * 0.06, -20, 40);
    if (S.phase === 'ledge' && !S.standOn) tx = Math.max(-60, b.x - 96);
    var ty = Math.min(0, b.y - 110);
    if (S.phase === 'dead' && S.deathBy === 'fall') ty = 0;
    var k = 1 - Math.exp(-5 * dt);
    S.cam.x = lerp(S.cam.x, tx, k);
    S.cam.y = lerp(S.cam.y, ty, k);
  }

  /* ---------- draw ---------- */
  // per-stage palettes: sky top / mid / bottom, haze, wall fills, wall edges, crystal colours
  var PAL = [null,
    { sky: ['#111a33', '#0c1124', '#080A12'], haze: 'rgba(77,141,255,0.55)', wall: ['#121a38', '#0e142c', '#0a0e1f'], edge: ['rgba(77,141,255,0.22)', 'rgba(53,217,242,0.28)', 'rgba(53,217,242,0.3)'], cr: [COL.cyan, COL.blue] },
    { sky: ['#1a1233', '#110c24', '#0a0812'], haze: 'rgba(139,92,246,0.6)', wall: ['#1a1338', '#140f2c', '#0d0a1f'], edge: ['rgba(139,92,246,0.25)', 'rgba(244,114,182,0.28)', 'rgba(139,92,246,0.35)'], cr: [COL.violet, COL.pink] },
    { sky: ['#241a2a', '#16101e', '#0b0910'], haze: 'rgba(255,209,102,0.45)', wall: ['#22182e', '#181124', '#0f0b18'], edge: ['rgba(255,209,102,0.2)', 'rgba(255,209,102,0.26)', 'rgba(139,92,246,0.3)'], cr: [COL.gold, COL.violet] },
    { sky: ['#2a1028', '#1a0c1e', '#0d0712'], haze: 'rgba(244,114,182,0.55)', wall: ['#2a1230', '#1d0e24', '#120a18'], edge: ['rgba(244,114,182,0.24)', 'rgba(244,114,182,0.3)', 'rgba(77,141,255,0.28)'], cr: [COL.pink, COL.blue] },
    { sky: ['#0e2220', '#0a1718', '#070d10'], haze: 'rgba(163,230,53,0.4)', wall: ['#0f2424', '#0b1a1c', '#081214'], edge: ['rgba(163,230,53,0.2)', 'rgba(53,217,242,0.26)', 'rgba(163,230,53,0.28)'], cr: [COL.green, COL.cyan] },
    { sky: ['#2a1c10', '#1c120c', '#0e0a08'], haze: 'rgba(255,170,80,0.45)', wall: ['#2a1d12', '#1e140e', '#140d0a'], edge: ['rgba(255,209,102,0.24)', 'rgba(255,170,80,0.28)', 'rgba(244,114,182,0.26)'], cr: [COL.gold, '#ff9a5a'] },
    { sky: ['#160c30', '#0e0a22', '#07060f'], haze: 'rgba(53,217,242,0.5)', wall: ['#170f36', '#110c28', '#0b081a'], edge: ['rgba(53,217,242,0.25)', 'rgba(244,114,182,0.3)', 'rgba(139,92,246,0.35)'], cr: [COL.cyan, COL.pink], aurora: true }
  ];
  function palOf(i) { return PAL[((i - 1) % 7) + 1]; }
  function ridge(x, seed, amp) { return Math.sin(x * 0.011 + seed) * amp + Math.sin(x * 0.027 + seed * 2.3) * amp * 0.45 + Math.sin(x * 0.061 + seed * 5.1) * amp * 0.18; }

  function drawSky(ctx, P, alpha) {
    var cx = S.cam.x, cy = S.cam.y, t = S.time;
    ctx.save(); ctx.globalAlpha = alpha;
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, P.sky[0]); gr.addColorStop(0.55, P.sky[1]); gr.addColorStop(1, P.sky[2]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    if (P.aurora) {
      ctx.globalCompositeOperation = 'lighter';
      for (var a = 0; a < 3; a++) {
        ctx.beginPath();
        for (var x = -10; x <= W + 10; x += 20) { var yy = 70 + a * 26 + Math.sin(x * 0.012 + t * 0.6 + a) * 22 - cy * 0.05; if (x === -10) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
        ctx.strokeStyle = a === 1 ? 'rgba(244,114,182,0.16)' : 'rgba(53,217,242,0.16)'; ctx.lineWidth = 18 - a * 4; ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    TA.glow(ctx, 300 - (cx * 0.03) % 600, 120 - cy * 0.05, 130, P.haze, 0.32 * alpha);
  }
  function drawWalls(ctx, P, alpha) {
    var cx = S.cam.x, cy = S.cam.y;
    var layers = [[0.12, 1.2, 70, 400], [0.3, 3.7, 60, 470], [0.55, 6.1, 46, 540]];
    ctx.save(); ctx.globalAlpha = alpha;
    for (var l = 0; l < layers.length; l++) {
      var L = layers[l], par = L[0], base = L[3] - cy * par;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (var x = -10; x <= W + 20; x += 14) ctx.lineTo(x, base + ridge(x + cx * par, L[1], L[2]));
      ctx.lineTo(W + 20, H); ctx.closePath();
      ctx.fillStyle = P.wall[l]; ctx.fill();
      ctx.strokeStyle = P.edge[l]; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var x2 = -10; x2 <= W + 20; x2 += 14) { var yy = base + ridge(x2 + cx * par, L[1], L[2]); if (x2 === -10) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy); }
      ctx.stroke();
      if (l === 1) {   // glowing crystal clusters on the middle wall
        var off = cx * par, k0 = Math.floor((off - 40) / 230), k1 = Math.floor((off + W + 40) / 230);
        for (var kk = k0; kk <= k1; kk++) {
          var hsh = Math.abs(Math.sin(kk * 91.7) * 1000) % 1;
          if (hsh < 0.35) continue;
          var px = kk * 230 + hsh * 120 - off, py = base + ridge(px + off, L[1], L[2]) + 3;
          var cc = hsh > 0.62 ? P.cr[0] : P.cr[1];
          TA.glow(ctx, px, py - 6, 22, cc, 0.35 * alpha);
          ctx.fillStyle = cc; ctx.globalAlpha = 0.75 * alpha;
          ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px - 1, py - 15); ctx.lineTo(px + 2, py); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(px + 1, py); ctx.lineTo(px + 6, py - 9); ctx.lineTo(px + 8, py); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = alpha;
        }
      }
    }
    ctx.restore();
  }
  function drawBg(ctx) {
    var cx = S.cam.x, cy = S.cam.y, t = S.time;
    var A = palOf(S.palFrom), B = palOf(S.palTo), k = S.palK;
    drawSky(ctx, A, 1);
    if (B !== A) drawSky(ctx, B, k);
    // stars
    for (var i = 0; i < S.stars.length; i++) {
      var st = S.stars[i], sx = ((st.x - cx * 0.06) % 1400 + 1400) % 1400 - 500;
      if (sx < -4 || sx > W + 4) continue;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.7 + st.p);
      ctx.fillStyle = i % 5 === 0 ? COL.cyan : '#c8d4ff';
      ctx.fillRect(sx, st.y - cy * 0.06, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    drawWalls(ctx, A, 1);
    if (B !== A) drawWalls(ctx, B, k);
    // drifting dust motes
    ctx.fillStyle = 'rgba(234,246,255,0.35)';
    for (var m = 0; m < S.motes.length; m++) {
      var mo = S.motes[m], mx = ((mo.x - cx * 0.8) % W + W) % W, my = ((mo.y - t * mo.v - cy * 0.8) % H + H) % H;
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + mo.p);
      ctx.fillRect(mx + Math.sin(t + mo.p) * 6, my, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }
  /* hanging rock teeth along the top, in front of the walls */
  function drawCeiling(ctx) {
    var cx = S.cam.x, cy = S.cam.y, par = 0.85, off = cx * par;
    var k0 = Math.floor(off / 70) - 1, k1 = Math.floor((off + W) / 70) + 1, top = -cy * par;
    ctx.save();
    for (var k = k0; k <= k1; k++) {
      var hs = Math.abs(Math.sin(k * 43.1) * 1000) % 1;
      var x = k * 70 - off + hs * 30, len = 10 + hs * 30;
      ctx.fillStyle = '#070912';
      ctx.beginPath(); ctx.moveTo(x - 18, top - 160); ctx.lineTo(x + 18, top - 160); ctx.lineTo(x + 7, top + len * 0.6); ctx.lineTo(x, top + len); ctx.lineTo(x - 6, top + len * 0.5); ctx.closePath(); ctx.fill();
      if (hs > 0.6) { ctx.fillStyle = 'rgba(53,217,242,0.5)'; ctx.fillRect(x - 1, top + len - 4, 2, 3); }
    }
    ctx.restore();
  }

  function drawAbyss(ctx) {
    var t = S.time, top = H - 46;
    var gr = ctx.createLinearGradient(0, top - 60, 0, H + 40);
    gr.addColorStop(0, 'rgba(244,114,182,0)'); gr.addColorStop(0.5, 'rgba(139,92,246,0.35)'); gr.addColorStop(1, 'rgba(244,114,182,0.55)');
    ctx.fillStyle = gr; ctx.fillRect(-20, top - 60, W + 40, H + 100 - top);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 2; k++) {
      ctx.strokeStyle = k ? 'rgba(53,217,242,0.45)' : 'rgba(244,114,182,0.7)';
      ctx.lineWidth = k ? 1.5 : 2.5;
      ctx.beginPath();
      for (var x = -10; x <= W + 20; x += 10) {
        var wx = x + S.cam.x;
        var y = top + 18 + k * 10 + Math.sin(wx * 0.03 + t * (2 + k)) * 4 + Math.sin(wx * 0.07 - t * 3) * 2;
        if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (S.embers.length < 26 && Math.random() < 0.4) S.embers.push({ x: Math.random() * W, y: H + 4, v: 20 + Math.random() * 40, l: 1.6 + Math.random() });
    for (var i = S.embers.length - 1; i >= 0; i--) {
      var e = S.embers[i];
      e.y -= e.v * 0.016; e.l -= 0.016;
      if (e.l <= 0) { S.embers.splice(i, 1); continue; }
      ctx.globalAlpha = C(e.l, 0, 1) * 0.8; ctx.fillStyle = i % 3 ? COL.pink : COL.gold;
      ctx.fillRect(e.x + Math.sin(e.y * 0.05) * 4, e.y, 2, 2);
    }
    ctx.restore();
  }

  function drawNet(ctx) {
    var on = S.netLeft > 0, tear = S.netTear > 0;
    if (!on && !tear) return;
    var a = on ? 1 : C(S.netTear / 1.2, 0, 1), t = S.time, cx = S.cam.x;
    var sag = S.netAnim > 0 ? Math.sin((0.6 - S.netAnim) * 18) * S.netAnim * 30 : 0, bx = S.b.x;
    ctx.save(); ctx.globalAlpha = a * 0.85;
    var x0 = cx - 20, x1 = cx + W + 20, step = 22;
    var yAt = function (x) { var d = (x - bx) / 120; return NET_Y + 6 + Math.sin(x * 0.02 + t) * 2 + sag * Math.exp(-d * d) + (tear && !on ? (1.2 - S.netTear) * 60 * Math.abs(Math.sin(x * 0.05)) : 0); };
    ctx.strokeStyle = 'rgba(53,217,242,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x = x0; x <= x1; x += 10) { if (x === x0) ctx.moveTo(x, yAt(x) - 6); else ctx.lineTo(x, yAt(x) - 6); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 1;
    var s0 = Math.floor(x0 / step) * step;
    ctx.beginPath();
    for (var xx = s0; xx <= x1; xx += step) {
      ctx.moveTo(xx, yAt(xx) - 6); ctx.lineTo(xx + step / 2, yAt(xx + step / 2) + 8);
      ctx.moveTo(xx + step, yAt(xx + step) - 6); ctx.lineTo(xx + step / 2, yAt(xx + step / 2) + 8);
    }
    ctx.stroke();
    if (on && S.netLeft < 50) {
      var lx = cx + 34, ly = NET_Y - 14;
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(8,10,18,0.75)'; TA.rrect(ctx, lx - 26, ly - 10, 52, 20, 10); ctx.fill();
      TA.text(ctx, 'NET x' + S.netLeft, lx, ly, 11, COL.cyan, 'center', '800');
    }
    ctx.restore();
  }

  function drawLedge(ctx) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-300, LEDGE_Y);
    ctx.lineTo(LEDGE_X - 6, LEDGE_Y); ctx.lineTo(LEDGE_X, LEDGE_Y + 8); ctx.lineTo(LEDGE_X - 8, LEDGE_Y + 40); ctx.lineTo(LEDGE_X + 2, LEDGE_Y + 90);
    ctx.lineTo(LEDGE_X - 14, LEDGE_Y + 160); ctx.lineTo(LEDGE_X - 4, H + 60); ctx.lineTo(-300, H + 60); ctx.closePath();
    ctx.fillStyle = '#0d1226'; ctx.fill();
    ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = COL.cyan; ctx.globalAlpha = 0.8; ctx.fillRect(LEDGE_X - 50, LEDGE_Y - 2, 40, 3); ctx.globalAlpha = 1;
    // a little camp: tent and lantern
    ctx.fillStyle = '#1b2448'; ctx.beginPath(); ctx.moveTo(-40, LEDGE_Y); ctx.lineTo(-22, LEDGE_Y - 26); ctx.lineTo(-4, LEDGE_Y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    TA.glow(ctx, 6, LEDGE_Y - 10, 22, COL.gold, 0.5);
    ctx.fillStyle = COL.gold; ctx.fillRect(4, LEDGE_Y - 13, 4, 6);
    ctx.restore();
  }

  function drawBeacon(ctx, P) {
    var x = P.x, top = PILLAR_Y, t = S.time;
    if (x < S.cam.x - 140 || x > S.cam.x + W + 140) return;
    ctx.save();
    // the rock column
    ctx.beginPath();
    ctx.moveTo(x - PILLAR_HW, top); ctx.lineTo(x + PILLAR_HW, top); ctx.lineTo(x + PILLAR_HW - 3, top + 30); ctx.lineTo(x + PILLAR_HW + 6, top + 110); ctx.lineTo(x + PILLAR_HW + 2, H + 60);
    ctx.lineTo(x - PILLAR_HW - 4, H + 60); ctx.lineTo(x - PILLAR_HW + 2, top + 90); ctx.lineTo(x - PILLAR_HW - 3, top + 24); ctx.closePath();
    ctx.fillStyle = '#0e1430'; ctx.fill();
    ctx.strokeStyle = P.lit ? 'rgba(255,209,102,0.7)' : 'rgba(139,92,246,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = P.lit ? COL.gold : COL.violet; ctx.globalAlpha = 0.85; ctx.fillRect(x - PILLAR_HW + 4, top - 2, PILLAR_HW * 2 - 8, 3); ctx.globalAlpha = 1;
    // the beacon mast and flame
    var mh = P.final ? 96 : 70, fy = top - mh;
    ctx.strokeStyle = '#c8d4ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 14, top - 2); ctx.lineTo(x + 14, fy + 6); ctx.stroke();
    var fc = P.lit ? COL.gold : (P.final ? COL.pink : COL.violet);
    TA.glow(ctx, x + 14, fy, P.lit ? 46 : 28, fc, P.lit ? 0.7 : 0.4 + 0.15 * Math.sin(t * 3));
    ctx.fillStyle = fc;
    var fl = P.lit ? 1 + 0.25 * Math.sin(t * 14) : 0.6;
    ctx.beginPath(); ctx.moveTo(x + 8, fy + 4); ctx.quadraticCurveTo(x + 14, fy - 16 * fl, x + 20, fy + 4); ctx.closePath(); ctx.fill();
    // flag with the stage number
    var wave = Math.sin(t * 4) * 3;
    ctx.fillStyle = P.lit ? 'rgba(255,209,102,0.9)' : 'rgba(139,92,246,0.85)';
    ctx.beginPath(); ctx.moveTo(x + 14, fy + 12); ctx.lineTo(x - 18, fy + 18 + wave); ctx.lineTo(x + 14, fy + 30); ctx.closePath(); ctx.fill();
    TA.text(ctx, P.final ? '★' : String(P.stage), x + 2, fy + 21 + wave * 0.5, 11, '#080A12', 'center', '900');
    if (P.final) {
      // the Summit Gate: an arch of light
      ctx.strokeStyle = P.lit ? COL.gold : 'rgba(244,114,182,0.7)'; ctx.lineWidth = 4; ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 3);
      ctx.beginPath(); ctx.arc(x, top - 10, 120, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.globalAlpha = 1;
      TA.text(ctx, 'SUMMIT GATE', x, top - 146, 13, P.lit ? COL.gold : COL.pink, 'center', '900');
    }
    ctx.restore();
  }

  function drawHook(ctx, hk) {
    var p = hookNow(hk), t = S.time;
    var col = hk.crumble ? COL.gold : hk.mv ? COL.pink : COL.cyan;
    if (hk.gone) return;
    if (hk.mv) {
      ctx.strokeStyle = 'rgba(244,114,182,0.32)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath();
      if (hk.mv === 'x') { ctx.moveTo(hk.x - hk.amp, hk.y); ctx.lineTo(hk.x + hk.amp, hk.y); }
      else { ctx.moveTo(hk.x, hk.y - hk.amp); ctx.lineTo(hk.x, hk.y + hk.amp); }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(244,114,182,0.5)';
      if (hk.mv === 'x') { ctx.fillRect(hk.x - hk.amp - 2, hk.y - 4, 3, 8); ctx.fillRect(hk.x + hk.amp - 1, hk.y - 4, 3, 8); }
      else { ctx.fillRect(hk.x - 4, hk.y - hk.amp - 2, 8, 3); ctx.fillRect(hk.x - 4, hk.y + hk.amp - 1, 8, 3); }
    }
    var shake = 0;
    if (hk.crumble && S.cur === hk) shake = (1 - hk.left / hk.crumbleT) * 3 * Math.sin(t * 70);
    var x = p.x + shake, y = p.y;
    // floating rock with a short chain to the ring
    ctx.fillStyle = hk.lane === 1 ? '#1f1a3a' : '#151b36';
    ctx.beginPath(); ctx.moveTo(x - 16, y - 17); ctx.lineTo(x - 8, y - 28); ctx.lineTo(x + 7, y - 29); ctx.lineTo(x + 17, y - 19); ctx.lineTo(x + 6, y - 12); ctx.lineTo(x - 7, y - 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = hk.lane === 1 ? 'rgba(255,209,102,0.35)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x - 6, y - 26, 8, 3);
    ctx.strokeStyle = col; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 8); ctx.stroke(); ctx.globalAlpha = 1;
    TA.glow(ctx, x, y, 28 + hk.pulse * 14, col, 0.55);
    ctx.lineWidth = 3.2; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(x, y, 7.5, 0, 6.283); ctx.stroke();
    ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.283); ctx.fill();
    if (hk.gems > 0) drawGems(ctx, hk, x, y);
    if (hk.crumble) {
      var k = 1 - hk.left / hk.crumbleT;
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.55 + k * 0.45) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 4, y - 27); ctx.lineTo(x - 1, y - 20); ctx.lineTo(x - 5, y - 14);
      if (k > 0.3) { ctx.moveTo(x + 6, y - 27); ctx.lineTo(x + 2, y - 19); ctx.lineTo(x + 8, y - 14); }
      ctx.stroke();
      if (S.cur === hk) {
        ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 14, -Math.PI / 2, -Math.PI / 2 + 6.283 * (hk.left / hk.crumbleT)); ctx.stroke();
      }
    }
  }

  function drawRing(ctx, rg) {
    var t = S.time;
    if (rg.hit) { rg.t += 0.016; if (rg.t > 0.5) return; ctx.globalAlpha = 1 - rg.t * 2; }
    ctx.save(); ctx.translate(rg.x, rg.y); ctx.rotate(rg.a);
    TA.glow(ctx, 0, 0, 40, COL.green, 0.3);
    ctx.strokeStyle = COL.green; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 26 + Math.sin(t * 4) * 1.5, 0, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = 'rgba(163,230,53,0.5)'; ctx.lineWidth = 1.5;
    for (var k = 0; k < 3; k++) { var o = -24 + ((t * 40 + k * 12) % 36); ctx.beginPath(); ctx.moveTo(o, -6); ctx.lineTo(o + 7, 0); ctx.lineTo(o, 6); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawGems(ctx, hk, x, y) {
    var t = S.time;
    for (var q = 0; q < hk.gems; q++) {
      var a = t * 2 + q * 2.094, gx = x + Math.cos(a) * 24, gy = y + 4 + Math.sin(a) * 17, w = 6.5 * Math.abs(Math.cos(t * 3 + q)) + 2.5;
      TA.glow(ctx, gx, gy, 14, COL.gold, 0.4);
      ctx.fillStyle = COL.gold;
      ctx.beginPath(); ctx.moveTo(gx, gy - 9); ctx.lineTo(gx + w, gy - 1); ctx.lineTo(gx, gy + 9); ctx.lineTo(gx - w, gy - 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.moveTo(gx, gy - 9); ctx.lineTo(gx + w * 0.5, gy - 1); ctx.lineTo(gx, gy + 1); ctx.lineTo(gx - w * 0.5, gy - 1); ctx.closePath(); ctx.fill();
    }
  }

  function drawPlayer(ctx) {
    var b = S.b, t = S.time;
    if (S.phase === 'dead' && S.deathBy === 'void') return;
    // scarf trail
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (var i = 1; i < S.trail.length; i++) {
      var a0 = S.trail[i - 1], a1 = S.trail[i], k = i / S.trail.length;
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.55 * k) + ')'; ctx.lineWidth = 7 * k;
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y - 5); ctx.lineTo(a1.x, a1.y - 5); ctx.stroke();
    }
    ctx.restore();
    TA.glow(ctx, b.x, b.y, 32, COL.cyan, 0.45);
    var ang = b.att ? Math.atan2(b.hy - b.y, b.hx - b.x) + Math.PI / 2 : C(b.vx * 0.0012, -0.5, 0.5) + (S.flying ? Math.sin(t * 9) * 0.1 : 0);
    var standing = S.phase === 'ledge';
    if (standing) ang = 0;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang); ctx.scale(1.3, 1.3); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var kick = S.flying ? Math.sin(t * 14) * 4 : (b.att ? C(b.vx * 0.006, -4, 4) : 0);
    // legs (knees bend)
    ctx.strokeStyle = '#c8d4ff'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (standing) { ctx.moveTo(-2, 5); ctx.lineTo(-3, 11); ctx.moveTo(2, 5); ctx.lineTo(3, 11); }
    else {
      ctx.moveTo(-1, 5); ctx.lineTo(-4 - kick * 0.4, 9); ctx.lineTo(-3 - kick * 0.6, 14);
      ctx.moveTo(1, 5); ctx.lineTo(4 + kick * 0.5, 8); ctx.lineTo(6 + kick * 0.7, 12);
    }
    ctx.stroke();
    // pack
    ctx.fillStyle = COL.violet; TA.rrect(ctx, -8, -6, 5, 10, 2); ctx.fill();
    // body
    ctx.fillStyle = '#2b3a78'; TA.rrect(ctx, -4.5, -7, 9, 13, 3.5); ctx.fill();
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = COL.gold; ctx.fillRect(-4, 1, 8, 1.6);   // belt
    // arms: up the rope when holding, out for balance when flying
    ctx.strokeStyle = COL.white; ctx.lineWidth = 2.6;
    ctx.beginPath();
    if (b.att || (S.hold && !standing)) { ctx.moveTo(-2, -5); ctx.lineTo(-1, -15); ctx.moveTo(2, -5); ctx.lineTo(1, -16); }
    else if (standing) { ctx.moveTo(-3, -4); ctx.lineTo(-6, 2); ctx.moveTo(3, -4); ctx.lineTo(6 + Math.sin(t * 3), -7); }
    else { ctx.moveTo(-3, -4); ctx.lineTo(-9, -8 + kick * 0.3); ctx.moveTo(3, -4); ctx.lineTo(10, -9 - kick * 0.3); }
    ctx.stroke();
    // head, helmet, lamp
    ctx.fillStyle = '#f3e3d0'; ctx.beginPath(); ctx.arc(0, -11, 4.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(0, -12, 5.2, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillRect(-5.6, -12.4, 11.2, 1.6);
    ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(3.4, -14, 1.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#0b1022'; ctx.fillRect(1, -11, 1.6, 1.6);
    ctx.restore();
  }

  function drawRope(ctx) {
    var b = S.b;
    if (b.att && S.cur) {
      var p = hookNow(S.cur), d = Math.hypot(p.x - b.x, p.y - b.y);
      var f = S.fireT > 0 ? 1 - S.fireT / 0.09 : 1;
      var ux = (p.x - b.x) / (d || 1), uy = (p.y - b.y) / (d || 1), hx0 = b.x + ux * 18, hy0 = b.y + uy * 18;   // the hands
      var ex = lerp(hx0, p.x, f), ey = lerp(hy0, p.y, f);
      var slack = Math.max(0, b.L - d);
      ctx.save(); ctx.lineCap = 'round';
      for (var k = 0; k < 2; k++) {
        ctx.strokeStyle = k ? COL.white : 'rgba(53,217,242,0.35)'; ctx.lineWidth = k ? 2 : 6;
        ctx.beginPath(); ctx.moveTo(hx0, hy0);
        if (slack > 2 && f >= 1) ctx.quadraticCurveTo((hx0 + p.x) / 2, (hy0 + p.y) / 2 + Math.min(40, slack * 0.6), ex, ey);
        else ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    } else if (S.missT > 0) {
      var r = (1 - Math.abs(S.missT / 0.18 - 0.5) * 2) * 90;
      ctx.strokeStyle = 'rgba(234,246,255,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(b.x, b.y - 10); ctx.lineTo(b.x + Math.cos(S.missA) * r, b.y - 10 + Math.sin(S.missA) * r); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  function drawTarget(ctx) {
    var b = S.b;
    if (b.att || S.phase === 'dead') return;
    var hk = targetFor(b.x, b.y);
    if (!hk) return;
    var p = hookNow(hk), t = S.time;
    ctx.save();
    ctx.strokeStyle = 'rgba(234,246,255,0.36)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 7]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(b.x, b.y - 10); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
    var r = 16 + Math.sin(t * 8) * 2;
    ctx.strokeStyle = COL.white; ctx.lineWidth = 2.2;
    for (var q = 0; q < 4; q++) { var a = q * Math.PI / 2 + t * 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, r, a - 0.35, a + 0.35); ctx.stroke(); }
    ctx.restore();
  }

  function drawVoid(ctx) {
    var vx = S.voidX, t = S.time;
    if (!S.voidOn || vx < S.cam.x - 60) return;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(vx - 2000, S.cam.y - 40);
    for (var y = S.cam.y - 40; y <= S.cam.y + H + 40; y += 16) ctx.lineTo(vx + Math.sin(y * 0.09 + t * 5) * 7 + Math.sin(y * 0.23 - t * 9) * 4, y);
    ctx.lineTo(vx - 2000, S.cam.y + H + 40); ctx.closePath();
    var gr = ctx.createLinearGradient(vx - 120, 0, vx + 10, 0);
    gr.addColorStop(0, 'rgba(8,10,18,0.97)'); gr.addColorStop(0.8, 'rgba(40,16,70,0.92)'); gr.addColorStop(1, 'rgba(139,92,246,0.6)');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.85; ctx.stroke();
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S || NODRAW) return;
    drawBg(ctx);
    ctx.save();
    ctx.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
    if (S.cam.x < 200) drawLedge(ctx);
    for (var bI = 0; bI < S.beacons.length; bI++) drawBeacon(ctx, S.beacons[bI]);
    for (var i = 0; i < S.hooks.length; i++) { var hk = S.hooks[i]; if (hk.x > S.cam.x - 70 && hk.x < S.cam.x + W + 70) drawHook(ctx, hk); }
    for (var j = 0; j < S.rings.length; j++) { var rg = S.rings[j]; if (rg.x > S.cam.x - 60 && rg.x < S.cam.x + W + 60) drawRing(ctx, rg); }
    drawTarget(ctx);
    drawRope(ctx);
    drawPlayer(ctx);
    drawVoid(ctx);
    ctx.restore();
    drawCeiling(ctx);
    ctx.save(); ctx.translate(0, -S.cam.y); drawAbyss(ctx); ctx.restore();
    ctx.save(); ctx.translate(-Math.round(S.cam.x), -Math.round(S.cam.y)); drawNet(ctx); ctx.restore();
    // the fx layer draws in world space: shift it for this frame
    ctx.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
  }

  function pill(ctx, x, y, w, h, fill, stroke) {
    ctx.fillStyle = fill; TA.rrect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function textW(ctx, str, size, weight) { ctx.font = (weight || '800') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; return ctx.measureText(str).width; }

  function drawCallout(ctx, c) {
    var a = C(Math.min(c.t / 0.25, (c.life - c.t) / 0.4), 0, 1);
    if (a <= 0) return;
    var ax, ay;
    if (c.screen) { ax = c.x; ay = c.y; }
    else {
      var p = c.follow ? hookNow(c.follow) : c;
      ax = p.x - S.cam.x; ay = p.y - S.cam.y;
      if (ax < -24 || ax > W + 24) { if (c.t > 0.6) c.t = Math.max(c.t, c.life - 0.2); return; }
    }
    var tw = Math.max(textW(ctx, c.title, 14, '900'), textW(ctx, c.sub, 11, '700')) + 26, bh = 40;
    var bx = C(ax, tw / 2 + 6, W - tw / 2 - 6), by = c.screen ? ay : c.netLabel ? ay - 20 : ay + (c.below ? 54 : -60);
    if (!c.netLabel) by = C(by, 96, H - 110);
    ctx.save(); ctx.globalAlpha = a;
    if (!c.screen && !c.netLabel) {
      ctx.strokeStyle = c.col; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(bx, by + (by < ay ? bh / 2 : -bh / 2)); ctx.lineTo(ax, ay + (by < ay ? -20 : 20)); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(ax, ay, 19 + Math.sin(S.time * 6) * 2, 0, 6.283); ctx.stroke();
    }
    pill(ctx, bx, by, tw, bh, 'rgba(8,10,18,0.86)', c.col);
    TA.text(ctx, c.title, bx, by - 7, 14, c.col, 'center', '900');
    TA.text(ctx, c.sub, bx, by + 9, 11, COL.white, 'center', '700');
    ctx.restore();
  }

  function drawHud(g, ctx) {
    var t = S.time, sp = stageSpec(S.stage);
    var label = S.stage <= FINAL ? 'STAGE ' + S.stage + '/' + FINAL + ' · ' + sp.name.toUpperCase() : sp.name.toUpperCase() + ' · BEYOND THE GATE';
    ctx.save();
    pill(ctx, W / 2, 22, Math.min(W - 150, textW(ctx, label, 12, '800') + 26), 24, 'rgba(8,10,18,0.6)', null);
    TA.text(ctx, label, W / 2, 22, 12, COL.white, 'center', '800');
    // progress to the beacon
    var bw = 180, bx0 = W / 2 - bw / 2 - 6, by = 44, f = 0, bc = nextBeacon();
    var x0 = stageStartX(), bxp = S.b.x;
    if (bc) f = C((bxp - x0) / (bc.x - x0), 0, 1);
    else { var ord = 0; for (var i = 0; i < S.hooks.length; i++) { var hk = S.hooks[i]; if (hk.stage === S.stage && hk.x <= bxp && hk.ord > ord) ord = hk.ord; } f = C(ord / (sp.hooks + 1), 0, 0.95); }
    ctx.fillStyle = 'rgba(234,246,255,0.16)'; TA.rrect(ctx, bx0, by - 3, bw, 6, 3); ctx.fill();
    var pc = palOf(sp.pal).cr[0];
    ctx.fillStyle = pc; TA.rrect(ctx, bx0, by - 3, Math.max(6, bw * f), 6, 3); ctx.fill();
    TA.glow(ctx, bx0 + bw * f, by, 10, pc, 0.6);
    // the beacon flag at the end of the bar
    ctx.fillStyle = sp.final ? COL.pink : COL.gold;
    ctx.fillRect(bx0 + bw + 7, by - 9, 1.8, 14);
    ctx.beginPath(); ctx.moveTo(bx0 + bw + 8.5, by - 9); ctx.lineTo(bx0 + bw + 17, by - 5.5); ctx.lineTo(bx0 + bw + 8.5, by - 2); ctx.closePath(); ctx.fill();
    // lives (rope coils) on the right, gems on the left
    for (var l = 0; l < LIVES; l++) {
      var lx = W - 22 - l * 22, ly = 22, on = l < S.lives;
      ctx.strokeStyle = on ? COL.cyan : 'rgba(234,246,255,0.18)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(lx, ly, 7, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.arc(lx, ly, 3.4, 0, 6.283); ctx.stroke();
      if (on && S.lives === 1) TA.glow(ctx, lx, ly, 14, COL.pink, 0.4 + 0.3 * Math.sin(t * 6));
    }
    ctx.fillStyle = COL.gold;
    ctx.beginPath(); ctx.moveTo(18, 13); ctx.lineTo(25, 21); ctx.lineTo(18, 31); ctx.lineTo(11, 21); ctx.closePath(); ctx.fill();
    TA.text(ctx, String(S.gemCount), 31, 22, 15, COL.gold, 'left', '800');
    // style + flight
    var m = mult();
    if (S.chain > 0) TA.text(ctx, 'STYLE x' + m + ' · ' + S.chain + ' flight' + (S.chain > 1 ? 's' : ''), W / 2, 64, 12, m > 1 ? COL.gold : '#c3cdf0', 'center', '800');
    if (S.flying && S.airT > 0.6 && S.phase !== 'dead') TA.text(ctx, S.airT.toFixed(1) + ' s', W / 2, 82, 13, COL.cyan, 'center', '700');
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S || NODRAW) return;
    ctx.translate(Math.round(S.cam.x), Math.round(S.cam.y));
    var b = S.b, t = S.time;
    drawHud(g, ctx);
    // off the top of the screen
    var sy = b.y - S.cam.y;
    if (sy < 8 && S.phase !== 'dead') {
      var sx = C(b.x - S.cam.x, 14, W - 14);
      ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.moveTo(sx, 56); ctx.lineTo(sx - 7, 66); ctx.lineTo(sx + 7, 66); ctx.closePath(); ctx.fill();
    }
    // collapse warning
    if (S.voidOn && S.phase !== 'dead') {
      var gap = b.x - S.voidX;
      if (gap < 230) {
        var a = C(1 - gap / 230, 0, 1) * (0.55 + 0.45 * Math.abs(Math.sin(t * 8)));
        var gr = ctx.createLinearGradient(0, 0, 70, 0);
        gr.addColorStop(0, 'rgba(244,114,182,' + (0.5 * a) + ')'); gr.addColorStop(1, 'rgba(244,114,182,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, 70, H);
        TA.text(ctx, 'COLLAPSE!', 46, H / 2, 13, 'rgba(244,114,182,' + Math.max(0.35, a) + ')', 'center', '900');
        TA.text(ctx, 'keep moving →', 46, H / 2 + 16, 11, 'rgba(234,246,255,' + Math.max(0.35, a) * 0.85 + ')', 'center', '700');
      }
    }
    for (var c = 0; c < S.callouts.length; c++) drawCallout(ctx, S.callouts[c]);
    // stage banner
    if (S.banner) {
      var bn = S.banner, ba = g.begun ? C(Math.min((3.4 - bn.t) / 0.3, bn.t / 0.5), 0, 1) : 1, col = palOf(bn.pal).cr[0];
      if (!g.begun && S.stage === 1) ba = 1;
      ctx.save(); ctx.globalAlpha = ba;
      pill(ctx, W / 2, 150, 300, 104, 'rgba(8,10,18,0.8)', col);
      TA.text(ctx, bn.top, W / 2, 118, 12, col, 'center', '900');
      TA.text(ctx, bn.name, W / 2, 142, 26, COL.white, 'center', '900');
      TA.text(ctx, bn.sub, W / 2, 166, 12, '#c3cdf0', 'center', '700');
      TA.text(ctx, bn.goal, W / 2, 186, 12, COL.gold, 'center', '800');
      ctx.restore();
    }
    if (S.msgT > 0) {
      var ma = C(Math.min(S.msgT / 0.4, 1), 0, 1), big = S.msg.indexOf('CROSSED') > -1;
      ctx.save(); ctx.globalAlpha = ma;
      var mw = textW(ctx, S.msg, 16, '900') + 34;
      pill(ctx, W / 2, 236, Math.min(W - 16, mw), 40, 'rgba(8,10,18,0.84)', big ? COL.gold : COL.cyan);
      TA.text(ctx, S.msg, W / 2, 236, 16, big ? COL.gold : COL.white, 'center', '900');
      ctx.restore();
    }
    if (S.style_bT > 0) {
      ctx.globalAlpha = C(S.style_bT / 0.3, 0, 1);
      TA.text(ctx, S.style_b, W / 2, 106, 22 + Math.max(0, S.style_bT - 0.8) * 20, COL.gold);
      ctx.globalAlpha = 1;
    }
    // tips (only once the run has begun, so the kit's start prompt stands alone)
    if ((g.state() === 'play' || g.state() === 'paused') && g.begun && S.phase !== 'dead') {
      var tip = '';
      if (S.phase === 'ledge') tip = S.tip === 0 ? 'HOLD to fire your rope' : 'HOLD to swing on';
      else if (S.tip === 1 && b.att) tip = 'LET GO to fly';
      else if (S.tip === 2 && !b.att) tip = 'HOLD again to catch the next hook';
      else if (S.tip === 2 && b.att) S.tip = 3;
      if (tip) {
        var bob = Math.sin(t * 5) * 3;
        pill(ctx, W / 2, H - 132 + bob, Math.max(220, textW(ctx, tip, 16, '800') + 40), 40, 'rgba(8,10,18,0.78)', 'rgba(53,217,242,0.7)');
        TA.text(ctx, tip, W / 2, H - 132 + bob, 16, COL.white, 'center', '800');
      }
    }
  }

  function idle(g, dt) {
    if (!S) return;
    S.time += dt;
    for (var i = 0; i < S.hooks.length; i++) if (S.hooks[i].pulse > 0) S.hooks[i].pulse -= dt * 3;
    if (S.phase === 'dead') { S.deathT += dt; if (S.deathBy === 'fall') { S.b.vy += G * 0.2 * dt; S.b.y += S.b.vy * dt * 0.2; } }
  }

  /* ---------- input ---------- */
  var HOLD_KEYS = /^(Space|ArrowUp|ArrowRight|KeyW|KeyD|KeyX|KeyZ|KeyJ|KeyK|ShiftLeft|ShiftRight)$/;
  if (/[?&]debug\b/.test(location.search)) window.__ropeSwing = {
    S: function () { return S; },
    K: { RB_MUL: RB_MUL, RB_ADD: RB_ADD, RING_R: RING_R, VMAX: VMAX, W: W, H: H, G: G, GRAB: GRAB, STEP: STEP, FLOOR: FLOOR, LMIN: LMIN, LMAX: LMAX, M: M, NET_Y: NET_Y, FINAL: FINAL, PILLAR_Y: PILLAR_Y },
    phys: phys, attachBody: attachBody, sweetRelease: sweetRelease, canGrab: canGrab, hookPos: hookPos, targetFor: function (x, y) { return targetFor(x, y); },
    gen: function (toX) { while (S.gen.tail.x < toX) genNext(); },
    reachCheck: reachCheck, releaseWindow: releaseWindow, stageSpec: stageSpec
  };
  TA.run({
    slug: 'rope-swing', width: W, height: H, maxScale: 1.25,
    waitForInput: true, waitAt: 0.52, coachIn: 'pill',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new canyon every run: seven stages to the Summit Gate, then the deep canyon goes on forever.' },
      { id: 'daily', label: "Today's run", hint: 'One fixed canyon for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update, draw: draw, drawTop: drawTop, idle: idle,
    down: function (g) { S.ptrHold = true; },
    up: function (g) { S.ptrHold = false; },
    key: function (g, k) { if (HOLD_KEYS.test(k)) S.keyHold[k] = true; },
    keyup: function (g, k) { if (S.keyHold[k]) S.keyHold[k] = false; },
    onResume: function (g) {
      // re-read what is still held: a finger or key let go during the pause lets go of the rope
      S.ptrHold = !!g.ptr.down; S.keyHold = {};
      for (var k in g.keys) if (g.keys[k] && HOLD_KEYS.test(k)) S.keyHold[k] = true;
    }
  });
})();
