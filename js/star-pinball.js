/* Nova Gate — a single-screen neon pinball table built for a phone held
   upright. Two flippers (tap the left or right half, or Z / M or the arrow
   keys), a plunger, three pop bumpers, two slingshots, three rollover lanes,
   a bank of drop targets, a spinner lane and a lock hole. Each sector is six
   missions shown on the table; the last one opens the Nova Gate, where the
   Gatekeeper waits. Beat it and the next sector begins with harder missions.
   Multiball is a choice: shoot the lit hole for two balls and double score,
   and let the jackpot grow, but it is lost if multiball ends before you cash
   it in at the hole. Physics run in fixed small substeps (480 a second), so
   the ball never moves farther in one step than it can be pushed back out,
   and it cannot pass through a flipper or a wall. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 660, R = 9, TAU = Math.PI * 2, C = TA.clamp;
  var GRAV = 640, MAXV = 1900, SUB = 1 / 480;
  var FLIP_UP = 20, FLIP_DOWN = 14, REST = 0.52, UPA = -0.46, FLEN = 64, FR0 = 10.5, FR1 = 5.5;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F7FF', red: '#ff5d7a' };
  var LANE_X = [133, 183, 233], LANE_Y = 96, LANE_W = 22;
  var BUMP = [{ x: 140, y: 216 }, { x: 232, y: 216 }, { x: 186, y: 276 }], BUMP_R = 19;
  var SAUCER = { x: 54, y: 236, r: 13 };
  var SPIN = { x0: 325, x1: 359, y: 318 };
  var TGT_Y0 = 290, TGT_H = 20, TGT_GAP = 24, TGT_N = 5;
  var PLUNGE = { x: 377, y: 628 };
  var KEEP_Y = 152, KEEP_R = 23;

  /* ---------- table geometry (collision) ---------- */
  function mkSeg(ax, ay, bx, by, r, e, kind) {
    r = r == null ? 3 : r;
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, l = Math.sqrt(l2);
    return { ax: ax, ay: ay, bx: bx, by: by, dx: dx, dy: dy, l2: l2, r: r, e: e == null ? 0.4 : e, kind: kind || 'wall',
      nx: -dy / l, ny: dx / l, minx: Math.min(ax, bx) - r, maxx: Math.max(ax, bx) + r, miny: Math.min(ay, by) - r, maxy: Math.max(ay, by) + r };
  }
  var WALLS = [];
  function wall(ax, ay, bx, by, r, e, kind) { var s = mkSeg(ax, ay, bx, by, r, e, kind); WALLS.push(s); return s; }
  function chain(pts, r, e) { for (var i = 1; i < pts.length; i++) wall(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], r, e); }
  var ARC = [];
  (function () { for (var i = 0; i <= 28; i++) { var th = Math.PI + i / 28 * Math.PI; ARC.push([201 + 191 * Math.cos(th), 200 + 191 * Math.sin(th)]); } })();
  var LP = { x: 113, y: 588 }, RP = { x: 259, y: 588 };
  wall(10, 500, 10, 200);
  chain(ARC);
  wall(392, 200, 392, 660);
  wall(362, 248, 362, 660, 3);
  /* the inlane guides end on top of each flipper pivot (tangent to it), so a
     rolling ball runs smoothly onto the flipper and never rests in a notch */
  var FUN = (function () {
    var ax = 10, ay = 500, dx = LP.x - ax, dy = LP.y - ay, L = Math.hypot(dx, dy), th = Math.atan2(dy, dx) - Math.asin(7.5 / L);
    var ux = Math.cos(th), uy = Math.sin(th), k = dx * ux + dy * uy;
    return [ax + ux * k, ay + uy * k];
  })();
  wall(10, 500, FUN[0], FUN[1]);
  wall(362, 500, 372 - FUN[0], FUN[1]);
  wall(LP.x, LP.y, LP.x - 4, H + 30); wall(RP.x, RP.y, RP.x + 4, H + 30);
  wall(362, 640, 392, 640, 3, 0.1, 'plunger');
  var GATE = wall(392, 226, 362, 248, 2.5, 0.3, 'gate'); GATE.one = true;
  wall(322, 254, 322, 372, 3.5, 0.45);
  [108, 158, 208, 258].forEach(function (x) { wall(x, 74, x, 104, 4, 0.5, 'post'); });
  /* slingshots: the inner face kicks, the other two are plain rubber */
  var SLINGS = [
    { a: [40, 418], b: [40, 482], c: [88, 522] },
    { a: [332, 418], b: [332, 482], c: [284, 522] }
  ];
  SLINGS.forEach(function (sl, i) {
    wall(sl.a[0], sl.a[1], sl.b[0], sl.b[1], 3, 0.5);
    wall(sl.b[0], sl.b[1], sl.c[0], sl.c[1], 3, 0.5);
    var s = wall(sl.a[0], sl.a[1], sl.c[0], sl.c[1], 3.5, 0.6, 'sling'); s.id = i; sl.seg = s; sl.flash = 0;
  });
  var TSEG = [];
  for (var ti = 0; ti < TGT_N; ti++) { var y0 = TGT_Y0 + ti * TGT_GAP; var ts = mkSeg(17, y0 + 3, 17, y0 + TGT_H - 3, 4, 0.35, 'target'); ts.id = ti; TSEG.push(ts); }

  /* ---------- missions ---------- */
  var MDEF = {
    lanes: { name: 'LIGHT THE LANES', color: COL.cyan, at: [183, 96], verb: 'Roll through the top lanes',
      intro: 'Roll through the 3 lanes at the top, or shoot a full orbit round the top to light one.' },
    targets: { name: 'DROP TARGETS', color: COL.pink, at: [26, 340], verb: 'Knock down the drop targets',
      intro: 'Drop targets rise on the left wall. Knock them all down.' },
    spinner: { name: 'SPINNER', color: COL.green, at: [342, 318], verb: 'Spin the spinner',
      intro: 'Shoot the right lane hard: every turn of the spinner counts.' },
    bumpers: { name: 'BUMPERS', color: COL.violet, at: [186, 244], verb: 'Hit the bumpers',
      intro: 'Flip the ball up into the 3 bumpers. They kick it around and every hit counts.' },
    lock: { name: 'MULTIBALL', color: COL.gold, at: [54, 236], verb: 'Shoot the lit hole',
      intro: 'Shoot the lit hole for 2 balls and double score. Your bonus goes into the jackpot: cash it in at the hole.' },
    gate: { name: 'NOVA GATE', color: COL.pink, at: [186, 152], verb: 'Hit the Gatekeeper',
      intro: 'The Gatekeeper guards the Nova Gate. Hit it with the ball, or shoot an orbit to fire a bolt at it.' }
  };
  function needFor(id, sec) {
    var k = sec - 1;
    if (id === 'lanes') return Math.min(9, 3 + 3 * k);
    if (id === 'targets') return Math.min(15, 5 + 5 * k);
    if (id === 'spinner') return 12 + 8 * k;
    if (id === 'bumpers') return 12 + 8 * k;
    if (id === 'lock') return 1;
    return 5 + 2 * k;
  }

  var S = null, G = null, clock = 0;

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.6; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    if (a <= 0) return;
    ctx.globalAlpha = a == null ? 1 : Math.min(1, a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function plays() { return TA.store.get('tinyarcade_plays_star-pinball', 0) || 0; }
  function isTouch() { return S && S.input ? S.input === 'touch' : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }

  /* ---------- sounds ---------- */
  var snd = {
    flip: function () { TA.tone({ f: 150, f2: 70, d: 0.05, type: 'square', v: 0.07 }); TA.tone({ noise: true, f: 2200, f2: 500, d: 0.04, v: 0.08 }); },
    bump: function (i) { TA.tone({ f: [523, 659, 784][i] || 600, f2: ([523, 659, 784][i] || 600) * 1.5, d: 0.08, type: 'square', v: 0.11 }); TA.tone({ noise: true, f: 4000, f2: 1200, d: 0.05, v: 0.08, hp: true }); },
    sling: function () { TA.tone({ f: 340, f2: 160, d: 0.06, type: 'triangle', v: 0.14 }); TA.tone({ noise: true, f: 3000, f2: 900, d: 0.04, v: 0.07 }); },
    target: function () { TA.tone({ f: 260, f2: 110, d: 0.09, type: 'square', v: 0.12 }); TA.tone({ noise: true, f: 1400, f2: 200, d: 0.08, v: 0.12 }); },
    lane: function (n) { TA.sfx('coin', n); },
    spin: function (n) { TA.tone({ f: 900 + (n % 6) * 90, d: 0.025, type: 'square', v: 0.05 }); },
    hole: function () { TA.tone({ f: 600, f2: 120, d: 0.3, type: 'sine', v: 0.2 }); TA.tone({ noise: true, f: 800, f2: 120, d: 0.25, v: 0.12 }); },
    kick: function () { TA.tone({ noise: true, f: 500, f2: 3000, d: 0.12, v: 0.14 }); TA.tone({ f: 200, f2: 500, d: 0.1, type: 'triangle', v: 0.12 }); },
    keeper: function () { TA.tone({ f: 180, f2: 90, d: 0.16, type: 'sawtooth', v: 0.16 }); TA.tone({ f: 720, f2: 360, d: 0.12, type: 'square', v: 0.08, at: 0.02 }); },
    mission: function () { [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.2, type: 'square', v: 0.1, at: i * 0.08 }); TA.tone({ f: TA.note(s, 196), d: 0.24, type: 'triangle', v: 0.1, at: i * 0.08 }); }); },
    multi: function () { for (var i = 0; i < 8; i++) TA.tone({ f: i % 2 ? 880 : 660, d: 0.09, type: 'square', v: 0.09, at: i * 0.09 }); },
    jackpot: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'square', v: 0.1, at: i * 0.06 }); }); },
    gate: function () { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.34, type: 'square', v: 0.1, at: i * 0.11 }); TA.tone({ f: TA.note(s, 196), d: 0.34, type: 'triangle', v: 0.11, at: i * 0.11 }); }); },
    plunge: function (p) { TA.tone({ f: 120 + p * 200, d: 0.03, type: 'sine', v: 0.05 }); },
    save: function () { TA.tone({ f: 440, f2: 880, d: 0.18, type: 'triangle', v: 0.16 }); TA.tone({ f: 660, f2: 1320, d: 0.18, type: 'triangle', v: 0.12, at: 0.1 }); },
    drain: function () { TA.tone({ f: 300, f2: 60, d: 0.5, type: 'sawtooth', v: 0.16 }); },
    tick: function () { TA.tone({ f: 1400, d: 0.03, type: 'square', v: 0.05 }); }
  };

  /* ---------- physics ---------- */
  function hitSeg(b, s) {
    if (b.x < s.minx - R || b.x > s.maxx + R || b.y < s.miny - R || b.y > s.maxy + R) return -1;
    var rx = b.x - s.ax, ry = b.y - s.ay, t = (rx * s.dx + ry * s.dy) / s.l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var qx = s.ax + s.dx * t, qy = s.ay + s.dy * t, ex = b.x - qx, ey = b.y - qy, d2 = ex * ex + ey * ey, rr = R + s.r;
    if (d2 >= rr * rr) return -1;
    if (s.one && rx * s.nx + ry * s.ny < 0) return -1;
    var d = Math.sqrt(d2), nx, ny;
    if (d < 1e-6) { nx = s.nx; ny = s.ny; } else { nx = ex / d; ny = ey / d; }
    b.x = qx + nx * rr; b.y = qy + ny * rr;
    var vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      var e = vn > -45 ? 0 : s.e;
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      return -vn;
    }
    return 0;
  }
  function hitCircle(b, cx, cy, cr, cvx, cvy, e) {
    var ex = b.x - cx, ey = b.y - cy, d2 = ex * ex + ey * ey, rr = R + cr;
    if (d2 >= rr * rr) return -1;
    var d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
    b.x = cx + nx * rr; b.y = cy + ny * rr;
    var vrx = b.vx - cvx, vry = b.vy - cvy, vn = vrx * nx + vry * ny;
    b.cnx = nx; b.cny = ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; return -vn; }
    return 0;
  }
  function kick(b, nx, ny, sp) {
    var vn = b.vx * nx + b.vy * ny;
    if (vn < sp) { b.vx += (sp - vn) * nx; b.vy += (sp - vn) * ny; }
  }
  function flipDir(f) { return [f.s * Math.cos(f.a), Math.sin(f.a)]; }
  function moveFlip(f, h) {
    if (f.up) {
      if (f.a > UPA) { f.w = -FLIP_UP; f.a += f.w * h; if (f.a <= UPA) { f.a = UPA; } } else f.w = 0;
    } else {
      if (f.a < REST) { f.w = FLIP_DOWN; f.a += f.w * h; if (f.a >= REST) { f.a = REST; } } else f.w = 0;
    }
  }
  function hitFlip(b, f) {
    var ca = Math.cos(f.a), sa = Math.sin(f.a), dx = f.s * ca, dy = sa;
    var rx = b.x - f.px, ry = b.y - f.py;
    if (rx * rx + ry * ry > (FLEN + R + FR0) * (FLEN + R + FR0)) return -1;
    var t = (rx * dx + ry * dy) / FLEN; t = t < 0 ? 0 : t > 1 ? 1 : t;
    var L = t * FLEN, qx = f.px + dx * L, qy = f.py + dy * L, ex = b.x - qx, ey = b.y - qy, d2 = ex * ex + ey * ey;
    var rr = R + FR0 + (FR1 - FR0) * t;
    if (d2 >= rr * rr) return -1;
    var d = Math.sqrt(d2), nx, ny;
    if (d < 1e-6) { nx = dy; ny = -dx; if (ny > 0) { nx = -nx; ny = -ny; } } else { nx = ex / d; ny = ey / d; }
    b.x = qx + nx * rr; b.y = qy + ny * rr;
    var svx = -f.s * sa * f.w * L, svy = ca * f.w * L;
    var vrx = b.vx - svx, vry = b.vy - svy, vn = vrx * nx + vry * ny;
    if (vn < 0) {
      var e = vn > -60 ? 0 : 0.32;
      vrx -= (1 + e) * vn * nx; vry -= (1 + e) * vn * ny;
      b.vx = vrx + svx; b.vy = vry + svy;
      return -vn;
    }
    return 0;
  }
  function keeperPos(k) {
    k.x = 186 + 66 * Math.sin(k.t * k.spd);
    k.vx = 66 * k.spd * Math.cos(k.t * k.spd);
    k.y = KEEP_Y;
  }
  function shieldPos(k, i) {
    var a = k.sa + i * Math.PI;
    return [k.x + Math.cos(a) * 48, k.y + Math.sin(a) * 10];
  }
  function ev(st, kind, i, b, imp) {
    if (st.sim) { st.log.push({ k: kind, i: i, t: st.time, imp: imp || 0 }); return; }
    onEvent(kind, i, b, imp || 0);
  }
  /* one fixed substep for every ball on the table */
  function physStep(st, h) {
    st.time += h;
    moveFlip(st.fl[0], h); moveFlip(st.fl[1], h);
    var k = st.keeper;
    if (k && k.alive) { k.t += h; k.sa += h * 2.6; keeperPos(k); }
    var balls = st.balls, i, j, b, imp;
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      if (b.held || b.gone) continue;
      var px = b.x, py = b.y;
      b.vy += GRAV * h;
      var sp = b.vx * b.vx + b.vy * b.vy;
      if (sp > MAXV * MAXV) { sp = MAXV / Math.sqrt(sp); b.vx *= sp; b.vy *= sp; }
      b.x += b.vx * h; b.y += b.vy * h;
      /* flippers first, so a ball on a moving flipper always gets its push */
      for (j = 0; j < 2; j++) {
        imp = hitFlip(b, st.fl[j]);
        if (imp >= 0) { b.onFlip = j; if (imp > 60) ev(st, 'flipper', j, b, imp); }
      }
      for (j = 0; j < WALLS.length; j++) {
        var s = WALLS[j];
        imp = hitSeg(b, s);
        if (imp < 0) continue;
        if (s.kind === 'sling') {
          if (imp > 35 && st.time - (st.cd['s' + s.id] || -1) > 0.08) sling(st, s, b);
        } else if (imp > 300 && s.kind !== 'plunger') ev(st, 'wall', j, b, imp);
      }
      for (j = 0; j < TGT_N; j++) {
        if (!st.tg[j].up) continue;
        imp = hitSeg(b, TSEG[j]);
        if (imp > 60) { st.tg[j].up = false; ev(st, 'target', j, b, imp); }
      }
      for (j = 0; j < 3; j++) {
        imp = hitCircle(b, BUMP[j].x, BUMP[j].y, BUMP_R, 0, 0, 0.5);
        if (imp >= 0 && st.time - (st.cd['b' + j] || -1) > 0.05) {
          st.cd['b' + j] = st.time;
          kick(b, b.cnx, b.cny, 640);
          ev(st, 'bumper', j, b, imp);
        }
      }
      if (k && k.alive) {
        imp = hitCircle(b, k.x, k.y, k.r, k.vx, 0, 0.6);
        if (imp >= 0) { kick(b, b.cnx, b.cny, 520); if (imp > 60) ev(st, 'keeper', 0, b, imp); }
        if (k.shield) for (var q = 0; q < 2; q++) {
          var sp2 = shieldPos(k, q);
          imp = hitCircle(b, sp2[0], sp2[1], 8, 0, 0, 0.7);
          if (imp > 60) ev(st, 'shield', q, b, imp);
        }
      }
      /* sensors */
      if ((py - LANE_Y) * (b.y - LANE_Y) <= 0 && py !== b.y) {
        for (j = 0; j < 3; j++) if (Math.abs(b.x - LANE_X[j]) < LANE_W) ev(st, 'lane', j, b, 0);
      }
      if ((py - SPIN.y) * (b.y - SPIN.y) <= 0 && py !== b.y && b.x > SPIN.x0 && b.x < SPIN.x1) ev(st, 'spinner', 0, b, Math.abs(b.vy));
      if (py < 70 && (px - 186) * (b.x - 186) <= 0 && px !== b.x && st.time - (st.cd.orbit || -9) > 0.8) { st.cd.orbit = st.time; ev(st, 'orbit', b.vx < 0 ? 0 : 1, b, Math.abs(b.vx)); }
      if (st.saucerOpen && !st.holeBall && !(b.noHole > st.time)) {
        var hx = b.x - SAUCER.x, hy = b.y - SAUCER.y;
        if (hx * hx + hy * hy < 15 * 15) { b.held = 'saucer'; b.x = SAUCER.x; b.y = SAUCER.y; b.vx = b.vy = 0; if (st.sim) st.holeBall = b; ev(st, 'saucer', 0, b, 0); continue; }
      }
      if (b.y > H + R || b.x < -40 || b.x > W + 40 || b.y < -60) { b.gone = true; ev(st, 'drain', 0, b, 0); }
    }
    /* ball against ball (multiball) */
    for (i = 0; i < balls.length; i++) for (j = i + 1; j < balls.length; j++) {
      var a = balls[i], c = balls[j];
      if (a.held || c.held || a.gone || c.gone) continue;
      var dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 < 1e-9) continue;
      var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (2 * R - d) / 2;
      a.x -= nx * ov; a.y -= ny * ov; c.x += nx * ov; c.y += ny * ov;
      var vr = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (vr < 0) { var jj = -0.95 * vr; a.vx -= jj * nx; a.vy -= jj * ny; c.vx += jj * nx; c.vy += jj * ny; }
    }
  }
  function sling(st, s, b) {
    st.cd['s' + s.id] = st.time;
    /* outward normal of the kicking face points into the playfield */
    var nx = s.nx, ny = s.ny;
    if ((b.x - s.ax) * nx + (b.y - s.ay) * ny < 0) { nx = -nx; ny = -ny; }
    kick(b, nx, ny, 560);
    ev(st, 'sling', s.id, b, 0);
  }

  /* ---------- run state ---------- */
  function newBall(x, y) { return { x: x, y: y, vx: 0, vy: 0, held: null, gone: false, trail: [], slowT: 0, id: Math.random() }; }
  function mkFlipper(side) { return { s: side, px: side > 0 ? LP.x : RP.x, py: LP.y, a: REST, w: 0, up: false, glow: 0 }; }
  function newRun(g) {
    var daily = g.mode === 'daily';
    var seed = daily ? TA.todaySeed() : Math.floor(Math.random() * 1e9);
    S = {
      srng: TA.rng(seed * 31 + 7), orng: TA.rng(seed * 17 + 3),
      sim: false, time: 0, t: 0, cd: {}, log: null,
      balls: [], fl: [mkFlipper(1), mkFlipper(-1)], tg: [], keeper: null, saucerOpen: false,
      lanes: [false, false, false], laneFlash: 0, bonusMult: 1, bonus: 0,
      spinner: { a: 0, w: 0, half: 0 }, bump: [0, 0, 0],
      sector: 1, mi: 0, order: null, prog: 0, need: 3, seen: {},
      ballsLeft: 3, ballNo: 1, saveT: 0, saveArmed: true, phase: 'serve', bonusT: 0,
      multi: false, jackpot: 0, jackBase: 0, lockLit: false, holeT: 0, holeBall: null, holeAct: null,
      autoT: -1, autoQueue: 0, pull: false, pullBy: null, power: 0, lastPlungeTick: 0,
      skillLane: 0, skillLive: false, skillT: 0,
      banners: [], call: null, slowT: 0, pendT: -1,
      touches: {}, keyL: false, keyR: false, input: S ? S.input : null,
      missionsDone: 0, gateWins: 0, jackpots: 0, bestJack: 0, maxBalls: 1,
      newbie: !daily && plays() <= 3, hintT: 0, flipsUsed: 0, launchedOnce: false,
      wallSnd: 0, spinSnd: 0, nudges: 0, gameT: 0, evc: {}, stake: 0, lost: 0
    };
    for (var i = 0; i < TGT_N; i++) S.tg.push({ up: false, shown: false, drop: 1, flash: 0 });
    S.order = missionOrder(g);
    startMission(g, 0, true);
    serve(g);
    g.stat('balls', S.ballsLeft);
  }
  function missionOrder(g) {
    var mid = ['bumpers', 'targets', 'spinner'];
    if (g.mode === 'daily' || S.sector > 1) {
      var r = S.orng;
      for (var i = mid.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = mid[i]; mid[i] = mid[j]; mid[j] = t; }
    }
    return ['lanes'].concat(mid, ['lock', 'gate']);
  }
  function serve(g) {
    var b = newBall(PLUNGE.x, PLUNGE.y); b.held = 'plunger';
    S.balls.push(b);
    S.phase = 'serve'; S.saveArmed = true; S.power = 0;
    S.skillLane = Math.floor(S.srng() * 3); S.skillLive = false;
  }
  function plungerBall() { for (var i = 0; i < S.balls.length; i++) if (S.balls[i].held === 'plunger') return S.balls[i]; return null; }
  function freeBalls() { var n = 0; for (var i = 0; i < S.balls.length; i++) if (!S.balls[i].held && !S.balls[i].gone) n++; return n; }
  function canPull() { return S.phase === 'serve' && plungerBall() && S.autoT < 0; }
  /* the lower half of the meter drops the ball into the top lanes (a skill
     shot); the upper half sends it round the orbit */
  function launchSpeed(p) { p = C(p, 0, 1); return p < 0.5 ? 870 + 120 * p : 930 + 940 * (p - 0.5); }
  var SKILL_P = [0.41, 0.25, 0.09];
  function launch(g, power, auto) {
    var b = plungerBall(); if (!b) return;
    b.held = null; b.vx = 0; b.vy = -launchSpeed(power); b.y = PLUNGE.y;
    S.pull = false; S.pullBy = null; S.power = 0;
    if (!auto) {
      if (S.saveArmed) { S.saveT = S.sector === 1 ? (S.ballNo === 1 ? 12 : 10) : 7; S.saveArmed = false; }
      S.skillLive = true; S.skillT = 3.5; S.launchedOnce = true;
    }
    S.phase = 'play';
    TA.sfx('spring'); g.fx.spray(PLUNGE.x, PLUNGE.y, COL.cyan, 10, -Math.PI / 2, 0.6, 260, 200);
    g.buzz(12);
  }

  /* ---------- missions ---------- */
  function mdef() { return MDEF[S.order[S.mi]]; }
  function startMission(g, idx, quiet) {
    S.mi = idx; var id = S.order[idx]; S.prog = 0; S.need = needFor(id, S.sector);
    var d = MDEF[id];
    if (id === 'targets') raiseTargets(g, true);
    if (id === 'lock') { S.saucerOpen = true; if (!S.multi) S.lockLit = true; }
    if (id === 'gate') spawnKeeper(g);
    var first = !S.seen[id] && S.sector === 1;
    S.seen[id] = true;
    var title = 'MISSION ' + (idx + 1) + ' OF 6';
    if (first) S.call = { title: (id === 'lanes' || id === 'bumpers' ? '' : 'NEW · ') + d.name, text: d.intro, color: d.color, x: d.at[0], y: d.at[1], t: 0, dur: quiet ? 99 : 3.4, sub: title };
    else S.call = { title: d.name, text: d.verb + ': ' + S.need + (id === 'gate' ? ' hits' : ''), color: d.color, x: d.at[0], y: d.at[1], t: 0, dur: 2.4, sub: (S.sector > 1 ? 'SECTOR ' + S.sector + ' · ' : '') + title };
    if (id === 'gate') S.call.follow = true;
    if (!quiet && freeBalls() > 0) slowMo(first ? 1.3 : 0.8);
    g.stat('mission', (idx + 1) + '/6');
  }
  function slowMo(t) { S.slowT = Math.max(S.slowT, t); }
  function raiseTargets(g, intro) {
    for (var i = 0; i < TGT_N; i++) { S.tg[i].up = true; S.tg[i].shown = true; S.tg[i].drop = 1; S.tg[i].flash = intro ? 1 : 0.6; }
    if (G) { TA.sfx('power'); }
  }
  function spawnKeeper(g) {
    var sec = S.sector;
    S.keeper = { x: 186, y: KEEP_Y, vx: 0, r: KEEP_R, t: 0, spd: 0.8 + 0.12 * (sec - 1), sa: 0, alive: true, hp: S.need, max: S.need,
      shield: false, inv: 0, flash: 0, born: 0, look: 0, hurt: 0 };
    keeperPos(S.keeper);
    if (S.saucerOpen && !S.multi && !(S.holeBall && S.holeAct === 'multi')) S.lockLit = true;
  }
  function addProg(g, n, x, y) {
    if (S.pendT >= 0) return;
    S.prog = Math.min(S.need, S.prog + n);
    var d = mdef();
    if (x != null && S.prog < S.need) g.fx.text(x, y - 18, S.prog + '/' + S.need, d.color, 13);
    if (S.prog >= S.need) completeMission(g);
  }
  function completeMission(g) {
    var id = S.order[S.mi];
    S.missionsDone++;
    var p = pts(g, 5000 * S.sector);
    S.bonus += 3000;
    snd.mission();
    if (id === 'gate') { victory(g); return; }
    banner('MISSION COMPLETE', '+' + fmt(p), mdef().color, 1.8);
    g.fx.flash(mdef().color, 0.16);
    if (S.saucerOpen && !S.multi && !(S.holeBall && S.holeAct === 'multi')) S.lockLit = true;
    startMission(g, S.mi + 1);
  }
  function victory(g) {
    var k = S.keeper;
    S.gateWins++;
    var p = pts(g, 50000 * S.sector);
    if (k) {
      g.fx.burst(k.x, k.y, COL.pink, 60, 420, 4, 1.1); g.fx.burst(k.x, k.y, COL.gold, 40, 300, 3, 1.2);
      g.fx.ring(k.x, k.y, COL.white, 140, 0.8); g.fx.ring(k.x, k.y, COL.pink, 220, 1.1);
      k.alive = false; k.deadT = 0;
    }
    S.ballsLeft++; g.stat('balls', S.ballsLeft);
    g.fx.shake(10, 0.5); g.fx.flash('#ffffff', 0.5); g.fx.hitstop(0.25);
    snd.gate(); g.buzz([30, 40, 60]);
    banner('NOVA GATE OPEN!', S.sector === 1 ? 'You beat Nova Gate · +' + fmt(p) : 'Sector ' + S.sector + ' cleared · +' + fmt(p), COL.gold, 3.4, true);
    banner('EXTRA BALL', 'Sector ' + (S.sector + 1) + ' next: harder missions', COL.green, 2.4, false, 2.6);
    slowMo(2.2);
    S.pendT = 3.2;
  }
  function nextSector(g) {
    S.sector++; S.keeper = null; S.pendT = -1;
    S.order = missionOrder(g);
    S.lanes = [false, false, false];
    startMission(g, 0);
  }
  function pts(g, n) { n = Math.round(n * (S.multi ? 2 : 1)); g.addScore(n); return n; }
  function banner(text, sub, color, dur, big, delay) {
    /* one message at a time: a new one cuts the current one short */
    if (!delay) S.banners.forEach(function (o) { if (o.t >= 0 && o.dur - o.t > 0.2) o.dur = o.t + 0.2; });
    S.banners.push({ text: text, sub: sub || '', color: color, t: -(delay || 0), dur: dur, big: !!big }); }

  /* ---------- events ---------- */
  function onEvent(kind, i, b, imp) {
    var g = G, id = S.order[S.mi], fx = g.fx;
    S.evc[kind] = (S.evc[kind] || 0) + 1;
    if (kind !== 'wall' && kind !== 'lane' && kind !== 'spinner' && kind !== 'drain') S.skillLive = false;
    if (kind === 'bumper') {
      S.bump[i] = 1;
      var bp = pts(g, id === 'bumpers' ? 200 : 100);
      S.bonus += 100; if (S.multi) S.jackpot += 250;
      fx.ring(BUMP[i].x, BUMP[i].y, [COL.cyan, COL.pink, COL.violet][i], 40, 0.3);
      fx.burst(b.x, b.y, [COL.cyan, COL.pink, COL.violet][i], 8, 200, 2.4, 0.4);
      fx.text(BUMP[i].x, BUMP[i].y - 26, '+' + bp, '#ffffff', 12);
      fx.shake(2.5, 0.1); snd.bump(i); g.buzz(6);
      if (id === 'bumpers') addProg(g, 1, BUMP[i].x, BUMP[i].y - 10);
    } else if (kind === 'sling') {
      SLINGS[i].flash = 1; pts(g, 20); snd.sling();
      fx.spray(b.x, b.y, COL.blue, 6, i ? Math.PI * 1.2 : -Math.PI * 0.2, 1, 220);
    } else if (kind === 'target') {
      var t = S.tg[i]; t.drop = 0; t.flash = 1;
      var tp = pts(g, 300); S.bonus += 500; if (S.multi) S.jackpot += 600;
      fx.burst(20, TGT_Y0 + i * TGT_GAP + 10, COL.pink, 12, 220, 2.6, 0.5);
      fx.text(48, TGT_Y0 + i * TGT_GAP + 10, '+' + tp, COL.pink, 12);
      fx.shake(3, 0.12); snd.target(); g.buzz(10);
      if (id === 'targets') addProg(g, 1, 60, TGT_Y0 + i * TGT_GAP + 10);
      var all = true; for (var q = 0; q < TGT_N; q++) if (S.tg[q].up) all = false;
      if (all) {
        var bk = pts(g, 2500);
        banner('TARGET BANK', '+' + fmt(bk), COL.pink, 1.2);
        S.tgResetT = 1.6;
      }
    } else if (kind === 'lane') {
      if (S.skillLive && i === S.skillLane && S.skillT > 0) {
        S.skillLive = false;
        var sk = pts(g, 5000);
        banner('SKILL SHOT', '+' + fmt(sk), COL.gold, 1.6);
        snd.jackpot(); fx.burst(LANE_X[i], LANE_Y, COL.gold, 30, 280, 3, 0.8);
      }
      if (!S.lanes[i] && S.laneFlash <= 0) {
        S.lanes[i] = true;
        var lp = pts(g, 250); S.bonus += 1000; if (S.multi) S.jackpot += 500;
        fx.ring(LANE_X[i], LANE_Y + 30, COL.cyan, 26, 0.35);
        fx.text(LANE_X[i], LANE_Y + 44, '+' + lp, COL.cyan, 12);
        var n = S.lanes.filter(Boolean).length;
        snd.lane(n * 2);
        if (id === 'lanes') addProg(g, 1, LANE_X[i], LANE_Y + 56);
        if (n === 3) {
          S.bonusMult = Math.min(5, S.bonusMult + 1);
          var ap = pts(g, 1500);
          banner('BONUS x' + S.bonusMult, 'All lanes lit · +' + fmt(ap), COL.cyan, 1.4);
          S.laneFlash = 1;
        }
      }
    } else if (kind === 'orbit') {
      /* a full orbit over the top lights the next unlit lane */
      var pts0 = pts(g, 500); S.bonus += 500;
      fx.text(186, 50, 'ORBIT +' + pts0, COL.cyan, 13); snd.kick();
      /* during the Nova Gate an orbit fires a bolt down at the Gatekeeper */
      if (id === 'gate' && S.keeper && S.keeper.alive) hurtKeeper(g, 186, 40, true);
      if (S.laneFlash <= 0) {
        var order = i === 0 ? [2, 1, 0] : [0, 1, 2];
        for (var o = 0; o < 3; o++) if (!S.lanes[order[o]]) { onEvent('lane', order[o], b, 0); break; }
      }
    } else if (kind === 'spinner') {
      S.spinner.w = Math.min(16, S.spinner.w + Math.max(3.2, imp / 90));
    } else if (kind === 'saucer') {
      sinkHole(g, b);
    } else if (kind === 'keeper') {
      hurtKeeper(g, b.x, b.y);
    } else if (kind === 'shield') {
      snd.sling(); fx.burst(b.x, b.y, COL.blue, 6, 160, 2, 0.3); pts(g, 50);
    } else if (kind === 'flipper') {
      /* nothing: the flip itself already made its sound */
    } else if (kind === 'wall') {
      if (S.t - S.wallSnd > 0.09) { S.wallSnd = S.t; TA.tone({ noise: true, f: 700, f2: 200, d: 0.04, v: Math.min(0.1, imp / 9000) }); }
    } else if (kind === 'drain') {
      /* handled after the physics steps */
    }
  }
  function hurtKeeper(g, x, y, bolt) {
    var k = S.keeper, fx = g.fx;
    if (!k || !k.alive || k.inv > 0) return;
    k.inv = 0.35; k.flash = 1; k.hurt = 1; k.hp--;
    var kp = pts(g, 2500); if (S.multi) S.jackpot += 2000;
    if (bolt) { S.bolt = { t: 0, x: k.x, y: k.y }; fx.burst(k.x, k.y, COL.cyan, 16, 260, 3, 0.6); }
    else fx.burst(x, y, COL.pink, 18, 300, 3, 0.6);
    fx.ring(k.x, k.y, COL.pink, 50, 0.35);
    fx.text(k.x, k.y - 36, (bolt ? 'NOVA BOLT +' : '+') + fmt(kp), bolt ? COL.cyan : COL.pink, 14);
    fx.shake(5, 0.2); fx.hitstop(0.05); snd.keeper(); g.buzz(18);
    if (!k.shield && k.hp <= Math.floor(k.max / 2) && k.hp > 0) {
      k.shield = true;
      S.call = { title: 'SHIELDS UP', text: 'Two shields now circle the Gatekeeper. Find a gap, or shoot orbits.', color: COL.pink, x: k.x, y: k.y, t: 0, dur: 2.2, sub: 'GATEKEEPER', follow: true };
    }
    addProg(g, 1, k.x, k.y - 20);
  }
  function sinkHole(g, b) {
    S.holeBall = b; snd.hole(); g.fx.ring(SAUCER.x, SAUCER.y, COL.gold, 34, 0.4);
    if (S.multi) {
      var jp = Math.round(S.jackpot); g.addScore(jp);
      S.jackpots++; S.bestJack = Math.max(S.bestJack, jp);
      banner('JACKPOT!', '+' + fmt(jp), COL.gold, 2);
      snd.jackpot(); g.fx.flash(COL.gold, 0.25); g.fx.shake(6, 0.3);
      g.fx.burst(SAUCER.x, SAUCER.y, COL.gold, 40, 360, 3.4, 0.9);
      S.jackpot = S.jackBase;
      S.holeT = 0.7; S.holeAct = 'kick';
    } else if (S.lockLit) {
      S.lockLit = false;
      banner('MULTIBALL', S.bonus > 0 ? 'Your bonus is in the jackpot: cash it at the hole' : 'Double score · shoot the hole for the jackpot', COL.gold, 2.6, true);
      snd.multi(); g.fx.flash(COL.gold, 0.2);
      S.holeT = 1.5; S.holeAct = 'multi';
      if (S.order[S.mi] === 'lock') addProg(g, 1);
    } else {
      pts(g, 750); S.bonus += 500;
      g.fx.text(SAUCER.x + 10, SAUCER.y - 22, '+750', COL.gold, 12);
      S.holeT = 0.8; S.holeAct = 'kick';
    }
  }
  function kickHole(g) {
    var b = S.holeBall; S.holeBall = null;
    if (!b) return;
    b.held = null; b.noHole = S.time + 0.6;
    b.x = SAUCER.x + 8; b.y = SAUCER.y + 2;
    var j = (g.rng() - 0.5) * 60;
    b.vx = 330 + j; b.vy = 60 + j * 0.5;
    snd.kick(); g.fx.spray(SAUCER.x, SAUCER.y, COL.gold, 10, 0.1, 0.8, 240);
  }
  function startMulti(g) {
    var extra = S.sector >= 2 ? 2 : 1;
    /* the bet: the bonus banked on this ball moves into the jackpot, and is
       lost with it if multiball ends before the jackpot is cashed in */
    S.multi = true; S.jackBase = 10000 * S.sector; S.stake = S.bonus * S.bonusMult;
    S.jackpot = S.jackBase + S.stake; S.bonus = 0;
    S.saveT = Math.max(S.saveT, 6);
    S.autoQueue += extra; S.autoT = 0.15;
    S.maxBalls = Math.max(S.maxBalls, 1 + extra);
  }
  function endMulti(g) {
    S.multi = false;
    if (S.jackpot > S.jackBase + 1) { TA.sfx('miss'); banner('JACKPOT LOST', fmt(S.jackpot) + ' was waiting at the hole', COL.red, 2); S.lost += S.jackpot; }
    else banner('MULTIBALL OVER', '', COL.gold, 1.2);
    S.jackpot = 0;
  }

  /* ---------- drains and balls ---------- */
  function processDrains(g) {
    for (var i = S.balls.length - 1; i >= 0; i--) {
      var b = S.balls[i];
      if (!b.gone) continue;
      S.balls.splice(i, 1);
      onDrain(g, b);
    }
  }
  function onDrain(g, b) {
    var live = S.balls.length + S.autoQueue;
    if (S.saveT > 0) {
      S.autoQueue++; if (S.autoT < 0) S.autoT = 0.7;
      banner('BALL SAVED', '', COL.green, 1.2);
      snd.save(); g.fx.ring(186, H - 30, COL.green, 60, 0.5);
      return;
    }
    if (live >= 1) {
      snd.drain(); g.fx.flash(COL.red, 0.08);
      if (S.multi && live === 1) endMulti(g);
      return;
    }
    if (S.multi) endMulti(g);
    /* the ball is lost: count the bonus, then serve the next ball */
    snd.drain(); g.fx.flash(COL.red, 0.18); g.fx.shake(5, 0.3); g.buzz(60);
    S.phase = 'bonus'; S.bonusT = 0;
    S.bonusShow = { base: S.bonus, mult: S.bonusMult, total: S.bonus * S.bonusMult };
    g.addScore(S.bonusShow.total);
    if (S.bonusShow.total > 0) [0, 1, 2, 3].forEach(function (q) { TA.tone({ f: TA.note(q * 2, 523), d: 0.08, type: 'square', v: 0.08, at: 0.35 + q * 0.12 }); });
    S.bonus = 0; S.bonusMult = 1; S.skillLive = false;
  }
  function endBonus(g) {
    S.ballsLeft--; g.stat('balls', Math.max(0, S.ballsLeft));
    if (S.ballsLeft <= 0) { gameOver(g); return; }
    S.ballNo++;
    serve(g);
    banner('BALL ' + S.ballNo, S.ballsLeft === 1 ? 'Last ball' : S.ballsLeft + ' balls left', '#dfe6ff', 1.4);
  }
  function gameOver(g) {
    S.phase = 'over';
    var d = mdef(), msg;
    if (S.gateWins > 0) msg = S.gateWins > 1 ? 'You opened the Nova Gate ' + S.gateWins + ' times.' : 'You opened the Nova Gate. Sector ' + S.sector + ' was next.';
    else msg = 'You reached mission ' + (S.mi + 1) + ' of 6: ' + d.name.toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }) + ' (' + S.prog + '/' + S.need + ').';
    g.over({ title: S.gateWins ? 'Gate opened' : 'Game Over', message: msg, stats: [['Sector', S.sector], ['Missions', S.missionsDone], ['Jackpots', S.jackpots]] });
  }

  /* ---------- update ---------- */
  function flipInput(g) {
    var K = g.keys;
    S.keyL = !!(K.KeyZ || K.ArrowLeft || K.ShiftLeft || K.KeyA);
    S.keyR = !!(K.KeyM || K.ArrowRight || K.ShiftRight || K.KeyL || K.Slash || K.KeyD);
    if (S.pull && /^key/.test(S.pullBy) && !K[S.pullBy.slice(3)]) launch(g, S.power);
    if (S.pull) { S.keyL = S.keyR = false; }
    var L = S.keyL, Rr = S.keyR, k;
    for (k in S.touches) { if (S.touches[k] === 'L') L = true; else if (S.touches[k] === 'R') Rr = true; }
    setFlip(g, 0, L); setFlip(g, 1, Rr);
  }
  function setFlip(g, i, on) {
    var f = S.fl[i];
    if (on && !f.up) {
      f.up = true; f.glow = 1; snd.flip(); S.flipsUsed++;
      if (S.laneFlash <= 0 && S.lanes.filter(Boolean).length < 3) {
        var l = S.lanes;
        S.lanes = i === 0 ? [l[1], l[2], l[0]] : [l[2], l[0], l[1]];
      }
    } else if (!on && f.up) f.up = false;
  }
  function update(g, dt, rawDt) {
    G = g; clock += rawDt; S.t += rawDt; S.gameT += dt;
    /* each new sector runs the whole table a little faster */
    var speed = Math.min(1.4, 1 + 0.08 * (S.sector - 1));
    if (S.slowT > 0) S.slowT -= rawDt;
    g.timeScale = (S.slowT > 0 ? 0.4 : 1) * speed;
    flipInput(g);
    /* timers (real time) */
    for (var i = S.banners.length - 1; i >= 0; i--) { S.banners[i].t += rawDt; if (S.banners[i].t > S.banners[i].dur) S.banners.splice(i, 1); }
    if (S.call) {
      if (S.call.dur > 50) { S.call.t = Math.min(1, S.call.t + rawDt); if (S.launchedOnce) S.call.dur = S.call.t + 2.6; }
      else { S.call.t += rawDt; if (S.call.t > S.call.dur) S.call = null; }
    }
    S.fl[0].glow = Math.max(0, S.fl[0].glow - dt * 4); S.fl[1].glow = Math.max(0, S.fl[1].glow - dt * 4);
    for (i = 0; i < 3; i++) S.bump[i] = Math.max(0, S.bump[i] - dt * 5);
    SLINGS[0].flash = Math.max(0, SLINGS[0].flash - dt * 5); SLINGS[1].flash = Math.max(0, SLINGS[1].flash - dt * 5);
    for (i = 0; i < TGT_N; i++) { var t = S.tg[i]; t.flash = Math.max(0, t.flash - dt * 2); if (!t.up) t.drop = Math.min(1, t.drop + dt * 6); }
    if (S.tgResetT > 0) { S.tgResetT -= dt; if (S.tgResetT <= 0) raiseTargets(g, false); }
    if (S.laneFlash > 0) { S.laneFlash -= dt; if (S.laneFlash <= 0) S.lanes = [false, false, false]; }
    if (S.saveT > 0 && S.phase === 'play') S.saveT = Math.max(0, S.saveT - dt);
    if (S.skillT > 0) S.skillT -= dt;
    if (S.pull) {
      var p0 = S.power; S.power = Math.min(1, S.power + rawDt / 0.9);
      if (Math.floor(S.power * 8) !== Math.floor(p0 * 8)) snd.plunge(S.power);
    }
    /* saucer hold */
    if (S.holeBall) {
      S.holeT -= dt;
      if (S.holeT <= 0) { var act = S.holeAct; kickHole(g); if (act === 'multi') startMulti(g); }
    }
    /* auto plunger (saved balls and multiball) */
    if (S.autoT >= 0) {
      S.autoT -= dt;
      if (S.autoT < 0) {
        if (!plungerBall()) { var nb = newBall(PLUNGE.x, PLUNGE.y); nb.held = 'plunger'; S.balls.push(nb); }
        if (S.autoQueue > 0) S.autoQueue--;
        S.autoT = -1;
        launch(g, 0.82 + g.rng() * 0.12, true);
        if (S.autoQueue > 0) S.autoT = 0.6;
      }
    }
    /* keeper */
    var k = S.keeper;
    if (k) {
      k.born = Math.min(1, k.born + dt * 1.5); k.flash = Math.max(0, k.flash - dt * 4); k.inv -= dt; k.hurt = Math.max(0, k.hurt - dt * 3);
      if (!k.alive) { k.deadT += dt; }
    }
    if (S.bolt) S.bolt.t += rawDt;
    if (S.pendT >= 0) { S.pendT -= rawDt; if (S.pendT < 0) nextSector(g); }
    /* physics in fixed substeps */
    var n = Math.max(1, Math.min(40, Math.ceil(dt / SUB - 1e-6))), h = dt / n;
    for (i = 0; i < n; i++) physStep(S, h);
    processDrains(g);
    /* spinner turns: each half turn scores */
    var sp = S.spinner;
    if (sp.w > 0.05) {
      sp.a += sp.w * TAU * dt; sp.w *= Math.exp(-1.5 * dt);
      var half = Math.floor(sp.a / Math.PI);
      while (sp.half < half) {
        sp.half++;
        pts(g, 25); S.bonus += 100; if (S.multi) S.jackpot += 60;
        if (S.t - S.spinSnd > 0.03) { S.spinSnd = S.t; snd.spin(sp.half); }
        if (S.order[S.mi] === 'spinner') addProg(g, 1, null);
      }
    } else sp.w = 0;
    /* balls: trails, plunger lane rest, stuck guard */
    for (i = 0; i < S.balls.length; i++) {
      var b = S.balls[i];
      if (b.held) { b.trail.length = 0; continue; }
      b.trail.push(b.x, b.y); if (b.trail.length > 16) b.trail.splice(0, 2);
      var v = Math.hypot(b.vx, b.vy);
      if (b.x > 362 && b.y > 596 && v < 30) {
        b.held = 'plunger'; b.x = PLUNGE.x; b.y = PLUNGE.y; b.vx = b.vy = 0;
        if (freeBalls() === 0 && S.autoT < 0 && S.autoQueue === 0) S.phase = 'serve';
        else { S.autoQueue++; if (S.autoT < 0) S.autoT = 0.5; }
        continue;
      }
      if (v < 14 && (b.y < 545 || !(S.fl[0].up || S.fl[1].up))) { b.slowT += dt; if (b.slowT > 2) { b.slowT = 0; b.vy = -320; b.vx = (g.rng() - 0.5) * 300; S.nudges++; g.fx.text(b.x, b.y - 20, 'NUDGE', '#dfe6ff', 12); TA.sfx('whoosh'); } }
      else b.slowT = 0;
    }
    if (S.phase === 'bonus') { S.bonusT += rawDt; if (S.bonusT > 1.9) endBonus(g); }
    if (S.phase === 'play' && S.balls.length === 0 && S.autoQueue === 0 && S.autoT < 0 && !S.holeBall) {
      /* safety net: nothing on the table and nothing coming */
      onDrain(g, null);
    }
    S.hintT += dt;
  }

  /* ---------- drawing ---------- */
  var STATIC = null;
  function tablePath(x) {
    x.beginPath(); x.moveTo(10, 500); x.lineTo(10, 200); x.arc(201, 200, 191, Math.PI, TAU); x.lineTo(392, 660); x.lineTo(10, 660); x.closePath();
  }
  function neon(x, path, color, w) {
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = hexA(color, 0.12); x.lineWidth = w + 10; path(); x.stroke();
    x.strokeStyle = hexA(color, 0.3); x.lineWidth = w + 4; path(); x.stroke();
    x.strokeStyle = color; x.lineWidth = w; path(); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = Math.max(1, w * 0.35); path(); x.stroke();
  }
  function buildStatic() {
    var c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    var x = c.getContext('2d'); x.scale(2, 2);
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#05060c'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    /* playfield */
    x.save(); tablePath(x); x.clip();
    gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#141a33'); gr.addColorStop(0.55, '#111522'); gr.addColorStop(1, '#0a0c17');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    [[120, 170, 190, COL.violet, 0.22], [300, 420, 200, COL.blue, 0.16], [186, 560, 150, COL.pink, 0.12], [60, 330, 120, COL.pink, 0.1]].forEach(function (n) {
      var r = x.createRadialGradient(n[0], n[1], 0, n[0], n[1], n[2]);
      r.addColorStop(0, hexA(n[3], n[4])); r.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = r; x.fillRect(0, 0, W, H);
    });
    var rng = TA.rng(4242);
    for (var i = 0; i < 110; i++) {
      x.globalAlpha = 0.25 + rng() * 0.5; x.fillStyle = rng() < 0.2 ? COL.cyan : '#ffffff';
      x.beginPath(); x.arc(rng() * W, rng() * H, rng() * 1.2 + 0.3, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
    /* a faint grid that runs down toward the flippers */
    x.strokeStyle = 'rgba(77,141,255,0.07)'; x.lineWidth = 1;
    for (i = 0; i < 9; i++) { x.beginPath(); x.moveTo(186 + (i - 4) * 18, 330); x.lineTo(186 + (i - 4) * 70, 660); x.stroke(); }
    for (i = 0; i < 7; i++) { var yy = 340 + Math.pow(i / 6, 1.6) * 300; x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
    /* the gate rings behind the Gatekeeper */
    x.strokeStyle = 'rgba(244,114,182,0.12)'; x.lineWidth = 2;
    x.beginPath(); x.arc(186, KEEP_Y, 54, 0, TAU); x.stroke();
    x.beginPath(); x.arc(186, KEEP_Y, 74, 0, TAU); x.stroke();
    /* table logo */
    x.save(); x.globalAlpha = 0.16; x.font = '900 34px system-ui, -apple-system, "Segoe UI", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = COL.violet; x.fillText('NOVA GATE', 186, 350); x.restore();
    /* drain glow */
    var dg = x.createRadialGradient(186, 676, 0, 186, 676, 110); dg.addColorStop(0, 'rgba(255,93,122,0.28)'); dg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = dg; x.fillRect(0, 540, W, 120);
    /* plunger lane */
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(362, 240, 30, 420);
    for (i = 0; i < 12; i++) { x.fillStyle = 'rgba(53,217,242,' + (0.05 + i * 0.012) + ')'; x.fillRect(372, 300 + i * 26, 10, 3); }
    /* lane guides under the rollovers */
    for (i = 0; i < 3; i++) { x.strokeStyle = 'rgba(53,217,242,0.16)'; x.lineWidth = 2; x.strokeRect(LANE_X[i] - 13, 78, 26, 26); }
    /* spinner lane floor */
    x.fillStyle = 'rgba(163,230,53,0.05)'; x.fillRect(325, 250, 34, 124);
    /* bottom fill below the funnels (outside the playfield) */
    x.fillStyle = '#06070d';
    x.beginPath(); x.moveTo(10, 500); x.lineTo(FUN[0], FUN[1]); x.lineTo(LP.x, LP.y); x.lineTo(LP.x - 4, 660); x.lineTo(0, 660); x.lineTo(0, 500); x.fill();
    x.beginPath(); x.moveTo(362, 500); x.lineTo(372 - FUN[0], FUN[1]); x.lineTo(RP.x, RP.y); x.lineTo(RP.x + 4, 660); x.lineTo(362, 660); x.fill();
    x.restore();
    /* walls */
    neon(x, function () { x.beginPath(); x.moveTo(10, 500); x.lineTo(10, 200); x.arc(201, 200, 191, Math.PI, TAU); x.lineTo(392, 660); }, COL.violet, 3);
    neon(x, function () { x.beginPath(); x.moveTo(362, 248); x.lineTo(362, 660); }, COL.violet, 3);
    neon(x, function () { x.beginPath(); x.moveTo(10, 500); x.lineTo(FUN[0], FUN[1]); x.moveTo(362, 500); x.lineTo(372 - FUN[0], FUN[1]); }, COL.blue, 3);
    neon(x, function () { x.beginPath(); x.moveTo(322, 254); x.lineTo(322, 372); }, COL.green, 3);
    [108, 158, 208, 258].forEach(function (px) { neon(x, function () { x.beginPath(); x.moveTo(px, 74); x.lineTo(px, 104); }, COL.cyan, 4); });
    SLINGS.forEach(function (sl) {
      x.fillStyle = 'rgba(77,141,255,0.16)';
      x.beginPath(); x.moveTo(sl.a[0], sl.a[1]); x.lineTo(sl.b[0], sl.b[1]); x.lineTo(sl.c[0], sl.c[1]); x.closePath(); x.fill();
      neon(x, function () { x.beginPath(); x.moveTo(sl.a[0], sl.a[1]); x.lineTo(sl.b[0], sl.b[1]); x.lineTo(sl.c[0], sl.c[1]); }, COL.blue, 2.5);
    });
    /* plunger floor */
    neon(x, function () { x.beginPath(); x.moveTo(362, 640); x.lineTo(392, 640); }, COL.cyan, 2);
    STATIC = c;
  }

  function draw(g, ctx) {
    if (!STATIC) buildStatic();
    ctx.drawImage(STATIC, 0, 0, W, H);
    if (!S) return;
    var tt = clock, id = S.order[S.mi], d = MDEF[id], i;
    /* twinkles and the turning gate rings */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < 10; i++) {
      var sx = (i * 97 + 40) % 340 + 20, sy = (i * 151 + 60) % 560 + 40, a = 0.5 + 0.5 * Math.sin(tt * (1 + i * 0.3) + i);
      glow(ctx, sx, sy, 6, COL.cyan, a * 0.5);
    }
    var gateOn = id === 'gate' && S.keeper;
    ctx.strokeStyle = hexA(COL.pink, gateOn ? 0.45 : 0.14); ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]); ctx.lineDashOffset = -tt * 20;
    ctx.beginPath(); ctx.arc(186, KEEP_Y, 64, 0, TAU); ctx.stroke();
    ctx.lineDashOffset = tt * 30; ctx.strokeStyle = hexA(COL.violet, gateOn ? 0.5 : 0.12);
    ctx.beginPath(); ctx.arc(186, KEEP_Y, 84, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawInserts(ctx, d, id);
    drawLanes(ctx);
    drawTargets(ctx);
    drawSpinner(ctx);
    drawSaucer(ctx);
    drawBumpers(ctx);
    drawSlings(ctx);
    drawGate(ctx);
    /* while the kit's coach tip sits here, the big mission card says the same */
    if (!(G && G.coachUp)) drawPanel(ctx, d, id);
    if (S.keeper) drawKeeper(ctx, S.keeper);
    if (S.bolt && S.bolt.t < 0.4) {
      var bt = S.bolt, ba = 1 - bt.t / 0.4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ba;
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(186, 26);
      for (var q = 1; q <= 6; q++) { var u = q / 6; ctx.lineTo(186 + (bt.x - 186) * u + (q < 6 ? Math.sin(q * 7.1 + bt.t * 40) * 8 : 0), 26 + (bt.y - 26) * u); }
      ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    }
    drawPlunger(ctx);
    drawFlippers(ctx);
    drawBalls(ctx);
    drawCorners(ctx);
  }

  function arrow(ctx, x, y, ang, color, on) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath();
    ctx.fillStyle = on ? color : hexA(color, 0.16); ctx.fill();
    ctx.restore();
    if (on) glow(ctx, x, y, 18, color, 0.6);
  }
  function drawInserts(ctx, d, id) {
    var blink = Math.sin(clock * 8) > -0.2;
    arrow(ctx, 186, 196, -Math.PI / 2, COL.cyan, id === 'lanes' && blink);
    arrow(ctx, 342, 392, -Math.PI / 2, COL.green, id === 'spinner' && blink);
    if (S.tg[0].shown) arrow(ctx, 50, 345, Math.PI, COL.pink, id === 'targets' && blink);
    if (S.saucerOpen) arrow(ctx, 80, 262, Math.PI * 1.2, COL.gold, (S.lockLit || S.multi) && blink);
    arrow(ctx, 186, 310, -Math.PI / 2, COL.violet, id === 'bumpers' && blink);
  }
  function drawLanes(ctx) {
    for (var i = 0; i < 3; i++) {
      var x = LANE_X[i], on = S.lanes[i], fl = S.laneFlash > 0 && Math.sin(clock * 30) > 0;
      var lit = on || fl, skill = S.phase === 'serve' && i === S.skillLane;
      ctx.fillStyle = lit ? COL.cyan : 'rgba(53,217,242,0.14)';
      ctx.beginPath(); ctx.arc(x, 118, 5, 0, TAU); ctx.fill();
      if (lit) glow(ctx, x, 118, 16, COL.cyan, 0.8);
      ctx.strokeStyle = lit ? COL.cyan : 'rgba(53,217,242,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 6, 92); ctx.lineTo(x, 99); ctx.lineTo(x + 6, 92); ctx.stroke();
      if (skill) {
        var a = 0.5 + 0.5 * Math.sin(clock * 9);
        glow(ctx, x, 96, 26, COL.gold, a);
        TA.text(ctx, 'SKILL', x, 64, 9, COL.gold, 'center', '900');
      }
    }
  }
  function drawTargets(ctx) {
    for (var i = 0; i < TGT_N; i++) {
      var t = S.tg[i], y = TGT_Y0 + i * TGT_GAP;
      ctx.fillStyle = 'rgba(244,114,182,0.12)'; ctx.fillRect(11, y, 4, TGT_H);
      if (!t.shown) continue;
      if (t.up) {
        ctx.fillStyle = COL.pink; TA.rrect(ctx, 11, y + 1, 10, TGT_H - 2, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(18, y + 4, 2, TGT_H - 8);
        glow(ctx, 18, y + TGT_H / 2, 16, COL.pink, 0.35 + t.flash * 0.6);
      } else {
        var dd = t.drop;
        ctx.globalAlpha = 1 - dd * 0.7;
        ctx.fillStyle = hexA(COL.pink, 0.5); TA.rrect(ctx, 11, y + 1, 10 - dd * 6, TGT_H - 2, 3); ctx.fill();
        ctx.globalAlpha = 1;
        if (t.flash > 0) glow(ctx, 18, y + TGT_H / 2, 22, COL.white, t.flash * 0.7);
      }
    }
  }
  function drawSpinner(ctx) {
    var sp = S.spinner, c = Math.cos(sp.a), on = sp.w > 0.3;
    ctx.save(); ctx.translate(342, SPIN.y);
    ctx.strokeStyle = 'rgba(163,230,53,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke();
    ctx.scale(1, Math.abs(c) * 0.9 + 0.1);
    ctx.fillStyle = c > 0 ? COL.green : '#5c8a1f';
    TA.rrect(ctx, -16, -7, 32, 14, 3); ctx.fill();
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fillRect(-10, -2, 20, 4);
    ctx.restore();
    if (on) glow(ctx, 342, SPIN.y, 26, COL.green, Math.min(0.9, sp.w / 8));
  }
  function drawSaucer(ctx) {
    var x = SAUCER.x, y = SAUCER.y;
    if (!S.saucerOpen) {
      ctx.fillStyle = '#1a1f38'; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.25)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,209,102,0.2)'; ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.stroke();
      return;
    }
    var lit = S.lockLit || S.multi, pul = 0.5 + 0.5 * Math.sin(clock * 7);
    if (lit) glow(ctx, x, y, 34, COL.gold, 0.4 + pul * 0.5);
    ctx.fillStyle = '#020308'; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
    ctx.strokeStyle = lit ? COL.gold : 'rgba(255,209,102,0.45)'; ctx.lineWidth = 3; ctx.stroke();
    var label = S.multi ? 'JACKPOT' : S.lockLit ? 'LOCK' : 'HOLE';
    TA.text(ctx, label, x + 4, y - 24, 9, lit ? COL.gold : 'rgba(255,209,102,0.55)', 'center', '900');
  }
  function drawBumpers(ctx) {
    var cols = [COL.cyan, COL.pink, COL.violet], id = S.order[S.mi];
    for (var i = 0; i < 3; i++) {
      var b = BUMP[i], f = S.bump[i], c = cols[i], r = BUMP_R + f * 3;
      glow(ctx, b.x, b.y, 40 + f * 20, c, 0.35 + f * 0.6 + (id === 'bumpers' ? 0.15 : 0));
      ctx.fillStyle = '#0d1022'; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = hexA(c, 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, r - 6, 0, TAU); ctx.stroke();
      ctx.fillStyle = f > 0.1 ? '#ffffff' : c;
      ctx.beginPath();
      for (var k = 0; k < 10; k++) { var a = k / 10 * TAU + clock * 0.8 * (i % 2 ? -1 : 1), rr = k % 2 ? 4 : 9; if (k) ctx.lineTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr); else ctx.moveTo(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }
  }
  function drawSlings(ctx) {
    for (var i = 0; i < 2; i++) {
      var sl = SLINGS[i], f = sl.flash;
      if (f <= 0) continue;
      ctx.save(); ctx.globalAlpha = f;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      var mx = (sl.a[0] + sl.c[0]) / 2, my = (sl.a[1] + sl.c[1]) / 2, ox = (i ? -1 : 1) * 5 * f, oy = -2 * f;
      ctx.beginPath(); ctx.moveTo(sl.a[0], sl.a[1]); ctx.lineTo(mx + ox, my + oy); ctx.lineTo(sl.c[0], sl.c[1]); ctx.stroke();
      ctx.restore();
      glow(ctx, mx, my, 40, COL.blue, f * 0.8);
    }
  }
  function drawGate(ctx) {
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(392, 226); ctx.lineTo(364, 247); ctx.stroke();
  }
  function drawPanel(ctx, d, id) {
    var x = 106, y = 418, w = 160, h = 62;
    ctx.fillStyle = 'rgba(8,10,20,0.72)'; TA.rrect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = hexA(d.color, 0.55); ctx.lineWidth = 1.5; ctx.stroke();
    if (S.pendT >= 0) {
      TA.text(ctx, 'SECTOR ' + (S.sector + 1), x + w / 2, y + 22, 15, COL.gold);
      TA.text(ctx, 'loading the next table...', x + w / 2, y + 42, 10, '#c9d6ff', 'center', '600');
      return;
    }
    TA.text(ctx, (S.sector > 1 ? 'S' + S.sector + ' · ' : '') + 'MISSION ' + (S.mi + 1) + '/6', x + w / 2, y + 11, 9, '#9aa3c7', 'center', '800');
    TA.text(ctx, d.name, x + w / 2, y + 27, 14, d.color);
    var need = S.need, p = S.prog;
    if (need <= 12) {
      var gap = Math.min(13, (w - 24) / need), x0 = x + w / 2 - gap * (need - 1) / 2;
      for (var i = 0; i < need; i++) {
        var on = i < p;
        ctx.fillStyle = on ? d.color : 'rgba(255,255,255,0.14)';
        ctx.beginPath(); ctx.arc(x0 + i * gap, y + 46, on ? 4.2 : 3.4, 0, TAU); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; TA.rrect(ctx, x + 16, y + 41, w - 32, 9, 4); ctx.fill();
      ctx.fillStyle = d.color; TA.rrect(ctx, x + 16, y + 41, Math.max(6, (w - 32) * p / need), 9, 4); ctx.fill();
      TA.text(ctx, p + '/' + need, x + w / 2, y + 46, 8, '#0a0c17', 'center', '900');
    }
    if (S.multi) {
      ctx.fillStyle = 'rgba(30,22,8,0.85)'; TA.rrect(ctx, x + 6, y + h + 4, w - 12, 20, 8); ctx.fill();
      TA.text(ctx, 'JACKPOT ' + fmt(S.jackpot) + ' · hole', x + w / 2, y + h + 14, 10, COL.gold, 'center', '800');
    } else if (S.lockLit && id !== 'lock') {
      TA.text(ctx, 'Hole lit: multiball bets your bonus', x + w / 2, y + h + 12, 9.5, hexA(COL.gold, 0.8 + 0.2 * Math.sin(clock * 6)), 'center', '700');
    }
  }
  function drawKeeper(ctx, k) {
    if (!k.alive) {
      if (k.deadT < 1.2) { var a = 1 - k.deadT / 1.2; glow(ctx, k.x, k.y, 90 * (1 + k.deadT), COL.gold, a); }
      return;
    }
    var s = TA.ease(k.born), x = k.x, y = k.y, r = k.r * s;
    glow(ctx, x, y, 60 * s, COL.pink, 0.5 + k.flash * 0.5);
    ctx.save(); ctx.translate(x, y);
    /* spiked crown */
    ctx.fillStyle = k.flash > 0.2 ? '#ffffff' : '#2a0f2a';
    ctx.beginPath();
    for (var i = 0; i < 16; i++) { var an = i / 16 * TAU + clock * 0.6, rr = (i % 2 ? r * 0.92 : r * 1.32) + (i % 2 ? 0 : Math.sin(clock * 5 + i) * 2); if (i) ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); else ctx.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.5; ctx.stroke();
    /* eye, looking at the nearest ball */
    var bx = 0, by = 1, best = 1e9;
    for (i = 0; i < S.balls.length; i++) { var bb = S.balls[i], dd = Math.hypot(bb.x - x, bb.y - y); if (dd < best) { best = dd; bx = (bb.x - x) / (dd || 1); by = (bb.y - y) / (dd || 1); } }
    ctx.fillStyle = '#f9e8ff'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * (k.hurt > 0 ? 0.2 : 0.5), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.violet; ctx.beginPath(); ctx.arc(bx * r * 0.22, by * r * 0.18, r * 0.28, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0a0612'; ctx.beginPath(); ctx.arc(bx * r * 0.26, by * r * 0.2, r * 0.13, 0, TAU); ctx.fill();
    ctx.restore();
    /* hp pips */
    for (i = 0; i < k.max; i++) {
      var px = x - (k.max - 1) * 5 + i * 10;
      ctx.fillStyle = i < k.hp ? COL.pink : 'rgba(255,255,255,0.15)';
      ctx.fillRect(px - 3.5, y - k.r - 20, 7, 5);
    }
    if (k.shield) for (i = 0; i < 2; i++) {
      var sp = shieldPos(k, i);
      glow(ctx, sp[0], sp[1], 18, COL.blue, 0.7);
      ctx.fillStyle = '#0d1630'; ctx.beginPath(); ctx.arc(sp[0], sp[1], 8, 0, TAU); ctx.fill();
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
  function drawPlunger(ctx) {
    var pb = plungerBall(), pull = S.pull ? S.power : 0, top = 640 + pull * 16;
    ctx.fillStyle = '#2a3156'; ctx.fillRect(370, top, 14, 660 - top);
    ctx.fillStyle = COL.cyan; ctx.fillRect(366, top - 3, 22, 5);
    ctx.strokeStyle = 'rgba(53,217,242,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (var i = 0; i <= 6; i++) { var yy = top + 4 + i * (660 - top - 4) / 6; ctx.lineTo(i % 2 ? 383 : 371, yy); }
    ctx.stroke();
    if (pb && S.phase === 'serve') {
      /* power meter in the lane */
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, 372, 520, 10, 84, 5); ctx.fill();
      /* gold mark: the power that drops the ball into the lit skill lane */
      var my = 604 - 84 * SKILL_P[S.skillLane];
      ctx.fillStyle = COL.gold; ctx.fillRect(366, my - 1.5, 22, 3);
      var ph = 84 * pull, gr = ctx.createLinearGradient(0, 604, 0, 520);
      gr.addColorStop(0, COL.green); gr.addColorStop(0.6, COL.gold); gr.addColorStop(1, COL.pink);
      ctx.fillStyle = gr; TA.rrect(ctx, 372, 604 - ph, 10, Math.max(4, ph), 5); ctx.fill();
      if (!S.pull) glow(ctx, PLUNGE.x, PLUNGE.y, 22, COL.cyan, 0.4 + 0.3 * Math.sin(clock * 6));
    }
  }
  function flipperShape(ctx, f) {
    var dir = flipDir(f), nx = -dir[1], ny = dir[0];
    var tx = f.px + dir[0] * FLEN, ty = f.py + dir[1] * FLEN;
    var a0 = Math.atan2(dir[1], dir[0]);
    ctx.beginPath();
    ctx.arc(f.px, f.py, FR0, a0 + Math.PI / 2, a0 - Math.PI / 2);
    ctx.lineTo(tx + nx * -FR1, ty + ny * -FR1);
    ctx.arc(tx, ty, FR1, a0 - Math.PI / 2, a0 + Math.PI / 2);
    ctx.closePath();
  }
  function drawFlippers(ctx) {
    for (var i = 0; i < 2; i++) {
      var f = S.fl[i], dir = flipDir(f);
      glow(ctx, f.px + dir[0] * 32, f.py + dir[1] * 32, 46, COL.pink, 0.3 + f.glow * 0.6);
      flipperShape(ctx, f);
      var gr = ctx.createLinearGradient(f.px, f.py - 10, f.px, f.py + 12);
      gr.addColorStop(0, '#ffd3ea'); gr.addColorStop(1, '#c0307c');
      ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = f.up ? '#ffffff' : COL.pink; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#0d1022'; ctx.beginPath(); ctx.arc(f.px, f.py, 4, 0, TAU); ctx.fill();
    }
  }
  function drawBalls(ctx) {
    for (var i = 0; i < S.balls.length; i++) {
      var b = S.balls[i], x = b.x, y = b.y;
      if (b.held === 'plunger' && S.pull) y += S.power * 16;
      if (b.held === 'saucer') { var s = 0.75 + 0.1 * Math.sin(clock * 20); drawBall(ctx, x, y, R * s); continue; }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var k = 0; k < b.trail.length; k += 2) {
        var a = k / b.trail.length;
        ctx.globalAlpha = a * 0.35; ctx.fillStyle = S.multi ? COL.gold : COL.cyan;
        ctx.beginPath(); ctx.arc(b.trail[k], b.trail[k + 1], R * (0.4 + a * 0.5), 0, TAU); ctx.fill();
      }
      ctx.restore();
      drawBall(ctx, x, y, R);
    }
  }
  function drawBall(ctx, x, y, r) {
    glow(ctx, x, y, r * 3, S.multi ? COL.gold : COL.cyan, 0.45);
    var gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#c9d3ea'); gr.addColorStop(1, '#5b6487');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function drawCorners(ctx) {
    /* balls left, top left corner outside the arch */
    TA.text(ctx, 'BALLS', 30, 16, 9, '#7a84ad', 'center', '800');
    for (var i = 0; i < Math.min(5, S.ballsLeft); i++) {
      var x = 14 + i * 12, y = 31;
      ctx.fillStyle = i === 0 && S.phase !== 'serve' ? COL.cyan : '#c9d3ea';
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fill();
    }
    TA.text(ctx, 'BONUS', 372, 16, 9, '#7a84ad', 'center', '800');
    TA.text(ctx, 'x' + S.bonusMult, 372, 32, 15, S.bonusMult > 1 ? COL.cyan : '#c9d3ea');
    if (S.multi) TA.text(ctx, '2X', 372, 52, 13, COL.gold);
    /* ball saver light between the flippers */
    if (S.saveT > 0 && S.phase === 'play') {
      var on = S.saveT > 3 || Math.sin(clock * 16) > 0;
      ctx.fillStyle = on ? 'rgba(163,230,53,0.9)' : 'rgba(163,230,53,0.2)';
      TA.rrect(ctx, 160, 638, 52, 15, 7); ctx.fill();
      TA.text(ctx, 'SAVE', 186, 646, 9.5, '#0a1204', 'center', '900');
      if (on) glow(ctx, 186, 646, 30, COL.green, 0.4);
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var i;
    /* callout */
    var c = S.call;
    if (c) {
      var a = C(c.t * 5, 0, 1) * C((c.dur - c.t) / 0.4, 0, 1);
      if (c.dur > 50) a = C(c.t * 5, 0, 1) || 1;
      ctx.globalAlpha = a;
      if (c.follow && S.keeper && S.keeper.alive) { c.x = S.keeper.x; c.y = S.keeper.y; }
      var px = 40, py = 300, pw = 292, ph = 70;
      ctx.strokeStyle = hexA(c.color, 0.6); ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
      var ty = c.y < py ? py : py + ph;
      ctx.beginPath(); ctx.moveTo(C(c.x, px + 10, px + pw - 10), ty); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(8,10,20,0.86)'; TA.rrect(ctx, px, py, pw, ph, 12); ctx.fill();
      ctx.strokeStyle = hexA(c.color, 0.8); ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, c.sub, px + pw / 2, py + 12, 9.5, '#9aa3c7', 'center', '800');
      TA.text(ctx, c.title, px + pw / 2, py + 28, 15, c.color);
      wrap(ctx, c.text, px + pw / 2, py + 45, pw - 24, 12.5, 11, '#dfe6ff');
      ctx.strokeStyle = c.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, 24 + Math.sin(clock * 8) * 4, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* banners */
    var yb = 236;
    for (i = 0; i < S.banners.length; i++) {
      var bn = S.banners[i];
      if (bn.t < 0) continue;
      var al = C(bn.t / 0.15, 0, 1) * C((bn.dur - bn.t) / 0.35, 0, 1), sc = 1 + Math.max(0, 0.15 - bn.t) * 2;
      ctx.globalAlpha = al;
      var size = Math.round((bn.big ? 30 : 22) * sc);
      ctx.font = '900 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(bn.text, 186, yb); TA.text(ctx, bn.text, 186, yb, size, bn.color, 'center', '900');
      if (bn.sub) {
        ctx.font = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.lineWidth = 4; ctx.strokeText(bn.sub, 186, yb + size * 0.5 + 12);
        TA.text(ctx, bn.sub, 186, yb + size * 0.5 + 12, 12, '#ffffff', 'center', '700');
      }
      ctx.globalAlpha = 1;
      yb += size + 30;
    }
    /* end of ball bonus */
    if (S.phase === 'bonus' && S.bonusShow) {
      var bs = S.bonusShow, ab = C(S.bonusT * 4, 0, 1) * C((1.9 - S.bonusT) / 0.3, 0, 1);
      ctx.globalAlpha = ab;
      ctx.fillStyle = 'rgba(8,10,20,0.85)'; TA.rrect(ctx, 76, 300, 220, 84, 14); ctx.fill();
      ctx.strokeStyle = hexA(COL.cyan, 0.6); ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'BALL ' + S.ballNo + ' OVER', 186, 318, 11, '#9aa3c7', 'center', '800');
      TA.text(ctx, 'BONUS ' + fmt(bs.base) + ' x' + bs.mult, 186, 340, 15, '#ffffff');
      TA.text(ctx, '+' + fmt(Math.round(bs.total * C(S.bonusT / 0.9, 0, 1))), 186, 364, 20, COL.cyan);
      ctx.globalAlpha = 1;
    }
    /* serve prompt */
    if (S.phase === 'serve' && plungerBall() && !S.pull && !(G && G.begun === false)) { /* the kit's pill says it before the first touch */
      var al2 = 0.75 + 0.25 * Math.sin(clock * 5);
      ctx.globalAlpha = al2;
      var txt = isTouch() ? 'Hold, then let go to launch' : S.input === 'mouse' ? 'Hold the mouse, let go to launch' : 'Hold Space, let go to launch';
      ctx.fillStyle = 'rgba(8,10,20,0.8)'; TA.rrect(ctx, 96, 524, 240, 26, 13); ctx.fill();
      TA.text(ctx, txt, 216, 537, 12, '#ffffff', 'center', '800');
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(336, 537); ctx.quadraticCurveTo(366, 540, 372, 600); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* flipper hint for new players */
    if (S.newbie && S.phase === 'play' && S.flipsUsed < 6 && S.hintT < 30) {
      var ah = 0.6 + 0.4 * Math.sin(clock * 6);
      ctx.globalAlpha = ah;
      var tl = isTouch() ? 'TAP LEFT' : S.input === 'mouse' ? 'CLICK LEFT' : 'Z or ←', tr = isTouch() ? 'TAP RIGHT' : S.input === 'mouse' ? 'CLICK RIGHT' : 'M or →';
      TA.text(ctx, tl, 52, 610, 12, COL.pink, 'center', '900');
      TA.text(ctx, tr, 318, 610, 12, COL.pink, 'center', '900');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'over') {
      ctx.fillStyle = 'rgba(4,5,12,0.55)'; ctx.fillRect(0, 0, W, H);
      TA.text(ctx, S.gateWins ? 'GATE OPENED' : 'GAME OVER', 186, 44, 24, S.gateWins ? COL.gold : COL.pink);
    }
    /* keep the ball visible above the callout */
    if (c) for (i = 0; i < S.balls.length; i++) if (!S.balls[i].held && S.balls[i].y > 290 && S.balls[i].y < 380) drawBall(ctx, S.balls[i].x, S.balls[i].y, R);
  }
  function wrap(ctx, str, x, y, maxW, lh, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', '600');
  }

  /* ---------- input ---------- */
  function sideOf(p) { return p.x < W / 2 - 14 ? 'L' : 'R'; }
  function startPull(by) { if (!canPull()) return false; S.pull = true; S.pullBy = by; S.power = 0; return true; }
  function release(g, by) {
    if (S && S.pull && S.pullBy === by) launch(g, S.power);
  }
  function releasePtr(id) {
    if (!S || !G) return;
    var what = S.touches[id];
    delete S.touches[id];
    if (what === 'P') release(G, 'ptr' + id);
  }
  var canvasEl = document.getElementById('game');
  if (canvasEl) {
    canvasEl.addEventListener('pointerup', function (e) { releasePtr(e.pointerId); });
    canvasEl.addEventListener('pointercancel', function (e) { releasePtr(e.pointerId); });
  }
  window.addEventListener('pointerup', function (e) { if (S && S.touches[e.pointerId] != null) releasePtr(e.pointerId); });
  window.addEventListener('blur', function () { if (S) { S.touches = {}; S.keyL = S.keyR = false; if (S.pull && G) launch(G, S.power); } });
  var LKEYS = { KeyZ: 1, ArrowLeft: 1, ShiftLeft: 1, KeyA: 1 }, RKEYS = { KeyM: 1, ArrowRight: 1, ShiftRight: 1, KeyL: 1, Slash: 1, KeyD: 1 };
  var PKEYS = { Space: 1, ArrowDown: 1, Enter: 1, ArrowUp: 1, KeyS: 1 };

  if (/[?&]debug\b/.test(location.search)) {
    window.__starPinball = {
      S: function () { return S; },
      consts: { W: W, H: H, R: R, SUB: SUB, LP: LP, RP: RP, FLEN: FLEN, FR0: FR0, FR1: FR1, REST: REST, UPA: UPA, BUMP: BUMP, SAUCER: SAUCER, SPIN: SPIN, LANE_X: LANE_X, LANE_Y: LANE_Y, TGT_Y0: TGT_Y0, TGT_GAP: TGT_GAP, KEEP_Y: KEEP_Y, PLUNGE: PLUNGE },
      walls: WALLS, tseg: TSEG,
      /* clone the table and run it forward with a flipper plan, for tests and bots */
      sim: function (opt) {
        var src = opt.state || S;
        var st = { sim: true, log: [], time: 0, cd: {}, saucerOpen: src.saucerOpen, holeBall: src.holeBall ? true : null,
          balls: src.balls.filter(function (b) { return !b.gone; }).map(function (b) { return { x: b.x, y: b.y, vx: b.vx, vy: b.vy, held: b.held, gone: false, noHole: b.noHole ? b.noHole - src.time : 0 }; }),
          fl: src.fl.map(function (f) { return { s: f.s, px: f.px, py: f.py, a: f.a, w: f.w, up: f.up }; }),
          tg: src.tg.map(function (t) { return { up: t.up }; }),
          keeper: src.keeper && src.keeper.alive ? { x: src.keeper.x, y: src.keeper.y, vx: src.keeper.vx, r: src.keeper.r, t: src.keeper.t, spd: src.keeper.spd, sa: src.keeper.sa, alive: true, shield: src.keeper.shield } : null };
        var steps = Math.round((opt.secs || 1) / SUB), plan = opt.plan || [[], []], track = opt.track;
        var minSep = 1e9;
        for (var s = 0; s < steps; s++) {
          var tnow = s * SUB;
          for (var j = 0; j < 2; j++) {
            var up = false, pl = plan[j];
            for (var q = 0; q < pl.length; q++) if (tnow >= pl[q][0] && tnow < pl[q][1]) up = true;
            st.fl[j].up = up;
          }
          physStep(st, SUB);
          if (track) track(st, s);
          var alive = 0; for (q = 0; q < st.balls.length; q++) if (!st.balls[q].gone && !st.balls[q].held) alive++;
          if (!alive && opt.stopWhenDone) break;
        }
        return st;
      },
      physStep: physStep, hitFlip: hitFlip,
      setMission: function (i) { if (S && G) startMission(G, i); },
      flipDir: flipDir
    };
  }

  TA.run({
    slug: 'star-pinball', width: W, height: H, maxScale: 1.3,
    coachAt: 0.68,
    waitAt: 0.815,
    waitForInput: true,
    waitText: 'Hold, then let go to launch the ball',
    coach: 'Phone: tap the left or right half to flip, hold anywhere and let go to launch. Keys: Z and M (or the arrows) flip, hold Space to launch.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Six missions open the Nova Gate. Beat the Gatekeeper, then the next sector gets harder.' },
      { id: 'daily', label: "Today's run", hint: 'The same mission order and skill shots for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { G = g; newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; },
    onPause: function () { if (S) { S.touches = {}; } },
    down: function (g, p, e) {
      G = g;
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (canPull()) { S.touches[e.pointerId] = 'P'; startPull('ptr' + e.pointerId); return; }
      S.touches[e.pointerId] = sideOf(p);
    },
    key: function (g, k) {
      G = g;
      if (S.input !== 'touch' || /^Key|^Arrow|^Space/.test(k)) S.input = 'keys';
      if (canPull() && (PKEYS[k] || LKEYS[k] || RKEYS[k])) { startPull('key' + k); return; }
      if (LKEYS[k]) S.keyL = true;
      if (RKEYS[k]) S.keyR = true;
    },
    keyup: function (g, k) {
      if (!S) return;
      if (S.pull && S.pullBy === 'key' + k) { launch(g, S.power); return; }
      if (LKEYS[k]) S.keyL = !!(g.keys.KeyZ || g.keys.ArrowLeft || g.keys.ShiftLeft || g.keys.KeyA);
      if (RKEYS[k]) S.keyR = !!(g.keys.KeyM || g.keys.ArrowRight || g.keys.ShiftRight || g.keys.KeyL || g.keys.Slash || g.keys.KeyD);
    }
  });
})();
