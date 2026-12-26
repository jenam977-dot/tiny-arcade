/* Orbit Dock — a tiny shuttle with two side thrusters drifts in space with
   real inertia. Hold left or right to fire one thruster: it turns the
   shuttle and pushes it forward at the same time. Hold both for straight
   thrust. A station ring turns slowly with one lit docking port; fly in
   gently, nose first, while the port is under you to dock, refuel and get
   the next station: smaller, faster turning and ringed by orbiting debris.
   Fuel is limited and docking too fast bounces you off.
   Fairness: every station is kept only after an autopilot, flying with the
   very same fixed-step physics and the same two on/off thrusters, docks it
   from the spawn point with no bump or hit, using at most 62% of the fuel
   the station gives you. Built on js/kit.js. */
(function () {
  'use strict';
  var M = Math, C = TA.clamp, W = 400, H = 640, TAU = M.PI * 2;   // local Math alias: faster lookups
  var DEBUG = /[?&]debug\b/.test(location.search);
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', rock: '#8f97c9', hull: '#1a1f3a'
  };
  var TOP = 46;                       // HUD strip
  var GAUGE_Y = TOP + 4;              // docking gauge row

  /* ---------- physics (shared by the game and the autopilot proof) ---------- */
  var DT = 1 / 120;                   // fixed step
  var THR1 = 14;                      // forward push with one thruster, px/s²
  var THR2 = 96;                      // forward push with both, px/s²
  var TORQ = 9;                       // turn push of one thruster, rad/s²
  var ADAMP = 1.6;                    // gyro damping of spin, 1/s
  var LDRAG = 0.06;                   // tiny linear drag, 1/s
  var BURN = 4.2;                     // fuel per thruster per second
  var IDLE = 0.8;                     // life support drain per second
  var SR = 9;                         // shuttle radius
  var REST = 0.45;                    // bounce restitution
  var HARD = 120;                     // bumps faster than this dent the hull
  var MARGIN = 0.62;                  // the proof may use at most this share of the fuel
  var BEAM_R = 30;                    // docking beam reach in front of the port
  var STAGE_GAP = 38;                 // autopilot waits this far outside the hull
  var DAILY_N = 6;
  var DAILY_LV = [1, 2, 4, 6, 8, 10];
  var BG_STEPS = 500;                 // proof steps per frame for the next station
  /* Extra fuel on the first three stations of a run, so a new pilot has room
     to learn. The extra is burned first and earns no fuel points, so scores
     match a run without it. Stations are still proven on their own fuel. */
  var EASY_FUEL = [1.75, 1.45, 1.2];
  function capOf(st) { return st.capA || st.A; }

  function wrap(a) { a = (a + M.PI) % TAU; if (a < 0) a += TAU; return a - M.PI; }
  function portAng(st, t) { return st.phi0 + st.w * t; }
  function rockPos(st, ring, k, t, out) {
    var a = ring.ph + ring.wd * t + TAU * k / ring.n;
    out.x = st.cx + M.cos(a) * ring.rad; out.y = st.cy + M.sin(a) * ring.rad;
    return out;
  }

  /* One fixed step. s = {x,y,vx,vy,a,w,fuel,inv}; L/R thrusters on or off.
     Returns null or an event: {k:'dock'|'bump'|'hit'|'wall', ...}. */
  var tmpP = { x: 0, y: 0 };
  function physStep(s, L, R, st, t) {
    var dry = s.fuel <= 0;
    if (dry) { L = false; R = false; }
    var n = (L ? 1 : 0) + (R ? 1 : 0);
    var aw = (R ? TORQ : 0) - (L ? TORQ : 0);
    s.w += aw * DT; s.w *= M.exp(-ADAMP * DT);
    s.a += s.w * DT;
    var ca = M.cos(s.a), sa = M.sin(s.a);
    var f = n === 2 ? THR2 : n === 1 ? THR1 : 0;
    s.vx += ca * f * DT; s.vy += sa * f * DT;
    var dk = M.exp(-LDRAG * DT); s.vx *= dk; s.vy *= dk;
    s.x += s.vx * DT; s.y += s.vy * DT;
    s.fuel = M.max(0, s.fuel - (BURN * n + IDLE) * DT);
    if (s.inv > 0) s.inv -= DT;
    var ev = null;
    /* walls: soft field, no damage */
    if (s.x < SR) { s.x = SR; s.vx = M.abs(s.vx) * 0.5; ev = { k: 'wall' }; }
    if (s.x > W - SR) { s.x = W - SR; s.vx = -M.abs(s.vx) * 0.5; ev = { k: 'wall' }; }
    if (s.y < TOP + SR) { s.y = TOP + SR; s.vy = M.abs(s.vy) * 0.5; ev = { k: 'wall' }; }
    if (s.y > H - SR) { s.y = H - SR; s.vy = -M.abs(s.vy) * 0.5; ev = { k: 'wall' }; }
    /* debris */
    if (!(s.inv > 0)) {
      for (var i = 0; i < st.rings.length; i++) {
        var rg = st.rings[i];
        for (var j = 0; j < rg.ks.length; j++) {
          var p = rockPos(st, rg, rg.ks[j], t, tmpP), dx = s.x - p.x, dy = s.y - p.y, rr = rg.rr + SR - 2;
          if (dx * dx + dy * dy < rr * rr) {
            var d = M.sqrt(dx * dx + dy * dy) || 1, nx = dx / d, ny = dy / d;
            /* rock's own velocity */
            var ra = rg.ph + rg.wd * t + TAU * rg.ks[j] / rg.n;
            var rvx = -M.sin(ra) * rg.rad * rg.wd, rvy = M.cos(ra) * rg.rad * rg.wd;
            var vn = (s.vx - rvx) * nx + (s.vy - rvy) * ny;
            if (vn < 0) { s.vx -= 1.6 * vn * nx; s.vy -= 1.6 * vn * ny; }
            s.vx += nx * 40; s.vy += ny * 40; s.w += (M.random() < 0.5 ? -1 : 1) * 2.5 * (st.sim ? 0 : 1);
            s.x = p.x + nx * (rr + 1); s.y = p.y + ny * (rr + 1);
            s.inv = 1.3;
            return { k: 'hit', x: p.x, y: p.y };
          }
        }
      }
    }
    /* docking beam: right in front of the port it calms sideways drift
       against the turning port and eases the nose toward the centre */
    var bx = s.x - st.cx, by = s.y - st.cy, bd = M.sqrt(bx * bx + by * by) || 1, bgap = bd - st.R - SR;
    s.beam = false;
    if (bgap < BEAM_R && bgap > -1) {
      var bpsi = M.atan2(by, bx), boff = wrap(bpsi - portAng(st, t));
      if (M.abs(boff) < st.hw * 1.25) {
        var k = st.beam * (1 - M.max(0, bgap) / BEAM_R * 0.5), tx = -by / bd, ty = bx / bd;
        var vt = (s.vx * tx + s.vy * ty) - st.w * bd;                 // sideways speed against the port
        var pull = -vt * 2.6 * k - boff * bd * 2.2 * k;               // calm drift + centre on the port
        s.vx += tx * pull * DT; s.vy += ty * pull * DT;
        s.w += wrap(bpsi + M.PI - s.a) * 5 * k * DT; s.w *= M.exp(-2 * k * DT);
        s.beam = true;
      }
    }
    /* station hull and port */
    var hx = s.x - st.cx, hy = s.y - st.cy, hd2 = hx * hx + hy * hy, lim = st.R + SR;
    if (hd2 < lim * lim) {
      var hd = M.sqrt(hd2) || 1, ux = hx / hd, uy = hy / hd;
      var psi = M.atan2(uy, ux);
      var svx = -uy * st.w * st.R, svy = ux * st.w * st.R;      // hull surface velocity
      var rvx2 = s.vx - svx, rvy2 = s.vy - svy, rel = M.hypot(rvx2, rvy2);
      var off = wrap(psi - portAng(st, t));
      var nose = M.abs(wrap(s.a - (psi + M.PI)));
      var inPort = M.abs(off) < st.hw;
      if (inPort && rel <= st.vmax && nose <= st.amax) {
        return { k: 'dock', rel: rel, nose: nose, off: off, psi: psi };
      }
      var why = !inPort ? 'miss' : rel > st.vmax ? 'fast' : 'angle';
      var vn2 = rvx2 * ux + rvy2 * uy;
      if (vn2 < 0) { rvx2 -= (1 + REST) * vn2 * ux; rvy2 -= (1 + REST) * vn2 * uy; }
      rvx2 += ux * 14; rvy2 += uy * 14;
      s.vx = rvx2 * 0.9 + svx; s.vy = rvy2 * 0.9 + svy;
      s.x = st.cx + ux * (lim + 0.6); s.y = st.cy + uy * (lim + 0.6);
      return { k: 'bump', why: why, rel: rel, hard: rel > HARD, x: st.cx + ux * st.R, y: st.cy + uy * st.R };
    }
    return ev;
  }

  /* Live docking readout for the gauge: relative speed to the hull point
     under the shuttle, nose error, whether the port is under it. */
  function readout(s, st, t) {
    var hx = s.x - st.cx, hy = s.y - st.cy, hd = M.hypot(hx, hy) || 1, ux = hx / hd, uy = hy / hd;
    var svx = -uy * st.w * st.R, svy = ux * st.w * st.R;
    var rel = M.hypot(s.vx - svx, s.vy - svy);
    var psi = M.atan2(uy, ux);
    return {
      dist: hd - st.R - SR, rel: rel, nose: M.abs(wrap(s.a - (psi + M.PI))),
      inPort: M.abs(wrap(psi - portAng(st, t))) < st.hw, closing: -((s.vx - svx) * ux + (s.vy - svy) * uy)
    };
  }

  /* ---------- autopilot (the proof pilot) ----------
     Decides once per 1/60 s frame (2 fixed steps) using only L and R. */
  function steer(s, hx, hy, thrust, out) {
    var e = wrap(M.atan2(hy, hx) - s.a);
    var wd = C(3.2 * e, -2.2, 2.2), dw = wd - s.w;
    out.L = false; out.R = false;
    if (thrust && M.abs(e) < 0.2) {
      out.L = true; out.R = true;
      if (dw < -0.8) out.R = false; else if (dw > 0.8) out.L = false;
    } else {
      if (dw < -0.5) out.L = true; else if (dw > 0.5) out.R = true;
    }
    return e;
  }
  function makePilot(st, v) {
    var sp = st.spawn, dir = M.atan2(sp.y - st.cy, sp.x - st.cx), base = dir + v.off;
    var rs = st.R + SR + STAGE_GAP;
    if (v.lead != null) {
      /* meet the port: stage where it will be when we get there, a little ahead of it */
      var ta = v.d1 + 3.5 + (TA.dist(sp.x, sp.y, st.cx, st.cy) - rs) / (v.vc * 0.55);
      base = dir + C(wrap(portAng(st, ta) + (st.w >= 0 ? 1 : -1) * v.lead - dir), -1.15, 1.15);
    }
    var px = st.cx + M.cos(base) * rs, py = st.cy + M.sin(base) * rs;
    return { ph: 'wait', v: v, th: base, px: px, py: py, pass: 0, prevU: null, calm: 0 };
  }
  function pilot(P, s, st, t, out) {
    var cxd = st.cx - s.x, cyd = st.cy - s.y, rc = M.hypot(cxd, cyd) || 1;
    var spd = M.hypot(s.vx, s.vy);
    var dx = P.px - s.x, dy = P.py - s.y, d = M.hypot(dx, dy) || 1;
    out.L = false; out.R = false;
    switch (P.ph) {
      case 'wait':
        if (t >= P.v.d1) { P.ph = 'burn'; P.vcr = M.min(P.v.vc, M.max(10, M.sqrt(d * 26))); }
        return out;
      case 'burn': {
        var evx = dx / d * P.vcr - s.vx, evy = dy / d * P.vcr - s.vy, ev = M.hypot(evx, evy);
        steer(s, evx, evy, true, out);
        if (ev < 3.5 || (spd > 8 && d < spd * spd / (2 * THR2 * 0.7) + 30)) P.ph = 'flip';
        return out;
      }
      case 'flip': case 'coast': {
        var e = steer(s, -s.vx, -s.vy, false, out);
        if (P.ph === 'flip' && M.abs(e) < 0.15 && M.abs(s.w) < 0.6) P.ph = 'coast';
        var along = (dx * s.vx + dy * s.vy) / M.max(1, spd);
        if (P.ph === 'coast' && along <= spd * spd / (2 * THR2 * 0.8) + 5) P.ph = 'brake';
        if (spd < 4) P.ph = 'aim';
        return out;
      }
      case 'brake':
        steer(s, -s.vx, -s.vy, true, out);
        if (spd < 3.5) P.ph = 'aim';
        return out;
      case 'aim': {
        var hd = rc - st.R - SR;
        if (spd > 7) { P.ph = 'flip'; P.calm = 0; return out; }
        if (d > 36 || hd < STAGE_GAP - 10 || hd > STAGE_GAP + 16) {
          if (spd < 4) { P.ph = 'burn'; P.vcr = d < 60 ? C(d * 0.3, 5, 12) : M.min(P.v.vc, M.sqrt(d * 26)); P.calm = 0; P.retries = (P.retries || 0) + 1; }
          steer(s, -s.vx, -s.vy, false, out);
          return out;
        }
        var e2 = M.abs(steer(s, cxd, cyd, false, out));
        P.calm = (e2 < 0.12 && M.abs(s.w) < 0.3) ? P.calm + 1 : 0;
        /* launch when the port will be under us at arrival */
        var tau = 0.15 + hd / P.v.va;
        var u = wrap(M.atan2(-cyd, -cxd) - portAng(st, t + tau)) * (st.w >= 0 ? 1 : -1);
        if (P.prevU != null && P.prevU > 0 && u <= 0) P.pass = (P.pass || 0) + 1;
        P.prevU = u;
        if (P.calm > 3 && (P.pass || 0) > P.v.skip && u <= 0.02 && u > -0.14) P.ph = 'dock';
        return out;
      }
      case 'dock': {
        var close = (s.vx * cxd + s.vy * cyd) / rc;
        steer(s, cxd, cyd, close < P.v.va, out);
        return out;
      }
    }
    return out;
  }
  var VARIANTS = (function () {
    var list = [], d1s = [0, 0.6, 1.2, 2, 2.8, 3.8], offs = [0, 0.5, -0.5, 1, -1], skips = [0, 1, 2];
    [0.45, 0.85, 0.2].forEach(function (ld) { d1s.forEach(function (d1) { [0, 1].forEach(function (sk) { list.push({ off: 0, lead: ld, d1: d1, skip: sk, vc: 48, va: 20 }); }); }); });
    for (var a = 0; a < offs.length; a++) for (var b = 0; b < d1s.length; b++) for (var c = 0; c < skips.length; c++)
      list.push({ off: offs[a], d1: d1s[b], skip: skips[c], vc: 48, va: 20 });
    return list;
  })();
  function spawnState(st) { return { x: st.spawn.x, y: st.spawn.y, vx: 0, vy: 0, a: -M.PI / 2, w: 0, fuel: st.sim ? st.A : capOf(st), inv: 0, beam: false }; }
  /* Fly one variant, resumable: flyBegin, then flyRun(f, steps) until it
     returns a result {ok, time, used, why}. */
  function flyBegin(st, v) {
    return { st: st, v: v, s: { x: st.spawn.x, y: st.spawn.y, vx: 0, vy: 0, a: -M.PI / 2, w: 0, fuel: st.A, inv: 0, beam: false }, P: makePilot(st, v), out: { L: false, R: false }, t: 0, steps: 0, cap: st.A * MARGIN, maxT: 48 };
  }
  function flyRun(f, n) {
    var st = f.st, s = f.s, out = f.out, end = f.steps + n;
    st.sim = true;
    while (f.steps < end) {
      if (f.t >= f.maxT) return { ok: false, why: 'time', time: f.t };
      if ((f.steps & 1) === 0) pilot(f.P, s, st, f.t, out);
      var ev = physStep(s, out.L, out.R, st, f.t);
      f.t += DT; f.steps++;
      if (st.A - s.fuel > f.cap) return { ok: false, why: 'fuel', time: f.t };
      if (ev) {
        if (ev.k === 'dock') return { ok: true, time: f.t, used: st.A - s.fuel, rel: ev.rel };
        if (ev.k === 'hit' || ev.k === 'bump') return { ok: false, why: ev.k + (ev.why ? '-' + ev.why : ''), time: f.t };
      }
    }
    return null;
  }
  function fly(st, v) { var f = flyBegin(st, v), r; while (!(r = flyRun(f, 4000))); st.sim = false; return r; }
  function prove(st) {
    for (var i = 0; i < VARIANTS.length; i++) {
      var r = fly(st, VARIANTS[i]);
      if (r.ok) { r.v = VARIANTS[i]; r.tries = i + 1; return r; }
    }
    return null;
  }

  /* ---------- station generator ---------- */
  function params(L) {
    var k = L - 1;
    return {
      R: 58 - M.min(14, k * 1.4), w: 0.3 + M.min(0.45, k * 0.05), hw: 0.46 - M.min(0.2, k * 0.022),
      vmax: 62 - M.min(18, k * 1.8), amax: 0.56 - M.min(0.22, k * 0.025), A: 100 - M.min(40, k * 4),
      outer: L < 2 ? 0 : L < 4 ? 1 : L < 8 ? 2 : 3, innerP: L < 5 ? 0 : M.min(0.75, (L - 4) * 0.14),
      rockN: M.min(11, 5 + M.floor(L / 2)), rockW: 0.24 + M.min(0.45, L * 0.035), beam: 1 - M.min(0.5, k * 0.04)
    };
  }
  function genStation(L, r, easy) {
    var pr = params(L);
    var R = pr.R + r.range(-3, 3);
    var st = { L: L, R: R, hw: pr.hw, vmax: pr.vmax, amax: pr.amax, A: pr.A, beam: pr.beam, rings: [], sim: false };
    st.w = pr.w * (r() < 0.5 ? -1 : 1);
    /* keep the port's own speed well under the limit */
    var vt = M.abs(st.w) * R, vtMax = M.sqrt(M.max(0, M.pow(st.vmax * 0.86, 2) - 22 * 22));
    if (vt > vtMax) st.w = (st.w > 0 ? 1 : -1) * vtMax / R;
    st.phi0 = r() * TAU;
    st.spawn = { x: r.range(110, 290), y: 590 };
    var tries = 0;
    do {
      st.cx = r.range(R + 46, W - R - 46); st.cy = r.range(TOP + R + 60, 320);
      tries++;
    } while (TA.dist(st.cx, st.cy, st.spawn.x, st.spawn.y) < 280 && tries < 40);
    if (easy) return st;
    var spawnD = TA.dist(st.cx, st.cy, st.spawn.x, st.spawn.y);
    var stageR = R + SR + STAGE_GAP;
    var rad = stageR + 34;
    for (var i = 0; i < pr.outer; i++) {
      rad += r.range(0, 14);
      if (rad > spawnD - 40 || rad > 200) break;
      st.rings.push(makeRing(r, rad, pr, i));
      rad += 36;
    }
    if (r() < pr.innerP) {
      var ir = R + 6 + (stageR - SR - R - 12) / 2 + 6;
      var ring = makeRing(r, ir, pr, 9);
      ring.rr = 5.5; ring.n = M.max(3, M.min(5, ring.n - 4));
      ring.ks = []; for (var q = 0; q < ring.n; q++) ring.ks.push(q);
      if (ring.n > 3) ring.ks.splice(r.int(0, ring.n - 1), 1);
      st.rings.push(ring);
    }
    return st;
  }
  function makeRing(r, rad, pr, idx) {
    var n = pr.rockN + r.int(-1, 1), ks = [];
    for (var k = 0; k < n; k++) ks.push(k);
    var gap = r.int(0, n - 1), gapLen = n > 6 ? 2 : 1;
    ks.splice(gap, gapLen); if (gap + gapLen > n) ks.splice(0, gap + gapLen - n);
    var shapes = [];
    for (var j = 0; j < n; j++) { var pts = []; for (var m = 0; m < 7; m++) pts.push(0.72 + r() * 0.42); shapes.push(pts); }
    return { rad: rad, n: n, ks: ks, wd: pr.rockW * (0.75 + r() * 0.5) * (r() < 0.5 ? -1 : 1) * 80 / rad, ph: r() * TAU, rr: 7 + r() * 3, shapes: shapes, idx: idx };
  }
  /* Make a station for level L and prove it, a slice of work at a time:
     makerWork(job, steps) returns the station once one passes. 14 tries at
     the level, then up to 30 calmer stations without debris; a last
     fallback that has never been needed in testing sits above the spawn. */
  function maker(L, r) { return { L: L, r: r, st: null, vi: 0, f: null, tries: 0, done: null }; }
  function makerWork(job, budget) {
    while (!job.done && budget > 0) {
      if (!job.st) {
        if (job.tries < 14) job.st = genStation(job.L, job.r, false);
        else if (job.tries < 44) { job.st = genStation(M.max(1, job.L - 3), job.r, true); job.st.A = params(job.L).A; job.st.L = job.L; job.st.easy = true; }
        else {
          var f = genStation(1, job.r, true); f.w = 0.15; f.A = 100; f.cx = f.spawn.x; f.cy = 250; f.phi0 = M.PI / 2; f.L = job.L;
          f.proof = prove(f) || { time: 20, used: 30 }; f.gen = 999; job.done = f; break;
        }
        job.vi = 0; job.f = null;
      }
      if (!job.f) job.f = flyBegin(job.st, VARIANTS[job.vi]);
      var before = job.f.steps, res = flyRun(job.f, budget);
      budget -= job.f.steps - before + 20;
      if (!res) continue;
      job.st.sim = false;
      if (res.ok) { res.v = VARIANTS[job.vi]; res.tries = job.vi + 1; job.st.proof = res; job.st.gen = job.tries + 1; job.done = job.st; break; }
      job.f = null; job.vi++;
      if (job.vi >= VARIANTS.length) { job.st = null; job.tries++; }
    }
    return job.done;
  }
  function station(L, r) { var j = maker(L, r); return makerWork(j, Infinity); }

  /* ---------- run state ---------- */
  var S, stars = [];
  (function () { var r = TA.rng(77); for (var i = 0; i < 110; i++) stars.push({ x: r() * W, y: r() * H, z: r(), tw: r() * TAU }); })();

  function newRun(g) {
    S = {
      lv: 1, docks: 0, hull: 3, phase: 'fly', phT: 0, st: null, next: null, s: null, acc: 0,
      ctl: { L: false, R: false }, fuelBonus: 0, timeTotal: 0, hissT: 0, lowT: 0, dry: 0,
      daily: g.mode === 'daily', stations: [], banner: '', bannerT: 0, demoT: 0, trail: [],
      dockSpot: null, refill: 0, bumps: {}, wallHits: 0, beamT: 0, shownPads: 6, flames: 0, lastWhy: '', whyT: 0, proofs: []
    };
    enterStation(g, station(S.daily ? DAILY_LV[0] : 1, g.rng), true);
    S.maker = maker(S.daily ? DAILY_LV[1] : 2, g.rng);
    g.stat('station', S.daily ? '1/' + DAILY_N : 1);
    g.stat('hull', hullStr());
  }
  function hullStr() { return S.hull + '/3'; }
  /* the next station is built and proven in the background while you fly */
  function takeNext(g) {
    if (!S.maker.done) S.syncWork = (S.syncWork || 0) + 1;   // rare: you docked before the proof finished
    var st = makerWork(S.maker, Infinity);
    var n = S.docks + 1;                         // index of the station after this one
    S.maker = S.daily ? (n < DAILY_N ? maker(DAILY_LV[n], g.rng) : null) : maker(S.lv + 1, g.rng);
    return st;
  }
  function enterStation(g, st, first) {
    S.st = st; st.t = 0;
    st.capA = st.A * (EASY_FUEL[S.docks] || 1);
    S.s = spawnState(st);
    /* first time debris (or the small inner ring) shows up: say so, and hold
       the warp a little longer so there is time to read it */
    var outer = st.rings.some(function (rg) { return rg.idx !== 9; }), inner = st.rings.some(function (rg) { return rg.idx === 9; });
    S.callout = null;
    if (outer && !S.seenDebris) { S.seenDebris = true; S.callout = { t: 5, title: 'NEW: DEBRIS RING', sub: 'Rocks circle it. Wait for the green gap, then go.' }; }
    else if (inner && !S.seenInner) { S.seenInner = true; S.callout = { t: 5, title: 'NEW: INNER ROCKS', sub: 'A small ring turns close to the hull. Time it.' }; }
    if (S.callout && !first) S.warpHold = 0.8; else S.warpHold = 0;
    S.acc = 0; S.dry = 0; S.trail = [];
    S.phase = first ? 'fly' : 'warp'; S.phT = 0;
    S.banner = (S.daily ? 'STATION ' + (S.docks + 1) + ' OF ' + DAILY_N : 'STATION ' + (S.docks + 1));
    S.bannerT = 1.8;
    S.par = M.round(st.proof.time * 1.8 + 10);
  }

  /* ---------- update ---------- */
  function readControls(g) {
    var k = g.keys, L = !!(k.ArrowLeft || k.KeyA), R = !!(k.ArrowRight || k.KeyD);
    if (k.ArrowUp || k.KeyW || k.Space) { L = true; R = true; }
    for (var id in pads) { var z = pads[id]; if (z === 0 || z === 2) L = true; if (z === 1 || z === 2) R = true; }
    S.ctl.L = L; S.ctl.R = R;
  }

  function update(g, dt) {
    S.phT += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.whyT > 0) S.whyT -= dt;
    if (S.callout && S.callout.t > 0 && S.phase === 'fly') S.callout.t -= dt;
    if (S.callout && !S.callout.sounded) { S.callout.sounded = true; g.sfx('power'); TA.tone({ f: 660, f2: 880, d: 0.18, type: 'triangle', v: 0.08, at: 0.2 }); }
    if (S.phase === 'warp') {
      if (S.phT > 0.9 + (S.warpHold || 0)) { S.phase = 'fly'; S.phT = 0; g.sfx('whoosh'); }
      if (S.callout && S.callout.t > 0) S.callout.t -= dt * 0.5;
      return;
    }
    if (S.phase === 'docked') { updateDocked(g, dt); return; }
    if (S.phase === 'dead') {
      if (S.phT > 1.0 && !S.overSent) { S.overSent = true; finish(g, S.deathWhy); }
      return;
    }
    if (S.maker && !S.maker.done) makerWork(S.maker, BG_STEPS);
    readControls(g);
    S.acc += dt;
    var guard = 0;
    while (S.acc >= DT - 1e-9 && guard++ < 12) {
      S.acc -= DT;
      var st = S.st, s = S.s;
      var ev = physStep(s, S.ctl.L, S.ctl.R, st, st.t);
      st.t += DT; S.timeTotal += DT;
      if (ev) { handle(g, ev); if (S.phase !== 'fly') return; }
    }
    var s2 = S.s, on = s2.fuel > 0 ? (S.ctl.L ? 1 : 0) + (S.ctl.R ? 1 : 0) : 0;
    S.flames = on;
    if (on) {
      S.hissT -= dt;
      if (S.hissT <= 0) { S.hissT = 0.09; TA.tone({ noise: true, f: 900, f2: 380, d: 0.1, v: 0.035 + 0.02 * on }); }
      var ca = M.cos(S.s.a), sa = M.sin(S.s.a), px = -sa, py = ca;
      if (S.ctl.L) g.fx.spray(s2.x - ca * 9 + px * 5, s2.y - sa * 9 + py * 5, COL.pink, 1, S.s.a + M.PI, 0.5, 90);
      if (S.ctl.R) g.fx.spray(s2.x - ca * 9 - px * 5, s2.y - sa * 9 - py * 5, COL.gold, 1, S.s.a + M.PI, 0.5, 90);
    }
    if (S.shownPads > 0 && on) S.shownPads -= dt;
    if (s2.beam) { S.beamT -= dt; if (S.beamT <= 0) { S.beamT = 0.22; TA.tone({ f: 220, f2: 260, d: 0.2, type: 'sine', v: 0.05 }); } } else S.beamT = 0;
    /* trail */
    S.trail.push({ x: s2.x, y: s2.y }); if (S.trail.length > 26) S.trail.shift();
    /* low fuel */
    var frac = s2.fuel / capOf(S.st);
    if (frac < 0.25 && s2.fuel > 0) { S.lowT -= dt; if (S.lowT <= 0) { S.lowT = 0.6 + frac * 2; g.sfx('tick'); } }
    if (s2.fuel <= 0) {
      if (S.dry === 0) { g.fx.text(s2.x, s2.y - 24, 'OUT OF FUEL', COL.pink, 16); g.sfx('miss'); }
      S.dry += dt;
      if (S.dry > 5) { S.phase = 'dead'; S.phT = 0; S.deathWhy = 'fuel'; g.sfx('lose'); }
    }
  }

  function handle(g, ev) {
    var s = S.s;
    if (ev.k === 'dock') { dock(g, ev); return; }
    if (ev.k === 'wall') { S.wallHits++; if (!S.wallT || S.timeTotal - S.wallT > 0.3) { S.wallT = S.timeTotal; g.sfx('land'); g.fx.burst(s.x, s.y, COL.blue, 5, 90, 2); } return; }
    if (ev.k === 'hit') {
      S.hull--; g.stat('hull', hullStr());
      g.sfx('hurt'); g.buzz(60); g.fx.shake(9, 0.35); g.fx.flash(COL.pink, 0.3); g.fx.hitstop(0.06);
      g.fx.burst(ev.x, ev.y, COL.rock, 16, 200, 3); g.fx.burst(s.x, s.y, COL.pink, 10, 160, 2.5);
      g.fx.text(s.x, s.y - 22, S.hull > 0 ? 'HULL HIT' : 'HULL BREACH', COL.pink, 16);
      if (S.hull <= 0) crash(g);
      return;
    }
    if (ev.k === 'bump') {
      S.bumps[ev.why] = (S.bumps[ev.why] || 0) + 1;
      var msg = ev.why === 'fast' ? 'TOO FAST' : ev.why === 'angle' ? 'NOSE IN FIRST' : 'MISSED THE PORT';
      S.lastWhy = msg; S.whyT = 1.4;
      g.fx.text(s.x, s.y - 22, msg, ev.why === 'miss' ? COL.gold : COL.pink, 15);
      g.fx.burst(ev.x, ev.y, COL.violet, 8, 120, 2.2);
      if (ev.hard) {
        S.hull--; g.stat('hull', hullStr());
        g.sfx('hit'); g.fx.shake(7, 0.3); g.buzz(40);
        if (S.hull <= 0) crash(g);
      } else { g.sfx('land'); g.fx.shake(3, 0.15); }
    }
  }
  function crash(g) {
    var s = S.s;
    S.phase = 'dead'; S.phT = 0; S.deathWhy = 'crash';
    g.sfx('boom'); g.fx.shake(14, 0.5); g.fx.flash('#ffffff', 0.4);
    g.fx.burst(s.x, s.y, COL.gold, 30, 260, 3.5, 0.8); g.fx.burst(s.x, s.y, COL.pink, 24, 200, 3, 0.7);
    g.fx.ring(s.x, s.y, COL.pink, 70, 0.5);
  }

  function dock(g, ev) {
    var st = S.st, s = S.s;
    S.phase = 'docked'; S.phT = 0;
    S.dockSpot = { off: wrap(ev.psi - portAng(st, st.t)), a: wrap(s.a - ev.psi) };
    S.docks++;
    var fuelLeft = s.fuel, tUsed = st.t;
    var fuelPts = M.round(M.max(0, fuelLeft - (capOf(st) - st.A)) * 2), timePts = M.max(0, M.round((S.par - tUsed) * 4));
    var soft = ev.rel < st.vmax * 0.5 ? 40 : 0;
    var base = 50 + 10 * st.L;
    var pts = base + fuelPts + timePts + soft;
    S.fuelBonus += fuelPts;
    g.addScore(pts);
    S.dockInfo = { pts: pts, fuel: fuelPts, time: timePts, soft: soft, base: base };
    g.sfx('power'); g.sfx('coin', 4); g.buzz(30);
    g.fx.ring(s.x, s.y, COL.green, 60, 0.5); g.fx.ring(st.cx, st.cy, COL.green, st.R + 40, 0.7);
    g.fx.burst(s.x, s.y, COL.green, 22, 180, 3); g.fx.flash(COL.green, 0.12);
    g.fx.text(s.x, s.y - 30, soft ? 'SOFT DOCK!' : 'DOCKED!', COL.green, 22);
    S.refill = fuelLeft;
    if (!S.daily && S.docks % 4 === 0 && S.hull < 3) { S.hull++; g.stat('hull', hullStr()); S.repaired = true; } else S.repaired = false;
    if (!S.daily) S.lv++;
  }
  function updateDocked(g, dt) {
    var st = S.st;
    if (S.maker && !S.maker.done) makerWork(S.maker, BG_STEPS * 4);
    st.t += dt;
    /* the shuttle rides the port */
    var a = portAng(st, st.t) + S.dockSpot.off;
    S.s.x = st.cx + M.cos(a) * (st.R + SR - 1); S.s.y = st.cy + M.sin(a) * (st.R + SR - 1);
    S.s.a = a + M.PI; S.s.vx = 0; S.s.vy = 0; S.s.w = 0;
    if (S.phT > 0.3 && S.phT < 1.1 && M.random() < 0.5) g.fx.burst(st.cx, st.cy, COL.cyan, 1, 40, 2);
    if (S.phT > 1.5) {
      if (S.daily && S.docks >= DAILY_N) {
        if (!S.overSent) { S.overSent = true; S.deathWhy = 'done'; g.fx.burst(W / 2, H / 2, COL.gold, 40, 300, 3.5, 0.9); finish(g, 'done'); }
        return;
      }
      var next = takeNext(g);
      g.fx.burst(st.cx, st.cy, COL.violet, 26, 240, 3, 0.6);
      enterStation(g, next, false);
      g.stat('station', S.daily ? (S.docks + 1) + '/' + DAILY_N : S.docks + 1);
    }
  }
  function finish(g, why) {
    var title = why === 'done' ? 'All ' + DAILY_N + ' docked!' : why === 'fuel' ? 'Out of fuel' : 'Shuttle lost';
    var msg = why === 'done' ? 'Every station today, docked. Come back tomorrow for a new run.'
      : why === 'fuel' ? 'Drifting dry. Burn less: short taps turn the shuttle, coasting is free.'
      : 'Debris and hard bumps dent the hull. Wait for a gap in the debris ring.';
    g.over({ title: title, message: msg, stats: [['Docked', S.docks + (S.daily ? '/' + DAILY_N : '')], ['Fuel bonus', S.fuelBonus], ['Flight time', M.round(S.timeTotal) + 's']], delay: 500 });
  }

  /* ---------- input: hold zones (multi-touch) ---------- */
  var pads = {};
  function zoneAt(x) { return x < W * 0.38 ? 0 : x > W * 0.62 ? 1 : 2; }
  function toWorldX(e) { var c = document.getElementById('game'), r = c.getBoundingClientRect(); return (e.clientX - r.left) * (r.width ? W / r.width : 1); }
  (function bindPads() {
    var c = document.getElementById('game'); if (!c) return;
    c.addEventListener('pointerdown', function (e) { if (S && TA.current && TA.current.state() === 'play') pads[e.pointerId] = zoneAt(toWorldX(e)); });
    c.addEventListener('pointermove', function (e) { if (pads[e.pointerId] != null) pads[e.pointerId] = zoneAt(toWorldX(e)); });
    var up = function (e) { delete pads[e.pointerId]; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
    window.addEventListener('blur', function () { pads = {}; });
  })();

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

  function drawBg(g, ctx, time) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, COL.bg1); gr.addColorStop(1, COL.bg0);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    glow(ctx, 90, 470, 220, COL.violet, 0.16);
    glow(ctx, 330, 150, 180, COL.blue, 0.12);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], tw = 0.45 + 0.55 * M.abs(M.sin(time * (0.6 + s.z) + s.tw));
      ctx.globalAlpha = (0.25 + s.z * 0.6) * tw;
      ctx.fillStyle = s.z > 0.85 ? COL.cyan : '#dfe6ff';
      ctx.fillRect(s.x, s.y, s.z > 0.7 ? 2 : 1.2, s.z > 0.7 ? 2 : 1.2);
    }
    ctx.globalAlpha = 1;
  }

  function drawStation(g, ctx, st, t, alpha, ok) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var phi = portAng(st, t), R = st.R;
    /* orbit tracks */
    for (var i = 0; i < st.rings.length; i++) {
      var rg = st.rings[i];
      ctx.strokeStyle = 'rgba(143,151,201,0.13)'; ctx.lineWidth = 1; ctx.setLineDash([3, 7]);
      ctx.beginPath(); ctx.arc(st.cx, st.cy, rg.rad, 0, TAU); ctx.stroke();
    }
    ctx.setLineDash([]);
    glow(ctx, st.cx, st.cy, R * 2.1, COL.violet, 0.35 * alpha);
    /* approach corridor */
    var ca = M.cos(phi), sa = M.sin(phi);
    for (var c = 0; c < 3; c++) {
      var d = R + 18 + c * 15, pulse = (t * 1.6 - c * 0.33) % 1;
      ctx.globalAlpha = alpha * (0.25 + 0.5 * (1 - M.abs(pulse - 0.5) * 2));
      ctx.strokeStyle = ok ? COL.green : COL.gold; ctx.lineWidth = 2;
      var bx = st.cx + ca * d, by = st.cy + sa * d, w = 7 + c * 2;
      ctx.beginPath();
      ctx.moveTo(bx - sa * w + ca * 5, by + ca * w + sa * 5); ctx.lineTo(bx, by); ctx.lineTo(bx + sa * w + ca * 5, by - ca * w + sa * 5);
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    /* hull */
    ctx.fillStyle = COL.hull;
    ctx.beginPath(); ctx.arc(st.cx, st.cy, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = COL.violet; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(st.cx, st.cy, R - 2.5, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(st.cx, st.cy, R * 0.62, 0, TAU); ctx.stroke();
    /* spokes + modules turn with the station */
    var rot = phi;
    ctx.strokeStyle = 'rgba(77,141,255,0.55)'; ctx.lineWidth = 3;
    for (var k = 0; k < 4; k++) {
      var a = rot + M.PI / 4 + k * M.PI / 2;
      ctx.beginPath(); ctx.moveTo(st.cx + M.cos(a) * R * 0.22, st.cy + M.sin(a) * R * 0.22); ctx.lineTo(st.cx + M.cos(a) * (R - 5), st.cy + M.sin(a) * (R - 5)); ctx.stroke();
    }
    for (var m = 0; m < 8; m++) {
      var am = rot + TAU * (m + 0.5) / 8;
      if (M.abs(wrap(am - phi)) < st.hw + 0.2) continue;
      var mx = st.cx + M.cos(am) * (R - 9), my = st.cy + M.sin(am) * (R - 9);
      ctx.fillStyle = m % 2 ? 'rgba(53,217,242,0.8)' : 'rgba(244,114,182,0.7)';
      ctx.beginPath(); ctx.arc(mx, my, 2, 0, TAU); ctx.fill();
    }
    /* hub */
    glow(ctx, st.cx, st.cy, R * 0.5, COL.cyan, 0.5 * alpha);
    ctx.fillStyle = '#0d1226'; ctx.beginPath(); ctx.arc(st.cx, st.cy, R * 0.24, 0, TAU); ctx.fill();
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(st.cx, st.cy, R * 0.24, 0, TAU); ctx.stroke();
    /* port */
    var pc = ok ? COL.green : COL.gold;
    glow(ctx, st.cx + ca * R, st.cy + sa * R, 30, pc, 0.7 * alpha);
    ctx.strokeStyle = pc; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(st.cx, st.cy, R - 2.5, phi - st.hw, phi + st.hw); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#0b0f22';
    ctx.beginPath(); ctx.arc(st.cx, st.cy, R - 6, phi - st.hw * 0.7, phi + st.hw * 0.7); ctx.arc(st.cx, st.cy, R - 13, phi + st.hw * 0.62, phi - st.hw * 0.62, true); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = pc; ctx.globalAlpha = alpha * 0.5; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(st.cx, st.cy, R - 13, phi - st.hw * 0.62, phi + st.hw * 0.62); ctx.stroke();
    ctx.globalAlpha = alpha;
    var blink = (M.sin(t * 8) > 0) ? 1 : 0.35;
    ctx.globalAlpha = alpha * blink;
    ctx.fillStyle = '#ffffff';
    for (var e = -1; e <= 1; e += 2) {
      var ea = phi + e * st.hw;
      ctx.beginPath(); ctx.arc(st.cx + M.cos(ea) * (R + 2), st.cy + M.sin(ea) * (R + 2), 2.6, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = alpha;
    /* debris */
    var p = { x: 0, y: 0 };
    for (var r = 0; r < st.rings.length; r++) {
      var ring = st.rings[r];
      for (var j = 0; j < ring.ks.length; j++) {
        var kk = ring.ks[j];
        rockPos(st, ring, kk, t, p);
        var sh = ring.shapes[kk % ring.shapes.length], spin = t * 0.9 * (kk % 2 ? 1 : -1) + kk;
        var near = S && S.s ? TA.dist(p.x, p.y, S.s.x, S.s.y) < 46 : false;
        if (near) glow(ctx, p.x, p.y, ring.rr * 3.2, COL.pink, 0.55 * alpha);
        ctx.fillStyle = '#2c3254'; ctx.strokeStyle = near ? COL.pink : '#aab2e0'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (var v = 0; v < 7; v++) {
          var va = spin + TAU * v / 7, rr = ring.rr * sh[v];
          if (v === 0) ctx.moveTo(p.x + M.cos(va) * rr, p.y + M.sin(va) * rr); else ctx.lineTo(p.x + M.cos(va) * rr, p.y + M.sin(va) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawShip(g, ctx, s, alpha, halo) {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (halo) glow(ctx, s.x, s.y, 26, halo, 0.55 * alpha);
    ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.scale(1.2, 1.2);
    var fl = S && S.phase === 'fly' ? S.ctl : { L: false, R: false }, dry = s.fuel <= 0;
    var fk = 0.7 + M.random() * 0.5;
    if (!dry && fl.L) { ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.moveTo(-8, 2.5); ctx.lineTo(-8 - 13 * fk, 5); ctx.lineTo(-8, 7.5); ctx.fill(); glow(ctx, -13, 5, 10, COL.pink, 0.8 * alpha); }
    if (!dry && fl.R) { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(-8, -2.5); ctx.lineTo(-8 - 13 * fk, -5); ctx.lineTo(-8, -7.5); ctx.fill(); glow(ctx, -13, -5, 10, COL.gold, 0.8 * alpha); }
    if (s.inv > 0 && M.floor(s.inv * 12) % 2) ctx.globalAlpha = alpha * 0.4;
    /* pods */
    ctx.fillStyle = '#1b2240'; ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1.4;
    TA.rrect(ctx, -9, 3, 9, 5, 2); ctx.fill(); ctx.stroke();
    TA.rrect(ctx, -9, -8, 9, 5, 2); ctx.fill(); ctx.stroke();
    /* body */
    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(1, 5.5); ctx.lineTo(-8, 4); ctx.lineTo(-8, -4); ctx.lineTo(1, -5.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.ellipse(3.5, 0, 3.4, 2.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function draw(g, ctx) {
    var time = g.state() === 'play' ? g.t : S.demoT;
    drawBg(g, ctx, time);
    if (!S || !S.st) return;
    var st = S.st, s = S.s;
    var t = st.t, alpha = 1;
    if (S.phase === 'warp') { t = -(0.9 - S.phT) * 0.6; alpha = TA.ease(S.phT / 0.9); }
    var rd = readout(s, st, M.max(0, t));
    var near = rd.dist < 70;
    var ok = S.phase === 'docked' || (rd.rel <= st.vmax && rd.nose <= st.amax);
    drawStation(g, ctx, st, t, alpha, ok);
    if (S.phase === 'warp') {
      /* materialize */
      var k = TA.ease(S.phT / 0.9);
      ctx.save(); ctx.strokeStyle = COL.cyan; ctx.globalAlpha = 1 - k; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y, 40 * (1 - k) + 10, 0, TAU); ctx.stroke(); ctx.restore();
      drawShip(g, ctx, s, k, COL.cyan);
      return;
    }
    if (S.phase === 'dead' && S.deathWhy === 'crash') return;
    /* drift prediction: where you coast in the next 1.6 s */
    if (S.phase === 'fly') {
      var sp = M.hypot(s.vx, s.vy);
      if (sp > 3) {
        ctx.fillStyle = COL.cyan;
        for (var i = 1; i <= 8; i++) {
          var tt = i * 0.2;
          ctx.globalAlpha = 0.45 * (1 - i / 9);
          ctx.beginPath(); ctx.arc(s.x + s.vx * tt, s.y + s.vy * tt, 1.8, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      /* trail */
      if (S.trail.length > 2) {
        ctx.strokeStyle = 'rgba(53,217,242,0.25)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(S.trail[0].x, S.trail[0].y);
        for (var j = 1; j < S.trail.length; j++) ctx.lineTo(S.trail[j].x, S.trail[j].y);
        ctx.stroke();
      }
    }
    if (S.phase === 'fly' && s.beam) {
      /* docking beam */
      var pa = M.atan2(s.y - st.cy, s.x - st.cx), px0 = st.cx + M.cos(pa) * st.R, py0 = st.cy + M.sin(pa) * st.R;
      var nx = -M.sin(pa), ny = M.cos(pa), wob = 0.6 + 0.4 * M.sin(time * 14);
      ctx.save(); ctx.globalAlpha = 0.22 * wob; ctx.fillStyle = COL.green;
      ctx.beginPath(); ctx.moveTo(px0 + nx * 13, py0 + ny * 13); ctx.lineTo(s.x + nx * 5, s.y + ny * 5); ctx.lineTo(s.x - nx * 5, s.y - ny * 5); ctx.lineTo(px0 - nx * 13, py0 - ny * 13); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    var halo = S.phase === 'docked' ? COL.green : near ? (ok && rd.inPort ? COL.green : ok ? COL.cyan : COL.pink) : null;
    drawShip(g, ctx, s, 1, halo);
  }

  function bar(ctx, x, y, w, h, frac, limFrac, color, label, val) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    if (limFrac != null) { ctx.fillStyle = 'rgba(163,230,53,0.22)'; TA.rrect(ctx, x, y, w * limFrac, h, h / 2); ctx.fill(); }
    var f = C(frac, 0, 1);
    if (f > 0) { ctx.fillStyle = color; TA.rrect(ctx, x, y, M.max(h, w * f), h, h / 2); ctx.fill(); }
    if (limFrac != null) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w * limFrac - 1, y - 3, 2, h + 6); }
    if (label) TA.text(ctx, label, x, y - 7, 9.5, '#9aa3c7', 'left', '700');
    if (val) TA.text(ctx, val, x + w, y - 7, 9.5, '#dfe6ff', 'right', '800');
  }

  function drawTop(g, ctx) {
    if (!S || !S.st) return;
    var st = S.st, s = S.s;
    /* HUD strip */
    ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = 'rgba(139,92,246,0.35)'; ctx.fillRect(0, TOP - 1, W, 1);
    var cap = capOf(st);
    var frac = S.phase === 'docked' ? TA.lerp(S.refill / cap, 1, TA.ease(S.phT / 1.2)) : s.fuel / cap;
    var fc = frac < 0.25 ? (M.sin(g.t * 10) > 0 ? COL.pink : '#ff9fcf') : frac < 0.5 ? COL.gold : COL.cyan;
    bar(ctx, 12, 26, 150, 9, frac, null, fc, 'FUEL', M.ceil(frac * cap) + '');
    /* hull pips */
    TA.text(ctx, 'HULL', 180, 19, 9.5, '#9aa3c7', 'left', '700');
    for (var i = 0; i < 3; i++) {
      ctx.fillStyle = i < S.hull ? COL.green : 'rgba(255,255,255,0.12)';
      TA.rrect(ctx, 180 + i * 15, 26, 12, 9, 3); ctx.fill();
    }
    var lab = S.daily ? 'STATION ' + M.min(DAILY_N, S.docks + (S.phase === 'docked' ? 0 : 1)) + '/' + DAILY_N : 'STATION ' + (S.docks + (S.phase === 'docked' ? 0 : 1));
    TA.text(ctx, lab, W - 12, 19, 11, '#dfe6ff', 'right', '800');
    var spin = M.abs(st.w) * 60 / TAU;
    TA.text(ctx, 'spin ' + spin.toFixed(1) + ' rpm' + (st.rings.length ? ' · debris' : ''), W - 12, 34, 9.5, '#9aa3c7', 'right', '600');

    /* docking gauge (when close) */
    if (S.phase === 'fly' || S.phase === 'docked') {
      var rd = readout(s, st, st.t), show = S.phase === 'fly' && rd.dist < 110;
      if (show) {
        var gy = GAUGE_Y, a = C(1 - rd.dist / 110, 0, 1) * 0.9 + 0.1;
        ctx.save(); ctx.globalAlpha = M.min(1, a * 1.6);
        ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, 8, gy, W - 16, 34, 10); ctx.fill();
        var sMax = st.vmax * 2, fast = rd.rel > st.vmax, bad = rd.nose > st.amax;
        bar(ctx, 20, gy + 21, 160, 7, rd.rel / sMax, st.vmax / sMax, fast ? COL.pink : COL.green, 'SPEED', M.round(rd.rel) + ' / ' + M.round(st.vmax));
        var aMax = M.PI / 2;
        bar(ctx, 220, gy + 21, 160, 7, rd.nose / aMax, st.amax / aMax, bad ? COL.pink : COL.green, 'NOSE ANGLE', M.round(rd.nose * 57.3) + '° / ' + M.round(st.amax * 57.3) + '°');
        ctx.restore();
      }
    }
    /* touch pads */
    var pressed = { 0: false, 1: false, 2: false };
    for (var id in pads) pressed[pads[id]] = true;
    var showPads = S.phase === 'fly' && (S.shownPads > 0 || Object.keys(pads).length);
    if (showPads) {
      var y0 = H - 58;
      padGlyph(ctx, 34, y0, 0, pressed[0] || S.ctl.L && !S.ctl.R, S.shownPads > 0);
      padGlyph(ctx, W - 34, y0, 1, pressed[1] || S.ctl.R && !S.ctl.L, S.shownPads > 0);
      padGlyph(ctx, W / 2, y0 + 26, 2, pressed[2] || S.ctl.L && S.ctl.R, S.shownPads > 0);
    }
    if (S.callout && S.callout.t > 0 && S.phase !== 'dead' && g.state() === 'play') {
      var ca = C(S.callout.t / 0.5, 0, 1) * C((5 - S.callout.t) / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = ca;
      /* mark each ring's gap with a pulsing green arc */
      var pt = st.t, pul = 0.5 + 0.5 * M.sin(g.t * 6);
      for (var ri = 0; ri < st.rings.length; ri++) {
        var rg = st.rings[ri];
        for (var kk = 0; kk < rg.n; kk++) {
          if (rg.ks.indexOf(kk) >= 0) continue;
          var ga = rg.ph + rg.wd * pt + TAU * kk / rg.n, span = M.PI / rg.n * 0.55;
          ctx.strokeStyle = COL.green; ctx.lineWidth = 4 + pul * 3; ctx.globalAlpha = ca * (0.45 + 0.4 * pul);
          ctx.beginPath(); ctx.arc(st.cx, st.cy, rg.rad, ga - span, ga + span); ctx.stroke();
        }
      }
      ctx.globalAlpha = ca;
      var cy0 = H - 140;
      ctx.fillStyle = 'rgba(8,10,18,0.84)'; TA.rrect(ctx, 18, cy0, W - 36, 56, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(244,114,182,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.callout.title, W / 2, cy0 + 18, 15, COL.pink, 'center', '900');
      TA.text(ctx, S.callout.sub, W / 2, cy0 + 39, 12, '#dfe6ff', 'center', '700');
      ctx.restore();
    }
    if (S.bannerT > 0 && S.phase !== 'dead' && g.state() === 'play') {
      var ba = C(S.bannerT / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha = ba;
      TA.text(ctx, S.banner, W / 2, H * 0.72, 24, '#ffffff', 'center', '900');
      var sub = S.docks === 0 ? 'Fly in gently through the lit port, nose first' : 'Fuel ' + M.round(capOf(st)) + (capOf(st) > st.A ? ' (extra while you learn)' : '') + (st.rings.length ? ' · watch the debris' : '');
      TA.text(ctx, sub, W / 2, H * 0.72 + 24, 12, COL.cyan, 'center', '700');
      ctx.restore();
    }
    if (S.phase === 'docked' && S.dockInfo) {
      var di = S.dockInfo, k = TA.ease(S.phT / 0.4);
      ctx.save(); ctx.globalAlpha = k;
      ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, W / 2 - 110, H * 0.52, 220, 96, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(163,230,53,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, 'Station ' + di.base + '   Fuel left +' + di.fuel, W / 2, H * 0.52 + 22, 12, '#dfe6ff', 'center', '700');
      TA.text(ctx, 'Quick +' + di.time + (di.soft ? '   Soft touch +' + di.soft : ''), W / 2, H * 0.52 + 42, 12, '#dfe6ff', 'center', '700');
      TA.text(ctx, '+' + di.pts, W / 2, H * 0.52 + 72, 24, COL.gold, 'center', '900');
      if (S.repaired) TA.text(ctx, 'Hull repaired', W / 2, H * 0.52 + 110, 12, COL.green, 'center', '800');
      ctx.restore();
    }
    if (S.s.fuel <= 0 && S.phase === 'fly') {
      TA.text(ctx, 'NO FUEL · DRIFTING ' + M.max(0, M.ceil(5 - S.dry)), W / 2, TOP + 52, 13, COL.pink, 'center', '900');
    }
  }
  function padGlyph(ctx, x, y, which, on, hint) {
    ctx.save();
    ctx.globalAlpha = on ? 0.9 : hint ? 0.35 : 0.18;
    ctx.fillStyle = on ? (which === 0 ? COL.pink : which === 1 ? COL.gold : COL.cyan) : 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(x, y, which === 2 ? 15 : 22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#080A12';
    ctx.beginPath();
    if (which === 0) { ctx.moveTo(x - 8, y); ctx.lineTo(x + 6, y - 9); ctx.lineTo(x + 6, y + 9); }
    else if (which === 1) { ctx.moveTo(x + 8, y); ctx.lineTo(x - 6, y - 9); ctx.lineTo(x - 6, y + 9); }
    else { ctx.moveTo(x, y - 7); ctx.lineTo(x - 7, y + 5); ctx.lineTo(x + 7, y + 5); }
    ctx.fill();
    ctx.restore();
  }

  if (DEBUG) {
    window.__orbitDock = function () { return S; };
    window.__orbitDockAPI = {
      physStep: physStep, pilot: pilot, makePilot: makePilot, fly: fly, prove: prove, station: station, maker: maker, makerWork: makerWork, genStation: genStation,
      params: params, readout: readout, spawnState: spawnState, VARIANTS: VARIANTS, DT: DT, MARGIN: MARGIN, DAILY_LV: DAILY_LV, pads: function () { return pads; }
    };
  }

  TA.run({
    slug: 'orbit-dock', width: W, height: H, maxScale: 1.25,
    coachAt: 0.13,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Stations shrink, spin faster and gather debris, forever. Fuel resets at each dock.' },
      { id: 'daily', label: "Today's run", hint: 'The same 6 stations for everyone today. Score from fuel left and time.' }
    ],
    seedSalt: 43,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.demoT += dt;
      if (S.phase === 'dead') { S.phT += dt; return; }
      if (g.state() === 'ready' && S.st) { S.st.t = (S.st.t || 0) + dt; }
    },
    key: function () {},
    onMode: function (g) { newRun(g); }
  });
})();
