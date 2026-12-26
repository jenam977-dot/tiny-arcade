/* Hoop Arc - neon basketball against a shot clock. Drag up from the ball and
   let go (or aim with the arrows and hold Space) to throw. Every make adds
   time. The hoop starts still, then slides, bobs, picks up wind, shrinks its
   rim and gets moving defenders as you score. Swishes build a multiplier,
   bank shots off the board count, and the aim guide only shows the start of
   the arc. Every hoop is tested before you see it: the generator throws shots
   with the same physics the game uses and keeps the hoop only if several
   release moments have a make. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var mSin = Math.sin, mCos = Math.cos, mSqrt = Math.sqrt, mAbs = Math.abs, mMin = Math.min, mMax = Math.max;

  /* ---------- physics constants (shared by game, preview and solver) ---------- */
  var STEP = 1 / 180;
  var GRAV = 1000;
  var BR = 12;                     // ball radius
  var RIMR = 4;                    // rim end radius
  var BOARD_T = 4;                 // board half thickness
  var BOARD_UP = 78, BOARD_DN = 14, BOARD_GAP = 10;
  var FLOOR = 612, SPAWN_Y = 556;
  var VMIN = 380, VMAX = 1200, DRAG_MIN = 16, DRAG_MAX = 170;
  var RIM_E = 0.52, BOARD_E = 0.62, FLOOR_E = 0.55, BLOCK_E = 0.75;
  var BLOCK_T = 7;                 // blocker half thickness
  var CLOCK0 = 15, CLOCK_MAX = 24;
  var ANG_MIN = -Math.PI + 0.14, ANG_MAX = -0.14;

  var COL = {
    bg0: '#111522', bg1: '#080A12', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', orange: '#FF8A3D', red: '#FF5470'
  };

  /* ---------- moving parts ---------- */
  var HP = { x: 0, y: 0, vx: 0, vy: 0 }, BP = { x: 0, vx: 0 };
  function hoopPos(h, T, o) {
    var sx = h.wx * T + h.px, sy = h.wy * T + h.py;
    o.x = h.bx + h.ax * mSin(sx); o.vx = h.ax * h.wx * mCos(sx);
    o.y = h.by + h.ay * mSin(sy); o.vy = h.ay * h.wy * mCos(sy);
    return o;
  }
  function blockPos(k, T, o) {
    var s = k.w * T + k.ph;
    o.x = k.cx + k.amp * mSin(s); o.vx = k.amp * k.w * mCos(s);
    return o;
  }
  function boardX(h, hx) { return hx + h.side * (h.hw + BOARD_GAP); }

  /* circle contact; returns -1 for none, else impact speed */
  function hitCircle(b, cx, cy, rr, e, ovx, ovy) {
    var dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return -1;
    var d = mSqrt(d2), nx, ny;
    if (d < 1e-4) { nx = 0; ny = -1; } else { nx = dx / d; ny = dy / d; }
    b.x = cx + nx * rr; b.y = cy + ny * rr;
    var vn = (b.vx - ovx) * nx + (b.vy - ovy) * ny;
    if (vn >= 0) return 0;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    // a touch of friction along the surface turns into spin
    var tx = -ny, ty = nx, vt = (b.vx - ovx) * tx + (b.vy - ovy) * ty;
    b.vx -= tx * vt * 0.06; b.vy -= ty * vt * 0.06;
    b.spin = vt / BR;
    return -vn;
  }
  function hitSeg(b, ax, ay, bx, by, rr, e, ovx, ovy) {
    var ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
    var t = l2 > 0 ? C(((b.x - ax) * ex + (b.y - ay) * ey) / l2, 0, 1) : 0;
    var qx = ax + ex * t, qy = ay + ey * t;
    return hitCircle(b, qx, qy, rr, e, ovx, ovy);
  }

  function newBall(h, x, y, ang, pow, T) {
    var sp = VMIN + (VMAX - VMIN) * C(pow, 0, 1);
    hoopPos(h, T, HP);
    return { x: x, y: y, vx: mCos(ang) * sp, vy: mSin(ang) * sp, T: T, t: 0, hx: HP.x, hy: HP.y,
      rim: 0, board: 0, block: 0, floor: 0, made: false, madeT: 0, badUp: false, spin: mCos(ang) * sp / BR * 0.4, rot: 0, slowT: 0 };
  }

  /* One fixed step. Returns 0 flying, 1 made on this step, 2 the ball is done (gone, stopped or timed out). */
  function stepBall(h, b, ev) {
    b.T += STEP; b.t += STEP;
    b.vy += GRAV * STEP; b.vx += h.wind * STEP;
    var px = b.x, py = b.y, imp, i;
    b.x += b.vx * STEP; b.y += b.vy * STEP;
    b.rot += b.spin * STEP;
    hoopPos(h, b.T, HP);
    /* rim ends */
    for (i = -1; i <= 1; i += 2) {
      imp = hitCircle(b, HP.x + i * h.hw, HP.y, RIMR + BR, RIM_E, HP.vx, HP.vy);
      if (imp > 35) { b.rim++; if (ev) ev.push(1, imp, i); }
    }
    /* backboard */
    var bxp = boardX(h, HP.x);
    imp = hitSeg(b, bxp, HP.y - BOARD_UP, bxp, HP.y + BOARD_DN, BOARD_T + BR, BOARD_E, HP.vx, HP.vy);
    if (imp > 35) { b.board++; if (ev) ev.push(2, imp, 0); }
    /* defenders */
    for (i = 0; i < h.blocks.length; i++) {
      var k = h.blocks[i];
      blockPos(k, b.T, BP);
      imp = hitSeg(b, BP.x - k.hw, k.y, BP.x + k.hw, k.y, BLOCK_T + BR, BLOCK_E, BP.vx, 0);
      if (imp > 35) { b.block++; if (ev) ev.push(3, imp, i); }
    }
    /* floor */
    if (b.y > FLOOR - BR) {
      b.y = FLOOR - BR;
      if (b.vy > 0) {
        imp = b.vy;
        b.vy = imp < 90 ? 0 : -imp * FLOOR_E;
        b.vx *= 0.86; b.spin = b.vx / BR;
        b.floor++;
        if (ev && imp >= 90) ev.push(4, imp, 0);
      }
    }
    /* through the hoop, top to bottom, counted relative to the moving rim */
    var relP = py - b.hy, relN = b.y - HP.y, res = 0;
    if (relP < 0 && relN >= 0) {
      var f = -relP / (relN - relP), xi = px + (b.x - px) * f, hxi = b.hx + (HP.x - b.hx) * f;
      if (mAbs(xi - hxi) < h.hw - RIMR && !b.badUp && !b.made && b.vy > 0) { b.made = true; b.madeT = b.t; res = 1; if (ev) ev.push(5, 0, 0); }
    } else if (relP >= 0 && relN < 0) {
      var f2 = relP / (relP - relN), xj = px + (b.x - px) * f2, hxj = b.hx + (HP.x - b.hx) * f2;
      if (mAbs(xj - hxj) < h.hw + BR) b.badUp = true;   // came up through the net: never a make
    }
    if (b.badUp && mAbs(b.x - HP.x) > h.hw + BR + 6) b.badUp = false;
    b.hx = HP.x; b.hy = HP.y;
    if (res) return 1;
    /* done? */
    if (b.x < -40 || b.x > W + 40 || b.t > 6) return 2;
    if (b.y >= FLOOR - BR - 0.5 && mAbs(b.vy) < 1) {
      b.vx *= 0.985;
      if (mAbs(b.vx) < 25) { b.slowT += STEP; if (b.slowT > 0.15) return 2; }
    }
    return 0;
  }

  /* Solver: does any throw from (sx, sy) released at hoop time T0 go in?
     Fast pass: ignore collisions and find, for each angle, the power whose falling
     arc crosses the rim height right at the hoop's centre (sign change + bisection).
     Then every candidate is thrown for real with the full physics. */
  function simMake(h, sx, sy, ang, pow, T0) {
    var b = newBall(h, sx, sy, ang, pow, T0), n = 0, r;
    while (n < 1100) {
      r = stepBall(h, b, null); n++;
      if (r === 1) return b;
      if (r === 2) return null;
      // falling well below the rim: it can no longer go in (conservative early out)
      if (b.vy > 0 && b.y > HP.y + 90) return null;
    }
    return null;
  }
  /* Where a collision-free throw falls through the rim height, relative to the hoop's
     centre at that moment (NaN when it never gets above the rim). Closed form for the
     ball; a few Newton steps follow a bobbing hoop. */
  function arcOffset(h, sx, sy, ang, pow, T0) {
    var sp = VMIN + (VMAX - VMIN) * pow, vx = mCos(ang) * sp, vy = mSin(ang) * sp;
    var top = h.by - h.ay, d = vy * vy - 2 * GRAV * (sy - top);
    if (d < 0) return NaN;
    var t = (-vy + mSqrt(vy * vy - 2 * GRAV * (sy - h.by) > 0 ? vy * vy - 2 * GRAV * (sy - h.by) : d)) / GRAV;
    if (h.ay > 0) {
      for (var it = 0; it < 6; it++) {
        var ph = h.wy * (T0 + t) + h.py;
        var f = sy + vy * t + 0.5 * GRAV * t * t - (h.by + h.ay * mSin(ph));
        var fp = vy + GRAV * t - h.ay * h.wy * mCos(ph);
        if (fp <= 1) return NaN;
        var nt = t - f / fp;
        if (mAbs(nt - t) < 1e-4) { t = nt; break; }
        t = nt;
      }
      if (vy + GRAV * t <= 0) return NaN;
    }
    var x = sx + vx * t + 0.5 * h.wind * t * t;
    var hx = h.bx + h.ax * mSin(h.wx * (T0 + t) + h.px);
    return x - hx;
  }
  var NA = 110, NP = 36;
  function candidates(h, sx, sy, T0) {
    var out = [], right = h.bx + h.ax * mSin(h.wx * T0 + h.px) >= sx;
    var a0 = right ? -Math.PI / 2 - 0.35 : ANG_MIN, a1 = right ? ANG_MAX : -Math.PI / 2 + 0.35;
    for (var ai = 0; ai < NA; ai++) {
      var ang = a0 + (a1 - a0) * (ai + 0.5) / NA, prev = NaN, prevP = 0;
      for (var pi = 0; pi <= NP; pi++) {
        var pow = pi / NP, off = arcOffset(h, sx, sy, ang, pow, T0);
        if (off === off && prev === prev && (off > 0) !== (prev > 0)) {
          var lo = prevP, hi = pow, flo = prev;
          for (var it = 0; it < 9; it++) {
            var mid = (lo + hi) / 2, fm = arcOffset(h, sx, sy, ang, mid, T0);
            if (fm !== fm) { lo = mid; continue; }
            if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid;
          }
          out.push({ ang: ang, pow: (lo + hi) / 2 });
        }
        prev = off; prevP = pow;
      }
    }
    return out;
  }
  /* Generators so the game can spread hoop building over frames; they yield once per thrown test shot. */
  function* findShotG(h, sx, sy, T0, opts) {
    opts = opts || {};
    var list = candidates(h, sx, sy, T0), best = null;
    yield 1;
    for (var i = 0; i < list.length && i < 60; i++) {
      var c = list[i], b = simMake(h, sx, sy, c.ang, c.pow, T0);
      yield 1;
      if (b) {
        var r = { ang: c.ang, pow: c.pow, swish: b.rim === 0 && b.board === 0, bank: b.board > 0, rim: b.rim, n: list.length };
        if (!opts.swish || r.swish) return r;
        if (!best) best = r;
      }
    }
    return best;
  }
  function finish(gen) { var it; do { it = gen.next(); } while (!it.done); return it.value; }
  function findShot(h, sx, sy, T0, opts) { return finish(findShotG(h, sx, sy, T0, opts)); }

  /* ---------- hoop generation ---------- */
  var SAMPLE_T = [0.4, 0.95, 1.5, 2.05, 2.6, 3.15, 3.7, 4.25];
  function hoopMoves(h) { return h.ax > 0 || h.ay > 0 || h.blocks.length > 0; }
  function* verifyG(h) {
    if (!hoopMoves(h)) return !!(yield* findShotG(h, h.sx, SPAWN_Y, 0));
    var ok = 0;
    for (var i = 0; i < SAMPLE_T.length; i++) {
      if (yield* findShotG(h, h.sx, SPAWN_Y, SAMPLE_T[i])) ok++;
      if (ok >= 3) return true;
      if (ok + (SAMPLE_T.length - 1 - i) < 3) return false;
    }
    return false;
  }
  function verify(h) { return finish(verifyG(h)); }

  function rimHalf(k) { return k < 12 ? 40 : mMax(30, 40 - (k - 12) * 0.6); }

  function layout(r, k, plain) {
    var hw = rimHalf(k);
    var h = { k: k, hw: hw, side: r.chance(0.5) ? 1 : -1, bx: 0, by: 0, ax: 0, ay: 0, wx: 0, wy: 0, px: r.range(0, TAU), py: r.range(0, TAU),
      wind: 0, blocks: [], sx: 0, feat: {} };
    var minX = hw + 24, maxX = W - hw - 24;
    var slide = !plain && k >= 3 && (k < 6 || r.chance(0.85));
    var bob = !plain && k >= 6 && (k === 6 || r.chance(k < 9 ? 0.7 : 0.55));
    var wind = !plain && k >= 9 && (k === 9 || r.chance(0.55));
    var block = !plain && k >= 15 && (k === 15 || r.chance(0.6));
    if (slide) {
      var amp = Math.min(30 + (k - 3) * 7, 110) * r.range(0.7, 1);
      amp = Math.min(amp, (maxX - minX) / 2 - 20);
      h.ax = amp; h.bx = r.range(minX + amp, maxX - amp);
      h.wx = TAU / (Math.max(2.1, 3.8 - (k - 3) * 0.08) * r.range(0.85, 1.15));
    } else {
      h.bx = r.chance(0.5) ? r.range(205, maxX) : r.range(minX, 195);
    }
    // the board sits on the outer side, and the ball starts on the open side
    h.side = h.bx >= W / 2 ? 1 : -1;
    var ay = bob ? r.range(14, mMin(34, 14 + (k - 6) * 2)) : 0;
    h.by = r.range(150 + ay + (k < 3 ? 30 : 0), 270 - ay);
    if (bob) { h.ay = ay; h.wy = TAU / r.range(2.2, 3.4); }
    if (wind) h.wind = mMin(80 + (k - 9) * 10, 260) * r.range(0.7, 1) * (r.chance(0.5) ? 1 : -1);
    if (block) {
      var n = k >= 22 && r.chance(0.4) ? 2 : 1, ys = [];
      for (var i = 0; i < n; i++) {
        var y = 0, tries = 0;
        do { y = r.range(330, 470); tries++; } while (ys.some(function (q) { return mAbs(q - y) < 56; }) && tries < 20);
        ys.push(y);
        var bw = r.range(28, 42), bamp = r.range(70, 130);
        var bcx = W / 2 + r.range(-40, 40);
        bamp = mMin(bamp, bcx - bw - 6, W - bcx - bw - 6);
        h.blocks.push({ y: y, hw: bw, cx: bcx, amp: bamp, w: TAU / r.range(2.4, 4), ph: r.range(0, TAU) });
      }
    }
    var dmin = 80 + (k < 3 ? 10 : 0), dmax = k < 3 ? 200 : 270;
    h.sx = h.side > 0 ? r.range(mMax(40, h.bx - dmax), h.bx - dmin) : r.range(h.bx + dmin, mMin(W - 40, h.bx + dmax));
    h.feat = { slide: h.ax > 0, bob: h.ay > 0, wind: h.wind !== 0, small: hw < 40, block: h.blocks.length > 0 };
    return h;
  }
  function fallback(k) {
    var h = { k: k, hw: rimHalf(k), side: 1, bx: 285, by: 220, ax: 0, ay: 0, wx: 0, wy: 0, px: 0, py: 0, wind: 0, blocks: [], sx: 150, feat: {}, fallback: true };
    h.feat = { small: h.hw < 40 };
    return h;
  }
  function* hoopG(seed, k) {
    var r = TA.rng(seed), h;
    for (var tries = 0; tries < 24; tries++) {
      h = layout(r, k, tries >= 16);
      if (yield* verifyG(h)) { h.tries = tries + 1; return h; }
    }
    h = fallback(k); h.tries = 25;
    return h;
  }
  function makeHoop(seed, k) { return finish(hoopG(seed, k)); }
  /* a background job: builds hoop k while the current one is played */
  function startJob(k) { return { k: k, gen: hoopG(hoopSeed(S.base, k), k), done: false, hoop: null }; }
  function runJob(job, ms) {
    if (!job || job.done) return;
    var t0 = performance.now(), n = 0;
    while (true) {
      var it = job.gen.next();
      if (it.done) { job.done = true; job.hoop = it.value; return; }
      if ((++n & 3) === 0 && ms != null && performance.now() - t0 > ms) return;
    }
  }
  function hoopSeed(base, k) { return ((base ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0) || 1; }

  /* ---------- sounds ---------- */
  var snd = {
    throw: function (p) { TA.tone({ noise: true, f: 500, f2: 2600, d: 0.16, v: 0.1 + p * 0.06, hp: true }); TA.tone({ f: 220 + p * 200, f2: 420 + p * 300, d: 0.1, type: 'triangle', v: 0.12 }); },
    rim: function (s) { var v = C(s / 2600, 0.05, 0.16); TA.tone({ f: 1250, f2: 820, d: 0.09, type: 'square', v: v * 0.7 }); TA.tone({ f: 1870, f2: 1700, d: 0.22, type: 'triangle', v: v * 0.6, at: 0.01 }); },
    board: function (s) { TA.tone({ f: 190, f2: 80, d: 0.12, type: 'sine', v: C(s / 1800, 0.08, 0.3) }); TA.tone({ noise: true, f: 1400, f2: 200, d: 0.08, v: C(s / 4000, 0.04, 0.14) }); },
    floor: function (s) { TA.tone({ f: 120, f2: 55, d: 0.1, type: 'sine', v: C(s / 2200, 0.05, 0.28) }); },
    block: function () { TA.tone({ f: 300, f2: 140, d: 0.1, type: 'sawtooth', v: 0.12 }); TA.tone({ noise: true, f: 2400, f2: 500, d: 0.07, v: 0.1 }); },
    swish: function (m) {
      TA.tone({ noise: true, f: 3000, f2: 7000, d: 0.22, v: 0.2, hp: true });
      [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(mMin(13, s + m), 523), d: 0.14, type: i % 2 ? 'triangle' : 'square', v: 0.09, at: 0.05 + i * 0.05 }); });
    },
    make: function () { TA.tone({ noise: true, f: 1800, f2: 5000, d: 0.14, v: 0.12, hp: true }); [4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.14, type: 'triangle', v: 0.12, at: 0.04 + i * 0.06 }); }); },
    buzzer: function () { TA.tone({ f: 196, d: 0.7, type: 'sawtooth', v: 0.16 }); TA.tone({ f: 199, d: 0.7, type: 'square', v: 0.08 }); },
    charge: function (p) { TA.tone({ f: 300 + p * 600, d: 0.03, type: 'square', v: 0.04 }); },
    appear: function () { TA.tone({ f: 520, f2: 1040, d: 0.12, type: 'triangle', v: 0.1 }); }
  };

  /* ---------- state ---------- */
  var S = null;
  var lights = [];
  (function () { for (var i = 0; i < 26; i++) lights.push({ x: Math.random() * W, y: 20 + Math.random() * 120, r: 0.6 + Math.random() * 1.4, p: Math.random() * TAU }); })();
  var BANNERS = {
    slide: ['MOVING HOOP', 'Time your release'],
    bob: ['THE HOOP BOBS', 'Watch it rise and fall'],
    wind: ['WIND', 'The arrow at the top shows it'],
    small: ['SMALLER RIM', 'It tightens with every make'],
    block: ['DEFENDERS', 'Shoot over or round them']
  };

  function newRun(g) {
    S = {
      base: Math.floor(g.rng() * 4294967296) >>> 0, k: 0, hoop: null, T: 0, acc: 0, vt: 0,
      phase: 'aim', phaseT: 0, ball: null, clock: CLOCK0, started: false, buzzed: false, lastTick: 99,
      mult: 1, bestMult: 1, made: 0, shots: 0, swishes: 0, banks: 0, buzzers: 0, score: 0,
      drag: null, kbAng: -Math.PI / 2, kbMode: false, charge: null, chargeTick: 0,
      net: { x: 0, v: 0, s: 0, sv: 0 }, banner: null, seen: {}, appear: 1, pop: 1, boardFlash: 0, rimFlash: 0,
      trail: [], windP: [], hint: 0, job: null, lateJobs: 0, tapHint: 0, ev: [], ended: false, genMs: 0, maxGenMs: 0
    };
    placeHoop(g, 0);
    g.stat('made', 0);
    g.stat('combo', 'x1');
  }

  function placeHoop(g, k) {
    var t0 = performance.now(), h;
    if (S.job && S.job.k === k) { if (!S.job.done) S.lateJobs++; runJob(S.job, null); h = S.job.hoop; }
    else h = makeHoop(hoopSeed(S.base, k), k);
    var ms = performance.now() - t0;
    S.genMs = ms; S.maxGenMs = mMax(S.maxGenMs, ms);
    S.job = startJob(k + 1);
    S.hoop = h; S.T = 0; S.acc = 0; S.ball = null; S.phase = 'aim'; S.phaseT = 0;
    S.appear = 0; S.pop = 0; S.drag = S.drag && S.drag.live ? S.drag : null;
    var dx = h.bx - h.sx;
    S.kbAng = -Math.PI / 2 + (dx >= 0 ? 0.5 : -0.5);
    S.net.x = 0; S.net.v = 0;
    var order = ['slide', 'bob', 'wind', 'small', 'block'];
    for (var i = 0; i < order.length; i++) {
      var f = order[i];
      if (h.feat[f] && !S.seen[f]) { S.seen[f] = true; if (k > 0) S.banner = { t: 0, a: BANNERS[f][0], b: BANNERS[f][1] }; }
    }
    S.windP.length = 0;
  }

  function prevT() { return mMax(0.2, 0.34 - S.k * 0.004); }

  /* ---------- shooting ---------- */
  function dragShot() {
    var d = S.drag; if (!d) return null;
    var dx = d.x - d.sx, dy = d.y - d.sy, len = Math.hypot(dx, dy);
    if (len < DRAG_MIN || dy > -6) return null;
    return { ang: C(Math.atan2(dy, dx), ANG_MIN, ANG_MAX), pow: C((len - DRAG_MIN) / (DRAG_MAX - DRAG_MIN), 0, 1) };
  }
  function chargePow() {
    if (!S.charge) return 0;
    var ph = (S.charge.t / 1.15) % 2;
    return ph < 1 ? ph : 2 - ph;
  }
  function throwBall(g, ang, pow) {
    if (S.phase !== 'aim' || S.ended) return false;
    var h = S.hoop;
    S.ball = newBall(h, h.sx, SPAWN_Y, ang, pow, S.T);
    S.phase = 'fly'; S.phaseT = 0; S.shots++; S.trail.length = 0;
    S.started = true; S.drag = null; S.charge = null;
    snd.throw(pow);
    g.fx.spray(h.sx, SPAWN_Y + 8, COL.cyan, 8, Math.PI / 2, 1.6, 120, 0);
    g.buzz(8);
    return true;
  }

  function onMake(g) {
    var b = S.ball, h = S.hoop;
    var swish = b.rim === 0 && b.board === 0, bank = b.board > 0;
    var buzzer = S.clock <= 0;
    hoopPos(h, S.T, HP);
    var x = HP.x, y = HP.y + 10;
    var feats = (h.ax > 0) + (h.ay > 0) + (h.wind !== 0) + h.blocks.length;
    var pts = (swish ? 150 : 100) * S.mult + (bank ? 100 : 0) + feats * 20 + (buzzer ? 250 : 0);
    if (swish) { S.mult = mMin(5, S.mult + 1); S.swishes++; }
    else S.mult = 1;
    if (bank) S.banks++;
    S.bestMult = mMax(S.bestMult, S.mult);
    g.addScore(pts);
    S.made++; S.k++;
    var add = mMax(1.6, 4 - S.k * 0.06) + (swish ? 1 : 0) + (bank ? 0.5 : 0);
    if (buzzer) { S.clock = 0; S.buzzers++; S.buzzed = false; }
    S.clock = mMin(CLOCK_MAX, S.clock + add);
    S.lastTick = 99;
    g.timeScale = 1;
    S.phase = 'next'; S.phaseT = 0;
    S.net.v += (b.vx - HP.vx) * 0.5; S.net.sv += 7;
    b.vx *= 0.6; b.vy *= 0.55;
    // juice
    var label = buzzer ? 'BUZZER BEATER!' : swish ? (S.mult >= 3 ? 'ON FIRE!' : 'SWISH!') : bank ? 'BANK!' : 'IN!';
    var lc = buzzer ? COL.gold : swish ? (S.mult >= 3 ? COL.pink : COL.cyan) : bank ? COL.green : '#e9ecff';
    g.fx.text(x, y - 46, label, lc, buzzer ? 26 : 24);
    g.fx.text(x, y - 18, '+' + pts, COL.gold, 18);
    g.fx.text(W / 2, 92, '+' + add.toFixed(1) + 's', COL.green, 16);
    g.fx.burst(x, y, swish ? COL.cyan : COL.gold, swish ? 26 : 16, 230, 3, 0.6);
    if (S.mult >= 3) g.fx.burst(x, y, COL.pink, 18, 280, 3.4, 0.7);
    g.fx.ring(x, y, lc, swish ? 70 : 50, 0.45);
    if (swish) { g.fx.hitstop(0.05); g.fx.flash(S.mult >= 3 ? COL.pink : COL.cyan, 0.12); }
    if (buzzer) { g.fx.flash(COL.gold, 0.3); g.fx.shake(8, 0.35); }
    else g.fx.shake(swish ? 4 : 2.5, 0.2);
    if (swish) { snd.swish(S.mult); if (S.mult > 1) TA.sfx('combo', S.mult); } else snd.make();
    if (buzzer) TA.sfx('win');
    g.buzz(swish ? 22 : 14);
    g.stat('made', S.made);
    g.stat('combo', 'x' + S.mult);
  }

  function onMiss(g) {
    var hadMult = S.mult > 1;
    S.mult = 1;
    g.stat('combo', 'x1');
    S.phase = 'reset'; S.phaseT = 0; S.ball = null;
    TA.sfx('miss');
    g.fx.text(S.hoop.sx, SPAWN_Y - 40, hadMult ? 'COMBO LOST' : 'MISS', hadMult ? COL.pink : '#8a93b8', 16);
    if (S.clock <= 0) endGame(g);
  }

  function endGame(g) {
    if (S.ended) return;
    S.ended = true; S.phase = 'end'; g.timeScale = 1;
    if (!S.buzzed) { snd.buzzer(); S.buzzed = true; }
    g.fx.flash(COL.red, 0.25); g.fx.shake(6, 0.3);
    var acc = S.shots ? Math.round(S.made / S.shots * 100) : 0;
    var msg = S.made === 0 ? 'Drag further for a higher arc. The aim line shows how each throw starts.'
      : 'You made ' + S.made + ' of ' + S.shots + ' shots (' + acc + '%).' + (S.buzzers ? ' Buzzer beaters: ' + S.buzzers + '.' : '');
    g.over({ title: 'Time!', message: msg, stats: [['Made', S.made], ['Swishes', S.swishes], ['Banks', S.banks], ['Best combo', 'x' + S.bestMult]], delay: 900 });
  }

  /* ---------- update ---------- */
  var EV = [];
  function handleEvents(g) {
    for (var i = 0; i < EV.length; i += 3) {
      var t = EV[i], v = EV[i + 1], b = S.ball;
      if (t === 1) { snd.rim(v); S.rimFlash = 0.25; g.fx.spray(b.x, b.y - 4, COL.orange, 5, -Math.PI / 2, 2.4, 140, 300); S.net.v += EV[i + 2] * 20; if (v > 300) g.fx.shake(2, 0.12); }
      else if (t === 2) { snd.board(v); S.boardFlash = 0.35; g.fx.spray(b.x, b.y, COL.cyan, 6, b.vx > 0 ? 0 : Math.PI, 1.6, 150, 0); }
      else if (t === 3) { snd.block(); g.fx.burst(b.x, b.y, COL.pink, 10, 180, 2.4, 0.4); g.fx.shake(3, 0.15); if (S.hoop.blocks[EV[i + 2]]) S.hoop.blocks[EV[i + 2]].flash = 0.3; }
      else if (t === 4) { snd.floor(v); g.fx.spray(b.x, FLOOR, '#6b74a8', 4, -Math.PI / 2, 2, 90, 200); }
    }
    EV.length = 0;
  }

  function update(g, dt) {
    var h = S.hoop;
    S.vt += dt; S.phaseT += dt;
    runJob(S.job, 3);
    S.appear = mMin(1, S.appear + dt / 0.35); S.pop = mMin(1, S.pop + dt / 0.3);
    S.boardFlash = mMax(0, S.boardFlash - dt); S.rimFlash = mMax(0, S.rimFlash - dt);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.2) S.banner = null; }
    if (S.tapHint > 0) S.tapHint -= dt;
    for (var bi = 0; bi < h.blocks.length; bi++) if (h.blocks[bi].flash) h.blocks[bi].flash = mMax(0, h.blocks[bi].flash - dt);
    netStep(dt);
    // clock
    if (S.started && !S.ended && S.phase !== 'next') {
      S.clock -= dt;
      if (S.clock <= 5 && S.clock > 0) { var c = Math.ceil(S.clock); if (c < S.lastTick) { S.lastTick = c; TA.sfx('tick'); } }
      if (S.clock <= 0 && !S.buzzed) { S.buzzed = true; snd.buzzer(); }
    }
    // keyboard aim
    var turn = 0;
    if (g.keys.ArrowLeft || g.keys.KeyA) turn -= 1.15;
    if (g.keys.ArrowRight || g.keys.KeyD) turn += 1.15;
    if (g.keys.ArrowUp || g.keys.KeyW) turn += S.kbAng < -Math.PI / 2 ? 0.3 : -0.3;
    if (g.keys.ArrowDown || g.keys.KeyS) turn += S.kbAng < -Math.PI / 2 ? -0.3 : 0.3;
    if (turn) { S.kbAng = C(S.kbAng + turn * dt, ANG_MIN, ANG_MAX); S.kbMode = true; }
    if (S.charge) {
      S.charge.t += dt;
      S.chargeTick -= dt;
      if (S.chargeTick <= 0) { S.chargeTick = 0.07; snd.charge(chargePow()); }
    }
    // fixed physics steps (hoop clock and ball share them)
    S.acc += dt;
    var guard = 0;
    while (S.acc >= STEP && guard++ < 40) {
      S.acc -= STEP; S.T += STEP;
      if (S.ball && (S.phase === 'fly' || S.phase === 'next')) {
        var r = stepBall(h, S.ball, EV);
        S.ball.T = S.T;   // keep the ball on the shared clock
        if (r === 1 && S.phase === 'fly') { handleEvents(g); onMake(g); }
        else if (r === 2) {
          handleEvents(g);
          if (S.phase === 'fly') { onMiss(g); break; }
          else S.ball = null;
        }
      }
    }
    if (S.ball) handleEvents(g); else EV.length = 0;
    if (S.ended) return;
    // trail + fire
    if (S.ball) {
      S.trail.push(S.ball.x, S.ball.y); if (S.trail.length > 24) S.trail.splice(0, 2);
      if (S.mult >= 3 && S.phase === 'fly') {
        g.fx.spray(S.ball.x, S.ball.y, Math.random() < 0.5 ? COL.pink : COL.gold, 2, Math.atan2(-S.ball.vy, -S.ball.vx), 0.8, 90, -60);
      }
    }
    // phase changes
    if (S.phase === 'next' && S.phaseT > 0.8) { placeHoop(g, S.k); snd.appear(); hoopPos(S.hoop, 0, HP); g.fx.ring(HP.x, HP.y, COL.violet, 60, 0.4); }
    else if (S.phase === 'reset' && S.phaseT > 0.35) { S.phase = 'aim'; S.phaseT = 0; S.pop = 0; }
    if (S.phase === 'fly' && S.clock <= 0) g.timeScale = 0.5;
    if (S.started && S.clock <= 0 && (S.phase === 'aim' || S.phase === 'reset')) endGame(g);
    // wind streaks
    if (h.wind) {
      if (S.windP.length < 26 && Math.random() < 0.5) S.windP.push({ x: h.wind > 0 ? -30 : W + 30, y: 60 + Math.random() * 520, l: 14 + Math.random() * 26, s: 0.6 + Math.random() * 0.8 });
      for (var wi = S.windP.length - 1; wi >= 0; wi--) {
        var wp = S.windP[wi]; wp.x += h.wind * wp.s * dt * 0.9;
        if (wp.x < -60 || wp.x > W + 60) S.windP.splice(wi, 1);
      }
    }
  }
  function netStep(dt) {
    var n = S.net;
    n.v += (-n.x * 90 - n.v * 7) * dt; n.x += n.v * dt;
    n.sv += (-n.s * 120 - n.sv * 9) * dt; n.s += n.sv * dt;
    n.x = C(n.x, -18, 18); n.s = C(n.s, -0.3, 0.6);
  }

  /* ---------- input ---------- */
  function onDown(g, p) {
    S.drag = { sx: p.x, sy: p.y, x: p.x, y: p.y, live: true };
    S.charge = null;
  }
  function onMove(g, p) { if (S.drag) { S.drag.x = p.x; S.drag.y = p.y; } }
  function onUp(g, p, info) {
    if (!S.drag) return;
    S.drag.x = p.x; S.drag.y = p.y;
    var shot = dragShot();
    if (shot && S.phase === 'aim') throwBall(g, shot.ang, shot.pow);
    else if (info && info.tap && S.phase === 'aim') { S.tapHint = 1.6; TA.sfx('click'); }
    S.drag = null;
  }

  /* ---------- drawing ---------- */
  function drawBg(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#151a33'); gr.addColorStop(0.55, COL.bg0); gr.addColorStop(1, COL.bg1);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    var t = S ? S.vt : 0;
    // arena lights
    for (var i = 0; i < lights.length; i++) {
      var L = lights[i];
      ctx.globalAlpha = 0.25 + 0.25 * mSin(t * 1.3 + L.p);
      ctx.fillStyle = i % 3 ? '#cfd8ff' : COL.violet;
      ctx.beginPath(); ctx.arc(L.x, L.y, L.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // back wall grid
    ctx.strokeStyle = 'rgba(139,92,246,0.08)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x <= W; x += 40) { ctx.moveTo(x, 150); ctx.lineTo(x, FLOOR - 12); }
    for (var y = 170; y < FLOOR - 12; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    // floor
    var fg = ctx.createLinearGradient(0, FLOOR - 12, 0, H);
    fg.addColorStop(0, '#1b2140'); fg.addColorStop(1, '#0b0e1c');
    ctx.fillStyle = fg; ctx.fillRect(0, FLOOR - 12, W, H - FLOOR + 12);
    ctx.strokeStyle = 'rgba(77,141,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var fx = -200; fx <= W + 200; fx += 50) { ctx.moveTo(W / 2 + (fx - W / 2) * 0.55, FLOOR - 12); ctx.lineTo(fx, H); }
    ctx.stroke();
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.moveTo(0, FLOOR - 12); ctx.lineTo(W, FLOOR - 12); ctx.stroke();
    ctx.globalAlpha = 1;
    TA.glow(ctx, W / 2, FLOOR - 12, 220, 'rgba(53,217,242,0.25)', 0.35);
  }

  function drawHoopBack(ctx, h, x, y, sc) {
    var bxp = boardX(h, x);
    // support arm to the side wall
    var edge = h.side > 0 ? W + 10 : -10;
    ctx.strokeStyle = 'rgba(160,170,220,0.35)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(bxp, y - 30); ctx.lineTo(edge, y - 50); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bxp, y - 8); ctx.lineTo(edge, y - 50); ctx.stroke();
    // backboard glass (side view)
    var fl = S.boardFlash / 0.35;
    TA.glow(ctx, bxp, y - 32, 60, COL.cyan, 0.18 + fl * 0.4);
    ctx.fillStyle = 'rgba(53,217,242,' + (0.18 + fl * 0.4) + ')';
    TA.rrect(ctx, bxp - BOARD_T, y - BOARD_UP, BOARD_T * 2, BOARD_UP + BOARD_DN, 3); ctx.fill();
    ctx.strokeStyle = fl > 0 ? '#e9feff' : COL.cyan; ctx.lineWidth = 2; ctx.stroke();
    // bracket from board to rim
    ctx.strokeStyle = '#8f96c8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bxp, y + 6); ctx.lineTo(x + h.side * h.hw, y); ctx.stroke();
    // back half of the rim
    ctx.strokeStyle = S.rimFlash > 0 ? '#ffe0b0' : COL.orange; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(x, y, h.hw, 6, 0, Math.PI, TAU); ctx.stroke();
  }
  function drawHoopFront(ctx, h, x, y) {
    var n = S.net, len = 38 * (1 + n.s), sway = n.x;
    // net
    ctx.strokeStyle = 'rgba(233,236,255,0.75)'; ctx.lineWidth = 1.3;
    var strands = 7, top = [], bot = [];
    for (var i = 0; i < strands; i++) {
      var u = i / (strands - 1) * 2 - 1;
      top.push([x + u * h.hw, y + 2 + (1 - u * u) * 4]);
      bot.push([x + u * h.hw * 0.55 + sway, y + len]);
    }
    ctx.beginPath();
    for (i = 0; i < strands; i++) { ctx.moveTo(top[i][0], top[i][1]); ctx.lineTo(bot[i][0], bot[i][1]); }
    for (var r = 1; r <= 3; r++) {
      var f = r / 4;
      for (i = 0; i < strands - 1; i++) {
        var ax = TA.lerp(top[i][0], bot[i][0], f), ay = TA.lerp(top[i][1], bot[i][1], f);
        var bx = TA.lerp(top[i + 1][0], bot[i + 1][0], f + 0.12), by = TA.lerp(top[i + 1][1], bot[i + 1][1], f + 0.12);
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
        var cx = TA.lerp(top[i][0], bot[i][0], f + 0.12), cy = TA.lerp(top[i][1], bot[i][1], f + 0.12);
        var dx = TA.lerp(top[i + 1][0], bot[i + 1][0], f), dy = TA.lerp(top[i + 1][1], bot[i + 1][1], f);
        ctx.moveTo(dx, dy); ctx.lineTo(cx, cy);
      }
    }
    ctx.stroke();
    // front half of the rim
    var hot = S.mult >= 3;
    TA.glow(ctx, x, y, h.hw + 22, hot ? COL.pink : COL.orange, 0.22);
    ctx.strokeStyle = S.rimFlash > 0 ? '#fff1d6' : (hot ? '#ff9ac9' : COL.orange); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y, h.hw, 6, 0, 0, Math.PI); ctx.stroke();
    ctx.fillStyle = '#ffd1a8';
    ctx.beginPath(); ctx.arc(x - h.hw, y, RIMR - 1, 0, TAU); ctx.arc(x + h.hw, y, RIMR - 1, 0, TAU); ctx.fill();
  }

  function drawBall(ctx, x, y, rot, sc) {
    var r = BR * sc;
    TA.glow(ctx, x, y, r * 2.4, S.mult >= 3 ? COL.pink : COL.orange, 0.35);
    var gr = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffe2a6'); gr.addColorStop(0.35, '#ff9a45'); gr.addColorStop(1, '#b8420f');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.strokeStyle = 'rgba(50,14,0,0.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
    ctx.moveTo(0, -r); ctx.lineTo(0, r);
    ctx.moveTo(-r * 0.62, -r); ctx.quadraticCurveTo(-r * 0.15, 0, -r * 0.62, r);
    ctx.moveTo(r * 0.62, -r); ctx.quadraticCurveTo(r * 0.15, 0, r * 0.62, r);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  }

  function drawBlocks(ctx, h, T) {
    for (var i = 0; i < h.blocks.length; i++) {
      var k = h.blocks[i]; blockPos(k, T, BP);
      var x = BP.x, y = k.y, fl = k.flash ? k.flash / 0.3 : 0;
      // rail
      ctx.strokeStyle = 'rgba(244,114,182,0.16)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(k.cx - k.amp - k.hw, y); ctx.lineTo(k.cx + k.amp + k.hw, y); ctx.stroke();
      ctx.setLineDash([]);
      TA.glow(ctx, x, y, k.hw + 24, COL.pink, 0.25 + fl * 0.4);
      ctx.fillStyle = fl > 0 ? '#ffd0e8' : 'rgba(244,114,182,0.3)';
      TA.rrect(ctx, x - k.hw - BLOCK_T, y - BLOCK_T, (k.hw + BLOCK_T) * 2, BLOCK_T * 2, BLOCK_T); ctx.fill();
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 2; ctx.stroke();
      // two raised hands
      ctx.fillStyle = COL.pink;
      for (var s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.arc(x + s * k.hw * 0.6, y - BLOCK_T - 3, 3, 0, TAU); ctx.fill(); }
    }
  }

  function drawAim(ctx, h) {
    if (S.phase !== 'aim' || S.ended) return;
    var shot = null, kb = false;
    if (S.drag) shot = dragShot();
    else if (S.charge) { shot = { ang: S.kbAng, pow: chargePow() }; kb = true; }
    else if (S.kbMode) { shot = { ang: S.kbAng, pow: 0.55 }; kb = true; }
    var x0 = h.sx, y0 = SPAWN_Y;
    if (S.drag) {
      // pull line from where the finger went down
      var d = S.drag;
      ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.sx, d.sy); ctx.lineTo(d.x, d.y); ctx.stroke();
      ctx.fillStyle = 'rgba(139,92,246,0.6)'; ctx.beginPath(); ctx.arc(d.sx, d.sy, 4, 0, TAU); ctx.fill();
    }
    if (!shot) return;
    var sp = VMIN + (VMAX - VMIN) * shot.pow, vx = mCos(shot.ang) * sp, vy = mSin(shot.ang) * sp;
    // power ring round the ball
    var col = shot.pow > 0.85 ? COL.pink : shot.pow > 0.5 ? COL.gold : COL.cyan;
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(x0, y0, BR + 7, -Math.PI / 2, -Math.PI / 2 + TAU * mMax(0.02, shot.pow)); ctx.stroke();
    ctx.globalAlpha = 1;
    if (kb) {
      var al = 26 + shot.pow * 30;
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x0 + mCos(shot.ang) * (BR + 10), y0 + mSin(shot.ang) * (BR + 10));
      ctx.lineTo(x0 + mCos(shot.ang) * (BR + 10 + al), y0 + mSin(shot.ang) * (BR + 10 + al)); ctx.stroke();
    }
    // the start of the arc only
    var T = prevT(), x = x0, y = y0, n = Math.round(T / 0.02);
    for (var i = 1; i <= n; i++) {
      var tt = i * 0.02;
      x = x0 + vx * tt + 0.5 * h.wind * tt * tt; y = y0 + vy * tt + 0.5 * GRAV * tt * tt;
      ctx.globalAlpha = 0.75 * (1 - i / (n + 1));
      ctx.fillStyle = '#e9ecff';
      ctx.beginPath(); ctx.arc(x, y, 2.6 - i / n * 1.2, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(g, ctx) {
    drawBg(g, ctx);
    if (!S || !S.hoop) return;
    var h = S.hoop;
    hoopPos(h, S.T, HP);
    var hx = HP.x, hy = HP.y, sc = TA.ease(S.appear);
    // wind streaks
    if (h.wind) {
      ctx.strokeStyle = 'rgba(163,230,53,0.22)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var wi = 0; wi < S.windP.length; wi++) { var wp = S.windP[wi], dir = h.wind > 0 ? -1 : 1; ctx.moveTo(wp.x, wp.y); ctx.lineTo(wp.x + dir * wp.l, wp.y); }
      ctx.stroke();
    }
    // spotlight behind the hoop
    TA.glow(ctx, hx, hy - 20, 140, 'rgba(139,92,246,0.5)', 0.35);
    drawBlocks(ctx, h, S.T);
    ctx.save();
    ctx.globalAlpha = sc;
    ctx.translate(hx, hy); ctx.scale(0.6 + 0.4 * sc, 0.6 + 0.4 * sc); ctx.translate(-hx, -hy);
    drawHoopBack(ctx, h, hx, hy);
    ctx.restore();
    // launch pad
    var pg = 0.5 + 0.2 * mSin(S.vt * 3);
    ctx.strokeStyle = 'rgba(53,217,242,' + pg + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(h.sx, SPAWN_Y + BR + 6, 24, 6, 0, 0, TAU); ctx.stroke();
    // ball
    var b = S.ball;
    if (b) {
      for (var i = 0; i + 1 < S.trail.length; i += 2) {
        var a = i / S.trail.length;
        ctx.globalAlpha = a * 0.35; ctx.fillStyle = S.mult >= 3 ? COL.pink : COL.orange;
        ctx.beginPath(); ctx.arc(S.trail[i], S.trail[i + 1], BR * (0.3 + a * 0.6), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawBall(ctx, b.x, b.y, b.rot, 1);
      if (b.y < -BR) {   // above the screen: show where it is
        ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(b.x, 70); ctx.lineTo(b.x - 7, 82); ctx.lineTo(b.x + 7, 82); ctx.fill();
      }
    } else if (S.phase === 'aim' || S.phase === 'reset' || S.phase === 'end') {
      var ps = S.phase === 'reset' ? 0 : TA.ease(S.pop);
      if (ps > 0) drawBall(ctx, h.sx, SPAWN_Y + (1 - ps) * 14, mSin(S.vt * 1.5) * 0.15, 0.5 + 0.5 * ps);
    }
    ctx.save();
    ctx.globalAlpha = sc;
    ctx.translate(hx, hy); ctx.scale(0.6 + 0.4 * sc, 0.6 + 0.4 * sc); ctx.translate(-hx, -hy);
    drawHoopFront(ctx, h, hx, hy);
    ctx.restore();
    drawAim(ctx, h);
  }

  function drawTop(g, ctx) {
    if (!S || !S.hoop) return;
    var h = S.hoop;
    // shot clock
    var cl = mMax(0, S.clock), low = S.started && cl <= 5, blink = low && mSin(S.vt * 14) > 0;
    var cx = W / 2, cy = 34;
    ctx.fillStyle = 'rgba(8,10,18,0.85)';
    TA.rrect(ctx, cx - 58, cy - 26, 116, 52, 12); ctx.fill();
    ctx.strokeStyle = low ? COL.red : 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, cl.toFixed(1), cx, cy - 3, 30, low ? (blink ? '#ffd0d8' : COL.red) : COL.gold, 'center', '900');
    var frac = C(cl / CLOCK_MAX, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(cx - 44, cy + 17, 88, 4);
    ctx.fillStyle = low ? COL.red : COL.green; ctx.fillRect(cx - 44, cy + 17, 88 * frac, 4);
    if (!S.started) TA.text(ctx, 'clock starts on your first shot', cx, cy + 38, 11, '#8a93b8', 'center', '700');
    // multiplier
    var mc = S.mult >= 3 ? COL.pink : S.mult > 1 ? COL.cyan : '#6f78a8';
    TA.text(ctx, 'x' + S.mult, 18, 28, 26, mc, 'left', '900');
    TA.text(ctx, S.mult >= 3 ? 'ON FIRE' : S.mult > 1 ? 'SWISH RUN' : 'COMBO', 18, 50, 10, mc, 'left', '800');
    // wind
    if (h.wind) {
      var wx = W - 50, wy = 30, len = 10 + mAbs(h.wind) / 260 * 26, d = h.wind > 0 ? 1 : -1;
      TA.text(ctx, 'WIND', wx, wy - 12, 10, COL.green, 'center', '800');
      ctx.strokeStyle = COL.green; ctx.fillStyle = COL.green; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(wx - d * len / 2, wy + 4); ctx.lineTo(wx + d * len / 2, wy + 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx + d * (len / 2 + 7), wy + 4); ctx.lineTo(wx + d * len / 2, wy - 2); ctx.lineTo(wx + d * len / 2, wy + 10); ctx.fill();
      TA.text(ctx, Math.round(mAbs(h.wind) / 26) + '', wx, wy + 20, 11, '#cdeb9b', 'center', '800');
    } else {
      TA.text(ctx, 'HOOP ' + (S.k + 1), W - 18, 28, 14, '#8a93b8', 'right', '800');
    }
    // banner for a new twist
    if (S.banner) {
      var bt = S.banner.t, a = bt < 0.25 ? bt / 0.25 : bt > 1.8 ? mMax(0, (2.2 - bt) / 0.4) : 1;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.45)'; ctx.fillRect(0, 486, W, 54);
      ctx.fillStyle = COL.violet; ctx.fillRect(0, 486, W, 2); ctx.fillRect(0, 538, W, 2);
      TA.text(ctx, S.banner.a, W / 2, 505, 22, COL.gold, 'center', '900');
      TA.text(ctx, S.banner.b, W / 2, 526, 12, '#cfd6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    // first shot hint
    if (!S.started && S.phase === 'aim' && !S.drag && !S.charge && g.state() === 'play') {
      var t = (S.vt % 1.6) / 1.6, fy = SPAWN_Y + 20 - TA.ease(t) * 110, fx = h.sx + (h.bx > h.sx ? 1 : -1) * TA.ease(t) * 30;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = '#e9ecff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(fx, fy, 11, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      TA.text(ctx, 'Drag up from the ball and let go', W / 2, 452, 16, '#e9ecff', 'center', '800');
      TA.text(ctx, 'Keys: ← → aim, hold Space for power', W / 2, 474, 12, '#8a93b8', 'center', '700');
    } else if (S.tapHint > 0) {
      ctx.globalAlpha = C(S.tapHint, 0, 1);
      TA.text(ctx, 'Drag upward to throw', W / 2, 474, 15, '#e9ecff', 'center', '800');
      ctx.globalAlpha = 1;
    }
    // buzzer slow motion
    if (S.phase === 'fly' && S.clock <= 0 && !S.ended) {
      TA.text(ctx, 'BUZZER!', W / 2, 110, 22, COL.red, 'center', '900');
    }
  }

  function idle(g, dt) {
    if (!S) return;
    S.vt += dt; S.T += dt;
    runJob(S.job, 3);
    S.appear = mMin(1, S.appear + dt / 0.35); S.pop = mMin(1, S.pop + dt / 0.3);
    netStep(dt);
  }

  TA.run({
    slug: 'hoop-arc', width: W, height: H, maxScale: 1.25,
    coachAt: 0.18,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Fresh hoops every run.' },
      { id: 'daily', label: "Today's run", hint: 'The same hoops for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p) { onDown(g, p); },
    move: function (g, p) { onMove(g, p); },
    up: function (g, p, info) { onUp(g, p, info); },
    key: function (g, k) {
      if (k === 'Space' && !S.charge) { S.charge = { t: 0 }; S.drag = null; S.kbMode = true; S.chargeTick = 0; }
      if (/^(Arrow|Key[WASD]$)/.test(k)) S.kbMode = true;
    },
    keyup: function (g, k) {
      if (k === 'Space' && S.charge) {
        var p = chargePow();
        if (S.phase === 'aim') throwBall(g, S.kbAng, p);
        S.charge = null;
      }
    },
    onPause: function () { if (S) { S.drag = null; S.charge = null; } }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__hoop = function () { return S; };
    window.__hoop.api = { findShot: findShot, arcOffset: arcOffset, candidates: candidates, simMake: simMake, makeHoop: makeHoop, hoopSeed: hoopSeed, hoopPos: hoopPos, verify: verify,
      SPAWN_Y: SPAWN_Y, VMIN: VMIN, VMAX: VMAX, DRAG_MIN: DRAG_MIN, DRAG_MAX: DRAG_MAX, ANG_MIN: ANG_MIN, ANG_MAX: ANG_MAX, STEP: STEP };
  }
})();
