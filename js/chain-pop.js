/* Chain Pop — one tap, one huge chain reaction. Glowing orbs drift around
   the screen; your tap sets off a blast, every orb it touches pops and
   blasts too, and each pop plays the next note of a rising scale.
   Every level is checked before you see it: the game simulates many taps
   from the real starting state at several moments in time and only keeps
   layouts where the best tap beats the target with room to spare.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TOP = 66, DT = 1 / 60;
  var TAP_R = 64, READY_AT = 0.5;
  var COL = { a: '#7df9ff', b: '#5ab8ff', c: '#b39bff', big: '#ff4fa3', splitter: '#3ddc97', mini: '#a6ffd6', shield: '#cdeaff', gold: '#ffd166', tap: '#ffffff' };
  var NORMALS = [COL.a, COL.b, COL.c];
  var SPEC = { normal: 57, big: 98, shield: 62, gold: 57, splitter: 44, mini: 41 };
  var ORB_R = { normal: 8, big: 13, shield: 10, gold: 8.5, splitter: 10, mini: 5 };
  var MOMENTUM = 0.008, MOMENTUM_MAX = 0.4;
  var MINI_DECAY = Math.exp(-1.3 * DT);
  /* moments (seconds after a level appears) at which every level is checked */
  var OFFSETS = [0.5, 1.3, 2.2, 3.1, 4.0, 5.0, 6.0, 7.2, 8.5, 10];
  var TIPS = {
    normal: 'Tap once. Every orb the blast touches pops and blasts too.',
    gold: 'Gold orbs are worth 5 times the points.',
    big: 'Big pink orbs make a much bigger blast.',
    splitter: 'Green splitters burst into 3 fast little orbs.',
    shield: 'Shielded orbs need two different blasts to pop.',
    two: 'Two taps this level. Use them well.'
  };
  var MILESTONES = { 10: 'Nice chain!', 20: 'Great chain!', 30: 'Huge chain!', 40: 'Massive!', 50: 'Unreal!', 60: 'Legendary!' };

  /* ---------- glow sprites, cached per colour ---------- */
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
  var bgCanvas = null;
  function background() {
    if (bgCanvas) return bgCanvas;
    bgCanvas = document.createElement('canvas'); bgCanvas.width = W; bgCanvas.height = H;
    var x = bgCanvas.getContext('2d');
    x.fillStyle = '#05060f'; x.fillRect(0, 0, W, H);
    var gr = x.createRadialGradient(W / 2, H * 0.55, 20, W / 2, H * 0.55, H * 0.75);
    gr.addColorStop(0, 'rgba(40,52,140,0.38)'); gr.addColorStop(0.55, 'rgba(22,18,70,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var r = TA.rng(77);
    for (var i = 0; i < 90; i++) {
      x.globalAlpha = 0.15 + r() * 0.45; x.fillStyle = r() < 0.2 ? '#ffd9f0' : '#bcd2ff';
      x.beginPath(); x.arc(r() * W, TOP + r() * (H - TOP), r() * 1.2 + 0.3, 0, 6.283); x.fill();
    }
    x.globalAlpha = 1;
    x.strokeStyle = 'rgba(90,120,255,0.06)'; x.lineWidth = 1;
    for (var gx = 0; gx <= W; gx += 50) { x.beginPath(); x.moveTo(gx, TOP); x.lineTo(gx, H); x.stroke(); }
    for (var gy = TOP; gy <= H; gy += 50) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
    return bgCanvas;
  }

  /* ---------- level design ---------- */
  var TUNE = null; // test hook (debug only)
  function levelParams(L) {
    if (TUNE) return TUNE(L, baseParams(L));
    return baseParams(L);
  }
  function baseParams(L) {
    var two = L >= 6 && L % 3 === 0;
    var k = L - 1;
    return {
      L: L, two: two, taps: two ? 2 : 1,
      count: Math.min(58, 34 + 2.2 * k | 0) - (two ? 6 : 0),
      speed: Math.min(80, 40 + 3 * k),
      hold: Math.max(0.55, 1.6 - 0.1 * k),
      rs: Math.max(0.6, 1 - 0.035 * k),
      frac: Math.min(0.87, 0.86 - 0.48 * Math.exp(-0.18 * k) + (two ? 0.02 : 0)),
      pBig: L >= 3 ? 0.07 : 0,
      pSplit: L >= 4 ? 0.08 : 0,
      pShield: L >= 5 ? Math.min(0.26, 0.08 + 0.015 * (L - 5)) : 0,
      gold: L >= 2 ? (L >= 7 ? 2 : 1) : 0
    };
  }

  function genTemplate(P, r) {
    var orbs = [], n = P.count;
    for (var i = 0; i < n; i++) {
      var type = 'normal', u = r();
      if (i < P.gold) type = 'gold';
      else if (u < P.pBig) type = 'big';
      else if (u < P.pBig + P.pSplit) type = 'splitter';
      else if (u < P.pBig + P.pSplit + P.pShield) type = 'shield';
      var rad = ORB_R[type], x, y, tries = 0, ok;
      do {
        x = rad + 6 + r() * (W - 2 * rad - 12); y = TOP + rad + 6 + r() * (H - TOP - 2 * rad - 12); ok = true;
        for (var j = 0; j < orbs.length; j++) {
          var o = orbs[j], md = o.r + rad + 10;
          if ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < md * md) { ok = false; break; }
        }
      } while (!ok && ++tries < 25);
      var a = r() * Math.PI * 2, sp = P.speed * (0.7 + r() * 0.6) * (type === 'big' ? 0.75 : type === 'gold' ? 1.15 : 1);
      orbs.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rad, type: type, shield: type === 'shield' ? 1 : 0, col: type === 'normal' ? NORMALS[Math.floor(r() * 3)] : COL[type] });
    }
    var splits = 0;
    for (var s = 0; s < orbs.length; s++) if (orbs[s].type === 'splitter') splits++;
    return { L: P.L, orbs: orbs, hold: P.hold, rs: P.rs, speed: P.speed, taps: P.taps, two: P.two, count: n, max: n + splits * 3 };
  }

  /* ---------- the simulation (shared by the game and the level checker) ---------- */
  function makeWorld(tpl) {
    var w = { orbs: [], blasts: [], hold: tpl.hold, rs: tpl.rs, speed: tpl.speed, nid: 1, pops: 0, steps: 0, cn: 0 };
    for (var i = 0; i < tpl.orbs.length; i++) {
      var o = tpl.orbs[i];
      w.orbs.push({ id: w.nid++, x: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r, type: o.type, shield: o.shield, col: o.col, alive: true, immune: 0, immune2: 0, sp: 0, bs: 0, born: 0, idx: i, hitT: 0 });
    }
    return w;
  }
  function cloneWorld(w) {
    var c = { orbs: new Array(w.orbs.length), blasts: new Array(w.blasts.length), hold: w.hold, rs: w.rs, speed: w.speed, nid: w.nid, pops: w.pops, steps: w.steps, cn: w.cn || 0 };
    var i, o, b;
    for (i = 0; i < w.orbs.length; i++) {
      o = w.orbs[i];
      c.orbs[i] = { id: o.id, x: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r, type: o.type, shield: o.shield, col: o.col, alive: o.alive, immune: o.immune, immune2: o.immune2, sp: o.sp, bs: o.bs, born: o.born, idx: o.idx, hitT: 0 };
    }
    for (i = 0; i < w.blasts.length; i++) {
      b = w.blasts[i];
      c.blasts[i] = { id: b.id, x: b.x, y: b.y, R: b.R, g: b.g, h: b.h, s: b.s, t: b.t, kind: b.kind, col: b.col };
    }
    return c;
  }
  function blastR(b) {
    var t = b.t;
    if (t < b.g) return b.R * TA.ease(t / b.g);
    t -= b.g;
    if (t < b.h) return b.R;
    t -= b.h;
    return b.R * Math.max(0, 1 - t / b.s);
  }
  function addTap(w, x, y) {
    if (!w.blasts.length) w.cn = 0; // a fresh chain
    var b = { id: w.nid++, x: x, y: y, R: TAP_R, g: 0.3, h: 1.0, s: 0.35, t: 0, kind: 'tap', col: COL.tap };
    w.blasts.push(b);
    return b;
  }
  function popOrb(w, o, src, ev) {
    o.alive = false; w.pops++; w.cn = (w.cn || 0) + 1;
    // chain momentum: blasts grow a little as the chain gets longer
    var nb = { id: w.nid++, x: o.x, y: o.y, R: SPEC[o.type] * w.rs * (1 + Math.min(MOMENTUM_MAX, w.cn * MOMENTUM)), g: 0.22, h: w.hold * (o.type === 'big' ? 1.2 : 1), s: 0.3, t: 0, kind: o.type, col: o.col };
    w.blasts.push(nb);
    if (o.type === 'splitter') {
      var a0 = Math.atan2(o.vy, o.vx) + 0.5;
      for (var k = 0; k < 3; k++) {
        var a = a0 + k * 2.0944, s = 190;
        w.orbs.push({ id: w.nid++, x: o.x, y: o.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: ORB_R.mini, type: 'mini', shield: 0, col: COL.mini, alive: true, immune: nb.id, immune2: src.id, sp: s, bs: w.speed * 1.2, born: w.steps, idx: -1, hitT: 0 });
      }
    }
    if (ev) ev.push({ k: 'pop', o: o, x: o.x, y: o.y, b: nb });
  }
  function stepWorld(w, ev) {
    var orbs = w.orbs, bl = w.blasts, i, j, o, b;
    w.steps++;
    for (i = 0; i < orbs.length; i++) {
      o = orbs[i];
      if (o.sp > 0) { // a fast mini slowing down
        var ns = Math.max(o.bs, o.sp * MINI_DECAY), k = ns / o.sp;
        o.vx *= k; o.vy *= k; o.sp = ns > o.bs ? ns : 0;
      }
      o.x += o.vx * DT; o.y += o.vy * DT;
      if (o.x < o.r) { o.x = o.r; o.vx = Math.abs(o.vx); } else if (o.x > W - o.r) { o.x = W - o.r; o.vx = -Math.abs(o.vx); }
      if (o.y < TOP + o.r) { o.y = TOP + o.r; o.vy = Math.abs(o.vy); } else if (o.y > H - o.r) { o.y = H - o.r; o.vy = -Math.abs(o.vy); }
    }
    for (i = bl.length - 1; i >= 0; i--) { b = bl[i]; b.t += DT; if (b.t >= b.g + b.h + b.s) bl.splice(i, 1); }
    var nb = bl.length, dead = false;
    for (i = 0; i < nb; i++) {
      b = bl[i];
      var r = blastR(b);
      if (r < 2) continue;
      for (j = 0; j < orbs.length; j++) {
        o = orbs[j];
        if (!o.alive || o.immune === b.id || o.immune2 === b.id) continue;
        var dx = o.x - b.x, dy = o.y - b.y, rr = r + o.r;
        if (dx * dx + dy * dy < rr * rr) {
          if (o.shield) { o.shield = 0; o.immune = b.id; if (ev) ev.push({ k: 'shield', o: o, x: o.x, y: o.y }); }
          else { popOrb(w, o, b, ev); dead = true; }
        }
      }
    }
    if (dead) for (i = orbs.length - 1; i >= 0; i--) if (!orbs[i].alive) orbs.splice(i, 1);
  }
  function simTap(w0, x, y) {
    var w = cloneWorld(w0), guard = 0;
    w.pops = 0;
    addTap(w, x, y);
    while (w.blasts.length && guard++ < 1500) stepWorld(w, null);
    return w;
  }
  /* promising tap points: a coarse grid plus every orb, ranked by how much sits within reach */
  function candidates(w, K) {
    var pts = [], i, j, o, p;
    for (i = 0; i < 6; i++) for (j = 0; j < 8; j++) pts.push({ x: 40 + i * 64, y: TOP + 36 + j * 72, s: 0 });
    for (i = 0; i < w.orbs.length; i++) pts.push({ x: w.orbs[i].x, y: w.orbs[i].y, s: 0 });
    var reach = TAP_R + 34, r2 = reach * reach;
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      for (j = 0; j < w.orbs.length; j++) {
        o = w.orbs[j];
        var dx = o.x - p.x, dy = o.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < r2) p.s += (o.type === 'big' ? 2.2 : o.type === 'shield' ? 0.4 : 1) * (1 - Math.sqrt(d2) / reach * 0.5);
      }
    }
    pts.sort(function (a, b) { return b.s - a.s; });
    var out = [];
    for (i = 0; i < pts.length && out.length < K; i++) {
      var far = true;
      for (j = 0; j < out.length; j++) if (Math.abs(out[j].x - pts[i].x) < 22 && Math.abs(out[j].y - pts[i].y) < 22) { far = false; break; }
      if (far) out.push(pts[i]);
    }
    return out;
  }
  /* best tap found from a world state; with two taps, the second is chosen after the first chain dies */
  function bestTap(w, taps, K) {
    var pts = candidates(w, K || 12), best = { pops: -1, x: W / 2, y: H / 2, end: null, sims: 0 };
    for (var i = 0; i < pts.length; i++) {
      var e = simTap(w, pts[i].x, pts[i].y); best.sims++;
      if (e.pops > best.pops) { best.pops = e.pops; best.x = pts[i].x; best.y = pts[i].y; best.end = e; }
    }
    if (taps > 1 && best.end && best.end.orbs.length) {
      var p2 = candidates(best.end, 8), b2 = 0;
      for (var k = 0; k < p2.length; k++) { var e2 = simTap(best.end, p2[k].x, p2[k].y); best.sims++; if (e2.pops > b2) b2 = e2.pops; }
      best.first = best.pops; best.pops += b2;
    }
    return best;
  }

  /* builds a level a little at a time so the game never stalls */
  function Planner(L, seed) {
    this.P = levelParams(L); this.seed = seed >>> 0; this.attempt = 0;
    this.minBest = Math.max(6, Math.ceil(this.P.count * 0.4));
    this.keep = null; this.done = null; this.sims = 0;
    this.next();
  }
  Planner.prototype.next = function () {
    var r = TA.rng((this.seed + this.attempt * 7919 + 1) >>> 0);
    this.attempt++;
    var tpl = genTemplate(this.P, r);
    this.c = { tpl: tpl, w: makeWorld(tpl), oi: 0, res: [] };
  };
  /* one unit of work is one simulated tap, so the cost per frame stays small */
  Planner.prototype.work = function (budget) {
    var P = this.P;
    while (!this.done && budget > 0) {
      var c = this.c, e;
      if (!c.pts) {
        var until = Math.round(OFFSETS[c.oi] / DT);
        while (c.w.steps < until) stepWorld(c.w, null);
        c.pts = candidates(c.w, 16); c.pi = 0; c.stage = 1; c.best = { pops: -1, x: W / 2, y: H / 2, end: null };
      }
      if (c.stage === 1) {
        if (c.pi < c.pts.length) {
          e = simTap(c.w, c.pts[c.pi].x, c.pts[c.pi].y); budget--; this.sims++;
          if (e.pops > c.best.pops) { c.best.pops = e.pops; c.best.x = c.pts[c.pi].x; c.best.y = c.pts[c.pi].y; c.best.end = e; }
          c.pi++;
          continue;
        }
        if (P.taps > 1 && c.best.end && c.best.end.orbs.length) { c.pts2 = candidates(c.best.end, 8); c.pi = 0; c.b2 = 0; c.stage = 2; }
        else c.stage = 3;
        continue;
      }
      if (c.stage === 2) {
        if (c.pi < c.pts2.length) {
          e = simTap(c.best.end, c.pts2[c.pi].x, c.pts2[c.pi].y); budget--; this.sims++;
          if (e.pops > c.b2) c.b2 = e.pops;
          c.pi++;
          continue;
        }
        c.best.pops += c.b2; c.stage = 3;
      }
      // stage 3: this moment is checked
      c.res.push(c.best.pops);
      if (c.oi === 0) c.tpl.hint = { x: c.best.x, y: c.best.y, pops: c.best.pops };
      c.oi++; c.pts = null;
      var low = c.best.pops < this.minBest;
      if (low || c.oi === OFFSETS.length) this.finish(low);
    }
    return !!this.done;
  };
  Planner.prototype.finish = function (low) {
    var c = this.c, robust = Math.min.apply(null, c.res);
    var full = !low && c.res.length === OFFSETS.length;
    if (full && (!this.keep || robust / c.tpl.max > this.keep.robust / this.keep.tpl.max)) this.keep = { tpl: c.tpl, robust: robust };
    if (full && robust >= this.minBest) return this.accept(c.tpl, robust);
    if (this.attempt >= 10 && this.keep) return this.accept(this.keep.tpl, this.keep.robust);
    if (this.attempt >= 16) { // very unlikely: fall back to whatever was checked last
      return this.accept(c.tpl, robust);
    }
    this.next();
  };
  Planner.prototype.accept = function (tpl, robust) {
    tpl.robust = robust;
    tpl.target = Math.max(Math.min(3, robust), Math.min(robust - 2, Math.floor(robust * this.P.frac)));
    tpl.checks = OFFSETS.length; tpl.attempts = this.attempt;
    this.done = tpl;
  };

  /* ---------- sound ---------- */
  var lastNoteAt = -1;
  function chainFreq(i) {
    if (i < 14) return TA.note(i, 262);
    return TA.note(8 + (i - 14) % 6, 262);
  }
  function chainNote(i, type, soft) {
    var now = performance.now();
    if (now - lastNoteAt < 34) return;
    lastNoteAt = now;
    var f = chainFreq(i), v = soft ? 0.35 : 1;
    TA.tone({ f: f, d: 0.24, type: 'triangle', v: 0.17 * v });
    TA.tone({ f: f * 2, d: 0.12, type: 'sine', v: 0.06 * v, at: 0.004 });
    if (soft) return;
    if (i >= 14 && (i - 14) % 6 === 0) TA.tone({ f: TA.note(0, 131), d: 0.4, type: 'sine', v: 0.18 });
    if (type === 'big') TA.tone({ f: f / 4, f2: f / 8, d: 0.35, type: 'sine', v: 0.26 });
    if (type === 'gold') { TA.tone({ f: f * 1.5, d: 0.14, type: 'square', v: 0.06, at: 0.05 }); TA.tone({ f: f * 2, d: 0.18, type: 'square', v: 0.05, at: 0.1 }); }
    if (type === 'splitter') for (var k = 0; k < 3; k++) TA.tone({ f: f * [1.25, 1.5, 2][k], d: 0.06, type: 'square', v: 0.05, at: 0.03 * (k + 1) });
  }
  function sndTap() { TA.tone({ f: 200, f2: 55, d: 0.4, type: 'sine', v: 0.34 }); TA.tone({ noise: true, f: 500, f2: 3000, d: 0.22, v: 0.12 }); }
  function sndShield() { TA.tone({ f: 2100, f2: 1300, d: 0.09, type: 'square', v: 0.07 }); TA.tone({ noise: true, f: 4000, d: 0.06, v: 0.1, hp: true }); }
  function sndTarget() { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.3, type: 'triangle', v: 0.13, at: i * 0.05 }); }); }
  function sndPad(win) {
    var base = win ? 196 : 165;
    TA.tone({ f: base, d: 0.9, type: 'sine', v: 0.08 }); TA.tone({ f: base * 1.5, d: 0.9, type: 'sine', v: 0.05, at: 0.05 });
  }

  /* ---------- run state ---------- */
  var S;
  /* the first level of the next run is built on the start and game over screens, so Start is instant */
  var pre = null, booted = false, SALT = 53;
  function predictedDailySeed() { return Math.floor(TA.rng(TA.todaySeed() * 7919 + SALT)() * 4294967296) >>> 0; }
  function prepNext(g) {
    if (!pre || pre.mode !== g.mode) {
      var sd = g.mode === 'daily' ? predictedDailySeed() : Math.floor(Math.random() * 4294967296) >>> 0;
      pre = { mode: g.mode, seed: sd, planner: new Planner(1, sd + 1) };
    }
    if (!pre.planner.done) pre.planner.work(6);
  }
  function newRun(g) {
    var seed = Math.floor(g.rng() * 4294967296) >>> 0; // fixed for the day in Today's run
    if (g.mode !== 'daily' && pre && pre.mode === g.mode && pre.planner.done) seed = pre.seed;
    S = {
      L: 1, lives: 3, phase: 'intro', phaseT: 0, world: null, tpl: null, planner: null, nextTpl: null,
      seedBase: seed,
      tapsLeft: 1, levelPops: 0, levelPts: 0, chain: null, chainShowT: 0, levelBest: null, runBest: null,
      fullClears: 0, totalPops: 0, met: false, cleared: false, res: null, acc: 0, slow: 0, zoom: 1, zx: W / 2, zy: H / 2,
      cross: { x: W / 2, y: H * 0.55, vis: false, kb: false, hold: 0 }, aimDown: null, pulses: [], seen: {}, tip: null, tipT: 0,
      banner: '', sub: '', bannerT: 0, wantNext: false, heartAnim: [0, 0, 0], tickT: 0, replayN: 0, demoT: 1.2,
      taught: TA.store.get('tinyarcade_chain-pop_taught', false) === true, retry: false, levelsCleared: 0
    };
    var tpl;
    if (!booted) { // page load: just a field of orbs for the start screen
      booted = true;
      tpl = genTemplate(levelParams(1), TA.rng(seed + 1)); tpl.target = 8; tpl.robust = 0;
    } else if (pre && pre.seed === seed && pre.planner.done) tpl = pre.planner.done;
    else { var p = new Planner(1, seed + 1); p.work(Infinity); tpl = p.done; }
    pre = null;
    beginLevel(g, tpl, false);
    g.stat('lives', S.lives);
  }

  function beginLevel(g, tpl, retry) {
    S.tpl = tpl; S.L = tpl.L; S.world = makeWorld(tpl); S.acc = 0;
    S.phase = 'intro'; S.phaseT = 0; S.tapsLeft = tpl.taps; S.levelPops = 0; S.levelPts = 0;
    S.chain = null; S.chainShowT = 0; S.levelBest = null; S.met = false; S.cleared = false; S.res = null;
    S.wantNext = false; S.retry = retry;
    // start building the next level now, in small slices, so it is ready when this one is won
    if (!(S.nextTpl && S.nextTpl.L === tpl.L + 1) && !(S.planner && S.planner.P.L === tpl.L + 1)) { S.nextTpl = null; S.planner = new Planner(tpl.L + 1, nextLevelSeed(tpl.L + 1)); }
    S.banner = 'Level ' + tpl.L; S.sub = retry ? 'Try again: pop ' + tpl.target : 'Pop ' + tpl.target + ' to clear'; S.bannerT = 1.9;
    g.stat('level', tpl.L);
    // a tip for anything new this run
    S.tip = null;
    var types = ['normal', 'gold', 'big', 'splitter', 'shield'];
    for (var i = 0; i < types.length && !S.tip; i++) {
      var t = types[i];
      if (S.seen[t]) continue;
      for (var j = 0; j < tpl.orbs.length; j++) if (tpl.orbs[j].type === t) { S.tip = { type: t, text: TIPS[t] }; S.seen[t] = 1; break; }
    }
    if (!S.tip && tpl.taps > 1 && !S.seen.two) { S.tip = { type: 'two', text: TIPS.two }; S.seen.two = 1; }
    S.tipT = S.tip ? 6 : 0;
    if (g.state() === 'play') sndPad(!retry);
  }

  function nextLevelSeed(L) { return (S.seedBase + L * 104729) >>> 0; }

  /* ---------- input actions ---------- */
  function canTap() {
    return (S.phase === 'intro' || S.phase === 'aim' || S.phase === 'chain') && S.tapsLeft > 0 && S.world.steps * DT >= READY_AT - 1e-6 && S.world.orbs.length > 0;
  }
  function tap(g, x, y) {
    if (!canTap()) return false;
    x = C(x, 4, W - 4); y = C(y, TOP + 4, H - 4);
    var b = addTap(S.world, x, y);
    S.tapsLeft--;
    var alive = S.phase === 'chain' && S.chain && S.world.blasts.length > 1;
    S.phase = 'chain'; S.phaseT = 0;
    // a second tap while the first chain is still going feeds the same chain
    if (!alive) S.chain = { n: 0, pts: 0, t0: S.world.steps, notes: [], gold: 0, shields: 0, splits: 0, bigs: 0, x: x, y: y, dur: 0 };
    S.chainShowT = 0;
    S.tipT = Math.min(S.tipT, 0.4); S.bannerT = Math.min(S.bannerT, 0.3);
    if (!S.taught) { S.taught = true; TA.store.set('tinyarcade_chain-pop_taught', true); }
    sndTap(); g.buzz(12);
    g.fx.ring(x, y, '#ffffff', TAP_R * 1.15, 0.45);
    g.fx.burst(x, y, '#ffffff', 16, 260, 2.6, 0.5);
    g.fx.shake(3, 0.15);
    S.pulses.push({ x: x, y: y, t: 0, c: '#ffffff', big: true });
    return b;
  }

  function continueOn(g) {
    if (S.phase !== 'result' || S.phaseT < 0.7 || !S.res || S.res.over) return;
    if (S.res.win) {
      if (!S.nextTpl) { S.wantNext = true; return; }
      beginLevel(g, S.nextTpl, false);
    } else beginLevel(g, S.tpl, true);
    g.sfx('click');
  }

  /* ---------- events from the simulation ---------- */
  function onEvents(g, ev, silent) {
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i], o = e.o;
      if (e.k === 'shield') {
        if (!silent) { sndShield(); if (S.chain) S.chain.shields++; }
        g.fx.burst(e.x, e.y, '#e4f3ff', 10, 200, 2, 0.4);
        g.fx.ring(e.x, e.y, '#e4f3ff', 26, 0.3);
        o.hitT = 0.25;
        continue;
      }
      // pop
      g.fx.burst(e.x, e.y, o.col, o.type === 'big' ? 18 : 9, o.type === 'big' ? 260 : 170, o.type === 'big' ? 3.2 : 2.4, 0.5);
      if (S.pulses.length < 14) S.pulses.push({ x: e.x, y: e.y, t: 0, c: o.col, big: o.type === 'big' });
      if (silent) continue;
      var ch = S.chain;
      if (!ch) continue;
      ch.n++; S.levelPops++; S.totalPops++;
      var gold = o.type === 'gold', pts = 10 * ch.n * (gold ? 5 : 1);
      ch.pts += pts; S.levelPts += pts;
      g.addScore(pts);
      if (gold) ch.gold++;
      if (o.type === 'splitter') ch.splits++;
      if (o.type === 'big') ch.bigs++;
      if (ch.notes.length < 120) ch.notes.push({ t: (S.world.steps - ch.t0) * DT, i: ch.n - 1, c: o.col });
      chainNote(ch.n - 1, o.type, false);
      if (ch.n < 25 || gold || ch.n % 3 === 0) g.fx.text(e.x, e.y - 12, '+' + pts, gold ? '#ffd166' : '#ffffff', gold ? 17 : 12 + Math.min(6, ch.n * 0.2));
      g.fx.shake(Math.min(9, 1.2 + ch.n * 0.16), 0.16);
      if (gold) { g.fx.hitstop(0.025); g.fx.ring(e.x, e.y, '#ffd166', 50, 0.4); }
      if (o.type === 'big') g.fx.shake(Math.min(11, 5 + ch.n * 0.16), 0.25);
      S.chainShowT = 0; S.counterPulse = 1;
      if (MILESTONES[ch.n] || (ch.n > 60 && ch.n % 10 === 0)) {
        g.fx.text(W / 2, TOP + 44, MILESTONES[ch.n] || 'Legendary!', '#ffe27a', 26);
        g.sfx('combo', Math.min(13, ch.n / 5)); g.buzz(10);
      }
      if (!S.met && S.levelPops >= S.tpl.target) {
        S.met = true; S.metT = 1.2;
        sndTarget(); g.fx.flash('#ffd166', 0.18); g.buzz(25);
        g.fx.text(W / 2, TOP + 84, 'Target met!', '#ffd166', 28);
      }
      if (!S.cleared && S.world.orbs.length === 0) {
        S.cleared = true;
        g.fx.flash('#ffffff', 0.4); g.fx.shake(14, 0.5); g.sfx('win'); g.buzz(40);
        g.fx.text(W / 2, H / 2 + 6, 'FULL CLEAR', '#ffffff', 34);
      }
    }
  }

  /* ---------- level end ---------- */
  function endLevel(g) {
    var tpl = S.tpl, win = S.levelPops >= tpl.target, full = S.world.orbs.length === 0;
    var bonus = 0, clearBonus = 0, heart = false;
    if (win) { bonus = 100 * tpl.L; S.levelsCleared++; }
    if (full) {
      clearBonus = 1000 + 250 * tpl.L + S.levelPts; S.fullClears++;
      if (S.lives < 3) { S.lives++; heart = true; S.heartAnim[S.lives - 1] = 1; g.stat('lives', S.lives); }
    }
    g.addScore(bonus + clearBonus);
    var lb = S.levelBest;
    S.res = { win: win, full: full, bonus: bonus, clearBonus: clearBonus, heart: heart, pops: S.levelPops, target: tpl.target, pts: S.levelPts + bonus + clearBonus, best: lb, short: tpl.target - S.levelPops, over: false };
    S.phase = 'result'; S.phaseT = 0; S.replayN = 0;
    g.timeScale = 1;
    if (win) {
      g.sfx(full ? 'power' : 'coin', 4);
    } else {
      S.lives--; g.stat('lives', S.lives);
      S.heartAnim[S.lives] = -1;
      g.sfx('hurt'); g.fx.flash('#ff2e5b', 0.3); g.fx.shake(8, 0.3); g.buzz([30, 30, 50]);
      g.fx.burst(18 + S.lives * 24, 22, '#ff4f7b', 22, 200, 2.6, 0.7);
      if (S.lives <= 0) S.res.over = true;
    }
  }

  function finishChain() {
    var ch = S.chain;
    if (!ch) return;
    ch.dur = (S.world.steps - ch.t0) * DT;
    if (!S.levelBest || ch.n > S.levelBest.n) S.levelBest = ch;
    if (!S.runBest || ch.n > S.runBest.n) { S.runBest = ch; S.runBestL = S.L; }
  }

  function describe(ch) {
    if (!ch || !ch.n) return 'No pops that time.';
    var bits = [];
    if (ch.gold) bits.push(ch.gold + ' gold');
    if (ch.bigs) bits.push(ch.bigs + ' big');
    if (ch.splits) bits.push(ch.splits + ' split');
    if (ch.shields) bits.push(ch.shields + ' shield' + (ch.shields > 1 ? 's' : '') + ' broken');
    var s = 'Best chain: ' + ch.n + ' pop' + (ch.n > 1 ? 's' : '') + ' in ' + ch.dur.toFixed(1) + ' s';
    return bits.length ? s + ', ' + bits.slice(0, 2).join(', ') : s;
  }

  /* ---------- update ---------- */
  function advanceWorld(g, dt, silent) {
    S.acc += dt;
    var ev = [], n = 0;
    while (S.acc >= DT && n < 8) { stepWorld(S.world, ev); S.acc -= DT; n++; }
    if (n >= 8) S.acc = 0;
    if (ev.length) onEvents(g, ev, silent);
    for (var i = 0; i < S.world.orbs.length; i++) if (S.world.orbs[i].hitT > 0) S.world.orbs[i].hitT -= dt;
  }

  function update(g, dt, raw) {
    S.phaseT += raw;
    if (S.bannerT > 0) S.bannerT -= raw;
    if (S.tipT > 0) S.tipT -= raw * (S.phase === 'result' ? 4 : S.phase === 'chain' ? 2 : 1);
    if (S.metT > 0) S.metT -= raw;
    if (S.counterPulse > 0) S.counterPulse = Math.max(0, S.counterPulse - raw * 5);
    for (var h = 0; h < 3; h++) if (S.heartAnim[h]) S.heartAnim[h] = S.heartAnim[h] > 0 ? Math.max(0, S.heartAnim[h] - raw * 1.5) : Math.min(0, S.heartAnim[h] + raw * 1.5);
    for (var i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += raw; if (S.pulses[i].t > 0.9) S.pulses.splice(i, 1); }

    // keyboard crosshair
    var k = g.keys, ax = 0, ay = 0;
    if (k.ArrowLeft || k.KeyA) ax -= 1; if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1; if (k.ArrowDown || k.KeyS) ay += 1;
    if (ax || ay) {
      S.cross.hold += raw;
      var sp = 200 + Math.min(260, S.cross.hold * 320), al = Math.hypot(ax, ay);
      S.cross.x = C(S.cross.x + ax / al * sp * raw, 4, W - 4); S.cross.y = C(S.cross.y + ay / al * sp * raw, TOP + 4, H - 4);
      S.cross.vis = true; S.cross.kb = true;
    } else S.cross.hold = 0;

    // slow motion for the last few pops before the target
    var want = 1;
    if (S.phase === 'chain' && S.chain && S.world.blasts.length) {
      var left = S.tpl.target - S.levelPops;
      if (left > 0 && left <= 3 && S.tapsLeft === 0) want = 0.32;
      if (S.metT > 0.85) want = 0.4;
    }
    S.slow = TA.lerp(S.slow, want < 1 ? 1 : 0, 1 - Math.exp(-(want < 1 ? 10 : 4) * raw));
    g.timeScale = TA.lerp(1, 0.32, S.slow);
    if (S.slow > 0.5) { S.tickT -= raw; if (S.tickT <= 0) { S.tickT = 0.32; g.sfx('tick'); } }

    if (S.planner && !S.nextTpl) { if (S.planner.work(S.phase === 'result' ? 4 : 2)) { S.nextTpl = S.planner.done; S.planner = null; } }
    if (S.phase === 'result') {
      advanceWorld(g, dt, true);
      if (S.res.over) {
        if (S.phaseT > 1.7 && !S.overCalled) {
          S.overCalled = true;
          var rb = S.runBest;
          g.over({
            title: 'Out of lives',
            message: rb && rb.n ? 'Your best chain was ' + rb.n + ' pops on level ' + S.runBestL + '. You reached level ' + S.L + '.' : 'You reached level ' + S.L + '.',
            stats: [['Level', S.L], ['Best chain', rb ? rb.n : 0], ['Full clears', S.fullClears]],
            delay: 500
          });
        }
      } else if (S.phaseT > 0.7 && (S.wantNext || S.phaseT > 6)) {
        if (!S.res.win || S.nextTpl) { S.phaseT = Math.max(S.phaseT, 0.7); continueOn(g); }
      }
      replaySound();
      return;
    }

    advanceWorld(g, dt, false);
    if (S.phase === 'intro' && S.world.steps * DT >= READY_AT) { S.phase = 'aim'; S.phaseT = 0; }

    if (S.phase === 'chain') {
      // smooth camera focus on the live blasts
      var bl = S.world.blasts, mx = 0, my = 0;
      for (var b = 0; b < bl.length; b++) { mx += bl[b].x; my += bl[b].y; }
      if (bl.length) { mx /= bl.length; my /= bl.length; S.zx = TA.lerp(S.zx, mx, 1 - Math.exp(-3 * raw)); S.zy = TA.lerp(S.zy, my, 1 - Math.exp(-3 * raw)); }
      if (!bl.length) {
        finishChain();
        if (S.tapsLeft > 0 && S.world.orbs.length) {
          S.phase = 'aim'; S.phaseT = 0;
          S.banner = 'One more tap'; S.sub = S.levelPops >= S.tpl.target ? 'Target met, go for more' : (S.tpl.target - S.levelPops) + ' more to go'; S.bannerT = 1.5;
          g.sfx('select');
        } else endLevel(g);
      }
    }
    S.chainShowT += raw;
  }

  function replaySound() {
    var lb = S.res && S.res.best;
    if (!lb || lb.notes.length < 6) return;
    var n = Math.floor(lb.notes.length * C((S.phaseT - 0.5) / 1.3, 0, 1));
    while (S.replayN < n) { var nt = lb.notes[S.replayN]; if (S.replayN % 2 === 0) chainNote(nt.i, 'normal', true); S.replayN++; }
  }

  function idle(g, dt) {
    if (!S || !S.world) return;
    prepNext(g);
    S.phaseT += dt;
    for (var i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += dt; if (S.pulses[i].t > 0.9) S.pulses.splice(i, 1); }
    advanceWorld(g, dt * 0.7, true);
    if (g.state() === 'ready') {
      // attract mode: silent demo chains behind the start card
      S.demoT -= dt;
      if (S.demoT <= 0 && !S.world.blasts.length) {
        if (S.world.orbs.length < 6) S.world = makeWorld(S.tpl);
        var p = candidates(S.world, 1)[0];
        if (p) addTap(S.world, p.x, p.y);
        S.demoT = 3.2;
      }
    }
  }

  /* ---------- draw ---------- */
  function drawOrbGlow(ctx, o, k) {
    var r = o.r * k;
    if (r > 0.3) glow(ctx, o.x, o.y, r * 3.6, o.col, o.type === 'gold' ? 0.9 : 0.6);
  }
  function drawOrb(ctx, o, t, k) {
    var r = o.r * k, x = o.x, y = o.y;
    if (r <= 0.3) return;
    ctx.fillStyle = o.hitT > 0 ? '#ffffff' : o.col;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 0.3, r * 0.34, 0, 6.283); ctx.fill();
    if (o.type === 'big') {
      ctx.strokeStyle = 'rgba(255,190,225,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r + 4 + Math.sin(t * 4 + o.id) * 1.2, 0, 6.283); ctx.stroke();
    } else if (o.type === 'splitter') {
      ctx.fillStyle = '#05301f';
      for (var s = 0; s < 3; s++) { var a = t * 3 + o.id + s * 2.094; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.48, y + Math.sin(a) * r * 0.48, r * 0.22, 0, 6.283); ctx.fill(); }
    } else if (o.type === 'shield' && o.shield) {
      ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (var q = 0; q < 6; q++) { var a2 = t * 1.2 + o.id + q * 1.0472, px = x + Math.cos(a2) * (r + 5), py = y + Math.sin(a2) * (r + 5); if (q) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.closePath(); ctx.stroke();
    } else if (o.type === 'gold') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5 + o.id);
      ctx.fillStyle = 'rgba(255,248,220,0.9)';
      ctx.beginPath();
      for (var p = 0; p < 8; p++) { var rr = p % 2 ? r * 0.5 : r * 2.1, a3 = p * 0.7854; if (p) ctx.lineTo(Math.cos(a3) * rr, Math.sin(a3) * rr); else ctx.moveTo(rr, 0); }
      ctx.closePath(); ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  function blastFade(b) { return b.t > b.g + b.h ? 1 - (b.t - b.g - b.h) / b.s : 1; }
  function drawBlastFill(ctx, b) {
    var r = blastR(b);
    if (r < 1) return;
    ctx.globalAlpha = 0.13 * blastFade(b);
    ctx.fillStyle = b.col;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function drawBlast(ctx, b) {
    var r = blastR(b);
    if (r < 1) return;
    var fade = blastFade(b), fresh = C(1 - b.t / 0.3, 0, 1);
    ctx.globalAlpha = 0.75 * fade;
    ctx.strokeStyle = b.col; ctx.lineWidth = b.kind === 'tap' ? 3 : 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.stroke();
    ctx.globalAlpha = 0.25 * fade; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(0, r - 4), 0, 6.283); ctx.stroke();
    if (fresh > 0) glow(ctx, b.x, b.y, r * 0.9, '#ffffff', fresh * 0.7);
    ctx.globalAlpha = 1;
  }

  function drawReticle(ctx, g, x, y, active) {
    var t = g.t + S.phaseT, pulse = 1 + Math.sin(t * 6) * 0.03;
    ctx.save();
    ctx.globalAlpha = active ? 0.9 : 0.4;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.arc(x, y, TAP_R * pulse, 0, 6.283); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x - 3, y); ctx.moveTo(x + 3, y); ctx.lineTo(x + 9, y); ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 3); ctx.moveTo(x, y + 3); ctx.lineTo(x, y + 9); ctx.stroke();
    ctx.restore();
  }

  function draw(g, ctx) {
    ctx.save(); // balanced by the restore at the start of drawTop (camera zoom)
    ctx.drawImage(background(), 0, 0);
    if (!S || !S.world) return;
    drawCounter(g, ctx);
    var z = 1 + 0.06 * S.slow;
    if (z > 1.001) { ctx.translate(S.zx, S.zy); ctx.scale(z, z); ctx.translate(-S.zx, -S.zy); }
    var t = g.t + S.phaseT * 0, i, w = S.world;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.pulses.length; i++) {
      var pu = S.pulses[i], k = pu.t / 0.9;
      ctx.globalAlpha = 0.22 * (1 - k); ctx.strokeStyle = pu.c; ctx.lineWidth = pu.big ? 4 : 1.5;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, (pu.big ? 240 : 120) * TA.ease(k), 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < w.blasts.length; i++) drawBlastFill(ctx, w.blasts[i]);
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < w.blasts.length; i++) drawBlast(ctx, w.blasts[i]);
    var age = w.steps * DT, clock = (g.state() === 'play' ? g.t : S.phaseT), o;
    function sk(o) { return o.idx >= 0 ? TA.ease((age - (o.idx % 12) * 0.025) / 0.35) : 1; }
    for (i = 0; i < w.orbs.length; i++) drawOrbGlow(ctx, w.orbs[i], sk(w.orbs[i]));
    ctx.restore();
    for (i = 0; i < w.orbs.length; i++) { o = w.orbs[i]; drawOrb(ctx, o, clock, sk(o)); }
    if (g.state() === 'play' && S.tapsLeft > 0 && (S.phase === 'aim' || S.phase === 'intro' || S.phase === 'chain')) {
      if (S.aimDown) drawReticle(ctx, g, S.aimDown.x, S.aimDown.y, true);
      else if (S.cross.vis) drawReticle(ctx, g, S.cross.x, S.cross.y, canTap());
    }
  }

  function heart(ctx, x, y, s, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y + 6 * s); ctx.bezierCurveTo(x - 10 * s, y - 2 * s, x - 5 * s, y - 10 * s, x, y - 4 * s); ctx.bezierCurveTo(x + 5 * s, y - 10 * s, x + 10 * s, y - 2 * s, x, y + 6 * s); ctx.fill();
  }

  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function drawHud(g, ctx) {
    var tpl = S.tpl;
    var gr = ctx.createLinearGradient(0, 0, 0, TOP);
    gr.addColorStop(0, 'rgba(10,12,34,0.96)'); gr.addColorStop(1, 'rgba(8,10,28,0.88)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = 'rgba(125,249,255,0.25)'; ctx.fillRect(0, TOP - 1, W, 1);
    // lives
    for (var i = 0; i < 3; i++) {
      var on = i < S.lives, a = S.heartAnim[i], s = 1 + (a > 0 ? a * 0.6 : 0);
      if (on && S.lives === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(g.t * 5));
      heart(ctx, 20 + i * 24, 21, s, on ? '#ff4f7b' : 'rgba(255,255,255,0.15)');
      ctx.globalAlpha = 1;
    }
    TA.text(ctx, 'LEVEL ' + tpl.L, W / 2, 20, 14, '#ffffff', 'center', '800');
    // taps left
    TA.text(ctx, 'TAP', W - 18 - tpl.taps * 18, 20, 10, '#8f9ac6', 'right', '800');
    for (var tp = 0; tp < tpl.taps; tp++) {
      var cx = W - 18 - tp * 18, live = tp < S.tapsLeft;
      if (live) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, 20, 16, '#ffffff', 0.5); ctx.restore(); }
      ctx.strokeStyle = live ? '#ffffff' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, 20, 6, 0, 6.283); ctx.stroke();
      if (live) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, 20, 2.5, 0, 6.283); ctx.fill(); }
    }
    // progress toward the target, out of every orb that can pop
    var bx = 16, by = 38, bw = W - 32, bh = 16, max = tpl.max, f = C(S.levelPops / max, 0, 1), tx = bx + bw * tpl.target / max;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, bh, 8); ctx.fill();
    if (f > 0) {
      var fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (S.met) { fg.addColorStop(0, '#ffb347'); fg.addColorStop(1, '#ffe27a'); } else { fg.addColorStop(0, '#5ab8ff'); fg.addColorStop(1, '#7df9ff'); }
      ctx.fillStyle = fg; TA.rrect(ctx, bx, by, Math.max(bh, bw * f), bh, 8); ctx.fill();
    }
    ctx.fillStyle = S.met ? '#ffe27a' : '#ffffff';
    ctx.fillRect(tx - 1.5, by - 5, 3, 6); ctx.fillRect(tx - 1.5, by + bh - 1, 3, 6);
    ctx.font = '800 11px system-ui, -apple-system, Segoe UI, sans-serif';
    var label = S.met ? (S.levelPops >= max ? 'Everything popped!' : S.levelPops + ' popped, target met') : S.levelPops + ' of ' + tpl.target + ' to pop';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,6,15,0.8)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(label, W / 2, by + bh / 2 + 0.5);
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, W / 2, by + bh / 2 + 0.5);
  }

  function counterColor(n) { return n >= 40 ? '#ff7ad9' : n >= 25 ? '#ffd166' : n >= 12 ? '#7df9ff' : '#ffffff'; }

  /* the chain counter: a big number behind the action that grows with the chain */
  function drawCounter(g, ctx) {
    var ch = S.chain;
    if (!ch || ch.n < 2 || g.state() !== 'play') return;
    var a = S.phase === 'chain' ? 1 : C(1 - (S.chainShowT - 0.5) / 0.6, 0, 1);
    if (S.phase === 'result') a = 0;
    if (a <= 0) return;
    var p = S.counterPulse || 0, size = Math.round((70 + Math.min(120, ch.n * 2.4)) * (1 + 0.12 * p));
    var y = TOP + (H - TOP) * 0.46, col = counterColor(ch.n);
    ctx.save();
    ctx.font = '900 ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = (0.2 + 0.14 * p) * a;
    ctx.fillStyle = col; ctx.fillText(String(ch.n), W / 2, y);
    ctx.globalAlpha = 0.35 * a;
    TA.text(ctx, 'CHAIN', W / 2, y + size * 0.5 + 8, 14, col, 'center', '800');
    ctx.restore();
  }

  function wrap(ctx, str, maxW, size, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    return lines;
  }

  function drawTip(g, ctx) {
    if (!S.tip || S.tipT <= 0) return;
    var a = C(S.tipT / 0.4, 0, 1) * C(S.phaseT * 3 + (S.phase === 'intro' ? 0 : 1), 0, 1);
    var lines = wrap(ctx, S.tip.text, 270, 14, '700'), h = 22 + lines.length * 18, y = H - 22 - h;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,14,40,0.9)'; TA.rrect(ctx, 20, y, W - 40, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    var demo = { type: S.tip.type === 'two' ? 'normal' : S.tip.type, r: ORB_R[S.tip.type === 'two' ? 'normal' : S.tip.type] || 8, x: 52, y: y + h / 2, col: S.tip.type === 'two' ? '#ffffff' : (S.tip.type === 'normal' ? COL.a : COL[S.tip.type]), shield: 1, id: 3, hitT: 0 };
    ctx.globalCompositeOperation = 'lighter'; drawOrbGlow(ctx, demo, 1); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; drawOrb(ctx, demo, g.t, 1);
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], 78, y + 20 + i * 18, 14, '#e8ecff', 'left', '700');
    ctx.restore();
  }

  function drawResult(g, ctx) {
    var R = S.res, k = TA.ease(S.phaseT / 0.35);
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(4,5,14,0.55)'; ctx.fillRect(0, TOP, W, H - TOP);
    var cw = 344, ch = R.full ? 318 : 292, cx = (W - cw) / 2, cy = 196 - (R.full ? 12 : 0) + (1 - k) * 30;
    ctx.fillStyle = 'rgba(16,19,48,0.96)'; TA.rrect(ctx, cx, cy, cw, ch, 18); ctx.fill();
    ctx.strokeStyle = R.win ? 'rgba(125,249,255,0.55)' : 'rgba(255,79,123,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    var title = R.over ? 'Out of lives' : R.full ? 'Full clear!' : R.win ? 'Level ' + S.tpl.L + ' clear!' : R.short === 1 ? 'So close!' : 'Short by ' + R.short;
    var y = cy + 36;
    TA.text(ctx, title, W / 2, y, 28, R.win ? (R.full ? '#ffe27a' : '#7df9ff') : '#ff6b95', 'center', '900');
    y += 30;
    TA.text(ctx, R.pops + ' popped, target ' + R.target + (R.win ? '' : (R.short === 1 ? '. Just one more!' : '')), W / 2, y, 14, '#c9d2f5', 'center', '700');
    y += 26;
    TA.text(ctx, '+' + fmt(R.pts) + ' points', W / 2, y, 18, '#ffffff', 'center', '800');
    if (R.full) { y += 24; TA.text(ctx, 'Full clear bonus +' + fmt(R.clearBonus) + (R.heart ? ', heart back' : ''), W / 2, y, 13, '#ffd166', 'center', '800'); }
    // melody of the best chain, revealed like a replay
    y += 22;
    var lb = R.best, sx = cx + 26, sw = cw - 52, sy = y, sh = 66;
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; TA.rrect(ctx, sx - 8, sy, sw + 16, sh, 10); ctx.fill();
    if (lb && lb.notes.length) {
      var dur = Math.max(0.6, lb.notes[lb.notes.length - 1].t), shown = Math.max(1, Math.floor(lb.notes.length * C((S.phaseT - 0.5) / 1.3, 0, 1)));
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5; ctx.beginPath();
      var pts = [];
      for (var i = 0; i < lb.notes.length; i++) {
        var nt = lb.notes[i], pitch = nt.i < 14 ? nt.i : 8 + (nt.i - 14) % 6;
        pts.push([sx + sw * nt.t / dur, sy + sh - 10 - (sh - 20) * pitch / 13, nt.c]);
      }
      for (i = 0; i < shown; i++) { if (i) ctx.lineTo(pts[i][0], pts[i][1]); else ctx.moveTo(pts[i][0], pts[i][1]); }
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < shown; i++) {
        glow(ctx, pts[i][0], pts[i][1], 9, pts[i][2], 0.8 * k);
        ctx.fillStyle = pts[i][2]; ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], 2.6, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    } else TA.text(ctx, 'Nothing popped that time', W / 2, sy + sh / 2, 12, '#7a84ad', 'center', '700');
    y = sy + sh + 22;
    TA.text(ctx, describe(lb), W / 2, y, 13, '#e8ecff', 'center', '700');
    y += 34;
    var foot = R.over ? '' : (R.win && !S.nextTpl && S.wantNext) ? 'Mixing the next level...' : S.phaseT > 0.7 ? (R.win ? 'Tap for level ' + (S.tpl.L + 1) : 'Tap to try this level again') : '';
    if (foot) { ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(S.phaseT * 5)); TA.text(ctx, foot, W / 2, y, 14, R.win ? '#7df9ff' : '#ffb0c4', 'center', '800'); }
    if (!R.win && !R.over) { ctx.globalAlpha = k * 0.8; TA.text(ctx, S.lives + (S.lives === 1 ? ' life' : ' lives') + ' left', W / 2, y + 22, 12, '#8f9ac6', 'center', '700'); }
    ctx.restore();
  }

  function drawTop(g, ctx) {
    ctx.restore(); // ends the camera transform started in draw()
    if (!S || !S.world) return;
    if (S.slow > 0.02) {
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(30,0,40,' + (0.55 * S.slow) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, TOP, W, H - TOP);
    }
    if (g.state() !== 'ready') drawHud(g, ctx);
    if (g.state() !== 'play') return;
    if (S.bannerT > 0 && S.phase !== 'result') {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.6) * 0.8;
      ctx.save(); ctx.globalAlpha = a;
      TA.text(ctx, S.banner, W / 2, H * 0.4, Math.round(34 * sc), '#ffffff', 'center', '900');
      TA.text(ctx, S.sub, W / 2, H * 0.4 + 34, 17, '#7df9ff', 'center', '800');
      ctx.restore();
    }
    if (S.phase === 'aim' && !S.taught && S.bannerT <= 0) {
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(g.t * 4);
      TA.text(ctx, 'Tap anywhere to set off a blast', W / 2, H * 0.4, 18, '#ffffff', 'center', '800');
      ctx.globalAlpha = 1;
    }
    drawTip(g, ctx);
    if (S.phase === 'result') drawResult(g, ctx);
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__chainpop = function () { return S; };
    window.__chainpopCore = { makeWorld: makeWorld, cloneWorld: cloneWorld, stepWorld: stepWorld, simTap: simTap, bestTap: bestTap, candidates: candidates, Planner: Planner, levelParams: levelParams, DT: DT, TOP: TOP, SPEC: SPEC, tune: function (f) { TUNE = f; } };
  }
  TA.run({
    slug: 'chain-pop', width: W, height: H, maxScale: 1.25,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Levels keep getting harder. Three lives, and a full clear wins one back.' },
      { id: 'daily', label: "Today's run", hint: 'Same levels for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onPause: function () { S.aimDown = null; },
    down: function (g, p, e) {
      if (S.phase === 'result') { continueOn(g); return; }
      S.aimDown = { x: p.x, y: p.y };
      S.cross.kb = false; S.cross.vis = !!(e && e.pointerType === 'mouse');
    },
    move: function (g, p, dx, dy, e) {
      if (S.aimDown) { S.aimDown.x = p.x; S.aimDown.y = p.y; }
      if (e && e.pointerType === 'mouse') { S.cross.x = p.x; S.cross.y = p.y; S.cross.vis = true; S.cross.kb = false; }
    },
    up: function (g, p, info, e) {
      if (!S.aimDown) return;
      S.aimDown = null;
      if (e && e.pointerType === 'mouse') { S.cross.x = p.x; S.cross.y = p.y; S.cross.vis = true; }
      if (!tap(g, p.x, p.y) && S.phase !== 'result' && S.tapsLeft > 0) g.sfx('miss');
    },
    key: function (g, k) {
      if (S.phase === 'result') { if (k === 'Space' || k === 'Enter') continueOn(g); return; }
      if (k === 'Space' || k === 'Enter') {
        S.cross.vis = true; S.cross.kb = true;
        if (!tap(g, S.cross.x, S.cross.y) && S.tapsLeft > 0) g.sfx('miss');
      }
    }
  });
})();
