/* Pin Curve — neon ten-pin bowling seen from behind the ball.
   Swipe up the lane to bowl; bend the swipe to spin the ball, and it hooks
   late, near the pins. Pins are simple rigid bodies on the lane plane, so a
   flying pin can take out its neighbours. Ten frames with real strike and
   spare scoring; Endless moves you to a harder lane each time you beat the
   lane's target. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2, HALF_PI = Math.PI / 2;
  var mAbs = Math.abs, mMin = Math.min, mMax = Math.max, mSqrt = Math.sqrt, mSin = Math.sin, mCos = Math.cos, mExp = Math.exp, mHypot = Math.hypot, mAtan2 = Math.atan2;
  var VIO = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166', INK = '#EAF0FF', DIM = '#8E9AC0';
  var LANE_COLS = [CYAN, VIO, PINK, GREEN, GOLD, BLUE];

  /* ---------- lane geometry (metres) ---------- */
  var LHW = 0.533, GUT = 0.235, KICK = LHW + GUT, Z0 = 15, DECK = Z0 + 1.0, PITZ = Z0 + 1.85;
  var BR = 0.109, PR = 0.06, PH = 0.38, MB = 7, MP = 1.5;
  var SPEED = 8.0, HOOK_A = 0.9, DT = 1 / 240;
  var JFALL = 1.0, E_BP = 0.55, E_PP = 0.72, E_KICK = 0.55;
  var AIM_MAX = 0.05, AIM_K = 0.06, SPIN_K = 0.18, MOVE_MAX = 0.4, PREVIEW_Z = 6.2;
  var PINS = (function () {
    var out = [], sp = 0.3048, rs = 0.2638;
    for (var r = 0; r < 4; r++) for (var i = 0; i <= r; i++) out.push([(i - r / 2) * sp, Z0 + r * rs]);
    return out; /* index 0..9 = pins 1..10 */
  })();
  var ALL = [true, true, true, true, true, true, true, true, true, true];
  var NEIGH = PINS.map(function (a, i) {
    return PINS.map(function (b, j) { return j !== i && mHypot(a[0] - b[0], a[1] - b[1]) < 0.31 ? j : -1; }).filter(function (j) { return j >= 0; });
  });
  /* splits offered as a bonus ball after each lane (pin numbers); every one is
     checked solvable in testing (see the fairness script) */
  var SPLITS = [[2, 7], [3, 10], [4, 7], [6, 10], [5, 7], [5, 10], [2, 10], [3, 7], [4, 9], [6, 8], [1, 7, 10], [2, 4, 6], [3, 4, 6], [4, 10], [6, 7, 10], [4, 7, 10]];

  /* ---------- physics: pure, deterministic, shared by the game and the tests ---------- */
  function hookF(z) { return z < 4 ? 0 : z < 9 ? (z - 4) / 5 : 1; }
  function patchMul(lane, x, z) {
    var m = 1, o, dx, dz;
    for (var i = 0; i < lane.patches.length; i++) {
      o = lane.patches[i]; dx = (x - o.x) / o.rx; dz = (z - o.z) / o.rz;
      if (dx * dx + dz * dz < 1) m *= o.dry ? 1.9 : 0.06;
    }
    return m;
  }
  function bumperX(b, t) { return b.cx + b.amp * mSin(b.w * t + b.ph); }
  function bumperV(b, t) { return b.amp * b.w * mCos(b.w * t + b.ph); }

  function newPins(mask) {
    var out = [];
    for (var i = 0; i < 10; i++) out.push({ i: i, x: PINS[i][0], z: PINS[i][1], st: mask[i] ? 0 : 3, vx: 0, vz: 0, yaw: 0, w: 0, tilt: 0, py: 0, pvy: 0, wob: 0, wobT: 0, wacc: 0, wdx: 0, wdz: 1, late: -1, drop: 0 });
    return out;
  }
  /* st: 0 standing, 1 knocked (moving or lying), 2 fell in the pit, 3 not on the deck for this ball */
  function makeSim(lane, mask, P, t0) {
    return {
      lane: lane, t0: t0 || 0, t: 0, acc: 0, done: false, hitT: -1, endT: -1,
      ball: { x: P.x, z: 0, vx: SPEED * mSin(P.ang), vz: SPEED * mCos(P.ang), spin: P.spin, gut: 0, pit: false, roll: 0, trail: [] },
      pins: newPins(mask), mask0: mask.slice(), events: [], bumped: 0, gutter: false
    };
  }
  var CA = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], CB = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  function circles(p, out) {
    if (p.st === 0) { out[0][0] = p.x; out[0][1] = p.z; out[0][2] = PR; return 1; }
    var s = mSin(p.tilt) * 0.13, dx = mSin(p.yaw), dz = mCos(p.yaw);
    out[0][0] = p.x - dx * s; out[0][1] = p.z - dz * s; out[0][2] = 0.056;
    out[1][0] = p.x; out[1][1] = p.z; out[1][2] = 0.058;
    out[2][0] = p.x + dx * s; out[2][1] = p.z + dz * s; out[2][2] = 0.045;
    return 3;
  }
  function pinI(p) { var s = mSin(p.tilt); return 0.003 + 0.016 * s * s; }
  function knock(s, p, nx, nz, J) {
    p.st = 1; p.vx = nx * J / MP; p.vz = nz * J / MP;
    p.yaw = mAtan2(nx, nz); p.tilt = mMax(p.tilt, 0.05); p.pvy = mMin(1.8, J * 0.09);
    s.events.push({ k: 'down', x: p.x, z: p.z, J: J, i: p.i });
  }
  /* impulse between a body A (ball when pa is null) and pin B; contact point c, normal n from A to B */
  function resolve(s, A, pa, B, cx, cz, nx, nz, e, isBall) {
    var raX = 0, raZ = 0, invA, vaX, vaZ, Ia = 1;
    if (pa) {
      raX = cx - pa.x; raZ = cz - pa.z; Ia = pinI(pa);
      var ca = raX * nz - raZ * nx;
      invA = (pa.st === 0 ? 1 / MP : 1 / MP + ca * ca / Ia);
      vaX = pa.vx - pa.w * raZ; vaZ = pa.vz + pa.w * raX;
    } else { invA = 1 / MB; vaX = A.vx; vaZ = A.vz; }
    var rbX = cx - B.x, rbZ = cz - B.z, Ib = pinI(B), cb = rbX * nz - rbZ * nx;
    var invB = B.st === 0 ? 1 / MP : 1 / MP + cb * cb / Ib;
    var vbX = B.vx - B.w * rbZ, vbZ = B.vz + B.w * rbX;
    var vrel = (vbX - vaX) * nx + (vbZ - vaZ) * nz;
    if (vrel >= 0) return 0;
    var J = -(1 + e) * vrel / (invA + invB);
    /* A side */
    if (pa) {
      if (pa.st === 0) applyStanding(s, pa, -nx, -nz, J);
      else { pa.vx -= nx * J / MP; pa.vz -= nz * J / MP; pa.w -= (raX * nz - raZ * nx) * J / Ia; }
    } else { A.vx -= nx * J / MB; A.vz -= nz * J / MB; }
    /* B side */
    if (B.st === 0) applyStanding(s, B, nx, nz, J);
    else { B.vx += nx * J / MP; B.vz += nz * J / MP; B.w += cb * J / Ib; }
    s.events.push({ k: isBall ? 'bp' : 'pp', x: cx, z: cz, J: J });
    return J;
  }
  function applyStanding(s, p, nx, nz, J) {
    if (J >= JFALL) { knock(s, p, nx, nz, J); return; }
    p.wacc += J; p.wob = mMin(0.32, p.wob + J * 0.22); p.wobT = 0;
    p.wdx = p.wdx * 0.5 + nx; p.wdz = p.wdz * 0.5 + nz;
    if (p.wacc >= JFALL && p.late < 0) p.late = 0.32;
    s.events.push({ k: 'wob', x: p.x, z: p.z, J: J });
  }
  function separate(A, pa, B, nx, nz, pen) {
    var mA = pa ? (pa.st === 0 ? 0 : 1 / MP) : 1 / MB, mBi = B.st === 0 ? 0 : 1 / MP, tot = mA + mBi;
    if (tot <= 0) return;
    var o = pa || A;
    o.x -= nx * pen * mA / tot; o.z -= nz * pen * mA / tot;
    B.x += nx * pen * mBi / tot; B.z += nz * pen * mBi / tot;
  }

  function simStep(s) {
    var b = s.ball, L = s.lane, T = s.t0 + s.t, i, j, k, p, q, n, m, dx, dz, d, rr;
    s.t += DT;
    if (!b.pit) {
      if (!b.gut) b.vx += b.spin * HOOK_A * hookF(b.z) * patchMul(L, b.x, b.z) * DT;
      b.x += b.vx * DT; b.z += b.vz * DT; b.roll += mHypot(b.vx, b.vz) * DT / BR;
      if (!b.gut && mAbs(b.x) > LHW && b.z < DECK) {
        b.gut = b.x > 0 ? 1 : -1; b.vx = 0; s.gutter = s.hitT < 0;
        s.events.push({ k: 'gut', x: b.x, z: b.z });
      }
      if (b.gut) b.x += (b.gut * (LHW + GUT * 0.5) - b.x) * mMin(1, 10 * DT);
      else {
        for (i = 0; i < L.bumpers.length; i++) {
          var bm = L.bumpers[i], bx = bumperX(bm, T), bv = bumperV(bm, T);
          dx = b.x - bx; dz = b.z - bm.z; d = mHypot(dx, dz);
          if (d < BR + bm.r && d > 1e-6) {
            var nx = dx / d, nz = dz / d, rel = (b.vx - bv) * nx + b.vz * nz;
            b.x = bx + nx * (BR + bm.r); b.z = bm.z + nz * (BR + bm.r);
            if (rel < 0) {
              b.vx -= 1.35 * rel * nx; b.vz -= 1.35 * rel * nz;
              if (b.vz < 5.5) b.vz = 5.5;
              b.vx = C(b.vx, -0.4, 0.4);
              b.spin *= 0.5; s.bumped++;
              s.events.push({ k: 'bump', x: b.x, z: b.z, J: -rel });
            }
          }
        }
        for (i = 0; i < 10; i++) {
          p = s.pins[i];
          if (p.st > 1) continue;
          n = circles(p, CB);
          for (k = 0; k < n; k++) {
            dx = CB[k][0] - b.x; dz = CB[k][1] - b.z; d = mHypot(dx, dz); rr = BR + CB[k][2];
            if (d < rr && d > 1e-6) {
              var ux = dx / d, uz = dz / d;
              if (s.hitT < 0) { s.hitT = s.t; s.events.push({ k: 'first', x: p.x, z: p.z }); }
              resolve(s, b, null, p, CB[k][0] - ux * CB[k][2], CB[k][1] - uz * CB[k][2], ux, uz, E_BP, true);
              separate(b, null, p, ux, uz, rr - d);
              if (p.st === 0) { b.x -= ux * (rr - d); b.z -= uz * (rr - d); }
              break;
            }
          }
        }
      }
      if (b.z > DECK + 0.3) b.pit = true;
    }
    /* knocked pins */
    for (i = 0; i < 10; i++) {
      p = s.pins[i];
      if (p.st === 0) {
        if (p.wob > 0) { p.wobT += DT; p.wob *= mExp(-2.2 * DT); if (p.wob < 0.004) p.wob = 0; }
        if (p.late > 0) { p.late -= DT; if (p.late <= 0) { var wl = mHypot(p.wdx, p.wdz) || 1; knock(s, p, p.wdx / wl, p.wdz / wl, 0.9); } }
        continue;
      }
      if (p.st !== 1) continue;
      if (p.tilt < HALF_PI) p.tilt = mMin(HALF_PI, p.tilt + DT * 6.5);
      p.py += p.pvy * DT; p.pvy -= 9.8 * DT;
      if (p.py < 0) { p.py = 0; p.pvy = p.pvy < -0.6 ? -p.pvy * 0.3 : 0; }
      var sp = mHypot(p.vx, p.vz);
      if (sp > 0) { var dec = (0.9 + sp * 1.1) * DT, kk = mMax(0, sp - dec) / sp; p.vx *= kk; p.vz *= kk; }
      p.w *= mExp(-2.4 * DT);
      p.x += p.vx * DT; p.z += p.vz * DT; p.yaw -= p.w * DT;
      if (mAbs(p.x) > KICK - 0.05 && p.z > Z0 - 0.6) {
        var sg = p.x > 0 ? 1 : -1; p.x = sg * (KICK - 0.05);
        if (p.vx * sg > 0) { p.vx = -p.vx * E_KICK; s.events.push({ k: 'kick', x: p.x, z: p.z, J: mAbs(p.vx) }); }
      }
      if (p.z > DECK + 0.08) { p.st = 2; p.vx = p.vz = 0; }
    }
    /* pins knock pins */
    for (i = 0; i < 10; i++) {
      p = s.pins[i];
      if (p.st > 1) continue;
      for (j = i + 1; j < 10; j++) {
        q = s.pins[j];
        if (q.st > 1 || (p.st === 0 && q.st === 0)) continue;
        if (mAbs(p.x - q.x) > 0.45 || mAbs(p.z - q.z) > 0.45) continue;
        var na = circles(p, CA), nb = circles(q, CB), hit = false;
        for (k = 0; k < na && !hit; k++) for (m = 0; m < nb && !hit; m++) {
          dx = CB[m][0] - CA[k][0]; dz = CB[m][1] - CA[k][1]; d = mHypot(dx, dz); rr = CA[k][2] + CB[m][2];
          if (d < rr && d > 1e-6) {
            var vx2 = dx / d, vz2 = dz / d;
            resolve(s, null, p, q, CA[k][0] + vx2 * CA[k][2], CA[k][1] + vz2 * CA[k][2], vx2, vz2, E_PP, false);
            separate(null, p, q, vx2, vz2, rr - d);
            hit = true;
          }
        }
      }
    }
    /* finished? */
    var moving = false;
    for (i = 0; i < 10; i++) {
      p = s.pins[i];
      if (p.st === 1 && (mHypot(p.vx, p.vz) > 0.05 || p.tilt < HALF_PI || p.py > 0)) moving = true;
      if (p.st === 0 && (p.late > 0 || p.wob > 0.03)) moving = true;
    }
    var ballGone = b.pit || b.z > DECK;
    if (ballGone && s.endT < 0) s.endT = s.t;
    if (ballGone && ((!moving && s.t - s.endT > 0.45) || s.t - s.endT > 3.2)) s.done = true;
    if (s.t > 9) s.done = true;
  }
  function downCount(s) {
    var n = 0;
    for (var i = 0; i < 10; i++) if (s.mask0[i] && s.pins[i].st !== 0) n++;
    return n;
  }
  function standingMask(s) { return s.pins.map(function (p) { return p.st === 0; }); }
  /* full result of one ball, for the tests and the bot */
  function simulate(lane, mask, P, t0) {
    var s = makeSim(lane, mask, P, t0);
    while (!s.done) { simStep(s); s.events.length = 0; }
    return { down: downCount(s), mask: standingMask(s), gutter: s.gutter, bumped: s.bumped };
  }
  function isSplit(mask) {
    if (mask[0]) return false;
    var seen = [], comps = 0, cnt = 0;
    for (var i = 0; i < 10; i++) {
      if (!mask[i] || seen[i]) continue;
      comps++; var st = [i]; seen[i] = true;
      while (st.length) { var a = st.pop(); cnt++; NEIGH[a].forEach(function (j) { if (mask[j] && !seen[j]) { seen[j] = true; st.push(j); } }); }
    }
    return comps >= 2;
  }

  /* ---------- lanes ---------- */
  function emptyLane() { return { n: 1, patches: [], bumpers: [], col: 0 }; }
  function makeLane(n, r, daily) {
    var lane = { n: n, patches: [], bumpers: [], col: (n - 1) % LANE_COLS.length };
    var oils = 0, drys = 0, bumps = 0;
    if (daily) { oils = 1; drys = 1; bumps = 1; }
    else if (n === 2) oils = 2;
    else if (n === 3) { oils = 1; bumps = 1; }
    else if (n === 4) { oils = 1; drys = 1; bumps = 1; }
    else if (n === 5) { oils = 2; bumps = 2; }
    else if (n >= 6) { oils = n >= 8 ? 2 : 1; drys = 1; bumps = n >= 9 ? 3 : 2; }
    var zs = [];
    function freeZ(lo, hi, gap) {
      for (var t = 0; t < 30; t++) {
        var z = r.range(lo, hi);
        if (zs.every(function (q) { return mAbs(q - z) > gap; })) { zs.push(z); return z; }
      }
      var z2 = lo + (hi - lo) * (zs.length % 3) / 2; zs.push(z2); return z2;
    }
    for (var i = 0; i < oils + drys; i++) {
      lane.patches.push({ x: r.range(-0.3, 0.3), z: r.range(6.5, 12.6), rx: r.range(0.16, 0.26), rz: r.range(0.9, 1.6), dry: i >= oils, ph: r() * TAU });
    }
    for (var b = 0; b < bumps; b++) {
      var w = mMin(2.3, 1.0 + 0.14 * n + r() * 0.3);
      lane.bumpers.push({ z: freeZ(7.2, 11.8, 1.5), cx: r.range(-0.1, 0.1), amp: r.range(0.24, 0.4), w: w, ph: r() * TAU, r: 0.06 });
    }
    return lane;
  }
  function laneTarget(n) { return n <= 10 ? [0, 60, 85, 100, 115, 125, 135, 145, 155, 160, 165][n] : mMin(220, 165 + (n - 10) * 5); }
  var HAZ_TEXT = {
    1: ['Plain lane', 'No tricks. Hit the pocket just beside the head pin.'],
    2: ['Oil patches', 'The ball will not hook while it crosses a shiny patch.'],
    3: ['Moving bumper', 'A post slides across the lane. Time your ball past it.'],
    4: ['Dry boards', 'Green patches grip hard and make the ball hook more.'],
    5: ['Twin bumpers', 'Two posts now, and more oil on the back end.']
  };

  /* ---------- scoring ---------- */
  function frameTotals(fr) {
    var flat = [], idx = [], out = [], run = 0, f, r, i;
    for (f = 0; f < fr.length; f++) { idx.push(flat.length); for (i = 0; i < fr[f].length; i++) flat.push(fr[f][i]); }
    for (f = 0; f < fr.length && f < 10; f++) {
      r = fr[f]; i = idx[f];
      if (f < 9) {
        if (r[0] === 10) { if (flat.length < i + 3) break; run += 10 + flat[i + 1] + flat[i + 2]; }
        else if (r.length === 2) { if (r[0] + r[1] === 10) { if (flat.length < i + 3) break; run += 10 + flat[i + 2]; } else run += r[0] + r[1]; }
        else break;
      } else {
        if (r.length === 3 || (r.length === 2 && r[0] + r[1] < 10)) run += r.reduce(function (a, c) { return a + c; }, 0);
        else break;
      }
      out.push(run);
    }
    return out;
  }
  function gameComplete(fr) {
    if (fr.length < 10) return false;
    var r = fr[9];
    return r.length === 3 || (r.length === 2 && r[0] + r[1] < 10);
  }
  /* the best final score still possible from here (every remaining ball a strike) */
  function maxPossible(fr) {
    var c = fr.map(function (r) { return r.slice(); });
    for (var f = 0; f < 10; f++) {
      if (!c[f]) c[f] = [];
      var r = c[f];
      if (f < 9) {
        if (!r.length) r.push(10);
        else if (r.length === 1 && r[0] < 10) r.push(10 - r[0]);
      } else {
        while (!(r.length === 3 || (r.length === 2 && r[0] + r[1] < 10))) {
          if (!r.length) r.push(10);
          else if (r.length === 1) r.push(r[0] === 10 ? 10 : 10 - r[0]);
          else r.push(r[0] === 10 && r[1] < 10 ? 10 - r[1] : 10);
        }
      }
    }
    return frameTotals(c)[9];
  }
  function marks(fr, f) {
    var r = fr[f] || [], out = ['', '', ''];
    if (f < 9) {
      if (r[0] === 10) { out[1] = 'X'; return out; }
      if (r.length) out[0] = r[0] === 0 ? '-' : String(r[0]);
      if (r.length > 1) out[1] = r[0] + r[1] === 10 ? '/' : r[1] === 0 ? '-' : String(r[1]);
      return out;
    }
    var fresh = true, prev = 0;
    for (var i = 0; i < r.length; i++) {
      var v = r[i];
      if (fresh) { out[i] = v === 10 ? 'X' : v === 0 ? '-' : String(v); fresh = v === 10; prev = v; }
      else { out[i] = prev + v === 10 ? '/' : v === 0 ? '-' : String(v); fresh = true; prev = 0; }
    }
    return out;
  }

  /* ---------- camera + projection ---------- */
  var HZ = 182, F0 = 816;
  var cam = { x: 0, y: 1, z: -2, f: F0 };
  function depth(z) { return z - cam.z; }
  var PX = 0, PY = 0, PS = 0;
  function proj(x, y, z) {
    var d = z - cam.z;
    if (d < 0.15) d = 0.15;
    PS = cam.f / d; PX = W / 2 + (x - cam.x) * PS; PY = HZ + (cam.y - y) * PS;
  }

  /* ---------- sound ---------- */
  var SND = {
    roll: function (v) { TA.tone({ noise: true, f: 260, f2: 160, d: 0.16, v: v }); },
    release: function () { TA.tone({ noise: true, f: 500, f2: 2200, d: 0.18, v: 0.1, hp: true }); TA.tone({ f: 110, f2: 70, d: 0.2, type: 'sine', v: 0.2 }); },
    crash: function (J) {
      var v = C(J / 14, 0.12, 0.42);
      TA.tone({ noise: true, f: 4200, f2: 500, d: 0.45, v: v });
      TA.tone({ f: 150, f2: 50, d: 0.3, type: 'sine', v: v });
      TA.tone({ f: 980, f2: 620, d: 0.08, type: 'square', v: v * 0.35 });
    },
    clack: function (J, k) { var f = 760 + (k * 137) % 620; TA.tone({ f: f, f2: f * 0.7, d: 0.045, type: 'square', v: C(J / 8, 0.03, 0.11) }); TA.tone({ noise: true, f: 3400, f2: 1500, d: 0.04, v: C(J / 10, 0.02, 0.09), hp: true }); },
    wob: function () { TA.tone({ f: 520, f2: 470, d: 0.09, type: 'triangle', v: 0.06 }); },
    bump: function () { TA.tone({ f: 260, f2: 780, d: 0.16, type: 'triangle', v: 0.2 }); TA.tone({ f: 130, d: 0.1, type: 'square', v: 0.08 }); },
    gutter: function () { TA.tone({ f: 150, f2: 70, d: 0.4, type: 'sawtooth', v: 0.1 }); TA.tone({ noise: true, f: 400, f2: 150, d: 0.5, v: 0.12 }); },
    strike: function (n) {
      TA.tone({ noise: true, f: 2400, f2: 80, d: 0.7, v: 0.3 });
      TA.tone({ f: 70, f2: 35, d: 0.6, type: 'sine', v: 0.45 });
      var base = 392 * Math.pow(2, mMin(5, n) / 12);
      [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, base), d: 0.2, type: i % 2 ? 'triangle' : 'square', v: 0.1, at: 0.08 + i * 0.065 }); });
      TA.tone({ f: TA.note(12, base), d: 0.6, type: 'triangle', v: 0.14, at: 0.5 });
      TA.tone({ f: TA.note(9, base), d: 0.6, type: 'triangle', v: 0.1, at: 0.5 });
    },
    spare: function () { [4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 440), d: 0.16, type: 'triangle', v: 0.13, at: i * 0.07 }); }); },
    count: function (n) { TA.tone({ f: TA.note(mMin(13, n), 330), d: 0.12, type: 'triangle', v: 0.12 }); },
    sweep: function () { TA.tone({ noise: true, f: 300, f2: 900, d: 0.3, v: 0.08 }); },
    rack: function (i) { TA.tone({ f: 1500 + i * 40, f2: 1100, d: 0.03, type: 'square', v: 0.04, at: i * 0.03 }); },
    rewind: function () { TA.tone({ noise: true, f: 2400, f2: 500, d: 0.28, v: 0.07, hp: true }); },
    lane: function () { [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 262), d: 0.22, type: 'square', v: 0.09, at: i * 0.1 }); }); },
    fail: function () { TA.tone({ f: 220, f2: 110, d: 0.6, type: 'sawtooth', v: 0.12 }); }
  };

  /* ---------- run state ---------- */
  var S;
  var STREAK = ['', 'STRIKE!', 'DOUBLE!', 'TURKEY!', 'FOUR-BAGGER!', 'FIVE-BAGGER!', 'SIX-PACK!', 'SEVEN-BAGGER!', 'EIGHT-BAGGER!', 'NINE IN A ROW!', 'TEN IN A ROW!', 'ELEVEN!', 'PERFECT GAME!'];

  function newRun(g) {
    S = {
      laneNo: 1, lane: null, target: 60, bank: 0, frames: [[]], mask: ALL.slice(), freshRack: true,
      phase: 'intro', phaseT: 0, sim: null, pins: newPins(ALL), clock: 0,
      ballX: 0.12, ang: -0.004, spin: -0.55, drag: null, kbUsed: false, throws: 0,
      streak: 0, strikes: 0, spares: 0, gutters: 0, games: [], bestGame: 0, splitsMade: 0, bonusPins: 0,
      banner: null, rollSnd: 0, clackN: 0, clackT: 0, slowT: 0, flashLanes: 0, punch: 0, bonus: null,
      lastDown: 0, outOfReach: false, endMsg: '', rack: 0, introCam: 1, hint: 1, shakeHit: 0,
      sparkT: 0
    };
    startLane(g, 1);
  }
  function startLane(g, n) {
    S.laneNo = n;
    S.lane = g.mode === 'daily' ? makeLane(4, g.rng, true) : (n === 1 ? emptyLane() : makeLane(n, g.rng, false));
    S.target = g.mode === 'daily' ? 0 : laneTarget(n);
    S.frames = [[]]; S.mask = ALL.slice(); S.pins = newPins(ALL); S.freshRack = true;
    S.phase = 'intro'; S.phaseT = 0; S.introCam = 1; S.bonus = null;
    g.stat('lane', g.mode === 'daily' ? 'Today' : n);
    g.stat('need', S.target || '—');
    paintScore(g);
  }
  function curGameScore() { var t = frameTotals(S.frames); return t.length ? t[t.length - 1] : 0; }
  function paintScore(g) { g.setScore(S.bank + curGameScore() + S.bonusPins); }

  /* ---------- throwing ---------- */
  function bowl(g) {
    if (S.phase !== 'aim') return;
    S.sim = makeSim(S.lane, S.mask, { x: S.ballX, ang: S.ang, spin: S.spin }, S.clock);
    S.pins = S.sim.pins;
    S.phase = 'roll'; S.phaseT = 0; S.throws++; S.hint = 0;
    S.clackN = 0; S.rollSnd = 0; S.slowT = 0;
    SND.release(); g.buzz(10);
    proj(S.ballX, 0, 0.2);
    g.fx.spray(PX, PY, LANE_COLS[S.lane.col], 10, -HALF_PI, 0.8, 160, 0);
  }

  function afterBall(g) {
    var s = S.sim, down = downCount(s), b = S.bonus;
    var newMask = standingMask(s);
    S.lastDown = down;
    if (b) { finishBonus(g, down, newMask); return; }
    var fr = S.frames, f = fr.length - 1, cur = fr[f];
    var first = S.freshRack;
    cur.push(down);
    var label = null, col = INK, big = false, standing = newMask.filter(Boolean).length;
    if (first && down === 10) {
      S.streak++; S.strikes++;
      label = STREAK[mMin(STREAK.length - 1, S.streak)]; col = GOLD; big = true;
      if (S.streak >= 12) label = 'PERFECT GAME!';
      strikeFx(g);
    } else if (!first && standing === 0) {
      S.streak = 0; S.spares++;
      label = 'SPARE!'; col = CYAN; big = true; spareFx(g);
    } else {
      S.streak = first ? 0 : S.streak;
      if (s.gutter && down === 0) { label = 'GUTTER'; col = DIM; S.gutters++; }
      else if (first && isSplit(newMask)) { label = 'SPLIT  ' + down; col = PINK; }
      else if (down === 0) { label = 'MISS'; col = DIM; g.sfx('miss'); }
      else { label = String(down); col = INK; SND.count(down); }
    }
    /* next rack */
    var tenth = f === 9, fresh = false, frameDone = false;
    if (!tenth) {
      if (cur[0] === 10 || cur.length === 2) frameDone = true;
    } else {
      if (cur.length === 1) fresh = cur[0] === 10;
      else if (cur.length === 2) fresh = cur[0] === 10 ? cur[1] === 10 : cur[0] + cur[1] === 10;
      frameDone = gameComplete(fr);
    }
    if (!tenth && frameDone) { fr.push([]); fresh = true; }
    S.freshRack = fresh;
    S.nextMask = fresh ? ALL.slice() : newMask;
    S.gameDone = gameComplete(fr);
    paintScore(g);
    if (!S.gameDone && g.mode !== 'daily' && maxPossible(fr) < S.target) { S.outOfReach = true; }
    S.banner = { text: label, col: col, t: 0, big: big, sub: subText() };
    S.phase = 'result'; S.phaseT = 0;
  }
  function subText() {
    if (S.target && !S.gameDone) {
      var mp = maxPossible(S.frames);
      if (mp < S.target) return 'Target ' + S.target + ' is out of reach';
    }
    return '';
  }
  function strikeFx(g) {
    proj(0, 0.2, Z0 + 0.35);
    var x = PX, y = PY;
    g.fx.flash(GOLD, 0.45); g.fx.shake(14, 0.5); g.fx.hitstop(0.07);
    g.fx.burst(x, y, GOLD, 40, 420, 4, 0.9); g.fx.burst(x, y, PINK, 26, 330, 3.2, 0.8); g.fx.burst(x, y, CYAN, 26, 380, 3, 0.8);
    g.fx.ring(x, y, GOLD, 170, 0.5); g.fx.ring(x, y, '#ffffff', 110, 0.35);
    g.fx.spray(0, H * 0.55, LANE_COLS[(S.lane.col + 1) % 6], 30, -1.0, 0.7, 520, 380);
    g.fx.spray(W, H * 0.55, LANE_COLS[(S.lane.col + 2) % 6], 30, -2.14, 0.7, 520, 380);
    S.flashLanes = 1.4; S.punch = 1;
    SND.strike(S.streak); g.buzz([30, 40, 60]);
  }
  function spareFx(g) {
    proj(0, 0.2, Z0 + 0.35);
    g.fx.flash(CYAN, 0.25); g.fx.shake(7, 0.3);
    g.fx.burst(PX, PY, CYAN, 26, 300, 3.2, 0.7); g.fx.ring(PX, PY, CYAN, 120, 0.4);
    S.flashLanes = 0.8;
    SND.spare(); g.buzz(25);
  }

  function toSweep(g) {
    S.phase = 'sweep'; S.phaseT = 0; SND.sweep();
  }
  function afterSweep(g) {
    S.mask = S.nextMask || ALL.slice();
    S.pins = newPins(S.mask);
    if (S.freshRack) { S.pins.forEach(function (p, i) { p.drop = 0.5 + i * 0.03; }); for (var i = 0; i < 10; i += 2) SND.rack(i / 2); }
    S.sim = null;
    if (S.gameDone) { endGame(g); return; }
    if (S.outOfReach) { failRun(g); return; }
    S.phase = 'reset'; S.phaseT = 0; SND.rewind();
  }
  function endGame(g) {
    var score = curGameScore();
    S.games.push(score); S.bestGame = mMax(S.bestGame, score);
    if (g.mode === 'daily' || score >= S.target) {
      S.phase = 'laneDone'; S.phaseT = 0;
      SND.lane(); g.fx.flash(GREEN, 0.2);
      S.banner = null;
    } else failRun(g);
  }
  function failRun(g) {
    var score = curGameScore();
    S.phase = 'over'; S.phaseT = 0; SND.fail();
    S.endMsg = 'Lane ' + S.laneNo + ' needed ' + S.target + '. ' + (S.outOfReach ? 'Your best possible was ' + maxPossible(S.frames) + '.' : 'You bowled ' + score + '.');
    finish(g, 'Lane closed');
  }
  function finish(g, title) {
    g.over({
      title: title, message: S.endMsg,
      stats: [[g.mode === 'daily' ? 'Game' : 'Lanes passed', g.mode === 'daily' ? (S.games[0] || 0) : mMax(0, S.laneNo - 1)], ['Strikes', S.strikes], ['Spares', S.spares], ['Best game', S.bestGame]],
      delay: 1100
    });
  }
  function startBonus(g) {
    var r = g.rng, pick = SPLITS[Math.floor(r() * SPLITS.length)];
    var mask = ALL.map(function (_, i) { return pick.indexOf(i + 1) >= 0; });
    S.bonus = { pins: pick, mask: mask, worth: 20 + 10 * S.laneNo, lane: S.lane };
    S.lane = emptyLane(); S.lane.col = (S.laneNo + 2) % 6; S.lane.n = S.laneNo;
    S.mask = mask; S.pins = newPins(mask); S.pins.forEach(function (p, i) { p.drop = 0.4 + i * 0.03; });
    S.freshRack = true;
    S.phase = 'bonusIntro'; S.phaseT = 0; S.banner = null;
    g.sfx('power');
  }
  function finishBonus(g, down, newMask) {
    var b = S.bonus, clear = newMask.every(function (v) { return !v; });
    var pts = down * 5 + (clear ? b.worth : 0);
    S.bonusPins += pts;
    if (clear) { S.splitsMade++; strikeFx(g); S.banner = { text: 'SPLIT CONVERTED!', col: GOLD, t: 0, big: true, sub: '+' + pts + ' bonus' }; }
    else { S.banner = { text: down ? '+' + pts : 'NO BONUS', col: down ? CYAN : DIM, t: 0, big: false, sub: down ? down + ' of ' + b.pins.length + ' pins' : '' }; if (down) SND.count(down); else g.sfx('miss'); }
    paintScore(g);
    S.phase = 'bonusResult'; S.phaseT = 0;
  }
  function nextAfterBonus(g) {
    S.bank += curGameScore() + S.bonusPins; S.bonusPins = 0;
    if (g.mode === 'daily') {
      S.phase = 'over';
      S.endMsg = 'Everyone gets this same lane today. Come back tomorrow for a new one.';
      g.setScore(S.bank);
      finish(g, "Today's run");
      return;
    }
    startLane(g, S.laneNo + 1);
    g.setScore(S.bank);
  }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    S.clock += dt; S.phaseT += dt;
    if (S.banner) S.banner.t += raw;
    if (S.flashLanes > 0) S.flashLanes -= raw;
    if (S.punch > 0) S.punch = mMax(0, S.punch - raw * 1.8);
    cam.f = F0 * (1 + 0.06 * TA.ease(S.punch) * mSin(S.punch * Math.PI));
    S.pins.forEach(function (p) { if (p.drop > 0) p.drop = mMax(0, p.drop - dt * 1.6); });
    if (S.slowT > 0) { S.slowT -= raw; g.timeScale = S.slowT > 0 ? 0.32 : 1; }
    var ph = S.phase;
    /* the kit's coach tip sits low on the lane during the intro card; once the
       ball is up the lane's own hints take over, so let the tip go */
    if (ph !== 'intro' && g.coachUp && g.endCoach) g.endCoach();
    if (ph === 'intro' || ph === 'bonusIntro') {
      var dur = ph === 'intro' ? 2.6 : 2.0;
      var k = TA.ease(C(S.phaseT / (dur * 0.85), 0, 1));
      camTo(TA.lerp(Z0 - 5.5, -2, k), TA.lerp(0.75, 1, k), 0, 1);
      if (S.phaseT > dur) { S.phase = 'aim'; S.phaseT = 0; }
    } else if (ph === 'aim') {
      camTo(-2, 1, 0, dt * 6);
      if (S.hint > 0) S.hint = mMax(0, S.hint - raw);
      keyAim(g, dt);
    } else if (ph === 'roll') {
      var s = S.sim;
      s.acc += dt;
      var guard = 0;
      while (s.acc >= DT && !s.done && guard++ < 40) { simStep(s); s.acc -= DT; trail(s); }
      events(g, s);
      var b = s.ball;
      var tz = C(b.z - 2.2, -2, Z0 - 4.6), deckK = C((b.z - (Z0 - 7)) / 5, 0, 1);
      cam.z = mMax(cam.z, tz); cam.y = TA.lerp(1, 0.82, C(b.z / Z0, 0, 1));
      cam.x = TA.lerp(C(b.x * 0.45, -0.25, 0.25), 0, deckK);
      S.rollSnd -= raw;
      if (!b.pit && b.z < DECK && S.rollSnd <= 0) { S.rollSnd = 0.11; SND.roll(b.gut ? 0.04 : 0.025 + 0.04 * C(b.z / Z0, 0, 1)); }
      if (!b.gut && !b.pit) {
        var pm = patchMul(S.lane, b.x, b.z);
        if (pm !== 1) { S.sparkT -= raw; if (S.sparkT <= 0) { S.sparkT = 0.04; proj(b.x, 0.01, b.z); g.fx.burst(PX, PY, pm > 1 ? GREEN : '#c9d6ff', 2, 60, 1.8, 0.35); } }
      }
      if (s.done) { g.timeScale = 1; S.slowT = 0; afterBall(g); }
    } else if (ph === 'result' || ph === 'bonusResult') {
      var wait = S.banner && S.banner.big ? 1.7 : 1.1;
      if (S.phaseT > wait) { if (ph === 'result') toSweep(g); else nextAfterBonus(g); }
    } else if (ph === 'sweep') {
      if (S.phaseT > 0.55) afterSweep(g);
    } else if (ph === 'reset') {
      var kk = TA.ease(C(S.phaseT / 0.5, 0, 1));
      camTo(TA.lerp(cam.z, -2, kk), TA.lerp(cam.y, 1, kk), 0, 1);
      if (S.phaseT > 0.5) { S.phase = 'aim'; S.phaseT = 0; S.banner = null; }
    } else if (ph === 'laneDone') {
      if (S.phaseT > 2.4) startBonus(g);
    }
  }
  function camTo(z, y, x, k) { k = C(k, 0, 1); cam.z += (z - cam.z) * k; cam.y += (y - cam.y) * k; cam.x += (x - cam.x) * k; }
  function trail(s) {
    var b = s.ball;
    if (b.pit) return;
    var tr = b.trail;
    if (!tr.length || b.z - tr[tr.length - 1][1] > 0.25) { tr.push([b.x, b.z]); if (tr.length > 70) tr.shift(); }
  }
  function events(g, s) {
    var ev = s.events, i, e;
    S.clackT -= 1 / 60;
    for (i = 0; i < ev.length; i++) {
      e = ev[i];
      if (e.k === 'first') {
        var stand = s.mask0.filter(Boolean).length;
        if (stand >= 6) { S.slowT = 0.5; g.timeScale = 0.32; }
        proj(e.x, 0.2, e.z);
        g.fx.hitstop(0.045); g.fx.shake(9, 0.3);
        g.fx.burst(PX, PY, '#ffffff', 18, 300, 3, 0.5);
        SND.crash(12); g.buzz(18);
      } else if (e.k === 'pp' || e.k === 'bp') {
        if (e.J > 0.8 && S.clackN < 18 && S.clackT <= 0) { S.clackN++; S.clackT = 0.025; SND.clack(e.J, S.clackN); }
        if (e.J > 2.5) { proj(e.x, 0.15, e.z); g.fx.burst(PX, PY, e.k === 'bp' ? VIO : INK, 4, 160, 2, 0.35); }
      } else if (e.k === 'down') {
        proj(e.x, 0.25, e.z);
        g.fx.burst(PX, PY, LANE_COLS[(e.i + S.lane.col) % 6], 6, 180, 2.4, 0.5);
      } else if (e.k === 'wob') {
        if (e.J > 0.3) SND.wob();
      } else if (e.k === 'bump') {
        proj(e.x, 0.12, e.z);
        g.fx.burst(PX, PY, PINK, 16, 260, 3, 0.45); g.fx.ring(PX, PY, PINK, 40, 0.3); g.fx.shake(6, 0.2);
        SND.bump(); g.buzz(14);
        g.fx.text(PX, PY - 30, 'BUMP', PINK, 16);
      } else if (e.k === 'gut') {
        SND.gutter();
      } else if (e.k === 'kick') {
        if (e.J > 0.6 && S.clackN < 18) { S.clackN++; SND.clack(e.J * 2, S.clackN + 3); }
      }
    }
    ev.length = 0;
  }

  /* keyboard aim: A/D move, left/right aim, Z/X hook */
  function keyAim(g, dt) {
    var k = g.keys, used = false;
    if (k.KeyA) { S.ballX -= 0.35 * dt; used = true; }
    if (k.KeyD) { S.ballX += 0.35 * dt; used = true; }
    if (k.ArrowLeft) { S.ang -= 0.018 * dt; used = true; }
    if (k.ArrowRight) { S.ang += 0.018 * dt; used = true; }
    if (k.KeyZ || k.ArrowDown) { S.spin -= 0.9 * dt; used = true; }
    if (k.KeyX || k.ArrowUp) { S.spin += 0.9 * dt; used = true; }
    if (used) { S.kbUsed = true; clampAim(); }
  }
  function clampAim() {
    S.ballX = C(S.ballX, -MOVE_MAX, MOVE_MAX); S.ang = C(S.ang, -AIM_MAX, AIM_MAX); S.spin = C(S.spin, -1, 1);
  }
  function key(g, code) {
    if (code === 'Space' || code === 'Enter') {
      if (S.phase === 'aim') bowl(g); else skip(g);
      return;
    }
    if (S.phase !== 'aim') return;
    /* one press = one fine step, holding sweeps */
    if (code === 'ArrowLeft') S.ang -= 0.0006;
    if (code === 'ArrowRight') S.ang += 0.0006;
    if (code === 'KeyA') S.ballX -= 0.01;
    if (code === 'KeyD') S.ballX += 0.01;
    if (code === 'KeyZ' || code === 'ArrowDown') S.spin -= 0.05;
    if (code === 'KeyX' || code === 'ArrowUp') S.spin += 0.05;
    if (/^(Arrow|Key[ADZX])/.test(code)) { S.kbUsed = true; clampAim(); g.sfx('tick'); }
  }
  function skip(g) {
    if (S.phase === 'intro' && S.phaseT > 0.4) S.phaseT = 99;
    else if (S.phase === 'bonusIntro' && S.phaseT > 0.4) S.phaseT = 99;
    else if ((S.phase === 'result' || S.phase === 'bonusResult') && S.phaseT > 0.45) S.phaseT = 99;
    else if (S.phase === 'laneDone' && S.phaseT > 0.8) S.phaseT = 99;
  }

  /* ---------- pointer: swipe to bowl, drag the ball to move it ---------- */
  function ballScreen() { proj(S.ballX, BR, 0); return { x: PX, y: PY, r: BR * PS }; }
  function down(g, p) {
    if (S.phase !== 'aim') { skip(g); return; }
    var bs = ballScreen();
    S.drag = { sx: p.x, sy: p.y, pts: [[p.x, p.y]], mode: null, onBall: mHypot(p.x - bs.x, p.y - bs.y) < bs.r * 1.5, bx0: S.ballX, valid: false };
  }
  function gestureParams(pts) {
    var s = pts[0], e = pts[pts.length - 1], cx = e[0] - s[0], cy = e[1] - s[1], len = mHypot(cx, cy);
    if (len < 40 || cy > -25) return null;
    var ux = cx / len, uy = cy / len, best = 0;
    for (var i = 1; i < pts.length - 1; i++) {
      var d = (pts[i][0] - s[0]) * (-uy) + (pts[i][1] - s[1]) * ux;
      if (mAbs(d) > mAbs(best)) best = d;
    }
    var phi = mAtan2(cx, -cy);
    return { ang: C(phi * AIM_K, -AIM_MAX, AIM_MAX), spin: C(-best / (len * SPIN_K), -1, 1), len: len };
  }
  function move(g, p) {
    var d = S.drag;
    if (!d || S.phase !== 'aim') return;
    var last = d.pts[d.pts.length - 1];
    if (mHypot(p.x - last[0], p.y - last[1]) > 2) { d.pts.push([p.x, p.y]); if (d.pts.length > 240) d.pts.splice(1, 1); }
    var dx = p.x - d.sx, dy = p.y - d.sy;
    if (!d.mode && mHypot(dx, dy) > 10) d.mode = d.onBall && mAbs(dx) > mAbs(dy) * 1.2 ? 'move' : 'throw';
    if (d.mode === 'move') {
      proj(0, 0, 0); S.ballX = C(d.bx0 + dx / PS, -MOVE_MAX, MOVE_MAX);
    } else if (d.mode === 'throw') {
      var gp = gestureParams(d.pts);
      d.valid = !!gp;
      if (gp) { S.ang = gp.ang; S.spin = gp.spin; }
    }
  }
  function up(g, p) {
    var d = S.drag; S.drag = null;
    if (!d || S.phase !== 'aim') return;
    if (d.mode === 'throw') {
      var gp = gestureParams(d.pts);
      if (gp) { S.ang = gp.ang; S.spin = gp.spin; S.kbUsed = false; bowl(g); }
      else { S.hint = 1.5; g.sfx('click'); }
    } else if (!d.mode) { S.hint = 1.5; }
  }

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
    if (r < 1) return;
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  var stars = (function () { var r = TA.rng(77), out = []; for (var i = 0; i < 46; i++) out.push([r() * W, r() * 170, 0.4 + r() * 1.2, r() * TAU]); return out; })();

  function quad(ctx, x0, x1, z0, z1, y) {
    y = y || 0;
    proj(x0, y, z0); ctx.moveTo(PX, PY);
    proj(x1, y, z0); ctx.lineTo(PX, PY);
    proj(x1, y, z1); ctx.lineTo(PX, PY);
    proj(x0, y, z1); ctx.lineTo(PX, PY);
    ctx.closePath();
  }
  function line3(ctx, x0, z0, x1, z1, y) {
    proj(x0, y || 0, z0); ctx.moveTo(PX, PY); proj(x1, y || 0, z1); ctx.lineTo(PX, PY);
  }

  function drawBg(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#05060d'); gr.addColorStop(0.3, '#0b0e1c'); gr.addColorStop(1, '#080A12');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    var t = g.t + (S ? S.clock * 0 : 0);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      ctx.globalAlpha = 0.25 + 0.25 * mSin(t * 1.3 + s[3]);
      ctx.fillStyle = i % 5 === 0 ? VIO : '#9fb4ff';
      ctx.fillRect(s[0], s[1], s[2], s[2]);
    }
    ctx.globalAlpha = 1;
    /* horizon glow */
    var hg = ctx.createLinearGradient(0, HZ - 50, 0, HZ + 40);
    hg.addColorStop(0, 'rgba(139,92,246,0)'); hg.addColorStop(0.55, 'rgba(139,92,246,0.22)'); hg.addColorStop(1, 'rgba(77,141,255,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, HZ - 50, W, 90);
    /* floor grid beside the lane */
    ctx.strokeStyle = 'rgba(77,141,255,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath();
    var z0 = mMax(cam.z + 0.3, -1);
    for (var gx = -6; gx <= 6; gx++) { if (mAbs(gx) < 1) continue; line3(ctx, gx * 0.9, z0, gx * 0.9, PITZ + 1); }
    for (var gz = Math.ceil(z0 / 1.5) * 1.5; gz < PITZ; gz += 1.5) { line3(ctx, -6, gz, -KICK - 0.05, gz); line3(ctx, KICK + 0.05, gz, 6, gz); }
    ctx.stroke();
  }

  function drawLane(g, ctx) {
    var L = S.lane, col = LANE_COLS[L.col], zn = mMax(-0.8, cam.z + 0.3), t = g.t;
    /* back wall + pit */
    proj(-KICK - 0.3, 1.1, PITZ); var wx0 = PX, wy0 = PY; proj(KICK + 0.3, 0, PITZ);
    ctx.fillStyle = '#04050b'; ctx.fillRect(wx0, wy0, PX - wx0, PY - wy0);
    ctx.fillStyle = '#020309'; ctx.beginPath(); quad(ctx, -KICK, KICK, DECK, PITZ); ctx.fill();
    /* gutters + kickbacks */
    ctx.fillStyle = '#06070f';
    ctx.beginPath(); quad(ctx, -KICK, -LHW, zn, DECK); ctx.fill();
    ctx.beginPath(); quad(ctx, LHW, KICK, zn, DECK); ctx.fill();
    ctx.fillStyle = 'rgba(77,141,255,0.06)';
    ctx.beginPath(); quad(ctx, -KICK + 0.06, -LHW - 0.06, zn, DECK); ctx.fill();
    ctx.beginPath(); quad(ctx, LHW + 0.06, KICK - 0.06, zn, DECK); ctx.fill();
    /* lane surface */
    proj(0, 0, zn); var ny = PY; proj(0, 0, DECK); var fy = PY;
    var lg = ctx.createLinearGradient(0, fy, 0, ny);
    lg.addColorStop(0, '#1a1f38'); lg.addColorStop(0.5, '#141a30'); lg.addColorStop(1, '#10152a');
    ctx.fillStyle = lg; ctx.beginPath(); quad(ctx, -LHW, LHW, zn, DECK); ctx.fill();
    /* pin deck */
    ctx.fillStyle = 'rgba(139,92,246,0.10)'; ctx.beginPath(); quad(ctx, -LHW, LHW, Z0 - 0.35, DECK); ctx.fill();
    /* boards */
    ctx.strokeStyle = 'rgba(160,180,255,0.07)'; ctx.lineWidth = 1; ctx.beginPath();
    for (var bi = 1; bi < 39; bi += 2) { var bx = -LHW + bi * (2 * LHW / 39); line3(ctx, bx, zn, bx, DECK); }
    ctx.stroke();
    /* oil + dry patches */
    for (var i = 0; i < L.patches.length; i++) drawPatch(ctx, L.patches[i], t);
    /* lights chase along the lane on strikes */
    var fl = S.flashLanes > 0 ? S.flashLanes : 0;
    /* lane edges */
    for (var side = -1; side <= 1; side += 2) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = col; ctx.globalAlpha = 0.18 + fl * 0.3; ctx.lineWidth = 6;
      ctx.beginPath(); line3(ctx, side * LHW, zn, side * LHW, DECK); ctx.stroke();
      ctx.globalAlpha = 0.95; ctx.lineWidth = 1.6;
      ctx.beginPath(); line3(ctx, side * LHW, zn, side * LHW, DECK); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = VIO; ctx.lineWidth = 1.2;
      ctx.beginPath(); line3(ctx, side * KICK, zn, side * KICK, PITZ); ctx.stroke();
      ctx.globalAlpha = 1;
      /* light dots along the kickback rail */
      for (var lz = 1; lz < Z0; lz += 1.2) {
        if (lz < zn) continue;
        var on = fl > 0 ? 0.5 + 0.5 * mSin(lz * 0.9 - S.flashLanes * 22) : 0.25 + 0.15 * mSin(t * 2 + lz);
        proj(side * (KICK + 0.04), 0.05, lz);
        var lc = fl > 0 ? LANE_COLS[Math.floor(lz) % 6] : col;
        glow(ctx, PX, PY, mMax(2, 0.09 * PS), lc, on);
      }
    }
    /* foul line, dots, arrows */
    if (zn < 0) { ctx.strokeStyle = 'rgba(244,114,182,0.75)'; ctx.lineWidth = 2; ctx.beginPath(); line3(ctx, -LHW, 0, LHW, 0); ctx.stroke(); }
    ctx.fillStyle = col;
    for (var k = 0; k < 7; k++) {
      var board = 5 + k * 5, ax = -LHW + (board - 0.5) * (2 * LHW / 39), az = 4.6 - mAbs(k - 3) * 0.3;
      if (az < zn + 0.2) continue;
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); proj(ax, 0, az + 0.32); ctx.moveTo(PX, PY); proj(ax - 0.022, 0, az); ctx.lineTo(PX, PY); proj(ax + 0.022, 0, az); ctx.lineTo(PX, PY); ctx.closePath(); ctx.fill();
      if (2.1 > zn + 0.2) { proj(ax, 0, 2.1); ctx.beginPath(); ctx.arc(PX, PY, mMax(1, 0.012 * PS), 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    /* pin spots */
    ctx.fillStyle = 'rgba(255,209,102,0.35)';
    for (var pi = 0; pi < 10; pi++) { proj(PINS[pi][0], 0, PINS[pi][1]); ctx.beginPath(); ctx.ellipse(PX, PY, mMax(1, 0.03 * PS), mMax(0.6, 0.012 * PS), 0, 0, TAU); ctx.fill(); }
    /* masking unit above the pins */
    proj(-KICK - 0.1, 1.35, DECK + 0.6); var mx0 = PX, my0 = PY; proj(KICK + 0.1, 0.78, DECK + 0.6);
    var mw = PX - mx0, mh = PY - my0;
    ctx.fillStyle = '#0d1022'; ctx.fillRect(mx0, my0, mw, mh);
    ctx.strokeStyle = col; ctx.globalAlpha = 0.7 + fl * 0.3; ctx.lineWidth = 1.5; ctx.strokeRect(mx0 + 0.5, my0 + 0.5, mw - 1, mh - 1);
    ctx.globalAlpha = 1;
    var fs = mMax(7, mh * 0.42);
    TA.text(ctx, S.bonus ? 'BONUS SPLIT' : (g.mode === 'daily' ? "TODAY'S LANE" : 'LANE ' + S.laneNo), mx0 + mw / 2, my0 + mh / 2 + 1, Math.round(fs), fl > 0 ? GOLD : col, 'center', '900');
  }
  function drawPatch(ctx, o, t) {
    if (o.z + o.rz < cam.z + 0.4) return;
    ctx.beginPath();
    for (var a = 0; a <= 24; a++) {
      var an = a / 24 * TAU, wob = 1 + 0.06 * mSin(an * 3 + o.ph);
      var z = o.z + mCos(an) * o.rz * wob;
      if (z < cam.z + 0.35) z = cam.z + 0.35;
      proj(C(o.x + mSin(an) * o.rx * wob, -LHW, LHW), 0, z);
      if (a === 0) ctx.moveTo(PX, PY); else ctx.lineTo(PX, PY);
    }
    ctx.closePath();
    proj(o.x, 0, o.z);
    if (o.dry) {
      ctx.fillStyle = 'rgba(163,230,53,0.16)'; ctx.fill();
      ctx.strokeStyle = 'rgba(163,230,53,0.6)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
    } else {
      var gr = ctx.createLinearGradient(PX - o.rx * PS, PY, PX + o.rx * PS, PY);
      var sh = (mSin(t * 1.4 + o.ph) + 1) / 2;
      gr.addColorStop(0, 'rgba(53,217,242,0.10)'); gr.addColorStop(C(sh, 0.1, 0.9), 'rgba(234,240,255,0.32)'); gr.addColorStop(1, 'rgba(244,114,182,0.12)');
      ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = 'rgba(200,215,255,0.6)'; ctx.lineWidth = 1.3; ctx.stroke();
    }
  }

  /* pin silhouette: radius at fractions of its height */
  var PROF = [[0, 0.028], [0.08, 0.044], [0.25, 0.06], [0.42, 0.052], [0.58, 0.03], [0.68, 0.023], [0.8, 0.031], [0.92, 0.028], [1, 0.012]];
  var PL = [], PRr = [];
  function drawPin(ctx, p, col, alpha) {
    var tilt = p.tilt, yaw = p.yaw, dx = mSin(yaw), dz = mCos(yaw);
    var wob = 0;
    if (p.st === 0 && p.wob > 0) { wob = p.wob * mSin(p.wobT * 22) * 0.6; tilt = mAbs(wob); if (wob < 0) { dx = -mSin(mAtan2(p.wdx, p.wdz)); dz = -mCos(mAtan2(p.wdx, p.wdz)); } else { dx = mSin(mAtan2(p.wdx, p.wdz)); dz = mCos(mAtan2(p.wdx, p.wdz)); } }
    var st = mSin(tilt), ct = mCos(tilt);
    var ax = dx * st, ay = ct, az = dz * st;
    var lift = p.py + (p.drop > 0 ? p.drop * p.drop * 2.4 : 0);
    var bx, by, bz;
    if (p.st === 0) { bx = p.x; by = lift; bz = p.z; }
    else { bx = p.x - ax * PH * 0.5; by = 0.055 * st + lift; bz = p.z - az * PH * 0.5; }
    var n = PROF.length, i, sxA, syA;
    proj(bx, by, bz); var sx0 = PX, sy0 = PY;
    proj(bx + ax * PH, by + ay * PH, bz + az * PH); var sx1 = PX, sy1 = PY;
    var vx = sx1 - sx0, vy = sy1 - sy0, vl = mHypot(vx, vy);
    var nx = 1, ny = 0;
    if (vl > 0.5) { nx = -vy / vl; ny = vx / vl; }
    for (i = 0; i < n; i++) {
      var f = PROF[i][0];
      proj(bx + ax * PH * f, by + ay * PH * f, bz + az * PH * f);
      var r = PROF[i][1] * PS;
      PL[i] = [PX + nx * r, PY + ny * r]; PRr[i] = [PX - nx * r, PY - ny * r];
    }
    proj(bx, by, bz);
    var scale = PS;
    /* shadow */
    if (p.st !== 2) {
      proj(p.x, 0, p.z);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(PX, PY, 0.07 * PS, 0.02 * PS, 0, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = alpha;
    if (p.st === 0) glow(ctx, (sx0 + sx1) / 2, (sy0 + sy1) / 2, mMax(6, 0.32 * scale), col, 0.35);
    ctx.beginPath();
    ctx.moveTo(PL[0][0], PL[0][1]);
    for (i = 1; i < n; i++) ctx.lineTo(PL[i][0], PL[i][1]);
    for (i = n - 1; i >= 0; i--) ctx.lineTo(PRr[i][0], PRr[i][1]);
    ctx.closePath();
    var gr = ctx.createLinearGradient(PL[2][0], PL[2][1], PRr[2][0], PRr[2][1]);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, '#dfe6ff'); gr.addColorStop(1, '#9aa7d6');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = mMax(0.8, scale * 0.006); ctx.stroke();
    /* neck stripes */
    if (scale > 40) {
      ctx.strokeStyle = PINK; ctx.lineWidth = mMax(1, scale * 0.012);
      ctx.beginPath(); ctx.moveTo((PL[4][0] * 0.4 + PL[5][0] * 0.6), (PL[4][1] * 0.4 + PL[5][1] * 0.6)); ctx.lineTo((PRr[4][0] * 0.4 + PRr[5][0] * 0.6), (PRr[4][1] * 0.4 + PRr[5][1] * 0.6)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((PL[5][0] * 0.4 + PL[6][0] * 0.6), (PL[5][1] * 0.4 + PL[6][1] * 0.6)); ctx.lineTo((PRr[5][0] * 0.4 + PRr[6][0] * 0.6), (PRr[5][1] * 0.4 + PRr[6][1] * 0.6)); ctx.stroke();
    } else {
      ctx.strokeStyle = PINK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PL[5][0], PL[5][1]); ctx.lineTo(PRr[5][0], PRr[5][1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawBumper(ctx, bm, t) {
    var x = bumperX(bm, t), hh = 0.26;
    /* track */
    ctx.strokeStyle = 'rgba(244,114,182,0.22)'; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
    ctx.beginPath(); line3(ctx, C(bm.cx - bm.amp, -LHW, LHW), bm.z, C(bm.cx + bm.amp, -LHW, LHW), bm.z); ctx.stroke(); ctx.setLineDash([]);
    proj(x, 0, bm.z); var bx = PX, by = PY, s = PS;
    proj(x, hh, bm.z); var ty = PY;
    var w = bm.r * s;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(bx, by, w * 1.3, w * 0.4, 0, 0, TAU); ctx.fill();
    glow(ctx, bx, (by + ty) / 2, mMax(10, w * 4), PINK, 0.55);
    var gr = ctx.createLinearGradient(bx - w, 0, bx + w, 0);
    gr.addColorStop(0, '#6b1d4a'); gr.addColorStop(0.5, PINK); gr.addColorStop(1, '#6b1d4a');
    ctx.fillStyle = gr; ctx.fillRect(bx - w, ty, w * 2, by - ty);
    ctx.fillStyle = '#ffd1ea'; ctx.beginPath(); ctx.ellipse(bx, ty, w, w * 0.35, 0, 0, TAU); ctx.fill();
  }

  function drawBall(ctx, b, col) {
    if (b.z > DECK + 0.25) return;
    var y = BR - (b.gut ? 0.05 : 0);
    proj(b.x, 0, b.z);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(PX, PY, BR * PS * 1.05, BR * PS * 0.3, 0, 0, TAU); ctx.fill();
    proj(b.x, y, b.z);
    var x = PX, yy = PY, r = BR * PS;
    glow(ctx, x, yy, r * 2.4, col, 0.5);
    var gr = ctx.createRadialGradient(x - r * 0.35, yy - r * 0.4, r * 0.1, x, yy, r);
    gr.addColorStop(0, '#d9c8ff'); gr.addColorStop(0.35, VIO); gr.addColorStop(1, '#1d1147');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.fill();
    /* spinning swirl + finger holes: points on a sphere rolling forward, tipped by the spin */
    var roll = b.roll || 0, tip = (b.spin || 0) * 0.6;
    ctx.save(); ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.clip();
    ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = mMax(1, r * 0.09);
    ctx.beginPath();
    var started = false;
    for (var a = 0; a <= 28; a++) {
      var an = a / 28 * TAU, px = mCos(an), py = mSin(an) * mCos(roll), pz = mSin(an) * mSin(roll);
      var rx = px * mCos(tip) - py * mSin(tip), ry = px * mSin(tip) + py * mCos(tip);
      if (pz > 0.05) { started = false; continue; }
      if (!started) { ctx.moveTo(x + rx * r * 0.98, yy + ry * r * 0.98); started = true; } else ctx.lineTo(x + rx * r * 0.98, yy + ry * r * 0.98);
    }
    ctx.stroke();
    var holes = [[0.0, -0.18], [-0.14, 0.1], [0.14, 0.1]];
    ctx.fillStyle = 'rgba(8,10,18,0.85)';
    for (var h = 0; h < 3; h++) {
      var hx = holes[h][0], hy = holes[h][1] * mCos(roll) - 0.95 * mSin(roll), hz = holes[h][1] * mSin(roll) + 0.95 * mCos(roll);
      var qx = hx * mCos(tip) - hy * mSin(tip), qy = hx * mSin(tip) + hy * mCos(tip);
      if (-hz > 0.15) { ctx.beginPath(); ctx.ellipse(x + qx * r, yy + qy * r, r * 0.09, r * 0.09 * mMax(0.2, -hz), 0, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, yy, r - 0.5, 0, TAU); ctx.stroke();
  }

  function drawTrail(ctx, b, col) {
    var tr = b.trail;
    if (tr.length < 2) return;
    ctx.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? '#ffffff' : col; ctx.lineWidth = pass ? 1.2 : 4; ctx.globalAlpha = pass ? 0.5 : 0.28;
      ctx.beginPath();
      var st = false;
      for (var i = 0; i < tr.length; i++) {
        if (tr[i][1] < cam.z + 0.4) continue;
        proj(tr[i][0], 0.005, tr[i][1]);
        if (!st) { ctx.moveTo(PX, PY); st = true; } else ctx.lineTo(PX, PY);
      }
      if (st && !b.pit) { proj(b.x, 0.005, b.z); ctx.lineTo(PX, PY); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawAim(g, ctx) {
    var col = LANE_COLS[S.lane.col], dragging = S.drag && S.drag.mode === 'throw';
    var a = dragging ? (S.drag.valid ? 1 : 0.35) : (S.kbUsed ? 0.9 : 0.45);
    /* preview: straight launch line, the hook only shows up later down the lane */
    var x = S.ballX, z = 0.3, vx = mSin(S.ang) * SPEED, vz = mCos(S.ang) * SPEED, h = 1 / 30;
    ctx.fillStyle = col;
    var i = 0;
    while (z < PREVIEW_Z && i < 400) {
      vx += S.spin * HOOK_A * hookF(z) * patchMul(S.lane, x, z) * h;
      x += vx * h; z += vz * h; i++;
      if (mAbs(x) > LHW) break;
      if (i % 2 === 0 && z > 1.1) {
        proj(x, 0.01, z);
        ctx.globalAlpha = a * (1 - z / PREVIEW_Z * 0.75);
        ctx.beginPath(); ctx.arc(PX, PY, mMax(1.2, 0.016 * PS), 0, TAU); ctx.fill();
      }
    }
    /* arrow tip */
    proj(x, 0.01, z); var ex = PX, ey = PY;
    ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round';
    var hook = S.spin, hl = 18, bend = hook * 22, tx = ex + bend, ty = ey - hl * 1.6;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo(ex, ey - hl, tx, ty); ctx.stroke();
    var ta = mAtan2(ty - (ey - hl), tx - ex);
    ctx.beginPath();
    ctx.moveTo(tx, ty); ctx.lineTo(tx - 7 * mCos(ta - 0.5), ty - 7 * mSin(ta - 0.5));
    ctx.moveTo(tx, ty); ctx.lineTo(tx - 7 * mCos(ta + 0.5), ty - 7 * mSin(ta + 0.5));
    ctx.stroke();
    ctx.globalAlpha = 1;
    /* hook gauge over the ball */
    var bs = ballScreen(), gy = bs.y - bs.r - 22, gw = 104;
    ctx.globalAlpha = 0.9;
    TA.rrect(ctx, bs.x - gw / 2, gy - 5, gw, 10, 5); ctx.fillStyle = 'rgba(17,21,34,0.85)'; ctx.fill();
    ctx.strokeStyle = 'rgba(142,154,192,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    var mx = bs.x + hook * (gw / 2 - 6);
    ctx.fillStyle = hook < 0 ? PINK : CYAN;
    TA.rrect(ctx, mMin(bs.x, mx), gy - 3, mAbs(mx - bs.x), 6, 3); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(mx, gy, 4.5, 0, TAU); ctx.fill();
    TA.rrect(ctx, bs.x - 42, gy - 23, 84, 17, 8); ctx.fillStyle = 'rgba(8,10,18,0.75)'; ctx.fill();
    TA.text(ctx, 'HOOK ' + (hook < -0.04 ? '◀ ' : '') + Math.round(mAbs(hook) * 100) + '%' + (hook > 0.04 ? ' ▶' : ''), bs.x, gy - 14, 11, hook < -0.04 ? PINK : hook > 0.04 ? CYAN : DIM, 'center', '800');
    ctx.globalAlpha = 1;
    /* move arrows beside the ball */
    if (!dragging) {
      ctx.fillStyle = 'rgba(234,240,255,0.45)';
      tri(ctx, bs.x - bs.r - 12, bs.y, -1); tri(ctx, bs.x + bs.r + 12, bs.y, 1);
    }
    /* the finger's own path */
    if (S.drag && S.drag.pts.length > 1 && S.drag.mode === 'throw') {
      var pts = S.drag.pts;
      ctx.strokeStyle = S.drag.valid ? 'rgba(234,240,255,0.55)' : 'rgba(244,114,182,0.5)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
  }
  function tri(ctx, x, y, d) { ctx.beginPath(); ctx.moveTo(x + d * 7, y); ctx.lineTo(x - d * 3, y - 7); ctx.lineTo(x - d * 3, y + 7); ctx.closePath(); ctx.fill(); }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    drawLane(g, ctx);
    var col = LANE_COLS[S.lane.col], T = S.sim ? S.sim.t0 + S.sim.t : S.clock;
    var items = [];
    var pins = S.pins;
    for (var i = 0; i < 10; i++) { var p = pins[i]; if (p.st === 3 || p.st === 2 || p.z < cam.z + 0.5) continue; items.push([p.z, 0, p]); }
    for (var b = 0; b < S.lane.bumpers.length; b++) if (S.lane.bumpers[b].z > cam.z + 0.6) items.push([S.lane.bumpers[b].z, 1, S.lane.bumpers[b]]);
    var ball = S.sim ? S.sim.ball : (S.phase === 'aim' || S.phase === 'reset' || S.phase === 'intro' || S.phase === 'bonusIntro' ? { x: S.ballX, z: 0, spin: S.spin, roll: 0, gut: 0 } : null);
    if (ball && S.sim) drawTrail(ctx, ball, col);
    if (ball) items.push([ball.z + 0.001, 2, ball]);
    items.sort(function (a, c) { return c[0] - a[0]; });
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it[1] === 0) drawPin(ctx, it[2], it[2].st === 0 ? col : DIM, it[2].st === 0 ? 1 : 0.72);
      else if (it[1] === 1) drawBumper(ctx, it[2], T);
      else drawBall(ctx, it[2], col);
    }
    if (S.phase === 'aim') drawAim(g, ctx);
    if (S.phase === 'sweep') drawSweep(ctx);
  }
  function drawSweep(ctx) {
    var k = C(S.phaseT / 0.55, 0, 1), z = TA.lerp(Z0 + 1.4, Z0 - 0.6, mSin(k * Math.PI));
    proj(-KICK, 0.3, z); var x0 = PX, y0 = PY; proj(KICK, 0.0, z);
    ctx.fillStyle = 'rgba(77,141,255,0.25)'; ctx.fillRect(x0, y0, PX - x0, PY - y0);
    ctx.strokeStyle = BLUE; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, PX - x0, PY - y0);
  }

  /* ---------- HUD ---------- */
  function drawBoard(g, ctx) {
    var fw = 35, tw = 50, fh = 44, x0 = (W - (9 * fw + tw)) / 2, y0 = 8;
    var fr = S.frames, tot = frameTotals(fr), cur = S.bonus ? -1 : fr.length - 1, col = LANE_COLS[S.lane.col];
    for (var f = 0; f < 10; f++) {
      var x = x0 + f * fw, w = f === 9 ? tw : fw;
      TA.rrect(ctx, x + 1, y0, w - 2, fh, 5);
      ctx.fillStyle = f === cur && !S.gameDone ? 'rgba(53,217,242,0.12)' : 'rgba(17,21,34,0.88)'; ctx.fill();
      ctx.strokeStyle = f === cur && !S.gameDone ? col : 'rgba(142,154,192,0.28)'; ctx.lineWidth = f === cur ? 1.5 : 1; ctx.stroke();
      var mk = marks(fr, f), cells = f === 9 ? 3 : 2, cw = 13;
      for (var c = 0; c < cells; c++) {
        var cx = x + w - 2 - (cells - c) * cw;
        if (f < 9 && c === 0) cx = x + w - 2 - 2 * cw;
        ctx.strokeStyle = 'rgba(142,154,192,0.22)'; ctx.strokeRect(cx + 0.5, y0 + 2.5, cw - 1, 15);
        var m = mk[c];
        if (m) TA.text(ctx, m, cx + cw / 2, y0 + 10.5, 11, m === 'X' ? GOLD : m === '/' ? CYAN : INK, 'center', '900');
      }
      if (tot[f] != null) TA.text(ctx, String(tot[f]), x + w / 2, y0 + 31, 13, INK, 'center', '800');
    }
    /* lane line */
    var y = y0 + fh + 14;
    var left = S.bonus ? 'BONUS SPLIT  ·  +' + S.bonus.worth : g.mode === 'daily' ? "TODAY'S LANE" : 'LANE ' + S.laneNo + '  ·  TARGET ' + S.target;
    TA.text(ctx, left, 14, y, 12, col, 'left', '900');
    var gs = curGameScore();
    if (S.target && !S.bonus) {
      var mp = maxPossible(S.frames);
      var ok = gs >= S.target, danger = mp < S.target + 20;
      TA.text(ctx, ok ? 'TARGET MET ✓' : 'MAX POSSIBLE ' + mp, 14, y + 16, 10, ok ? GREEN : danger ? PINK : DIM, 'left', '800');
    }
    if (S.bonusPins || S.bank) TA.text(ctx, 'RUN ' + (S.bank + gs + S.bonusPins), 14, y + 32, 10, DIM, 'left', '800');
    if (S.streak >= 2 && !S.bonus) TA.text(ctx, S.streak + ' STRIKES IN A ROW', 14, y + 48, 10, GOLD, 'left', '900');
    drawMini(ctx, W - 58, y - 6);
  }
  function drawMini(ctx, cx, cy) {
    var mask = (S.phase === 'roll' || S.phase === 'result' || S.phase === 'bonusResult') && S.sim ? standingMask(S.sim) : S.pins.map(function (p) { return p.st === 0; });
    var on = S.sim ? S.sim.mask0 : S.mask;
    for (var i = 0; i < 10; i++) {
      var x = cx + PINS[i][0] / 0.3048 * 13, y = cy + 40 - (PINS[i][1] - Z0) / 0.2638 * 12;
      ctx.beginPath(); ctx.arc(x, y, 4.6, 0, TAU);
      if (mask[i]) { ctx.fillStyle = INK; ctx.fill(); }
      else { ctx.strokeStyle = on[i] ? 'rgba(244,114,182,0.7)' : 'rgba(142,154,192,0.25)'; ctx.lineWidth = 1.2; ctx.stroke(); }
    }
  }
  function drawBanner(g, ctx) {
    var b = S.banner;
    if (!b || !b.text) return;
    var t = b.t, k = TA.ease(C(t / 0.25, 0, 1)), fade = C((2.0 - t) / 0.4, 0, 1), y = 448, r;
    if (fade <= 0) return;
    if (b.big) {
      ctx.save(); ctx.globalAlpha = fade * 0.13; ctx.translate(W / 2, y); ctx.rotate(t * 0.6); ctx.fillStyle = b.col;
      for (r = 0; r < 12; r++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 230, r * TAU / 12, r * TAU / 12 + 0.16); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    var size = b.big ? (b.text.length > 10 ? 38 : 56) : 40;
    var sc = b.big ? (0.4 + 0.6 * k) * (1 + 0.06 * mSin(t * 9) * C(1 - t, 0, 1)) : 0.7 + 0.3 * k;
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(W / 2, y); ctx.scale(sc, sc);
    ctx.font = '900 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = b.big ? 8 : 6; ctx.strokeStyle = 'rgba(8,10,18,0.85)'; ctx.strokeText(b.text, 0, 0);
    if (b.big) {
      var gr = ctx.createLinearGradient(-140, -30, 140, 30);
      gr.addColorStop(0, b.col); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, b.col === GOLD ? PINK : VIO);
      ctx.fillStyle = gr;
    } else ctx.fillStyle = b.col;
    ctx.fillText(b.text, 0, 0);
    ctx.restore();
    if (b.sub) {
      ctx.save(); ctx.globalAlpha = fade * C((t - 0.2) / 0.2, 0, 1);
      TA.text(ctx, b.sub, W / 2, y + 40, 14, b.sub.indexOf('reach') >= 0 ? PINK : INK, 'center', '800');
      ctx.restore();
    }
  }
  function listPins(a) { return a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function card(ctx, y, h, lines) {
    TA.rrect(ctx, 30, y, W - 60, h, 16);
    ctx.fillStyle = 'rgba(11,14,28,0.9)'; ctx.fill();
    ctx.strokeStyle = LANE_COLS[S.lane.col]; ctx.lineWidth = 1.5; ctx.stroke();
    lines.forEach(function (l) { TA.text(ctx, l[0], W / 2, y + l[1], l[2], l[3], 'center', l[4] || '800'); });
  }
  function wrap(str, max) {
    var words = str.split(' '), out = [], cur = '';
    words.forEach(function (w) { if ((cur + ' ' + w).trim().length > max) { out.push(cur.trim()); cur = w; } else cur += ' ' + w; });
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawBoard(g, ctx);
    drawBanner(g, ctx);
    var ph = S.phase, a, col = LANE_COLS[S.lane.col];
    if (ph === 'intro' && g.state() === 'play') {
      a = C(S.phaseT / 0.25, 0, 1) * C((2.6 - S.phaseT) / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      var ht = g.mode === 'daily' ? ["Today's lane", 'Oil, dry boards and a moving post. Same lane for everyone today.'] : (HAZ_TEXT[S.laneNo] || ['Lane ' + S.laneNo, 'More posts, more oil, faster bumpers.']);
      var lines = [[g.mode === 'daily' ? "TODAY'S RUN" : 'LANE ' + S.laneNo, 34, 30, col, '900'], [ht[0], 66, 16, INK, '900']];
      var wl = wrap(ht[1], 36);
      wl.forEach(function (l, i) { lines.push([l, 92 + i * 18, 13, DIM, '700']); });
      lines.push([S.target ? 'Score ' + S.target + ' in ten frames to move on' : 'One game, ten frames, then a bonus split', 92 + 18 * wl.length + 14, 13, GOLD, '800']);
      card(ctx, 250, 150, lines);
      ctx.restore();
    }
    if (ph === 'bonusIntro') {
      a = C(S.phaseT / 0.25, 0, 1) * C((2.0 - S.phaseT) / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      card(ctx, 250, 118, [['BONUS SPLIT', 32, 28, GOLD, '900'], ['One ball. Clear pins ' + listPins(S.bonus.pins), 64, 13, INK], ['for +' + S.bonus.worth + ' points, plus 5 a pin.', 84, 13, DIM, '700']]);
      ctx.restore();
    }
    if (ph === 'laneDone') {
      a = C(S.phaseT / 0.25, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      var gs = curGameScore();
      card(ctx, 250, 124, [[g.mode === 'daily' ? 'GAME OVER' : 'LANE CLEARED!', 34, 26, GREEN, '900'], ['You bowled ' + gs + (S.target ? '  (needed ' + S.target + ')' : ''), 70, 15, INK], [S.strikes + ' strikes · ' + S.spares + ' spares so far', 94, 12, DIM, '700']]);
      ctx.restore();
    }
    if (ph === 'aim') {
      var hint = S.throws < 2 || S.hint > 0;
      TA.text(ctx, hint ? 'Swipe up the lane · bend the swipe to hook' : (S.freshRack ? 'Ball ' + ((S.frames[S.frames.length - 1] || []).length + 1) : 'Pick up the spare'), W / 2, H - 14, 12, hint ? INK : DIM, 'center', '800');
      if (S.throws < 1) TA.text(ctx, 'drag the ball sideways to move it', W / 2, H - 30, 10, DIM, 'center', '700');
    }
  }

  /* ---------- idle (start + game over screens) ---------- */
  function idle(g, dt) {
    if (!S) return;
    S.clock += dt;
    if (S.flashLanes > 0) S.flashLanes -= dt;
    S.pins.forEach(function (p) { if (p.drop > 0) p.drop = mMax(0, p.drop - dt * 1.6); });
    if (S.banner) S.banner.t += dt;
    camTo(-2, 1, 0, dt * 2);
  }

  TA.run({
    slug: 'pin-curve', width: W, height: H, maxScale: 1.25, seedSalt: 31,
    coachAt: 0.84,
    modes: [{ id: 'endless', label: 'Endless', hint: 'Beat each lane\'s target to unlock a harder lane.' }, { id: 'daily', label: "Today's run", hint: 'One game on the same lane for everyone today.' }],
    setup: function (g) { cam.x = 0; cam.y = 1; cam.z = -2; cam.f = F0; newRun(g); },
    update: update, draw: draw, drawTop: drawTop, idle: idle,
    down: down, move: move, up: up, key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__pin = function () { return S; };
    window.__pin.api = {
      makeLane: makeLane, emptyLane: emptyLane, simulate: simulate, makeSim: makeSim, simStep: simStep, downCount: downCount,
      frameTotals: frameTotals, maxPossible: maxPossible, marks: marks, gameComplete: gameComplete, isSplit: isSplit, laneTarget: laneTarget,
      gestureParams: gestureParams, ALL: ALL, SPLITS: SPLITS, cam: cam, proj: function (x, y, z) { proj(x, y, z); return { x: PX, y: PY, s: PS }; },
      K: { AIM_MAX: AIM_MAX, AIM_K: AIM_K, SPIN_K: SPIN_K, MOVE_MAX: MOVE_MAX, BR: BR, Z0: Z0, LHW: LHW, DT: DT, SPEED: SPEED }
    };
  }
})();
