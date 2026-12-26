/* Spotlight Juggle — a juggling act in a neon circus. Balls, then rings,
   clubs and a flaming torch fall back toward the juggler's hands; tap the
   side of the screen where an object is landing, as it reaches the hand, to
   toss it across to the other hand. Toss timing sets the height: an early
   tap gives a low, easy toss, a late tap a high one that scores far more but
   comes down faster and leaves you a thinner window. Eight acts, each with a
   toss-count goal and one new thing (another object, rings, a crowd that
   asks for high tosses, clubs, a wobbly unicycle, a torch that must be caught
   by its handle), ending in the Grand Finale. After it, Encores go on.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 420, H = 700, TAU = Math.PI * 2;
  var HAND_Y = 560, HAND_DX = 74, FLOOR_Y = 652;
  /* the hand zone, relative to the hand: enter at ZTOP, toss bands, drop at ZDROP */
  var ZTOP = -100, GRACE = -132, B1 = -40, B2 = 18, ZDROP = 70;
  var GRAV = 430;
  var APEX = [210, 320, 440];                 /* toss heights above the hand: low, mid, high */
  var BAND_PTS = [10, 25, 50];
  var BAND_NAME = ['LOW', 'MID', 'HIGH'];
  var BAND_COL = ['#35D9F2', '#8B5CF6', '#FFD166'];
  var TYPE = {
    ball: { g: 1, mul: 1, name: 'BALL' },
    ring: { g: 0.8, mul: 1.2, name: 'RING' },
    club: { g: 1, mul: 1.5, name: 'CLUB' },
    torch: { g: 1, mul: 2, name: 'TORCH' }
  };
  var COLORS = [
    { id: 'PINK', c: '#F472B6' }, { id: 'CYAN', c: '#35D9F2' }, { id: 'GREEN', c: '#A3E635' },
    { id: 'GOLD', c: '#FFD166' }, { id: 'BLUE', c: '#4D8DFF' }, { id: 'VIOLET', c: '#B79BFF' }
  ];
  var TORCH_SAFE = 80 * Math.PI / 180, TORCH_SPIN = TAU / 0.9;
  var FINAL = 8;
  var ACTS = [
    { name: 'Warm-Up', goal: 12, items: ['ball', 'ball'], pal: ['#35D9F2', '#8B5CF6'] },
    { name: 'Three-Ball Cascade', goal: 20, items: ['ball', 'ball', 'ball'], pal: ['#4D8DFF', '#F472B6'],
      tip: { t: 'ONE MORE BALL', s: 'Three in the air now. Every toss crosses to the other hand.', icon: 'ball' } },
    { name: 'Ring Routine', goal: 22, items: ['ball', 'ring', 'ball'], pal: ['#A3E635', '#35D9F2'],
      tip: { t: 'NEW: RINGS', s: 'Rings float down slower. Each toss is worth x1.2.', icon: 'ring' } },
    { name: 'Crowd Pleaser', goal: 26, items: ['ball', 'ring', 'ball', 'ball'], req: true, pal: ['#FFD166', '#F472B6'],
      tip: { t: 'NEW: CROWD REQUESTS', s: 'The crowd stars one object. Toss it HIGH for a big bonus.', icon: 'star' } },
    { name: 'Club Swing', goal: 28, items: ['ball', 'club', 'ring', 'ball'], req: true, pal: ['#F472B6', '#8B5CF6'],
      tip: { t: 'NEW: CLUBS', s: 'Clubs tumble end over end. Each toss is worth x1.5.', icon: 'club' } },
    { name: 'Unicycle Act', goal: 30, items: ['ball', 'club', 'ring', 'club'], req: true, wobble: true, pal: ['#35D9F2', '#A3E635'],
      tip: { t: 'NEW: UNICYCLE', s: 'You wobble now: your hands bob up and down. Watch the zone move.', icon: 'wheel' } },
    { name: 'Fire Dance', goal: 32, items: ['ball', 'club', 'torch', 'ring', 'ball'], req: true, pal: ['#FF8A3D', '#FFD166'],
      tip: { t: 'NEW: THE TORCH', s: 'Catch it by the handle: tap while its ring glows GREEN, never red.', icon: 'torch' } },
    { name: 'Grand Finale', goal: 40, items: ['ring', 'club', 'torch', 'club', 'ball'], req: true, wobble: true, pal: ['#FFD166', '#8B5CF6'],
      tip: { t: 'THE GRAND FINALE', s: 'Everything at once, on the unicycle. 40 tosses for a standing ovation.', icon: 'star' } }
  ];

  var S, clock = 0;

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
    gr.addColorStop(0, color); gr.addColorStop(0.32, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function wrapA(a) { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; }
  function plays() { return TA.store.get('tinyarcade_plays_juggle-act', 0) || 0; }
  function isTouch() { return S && S.input ? S.input === 'touch' : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }

  function actInfo(n) {
    if (n <= FINAL) return ACTS[n - 1];
    var k = n - FINAL, r = TA.rng(S.seed + n * 131), pool = ['ball', 'ring', 'club', 'club', 'ball'];
    var cnt = Math.min(6, 5 + Math.floor(k / 2)), items = ['torch'];
    while (items.length < cnt) items.push(pool[Math.floor(r() * pool.length)]);
    return { name: 'Encore ' + k, goal: 30 + 3 * Math.min(k, 6), items: items, req: true, wobble: k % 2 === 0, encore: k,
      pal: [['#A3E635', '#35D9F2'], ['#F472B6', '#FFD166'], ['#8B5CF6', '#35D9F2']][k % 3],
      tip: k === 1 ? { t: 'ENCORE!', s: 'Faster tosses each encore. How long can you keep the show going?', icon: 'star' } : null };
  }
  function gravScale() { return S.act > FINAL ? Math.min(1.9, 1 + 0.09 * (S.act - FINAL)) : 1; }

  /* the juggler's body sways and bobs on the unicycle */
  function wobbleOn() { return !!S.info.wobble; }
  function swayAt(t) { return wobbleOn() ? Math.sin(t * 2.1) * 24 * S.wobAmp : 0; }
  function bobAt(t) { return wobbleOn() ? Math.sin(t * 4.2 + 0.6) * 15 * S.wobAmp : 0; }
  function handX(h, t) { return W / 2 + swayAt(t == null ? S.t : t) + (h ? HAND_DX : -HAND_DX); }
  function handY(t) { return HAND_Y + bobAt(t == null ? S.t : t); }

  /* time until an object reaches height yRef on the way down */
  function timeTo(o, yRef) {
    var g = GRAV * o.gs, d = o.vy * o.vy + 2 * g * (yRef - o.y);
    if (d < 0) return Infinity;
    var t = (-o.vy + Math.sqrt(d)) / g;
    return t < 0 ? Infinity : t;
  }

  /* ---------- sound ---------- */
  var snd = {
    toss: function (band, n) {
      var f = TA.note(Math.min(12, 2 + band * 3 + (n % 3)), 330);
      TA.tone({ f: f, f2: f * (1.4 + band * 0.25), d: 0.1 + band * 0.04, type: 'triangle', v: 0.17 });
      if (band === 2) TA.tone({ noise: true, f: 700, f2: 3600, d: 0.22, v: 0.09, hp: true });
    },
    whiff: function () { TA.tone({ noise: true, f: 1200, f2: 500, d: 0.06, v: 0.06 }); },
    drop: function () { TA.tone({ f: 180, f2: 70, d: 0.28, type: 'sawtooth', v: 0.18 }); TA.tone({ noise: true, f: 900, f2: 120, d: 0.22, v: 0.14, at: 0.05 }); },
    bounce: function (k) { TA.tone({ f: 260 - k * 40, f2: 120, d: 0.06, type: 'sine', v: 0.12 }); },
    burn: function () { TA.tone({ noise: true, f: 5000, f2: 900, d: 0.4, v: 0.18, hp: true }); TA.tone({ f: 300, f2: 90, d: 0.3, type: 'square', v: 0.12 }); },
    cheer: function (big) {
      TA.tone({ noise: true, f: 1400, f2: 2600, d: big ? 0.9 : 0.55, v: big ? 0.16 : 0.1, q: 0.6 });
      [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'square', v: 0.08, at: 0.05 + i * 0.07 }); });
    },
    aww: function () { TA.tone({ f: 330, f2: 220, d: 0.4, type: 'triangle', v: 0.1 }); TA.tone({ noise: true, f: 900, f2: 500, d: 0.35, v: 0.05 }); },
    throwIn: function () { TA.tone({ f: 420, f2: 700, d: 0.12, type: 'sine', v: 0.1 }); },
    request: function () { TA.tone({ f: 784, d: 0.08, type: 'triangle', v: 0.13 }); TA.tone({ f: 1046, d: 0.14, type: 'triangle', v: 0.12, at: 0.09 }); },
    fanfare: function () { [0, 4, 7, 9, 12, 16].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.28, type: 'square', v: 0.09, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.28, type: 'triangle', v: 0.1, at: i * 0.1 }); }); },
    drum: function () { for (var i = 0; i < 6; i++) TA.tone({ noise: true, f: 700, f2: 200, d: 0.07, v: 0.05 + i * 0.012, at: i * 0.07 }); TA.tone({ f: 98, f2: 60, d: 0.3, type: 'sine', v: 0.25, at: 0.45 }); }
  };
  /* a quiet oom-pah under the act, a little faster as the show goes on */
  var PROG = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]];
  function music(g, dt) {
    if (TA.isMuted() || !S.begun) return;
    var bpm = 116 + Math.min(24, S.act * 3);
    S.beatT -= dt;
    if (S.beatT > 0) return;
    S.beatT += 60 / bpm;
    S.beat++;
    var bar = Math.floor(S.beat / 4) % 4, b = S.beat % 4, ch = PROG[bar];
    var semi = function (s) { return 130.81 * Math.pow(2, s / 12); };
    if (b === 0 || b === 2) TA.tone({ f: semi(ch[0]) / (b === 2 ? 1.5 : 1), d: 0.16, type: 'triangle', v: 0.07 });
    else { TA.tone({ f: semi(ch[1]) * 2, d: 0.07, type: 'square', v: 0.025 }); TA.tone({ f: semi(ch[2]) * 2, d: 0.07, type: 'square', v: 0.02 }); }
  }

  /* ---------- run ---------- */
  function newRun(g) {
    S = {
      t: 0, act: 0, info: ACTS[0], phase: 'card', phaseT: 0, cardDur: 2.4,
      objs: [], queue: [], hearts: 3, freeDrops: 2, tosses: 0, totalTosses: 0, streak: 0, bestStreak: 0,
      highs: 0, reqDone: 0, burns: 0, drops: 0, req: null, reqT: 6, seenType: {}, tags: [],
      hands: [{ k: 0 }, { k: 0 }], seed: g.mode === 'daily' ? TA.todaySeed() * 13 + 7 : Math.floor(Math.random() * 1e9),
      wobAmp: 0, deadT: 0, bowT: 0, cheerT: 0, confetti: [], hint: null, tutor: plays() <= 3 && g.mode !== 'daily',
      won: false, beatT: 0, beat: 0, begun: false, lastSide: -1, idc: 0, input: S ? S.input : null,
      spot: 0, lookX: 0, lookY: 0, sweep: 0
    };
    g.stat('lvl', '1/' + FINAL);
    nextAct(g);
  }

  function nextAct(g) {
    S.act++;
    S.info = actInfo(S.act);
    S.tosses = 0;
    S.phase = 'card'; S.phaseT = 0; S.cardDur = S.act === 1 ? 2.0 : 2.8;
    S.objs.length = 0; S.queue.length = 0; S.req = null; S.reqT = 5;
    S.colorBag = COLORS.slice();
    var r = g.rng;
    for (var i = S.colorBag.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = S.colorBag[i]; S.colorBag[i] = S.colorBag[j]; S.colorBag[j] = t; }
    g.stat('lvl', S.act <= FINAL ? S.act + '/' + FINAL : 'E' + (S.act - FINAL));
    snd.drum();
  }

  function startAct(g) {
    S.phase = 'play'; S.phaseT = 0;
    var items = S.info.items;
    for (var i = 0; i < items.length; i++) {
      var col = S.colorBag[i % S.colorBag.length];
      var o = { id: ++S.idc, type: items[i], col: col.c, cname: col.id, gs: TYPE[items[i]].g * gravScale(), x: -50, y: -50, vx: 0, vy: 0,
        hand: (i % 2), st: 'wait', ang: 0, spin: 0, trail: [], band: -1, bounce: 0, firstToss: true, safeY: null };
      if (o.type === 'torch') o.hand = 1;
      /* act 1 starts with one ball; the second joins after three tosses */
      S.queue.push({ o: o, delay: i === 0 ? 0.35 : (S.act === 1 ? -1 : 0.9 + i * 0.25), gate: S.act === 1 && i === 1 ? 2 : 0 });
    }
  }

  /* the stagehand throws an object in from the wings on the side of hand h */
  function throwIn(g, o) {
    var h = o.hand, sx = h ? W + 26 : -26, sy = 430, apex = 320, gg = GRAV * o.gs;
    o.x = sx; o.y = sy; o.st = 'air';
    o.vy = -Math.sqrt(2 * gg * (sy - apex));
    var T = -o.vy / gg + Math.sqrt(2 * (HAND_Y - apex) / gg);
    o.vx = (handX(h, S.t + T) - sx) / T;
    o.spin = (o.type === 'ball' ? 0 : o.type === 'ring' ? 5 : TORCH_SPIN) * (h ? -1 : 1);
    o.ang = 0; o.trail.length = 0; o.band = -1; o.bounce = 0;
    if (o.type === 'torch') aimTorch(o, g.rng() < 0.5 ? 0 : 1);
    S.objs.push(o);
    snd.throwIn();
    S.stagehand = { side: h, t: 0 };
    if (!S.seenType[o.type]) {
      S.seenType[o.type] = true;
      if (o.type !== 'ball') S.tags.push({ o: o, str: 'NEW: ' + TYPE[o.type].name, t: 2.4 });
    }
    S.lastThrow = S.t;
  }

  /* set the torch's spin so its handle points down at a fair moment in the zone:
     early (low toss) or late (high toss), never outside the tap window */
  function aimTorch(o, late) {
    var yc = HAND_Y + (late ? 34 : -62);
    var tc = timeTo(o, yc);
    if (!isFinite(tc)) tc = 1;
    o.ang = wrapA(0 - o.spin * tc);
    o.safeY = yc; o.late = late;
  }
  function torchSafe(o) { return Math.abs(wrapA(o.ang)) < TORCH_SAFE; }

  /* can the next queued object come in without landing on top of another? */
  function slotFree(o) {
    var gg = GRAV * o.gs, apex = 320, vy = -Math.sqrt(2 * gg * (430 - apex));
    var tArr = -vy / gg + Math.sqrt(2 * (HAND_Y - 20 - apex) / gg);
    for (var i = 0; i < S.objs.length; i++) {
      var b = S.objs[i];
      if (b.st !== 'air') continue;
      var tb = timeTo(b, HAND_Y - 20);
      if (!isFinite(tb)) continue;
      var gap = b.hand === o.hand ? 0.55 : 0.22;
      if (Math.abs(tb - tArr) < gap) return false;
    }
    return true;
  }

  /* ---------- tossing ---------- */
  function zoneRel(o) { return o.y - handY(); }
  function catchable(o, h) {
    if (o.st !== 'air' || o.hand !== h || o.vy <= 0) return false;
    var r = zoneRel(o);
    return r >= GRACE && r <= ZDROP;
  }
  function bandOf(rel) { return rel < B1 ? 0 : rel < B2 ? 1 : 2; }

  function tap(g, h) {
    if (S.phase === 'card') { if (S.phaseT > 0.7) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25); return; }
    if (S.phase !== 'play') return;
    S.lastSide = h;
    var best = null;
    for (var i = 0; i < S.objs.length; i++) {
      var o = S.objs[i];
      if (catchable(o, h) && (!best || o.y > best.y)) best = o;
    }
    var hd = S.hands[h];
    hd.k = 0.18;
    if (!best) { snd.whiff(); hd.whiff = 0.2; return; }
    toss(g, best, h);
  }

  function toss(g, o, h) {
    var rel = zoneRel(o), band = bandOf(rel), hx = handX(h), hy = handY();
    var burned = o.type === 'torch' && !torchSafe(o);
    if (burned) band = 0;
    var gg = GRAV * o.gs, apexY = HAND_Y - APEX[band];
    /* toss from the hand (the object snaps to it) */
    o.x = TA.lerp(o.x, hx, 0.6); o.y = Math.min(o.y, hy + 30);
    o.vy = -Math.sqrt(2 * gg * Math.max(40, o.y - apexY));
    var T = -o.vy / gg + Math.sqrt(2 * Math.max(10, HAND_Y - apexY) / gg);
    var to = 1 - h;
    var drift = (g.rng() - 0.5) * [6, 16, 34][band];
    o.vx = (handX(to, S.t + T) + drift - o.x) / T;
    o.hand = to; o.band = band;
    o.spin = (o.type === 'ball' ? 0 : o.type === 'ring' ? 5 : o.type === 'club' ? 8 + band * 2 : TORCH_SPIN) * (to ? 1 : -1);
    if (o.type === 'torch') aimTorch(o, g.rng() < (band === 2 ? 0.35 : 0.55) ? 1 : 0);
    o.firstToss = false;
    S.tosses++; S.totalTosses++;
    S.hands[h].k = 0.22; S.hands[h].pop = 0.25;
    g.fx.ring(hx, hy, BAND_COL[band], 34 + band * 10, 0.3);
    g.fx.spray(hx, hy - 6, o.col, 6 + band * 4, -Math.PI / 2, 1.1, 180 + band * 90, 300);
    if (burned) {
      S.burns++; S.streak = 0;
      g.fx.burst(hx, hy, '#FF8A3D', 26, 260, 3.5); g.fx.text(hx, hy - 50, 'OUCH! FLAME END', '#FF8A3D', 18);
      g.fx.shake(8, 0.25); g.fx.flash('#FF5A3D', 0.25); snd.burn(); g.buzz(40);
      loseHeart(g, hx, hy);
      checkClear(g);
      return;
    }
    S.streak++; if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    var mul = streakMul(), pts = Math.round(BAND_PTS[band] * TYPE[o.type].mul * mul);
    g.addScore(pts);
    var tc = band === 2 ? '#FFD166' : band === 1 ? '#d8c8ff' : '#bff4ff';
    g.fx.text(hx + (h ? -8 : 8), hy - 44 - band * 6, (band === 2 ? 'HIGH +' : '+') + pts, tc, 15 + band * 3);
    if (band === 2) { S.highs++; g.fx.burst(hx, hy - 10, '#FFD166', 10, 200, 2.5); }
    if (S.streak % 10 === 0 && S.streak <= 40) { g.fx.text(W / 2, 236, 'x' + streakMul() + ' STREAK', '#FFD166', 24); g.sfx('combo', S.streak / 5); }
    snd.toss(band, S.totalTosses);
    if (S.req && S.req.o === o) finishRequest(g, o, band === 2, hx, hy);
    if (S.tutor && S.act === 1) {
      if (S.totalTosses === 1) g.fx.text(W / 2, 300, 'Nice catch!', '#A3E635', 22);
      if (S.totalTosses === 6) S.hint = { str: 'Tap later = higher toss = more points', t: 3.6 };
    }
    checkClear(g);
  }
  function streakMul() { return Math.min(5, 1 + Math.floor(S.streak / 10)); }

  function finishRequest(g, o, ok, x, y) {
    if (ok) {
      var pts = Math.round(150 * streakMul() * (S.act > FINAL ? 1.5 : 1));
      g.addScore(pts); S.reqDone++;
      g.fx.text(W / 2, 200, 'BRAVO! +' + pts, '#FFD166', 26);
      g.fx.burst(x, y - 20, '#FFD166', 30, 320, 3.2);
      S.cheerT = 1.4; snd.cheer(false);
      for (var i = 0; i < 26; i++) S.confetti.push(confetto(g));
    } else {
      g.fx.text(W / 2, 200, 'Aww... that was not high', '#c9d6ff', 16); snd.aww();
    }
    S.req = null; S.reqT = 6 + g.rng() * 4;
  }

  function confetto(g) {
    var r = Math.random;
    return { x: r() * W, y: -10 - r() * 80, vx: (r() - 0.5) * 60, vy: 80 + r() * 120, a: r() * TAU, va: (r() - 0.5) * 10, c: COLORS[Math.floor(r() * COLORS.length)].c, life: 3 };
  }

  function loseHeart(g, x, y) {
    if (S.act === 1 && S.freeDrops > 0) {
      S.freeDrops--;
      g.fx.text(W / 2, 300, S.freeDrops ? 'Practice drop: free!' : 'Last free drop!', '#35D9F2', 18);
      return;
    }
    S.hearts--;
    S.heartFlash = 0.8;
    g.fx.shake(9, 0.3);
    if (S.hearts <= 0) {
      S.phase = 'dead'; S.deadT = 0;
      for (var i = 0; i < S.objs.length; i++) if (S.objs[i].st === 'air') S.objs[i].vx *= 0.4;
      g.sfx('hurt'); g.fx.flash('#F472B6', 0.3);
    }
  }

  function dropObj(g, o) {
    o.st = 'down'; o.downT = 0;
    S.drops++; S.streak = 0;
    g.fx.text(C(o.x, 60, W - 60), FLOOR_Y - 40, 'DROP!', '#F472B6', 20);
    snd.drop(); g.buzz(30);
    if (S.req && S.req.o === o) { S.req = null; S.reqT = 5; }
    loseHeart(g, o.x, o.y);
    if (S.phase === 'play') {
      /* the stagehand throws it back in after a breath */
      var keep = { o: o, delay: S.act === 1 ? 1.5 : 1.3, gate: 0, back: true };
      S.queue.push(keep);
    }
  }

  function checkClear(g) {
    if (S.phase !== 'play' || S.tosses < S.info.goal) return;
    S.phase = 'bow'; S.phaseT = 0;
    var bonus = 150 * Math.min(S.act, 12) + 100 * S.hearts;
    g.addScore(bonus);
    S.clearBonus = bonus;
    for (var i = 0; i < S.objs.length; i++) {
      var o = S.objs[i];
      if (o.st === 'air') { o.st = 'collect'; o.cx = o.x; o.cy = o.y; o.ct = 0; o.delay = i * 0.08; }
    }
    S.queue.length = 0; S.req = null;
    S.cheerT = 2.2;
    snd.cheer(true); g.sfx('win');
    g.fx.flash(S.info.pal[0], 0.18);
    for (var k = 0; k < 40; k++) S.confetti.push(confetto(g));
    S.finaleBow = S.act === FINAL;
    if (S.finaleBow) S.won = true;
    if (S.hearts < 3) { S.hearts++; S.heartGain = 1.2; }
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.begun = true;
    clock += dt;
    S.t += dt; S.phaseT += dt;
    music(g, dt);
    S.wobAmp = C(S.wobAmp + (wobbleOn() && S.phase !== 'card' ? dt : -dt) * 0.6, 0, 1);
    var i, o;
    for (i = 0; i < 2; i++) { var hd = S.hands[i]; hd.k = Math.max(0, hd.k - dt); hd.pop = Math.max(0, (hd.pop || 0) - dt); hd.whiff = Math.max(0, (hd.whiff || 0) - dt); }
    if (S.heartFlash > 0) S.heartFlash -= dt;
    if (S.heartGain > 0) S.heartGain -= dt;
    if (S.cheerT > 0) S.cheerT -= dt;
    if (S.hint) { S.hint.t -= dt; if (S.hint.t <= 0) S.hint = null; }
    if (S.stagehand) { S.stagehand.t += dt; if (S.stagehand.t > 0.7) S.stagehand = null; }
    for (i = S.tags.length - 1; i >= 0; i--) { S.tags[i].t -= dt; if (S.tags[i].t <= 0 || S.tags[i].o.st !== 'air') S.tags.splice(i, 1); }
    for (i = S.confetti.length - 1; i >= 0; i--) {
      var cf = S.confetti[i]; cf.life -= dt; cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.a += cf.va * dt;
      if (cf.life <= 0 || cf.y > H + 10) S.confetti.splice(i, 1);
    }
    if (S.confetti.length > 160) S.confetti.splice(0, S.confetti.length - 160);

    if (S.phase === 'card') {
      if (S.phaseT >= S.cardDur) startAct(g);
    } else if (S.phase === 'play') {
      /* throw-ins */
      for (i = 0; i < S.queue.length; i++) {
        var q = S.queue[i];
        if (q.gate) { if (S.tosses >= q.gate) { q.gate = 0; q.delay = 0.6; q.announce = true; } else continue; }
        if (q.delay < 0) { q.delay = 0.9; }
        q.delay -= dt;
        if (q.delay > 0) continue;
        if (S.lastThrow != null && S.t - S.lastThrow < 0.7) continue;
        if (!slotFree(q.o)) continue;
        S.queue.splice(i, 1);
        throwIn(g, q.o);
        if (q.announce) { S.hint = { str: 'A second ball! Keep both up.', t: 2.6 }; snd.request(); }
        break;
      }
      /* crowd requests */
      if (S.info.req) {
        if (S.req) {
          S.req.t -= dt;
          if (S.req.t <= 0 || S.req.o.st !== 'air') { S.req = null; S.reqT = 5 + g.rng() * 3; }
        } else {
          S.reqT -= dt;
          if (S.reqT <= 0) {
            var cand = S.objs.filter(function (b) { return b.st === 'air' && b.type !== 'torch' && b.vy < 0; });
            if (cand.length) {
              var pick = cand[Math.floor(g.rng() * cand.length)];
              S.req = { o: pick, t: 9, born: S.t };
              snd.request();
              if (!S.firstReq) { S.firstReq = true; S.hint = { str: 'Wait for the starred one and tap it LATE', t: 3.4 }; }
            } else S.reqT = 0.5;
          }
        }
      }
    } else if (S.phase === 'bow') {
      if (S.phaseT > (S.finaleBow ? 4.6 : 2.4)) { S.finaleBow = false; nextAct(g); }
      else if (S.finaleBow && !S.fanfare && S.phaseT > 0.5) { S.fanfare = true; snd.fanfare(); g.addScore(2000); g.fx.text(W / 2, 330, '+2000 FINALE BONUS', '#FFD166', 22); g.fx.shake(10, 0.4); }
    } else if (S.phase === 'dead') {
      S.deadT += dt;
      if (S.deadT > 1.5 && !S.overSent) {
        S.overSent = true;
        var where = S.act <= FINAL ? 'Act ' + S.act + ' · ' + S.info.name : 'Encore ' + (S.act - FINAL) + ' after the Grand Finale';
        g.over({
          title: S.won ? 'What a show!' : 'The show is over',
          message: (S.won ? 'You beat the Grand Finale and reached ' : 'You reached ') + where + '.',
          stats: [['Act', S.act <= FINAL ? S.act + ' of ' + FINAL : 'Encore ' + (S.act - FINAL)], ['Tosses', S.totalTosses], ['Best streak', S.bestStreak], ['High tosses', S.highs]],
          delay: 300
        });
      }
    }
    updateObjs(g, dt);
  }

  function updateObjs(g, dt) {
    for (var i = S.objs.length - 1; i >= 0; i--) {
      var o = S.objs[i];
      o.ang += o.spin * dt;
      if (o.st === 'air') {
        var gg = GRAV * o.gs;
        o.vy += gg * dt; o.x += o.vx * dt; o.y += o.vy * dt;
        o.trail.push(o.x, o.y); if (o.trail.length > 16) o.trail.splice(0, 2);
        if (o.vy > 0 && o.y - handY() > ZDROP) {
          if (S.phase === 'play') dropObj(g, o);
          else if (S.phase === 'dead') o.st = 'down', o.downT = 0;
        }
        if (o.type === 'torch' && Math.random() < 0.7) {
          var fx = o.x - Math.sin(o.ang) * 18, fy = o.y - Math.cos(o.ang) * 18;
          g.fx.parts.push({ x: fx, y: fy, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 40, life: 0.3, max: 0.3, size: 2.6, color: Math.random() < 0.5 ? '#FFD166' : '#FF8A3D', drag: 2, g: -60 });
        }
      } else if (o.st === 'down') {
        o.downT += dt;
        o.vy += GRAV * dt; o.x += o.vx * dt; o.y += o.vy * dt;
        if (o.y > FLOOR_Y && o.vy > 0) {
          o.y = FLOOR_Y; o.vy *= -0.42; o.vx *= 0.6; o.bounce++;
          if (o.bounce < 3) snd.bounce(o.bounce);
          g.fx.burst(o.x, FLOOR_Y, o.col, 6, 120, 2);
        }
        if (o.downT > 1.1) { g.fx.burst(o.x, o.y, o.col, 10, 140, 2.2); S.objs.splice(i, 1); }
      } else if (o.st === 'collect') {
        o.ct += dt;
        var k = TA.ease((o.ct - o.delay) / 0.5);
        var tx = W / 2 + (i % 2 ? 1 : -1) * (24 + (i >> 1) * 14), ty = HAND_Y - 70 - (i >> 1) * 10;
        o.x = TA.lerp(o.cx, tx, k); o.y = TA.lerp(o.cy, ty, k);
        if (o.ct > o.delay + 0.6) { g.fx.burst(o.x, o.y, o.col, 12, 180, 2.4); g.sfx('pop', i + 2); S.objs.splice(i, 1); }
      }
    }
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    if (!S) return;
    var pal = S.info.pal;
    /* tent and backdrop */
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b0d1c'); bg.addColorStop(0.6, '#111522'); bg.addColorStop(1, '#080A12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.save();
    var ax = W / 2, ay = -70;
    for (var s = 0; s < 14; s++) {
      var a0 = 0.25 + s / 14 * (Math.PI - 0.5), a1 = a0 + (Math.PI - 0.5) / 14;
      ctx.fillStyle = s % 2 ? 'rgba(139,92,246,0.10)' : 'rgba(244,114,182,0.05)';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + Math.cos(a0) * 900, ay + Math.sin(a0) * 900); ctx.lineTo(ax + Math.cos(a1) * 900, ay + Math.sin(a1) * 900); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    glow(ctx, W / 2, 250, 260, pal[1], 0.14);
    /* string lights */
    for (var row = 0; row < 2; row++) {
      var y0 = 92 + row * 30, sag = 26 - row * 8;
      ctx.strokeStyle = 'rgba(200,210,255,0.18)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (var xx = 0; xx <= W; xx += 10) { var yy = y0 + Math.sin(xx / W * Math.PI) * sag; if (xx) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
      ctx.stroke();
      for (var b = 0; b < 12; b++) {
        var bx = 14 + b * (W - 28) / 11 + row * 16, by = y0 + Math.sin(bx / W * Math.PI) * sag + 4;
        var on = 0.45 + 0.55 * Math.max(0, Math.sin(clock * 3 + b * 1.7 + row * 2));
        var bc = [pal[0], '#FFD166', pal[1], '#F472B6'][(b + row) % 4];
        glow(ctx, bx, by, 9, bc, 0.5 * on);
        ctx.fillStyle = hexA(bc, 0.5 + 0.5 * on); ctx.beginPath(); ctx.arc(bx, by, 2.4, 0, TAU); ctx.fill();
      }
    }
    /* spotlights sweep onto the juggler */
    var jx = W / 2 + swayAt(S.t);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var sp = 0; sp < 2; sp++) {
      var sx = sp ? W - 30 : 30, tx = jx + Math.sin(clock * 0.7 + sp * 2) * 30;
      var gr = ctx.createLinearGradient(sx, 0, tx, FLOOR_Y);
      gr.addColorStop(0, hexA(sp ? pal[1] : pal[0], 0.22)); gr.addColorStop(1, hexA(sp ? pal[1] : pal[0], 0.03));
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(sx - 8, 0); ctx.lineTo(sx + 8, 0); ctx.lineTo(tx + 95, FLOOR_Y + 8); ctx.lineTo(tx - 95, FLOOR_Y + 8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* stage */
    ctx.fillStyle = '#0d1020';
    ctx.beginPath(); ctx.ellipse(W / 2, FLOOR_Y + 16, 200, 30, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = hexA(pal[0], 0.75); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(W / 2, FLOOR_Y + 16, 200, 30, 0, Math.PI, TAU); ctx.stroke();
    ctx.strokeStyle = hexA(pal[1], 0.35); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(W / 2, FLOOR_Y + 16, 170, 22, 0, Math.PI, TAU); ctx.stroke();
    glow(ctx, jx, FLOOR_Y + 6, 120, pal[0], 0.22);
    for (var d = 0; d < 9; d++) {
      var dx = W / 2 + (d - 4) * 42, on2 = 0.3 + 0.7 * ((Math.floor(clock * 4) + d) % 3 === 0 ? 1 : 0.3);
      ctx.fillStyle = hexA('#FFD166', 0.35 * on2); ctx.beginPath(); ctx.arc(dx, FLOOR_Y + 36 - Math.abs(d - 4) * 1.5, 2.2, 0, TAU); ctx.fill();
    }

    drawZones(g, ctx);
    drawJuggler(g, ctx);
    drawStagehand(ctx);
    for (var i = 0; i < S.objs.length; i++) drawObj(ctx, S.objs[i]);
    drawCrowd(ctx);
    for (var c = 0; c < S.confetti.length; c++) {
      var cf = S.confetti[c];
      ctx.save(); ctx.translate(cf.x, cf.y); ctx.rotate(cf.a); ctx.globalAlpha = C(cf.life, 0, 1);
      ctx.fillStyle = cf.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    }
  }

  /* the hand zones: three bands above and below each hand */
  function drawZones(g, ctx) {
    if (S.phase !== 'play' && S.phase !== 'card') return;
    var hy = handY(), strong = S.act <= 2 ? 1 : 0.55;
    for (var h = 0; h < 2; h++) {
      var hx = handX(h), wz = 50;
      var urgent = S.objs.some(function (o) { return o.st === 'air' && o.hand === h && o.vy > 0 && o.y - hy > GRACE - 120; });
      var a = (urgent ? 1 : 0.45) * strong;
      var bands = [[ZTOP, B1], [B1, B2], [B2, ZDROP]];
      for (var b = 0; b < 3; b++) {
        ctx.fillStyle = hexA(BAND_COL[b], 0.07 * a + (b === 2 ? 0.03 * a : 0));
        TA.rrect(ctx, hx - wz, hy + bands[b][0], wz * 2, bands[b][1] - bands[b][0] - 2, 8); ctx.fill();
      }
      ctx.strokeStyle = hexA('#ffffff', 0.12 * a); ctx.lineWidth = 1.5;
      TA.rrect(ctx, hx - wz, hy + ZTOP, wz * 2, ZDROP - ZTOP, 12); ctx.stroke();
      ctx.strokeStyle = hexA('#F472B6', 0.35 * a); ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.moveTo(hx - wz, hy + ZDROP); ctx.lineTo(hx + wz, hy + ZDROP); ctx.stroke(); ctx.setLineDash([]);
      if (S.act <= 2 || urgent) {
        var lx = h ? hx + wz + 4 : hx - wz - 4, al = h ? 'left' : 'right';
        ctx.globalAlpha = 0.75 * strong;
        TA.text(ctx, 'LOW', lx, hy + (ZTOP + B1) / 2, 11, BAND_COL[0], al, '900');
        TA.text(ctx, 'MID', lx, hy + (B1 + B2) / 2, 11, BAND_COL[1], al, '900');
        TA.text(ctx, 'HIGH', lx, hy + (B2 + ZDROP) / 2, 11, BAND_COL[2], al, '900');
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawJuggler(g, ctx) {
    var t = S.t, sway = swayAt(t), bob = bobAt(t), bx = W / 2 + sway;
    var dead = S.phase === 'dead';
    var uni = S.wobAmp > 0.02, lift = uni ? 26 * Math.min(1, S.wobAmp * 2) : 0;
    var lean = sway * 0.004 + (dead ? 0.16 * C(S.deadT * 3, 0, 1) : 0);
    var tada = S.phase === 'bow' ? TA.ease((S.phaseT - 0.3) / 0.35) * C(((S.finaleBow ? 4.6 : 2.4) - S.phaseT) / 0.4, 0, 1) : 0;
    var pal = S.info.pal;
    var hipY = 600 - lift * 0.1 + bob * 0.6, shY = 498 + bob * 0.8;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* unicycle */
    if (uni) {
      ctx.globalAlpha = Math.min(1, S.wobAmp * 2);
      var wy = FLOOR_Y - 20, wx = bx - sway * 0.25;
      ctx.strokeStyle = '#c9d6ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wx, wy, 20, 0, TAU); ctx.stroke();
      ctx.strokeStyle = hexA(pal[0], 0.9); ctx.lineWidth = 2;
      for (var sk = 0; sk < 4; sk++) { var aa = t * 6 + sk * Math.PI / 4; ctx.beginPath(); ctx.moveTo(wx + Math.cos(aa) * 18, wy + Math.sin(aa) * 18); ctx.lineTo(wx - Math.cos(aa) * 18, wy - Math.sin(aa) * 18); ctx.stroke(); }
      ctx.strokeStyle = '#8b93b8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(bx, hipY + 4); ctx.stroke();
      ctx.fillStyle = '#F472B6'; TA.rrect(ctx, bx - 12, hipY - 2, 24, 8, 4); ctx.fill();
      ctx.globalAlpha = 1;
    }
    /* legs */
    ctx.strokeStyle = '#2b2f5a'; ctx.lineWidth = 9;
    if (uni) {
      var wy2 = FLOOR_Y - 20, wx2 = bx - sway * 0.25, pa = t * 6;
      for (var lg = 0; lg < 2; lg++) {
        var px = wx2 + Math.cos(pa + lg * Math.PI) * 11, py = wy2 + Math.sin(pa + lg * Math.PI) * 11;
        ctx.beginPath(); ctx.moveTo(bx + (lg ? 6 : -6), hipY); ctx.lineTo((bx + px) / 2 + (lg ? 12 : -12), (hipY + py) / 2); ctx.lineTo(px, py); ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.moveTo(bx - 8, hipY); ctx.lineTo(bx - 14, FLOOR_Y - 4); ctx.moveTo(bx + 8, hipY); ctx.lineTo(bx + 14, FLOOR_Y - 4); ctx.stroke();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath(); ctx.ellipse(bx - 18, FLOOR_Y - 2, 10, 5, 0, 0, TAU); ctx.ellipse(bx + 18, FLOOR_Y - 2, 10, 5, 0, 0, TAU); ctx.fill();
    }
    /* torso */
    ctx.translate(bx, hipY); ctx.rotate(lean); ctx.translate(-bx, -hipY);
    var tg = ctx.createLinearGradient(bx - 26, shY, bx + 26, hipY);
    tg.addColorStop(0, '#6b46e0'); tg.addColorStop(1, '#3a2a8a');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(bx - 26, shY); ctx.lineTo(bx + 26, shY); ctx.lineTo(bx + 15, hipY); ctx.lineTo(bx - 15, hipY); ctx.closePath(); ctx.fill();
    /* diamonds */
    ctx.fillStyle = 'rgba(255,209,102,0.55)';
    for (var dm = 0; dm < 3; dm++) { var dy = shY + 22 + dm * 26; ctx.beginPath(); ctx.moveTo(bx, dy - 9); ctx.lineTo(bx + 7, dy); ctx.lineTo(bx, dy + 9); ctx.lineTo(bx - 7, dy); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = hexA(pal[0], 0.8); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bx - 26, shY); ctx.lineTo(bx + 26, shY); ctx.lineTo(bx + 15, hipY); ctx.lineTo(bx - 15, hipY); ctx.closePath(); ctx.stroke();
    /* ruff collar */
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    for (var rf = 0; rf <= 16; rf++) { var ra = Math.PI + rf / 16 * Math.PI, rr = rf % 2 ? 16 : 24; var rx = bx + Math.cos(ra) * rr * 1.3, ry = shY + 2 + Math.sin(ra) * rr * 0.5; if (rf) ctx.lineTo(rx, ry); else ctx.moveTo(rx, ry); }
    ctx.closePath(); ctx.fill();
    /* head */
    var hy = shY - 26;
    ctx.fillStyle = '#f2d3c2';
    ctx.beginPath(); ctx.arc(bx, hy, 16, 0, TAU); ctx.fill();
    /* eyes follow the most urgent object */
    var look = urgentObj(), ex = 0, ey = 0;
    if (look) { var lx = look.x - bx, ly = look.y - hy, ll = Math.hypot(lx, ly) || 1; ex = lx / ll * 2.6; ey = ly / ll * 2.2; }
    S.lookX = TA.lerp(S.lookX, ex, 0.2); S.lookY = TA.lerp(S.lookY, ey, 0.2);
    if (dead) {
      ctx.strokeStyle = '#1a1030'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx - 9, hy - 3); ctx.lineTo(bx - 3, hy + 2); ctx.moveTo(bx - 3, hy - 3); ctx.lineTo(bx - 9, hy + 2);
      ctx.moveTo(bx + 3, hy - 3); ctx.lineTo(bx + 9, hy + 2); ctx.moveTo(bx + 9, hy - 3); ctx.lineTo(bx + 3, hy + 2); ctx.stroke();
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(bx - 6, hy - 1, 4, 0, TAU); ctx.arc(bx + 6, hy - 1, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1030';
      ctx.beginPath(); ctx.arc(bx - 6 + S.lookX, hy - 1 + S.lookY, 2, 0, TAU); ctx.arc(bx + 6 + S.lookX, hy - 1 + S.lookY, 2, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = '#b8476e'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (dead) ctx.arc(bx, hy + 10, 4, Math.PI * 1.15, Math.PI * 1.85);
    else ctx.arc(bx, hy + 5, S.cheerT > 0 || S.phase === 'bow' ? 6 : 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(244,114,182,0.45)';
    ctx.beginPath(); ctx.arc(bx - 10, hy + 5, 3, 0, TAU); ctx.arc(bx + 10, hy + 5, 3, 0, TAU); ctx.fill();
    /* top hat */
    ctx.fillStyle = '#18204a';
    TA.rrect(ctx, bx - 20, hy - 18, 40, 6, 3); ctx.fill();
    TA.rrect(ctx, bx - 12, hy - 42, 24, 26, 3); ctx.fill();
    ctx.fillStyle = '#FFD166'; ctx.fillRect(bx - 12, hy - 24, 24, 4);
    ctx.strokeStyle = hexA(pal[1], 0.9); ctx.lineWidth = 1.5;
    TA.rrect(ctx, bx - 12, hy - 42, 24, 26, 3); ctx.stroke();
    ctx.restore();
    /* arms and hands (not rotated with the torso: hands stay where the zones are) */
    var hyy = handY();
    for (var h = 0; h < 2; h++) {
      var sgn = h ? 1 : -1, hd = S.hands[h];
      var hk = hd.k > 0 ? Math.sin((1 - hd.k / 0.22) * Math.PI) : 0;
      var hxp = handX(h) + sgn * 26 * tada, hyp = hyy + 8 - hk * 20 + (dead ? 40 * C(S.deadT * 3, 0, 1) : 0) - 120 * tada;
      var sxo = sgn * 24, syo = shY + 6 - hipY, cl = Math.cos(lean), sl = Math.sin(lean);
      var sxp = bx + sxo * cl - syo * sl, syp = hipY + sxo * sl + syo * cl;
      var exp = (sxp + hxp) / 2 + sgn * (10 + 18 * tada), eyp = (syp + hyp) / 2 + 22 - 10 * tada;
      ctx.strokeStyle = '#5b3fc4'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sxp, syp); ctx.quadraticCurveTo(exp, eyp, hxp, hyp); ctx.stroke();
      glow(ctx, hxp, hyp, 22 + (hd.pop || 0) * 60, hd.whiff > 0 ? '#8890b8' : pal[0], 0.5);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(hxp, hyp, 8.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = hexA(pal[0], 0.9); ctx.lineWidth = 2; ctx.stroke();
    }
  }

  function urgentObj() {
    var best = null, bt = 1e9;
    for (var i = 0; i < S.objs.length; i++) {
      var o = S.objs[i]; if (o.st !== 'air') continue;
      var tt = timeTo(o, HAND_Y); if (tt < bt) { bt = tt; best = o; }
    }
    return best;
  }

  function drawStagehand(ctx) {
    var sh = S.stagehand;
    if (sh) {
      var k = Math.sin(C(sh.t / 0.7, 0, 1) * Math.PI), x = sh.side ? W - 14 - k * 30 : 14 + k * 30;
      ctx.strokeStyle = '#9a7bd8'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sh.side ? W + 4 : -4, 452); ctx.lineTo(x, 432); ctx.stroke();
      ctx.fillStyle = '#e8cbb8'; ctx.beginPath(); ctx.arc(x, 432, 6, 0, TAU); ctx.fill();
    }
    /* side curtains frame the ring */
    for (var sd = 0; sd < 2; sd++) {
      var cx0 = sd ? W : 0, dir = sd ? -1 : 1;
      var cg = ctx.createLinearGradient(cx0, 0, cx0 + dir * 26, 0);
      cg.addColorStop(0, '#4a1238'); cg.addColorStop(1, 'rgba(74,18,56,0.6)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.moveTo(cx0, 64);
      ctx.quadraticCurveTo(cx0 + dir * 34, 240, cx0 + dir * 18, 420);
      ctx.quadraticCurveTo(cx0 + dir * 10, 560, cx0 + dir * 22, FLOOR_Y + 30);
      ctx.lineTo(cx0, FLOOR_Y + 30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(244,114,182,0.35)'; ctx.lineWidth = 1.2;
      for (var f = 0; f < 3; f++) { ctx.beginPath(); ctx.moveTo(cx0 + dir * (4 + f * 5), 70); ctx.quadraticCurveTo(cx0 + dir * (14 + f * 6), 300, cx0 + dir * (5 + f * 5), FLOOR_Y + 20); ctx.stroke(); }
      ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(cx0 + dir * 16, 430, 3, 0, TAU); ctx.fill();
    }
  }

  function drawObj(ctx, o) {
    if (o.st === 'down' && o.downT > 0.8) ctx.globalAlpha = C((1.1 - o.downT) / 0.3, 0, 1);
    var x = o.x, y = o.y;
    /* trail */
    if (o.st === 'air' && o.trail.length > 4) {
      ctx.strokeStyle = hexA(o.col, 0.22); ctx.lineWidth = o.type === 'ball' ? 8 : 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(o.trail[0], o.trail[1]);
      for (var i = 2; i < o.trail.length; i += 2) ctx.lineTo(o.trail[i], o.trail[i + 1]);
      ctx.stroke();
    }
    /* timing ring: what a tap would give right now */
    if (o.st === 'air' && S.phase === 'play' && o.vy > 0) {
      var rel = o.y - handY();
      if (rel >= GRACE && rel <= ZDROP) {
        var band = bandOf(rel), rc = BAND_COL[band];
        if (o.type === 'torch') rc = torchSafe(o) ? '#A3E635' : '#FF4F4F';
        ctx.strokeStyle = rc; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 25 + band * 2, 0, TAU); ctx.stroke();
        glow(ctx, x, y, 40, rc, 0.35);
      } else if (rel > GRACE - 110 && o.type === 'torch') {
        ctx.strokeStyle = hexA(torchSafe(o) ? '#A3E635' : '#FF4F4F', 0.45); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 25, 0, TAU); ctx.stroke();
      }
    }
    if (S.req && S.req.o === o) {
      var pulse = 1 + Math.sin(clock * 10) * 0.12;
      glow(ctx, x, y, 44 * pulse, '#FFD166', 0.55);
      star(ctx, x, y - 34, 9 * pulse, '#FFD166');
    }
    glow(ctx, x, y, 30, o.col, 0.55);
    ctx.save(); ctx.translate(x, y);
    if (o.type === 'ball') {
      var gr = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, o.col); gr.addColorStop(1, hexA(o.col, 0.55));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, 14, -0.3 + o.x * 0.02, 1.2 + o.x * 0.02); ctx.stroke();
    } else if (o.type === 'ring') {
      var sq = 0.35 + 0.65 * Math.abs(Math.cos(o.ang * 0.5));
      ctx.strokeStyle = o.col; ctx.lineWidth = 5.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 17 * sq, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 17 * sq, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    } else if (o.type === 'club') {
      ctx.rotate(o.ang); ctx.scale(1.12, 1.12);
      ctx.fillStyle = o.col;
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.quadraticCurveTo(10, -14, 8, 0); ctx.quadraticCurveTo(5, 10, 3, 18);
      ctx.lineTo(-3, 18); ctx.quadraticCurveTo(-5, 10, -8, 0); ctx.quadraticCurveTo(-10, -14, 0, -22); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-7, -4, 14, 3);
      ctx.fillStyle = '#1b1f3a'; ctx.beginPath(); ctx.arc(0, 20, 4, 0, TAU); ctx.fill();
    } else if (o.type === 'torch') {
      ctx.rotate(-o.ang); ctx.scale(1.25, 1.25);
      /* handle points down when ang is 0; flame at the top end */
      ctx.fillStyle = '#7a5130'; TA.rrect(ctx, -3.5, -14, 7, 34, 3); ctx.fill();
      ctx.fillStyle = '#c9a07a';
      for (var w = 0; w < 4; w++) ctx.fillRect(-3.5, 2 + w * 4.5, 7, 2);
      ctx.fillStyle = '#4a4f70'; ctx.fillRect(-5, -16, 10, 5);
      var fl = 1 + Math.sin(clock * 30) * 0.15;
      glow(ctx, 0, -24, 22, '#FF8A3D', 0.8);
      ctx.fillStyle = '#FF8A3D';
      ctx.beginPath(); ctx.moveTo(-7, -17); ctx.quadraticCurveTo(-9, -28 * fl, 0, -36 * fl); ctx.quadraticCurveTo(9, -28 * fl, 7, -17); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath(); ctx.moveTo(-3.5, -17); ctx.quadraticCurveTo(-4, -24, 0, -29 * fl); ctx.quadraticCurveTo(4, -24, 3.5, -17); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function star(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  function drawCrowd(ctx) {
    var cheer = S.cheerT > 0 ? Math.min(1, S.cheerT) : 0;
    for (var i = 0; i < 13; i++) {
      var x = 8 + i * 34, hop = cheer * Math.abs(Math.sin(clock * 9 + i * 1.3)) * 8, y = H - 4 - hop + (i % 2) * 5;
      ctx.fillStyle = '#05060d';
      ctx.beginPath(); ctx.arc(x, y - 10, 11, 0, TAU); ctx.fill();
      ctx.fillRect(x - 15, y - 2, 30, 20);
      if (cheer > 0.1 && i % 3 === 0) {
        ctx.strokeStyle = '#05060d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x - 16, y - 26 - hop); ctx.moveTo(x + 10, y); ctx.lineTo(x + 16, y - 26 - hop); ctx.stroke();
      }
      ctx.strokeStyle = hexA(S.info.pal[i % 2], 0.35); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y - 10, 11, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      if (i % 4 === 1) { var ga = 0.5 + 0.5 * Math.sin(clock * 3 + i); glow(ctx, x + 12, y - 24 - hop, 10, '#A3E635', 0.4 * ga); ctx.fillStyle = hexA('#A3E635', 0.6 * ga); ctx.fillRect(x + 11, y - 30 - hop, 2.5, 12); }
    }
  }

  /* ---------- HUD and cards ---------- */
  function drawTop(g, ctx) {
    if (!S) return;
    var pal = S.info.pal;
    /* top band */
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = hexA(pal[0], 0.6); ctx.fillRect(0, 63, W, 1.5);
    var actLbl = S.act <= FINAL ? 'ACT ' + S.act + ' OF ' + FINAL : 'AFTER THE FINALE';
    TA.text(ctx, actLbl, 14, 15, 12, '#9aa3c7', 'left', '800');
    TA.text(ctx, S.info.name.toUpperCase(), 14, 33, 18, pal[0], 'left', '900');
    /* toss goal */
    var prog = C(S.tosses / S.info.goal, 0, 1), bw = 140, bx = 14, by = 49;
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, bx, by, bw, 8, 4); ctx.fill();
    ctx.fillStyle = pal[0]; TA.rrect(ctx, bx, by, Math.max(8, bw * prog), 8, 4); ctx.fill();
    TA.text(ctx, Math.min(S.tosses, S.info.goal) + ' / ' + S.info.goal + ' tosses', bx + bw + 8, by + 4, 13, '#dfe6ff', 'left', '800');
    /* hearts as little spotlights */
    for (var i = 0; i < 3; i++) {
      var hx = W - 22 - i * 24, on = i < S.hearts, fl = S.heartFlash > 0 && i === S.hearts;
      if (on) glow(ctx, hx, 20, 16, '#F472B6', 0.6);
      heart(ctx, hx, 20, 8, on ? '#F472B6' : fl ? (Math.floor(clock * 14) % 2 ? '#ffffff' : '#3a2040') : 'rgba(255,255,255,0.14)');
    }
    if (S.act === 1 && S.freeDrops > 0 && S.phase === 'play') TA.text(ctx, S.freeDrops + ' free drop' + (S.freeDrops > 1 ? 's' : ''), W - 14, 45, 12.5, '#35D9F2', 'right', '700');
    else if (S.streak >= 3) {
      var m = streakMul();
      TA.text(ctx, 'Streak ' + S.streak + (m > 1 ? '  x' + m : ''), W - 14, 45, 14, m > 1 ? '#FFD166' : '#dfe6ff', 'right', '900');
    }
    /* request banner */
    if (S.req && S.phase === 'play') {
      var o = S.req.o, age = S.t - S.req.born, a = C(age * 4, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(30,22,6,0.85)'; TA.rrect(ctx, W / 2 - 150, 74, 300, 30, 15); ctx.fill();
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 1.5; ctx.stroke();
      star(ctx, W / 2 - 132, 89, 7, '#FFD166');
      TA.text(ctx, 'Crowd: toss the ', W / 2 - 118, 89, 12.5, '#fff1c9', 'left', '700');
      ctx.font = '700 12.5px system-ui, -apple-system, "Segoe UI", sans-serif';
      var w1 = ctx.measureText('Crowd: toss the ').width;
      var nm = o.cname + ' ' + TYPE[o.type].name.toLowerCase();
      TA.text(ctx, nm, W / 2 - 118 + w1, 89, 12.5, o.col, 'left', '900');
      ctx.font = '900 12.5px system-ui, -apple-system, "Segoe UI", sans-serif';
      var w2 = ctx.measureText(nm).width;
      TA.text(ctx, ' HIGH!', W / 2 - 118 + w1 + w2, 89, 12.5, '#FFD166', 'left', '900');
      ctx.globalAlpha = 1;
    }
    /* tags that follow new objects */
    for (var k = 0; k < S.tags.length; k++) {
      var tg = S.tags[k], ta = C(tg.t / 0.4, 0, 1);
      ctx.globalAlpha = ta;
      var ty = tg.o.y - 40;
      ctx.fillStyle = 'rgba(8,10,18,0.75)';
      ctx.font = '900 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw = ctx.measureText(tg.str).width + 16;
      var tx = C(tg.o.x, tw / 2 + 4, W - tw / 2 - 4);
      TA.rrect(ctx, tx - tw / 2, ty - 11, tw, 22, 11); ctx.fill();
      TA.text(ctx, tg.str, tx, ty, 13, tg.o.col, 'center', '900');
      ctx.globalAlpha = 1;
    }
    drawTutor(g, ctx);
    if (S.hint) {
      var ha = C(S.hint.t / 0.4, 0, 1) * C((4 - S.hint.t) * 4, 0, 1);
      ctx.globalAlpha = ha;
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; TA.rrect(ctx, 30, 124, W - 60, 32, 16); ctx.fill();
      TA.text(ctx, S.hint.str, W / 2, 140, 14, '#ffffff', 'center', '800');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'card') drawCard(g, ctx);
    if (S.phase === 'bow') drawBow(g, ctx);
  }

  function heart(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    ctx.fill();
  }

  /* first runs: show which side to tap for the next ball */
  function drawTutor(g, ctx) {
    if (!S.tutor || S.act !== 1 || S.phase !== 'play' || S.totalTosses >= 4) return;
    var o = urgentObj(); if (!o || o.vy < 0) return;
    var tt = timeTo(o, HAND_Y - 70);
    if (tt > 0.9) return;
    var h = o.hand, cx = h ? W * 0.75 : W * 0.25, pulse = 0.6 + 0.4 * Math.sin(clock * 10);
    ctx.fillStyle = hexA('#35D9F2', 0.06 + 0.06 * pulse); ctx.fillRect(h ? W / 2 : 0, 64, W / 2, H - 64);
    ctx.globalAlpha = 0.6 + 0.4 * pulse;
    TA.text(ctx, isTouch() ? 'TAP THIS SIDE' : (h ? 'RIGHT ARROW or click right' : 'LEFT ARROW or click left'), cx, 240, isTouch() ? 18 : 13, '#ffffff', 'center', '900');
    TA.text(ctx, 'as it reaches the hand', cx, 262, 13, '#bff4ff', 'center', '700');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    var ay = 282 + Math.sin(clock * 8) * 5;
    ctx.beginPath(); ctx.moveTo(cx, ay); ctx.lineTo(cx, ay + 22); ctx.moveTo(cx - 8, ay + 14); ctx.lineTo(cx, ay + 22); ctx.lineTo(cx + 8, ay + 14); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawCard(g, ctx) {
    var t = S.phaseT, a = C(t * 3, 0, 1) * C((S.cardDur - t) / 0.3, 0, 1), pal = S.info.pal, slide = (1 - TA.ease(t * 2.5)) * 40;
    ctx.fillStyle = 'rgba(4,5,12,' + (0.74 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    TA.text(ctx, S.act <= FINAL ? (S.act === FINAL ? 'FINAL ACT' : 'ACT ' + S.act + ' OF ' + FINAL) : 'AFTER THE FINALE', W / 2, 108 - slide, 14, '#dfe6ff', 'center', '800');
    TA.text(ctx, S.info.name.toUpperCase(), W / 2, 146, S.info.name.length > 16 ? 28 : 34, pal[0], 'center', '900');
    TA.text(ctx, 'Goal: ' + S.info.goal + ' tosses · ' + S.info.items.length + ' objects', W / 2, 182, 15, '#ffffff', 'center', '700');
    /* the object line-up */
    var n = S.info.items.length, x0 = W / 2 - (n - 1) * 26;
    for (var i = 0; i < n; i++) {
      var col = S.colorBag[i % S.colorBag.length];
      drawObj(ctx, { st: 'icon', type: S.info.items[i], col: col.c, x: x0 + i * 52, y: 226 + Math.sin(clock * 4 + i) * 4, ang: clock * 3 + i, trail: [] });
    }
    ctx.globalAlpha = a;
    var tip = S.info.tip;
    if (S.act === 1) tip = { t: 'HOW TO JUGGLE', s: 'Tap the side a ball falls on as it reaches the hand. Later tap = higher toss.', icon: 'ball' };
    if (tip) {
      ctx.fillStyle = 'rgba(20,24,54,0.92)'; TA.rrect(ctx, 30, 262, W - 60, 90, 16); ctx.fill();
      ctx.strokeStyle = hexA(pal[0], 0.7); ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, tip.t, W / 2, 287, 16, '#FFD166', 'center', '900');
      wrap(ctx, tip.s, W / 2, 313, W - 90, 19, 14, '#dfe6ff');
    }
    if (S.act === 1) {
      TA.text(ctx, 'Clear 8 acts to reach the Grand Finale.', W / 2, 374, 13, '#9aa3c7', 'center', '600');
    }
    /* road to the finale */
    var ry = 402, rx0 = W / 2 - 3.5 * 38;
    for (var k = 0; k < FINAL; k++) {
      var x = rx0 + k * 38, done = k + 1 < S.act, cur = k + 1 === S.act;
      if (k < FINAL - 1) { ctx.strokeStyle = done ? pal[0] : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 8, ry); ctx.lineTo(x + 30, ry); ctx.stroke(); }
      if (k === FINAL - 1) star(ctx, x, ry, cur ? 12 : 9, done || cur ? '#FFD166' : 'rgba(255,255,255,0.2)');
      else { ctx.fillStyle = done ? pal[0] : cur ? '#ffffff' : 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(x, ry, cur ? 8 : 6, 0, TAU); ctx.fill(); }
      if (cur) { ctx.strokeStyle = pal[0]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, ry, 13 + Math.sin(clock * 6) * 2, 0, TAU); ctx.stroke(); }
    }
    if (t > 0.7) TA.text(ctx, isTouch() ? 'Tap to start the act' : 'Click or press a key to start', W / 2, 640, 12, '#9aa3c7', 'center', '700');
    ctx.globalAlpha = 1;
  }

  function drawBow(g, ctx) {
    var t = S.phaseT, dur = S.finaleBow ? 4.6 : 2.4, a = C(t * 3, 0, 1) * C((dur - t) / 0.3, 0, 1);
    ctx.globalAlpha = a;
    var sc = 1 + Math.max(0, 0.3 - t) * 1.5;
    if (S.finaleBow) {
      ctx.fillStyle = 'rgba(4,5,12,' + (0.45 * a) + ')'; ctx.fillRect(0, 64, W, H - 64);
      TA.text(ctx, 'STANDING OVATION!', W / 2, 220, Math.round(32 * sc), '#FFD166', 'center', '900');
      TA.text(ctx, 'You juggled through the Grand Finale.', W / 2, 258, 15, '#ffffff', 'center', '700');
      TA.text(ctx, 'Encores come next. They get faster.', W / 2, 284, 13, '#c9d6ff', 'center', '600');
    } else {
      TA.text(ctx, 'ACT CLEARED!', W / 2, 230, Math.round(32 * sc), S.info.pal[0], 'center', '900');
      TA.text(ctx, '+' + S.clearBonus + ' curtain call' + (S.heartGain > 0 ? '  ·  +1 heart' : ''), W / 2, 266, 14, '#ffffff', 'center', '700');
    }
    ctx.globalAlpha = 1;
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

  /* ---------- run config ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__juggle = function () { return S; };
    window.__juggleK = { W: W, H: H, HAND_Y: HAND_Y, ZTOP: ZTOP, GRACE: GRACE, B1: B1, B2: B2, ZDROP: ZDROP, GRAV: GRAV, APEX: APEX,
      timeTo: timeTo, handY: handY, handX: handX, torchSafe: torchSafe, aimTorch: aimTorch, catchable: catchable, TORCH_SPIN: TORCH_SPIN, wrapA: wrapA, TORCH_SAFE: TORCH_SAFE, FINAL: FINAL, ACTS: ACTS };
  }
  TA.run({
    slug: 'juggle-act', width: W, height: H, maxScale: 1.25,
    waitAt: 0.92,
    coachAt: 0.15,
    waitForInput: true,
    coach: 'Tap the left or right side as a ball reaches that hand. Later tap = higher toss.',
    modes: [
      { id: 'endless', label: 'Endless show', hint: 'Eight acts to the Grand Finale, then Encores that get faster.' },
      { id: 'daily', label: "Today's run", hint: 'The same colours, requests and torch spins for everyone today.' }
    ],
    seedSalt: 23,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      clock += dt;
      if (S && S.phase === 'dead') { S.t += dt; S.deadT += dt; updateObjs(g, dt); }
    },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      tap(g, p.x < W / 2 ? 0 : 1);
    },
    key: function (g, k) {
      if (S.input === 'touch' || !S.input) S.input = 'keys';
      if (k === 'ArrowLeft' || k === 'KeyA' || k === 'KeyF' || k === 'KeyZ') tap(g, 0);
      else if (k === 'ArrowRight' || k === 'KeyD' || k === 'KeyJ' || k === 'KeyL' || k === 'KeyM') tap(g, 1);
      else if ((k === 'Space' || k === 'Enter') && S.phase === 'card') tap(g, 0);
    }
  });
})();
