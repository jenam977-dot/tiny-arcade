/* Crossing Glow: run the traffic lights at a glowing night crossroads seen
   from above. Cars, scooters, buses, trucks and ambulances arrive from every
   side; tap a road to switch its light between stop and go. Get every vehicle
   through without a crash and before any queue boils over. Nine shifts bring
   one new thing each (four sides, turning cars, an ambulance, people on the
   crossings, a second junction, slow trucks, rain), then Rush Hour and
   endless Encore shifts. Every shift's arrival plan is test-driven first by a
   built-in careful controller on the same physics, and only plans that it
   clears with no crash and no strike are played, so every loss is avoidable.
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, C = TA.clamp, TAU = Math.PI * 2;
  var COL = {
    bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6',
    green: '#A3E635', gold: '#FFD166', red: '#FF4F6B', amber: '#FFB347', ink: '#EEF2FF', dim: '#8C93B8'
  };
  var HB = 44, LO = 22, ZEB = 14, STOPGAP = ZEB + 5;     // half box, lane offset, zebra depth, stop line from box edge
  var DIRS = { N: [0, 1], S: [0, -1], E: [-1, 0], W: [1, 0] }; // heading of vehicles that come FROM that side
  var OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
  var SIDES = ['N', 'E', 'S', 'W'];
  var REACT = 0.3, TAPGAP = 0.12;
  var ACC = 170, DEC = 240, DEC_RAIN = 115, MINGAP = 7, AMB_WAIT = 1.3, PED_WALK = 2.7, PED_PATIENCE = 12;
  var TYPES = {
    car: { L: 30, w: 17, v: 118, pts: 10, cols: ['#35D9F2', '#F472B6', '#8B5CF6', '#4D8DFF', '#A3E635', '#FFD166'] },
    scooter: { L: 18, w: 10, v: 138, pts: 10, cols: ['#FFD166', '#35D9F2', '#F472B6', '#A3E635'] },
    bus: { L: 54, w: 20, v: 90, pts: 15, cols: ['#4D8DFF', '#8B5CF6'] },
    truck: { L: 46, w: 20, v: 62, pts: 20, cols: ['#FFB347', '#A3E635'] },
    amb: { L: 34, w: 18, v: 156, pts: 40, cols: ['#F4F7FF'] }
  };
  var ALL = ['N', 'S', 'E', 'W'], ALL2 = ['N', 'S', 'E', 'W', 'E2', 'W2'];
  /* the nine shifts; each brings one new thing */
  var STAGES = [
    { name: 'First Light', goal: 10, sides: ['N', 'E'], rate: 0.48, mix: { car: 1 }, turn: 0, k: 0.022, tag: 'start',
      call: 'Tap a road to switch its light. Only one crossing road green at a time!' },
    { name: 'Four Ways', goal: 14, sides: ALL, rate: 0.74, mix: { car: 0.75, scooter: 0.25 }, turn: 0, k: 0.027, tag: 'sides',
      call: 'Traffic from all four sides. Opposite roads can go green together.' },
    { name: 'Blinkers', goal: 16, sides: ALL, rate: 0.7, mix: { car: 0.75, scooter: 0.25 }, turn: 0.32, k: 0.028, tag: 'turn',
      call: 'Blinking cars turn. A left turn cuts across the oncoming lane.' },
    { name: 'Siren', goal: 16, sides: ALL, rate: 0.72, mix: { car: 0.75, scooter: 0.25 }, turn: 0.3, k: 0.028, amb: true, tag: 'amb',
      call: 'Ambulance! It must never wait. Watch for the flashing arrow at the edge.' },
    { name: 'Zebra', goal: 18, sides: ALL, rate: 0.72, mix: { car: 0.75, scooter: 0.25 }, turn: 0.3, k: 0.028, amb: true, peds: true, tag: 'peds',
      call: 'People cross when no car heads over their stripes. Give them a gap.' },
    { name: 'Twin Lights', goal: 20, twin: true, sides: ALL2, rate: 0.84, mix: { car: 0.75, scooter: 0.25 }, turn: 0.26, k: 0.028, amb: false, peds: false, tag: 'twin',
      call: 'A second junction! Cars leaving one reach the other. Keep the middle moving.' },
    { name: 'Heavy Load', goal: 20, twin: true, sides: ALL2, rate: 0.8, mix: { car: 0.55, scooter: 0.15, bus: 0.15, truck: 0.15 }, turn: 0.26, k: 0.029, amb: true, peds: true, tag: 'heavy',
      call: 'Trucks and buses: slow and long. They need a much bigger gap.' },
    { name: 'Downpour', goal: 22, twin: true, sides: ALL2, rate: 0.8, mix: { car: 0.6, scooter: 0.15, bus: 0.12, truck: 0.13 }, turn: 0.26, k: 0.029, amb: true, peds: true, rain: true, tag: 'rain',
      call: 'Rain: brakes need twice as long. Switch to red earlier.' },
    { name: 'Rush Hour', goal: 30, twin: true, sides: ALL2, rate: 0.95, mix: { car: 0.6, scooter: 0.18, bus: 0.11, truck: 0.11 }, turn: 0.28, k: 0.03, amb: true, peds: true, final: true, tag: 'final',
      call: 'Final shift: rush hour. Get 30 through and the night is yours.' }
  ];
  function stageDef(i) {
    if (i < STAGES.length) return STAGES[i];
    var n = i - STAGES.length + 1;
    return { name: 'Encore ' + n, goal: 28 + Math.min(12, n * 2), twin: true, sides: ALL2, rate: Math.min(1.3, 0.98 + n * 0.05), mix: { car: 0.56, scooter: 0.18, bus: 0.13, truck: 0.13 },
      turn: Math.min(0.4, 0.28 + n * 0.02), k: Math.min(0.038, 0.03 + n * 0.001), amb: true, peds: true, rain: n % 2 === 1, encore: n, tag: 'encore',
      call: n === 1 ? 'Encore shifts: busier every time. How long can you keep the glow?' : (n % 2 ? 'Rain again. Brake early.' : 'Dry roads, more traffic.') };
  }

  var S, clock = 0, BGC = {};

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function rightOf(hx, hy) { return [-hy, hx]; }
  function armOf(hx, hy) { return hy > 0.5 ? 'S' : hy < -0.5 ? 'N' : hx > 0.5 ? 'E' : 'W'; }
  function fromOf(hx, hy) { return OPP[armOf(hx, hy)]; }
  function offDist(x, y, hx, hy) {
    var M = 70, t = Infinity;
    if (hx > 0.01) t = Math.min(t, (W + M - x) / hx); else if (hx < -0.01) t = Math.min(t, (-M - x) / hx);
    if (hy > 0.01) t = Math.min(t, (H + M - y) / hy); else if (hy < -0.01) t = Math.min(t, (-M - y) / hy);
    return t;
  }

  /* ---------- layout and paths ---------- */
  function makeLayout(twin) {
    var J = twin ? [{ id: 0, x: 200, y: 215 }, { id: 1, x: 200, y: 455 }] : [{ id: 0, x: 200, y: 330 }];
    var L = { twin: twin, J: J, entries: {}, paths: {} };
    function add(id, jn, from) { L.entries[id] = { id: id, jn: jn, from: from }; }
    if (!twin) { add('N', 0, 'N'); add('S', 0, 'S'); add('E', 0, 'E'); add('W', 0, 'W'); }
    else { add('N', 0, 'N'); add('S', 1, 'S'); add('E', 0, 'E'); add('W', 0, 'W'); add('E2', 1, 'E'); add('W2', 1, 'W'); }
    return L;
  }
  function nextJ(L, j, hx, hy) {
    var best = null, bd = Infinity;
    L.J.forEach(function (k) {
      if (k === j) return;
      var dx = k.x - j.x, dy = k.y - j.y, along = dx * hx + dy * hy, lat = Math.abs(dx * hy - dy * hx);
      if (along > 0 && lat < 1 && along < bd) { bd = along; best = k; }
    });
    return best;
  }
  /* a route from an entry: one move ('S', 'L', 'R') per junction it meets */
  function buildPath(L, entryId, moves) {
    var en = L.entries[entryId], j = L.J[en.jn], hx = DIRS[en.from][0], hy = DIRS[en.from][1];
    var px = [], py = [], marks = [];
    var r = rightOf(hx, hy);
    var ex = j.x - hx * HB + LO * r[0], ey = j.y - hy * HB + LO * r[1];
    var back = offDist(ex, ey, -hx, -hy);
    px.push(ex - hx * back); py.push(ey - hy * back);
    var mi = 0;
    while (j) {
      r = rightOf(hx, hy);
      ex = j.x - hx * HB + LO * r[0]; ey = j.y - hy * HB + LO * r[1];
      px.push(ex); py.push(ey);
      var inIdx = px.length - 1;
      var m = moves[mi++] || 'S';
      var h2 = m === 'S' ? [hx, hy] : m === 'R' ? r : [-r[0], -r[1]];
      var r2 = rightOf(h2[0], h2[1]);
      var xx = j.x + h2[0] * HB + LO * r2[0], xy = j.y + h2[1] * HB + LO * r2[1];
      if (m === 'S') { px.push(xx); py.push(xy); }
      else {
        var nx = m === 'R' ? r[0] : -r[0], ny = m === 'R' ? r[1] : -r[1];
        var rad = Math.abs((xx - ex) * nx + (xy - ey) * ny);
        var cx = ex + nx * rad, cy = ey + ny * rad;
        var a0 = Math.atan2(ey - cy, ex - cx), a1 = Math.atan2(xy - cy, xx - cx), da = a1 - a0;
        while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        var steps = m === 'R' ? 8 : 16;
        for (var k = 1; k <= steps; k++) { var a = a0 + da * k / steps; px.push(cx + Math.cos(a) * rad); py.push(cy + Math.sin(a) * rad); }
      }
      var outIdx = px.length - 1;
      var nj = nextJ(L, j, h2[0], h2[1]);
      marks.push({ jn: j.id, from: fromOf(hx, hy), move: m, inIdx: inIdx, outIdx: outIdx, exitArm: armOf(h2[0], h2[1]), exHx: h2[0], exHy: h2[1], exX: xx, exY: xy, shortExit: !!nj });
      hx = h2[0]; hy = h2[1];
      j = nj;
    }
    var lx = px[px.length - 1], ly = py[py.length - 1], fwd = offDist(lx, ly, hx, hy);
    px.push(lx + hx * fwd); py.push(ly + hy * fwd);
    var ps = [0];
    for (var i = 1; i < px.length; i++) ps.push(ps[i - 1] + Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1]));
    var enc = marks.map(function (mk) {
      return { jn: mk.jn, from: mk.from, move: mk.move, sIn: ps[mk.inIdx], sOut: ps[mk.outIdx], sStop: ps[mk.inIdx] - STOPGAP,
        exitArm: mk.exitArm, exHx: mk.exHx, exHy: mk.exHy, exX: mk.exX, exY: mk.exY, shortExit: mk.shortExit };
    });
    return { x: px, y: py, s: ps, len: ps[ps.length - 1], enc: enc, entry: entryId };
  }
  function getPath(L, entryId, moves) {
    var key = entryId + ':' + moves;
    return L.paths[key] || (L.paths[key] = buildPath(L, entryId, moves));
  }
  /* the moves a vehicle from this entry may take (tail junctions follow the first) */
  function routeFor(L, entryId, rnd, turnP, straightOnly) {
    var en = L.entries[entryId], j = L.J[en.jn], hx = DIRS[en.from][0], hy = DIRS[en.from][1], mv = '';
    while (j) {
      var m = 'S';
      if (!straightOnly && rnd() < turnP) m = rnd() < 0.5 ? 'L' : 'R';
      mv += m;
      var r = rightOf(hx, hy), h2 = m === 'S' ? [hx, hy] : m === 'R' ? r : [-r[0], -r[1]];
      j = nextJ(L, j, h2[0], h2[1]); hx = h2[0]; hy = h2[1];
      if (mv.length > 3) break;
    }
    return mv;
  }

  /* ---------- arrival plans ---------- */
  function pickW(rnd, obj) {
    var tot = 0, k;
    for (k in obj) tot += obj[k];
    var x = rnd() * tot;
    for (k in obj) { x -= obj[k]; if (x <= 0) return k; }
    return k;
  }
  function genPlan(L, def, seed, thin) {
    var rnd = TA.rng(seed), items = [], peds = [];
    var sides = def.sides.filter(function (s) { return L.entries[s]; });
    var wts = {};
    sides.forEach(function (s) { wts[s] = (s === 'N' || s === 'S') ? 1.25 : (L.twin ? 0.7 : 0.85); });
    var rate = def.rate * (thin || 1), last = {}, t = 0.6, need = Math.ceil(def.goal * 1.9) + 6, lastAmb = -99;
    sides.forEach(function (s) { last[s] = -9; });
    var firstAmb = 7 + rnd() * 4;
    while (items.length < need) {
      t += (1 / rate) * (0.45 + rnd() * 1.1);
      var e = pickW(rnd, wts), type = pickW(rnd, def.mix), T = TYPES[type];
      if (def.amb && t - lastAmb > 13 && t > firstAmb && (e === 'N' || e === 'S')) { type = 'amb'; T = TYPES.amb; lastAmb = t + rnd() * 3; }
      var hmin = (T.L + MINGAP + 6) / T.v + 1.2;
      var at = Math.max(t, last[e] + hmin);
      if (type === 'amb') at = Math.max(at, last[e] + 3.2);
      last[e] = at;
      var mv = routeFor(L, e, rnd, def.turn, type === 'amb');
      items.push({ t: at, entry: e, type: type, moves: mv, col: T.cols[Math.floor(rnd() * T.cols.length)] });
    }
    items.sort(function (a, b) { return a.t - b.t; });
    if (def.peds) {
      var pt = 6 + rnd() * 3, end = items[items.length - 1].t;
      while (pt < end) {
        var jn = Math.floor(rnd() * L.J.length), arm = SIDES[Math.floor(rnd() * 4)];
        peds.push({ t: pt, jn: jn, arm: arm, n: 2 + Math.floor(rnd() * 2), side: rnd() < 0.5 ? 1 : -1 });
        pt += 10 + rnd() * 6;
      }
    }
    return { items: items, peds: peds, dur: items[Math.min(items.length - 1, def.goal)].t };
  }

  /* ---------- the traffic world (pure logic, also used to test-drive plans) ---------- */
  function makeWorld(L, def, plan) {
    var w = { L: L, def: def, t: 0, veh: [], vid: 0, queues: {}, pedPlan: plan.peds.slice(), peds: [], light: {}, meter: {}, ev: [],
      through: 0, rain: !!def.rain, k: def.k, strikeAt: 1, ambWait: AMB_WAIT, pedMax: 1, lastOn: {}, active: {}, crashes: 0, strikes: 0 };
    L.J.forEach(function (j) { w.light[j.id] = { N: false, E: false, S: false, W: false }; w.meter[j.id] = { N: 0, E: 0, S: 0, W: 0 }; w.active[j.id] = {}; });
    Object.keys(L.entries).forEach(function (k) { w.queues[k] = []; });
    plan.items.forEach(function (it) { if (w.queues[it.entry]) w.queues[it.entry].push(it); });
    /* which approaches carry traffic this shift (for drawing and taps) */
    plan.items.forEach(function (it) {
      var p = getPath(L, it.entry, it.moves);
      p.enc.forEach(function (e) { w.active[e.jn][e.from] = true; });
    });
    return w;
  }
  function placeV(v) {
    var p = v.path, i = v.seg;
    while (i < p.s.length - 2 && p.s[i + 1] < v.s) i++;
    v.seg = i;
    var seg = p.s[i + 1] - p.s[i] || 1, f = C((v.s - p.s[i]) / seg, 0, 1);
    var dx = p.x[i + 1] - p.x[i], dy = p.y[i + 1] - p.y[i], l = Math.hypot(dx, dy) || 1;
    v.x = p.x[i] + dx * f; v.y = p.y[i] + dy * f;
    v.hx = dx / l; v.hy = dy / l;
  }
  function spawnV(w, it) {
    var T = TYPES[it.type], path = getPath(w.L, it.entry, it.moves);
    var v = { id: ++w.vid, type: it.type, T: T, L: T.L, wd: T.w, vmax: T.v, path: path, s: 0, v: T.v * 0.92, seg: 0, x: 0, y: 0, hx: 0, hy: 1,
      ei: 0, encS: path.enc.map(function () { return { committed: false }; }), halted: false, everHalted: false, haltT: 0, col: it.col,
      amb: it.type === 'amb', entry: it.entry, through: false, tight: false, crash: 0, spin: 0, brake: false, zone: -1, born: w.t, honk: 0 };
    placeV(v);
    w.veh.push(v); w.lastOn[it.entry] = v;
    w.ev.push({ type: 'spawn', v: v });
    return v;
  }
  function exitBlocked(w, v, e) {
    if (!e.shortExit) return false;
    var V = w.veh, need = v.L + MINGAP + 10;
    for (var i = 0; i < V.length; i++) {
      var u = V[i];
      if (u === v || u.v > 28) continue;
      if (u.hx * e.exHx + u.hy * e.exHy < 0.7) continue;
      var dx = u.x - e.exX, dy = u.y - e.exY, along = dx * e.exHx + dy * e.exHy, lat = Math.abs(dx * e.exHy - dy * e.exHx);
      if (lat < 10 && along > -HB && along - u.L / 2 < need) return true;
    }
    return false;
  }
  function pedBlocked(w, e) {
    for (var i = 0; i < w.peds.length; i++) {
      var p = w.peds[i];
      if (p.state === 'walk' && p.jn === e.jn && (p.arm === e.from || p.arm === e.exitArm)) return true;
    }
    return false;
  }
  function zebraThreat(w, p) {
    var V = w.veh;
    for (var i = 0; i < V.length; i++) {
      var v = V[i];
      if (v.crash) continue;
      var enc = v.path.enc;
      for (var k = Math.max(0, v.ei - 1); k <= Math.min(enc.length - 1, v.ei); k++) {
        var e = enc[k];
        if (e.jn !== p.jn) continue;
        var ranges = [];
        if (e.from === p.arm) ranges.push([e.sIn - ZEB, e.sIn]);
        if (e.exitArm === p.arm) ranges.push([e.sOut, e.sOut + ZEB]);
        for (var r = 0; r < ranges.length; r++) {
          var a = ranges[r][0], b = ranges[r][1];
          if (v.s - v.L / 2 > b + 3) continue;
          if (v.s + v.L / 2 >= a - 3) return true;
          if (k < v.ei || v.encS[k].committed) return true;
        }
      }
    }
    return false;
  }
  function obb(a, b) {
    var axes = [[a.hx, a.hy], [-a.hy, a.hx], [b.hx, b.hy], [-b.hy, b.hx]];
    var dx = b.x - a.x, dy = b.y - a.y;
    var al = a.L * 0.45, aw = a.wd * 0.42, bl = b.L * 0.45, bw = b.wd * 0.42;
    for (var i = 0; i < 4; i++) {
      var ax = axes[i][0], ay = axes[i][1];
      var ra = Math.abs(al * (a.hx * ax + a.hy * ay)) + Math.abs(aw * (-a.hy * ax + a.hx * ay));
      var rb = Math.abs(bl * (b.hx * ax + b.hy * ay)) + Math.abs(bw * (-b.hy * ax + b.hx * ay));
      if (Math.abs(dx * ax + dy * ay) > ra + rb) return false;
    }
    return true;
  }
  function stepWorld(w, dt) {
    w.t += dt;
    var ev = w.ev, dec = w.rain ? DEC_RAIN : DEC, V = w.veh, i, j, v, u, e;
    /* arrivals */
    for (var q in w.queues) {
      var Q = w.queues[q];
      while (Q.length && Q[0].t <= w.t) {
        var lo = w.lastOn[q];
        if (lo && !lo.gone && lo.s - lo.L / 2 < TYPES[Q[0].type].L + MINGAP + 4) break;
        spawnV(w, Q.shift());
      }
    }
    /* people */
    while (w.pedPlan.length && w.pedPlan[0].t <= w.t) {
      var pp = w.pedPlan[0];
      if (w.peds.some(function (p) { return p.jn === pp.jn && p.arm === pp.arm; })) { pp.t += 1; w.pedPlan.sort(function (a, b) { return a.t - b.t; }); break; }
      w.pedPlan.shift();
      w.peds.push({ jn: pp.jn, arm: pp.arm, n: pp.n, side: pp.side, state: 'wait', meter: 0, t: 0, id: ++w.vid });
      ev.push({ type: 'pedArrive', jn: pp.jn, arm: pp.arm });
    }
    for (i = w.peds.length - 1; i >= 0; i--) {
      var p = w.peds[i];
      p.t += dt;
      if (p.state === 'wait') {
        if (!zebraThreat(w, p)) { p.state = 'walk'; p.t = 0; ev.push({ type: 'pedStart', p: p }); }
        else {
          p.meter += dt / PED_PATIENCE;
          if (p.meter >= w.pedMax) { p.meter = 0.45; w.strikes++; ev.push({ type: 'strike', kind: 'people', jn: p.jn, arm: p.arm }); }
        }
      } else if (p.state === 'walk' && p.t >= PED_WALK) { w.peds.splice(i, 1); ev.push({ type: 'pedDone', p: p }); }
    }
    /* where each vehicle is relative to the junction it is approaching or crossing */
    for (i = 0; i < V.length; i++) {
      v = V[i];
      var en0 = v.path.enc, kk = v.ei;
      if (kk > 0 && (kk >= en0.length || v.s - v.L / 2 < en0[kk - 1].sOut)) kk--;
      if (kk >= en0.length) { v.akey = null; continue; }
      v.akey = en0[kk].jn + en0[kk].from;
      v.arel = v.s - en0[kk].sIn;
    }
    /* targets */
    for (i = 0; i < V.length; i++) {
      v = V[i];
      if (v.crash) { v.target = 0; continue; }
      var enc = v.path.enc, front = v.s + v.L / 2;
      while (v.ei < enc.length && front > enc[v.ei].sStop + 1) v.ei++;
      var target = v.vmax * (w.rain ? 0.9 : 1);
      v.redAhead = false;
      if (v.ei < enc.length) {
        e = enc[v.ei];
        var es = v.encS[v.ei], dist = e.sStop - front;
        if (!es.committed) {
          var go = w.light[e.jn][e.from] && !pedBlocked(w, e) && !exitBlocked(w, v, e);
          var sd = v.v * v.v / (2 * dec);
          if (go) { if (dist <= sd + 3) es.committed = true; }
          else {
            var a = Math.sqrt(2 * dec * Math.max(0, dist - 0.5));
            if (a < target) target = a;
            v.redAhead = dist < 150;
          }
        }
      }
      var gap = Infinity, lv = 0;
      for (j = 0; j < V.length; j++) {
        u = V[j];
        if (u === v) continue;
        if (v.akey && u.akey === v.akey) {
          /* same approach lane: follow along the road, also through a turn */
          if (u.arel > v.arel) { var gq = u.arel - v.arel - (u.L + v.L) / 2; if (gq < gap) { gap = gq; lv = u.crash ? 0 : u.v; } }
          continue;
        }
        var dx = u.x - v.x, dy = u.y - v.y, along = dx * v.hx + dy * v.hy;
        if (along <= 0 || along > 150) continue;
        if (Math.abs(dx * v.hy - dy * v.hx) > 11) continue;
        if (u.hx * v.hx + u.hy * v.hy < 0.55) continue;
        var g2 = along - (u.L + v.L) / 2;
        if (g2 < gap) { gap = g2; lv = u.crash ? 0 : u.v; }
      }
      if (gap < Infinity) {
        var room = gap - MINGAP;
        var af = room <= 0 ? 0 : Math.min(lv + room * 3, Math.sqrt(2 * dec * room + lv * lv));
        if (af < target) target = af;
      }
      v.target = target;
    }
    /* motion */
    for (i = V.length - 1; i >= 0; i--) {
      v = V[i];
      if (v.crash) {
        v.crash += dt; v.spin *= Math.exp(-3 * dt);
        if (v.crash > 1.1) { v.gone = true; V.splice(i, 1); }
        continue;
      }
      var tg = v.target;
      v.brake = tg < v.v - 2;
      if (v.v > tg) v.v = Math.max(tg, v.v - dec * 1.7 * dt);
      else v.v = Math.min(tg, v.v + ACC * (w.rain ? 0.8 : 1) * dt);
      v.s += v.v * dt;
      placeV(v);
      if (v.v < 5) {
        v.haltT += dt;
        if (!v.halted) { v.halted = true; if (!v.everHalted) { v.everHalted = true; ev.push({ type: 'halt', v: v }); } }
        if (v.amb && v.haltT > w.ambWait && !v.ambStruck) { v.ambStruck = true; w.strikes++; ev.push({ type: 'strike', kind: 'siren', x: v.x, y: v.y }); }
      } else v.halted = false;
      var en2 = v.path.enc, lastE = en2[en2.length - 1];
      if (!v.through && v.s - v.L / 2 > lastE.sOut) { v.through = true; w.through++; ev.push({ type: 'through', v: v }); }
      /* which junction box it is in */
      v.zone = -1;
      for (var k = Math.max(0, v.ei - 1); k <= Math.min(en2.length - 1, v.ei); k++) {
        e = en2[k];
        if (v.s + v.L / 2 > e.sIn - 2 && v.s - v.L / 2 < e.sOut + 2) { v.zone = e.jn; break; }
      }
      if (v.zone < 0 && v.wasZone >= 0) ev.push({ type: 'boxOut', v: v, jn: v.wasZone });
      v.wasZone = v.zone;
      if (v.s >= v.path.len) { v.gone = true; V.splice(i, 1); }
    }
    /* crashes and near misses inside the boxes */
    for (i = 0; i < V.length; i++) {
      v = V[i];
      if (v.zone < 0 || v.crash) continue;
      for (j = i + 1; j < V.length; j++) {
        u = V[j];
        if (u.zone !== v.zone || u.crash) continue;
        if (v.akey && v.akey === u.akey) continue;
        var dot = v.hx * u.hx + v.hy * u.hy;
        if (dot > 0.85) continue;
        var cd = Math.hypot(u.x - v.x, u.y - v.y);
        if (cd > (v.L + u.L) / 2 + 14) continue;
        if (obb(v, u)) {
          v.crash = u.crash = 0.001; v.v = u.v = 0;
          v.spin = (Math.random() < 0.5 ? -1 : 1) * 7; u.spin = -v.spin * 0.8;
          w.crashes++;
          ev.push({ type: 'crash', a: v, b: u, x: (v.x + u.x) / 2, y: (v.y + u.y) / 2 });
        } else if (Math.abs(dot) < 0.6) { v.tight = true; u.tight = true; }
      }
    }
    /* impatience */
    var cnt = {};
    for (i = 0; i < V.length; i++) {
      v = V[i];
      if (v.crash || !v.halted || v.ei >= v.path.enc.length) continue;
      e = v.path.enc[v.ei];
      var key = e.jn + e.from;
      cnt[key] = (cnt[key] || 0) + 1;
    }
    for (var jn in w.meter) {
      var M = w.meter[jn];
      for (var d in M) {
        var n = cnt[jn + d] || 0;
        if (n > 0) M[d] += dt * w.k * n * (n >= 4 ? 1.35 : 1);
        else M[d] = Math.max(0, M[d] - 0.12 * dt);
        if (M[d] >= w.strikeAt) { M[d] = 0.35; w.strikes++; ev.push({ type: 'strike', kind: 'queue', jn: +jn, from: d }); }
      }
    }
  }

  /* ---------- the careful controller (test-drives every plan; the good bot uses it too) ---------- */
  function boxClear(w, jn) {
    var V = w.veh;
    for (var i = 0; i < V.length; i++) {
      var v = V[i], enc = v.path.enc;
      if (v.crash) continue;
      for (var k = Math.max(0, v.ei - 1); k <= Math.min(enc.length - 1, v.ei); k++) {
        var e = enc[k];
        if (e.jn !== jn) continue;
        if ((k < v.ei || v.encS[k].committed) && v.s - v.L / 2 < e.sOut + 4) return false;
      }
    }
    return true;
  }
  function approachInfo(w, jn) {
    var I = {};
    SIDES.forEach(function (d) { I[d] = { n: 0, halted: 0, left: false, amb: false, meter: w.meter[jn][d] }; });
    var V = w.veh;
    for (var i = 0; i < V.length; i++) {
      var v = V[i];
      if (v.crash || v.ei >= v.path.enc.length) continue;
      var enc = v.path.enc, e = enc[v.ei];
      if (v.amb) for (var k = v.ei; k < enc.length; k++) if (enc[k].jn === jn) I[enc[k].from].amb = true;
      if (e.jn !== jn) continue;
      var dist = e.sStop - (v.s + v.L / 2);
      if (dist > 240) continue;
      var A = I[e.from];
      A.n++; if (v.halted) A.halted++;
      if (e.move === 'L' && !v.encS[v.ei].committed) A.left = true;
    }
    for (var q in w.queues) {
      var Q = w.queues[q], en = w.L.entries[q];
      if (Q.length && Q[0].type === 'amb' && Q[0].t - w.t < 3.5) {
        var p = getPath(w.L, q, Q[0].moves);
        p.enc.forEach(function (e) { if (e.jn === jn) I[e.from].amb = true; });
      }
      if (en.jn === jn && Q.length && Q[0].t - w.t < 1.2) I[en.from].n += 0.5;
    }
    return I;
  }
  function demandOf(I, set) {
    var d = 0;
    set.forEach(function (s) { var A = I[s]; d += A.n + A.halted * 0.8 + A.meter * 7 + (A.amb ? 40 : 0); });
    return d;
  }
  function sameSet(a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) > -1; }); }
  /* returns the wanted light settings; act(jn, from, on) applies one change */
  function oracle(w, mem, dt, act) {
    w.L.J.forEach(function (j) {
      var m = mem[j.id] || (mem[j.id] = { st: 'green', phase: [], t: 9 });
      m.t += dt;
      var I = approachInfo(w, j.id), lights = w.light[j.id];
      var waitPed = w.peds.filter(function (p) { return p.jn === j.id && p.state === 'wait'; });
      var wantPed = waitPed.some(function (p) { return p.meter > 0.3; });
      var cands = [];
      SIDES.forEach(function (d) { if (I[d].n > 0 || I[d].amb) cands.push([d]); });
      [['N', 'S'], ['E', 'W']].forEach(function (pr) {
        if ((I[pr[0]].n > 0 || I[pr[1]].n > 0) && !I[pr[0]].left && !I[pr[1]].left) cands.push(pr);
      });
      var best = [], bestD = 0;
      cands.forEach(function (c) { var dd = demandOf(I, c) + (c.length > 1 ? 0.2 : 0); if (dd > bestD) { bestD = dd; best = c; } });
      function setAll(phase) {
        SIDES.forEach(function (d) { act(j.id, d, phase.indexOf(d) > -1); });
      }
      if (m.st === 'green') {
        /* a left turner showed up in a paired phase: stop that side now */
        if (m.phase.length > 1) {
          var drop = m.phase.filter(function (d) { return I[d].left; });
          if (drop.length) { drop.forEach(function (d) { act(j.id, d, false); }); m.phase = m.phase.filter(function (d) { return !I[d].left; }); }
        }
        setAll(m.phase);                      /* re-assert, in case a tap went astray */
        var curD = demandOf(I, m.phase);
        var urgent = SIDES.some(function (d) { return m.phase.indexOf(d) < 0 && (I[d].amb || I[d].meter > 0.62); });
        var curAmb = m.phase.some(function (d) { return I[d].amb; });
        var sw = false;
        if (!sameSet(best, m.phase) && bestD > 0.4) {
          if (m.t > 1.2 && curD < 0.5) sw = true;
          else if (m.t > 1.2 && urgent && !curAmb) sw = true;
          else if (m.t > 6.5 && bestD > curD * 0.6) sw = true;
        }
        if (wantPed && m.t > 1.0 && !curAmb) sw = true;
        if (sw) { setAll([]); m.st = 'clear'; m.t = 0; m.ped = wantPed && !curAmb; }
      } else if (m.st === 'clear') {
        setAll([]);
        var allRed = SIDES.every(function (d) { return !lights[d]; });
        if (!allRed) m.t = 0;
        if (allRed && m.t > 0.15 && boxClear(w, j.id)) {
          if (m.ped && waitPed.length) { m.st = 'ped'; m.t = 0; }
          else { m.phase = best.slice(); setAll(m.phase); m.st = 'green'; m.t = 0; }
        }
      } else if (m.st === 'ped') {
        setAll([]);
        if (!waitPed.length || m.t > 4) { m.phase = best.slice(); setAll(m.phase); m.st = 'green'; m.t = 0; }
      }
    });
  }
  /* test-drive a plan with the careful controller. It reacts like a quick human:
     each tap lands REACT s after it decides, and taps come at least TAPGAP s apart. */
  function Validator(L, def, plan) {
    this.w = makeWorld(L, def, plan); this.def = def;
    /* stricter than the real game, so a real player has slack */
    this.w.strikeAt = 0.8; this.w.ambWait = 0.8; this.w.pedMax = 0.8; this.mem = {}; this.pend = []; this.lastAt = 0; this.lim = plan.dur + 45; this.res = null;
    var self = this;
    this.act = function (jn, d, on) {
      var pend = self.pend, w = self.w;
      for (var k = 0; k < pend.length; k++) if (pend[k].jn === jn && pend[k].d === d) { pend[k].on = on; return; }
      if (w.light[jn][d] === on) return;
      pend.push({ jn: jn, d: d, on: on, at: Math.max(w.t + REACT, (pend.length ? pend[pend.length - 1].at : self.lastAt) + TAPGAP) });
    };
  }
  Validator.prototype.run = function (steps) {
    var w = this.w, dt = 1 / 30, pend = this.pend;
    while (!this.res && steps-- > 0) {
      if (w.t >= this.lim) { this.res = { ok: false, why: 'time', t: w.t }; break; }
      oracle(w, this.mem, dt, this.act);
      while (pend.length && pend[0].at <= w.t) { var q = pend.shift(); w.light[q.jn][q.d] = q.on; this.lastAt = w.t; }
      w.ev.length = 0;
      stepWorld(w, dt);
      for (var i = 0; i < w.ev.length; i++) { var e = w.ev[i]; if (e.type === 'crash' || e.type === 'strike') { this.res = { ok: false, why: e.type + (e.kind ? ':' + e.kind : ''), t: w.t }; break; } }
      if (!this.res && w.through >= this.def.goal) this.res = { ok: true, t: w.t };
    }
    return this.res;
  };
  function validate(L, def, plan) { var v = new Validator(L, def, plan); while (!v.res) v.run(1e9); return v.res; }
  /* a shift is played only after the careful controller clears it; built a bit per frame */
  function ShiftMaker(def, seed, idx, thin0) {
    this.def = def; this.seed = seed; this.idx = idx; this.tries = 0; this.thin = thin0 || 1; this.L = makeLayout(!!def.twin); this.done = false;
    this.next();
  }
  ShiftMaker.prototype.next = function () {
    /* lighter traffic after repeated failures, until the controller clears it */
    if (this.tries > 0 && (this.tries < 12 ? this.tries % 4 === 0 : this.tries % 2 === 0)) this.thin *= 0.9;
    this.plan = genPlan(this.L, this.def, (this.seed + this.tries * 104729) >>> 0, this.thin);
    this.val = new Validator(this.L, this.def, this.plan);
    this.tries++;
  };
  ShiftMaker.prototype.pump = function (steps) {
    if (this.done) return true;
    var r = this.val.run(steps);
    if (r) { if (r.ok || this.tries >= 60) { this.done = true; this.ok = r.ok; this.testT = r.t; } else this.next(); }
    return this.done;
  };
  ShiftMaker.prototype.result = function () {
    while (!this.pump(1e9)) { /* finish now */ }
    return { L: this.L, plan: this.plan, tries: this.tries, ok: this.ok, testT: this.testT, thin: this.thin };
  };
  function makeShift(def, seed) { return new ShiftMaker(def, seed).result(); }

  /* ---------- run state ---------- */
  function newRun(g) {
    S = {
      seed: Math.floor(g.rng() * 1e9), stage: 0, hearts: 3, streak: 0, bestStreak: 0, tightChain: 0, tightT: 0, tights: 0, total: 0,
      phase: 'card', phaseT: 0, w: null, shift: null, taps: 0, input: 'touch', hintT: 0, sirenT: 0, honkT: 0, deadT: 0,
      strikesStage: 0, seen: {}, callout: null, rainDrops: [], lampFx: {}, banner: null, won: false, demo: null, demoMem: {}, lastFlow: 1, ghost: []
    };
    for (var i = 0; i < 80; i++) S.rainDrops.push({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + Math.random() * 0.6 });
    startStage(g, 0);
  }
  function startStage(g, i) {
    S.stage = i;
    var def = stageDef(i);
    S.def = def;
    var mk = (S.maker && S.maker.idx === i) ? S.maker : new ShiftMaker(def, (S.seed + i * 7919) >>> 0, i);
    S.shift = mk.result();
    var nd = stageDef(i + 1);
    S.maker = new ShiftMaker(nd, (S.seed + (i + 1) * 7919) >>> 0, i + 1, nd.encore > 1 ? Math.min(1, S.shift.thin * 1.05) : 1);
    S.w = makeWorld(S.shift.L, def, S.shift.plan);
    S.phase = 'card'; S.phaseT = 0; S.strikesStage = 0;
    S.cardDur = i === 0 ? 3.0 : 3.2;
    S.mem = {};
    g.stat('lvl', i < STAGES.length ? (i + 1) + '/' + STAGES.length : 'E' + def.encore);
  }
  function flowMult() { return 1 + Math.min(2, Math.floor(S.streak / 4) * 0.25); }
  function paintFlow(g) { var m = flowMult(); if (m !== S.lastFlow) { S.lastFlow = m; } g.stat('flow', 'x' + m.toFixed(2).replace(/0$/, '').replace(/\.0$/, '')); }

  function lampPos(j, d) {
    var h = DIRS[d], r = rightOf(h[0], h[1]);
    var sx = j.x - h[0] * (HB + STOPGAP) + r[0] * LO, sy = j.y - h[1] * (HB + STOPGAP) + r[1] * LO;
    return { x: sx + r[0] * (LO + 16) - h[0] * 8, y: sy + r[1] * (LO + 16) - h[1] * 8 };
  }
  function zoneAt(x, y) {
    var L = S.w.L, j = L.J[0];
    if (L.twin && y > (L.J[0].y + L.J[1].y) / 2) j = L.J[1];
    var dx = x - j.x, dy = y - j.y;
    if (Math.abs(dx) < HB + 4 && Math.abs(dy) < HB + 4) return { jn: j.id, all: true };
    var d = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'N' : 'S') : (dx < 0 ? 'W' : 'E');
    return { jn: j.id, from: d };
  }
  function toggleLight(g, jn, d, on) {
    var w = S.w;
    if (!w.active[jn][d]) return;
    var was = w.light[jn][d];
    w.light[jn][d] = on == null ? !was : on;
    if (w.light[jn][d] === was) return;
    S.taps++;
    var lp = lampPos(w.L.J[jn], d), now = w.light[jn][d];
    S.lampFx[jn + d] = 1;
    g.fx.ring(lp.x, lp.y, now ? COL.green : COL.red, 34, 0.35);
    if (now) TA.tone({ f: 620, f2: 940, d: 0.09, type: 'triangle', v: 0.16 });
    else TA.tone({ f: 420, f2: 260, d: 0.09, type: 'triangle', v: 0.15 });
  }
  function allRed(g, jn) {
    var w = S.w, any = false;
    w.L.J.forEach(function (j) {
      if (jn != null && j.id !== jn) return;
      SIDES.forEach(function (d) { if (w.light[j.id][d]) { w.light[j.id][d] = false; any = true; var lp = lampPos(j, d); g.fx.ring(lp.x, lp.y, COL.red, 30, 0.3); } });
      g.fx.ring(j.x, j.y, COL.red, 70, 0.4);
    });
    S.taps++;
    TA.tone({ f: 360, f2: 200, d: 0.14, type: 'square', v: any ? 0.12 : 0.06 });
  }
  function conflictAt(w, jn) {
    var l = w.light[jn];
    return (l.N || l.S) && (l.E || l.W);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    S.phaseT += dt;
    if (S.tightT > 0) { S.tightT -= dt; if (S.tightT <= 0) S.tightChain = 0; }
    for (var k in S.lampFx) { S.lampFx[k] -= dt * 3; if (S.lampFx[k] <= 0) delete S.lampFx[k]; }
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    if (S.callout) { S.callout.t -= dt; if (S.callout.t <= 0) S.callout = null; }
    if (S.phase === 'card') {
      if (S.phaseT >= S.cardDur) { S.phase = 'play'; S.phaseT = 0; S.hintT = 0; }
      return;
    }
    if (S.phase === 'clear' || S.phase === 'won') {
      if (S.phaseT >= (S.phase === 'won' ? 3.6 : 1.9)) startStage(g, S.stage + 1);
      return;
    }
    if (S.phase === 'dead') {
      S.deadT += dt;
      stepWorld(S.w, dt * 0.25); S.w.ev.length = 0;
      if (S.deadT > 1.1 && !S.overSent) {
        S.overSent = true;
        var def = S.def;
        g.over({
          title: 'Lights out', delay: 300,
          message: S.won ? 'You beat Rush Hour and reached ' + def.name + '.' : 'Reached shift ' + (S.stage + 1) + ': ' + def.name + '. ' + S.w.through + '/' + def.goal + ' through.',
          stats: [['Shift', S.stage < STAGES.length ? (S.stage + 1) + '/' + STAGES.length : def.name], ['Through', S.total], ['Best flow', S.bestStreak], ['Tight gaps', S.tights]]
        });
      }
      return;
    }
    /* play */
    S.hintT += dt;
    if (S.maker) S.maker.pump(24);
    var w = S.w;
    w.ev.length = 0;
    stepWorld(w, dt);
    handleEvents(g, w.ev);
    /* sounds that loop */
    var amb = w.veh.some(function (v) { return v.amb && !v.crash && v.s < v.path.len - 40; });
    if (amb) { S.sirenT -= dt; if (S.sirenT <= 0) { S.sirenT = 0.42; S.sirenHi = !S.sirenHi; TA.tone({ f: S.sirenHi ? 960 : 720, d: 0.38, type: 'sine', v: 0.045 }); } }
    S.honkT -= dt;
    if (S.honkT <= 0) {
      var hot = 0;
      for (var jn in w.meter) for (var d in w.meter[jn]) hot = Math.max(hot, w.meter[jn][d]);
      if (hot > 0.72) { S.honkT = 1.3 - (hot - 0.72) * 2; TA.tone({ f: 330, d: 0.09, type: 'square', v: 0.07 }); TA.tone({ f: 415, d: 0.11, type: 'square', v: 0.07, at: 0.1 }); }
      else S.honkT = 0.5;
    }
    if (S.phase !== 'play') return;
    if (w.through >= S.def.goal) stageClear(g);
  }
  function handleEvents(g, evs) {
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i], v = e.v;
      if (e.type === 'through') {
        if (!v.everHalted) { S.streak++; if (S.streak > S.bestStreak) S.bestStreak = S.streak; }
        var m = flowMult(), pts = Math.round(v.T.pts * m);
        g.addScore(pts);
        S.total++;
        g.fx.text(v.x, v.y - 14, '+' + pts, m > 1 ? COL.gold : COL.ink, m > 1 ? 16 : 14);
        g.fx.burst(v.x, v.y, v.col, 5, 80, 2, 0.4);
        TA.tone({ f: TA.note(Math.min(12, S.streak % 13), 523), d: 0.07, type: 'triangle', v: 0.1 });
        if (S.streak > 0 && S.streak % 8 === 0 && !v.everHalted) { g.fx.text(W / 2, 92, 'FLOW x' + flowMult().toFixed(2).replace(/0$/, ''), COL.cyan, 20); g.sfx('combo', S.streak / 4); }
        paintFlow(g);
        if (v.amb) { g.fx.text(v.x, v.y - 30, 'Siren clear!', COL.cyan, 14); }
      } else if (e.type === 'halt') {
        if (S.streak >= 4) g.fx.text(v.x, v.y - 18, 'flow -' + Math.ceil(S.streak / 2), COL.dim, 12);
        S.streak = Math.floor(S.streak / 2);
        paintFlow(g);
      } else if (e.type === 'boxOut') {
        if (v.tight && !v.crash) {
          v.tight = false;
          S.tightChain = S.tightT > 0 ? S.tightChain + 1 : 1; S.tightT = 3.2; S.tights++;
          var b = 20 * Math.min(5, S.tightChain);
          g.addScore(b);
          g.fx.text(v.x, v.y - 26, (S.tightChain > 1 ? 'TIGHT GAP x' + S.tightChain + ' +' : 'TIGHT GAP +') + b, COL.gold, 15 + Math.min(6, S.tightChain));
          g.fx.ring(v.x, v.y, COL.gold, 30, 0.3);
          g.sfx('combo', 3 + S.tightChain * 2);
        }
      } else if (e.type === 'crash') {
        S.streak = 0; S.tightChain = 0; paintFlow(g);
        g.fx.burst(e.x, e.y, COL.gold, 26, 260, 3.4, 0.7);
        g.fx.burst(e.x, e.y, e.a.col, 12, 180, 3, 0.6);
        g.fx.burst(e.x, e.y, e.b.col, 12, 180, 3, 0.6);
        g.fx.ring(e.x, e.y, COL.red, 60, 0.45);
        g.fx.shake(9, 0.35); g.fx.hitstop(0.08); g.fx.flash(COL.red, 0.18);
        g.fx.text(e.x, e.y - 24, 'CRASH', COL.red, 22);
        g.sfx('boom'); g.buzz(60);
        loseHeart(g, 'Crash! Red first, then green.');
      } else if (e.type === 'strike') {
        var sx = W / 2, sy = H / 2, msg = '';
        if (e.kind === 'queue') { var lp = lampPos(S.w.L.J[e.jn], e.from); sx = lp.x; sy = lp.y; msg = 'That queue boiled over!'; }
        else if (e.kind === 'siren') { sx = e.x; sy = e.y; msg = 'The ambulance had to wait!'; }
        else if (e.kind === 'people') { var pj = S.w.L.J[e.jn], av = armVec(e.arm); sx = pj.x + av[0] * (HB + 30); sy = pj.y + av[1] * (HB + 30); msg = 'People gave up waiting!'; }
        g.fx.ring(sx, sy, COL.red, 46, 0.45); g.fx.burst(sx, sy, COL.red, 14, 160, 2.6, 0.5);
        g.fx.shake(5, 0.25); g.sfx('hurt'); g.buzz(40);
        loseHeart(g, msg);
      } else if (e.type === 'pedStart') {
        TA.tone({ f: 784, d: 0.06, type: 'triangle', v: 0.09 }); TA.tone({ f: 988, d: 0.08, type: 'triangle', v: 0.09, at: 0.08 });
      } else if (e.type === 'pedDone') {
        var pj2 = S.w.L.J[e.p.jn], av2 = armVec(e.p.arm), px = pj2.x + av2[0] * (HB + ZEB / 2), py = pj2.y + av2[1] * (HB + ZEB / 2);
        g.addScore(25); g.fx.text(px, py - 16, '+25', COL.green, 14); g.fx.burst(px, py, COL.green, 8, 90, 2, 0.4); g.sfx('coin', 4);
      } else if (e.type === 'pedArrive') {
        TA.tone({ f: 660, d: 0.05, type: 'sine', v: 0.08 });
      } else if (e.type === 'spawn' && v.amb) {
        g.sfx('whoosh');
      }
      if (e.type === 'spawn') {
        if (v.amb) firstSeen(g, 'amb', 'Ambulance! Green its road now');
        else if (v.path.enc[0].move !== 'S') firstSeen(g, 'turn', 'Blinking car: it will turn');
        else if (v.type === 'truck' || v.type === 'bus') firstSeen(g, 'heavy', 'Slow and long: give it time');
      } else if (e.type === 'pedArrive') firstSeen(g, 'peds', 'People waiting: give them a gap');
    }
  }
  function firstSeen(g, key, txt) {
    if (S.seen[key]) return;
    S.seen[key] = true;
    S.callout = { text: txt, t: 2.6 };
    TA.tone({ f: 880, f2: 1320, d: 0.12, type: 'triangle', v: 0.1 });
  }
  function loseHeart(g, msg) {
    S.hearts--; S.strikesStage++;
    S.banner = { text: msg, t: 2.2, col: COL.red };
    if (S.hearts <= 0 && S.phase === 'play') { S.phase = 'dead'; S.deadT = 0; g.sfx('lose'); }
  }
  function stageClear(g) {
    var def = S.def, w = S.w;
    var bonus = 50 + 25 * S.stage + (S.strikesStage === 0 ? 100 : 0);
    w.veh.forEach(function (v) { if (!v.crash) { g.fx.burst(v.x, v.y, v.col, 6, 120, 2.2, 0.5); g.addScore(2); } });
    w.veh.length = 0; w.peds.length = 0;
    g.addScore(bonus);
    S.clearBonus = bonus; S.clean = S.strikesStage === 0;
    if (S.clean && S.hearts < 3) { S.hearts++; S.heartBack = true; } else S.heartBack = false;
    g.fx.flash(COL.cyan, 0.12);
    if (def.final) { S.phase = 'won'; S.won = true; g.sfx('power'); setTimeout(function () { g.sfx('win'); }, 260); g.fx.shake(4, 0.3); for (var i = 0; i < 5; i++) g.fx.burst(60 + i * 70, 200 + (i % 2) * 120, [COL.cyan, COL.pink, COL.gold, COL.green, COL.violet][i], 24, 260, 3, 0.9); }
    else { S.phase = 'clear'; g.sfx('win'); }
    S.phaseT = 0;
  }
  function armVec(a) { return a === 'N' ? [0, -1] : a === 'S' ? [0, 1] : a === 'E' ? [1, 0] : [-1, 0]; }

  /* ---------- drawing: the city ---------- */
  function bgFor(twin) {
    var key = twin ? 'twin' : 'one';
    if (BGC[key]) return BGC[key];
    var c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    var x = c.getContext('2d'); x.scale(2, 2);
    var L = makeLayout(twin), rnd = TA.rng(twin ? 77 : 41);
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0a0d19'); gr.addColorStop(1, '#070910');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    /* blocks between roads */
    var ys = [0], xs = [0, 200 - HB, 200 + HB, W];
    L.J.forEach(function (j) { ys.push(j.y - HB, j.y + HB); });
    ys.push(H);
    for (var yi = 0; yi < ys.length - 1; yi += 2) {
      for (var xi = 0; xi < xs.length - 1; xi += 2) {
        var bx = xs[xi], by = ys[yi], bw = xs[xi + 1] - bx, bh = ys[yi + 1] - by;
        if (bw < 4 || bh < 4) continue;
        drawBlock(x, bx, by, bw, bh, rnd, xi + yi * 3);
      }
    }
    /* roads */
    x.fillStyle = '#0d101c';
    x.fillRect(200 - HB, 0, HB * 2, H);
    L.J.forEach(function (j) { x.fillRect(0, j.y - HB, W, HB * 2); });
    /* asphalt speckle */
    for (var i = 0; i < 900; i++) {
      var sx = rnd() * W, sy = rnd() * H;
      var onRoad = Math.abs(sx - 200) < HB || L.J.some(function (j) { return Math.abs(sy - j.y) < HB; });
      if (!onRoad) continue;
      x.fillStyle = rnd() < 0.5 ? 'rgba(140,150,200,0.05)' : 'rgba(0,0,0,0.25)';
      x.fillRect(sx, sy, 1.5, 1.5);
    }
    /* curbs glow */
    x.strokeStyle = 'rgba(77,141,255,0.35)'; x.lineWidth = 1.5;
    x.beginPath();
    var segsV = [], last = 0;
    L.J.forEach(function (j) { segsV.push([last, j.y - HB]); last = j.y + HB; }); segsV.push([last, H]);
    segsV.forEach(function (s) { x.moveTo(200 - HB, s[0]); x.lineTo(200 - HB, s[1]); x.moveTo(200 + HB, s[0]); x.lineTo(200 + HB, s[1]); });
    L.J.forEach(function (j) { x.moveTo(0, j.y - HB); x.lineTo(200 - HB, j.y - HB); x.moveTo(0, j.y + HB); x.lineTo(200 - HB, j.y + HB); x.moveTo(200 + HB, j.y - HB); x.lineTo(W, j.y - HB); x.moveTo(200 + HB, j.y + HB); x.lineTo(W, j.y + HB); });
    x.stroke();
    /* centre dashes */
    x.strokeStyle = 'rgba(255,209,102,0.35)'; x.lineWidth = 2; x.setLineDash([12, 12]);
    x.beginPath();
    segsV.forEach(function (s) { var a = s[0] + (s[0] ? STOPGAP + 4 : 0), b = s[1] - (s[1] < H ? STOPGAP + 4 : 0); if (b > a) { x.moveTo(200, a); x.lineTo(200, b); } });
    L.J.forEach(function (j) { x.moveTo(0, j.y); x.lineTo(200 - HB - STOPGAP - 4, j.y); x.moveTo(200 + HB + STOPGAP + 4, j.y); x.lineTo(W, j.y); });
    x.stroke(); x.setLineDash([]);
    /* boxes: hatched "keep clear" squares, zebras and stop lines */
    L.J.forEach(function (j) {
      x.save();
      x.beginPath(); x.rect(j.x - HB, j.y - HB, HB * 2, HB * 2); x.clip();
      x.fillStyle = '#10142a'; x.fillRect(j.x - HB, j.y - HB, HB * 2, HB * 2);
      x.strokeStyle = 'rgba(255,209,102,0.13)'; x.lineWidth = 2;
      for (var k = -HB * 2; k < HB * 2; k += 14) { x.beginPath(); x.moveTo(j.x + k, j.y - HB); x.lineTo(j.x + k + HB * 2, j.y + HB); x.stroke(); x.beginPath(); x.moveTo(j.x + k + HB * 2, j.y - HB); x.lineTo(j.x + k, j.y + HB); x.stroke(); }
      x.restore();
      x.strokeStyle = 'rgba(255,209,102,0.4)'; x.lineWidth = 1.5; x.strokeRect(j.x - HB + 1, j.y - HB + 1, HB * 2 - 2, HB * 2 - 2);
      SIDES.forEach(function (arm) {
        var a = armVec(arm), p = [-a[1], a[0]];
        /* zebra */
        x.fillStyle = 'rgba(230,236,255,0.22)';
        for (var s = -HB + 5; s < HB - 4; s += 9) {
          var cx = j.x + a[0] * (HB + ZEB / 2) + p[0] * (s + 2.5), cy = j.y + a[1] * (HB + ZEB / 2) + p[1] * (s + 2.5);
          x.save(); x.translate(cx, cy); x.rotate(Math.atan2(a[1], a[0]));
          x.fillRect(-ZEB / 2 + 1, -2.5, ZEB - 2, 5); x.restore();
        }
        /* stop line on the inbound lane (right-hand side of a vehicle heading in) */
        var h = [-a[0], -a[1]], r = rightOf(h[0], h[1]);
        var lx = j.x + a[0] * (HB + STOPGAP), ly = j.y + a[1] * (HB + STOPGAP);
        x.strokeStyle = 'rgba(240,244,255,0.55)'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx + r[0] * HB, ly + r[1] * HB); x.stroke();
      });
    });
    /* street lamps: pools of light on the corners */
    L.J.forEach(function (j) {
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        var lx = j.x + q[0] * (HB + 10), ly = j.y + q[1] * (HB + 10);
        var rg = x.createRadialGradient(lx, ly, 0, lx, ly, 70); rg.addColorStop(0, 'rgba(255,209,102,0.10)'); rg.addColorStop(1, 'rgba(255,209,102,0)');
        x.fillStyle = rg; x.beginPath(); x.arc(lx, ly, 70, 0, TAU); x.fill();
        x.fillStyle = '#FFE7A8'; x.beginPath(); x.arc(lx, ly, 2, 0, TAU); x.fill();
      });
    });
    BGC[key] = c;
    return c;
  }
  function drawBlock(x, bx, by, bw, bh, rnd, seedN) {
    x.fillStyle = '#141a2c'; x.fillRect(bx, by, bw, bh);               /* sidewalk */
    var ix = bx + 9, iy = by + 9, iw = bw - 18, ih = bh - 18;
    if (bx === 0) { ix = bx - 4; iw = bw - 5; }
    if (bx + bw >= W) { iw = bw - 5; }
    if (by === 0) { iy = by - 4; ih = bh - 5; }
    if (by + bh >= H) { ih = bh - 5; }
    if (iw < 8 || ih < 8) return;
    var park = seedN % 5 === 3 && iw > 60 && ih > 60;
    if (park) {
      x.fillStyle = '#0b1a14'; x.fillRect(ix, iy, iw, ih);
      for (var t = 0; t < Math.floor(iw * ih / 700); t++) {
        var tx = ix + 8 + rnd() * (iw - 16), ty = iy + 8 + rnd() * (ih - 16), tr = 6 + rnd() * 7;
        var gr = x.createRadialGradient(tx, ty, 1, tx, ty, tr); gr.addColorStop(0, '#2c5a2a'); gr.addColorStop(1, '#0f2416');
        x.fillStyle = gr; x.beginPath(); x.arc(tx, ty, tr, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(163,230,53,0.18)'; x.lineWidth = 1; x.stroke();
      }
      return;
    }
    /* split into buildings */
    var cols = iw > 120 ? 2 : 1, rows = Math.max(1, Math.round(ih / 110));
    for (var cI = 0; cI < cols; cI++) for (var rI = 0; rI < rows; rI++) {
      var gx = ix + cI * iw / cols + 2, gy = iy + rI * ih / rows + 2, gw = iw / cols - 4, gh = ih / rows - 4;
      var hue = ['#151b31', '#171a2e', '#131a2a', '#191630'][Math.floor(rnd() * 4)];
      x.fillStyle = hue; x.fillRect(gx, gy, gw, gh);
      var edge = [COL.violet, COL.blue, COL.cyan, COL.pink][Math.floor(rnd() * 4)];
      x.strokeStyle = hexA(edge, 0.28); x.lineWidth = 1.2; x.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);
      /* roof details */
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(gx + gw * 0.12, gy + gh * 0.12, gw * 0.76, gh * 0.76);
      for (var u = 0; u < 3; u++) {
        var ux = gx + 6 + rnd() * (gw - 18), uy = gy + 6 + rnd() * (gh - 18);
        x.fillStyle = '#20273f'; x.fillRect(ux, uy, 8, 6);
        x.strokeStyle = 'rgba(140,150,200,0.25)'; x.strokeRect(ux + 0.5, uy + 0.5, 7, 5);
      }
      if (rnd() < 0.5) { var wx = gx + 10 + rnd() * (gw - 20), wy = gy + 10 + rnd() * (gh - 20); x.strokeStyle = 'rgba(140,150,200,0.3)'; x.beginPath(); x.arc(wx, wy, 5, 0, TAU); x.stroke(); }
      /* skylights */
      for (var s = 0; s < 4; s++) {
        var sx = gx + 4 + rnd() * (gw - 10), sy = gy + 4 + rnd() * (gh - 8);
        x.fillStyle = rnd() < 0.5 ? 'rgba(255,209,102,0.5)' : 'rgba(53,217,242,0.4)'; x.fillRect(sx, sy, 3, 2);
      }
      /* neon sign on some roofs */
      if (rnd() < 0.35 && gw > 40) {
        var nc = [COL.pink, COL.cyan, COL.green, COL.violet][Math.floor(rnd() * 4)];
        x.save(); x.shadowColor = nc; x.shadowBlur = 8; x.strokeStyle = hexA(nc, 0.8); x.lineWidth = 2;
        var nx = gx + gw * 0.2, ny = gy + gh * 0.5, nw = gw * 0.6;
        x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + nw, ny); x.stroke(); x.restore();
      }
    }
  }

  /* ---------- drawing: vehicles, lamps, people ---------- */
  function drawVehicle(ctx, v, w) {
    var a = Math.atan2(v.hy, v.hx) + (v.crash ? v.spin * v.crash * 0.3 : 0);
    var L = v.L, wd = v.wd, fade = v.crash ? C(1 - (v.crash - 0.5) / 0.6, 0, 1) : 1;
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(a); ctx.globalAlpha = fade;
    /* headlight beams */
    if (!v.crash) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var bl = v.type === 'scooter' ? 30 : 46;
      var gr = ctx.createLinearGradient(L / 2, 0, L / 2 + bl, 0);
      gr.addColorStop(0, 'rgba(255,240,200,0.22)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(L / 2, -wd * 0.35); ctx.lineTo(L / 2 + bl, -wd * 0.9); ctx.lineTo(L / 2 + bl, wd * 0.9); ctx.lineTo(L / 2, wd * 0.35); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    /* shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; TA.rrect(ctx, -L / 2 + 2, -wd / 2 + 3, L, wd, 5); ctx.fill();
    var col = v.col;
    if (v.type === 'scooter') {
      ctx.fillStyle = '#1b2033'; TA.rrect(ctx, -L / 2, -wd / 2, L, wd, 5); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-1, 0, 4.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0b0e18'; ctx.beginPath(); ctx.arc(0.5, 0, 2.2, 0, TAU); ctx.fill();
    } else if (v.type === 'truck') {
      ctx.fillStyle = '#2a3046'; TA.rrect(ctx, -L / 2, -wd / 2, L * 0.72, wd, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(200,210,240,0.35)'; ctx.lineWidth = 1;
      for (var k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-L / 2 + k * L * 0.72 / 5, -wd / 2 + 2); ctx.lineTo(-L / 2 + k * L * 0.72 / 5, wd / 2 - 2); ctx.stroke(); }
      ctx.fillStyle = col; TA.rrect(ctx, L * 0.25, -wd / 2 + 1, L * 0.25, wd - 2, 4); ctx.fill();
      ctx.fillStyle = 'rgba(10,14,30,0.7)'; ctx.fillRect(L * 0.38, -wd / 2 + 3, 5, wd - 6);
    } else if (v.type === 'bus') {
      ctx.fillStyle = col; TA.rrect(ctx, -L / 2, -wd / 2, L, wd, 5); ctx.fill();
      ctx.fillStyle = 'rgba(8,10,20,0.55)'; TA.rrect(ctx, -L / 2 + 3, -wd / 2 + 3, L - 6, wd - 6, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,160,0.55)';
      for (var b = 0; b < 6; b++) ctx.fillRect(-L / 2 + 6 + b * 7.5, -wd / 2 + 4.5, 5, wd - 9);
      ctx.fillStyle = 'rgba(170,220,255,0.8)'; ctx.fillRect(L / 2 - 5, -wd / 2 + 3, 3, wd - 6);
    } else {
      var body = v.amb ? '#EEF2FF' : col;
      ctx.fillStyle = body; TA.rrect(ctx, -L / 2, -wd / 2, L, wd, 6); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; TA.rrect(ctx, -L / 2 + 1.5, -wd / 2 + 1.5, L - 3, wd - 3, 5); ctx.fill();
      ctx.fillStyle = body; TA.rrect(ctx, -L / 2 + 4, -wd / 2 + 2.5, L - 9, wd - 5, 4); ctx.fill();
      /* roof and glass */
      ctx.fillStyle = 'rgba(12,16,32,0.85)'; TA.rrect(ctx, -L * 0.2, -wd / 2 + 3, L * 0.42, wd - 6, 3); ctx.fill();
      ctx.fillStyle = 'rgba(150,210,255,0.55)'; ctx.fillRect(L * 0.22, -wd / 2 + 3.5, 3.5, wd - 7);
      if (v.amb) {
        ctx.fillStyle = COL.red; ctx.fillRect(-L * 0.38, -1.5, 8, 3); ctx.fillRect(-L * 0.38 + 2.5, -4, 3, 8);
        var on = Math.floor(clock * 8) % 2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        TA.glow(ctx, L * 0.05, -wd / 4, 16, on ? '#ff3355' : '#3366ff', 0.8);
        TA.glow(ctx, L * 0.05, wd / 4, 16, on ? '#3366ff' : '#ff3355', 0.8);
        ctx.restore();
        ctx.fillStyle = on ? '#ff5577' : '#5588ff'; ctx.fillRect(L * 0.02, -wd / 2 + 2, 3, wd / 2 - 2);
        ctx.fillStyle = on ? '#5588ff' : '#ff5577'; ctx.fillRect(L * 0.02, 0, 3, wd / 2 - 2);
      }
    }
    /* lights */
    ctx.fillStyle = '#FFF4D0'; ctx.fillRect(L / 2 - 2, -wd / 2 + 1.5, 2, 3); ctx.fillRect(L / 2 - 2, wd / 2 - 4.5, 2, 3);
    var brake = v.brake || v.halted;
    ctx.fillStyle = brake ? '#ff3b5c' : '#8a1f33';
    ctx.fillRect(-L / 2, -wd / 2 + 1.5, 2, 3.5); ctx.fillRect(-L / 2, wd / 2 - 5, 2, 3.5);
    if (brake && !v.crash) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, -L / 2 - 2, 0, 12, '#ff2a55', 0.35); ctx.restore(); }
    /* indicators */
    var e = v.path.enc[Math.min(v.ei, v.path.enc.length - 1)], ind = null;
    if (v.ei < v.path.enc.length && e.move !== 'S' && e.sStop - (v.s + v.L / 2) < 200) ind = e.move;
    else if (v.ei > 0) { var pe = v.path.enc[v.ei - 1]; if (pe.move !== 'S' && v.s - v.L / 2 < pe.sOut) ind = pe.move; }
    if (ind && !v.crash && Math.floor(clock * 3.2) % 2 === 0) {
      var sy = ind === 'R' ? wd / 2 : -wd / 2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      TA.glow(ctx, L / 2 - 2, sy, 9, COL.amber, 0.9); TA.glow(ctx, -L / 2 + 2, sy, 9, COL.amber, 0.9);
      ctx.restore();
      ctx.fillStyle = COL.amber; ctx.fillRect(L / 2 - 4, sy - 1.5, 3, 3); ctx.fillRect(-L / 2 + 1, sy - 1.5, 3, 3);
    }
    ctx.restore();
    /* honk bubble */
    if (v.halted && !v.crash && v.ei < v.path.enc.length) {
      var ee = v.path.enc[v.ei], m = w.meter[ee.jn][ee.from];
      if (m > 0.66 && ee.sStop - (v.s + v.L / 2) < 6 && Math.floor(clock * 4 + v.id) % 3 !== 0) {
        TA.text(ctx, '!', v.x - v.hx * 2 + v.hy * 16, v.y - v.hy * 2 - v.hx * 16, 16, m > 0.85 ? COL.red : COL.gold, 'center', '900');
      }
    }
  }
  function drawLamp(ctx, w, j, d) {
    var p = lampPos(j, d), on = w.light[j.id][d], m = w.meter[j.id][d], act = w.active[j.id][d];
    if (!act) {
      ctx.fillStyle = 'rgba(20,24,40,0.8)'; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(140,150,200,0.2)'; ctx.lineWidth = 1; ctx.stroke();
      return;
    }
    var col = on ? COL.green : COL.red, pulse = S.lampFx[j.id + d] || 0;
    TA.glow(ctx, p.x, p.y, 34 + pulse * 10, col, 0.38 + pulse * 0.3);
    ctx.fillStyle = '#0b0e1a'; ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(200,210,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    var gr = ctx.createRadialGradient(p.x - 3, p.y - 3, 1, p.x, p.y, 11);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, hexA(col, 0.6));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 11 + pulse * 2, 0, TAU); ctx.fill();
    /* symbol: bar for stop, arrow for go */
    ctx.fillStyle = 'rgba(8,10,18,0.75)';
    if (on) {
      var h = DIRS[d];
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(h[1], h[0]));
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-3, -5.5); ctx.lineTo(-3, 5.5); ctx.closePath(); ctx.fill(); ctx.restore();
    } else ctx.fillRect(p.x - 5.5, p.y - 1.8, 11, 3.6);
    /* impatience ring */
    if (m > 0.01) {
      var mc = m < 0.45 ? COL.green : m < 0.7 ? COL.gold : COL.red;
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, 21, 0, TAU); ctx.stroke();
      ctx.strokeStyle = mc; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(p.x, p.y, 21, -Math.PI / 2, -Math.PI / 2 + TAU * m); ctx.stroke(); ctx.lineCap = 'butt';
      if (m > 0.8) TA.glow(ctx, p.x, p.y, 40, COL.red, 0.25 + 0.2 * Math.sin(clock * 14));
    }
    if (S.input === 'keys') {
      var lbl = keyLabel(j.id, d);
      if (lbl) TA.text(ctx, lbl, p.x + (p.x < j.x ? -26 : 26), p.y, 11, COL.dim, 'center', '800');
    }
  }
  function keyLabel(jn, d) {
    var twin = S.w.L.twin;
    var wasd = { N: 'W', W: 'A', S: 'S', E: 'D' }, arr = { N: '↑', W: '←', S: '↓', E: '→' };
    if (!twin) return wasd[d];
    return jn === 0 ? wasd[d] : arr[d];
  }
  function drawPeds(ctx, w) {
    w.peds.forEach(function (p) {
      var j = w.L.J[p.jn], a = armVec(p.arm), pr = [-a[1], a[0]];
      var cx = j.x + a[0] * (HB + ZEB / 2), cy = j.y + a[1] * (HB + ZEB / 2);
      var half = HB + 9, f = p.state === 'walk' ? C(p.t / PED_WALK, 0, 1) : 0;
      /* light up the stripes: cyan while they wait, green while they walk */
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(a[1], a[0]));
      ctx.globalAlpha = p.state === 'walk' ? 0.35 : 0.18 + 0.12 * Math.sin(clock * 5);
      ctx.fillStyle = p.state === 'walk' ? COL.green : COL.cyan;
      ctx.fillRect(-ZEB / 2, -HB, ZEB, HB * 2);
      ctx.restore();
      var off = p.side * (half - 2 * half * f);
      for (var i = 0; i < p.n; i++) {
        var spread = (i - (p.n - 1) / 2) * 8;
        var x = cx + pr[0] * (off + (p.state === 'walk' ? -p.side * i * 6 : 0)) + a[0] * spread;
        var y = cy + pr[1] * (off + (p.state === 'walk' ? -p.side * i * 6 : 0)) + a[1] * spread;
        var bob = p.state === 'walk' ? Math.sin(clock * 14 + i) * 1.2 : Math.sin(clock * 3 + i) * 0.5;
        var pc = [COL.pink, COL.cyan, COL.gold, COL.green][(p.id + i) % 4];
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 2, 7, 0, TAU); ctx.fill();
        TA.glow(ctx, x, y, 14, pc, 0.35);
        ctx.fillStyle = pc; ctx.beginPath(); ctx.ellipse(x, y + bob * 0.3, 7.2, 4.8, Math.atan2(a[1], a[0]), 0, TAU); ctx.fill();
        ctx.fillStyle = '#f3e1c8'; ctx.beginPath(); ctx.arc(x, y + bob * 0.3, 3.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2a1d16'; ctx.beginPath(); ctx.arc(x, y + bob * 0.3, 3.5, Math.PI + Math.atan2(pr[1], pr[0]) * 0, TAU); ctx.fill();
      }
      if (p.state === 'wait') {
        var mx = cx + pr[0] * off * 1.32, my = cy + pr[1] * off * 1.32;
        TA.glow(ctx, mx, my, 22, p.meter > 0.6 ? COL.red : COL.cyan, 0.3);
        ctx.fillStyle = 'rgba(8,10,18,0.8)'; ctx.beginPath(); ctx.arc(mx, my, 9, 0, TAU); ctx.fill();
        ctx.strokeStyle = p.meter > 0.6 ? COL.red : COL.cyan; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(mx, my, 9, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.meter)); ctx.stroke();
        /* walking-person glyph */
        ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(mx, my - 3.5, 1.6, 0, TAU); ctx.fill();
        ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(mx, my - 1.5); ctx.lineTo(mx, my + 2); ctx.lineTo(mx - 2, my + 5); ctx.moveTo(mx, my + 2); ctx.lineTo(mx + 2, my + 5); ctx.stroke();
      }
    });
  }
  function drawWarnings(ctx, w) {
    for (var q in w.queues) {
      var Q = w.queues[q];
      if (!Q.length || Q[0].type !== 'amb') continue;
      var left = Q[0].t - w.t;
      if (left > 3.2) continue;
      var en = w.L.entries[q], j = w.L.J[en.jn], h = DIRS[en.from], r = rightOf(h[0], h[1]);
      var ex = j.x - h[0] * HB + LO * r[0], ey = j.y - h[1] * HB + LO * r[1];
      var back = offDist(ex, ey, -h[0], -h[1]) - 70 - 26;
      var x = ex - h[0] * back, y = ey - h[1] * back;
      var on = Math.floor(clock * 6) % 2;
      TA.glow(ctx, x, y, 36, on ? '#ff3355' : '#3366ff', 0.6);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(h[1], h[0]));
      ctx.fillStyle = on ? '#ff5577' : '#6b8cff';
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + TAU * C(left / 3.2, 0, 1)); ctx.stroke();
    }
  }
  function drawRain(ctx, dt) {
    ctx.save();
    ctx.fillStyle = 'rgba(40,60,110,0.12)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(160,200,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    S.rainDrops.forEach(function (d) {
      d.y += 520 * d.s * dt; d.x -= 90 * d.s * dt;
      if (d.y > H + 10) { d.y = -10; d.x = Math.random() * (W + 60); }
      if (d.x < -10) d.x += W + 20;
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 4 * d.s, d.y - 16 * d.s);
    });
    ctx.stroke();
    /* ripples */
    for (var i = 0; i < 6; i++) {
      var t = (clock * 0.9 + i * 0.37) % 1, rx = (i * 97 + Math.floor(clock * 0.9 + i * 0.37) * 53) % W, ry = (i * 151 + Math.floor(clock * 0.9 + i * 0.37) * 211) % H;
      ctx.strokeStyle = 'rgba(160,200,255,' + (0.3 * (1 - t)) + ')';
      ctx.beginPath(); ctx.ellipse(rx, ry, 2 + t * 9, 1 + t * 4, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  var lastDraw = 0;
  function drawWorld(ctx, w, dt) {
    ctx.drawImage(bgFor(w.L.twin), 0, 0, W, H);
    /* animated roof beacons */
    for (var i = 0; i < 5; i++) {
      var bx = [30, 360, 70, 330, 120][i], by = [40, 120, 600, 560, 300][i];
      if (Math.sin(clock * 2.2 + i * 1.7) > 0.6) TA.glow(ctx, bx, by, 9, COL.red, 0.8);
    }
    w.L.J.forEach(function (j) {
      if (conflictAt(w, j.id)) {
        var pa = 0.18 + 0.12 * Math.sin(clock * 10);
        ctx.fillStyle = hexA(COL.gold, pa); ctx.fillRect(j.x - HB, j.y - HB, HB * 2, HB * 2);
        ctx.strokeStyle = hexA(COL.gold, 0.7); ctx.lineWidth = 2; ctx.strokeRect(j.x - HB, j.y - HB, HB * 2, HB * 2);
      }
    });
    drawPeds(ctx, w);
    for (var k = 0; k < w.veh.length; k++) drawVehicle(ctx, w.veh[k], w);
    w.L.J.forEach(function (j) { SIDES.forEach(function (d) { drawLamp(ctx, w, j, d); }); });
    if (!S || S.phase === 'play' || w === S.demo) drawWarnings(ctx, w);
    if (w.rain) drawRain(ctx, dt);
  }
  function draw(g, ctx) {
    var now = clock, dt = C(now - lastDraw, 0, 0.05); lastDraw = now;
    var w = (g.state() === 'ready' && S.demo) ? S.demo : S.w;
    drawWorld(ctx, w, dt);
  }
  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,10,18,0.78)'; TA.rrect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  function heart(ctx, x, y, s, col, full) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 10, s / 10);
    ctx.beginPath(); ctx.moveTo(0, 3.5); ctx.bezierCurveTo(-7, -2, -4, -8, 0, -4); ctx.bezierCurveTo(4, -8, 7, -2, 0, 3.5); ctx.closePath();
    if (full) { ctx.fillStyle = col; ctx.fill(); } else { ctx.strokeStyle = 'rgba(200,210,255,0.35)'; ctx.lineWidth = 1.4; ctx.stroke(); }
    ctx.restore();
  }
  function wrap(ctx, txt, maxW, size) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = txt.split(' '), lines = [], cur = '';
    words.forEach(function (wd) { var t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t; });
    if (cur) lines.push(cur);
    return lines;
  }
  function drawTop(g, ctx) {
    if (g.state() === 'ready') return;
    var w = S.w, def = S.def;
    /* bottom-left: hearts and flow */
    panel(ctx, 8, H - 50, 136, 42);
    for (var i = 0; i < 3; i++) heart(ctx, 26 + i * 22, H - 37, 15, COL.pink, i < S.hearts);
    var fm = flowMult();
    TA.text(ctx, 'FLOW x' + fm.toFixed(2).replace(/0$/, '').replace(/\.0$/, ''), 16, H - 19, 12, fm > 1 ? COL.cyan : COL.dim, 'left', '800');
    TA.text(ctx, S.streak + ' in a row', 136, H - 19, 10, COL.dim, 'right', '700');
    /* bottom-right: shift and goal */
    panel(ctx, W - 144, H - 50, 136, 42);
    var nm = S.stage < STAGES.length ? 'SHIFT ' + (S.stage + 1) : def.name.toUpperCase();
    TA.text(ctx, nm, W - 136, H - 38, 11, COL.violet, 'left', '800');
    TA.text(ctx, Math.min(w.through, def.goal) + '/' + def.goal, W - 16, H - 38, 13, COL.ink, 'right', '900');
    var pf = C(w.through / def.goal, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, W - 136, H - 25, 120, 7, 3.5); ctx.fill();
    ctx.fillStyle = COL.cyan; TA.rrect(ctx, W - 136, H - 25, Math.max(7, 120 * pf), 7, 3.5); ctx.fill();
    /* tight-gap chain timer */
    if (S.tightT > 0 && S.tightChain > 0) {
      TA.text(ctx, 'TIGHT x' + S.tightChain, W / 2, H - 64, 13, COL.gold, 'center', '900');
      ctx.fillStyle = hexA(COL.gold, 0.6); ctx.fillRect(W / 2 - 30, H - 55, 60 * C(S.tightT / 3.2, 0, 1), 3);
    }
    /* first-shift hints near the lamps */
    if (S.phase === 'play' && S.stage === 0 && S.taps < 6) drawTutorial(ctx, w);
    /* banner (strike reasons) */
    if (S.banner) {
      var a = C(S.banner.t / 0.4, 0, 1), by = bannerY();
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '800 15px system-ui, -apple-system, "Segoe UI", sans-serif';
      var bw = Math.min(W - 40, ctx.measureText(S.banner.text).width + 34);
      ctx.fillStyle = 'rgba(30,8,16,0.86)'; TA.rrect(ctx, W / 2 - bw / 2, by - 17, bw, 34, 17); ctx.fill();
      ctx.strokeStyle = S.banner.col; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.banner.text, W / 2, by, 15, '#ffd6de', 'center', '800');
      ctx.restore();
    }
    if (S.callout && !S.banner && S.phase === 'play') {
      var ca = C(S.callout.t / 0.4, 0, 1) * C((2.6 - S.callout.t) / 0.15, 0, 1), cy2 = bannerY();
      ctx.save(); ctx.globalAlpha = ca;
      ctx.font = '800 15px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw2 = ctx.measureText(S.callout.text).width, cw2 = Math.min(W - 24, tw2 + 66), cl = W / 2 - cw2 / 2;
      ctx.fillStyle = 'rgba(8,14,28,0.9)'; TA.rrect(ctx, cl, cy2 - 17, cw2, 34, 17); ctx.fill();
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = COL.gold; TA.rrect(ctx, cl + 8, cy2 - 9, 32, 18, 9); ctx.fill();
      TA.text(ctx, 'NEW', cl + 24, cy2 + 0.5, 10, '#1a1205', 'center', '900');
      TA.text(ctx, S.callout.text, cl + 48, cy2, 15, COL.ink, 'left', '800');
      ctx.restore();
    }
    if (S.phase === 'card') drawCard(ctx);
    if (S.phase === 'clear' || S.phase === 'won') drawClear(ctx);
  }
  function cardY() { return S.w.L.twin ? 335 : 165; }
  function bannerY() { return S.w.L.twin ? 335 : 200; }
  function drawCard(ctx) {
    var def = S.def, t = S.phaseT, a = C(t / 0.25, 0, 1) * C((S.cardDur - t) / 0.3, 0, 1);
    var y = cardY(), cw = 330, lines = wrap(ctx, def.call, cw - 36, 14), ch = 86 + lines.length * 19;
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(0, (1 - TA.ease(C(t / 0.35, 0, 1))) * 14);
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, W / 2 - cw / 2, y - ch / 2, cw, ch, 16); ctx.fill();
    var gr = ctx.createLinearGradient(W / 2 - cw / 2, 0, W / 2 + cw / 2, 0); gr.addColorStop(0, COL.violet); gr.addColorStop(1, COL.cyan);
    ctx.strokeStyle = gr; ctx.lineWidth = 2; ctx.stroke();
    var top = y - ch / 2;
    var kick = S.stage < STAGES.length ? (def.final ? 'FINAL SHIFT' : 'SHIFT ' + (S.stage + 1) + ' OF ' + STAGES.length) : 'ENCORE';
    TA.text(ctx, kick, W / 2, top + 20, 11, COL.cyan, 'center', '800');
    TA.text(ctx, def.name, W / 2, top + 44, 24, COL.ink, 'center', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], W / 2, top + 70 + i * 19, 14, i === 0 && S.stage > 0 ? COL.gold : '#cfd5f5', 'center', '700');
    TA.text(ctx, 'Get ' + def.goal + ' through', W / 2, top + ch - 16, 13, COL.green, 'center', '800');
    ctx.restore();
  }
  function drawClear(ctx) {
    var t = S.phaseT, won = S.phase === 'won', dur = won ? 3.6 : 1.9, a = C(t / 0.2, 0, 1) * C((dur - t) / 0.3, 0, 1);
    var y = cardY(), cw = 300, ch = won ? 140 : 104;
    ctx.save(); ctx.globalAlpha = a;
    var s = 0.85 + 0.15 * TA.ease(C(t / 0.3, 0, 1));
    ctx.translate(W / 2, y); ctx.scale(s, s); ctx.translate(-W / 2, -y);
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, W / 2 - cw / 2, y - ch / 2, cw, ch, 16); ctx.fill();
    ctx.strokeStyle = won ? COL.gold : COL.green; ctx.lineWidth = 2; ctx.stroke();
    var top = y - ch / 2;
    if (won) {
      TA.text(ctx, 'YOU RAN THE NIGHT!', W / 2, top + 30, 22, COL.gold, 'center', '900');
      TA.text(ctx, 'Rush Hour beaten. The city glows.', W / 2, top + 58, 13, '#cfd5f5', 'center', '700');
      TA.text(ctx, '+' + S.clearBonus + (S.clean ? '  clean shift' : ''), W / 2, top + 84, 15, COL.green, 'center', '800');
      TA.text(ctx, 'Encore shifts next. Keep going!', W / 2, top + 112, 13, COL.cyan, 'center', '800');
    } else {
      TA.text(ctx, 'SHIFT CLEAR', W / 2, top + 28, 22, COL.green, 'center', '900');
      TA.text(ctx, '+' + S.clearBonus + (S.clean ? '  clean shift!' : ''), W / 2, top + 56, 15, COL.gold, 'center', '800');
      TA.text(ctx, S.heartBack ? 'Clean shift: a heart comes back' : S.clean ? 'Clean shift: hearts full' : 'Hearts come back after a clean shift', W / 2, top + 82, 12, COL.pink, 'center', '700');
    }
    ctx.restore();
  }
  function drawTutorial(ctx, w) {
    var j = w.L.J[0], waiting = null, green = null;
    ['N', 'E'].forEach(function (d) {
      if (w.light[0][d]) green = d;
      else if (w.veh.some(function (v) { var e = v.path.enc[v.ei]; return e && e.from === d && !v.crash && (v.halted || v.redAhead); })) waiting = waiting || d;
    });
    var pulse = 0.5 + 0.5 * Math.sin(clock * 6);
    function tag(d, txt, col) {
      var p = lampPos(j, d), dx = p.x - j.x, dy = p.y - j.y, dl = Math.hypot(dx, dy) || 1;
      var lx = C(p.x + dx / dl * 46, 60, W - 60), ly = p.y + dy / dl * 46;
      ctx.strokeStyle = hexA(col, 0.4 + 0.5 * pulse); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 26 + pulse * 6, 0, TAU); ctx.stroke();
      ctx.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw = ctx.measureText(txt).width + 18;
      ctx.fillStyle = 'rgba(8,10,18,0.85)'; TA.rrect(ctx, lx - tw / 2, ly - 12, tw, 24, 12); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
      TA.text(ctx, txt, lx, ly, 13, col, 'center', '800');
    }
    if (waiting && green) { tag(green, '1: tap to stop', COL.red); tag(waiting, '2: then go', COL.green); }
    else if (waiting) tag(waiting, 'Tap to go', COL.green);
  }

  /* ---------- attract demo on the start screen ---------- */
  function demoStep(dt) {
    if (!S.demo) {
      var def = { name: 'demo', goal: 999, sides: ALL, rate: 0.55, mix: { car: 0.7, scooter: 0.2, bus: 0.1 }, turn: 0.25, k: 0, peds: false };
      var L = makeLayout(false);
      S.demo = makeWorld(L, def, genPlan(L, def, 12345));
      S.demoMem = {};
    }
    var w = S.demo;
    oracle(w, S.demoMem, dt, function (jn, d, on) { w.light[jn][d] = on; });
    w.ev.length = 0; stepWorld(w, dt);
    if (w.queues.N.length < 3) { S.demo = null; }
  }

  /* ---------- input ---------- */
  function tapAt(g, x, y) {
    if (S.phase === 'card') { if (S.phaseT > 0.6) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25); return; }
    if (S.phase !== 'play') return;
    var z = zoneAt(x, y);
    if (z.all) allRed(g, z.jn);
    else toggleLight(g, z.jn, z.from);
  }
  function keyMap(k) {
    var twin = S.w && S.w.L.twin;
    var a = { KeyW: 'N', KeyA: 'W', KeyS: 'S', KeyD: 'E' }, b = { ArrowUp: 'N', ArrowLeft: 'W', ArrowDown: 'S', ArrowRight: 'E' };
    if (a[k]) return { jn: 0, from: a[k] };
    if (b[k]) return { jn: twin ? 1 : 0, from: b[k] };
    return null;
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__junction = function () { return S; };
    window.__junctionApi = { oracle: oracle, lampPos: lampPos, zoneAt: zoneAt, stageDef: stageDef, STAGES: STAGES, makeShift: makeShift, validate: validate, genPlan: genPlan, makeLayout: makeLayout, makeWorld: makeWorld, stepWorld: stepWorld, conflictAt: conflictAt, HB: HB,
      jump: function (i) { startStage(TA.current, i); } };
  }

  TA.run({
    slug: 'junction-lights', width: W, height: H, maxScale: 1.25,
    waitForInput: true,
    coach: 'Phone: tap a road to switch its light between stop and go. Mouse: click a road to switch its light. Keys: W A S D switch the lights (arrows for the lower junction), Space turns all red.',
    modes: [
      { id: 'endless', label: 'Endless run', hint: 'Nine shifts to beat Rush Hour, then Encore shifts that keep getting busier.' },
      { id: 'daily', label: "Today's run", hint: 'Same traffic for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 43,
    setup: function (g) { newRun(g); g.stat('flow', 'x1'); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      clock += dt;
      if (g.state() === 'ready') demoStep(dt);
      else if (S && S.phase === 'dead') { stepWorld(S.w, dt * 0.25); S.w.ev.length = 0; }
    },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      tapAt(g, p.x, p.y);
    },
    key: function (g, k) {
      if (/^(Arrow|Key[WASD]$|Space$)/.test(k)) S.input = 'keys';
      if (S.phase === 'card') { if ((k === 'Space' || k === 'Enter') && S.phaseT > 0.6) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25); return; }
      if (S.phase !== 'play') return;
      if (k === 'Space') { allRed(g, null); return; }
      var m = keyMap(k);
      if (m) toggleLight(g, m.jn, m.from);
    }
  });
})();
