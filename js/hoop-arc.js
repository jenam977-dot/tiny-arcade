/* Hoop Arc - neon basketball on a rooftop court at night. Drag up from a ball
   and let go (or aim with the arrows and hold Space) to throw. A league of
   seven stages, each with a basket goal and one new thing: the deep ball
   (a gold ball far back that scores double), a sliding hoop, a bobbing hoop,
   night wind, defender drones and the title game with a smaller rim. Clear
   all seven to become rooftop champion, then play overtime for a record.
   In the warm-up the shot clock waits for the first basket; after that
   every make adds time and every stage cleared adds more. The city's
   windows light up as the league goes on and the crowd on the roof cheers
   and groans with every shot. Every hoop (and every deep ball) is tested
   before you see it: the generator throws shots with the same physics the
   game uses and keeps it only if several release moments have a make.
   Built on js/kit.js. */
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
  var CLOCK0 = 15, CLOCK_MAX = 26;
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
      rim: 0, board: 0, block: 0, floor: 0, made: false, madeT: 0, badUp: false, cross: null, spin: mCos(ang) * sp / BR * 0.4, rot: 0, slowT: 0 };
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
      if (b.cross == null) b.cross = xi - hxi;   // where it first fell through rim height (miss feedback)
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

  /* ---------- the league: stages, one new thing each ---------- */
  /* goal = baskets to clear the stage; add = the new thing it brings in */
  var STAGES = [
    { goal: 3, name: 'WARM-UP', add: null },
    { goal: 3, name: 'DEEP SHOT', add: 'deep' },
    { goal: 4, name: 'MOVING HOOP', add: 'slide' },
    { goal: 4, name: 'BOBBING HOOP', add: 'bob' },
    { goal: 4, name: 'NIGHT WIND', add: 'wind' },
    { goal: 5, name: 'DEFENDERS', add: 'block' },
    { goal: 5, name: 'TITLE GAME', add: 'small' }
  ];
  var STAGE_AT = [0];
  (function () { for (var i = 0; i < STAGES.length; i++) STAGE_AT.push(STAGE_AT[i] + STAGES[i].goal); })();
  var CHAMP_K = STAGE_AT[STAGES.length];          // 28 baskets: the title
  function stageOf(k) { for (var i = 0; i < STAGES.length; i++) if (k < STAGE_AT[i + 1]) return i; return STAGES.length; }
  var NEWS = {
    deep: ['NEW: DEEP BALL', 'The gold ball far back scores double'],
    slide: ['NEW: MOVING HOOP', 'It slides. Time your release'],
    bob: ['NEW: BOBBING HOOP', 'Watch it rise and fall'],
    wind: ['NEW: NIGHT WIND', 'The arrow up top shows which way'],
    block: ['NEW: DEFENDERS', 'Shoot over or round them'],
    small: ['TITLE GAME', 'Smaller rim, everything at once'],
    over: ['OVERTIME', 'Keep the clock alive for a record']
  };

  /* ---------- hoop generation ---------- */
  var SAMPLE_T = [0.4, 0.95, 1.5, 2.05, 2.6, 3.15, 3.7, 4.25];
  function hoopMoves(h) { return h.ax > 0 || h.ay > 0 || h.blocks.length > 0; }
  function* verifyAtG(h, sx) {
    if (!hoopMoves(h)) return !!(yield* findShotG(h, sx, SPAWN_Y, 0));
    var ok = 0;
    for (var i = 0; i < SAMPLE_T.length; i++) {
      if (yield* findShotG(h, sx, SPAWN_Y, SAMPLE_T[i])) ok++;
      if (ok >= 3) return true;
      if (ok + (SAMPLE_T.length - 1 - i) < 3) return false;
    }
    return false;
  }
  function* verifyG(h) {
    if (!(yield* verifyAtG(h, h.sx))) return false;
    // the deep ball is only offered when it too has a way in
    if (h.dx != null && !(yield* verifyAtG(h, h.dx))) h.dx = null;
    return true;
  }
  function verify(h) { return finish(verifyG(h)); }

  function rimHalf(k) {
    var s = stageOf(k);
    if (s === 0) return 44;
    if (s < 6) return 40;
    if (s === 6) return 36;
    return mMax(30, 36 - (k - CHAMP_K) * 0.5);
  }
  /* which moving parts hoop k has: the stage's own new thing always (alone
     on the stage's first hoop), older things now and then */
  function feats(r, k) {
    var s = stageOf(k), f = { slide: false, bob: false, wind: false, block: false, deep: s >= 1 };
    if (s <= 1) return f;
    var first = k === STAGE_AT[s] && s < STAGES.length;
    var olds = ['slide', 'bob', 'wind', 'block'];
    if (s < STAGES.length && STAGES[s].add !== 'small') {
      f[STAGES[s].add] = true;
      if (!first) for (var i = 0; i < olds.length && olds[i] !== STAGES[s].add; i++) if (r.chance(0.35)) f[olds[i]] = true;
    } else {
      // title game and overtime: two or more things at once
      var p = s === 6 ? 0.5 : mMin(0.8, 0.55 + (k - CHAMP_K) * 0.02), n = 0;
      for (i = 0; i < olds.length; i++) if (r.chance(p)) { f[olds[i]] = true; n++; }
      while (n < 2) { var o = r.pick(olds); if (!f[o]) { f[o] = true; n++; } }
    }
    return f;
  }

  function layout(r, k, plain) {
    var hw = rimHalf(k), s = stageOf(k), F = plain ? { deep: s >= 1 } : feats(r, k);
    var h = { k: k, s: s, hw: hw, side: 1, bx: 0, by: 0, ax: 0, ay: 0, wx: 0, wy: 0, px: r.range(0, TAU), py: r.range(0, TAU),
      wind: 0, blocks: [], sx: 0, dx: null, feat: {} };
    var minX = hw + 24, maxX = W - hw - 24;
    var ot = mMax(0, k - CHAMP_K);
    if (F.slide) {
      var amp = mMin(34 + mMax(0, k - 6) * 4, 110) * r.range(0.7, 1);
      amp = mMin(amp, (maxX - minX) / 2 - 20);
      h.ax = amp;
      h.bx = F.deep && r.chance(0.7) ? (r.chance(0.5) ? maxX - amp - r.range(0, 20) : minX + amp + r.range(0, 20)) : r.range(minX + amp, maxX - amp);
      h.wx = TAU / (mMax(2.1, 3.8 - mMax(0, k - 6) * 0.06) * r.range(0.85, 1.15));
    } else if (F.deep) {
      // keep the hoop to one side so a deep ball fits on the other
      h.bx = r.chance(0.5) ? r.range(250, maxX) : r.range(minX, 150);
    } else {
      h.bx = r.chance(0.5) ? r.range(215, maxX) : r.range(minX, 185);
    }
    // the board sits on the outer side, and the ball starts on the open side
    h.side = h.bx >= W / 2 ? 1 : -1;
    var ay = F.bob ? r.range(14, mMin(34, 14 + mMax(0, k - 10) * 2)) : 0;
    h.by = s === 0 ? r.range(195, 255) : r.range(150 + ay, 270 - ay);
    if (F.bob) { h.ay = ay; h.wy = TAU / r.range(2.2, 3.4); }
    if (F.wind) h.wind = mMin(80 + mMax(0, k - 14) * 9, 260) * r.range(0.7, 1) * (r.chance(0.5) ? 1 : -1);
    if (F.block) {
      var n = (s >= 6 || ot > 0) && r.chance(s >= 6 ? 0.3 : 0.45) ? 2 : 1, ys = [];
      for (var i = 0; i < n; i++) {
        var y = 0, tries = 0;
        do { y = r.range(330, 460); tries++; } while (ys.some(function (q) { return mAbs(q - y) < 56; }) && tries < 20);
        ys.push(y);
        var bw = r.range(28, 42), bamp = r.range(70, 130);
        var bcx = W / 2 + r.range(-40, 40);
        bamp = mMin(bamp, bcx - bw - 6, W - bcx - bw - 6);
        h.blocks.push({ y: y, hw: bw, cx: bcx, amp: bamp, w: TAU / r.range(2.4, 4), ph: r.range(0, TAU) });
      }
    }
    var dmin = s === 0 ? 90 : 80, dmax = s === 0 ? 185 : F.deep ? 175 : 270;
    var room = h.side > 0 ? h.bx - 40 : W - 40 - h.bx;
    var dn = r.range(dmin, mMin(dmax, room));
    h.sx = h.bx - h.side * dn;
    if (F.deep) {
      var far = h.side > 0 ? h.bx - 34 : W - 34 - h.bx, lo = mMax(dn + 85, 215);
      if (far >= lo) h.dx = h.bx - h.side * r.range(lo, far);
    }
    h.feat = { slide: h.ax > 0, bob: h.ay > 0, wind: h.wind !== 0, small: hw < 40, block: h.blocks.length > 0, deep: h.dx != null };
    return h;
  }
  function fallback(k) {
    var h = { k: k, s: stageOf(k), hw: rimHalf(k), side: 1, bx: 285, by: 220, ax: 0, ay: 0, wx: 0, wy: 0, px: 0, py: 0, wind: 0, blocks: [], sx: 150, dx: null, feat: {}, fallback: true };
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
    appear: function () { TA.tone({ f: 520, f2: 1040, d: 0.12, type: 'triangle', v: 0.1 }); },
    cheer: function (big) {
      TA.tone({ noise: true, f: 900, f2: 1600, d: big ? 1.1 : 0.6, v: big ? 0.16 : 0.1, q: 0.7 });
      TA.tone({ noise: true, f: 2400, f2: 1400, d: big ? 0.9 : 0.45, v: 0.06, hp: true, at: 0.05 });
      if (big) [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.2, type: 'triangle', v: 0.08, at: 0.1 + i * 0.08 }); });
    },
    groan: function () { TA.tone({ noise: true, f: 700, f2: 300, d: 0.55, v: 0.07, q: 0.8 }); TA.tone({ f: 210, f2: 150, d: 0.4, type: 'sine', v: 0.05 }); },
    pop: function () { TA.tone({ noise: true, f: 2600, f2: 300, d: 0.35, v: 0.09 }); TA.tone({ f: 90, f2: 40, d: 0.25, type: 'sine', v: 0.12 }); },
    pick: function (deep) { TA.tone({ f: deep ? 660 : 440, f2: deep ? 990 : 520, d: 0.08, type: 'triangle', v: 0.12 }); }
  };

  /* ---------- scenery: a rooftop court at night (looks only, never touches play) ---------- */
  var ROOF = 478;                          // far edge of the roof, where the crowd stands
  var SC = { stars: [], far: [], near: [], crowd: [], sparks: [], rockets: [], tower: null };
  (function () {
    var R = TA.rng(4242), i;
    for (i = 0; i < 70; i++) SC.stars.push({ x: R() * W, y: R() * 330, r: 0.5 + R() * 1.3, p: R() * TAU });
    var WC = ['#FFD166', '#FFD166', '#ffe9b0', '#35D9F2', '#F472B6', '#cfd8ff'];
    function row(list, y0, y1, wmin, wmax, dx, dy) {
      var x = -10;
      while (x < W + 10) {
        var w = R.range(wmin, wmax), top = R.range(y0, y1), b = { x: x, w: w, top: top, ant: R.chance(0.3), wins: [] };
        for (var yy = top + 8; yy < ROOF - 8; yy += dy) for (var xx = x + 4; xx < x + w - 6; xx += dx) if (R.chance(0.72)) b.wins.push({ x: xx, y: yy, t: R(), c: R.pick(WC), fl: R.chance(0.06), p: R() * TAU });
        list.push(b); x += w + R.range(1, 7);
      }
    }
    row(SC.far, 300, 395, 26, 52, 7, 9);
    row(SC.near, 352, 432, 44, 86, 9, 12);
    SC.tower = { x: R.range(60, 120), top: 200 };
    var SH = ['#3b3270', '#2f3f7a', '#4f2d63', '#2e4466', '#41306b'], ST = ['#35D9F2', '#F472B6', '#A3E635', '#FFD166'];
    for (i = 0; i < 25; i++) SC.crowd.push({ x: 8 + i * 16 + R.range(-3, 3), h: R.range(18, 27), w: R.range(9, 12), col: R.pick(SH), stick: R.chance(0.4) ? R.pick(ST) : null, ph: R() * TAU, j: R.range(0.7, 1.2) });
  })();
  function rocket(x, col) { if (SC.rockets.length < 8) SC.rockets.push({ x: x, y: ROOF - 10, vy: -380 - Math.random() * 120, ty: 70 + Math.random() * 120, col: col }); }
  function sparkBurst(x, y, col, n) {
    for (var i = 0; i < n && SC.sparks.length < 260; i++) {
      var a = Math.random() * TAU, sp = 60 + Math.random() * 120;
      SC.sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1 + Math.random() * 0.6, max: 1.6, col: col });
    }
  }
  function sceneStep(dt) {
    var i, r;
    for (i = SC.rockets.length - 1; i >= 0; i--) {
      r = SC.rockets[i]; r.y += r.vy * dt; r.vy += 180 * dt;
      if (r.y <= r.ty || r.vy > -40) { sparkBurst(r.x, r.y, r.col, 34); SC.rockets.splice(i, 1); if (S && S.started) snd.pop(); }
    }
    for (i = SC.sparks.length - 1; i >= 0; i--) {
      r = SC.sparks[i]; r.life -= dt;
      if (r.life <= 0) { SC.sparks.splice(i, 1); continue; }
      r.vx *= Math.exp(-1.4 * dt); r.vy = r.vy * Math.exp(-1.4 * dt) + 60 * dt; r.x += r.vx * dt; r.y += r.vy * dt;
    }
    if (S) {
      S.cheer = mMax(0, S.cheer - dt * 0.7); S.groan = mMax(0, S.groan - dt * 0.9); S.wave = mMax(0, S.wave - dt * 0.6);
      var want = 0.18 + 0.82 * mMin(1, S.made / CHAMP_K);
      S.lit += (want - S.lit) * (1 - Math.exp(-2.5 * dt));
    }
  }

  /* ---------- state ---------- */
  var S = null;

  function newRun(g) {
    S = {
      base: Math.floor(g.rng() * 4294967296) >>> 0, k: 0, hoop: null, T: 0, acc: 0, vt: 0,
      phase: 'aim', phaseT: 0, nextWait: 0.8, ball: null, clock: CLOCK0, started: false, clockOn: false, buzzed: false, lastTick: 99,
      mult: 1, bestMult: 1, made: 0, shots: 0, swishes: 0, banks: 0, buzzers: 0, deeps: 0, deepTries: 0, score: 0,
      stage: 0, stageMade: 0, champ: false, champScore: 0, spot: 0, shotDeep: false, shotDir: 1,
      drag: null, kbAng: -Math.PI / 2, kbMode: false, charge: null, chargeTick: 0,
      net: { x: 0, v: 0, s: 0, sv: 0 }, banner: null, seen: {}, appear: 1, pop: 1, boardFlash: 0, rimFlash: 0,
      trail: [], windP: [], job: null, lateJobs: 0, tapHint: 0, ended: false, genMs: 0, maxGenMs: 0,
      cheer: 0, groan: 0, lit: 0.18, wave: 0, note: null
    };
    SC.rockets.length = 0; SC.sparks.length = 0;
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
    S.spot = 0;
    var dx = h.bx - h.sx;
    S.kbAng = -Math.PI / 2 + (dx >= 0 ? 0.5 : -0.5);
    S.net.x = 0; S.net.v = 0;
    // a new stage: say what is new, once
    var s = stageOf(k);
    if (k === STAGE_AT[mMin(s, STAGES.length)] && s > 0 && !S.seen['s' + s]) {
      S.seen['s' + s] = true;
      var nw = s >= STAGES.length ? NEWS.over : NEWS[STAGES[s].add];
      S.banner = { t: 0, a: nw[0], b: nw[1], top: s >= STAGES.length ? 'THE TITLE IS YOURS' : 'STAGE ' + (s + 1) + ' OF ' + STAGES.length };
    }
    S.windP.length = 0;
  }

  function prevT() {
    var s = stageOf(S.k);
    if (s < 7) return [0.62, 0.5, 0.42, 0.37, 0.34, 0.32, 0.3][s];
    return mMax(0.2, 0.3 - (S.k - CHAMP_K) * 0.005);
  }
  function shotX() { var h = S.hoop; return S.spot && h.dx != null ? h.dx : h.sx; }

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
    var h = S.hoop, x = shotX();
    S.ball = newBall(h, x, SPAWN_Y, ang, pow, S.T);
    S.shotDeep = !!(S.spot && h.dx != null); S.shotDir = h.bx >= x ? 1 : -1;
    if (S.shotDeep) S.deepTries++;
    S.phase = 'fly'; S.phaseT = 0; S.shots++; S.trail.length = 0;
    S.started = true; S.drag = null; S.charge = null; S.note = null;
    snd.throw(pow);
    g.fx.spray(x, SPAWN_Y + 8, S.shotDeep ? COL.gold : COL.cyan, 8, Math.PI / 2, 1.6, 120, 0);
    g.buzz(8);
    return true;
  }
  function pickSpot(g, sp) {
    var h = S.hoop;
    if (sp === 1 && h.dx == null) sp = 0;
    if (sp === S.spot) return;
    S.spot = sp; S.pop = 0.4; snd.pick(sp === 1);
    var dx = h.bx - shotX();
    S.kbAng = -Math.PI / 2 + (dx >= 0 ? 0.5 : -0.5);
    g.fx.ring(shotX(), SPAWN_Y, sp ? COL.gold : COL.cyan, 30, 0.3);
  }

  function onMake(g) {
    var b = S.ball, h = S.hoop;
    var swish = b.rim === 0 && b.board === 0, bank = b.board > 0, deep = S.shotDeep;
    var buzzer = S.clock <= 0 && S.clockOn;
    hoopPos(h, S.T, HP);
    var x = HP.x, y = HP.y + 10;
    var feats = (h.ax > 0) + (h.ay > 0) + (h.wind !== 0) + h.blocks.length;
    var pts = ((swish ? 150 : 100) * S.mult + (bank ? 100 : 0) + feats * 20 + (buzzer ? 250 : 0)) * (deep ? 2 : 1);
    if (swish) { S.mult = mMin(5, S.mult + 1); S.swishes++; }
    else S.mult = 1;
    if (bank) S.banks++;
    if (deep) S.deeps++;
    S.bestMult = mMax(S.bestMult, S.mult);
    g.addScore(pts);
    S.made++; S.k++; S.stageMade++;
    var ot = S.k > CHAMP_K;
    var add = ot ? mMax(0.8, 2.4 - (S.k - CHAMP_K) * 0.09) + (swish ? 0.6 : 0) + (deep ? 0.6 : 0)
      : (S.stage === 0 ? 4.5 : mMax(1.8, 4 - S.k * 0.06)) + (swish ? 1 : 0) + (bank ? 0.5 : 0) + (deep ? 1 : 0);
    if (buzzer) { S.clock = 0; S.buzzers++; S.buzzed = false; }
    if (!S.clockOn) { S.clockOn = true; S.clock = CLOCK0; add = 0; }
    S.clock = mMin(CLOCK_MAX, S.clock + add);
    S.lastTick = 99;
    g.timeScale = 1;
    S.phase = 'next'; S.phaseT = 0; S.nextWait = 0.8;
    S.net.v += (b.vx - HP.vx) * 0.5; S.net.sv += 7;
    b.vx *= 0.6; b.vy *= 0.55;
    // juice
    var label = buzzer ? 'BUZZER BEATER!' : (deep ? 'DEEP ' : '') + (swish ? (S.mult >= 3 ? 'ON FIRE!' : 'SWISH!') : bank ? 'BANK!' : deep ? 'SHOT!' : 'IN!');
    var lc = buzzer ? COL.gold : deep ? COL.gold : swish ? (S.mult >= 3 ? COL.pink : COL.cyan) : bank ? COL.green : '#e9ecff';
    g.fx.text(x, y - 46, label, lc, buzzer || deep ? 26 : 24);
    g.fx.text(x, y - 18, '+' + pts, COL.gold, 18);
    if (add > 0) g.fx.text(W / 2, 142, '+' + add.toFixed(1) + 's', COL.green, 17);
    else if (S.made === 1) g.fx.text(W / 2, 142, 'CLOCK ON', COL.green, 17);
    g.fx.burst(x, y, swish ? COL.cyan : COL.gold, swish ? 26 : 16, 230, 3, 0.6);
    if (S.mult >= 3 || deep) g.fx.burst(x, y, deep ? COL.gold : COL.pink, 18, 280, 3.4, 0.7);
    g.fx.ring(x, y, lc, swish ? 70 : 50, 0.45);
    if (swish) { g.fx.hitstop(0.05); g.fx.flash(S.mult >= 3 ? COL.pink : COL.cyan, 0.12); }
    if (buzzer) { g.fx.flash(COL.gold, 0.3); g.fx.shake(8, 0.35); }
    else g.fx.shake(swish ? 4 : 2.5, 0.2);
    if (swish) { snd.swish(S.mult); if (S.mult > 1) TA.sfx('combo', S.mult); } else snd.make();
    if (buzzer) TA.sfx('win');
    g.buzz(swish ? 22 : 14);
    S.cheer = mMin(1, S.cheer + (deep || swish ? 1 : 0.7));
    snd.cheer(false);
    if (swish || deep) rocket(30 + Math.random() * (W - 60), deep ? COL.gold : S.mult >= 3 ? COL.pink : COL.cyan);
    // stage cleared?
    if (!ot && S.k === STAGE_AT[S.stage + 1]) stageClear(g, x, y);
    g.stat('made', S.made);
    g.stat('combo', 'x' + S.mult);
  }

  function stageClear(g, x, y) {
    var st = S.stage;
    S.stage++; S.stageMade = 0;
    S.cheer = 1; S.wave = 1;
    snd.cheer(true);
    if (S.stage >= STAGES.length) {
      // the title: the ending of the league
      S.champ = true;
      var bonus = 1000 + Math.round(S.clock) * 50;
      g.addScore(bonus); S.champScore = g.score;
      S.clock = mMin(CLOCK_MAX, S.clock + 6);
      S.nextWait = 3.2;
      S.banner = { t: -0.4, a: 'ROOFTOP CHAMPION!', b: 'Title bonus +' + bonus + '. Overtime next', top: 'ALL ' + STAGES.length + ' STAGES CLEARED', big: true };
      for (var i = 0; i < 6; i++) rocket(30 + i * 68, [COL.gold, COL.pink, COL.cyan, COL.green, COL.violet, COL.gold][i]);
      g.fx.flash(COL.gold, 0.35); g.fx.shake(6, 0.4);
      TA.sfx('win');
      g.buzz([20, 40, 20, 40, 60]);
      return;
    }
    var sb = 150 * (st + 1);
    g.addScore(sb);
    S.clock = mMin(CLOCK_MAX, S.clock + 5);
    S.nextWait = 1.5;
    g.fx.text(W / 2, 330, 'STAGE ' + (st + 1) + ' CLEAR', COL.green, 28);
    g.fx.text(W / 2, 362, '+' + sb + '  +5s', COL.gold, 18);
    rocket(80, COL.cyan); rocket(W - 80, COL.pink); rocket(W / 2, COL.gold);
    TA.sfx('power');
  }

  function missNote(b) {
    var h = S.hoop;
    if (b.block > 0 && b.rim === 0 && b.board === 0) return ['BLOCKED', 'Go higher over the pink bars'];
    if (b.cross == null) return ['TOO SOFT', 'Drag further for more power'];
    var rel = b.cross * S.shotDir, near = h.hw + BR + RIMR + 2;
    if (mAbs(b.cross) < near) return ['OFF THE RIM', rel < 0 ? 'Just a touch more power' : 'Just a touch less power'];
    return rel < 0 ? ['SHORT', 'Drag a bit further'] : ['LONG', 'A shorter drag'];
  }

  function onMiss(g) {
    var hadMult = S.mult > 1, b = S.ball;
    S.mult = 1;
    g.stat('combo', 'x1');
    var nt = missNote(b), learn = S.stage < 2 || S.shots <= 6;
    S.note = { t: 0, a: nt[0] + (hadMult ? ' \u00b7 COMBO LOST' : ''), b: learn ? nt[1] : '', x: shotX(), lost: hadMult };
    S.phase = 'reset'; S.phaseT = 0; S.ball = null;
    TA.sfx('miss');
    S.groan = 1; snd.groan();
    if (S.clockOn && S.clock <= 0) endGame(g);
  }

  function endGame(g) {
    if (S.ended) return;
    S.ended = true; S.phase = 'end'; g.timeScale = 1;
    if (!S.buzzed) { snd.buzzer(); S.buzzed = true; }
    g.fx.flash(COL.red, 0.25); g.fx.shake(6, 0.3);
    S.groan = 1;
    var acc = S.shots ? Math.round(S.made / S.shots * 100) : 0;
    var reached = S.champ ? 'Champion' + (S.k > CHAMP_K ? ' +' + (S.k - CHAMP_K) : '') : (S.stage + 1) + ' of ' + STAGES.length;
    var msg = S.champ ? 'Rooftop champion, then ' + (S.k - CHAMP_K) + ' more in overtime. ' + S.made + ' of ' + S.shots + ' shots (' + acc + '%).'
      : 'You reached stage ' + (S.stage + 1) + ' of ' + STAGES.length + ' (' + S.stageMade + ' of ' + STAGES[S.stage].goal + '). ' + (CHAMP_K - S.k) + ' more basket' + (CHAMP_K - S.k === 1 ? '' : 's') + ' to the title.';
    g.over({ title: S.champ ? 'Champion!' : 'Time!', message: msg, stats: [['Stage', reached], ['Made', S.made + '/' + S.shots], ['Swishes', S.swishes], ['Deep', S.deeps], ['Best combo', 'x' + S.bestMult]], delay: 900 });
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
    sceneStep(dt);
    S.appear = mMin(1, S.appear + dt / 0.35); S.pop = mMin(1, S.pop + dt / 0.3);
    S.boardFlash = mMax(0, S.boardFlash - dt); S.rimFlash = mMax(0, S.rimFlash - dt);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > (S.banner.big ? 3.2 : 2.6)) S.banner = null; }
    if (S.note) { S.note.t += dt; if (S.note.t > 2) S.note = null; }
    if (S.tapHint > 0) S.tapHint -= dt;
    for (var bi = 0; bi < h.blocks.length; bi++) if (h.blocks[bi].flash) h.blocks[bi].flash = mMax(0, h.blocks[bi].flash - dt);
    netStep(dt);
    // clock: in the warm-up it waits for the first basket
    if (S.clockOn && !S.ended && S.phase !== 'next') {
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
      if ((S.mult >= 3 || S.shotDeep) && S.phase === 'fly') {
        g.fx.spray(S.ball.x, S.ball.y, S.shotDeep ? COL.gold : Math.random() < 0.5 ? COL.pink : COL.gold, 2, Math.atan2(-S.ball.vy, -S.ball.vx), 0.8, 90, -60);
      }
    }
    // phase changes
    if (S.phase === 'next' && S.phaseT > S.nextWait) { placeHoop(g, S.k); snd.appear(); hoopPos(S.hoop, 0, HP); g.fx.ring(HP.x, HP.y, COL.violet, 60, 0.4); }
    else if (S.phase === 'reset' && S.phaseT > 0.35) { S.phase = 'aim'; S.phaseT = 0; S.pop = 0; }
    if (S.phase === 'fly' && S.clockOn && S.clock <= 0) g.timeScale = 0.5;
    if (S.clockOn && S.clock <= 0 && (S.phase === 'aim' || S.phase === 'reset')) endGame(g);
    // wind streaks
    if (h.wind) {
      if (S.windP.length < 26 && Math.random() < 0.5) S.windP.push({ x: h.wind > 0 ? -30 : W + 30, y: 60 + Math.random() * 400, l: 14 + Math.random() * 26, s: 0.6 + Math.random() * 0.8 });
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
    // press on (or near) a ball to pick it: the big gold one far back is the deep shot
    var h = S.hoop, picked = false;
    if (S.phase === 'aim' || S.phase === 'reset') {
      var dn = TA.dist(p.x, p.y, h.sx, SPAWN_Y), dd = h.dx != null ? TA.dist(p.x, p.y, h.dx, SPAWN_Y) : 1e9;
      if (dd < 78 && dd < dn) { picked = S.spot !== 1; pickSpot(g, 1); }
      else if (dn < 78) { picked = S.spot !== 0; pickSpot(g, 0); }
    }
    S.drag = { sx: p.x, sy: p.y, x: p.x, y: p.y, live: true, picked: picked };
    S.charge = null;
  }
  function onMove(g, p) { if (S.drag) { S.drag.x = p.x; S.drag.y = p.y; } }
  function onUp(g, p, info) {
    if (!S.drag) return;
    S.drag.x = p.x; S.drag.y = p.y;
    var shot = dragShot();
    if (shot && S.phase === 'aim') throwBall(g, shot.ang, shot.pow);
    else if (info && info.tap && S.phase === 'aim' && !S.drag.picked) { S.tapHint = 1.6; TA.sfx('click'); }
    S.drag = null;
  }

  /* ---------- drawing ---------- */
  function drawSky(ctx, t) {
    var gr = ctx.createLinearGradient(0, 0, 0, ROOF);
    gr.addColorStop(0, '#070914'); gr.addColorStop(0.55, '#121633'); gr.addColorStop(1, '#2a1d4d');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // stars
    ctx.fillStyle = '#dfe6ff';
    for (var i = 0; i < SC.stars.length; i++) {
      var s = SC.stars[i];
      ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * mSin(t * 1.4 + s.p));
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // moon
    TA.glow(ctx, 352, 160, 64, 'rgba(255,233,176,0.5)', 0.3);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, ROOF); ctx.arc(360, 154, 16, 0, TAU); ctx.clip('evenodd');
    ctx.fillStyle = '#fff3d1'; ctx.beginPath(); ctx.arc(352, 160, 18, 0, TAU); ctx.fill(); ctx.restore();
    // two searchlights sweeping, faster when the crowd cheers
    var sw = t * (0.35 + S.cheer * 0.9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < 2; i++) {
      var bx = i ? 300 : 70, a = -Math.PI / 2 + mSin(sw + i * 2.1) * 0.55;
      var bgr = ctx.createLinearGradient(bx, ROOF - 40, bx + mCos(a) * 420, ROOF - 40 + mSin(a) * 420);
      bgr.addColorStop(0, i ? 'rgba(244,114,182,0.16)' : 'rgba(53,217,242,0.16)'); bgr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bgr; ctx.beginPath(); ctx.moveTo(bx, ROOF - 40);
      ctx.lineTo(bx + mCos(a - 0.07) * 440, ROOF - 40 + mSin(a - 0.07) * 440); ctx.lineTo(bx + mCos(a + 0.07) * 440, ROOF - 40 + mSin(a + 0.07) * 440); ctx.closePath(); ctx.fill();
    }
    // fireworks behind the city
    for (i = 0; i < SC.rockets.length; i++) { var r = SC.rockets[i]; ctx.fillStyle = r.col; ctx.globalAlpha = 0.9; ctx.fillRect(r.x - 1, r.y, 2, 9); }
    for (i = 0; i < SC.sparks.length; i++) {
      var p = SC.sparks[i]; ctx.globalAlpha = C(p.life / p.max, 0, 1); ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawCity(ctx, t) {
    var lit = S.lit, wave = S.wave, i, j, b, w;
    // landmark tower
    var tw = SC.tower;
    ctx.fillStyle = '#0d1126';
    ctx.beginPath(); ctx.moveTo(tw.x - 14, ROOF); ctx.lineTo(tw.x - 5, tw.top + 40); ctx.lineTo(tw.x, tw.top); ctx.lineTo(tw.x + 5, tw.top + 40); ctx.lineTo(tw.x + 14, ROOF); ctx.fill();
    ctx.fillStyle = 'rgba(139,92,246,0.5)'; ctx.fillRect(tw.x - 7, tw.top + 60, 14, 4);
    if (mSin(t * 3) > 0) { ctx.fillStyle = '#FF5470'; ctx.beginPath(); ctx.arc(tw.x, tw.top - 2, 2.2, 0, TAU); ctx.fill(); TA.glow(ctx, tw.x, tw.top - 2, 10, '#FF5470', 0.6); }
    for (var row = 0; row < 2; row++) {
      var list = row ? SC.near : SC.far;
      ctx.fillStyle = row ? '#111630' : '#0c1024';
      for (i = 0; i < list.length; i++) {
        b = list[i]; ctx.fillRect(b.x, b.top, b.w, ROOF - b.top);
        if (b.ant) { ctx.fillRect(b.x + b.w / 2 - 1, b.top - 14, 2, 14); }
      }
      // rim light on the roof lines
      ctx.fillStyle = row ? 'rgba(139,92,246,0.35)' : 'rgba(77,141,255,0.2)';
      for (i = 0; i < list.length; i++) ctx.fillRect(list[i].x, list[i].top, list[i].w, 1.5);
      for (i = 0; i < list.length; i++) {
        b = list[i];
        for (j = 0; j < b.wins.length; j++) {
          w = b.wins[j];
          var on = w.t < lit, wv = wave > 0 ? mMax(0, 1 - mAbs(w.x / W - (1 - wave) * 1.4) * 4) : 0;
          if (!on && wv <= 0) continue;
          var a = on ? (w.fl ? 0.4 + 0.4 * (0.5 + 0.5 * mSin(t * 7 + w.p)) : 0.75) : 0;
          ctx.globalAlpha = (row ? 0.75 : 0.5) * mMax(a, wv);
          ctx.fillStyle = wv > 0.3 ? '#ffffff' : w.c;
          ctx.fillRect(w.x, w.y, row ? 4 : 3, row ? 5 : 4);
        }
      }
      ctx.globalAlpha = 1;
    }
    // antenna lights
    for (i = 0; i < SC.near.length; i++) { b = SC.near[i]; if (b.ant && mSin(t * 2 + i) > 0.3) { ctx.fillStyle = '#FF5470'; ctx.fillRect(b.x + b.w / 2 - 1.5, b.top - 16, 3, 3); } }
    // haze over the street
    var hz = ctx.createLinearGradient(0, ROOF - 70, 0, ROOF);
    hz.addColorStop(0, 'rgba(139,92,246,0)'); hz.addColorStop(1, 'rgba(139,92,246,0.18)');
    ctx.fillStyle = hz; ctx.fillRect(0, ROOF - 70, W, 70);
  }
  function drawCrowd(ctx, t) {
    var ch = S.cheer, gn = S.groan;
    for (var i = 0; i < SC.crowd.length; i++) {
      var c = SC.crowd[i];
      var jump = ch > 0.05 ? ch * 9 * c.j * mAbs(mSin(t * 11 + c.ph)) : 0;
      var sway = mSin(t * 1.6 + c.ph) * 1.2;
      var base = ROOF + 4 - jump + gn * 2, top = base - c.h, x = c.x + sway;
      ctx.fillStyle = c.col;
      TA.rrect(ctx, x - c.w / 2, top + 7, c.w, c.h - 7, 4); ctx.fill();
      ctx.beginPath(); ctx.arc(x, top + 2 + gn * 3, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(207,216,255,0.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, top + 2 + gn * 3, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      // arms: up in a cheer, on the head after a miss, down otherwise
      ctx.strokeStyle = c.col; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      if (ch > 0.25) { ctx.moveTo(x - c.w / 2 + 1, top + 10); ctx.lineTo(x - c.w / 2 - 4, top - 6); ctx.moveTo(x + c.w / 2 - 1, top + 10); ctx.lineTo(x + c.w / 2 + 4, top - 6); }
      else if (gn > 0.3) { ctx.moveTo(x - c.w / 2 + 1, top + 10); ctx.lineTo(x - 4, top - 2); ctx.moveTo(x + c.w / 2 - 1, top + 10); ctx.lineTo(x + 4, top - 2); }
      ctx.stroke();
      if (c.stick && ch > 0.25) {
        ctx.strokeStyle = c.stick; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x + c.w / 2 + 4, top - 6); ctx.lineTo(x + c.w / 2 + 6, top - 16); ctx.stroke();
        TA.glow(ctx, x + c.w / 2 + 5, top - 11, 10, c.stick, 0.6);
      } else if (c.stick) { ctx.fillStyle = c.stick; ctx.globalAlpha = 0.7; ctx.fillRect(x + c.w / 2 - 1, top + 12, 2, 6); ctx.globalAlpha = 1; }
      // phone flashes in a big cheer
      if (ch > 0.6 && ((i * 7 + Math.floor(t * 9)) % 11) === 0) { TA.glow(ctx, x, top - 4, 9, '#ffffff', 0.8); }
    }
    ctx.lineCap = 'butt';
    // rail in front of the crowd
    ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, ROOF - 8); ctx.lineTo(W, ROOF - 8); ctx.moveTo(0, ROOF + 2); ctx.lineTo(W, ROOF + 2); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath();
    for (var px = 6; px < W; px += 28) { ctx.moveTo(px, ROOF - 8); ctx.lineTo(px, ROOF + 6); }
    ctx.stroke();
  }
  function drawCourt(ctx, t, h, hx) {
    var top = ROOF + 6;
    var fg = ctx.createLinearGradient(0, top, 0, H);
    fg.addColorStop(0, '#1a1640'); fg.addColorStop(0.5, '#14183a'); fg.addColorStop(1, '#0b0e1c');
    ctx.fillStyle = fg; ctx.fillRect(0, top, W, H - top);
    // boards of the court, in perspective
    ctx.strokeStyle = 'rgba(77,141,255,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var fx = -300; fx <= W + 300; fx += 40) { ctx.moveTo(W / 2 + (fx - W / 2) * 0.35, top); ctx.lineTo(fx, H); }
    ctx.stroke();
    // painted lines: the key on the hoop side and an arc
    var hs = h.side, kx = hx;
    ctx.strokeStyle = 'rgba(244,114,182,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(kx, FLOOR - 4, 120, 20, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.28)'; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.ellipse(kx, FLOOR - 4, 215, 34, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    // the front edge
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.moveTo(0, FLOOR - 12); ctx.lineTo(W, FLOOR - 12); ctx.stroke();
    ctx.globalAlpha = 1;
    // the hoop's light on the floor
    TA.glow(ctx, hx, FLOOR - 6, 150, S.mult >= 3 ? 'rgba(244,114,182,0.5)' : 'rgba(255,138,61,0.4)', 0.3);
    // lamp mast holding the hoop arm
    var mx = hs > 0 ? W - 7 : 7;
    ctx.fillStyle = '#262c52'; ctx.fillRect(mx - 4, 90, 8, FLOOR - 90);
    ctx.fillStyle = 'rgba(53,217,242,0.5)'; ctx.fillRect(mx - 4, 90, 8, 2);
    TA.glow(ctx, mx, 92, 26, COL.cyan, 0.4);
  }

  function drawHoopBack(ctx, h, x, y) {
    var bxp = boardX(h, x);
    var edge = h.side > 0 ? W - 7 : 7;
    ctx.strokeStyle = 'rgba(160,170,220,0.5)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(bxp, y - 30); ctx.lineTo(edge, y - 50); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bxp, y - 8); ctx.lineTo(edge, y - 50); ctx.stroke();
    var fl = S.boardFlash / 0.35;
    TA.glow(ctx, bxp, y - 32, 60, COL.cyan, 0.18 + fl * 0.4);
    ctx.fillStyle = 'rgba(53,217,242,' + (0.18 + fl * 0.4) + ')';
    TA.rrect(ctx, bxp - BOARD_T, y - BOARD_UP, BOARD_T * 2, BOARD_UP + BOARD_DN, 3); ctx.fill();
    ctx.strokeStyle = fl > 0 ? '#e9feff' : COL.cyan; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#8f96c8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bxp, y + 6); ctx.lineTo(x + h.side * h.hw, y); ctx.stroke();
    ctx.strokeStyle = S.rimFlash > 0 ? '#ffe0b0' : COL.orange; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(x, y, h.hw, 6, 0, Math.PI, TAU); ctx.stroke();
  }
  function drawHoopFront(ctx, h, x, y) {
    var n = S.net, len = 38 * (1 + n.s), sway = n.x;
    ctx.strokeStyle = 'rgba(233,236,255,0.8)'; ctx.lineWidth = 1.3;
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
    var hot = S.mult >= 3;
    TA.glow(ctx, x, y, h.hw + 22, hot ? COL.pink : COL.orange, 0.22);
    ctx.strokeStyle = S.rimFlash > 0 ? '#fff1d6' : (hot ? '#ff9ac9' : COL.orange); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y, h.hw, 6, 0, 0, Math.PI); ctx.stroke();
    ctx.fillStyle = '#ffd1a8';
    ctx.beginPath(); ctx.arc(x - h.hw, y, RIMR - 1, 0, TAU); ctx.arc(x + h.hw, y, RIMR - 1, 0, TAU); ctx.fill();
  }

  function drawBall(ctx, x, y, rot, sc, gold) {
    var r = BR * sc;
    TA.glow(ctx, x, y, r * 2.4, gold ? COL.gold : S.mult >= 3 ? COL.pink : COL.orange, 0.35);
    var gr = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
    if (gold) { gr.addColorStop(0, '#fff6cf'); gr.addColorStop(0.4, '#ffd166'); gr.addColorStop(1, '#a8680c'); }
    else { gr.addColorStop(0, '#ffe2a6'); gr.addColorStop(0.35, '#ff9a45'); gr.addColorStop(1, '#b8420f'); }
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
      ctx.strokeStyle = 'rgba(244,114,182,0.2)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(k.cx - k.amp - k.hw, y); ctx.lineTo(k.cx + k.amp + k.hw, y); ctx.stroke();
      ctx.setLineDash([]);
      TA.glow(ctx, x, y, k.hw + 24, COL.pink, 0.25 + fl * 0.4);
      ctx.fillStyle = fl > 0 ? '#ffd0e8' : 'rgba(244,114,182,0.35)';
      TA.rrect(ctx, x - k.hw - BLOCK_T, y - BLOCK_T, (k.hw + BLOCK_T) * 2, BLOCK_T * 2, BLOCK_T); ctx.fill();
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 2; ctx.stroke();
      // a hovering guard drone: two raised hands and an eye
      ctx.fillStyle = COL.pink;
      for (var s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.arc(x + s * k.hw * 0.6, y - BLOCK_T - 3, 3.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#2a0f26'; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + mSin(S.vt * 2 + i) * 1.2, y - 0.5, 1.4, 0, TAU); ctx.fill();
    }
  }

  function drawAim(ctx, h) {
    if (S.phase !== 'aim' || S.ended) return;
    var shot = null, kb = false;
    if (S.drag) shot = dragShot();
    else if (S.charge) { shot = { ang: S.kbAng, pow: chargePow() }; kb = true; }
    else if (S.kbMode) { shot = { ang: S.kbAng, pow: 0.55 }; kb = true; }
    var x0 = shotX(), y0 = SPAWN_Y;
    if (S.drag) {
      var d = S.drag;
      ctx.strokeStyle = 'rgba(139,92,246,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.sx, d.sy); ctx.lineTo(d.x, d.y); ctx.stroke();
      ctx.fillStyle = 'rgba(139,92,246,0.7)'; ctx.beginPath(); ctx.arc(d.sx, d.sy, 4, 0, TAU); ctx.fill();
    }
    if (!shot) return;
    var sp = VMIN + (VMAX - VMIN) * shot.pow, vx = mCos(shot.ang) * sp, vy = mSin(shot.ang) * sp;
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
    var T = prevT(), x = x0, y = y0, n = Math.round(T / 0.02);
    for (var i = 1; i <= n; i++) {
      var tt = i * 0.02;
      x = x0 + vx * tt + 0.5 * h.wind * tt * tt; y = y0 + vy * tt + 0.5 * GRAV * tt * tt;
      ctx.globalAlpha = 0.8 * (1 - i / (n + 1));
      ctx.fillStyle = '#e9ecff';
      ctx.beginPath(); ctx.arc(x, y, 2.8 - i / n * 1.3, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSpots(ctx, h) {
    var pg = 0.5 + 0.2 * mSin(S.vt * 3);
    var waiting = S.phase === 'aim' || S.phase === 'reset' || S.phase === 'end';
    // the near pad
    var on0 = S.spot === 0;
    ctx.strokeStyle = 'rgba(53,217,242,' + (on0 ? pg : 0.25) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(h.sx, SPAWN_Y + BR + 6, 24, 6, 0, 0, TAU); ctx.stroke();
    if (h.dx == null) return;
    // the deep pad: gold, worth double
    var on1 = S.spot === 1;
    TA.glow(ctx, h.dx, SPAWN_Y + BR + 6, 40, COL.gold, on1 ? 0.35 : 0.15);
    ctx.strokeStyle = 'rgba(255,209,102,' + (on1 ? 0.6 + 0.3 * mSin(S.vt * 5) : 0.45) + ')'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(h.dx, SPAWN_Y + BR + 6, 28, 7, 0, 0, TAU); ctx.stroke();
    TA.text(ctx, 'DEEP x2', h.dx, SPAWN_Y + BR + 24, 13, COL.gold, 'center', '900');
    if (waiting && !S.ball) {
      // the ball not in hand waits on its pad, dimmer
      var ox = on1 ? h.sx : h.dx;
      ctx.globalAlpha = 0.45;
      drawBall(ctx, ox, SPAWN_Y, 0, 0.85, !on1);
      ctx.globalAlpha = 1;
    }
  }

  function draw(g, ctx) {
    if (!S || !S.hoop) { ctx.fillStyle = COL.bg1; ctx.fillRect(0, 0, W, H); return; }
    var h = S.hoop, t = S.vt;
    hoopPos(h, S.T, HP);
    var hx = HP.x, hy = HP.y, sc = TA.ease(S.appear);
    drawSky(ctx, t);
    drawCity(ctx, t);
    drawCrowd(ctx, t);
    drawCourt(ctx, t, h, h.bx);
    if (h.wind) {
      ctx.strokeStyle = 'rgba(163,230,53,0.28)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var wi = 0; wi < S.windP.length; wi++) { var wp = S.windP[wi], dir = h.wind > 0 ? -1 : 1; ctx.moveTo(wp.x, wp.y); ctx.lineTo(wp.x + dir * wp.l, wp.y); }
      ctx.stroke();
    }
    TA.glow(ctx, hx, hy - 20, 140, 'rgba(139,92,246,0.5)', 0.35);
    drawBlocks(ctx, h, S.T);
    ctx.save();
    ctx.globalAlpha = sc;
    ctx.translate(hx, hy); ctx.scale(0.6 + 0.4 * sc, 0.6 + 0.4 * sc); ctx.translate(-hx, -hy);
    drawHoopBack(ctx, h, hx, hy);
    ctx.restore();
    drawSpots(ctx, h);
    var b = S.ball;
    if (b) {
      for (var i = 0; i + 1 < S.trail.length; i += 2) {
        var a = i / S.trail.length;
        ctx.globalAlpha = a * 0.35; ctx.fillStyle = S.shotDeep ? COL.gold : S.mult >= 3 ? COL.pink : COL.orange;
        ctx.beginPath(); ctx.arc(S.trail[i], S.trail[i + 1], BR * (0.3 + a * 0.6), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawBall(ctx, b.x, b.y, b.rot, 1, S.shotDeep);
      if (b.y < -BR) {
        ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(b.x, 70); ctx.lineTo(b.x - 7, 82); ctx.lineTo(b.x + 7, 82); ctx.fill();
      }
    } else if (S.phase === 'aim' || S.phase === 'reset' || S.phase === 'end') {
      var ps = S.phase === 'reset' ? 0 : TA.ease(S.pop);
      if (ps > 0) drawBall(ctx, shotX(), SPAWN_Y + (1 - ps) * 14, mSin(S.vt * 1.5) * 0.15, 0.5 + 0.5 * ps, S.spot === 1 && h.dx != null);
    }
    ctx.save();
    ctx.globalAlpha = sc;
    ctx.translate(hx, hy); ctx.scale(0.6 + 0.4 * sc, 0.6 + 0.4 * sc); ctx.translate(-hx, -hy);
    drawHoopFront(ctx, h, hx, hy);
    ctx.restore();
    drawAim(ctx, h);
  }

  function pill(ctx, x, y, w, hgt, stroke) {
    ctx.fillStyle = 'rgba(8,10,18,0.78)';
    TA.rrect(ctx, x - w / 2, y - hgt / 2, w, hgt, hgt / 2); ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  function drawTop(g, ctx) {
    if (!S || !S.hoop) return;
    var h = S.hoop;
    // shot clock
    var cl = mMax(0, S.clock), low = S.clockOn && cl <= 5, blink = low && mSin(S.vt * 14) > 0;
    var cx = W / 2, cy = 34;
    ctx.fillStyle = 'rgba(8,10,18,0.85)';
    TA.rrect(ctx, cx - 58, cy - 26, 116, 52, 12); ctx.fill();
    ctx.strokeStyle = low ? COL.red : 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, S.clockOn ? cl.toFixed(1) : '--', cx, cy - 3, 30, low ? (blink ? '#ffd0d8' : COL.red) : COL.gold, 'center', '900');
    var frac = S.clockOn ? C(cl / CLOCK_MAX, 0, 1) : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(cx - 44, cy + 17, 88, 4);
    ctx.fillStyle = low ? COL.red : COL.green; ctx.fillRect(cx - 44, cy + 17, 88 * frac, 4);
    // stage goal under the clock
    var sy = 82;
    if (S.stage < STAGES.length) {
      var st = STAGES[S.stage], txt = 'STAGE ' + (S.stage + 1) + '/' + STAGES.length + '  ' + st.name;
      ctx.font = '900 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw = ctx.measureText(txt).width + 30 + st.goal * 13;
      pill(ctx, cx, sy, tw, 26, 'rgba(139,92,246,0.6)');
      TA.text(ctx, txt, cx - tw / 2 + 14, sy + 1, 13, '#e9ecff', 'left', '900');
      for (var i = 0; i < st.goal; i++) {
        var px = cx + tw / 2 - 12 - (st.goal - 1 - i) * 13, done = i < S.stageMade;
        ctx.fillStyle = done ? COL.green : 'rgba(255,255,255,0.15)';
        ctx.beginPath(); ctx.arc(px, sy + 1, 4.5, 0, TAU); ctx.fill();
      }
    } else if (S.k === CHAMP_K && S.phase === 'next') {
      pill(ctx, cx, sy, 196, 26, 'rgba(255,209,102,0.7)');
      TA.text(ctx, 'TITLE WON', cx, sy + 1, 13, COL.gold, 'center', '900');
    } else {
      pill(ctx, cx, sy, 196, 26, 'rgba(255,209,102,0.7)');
      TA.text(ctx, 'OVERTIME  +' + (S.k - CHAMP_K) + ' made', cx, sy + 1, 13, COL.gold, 'center', '900');
    }
    if (!S.clockOn && S.phase !== 'next') TA.text(ctx, 'Clock starts after your first basket', cx, sy + 26, 13, '#aab3da', 'center', '700');
    // multiplier
    var mc = S.mult >= 3 ? COL.pink : S.mult > 1 ? COL.cyan : '#8a93c4';
    TA.text(ctx, 'x' + S.mult, 16, 26, 28, mc, 'left', '900');
    TA.text(ctx, S.mult >= 3 ? 'ON FIRE' : S.mult > 1 ? 'SWISH RUN' : 'COMBO', 16, 50, 12, mc, 'left', '800');
    // wind
    if (h.wind) {
      var wx = W - 46, wy = 28, len = 10 + mAbs(h.wind) / 260 * 26, d = h.wind > 0 ? 1 : -1;
      TA.text(ctx, 'WIND', wx, wy - 12, 12, COL.green, 'center', '900');
      ctx.strokeStyle = COL.green; ctx.fillStyle = COL.green; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(wx - d * len / 2, wy + 4); ctx.lineTo(wx + d * len / 2, wy + 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx + d * (len / 2 + 7), wy + 4); ctx.lineTo(wx + d * len / 2, wy - 2); ctx.lineTo(wx + d * len / 2, wy + 10); ctx.fill();
      TA.text(ctx, Math.round(mAbs(h.wind) / 26) + '', wx, wy + 22, 13, '#cdeb9b', 'center', '800');
    }
    // new-thing callout
    if (S.banner) {
      var bn = S.banner, bt = bn.t, dur = bn.big ? 3.2 : 2.6;
      if (bt > 0) {
        var a = bt < 0.25 ? bt / 0.25 : bt > dur - 0.4 ? mMax(0, (dur - bt) / 0.4) : 1;
        var by = bn.big ? 300 : 318, bh = bn.big ? 96 : 78;
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fillRect(0, by - bh / 2, W, bh);
        ctx.fillStyle = bn.big ? COL.gold : COL.violet; ctx.fillRect(0, by - bh / 2, W, 2); ctx.fillRect(0, by + bh / 2 - 2, W, 2);
        TA.text(ctx, bn.top, W / 2, by - bh / 2 + 15, 12, '#aab3da', 'center', '800');
        TA.text(ctx, bn.a, W / 2, by + (bn.big ? 0 : 2), bn.big ? 32 : 24, COL.gold, 'center', '900');
        TA.text(ctx, bn.b, W / 2, by + bh / 2 - 16, 14, '#dfe4ff', 'center', '700');
        ctx.globalAlpha = 1;
      }
    }
    // miss feedback by the ball
    if (S.note && S.phase !== 'end') {
      var nt = S.note, na = C(2 - nt.t, 0, 1) * C(nt.t / 0.12, 0, 1);
      var nx = C(nt.x, 80, W - 80), ny = SPAWN_Y - 62 - nt.t * 6;
      ctx.globalAlpha = na;
      TA.text(ctx, nt.a, nx, ny, 18, nt.lost ? COL.pink : '#ffb3c1', 'center', '900');
      if (nt.b) TA.text(ctx, nt.b, nx, ny + 21, 13, '#dfe4ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    // first shot hint
    if (!S.started && S.phase === 'aim' && !S.drag && !S.charge && g.state() === 'play') {
      var tt = (S.vt % 1.6) / 1.6, fy = SPAWN_Y + 20 - TA.ease(tt) * 110, fx = h.sx + (h.bx > h.sx ? 1 : -1) * TA.ease(tt) * 30;
      ctx.globalAlpha = 1 - tt;
      ctx.strokeStyle = '#e9ecff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(fx, fy, 11, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      pill(ctx, W / 2, 410, 330, 52, 'rgba(53,217,242,0.5)');
      TA.text(ctx, 'Drag up from the ball and let go', W / 2, 400, 17, '#ffffff', 'center', '900');
      TA.text(ctx, 'Keys: \u2190 \u2192 aim, hold Space for power', W / 2, 422, 13, '#aab3da', 'center', '700');
    } else if (S.tapHint > 0) {
      ctx.globalAlpha = C(S.tapHint, 0, 1);
      pill(ctx, W / 2, 420, 230, 30);
      TA.text(ctx, 'Drag upward to throw', W / 2, 421, 15, '#e9ecff', 'center', '800');
      ctx.globalAlpha = 1;
    } else if (h.dx != null && S.deepTries === 0 && S.phase === 'aim' && S.stage === 1 && !S.banner && !S.drag) {
      // nudge toward the risky choice until it is tried once
      var dxp = h.dx, ar = 0.5 + 0.5 * mSin(S.vt * 5);
      ctx.globalAlpha = 0.6 + 0.4 * ar;
      TA.text(ctx, 'Tap the gold ball', C(dxp, 70, W - 70), SPAWN_Y - 40, 14, COL.gold, 'center', '900');
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(dxp, SPAWN_Y - 20 + ar * 3); ctx.lineTo(dxp - 6, SPAWN_Y - 28 + ar * 3); ctx.lineTo(dxp + 6, SPAWN_Y - 28 + ar * 3); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'fly' && S.clockOn && S.clock <= 0 && !S.ended) {
      TA.text(ctx, 'BUZZER!', W / 2, 128, 24, COL.red, 'center', '900');
    }
  }

  function idle(g, dt) {
    if (!S) return;
    S.vt += dt; S.T += dt;
    runJob(S.job, 3);
    sceneStep(dt);
    S.appear = mMin(1, S.appear + dt / 0.35); S.pop = mMin(1, S.pop + dt / 0.3);
    netStep(dt);
  }

  TA.run({
    slug: 'hoop-arc', width: W, height: H, maxScale: 1.25,
    coach: false,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Seven stages to the rooftop title, then overtime. Fresh hoops every run.' },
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
      if (k === 'KeyX' || k === 'ShiftLeft' || k === 'ShiftRight') pickSpot(g, S.spot ? 0 : 1);
      if (k === 'Digit1') pickSpot(g, 0);
      if (k === 'Digit2') pickSpot(g, 1);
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
    window.__hoop.api = { findShot: findShot, arcOffset: arcOffset, candidates: candidates, simMake: simMake, makeHoop: makeHoop, hoopSeed: hoopSeed, hoopPos: hoopPos, verify: verify, stageOf: stageOf,
      STAGES: STAGES, STAGE_AT: STAGE_AT, CHAMP_K: CHAMP_K,
      SPAWN_Y: SPAWN_Y, VMIN: VMIN, VMAX: VMAX, DRAG_MIN: DRAG_MIN, DRAG_MAX: DRAG_MAX, ANG_MIN: ANG_MIN, ANG_MAX: ANG_MAX, STEP: STEP };
  }
})();
