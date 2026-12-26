/* Wisp Herd — herd a flock of glowing wisps home before dawn.
   You are a small lantern spirit in a night meadow. Wisps run from your light
   and flock together (boids: separation, alignment, cohesion), so you herd
   them by getting behind them, never by grabbing them. Push enough of them
   into their home ring before the night ends.
   Eight nights, one new thing at a time: a bigger flock, the flare, standing
   stones, night wind gusts, shadows that eat wisps, wisps of two colours that
   only go home to their own ring, and a final Long Night. Clear it and dawn
   breaks; Deep Nights go on after that for score.
   Choices: the flare pulls every wisp to you at once but costs points, draws
   the shadows in after a moment and loses the No-flare bonus; once the quota
   is home you can call the dawn and bank, or keep herding for the Every-wisp
   bonus and a lantern back.
   Fair by construction: rings, stones and flocks keep wide gaps, shadows are
   slower than you and back off from your light, rings keep homed wisps safe,
   quotas leave room for losses. The tests check it with bots that play
   through real input events. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TOP = 58;
  var LIGHT_R = 118, SH_FEAR = 104, SP_R = 12, WR = 6.5, RING_R = 50;
  var SP_SPEED = 255, MOUSE_SPEED = 340, DRAG_K = 1.35;
  var COMBO_WIN = 2.2, MAX_MULT = 5, FLARE_T = 1.3, MAX_FLARES = 2, MAX_LIVES = 3;
  var WCOL = ['#35D9F2', '#F472B6', '#A3E635'], WNAME = ['blue', 'pink', 'green'];
  var GOLD = '#FFD166', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', INK = '#e8ecff', DIM = '#9aa3c7';
  var FLARE_BTN = { x: W - 50, y: H - 50, r: 36 };
  var DAWN_BTN = { x: 14, y: H - 72, w: 134, h: 44 };
  var DEBUG = /[?&]debug\b/.test(location.search);

  /* ---------- the nights ---------- */
  var STAGES = [
    { name: 'First Light', wisps: 6, quota: 5, time: 45, tip: 'herd' },
    { name: 'A Bigger Flock', wisps: 10, quota: 8, time: 50, flare: true, tip: 'flare' },
    { name: 'Standing Stones', wisps: 10, quota: 8, time: 55, flare: true, stones: 3, tip: 'stones' },
    { name: 'Night Wind', wisps: 12, quota: 9, time: 60, flare: true, stones: 2, gusts: true, tip: 'gusts' },
    { name: 'Something Hungry', wisps: 12, quota: 8, time: 60, flare: true, stones: 2, shadows: 1, tip: 'shadows' },
    { name: 'Two Colours', wisps: 12, quota: 9, time: 65, flare: true, stones: 1, colours: 2, tip: 'colours' },
    { name: 'Crowded Dark', wisps: 14, quota: 10, time: 70, flare: true, stones: 2, gusts: true, shadows: 2, colours: 2 },
    { name: 'The Long Night', wisps: 18, quota: 13, time: 90, flare: true, stones: 3, gusts: true, shadows: 3, colours: 2, tip: 'final', final: true }
  ];
  var FINAL = STAGES.length;
  function stageDef(n) {
    var d = baseDef(n), ease = S && S.ease && S.ease[n] || 0;
    d.eased = 0;
    if (ease) { var q = Math.max(Math.ceil(d.wisps * 0.55), d.quota - ease); d.eased = d.quota - q; d.quota = q; }
    return d;
  }
  function baseDef(n) {
    var d = {}, k, src;
    if (n <= FINAL) { src = STAGES[n - 1]; for (k in src) d[k] = src[k]; d.n = n; d.shSpd = 1; return d; }
    var deep = n - FINAL, w = Math.min(24, 16 + 2 * deep);
    return { n: n, name: 'Deep Night ' + deep, wisps: w, quota: Math.ceil(w * 0.75), time: Math.max(55, 78 - 4 * deep), flare: true, stones: 3, gusts: true,
      shadows: Math.min(6, 2 + deep), colours: deep >= 2 ? 3 : 2, deep: deep, shSpd: Math.min(1.4, 1.04 + deep * 0.06), tip: deep === 2 ? 'green' : null };
  }
  var TIPS = {
    herd: { t: 'HERD THE WISPS', s: 'They run from your light. Get behind them and push them into the ring.' },
    flare: { t: 'NEW: FLARE', s: 'Every wisp rushes to you for a moment. It costs points and the shadows come to look.' },
    stones: { t: 'NEW: STANDING STONES', s: 'Wisps can\'t pass through stones. Steer the flock around them.' },
    gusts: { t: 'NEW: NIGHT WIND', s: 'Arrows warn of a gust that blows the flock. Stay on the side it blows towards.' },
    shadows: { t: 'NEW: SHADOW', s: 'It eats wisps. Your light drives it back. Wisps in a ring are safe.' },
    colours: { t: 'NEW: TWO COLOURS', s: 'Each wisp only goes home to the ring of its own colour.' },
    final: { t: 'FINAL NIGHT', s: 'The longest night. Bring 13 home and the dawn is yours.' },
    green: { t: 'NEW: GREEN WISPS', s: 'A third colour and a third ring. Split the flock three ways.' }
  };

  var S = null, clock = 0;
  var coarse = false;
  try { coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) {}
  function touchUI() { return S && S.input ? S.input === 'touch' : coarse; }

  /* ---------- glow sprites, cached per colour ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.28, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- meadow background: a still base plus moving mist and dew ---------- */
  var bgCache = null, dew = null, mist = null;
  function background() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), r = TA.rng(4242);
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0f22'); gr.addColorStop(0.5, '#080A12'); gr.addColorStop(1, '#0a1220');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, rr, col) { var g2 = x.createRadialGradient(cx, cy, 6, cx, cy, rr); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(90, 180, 260, 'rgba(139,92,246,0.13)');
    blob(330, 470, 280, 'rgba(77,141,255,0.12)');
    blob(200, 640, 260, 'rgba(53,217,242,0.07)');
    /* grass tufts */
    for (var i = 0; i < 420; i++) {
      var gx = r() * W, gy = TOP + r() * (H - TOP), h = 3 + r() * 6;
      x.strokeStyle = r() < 0.5 ? 'rgba(90,120,190,0.10)' : 'rgba(80,150,140,0.09)';
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx + (r() - 0.5) * 4, gy - h * 0.6, gx + (r() - 0.5) * 5, gy - h); x.stroke();
    }
    /* small night flowers */
    for (i = 0; i < 46; i++) {
      var fx = r() * W, fy = TOP + 10 + r() * (H - TOP - 10), col = ['rgba(139,92,246,0.35)', 'rgba(77,141,255,0.3)', 'rgba(244,114,182,0.25)'][i % 3];
      x.fillStyle = col;
      for (var p = 0; p < 5; p++) { var a = p / 5 * 6.283; x.beginPath(); x.arc(fx + Math.cos(a) * 2, fy + Math.sin(a) * 2, 1.4, 0, 6.283); x.fill(); }
      x.fillStyle = 'rgba(255,209,102,0.35)'; x.beginPath(); x.arc(fx, fy, 1, 0, 6.283); x.fill();
    }
    bgCache = c;
    dew = []; for (i = 0; i < 34; i++) dew.push({ x: r() * W, y: TOP + r() * (H - TOP), p: r() * 6.28, s: 0.6 + r() * 1.4 });
    mist = []; for (i = 0; i < 5; i++) mist.push({ x: r() * W, y: TOP + 40 + r() * (H - TOP - 80), r: 110 + r() * 90, v: 4 + r() * 6, c: i % 2 ? 'rgba(139,92,246,1)' : 'rgba(77,141,255,1)' });
    return c;
  }

  /* ---------- run and stage setup ---------- */
  function newRun(g) {
    var keepInput = S ? S.input : null;
    S = {
      stage: 1, lives: MAX_LIVES, flares: 0, totalHome: 0, totalLost: 0, bestMult: 1, seen: {}, given: {}, ease: {},
      input: keepInput, mouse: null, drag: false, cleared: 0, dawnSeen: false, music: 0, musicStep: 0,
      sp: { x: W / 2, y: H - 90, vx: 0, vy: 0, lx: 0, ly: 0, px: W / 2, py: H - 90 }
    };
    buildStage(g, false);
    g.stat('lvl', 1); g.stat('lives', MAX_LIVES);
  }

  /* place a thing: slack(x, y) is the smallest gap to spare (>= 0 means every
     rule holds); take the first spot that keeps them all, else the roomiest one */
  function pick(r, m, slack) {
    var best = null, bs = -1e9;
    for (var i = 0; i < 500; i++) {
      var x = m + r() * (W - 2 * m), y = TOP + m + r() * (H - TOP - 2 * m), v = slack(x, y);
      if (v >= 0) return { x: x, y: y };
      if (v > bs) { bs = v; best = { x: x, y: y }; }
    }
    return best;
  }
  function btnGap(x, y) {
    return Math.min(Math.hypot(x - FLARE_BTN.x, y - FLARE_BTN.y) - FLARE_BTN.r, Math.hypot(x - (DAWN_BTN.x + DAWN_BTN.w / 2), y - (DAWN_BTN.y + DAWN_BTN.h / 2)) - 60);
  }
  function nearButtons(x, y, pad) {
    return Math.hypot(x - FLARE_BTN.x, y - FLARE_BTN.y) < FLARE_BTN.r + pad || Math.hypot(x - (DAWN_BTN.x + DAWN_BTN.w / 2), y - (DAWN_BTN.y + DAWN_BTN.h / 2)) < 60 + pad;
  }

  function buildStage(g, retry) {
    var def = S.def = stageDef(S.stage), r = g.rng, i, cols = def.colours || 1;
    S.rings = []; S.stones = []; S.wisps = []; S.shadows = []; S.gust = null;
    S.nightT = 0; S.homed = 0; S.lost = 0; S.chain = 0; S.chainT = 0; S.flareT = 0; S.usedFlare = false;
    S.phase = 'card'; S.phaseT = 0; S.result = null; S.scareSnd = 0; S.lowTick = -1;
    S.tip = def.tip && !S.seen[def.tip] ? def.tip : null; S.tipT = 0; S.tipSlot = null;
    if (def.flare && !S.given[S.stage]) { S.given[S.stage] = true; S.flares = Math.min(MAX_FLARES, S.flares + 1); }
    S.gustNext = def.gusts ? 7 + r() * 4 : Infinity;
    S.shadowNext = def.shadows ? 5 : Infinity; S.spawned = 0;
    var centers = [];
    if (S.stage === 1) {
      S.rings.push({ x: 200, y: 200, c: 0, count: 0, pulse: 0 });
      centers.push({ x: 200, y: 410 });
    } else {
      for (i = 0; i < cols; i++) {
        var rp = pick(r, 78, function (x, y) {
          var v = btnGap(x, y) - 70;
          for (var j = 0; j < S.rings.length; j++) v = Math.min(v, Math.hypot(x - S.rings[j].x, y - S.rings[j].y) - (cols > 2 ? 175 : 200));
          return v;
        });
        S.rings.push({ x: rp.x, y: rp.y, c: i, count: 0, pulse: 0 });
      }
      for (i = 0; i < (def.stones || 0); i++) {
        var sr = 22 + r() * 10;
        var spt = pick(r, sr + 56, function (x, y) {
          var v = btnGap(x, y) - sr - 40;
          for (var j = 0; j < S.rings.length; j++) v = Math.min(v, Math.hypot(x - S.rings[j].x, y - S.rings[j].y) - (RING_R + sr + 56));
          for (j = 0; j < S.stones.length; j++) v = Math.min(v, Math.hypot(x - S.stones[j].x, y - S.stones[j].y) - (sr + S.stones[j].r + 70));
          return v;
        });
        S.stones.push({ x: spt.x, y: spt.y, r: sr, seed: r() * 10 });
      }
      var nc = def.wisps >= 14 || cols > 1 ? 2 : 1; /* one flock until the colours arrive */
      for (i = 0; i < nc; i++) {
        centers.push(pick(r, 72, function (x, y) {
          var v = 1e9;
          for (var j = 0; j < S.rings.length; j++) v = Math.min(v, (Math.hypot(x - S.rings[j].x, y - S.rings[j].y) - (cols > 2 ? 165 : 190)) * 0.6);
          for (j = 0; j < S.stones.length; j++) v = Math.min(v, Math.hypot(x - S.stones[j].x, y - S.stones[j].y) - (S.stones[j].r + 62));
          for (j = 0; j < centers.length; j++) v = Math.min(v, Math.hypot(x - centers[j].x, y - centers[j].y) - 120);
          return v;
        }));
      }
    }
    for (i = 0; i < def.wisps; i++) {
      var ce = centers[i % centers.length], a = r() * 6.283, d = Math.sqrt(r()) * 42;
      var w = { x: ce.x + Math.cos(a) * d, y: ce.y + Math.sin(a) * d, vx: 0, vy: 0, c: Math.floor(i / centers.length) % cols,
        home: null, alive: true, wa: r() * 6.283, ph: r() * 6.283, tail: [], tailT: 0, scare: 0 };
      w.x = C(w.x, 20, W - 20); w.y = C(w.y, TOP + 20, H - 20);
      pushOutStones(w, WR + 2);
      S.wisps.push(w);
    }
    /* the spirit starts on the far side of the flock from the first ring */
    var cx = 0, cy = 0;
    S.wisps.forEach(function (w2) { cx += w2.x; cy += w2.y; });
    cx /= S.wisps.length; cy /= S.wisps.length;
    var rg = S.rings[0], dx = cx - rg.x, dy = cy - rg.y, dl = Math.hypot(dx, dy) || 1;
    S.sp.x = C(cx + dx / dl * 130, 24, W - 24); S.sp.y = C(cy + dy / dl * 130, TOP + 24, H - 24);
    if (S.stage === 1) { S.sp.x = 200; S.sp.y = 560; }
    pushOutStones(S.sp, SP_R + 4);
    S.sp.vx = S.sp.vy = 0; S.sp.px = S.sp.x; S.sp.py = S.sp.y;
    S.mouseSnap = true;
    g.stat('lvl', S.stage);
  }

  function pushOutStones(o, pad) {
    for (var i = 0; i < S.stones.length; i++) {
      var s = S.stones[i], dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy), m = s.r + pad;
      if (d < m) {
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        o.x = s.x + dx / d * m; o.y = s.y + dy / d * m;
        var vn = (o.vx * dx + o.vy * dy) / d;
        if (vn < 0) { o.vx -= vn * dx / d * 1.4; o.vy -= vn * dy / d * 1.4; }
      }
    }
  }

  function remaining() { var n = 0; for (var i = 0; i < S.wisps.length; i++) if (S.wisps[i].alive && !S.wisps[i].home) n++; return n; }

  /* ---------- sound ---------- */
  function sHome(n) {
    var f = TA.note(Math.min(12, 2 + n * 2), 392);
    TA.tone({ f: f, d: 0.16, type: 'triangle', v: 0.18 });
    TA.tone({ f: f * 2, d: 0.22, type: 'sine', v: 0.08, at: 0.05 });
  }
  function sFlutter() { TA.tone({ f: 1500 + Math.random() * 500, f2: 900, d: 0.06, type: 'sine', v: 0.035 }); }
  function sGrowl() { TA.tone({ f: 70, f2: 50, d: 0.5, type: 'sawtooth', v: 0.12 }); TA.tone({ noise: true, f: 300, f2: 120, d: 0.4, v: 0.08 }); }
  function sHiss() { TA.tone({ noise: true, f: 2400, f2: 700, d: 0.18, v: 0.07, hp: true }); }
  function sEat() { TA.tone({ f: 220, f2: 55, d: 0.32, type: 'sawtooth', v: 0.2 }); TA.tone({ noise: true, f: 900, f2: 90, d: 0.25, v: 0.15 }); }
  function sGust() { TA.tone({ noise: true, f: 300, f2: 1600, d: 0.9, v: 0.12 }); }
  function sFlare() { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.3, type: 'triangle', v: 0.14, at: i * 0.04 }); }); TA.tone({ noise: true, f: 800, f2: 5000, d: 0.35, v: 0.12, hp: true }); }
  function sDawn() { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.5, type: 'triangle', v: 0.15, at: i * 0.11 }); TA.tone({ f: TA.note(s, 196), d: 0.7, type: 'sine', v: 0.08, at: i * 0.11 }); }); }
  var TUNE = [0, 2, 4, 2, 5, 4, 2, 0, 3, 4, 5, 7, 5, 4, 2, 1];
  function music(dt) {
    S.music -= dt;
    if (S.music > 0) return;
    S.music = 0.95;
    var s = TUNE[S.musicStep++ % TUNE.length];
    TA.tone({ f: TA.note(s, 196), d: 1.3, type: 'sine', v: 0.035 });
    if (S.musicStep % 4 === 1) TA.tone({ f: TA.note(s, 98), d: 2.2, type: 'triangle', v: 0.03 });
  }

  /* ---------- actions ---------- */
  function flare(g) {
    if (S.phase !== 'night' || !S.def.flare) return;
    if (S.flareT > 0) return;
    if (S.flares <= 0) { g.sfx('miss'); g.fx.text(S.sp.x, S.sp.y - 26, 'No flares left', DIM, 13); return; }
    S.flares--; S.flareT = FLARE_T; S.usedFlare = true; S.flareX = S.sp.x; S.flareY = S.sp.y;
    var cost = 15 * S.stage;
    g.addScore(-cost);
    g.fx.text(C(S.sp.x, 30, W - 30), C(S.sp.y - 30, TOP + 14, H - 14), '-' + cost, '#ff8fb8', 16);
    S.shadows.forEach(function (sh) { if (sh.state === 'on') { sh.scaredT = 1.0; sh.luredT = 3.6; sh.lx = S.flareX; sh.ly = S.flareY; } });
    g.fx.burst(S.sp.x, S.sp.y, GOLD, 40, 360, 3.4, 0.8);
    g.fx.ring(S.sp.x, S.sp.y, GOLD, 230, 0.6);
    g.fx.ring(S.sp.x, S.sp.y, '#fff', 120, 0.4);
    g.fx.flash(GOLD, 0.22); g.fx.shake(4, 0.25);
    sFlare(); g.buzz(30);
  }

  function homeWisp(g, w, ring) {
    w.home = ring; w.hx = w.x; w.hy = w.y; w.ht = 0;
    w.slotA = Math.random() * 6.283; w.slotR = 10 + Math.random() * (RING_R - 24); w.spin = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.5);
    ring.count++; ring.pulse = 1;
    S.homed++; S.totalHome++;
    S.chain = S.chainT > 0 ? S.chain + 1 : 1; S.chainT = COMBO_WIN;
    var mult = Math.min(MAX_MULT, S.chain);
    if (mult > S.bestMult) S.bestMult = mult;
    var pts = 10 * mult;
    g.addScore(pts);
    g.fx.text(C(w.x, 40, W - 40), C(w.y - 16, TOP + 14, H - 14), mult > 1 ? '+' + pts + ' x' + mult : '+' + pts, mult > 1 ? GOLD : WCOL[w.c], mult > 1 ? 17 : 15);
    g.fx.burst(w.x, w.y, WCOL[w.c], 14, 170, 2.6, 0.5);
    g.fx.ring(ring.x, ring.y, WCOL[ring.c], RING_R + 16, 0.45);
    sHome(S.chain - 1);
    if (S.homed === S.def.quota) {
      g.fx.text(W / 2, TOP + 40, 'Quota home!', GOLD, 20);
      g.sfx('power');
    }
  }

  function eatWisp(g, w, sh) {
    w.alive = false; S.lost++; S.totalLost++;
    sh.satedT = 3.0; sh.chomp = 0.4;
    g.fx.burst(w.x, w.y, WCOL[w.c], 18, 200, 2.4, 0.6);
    g.fx.burst(w.x, w.y, '#2a1546', 10, 120, 4, 0.6);
    g.fx.text(C(w.x, 36, W - 36), C(w.y - 14, TOP + 14, H - 14), 'Eaten!', '#ff8fb8', 15);
    g.fx.shake(3, 0.2);
    sEat(); g.buzz(25);
  }

  function startNight(g) {
    S.phase = 'night'; S.phaseT = 0;
    if (S.tip) { S.seen[S.tip] = true; S.tipT = 0; }
    g.sfx('whoosh');
  }

  function clearStage(g, how) {
    var def = S.def, left = Math.max(0, def.time - S.nightT), rem = remaining();
    var all = S.homed === def.wisps;
    var res = { how: how, home: S.homed, of: def.wisps, lost: S.lost,
      timeB: Math.round(left * (rem === 0 ? 4 : 2)), allB: all ? 20 * def.wisps : 0, pureB: def.flare && !S.usedFlare ? 15 * S.stage : 0,
      life: all && S.lives < MAX_LIVES };
    res.total = res.timeB + res.allB + res.pureB;
    g.addScore(res.total);
    if (res.life) { S.lives++; g.stat('lives', S.lives); }
    S.cleared++;
    S.result = res;
    S.phase = 'clear'; S.phaseT = 0;
    if (def.final) { g.addScore(1000); res.dawn = true; S.dawnSeen = true; }
    S.rings.forEach(function (rg) { g.fx.burst(rg.x, rg.y, WCOL[rg.c], 26, 260, 3, 0.8); g.fx.ring(rg.x, rg.y, '#fff', RING_R + 40, 0.6); });
    if (res.dawn) { g.fx.flash(GOLD, 0.45); g.fx.shake(6, 0.4); sDawn(); g.buzz(60); }
    else { g.sfx('win'); g.fx.flash('#fff', 0.12); }
    S.drag = false;
  }

  function failStage(g, why) {
    S.lives--; g.stat('lives', S.lives);
    S.ease[S.stage] = (S.ease[S.stage] || 0) + 1;
    S.result = { why: why, home: S.homed, of: S.def.wisps, quota: S.def.quota, easier: stageDef(S.stage).quota < S.def.quota };
    g.fx.shake(6, 0.35); g.fx.flash('#F472B6', 0.18);
    g.sfx('hurt'); g.buzz(80);
    S.drag = false;
    if (S.lives <= 0) {
      S.phase = 'dead'; S.phaseT = 0;
      var msg = 'You reached stage ' + S.stage + (S.stage > FINAL ? '' : ' of ' + FINAL) + ' and brought ' + S.totalHome + ' wisps home.';
      if (S.dawnSeen) msg = 'You saw the dawn and reached ' + S.def.name + '. ' + S.totalHome + ' wisps home.';
      else if (g.best > 0 && g.score > 0 && g.score <= g.best) {
        var gap = g.best - g.score;
        msg += gap <= Math.max(1, g.best * 0.15) ? ' Only ' + gap + ' short of your best.' : ' Your best is ' + g.best + '.';
      }
      g.over({ title: 'The night won', message: msg, delay: 1100,
        stats: [['Stage', S.stage], ['Wisps home', S.totalHome], ['Best chain', 'x' + S.bestMult], ['Nights cleared', S.cleared]] });
      return;
    }
    S.phase = 'fail'; S.phaseT = 0;
  }

  function advance(g) {
    if (S.phase === 'card' && S.phaseT > 0.45) { startNight(g); return true; }
    if (S.phase === 'clear' && S.phaseT > 0.9) { S.stage++; buildStage(g, false); g.sfx('select'); return true; }
    if (S.phase === 'fail' && S.phaseT > 0.9) { buildStage(g, true); g.sfx('select'); return true; }
    return false;
  }

  function canCallDawn() { return S.phase === 'night' && S.homed >= S.def.quota && remaining() > 0; }
  function callDawn(g) { if (!canCallDawn()) return; g.sfx('select'); clearStage(g, 'called'); }

  /* ---------- simulation ---------- */
  function moveSpirit(g, dt) {
    var sp = S.sp, k = g.keys, ax = 0, ay = 0;
    if (k.ArrowLeft || k.KeyA) ax -= 1; if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1; if (k.ArrowDown || k.KeyS) ay += 1;
    if (ax || ay) {
      S.input = 'keys';
      var l = Math.hypot(ax, ay);
      sp.x += ax / l * SP_SPEED * dt; sp.y += ay / l * SP_SPEED * dt;
    } else if (S.input === 'mouse' && S.mouse) {
      var dx = S.mouse.x - sp.x, dy = S.mouse.y - sp.y, d = Math.hypot(dx, dy);
      if (d > 0.5) { var s = Math.min(d, Math.min(MOUSE_SPEED, d * 10) * dt); sp.x += dx / d * s; sp.y += dy / d * s; }
    }
    sp.x = C(sp.x, SP_R, W - SP_R); sp.y = C(sp.y, TOP + SP_R, H - SP_R);
    var vx = (sp.x - sp.px) / Math.max(dt, 1e-4), vy = (sp.y - sp.py) / Math.max(dt, 1e-4);
    sp.vx = vx; sp.vy = vy;
    var e = 1 - Math.exp(-8 * dt);
    sp.lx += (C(vx, -400, 400) - sp.lx) * e; sp.ly += (C(vy, -400, 400) - sp.ly) * e;
    sp.px = sp.x; sp.py = sp.y;
  }

  function updateWisps(g, dt) {
    var ws = S.wisps, n = ws.length, sp = S.sp, i, j, w, o;
    var gx = 0, gy = 0;
    if (S.gust && S.gust.phase === 'on') {
      var gs = Math.sin(Math.PI * C(S.gust.t / S.gust.dur, 0, 1)) * 150;
      gx = Math.cos(S.gust.a) * gs; gy = Math.sin(S.gust.a) * gs;
    }
    var newly = 0;
    for (i = 0; i < n; i++) {
      w = ws[i];
      if (!w.alive || w.home) continue;
      var ax = 0, ay = 0, cx = 0, cy = 0, avx = 0, avy = 0, cnt = 0, sx = 0, sy = 0;
      for (j = 0; j < n; j++) {
        if (j === i) continue;
        o = ws[j];
        if (!o.alive || o.home) continue;
        var dx = o.x - w.x, dy = o.y - w.y, d2 = dx * dx + dy * dy;
        if (d2 < 4900) {
          if (o.c === w.c) { cx += o.x; cy += o.y; avx += o.vx; avy += o.vy; cnt++; }
          if (d2 < 484 && d2 > 0.01) { var dd = Math.sqrt(d2), push = (22 - dd); sx -= dx / dd * push; sy -= dy / dd * push; }
        }
      }
      if (cnt) {
        ax += (cx / cnt - w.x) * 0.9; ay += (cy / cnt - w.y) * 0.9;
        ax += (avx / cnt - w.vx) * 0.8; ay += (avy / cnt - w.vy) * 0.8;
      }
      ax += sx * 9; ay += sy * 9;
      /* the light */
      var ex = w.x - sp.x, ey = w.y - sp.y, ed = Math.hypot(ex, ey) || 0.01, sc = 0;
      if (S.flareT > 0) {
        var pull = ed > 24 ? 700 : 0;
        ax -= ex / ed * pull; ay -= ey / ed * pull;
      } else if (ed < LIGHT_R) {
        sc = 1 - ed / LIGHT_R;
        var f = 560 * sc + 380 * sc * sc;
        ax += ex / ed * f; ay += ey / ed * f;
      }
      if (sc > 0.25 && w.scare <= 0.25) newly++;
      w.scare = Math.max(sc, w.scare - dt * 2);
      /* shadows */
      for (j = 0; j < S.shadows.length; j++) {
        var sh = S.shadows[j];
        if (sh.state !== 'on') continue;
        var hx = w.x - sh.x, hy = w.y - sh.y, hd = Math.hypot(hx, hy) || 0.01;
        if (hd < 92) { var hk = 1 - hd / 92; ax += hx / hd * 480 * hk; ay += hy / hd * 480 * hk; w.scare = Math.max(w.scare, hk); }
      }
      /* rings */
      for (j = 0; j < S.rings.length; j++) {
        var rg = S.rings[j], rx = w.x - rg.x, ry = w.y - rg.y, rd = Math.hypot(rx, ry) || 0.01;
        if (rg.c === w.c) {
          if (rd < RING_R + 42) { var lk = 1 - Math.max(0, rd - RING_R) / 42; ax -= rx / rd * 170 * lk; ay -= ry / rd * 170 * lk; }
        } else if (rd < RING_R + 22) {
          var rk = 1 - Math.max(0, rd - RING_R) / 22; ax += rx / rd * 700 * rk; ay += ry / rd * 700 * rk;
        }
      }
      /* stones */
      for (j = 0; j < S.stones.length; j++) {
        var st = S.stones[j], tx = w.x - st.x, ty = w.y - st.y, td = Math.hypot(tx, ty) || 0.01, tm = st.r + 22;
        if (td < tm) { var tk = 1 - (td - st.r) / 22; ax += tx / td * 420 * tk; ay += ty / td * 420 * tk; }
      }
      /* walls */
      var M = 26;
      if (w.x < M) ax += (M - w.x) * 22; if (w.x > W - M) ax -= (w.x - (W - M)) * 22;
      if (w.y < TOP + M) ay += (TOP + M - w.y) * 22; if (w.y > H - M) ay -= (w.y - (H - M)) * 22;
      /* wander */
      w.wa += (Math.random() - 0.5) * 5 * dt;
      ax += Math.cos(w.wa) * 16; ay += Math.sin(w.wa) * 16;
      ax += gx; ay += gy;
      w.vx += ax * dt; w.vy += ay * dt;
      var damp = Math.exp(-1.6 * dt);
      w.vx *= damp; w.vy *= damp;
      var vmax = S.flareT > 0 ? 210 : 140, v = Math.hypot(w.vx, w.vy);
      if (v > vmax) { w.vx *= vmax / v; w.vy *= vmax / v; }
      w.x += w.vx * dt; w.y += w.vy * dt;
      /* hard limits */
      if (w.x < WR) { w.x = WR; w.vx = Math.abs(w.vx) * 0.4; } if (w.x > W - WR) { w.x = W - WR; w.vx = -Math.abs(w.vx) * 0.4; }
      if (w.y < TOP + WR) { w.y = TOP + WR; w.vy = Math.abs(w.vy) * 0.4; } if (w.y > H - WR) { w.y = H - WR; w.vy = -Math.abs(w.vy) * 0.4; }
      pushOutStones(w, WR);
      for (j = 0; j < S.rings.length; j++) {
        rg = S.rings[j]; rx = w.x - rg.x; ry = w.y - rg.y; rd = Math.hypot(rx, ry) || 0.01;
        if (rg.c !== w.c && rd < RING_R + WR) {
          w.x = rg.x + rx / rd * (RING_R + WR); w.y = rg.y + ry / rd * (RING_R + WR);
          var vn = (w.vx * rx + w.vy * ry) / rd; if (vn < 0) { w.vx -= vn * rx / rd * 1.5; w.vy -= vn * ry / rd * 1.5; }
        } else if (rg.c === w.c && rd < RING_R - 8) homeWisp(g, w, rg);
      }
      w.tailT -= dt;
      if (w.tailT <= 0) { w.tailT = 0.035; w.tail.unshift(w.x, w.y); if (w.tail.length > 14) w.tail.length = 14; }
    }
    if (newly && S.scareSnd <= 0) { sFlutter(); S.scareSnd = 0.14; }
  }

  function spawnShadow(g) {
    var r = g.rng, best = null, bs = -1;
    for (var i = 0; i < 10; i++) {
      var side = Math.floor(r() * 4), x, y;
      if (side === 0) { x = 18; y = TOP + 30 + r() * (H - TOP - 60); }
      else if (side === 1) { x = W - 18; y = TOP + 30 + r() * (H - TOP - 60); }
      else if (side === 2) { x = 30 + r() * (W - 60); y = TOP + 18; }
      else { x = 30 + r() * (W - 60); y = H - 18; }
      if (nearButtons(x, y, 30)) continue;
      var m = Math.hypot(x - S.sp.x, y - S.sp.y) * 0.5;
      S.wisps.forEach(function (w) { if (w.alive && !w.home) m = Math.min(m, Math.hypot(x - w.x, y - w.y)); });
      if (m > bs) { bs = m; best = { x: x, y: y }; }
    }
    if (!best) best = { x: 18, y: TOP + 40 };
    S.shadows.push({ x: best.x, y: best.y, vx: 0, vy: 0, state: 'warn', t: 1.7, scaredT: 0, satedT: 0, luredT: 0, chomp: 0, ph: r() * 6.28, fear: 0, hissT: 0, look: 0 });
    S.spawned++;
    sGrowl();
  }

  function updateShadows(g, dt) {
    var sp = S.sp, base = 66 * S.def.shSpd;
    for (var i = 0; i < S.shadows.length; i++) {
      var sh = S.shadows[i];
      sh.ph += dt * 3;
      if (sh.state === 'warn') { sh.t -= dt; if (sh.t <= 0) { sh.state = 'on'; g.fx.burst(sh.x, sh.y, VIOLET, 16, 140, 3, 0.6); } continue; }
      sh.scaredT -= dt; sh.satedT -= dt; sh.luredT -= dt; sh.chomp -= dt; sh.hissT -= dt;
      var dx = sh.x - sp.x, dy = sh.y - sp.y, d = Math.hypot(dx, dy) || 0.01, tvx = 0, tvy = 0, target = null;
      var fearR = S.flareT > 0 ? 9999 : SH_FEAR;
      sh.fear = Math.max(0, sh.fear - dt * 2);
      if (sh.scaredT > 0 || d < fearR) {
        var k = sh.scaredT > 0 ? 1 : 1 - d / fearR;
        var s = 70 + 110 * k;
        tvx = dx / d * s; tvy = dy / d * s;
        sh.fear = Math.max(sh.fear, Math.min(1, k + 0.3));
        if (d < fearR * 0.8 && sh.hissT <= 0) { sHiss(); sh.hissT = 1.2; }
      } else if (sh.luredT > 0) {
        var lx = sh.lx - sh.x, ly = sh.ly - sh.y, ld = Math.hypot(lx, ly) || 0.01;
        if (ld > 10) { tvx = lx / ld * 100; tvy = ly / ld * 100; }
      } else if (sh.satedT > 0) {
        tvx = Math.cos(sh.ph * 0.3) * 22; tvy = Math.sin(sh.ph * 0.37) * 22;
      } else {
        var bd = 1e9;
        for (var j = 0; j < S.wisps.length; j++) {
          var w = S.wisps[j];
          if (!w.alive || w.home) continue;
          var wd = Math.hypot(w.x - sh.x, w.y - sh.y);
          if (wd < bd) { bd = wd; target = w; }
        }
        if (target) {
          var spd = bd < 60 ? base * 1.55 : base;
          tvx = (target.x - sh.x) / bd * spd; tvy = (target.y - sh.y) / bd * spd;
        } else { tvx = Math.cos(sh.ph * 0.3) * 30; tvy = Math.sin(sh.ph * 0.37) * 30; }
      }
      var e = Math.min(1, 3.2 * dt);
      sh.vx += (tvx - sh.vx) * e; sh.vy += (tvy - sh.vy) * e;
      if (S.gust && S.gust.phase === 'on') { var gs = Math.sin(Math.PI * C(S.gust.t / S.gust.dur, 0, 1)) * 40; sh.vx += Math.cos(S.gust.a) * gs * dt; sh.vy += Math.sin(S.gust.a) * gs * dt; }
      sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      if (Math.abs(sh.vx) > 4) sh.look = sh.vx > 0 ? 1 : -1;
      sh.x = C(sh.x, 16, W - 16); sh.y = C(sh.y, TOP + 16, H - 16);
      /* rings keep shadows out */
      for (j = 0; j < S.rings.length; j++) {
        var rg = S.rings[j], rx = sh.x - rg.x, ry = sh.y - rg.y, rd = Math.hypot(rx, ry) || 0.01, m = RING_R + 20;
        if (rd < m) { sh.x = rg.x + rx / rd * m; sh.y = rg.y + ry / rd * m; }
      }
      pushOutStones(sh, 16);
      /* eat */
      if (sh.satedT <= 0 && sh.scaredT <= 0 && d >= SH_FEAR * 0.6) {
        for (j = 0; j < S.wisps.length; j++) {
          w = S.wisps[j];
          if (w.alive && !w.home && Math.hypot(w.x - sh.x, w.y - sh.y) < 15) { eatWisp(g, w, sh); break; }
        }
      }
    }
  }

  function updateGust(g, dt) {
    var r = g.rng;
    if (!S.gust && S.nightT >= S.gustNext) {
      S.gust = { a: r() * 6.283, phase: 'warn', t: 0, dur: 1.8 };
      S.gustNext = Infinity;
      g.sfx('tick');
      if (!S.seen.gustWarn) S.seen.gustWarn = true;
    }
    if (!S.gust) return;
    S.gust.t += dt;
    if (S.gust.phase === 'warn' && S.gust.t >= 1.6) { S.gust.phase = 'on'; S.gust.t = 0; sGust(); g.fx.shake(2, 0.3); }
    else if (S.gust.phase === 'on' && S.gust.t >= S.gust.dur) { S.gust = null; S.gustNext = S.nightT + 11 + r() * 5; }
  }

  function update(g, dt) {
    clock += dt; S.phaseT += dt;
    moveSpirit(g, dt);
    S.rings.forEach(function (rg) { rg.pulse = Math.max(0, rg.pulse - dt * 2); });
    if (S.phase === 'card') {
      if (S.phaseT > (S.tip ? 3.6 : 2.6)) startNight(g);
      return;
    }
    if (S.phase === 'clear' || S.phase === 'fail') {
      if (S.phaseT > (S.result && S.result.dawn ? 6 : 3.4)) advance(g);
      return;
    }
    if (S.phase !== 'night') return;
    S.nightT += dt; S.tipT += dt;
    S.scareSnd -= dt;
    if (S.chainT > 0) { S.chainT -= dt; if (S.chainT <= 0) S.chain = 0; }
    if (S.flareT > 0) S.flareT -= dt;
    music(dt);
    if (S.def.shadows && S.spawned < S.def.shadows && S.nightT >= S.shadowNext) { spawnShadow(g); S.shadowNext = S.nightT + (S.def.deep ? 6 : 9); }
    updateGust(g, dt);
    updateWisps(g, dt);
    updateShadows(g, dt);
    /* spirit sparks */
    if (Math.hypot(S.sp.vx, S.sp.vy) > 60 && Math.random() < 0.5) g.fx.spray(S.sp.x, S.sp.y + 4, GOLD, 1, Math.atan2(-S.sp.vy, -S.sp.vx), 0.8, 60, 0);
    var left = S.def.time - S.nightT;
    if (left < 10 && Math.ceil(left) !== S.lowTick) { S.lowTick = Math.ceil(left); g.sfx('tick'); }
    var rem = remaining();
    if (S.homed + rem < S.def.quota) failStage(g, 'lost');
    else if (rem === 0) clearStage(g, 'all');
    else if (S.nightT >= S.def.time) { if (S.homed >= S.def.quota) clearStage(g, 'dawn'); else failStage(g, 'dawn'); }
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    ctx.drawImage(background(), 0, 0);
    var p = S.phase === 'night' ? C(S.nightT / S.def.time, 0, 1) : S.phase === 'clear' ? 1 : 0;
    if (p > 0.55) {
      var dk = (p - 0.55) / 0.45, gr = ctx.createLinearGradient(0, TOP, 0, H * 0.7);
      gr.addColorStop(0, 'rgba(255,170,110,' + (0.22 * dk) + ')'); gr.addColorStop(0.5, 'rgba(244,114,182,' + (0.08 * dk) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, TOP, W, H - TOP);
    }
    /* mist */
    var i;
    for (i = 0; i < mist.length; i++) {
      var m = mist[i], mx = ((m.x + clock * m.v) % (W + 2 * m.r)) - m.r;
      ctx.save(); ctx.translate(mx, m.y); ctx.scale(1, 0.42);
      glow(ctx, 0, 0, m.r, m.c, 0.16);
      ctx.restore();
    }
    for (i = 0; i < dew.length; i++) {
      var d = dew[i], a = 0.5 + 0.5 * Math.sin(clock * d.s + d.p);
      ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(d.x, d.y, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
    S.rings.forEach(function (rg) { drawRing(ctx, rg); });
    S.stones.forEach(function (st) { drawStone(ctx, st); });
    drawGust(ctx);
    /* light pool under everything that moves */
    var sp = S.sp;
    var lgr = ctx.createRadialGradient(sp.x, sp.y, 8, sp.x, sp.y, LIGHT_R);
    lgr.addColorStop(0, 'rgba(255,209,102,0.16)'); lgr.addColorStop(0.7, 'rgba(255,209,102,0.06)'); lgr.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = lgr; ctx.beginPath(); ctx.arc(sp.x, sp.y, LIGHT_R, 0, 6.283); ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(255,209,102,0.2)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 9]); ctx.lineDashOffset = -clock * 12;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, LIGHT_R, 0, 6.283); ctx.stroke();
    ctx.restore();
    S.wisps.forEach(function (w) { if (w.alive && w.home) drawWisp(ctx, w, true); });
    S.wisps.forEach(function (w) { if (w.alive && !w.home) drawWisp(ctx, w, false); });
    S.shadows.forEach(function (sh) { drawShadow(ctx, sh); });
    drawSpirit(ctx);
  }

  function drawRing(ctx, rg) {
    var col = WCOL[rg.c], pl = rg.pulse;
    glow(ctx, rg.x, rg.y, RING_R + 34 + pl * 16, col, 0.35 + pl * 0.3);
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.35)'; ctx.beginPath(); ctx.arc(rg.x, rg.y, RING_R, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 0.14 + pl * 0.15; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(rg.x, rg.y, RING_R, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col; ctx.lineWidth = 3 + pl * 2; ctx.shadowColor = col; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(rg.x, rg.y, RING_R, 0, 6.283); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5; ctx.globalAlpha = 0.55;
    ctx.setLineDash([3, 8]); ctx.lineDashOffset = clock * 10;
    ctx.beginPath(); ctx.arc(rg.x, rg.y, RING_R - 9, 0, 6.283); ctx.stroke();
    ctx.setLineDash([]);
    /* little runes around the rim */
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * 6.283 + clock * 0.25;
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = col;
      ctx.save(); ctx.translate(rg.x + Math.cos(a) * (RING_R + 9), rg.y + Math.sin(a) * (RING_R + 9)); ctx.rotate(a);
      ctx.fillRect(-1, -3.5, 2, 7); ctx.fillRect(-3, -1, 6, 2);
      ctx.restore();
    }
    ctx.restore();
    if (S.rings.length > 1 || rg.count) TA.text(ctx, String(rg.count), rg.x, rg.y - RING_R - 22, 13, col, 'center', '800');
  }

  function drawStone(ctx, st) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(st.x + 3, st.y + st.r * 0.55, st.r * 1.05, st.r * 0.45, 0, 0, 6.283); ctx.fill();
    ctx.beginPath();
    for (var i = 0; i < 9; i++) {
      var a = i / 9 * 6.283, rr = st.r * (0.9 + 0.1 * Math.sin(st.seed * 3 + i * 1.7));
      var x = st.x + Math.cos(a) * rr, y = st.y + Math.sin(a) * rr;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    var gr = ctx.createLinearGradient(st.x - st.r, st.y - st.r, st.x + st.r, st.y + st.r);
    gr.addColorStop(0, '#3a4266'); gr.addColorStop(1, '#151a30');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    /* moss and a faint carved rune */
    ctx.fillStyle = 'rgba(163,230,53,0.18)';
    ctx.beginPath(); ctx.ellipse(st.x - st.r * 0.3, st.y - st.r * 0.55, st.r * 0.45, st.r * 0.18, -0.3, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,' + (0.35 + 0.2 * Math.sin(clock * 1.5 + st.seed)) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(st.x - 5, st.y + 6); ctx.lineTo(st.x, st.y - 7); ctx.lineTo(st.x + 5, st.y + 6); ctx.moveTo(st.x - 3, st.y + 1); ctx.lineTo(st.x + 3, st.y + 1); ctx.stroke();
    ctx.restore();
  }

  function drawGust(ctx) {
    var gu = S.gust;
    if (!gu) return;
    var ca = Math.cos(gu.a), sa = Math.sin(gu.a), i;
    ctx.save();
    if (gu.phase === 'warn') {
      /* chevrons on the side the wind comes from, pointing where it blows */
      var bl = 0.5 + 0.5 * Math.sin(gu.t * 18);
      var ex = C(W / 2 - ca * 150, 40, W - 84), ey = C((TOP + H) / 2 - sa * 230, TOP + 50, H - 60);
      for (i = 0; i < 3; i++) {
        var cx = ex + ca * i * 22, cy = ey + sa * i * 22;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(gu.a);
        ctx.strokeStyle = 'rgba(220,235,255,' + (0.35 + 0.5 * bl) + ')'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(6, 0); ctx.lineTo(-8, 12); ctx.stroke();
        ctx.restore();
      }
      TA.text(ctx, 'GUST', C(ex + ca * 22, 30, W - 30), ey + sa * 22 - 26, 13, 'rgba(220,235,255,' + (0.5 + 0.4 * bl) + ')', 'center', '800');
    } else {
      var k = Math.sin(Math.PI * C(gu.t / gu.dur, 0, 1));
      ctx.strokeStyle = 'rgba(200,220,255,' + (0.28 * k) + ')'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (i = 0; i < 26; i++) {
        var u = ((i * 97.3 + gu.t * 520) % 900) - 450, v = ((i * 61.7) % 700) - 350;
        var x = W / 2 + ca * u - sa * v, y = (TOP + H) / 2 + sa * u + ca * v, len = 30 + (i % 4) * 12;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ca * len, y - sa * len); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function wispPos(w) {
    if (!w.home) return w;
    var t = C(w.ht, 0, 1), e = TA.ease(t), a = w.slotA + clock * w.spin;
    var tx = w.home.x + Math.cos(a) * w.slotR, ty = w.home.y + Math.sin(a) * w.slotR;
    return { x: w.hx + (tx - w.hx) * e, y: w.hy + (ty - w.hy) * e };
  }

  function drawWisp(ctx, w, homed) {
    var col = WCOL[w.c], fl = 0.85 + 0.15 * Math.sin(clock * 9 + w.ph);
    if (homed) {
      w.ht += 1 / 60 / 0.45;
      var q = wispPos(w);
      glow(ctx, q.x, q.y, 18, col, 0.9 * fl);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q.x, q.y, 4.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x - 0.5, q.y - 0.5, 2.2, 0, 6.283); ctx.fill();
      return;
    }
    /* tail */
    var t = w.tail;
    if (t.length >= 4) {
      ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round';
      for (var i = 0; i + 3 < t.length; i += 2) {
        ctx.globalAlpha = 0.5 * (1 - i / t.length);
        ctx.lineWidth = 4 * (1 - i / t.length) + 0.5;
        ctx.beginPath(); ctx.moveTo(i === 0 ? w.x : t[i], i === 0 ? w.y : t[i + 1]); ctx.lineTo(t[i + 2], t[i + 3]); ctx.stroke();
      }
      ctx.restore();
    }
    var bob = Math.sin(clock * 4 + w.ph) * 1.2, sc = w.scare;
    glow(ctx, w.x, w.y + bob, 24 + sc * 8, col, (0.95 + sc * 0.05) * fl);
    glow(ctx, w.x, w.y + bob, 11, '#ffffff', 0.25 * fl);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w.x, w.y + bob, WR, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w.x - 1, w.y + bob - 1, 3, 0, 6.283); ctx.fill();
    /* tiny eyes that go wide when scared */
    var v = Math.hypot(w.vx, w.vy) || 1, lx = w.vx / v * 1.5, ly = w.vy / v * 1.5;
    ctx.fillStyle = '#0b1020';
    var er = 0.9 + sc * 0.8;
    ctx.beginPath(); ctx.arc(w.x - 2 + lx, w.y + bob - 0.5 + ly, er, 0, 6.283); ctx.arc(w.x + 2 + lx, w.y + bob - 0.5 + ly, er, 0, 6.283); ctx.fill();
  }

  function drawShadow(ctx, sh) {
    var i;
    if (sh.state === 'warn') {
      var k = 1 - sh.t / 1.7, bl = 0.5 + 0.5 * Math.sin(clock * 14);
      ctx.save();
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.4 + 0.5 * bl) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sh.x, sh.y, 26 - k * 10, 0, 6.283); ctx.stroke();
      ctx.fillStyle = 'rgba(5,4,11,' + (0.4 + 0.4 * k) + ')'; ctx.beginPath(); ctx.arc(sh.x, sh.y, 8 + k * 10, 0, 6.283); ctx.fill();
      TA.text(ctx, '!', sh.x, sh.y + 1, 18, '#F472B6', 'center', '900');
      ctx.restore();
      return;
    }
    var fear = sh.fear, size = 17 * (1 - fear * 0.18) * (sh.chomp > 0 ? 1.15 : 1);
    ctx.save();
    /* dark aura */
    var ag = ctx.createRadialGradient(sh.x, sh.y, 4, sh.x, sh.y, size * 2.6);
    ag.addColorStop(0, 'rgba(3,2,8,0.75)'); ag.addColorStop(1, 'rgba(3,2,8,0)');
    ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(sh.x, sh.y, size * 2.6, 0, 6.283); ctx.fill();
    /* tendrils trailing behind */
    var mv = Math.hypot(sh.vx, sh.vy) || 1, bx = -sh.vx / mv, by = -sh.vy / mv;
    ctx.strokeStyle = 'rgba(20,12,40,0.95)'; ctx.lineCap = 'round';
    for (i = 0; i < 5; i++) {
      var off = (i - 2) * 0.45, ca = Math.cos(off), sa = Math.sin(off);
      var tx = bx * ca - by * sa, ty = bx * sa + by * ca;
      var wob = Math.sin(sh.ph * 2 + i) * 5;
      ctx.lineWidth = 5 - Math.abs(i - 2);
      ctx.beginPath(); ctx.moveTo(sh.x + tx * size * 0.6, sh.y + ty * size * 0.6);
      ctx.quadraticCurveTo(sh.x + tx * size * 1.3 - ty * wob, sh.y + ty * size * 1.3 + tx * wob, sh.x + tx * size * 2, sh.y + ty * size * 2 + wob * 0.3);
      ctx.stroke();
    }
    /* body */
    ctx.beginPath();
    for (i = 0; i < 14; i++) {
      var a = i / 14 * 6.283, rr = size * (1 + 0.14 * Math.sin(sh.ph * 1.7 + i * 2.1));
      var x = sh.x + Math.cos(a) * rr, y = sh.y + Math.sin(a) * rr;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#07050f'; ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    /* eyes */
    var ex = sh.look * 2.5, eh = sh.satedT > 0 ? 0.6 : fear > 0.4 ? 1.2 : 3.2;
    glow(ctx, sh.x + ex, sh.y - 3, 14, '#F472B6', 0.55);
    ctx.fillStyle = sh.satedT > 0 ? '#b07aa8' : '#ff5fa2';
    ctx.beginPath(); ctx.ellipse(sh.x - 5 + ex, sh.y - 3, 2.6, eh, 0, 0, 6.283); ctx.ellipse(sh.x + 5 + ex, sh.y - 3, 2.6, eh, 0, 0, 6.283); ctx.fill();
    if (sh.chomp > 0 || sh.satedT <= 0 && fear < 0.4) {
      /* a jagged little mouth */
      ctx.strokeStyle = 'rgba(244,114,182,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sh.x - 5 + ex, sh.y + 5);
      for (i = 1; i <= 4; i++) ctx.lineTo(sh.x - 5 + ex + i * 2.5, sh.y + 5 + (i % 2 ? 2.5 : 0));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpirit(ctx) {
    var sp = S.sp, lean = C(-sp.lx / 400, -0.6, 0.6), up = C(-sp.ly / 600, -0.3, 0.3), fl = Math.sin(clock * 11) * 0.12 + Math.sin(clock * 17) * 0.06;
    var fr = S.flareT > 0 ? 1 + S.flareT / FLARE_T * 0.6 : 1;
    glow(ctx, sp.x, sp.y, 40 * fr, GOLD, 0.7);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    /* flame tip */
    ctx.save(); ctx.rotate(lean);
    var fh = (19 + fl * 10 + up * 8) * fr;
    var fg = ctx.createLinearGradient(0, -fh - 8, 0, 4);
    fg.addColorStop(0, 'rgba(244,114,182,0)'); fg.addColorStop(0.35, '#ff9f6b'); fg.addColorStop(1, GOLD);
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-9, -2); ctx.quadraticCurveTo(-8, -fh * 0.6, 0, -fh - 6); ctx.quadraticCurveTo(8, -fh * 0.6, 9, -2); ctx.closePath(); ctx.fill();
    ctx.restore();
    /* body */
    var bg = ctx.createRadialGradient(-3, -3, 2, 0, 0, SP_R + 2);
    bg.addColorStop(0, '#fffbe8'); bg.addColorStop(0.55, '#ffe08a'); bg.addColorStop(1, '#f2a93b');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, SP_R, 0, 6.283); ctx.fill();
    /* lantern cage */
    ctx.strokeStyle = 'rgba(120,70,20,0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, SP_R, 0, 6.283); ctx.moveTo(-SP_R * 0.55, -SP_R * 0.83); ctx.quadraticCurveTo(0, 0, -SP_R * 0.55, SP_R * 0.83); ctx.moveTo(SP_R * 0.55, -SP_R * 0.83); ctx.quadraticCurveTo(0, 0, SP_R * 0.55, SP_R * 0.83); ctx.stroke();
    ctx.fillStyle = '#5a3a1a'; TA.rrect(ctx, -5, SP_R - 2, 10, 4, 2); ctx.fill();
    /* eyes look where you move */
    var v = Math.hypot(sp.lx, sp.ly), lx = v > 20 ? sp.lx / v * 2 : 0, ly = v > 20 ? sp.ly / v * 1.5 : 0;
    var blink = (clock % 3.7) < 0.12 ? 0.3 : 1;
    ctx.fillStyle = '#3b2410';
    ctx.beginPath(); ctx.ellipse(-4 + lx, -1 + ly, 1.8, 2.6 * blink, 0, 0, 6.283); ctx.ellipse(4 + lx, -1 + ly, 1.8, 2.6 * blink, 0, 0, 6.283); ctx.fill();
    ctx.restore();
  }

  function wrap(ctx, str, x, y, maxW, lh, size, color, weight) {
    ctx.font = (weight || '600') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = words[i]; } else line = t;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', weight || '600');
    return lines.length;
  }

  function panel(ctx, x, y, w, h, border, a) {
    ctx.save();
    var base = ctx.globalAlpha;
    ctx.globalAlpha = base * (a == null ? 0.9 : a);
    ctx.fillStyle = 'rgba(10,12,24,0.94)'; TA.rrect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.globalAlpha = base;
    ctx.strokeStyle = border || 'rgba(139,92,246,0.6)'; ctx.lineWidth = 2; TA.rrect(ctx, x, y, w, h, 16); ctx.stroke();
    ctx.restore();
  }

  function drawTop(g, ctx) {
    var def = S.def;
    /* HUD band */
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.88)'; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = 'rgba(139,92,246,0.35)'; ctx.fillRect(0, TOP - 1, W, 1);
    ctx.restore();
    TA.text(ctx, 'STAGE ' + S.stage + (S.stage <= FINAL ? ' / ' + FINAL : ''), 14, 18, 11, DIM, 'left', '800');
    TA.text(ctx, def.name, 14, 38, 15, INK, 'left', '800');
    /* lanterns left */
    for (var i = 0; i < MAX_LIVES; i++) {
      var lx = 150 + i * 13, on = i < S.lives;
      ctx.globalAlpha = on ? 1 : 0.25;
      if (on) glow(ctx, lx, 18, 8, GOLD, 0.6);
      ctx.fillStyle = on ? GOLD : '#555c7a'; ctx.beginPath(); ctx.arc(lx, 19, 3.5, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.moveTo(lx - 2.5, 17); ctx.quadraticCurveTo(lx, 10, lx + 2.5, 17); ctx.fill();
      ctx.globalAlpha = 1;
    }
    /* quota */
    var qx = 238, met = S.homed >= def.quota;
    ctx.save();
    ctx.strokeStyle = met ? GOLD : WCOL[0]; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(qx - 30, 29, 9, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(qx - 30, 29, 2.5, 0, 6.283); ctx.fill();
    ctx.restore();
    TA.text(ctx, S.homed + '/' + def.quota, qx - 14, 27, 20, met ? GOLD : INK, 'left', '800');
    TA.text(ctx, 'home', qx - 14, 46, 10, DIM, 'left', '700');
    /* moon timer */
    var left = Math.max(0, def.time - (S.phase === 'night' ? S.nightT : S.phase === 'card' ? 0 : S.nightT)), p = 1 - left / def.time;
    var bx = 306, bw = 82;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, 38, bw, 6, 3); ctx.fill();
    var bc = left < 10 ? '#ff8f6b' : '#9fb4ff';
    ctx.fillStyle = bc; TA.rrect(ctx, bx, 38, Math.max(6, bw * (1 - p)), 6, 3); ctx.fill();
    var mx = bx + 8, my = 20;
    glow(ctx, mx, my, 14, p > 0.7 ? '#ffb38a' : '#c8d6ff', 0.6);
    ctx.fillStyle = p > 0.7 ? '#ffd2a8' : '#e6ecff'; ctx.beginPath(); ctx.arc(mx, my, 6.5, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(8,10,18,0.88)'; ctx.beginPath(); ctx.arc(mx + 3.5 - p * 7, my - 1.5, 5.8, 0, 6.283); ctx.fill();
    var sec = Math.ceil(left), lowBlink = left < 10 && S.phase === 'night' && (clock * 2 % 1) < 0.5;
    TA.text(ctx, Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60), bx + bw, 20, 16, lowBlink ? '#ff8f6b' : INK, 'right', '800');
    /* chain */
    if (S.chain > 1 && S.chainT > 0 && S.phase === 'night') {
      ctx.globalAlpha = C(S.chainT / 0.5, 0, 1);
      TA.text(ctx, 'Chain x' + Math.min(MAX_MULT, S.chain), W / 2, TOP + 18, 15, GOLD, 'center', '800');
      ctx.globalAlpha = 1;
    }
    drawButtons(ctx);
    if (S.phase === 'night' && S.tip && S.tipT < 5) drawTip(ctx, S.tip, C(Math.min(S.tipT / 0.3, (5 - S.tipT) / 0.4), 0, 1));
    if (g.state() === 'ready') return;
    if (S.phase === 'card') drawCard(ctx, g.begun);
    if (S.phase === 'clear') drawClear(ctx);
    if (S.phase === 'fail' || S.phase === 'dead') drawFail(ctx);
  }

  function drawButtons(ctx) {
    var def = S.def, night = S.phase === 'night';
    if (def.flare) {
      var b = FLARE_BTN, ready = S.flares > 0 && S.flareT <= 0, a = night ? (ready ? 1 : 0.45) : 0.35;
      if (Math.hypot(S.sp.x - b.x, S.sp.y - b.y) < b.r + 30) a *= 0.45; /* never hide the spirit */
      ctx.save(); ctx.globalAlpha = a;
      if (ready && night) glow(ctx, b.x, b.y, b.r + 18 + Math.sin(clock * 4) * 3, GOLD, 0.35);
      ctx.fillStyle = 'rgba(16,14,30,0.9)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
      /* sunburst icon */
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (var i = 0; i < 8; i++) { var an = i / 8 * 6.283 + clock * 0.5; ctx.beginPath(); ctx.moveTo(b.x + Math.cos(an) * 8, b.y - 7 + Math.sin(an) * 8); ctx.lineTo(b.x + Math.cos(an) * 12, b.y - 7 + Math.sin(an) * 12); ctx.stroke(); }
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(b.x, b.y - 7, 5, 0, 6.283); ctx.fill();
      TA.text(ctx, 'FLARE', b.x, b.y + 11, 10, INK, 'center', '800');
      TA.text(ctx, '-' + (15 * S.stage), b.x, b.y + 23, 9, '#ff9fc4', 'center', '700');
      /* charges */
      for (i = 0; i < MAX_FLARES; i++) {
        ctx.fillStyle = i < S.flares ? GOLD : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(b.x - b.r + 2 + i * 11, b.y - b.r + 2, 4, 0, 6.283); ctx.fill();
      }
      if (!touchUI()) TA.text(ctx, 'Space', b.x, b.y - b.r - 10, 10, DIM, 'center', '700');
      ctx.restore();
    }
    if (canCallDawn()) {
      var d = DAWN_BTN, pul = 0.5 + 0.5 * Math.sin(clock * 5);
      ctx.save();
      glow(ctx, d.x + d.w / 2, d.y + d.h / 2, d.w * 0.6, GOLD, 0.15 + pul * 0.15);
      ctx.fillStyle = 'rgba(30,22,12,0.92)'; TA.rrect(ctx, d.x, d.y, d.w, d.h, 14); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; TA.rrect(ctx, d.x, d.y, d.w, d.h, 14); ctx.stroke();
      TA.text(ctx, '☀ Call the dawn', d.x + d.w / 2, d.y + 16, 13, GOLD, 'center', '800');
      TA.text(ctx, touchUI() ? 'bank it now' : 'Enter: bank it now', d.x + d.w / 2, d.y + 32, 9.5, DIM, 'center', '700');
      ctx.restore();
    }
  }

  function tipText(id) {
    var t = TIPS[id], s = t.s;
    if (id === 'flare') s = (touchUI() ? 'Tap FLARE: ' : 'Click or press Space: ') + 'every wisp rushes to you. It costs points, and the shadows come to look.';
    if (id === 'final') s = 'The longest night. Bring ' + S.def.quota + ' home and the dawn is yours.';
    return { t: t.t, s: s };
  }
  /* the tip goes in whichever band (top or bottom) has less going on */
  function tipY(h) {
    var slots = [TOP + 10, H - h - 96], best = slots[0], bs = 1e9;
    slots.forEach(function (y0) {
      var busy = 0, inBand = function (y, pad) { return y > y0 - pad && y < y0 + h + pad; };
      S.wisps.forEach(function (w) { if (w.alive && !w.home && inBand(w.y, 12)) busy++; });
      if (inBand(S.sp.y, 30)) busy += 4;
      S.rings.forEach(function (rg) { if (rg.y + RING_R + 24 > y0 && rg.y - RING_R - 30 < y0 + h) busy += 3; });
      if (busy < bs) { bs = busy; best = y0; }
    });
    if (S.tipSlot == null) S.tipSlot = best;
    return S.tipSlot;
  }
  function drawTip(ctx, id, a) {
    var t = tipText(id), w = 352, h = 70, y = tipY(h);
    ctx.save(); ctx.globalAlpha = a;
    panel(ctx, (W - w) / 2, y, w, h, 'rgba(255,209,102,0.7)');
    TA.text(ctx, t.t, W / 2, y + 17, 14, GOLD, 'center', '800');
    wrap(ctx, t.s, W / 2, y + 37, w - 28, 16, 12.5, INK);
    ctx.restore();
  }

  function drawCard(ctx, begun) {
    var def = S.def, a = begun ? C(S.phaseT / 0.25, 0, 1) : 1, y = 214, h = S.tip ? 236 : 156;
    ctx.save(); ctx.globalAlpha = a;
    panel(ctx, 34, y, W - 68, h, def.final ? GOLD : 'rgba(139,92,246,0.7)', 0.82);
    TA.text(ctx, def.deep ? 'DEEP NIGHT' : 'STAGE ' + S.stage + ' OF ' + FINAL, W / 2, y + 24, 12, def.final ? GOLD : DIM, 'center', '800');
    TA.text(ctx, def.name, W / 2, y + 54, 26, INK, 'center', '800');
    var goal = 'Home ' + def.quota + ' of ' + def.wisps + ' wisps before dawn' + (def.eased ? ' (eased)' : '');
    TA.text(ctx, goal, W / 2, y + 88, 14.5, WCOL[0], 'center', '700');
    if (def.colours > 1) {
      for (var i = 0; i < def.colours; i++) { var cx = W / 2 + (i - (def.colours - 1) / 2) * 26; glow(ctx, cx, y + 112, 10, WCOL[i], 0.8); ctx.fillStyle = WCOL[i]; ctx.beginPath(); ctx.arc(cx, y + 112, 4.5, 0, 6.283); ctx.fill(); }
    } else TA.text(ctx, S.stage === 1 ? 'Your light scares them: push from behind' : def.shadows ? def.shadows + (def.shadows > 1 ? ' shadows prowl tonight' : ' shadow prowls tonight') : def.gusts ? 'Gusty night' : '', W / 2, y + 112, 12, DIM, 'center', '600');
    if (S.tip) {
      var t = tipText(S.tip);
      ctx.fillStyle = 'rgba(255,209,102,0.25)'; ctx.fillRect(60, y + 132, W - 120, 1);
      TA.text(ctx, t.t, W / 2, y + 150, 13, GOLD, 'center', '800');
      wrap(ctx, t.s, W / 2, y + 170, W - 110, 15, 12, INK);
    }
    if (begun && S.phaseT > 0.45) TA.text(ctx, touchUI() ? 'Tap to start the night' : 'Click or press Space to start', W / 2, y + h - 16, 11.5, 'rgba(232,236,255,' + (0.55 + 0.3 * Math.sin(clock * 5)) + ')', 'center', '700');
    ctx.restore();
  }

  function drawClear(ctx) {
    var r = S.result, a = C(S.phaseT / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    if (r.dawn) {
      var gr = ctx.createLinearGradient(0, TOP, 0, H);
      gr.addColorStop(0, 'rgba(255,190,120,' + (0.35 * a) + ')'); gr.addColorStop(1, 'rgba(244,114,182,' + (0.12 * a) + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, TOP, W, H - TOP);
      /* the sun comes up */
      var sy = TOP + 90 - TA.ease(S.phaseT / 2) * 40;
      glow(ctx, W / 2, sy, 120, GOLD, 0.7);
      ctx.fillStyle = '#ffe3a1'; ctx.beginPath(); ctx.arc(W / 2, sy, 30, 0, 6.283); ctx.fill();
    }
    var y = r.dawn ? 196 : 214, h = r.dawn ? 290 : 226;
    panel(ctx, 34, y, W - 68, h, r.dawn ? GOLD : 'rgba(163,230,53,0.7)');
    TA.text(ctx, r.dawn ? 'DAWN!' : r.how === 'called' ? 'Dawn called' : 'Night cleared!', W / 2, y + 34, r.dawn ? 34 : 26, r.dawn ? GOLD : '#c8f57a', 'center', '800');
    var ly = y + (r.dawn ? 66 : 66);
    if (r.dawn) { wrap(ctx, 'You saw the Long Night through. Every ring is glowing.', W / 2, ly, W - 110, 17, 13.5, INK); ly += 42; }
    var rows = [['Wisps home', r.home + ' / ' + r.of + (r.lost ? '  (' + r.lost + ' eaten)' : '')]];
    if (r.timeB) rows.push([r.how === 'all' ? 'Time left x4' : 'Time left x2', '+' + r.timeB]);
    if (r.allB) rows.push(['Every wisp!', '+' + r.allB]);
    if (r.pureB) rows.push(['No flare', '+' + r.pureB]);
    if (r.dawn) rows.push(['Dawn bonus', '+1000']);
    rows.forEach(function (row, i) {
      TA.text(ctx, row[0], 64, ly + i * 22, 13.5, DIM, 'left', '700');
      TA.text(ctx, row[1], W - 64, ly + i * 22, 14, row[0] === 'Every wisp!' || row[0] === 'Dawn bonus' ? GOLD : INK, 'right', '800');
    });
    ly += rows.length * 22 + 6;
    if (r.life) TA.text(ctx, '+1 lantern', W / 2, ly, 14, GOLD, 'center', '800');
    if (r.dawn) TA.text(ctx, 'Deep Nights go on for score', W / 2, y + h - 40, 12, DIM, 'center', '700');
    if (S.phaseT > 0.9) TA.text(ctx, touchUI() ? 'Tap to go on' : 'Click or press Space', W / 2, y + h - 16, 11.5, 'rgba(232,236,255,' + (0.55 + 0.3 * Math.sin(clock * 5)) + ')', 'center', '700');
    ctx.restore();
  }

  function drawFail(ctx) {
    var r = S.result, a = C(S.phaseT / 0.3, 0, 1), y = 236, h = 170;
    ctx.save(); ctx.globalAlpha = a;
    panel(ctx, 34, y, W - 68, h, 'rgba(244,114,182,0.75)');
    TA.text(ctx, r.why === 'lost' ? 'Too many eaten' : 'Dawn came too soon', W / 2, y + 34, 23, '#ff9fc4', 'center', '800');
    TA.text(ctx, r.home + ' home, ' + r.quota + ' needed', W / 2, y + 66, 14, INK, 'center', '700');
    TA.text(ctx, S.lives > 0 ? 'You lose a lantern. ' + S.lives + ' left.' : 'Your last lantern goes out.', W / 2, y + 92, 13.5, DIM, 'center', '700');
    if (S.phase === 'fail') TA.text(ctx, S.result.easier ? 'Same night again, one fewer needed' : 'Same night again', W / 2, y + 118, 12.5, GOLD, 'center', '700');
    if (S.phase === 'fail' && S.phaseT > 0.9) TA.text(ctx, touchUI() ? 'Tap to try again' : 'Click or press Space', W / 2, y + h - 16, 11.5, 'rgba(232,236,255,' + (0.55 + 0.3 * Math.sin(clock * 5)) + ')', 'center', '700');
    ctx.restore();
  }

  /* ---------- input ---------- */
  function inDawnBtn(p) { var d = DAWN_BTN; return p.x >= d.x - 6 && p.x <= d.x + d.w + 6 && p.y >= d.y - 8 && p.y <= d.y + d.h + 8; }
  function inFlareBtn(p) { return S.def.flare && Math.hypot(p.x - FLARE_BTN.x, p.y - FLARE_BTN.y) < FLARE_BTN.r + 10; }

  if (DEBUG) window.__wisp = function () { return S; };
  TA.run({
    slug: 'wisp-herd', width: W, height: H, maxScale: 1.25,
    coachAt: 0.9,
    waitForInput: true, waitText: coarse ? 'Touch the meadow to begin' : 'Click or press Space to begin',
    coach: 'Phone: drag anywhere to move your light. Wisps run from it, so push them into the ring. Mouse: move to steer your light. Keys: arrows or WASD to steer.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Eight nights, one new thing each, then the Long Night and the dawn. Deep Nights go on after.' },
      { id: 'daily', label: "Today's run", hint: 'Same meadows, winds and shadows for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S && S.phase === 'dead') S.phaseT += dt; },
    onPause: function () { S.drag = false; },
    down: function (g, p, e) {
      var mouse = e && e.pointerType === 'mouse';
      S.input = mouse ? 'mouse' : 'touch';
      if (mouse) { S.mouse = { x: p.x, y: p.y }; }
      if (S.phase === 'card' || S.phase === 'clear' || S.phase === 'fail') {
        advance(g);
        if (!mouse) { S.drag = true; S.dragId = e.pointerId; }
        return;
      }
      if (S.phase !== 'night') return;
      if (canCallDawn() && inDawnBtn(p)) { callDawn(g); return; }
      if (mouse) { flare(g); return; }
      if (inFlareBtn(p)) { flare(g); return; }
      S.drag = true; S.dragId = e.pointerId;
    },
    move: function (g, p, dx, dy, e) {
      if (e && e.pointerType === 'mouse') {
        if (S.input !== 'mouse' && Math.hypot(dx, dy) < 2) return;
        S.input = 'mouse'; S.mouse = { x: p.x, y: p.y };
        return;
      }
      if (!S.drag || (e && e.pointerId !== S.dragId)) return;
      if (Math.hypot(dx, dy) > 70) return; /* a second finger moved the shared pointer: skip that jump */
      S.sp.x = C(S.sp.x + dx * DRAG_K, SP_R, W - SP_R);
      S.sp.y = C(S.sp.y + dy * DRAG_K, TOP + SP_R, H - SP_R);
    },
    up: function (g, p, info, e) { if (!(e && e.pointerType === 'mouse') && (!e || e.pointerId === S.dragId)) S.drag = false; },
    key: function (g, k) {
      if (/^(Arrow|Key[WASD]$)/.test(k)) S.input = 'keys';
      if (k === 'Space' || k === 'Enter' || k === 'KeyF') {
        if (S.phase !== 'night') { advance(g); return; }
        if (k === 'Enter') { callDawn(g); return; }
        if (S.input !== 'mouse') S.input = 'keys';
        flare(g);
      }
    }
  });
})();
