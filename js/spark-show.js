/* Spark Show — you run a fireworks show over a night harbour city.
   Rockets rise from five launch tubes on the barge; tap a rocket to burst it.
   A burst sets off every rocket inside its blast, so rockets that line up
   chain. The higher a rocket climbs the more it scores, and it glows when it
   nears the top (a peak burst scores x1.5), but wait too long and it fizzles
   and the crowd sighs. A live synth groove plays the whole show: bursts on
   the beat score x1.5 too.
   Ten shows, each with its own goal on screen (light the markers, burst on
   the beat, chain five, three blues in one chain, golds at their peak...),
   new rocket types one at a time (cluster, ring, slow gold, the dud that must
   not burst), and a Grand Finale with three goals at once. After the finale,
   Encore shows go on and keep getting harder. The crowd meter is your life:
   fizzles and duds drain it, bursts and cleared shows win it back.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var LANES = [60, 130, 200, 270, 340];
  var Y0 = 554;            /* rockets leave the tubes here */
  var BEAT = 0.6;          /* 100 bpm */
  var BEAT_WIN = 0.11;     /* seconds either side of a beat that still count */
  var PEAK_H = 0.85;       /* climb fraction from which a burst is a peak burst */
  var GRACE = 0.22;        /* seconds a rocket hangs at the top before it fizzles */
  var TAP_DX = 46, TAP_DY = 100, ROCKET_R = 9;
  var MAXP = 1200, FINALE = 10;
  var LOW_H = 0.4, LOW_PEN = 5;  /* a tapped burst below 40% of the climb bores the crowd */
  var DRAIN = 5;                 /* crowd lost per second once a show runs past its time */
  var COL = { blue: '#4D8DFF', pink: '#F472B6', green: '#A3E635', violet: '#8B5CF6', cyan: '#35D9F2', gold: '#FFD166', dud: '#5d6070', white: '#ffffff' };
  var NORMALS = ['blue', 'pink', 'green', 'violet'];
  var KIND = {
    normal: { R: 74, exp: 0.32, base: 10 },
    cluster: { R: 58, exp: 0.28, base: 12 },
    ring: { R: 140, exp: 0.55, base: 12 },
    gold: { R: 84, exp: 0.36, base: 40 },
    dud: { R: 44, exp: 0.25, base: 0 }
  };

  /* ---------- the shows ----------
     goals: burst n (any rockets), marker n (light markers), beat n (taps on
     the beat), chain n x times (one chain of n rockets), color c n x times
     (n rockets of one colour in one chain), multi n x times (n markers lit by
     one chain), goldpeak n (golds burst at their peak).
     mix: weights of volley shapes. T: rise time, ap: apex height. */
  var SHOWS = [null,
    { name: 'Opening Night', goals: [{ k: 'burst', n: 5 }], T: [2.8, 3.1], ap: [170, 240], gap: [3, 4], mix: { single: 1 }, tip: 'intro', pen: 12 },
    { name: 'Glow Marks', goals: [{ k: 'marker', n: 3 }], T: [2.6, 3.0], ap: [160, 230], gap: [3, 4], mix: { single: 3, pair: 1 }, markers: 2, tip: 'marker', pen: 12 },
    { name: 'On the Beat', goals: [{ k: 'beat', n: 4 }], T: [2.6, 2.9], ap: [160, 230], gap: [3, 4], mix: { single: 3, pair: 1 }, tip: 'beat', pen: 13 },
    { name: 'Line Up', goals: [{ k: 'chain', n: 3, times: 2 }], T: [2.5, 2.8], ap: [150, 220], gap: [4, 6], mix: { stairs3: 3, pair: 1, trio: 1 }, tip: 'chain', pen: 14 },
    { name: 'Cluster Bloom', goals: [{ k: 'chain', n: 5 }], T: [2.5, 2.8], ap: [150, 220], gap: [5, 7], mix: { clusterSet: 3, stairs3: 1, pair: 1 }, tip: 'cluster', pen: 14 },
    { name: 'Blue Hour', goals: [{ k: 'color', c: 'blue', n: 3, times: 2 }], T: [2.4, 2.8], ap: [150, 220], gap: [4, 6], mix: { colorSet: 3, clusterSet: 1, single: 1 }, tip: 'color', pen: 15 },
    { name: 'Ring Night', goals: [{ k: 'multi', n: 2, times: 2 }], T: [2.4, 2.7], ap: [150, 220], gap: [4, 5], mix: { ringSet: 3, single: 1, pair: 1 }, markers: 2, pairMarkers: true, tip: 'ring', pen: 15 },
    { name: 'Gold Rush', goals: [{ k: 'goldpeak', n: 3 }], T: [2.3, 2.7], ap: [150, 220], gap: [3, 5], mix: { gold: 3, single: 2, pair: 1 }, tip: 'gold', pen: 16 },
    { name: 'Dud Alley', goals: [{ k: 'chain', n: 4, times: 2 }], T: [2.3, 2.6], ap: [150, 210], gap: [4, 6], mix: { dudSet: 3, stairs3: 1, dudSingle: 1, single: 1 }, tip: 'dud', pen: 16 },
    { name: 'Grand Finale', goals: [{ k: 'chain', n: 8 }, { k: 'marker', n: 3 }, { k: 'beat', n: 4 }], T: [2.3, 2.6], ap: [150, 210], gap: [4, 6], mix: { doubleWide: 2, stairs4: 2, clusterSet: 1, gold: 1, ringSet: 1, dudSet: 1, single: 2 }, markers: 2, tip: 'finale', pen: 17, finale: true }
  ];
  var TIPS = {
    intro: { t: 'TAP A ROCKET TO BURST IT', s: ['Let it climb first: a low burst bores', 'the crowd. It glows near the top:', 'burst it then, before it fizzles.'] },
    marker: { t: 'NEW: GLOW MARKERS', s: ['Burst a rocket next to a marker', 'to light it up.'] },
    beat: { t: 'NEW: THE BEAT', s: ['Tap when the tube lamps flash', 'for ON BEAT x1.5 points.'] },
    chain: { t: 'NEW: CHAINS', s: ['A burst sets off every rocket', 'inside its blast. Wait until they', 'line up, then burst the first one.'] },
    cluster: { t: 'NEW: CLUSTER ROCKET', s: ['Throws sparks in every direction.', 'Sparks set off rockets they touch.'] },
    color: { t: 'COLOUR GOAL', s: ['Get 3 blue rockets', 'into one chain.'] },
    ring: { t: 'NEW: RING ROCKET', s: ['A huge ring blast.', 'Light 2 markers with one chain.'] },
    gold: { t: 'NEW: GOLD ROCKET', s: ['Slow and high, worth 4 times', 'as much. Burst it at its peak.'] },
    dud: { t: 'NEW: DUD', s: ['Grey with red stripes. Never burst it:', 'let it fizzle. A dud upsets the crowd', 'and ruins the chain it is in.'] },
    finale: { t: 'THE GRAND FINALE', s: ['Three goals at once.', 'Pull it off and the show is a hit!'] }
  };

  var S = null, NODRAW = false;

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
    gr.addColorStop(0, color); gr.addColorStop(0.3, hexA(color, 0.55)); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    if (a <= 0.003) return;
    ctx.globalAlpha = a == null ? 1 : Math.min(1, a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function pickW(mix, r) {
    var tot = 0, k;
    for (k in mix) tot += mix[k];
    var v = r() * tot;
    for (k in mix) { v -= mix[k]; if (v <= 0) return k; }
    return k;
  }
  function plays() { var v = TA.store.get('tinyarcade_plays_spark-show', 0); return typeof v === 'number' ? v : 0; }

  /* show params, with Encore shows made up after the finale */
  var ENC_GOALS = [
    function (e) { return { k: 'chain', n: Math.min(8, 5 + (e >> 1)) }; },
    function () { return { k: 'marker', n: 3 }; },
    function (e) { return { k: 'beat', n: Math.min(7, 4 + (e >> 2)) }; },
    function (e, r) { return { k: 'color', c: r.pick(NORMALS), n: 3, times: e > 3 ? 2 : 1 }; },
    function () { return { k: 'goldpeak', n: 2 }; },
    function () { return { k: 'multi', n: 2 }; }
  ];
  function showParams(k, r) {
    if (k <= FINALE) return SHOWS[k];
    var e = k - FINALE, a = r.int(0, ENC_GOALS.length - 1), b = (a + 1 + r.int(0, ENC_GOALS.length - 2)) % ENC_GOALS.length;
    var goals = [ENC_GOALS[a](e, r)];
    if (e >= 1) goals.push(ENC_GOALS[b](e, r));
    if (e >= 5) { var c3 = (b + 1 + r.int(0, ENC_GOALS.length - 3)) % ENC_GOALS.length; if (c3 !== a && c3 !== b) goals.push(ENC_GOALS[c3](e, r)); }
    var needMarkers = goals.some(function (gl) { return gl.k === 'marker' || gl.k === 'multi'; });
    var tLo = Math.max(1.5, 2.2 - e * 0.08), tHi = Math.max(1.75, 2.5 - e * 0.08);
    var mix = { stairs4: 2, doubleWide: 1, clusterSet: 2, colorSet: 1, ringSet: 1, gold: 1, dudSet: 1 + Math.min(3, e >> 1), dudSingle: 1, single: 2 };
    return { name: 'Encore ' + e, goals: goals, T: [tLo, tHi], ap: [140, 210], gap: [Math.max(2, 4 - (e >> 1)), Math.max(3, 5 - (e >> 1))], mix: mix, markers: needMarkers ? 2 : 0, pairMarkers: goals.some(function (gl) { return gl.k === 'multi'; }), pen: Math.min(30, 15 + 2 * e), encore: true };
  }
  function goalText(gl) {
    switch (gl.k) {
      case 'burst': return 'Burst ' + gl.n + ' rockets';
      case 'marker': return 'Light ' + gl.n + ' glow markers';
      case 'beat': return 'Burst ' + gl.n + ' on the beat';
      case 'chain': return 'Chain ' + gl.n + ' in one burst' + (gl.times > 1 ? ' x' + gl.times : '');
      case 'color': return gl.n + ' ' + gl.c + 's in one chain' + (gl.times > 1 ? ' x' + gl.times : '');
      case 'multi': return 'Light 2 markers at once' + (gl.times > 1 ? ' x' + gl.times : '');
      case 'goldpeak': return 'Burst ' + gl.n + ' golds at the peak';
    }
    return '';
  }
  function goalNeed(gl) { return (gl.k === 'chain' || gl.k === 'color' || gl.k === 'multi') ? (gl.times || 1) : gl.n; }

  /* ---------- music: a soft synth groove, one beat = 0.6 s ---------- */
  var CHORDS = [[110, 0], [87.31, 5], [130.81, 3], [98, 7]]; /* bass root, arp shift */
  function halfBeat(hb) {
    if (!S) return;
    var beat = hb >> 1, off = hb & 1, inBar = beat & 3, bar = (beat >> 2) & 3, ch = CHORDS[bar];
    var big = S.phase === 'victory' || (S.sp && S.sp.finale);
    if (!off) {
      if (inBar === 0 || inBar === 2) TA.tone({ f: 130, f2: 42, d: 0.2, type: 'sine', v: 0.2 });
      else TA.tone({ noise: true, f: 1800, f2: 900, d: 0.09, v: 0.06 });
      if (inBar === 0) TA.tone({ f: ch[0], d: 0.55, type: 'triangle', v: 0.11 });
      if (inBar === 2) TA.tone({ f: ch[0] * 1.5, d: 0.3, type: 'triangle', v: 0.07 });
      S.lamp = 1;
    } else {
      TA.tone({ noise: true, f: 7000, d: 0.03, v: 0.03, hp: true });
    }
    var arp = [0, 2, 4, 2, 5, 4, 2, 1][(hb & 7)];
    TA.tone({ f: TA.note(arp + (ch[1] % 4), 330), d: 0.16, type: 'triangle', v: big ? 0.035 : 0.024 });
    if (big && !off && inBar === 0) TA.tone({ f: TA.note(7 + (bar & 1) * 2, 523), d: 0.4, type: 'square', v: 0.02 });
  }
  var snd = {
    launch: function () { TA.tone({ f: 500 + Math.random() * 200, f2: 1500, d: 0.3, type: 'sine', v: 0.022 }); TA.tone({ noise: true, f: 900, f2: 3000, d: 0.18, v: 0.03, hp: true }); },
    burst: function (k, big) {
      TA.tone({ noise: true, f: big ? 2400 : 1800, f2: 80, d: big ? 0.6 : 0.42, v: big ? 0.3 : 0.22 });
      TA.tone({ f: 110, f2: 38, d: 0.32, type: 'sine', v: 0.24 });
      TA.tone({ f: TA.note(Math.min(13, k), 392), d: 0.16, type: 'triangle', v: 0.1, at: 0.02 });
    },
    crackle: function () { for (var i = 0; i < 4; i++) TA.tone({ noise: true, f: 5000, d: 0.025, v: 0.05, hp: true, at: 0.25 + i * 0.07 + Math.random() * 0.05 }); },
    fizzle: function () { TA.tone({ noise: true, f: 1400, f2: 200, d: 0.35, v: 0.12 }); TA.tone({ f: 300, f2: 120, d: 0.3, type: 'triangle', v: 0.08 }); },
    dud: function () { TA.tone({ f: 150, f2: 60, d: 0.4, type: 'sawtooth', v: 0.2 }); TA.tone({ noise: true, f: 600, f2: 80, d: 0.4, v: 0.18 }); },
    marker: function () { TA.tone({ f: 784, d: 0.1, type: 'triangle', v: 0.13 }); TA.tone({ f: 1175, d: 0.18, type: 'triangle', v: 0.12, at: 0.07 }); },
    goal: function () { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'square', v: 0.09, at: i * 0.07 }); }); },
    show: function () { [0, 2, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.25, type: 'triangle', v: 0.13, at: i * 0.09 }); }); },
    cheer: function () { TA.tone({ noise: true, f: 1200, f2: 2600, d: 0.9, v: 0.07, q: 0.6 }); },
    sigh: function () { TA.tone({ noise: true, f: 900, f2: 300, d: 0.6, v: 0.05 }); },
    victory: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.32, type: 'square', v: 0.09, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.32, type: 'triangle', v: 0.1, at: i * 0.1 }); }); }
  };

  /* ---------- background: sky, harbour skyline, bridge, water, barge, crowd ---------- */
  var bgSky = null, bgCity = null, stars = null, crowdPeople = null;
  function buildBg() {
    if (bgSky) return;
    var r = TA.rng(4242);
    bgSky = document.createElement('canvas'); bgSky.width = W; bgSky.height = H;
    var x = bgSky.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, 530);
    gr.addColorStop(0, '#05060f'); gr.addColorStop(0.45, '#0b0e22'); gr.addColorStop(0.8, '#1a1236'); gr.addColorStop(1, '#2a1640');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, rr, col) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, rr); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(80, 420, 260, 'rgba(139,92,246,0.18)');
    blob(330, 470, 220, 'rgba(244,114,182,0.12)');
    blob(300, 130, 200, 'rgba(77,141,255,0.08)');
    /* moon */
    blob(334, 118, 60, 'rgba(255,240,210,0.16)');
    x.fillStyle = '#f6edd8'; x.beginPath(); x.arc(334, 118, 15, 0, TAU); x.fill();
    x.fillStyle = '#0b0e22'; x.beginPath(); x.arc(341, 113, 13.5, 0, TAU); x.fill();
    /* stars */
    stars = [];
    for (var i = 0; i < 90; i++) stars.push({ x: r() * W, y: 60 + r() * 400, s: 0.4 + r() * 1.2, p: r() * TAU, sp: 0.6 + r() * 2 });

    bgCity = document.createElement('canvas'); bgCity.width = W; bgCity.height = H;
    x = bgCity.getContext('2d');
    /* far skyline */
    var bx = -10;
    while (bx < W + 10) {
      var bw = 18 + r() * 26, bh = 40 + r() * 70;
      if (bx > 140 && bx < 260) bh *= 0.6;
      x.fillStyle = '#141433';
      x.fillRect(bx, 520 - bh, bw, bh);
      if (r() < 0.3) { x.fillRect(bx + bw / 2 - 1, 520 - bh - 14, 2, 14); }
      for (var wy = 520 - bh + 6; wy < 512; wy += 8) for (var wx = bx + 4; wx < bx + bw - 4; wx += 6) {
        if (r() < 0.16) { x.fillStyle = r() < 0.5 ? 'rgba(255,209,102,0.35)' : 'rgba(139,180,255,0.3)'; x.fillRect(wx, wy, 2, 3); }
      }
      bx += bw + 2 + r() * 6;
    }
    /* the bridge across the middle */
    x.strokeStyle = '#1f1d45'; x.fillStyle = '#1b1a40'; x.lineWidth = 2;
    x.fillRect(96, 452, 8, 70); x.fillRect(296, 452, 8, 70);
    x.fillRect(0, 498, W, 5);
    x.beginPath(); x.moveTo(0, 470); x.quadraticCurveTo(50, 492, 100, 454); x.quadraticCurveTo(200, 520, 300, 454); x.quadraticCurveTo(350, 492, 400, 470); x.stroke();
    x.lineWidth = 1; x.strokeStyle = 'rgba(60,56,120,0.7)';
    for (var cx = 110; cx < 296; cx += 12) { var t = (cx - 100) / 200, cy = 454 + 4 * 33 * t * (1 - t) * 1.0 + 0; x.beginPath(); x.moveTo(cx, cy + (cy > 454 ? 0 : 0)); x.lineTo(cx, 498); x.stroke(); }
    for (var k = 0; k < 14; k++) { x.fillStyle = k % 2 ? 'rgba(244,114,182,0.7)' : 'rgba(53,217,242,0.7)'; x.fillRect(8 + k * 28.5, 497, 2, 2); }
    /* near towers at the edges */
    var towers = [[0, 30, 150], [26, 18, 110], [362, 38, 170], [344, 20, 120]];
    towers.forEach(function (tw) {
      x.fillStyle = '#0b0c1c'; x.fillRect(tw[0], 522 - tw[2], tw[1], tw[2]);
      for (var yy = 522 - tw[2] + 8; yy < 514; yy += 9) for (var xx = tw[0] + 3; xx < tw[0] + tw[1] - 3; xx += 6) {
        if (r() < 0.22) { x.fillStyle = r() < 0.6 ? 'rgba(255,209,102,0.55)' : 'rgba(53,217,242,0.45)'; x.fillRect(xx, yy, 3, 4); }
      }
    });
    x.fillStyle = '#ff4f7b'; x.fillRect(376, 522 - 170 - 6, 3, 3);
    /* water */
    var wg = x.createLinearGradient(0, 520, 0, 560);
    wg.addColorStop(0, '#120e2a'); wg.addColorStop(1, '#070812');
    x.fillStyle = wg; x.fillRect(0, 520, W, 40);
    /* barge */
    var bg = x.createLinearGradient(0, 560, 0, 600);
    bg.addColorStop(0, '#1a1c2e'); bg.addColorStop(1, '#0a0b14');
    x.fillStyle = bg; x.fillRect(0, 562, W, 40);
    x.fillStyle = 'rgba(139,92,246,0.55)'; x.fillRect(0, 562, W, 2);
    for (var b2 = 0; b2 < W; b2 += 40) { x.fillStyle = 'rgba(255,255,255,0.04)'; x.fillRect(b2, 566, 1, 30); }

    var rc = TA.rng(99);
    crowdPeople = [];
    for (var px = -6; px < W + 10; px += 17 + rc() * 9) crowdPeople.push({ x: px, s: 0.8 + rc() * 0.45, ph: rc() * TAU, arm: rc() });
  }
  function drawBack(ctx) {
    buildBg();
    var t = S.vt;
    ctx.drawImage(bgSky, 0, 0);
    ctx.fillStyle = '#dfe6ff';
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * s.sp + s.p));
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    /* light thrown on the sky by bursts */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.lights.length; i++) { var L = S.lights[i]; glow(ctx, L.x, L.y, 230, L.c, L.a * 0.32); }
    ctx.restore();
    /* smoke */
    for (i = 0; i < S.smoke.length; i++) {
      var sm = S.smoke[i];
      ctx.globalAlpha = sm.a * C(sm.life / sm.max, 0, 1);
      ctx.fillStyle = '#3a3558';
      ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawCity(ctx) {
    ctx.drawImage(bgCity, 0, 0);
    /* reflections on the water */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.lights.length; i++) {
      var L = S.lights[i];
      for (var k = 0; k < 4; k++) {
        ctx.globalAlpha = L.a * 0.4 * (1 - k * 0.2);
        ctx.fillStyle = L.c;
        var w = 40 - k * 6 + Math.sin(S.vt * 6 + k) * 6;
        ctx.fillRect(L.x - w / 2 + Math.sin(S.vt * 3 + k * 2) * 4, 526 + k * 8, w, 2);
      }
    }
    ctx.restore(); ctx.globalAlpha = 1;
    /* launch tubes with beat lamps */
    var beatOn = S.beatActive;
    for (i = 0; i < 5; i++) {
      var x = LANES[i], lamp = S.lamp * (beatOn ? 1 : 0.35);
      ctx.fillStyle = '#23263c'; TA.rrect(ctx, x - 12, 548, 24, 18, 4); ctx.fill();
      ctx.fillStyle = '#0a0b13'; ctx.fillRect(x - 8, 548, 16, 4);
      ctx.strokeStyle = hexA('#8B5CF6', 0.7); ctx.lineWidth = 1.5; TA.rrect(ctx, x - 12, 548, 24, 18, 4); ctx.stroke();
      var lc = beatOn ? '#FFD166' : '#35D9F2';
      ctx.fillStyle = hexA(lc, 0.25 + 0.75 * lamp);
      ctx.beginPath(); ctx.arc(x, 574, 3.2, 0, TAU); ctx.fill();
      if (lamp > 0.05) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, 572, 22, lc, lamp * 0.8); ctx.restore(); }
      if (S.kb) TA.text(ctx, String(i + 1), x, 586, 10, 'rgba(220,225,255,0.55)', 'center', '700');
    }
  }
  function drawCrowd(ctx) {
    var cheer = S.cheer, bob = S.lamp;
    var lc = S.lights.length ? S.lights[S.lights.length - 1] : null;
    for (var i = 0; i < crowdPeople.length; i++) {
      var p = crowdPeople[i], s = p.s;
      var jump = (cheer > 0.2 ? cheer * 7 * Math.abs(Math.sin(S.vt * 7 + p.ph)) : 0) + bob * 2 * (S.crowd / 100);
      var hy = 612 - jump - s * 6, sx = p.x;
      ctx.fillStyle = '#04050a';
      ctx.beginPath(); ctx.ellipse(sx, 640, 13 * s, 28 * s - jump * 0.2, 0, Math.PI, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, hy, 7 * s, 0, TAU); ctx.fill();
      if (cheer > 0.35 && p.arm > 0.35) {
        ctx.strokeStyle = '#04050a'; ctx.lineWidth = 3.5 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx - 9 * s, hy + 12); ctx.lineTo(sx - 13 * s, hy - 10 - cheer * 6); ctx.stroke();
        if (p.arm > 0.65) { ctx.beginPath(); ctx.moveTo(sx + 9 * s, hy + 12); ctx.lineTo(sx + 13 * s, hy - 10 - cheer * 6); ctx.stroke(); }
      }
      if (lc && lc.a > 0.05) {
        ctx.strokeStyle = hexA(lc.c, Math.min(0.45, lc.a * 0.5)); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(sx, hy, 7 * s, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      }
    }
  }

  /* ---------- run state ---------- */
  function newRun(g) {
    var kb = S ? S.kb : false;
    S = {
      vt: S ? S.vt : 0, rockets: [], blasts: [], parts: [], sparklets: [], smoke: [], lights: [], markers: [], queue: [], groups: {}, gid: 0, rid: 0,
      show: 1, sp: SHOWS[1], phase: 'card', phaseT: 0, prog: [], done: false,
      crowd: 100, cheer: 0, lamp: 0, mt: 0, hb: -1, nextVolley: 0, beatActive: false,
      seen: {}, callout: null, banner: null, kb: kb, demoT: 0,
      bursts: 0, lows: 0, peaks: 0, onBeat: 0, bestChain: 0, fizzles: 0, dudsHit: 0, markersLit: 0, won: false, ended: false,
      showScore: 0, rng: g.rng, newbie: g.mode !== 'daily' && plays() <= 2
    };
    startShow(g, 1);
    g.stat('show', 1);
    g.stat('crowd', '100%');
  }
  function startShow(g, k) {
    S.show = k;
    S.sp = showParams(k, S.rng);
    S.prog = S.sp.goals.map(function () { return 0; });
    S.goalFlash = S.sp.goals.map(function () { return 0; });
    S.phase = 'card'; S.phaseT = 0; S.done = false; S.showScore = 0;
    S.patience = S.sp.time || (k <= 3 ? 35 : k < FINALE ? 40 : k === FINALE ? 55 : Math.max(22, 40 - 2 * (k - FINALE))); S.patienceMax = S.patience; S.restless = false;
    S.beatActive = k >= 3;
    S.markers = [];
    S.banner = { t: k <= FINALE ? (S.sp.finale ? 'GRAND FINALE' : 'SHOW ' + k) : S.sp.name.toUpperCase(), s: S.sp.finale || S.sp.encore ? (S.sp.encore ? 'Keep the crowd on its feet' : 'Everything you have got') : S.sp.name, life: 2.6, max: 2.6, c: S.sp.finale ? '#FFD166' : '#35D9F2' };
    if (S.sp.tip && !S.seen[S.sp.tip]) { S.seen[S.sp.tip] = 1; S.callout = { k: S.sp.tip, life: k === 1 ? 6.5 : 5, max: k === 1 ? 6.5 : 5 }; }
    g.stat('show', k <= FINALE ? k : 'E' + (k - FINALE));
  }

  /* ---------- volleys ---------- */
  function rocketSpec(kind, lane, sp, T, apex, color) {
    var r = S.rng;
    return { kind: kind, lane: lane, color: color || (kind === 'gold' ? 'gold' : kind === 'ring' ? 'cyan' : kind === 'dud' ? 'dud' : kind === 'cluster' ? r.pick(NORMALS) : r.pick(NORMALS)), T: T, apex: apex };
  }
  function markerLane() {
    var ls = S.markers.filter(function (m) { return !m.lit; }).map(function (m) { return m.lane; });
    return ls.length ? ls[Math.floor(S.rng() * ls.length)] : -1;
  }
  /* every other volley is built for a goal that is still open, so every
     show keeps offering a way to clear it */
  function goalVolley() {
    var open = S.sp.goals.filter(function (gl, i) { return S.prog[i] < goalNeed(gl); });
    if (!open.length) return null;
    var gl = open[Math.floor(S.rng() * open.length)], duds = !!S.sp.mix.dudSet;
    switch (gl.k) {
      case 'chain': return gl.n <= 3 ? 'stairs3' : gl.n === 4 ? (duds ? 'dudSet' : 'stairs4') : gl.n === 5 ? (S.sp.mix.clusterSet ? 'clusterSet' : 'stairs4') : 'doubleWide';
      case 'color': return 'colorSet';
      case 'multi': return 'ringSet';
      case 'goldpeak': return 'gold';
      case 'marker': return 'single';
    }
    return null;
  }
  function makeVolley() {
    S.volleyN = (S.volleyN || 0) + 1;
    var sp = S.sp, r = S.rng, kind = pickW(sp.mix, r), out = [], i, lane;
    if (S.volleyN % 2 === 0) kind = goalVolley() || kind;
    var T = r.range(sp.T[0], sp.T[1]), ap = r.range(sp.ap[0], sp.ap[1]);
    var j = function () { return r.range(-6, 6); };
    var add = function (kd, ln, at, tt, aa, col) { out.push({ at: at, spec: rocketSpec(kd, ln, sp, tt == null ? T + r.range(-0.04, 0.04) : tt, aa == null ? ap + j() : aa, col) }); };
    var ml = sp.markers ? markerLane() : -1;
    switch (kind) {
      case 'single':
        lane = ml >= 0 && r() < 0.65 ? ml : r.int(0, 4);
        /* aim the apex above the marker so the rocket passes it */
        add('normal', lane, 0, T + r.range(-0.1, 0.1), ap + r.range(-25, 25));
        break;
      case 'pair':
        lane = ml >= 0 && r() < 0.5 ? C(ml - r.int(0, 1), 0, 3) : r.int(0, 3);
        add('normal', lane, 0); add('normal', lane + 1, 0);
        break;
      case 'trio':
        lane = r.int(0, 2);
        for (i = 0; i < 3; i++) add('normal', lane + i, 0);
        break;
      case 'stairs3': case 'stairs4':
        var n = kind === 'stairs3' ? 3 : 4, dir = r() < 0.5 ? 1 : -1;
        lane = dir > 0 ? r.int(0, 5 - n) : r.int(n - 1, 4);
        for (i = 0; i < n; i++) add('normal', lane + dir * i, i * BEAT / 2);
        break;
      case 'wide':
        for (i = 0; i < 5; i++) add('normal', i, 0);
        break;
      case 'doubleWide':
        for (i = 0; i < 5; i++) add('normal', i, 0);
        for (i = 0; i < 5; i++) if (i !== 2) add('normal', i, BEAT / 2);
        break;
      case 'clusterSet':
        /* a cluster in the middle, rockets two tubes out (too far for a
           plain chain) and next to it half a beat later */
        add('cluster', 2, 0);
        add('normal', 0, 0); add('normal', 4, 0);
        add('normal', 1, BEAT / 2); add('normal', 3, BEAT / 2);
        break;
      case 'colorSet':
        lane = r.int(0, 1);
        var cols = ['blue', 'blue', 'blue', r.pick(['pink', 'green', 'violet'])];
        for (i = 3; i > 0; i--) { var q = Math.floor(r() * (i + 1)), tmp = cols[i]; cols[i] = cols[q]; cols[q] = tmp; }
        for (i = 0; i < 4; i++) add('normal', lane + i, (r() < 0.4 ? BEAT / 2 : 0), null, null, cols[i]);
        if (sp.goals.some(function (gl) { return gl.k === 'color' && gl.c !== 'blue'; })) {
          var want = sp.goals.filter(function (gl) { return gl.k === 'color'; })[0].c;
          for (i = 0; i < out.length; i++) if (out[i].spec.color === 'blue') out[i].spec.color = want; else if (out[i].spec.color === want) out[i].spec.color = 'blue';
        }
        break;
      case 'ringSet':
        var pairM = S.markers.filter(function (m) { return !m.lit; });
        if (sp.pairMarkers && pairM.length >= 2) {
          var lanesM = pairM.map(function (m) { return m.lane; }).sort();
          lane = Math.round((lanesM[0] + lanesM[lanesM.length - 1]) / 2);
          var my = (pairM[0].y + pairM[1].y) / 2;
          add('ring', lane, 0, T + 0.15, Math.max(sp.ap[0], my - r.range(0, 30)));
        } else { lane = r.int(1, 3); add('ring', lane, 0, T + 0.15); }
        var o = lane <= 2 ? 4 : 0;
        add('normal', o, BEAT);
        break;
      case 'gold':
        lane = r.int(0, 4);
        add('gold', lane, 0, r.range(3.8, 4.3), r.range(105, 135));
        if (r() < 0.5) add('normal', (lane + 2 + r.int(0, 1)) % 5, BEAT, null, null);
        break;
      case 'dudSet':
        /* four plain rockets in a staircase and one dud beside the last of
           them that rises slower and stays lower, so the line can be chained
           without it */
        var d = r() < 0.5 ? 1 : -1;
        lane = d > 0 ? 0 : 4;
        for (i = 0; i < 4; i++) add('normal', lane + d * i, i * BEAT / 2);
        add('dud', lane + d * 4, BEAT * 2, T * 1.25, ap + r.range(100, 130));
        break;
      case 'dudSingle':
        add('dud', r.int(0, 4), 0, T * 1.1, ap + r.range(20, 70));
        break;
    }
    return out;
  }
  function spawnRocket(spec) {
    var x = LANES[spec.lane];
    S.rockets.push({ id: ++S.rid, kind: spec.kind, color: spec.color, lane: spec.lane, x: x, bx: x, y: Y0, y0: Y0, apex: spec.apex, T: spec.T, t: 0, h: 0, dead: false, sway: Math.random() * TAU, trail: [] });
    snd.launch();
    S.parts.length < MAXP && sprayLaunch(x);
  }
  function sprayLaunch(x) {
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.2, s = 60 + Math.random() * 120;
      S.parts.push({ x: x, y: Y0, px: x, py: Y0, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35, max: 0.35, c: '#FFD166', g: 300, drag: 3, w: 1.5 });
    }
    S.smoke.push({ x: x, y: Y0 - 4, r: 10, vx: (Math.random() - 0.5) * 8, vy: -14, life: 1.6, max: 1.6, a: 0.35, gr: 9 });
  }
  function maxAlive() { return S.sp.finale || S.sp.encore ? 15 : 10; }

  /* ---------- bursts ---------- */
  function onBeatNow() {
    var ph = S.mt % BEAT;
    return Math.min(ph, BEAT - ph) <= BEAT_WIN;
  }
  function burstRocket(g, r, gid, tapped) {
    if (r.dead) return;
    r.dead = true;
    var K = KIND[r.kind], grp = S.groups[gid];
    var h = r.h, peak = h >= PEAK_H && r.kind !== 'dud';
    var beat = tapped && S.beatActive && onBeatNow() && r.kind !== 'dud';
    grp.n++;
    var col = COL[r.color] || '#fff';
    S.lights.push({ x: r.x, y: r.y, c: r.kind === 'dud' ? '#ff6b6b' : col, a: r.kind === 'ring' || r.kind === 'gold' ? 1 : 0.8 });
    if (S.lights.length > 6) S.lights.shift();
    if (r.kind === 'dud') {
      grp.dud = true;
      S.dudsHit++;
      crowdAdd(g, -22);
      snd.dud();
      g.fx.shake(7, 0.3); g.fx.flash('#ff3b5c', 0.18);
      g.fx.text(r.x, r.y - 16, 'DUD!', '#ff6b6b', 22);
      for (var i = 0; i < 26; i++) S.smoke.push({ x: r.x + (Math.random() - 0.5) * 30, y: r.y + (Math.random() - 0.5) * 30, r: 8 + Math.random() * 10, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 20, life: 1.4, max: 1.4, a: 0.5, gr: 10 });
      emit(r.x, r.y, '#ff6b6b', 14, 90, 0.6, 'dud');
      S.blasts.push({ x: r.x, y: r.y, r: 0, R: K.R, exp: K.exp, t: 0, gid: gid, kind: 'dud', c: '#ff6b6b' });
      S.cheer = 0;
      return;
    }
    grp.real++;
    grp.colors[r.color] = (grp.colors[r.color] || 0) + 1;
    if (r.kind === 'gold' && peak) grp.goldPeak++;
    var k = grp.real;
    var mul = (1 + 3 * h * h) * (peak ? 1.5 : 1) * (beat ? 1.5 : 1) * (1 + 0.25 * (k - 1));
    var pts = Math.round(K.base * mul);
    g.addScore(pts); S.showScore += pts;
    S.bursts++;
    if (peak) S.peaks++;
    if (beat) S.onBeat++;
    var low = tapped && h < LOW_H;
    crowdAdd(g, low ? -LOW_PEN : S.sp.encore ? (peak ? 3 : 0.5) : (peak ? 3 : 0.5));
    if (low) { S.lows++; g.fx.text(r.x, r.y - 28, 'TOO LOW', '#9aa0b8', 14); snd.sigh(); }
    S.cheer = Math.min(1, S.cheer + (peak ? 0.6 : 0.35));
    var big = peak || r.kind === 'gold' || r.kind === 'ring';
    snd.burst(Math.min(12, k - 1 + (peak ? 2 : 0)), big);
    if (peak) snd.crackle();
    g.buzz(big ? 25 : 12);
    g.fx.shake(big ? 4 : 2, 0.15);
    var tag = tapped && !low ? (peak && beat ? 'PEAK + BEAT' : peak ? 'PEAK' : beat ? 'ON BEAT' : '') : '';
    g.fx.text(r.x, r.y - 6, '+' + pts, peak ? '#FFD166' : '#ffffff', peak ? 19 : 15);
    if (tag) g.fx.text(r.x, r.y - 28, tag, beat ? '#A3E635' : '#FFD166', 14);
    /* the show itself */
    var n = r.kind === 'gold' ? 80 : peak ? 90 : 64;
    if (r.kind === 'ring') emitRing(r.x, r.y, col, K.R);
    else if (r.kind === 'gold') emit(r.x, r.y, '#FFD166', n, K.R * 1.6, 2.2, 'willow');
    else emit(r.x, r.y, col, n, K.R * 2.3, peak ? 1.4 : 1.1, peak ? 'peony' : 'plain');
    if (peak && r.kind !== 'gold') emit(r.x, r.y, '#ffffff', 22, K.R * 1.3, 1.0, 'crackle');
    emit(r.x, r.y, col, 18, K.R * 1.4, 1.8, 'glitter');
    S.smoke.push({ x: r.x, y: r.y, r: 18, vx: (Math.random() - 0.5) * 10, vy: -6, life: 2.4, max: 2.4, a: 0.22, gr: 14 });
    if (r.kind === 'cluster') {
      for (i = 0; i < 12; i++) {
        var a = i / 12 * TAU;
        S.sparklets.push({ x: r.x, y: r.y, vx: Math.cos(a) * 310, vy: Math.sin(a) * 310, life: 0.75, gid: gid, c: col, trail: [] });
      }
    }
    S.blasts.push({ x: r.x, y: r.y, r: 0, R: K.R, exp: K.exp, t: 0, gid: gid, kind: r.kind, c: col });
    checkGoals(g, grp);
  }
  function newGroup() {
    var id = ++S.gid;
    S.groups[id] = { id: id, n: 0, real: 0, colors: {}, dud: false, goldPeak: 0, markers: 0, active: 0.3, credited: {} };
    return id;
  }
  function emit(x, y, col, n, reach, life, style) {
    for (var i = 0; i < n && S.parts.length < MAXP; i++) {
      var a = (i / n) * TAU + Math.random() * 0.15, s = reach * (style === 'plain' ? 0.75 + Math.random() * 0.5 : 0.9 + Math.random() * 0.2);
      var p = { x: x, y: y, px: x, py: y, vx: Math.cos(a) * s * 1.25, vy: Math.sin(a) * s * 1.25, life: life * (0.8 + Math.random() * 0.4), max: life, c: col, g: style === 'willow' ? 55 : 70, drag: style === 'willow' ? 1.6 : 2.1, w: style === 'willow' ? 1.8 : 2.4 };
      if (style === 'crackle') { p.tw = 1; p.life += 0.3; p.w = 1.4; }
      if (style === 'dud') { p.g = 200; p.w = 1.4; }
      if (style === 'glitter') { p.tw = 1; p.g = 45; p.drag = 2.6; p.w = 1.3; }
      S.parts.push(p);
    }
  }
  function emitRing(x, y, col, R) {
    for (var i = 0; i < 56 && S.parts.length < MAXP; i++) {
      var a = i / 56 * TAU, s = R * 1.9;
      S.parts.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.2, max: 1.2, c: i % 2 ? col : '#ffffff', g: 35, drag: 2, w: 2 });
    }
    for (i = 0; i < 20 && S.parts.length < MAXP; i++) {
      a = Math.random() * TAU; s = 30 + Math.random() * 40;
      S.parts.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.8, max: 0.8, c: '#F472B6', g: 40, drag: 2, w: 1.6 });
    }
  }
  function crowdAdd(g, v) {
    S.crowd = C(S.crowd + v, 0, 100);
    g.stat('crowd', Math.round(S.crowd) + '%');
  }

  /* ---------- goals ---------- */
  function credit(g, i, amount, x, y) {
    var gl = S.sp.goals[i], need = goalNeed(gl);
    if (S.prog[i] >= need) return;
    S.prog[i] = Math.min(need, S.prog[i] + amount);
    if (S.prog[i] >= need) { snd.goal(); g.fx.text(W / 2, 120, 'GOAL DONE!', '#A3E635', 22); }
    S.goalFlash[i] = 1;
    if (S.prog.every(function (p, j) { return p >= goalNeed(S.sp.goals[j]); })) showClear(g);
  }
  function checkGoals(g, grp) {
    if (S.phase !== 'live') return;
    var last = S.rockets.filter(function (r) { return r.dead; }).pop() || { x: W / 2, y: 300 };
    S.sp.goals.forEach(function (gl, i) {
      if (gl.k === 'burst') credit(g, i, 1, last.x, last.y);
      else if (gl.k === 'chain' && !grp.dud && grp.real >= gl.n && !grp.credited[i]) { grp.credited[i] = 1; credit(g, i, 1, last.x, last.y); }
      else if (gl.k === 'color' && !grp.dud && (grp.colors[gl.c] || 0) >= gl.n && !grp.credited[i]) { grp.credited[i] = 1; credit(g, i, 1, last.x, last.y); }
      else if (gl.k === 'goldpeak' && grp.goldPeak > (grp.credited[i] || 0)) { credit(g, i, grp.goldPeak - (grp.credited[i] || 0), last.x, last.y); grp.credited[i] = grp.goldPeak; }
      else if (gl.k === 'multi' && !grp.dud && grp.markers >= gl.n && !grp.credited[i]) { grp.credited[i] = 1; credit(g, i, 1, last.x, last.y); }
    });
    if (grp.real > S.bestChain) S.bestChain = grp.real;
  }
  function creditBeat(g, x, y) {
    S.sp.goals.forEach(function (gl, i) { if (gl.k === 'beat') credit(g, i, 1, x, y); });
  }
  function litMarker(g, m, grp) {
    m.lit = true; m.litT = 0;
    S.markersLit++;
    grp.markers++;
    snd.marker();
    g.addScore(50); S.showScore += 50;
    g.fx.text(m.x, m.y + 22, '+50', '#FFD166', 14);
    emit(m.x, m.y, '#FFD166', 18, 70, 0.7, 'crackle');
    g.fx.ring(m.x, m.y, '#FFD166', 40, 0.4);
    if (S.phase !== 'live') return;
    S.sp.goals.forEach(function (gl, i) { if (gl.k === 'marker') credit(g, i, 1, m.x, m.y); });
    if (!grp.dud) S.sp.goals.forEach(function (gl, i) { if (gl.k === 'multi' && grp.markers >= gl.n && !grp.credited[i]) { grp.credited[i] = 1; credit(g, i, 1, m.x, m.y); } });
  }
  function placeMarkers() {
    var sp = S.sp, want = sp.markers || 0, r = S.rng;
    var live = S.markers.filter(function (m) { return !m.lit || m.litT < 0.6; });
    S.markers = live;
    var open = S.markers.filter(function (m) { return !m.lit; }).length;
    if (open >= want || S.markerCool > 0) return;
    if (sp.pairMarkers && open === 0) {
      var l = r.int(0, 2), y = r.range(270, 380);
      S.markers.push(mk(l, y)); S.markers.push(mk(l + 2, y + r.range(-14, 14)));
      S.markerCool = 0.6;
    } else if (!sp.pairMarkers) {
      var used = S.markers.map(function (m) { return m.lane; }), lane, tries = 0;
      do { lane = r.int(0, 4); tries++; } while (used.indexOf(lane) >= 0 && tries < 10);
      S.markers.push(mk(lane, r.range(260, 420)));
      S.markerCool = 0.9;
    }
    function mk(lane, y) { return { lane: lane, x: LANES[lane], y: y, lit: false, litT: 0, born: 0, ph: Math.random() * TAU }; }
  }

  function showClear(g) {
    if (S.phase !== 'live') return;
    S.phase = S.sp.finale ? 'victory' : 'clear'; S.phaseT = 0;
    S.queue.length = 0;
    var bonus = 100 * S.show + Math.round(S.crowd) * 3;
    if (S.sp.finale) bonus += 3000;
    g.addScore(bonus);
    crowdAdd(g, S.sp.encore ? 6 : 12);
    S.cheer = 1;
    S.markers.forEach(function (m) { if (!m.lit) { m.lit = true; m.litT = 0; } });
    /* the crew sets off every rocket still in the air */
    var gid = newGroup();
    S.rockets.forEach(function (r) {
      if (r.dead) return;
      if (r.kind === 'dud') { r.dead = true; S.smoke.push({ x: r.x, y: r.y, r: 10, vx: 0, vy: -10, life: 1, max: 1, a: 0.4, gr: 8 }); return; }
      r.dead = true;
      emit(r.x, r.y, COL[r.color] || '#fff', 34, 150, 1.1, 'plain');
    });
    if (S.sp.finale) {
      S.won = true;
      snd.victory(); snd.cheer();
      g.fx.flash('#FFD166', 0.35); g.fx.shake(8, 0.5);
      S.banner = { t: 'THE SHOW IS A HIT!', s: 'Grand Finale cleared  +' + bonus, life: 6, max: 6, c: '#FFD166' };
    } else {
      snd.show(); snd.cheer();
      g.fx.flash('#ffffff', 0.12);
      S.banner = { t: 'SHOW CLEAR!', s: '+' + bonus + '  crowd bonus', life: 2.6, max: 2.6, c: '#A3E635' };
    }
    S.demoT = 0;
    S.callout = null;
  }

  /* ---------- input ---------- */
  function tapAt(g, x, y) {
    /* a tap during the show card skips its callout (not the tap that began the run) */
    if (S.phase !== 'live') { if (S.phase === 'card' && S.callout && S.phaseT > 0.6) S.callout.life = Math.min(S.callout.life, 0.4); return; }
    var best = null, bd = 1e9;
    for (var i = 0; i < S.rockets.length; i++) {
      var r = S.rockets[i];
      if (r.dead) continue;
      var dx = Math.abs(r.x - x), dy = Math.abs(r.y - y);
      if (dx > TAP_DX || dy > TAP_DY) continue;
      var d = Math.hypot(dx, dy * 0.6) * (r.kind === 'dud' ? 1.5 : 1);
      if (d < bd) { bd = d; best = r; }
    }
    if (best) fire(g, best);
    else { g.sfx('click'); g.fx.ring(x, y, 'rgba(255,255,255,0.5)', 18, 0.25); }
  }
  function fire(g, r) {
    var gid = newGroup(), beat = S.beatActive && onBeatNow() && r.kind !== 'dud';
    burstRocket(g, r, gid, true);
    if (beat) creditBeat(g, r.x, r.y);
  }
  function laneFire(g, lane) {
    if (S.phase !== 'live') return;
    var best = null;
    /* a key never picks a dud: it takes the highest plain rocket in that tube */
    S.rockets.forEach(function (r) { if (!r.dead && r.kind !== 'dud' && r.lane === lane && (!best || r.h > best.h)) best = r; });
    if (best) fire(g, best); else g.sfx('click');
  }
  function highestFire(g) {
    if (S.phase !== 'live') return;
    var best = null;
    S.rockets.forEach(function (r) { if (!r.dead && r.kind !== 'dud' && (!best || r.t / r.T > best.t / best.T)) best = r; });
    if (best) fire(g, best); else g.sfx('click');
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.vt += dt;
    S.mt += dt;
    var hb = Math.floor(S.mt / (BEAT / 2));
    while (S.hb < hb) { S.hb++; halfBeat(S.hb); if (!(S.hb & 1)) onBeat(g, S.hb >> 1); }
    S.lamp = Math.max(0, S.lamp - dt * 4);
    for (var gf = 0; gf < S.goalFlash.length; gf++) S.goalFlash[gf] = Math.max(0, S.goalFlash[gf] - dt * 2);
    S.cheer = Math.max(0, S.cheer - dt * 0.45);
    S.phaseT += dt;
    if (S.markerCool > 0) S.markerCool -= dt;
    if (S.banner) { S.banner.life -= dt; if (S.banner.life <= 0) S.banner = null; }
    if (S.callout && S.phase !== 'card') { S.callout.life -= dt; if (S.callout.life <= 0) S.callout = null; }
    if (S.callout && S.phase === 'card') S.callout.life -= dt * 0.5;

    if (S.phase === 'card') {
      var hold = S.callout ? Math.min(4.5, 2.6 + (S.show === 1 ? 1.4 : 0.8)) : 2.6;
      if (S.phaseT >= hold) { S.phase = 'live'; S.phaseT = 0; S.nextVolley = (S.hb >> 1) + 1; if (S.callout) S.callout.life = Math.min(S.callout.life, 2.2); }
    } else if (S.phase === 'live') {
      if (S.sp.markers) placeMarkers();
      S.patience -= dt;
      if (S.patience <= 0) {
        if (!S.restless) { S.restless = true; g.fx.text(W / 2, 170, 'THE CROWD IS RESTLESS!', '#F472B6', 18); snd.sigh(); }
        crowdAdd(g, -DRAIN * dt);
      }
    } else if (S.phase === 'clear' || S.phase === 'victory') {
      demoFireworks(g, dt, S.phase === 'victory' ? 3.2 : 1.6);
      if (S.phaseT >= (S.phase === 'victory' ? 6 : 2.8)) startShow(g, S.show + 1);
    }
    /* launches waiting for their moment */
    for (var i = S.queue.length - 1; i >= 0; i--) {
      var q = S.queue[i];
      if (S.mt >= q.at) {
        var busy = S.rockets.some(function (r) { return !r.dead && r.lane === q.spec.lane && r.t < 0.32; });
        /* a dud never starts right beside a low plain rocket, so they never
           climb side by side */
        if (!busy && q.spec.kind === 'dud') busy = S.rockets.some(function (r) { return !r.dead && r.kind !== 'dud' && Math.abs(r.lane - q.spec.lane) <= 1 && r.t < 1.0; });
        else if (!busy) busy = S.rockets.some(function (r) { return !r.dead && r.kind === 'dud' && Math.abs(r.lane - q.spec.lane) <= (r.lane === q.spec.lane ? 0 : 1) && r.t < (r.lane === q.spec.lane ? 1.6 : 1.0); });
        /* big blasts (ring, cluster) and duds never climb at the same time */
        var bigK = function (k) { return k === 'ring' || k === 'cluster'; };
        if (!busy && (q.spec.kind === 'dud' || bigK(q.spec.kind))) busy = S.rockets.some(function (r) { return !r.dead && (q.spec.kind === 'dud' ? bigK(r.kind) : r.kind === 'dud') && r.t < 1.8; });
        if (busy) { q.at += 0.15; continue; }
        S.queue.splice(i, 1);
        spawnRocket(q.spec);
      }
    }
    /* rockets */
    for (i = 0; i < S.rockets.length; i++) {
      var r = S.rockets[i];
      if (r.dead) continue;
      r.t += dt;
      var u = C(r.t / r.T, 0, 1);
      r.h = 1 - (1 - u) * (1 - u);
      r.y = r.y0 - (r.y0 - r.apex) * r.h;
      r.x = r.bx + Math.sin(r.t * 2.2 + r.sway) * 2.2;
      if (r.t > r.T) { r.x += (Math.random() - 0.5) * 2.4; r.y += (r.t - r.T) * 30; }
      r.trail.push(r.x, r.y);
      if (r.trail.length > 28) r.trail.splice(0, 2);
      if (Math.random() < (r.kind === 'dud' ? 0.6 : 0.4) && S.parts.length < MAXP) {
        S.parts.push({ x: r.x, y: r.y + 8, px: r.x, py: r.y + 8, vx: (Math.random() - 0.5) * 30, vy: 30 + Math.random() * 40, life: 0.35, max: 0.35, c: r.kind === 'dud' ? '#888' : r.h >= PEAK_H ? '#ffffff' : '#FFD166', g: 60, drag: 2, w: 1.2 });
      }
      if (r.kind === 'dud' && Math.random() < 0.08) S.smoke.push({ x: r.x, y: r.y + 10, r: 4, vx: 0, vy: 10, life: 0.9, max: 0.9, a: 0.3, gr: 8 });
      if (r.t > r.T + GRACE) fizzle(g, r);
    }
    /* blasts expand and set off what they reach */
    for (i = S.blasts.length - 1; i >= 0; i--) {
      var b = S.blasts[i];
      b.t += dt;
      b.r = b.R * TA.ease(b.t / b.exp);
      if (b.t <= b.exp + 0.04) reach(g, b.x, b.y, b.r, b.gid, b.kind === 'dud');
      if (b.t > b.exp + 0.3) S.blasts.splice(i, 1);
    }
    for (i = S.sparklets.length - 1; i >= 0; i--) {
      var s = S.sparklets[i];
      s.life -= dt;
      var k = Math.exp(-2.2 * dt);
      s.vx *= k; s.vy = s.vy * k + 40 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.trail.push(s.x, s.y); if (s.trail.length > 12) s.trail.splice(0, 2);
      reach(g, s.x, s.y, 20, s.gid, false);
      if (s.life <= 0) {
        S.sparklets.splice(i, 1);
        emit(s.x, s.y, s.c, 10, 60, 0.6, 'plain');
        S.blasts.push({ x: s.x, y: s.y, r: 0, R: 34, exp: 0.2, t: 0, gid: s.gid, kind: 'spark', c: s.c });
        TA.tone({ noise: true, f: 3000, f2: 500, d: 0.08, v: 0.05 });
      }
    }
    stepFx(dt);
    if (S.crowd <= 0 && !S.ended) endRun(g);
    g.stat('crowd', Math.round(S.crowd) + '%');
  }
  function reach(g, x, y, rad, gid, fromDud) {
    for (var j = 0; j < S.rockets.length; j++) {
      var o = S.rockets[j];
      if (o.dead) continue;
      if (Math.hypot(o.x - x, o.y - y) < rad + ROCKET_R) {
        if (S.phase !== 'live') { o.dead = true; emit(o.x, o.y, COL[o.color] || '#fff', 30, 140, 1, 'plain'); continue; }
        burstRocket(g, o, gid, false);
      }
    }
    if (fromDud) return;
    for (j = 0; j < S.markers.length; j++) {
      var m = S.markers[j];
      if (!m.lit && Math.hypot(m.x - x, m.y - y) < rad + 15) litMarker(g, m, S.groups[gid]);
    }
  }
  function fizzle(g, r) {
    r.dead = true;
    if (r.kind === 'dud') {
      S.smoke.push({ x: r.x, y: r.y, r: 9, vx: 0, vy: -8, life: 1.2, max: 1.2, a: 0.4, gr: 8 });
      emit(r.x, r.y, '#7a7d8c', 8, 40, 0.5, 'dud');
      g.fx.text(r.x, r.y - 12, 'safe', '#9aa0b8', 12);
      TA.tone({ noise: true, f: 500, f2: 120, d: 0.2, v: 0.05 });
      return;
    }
    if (S.phase !== 'live') return;
    S.fizzles++;
    crowdAdd(g, -S.sp.pen);
    snd.fizzle(); snd.sigh();
    S.cheer = 0;
    g.fx.text(r.x, r.y - 12, 'FIZZLE', '#9aa0b8', 15);
    emit(r.x, r.y, '#8a7a5a', 10, 50, 0.7, 'dud');
    S.smoke.push({ x: r.x, y: r.y, r: 10, vx: 0, vy: -8, life: 1.4, max: 1.4, a: 0.35, gr: 8 });
  }
  function onBeat(g, beat) {
    if (S.phase !== 'live') return;
    if (beat < S.nextVolley) return;
    var alive = S.rockets.filter(function (r) { return !r.dead; }).length + S.queue.length;
    if (alive >= maxAlive()) { S.nextVolley = beat + 1; return; }
    var v = makeVolley();
    for (var i = 0; i < v.length; i++) S.queue.push({ at: S.mt + v[i].at, spec: v[i].spec });
    var sp = S.sp, gap = S.rng.int(sp.gap[0], sp.gap[1]);
    /* the first show waits for the player a little: no new rocket while
       one is still waiting to be tapped near the start */
    S.nextVolley = beat + gap;
  }
  function stepFx(dt) {
    var i, p;
    for (i = S.parts.length - 1; i >= 0; i--) {
      p = S.parts[i];
      p.life -= dt;
      if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      p.px = p.x; p.py = p.y;
      var k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = S.smoke.length - 1; i >= 0; i--) {
      p = S.smoke[i]; p.life -= dt;
      if (p.life <= 0) { S.smoke.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.gr * dt;
    }
    if (S.smoke.length > 60) S.smoke.splice(0, S.smoke.length - 60);
    for (i = S.lights.length - 1; i >= 0; i--) { S.lights[i].a -= dt * 1.1; if (S.lights[i].a <= 0) S.lights.splice(i, 1); }
    S.rockets = S.rockets.filter(function (r) { return !r.dead; });
    for (i = 0; i < S.markers.length; i++) { if (S.markers[i].lit) S.markers[i].litT += dt; S.markers[i].born += dt; }
    for (var id in S.groups) { if (S.groups[id].active > 0) S.groups[id].active -= dt; else if (!S.blasts.some(function (b) { return b.gid == id; }) && !S.sparklets.some(function (s) { return s.gid == id; })) finishGroup(id); }
  }
  function finishGroup(id) {
    var grp = S.groups[id];
    delete S.groups[id];
    if (!grp || grp.real < 2 || S.phase === 'out') return;
    var g = TA.current, bonus = 5 * grp.real * grp.real;
    if (grp.dud) bonus = 0;
    if (bonus) { g.addScore(bonus); S.showScore += bonus; }
    g.fx.text(W / 2, 150, (grp.dud ? 'CHAIN RUINED ' : 'CHAIN ' + grp.real + '!  +' + bonus), grp.dud ? '#ff6b6b' : '#F472B6', grp.real >= 6 ? 24 : 20);
    if (grp.real >= 3 && !grp.dud) g.sfx('combo', grp.real);
  }
  /* auto fireworks for cleared shows and the title screen */
  function demoFireworks(g, dt, rate) {
    S.demoT -= dt;
    if (S.demoT > 0) return;
    S.demoT = 1 / rate * (0.6 + Math.random() * 0.8);
    var x = 40 + Math.random() * (W - 80), y = 130 + Math.random() * 220, c = [COL.blue, COL.pink, COL.green, COL.violet, COL.gold, COL.cyan][Math.floor(Math.random() * 6)];
    var st = Math.random();
    if (st < 0.2) emitRing(x, y, c, 70); else if (st < 0.35) emit(x, y, '#FFD166', 50, 100, 2, 'willow'); else emit(x, y, c, 42, 150, 1.2, 'peony');
    S.lights.push({ x: x, y: y, c: c, a: 0.8 }); if (S.lights.length > 6) S.lights.shift();
    TA.tone({ noise: true, f: 1500, f2: 90, d: 0.35, v: 0.08 });
  }
  function idle(g, dt) {
    if (!S) return;
    S.vt += dt;
    if (S.banner && S.phase === 'out') S.banner.life = Math.max(1, S.banner.life - dt);
    S.lamp = Math.max(0, S.lamp - dt * 4);
    if ((S.vt % BEAT) < dt) S.lamp = 0.6;
    S.demoT -= dt;
    if (S.demoT <= 0 && S.phase !== 'out') {
      S.demoT = 0.7 + Math.random() * 0.9;
      var x = 50 + Math.random() * (W - 100), y = 140 + Math.random() * 200, c = [COL.blue, COL.pink, COL.green, COL.violet, COL.gold, COL.cyan][Math.floor(Math.random() * 6)];
      if (Math.random() < 0.2) emitRing(x, y, c, 70); else emit(x, y, c, 40, 140, 1.2, 'peony');
      S.lights.push({ x: x, y: y, c: c, a: 0.7 }); if (S.lights.length > 6) S.lights.shift();
    }
    stepFx(dt);
  }
  function endRun(g) {
    S.ended = true;
    S.phase = 'out';
    S.callout = null;
    S.rockets.forEach(function (r) { r.dead = true; S.smoke.push({ x: r.x, y: r.y, r: 8, vx: 0, vy: -8, life: 1.2, max: 1.2, a: 0.4, gr: 8 }); });
    S.queue.length = 0;
    S.banner = { t: S.won ? 'ENCORE OVER' : 'THE CROWD WENT HOME', s: 'You reached ' + (S.show <= FINALE ? 'show ' + S.show : S.sp.name), life: 99, max: 99, c: '#F472B6' };
    snd.sigh();
    var reached = S.show <= FINALE ? 'Show ' + S.show + ': ' + S.sp.name : S.sp.name;
    var msg = S.won ? 'Your Grand Finale was a hit. The crowd stayed until ' + S.sp.name + '.' :
      S.show >= 8 ? 'The crowd went home at ' + reached + '. The finale is close.' :
      S.show === 1 ? 'Burst rockets before they fizzle at the top. Tap them sooner if you need to.' :
      'The crowd went home at ' + reached + '.';
    g.over({ title: S.won ? 'Encore over' : 'The crowd went home', message: msg, delay: 900, stats: [['Show', S.show <= FINALE ? S.show + '/' + FINALE : 'Encore ' + (S.show - FINALE)], ['Best chain', S.bestChain], ['Peak bursts', S.peaks], ['On the beat', S.onBeat]] });
  }

  /* ---------- draw ---------- */
  function draw(g, ctx) {
    if (NODRAW || !S) return;
    drawBack(ctx);
    drawMarkers(ctx);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    drawParts(ctx);
    drawBlasts(ctx);
    ctx.restore();
    drawRockets(ctx);
    drawCity(ctx);
    drawCrowd(ctx);
  }
  function drawParts(ctx) {
    ctx.lineCap = 'round';
    for (var i = 0; i < S.parts.length; i++) {
      var p = S.parts[i], a = C(p.life / p.max, 0, 1);
      if (p.tw) a *= Math.random() < 0.5 ? 1 : 0.15;
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.c; ctx.lineWidth = p.w;
      ctx.beginPath(); ctx.moveTo(p.px - (p.x - p.px) * 3, p.py - (p.y - p.py) * 3); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (i = 0; i < S.sparklets.length; i++) {
      var s = S.sparklets[i], tr = s.trail;
      ctx.strokeStyle = s.c; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var k = 0; k < tr.length; k += 2) { if (k) ctx.lineTo(tr[k], tr[k + 1]); else ctx.moveTo(tr[k], tr[k + 1]); }
      ctx.stroke();
      glow(ctx, s.x, s.y, 10, '#ffffff', 0.9);
    }
  }
  function drawBlasts(ctx) {
    for (var i = 0; i < S.blasts.length; i++) {
      var b = S.blasts[i], f = C(b.t / (b.exp + 0.3), 0, 1);
      glow(ctx, b.x, b.y, b.r * 1.3 + 10, b.c, (1 - f) * (b.kind === 'spark' ? 0.4 : 0.7));
      ctx.globalAlpha = (1 - f) * 0.7;
      ctx.strokeStyle = b.kind === 'ring' ? '#ffffff' : b.c; ctx.lineWidth = b.kind === 'ring' ? 3 : 1.6;
      ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1, b.r), 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  function drawMarkers(ctx) {
    for (var i = 0; i < S.markers.length; i++) {
      var m = S.markers[i], bob = Math.sin(S.vt * 2 + m.ph) * 3, a = m.lit ? Math.max(0, 1 - m.litT / 0.6) : C(m.born / 0.4, 0, 1);
      var y = m.y + bob;
      if (!m.lit) {
        /* a faint guide down to its tube */
        ctx.strokeStyle = 'rgba(255,209,102,0.13)'; ctx.lineWidth = 1; ctx.setLineDash([3, 7]);
        ctx.beginPath(); ctx.moveTo(m.x, y + 18); ctx.lineTo(m.x, 540); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, m.x, y, m.lit ? 40 + m.litT * 60 : 30, '#FFD166', a * 0.7);
      ctx.restore();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(m.x, y, 15 + (m.lit ? m.litT * 30 : Math.sin(S.vt * 4 + m.ph) * 1.5), 0, TAU); ctx.stroke();
      ctx.fillStyle = m.lit ? '#ffffff' : '#FFD166';
      ctx.beginPath();
      for (var k = 0; k < 8; k++) { var rr = k % 2 ? 3 : 9, an = k / 8 * TAU + S.vt * 0.8; if (k) ctx.lineTo(m.x + Math.cos(an) * rr, y + Math.sin(an) * rr); else ctx.moveTo(m.x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  function drawRockets(ctx) {
    for (var i = 0; i < S.rockets.length; i++) {
      var r = S.rockets[i], col = COL[r.color] || '#fff', tr = r.trail, isDud = r.kind === 'dud';
      /* trail */
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (var k = 2; k < tr.length; k += 2) {
        ctx.globalAlpha = (k / tr.length) * (isDud ? 0.25 : 0.55);
        ctx.strokeStyle = isDud ? '#777' : (r.kind === 'gold' ? '#FFD166' : col);
        ctx.lineWidth = 1 + (k / tr.length) * 3;
        ctx.beginPath(); ctx.moveTo(tr[k - 2], tr[k - 1] + 6); ctx.lineTo(tr[k], tr[k + 1] + 6); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      var peak = r.h >= PEAK_H && !isDud, late = r.t > r.T;
      if (peak) {
        var pulse = 0.6 + 0.4 * Math.sin(S.vt * 22);
        glow(ctx, r.x, r.y, 34, late ? '#ff6b6b' : '#FFD166', 0.75 * pulse);
      } else if (!isDud && r.h >= LOW_H) glow(ctx, r.x, r.y, 24, col, 0.55);
      else if (!isDud) glow(ctx, r.x, r.y, 14, col, 0.16);
      ctx.restore();
      /* body */
      var big = r.kind === 'gold' ? 1.25 : r.kind === 'ring' ? 1.1 : 1;
      ctx.save(); ctx.translate(r.x, r.y); ctx.scale(big, big);
      if (r.kind === 'ring') { ctx.strokeStyle = hexA(COL.cyan, 0.8); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = isDud ? '#4a4c58' : '#e9ecff';
      TA.rrect(ctx, -5, -8, 10, 18, 3); ctx.fill();
      ctx.fillStyle = isDud ? '#33343e' : col;
      ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(0, -16); ctx.lineTo(5, -8); ctx.closePath(); ctx.fill();
      if (isDud) {
        ctx.fillStyle = '#ff4f5e';
        ctx.fillRect(-5, -4, 10, 3); ctx.fillRect(-5, 3, 10, 3);
        ctx.strokeStyle = '#ff4f5e'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 1, 11, 0, TAU); ctx.moveTo(-8, -7); ctx.lineTo(8, 9); ctx.stroke();
      } else {
        ctx.fillStyle = col; ctx.fillRect(-5, 0, 10, 4);
        if (r.kind === 'cluster') { ctx.fillStyle = '#ffffff'; for (var d = 0; d < 3; d++) { ctx.beginPath(); ctx.arc(-2.5 + d * 2.5, -3.5, 1.2, 0, TAU); ctx.fill(); } ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; for (d = 0; d < 6; d++) { var an = d / 6 * TAU + S.vt * 3; ctx.beginPath(); ctx.moveTo(Math.cos(an) * 10, Math.sin(an) * 10); ctx.lineTo(Math.cos(an) * 13, Math.sin(an) * 13); ctx.stroke(); } }
        if (r.kind === 'gold') { ctx.fillStyle = '#FFD166'; ctx.fillRect(-5, -6, 10, 3); }
      }
      ctx.fillStyle = isDud ? '#555' : '#FFD166';
      ctx.fillRect(-3, 10, 6, 3);
      ctx.restore();
      /* fuse spark */
      glow(ctx, r.x, r.y + 13, 6, isDud ? '#aaaaaa' : '#ffffff', 0.9);
    }
  }

  function drawTop(g, ctx) {
    if (NODRAW || !S) return;
    var st = g.state();
    if (st === 'ready' || !S.sp) return;
    /* goal panel */
    ctx.fillStyle = 'rgba(8,10,18,0.74)'; TA.rrect(ctx, 8, 8, W - 16, 30 + S.sp.goals.length * 21, 10); ctx.fill();
    ctx.strokeStyle = hexA(S.sp.finale ? '#FFD166' : '#8B5CF6', 0.55); ctx.lineWidth = 1.2; TA.rrect(ctx, 8, 8, W - 16, 30 + S.sp.goals.length * 21, 10); ctx.stroke();
    var head = (S.show <= FINALE ? 'SHOW ' + S.show + '/' + FINALE + ' · ' : '') + S.sp.name.toUpperCase();
    TA.text(ctx, head, 20, 20, 11, S.sp.finale ? '#FFD166' : '#35D9F2', 'left', '800');
    for (var i = 0; i < S.sp.goals.length; i++) {
      var gl = S.sp.goals[i], need = goalNeed(gl), p = S.prog[i], done = p >= need, y = 40 + i * 21, fl = S.goalFlash[i] || 0;
      if (fl > 0) { ctx.fillStyle = hexA('#A3E635', fl * 0.25); TA.rrect(ctx, 12, y - 10, 252, 20, 6); ctx.fill(); }
      TA.text(ctx, (done ? '✓ ' : '') + goalText(gl), 20, y, 15, done ? '#A3E635' : '#ffffff', 'left', '800');
      /* pips or a count */
      if (need <= 6) {
        for (var k = 0; k < need; k++) {
          var px = 252 - (need - 1 - k) * 15;
          ctx.fillStyle = k < p ? (gl.k === 'color' ? COL[gl.c] : '#A3E635') : 'rgba(255,255,255,0.16)';
          ctx.beginPath(); ctx.arc(px, y, 5, 0, TAU); ctx.fill();
        }
      } else TA.text(ctx, p + '/' + need, 258, y, 14, done ? '#A3E635' : '#35D9F2', 'right', '800');
    }
    /* show time: once it runs out the crowd gets restless */
    if (S.phase === 'live' || S.phase === 'card') {
      var pf = C(S.patience / S.patienceMax, 0, 1), pw = W - 40, py = 30 + S.sp.goals.length * 21;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(20, py, pw, 3);
      ctx.fillStyle = pf > 0.25 ? 'rgba(53,217,242,0.75)' : (Math.sin(S.vt * 10) > 0 ? '#F472B6' : 'rgba(244,114,182,0.5)');
      ctx.fillRect(20, py, pw * pf, 3);
      if (pf <= 0) TA.text(ctx, 'RESTLESS', W - 22, py - 6, 9, '#F472B6', 'right', '800');
    }
    /* crowd meter */
    var cx = 274, cw = 108, cy = 15;
    TA.text(ctx, 'CROWD', cx, cy + 5, 10, '#9aa3c7', 'left', '800');
    var lv = S.crowd / 100, cc = lv > 0.6 ? '#A3E635' : lv > 0.3 ? '#FFD166' : '#F472B6';
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, cx, cy + 13, cw, 9, 4.5); ctx.fill();
    ctx.fillStyle = cc; TA.rrect(ctx, cx, cy + 13, Math.max(4, cw * lv), 9, 4.5); ctx.fill();
    if (lv < 0.3) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(S.vt * 10); ctx.strokeStyle = '#F472B6'; ctx.lineWidth = 1.5; TA.rrect(ctx, cx - 1, cy + 12, cw + 2, 11, 5); ctx.stroke(); ctx.globalAlpha = 1; }
    /* beat dot */
    if (S.beatActive) {
      var bx = cx + cw - 6, by = cy + 4;
      ctx.fillStyle = hexA('#FFD166', 0.3 + 0.7 * S.lamp); ctx.beginPath(); ctx.arc(bx, by, 4 + S.lamp * 2, 0, TAU); ctx.fill();
      TA.text(ctx, 'BEAT', bx - 9, by + 1, 9, hexA('#FFD166', 0.6 + 0.4 * S.lamp), 'right', '800');
    }
    /* banner */
    if (S.banner) {
      var b = S.banner, age = b.max - b.life, a = C(Math.min(age / 0.25, b.life / 0.4), 0, 1);
      var sc = age < 0.25 ? 0.7 + age / 0.25 * 0.3 : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 300); ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(8,10,18,0.55)'; TA.rrect(ctx, -170, -40, 340, 74, 14); ctx.fill();
      ctx.font = '900 ' + (b.t.length > 14 ? 26 : 34) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(b.t, 0, -12);
      ctx.fillStyle = b.c; ctx.fillText(b.t, 0, -12);
      TA.text(ctx, b.s, 0, 18, 15, '#e6e9ff', 'center', '700');
      if (S.phase === 'card' && S.sp.goals.length === 1) TA.text(ctx, goalText(S.sp.goals[0]), 0, 50, 16, '#FFD166', 'center', '800');
      ctx.restore();
    }
    /* new-thing callout */
    if (S.callout && TIPS[S.callout.k]) {
      var tip = TIPS[S.callout.k], ca = C(Math.min((S.callout.max - S.callout.life) / 0.3, S.callout.life / 0.4), 0, 1);
      var hgt = 40 + tip.s.length * 19, top = 392;
      ctx.save(); ctx.globalAlpha = ca;
      ctx.fillStyle = 'rgba(10,12,26,0.88)'; TA.rrect(ctx, 26, top, W - 52, hgt, 12); ctx.fill();
      ctx.strokeStyle = '#F472B6'; ctx.lineWidth = 1.6; TA.rrect(ctx, 26, top, W - 52, hgt, 12); ctx.stroke();
      TA.text(ctx, tip.t, W / 2, top + 20, 15, '#F472B6', 'center', '900');
      for (i = 0; i < tip.s.length; i++) TA.text(ctx, tip.s[i], W / 2, top + 42 + i * 19, 14, '#e6e9ff', 'center', '600');
      ctx.restore();
    }
  }

  TA.run({
    slug: 'spark-show', width: W, height: H, maxScale: 1.25,
    coachAt: 0.6,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Ten shows and a Grand Finale, then Encore shows that keep getting harder.' },
      { id: 'daily', label: "Today's run", hint: 'The same rockets for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 23,
    waitForInput: true,
    coach: 'Tap a rocket to burst it. Wait for its glow near the top for a peak bonus.',
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) { S.kb = false; tapAt(g, p.x, p.y); },
    key: function (g, k) {
      var lane = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyG: 4 }[k];
      if (lane != null) { S.kb = true; laneFire(g, lane); }
      else if (k === 'Space' || k === 'Enter') { S.kb = true; if (S.phase === 'card' && S.callout && S.phaseT > 0.6) S.callout.life = 0.3; else highestFire(g); }
    }
  });
  if (/[?&]debug\b/.test(location.search)) {
    window.__sparkShow = function () { return S; };
    window.__sparkShowNoDraw = function (v) { NODRAW = !!v; };
    window.__sparkShowGo = function (k) { S.rockets.length = 0; S.queue.length = 0; startShow(TA.current, k); };
    window.__sparkShowConst = { LANES: LANES, BEAT: BEAT, BEAT_WIN: BEAT_WIN, PEAK_H: PEAK_H, GRACE: GRACE, KIND: KIND, ROCKET_R: ROCKET_R, FINALE: FINALE };
  }
})();
