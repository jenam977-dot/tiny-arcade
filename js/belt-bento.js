/* Bento Belt — a conveyor-belt restaurant, calm at first, then busy.
   Plates of food ride a looping belt around the chef. Guests sit at the
   counter and show what they want in a bubble. Tap a plate to drop it into
   your bento box, then tap the box to serve it (or drag a plate straight
   onto a guest). Two or three of the same food in one box make a bento:
   x4 or x9 points. Holding plates in the box for a bento is the gamble:
   everyone else keeps waiting, and later the food can spoil.
   Seven evenings with a goal of happy guests, one new thing at a time:
   bentos, a faster belt, picky guests, a second belt, plates that spoil,
   then the Grand Opening night and the Critic. Beat it, then Encore
   evenings go on for score. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var DEBUG = /[?&]debug\b/.test(location.search);
  var VIO = '#8B5CF6', BLU = '#4D8DFF', CY = '#35D9F2', PINK = '#F472B6', GRN = '#A3E635', GOLD = '#FFD166';
  var TXT = '#e8ecff', DIM = '#8a93bd', RED = '#ff5d7a';
  var FOOD = [
    { id: 'maki', name: 'Maki', col: PINK },
    { id: 'rice', name: 'Rice ball', col: CY },
    { id: 'shrimp', name: 'Tempura', col: GOLD },
    { id: 'bean', name: 'Edamame', col: GRN },
    { id: 'mochi', name: 'Mochi', col: VIO },
    { id: 'dump', name: 'Dumpling', col: BLU }
  ];

  /* ---------- layout ---------- */
  var BUB_Y = 76, HEAD_Y = 141, COUNTER_Y = 168, SEAT_BOTTOM = 192;
  var BOX = { x: 86, y: 484, w: 198, h: 72 };
  var RET = { x: 44, y: 520, r: 30 };
  var LEG_Y = 606, PLATE_R = 20, PICK_R = 38, MIN_GAP = 62;

  /* ---------- evenings ---------- */
  var EVENINGS = [
    { name: 'Soft Opening', seats: 3, types: 3, speed: 50, gap: 1.6, pat: 20, goal: 6, arrive: [1.6, 2.8], intro: 'start', supply: 0.75 },
    { name: 'Bento Night', seats: 3, types: 3, speed: 56, gap: 1.4, pat: 16, goal: 8, arrive: [1.1, 2.0], intro: 'bento', supply: 0.6 },
    { name: 'Rush Hour', seats: 4, types: 4, speed: 84, gap: 1.05, pat: 13.5, goal: 10, arrive: [0.8, 1.6], intro: 'fast', menu: 3, supply: 0.5 },
    { name: 'Picky Friday', seats: 4, types: 4, speed: 86, gap: 1.05, pat: 13, goal: 12, picky: 0.35, arrive: [0.8, 1.5], intro: 'picky', supply: 0.48 },
    { name: 'Two Belts', seats: 4, types: 5, speed: 88, inner: 66, gap: 1.3, pat: 11.5, goal: 14, picky: 0.34, arrive: [0.65, 1.3], intro: 'inner', menu: 4, supply: 0.45 },
    { name: 'Fresh Only', seats: 5, types: 5, speed: 90, inner: 68, gap: 1.3, pat: 10.5, goal: 15, picky: 0.36, spoil: 9, arrive: [0.6, 1.2], intro: 'spoil', supply: 0.45 },
    { name: 'Grand Opening', seats: 5, types: 6, speed: 96, inner: 74, gap: 1.2, pat: 10, goal: 18, picky: 0.4, spoil: 8.5, critic: true, arrive: [0.5, 1.1], intro: 'grand', menu: 5, supply: 0.45 }
  ];
  var LAST = EVENINGS.length;
  function evCfg(ev) {
    if (ev <= LAST) return EVENINGS[ev - 1];
    var k = ev - LAST, f = 1 + 0.05 * k;
    return {
      name: 'Encore ' + k, seats: 5, types: 6, speed: Math.min(150, 96 * f), inner: Math.min(120, 74 * f), gap: Math.max(0.75, 1.2 - 0.06 * k),
      pat: Math.max(4.2, 10 * Math.pow(0.84, k)), goal: 12 + 2 * k, picky: Math.min(0.8, 0.42 + 0.07 * k),
      spoil: Math.max(5, 8.5 - 0.6 * k), arrive: [Math.max(0.3, 0.5 - 0.05 * k), Math.max(0.6, 1.1 - 0.1 * k)], encore: k, supply: 0.45
    };
  }
  var INTRO = {
    start: { title: 'Fill the box, then serve', line: 'Tap a plate to put it in your box. Tap the box to serve it.', col: CY },
    bento: { title: 'BENTO BOXES', line: 'Two of the same food in one box: x4 points. Three: x9. But guests wait while you fill it.', col: GOLD },
    fast: { title: 'RUSH HOUR', line: 'The belt runs faster now. Plates go back to the kitchen sooner.', col: PINK },
    picky: { title: 'PICKY GUESTS', line: 'Some guests want two different foods. Serve both, one at a time or in one box (+20).', col: VIO },
    inner: { title: 'A SECOND BELT', line: 'An inner belt runs the other way. Watch both loops.', col: BLU },
    spoil: { title: 'FRESH ONLY', line: 'Plates now spoil. The ring on each plate shows how fresh it is, even in your box.', col: GRN },
    grand: { title: 'GRAND OPENING', line: 'Make 18 guests happy, then the Critic arrives and wants one perfect full box.', col: GOLD }
  };

  var S = null;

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
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function txt(ctx, s, x, y, size, col, align, weight) { TA.text(ctx, s, x, y, size, col, align, weight); }
  function plays() { return TA.store.get('tinyarcade_plays_belt-bento', 0) || 0; }
  function inRect(p, r, pad) { pad = pad || 0; return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad; }

  /* ---------- belt loops (rounded rectangles walked by distance) ---------- */
  function makeLoop(x0, y0, x1, y1, r, mirror) {
    var cx = (x0 + x1) / 2, sw = (x1 - x0) - 2 * r, sh = (y1 - y0) - 2 * r, q = Math.PI * r / 2, H2 = Math.PI / 2;
    var segs = [
      { k: 'L', x: cx, y: y1, dx: -1, dy: 0, len: sw / 2 },
      { k: 'A', x: x0 + r, y: y1 - r, a: H2, len: q },
      { k: 'L', x: x0, y: y1 - r, dx: 0, dy: -1, len: sh },
      { k: 'A', x: x0 + r, y: y0 + r, a: Math.PI, len: q },
      { k: 'L', x: x0 + r, y: y0, dx: 1, dy: 0, len: sw },
      { k: 'A', x: x1 - r, y: y0 + r, a: Math.PI * 1.5, len: q },
      { k: 'L', x: x1, y: y0 + r, dx: 0, dy: 1, len: sh },
      { k: 'A', x: x1 - r, y: y1 - r, a: 0, len: q },
      { k: 'L', x: x1 - r, y: y1, dx: -1, dy: 0, len: sw / 2 }
    ];
    var P = 0; segs.forEach(function (s) { P += s.len; });
    return { x0: x0, y0: y0, x1: x1, y1: y1, r: r, cx: cx, segs: segs, P: P, mirror: mirror };
  }
  function loopPoint(L, s) {
    s = ((s % L.P) + L.P) % L.P;
    var x = L.cx, y = L.y1, a = Math.PI;
    for (var i = 0; i < L.segs.length; i++) {
      var g = L.segs[i];
      if (s <= g.len || i === L.segs.length - 1) {
        if (g.k === 'L') { x = g.x + g.dx * s; y = g.y + g.dy * s; a = Math.atan2(g.dy, g.dx); }
        else { var an = g.a + s / L.r; x = g.x + Math.cos(an) * L.r; y = g.y + Math.sin(an) * L.r; a = an + Math.PI / 2; }
        break;
      }
      s -= g.len;
    }
    if (L.mirror) { x = 2 * L.cx - x; a = Math.PI - a; }
    return { x: x, y: y, a: a };
  }
  var OUTER = makeLoop(34, 204, 366, 440, 54, false);
  var INNER = makeLoop(104, 272, 296, 372, 40, true);

  function seatX(i, n) { var sp = n <= 3 ? 104 : n === 4 ? 86 : 70; return 200 + (i - (n - 1) / 2) * sp; }

  /* ---------- sounds ---------- */
  var snd = {
    grab: function (i) { TA.tone({ f: TA.note(i * 2, 392), f2: TA.note(i * 2 + 1, 392), d: 0.08, type: 'triangle', v: 0.18 }); TA.tone({ noise: true, f: 2400, d: 0.04, v: 0.05, hp: true }); },
    drop: function () { TA.tone({ f: 300, f2: 200, d: 0.06, type: 'sine', v: 0.14 }); },
    send: function () { TA.tone({ noise: true, f: 500, f2: 2600, d: 0.16, v: 0.1 }); },
    happy: function (n) { [0, 2, 4].forEach(function (s, i) { TA.tone({ f: TA.note(Math.min(12, s + n), 523), d: 0.12, type: 'square', v: 0.09, at: i * 0.06 }); }); },
    bento: function (n) { var st = n >= 3 ? [0, 2, 4, 7, 9] : [0, 4, 7]; st.forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'triangle', v: 0.14, at: i * 0.07 }); TA.tone({ f: TA.note(s, 262), d: 0.16, type: 'square', v: 0.05, at: i * 0.07 }); }); },
    angry: function () { TA.tone({ f: 200, f2: 70, d: 0.4, type: 'sawtooth', v: 0.2 }); TA.tone({ noise: true, f: 900, f2: 120, d: 0.3, v: 0.16 }); },
    spoil: function () { TA.tone({ noise: true, f: 380, f2: 90, d: 0.28, v: 0.18 }); TA.tone({ f: 120, f2: 70, d: 0.25, type: 'sine', v: 0.14 }); },
    bell: function () { TA.tone({ f: 1320, d: 0.25, type: 'triangle', v: 0.07 }); TA.tone({ f: 1980, d: 0.3, type: 'sine', v: 0.04, at: 0.02 }); },
    emerge: function () { TA.tone({ f: 880, d: 0.03, type: 'sine', v: 0.025 }); },
    card: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.3, type: 'triangle', v: 0.12, at: i * 0.1 }); }); },
    clear: function () { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.22, type: 'square', v: 0.08, at: i * 0.08 }); }); },
    grand: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.36, type: 'square', v: 0.09, at: i * 0.11 }); TA.tone({ f: TA.note(s, 196), d: 0.36, type: 'triangle', v: 0.1, at: i * 0.11 }); }); },
    pop: function () { TA.tone({ noise: true, f: 3000, f2: 600, d: 0.12, v: 0.12 }); TA.tone({ f: 600, f2: 1400, d: 0.1, type: 'sine', v: 0.08 }); },
    critic: function () { TA.tone({ f: 330, d: 0.18, type: 'triangle', v: 0.14 }); TA.tone({ f: 494, d: 0.18, type: 'triangle', v: 0.14, at: 0.16 }); TA.tone({ f: 660, d: 0.3, type: 'triangle', v: 0.14, at: 0.32 }); }
  };

  /* ---------- run ---------- */
  function newRun(g) {
    S = {
      ev: 1, phase: 'card', phaseT: 0, cardDur: 2.6, hearts: 3, maxHearts: 3, happy: 0, goal: 6,
      plates: [], box: [], cust: [], flyers: [], belts: [], seats: 3, arriveT: 0, fillN: 0,
      time: 0, clock: 0, totalHappy: 0, bentos: 0, angry: 0, streak: 0, bestStreak: 0, spoiled: 0,
      criticState: 'none', won: false, tag: null, down: null, drag: null, input: S ? S.input : null,
      newbie: g.mode !== 'daily' && plays() <= 3, tutorServed: 0, boxShake: 0, seed: Math.floor(g.rng() * 1e9),
      maxWaitFrac: 0, sup: { main: { n: 0, o50: 0, max: 0, never: 0 }, enc: { n: 0, o50: 0, max: 0, never: 0 } }, idc: 0, heartGain: 0, ptr: null, deadT: 0
    };
    startEvening(g, 1);
  }

  function startEvening(g, ev) {
    var cf = evCfg(ev);
    S.ev = ev; S.cf = cf; S.happy = 0; S.goal = cf.goal; S.seats = cf.seats;
    S.erng = TA.rng(S.seed + ev * 977);
    S.cust = []; for (var i = 0; i < cf.seats; i++) S.cust.push(null);
    S.plates = []; S.box = []; S.flyers = [];
    S.belts = [{ L: OUTER, speed: cf.speed, gap: cf.gap, emitT: 0.35, phase: 0, returns: [] }];
    if (cf.inner) S.belts.push({ L: INNER, speed: cf.inner, gap: cf.gap * 1.15, emitT: 1.0, phase: 0, returns: [] });
    S.arriveT = 0.1; S.fillN = 0;
    S.criticState = cf.critic ? 'waiting' : 'none';
    S.phase = 'card'; S.phaseT = 0; S.cardDur = ev === 1 ? 3.2 : 2.8;
    S.intro = cf.intro ? INTRO[cf.intro] : null;
    S.menuNew = cf.menu != null ? cf.menu : -1;
    if (ev > 1 && ev <= LAST + 1 && S.hearts < S.maxHearts) { S.hearts++; S.heartGain = 1.6; }
    g.stat('lvl', ev <= LAST ? ev + ' / ' + LAST : 'E' + (ev - LAST));
    if (ev > 1) snd.card();
  }

  function startPlay(g) {
    S.phase = 'play'; S.phaseT = 0;
    if (S.intro && S.ev > 1) S.tag = { text: 'NEW: ' + S.intro.title, col: S.intro.col, t: 0 };
  }

  function mult() { return Math.min(3, 1 + 0.5 * Math.floor(S.streak / 4)); }

  /* ---------- customers ---------- */
  var SKIN = ['#f3c9a8', '#e0ae86', '#b9805a', '#8a5a3c', '#5e3b28', '#f6dcc0'];
  var HAIR = ['#1b1b2a', '#4a2f1d', '#b8793a', '#e9e2d2', '#8B5CF6', '#F472B6', '#35D9F2', '#2b2f4a'];
  var SHIRT = [CY, PINK, GOLD, GRN, BLU, VIO, '#ff9f5a'];
  function spawnCustomer(g, critic) {
    var free = [];
    for (var i = 0; i < S.cust.length; i++) if (!S.cust[i]) free.push(i);
    if (!free.length) return false;
    var r = S.erng, seat, cf = S.cf, nT = cf.types;
    if (critic) { var mid = Math.floor(S.seats / 2); seat = free.indexOf(mid) >= 0 ? mid : free.sort(function (a, b) { return Math.abs(a - mid) - Math.abs(b - mid); })[0]; }
    else seat = free[Math.floor(r() * free.length)];
    var kind = critic ? 'critic' : (cf.picky && r() < cf.picky ? 'picky' : 'single'), order;
    var a = Math.floor(r() * nT), b;
    if (kind === 'single') order = [a];
    else if (kind === 'picky') { b = (a + 1 + Math.floor(r() * (nT - 1))) % nT; order = [a, b]; }
    else { b = (a + 1 + Math.floor(r() * (nT - 1))) % nT; order = [a, a, b]; }
    var pat = critic ? 40 : cf.pat * (kind === 'picky' ? 1.3 : 1) * (S.ev === 1 && S.totalHappy < 2 && S.newbie ? 1.4 : 1);
    S.idc++;
    S.cust[seat] = {
      id: S.idc, seat: seat, kind: kind, order: order, done: order.map(function () { return false; }),
      pat: pat, patMax: pat, state: 'in', t: 0, born: S.time, supT: null,
      look: { skin: SKIN[Math.floor(Math.random() * SKIN.length)], hair: HAIR[Math.floor(Math.random() * HAIR.length)], shirt: SHIRT[Math.floor(Math.random() * SHIRT.length)], style: Math.floor(Math.random() * 6), blink: Math.random() * 3 },
      bounce: 0, shake: 0
    };
    if (critic) { snd.critic(); S.tag = { text: 'The Critic is here. One full box, exactly as shown.', col: GOLD, t: 0 }; }
    else snd.bell();
    return true;
  }
  function undone(c) { var n = 0; for (var i = 0; i < c.done.length; i++) if (!c.done[i]) n++; return n; }

  /* how many points a box (array of food indexes) earns at guest c; -1 if they won't take it */
  function fitScore(c, items) {
    if (!c || c.state !== 'wait' || !items.length) return -1;
    var i;
    if (c.kind === 'critic') {
      if (items.length !== c.order.length) return -1;
      var a = items.slice().sort().join(), b = c.order.slice().sort().join();
      return a === b ? 300 : -1;
    }
    for (i = 0; i < items.length; i++) if (c.order.indexOf(items[i]) < 0) return -1;
    var covers = 0, left = undone(c);
    for (i = 0; i < c.order.length; i++) if (!c.done[i] && items.indexOf(c.order[i]) >= 0) covers++;
    if (!covers) return -1;
    var n = items.length, pts = 10 * n * n;
    if (c.kind === 'picky' && left === 2 && covers === 2) pts += 20;
    return pts;
  }
  function bestTarget(items) {
    var best = null, bs = -1;
    S.cust.forEach(function (c) {
      var s = fitScore(c, items);
      if (s > bs || (s === bs && s >= 0 && best && c.pat < best.pat)) { bs = s; best = c; }
    });
    return bs >= 0 ? { c: best, pts: bs } : null;
  }

  function serve(g, c, items, fromXY) {
    var pts = fitScore(c, items);
    if (pts < 0) return false;
    var n = items.length, bubX = seatX(c.seat, S.seats), m = mult();
    var fast = c.pat / c.patMax > 0.6 && c.kind !== 'critic';
    for (var i = 0; i < c.order.length; i++) if (!c.done[i] && items.indexOf(c.order[i]) >= 0) c.done[i] = true;
    items.forEach(function (t, k) {
      S.flyers.push({ type: t, x0: fromXY.x + (k - (n - 1) / 2) * 20, y0: fromXY.y, x1: bubX, y1: HEAD_Y + 6, t: 0, d: 0.28 + k * 0.05, arc: 60 });
    });
    var total = Math.round(pts * m) + (fast ? 5 * n : 0);
    g.addScore(total);
    snd.send();
    var label = '+' + total;
    if (c.kind === 'critic') label = 'PERFECT! +' + total;
    else if (n >= 3) label = 'FULL BENTO +' + total;
    else if (n === 2) label = 'BENTO +' + total;
    g.fx.text(bubX, BUB_Y + 4, label, n >= 2 ? GOLD : GRN, n >= 2 ? 22 : 19);
    if (fast) g.fx.text(bubX, BUB_Y + 30, 'Quick!', CY, 13);
    if (n >= 2) { S.bentos++; snd.bento(n); g.fx.burst(bubX, BUB_Y, GOLD, 16 + n * 6, 220, 3.4, 0.7); g.fx.ring(bubX, BUB_Y, GOLD, 60, 0.4); g.fx.shake(2 + n, 0.18); }
    if (undone(c) === 0) {
      c.state = 'eat'; c.t = 0; c.bounce = 1;
      S.happy++; S.totalHappy++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
      if (S.newbie && S.ev === 1) S.tutorServed++;
      snd.happy(Math.min(8, S.streak));
      g.fx.burst(bubX, HEAD_Y - 10, PINK, 10, 140, 3, 0.7);
      if (S.streak > 0 && S.streak % 4 === 0 && mult() > 1) g.fx.text(200, 250, 'STREAK x' + mult(), GOLD, 20);
      if (c.kind === 'critic') winGrand(g);
    } else {
      c.pat = Math.min(c.patMax, c.pat + 4); c.bounce = 0.6;
      g.sfx('coin', 2);
    }
    return true;
  }

  /* ---------- plates ---------- */
  function supplyInfo() {
    /* allocate plates on the belts and in the box to waiting guests, most impatient first;
       returns the food still missing (deficits) in that order */
    var pool = {}, i, k;
    function add(t) { pool[t] = (pool[t] || 0) + 1; }
    S.plates.forEach(function (p) { if (!p.spoiled && p.state === 'belt' && (p.spoilAt - S.time > 3)) add(p.type); });
    S.box.forEach(function (b) { add(b.type); });
    S.belts.forEach(function (b) { b.returns.forEach(function (r) { add(r.type); }); });
    var list = S.cust.filter(function (c) { return c && (c.state === 'wait' || c.state === 'in'); }).sort(function (a, b) { return a.pat - b.pat; });
    var def = [];
    list.forEach(function (c) {
      var ok = true;
      for (k = 0; k < c.order.length; k++) {
        if (c.done[k]) continue;
        var t = c.order[k];
        if (pool[t] > 0) pool[t]--; else { def.push({ t: t, c: c }); ok = false; }
      }
      if (ok && c.supT == null) {
        /* fairness record: how much of this guest's patience passed before
           everything they want was out on a belt or in the box */
        c.supT = S.time;
        var w = (S.time - c.born) / c.patMax, st = S.ev <= LAST ? S.sup.main : S.sup.enc;
        st.n++; if (w > 0.5) st.o50++; if (w > st.max) st.max = w;
        if (w > S.maxWaitFrac) S.maxWaitFrac = w;
      }
    });
    return def;
  }
  function chooseType() {
    var r = S.erng, def = supplyInfo(), nT = S.cf.types;
    if (def.length) {
      /* most of the time, and always once the most impatient guest has waited
         a third of their patience, the next plate is what someone still lacks */
      var urg = 1 - def[0].c.pat / def[0].c.patMax, roll = r();
      if (roll < S.cf.supply || urg > 0.33) return def[0].t;
    }
    var needs = [];
    S.cust.forEach(function (c) { if (c && c.state === 'wait') c.order.forEach(function (t, k) { if (!c.done[k]) needs.push(t); }); });
    if (needs.length && r() < 0.3) return needs[Math.floor(r() * needs.length)];
    return Math.floor(r() * nT);
  }
  function emit(g, bi) {
    var b = S.belts[bi], ret = b.returns.shift(), type, spoilAt;
    if (ret) { type = ret.type; spoilAt = ret.spoilAt; }
    else { type = chooseType(); spoilAt = S.cf.spoil ? S.time + S.cf.spoil * (0.9 + S.erng() * 0.25) : Infinity; }
    S.idc++;
    S.plates.push({ id: S.idc, type: type, belt: bi, s: 0, state: 'belt', spoilAt: spoilAt, spoiled: spoilAt <= S.time, born: S.time, wob: Math.random() * 6, held: false });
    snd.emerge();
  }
  function platePos(p) {
    if (p.held && S.drag && S.drag.plate === p) return { x: S.drag.x, y: S.drag.y, a: 0 };
    return loopPoint(S.belts[p.belt].L, p.s);
  }
  function pickPlate(x, y, rad) {
    var best = null, bd = rad || PICK_R, spoiledNear = null;
    S.plates.forEach(function (p) {
      if (p.state !== 'belt' || p.held) return;
      var q = platePos(p), d = TA.dist(x, y, q.x, q.y);
      if (d < bd) { if (p.spoiled) { spoiledNear = p; return; } bd = d; best = p; }
    });
    return best || (spoiledNear ? { spoiledHit: spoiledNear } : null);
  }
  function boxSlot(i) { return { x: BOX.x + 36 + i * 63, y: BOX.y + BOX.h / 2 + 2 }; }

  function grabToBox(g, p) {
    if (S.box.length >= 3) {
      S.boxShake = 0.35; g.sfx('miss'); g.fx.text(BOX.x + BOX.w / 2, BOX.y - 10, 'Box full: serve it or empty it', PINK, 13);
      return false;
    }
    var q = platePos(p), slot = boxSlot(S.box.length);
    p.state = 'gone'; p.held = false;
    S.box.push({ type: p.type, spoilAt: p.spoilAt, inT: 0, fx: q.x, fy: q.y });
    snd.grab(p.type);
    g.fx.burst(q.x, q.y, FOOD[p.type].col, 7, 110, 2.4, 0.4);
    var t = bestTarget(S.box.map(function (b) { return b.type; }));
    if (S.box.length >= 2 && t && t.pts >= 40) g.fx.ring(slot.x, slot.y, GOLD, 40, 0.3);
    return true;
  }
  function sendBox(g, target) {
    if (!S.box.length) {
      S.boxShake = 0.25; g.sfx('click');
      g.fx.text(BOX.x + BOX.w / 2, BOX.y - 10, 'Tap plates on the belt first', DIM, 13);
      return false;
    }
    var items = S.box.map(function (b) { return b.type; });
    var t = target ? (fitScore(target, items) >= 0 ? { c: target } : null) : bestTarget(items);
    if (!t) {
      S.boxShake = 0.35; g.sfx('miss');
      g.fx.text(BOX.x + BOX.w / 2, BOX.y - 10, target ? 'Not what they ordered' : 'Nobody ordered this box', PINK, 13);
      S.retPulse = 2;
      return false;
    }
    S.box = [];
    serve(g, t.c, items, { x: BOX.x + BOX.w / 2, y: BOX.y + BOX.h / 2 });
    return true;
  }
  function returnBox(g) {
    if (!S.box.length) { g.sfx('click'); return; }
    S.box.forEach(function (b, i) {
      var bi = S.belts.length > 1 ? i % S.belts.length : 0, sl = boxSlot(i);
      S.belts[bi].returns.push({ type: b.type, spoilAt: b.spoilAt });
      S.belts[bi].emitT = Math.min(S.belts[bi].emitT, 0.05);
      var L = S.belts[bi].L;
      S.flyers.push({ type: b.type, x0: sl.x, y0: sl.y, x1: L.cx, y1: L.y1, t: 0, d: 0.3, arc: 30, fade: true });
    });
    S.box = [];
    g.sfx('whoosh');
  }
  function directServe(g, p, x, y) {
    var c = seatAt(x, y);
    if (c && fitScore(c, [p.type]) >= 0) {
      p.state = 'gone'; p.held = false;
      serve(g, c, [p.type], { x: x, y: y });
      return true;
    }
    return false;
  }
  function seatAt(x, y) {
    if (y > SEAT_BOTTOM + 10) return null;
    var best = null, bd = 1e9;
    S.cust.forEach(function (c, i) {
      if (!c) return;
      var d = Math.abs(seatX(i, S.seats) - x);
      if (d < bd && d < (S.seats <= 3 ? 52 : S.seats === 4 ? 43 : 35)) { bd = d; best = c; }
    });
    return best;
  }

  /* ---------- evening flow ---------- */
  function endEvening(g) {
    S.phase = 'clear'; S.phaseT = 0;
    var bonus = 40 * S.ev + 30 * S.hearts;
    g.addScore(bonus);
    S.clearBonus = bonus;
    snd.clear();
    g.fx.flash(GOLD, 0.18);
    for (var i = 0; i < 26; i++) g.fx.burst(60 + Math.random() * 280, 230 + Math.random() * 180, [GOLD, PINK, CY, GRN][i % 4], 2, 160, 3, 0.9);
    S.cust.forEach(function (c) { if (c && c.state !== 'leaveA') { c.state = 'leaveH'; c.t = 0; } });
    S.plates.forEach(function (p) { p.fade = 0.0001; });
    S.box = [];
    S.drag = null; S.down = null;
  }
  function winGrand(g) {
    S.won = true; S.criticState = 'done';
    S.phase = 'win'; S.phaseT = 0;
    g.addScore(500 + 100 * S.hearts);
    snd.grand();
    g.fx.flash('#fff', 0.35); g.fx.shake(6, 0.4);
    S.cust.forEach(function (c) { if (c && c.kind !== 'critic' && c.state === 'wait') { c.state = 'leaveH'; c.t = 0; } });
    S.plates.forEach(function (p) { p.fade = 0.0001; });
    S.box = []; S.drag = null; S.down = null;
  }
  function loseHeart(g, c) {
    S.hearts--; S.angry++; S.streak = 0;
    if (c.supT == null && c.kind !== 'critic') (S.ev <= LAST ? S.sup.main : S.sup.enc).never++;
    var x = seatX(c.seat, S.seats);
    snd.angry(); g.buzz(60);
    g.fx.shake(7, 0.3); g.fx.flash(RED, 0.16);
    g.fx.text(x, BUB_Y, c.kind === 'critic' ? 'The Critic left!' : 'Left hungry', RED, 16);
    g.fx.burst(x, HEAD_Y - 20, '#9aa3c7', 12, 90, 3.2, 0.8);
    if (c.kind === 'critic') { S.criticState = 'waiting'; S.criticBack = 3; }
    if (S.hearts <= 0) { S.phase = 'dead'; S.phaseT = 0; S.drag = null; S.down = null; }
  }

  function finish(g) {
    var evName = S.ev <= LAST ? 'Evening ' + S.ev + ' (' + S.cf.name + ')' : S.cf.name;
    var msg = S.won ? 'Grand Opening beaten! You closed after ' + evName + '.' : 'The shop closed on ' + evName + '. ' + S.totalHappy + ' happy guests.';
    g.over({
      title: S.won ? 'What a night' : 'Closing time',
      message: msg,
      stats: [['Evening', S.ev <= LAST ? S.ev + ' / ' + LAST : 'Encore ' + (S.ev - LAST)], ['Happy guests', S.totalHappy], ['Bentos', S.bentos], ['Best streak', S.bestStreak]],
      delay: 700
    });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.time += dt; S.clock += dt;
    if (S.tag) { S.tag.t += dt; if (S.tag.t > 5) S.tag = null; }
    if (S.boxShake > 0) S.boxShake -= dt;
    if (S.retPulse > 0) S.retPulse -= dt;
    if (S.heartGain > 0) S.heartGain -= dt;
    S.belts.forEach(function (b) { b.phase += b.speed * dt * (S.phase === 'play' ? 1 : 0.25); });
    updateFlyers(dt);
    updateCustomers(g, dt);
    updateBox(g, dt);
    if (S.phase === 'card') {
      S.phaseT += dt;
      if (S.phaseT >= S.cardDur) startPlay(g);
      return;
    }
    if (S.phase === 'clear') {
      S.phaseT += dt; fadePlates(dt);
      if (S.phaseT > 2.6) startEvening(g, S.ev + 1);
      return;
    }
    if (S.phase === 'win') {
      S.phaseT += dt; fadePlates(dt);
      if (Math.random() < dt * 9) { var x = 50 + Math.random() * 300, y = 210 + Math.random() * 220; g.fx.burst(x, y, [GOLD, PINK, CY, GRN, VIO][Math.floor(Math.random() * 5)], 22, 260, 3, 0.9); g.sfx('pop', Math.floor(Math.random() * 8)); }
      if (S.phaseT > 4.6) startEvening(g, S.ev + 1);
      return;
    }
    if (S.phase === 'dead') {
      S.phaseT += dt;
      if (S.phaseT > 0.9 && g.state() === 'play') finish(g);
      return;
    }
    /* play */
    S.phaseT += dt;
    var bi;
    for (bi = 0; bi < S.belts.length; bi++) {
      var b = S.belts[bi];
      b.emitT -= dt;
      if (b.emitT <= 0) {
        var minS = 1e9;
        S.plates.forEach(function (p) { if (p.belt === bi && p.state === 'belt') minS = Math.min(minS, p.s); });
        if (minS >= MIN_GAP) { emit(g, bi); b.emitT = b.returns.length ? 0.05 : b.gap * (0.85 + S.erng() * 0.3); if (S.lacking) b.emitT = Math.min(b.emitT, 0.7); }
      }
    }
    for (var i = S.plates.length - 1; i >= 0; i--) {
      var p = S.plates[i];
      if (p.state === 'gone') { S.plates.splice(i, 1); continue; }
      p.s += S.belts[p.belt].speed * dt;
      if (!p.spoiled && S.time >= p.spoilAt) {
        p.spoiled = true; S.spoiled++;
        if (!p.held) { var q = platePos(p); g.fx.burst(q.x, q.y, '#7d8a5a', 6, 60, 2.4, 0.6); }
        if (p.held && S.drag && S.drag.plate === p) { S.drag = null; p.held = false; }
      }
      if (p.s >= S.belts[p.belt].L.P && !p.held) S.plates.splice(i, 1);
    }
    /* arrivals */
    var cf = S.cf;
    if (S.criticState === 'waiting' && S.happy >= S.goal) {
      if (S.criticBack > 0) S.criticBack -= dt;
      else if (spawnCustomer(g, true)) S.criticState = 'seated';
    } else if (S.criticState === 'none' || S.happy < S.goal) {
      S.arriveT -= dt;
      if (S.arriveT <= 0) {
        if (spawnCustomer(g, false)) {
          S.fillN++;
          S.arriveT = S.fillN < S.seats ? (S.ev === 1 ? 1.6 : 1.1) : cf.arrive[0] + S.erng() * (cf.arrive[1] - cf.arrive[0]);
        } else S.arriveT = 0.3;
      }
    }
    S.lacking = supplyInfo().length > 0;
    if (S.criticState === 'none' && S.happy >= S.goal) endEvening(g);
  }
  function fadePlates(dt) {
    for (var i = S.plates.length - 1; i >= 0; i--) {
      var p = S.plates[i];
      p.s += S.belts[p.belt].speed * dt * 2.5;
      p.fade = (p.fade || 0) + dt * 1.6;
      if (p.fade >= 1) S.plates.splice(i, 1);
    }
  }
  function updateFlyers(dt) {
    for (var i = S.flyers.length - 1; i >= 0; i--) { var f = S.flyers[i]; f.t += dt; if (f.t >= f.d) S.flyers.splice(i, 1); }
  }
  function updateBox(g, dt) {
    for (var i = S.box.length - 1; i >= 0; i--) {
      var b = S.box[i];
      b.inT += dt;
      if (S.phase === 'play' && S.time >= b.spoilAt) {
        var sl = boxSlot(i);
        S.box.splice(i, 1); S.spoiled++;
        snd.spoil(); g.fx.burst(sl.x, sl.y, '#8fa060', 14, 120, 3, 0.7);
        g.fx.text(sl.x, sl.y - 34, 'Spoiled!', '#b9cf7a', 15);
        S.boxShake = 0.3;
      }
    }
  }
  function updateCustomers(g, dt) {
    S.cust.forEach(function (c, i) {
      if (!c) return;
      c.t += dt;
      if (c.bounce > 0) c.bounce = Math.max(0, c.bounce - dt * 2.5);
      c.look.blink -= dt; if (c.look.blink < -0.12) c.look.blink = 2 + Math.random() * 3;
      if (c.state === 'in' && c.t > 0.45) { c.state = 'wait'; c.t = 0; }
      if (c.state === 'wait' && S.phase === 'play') {
        c.pat -= dt;
        if (c.pat <= 0) { c.state = 'leaveA'; c.t = 0; loseHeart(g, c); }
      }
      if (c.state === 'eat' && c.t > 0.9) { c.state = 'leaveH'; c.t = 0; }
      if ((c.state === 'leaveH' || c.state === 'leaveA') && c.t > 0.7) {
        S.cust[i] = null;
        if (S.phase === 'play') S.arriveT = Math.max(S.arriveT, S.cf.arrive[0] * 0.7);
      }
    });
  }

  /* ---------- input ---------- */
  function down(g, p, e) {
    S.input = e && e.pointerType === 'mouse' ? 'mouse' : 'touch';
    S.ptr = { x: p.x, y: p.y };
    if (S.phase === 'card') {
      if (S.ev === 1 && !S.touched) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.6); /* the card was read while waiting */
      else if (S.phaseT > 0.7) S.phaseT = S.cardDur;
      S.touched = true;
      return;
    }
    S.touched = true;
    if (S.phase !== 'play') return;
    var hit = pickPlate(p.x, p.y);
    if (hit && hit.spoiledHit) { g.sfx('miss'); var q = platePos(hit.spoiledHit); g.fx.text(q.x, q.y - 26, 'Spoiled', '#b9cf7a', 13); hit = null; }
    S.down = { x: p.x, y: p.y, plate: hit };
  }
  function move(g, p) {
    S.ptr = { x: p.x, y: p.y };
    if (!S.down || S.phase !== 'play') return;
    if (S.down.plate && !S.drag && TA.dist(p.x, p.y, S.down.x, S.down.y) > 16 && S.down.plate.state === 'belt' && !S.down.plate.spoiled) {
      S.drag = { plate: S.down.plate, x: p.x, y: p.y };
      S.down.plate.held = true;
      snd.grab(S.down.plate.type);
    }
    if (S.drag) { S.drag.x = p.x; S.drag.y = p.y; }
  }
  function up(g, p, info) {
    var d = S.down; S.down = null;
    if (S.phase !== 'play' || !d) { S.drag = null; return; }
    if (S.drag) {
      var pl = S.drag.plate; S.drag = null;
      if (pl.state !== 'belt') return;
      if (p.y < SEAT_BOTTOM + 10) {
        if (!directServe(g, pl, p.x, p.y)) { pl.held = false; g.sfx('miss'); g.fx.text(p.x, p.y + 20, 'Not their order', PINK, 13); }
        return;
      }
      if (inRect(p, BOX, 26)) { if (!grabToBox(g, pl)) pl.held = false; return; }
      pl.held = false; snd.drop();
      return;
    }
    if (d.plate) { if (d.plate.state === 'belt' && !d.plate.spoiled) grabToBox(g, d.plate); return; }
    if (inRect(p, BOX, 10)) { sendBox(g, null); return; }
    if (TA.dist(p.x, p.y, RET.x, RET.y) < RET.r + 10) { returnBox(g); return; }
    if (p.y < SEAT_BOTTOM + 10) {
      var c = seatAt(p.x, p.y);
      if (c && S.box.length) sendBox(g, c);
      return;
    }
    /* a tap just missed a moving plate: be forgiving */
    var late = pickPlate(p.x, p.y, PICK_R + 12);
    if (late && !late.spoiledHit) grabToBox(g, late);
  }
  function key(g, code) {
    S.input = 'key';
    if (S.phase === 'card' && S.ev === 1 && !S.touched) { S.touched = true; S.phaseT = Math.max(S.phaseT, S.cardDur - 0.6); return; }
    S.touched = true;
    if (S.phase === 'card') { if (code === 'Space' || code === 'Enter') S.phaseT = Math.max(S.phaseT, S.cardDur); return; }
    if (S.phase !== 'play') return;
    var m = /^(?:Digit|Numpad)([1-6])$/.exec(code);
    if (m) {
      var t = +m[1] - 1;
      if (t >= S.cf.types) return;
      var best = null;
      S.plates.forEach(function (p) {
        if (p.state !== 'belt' || p.held || p.spoiled || p.type !== t) return;
        if (!best || p.s / S.belts[p.belt].L.P > best.s / S.belts[best.belt].L.P) best = p;
      });
      if (best) grabToBox(g, best); else { g.sfx('miss'); g.fx.text(200, BOX.y - 10, 'No ' + FOOD[t].name + ' on the belt', DIM, 13); }
      return;
    }
    if (code === 'Space' || code === 'Enter') sendBox(g, null);
    else if (code === 'KeyX' || code === 'Backspace' || code === 'KeyZ') returnBox(g);
  }

  /* ---------- drawing: food and plates ---------- */
  function drawFood(ctx, t, x, y, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    switch (t) {
      case 0: /* maki roll */
        ctx.fillStyle = '#18231f'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f6f2ea'; ctx.beginPath(); ctx.arc(0, 0, 8.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff6f9f'; ctx.beginPath(); ctx.arc(-0.8, 0.4, 4.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#7ccf5a'; ctx.beginPath(); ctx.arc(3.2, -2.6, 1.8, 0, TAU); ctx.fill();
        break;
      case 1: /* rice ball */
        ctx.fillStyle = '#f7f5ef'; ctx.strokeStyle = '#f7f5ef'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(10, 7.5); ctx.lineTo(-10, 7.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#17212b'; ctx.fillRect(-5, 1.5, 10, 8.5);
        ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-3, -3, 1.6, 0, TAU); ctx.fill();
        break;
      case 2: /* tempura shrimp */
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#d9902c'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(1, 4, 8, Math.PI * 1.02, Math.PI * 1.95); ctx.stroke();
        ctx.strokeStyle = '#ffc95a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(1, 4, 8, Math.PI * 1.02, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = '#fff0b8';
        for (var i = 0; i < 4; i++) { var a = Math.PI * (1.12 + i * 0.22); ctx.beginPath(); ctx.arc(1 + Math.cos(a) * 8, 4 + Math.sin(a) * 8, 1.3, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#ff6a4d'; ctx.beginPath(); ctx.moveTo(8.5, 1); ctx.lineTo(13, -4); ctx.lineTo(12.5, 4); ctx.closePath(); ctx.fill();
        break;
      case 3: /* edamame */
        ctx.rotate(-0.5);
        ctx.fillStyle = '#6fb83a'; TA.rrect(ctx, -12, -5.5, 24, 11, 5.5); ctx.fill();
        ctx.fillStyle = '#b6ec6a';
        for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.arc(j * 7, 0, 3.6, 0, TAU); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-8, -1.5, 1.1, 0, TAU); ctx.fill();
        break;
      case 4: /* mochi */
        ctx.fillStyle = '#d7c1ff'; ctx.beginPath(); ctx.ellipse(0, 2, 11, 9, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#efe4ff'; ctx.beginPath(); ctx.ellipse(0, 0.5, 9.5, 7.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-3.5, -2.5, 2.6, 1.6, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#7ccf5a'; ctx.beginPath(); ctx.ellipse(3, -7, 4, 1.8, -0.5, 0, TAU); ctx.fill();
        break;
      case 5: /* dumpling */
        ctx.fillStyle = '#f2e7d2'; ctx.beginPath(); ctx.moveTo(-12, 5); ctx.quadraticCurveTo(0, -16, 12, 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0cfae'; ctx.fillRect(-12, 4, 24, 2.5);
        ctx.strokeStyle = '#c9b58e'; ctx.lineWidth = 1.2;
        for (var m = -2; m <= 2; m++) { ctx.beginPath(); ctx.moveTo(m * 3.6, -5 + Math.abs(m) * 1.6); ctx.lineTo(m * 2.6, -1 + Math.abs(m)); ctx.stroke(); }
        break;
    }
    ctx.restore();
  }
  function drawPlate(ctx, t, x, y, k, o) {
    o = o || {};
    var col = o.spoiled ? '#59605a' : FOOD[t].col;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.translate(x, y); ctx.scale(k, k);
    if (!o.flat) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(1.5, 4, 20, 15, 0, 0, TAU); ctx.fill(); }
    if (!o.spoiled && !o.nog) { var a0 = ctx.globalAlpha; glow(ctx, 0, 0, 30, col, 0.5 * a0); ctx.globalAlpha = a0; }
    ctx.fillStyle = o.spoiled ? '#3a3f3a' : '#dfe4f6'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(0, 0, 17.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = o.spoiled ? '#4a4f48' : '#f3f5fd'; ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, TAU); ctx.fill();
    if (o.spoiled) {
      ctx.globalAlpha *= 0.55; drawFood(ctx, t, 0, 0, 1); ctx.globalAlpha /= 0.55;
      ctx.fillStyle = 'rgba(110,140,60,0.45)'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(170,200,100,0.8)'; ctx.lineWidth = 1.6;
      for (var i = -1; i <= 1; i++) { var ph = S ? S.clock * 3 + i : 0; ctx.beginPath(); ctx.moveTo(i * 7, -14); ctx.quadraticCurveTo(i * 7 + Math.sin(ph) * 4, -20, i * 7, -26); ctx.stroke(); }
    } else drawFood(ctx, t, 0, 0, 1);
    if (o.fresh != null && o.fresh < 1 && !o.spoiled) {
      var f = C(o.fresh, 0, 1), fc = f > 0.5 ? GRN : f > 0.25 ? GOLD : RED;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 22.5, 0, TAU); ctx.stroke();
      ctx.strokeStyle = fc; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22.5, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- drawing: scene ---------- */
  function drawBackground(ctx, g) {
    var ev = S ? S.ev : 1, night = C((ev - 1) / 6, 0, 1);
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, night > 0.5 ? '#0d0a1f' : '#140f2a');
    gr.addColorStop(0.28, '#111522');
    gr.addColorStop(1, '#080A12');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    /* wall slats behind the guests */
    ctx.fillStyle = 'rgba(139,92,246,0.06)';
    for (var x = 8; x < W; x += 26) ctx.fillRect(x, 44, 12, COUNTER_Y - 44);
    /* window strip with a dusk to night sky */
    var wg = ctx.createLinearGradient(0, 44, 0, 110);
    wg.addColorStop(0, hexA(night > 0.6 ? '#1b2a6a' : '#5a2a6a', 0.35)); wg.addColorStop(1, 'rgba(17,21,34,0)');
    ctx.fillStyle = wg; ctx.fillRect(0, 44, W, 70);
    /* hanging lanterns */
    var cl = S ? S.clock : (g ? g.t : 0);
    for (var i = 0; i < 6; i++) {
      var lx = 33 + i * 67, sw = Math.sin(cl * 1.3 + i) * 3, ly = 54;
      var col = [PINK, GOLD, CY][i % 3];
      ctx.strokeStyle = 'rgba(200,200,255,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx, 40); ctx.lineTo(lx + sw, ly - 8); ctx.stroke();
      glow(ctx, lx + sw, ly, 26, col, 0.35);
      ctx.fillStyle = hexA(col, 0.75); ctx.beginPath(); ctx.ellipse(lx + sw, ly, 7, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(lx + sw - 5, ly - 10, 10, 2.5); ctx.fillRect(lx + sw - 5, ly + 8, 10, 2.5);
    }
    /* floor of the kitchen inside the loop */
    ctx.save();
    TA.rrect(ctx, OUTER.x0 + 26, OUTER.y0 + 26, OUTER.x1 - OUTER.x0 - 52, OUTER.y1 - OUTER.y0 - 52, 30); ctx.clip();
    ctx.fillStyle = '#0d1120'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(77,141,255,0.07)'; ctx.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 22) { ctx.beginPath(); ctx.moveTo(gx, 200); ctx.lineTo(gx, 460); ctx.stroke(); }
    for (var gy = 230; gy < 460; gy += 22) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    ctx.restore();
    /* lower floor */
    var fg = ctx.createLinearGradient(0, 456, 0, H);
    fg.addColorStop(0, 'rgba(139,92,246,0.06)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg; ctx.fillRect(0, 456, W, H - 456);
  }
  function drawChef(ctx) {
    var x = 200, y = 326, t = S.clock, busy = S.phase === 'play' ? 1 : 0.3;
    var hasInner = S.belts.length > 1;
    if (!hasInner) {
      /* stove and pots */
      ctx.fillStyle = '#1a1f36'; TA.rrect(ctx, 112, 352, 176, 30, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 112, 352, 176, 30, 8); ctx.stroke();
      [[140, 350, PINK], [260, 350, GOLD]].forEach(function (pp, i) {
        glow(ctx, pp[0], pp[1] + 6, 26, pp[2], 0.3);
        ctx.fillStyle = '#2a3150'; TA.rrect(ctx, pp[0] - 17, pp[1] - 14, 34, 18, 5); ctx.fill();
        ctx.fillStyle = '#3a4268'; ctx.fillRect(pp[0] - 20, pp[1] - 16, 40, 4);
        for (var k = 0; k < 3; k++) {
          var ph = (t * 0.6 + k * 0.33 + i * 0.5) % 1;
          ctx.fillStyle = 'rgba(220,225,255,' + (0.18 * (1 - ph)) + ')';
          ctx.beginPath(); ctx.arc(pp[0] + Math.sin(ph * 6 + k) * 5, pp[1] - 20 - ph * 34, 4 + ph * 6, 0, TAU); ctx.fill();
        }
      });
    }
    var sc = hasInner ? 0.72 : 1, bob = Math.sin(t * 4 * busy) * 1.5;
    if (hasInner) y = 323;
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(sc, sc);
    glow(ctx, 0, -6, 46, CY, 0.18);
    /* body */
    ctx.fillStyle = '#e8ecff'; TA.rrect(ctx, -20, 2, 40, 30, 12); ctx.fill();
    ctx.fillStyle = PINK; ctx.fillRect(-20, 10, 40, 4);
    /* arms working */
    var arm = Math.sin(t * 9 * busy) * 5;
    ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 10); ctx.lineTo(-26, 20 + arm); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, 10); ctx.lineTo(26, 20 - arm); ctx.stroke();
    ctx.fillStyle = '#f0c49c'; ctx.beginPath(); ctx.arc(-26, 21 + arm, 4, 0, TAU); ctx.arc(26, 21 - arm, 4, 0, TAU); ctx.fill();
    /* head */
    ctx.fillStyle = '#f0c49c'; ctx.beginPath(); ctx.arc(0, -10, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1b1b2a'; ctx.beginPath(); ctx.arc(-4.5, -11, 1.8, 0, TAU); ctx.arc(4.5, -11, 1.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7a3b2e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -7, 4, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.fillStyle = '#2b1d14'; ctx.fillRect(-7, -4.5, 14, 2.2);
    /* hat */
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-7, -30, 8, 0, TAU); ctx.arc(0, -34, 9, 0, TAU); ctx.arc(7, -30, 8, 0, TAU); ctx.fill();
    ctx.fillRect(-11, -28, 22, 8);
    ctx.restore();
  }
  function drawBelt(ctx, b) {
    var L = b.L;
    function path(off) {
      ctx.beginPath();
      TA.rrect(ctx, L.x0 - off, L.y0 - off, L.x1 - L.x0 + off * 2, L.y1 - L.y0 + off * 2, L.r + off);
    }
    ctx.save();
    ctx.lineWidth = 50; ctx.strokeStyle = '#161b30'; path(0); ctx.stroke();
    ctx.lineWidth = 44; ctx.strokeStyle = '#1d2340'; path(0); ctx.stroke();
    /* moving slats */
    ctx.strokeStyle = 'rgba(140,155,220,0.16)'; ctx.lineWidth = 2;
    var n = Math.floor(L.P / 20), off = b.phase % 20;
    for (var i = 0; i < n; i++) {
      var q = loopPoint(L, i * 20 + off), nx = Math.cos(q.a + Math.PI / 2), ny = Math.sin(q.a + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(q.x - nx * 19, q.y - ny * 19); ctx.lineTo(q.x + nx * 19, q.y + ny * 19); ctx.stroke();
    }
    /* neon rails */
    var rc = L === OUTER ? CY : BLU;
    ctx.globalAlpha = 0.25; ctx.lineWidth = 6; ctx.strokeStyle = rc; path(25); ctx.stroke(); path(-25); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 1.6; path(25); ctx.stroke(); path(-25); ctx.stroke();
    ctx.restore();
  }
  function drawHatch(ctx, b) {
    var L = b.L, x = L.cx, y = L.y1;
    ctx.save();
    ctx.fillStyle = '#0a0d18'; TA.rrect(ctx, x - 26, y - 30, 52, 60, 12); ctx.fill();
    ctx.strokeStyle = L === OUTER ? CY : BLU; ctx.lineWidth = 2; TA.rrect(ctx, x - 26, y - 30, 52, 60, 12); ctx.stroke();
    /* curtain */
    var cols = [PINK, VIO, PINK];
    for (var i = 0; i < 3; i++) { ctx.fillStyle = hexA(cols[i], 0.8); TA.rrect(ctx, x - 22 + i * 15, y - 27, 13, 22 + Math.sin(S.clock * 2 + i) * 1.5, 4); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x, y - 16, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawPlates(ctx) {
    S.plates.forEach(function (p) {
      if (p.held && S.drag && S.drag.plate === p) return;
      var L = S.belts[p.belt].L, q = loopPoint(L, p.s);
      var k = 1, a = 1;
      if (p.s < 24) k = 0.5 + 0.5 * p.s / 24;
      if (p.s > L.P - 24) k = 0.5 + 0.5 * (L.P - p.s) / 24;
      if (p.fade) a = 1 - p.fade;
      var wob = Math.sin(S.clock * 5 + p.wob) * 0.8;
      drawPlate(ctx, p.type, q.x, q.y + wob, k, { spoiled: p.spoiled, alpha: a, fresh: S.cf.spoil ? (p.spoilAt - S.time) / S.cf.spoil : null });
    });
  }

  function drawCustomer(ctx, c, x) {
    var L = c.look, t = c.t, dy = 0, alpha = 1, sx = 0;
    if (c.state === 'in') dy = (1 - TA.ease(t / 0.45)) * 46 - Math.sin(C(t / 0.45, 0, 1) * Math.PI) * 6;
    if (c.state === 'leaveH') { dy = TA.ease(t / 0.7) * 52; alpha = 1 - C((t - 0.3) / 0.4, 0, 1); }
    if (c.state === 'leaveA') { dy = TA.ease(t / 0.7) * 52; alpha = 1 - C((t - 0.3) / 0.4, 0, 1); sx = Math.sin(t * 50) * 3 * (1 - t); }
    var frac = c.patMax ? c.pat / c.patMax : 1;
    if (c.state === 'wait' && frac < 0.25) sx += Math.sin(S.clock * 30) * 1.2;
    dy -= Math.sin(c.bounce * Math.PI) * 8;
    var hy = HEAD_Y + dy, critic = c.kind === 'critic';
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x + sx, 0);
    /* body */
    var shirt = critic ? '#3b2a6e' : L.shirt;
    ctx.fillStyle = shirt; TA.rrect(ctx, -23, hy + 13, 46, 44, 16); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; TA.rrect(ctx, -23, hy + 13, 46, 8, 6); ctx.fill();
    if (critic) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(0, hy + 16); ctx.lineTo(-5, hy + 22); ctx.lineTo(0, hy + 30); ctx.lineTo(5, hy + 22); ctx.fill(); }
    /* head */
    var skin = L.skin;
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, hy, 17, 0, TAU); ctx.fill();
    if (c.state === 'leaveA') { ctx.fillStyle = 'rgba(255,60,90,0.3)'; ctx.beginPath(); ctx.arc(0, hy, 17, 0, TAU); ctx.fill(); }
    /* hair */
    ctx.fillStyle = critic ? '#2b2f4a' : L.hair;
    switch (critic ? 99 : L.style) {
      case 0: ctx.beginPath(); ctx.arc(0, hy - 4, 17, Math.PI, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, hy - 22, 7, 0, TAU); ctx.fill(); break;
      case 1: ctx.beginPath(); ctx.moveTo(-17, hy - 3); for (var i = 0; i <= 6; i++) ctx.lineTo(-17 + i * 5.7, hy - 14 - (i % 2 ? 10 : 2)); ctx.lineTo(17, hy - 3); ctx.closePath(); ctx.fill(); break;
      case 2: ctx.beginPath(); ctx.arc(0, hy - 2, 19, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(19, hy + 8); ctx.lineTo(13, hy + 8); ctx.lineTo(13, hy - 4); ctx.lineTo(-13, hy - 4); ctx.lineTo(-13, hy + 8); ctx.lineTo(-19, hy + 8); ctx.closePath(); ctx.fill(); break;
      case 3: ctx.beginPath(); ctx.arc(0, hy - 5, 17, Math.PI, TAU); ctx.fill(); ctx.fillRect(-2, hy - 8, 24, 5); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-14, hy - 12, 28, 2); break;
      case 4: ctx.fillStyle = L.shirt; ctx.fillRect(-17, hy - 11, 34, 5); break;
      default: ctx.beginPath(); ctx.arc(0, hy - 3, 18, Math.PI, TAU); ctx.fill(); ctx.fillRect(-18, hy - 3, 6, 20); ctx.fillRect(12, hy - 3, 6, 20); break;
      case 99:
        ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(-2, hy - 15, 19, 7, -0.15, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(-2, hy - 22, 3, 0, TAU); ctx.fill();
        glow(ctx, 0, hy - 16, 30, GOLD, 0.35);
    }
    /* face */
    var mood = c.state === 'eat' || c.state === 'leaveH' ? 'joy' : c.state === 'leaveA' ? 'mad' : frac > 0.5 ? 'ok' : frac > 0.25 ? 'meh' : 'worry';
    ctx.strokeStyle = '#1b1b2a'; ctx.fillStyle = '#1b1b2a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    if (mood === 'joy') {
      ctx.beginPath(); ctx.arc(-6, hy + 1, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(6, hy + 1, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else if (L.blink < 0) {
      ctx.beginPath(); ctx.moveTo(-8, hy); ctx.lineTo(-4, hy); ctx.moveTo(4, hy); ctx.lineTo(8, hy); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(-6, hy, 2.2, 0, TAU); ctx.arc(6, hy, 2.2, 0, TAU); ctx.fill();
    }
    if (critic) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(6, hy, 5, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(10, hy + 3); ctx.lineTo(12, hy + 12); ctx.stroke(); ctx.strokeStyle = '#1b1b2a'; ctx.lineWidth = 2; }
    if (mood === 'worry' || mood === 'mad') {
      ctx.beginPath(); ctx.moveTo(-10, hy - 7); ctx.lineTo(-3, hy - 4); ctx.moveTo(10, hy - 7); ctx.lineTo(3, hy - 4); ctx.stroke();
    }
    if (c.state === 'eat') {
      var o = Math.abs(Math.sin(t * 14)) * 3.5 + 1;
      ctx.fillStyle = '#7a2b3a'; ctx.beginPath(); ctx.ellipse(0, hy + 8, 4, o, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,120,150,0.45)'; ctx.beginPath(); ctx.arc(-11, hy + 5, 3.5, 0, TAU); ctx.arc(11, hy + 5, 3.5, 0, TAU); ctx.fill();
    } else if (mood === 'joy' || mood === 'ok') {
      ctx.beginPath(); ctx.arc(0, hy + 4, mood === 'joy' ? 6 : 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (mood === 'meh') {
      ctx.beginPath(); ctx.moveTo(-4, hy + 8); ctx.lineTo(4, hy + 8); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, hy + 12, 4.5, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
      if (mood === 'worry') { ctx.fillStyle = '#7fd3ff'; ctx.beginPath(); ctx.moveTo(14, hy - 8); ctx.quadraticCurveTo(18, hy - 1, 14, hy + 1); ctx.quadraticCurveTo(10, hy - 1, 14, hy - 8); ctx.fill(); }
    }
    if (c.state === 'leaveA') {
      ctx.strokeStyle = 'rgba(255,120,140,0.8)'; ctx.lineWidth = 2;
      for (var s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(s * 12, hy - 18); ctx.quadraticCurveTo(s * 18, hy - 26 - t * 10, s * 12, hy - 34 - t * 14); ctx.stroke(); }
    }
    ctx.restore();
  }
  function drawBubble(ctx, c, x) {
    if (c.state !== 'wait' && c.state !== 'in') return;
    var n = c.order.length, sp = n === 3 ? 29 : 30, w = n === 1 ? 50 : n * sp + 8, h = 46;
    var app = c.state === 'in' ? Math.max(0.05, TA.ease(c.t / 0.45)) : 1;
    var frac = C(c.pat / c.patMax, 0, 1), col = c.kind === 'critic' ? GOLD : frac > 0.5 ? GRN : frac > 0.25 ? GOLD : RED;
    var sh = frac < 0.25 && c.state === 'wait' ? Math.sin(S.clock * 26) * 1.5 : 0;
    ctx.save(); ctx.translate(x + sh, BUB_Y); ctx.scale(app, app);
    glow(ctx, 0, 0, w * 0.75, col, 0.22);
    ctx.fillStyle = 'rgba(14,18,34,0.94)'; TA.rrect(ctx, -w / 2, -h / 2, w, h, 20); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-7, h / 2 - 1); ctx.lineTo(0, h / 2 + 9); ctx.lineTo(7, h / 2 - 1); ctx.fill();
    ctx.strokeStyle = hexA(col, 0.9); ctx.lineWidth = 2; TA.rrect(ctx, -w / 2, -h / 2, w, h, 20); ctx.stroke();
    if (c.kind === 'critic') { ctx.strokeStyle = hexA(GOLD, 0.5); ctx.setLineDash([4, 4]); TA.rrect(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 23); ctx.stroke(); ctx.setLineDash([]); }
    for (var i = 0; i < n; i++) {
      var ix = (i - (n - 1) / 2) * sp;
      drawPlate(ctx, c.order[i], ix, 0, 0.72, { flat: true, nog: true, alpha: c.done[i] ? 0.35 : 1 });
      if (c.done[i]) { ctx.strokeStyle = GRN; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ix - 6, 0); ctx.lineTo(ix - 1, 5); ctx.lineTo(ix + 7, -6); ctx.stroke(); }
    }
    if (c.kind === 'picky' || c.kind === 'critic') {
      ctx.fillStyle = c.kind === 'critic' ? GOLD : VIO; TA.rrect(ctx, -22, -h / 2 - 9, 44, 13, 6); ctx.fill();
      txt(ctx, c.kind === 'critic' ? 'CRITIC' : 'PICKY', 0, -h / 2 - 2.5, 9, '#0b0e1a');
    }
    ctx.restore();
    /* patience bar */
    if (c.state === 'wait') {
      var bw = Math.max(40, w - 10), by = BUB_Y + 26;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; TA.rrect(ctx, x - bw / 2, by, bw, 5, 2.5); ctx.fill();
      ctx.fillStyle = col; TA.rrect(ctx, x - bw / 2, by, bw * frac, 5, 2.5); ctx.fill();
    }
  }
  function drawCounter(ctx) {
    var gr = ctx.createLinearGradient(0, COUNTER_Y, 0, COUNTER_Y + 18);
    gr.addColorStop(0, '#3a2a5a'); gr.addColorStop(1, '#1f1733');
    ctx.fillStyle = gr; ctx.fillRect(0, COUNTER_Y, W, 18);
    ctx.fillStyle = hexA(PINK, 0.7); ctx.fillRect(0, COUNTER_Y, W, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(0, COUNTER_Y + 18, W, 4);
  }

  function drawBox(ctx) {
    var sh = S.boxShake > 0 ? Math.sin(S.boxShake * 60) * 4 * (S.boxShake / 0.35) : 0;
    var items = S.box.map(function (b) { return b.type; });
    var tgt = items.length ? bestTarget(items) : null;
    var x = BOX.x + sh, y = BOX.y;
    ctx.save();
    if (tgt) glow(ctx, x + BOX.w / 2, y + BOX.h / 2, 140, tgt.pts >= 40 ? GOLD : GRN, 0.25 + 0.1 * Math.sin(S.clock * 6));
    ctx.fillStyle = '#2a1430'; TA.rrect(ctx, x, y, BOX.w, BOX.h, 14); ctx.fill();
    var lg = ctx.createLinearGradient(0, y, 0, y + BOX.h);
    lg.addColorStop(0, 'rgba(255,255,255,0.08)'); lg.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = lg; TA.rrect(ctx, x, y, BOX.w, BOX.h, 14); ctx.fill();
    ctx.strokeStyle = tgt ? (tgt.pts >= 40 ? GOLD : GRN) : hexA(PINK, 0.65); ctx.lineWidth = tgt ? 3 : 2; TA.rrect(ctx, x, y, BOX.w, BOX.h, 14); ctx.stroke();
    for (var i = 0; i < 3; i++) {
      var sl = boxSlot(i);
      ctx.fillStyle = '#170a1c'; TA.rrect(ctx, sl.x + sh - 28, sl.y - 28, 56, 56, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.25)'; ctx.lineWidth = 1.2; TA.rrect(ctx, sl.x + sh - 28, sl.y - 28, 56, 56, 9); ctx.stroke();
    }
    S.box.forEach(function (b, i) {
      var sl = boxSlot(i), e = TA.ease(b.inT / 0.22), bx = TA.lerp(b.fx, sl.x + sh, e), by = TA.lerp(b.fy, sl.y, e) - Math.sin(e * Math.PI) * 30;
      drawPlate(ctx, b.type, bx, by, 1.05, { flat: e < 1, fresh: S.cf.spoil ? (b.spoilAt - S.time) / S.cf.spoil : null });
    });
    ctx.restore();
    /* the empty button */
    var pulse = S.retPulse > 0 ? 0.5 + 0.5 * Math.sin(S.clock * 12) : 0, has = S.box.length > 0;
    ctx.save();
    ctx.globalAlpha = has ? 1 : 0.4;
    ctx.fillStyle = '#151a2e'; ctx.beginPath(); ctx.arc(RET.x, RET.y, RET.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = pulse ? PINK : hexA(CY, 0.7); ctx.lineWidth = 2 + pulse * 2; ctx.beginPath(); ctx.arc(RET.x, RET.y, RET.r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = TXT; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(RET.x, RET.y - 2, 10, Math.PI * 0.9, Math.PI * 2.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(RET.x - 15, RET.y - 6); ctx.lineTo(RET.x - 10, RET.y + 1); ctx.lineTo(RET.x - 4, RET.y - 5); ctx.stroke();
    txt(ctx, 'Empty', RET.x, RET.y + 19, 9, DIM);
    ctx.restore();
    /* preview panel */
    var px = 340, py = 520;
    if (tgt) {
      var tot = Math.round(tgt.pts * mult());
      txt(ctx, '+' + tot, px, py - 10, 24, tgt.pts >= 40 ? GOLD : GRN);
      txt(ctx, S.input === 'key' ? 'Space: serve' : 'Tap box', px, py + 13, 11, TXT, 'center', '700');
      /* line to the guest */
      var gx = seatX(tgt.c.seat, S.seats);
      ctx.save(); ctx.globalAlpha = 0.35 + 0.2 * Math.sin(S.clock * 6); ctx.strokeStyle = tgt.pts >= 40 ? GOLD : GRN; ctx.lineWidth = 2; ctx.setLineDash([5, 7]); ctx.lineDashOffset = -S.clock * 30;
      ctx.beginPath(); ctx.moveTo(BOX.x + BOX.w / 2, BOX.y); ctx.quadraticCurveTo(gx, 330, gx, BUB_Y + 40); ctx.stroke(); ctx.restore();
      /* the bento hint: one more of the same */
      if (items.length < 3 && tgt.c.kind !== 'critic') {
        var more = items.concat([items[0]]);
        var s2 = fitScore(tgt.c, more);
        if (s2 > tgt.pts && S.ev >= 2) txt(ctx, '1 more: +' + Math.round(s2 * mult()), BOX.x + BOX.w / 2, BOX.y - 10, 12, GOLD, 'center', '700');
      }
    } else if (S.box.length) {
      txt(ctx, 'No match', px, py - 6, 13, PINK);
      txt(ctx, 'Empty it', px, py + 12, 11, DIM, 'center', '700');
    } else {
      txt(ctx, 'Your box', px, py - 6, 13, DIM);
      if (mult() > 1) txt(ctx, 'Streak x' + mult(), px, py + 12, 11, GOLD, 'center', '700');
    }
    if (tgt && mult() > 1) txt(ctx, 'Streak x' + mult(), px, py + 30, 10, GOLD, 'center', '700');
  }
  function drawLegend(ctx) {
    var n = S.cf.types, sp = Math.min(64, 360 / n), x0 = 200 - (n - 1) / 2 * sp;
    for (var i = 0; i < n; i++) {
      var x = x0 + i * sp, isNew = i === S.menuNew && S.phase === 'card';
      drawPlate(ctx, i, x, LEG_Y, 0.55, { flat: true, nog: true, alpha: 0.9 });
      txt(ctx, (S.input === 'key' ? (i + 1) + ' ' : '') + FOOD[i].name, x, LEG_Y + 20, 9, isNew ? GOLD : DIM, 'center', '700');
      if (isNew) glow(ctx, x, LEG_Y, 26, GOLD, 0.5);
    }
  }
  function drawFlyers(ctx) {
    S.flyers.forEach(function (f) {
      var e = TA.ease(f.t / f.d), x = TA.lerp(f.x0, f.x1, e), y = TA.lerp(f.y0, f.y1, e) - Math.sin(e * Math.PI) * f.arc;
      drawPlate(ctx, f.type, x, y, f.fade ? 1 - e * 0.5 : 1 - e * 0.35, { alpha: f.fade ? 1 - e : 1 });
    });
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBackground(ctx, g);
    S.cust.forEach(function (c, i) { if (c) drawCustomer(ctx, c, seatX(i, S.seats)); });
    drawCounter(ctx);
    drawChef(ctx);
    S.belts.forEach(function (b) { drawBelt(ctx, b); });
    drawPlates(ctx);
    S.belts.forEach(function (b) { drawHatch(ctx, b); });
    S.cust.forEach(function (c, i) { if (c) drawBubble(ctx, c, seatX(i, S.seats)); });
    drawBox(ctx);
    drawLegend(ctx);
    drawFlyers(ctx);
    if (S.drag) {
      var p = S.drag.plate;
      drawPlate(ctx, p.type, S.drag.x, S.drag.y - 10, 1.2, {});
      var c = seatAt(S.drag.x, S.drag.y);
      if (c) { var ok = fitScore(c, [p.type]) >= 0, x = seatX(c.seat, S.seats); ctx.save(); ctx.strokeStyle = ok ? GRN : RED; ctx.lineWidth = 3; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(x, HEAD_Y, 30, 0, TAU); ctx.stroke(); ctx.restore(); }
    }
  }

  function drawHeart(ctx, x, y, s, col) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    ctx.fill();
  }
  function drawTop(g, ctx) {
    if (!S) return;
    S.waiting = g.state() !== 'play' || !g.begun;
    /* HUD strip */
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fillRect(0, 0, W, 44);
    var label = S.ev <= LAST ? 'EVENING ' + S.ev : 'ENCORE ' + (S.ev - LAST);
    txt(ctx, label, 14, 14, 11, S.ev === LAST ? GOLD : CY, 'left');
    txt(ctx, S.cf.name, 14 + ctx.measureText(label).width + 8, 14, 13, TXT, 'left');
    for (var i = 0; i < S.maxHearts; i++) {
      var hx = 386 - i * 22, full = i < S.hearts;
      if (full && S.heartGain > 0 && i === S.hearts - 1) glow(ctx, hx, 14, 20, PINK, S.heartGain / 1.6);
      drawHeart(ctx, hx, 14, 8, full ? PINK : 'rgba(255,255,255,0.14)');
    }
    var goalTxt = S.criticState === 'seated' || (S.criticState === 'waiting' && S.happy >= S.goal) ? 'Impress the Critic' : Math.min(S.happy, S.goal) + ' / ' + S.goal + ' happy';
    var f = C(S.happy / S.goal, 0, 1), bw = 236;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, 14, 28, bw, 8, 4); ctx.fill();
    var pg = ctx.createLinearGradient(14, 0, 14 + bw, 0); pg.addColorStop(0, PINK); pg.addColorStop(1, GOLD);
    ctx.fillStyle = pg; if (f > 0) { TA.rrect(ctx, 14, 28, Math.max(8, bw * f), 8, 4); ctx.fill(); }
    txt(ctx, goalTxt, 386, 33, 12, S.criticState === 'seated' ? GOLD : TXT, 'right');
    /* new-thing tag */
    if (S.tag && S.phase === 'play') {
      var a = C(S.tag.t / 0.25, 0, 1) * C((5 - S.tag.t) / 0.5, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '800 12px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw = ctx.measureText(S.tag.text).width + 24;
      ctx.fillStyle = 'rgba(8,10,18,0.85)'; TA.rrect(ctx, 200 - tw / 2, 225, tw, 22, 11); ctx.fill();
      ctx.strokeStyle = S.tag.col; ctx.lineWidth = 1.5; TA.rrect(ctx, 200 - tw / 2, 225, tw, 22, 11); ctx.stroke();
      txt(ctx, S.tag.text, 200, 236.5, 12, S.tag.col);
      ctx.restore();
    }
    /* first-run pointer */
    if (S.newbie && S.ev === 1 && S.tutorServed < 2 && S.phase === 'play') drawTutor(ctx);
    if (S.phase === 'card') drawCard(ctx);
    if (S.phase === 'clear') drawClear(ctx);
    if (S.phase === 'win') drawWin(ctx);
  }
  function drawTutor(ctx) {
    var items = S.box.map(function (b) { return b.type; }), tgt = items.length ? bestTarget(items) : null, x, y, msg;
    if (tgt) { x = BOX.x + BOX.w / 2; y = BOX.y + BOX.h / 2; msg = 'Tap the box to serve'; }
    else {
      var want = {};
      S.cust.forEach(function (c) { if (c && c.state === 'wait') c.order.forEach(function (t, k) { if (!c.done[k]) want[t] = 1; }); });
      var best = null;
      S.plates.forEach(function (p) { if (p.state === 'belt' && !p.held && want[p.type] && p.s > 26 && (!best || p.s > best.s)) best = p; });
      if (!best) return;
      var q = platePos(best); x = q.x; y = q.y; msg = 'Tap this plate';
    }
    var k = (S.clock * 1.6) % 1;
    ctx.save();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.globalAlpha = 1 - k;
    ctx.beginPath(); ctx.arc(x, y, 24 + k * 20, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
    /* a little hand */
    var hx = x + 14, hy = y + 18 + Math.sin(S.clock * 8) * 3;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b0e1a'; ctx.lineWidth = 2;
    TA.rrect(ctx, hx - 2, hy - 2, 8, 18, 4); ctx.fill(); ctx.stroke();
    TA.rrect(ctx, hx - 6, hy + 8, 18, 16, 6); ctx.fill(); ctx.stroke();
    var ty = y < 300 ? y + 50 : y - 36;
    ctx.font = '800 13px system-ui, -apple-system, "Segoe UI", sans-serif';
    var tw = ctx.measureText(msg).width + 20, tx = C(x, 20 + tw / 2, W - 20 - tw / 2);
    ctx.fillStyle = 'rgba(8,10,18,0.88)'; TA.rrect(ctx, tx - tw / 2, ty - 12, tw, 24, 12); ctx.fill();
    txt(ctx, msg, tx, ty, 13, GOLD);
    ctx.restore();
  }
  function panel(ctx, y, h, col, a) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 30, y, 340, h, 18); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; TA.rrect(ctx, 30, y, 340, h, 18); ctx.stroke();
    glow(ctx, 200, y, 160, col, 0.12 * a);
    ctx.restore();
  }
  function wrap(ctx, s, x, y, maxW, size, col, lh) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = s.split(' '), line = '', lines = [];
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    lines.forEach(function (l, i) { txt(ctx, l, x, y + i * lh, size, col, 'center', '700'); });
    return lines.length;
  }
  function drawCard(ctx) {
    var t = S.phaseT, a = (S.waiting ? 1 : C(t / 0.25, 0, 1)) * C((S.cardDur - t) / 0.3, 0, 1), cf = S.cf, it = S.intro;
    var big = S.ev === LAST, y = 214, h = it ? 214 : 150;
    var col = big ? GOLD : it ? it.col : CY;
    panel(ctx, y, h, col, a);
    ctx.save(); ctx.globalAlpha = a;
    var drop = (1 - TA.ease(t * 3)) * -12;
    txt(ctx, S.ev <= LAST ? 'EVENING ' + S.ev + ' OF ' + LAST : 'ENCORE EVENING', 200, y + 26 + drop, 12, DIM);
    txt(ctx, cf.name, 200, y + 56 + drop, big ? 32 : 28, big ? GOLD : TXT);
    txt(ctx, cf.critic ? 'Make ' + cf.goal + ' guests happy + the Critic' : 'Make ' + cf.goal + ' guests happy', 200, y + 88, 15, GRN);
    if (it) {
      ctx.fillStyle = hexA(col, 0.12); TA.rrect(ctx, 46, y + 106, 308, 92, 12); ctx.fill();
      txt(ctx, S.ev === 1 ? 'HOW TO PLAY' : 'NEW: ' + it.title, 200, y + 124, 13, col);
      wrap(ctx, it.line, 200, y + 148, 284, 13, TXT, 18);
      if (S.menuNew >= 0) txt(ctx, 'New on the menu: ' + FOOD[S.menuNew].name, 200, y + 190, 11, GOLD, 'center', '700');
    } else if (S.menuNew >= 0) txt(ctx, 'New on the menu: ' + FOOD[S.menuNew].name, 200, y + 118, 12, GOLD, 'center', '700');
    if (t > 0.7 && !S.waiting) txt(ctx, 'Tap to start serving', 200, y + h - 10 + 22, 11, DIM, 'center', '700');
    ctx.restore();
  }
  function drawClear(ctx) {
    var t = S.phaseT, a = C(t / 0.25, 0, 1) * C((2.6 - t) / 0.3, 0, 1);
    panel(ctx, 240, 150, GOLD, a);
    ctx.save(); ctx.globalAlpha = a;
    var sc = 1 + Math.max(0, 0.3 - t) * 1.5;
    ctx.translate(200, 282); ctx.scale(sc, sc);
    txt(ctx, 'EVENING CLEARED', 0, 0, 26, GOLD);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = a;
    txt(ctx, 'Closing bonus +' + S.clearBonus, 200, 318, 15, TXT);
    txt(ctx, S.ev >= LAST + 1 ? 'Encores: no heart refills' : S.hearts < S.maxHearts ? 'Next evening: +1 heart' : 'All hearts full', 200, 344, 12, PINK, 'center', '700');
    txt(ctx, S.ev < LAST ? 'Next: ' + evCfg(S.ev + 1).name : 'Next: ' + evCfg(S.ev + 1).name, 200, 366, 12, DIM, 'center', '700');
    ctx.restore();
  }
  function drawWin(ctx) {
    var t = S.phaseT, a = C(t / 0.3, 0, 1) * C((4.6 - t) / 0.4, 0, 1);
    panel(ctx, 224, 190, GOLD, a);
    ctx.save(); ctx.globalAlpha = a;
    txt(ctx, 'GRAND OPENING', 200, 262, 30, GOLD);
    txt(ctx, 'A HIT!', 200, 296, 26, PINK);
    txt(ctx, 'The Critic loved it. You beat Bento Belt.', 200, 330, 13, TXT, 'center', '700');
    txt(ctx, 'Bonus +' + (500 + 100 * S.hearts), 200, 354, 15, GRN);
    txt(ctx, 'Encore evenings next, for score', 200, 384, 12, DIM, 'center', '700');
    ctx.restore();
  }

  /* start / game-over screens: a calm belt keeps turning behind the card */
  var IDLE = null;
  function idle(g, dt) {
    if (!S) return;
    S.clock += dt;
    S.belts.forEach(function (b) { b.phase += b.speed * dt * 0.6; });
    if (g.state() === 'ready') {
      if (!IDLE) IDLE = { t: 0 };
      IDLE.t += dt;
      if (S.plates.length < 9 && IDLE.t > 1.2) {
        IDLE.t = 0; S.idc++;
        S.plates.push({ id: S.idc, type: Math.floor(Math.random() * 3), belt: 0, s: 0, state: 'belt', spoilAt: Infinity, spoiled: false, born: 0, wob: Math.random() * 6 });
      }
      for (var i = S.plates.length - 1; i >= 0; i--) { var p = S.plates[i]; p.s += 50 * dt; if (p.s >= OUTER.P) S.plates.splice(i, 1); }
    }
  }

  TA.run({
    slug: 'belt-bento', width: W, height: H, maxScale: 1.25,
    waitAt: 0.712,
    coachAt: 0.13,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Seven evenings up to the Grand Opening, then Encore evenings that keep getting busier. Three hearts.' },
      { id: 'daily', label: "Today's run", hint: 'The same guests and plates for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 41,
    waitForInput: true,
    coach: 'Touch: tap a plate to put it in your box, then tap the box to serve. Keys: 1 to 6 grab a food, Space serves the box, X empties it.',
    setup: function (g) { newRun(g); S.phaseT = 0; },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: down, move: move, up: up, key: key,
    onPause: function () { if (S) { S.down = null; if (S.drag) { S.drag.plate.held = false; S.drag = null; } } }
  });

  if (DEBUG) {
    window.__beltbento = function () { return S; };
    window.__beltbentoCore = {
      platePos: platePos, BOX: BOX, RET: RET, seatX: seatX, fitScore: fitScore, bestTarget: bestTarget, evCfg: evCfg, LAST: LAST, HEAD_Y: HEAD_Y, BUB_Y: BUB_Y,
      jump: function (ev) { var g = TA.current; startEvening(g, ev); },
      W: W, H: H, parts: { drawBackground: drawBackground, drawCustomer: drawCustomer, drawCounter: drawCounter, drawChef: drawChef, drawBelt: drawBelt, drawPlates: drawPlates, drawHatch: drawHatch, drawBubble: drawBubble, drawBox: drawBox, drawLegend: drawLegend, drawTop: drawTop }
    };
  }
})();
