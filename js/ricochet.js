/* Ricochet Lab — bank-shot laser puzzles. A cannon at the bottom fires a
   beam of light that reflects off walls and mirrors. Hit every crystal on
   the board within the shot limit. Gold mirrors turn when hit, glass splits
   the beam, black blocks swallow it, portals warp it, and later crystals
   move. Every level is generated and proven solvable by a solver before it
   is shown. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  /* board: 8 x 11 cells of 46px, walls are mirrors */
  var X0 = 16, X1 = 384, Y0 = 66, Y1 = 572, CELL = 46, COLS = 8, ROWS = 11;
  var CX = 200, CY = Y1, CANNON_R = 17, TIP = 20;
  var MH = 18, BH = 16, PR = 15, TR = 12.5;
  var MAXB = 8, MAXSEG = 48, MAXLEN = 5200, EPS = 1e-6;
  var DEG = Math.PI / 180;
  var A0 = -172, A1 = -8, ASTEP = 0.1, NA = Math.round((A1 - A0) / ASTEP) + 1;
  var NPH = 16, PH_DT = 0.1;
  var UX = [1, Math.SQRT1_2, 0, -Math.SQRT1_2], UY = [0, Math.SQRT1_2, 1, Math.SQRT1_2];
  var COL = { beam: '#7df9ff', mirror: '#dfe8ff', rot: '#ffd166', glass: '#7fe7ff', block: '#ff4f7b', portal: '#ff9f1c', crystal: '#ff4fa3', mover: '#3ddc97', cannon: '#7df9ff', wall: '#5a78ff' };
  var BEAMC = ['#7df9ff', '#7fc8ff', '#9a9cff', '#c08bff', '#ff7de9', '#ff7fa8', '#ff9f6b', '#ffd166', '#fff27a'];
  var PIECE_TIPS = {
    1: 'Aim the laser. It bounces off walls and mirrors.',
    2: 'New: black blocks swallow the beam.',
    4: 'New: gold mirrors turn 45 degrees every time they are hit.',
    6: 'New: glass splits the beam in two.',
    8: 'New: the beam enters one portal and leaves the other.',
    10: 'New: green crystals move. Time your shot.'
  };

  /* ---------- glow sprites, cached per colour ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ================= geometry: the beam tracer ================= */
  var K_END = 0, K_WX = 1, K_WY = 2, K_WC = 3, K_MIR = 4, K_GLASS = 5, K_BLOCK = 6, K_PORTAL = 7, K_CANNON = 8;
  var IGN_PORTAL = 100, IGN_CANNON = 200;
  var HT = 0, HK = 0, HI = -1; // result of nextHit

  function rayCircle(x, y, dx, dy, cx, cy, r) {
    var fx = x - cx, fy = y - cy, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r;
    if (c < 0) return Infinity; // starting inside: never re-enter what we are leaving
    var disc = b * b - c;
    if (disc < 0) return Infinity;
    var t = -b - Math.sqrt(disc);
    return t > EPS ? t : Infinity;
  }
  function rayBox(x, y, dx, dy, b) {
    var tmin = -Infinity, tmax = Infinity, t1, t2;
    if (dx > 1e-12 || dx < -1e-12) { t1 = (b.x0 - x) / dx; t2 = (b.x1 - x) / dx; tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2)); }
    else if (x < b.x0 || x > b.x1) return Infinity;
    if (dy > 1e-12 || dy < -1e-12) { t1 = (b.y0 - y) / dy; t2 = (b.y1 - y) / dy; tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2)); }
    else if (y < b.y0 || y > b.y1) return Infinity;
    return tmax >= tmin && tmin > EPS ? tmin : Infinity;
  }

  /* nearest contact for a ray: walls, mirrors, glass, blocks, portals, cannon */
  function nextHit(lv, rots, x, y, dx, dy, ign) {
    var tx = dx > 1e-12 ? (X1 - x) / dx : dx < -1e-12 ? (X0 - x) / dx : Infinity;
    var ty = dy > 1e-12 ? (Y1 - y) / dy : dy < -1e-12 ? (Y0 - y) / dy : Infinity;
    if (tx < 0) tx = 0; if (ty < 0) ty = 0;
    var best, kind, idx = -1, i, t;
    // an exact corner hit sends the beam straight back (both components flip)
    if (Math.abs(tx - ty) < 1e-6) { best = Math.min(tx, ty); kind = K_WC; }
    else if (tx < ty) { best = tx; kind = K_WX; } else { best = ty; kind = K_WY; }
    var ms = lv.mirrors;
    for (i = 0; i < ms.length; i++) {
      if (i === ign) continue;
      var m = ms[i], o = rots[i], ux = UX[o], uy = UY[o];
      var den = dx * uy - dy * ux;
      if (den > -1e-12 && den < 1e-12) continue; // edge on: slips past
      var qx = m.x - x, qy = m.y - y;
      t = (qx * uy - qy * ux) / den;
      if (t <= EPS || t >= best) continue;
      var s = (qx * dy - qy * dx) / den;
      if (s < -MH || s > MH) continue;
      best = t; kind = m.kind === 2 ? K_GLASS : K_MIR; idx = i;
    }
    var bs = lv.blocks;
    for (i = 0; i < bs.length; i++) {
      t = rayBox(x, y, dx, dy, bs[i]);
      if (t < best) { best = t; kind = K_BLOCK; idx = i; }
    }
    var ps = lv.portals;
    for (i = 0; i < ps.length; i++) {
      if (ign === IGN_PORTAL + i) continue;
      t = rayCircle(x, y, dx, dy, ps[i].x, ps[i].y, PR);
      if (t < best) { best = t; kind = K_PORTAL; idx = i; }
    }
    if (ign !== IGN_CANNON) {
      t = rayCircle(x, y, dx, dy, CX, CY, CANNON_R);
      if (t < best) { best = t; kind = K_CANNON; idx = -1; }
    }
    HT = best; HK = kind; HI = idx;
  }

  function mkRay(x, y, dx, dy, d, b, dep, ign, warp) {
    return { x: x, y: y, dx: dx, dy: dy, d: d, b: b, dep: dep, ign: ign, warp: warp, ht: -1, hk: 0, hi: -1 };
  }

  /* Full trace of one shot. Rays advance in order of distance travelled, so
     a gold mirror that turns mid-shot affects later light correctly.
     Returns segments (with bounce count b and contact depth dep), events
     (when rec) and the mirror orientations after the shot. */
  function trace(lv, rots0, ang, rec) {
    var rots = lv.rotIdx.length ? rots0.slice() : rots0, segs = [], ev = rec ? [] : null;
    var c = Math.cos(ang), s = Math.sin(ang);
    var rays = [mkRay(CX + c * TIP, CY + s * TIP, c, s, 0, 0, 0, IGN_CANNON, 0)];
    var guard = 0;
    while (rays.length && segs.length < MAXSEG && guard++ < 400) {
      var bi = 0, bd = Infinity, r, i;
      for (i = 0; i < rays.length; i++) {
        r = rays[i];
        if (r.ht < 0) { nextHit(lv, rots, r.x, r.y, r.dx, r.dy, r.ign); r.ht = HT; r.hk = HK; r.hi = HI; }
        if (r.d + r.ht < bd) { bd = r.d + r.ht; bi = i; }
      }
      r = rays.length === 1 ? rays.pop() : rays.splice(bi, 1)[0];
      var t = r.ht, kind = r.hk, idx = r.hi;
      if (r.d + t > MAXLEN) { t = MAXLEN - r.d; kind = K_END; }
      var nx = r.x + r.dx * t, ny = r.y + r.dy * t;
      if (kind === K_WX || kind === K_WC) nx = r.dx > 0 ? X1 : X0;
      if (kind === K_WY || kind === K_WC) ny = r.dy > 0 ? Y1 : Y0;
      nx = C(nx, X0, X1); ny = C(ny, Y0, Y1);
      segs.push({ x0: r.x, y0: r.y, x1: nx, y1: ny, ux: r.dx, uy: r.dy, d0: r.d, len: t, b: r.b, dep: r.dep, warp: r.warp });
      var d1 = r.d + t, ndx = r.dx, ndy = r.dy, refl = false, type = 'end';
      if (kind === K_WX) { ndx = -ndx; refl = true; type = 'wall'; }
      else if (kind === K_WY) { ndy = -ndy; refl = true; type = 'wall'; }
      else if (kind === K_WC) { ndx = -ndx; ndy = -ndy; refl = true; type = 'corner'; }
      else if (kind === K_MIR || kind === K_GLASS) {
        var o = rots[idx], nnx = -UY[o], nny = UX[o], dot = r.dx * nnx + r.dy * nny;
        ndx = r.dx - 2 * dot * nnx; ndy = r.dy - 2 * dot * nny;
        var l = Math.sqrt(ndx * ndx + ndy * ndy); ndx /= l; ndy /= l;
        refl = true; type = kind === K_GLASS ? 'glass' : 'mirror';
        if (kind === K_GLASS) rays.push(mkRay(nx, ny, r.dx, r.dy, d1, r.b, r.dep + 1, idx, r.warp));
        if (lv.mirrors[idx].kind === 1) {
          rots[idx] = (o + 1) & 3;
          for (i = 0; i < rays.length; i++) rays[i].ht = -1; // geometry changed
          if (rec) ev.push({ d: d1, x: nx, y: ny, type: 'rot', idx: idx, b: r.b });
        }
      } else if (kind === K_PORTAL) {
        type = 'portal';
        if (r.warp < 5) {
          var q = lv.portals[1 - idx];
          rays.push(mkRay(q.x, q.y, r.dx, r.dy, d1, r.b, r.dep + 1, IGN_PORTAL + 1 - idx, r.warp + 1));
        }
      } else if (kind === K_BLOCK) type = 'block';
      else if (kind === K_CANNON) type = 'cannon';
      if (refl) {
        if (r.b >= MAXB) { refl = false; type = 'spent'; }
        else rays.push(mkRay(nx, ny, ndx, ndy, d1, r.b + 1, r.dep + 1, kind === K_MIR || kind === K_GLASS ? idx : -1, r.warp));
      }
      if (rec) ev.push({ d: d1, x: nx, y: ny, type: type, b: r.b + (refl ? 1 : 0), idx: idx, ex: kind === K_PORTAL ? lv.portals[1 - idx].x : 0, ey: kind === K_PORTAL ? lv.portals[1 - idx].y : 0 });
    }
    return { segs: segs, ev: ev, rots: rots };
  }

  /* crystal positions (moving ones glide between two cells) */
  var TP = { x: 0, y: 0 };
  function tpos(lv, k, time) {
    var tg = lv.targets[k];
    if (!tg.mv) { TP.x = tg.x; TP.y = tg.y; return TP; }
    var m = tg.mv, f = 0.5 - 0.5 * Math.cos((time / lv.period + m.off) * Math.PI * 2);
    TP.x = m.ax + (m.bx - m.ax) * f; TP.y = m.ay + (m.by - m.ay) * f;
    return TP;
  }
  /* distance along a segment where it enters a circle, or -1 */
  function segEnter(sg, cx, cy, r) {
    if (sg.len <= 0) return -1;
    var fx = cx - sg.x0, fy = cy - sg.y0, tp = fx * sg.ux + fy * sg.uy;
    var p2 = fx * fx + fy * fy - tp * tp;
    if (p2 > r * r) return -1;
    var h = Math.sqrt(r * r - p2);
    if (tp + h < 0 || tp - h > sg.len) return -1;
    return Math.max(0, tp - h);
  }
  function maskAt(segs, lv, rem, time) {
    var m = 0;
    for (var k = 0; k < lv.targets.length; k++) {
      var bit = 1 << k;
      if (!(rem & bit)) continue;
      var p = tpos(lv, k, time), px = p.x, py = p.y;
      for (var j = 0; j < segs.length; j++) if (segEnter(segs[j], px, py, TR) >= 0) { m |= bit; break; }
    }
    return m;
  }
  /* every crystal a shot touches, in the order the light reaches them */
  function shotHits(segs, lv, alive, time) {
    var out = [];
    for (var k = 0; k < lv.targets.length; k++) {
      if (!(alive & (1 << k))) continue;
      var p = tpos(lv, k, time), px = p.x, py = p.y, best = null;
      for (var j = 0; j < segs.length; j++) {
        var sg = segs[j], e = segEnter(sg, px, py, TR);
        if (e >= 0 && (!best || sg.d0 + e < best.d)) best = { type: 'crystal', k: k, d: sg.d0 + e, b: sg.b, warp: sg.warp, x: px, y: py };
      }
      if (best) out.push(best);
    }
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
  }

  function angOf(i) { return (A0 + i * ASTEP) * DEG; }
  function encode(lv, rots) { var c = 0, m = 1; for (var k = 0; k < lv.rotIdx.length; k++) { c += rots[lv.rotIdx[k]] * m; m *= 4; } return c; }
  function decode(lv, code) {
    var r = lv.mirrors.map(function (m) { return m.o; });
    for (var k = 0; k < lv.rotIdx.length; k++) { r[lv.rotIdx[k]] = code & 3; code >>= 2; }
    return r;
  }
  function pc(v) { var n = 0; while (v) { v &= v - 1; n++; } return n; }

  /* ================= solver ================= */
  /* One sweep over every aim angle for a mirror state: which crystals each
     angle hits (static ones, and moving ones at NPH phases), which crystals
     are hit by the very first straight line, and the mirror state after. */
  function* buildGeoG(lv, code, pre) {
    var rots = decode(lv, code), nT = lv.targets.length;
    var G = { rot: new Int32Array(NA), sm: new Int32Array(NA), dm: new Int32Array(NA), pm: null };
    var mov = lv.movers, ph, k, j, i;
    var mpos = [];
    if (mov.length) {
      G.pm = [];
      for (ph = 0; ph < NPH; ph++) {
        G.pm.push(new Int32Array(NA));
        for (k = 0; k < mov.length; k++) { var p = tpos(lv, mov[k], ph * lv.period / NPH); mpos.push(p.x, p.y); }
      }
    }
    for (i = 0; i < NA; i++) {
      if ((i & 255) === 255) yield 0;
      var tr = pre ? pre[i] : trace(lv, rots, angOf(i), false), segs = tr.segs, sm = 0, dm = 0;
      G.rot[i] = encode(lv, tr.rots);
      for (k = 0; k < nT; k++) {
        var tg = lv.targets[k];
        if (tg.mv) continue;
        for (j = 0; j < segs.length; j++) if (segEnter(segs[j], tg.x, tg.y, TR) >= 0) { sm |= 1 << k; if (j === 0) dm |= 1 << k; break; }
      }
      G.sm[i] = sm; G.dm[i] = dm;
      if (mov.length) {
        for (ph = 0; ph < NPH; ph++) {
          var pm = 0;
          for (k = 0; k < mov.length; k++) {
            var px = mpos[(ph * mov.length + k) * 2], py = mpos[(ph * mov.length + k) * 2 + 1];
            for (j = 0; j < segs.length; j++) if (segEnter(segs[j], px, py, TR) >= 0) { pm |= 1 << mov[k]; break; }
          }
          G.pm[ph][i] = pm;
        }
      }
    }
    return G;
  }
  function drain(it) { var r; do { r = it.next(); } while (!r.done); return r.value; }
  function buildGeo(lv, code, pre) { return drain(buildGeoG(lv, code, pre)); }

  /* Distinct robust shots from a state: runs of neighbouring angles that all
     give the same result, at least minSteps wide, aimed at the run's middle.
     A shot at a moving crystal must also work a little early or late. */
  function outcomes(lv, G, rem, code, minSteps) {
    var movRem = rem & lv.moverMask, nph = movRem ? NPH : 1, best = {}, list = [];
    var rots = movRem ? decode(lv, code) : null;
    function consider(sig, s, e, ph) {
      var w = e - s + 1, center = (s + e) / 2, v = Math.floor(sig / 512), rc = sig % 512;
      if (best[sig] && best[sig].w >= w) return;
      var pt = -1;
      if (movRem) {
        pt = ph * lv.period / NPH;
        if (v & movRem) {
          var segs = trace(lv, rots, angOf(center), false).segs;
          if ((maskAt(segs, lv, rem, pt - PH_DT) !== v) || (maskAt(segs, lv, rem, pt + PH_DT) !== v)) return;
        }
      }
      best[sig] = { i: center, t: pt, v: v, rc: rc, w: w };
    }
    for (var ph = 0; ph < nph; ph++) {
      var pm = movRem ? G.pm[ph] : null, s = 0, cur = -1;
      for (var i = 0; i <= NA; i++) {
        var sig = -1;
        if (i < NA) {
          var v = (G.sm[i] | (pm ? pm[i] : 0)) & rem, rc = G.rot[i];
          if (v || rc !== code) sig = v * 512 + rc;
        }
        if (sig !== cur) {
          if (cur >= 0 && i - s >= minSteps) consider(cur, s, i - 1, ph);
          cur = sig; s = i;
        }
      }
    }
    for (var key in best) list.push(best[key]);
    list.sort(function (a, b) { return pc(b.v) - pc(a.v) || b.w - a.w; });
    return list;
  }

  /* Beam search across shots: each layer keeps the states with the fewest
     crystals left. Returns the first (shortest) plan found, or null. */
  function solve(lv, rem0, code0, maxDepth, minSteps, cache) { return drain(solveG(lv, rem0, code0, maxDepth, minSteps, cache)); }
  function* solveG(lv, rem0, code0, maxDepth, minSteps, cache) {
    cache = cache || {};
    var frontier = [{ rem: rem0, code: code0, path: [], w: 0 }], B = 6, K = 7;
    for (var d = 0; d < maxDepth; d++) {
      var kids = [], seen = {};
      for (var n = 0; n < frontier.length; n++) {
        var node = frontier[n];
        if (!cache[node.code]) cache[node.code] = yield* buildGeoG(lv, node.code);
        yield 0;
        var outs = outcomes(lv, cache[node.code], node.rem, node.code, minSteps), take = [], rotOnly = null;
        for (var j = 0; j < outs.length; j++) {
          if (outs[j].v) { if (take.length < B) take.push(outs[j]); }
          else if (!rotOnly) rotOnly = outs[j];
        }
        if (rotOnly && d < maxDepth - 1) take.push(rotOnly);
        for (j = 0; j < take.length; j++) {
          var o = take[j], nrem = node.rem & ~o.v, path = node.path.concat([o]);
          if (!nrem) return path;
          var key = nrem + '_' + o.rc;
          if (seen[key]) continue;
          seen[key] = 1;
          kids.push({ rem: nrem, code: o.rc, path: path, w: node.w + Math.min(o.w, 40) });
        }
      }
      if (!kids.length) return null;
      kids.sort(function (a, b) { return pc(a.rem) - pc(b.rem) || b.w - a.w; });
      frontier = kids.slice(0, K);
    }
    return null;
  }

  /* Replay a plan densely: every angle in the middle of each window (quarter
     steps, between the sampled angles) and slightly early or late timing
     must still hit the planned crystals and leave the mirrors the same. */
  function checkPlan(lv, plan, minSteps) {
    var rots = lv.mirrors.map(function (m) { return m.o; }), alive = (1 << lv.targets.length) - 1;
    var h = (minSteps - 1) / 2;
    for (var k = 0; k < plan.length; k++) {
      var st = plan[k], tr = null;
      for (var f = -h; f <= h + 1e-9; f += 0.25) {
        var times = st.t < 0 ? [0] : [st.t - 0.05, st.t, st.t + 0.05];
        var t2 = trace(lv, rots, angOf(st.i + f), false);
        if (encode(lv, t2.rots) !== st.rc) return false;
        for (var j = 0; j < times.length; j++) if ((maskAt(t2.segs, lv, alive, times[j]) & st.v) !== st.v) return false;
        if (f === 0 || (!tr && f > -0.01)) tr = t2;
      }
      tr = trace(lv, rots, angOf(st.i), false);
      alive &= ~st.v; rots = tr.rots;
    }
    return alive === 0;
  }

  /* ================= level generator ================= */
  function params(n, r) {
    var T = [0, 1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6];
    var targets = n < T.length ? T[n] : 6;
    var movers = n < 10 ? 0 : n < 14 ? 1 : 2;
    return {
      targets: targets,
      movers: Math.min(movers, targets),
      mirrors: Math.min(6, 2 + Math.floor(n / 2)),
      blocks: n < 2 ? 0 : Math.min(4, 1 + Math.floor((n - 2) / 3)),
      rot: n < 4 ? 0 : Math.min(3, 1 + Math.floor((n - 4) / 4)),
      glass: n < 6 ? 0 : n < 12 ? 1 : 2,
      portal: n === 8 || (n > 8 && r() < 0.6) ? 1 : 0,
      spare: n <= 3 ? 2 : n <= 11 ? 1 : 0,
      minW: Math.max(0.6, 1.5 - (n - 1) * 0.08),
      indirect: n === 1 ? 0 : n <= 3 ? 1 : n <= 6 ? Math.ceil(targets / 2) : targets - 1,
      deep: n < 5 ? 0 : n < 9 ? 1 : n < 15 ? 2 : 3,
      human: n <= 6 ? 1 : n <= 11 ? 0.8 : n <= 16 ? 0.67 : n <= 22 ? 0.6 : 0.5,
      period: n < 14 ? 5.2 : 4.4
    };
  }
  function cellX(c) { return X0 + (c + 0.5) * CELL; }
  function cellY(r) { return Y0 + (r + 0.5) * CELL; }

  function layout(r, P, n) {
    var occ = [], c, row;
    for (c = 0; c < COLS; c++) { occ.push([]); for (row = 0; row < ROWS; row++) occ[c].push(0); }
    for (c = 2; c <= 5; c++) occ[c][10] = 2;   // cannon area
    occ[3][9] = occ[4][9] = 3;                 // open sky above the cannon
    function free(c2, r2) {
      return c2 >= 0 && c2 < COLS && r2 >= 0 && r2 < ROWS && occ[c2][r2] === 0;
    }
    function pick(rowMax, test) {
      for (var tries = 0; tries < 60; tries++) {
        var cc = r.int(0, COLS - 1), rr = r.int(0, rowMax);
        if (free(cc, rr) && (!test || test(cc, rr))) return [cc, rr];
      }
      return null;
    }
    var lv = { n: n, mirrors: [], blocks: [], portals: [], targets: [], movers: [], rotIdx: [], moverMask: 0, period: P.period };
    var i, p;
    if (P.portal) {
      var a = pick(8), b = null;
      if (!a) return null;
      occ[a[0]][a[1]] = 1;
      b = pick(9, function (cc, rr) { return Math.abs(cc - a[0]) + Math.abs(rr - a[1]) >= 5; });
      if (!b) return null;
      occ[b[0]][b[1]] = 1;
      lv.portals.push({ x: cellX(a[0]), y: cellY(a[1]) }, { x: cellX(b[0]), y: cellY(b[1]) });
    }
    function addMirror(kind, o) {
      var q = pick(9); if (!q) return false;
      occ[q[0]][q[1]] = 1;
      if (kind === 1) lv.rotIdx.push(lv.mirrors.length);
      lv.mirrors.push({ x: cellX(q[0]), y: cellY(q[1]), o: o, kind: kind });
      return true;
    }
    for (i = 0; i < P.rot; i++) if (!addMirror(1, r.int(0, 3))) return null;
    for (i = 0; i < P.glass; i++) if (!addMirror(2, r.chance(0.5) ? 1 : 3)) return null;
    for (i = 0; i < P.mirrors; i++) if (!addMirror(0, r.chance(0.5) ? 1 : 3)) return null;
    for (i = 0; i < P.blocks; i++) {
      p = pick(9); if (!p) return null;
      occ[p[0]][p[1]] = 1;
      var bx = cellX(p[0]), by = cellY(p[1]);
      lv.blocks.push({ x: bx, y: by, x0: bx - BH, y0: by - BH, x1: bx + BH, y1: by + BH });
    }
    function nearTarget(cc, rr) {
      for (var k = 0; k < lv.targets.length; k++) {
        var tg = lv.targets[k];
        if (Math.abs(tg.c - cc) + Math.abs(tg.r - rr) <= 1) return true;
      }
      return false;
    }
    for (i = 0; i < P.movers; i++) {
      var placed = false;
      for (var tries = 0; tries < 40 && !placed; tries++) {
        var vert = r.chance(0.3), cc = r.int(0, vert ? COLS - 1 : COLS - 3), rr = r.int(0, vert ? 6 : 8);
        var ok = true;
        for (var s = 0; s < 3; s++) if (!free(vert ? cc : cc + s, vert ? rr + s : rr) || nearTarget(vert ? cc : cc + s, vert ? rr + s : rr)) ok = false;
        if (!ok) continue;
        for (s = 0; s < 3; s++) occ[vert ? cc : cc + s][vert ? rr + s : rr] = 4;
        lv.movers.push(lv.targets.length);
        lv.moverMask |= 1 << lv.targets.length;
        var ex = vert ? cc : cc + 2, ey = vert ? rr + 2 : rr;
        lv.targets.push({ c: cc + (vert ? 0 : 1), r: rr + (vert ? 1 : 0), x: cellX(cc), y: cellY(rr), mv: { ax: cellX(cc), ay: cellY(rr), bx: cellX(ex), by: cellY(ey), off: r() } });
        placed = true;
      }
      if (!placed) return null;
    }
    lv.occ = occ;
    return lv;
  }

  /* Pick crystal cells using one sweep of the bare board (crystals don't bend
     light, so the beam paths are already known). Each candidate must be hit
     by a run of neighbouring angles; some must need bounces to reach. */
  function* placeTargets(r, lv, P, pre, minSteps) {
    var occ = lv.occ, cands = [], c, row, i, j;
    for (c = 0; c < COLS; c++) for (row = 0; row < ROWS; row++) {
      if (occ[c][row] !== 0) continue;
      if (row === 10 && c >= 2 && c <= 5) continue;
      cands.push({ c: c, r: row, x: cellX(c), y: cellY(row), run: 0, cur: 0, direct: false, minB: 99 });
    }
    for (i = 0; i < NA; i++) {
      if ((i & 127) === 127) yield 0;
      var segs = pre[i].segs;
      for (j = 0; j < cands.length; j++) {
        var cd = cands[j], hit = false;
        for (var k = 0; k < segs.length; k++) {
          if (segEnter(segs[k], cd.x, cd.y, TR) >= 0) {
            hit = true;
            if (segs[k].dep === 0) cd.direct = true;
            if (segs[k].b < cd.minB) cd.minB = segs[k].b;
            break;
          }
        }
        if (hit) { cd.cur++; if (cd.cur > cd.run) cd.run = cd.cur; } else cd.cur = 0;
      }
    }
    cands = cands.filter(function (cd) { return cd.run >= minSteps + 2; });
    // shuffle
    for (i = cands.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); var tmp = cands[i]; cands[i] = cands[j]; cands[j] = tmp; }
    function near(cd) {
      for (var k = 0; k < lv.targets.length; k++) {
        var tg = lv.targets[k];
        if (Math.abs(tg.c - cd.c) <= 1 && Math.abs(tg.r - cd.r) <= 1) return true;
      }
      return false;
    }
    var want = P.targets - lv.targets.length, deep = Math.min(P.deep, want), ind = Math.max(0, Math.min(P.indirect - lv.movers.length, want) - deep);
    function take(test, n) {
      for (var k = 0; k < cands.length && n > 0; k++) {
        var cd = cands[k];
        if (cd.used || !test(cd) || near(cd)) continue;
        if (cd.r >= 9 && r() < 0.5) continue; // keep most crystals off the bottom rows
        cd.used = true; n--;
        lv.targets.push({ c: cd.c, r: cd.r, x: cd.x, y: cd.y, mv: null });
      }
      return n;
    }
    var missDeep = take(function (cd) { return cd.minB >= 2 && !cd.direct; }, deep);
    // deep crystals that don't fit become ordinary hidden ones; allow one short
    var missInd = take(function (cd) { return !cd.direct; }, ind + missDeep);
    if (missInd > 1) return false;
    var rest = P.targets - lv.targets.length;
    if (take(function () { return true; }, rest) && take(function () { return true; }, P.targets - lv.targets.length)) return false;
    return true;
  }

  /* Build level n, proven solvable. Tries random layouts until the solver
     finds a plan within the shot budget. */
  function genLevel(n, seed) { return drain(genLevelG(n, seed)); }
  function* genLevelG(n, seed) {
    var r = TA.rng(seed), P = params(n, r);
    var minSteps = Math.ceil(P.minW / ASTEP - 1e-9);
    for (var attempt = 0; attempt < 60; attempt++) {
      if (attempt === 20 || attempt === 40) { P.deep = Math.max(0, P.deep - 1); P.indirect = Math.max(0, P.indirect - 1); }
      if (attempt === 40 && P.targets > 2) { P.targets--; P.movers = Math.min(P.movers, P.targets); }
      var lv = layout(r, P, n);
      if (!lv) continue;
      var rots = lv.mirrors.map(function (m) { return m.o; }), code = encode(lv, rots), pre = [];
      for (var i = 0; i < NA; i++) { if ((i & 255) === 255) yield 0; pre.push(trace(lv, rots, angOf(i), false)); }
      yield 0;
      if (!(yield* placeTargets(r, lv, P, pre, minSteps))) continue;
      yield 0;
      lv.occ = null;
      var all = (1 << lv.targets.length) - 1, cache = {};
      cache[code] = yield* buildGeoG(lv, code, pre);
      pre = null;
      var plan = yield* solveG(lv, all, code, lv.targets.length + (lv.rotIdx.length ? 1 : 0), minSteps, cache);
      if (!plan || !checkPlan(lv, plan, minSteps)) continue;
      var need = plan.length, nt = lv.targets.length;
      lv.shots = Math.max(Math.min(need + P.spare, nt + (n <= 3 ? 2 : 1)), Math.min(nt, Math.ceil(nt * P.human)));
      lv.need = need; lv.plan = plan; lv.minSteps = minSteps; lv.attempts = attempt + 1;
      lv.tip = PIECE_TIPS[n] || '';
      return lv;
    }
    // last resort (never seen in tests): one open shot
    var fb = { n: n, mirrors: [{ x: cellX(1), y: cellY(3), o: 1, kind: 0 }], blocks: [], portals: [], targets: [{ c: 6, r: 2, x: cellX(6), y: cellY(2), mv: null }], movers: [], rotIdx: [], moverMask: 0, period: 5 };
    var fplan = solve(fb, 1, 0, 1, 4, {});
    fb.shots = 3; fb.need = 1; fb.plan = fplan || []; fb.minSteps = 4; fb.attempts = 999; fb.tip = '';
    return fb;
  }

  /* ================= game state ================= */
  var S;

  function newRun(g) {
    S = {
      seed: Math.floor(g.rng() * 1e9), lives: 3, level: 0, lv: null, rots: [], vis: [], alive: 0,
      shots: 0, aim: -90 * DEG, phase: 'aim', t: 0, lt: 0, beam: null, prev: null, prevKey: '',
      banner: '', bannerSub: '', bannerT: 0, tipT: 0, pops: [], appearT: 0, phaseT: 0,
      crystals: 0, bestMulti: 0, bestBounce: 0, cleared: 0, shotsFired: 0, levelShots: 0,
      drag: null, recoil: 0, wallFlash: [0, 0, 0, 0], pips: [], dialUsed: TA.store.get('tinyarcade_ricochet_dial', false) === true,
      flyers: []
    };
    startLevel(g, 1);
  }

  function startLevel(g, n) {
    S.level = n;
    S.lv = genLevel(n, seedFor(n)); S.job = null; S.nextLv = null;
    resetLevel(g, true);
  }

  function resetLevel(g, fresh) {
    var lv = S.lv;
    S.rots = lv.mirrors.map(function (m) { return m.o; });
    S.vis = lv.mirrors.map(function (m) { return { a: m.o * Math.PI / 4, to: m.o * Math.PI / 4, flash: 0 }; });
    S.alive = (1 << lv.targets.length) - 1;
    S.shards = lv.targets.map(function () { return 0; });
    S.shots = lv.shots; S.levelShots = 0;
    S.phase = 'aim'; S.phaseT = 0; S.beam = null; S.prevKey = ''; S.lt = 0;
    S.appearT = 0;
    S.banner = fresh ? 'LEVEL ' + lv.n : 'TRY AGAIN';
    S.bannerSub = lv.targets.length + (lv.targets.length > 1 ? ' crystals, ' : ' crystal, ') + lv.shots + (lv.shots > 1 ? ' shots' : ' shot');
    S.bannerT = 1.7;
    S.tipT = fresh && lv.tip ? 6 : 0;
    g.stat('level', lv.n); g.stat('shots', S.shots);
    g.sfx(fresh ? 'power' : 'whoosh');
  }

  /* ---------- firing ---------- */
  function fire(g) {
    if (S.phase !== 'aim' || S.shots <= 0) return;
    var lv = S.lv, tr = trace(lv, S.rots, S.aim, true);
    var hits = shotHits(tr.segs, lv, S.alive, S.lt);
    var ev = tr.ev.concat(hits);
    ev.sort(function (a, b) { return a.d - b.d; });
    var end = 0;
    for (var i = 0; i < tr.segs.length; i++) end = Math.max(end, tr.segs[i].d0 + tr.segs[i].len);
    S.beam = { segs: tr.segs, ev: ev, ei: 0, head: 0, speed: 1250, end: end, rots: tr.rots, fade: 1, hitN: 0, bounces: 0, bankShown: false, warpShown: false, fast: 1, hits: hits.length };
    S.shots--; S.levelShots++; S.shotsFired++;
    S.phase = 'fire'; S.phaseT = 0; S.recoil = 1; S.drag = null;
    g.stat('shots', S.shots);
    TA.tone({ f: 1700, f2: 380, d: 0.17, type: 'sawtooth', v: 0.08 });
    TA.tone({ noise: true, f: 900, f2: 5000, d: 0.12, v: 0.08, hp: true });
    g.fx.spray(CX + Math.cos(S.aim) * 30, CY + Math.sin(S.aim) * 30, COL.beam, 12, S.aim, 0.7, 260);
    g.fx.shake(2.5, 0.12); g.buzz(8);
  }

  function ping(b) {
    var f = TA.note(Math.min(13, b), 523);
    TA.tone({ f: f, d: 0.16, type: 'sine', v: 0.15 });
    TA.tone({ f: f * 2, d: 0.09, type: 'triangle', v: 0.05 });
  }

  function pop(str, color, size) {
    var live = 0;
    for (var i = 0; i < S.pops.length; i++) if (S.pops[i].t < 0.8) live++;
    S.pops.push({ str: str, color: color || '#ffe27a', size: size || 30, t: 0, y: 168 + 36 * Math.min(3, live) });
    if (S.pops.length > 4) S.pops.shift();
  }

  function onEvent(g, e) {
    var bm = S.beam, col = BEAMC[Math.min(BEAMC.length - 1, e.b)];
    if (e.type !== 'crystal' && e.type !== 'rot' && e.b > bm.bounces) bm.bounces = e.b;
    if (e.type === 'crystal') {
      if (!(S.alive & (1 << e.k))) return;
      S.alive &= ~(1 << e.k); S.shards[e.k] = 1;
      bm.hitN++; S.crystals++;
      var pts = 100 * bm.hitN + 25 * e.b;
      g.addScore(pts);
      var tc = S.lv.targets[e.k].mv ? COL.mover : COL.crystal;
      g.fx.burst(e.x, e.y, tc, 22, 300, 3, 0.7);
      g.fx.burst(e.x, e.y, '#ffffff', 8, 180, 2, 0.4);
      g.fx.ring(e.x, e.y, tc, 46, 0.4);
      g.fx.text(e.x, e.y - 18, '+' + pts, bm.hitN > 1 ? '#ffe27a' : '#ffffff', 16 + Math.min(10, bm.hitN * 2));
      g.fx.shake(4 + bm.hitN * 1.5, 0.18); g.fx.hitstop(0.035);
      TA.tone({ noise: true, f: 7000, f2: 1800, d: 0.2, v: 0.16, hp: true });
      g.sfx('coin', Math.min(9, bm.hitN * 2 + Math.floor(e.b / 2)));
      g.buzz(14);
      if (bm.hitN > S.bestMulti) S.bestMulti = bm.hitN;
      if (e.b > S.bestBounce) S.bestBounce = e.b;
      if (bm.hitN >= 2) {
        var names = ['', '', 'DOUBLE!', 'TRIPLE!', 'QUAD!'];
        pop(bm.hitN < names.length ? names[bm.hitN] : bm.hitN + 'x MEGA SHOT!', '#ffe27a', 30 + Math.min(14, bm.hitN * 3));
        g.sfx('combo', bm.hitN * 2);
        g.fx.flash('#ffe27a', 0.12);
      }
      if (e.b >= 4 && !bm.bankShown) { bm.bankShown = true; pop(e.b + ' BOUNCE BANK SHOT', '#7df9ff', 22); }
      if (e.warp && !bm.warpShown) { bm.warpShown = true; pop('WARP SHOT', COL.portal, 22); }
      if (!S.alive) bm.fast = Math.max(bm.fast, 2.5);
      return;
    }
    if (e.type === 'wall' || e.type === 'corner') {
      ping(e.b);
      g.fx.spray(e.x, e.y, col, 6, Math.atan2(CY - e.y, CX - e.x), 1.6, 170);
      if (e.x <= X0 + 0.01) S.wallFlash[0] = 1; if (e.x >= X1 - 0.01) S.wallFlash[1] = 1;
      if (e.y <= Y0 + 0.01) S.wallFlash[2] = 1; if (e.y >= Y1 - 0.01) S.wallFlash[3] = 1;
      if (e.type === 'corner') { g.fx.ring(e.x, e.y, '#ffffff', 40, 0.4); pop('CORNER SHOT!', '#ffffff', 22); }
    } else if (e.type === 'mirror' || e.type === 'glass') {
      ping(e.b);
      g.fx.burst(e.x, e.y, col, e.type === 'glass' ? 10 : 6, 150, 2, 0.35);
      if (S.vis[e.idx]) S.vis[e.idx].flash = 1;
      if (e.type === 'glass') TA.tone({ f: 2400, f2: 3200, d: 0.12, type: 'sine', v: 0.06 });
    } else if (e.type === 'rot') {
      var v = S.vis[e.idx]; v.to += Math.PI / 4; v.flash = 1;
      g.sfx('click');
      g.fx.ring(e.x, e.y, COL.rot, 30, 0.3);
    } else if (e.type === 'portal') {
      TA.tone({ f: 300, f2: 1300, d: 0.2, type: 'sine', v: 0.13 });
      g.fx.ring(e.x, e.y, COL.portal, 36, 0.35); g.fx.ring(e.ex, e.ey, COL.portal, 36, 0.35);
      g.fx.burst(e.ex, e.ey, COL.portal, 10, 160, 2.2, 0.4);
    } else if (e.type === 'block' || e.type === 'cannon') {
      TA.tone({ noise: true, f: 900, f2: 120, d: 0.18, v: 0.14 });
      g.fx.burst(e.x, e.y, e.type === 'block' ? COL.block : COL.cannon, 10, 120, 2.2, 0.4);
    } else if (e.type === 'spent' || e.type === 'end') {
      TA.tone({ noise: true, f: 2600, f2: 300, d: 0.22, v: 0.08 });
      g.fx.burst(e.x, e.y, col, 8, 90, 2, 0.5);
    }
  }

  function resolveShot(g) {
    var bm = S.beam;
    S.rots = bm.rots;
    for (var i = 0; i < S.vis.length; i++) S.vis[i].to = Math.round(S.vis[i].to / (Math.PI / 4)) * Math.PI / 4;
    S.beam = null; S.prevKey = '';
    if (!bm.hits) { g.sfx('miss'); }
    if (!S.alive) {
      S.phase = 'clear'; S.phaseT = 0; S.cleared++;
      S.pips = [];
      for (i = 0; i < S.shots; i++) S.pips.push({ at: 0.55 + i * 0.2, done: false, i: i });
      S.banner = 'LEVEL CLEAR'; S.bannerSub = S.shots ? S.shots + ' spare shot' + (S.shots > 1 ? 's' : '') + ' bonus' : 'Nice shooting'; S.bannerT = 1.9;
      if (S.levelShots === 1 && S.lv.targets.length >= 2) { g.addScore(500); pop('ONE SHOT CLEAR! +500', '#7dffb8', 24); }
      g.sfx('win'); g.fx.flash('#7df9ff', 0.18);
      startJob();
      return;
    }
    if (S.shots <= 0) {
      S.phase = 'fail'; S.phaseT = 0; S.lives--;
      g.sfx('hurt'); g.fx.flash('#ff2e5b', 0.35); g.fx.shake(9, 0.35); g.buzz([30, 40, 60]);
      S.banner = S.lives > 0 ? 'OUT OF SHOTS' : 'NO LIVES LEFT';
      S.bannerSub = S.lives > 0 ? pc(S.alive) + ' crystal' + (pc(S.alive) > 1 ? 's' : '') + ' left. The level resets.' : '';
      S.bannerT = 1.8;
      return;
    }
    S.phase = 'aim'; S.phaseT = 0;
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.t += dt; S.phaseT += dt; S.appearT += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.tipT > 0 && S.phase === 'aim') S.tipT -= dt;
    if (S.recoil > 0) S.recoil = Math.max(0, S.recoil - dt * 4);
    for (var i = 0; i < 4; i++) S.wallFlash[i] = Math.max(0, S.wallFlash[i] - dt * 3);
    for (i = 0; i < S.vis.length; i++) {
      var v = S.vis[i];
      v.a += (v.to - v.a) * (1 - Math.exp(-18 * dt));
      v.flash = Math.max(0, v.flash - dt * 3);
    }
    for (i = 0; i < S.shards.length; i++) if (S.shards[i] > 0) S.shards[i] = Math.max(0, S.shards[i] - dt * 2.5);
    for (i = S.pops.length - 1; i >= 0; i--) { S.pops[i].t += dt; if (S.pops[i].t > 1.25) S.pops.splice(i, 1); }
    for (i = S.flyers.length - 1; i >= 0; i--) {
      var fl = S.flyers[i];
      fl.t += dt / 0.5;
      if (fl.t >= 1) {
        S.flyers.splice(i, 1);
        g.addScore(250); g.sfx('coin', 5 + fl.n);
        g.fx.burst(W - 34, 26, '#ffe27a', 14, 200, 2.4);
        g.fx.text(W - 44, 52, '+250', '#ffe27a', 17);
      }
    }

    if (S.phase === 'aim') {
      S.lt += dt;
      var k = g.keys, rot = 0;
      if (k.ArrowLeft || k.KeyA) rot -= 1;
      if (k.ArrowRight || k.KeyD) rot += 1;
      if (rot) {
        var fine = k.ShiftLeft || k.ShiftRight, sp = (fine ? 5 : 55) * DEG;
        setAim(S.aim + rot * sp * dt, fine ? 1 : 5);
      }
    } else if (S.phase === 'fire') {
      var bm = S.beam;
      bm.speed += 1100 * dt;
      bm.head += bm.speed * bm.fast * dt;
      while (bm.ei < bm.ev.length && bm.ev[bm.ei].d <= bm.head) { onEvent(g, bm.ev[bm.ei]); bm.ei++; }
      if (bm.head >= bm.end) { bm.head = bm.end; S.phase = 'resolve'; S.phaseT = 0; }
      // spark trail at the beam heads
      if (Math.random() < 0.6) {
        for (i = 0; i < bm.segs.length; i++) {
          var sg = bm.segs[i], h = bm.head - sg.d0;
          if (h > 0 && h < sg.len) g.fx.burst(sg.x0 + sg.ux * h, sg.y0 + sg.uy * h, BEAMC[Math.min(8, sg.b)], 1, 90, 1.6, 0.3);
        }
      }
    } else if (S.phase === 'resolve') {
      S.beam.fade = Math.max(0, 1 - S.phaseT / 0.4);
      if (S.phaseT >= 0.4) resolveShot(g);
    } else if (S.phase === 'clear') {
      runJob(6);
      for (i = 0; i < S.pips.length; i++) {
        var pp = S.pips[i];
        if (!pp.done && S.phaseT >= pp.at) {
          // each spare shot flies up to the score
          pp.done = true;
          S.flyers.push({ x0: pipX(pp.i), y0: 612, t: 0, n: i });
          g.fx.burst(pipX(pp.i), 612, '#7df9ff', 10, 160, 2.2);
          TA.tone({ f: 500 + i * 60, f2: 1400 + i * 120, d: 0.18, type: 'triangle', v: 0.09 });
          S.shots--; g.stat('shots', Math.max(0, S.shots));
        }
      }
      var endAt = Math.max(1.8, 0.55 + S.pips.length * 0.2 + 0.9);
      if (S.phaseT >= endAt) {
        runJob(1e9);
        S.level++; S.lv = S.nextLv; S.nextLv = null;
        resetLevel(g, true);
      }
    } else if (S.phase === 'fail') {
      if (S.phaseT >= 1.7) {
        if (S.lives > 0) resetLevel(g, false);
        else {
          S.phase = 'dead';
          var bk = 'tinyarcade_ricochet_' + (g.mode === 'daily' ? 'daily_' + TA.todaySeed() + '_' : '') + 'level', bl = TA.store.get(bk, 0);
          if (typeof bl !== 'number') bl = 0;
          var newBest = S.level > bl;
          if (newBest) TA.store.set(bk, S.level);
          g.over({
            title: 'Out of lives',
            message: 'You reached level ' + S.level + '. ' + (newBest && bl ? 'That is your furthest yet!' : 'Your furthest is level ' + Math.max(bl, S.level) + '.'),
            stats: [['Level', S.level], ['Crystals', S.crystals], ['Best shot', S.bestMulti + ' at once'], ['Longest bank', S.bestBounce + ' bounces']],
            delay: 300
          });
        }
      }
    }
  }

  /* the next level is built a slice at a time during the clear animation */
  function seedFor(n) { return (S.seed + n * 7919) >>> 0; }
  function startJob() { S.nextLv = null; S.job = genLevelG(S.level + 1, seedFor(S.level + 1)); }
  function runJob(ms) {
    if (!S.job) return;
    var t0 = Date.now(), r;
    do { r = S.job.next(); } while (!r.done && Date.now() - t0 < ms);
    if (r.done) { S.nextLv = r.value; S.job = null; }
  }

  function setAim(a, tickStep) {
    var na = C(a, A0 * DEG, A1 * DEG);
    if (tickStep) {
      var before = Math.floor(S.aim / DEG / tickStep), after = Math.floor(na / DEG / tickStep);
      if (before !== after) TA.tone({ f: tickStep === 1 ? 1800 : 1300, d: 0.02, type: 'square', v: 0.025 });
    }
    S.aim = na;
  }
  function aimAt(x, y) {
    var dx = x - CX, dy = Math.min(y - CY, -1);
    var a = Math.atan2(dy, dx);
    if (y >= CY - 1) a = dx >= 0 ? A1 * DEG : A0 * DEG;
    setAim(a, 0);
  }
  function inCancel(p) { return TA.dist(p.x, p.y, CX, CY - 4) < 34; }

  /* ---------- drawing ---------- */
  function pipX(i) { return 34 + i * 19; }

  function drawBg(g, ctx) {
    ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, W, H);
    var gr = ctx.createLinearGradient(0, Y0, 0, Y1);
    gr.addColorStop(0, '#0a0f2a'); gr.addColorStop(1, '#070a1c');
    ctx.fillStyle = gr; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(90,120,255,0.07)';
    ctx.beginPath();
    for (var c = 1; c < COLS; c++) { ctx.moveTo(X0 + c * CELL, Y0); ctx.lineTo(X0 + c * CELL, Y1); }
    for (var r = 1; r < ROWS; r++) { ctx.moveTo(X0, Y0 + r * CELL); ctx.lineTo(X1, Y0 + r * CELL); }
    ctx.stroke();
    // cell dots
    ctx.fillStyle = 'rgba(125,160,255,0.12)';
    for (c = 1; c < COLS; c++) for (r = 1; r < ROWS; r++) { ctx.fillRect(X0 + c * CELL - 1, Y0 + r * CELL - 1, 2, 2); }
    // mirror walls
    var pulse = 0.5 + 0.12 * Math.sin(S.t * 2);
    var sides = [[X0, Y0, X0, Y1], [X1, Y0, X1, Y1], [X0, Y0, X1, Y0], [X0, Y1, X1, Y1]];
    ctx.save(); ctx.lineCap = 'round';
    for (var i = 0; i < 4; i++) {
      var s = sides[i], f = S.wallFlash[i];
      ctx.strokeStyle = 'rgba(125,249,255,' + (0.12 + 0.35 * f) + ')'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
      ctx.strokeStyle = f > 0.05 ? 'rgba(233,254,255,' + (pulse + 0.5 * f) + ')' : 'rgba(150,200,255,' + pulse + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
    }
    ctx.restore();
  }

  function appear(k) { return TA.ease(C((S.appearT - 0.05 * k) * 3.5, 0, 1)); }

  function drawPieces(g, ctx) {
    var lv = S.lv, i, t = S.t, ap, k = 0;
    // moving crystal tracks
    for (i = 0; i < lv.movers.length; i++) {
      var tg = lv.targets[lv.movers[i]];
      if (!(S.alive & (1 << lv.movers[i]))) continue;
      ctx.save(); ctx.strokeStyle = 'rgba(61,220,151,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([3, 7]);
      ctx.beginPath(); ctx.moveTo(tg.mv.ax, tg.mv.ay); ctx.lineTo(tg.mv.bx, tg.mv.by); ctx.stroke(); ctx.restore();
      ctx.fillStyle = 'rgba(61,220,151,0.35)';
      ctx.beginPath(); ctx.arc(tg.mv.ax, tg.mv.ay, 3, 0, 6.283); ctx.arc(tg.mv.bx, tg.mv.by, 3, 0, 6.283); ctx.fill();
    }
    // portals
    for (i = 0; i < lv.portals.length; i++) {
      var p = lv.portals[i]; ap = appear(k++);
      if (ap <= 0) continue;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y, 34 * ap, COL.portal, 0.5);
      ctx.restore();
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(ap, ap);
      ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.arc(0, 0, PR, 0, 6.283); ctx.fill();
      ctx.strokeStyle = COL.portal; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, PR, 0, 6.283); ctx.stroke();
      ctx.lineWidth = 2;
      for (var a = 0; a < 3; a++) {
        var ra = t * (i ? -2.2 : 2.2) + a * 2.094;
        ctx.strokeStyle = 'rgba(255,190,110,' + (0.8 - a * 0.2) + ')';
        ctx.beginPath(); ctx.arc(0, 0, PR - 4 - a * 3, ra, ra + 1.9); ctx.stroke();
      }
      TA.text(ctx, i ? 'B' : 'A', 0, 0.5, 9, '#ffd9a8', 'center', '800');
      ctx.restore();
    }
    // blocks
    for (i = 0; i < lv.blocks.length; i++) {
      var b = lv.blocks[i]; ap = appear(k++);
      if (ap <= 0) continue;
      ctx.save(); ctx.translate(b.x, b.y); ctx.scale(ap, ap);
      ctx.fillStyle = '#020205'; TA.rrect(ctx, -BH, -BH, BH * 2, BH * 2, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,79,123,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,79,123,0.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-BH + 5, -BH + 5); ctx.lineTo(BH - 5, BH - 5); ctx.moveTo(BH - 5, -BH + 5); ctx.lineTo(-BH + 5, BH - 5); ctx.stroke();
      ctx.restore();
    }
    // mirrors and glass
    for (i = 0; i < lv.mirrors.length; i++) {
      var m = lv.mirrors[i], v = S.vis[i]; ap = appear(k++);
      if (ap <= 0) continue;
      var ux = Math.cos(v.a), uy = Math.sin(v.a), L = MH * ap;
      var col = m.kind === 1 ? COL.rot : m.kind === 2 ? COL.glass : COL.mirror;
      if (m.kind === 1) {
        // turning ring with arrow
        ctx.save(); ctx.strokeStyle = 'rgba(255,209,102,' + (0.3 + 0.5 * v.flash) + ')'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(m.x, m.y, 21 * ap, v.a + 0.5, v.a + 2.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(m.x, m.y, 21 * ap, v.a + 3.64, v.a + 5.74); ctx.stroke();
        var ea = v.a + 2.6, exx = m.x + Math.cos(ea) * 21 * ap, eyy = m.y + Math.sin(ea) * 21 * ap;
        ctx.fillStyle = 'rgba(255,209,102,' + (0.5 + 0.5 * v.flash) + ')';
        ctx.beginPath(); ctx.moveTo(exx + Math.cos(ea + 1.57) * 5, eyy + Math.sin(ea + 1.57) * 5); ctx.lineTo(exx + Math.cos(ea) * 4, eyy + Math.sin(ea) * 4); ctx.lineTo(exx - Math.cos(ea) * 4, eyy - Math.sin(ea) * 4); ctx.fill();
        ctx.restore();
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, m.x, m.y, 26 * ap, col, 0.25 + 0.45 * v.flash);
      ctx.lineCap = 'round';
      ctx.strokeStyle = col; ctx.globalAlpha = m.kind === 2 ? 0.25 : 0.35; ctx.lineWidth = m.kind === 2 ? 9 : 8;
      ctx.beginPath(); ctx.moveTo(m.x - ux * L, m.y - uy * L); ctx.lineTo(m.x + ux * L, m.y + uy * L); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = m.kind === 2 ? 2 : 3.2;
      ctx.strokeStyle = v.flash > 0.3 ? '#ffffff' : col;
      if (m.kind === 2) ctx.setLineDash([5, 3]);
      ctx.beginPath(); ctx.moveTo(m.x - ux * L, m.y - uy * L); ctx.lineTo(m.x + ux * L, m.y + uy * L); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(m.x, m.y, 2.2 * ap, 0, 6.283); ctx.fill();
    }
    // crystals
    for (i = 0; i < lv.targets.length; i++) {
      ap = appear(k++);
      var alive = S.alive & (1 << i), sh = S.shards[i];
      if (!alive && sh <= 0) continue;
      if (ap <= 0) continue;
      var tp = tpos(lv, i, S.lt), cx = tp.x, cy = tp.y, mv = !!lv.targets[i].mv;
      var tc = mv ? COL.mover : COL.crystal;
      if (!alive) { // shatter flash
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, cx, cy, 40 * (1.5 - sh * 0.5), '#ffffff', sh * 0.8);
        ctx.restore();
        continue;
      }
      var bob = Math.sin(t * 2.4 + i) * 1.5, rr = 12 * ap, spin = t * 0.9 + i;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, cx, cy + bob, 30 * ap, tc, 0.55 + 0.15 * Math.sin(t * 4 + i));
      ctx.restore();
      ctx.save(); ctx.translate(cx, cy + bob);
      var sx = 0.75 + 0.25 * Math.abs(Math.cos(spin));
      ctx.scale(sx, 1);
      ctx.fillStyle = 'rgba(30,6,24,0.9)';
      ctx.beginPath(); ctx.moveTo(0, -rr * 1.2); ctx.lineTo(rr, -rr * 0.2); ctx.lineTo(rr * 0.55, rr); ctx.lineTo(-rr * 0.55, rr); ctx.lineTo(-rr, -rr * 0.2); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = tc; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-rr, -rr * 0.2); ctx.lineTo(rr, -rr * 0.2); ctx.moveTo(0, -rr * 1.2); ctx.lineTo(-rr * 0.35, -rr * 0.2); ctx.lineTo(0, rr); ctx.lineTo(rr * 0.35, -rr * 0.2); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(-rr * 0.3, -rr * 0.5, 1.8, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  function previewSegs() {
    var key = S.aim.toFixed(5) + '|' + S.rots.join('');
    if (key !== S.prevKey) { S.prevKey = key; S.prev = trace(S.lv, S.rots, S.aim, true); }
    return S.prev;
  }

  function dots(ctx, x0, y0, ux, uy, len, a0, a1, gap) {
    var n = Math.floor(len / gap);
    for (var i = 1; i <= n; i++) {
      var f = i / Math.max(1, n), a = a0 + (a1 - a0) * f;
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(x0 + ux * i * gap, y0 + uy * i * gap, 1.7, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPreview(g, ctx) {
    var pr = previewSegs(), segs = pr.segs, cancel = S.drag && S.drag.cancel;
    var base = cancel ? 0.18 : 0.62;
    ctx.save(); ctx.fillStyle = '#e9feff';
    var first = segs[0];
    if (first) {
      dots(ctx, first.x0, first.y0, first.ux, first.uy, first.len, base, base, 9);
      var e0 = pr.ev[0];
      // contact marker
      ctx.globalAlpha = cancel ? 0.2 : 0.7; ctx.strokeStyle = '#e9feff'; ctx.lineWidth = 1.5;
      if (e0 && (e0.type === 'block' || e0.type === 'cannon')) {
        ctx.beginPath(); ctx.moveTo(first.x1 - 5, first.y1 - 5); ctx.lineTo(first.x1 + 5, first.y1 + 5); ctx.moveTo(first.x1 + 5, first.y1 - 5); ctx.lineTo(first.x1 - 5, first.y1 + 5); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(first.x1, first.y1, 4 + Math.sin(S.t * 8), 0, 6.283); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (var i = 1; i < segs.length; i++) {
        var s = segs[i];
        if (s.dep !== 1) continue;
        dots(ctx, s.x0, s.y0, s.ux, s.uy, Math.min(s.len, 130), base * 0.8, 0, 9);
      }
    }
    ctx.restore();
  }

  function drawBeam(g, ctx) {
    var bm = S.beam;
    if (!bm) return;
    var fade = bm.fade, i, sg, vis;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    var passes = [[12, 0.16], [5, 0.45], [2, 1]];
    for (var p = 0; p < 3; p++) {
      for (i = 0; i < bm.segs.length; i++) {
        sg = bm.segs[i]; vis = Math.min(sg.len, bm.head - sg.d0);
        if (vis <= 0) continue;
        var col = p === 2 ? '#ffffff' : BEAMC[Math.min(BEAMC.length - 1, sg.b)];
        ctx.globalAlpha = passes[p][1] * fade * (p === 2 ? 0.9 : 1);
        ctx.strokeStyle = col; ctx.lineWidth = passes[p][0] * (0.7 + 0.3 * fade);
        ctx.beginPath(); ctx.moveTo(sg.x0, sg.y0); ctx.lineTo(sg.x0 + sg.ux * vis, sg.y0 + sg.uy * vis); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // beam heads
    if (S.phase === 'fire') {
      for (i = 0; i < bm.segs.length; i++) {
        sg = bm.segs[i]; vis = bm.head - sg.d0;
        if (vis > 0 && vis < sg.len) {
          var hx = sg.x0 + sg.ux * vis, hy = sg.y0 + sg.uy * vis;
          glow(ctx, hx, hy, 22, BEAMC[Math.min(8, sg.b)], 1);
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx, hy, 3.2, 0, 6.283); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawCannon(g, ctx) {
    var a = S.aim, rc = S.recoil * 6, ready = S.phase === 'aim';
    ctx.save();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, CX, CY, 46, COL.cannon, ready ? 0.45 + 0.15 * Math.sin(S.t * 3) : 0.3);
    ctx.restore();
    // barrel
    ctx.translate(CX, CY); ctx.rotate(a);
    ctx.fillStyle = '#0d1430'; ctx.strokeStyle = COL.cannon; ctx.lineWidth = 2;
    TA.rrect(ctx, 4 - rc, -6, 30, 12, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ready ? '#e9feff' : 'rgba(233,254,255,0.4)';
    ctx.fillRect(28 - rc, -2.5, 6, 5);
    ctx.restore();
    // base dome
    ctx.fillStyle = '#0b1028'; ctx.strokeStyle = COL.cannon; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(CX, CY, CANNON_R + 3, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = S.drag && S.drag.cancel ? '#ff4f7b' : (ready ? '#7df9ff' : '#3a5a80');
    ctx.beginPath(); ctx.arc(CX, CY, 6 + (ready ? Math.sin(S.t * 5) : 0), 0, 6.283); ctx.fill();
    if (S.drag && S.drag.cancel) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CX - 4, CY - 4); ctx.lineTo(CX + 4, CY + 4); ctx.moveTo(CX + 4, CY - 4); ctx.lineTo(CX - 4, CY + 4); ctx.stroke();
    }
  }

  function drawStrip(g, ctx) {
    var i, lv = S.lv;
    // dial ticks that scroll as the aim turns
    var off = (S.aim / DEG) * 4;
    ctx.save();
    ctx.beginPath(); ctx.rect(X0, Y1 + 4, X1 - X0, H - Y1 - 4); ctx.clip();
    ctx.strokeStyle = 'rgba(125,249,255,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = -((off % 12) + 12) % 12; x < W; x += 12) {
      var big = Math.round((x + off) / 12) % 5 === 0;
      ctx.moveTo(x, H - 4); ctx.lineTo(x, H - (big ? 14 : 9));
    }
    ctx.stroke();
    ctx.restore();
    // shots
    TA.text(ctx, 'SHOTS', 24, 593, 10, '#7a84ad', 'left', '800');
    var shown = Math.max(0, S.shots), maxShow = 8;
    for (i = 0; i < Math.min(maxShow, Math.max(shown, S.phase === 'clear' ? S.pips.length : 0)); i++) {
      var on = i < shown, px = pipX(i);
      if (S.phase === 'clear') on = i < S.pips.length && !S.pips[i].done;
      if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, 612, 14, '#7df9ff', 0.7); ctx.restore(); }
      ctx.fillStyle = on ? '#e9feff' : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(px, 612, 5.5, 0, 6.283); ctx.fill();
    }
    if (shown > maxShow) TA.text(ctx, '+' + (shown - maxShow), pipX(maxShow) + 4, 612, 11, '#7df9ff', 'left');
    if (shown === 1 && S.phase === 'aim') TA.text(ctx, 'LAST SHOT', 24, 630, 9, 'rgba(255,79,123,' + (0.6 + 0.4 * Math.sin(S.t * 6)) + ')', 'left', '800');
    // crystals left
    TA.text(ctx, 'CRYSTALS', W - 24, 593, 10, '#7a84ad', 'right', '800');
    var n = lv.targets.length;
    for (i = 0; i < n; i++) {
      var cx = W - 30 - (n - 1 - i) * 17, alive = S.alive & (1 << i);
      ctx.fillStyle = alive ? (lv.targets[i].mv ? COL.mover : COL.crystal) : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.moveTo(cx, 604); ctx.lineTo(cx + 6, 611); ctx.lineTo(cx, 620); ctx.lineTo(cx - 6, 611); ctx.closePath(); ctx.fill();
    }
    if (!S.dialUsed && S.level <= 3 && S.phase === 'aim') TA.text(ctx, 'slide here to fine tune', CX, 622, 10, 'rgba(154,163,199,' + (0.55 + 0.2 * Math.sin(S.t * 3)) + ')', 'center', '600');
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    drawPieces(g, ctx);
    if (S.phase === 'aim' && g.state() !== 'over') drawPreview(g, ctx);
    drawBeam(g, ctx);
    drawCannon(g, ctx);
    drawStrip(g, ctx);
  }

  function heart(ctx, x, y, on, s) {
    ctx.fillStyle = on ? '#ff4f7b' : 'rgba(255,255,255,0.16)';
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-10, -2, -5, -10, 0, -4); ctx.bezierCurveTo(5, -10, 10, -2, 0, 6); ctx.fill();
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    // top HUD
    for (var i = 0; i < 3; i++) {
      var on = i < S.lives, s = 1;
      if (S.phase === 'fail' && i === S.lives) { on = S.phaseT < 0.6 && Math.floor(S.phaseT * 12) % 2 === 0; s = 1 + S.phaseT * 0.6; }
      heart(ctx, 24 + i * 22, 26, on, s);
    }
    TA.text(ctx, 'LEVEL ' + S.level, W / 2, 24, 17, '#ffffff');
    var info = S.tipT > 0 && S.lv.tip ? S.lv.tip : pc(S.alive) + ' of ' + S.lv.targets.length + ' crystals left', infoCol = S.tipT > 0 && S.lv.tip ? '#ffd166' : '#9aa3c7';
    if (S.beam && S.beam.bounces > 0) { info = S.beam.bounces + (S.beam.bounces > 1 ? ' bounces' : ' bounce'); infoCol = BEAMC[Math.min(8, S.beam.bounces)]; }
    TA.text(ctx, info, W / 2, 47, 11.5, infoCol, 'center', '700');
    TA.text(ctx, String(g.score), W - 18, 26, 17, '#ffe27a', 'right');
    // banner
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.4, 0, 1), age = 1.9 - S.bannerT, sc = 1 + Math.max(0, 0.25 - age) * 1.4;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(5,6,15,0.55)'; ctx.fillRect(0, H * 0.4 - 38, W, 72);
      ctx.font = '800 ' + Math.round(32 * sc) + 'px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(S.banner, W / 2, H * 0.4 - 8);
      ctx.fillStyle = S.phase === 'fail' ? '#ff6b8b' : S.phase === 'clear' ? '#7dffb8' : '#ffffff';
      ctx.fillText(S.banner, W / 2, H * 0.4 - 8);
      if (S.bannerSub) {
        /* the second line always fits inside the canvas: shrink it to the width first */
        var subSz = 14;
        ctx.font = '700 ' + subSz + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
        var subW = ctx.measureText(S.bannerSub).width;
        if (subW > W - 40) subSz = Math.max(10, Math.floor(subSz * (W - 40) / subW));
        TA.text(ctx, S.bannerSub, W / 2, H * 0.4 + 22, subSz, '#c9d6ff', 'center', '700');
      }
      ctx.globalAlpha = 1;
    }
    // spare shots flying to the score
    for (i = 0; i < S.flyers.length; i++) {
      var f = S.flyers[i], e = TA.ease(f.t), u = 1 - e;
      var fx = u * u * f.x0 + 2 * u * e * (f.x0 + 60) + e * e * (W - 34);
      var fy = u * u * f.y0 + 2 * u * e * 330 + e * e * 26;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, fx, fy, 22, '#7df9ff', 0.9);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    // big trick text
    for (i = 0; i < S.pops.length; i++) {
      var p = S.pops[i], k = p.t / 1.25, scl = p.t < 0.12 ? 0.4 + p.t / 0.12 * 0.8 : 1.2 - Math.min(0.2, (p.t - 0.12) * 1.2);
      ctx.globalAlpha = C((1.25 - p.t) / 0.35, 0, 1);
      ctx.font = '900 ' + Math.round(p.size * scl) + 'px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var y = p.y - k * 30;
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(p.str, W / 2, y);
      ctx.fillStyle = p.color; ctx.fillText(p.str, W / 2, y);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- attract mode on the start and game over screens ---------- */
  function idle(g, dt) {
    if (!S) return;
    S.t += dt; S.appearT += dt;
    if (g.state() === 'ready') {
      S.lt += dt; S.bannerT = 0;
      S.aim = (-90 + 58 * Math.sin(S.t * 0.5)) * DEG;
    }
    for (var i = 0; i < S.vis.length; i++) { var v = S.vis[i]; v.a += (v.to - v.a) * (1 - Math.exp(-18 * dt)); v.flash = Math.max(0, v.flash - dt * 3); }
    for (i = 0; i < 4; i++) S.wallFlash[i] = Math.max(0, S.wallFlash[i] - dt * 3);
    for (i = S.pops.length - 1; i >= 0; i--) { S.pops[i].t += dt; if (S.pops[i].t > 1.25) S.pops.splice(i, 1); }
    if (S.bannerT > 0) S.bannerT -= dt;
  }

  /* ---------- debug hook for tests ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__ricochet = function () { return S; };
    window.__ricochetApi = { jump: function (n) { startLevel(TA.current, n); }, checkPlan: checkPlan, trace: trace, solve: solve, genLevel: genLevel, genLevelG: genLevelG, shotHits: shotHits, encode: encode, decode: decode, angOf: angOf, buildGeo: buildGeo, params: params, tpos: tpos, consts: { X0: X0, X1: X1, Y0: Y0, Y1: Y1, CX: CX, CY: CY, TIP: TIP, A0: A0, A1: A1, ASTEP: ASTEP, NA: NA, MAXB: MAXB, DEG: DEG, MH: MH, UX: UX, UY: UY } };
  }

  TA.run({
    slug: 'ricochet', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'New puzzles forever. They get trickier every level.' },
      { id: 'daily', label: "Today's run", hint: 'The same levels for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onMode: function (g) { newRun(g); },
    down: function (g, p, e) {
      if (S.phase === 'fire') { S.beam.fast = 3; return; }
      if (S.phase !== 'aim') return;
      if (inCancel(p)) S.drag = { mode: 'point', cancel: true, moved: false };
      else if (p.y > Y1 + 2) { S.drag = { mode: 'dial', sx: p.x, sa: S.aim, cancel: false }; if (!S.dialUsed) { S.dialUsed = true; TA.store.set('tinyarcade_ricochet_dial', true); } }
      else { S.drag = { mode: 'point', cancel: false }; aimAt(p.x, p.y); }
      g.sfx('tick');
    },
    move: function (g, p, dx, dy, e) {
      if (S.phase !== 'aim') return;
      var d = S.drag;
      if (d && g.ptr.down) {
        if (d.mode === 'dial') setAim(d.sa + (p.x - d.sx) * 0.15 * DEG, 1);
        else {
          d.cancel = inCancel(p);
          if (!d.cancel) aimAt(p.x, p.y);
        }
      } else if (e.pointerType === 'mouse' && p.y < Y1 && (Math.abs(dx) + Math.abs(dy) > 1.5)) {
        aimAt(p.x, p.y);
      }
    },
    up: function (g, p, info, e) {
      var d = S.drag;
      S.drag = null;
      if (!d || S.phase !== 'aim') return;
      if (d.cancel) { g.sfx('click'); return; }
      fire(g);
    },
    key: function (g, k) {
      if (k === 'Space' || k === 'Enter' || k === 'KeyF' || k === 'ArrowUp' || k === 'KeyW') {
        if (S.phase === 'aim') fire(g);
        else if (S.phase === 'fire') S.beam.fast = 3;
      }
    }
  });
})();
