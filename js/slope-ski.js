/* Slope Ski - a top-down neon downhill slalom. Hold left or right (or drag)
   to carve; the skier's heading swings toward your steer at a limited turn
   rate. Pointing down the fall line gains speed, traversing and hard carves
   scrub it. Pass between each pair of flags: a pass close to a pole is a
   TIGHT line and builds the combo faster. Trees and rocks knock you down,
   ramps throw you into the air where steering spins you for trick points.
   Endless: the mountain gets steeper, faster and narrower; three misses
   (missed gates or crashes) end the run. Today's run: one seeded 40-gate
   course to the finish line, scored on time (missed gate +3 s, tight lines
   and clean tricks take time off).
   Fairness: every gate is placed only after the game's own fixed-step ski
   physics, driven by a plain steer-to-the-gate controller at the turning
   limit, proves it reachable at the segment's top speed from the left edge,
   centre and right edge of the previous gate (heading straight down), from
   its centre while already carving hard either way, and from 34 px outside
   either pole (so one miss can always be recovered). Trees and rocks are
   then placed only where they stay clear of the five in-gate proof lines,
   so each of those is also a clean line. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EAF6FF', dim: '#8C95B8', red: '#FF5C7A'
  };

  /* ---------- ski physics (shared by the game, the course proof and tests) ---------- */
  var DT = 1 / 60;          // fixed physics step
  var TR = 3.3;             // turn rate, rad/s
  var THMAX = 1.15;         // hardest carve, rad from the fall line (~66 degrees)
  var CS = 0.16;            // speed scrubbed per radian of carve
  var SR = 6;               // skier collision radius
  var XMIN = 10, XMAX = W - 10;
  /* Endless warm-up: the first WARM_GATES gates cost no life (missed or crashed), and the
     straight-down line from the start stays clear of trees and rocks for the first CLEAR_GATES */
  var WARM_GATES = 10, CLEAR_GATES = 10, EASY_GATES = 12;  /* ...and the first EASY_GATES are a gentler, slower, roomier slope */
  var SPIN = 11;            // air spin rate at full steer, rad/s (~630 deg/s)
  var TIGHT = 18;           // a pass this close to a pole is a tight line
  var DAILY_GATES = 40, LIMIT = 150, MISS_PEN = 3;

  function params(d) {
    var vT = 290 + 290 * d, G = 330 * vT / 290;
    return { d: d, vT: vT, G: G, K: G / (vT * vT) };
  }
  function airTime(v) { return C(0.35 + v / 700, 0.5, 1.2); }

  /* One fixed step. k: {x, y, th, v, air}. s: steer -1..1. Returns 1 on landing. */
  function stepSki(k, s, P) {
    var ev = 0;
    if (k.air > 0) {
      k.air -= DT; k.w = 0;
      k.x += k.v * Math.sin(k.th) * DT; k.y += k.v * Math.cos(k.th) * DT;
      if (k.air <= 0) { k.air = 0; ev = 1; }
    } else {
      var dth = C(s * THMAX - k.th, -TR * DT, TR * DT);
      k.th += dth; k.w = dth / DT;
      k.v += (P.G * Math.cos(k.th) - P.K * k.v * k.v) * DT;
      k.v *= 1 - CS * Math.abs(dth);
      if (k.v < 70) k.v += 160 * DT;
      k.x += k.v * Math.sin(k.th) * DT; k.y += k.v * Math.cos(k.th) * DT;
    }
    if (k.x < XMIN || k.x > XMAX) {
      k.x = C(k.x, XMIN, XMAX); k.edge = 1;
      if (!k.air) { k.v *= 1 - 1.2 * DT; k.th *= 1 - 5 * DT; }
    } else k.edge = 0;
    return ev;
  }
  /* takes off when the skier crosses a ramp's lip on the ground */
  function checkRamp(k, py, ramps) {
    if (k.air > 0) return null;
    for (var i = 0; i < ramps.length; i++) {
      var r = ramps[i];
      if (py < r.y && k.y >= r.y && Math.abs(k.x - r.x) < r.w / 2 && k.v > 90) {
        k.air = k.airMax = airTime(k.v); k.v *= 1.04; return r;
      }
    }
    return null;
  }
  /* the plain controller the proof uses: steer the heading toward the gate centre */
  function steerTo(k, tx, ty) {
    var thd = Math.atan2(tx - k.x, Math.max(24, ty - k.y));
    return C((thd + (thd - k.th) * 0.5) / THMAX, -1, 1);
  }
  /* simulate one segment from a start state to a gate; ok if it crosses inside with margin */
  function simSeg(st, gate, P, ramps, keepPath) {
    var k = { x: st.x, y: st.y, th: st.th, v: st.v, air: 0 }, path = keepPath ? [] : null;
    for (var n = 0; n < 900; n++) {
      var py = k.y, px = k.x;
      stepSki(k, steerTo(k, gate.cx, gate.y), P);
      checkRamp(k, py, ramps);
      if (path) path.push(k.x, k.y);
      if (k.y >= gate.y) {
        var f = (gate.y - py) / Math.max(0.001, k.y - py), xc = px + (k.x - px) * f;
        return { ok: Math.abs(xc - gate.cx) <= gate.w / 2 - 12, x: xc, path: path, k: k };
      }
    }
    return { ok: false, path: path, k: k };
  }

  /* ---------- course ---------- */
  function newCourse(mode, rng) {
    return { mode: mode, rng: rng, gates: [], obs: [], ramps: [], decor: [], sinceRamp: 0, side: rng() < 0.5 ? -1 : 1, finishY: 0, fails: 0 };
  }
  function diffOf(course, i) {
    if (course.mode === 'daily') return 0.12 + 0.6 * i / DAILY_GATES;
    return 1 - Math.exp(-i / 45);
  }
  function proofStarts(prev, v) {
    if (!prev.real) return { clear: [{ x: prev.cx, y: prev.y, th: 0, v: 70 }], reach: [] };
    var l = prev.cx - prev.w / 2, r = prev.cx + prev.w / 2;
    return {
      clear: [
        { x: l + 8, y: prev.y, th: 0, v: v }, { x: prev.cx, y: prev.y, th: 0, v: v }, { x: r - 8, y: prev.y, th: 0, v: v },
        // already carving flat out: a swing that far has scrubbed at least 15% of top speed
        { x: prev.cx, y: prev.y, th: -THMAX, v: v * 0.85 }, { x: prev.cx, y: prev.y, th: THMAX, v: v * 0.85 }
      ],
      reach: [{ x: C(l - 34, XMIN, XMAX), y: prev.y, th: 0, v: v }, { x: C(r + 34, XMIN, XMAX), y: prev.y, th: 0, v: v }]
    };
  }
  function genGate(course) {
    var rng = course.rng, i = course.gates.length;
    var prev = i ? course.gates[i - 1] : { y: 0, cx: W / 2, w: 0, real: false };
    var d = diffOf(course, i), P = params(d), easy = course.mode === 'endless' && i < EASY_GATES;
    if (easy) { var vE = P.vT * (0.74 + 0.026 * i), GE = 330 * vE / 290; P = { d: d, vT: vE, G: GE, K: GE / (vE * vE) }; }
    var jump = i >= 3 && course.sinceRamp >= 4 + Math.floor(rng() * 4);
    // gates spread out as the slope gets faster: about 0.9 s apart at first, 0.65 s at the top
    var D = (i ? P.vT * (0.85 - 0.22 * d) * (easy ? 1.3 : 1) + rng() * 50 : 460) + (jump ? 120 : 0);
    var w = Math.round(118 - 54 * d + rng() * 8);
    if (rng() < 0.82) course.side = -course.side;
    var off = 26 + 40 * d + rng() * (70 + 150 * d);
    var gate, ramps, res, starts = proofStarts(prev, P.vT), paths;
    for (var a = 0; a < 14; a++) {
      if (a === 7) off = 0;
      if (a > 7) D += 45;
      var cx = prev.cx + course.side * off;
      if (cx < w / 2 + 18 || cx > W - w / 2 - 18) { course.side = -course.side; cx = prev.cx + course.side * off; }
      cx = C(cx, w / 2 + 18, W - w / 2 - 18);
      gate = { y: prev.y + D, cx: cx, w: w, P: P, d: d, idx: i, real: true, col: i % 2 ? COL.blue : COL.pink, st: 0, stT: 0, tight: 0 };
      ramps = [];
      if (jump && a < 4) ramps.push({ x: C(prev.cx + (cx - prev.cx) * 0.25, 40, W - 40), y: prev.y + 110, w: 46, h: 22, used: 0 });
      paths = []; res = true;
      var all = starts.clear.concat(starts.reach);
      for (var s = 0; s < all.length && res; s++) {
        var r = simSeg(all[s], gate, P, ramps, s < starts.clear.length);
        if (!r.ok) res = false; else if (r.path) paths.push(r.path);
      }
      if (res) break;
      course.fails++;
      off *= 0.72;
    }
    gate.proofOk = res;
    course.gates.push(gate);
    if (ramps.length) { course.ramps.push(ramps[0]); course.sinceRamp = 0; } else course.sinceRamp++;
    placeObstacles(course, prev, gate, ramps, paths, d);
    return gate;
  }
  function clearOf(paths, x, y, rad) {
    for (var p = 0; p < paths.length; p++) {
      var pa = paths[p];
      for (var j = 0; j < pa.length; j += 2) {
        var dx = pa[j] - x, dy = pa[j + 1] - y;
        if (dx * dx + dy * dy < rad * rad) return false;
      }
    }
    return true;
  }
  function placeObstacles(course, prev, gate, ramps, paths, d) {
    var rng = course.rng, lo = prev.y + 30, hi = gate.y - 30, i;
    if (!prev.real) lo = prev.y + 160;
    var n = Math.round(1 + 5.5 * d + rng() * 2.2);
    if (course.mode === 'daily') n += 1;
    var placed = 0, mine = [];
    for (var t = 0; t < n * 14 && placed < n && hi > lo; t++) {
      var tree = rng() < 0.62, r = tree ? 12 + rng() * 4 : 10 + rng() * 3;
      var x = 16 + rng() * (W - 32), y = lo + rng() * (hi - lo);
      if (!clearOf(paths, x, y, r + SR + 8)) continue;
      if (course.mode === 'endless' && gate.idx < CLEAR_GATES && Math.abs(x - W / 2) < r + SR + 22) continue;
      var ok = true;
      for (i = 0; i < mine.length && ok; i++) {
        var o = mine[i]; if (TA.dist(o.x, o.y, x, y) < o.r + r + 12) ok = false;
      }
      for (i = 0; i < ramps.length && ok; i++) if (Math.abs(ramps[i].x - x) < 46 && Math.abs(ramps[i].y - y) < 70) ok = false;
      if (!ok) continue;
      mine.push({ x: x, y: y, r: r, tree: tree, rot: rng() * TAU, hitT: 0 });
      placed++;
    }
    // kept sorted by y so collision checks can stop early
    mine.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < mine.length; i++) course.obs.push(mine[i]);
    // forest edge, purely scenery (the skier never reaches it)
    for (var e = prev.y; e < gate.y; e += 26 + rng() * 26) {
      course.decor.push({ x: rng() < 0.5 ? -8 + rng() * 12 : W + 8 - rng() * 12, y: e, r: 13 + rng() * 9, rot: rng() * TAU });
    }
  }

  /* ---------- glow sprites ---------- */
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

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    var course = newCourse(g.mode === 'daily' ? 'daily' : 'endless', g.rng);
    S = {
      course: course,
      k: { x: W / 2, y: 0, th: 0, v: 70, air: 0, airMax: 0, w: 0, edge: 0 },
      spin: 0, steer: 0, touch: null, camY: -170, sy: 170, acc: 0,
      phase: 'run', phaseT: 0, crashT: 0, inv: 0, tumble: 0,
      lives: 3, streak: 0, combo: 0, bestCombo: 0, next: 0, passed: 0, tight: 0, missed: 0, crashes: 0,
      tricks: 0, time: 0, penalty: 0, bonus: 0, dist: 0, distPts: 0, topV: 0,
      trail: [], snow: [], wrings: [], banner: '', bannerSub: '', bannerT: 0, bannerCol: COL.white,
      hissT: 0, windT: 0, statT: 0, demo: false, hintT: 4, lastGateFx: null, finishT: 0
    };
    if (course.mode === 'daily') {
      for (var i = 0; i < DAILY_GATES; i++) genGate(course);
      course.finishY = course.gates[DAILY_GATES - 1].y + 260;
    } else ensureCourse();
    g.stat('time', '0.0');
    g.stat('gates', course.mode === 'daily' ? '0/' + DAILY_GATES : '0');
  }
  function ensureCourse() {
    var c = S.course;
    if (c.mode === 'daily') return;
    while (!c.gates.length || c.gates[c.gates.length - 1].y < S.camY + H + 700) genGate(c);
    // forget what is far above the screen
    var top = S.camY - 200;
    while (c.obs.length && c.obs[0].y < top) c.obs.shift();
    while (c.decor.length && c.decor[0].y < top) c.decor.shift();
    while (c.ramps.length && c.ramps[0].y < top) c.ramps.shift();
  }
  function curP() {
    var c = S.course, gt = c.gates[Math.min(S.next, c.gates.length - 1)];
    return gt.P;
  }
  function mult() { return Math.min(8, 1 + Math.floor(S.combo / 4)); }
  function slopeDeg(d) { return Math.round(15 + 25 * d); }
  function kmh(v) { return Math.round(v / 20 * 3.6); }
  function fmtT(t) { return t.toFixed(2) + ' s'; }

  /* ---------- input ---------- */
  function inputSteer(g) {
    var s = 0, k = g.keys;
    if (k.ArrowLeft || k.KeyA) s -= 1;
    if (k.ArrowRight || k.KeyD) s += 1;
    if (S.touch) s += S.touch.s;
    return C(s, -1, 1);
  }

  /* ---------- world fx (in world coordinates, so they scroll with the slope) ---------- */
  function snow(x, y, n, ang, spread, speed, col) {
    for (var i = 0; i < n; i++) {
      if (S.snow.length > 260) S.snow.shift();
      var a = ang + (Math.random() - 0.5) * spread, sp = speed * (0.4 + Math.random() * 0.8);
      S.snow.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.45, max: 0.8, r: 1.2 + Math.random() * 2.2, col: col || (Math.random() < 0.7 ? '#dff6ff' : COL.cyan) });
    }
  }
  function wring(x, y, col, r, life) { if (S.wrings.length < 24) S.wrings.push({ x: x, y: y, col: col, r: r, life: life, max: life }); }
  function banner(str, sub, col, t) { S.banner = str; S.bannerSub = sub || ''; S.bannerCol = col || COL.white; S.bannerT = t || 1.2; }
  function scoreText(g, str, col, size) { g.fx.text(C(S.k.x, 80, W - 80), S.k.y - S.camY - 30, str, col, size || 16); }

  /* ---------- one fixed step of the run ---------- */
  function tick(g) {
    var k = S.k, c = S.course, P = curP(), demo = S.demo;
    if (!demo && S.phase === 'run') S.time += DT;
    S.phaseT += DT;
    var s = demo ? demoSteer() : inputSteer(g);
    if (S.phase === 'out' || S.phase === 'finish') s = 0;
    S.steer = s;
    var py = k.y, px = k.x;

    if (S.phase === 'crash' || S.phase === 'out') {
      S.crashT -= DT; if (S.phase === 'crash' || S.tumble) S.tumble += DT * 9;
      k.v *= Math.exp(-2.2 * DT);
      k.x += k.v * Math.sin(k.th) * DT; k.y += k.v * Math.cos(k.th) * DT;
      k.x = C(k.x, XMIN, XMAX);
      if (Math.random() < 0.4) snow(k.x, k.y, 1, -Math.PI / 2, 2, 60);
      if (S.crashT <= 0 && S.phase === 'crash') { S.phase = 'run'; S.inv = 1.1; k.th = 0; S.tumble = 0; }
    } else if (S.phase === 'finish') {
      k.v *= Math.exp(-2.6 * DT); k.th *= Math.exp(-4 * DT);
      k.x += k.v * Math.sin(k.th) * DT; k.y += k.v * Math.cos(k.th) * DT;
      if (k.v > 60 && Math.random() < 0.8) snow(k.x, k.y + 8, 2, Math.random() < 0.5 ? 0.3 : Math.PI - 0.3, 0.6, 180);
    } else {
      if (k.air > 0) S.spin += s * SPIN * DT;
      var landed = stepSki(k, s, P);
      var ramp = checkRamp(k, py, c.ramps);
      if (ramp) takeOff(g, ramp);
      if (landed) land(g);
      if (!k.air && S.inv <= 0 && S.phase === 'run') hitObstacles(g);
      carveFx(g);
    }
    if (S.inv > 0) S.inv -= DT;

    // gates
    var gt = c.gates[S.next];
    if (gt && py < gt.y && k.y >= gt.y) {
      var f = (gt.y - py) / Math.max(0.001, k.y - py), xc = px + (k.x - px) * f;
      gateCross(g, gt, xc);
    }
    if (c.mode === 'daily' && (S.phase === 'run' || S.phase === 'crash') && py < c.finishY && k.y >= c.finishY) finish(g);
    if (!demo && c.mode === 'daily' && S.phase === 'run' && S.time + S.penalty - S.bonus >= LIMIT) timeUp(g);

    // distance points (endless)
    if (k.y > S.dist) {
      if (!demo && c.mode === 'endless' && S.phase !== 'out') {
        S.distPts += (k.y - S.dist) / 20;
        if (S.distPts >= 1) { var n = Math.floor(S.distPts); S.distPts -= n; g.addScore(n); }
      }
      S.dist = k.y;
    }
    if (!demo && k.v > S.topV) S.topV = k.v;

    // trail
    if (!k.air && S.phase !== 'crash') S.trail.push({ x: k.x, y: k.y, th: k.th, a: 1 });
    else if (S.trail.length) S.trail.push(null);
    if (S.trail.length > 150) S.trail.shift();

    // camera: look further ahead when fast
    var want = 175 - C((k.v - 300) / 280, 0, 1) * 45;
    S.sy += (want - S.sy) * (1 - Math.exp(-2 * DT));
    if (S.phase !== 'finish') S.camY = k.y - S.sy;
    ensureCourse();

    if (S.phase === 'out' && S.phaseT > 0.5 && !demo) endRun(g);
    if (S.phase === 'finish' && S.phaseT > 1.4 && !demo) endRun(g);
  }

  function demoSteer() {
    var gt = S.course.gates[S.next], k = S.k;
    if (!gt) return 0;
    if (k.air > 0) return 0;
    return steerTo(k, gt.cx, gt.y);
  }

  function carveFx(g) {
    var k = S.k;
    if (k.air) return;
    var carve = Math.abs(k.w) / TR;
    if (carve > 0.3 && k.v > 120) {
      var n = carve > 0.8 ? 2 : 1, sg = k.w > 0 ? -1 : 1;
      // out of the turn and a little uphill
      var vx = sg * Math.cos(k.th) - 0.45 * Math.sin(k.th), vy = -sg * Math.sin(k.th) - 0.45 * Math.cos(k.th);
      var tx = k.x - Math.sin(k.th) * 8, ty = k.y - Math.cos(k.th) * 8;
      snow(tx, ty, n, Math.atan2(vy, vx), 0.8, 90 + k.v * 0.35);
      if (!S.demo) {
        S.hissT -= DT;
        if (S.hissT <= 0) { S.hissT = 0.085; TA.tone({ noise: true, f: 2600 + k.v * 2, f2: 1400, d: 0.1, v: 0.025 + 0.04 * carve, hp: true }); }
      }
    } else if (Math.abs(k.th) > 0.8 && k.v > 140 && Math.random() < 0.3) {
      snow(k.x, k.y, 1, k.th > 0 ? Math.PI * 0.9 : Math.PI * 0.1, 0.5, 70);
    }
    if (k.edge && k.v > 90) {
      snow(k.x, k.y, 2, k.x < W / 2 ? 0 : Math.PI, 1.2, 140);
      if (!S.demo && Math.random() < 0.1) g.sfx('tick');
    }
    if (!S.demo && k.v > 420) {
      S.windT -= DT;
      if (S.windT <= 0) { S.windT = 0.32; TA.tone({ noise: true, f: 500 + (k.v - 420) * 2, f2: 900, d: 0.34, v: 0.03 + C((k.v - 420) / 200, 0, 1) * 0.04 }); }
    }
  }

  function takeOff(g, ramp) {
    ramp.used = 1;
    S.spin = 0;
    snow(S.k.x, S.k.y, 10, -Math.PI / 2, 1.4, 160, COL.gold);
    wring(ramp.x, ramp.y, COL.gold, 40, 0.4);
    if (S.demo) return;
    g.sfx('jump'); g.sfx('whoosh'); g.buzz(10);
    scoreText(g, 'AIR!', COL.gold, 18);
  }

  function land(g) {
    var k = S.k, rot = S.spin, turns = Math.round(rot / TAU), off = Math.abs(rot - turns * TAU);
    S.spin = 0;
    snow(k.x, k.y, 14, Math.PI / 2, TAU, 150);
    wring(k.x, k.y, COL.cyan, 28, 0.3);
    if (S.demo) return;
    g.sfx('land'); g.fx.shake(3, 0.12);
    if (off > 0.8) {
      k.v *= 0.55;
      g.sfx('miss'); g.buzz(25);
      banner('SKETCHY', 'land straight to keep your speed', COL.red, 1.0);
      return;
    }
    var n = Math.abs(turns);
    if (n === 0) {
      if (S.course.mode === 'endless') { g.addScore(20); scoreText(g, '+20', COL.white, 14); }
      return;
    }
    S.tricks++;
    var name = (n * 360) + (turns > 0 ? ' RIGHT' : ' LEFT');
    g.sfx('power'); g.fx.flash(COL.gold, 0.12);
    wring(k.x, k.y, COL.gold, 60, 0.45);
    if (S.course.mode === 'endless') {
      var pts = [0, 150, 400, 800, 1300][Math.min(4, n)] * mult();
      g.addScore(pts);
      banner(name, '+' + pts, COL.gold, 1.2);
    } else {
      var tb = 0.5 * n; S.bonus += tb;
      banner(name, '-' + tb.toFixed(1) + ' s', COL.gold, 1.2);
    }
  }

  function hitObstacles(g) {
    var k = S.k, obs = S.course.obs;
    for (var i = 0; i < obs.length; i++) {
      var o = obs[i];
      if (o.y < k.y - 40) continue;
      if (o.y > k.y + 40) break;
      var dx = k.x - o.x, dy = k.y - o.y, d = Math.hypot(dx, dy);
      if (d < o.r + SR) { crash(g, o, dx, dy, d); return; }
    }
  }

  function crash(g, o, dx, dy, d) {
    var k = S.k;
    if (S.demo) { // the attract skier just bounces off
      k.x = C(o.x + dx / (d || 1) * (o.r + SR + 2), XMIN, XMAX); k.v *= 0.6; return;
    }
    o.hitT = 0.5;
    S.phase = 'crash'; S.crashT = 0.8; S.phaseT = 0; S.crashes++;
    S.combo = 0; S.streak = 0;
    var a = Math.atan2(dy, dx);
    k.x = C(o.x + Math.cos(a) * (o.r + SR + 3), XMIN, XMAX); k.y = Math.max(k.y, o.y + Math.sin(a) * (o.r + SR + 3));
    k.v *= 0.3; k.th = C(k.th + (dx > 0 ? 0.5 : -0.5), -THMAX, THMAX); k.air = 0;
    snow(k.x, k.y, 26, 0, TAU, 230);
    snow(o.x, o.y, 12, 0, TAU, 150, o.tree ? COL.green : COL.violet);
    g.sfx('hurt'); g.fx.shake(9, 0.3); g.fx.flash(COL.red, 0.22); g.fx.hitstop(0.08); g.buzz([30, 30, 50]);
    if (S.course.mode === 'endless' && S.next < WARM_GATES) {
      banner(o.tree ? 'TREE!' : 'ROCK!', 'warm-up: no life lost', COL.gold, 1.1);
    } else if (S.course.mode === 'endless') {
      S.lives--;
      banner(o.tree ? 'TREE!' : 'ROCK!', S.lives > 0 ? S.lives + (S.lives === 1 ? ' miss left' : ' misses left') : 'out of the race', COL.red, 1.2);
      if (S.lives <= 0) out(g);
    } else banner(o.tree ? 'TREE!' : 'ROCK!', 'get up and go', COL.red, 1.0);
  }

  function gateCross(g, gt, xc) {
    S.next++;
    if (S.phase === 'out') { gt.st = 0; return; }
    var l = gt.cx - gt.w / 2, r = gt.cx + gt.w / 2, daily = S.course.mode === 'daily';
    if (xc > l - 3 && xc < r + 3) {
      var dd = Math.min(Math.abs(xc - l), Math.abs(r - xc)), tight = dd < TIGHT;
      gt.st = 1; gt.stT = 0; gt.tight = tight ? 1 : 0;
      wring(gt.cx, gt.y, tight ? COL.gold : COL.green, gt.w * 0.7, 0.45);
      snow(l, gt.y, 5, 0, TAU, 90, gt.col); snow(r, gt.y, 5, 0, TAU, 90, gt.col);
      if (S.demo) return;
      S.passed++; S.streak++;
      S.combo += tight ? 2 : 1; if (S.combo > S.bestCombo) S.bestCombo = S.combo;
      if (tight) S.tight++;
      var m = mult();
      if (daily) {
        if (tight) { S.bonus += 0.1; scoreText(g, 'TIGHT -0.1 s', COL.gold, 17); }
        else scoreText(g, m > 1 ? 'x' + m : 'GATE', COL.green, 14);
        g.stat('gates', S.passed + '/' + DAILY_GATES);
      } else {
        var pts = (tight ? 60 : 25) * m;
        g.addScore(pts);
        scoreText(g, (tight ? 'TIGHT +' : '+') + pts, tight ? COL.gold : COL.green, tight ? 18 : 15);
        g.stat('gates', S.passed);
        if (S.passed % 10 === 0) { banner('STEEPER', slopeDeg(curP().d) + '\u00b0 slope \u00b7 ' + kmh(curP().vT) + ' km/h', COL.cyan, 1.3); g.sfx('whoosh'); }
        if (S.streak > 0 && S.streak % 15 === 0 && S.lives < 3) { S.lives++; banner('+1 LIFE', S.streak + ' gates in a row', COL.green, 1.2); g.sfx('power'); }
      }
      g.sfx('combo', Math.min(13, S.combo)); if (tight) g.sfx('coin', Math.min(9, m));
      if (m > 1 && (S.combo % 4 === 0 || (tight && S.combo % 4 === 1))) banner('x' + m + ' COMBO', '', COL.gold, 0.8);
      g.buzz(6);
    } else {
      gt.st = -1; gt.stT = 0;
      if (S.demo) return;
      S.missed++; S.combo = 0; S.streak = 0;
      g.sfx('miss'); g.fx.shake(5, 0.2); g.fx.flash(COL.red, 0.15); g.buzz(40);
      if (daily) {
        S.penalty += MISS_PEN;
        banner('MISSED GATE', '+' + MISS_PEN + ' s', COL.red, 1.1);
      } else if (gt.idx < WARM_GATES) {
        banner('MISSED GATE', 'warm-up: no life lost', COL.gold, 1.1);
      } else {
        S.lives--;
        banner('MISSED GATE', S.lives > 0 ? S.lives + (S.lives === 1 ? ' miss left' : ' misses left') : 'out of the race', COL.red, 1.2);
        if (S.lives <= 0) out(g);
      }
    }
    if (!daily && !S.demo && S.next === WARM_GATES && S.phase !== 'out') { banner('WARM-UP DONE', 'a miss costs a life from here', COL.cyan, 1.4); g.sfx('power'); }
  }

  function out(g) {
    if (S.phase === 'out') return;
    S.phase = 'out'; S.phaseT = 0; g.timeScale = 0.45;
    g.sfx('boom'); g.fx.shake(12, 0.4);
  }
  function finish(g) {
    if (S.demo) { S.phase = 'finish'; S.phaseT = 0; return; }
    S.phase = 'finish'; S.phaseT = 0;
    // any gate not yet crossed counts as missed
    while (S.next < S.course.gates.length) { var gt = S.course.gates[S.next++]; gt.st = -1; S.missed++; S.penalty += MISS_PEN; }
    var T = finalTime();
    g.setScore(Math.max(0, Math.round((LIMIT - T) * 100)));
    g.sfx('win'); g.fx.flash(COL.gold, 0.3); g.buzz([20, 30, 20]);
    for (var i = 0; i < 6; i++) snow(40 + i * 64, S.course.finishY, 10, -Math.PI / 2, 1.6, 260, [COL.gold, COL.pink, COL.cyan, COL.green, COL.violet, COL.blue][i]);
    banner('FINISH  ' + fmtT(T), S.missed ? S.missed + ' missed gate' + (S.missed > 1 ? 's' : '') + ' +' + (S.missed * MISS_PEN) + ' s' : 'clean run!', COL.gold, 2);
    g.stat('time', T.toFixed(2));
  }
  function timeUp(g) {
    S.phase = 'out'; S.phaseT = 0; S.timeUp = true;
    g.setScore(0); g.sfx('lose');
    banner('TIME UP', '', COL.red, 2);
  }
  function finalTime() { return Math.max(0, S.time + S.penalty - S.bonus); }

  function endRun(g) {
    g.timeScale = 1;
    var daily = S.course.mode === 'daily';
    if (S.ended) return; S.ended = true;
    if (daily) {
      var T = finalTime();
      g.over({
        title: S.timeUp ? 'Time up' : 'Finish!',
        message: S.timeUp ? 'The course closes after ' + LIMIT + ' s. Keep your skis pointing down the hill to gain speed.'
          : 'Course time ' + fmtT(T) + ': skiing ' + fmtT(S.time) + (S.penalty ? ', +' + S.penalty + ' s for missed gates' : '') + (S.bonus > 0.001 ? ', −' + S.bonus.toFixed(1) + ' s for tight lines and tricks' : '') + '.',
        stats: [['Time', S.timeUp ? '—' : fmtT(T)], ['Gates', S.passed + '/' + DAILY_GATES], ['Tight', S.tight], ['Tricks', S.tricks], ['Top speed', kmh(S.topV) + ' km/h']],
        delay: 300
      });
    } else {
      var m = Math.round(S.k.y / 20);
      g.over({
        title: 'Out of the race',
        message: 'You skied ' + m + ' m in ' + Math.floor(S.time / 60) + ':' + ('0' + Math.floor(S.time % 60)).slice(-2) + ' and reached ' + kmh(curP().vT) + ' km/h slopes.',
        stats: [['Distance', m + ' m'], ['Gates', S.passed], ['Tight', S.tight], ['Best combo', S.bestCombo], ['Top speed', kmh(S.topV) + ' km/h']],
        delay: 300
      });
    }
  }

  /* ---------- frame update ---------- */
  function update(g, dt, rawDt) {
    S.acc += dt;
    var n = 0;
    while (S.acc >= DT && n < 4) { S.acc -= DT; tick(g); n++; }
    if (S.acc > DT) S.acc = 0;
    visuals(dt);
    if (!S.demo) {
      S.statT -= dt;
      if (S.statT <= 0 && S.phase !== 'finish') {
        S.statT = 0.1;
        g.stat('time', S.course.mode === 'daily' ? Math.max(0, S.time + S.penalty - S.bonus).toFixed(1) : S.time.toFixed(1));
      }
    }
  }
  function visuals(dt) {
    var i;
    for (i = S.snow.length - 1; i >= 0; i--) {
      var p = S.snow[i]; p.life -= dt;
      if (p.life <= 0) { S.snow.splice(i, 1); continue; }
      var kk = Math.exp(-3.2 * dt); p.vx *= kk; p.vy *= kk;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = S.wrings.length - 1; i >= 0; i--) { S.wrings[i].life -= dt; if (S.wrings[i].life <= 0) S.wrings.splice(i, 1); }
    for (i = 0; i < S.trail.length; i++) if (S.trail[i]) S.trail[i].a -= dt * 0.55;
    var gs = S.course.gates;
    for (i = Math.max(0, S.next - 3); i < Math.min(gs.length, S.next + 1); i++) gs[i].stT += dt;
    var obs = S.course.obs;
    for (i = 0; i < obs.length; i++) if (obs[i].hitT > 0) obs[i].hitT -= dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.hintT > 0 && !S.demo) S.hintT -= dt;
  }

  /* ---------- drawing ---------- */
  function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

  function drawBg(g, ctx) {
    var cam = S.camY;
    // the sky-glow at the top of the slope warms from blue to violet as it steepens
    var gr = ctx.createLinearGradient(0, 0, 0, H), dd = C(curP().d, 0, 1);
    gr.addColorStop(0, 'rgb(' + Math.round(13 + 16 * dd) + ',' + Math.round(18 - 4 * dd) + ',' + Math.round(38 + 8 * dd) + ')'); gr.addColorStop(1, '#0a0e1c');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // wind ripples in the snow
    ctx.lineWidth = 1.2;
    var sp = 46, base = Math.floor(cam / sp);
    for (var r = -1; r < H / sp + 3; r++) {
      var row = base + r, y = row * sp - cam, h1 = hash(row * 7 + 3);
      ctx.strokeStyle = 'rgba(77,141,255,' + (0.05 + h1 * 0.05) + ')';
      ctx.beginPath();
      ctx.moveTo(-10, y + 10);
      ctx.bezierCurveTo(W * 0.3, y - 14 + h1 * 20, W * 0.6, y + 22 - h1 * 18, W + 10, y + 2);
      ctx.stroke();
    }
    // sparkles
    var cell = 64, cb = Math.floor(cam / cell);
    for (var cr = -1; cr < H / cell + 2; cr++) {
      var crow = cb + cr;
      for (var j = 0; j < 3; j++) {
        var hx = hash(crow * 13 + j * 101), hy = hash(crow * 29 + j * 7 + 5), ht = hash(crow * 3 + j * 17 + 9);
        var tw = 0.5 + 0.5 * Math.sin(g.t * 3 + ht * 20);
        ctx.fillStyle = 'rgba(234,246,255,' + (0.12 + 0.35 * tw * ht) + ')';
        ctx.fillRect(hx * W, crow * cell + hy * cell - cam, 1.6, 1.6);
      }
    }
    // edges of the piste
    var eg = ctx.createLinearGradient(0, 0, 40, 0);
    eg.addColorStop(0, 'rgba(4,5,12,0.75)'); eg.addColorStop(1, 'rgba(4,5,12,0)');
    ctx.fillStyle = eg; ctx.fillRect(0, 0, 40, H);
    eg = ctx.createLinearGradient(W, 0, W - 40, 0);
    eg.addColorStop(0, 'rgba(4,5,12,0.75)'); eg.addColorStop(1, 'rgba(4,5,12,0)');
    ctx.fillStyle = eg; ctx.fillRect(W - 40, 0, 40, H);
    ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(244,114,182,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(XMIN - 3, 0); ctx.lineTo(XMIN - 3, H); ctx.moveTo(XMAX + 3, 0); ctx.lineTo(XMAX + 3, H); ctx.stroke();
    ctx.setLineDash([]);
  }

  function star(ctx, x, y, r, n, inner, rot) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = rot + i / (n * 2) * TAU, rr = i % 2 ? r * inner : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function drawTree(ctx, x, y, r, rot, hit, dim) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.45, r * 1.05, r * 0.8, 0, 0, TAU); ctx.fill();
    if (!dim) glow(ctx, x, y, r * 2.2, COL.green, 0.35);
    ctx.lineWidth = 2;
    ctx.fillStyle = dim ? '#0b1710' : '#0f2414';
    ctx.strokeStyle = hit > 0 ? '#ffffff' : (dim ? 'rgba(163,230,53,0.35)' : COL.green);
    star(ctx, x, y, r, 7, 0.58, rot); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = dim ? 'rgba(163,230,53,0.25)' : 'rgba(163,230,53,0.6)'; ctx.lineWidth = 1.5;
    star(ctx, x, y, r * 0.55, 5, 0.55, -rot); ctx.stroke();
    ctx.fillStyle = dim ? 'rgba(234,246,255,0.3)' : COL.white;
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill();
  }
  function drawRock(ctx, o, y) {
    var x = o.x, r = o.r;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 4, r * 1.1, r * 0.75, 0, 0, TAU); ctx.fill();
    glow(ctx, x, y, r * 2.6, COL.violet, 0.85);
    ctx.beginPath();
    for (var i = 0; i < 7; i++) {
      var a = o.rot + i / 7 * TAU, rr = r * (0.8 + 0.25 * hash((i + 1) * 31 + Math.floor(o.rot * 100)));
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85);
    }
    ctx.closePath();
    ctx.fillStyle = '#241a48'; ctx.fill();
    ctx.strokeStyle = o.hitT > 0 ? '#ffffff' : '#a98bff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(234,246,255,0.45)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.45, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
  }
  function drawRamp(ctx, rp, y, t) {
    var x = rp.x, w = rp.w, h = rp.h;
    glow(ctx, x, y - h / 2, 40, COL.cyan, 0.35);
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 6, y - h); ctx.lineTo(x + w / 2 - 6, y - h); ctx.lineTo(x + w / 2, y); ctx.lineTo(x - w / 2, y); ctx.closePath();
    var gr = ctx.createLinearGradient(0, y - h, 0, y);
    gr.addColorStop(0, 'rgba(53,217,242,0.08)'); gr.addColorStop(1, 'rgba(53,217,242,0.45)');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.stroke();
    ctx.lineWidth = 2;
    for (var i = 0; i < 2; i++) {
      var cy = y - h + 6 + i * 7, a = 0.5 + 0.5 * Math.sin(t * 8 - i * 1.5);
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.35 + 0.6 * a) + ')';
      ctx.beginPath(); ctx.moveTo(x - 7, cy); ctx.lineTo(x, cy + 4); ctx.lineTo(x + 7, cy); ctx.stroke();
    }
  }
  function drawGate(ctx, gt, y, next, t) {
    var l = gt.cx - gt.w / 2, r = gt.cx + gt.w / 2, col = gt.col;
    var a = next === 0 ? 1 : next === 1 ? 0.75 : next > 1 ? 0.5 : 0.55;
    // the line between the flags
    if (gt.st === 0) {
      ctx.globalAlpha = a;
      ctx.setLineDash([4, 7]); ctx.strokeStyle = 'rgba(234,246,255,0.28)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(l + 6, y); ctx.lineTo(r - 6, y); ctx.stroke(); ctx.setLineDash([]);
      // tight zones next to each pole
      ctx.strokeStyle = 'rgba(255,209,102,' + (next === 0 ? 0.55 + 0.25 * Math.sin(t * 6) : 0.35) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(l + 5, y); ctx.lineTo(l + TIGHT, y); ctx.moveTo(r - 5, y); ctx.lineTo(r - TIGHT, y); ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      var k = C(gt.stT / 0.5, 0, 1);
      ctx.globalAlpha = 1 - k * 0.7;
      ctx.strokeStyle = gt.st > 0 ? (gt.tight ? COL.gold : COL.green) : COL.red; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(l + 5, y); ctx.lineTo(r - 5, y); ctx.stroke();
      ctx.globalAlpha = 1;
      if (gt.st < 0) {
        ctx.strokeStyle = COL.red; ctx.lineWidth = 3;
        var mx = gt.cx;
        ctx.beginPath(); ctx.moveTo(mx - 8, y - 8); ctx.lineTo(mx + 8, y + 8); ctx.moveTo(mx + 8, y - 8); ctx.lineTo(mx - 8, y + 8); ctx.stroke();
      }
    }
    if (gt.st < 0) col = '#6b3346';
    for (var side = -1; side <= 1; side += 2) {
      var px = side < 0 ? l : r, wav = Math.sin(t * 7 + gt.idx + side) * 2;
      if (gt.st >= 0) glow(ctx, px, y, next === 0 ? 26 : 18, col, next === 0 ? 0.9 : 0.55);
      // flag: a little pennant pointing outward
      ctx.fillStyle = col; ctx.globalAlpha = gt.st < 0 ? 0.6 : 1;
      ctx.beginPath(); ctx.moveTo(px, y - 2); ctx.lineTo(px + side * 17, y - 9 + wav); ctx.lineTo(px + side * 2, y - 15); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(px + 3, y + 3, 4, 2.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(px, y, 3.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, y, 5.5, 0, TAU); ctx.stroke();
    }
    if (next === 0 && gt.st === 0) TA.text(ctx, String(gt.idx + 1), gt.cx, y + 15, 10, 'rgba(234,246,255,0.55)', 'center', '700');
  }
  function drawFinish(ctx, y, t) {
    var sq = 12;
    for (var r = 0; r < 2; r++) for (var x = 0; x < W; x += sq) {
      ctx.fillStyle = ((x / sq + r) % 2) ? 'rgba(255,209,102,0.85)' : 'rgba(8,10,18,0.9)';
      ctx.fillRect(x, y - sq + r * sq, sq, sq);
    }
    glow(ctx, W / 2, y, 160, COL.gold, 0.25 + 0.1 * Math.sin(t * 4));
    TA.text(ctx, 'FINISH', W / 2, y - 30, 22, COL.gold);
    // run-out: fences funnel in below the line, lit by little lamps
    ctx.lineWidth = 2;
    for (var sd = -1; sd <= 1; sd += 2) {
      var x0 = sd < 0 ? 18 : W - 18, x1 = sd < 0 ? 96 : W - 96;
      ctx.strokeStyle = 'rgba(244,114,182,0.55)';
      ctx.beginPath(); ctx.moveTo(x0, y + 12); ctx.lineTo(x1, y + 420); ctx.stroke();
      for (var j = 0; j < 8; j++) {
        var f = j / 7, lx = x0 + (x1 - x0) * f, ly = y + 12 + 408 * f, on = Math.sin(t * 6 + j * 0.9 + sd) > 0;
        glow(ctx, lx, ly, 10, j % 2 ? COL.cyan : COL.gold, on ? 0.9 : 0.35);
      }
    }
  }

  function drawSkier(ctx, g) {
    var k = S.k, x = k.x, y = k.y - S.camY, t = g.t;
    var hgt = k.air > 0 ? Math.sin(Math.PI * (1 - k.air / k.airMax)) : 0;
    var sc = 1.15 + hgt * 0.5;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,' + (0.4 - hgt * 0.2) + ')';
    ctx.beginPath(); ctx.ellipse(x + 3 + hgt * 10, y + 3 + hgt * 14, 9, 13, -k.th, 0, TAU); ctx.fill();
    if (S.inv > 0 && Math.floor(t * 16) % 2 === 0 && S.phase === 'run') return;
    var rot = -k.th + S.spin + (S.phase === 'crash' ? S.tumble : 0);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
    glow(ctx, 0, 0, 30, COL.cyan, 0.55 + hgt * 0.3);
    // skis (pointing down the screen = forward)
    var lean = C(k.w / TR, -1, 1) * 2;
    ctx.fillStyle = COL.cyan;
    for (var s = -1; s <= 1; s += 2) {
      ctx.save(); ctx.translate(s * 4 + lean, 0);
      TA.rrect(ctx, -1.8, -12, 3.6, 27, 1.8); ctx.fill();
      ctx.restore();
    }
    // poles
    ctx.strokeStyle = 'rgba(234,246,255,0.7)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-10, -12); ctx.moveTo(7, 0); ctx.lineTo(10, -12); ctx.stroke();
    // body: shoulders and head
    ctx.fillStyle = COL.pink;
    ctx.beginPath(); ctx.ellipse(lean * 0.6, 0, 7.5, 4.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.white;
    ctx.beginPath(); ctx.arc(lean * 0.6, 1, 3.6, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.gold;
    ctx.beginPath(); ctx.arc(lean * 0.6, 3.4, 1.4, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    var cam = S.camY, t = g.t, c = S.course, i;
    if (S.skipDraw) return;
    drawBg(g, ctx);
    var top = cam - 60, bot = cam + H + 60;
    for (i = 0; i < c.decor.length; i++) { var dc = c.decor[i]; if (dc.y < top || dc.y > bot) continue; drawTree(ctx, dc.x, dc.y - cam, dc.r, dc.rot, 0, true); }
    // ski tracks
    ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (var side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      var pen = false;
      for (i = 0; i < S.trail.length; i++) {
        var p = S.trail[i];
        if (!p || p.a <= 0) { pen = false; continue; }
        var ox = Math.cos(p.th) * 4 * side, oy = -Math.sin(p.th) * 4 * side;
        if (!pen) { ctx.moveTo(p.x + ox, p.y + oy - cam); pen = true; } else ctx.lineTo(p.x + ox, p.y + oy - cam);
      }
      ctx.strokeStyle = 'rgba(53,217,242,0.22)'; ctx.stroke();
    }
    for (i = 0; i < c.ramps.length; i++) { var rp = c.ramps[i]; if (rp.y > top && rp.y - rp.h < bot) drawRamp(ctx, rp, rp.y - cam, t); }
    if (c.mode === 'daily' && c.finishY > top - 440 && c.finishY < bot + 40) drawFinish(ctx, c.finishY - cam, t);
    for (i = 0; i < c.obs.length; i++) {
      var o = c.obs[i]; if (o.y < top || o.y > bot) continue;
      if (o.tree) drawTree(ctx, o.x, o.y - cam, o.r, o.rot, o.hitT, false); else drawRock(ctx, o, o.y - cam);
    }
    for (i = Math.max(0, S.next - 4); i < c.gates.length; i++) {
      var gt = c.gates[i]; if (gt.y > bot) break; if (gt.y < top) continue;
      drawGate(ctx, gt, gt.y - cam, i - S.next, t);
    }
    // world rings and snow
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.wrings.length; i++) {
      var w = S.wrings[i], k = 1 - w.life / w.max;
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = w.col; ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(w.x, w.y - cam, w.r * TA.ease(k), 0, TAU); ctx.stroke();
    }
    for (i = 0; i < S.snow.length; i++) {
      var sn = S.snow[i];
      ctx.globalAlpha = C(sn.life / sn.max * 1.4, 0, 1); ctx.fillStyle = sn.col;
      ctx.beginPath(); ctx.arc(sn.x, sn.y - cam, sn.r, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    drawSkier(ctx, g);
    // speed lines
    var v = S.k.v;
    if (v > 360) {
      var n = Math.floor(C((v - 360) / 220, 0, 1) * 14) + 2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < n; i++) {
        var hx = hash(i * 977 + 13), spd = 1.2 + hash(i * 31) * 1.2;
        var yy = H - ((t * v * spd + hash(i * 7) * H * 2) % (H + 200)) + 100;
        var len = 30 + (v - 360) * 0.25;
        ctx.strokeStyle = 'rgba(234,246,255,' + (0.06 + 0.14 * C((v - 360) / 220, 0, 1)) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(hx * W, yy); ctx.lineTo(hx * W, yy + len); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawTop(g, ctx) {
    if (!S || S.skipDraw) return;
    var c = S.course, daily = c.mode === 'daily', k = S.k;
    // top bar
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; TA.rrect(ctx, 8, 8, W - 16, 34, 12); ctx.fill();
    if (daily) {
      var prog = C(k.y / c.finishY, 0, 1);
      TA.text(ctx, 'GATE ' + Math.min(DAILY_GATES, S.next + 1) + '/' + DAILY_GATES, 20, 25, 12, COL.white, 'left', '800');
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(108, 22, 150, 6);
      ctx.fillStyle = COL.gold; ctx.fillRect(108, 22, 150 * prog, 6);
      if (S.penalty) TA.text(ctx, '+' + S.penalty + 's', 266, 25, 11, COL.red, 'left', '800');
    } else {
      TA.text(ctx, 'LIVES', 20, 25, 10, COL.dim, 'left', '800');
      for (var i = 0; i < 3; i++) {
        var on = i < S.lives, x = 70 + i * 18;
        ctx.fillStyle = on ? COL.cyan : 'rgba(255,255,255,0.14)';
        if (on && S.lives === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(g.t * 5));
        ctx.save(); ctx.translate(x, 25); ctx.rotate(0.35);
        TA.rrect(ctx, -4.5, -8, 3.4, 16, 1.7); ctx.fill(); TA.rrect(ctx, 1.1, -8, 3.4, 16, 1.7); ctx.fill();
        ctx.restore(); ctx.globalAlpha = 1;
      }
      if (S.next < WARM_GATES && !S.demo) TA.text(ctx, 'WARM-UP ' + (WARM_GATES - S.next), 150, 25, 12, COL.gold, 'left', '800');
      else TA.text(ctx, Math.round(k.y / 20) + ' m', 150, 25, 12, COL.white, 'left', '800');
    }
    TA.text(ctx, kmh(k.v) + ' km/h', W - 20, 25, 13, k.v > 450 ? COL.gold : COL.cyan, 'right', '800');
    // combo
    if (S.combo > 1 && !S.demo) {
      var m = mult();
      TA.text(ctx, 'COMBO ' + S.combo + (m > 1 ? '  x' + m : ''), W / 2, 58, 13, m > 1 ? COL.gold : '#c9d6ff');
    }
    // banner
    if (S.bannerT > 0 && !S.demo) {
      var a = C(S.bannerT / 0.3, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.0) * 0.6;
      ctx.globalAlpha = a;
      ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.font = '900 ' + Math.round(28 * Math.min(1.3, sc)) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(S.banner, W / 2, H * 0.62); ctx.fillStyle = S.bannerCol; ctx.fillText(S.banner, W / 2, H * 0.62);
      ctx.restore();
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, H * 0.62 + 26, 14, '#d6def7', 'center', '700');
      ctx.globalAlpha = 1;
    }
    // first seconds: how to steer
    if (S.hintT > 0 && !S.demo && S.phase === 'run') {
      ctx.globalAlpha = C(S.hintT, 0, 1);
      TA.text(ctx, 'Hold ← → or the screen halves to carve', W / 2, H - 52, 13, COL.white, 'center', '700');
      TA.text(ctx, 'Pass between the flags · close to a pole = TIGHT', W / 2, H - 32, 12, COL.dim, 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.k.air > 0 && !S.demo) {
      TA.text(ctx, 'IN THE AIR: steer to spin', W / 2, H - 40, 13, COL.gold, 'center', '800');
    }
  }

  /* ---------- input handlers ---------- */
  function down(g, p) {
    S.touch = { sx: p.x, ax: p.x, drag: false, s: p.x < W / 2 ? -1 : 1 };
  }
  function move(g, p) {
    var tc = S.touch;
    if (!tc || !g.ptr.down) return;
    if (!tc.drag && Math.abs(p.x - tc.sx) > 10) { tc.drag = true; tc.ax = tc.sx; }
    if (tc.drag) {
      var dx = p.x - tc.ax;
      if (dx > 40) tc.ax = p.x - 40; else if (dx < -40) tc.ax = p.x + 40;
      tc.s = C((p.x - tc.ax) / 40, -1, 1);
    }
  }
  function up() { S.touch = null; }

  if (/[?&]debug\b/.test(location.search)) {
    window.__slopeSki = {
      S: function () { return S; },
      stepSki: stepSki, checkRamp: checkRamp, steerTo: steerTo, simSeg: simSeg, params: params,
      newCourse: newCourse, genGate: genGate, diffOf: diffOf, proofStarts: proofStarts,
      K: { DT: DT, TR: TR, THMAX: THMAX, CS: CS, SR: SR, XMIN: XMIN, XMAX: XMAX, TIGHT: TIGHT, DAILY_GATES: DAILY_GATES, LIMIT: LIMIT, W: W, H: H }
    };
  }

  TA.run({
    slug: 'slope-ski', width: W, height: H, maxScale: 1.25, waitForInput: true,
    coachAt: 0.11,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'The mountain keeps getting steeper. After a 10-gate warm-up, three misses (missed gates or crashes) end the run.' },
      { id: 'daily', label: "Today's run", hint: 'One 40-gate course to the finish, the same for everyone today. Fastest time wins.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        // attract mode: the skier runs the course on autopilot behind the start card
        S.demo = true;
        S.acc += dt;
        while (S.acc >= DT) { S.acc -= DT; tick(g); }
        if (S.phase === 'finish' && S.phaseT > 2) newRun(g);
        g.t += dt;
      } else {
        S.acc += dt;
        while (S.acc >= DT) {
          S.acc -= DT;
          var k = S.k; k.v *= Math.exp(-3.5 * DT);
          k.x = C(k.x + k.v * Math.sin(k.th) * DT, XMIN, XMAX); k.y += k.v * Math.cos(k.th) * DT;
          S.camY = k.y - S.sy;
        }
      }
      visuals(dt);
    },
    onMode: function (g) { newRun(g); },
    down: down, move: move, up: up,
    key: function () {},
    onPause: function () { S.touch = null; }
  });
})();
