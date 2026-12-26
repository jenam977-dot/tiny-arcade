/* Topple Path — a domino chain puzzle seen from above at a slight angle.
   Fill the gaps in a line of dominoes with the few you are given, push the
   gold one, and watch the chain run all the way to ring every bell.
   Four stages of five levels: first lines, walls, steps and ramps, a rolling
   ball; level 20 is the Grand Run. Encore levels go on after it.
   Every level carries a reference layout that the same simulation the game
   plays with must pass (with tighter tolerances) before the level is used,
   and a "perfect" layout that also takes every gem.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, PI = Math.PI, DEG = PI / 180;
  var W = 400, H = 640, TOP = 58, BAND = 78, FB = H - BAND;
  var FX0 = 12, FX1 = W - 12, FY0 = TOP + 8, FY1 = FB - 8;
  var HW = 9, HT = 3.2, REACH = 36, SP = 24, MIN_D = 13, ZH = 20, DLEN = 30;
  var T_FALL = 0.34, DT = 1 / 120, DROP_K = 0.45;
  var TRD = 8, TRB = 10, TRG = 9, TRBALL = 8;
  var BALL_R = 8, BALL_V = 250, BALL_FR = 95;
  var RAMP_W = 40, WALL_T = 5;
  var FINAL = 20, FINAL_D = 10, SALT = 31;
  var NORMAL = { perp: 0, reach: 0, glance: 0.34 }, STRICT = { perp: -2, reach: -2, glance: 0.42 };
  var TOL = NORMAL;

  var STAGES = [
    { name: 'First Lines', col: '#35D9F2', col2: '#4D8DFF' },
    { name: 'Walls', col: '#4D8DFF', col2: '#8B5CF6' },
    { name: 'Steps and Ramps', col: '#A3E635', col2: '#35D9F2' },
    { name: 'Rolling Ball', col: '#F472B6', col2: '#FFD166' },
    { name: 'Encore', col: '#FFD166', col2: '#F472B6' }
  ];
  var TIPS = {
    basics: { t: 'HOW IT WORKS', s: 'Tap the gaps in the line to fill them with your dominoes, then press PUSH. Every bell must ring.' },
    corner: { t: 'TURNS', s: 'Dominoes can follow a curve. Drag a line across the gap, or tap one by one. Drag a domino to turn it.' },
    split: { t: 'NEW: TWO BELLS', s: 'One domino can knock over two that stand side by side. Split the path to ring both.' },
    gem: { t: 'NEW: GEM', s: 'Make a domino fall onto a gem for +250. It costs a spare domino, but pays more than keeping it.' },
    wall: { t: 'NEW: WALLS', s: 'A falling domino stops at a wall. Find a way around.' },
    steps: { t: 'NEW: STEPS', s: 'A domino falling off a step reaches further. It can never knock one up a step.' },
    pit: { t: 'NEW: GAP', s: 'Too wide to jump. Pick the Ramp tool and tap the gap to bridge it, then put dominoes on the ramp.' },
    up: { t: 'RAMPS CLIMB', s: 'A ramp on a step edge lets the chain climb up. Tap the edge with the Ramp tool.' },
    ditch: { t: 'NEW: DITCH', s: 'Only a domino falling off a step reaches across a ditch.' },
    ball: { t: 'NEW: BALL', s: 'Knock the ball and it rolls straight. Turn the domino behind it to aim along the dotted line.' },
    grand: { t: 'THE GRAND RUN', s: 'Everything at once, and three bells. Ring them all to finish the path.' }
  };

  /* ---------- geometry ---------- */
  var LO = 0, HI = 0, QX = 0, QY = 0;
  function inRect(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function inRamp(r, x, y) {
    var dx = x - r.x, dy = y - r.y, u = dx * r.ax + dy * r.ay, v = -dx * r.ay + dy * r.ax;
    return Math.abs(u) <= r.len / 2 && Math.abs(v) <= r.wid / 2;
  }
  function baseLv(lvl, x, y) {
    var i, l = 0;
    for (i = 0; i < lvl.pits.length; i++) if (inRect(lvl.pits[i], x, y)) return -1;
    for (i = 0; i < lvl.terr.length; i++) if (l < lvl.terr[i].lv && inRect(lvl.terr[i], x, y)) l = lvl.terr[i].lv;
    return l;
  }
  function lvAt(lvl, ramps, x, y) {
    for (var i = 0; i < ramps.length; i++) if (inRamp(ramps[i], x, y)) { LO = ramps[i].lo; HI = ramps[i].hi; return; }
    LO = HI = baseLv(lvl, x, y);
  }
  function segX(ax, ay, bx, by, cx, cy, dx, dy) {
    var d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (Math.abs(d) < 1e-9) return false;
    var t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }
  function segDist(px, py, q) {
    var vx = q.x2 - q.x1, vy = q.y2 - q.y1, L2 = vx * vx + vy * vy;
    var t = L2 ? C(((px - q.x1) * vx + (py - q.y1) * vy) / L2, 0, 1) : 0;
    QX = q.x1 + vx * t; QY = q.y1 + vy * t;
    return Math.hypot(px - QX, py - QY);
  }
  function mkWall(x1, y1, x2, y2) {
    var L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    return { x1: x1, y1: y1, x2: x2, y2: y2, ex1: x1 - ux * WALL_T, ey1: y1 - uy * WALL_T, ex2: x2 + ux * WALL_T, ey2: y2 + uy * WALL_T };
  }
  function snapA(a) { var s = 5 * DEG; return Math.round(a / s) * s; }
  function normA(a) { while (a > PI / 2) a -= PI; while (a <= -PI / 2) a += PI; return a; }

  /* ---------- the simulation (the game and the level checker share it) ---------- */
  function mkDom(x, y, a, kind) {
    return { x: x, y: y, a: a, nx: Math.cos(a), ny: Math.sin(a), kind: kind, st: 0, dx: 0, dy: 0, t0: 0, cs: null, ci: 0, wob: 0, wobS: 1 };
  }
  function makeWorld(lvl, lay) {
    var w = { lvl: lvl, t: 0, doms: [], bells: [], gems: [], ball: null, ramps: lay.ramps.slice(), ev: [], rung: 0, got: 0, fallen: 0, done: false, lastT: 0, bellT: [], dry: false };
    w.doms.push(mkDom(lvl.start.x, lvl.start.y, lvl.start.a, 'start'));
    var i;
    for (i = 0; i < lvl.fixed.length; i++) w.doms.push(mkDom(lvl.fixed[i].x, lvl.fixed[i].y, lvl.fixed[i].a, 'fixed'));
    for (i = 0; i < lay.doms.length; i++) { var d = mkDom(lay.doms[i].x, lay.doms[i].y, lay.doms[i].a, 'placed'); d.src = lay.doms[i]; w.doms.push(d); }
    for (i = 0; i < lvl.bells.length; i++) w.bells.push({ x: lvl.bells[i].x, y: lvl.bells[i].y, rung: false, t: 0, idx: i });
    for (i = 0; i < lvl.gems.length; i++) w.gems.push({ x: lvl.gems[i].x, y: lvl.gems[i].y, got: false });
    if (lvl.ball) w.ball = { x: lvl.ball.x, y: lvl.ball.y, vx: 0, vy: 0, go: false, done: false, lost: false, rot: 0, trail: [], fall: 0 };
    return w;
  }
  function blocked(w, ax, ay, bx, by, srcHi) {
    var i, ws = w.lvl.walls;
    for (i = 0; i < ws.length; i++) { var q = ws[i]; if (segX(ax, ay, bx, by, q.ex1, q.ey1, q.ex2, q.ey2)) return true; }
    var len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.ceil(len / 4));
    for (i = 1; i <= n; i++) {
      var t = i / n;
      lvAt(w.lvl, w.ramps, ax + (bx - ax) * t, ay + (by - ay) * t);
      if (LO > srcHi) return true;
    }
    return false;
  }
  /* everything a domino at d falling toward (dx,dy) would touch, in order */
  function contactsFor(w, d, dx, dy, out) {
    out = out || [];
    var bx = d.x + dx * HT, by = d.y + dy * HT;
    lvAt(w.lvl, w.ramps, d.x, d.y);
    var sLo = LO, sHi = HI;
    function test(o, type, tr) {
      var vx = o.x - bx, vy = o.y - by, along = vx * dx + vy * dy;
      if (along <= 2 || along > 80) return;
      var perp = Math.abs(vx * dy - vy * dx);
      tr += TOL.perp;
      if (perp > HW + tr) return;
      lvAt(w.lvl, w.ramps, o.x, o.y);
      var drop = Math.max(0, sLo - HI), reach = REACH * (1 + DROP_K * drop) + TOL.reach;
      if (along > reach + tr) return;
      if (blocked(w, bx, by, o.x, o.y, sHi)) return;
      var p = Math.sqrt(Math.asin(C(Math.max(0, along - tr * 0.5) / reach, 0, 1)) / (PI / 2));
      out.push({ o: o, type: type, p: Math.max(0.18, p) });
    }
    var i;
    for (i = 0; i < w.doms.length; i++) if (w.doms[i] !== d && w.doms[i].st === 0) test(w.doms[i], 'dom', TRD);
    for (i = 0; i < w.bells.length; i++) if (!w.bells[i].rung) test(w.bells[i], 'bell', TRB);
    for (i = 0; i < w.gems.length; i++) if (!w.gems[i].got) test(w.gems[i], 'gem', TRG);
    if (w.ball && !w.ball.go && !w.ball.done) test(w.ball, 'ball', TRBALL);
    out.sort(function (a, b) { return a.p - b.p; });
    return out;
  }
  function topple(w, d, dx, dy) {
    d.st = 1; d.dx = dx; d.dy = dy; d.t0 = w.t; d.ci = 0;
    w.fallen++;
    d.cs = contactsFor(w, d, dx, dy, []);
    w.ev.push({ k: 'top', o: d, x: d.x, y: d.y });
  }
  function pushStart(w) { var s = w.doms[0]; topple(w, s, s.nx, s.ny); }
  function hitDom(w, o, dx, dy) {
    var s = o.nx * dx + o.ny * dy;
    if (Math.abs(s) >= TOL.glance) { var sg = s > 0 ? 1 : -1; topple(w, o, o.nx * sg, o.ny * sg); }
    else { o.wob = 1; o.wobS = (o.ny * dx - o.nx * dy) > 0 ? 1 : -1; w.ev.push({ k: 'glance', o: o, x: o.x, y: o.y }); }
  }
  function ringBell(w, b) { b.rung = true; b.t = w.t; w.rung++; w.bellT.push(w.t); w.ev.push({ k: 'bell', o: b, x: b.x, y: b.y }); }
  function fire(w, d, c) {
    var o = c.o;
    if (c.type === 'dom') { if (o.st === 0) hitDom(w, o, d.dx, d.dy); }
    else if (c.type === 'bell') { if (!o.rung) ringBell(w, o); }
    else if (c.type === 'gem') { if (!o.got) { o.got = true; w.got++; w.ev.push({ k: 'gem', o: o, x: o.x, y: o.y }); } }
    else if (c.type === 'ball') { if (!o.go && !o.done) { o.go = true; o.vx = d.dx * BALL_V; o.vy = d.dy * BALL_V; w.ev.push({ k: 'ball', o: o, x: o.x, y: o.y }); } }
  }
  function stopBall(w, b, k) { b.go = false; b.done = true; b.tEnd = w.t; w.ev.push({ k: k, x: b.x, y: b.y }); }
  function stepBall(w) {
    var b = w.ball, sp = Math.hypot(b.vx, b.vy), ns = sp - BALL_FR * DT, lv = w.lvl, i;
    if (ns <= 6) { stopBall(w, b, 'ballstop'); return; }
    b.vx *= ns / sp; b.vy *= ns / sp;
    var nx = b.x + b.vx * DT, ny = b.y + b.vy * DT;
    if ((nx < FX0 + BALL_R && b.vx < 0) || (nx > FX1 - BALL_R && b.vx > 0)) { b.vx = -b.vx * 0.8; nx = b.x; w.ev.push({ k: 'bounce', x: b.x, y: b.y }); }
    if ((ny < FY0 + BALL_R && b.vy < 0) || (ny > FY1 - BALL_R && b.vy > 0)) { b.vy = -b.vy * 0.8; ny = b.y; w.ev.push({ k: 'bounce', x: b.x, y: b.y }); }
    lvAt(lv, w.ramps, b.x, b.y);
    var oHi = HI;
    lvAt(lv, w.ramps, nx, ny);
    if (HI < 0) { b.x = nx; b.y = ny; b.lost = true; stopBall(w, b, 'balllost'); return; }
    if (LO > oHi) {
      lvAt(lv, w.ramps, nx, b.y); var fx = LO > oHi;
      lvAt(lv, w.ramps, b.x, ny); var fy = LO > oHi;
      if (fx) b.vx = -b.vx * 0.75;
      if (fy || !fx) b.vy = -b.vy * 0.75;
      w.ev.push({ k: 'bounce', x: b.x, y: b.y });
      return;
    }
    for (i = 0; i < lv.walls.length; i++) {
      var q = lv.walls[i], dd = segDist(nx, ny, q);
      if (dd < BALL_R + WALL_T) {
        var mx = (nx - QX) / (dd || 1), my = (ny - QY) / (dd || 1), vn = b.vx * mx + b.vy * my;
        if (vn < 0) { b.vx = (b.vx - 2 * vn * mx) * 0.85; b.vy = (b.vy - 2 * vn * my) * 0.85; w.ev.push({ k: 'bounce', x: nx, y: ny }); }
        nx = QX + mx * (BALL_R + WALL_T); ny = QY + my * (BALL_R + WALL_T);
      }
    }
    b.x = nx; b.y = ny; b.rot += ns * DT / BALL_R;
    if (!w.dry && (b.trail.length === 0 || Math.hypot(b.trail[b.trail.length - 1].x - b.x, b.trail[b.trail.length - 1].y - b.y) > 6)) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 60) b.trail.shift(); }
    var s2 = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / s2, uy = b.vy / s2;
    for (i = 0; i < w.doms.length; i++) {
      var d = w.doms[i];
      if (d.st !== 0) continue;
      if (Math.hypot(d.x - b.x, d.y - b.y) < BALL_R + TRD + TOL.perp) {
        if (w.dry) { b.hitAt = d; stopBall(w, b, 'ballhit'); return; }
        hitDom(w, d, ux, uy); stopBall(w, b, 'ballhit'); return;
      }
    }
    for (i = 0; i < w.bells.length; i++) {
      var bl = w.bells[i];
      if (!bl.rung && Math.hypot(bl.x - b.x, bl.y - b.y) < BALL_R + TRB + TOL.perp) {
        if (w.dry) { b.hitAt = bl; stopBall(w, b, 'ballhit'); return; }
        ringBell(w, bl); stopBall(w, b, 'ballhit'); return;
      }
    }
    if (!w.dry) for (i = 0; i < w.gems.length; i++) {
      var gm = w.gems[i];
      if (!gm.got && Math.hypot(gm.x - b.x, gm.y - b.y) < BALL_R + TRG + TOL.perp) { gm.got = true; w.got++; w.ev.push({ k: 'gem', o: gm, x: gm.x, y: gm.y }); }
    }
  }
  function stepWorld(w) {
    w.t += DT;
    var any = false, i, d;
    for (i = 0; i < w.doms.length; i++) {
      d = w.doms[i];
      if (d.st !== 1) continue;
      any = true;
      var prog = (w.t - d.t0) / T_FALL;
      while (d.ci < d.cs.length && prog >= d.cs[d.ci].p) { fire(w, d, d.cs[d.ci]); d.ci++; }
      if (prog >= 1) { d.st = 2; w.ev.push({ k: 'land', o: d, x: d.x + d.dx * DLEN * 0.6, y: d.y + d.dy * DLEN * 0.6 }); }
    }
    if (w.ball && w.ball.go) { any = true; stepBall(w); }
    if (any) w.lastT = w.t; else if (w.t - w.lastT > 0.05) w.done = true;
  }
  function simulate(lvl, lay, strict) {
    var keep = TOL;
    TOL = strict ? STRICT : NORMAL;
    var w = makeWorld(lvl, lay);
    pushStart(w);
    var n = 0;
    while (!w.done && n < 120 * 60) { stepWorld(w); w.ev.length = 0; n++; }
    TOL = keep;
    return w;
  }
  function passes(lvl, lay, strict, gems) {
    var w = simulate(lvl, lay, strict);
    return w.rung === lvl.bells.length && (!gems || w.got === lvl.gems.length);
  }

  /* ---------- placement rules (the player and the generator obey the same ones) ---------- */
  function allDoms(lvl, lay) {
    var a = [lvl.start];
    return a.concat(lvl.fixed, lay.doms);
  }
  function validDom(lvl, lay, x, y, skip) {
    if (x < FX0 + 8 || x > FX1 - 8 || y < FY0 + 8 || y > FY1 - 6) return false;
    lvAt(lvl, lay.ramps, x, y);
    if (HI < 0) return false;
    var i;
    for (i = 0; i < lvl.walls.length; i++) if (segDist(x, y, lvl.walls[i]) < WALL_T + 7) return false;
    var ds = allDoms(lvl, lay);
    for (i = 0; i < ds.length; i++) if (ds[i] !== skip && Math.hypot(ds[i].x - x, ds[i].y - y) < MIN_D) return false;
    for (i = 0; i < lvl.bells.length; i++) if (Math.hypot(lvl.bells[i].x - x, lvl.bells[i].y - y) < 17) return false;
    for (i = 0; i < lvl.gems.length; i++) if (Math.hypot(lvl.gems[i].x - x, lvl.gems[i].y - y) < 12) return false;
    if (lvl.ball && Math.hypot(lvl.ball.x - x, lvl.ball.y - y) < 16) return false;
    return true;
  }
  /* a ramp snaps across the gap or step edge you tap */
  function rampFromTap(lvl, x, y) {
    var i, r = null;
    for (i = 0; i < lvl.pits.length && !r; i++) {
      var p = lvl.pits[i];
      if (p.ditch) continue;
      if (x < p.x - 22 || x > p.x + p.w + 22 || y < p.y - 22 || y > p.y + p.h + 22) continue;
      if (p.w >= p.h) r = { x: C(x, p.x + 24, p.x + p.w - 24), y: p.y + p.h / 2, ax: 0, ay: 1, len: p.h + 30 };
      else r = { x: p.x + p.w / 2, y: C(y, p.y + 24, p.y + p.h - 24), ax: 1, ay: 0, len: p.w + 30 };
    }
    for (i = 0; i < lvl.edges.length && !r; i++) {
      var e = lvl.edges[i];
      if (Math.abs(y - e.y) < 26) r = { x: C(x, FX0 + 24, FX1 - 24), y: e.y, ax: 0, ay: 1, len: 56 };
    }
    if (!r) return null;
    r.wid = RAMP_W;
    var l1 = baseLv(lvl, r.x - r.ax * (r.len / 2 - 3), r.y - r.ay * (r.len / 2 - 3)), l2 = baseLv(lvl, r.x + r.ax * (r.len / 2 - 3), r.y + r.ay * (r.len / 2 - 3));
    if (l1 < 0) l1 = l2; if (l2 < 0) l2 = l1;
    if (l1 < 0) return null;
    r.lo = Math.min(l1, l2); r.hi = Math.max(l1, l2);
    return r;
  }
  function validRamp(lvl, lay, r, skip) {
    if (!r) return false;
    var i;
    for (i = 0; i < lvl.walls.length; i++) if (segDist(r.x, r.y, lvl.walls[i]) < 30) return false;
    for (i = 0; i < lay.ramps.length; i++) if (lay.ramps[i] !== skip && Math.hypot(lay.ramps[i].x - r.x, lay.ramps[i].y - r.y) < 46) return false;
    return true;
  }

  /* ---------- level generator ---------- */
  function rayOut(x, y, a) {
    var c = Math.cos(a), s = Math.sin(a), t = 999, m0x = FX0 + 22, m1x = FX1 - 22, m0y = FY0 + 20, m1y = FY1 - 20;
    if (c > 1e-6) t = Math.min(t, (m1x - x) / c); else if (c < -1e-6) t = Math.min(t, (m0x - x) / c);
    if (s > 1e-6) t = Math.min(t, (m1y - y) / s); else if (s < -1e-6) t = Math.min(t, (m0y - y) / s);
    return t;
  }
  function okNode(G, x, y, a, prev, ign) {
    if (x < FX0 + 22 || x > FX1 - 22 || y < FY0 + 20 || y > FY1 - 20) return false;
    var l = baseLv(G.lvl, x, y), i;
    if (l < 0) return false;
    if (G.mode === 'drop') { if (l > prev.lv) return false; if (l < prev.lv && Math.sin(a) < 0.6) return false; }
    if (G.mode === 'up') { if (l < prev.lv) return false; if (l > prev.lv && Math.sin(a) > -0.6) return false; }
    for (i = 0; i < G.nodes.length; i++) { var n = G.nodes[i]; if (ign && ign.indexOf(n) >= 0) continue; if (Math.hypot(n.x - x, n.y - y) < 34) return false; }
    return true;
  }
  function addNode(G, path, x, y, a) {
    var n = { x: x, y: y, a: a, lv: baseLv(G.lvl, x, y), path: path, i: path.length };
    path.push(n); G.nodes.push(n);
    return n;
  }
  function grow(G, path, count, opts) {
    var r = G.r, curve = 0, cdir = 0, camt = 0, straight = 0;
    while (path.length < count) {
      var last = path[path.length - 1], idx = path.length - 1;
      var ign = path.slice(-3).concat(path.length <= 3 && opts.ign ? opts.ign : []);
      if (opts.split && opts.split[idx] != null) {
        var side = opts.split[idx], ca = Math.cos(last.a), sa = Math.sin(last.a);
        var mx = last.x + ca * 22 - sa * side * 8, my = last.y + sa * 22 + ca * side * 8, ma = last.a + side * 30 * DEG;
        var bx = last.x + ca * 22 + sa * side * 8, by = last.y + sa * 22 - ca * side * 8, ba = last.a - side * 30 * DEG;
        if (!okNode(G, mx, my, ma, last, ign) || !okNode(G, bx, by, ba, last, ign)) return false;
        var m1 = addNode(G, path, mx, my, ma);
        G.branches.push({ x: bx, y: by, a: ba, lv: baseLv(G.lvl, bx, by), ign: [last, m1, path[idx - 1]], from: last });
        continue;
      }
      var da;
      if (opts.plan) da = opts.plan[idx] || 0;
      else if (opts.ballAt === idx) { straight = 6; da = 0; }
      else if (straight > 0) da = 0;
      else if (curve > 0) { da = cdir * camt; curve--; }
      else if (r() < G.P.turns) { cdir = r() < 0.5 ? -1 : 1; curve = r.int(1, 3); camt = r.pick([15, 20, 25]); da = cdir * camt; }
      else da = r.pick([-5, 0, 0, 5]);
      var cands;
      if (opts.plan) cands = [da];
      else if (straight > 0) { cands = [0]; straight--; }
      else {
        cands = [];
        [da, da + 10, da - 10, da + 20, da - 20, 25, -25, 0, 30, -30].forEach(function (v) { v = C(Math.round(v / 5) * 5, -30, 30); if (cands.indexOf(v) < 0) cands.push(v); });
      }
      var best = null, bs = -1e9;
      for (var k = 0; k < cands.length; k++) {
        var a = snapA(last.a + cands[k] * DEG), x = last.x + Math.cos(a) * SP, y = last.y + Math.sin(a) * SP;
        if (!okNode(G, x, y, a, last, ign)) continue;
        var sc = -Math.abs(cands[k] - da) * 0.6 + Math.min(rayOut(x, y, a), 140) * 0.12 + r() * 2;
        if (opts.plan || straight > 0 || opts.ballAt === idx) sc = 0;
        if (sc > bs) { bs = sc; best = { x: x, y: y, a: a }; }
      }
      if (!best) return false;
      addNode(G, path, best.x, best.y, best.a);
    }
    return true;
  }
  function placeBell(G, path) {
    for (var tries = 0; tries < 3 && path.length >= 4; tries++) {
      var last = path[path.length - 1], bx = last.x + Math.cos(last.a) * 22, by = last.y + Math.sin(last.a) * 22, ok = true, i;
      if (bx < FX0 + 16 || bx > FX1 - 16 || by < FY0 + 16 || by > FY1 - 14) ok = false;
      var bl = baseLv(G.lvl, bx, by);
      if (bl < 0 || bl > last.lv) ok = false;
      for (i = 0; ok && i < G.nodes.length; i++) if (G.nodes[i] !== last && Math.hypot(G.nodes[i].x - bx, G.nodes[i].y - by) < 26) ok = false;
      for (i = 0; ok && i < G.lvl.bells.length; i++) if (Math.hypot(G.lvl.bells[i].x - bx, G.lvl.bells[i].y - by) < 32) ok = false;
      if (ok) { G.lvl.bells.push({ x: bx, y: by }); return true; }
      G.nodes.splice(G.nodes.indexOf(path.pop()), 1);
    }
    return false;
  }
  function blankLevel(P) {
    return { L: P.L, P: P, start: null, fixed: [], bells: [], gems: [], ball: null, walls: [], pits: [], terr: [], edges: [], budget: 0, ramps: 0, ref: null, perfect: null, feats: [] };
  }
  function edgesOf(lvl) {
    lvl.edges = [];
    lvl.terr.forEach(function (t) {
      var y = t.y + t.h;
      if (y < FY1 - 2) lvl.edges.push({ y: y, hi: t.lv, lo: baseLv(lvl, W / 2, y + 2) });
    });
  }
  function refLayout(G, extra) {
    var doms = [];
    G.nodes.forEach(function (n) { if (n.i > 0 || n.path !== G.main) if (!n.gone && !n.ball) doms.push({ x: n.x, y: n.y, a: n.a }); });
    return { doms: doms.concat(extra || []), ramps: G.ramps.slice() };
  }
  function tryGen(P, r) {
    var lvl = blankLevel(P), G = { P: P, r: r, lvl: lvl, nodes: [], branches: [], ramps: [], mode: 'flat', main: [] }, i, j;
    // terraces
    var start;
    if (P.steps) {
      G.mode = 'drop';
      var e1 = FY0 + r.range(100, 135), e2 = e1 + r.range(100, 125);
      if (P.steps >= 2) { lvl.terr.push({ x: FX0, y: FY0, w: FX1 - FX0, h: e2 - FY0, lv: 1 }); lvl.terr.push({ x: FX0, y: FY0, w: FX1 - FX0, h: e1 - FY0, lv: 2 }); }
      else lvl.terr.push({ x: FX0, y: FY0, w: FX1 - FX0, h: e1 + r.range(0, 60) - FY0, lv: 1 });
      start = { x: r.range(80, 320), y: FY0 + 24, a: snapA(PI / 2 + r.range(-0.4, 0.4)) };
    } else if (P.up) {
      G.mode = 'up';
      var eu = FY0 + r.range(130, 175);
      lvl.terr.push({ x: FX0, y: FY0, w: FX1 - FX0, h: eu - FY0, lv: 1 });
      start = { x: r.range(80, 320), y: FY1 - 24, a: snapA(-PI / 2 + r.range(-0.4, 0.4)) };
    } else if (P.start) start = { x: P.start.x, y: P.start.y, a: P.start.a * DEG };
    else {
      var side = r.int(0, 3);
      if (side <= 1) start = { x: r.range(70, 330), y: FY1 - 24, a: snapA(-PI / 2 + r.range(-0.5, 0.5)) };
      else if (side === 2) start = { x: FX0 + 26, y: r.range(FY0 + 200, FY1 - 40), a: snapA(r.range(-0.6, 0.3)) };
      else start = { x: FX1 - 26, y: r.range(FY0 + 200, FY1 - 40), a: snapA(PI + r.range(-0.3, 0.6)) };
    }
    edgesOf(lvl);
    var s0 = addNode(G, G.main, start.x, start.y, start.a);
    s0.lv = baseLv(lvl, start.x, start.y);
    // ball and split points
    var n = P.nodes, kb = -1, split = null;
    if (P.ball) kb = r.int(3, Math.max(3, n - 10));
    if (P.split) {
      split = {};
      var used = [];
      for (j = 0; j < P.split; j++) {
        for (var t = 0; t < 20; t++) {
          var ks = P.splitAt ? P.splitAt[j] : r.int(3, n - 6);
          if (kb >= 0 && ks >= kb - 2 && ks <= kb + 8) continue;
          if (used.some(function (u) { return Math.abs(u - ks) < 4; })) continue;
          used.push(ks); split[ks] = r() < 0.5 ? -1 : 1; break;
        }
      }
    }
    if (!grow(G, G.main, n, { plan: P.plan, ballAt: kb >= 0 ? kb : null, split: split })) {
      if (G.main.length < Math.max(6, n * 0.7) || (kb >= 0 && G.main.length < kb + 9)) return null;
      if (split) for (var sk in split) if (+sk >= G.main.length - 1) return null;
    }
    if (G.branches.length !== (P.split || 0)) return null;
    var paths = [G.main];
    for (i = 0; i < G.branches.length; i++) {
      var B = G.branches[i];
      if (!okNode(G, B.x, B.y, B.a, B.from, B.ign)) return null;
      var bp = [];
      addNode(G, bp, B.x, B.y, B.a);
      grow(G, bp, P.blen || 8, { ign: B.ign, plan: P.bplan ? P.bplan[i] : null });
      if (bp.length < 4) return null;
      paths.push(bp);
    }
    for (i = 0; i < paths.length; i++) if (!placeBell(G, paths[i])) return null;
    for (i = 0; i < paths.length; i++) if (paths[i].length < 4) return null;
    lvl.start = { x: start.x, y: start.y, a: start.a };
    var must = [];
    // the ball: rolls the lane that the dominoes would have filled
    if (kb >= 0) {
      if (G.main.length < kb + 8) return null;
      var bn = G.main[kb + 1];
      bn.ball = true; lvl.ball = { x: bn.x, y: bn.y };
      for (i = kb + 2; i <= kb + 5; i++) G.main[i].gone = true;
      must.push(G.main[kb]);
    }
    // climbing a step needs a ramp on its edge
    if (G.mode === 'up') {
      var climbs = 0;
      for (i = 0; i < paths.length; i++) {
        var pp = paths[i];
        for (j = 1; j < pp.length; j++) {
          if (pp[j].lv <= pp[j - 1].lv) continue;
          var A = pp[j - 1], B = pp[j], e = lvl.edges[0], f = (e.y - A.y) / ((B.y - A.y) || 1), cx = A.x + (B.x - A.x) * f;
          var rp = rampFromTap(lvl, cx, e.y);
          if (!rp || G.ramps.some(function (q) { return Math.hypot(q.x - rp.x, q.y - rp.y) < 46; })) return null;
          for (var q2 = 0; q2 < 2; q2++) {
            var nd2 = q2 ? B : A, dx2 = nd2.x - rp.x, dy2 = nd2.y - rp.y;
            if (Math.abs(-dx2 * rp.ay + dy2 * rp.ax) > rp.wid / 2 - 5 || Math.abs(dx2 * rp.ax + dy2 * rp.ay) > rp.len / 2 - 2) return null;
            if (nd2.ball || nd2.gone || (nd2.path === G.main && nd2.i === 0)) return null;
          }
          G.ramps.push(rp); must.push(A, B); climbs++;
        }
      }
      if (!climbs) return null;
    }
    // pits bridged by ramps
    for (j = 0; j < (P.pits || 0); j++) {
      var placed = false;
      for (var pt = 0; pt < 40 && !placed; pt++) placed = tryPit(G, paths, must);
      if (!placed) return null;
    }
    if (P.ditch) {
      var dPlaced = false;
      for (i = 0; i < lvl.edges.length && !dPlaced; i++) dPlaced = tryDitch(G, paths, lvl.edges[i]);
      if (!dPlaced) return null;
    }
    lvl.fixed = [];
    if (!passes(lvl, refLayout(G), true)) return null;
    // gems, each with a proven helper domino
    var helpers = [];
    if (P.gems) placeGems(G, P.gems, helpers);
    // which dominoes the player has to place
    var elig = G.nodes.filter(function (nd) { return !(nd.path === G.main && nd.i === 0) && !nd.gone && !nd.ball; });
    var removed = [];
    must.forEach(function (m) { if (removed.indexOf(m) < 0 && elig.indexOf(m) >= 0) removed.push(m); });
    if (P.remove) P.remove.forEach(function (ix) { var m = G.main[ix]; if (m && removed.indexOf(m) < 0 && elig.indexOf(m) >= 0) removed.push(m); });
    else {
      var target = Math.max(P.minGap || 2, Math.round(elig.length * P.gap)), guard = 0;
      while (removed.length < target && guard++ < 300) {
        var wsum = 0, wts = elig.map(function (nd) {
          var p = nd.path[nd.i - 1], wt = removed.indexOf(nd) >= 0 ? 0 : 1;
          if (wt && p && Math.abs(normA(nd.a - p.a)) >= 9 * DEG) wt = 3;
          if (wt && nd.path !== G.main && nd.i === 0) wt = 3;
          wsum += wt; return wt;
        });
        if (!wsum) break;
        var pick = r() * wsum, s = 0, at = 0;
        for (at = 0; at < wts.length; at++) { s += wts[at]; if (pick < s) break; }
        var nd0 = elig[Math.min(at, elig.length - 1)], run = r.int(1, P.runMax || 2);
        for (var q = 0; q < run && removed.length < target; q++) {
          var nn = nd0.path[nd0.i + q];
          if (!nn || elig.indexOf(nn) < 0) break;
          if (removed.indexOf(nn) < 0) removed.push(nn);
        }
      }
    }
    if (removed.length < 1) return null;
    // walls that cut the shortcuts and hem in the gaps
    if (P.walls) placeWalls(G, P.walls, removed, helpers);
    if (P.walls && lvl.walls.length < Math.min(2, P.walls)) return null;
    lvl.fixed = elig.filter(function (nd) { return removed.indexOf(nd) < 0; }).map(function (nd) { return { x: nd.x, y: nd.y, a: nd.a }; });
    var refDoms = removed.map(function (nd) { return { x: nd.x, y: nd.y, a: nd.a }; });
    lvl.ref = { doms: refDoms, ramps: G.ramps.slice() };
    lvl.perfect = { doms: refDoms.concat(helpers), ramps: G.ramps.slice() };
    lvl.ramps = G.ramps.length;
    lvl.budget = refDoms.length + (P.slack || 0) + helpers.length;
    // final proof
    if (!passes(lvl, lvl.ref, true) || !passes(lvl, lvl.ref, false)) return null;
    if (lvl.gems.length && !passes(lvl, lvl.perfect, false, true)) return null;
    var bare = simulate(lvl, { doms: [], ramps: [] }, false);
    if (bare.rung === lvl.bells.length) return null;
    for (i = 0; i < refDoms.length; i++) {
      var others = { doms: refDoms.filter(function (d, k) { return k !== i; }), ramps: lvl.ref.ramps };
      if (!validDom(lvl, others, refDoms[i].x, refDoms[i].y, null)) return null;
    }
    for (i = 0; i < helpers.length; i++) if (!validDom(lvl, { doms: lvl.perfect.doms.filter(function (d) { return d !== helpers[i]; }), ramps: lvl.ref.ramps }, helpers[i].x, helpers[i].y, null)) return null;
    // features, in the order they are introduced
    lvl.feats = [];
    if (lvl.bells.length > 1) lvl.feats.push('split');
    if (lvl.gems.length) lvl.feats.push('gem');
    if (lvl.walls.length) lvl.feats.push('wall');
    if (G.mode === 'drop') lvl.feats.push('steps');
    if (lvl.pits.some(function (p) { return p.ditch; })) lvl.feats.push('ditch');
    if (lvl.pits.some(function (p) { return !p.ditch; })) lvl.feats.push('pit');
    if (G.mode === 'up') lvl.feats.push('up');
    if (lvl.ball) lvl.feats.push('ball');
    lvl.mode = G.mode;
    lvl.nodes = G.nodes.length;
    return lvl;
  }
  function tryPit(G, paths, must) {
    var r = G.r, lvl = G.lvl, PW = r.range(44, 52), horiz = r() < 0.5, band, i, j;
    if (G.mode !== 'flat') horiz = true;
    if (horiz) { var y0 = r.range(FY0 + 50, FY1 - 50 - PW); band = { x: FX0, y: y0, w: FX1 - FX0, h: PW }; }
    else { var x0 = r.range(FX0 + 50, FX1 - 50 - PW); band = { x: x0, y: FY0, w: PW, h: FY1 - FY0 }; }
    var L0 = baseLv(lvl, band.x + band.w / 2, band.y + band.h / 2);
    if (L0 < 0) return false;
    for (i = 0; i < 9; i++) {
      var sx = band.x + (i % 3) / 2 * band.w, sy = band.y + Math.floor(i / 3) / 2 * band.h;
      if (baseLv(lvl, C(sx, FX0 + 1, FX1 - 1), C(sy, FY0 + 1, FY1 - 1)) !== L0) return false;
    }
    for (i = 0; i < lvl.edges.length; i++) if (lvl.edges[i].y > band.y - 40 && lvl.edges[i].y < band.y + band.h + 40) return false;
    var grow2 = { x: band.x - 12, y: band.y - 12, w: band.w + 24, h: band.h + 24 };
    if (inRect(grow2, lvl.start.x, lvl.start.y)) return false;
    for (i = 0; i < lvl.bells.length; i++) if (inRect(grow2, lvl.bells[i].x, lvl.bells[i].y)) return false;
    if (lvl.ball && inRect(grow2, lvl.ball.x, lvl.ball.y)) return false;
    for (i = 0; i < lvl.pits.length; i++) { var o = lvl.pits[i]; if (!(band.x > o.x + o.w + 30 || band.x + band.w < o.x - 30 || band.y > o.y + o.h + 30 || band.y + band.h < o.y - 30)) return false; }
    var runs = [];
    for (i = 0; i < paths.length; i++) {
      var p = paths[i], ins = [];
      for (j = 0; j < p.length; j++) if (inRect(band, p[j].x, p[j].y)) ins.push(j);
      if (!ins.length) continue;
      if (ins[ins.length - 1] - ins[0] !== ins.length - 1) return false;
      var a0 = ins[0], a1 = ins[ins.length - 1], lo = 1e9, hi = -1e9;
      if (a0 === 0 && p === G.main) return false;
      for (j = a0; j <= Math.min(p.length - 1, a1 + 1); j++) {
        var nd = p[j];
        if (nd.gone || nd.ball) return false;
        var c = horiz ? Math.sin(nd.a) : Math.cos(nd.a);
        if (Math.abs(c) < 0.6) return false;
      }
      for (j = a0; j <= a1; j++) { var v = horiz ? p[j].x : p[j].y; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi - lo > 18) return false;
      runs.push({ p: p, a0: a0, a1: a1, c: (lo + hi) / 2 });
    }
    if (!runs.length) return false;
    lvl.pits.push(band);
    var rs = [];
    for (i = 0; i < runs.length; i++) {
      var R = runs[i], ramp = horiz ? rampFromTap(lvl, R.c, band.y + band.h / 2) : rampFromTap(lvl, band.x + band.w / 2, R.c);
      var bad = !ramp || rs.some(function (q) { return Math.hypot(q.x - ramp.x, q.y - ramp.y) < 46; });
      for (j = R.a0; !bad && j <= R.a1; j++) {
        var dx = R.p[j].x - ramp.x, dy = R.p[j].y - ramp.y;
        if (Math.abs(-dx * ramp.ay + dy * ramp.ax) > ramp.wid / 2 - 5) bad = true;
      }
      if (bad) { lvl.pits.pop(); return false; }
      rs.push(ramp);
    }
    for (i = 0; i < runs.length; i++) { G.ramps.push(rs[i]); for (j = runs[i].a0; j <= runs[i].a1; j++) must.push(runs[i].p[j]); }
    return true;
  }
  function tryDitch(G, paths, e) {
    var lvl = G.lvl, band = { x: FX0, y: e.y, w: FX1 - FX0, h: 30, ditch: true }, i, j, marks = [];
    if (inRect(band, lvl.start.x, lvl.start.y)) return false;
    var grow2 = { x: band.x, y: band.y - 8, w: band.w, h: band.h + 20 };
    for (i = 0; i < lvl.bells.length; i++) if (inRect(grow2, lvl.bells[i].x, lvl.bells[i].y)) return false;
    if (lvl.ball && inRect(grow2, lvl.ball.x, lvl.ball.y)) return false;
    var crossed = false;
    for (i = 0; i < paths.length; i++) {
      var p = paths[i], ins = [];
      for (j = 0; j < p.length; j++) if (inRect(band, p[j].x, p[j].y)) ins.push(j);
      if (!ins.length) continue;
      if (ins.length !== 1) return false;
      var nd = p[ins[0]];
      if (nd.gone || nd.ball || ins[0] === 0 || !p[ins[0] + 1]) return false;
      if (p !== G.main && ins[0] <= 1) return false;
      marks.push(nd); crossed = true;
    }
    if (!crossed) return false;
    lvl.pits.push(band);
    marks.forEach(function (m) { m.gone = true; });
    if (!passes(lvl, refLayout(G), true)) { lvl.pits.pop(); marks.forEach(function (m) { m.gone = false; }); return false; }
    return true;
  }
  function placeWalls(G, want, removed, helpers) {
    var r = G.r, lvl = G.lvl, cands = [], i, j, k;
    var live = G.nodes.filter(function (n) { return !n.gone; });
    var chords = [];
    removed.forEach(function (nd) {
      var p = nd.path, a = nd.i, b = nd.i;
      if (removed.indexOf(p[a - 1]) >= 0) return;
      while (removed.indexOf(p[b + 1]) >= 0) b++;
      if (p[a - 1] && p[b + 1] && b - a >= 1) chords.push([p[a - 1], p[b + 1]]);
    });
    var perfectLay = function () { return { doms: refLayout(G).doms.concat(helpers), ramps: G.ramps.slice() }; };
    for (k = 0; k < 90; k++) {
      var cx = r.range(FX0 + 30, FX1 - 30), cy = r.range(FY0 + 30, FY1 - 30), ang = r.pick([0, 90, 45, 135, 0, 90]) * DEG, len = r.range(50, 120);
      var x1 = cx - Math.cos(ang) * len / 2, y1 = cy - Math.sin(ang) * len / 2, x2 = cx + Math.cos(ang) * len / 2, y2 = cy + Math.sin(ang) * len / 2;
      if (Math.min(x1, x2) < FX0 + 8 || Math.max(x1, x2) > FX1 - 8 || Math.min(y1, y2) < FY0 + 8 || Math.max(y1, y2) > FY1 - 8) continue;
      var wl = mkWall(x1, y1, x2, y2), ok = true;
      for (i = 0; ok && i < G.nodes.length; i++) if (segDist(G.nodes[i].x, G.nodes[i].y, wl) < 19) ok = false;
      for (i = 0; ok && i < lvl.bells.length; i++) if (segDist(lvl.bells[i].x, lvl.bells[i].y, wl) < 22) ok = false;
      for (i = 0; ok && i < lvl.gems.length; i++) if (segDist(lvl.gems[i].x, lvl.gems[i].y, wl) < 17) ok = false;
      for (i = 0; ok && i < helpers.length; i++) if (segDist(helpers[i].x, helpers[i].y, wl) < 19) ok = false;
      if (ok && lvl.ball && segDist(lvl.ball.x, lvl.ball.y, wl) < 20) ok = false;
      var L0 = baseLv(lvl, cx, cy);
      for (i = 0; ok && i <= 8; i++) {
        var sx = x1 + (x2 - x1) * i / 8, sy = y1 + (y2 - y1) * i / 8;
        if (baseLv(lvl, sx, sy) !== L0) ok = false;
        for (j = 0; ok && j < G.ramps.length; j++) if (Math.hypot(G.ramps[j].x - sx, G.ramps[j].y - sy) < 50) ok = false;
        for (j = 0; ok && j < lvl.edges.length; j++) if (Math.abs(lvl.edges[j].y - sy) < 14) ok = false;
      }
      if (!ok) continue;
      var score = r() * 0.5;
      for (i = 0; i < live.length; i++) for (j = i + 1; j < live.length; j++) {
        var a = live[i], b = live[j];
        if (a.path === b.path && Math.abs(a.i - b.i) < 5) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) > 110) continue;
        if (segX(a.x, a.y, b.x, b.y, x1, y1, x2, y2)) score += 1;
      }
      for (i = 0; i < lvl.bells.length; i++) if (segX(lvl.start.x, lvl.start.y, lvl.bells[i].x, lvl.bells[i].y, x1, y1, x2, y2)) score += 2;
      for (i = 0; i < chords.length; i++) if (segX(chords[i][0].x, chords[i][0].y, chords[i][1].x, chords[i][1].y, x1, y1, x2, y2)) score += 4;
      for (i = 0; i < removed.length; i++) { var dd = segDist(removed[i].x, removed[i].y, wl); if (dd < 34) score += 1.5; }
      cands.push({ w: wl, s: score, cx: cx, cy: cy });
    }
    cands.sort(function (a, b) { return b.s - a.s; });
    for (k = 0; k < cands.length && lvl.walls.length < want; k++) {
      var cw = cands[k].w, near = false;
      for (i = 0; i < lvl.walls.length && !near; i++) {
        var o = lvl.walls[i];
        for (j = 0; j <= 4 && !near; j++) if (segDist(cw.x1 + (cw.x2 - cw.x1) * j / 4, cw.y1 + (cw.y2 - cw.y1) * j / 4, o) < 28) near = true;
      }
      if (near) continue;
      lvl.walls.push(cw);
      if (!passes(lvl, refLayout(G), true) || (lvl.gems.length && !passes(lvl, perfectLay(), false, true))) lvl.walls.pop();
    }
  }
  function placeGems(G, want, helpers) {
    var r = G.r, lvl = G.lvl, live = G.nodes.filter(function (n) { return !n.gone && !n.ball && !(n.path === G.main && n.i < 2); }), i;
    for (var t = 0; t < want * 10 && lvl.gems.length < want; t++) {
      var n = r.pick(live), side = r() < 0.5 ? -1 : 1, ca = Math.cos(n.a), sa = Math.sin(n.a);
      var gx = n.x + ca * 20 - sa * side * 24, gy = n.y + sa * 20 + ca * side * 24, hx = n.x - sa * side * 14, hy = n.y + ca * side * 14;
      if (gx < FX0 + 14 || gx > FX1 - 14 || gy < FY0 + 14 || gy > FY1 - 12) continue;
      var gl = baseLv(lvl, gx, gy), ok = gl >= 0 && gl <= n.lv && baseLv(lvl, hx, hy) === n.lv;
      for (i = 0; ok && i < G.ramps.length; i++) if (inRamp(G.ramps[i], gx, gy) || inRamp(G.ramps[i], hx, hy)) ok = false;
      for (i = 0; ok && i < lvl.walls.length; i++) if (segDist(gx, gy, lvl.walls[i]) < 16 || segDist(hx, hy, lvl.walls[i]) < 13) ok = false;
      for (i = 0; ok && i < G.nodes.length; i++) { var m = G.nodes[i]; if (m.gone) continue; if (Math.hypot(m.x - gx, m.y - gy) < 20) ok = false; if (m !== n && Math.hypot(m.x - hx, m.y - hy) < 20) ok = false; }
      for (i = 0; ok && i < lvl.bells.length; i++) if (Math.hypot(lvl.bells[i].x - gx, lvl.bells[i].y - gy) < 26 || Math.hypot(lvl.bells[i].x - hx, lvl.bells[i].y - hy) < 18) ok = false;
      if (ok && lvl.ball && (Math.hypot(lvl.ball.x - gx, lvl.ball.y - gy) < 24 || Math.hypot(lvl.ball.x - hx, lvl.ball.y - hy) < 18)) ok = false;
      for (i = 0; ok && i < lvl.gems.length; i++) if (Math.hypot(lvl.gems[i].x - gx, lvl.gems[i].y - gy) < 40) ok = false;
      for (i = 0; ok && i < helpers.length; i++) if (Math.hypot(helpers[i].x - hx, helpers[i].y - hy) < 20) ok = false;
      if (!ok) continue;
      lvl.gems.push({ x: gx, y: gy });
      var hp = { x: hx, y: hy, a: n.a };
      var w0 = simulate(lvl, refLayout(G, helpers), false), w1 = simulate(lvl, refLayout(G, helpers.concat([hp])), false);
      var gi = lvl.gems.length - 1;
      if (w0.gems[gi].got || !w1.gems[gi].got || w1.rung !== lvl.bells.length || w1.got !== lvl.gems.length) { lvl.gems.pop(); continue; }
      helpers.push(hp);
    }
  }
  function genLevel(P, seed) {
    var att, lvl;
    for (att = 0; att < 300; att++) {
      lvl = tryGen(P, TA.rng((seed + att * 977) >>> 0));
      if (lvl) { lvl.seed = seed; lvl.att = att; return lvl; }
    }
    // a rare stubborn seed: ease off the extras before falling back to a plain line
    var P2 = Object.assign({}, P, { pits: 0, ditch: 0, walls: Math.min(P.walls || 0, 2), split: Math.min(P.split || 0, 1), nodes: Math.max(12, P.nodes - 4) });
    for (att = 0; att < 200; att++) {
      lvl = tryGen(P2, TA.rng((seed + 31337 + att * 977) >>> 0));
      if (lvl) { lvl.seed = seed; lvl.att = 300 + att; return lvl; }
    }
    return fallbackLevel(P);
  }
  function fallbackLevel(P) {
    var lvl = blankLevel(P);
    lvl.start = { x: 200, y: FY1 - 24, a: -PI / 2 };
    var doms = [];
    for (var i = 1; i <= 12; i++) doms.push({ x: 200, y: FY1 - 24 - i * SP, a: -PI / 2 });
    lvl.bells.push({ x: 200, y: FY1 - 24 - 12 * SP - 22 });
    lvl.fixed = doms.filter(function (d, k) { return k % 3 !== 1; });
    lvl.ref = { doms: doms.filter(function (d, k) { return k % 3 === 1; }), ramps: [] };
    lvl.perfect = lvl.ref; lvl.budget = lvl.ref.doms.length + 1; lvl.feats = []; lvl.fallback = true; lvl.mode = 'flat';
    return lvl;
  }

  /* ---------- the levels ---------- */
  var CAMP = [null,
    { nodes: 11, plan: [0, 0, 0, -5, -10, -10, -5, 0, 0, 0], start: { x: 250, y: FY1 - 70, a: -90 }, remove: [4, 5], slack: 1, ghosts: true, tip: 'basics' },
    { nodes: 13, plan: [0, 0, 0, 0, 0, 20, 25, 25, 20, 0, 0, 0], start: { x: 96, y: FY1 - 30, a: -90 }, remove: [5, 6, 7, 8], slack: 1, ghosts: true, tip: 'corner' },
    { nodes: 9, turns: 0.15, split: 1, splitAt: [4], blen: 8, gap: 0.3, runMax: 2, slack: 1, start: { x: 200, y: FY1 - 26, a: -90 }, ghosts: true },
    { nodes: 16, turns: 0.3, gems: 1, gap: 0.3, runMax: 2, slack: 1 },
    { nodes: 18, turns: 0.3, split: 1, blen: 9, gems: 1, gap: 0.35, runMax: 3, slack: 1 },
    { nodes: 16, turns: 0.3, walls: 2, gems: 1, gap: 0.35, runMax: 3, slack: 1 },
    { nodes: 18, turns: 0.35, split: 1, blen: 8, walls: 3, gems: 1, gap: 0.4, runMax: 3, slack: 1 },
    { nodes: 22, turns: 0.4, walls: 4, gems: 2, gap: 0.4, runMax: 3, slack: 1 },
    { nodes: 20, turns: 0.4, split: 1, blen: 9, walls: 4, gems: 2, gap: 0.45, runMax: 4, slack: 0 },
    { nodes: 20, turns: 0.4, split: 2, blen: 8, walls: 4, gems: 2, gap: 0.45, runMax: 4, slack: 1 },
    { nodes: 15, turns: 0.25, steps: 2, gems: 1, gap: 0.35, runMax: 3, slack: 1 },
    { nodes: 18, turns: 0.25, pits: 1, gems: 1, gap: 0.35, runMax: 3, slack: 1 },
    { nodes: 17, turns: 0.25, up: 1, gems: 1, gap: 0.35, runMax: 3, slack: 1 },
    { nodes: 16, turns: 0.3, steps: 2, ditch: 1, walls: 2, gems: 1, gap: 0.4, runMax: 3, slack: 1 },
    { nodes: 18, turns: 0.35, steps: 1, pits: 1, split: 1, blen: 7, walls: 3, gems: 2, gap: 0.45, runMax: 3, slack: 1 },
    { nodes: 16, turns: 0.2, ball: 1, gems: 1, gap: 0.3, runMax: 2, slack: 1 },
    { nodes: 20, turns: 0.3, ball: 1, walls: 3, gems: 2, gap: 0.4, runMax: 3, slack: 1 },
    { nodes: 20, turns: 0.3, ball: 1, pits: 1, split: 1, blen: 7, gems: 2, gap: 0.4, runMax: 3, slack: 1 },
    { nodes: 20, turns: 0.35, ball: 1, steps: 1, split: 1, blen: 7, walls: 3, gems: 2, gap: 0.45, runMax: 3, slack: 0 },
    { nodes: 24, turns: 0.35, ball: 1, pits: 1, split: 2, blen: 7, walls: 4, gems: 3, gap: 0.45, runMax: 3, slack: 1, grand: true }
  ];
  var CAMP_SEED = [0, 11, 12, 1303, 1404, 1505, 1606, 1707, 1808, 1909, 2010, 2111, 2212, 2313, 2414, 2515, 2616, 2717, 2818, 2919, 3020];
  var DAILY = [4, 5, 6, 8, 11, 12, 16, 15, 17, 20];
  function paramsFor(mode, L, seedBase) {
    var P, seed;
    if (mode === 'daily' && L <= FINAL_D) {
      P = Object.assign({}, CAMP[DAILY[L - 1]]);
      delete P.plan; delete P.remove; delete P.start; delete P.splitAt; delete P.tip; delete P.ghosts;
      if (L === FINAL_D) P.grand = true;
      seed = (seedBase + L * 104729) >>> 0;
    } else if (L <= FINAL && mode !== 'daily') { P = Object.assign({}, CAMP[L]); seed = CAMP_SEED[L]; }
    else {
      var E = L - (mode === 'daily' ? FINAL_D : FINAL);
      seed = (seedBase + L * 104729) >>> 0;
      var r = TA.rng(seed ^ 0x5bd1e995);
      P = { nodes: Math.min(26, 18 + E), turns: 0.35, walls: r.int(2, 4), gems: r.int(1, 3), gap: Math.min(0.55, 0.42 + E * 0.015), runMax: 3 + (E > 4 ? 1 : 0), slack: E % 3 === 0 ? 1 : 0, blen: 7 };
      var feats = ['ball', 'pits', 'split', 'steps', 'up'], pick = r.int(1, 2);
      for (var k = 0; k < pick; k++) {
        var f = feats.splice(r.int(0, feats.length - 1), 1)[0];
        if (f === 'steps') { if (P.up) continue; P.steps = r.int(1, 2); }
        else if (f === 'up') { if (P.steps) continue; P.up = 1; }
        else P[f] = 1;
      }
      if (P.steps || P.up) P.walls = Math.min(P.walls, 2);
    }
    P.L = L;
    return { P: P, seed: seed };
  }
  function makeLevel(mode, L, seedBase) { var q = paramsFor(mode, L, seedBase); return genLevel(q.P, q.seed); }
  function lastL(mode) { return mode === 'daily' ? FINAL_D : FINAL; }
  function stageOf(L, mode) { var f = lastL(mode); return L > f ? 4 : Math.min(3, Math.floor((L - 1) / 5)); }
  function stageName(L, mode) {
    if (L > lastL(mode)) return 'Encore';
    if (L === lastL(mode)) return 'Grand Run';
    if (mode === 'daily') return "Today's path, part " + (Math.floor((L - 1) / 5) + 1);
    return STAGES[stageOf(L, mode)].name;
  }

  /* ---------- sound ---------- */
  var clackN = 0;
  function sndClack(n, kind) {
    var f = TA.note(Math.min(13, Math.floor(n / 3)) % 14, kind === 'start' ? 262 : 330);
    TA.tone({ f: f * 2, f2: f, d: 0.05, type: 'triangle', v: 0.13 });
    TA.tone({ noise: true, f: 3200, f2: 900, d: 0.04, v: 0.09, hp: true });
  }
  function sndLand() { TA.tone({ noise: true, f: 900, f2: 200, d: 0.05, v: 0.06 }); }
  function sndBell(i, big) {
    var f = TA.note([4, 7, 9, 11, 12][i % 5], 523);
    TA.tone({ f: f, d: 1.4, type: 'sine', v: 0.26 });
    TA.tone({ f: f * 2.76, d: 0.7, type: 'sine', v: 0.08 });
    TA.tone({ f: f * 5.4, d: 0.3, type: 'sine', v: 0.04 });
    TA.tone({ f: f * 1.5, d: 1.1, type: 'triangle', v: 0.06, at: 0.02 });
    if (big) [0, 4, 7, 12].forEach(function (s, k) { TA.tone({ f: TA.note(s, 523), d: 0.8, type: 'sine', v: 0.1, at: 0.15 + k * 0.09 }); });
  }
  function sndPlace() { TA.tone({ f: 420, f2: 300, d: 0.06, type: 'triangle', v: 0.15 }); TA.tone({ noise: true, f: 1800, f2: 600, d: 0.03, v: 0.06 }); }
  function sndRemove() { TA.tone({ f: 300, f2: 520, d: 0.07, type: 'triangle', v: 0.12 }); }
  function sndRamp() { TA.tone({ f: 180, f2: 260, d: 0.12, type: 'square', v: 0.08 }); TA.tone({ noise: true, f: 700, f2: 300, d: 0.1, v: 0.08 }); }
  function sndRoll() { TA.tone({ noise: true, f: 260, f2: 200, d: 0.16, v: 0.05 }); }
  function sndPush() { TA.tone({ f: 200, f2: 420, d: 0.16, type: 'sine', v: 0.2 }); TA.sfx('whoosh'); }

  /* ---------- run state ---------- */
  var S = null, bgT = 0, demo = null, TIP_KEY = 'tinyarcade_topple-path_tips';
  /* each callout shows once per player (kept on this device); the grand one every time */
  function seenTips() { var v = TA.store.get(TIP_KEY, {}); v = v && typeof v === 'object' ? v : {}; delete v.grand; return v; }
  function newRun(g) {
    S = {
      L: 1, hearts: 3, lvl: null, lay: { doms: [], ramps: [] }, phase: 'build', phaseT: 0, tool: 'dom', drag: null, hover: null,
      cur: { x: 200, y: 340, vis: false, hold: 0 }, view: null, links: [], aims: [], seen: seenTips(), runSeen: {}, tipQ: [], tip: null, tipT: 0,
      banner: null, res: null, world: null, outcome: null, acc: 0, ts: 1, ff: false, hist: [], fails: 0, stop: null, rewind: 0, fallenSet: null,
      seedBase: Math.floor(g.rng() * 4294967296) >>> 0, stats: { levels: 0, bells: 0, gems: 0, fallen: 0, perfects: 0 }, lit: false, overCalled: false,
      chain: 0, levelPts: 0, btns: [], pulse: 0, sl: 0, msg: null, msgT: 0, endT: 0
    };
    beginLevel(g, makeLevel(g.mode, 1, S.seedBase), false);
  }
  var staticCache = null, staticFor = null;
  function beginLevel(g, lvl, retry) {
    S.lvl = lvl; S.L = lvl.L;
    if (!retry) { S.lay = { doms: [], ramps: [] }; S.hist = []; S.fails = 0; S.stop = null; }
    S.phase = 'build'; S.phaseT = 0; S.tool = 'dom'; S.drag = null; S.world = null; S.res = null;
    S.levelPts = 0; S.chain = 0; S.ts = 1; S.sl = 0; S.ff = false;
    staticFor = null;
    rebuildView();
    g.stat('lvl', lvl.L);
    if (!retry) {
      var f = lastL(g.mode), st = stageOf(lvl.L, g.mode);
      S.banner = { t: 0, big: lvl.L > f ? 'Encore ' + (lvl.L - f) : lvl.L === f ? 'Grand Run' : 'Level ' + lvl.L, small: lvl.L === f ? 'the final path' : (lvl.L > f ? 'Bonus levels go on' : (lvl.L - 1) % 5 === 0 ? 'Stage ' + (st + 1) + ': ' + stageName(lvl.L, g.mode) : stageName(lvl.L, g.mode)) };
      S.tipQ = [];
      var tips = [];
      if (lvl.P.tip) tips.push(lvl.P.tip);
      if (lvl.L === 1 && !lvl.P.tip) tips.push('basics');
      if (lvl.P.grand || lvl.L === f) tips.push('grand');
      lvl.feats.forEach(function (k) { tips.push(k); });
      tips.forEach(function (k) { if (!S.seen[k] && !S.runSeen[k] && TIPS[k]) { S.runSeen[k] = true; S.tipQ.push(k); } });
      S.tip = null; S.tipT = 0;
      if ((lvl.L - 1) % 5 === 0 && lvl.L > 1) g.sfx('power'); else g.sfx('select');
    }
  }
  function nextTip() {
    S.tip = S.tipQ.length ? S.tipQ.shift() : null;
    S.tipT = S.tip ? 6 : 0;
    if (S.tip && S.tip !== 'grand') { S.seen[S.tip] = true; TA.store.set(TIP_KEY, S.seen); }
  }
  function rebuildView() {
    S.view = makeWorld(S.lvl, S.lay);
    computeLinks();
  }
  function left() { return S.lvl.budget - S.lay.doms.length; }
  function rampsLeft() { return S.lvl.ramps - S.lay.ramps.length; }

  /* preview: which pieces can knock which (either way), and where a ball would roll */
  function computeLinks() {
    var w = S.view, links = [], aims = [], i, k;
    w.reach = [];
    for (i = 0; i < w.doms.length; i++) {
      var d = w.doms[i];
      for (var sg = -1; sg <= 1; sg += 2) {
        if (d.kind === 'start' && sg < 0) continue;
        var cs = contactsFor(w, d, d.nx * sg, d.ny * sg, []);
        for (k = 0; k < cs.length; k++) {
          var c = cs[k];
          if (c.type === 'dom') { var s = Math.abs(c.o.nx * d.nx + c.o.ny * d.ny); if (s >= NORMAL.glance) links.push([d, c.o]); }
          else if (c.type === 'bell') { links.push([d, c.o, 'bell']); c.o.reached = true; }
          else if (c.type === 'gem') links.push([d, c.o, 'gem']);
          else if (c.type === 'ball') aims.push(predictBall(d.nx * sg, d.ny * sg));
        }
      }
    }
    S.links = links; S.aims = aims;
    // a small dot over the meeting point of each link, drawn with the nearer piece
    for (i = 0; i < w.doms.length; i++) w.doms[i].linkDots = [];
    var seen = {};
    for (i = 0; i < links.length; i++) {
      var A = links[i][0], B = links[i][1], key = A.x.toFixed(1) + ',' + A.y.toFixed(1) + '|' + B.x.toFixed(1) + ',' + B.y.toFixed(1);
      var key2 = B.x.toFixed(1) + ',' + B.y.toFixed(1) + '|' + A.x.toFixed(1) + ',' + A.y.toFixed(1);
      if (seen[key] || seen[key2]) continue;
      seen[key] = 1;
      var host = !links[i][2] && B.y > A.y ? B : A;
      host.linkDots.push({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - 7, c: links[i][2] === 'bell' ? '#FFD166' : links[i][2] === 'gem' ? '#F472B6' : '#A3E635' });
    }
  }
  function predictBall(dx, dy) {
    var w = makeWorld(S.lvl, S.lay), pts = [];
    w.dry = true;
    var b = w.ball;
    b.go = true; b.vx = dx * BALL_V; b.vy = dy * BALL_V;
    pts.push({ x: b.x, y: b.y });
    for (var n = 0; n < 120 * 4 && b.go; n++) { stepBall(w); if (n % 5 === 0) pts.push({ x: b.x, y: b.y }); }
    pts.push({ x: b.x, y: b.y });
    return { pts: pts, hit: b.hitAt || null, lost: b.lost };
  }

  /* ---------- building ---------- */
  function autoAngle(x, y) {
    var ds = allDoms(S.lvl, S.lay), best = null, bd = 70;
    // between two pieces on opposite sides: line up with them
    var near = ds.concat(S.lvl.bells).map(function (q) { return { q: q, d: Math.hypot(q.x - x, q.y - y) }; }).filter(function (o) { return o.d > 1 && o.d < 56; });
    near.sort(function (a, b) { return a.d - b.d; });
    near = near.slice(0, 5);
    var pair = null, ps = 1e9;
    for (var i1 = 0; i1 < near.length; i1++) for (var i2 = i1 + 1; i2 < near.length; i2++) {
      var A = near[i1], B = near[i2], c = ((A.q.x - x) * (B.q.x - x) + (A.q.y - y) * (B.q.y - y)) / (A.d * B.d);
      if (c > -0.5) continue;
      var sc = A.d + B.d + (c + 1) * 30;
      if (sc < ps) { ps = sc; pair = [A.q, B.q]; }
    }
    if (pair) return snapA(Math.atan2(pair[1].y - pair[0].y, pair[1].x - pair[0].x));
    for (var i = 0; i < ds.length; i++) { var d = Math.hypot(ds[i].x - x, ds[i].y - y); if (d < bd && d > 1) { bd = d; best = ds[i]; } }
    if (best) {
      var a = Math.atan2(y - best.y, x - best.x), da = Math.abs(normA(a - best.a));
      if (da < 40 * DEG) a = best.a + C(normA(a - best.a), -30 * DEG, 30 * DEG);
      return snapA(a);
    }
    var bl = S.lvl.bells, bb = null; bd = 1e9;
    for (i = 0; i < bl.length; i++) { var e = Math.hypot(bl[i].x - x, bl[i].y - y); if (e < bd) { bd = e; bb = bl[i]; } }
    return bb ? snapA(Math.atan2(bb.y - y, bb.x - x)) : -PI / 2;
  }
  function place(g, x, y, a, quiet) {
    if (left() <= 0) { if (!quiet) { g.sfx('miss'); flashMsg('No dominoes left. Tap one to pick it up.'); } return null; }
    if (!validDom(S.lvl, S.lay, x, y, null)) { if (!quiet) { g.sfx('miss'); g.fx.burst(x, y, '#ff6b8b', 6, 80, 2, 0.3); } return null; }
    var d = { x: x, y: y, a: a };
    S.lay.doms.push(d); S.hist.push(d);
    sndPlace(); g.fx.ring(x, y, '#35D9F2', 16, 0.25); g.fx.burst(x, y, '#9ff3ff', 4, 60, 1.6, 0.3);
    rebuildView();
    return d;
  }
  function removeDom(g, d) {
    var i = S.lay.doms.indexOf(d);
    if (i < 0) return;
    S.lay.doms.splice(i, 1);
    var h = S.hist.indexOf(d); if (h >= 0) S.hist.splice(h, 1);
    sndRemove(); g.fx.burst(d.x, d.y, '#35D9F2', 6, 90, 1.8, 0.3);
    rebuildView();
  }
  function removeRamp(g, r) {
    var i = S.lay.ramps.indexOf(r);
    if (i < 0) return;
    S.lay.ramps.splice(i, 1);
    var h = S.hist.indexOf(r); if (h >= 0) S.hist.splice(h, 1);
    // dominoes left over a gap fall in and come back to your hand
    for (var k = S.lay.doms.length - 1; k >= 0; k--) { lvAt(S.lvl, S.lay.ramps, S.lay.doms[k].x, S.lay.doms[k].y); if (HI < 0) S.lay.doms.splice(k, 1); }
    sndRemove(); g.fx.burst(r.x, r.y, '#FFD166', 10, 110, 2, 0.4);
    rebuildView();
  }
  function placeRamp(g, x, y) {
    for (var i = 0; i < S.lay.ramps.length; i++) if (inRamp(S.lay.ramps[i], x, y)) { removeRamp(g, S.lay.ramps[i]); return; }
    if (rampsLeft() <= 0) { g.sfx('miss'); flashMsg(S.lvl.ramps ? 'No ramps left. Tap a ramp to pick it up.' : 'No ramps on this level.'); return; }
    var r = rampFromTap(S.lvl, x, y);
    if (!r || !validRamp(S.lvl, S.lay, r, null)) { g.sfx('miss'); flashMsg('Ramps go across a gap or a step edge.'); g.fx.burst(x, y, '#ff6b8b', 6, 80, 2, 0.3); return; }
    S.lay.ramps.push(r); S.hist.push(r);
    sndRamp(); g.fx.ring(r.x, r.y, '#FFD166', 30, 0.35); g.fx.burst(r.x, r.y, '#FFD166', 10, 120, 2, 0.4); g.fx.shake(2, 0.12);
    if (rampsLeft() === 0) S.tool = 'dom';
    rebuildView();
  }
  function undo(g) {
    var h = S.hist.pop();
    if (!h) { g.sfx('miss'); return; }
    if (h.len) { S.hist.push(h); removeRamp(g, h); } else { S.hist.push(h); removeDom(g, h); }
  }
  function clearAll(g) {
    if (!S.lay.doms.length && !S.lay.ramps.length) { g.sfx('miss'); return; }
    S.lay = { doms: [], ramps: [] }; S.hist = [];
    g.sfx('whoosh'); rebuildView();
  }
  function flashMsg(s) { S.msg = s; S.msgT = 2.2; }
  function nearestPlaced(x, y, r) {
    var best = null, bd = r;
    for (var i = 0; i < S.lay.doms.length; i++) { var d = Math.hypot(S.lay.doms[i].x - x, S.lay.doms[i].y - y); if (d < bd) { bd = d; best = S.lay.doms[i]; } }
    return best;
  }
  function tapAt(g, x, y) {
    if (S.tool === 'ramp') { placeRamp(g, x, y); return; }
    var s = S.lvl.start;
    if (Math.hypot(s.x - x, s.y - y) < 20) { push(g); return; }
    var d = nearestPlaced(x, y, MIN_D);
    if (d) { removeDom(g, d); return; }
    place(g, x, y, autoAngle(x, y), false);
  }
  function rotateDom(g, d, a) {
    a = snapA(normA(a));
    if (Math.abs(normA(a - d.a)) < 0.01) return;
    if (Math.floor(Math.abs(normA(a)) / (15 * DEG)) !== Math.floor(Math.abs(normA(d.a)) / (15 * DEG))) g.sfx('tick');
    d.a = a;
    rebuildView();
  }

  /* ---------- the push and the topple ---------- */
  function push(g) {
    if (S.phase !== 'build') return;
    S.outcome = simulate(S.lvl, S.lay, false);
    S.world = makeWorld(S.lvl, S.lay);
    pushStart(S.world);
    S.phase = 'run'; S.phaseT = 0; S.acc = 0; S.chain = 0; S.levelPts = 0; S.ts = 1; S.sl = 0; S.ff = false;
    S.tip = null; S.tipQ = []; S.tipT = 0; S.stop = null; S.drag = null;
    S.lastBellT = S.outcome.rung === S.lvl.bells.length ? S.outcome.bellT[S.outcome.bellT.length - 1] : -1;
    var lb = null;
    if (S.lastBellT >= 0) S.outcome.bells.forEach(function (b) { if (Math.abs(b.t - S.lastBellT) < 1e-6) lb = b; });
    S.lastBell = lb;
    sndPush(); g.buzz(12);
    var st = S.lvl.start;
    g.fx.spray(st.x, st.y, '#FFD166', 10, st.a, 0.8, 160, 0);
  }
  function onEvents(g, ev) {
    var stg = stageOf(S.L, g.mode) + 1;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.k === 'top') {
        S.chain++; S.levelPts += 10; g.addScore(10); S.stats.fallen++;
        if (e.o.kind !== 'start') sndClack(S.chain, e.o.kind);
        else sndClack(0, 'start');
        if (S.chain % 10 === 0) { g.fx.text(e.x, e.y - 26, S.chain + ' down', '#e8ecff', 14); g.sfx('combo', Math.min(13, S.chain / 10)); }
      } else if (e.k === 'land') {
        g.fx.burst(e.x, e.y, e.o.kind === 'placed' ? '#35D9F2' : e.o.kind === 'start' ? '#FFD166' : '#8B5CF6', 3, 50, 1.6, 0.3);
        if (S.ts > 0.9) sndLand();
      } else if (e.k === 'bell') {
        var pts = 100 * stg, last = S.world.rung === S.lvl.bells.length;
        S.levelPts += pts; g.addScore(pts); S.stats.bells++;
        g.stat('bells', S.stats.bells);
        sndBell(e.o.idx, last);
        g.fx.ring(e.x, e.y - 18, '#FFD166', 60, 0.6); g.fx.ring(e.x, e.y - 18, '#ffffff', 34, 0.4);
        g.fx.burst(e.x, e.y - 18, '#FFD166', last ? 34 : 18, last ? 300 : 200, 2.6, 0.8);
        g.fx.text(e.x, e.y - 44, '+' + pts, '#FFD166', 20);
        g.fx.shake(last ? 10 : 4, last ? 0.4 : 0.2); g.buzz(last ? [30, 30, 60] : 20);
        if (last) { g.fx.flash('#FFE9B0', 0.35); g.fx.hitstop(0.06); }
      } else if (e.k === 'gem') {
        S.levelPts += 250; g.addScore(250); S.stats.gems++;
        g.sfx('coin', 5); g.fx.burst(e.x, e.y - 10, '#F472B6', 18, 200, 2.4, 0.6); g.fx.ring(e.x, e.y - 10, '#F472B6', 36, 0.4);
        g.fx.text(e.x, e.y - 32, 'GEM +250', '#F472B6', 17);
      } else if (e.k === 'ball') { sndRoll(); g.sfx('dash'); g.fx.ring(e.x, e.y, '#A3E635', 26, 0.3); }
      else if (e.k === 'bounce') { g.sfx('tick'); g.fx.burst(e.x, e.y, '#A3E635', 5, 90, 1.6, 0.3); }
      else if (e.k === 'ballhit') { g.sfx('hit'); g.fx.shake(3, 0.12); }
      else if (e.k === 'balllost') { g.sfx('miss'); g.fx.text(e.x, e.y - 18, 'Ball lost', '#ff8fab', 15); g.fx.burst(e.x, e.y, '#A3E635', 10, 80, 2, 0.5); }
      else if (e.k === 'ballstop') { g.sfx('land'); }
      else if (e.k === 'glance') { g.sfx('click'); g.fx.text(e.x, e.y - 26, 'glanced off', '#ff9fb8', 12); }
    }
  }
  function endRun(g) {
    var w = S.world, all = w.rung === S.lvl.bells.length, stg = stageOf(S.L, g.mode) + 1;
    S.fallenSet = w.doms.filter(function (d) { return d.st === 2; }).map(function (d) { return d.src || d; });
    if (all) {
      var spare = left(), gems = w.got, perfect = S.lvl.gems.length > 0 && gems === S.lvl.gems.length;
      var bonus = 150 + 50 * stg + 100 * spare + (perfect ? 300 : 0), heart = false;
      if (perfect) { S.stats.perfects++; if (S.hearts < 3) { S.hearts++; heart = true; } }
      g.addScore(bonus);
      S.stats.levels++;
      S.res = { win: true, spare: spare, gems: gems, gemMax: S.lvl.gems.length, perfect: perfect, heart: heart, bonus: bonus, pts: S.levelPts + bonus, bells: w.rung, bellMax: S.lvl.bells.length, fallen: w.fallen };
      if (S.L === lastL(g.mode)) {
        var endBonus = 3000 + 1000 * S.hearts;
        g.addScore(endBonus); S.res.endBonus = endBonus; S.lit = true;
        S.phase = 'ending'; S.phaseT = 0; S.endT = 0;
        g.sfx('win'); [0, 4, 7, 12, 16].forEach(function (s, k) { TA.tone({ f: TA.note(s, 392), d: 1, type: 'sine', v: 0.12, at: 0.3 + k * 0.12 }); });
        return;
      }
      g.sfx(perfect ? 'power' : 'win');
    } else {
      S.hearts--;
      // where the chain stopped: the last piece that fell
      var lastD = null;
      w.doms.forEach(function (d) { if (d.st === 2 && (!lastD || d.t0 > lastD.t0)) lastD = d; });
      S.stop = lastD ? { x: lastD.x + lastD.dx * DLEN * 0.8, y: lastD.y + lastD.dy * DLEN * 0.8 } : null;
      if (w.ball && w.ball.done && (!lastD || w.ball.tEnd > lastD.t0 + T_FALL)) S.stop = { x: w.ball.x, y: w.ball.y };
      S.fails++;
      S.res = { win: false, bells: w.rung, bellMax: S.lvl.bells.length, over: S.hearts <= 0, fallen: w.fallen, pts: S.levelPts };
      g.sfx('hurt'); g.fx.shake(6, 0.3); g.fx.flash('#ff2e5b', 0.18); g.buzz([30, 30, 50]);
    }
    S.phase = 'result'; S.phaseT = 0;
  }
  function continueOn(g) {
    if (S.phase !== 'result' || S.phaseT < 0.6 || !S.res || S.res.over) return;
    g.sfx('click');
    if (S.res.win) beginLevel(g, nextLevel(g), false);
    else {
      S.rewind = 0.5;
      beginLevel(g, S.lvl, true);
      S.fallenSet = S.fallenSet || [];
    }
  }
  function encore(g) {
    if (S.phase !== 'ending' || S.phaseT < 1.2) return;
    g.sfx('select');
    beginLevel(g, nextLevel(g), false);
  }
  function nextLevel(g) { return S.nextFor === S.L && S.nextLvl ? S.nextLvl : makeLevel(g.mode, S.L + 1, S.seedBase); }
  function finishRun(g) {
    if (S.phase !== 'ending' || S.phaseT < 1.2 || S.overCalled) return;
    S.overCalled = true;
    g.over({ title: 'Path complete!', message: 'You rang every bell on all ' + lastL(g.mode) + ' levels, Grand Run included.', stats: [['Levels', S.stats.levels], ['Bells', S.stats.bells], ['Gems', S.stats.gems]], delay: 300 });
  }
  /* ghost dominoes from the stored solution: always on the first levels, and
     near the stop point after two failed pushes */
  function hintGhosts() {
    var lvl = S.lvl, out = [], i;
    S.rampGhosts = [];
    if (!lvl.ref) return out;
    var near = S.fails >= (S.L <= 5 ? 1 : 2) && S.stop ? S.stop : null;
    if (!lvl.P.ghosts && !near) return out;
    var list = lvl.ref.doms.filter(function (r) {
      for (var k = 0; k < S.lay.doms.length; k++) if (Math.hypot(S.lay.doms[k].x - r.x, S.lay.doms[k].y - r.y) < 11) return false;
      return true;
    });
    if (near) {
      list.sort(function (a, b) { return Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y); });
      list = list.slice(0, 2);
    }
    for (i = 0; i < list.length; i++) out.push(list[i]);
    var rr = lvl.ref.ramps.filter(function (r) { return !S.lay.ramps.some(function (q) { return Math.hypot(q.x - r.x, q.y - r.y) < 30; }); });
    if (near) rr = rr.filter(function (r) { return Math.hypot(r.x - near.x, r.y - near.y) < 120; });
    S.rampGhosts = (lvl.P.ghosts || near) ? rr : [];
    return out;
  }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    bgT += raw;
    S.phaseT += raw;
    S.pulse += raw;
    if (S.msgT > 0) S.msgT -= raw;
    if (S.rewind > 0) S.rewind = Math.max(0, S.rewind - raw);
    if (S.banner) { S.banner.t += raw; if (S.banner.t > 2.2) S.banner = null; }
    if (S.phase === 'build') {
      // make the next level while the board is still, so the next tap has it ready
      if (S.nextFor !== S.L && S.phaseT > 0.4 && !S.drag) { S.nextLvl = makeLevel(g.mode, S.L + 1, S.seedBase); S.nextFor = S.L; }
      if (!S.tip && S.tipQ.length && (!S.banner || S.banner.t > 0.9)) nextTip();
      if (S.tip) { S.tipT -= raw * (S.drag ? 0.5 : 1); if (S.tipT <= 0) nextTip(); }
      // keyboard cursor
      var k = g.keys, ax = 0, ay = 0;
      if (k.ArrowLeft || k.KeyA) ax -= 1; if (k.ArrowRight || k.KeyD) ax += 1;
      if (k.ArrowUp || k.KeyW) ay -= 1; if (k.ArrowDown || k.KeyS) ay += 1;
      if (ax || ay) {
        S.cur.hold += raw;
        var sp = 140 + Math.min(220, S.cur.hold * 260), al = Math.hypot(ax, ay);
        S.cur.x = C(S.cur.x + ax / al * sp * raw, FX0 + 4, FX1 - 4); S.cur.y = C(S.cur.y + ay / al * sp * raw, FY0 + 4, FY1 - 4);
        S.cur.vis = true;
      } else S.cur.hold = 0;
      for (var i = 0; i < S.view.doms.length; i++) if (S.view.doms[i].wob > 0) S.view.doms[i].wob = Math.max(0, S.view.doms[i].wob - raw * 2);
      return;
    }
    if (S.phase === 'run') {
      var w = S.world;
      // slow motion on the domino that rings the last bell
      var want = S.ff ? 3 : 1, slow = false;
      if (S.lastBellT >= 0 && w.t > S.lastBellT - 0.45 && w.t < S.lastBellT + 0.2) { want = 0.22; slow = true; }
      S.sl = TA.lerp(S.sl, slow ? 1 : 0, 1 - Math.exp(-(slow ? 9 : 4) * raw));
      S.ts = TA.lerp(S.ts, want, 1 - Math.exp(-10 * raw));
      S.acc += raw * S.ts;
      var n = 0;
      while (S.acc >= DT && n < 40 && !w.done) { stepWorld(w); S.acc -= DT; n++; }
      if (n >= 40) S.acc = 0;
      if (w.ev.length) { onEvents(g, w.ev); w.ev.length = 0; }
      for (i = 0; i < w.doms.length; i++) if (w.doms[i].wob > 0) w.doms[i].wob = Math.max(0, w.doms[i].wob - raw * 2);
      if (w.done) { S.endT += raw; if (S.endT > (w.rung === S.lvl.bells.length ? 0.7 : 0.5)) { S.endT = 0; endRun(g); } }
      else S.endT = 0;
      return;
    }
    if (S.phase === 'result') {
      if (S.res.over && S.phaseT > 1.6 && !S.overCalled) {
        S.overCalled = true;
        var f = lastL(g.mode), where = S.L > f ? 'Encore ' + (S.L - f) : 'level ' + S.L + ' of ' + f;
        g.over({
          title: S.lit ? 'Encore over' : 'Out of hearts',
          message: (S.lit ? 'You finished the path, then reached ' + where + '.' : 'You reached ' + where + ' (' + stageName(S.L, g.mode) + ').'),
          stats: [['Level', S.L], ['Bells', S.stats.bells], ['Gems', S.stats.gems]],
          delay: 400
        });
      }
      return;
    }
    if (S.phase === 'ending') {
      S.fireT = (S.fireT || 0) - raw;
      if (S.fireT <= 0) {
        S.fireT = 0.28 + Math.random() * 0.25;
        var fx = 40 + Math.random() * (W - 80), fy = TOP + 40 + Math.random() * 120, cols = ['#FFD166', '#F472B6', '#35D9F2', '#A3E635', '#8B5CF6'];
        g.fx.burst(fx, fy, cols[Math.floor(Math.random() * cols.length)], 24, 220, 2.4, 0.9); g.fx.ring(fx, fy, '#ffffff', 46, 0.4);
        TA.tone({ f: TA.note(Math.floor(Math.random() * 10), 784), d: 0.5, type: 'sine', v: 0.06 });
      }
    }
  }
  function idle(g, dt) {
    bgT += dt;
    if (!S) return;
    if (g.state() === 'ready') {
      if (!demo) demo = { lvl: makeLevel('endless', 5, 1), t: 0, w: null };
      if (!demo.w) { demo.w = makeWorld(demo.lvl, demo.lvl.perfect); demo.t = 0; demo.acc = 0; }
      demo.t += dt;
      if (demo.t > 1.2 && demo.w.t === 0) pushStart(demo.w);
      if (demo.w.t > 0 || demo.t > 1.2) {
        demo.acc += dt;
        while (demo.acc >= DT && !demo.w.done) { stepWorld(demo.w); demo.acc -= DT; }
        demo.w.ev.length = 0;
        if (demo.w.done) { demo.end = (demo.end || 0) + dt; if (demo.end > 2) { demo.w = null; demo.end = 0; } }
      }
    }
  }

  /* ---------- drawing ---------- */
  function hull(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cross = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    var lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    up.pop(); lo.pop();
    return lo.concat(up);
  }
  function poly(ctx, p) { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); }
  var DCOL = {
    start: { top: '#FFE7A3', side: '#9a6c12', side2: '#5e420a', edge: '#FFD166' },
    fixed: { top: '#C7B6FF', side: '#4a3596', side2: '#2c1f60', edge: '#8B5CF6' },
    placed: { top: '#B4F6FF', side: '#18788c', side2: '#0d4553', edge: '#35D9F2' },
    ghost: { top: 'rgba(53,217,242,0.0)', side: 'rgba(0,0,0,0)', side2: 'rgba(0,0,0,0)', edge: '#35D9F2' }
  };
  function domPts(x, y, a, phi, dx, dy) {
    var nx = Math.cos(a), ny = Math.sin(a), px = -ny, py = nx, base = [], top = [];
    var sx = dx * DLEN * Math.sin(phi), sy = dy * DLEN * Math.sin(phi) - ZH * Math.cos(phi);
    for (var s1 = -1; s1 <= 1; s1 += 2) for (var s2 = -1; s2 <= 1; s2 += 2) {
      var bx = x + px * HW * s1 + nx * HT * s2, by = y + py * HW * s1 + ny * HT * s2;
      base.push([bx, by]); top.push([bx + sx, by + sy]);
    }
    return { base: base, top: [top[0], top[1], top[3], top[2]] };
  }
  function drawDom(ctx, x, y, a, phi, dx, dy, kind, hi) {
    var c = DCOL[kind], P = domPts(x, y, a, phi, dx, dy), hp = hull(P.base.concat(P.top));
    var flat = Math.sin(phi);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x + 2 + dx * DLEN * 0.5 * flat, y + 3 + dy * DLEN * 0.5 * flat, 4 + flat * DLEN * 0.5, HW + 1, a, 0, 6.283); ctx.fill();
    var gr = ctx.createLinearGradient(x, y - ZH, x, y + 4);
    gr.addColorStop(0, c.side); gr.addColorStop(1, c.side2);
    ctx.fillStyle = gr; poly(ctx, hp); ctx.fill();
    ctx.strokeStyle = c.edge; ctx.globalAlpha = hi ? 1 : 0.75; ctx.lineWidth = hi ? 2 : 1.2; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = c.top; poly(ctx, P.top); ctx.fill();
    // pips on the broad face, seen once it lies down
    if (flat > 0.5) {
      ctx.globalAlpha = (flat - 0.5) * 1.6;
      ctx.fillStyle = kind === 'start' ? '#3d2a05' : '#071a24';
      for (var k = 1; k <= 2; k++) {
        var f = k / 3;
        ctx.beginPath(); ctx.arc(x + dx * DLEN * flat * f, y + dy * DLEN * flat * f - ZH * Math.cos(phi) * f, 1.8, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      // a pip on the visible face while standing
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(x + dx * 0, y - ZH * 0.5, 1.5, 0, 6.283); ctx.fill();
    }
  }
  function domPhi(d, t) {
    if (d.st === 0) return d.wob > 0 ? 0.16 * Math.sin(bgT * 34) * d.wob : 0;
    if (d.st === 2) return PI / 2;
    var p = C((t - d.t0) / T_FALL, 0, 1);
    return PI / 2 * p * p;
  }
  function drawBell(ctx, b, t) {
    var rung = b.rung, age = rung ? t - b.t : 0, sw = rung ? Math.sin(age * 14) * Math.exp(-age * 2.2) * 0.5 : Math.sin(bgT * 2 + b.x) * 0.04;
    var x = b.x, y = b.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 2, 11, 5, 0, 0, 6.283); ctx.fill();
    if (!rung) {
      var pu = 0.5 + 0.5 * Math.sin(bgT * 3);
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.25 + 0.3 * pu) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y, 14 + pu * 4, 7 + pu * 2, 0, 0, 6.283); ctx.stroke();
    }
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 30); ctx.stroke();
    ctx.save(); ctx.translate(x, y - 30); ctx.rotate(sw);
    if (rung) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, 0, 12, 34, '#FFD166', 0.5 * Math.exp(-age * 0.6) + 0.15); ctx.restore(); }
    var gr = ctx.createLinearGradient(-10, 0, 10, 0);
    gr.addColorStop(0, rung ? '#c98d16' : '#7a5a18'); gr.addColorStop(0.45, rung ? '#FFF1BF' : '#d8b25a'); gr.addColorStop(1, rung ? '#d99a1e' : '#6e5016');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(-11, 18); ctx.quadraticCurveTo(-10, 1, 0, 0); ctx.quadraticCurveTo(10, 1, 11, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rung ? '#FFD166' : '#a8822c'; ctx.beginPath(); ctx.ellipse(0, 18, 11, 3, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#3a2a08'; ctx.beginPath(); ctx.arc(Math.sin(sw * 2) * 3, 21, 2.6, 0, 6.283); ctx.fill();
    ctx.restore();
    if (rung && age < 0.9) {
      ctx.strokeStyle = 'rgba(255,240,190,' + (0.9 - age) + ')'; ctx.lineWidth = 2;
      for (var k = 0; k < 3; k++) { var rr = 16 + age * 60 + k * 9; ctx.beginPath(); ctx.arc(x, y - 20, rr, -PI * 0.85, -PI * 0.15); ctx.stroke(); }
    }
  }
  function drawGem(ctx, gm, t) {
    if (gm.got) return;
    var bob = Math.sin(bgT * 3 + gm.x * 0.1) * 2, sp = Math.cos(bgT * 2.4 + gm.y), x = gm.x, y = gm.y - 12 + bob;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(gm.x + 1, gm.y + 1, 7, 3, 0, 0, 6.283); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, x, y, 20, '#F472B6', 0.45); ctx.restore();
    var wdt = 3 + 6 * Math.abs(sp);
    ctx.fillStyle = sp > 0 ? '#F472B6' : '#d9488f';
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + wdt, y - 2); ctx.lineTo(x, y + 9); ctx.lineTo(x - wdt, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd0e8'; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + wdt * 0.5, y - 2); ctx.lineTo(x, y); ctx.lineTo(x - wdt * 0.5, y - 2); ctx.closePath(); ctx.fill();
  }
  function drawBall(ctx, b) {
    if (b.lost) { b.fall = Math.min(1, (b.fall || 0) + 0.03); if (b.fall >= 1) return; }
    var sc = b.lost ? 1 - b.fall : 1, x = b.x, y = b.y - BALL_R * sc + (b.lost ? b.fall * 10 : 0);
    if (b.trail.length > 1 && !b.lost) {
      ctx.strokeStyle = 'rgba(163,230,53,0.25)'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(b.trail[0].x, b.trail[0].y); for (var i = 1; i < b.trail.length; i++) ctx.lineTo(b.trail[i].x, b.trail[i].y); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 2, BALL_R * sc, BALL_R * 0.5 * sc, 0, 0, 6.283); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, x, y, 22 * sc, '#A3E635', 0.4); ctx.restore();
    var gr = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, BALL_R * sc);
    gr.addColorStop(0, '#f2ffd0'); gr.addColorStop(0.45, '#A3E635'); gr.addColorStop(1, '#3d6610');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, BALL_R * sc, 0, 6.283); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, BALL_R * sc, 0, 6.283); ctx.clip();
    ctx.strokeStyle = 'rgba(30,60,10,0.6)'; ctx.lineWidth = 2;
    var o = Math.sin(b.rot) * BALL_R * sc;
    ctx.beginPath(); ctx.ellipse(x + o * 0.3, y, Math.abs(Math.cos(b.rot)) * BALL_R * sc + 0.5, BALL_R * sc, 0, 0, 6.283); ctx.stroke();
    ctx.restore();
  }
  function drawRamp(ctx, r, ghost) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(Math.atan2(r.ay, r.ax));
    var L = r.len, Wd = r.wid;
    if (ghost) {
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(bgT * 5);
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2; ctx.strokeRect(-L / 2, -Wd / 2, L, Wd); ctx.setLineDash([]);
      ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(-L / 2 + 3, -Wd / 2 + 4, L, Wd);
    var gr = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
    gr.addColorStop(0, '#5b4520'); gr.addColorStop(0.5, '#8a6a30'); gr.addColorStop(1, '#5b4520');
    ctx.fillStyle = gr; TA.rrect(ctx, -L / 2, -Wd / 2, L, Wd, 4); ctx.fill();
    ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(40,26,6,0.6)'; ctx.lineWidth = 1.2;
    for (var u = -L / 2 + 8; u < L / 2; u += 9) { ctx.beginPath(); ctx.moveTo(u, -Wd / 2 + 2); ctx.lineTo(u, Wd / 2 - 2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,209,102,0.55)';
    [-Wd / 2 + 4, Wd / 2 - 6].forEach(function (v) { ctx.fillRect(-L / 2 + 2, v, L - 4, 2); });
    ctx.restore();
  }
  function renderStatic(lvl, st) {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), stg = STAGES[st], i;
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, col) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, r); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(W * 0.2, H * 0.25, 260, hexA(stg.col, 0.12)); blob(W * 0.85, H * 0.75, 280, hexA(stg.col2, 0.12));
    // the board
    x.save();
    x.shadowColor = hexA(stg.col, 0.35); x.shadowBlur = 18;
    x.fillStyle = '#111522'; TA.rrect(x, FX0 - 4, FY0 - 4, FX1 - FX0 + 8, FY1 - FY0 + 8, 14); x.fill();
    x.restore();
    x.strokeStyle = hexA(stg.col, 0.35); x.lineWidth = 1.5; TA.rrect(x, FX0 - 4, FY0 - 4, FX1 - FX0 + 8, FY1 - FY0 + 8, 14); x.stroke();
    x.save(); TA.rrect(x, FX0, FY0, FX1 - FX0, FY1 - FY0, 10); x.clip();
    var fg = x.createLinearGradient(0, FY0, 0, FY1); fg.addColorStop(0, '#121830'); fg.addColorStop(1, '#0e1222');
    x.fillStyle = fg; x.fillRect(FX0, FY0, FX1 - FX0, FY1 - FY0);
    // terraces: higher steps are lighter, with a front face toward you
    var tc = ['#121830', '#1a2244', '#232d58'];
    lvl.terr.slice().sort(function (a, b) { return a.lv - b.lv; }).forEach(function (t) {
      x.fillStyle = tc[Math.min(2, t.lv)]; x.fillRect(t.x, t.y, t.w, t.h);
    });
    drawGrid(x);
    lvl.terr.slice().sort(function (a, b) { return a.lv - b.lv; }).forEach(function (t) {
      var y = t.y + t.h;
      if (y >= FY1 - 1) return;
      var fh = 9;
      var g3 = x.createLinearGradient(0, y, 0, y + fh); g3.addColorStop(0, '#0a0d1e'); g3.addColorStop(1, 'rgba(10,13,30,0.2)');
      x.fillStyle = g3; x.fillRect(t.x, y, t.w, fh);
      x.strokeStyle = hexA('#A3E635', 0.5); x.lineWidth = 1.5; x.beginPath(); x.moveTo(t.x, y); x.lineTo(t.x + t.w, y); x.stroke();
      x.fillStyle = hexA('#A3E635', 0.35);
      for (var cx = t.x + 18; cx < t.x + t.w; cx += 40) { x.beginPath(); x.moveTo(cx - 5, y + 2); x.lineTo(cx + 5, y + 2); x.lineTo(cx, y + 7); x.closePath(); x.fill(); }
    });
    // pits: the far inner wall shows
    lvl.pits.forEach(function (p) {
      var g4 = x.createLinearGradient(0, p.y, 0, p.y + p.h);
      g4.addColorStop(0, '#05060c'); g4.addColorStop(1, '#020205');
      x.fillStyle = g4; x.fillRect(p.x, p.y, p.w, p.h);
      x.fillStyle = '#1a1f3e'; x.fillRect(p.x, p.y, p.w, Math.min(10, p.h * 0.25));
      x.fillStyle = 'rgba(255,255,255,0.05)';
      for (var k = 0; k < 14; k++) x.fillRect(p.x + ((k * 53) % Math.max(1, p.w)), p.y + 14 + ((k * 31) % Math.max(1, p.h - 16)), 1.5, 1.5);
      x.strokeStyle = p.ditch ? hexA('#A3E635', 0.55) : hexA('#FFD166', 0.55); x.lineWidth = 1.5; x.setLineDash([6, 5]);
      x.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1); x.setLineDash([]);
    });
    x.restore();
    // walls: raised blocks
    lvl.walls.forEach(function (q) {
      var L = Math.hypot(q.x2 - q.x1, q.y2 - q.y1), ux = (q.x2 - q.x1) / L, uy = (q.y2 - q.y1) / L, px = -uy * WALL_T, py = ux * WALL_T, hz = 12;
      var b = [[q.ex1 + px, q.ey1 + py], [q.ex2 + px, q.ey2 + py], [q.ex2 - px, q.ey2 - py], [q.ex1 - px, q.ey1 - py]];
      var tp = b.map(function (p) { return [p[0], p[1] - hz]; });
      x.fillStyle = 'rgba(0,0,0,0.4)'; poly(x, b.map(function (p) { return [p[0] + 4, p[1] + 4]; })); x.fill();
      x.fillStyle = '#1d2450'; poly(x, hull(b.concat(tp))); x.fill();
      x.fillStyle = '#3a4a9a'; poly(x, tp); x.fill();
      x.strokeStyle = '#7aa6ff'; x.lineWidth = 1.2; poly(x, tp); x.stroke();
    });
    return c;
  }
  function drawGrid(x) {
    x.strokeStyle = 'rgba(120,140,255,0.06)'; x.lineWidth = 1;
    for (var gx = FX0; gx <= FX1; gx += 24) { x.beginPath(); x.moveTo(gx, FY0); x.lineTo(gx, FY1); x.stroke(); }
    for (var gy = FY0; gy <= FY1; gy += 24) { x.beginPath(); x.moveTo(FX0, gy); x.lineTo(FX1, gy); x.stroke(); }
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var motes = null;
  function drawSweep(ctx) {
    var ph = (bgT % 9) / 9, x = -200 + ph * (W + 400);
    if (ph > 0.6) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var gr = ctx.createLinearGradient(x - 90, 0, x + 90, 0);
    gr.addColorStop(0, 'rgba(120,140,255,0)'); gr.addColorStop(0.5, 'rgba(120,140,255,0.045)'); gr.addColorStop(1, 'rgba(120,140,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(FX0, FY0, FX1 - FX0, FY1 - FY0);
    ctx.restore();
  }
  function drawMotes(ctx) {
    if (!motes) { var r = TA.rng(5); motes = []; for (var i = 0; i < 26; i++) motes.push({ x: r() * W, y: r() * H, s: 0.5 + r() * 1.4, v: 4 + r() * 8, p: r() * 6 }); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < motes.length; k++) {
      var m = motes[k], y = (m.y - bgT * m.v) % H; if (y < 0) y += H;
      ctx.globalAlpha = 0.18 + 0.15 * Math.sin(bgT + m.p);
      ctx.fillStyle = k % 3 ? '#9fb4ff' : '#ffd8f0';
      ctx.beginPath(); ctx.arc(m.x + Math.sin(bgT * 0.3 + m.p) * 6, y, m.s, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  function drawWorld(ctx, w, build) {
    var i, t = w.t, items = [];
    for (i = 0; i < w.ramps.length; i++) drawRamp(ctx, w.ramps[i], false);
    if (build) {
      (S.rampGhosts || []).forEach(function (r) { drawRamp(ctx, r, true); });
      // links: the pieces that can knock each other over
      ctx.save();
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (i = 0; i < S.links.length; i++) {
        var L = S.links[i], a = L[0], b = L[1];
        ctx.strokeStyle = L[2] === 'bell' ? 'rgba(255,209,102,0.55)' : L[2] === 'gem' ? 'rgba(244,114,182,0.55)' : 'rgba(163,230,53,0.38)';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.restore();
      // where the ball would roll
      S.aims.forEach(function (am) {
        ctx.save(); ctx.strokeStyle = am.lost ? 'rgba(255,107,139,0.75)' : 'rgba(163,230,53,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([3, 6]); ctx.lineDashOffset = -bgT * 20;
        ctx.beginPath(); ctx.moveTo(am.pts[0].x, am.pts[0].y); for (var k = 1; k < am.pts.length; k++) ctx.lineTo(am.pts[k].x, am.pts[k].y); ctx.stroke(); ctx.setLineDash([]);
        var e = am.pts[am.pts.length - 1];
        ctx.fillStyle = am.hit ? '#A3E635' : '#ff6b8b'; ctx.beginPath(); ctx.arc(e.x, e.y, 3.5, 0, 6.283); ctx.fill();
        ctx.restore();
      });
    }
    for (i = 0; i < w.doms.length; i++) items.push({ y: w.doms[i].y, k: 0, o: w.doms[i] });
    for (i = 0; i < w.bells.length; i++) items.push({ y: w.bells[i].y, k: 1, o: w.bells[i] });
    for (i = 0; i < w.gems.length; i++) items.push({ y: w.gems[i].y, k: 2, o: w.gems[i] });
    if (w.ball) items.push({ y: w.ball.y, k: 3, o: w.ball });
    items.sort(function (a, b) { return a.y - b.y; });
    var sel = S && S.drag && S.drag.mode === 'dom' ? S.drag.d : null, rw = build && S.rewind > 0 ? S.rewind / 0.5 : 0;
    for (i = 0; i < items.length; i++) {
      var it = items[i], o = it.o;
      if (it.k === 0) {
        var phi = domPhi(o, t), dx = o.dx, dy = o.dy;
        if (o.st === 0 && o.wob > 0) { dx = o.ny * o.wobS; dy = -o.nx * o.wobS; dx = o.nx; dy = o.ny; }
        if (rw > 0 && S.fallenSet) {
          var src = o.src || null, wasDown = false;
          for (var f = 0; f < S.fallenSet.length; f++) { var fs = S.fallenSet[f]; if ((src && fs === src) || (!src && Math.abs(fs.x - o.x) < 0.01 && Math.abs(fs.y - o.y) < 0.01)) { wasDown = true; break; } }
          if (wasDown) { phi = PI / 2 * rw * rw; dx = o.nx; dy = o.ny; }
        }
        drawDom(ctx, o.x, o.y, o.a, phi, dx, dy, o.kind, sel && o.src === sel);
        if (o.kind === 'start' && build) drawPushArrow(ctx, o);
        if (build && o.linkDots) for (var ld = 0; ld < o.linkDots.length; ld++) linkDot(ctx, o.linkDots[ld]);
      } else if (it.k === 1) drawBell(ctx, o, t);
      else if (it.k === 2) drawGem(ctx, o, t);
      else drawBall(ctx, o);
    }
  }
  function linkDot(ctx, p) {
    ctx.fillStyle = 'rgba(6,10,20,0.75)'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, 6.283); ctx.fill();
  }
  function drawPushArrow(ctx, d) {
    var p = 0.5 + 0.5 * Math.sin(bgT * 4), bx = d.x - d.nx * (16 + p * 4), by = d.y - d.ny * (16 + p * 4) - 8;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(d.a);
    ctx.fillStyle = 'rgba(255,209,102,' + (0.55 + 0.35 * p) + ')';
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-3, -6); ctx.lineTo(-3, -2.5); ctx.lineTo(-10, -2.5); ctx.lineTo(-10, 2.5); ctx.lineTo(-3, 2.5); ctx.lineTo(-3, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawGhost(ctx, gd, a, col, hint) {
    var P = domPts(gd.x, gd.y, a, 0, 0, 0), hp = hull(P.base.concat(P.top));
    if (hint) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, gd.x, gd.y - 8, 26, '#35D9F2', 0.35 + 0.2 * Math.sin(bgT * 5)); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = (hint ? 0.7 : 0.45) + 0.3 * Math.sin(bgT * 5);
    ctx.setLineDash([3, 3]); ctx.strokeStyle = col || '#35D9F2'; ctx.lineWidth = 1.6; poly(ctx, hp); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = hexA(col || '#35D9F2', 0.12); poly(ctx, hp); ctx.fill();
    ctx.restore();
  }
  function draw(g, ctx) {
    var lvl = S.lvl, st = stageOf(S.L, g.mode);
    if (g.state() === 'ready' && demo && demo.w) { lvl = demo.lvl; st = 0; }
    var key = lvl.seed + ':' + lvl.L + ':' + st + ':' + (lvl.att || 0) + (lvl === S.lvl ? '' : 'd');
    if (staticFor !== key) { staticCache = renderStatic(lvl, st); staticFor = key; }
    ctx.drawImage(staticCache, 0, 0);
    drawSweep(ctx);
    drawMotes(ctx);
    if (g.state() === 'ready' && demo && demo.w) { drawWorld(ctx, demo.w, false); return; }
    var build = S.phase === 'build', w = build ? S.view : S.world || S.view;
    if (build) {
      var gh = hintGhosts();
      gh.forEach(function (r) { drawGhost(ctx, r, r.a, '#7df3ff', true); });
      if (lvl.P.ghosts && gh.length && S.L === 1) drawFinger(ctx, gh[0]);
    }
    drawWorld(ctx, w, build);
    if (build) {
      // where the last chain stopped
      if (S.stop) {
        var p = 0.5 + 0.5 * Math.sin(bgT * 5);
        ctx.strokeStyle = 'rgba(255,107,139,' + (0.4 + 0.4 * p) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(S.stop.x, S.stop.y, 14 + p * 5, 0, 6.283); ctx.stroke();
      }
      var dr = S.drag;
      if (dr && dr.mode === 'dom' && dr.rot) {
        ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(dr.d.x, dr.d.y, 28, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      }
      // ghost of the next piece under a mouse, a finger or the keyboard cursor
      var hv = S.cur.vis ? S.cur : S.hover;
      if (hv && hv.y > FY0 && hv.y < FY1 && !(dr && (dr.rot || dr.line))) {
        if (S.tool === 'ramp') { var rp = rampFromTap(lvl, hv.x, hv.y); if (rp) drawRamp(ctx, rp, true); }
        else if (!nearestPlaced(hv.x, hv.y, 15) && left() > 0) {
          var ok = validDom(lvl, S.lay, hv.x, hv.y, null);
          drawGhost(ctx, hv, autoAngle(hv.x, hv.y), ok ? '#9ff3ff' : '#ff6b8b');
        }
      }
      if (S.cur.vis) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(S.cur.x, S.cur.y, 16, 0, 6.283); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(S.cur.x - 22, S.cur.y); ctx.lineTo(S.cur.x - 10, S.cur.y); ctx.moveTo(S.cur.x + 10, S.cur.y); ctx.lineTo(S.cur.x + 22, S.cur.y);
        ctx.moveTo(S.cur.x, S.cur.y - 22); ctx.lineTo(S.cur.x, S.cur.y - 10); ctx.moveTo(S.cur.x, S.cur.y + 10); ctx.lineTo(S.cur.x, S.cur.y + 22); ctx.stroke();
      }
    } else if (S.phase === 'run' && S.sl > 0.02 && S.lastBell) {
      // spotlight on the last bell during the slow motion
      var b = S.lastBell, gr = ctx.createRadialGradient(b.x, b.y - 14, 34, b.x, b.y - 14, 260);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(2,3,10,' + (0.72 * S.sl) + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, TOP, W, FB - TOP);
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.7 * S.sl) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y - 16, 26 + Math.sin(bgT * 8) * 3, 0, 6.283); ctx.stroke();
    }
  }
  function drawFinger(ctx, gd) {
    var t = (bgT % 1.6) / 1.6, down = t > 0.45 && t < 0.65, x = gd.x + 14, y = gd.y + 18 - (down ? 0 : 6) + (t < 0.45 ? (0.45 - t) * 30 : 0);
    ctx.save(); ctx.globalAlpha = 0.85;
    if (down) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gd.x, gd.y, 10 + (t - 0.45) * 60, 0, 6.283); ctx.stroke(); }
    ctx.fillStyle = '#f3f5ff'; ctx.strokeStyle = '#0b0e1c'; ctx.lineWidth = 1.5;
    TA.rrect(ctx, x - 5, y - 14, 10, 22, 5); ctx.fill(); ctx.stroke();
    TA.rrect(ctx, x - 7, y + 2, 16, 14, 6); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function heartIcon(ctx, x, y, s, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y + 6 * s); ctx.bezierCurveTo(x - 10 * s, y - 2 * s, x - 5 * s, y - 10 * s, x, y - 4 * s); ctx.bezierCurveTo(x + 5 * s, y - 10 * s, x + 10 * s, y - 2 * s, x, y + 6 * s); ctx.fill();
  }
  function domIcon(ctx, x, y, col) {
    ctx.fillStyle = col; TA.rrect(ctx, x - 4, y - 8, 8, 16, 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 3, y - 0.5, 6, 1);
    ctx.beginPath(); ctx.arc(x, y - 4, 1.2, 0, 6.283); ctx.arc(x, y + 4, 1.2, 0, 6.283); ctx.fill();
  }
  function drawHud(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, TOP);
    gr.addColorStop(0, 'rgba(10,12,28,0.98)'); gr.addColorStop(1, 'rgba(8,10,22,0.92)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, TOP);
    var stg = STAGES[stageOf(S.L, g.mode)];
    ctx.fillStyle = hexA(stg.col, 0.35); ctx.fillRect(0, TOP - 1, W, 1);
    for (var i = 0; i < 3; i++) {
      var on = i < S.hearts;
      if (on && S.hearts === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(bgT * 5));
      heartIcon(ctx, 18 + i * 22, 22, 0.9, on ? '#ff4f7b' : 'rgba(255,255,255,0.15)');
      ctx.globalAlpha = 1;
    }
    var f = lastL(g.mode);
    TA.text(ctx, S.L > f ? 'ENCORE ' + (S.L - f) : S.L === f ? 'GRAND RUN' : 'LEVEL ' + S.L + ' / ' + f, W / 2, 18, 14, '#ffffff', 'center', '900');
    var bl = S.lvl.bells.length, rung = S.phase === 'build' ? 0 : (S.world ? S.world.rung : 0);
    TA.text(ctx, (S.phase === 'build' ? 'Ring ' + (bl === 1 ? 'the bell' : 'all ' + bl + ' bells') : 'Bells ' + rung + ' / ' + bl) + (S.lvl.gems.length ? '  ·  ' + S.lvl.gems.length + ' gem' + (S.lvl.gems.length > 1 ? 's' : '') : ''), W / 2, 40, 12, stg.col, 'center', '800');
    // pieces in hand
    var x = W - 16;
    TA.text(ctx, '×' + left(), x, 24, 17, left() > 0 ? '#ffffff' : '#ff8fab', 'right', '900');
    ctx.font = '900 17px system-ui, -apple-system, "Segoe UI", sans-serif';
    var tw = ctx.measureText('×' + left()).width;
    domIcon(ctx, x - tw - 9, 24, '#35D9F2');
    if (S.lvl.ramps) {
      TA.text(ctx, 'ramp ×' + rampsLeft(), x, 45, 11, rampsLeft() > 0 ? '#FFD166' : '#8f9ac6', 'right', '800');
    }
  }
  function btn(ctx, b, label, sub, colA, colB, active, pulse) {
    if (pulse) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.7, colB, 0.12 + 0.18 * pulse); ctx.restore(); }
    var gr = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    gr.addColorStop(0, colA); gr.addColorStop(1, colB);
    ctx.fillStyle = active ? gr : 'rgba(255,255,255,0.07)'; TA.rrect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = active ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.2; ctx.stroke();
    TA.text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 - (sub ? 7 : 0), 16, active ? '#06102a' : '#dfe5ff', 'center', '900');
    if (sub) TA.text(ctx, sub, b.x + b.w / 2, b.y + b.h / 2 + 11, 10, active ? '#122a48' : '#8f9ac6', 'center', '800');
  }
  function drawBand(g, ctx) {
    var gr = ctx.createLinearGradient(0, FB, 0, H);
    gr.addColorStop(0, 'rgba(8,10,22,0.94)'); gr.addColorStop(1, 'rgba(10,12,28,0.99)');
    ctx.fillStyle = gr; ctx.fillRect(0, FB, W, BAND);
    ctx.fillStyle = 'rgba(255,209,102,0.2)'; ctx.fillRect(0, FB, W, 1);
    S.btns = [];
    if (g.state() !== 'play') return;
    var y = FB + 12, h = 54;
    if (S.phase === 'build') {
      var b1 = { id: 'undo', x: 10, y: y, w: 92, h: h }, b2 = { id: S.lvl.ramps ? 'tool' : 'clear', x: 110, y: y, w: 118, h: h }, b3 = { id: 'push', x: 236, y: y, w: 154, h: h };
      btn(ctx, b1, '↶ Undo', null, '#4D8DFF', '#35D9F2', false, 0);
      if (S.lvl.ramps) btn(ctx, b2, S.tool === 'ramp' ? 'Ramp ✓' : 'Ramp', S.tool === 'ramp' ? 'tap a gap or edge' : rampsLeft() + ' left', '#FFD166', '#ffb347', S.tool === 'ramp', S.tool !== 'ramp' && rampsLeft() > 0 && S.lay.ramps.length === 0 ? 0.5 + 0.5 * Math.sin(bgT * 4) : 0);
      else btn(ctx, b2, 'Clear', null, '#F472B6', '#8B5CF6', false, 0);
      var ready = left() === 0 || S.lvl.bells.every(function (b) { return S.view.bells[S.lvl.bells.indexOf(b)].reached; });
      btn(ctx, b3, 'PUSH ▶', null, '#FFD166', '#ffb347', true, ready ? 0.5 + 0.5 * Math.sin(bgT * 5) : 0.15);
      S.btns.push(b1, b2, b3);
    } else if (S.phase === 'run') {
      TA.text(ctx, S.ff ? 'Fast ▶▶' : 'Hold to speed up', W / 2, y + h / 2, 13, '#8f9ac6', 'center', '700');
    }
  }
  function wrap(ctx, str, maxW, size, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    return lines;
  }
  function tipTarget(k) {
    var l = S.lvl;
    if (k === 'gem' && l.gems[0]) return { x: l.gems[0].x, y: l.gems[0].y - 10 };
    if (k === 'split' && l.bells[1]) return { x: l.bells[1].x, y: l.bells[1].y - 18 };
    if (k === 'wall' && l.walls[0]) return { x: (l.walls[0].x1 + l.walls[0].x2) / 2, y: (l.walls[0].y1 + l.walls[0].y2) / 2 - 6 };
    if ((k === 'steps' || k === 'up') && l.edges[0]) return { x: W / 2, y: l.edges[0].y };
    if (k === 'pit' || k === 'ditch') { var p = l.pits.filter(function (q) { return !!q.ditch === (k === 'ditch'); })[0]; if (p) return { x: p.x + p.w / 2, y: p.y + p.h / 2 }; }
    if (k === 'ball' && l.ball) return { x: l.ball.x, y: l.ball.y - 8 };
    if ((k === 'basics' || k === 'corner') && l.ref.doms[0]) return { x: l.ref.doms[0].x, y: l.ref.doms[0].y - 8 };
    return null;
  }
  function drawTip(g, ctx) {
    if (!S.tip || S.phase !== 'build') return;
    var T = TIPS[S.tip], a = C(S.tipT / 0.4, 0, 1) * C((6 - S.tipT) * 4, 0, 1);
    if (a <= 0.01) return;
    var lines = wrap(ctx, T.s, W - 64, 13, '700'), h = 30 + lines.length * 17;
    var tg = tipTarget(S.tip), y = TOP + 8;
    // sit where it hides the fewest pieces (and never the target)
    var busy = function (y0) {
      var n = 0, l = S.lvl, all = [l.start].concat(l.fixed, l.bells, l.gems, l.ref.doms, S.lay.doms);
      for (var q = 0; q < all.length; q++) if (all[q].y > y0 - 8 && all[q].y < y0 + h + 26) n += all[q] === l.start ? 5 : 1;
      if (tg && tg.y > y0 - 10 && tg.y < y0 + h + 30) n += 50;
      return n;
    };
    if (busy(FB - h - 10) < busy(y)) y = FB - h - 10;
    var hv = S.drag ? { x: S.drag.sx, y: S.drag.sy } : S.cur.vis ? S.cur : S.hover;
    if (hv && hv.y > y - 20 && hv.y < y + h + 20) a *= 0.22; // out of the way while you work under it
    ctx.save(); ctx.globalAlpha = a;
    if (tg) {
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); ctx.lineDashOffset = -bgT * 20;
      var ay = y < tg.y ? y + h : y;
      ctx.beginPath(); ctx.moveTo(W / 2, ay); ctx.lineTo(tg.x, tg.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(tg.x, tg.y, 16 + Math.sin(bgT * 6) * 2, 0, 6.283); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(12,14,36,0.95)'; TA.rrect(ctx, 16, y, W - 32, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    TA.text(ctx, T.t, 32, y + 16, 12, '#FFD166', 'left', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], 32, y + 33 + i * 17, 13, '#e8ecff', 'left', '700');
    ctx.restore();
  }
  function drawBanner(g, ctx) {
    var b = S.banner;
    if (!b) return;
    var t = b.t, a = C(t * 5, 0, 1) * C((2.2 - t) * 3, 0, 1), y = (TOP + FB) / 2 - 30;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(6,8,20,0.7)'; ctx.fillRect(0, y - 40, W, 78);
    var sc = 1 + Math.max(0, 0.25 - t) * 1.5;
    TA.text(ctx, b.big, W / 2, y - 6, Math.round(34 * sc), '#ffffff', 'center', '900');
    TA.text(ctx, b.small, W / 2, y + 24, 14, STAGES[stageOf(S.L, g.mode)].col, 'center', '800');
    ctx.restore();
  }
  function card(ctx, cy, ch, col) {
    ctx.fillStyle = 'rgba(4,5,14,0.55)'; ctx.fillRect(0, TOP, W, FB - TOP);
    ctx.fillStyle = 'rgba(16,19,44,0.97)'; TA.rrect(ctx, 26, cy, W - 52, ch, 18); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
  }
  function drawResult(g, ctx) {
    var R = S.res, k = TA.ease(S.phaseT / 0.35);
    ctx.save(); ctx.globalAlpha = k;
    var ch = R.win ? 290 : R.over ? 120 : 230, cy = 170 + (1 - k) * 24;
    card(ctx, cy, ch, R.win ? 'rgba(255,209,102,0.6)' : 'rgba(255,79,123,0.6)');
    var y = cy + 38;
    if (R.win) {
      TA.text(ctx, R.perfect ? 'Perfect path!' : (S.L === lastL(g.mode) - 1 ? 'Ready for the Grand Run' : 'Every bell rang!'), W / 2, y, 26, R.perfect ? '#F472B6' : '#FFD166', 'center', '900');
      y += 34;
      TA.text(ctx, R.fallen + (R.fallen === 1 ? ' domino' : ' dominoes') + ' toppled', W / 2, y, 14, '#c9d2f5', 'center', '700'); y += 22;
      TA.text(ctx, (R.gemMax ? 'Gems ' + R.gems + ' / ' + R.gemMax + '   ·   ' : '') + 'Spare dominoes ' + R.spare, W / 2, y, 14, '#c9d2f5', 'center', '700'); y += 30;
      TA.text(ctx, 'Clear bonus +' + R.bonus, W / 2, y, 16, '#ffffff', 'center', '800'); y += 22;
      TA.text(ctx, '(+100 per spare domino' + (R.perfect ? ', +300 all gems' : '') + ')', W / 2, y, 11, '#8f9ac6', 'center', '700'); y += 30;
      TA.text(ctx, '+' + R.pts + ' points this level', W / 2, y, 18, '#FFD166', 'center', '900'); y += 26;
      if (R.heart) TA.text(ctx, 'All gems: a heart back!', W / 2, y, 14, '#ff7aa0', 'center', '800');
      else if (R.gemMax && !R.perfect) TA.text(ctx, 'Take every gem for +300 and a heart back', W / 2, y, 12, '#c58bb0', 'center', '700');
      if (S.phaseT > 0.6) { ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(S.phaseT * 5)); TA.text(ctx, 'Tap for the next level', W / 2, cy + ch - 26, 15, '#35D9F2', 'center', '800'); }
    } else {
      TA.text(ctx, R.over ? 'Out of hearts' : 'The chain stopped', W / 2, y, 26, '#ff6b95', 'center', '900');
      y += 34;
      TA.text(ctx, R.bells + ' of ' + R.bellMax + ' bell' + (R.bellMax > 1 ? 's' : '') + ' rang, ' + R.fallen + (R.fallen === 1 ? ' domino fell' : ' dominoes fell'), W / 2, y, 14, '#c9d2f5', 'center', '700'); y += 26;
      if (!R.over) {
        TA.text(ctx, '−1 heart. Your dominoes stay where they are.', W / 2, y, 13, '#ffb0c4', 'center', '700'); y += 20;
        TA.text(ctx, 'The red ring shows where it stopped.', W / 2, y, 13, '#8f9ac6', 'center', '700'); y += 20;
        if (S.fails >= (S.L <= 5 ? 1 : 2)) TA.text(ctx, 'Hint: dashed dominoes show what is missing.', W / 2, y, 13, '#9ff3ff', 'center', '700');
        if (S.phaseT > 0.6) { ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(S.phaseT * 5)); TA.text(ctx, 'Tap to fix it and push again', W / 2, cy + ch - 24, 15, '#ffb0c4', 'center', '800'); }
      }
    }
    ctx.restore();
  }
  function drawEnding(g, ctx) {
    var k = TA.ease(S.phaseT / 0.6);
    ctx.save(); ctx.globalAlpha = k;
    var cy = 150 + (1 - k) * 30, ch = 320;
    card(ctx, cy, ch, 'rgba(255,209,102,0.75)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, W / 2, cy + 56, 150, '#FFD166', 0.3 + 0.1 * Math.sin(S.phaseT * 3)); ctx.restore();
    var sc = 1 + Math.max(0, 0.4 - S.phaseT) * 1.2;
    TA.text(ctx, 'PATH COMPLETE', W / 2, cy + 52, Math.round(34 * sc), '#FFE29A', 'center', '900');
    TA.text(ctx, 'Every bell on all ' + lastL(g.mode) + ' levels rang.', W / 2, cy + 90, 14, '#e8ecff', 'center', '700');
    TA.text(ctx, 'Ending bonus +' + S.res.endBonus, W / 2, cy + 124, 18, '#ffffff', 'center', '800');
    TA.text(ctx, '3,000 + 1,000 per heart left', W / 2, cy + 146, 12, '#8f9ac6', 'center', '700');
    TA.text(ctx, S.stats.bells + ' bells · ' + S.stats.gems + ' gems · ' + S.stats.perfects + ' perfect', W / 2, cy + 176, 13, '#c9d2f5', 'center', '700');
    S.btns = [];
    if (S.phaseT > 1.2) {
      var b1 = { id: 'finish', x: 46, y: cy + 216, w: 140, h: 52 }, b2 = { id: 'encore', x: 214, y: cy + 216, w: 140, h: 52 };
      btn(ctx, b1, 'Finish', 'keep the score', '#8B5CF6', '#4D8DFF', false, 0);
      btn(ctx, b2, 'Play on ▶', 'Encore levels', '#FFD166', '#ffb347', true, 0.5 + 0.5 * Math.sin(S.phaseT * 4));
      S.btns.push(b1, b2);
    }
    ctx.restore();
  }
  function drawTop(g, ctx) {
    if (g.state() === 'ready' && demo && demo.w) return;
    drawHud(g, ctx);
    drawBand(g, ctx);
    if (S.phase === 'build') {
      drawTip(g, ctx);
      if (S.msgT > 0 && S.msg) {
        ctx.save(); ctx.globalAlpha = C(S.msgT / 0.4, 0, 1);
        var mw = Math.min(W - 30, 26 + S.msg.length * 6.6);
        ctx.fillStyle = 'rgba(40,10,24,0.92)'; TA.rrect(ctx, (W - mw) / 2, FB - 44, mw, 32, 12); ctx.fill();
        TA.text(ctx, S.msg, W / 2, FB - 28, 13, '#ffd0dc', 'center', '800');
        ctx.restore();
      }
    }
    drawBanner(g, ctx);
    if (S.phase === 'result' && S.res) drawResult(g, ctx);
    if (S.phase === 'ending') drawEnding(g, ctx);
  }

  /* ---------- input ---------- */
  function hitBtn(x, y) {
    for (var i = 0; i < S.btns.length; i++) { var b = S.btns[i]; if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 6 && y <= b.y + b.h + 6) return b.id; }
    return null;
  }
  function bandAction(g, id) {
    if (id === 'undo') undo(g);
    else if (id === 'clear') clearAll(g);
    else if (id === 'tool') { if (!S.lvl.ramps) return; S.tool = S.tool === 'ramp' ? 'dom' : 'ramp'; g.sfx('click'); }
    else if (id === 'push') push(g);
  }
  function down(g, p, e) {
    if (e && e.pointerType === 'mouse') S.cur.vis = false;
    if (S.phase === 'result') { continueOn(g); return; }
    if (S.phase === 'ending') { var id = hitBtn(p.x, p.y); if (id === 'finish') finishRun(g); else if (id === 'encore') encore(g); return; }
    if (S.phase === 'run') { S.ff = true; return; }
    if (p.y > FB) { var b = hitBtn(p.x, p.y); if (b) bandAction(g, b); return; }
    if (p.y < TOP) return;
    if (S.tip && S.tipT > 0.5) S.tipT = Math.min(S.tipT, 2.5);
    var dr = { sx: p.x, sy: p.y, mode: 'floor', rot: false, line: null };
    var s = S.lvl.start;
    if (S.tool === 'ramp') dr.mode = 'ramp';
    else if (Math.hypot(s.x - p.x, s.y - p.y) < 20) dr.mode = 'start';
    else { var d = nearestPlaced(p.x, p.y, 16); if (d) { dr.mode = 'dom'; dr.d = d; dr.near = Math.hypot(d.x - p.x, d.y - p.y); } }
    S.drag = dr;
    S.hover = e && e.pointerType === 'mouse' ? { x: p.x, y: p.y } : null;
  }
  function move(g, p, dx, dy, e) {
    var mouse = e && e.pointerType === 'mouse';
    if (mouse) S.hover = { x: p.x, y: p.y };
    var dr = S.drag;
    if (!dr || S.phase !== 'build') return;
    var tr = Math.hypot(p.x - dr.sx, p.y - dr.sy);
    if (dr.mode === 'dom') {
      if (tr > 10) { dr.rot = true; rotateDom(g, dr.d, Math.atan2(p.y - dr.d.y, p.x - dr.d.x)); }
    } else if (dr.mode === 'floor' && tr > 12) {
      if (!dr.line) {
        var a0 = snapA(Math.atan2(p.y - dr.sy, p.x - dr.sx));
        dr.line = { x: dr.sx, y: dr.sy, last: place(g, dr.sx, dr.sy, a0, true), n: 0 };
        if (dr.line.last) dr.line.n++;
      }
      var L = dr.line, guard = 0;
      while (Math.hypot(p.x - L.x, p.y - L.y) >= SP && guard++ < 6) {
        var ang = Math.atan2(p.y - L.y, p.x - L.x), nx = L.x + Math.cos(ang) * SP, ny = L.y + Math.sin(ang) * SP, a = snapA(ang);
        if (L.last) {
          var inA = L.last.a, mid = inA + normA(a - inA) / 2;
          if (L.n > 1) L.last.a = snapA(mid); else L.last.a = a;
        }
        if (left() <= 0) { if (!L.warned) { L.warned = true; g.sfx('miss'); flashMsg('No dominoes left'); } L.x = nx; L.y = ny; continue; }
        var d = place(g, nx, ny, a, true);
        if (d) { L.n++; L.last = d; } else L.last = null;
        L.x = nx; L.y = ny;
      }
      rebuildView();
    }
  }
  function up(g, p, info, e) {
    if (S.phase === 'run') { S.ff = false; return; }
    var dr = S.drag;
    S.drag = null;
    if (!dr || S.phase !== 'build') return;
    if (e && e.pointerType !== 'mouse') S.hover = null;
    if (dr.mode === 'start') { if (info.travel < 16) push(g); }
    else if (dr.mode === 'dom') { if (!dr.rot) { if (dr.near < MIN_D) removeDom(g, dr.d); else place(g, dr.sx, dr.sy, autoAngle(dr.sx, dr.sy), false); } }
    else if (dr.mode === 'ramp') { if (info.travel < 20) placeRamp(g, dr.sx, dr.sy); }
    else if (!dr.line) place(g, dr.sx, dr.sy, autoAngle(dr.sx, dr.sy), false);
  }
  function key(g, k) {
    if (g.t === 0 && S.phase === 'build' && !S.keyed) { S.keyed = true; return; }
    if (S.phase === 'result') { if (k === 'Space' || k === 'Enter') continueOn(g); return; }
    if (S.phase === 'ending') { if (k === 'Space' || k === 'Enter') encore(g); else if (k === 'KeyF') finishRun(g); return; }
    if (S.phase === 'run') { if (k === 'Space' || k === 'Enter' || k === 'KeyF') S.ff = true; return; }
    if (k === 'Enter' || k === 'KeyG') { push(g); return; }
    if (k === 'Space') { S.cur.vis = true; tapAt(g, S.cur.x, S.cur.y); return; }
    if (k === 'KeyQ' || k === 'KeyE') {
      var d = nearestPlaced(S.cur.x, S.cur.y, 22);
      if (d) { rotateDom(g, d, d.a + (k === 'KeyE' ? 15 : -15) * DEG); g.sfx('tick'); } else g.sfx('miss');
      S.cur.vis = true; return;
    }
    if (k === 'KeyZ' || k === 'Backspace') { undo(g); return; }
    if (k === 'KeyC') { clearAll(g); return; }
    if (k === 'KeyR' || k === 'KeyT') { bandAction(g, 'tool'); return; }
  }
  function keyup(g, k) { if (S && S.phase === 'run' && (k === 'Space' || k === 'Enter' || k === 'KeyF')) S.ff = false; }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__topplepath = function () { return S; };
    window.__topplepathCore = {
      genLevel: genLevel, makeLevel: makeLevel, paramsFor: paramsFor, simulate: simulate, passes: passes, validDom: validDom, rampFromTap: rampFromTap,
      makeWorld: makeWorld, stepWorld: stepWorld, pushStart: pushStart, FINAL: FINAL, FINAL_D: FINAL_D, FY0: FY0, FY1: FY1, FB: FB, TOP: TOP,
      rebuild: function () { rebuildView(); },
      jump: function (L) { var g = TA.current; S.L = L; beginLevel(g, makeLevel(g.mode, L, S.seedBase), false); }
    };
  }
  TA.run({
    slug: 'topple-path', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    waitForInput: true, waitText: 'Touch the board to begin',
    coach: 'Phone or mouse: tap the glowing gaps to place dominoes, then tap PUSH. Keys: arrows move, Space places, Enter pushes.',
    modes: [
      { id: 'endless', label: 'Endless', hint: '4 stages of 5 levels and the Grand Run, then Encore levels. Three hearts.' },
      { id: 'daily', label: "Today's run", hint: 'Ten new levels, the same for everyone today, ending in a Grand Run.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); g.stat('bells', 0); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onPause: function () { if (S) { S.drag = null; S.ff = false; } },
    down: down, move: move, up: up, key: key, keyup: keyup
  });
})();
