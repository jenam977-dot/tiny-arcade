/* Cue Spark — neon cue sports on a table that fits a phone held upright.
   Drag back from anywhere to aim and set power (the guide shows the first
   contact), let go to shoot. Ten stages: trick shots with a shot limit and
   short frames against computer rivals, with one new thing at a time (called
   pockets, rivals, spin, pockets that close, bumpers, a sliding bar), ending
   in a Championship Final; Endless goes on with encore stages after it.
   Every trick-shot layout is one the game's own search has solved, so none
   is impossible. Physics: fixed 1/600 s steps (no tunnelling), elastic ball
   collisions, cushions with pocket jaws, rolling friction. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 700, TAU = Math.PI * 2, DEG = Math.PI / 180;
  var C = TA.clamp;
  /* ---------- table ---------- */
  var RB = 10, L = 40, RR = 360, T = 100, B = 620, MY = 360;
  var VMAX = 1300, SUB = 1 / 600, DECEL = 230, DRAG = 0.32;
  var E_BALL = 0.95, E_CUSH = 0.76, E_GATE = 0.62, MAXT = 14;
  var SPIN_K = 0.55, SPIN_FADE = 700, BUMP_R = 15, MOVER_R = 6;
  var POCK = [
    { x: L - 3, y: T - 3, r: 19, name: 'top left' },
    { x: RR + 3, y: T - 3, r: 19, name: 'top right' },
    { x: L - 7, y: MY, r: 17, name: 'left side' },
    { x: RR + 7, y: MY, r: 17, name: 'right side' },
    { x: L - 3, y: B + 3, r: 19, name: 'bottom left' },
    { x: RR + 3, y: B + 3, r: 19, name: 'bottom right' }
  ];
  /* aim points the planner tries for each pocket (centre line and along each rail) */
  var AIMS = [
    [[L + 1, T + 1], [L - 6, T + 8], [L + 8, T - 6]],
    [[RR - 1, T + 1], [RR + 6, T + 8], [RR - 8, T - 6]],
    [[L - 3, MY], [L - 3, MY - 5], [L - 3, MY + 5]],
    [[RR + 3, MY], [RR + 3, MY - 5], [RR + 3, MY + 5]],
    [[L + 1, B - 1], [L - 6, B - 8], [L + 8, B + 6]],
    [[RR - 1, B - 1], [RR + 6, B - 8], [RR - 8, B + 6]]
  ];
  function seg(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return [x1, y1, x2, y2, dx, dy, dx * dx + dy * dy]; }
  var M = 26, SM = 19;
  var SEGS = [
    seg(L + M, T, RR - M, T), seg(L + M, B, RR - M, B),
    seg(L, T + M, L, MY - SM), seg(L, MY + SM, L, B - M),
    seg(RR, T + M, RR, MY - SM), seg(RR, MY + SM, RR, B - M),
    seg(L + M, T, L + 8, T - 18), seg(L, T + M, L - 18, T + 8),
    seg(RR - M, T, RR - 8, T - 18), seg(RR, T + M, RR + 18, T + 8),
    seg(L + M, B, L + 8, B + 18), seg(L, B - M, L - 18, B - 8),
    seg(RR - M, B, RR - 8, B + 18), seg(RR, B - M, RR + 18, B - 8),
    seg(L, MY - SM, L - 14, MY - 14), seg(L, MY + SM, L - 14, MY + 14),
    seg(RR, MY - SM, RR + 14, MY - 14), seg(RR, MY + SM, RR + 14, MY + 14)
  ];
  var NSEG = SEGS.length;
  var GATES = [seg(L + M, T, L, T + M), seg(RR - M, T, RR, T + M), seg(L, MY - SM, L, MY + SM), seg(RR, MY - SM, RR, MY + SM), seg(L + M, B, L, B - M), seg(RR - M, B, RR, B - M)];
  var GPAT = [[0, 5], [1, 4], [2, 3]];
  var PMX = [1, 0, 3, 2, 5, 4], PMY = [4, 5, 2, 3, 0, 1];
  var FRAME_BUMPS = [{ x: 128, y: 262, r: BUMP_R }, { x: 272, y: 262, r: BUMP_R }, { x: 200, y: 478, r: BUMP_R }];

  function ball(n, x, y) { return { n: n, x: x, y: y, vx: 0, vy: 0, on: true, pk: -1, cush: 0, q: [0, 0, 1] }; }
  function makeTable(lay, mir) {
    var fx = mir & 1, fy = mir & 2;
    var X = function (x) { return fx ? W - x : x; }, Y = function (y) { return fy ? (T + B) - y : y; };
    var tb = { balls: [ball(0, X(lay.cue.x), Y(lay.cue.y))], bumpers: [], mover: null, gates: !!lay.gates, pmap: [0, 1, 2, 3, 4, 5], shotIdx: 0, t: 0, potted: [], closed: [] };
    lay.balls.forEach(function (b, i) { tb.balls.push(ball(i + 1, X(b.x), Y(b.y))); });
    (lay.bumpers || []).forEach(function (u) { tb.bumpers.push({ x: X(u.x), y: Y(u.y), r: u.r || BUMP_R }); });
    if (lay.mover) { var m = lay.mover; tb.mover = { cx: X(m.cx), y: Y(m.y), A: fx ? -m.A : m.A, w: m.w, hw: m.hw, ph: m.ph, x: 0 }; tb.mover.x = tb.mover.cx + tb.mover.A * Math.sin(m.ph); }
    tb.pmap = tb.pmap.map(function (k) { if (fx) k = PMX[k]; if (fy) k = PMY[k]; return k; });
    tb.closed = closedOf(tb);
    return tb;
  }
  function closedOf(tb) {
    if (!tb.gates) return [];
    var p = GPAT[tb.shotIdx % 3];
    return [tb.pmap[p[0]], tb.pmap[p[1]]];
  }
  function cloneTable(tb) {
    var m = tb.mover;
    return {
      balls: tb.balls.map(function (b) { return { n: b.n, x: b.x, y: b.y, vx: b.vx, vy: b.vy, on: b.on, pk: b.pk, cush: 0, q: b.q }; }),
      bumpers: tb.bumpers, mover: m ? { cx: m.cx, y: m.y, A: m.A, w: m.w, hw: m.hw, ph: m.ph, x: m.x } : null,
      gates: tb.gates, pmap: tb.pmap, shotIdx: tb.shotIdx, t: 0, potted: [], closed: tb.closed.slice()
    };
  }
  function launch(tb, ang, pow, spin) {
    var cue = tb.balls[0], sp = C(pow, 0.02, 1) * VMAX;
    cue.vx = Math.cos(ang) * sp; cue.vy = Math.sin(ang) * sp;
    tb.spin = spin || 0; tb.first = -1; tb.cueDist = 0; tb.scratch = false; tb.potted = []; tb.t = 0;
    tb.balls.forEach(function (b) { b.cush = 0; });
    tb.closed = closedOf(tb);
    tb.segs = SEGS.concat(tb.closed.map(function (k) { return GATES[k]; }));
  }
  function moving(tb) {
    var bs = tb.balls;
    for (var i = 0; i < bs.length; i++) if (bs[i].on && (bs[i].vx || bs[i].vy)) return true;
    return false;
  }
  function pot(tb, a, k, hk) {
    a.on = false; a.pk = k; a.vx = a.vy = 0;
    tb.potted.push({ n: a.n, k: k, bank: a.cush > 0 });
    if (a.n === 0) tb.scratch = true;
    if (hk && hk.pot) hk.pot(a, k);
  }
  /* one fixed physics step; returns false when nothing moves */
  function stepTable(tb, dt, hk) {
    if (!moving(tb)) return false;
    var bs = tb.balls, n = bs.length, i, j, k, a, b, dx, dy, d2, d, nx, ny, vn, s;
    tb.t += dt;
    var mv = tb.mover, mvx = 0;
    if (mv) { mv.ph += mv.w * dt; mv.x = mv.cx + mv.A * Math.sin(mv.ph); mvx = mv.A * mv.w * Math.cos(mv.ph); }
    for (i = 0; i < n; i++) {
      a = bs[i];
      if (!a.on || (!a.vx && !a.vy)) continue;
      a.x += a.vx * dt; a.y += a.vy * dt;
      s = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
      if (i === 0 && tb.first < 0) tb.cueDist += s * dt;
      var ns = (s - DECEL * dt) * (1 - DRAG * dt);
      if (ns < 3) { a.vx = 0; a.vy = 0; } else { a.vx *= ns / s; a.vy *= ns / s; }
    }
    /* pockets */
    var cl = tb.closed;
    for (i = 0; i < n; i++) {
      a = bs[i];
      if (!a.on) continue;
      for (k = 0; k < 6; k++) {
        if (cl.length && (cl[0] === k || cl[1] === k)) continue;
        var P = POCK[k]; dx = a.x - P.x; dy = a.y - P.y;
        if (dx * dx + dy * dy < P.r * P.r) { pot(tb, a, k, hk); break; }
      }
      if (a.on && (a.x < L - 13 || a.x > RR + 13 || a.y < T - 13 || a.y > B + 13)) {
        var bk = 0, bd = 1e9;
        for (k = 0; k < 6; k++) { var q = POCK[k], dd = (a.x - q.x) * (a.x - q.x) + (a.y - q.y) * (a.y - q.y); if (dd < bd) { bd = dd; bk = k; } }
        pot(tb, a, bk, hk);
      }
    }
    /* balls */
    var D = 2 * RB, D2 = D * D;
    for (i = 0; i < n; i++) {
      a = bs[i];
      if (!a.on) continue;
      for (j = i + 1; j < n; j++) {
        b = bs[j];
        if (!b.on || (!a.vx && !a.vy && !b.vx && !b.vy)) continue;
        dx = b.x - a.x; dy = b.y - a.y;
        if (dx > D || dx < -D || dy > D || dy < -D) continue;
        d2 = dx * dx + dy * dy;
        if (d2 >= D2 || d2 === 0) continue;
        d = Math.sqrt(d2); nx = dx / d; ny = dy / d;
        var ov = (D - d) / 2;
        a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (vn > 0) {
          var pvx = a.vx, pvy = a.vy, jm = (1 + E_BALL) * vn / 2;
          a.vx -= jm * nx; a.vy -= jm * ny; b.vx += jm * nx; b.vy += jm * ny;
          if (i === 0 && tb.first < 0) {
            tb.first = b.n;
            var ps = Math.sqrt(pvx * pvx + pvy * pvy);
            if (tb.spin && ps > 0) { var f = SPIN_K * tb.spin * Math.exp(-tb.cueDist / SPIN_FADE); a.vx += pvx * f; a.vy += pvy * f; }
          }
          if (hk && hk.ball) hk.ball(a, b, vn);
        }
      }
    }
    /* cushions, gates, bumpers, the sliding bar */
    var segs = tb.segs, ns2 = segs.length, R2 = RB * RB;
    for (i = 0; i < n; i++) {
      a = bs[i];
      if (!a.on) continue;
      var edge = a.x < L + 22 || a.x > RR - 22 || a.y < T + 22 || a.y > B - 22 || ((a.x < L + 40 || a.x > RR - 40) && (a.y < T + 40 || a.y > B - 40));
      if (edge) {
        for (k = 0; k < ns2; k++) {
          var sg = segs[k];
          var t = ((a.x - sg[0]) * sg[4] + (a.y - sg[1]) * sg[5]) / sg[6];
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          var qx = sg[0] + sg[4] * t, qy = sg[1] + sg[5] * t;
          dx = a.x - qx; dy = a.y - qy; d2 = dx * dx + dy * dy;
          if (d2 >= R2 || d2 === 0) continue;
          d = Math.sqrt(d2); nx = dx / d; ny = dy / d;
          a.x = qx + nx * RB; a.y = qy + ny * RB;
          vn = a.vx * nx + a.vy * ny;
          if (vn < 0) {
            var e = k >= NSEG ? E_GATE : E_CUSH;
            a.vx -= (1 + e) * vn * nx; a.vy -= (1 + e) * vn * ny;
            var vt = -a.vx * ny + a.vy * nx;
            a.vx -= 0.04 * vt * -ny; a.vy -= 0.04 * vt * nx;
            if (k < 6) a.cush++;
            if (hk && hk.cush) hk.cush(a, -vn, k);
          }
        }
      }
      var bu = tb.bumpers;
      for (k = 0; k < bu.length; k++) {
        var u = bu[k], rr = RB + u.r;
        dx = a.x - u.x; dy = a.y - u.y; d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        d = Math.sqrt(d2); nx = dx / d; ny = dy / d;
        a.x = u.x + nx * rr; a.y = u.y + ny * rr;
        vn = a.vx * nx + a.vy * ny;
        if (vn < 0) {
          a.vx -= 2 * vn * nx; a.vy -= 2 * vn * ny;
          if (vn < -30) { a.vx += nx * 120; a.vy += ny * 120; }
          s = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
          if (s > VMAX) { a.vx *= VMAX / s; a.vy *= VMAX / s; }
          if (hk && hk.bump) hk.bump(a, k, -vn);
        }
      }
      if (mv) {
        var mx = a.x < mv.x - mv.hw ? mv.x - mv.hw : a.x > mv.x + mv.hw ? mv.x + mv.hw : a.x;
        dx = a.x - mx; dy = a.y - mv.y; d2 = dx * dx + dy * dy;
        var mr = RB + MOVER_R;
        if (d2 < mr * mr && d2 > 0) {
          d = Math.sqrt(d2); nx = dx / d; ny = dy / d;
          a.x = mx + nx * mr; a.y = mv.y + ny * mr;
          var rvx = a.vx - mvx, rvy = a.vy;
          vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            rvx -= 1.8 * vn * nx; rvy -= 1.8 * vn * ny;
            a.vx = rvx + mvx; a.vy = rvy;
            if (hk && hk.mover) hk.mover(a, -vn);
          }
        }
      }
    }
    if (tb.t > MAXT) for (i = 0; i < n; i++) { bs[i].vx = 0; bs[i].vy = 0; }
    return true;
  }
  function simShot(tb0, ang, pow, spin) {
    var tb = cloneTable(tb0);
    launch(tb, ang, pow, spin);
    while (stepTable(tb, SUB)) { /* run to rest */ }
    tb.shotIdx = tb0.shotIdx + 1;
    tb.closed = closedOf(tb);
    return tb;
  }
  function targetsLeft(tb) { var c = 0; for (var i = 1; i < tb.balls.length; i++) if (tb.balls[i].on) c++; return c; }

  /* ---------- planning: used by the rivals, the trick-shot search and the tests ---------- */
  function clearPath(tb, x1, y1, x2, y2, skipA, skipB) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, i, b, t, px, py, lim = (2 * RB - 1) * (2 * RB - 1);
    for (i = 1; i < tb.balls.length; i++) {
      b = tb.balls[i];
      if (!b.on || b.n === skipA || b.n === skipB) continue;
      t = C(((b.x - x1) * dx + (b.y - y1) * dy) / l2, 0, 1); px = x1 + dx * t - b.x; py = y1 + dy * t - b.y;
      if (px * px + py * py < lim) return false;
    }
    for (i = 0; i < tb.bumpers.length; i++) {
      b = tb.bumpers[i]; var rr = (RB + b.r) * (RB + b.r);
      t = C(((b.x - x1) * dx + (b.y - y1) * dy) / l2, 0, 1); px = x1 + dx * t - b.x; py = y1 + dy * t - b.y;
      if (px * px + py * py < rr) return false;
    }
    return true;
  }
  function directCands(tb) {
    var cue = tb.balls[0], out = [], cl = closedOf(tb);
    for (var i = 1; i < tb.balls.length; i++) {
      var b = tb.balls[i];
      if (!b.on) continue;
      for (var k = 0; k < 6; k++) {
        if (cl.indexOf(k) > -1) continue;
        for (var m = 0; m < 3; m++) {
          var ap = AIMS[k][m], dx = ap[0] - b.x, dy = ap[1] - b.y, d2 = Math.sqrt(dx * dx + dy * dy);
          var ux = dx / d2, uy = dy / d2, gx = b.x - ux * 2 * RB, gy = b.y - uy * 2 * RB;
          var cx = gx - cue.x, cy = gy - cue.y, d1 = Math.sqrt(cx * cx + cy * cy);
          if (d1 < 1) continue;
          var cos = (cx * ux + cy * uy) / d1;
          if (cos < 0.17) continue;
          if (!clearPath(tb, cue.x, cue.y, gx, gy, b.n, -1)) continue;
          if (!clearPath(tb, b.x, b.y, ap[0], ap[1], b.n, -1)) continue;
          var vb = Math.sqrt(2 * DECEL * (d2 + 30) + 3600), vi = vb / (cos * (1 + E_BALL) / 2), v0 = Math.sqrt(vi * vi + 2 * DECEL * d1);
          out.push({ a: Math.atan2(cy, cx), p: v0 / VMAX, ball: b.n, pk: k, cut: Math.acos(Math.min(1, cos)), d: d1 + d2, m: m });
        }
      }
    }
    return out;
  }
  var PF = [1.25, 1.7, 2.3];
  function expand(tb, opt) {
    var list = [], dc = directCands(tb), spins = opt.spins || [0];
    dc.forEach(function (c) {
      var pf = opt.pf || PF;
      pf.forEach(function (f) { spins.forEach(function (s) { list.push({ a: c.a, p: C(c.p * f, 0.1, 1), s: s, ball: c.ball, pk: c.pk, cut: c.cut, d: c.d }); }); });
    });
    if (opt.wide) {
      for (var i = 0; i < opt.wide; i++) {
        var a = i / opt.wide * TAU;
        [0.45, 0.75, 1].forEach(function (p) { list.push({ a: a, p: p, s: 0, ball: -1, pk: -1, cut: 1.2, d: 600 }); });
      }
    }
    return list;
  }
  /* depth-first search for a way to sink every ball within `shots` */
  function solve(tb, shots, opt, depth) {
    opt.sims = opt.sims || 0; depth = depth || 0;
    if (targetsLeft(tb) === 0) return [];
    if (shots <= 0 || opt.sims > (opt.budget || 1e9)) return null;
    var passes = opt.wide ? [{ spins: opt.spins, pf: opt.pf }, { spins: opt.spins, pf: opt.pf, wide: opt.wide }] : [{ spins: opt.spins, pf: opt.pf }];
    for (var pi = 0; pi < passes.length; pi++) {
      var cands = expand(tb, passes[pi]);
      if (pi === 1) cands = cands.filter(function (c) { return c.ball < 0; });
      var res = [];
      for (var i = 0; i < cands.length; i++) {
        var c = cands[i], r = simShot(tb, c.a, c.p, c.s);
        opt.sims++;
        if (r.scratch) continue;
        var pc = r.potted.length;
        if (!pc) continue;
        res.push({ c: c, r: r, pc: pc });
        if (pc >= targetsLeft(tb) && depth === 0 && opt.quick) break;
      }
      res.sort(function (x, y) { return y.pc - x.pc || x.c.cut - y.c.cut; });
      var seen = {};
      var K = opt.k || 3, tried = 0;
      for (i = 0; i < res.length && tried < K; i++) {
        var key = res[i].r.balls.map(function (b) { return b.on ? 1 : 0; }).join('') + '|' + res[i].c.ball;
        if (seen[key] && seen[key] > 1) continue;
        seen[key] = (seen[key] || 0) + 1; tried++;
        if (res[i].pc >= targetsLeft(tb)) return [res[i].c];
        var sub = solve(res[i].r, shots - 1, opt, depth + 1);
        if (sub) return [res[i].c].concat(sub);
      }
    }
    return null;
  }

  /* ---------- layouts ---------- */
  function farFromPockets(x, y, d) { for (var k = 0; k < 6; k++) if (Math.hypot(x - POCK[k].x, y - POCK[k].y) < d) return false; return true; }
  function fits(p, lay, sep) {
    if (p.x < L + RB + 4 || p.x > RR - RB - 4 || p.y < T + RB + 4 || p.y > B - RB - 4) return false;
    if (!farFromPockets(p.x, p.y, 40)) return false;
    var all = lay.balls.concat(lay.cue ? [lay.cue] : []);
    for (var i = 0; i < all.length; i++) if (Math.hypot(p.x - all[i].x, p.y - all[i].y) < sep) return false;
    for (i = 0; i < (lay.bumpers || []).length; i++) { var u = lay.bumpers[i]; if (Math.hypot(p.x - u.x, p.y - u.y) < RB + u.r + 14) return false; }
    if (lay.mover && Math.abs(p.y - lay.mover.y) < 26) return false;
    return true;
  }
  function genLayout(tpl, seed) {
    var r = TA.rng(seed * 2654435761 + 17), lay, tries = 0;
    for (;;) {
      tries++;
      lay = { balls: [], cue: null, bumpers: [], mover: null, gates: false };
      var ok = true, i, p;
      if (tpl === 'first') {
        var k = r.pick([0, 1, 0, 1, 2, 3]), P = POCK[k];
        var inA = k === 0 ? 45 : k === 1 ? 135 : k === 2 ? 0 : 180;
        var a1 = (inA + r.range(-22, 22)) * DEG, d1 = r.range(70, 125);
        var bx = P.x + Math.cos(a1) * d1, by = P.y + Math.sin(a1) * d1;
        var a2 = a1 + r.range(-14, 14) * DEG, d2 = r.range(130, 200);
        lay.balls.push({ x: bx, y: by });
        lay.cue = { x: bx + Math.cos(a2) * d2, y: by + Math.sin(a2) * d2 };
        ok = fits(lay.balls[0], { balls: [], cue: lay.cue }, 2 * RB + 30) && fits(lay.cue, { balls: [] }, 0);
      } else if (tpl === 'spin') {
        /* a straight shot up the table into a top corner, a second ball low by a bottom corner:
           draw brings the cue ball back down to it */
        var kk = r.pick([0, 1]), Q = POCK[kk], aIn = (kk === 0 ? 45 : 135) + r.range(-14, 14);
        var dA = r.range(90, 150), dC = r.range(90, 130);
        var b1 = { x: Q.x + Math.cos(aIn * DEG) * dA, y: Q.y + Math.sin(aIn * DEG) * dA };
        var cu = { x: Q.x + Math.cos(aIn * DEG) * (dA + dC), y: Q.y + Math.sin(aIn * DEG) * (dA + dC) };
        var kb = r.pick([4, 5]), PB = POCK[kb];
        var b2 = { x: kb === 4 ? L + r.range(40, 150) : RR - r.range(40, 150), y: B - r.range(12, 40) };
        lay.balls.push(b1, b2); lay.cue = cu;
        ok = fits(b1, { balls: [], cue: cu }, 2 * RB + 20) && fits(cu, { balls: [] }, 0) && fits(b2, { balls: [b1], cue: cu }, 60) && PB;
      } else {
        var nb = tpl === 'pair' ? 2 : 3;
        if (tpl === 'gates') lay.gates = true;
        if (tpl === 'bump') {
          var nbu = r.pick([2, 3, 3]);
          for (i = 0; i < 60 && lay.bumpers.length < nbu; i++) {
            p = { x: r.range(L + 70, RR - 70), y: r.range(T + 120, B - 140), r: BUMP_R };
            if (lay.bumpers.every(function (u) { return Math.hypot(u.x - p.x, u.y - p.y) > 95; })) lay.bumpers.push(p);
          }
        }
        if (tpl === 'slide') lay.mover = { cx: 200, y: MY + r.pick([-60, 0, 60]), A: 95, w: 1.7, hw: 38, ph: r.range(0, TAU) };
        lay.cue = { x: r.range(L + 40, RR - 40), y: r.range(MY + 90, B - 50) };
        if (!fits(lay.cue, { balls: [], bumpers: lay.bumpers, mover: lay.mover }, 0)) ok = false;
        for (i = 0; ok && i < nb; i++) {
          var placed = false;
          for (var t2 = 0; t2 < 80 && !placed; t2++) {
            p = { x: r.range(L + 24, RR - 24), y: r.range(T + 24, tpl === 'pair' ? MY + 120 : B - 60) };
            if (fits(p, lay, 2 * RB + 26) && Math.hypot(p.x - lay.cue.x, p.y - lay.cue.y) > 70) { lay.balls.push(p); placed = true; }
          }
          if (!placed) ok = false;
        }
      }
      if (ok || tries > 400) return lay;
    }
  }
  function genRack(seed, nb, feat) {
    var r = TA.rng(seed * 2246822519 + 3), lay;
    for (var tries = 0; tries < 200; tries++) {
      lay = { balls: [], cue: { x: 200 + r.range(-50, 50), y: B - 95 }, bumpers: feat.bumpers ? FRAME_BUMPS.slice() : [], mover: feat.mover ? { cx: 200, y: MY, A: 95, w: 1.7, hw: 38, ph: r.range(0, TAU) } : null, gates: !!feat.gates };
      for (var i = 0; i < 400 && lay.balls.length < nb; i++) {
        var p = { x: r.range(L + 22, RR - 22), y: r.range(T + 22, MY + 150) };
        if (fits(p, lay, 2 * RB + 8) && Math.hypot(p.x - lay.cue.x, p.y - lay.cue.y) > 90) lay.balls.push(p);
      }
      if (lay.balls.length < nb) continue;
      var tb = makeTable(lay, 0);
      /* keep a rack only if the opening player has at least two shots that really pot */
      var c = expand(tb, { pf: PF }), good = 0;
      for (var j = 0; j < c.length && good < 2; j++) { var rr = simShot(tb, c[j].a, c[j].p, 0); if (!rr.scratch && rr.potted.length) good++; }
      if (good >= 2) return lay;
    }
    return lay;
  }
  /* layouts the search has solved (testenv/batch9/cue-break/prove.js), then kept
     only if a strong test player clears them often (curate.js); the game picks
     one and may mirror it, which keeps it solvable */
  var GOOD = {
    first: [12, 6, 7, 8, 11, 1, 5, 16, 17, 18],
    pair: [8, 22, 27, 3, 4, 6, 13],
    spin: [695, 1984, 16152, 16030, 14257, 8599],
    gates: [2, 6, 9, 8, 3],
    bump: [10, 1, 7, 2, 9, 11],
    slide: [2, 3, 1, 4, 5, 10, 6, 7, 9]
  };
  var MIRRORS = { first: [0, 1], pair: [0, 1, 2, 3], spin: [0, 1], gates: [0, 1, 2, 3], bump: [0, 1, 2, 3], slide: [0, 1, 2, 3] };

  /* API for the tests (exposed under ?debug only) */
  var API = { W: W, H: H, RB: RB, L: L, RR: RR, T: T, B: B, MY: MY, POCK: POCK, SUB: SUB, VMAX: VMAX,
    makeTable: makeTable, cloneTable: cloneTable, simShot: simShot, solve: solve, genLayout: genLayout, genRack: genRack,
    directCands: directCands, expand: expand, targetsLeft: targetsLeft, closedOf: closedOf, GOOD: GOOD, MIRRORS: MIRRORS };

  if (/[?&]debug\b/.test(location.search)) window.__cueSpark = function () { return { S: S, API: API, jump: function (i) { S.idx = i; startStage(G, false); } }; };
  var S = null;
  /* ---------- stages ---------- */
  var RIVALS = [
    { name: 'Pip', title: 'the Rookie', col: '#A3E635', sig: 4.6, pw: 0.14, think: 0.9, face: 0 },
    { name: 'Juno', title: 'the Hustler', col: '#F472B6', sig: 3.0, pw: 0.1, think: 1.0, face: 1 },
    { name: 'Vega', title: 'the Bank Ace', col: '#4D8DFF', sig: 2.1, pw: 0.08, think: 1.1, face: 2 },
    { name: 'Onyx', title: 'the Champion', col: '#FFD166', sig: 1.45, pw: 0.06, think: 1.2, face: 3 }
  ];
  var STAGES = [
    { name: 'First Pot', kind: 'trick', tpl: 'first', shots: 3, goal: 'Sink the 1 ball' },
    { name: 'Double Up', kind: 'trick', tpl: 'pair', shots: 4, goal: 'Sink both balls', intro: 'call' },
    { name: 'Frame vs Pip', kind: 'frame', rival: 0, balls: 5, need: 3, feat: {}, intro: 'rival' },
    { name: 'Draw Back', kind: 'trick', tpl: 'spin', shots: 4, goal: 'Sink both balls', intro: 'spin' },
    { name: 'Lockdown', kind: 'trick', tpl: 'gates', shots: 5, goal: 'Clear the table', intro: 'gates' },
    { name: 'Frame vs Juno', kind: 'frame', rival: 1, balls: 5, need: 3, feat: { gates: true } },
    { name: 'Bumper Alley', kind: 'trick', tpl: 'bump', shots: 5, goal: 'Clear the table', intro: 'bumpers' },
    { name: 'Sliding Bar', kind: 'trick', tpl: 'slide', shots: 5, goal: 'Clear the table', intro: 'mover' },
    { name: 'Frame vs Vega', kind: 'frame', rival: 2, balls: 7, need: 4, feat: { bumpers: true, mover: true } },
    { name: 'Championship Final', kind: 'frame', rival: 3, balls: 7, need: 4, feat: { gates: true, bumpers: true }, intro: 'final', final: true }
  ];
  var NST = STAGES.length;
  var INTRO = {
    call: ['CALL A POCKET', 'Tap a pocket before you shoot. Sink a ball there for double points. A ball in any other pocket costs an extra shot.'],
    rival: ['YOUR FIRST RIVAL', 'Take turns with Pip. Sink a ball to shoot again. Every ball you sink counts for you: reach 3 first.'],
    spin: ['NEW: SPIN', 'Tap the spin ball at the bottom right. Draw makes the cue ball come back after it hits; follow makes it run on.'],
    gates: ['NEW: POCKETS CLOSE', 'Pink bars shut two pockets. They move on to the next two after every shot.'],
    bumpers: ['NEW: BUMPERS', 'Round bumpers kick a ball away faster than it came in.'],
    mover: ['NEW: SLIDING BAR', 'The bar slides only while balls roll. The guide shows where it is now.'],
    final: ['THE FINAL', 'Onyx the Champion. Pockets close and bumpers are back. Win this frame for the title.']
  };
  var COLS = ['#ffffff', '#FFD166', '#4D8DFF', '#F472B6', '#8B5CF6', '#FFA53D', '#A3E635', '#35D9F2'];
  var DARK = ['#6b88a8', '#8a5a10', '#16306e', '#7a1f52', '#3b1f7a', '#7a3d08', '#3f6610', '#0d5a68'];

  function stageDef(idx) {
    if (idx < NST) return STAGES[idx];
    var e = idx - NST + 1, r = TA.rng(S.seed + idx * 131);
    if (e % 2 === 1) {
      var tpl = ['gates', 'bump', 'slide'][((e - 1) / 2) % 3];
      return { name: 'Encore ' + e, kind: 'trick', tpl: tpl, shots: e <= 5 ? 5 : 4, goal: 'Clear the table', encore: e };
    }
    var feats = [{ gates: true, bumpers: true }, { bumpers: true, mover: true }, { gates: true, mover: true }, { gates: true, bumpers: true, mover: true }];
    return { name: 'Encore ' + e + ': Rematch', kind: 'frame', rival: 3, balls: 7, need: 4, feat: r.pick(feats), encore: e, sigMul: Math.max(0.4, 1 - 0.1 * (e / 2)) };
  }
  function stageLabel() { return S.idx < NST ? 'STAGE ' + (S.idx + 1) + ' / ' + NST : 'ENCORE ' + (S.idx - NST + 1); }
  function plays() { return TA.store.get('tinyarcade_plays_cue-break', 0) || 0; }

  /* ---------- sound ---------- */
  var sndT = {};
  function lim(k, gap) { var now = clock; if (sndT[k] && now - sndT[k] < gap) return false; sndT[k] = now; return true; }
  var snd = {
    click: function (v) { if (!lim('c', 0.03)) return; var k = C(v / 900, 0.05, 1); TA.tone({ f: 1500 + 900 * k, f2: 900, d: 0.035, type: 'triangle', v: 0.05 + 0.2 * k }); TA.tone({ noise: true, f: 3500, d: 0.03, v: 0.04 + 0.1 * k, hp: true }); },
    thud: function (v) { if (!lim('t', 0.04)) return; var k = C(v / 800, 0.05, 1); TA.tone({ noise: true, f: 700, f2: 200, d: 0.09, v: 0.06 + 0.16 * k }); TA.tone({ f: 120, f2: 70, d: 0.08, type: 'sine', v: 0.05 + 0.1 * k }); },
    strike: function (p) { TA.tone({ noise: true, f: 2600, f2: 900, d: 0.05, v: 0.12 + 0.18 * p, hp: true }); TA.tone({ f: 260 + 200 * p, f2: 140, d: 0.07, type: 'triangle', v: 0.14 }); },
    drop: function (n) { TA.tone({ f: 180, f2: 70, d: 0.18, type: 'sine', v: 0.28 }); TA.tone({ noise: true, f: 900, f2: 150, d: 0.16, v: 0.12, at: 0.02 }); TA.sfx('coin', n); },
    bump: function () { if (!lim('b', 0.05)) return; TA.tone({ f: 330, f2: 1200, d: 0.12, type: 'square', v: 0.11 }); TA.tone({ f: 660, d: 0.08, type: 'triangle', v: 0.1, at: 0.03 }); },
    gate: function () { if (!lim('g', 0.06)) return; TA.tone({ f: 200, f2: 130, d: 0.1, type: 'square', v: 0.13 }); TA.tone({ noise: true, f: 2400, d: 0.06, v: 0.08, hp: true }); },
    bar: function () { if (!lim('m', 0.06)) return; TA.tone({ f: 420, f2: 260, d: 0.09, type: 'sawtooth', v: 0.08 }); },
    scratch: function () { TA.tone({ f: 300, f2: 90, d: 0.4, type: 'sawtooth', v: 0.16 }); TA.tone({ f: 150, f2: 60, d: 0.4, type: 'square', v: 0.08, at: 0.05 }); },
    call: function () { TA.tone({ f: 784, d: 0.07, type: 'triangle', v: 0.14 }); TA.tone({ f: 1175, d: 0.12, type: 'triangle', v: 0.12, at: 0.06 }); },
    spin: function (s) { TA.tone({ f: s > 0 ? 520 : s < 0 ? 330 : 420, f2: s > 0 ? 880 : s < 0 ? 200 : 420, d: 0.1, type: 'triangle', v: 0.13 }); },
    frame: function () { [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.26, type: 'square', v: 0.1, at: i * 0.1 }); TA.tone({ f: TA.note(s, 165), d: 0.3, type: 'triangle', v: 0.1, at: i * 0.1 }); }); },
    champ: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.34, type: 'square', v: 0.1, at: i * 0.11 }); TA.tone({ f: TA.note(s, 196), d: 0.36, type: 'triangle', v: 0.1, at: i * 0.11 }); }); },
    card: function () { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 440), d: 0.2, type: 'triangle', v: 0.12, at: i * 0.08 }); }); },
    rival: function () { TA.tone({ f: 523, f2: 392, d: 0.16, type: 'triangle', v: 0.12 }); }
  };

  /* ---------- run ---------- */
  var clock = 0, G = null;
  function newRun(g) {
    G = g;
    S = {
      idx: 0, def: STAGES[0], hearts: 3, phase: 'card', phT: 0, tb: null, snap: null, layMeta: null,
      shotsLeft: 0, me: 0, them: 0, turn: 'me', rival: null, attempt: 0,
      drag: null, aimA: -Math.PI / 2, aimP: 0.5, kbd: false, spin: 0, called: -1,
      seen: {}, tip: null, banner: null, streak: 0, pots: 0, calledHits: 0, framesWon: 0, tricks: 0,
      sink: [], pflash: [0, 0, 0, 0, 0, 0], rflash: [0, 0, 0, 0, 0, 0], bflash: [0, 0, 0], mflash: 0,
      strike: null, ai: null, rv: null, acc: 0, ff: false, rollWho: 'me', next: null, champion: false,
      seed: Math.floor(g.rng() * 1e9), mood: 0, moodT: 0, firstShot: true, lastPts: 0,
      newbie: g.mode !== 'daily' && plays() <= 2, shotsTaken: 0
    };
    startStage(g, false);
  }
  function startStage(g, retry) {
    var d = stageDef(S.idx); S.def = d;
    if (!retry) S.attempt = 0; else S.attempt++;
    var r = TA.rng(S.seed + S.idx * 7919);
    if (d.kind === 'trick') {
      var list = GOOD[d.tpl], sd = list[Math.floor(r() * list.length)], mir = MIRRORS[d.tpl][Math.floor(r() * MIRRORS[d.tpl].length)];
      if (S.idx === 0 && S.newbie) { sd = list[0]; mir = 0; }
      S.layMeta = { tpl: d.tpl, seed: sd, mir: mir };
      S.tb = makeTable(genLayout(d.tpl, sd), mir);
      S.shotsLeft = d.shots;
    } else {
      var rs = S.seed + S.idx * 7919 + S.attempt * 313;
      S.layMeta = { rack: rs };
      S.tb = makeTable(genRack(rs, d.balls, d.feat), 0);
      S.rival = RIVALS[d.rival];
      S.me = 0; S.them = 0; S.turn = 'me';
      S.aiRng = TA.rng(rs ^ 0x5bd1e995);
    }
    S.called = -1; S.spin = 0; S.drag = null; S.streak = 0; S.ai = null; S.rv = null; S.strike = null;
    S.sink.length = 0; S.bflash = S.tb.bumpers.map(function () { return 0; });
    S.phase = 'card'; S.phT = 0;
    S.cardIntro = !retry && d.intro && !S.seen[d.intro] ? d.intro : null;
    if (S.cardIntro) S.seen[d.intro] = 1;
    S.tip = S.cardIntro && S.cardIntro !== 'final' ? INTRO[S.cardIntro] : null;
    S.cardRetry = retry;
    S.cardDur = S.cardIntro ? 3.2 : retry ? 1.4 : 1.9;
    aimDefault();
    g.stat('lvl', S.idx < NST ? (S.idx + 1) + '/' + NST : 'E' + (S.idx - NST + 1));
    g.stat('lives', S.hearts);
    if (clock > 0.2) snd.card();
  }
  function aimDefault() {
    var tb = S.tb, cue = tb.balls[0], best = null, bd = 1e9;
    for (var i = 1; i < tb.balls.length; i++) { var b = tb.balls[i]; if (!b.on) continue; var d = Math.hypot(b.x - cue.x, b.y - cue.y); if (d < bd) { bd = d; best = b; } }
    if (best) S.aimA = Math.atan2(best.y - cue.y, best.x - cue.x);
  }
  function spinUnlocked() { return S.idx >= 3; }
  function canCall() { return S.idx >= 1; }
  function myTurn() { return S.phase === 'aim'; }

  /* ---------- shooting ---------- */
  function snapshot(tb) { return { balls: tb.balls.map(function (b) { return { x: b.x, y: b.y, on: b.on }; }), ph: tb.mover ? tb.mover.ph : 0 }; }
  function restore(tb, sn) {
    tb.balls.forEach(function (b, i) { var s = sn.balls[i]; b.x = s.x; b.y = s.y; b.on = s.on; b.vx = b.vy = 0; b.pk = -1; });
    if (tb.mover) { tb.mover.ph = sn.ph; tb.mover.x = tb.mover.cx + tb.mover.A * Math.sin(sn.ph); }
  }
  function shoot(g, who, a, p, s) {
    var tb = S.tb;
    S.snap = snapshot(tb);
    launch(tb, a, p, s);
    S.rollWho = who; S.phase = 'roll'; S.phT = 0; S.acc = 0; S.ff = false;
    S.strike = { t: 0, a: a, pull: 10 + p * 46, col: who === 'me' ? '#35D9F2' : S.rival.col };
    S.prev = tb.balls.map(function (b) { return [b.x, b.y]; });
    snd.strike(p);
    var cue = tb.balls[0];
    g.fx.spray(cue.x - Math.cos(a) * 12, cue.y - Math.sin(a) * 12, '#e9feff', 6 + Math.round(p * 8), a + Math.PI, 1.1, 120 + p * 200);
    if (p > 0.85) g.fx.shake(2.5, 0.12);
    if (who === 'me') { S.firstShot = false; S.tip = null; S.shotsTaken++; }
  }
  var LIVE = {
    ball: function (a, b, vn) {
      snd.click(vn);
      if (vn > 260) G.fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', Math.min(8, 2 + vn / 160 | 0), 90 + vn * 0.15, 1.8, 0.25);
    },
    cush: function (a, v, k) { if (v > 50) snd.thud(v); if (k < 6) S.rflash[k] = Math.min(1, S.rflash[k] + v / 600); },
    bump: function (a, k, v) {
      snd.bump(); S.bflash[k] = 1;
      var u = S.tb.bumpers[k]; G.fx.ring(u.x, u.y, '#FFD166', 34, 0.3); G.fx.burst(a.x, a.y, '#FFD166', 6, 160, 2, 0.3);
      if (v > 300) G.fx.shake(2, 0.1);
    },
    mover: function (a, v) { snd.bar(); S.mflash = 1; if (v > 200) G.fx.burst(a.x, a.y, '#35D9F2', 5, 140, 2, 0.25); },
    gate: function () {},
    pot: function (a, k) {
      var P = POCK[k];
      S.sink.push({ n: a.n, x: a.x, y: a.y, px: P.x, py: P.y, t: 0, q: a.q });
      S.pflash[k] = 1;
      if (a.n === 0) { snd.scratch(); G.fx.flash('#ff4f7b', 0.18); }
      else {
        var c = S.tb.potted.length; snd.drop(c);
        G.fx.burst(P.x, P.y, COLS[a.n], 18, 230, 3, 0.6); G.fx.ring(P.x, P.y, COLS[a.n], 46, 0.4); G.fx.shake(3, 0.15); G.buzz(15);
      }
    }
  };
  /* rolling look: rotate each ball's number spot by how far it rolled */
  function rollSpots() {
    var bs = S.tb.balls;
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], pv = S.prev[i];
      if (!pv) continue;
      var dx = b.x - pv[0], dy = b.y - pv[1], d = Math.sqrt(dx * dx + dy * dy);
      pv[0] = b.x; pv[1] = b.y;
      if (d < 0.01 || d > 60 || !b.on) continue;
      var kx = -dy / d, ky = dx / d, an = d / RB, co = Math.cos(an), si = Math.sin(an), q = b.q;
      var dot = kx * q[0] + ky * q[1];
      var cx = ky * q[2], cy = -kx * q[2], cz = kx * q[1] - ky * q[0];
      var nx = q[0] * co + cx * si + kx * dot * (1 - co), ny = q[1] * co + cy * si + ky * dot * (1 - co), nz = q[2] * co + cz * si;
      var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      b.q = [nx / l, ny / l, nz / l];
    }
  }

  function award(g, pts, x, y, col, size) { g.addScore(pts); g.fx.text(x, y, '+' + pts, col || '#FFD166', size || 18); }
  function ptsBase() { return 100 + 10 * Math.min(S.idx, 30); }

  function resolveShot(g) {
    var tb = S.tb, who = S.rollWho, pots = tb.potted.filter(function (p) { return p.n > 0; }), scratch = tb.scratch;
    tb.shotIdx++; tb.closed = closedOf(tb);
    var called = S.called, calledHit = false, wrong = false;
    S.called = -1;
    if (scratch) {
      restore(tb, S.snap); pots = [];
      S.banner = { text: 'SCRATCH', sub: 'The cue ball dropped: shot undone', col: '#ff4f7b', t: 0, dur: 1.3 };
      g.fx.shake(5, 0.25);
    }
    if (who === 'me' && !scratch && called >= 0 && pots.length) { calledHit = pots.some(function (p) { return p.k === called; }); wrong = !calledHit; }
    if (who === 'me' && pots.length) {
      S.streak++;
      var total = 0;
      pots.forEach(function (p, i) {
        var v = ptsBase(), tags = [];
        if (calledHit && p.k === called) { v *= 2; tags.push('CALLED x2'); S.calledHits++; }
        if (p.bank) { v += 60; tags.push('BANK'); }
        if (i > 0) { v += 80; tags.push('DOUBLE'); }
        if (S.streak > 1) v += 25 * (S.streak - 1);
        var P = POCK[p.k], ix = C(P.x, L + 40, RR - 40), iy = C(P.y, T + 30, B - 30) + (P.y < MY ? 30 : -30);
        award(g, v, ix, iy - i * 22, COLS[p.n], 20);
        if (tags.length) g.fx.text(ix, iy - i * 22 + 22, tags.join(' · '), '#ffffff', 12);
        total += v; S.pots++;
      });
      if (S.streak > 1) g.fx.text(W / 2, MY - 40, 'STREAK x' + S.streak, '#A3E635', 16);
      if (calledHit) { snd.call(); g.fx.flash('#FFD166', 0.12); }
    } else if (who === 'me') S.streak = 0;
    if (wrong) {
      S.banner = { text: 'WRONG POCKET', sub: S.def.kind === 'trick' ? 'Not the called pocket: -1 extra shot' : 'Not the called pocket: your turn ends', col: '#FFA53D', t: 0, dur: 1.4 };
      TA.sfx('miss');
    }
    if (S.def.kind === 'trick') {
      S.shotsLeft = Math.max(0, S.shotsLeft - 1 - (wrong ? 1 : 0));
      if (targetsLeft(tb) === 0) return stageClear(g);
      if (S.shotsLeft <= 0) return stageFail(g, 'OUT OF SHOTS', 'Balls left: ' + targetsLeft(tb));
      if (!pots.length && !scratch) TA.sfx('miss');
      return toAim();
    }
    /* frames */
    if (who === 'me') {
      S.me += pots.length;
      if (S.me >= S.def.need) return frameWon(g);
      if (pots.length && !wrong) return toAim();
      if (!scratch && !pots.length) TA.sfx('miss');
      return toRival(g);
    }
    S.them += pots.length;
    if (pots.length) { S.mood = 1; S.moodT = 1.2; }
    if (S.them >= S.def.need) return stageFail(g, 'FRAME LOST', S.rival.name + ' wins ' + S.them + '–' + S.me);
    if (pots.length) return toRival(g);
    S.mood = -1; S.moodT = 1.2;
    return toAim();
  }
  function toAim() { S.phase = 'aim'; S.phT = 0; S.turn = 'me'; S.spin = 0; S.drag = null; if (S.kbd) aimDefault(); }
  function toRival(g) {
    S.phase = 'rival'; S.phT = 0; S.turn = 'rival';
    /* direct pots first, then kicks and banks all round the table, so a
       blocked rival still finds a way and a frame always moves on */
    S.ai = { cands: expand(S.tb, { pf: PF, wide: 30 }), i: 0, best: null, bestV: -1e9 };
    snd.rival();
  }
  function gauss(r) { var u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  function aiStep(g, dt) {
    var ai = S.ai, n = 0;
    while (ai.i < ai.cands.length && n < 14) {
      var c = ai.cands[ai.i++], r = simShot(S.tb, c.a, c.p, c.s); n++;
      var v = r.scratch ? -5000 : r.potted.length * 1000 - c.cut * 220 - c.d * 0.25;
      if (v > ai.bestV) { ai.bestV = v; ai.best = c; }
    }
    if (ai.i >= ai.cands.length && S.phT > S.rival.think && ai.best) {
      var rv = S.rival, sig = rv.sig * (S.def.sigMul || 1), c2 = ai.best;
      var a = c2.a + gauss(S.aiRng) * sig * DEG, p = C(c2.p * (1 + gauss(S.aiRng) * rv.pw), 0.08, 1);
      S.rv = { a: a, p: p, t: 0, from: S.aimA };
      S.phase = 'raim'; S.phT = 0;
    }
  }

  function stageClear(g) {
    var bonus = 250 + 150 * S.shotsLeft;
    S.tricks++;
    S.phase = 'clear'; S.phT = 0;
    S.banner = { text: 'STAGE CLEAR', sub: S.shotsLeft ? 'Bonus +' + bonus + ' (' + S.shotsLeft + ' spare shot' + (S.shotsLeft > 1 ? 's' : '') + ')' : 'Bonus +' + bonus, col: '#A3E635', t: 0, dur: 1.9 };
    award(g, bonus, W / 2, MY + 60, '#A3E635', 24);
    TA.sfx('win'); g.fx.flash('#A3E635', 0.12); confetti(g, 26);
  }
  function frameWon(g) {
    var bonus = 500 + 150 * (S.me - S.them);
    S.framesWon++;
    if (S.def.final) {
      bonus += 2000 + 300 * S.hearts;
      S.champion = true;
      S.phase = 'champ'; S.phT = 0;
      S.banner = { text: 'CHAMPION!', sub: 'You beat Onyx ' + S.me + '–' + S.them + '. Bonus +' + bonus, col: '#FFD166', t: 0, dur: 3.4 };
      snd.champ(); g.fx.flash('#FFD166', 0.3); g.fx.shake(6, 0.4); confetti(g, 80);
    } else {
      S.phase = 'clear'; S.phT = 0;
      S.banner = { text: 'FRAME WON', sub: S.me + '–' + S.them + ' over ' + S.rival.name + '. Bonus +' + bonus, col: '#A3E635', t: 0, dur: 2.1 };
      snd.frame(); g.fx.flash('#A3E635', 0.14); confetti(g, 40);
    }
    S.mood = -1; S.moodT = 3;
    award(g, bonus, W / 2, MY + 60, '#FFD166', 26);
  }
  function stageFail(g, title, sub) {
    S.hearts--;
    g.stat('lives', S.hearts);
    S.phase = 'fail'; S.phT = 0;
    S.banner = { text: title, sub: S.hearts > 0 ? sub + ' · ' + S.hearts + (S.hearts > 1 ? ' lives' : ' life') + ' left' : sub, col: '#ff4f7b', t: 0, dur: 2.0 };
    TA.sfx('hurt'); g.fx.shake(6, 0.3); g.buzz(60);
    if (S.def.kind === 'frame') { S.mood = 1; S.moodT = 3; }
  }
  function confetti(g, n) {
    var cols = ['#FFD166', '#F472B6', '#35D9F2', '#A3E635', '#8B5CF6'];
    for (var i = 0; i < n; i++) g.fx.spray(L + Math.random() * (RR - L), T + 10, cols[i % 5], 1, Math.PI / 2, 1.2, 160 + Math.random() * 160, 260);
  }
  function endRun(g, won) {
    S.phase = 'dead';
    var st = [['Stage', S.idx < NST ? (S.idx + 1) + ' / ' + NST : 'Encore ' + (S.idx - NST + 1)], ['Balls sunk', S.pots], ['Called pots', S.calledHits], ['Frames won', S.framesWon]];
    if (won) g.over({ title: 'Champion!', message: "You won today's Championship with " + S.hearts + (S.hearts === 1 ? ' life' : ' lives') + ' to spare.', stats: st, delay: 900 });
    else g.over({ title: 'Out of lives', message: S.champion ? 'Champion, and ' + (S.idx - NST) + ' encore stages on.' : 'You reached ' + S.def.name + '. ' + (S.idx < NST ? (NST - S.idx - 1) + ' more stage' + (NST - S.idx - 1 === 1 ? '' : 's') + ' to the Final.' : ''), stats: st, delay: 900 });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt; S.phT += dt;
    var i;
    for (i = 0; i < 6; i++) { S.pflash[i] = Math.max(0, S.pflash[i] - dt * 1.6); S.rflash[i] = Math.max(0, S.rflash[i] - dt * 2.5); }
    for (i = 0; i < S.bflash.length; i++) S.bflash[i] = Math.max(0, S.bflash[i] - dt * 3);
    S.mflash = Math.max(0, S.mflash - dt * 3);
    if (S.moodT > 0) { S.moodT -= dt; if (S.moodT <= 0) S.mood = 0; }
    if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.dur && S.phase !== 'clear' && S.phase !== 'fail' && S.phase !== 'champ') S.banner = null; }
    if (S.strike) { S.strike.t += dt; if (S.strike.t > 0.45) S.strike = null; }
    for (i = S.sink.length - 1; i >= 0; i--) { S.sink[i].t += dt; if (S.sink[i].t > 0.5) S.sink.splice(i, 1); }
    keyAim(g, dt);
    var ph = S.phase;
    if (ph === 'card') { if (S.phT > S.cardDur) { S.phase = S.def.kind === 'frame' && S.turn === 'rival' ? 'rival' : 'aim'; S.phT = 0; } }
    else if (ph === 'roll') {
      S.acc += dt * (S.ff ? 3 : 1);
      var steps = 0;
      while (S.acc >= SUB) {
        S.acc -= SUB; steps++;
        if (!stepTable(S.tb, SUB, LIVE)) { S.acc = 0; break; }
      }
      rollSpots();
      if (!moving(S.tb)) { S.phase = 'settle'; S.phT = 0; }
    } else if (ph === 'settle') { if (S.phT > 0.3) resolveShot(g); }
    else if (ph === 'rival') aiStep(g, dt);
    else if (ph === 'raim') {
      S.rv.t += dt;
      if (S.rv.t > 0.95) { var rv = S.rv; S.rv = null; S.aimA = rv.a; shoot(g, 'rival', rv.a, rv.p, 0); }
    } else if (ph === 'clear') { if (S.phT > 2.0) { S.banner = null; S.idx++; startStage(g, false); } }
    else if (ph === 'champ') {
      if (S.phT > 3.4) {
        S.banner = null;
        if (g.mode === 'daily') endRun(g, true);
        else { S.idx++; startStage(g, false); }
      }
    } else if (ph === 'fail') {
      if (S.phT > 2.0) { S.banner = null; if (S.hearts <= 0) endRun(g, false); else startStage(g, true); }
    }
  }
  function keyAim(g, dt) {
    if (S.phase !== 'aim' || S.drag) return;
    var k = g.keys, rot = (k.ShiftLeft || k.ShiftRight) ? 10 : 55;
    if (k.ArrowLeft || k.KeyA) { S.aimA -= rot * DEG * dt; S.kbd = true; }
    if (k.ArrowRight || k.KeyD) { S.aimA += rot * DEG * dt; S.kbd = true; }
    if (k.ArrowUp || k.KeyW) { S.aimP = C(S.aimP + 0.7 * dt, 0.05, 1); S.kbd = true; }
    if (k.ArrowDown || k.KeyS) { S.aimP = C(S.aimP - 0.7 * dt, 0.05, 1); S.kbd = true; }
  }

  /* ---------- guide: first contact along the aim ---------- */
  function rayGuide(tb, a) {
    var cue = tb.balls[0], dx = Math.cos(a), dy = Math.sin(a), best = 1e9, hit = null, i, b;
    for (i = 1; i < tb.balls.length; i++) {
      b = tb.balls[i];
      if (!b.on) continue;
      var ox = b.x - cue.x, oy = b.y - cue.y, pr = ox * dx + oy * dy;
      if (pr <= 0) continue;
      var perp2 = ox * ox + oy * oy - pr * pr, rr = 4 * RB * RB;
      if (perp2 >= rr) continue;
      var t = pr - Math.sqrt(rr - perp2);
      if (t < best) { best = t; hit = { type: 'ball', b: b }; }
    }
    /* cushions, gates, bumpers, bar: march */
    var segs = SEGS.concat(tb.closed.map(function (k) { return GATES[k]; })), step = 2, s, x, y, lim = Math.min(best, 900);
    for (s = 0; s < lim; s += step) {
      x = cue.x + dx * s; y = cue.y + dy * s;
      var found = null;
      for (i = 0; i < segs.length && !found; i++) {
        var sg = segs[i], tt = C(((x - sg[0]) * sg[4] + (y - sg[1]) * sg[5]) / sg[6], 0, 1), qx = sg[0] + sg[4] * tt, qy = sg[1] + sg[5] * tt;
        if ((x - qx) * (x - qx) + (y - qy) * (y - qy) < RB * RB) found = { type: i >= NSEG ? 'gate' : 'cush', nx: (x - qx), ny: (y - qy) };
      }
      for (i = 0; i < tb.bumpers.length && !found; i++) { var u = tb.bumpers[i]; if (Math.hypot(x - u.x, y - u.y) < RB + u.r) found = { type: 'bump', nx: x - u.x, ny: y - u.y }; }
      if (!found && tb.mover) { var mv = tb.mover, mx = C(x, mv.x - mv.hw, mv.x + mv.hw); if (Math.hypot(x - mx, y - mv.y) < RB + MOVER_R) found = { type: 'bar', nx: x - mx, ny: y - mv.y }; }
      if (!found) for (i = 0; i < 6; i++) { if (tb.closed.indexOf(i) > -1) continue; if (Math.hypot(x - POCK[i].x, y - POCK[i].y) < POCK[i].r) { found = { type: 'pocket' }; break; } }
      if (found) { var l = Math.hypot(found.nx || 0, found.ny || 0) || 1; found.nx = (found.nx || 0) / l; found.ny = (found.ny || 0) / l; found.x = x; found.y = y; return found; }
    }
    if (hit) { hit.x = cue.x + dx * best; hit.y = cue.y + dy * best; return hit; }
    return { type: 'none', x: cue.x + dx * lim, y: cue.y + dy * lim };
  }

  /* ---------- drawing ---------- */
  var cache = null;
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, hexA(color, 0.5)); gr.addColorStop(1, hexA(color, 0));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) { ctx.globalAlpha = a == null ? 1 : a; ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
  function buildCache() {
    var c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    var x = c.getContext('2d'); x.scale(2, 2);
    var bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#111522'); bg.addColorStop(0.5, '#080A12'); bg.addColorStop(1, '#111522');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    /* frame */
    TA.rrect(x, L - 30, T - 30, RR - L + 60, B - T + 60, 26);
    var fr = x.createLinearGradient(0, T - 30, 0, B + 30); fr.addColorStop(0, '#1c1f3d'); fr.addColorStop(0.5, '#13162c'); fr.addColorStop(1, '#1c1f3d');
    x.fillStyle = fr; x.fill();
    x.lineWidth = 2; x.strokeStyle = 'rgba(139,92,246,0.75)'; x.stroke();
    TA.rrect(x, L - 25, T - 25, RR - L + 50, B - T + 50, 22); x.lineWidth = 1; x.strokeStyle = 'rgba(139,92,246,0.25)'; x.stroke();
    /* felt */
    var fe = x.createRadialGradient(200, MY, 40, 200, MY, 340); fe.addColorStop(0, '#1d2768'); fe.addColorStop(0.6, '#141b4c'); fe.addColorStop(1, '#0b1033');
    x.fillStyle = fe; x.fillRect(L - 2, T - 2, RR - L + 4, B - T + 4);
    /* felt weave */
    x.strokeStyle = 'rgba(120,150,255,0.05)'; x.lineWidth = 1;
    for (var i = L + 20; i < RR; i += 20) { x.beginPath(); x.moveTo(i, T); x.lineTo(i, B); x.stroke(); }
    for (i = T + 20; i < B; i += 20) { x.beginPath(); x.moveTo(L, i); x.lineTo(RR, i); x.stroke(); }
    /* emblem + head line */
    x.strokeStyle = 'rgba(53,217,242,0.12)'; x.lineWidth = 2;
    x.beginPath(); x.arc(200, MY, 46, 0, TAU); x.stroke();
    x.beginPath(); x.arc(200, MY, 30, 0, TAU); x.strokeStyle = 'rgba(244,114,182,0.1)'; x.stroke();
    x.setLineDash([6, 8]); x.strokeStyle = 'rgba(255,255,255,0.08)'; x.beginPath(); x.moveTo(L, B - 130); x.lineTo(RR, B - 130); x.stroke(); x.setLineDash([]);
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.beginPath(); x.arc(200, B - 130, 2.5, 0, TAU); x.fill(); x.beginPath(); x.arc(200, T + 130, 2.5, 0, TAU); x.fill();
    /* cushions (the rubber) */
    x.lineCap = 'round';
    for (i = 0; i < NSEG; i++) {
      var s = SEGS[i], ox = 0, oy = 0;
      if (i < 6) { if (s[1] === s[3]) oy = s[1] === T ? -4 : 4; else ox = s[0] === L ? -4 : 4; }
      x.strokeStyle = '#2a2f63'; x.lineWidth = 9; x.beginPath(); x.moveTo(s[0] + ox, s[1] + oy); x.lineTo(s[2] + ox, s[3] + oy); x.stroke();
    }
    /* sights */
    x.fillStyle = 'rgba(255,209,102,0.55)';
    [0.25, 0.5, 0.75].forEach(function (f) {
      var xx = L + (RR - L) * f; [T - 16, B + 16].forEach(function (yy) { x.save(); x.translate(xx, yy); x.rotate(Math.PI / 4); x.fillRect(-2.5, -2.5, 5, 5); x.restore(); });
    });
    [0.125, 0.25, 0.375, 0.625, 0.75, 0.875].forEach(function (f) {
      var yy = T + (B - T) * f; [L - 16, RR + 16].forEach(function (xx) { x.save(); x.translate(xx, yy); x.rotate(Math.PI / 4); x.fillRect(-2.5, -2.5, 5, 5); x.restore(); });
    });
    /* pockets */
    POCK.forEach(function (P) {
      var gr = x.createRadialGradient(P.x, P.y, 2, P.x, P.y, P.r + 3); gr.addColorStop(0, '#000'); gr.addColorStop(0.75, '#04050b'); gr.addColorStop(1, '#2a2f63');
      x.fillStyle = gr; x.beginPath(); x.arc(P.x, P.y, P.r + 3, 0, TAU); x.fill();
    });
    return c;
  }
  function drawBall(ctx, b, x, y, sc, alpha) {
    var r = RB * sc, col = COLS[b.n];
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(x + 2.5 * sc, y + 3.5 * sc, r, r * 0.9, 0, 0, TAU); ctx.fill();
    glow(ctx, x, y, r * 2.4, b.n === 0 ? '#bfefff' : col, 0.32 * alpha);
    ctx.globalAlpha = alpha;
    var gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.28, b.n === 0 ? '#f2fbff' : col); gr.addColorStop(1, DARK[b.n]);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    var q = b.q || [0, 0, 1];
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    var spots = b.n === 0 ? [q, [-q[0], -q[1], -q[2]]] : [q];
    for (var i = 0; i < spots.length; i++) {
      var s = spots[i];
      if (s[2] <= 0.05) continue;
      var sx = x + s[0] * r * 0.92, sy = y + s[1] * r * 0.92, rad = (b.n === 0 ? 2.2 : 5.4) * sc;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(s[1], s[0])); ctx.scale(Math.max(0.2, s[2]), 1);
      ctx.fillStyle = b.n === 0 ? '#35D9F2' : '#f8f9ff'; ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.fill();
      ctx.restore();
      if (b.n > 0 && s[2] > 0.5) TA.text(ctx, String(b.n), sx, sy + 0.5, Math.round(7.5 * sc), '#151a33', 'center', '900');
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x - r * 0.38, y - r * 0.42, r * 0.2, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function pocketPos(k) { return POCK[k]; }
  function drawTable(g, ctx) {
    if (!cache) cache = buildCache();
    ctx.drawImage(cache, 0, 0, W, H);
    var t = clock, tb = S.tb, i;
    /* animated bands */
    for (i = 0; i < 5; i++) {
      var xx = ((t * 40 + i * 97) % (W + 80)) - 40;
      glow(ctx, xx, 8, 24, i % 2 ? '#8B5CF6' : '#35D9F2', 0.18);
      glow(ctx, W - xx, H - 6, 22, i % 2 ? '#F472B6' : '#4D8DFF', 0.16);
    }
    /* rail lights */
    ctx.lineCap = 'round';
    for (i = 0; i < 6; i++) {
      var s = SEGS[i], f = S.rflash[i], ox = 0, oy = 0;
      if (s[1] === s[3]) oy = s[1] === T ? -1 : 1; else ox = s[0] === L ? -1 : 1;
      ctx.strokeStyle = hexA('#35D9F2', 0.35 + 0.65 * f); ctx.lineWidth = 2 + 2 * f;
      ctx.beginPath(); ctx.moveTo(s[0] + ox, s[1] + oy); ctx.lineTo(s[2] + ox, s[3] + oy); ctx.stroke();
    }
    /* pockets: glow, called, closed */
    for (i = 0; i < 6; i++) {
      var P = POCK[i], closed = tb.closed.indexOf(i) > -1;
      if (S.pflash[i] > 0) glow(ctx, P.x, P.y, 46, '#FFD166', S.pflash[i] * 0.8);
      if (S.called === i) {
        var pu = 0.6 + 0.4 * Math.sin(t * 7);
        glow(ctx, P.x, P.y, 40, '#FFD166', 0.5 * pu);
        ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(P.x, P.y, P.r + 6 + pu * 2, 0, TAU); ctx.stroke();
        TA.text(ctx, 'x2', P.x + (P.x < 200 ? 10 : -10), P.y + (P.y < MY ? 34 : P.y > MY ? -34 : 0) + (P.y === MY ? -30 : 0), 13, '#FFD166', 'center', '900');
      } else if (!closed && S.phase === 'aim' && canCall()) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.1 + 0.06 * Math.sin(t * 2 + i)) + ')'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(P.x, P.y, P.r + 5, 0, TAU); ctx.stroke();
      }
      if (closed) {
        var gs = GATES[i];
        glow(ctx, (gs[0] + gs[2]) / 2, (gs[1] + gs[3]) / 2, 30, '#F472B6', 0.5);
        ctx.strokeStyle = '#F472B6'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(gs[0], gs[1]); ctx.lineTo(gs[2], gs[3]); ctx.stroke();
        ctx.strokeStyle = '#ffd6ec'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gs[0], gs[1]); ctx.lineTo(gs[2], gs[3]); ctx.stroke();
        ctx.fillStyle = 'rgba(8,10,18,0.7)'; ctx.beginPath(); ctx.arc(P.x, P.y, P.r - 2, 0, TAU); ctx.fill();
        drawLock(ctx, P.x + (P.x < 200 ? -1 : 1), P.y + (P.y < MY ? -1 : P.y > MY ? 1 : 0), '#F472B6');
      }
    }
    /* next shot's closed pockets: faint dashes so players can plan */
    if (tb.gates && (S.phase === 'aim' || S.phase === 'rival')) {
      var nx = GPAT[(tb.shotIdx + 1) % 3].map(function (k) { return tb.pmap[k]; });
      ctx.setLineDash([3, 4]);
      nx.forEach(function (k) { var gs = GATES[k]; ctx.strokeStyle = 'rgba(244,114,182,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gs[0], gs[1]); ctx.lineTo(gs[2], gs[3]); ctx.stroke(); });
      ctx.setLineDash([]);
    }
    /* bumpers */
    tb.bumpers.forEach(function (u, k) {
      var f = S.bflash[k] || 0, pr = u.r + 3 * f;
      glow(ctx, u.x, u.y, 34 + 10 * f, '#FFD166', 0.35 + 0.5 * f);
      ctx.fillStyle = '#1a1530'; ctx.beginPath(); ctx.arc(u.x, u.y, pr, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = hexA('#F472B6', 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(u.x, u.y, pr - 6, t * 2, t * 2 + 4); ctx.stroke();
      ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(u.x, u.y, 3 + 2 * f, 0, TAU); ctx.fill();
    });
    /* sliding bar */
    if (tb.mover) {
      var mv = tb.mover, f2 = S.mflash;
      ctx.strokeStyle = 'rgba(53,217,242,0.14)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(mv.cx - Math.abs(mv.A) - mv.hw, mv.y); ctx.lineTo(mv.cx + Math.abs(mv.A) + mv.hw, mv.y); ctx.stroke(); ctx.setLineDash([]);
      glow(ctx, mv.x, mv.y, 50, '#35D9F2', 0.35 + 0.4 * f2);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = MOVER_R * 2; ctx.beginPath(); ctx.moveTo(mv.x - mv.hw, mv.y); ctx.lineTo(mv.x + mv.hw, mv.y); ctx.stroke();
      ctx.strokeStyle = '#e9feff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mv.x - mv.hw + 4, mv.y); ctx.lineTo(mv.x + mv.hw - 4, mv.y); ctx.stroke();
      var dir = Math.cos(mv.ph) * mv.A >= 0 ? 1 : -1;
      ctx.fillStyle = '#0b1033'; ctx.beginPath(); ctx.moveTo(mv.x + dir * 6, mv.y); ctx.lineTo(mv.x - dir * 3, mv.y - 4); ctx.lineTo(mv.x - dir * 3, mv.y + 4); ctx.closePath(); ctx.fill();
    }
  }
  function drawLock(ctx, x, y, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 3, 3.5, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(x - 5, y - 3, 10, 8);
  }
  function drawGuide(ctx) {
    var tb = S.tb, cue = tb.balls[0], a = S.aimA, h = rayGuide(tb, a), t = clock;
    ctx.save();
    var col = S.aimP > 0.85 ? '#F472B6' : '#e9feff';
    ctx.strokeStyle = hexA(col, 0.75); ctx.lineWidth = 2; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(cue.x + Math.cos(a) * RB, cue.y + Math.sin(a) * RB); ctx.lineTo(h.x, h.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = hexA(col, 0.9); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(h.x, h.y, RB, 0, TAU); ctx.stroke();
    if (h.type === 'ball') {
      var b = h.b, nx = b.x - h.x, ny = b.y - h.y, l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      ctx.strokeStyle = hexA(COLS[b.n], 0.95); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(b.x + nx * RB, b.y + ny * RB); ctx.lineTo(b.x + nx * 86, b.y + ny * 86); ctx.stroke();
      var tx = -ny, ty = nx, ca = Math.cos(a), sa = Math.sin(a);
      if (tx * ca + ty * sa < 0) { tx = -tx; ty = -ty; }
      var sideLen = 34 * Math.sqrt(Math.max(0, 1 - Math.pow(nx * ca + ny * sa, 2)));
      if (S.spin) { tx = tx * sideLen + ca * 30 * S.spin; ty = ty * sideLen + sa * 30 * S.spin; } else { tx *= sideLen; ty *= sideLen; }
      ctx.strokeStyle = 'rgba(233,254,255,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + tx, h.y + ty); ctx.stroke();
    } else if (h.type === 'cush' || h.type === 'gate' || h.type === 'bump' || h.type === 'bar') {
      var dx = Math.cos(a), dy = Math.sin(a), dn = dx * h.nx + dy * h.ny, rx = dx - 2 * dn * h.nx, ry = dy - 2 * dn * h.ny;
      ctx.strokeStyle = h.type === 'cush' ? 'rgba(233,254,255,0.35)' : 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + rx * 54, h.y + ry * 54); ctx.stroke();
    } else if (h.type === 'pocket') {
      TA.text(ctx, 'SCRATCH!', h.x + (h.x < 200 ? 34 : -34), h.y + (h.y < MY ? 26 : -26), 12, '#ff4f7b', 'center', '900');
    }
    ctx.restore();
  }
  function drawCue(ctx, a, pull, col, alpha) {
    var cue = S.tb.balls[0], ca = Math.cos(a), sa = Math.sin(a);
    var s0 = RB + 4 + pull, s1 = s0 + 250;
    var x0 = cue.x - ca * s0, y0 = cue.y - sa * s0, x1 = cue.x - ca * s1, y1 = cue.y - sa * s1;
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x0 + 4, y0 + 5); ctx.lineTo(x1 + 4, y1 + 5); ctx.stroke();
    var gr = ctx.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#f4f7ff'); gr.addColorStop(0.04, '#f4f7ff'); gr.addColorStop(0.05, col); gr.addColorStop(0.55, hexA(col, 0.85)); gr.addColorStop(0.56, '#2a2f63'); gr.addColorStop(1, '#151a33');
    ctx.strokeStyle = gr; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = hexA(col, 0.35); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x0 - ca * 12, y0 - sa * 12); ctx.lineTo(x0 - ca * 120, y0 - sa * 120); ctx.stroke();
    ctx.restore();
  }
  function draw(g, ctx) {
    if (!S) return;
    drawTable(g, ctx);
    var tb = S.tb, i;
    var aiming = S.phase === 'aim' && ((S.drag && S.drag.active) || S.kbd);
    if (aiming) drawGuide(ctx);
    if (S.phase === 'aim' && !aiming && S.shotsTaken < 2 && S.idx === 0) hintArrow(ctx);
    for (i = 0; i < S.sink.length; i++) {
      var k = S.sink[i], f = TA.ease(k.t / 0.5);
      drawBall(ctx, { n: k.n, q: k.q }, k.x + (k.px - k.x) * f, k.y + (k.py - k.y) * f, 1 - 0.6 * f, 1 - f);
    }
    for (i = tb.balls.length - 1; i >= 0; i--) { var b = tb.balls[i]; if (b.on) drawBall(ctx, b, b.x, b.y, 1, 1); }
    /* power ring */
    if (aiming) {
      var cue = tb.balls[0];
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cue.x, cue.y, 21, 0, TAU); ctx.stroke();
      ctx.strokeStyle = S.aimP > 0.85 ? '#F472B6' : S.aimP > 0.5 ? '#FFD166' : '#A3E635'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cue.x, cue.y, 21, -Math.PI / 2, -Math.PI / 2 + TAU * S.aimP); ctx.stroke();
      drawCue(ctx, S.aimA, 6 + S.aimP * 46, '#35D9F2', 1);
    } else if (S.phase === 'raim' && S.rv) {
      var rv = S.rv, f3 = C(rv.t / 0.55, 0, 1), aa = rv.from + angDiff(rv.from, rv.a) * TA.ease(f3);
      drawCue(ctx, aa, 6 + rv.p * 46 * C((rv.t - 0.4) / 0.4, 0, 1), S.rival.col, 1);
    } else if (S.strike) {
      var st = S.strike, pl = st.t < 0.06 ? st.pull * (1 - st.t / 0.06) : -6;
      drawCue(ctx, st.a, pl, st.col, C(1 - (st.t - 0.12) / 0.3, 0, 1));
    }
    if (S.phase === 'roll' && S.ff) TA.text(ctx, '» FAST', W / 2, B - 16, 12, 'rgba(233,254,255,0.6)', 'center', '800');
  }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function hintArrow(ctx) {
    var cue = S.tb.balls[0], a = S.aimA + Math.PI, f = (clock % 1.4) / 1.4;
    var d0 = 26, d1 = 26 + 60 * TA.ease(f);
    ctx.save(); ctx.globalAlpha = 0.8 * (1 - f * 0.6);
    ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cue.x + Math.cos(a) * d0, cue.y + Math.sin(a) * d0); ctx.lineTo(cue.x + Math.cos(a) * d1, cue.y + Math.sin(a) * d1); ctx.stroke();
    var hx = cue.x + Math.cos(a) * d1, hy = cue.y + Math.sin(a) * d1;
    ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(hx, hy, 9, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#151a33'; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, TAU); ctx.fill();
    ctx.restore();
    TA.text(ctx, 'Drag back, then let go', cue.x, cue.y + (cue.y > MY ? -40 : 40), 14, '#FFD166', 'center', '800');
  }

  function drawHearts(ctx, x, y, n) {
    for (var i = 0; i < 3; i++) {
      var hx = x - i * 20, on = i < n;
      ctx.save(); ctx.translate(hx, y); ctx.scale(0.8, 0.8);
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-11, -2, -6, -11, 0, -5); ctx.bezierCurveTo(6, -11, 11, -2, 0, 6); ctx.closePath();
      ctx.fillStyle = on ? '#F472B6' : 'rgba(255,255,255,0.12)'; ctx.fill();
      ctx.restore();
    }
  }
  function drawFace(ctx, rv, x, y, r, mood, talking) {
    var t = clock;
    glow(ctx, x, y, r * 2.2, rv.col, 0.45);
    var gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, rv.col); gr.addColorStop(1, '#151a33');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (rv.face === 3) { ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.moveTo(x - 9, y - r + 2); ctx.lineTo(x - 9, y - r - 7); ctx.lineTo(x - 4, y - r - 2); ctx.lineTo(x, y - r - 9); ctx.lineTo(x + 4, y - r - 2); ctx.lineTo(x + 9, y - r - 7); ctx.lineTo(x + 9, y - r + 2); ctx.closePath(); ctx.fill(); }
    if (rv.face === 1) { ctx.strokeStyle = '#151a33'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - r * 0.2, r * 1.02, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    if (rv.face === 2) { ctx.fillStyle = 'rgba(21,26,51,0.8)'; ctx.fillRect(x - r * 0.75, y - r * 0.32, r * 1.5, r * 0.3); }
    var cue = S.tb.balls[0], lx = C((cue.x - 200) / 160, -1, 1) * 2, ly = 1.5;
    var blink = (t % 3.3) < 0.12;
    ctx.fillStyle = '#0b0e1c';
    [-1, 1].forEach(function (s) {
      if (blink) ctx.fillRect(x + s * r * 0.36 - 3, y - r * 0.15, 6, 1.5);
      else { ctx.beginPath(); ctx.arc(x + s * r * 0.36 + lx, y - r * 0.15 + ly, rv.face === 2 ? 1.8 : 2.6, 0, TAU); ctx.fill(); }
    });
    ctx.strokeStyle = '#0b0e1c'; ctx.lineWidth = 2; ctx.beginPath();
    var my = y + r * 0.38;
    if (talking) { ctx.arc(x, my, 2 + Math.abs(Math.sin(t * 9)) * 2.5, 0, TAU); ctx.fillStyle = '#0b0e1c'; ctx.fill(); }
    else if (mood > 0) ctx.arc(x, my - 4, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (mood < 0) ctx.arc(x, my + 4, 6, 1.15 * Math.PI, 1.85 * Math.PI);
    else { ctx.moveTo(x - 5, my); ctx.lineTo(x + 5, my); }
    ctx.stroke();
  }
  function wrap(ctx, str, x, y, maxW, lh, size, color, weight, align) {
    ctx.font = (weight || '600') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    if (color) for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, align || 'center', weight || '600');
    return lines.length;
  }
  function drawSpinWidget(ctx) {
    var x = 352, y = 671, r = 19, t = clock;
    var pulse = S.tip && S.tip === INTRO.spin ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
    if (pulse) glow(ctx, x, y, 44, '#35D9F2', 0.5 * pulse);
    var gr = ctx.createRadialGradient(x - 6, y - 7, 2, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#e7f3ff'); gr.addColorStop(1, '#6b88a8');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = S.spin ? '#35D9F2' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(21,26,51,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    var dy = -S.spin * 11;
    ctx.fillStyle = '#F472B6'; ctx.beginPath(); ctx.arc(x, y + dy, 5, 0, TAU); ctx.fill();
    TA.text(ctx, S.spin > 0 ? 'FOLLOW' : S.spin < 0 ? 'DRAW' : 'SPIN', x - 34, y, 11, S.spin ? '#35D9F2' : '#9aa3c7', 'right', '800');
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var d = S.def, t = clock;
    /* top band */
    var hb = ctx.createLinearGradient(0, 0, 0, 70); hb.addColorStop(0, 'rgba(17,21,34,0.95)'); hb.addColorStop(1, 'rgba(8,10,18,0.6)');
    ctx.fillStyle = hb; ctx.fillRect(0, 0, W, 66);
    TA.text(ctx, stageLabel() + (d.kind === 'frame' ? ' · FRAME' : ' · TRICK SHOT'), 16, 17, 11, d.final ? '#FFD166' : '#9aa3c7', 'left', '800');
    drawHearts(ctx, W - 18, 17, S.hearts);
    TA.text(ctx, d.name, 16, 39, 18, '#ffffff', 'left', '900');
    if (d.kind === 'trick') {
      TA.text(ctx, d.goal, 16, 58, 12.5, '#35D9F2', 'left', '700');
      TA.text(ctx, 'SHOTS', W - 16, 39, 10, '#9aa3c7', 'right', '800');
      for (var i = 0; i < d.shots; i++) {
        var px = W - 22 - i * 16, on = i < S.shotsLeft;
        ctx.fillStyle = on ? '#e9feff' : 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(px, 56, 5.5, 0, TAU); ctx.fill();
        if (on) glow(ctx, px, 56, 12, '#35D9F2', 0.4);
      }
      var left = targetsLeft(S.tb);
      TA.text(ctx, left + (left === 1 ? ' ball left' : ' balls left'), W - 22 - d.shots * 16 - 4, 56, 11, '#9aa3c7', 'right', '700');
    } else {
      TA.text(ctx, 'First to ' + d.need + ' balls', 16, 58, 12.5, S.rival.col, 'left', '700');
      var rx = W - 34;
      drawFace(ctx, S.rival, rx, 46, 14, S.mood, S.phase === 'rival' || S.phase === 'raim');
      TA.text(ctx, S.me + ' – ' + S.them, rx - 26, 46, 18, '#ffffff', 'right', '900');
      TA.text(ctx, 'YOU', rx - 70, 40, 9, '#35D9F2', 'right', '800');
      TA.text(ctx, S.rival.name.toUpperCase(), rx - 70, 53, 9, S.rival.col, 'right', '800');
    }
    /* bottom band */
    var bb = ctx.createLinearGradient(0, H - 58, 0, H); bb.addColorStop(0, 'rgba(8,10,18,0.4)'); bb.addColorStop(1, 'rgba(17,21,34,0.95)');
    ctx.fillStyle = bb; ctx.fillRect(0, H - 56, W, 56);
    if (spinUnlocked()) drawSpinWidget(ctx);
    var maxW = spinUnlocked() ? 255 : 360;
    if (S.tip && (S.phase === 'aim' || S.phase === 'card' && S.phT > S.cardDur - 0.01)) {
      TA.rrect(ctx, 10, H - 52, 34, 15, 7); ctx.fillStyle = '#F472B6'; ctx.fill();
      TA.text(ctx, 'NEW', 27, H - 44.5, 9, '#151a33', 'center', '900');
      wrap(ctx, S.tip[1], 50, H - 44, maxW - 40, 14, 11.5, '#e9edff', '600', 'left');
    } else {
      var msg = '', col = '#9aa3c7';
      if (S.phase === 'aim') {
        if (S.drag && S.drag.active) { msg = 'Power ' + Math.round(S.aimP * 100) + '%' + (S.aimP < 0.05 ? ' · let go to cancel' : ' · let go to shoot'); col = '#e9feff'; }
        else if (S.called >= 0) { msg = 'Called: ' + POCK[S.called].name + ' (x2). Tap it again to cancel.'; col = '#FFD166'; }
        else msg = d.kind === 'frame' ? 'Your shot. Drag back to aim, let go to shoot.' : canCall() ? 'Drag back to aim. Tap a pocket to call it for x2.' : 'Drag back from anywhere to aim, let go to shoot.';
      } else if (S.phase === 'rival' || S.phase === 'raim') { msg = S.rival.name + ' is lining up a shot' + '...'.slice(0, 1 + Math.floor(t * 3) % 3); col = S.rival.col; }
      else if (S.phase === 'roll') msg = S.rollWho === 'me' ? 'Hold to fast-forward' : S.rival.name + ' shoots';
      wrap(ctx, msg, 16, H - 36, maxW, 15, 12.5, col, '700', 'left');
    }
    if (S.phase === 'card') drawCard(ctx);
    if (S.banner) drawBanner(ctx, S.banner);
  }
  function drawCard(ctx) {
    var d = S.def, f = TA.ease(S.phT / 0.35), intro = S.cardIntro ? INTRO[S.cardIntro] : null;
    var nl = intro ? wrap(ctx, intro[1], 0, 0, W - 110, 16, 12.5, null, '600') : 0;
    var h = 128 + (d.kind === 'frame' ? 48 : 0) + (intro ? 40 + nl * 16 : 0), y0 = MY - h / 2 - 20;
    ctx.save(); ctx.globalAlpha = f;
    ctx.fillStyle = 'rgba(5,6,15,0.55)'; ctx.fillRect(L - 30, T - 30, RR - L + 60, B - T + 60);
    TA.rrect(ctx, 34, y0, W - 68, h, 18); ctx.fillStyle = 'rgba(17,21,34,0.96)'; ctx.fill();
    ctx.strokeStyle = d.final ? '#FFD166' : d.kind === 'frame' ? S.rival.col : '#8B5CF6'; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, S.cardRetry ? 'TRY AGAIN' : stageLabel(), W / 2, y0 + 24, 11, S.cardRetry ? '#F472B6' : '#9aa3c7', 'center', '800');
    TA.text(ctx, d.name, W / 2, y0 + 52, d.name.length > 16 ? 21 : 25, '#ffffff', 'center', '900');
    var goal = d.kind === 'trick' ? d.goal + ' · ' + d.shots + ' shots' : S.rival.name + ' ' + S.rival.title + ' · first to ' + d.need;
    TA.text(ctx, goal, W / 2, y0 + 80, 14, d.kind === 'trick' ? '#35D9F2' : S.rival.col, 'center', '700');
    if (d.kind === 'frame') drawFace(ctx, S.rival, W / 2, y0 + 116, 18, 0, false);
    if (intro) {
      var iy = y0 + (d.kind === 'frame' ? 160 : 112);
      TA.rrect(ctx, W / 2 - 70, iy - 9, 140, 18, 9); ctx.fillStyle = '#F472B6'; ctx.fill();
      TA.text(ctx, intro[0], W / 2, iy + 0.5, 10.5, '#151a33', 'center', '900');
      wrap(ctx, intro[1], W / 2, iy + 26, W - 110, 16, 12.5, '#e9edff', '600');
    }
    TA.text(ctx, 'Tap to start', W / 2, y0 + h - 16, 11, 'rgba(233,237,255,' + (0.4 + 0.3 * Math.sin(clock * 4)) + ')', 'center', '700');
    ctx.restore();
  }
  function drawBanner(ctx, b) {
    var f = TA.ease(b.t / 0.25), y = MY - 20;
    ctx.save(); ctx.globalAlpha = C(f, 0, 1) * C((b.dur + 0.3 - b.t) / 0.3, 0, 1);
    TA.rrect(ctx, 30, y - 40, W - 60, 76, 16); ctx.fillStyle = 'rgba(8,10,18,0.86)'; ctx.fill();
    ctx.strokeStyle = b.col; ctx.lineWidth = 2; ctx.stroke();
    var sc = 0.8 + 0.2 * f;
    TA.text(ctx, b.text, W / 2, y - 10, Math.round(28 * sc), b.col, 'center', '900');
    wrap(ctx, b.sub, W / 2, y + 18, W - 90, 14, 12.5, '#e9edff', '600');
    ctx.restore();
  }

  /* ---------- input ---------- */
  function tapAt(g, p) {
    if (S.phase !== 'aim') return;
    if (spinUnlocked() && Math.hypot(p.x - 352, p.y - 671) < 34) { cycleSpin(); return; }
    if (canCall()) {
      for (var k = 0; k < 6; k++) {
        var P = POCK[k];
        if (Math.hypot(p.x - P.x, p.y - P.y) < 34) { callPocket(k); return; }
      }
    }
  }
  function cycleSpin() { S.spin = S.spin === 0 ? -1 : S.spin === -1 ? 1 : 0; snd.spin(S.spin); }
  function callPocket(k) {
    if (S.tb.closed.indexOf(k) > -1) { snd.gate(); return; }
    S.called = S.called === k ? -1 : k;
    if (S.called >= 0) { snd.call(); G.fx.ring(POCK[k].x, POCK[k].y, '#FFD166', 40, 0.35); } else TA.sfx('click');
  }
  function skipFlow() {
    if (S.phase === 'card' && S.phT > 0.45) { S.phT = S.cardDur + 1; return true; }
    if ((S.phase === 'clear' || S.phase === 'fail') && S.phT > 0.8) { S.phT = 9; return true; }
    if (S.phase === 'champ' && S.phT > 1.5) { S.phT = 9; return true; }
    return S.phase === 'card';
  }
  TA.run({
    slug: 'cue-break', width: W, height: H, maxScale: 1.25,
    coachAt: 0.15,
    waitForInput: true,
    waitText: 'Touch the table to begin',
    coach: 'Drag back from anywhere to aim and set power, then let go to shoot.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Ten stages to the Championship Final, then encore stages for as long as you last.' },
      { id: 'daily', label: "Today's run", hint: 'The same tables, racks and rival shots for everyone today. Win the Final to finish.' }
    ],
    seedSalt: 23,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; },
    down: function (g, p) {
      if (skipFlow()) return;
      if (S.phase === 'roll' && S.rollWho === 'me') { S.ff = true; return; }
      if (S.phase !== 'aim') return;
      S.drag = { sx: p.x, sy: p.y, active: false };
    },
    move: function (g, p) {
      if (!S.drag || S.phase !== 'aim') return;
      var dx = p.x - S.drag.sx, dy = p.y - S.drag.sy, l = Math.hypot(dx, dy);
      if (!S.drag.active && l > 10) { S.drag.active = true; S.kbd = false; TA.sfx('tick'); }
      if (S.drag.active && l > 2) {
        S.aimA = Math.atan2(-dy, -dx);
        var np = C((l - 10) / 150, 0, 1);
        if (Math.floor(np * 10) !== Math.floor(S.aimP * 10) && np > 0.05) TA.tone({ f: 300 + np * 600, d: 0.02, type: 'sine', v: 0.04 });
        S.aimP = np;
      }
    },
    up: function (g, p, info) {
      S.ff = false;
      var dr = S.drag; S.drag = null;
      if (!dr || S.phase !== 'aim') return;
      if (dr.active) { if (S.aimP >= 0.05) shoot(g, 'me', S.aimA, S.aimP, S.spin); else TA.sfx('click'); }
      else if (info.tap) tapAt(g, p);
    },
    key: function (g, k) {
      if (k === 'Space' || k === 'Enter') {
        if (skipFlow()) return;
        if (S.phase === 'roll' && S.rollWho === 'me') { S.ff = true; return; }
        if (S.phase === 'aim') { if (!S.kbd) { S.kbd = true; return; } shoot(g, 'me', S.aimA, S.aimP, S.spin); }
        return;
      }
      if (S.phase !== 'aim') return;
      if (/^(Arrow|Key[WASD]$)/.test(k)) S.kbd = true;
      if ((k === 'KeyQ' || k === 'KeyE') && spinUnlocked()) cycleSpin();
      var m = /^(?:Digit|Numpad)([1-6])$/.exec(k);
      if (m && canCall()) callPocket(+m[1] - 1);
    },
    keyup: function (g, k) { if (k === 'Space' || k === 'Enter') S.ff = false; }
  });
})();
