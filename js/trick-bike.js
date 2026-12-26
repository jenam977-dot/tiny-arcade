/* Dune Flip — a side-view dirt bike game on glowing desert dunes at night.
   One control: hold to lean back and throttle, let go to lean forward and
   coast. Press and hold again in the air to spin a backflip; let go and the
   bike levels itself once it is nearly round. Land with the wheels level for
   a clean landing (a perfect one boosts you); land on your head and you lose
   one of three helmets. Each extra flip doubles the jump's points.
   Eight tracks, each with a finish flag and a trick target, bring in one new
   thing at a time: big ramps, gaps, rocks, speed pads, a loop, a moving
   platform, then the Grand Canyon jump. Encore tracks go on after.
   Every track is ridden by a reference rider at build time with the same
   step function the game uses: a track whose safe line crashes is rebuilt,
   and the trick target is set between the safe line's score and a one-flip
   line's score, so every target can be reached. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2, SLUG = 'trick-bike';
  var G = 980, THR = 400, VMAX = 600, DRAG = 0.1, ROLL = 8, VMIN = 85, PADV = 860, SPIN = 8.4, HR = 18, DT = 1 / 120;
  var COL = { bg0: '#080A12', bg1: '#111522', vio: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#f4f1ff' };
  var FINAL = 8;
  var STAGES = [
    { name: 'Moonrise Dunes', acc: COL.cyan, acc2: COL.vio, f: 0 },
    { name: 'Big Air Basin', acc: COL.vio, acc2: COL.pink, f: 0.2 },
    { name: 'Gap Ridge', acc: COL.pink, acc2: COL.gold, f: 0.35 },
    { name: 'Rock Garden', acc: COL.gold, acc2: COL.pink, f: 0.3 },
    { name: 'Boost Flats', acc: COL.green, acc2: COL.cyan, f: 0.4 },
    { name: 'Loop Oasis', acc: COL.blue, acc2: COL.green, f: 0.42 },
    { name: 'Drift Mesa', acc: COL.pink, acc2: COL.vio, f: 0.34 },
    { name: 'Grand Canyon', acc: COL.gold, acc2: COL.cyan, f: 0.38 }
  ];
  var INTRO = {
    ramp: ['RAMP', 'Keep holding off the ramp. In the air, land with both wheels level.'],
    big: ['BIG RAMP', 'Big air: press and hold in the air to backflip. Let go to land.'],
    gap: ['GAP', 'Hold to keep your speed up and fly across.'],
    rocks: ['ROCKS', 'Hold to pop a wheelie over them. Let go and they trip you.'],
    pad: ['SPEED PAD', 'A big boost: huge air, time for two flips.'],
    loop: ['LOOP', 'The pad carries you round. Sit tight!'],
    plat: ['MOVING PLATFORM', 'Hold off the ramp, land on it and ride off the end.'],
    canyon: ['GRAND CANYON', 'The final jump. Two flips if you dare!']
  };
  var ICOL = { ramp: COL.cyan, big: COL.vio, gap: COL.pink, rocks: COL.gold, pad: COL.green, loop: COL.blue, plat: COL.pink, canyon: COL.gold };

  var S = null, clock = 0;
  var stars = [];
  (function () { var r = TA.rng(91); for (var i = 0; i < 90; i++) stars.push({ x: r() * W, y: r() * H * 0.62, s: 0.5 + r() * 1.5, p: r() * TAU }); })();

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function mesaTop(cell) { var hh = hash(cell); return hh < 0.3 ? 0.06 : 0.45 + 0.55 * hash(cell + 17); }
  function hash(n) { var s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }
  function wrap(a) { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; }
  function plays() { return TA.store.get('tinyarcade_plays_' + SLUG, 0) || 0; }
  function stageInfo(n) {
    if (n <= FINAL) return STAGES[n - 1];
    var k = n - FINAL, pal = [STAGES[0], STAGES[1], STAGES[4], STAGES[2], STAGES[5], STAGES[3]][(k - 1) % 6];
    var nm = ['Starfall Run', 'Ember Wastes', 'Glass Dunes', 'Comet Ridge', 'Mirage Way', 'Aurora Flats'][(k - 1) % 6] + (k > 6 ? ' ' + ['', 'II', 'III', 'IV', 'V'][Math.min(4, Math.floor((k - 1) / 6))] : '');
    return { name: nm, acc: pal.acc, acc2: pal.acc2, f: Math.min(0.85, 0.46 + 0.05 * k) };
  }
  function stageLabel(n) { return n <= FINAL ? n + '/' + FINAL : 'E' + (n - FINAL); }

  /* ---------- track builder ---------- */
  function TB(r) {
    this.r = r; this.px = [-1600, -800, 0]; this.py = [0, 0, 0]; this.x = 0; this.y = 0;
    this.gaps = []; this.rocks = []; this.pads = []; this.loops = []; this.plats = []; this.cps = []; this.feats = []; this.posts = [];
  }
  TB.prototype.pt = function (x, y) { this.px.push(x); this.py.push(y); this.x = x; this.y = y; };
  TB.prototype.v = function (a, b) { return a + (b - a) * this.r(); };
  TB.prototype.flat = function (len) { var n = Math.max(1, Math.ceil(len / 40)), x0 = this.x; for (var i = 1; i <= n; i++) this.pt(x0 + len * i / n, this.y); };
  TB.prototype.dune = function (len, h) {
    var n = Math.ceil(len / 12), x0 = this.x, y0 = this.y;
    for (var i = 1; i <= n; i++) { var t = i / n; this.pt(x0 + len * t, y0 - h * (1 - Math.cos(TAU * t)) / 2); }
  };
  TB.prototype.slope = function (len, dh) {
    var n = Math.ceil(len / 12), x0 = this.x, y0 = this.y;
    for (var i = 1; i <= n; i++) { var t = i / n; this.pt(x0 + len * t, y0 + dh * (1 - Math.cos(Math.PI * t)) / 2); }
  };
  TB.prototype.kick = function (len, h) {
    var n = Math.ceil(len / 10), x0 = this.x, y0 = this.y;
    for (var i = 1; i <= n; i++) { var t = i / n; this.pt(x0 + len * t, y0 - h * t * t); }
  };
  TB.prototype.land = function (len, dh) {
    var n = Math.ceil(len / 12), x0 = this.x, y0 = this.y;
    for (var i = 1; i <= n; i++) { var t = i / n; this.pt(x0 + len * t, y0 + dh * (1 - (1 - t) * (1 - t))); }
  };
  TB.prototype.gap = function (len, dy) {
    var x0 = this.x, y0 = this.y;
    this.gaps.push({ x0: x0, x1: x0 + len, y0: y0, y1: y0 + dy, floor: Math.max(y0, y0 + dy) + 260 });
    this.pt(x0 + len, y0 + dy);
  };
  TB.prototype.cp = function (s) { this.cps.push({ x: this.x + 4, s: s || VMAX }); };
  TB.prototype.feat = function (type) { this.feats.push({ x: this.x, type: type }); };
  TB.prototype.rock = function () { this.rocks.push({ x: this.x, y: this.y, k: this.rocks.length }); };
  TB.prototype.pad = function (v) { this.pads.push({ x: this.x + 20, y: this.y, v: v || PADV }); this.flat(60); };

  /* pieces: each starts on flat ground with a checkpoint */
  function pDunes(B, n, hMax) {
    B.flat(B.v(80, 140)); B.cp();
    for (var i = 0; i < n; i++) { B.dune(B.v(300, 460), B.v(24, hMax || 60)); B.flat(B.v(20, 80)); }
  }
  var RAMPS = [[150, 44, 260, 110], [190, 72, 340, 185], [235, 112, 460, 280]];
  function pRamp(B, sz, opt) {
    opt = opt || {};
    B.flat(B.v(130, 200)); B.cp();
    var d = RAMPS[sz], k = B.v(0.94, 1.06);
    if (opt.feat !== false) B.feat(sz === 2 ? 'big' : 'ramp');
    B.kick(d[0] * k, d[1] * k); B.land(d[2] * k, d[3] * k);
    B.flat(opt.rocks ? 90 : 160);
    if (opt.rocks) { for (var i = 0; i < opt.rocks; i++) { B.rock(); B.flat(B.v(110, 150)); } }
  }
  function pGap(B, w, sz, opt) {
    opt = opt || {};
    B.flat(B.v(230, 290)); B.cp();
    if (opt.feat !== false) B.feat('gap');
    var big = sz === 2;
    B.kick(big ? 230 : 195, big ? 104 : 76); B.gap(w, big ? 70 : 46); B.land(big ? 440 : 380, big ? 260 : 190);
    B.flat(opt.rocks ? 90 : 160);
    if (opt.rocks) { for (var i = 0; i < opt.rocks; i++) { B.rock(); B.flat(B.v(110, 150)); } }
  }
  function pRocks(B, n) {
    B.flat(B.v(60, 110)); B.cp(); B.feat('rocks');
    for (var i = 0; i < n; i++) { B.flat(B.v(120, 170)); B.rock(); }
    B.flat(160);
  }
  function pPadRamp(B, opt) {
    opt = opt || {};
    B.flat(B.v(150, 200)); B.cp();
    if (opt.feat !== false) B.feat('pad');
    B.flat(40); B.pad(); B.flat(110);
    if (opt.gap) { B.kick(250, 120); B.gap(opt.gap, 120); B.land(560, 380); }
    else { B.kick(255, 125); B.land(600, 400); }
    B.flat(170);
  }
  function pLoop(B, opt) {
    opt = opt || {};
    B.flat(B.v(140, 190)); B.cp();
    if (opt.feat !== false) B.feat('loop');
    B.pad(); B.flat(150);
    var R = 100, D = 190;
    B.loops.push({ x0: B.x, y0: B.y, R: R, D: D });
    B.flat(D); B.flat(200);
  }
  function pPlat(B, opt) {
    opt = opt || {};
    B.flat(B.v(150, 200)); B.cp();
    if (opt.feat !== false) B.feat('plat');
    B.kick(185, 66);
    var lipY = B.y, g1 = opt.g1 || 150, pw = opt.pw || 270, amp = opt.amp || 42;
    var base = lipY + 70 + amp;
    B.plats.push({ x: B.x + g1, w: pw, y: base, amp: amp, per: opt.per || 3.6, ph: B.v(0, TAU), k: B.plats.length });
    B.gap(g1 + pw, base + amp + 60 - lipY);
    B.land(320, 160); B.flat(160);
  }
  function pCanyon(B) {
    B.flat(220); B.cp(); B.feat('canyon');
    B.pad(1000); B.flat(80); B.pad(1000); B.flat(80);
    B.kick(300, 150);
    B.canyon = { x0: B.x };
    B.gap(560, 240);
    B.canyon.x1 = B.x;
    B.land(920, 640); B.flat(200);
  }
  function finishTrack(B) {
    B.flat(260); B.finishX = B.x + 40; B.flat(1700);
  }

  function layout(stage, B) {
    var r = B.r;
    B.flat(300);
    switch (stage) {
      case 1:
        pDunes(B, 1, 40); pRamp(B, 0); pDunes(B, 1, 45); pRamp(B, 0, { feat: false }); pDunes(B, 2, 55);
        pRamp(B, 1, { feat: false }); pDunes(B, 1, 50); pRamp(B, 1, { feat: false }); break;
      case 2:
        pRamp(B, 1, { feat: false }); pDunes(B, 1, 50); pRamp(B, 2); pDunes(B, 1, 60); pRamp(B, 1, { feat: false });
        pRamp(B, 2, { feat: false }); pDunes(B, 1, 55); pRamp(B, 2, { feat: false }); break;
      case 3:
        pRamp(B, 1, { feat: false }); pGap(B, 150, 1); pDunes(B, 1, 50); pRamp(B, 2, { feat: false });
        pGap(B, 210, 1, { feat: false }); pDunes(B, 1, 60); pGap(B, 260, 2, { feat: false }); pRamp(B, 2, { feat: false }); break;
      case 4:
        pDunes(B, 1, 45); pRocks(B, 3); pRamp(B, 1, { feat: false, rocks: 2 }); pGap(B, 200, 1, { feat: false, rocks: 1 });
        pDunes(B, 1, 55); pRamp(B, 2, { feat: false, rocks: 2 }); pGap(B, 250, 2, { feat: false, rocks: 2 }); break;
      case 5:
        pRamp(B, 1, { feat: false }); pPadRamp(B); pDunes(B, 1, 55); pRamp(B, 2, { feat: false, rocks: 1 });
        pPadRamp(B, { feat: false, gap: 300 }); pRocks(B, 2); pPadRamp(B, { feat: false }); break;
      case 6:
        pDunes(B, 1, 45); pLoop(B); pRamp(B, 2, { feat: false, rocks: 1 }); pGap(B, 230, 1, { feat: false });
        pLoop(B, { feat: false }); pPadRamp(B, { feat: false }); pRocks(B, 2); pRamp(B, 2, { feat: false }); break;
      case 7:
        pRamp(B, 1, { feat: false }); pPlat(B); pDunes(B, 1, 55); pRamp(B, 2, { feat: false, rocks: 1 });
        pPlat(B, { feat: false, per: 3.1 }); pGap(B, 240, 2, { feat: false, rocks: 1 }); pPadRamp(B, { feat: false }); pPlat(B, { feat: false, per: 2.8, amp: 50 }); break;
      case 8:
        pRamp(B, 1, { feat: false }); pGap(B, 230, 1, { feat: false, rocks: 1 }); pLoop(B, { feat: false }); pPlat(B, { feat: false, per: 3 });
        pDunes(B, 1, 50); pRamp(B, 2, { feat: false, rocks: 2 }); pCanyon(B); break;
      default: {
        var k = stage - FINAL, n = 6 + Math.min(6, k), wide = Math.min(140, k * 20), last = '';
        var pool = ['dunes', 'ramp', 'big', 'gap', 'biggap', 'rocks', 'pad', 'padgap', 'loop', 'plat'];
        for (var i = 0; i < n; i++) {
          var p = r.pick(pool); if (p === last) p = r.pick(pool); last = p;
          var rk = r() < 0.4 + k * 0.05 ? r.int(1, 2) : 0;
          if (p === 'dunes') pDunes(B, r.int(1, 2), 60);
          else if (p === 'ramp') pRamp(B, 1, { feat: false, rocks: rk });
          else if (p === 'big') pRamp(B, 2, { feat: false, rocks: rk });
          else if (p === 'gap') pGap(B, Math.min(225, 160 + k * 8 + r() * 30), 1, { feat: false, rocks: rk });
          else if (p === 'biggap') pGap(B, Math.min(245, 200 + k * 6 + r() * 30), 2, { feat: false, rocks: rk });
          else if (p === 'rocks') pRocks(B, r.int(2, 4));
          else if (p === 'pad') pPadRamp(B, { feat: false });
          else if (p === 'padgap') pPadRamp(B, { feat: false, gap: 280 + wide * 1.4 });
          else if (p === 'loop') pLoop(B, { feat: false });
          else pPlat(B, { feat: false, per: Math.max(2.8, 3.4 - k * 0.08), amp: Math.min(50, 40 + k * 2), pw: Math.max(230, 270 - k * 5) });
        }
        if (k % 3 === 0) pCanyon(B);
      }
    }
    finishTrack(B);
    for (var x = 400; x < B.finishX; x += 520) B.posts.push(x);
  }

  function buildRaw(stage, seed) {
    var B = new TB(TA.rng(seed));
    layout(stage, B);
    var minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < B.py.length; i++) { minY = Math.min(minY, B.py[i]); maxY = Math.max(maxY, B.py[i]); }
    return {
      stage: stage, seed: seed, px: B.px, py: B.py, gaps: B.gaps, rocks: B.rocks, pads: B.pads, loops: B.loops, plats: B.plats,
      startS: stage === 1 ? 140 : 480, cps: B.cps.length ? B.cps : [{ x: 80, s: 300 }], feats: B.feats, posts: B.posts, finishX: B.finishX, endX: B.x, canyon: B.canyon || null,
      minY: minY, maxY: maxY, target: 0, safe: 0, flip: 0
    };
  }
  /* Build a track and prove it: the safe line (hold on the ground, never flip)
     must finish without a crash from the start, from every checkpoint, and
     with the platforms in any phase; then the one-flip line sets the top of
     the target. A track that fails is built again from the next seed. */
  function buildTrack(stage, seed) {
    var trk = null;
    for (var a = 0; a < 6; a++) {
      trk = buildRaw(stage, seed + a * 104729);
      var safe = simulate(trk, 'safe', {}), ok = safe.finished && safe.crashes === 0;
      /* a respawn at any checkpoint must get through the next piece too,
         with any platform in any phase */
      for (var ci = 0; ci < trk.cps.length && ok; ci++) {
        var cx0 = trk.cps[ci].x, cx1 = ci + 1 < trk.cps.length ? trk.cps[ci + 1].x + 60 : trk.finishX + 10;
        var hasPlat = trk.plats.some(function (p) { return p.x > cx0 && p.x < cx1; });
        for (var ph = 0; ph < (hasPlat ? 3.6 : 0.1) && ok; ph += 0.6) {
          var s2 = simulate(trk, 'safe', { cp: ci, t0: ph, stopOnCrash: true, untilX: cx1 });
          ok = s2.crashes === 0;
        }
      }
      if (ok) {
        var flip = simulate(trk, 'flip', {});
        trk.safe = safe.score; trk.flip = Math.max(flip.score, safe.score);
        var f = stageInfo(stage).f;
        trk.target = Math.max(100, Math.round((stage === 1 ? safe.score * 0.6 : safe.score + f * (trk.flip - safe.score)) / 50) * 50);
        trk.tries = a + 1;
        return trk;
      }
    }
    trk.target = 100; trk.tries = 7; trk.unproven = true;
    return trk;
  }

  /* ---------- terrain queries ---------- */
  function platY(p, t) { return p.y + p.amp * Math.sin(TAU * t / p.per + p.ph); }
  function seg(trk, x) {
    var px = trk.px, lo = 0, hi = px.length - 1;
    if (x <= px[0]) return 0;
    if (x >= px[hi]) return hi - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (px[m] <= x) lo = m; else hi = m; }
    return lo;
  }
  function groundAt(trk, x, t) {
    var i;
    for (i = 0; i < trk.plats.length; i++) { var p = trk.plats[i]; if (x >= p.x && x <= p.x + p.w) return { y: platY(p, t), a: 0, plat: p }; }
    for (i = 0; i < trk.gaps.length; i++) { var gp = trk.gaps[i]; if (x > gp.x0 && x < gp.x1) return null; }
    i = seg(trk, x);
    var x0 = trk.px[i], x1 = trk.px[i + 1], y0 = trk.py[i], y1 = trk.py[i + 1];
    var u = C((x - x0) / (x1 - x0), 0, 1);
    return { y: y0 + (y1 - y0) * u, a: Math.atan2(y1 - y0, x1 - x0), plat: null };
  }
  function gapAt(trk, x) { for (var i = 0; i < trk.gaps.length; i++) { var gp = trk.gaps[i]; if (x > gp.x0 && x < gp.x1) return gp; } return null; }

  /* ---------- bike physics (shared by the game, the bots and the proofs) ---------- */
  function newBike(trk, x, s, t) {
    var gr = groundAt(trk, x, t || 0) || { y: 0, a: 0 };
    var b = { cx: x, cy: gr.y, x: x, y: gr.y - HR, vx: 0, vy: 0, s: s, th: gr.a, w: 0, ground: true, loop: null, phi: 0, sEntry: 0,
      air: 0, rotSpin: 0, time: t || 0, hold: false, pressT: -9, spinArmed: false, wheel: 0, ri: 0, pi: 0, li: 0, finished: false, launchA: 0, peakUp: 0 };
    syncCom(b, gr.a);
    skipTo(b, trk, x);
    return b;
  }
  function syncCom(b, a) { b.x = b.cx + HR * Math.sin(a); b.y = b.cy - HR * Math.cos(a); }
  function skipTo(b, trk, x) {
    b.ri = 0; while (b.ri < trk.rocks.length && trk.rocks[b.ri].x <= x) b.ri++;
    b.pi = 0; while (b.pi < trk.pads.length && trk.pads[b.pi].x <= x) b.pi++;
    b.li = 0; while (b.li < trk.loops.length && trk.loops[b.li].x0 <= x) b.li++;
  }
  function press(b) { if (b.hold) return; b.hold = true; b.pressT = b.time; if (!b.ground && !b.loop) b.spinArmed = true; }
  function release(b) { b.hold = false; b.spinArmed = false; }
  function takeoff(b, a, vy) {
    b.ground = false; b.lvN = 0; b.padBoost = 0; b.lastCx = b.cx; b.vx = b.s * Math.cos(a); b.vy = vy; b.air = 0; b.rotSpin = 0; b.w = 0; b.launchA = a; b.peakUp = 0;
    b.spinArmed = b.hold && a < -0.15 && b.time - b.pressT < 0.14;
    syncCom(b, a);
  }
  function step(b, trk, dt, ev) {
    b.time += dt;
    if (b.loop) return stepLoop(b, trk, dt, ev);
    if (b.ground) {
      var gr = groundAt(trk, b.cx, b.time);
      if (!gr) { takeoff(b, b.th, b.s * Math.sin(b.th)); return; }
      var a = gr.a;
      var acc = G * Math.sin(a) - DRAG * b.s - ROLL;
      if (b.hold) acc += THR * C((VMAX - b.s) / 140, 0, 1);
      b.s = C(b.s + acc * dt, VMIN, 1000);
      var nx = b.cx + b.s * Math.cos(a) * dt, vy = b.s * Math.sin(a);
      var yb = b.cy + vy * dt + 0.5 * G * dt * dt;
      b.wheel += b.s * dt / 11;
      /* things on the ground between here and nx */
      var trk2 = trk;
      while (b.pi < trk2.pads.length && trk2.pads[b.pi].x <= nx) { if (trk2.pads[b.pi].x > b.cx - 1) { b.s = Math.max(b.s, trk2.pads[b.pi].v); if (ev.pad) ev.pad(trk2.pads[b.pi]); } b.pi++; }
      if (b.li < trk2.loops.length && trk2.loops[b.li].x0 <= nx) {
        var L = trk2.loops[b.li]; b.li++;
        b.loop = L; b.phi = 0; b.sEntry = Math.max(b.s, Math.sqrt(5.3 * G * L.R)); b.cx = L.x0; b.cy = L.y0;
        if (ev.loopStart) ev.loopStart(L);
        return;
      }
      if (b.ri < trk2.rocks.length && trk2.rocks[b.ri].x <= nx) {
        var rk = trk2.rocks[b.ri]; b.ri++;
        if (b.hold) {
          b.cx = nx; b.cy = groundAt(trk, nx, b.time).y; b.s = Math.max(b.s, 180);
          takeoff(b, 0, -250); b.th = -0.25; if (ev.rock) ev.rock(true, rk);
          return;
        }
        b.s = Math.max(Math.min(b.s, 260), b.s * 0.6); if (ev.rock) ev.rock(false, rk);
      }
      if (!b.finished && nx >= trk.finishX) { b.finished = true; if (ev.finish) ev.finish(); }
      var ng = groundAt(trk, nx, b.time);
      var stick = ng && (ng.plat ? Math.abs(ng.y - yb) < 8 : ng.y <= yb + 0.35);
      if (!stick) { b.cx = nx; b.cy = yb; takeoff(b, a, vy); return; }
      b.cx = nx; b.cy = ng.y; b.th = ng.a; syncCom(b, ng.a);
      return;
    }
    /* in the air */
    b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.air += dt; b.wheel += 0.3;
    b.peakUp = Math.max(b.peakUp, -b.vy);
    var spinning = b.hold && b.spinArmed;
    if (spinning) b.w += (-SPIN - b.w) * Math.min(1, 16 * dt);
    else b.w *= Math.exp(-10 * dt);
    b.th += b.w * dt; b.rotSpin += b.w * dt;
    if (!spinning) {
      var tgt = levelTarget(b, trk), d = wrap(tgt - b.th);
      if (Math.abs(d) < 1.6) b.th += d * Math.min(1, (b.lvT < 0.35 ? 7 : 4.5) * dt);
    }
    if (!b.finished && b.x >= trk.finishX) { b.finished = true; if (ev.finish) ev.finish(); }
    /* things passed in the air: rocks and loops are flown over; a pad just
       under the wheels still boosts */
    while (b.ri < trk.rocks.length && trk.rocks[b.ri].x <= b.x) b.ri++;
    while (b.li < trk.loops.length && trk.loops[b.li].x0 <= b.x) b.li++;
    while (b.pi < trk.pads.length && trk.pads[b.pi].x <= b.x) {
      var pdA = trk.pads[b.pi]; b.pi++;
      b.padBoost = pdA.v; if (ev.pad) ev.pad(pdA);
    }
    /* the wheels' contact point (or the helmet, upside down) */
    var qx = b.x - HR * Math.sin(b.th), qy = b.y + HR * Math.cos(b.th);
    if (Math.cos(b.th) < 0.3) { qx = b.x; qy = b.y + HR * Math.max(0.6, Math.abs(Math.cos(b.th))); }
    var g2 = groundAt(trk, qx, b.time);
    if (g2) {
      var bottom = qy;
      if (bottom >= g2.y) {
        var pen = bottom - g2.y;
        if (pen > 30 + Math.abs(b.vy) * dt * 1.6) { if (ev.crash) ev.crash('wall', b); return; }
        land(b, trk, g2, ev);
      }
    } else {
      var gp = gapAt(trk, b.x);
      if (gp && b.y > gp.floor) { if (ev.crash) ev.crash('gap', b); }
    }
  }
  /* where will the bike come down? a quick ballistic look-ahead (cached
     for a few steps) gives the slope it should level to */
  function predictLand(b, trk) {
    var x = b.x, y = b.y, vx = b.vx, vy = b.vy, t = b.time, h = 0.04;
    for (var i = 0; i < 70; i++) {
      vy += G * h; x += vx * h; y += vy * h; t += h;
      var gr = groundAt(trk, x, t);
      if (gr && y + HR >= gr.y) { if (y + HR - gr.y > 40 + vy * h) return null; return { a: gr.a, tl: (i + 1) * h }; }
    }
    return null;
  }
  function levelTarget(b, trk) {
    if (trk) {
      if (!(b.lvN > 0)) { b.lvN = 6; var pr = predictLand(b, trk); b.lvA = pr ? pr.a : null; b.lvT = pr ? pr.tl : 9; }
      else { b.lvN--; b.lvT -= DT; }
      if (b.lvA != null) return b.lvA;
    }
    return C(Math.atan2(b.vy, Math.max(60, b.vx)), -0.7, 0.8);
  }
  function quality(diff) { return diff > 1.85 ? 'crash' : diff > 0.6 ? 'sloppy' : diff < 0.2 ? 'perfect' : 'clean'; }
  function land(b, trk, gr, ev) {
    var a = gr.a, diff = Math.abs(wrap(b.th - a)), q = quality(diff);
    var flips = Math.max(0, Math.floor(-b.rotSpin / TAU + 0.42));
    var info = { air: b.air, flips: flips, q: q, plat: gr.plat, diff: diff };
    if (q === 'crash') { if (ev.crash) ev.crash('head', b, info); return; }
    var s = b.vx * Math.cos(a) + b.vy * Math.sin(a);
    if (q === 'sloppy') s *= 0.6;
    if (q === 'perfect') s = Math.min(s * 1.06 + 50, 820);
    b.ground = true; b.s = C(Math.max(s, b.padBoost || 0), VMIN, 1000); b.padBoost = 0;
    var cx = b.x - HR * Math.sin(a), g3 = groundAt(trk, cx, b.time);
    if (g3 && Math.abs(g3.y - gr.y) < 30) { b.cx = cx; b.cy = g3.y; } else { b.cx = b.x; b.cy = gr.y; }
    if (b.cx < b.lastCx) { b.cx = b.lastCx; var g4 = groundAt(trk, b.cx, b.time); if (g4) b.cy = g4.y; }
    b.th = a; b.w = 0; b.spinArmed = false; syncCom(b, a);
    if (ev.land) ev.land(info, b);
    b.air = 0; b.rotSpin = 0;
  }
  function loopPoint(L, phi) {
    var k = L.D / TAU;
    return { x: L.x0 + L.R * Math.sin(phi) + k * phi, y: L.y0 - L.R * (1 - Math.cos(phi)), a: Math.atan2(-L.R * Math.sin(phi), L.R * Math.cos(phi) + k) };
  }
  function stepLoop(b, trk, dt, ev) {
    var L = b.loop, k = L.D / TAU;
    var h = L.R * (1 - Math.cos(b.phi));
    var v = Math.sqrt(Math.max(b.sEntry * b.sEntry - 2 * G * h, G * L.R * 1.2));
    var dx = L.R * Math.cos(b.phi) + k, dy = -L.R * Math.sin(b.phi);
    b.phi += v / Math.hypot(dx, dy) * dt; b.s = v; b.wheel += v * dt / 11;
    if (b.phi >= TAU) {
      b.loop = null; b.cx = L.x0 + L.D; b.cy = L.y0; b.s = b.sEntry; b.th = 0; syncCom(b, 0);
      if (ev.loopDone) ev.loopDone(L);
      return;
    }
    var p = loopPoint(L, b.phi);
    b.cx = p.x; b.cy = p.y; b.th = p.a; syncCom(b, p.a);
  }

  /* ---------- scoring (shared) ---------- */
  function landPts(info, chain) {
    if (info.q === 'crash') return { pts: 0, chain: 0, base: 0, fp: 0 };
    var base = info.air >= 0.45 ? Math.round(info.air * 12) * 10 : 0;
    if (info.q === 'sloppy') return { pts: Math.round(base * 0.5 / 5) * 5, chain: 0, base: base, fp: 0 };
    var fp = info.flips ? 300 * Math.pow(2, info.flips - 1) : 0;
    var mul = 1 + 0.25 * Math.min(chain, 8);
    var pts = Math.round((base + fp) * (info.q === 'perfect' ? 1.5 : 1) * mul / 5) * 5;
    return { pts: pts, chain: (base || fp) ? chain + 1 : chain, base: base, fp: fp, mul: mul };
  }
  var ROCK_PTS = 25, LOOP_PTS = 250;

  /* ---------- planning (reference rider and bots) ---------- */
  function clone(b) { var o = {}; for (var k in b) o[k] = b[k]; return o; }
  /* From an airborne state, try spinning n flips and letting go at each
     release point; return the best plan that lands clean. */
  function plan(b, trk, maxN, minN, minWin) {
    if (b.ground || b.loop) return null;
    for (var n = maxN; n >= (minN || 1); n--) {
      var ok = [];
      for (var r = 1.3; r >= 0.05; r -= 0.1) {
        var c = clone(b), out = null, sink = { land: function (info) { out = info; }, crash: function (k, bb, info) { out = info || { q: 'crash' }; } };
        c.hold = true; c.spinArmed = true; c.pressT = c.time;
        var thr = -(TAU * n - r), guard = 0;
        while (!out && guard++ < 900) {
          if (c.hold && c.rotSpin <= thr) { c.hold = false; c.spinArmed = false; }
          step(c, trk, DT, sink);
          if (c.ground && !out) out = { q: 'none' };
        }
        if (out && (out.q === 'clean' || out.q === 'perfect') && out.flips === n) ok.push({ thr: thr, q: out.q, r: r });
      }
      if (ok.length >= (minWin || 1)) {
        var mid = ok[Math.floor(ok.length / 2)];
        return { n: n, thr: mid.thr, q: mid.q, win: ok.length, lo: ok[ok.length - 1].thr, hi: ok[0].thr };
      }
    }
    return null;
  }
  function simulate(trk, policy, opt) {
    opt = opt || {};
    var b = newBike(trk, 80, opt.s0 || trk.startS, opt.t0 || 0);
    if (opt.cp != null) { var c0 = trk.cps[opt.cp]; b = newBike(trk, c0.x, c0.s, opt.t0 || 0); }
    var score = 0, chain = 0, crashes = 0, done = false, crashed = null, t = 0, pl = null, planned = false, jumps = [], rockMiss = 0;
    var ev = {
      land: function (info) { var r = landPts(info, chain); score += r.pts; chain = r.chain; if (info.air > 0.3) jumps.push([Math.round(info.air * 100) / 100, info.flips, info.q]); },
      crash: function (k, bb) { crashes++; crashed = { k: k, x: bb.x }; if (opt.log) opt.log.push(k + '@' + Math.round(bb.x) + ' vx' + Math.round(bb.vx) + ' y' + Math.round(bb.y)); },
      rock: function (ok) { if (ok) score += ROCK_PTS; else { chain = 0; rockMiss++; } },
      loopDone: function () { score += LOOP_PTS; },
      finish: function () { done = true; }
    };
    b.hold = true;
    while (!done && t < (opt.maxT || 260)) {
      if (policy === 'flip' && !b.ground && !b.loop) {
        if (!planned && b.air > 0.03) {
          planned = true; release(b);
          pl = plan(b, trk, opt.maxFlips || 1, 1, opt.minWin || 4);
          if (pl) press(b);
        }
        if (pl && b.hold && b.rotSpin <= pl.thr) release(b);
      } else if (b.ground || b.loop) {
        if (planned) { planned = false; pl = null; }
        b.hold = true;
      }
      step(b, trk, DT, ev); t += DT;
      if (opt.untilX && b.x > opt.untilX && !crashed) { done = true; break; }
      if (crashed) {
        var cp = trk.cps[0];
        for (var i = 0; i < trk.cps.length; i++) if (trk.cps[i].x < crashed.x - 2) cp = trk.cps[i];
        b = newBike(trk, cp.x, cp.s, b.time); b.hold = true; chain = 0; crashed = null; planned = false; pl = null;
        if (crashes > 12) break;
        if (opt.stopOnCrash) break;
      }
    }
    return { score: score, crashes: crashes, finished: done, time: t, jumps: jumps, rockMiss: rockMiss };
  }

  /* ---------- sounds ---------- */
  var snd = {
    engine: function (s, hold) { TA.tone({ f: 55 + s * 0.11, f2: 48 + s * 0.1, d: 0.05, type: 'sawtooth', v: hold ? 0.03 : 0.014 }); },
    flip: function (n) { TA.tone({ f: TA.note(4 + n * 2, 392), d: 0.12, type: 'triangle', v: 0.16 }); TA.tone({ f: TA.note(7 + n * 2, 392), d: 0.14, type: 'square', v: 0.08, at: 0.05 }); },
    perfect: function () { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.1, type: 'square', v: 0.1, at: i * 0.05 }); }); },
    callout: function () { TA.tone({ f: 660, d: 0.09, type: 'triangle', v: 0.15 }); TA.tone({ f: 990, d: 0.15, type: 'triangle', v: 0.13, at: 0.09 }); },
    stage: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.3, type: 'triangle', v: 0.13, at: i * 0.1 }); }); },
    target: function () { [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s + 3, 523), d: 0.12, type: 'triangle', v: 0.14, at: i * 0.05 }); }); },
    victory: function () { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'square', v: 0.1, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.3, type: 'triangle', v: 0.1, at: i * 0.1 }); }); },
    helmet: function () { TA.tone({ f: 523, f2: 1046, d: 0.2, type: 'triangle', v: 0.16 }); TA.tone({ f: 784, d: 0.2, type: 'triangle', v: 0.1, at: 0.12 }); },
    loop: function () { TA.tone({ f: 300, f2: 900, d: 0.5, type: 'sine', v: 0.12 }); TA.tone({ noise: true, f: 500, f2: 3000, d: 0.5, v: 0.08 }); }
  };

  /* ---------- run ---------- */
  function newRun(g) {
    var seed = g.mode === 'daily' ? TA.todaySeed() * 31 + 7 : Math.floor(g.rng() * 1e9);
    S = {
      seed: seed, stage: 1, helmets: 3, phase: 'ride', phaseT: 0, stageScore: 0, chain: 0, hit: false,
      flips: 0, bestJump: 0, landings: 0, perfects: 0, won: false, seen: {}, callout: null, card: null, result: null,
      parts: [], debris: null, engineT: 0, acc: 0, cam: { x: 0, y: 0, z: 0.7 }, startNow: performance.now(),
      coach: g.mode !== 'daily' ? plays() <= 3 : plays() <= 3, newbie: plays() <= 2, spinShown: 0, lastFlipN: 0, targetHit: false
    };
    startStage(g, 1, true);
  }
  function startStage(g, n, first) {
    S.stage = n;
    S.trk = S.nextTrk && S.nextTrk.stage === n && S.nextTrk.seedBase === S.seed ? S.nextTrk : buildTrack(n, S.seed + n * 7919);
    S.trk.seedBase = S.seed; S.nextTrk = null;
    S.bike = newBike(S.trk, 80, S.trk.startS, 0); keepHold(S.bike);
    S.stageScore = 0; S.chain = 0; S.targetHit = false; S.phase = 'ride'; S.phaseT = 0; S.result = null; S.debris = null;
    S.attempt = (S.attempt && S.attemptStage === n) ? S.attempt + 1 : 1; S.attemptStage = n;
    S.card = { t: 0, dur: first ? 3.2 : 2.6 };
    S.cam.x = S.bike.x + 140; S.cam.y = S.bike.y - 40; S.cam.z = 0.72;
    S.parts.length = 0;
    g.stat('lvl', stageLabel(n));
    g.stat('helmets', S.helmets);
    if (!first) snd.stage();
  }
  /* a thumb still down from before keeps throttling the new bike */
  function keepHold(b) { if (anyHeld()) { b.hold = true; b.pressT = -9; } }
  function retryStage(g) {
    var n = S.stage;
    S.bike = newBike(S.trk, 80, S.trk.startS, 0); keepHold(S.bike);
    S.stageScore = 0; S.chain = 0; S.targetHit = false; S.phase = 'ride'; S.phaseT = 0; S.result = null; S.debris = null;
    S.card = { t: 0, dur: 2.4, retry: true };
    S.cam.x = S.bike.x + 140; S.cam.y = S.bike.y - 40;
    g.stat('helmets', S.helmets);
    snd.stage();
    S.attempt++;
    void n;
  }

  /* world particles (they scroll with the world) */
  function wp(x, y, vx, vy, color, size, life, grav) {
    if (S.parts.length > 420) S.parts.shift();
    S.parts.push({ x: x, y: y, vx: vx, vy: vy, c: color, s: size, life: life, max: life, g: grav || 0 });
  }
  function burstW(x, y, color, n, sp, size, life) {
    for (var i = 0; i < n; i++) { var a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.8); wp(x, y, Math.cos(a) * v, Math.sin(a) * v, color, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), 300); }
  }
  function dust(x, y, n, dir, color) {
    for (var i = 0; i < n; i++) wp(x + (Math.random() - 0.5) * 20, y - 2, (dir || -1) * (60 + Math.random() * 160), -40 - Math.random() * 120, color || '#c9a8ff', 2 + Math.random() * 3, 0.5 + Math.random() * 0.4, 420);
  }
  function toScreen(x, y) { var c = S.cam; return { x: (x - c.x) * c.z + W * 0.42, y: (y - c.y) * c.z + H * 0.56 }; }
  function popText(x, y, str, color, size) { var p = toScreen(x, y), hw = str.length * size * 0.37 + 10; g0.fx.text(C(p.x, hw, W - hw), C(p.y, 100, H - 60), str, color, size); }
  var g0 = null;

  /* events from the physics step, with all the feel */
  var EV = {
    land: function (info, b) {
      var g = g0, r = landPts(info, S.chain), acc = stageInfo(S.stage).acc;
      S.chain = r.chain;
      var big = info.air > 0.5;
      dust(b.cx, b.cy, big ? 14 : 5, -1);
      if (info.air > 0.3) g.sfx('land');
      if (info.q === 'sloppy') {
        if (r.pts) { g.addScore(r.pts); S.stageScore += r.pts; }
        popText(b.x, b.y - 50, 'SLOPPY' + (r.pts ? ' +' + r.pts : ''), '#c9b9ff', 16);
        if (info.flips) popText(b.x, b.y - 74, 'flip not counted', '#9a8fc9', 13);
        g.sfx('miss'); g.fx.shake(5, 0.2);
        return;
      }
      if (!r.pts) return;
      S.landings++;
      if (info.flips) { S.flips += info.flips; }
      S.bestJump = Math.max(S.bestJump, r.pts);
      g.addScore(r.pts); S.stageScore += r.pts;
      var label = info.flips === 0 ? 'LANDING' : info.flips === 1 ? 'BACKFLIP' : info.flips === 2 ? 'DOUBLE FLIP' : info.flips + 'x FLIP';
      if (!info.flips && info.q !== 'perfect') label = 'CLEAN LANDING';
      if (info.q === 'perfect') { label = 'PERFECT ' + label; S.perfects++; snd.perfect(); g.fx.ring(toScreen(b.x, b.y).x, toScreen(b.x, b.y).y, COL.gold, 70, 0.4); burstW(b.cx, b.cy - 6, COL.gold, 14, 260, 3, 0.5); }
      else g.sfx('coin', Math.min(8, S.chain));
      popText(b.x, b.y - 54, label + ' +' + r.pts, info.flips ? COL.gold : acc, info.flips ? 20 : 16);
      if (r.mul > 1) popText(b.x, b.y - 80, 'chain x' + r.mul, COL.green, 13);
      if (info.flips) { g.fx.shake(4 + info.flips * 2, 0.2); burstW(b.x, b.y, acc, 18 + info.flips * 8, 300, 3, 0.6); g.buzz(25); }
      checkTarget(g);
    },
    crash: function (kind, b) {
      if (S.phase !== 'ride' && S.phase !== 'result') return;
      var g = g0;
      S.helmets--; S.chain = 0;
      g.stat('helmets', Math.max(0, S.helmets));
      S.phase = 'crash'; S.phaseT = 0;
      S.crashKind = kind;
      S.debris = {
        rx: b.x, ry: b.y - 14, rvx: (b.vx || b.s) * 0.5, rvy: kind === 'gap' ? 80 : -320, rth: b.th, rw: -6,
        bx: b.x, by: b.y, bvx: (b.vx || b.s) * 0.35, bvy: kind === 'gap' ? 120 : -200, bth: b.th, bw: 7,
        hx: b.x, hy: b.y - 30, hvx: 120, hvy: -460, hth: 0, gap: kind === 'gap'
      };
      burstW(b.x, b.y, COL.pink, 26, 340, 3.2, 0.7);
      burstW(b.x, b.y, COL.gold, 12, 240, 2.5, 0.6);
      g.sfx('hurt'); g.sfx('boom'); g.fx.shake(12, 0.4); g.fx.flash(COL.pink, 0.28); g.buzz(90); g.fx.hitstop(0.08);
      popText(b.x, b.y - 90 / S.cam.z, kind === 'head' ? 'HEAD FIRST! -1 helmet' : kind === 'gap' ? 'IN THE GAP! -1 helmet' : 'BONK! -1 helmet', COL.pink, 18);
    },
    rock: function (ok, rk) {
      var g = g0;
      if (ok) { g.addScore(ROCK_PTS); S.stageScore += ROCK_PTS; g.sfx('jump'); popText(rk.x, rk.y - 70, 'WHEELIE +' + ROCK_PTS, COL.gold, 14); dust(rk.x, rk.y, 5, -1, COL.gold); checkTarget(g); }
      else {
        S.chain = 0; rk.hitT = 0.6;
        g.sfx('hit'); g.fx.shake(8, 0.25); g.buzz(40);
        burstW(rk.x, rk.y - 8, COL.gold, 14, 220, 2.6, 0.5);
        popText(rk.x, rk.y - 70, 'TRIPPED! hold over rocks', '#ffb38a', 15);
      }
    },
    pad: function (pd) { var g = g0; g.sfx('dash'); g.fx.shake(3, 0.15); burstW(pd.x, pd.y - 6, COL.green, 16, 280, 2.6, 0.5); popText(pd.x, pd.y - 70, 'BOOST!', COL.green, 18); },
    loopStart: function () { snd.loop(); },
    loopDone: function (L) { var g = g0; g.addScore(LOOP_PTS); S.stageScore += LOOP_PTS; g.sfx('combo', 6); popText(L.x0 + L.D, L.y0 - 90, 'LOOP +' + LOOP_PTS, COL.blue, 20); burstW(L.x0 + L.D, L.y0 - 20, COL.blue, 20, 300, 3, 0.6); checkTarget(g); },
    finish: function () { finishStage(g0); }
  };
  function checkTarget(g) {
    if (!S.targetHit && S.stageScore >= S.trk.target) {
      S.targetHit = true; snd.target();
      g.fx.text(W / 2, 112, 'TARGET REACHED!', COL.green, 20);
    }
  }

  function finishStage(g) {
    if (S.phase !== 'ride') return;
    var t = S.trk, ok = S.stageScore >= t.target;
    S.phase = 'result'; S.phaseT = 0; release(S.bike);
    if (ok) {
      var bonus = 250 + 50 * Math.min(S.stage, 12);
      g.addScore(bonus);
      var gain = S.stageScore >= t.target * 2 && S.helmets < 3;
      if (gain) { S.helmets++; g.stat('helmets', S.helmets); setTimeout(function () { snd.helmet(); }, 400); }
      S.result = { ok: true, bonus: bonus, gain: gain, score: S.stageScore, target: t.target };
      /* build the next track while the card shows */
      var run = S, nextN = S.stage + 1;
      setTimeout(function () { if (S === run && !S.nextTrk && S.stage === nextN - 1) { S.nextTrk = buildTrack(nextN, run.seed + nextN * 7919); S.nextTrk.seedBase = run.seed; } }, 120);
      var fin = S.stage === FINAL;
      S.result.dur = fin ? 4.6 : 2.9;
      if (fin) { S.won = true; snd.victory(); g.fx.flash(COL.gold, 0.3); } else g.sfx('win');
      for (var i = 0; i < (fin ? 5 : 2); i++) S.fireworks = (S.fireworks || []).concat([{ t: -i * 0.45, x: 80 + Math.random() * 240, y: 120 + Math.random() * 160, c: [COL.gold, COL.pink, COL.cyan, COL.green, COL.vio][i % 5] }]);
    } else {
      S.helmets--; g.stat('helmets', Math.max(0, S.helmets));
      S.result = { ok: false, short: t.target - S.stageScore, score: S.stageScore, target: t.target, dur: 2.9 };
      g.sfx('lose'); g.fx.shake(6, 0.3);
    }
  }

  function endRun(g) {
    S.phase = 'dead';
    var name = stageInfo(S.stage).name;
    var msg = S.won ? 'You cleared the Grand Canyon! Encore ended on ' + name + '.' : 'Out of helmets on stage ' + S.stage + ', ' + name + '.';
    if (!S.won && S.flips === 0 && S.stage >= 2) msg += ' Press again in the air to flip.';
    g.over({ title: S.won ? 'Canyon cleared!' : 'Out of helmets', message: msg, stats: [['Stage', stageLabel(S.stage)], ['Flips', S.flips], ['Best jump', S.bestJump]], delay: 700 });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    g0 = g; clock += dt;
    var b = S.bike, trk = S.trk;
    if (S.card) { S.card.t += dt; if (S.card.t > S.card.dur) S.card = null; }
    if (S.callout) { S.callout.t += dt / Math.max(0.3, g.timeScale); if (S.callout.t > 2.6) S.callout = null; }
    g.timeScale += ((S.callout && S.callout.t < 1.3 ? 0.45 : 1) - g.timeScale) * Math.min(1, dt * 8 / Math.max(0.3, g.timeScale));
    if (S.fireworks) updFireworks(g, dt);
    if (S.phase === 'ride' || S.phase === 'result') {
      /* new things are named once, just before they come into view */
      if (S.phase === 'ride') for (var i = 0; i < trk.feats.length; i++) {
        var f = trk.feats[i];
        if (!S.seen[f.type] && b.x > f.x - 560 && b.x < f.x) { S.seen[f.type] = true; S.callout = { type: f.type, t: 0 }; S.card = null; snd.callout(); break; }
      }
      S.acc += dt;
      var n = 0;
      while (S.acc >= DT && n++ < 12) {
        S.acc -= DT;
        step(b, trk, DT, EV);
        if (S.phase === 'crash') break;
        trailFx(b);
      }
      if (S.acc > DT * 4) S.acc = 0;
      b = S.bike;
      var inAir = !b.ground && !b.loop;
      if (inAir && !S.wasAir && b.launchA < -0.2 && S.phase === 'ride') { TA.tone({ noise: true, f: 700, f2: 2600, d: 0.22, v: 0.09 }); dust(b.cx, b.cy, 6, -1); }
      S.wasAir = inAir;
      /* engine note */
      S.engineT -= dt;
      if (S.engineT <= 0 && (b.ground || b.loop)) { snd.engine(b.s, b.hold); S.engineT = 0.12 - Math.min(0.06, b.s / 12000); }
      if (!b.ground && !b.loop && b.spinArmed && b.hold) {
        var nf = Math.floor(-b.rotSpin / TAU + 0.08);
        if (nf > S.lastFlipN) { S.lastFlipN = nf; snd.flip(nf); var sp = toScreen(b.x, b.y); g.fx.text(C(sp.x, 70, W - 70), C(sp.y - 64, 90, H - 60), nf === 1 ? 'FLIP!' : nf === 2 ? 'DOUBLE!' : nf + 'x!', COL.gold, 18); }
      }
      if (b.ground) S.lastFlipN = 0;
    }
    if (S.phase === 'result') {
      S.phaseT += dt;
      if (S.phaseT > S.result.dur) {
        if (S.result.ok) startStage(g, S.stage + 1, false);
        else if (S.helmets <= 0) endRun(g);
        else retryStage(g);
      }
    } else if (S.phase === 'crash') {
      S.phaseT += dt;
      updDebris(dt);
      if (S.phaseT > 1.35) {
        if (S.helmets <= 0) endRun(g);
        else {
          var cp = trk.cps[0];
          for (var k = 0; k < trk.cps.length; k++) if (trk.cps[k].x < S.debris.bx - 2) cp = trk.cps[k];
          S.bike = newBike(trk, cp.x, cp.s, b.time); keepHold(S.bike);
          S.phase = 'ride'; S.debris = null; S.chain = 0;
          g.sfx('spring');
          var p = toScreen(S.bike.x, S.bike.y);
          g.fx.text(W / 2, 150, 'BACK ON! ' + S.helmets + (S.helmets === 1 ? ' helmet left' : ' helmets left'), COL.cyan, 17);
          if (S.crashKind === 'head' && !S.tipShown) { S.tipShown = true; g.fx.text(W / 2, 176, 'Let go sooner: the bike levels itself', COL.gold, 14); }
          else if (S.crashKind === 'gap' && !S.gapTip) { S.gapTip = true; g.fx.text(W / 2, 176, 'Hold all the way to the lip', COL.gold, 14); }
          void p;
        }
      }
    }
    updCam(dt);
    updParts(dt);
    for (var r = 0; r < trk.rocks.length; r++) if (trk.rocks[r].hitT > 0) trk.rocks[r].hitT -= dt;
  }
  function trailFx(b) {
    if (Math.random() < 0.25 && (b.ground || b.loop) && b.hold) {
      var a = b.th, ex = b.x - Math.cos(a) * 26 + Math.sin(a) * 2, ey = b.y - Math.sin(a) * 26 - Math.cos(a) * 2;
      wp(ex, ey, -Math.cos(a) * 80, -Math.sin(a) * 80 - 20, Math.random() < 0.5 ? COL.pink : COL.vio, 2 + Math.random() * 2, 0.35, -60);
    }
    if (b.ground && b.s > 300 && Math.random() < 0.12) dust(b.cx - 20, b.cy, 1, -1);
    if (!b.ground && !b.loop && b.spinArmed && b.hold && Math.random() < 0.5) wp(b.x, b.y, 0, 0, stageInfo(S.stage).acc, 3, 0.3, 0);
  }
  function updCam(dt) {
    var b = S.bike, c = S.cam, tx, ty, s = b.s;
    var pit = gapAt(S.trk, S.phase === 'crash' && S.debris ? S.debris.bx : b.x), rim = pit ? Math.min(pit.y0, pit.y1) : 0;
    if (S.phase === 'crash' && S.debris) { tx = S.debris.bx + 80; ty = pit ? rim - 80 : S.debris.by - 40; }
    else if (b.loop) { tx = b.loop.x0 + b.loop.D / 2 + 40; ty = b.loop.y0 - b.loop.R - 20; }
    else { tx = b.x + 60 + Math.min(190, (b.ground ? s : Math.hypot(b.vx, b.vy)) * 0.2); ty = b.y - 50; }
    var zt = C(0.9 - (s - 150) / 650 * 0.26, 0.62, 0.9);
    if (b.loop) zt = 0.66;
    if (!b.ground && !b.loop) { var gr = groundAt(S.trk, b.x + b.vx * 0.3, b.time); var hgt = gr ? gr.y - b.y : 300; zt = Math.min(zt, C(0.9 - hgt / 1300, 0.5, 0.9)); if (gr) ty = Math.min(b.y - 40, (b.y + gr.y) / 2 - 40); }
    if (S.trk.canyon && b.x > S.trk.canyon.x0 - 300 && b.x < S.trk.canyon.x1 + 400) zt = Math.min(zt, 0.5);
    c.z += (zt - c.z) * Math.min(1, dt * 1.6);
    c.x += (tx - c.x) * Math.min(1, dt * 5);
    c.y += (ty - c.y) * Math.min(1, dt * 4);
    /* keep the bike on screen */
    var p = toScreen(b.x, b.y);
    if (p.y < 70) c.y -= (70 - p.y) / c.z;
    if (p.y > H - 90 && !(pit && b.y > rim)) c.y += (p.y - (H - 90)) / c.z;
    if (pit && (b.y > rim || S.phase === 'crash')) c.y = Math.min(c.y, rim - 40);
  }
  function updParts(dt) {
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.life -= dt;
      if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      p.vx *= Math.exp(-1.6 * dt); p.vy = p.vy * Math.exp(-1.6 * dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  function updDebris(dt) {
    var d = S.debris, trk = S.trk, b = S.bike;
    if (!d) return;
    function body(px, py, vxk, vyk, thk, wk, r) {
      d[vyk] += G * dt; d[px] += d[vxk] * dt; d[py] += d[vyk] * dt; d[thk] += d[wk] * dt;
      var gr = groundAt(trk, d[px], b.time);
      if (gr && d[py] + r > gr.y && d[py] + r - gr.y < 60) { d[py] = gr.y - r; d[vyk] *= -0.35; d[vxk] *= 0.7; d[wk] *= 0.6; }
    }
    body('rx', 'ry', 'rvx', 'rvy', 'rth', 'rw', 8);
    body('bx', 'by', 'bvx', 'bvy', 'bth', 'bw', 12);
    d.hvy += G * dt; d.hx += d.hvx * dt; d.hy += d.hvy * dt; d.hth += 9 * dt;
  }
  function updFireworks(g, dt) {
    for (var i = S.fireworks.length - 1; i >= 0; i--) {
      var f = S.fireworks[i]; f.t += dt;
      if (f.t >= 0 && !f.done) { f.done = true; g.fx.burst(f.x, f.y, f.c, 34, 260, 3, 0.9); g.fx.ring(f.x, f.y, f.c, 70, 0.5); g.sfx('pop', 4); }
      if (f.t > 1) S.fireworks.splice(i, 1);
    }
    if (!S.fireworks.length) S.fireworks = null;
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    if (!S) return;
    var info = stageInfo(S.stage), acc = info.acc, acc2 = info.acc2, c = S.cam;
    /* sky */
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#05060d'); sky.addColorStop(0.45, COL.bg1); sky.addColorStop(0.8, hexA(acc2, 0.22)); sky.addColorStop(1, COL.bg0);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i], sx = ((st.x - c.x * 0.01) % W + W) % W;
      ctx.globalAlpha = 0.35 + 0.45 * Math.sin(clock * 1.7 + st.p) * Math.sin(clock * 0.6 + st.p * 2);
      ctx.fillStyle = '#dfe6ff'; ctx.fillRect(sx, st.y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    /* moon */
    var mx = W * 0.76, my = H * 0.15;
    TA.glow(ctx, mx, my, 120, hexA(acc, 0.5), 0.35);
    ctx.fillStyle = '#f6eedb'; ctx.beginPath(); ctx.arc(mx, my, 34, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(160,140,190,0.35)';
    [[-10, -6, 7], [11, 9, 5], [6, -13, 3.5], [-4, 14, 3]].forEach(function (k) { ctx.beginPath(); ctx.arc(mx + k[0], my + k[1], k[2], 0, TAU); ctx.fill(); });
    /* far mesas and dunes (parallax) */
    farLayer(ctx, c, 0.08, H * 0.5, 70, '#121633', 0.0021, 1, true);
    farLayer(ctx, c, 0.2, H * 0.6, 60, '#231c4c', 0.0042, 2, false);
    farLayer(ctx, c, 0.38, H * 0.7, 50, '#1c2452', 0.0065, 3, false);
    /* world */
    ctx.save();
    ctx.translate(W * 0.42, H * 0.56); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y);
    var x0 = c.x - (W * 0.42) / c.z - 40, x1 = c.x + (W * 0.58) / c.z + 40, yb = c.y + (H * 0.44) / c.z + 40;
    drawTerrain(ctx, x0, x1, yb, acc, acc2);
    drawThings(ctx, x0, x1, acc, acc2);
    drawWorldParts(ctx);
    if (S.phase === 'crash' && S.debris) drawDebris(ctx);
    else drawRiderBike(ctx, S.bike, acc);
    if (S.bike && !S.bike.ground && !S.bike.loop && S.phase === 'ride') drawAirRing(ctx, S.bike, acc);
    ctx.restore();
  }
  function farLayer(ctx, c, par, base, amp, color, freq, k, mesa) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, H);
    var off = c.x * par, vy = (c.y * par * 0.3);
    for (var x = 0; x <= W + 8; x += 8) {
      var wx = (x + off) * freq;
      var y = base - vy * 0.2 + Math.sin(wx) * amp * 0.5 + Math.sin(wx * 2.3 + k) * amp * 0.25 + Math.sin(wx * 0.37 + k * 2) * amp * 0.4;
      if (mesa) {
        var u = x + off, cell = Math.floor(u / 170), f = u / 170 - cell;
        var t0 = mesaTop(cell), t1 = mesaTop(cell + 1), e = f > 0.8 ? (f - 0.8) / 0.2 : 0;
        y = base - vy * 0.2 - amp * (t0 + (t1 - t0) * e) + Math.sin(u * 0.13) * 1.5;
      }
      ctx.lineTo(x, C(y, H * 0.2, H));
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  function drawTerrain(ctx, x0, x1, yb, acc, acc2) {
    var trk = S.trk, px = trk.px, py = trk.py;
    var i0 = Math.max(0, seg(trk, x0) - 1), i1 = Math.min(px.length - 1, seg(trk, x1) + 2);
    /* break into runs at gaps */
    var runs = [], cur = [];
    for (var i = i0; i <= i1; i++) {
      cur.push(i);
      if (i < i1) { var gp = gapAt(trk, (px[i] + px[i + 1]) / 2); if (gp && px[i] <= gp.x0 + 0.5 && px[i + 1] >= gp.x1 - 0.5) { runs.push(cur); cur = []; } }
    }
    if (cur.length) runs.push(cur);
    var grad = ctx.createLinearGradient(0, trk.minY - 200, 0, trk.maxY + 600);
    grad.addColorStop(0, '#1d1840'); grad.addColorStop(0.35, '#141233'); grad.addColorStop(1, '#090a18');
    for (var r = 0; r < runs.length; r++) {
      var run = runs[r]; if (run.length < 2) continue;
      ctx.beginPath(); ctx.moveTo(px[run[0]], yb + 900);
      for (var j = 0; j < run.length; j++) ctx.lineTo(px[run[j]], py[run[j]]);
      ctx.lineTo(px[run[run.length - 1]], yb + 900); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
      /* sand ripples */
      ctx.save(); ctx.clip();
      ctx.strokeStyle = hexA(acc2, 0.13); ctx.lineWidth = 2;
      for (var k = 1; k <= 4; k++) {
        ctx.beginPath();
        for (var j2 = 0; j2 < run.length; j2++) { var q = run[j2]; var yy = py[q] + k * 26 + Math.sin(px[q] * 0.02 + k) * 4; if (j2) ctx.lineTo(px[q], yy); else ctx.moveTo(px[q], yy); }
        ctx.stroke();
      }
      ctx.restore();
      /* glowing crest */
      ctx.lineJoin = 'round';
      ctx.strokeStyle = hexA(acc, 0.25); ctx.lineWidth = 12;
      ctx.beginPath(); for (var j3 = 0; j3 < run.length; j3++) { if (j3) ctx.lineTo(px[run[j3]], py[run[j3]]); else ctx.moveTo(px[run[j3]], py[run[j3]]); } ctx.stroke();
      ctx.strokeStyle = acc; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    /* chasms: dark depth and rough rock walls */
    for (var gI = 0; gI < trk.gaps.length; gI++) {
      var gp2 = trk.gaps[gI];
      if (gp2.x1 < x0 - 40 || gp2.x0 > x1 + 40) continue;
      var top = Math.min(gp2.y0, gp2.y1), deep = yb + 900;
      var cg = ctx.createLinearGradient(0, top, 0, top + 360);
      cg.addColorStop(0, 'rgba(12,9,30,0.35)'); cg.addColorStop(0.5, 'rgba(7,6,18,0.9)'); cg.addColorStop(1, '#04050b');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.moveTo(gp2.x0, gp2.y0); ctx.lineTo(gp2.x1, gp2.y1); ctx.lineTo(gp2.x1, deep); ctx.lineTo(gp2.x0, deep); ctx.closePath(); ctx.fill();
      for (var side = 0; side < 2; side++) {
        var ex = side ? gp2.x1 : gp2.x0, ey = side ? gp2.y1 : gp2.y0, dir = side ? -1 : 1;
        ctx.fillStyle = '#17123a';
        ctx.beginPath(); ctx.moveTo(ex, ey);
        for (var d = 0; d <= 8; d++) ctx.lineTo(ex + dir * (6 + 14 * hash(gI * 31 + d + side * 7)), ey + d * 55);
        ctx.lineTo(ex, ey + 8 * 55); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = hexA(COL.pink, 0.45); ctx.lineWidth = 2; ctx.stroke();
        TA.glow(ctx, ex, ey + 4, 34, COL.pink, 0.45);
      }
      ctx.strokeStyle = hexA(acc2, 0.12); ctx.lineWidth = 1.5;
      for (var sI = 1; sI < 6; sI++) { ctx.beginPath(); ctx.moveTo(gp2.x0, gp2.y0 + sI * 60); ctx.lineTo(gp2.x0 + 22, gp2.y0 + sI * 60 + 6); ctx.moveTo(gp2.x1, gp2.y1 + sI * 60); ctx.lineTo(gp2.x1 - 22, gp2.y1 + sI * 60 + 6); ctx.stroke(); }
    }
  }
  function drawThings(ctx, x0, x1, acc, acc2) {
    var trk = S.trk, i, t = clock;
    /* light posts for a sense of speed */
    for (i = 0; i < trk.posts.length; i++) {
      var px = trk.posts[i]; if (px < x0 || px > x1) continue;
      var gr = groundAt(trk, px, 0); if (!gr || gr.plat) continue;
      ctx.strokeStyle = 'rgba(150,140,220,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, gr.y); ctx.lineTo(px, gr.y - 52); ctx.stroke();
      TA.glow(ctx, px, gr.y - 56, 18, acc2, 0.6);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, gr.y - 56, 3, 0, TAU); ctx.fill();
    }
    /* kicker chevrons */
    /* loops */
    for (i = 0; i < trk.loops.length; i++) {
      var L = trk.loops[i]; if (L.x0 + L.D + L.R < x0 || L.x0 - L.R > x1) continue;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (var ph = 0; ph <= TAU + 0.01; ph += 0.08) { var p = loopPoint(L, ph); if (ph) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
      ctx.strokeStyle = hexA(COL.blue, 0.25); ctx.lineWidth = 18; ctx.stroke();
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
      /* lights chasing round the ring */
      for (var q = 0; q < 10; q++) { var lp = loopPoint(L, ((q / 10 + t * 0.3) % 1) * TAU); ctx.fillStyle = q % 2 ? COL.cyan : COL.white; ctx.beginPath(); ctx.arc(lp.x, lp.y, 3, 0, TAU); ctx.fill(); }
      /* stand */
      var top = loopPoint(L, Math.PI);
      ctx.strokeStyle = 'rgba(120,140,255,0.35)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(top.x - 40, L.y0); ctx.lineTo(top.x, top.y + 8); ctx.lineTo(top.x + 40, L.y0); ctx.stroke();
    }
    /* pads */
    for (i = 0; i < trk.pads.length; i++) {
      var pd = trk.pads[i]; if (pd.x < x0 - 60 || pd.x > x1 + 60) continue;
      TA.glow(ctx, pd.x, pd.y - 6, 50, COL.green, 0.45);
      ctx.fillStyle = hexA(COL.green, 0.3); TA.rrect(ctx, pd.x - 34, pd.y - 7, 68, 9, 4); ctx.fill();
      for (var a = 0; a < 3; a++) {
        var off = ((t * 2 + a / 3) % 1) * 40 - 20;
        ctx.globalAlpha = 0.4 + 0.6 * (1 - Math.abs(off) / 20) * 0.9;
        ctx.strokeStyle = COL.green; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(pd.x + off - 6, pd.y - 14); ctx.lineTo(pd.x + off + 4, pd.y - 22); ctx.lineTo(pd.x + off - 6, pd.y - 30); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    /* rocks */
    for (i = 0; i < trk.rocks.length; i++) {
      var rk = trk.rocks[i]; if (rk.x < x0 - 30 || rk.x > x1 + 30) continue;
      var jig = rk.hitT > 0 ? Math.sin(rk.hitT * 60) * 3 : 0;
      TA.glow(ctx, rk.x, rk.y - 10, 30, COL.gold, 0.28);
      ctx.fillStyle = '#2a1e3d'; ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(rk.x - 16 + jig, rk.y + 2); ctx.lineTo(rk.x - 10 + jig, rk.y - 14); ctx.lineTo(rk.x - 1 + jig, rk.y - 22); ctx.lineTo(rk.x + 9 + jig, rk.y - 13); ctx.lineTo(rk.x + 16 + jig, rk.y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = hexA(COL.gold, 0.6); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(rk.x - 1 + jig, rk.y - 22); ctx.lineTo(rk.x + 1 + jig, rk.y); ctx.moveTo(rk.x - 10 + jig, rk.y - 14); ctx.lineTo(rk.x + 1 + jig, rk.y - 6); ctx.stroke();
    }
    /* moving platforms */
    for (i = 0; i < trk.plats.length; i++) {
      var pl = trk.plats[i]; if (pl.x + pl.w < x0 || pl.x > x1) continue;
      var y = platY(pl, S.bike.time);
      ctx.strokeStyle = hexA(COL.pink, 0.22); ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(pl.x + 30, pl.y - pl.amp - 20); ctx.lineTo(pl.x + 30, pl.y + pl.amp + 60); ctx.moveTo(pl.x + pl.w - 30, pl.y - pl.amp - 20); ctx.lineTo(pl.x + pl.w - 30, pl.y + pl.amp + 60); ctx.stroke(); ctx.setLineDash([]);
      TA.glow(ctx, pl.x + pl.w / 2, y + 22, pl.w * 0.55, COL.pink, 0.3);
      ctx.fillStyle = '#231a44'; TA.rrect(ctx, pl.x, y, pl.w, 22, 6); ctx.fill();
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pl.x + 3, y); ctx.lineTo(pl.x + pl.w - 3, y); ctx.stroke();
      for (var lgt = 0; lgt < 6; lgt++) { ctx.fillStyle = (Math.floor(t * 4) + lgt) % 2 ? COL.pink : COL.white; ctx.beginPath(); ctx.arc(pl.x + 22 + lgt * (pl.w - 44) / 5, y + 13, 2.6, 0, TAU); ctx.fill(); }
      /* thrusters */
      for (var th = 0; th < 2; th++) { var tx = pl.x + 40 + th * (pl.w - 80); TA.glow(ctx, tx, y + 32, 22, COL.cyan, 0.5 + 0.2 * Math.sin(t * 20 + th)); }
    }
    /* finish gate */
    var fx = trk.finishX;
    if (fx > x0 - 100 && fx < x1 + 100) {
      var gf = groundAt(trk, fx, 0);
      var gy = gf ? gf.y : 0;
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(fx - 70, gy); ctx.lineTo(fx - 70, gy - 170); ctx.moveTo(fx + 70, gy); ctx.lineTo(fx + 70, gy - 170); ctx.stroke();
      TA.glow(ctx, fx, gy - 170, 140, COL.gold, 0.25);
      for (var cx = 0; cx < 10; cx++) for (var cy = 0; cy < 2; cy++) {
        ctx.fillStyle = (cx + cy) % 2 ? '#14102a' : COL.gold;
        var wav = Math.sin(t * 4 + cx * 0.6) * 3;
        ctx.fillRect(fx - 70 + cx * 14, gy - 172 + cy * 14 + wav, 14, 14);
      }
      ctx.fillStyle = '#fff'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('FINISH', fx, gy - 192);
    }
  }
  function drawWorldParts(ctx) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.parts.length; i++) {
      var p = S.parts[i]; ctx.globalAlpha = C(p.life / p.max, 0, 1); ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function drawAirRing(ctx, b, acc) {
    var tgt = b.lvA != null ? b.lvA : levelTarget(b);
    var diff = wrap(b.th - tgt), spin = b.hold && b.spinArmed;
    if (!spin && Math.abs(diff) < 0.3 && b.air < 0.6) return;
    var R = 44, up = tgt - Math.PI / 2;
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = COL.green; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, R, up - 0.6, up + 0.6); ctx.stroke();
    ctx.strokeStyle = hexA(COL.pink, 0.55); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, R, up + 1.85, up + TAU - 1.85); ctx.stroke();
    var m = b.th - Math.PI / 2, ok = Math.abs(diff) < 0.6;
    ctx.fillStyle = ok ? COL.green : COL.white;
    ctx.beginPath(); ctx.arc(Math.cos(m) * R, Math.sin(m) * R, 6, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawRiderBike(ctx, b, acc) {
    var lean = b.hold ? -0.12 : 0.1;
    if (!b.ground && !b.loop) lean = b.hold && b.spinArmed ? -0.2 : 0;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.th + (b.ground ? lean * 0.6 : 0));
    drawBike(ctx, b.wheel, b.hold, acc);
    drawRider(ctx, b.hold ? 1 : -1, acc);
    ctx.restore();
  }
  function wheelAt(ctx, x, y, rot, acc) {
    TA.glow(ctx, x, y, 20, acc, 0.25);
    ctx.fillStyle = '#0c0b18'; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
    ctx.strokeStyle = acc; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4;
    for (var i = 0; i < 3; i++) { var a = rot + i * TAU / 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 8, y - Math.sin(a) * 8); ctx.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
  }
  function drawBike(ctx, rot, hold, acc) {
    wheelAt(ctx, -22, 7, rot, acc);
    wheelAt(ctx, 22, 7, rot, acc);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* swing arm and fork */
    ctx.strokeStyle = '#b9b3da'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-22, 7); ctx.lineTo(-4, 0); ctx.moveTo(22, 7); ctx.lineTo(13, -14); ctx.stroke();
    /* body */
    ctx.fillStyle = COL.pink;
    ctx.beginPath(); ctx.moveTo(-18, -5); ctx.lineTo(-3, -9); ctx.lineTo(12, -12); ctx.lineTo(15, -6); ctx.lineTo(4, 2); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd9ee'; ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(12, -12); ctx.lineTo(9, -8); ctx.lineTo(-2, -6); ctx.closePath(); ctx.fill();
    /* seat and number plate */
    ctx.fillStyle = '#1b1530'; ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-4, -10); ctx.lineTo(-3, -7); ctx.lineTo(-19, -3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(15, -16); ctx.lineTo(21, -12); ctx.lineTo(18, -5); ctx.lineTo(13, -9); ctx.closePath(); ctx.fill();
    /* exhaust */
    ctx.strokeStyle = '#8c86b4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-24, -6); ctx.stroke();
    if (hold) { TA.glow(ctx, -27, -6, 12, COL.pink, 0.7 + Math.random() * 0.3); }
    /* handlebar */
    ctx.strokeStyle = '#e8e4ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(12, -15); ctx.lineTo(9, -20); ctx.stroke();
  }
  function drawRider(ctx, lean, acc) {
    /* lean: 1 = back (holding), -1 = forward */
    var sh = lean > 0 ? -9 : 1, hip = { x: -9, y: -12 };
    var shoulder = { x: hip.x + 5 + sh * 0.6, y: -30 }, hand = { x: 9, y: -20 };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* leg */
    ctx.strokeStyle = '#3a3168'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(3, -8); ctx.lineTo(0, -1); ctx.stroke();
    ctx.strokeStyle = '#0d0b19'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(5, -1); ctx.stroke();
    /* torso */
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(shoulder.x, shoulder.y); ctx.stroke();
    ctx.strokeStyle = '#d6f8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hip.x + 1, hip.y - 2); ctx.lineTo(shoulder.x + 1, shoulder.y + 2); ctx.stroke();
    /* arm */
    ctx.strokeStyle = '#2fb7d0'; ctx.lineWidth = 4.5;
    var elbow = { x: (shoulder.x + hand.x) / 2 + 1, y: (shoulder.y + hand.y) / 2 + 4 };
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y + 2); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
    /* helmet */
    var hx = shoulder.x + 3, hy = shoulder.y - 8;
    TA.glow(ctx, hx, hy, 16, COL.gold, 0.35);
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(hx, hy, 7.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0d0b19'; ctx.beginPath(); ctx.moveTo(hx + 1, hy - 3); ctx.lineTo(hx + 8, hy - 2); ctx.lineTo(hx + 7, hy + 3); ctx.lineTo(hx + 1, hy + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.cyan; ctx.fillRect(hx + 3, hy - 2, 4, 1.6);
    ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.moveTo(hx - 2, hy - 7); ctx.lineTo(hx + 9, hy - 6); ctx.lineTo(hx + 8, hy - 4); ctx.closePath(); ctx.fill();
  }
  function drawDebris(ctx) {
    var d = S.debris, acc = stageInfo(S.stage).acc;
    ctx.save(); ctx.translate(d.bx, d.by); ctx.rotate(d.bth); drawBike(ctx, 0, false, acc); ctx.restore();
    ctx.save(); ctx.translate(d.rx, d.ry); ctx.rotate(d.rth); ctx.translate(0, 14); drawRider(ctx, 0, acc); ctx.restore();
    ctx.save(); ctx.translate(d.hx, d.hy); ctx.rotate(d.hth);
    ctx.globalAlpha = C(1.3 - S.phaseT, 0, 1);
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.lineTo(8, 3); ctx.lineTo(-8, 3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* HUD */
  function coachUp() { return S.coach && performance.now() - S.startNow < 5600; }
  function drawHelmet(ctx, x, y, on, sc) {
    sc = sc || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.globalAlpha = on ? 1 : 0.25;
    if (on) TA.glow(ctx, 0, 0, 16, COL.gold, 0.35);
    ctx.fillStyle = on ? COL.gold : '#5a5478';
    ctx.beginPath(); ctx.arc(0, 1, 9, Math.PI, 0); ctx.lineTo(9, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0d0b19'; ctx.fillRect(1, -3, 8, 4);
    ctx.restore();
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var info = stageInfo(S.stage), acc = info.acc, trk = S.trk, b = S.bike;
    var begun = g.begun !== false && g.state() === 'play';
    if (!coachUp()) {
      /* row 1: stage and helmets */
      ctx.fillStyle = 'rgba(8,10,18,0.55)'; TA.rrect(ctx, 8, 8, W - 16, 66, 14); ctx.fill();
      TA.text(ctx, S.stage <= FINAL ? 'STAGE ' + S.stage + '/' + FINAL : 'ENCORE ' + (S.stage - FINAL), 20, 24, 13, acc, 'left', '900');
      TA.text(ctx, info.name, 20, 41, 12, '#c9c4ee', 'left', '700');
      for (var h = 0; h < 3; h++) drawHelmet(ctx, W - 76 + h * 24, 26, h < S.helmets, 1);
      /* row 2: tricks vs target */
      var tw = W - 180, tx = 116, ty = 19, fill = C(S.stageScore / Math.max(1, trk.target), 0, 1), hit = S.stageScore >= trk.target;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, tx, ty, tw - 30, 14, 7); ctx.fill();
      ctx.fillStyle = hit ? COL.green : acc; TA.rrect(ctx, tx, ty, Math.max(10, (tw - 30) * fill), 14, 7); ctx.fill();
      if (S.stageScore >= trk.target * 2 * 0.999 && S.helmets < 3) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; TA.rrect(ctx, tx, ty, tw - 30, 14, 7); ctx.stroke(); }
      TA.text(ctx, (hit ? '✓ ' : '') + 'TRICKS ' + S.stageScore + ' / ' + trk.target, tx + (tw - 30) / 2, ty + 7.5, 10.5, '#fff', 'center', '900');
      /* row 3: track progress */
      var p0 = 20, p1 = W - 20, py = 60, prog = C((b.x - 80) / (trk.finishX - 80), 0, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p0, py); ctx.lineTo(p1, py); ctx.stroke();
      ctx.strokeStyle = acc; ctx.beginPath(); ctx.moveTo(p0, py); ctx.lineTo(p0 + (p1 - p0) * prog, py); ctx.stroke();
      for (var fI = 0; fI < trk.gaps.length; fI++) { var gx = p0 + (p1 - p0) * C((trk.gaps[fI].x0 - 80) / (trk.finishX - 80), 0, 1); ctx.fillStyle = hexA(COL.pink, 0.8); ctx.fillRect(gx - 1, py - 4, 3, 8); }
      ctx.fillStyle = COL.gold; ctx.fillRect(p1 - 2, py - 9, 3, 12); ctx.beginPath(); ctx.moveTo(p1 + 1, py - 9); ctx.lineTo(p1 + 10, py - 6); ctx.lineTo(p1 + 1, py - 3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p0 + (p1 - p0) * prog, py, 5, 0, TAU); ctx.fill();
      if (S.chain > 0) TA.text(ctx, 'CHAIN x' + (1 + 0.25 * Math.min(S.chain, 8)), W / 2, 88, 12, COL.green, 'center', '900');
    }
    /* stage card */
    if (S.card) {
      var k = S.card.t, a = C(k / 0.25, 0, 1) * C((S.card.dur - k) / 0.4, 0, 1);
      if (!begun) a = 1;
      ctx.save(); ctx.globalAlpha = a;
      var cy = H * 0.33;
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 30, cy - 62, W - 60, 128, 18); ctx.fill();
      ctx.strokeStyle = hexA(acc, 0.7); ctx.lineWidth = 2; TA.rrect(ctx, 30, cy - 62, W - 60, 128, 18); ctx.stroke();
      TA.text(ctx, S.card.retry ? 'TRY AGAIN' : (S.stage <= FINAL ? 'STAGE ' + S.stage : 'ENCORE ' + (S.stage - FINAL)), W / 2, cy - 38, 15, acc, 'center', '900');
      TA.text(ctx, info.name, W / 2, cy - 10, 26, '#fff', 'center', '900');
      TA.text(ctx, 'Reach the flag with ' + trk.target + ' trick points', W / 2, cy + 22, 14, '#d9d4ff', 'center', '700');
      TA.text(ctx, S.stage === 1 && !S.card.retry ? 'Hold to ride · land level' : (S.stage === FINAL ? 'The final stage!' : 'Each extra flip doubles a jump'), W / 2, cy + 44, 12, hexA(COL.gold, 0.9), 'center', '700');
      ctx.restore();
    }
    /* callout for a new thing */
    if (S.callout && S.phase === 'ride') {
      var c = S.callout, ca = C(c.t / 0.2, 0, 1) * C((2.6 - c.t) / 0.4, 0, 1), it = INTRO[c.type], col = ICOL[c.type];
      ctx.save(); ctx.globalAlpha = ca;
      var by = 104;
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; TA.rrect(ctx, 24, by, W - 48, 70, 14); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; TA.rrect(ctx, 24, by, W - 48, 70, 14); ctx.stroke();
      TA.text(ctx, 'NEW · ' + it[0], W / 2, by + 20, 16, col, 'center', '900');
      wrapText(ctx, it[1], W / 2, by + 42, W - 80, 13, '#eae7ff');
      ctx.restore();
    }
    /* stage result */
    if (S.result && S.phase === 'result') {
      var r = S.result, ra = C(S.phaseT / 0.25, 0, 1), ry = H * 0.36;
      ctx.save(); ctx.globalAlpha = ra;
      ctx.fillStyle = 'rgba(8,10,18,0.78)'; TA.rrect(ctx, 34, ry - 70, W - 68, 150, 18); ctx.fill();
      ctx.strokeStyle = r.ok ? COL.green : COL.pink; ctx.lineWidth = 2.5; TA.rrect(ctx, 34, ry - 70, W - 68, 150, 18); ctx.stroke();
      if (r.ok && S.stage === FINAL) {
        TA.text(ctx, 'CANYON CLEARED!', W / 2, ry - 40, 26, COL.gold, 'center', '900');
        TA.text(ctx, 'You beat Dune Flip', W / 2, ry - 10, 17, '#fff', 'center', '800');
        TA.text(ctx, 'Tricks ' + r.score + ' · bonus +' + r.bonus, W / 2, ry + 18, 14, '#d9d4ff', 'center', '700');
        TA.text(ctx, 'Encore tracks next. Keep riding!', W / 2, ry + 44, 13, COL.green, 'center', '800');
      } else if (r.ok) {
        TA.text(ctx, 'STAGE CLEAR!', W / 2, ry - 38, 26, COL.green, 'center', '900');
        TA.text(ctx, 'Tricks ' + r.score + ' / ' + r.target, W / 2, ry - 6, 16, '#fff', 'center', '800');
        TA.text(ctx, 'Flag bonus +' + r.bonus, W / 2, ry + 20, 14, COL.gold, 'center', '800');
        if (r.gain) { drawHelmet(ctx, W / 2 - 92, ry + 46, true, 0.9); TA.text(ctx, 'Double the target: helmet back!', W / 2 + 10, ry + 46, 12.5, COL.gold, 'center', '800'); }
        else TA.text(ctx, S.helmets < 3 ? 'Double the target to win a helmet back' : 'Next: ' + stageInfo(S.stage + 1).name, W / 2, ry + 46, 12, '#b9b3e6', 'center', '700');
      } else {
        TA.text(ctx, 'SHORT BY ' + r.short, W / 2, ry - 38, 24, COL.pink, 'center', '900');
        TA.text(ctx, 'Tricks ' + r.score + ' / ' + r.target, W / 2, ry - 6, 16, '#fff', 'center', '800');
        TA.text(ctx, S.helmets > 0 ? '-1 helmet · ride it again' : '-1 helmet', W / 2, ry + 20, 14, '#ffc2dd', 'center', '800');
        TA.text(ctx, 'Tip: press again in the air to flip', W / 2, ry + 46, 12, COL.gold, 'center', '700');
      }
      ctx.restore();
    }
  }
  function wrapText(ctx, str, x, y, maxW, size, color) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) { var test = line ? line + ' ' + words[i] : words[i]; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test; }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * (size + 4), size, color, 'center', '700');
  }

  /* ---------- input ---------- */
  var held = {};
  function anyHeld() { for (var k in held) if (held[k]) return true; return false; }
  function inputDown(g, id) {
    held[id] = true;
    if (!S || S.phase !== 'ride') return;
    if (S.card && S.card.t > 0.6 && S.card.t < S.card.dur - 0.5) S.card.t = S.card.dur - 0.5;
    var b = S.bike, wasArmed = b.spinArmed;
    press(b);
    if (b.spinArmed && !wasArmed) TA.tone({ f: 330, f2: 660, d: 0.12, type: 'triangle', v: 0.1 });
  }
  function inputUp(g, id) {
    held[id] = false;
    if (!S) return;
    if (!anyHeld()) release(S.bike);
  }
  var HOLD_KEYS = { Space: 1, ArrowUp: 1, KeyW: 1, ArrowRight: 1, KeyD: 1, Enter: 1 };

  if (/[?&]debug\b/.test(location.search)) {
    window.__trickBike = {
      S: function () { return S; },
      plan: function (maxN, minN, minWin) { return S ? plan(S.bike, S.trk, maxN || 1, minN || 1, minWin || 1) : null; },
      build: buildTrack, raw: buildRaw, simulate: simulate, groundAt: groundAt, newBike: newBike, step: step, landPts: landPts,
      K: { G: G, DT: DT, FINAL: FINAL, TAU: TAU },
      jump: function (n) { startStage(g0, n, false); },
      warp: function (x, sp) { var trk = S.trk, cp = trk.cps[0]; for (var i = 0; i < trk.cps.length; i++) if (trk.cps[i].x <= x) cp = trk.cps[i]; S.bike = newBike(trk, cp.x, sp || cp.s, S.bike.time); keepHold(S.bike); S.cam.x = S.bike.x + 140; S.cam.y = S.bike.y - 40; }
    };
  }

  TA.run({
    slug: SLUG, width: W, height: H, maxScale: 1.25,
    waitForInput: true,
    coach: 'Hold to speed up. In the air, press and hold to flip, let go to land level.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Eight tracks with a trick target each, then the Grand Canyon. Encore tracks go on after.' },
      { id: 'daily', label: "Today's run", hint: 'The same tracks for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 41,
    setup: function (g) { g0 = g; held = {}; newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) { updParts(dt); if (S.debris) updDebris(dt); } },
    onPause: function () { held = {}; if (S) release(S.bike); },
    down: function (g, p, e) { inputDown(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0)); },
    up: function (g, p, info, e) { inputUp(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0)); },
    key: function (g, k) { if (HOLD_KEYS[k]) inputDown(g, k); },
    keyup: function (g, k) { if (HOLD_KEYS[k]) inputUp(g, k); }
  });
})();
