/* Pollen Post — fly a little bee around a garden at dusk-neon light.
   Touch where the bee should go (it glides there and hovers), or steer with
   the keys. Hover on a flower to pick up its pollen, then fly it home to the
   hive. The hive posts an order of colours: bring pollen in that order to fill
   it, and fill orders in a row to grow a combo. Carry more pollen at once for
   a bigger payout, but a wasp sting drops the whole load.
   Every day has a honey goal and a sunset. Eight days, one new thing at a
   time (a third colour, a patrolling wasp, a rain cloud, spider webs, a rival
   bee, moon blooms that open late), ending in the Queen's Festival. Clear it
   and the encore days go on for score.
   Fair by construction: each day's garden is built from the run's seed and
   only kept when every colour has a flower well clear of every wasp path,
   webs sit away from flowers and the hive, and wasps never reach the hive.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 640, TAU = Math.PI * 2;
  var HIVE = { x: 240, y: 566, r: 44 };
  var CAP = 6, BEE_R = 12, PICK_R = 32, DWELL = 0.26, SPEED = 300;
  var FIELD = { x0: 44, x1: 436, y0: 150, y1: 468 };
  var COL = {
    pink: { c: '#F472B6', d: '#9d2f6c', name: 'pink', label: 'Rosebuds' },
    gold: { c: '#FFD166', d: '#a77a16', name: 'gold', label: 'Sunbursts' },
    cyan: { c: '#35D9F2', d: '#137e93', name: 'blue', label: 'Sky bells' },
    violet: { c: '#B28CFF', d: '#5b3bb0', name: 'violet', label: 'Moon blooms' }
  };
  var DAYS = [
    { name: 'First Bloom', goal: 24, len: 40, cols: ['pink', 'gold'], ord: [2, 2], n: 6 },
    { name: 'Three Colours', goal: 38, len: 42, cols: ['pink', 'gold', 'cyan'], ord: [2, 3], n: 8, intro: 'cyan' },
    { name: 'Wasp Patrol', goal: 47, len: 45, cols: ['pink', 'gold', 'cyan'], ord: [3, 3], n: 8, wasps: 1, intro: 'wasp' },
    { name: 'Rain Shower', goal: 53, len: 46, cols: ['pink', 'gold', 'cyan'], ord: [3, 3], n: 8, wasps: 1, rain: 1, intro: 'rain' },
    { name: 'Silk Corners', goal: 58, len: 48, cols: ['pink', 'gold', 'cyan'], ord: [3, 4], n: 9, wasps: 1, webs: 3, intro: 'web' },
    { name: 'The Rival', goal: 62, len: 50, cols: ['pink', 'gold', 'cyan'], ord: [3, 4], n: 9, wasps: 1, webs: 2, rival: 1, intro: 'rival' },
    { name: 'Moon Blooms', goal: 68, len: 52, cols: ['pink', 'gold', 'cyan'], ord: [3, 4], n: 8, wasps: 2, rain: 1, night: 3, intro: 'night' },
    { name: "Queen's Festival", goal: 84, len: 62, cols: ['pink', 'gold', 'cyan'], ord: [3, 4], n: 9, wasps: 2, webs: 2, rain: 1, rival: 1, night: 3, festival: true, intro: 'festival' }
  ];
  var FINAL = DAYS.length;
  var INTRO = {
    cyan: { t: 'NEW COLOUR: SKY BELLS', s: 'Orders can now ask for three colours.', col: 'cyan' },
    wasp: { t: 'WASP', s: 'It flies the dotted path. A sting drops your whole load.', col: 'wasp' },
    rain: { t: 'RAIN CLOUD', s: 'You fly slowly under it, but flowers there regrow twice as fast.', col: 'rain' },
    web: { t: 'SPIDER WEBS', s: 'A web holds you for a moment. Fly around them.', col: 'web' },
    rival: { t: 'RIVAL BEE', s: 'It steals pollen. Bump into it to chase it away.', col: 'rival' },
    night: { t: 'MOON BLOOMS', s: 'They open late in the day. Each one is worth 2 honey.', col: 'violet' },
    festival: { t: "QUEEN'S FESTIVAL", s: 'Royal orders: every order you fill pays double.', col: 'gold' },
    load: { t: 'BIGGER LOADS PAY MORE', s: 'Each pollen past the 2nd adds +1 honey and x0.25 points. A sting drops it all.', col: 'load' },
    combo: { t: 'ORDER FILLED', s: 'Pollen in the order\'s colour is worth double honey. No wrong colours: the combo grows.', col: 'combo' }
  };

  var S = null, clock = 0, groundCache = null, glowCache = {};

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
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
  function plays() { return TA.store.get('tinyarcade_plays_hive-run', 0) || 0; }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? C(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }
  function dayDef(d) {
    if (d <= FINAL) return DAYS[d - 1];
    var k = d - FINAL;
    var EN = ['Honey Rush', 'Wild Meadow', 'Long Light', 'Busy Bees', 'Clover Storm', 'Golden Hour'];
    return { name: EN[(k - 1) % EN.length], goal: Math.round((1.3 + 0.03 * k) * 62), len: 62, cols: ['pink', 'gold', 'cyan'], ord: [3, Math.min(5, 4 + (k >> 1))], n: 9,
      wasps: Math.min(4, 2 + ((k + 1) >> 1)), webs: 2 + (k % 2), rain: 1, rival: 1, night: 3, festival: false, encore: true, wspeed: Math.min(1.5, 1 + k * 0.08) };
  }
  function loadMult(n) { return 1 + 0.25 * Math.max(0, n - 1); }
  function loadHoney(n) { return Math.max(0, n - 2); }
  function comboMult() { return Math.min(6, 1 + S.combo); }

  /* own sounds, on top of the kit presets */
  var snd = {
    pick: function (n) { TA.tone({ f: TA.note(n + 2, 392), f2: TA.note(n + 3, 392), d: 0.09, type: 'triangle', v: 0.17 }); TA.tone({ noise: true, f: 5000, d: 0.04, v: 0.04, hp: true }); },
    drop: function (i) { TA.tone({ f: TA.note(i, 523), d: 0.08, type: 'square', v: 0.09, at: i * 0.055 }); },
    order: function (c) { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s + Math.min(6, c), 392), d: 0.16, type: 'triangle', v: 0.15, at: 0.12 + i * 0.07 }); }); },
    wrong: function () { TA.tone({ f: 300, f2: 180, d: 0.16, type: 'square', v: 0.1 }); },
    web: function () { TA.tone({ f: 900, f2: 300, d: 0.25, type: 'sine', v: 0.14 }); TA.tone({ f: 880, f2: 310, d: 0.25, type: 'sine', v: 0.09, at: 0.03 }); },
    tear: function () { TA.tone({ noise: true, f: 2400, f2: 600, d: 0.12, v: 0.12 }); },
    shoo: function () { TA.tone({ f: 220, f2: 520, d: 0.12, type: 'sawtooth', v: 0.1 }); TA.tone({ f: 520, f2: 260, d: 0.14, type: 'triangle', v: 0.12, at: 0.1 }); },
    steal: function () { TA.tone({ f: 500, f2: 260, d: 0.16, type: 'triangle', v: 0.09 }); },
    bloom: function () { [0, 2, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.3, type: 'sine', v: 0.12, at: i * 0.08 }); }); },
    day: function () { [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.22, type: 'triangle', v: 0.14, at: i * 0.09 }); }); },
    crown: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.34, type: 'square', v: 0.09, at: i * 0.11 }); TA.tone({ f: TA.note(s, 196), d: 0.34, type: 'triangle', v: 0.1, at: i * 0.11 }); }); },
    buzzNear: function () { TA.tone({ f: 180, f2: 210, d: 0.18, type: 'sawtooth', v: 0.05 }); }
  };

  /* ---------- garden layout (seeded, checked for fairness) ---------- */
  function waspPathDist(w, x, y) {
    if (w.kind === 'line') return segDist(x, y, w.ax, w.ay, w.bx, w.by);
    /* ellipse: sample */
    var best = 1e9;
    for (var i = 0; i < 48; i++) { var a = i / 48 * TAU; best = Math.min(best, Math.hypot(x - (w.cx + Math.cos(a) * w.rx), y - (w.cy + Math.sin(a) * w.ry))); }
    return best;
  }
  function buildGarden(day, seed) {
    var D = dayDef(day);
    for (var tries = 0; tries < 400; tries++) {
      var r = TA.rng(seed + day * 7919 + tries * 104729);
      var L = tryGarden(D, r, day);
      if (L) { L.tries = tries; return L; }
    }
    /* should never happen: fall back to a garden with no hazards */
    var r2 = TA.rng(seed + day);
    var L2 = tryGarden({ name: D.name, goal: D.goal, len: D.len, cols: D.cols, ord: D.ord, n: D.n, night: D.night }, r2, day);
    L2.tries = -1; return L2;
  }
  function tryGarden(D, r, day) {
    var flowers = [], i, j, k;
    var cols = [];
    for (i = 0; i < D.n; i++) cols.push(D.cols[i % D.cols.length]);
    for (i = 0; i < (D.night || 0); i++) cols.push('violet');
    for (i = 0; i < cols.length; i++) {
      var ok = false;
      for (k = 0; k < 60 && !ok; k++) {
        var x = r.range(FIELD.x0, FIELD.x1), y = r.range(FIELD.y0, FIELD.y1);
        if (Math.hypot(x - HIVE.x, y - HIVE.y) < 120) continue;
        ok = true;
        for (j = 0; j < flowers.length; j++) if (Math.hypot(x - flowers[j].x, y - flowers[j].y) < 74) { ok = false; break; }
        if (ok) flowers.push({ x: x, y: y, col: cols[i], night: cols[i] === 'violet', ready: true, regrow: 0, dwell: 0, sway: r() * TAU, id: i, bloom: 1 });
      }
      if (!ok) return null;
    }
    /* every day colour within easy reach of the hive at least once */
    for (i = 0; i < D.cols.length; i++) {
      var near = flowers.some(function (f) { return f.col === D.cols[i] && Math.hypot(f.x - HIVE.x, f.y - HIVE.y) < 330; });
      if (!near) return null;
    }
    var wasps = [];
    var ws = D.wspeed || 1;
    for (i = 0; i < (D.wasps || 0); i++) {
      var w = null;
      for (k = 0; k < 40 && !w; k++) {
        var cand;
        if (r() < 0.5) {
          var yy = r.range(185, 420), len = r.range(170, 280), x0 = r.range(FIELD.x0, FIELD.x1 - len);
          cand = r() < 0.7 ? { kind: 'line', ax: x0, ay: yy, bx: x0 + len, by: yy + r.range(-50, 50) }
            : { kind: 'line', ax: r.range(90, 390), ay: 170, bx: 0, by: 0 };
          if (cand.bx === 0) { cand.bx = C(cand.ax + r.range(-60, 60), 60, 420); cand.by = cand.ay + r.range(150, 230); }
          cand.speed = r.range(78, 100) * ws;
        } else {
          cand = { kind: 'loop', cx: r.range(130, 350), cy: r.range(230, 380), rx: r.range(60, 110), ry: r.range(44, 80), speed: r.range(0.9, 1.25) * ws, dir: r() < 0.5 ? 1 : -1 };
        }
        if (waspPathDist(cand, HIVE.x, HIVE.y) < 130) continue;
        var clash = false;
        for (j = 0; j < wasps.length; j++) {
          var o = wasps[j], ox = o.kind === 'line' ? (o.ax + o.bx) / 2 : o.cx, oy = o.kind === 'line' ? (o.ay + o.by) / 2 : o.cy;
          if (waspPathDist(cand, ox, oy) < 70) clash = true;
        }
        if (clash) continue;
        cand.u = r(); cand.x = 0; cand.y = 0; cand.face = 1; cand.flap = r() * 10;
        w = cand;
      }
      if (!w) return null;
      wasps.push(w);
    }
    /* fairness: each colour (and the moon blooms) keeps a flower well clear of every wasp path */
    var allCols = D.cols.concat(D.night ? ['violet'] : []);
    for (i = 0; i < allCols.length; i++) {
      var safe = flowers.some(function (f) { return f.col === allCols[i] && wasps.every(function (w) { return waspPathDist(w, f.x, f.y) > 62; }); });
      if (!safe) return null;
    }
    flowers.forEach(function (f) { f.risky = wasps.some(function (w) { return waspPathDist(w, f.x, f.y) < 40; }); });
    var webs = [];
    for (i = 0; i < (D.webs || 0); i++) {
      var wb = null;
      for (k = 0; k < 80 && !wb; k++) {
        var cx = r.range(70, 410), cy = r.range(170, 470);
        if (Math.hypot(cx - HIVE.x, cy - HIVE.y) < 110) continue;
        if (flowers.some(function (f) { return Math.hypot(f.x - cx, f.y - cy) < 62; })) continue;
        if (webs.some(function (o) { return Math.hypot(o.x - cx, o.y - cy) < 90; })) continue;
        if (wasps.some(function (w) { return waspPathDist(w, cx, cy) < 36; })) continue;
        wb = { x: cx, y: cy, r: 24, torn: 0, rot: r() * TAU };
      }
      if (!wb) return null;
      webs.push(wb);
    }
    var rain = D.rain ? { x: r.range(80, 400), y: r.range(170, 260), w: 150, dir: r() < 0.5 ? 1 : -1, speed: r.range(16, 24), drops: [] } : null;
    return { flowers: flowers, wasps: wasps, webs: webs, rain: rain };
  }

  /* ---------- orders ---------- */
  function newOrder() {
    var D = S.D, r = S.ordRng;
    var avail = D.cols.slice();
    if (S.nightOpen) avail.push('violet');
    var n = r.int(D.ord[0], D.ord[1]);
    if (S.day === 1 && S.ordersDone === 0) n = 2;
    var list = [];
    for (var i = 0; i < n; i++) {
      var c = r.pick(avail);
      /* never three of one colour in a row, and moon blooms at most once */
      if (i >= 2 && list[i - 1] === c && list[i - 2] === c) c = avail[(avail.indexOf(c) + 1) % avail.length];
      if (c === 'violet' && list.indexOf('violet') > -1) c = D.cols[r.int(0, D.cols.length - 1)];
      list.push(c);
    }
    S.order = { list: list, prog: 0, pop: 0, royal: !!D.festival };
  }

  /* ---------- run / days ---------- */
  function newRun(g) {
    S = {
      bee: { x: HIVE.x, y: HIVE.y - 70, vx: 0, vy: 0, face: 1, tilt: 0, inv: 0, stun: 0, stuck: 0, wing: 0, trail: [] },
      target: null, drag: false, load: [], day: 0, D: null, dayT: 0, honey: 0, phase: 'card', phaseT: 0,
      combo: 0, bestCombo: 0, bestLoad: 0, totalHoney: 0, ordersDone: 0, ordersTotal: 0, stings: 0, daysCleared: 0,
      callouts: [], seen: {}, won: false, input: S ? S.input : null, flyers: [], drops: [], motes: [],
      seed: g.mode === 'daily' ? TA.todaySeed() * 13 + 7 : Math.floor(Math.random() * 1e9),
      newbie: g.mode !== 'daily' && plays() <= 3, nightOpen: false, rival: null, tickAt: 0, clearInfo: null, lastWarn: 0,
      sunsetT: 0, confetti: [], dayStartScore: 0, wrongs: 0
    };
    for (var i = 0; i < 26; i++) S.motes.push({ x: Math.random() * W, y: Math.random() * H, s: 0.5 + Math.random() * 1.6, p: Math.random() * TAU });
    startDay(g, 1);
  }

  function startDay(g, d) {
    S.day = d; S.D = dayDef(d);
    var L = buildGarden(d, S.seed);
    S.flowers = L.flowers; S.wasps = L.wasps; S.webs = L.webs; S.rain = L.rain; S.layoutTries = L.tries;
    S.wasps.forEach(function (w) { placeWasp(w, 0); });
    S.nightOpen = false;
    S.flowers.forEach(function (f) { if (f.night) { f.ready = false; f.bloom = 0; } });
    S.ordRng = TA.rng(S.seed + d * 31337);
    S.rivRng = TA.rng(S.seed + d * 271);
    S.rival = S.D.rival ? { st: 'out', t: 3.5, x: -30, y: 200, vx: 0, vy: 0, carry: false, f: null, wing: 0, face: 1, ex: -40, ey: 200 } : null;
    S.dayT = 0; S.honey = 0; S.load = []; S.target = null; S.drag = false;
    S.bee.x = HIVE.x; S.bee.y = HIVE.y - 74; S.bee.vx = S.bee.vy = 0; S.bee.stuck = 0; S.bee.stun = 0; S.bee.inv = 0;
    S.flyers.length = 0; S.drops.length = 0;
    S.phase = 'card'; S.phaseT = 0; S.cardDur = d === 1 ? 2.2 : 2.6;
    S.tickAt = 0; S.dayStartScore = g.score;
    newOrder();
    g.stat('lvl', d);
    g.stat('combo', 'x' + comboMult());
    if (S.D.intro && !S.seen[S.D.intro]) { S.seen[S.D.intro] = true; S.pendingIntro = S.D.intro; }
    else S.pendingIntro = null;
  }

  function callout(key) {
    if (S.seen['c_' + key]) return;
    S.seen['c_' + key] = true;
    S.callouts.push({ key: key, t: 0, dur: 4.2 });
    snd.bloom();
  }

  /* ---------- input ---------- */
  function snapTarget(p) {
    var best = null, bd = 50;
    S.flowers.forEach(function (f) { var d = Math.hypot(p.x - f.x, p.y - f.y); if (d < bd) { bd = d; best = f; } });
    if (best) return { x: best.x, y: best.y, f: best };
    if (Math.hypot(p.x - HIVE.x, p.y - HIVE.y) < HIVE.r + 30) return { x: HIVE.x, y: HIVE.y - 6, hive: true };
    return { x: C(p.x, 16, W - 16), y: C(p.y, 70, H - 14) };
  }
  function setTarget(g, p, fresh) {
    var t = snapTarget(p);
    var changed = !S.target || Math.hypot(t.x - S.target.x, t.y - S.target.y) > 4;
    S.target = t;
    if (fresh && changed) { g.fx.ring(t.x, t.y, t.f ? COL[t.f.col].c : t.hive ? '#FFD166' : 'rgba(255,255,255,0.7)', 22, 0.3); g.sfx('tick'); }
  }
  function skipCard(g) {
    if (S.phase === 'card' && S.phaseT > 0.7) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25);
    else if (S.phase === 'clear' && S.phaseT > 0.9) S.phaseT = Math.max(S.phaseT, S.clearDur - 0.2);
    else if (S.phase === 'crown' && S.phaseT > 1.6) S.phaseT = Math.max(S.phaseT, S.crownDur - 0.2);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    S.phaseT += dt;
    updateAmbient(g, dt);
    if (S.phase === 'card') {
      if (S.phaseT >= S.cardDur) {
        S.phase = 'play'; S.phaseT = 0;
        if (S.pendingIntro) { callout(S.pendingIntro); S.pendingIntro = null; }
      }
      return;
    }
    if (S.phase === 'clear') {
      updateFlyers(g, dt);
      if (S.phaseT >= S.clearDur) {
        if (S.day === FINAL && !S.won) { S.won = true; S.phase = 'crown'; S.phaseT = 0; S.crownDur = 4.2; snd.crown(); g.fx.flash('#FFD166', 0.35); burstConfetti(); g.addScore(1500); }
        else startDay(g, S.day + 1);
      }
      return;
    }
    if (S.phase === 'crown') {
      updateConfetti(dt);
      if (S.phaseT > 0.5 && Math.random() < dt * 3) burstConfetti(12);
      if (S.phaseT >= S.crownDur) startDay(g, S.day + 1);
      return;
    }
    if (S.phase === 'sunset') {
      updateFlyers(g, dt);
      if (S.phaseT > 1.4 && !S.overSent) {
        S.overSent = true;
        var msg = 'The sun set with ' + S.honey + ' of ' + S.D.goal + ' honey on day ' + S.day + '.';
        if (S.won) msg = 'Festival crowned, then the sun set on ' + S.D.name + '.';
        g.over({
          title: 'Sunset', message: msg, delay: 300,
          stats: [['Days cleared', S.daysCleared + (S.won ? ' ★' : '')], ['Honey', S.totalHoney], ['Best combo', 'x' + (1 + S.bestCombo)], ['Biggest load', S.bestLoad]]
        });
      }
      return;
    }
    /* play */
    S.dayT += dt;
    var D = S.D, left = D.len - S.dayT;
    if (D.night && !S.nightOpen && S.dayT > D.len * 0.3) {
      S.nightOpen = true;
      S.flowers.forEach(function (f) { if (f.night) { f.ready = true; g.fx.burst(f.x, f.y, COL.violet.c, 16, 160, 3, 0.7); g.fx.ring(f.x, f.y, COL.violet.c, 46, 0.6); } });
      g.fx.text(W / 2, 150, 'Moon blooms are open!', COL.violet.c, 20);
      snd.bloom();
    }
    if (left <= 10 && left > 0 && Math.ceil(left) !== S.tickAt) { S.tickAt = Math.ceil(left); g.sfx('tick'); if (left <= 5) TA.tone({ f: 880, d: 0.05, type: 'square', v: 0.08 }); }
    updateBee(g, dt);
    updateFlowers(g, dt);
    updateWasps(g, dt);
    updateWebs(g, dt);
    updateRain(g, dt);
    updateRival(g, dt);
    updateFlyers(g, dt);
    updateCallouts(dt);
    if (S.phase === 'play' && S.dayT >= D.len) {
      S.phase = 'sunset'; S.phaseT = 0; S.overSent = false;
      if (S.load.length) dropLoad(g, false);
      g.fx.flash('#3a1430', 0.4);
      g.sfx('lose');
    }
  }

  function updateAmbient(g, dt) {
    for (var i = 0; i < S.motes.length; i++) {
      var m = S.motes[i];
      m.p += dt * m.s; m.y -= dt * 6 * m.s; m.x += Math.sin(m.p) * dt * 8;
      if (m.y < 60) { m.y = H + 10; m.x = Math.random() * W; }
    }
    S.bee.wing += dt * 38;
    if (S.loadPop > 0) S.loadPop -= dt;
    if (S.confetti.length && S.phase !== 'crown') updateConfetti(dt);
  }
  function updateCallouts(dt) {
    if (!S.callouts.length) return;
    var c = S.callouts[0];
    c.t += dt;
    if (c.t >= c.dur) S.callouts.shift();
  }

  function beeSpeed() {
    var sp = SPEED * (1 - 0.05 * S.load.length);
    if (inRain(S.bee.x, S.bee.y)) sp *= 0.5;
    return sp;
  }
  function updateBee(g, dt) {
    var b = S.bee;
    if (b.inv > 0) b.inv -= dt;
    if (b.stuck > 0) {
      b.stuck -= dt; b.vx *= 0.8; b.vy *= 0.8;
      if (b.stuck <= 0) { snd.tear(); g.fx.burst(b.x, b.y, '#dfe6ff', 10, 120, 1.6, 0.5); }
      return;
    }
    if (b.stun > 0) {
      b.stun -= dt;
      var kk = Math.exp(-4 * dt); b.vx *= kk; b.vy *= kk;
    } else {
      var kx = 0, ky = 0, K = g.keys;
      if (K.ArrowLeft || K.KeyA) kx -= 1; if (K.ArrowRight || K.KeyD) kx += 1;
      if (K.ArrowUp || K.KeyW) ky -= 1; if (K.ArrowDown || K.KeyS) ky += 1;
      var sp = beeSpeed(), dvx = 0, dvy = 0;
      if (kx || ky) {
        S.target = null; S.input = S.input || 'keys';
        var l = Math.hypot(kx, ky); dvx = kx / l * sp; dvy = ky / l * sp;
      } else if (S.target) {
        var dx = S.target.x - b.x, dy = S.target.y - b.y, d = Math.hypot(dx, dy);
        if (d > 2) { var s = sp * Math.min(1, d / 38); dvx = dx / d * s; dvy = dy / d * s; }
      }
      var k = 1 - Math.exp(-11 * dt);
      b.vx += (dvx - b.vx) * k; b.vy += (dvy - b.vy) * k;
    }
    b.x = C(b.x + b.vx * dt, 14, W - 14);
    b.y = C(b.y + b.vy * dt, 66, H - 12);
    if (Math.abs(b.vx) > 12) b.face = b.vx > 0 ? 1 : -1;
    b.tilt = C(b.vx / 600, -0.35, 0.35);
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 14) b.trail.shift();
    /* home */
    if (S.load.length && Math.hypot(b.x - HIVE.x, b.y - (HIVE.y - 6)) < HIVE.r + 6) deliver(g);
  }

  function updateFlowers(g, dt) {
    var b = S.bee;
    for (var i = 0; i < S.flowers.length; i++) {
      var f = S.flowers[i];
      if (f.night && !S.nightOpen) continue;
      f.bloom = Math.min(1, f.bloom + dt * 2);
      if (!f.ready) {
        f.regrow -= dt * (inRain(f.x, f.y) ? 2 : 1);
        if (f.regrow <= 0) { f.ready = true; f.pop = 0.4; }
        f.dwell = 0;
        continue;
      }
      if (f.pop > 0) f.pop -= dt;
      var d = Math.hypot(b.x - f.x, b.y - f.y);
      if (d < PICK_R && b.stuck <= 0 && b.stun <= 0) {
        if (S.load.length >= CAP) { if (!f.fullWarn) { f.fullWarn = true; g.fx.text(b.x, b.y - 30, 'Full! Fly home', '#ffffff', 15); g.sfx('miss'); } continue; }
        f.dwell += dt;
        if (f.dwell >= DWELL) collect(g, f);
      } else { f.dwell = Math.max(0, f.dwell - dt * 3); f.fullWarn = false; }
    }
  }

  function collect(g, f) {
    f.ready = false; f.dwell = 0; f.regrow = f.night ? 7 : 5.5;
    S.load.push({ col: f.col, night: f.night });
    S.bestLoad = Math.max(S.bestLoad, S.load.length);
    var c = COL[f.col].c;
    g.fx.burst(f.x, f.y, c, 12, 140, 2.6, 0.5);
    g.fx.ring(f.x, f.y, c, 34, 0.3);
    snd.pick(S.load.length);
    if (S.load.length >= 2 && !S.seen.c_load && S.day >= 2) callout('load');
    S.loadPop = 0.35;
  }
  /* how many of the carried pollen will fill the order, in order (used for hints) */
  function countMatchesAhead() {
    var p = S.order.prog, n = 0;
    for (var i = 0; i < S.load.length; i++) {
      if (p + n < S.order.list.length && S.load[i].col === S.order.list[p + n]) n++;
    }
    return n;
  }
  function nextNeeded() {
    var p = S.order.prog, n = 0, list = S.order.list;
    for (var i = 0; i < S.load.length; i++) {
      if (p + n < list.length && S.load[i].col === list[p + n]) n++;
    }
    return p + n < list.length ? list[p + n] : null;
  }

  function deliver(g) {
    var load = S.load, n = load.length;
    S.load = [];
    var mult = loadMult(n), honey = 0, base = 0, bonus = 0, ord = S.order, filled = 0, broke = false;
    for (var i = 0; i < n; i++) {
      var p = load[i], h = p.night ? 2 : 1;
      honey += h; base += 10 * h;
      var hit = ord.prog < ord.list.length && p.col === ord.list[ord.prog];
      if (hit) honey += h;
      S.flyers.push({ col: p.col, x: HIVE.x + (i - n / 2) * 8, y: HIVE.y - 10, t: -i * 0.07, hit: hit, slot: hit ? ord.prog : -1, i: i });
      snd.drop(i);
      if (hit) {
        ord.prog++;
        if (ord.prog >= ord.list.length) {
          S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo);
          S.ordersDone++; S.ordersTotal++;
          var ob = 30 * ord.list.length * comboMult() * (ord.royal ? 2 : 1);
          bonus += ob; honey += 1; filled++;
          snd.order(S.combo);
          g.fx.text(W / 2, 112, (ord.royal ? 'Royal order! ' : 'Order filled! ') + '+' + ob, '#A3E635', 20);
          g.fx.ring(HIVE.x, HIVE.y, '#A3E635', 80, 0.5);
          if (S.ordersTotal === 1) callout('combo');
          newOrder(); ord = S.order;
        }
      } else {
        if (S.combo > 0) { g.fx.text(W / 2, 112, 'Wrong colour: combo lost', '#ff8fa3', 16); }
        broke = true; S.combo = 0; S.wrongs++;
      }
    }
    if (broke) snd.wrong();
    honey += loadHoney(n);
    var pts = Math.round(base * mult) + bonus;
    g.addScore(pts);
    S.honey += honey; S.totalHoney += honey;
    g.stat('combo', 'x' + comboMult());
    g.fx.text(HIVE.x, HIVE.y - 64, '+' + honey + ' honey', '#FFD166', 18 + Math.min(10, n * 2));
    if (n >= 2) g.fx.text(HIVE.x + 70, HIVE.y - 40, 'x' + mult.toFixed(2).replace(/0$/, ''), '#F472B6', 15);
    g.fx.burst(HIVE.x, HIVE.y - 10, '#FFD166', 10 + n * 4, 200, 3, 0.6);
    if (n >= 4) { g.fx.shake(4, 0.2); g.buzz(20); }
    g.sfx('coin', Math.min(10, n + 2));
    if (S.honey >= S.D.goal) clearDay(g);
  }

  function clearDay(g) {
    var left = Math.max(0, S.D.len - S.dayT);
    var tb = Math.round(left * 5 * Math.min(8, S.day)), db = 100 * S.day;
    g.addScore(tb + db);
    S.daysCleared++;
    S.clearInfo = { left: left, tb: tb, db: db, honey: S.honey, dayPts: g.score - S.dayStartScore };
    S.phase = 'clear'; S.phaseT = 0; S.clearDur = 2.8;
    snd.day(); g.sfx('win');
    g.fx.flash('#FFD166', 0.2);
    g.fx.burst(HIVE.x, HIVE.y - 20, '#FFD166', 40, 300, 3.4, 0.9);
    g.fx.burst(HIVE.x, HIVE.y - 20, '#A3E635', 20, 240, 2.6, 0.8);
  }

  function dropLoad(g, sting) {
    var b = S.bee;
    S.load.forEach(function (p, i) {
      var a = Math.random() * TAU;
      S.drops.push({ x: b.x, y: b.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 80 - 60, col: p.col, t: 0 });
    });
    if (S.load.length) g.fx.text(b.x, b.y - 36, sting ? 'Stung! Load dropped' : 'Dropped', '#ff8fa3', 17);
    S.load = [];
  }

  function placeWasp(w, dt) {
    var px = w.x, py = w.y;
    if (w.kind === 'line') {
      w.u += dt * w.speed / Math.hypot(w.bx - w.ax, w.by - w.ay);
      var ph = w.u % 2, t = ph < 1 ? ph : 2 - ph;
      t = t * t * (3 - 2 * t) * 0.18 + t * 0.82;
      w.x = w.ax + (w.bx - w.ax) * t; w.y = w.ay + (w.by - w.ay) * t;
    } else {
      w.u += dt * w.speed * w.dir / 6;
      var a = w.u * TAU;
      w.x = w.cx + Math.cos(a) * w.rx; w.y = w.cy + Math.sin(a) * w.ry;
    }
    if (dt > 0 && Math.abs(w.x - px) > 0.05) w.face = w.x > px ? 1 : -1;
  }
  function updateWasps(g, dt) {
    var b = S.bee;
    for (var i = 0; i < S.wasps.length; i++) {
      var w = S.wasps[i];
      placeWasp(w, dt); w.flap += dt * 45;
      var d = Math.hypot(b.x - w.x, b.y - w.y);
      if (d < 70 && S.load.length && clock - S.lastWarn > 1.2) { S.lastWarn = clock; snd.buzzNear(); }
      if (d < BEE_R + 12 && b.inv <= 0) {
        b.inv = 1.6; b.stun = 0.45; S.stings++;
        var nx = (b.x - w.x) / (d || 1), ny = (b.y - w.y) / (d || 1);
        b.vx = nx * 380; b.vy = ny * 380;
        var had = S.load.length;
        dropLoad(g, true);
        g.sfx('hurt'); g.buzz(60);
        g.fx.shake(had ? 9 : 5, 0.3); g.fx.hitstop(0.06);
        g.fx.burst(b.x, b.y, '#ff8fa3', 16, 220, 3, 0.5);
        if (!had) g.fx.text(b.x, b.y - 32, 'Ouch!', '#ff8fa3', 16);
        g.fx.flash('#ff4f7b', had ? 0.25 : 0.12);
      }
    }
  }
  function updateWebs(g, dt) {
    var b = S.bee;
    for (var i = 0; i < S.webs.length; i++) {
      var w = S.webs[i];
      if (w.torn > 0) { w.torn -= dt; if (w.torn <= 0) w.grow = 0.5; continue; }
      if (w.grow > 0) { w.grow -= dt; continue; }
      if (Math.hypot(b.x - w.x, b.y - w.y) < w.r + BEE_R - 4 && b.stuck <= 0) {
        b.stuck = 0.95; b.vx *= 0.2; b.vy *= 0.2; w.torn = 7;
        snd.web(); g.fx.ring(w.x, w.y, '#dfe6ff', 40, 0.4); g.fx.text(b.x, b.y - 32, 'Stuck!', '#dfe6ff', 15);
        g.buzz(30);
      }
    }
  }
  function inRain(x, y) {
    var r = S.rain;
    return !!r && Math.abs(x - r.x) < r.w / 2 && y > r.y - 20 && y < r.y + 200;
  }
  function updateRain(g, dt) {
    var r = S.rain; if (!r) return;
    r.x += r.dir * r.speed * dt;
    if (r.x > W - 70) { r.x = W - 70; r.dir = -1; }
    if (r.x < 70) { r.x = 70; r.dir = 1; }
    if (r.drops.length < 40) for (var k = 0; k < 2; k++) r.drops.push({ x: r.x + (Math.random() - 0.5) * r.w, y: r.y + Math.random() * 20, v: 260 + Math.random() * 120 });
    for (var i = r.drops.length - 1; i >= 0; i--) {
      var d = r.drops[i]; d.y += d.v * dt; d.x += r.dir * r.speed * dt;
      if (d.y > r.y + 200) r.drops.splice(i, 1);
    }
    var inside = inRain(S.bee.x, S.bee.y);
    if (inside && !S.wasInRain) { g.sfx('whoosh'); }
    S.wasInRain = inside;
  }
  function updateRival(g, dt) {
    var R = S.rival; if (!R) return;
    R.wing += dt * 40;
    var b = S.bee, sp = 125;
    function flyTo(x, y, s) {
      var dx = x - R.x, dy = y - R.y, d = Math.hypot(dx, dy);
      if (d < 3) { R.x = x; R.y = y; return true; }
      var m = Math.min(d, s * dt); R.x += dx / d * m; R.y += dy / d * m;
      if (Math.abs(dx) > 1) R.face = dx > 0 ? 1 : -1;
      return false;
    }
    if (R.st === 'out') {
      R.t -= dt;
      if (R.t <= 0) {
        var cands = S.flowers.filter(function (f) { return f.ready && (!S.target || S.target.f !== f) && Math.hypot(f.x - b.x, f.y - b.y) > 90; });
        if (cands.length) {
          R.f = cands[Math.floor(S.rivRng() * cands.length)];
          var side = S.rivRng() < 0.5 ? -30 : W + 30;
          R.x = side; R.y = C(R.f.y + S.rivRng.range(-80, 80), 120, 470); R.ex = side; R.ey = R.y;
          R.st = 'seek';
        } else R.t = 1;
      }
      return;
    }
    if (R.st === 'seek') {
      if (!R.f.ready) { R.st = 'leave'; }
      else if (flyTo(R.f.x, R.f.y - 4, sp)) { R.st = 'take'; R.t = 0.9; }
    } else if (R.st === 'take') {
      R.t -= dt;
      R.x = R.f.x + Math.sin(clock * 9) * 3;
      if (!R.f.ready) R.st = 'leave';
      else if (R.t <= 0) { R.f.ready = false; R.f.regrow = 6; R.carry = R.f.col; R.st = 'leave'; snd.steal(); g.fx.burst(R.f.x, R.f.y, COL[R.f.col].c, 8, 100, 2, 0.4); g.fx.text(R.f.x, R.f.y - 28, 'Stolen!', '#ff8fa3', 14); }
    } else if (R.st === 'leave' || R.st === 'flee') {
      var fled = R.st === 'flee';
      if (flyTo(R.ex, R.ey, fled ? 330 : sp)) { R.st = 'out'; R.carry = false; R.t = fled ? 7 : S.rivRng.range(4, 6.5); R.f = null; R.x = -40; }
    }
    if ((R.st === 'seek' || R.st === 'take' || R.st === 'leave') && Math.hypot(b.x - R.x, b.y - R.y) < 26 && b.stun <= 0) {
      R.st = 'flee'; R.ex = R.x < W / 2 ? -40 : W + 40; R.ey = R.y - 60;
      if (R.carry) { S.drops.push({ x: R.x, y: R.y, vx: 0, vy: -60, col: R.carry, t: 0 }); }
      R.carry = false; R.f = null;
      g.addScore(25); snd.shoo();
      g.fx.text(R.x, R.y - 30, 'Shoo! +25', '#A3E635', 16);
      g.fx.burst(R.x, R.y, '#ff6b8b', 12, 180, 2.4, 0.4);
      R.t = 7;
    }
  }
  function updateFlyers(g, dt) {
    for (var i = S.flyers.length - 1; i >= 0; i--) {
      var f = S.flyers[i]; f.t += dt;
      if (f.t > 0.7) S.flyers.splice(i, 1);
    }
    for (i = S.drops.length - 1; i >= 0; i--) {
      var d = S.drops[i]; d.t += dt; d.vy += 300 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.t > 0.9) S.drops.splice(i, 1);
    }
  }
  function burstConfetti(n) {
    var cols = ['#FFD166', '#F472B6', '#35D9F2', '#A3E635', '#B28CFF'];
    for (var i = 0; i < (n || 70); i++) S.confetti.push({ x: Math.random() * W, y: -10 - Math.random() * 200, vx: (Math.random() - 0.5) * 60, vy: 80 + Math.random() * 120, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 10, c: cols[i % cols.length], t: 0 });
    if (S.confetti.length > 220) S.confetti.splice(0, S.confetti.length - 220);
  }
  function updateConfetti(dt) {
    for (var i = S.confetti.length - 1; i >= 0; i--) {
      var c = S.confetti[i]; c.t += dt; c.x += c.vx * dt + Math.sin(c.t * 3 + c.r) * 20 * dt; c.y += c.vy * dt; c.r += c.vr * dt;
      if (c.y > H + 20) S.confetti.splice(i, 1);
    }
  }

  /* ---------- drawing ---------- */
  function buildGround() {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0f22'); gr.addColorStop(0.45, '#0c1626'); gr.addColorStop(1, '#0a1a1c');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var r = TA.rng(4242);
    /* soft clover patches */
    for (var i = 0; i < 22; i++) {
      var px = r() * W, py = 90 + r() * (H - 90), rr = 30 + r() * 70;
      var pg = x.createRadialGradient(px, py, 0, px, py, rr);
      pg.addColorStop(0, r() < 0.5 ? 'rgba(77,141,255,0.07)' : 'rgba(163,230,53,0.05)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = pg; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    /* grass tufts */
    x.lineCap = 'round';
    for (i = 0; i < 260; i++) {
      var gx = r() * W, gy = 80 + r() * (H - 80), hgt = 4 + r() * 9 * (0.4 + gy / H);
      x.strokeStyle = r() < 0.75 ? 'rgba(80,140,120,' + (0.12 + r() * 0.16) + ')' : 'rgba(139,92,246,' + (0.12 + r() * 0.12) + ')';
      x.lineWidth = 1.2;
      for (var k = -1; k <= 1; k++) { x.beginPath(); x.moveTo(gx + k * 2, gy); x.quadraticCurveTo(gx + k * 3, gy - hgt * 0.6, gx + k * 5 + (r() - 0.5) * 3, gy - hgt); x.stroke(); }
    }
    /* pebbles */
    for (i = 0; i < 26; i++) {
      var sx = r() * W, sy = 100 + r() * (H - 100);
      x.fillStyle = 'rgba(120,130,170,0.10)';
      x.beginPath(); x.ellipse(sx, sy, 3 + r() * 5, 2 + r() * 3, 0, 0, TAU); x.fill();
    }
    /* garden path from the hive */
    x.strokeStyle = 'rgba(255,209,102,0.05)'; x.lineWidth = 46;
    x.beginPath(); x.moveTo(HIVE.x, H + 20); x.quadraticCurveTo(HIVE.x - 20, HIVE.y + 30, HIVE.x, HIVE.y); x.stroke();
    return c;
  }
  function skyTint() {
    /* morning violet -> day blue -> dusk rose -> night */
    var f = S && S.D ? C(S.dayT / S.D.len, 0, 1) : 0.2;
    var stops = [[0, [139, 92, 246, 0.10]], [0.35, [77, 141, 255, 0.07]], [0.7, [244, 114, 182, 0.10]], [1, [8, 10, 18, 0.35]]];
    for (var i = 0; i < stops.length - 1; i++) {
      if (f <= stops[i + 1][0]) {
        var a = stops[i], b = stops[i + 1], t = (f - a[0]) / (b[0] - a[0]);
        return 'rgba(' + Math.round(TA.lerp(a[1][0], b[1][0], t)) + ',' + Math.round(TA.lerp(a[1][1], b[1][1], t)) + ',' + Math.round(TA.lerp(a[1][2], b[1][2], t)) + ',' + TA.lerp(a[1][3], b[1][3], t).toFixed(3) + ')';
      }
    }
    return 'rgba(8,10,18,0.35)';
  }

  function draw(g, ctx) {
    if (!groundCache) groundCache = buildGround();
    ctx.drawImage(groundCache, 0, 0);
    if (!S) return;
    var f = S.D ? C(S.dayT / S.D.len, 0, 1) : 0;
    /* sun light sweeping across the garden */
    var sx = TA.lerp(-40, W + 40, f), sy = 60 + Math.sin(f * Math.PI) * -10;
    glow(ctx, sx, sy + 40, 260, f < 0.7 ? '#4D8DFF' : '#F472B6', 0.18);
    ctx.fillStyle = skyTint(); ctx.fillRect(0, 0, W, H);
    if (S.D && S.D.festival || S.won) drawFestivalLights(ctx);
    /* drifting motes / fireflies (more at dusk) */
    var night = f > 0.6 ? (f - 0.6) / 0.4 : 0;
    for (var i = 0; i < S.motes.length; i++) {
      var m = S.motes[i], a = 0.18 + 0.5 * night * (0.5 + 0.5 * Math.sin(m.p * 3));
      ctx.fillStyle = night > 0.2 && i % 3 === 0 ? 'rgba(163,230,53,' + a + ')' : 'rgba(220,230,255,' + (a * 0.6) + ')';
      ctx.beginPath(); ctx.arc(m.x, m.y, 1 + m.s * 0.6, 0, TAU); ctx.fill();
    }
    drawRainShadow(ctx);
    drawWaspPaths(ctx);
    S.webs.forEach(function (w) { drawWeb(ctx, w); });
    drawHive(g, ctx);
    var list = S.flowers.slice().sort(function (a, b) { return a.y - b.y; });
    var need = nextNeeded();
    list.forEach(function (fl) { drawFlower(ctx, fl, need); });
    drawGuide(ctx, need);
    if (S.target && S.phase === 'play') drawTarget(ctx);
    S.drops.forEach(function (d) { ctx.globalAlpha = C(1 - d.t / 0.9, 0, 1); drawPollenBall(ctx, d.x, d.y, 6, d.col); ctx.globalAlpha = 1; });
    if (S.rival) drawRival(ctx, S.rival);
    S.wasps.forEach(function (w) { drawWasp(ctx, w); });
    drawBee(ctx, S.bee);
    drawRainCloud(ctx);
    drawFlyers(ctx);
    if (S.confetti.length) drawConfetti(ctx);
  }

  function drawFestivalLights(ctx) {
    /* strings of lanterns across the top of the garden */
    for (var row = 0; row < 1; row++) {
      var y0 = 120, sag = 18;
      ctx.strokeStyle = 'rgba(255,209,102,0.25)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, y0); ctx.quadraticCurveTo(W / 2, y0 + sag * 2, W, y0); ctx.stroke();
      var cols = ['#FFD166', '#F472B6', '#35D9F2', '#A3E635'];
      for (var i = 1; i < 12; i++) {
        var t = i / 12, x = t * W, y = y0 + 4 * sag * t * (1 - t) * 1.0 + 2;
        var c = cols[(i + row) % 4], pulse = 0.6 + 0.4 * Math.sin(clock * 3 + i);
        glow(ctx, x, y + 6, 16, c, 0.35 * pulse);
        ctx.fillStyle = c; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(x, y + 6, 4, 5.5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
  }

  function petals(ctx, x, y, n, len, wid, rot, color, pointy) {
    ctx.fillStyle = color;
    for (var i = 0; i < n; i++) {
      var a = rot + i / n * TAU;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath();
      if (pointy) { ctx.moveTo(0, 0); ctx.quadraticCurveTo(wid, len * 0.45, 0, len); ctx.quadraticCurveTo(-wid, len * 0.45, 0, 0); }
      else ctx.ellipse(0, len * 0.55, wid, len * 0.55, 0, 0, TAU);
      ctx.fill(); ctx.restore();
    }
  }
  function bloomIcon(ctx, col, x, y, r, dim) {
    var c = COL[col].c, d = COL[col].d;
    ctx.globalAlpha = dim ? 0.35 : 1;
    if (col === 'pink') { petals(ctx, x, y, 5, r * 1.05, r * 0.5, clock * 0.2, c); ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(x, y, r * 0.34, 0, TAU); ctx.fill(); }
    else if (col === 'gold') { petals(ctx, x, y, 10, r * 1.1, r * 0.22, 0.1, c, true); ctx.fillStyle = '#7a4a12'; ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,209,102,0.5)'; ctx.beginPath(); ctx.arc(x, y, r * 0.2, 0, TAU); ctx.fill(); }
    else if (col === 'cyan') {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(x - r * 0.85, y - r * 0.55); ctx.quadraticCurveTo(x - r * 0.95, y + r * 0.8, x, y + r * 0.85); ctx.quadraticCurveTo(x + r * 0.95, y + r * 0.8, x + r * 0.85, y - r * 0.55);
      ctx.lineTo(x + r * 0.42, y - r * 0.15); ctx.lineTo(x, y - r * 0.75); ctx.lineTo(x - r * 0.42, y - r * 0.15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = d; ctx.beginPath(); ctx.ellipse(x, y + r * 0.1, r * 0.25, r * 0.45, 0, 0, TAU); ctx.fill();
    } else { petals(ctx, x, y, 6, r * 1.15, r * 0.34, -Math.PI / 2, c, true); ctx.fillStyle = '#efe6ff'; ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function drawPollenBall(ctx, x, y, r, col) {
    glow(ctx, x, y, r * 2.6, COL[col].c, 0.55);
    ctx.fillStyle = COL[col].c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU); ctx.fill();
  }

  function drawFlower(ctx, f, need) {
    var closed = f.night && !S.nightOpen;
    var sw = Math.sin(clock * 1.6 + f.sway) * 2.5;
    var hx = f.x + sw, hy = f.y;
    /* stem and leaves */
    ctx.strokeStyle = 'rgba(110,190,140,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x, f.y + 34); ctx.quadraticCurveTo(f.x - 2, f.y + 16, hx, hy + 6); ctx.stroke();
    ctx.fillStyle = 'rgba(90,170,120,0.55)';
    ctx.beginPath(); ctx.ellipse(f.x - 8, f.y + 24, 8, 3.5, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(f.x + 8, f.y + 28, 7, 3, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 35, 12, 3.5, 0, 0, TAU); ctx.fill();
    if (closed) {
      /* a shut bud that hints at what will open */
      ctx.fillStyle = COL.violet.d;
      ctx.beginPath(); ctx.moveTo(hx, hy - 14); ctx.quadraticCurveTo(hx + 9, hy, hx, hy + 8); ctx.quadraticCurveTo(hx - 9, hy, hx, hy - 14); ctx.fill();
      ctx.strokeStyle = 'rgba(178,140,255,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(clock * 2 + f.sway); TA.text(ctx, '☾', hx, hy - 24, 12, '#B28CFF'); ctx.globalAlpha = 1;
      return;
    }
    var c = COL[f.col].c;
    var r = 17 * (0.6 + 0.4 * f.bloom) * (f.pop > 0 ? 1 + f.pop * 0.5 : 1);
    var wanted = f.ready && need === f.col;
    if (f.ready) glow(ctx, hx, hy, wanted ? 46 + Math.sin(clock * 5) * 4 : 34, c, wanted ? 0.75 : 0.45);
    bloomIcon(ctx, f.col, hx, hy, r, !f.ready);
    if (f.ready) {
      /* pollen dots */
      for (var i = 0; i < 4; i++) {
        var a = clock * 1.4 + i * TAU / 4 + f.sway;
        ctx.fillStyle = i % 2 ? '#fff6d6' : c;
        ctx.beginPath(); ctx.arc(hx + Math.cos(a) * (r + 6), hy + Math.sin(a) * (r + 6) * 0.7, 1.8, 0, TAU); ctx.fill();
      }
      if (f.dwell > 0) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(hx, hy, r + 10, -Math.PI / 2, -Math.PI / 2 + TAU * C(f.dwell / DWELL, 0, 1)); ctx.stroke();
      }
      if (wanted) {
        ctx.strokeStyle = hexA(c, 0.8); ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.arc(hx, hy, r + 14 + Math.sin(clock * 5) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      if (f.night) { ctx.fillStyle = '#efe6ff'; TA.text(ctx, '×2', hx + 20, hy - 18, 11, '#efe6ff'); }
    } else {
      var tot = f.night ? 7 : f.col ? 5.5 : 5.5, frac = 1 - C(f.regrow / tot, 0, 1);
      ctx.strokeStyle = hexA(c, 0.55); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(hx, hy, r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
    }
  }

  function drawHive(g, ctx) {
    var x = HIVE.x, y = HIVE.y, carrying = S.load.length > 0 && S.phase === 'play';
    var pulse = carrying ? 0.6 + 0.4 * Math.sin(clock * 6) : 0.5;
    glow(ctx, x, y - 6, 90, '#FFD166', 0.35 * pulse + 0.15);
    /* stump */
    ctx.fillStyle = '#2a1c2e'; TA.rrect(ctx, x - 40, y + 26, 80, 30, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y + 28, 40, 7, 0, 0, TAU); ctx.stroke();
    /* skep: stacked rounded rings */
    var rings = 5;
    for (var i = 0; i < rings; i++) {
      var t = i / (rings - 1), rw = 44 - t * t * 22, ry = y + 22 - i * 13;
      var gr = ctx.createLinearGradient(x - rw, ry, x + rw, ry);
      gr.addColorStop(0, '#8a5a12'); gr.addColorStop(0.45, '#FFD166'); gr.addColorStop(1, '#a8701a');
      ctx.fillStyle = gr;
      TA.rrect(ctx, x - rw, ry - 8, rw * 2, 15, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(80,40,0,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.arc(x, y - 44, 10, Math.PI, 0); ctx.fill();
    /* door */
    ctx.fillStyle = '#1a0e14'; ctx.beginPath(); ctx.ellipse(x, y + 12, 11, 9, 0, Math.PI, 0); ctx.lineTo(x + 11, y + 18); ctx.lineTo(x - 11, y + 18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,' + (0.3 + 0.5 * pulse) + ')'; ctx.lineWidth = 2; ctx.stroke();
    if (S.D && S.D.festival || S.won) {
      /* the queen's crown on top */
      ctx.fillStyle = '#FFD166'; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - 12, y - 50); ctx.lineTo(x - 12, y - 62); ctx.lineTo(x - 6, y - 55); ctx.lineTo(x, y - 66); ctx.lineTo(x + 6, y - 55); ctx.lineTo(x + 12, y - 62); ctx.lineTo(x + 12, y - 50); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    /* honey meter around the hive */
    if (S.D) {
      var frac = C(S.honey / S.D.goal, 0, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y - 8, 58, Math.PI * 0.8, Math.PI * 2.2); ctx.stroke();
      ctx.strokeStyle = '#FFD166'; ctx.beginPath(); ctx.arc(x, y - 8, 58, Math.PI * 0.8, Math.PI * 0.8 + Math.PI * 1.4 * frac); ctx.stroke();
    }
    if (carrying) {
      ctx.globalAlpha = 0.5 + 0.5 * pulse;
      TA.text(ctx, 'Bring it home', x, y + 72 > H - 8 ? y - 82 : y + 72, 13, '#FFD166', 'center', '800');
      ctx.globalAlpha = 1;
    }
  }

  function drawGuide(ctx, need) {
    /* first runs, day 1: point at what to do next */
    if (!(S.day === 1 && S.phase === 'play' && (S.newbie || S.dayT < 6) && S.ordersTotal < 1)) return;
    if (S.load.length) return;
    var b = S.bee, best = null, bd = 1e9;
    S.flowers.forEach(function (f) { if (f.ready && f.col === need) { var d = Math.hypot(f.x - b.x, f.y - b.y); if (d < bd) { bd = d; best = f; } } });
    if (!best) return;
    var bob = Math.sin(clock * 6) * 5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(best.x, best.y - 30 + bob); ctx.lineTo(best.x - 9, best.y - 44 + bob); ctx.lineTo(best.x + 9, best.y - 44 + bob); ctx.closePath(); ctx.fill();
    TA.text(ctx, 'Touch the ' + COL[need].name + ' flower', best.x < 120 ? 120 : best.x > 360 ? 360 : best.x, best.y - 56 + bob, 14, '#ffffff', 'center', '800');
  }
  function drawTarget(ctx) {
    var t = S.target, b = S.bee;
    if (Math.hypot(t.x - b.x, t.y - b.y) < 10) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 6]);
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.setLineDash([]);
    if (!t.f && !t.hive) { ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(t.x, t.y, 7, 0, TAU); ctx.stroke(); }
  }
  function drawWaspPaths(ctx) {
    ctx.save(); ctx.setLineDash([3, 7]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,107,107,0.28)';
    S.wasps.forEach(function (w) {
      ctx.beginPath();
      if (w.kind === 'line') { ctx.moveTo(w.ax, w.ay); ctx.lineTo(w.bx, w.by); }
      else ctx.ellipse(w.cx, w.cy, w.rx, w.ry, 0, 0, TAU);
      ctx.stroke();
    });
    ctx.restore();
  }
  function drawWasp(ctx, w) {
    var x = w.x, y = w.y + Math.sin(clock * 8 + w.flap) * 1.5;
    glow(ctx, x, y, 34, '#ff6b6b', 0.4);
    ctx.save(); ctx.translate(x, y); ctx.scale(w.face, 1);
    /* wings */
    var fl = Math.abs(Math.sin(w.flap));
    ctx.fillStyle = 'rgba(220,235,255,0.45)';
    ctx.beginPath(); ctx.ellipse(-2, -10, 7, 11 * (0.4 + fl * 0.6), -0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, -9, 5, 8 * (0.4 + fl * 0.6), 0.3, 0, TAU); ctx.fill();
    /* abdomen with stripes, pointed */
    ctx.fillStyle = '#FFA53D';
    ctx.beginPath(); ctx.moveTo(-20, 3); ctx.quadraticCurveTo(-10, -9, 0, -3); ctx.quadraticCurveTo(-6, 10, -20, 3); ctx.fill();
    ctx.strokeStyle = '#1a0e14'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(-8, 6); ctx.moveTo(-12, -5); ctx.lineTo(-14, 6); ctx.stroke();
    ctx.fillStyle = '#ff4f7b'; ctx.beginPath(); ctx.moveTo(-20, 2); ctx.lineTo(-27, 4); ctx.lineTo(-20, 5); ctx.fill();
    /* thorax + head */
    ctx.fillStyle = '#e0602a'; ctx.beginPath(); ctx.ellipse(3, -2, 5, 4.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFA53D'; ctx.beginPath(); ctx.arc(10, -3, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a0e14'; ctx.beginPath(); ctx.arc(12, -4, 1.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1a0e14'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(13, -6.5); ctx.stroke(); /* angry brow */
    ctx.restore();
  }
  function drawWeb(ctx, w) {
    var a = w.torn > 0 ? 0.12 : w.grow > 0 ? 0.5 - w.grow : 0.75;
    if (a <= 0) return;
    ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.rot);
    ctx.globalAlpha = a; ctx.strokeStyle = '#dfe6ff'; ctx.lineWidth = 1;
    for (var i = 0; i < 8; i++) { var an = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an) * w.r * 1.15, Math.sin(an) * w.r * 1.15); ctx.stroke(); }
    for (var k = 1; k <= 4; k++) {
      ctx.beginPath();
      for (i = 0; i <= 8; i++) { var an2 = i / 8 * TAU, rr = w.r * k / 4 * (i % 2 ? 0.92 : 1); if (i) ctx.lineTo(Math.cos(an2) * rr, Math.sin(an2) * rr); else ctx.moveTo(Math.cos(an2) * rr, Math.sin(an2) * rr); }
      ctx.stroke();
    }
    if (w.torn <= 0) {
      /* tiny spider */
      ctx.fillStyle = '#B28CFF'; ctx.beginPath(); ctx.arc(w.r * 0.35, -w.r * 0.2, 3.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#B28CFF';
      for (i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(w.r * 0.35, -w.r * 0.2); ctx.lineTo(w.r * 0.35 + (i < 2 ? -6 : 6), -w.r * 0.2 + (i % 2 ? -4 : 4)); ctx.stroke(); }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  function drawRainShadow(ctx) {
    var r = S.rain; if (!r) return;
    var gr = ctx.createLinearGradient(0, r.y, 0, r.y + 200);
    gr.addColorStop(0, 'rgba(77,141,255,0.16)'); gr.addColorStop(1, 'rgba(77,141,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(r.x - r.w / 2, r.y, r.w, 200);
  }
  function drawRainCloud(ctx) {
    var r = S.rain; if (!r) return;
    ctx.strokeStyle = 'rgba(140,190,255,0.55)'; ctx.lineWidth = 1.4;
    r.drops.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 1, d.y + 8); ctx.stroke(); });
    var x = r.x, y = r.y;
    glow(ctx, x, y, 110, '#4D8DFF', 0.25);
    ctx.fillStyle = 'rgba(70,86,140,0.92)';
    [[-50, 4, 26], [-22, -10, 32], [12, -14, 34], [44, 0, 26], [0, 8, 30]].forEach(function (p) { ctx.beginPath(); ctx.arc(x + p[0], y + p[1], p[2], 0, TAU); ctx.fill(); });
    ctx.fillStyle = 'rgba(150,170,230,0.35)';
    [[-22, -18, 18], [12, -24, 20]].forEach(function (p) { ctx.beginPath(); ctx.arc(x + p[0], y + p[1], p[2], 0, TAU); ctx.fill(); });
    if (inRain(S.bee.x, S.bee.y) && S.phase === 'play') TA.text(ctx, 'Slow', S.bee.x, S.bee.y + 26, 11, '#9cc2ff', 'center', '800');
  }
  function drawRival(ctx, R) {
    if (R.st === 'out') return;
    drawBeeBody(ctx, R.x, R.y, R.face, R.wing, '#ff6b8b', '#4a1530', true, 0);
    if (R.carry) drawPollenBall(ctx, R.x - R.face * 4, R.y + 13, 4.5, R.carry);
  }
  function drawBee(ctx, b) {
    var blink = b.inv > 0 && Math.floor(b.inv * 12) % 2 === 0;
    /* trail */
    for (var i = 0; i < b.trail.length; i++) {
      var p = b.trail[i], a = i / b.trail.length;
      ctx.fillStyle = 'rgba(255,209,102,' + (a * 0.18) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2 + a * 3, 0, TAU); ctx.fill();
    }
    if (blink) ctx.globalAlpha = 0.45;
    glow(ctx, b.x, b.y, 40, '#FFD166', 0.45);
    drawBeeBody(ctx, b.x, b.y + Math.sin(clock * 7) * 1.5, b.face, b.wing, '#FFD166', '#161221', false, b.tilt);
    ctx.globalAlpha = 1;
    if (b.stuck > 0) {
      ctx.strokeStyle = 'rgba(223,230,255,0.8)'; ctx.lineWidth = 1;
      for (i = 0; i < 6; i++) { var an = i / 6 * TAU + clock * 2; ctx.beginPath(); ctx.moveTo(b.x + Math.cos(an) * 6, b.y + Math.sin(an) * 6); ctx.lineTo(b.x + Math.cos(an) * 20, b.y + Math.sin(an) * 20); ctx.stroke(); }
    }
    /* carried pollen: a little chain of balls, oldest first */
    var n = S.load.length;
    for (i = 0; i < n; i++) {
      var ang = Math.PI / 2 + (i - (n - 1) / 2) * 0.42;
      var px = b.x + Math.cos(ang) * 22 - b.face * 2, py = b.y + Math.sin(ang) * 14 + 10;
      drawPollenBall(ctx, px, py, 5.4, S.load[i].col);
    }
    if (n >= 2) TA.text(ctx, 'x' + loadMult(n).toFixed(2).replace(/0$/, ''), b.x + b.face * -26, b.y - 22, Math.round(12 + (S.loadPop > 0 ? S.loadPop * 16 : 0)), n >= CAP ? '#A3E635' : '#FFD166', 'center', '900');
  }
  function drawBeeBody(ctx, x, y, face, wing, body, stripe, rival, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || 0); ctx.scale(face, 1);
    var fl = Math.abs(Math.sin(wing));
    ctx.fillStyle = 'rgba(220,240,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-3, -11, 7, 12 * (0.35 + fl * 0.65), -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, -10, 5.5, 9 * (0.35 + fl * 0.65), 0.35, 0, TAU); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 10.5, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 14, 10.5, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = stripe; ctx.fillRect(-7, -12, 4, 24); ctx.fillRect(1, -12, 4, 24);
    ctx.restore();
    ctx.fillStyle = stripe; ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-19, 0); ctx.lineTo(-13, 2.5); ctx.fill();
    /* face */
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(8, -2.5, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#161221'; ctx.beginPath(); ctx.arc(9, -2.5, 1.8, 0, TAU); ctx.fill();
    if (rival) { ctx.strokeStyle = '#161221'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(5, -7.5); ctx.lineTo(11, -5); ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(244,114,182,0.6)'; ctx.beginPath(); ctx.arc(9, 3, 2, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = stripe; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(9, -8); ctx.quadraticCurveTo(12, -15, 16, -15); ctx.stroke();
    ctx.fillStyle = stripe; ctx.beginPath(); ctx.arc(16, -15, 1.8, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawFlyers(ctx) {
    S.flyers.forEach(function (f) {
      if (f.t < 0) return;
      var t = C(f.t / 0.6, 0, 1), tx, ty;
      if (f.hit) { var sp = slotPos(f.slot, S.flyOrderLen || 3); tx = sp.x; ty = sp.y; } else { tx = HIVE.x; ty = HIVE.y + 10; }
      var e = TA.ease(t), x = TA.lerp(f.x, tx, e), y = TA.lerp(f.y, ty, e) - Math.sin(t * Math.PI) * 40;
      ctx.globalAlpha = 1 - t * 0.6; drawPollenBall(ctx, x, y, 5, f.col); ctx.globalAlpha = 1;
    });
  }
  function slotPos(i, n) { var w = n * 34 + 160, x0 = W / 2 - w / 2; return { x: x0 + 76 + i * 34, y: 84 }; }
  function drawConfetti(ctx) {
    S.confetti.forEach(function (c) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    });
  }

  /* ---------- HUD and cards ---------- */
  function drawTop(g, ctx) {
    if (!S || !S.D) return;
    drawHud(g, ctx);
    drawCallout(ctx);
    if (S.phase === 'card') drawCard(ctx);
    if (S.phase === 'clear') drawClear(ctx);
    if (S.phase === 'crown') drawCrown(ctx);
    if (S.phase === 'sunset') {
      var a = C(S.phaseT / 1.2, 0, 1);
      ctx.fillStyle = 'rgba(30,8,24,' + (0.55 * a) + ')'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = a;
      TA.text(ctx, 'SUNSET', W / 2, 270, 40, '#F472B6');
      TA.text(ctx, S.honey + ' of ' + S.D.goal + ' honey', W / 2, 312, 18, '#ffe3f0', 'center', '700');
      ctx.globalAlpha = 1;
    }
  }
  function drawHud(g, ctx) {
    var D = S.D;
    ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fillRect(0, 0, W, 60);
    ctx.fillStyle = 'rgba(139,92,246,0.35)'; ctx.fillRect(0, 60, W, 1.5);
    TA.text(ctx, (D.encore ? 'ENCORE ' + (S.day - FINAL) : 'DAY ' + S.day + (S.day <= FINAL ? ' / ' + FINAL : '')), 14, 20, 15, D.festival ? '#FFD166' : '#dfe6ff', 'left', '900');
    TA.text(ctx, D.name, 14, 42, 12, '#9aa3c7', 'left', '700');
    /* honey bar */
    var bx = 150, bw = 200, by = 14, frac = C(S.honey / D.goal, 0, 1);
    TA.rrect(ctx, bx, by, bw, 18, 9); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    if (frac > 0) {
      TA.rrect(ctx, bx, by, Math.max(18, bw * frac), 18, 9);
      var hg = ctx.createLinearGradient(bx, 0, bx + bw, 0); hg.addColorStop(0, '#ffb347'); hg.addColorStop(1, '#FFD166');
      ctx.fillStyle = hg; ctx.fill();
    }
    ctx.save(); ctx.font = '900 12px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,10,0,0.85)';
    var ht = S.honey + ' / ' + D.goal + ' honey'; ctx.strokeText(ht, bx + bw / 2, by + 9.5); ctx.fillStyle = '#ffffff'; ctx.fillText(ht, bx + bw / 2, by + 9.5); ctx.restore();
    /* sun dial */
    var left = Math.max(0, D.len - S.dayT), lf = left / D.len, cx = W - 34, cy = 30, low = left <= 10 && S.phase === 'play';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, TAU); ctx.stroke();
    ctx.strokeStyle = low ? (Math.floor(clock * 4) % 2 ? '#ff4f7b' : '#F472B6') : lf > 0.3 ? '#FFD166' : '#F472B6';
    ctx.beginPath(); ctx.arc(cx, cy, 20, -Math.PI / 2, -Math.PI / 2 + TAU * lf); ctx.stroke();
    TA.text(ctx, String(Math.ceil(left)), cx, cy + 1, low ? 16 : 14, low ? '#ff8fa3' : '#ffffff', 'center', '900');
    TA.text(ctx, 'sunset', cx - 40, 48, 10, '#9aa3c7', 'right', '700');
    /* order strip */
    var o = S.order, n = o.list.length; S.flyOrderLen = n;
    var w = n * 34 + 160, x0 = W / 2 - w / 2; S.stripX = x0;
    TA.rrect(ctx, x0, 68, w, 32, 16); ctx.fillStyle = o.royal ? 'rgba(60,40,10,0.82)' : 'rgba(17,21,34,0.82)'; ctx.fill();
    ctx.strokeStyle = o.royal ? 'rgba(255,209,102,0.6)' : 'rgba(139,92,246,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    TA.text(ctx, o.royal ? 'ROYAL' : 'ORDER', x0 + 34, 84, 11, o.royal ? '#FFD166' : '#b7a6ff', 'center', '900');
    var need = nextNeeded(), ahead = countMatchesAhead();
    for (var i = 0; i < n; i++) {
      var sp = slotPos(i, n), done = i < o.prog, inBag = i >= o.prog && i < o.prog + ahead, cur = o.list[i] === need && i === o.prog + ahead;
      if (cur) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sp.x, sp.y, 14 + Math.sin(clock * 6), 0, TAU); ctx.stroke(); }
      bloomIcon(ctx, o.list[i], sp.x, sp.y, 9.5, done);
      if (done) TA.text(ctx, '✓', sp.x, sp.y + 1, 14, '#A3E635', 'center', '900');
      else if (inBag) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sp.x + 9, sp.y + 9, 3, 0, TAU); ctx.fill(); }
    }
    var cm = comboMult();
    TA.text(ctx, 'COMBO x' + cm, x0 + w - 44, 84, 12, cm > 1 ? '#A3E635' : '#7a84ad', 'center', '900');
  }
  function drawCallout(ctx) {
    if (!S.callouts.length || S.phase !== 'play') return;
    var c = S.callouts[0], I = INTRO[c.key], a = C(c.t / 0.25, 0, 1) * C((c.dur - c.t) / 0.4, 0, 1);
    var y = 112 + (1 - TA.ease(C(c.t / 0.3, 0, 1))) * -20;
    ctx.globalAlpha = a;
    var two = wrapText(ctx, I.s, 0, 0, W - 48 - 70, 12, null) > 1, bh = two ? 66 : 54;
    TA.rrect(ctx, 24, y, W - 48, bh, 14); ctx.fillStyle = 'rgba(17,21,34,0.92)'; ctx.fill();
    ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 2; ctx.stroke();
    drawIntroIcon(ctx, c.key, 56, y + bh / 2);
    TA.text(ctx, I.t, 86, y + 17, 14, '#ffffff', 'left', '900');
    wrapText(ctx, I.s, 86, two ? y + 44 : y + 37, W - 48 - 70, 12, '#c9d6ff');
    ctx.globalAlpha = 1;
  }
  function wrapText(ctx, s, x, y, maxW, size, col) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = s.split(' '), line = '', lines = [];
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    lines.push(line);
    if (!col) return lines.length;
    var y0 = y - (lines.length - 1) * (size + 2) / 2;
    lines.forEach(function (l, i) { TA.text(ctx, l, x, y0 + i * (size + 2), size, col, 'left', '700'); });
  }
  function drawIntroIcon(ctx, key, x, y) {
    if (key === 'cyan') bloomIcon(ctx, 'cyan', x, y, 13);
    else if (key === 'night') bloomIcon(ctx, 'violet', x, y, 13);
    else if (key === 'wasp') drawWasp(ctx, { x: x + 6, y: y, face: 1, flap: clock * 40 });
    else if (key === 'web') drawWeb(ctx, { x: x, y: y, r: 16, torn: 0, grow: 0, rot: 0 });
    else if (key === 'rival') drawBeeBody(ctx, x, y, 1, clock * 40, '#ff6b8b', '#4a1530', true, 0);
    else if (key === 'rain') { ctx.fillStyle = 'rgba(90,110,170,1)'; ctx.beginPath(); ctx.arc(x - 8, y, 9, 0, TAU); ctx.arc(x + 4, y - 4, 11, 0, TAU); ctx.arc(x + 12, y + 2, 8, 0, TAU); ctx.fill(); }
    else if (key === 'festival') { ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.moveTo(x - 13, y + 8); ctx.lineTo(x - 13, y - 8); ctx.lineTo(x - 6, y); ctx.lineTo(x, y - 12); ctx.lineTo(x + 6, y); ctx.lineTo(x + 13, y - 8); ctx.lineTo(x + 13, y + 8); ctx.closePath(); ctx.fill(); }
    else if (key === 'load') { drawPollenBall(ctx, x - 8, y + 4, 5, 'pink'); drawPollenBall(ctx, x + 2, y - 4, 5, 'gold'); drawPollenBall(ctx, x + 10, y + 5, 5, 'cyan'); }
    else { TA.text(ctx, '✓', x, y, 24, '#A3E635'); }
  }
  function drawCard(ctx) {
    var t = S.phaseT, a = C(t * 3, 0, 1) * C((S.cardDur - t) / 0.3, 0, 1), D = S.D;
    ctx.fillStyle = 'rgba(4,5,12,' + (0.74 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var slide = (1 - TA.ease(t * 2.5)) * 30;
    TA.text(ctx, D.encore ? 'ENCORE DAY' : 'DAY ' + S.day + ' OF ' + FINAL, W / 2, 200 - slide, 15, '#dfe6ff', 'center', '800');
    TA.text(ctx, D.name.toUpperCase(), W / 2, 238, D.name.length > 14 ? 30 : 36, D.festival ? '#FFD166' : '#35D9F2', 'center', '900');
    TA.text(ctx, 'Goal: ' + D.goal + ' honey before sunset', W / 2, 278, 16, '#FFD166', 'center', '800');
    /* road to the festival */
    var y = 330, x0 = W / 2 - 3.5 * 44;
    for (var i = 0; i < FINAL; i++) {
      var x = x0 + i * 44, done = i + 1 < S.day, cur = i + 1 === S.day;
      if (i < FINAL - 1) { ctx.strokeStyle = done ? '#FFD166' : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 9, y); ctx.lineTo(x + 35, y); ctx.stroke(); }
      if (i === FINAL - 1) { drawIntroIcon(ctx, 'festival', x, y); if (cur) { ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 18 + Math.sin(clock * 6) * 2, 0, TAU); ctx.stroke(); } continue; }
      ctx.fillStyle = done ? '#FFD166' : cur ? '#ffffff' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(x, y, cur ? 9 : 7, 0, TAU); ctx.fill();
      if (cur) { ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14 + Math.sin(clock * 6) * 2, 0, TAU); ctx.stroke(); }
    }
    TA.text(ctx, 'Reach the Queen\'s Festival', W / 2, y + 32, 12, '#9aa3c7', 'center', '700');
    if (S.pendingIntro) {
      var I = INTRO[S.pendingIntro];
      drawIntroIcon(ctx, S.pendingIntro, W / 2 - 110, 420);
      TA.text(ctx, 'New: ' + I.t.toLowerCase().replace(/^./, function (m) { return m.toUpperCase(); }), W / 2 - 88, 420, 14, '#ffffff', 'left', '800');
    } else if (S.day === 1) {
      TA.text(ctx, 'Touch a flower, then fly the pollen home.', W / 2, 420, 14, '#ffffff', 'center', '700');
      TA.text(ctx, 'Colours the ORDER asks for give double honey.', W / 2, 444, 13, '#A3E635', 'center', '700');
    }
    ctx.globalAlpha = 1;
  }
  function drawClear(ctx) {
    var t = S.phaseT, a = C(t * 3, 0, 1) * C((S.clearDur - t) / 0.3, 0, 1), I = S.clearInfo;
    ctx.fillStyle = 'rgba(4,5,12,' + (0.5 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var sc = 1 + Math.max(0, 0.3 - t) * 1.2;
    TA.text(ctx, 'DAY ' + S.day + ' DONE!', W / 2, 220, Math.round(36 * sc), '#FFD166', 'center', '900');
    TA.text(ctx, 'Sun to spare: ' + Math.ceil(I.left) + ' s  +' + I.tb, W / 2, 266, 15, '#ffffff', 'center', '700');
    TA.text(ctx, 'Day bonus +' + I.db, W / 2, 290, 15, '#ffffff', 'center', '700');
    TA.text(ctx, S.day === FINAL - 1 ? 'Next: the Queen\'s Festival!' : S.day === FINAL ? 'The festival is a success...' : 'Next: ' + dayDef(S.day + 1).name, W / 2, 330, 14, '#35D9F2', 'center', '800');
    ctx.globalAlpha = 1;
  }
  function drawCrown(ctx) {
    var t = S.phaseT, a = C(t * 2, 0, 1) * C((S.crownDur - t) / 0.4, 0, 1);
    ctx.fillStyle = 'rgba(20,12,4,' + (0.55 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var bob = Math.sin(clock * 3) * 4;
    ctx.save(); ctx.translate(W / 2, 210 + bob); ctx.scale(3, 3); drawIntroIcon(ctx, 'festival', 0, 0); ctx.restore();
    glow(ctx, W / 2, 210, 120, '#FFD166', 0.4);
    TA.text(ctx, 'THE QUEEN IS CROWNED!', W / 2, 280, 26, '#FFD166', 'center', '900');
    TA.text(ctx, 'You beat the festival. +1500', W / 2, 314, 16, '#ffffff', 'center', '800');
    TA.text(ctx, 'Encore days go on for score.', W / 2, 342, 14, '#c9d6ff', 'center', '700');
    ctx.globalAlpha = 1;
    drawConfetti(ctx);
  }

  /* ---------- kit wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) window.__hive = function () { return S; };
  if (/[?&]debug\b/.test(location.search)) window.__hiveCore = { buildGarden: buildGarden, dayDef: dayDef, waspPathDist: waspPathDist, FINAL: FINAL, HIVE: HIVE, inRain: function (x, y) { return inRain(x, y); }, nextNeeded: function () { return nextNeeded(); }, loadMult: loadMult, jump: function (d) { startDay(TA.current, d); } };

  TA.run({
    slug: 'hive-run', width: W, height: H, maxScale: 1.25,
    coachAt: 0.21,
    waitForInput: true,
    coach: 'Touch where the bee should fly. Hover on flowers, then bring the pollen home.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Eight days to the Queen\'s Festival, then encore days for score.' },
      { id: 'daily', label: "Today's run", hint: 'Same gardens and orders for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 17,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      clock += dt;
      if (!S) return;
      updateAmbient(g, dt);
      /* the bee drifts lazily around the hive on the start screen */
      if (g.state() === 'ready') { S.bee.x = HIVE.x + Math.cos(clock * 0.9) * 80; S.bee.y = HIVE.y - 120 + Math.sin(clock * 1.8) * 30; S.bee.face = Math.sin(clock * 0.9) < 0 ? 1 : -1; }
    },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (S.phase !== 'play') { skipCard(g); return; }
      S.drag = true; setTarget(g, p, true);
    },
    move: function (g, p) {
      if (S.drag && g.ptr.down && S.phase === 'play') setTarget(g, p, false);
    },
    up: function (g, p) {
      if (S.drag && S.phase === 'play') setTarget(g, p, false);
      S.drag = false;
    },
    key: function (g, k) {
      if (S.phase !== 'play' && (k === 'Space' || k === 'Enter')) skipCard(g);
    }
  });
})();
