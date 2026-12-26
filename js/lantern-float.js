/* Lantern Float — calm night sky lanterns.
   Paper lanterns rise from a river. Tap or click the air near a lantern to
   send a soft gust that pushes every nearby lantern away from the tap point.
   Steer them through the gaps between tree branches, wires and bats, and
   through gold star rings. A lantern carries its stars and scores them when it
   floats free off the top of the sky; touching a hazard burns it out.

   Fair by construction: every hazard row leaves a gap at least 86 px wide
   (a lantern is 22 px), and the generator keeps a clear horizontal lane at
   least 46 px tall between consecutive rows, so a lantern can always be held,
   moved sideways and lined up with the next gap. Bats only fly inside their
   own row's band. The tests check it with a planner bot that drives this
   file's own step() (exposed behind ?debug). Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var LAUNCH_Y = 612, SAFE_Y = 516, TOP_SAVE = 6, LR = 11;
  var GUST_R = 125, GUST_F = 230, DRAG = 1.7, LANE = 46, DAILY_LEN = 120, SPARE = 2;
  /* Endless is one night of five hours, 48 s each; dawn ends it. */
  var HOUR = 38, HOURS = ['10 PM', '11 PM', 'Midnight', '1 AM', '2 AM'], NIGHT_LEN = HOUR * HOURS.length, DAWN_BONUS = 5;
  var HOUR_SUB = ['Steer lanterns through the gaps', 'More lanterns rise', 'The wind picks up', 'Gaps get narrow', 'Last hour before dawn'];
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166' };
  var DEBUG = /[?&]debug\b/.test(location.search);

  var S = null, rowRng = Math.random, spawnRng = Math.random;

  /* ---------- difficulty ---------- */
  function params(st) {
    var k = st.daily ? 0.45 + st.T / 60 * 1.45 : st.T / 60; // "minutes into the night"
    var e = C(k / 4, 0, 1), e2 = C((k - 4) / 4, 0, 1);
    return {
      k: k, e: e, e2: e2,
      rise: 34 + 18 * e,
      scroll: 22 + 26 * e + 4 * e2,
      D: 178 - 62 * e,
      gapMin: 168 - 78 * e - 4 * e2,
      gapVar: 46 - 22 * e,
      spawnEvery: 3.6 - 2.2 * e - 0.25 * e2,
      maxL: 2 + Math.round(4 * e + 2 * e2),
      batSpeed: 55 + 45 * e + 10 * e2,
      pWire: k < 0.33 ? 0 : 0.3,
      pBat: k < 0.8 ? 0 : 0.18 + 0.12 * e + 0.08 * e2,
      pRing: 0.62,
      maxShift: 70 + 70 * e
    };
  }

  /* ---------- geometry ---------- */
  function segDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    var t = l2 ? C(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  /* distance from a point to the surface of one shape; row gives the y offset */
  function shapeDist(sh, ry, x, y, T) {
    if (sh.t === 'seg') return segDist(x, y, sh.x1, ry + sh.y1, sh.x2, ry + sh.y2) - sh.r;
    if (sh.t === 'circ') return Math.hypot(x - sh.x, y - (ry + sh.y)) - sh.r;
    if (sh.t === 'bat') return Math.hypot(x - sh.x, y - batY(sh, ry, T)) - sh.r;
    return 1e9;
  }
  function batY(b, ry, T) { return ry + b.oy + Math.sin(T * 2.6 + b.ph) * 7; }
  function rowClear(row, x, y, T) {
    var m = 1e9;
    for (var i = 0; i < row.shapes.length; i++) m = Math.min(m, shapeDist(row.shapes[i], row.y, x, y, T));
    return m;
  }
  function seg(row, x1, y1, x2, y2, r, k) { row.shapes.push({ t: 'seg', x1: x1, y1: y1, x2: x2, y2: y2, r: r, k: k || 'branch' }); }

  /* ---------- hazard rows ---------- */
  function addBranch(row, side, edge, r) {
    // edge: x of the gap edge (surface of the tip). side -1 = from the left wall.
    var tipR = 4, bx = side < 0 ? -14 : W + 14, tx = edge + side * tipR;
    var tilt = (r() * 2 - 1) * 16, by = -tilt * 0.4 + (r() * 2 - 1) * 6;
    var mx = bx + (tx - bx) * 0.55, my = by + (tilt - by) * 0.55 + (r() * 2 - 1) * 7;
    seg(row, bx, by, mx, my, 7);
    seg(row, mx, my, tx, tilt, tipR);
    row.leaves.push({ x: tx + side * 2, y: tilt - 3, a: r() * 6.28, s: 0.8 });
    var len = Math.abs(tx - bx), n = len > 120 ? 2 : len > 60 ? 1 : 0;
    for (var i = 0; i < n; i++) {
      var f = 0.18 + r() * 0.3, px = bx + (mx - bx) * f / 0.55, py = by + (my - by) * f / 0.55;
      if (f > 0.55) { px = mx; py = my; }
      var main = Math.atan2(my - by, mx - bx), up = r() < 0.5 ? -1 : 1;
      var a = main + up * side * -1 * (0.7 + r() * 0.4), l = 14 + r() * 12;
      var ex = px + Math.cos(a) * l, ey = C(py + Math.sin(a) * l, -24, 24);
      if (side < 0) ex = Math.min(ex, edge - 12); else ex = Math.max(ex, edge + 12);
      seg(row, px, py, ex, ey, 3.5);
      row.shapes.push({ t: 'circ', x: ex, y: ey, r: 5 });
      row.leaves.push({ x: ex, y: ey, a: r() * 6.28, s: 1 });
    }
  }
  function addWire(row, x1, y1, x2, y2, sag, r) {
    var n = 6, pts = [];
    for (var i = 0; i <= n; i++) { var t = i / n; pts.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag * 4 * t * (1 - t)]); }
    for (i = 0; i < n; i++) seg(row, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2.5, 'wire');
    row.wires.push({ pts: pts, bulbs: Math.floor(2 + r() * 3) });
  }
  function addPole(row, x, top) { seg(row, x, top - 4, x, top + 34, 3.5, 'pole'); row.poles.push({ x: x, y: top }); }
  function edgeWire(row, side, edge, r) {
    var px = edge + side * 3.5, top = -10 + (r() * 2 - 1) * 8;
    var ex = side < 0 ? -14 : W + 14, ey = top - 12 - r() * 22;
    addWire(row, ex, ey, px, top, 10 + r() * 12, r);
    addPole(row, px, top);
  }

  function genRow(st, P) {
    var r = rowRng;
    var row = { id: 0, y: 0, kind: 'branch', shapes: [], leaves: [], wires: [], poles: [], rings: [], up: 0, down: 0, gL: 0, gR: W };
    var kind = 'branch';
    if (st.lastKind !== 'bats' && r() < P.pBat) kind = 'bats';
    else if (r() < P.pWire) kind = 'wire';
    row.kind = kind;
    var gw, c, gL, gR;
    if (kind === 'bats') {
      var n = P.e > 0.45 && r() < 0.45 ? 2 : 1, dir = r() < 0.5 ? 1 : -1;
      for (var i = 0; i < n; i++) {
        var d = i ? -dir : dir;
        row.shapes.push({ t: 'bat', x: d > 0 ? -30 - i * 60 : W + 30 + i * 60, oy: i ? 7 : -7, vx: d * P.batSpeed * (0.85 + r() * 0.3), ph: r() * 6.28, r: 10, flap: r() * 6.28 });
      }
      gL = 0; gR = W;
      if (P.e > 0.5 && r() < 0.35) {
        var side = r() < 0.5 ? -1 : 1, reach = 60 + r() * Math.max(0, W - P.gapMin - 120);
        if (side < 0) { addBranch(row, -1, reach, r); gL = reach; } else { addBranch(row, 1, W - reach, r); gR = W - reach; }
      }
      st.lastGap = C(st.lastGap, gL + 40, gR - 40);
    } else {
      gw = P.gapMin + r() * P.gapVar;
      c = st.lastGap + (r() * 2 - 1) * P.maxShift;
      c = C(c, gw / 2, W - gw / 2);
      gL = c - gw / 2; gR = c + gw / 2;
      if (kind === 'wire' && r() < 0.4) {
        // a wire strung between two poles in the middle: open on both sides
        var leftBig = c < W / 2, span = 110 + r() * 90, a, b;
        if (leftBig) { a = gR; b = a + span; } else { b = gL; a = b - span; }
        if (W - b < 54) b = W; // too narrow a slot: run it to the wall instead
        if (a < 54) a = 0;
        var t1 = -8 + (r() * 2 - 1) * 8, t2 = -8 + (r() * 2 - 1) * 8;
        if (a > 0 && b < W) { addWire(row, a + 3.5, t1, b - 3.5, t2, 14 + r() * 10, r); addPole(row, a + 3.5, t1); addPole(row, b - 3.5, t2); }
        else if (a > 0) edgeWire(row, 1, a, r);
        else if (b < W) edgeWire(row, -1, b, r);
        if (leftBig) { gL = 0; gR = a; } else { gL = b; gR = W; }
        if (a > 0 && b < W) row.gaps2 = leftBig ? [b, W] : [0, a];
      } else {
        if (gL > 24) (kind === 'wire' ? edgeWire : addBranch)(row, -1, gL, r); else gL = 0;
        if (W - gR > 24) (kind === 'wire' ? edgeWire : addBranch)(row, 1, gR, r); else gR = W;
      }
      st.lastGap = (gL + gR) / 2;
    }
    row.gL = gL; row.gR = gR;
    var mn = 0, mx = 0;
    row.shapes.forEach(function (sh) {
      var lo, hi;
      if (sh.t === 'seg') { lo = Math.min(sh.y1, sh.y2) - sh.r; hi = Math.max(sh.y1, sh.y2) + sh.r; }
      else if (sh.t === 'circ') { lo = sh.y - sh.r; hi = sh.y + sh.r; }
      else { lo = sh.oy - 7 - sh.r; hi = sh.oy + 7 + sh.r; }
      mn = Math.min(mn, lo); mx = Math.max(mx, hi);
    });
    row.up = -mn; row.down = mx;
    row.ringRoll = r(); row.ringA = r(); row.ringB = r();
    st.lastKind = kind;
    return row;
  }

  function placeRings(st, row, prev, P) {
    if (row.ringRoll > P.pRing) return;
    var tries = [], gap = row.gR - row.gL, cx = (row.gL + row.gR) / 2;
    if (row.kind === 'bats') tries.push([40 + row.ringA * (W - 80), 0]);
    else if (row.ringB < 0.55) {
      var off = (row.ringA * 2 - 1) * Math.max(0, gap / 2 - 24) * (0.35 + 0.65 * P.e);
      tries.push([cx + off, 0], [cx, 0]);
    } else if (prev) {
      var midY = (prev.y - row.y) / 2, px = (cx + (prev.gL + prev.gR) / 2) / 2 + (row.ringA * 2 - 1) * 60;
      tries.push([C(px, 30, W - 30), midY], [cx, 0]);
    } else tries.push([cx, 0]);
    for (var i = 0; i < tries.length; i++) {
      var x = C(tries[i][0], 26, W - 26), oy = tries[i][1], ay = row.y + oy, ok = true;
      [row, prev].forEach(function (rw) {
        if (!rw) return;
        for (var j = 0; j < rw.shapes.length; j++) if (rw.shapes[j].t !== 'bat' && shapeDist(rw.shapes[j], rw.y, x, ay, 0) < LR + 9) ok = false;
      });
      if (ok) { row.rings.push({ x: x, oy: oy, taken: false, spin: Math.random() * 6 }); return; }
    }
  }

  function spawnRow(st, P, ev) {
    var last = st.rows[st.rows.length - 1];
    if (!st.next) st.next = genRow(st, P);
    var nx = st.next, y;
    if (!last) y = 380;
    else {
      var need = Math.max(P.D, last.up + nx.down + LANE);
      y = last.y - need;
      if (y < -nx.down - 10) return false;
    }
    nx.y = y; nx.id = ++st.rowId;
    placeRings(st, nx, last, P);
    st.rows.push(nx); st.next = null;
    if (ev && ev.row) ev.row(nx);
    return true;
  }

  /* ---------- lanterns ---------- */
  function lowestActiveRow(st) {
    var best = null;
    for (var i = 0; i < st.rows.length; i++) { var rw = st.rows[i]; if (rw.y < SAFE_Y && (!best || rw.y > best.y)) best = rw; }
    return best;
  }
  function spawnLantern(st, P, ev) {
    var row = lowestActiveRow(st), lo = 40, hi = W - 40, pick = spawnRng();
    if (row) {
      var gaps = [[row.gL, row.gR]];
      if (row.gaps2) gaps.push(row.gaps2);
      var gp = gaps[gaps.length > 1 && pick < 0.3 ? 1 : 0];
      lo = Math.max(36, gp[0] + LR + 10); hi = Math.min(W - 36, gp[1] - LR - 10);
      if (hi < lo) { lo = hi = (gp[0] + gp[1]) / 2; }
    }
    var u = spawnRng(), ph = spawnRng() * 6.28;
    for (var t = 0; t < 6; t++) {
      var x = lo + ((u + t * 0.382) % 1) * (hi - lo), ok = true;
      for (var i = 0; i < st.lanterns.length; i++) { var o = st.lanterns[i]; if (o.y > 500 && Math.abs(o.x - x) < 46) ok = false; }
      if (ok) {
        var L = { id: ++st.lid, x: x, y: LAUNCH_Y, vx: 0, vy: -P.rise * 0.5, stars: 0, ph: ph, warn: 0, age: 0 };
        st.lanterns.push(L);
        if (ev && ev.spawn) ev.spawn(L);
        return true;
      }
    }
    return false;
  }

  /* The open gap a lantern should aim for: the nearest gap of the next
     hazard row above it (within 170 px), or null when the way is clear. */
  function aimFor(st, L) {
    var best = null;
    for (var i = 0; i < st.rows.length; i++) {
      var rw = st.rows[i];
      if (rw.y >= SAFE_Y || rw.y + rw.down + LR < L.y - 170 || rw.y - rw.up > L.y + LR) continue;
      if (!best || rw.y > best.y) best = rw;
    }
    if (!best || best.kind === 'bats') return null;
    var gaps = [[best.gL, best.gR]];
    if (best.gaps2) gaps.push(best.gaps2);
    var tx = null, bd = 1e9, inside = false;
    for (var k = 0; k < gaps.length; k++) {
      var lo = gaps[k][0] + LR + 12, hi = gaps[k][1] - LR - 12;
      if (hi < lo) lo = hi = (gaps[k][0] + gaps[k][1]) / 2;
      var x = C(L.x, lo, hi), d = Math.abs(x - L.x);
      if (d < bd) { bd = d; tx = x; inside = d < 1; }
    }
    return { x: tx, row: best, off: bd, inside: inside };
  }
  /* How strong the gust assist is: full in the first hours, easing off
     late in the night so a skilled player has the sky to themselves. */
  function assistOf(st) { return C(1 - (params(st).k - 1.6) / 1.6 * 0.7, 0.3, 1); }
  function gust(st, x, y) {
    var hit = [], A = assistOf(st);
    for (var i = 0; i < st.lanterns.length; i++) {
      var L = st.lanterns[i], dx = L.x - x, dy = L.y - y, d = Math.hypot(dx, dy);
      if (d >= GUST_R) continue;
      var nx = 0, ny = -1;
      if (d > 6) { nx = dx / d; ny = dy / d; }
      var aim = aimFor(st, L), f = GUST_F * (0.35 + 0.65 * (1 - d / GUST_R));
      /* the plain gust: straight away from the tap, never a hard push down */
      var py = C(ny, -1, 0.3) - 0.15, pl = Math.hypot(nx, py) || 1;
      var pvx = L.vx + nx / pl * f, pvy = L.vy + py / pl * f;
      if (aim) {
        /* Gust assist, with a row coming: the sideways push is pulled toward
           the speed that coasts the lantern to its gap and stops there (a
           lantern already lined up is mostly held in place), and it is not
           rushed upward into the branch while it is still off the gap. */
        var want = (aim.x - L.x) * DRAG * 1.05, vx1 = L.vx + nx * f;
        var avx = vx1 + (want - vx1) * (aim.inside ? 0.65 : 0.42);
        var avy = L.vy + (aim.inside ? C(ny, -1, 0.3) - 0.15 : Math.max(C(ny, -1, 0.3) - 0.1, -0.35)) * f * 0.8;
        L.vx = pvx + (avx - pvx) * A; L.vy = pvy + (avy - pvy) * A;
      } else { L.vx = pvx; L.vy = pvy; }
      hit.push(L);
    }
    st.gusts++;
    return hit;
  }

  /* ---------- one simulation step (also used by the test planner) ---------- */
  function step(st, dt, ev, look) {
    var P = params(st), i, j, L;
    st.T += dt;
    // hazards scroll down
    for (i = st.rows.length - 1; i >= 0; i--) {
      var rw = st.rows[i];
      rw.y += P.scroll * dt;
      for (j = rw.shapes.length - 1; j >= 0; j--) {
        var b = rw.shapes[j];
        if (b.t !== 'bat') continue;
        b.x += b.vx * dt;
        if ((b.vx > 0 && b.x > W + 60) || (b.vx < 0 && b.x < -60)) rw.shapes.splice(j, 1);
      }
      if (rw.y - rw.up > H + 10) st.rows.splice(i, 1);
    }
    if (!look) {
      var guard = 0;
      while (spawnRow(st, P, ev) && guard++ < 4) { /* fill */ }
      st.spawnT -= dt;
      var dawnSoon = st.daily ? st.T > DAILY_LEN - 4 : st.T > NIGHT_LEN - 4;
      if (st.spawnT <= 0 && !dawnSoon && !st.ending) {
        if (st.lanterns.length < P.maxL && spawnLantern(st, P, ev)) st.spawnT = P.spawnEvery * (0.85 + spawnRng() * 0.3);
        else st.spawnT = 0.4;
      }
    }
    // lanterns
    var kd = Math.exp(-DRAG * dt);
    for (i = st.lanterns.length - 1; i >= 0; i--) {
      L = st.lanterns[i];
      L.age += dt;
      L.vx += Math.sin(st.T * 0.8 + L.ph) * 14 * dt;
      L.vx *= kd;
      L.vy = -P.rise + (L.vy + P.rise) * kd;
      var sp = Math.hypot(L.vx, L.vy);
      if (sp > 300) { L.vx *= 300 / sp; L.vy *= 300 / sp; }
      L.x += L.vx * dt; L.y += L.vy * dt;
      if (L.x < LR + 2) { L.x = LR + 2; if (L.vx < 0) L.vx *= -0.45; }
      if (L.x > W - LR - 2) { L.x = W - LR - 2; if (L.vx > 0) L.vx *= -0.45; }
      if (L.y > LAUNCH_Y + 6) { L.y = LAUNCH_Y + 6; if (L.vy > 0) L.vy = 0; }
    }
    // soft separation between lanterns
    for (i = 0; i < st.lanterns.length; i++) for (j = i + 1; j < st.lanterns.length; j++) {
      var a = st.lanterns[i], c = st.lanterns[j], ddx = c.x - a.x, ddy = c.y - a.y, dd = Math.hypot(ddx, ddy), mn = LR * 2 + 2;
      if (dd > 0 && dd < mn) { var pu = (mn - dd) / 2 * 0.5, ux = ddx / dd, uy = ddy / dd; a.x -= ux * pu; a.y -= uy * pu; c.x += ux * pu; c.y += uy * pu; }
    }
    // collisions, rings, saves
    for (i = st.lanterns.length - 1; i >= 0; i--) {
      L = st.lanterns[i];
      var near = 1e9, dead = false;
      for (j = 0; j < st.rows.length && !dead; j++) {
        rw = st.rows[j];
        if (L.y < rw.y - rw.up - 80 || L.y > rw.y + rw.down + 80) continue;
        for (var k = 0; k < rw.rings.length; k++) {
          var rg = rw.rings[k];
          if (!rg.taken && Math.hypot(L.x - rg.x, L.y - (rw.y + rg.oy)) < 17) {
            rg.taken = true; L.stars++; st.ringsTaken++;
            if (ev && ev.ring) ev.ring(L, rg, rw);
          }
        }
        if (rw.y >= SAFE_Y) continue;
        var cl = rowClear(rw, L.x, L.y, st.T) - LR;
        if (cl < near) near = cl;
        if (cl < 0) dead = true;
      }
      L.near = near;
      if (dead) {
        /* a player's first nights in Endless: until they save a lantern, up
           to SPARE burned lanterns are practice and cost no life */
        var spare = st.easy && st.saved === 0 && st.spared < SPARE;
        st.lanterns.splice(i, 1); st.streak = 0;
        if (spare) st.spared++; else st.lost++;
        if (ev && ev.burn) ev.burn(L, spare);
        continue;
      }
      if (L.y < TOP_SAVE) {
        st.lanterns.splice(i, 1);
        saveLantern(st, L, ev);
      }
    }
  }
  function saveLantern(st, L, ev) {
    st.saved++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
    st.starsHome += L.stars;
    var mult = st.daily ? 1 : Math.min(3, 1 + Math.floor((st.streak - 1) / 8));
    var pts = (1 + L.stars) * mult;
    st.points += pts;
    if (ev && ev.save) ev.save(L, pts, mult);
  }

  function clone(st) { return JSON.parse(JSON.stringify(st)); }

  function newState(daily, easy) {
    var st = {
      T: 0, daily: daily, easy: !daily && !!easy, spared: 0, rows: [], lanterns: [], next: null, rowId: 0, lid: 0,
      lastGap: W / 2, lastKind: '', spawnT: 0.6, lost: 0, saved: 0, streak: 0, bestStreak: 0,
      starsHome: 0, ringsTaken: 0, points: 0, gusts: 0, ending: 0
    };
    var P = params(st), guard = 0;
    while (spawnRow(st, P, null) && guard++ < 12) { /* prefill the sky */ }
    return st;
  }

  /* ---------- run wiring (sound, effects, HUD) ---------- */
  var V = { t: 0, float: [], gusts: [], burns: [], skyStars: [], ash: [], banner: '', bannerT: 0, hintT: 0, sel: -1, selT: -9, kb: false, beat: 0, beatN: 0, sparkT: 0, seenWire: false, seenBat: false, lastGust: -9, dawn: 0, tick: 0, hour: 0, slow: 0, slowCool: 0, slowFor: -1, hourBonus: 0 };
  var STARS = [];
  (function () { var r = TA.rng(4242); for (var i = 0; i < 80; i++) STARS.push({ x: r() * W, y: r() * 560, s: 0.5 + r() * 1.3, p: r() * 6.28, c: r() < 0.15 ? COL.cyan : r() < 0.25 ? COL.gold : '#dfe6ff' }); })();

  function banner(txt, t, sub) { V.banner = txt; V.bannerT = t || 1.8; V.bannerSub = sub || ''; }

  function makeEv(g) {
    return {
      row: function (rw) {
        if (rw.kind === 'wire' && !V.seenWire) { V.seenWire = true; banner('Wires ahead', 1.8); }
        if (rw.kind === 'bats' && !V.seenBat) { V.seenBat = true; banner('Bats are out', 1.8); }
      },
      spawn: function (L) {
        g.fx.spray(L.x, L.y + 8, COL.gold, 6, -Math.PI / 2, 1.2, 70, 0);
        TA.tone({ f: TA.note(2, 262), f2: TA.note(4, 262), d: 0.25, type: 'sine', v: 0.05 });
      },
      ring: function (L, rg, rw) {
        var y = rw.y + rg.oy;
        g.fx.burst(rg.x, y, COL.gold, 14, 160, 2.6, 0.5);
        g.fx.ring(rg.x, y, COL.gold, 34, 0.35);
        g.fx.text(rg.x, y - 20, '★' + L.stars, COL.gold, 15);
        var s = Math.min(9, 2 + L.stars);
        TA.tone({ f: TA.note(s, 523), d: 0.22, type: 'triangle', v: 0.12 });
        TA.tone({ f: TA.note(s + 2, 523), d: 0.3, type: 'sine', v: 0.07, at: 0.07 });
        g.buzz(6);
      },
      save: function (L, pts, mult) {
        g.setScore(S.points);
        g.stat('saved', S.saved);
        g.fx.burst(L.x, 14, COL.gold, 10 + L.stars * 3, 140, 2.4, 0.6);
        g.fx.text(C(L.x, 40, W - 40), 62, '+' + pts + (mult > 1 ? '  x' + mult : ''), L.stars ? COL.gold : '#ffffff', 15 + Math.min(8, L.stars * 2));
        V.skyStars.push({ x: L.x, y: 10 + Math.random() * 110, s: 1.2 + Math.min(2, L.stars * 0.4), p: Math.random() * 6, born: V.t });
        if (V.skyStars.length > 60) V.skyStars.shift();
        var base = Math.min(6, S.streak % 7);
        TA.tone({ f: TA.note(base + 4, 523), d: 0.28, type: 'sine', v: 0.1 });
        TA.tone({ f: TA.note(base + 6, 523), d: 0.4, type: 'sine', v: 0.07, at: 0.09 });
        g.sfx('coin', Math.min(12, S.streak));
        if (L.stars >= 3) g.sfx('power');
        if (!S.daily && mult > 1 && S.streak % 8 === 1) banner('Glow streak  x' + mult, 1.5);
        if (S.saved % 25 === 0) banner(S.saved + ' lanterns!', 1.6);
      },
      burn: function (L, spare) {
        V.burns.push({ x: L.x, y: L.y, vx: L.vx * 0.3, vy: 0, t: 0 });
        g.fx.burst(L.x, L.y, '#ff9f5a', 26, 230, 3, 0.7);
        g.fx.burst(L.x, L.y, COL.pink, 12, 160, 2.4, 0.5);
        g.fx.ring(L.x, L.y, '#ff9f5a', 46, 0.4);
        g.fx.shake(6, 0.25); g.fx.flash('#ff6b3d', 0.14); g.fx.hitstop(0.05);
        TA.tone({ noise: true, f: 2600, f2: 300, d: 0.45, v: 0.16 });
        TA.tone({ f: 240, f2: 70, d: 0.4, type: 'sawtooth', v: 0.1 });
        g.buzz(40);
        if (spare) banner('Practice lantern: no life lost', 1.6);
        else if (!S.daily) {
          g.stat('left', Math.max(0, 3 - S.lost) + (3 - S.lost === 1 ? ' life' : ' lives'));
          if (S.lost >= 3) { S.ending = 1.3; banner('The night is over', 1.6); }
          else banner(3 - S.lost === 1 ? 'Last lantern life' : 'Burned out', 1.2);
        } else banner('Burned out', 1);
      }
    };
  }
  var EV = null;

  function setup(g) {
    var seed = Math.floor(g.rng() * 4294967296);
    rowRng = TA.rng((seed ^ 0x51ed27) >>> 0); spawnRng = TA.rng((seed * 7 + 13) >>> 0);
    S = newState(g.mode === 'daily', TA.store.get('tinyarcade_plays_lantern-float', 0) <= 3);
    EV = makeEv(g);
    V.gusts = []; V.float = []; V.burns = []; V.skyStars = []; V.banner = ''; V.bannerT = 0; V.hintT = 7;
    V.sel = -1; V.selT = -9; V.beat = 0; V.beatN = 0; V.seenWire = false; V.seenBat = false; V.dawn = 0; V.lastGust = -9; V.tick = 0;
    V.hour = 0; V.slow = 0; V.slowCool = 0; V.slowFor = -1; V.hourBonus = 0; g.timeScale = 1;
    g.stat('saved', 0);
    g.stat('left', S.daily ? '2:00' : '3 lives');
  }

  function music(g, dt) {
    var P = params(S), spb = 0.52 - 0.1 * P.e;
    V.beat -= dt;
    if (V.beat > 0) return;
    V.beat += spb;
    var n = V.beatN++, bar = Math.floor(n / 8) % 4, chord = [0, 5, 3, 4][bar];
    var pat = [0, 2, 4, 2, 5, 4, 2, 1];
    var stp = chord + pat[n % 8];
    TA.tone({ f: TA.note(stp, 262), d: 0.55, type: 'triangle', v: 0.032 });
    if (n % 8 === 0) TA.tone({ f: TA.note(chord, 98), d: spb * 7, type: 'sine', v: 0.05 });
    if (P.e > 0.35 && n % 4 === 2) TA.tone({ f: TA.note(stp + 5, 523), d: 0.3, type: 'sine', v: 0.018 });
  }

  /* A short slow-motion when a lantern is about to touch a hazard, so a
     beginner has time to tap it clear. At most once every 2.5 seconds. */
  function slowMo(g, rawDt) {
    var dt = rawDt == null ? 1 / 60 : rawDt;
    V.slowCool -= dt;
    var worst = null;
    for (var i = 0; i < S.lanterns.length; i++) { var L = S.lanterns[i]; if (L.near != null && L.near < 18 && L.y < SAFE_Y + 20 && (!worst || L.near < worst.near)) worst = L; }
    if (V.slow > 0) {
      V.slow -= dt;
      var still = false;
      for (i = 0; i < S.lanterns.length; i++) if (S.lanterns[i].id === V.slowFor && S.lanterns[i].near < 30) still = true;
      if (!still) V.slow = Math.min(V.slow, 0.12);
      if (V.slow <= 0) { V.slowCool = 2.5; V.slowFor = -1; }
    } else if (worst && V.slowCool <= 0 && S.ending <= 0) {
      V.slow = 0.7; V.slowFor = worst.id;
      TA.tone({ f: 330, f2: 220, d: 0.3, type: 'sine', v: 0.06 });
    }
    var want = V.slow > 0 ? 0.45 : 1;
    g.timeScale += (want - g.timeScale) * Math.min(1, dt * 12);
    if (Math.abs(g.timeScale - want) < 0.01) g.timeScale = want;
  }

  function update(g, dt, rawDt) {
    V.t += dt;
    if (V.bannerT > 0) V.bannerT -= dt;
    if (V.hintT > 0 && S.gusts > 2) V.hintT = Math.min(V.hintT, 0.5);
    if (V.hintT > 0) V.hintT -= dt;
    music(g, dt);
    if (S.ending > 0) {
      S.ending -= dt;
      updateVisuals(g, dt);
      g.timeScale = 1;
      if (S.ending <= 0) finish(g);
      return;
    }
    step(S, dt, EV, false);
    if (!S.daily) {
      var hr = Math.min(HOURS.length - 1, Math.floor(S.T / HOUR));
      if (hr > V.hour) {
        V.hour = hr;
        /* each new hour mends one burned lantern life */
        var mend = S.lost > 0;
        if (mend) { S.lost--; g.stat('left', (3 - S.lost) + (3 - S.lost === 1 ? ' life' : ' lives')); g.sfx('power'); }
        banner(HOURS[hr], 2.4, 'Hour ' + (hr + 1) + ' of 5 · ' + (mend ? 'a lantern life returns' : HOUR_SUB[hr]));
        TA.tone({ f: TA.note(4, 262), d: 0.5, type: 'sine', v: 0.08 }); TA.tone({ f: TA.note(7, 262), d: 0.7, type: 'sine', v: 0.06, at: 0.12 });
      }
      if (S.T >= NIGHT_LEN) dawn(g);
    }
    slowMo(g, rawDt);
    if (S.daily) {
      var left = Math.max(0, DAILY_LEN - S.T), sec = Math.ceil(left);
      g.stat('left', Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2));
      if (left <= 10 && Math.ceil(left) !== V.tick) { V.tick = Math.ceil(left); TA.tone({ f: 1200, d: 0.03, type: 'sine', v: 0.05 }); }
      if (left <= 0) dawn(g);
    }
    updateVisuals(g, dt);
  }

  function dawn(g) {
    banner('Dawn', 2);
    V.dawn = 1;
    if (!S.daily) {
      V.hourBonus = (3 - S.lost) * DAWN_BONUS;
      S.points += V.hourBonus;
      S.reachedDawn = true;
    }
    while (S.lanterns.length) {
      var L = S.lanterns.pop();
      V.float.push({ x: L.x, y: L.y, stars: L.stars, ph: L.ph, vy: -60, t: 0 });
      saveLantern(S, L, EV);
    }
    g.sfx('win');
    S.ending = 1.4;
  }

  function finish(g) {
    var mins = Math.floor(S.T / 60), secs = Math.floor(S.T % 60);
    var t = mins + ':' + ('0' + secs).slice(-2);
    g.setScore(S.points);
    var hr = HOURS[Math.min(HOURS.length - 1, Math.floor(S.T / HOUR))];
    g.over({
      title: S.daily || S.reachedDawn ? 'Dawn' : 'Night over',
      message: S.daily ? 'You sent ' + S.saved + ' lanterns into today\'s sky.' :
        S.reachedDawn ? 'You guided the lanterns through the whole night. Dawn bonus +' + V.hourBonus + ' for ' + (3 - S.lost) + (3 - S.lost === 1 ? ' life' : ' lives') + ' left.' :
        'Your lanterns lit the night until ' + hr + ' (' + t + '). Dawn comes after 2 AM.',
      stats: [['Saved', S.saved], ['Stars', S.starsHome], ['Burned', S.lost], ['Best streak', S.bestStreak]],
      delay: 300
    });
  }

  function updateVisuals(g, dt) {
    var i;
    for (i = V.gusts.length - 1; i >= 0; i--) { V.gusts[i].t += dt; if (V.gusts[i].t > 0.45) V.gusts.splice(i, 1); }
    for (i = V.float.length - 1; i >= 0; i--) { var f = V.float[i]; f.t += dt; f.vy -= 140 * dt; f.y += f.vy * dt; if (f.y < -30) V.float.splice(i, 1); }
    for (i = V.burns.length - 1; i >= 0; i--) {
      var b = V.burns[i]; b.t += dt; b.vy += 120 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (Math.random() < 0.5) g.fx.spray(b.x, b.y, Math.random() < 0.5 ? '#ff9f5a' : COL.gold, 1, -Math.PI / 2, 1.4, 50, -30);
      if (b.t > 1.1) V.burns.splice(i, 1);
    }
    V.sparkT -= dt;
    if (V.sparkT <= 0) {
      V.sparkT = 0.18;
      for (i = 0; i < S.lanterns.length; i++) {
        var L = S.lanterns[i];
        if (Math.random() < 0.5) g.fx.spray(L.x + (Math.random() - 0.5) * 6, L.y + 12, COL.gold, 1, Math.PI / 2, 0.8, 30, 10);
      }
    }
    // keyboard selection follows the most urgent lantern unless chosen recently
    if (V.kb && S.lanterns.length) {
      var cur = selected();
      if (!cur || (V.t - V.selT > 2.5 && cur.near > 70)) {
        var best = null;
        for (i = 0; i < S.lanterns.length; i++) { var o = S.lanterns[i]; if (o.y < 560 && (!best || o.near < best.near)) best = o; }
        if (best && (!cur || best.near < 60)) V.sel = best.id;
        else if (!cur) V.sel = S.lanterns[0].id;
      }
    }
  }
  function selected() {
    for (var i = 0; i < S.lanterns.length; i++) if (S.lanterns[i].id === V.sel) return S.lanterns[i];
    return null;
  }

  function doGust(g, x, y) {
    if (S.ending > 0 || V.t - V.lastGust < 0.08) return;
    V.lastGust = V.t;
    var hit = gust(S, x, y);
    V.gusts.push({ x: x, y: y, t: 0, hit: hit.map(function (L) { return { x: L.x, y: L.y }; }) });
    g.fx.ring(x, y, 'rgba(53,217,242,0.8)', 52, 0.35);
    g.fx.spray(x, y, '#bfefff', 5, Math.random() * 6.28, 6.28, 90, 0);
    TA.tone({ noise: true, f: 420, f2: 1500, d: 0.2, v: hit.length ? 0.07 : 0.04 });
    if (hit.length) { g.sfx('whoosh'); hit.forEach(function (L) { g.fx.spray(L.x, L.y + 10, '#bfefff', 3, Math.atan2(L.vy, L.vx) + Math.PI, 0.8, 70, 0); }); }
    TA.tone({ f: 300, f2: 420, d: 0.12, type: 'sine', v: 0.035 });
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
    var pa = ctx.globalAlpha;
    ctx.globalAlpha = pa * (a == null ? 1 : a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = pa;
  }

  var BG = null;
  function bgCanvas() {
    if (BG) return BG;
    BG = document.createElement('canvas'); BG.width = W * 2; BG.height = H * 2;
    var x = BG.getContext('2d'); x.scale(2, 2);
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#080A12'); gr.addColorStop(0.45, '#0d1124'); gr.addColorStop(0.8, '#181538'); gr.addColorStop(1, '#0b0f22');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // moon
    var mg = x.createRadialGradient(318, 92, 0, 318, 92, 70);
    mg.addColorStop(0, 'rgba(255,209,102,0.16)'); mg.addColorStop(1, 'rgba(255,209,102,0)');
    x.fillStyle = mg; x.fillRect(240, 20, 160, 150);
    x.fillStyle = '#efe6cf'; x.globalAlpha = 0.3; x.beginPath(); x.arc(318, 92, 17, 0, 6.283); x.fill();
    x.fillStyle = '#c9bfa6'; x.globalAlpha = 0.18;
    [[312, 88, 4], [324, 98, 3], [321, 84, 2]].forEach(function (c) { x.beginPath(); x.arc(c[0], c[1], c[2], 0, 6.283); x.fill(); });
    x.globalAlpha = 1;
    // far hills
    x.fillStyle = '#121733';
    x.beginPath(); x.moveTo(0, 560);
    for (var i = 0; i <= 20; i++) x.lineTo(i * 20, 548 - Math.sin(i * 0.7) * 14 - Math.sin(i * 1.9) * 6);
    x.lineTo(W, 600); x.lineTo(0, 600); x.fill();
    x.fillStyle = '#0c1026';
    x.beginPath(); x.moveTo(0, 580);
    for (i = 0; i <= 25; i++) x.lineTo(i * 16, 566 - Math.abs(Math.sin(i * 1.3)) * 16);
    x.lineTo(W, 600); x.lineTo(0, 600); x.fill();
    // tiny far trees on the bank
    x.fillStyle = '#0a0d20';
    for (i = 0; i < 16; i++) { var tx = 8 + i * 26 + (i % 3) * 5, th = 10 + (i * 7 % 9); x.beginPath(); x.moveTo(tx - 6, 584); x.lineTo(tx, 584 - th); x.lineTo(tx + 6, 584); x.fill(); }
    // river
    var rg = x.createLinearGradient(0, 584, 0, H);
    rg.addColorStop(0, '#101a3e'); rg.addColorStop(1, '#070a18');
    x.fillStyle = rg; x.fillRect(0, 584, W, H - 584);
    x.fillStyle = 'rgba(77,141,255,0.25)'; x.fillRect(0, 584, W, 1.5);
    return BG;
  }

  var MIST = null;
  function mistCanvas() {
    if (MIST) return MIST;
    MIST = document.createElement('canvas'); MIST.width = 40; MIST.height = 130;
    var x = MIST.getContext('2d'), mg = x.createLinearGradient(0, 0, 0, 130);
    mg.addColorStop(0, 'rgba(139,92,246,0)'); mg.addColorStop(0.6, 'rgba(139,92,246,0.10)'); mg.addColorStop(1, 'rgba(53,217,242,0.05)');
    x.fillStyle = mg; x.fillRect(0, 0, 40, 130);
    return MIST;
  }
  var PAPER = null;
  function paperSprite() {
    if (PAPER) return PAPER;
    PAPER = document.createElement('canvas'); PAPER.width = 64; PAPER.height = 64;
    var x = PAPER.getContext('2d'); x.scale(2, 2); x.translate(16, 16);
    var gr = x.createRadialGradient(0, 3, 1, 0, 0, 14);
    gr.addColorStop(0, '#fff6d0'); gr.addColorStop(0.45, '#ffd166'); gr.addColorStop(1, '#f2799e');
    x.fillStyle = gr; lanternPath(x, 0, 0, 1); x.fill();
    x.strokeStyle = 'rgba(120,40,70,0.45)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(-2.6, -12); x.lineTo(-3.4, 9); x.moveTo(2.6, -12); x.lineTo(3.4, 9); x.stroke();
    x.fillStyle = '#5a2340'; x.fillRect(-7.5, 8, 15, 2.2);
    return PAPER;
  }

  function drawSky(g, ctx) {
    ctx.drawImage(bgCanvas(), 0, 0, W, H);
    var t = V.t, P = S ? params(S) : null, drift = S ? S.T * (P ? P.scroll : 20) * 0.12 : 0;
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i], y = (s.y + drift) % 560;
      ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 0.9 + s.p));
      ctx.fillStyle = s.c; ctx.fillRect(s.x, y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    // lanterns already sent up become new stars
    for (i = 0; i < V.skyStars.length; i++) {
      var k = V.skyStars[i], age = t - k.born, a = C(age / 0.8, 0, 1);
      glow(ctx, k.x, k.y, 8 + k.s * 3, COL.gold, 0.35 * a);
      ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(t * 2 + k.p)); ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(k.x, k.y, k.s, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    }
  }

  function drawRiver(ctx) {
    var t = V.t, i;
    ctx.save();
    ctx.strokeStyle = 'rgba(53,217,242,0.16)'; ctx.lineWidth = 1;
    for (i = 0; i < 9; i++) {
      var y = 594 + i * 5.2, off = (t * (14 + i * 3) + i * 37) % 80;
      ctx.beginPath();
      for (var x = -80 + off; x < W; x += 80) { ctx.moveTo(x, y); ctx.lineTo(x + 26 + i * 2, y); }
      ctx.stroke();
    }
    if (S) {
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < S.lanterns.length; i++) {
        var L = S.lanterns[i], a = 0.12 + 0.3 * C((L.y - 300) / 300, 0, 1);
        for (var j = 0; j < 5; j++) {
          ctx.fillStyle = 'rgba(255,209,102,' + (a * (1 - j / 5)) + ')';
          var wv = Math.sin(t * 3 + j + L.ph) * 3;
          ctx.fillRect(L.x - 6 + wv, 592 + j * 9, 12 - j, 3);
        }
      }
    }
    ctx.restore();
  }

  function drawRow(ctx, rw, t) {
    var fade = C(1 - (rw.y - (SAFE_Y - 16)) / 60, 0, 1);
    if (fade <= 0) return;
    var ry = rw.y, i, sh;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.lineCap = 'round';
    // wires: glow then line, with little bulbs
    for (i = 0; i < rw.wires.length; i++) {
      var w = rw.wires[i], p = w.pts;
      ctx.strokeStyle = 'rgba(53,217,242,0.22)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(p[0][0], ry + p[0][1]); for (var k = 1; k < p.length; k++) ctx.lineTo(p[k][0], ry + p[k][1]); ctx.stroke();
      ctx.strokeStyle = '#9fe9f7'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p[0][0], ry + p[0][1]); for (k = 1; k < p.length; k++) ctx.lineTo(p[k][0], ry + p[k][1]); ctx.stroke();
      // spark running along the wire
      var sp = (t * 0.6 + i * 0.37) % 1, si = Math.min(p.length - 2, Math.floor(sp * (p.length - 1))), sf = sp * (p.length - 1) - si;
      var sx = p[si][0] + (p[si + 1][0] - p[si][0]) * sf, sy = ry + p[si][1] + (p[si + 1][1] - p[si][1]) * sf;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, sx, sy, 10, COL.cyan, 0.8); ctx.restore();
      for (k = 1; k < p.length - 1; k += 2) {
        ctx.fillStyle = k % 4 === 1 ? COL.pink : COL.cyan;
        ctx.globalAlpha = fade * (0.6 + 0.4 * Math.sin(t * 3 + k));
        ctx.beginPath(); ctx.arc(p[k][0], ry + p[k][1] + 4, 2.4, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = fade;
    }
    // poles
    for (i = 0; i < rw.poles.length; i++) {
      var pl = rw.poles[i];
      ctx.fillStyle = '#0b0e1c'; ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 1.5;
      TA.rrect(ctx, pl.x - 3.5, ry + pl.y - 4, 7, 42, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0b0e1c'; ctx.fillRect(pl.x - 9, ry + pl.y + 2, 18, 3);
      var blink = 0.5 + 0.5 * Math.sin(t * 4 + pl.x);
      glow(ctx, pl.x, ry + pl.y - 4, 9, COL.pink, 0.5 + 0.5 * blink);
      ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(pl.x, ry + pl.y - 4, 2.2, 0, 6.283); ctx.fill();
    }
    // branches
    for (i = 0; i < rw.shapes.length; i++) {
      sh = rw.shapes[i];
      if (sh.t !== 'seg' || sh.k !== 'branch') continue;
      ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = sh.r * 2 + 5;
      ctx.beginPath(); ctx.moveTo(sh.x1, ry + sh.y1); ctx.lineTo(sh.x2, ry + sh.y2); ctx.stroke();
    }
    for (i = 0; i < rw.shapes.length; i++) {
      sh = rw.shapes[i];
      if (sh.t !== 'seg' || sh.k !== 'branch') continue;
      ctx.strokeStyle = '#0a0c19'; ctx.lineWidth = sh.r * 2;
      ctx.beginPath(); ctx.moveTo(sh.x1, ry + sh.y1); ctx.lineTo(sh.x2, ry + sh.y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(184,160,255,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sh.x1, ry + sh.y1 - sh.r + 1); ctx.lineTo(sh.x2, ry + sh.y2 - sh.r + 1); ctx.stroke();
    }
    for (i = 0; i < rw.leaves.length; i++) {
      var lf = rw.leaves[i], sw = Math.sin(t * 1.6 + lf.a) * 0.25;
      for (var q = 0; q < 3; q++) {
        var a = lf.a + q * 2.1 + sw;
        ctx.fillStyle = '#10261a'; ctx.strokeStyle = 'rgba(163,230,53,0.55)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(lf.x + Math.cos(a) * 2.5 * lf.s, ry + lf.y + Math.sin(a) * 2.5 * lf.s, 4.5 * lf.s, 2.4 * lf.s, a, 0, 6.283); ctx.fill(); ctx.stroke();
      }
    }
    // bats
    for (i = 0; i < rw.shapes.length; i++) {
      sh = rw.shapes[i];
      if (sh.t !== 'bat') continue;
      var bx = sh.x, by = batY(sh, ry, S.T), fl = Math.sin(t * 14 + sh.flap), dir = sh.vx > 0 ? 1 : -1;
      glow(ctx, bx, by, 26, COL.pink, 0.3);
      ctx.fillStyle = '#161029'; ctx.strokeStyle = 'rgba(244,114,182,0.75)'; ctx.lineWidth = 1.3;
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.beginPath(); ctx.moveTo(bx + sd * 3, by - 1);
        ctx.quadraticCurveTo(bx + sd * 10, by - 9 - fl * 7, bx + sd * 17, by - 3 - fl * 9);
        ctx.lineTo(bx + sd * 13, by + 1 - fl * 3); ctx.lineTo(bx + sd * 9, by + 3 - fl * 2); ctx.lineTo(bx + sd * 4, by + 4);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(bx, by + 1, 5, 6, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx - 4, by - 4); ctx.lineTo(bx - 3, by - 9); ctx.lineTo(bx - 1, by - 5); ctx.moveTo(bx + 4, by - 4); ctx.lineTo(bx + 3, by - 9); ctx.lineTo(bx + 1, by - 5); ctx.fill();
      ctx.fillStyle = '#ffd1ea';
      ctx.fillRect(bx - 2.6 + dir, by - 1.5, 1.8, 1.8); ctx.fillRect(bx + 0.8 + dir, by - 1.5, 1.8, 1.8);
    }
    ctx.restore();
  }

  function drawRings(ctx, rw, t) {
    var fade = C(1 - (rw.y - (SAFE_Y + 10)) / 50, 0, 1);
    for (var i = 0; i < rw.rings.length; i++) {
      var rg = rw.rings[i];
      if (rg.taken) continue;
      var x = rg.x, y = rw.y + rg.oy, pul = 1 + 0.06 * Math.sin(t * 4 + rg.spin);
      ctx.save(); ctx.globalAlpha = fade;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y, 30, COL.gold, 0.45);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = fade;
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]); ctx.lineDashOffset = -t * 12;
      ctx.beginPath(); ctx.arc(x, y, 15 * pul, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#fff1c2';
      star(ctx, x, y, 5.5, 2.4, t * 1.5 + rg.spin); ctx.fill();
      ctx.restore();
    }
  }
  function star(ctx, x, y, R, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = rot + i * Math.PI / 5, rr = i % 2 ? r : R; if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }

  function lanternPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x - 7 * s, y - 10 * s);
    ctx.quadraticCurveTo(x, y - 15 * s, x + 7 * s, y - 10 * s);
    ctx.lineTo(x + 9.5 * s, y + 8 * s);
    ctx.quadraticCurveTo(x, y + 11 * s, x - 9.5 * s, y + 8 * s);
    ctx.closePath();
  }
  function drawLantern(ctx, L, t, alpha) {
    var x = L.x, y = L.y, fl = 0.85 + 0.15 * Math.sin(t * 11 + L.ph * 3) + 0.05 * Math.sin(t * 23 + L.ph);
    var danger = L.near != null && L.near < 14 ? 1 - C(L.near / 14, 0, 1) : 0;
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 44 + L.stars * 3, COL.gold, 0.9 * fl);
    if (danger > 0) glow(ctx, x, y, 34, COL.pink, 0.6 * danger * (0.5 + 0.5 * Math.sin(t * 30)));
    ctx.restore();
    ctx.drawImage(paperSprite(), x - 16, y - 16, 32, 32);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * fl) + ')';
    ctx.beginPath(); ctx.ellipse(x, y + 12.5, 2.2, 3 * fl, 0, 0, 6.283); ctx.fill();
    // carried stars
    var n = Math.min(6, L.stars);
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42;
      ctx.fillStyle = COL.gold;
      star(ctx, x + Math.cos(a) * 20, y + Math.sin(a) * 20 + 2, 3.4, 1.5, t + i); ctx.fill();
    }
    if (L.stars > 6) TA.text(ctx, '+' + (L.stars - 6), x + 22, y - 18, 10, COL.gold);
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    var t = V.t, i;
    drawSky(g, ctx);
    for (i = 0; i < S.rows.length; i++) drawRow(ctx, S.rows[i], t);
    for (i = 0; i < S.rows.length; i++) drawRings(ctx, S.rows[i], t);
    // gust streaks
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (i = 0; i < V.gusts.length; i++) {
      var gu = V.gusts[i], k = gu.t / 0.45;
      ctx.strokeStyle = 'rgba(191,239,255,' + (0.5 * (1 - k)) + ')'; ctx.lineWidth = 2;
      for (var j = 0; j < gu.hit.length; j++) {
        var h = gu.hit[j], dx = h.x - gu.x, dy = h.y - gu.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
        for (var q = -1; q <= 1; q++) {
          var ox = -ny * q * 6, oy = nx * q * 6, s0 = 0.2 + k * 0.5, s1 = s0 + 0.35;
          ctx.beginPath(); ctx.moveTo(gu.x + dx * s0 + ox, gu.y + dy * s0 + oy);
          ctx.quadraticCurveTo(gu.x + dx * (s0 + s1) / 2 + ox + ny * 5, gu.y + dy * (s0 + s1) / 2 + oy - nx * 5, gu.x + dx * s1 + ox, gu.y + dy * s1 + oy);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    // burning lanterns falling
    for (i = 0; i < V.burns.length; i++) {
      var b = V.burns[i], a = C(1 - b.t / 1.1, 0, 1);
      ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter';
      glow(ctx, b.x, b.y, 30 * a + 10, '#ff7a3d', 0.8);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = a; ctx.translate(b.x, b.y); ctx.rotate(b.t * 2.4); ctx.fillStyle = '#3a1a2a'; ctx.strokeStyle = '#ff9f5a'; ctx.lineWidth = 1.2;
      lanternPath(ctx, 0, 0, 1 - b.t * 0.4); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    for (i = 0; i < S.lanterns.length; i++) drawLantern(ctx, S.lanterns[i], t, S.ending > 0 ? C(S.ending / 1.3, 0.25, 1) : 1);
    for (i = 0; i < V.float.length; i++) drawLantern(ctx, V.float[i], t);
    drawRiver(ctx);
    // mist over the bank
    ctx.drawImage(mistCanvas(), 0, 470, W, 130);
    if (V.dawn > 0) {
      var dg = ctx.createLinearGradient(0, H, 0, 0);
      dg.addColorStop(0, 'rgba(244,114,182,0.25)'); dg.addColorStop(0.5, 'rgba(255,209,102,0.1)'); dg.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = dg; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var t = V.t, i;
    // keyboard selection brackets
    var sel = V.kb ? selected() : null;
    if (sel && g.state() === 'play') {
      ctx.save(); ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
      var r = 22 + Math.sin(t * 6) * 1.5;
      for (i = 0; i < 4; i++) {
        var sx = i % 2 ? 1 : -1, sy = i < 2 ? -1 : 1;
        ctx.beginPath(); ctx.moveTo(sel.x + sx * r, sel.y + sy * (r - 7)); ctx.lineTo(sel.x + sx * r, sel.y + sy * r); ctx.lineTo(sel.x + sx * (r - 7), sel.y + sy * r); ctx.stroke();
      }
      ctx.restore();
    }
    if (g.state() !== 'play') return;
    // lives (endless) or clock (daily)
    if (!S.daily) {
      for (i = 0; i < 3; i++) {
        var on = i < 3 - S.lost, x = 18 + i * 20, y = 20;
        ctx.save();
        if (on) { glow(ctx, x, y, 14, COL.gold, 0.5); ctx.fillStyle = COL.gold; }
        else ctx.fillStyle = 'rgba(255,255,255,0.14)';
        lanternPath(ctx, x, y, 0.62); ctx.fill(); ctx.restore();
      }
      var hrI = Math.min(HOURS.length - 1, Math.floor(S.T / HOUR));
      TA.text(ctx, HOURS[hrI], W / 2, 18, 14, '#e4e9ff', 'center', '800');
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(W / 2 - 50, 30, 100, 3);
      var dk = C(S.T / NIGHT_LEN, 0, 1), dgc = ctx.createLinearGradient(W / 2 - 50, 0, W / 2 + 50, 0);
      dgc.addColorStop(0, COL.violet); dgc.addColorStop(1, COL.gold);
      ctx.fillStyle = dgc; ctx.fillRect(W / 2 - 50, 30, 100 * dk, 3);
      TA.text(ctx, 'dawn', W / 2 + 56, 31, 9, 'rgba(255,209,102,0.8)', 'left', '700');
      var mult = Math.min(3, 1 + Math.floor(S.streak / 8));
      if (S.streak >= 2) TA.text(ctx, 'streak ' + S.streak + (mult > 1 ? '  x' + mult : ''), W - 12, 20, 12, mult > 1 ? COL.gold : '#c9d1f5', 'right', '700');
    } else {
      var left = Math.max(0, DAILY_LEN - S.T), sec = Math.ceil(left);
      var lc = left <= 10 ? (Math.floor(t * 4) % 2 ? COL.pink : '#ffffff') : '#e4e9ff';
      TA.text(ctx, Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2), W / 2, 20, 16, lc);
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(W / 2 - 50, 32, 100, 3);
      ctx.fillStyle = COL.gold; ctx.fillRect(W / 2 - 50, 32, 100 * C(1 - S.T / DAILY_LEN, 0, 1), 3);
      TA.text(ctx, '★ ' + S.starsHome + '   ✦ ' + S.saved, 12, 20, 12, '#c9d1f5', 'left', '700');
    }
    // slow motion: a soft pink edge while time is slowed
    if (g.timeScale < 0.95) {
      var sa = (1 - g.timeScale) * 1.2;
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.72);
      vg.addColorStop(0, 'rgba(244,114,182,0)'); vg.addColorStop(1, 'rgba(244,114,182,' + (0.32 * sa) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    // gust preview: where to tap to push the most urgent lantern toward its gap
    var pv = previewTarget();
    if (pv) {
      var L2 = pv.L, dir = pv.aim.x > L2.x ? 1 : -1, tx = L2.x - dir * 30, ty = L2.y + 16, pa = pv.a;
      var pulse = (t * 1.6) % 1;
      ctx.save(); ctx.globalAlpha = pa;
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(tx, ty, 11, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = pa * (1 - pulse); ctx.beginPath(); ctx.arc(tx, ty, 11 + pulse * 12, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = pa; ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(tx, ty, 3, 0, 6.283); ctx.fill();
      // arrow from the lantern toward the gap
      var ax0 = L2.x + dir * 18, ax1 = L2.x + dir * (18 + Math.min(42, Math.max(16, pv.aim.off * 0.6))), ay = L2.y - 6;
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax0, ay + 4); ctx.quadraticCurveTo((ax0 + ax1) / 2, ay - 6, ax1, ay - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax1, ay - 8); ctx.lineTo(ax1 - dir * 8, ay - 12); ctx.moveTo(ax1, ay - 8); ctx.lineTo(ax1 - dir * 6, ay - 1); ctx.stroke();
      ctx.restore();
    }
    // banner
    if (V.bannerT > 0) {
      var a = C(V.bannerT / 0.4, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '800 26px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,10,18,0.6)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(V.banner, W / 2, H * 0.3);
      TA.text(ctx, V.banner, W / 2, H * 0.3, 26, V.banner === 'Dawn' ? COL.gold : '#ffffff');
      if (V.bannerSub) {
        ctx.font = '700 14px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.lineWidth = 4;
        ctx.strokeText(V.bannerSub, W / 2, H * 0.3 + 28);
        TA.text(ctx, V.bannerSub, W / 2, H * 0.3 + 28, 14, COL.cyan, 'center', '700');
      }
      ctx.globalAlpha = 1;
    }
    // first-seconds hint
    if (V.hintT > 0 && S.lanterns.length) {
      var L = S.lanterns[0], ha = C(V.hintT / 0.6, 0, 1), px = L.x + (L.x < W / 2 ? 30 : -30), py = L.y + 18;
      var tap = (t * 1.2) % 1;
      ctx.save(); ctx.globalAlpha = ha;
      ctx.strokeStyle = 'rgba(191,239,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, 6 + tap * 18, 0, 6.283); ctx.globalAlpha = ha * (1 - tap); ctx.stroke();
      ctx.globalAlpha = ha; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px, py, 4, 0, 6.283); ctx.fill();
      ctx.font = '700 14px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,10,18,0.7)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText('Tap beside a lantern to blow it away', W / 2, 470);
      TA.text(ctx, 'Tap beside a lantern to blow it away', W / 2, 470, 14, '#ffffff', 'center', '700');
      ctx.restore();
    }
  }

  /* The lantern that most needs a push: off its gap line and close to the
     next row. Its preview fades in as the row gets near. */
  function previewTarget() {
    if (!S || S.ending > 0 || V.hintT > 0.6) return null;
    var best = null;
    for (var i = 0; i < S.lanterns.length; i++) {
      var L = S.lanterns[i];
      if (L.y > 590) continue;
      var aim = aimFor(S, L);
      if (!aim || aim.inside || aim.off < 10) continue;
      var dist = L.y - (aim.row.y + aim.row.down);
      if (dist < -6 || dist > 150) continue;
      if (!best || dist < best.dist) best = { L: L, aim: aim, dist: dist };
    }
    if (!best) return null;
    best.a = C((150 - best.dist) / 70, 0, 1) * (S.daily || V.hour >= 2 ? 0.55 : 0.85);
    return best;
  }

  function idle(g, dt) {
    V.t += dt;
    if (!S) return;
    if (g.state() === 'ready') {
      // gentle preview: a lantern or two rises with no danger
      var i;
      if (S.lanterns.length < 2 && Math.random() < dt * 0.6) S.lanterns.push({ id: 900 + Math.floor(Math.random() * 99), x: 80 + Math.random() * 240, y: LAUNCH_Y, vx: 0, vy: -20, stars: 0, ph: Math.random() * 6, near: 99 });
      for (i = S.lanterns.length - 1; i >= 0; i--) {
        var L = S.lanterns[i]; L.y -= 26 * dt; L.x += Math.sin(V.t * 0.8 + L.ph) * 8 * dt;
        if (L.y < -20) S.lanterns.splice(i, 1);
      }
    } else updateVisuals(g, dt);
  }

  var DIRS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], Space: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  function cycle(dirn) {
    if (!S.lanterns.length) return;
    var list = S.lanterns.slice().sort(function (a, b) { return a.x - b.x; });
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === V.sel) idx = i;
    idx = (idx + dirn + list.length) % list.length;
    V.sel = list[idx].id; V.selT = V.t;
    TA.sfx('click');
  }

  if (DEBUG) {
    window.__lanternFloat = function () { return S; };
    window.__lanternFloatSim = { step: step, gust: gust, clone: clone, params: params, newState: newState, rowClear: rowClear, aimFor: aimFor, LR: LR, SAFE_Y: SAFE_Y, GUST_R: GUST_R, setRng: function (a, b) { rowRng = a; spawnRng = b; }, V: V };
  }

  TA.run({
    slug: 'lantern-float', width: W, height: H, maxScale: 1.25,
    coachIn: 'pill',
    /* the night waits for the player's first touch, so nobody loses a lantern while reading */
    waitForInput: true, waitText: 'Tap the sky to light the first lantern',
    modes: [
      { id: 'endless', label: 'Full night', hint: 'Five hours from 10 PM to dawn. Burn out 3 lanterns and the night ends early.' },
      { id: 'daily', label: "Today's run", hint: 'One 2-minute night, the same sky for everyone today. Score = stars + lanterns saved.' }
    ],
    seedSalt: 53,
    setup: setup,
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onMode: function (g, mode) { g.stat('left', mode === 'daily' ? '2:00' : '3 lives'); },
    down: function (g, p) {
      V.kb = false; // pointer play hides the keyboard marker
      doGust(g, p.x, p.y);
    },
    key: function (g, k) {
      if (k === 'KeyQ' || k === 'ShiftLeft') { V.kb = true; cycle(-1); return; }
      if (k === 'KeyE' || k === 'ShiftRight') { V.kb = true; cycle(1); return; }
      var d = DIRS[k];
      if (!d) return;
      if (!V.kb) { V.kb = true; V.sel = -1; updateVisuals(g, 0); }
      var L = selected();
      if (!L) return;
      doGust(g, L.x - d[0] * 24, L.y - d[1] * 24);
    }
  });
})();
