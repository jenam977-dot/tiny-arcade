/* Rail Rush: a frantic routing game. Coloured trains leave a tunnel at the
   top and run down a branching track. Tap the switches to send each train to
   the station of its colour. Levels add stations, express trains and
   crossings. A small planner only lets a train leave the tunnel when a
   perfect player could still route every train in play, so every loss is
   the player's own. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var TOP = 80, STY = 584;                 // tunnel mouth y, station top y
  var COLS = ['#ff4f7b', '#3fa9ff', '#3ddc97', '#ffd166', '#b47cff', '#ff9a3c'];
  var SHAPES = ['circle', 'triangle', 'square', 'diamond', 'star', 'hex'];
  /* fairness model: a perfect player reacts REACT s after a train is
     announced, needs TAP s per switch flip and must finish SAFETY s before
     the locomotive reaches the switch. */
  var REACT = 0.4, TAP = 0.3, SAFETY = 0.12, HEADWAY = 0.35, ANNOUNCE = 1.1, XM = 0.14, NEAR = 0.5;
  var LOCO = 24, CARL = 18, GAP = 4, PITCH = CARL + GAP, HIT_R = 50;
  var S, LAY, BG = null;

  /* ---------- small drawing helpers ---------- */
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
  function hexRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function rgba(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  var mixCache = {};
  function mix(h, k) {
    var key = h + k; if (mixCache[key]) return mixCache[key];
    var c = hexRgb(h), t = [9, 13, 32];
    return (mixCache[key] = 'rgb(' + Math.round(c[0] + (t[0] - c[0]) * k) + ',' + Math.round(c[1] + (t[1] - c[1]) * k) + ',' + Math.round(c[2] + (t[2] - c[2]) * k) + ')');
  }
  function poly(ctx, x, y, r, n, rot) {
    for (var i = 0; i < n; i++) { var a = rot + i / n * Math.PI * 2; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function shapePath(ctx, kind, x, y, r) {
    ctx.beginPath();
    if (kind === 'circle') ctx.arc(x, y, r, 0, 6.2832);
    else if (kind === 'triangle') poly(ctx, x, y + r * 0.15, r * 1.2, 3, -Math.PI / 2);
    else if (kind === 'square') ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    else if (kind === 'diamond') poly(ctx, x, y, r * 1.2, 4, -Math.PI / 2);
    else if (kind === 'star') {
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.5 : r * 1.25; if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath();
    } else poly(ctx, x, y, r * 1.05, 6, 0);
  }

  /* ---------- sounds (synth, no files) ---------- */
  function quiet() { return !S || S.demo; }
  function sClunk() { if (quiet()) return; TA.tone({ noise: true, f: 2400, f2: 500, d: 0.05, v: 0.2 }); TA.tone({ f: 190, f2: 70, d: 0.09, type: 'square', v: 0.15 }); TA.tone({ f: 1500, d: 0.02, type: 'square', v: 0.05, at: 0.035 }); }
  function sChime(n, exp) {
    if (quiet()) return;
    var f = TA.note(Math.min(11, n), exp ? 659 : 523);
    TA.tone({ f: f, d: 0.34, type: 'triangle', v: 0.16 });
    TA.tone({ f: f * 2, d: 0.42, type: 'sine', v: 0.07, at: 0.04 });
    TA.tone({ f: f * 1.5, d: 0.32, type: 'sine', v: 0.06, at: 0.09 });
  }
  function sHorn(exp) { if (quiet()) return; var b = exp ? 494 : 311; TA.tone({ f: b, d: 0.2, type: 'sawtooth', v: 0.045 }); TA.tone({ f: b * 1.26, d: 0.2, type: 'sawtooth', v: 0.035 }); if (exp) TA.tone({ noise: true, f: 500, f2: 3000, d: 0.25, v: 0.08 }); }
  function sClack() { if (quiet()) return; TA.tone({ noise: true, f: 1600, f2: 700, d: 0.03, v: 0.05 }); }
  function sWrong() { if (quiet()) return; TA.sfx('hurt'); TA.tone({ f: 117, d: 0.32, type: 'square', v: 0.09, at: 0.05 }); }
  function sCrash() { if (quiet()) return; TA.sfx('boom'); TA.tone({ f: 620, f2: 140, d: 0.32, type: 'sawtooth', v: 0.1 }); TA.tone({ noise: true, f: 5000, f2: 300, d: 0.45, v: 0.25, hp: true }); }
  function sNear() { if (quiet()) return; TA.tone({ noise: true, f: 300, f2: 1800, d: 0.5, v: 0.12 }); TA.tone({ f: 220, f2: 110, d: 0.5, type: 'sine', v: 0.1 }); }

  /* ---------- track geometry ---------- */
  function makeEdge(id, from, to, P, Q, fromSwitch) {
    var dx = Q.x - P.x, dy = Q.y - P.y;
    var c1x = fromSwitch ? P.x + dx * 0.45 : P.x, c1y = fromSwitch ? P.y + dy * 0.3 : P.y + dy * 0.45;
    var c2x = Q.x, c2y = Q.y - dy * 0.45;
    var N = 160, xs = [], ys = [], cum = [0], i;
    for (i = 0; i <= N; i++) {
      var t = i / N, u = 1 - t;
      xs.push(u * u * u * P.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * Q.x);
      ys.push(u * u * u * P.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * Q.y);
      if (i) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
    }
    var len = cum[N], n = Math.max(2, Math.ceil(len / 2) + 1), step = len / (n - 1);
    var X = new Float32Array(n), Y = new Float32Array(n), j = 0;
    for (i = 0; i < n; i++) {
      var s = i * step;
      while (j < N - 1 && cum[j + 1] < s) j++;
      var k = cum[j + 1] > cum[j] ? C((s - cum[j]) / (cum[j + 1] - cum[j]), 0, 1) : 0;
      X[i] = xs[j] + (xs[j + 1] - xs[j]) * k; Y[i] = ys[j] + (ys[j + 1] - ys[j]) * k;
    }
    // rail offsets
    var LX = new Float32Array(n), LY = new Float32Array(n), RX = new Float32Array(n), RY = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = X[b] - X[a], ty = Y[b] - Y[a], tl = Math.hypot(tx, ty) || 1;
      var nx = -ty / tl * 3.6, ny = tx / tl * 3.6;
      LX[i] = X[i] + nx; LY[i] = Y[i] + ny; RX[i] = X[i] - nx; RY[i] = Y[i] - ny;
    }
    return { id: id, from: from, to: to, X: X, Y: Y, LX: LX, LY: LY, RX: RX, RY: RY, n: n, step: step, len: len, fromSwitch: fromSwitch };
  }
  function edgePos(e, s, out) {
    if (s <= 0) { out.x = e.X[0]; out.y = e.Y[0]; return out; }
    if (s >= e.len) { out.x = e.X[e.n - 1]; out.y = e.Y[e.n - 1]; return out; }
    var f = s / e.step, i = Math.floor(f), k = f - i;
    out.x = e.X[i] + (e.X[i + 1] - e.X[i]) * k; out.y = e.Y[i] + (e.Y[i + 1] - e.Y[i]) * k;
    return out;
  }
  function edgeAng(e, s) {
    var a = {}, b = {};
    edgePos(e, C(s - 3, 0, e.len), a); edgePos(e, C(s + 3, 0, e.len), b);
    return Math.atan2(b.y - a.y, b.x - a.x);
  }
  function segHit(ax, ay, bx, by, cx, cy, dx, dy) {
    var r1x = bx - ax, r1y = by - ay, r2x = dx - cx, r2y = dy - cy, den = r1x * r2y - r1y * r2x;
    if (Math.abs(den) < 1e-9) return null;
    var t = ((cx - ax) * r2y - (cy - ay) * r2x) / den, u = ((cx - ax) * r1y - (cy - ay) * r1x) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return [t, u];
  }

  /* one attempt at a network with n stations and nCross crossings */
  function tryLayout(rng, n, nCross) {
    var nodes = [], leaves = [];
    function mk(cnt, depth, parent) {
      var nd = { id: nodes.length, depth: depth, parent: parent, leaf: cnt === 1 };
      nodes.push(nd);
      if (cnt === 1) { leaves.push(nd); return nd; }
      var k = Math.floor(cnt / 2);
      if (cnt % 2 && rng() < 0.5) k++;
      if (cnt >= 4 && rng() < 0.3) k = rng.int(1, cnt - 1);
      nd.kids = [mk(k, depth + 1, nd), mk(cnt - k, depth + 1, nd)];
      return nd;
    }
    var root = mk(n, 0, null);
    var sws = nodes.filter(function (d) { return !d.leaf; });
    var maxD = 0; sws.forEach(function (s) { maxD = Math.max(maxD, s.depth); });
    if (maxD > 3) return null;
    var sp = n > 1 ? Math.min(130, 320 / (n - 1)) : 0;
    leaves.forEach(function (lf, i) { lf.x = W / 2 + (i - (n - 1) / 2) * sp; lf.y = STY; lf.slot = i; });
    (function sx(nd) { if (nd.leaf) return nd.x; var a = sx(nd.kids[0]), b = sx(nd.kids[1]); nd.x = (a + b) / 2; return nd.x; })(root);
    var step = (STY - TOP) / (maxD + 2);
    sws.forEach(function (s) { s.y = TOP + (s.depth + 1) * step; });
    if (nCross) {
      // swap two neighbouring subtrees with different parents: their tracks cross
      (function span(nd) { if (nd.leaf) { nd.lo = nd.hi = nd.slot; } else { span(nd.kids[0]); span(nd.kids[1]); nd.lo = nd.kids[0].lo; nd.hi = nd.kids[1].hi; } })(root);
      var cand = [];
      nodes.forEach(function (u) {
        if (u === root) return;
        nodes.forEach(function (w) { if (w !== root && w !== u && w.lo === u.hi + 1 && u.parent !== w.parent) cand.push([u, w]); });
      });
      for (var i = cand.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), tmp = cand[i]; cand[i] = cand[j]; cand[j] = tmp; }
      var chosen = [];
      cand.forEach(function (c) {
        if (chosen.length < nCross && chosen.every(function (o) { return c[1].hi < o[0].lo - 1 || c[0].lo > o[1].hi + 1; })) chosen.push(c);
      });
      if (chosen.length < nCross) return null;
      var shift = function (nd, dx) { nd.x += dx; if (!nd.leaf) { shift(nd.kids[0], dx); shift(nd.kids[1], dx); } };
      chosen.forEach(function (c) {
        var wu = c[0].hi - c[0].lo + 1, ww = c[1].hi - c[1].lo + 1;
        shift(c[0], ww * sp); shift(c[1], -wu * sp);
      });
      leaves.sort(function (a, b) { return a.x - b.x; });
    }
    var edges = {}, list = [];
    nodes.forEach(function (nd) {
      var P = nd.parent ? nd.parent : { x: W / 2, y: TOP };
      var e = makeEdge(nd.id, nd.parent ? nd.parent.id : -1, nd.id, P, nd, !!nd.parent);
      edges[nd.id] = e; list.push(e);
    });
    // crossings and clearance checks on a coarse copy of each edge
    function coarse(e) { var o = []; for (var i = 0; i < e.n; i += 4) o.push(i); if (o[o.length - 1] !== e.n - 1) o.push(e.n - 1); return o; }
    var cs = {}; list.forEach(function (e) { cs[e.id] = coarse(e); });
    function shares(a, b) { return a.from === b.from || a.to === b.from || b.to === a.from; }
    var crossings = [], crossPairs = {};
    for (var a = 0; a < list.length; a++) for (var b = a + 1; b < list.length; b++) {
      var e1 = list[a], e2 = list[b];
      if (shares(e1, e2)) continue;
      var c1 = cs[e1.id], c2 = cs[e2.id];
      for (var p = 0; p < c1.length - 1; p++) for (var q = 0; q < c2.length - 1; q++) {
        var i0 = c1[p], i1 = c1[p + 1], j0 = c2[q], j1 = c2[q + 1];
        var hit = segHit(e1.X[i0], e1.Y[i0], e1.X[i1], e1.Y[i1], e2.X[j0], e2.Y[j0], e2.X[j1], e2.Y[j1]);
        if (hit) {
          var da = (i0 + hit[0] * (i1 - i0)) * e1.step, db = (j0 + hit[1] * (j1 - j0)) * e2.step;
          var pt = edgePos(e1, da, {});
          crossings.push({ a: e1.id, b: e2.id, da: da, db: db, x: pt.x, y: pt.y, heat: 0 });
          crossPairs[e1.id + '_' + e2.id] = true;
        }
      }
    }
    if (crossings.length !== nCross) return null;
    var pts = nodes.map(function (d) { return { x: d.x, y: d.y }; }).concat([{ x: W / 2, y: TOP }]);
    for (var k = 0; k < crossings.length; k++) {
      var X = crossings[k];
      for (var m = 0; m < pts.length; m++) if (Math.hypot(pts[m].x - X.x, pts[m].y - X.y) < 38) return null;
      for (m = k + 1; m < crossings.length; m++) if (Math.hypot(crossings[m].x - X.x, crossings[m].y - X.y) < 60) return null;
      var s1 = Math.sin(edgeAng(edges[X.a], X.da) - edgeAng(edges[X.b], X.db));
      if (Math.abs(s1) < 0.3) return null;
      if (X.da < 32 || X.db < 32 || X.da > edges[X.a].len - 32 || X.db > edges[X.b].len - 32) return null;
    }
    // switch buttons clear of other tracks, tracks apart from each other
    for (k = 0; k < sws.length; k++) {
      var sw = sws[k];
      for (var ei = 0; ei < list.length; ei++) {
        var e = list[ei];
        if (e.from === sw.id || e.to === sw.id) continue;
        var cc = cs[e.id];
        for (m = 0; m < cc.length; m++) if (Math.hypot(e.X[cc[m]] - sw.x, e.Y[cc[m]] - sw.y) < 32) return null;
      }
    }
    for (a = 0; a < list.length; a++) for (b = a + 1; b < list.length; b++) {
      e1 = list[a]; e2 = list[b];
      if (shares(e1, e2) || crossPairs[e1.id + '_' + e2.id] || crossPairs[e2.id + '_' + e1.id]) continue;
      c1 = cs[e1.id]; c2 = cs[e2.id];
      for (p = 0; p < c1.length; p++) for (q = 0; q < c2.length; q++) {
        if (Math.abs(e1.Y[c1[p]] - e2.Y[c2[q]]) > 20) continue;
        if (Math.hypot(e1.X[c1[p]] - e2.X[c2[q]], e1.Y[c1[p]] - e2.Y[c2[q]]) < 20) return null;
      }
    }
    // station colours
    var perm = []; for (k = 0; k < n; k++) perm.push(k);
    for (k = n - 1; k > 0; k--) { var r = Math.floor(rng() * (k + 1)), t2 = perm[k]; perm[k] = perm[r]; perm[r] = t2; }
    leaves.forEach(function (lf, i) { lf.col = perm[i]; lf.glow = 0; lf.bad = 0; });
    // paths from the tunnel to each station
    var paths = {};
    leaves.forEach(function (lf) {
      var chain = [], nd = lf;
      while (nd) { chain.unshift(nd); nd = nd.parent; }
      var P = { leaf: lf, edges: [], offs: [], sw: [], len: 0 }, acc = 0;
      for (var i = 0; i < chain.length; i++) {
        P.edges.push(chain[i].id); P.offs.push(acc); acc += edges[chain[i].id].len;
        if (i < chain.length - 1) P.sw.push({ node: chain[i], dist: acc, dir: chain[i].kids[0] === chain[i + 1] ? 0 : 1 });
      }
      P.len = acc;
      paths[lf.id] = P;
    });
    // switches: reading order numbers, arrow angles, starting state
    sws.sort(function (p1, p2) { return p1.y - p2.y || p1.x - p2.x; });
    sws.forEach(function (s, i) {
      s.num = i + 1;
      s.angs = s.kids.map(function (kid) { var pp = edgePos(edges[kid.id], 40, {}); return Math.atan2(pp.y - s.y, (pp.x - s.x) * 1.6); });
      s.state = rng() < 0.5 ? 0 : 1; s.ang = s.angs[s.state];
      s.lastPass = -9; s.pulse = 0; s.passT = 0;
    });
    return { nodes: nodes, leaves: leaves, switches: sws, edges: edges, list: list, root: root, crossings: crossings, paths: paths, n: n, stW: Math.min(58, sp ? sp - 8 : 58), layer: null };
  }
  function genLayout(rng, n, nCross) {
    for (var c = nCross; c >= 0; c--) for (var i = 0; i < 400; i++) { var l = tryLayout(rng, n, c); if (l) return l; }
    return null;
  }

  /* ---------- level settings ---------- */
  function levelCfg(L) {
    var sw = [1, 2, 3, 3, 4, 4, 5][Math.min(L, 7) - 1];
    var cross = L < 4 ? 0 : (L === 4 || L === 5 || L === 7) ? 1 : 2;
    return { sw: sw, cross: cross, express: L < 3 ? 0 : Math.min(0.32, 0.12 + (L - 3) * 0.035), quota: Math.min(18, 4 + 2 * L) };
  }
  function speedFor(L, k) { return Math.min(185, 78 + 9.5 * (L - 1) + 0.8 * k); }
  function gapFor(L, k) { return Math.max(0.95, 3.0 - 0.18 * (L - 1) - 0.03 * k); }

  function buildLevel(g, L, rng) {
    var cfg = levelCfg(L);
    LAY = genLayout(rng, cfg.sw + 1, cfg.cross);
    LAY.rootEdge = LAY.edges[LAY.root.id];
    S.cfg = cfg; S.level = L;
    // train order for the level: no colour three times in a row, express mixed in
    var seq = [], n = LAY.n;
    for (var i = 0; i < cfg.quota; i++) {
      var st;
      do { st = Math.floor(rng() * n); } while (i >= 2 && seq[i - 1].st === st && seq[i - 2].st === st);
      seq.push({ st: st, express: i >= 2 && rng() < cfg.express });
    }
    if (L === 1 && !S.demo) { var first = LAY.paths[LAY.leaves[seq[0].st].id].sw[0]; first.node.state = 1 - first.dir; first.node.ang = first.node.angs[first.node.state]; }
    S.seq = seq; S.spawned = 0; S.levelDone = 0; S.levelMiss = 0;
    S.trains.length = 0; S.sweeps.length = 0; S.near.length = 0; S.flagged = {}; S.drama = null; S.slowX = null;
    S.sel = Math.min(S.sel, LAY.switches.length - 1);
  }

  /* ---------- run state ---------- */
  function newRun(g, demo) {
    S = {
      demo: !!demo, level: 1, lives: 3, combo: 0, bestCombo: 0, delivered: 0, wrong: 0, crashes: 0, closeCalls: 0,
      trains: [], smoke: [], debris: [], sweeps: [], near: [], flagged: {},
      phase: 'intro', phaseT: 0, deadT: 0, seq: [], spawned: 0, nextAt: 0, cfg: null,
      slowT: 0, slowCd: 0, banner: '', sub: '', bannerT: 0, sel: 0, kbd: false, idc: 0, flips: 0, heartPop: -1, heartT: 0,
      levelDone: 0, levelMiss: 0, emitT: 0
    };
    buildLevel(g, demo ? 5 : 1, demo ? TA.rng((Math.random() * 1e9) >>> 0) : g.rng);
    startIntro(g);
    if (!demo) { g.stat('lives', 3); g.stat('delivered', 0); }
  }
  function startIntro(g) {
    S.phase = 'intro'; S.phaseT = 0;
    S.banner = 'LEVEL ' + S.level;
    var L = S.level, sub = LAY.n + ' stations';
    if (L === 1) sub = 'Tap the switch to send each train home';
    else if (L === 3) sub = 'Express trains: faster, double points';
    else if (L === 4) sub = 'Crossing ahead: keep trains apart';
    else if (S.cfg.cross === 2 && L === 6) sub = 'Two crossings now';
    S.sub = sub; S.bannerT = 1.75;
    if (!S.demo && L > 1) g.sfx('power');
  }

  function makeTrain(g, spec) {
    var lf = LAY.leaves[spec.st], exp = !!spec.express;
    var v = speedFor(S.level, S.spawned) * (exp ? 1.4 : 1);
    if (S.demo) v = 105 * (exp ? 1.35 : 1);
    v = Math.min(exp ? 245 : 185, v);
    var ncar = exp ? 1 : 2;
    return {
      id: ++S.idc, leaf: lf, col: lf.col, path: LAY.paths[lf.id], express: exp, v: v, ncar: ncar,
      L: LOCO + ncar * PITCH, d: -v * ANNOUNCE, route: [LAY.root.id], offs: [0], spawnT: g.t,
      correct: true, arrived: false, out: false, smokeT: Math.random() * 0.1, warn: 0, cv: v
    };
  }

  /* ---------- the fairness planner ---------- */
  function pathOf(tr) {
    if (tr.correct) return { e: tr.path.edges, o: tr.path.offs };
    var p = predict(tr), e = [], o = [];
    for (var i = 0; i < p.length; i += 2) { e.push(p[i]); o.push(p[i + 1]); }
    return { e: e, o: o };
  }
  function predict(tr) {
    var out = [], k;
    for (k = 0; k < tr.route.length; k++) out.push(tr.route[k], tr.offs[k]);
    var last = LAY.edges[tr.route[tr.route.length - 1]], off = tr.offs[tr.route.length - 1] + last.len, nd = LAY.nodes[last.to];
    while (!nd.leaf) { var kid = nd.kids[nd.state]; out.push(kid.id, off); off += LAY.edges[kid.id].len; nd = kid; }
    return out;
  }
  function occ(p, edge, dX, tr, now) {
    var i = p.e.indexOf(edge); if (i < 0) return null;
    var pos = p.o[i] + dX;
    return [now + (pos - tr.d) / tr.v - XM, now + (pos + tr.L - tr.d) / tr.v + XM];
  }
  function edf(list, now, busy) {
    var per = {}, i, k;
    for (i = 0; i < list.length; i++) {
      var tr = list[i], P = tr.path;
      for (k = 0; k < P.sw.length; k++) {
        var a = P.sw[k];
        if (a.dist > tr.d) (per[a.node.id] || (per[a.node.id] = [])).push({ t: now + (a.dist - tr.d) / tr.v, dir: a.dir, sp: tr.spawnT });
      }
    }
    var jobs = [];
    for (var id in per) {
      var arr = per[id].sort(function (x, y) { return x.t - y.t; }), node = LAY.nodes[id], st = node.state, rel = Math.max(now, node.lastPass + 0.1);
      for (i = 0; i < arr.length; i++) {
        if (arr[i].dir !== st) { jobs.push({ r: Math.max(rel, arr[i].sp + REACT), d: arr[i].t - SAFETY }); st = arr[i].dir; }
        rel = arr[i].t + 0.1;
      }
    }
    var cur = busy;
    while (jobs.length) {
      var best = -1, minR = Infinity;
      for (i = 0; i < jobs.length; i++) {
        if (jobs[i].r <= cur + 1e-9) { if (best < 0 || jobs[i].d < jobs[best].d) best = i; }
        else if (jobs[i].r < minR) minR = jobs[i].r;
      }
      if (best < 0) { cur = minR; continue; }
      if (cur + TAP > jobs[best].d) return false;
      cur += TAP; jobs.splice(best, 1);
    }
    return true;
  }
  /* true when launching this train now makes it pass a crossing just
     behind or ahead of another one: a safe close call (feasible() still
     has the final word) */
  function closeCall(c) {
    var pc = { e: c.path.edges, o: c.path.offs };
    for (var i = 0; i < S.trains.length; i++) {
      var T = S.trains[i]; if (!T.correct) continue;
      var pt = pathOf(T);
      for (var k = 0; k < LAY.crossings.length; k++) {
        var X = LAY.crossings[k];
        for (var sd = 0; sd < 2; sd++) {
          var o1 = occ(pc, sd ? X.b : X.a, sd ? X.db : X.da, c, 0), o2 = occ(pt, sd ? X.a : X.b, sd ? X.da : X.db, T, 0);
          if (!o1 || !o2 || o2[1] < 0) continue;
          var gap = Math.max(o2[0] - o1[1], o1[0] - o2[1]) + 2 * XM;
          if (gap > 0.29 && gap < 0.46) return true;
        }
      }
    }
    return false;
  }
  function feasible(c, now) {
    var pc = { e: c.path.edges, o: c.path.offs }, i, k;
    for (i = 0; i < S.trains.length; i++) {
      var T = S.trains[i], pt = pathOf(T);
      var m = 0; while (m < pc.e.length && m < pt.e.length && pc.e[m] === pt.e[m]) m++;
      var dEnd = pc.o[m - 1] + LAY.edges[pc.e[m - 1]].len, ds = [c.d, dEnd];
      for (k = 0; k < 2; k++) {
        var tc = now + (ds[k] - c.d) / c.v, tt = now + (ds[k] + T.L - T.d) / T.v;
        if (tc - tt < HEADWAY) return false;
      }
      for (k = 0; k < LAY.crossings.length; k++) {
        var X = LAY.crossings[k];
        var o1 = occ(pc, X.a, X.da, c, now), o2 = occ(pt, X.b, X.db, T, now);
        if (o1 && o2 && o1[0] < o2[1] && o2[0] < o1[1]) return false;
        o1 = occ(pc, X.b, X.db, c, now); o2 = occ(pt, X.a, X.da, T, now);
        if (o1 && o2 && o1[0] < o2[1] && o2[0] < o1[1]) return false;
      }
    }
    var list = S.trains.filter(function (t) { return t.correct && !t.arrived; });
    list.push(c);
    return edf(list, now, now) && edf(list, now, now + TAP);
  }

  /* ---------- train movement ---------- */
  var P1 = { x: 0, y: 0 }, P2 = { x: 0, y: 0 };
  function routePos(tr, s, out) {
    if (s < 0) { var e0 = LAY.edges[tr.route[0]]; out.x = e0.X[0]; out.y = e0.Y[0] + s; return out; }
    var k = tr.route.length - 1;
    while (k > 0 && tr.offs[k] > s) k--;
    var e = LAY.edges[tr.route[k]], ls = s - tr.offs[k];
    if (ls > e.len) { out.x = e.X[e.n - 1]; out.y = e.Y[e.n - 1] + (ls - e.len); return out; }
    return edgePos(e, ls, out);
  }

  function flip(g, sw, how) {
    if (!sw) return;
    sw.state ^= 1; sw.pulse = 1; S.flips++;
    S.sweeps.push({ edge: sw.kids[sw.state].id, t: 0 });
    sClunk();
    if (!S.demo) {
      g.buzz(6);
      g.fx.spray(sw.x, sw.y, '#9fe8ff', 6, sw.angs[sw.state], 0.9, 160);
    }
  }

  function arrive(g, tr, st) {
    if (S.phase === 'dead' || S.demo) {
      if (st.col === tr.col) st.glow = 1; else st.bad = 1;
      return;
    }
    S.levelDone++;
    if (st.col === tr.col) {
      S.combo++; S.delivered++; if (S.combo > S.bestCombo) S.bestCombo = S.combo;
      var m = Math.min(5, 1 + Math.floor(S.combo / 5)), pts = (10 + 2 * (S.level - 1)) * (tr.express ? 2 : 1) * m;
      g.addScore(pts);
      st.glow = 1;
      var tx = C(st.x, 40, W - 40);
      g.fx.text(tx, STY - 26, '+' + pts, tr.express ? '#ffe27a' : COLS[tr.col], 16 + Math.min(8, m * 1.5));
      g.fx.burst(st.x, STY + 8, COLS[st.col], 16, 200, 2.6);
      g.fx.ring(st.x, STY + 14, COLS[st.col], 46, 0.4);
      sChime(S.combo, tr.express);
      if (S.combo % 5 === 0 && m > 1) { g.fx.text(W / 2, 150, 'x' + m + ' COMBO', '#ffe27a', 26); g.sfx('combo', m * 2); }
      g.stat('delivered', S.delivered);
    } else {
      st.bad = 1; S.wrong++;
      g.fx.text(C(st.x, 70, W - 70), STY - 28, 'WRONG STATION', '#ff6b8b', 15);
      g.fx.burst(st.x, STY + 8, '#ff4f7b', 14, 180);
      loseLife(g);
      sWrong();
    }
  }

  function loseLife(g) {
    S.lives--; S.combo = 0; S.levelMiss++;
    S.heartPop = S.lives; S.heartT = 0.6;
    g.stat('lives', Math.max(0, S.lives));
    g.fx.shake(9, 0.3); g.fx.flash('#ff2e5b', 0.28); g.buzz([30, 30, 50]);
    if (S.lives <= 0) { S.phase = 'dead'; S.phaseT = 0; S.deadT = 0; S.banner = ''; S.bannerT = 0; }
  }

  function crash(g, A, B, X) {
    [A, B].forEach(function (tr) {
      tr.out = true;
      for (var k = 0; k <= tr.ncar; k++) {
        var s = tr.d - (k === 0 ? LOCO / 2 : LOCO + k * PITCH - CARL / 2);
        routePos(tr, s, P1);
        if (P1.y < TOP) continue;
        var a = Math.random() * 6.283, sp = 90 + Math.random() * 160;
        S.debris.push({ x: P1.x, y: P1.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: Math.random() * 6, va: (Math.random() - 0.5) * 14, w: k ? CARL : LOCO, h: 11, col: COLS[tr.col], life: 1.4 + Math.random() * 0.5 });
      }
    });
    for (var i = 0; i < 14; i++) S.smoke.push({ x: X.x + (Math.random() - 0.5) * 20, y: X.y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, r: 6 + Math.random() * 6, gr: 22, life: 1.4, max: 1.4, dark: true });
    if (!S.demo) {
      S.crashes++;
      g.fx.burst(X.x, X.y, COLS[A.col], 26, 320, 3.4);
      g.fx.burst(X.x, X.y, COLS[B.col], 26, 320, 3.4);
      g.fx.burst(X.x, X.y, '#ffe9b0', 20, 420, 2.4, 0.4);
      g.fx.ring(X.x, X.y, '#ffb36b', 90, 0.5);
      g.fx.hitstop(0.09);
      g.fx.text(X.x, X.y - 30, 'CRASH', '#ff9a3c', 22);
      if (S.phase !== 'dead') { S.levelDone += 2; loseLife(g); }
      g.fx.shake(14, 0.45);
      sCrash();
    }
  }

  function updateTrains(g, dt) {
    var i, j, tr;
    // a train never runs into the back of another one on the same edge
    for (i = 0; i < S.trains.length; i++) {
      tr = S.trains[i]; tr.cv = tr.v;
      if (tr.d < 0) continue;
      var kb = tr.route.length - 1, headEdge = tr.route[kb], headLocal = tr.d - tr.offs[kb];
      for (j = 0; j < S.trains.length; j++) {
        var A = S.trains[j]; if (A === tr || A.v >= tr.v) continue;
        var ka = A.route.indexOf(headEdge); if (ka < 0) continue;
        var tail = A.d - A.L - A.offs[ka];
        if (tail > headLocal && tail - headLocal < 16) tr.cv = Math.min(tr.cv, A.v);
      }
    }
    for (i = S.trains.length - 1; i >= 0; i--) {
      tr = S.trains[i];
      var wasIn = tr.d < 0;
      tr.d += tr.cv * dt;
      if (wasIn && tr.d >= 0) {
        sHorn(tr.express);
        if (tr.express && !S.demo) g.fx.text(W / 2 - 78, TOP - 6, 'EXPRESS', '#ffe27a', 15);
      }
      for (;;) {
        var k = tr.route.length - 1, e = LAY.edges[tr.route[k]], endD = tr.offs[k] + e.len;
        if (tr.arrived || tr.d < endD) break;
        var node = LAY.nodes[e.to];
        if (node.leaf) { tr.arrived = true; arrive(g, tr, node); break; }
        var kid = node.kids[node.state];
        tr.route.push(kid.id); tr.offs.push(endD);
        node.lastPass = g.t; node.passT = 0.3;
        if (tr.correct && tr.path.edges[k + 1] !== kid.id) { tr.correct = false; tr.warn = 1; if (!S.demo) g.sfx('miss'); }
        sClack();
      }
      if (tr.warn > 0 && !tr.correct) tr.warn = Math.max(0.35, tr.warn - dt);
      // smoke from the chimney
      if (tr.d > 4 && !tr.express && !tr.arrived) {
        tr.smokeT -= dt;
        if (tr.smokeT <= 0 && S.smoke.length < 220) {
          tr.smokeT = 0.075;
          routePos(tr, tr.d - 6, P1);
          S.smoke.push({ x: P1.x + (Math.random() - 0.5) * 3, y: P1.y, vx: (Math.random() - 0.5) * 14, vy: -14 - Math.random() * 12, r: 2.5, gr: 12 + Math.random() * 6, life: 0.85, max: 0.85 });
        }
      }
      if (tr.arrived) {
        var lk = tr.route.length - 1;
        if (tr.d - tr.L > tr.offs[lk] + LAY.edges[tr.route[lk]].len + 6) S.trains.splice(i, 1);
      }
    }
  }

  function checkCrossings(g) {
    for (var c = 0; c < LAY.crossings.length; c++) {
      var X = LAY.crossings[c], A = null, B = null;
      for (var i = 0; i < S.trains.length; i++) {
        var tr = S.trains[i];
        if (tr.out) continue;
        var k = tr.route.indexOf(X.a);
        if (k >= 0) { var pos = tr.offs[k] + X.da; if (tr.d + 10 >= pos && tr.d - tr.L - 8 <= pos) A = tr; }
        k = tr.route.indexOf(X.b);
        if (k >= 0) { pos = tr.offs[k] + X.db; if (tr.d + 10 >= pos && tr.d - tr.L - 8 <= pos) B = tr; }
      }
      if (A && B && A !== B) {
        crash(g, A, B, X);
        S.trains = S.trains.filter(function (t) { return !t.out; });
      }
    }
  }

  /* slow motion when two trains are about to meet at a crossing */
  function nearMisses(g, rawDt) {
    if (S.slowCd > 0) S.slowCd -= rawDt;
    var preds = S.trains.map(function (tr) { return tr.out ? null : pathOf(tr); });
    for (var c = 0; c < LAY.crossings.length; c++) {
      var X = LAY.crossings[c], via = [[], []];
      X.heat = Math.max(0, X.heat - rawDt * 2);
      for (var i = 0; i < S.trains.length; i++) {
        var tr = S.trains[i]; if (!preds[i]) continue;
        var o = occ(preds[i], X.a, X.da, tr, 0); if (o) via[0].push([tr, o[0] + XM, o[1] - XM]);
        o = occ(preds[i], X.b, X.db, tr, 0); if (o) via[1].push([tr, o[0] + XM, o[1] - XM]);
      }
      for (i = 0; i < via[0].length; i++) {
        if (via[0][i][1] < 1.2 && via[0][i][2] > 0) X.heat = Math.max(X.heat, C(1 - via[0][i][1] / 1.2, 0, 1));
        for (var j = 0; j < via[1].length; j++) {
          var a = via[0][i], b = via[1][j];
          if (b[1] < 1.2 && b[2] > 0) X.heat = Math.max(X.heat, C(1 - b[1] / 1.2, 0, 1));
          if (a[2] < 0 || b[2] < 0 || Math.min(a[1], b[1]) > 0.75) continue;
          var gap = Math.max(b[1] - a[2], a[1] - b[2]);
          var key = a[0].id + '_' + b[0].id;
          if (gap < NEAR && !S.flagged[key]) {
            S.flagged[key] = true;
            if (S.slowCd <= 0 && !S.demo) { S.slowT = 0.75; S.slowCd = 2.2; S.slowX = X; sNear(); }
            S.near.push({ a: a[0], b: b[0], x: X.x, y: X.y, saved: gap < 0, until: g.t + Math.max(a[2], b[2]) + 0.05 });
          }
        }
      }
    }
    for (i = S.near.length - 1; i >= 0; i--) {
      var n = S.near[i];
      if (g.t < n.until) continue;
      S.near.splice(i, 1);
      if (n.a.out || n.b.out || !n.a.correct || !n.b.correct || S.demo || S.phase === 'dead') continue;
      var pts = (n.saved ? 15 : 5) * Math.min(5, 1 + Math.floor(S.combo / 5));
      S.closeCalls++; g.addScore(pts);
      g.fx.text(n.x, n.y - 26, (n.saved ? 'SAVED +' : 'CLOSE CALL +') + pts, n.saved ? '#3ddc97' : '#7df9ff', 15);
      if (n.saved) TA.sfx('power');
      g.fx.ring(n.x, n.y, '#7df9ff', 40, 0.35);
    }
  }

  function updateCosmetics(dt) {
    var i;
    for (i = S.smoke.length - 1; i >= 0; i--) {
      var p = S.smoke[i]; p.life -= dt;
      if (p.life <= 0) { S.smoke.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-1.5 * dt); p.r += p.gr * dt * (p.life / p.max);
    }
    for (i = S.debris.length - 1; i >= 0; i--) {
      var d = S.debris[i]; d.life -= dt;
      if (d.life <= 0) { S.debris.splice(i, 1); continue; }
      var k = Math.exp(-2.4 * dt); d.vx *= k; d.vy *= k; d.va *= k;
      d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt;
    }
    for (i = S.sweeps.length - 1; i >= 0; i--) { S.sweeps[i].t += dt; if (S.sweeps[i].t > 0.45) S.sweeps.splice(i, 1); }
    if (LAY) {
      LAY.leaves.forEach(function (st) { st.glow = Math.max(0, st.glow - dt * 1.6); st.bad = Math.max(0, st.bad - dt * 1.3); });
      LAY.switches.forEach(function (s) {
        s.pulse = Math.max(0, s.pulse - dt * 4); s.passT = Math.max(0, s.passT - dt);
        var tgt = s.angs[s.state], da = Math.atan2(Math.sin(tgt - s.ang), Math.cos(tgt - s.ang));
        s.ang += da * (1 - Math.exp(-22 * dt));
      });
    }
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.heartT > 0) S.heartT -= dt;
  }

  /* ---------- main update ---------- */
  function update(g, dt, rawDt) {
    rawDt = rawDt == null ? dt : rawDt;
    S.phaseT += dt;
    // time scale: slow motion for near misses and the final crash
    if (S.slowT > 0) S.slowT -= rawDt;
    var target = S.phase === 'dead' ? 0.35 : (S.slowT > 0 ? 0.3 : 1);
    g.timeScale += (target - g.timeScale) * (1 - Math.exp(-(target < g.timeScale ? 20 : 4) * rawDt));
    if (Math.abs(g.timeScale - target) < 0.01) g.timeScale = target;

    if (S.phase === 'intro' && S.phaseT > 1.3) { S.phase = 'run'; S.phaseT = 0; S.nextAt = g.t; }
    if (S.phase === 'run' && S.spawned < S.cfg.quota) {
      // on crossing levels some trains may leave a little early when that makes a safe close call
      if (S.drama == null) S.drama = !!LAY.crossings.length && !S.demo && S.spawned > 0;
      if (g.t >= S.nextAt - (S.drama ? 0.9 : 0)) {
        var cand = makeTrain(g, S.seq[S.spawned]);
        var early = g.t < S.nextAt;
        if ((!early || closeCall(cand)) && feasible(cand, g.t)) {
          if (early) S.dramaHits = (S.dramaHits || 0) + 1;
          S.trains.push(cand); S.spawned++; S.drama = null;
          S.nextAt = g.t + (S.demo ? 1.9 : gapFor(S.level, S.spawned));
        }
      }
    }
    if (S.demo) autopilot(g);
    updateTrains(g, dt);
    checkCrossings(g);
    nearMisses(g, rawDt);
    updateCosmetics(dt);

    if (S.phase === 'run' && S.spawned >= S.cfg.quota && !S.trains.length) {
      S.phase = 'clear'; S.phaseT = 0;
      if (!S.demo) {
        var flawless = S.levelMiss === 0, bonus = 25 * S.level + (flawless ? 50 * S.level : 0);
        g.addScore(bonus);
        S.banner = flawless ? 'PERFECT LEVEL' : 'LEVEL CLEAR'; S.sub = '+' + bonus + (flawless && S.lives < 3 ? '   +1 life' : ''); S.bannerT = 1.9;
        if (flawless && S.lives < 3) { S.lives++; g.stat('lives', S.lives); }
        g.sfx('win');
      }
    }
    if (S.phase === 'clear' && S.phaseT > 1.9) {
      buildLevel(g, S.demo ? S.level : S.level + 1, S.demo ? TA.rng((Math.random() * 1e9) >>> 0) : g.rng);
      startIntro(g);
    }
    if (S.phase === 'dead') {
      S.deadT += rawDt;
      if (S.deadT > 1.3) {
        g.timeScale = 1;
        g.over({
          title: 'Out of lives',
          message: 'You reached level ' + S.level + '.',
          stats: [['Level', S.level], ['Delivered', S.delivered], ['Best combo', S.bestCombo]],
          delay: 300
        });
      }
    }
  }

  /* the start screen runs a little demo on its own */
  function autopilot(g) {
    LAY.switches.forEach(function (sw) {
      var best = null, bt = Infinity;
      S.trains.forEach(function (tr) {
        if (!tr.correct || tr.arrived) return;
        tr.path.sw.forEach(function (a) { if (a.node === sw && a.dist > tr.d) { var t = (a.dist - tr.d) / tr.v; if (t < bt) { bt = t; best = a; } } });
      });
      if (best && best.dir !== sw.state && bt < 1.0 && g.t - sw.lastPass > 0.15) flip(g, sw);
    });
  }

  /* ---------- drawing ---------- */
  function buildBg() {
    var c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    var x = c.getContext('2d'); x.scale(2, 2);
    var gr = x.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, H * 0.8);
    gr.addColorStop(0, '#0d1536'); gr.addColorStop(1, '#04060e');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(90,120,255,0.055)'; x.lineWidth = 1;
    for (var i = 0; i <= W; i += 32) { x.beginPath(); x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, H); x.stroke(); }
    for (i = 0; i <= H; i += 32) { x.beginPath(); x.moveTo(0, i + 0.5); x.lineTo(W, i + 0.5); x.stroke(); }
    // scattered dots like distant lights
    var r = TA.rng(77);
    for (i = 0; i < 70; i++) { x.fillStyle = 'rgba(150,170,255,' + (0.05 + r() * 0.12) + ')'; x.beginPath(); x.arc(r() * W, r() * H, 0.6 + r() * 1.1, 0, 6.283); x.fill(); }
    return c;
  }
  function strokeRail(ctx, xs, ys, i0, i1, stride) {
    stride = stride || 1;
    ctx.beginPath(); ctx.moveTo(xs[i0], ys[i0]);
    for (var i = i0 + stride; i < i1; i += stride) ctx.lineTo(xs[i], ys[i]);
    ctx.lineTo(xs[i1], ys[i1]);
    ctx.stroke();
  }
  function buildTrackLayer() {
    var c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    var x = c.getContext('2d'); x.scale(2, 2);
    x.lineCap = 'round'; x.lineJoin = 'round';
    LAY.list.forEach(function (e) {
      x.strokeStyle = 'rgba(22,30,66,0.95)'; x.lineWidth = 16;
      strokeRail(x, e.X, e.Y, 0, e.n - 1);
    });
    x.lineCap = 'butt';
    x.strokeStyle = '#28325f'; x.lineWidth = 3;
    x.beginPath();
    LAY.list.forEach(function (e) {
      for (var s = 5; s < e.len - 2; s += 9) {
        var i = Math.round(s / e.step), dx = e.LX[i] - e.RX[i], dy = e.LY[i] - e.RY[i];
        x.moveTo(e.X[i] + dx * 0.95, e.Y[i] + dy * 0.95); x.lineTo(e.X[i] - dx * 0.95, e.Y[i] - dy * 0.95);
      }
    });
    x.stroke();
    x.strokeStyle = 'rgba(105,120,185,0.5)'; x.lineWidth = 1.5;
    LAY.list.forEach(function (e) {
      var i0 = e.fromSwitch ? Math.round(14 / e.step) : 0;
      strokeRail(x, e.LX, e.LY, i0, e.n - 1); strokeRail(x, e.RX, e.RY, i0, e.n - 1);
    });
    return c;
  }

  function litEdges() {
    var lit = {}, nd = LAY.root;
    lit[nd.id] = true;
    while (!nd.leaf) { nd = nd.kids[nd.state]; lit[nd.id] = true; }
    return lit;
  }

  function drawTracks(g, ctx) {
    if (!LAY.layer) LAY.layer = buildTrackLayer();
    var reveal = 1, fade = 1;
    if (S.phase === 'intro') reveal = TA.ease(S.phaseT / 1.0);
    if (S.phase === 'clear') fade = 1 - C((S.phaseT - 1.3) / 0.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    if (reveal < 1) { ctx.beginPath(); ctx.rect(0, 0, W, TOP - 40 + (H - TOP + 60) * reveal); ctx.clip(); }
    ctx.drawImage(LAY.layer, 0, 0, W, H);
    // active rails: the lit route from the tunnel is brightest
    var lit = litEdges();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    LAY.switches.forEach(function (s) {
      var kid = s.kids[s.state], e = LAY.edges[kid.id];
      drawActive(ctx, e, lit[kid.id]);
    });
    drawActive(ctx, LAY.rootEdge, true);
    // flip sweeps
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.sweeps.length; i++) {
      var sw = S.sweeps[i], e = LAY.edges[sw.edge], k = sw.t / 0.45, s = e.len * TA.ease(k);
      edgePos(e, s, P1);
      glow(ctx, P1.x, P1.y, 18, '#9fe8ff', (1 - k) * 0.9);
      ctx.strokeStyle = 'rgba(190,240,255,' + (0.6 * (1 - k)) + ')'; ctx.lineWidth = 3;
      var i0 = Math.max(0, Math.round((s - 40) / e.step)), i1 = Math.min(e.n - 1, Math.round(s / e.step));
      if (i1 > i0) strokeRail(ctx, e.X, e.Y, i0, i1);
    }
    ctx.globalCompositeOperation = 'source-over';
    // crossing plates, glowing when trains approach
    LAY.crossings.forEach(function (X) {
      var p = 0.5 + 0.5 * Math.sin(g.t * 18), h = X.heat;
      if (h > 0.02) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, X.x, X.y, 24 + 12 * h, '#ff9a3c', h * (0.55 + 0.4 * p));
        ctx.restore();
      }
      ctx.save(); ctx.translate(X.x, X.y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(14,18,44,0.9)'; ctx.strokeStyle = h > 0.02 ? 'rgba(255,190,110,' + (0.6 + 0.4 * h * p) + ')' : 'rgba(255,154,60,0.75)'; ctx.lineWidth = 2;
      TA.rrect(ctx, -8, -8, 16, 16, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = h > 0.02 ? '#ffd2a0' : 'rgba(255,154,60,0.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.moveTo(0, -4); ctx.lineTo(0, 4); ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }
  function drawActive(ctx, e, onRoute) {
    ctx.strokeStyle = onRoute ? 'rgba(125,200,255,0.16)' : 'rgba(125,200,255,0.06)'; ctx.lineWidth = 9;
    strokeRail(ctx, e.X, e.Y, 0, e.n - 1, 3);
    ctx.strokeStyle = onRoute ? '#d9e8ff' : 'rgba(190,205,255,0.75)'; ctx.lineWidth = onRoute ? 1.9 : 1.6;
    strokeRail(ctx, e.LX, e.LY, 0, e.n - 1, 2); strokeRail(ctx, e.RX, e.RY, 0, e.n - 1, 2);
  }

  function drawSwitches(g, ctx) {
    var show = S.phase !== 'intro' || S.phaseT > 0.6;
    if (!show) return;
    var pop = S.phase === 'intro' ? TA.ease((S.phaseT - 0.6) * 3) : 1;
    var fade = S.phase === 'clear' ? 1 - C((S.phaseT - 1.3) / 0.5, 0, 1) : 1;
    var labels = S.kbd || (TA.current && TA.current.ptr && TA.current.ptr.type === 'mouse');
    for (var i = 0; i < LAY.switches.length; i++) {
      var s = LAY.switches[i], sc = pop * (1 + s.pulse * 0.22), sel = S.kbd && S.sel === i;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(s.x, s.y); ctx.scale(sc, sc);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 0, 0, 34, sel ? '#ffd166' : '#5fd8ff', 0.35 + s.pulse * 0.5);
      ctx.restore();
      ctx.fillStyle = 'rgba(8,12,32,0.92)';
      ctx.beginPath(); ctx.arc(0, 0, 19, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = sel ? '#ffd166' : (s.pulse > 0 ? '#ffffff' : '#7df9ff'); ctx.lineWidth = 2.5;
      ctx.stroke();
      if (sel) { ctx.setLineDash([5, 4]); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 26, g.t * 2, g.t * 2 + 6.283); ctx.stroke(); ctx.setLineDash([]); }
      // arrow
      ctx.rotate(s.ang);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(2, -9); ctx.lineTo(2, -3.5); ctx.lineTo(-11, -3.5); ctx.lineTo(-11, 3.5); ctx.lineTo(2, 3.5); ctx.lineTo(2, 9);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      if (labels) {
        ctx.globalAlpha = 0.85 * fade;
        ctx.fillStyle = 'rgba(8,12,32,0.9)'; ctx.beginPath(); ctx.arc(s.x - 20, s.y - 17, 8, 0, 6.283); ctx.fill();
        TA.text(ctx, String(s.num), s.x - 20, s.y - 16.5, 10.5, sel ? '#ffd166' : '#9fb0e8');
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawTrain(g, ctx, tr) {
    var col = COLS[tr.col], body = tr.express ? '#f4f7ff' : col, i;
    var parts = [];
    for (var k = tr.ncar; k >= 0; k--) {
      var len = k === 0 ? (tr.express ? 24 : LOCO) : CARL;
      var cs = k === 0 ? tr.d - len / 2 : tr.d - (tr.express ? 24 : LOCO) - k * PITCH + CARL / 2;
      if (cs + len / 2 < -2) continue;
      routePos(tr, cs + len / 2 - 1, P1); routePos(tr, cs - len / 2 + 1, P2);
      parts.push({ k: k, x: (P1.x + P2.x) / 2, y: (P1.y + P2.y) / 2, a: Math.atan2(P1.y - P2.y, P1.x - P2.x), len: len });
    }
    if (!parts.length) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < parts.length; i++) glow(ctx, parts[i].x, parts[i].y, parts[i].k ? 18 : 22, col, tr.express ? 0.5 : 0.38);
    var lo = parts[parts.length - 1];
    if (lo.k === 0) glow(ctx, lo.x + Math.cos(lo.a) * 20, lo.y + Math.sin(lo.a) * 20, 16, '#fff6d8', 0.35);
    ctx.restore();
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      var hl = p.len / 2;
      if (p.k === 0) {
        // locomotive
        ctx.fillStyle = body;
        ctx.beginPath();
        if (tr.express) { ctx.moveTo(hl + 3, 0); ctx.quadraticCurveTo(hl - 2, -6.5, hl - 8, -6.5); ctx.lineTo(-hl + 2, -6.5); ctx.quadraticCurveTo(-hl, -6.5, -hl, -4); ctx.lineTo(-hl, 4); ctx.quadraticCurveTo(-hl, 6.5, -hl + 2, 6.5); ctx.lineTo(hl - 8, 6.5); ctx.quadraticCurveTo(hl - 2, 6.5, hl + 3, 0); }
        else TA.rrect(ctx, -hl, -7, p.len, 14, 4);
        ctx.fill();
        if (tr.express) { ctx.fillStyle = col; ctx.fillRect(-hl, -2, p.len - 4, 4); ctx.fillStyle = '#ffd166'; ctx.fillRect(-hl, -6.5, p.len - 9, 1.6); ctx.fillRect(-hl, 4.9, p.len - 9, 1.6); }
        else {
          ctx.fillStyle = mix(col, 0.55); TA.rrect(ctx, -hl + 1.5, -5.5, 9, 11, 2); ctx.fill();   // cab
          ctx.fillStyle = 'rgba(10,14,34,0.85)'; ctx.beginPath(); ctx.arc(hl - 6, 0, 2.6, 0, 6.283); ctx.fill(); // chimney
        }
        ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(hl - 0.5, 0, 1.9, 0, 6.283); ctx.fill(); // headlamp
      } else {
        ctx.fillStyle = tr.express ? '#dfe6ff' : mix(col, 0.35);
        TA.rrect(ctx, -hl, -6.5, p.len, 13, 3.5); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = tr.express ? col : 'rgba(255,248,220,0.75)';
        ctx.fillRect(-hl + 3, -2.2, 4, 4.4); ctx.fillRect(-1.5, -2.2, 4, 4.4);
      }
      ctx.restore();
    }
    // colour symbol on the loco roof (helps colour blind players)
    if (lo.k === 0) {
      var sx = lo.x - Math.cos(lo.a) * 1, sy = lo.y - Math.sin(lo.a) * 1;
      ctx.fillStyle = tr.express ? col : 'rgba(10,14,34,0.8)';
      shapePath(ctx, SHAPES[tr.col], sx, sy, 3); ctx.fill();
      if (!tr.correct) {
        var pulse = 0.75 + 0.25 * Math.sin(g.t * 16);
        ctx.fillStyle = 'rgba(255,60,90,' + pulse + ')';
        ctx.beginPath(); ctx.arc(lo.x, lo.y - 18, 8, 0, 6.283); ctx.fill();
        TA.text(ctx, '!', lo.x, lo.y - 17.5, 12, '#ffffff');
      }
    }
  }

  function drawTunnel(g, ctx, front) {
    var tx = W / 2, ty = TOP, next = null;
    for (var i = 0; i < S.trains.length; i++) { var t = S.trains[i]; if (t.d < 0 && (!next || t.d > next.d)) next = t; }
    if (!front) {
      // dark mouth with the colour of the coming train glowing inside
      ctx.fillStyle = '#020309';
      ctx.beginPath(); ctx.moveTo(tx - 18, ty); ctx.lineTo(tx - 18, ty - 18); ctx.arc(tx, ty - 18, 18, Math.PI, 0); ctx.lineTo(tx + 18, ty); ctx.closePath(); ctx.fill();
      if (next) {
        var k = C(1 + next.d / (next.v * ANNOUNCE), 0, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, tx, ty - 8, 26, COLS[next.col], 0.25 + 0.6 * k);
        ctx.restore();
      }
      return;
    }
    // portal frame drawn over the trains
    ctx.save();
    ctx.fillStyle = '#0b1130';
    ctx.beginPath();
    ctx.moveTo(tx - 36, ty + 2); ctx.lineTo(tx - 36, ty - 20); ctx.arc(tx, ty - 20, 36, Math.PI, 0); ctx.lineTo(tx + 36, ty + 2);
    ctx.lineTo(tx + 18, ty + 2); ctx.lineTo(tx + 18, ty - 18); ctx.arc(tx, ty - 18, 18, 0, Math.PI, true); ctx.lineTo(tx - 18, ty + 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx - 36, ty + 2); ctx.lineTo(tx - 36, ty - 20); ctx.arc(tx, ty - 20, 36, Math.PI, 0); ctx.lineTo(tx + 36, ty + 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(125,249,255,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tx - 18, ty + 2); ctx.lineTo(tx - 18, ty - 18); ctx.arc(tx, ty - 18, 18, Math.PI, 0); ctx.lineTo(tx + 18, ty + 2); ctx.stroke();
    // stones
    ctx.strokeStyle = 'rgba(125,160,255,0.16)'; ctx.lineWidth = 1;
    for (var a = 0; a < 7; a++) { var an = Math.PI + (a + 0.5) / 7 * Math.PI; ctx.beginPath(); ctx.moveTo(tx + Math.cos(an) * 19, ty - 18 + Math.sin(an) * 19); ctx.lineTo(tx + Math.cos(an) * 35, ty - 20 + Math.sin(an) * 35); ctx.stroke(); }
    ctx.restore();
    // signal lamp beside the portal
    var lx = tx + 52, ly = ty - 30;
    ctx.strokeStyle = '#2a3566'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, ly + 8); ctx.lineTo(lx, ty + 4); ctx.stroke();
    ctx.fillStyle = '#0b1130'; TA.rrect(ctx, lx - 9, ly - 9, 18, 18, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (next) {
      var blink = next.d > -next.v * 0.4 ? (Math.sin(g.t * 26) > 0 ? 1 : 0.45) : 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, lx, ly, 20, COLS[next.col], 0.8 * blink); ctx.restore();
      ctx.fillStyle = COLS[next.col]; ctx.globalAlpha = blink; ctx.beginPath(); ctx.arc(lx, ly, 5.5, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      if (next.express) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly, 8, 0, 6.283); ctx.stroke(); }
      TA.text(ctx, next.express ? 'EXPRESS' : 'NEXT', lx + 30, ly + 1, 9.5, next.express ? '#ffe27a' : '#8f9bd0');
    } else { ctx.fillStyle = '#1b2244'; ctx.beginPath(); ctx.arc(lx, ly, 5.5, 0, 6.283); ctx.fill(); }
  }

  function drawStations(g, ctx) {
    var pop = S.phase === 'intro' ? TA.ease((S.phaseT - 0.5) * 2.5) : 1;
    var fade = S.phase === 'clear' ? 1 - C((S.phaseT - 1.3) / 0.5, 0, 1) : 1;
    if (pop <= 0) return;
    var w = LAY.stW;
    LAY.leaves.forEach(function (st) {
      var col = COLS[st.col], gl = st.glow, bad = st.bad, sh = bad > 0 ? Math.sin(g.t * 70) * 3 * bad : 0;
      var x = st.x + sh, y = STY;
      ctx.save(); ctx.globalAlpha = fade;
      ctx.translate(x, y + 20); ctx.scale(pop, pop); ctx.translate(-x, -(y + 20));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y + 18, 40 + gl * 30, bad > 0 ? '#ff3355' : col, 0.25 + gl * 0.7 + bad * 0.6);
      ctx.restore();
      ctx.fillStyle = '#0a0f28'; TA.rrect(ctx, x - w / 2, y + 2, w, 40, 7); ctx.fill();
      ctx.fillStyle = rgba(bad > 0 ? '#ff3355' : col, 0.12 + gl * 0.55 + bad * 0.4); ctx.fill();
      ctx.strokeStyle = bad > 0 ? '#ff6b8b' : col; ctx.lineWidth = 2.2; ctx.stroke();
      // canopy
      ctx.fillStyle = gl > 0.05 ? '#ffffff' : col;
      ctx.globalAlpha = fade * (0.85 + gl * 0.15);
      TA.rrect(ctx, x - w / 2 - 3, y - 3, w + 6, 8, 4); ctx.fill();
      ctx.globalAlpha = fade;
      // symbol
      ctx.fillStyle = gl > 0.3 ? '#ffffff' : col;
      shapePath(ctx, SHAPES[st.col], x, y + 23, 7.5); ctx.fill();
      ctx.restore();
    });
  }

  var waitClock = 0;
  function draw(g, ctx) {
    if (!S || !LAY) return;
    /* while the run waits for the first touch, the track still builds in,
       but no train leaves the tunnel (the intro stops short of its end) */
    if (g.state() === 'play' && g.begun === false && S.phase === 'intro' && !S.demo) {
      var nowW = performance.now(), wdt = waitClock ? Math.min(0.05, (nowW - waitClock) / 1000) : 0;
      waitClock = nowW;
      S.phaseT = Math.min(1.0, S.phaseT + wdt);
      updateCosmetics(wdt);
    } else waitClock = 0;
    if (!BG) BG = buildBg();
    ctx.drawImage(BG, 0, 0, W, H);
    drawTracks(g, ctx);
    drawTunnel(g, ctx, false);
    drawSwitches(g, ctx);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, TOP - 34, W, STY + 2 - (TOP - 34)); ctx.clip();
    for (var i = 0; i < S.trains.length; i++) drawTrain(g, ctx, S.trains[i]);
    ctx.restore();
    // smoke
    for (i = 0; i < S.smoke.length; i++) {
      var p = S.smoke[i], a = p.life / p.max;
      ctx.globalAlpha = (p.dark ? 0.45 : 0.2) * a;
      ctx.fillStyle = p.dark ? '#3a3f58' : '#c6d0f2';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawTunnel(g, ctx, true);
    drawStations(g, ctx);
    for (i = 0; i < S.debris.length; i++) {
      var d = S.debris[i];
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.globalAlpha = C(d.life / 0.6, 0, 1);
      ctx.fillStyle = mix(d.col, 0.3); TA.rrect(ctx, -d.w / 2, -d.h / 2, d.w, d.h, 3); ctx.fill();
      ctx.strokeStyle = d.col; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    }
    // slow motion vignette and a danger ring on the crossing
    if (g.timeScale < 0.95 && S.phase !== 'dead') {
      var va = (1 - g.timeScale) * 0.6;
      if (S.slowX) {
        var X = S.slowX, rr = 18 + 10 * (0.5 + 0.5 * Math.sin(g.t * 30));
        ctx.strokeStyle = 'rgba(255,120,80,' + (1 - g.timeScale) + ')'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(X.x, X.y, rr, 0, 6.283); ctx.stroke();
      }
      ctx.save();
      var gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,40,90,' + va + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function heart(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + 6 * s); ctx.bezierCurveTo(x - 10 * s, y - 2 * s, x - 5 * s, y - 10 * s, x, y - 4 * s); ctx.bezierCurveTo(x + 5 * s, y - 10 * s, x + 10 * s, y - 2 * s, x, y + 6 * s); ctx.fill();
  }

  function drawTop(g, ctx) {
    if (!S || S.demo) return;
    // lives
    for (var i = 0; i < 3; i++) {
      var on = i < S.lives, x = 18 + i * 22, y = 20, s = 1;
      if (i === S.heartPop && S.heartT > 0) s = 1 + S.heartT * 0.8;
      ctx.fillStyle = on ? '#ff4f7b' : 'rgba(255,255,255,0.14)';
      if (on && S.lives === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(g.t * 5));
      heart(ctx, x, y, s);
      ctx.globalAlpha = 1;
    }
    // level and progress
    TA.text(ctx, 'LEVEL ' + S.level, 92, 14, 11, '#c9d6ff', 'left');
    var q = S.cfg.quota, done = S.levelDone;
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, 92, 23, 70, 5, 2.5); ctx.fill();
    ctx.fillStyle = '#7df9ff'; TA.rrect(ctx, 92, 23, Math.max(5, 70 * C(done / q, 0, 1)), 5, 2.5); ctx.fill();
    // combo
    if (S.combo >= 2) {
      var m = Math.min(5, 1 + Math.floor(S.combo / 5));
      TA.text(ctx, S.combo + ' in a row', W - 14, 14, 12, m > 1 ? '#ffe27a' : '#c9d6ff', 'right');
      if (m > 1) TA.text(ctx, 'x' + m, W - 14, 31, 15, '#ffe27a', 'right');
    }
    // banner
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.35, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.5) * 0.6;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(4,6,16,0.55)'; TA.rrect(ctx, 40, H * 0.4 - 34, W - 80, 74, 14); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      TA.text(ctx, S.banner, W / 2, H * 0.4 - 8, Math.round(30 * sc), S.banner === 'PERFECT LEVEL' ? '#ffe27a' : '#ffffff');
      if (S.sub) TA.text(ctx, S.sub, W / 2, H * 0.4 + 22, 13, '#9fe8ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    // first level coaching
    if (S.level === 1 && S.phase === 'run' && S.flips === 0 && S.trains.length && LAY.switches.length) {
      var sw = LAY.switches[0], pul = 0.5 + 0.5 * Math.sin(g.t * 6);
      ctx.strokeStyle = 'rgba(255,226,122,' + (0.4 + 0.5 * pul) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, 28 + pul * 6, 0, 6.283); ctx.stroke();
      ctx.fillStyle = 'rgba(6,9,24,0.85)'; TA.rrect(ctx, sw.x - 42, sw.y + 36, 84, 21, 10); ctx.fill();
      TA.text(ctx, 'Tap to flip', sw.x, sw.y + 46.5, 13, '#ffe27a');
    }
    if (S.level === 1 && S.phase === 'run' && S.delivered + S.wrong < 2 && S.trains.length) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = 'rgba(6,9,24,0.85)'; TA.rrect(ctx, W / 2 - 138, STY - 66, 276, 24, 12); ctx.fill();
      TA.text(ctx, 'Send each train to the station of its colour', W / 2, STY - 53.5, 12, '#c9d6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'dead') {
      var k = C(S.deadT / 1.1, 0, 1);
      ctx.fillStyle = 'rgba(4,5,12,' + (0.5 * k) + ')'; ctx.fillRect(0, 0, W, H);
    }
  }

  /* ---------- input ---------- */
  function switchAt(x, y) {
    var best = null, bd = HIT_R;
    for (var i = 0; i < LAY.switches.length; i++) {
      var s = LAY.switches[i], d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function canAct() { return S && !S.demo && (S.phase === 'run' || (S.phase === 'intro' && S.phaseT > 0.6)); }

  if (/[?&]debug\b/.test(location.search)) window.__rail = function () {
    return { S: S, LAY: LAY, K: { REACT: REACT, TAP: TAP, SAFETY: SAFETY, HIT_R: HIT_R },
      jump: function (L) { buildLevel(TA.current, L, TA.current.rng); startIntro(TA.current); } };
  };

  TA.run({
    slug: 'rail-switch', width: W, height: H, maxScale: 1.25,
    coachAt: 0.15,
    /* the trains wait for the player's first touch, click or key; the controls
       tip rides in the same pill and leaves with it */
    coachIn: 'pill',
    waitForInput: true,
    get waitText() { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'Touch to start the trains' : 'Click or press Space to start the trains'; },
    modes: [
      { id: 'endless', label: 'Endless', hint: 'New track every level, faster trains, no end. How far can you go?' },
      { id: 'daily', label: "Today's run", hint: 'Same tracks and trains for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g, false); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (g.state() === 'ready') {
        if (!S.demo) newRun(g, true);
        g.t += dt;
        update(g, dt, dt);
      } else updateCosmetics(dt);
    },
    onPause: function () {},
    down: function (g, p) {
      if (!canAct()) return;
      var sw = switchAt(p.x, p.y);
      if (sw) { flip(g, sw); S.sel = LAY.switches.indexOf(sw); }
    },
    key: function (g, k, e) {
      if (!canAct()) return;
      var n = LAY.switches.length, m = /^(Digit|Numpad)([1-9])$/.exec(k);
      if (m) { var idx = +m[2] - 1; if (idx < n) { S.sel = idx; S.kbd = true; flip(g, LAY.switches[idx]); } return; }
      var back = e && e.shiftKey;
      if (k === 'Tab' || k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowUp') {
        if (e && e.preventDefault) e.preventDefault();
        var dir = (k === 'ArrowLeft' || k === 'ArrowUp' || (k === 'Tab' && back)) ? -1 : 1;
        if (S.kbd) S.sel = (S.sel + dir + n) % n;
        S.kbd = true; g.sfx('tick');
        return;
      }
      if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') { S.kbd = true; flip(g, LAY.switches[S.sel]); }
    }
  });
})();
