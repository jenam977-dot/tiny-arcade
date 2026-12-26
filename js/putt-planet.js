/* Putt Planet — mini golf in space. Pull back from the ball and let go to
   shoot. Planets bend the ball's path with gravity; later holes add bumpers,
   boost pads, wormholes, drifting asteroids and black holes. Every course is
   9 generated holes, and every hole is proven solvable before you see it:
   the generator searches shot angles and powers with the same physics the
   game uses, and par comes from that search. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;

  /* ---------- physics constants (shared by game, preview and solver) ---------- */
  var STEP = 1 / 200;            // fixed physics step
  var BR = 6;                    // ball radius
  var CUP_R = 11;                // cup radius (ball centre must be inside)
  var SINK_V = 300;              // faster than this over the cup: lip out
  var FUNNEL_R = CUP_R + 7, FUNNEL_A = 720;
  var MU = 250, LIN = 0.3;       // rolling friction (px/s²) and linear drag (1/s)
  var VMIN = 90, VMAX = 820, MAXV = 1050;
  var WT = 5;                    // half thickness of wall segments
  var WALL_E = 0.72, PLANET_E = 0.5, AST_E = 0.85, BUMP_KICK = 170;
  var REST_V = 28;               // slower impacts than this become resting contact
  var PAD_A = 950;
  var DECAY_T = 7, FORCE_T = 13; // orbit rule: friction ramps up after 7 s, forced stop at 13 s
  var PULL = 150;                // drag length for full power
  var BOX = { x0: 10, y0: 50, x1: 390, y1: 630 };
  var HOLES = 9;

  var PAL = [
    { c: '#ff9f1c', d: '#6b3300', rgb: '255,159,28' },
    { c: '#3ddc97', d: '#0b4a33', rgb: '61,220,151' },
    { c: '#a77bff', d: '#2e1670', rgb: '167,123,255' },
    { c: '#29b6ff', d: '#06375c', rgb: '41,182,255' },
    { c: '#ff6b8b', d: '#5e1427', rgb: '255,107,139' },
    { c: '#ffd166', d: '#6b4a00', rgb: '255,209,102' }
  ];
  var FEATURE_TIPS = {
    planets: 'Planets pull your ball as it passes',
    bumpers: 'Pink bumpers kick the ball away hard',
    pads: 'Boost pads push the ball the way they point',
    worms: 'Wormholes link two places on the course',
    ast: 'Asteroids drift about and knock the ball',
    bh: 'Black holes swallow the ball. That costs a stroke',
    walls: 'Bounce off walls for a bank shot'
  };

  /* ---------- glow sprites ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* =====================================================================
     Physics
     ===================================================================== */
  function fade(d, R) {
    var t = (d - 0.62 * R) / (0.38 * R);
    if (t <= 0) return 1;
    if (t >= 1) return 0;
    return 1 - t * t * (3 - 2 * t);
  }
  function astPos(a, T, out) {
    var s = Math.sin(a.w * T + a.ph), c = Math.cos(a.w * T + a.ph);
    out.x = a.cx + a.ax * s; out.y = a.cy + a.ay * s;
    out.vx = a.ax * a.w * c; out.vy = a.ay * a.w * c;
    return out;
  }
  var AP = { x: 0, y: 0, vx: 0, vy: 0 };

  function newBall(h, x, y, ang, pow, T) {
    var sp = VMIN + (VMAX - VMIN) * C(pow, 0, 1);
    var b = { x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0, T: T || 0, wc: -1, pad: -1, lowT: 0, inCup: false,
      minCup: 1e9, gimp: 0, walls: 0, bumps: 0, worms: 0, boosts: 0, lipped: false, ast: 0 };
    // starting inside a wormhole mouth must not teleport at once
    for (var i = 0; i < h.worms.length; i++) {
      var w = h.worms[i];
      if (TA.dist(x, y, w.ax, w.ay) < w.r + BR + 1 || TA.dist(x, y, w.bx, w.by) < w.r + BR + 1) b.wc = i;
    }
    return b;
  }
  function cloneBall(b, o) {
    o = o || {};
    for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k)) o[k] = b[k];
    return o;
  }

  /* circle contact. Returns -1 for no contact, else the impact speed (0 when resting). */
  function hitCircle(b, cx, cy, rr, e, ovx, ovy) {
    var dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return -1;
    var d = Math.sqrt(d2), nx, ny;
    if (d < 1e-4) { nx = 0; ny = -1; } else { nx = dx / d; ny = dy / d; }
    b.x = cx + nx * rr; b.y = cy + ny * rr;
    var vn = (b.vx - ovx) * nx + (b.vy - ovy) * ny;
    if (vn >= 0) return 0;
    var imp = -vn < REST_V ? -vn : -(1 + e) * vn;
    b.vx += imp * nx; b.vy += imp * ny;
    return -vn;
  }

  /* One fixed physics step. ev (optional) collects events for the game's juice.
     Returns 0 moving, 1 stopped, 2 sunk, 3 swallowed by a black hole, 4 stopped by the orbit rule. */
  function stepBall(h, b, ev) {
    var dt = STEP, i, o, dx, dy, d2, d, f;
    b.t += dt; b.T += dt;
    var ax = 0, ay = 0;
    for (i = 0; i < h.planets.length; i++) {
      o = h.planets[i]; dx = o.x - b.x; dy = o.y - b.y; d2 = dx * dx + dy * dy;
      if (d2 < o.R2 && d2 > 1) { d = Math.sqrt(d2); f = o.k / Math.max(d2, o.r2) * fade(d, o.R); ax += dx / d * f; ay += dy / d * f; }
    }
    for (i = 0; i < h.bh.length; i++) {
      o = h.bh[i]; dx = o.x - b.x; dy = o.y - b.y; d2 = dx * dx + dy * dy;
      if (d2 < o.R2 && d2 > 1) { d = Math.sqrt(d2); f = o.k / Math.max(d2, 100) * fade(d, o.R); ax += dx / d * f; ay += dy / d * f; }
    }
    var gmag = Math.sqrt(ax * ax + ay * ay);
    b.gimp += gmag * dt;
    dx = h.cup.x - b.x; dy = h.cup.y - b.y; d2 = dx * dx + dy * dy;
    if (d2 < FUNNEL_R * FUNNEL_R && d2 > 0.25) { d = Math.sqrt(d2); ax += dx / d * FUNNEL_A; ay += dy / d * FUNNEL_A; gmag += FUNNEL_A; }
    var onPad = -1;
    for (i = 0; i < h.pads.length; i++) {
      o = h.pads[i]; dx = o.x - b.x; dy = o.y - b.y;
      if (dx * dx + dy * dy < o.r * o.r) { ax += o.dx * PAD_A; ay += o.dy * PAD_A; onPad = i; gmag += PAD_A; }
    }
    if (onPad !== b.pad) { if (onPad >= 0) { b.boosts++; if (ev) ev.push(6, onPad); } b.pad = onPad; }
    b.vx += ax * dt; b.vy += ay * dt;

    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    var mu = MU;
    if (b.t > DECAY_T) mu *= 1 + (b.t - DECAY_T) * 1.6;
    var dec = (mu + LIN * sp) * dt;
    if (sp <= dec) { b.vx = 0; b.vy = 0; sp = 0; }
    else { var k = (sp - dec) / sp; b.vx *= k; b.vy *= k; sp -= dec; }
    if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; sp = MAXV; }

    var px = b.x, py = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    var contact = false, imp;

    /* outer walls */
    var X0 = BOX.x0 + BR, X1 = BOX.x1 - BR, Y0 = BOX.y0 + BR, Y1 = BOX.y1 - BR;
    if (b.x < X0) { b.x = X0; if (b.vx < 0) { imp = -b.vx; b.vx = imp < REST_V ? 0 : imp * WALL_E; if (imp >= REST_V) { b.walls++; if (ev) ev.push(1, imp); } } contact = true; }
    else if (b.x > X1) { b.x = X1; if (b.vx > 0) { imp = b.vx; b.vx = imp < REST_V ? 0 : -imp * WALL_E; if (imp >= REST_V) { b.walls++; if (ev) ev.push(1, imp); } } contact = true; }
    if (b.y < Y0) { b.y = Y0; if (b.vy < 0) { imp = -b.vy; b.vy = imp < REST_V ? 0 : imp * WALL_E; if (imp >= REST_V) { b.walls++; if (ev) ev.push(1, imp); } } contact = true; }
    else if (b.y > Y1) { b.y = Y1; if (b.vy > 0) { imp = b.vy; b.vy = imp < REST_V ? 0 : -imp * WALL_E; if (imp >= REST_V) { b.walls++; if (ev) ev.push(1, imp); } } contact = true; }

    /* wall segments (capsules), with a crossing check so nothing tunnels through */
    for (i = 0; i < h.walls.length; i++) {
      o = h.walls[i];
      var ex = o.bx - o.ax, ey = o.by - o.ay;
      var tt = C(((b.x - o.ax) * ex + (b.y - o.ay) * ey) / o.l2, 0, 1);
      var qx = o.ax + ex * tt, qy = o.ay + ey * tt;
      dx = b.x - qx; dy = b.y - qy; d2 = dx * dx + dy * dy;
      var rr = BR + WT;
      var sPrev = ex * (py - o.ay) - ey * (px - o.ax), sNow = ex * (b.y - o.ay) - ey * (b.x - o.ax);
      var crossed = (sPrev > 0) !== (sNow > 0) && tt > 0 && tt < 1;
      if (d2 < rr * rr || crossed) {
        var nx, ny;
        if (crossed || d2 < 1e-8) {
          // put the ball back on the side it came from
          var L = Math.sqrt(o.l2); nx = -ey / L; ny = ex / L;
          if ((crossed ? sPrev : sNow) < 0) { nx = -nx; ny = -ny; }
        }
        else { d = Math.sqrt(d2); nx = dx / d; ny = dy / d; }
        b.x = qx + nx * rr; b.y = qy + ny * rr;
        var vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          var im2 = -vn < REST_V ? -vn : -(1 + WALL_E) * vn;
          b.vx += im2 * nx; b.vy += im2 * ny;
          if (-vn >= REST_V) { b.walls++; if (ev) ev.push(1, -vn); }
        }
        contact = true;
      }
    }

    /* planets */
    for (i = 0; i < h.planets.length; i++) {
      o = h.planets[i];
      imp = hitCircle(b, o.x, o.y, o.r + BR, PLANET_E, 0, 0);
      if (imp >= 0) {
        contact = true;
        if (imp > REST_V) {
          // a little grip on the surface
          var tnx = (b.x - o.x) / (o.r + BR), tny = (b.y - o.y) / (o.r + BR);
          var vt = -b.vx * tny + b.vy * tnx;
          b.vx -= -tny * vt * 0.12; b.vy -= tnx * vt * 0.12;
          if (ev) ev.push(2, imp);
        }
      }
    }
    /* bumpers */
    for (i = 0; i < h.bumpers.length; i++) {
      o = h.bumpers[i];
      imp = hitCircle(b, o.x, o.y, o.r + BR, 1, 0, 0);
      if (imp >= 0) {
        contact = true;
        if (imp > 0) {
          var bnx = (b.x - o.x) / (o.r + BR), bny = (b.y - o.y) / (o.r + BR);
          b.vx += bnx * BUMP_KICK; b.vy += bny * BUMP_KICK;
          b.bumps++;
          if (ev) ev.push(3, i);
        }
      }
    }
    /* asteroids (moving) */
    for (i = 0; i < h.ast.length; i++) {
      o = h.ast[i]; astPos(o, b.T, AP);
      imp = hitCircle(b, AP.x, AP.y, o.r + BR, AST_E, AP.vx, AP.vy);
      if (imp >= 0) { contact = true; if (imp > REST_V) { b.ast++; if (ev) ev.push(4, i); } }
    }
    /* wormholes */
    if (b.wc >= 0) {
      o = h.worms[b.wc];
      if (TA.dist(b.x, b.y, o.ax, o.ay) > o.r + BR + 2 && TA.dist(b.x, b.y, o.bx, o.by) > o.r + BR + 2) b.wc = -1;
    } else {
      for (i = 0; i < h.worms.length; i++) {
        o = h.worms[i];
        var inA = TA.dist(b.x, b.y, o.ax, o.ay) < o.r * 0.75, inB = !inA && TA.dist(b.x, b.y, o.bx, o.by) < o.r * 0.75;
        if (inA || inB) {
          if (ev) ev.push(5, i, inA ? 0 : 1);
          b.x = inA ? o.bx : o.ax; b.y = inA ? o.by : o.ay;
          var ws = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          if (ws < 60) { var wa = inA ? o.outB : o.outA; b.vx = Math.cos(wa) * 60; b.vy = Math.sin(wa) * 60; }
          b.wc = i; b.worms++; b.pad = -1;
          break;
        }
      }
    }
    /* black holes */
    for (i = 0; i < h.bh.length; i++) {
      o = h.bh[i]; dx = b.x - o.x; dy = b.y - o.y;
      if (dx * dx + dy * dy < o.eat * o.eat) { b.eatenBy = i; return 3; }
    }
    /* cup */
    dx = b.x - h.cup.x; dy = b.y - h.cup.y; d2 = dx * dx + dy * dy;
    d = Math.sqrt(d2);
    if (d < b.minCup) b.minCup = d;
    sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (d < CUP_R) {
      if (sp < SINK_V) return 2;
      if (!b.inCup) {
        b.inCup = true; b.lipped = true;
        // the rim grabs a fast ball and flicks it sideways
        var side = (dx * b.vy - dy * b.vx) >= 0 ? 1 : -1;
        var turn = side * (0.35 + 0.5 * (d / CUP_R));
        var cs = Math.cos(turn), sn = Math.sin(turn), nvx = b.vx * cs - b.vy * sn, nvy = b.vx * sn + b.vy * cs;
        b.vx = nvx * 0.8; b.vy = nvy * 0.8;
        if (ev) ev.push(7, sp);
      }
    } else if (d > CUP_R + 2) b.inCup = false;

    /* stopping */
    if (sp < 5) {
      b.lowT += dt;
      if (b.lowT > 0.08 && (contact || gmag < mu)) { b.vx = 0; b.vy = 0; return 1; }
    } else b.lowT = 0;
    if (b.t > FORCE_T) { b.vx = 0; b.vy = 0; return 4; }
    return 0;
  }

  /* Simulate a whole shot without effects. */
  var SIMB = null;
  function simShot(h, x, y, ang, pow, T) {
    var b = newBall(h, x, y, ang, pow, T), r = 0, n = 0;
    while (r === 0 && n < 3000) { r = stepBall(h, b, null); n++; }
    if (r === 0) r = 4;
    return { res: r, x: b.x, y: b.y, T: b.T, minCup: b.minCup, ang: ang, pow: pow, steps: n };
  }

  /* =====================================================================
     Hole generation + solver
     ===================================================================== */
  function makeHoleBase(n) {
    return { n: n, planets: [], bh: [], bumpers: [], walls: [], ast: [], worms: [], pads: [], par: 3, tee: null, cup: null, feats: {} };
  }
  function addWall(h, ax, ay, bx, by) {
    var w = { ax: ax, ay: ay, bx: bx, by: by };
    w.l2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
    h.walls.push(w); return w;
  }
  function segDist(px, py, w) {
    var ex = w.bx - w.ax, ey = w.by - w.ay;
    var t = C(((px - w.ax) * ex + (py - w.ay) * ey) / w.l2, 0, 1);
    return Math.hypot(px - (w.ax + ex * t), py - (w.ay + ey * t));
  }

  function layout(r, n) {
    var h = makeHoleBase(n), occ = [];
    function fits(x, y, rad, pad) {
      if (x - rad - pad < BOX.x0 || x + rad + pad > BOX.x1 || y - rad - pad < BOX.y0 || y + rad + pad > BOX.y1) return false;
      for (var i = 0; i < occ.length; i++) if (TA.dist(x, y, occ[i].x, occ[i].y) < rad + occ[i].r + pad) return false;
      for (var j = 0; j < h.walls.length; j++) if (segDist(x, y, h.walls[j]) < rad + WT + pad) return false;
      return true;
    }
    function place(rad, pad, gen) {
      for (var k = 0; k < 60; k++) { var p = gen(); if (fits(p.x, p.y, rad, pad)) { occ.push({ x: p.x, y: p.y, r: rad }); return p; } }
      return null;
    }
    // tee near the bottom, cup near the top (sometimes mirrored diagonally)
    var tee = { x: r.range(70, 330), y: r.range(548, 592) }, cup, tries = 0;
    do { cup = { x: r.range(60, 340), y: r.range(100, n <= 2 ? 190 : 250) }; tries++; } while (Math.abs(cup.x - tee.x) < 40 && n > 2 && tries < 10);
    h.tee = tee; h.cup = cup;
    occ.push({ x: tee.x, y: tee.y, r: 30 }); occ.push({ x: cup.x, y: cup.y, r: 26 });
    var lx = cup.x - tee.x, ly = cup.y - tee.y, ll = Math.hypot(lx, ly), ux = lx / ll, uy = ly / ll, vx = -uy, vy = ux;
    function onLine(t0, t1, off) {
      return function () { var t = r.range(t0, t1), o = r.range(-off, off); return { x: tee.x + lx * t + vx * o, y: tee.y + ly * t + vy * o }; };
    }
    function anywhere() { return { x: r.range(BOX.x0 + 30, BOX.x1 - 30), y: r.range(BOX.y0 + 60, BOX.y1 - 80) }; }

    // feature plan: one new idea per early hole, then mixes
    var f = { planets: 1, bumpers: 0, pads: 0, worms: 0, ast: 0, bh: 0, walls: 0, sealed: false };
    if (n === 1) { f.planets = 1; }
    else if (n === 2) { f.planets = r.chance(0.5) ? 2 : 1; f.bumpers = r.int(1, 2); }
    else if (n === 3) { f.planets = r.int(1, 2); f.pads = 1; f.bumpers = r.int(0, 1); f.walls = r.chance(0.4) ? 1 : 0; }
    else if (n === 4) { f.planets = r.int(1, 2); f.worms = 1; f.sealed = r.chance(0.6); f.bumpers = r.int(0, 1); }
    else if (n === 5) { f.planets = r.int(1, 2); f.ast = r.int(1, 2); f.bumpers = r.int(0, 2); f.pads = r.chance(0.3) ? 1 : 0; }
    else if (n === 6) { f.planets = r.int(1, 2); f.bh = 1; f.bumpers = r.int(0, 1); f.walls = r.chance(0.4) ? 1 : 0; }
    else {
      f.planets = r.int(1, 3); f.bumpers = r.int(0, 3); f.pads = r.chance(0.45) ? 1 : 0;
      f.worms = r.chance(0.5) ? 1 : 0; f.sealed = f.worms && r.chance(0.5);
      f.ast = r.chance(0.55) ? r.int(1, 2) : 0; f.bh = r.chance(n >= 8 ? 0.7 : 0.5) ? 1 : 0;
      f.walls = f.sealed ? 0 : (r.chance(0.5) ? r.int(1, 2) : 0);
      if (n === 9) { f.planets = Math.max(f.planets, 2); f.bh = 1; f.ast = Math.max(1, f.ast); }
    }

    // walls first (they shape the hole)
    if (f.worms && f.sealed) {
      var wy = r.range(Math.max(cup.y + 70, 240), Math.min(tee.y - 170, 400));
      addWall(h, BOX.x0 - WT, wy, BOX.x1 + WT, wy);
      h.sealed = wy;
      // mouths: one below the barrier, one above near (not on) the cup
      var wa = place(18, 16, function () { return { x: r.range(50, 350), y: r.range(wy + 60, tee.y - 70) }; });
      var wb = place(18, 18, function () { return { x: r.range(50, 350), y: r.range(BOX.y0 + 40, wy - 40) }; });
      if (!wa || !wb) return null;
      h.worms.push({ ax: wa.x, ay: wa.y, bx: wb.x, by: wb.y, r: 17 });
    } else {
      for (var wi = 0; wi < f.walls; wi++) {
        var len = r.range(90, 170), ang = r.range(-0.5, 0.5) + (r.chance(0.25) ? Math.PI / 2 : 0);
        for (var k = 0; k < 40; k++) {
          var c = onLine(0.3, 0.75, 120)();
          var ax2 = c.x - Math.cos(ang) * len / 2, ay2 = c.y - Math.sin(ang) * len / 2, bx2 = c.x + Math.cos(ang) * len / 2, by2 = c.y + Math.sin(ang) * len / 2;
          var tw = { ax: ax2, ay: ay2, bx: bx2, by: by2, l2: len * len };
          if (segDist(tee.x, tee.y, tw) < 55 || segDist(cup.x, cup.y, tw) < 45) continue;
          if (Math.min(ax2, bx2) < BOX.x0 + 20 || Math.max(ax2, bx2) > BOX.x1 - 20 || Math.min(ay2, by2) < BOX.y0 + 20 || Math.max(ay2, by2) > BOX.y1 - 20) continue;
          var bad = false;
          for (var q = 0; q < h.walls.length; q++) if (segDist(ax2, ay2, h.walls[q]) < 40 || segDist(bx2, by2, h.walls[q]) < 40) bad = true;
          if (bad) continue;
          addWall(h, ax2, ay2, bx2, by2); break;
        }
      }
    }
    var i, p;
    for (i = 0; i < f.planets; i++) {
      var pr = r.range(17, n <= 2 ? 34 : 40);
      p = place(pr, 22, i === 0 ? onLine(0.3, 0.7, 45) : onLine(0.15, 0.9, 150));
      if (!p) { if (i === 0) return null; continue; }
      var col = PAL[r.int(0, PAL.length - 1)];
      var gs = r.range(1500, 2600) * (n <= 1 ? 0.9 : 1);
      var R = pr + r.range(70, 110);
      h.planets.push({ x: p.x, y: p.y, r: pr, r2: pr * pr, k: gs * pr * pr, R: R, R2: R * R, col: col, ring: r.chance(0.35), ringA: r.range(-0.6, 0.6), band: r.range(0, 6), spin: r.range(0.1, 0.3) * (r.chance(0.5) ? 1 : -1), craters: r.chance(0.4) });
    }
    for (i = 0; i < f.bh; i++) {
      p = place(16, 34, onLine(0.25, 0.8, 140));
      if (!p) return null;
      var bR = r.range(95, 120);
      h.bh.push({ x: p.x, y: p.y, eat: 11, k: 2300 * 400, R: bR, R2: bR * bR, spin: r.chance(0.5) ? 1 : -1 });
      occ[occ.length - 1].r = 40;
    }
    if (f.worms && !f.sealed) {
      var w1 = place(18, 20, onLine(0.1, 0.45, 140)), w2 = place(18, 20, onLine(0.55, 0.95, 150));
      if (w1 && w2) h.worms.push({ ax: w1.x, ay: w1.y, bx: w2.x, by: w2.y, r: 17 });
    }
    for (i = 0; i < h.worms.length; i++) {
      var wo = h.worms[i];
      // a slow ball leaving a mouth heads toward the cup / away from the walls
      wo.outB = Math.atan2(cup.y - wo.by, cup.x - wo.bx); wo.outA = Math.atan2(tee.y - wo.ay, tee.x - wo.ax);
    }
    for (i = 0; i < f.pads; i++) {
      p = place(17, 18, onLine(0.15, 0.6, 130));
      if (!p) continue;
      var pa = Math.atan2(cup.y - p.y, cup.x - p.x) + r.range(-0.9, 0.9);
      if (r.chance(0.2)) pa = r.range(0, TAU);
      h.pads.push({ x: p.x, y: p.y, r: 17, dx: Math.cos(pa), dy: Math.sin(pa), a: pa });
    }
    for (i = 0; i < f.bumpers; i++) {
      var brr = r.range(10, 14);
      p = place(brr, 14, r.chance(0.6) ? onLine(0.15, 0.95, 160) : anywhere);
      if (p) h.bumpers.push({ x: p.x, y: p.y, r: brr });
    }
    for (i = 0; i < f.ast; i++) {
      // drifts back and forth across the tee to cup line
      var ar = r.range(10, 15), t = r.range(0.3, 0.8), cx = tee.x + lx * t, cy = tee.y + ly * t;
      var amp = r.range(55, 110), aa = Math.atan2(vy, vx) + r.range(-0.5, 0.5);
      var a = { cx: cx, cy: cy, ax: Math.cos(aa) * amp, ay: Math.sin(aa) * amp, r: ar, w: TAU / r.range(4.5, 7.5), ph: r.range(0, TAU) };
      // keep the whole path inside the box and clear of tee and cup
      var ok = true;
      for (var s = -1; s <= 1; s += 0.25) {
        var qx2 = cx + a.ax * s, qy2 = cy + a.ay * s;
        if (qx2 < BOX.x0 + ar + 4 || qx2 > BOX.x1 - ar - 4 || qy2 < BOX.y0 + ar + 4 || qy2 > BOX.y1 - ar - 4) ok = false;
        if (TA.dist(qx2, qy2, tee.x, tee.y) < ar + 30 || TA.dist(qx2, qy2, cup.x, cup.y) < ar + 26) ok = false;
        for (var pl = 0; pl < h.planets.length; pl++) if (TA.dist(qx2, qy2, h.planets[pl].x, h.planets[pl].y) < ar + h.planets[pl].r + 10) ok = false;
        for (var bb = 0; bb < h.bh.length; bb++) if (TA.dist(qx2, qy2, h.bh[bb].x, h.bh[bb].y) < ar + 30) ok = false;
        for (var ww = 0; ww < h.worms.length; ww++) if (TA.dist(qx2, qy2, h.worms[ww].ax, h.worms[ww].ay) < ar + 24 || TA.dist(qx2, qy2, h.worms[ww].bx, h.worms[ww].by) < ar + 24) ok = false;
        for (var wl = 0; wl < h.walls.length; wl++) if (segDist(qx2, qy2, h.walls[wl]) < ar + WT + 8) ok = false;
      }
      if (!ok) { if (n === 5 && i === 0) return null; continue; }
      a.seed = r() * 1000;
      h.ast.push(a);
    }
    if (n === 3 && !h.pads.length) return null;
    if (n === 5 && !h.ast.length) return null;
    h.feats = { planets: h.planets.length > 0, bumpers: h.bumpers.length > 0, pads: h.pads.length > 0, worms: h.worms.length > 0, ast: h.ast.length > 0, bh: h.bh.length > 0, walls: h.walls.length > 0 };
    return h;
  }

  function fallbackLayout(n) {
    var h = makeHoleBase(n);
    h.tee = { x: 200, y: 570 }; h.cup = { x: 200, y: 140 };
    h.planets.push({ x: 300, y: 350, r: 26, r2: 676, k: 1600 * 676, R: 110, R2: 12100, col: PAL[3], ring: true, ringA: 0.3, band: 1, spin: 0.2, craters: false });
    h.feats = { planets: true };
    h.fallback = true;
    return h;
  }

  /* Solver: proves a hole can be sunk in one shot or two, and sets par from it.
     A generator so the game can spread the work over frames. Yields once per simulated shot. */
  var A1 = 120, P1 = 13, A2 = 90, P2 = 10, CANDS = 8;
  function* solve(h) {
    var ai, pi, s, hits = 0, total = 0, first = null, rests = [];
    for (pi = 0; pi < P1; pi++) {
      for (ai = 0; ai < A1; ai++) {
        var ang = ai / A1 * TAU, pow = 0.05 + pi / (P1 - 1) * 0.95;
        s = simShot(h, h.tee.x, h.tee.y, ang, pow, 0);
        total++;
        if (s.res === 2) { hits++; if (!first) first = s; }
        else if (s.res !== 3) rests.push(s);
        yield 1;
      }
    }
    var rate = hits / total;
    if (rate > (h.n <= 2 ? 0.05 : 0.025)) return { easy: true, rate: rate };
    // a wide hole in one window makes it a par 2
    if (hits >= 10) return { par: 2, shots: [[first.ang, first.pow, 0]], aces: hits, rate: rate };
    // two shot routes from the best places the first shot can reach
    rests.sort(function (a, b) { return Math.hypot(a.x - h.cup.x, a.y - h.cup.y) - Math.hypot(b.x - h.cup.x, b.y - h.cup.y); });
    var cands = [];
    for (var i = 0; i < rests.length && cands.length < CANDS; i++) {
      var c = rests[i], far = true;
      if (Math.hypot(c.x - h.cup.x, c.y - h.cup.y) < CUP_R + BR) continue;
      for (var j = 0; j < cands.length; j++) if (Math.hypot(c.x - cands[j].x, c.y - cands[j].y) < 30) { far = false; break; }
      if (far) cands.push(c);
    }
    var wins = 0, sol = null;
    for (var ci = 0; ci < cands.length && wins < 2; ci++) {
      var cd = cands[ci], found = false;
      for (pi = 0; pi < P2 && !found; pi++) {
        for (ai = 0; ai < A2 && !found; ai++) {
          var a2 = ai / A2 * TAU, p2 = 0.03 + pi / (P2 - 1) * 0.6;
          s = simShot(h, cd.x, cd.y, a2, p2, cd.T);
          if (s.res === 2) { found = true; wins++; if (!sol) sol = [[cd.ang, cd.pow, 0], [a2, p2, cd.T]]; }
          yield 1;
        }
      }
    }
    if (hits > 0) return { par: 3, shots: [[first.ang, first.pow, 0]], aces: hits, rate: rate, two: sol };
    if (!sol) return null;
    return { par: wins >= 2 ? 3 : 4, shots: sol, aces: 0, rate: 0 };
  }

  function* holeJob(seed, n) {
    var r = TA.rng(seed), tries = 0, h, res;
    while (tries < 30) {
      tries++;
      h = layout(r, n);
      if (!h) { yield 0; continue; }
      res = yield* solve(h);
      if (res && !res.easy) {
        h.par = res.par; h.sol = res.shots; h.aces = res.aces; h.tries = tries; h.seed = seed;
        return h;
      }
    }
    h = fallbackLayout(n);
    res = yield* solve(h);
    h.par = res && res.par ? res.par : 3; h.sol = res && res.shots; h.tries = tries + 1; h.seed = seed;
    return h;
  }
  /* Runs up to `budget` simulated shots, and stops early once `ms` milliseconds have passed,
     so building the next hole never costs a frame more than a few ms. */
  function runJob(job, budget, ms) {
    if (job.done) return true;
    var t0 = ms ? performance.now() : 0;
    for (var i = 0; i < budget; i++) {
      var it = job.gen.next();
      if (it.done) { job.done = true; job.hole = it.value; return true; }
      if (ms && (i & 3) === 3 && performance.now() - t0 > ms) break;
    }
    return false;
  }
  function startJob(seed, n) { return { gen: holeJob(seed, n), done: false, hole: null }; }
  function finishJob(job) { while (!runJob(job, 100000)) {} return job.hole; }

  /* =====================================================================
     Game state
     ===================================================================== */
  var S;
  var stars = [];
  (function () {
    for (var i = 0; i < 110; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.4 + 0.3, p: Math.random() * 6, d: Math.random() < 0.15 });
  })();

  function newRun(g) {
    var seeds = [];
    for (var i = 0; i < HOLES; i++) seeds.push(Math.floor(g.rng() * 4294967296));
    S = {
      seeds: seeds, cur: 0, hole: null, results: [], job: null, jobN: -1,
      bx: 0, by: 0, B: null, phase: 'aim', phaseT: 0, strokes: 0, T: 0, acc: 0,
      shotFrom: { x: 0, y: 0 }, trail: [], drag: null, aimA: -Math.PI / 2, kbAim: false, charge: null,
      vt: 0, banner: null, flashes: {}, sinkX: 0, sinkY: 0, eatX: 0, eatY: 0, dropping: false,
      aces: 0, birdies: 0, streak: 0, tips: {}, tip: '', card: null, chargeTick: 0,
      preview: [], evq: [], shotT: 0, firstShot: true, lastBreak: [],
      stats: { lips: 0, slowFrames: 0, close: 0, eaten: 0, jobLate: 0, worms: 0, bumps: 0 }
    };
    // hole 1 is built over the first few frames (no freeze on Start)
    S.job = startJob(seeds[0], 1); S.jobN = 0; S.phase = 'build';
    g.stat('hole', '1/' + HOLES);
    g.stat('strokes', 0);
  }

  function loadHole(g, i) {
    var h;
    if (S.job && S.jobN === i && !S.job.done) S.stats.jobLate++;
    if (S.job && S.jobN === i) h = finishJob(S.job);
    else h = finishJob(startJob(S.seeds[i], i + 1));
    S.cur = i; S.hole = h;
    S.bx = h.tee.x; S.by = h.tee.y; S.B = null;
    S.phase = 'aim'; S.phaseT = 0; S.strokes = 0; S.T = 0; S.acc = 0;
    S.trail = []; S.drag = null; S.charge = null; S.dropping = false; S.flashes = {};
    S.aimA = Math.atan2(h.cup.y - h.tee.y, h.cup.x - h.tee.x);
    S.banner = { t: 0, title: 'HOLE ' + (i + 1), sub: 'PAR ' + h.par, end: 2.2 };
    S.tip = '';
    var order = ['planets', 'walls', 'bumpers', 'pads', 'worms', 'ast', 'bh'];
    for (var k = 0; k < order.length; k++) {
      var f = order[k];
      if (h.feats[f] && !S.tips[f]) { S.tip = FEATURE_TIPS[f]; }
    }
    for (var k2 = 0; k2 < order.length; k2++) if (h.feats[order[k2]]) S.tips[order[k2]] = true;
    S.banner.tip = S.tip; S.banner.end = S.tip ? 3.4 : 2.2;
    S.fadeIn = i > 0 ? 0.4 : 0;
    // build the next hole in the background while this one is played
    if (i + 1 < HOLES) { S.job = startJob(S.seeds[i + 1], i + 2); S.jobN = i + 1; } else { S.job = null; S.jobN = -1; }
    g.stat('hole', (i + 1) + '/' + HOLES);
    g.stat('strokes', 0);
  }

  /* ---------- sounds ---------- */
  var snd = {
    shot: function (p) { TA.tone({ noise: true, f: 3200, f2: 700, d: 0.06, v: 0.16 + p * 0.14 }); TA.tone({ f: 240 + p * 220, f2: 120, d: 0.1, type: 'triangle', v: 0.22 }); },
    wall: function (s) { TA.tone({ f: 620 + Math.min(600, s * 0.6), f2: 380, d: 0.045, type: 'square', v: C(s / 3500, 0.03, 0.12) }); },
    planet: function (s) { TA.tone({ f: 170, f2: 70, d: 0.14, type: 'sine', v: C(s / 1800, 0.06, 0.28) }); TA.tone({ noise: true, f: 700, f2: 120, d: 0.08, v: C(s / 4000, 0.03, 0.12) }); },
    bump: function (n) { TA.tone({ f: TA.note(Math.min(12, 3 + n), 330), f2: TA.note(Math.min(12, 5 + n), 330) * 1.5, d: 0.12, type: 'triangle', v: 0.24 }); TA.tone({ f: 90, f2: 50, d: 0.08, type: 'sine', v: 0.2 }); },
    worm: function () { TA.tone({ f: 260, f2: 1500, d: 0.28, type: 'sine', v: 0.18 }); TA.tone({ noise: true, f: 500, f2: 5000, d: 0.25, v: 0.08, hp: true }); },
    eat: function () { TA.tone({ f: 420, f2: 35, d: 0.7, type: 'sawtooth', v: 0.18 }); TA.tone({ noise: true, f: 1500, f2: 60, d: 0.6, v: 0.22 }); },
    lip: function () { TA.tone({ f: 1500, f2: 900, d: 0.09, type: 'triangle', v: 0.16 }); TA.tone({ f: 1900, f2: 1700, d: 0.14, type: 'sine', v: 0.08, at: 0.03 }); },
    cup: function (ace) {
      TA.tone({ f: 330, f2: 110, d: 0.14, type: 'triangle', v: 0.32 });
      TA.tone({ noise: true, f: 900, f2: 150, d: 0.1, v: 0.16 });
      var seq = ace ? [0, 2, 4, 7, 9, 12, 14] : [4, 7, 9, 12];
      seq.forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.22, type: i % 2 ? 'triangle' : 'square', v: 0.1, at: 0.14 + i * 0.07 }); });
    },
    charge: function (p) { TA.tone({ f: 300 + p * 700, d: 0.03, type: 'square', v: 0.05 }); },
    rock: function () { TA.tone({ noise: true, f: 1400, f2: 200, d: 0.12, v: 0.2 }); TA.tone({ f: 140, f2: 60, d: 0.1, type: 'square', v: 0.12 }); }
  };

  /* ---------- shooting ---------- */
  function canShoot() { return S.phase === 'aim'; }
  function shoot(g, ang, pow) {
    if (!canShoot()) return;
    pow = C(pow, 0, 1);
    S.strokes++;
    g.stat('strokes', S.strokes);
    S.shotFrom = { x: S.bx, y: S.by };
    S.B = newBall(S.hole, S.bx, S.by, ang, pow, S.T);
    S.phase = 'roll'; S.phaseT = 0; S.acc = 0; S.trail = [{ x: S.bx, y: S.by, a: 1 }];
    S.drag = null; S.charge = null; S.firstShot = false; S.aimA = ang;
    snd.shot(pow); g.buzz(10);
    g.fx.ring(S.bx, S.by, '#7df9ff', 20 + pow * 26, 0.3);
    g.fx.spray(S.bx, S.by, '#bff7ff', 6 + Math.round(pow * 10), ang + Math.PI, 0.9, 120 + pow * 200);
    if (pow > 0.8) g.fx.shake(2.5, 0.12);
  }

  function aimFromDrag() {
    var d = S.drag; if (!d) return null;
    var px = d.sx - d.x, py = d.sy - d.y, l = Math.hypot(px, py);
    return { ang: Math.atan2(py, px), pow: C(l / PULL, 0, 1), len: l };
  }
  function currentAim() {
    if (S.drag) { var a = aimFromDrag(); if (a && a.len > 8) return a; return null; }
    if (S.charge) return { ang: S.aimA, pow: chargePow() };
    return null;
  }
  function chargePow() {
    if (!S.charge) return 0;
    var t = (S.charge.t / 1.25) % 2;
    return t < 1 ? t : 2 - t;
  }

  function buildPreview(ang, pow) {
    var h = S.hole, b = newBall(h, S.bx, S.by, ang, pow, S.T), pts = [], len = 0, maxL = 70 + 120 * pow, lx = b.x, ly = b.y, acc = 0, n = 0, r = 0;
    while (n < 220 && len < maxL && r === 0) {
      var wc = b.worms;
      r = stepBall(h, b, null); n++;
      if (b.worms !== wc) break;
      var seg = Math.hypot(b.x - lx, b.y - ly); len += seg; acc += seg; lx = b.x; ly = b.y;
      if (acc >= 11) { acc = 0; pts.push(b.x, b.y); }
    }
    S.preview = pts;
  }

  /* ---------- hole results ---------- */
  function resultName(strokes, par) {
    if (strokes === 1) return 'HOLE IN ONE!';
    var d = strokes - par;
    if (d <= -3) return 'ALBATROSS!';
    if (d === -2) return 'EAGLE!';
    if (d === -1) return 'BIRDIE!';
    if (d === 0) return 'PAR';
    if (d === 1) return 'BOGEY';
    if (d === 2) return 'DOUBLE BOGEY';
    return '+' + d;
  }
  function resultColor(strokes, par) {
    if (strokes === 1) return '#ffd166';
    var d = strokes - par;
    if (d < 0) return '#3ddc97';
    if (d === 0) return '#e9f0ff';
    if (d === 1) return '#ffb36b';
    return '#ff6b8b';
  }

  function finishHole(g, sunk) {
    var h = S.hole, par = h.par, st = S.strokes, d = st - par, B = S.B || {};
    var lines = [], pts = 0;
    if (sunk) {
      var base;
      if (st === 1) base = 1000; else if (d <= -2) base = 600; else if (d === -1) base = 300; else if (d === 0) base = 150; else if (d === 1) base = 60; else if (d === 2) base = 25; else base = 10;
      lines.push([st === 1 ? 'Hole in one' : resultName(st, par).replace('!', '').toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }), base]);
      pts += base;
      if (st === 1) S.aces++; else if (d < 0) S.birdies++;
      // trick shot bonuses for the shot that dropped
      if (B.worms) { lines.push(['Wormhole shot', 80]); pts += 80; }
      if (B.bumps) { var bp = Math.min(3, B.bumps) * 40; lines.push(['Bumper bounce', bp]); pts += bp; }
      if (B.walls && !B.worms && !B.bumps) { lines.push(['Bank shot', 50]); pts += 50; }
      if (B.gimp > 420) { lines.push(['Gravity assist', 60]); pts += 60; }
      if (B.boosts) { lines.push(['Boosted', 30]); pts += 30; }
      if (d <= 0) {
        S.streak++;
        if (S.streak >= 2) { var sb = 50 * (S.streak - 1); lines.push(['Par streak x' + S.streak, sb]); pts += sb; }
      } else S.streak = 0;
    } else {
      lines.push(['Picked up', 0]); S.streak = 0;
    }
    if (lines.length > 4) { var rest = 0; for (var i = 3; i < lines.length; i++) rest += lines[i][1]; lines = lines.slice(0, 3).concat([['Other tricks', rest]]); }
    g.addScore(pts);
    S.results[S.cur] = { par: par, strokes: st, pts: pts, sunk: sunk };
    S.card = { lines: lines, pts: pts, name: sunk ? resultName(st, par) : 'PICKED UP', col: sunk ? resultColor(st, par) : '#ff6b8b' };
    S.lastBreak = lines;
  }

  function totals() {
    var s = 0, p = 0, n = 0;
    for (var i = 0; i < S.results.length; i++) if (S.results[i]) { s += S.results[i].strokes; p += S.results[i].par; n++; }
    return { strokes: s, par: p, n: n };
  }
  function rel(d) { return d === 0 ? 'E' : (d > 0 ? '+' + d : String(d)); }
  function fmt(n) { var s = String(Math.round(n)); return s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function continueCard(g) {
    if (S.phase !== 'card' || S.phaseT < 0.45 || S.waitNext) return;
    g.sfx('click');
    if (S.cur + 1 >= HOLES) {
      var t = totals();
      S.phase = 'done';
      g.over({
        title: 'Course complete',
        message: 'You went round in ' + t.strokes + ' on a par ' + t.par + ' course (' + rel(t.strokes - t.par) + ').',
        stats: [['Total', t.strokes + ' (' + rel(t.strokes - t.par) + ')'], ['Holes in one', S.aces], ['Birdies', S.birdies]],
        delay: 250
      });
      return;
    }
    if (S.job && S.jobN === S.cur + 1 && !S.job.done) { S.waitNext = true; return; }
    loadHole(g, S.cur + 1);
    g.sfx('power');
  }
  function buildStep(g, ms) {
    // finish building a hole the player is waiting for, a slice per frame
    if (!S.job || !runJob(S.job, 600, ms)) return;
    if (S.phase === 'build') { loadHole(g, 0); return; }
    if (S.waitNext) { S.waitNext = false; loadHole(g, S.cur + 1); g.sfx('power'); }
  }

  /* ---------- events from physics -> juice ---------- */
  function handleEvents(g) {
    var q = S.evq, B = S.B, h = S.hole;
    for (var i = 0; i < q.length;) {
      var code = q[i];
      if (code === 1) { var s = q[i + 1]; if (s > 60) { snd.wall(s); if (s > 260) g.fx.burst(B.x, B.y, '#8fa6ff', 4, 90, 1.8, 0.3); } i += 2; }
      else if (code === 2) { var s2 = q[i + 1]; snd.planet(s2); g.fx.burst(B.x, B.y, '#ffe6c0', 6, 120, 2, 0.35); if (s2 > 300) g.fx.shake(2, 0.1); i += 2; }
      else if (code === 3) {
        var bm = h.bumpers[q[i + 1]]; S.flashes['b' + q[i + 1]] = 0.25;
        snd.bump(B.bumps); g.fx.ring(bm.x, bm.y, '#ff4fa3', bm.r * 3, 0.3); g.fx.burst(B.x, B.y, '#ff8fc4', 8, 200, 2.2); g.fx.shake(3, 0.12); g.buzz(8);
        i += 2;
      }
      else if (code === 4) { snd.rock(); g.fx.burst(B.x, B.y, '#c7cde8', 10, 170, 2.4); g.fx.shake(3, 0.12); i += 2; }
      else if (code === 5) {
        var w = h.worms[q[i + 1]], fromA = q[i + 2] === 0;
        var fx0 = fromA ? w.ax : w.bx, fy0 = fromA ? w.ay : w.by, tx = fromA ? w.bx : w.ax, ty = fromA ? w.by : w.ay;
        snd.worm(); g.fx.ring(fx0, fy0, '#b388ff', 46, 0.4); g.fx.ring(tx, ty, '#e0c8ff', 52, 0.45);
        g.fx.burst(tx, ty, '#c9a6ff', 16, 220, 2.4); g.fx.flash('#8a5cff', 0.12);
        S.trail.push({ x: tx, y: ty, a: 1, cut: true });
        i += 3;
      }
      else if (code === 6) { var pd = h.pads[q[i + 1]]; g.sfx('dash'); S.flashes['p' + q[i + 1]] = 0.4; g.fx.spray(pd.x, pd.y, '#c6ff4f', 10, pd.a, 0.6, 260); i += 2; }
      else if (code === 7) { S.stats.lips++; snd.lip(); g.fx.text(h.cup.x, h.cup.y - 26, 'Lip out!', '#ffb36b', 18); g.fx.burst(h.cup.x, h.cup.y, '#ffffff', 8, 140, 1.8); g.fx.shake(2.5, 0.12); i += 2; }
      else i++;
    }
    q.length = 0;
  }

  /* ---------- update ---------- */
  var LOOK = {};
  function update(g, dt, rawDt) {
    S.vt += rawDt; S.phaseT += rawDt;
    if (S.phase === 'build' || S.waitNext) { buildStep(g, 14); return; }
    if (S.job && !S.job.done) runJob(S.job, S.phase === 'card' ? 200 : 30, S.phase === 'card' ? 12 : S.phase === 'roll' ? 2.5 : 4);
    if (S.fadeIn > 0) S.fadeIn -= rawDt;
    if (S.banner) {
      S.banner.t += rawDt;
      // get out of the way once the player starts aiming
      if ((S.drag || S.charge || S.phase !== 'aim') && S.banner.t < S.banner.end - 0.4 && S.banner.t > 0.25) S.banner.t = S.banner.end - 0.4;
      if (S.banner.t > S.banner.end) S.banner = null;
    }
    for (var fk in S.flashes) { S.flashes[fk] -= rawDt; if (S.flashes[fk] <= 0) delete S.flashes[fk]; }
    for (var ti = S.trail.length - 1; ti >= 0; ti--) { S.trail[ti].a -= rawDt * (S.phase === 'roll' ? 1.6 : 2.5); if (S.trail[ti].a <= 0 && S.phase !== 'roll') S.trail.splice(ti, 1); }
    var wantTS = 1, h = S.hole;

    if (S.phase === 'aim') {
      S.T += dt;
      // keyboard aim
      var k = g.keys, rot = 0;
      if (k.ArrowLeft || k.KeyA) rot -= 1;
      if (k.ArrowRight || k.KeyD) rot += 1;
      var fine = 0;
      if (k.ArrowUp || k.KeyW) fine -= 1;
      if (k.ArrowDown || k.KeyS) fine += 1;
      if (rot || fine) {
        S.kbAim = true; S.aimHold = (S.aimHold || 0) + rawDt;
        S.aimA += (rot * (1.1 + Math.min(1.4, S.aimHold * 1.6)) + fine * 0.22) * rawDt;
      } else S.aimHold = 0;
      if (S.charge) {
        var before = chargePow();
        S.charge.t += rawDt;
        var after = chargePow();
        if (Math.floor(after * 10) !== Math.floor(before * 10)) snd.charge(after);
      }
      // a drifting asteroid can knock a resting ball (no stroke)
      for (var ai = 0; ai < h.ast.length; ai++) {
        astPos(h.ast[ai], S.T, AP);
        if (TA.dist(AP.x, AP.y, S.bx, S.by) < h.ast[ai].r + BR) {
          S.B = newBall(h, S.bx, S.by, 0, 0, S.T); S.B.vx = 0; S.B.vy = 0;
          S.drag = null; S.charge = null; S.phase = 'roll'; S.phaseT = 0; S.acc = 0; S.nudge = true; S.shotFrom = { x: S.bx, y: S.by };
          break;
        }
      }
      var aim = currentAim();
      if (aim) buildPreview(aim.ang, aim.pow); else S.preview = [];
    } else if (S.phase === 'roll') {
      var B = S.B, res = 0;
      S.acc += dt;
      while (S.acc >= STEP) {
        S.acc -= STEP;
        res = stepBall(h, B, S.evq);
        if (res !== 0) break;
      }
      if (res !== 0) S.acc = 0;
      S.T = B.T;
      handleEvents(g);
      S.trail.push({ x: B.x, y: B.y, a: 1 });
      if (S.trail.length > 34) S.trail.splice(0, S.trail.length - 34);
      // slow motion when the ball is about to drop
      if (res === 0) {
        var dc = TA.dist(B.x, B.y, h.cup.x, h.cup.y);
        S.dropping = false;
        if (dc < 110) {
          var L = cloneBall(B, LOOK), r2 = 0;
          for (var n = 0; n < 130 && r2 === 0; n++) r2 = stepBall(h, L, null);
          if (r2 === 2) S.dropping = true;
        }
        if (S.dropping) { wantTS = 0.3; S.stats.slowFrames++; }
      }
      if (res === 2) {
        S.phase = 'sink'; S.phaseT = 0; S.sinkX = B.x; S.sinkY = B.y; S.dropping = false;
        S.bx = h.cup.x; S.by = h.cup.y;
        var ace = S.strokes === 1;
        snd.cup(ace); g.buzz(ace ? [40, 40, 80] : 25);
        g.fx.hitstop(0.06);
        g.fx.ring(h.cup.x, h.cup.y, '#ffffff', 46, 0.45); g.fx.ring(h.cup.x, h.cup.y, '#ffd166', 80, 0.7);
        g.fx.burst(h.cup.x, h.cup.y, '#ffd166', 18, 260, 3); g.fx.burst(h.cup.x, h.cup.y, '#7df9ff', 14, 220, 2.6); g.fx.burst(h.cup.x, h.cup.y, '#ff4fa3', 10, 200, 2.4);
        g.fx.shake(ace ? 9 : 4, ace ? 0.4 : 0.18);
        if (ace) { g.fx.flash('#ffd166', 0.35); S.fireworks = 1.6; }
        finishHole(g, true);
        g.fx.text(h.cup.x, Math.max(90, h.cup.y - 40), S.card.name, S.card.col, ace ? 30 : 24);
        g.fx.text(h.cup.x, Math.max(90, h.cup.y - 40) + 26, '+' + fmt(S.card.pts), '#ffe27a', 16);
      } else if (res === 3) {
        var bhh = h.bh[B.eatenBy];
        S.phase = 'eaten'; S.phaseT = 0; S.eatX = B.x; S.eatY = B.y; S.eatBH = bhh;
        S.strokes++; g.stat('strokes', S.strokes); S.stats.eaten++;
        snd.eat(); g.fx.shake(7, 0.35); g.fx.flash('#3a0d5c', 0.3); g.buzz([30, 30, 50]);
        g.fx.burst(bhh.x, bhh.y, '#ff7b39', 20, 200, 2.6); g.fx.burst(bhh.x, bhh.y, '#a77bff', 16, 160, 2.4);
        g.fx.text(bhh.x, bhh.y - 30, 'Swallowed! +1', '#ff9fb8', 18);
        S.trail = [];
      } else if (res === 1 || res === 4) {
        S.bx = B.x; S.by = B.y;
        if (res === 4) g.fx.text(B.x, B.y - 18, 'Orbit decayed', '#9aa3c7', 13);
        if (!S.nudge && !B.lipped && B.minCup < CUP_R + 16) { S.stats.close++; g.fx.text(h.cup.x, h.cup.y - 26, 'So close!', '#ffe27a', 17); g.sfx('miss'); }
        S.nudge = false;
        afterStop(g);
      }
    } else if (S.phase === 'sink') {
      if (S.fireworks > 0) {
        S.fireworks -= rawDt;
        if (Math.random() < rawDt * 7) { var fx = 60 + Math.random() * 280, fy = 120 + Math.random() * 260, cc = PAL[Math.floor(Math.random() * PAL.length)].c; g.fx.burst(fx, fy, cc, 22, 240, 2.6, 0.8); g.fx.ring(fx, fy, cc, 40, 0.4); TA.tone({ noise: true, f: 2500, f2: 300, d: 0.2, v: 0.08 }); }
      }
      if (S.phaseT > 1.35) { S.phase = 'card'; S.phaseT = 0; g.sfx('select'); }
    } else if (S.phase === 'eaten') {
      S.T += dt;
      if (S.phaseT > 0.8) {
        S.bx = S.shotFrom.x; S.by = S.shotFrom.y;
        g.fx.ring(S.bx, S.by, '#7df9ff', 30, 0.35); g.sfx('pop', 4);
        afterStop(g);
      }
    } else if (S.phase === 'card' || S.phase === 'pick') {
      S.T += dt;
      if (S.phase === 'pick' && S.phaseT > 1.1) { S.phase = 'card'; S.phaseT = 0; g.sfx('select'); }
    }
    g.timeScale += (wantTS - g.timeScale) * Math.min(1, rawDt * (wantTS < g.timeScale ? 9 : 5));
    if (Math.abs(g.timeScale - wantTS) < 0.01) g.timeScale = wantTS;
  }

  function afterStop(g) {
    var h = S.hole;
    S.B = null;
    if (S.strokes >= h.par + 4) {
      S.phase = 'pick'; S.phaseT = 0;
      finishHole(g, false);
      g.fx.text(S.bx, S.by - 20, 'Max strokes', '#ff6b8b', 18); g.sfx('miss');
      return;
    }
    S.phase = 'aim'; S.phaseT = 0;
    S.aimA = Math.atan2(h.cup.y - S.by, h.cup.x - S.bx);
  }

  /* =====================================================================
     Drawing
     ===================================================================== */
  /* static backdrop (gradient, field panel, grid, border) drawn once to an offscreen canvas */
  var backdrop = null;
  function makeBackdrop() {
    var k = 2, c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
    var x = c.getContext('2d'); x.scale(k, k);
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#060818'); gr.addColorStop(1, '#03040b');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.save();
    TA.rrect(x, BOX.x0, BOX.y0, BOX.x1 - BOX.x0, BOX.y1 - BOX.y0, 14);
    x.fillStyle = 'rgba(14,20,52,0.55)'; x.fill();
    x.clip();
    x.strokeStyle = 'rgba(90,120,255,0.07)'; x.lineWidth = 1;
    x.beginPath();
    for (var gx = BOX.x0 + 38; gx < BOX.x1; gx += 38) { x.moveTo(gx, BOX.y0); x.lineTo(gx, BOX.y1); }
    for (var gy = BOX.y0 + 38; gy < BOX.y1; gy += 38) { x.moveTo(BOX.x0, gy); x.lineTo(BOX.x1, gy); }
    x.stroke();
    x.restore();
    for (var i = 0; i < 3; i++) {
      x.strokeStyle = 'rgba(77,107,255,' + [0.08, 0.14, 0.22][i] + ')'; x.lineWidth = [12, 7, 4][i];
      TA.rrect(x, BOX.x0, BOX.y0, BOX.x1 - BOX.x0, BOX.y1 - BOX.y0, 14); x.stroke();
    }
    return c;
  }
  function drawBg(g, ctx) {
    var t = S ? S.vt : 0;
    if (!backdrop) backdrop = makeBackdrop();
    ctx.drawImage(backdrop, 0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], a = 0.35 + 0.45 * Math.sin(t * 1.3 + s.p);
      ctx.globalAlpha = C(a, 0.08, 0.9);
      ctx.fillStyle = s.d ? '#9fd8ff' : '#ffffff';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
  }

  function drawField(ctx, t) {
    // live border pulse over the baked backdrop
    ctx.strokeStyle = 'rgba(130,155,255,' + (0.55 + 0.15 * Math.sin(t * 2)).toFixed(3) + ')'; ctx.lineWidth = 2;
    TA.rrect(ctx, BOX.x0, BOX.y0, BOX.x1 - BOX.x0, BOX.y1 - BOX.y0, 14); ctx.stroke();
  }

  function drawWell(ctx, x, y, r, R, rgb, t, speed) {
    // faint field edge plus rings flowing inward
    ctx.save();
    ctx.strokeStyle = 'rgba(' + rgb + ',0.13)'; ctx.lineWidth = 1; ctx.setLineDash([3, 6]);
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (var k = 0; k < 3; k++) {
      var f = ((t * (speed || 0.35) + k / 3) % 1);
      var rr = R - (R - r) * f;
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.13 * Math.sin(f * Math.PI)).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlanet(ctx, p, t) {
    drawWell(ctx, p.x, p.y, p.r, p.R, p.col.rgb, t, 0.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y, p.r * 2.1, p.col.c, 0.5); ctx.restore();
    // back half of ring
    if (p.ring) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ringA);
      ctx.strokeStyle = 'rgba(' + p.col.rgb + ',0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.75, p.r * 0.45, 0, Math.PI, TAU); ctx.stroke();
      ctx.restore();
    }
    var gr = ctx.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.45, p.r * 0.1, p.x, p.y, p.r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, p.col.c); gr.addColorStop(1, p.col.d);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    // bands or craters, clipped to the disc
    ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.clip();
    if (p.craters) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (var c = 0; c < 4; c++) { var ca = p.band + c * 1.7 + t * p.spin * 0.3, cr = p.r * (0.25 + 0.15 * (c % 2)); ctx.beginPath(); ctx.arc(p.x + Math.cos(ca) * p.r * 0.5, p.y + Math.sin(ca) * p.r * 0.45, cr * 0.5, 0, TAU); ctx.fill(); }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = p.r * 0.16;
      for (var b = -2; b <= 2; b++) {
        var off = ((b * p.r * 0.42 + t * p.spin * 12 + p.band * 10) % (p.r * 2.1)) - p.r * 0.2;
        ctx.beginPath(); ctx.moveTo(p.x - p.r, p.y + off * 0.5 + b * 2); ctx.quadraticCurveTo(p.x, p.y + off * 0.5 - p.r * 0.15, p.x + p.r, p.y + off * 0.5 + b * 2); ctx.stroke();
      }
    }
    // terminator shade
    var sh = ctx.createRadialGradient(p.x - p.r * 0.5, p.y - p.r * 0.5, p.r * 0.6, p.x - p.r * 0.2, p.y - p.r * 0.2, p.r * 1.6);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,10,0.55)');
    ctx.fillStyle = sh; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(' + p.col.rgb + ',0.9)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke();
    if (p.ring) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ringA);
      ctx.strokeStyle = 'rgba(' + p.col.rgb + ',0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.75, p.r * 0.45, 0, 0, Math.PI); ctx.stroke();
      ctx.restore();
    }
  }

  function drawBlackHole(ctx, o, t) {
    drawWell(ctx, o.x, o.y, 14, o.R, '167,123,255', t, 0.55);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, o.x, o.y, 44, '#ff7b39', 0.45); glow(ctx, o.x, o.y, 30, '#a77bff', 0.6);
    ctx.translate(o.x, o.y);
    for (var i = 0; i < 4; i++) {
      ctx.rotate(t * 1.6 * o.spin + i * 1.57);
      ctx.strokeStyle = i % 2 ? 'rgba(255,123,57,0.75)' : 'rgba(255,209,102,0.6)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 24 - i * 2, 9 + i, 0, 0, 2.2); ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,190,140,' + (0.35 + 0.2 * Math.sin(t * 4)).toFixed(3) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(o.x, o.y, 17, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(o.x, o.y, 12, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,150,0.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(o.x, o.y, 12.5, 0, TAU); ctx.stroke();
  }

  function drawWorm(ctx, x, y, r, t, dir) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, r * 2.2, '#9b6bff', 0.6);
    ctx.translate(x, y);
    for (var i = 0; i < 3; i++) {
      ctx.rotate(t * 2.2 * dir + i * 2.094);
      ctx.strokeStyle = 'rgba(200,170,255,0.85)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(r * 0.35, 0, r * 0.65, -1.2, 1.4); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(20,6,40,0.9)'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d7c2ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  }

  function poly(ctx, a, x, y, rot) {
    ctx.beginPath();
    for (var i = 0; i < 9; i++) {
      var ang = rot + i / 9 * TAU, rr = a.r * (0.78 + 0.22 * Math.sin(a.seed + i * 2.3));
      if (i) ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); else ctx.moveTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
    }
    ctx.closePath();
  }

  function drawHole(g, ctx) {
    var h = S.hole, t = S.vt, i;
    // wormhole links
    for (i = 0; i < h.worms.length; i++) {
      var w = h.worms[i];
      ctx.save(); ctx.strokeStyle = 'rgba(179,136,255,0.24)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 7]); ctx.lineDashOffset = -t * 18;
      ctx.beginPath(); ctx.moveTo(w.ax, w.ay); ctx.lineTo(w.bx, w.by); ctx.stroke(); ctx.restore();
    }
    // tee
    ctx.fillStyle = 'rgba(125,249,255,0.08)'; TA.rrect(ctx, h.tee.x - 16, h.tee.y - 10, 32, 20, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.3)'; ctx.lineWidth = 1; TA.rrect(ctx, h.tee.x - 16, h.tee.y - 10, 32, 20, 6); ctx.stroke();
    // boost pads
    for (i = 0; i < h.pads.length; i++) {
      var pd = h.pads[i], fl = S.flashes['p' + i] || 0;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, pd.x, pd.y, pd.r * 2, '#c6ff4f', 0.25 + fl); ctx.restore();
      ctx.fillStyle = 'rgba(198,255,79,0.08)'; ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(198,255,79,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r, 0, TAU); ctx.stroke();
      ctx.save(); ctx.translate(pd.x, pd.y); ctx.rotate(pd.a);
      ctx.beginPath(); ctx.arc(0, 0, pd.r - 1, 0, TAU); ctx.clip();
      ctx.strokeStyle = '#c6ff4f'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var c = 0; c < 4; c++) {
        var cx = ((t * 26 + c * 10) % 40) - 20, al = 1 - Math.abs(cx) / 20;
        ctx.globalAlpha = 0.25 + 0.75 * al;
        ctx.beginPath(); ctx.moveTo(cx - 4, -6); ctx.lineTo(cx + 2, 0); ctx.lineTo(cx - 4, 6); ctx.stroke();
      }
      ctx.restore(); ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    }
    // wormholes
    for (i = 0; i < h.worms.length; i++) { var wo = h.worms[i]; drawWorm(ctx, wo.ax, wo.ay, wo.r, t, 1); drawWorm(ctx, wo.bx, wo.by, wo.r, t, -1); }
    // walls (clipped to the field so the barrier meets the border neatly)
    ctx.save(); ctx.beginPath(); ctx.rect(BOX.x0 + 1, BOX.y0, BOX.x1 - BOX.x0 - 2, BOX.y1 - BOX.y0); ctx.clip();
    for (i = 0; i < h.walls.length; i++) {
      var wl = h.walls[i];
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(77,107,255,0.35)'; ctx.lineWidth = WT * 2 + 6;
      ctx.beginPath(); ctx.moveTo(wl.ax, wl.ay); ctx.lineTo(wl.bx, wl.by); ctx.stroke();
      ctx.strokeStyle = '#1a2560'; ctx.lineWidth = WT * 2;
      ctx.beginPath(); ctx.moveTo(wl.ax, wl.ay); ctx.lineTo(wl.bx, wl.by); ctx.stroke();
      ctx.strokeStyle = '#8fa6ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(wl.ax, wl.ay); ctx.lineTo(wl.bx, wl.by); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    // black holes, planets
    for (i = 0; i < h.bh.length; i++) drawBlackHole(ctx, h.bh[i], t);
    for (i = 0; i < h.planets.length; i++) drawPlanet(ctx, h.planets[i], t);
    // bumpers
    for (i = 0; i < h.bumpers.length; i++) {
      var bm = h.bumpers[i], bf = S.flashes['b' + i] || 0, sc = 1 + bf * 1.2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, bm.x, bm.y, bm.r * 2.6, '#ff4fa3', 0.45 + bf * 2); ctx.restore();
      ctx.fillStyle = bf > 0 ? '#ffd1e6' : '#2a0a1f'; ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r * sc, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ff4fa3'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r * sc, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ff8fc4'; ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r * 0.32, 0, TAU); ctx.fill();
    }
    // asteroids
    for (i = 0; i < h.ast.length; i++) {
      var a = h.ast[i];
      ctx.save(); ctx.strokeStyle = 'rgba(154,163,199,0.12)'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(a.cx - a.ax, a.cy - a.ay); ctx.lineTo(a.cx + a.ax, a.cy + a.ay); ctx.stroke(); ctx.restore();
      astPos(a, S.T, AP);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, AP.x, AP.y, a.r * 2.2, '#9aa3c7', 0.25); ctx.restore();
      poly(ctx, a, AP.x, AP.y, S.T * 0.8 + a.seed);
      var ag = ctx.createRadialGradient(AP.x - a.r * 0.4, AP.y - a.r * 0.4, 1, AP.x, AP.y, a.r);
      ag.addColorStop(0, '#d9dcf0'); ag.addColorStop(1, '#4a4f6e');
      ctx.fillStyle = ag; ctx.fill();
      ctx.strokeStyle = '#c7cde8'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    drawCup(ctx, h, t);
  }

  function drawCup(ctx, h, t) {
    var x = h.cup.x, y = h.cup.y;
    var sinking = S.phase === 'sink' || S.phase === 'card';
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 34, '#ffffff', 0.18 + 0.06 * Math.sin(t * 3)); ctx.restore();
    var gr = ctx.createRadialGradient(x, y - 3, 1, x, y, CUP_R + 3);
    gr.addColorStop(0, '#000'); gr.addColorStop(0.75, '#05060f'); gr.addColorStop(1, '#2a3570');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, CUP_R + 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e9feff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, CUP_R + 2, 0, TAU); ctx.stroke();
    // flag: pops up after a sink
    var lift = sinking ? TA.ease(Math.min(1, (S.phase === 'card' ? 1 : S.phaseT * 3))) * 10 : 0;
    var top = y - 36 - lift, wave = Math.sin(t * 5) * 2.5;
    ctx.strokeStyle = 'rgba(233,254,255,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - 1); ctx.lineTo(x, top); ctx.stroke();
    ctx.fillStyle = sinking ? '#ffd166' : '#ff4fa3';
    ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(x + 11, top + 3 + wave, x + 22, top + 7 + wave * 0.6); ctx.lineTo(x, top + 14); ctx.closePath(); ctx.fill();
    TA.text(ctx, String(h.n), x + 8, top + 7.5, 9, '#1a0612', 'center', '800');
  }

  function drawBall(ctx) {
    var t = S.vt, x = S.bx, y = S.by, rad = BR, i;
    // trail
    if (S.trail.length > 1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (i = 1; i < S.trail.length; i++) {
        var p0 = S.trail[i - 1], p1 = S.trail[i];
        if (p1.cut || p1.a <= 0) continue;
        var k = i / S.trail.length;
        ctx.strokeStyle = 'rgba(125,249,255,' + (0.55 * p1.a * k).toFixed(3) + ')';
        ctx.lineWidth = 1 + 8 * k;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.restore();
    }
    if (S.phase === 'roll' && S.B) { x = S.B.x; y = S.B.y; }
    if (S.phase === 'sink' || S.phase === 'card') {
      var k2 = Math.min(1, S.phaseT / 0.22);
      if (S.phase === 'card' || k2 >= 1) return;
      x = TA.lerp(S.sinkX, S.hole.cup.x, k2); y = TA.lerp(S.sinkY, S.hole.cup.y, k2); rad = BR * (1 - 0.6 * k2);
    }
    if (S.phase === 'eaten') {
      var e = Math.min(1, S.phaseT / 0.45), o = S.eatBH;
      if (e >= 1) return;
      var ang = Math.atan2(S.eatY - o.y, S.eatX - o.x) + e * 7, dd = TA.dist(S.eatX, S.eatY, o.x, o.y) * (1 - e);
      x = o.x + Math.cos(ang) * dd; y = o.y + Math.sin(ang) * dd; rad = BR * (1 - e);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 22, '#7df9ff', 0.85);
    ctx.restore();
    if (S.phase === 'aim' && !S.drag && !S.charge) {
      var pr = 12 + 4 * Math.sin(t * 4);
      ctx.strokeStyle = 'rgba(125,249,255,0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, pr, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(120,160,220,0.5)'; ctx.beginPath(); ctx.arc(x + rad * 0.25, y + rad * 0.3, rad * 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - rad * 0.2, y - rad * 0.25, rad * 0.55, 0, TAU); ctx.fill();
  }

  function powColor(p) { return p < 0.5 ? '#7df9ff' : p < 0.8 ? '#ffd166' : '#ff6b8b'; }

  function drawAim(ctx) {
    if (S.phase !== 'aim') return;
    var aim = currentAim(), x = S.bx, y = S.by, t = S.vt;
    if (!aim) {
      if (S.kbAim && !S.drag) {
        var ax = Math.cos(S.aimA), ay = Math.sin(S.aimA);
        ctx.strokeStyle = 'rgba(125,249,255,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(x + ax * 14, y + ay * 14); ctx.lineTo(x + ax * 48, y + ay * 48); ctx.stroke(); ctx.setLineDash([]);
        chevron(ctx, x + ax * 52, y + ay * 52, S.aimA, '#7df9ff');
      }
      return;
    }
    var col = powColor(aim.pow);
    // slingshot band to the finger
    if (S.drag) {
      var dx = S.drag.x - S.drag.sx, dy = S.drag.y - S.drag.sy, l = Math.hypot(dx, dy), cl = Math.min(l, PULL);
      var ex = x + (l ? dx / l * cl : 0) * 0.55, ey = y + (l ? dy / l * cl : 0) * 0.55;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(ex, ey, 4, 0, TAU); ctx.fill();
    }
    // dotted preview of the first part of the path
    var pts = S.preview, n = pts.length / 2;
    for (var i = 0; i < n; i++) {
      var k = 1 - i / Math.max(1, n);
      ctx.globalAlpha = 0.25 + 0.75 * k;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(pts[i * 2], pts[i * 2 + 1], 1.6 + 1.6 * k, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // power arc
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 17, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, 17, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, aim.pow)); ctx.stroke(); ctx.lineCap = 'butt';
    var tx = x, ty = y + 32;
    if (ty > BOX.y1 - 10) ty = y - 32;
    TA.text(ctx, Math.round(aim.pow * 100) + '%', tx, ty, 11, col, 'center', '800');
    void t;
  }
  function chevron(ctx, x, y, a, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(2, 0); ctx.lineTo(-5, 6); ctx.stroke();
    ctx.restore();
  }

  function draw(g, ctx) {
    drawBg(g, ctx);
    if (!S) return;
    if (!S.hole) {
      drawField(ctx, S.vt);
      var dots = '...'.slice(0, 1 + Math.floor(S.vt * 3) % 3);
      TA.text(ctx, 'Plotting your course' + dots, W / 2, H / 2 - 10, 16, '#7df9ff', 'center', '800');
      for (var i = 0; i < 3; i++) { var a = S.vt * 3 + i * 2.09; glow(ctx, W / 2 + Math.cos(a) * 40, H / 2 + 40 + Math.sin(a) * 14, 10, PAL[i].c, 0.9); }
      return;
    }
    drawField(ctx, S.vt);
    drawHole(g, ctx);
    drawAim(ctx);
    drawBall(ctx);
  }

  function drawHud(ctx) {
    var h = S.hole;
    TA.text(ctx, 'HOLE ' + h.n, 14, 18, 15, '#ffffff', 'left', '800');
    TA.text(ctx, 'of ' + HOLES, 14 + ctx.measureText('HOLE ' + h.n).width + 6, 19, 11, '#7a84ad', 'left', '700');
    TA.text(ctx, 'PAR ' + h.par, 14, 36, 11, '#9aa3c7', 'left', '800');
    // stroke pips
    var n = Math.max(h.par, S.strokes), x0 = W / 2 - (n - 1) * 8;
    for (var i = 0; i < n; i++) {
      var x = x0 + i * 16, on = i < S.strokes, over = i >= h.par;
      ctx.beginPath(); ctx.arc(x, 24, 5, 0, TAU);
      if (on) { ctx.fillStyle = over ? '#ff6b8b' : '#7df9ff'; ctx.fill(); }
      else { ctx.strokeStyle = 'rgba(125,249,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
    TA.text(ctx, 'STROKES', W / 2, 40, 8.5, '#7a84ad', 'center', '800');
    var t = totals();
    var rt = t.n ? rel(t.strokes - t.par) : 'E';
    TA.text(ctx, rt, W - 14, 18, 15, t.strokes - t.par < 0 ? '#3ddc97' : t.strokes - t.par > 0 ? '#ffb36b' : '#ffffff', 'right', '800');
    TA.text(ctx, 'TO PAR', W - 14, 36, 9, '#7a84ad', 'right', '800');
  }

  function drawCard(ctx) {
    var c = S.card, h = S.hole, k = TA.ease(S.phaseT * 3.2);
    ctx.fillStyle = 'rgba(3,4,12,' + (0.72 * k).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
    var nl = Math.max(2, c.lines.length), ph = 288 + nl * 21, px = 22, pw = W - 44, py = Math.round((H - ph) / 2) + 6 + (1 - k) * 40, divY = py + 196 + nl * 21;
    ctx.save(); ctx.globalAlpha = k;
    ctx.strokeStyle = 'rgba(77,107,255,0.18)'; ctx.lineWidth = 14; TA.rrect(ctx, px, py, pw, ph, 18); ctx.stroke();
    ctx.fillStyle = '#0d1233'; TA.rrect(ctx, px, py, pw, ph, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.4)'; ctx.lineWidth = 2; TA.rrect(ctx, px, py, pw, ph, 18); ctx.stroke();
    TA.text(ctx, c.name, W / 2, py + 38, c.name.length > 10 ? 26 : 30, c.col, 'center', '800');
    var r = S.results[S.cur];
    TA.text(ctx, 'Hole ' + h.n + ': ' + r.strokes + (r.strokes === 1 ? ' stroke' : ' strokes') + ' on a par ' + r.par, W / 2, py + 66, 12.5, '#9aa3c7', 'center', '600');
    // table
    var tx = px + 12, cw = 27, ty = py + 92, lw = 42;
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; TA.rrect(ctx, tx - 4, ty - 12, pw - 16, 84, 10); ctx.fill();
    var labels = ['HOLE', 'PAR', 'YOU'];
    for (var row = 0; row < 3; row++) TA.text(ctx, labels[row], tx + 2, ty + row * 27 + 2, 10, '#7a84ad', 'left', '800');
    var sumS = 0, sumP = 0;
    for (var i = 0; i < HOLES; i++) {
      var cx = tx + lw + i * cw + cw / 2, res = S.results[i];
      if (i === S.cur) { ctx.fillStyle = 'rgba(125,249,255,0.1)'; TA.rrect(ctx, cx - cw / 2 + 1, ty - 10, cw - 2, 80, 6); ctx.fill(); }
      TA.text(ctx, String(i + 1), cx, ty + 2, 11, i === S.cur ? '#7df9ff' : '#9aa3c7', 'center', '800');
      if (res) {
        sumS += res.strokes; sumP += res.par;
        TA.text(ctx, String(res.par), cx, ty + 29, 13, '#c9d2f5', 'center', '700');
        var col = resultColor(res.strokes, res.par);
        if (res.strokes < res.par) { ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, ty + 56, 10, 0, TAU); ctx.stroke(); }
        else if (res.strokes > res.par) { ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.strokeRect(cx - 9, ty + 47, 18, 18); }
        TA.text(ctx, String(res.strokes), cx, ty + 56, 14, col, 'center', '800');
      } else {
        TA.text(ctx, '·', cx, ty + 29, 13, '#3a4270', 'center', '700');
        TA.text(ctx, '·', cx, ty + 56, 13, '#3a4270', 'center', '700');
      }
    }
    var totX = tx + lw + HOLES * cw + 16;
    TA.text(ctx, 'TOT', totX, ty + 2, 10, '#7a84ad', 'center', '800');
    TA.text(ctx, String(sumP), totX, ty + 29, 13, '#c9d2f5', 'center', '800');
    TA.text(ctx, String(sumS), totX, ty + 56, 14, '#ffffff', 'center', '800');
    // points breakdown
    var ly = py + 196;
    for (var l = 0; l < c.lines.length; l++) {
      TA.text(ctx, c.lines[l][0], px + 34, ly + l * 21, 13, '#d7defa', 'left', '700');
      TA.text(ctx, c.lines[l][1] ? '+' + fmt(c.lines[l][1]) : '0', px + pw - 34, ly + l * 21, 13, '#ffe27a', 'right', '800');
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 30, divY); ctx.lineTo(px + pw - 30, divY); ctx.stroke();
    TA.text(ctx, 'TOTAL ' + rel(sumS - sumP), px + 34, divY + 22, 14, '#ffffff', 'left', '800');
    TA.text(ctx, fmt(TA.current.score) + ' pts', px + pw - 34, divY + 22, 16, '#ffe27a', 'right', '800');
    var last = S.cur + 1 >= HOLES;
    ctx.globalAlpha = k * (S.phaseT > 0.45 ? 0.6 + 0.4 * Math.sin(S.vt * 4) : 0.25);
    var foot = S.waitNext ? 'Building hole ' + (S.cur + 2) + '...'.slice(0, 1 + Math.floor(S.vt * 3) % 3) : last ? 'Tap to see your results' : 'Tap or press Space for hole ' + (S.cur + 2);
    TA.text(ctx, foot, W / 2, py + ph - 26, 13, '#7df9ff', 'center', '800');
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S || !S.hole) return;
    drawHud(ctx);
    if (S.banner && S.phase !== 'card') {
      var b = S.banner, end = b.end, a = b.t < 0.25 ? b.t / 0.25 : b.t > end - 0.5 ? (end - b.t) / 0.5 : 1, sc = b.t < 0.25 ? 0.8 + 0.2 * TA.ease(b.t / 0.25) : 1;
      var tip = b.tip, bw = 220;
      if (tip) { ctx.font = '700 12.5px system-ui, -apple-system, Segoe UI, sans-serif'; bw = Math.max(bw, ctx.measureText(tip).width + 36); }
      var bh = tip ? 106 : 80;
      ctx.save(); ctx.globalAlpha = C(a, 0, 1);
      ctx.translate(W / 2, 300); ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(5,7,20,0.72)'; TA.rrect(ctx, -bw / 2, -40, bw, bh, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(125,249,255,0.25)'; ctx.lineWidth = 1; TA.rrect(ctx, -bw / 2, -40, bw, bh, 16); ctx.stroke();
      TA.text(ctx, b.title, 0, -12, 32, '#ffffff', 'center', '800');
      TA.text(ctx, b.sub, 0, 19, 15, '#7df9ff', 'center', '800');
      if (tip) TA.text(ctx, tip, 0, 47, 12.5, '#ffe7a8', 'center', '700');
      ctx.restore();
    }
    if (S.firstShot && S.cur === 0 && S.phase === 'aim' && !S.drag && !S.charge && (!S.banner || S.banner.t > 1.2)) {
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(S.vt * 3);
      var hy = S.by > 400 ? S.by - 46 : S.by + 46;
      TA.text(ctx, 'Pull back from the ball and let go', W / 2, hy, 13, '#ffffff', 'center', '800');
      ctx.globalAlpha = 1;
    }
    if (S.dropping) {
      ctx.save(); ctx.globalAlpha = 0.25; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6); ctx.restore();
    }
    if (S.fadeIn > 0) { ctx.fillStyle = 'rgba(3,4,12,' + C(S.fadeIn / 0.4, 0, 1).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (S.phase === 'card') drawCard(ctx);
    else if (S.phase === 'pick') {
      ctx.globalAlpha = Math.min(1, S.phaseT * 3);
      TA.text(ctx, 'PICKED UP', W / 2, 300, 30, '#ff6b8b', 'center', '800');
      TA.text(ctx, 'Max strokes reached', W / 2, 330, 13, '#9aa3c7', 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- input ---------- */
  function onDown(g, p) {
    if (S.phase === 'card') { continueCard(g); return; }
    if (S.phase !== 'aim') return;
    S.drag = { sx: p.x, sy: p.y, x: p.x, y: p.y };
    S.charge = null; S.kbAim = false;
  }
  function onMove(g, p) {
    if (!S.drag) return;
    var before = aimFromDrag();
    S.drag.x = p.x; S.drag.y = p.y;
    var after = aimFromDrag();
    if (before && after && Math.floor(after.pow * 10) !== Math.floor(before.pow * 10) && after.len > 8) snd.charge(after.pow);
  }
  function onUp(g) {
    if (!S.drag) return;
    var a = aimFromDrag();
    S.drag = null;
    if (!a || a.len < 12 || S.phase !== 'aim') { S.preview = []; return; }
    shoot(g, a.ang, a.pow);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__putt = function () {
      return { S: S, simShot: simShot, stepBall: stepBall, newBall: newBall, makeHole: function (seed, n) { return finishJob(startJob(seed, n)); },
        loadHole: function (i) { loadHole(TA.current, i); }, solve: function (h) { var gen = solve(h), it; do { it = gen.next(); } while (!it.done); return it.value; },
        consts: { STEP: STEP, BR: BR, CUP_R: CUP_R, PULL: PULL, BOX: BOX, VMIN: VMIN, VMAX: VMAX, HOLES: HOLES } };
    };
  }

  TA.run({
    slug: 'putt-planet', width: W, height: H, maxScale: 1.25,
    coachAt: 0.9,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A fresh random 9 hole course every round.' },
      { id: 'daily', label: "Today's course", hint: 'The same 9 holes for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S) { if (S.phase === 'build') buildStep(g, 8); S.vt += dt; if (S.phase !== 'roll') S.T += dt; for (var fk in S.flashes) { S.flashes[fk] -= dt; if (S.flashes[fk] <= 0) delete S.flashes[fk]; } } },
    down: function (g, p) { onDown(g, p); },
    move: function (g, p) { onMove(g, p); },
    up: function (g) { onUp(g); },
    key: function (g, k) {
      if (S.phase === 'card') { if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') continueCard(g); return; }
      if (S.phase === 'aim' && (k === 'Space' || k === 'Enter')) { S.charge = { t: 0, key: k }; S.drag = null; S.kbAim = true; }
      if (/^(Arrow|Key[WASD]$)/.test(k)) S.kbAim = true;
    },
    keyup: function (g, k) {
      if (S.charge && S.charge.key === k) {
        var p = chargePow();
        if (S.phase === 'aim' && p > 0.02) shoot(g, S.aimA, p); else S.charge = null;
      }
    },
    onPause: function () { if (S) { S.drag = null; S.charge = null; S.preview = []; } }
  });
})();
