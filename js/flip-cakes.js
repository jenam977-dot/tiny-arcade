/* Griddle Glow — a pancake rush at a neon night café.
   Tap an empty spot on the griddle to pour batter. A ring around the spot
   fills as the underside browns: tap in the gold part of the ring to flip,
   then tap in the gold again to serve. The pancake flies to the customer
   whose order needs it most. The bright band at the end of the gold is
   "perfect golden": more points and a growing streak, but it sits right
   before the overdone part, and a burnt pancake costs a star. So does a raw
   one (tapping before the gold), and so does a customer who walks out.
   Seven days of a café week, each busier than the last, with one new thing
   at a time: perfect golden, blueberries, a second griddle, rush customers,
   giant pancakes, then the Festival Day. Beat it, then keep cooking in
   Encore days for score. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var DEBUG = /[?&]debug\b/.test(location.search), FAST = DEBUG && /[?&]fast\b/.test(location.search);

  /* ---------- layout ---------- */
  var HUD_H = 50, TICK_Y = 56, TICK_H = 66, HEAD_Y = 160, COUNTER_Y = 196, COUNTER_H = 32;
  var STRIP_Y = 234, STRIP_H = 40, G1_Y = 340, G2_Y = 476, SPOT_R = 46, HIT_R = 62;
  var SPOT_X = [72, 200, 328], BAR_Y = 556, BAR_H = 70;
  var WARM_X = [58, 116], WARM_Y = 254, WARM_LIFE = 16, OVER_T = 0.9, PERFECT_AT = 0.6;
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', bg: '#080A12', bg2: '#111522' };
  var LOOK_COLS = ['#8B5CF6', '#4D8DFF', '#35D9F2', '#F472B6', '#A3E635', '#FFB347', '#7DD3FC', '#C084FC'];

  /* ---------- the café week ---------- */
  //  c: seconds until the gold, G: length of the gold, pat: base patience, per: patience per pancake
  var DAYS = [
    { name: 'Monday', sub: 'A quiet morning', goal: 3, seats: 2, spots: 3, c: 2.5, G: 2.4, sizes: [1, 2], blue: 0, giant: 0, hurry: 0, pat: 26, per: 8, gap: [2.0, 3.5] },
    { name: 'Tuesday', sub: 'Regulars drop by', goal: 5, seats: 3, spots: 3, c: 2.4, G: 2.2, sizes: [1, 2, 2], blue: 0, giant: 0, hurry: 0, pat: 24, per: 7.5, gap: [2.0, 3.6], isNew: 'perfect' },
    { name: 'Wednesday', sub: 'Berry season', goal: 6, seats: 3, spots: 3, c: 2.3, G: 2.0, sizes: [1, 2, 2, 3], blue: 0.5, giant: 0, hurry: 0, pat: 24, per: 7.5, gap: [2.0, 3.4], isNew: 'blue' },
    { name: 'Thursday', sub: 'The lunch crowd', goal: 8, seats: 3, spots: 6, c: 2.2, G: 1.75, sizes: [2, 2, 3, 3], blue: 0.45, giant: 0, hurry: 0, pat: 18, per: 5.5, gap: [1.2, 2.2], isNew: 'griddle' },
    { name: 'Friday', sub: 'Everyone is in a hurry', goal: 9, seats: 3, spots: 6, c: 2.1, G: 1.6, sizes: [2, 2, 3, 3], blue: 0.45, giant: 0, hurry: 0.3, pat: 14, per: 4.5, gap: [1.1, 2.0], isNew: 'rush' },
    { name: 'Saturday', sub: 'Brunch is packed', goal: 10, seats: 3, spots: 6, c: 2.0, G: 1.5, sizes: [2, 3, 3, 3], blue: 0.4, giant: 0.2, hurry: 0.25, pat: 13, per: 4.5, gap: [1.0, 1.9], isNew: 'giant' },
    { name: 'Festival Day', sub: 'The whole town is here', goal: 12, seats: 3, spots: 6, c: 1.9, G: 1.4, sizes: [2, 3, 3, 4], blue: 0.45, giant: 0.2, hurry: 0.3, pat: 11, per: 3.8, gap: [0.9, 1.7], isNew: 'festival', festival: true }
  ];
  var FINAL = DAYS.length - 1;
  function dayDef(i) {
    if (i <= FINAL) return DAYS[i];
    var E = i - FINAL;
    return { name: 'Encore Day ' + E, sub: 'The after-party', goal: Math.min(20, 12 + E), seats: 3, spots: 6, c: Math.max(1.2, 1.85 - 0.1 * E), G: Math.max(0.8, 1.35 - 0.08 * E),
      sizes: E < 3 ? [2, 3, 3, 4] : [3, 3, 4, 4, 5], blue: 0.5, giant: 0.2, hurry: Math.min(0.6, 0.3 + 0.03 * E), pat: Math.max(2, 10 - 1.4 * E), per: Math.max(2, 3.8 - 0.25 * E), gap: [0.8, 1.4], festival: true, encore: true, over: Math.max(0.35, OVER_T - 0.09 * E) };
  }
  var NEWS = {
    perfect: { t: 'PERFECT GOLDEN', s: 'The bright band at the end of the gold scores triple and builds a streak. Wait too long and it burns.', icon: 'perfect' },
    blue: { t: 'NEW: BLUEBERRIES', s: 'Some orders want blueberry pancakes. Pick the blueberry batter at the bottom before you pour.', icon: 'blue' },
    griddle: { t: 'NEW: SECOND GRIDDLE', s: 'Three more spots open below. More pancakes at once, more to watch.', icon: 'griddle' },
    rush: { t: 'NEW: RUSH CUSTOMERS', s: 'Pink tickets with a bolt run out of patience fast, but tip double. Serve them first.', icon: 'rush' },
    giant: { t: 'NEW: GIANT PANCAKE', s: 'A giant order needs giant batter. It takes two spots side by side and cooks slower.', icon: 'giant' },
    festival: { t: 'FESTIVAL DAY', s: 'The last day of the week. Bigger stacks, faster griddles. Serve 12 orders to win.', icon: 'festival' }
  };

  /* ---------- sound ---------- */
  function sPour() { TA.tone({ noise: true, f: 500, f2: 1400, d: 0.22, v: 0.12 }); TA.tone({ f: 180, f2: 120, d: 0.18, type: 'sine', v: 0.12 }); }
  function sFlip() { TA.tone({ noise: true, f: 900, f2: 3200, d: 0.12, v: 0.09, hp: true }); TA.tone({ f: 330, f2: 660, d: 0.1, type: 'triangle', v: 0.12 }); }
  function sLand() { TA.tone({ noise: true, f: 2400, f2: 600, d: 0.16, v: 0.09 }); TA.tone({ f: 140, f2: 90, d: 0.08, type: 'sine', v: 0.14 }); }
  function sPerfect(n) { var f = TA.note(Math.min(12, 4 + n), 523); TA.tone({ f: f, d: 0.09, type: 'square', v: 0.09 }); TA.tone({ f: f * 1.5, d: 0.16, type: 'triangle', v: 0.1, at: 0.05 }); TA.tone({ noise: true, f: 7000, d: 0.08, v: 0.04, hp: true, at: 0.05 }); }
  function sServe() { TA.tone({ f: 620, f2: 940, d: 0.08, type: 'triangle', v: 0.13 }); }
  function sPlate() { TA.tone({ f: 1400, d: 0.05, type: 'sine', v: 0.08 }); TA.tone({ f: 2100, d: 0.07, type: 'sine', v: 0.05, at: 0.03 }); }
  function sOrder(big) { [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s + (big ? 2 : 0), 523), d: 0.16, type: 'triangle', v: 0.12, at: i * 0.06 }); }); TA.tone({ f: 2637, d: 0.3, type: 'sine', v: 0.05, at: 0.24 }); }
  function sBell() { TA.tone({ f: 1318, d: 0.4, type: 'sine', v: 0.08 }); TA.tone({ f: 1975, d: 0.3, type: 'sine', v: 0.04, at: 0.01 }); }
  function sBurn() { TA.sfx('hurt'); TA.tone({ noise: true, f: 3000, f2: 300, d: 0.5, v: 0.12 }); }
  function sNo() { TA.tone({ f: 220, f2: 180, d: 0.08, type: 'square', v: 0.07 }); }
  function sSelect() { TA.tone({ f: 700, f2: 1000, d: 0.06, type: 'triangle', v: 0.1 }); }
  var MUS = { t: 0, beat: -1 }, CHORDS = [130.81, 110, 87.31, 98];
  function music(raw) {
    var bl = S.festival ? 0.5 : 0.6;
    MUS.t += raw;
    var b = Math.floor(MUS.t / bl);
    if (b === MUS.beat) return;
    MUS.beat = b;
    if (TA.isMuted && TA.isMuted()) return;
    var root = CHORDS[Math.floor(b / 4) % 4], beat = b % 4, quiet = S.phase !== 'play' ? 0.5 : 1;
    if (beat === 0) { TA.tone({ f: root, d: 0.45, type: 'triangle', v: 0.05 * quiet }); TA.tone({ f: root * 2, d: 1.6, type: 'sine', v: 0.022 * quiet }); }
    if (beat === 2) TA.tone({ f: root * 1.5, d: 0.3, type: 'triangle', v: 0.03 * quiet });
    TA.tone({ f: root * [4, 5, 6, 5][beat], d: 0.16, type: 'sine', v: 0.014 * quiet, at: bl / 2 });
    if (S.festival && S.phase === 'play') TA.tone({ noise: true, f: 6000, d: 0.03, v: 0.02, hp: true, at: bl / 2 });
  }

  /* ---------- small helpers ---------- */
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mix(a, b, t) { t = C(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(a, k) { k = k == null ? 1 : k; return 'rgb(' + Math.round(C(a[0] * k, 0, 255)) + ',' + Math.round(C(a[1] * k, 0, 255)) + ',' + Math.round(C(a[2] * k, 0, 255)) + ')'; }
  var BATTER = [246, 232, 196], SET = [238, 206, 140], GOLD = [242, 178, 64], PERF = [255, 214, 110], OVER = [176, 98, 40], DARK = [92, 50, 22], BURNT = [38, 26, 20];
  function label(ctx, str, x, y, size, col, align, weight) {
    ctx.font = (weight || '800') + ' ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5,6,15,0.85)'; ctx.strokeText(str, x, y);
    ctx.fillStyle = col; ctx.fillText(str, x, y);
  }
  function plain(ctx, str, x, y, size, col, align, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(str, x, y);
  }
  function wrap(ctx, str, x, y, maxW, lh, size, col) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    if (line) lines.push(line);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col;
    for (i = 0; i < lines.length; i++) ctx.fillText(lines[i], x, y + i * lh);
    return lines.length;
  }

  /* ---------- run state ---------- */
  var S = null, bgT = 0;
  function spotXY(i) { return { x: SPOT_X[i % 3], y: i < 3 ? G1_Y : G2_Y }; }
  function cakeXY(i) {
    var s = S.spots[i], p = spotXY(i);
    if (s && s.giant) { var q = spotXY(s.pair); return { x: (p.x + q.x) / 2, y: p.y }; }
    return p;
  }
  function seatX(k, n) { return n === 2 ? [120, 280][k] : SPOT_X[k]; }
  function barButtons() {
    var unl = [true, S.day >= 2, S.day >= 5], out = [], ids = ['p', 'b', 'g'], names = ['Plain', 'Blueberry', 'Giant'], lock = ['', 'Wednesday', 'Saturday'];
    for (var i = 0; i < 3; i++) out.push({ id: ids[i], name: names[i], x: 12 + i * 127, y: BAR_Y + 4, w: 122, h: BAR_H - 8, on: unl[i], lock: lock[i] });
    return out;
  }

  function newRun(g) {
    S = {
      phase: 'play', day: 0, D: DAYS[0], stars: 3, score: 0, served: 0, totalServed: 0, perfects: 0, streak: 0, bestStreak: 0,
      spots: [null, null, null, null, null, null], seats: [null, null, null], queue: [], qi: 0, spawnT: 0.8,
      warmer: [], flying: [], batter: 'p', cursor: 0, cursorVis: false, time: 0, dayT: 0, bannerT: 2.4, endT: -1,
      resT: 0, dayStats: null, notes: [], sizzT: 0, overCalled: false, festival: false, hintGold: 0, taught: TA.store.get('tinyarcade_flip-cakes_taught', false) === true,
      dayPerf: 0, dayScore: 0, lostStars: 0, lost: {}, starAnim: [0, 0, 0], open2: 0, newPulse: 0, firstRush: false, ended: false, nid: 1, btns: []
    };
    MUS.t = 0; MUS.beat = -1;
    startDay(g, 0);
  }

  function genQueue(g, D, dayIdx) {
    var r = g.rng, q = [], n = D.goal + 10;
    for (var i = 0; i < n; i++) {
      var o = { items: [], hurry: false, look: { col: LOOK_COLS[Math.floor(r() * LOOK_COLS.length)], ears: Math.floor(r() * 5), hat: r() < 0.3, cheek: r() < 0.5 }, gap: D.gap[0] + r() * (D.gap[1] - D.gap[0]) };
      var giant = D.giant > 0 && i > 0 && r() < D.giant;
      if (D.isNew === 'giant' && i === 1) giant = true;
      if (giant) o.items = ['g'];
      else {
        var size = D.sizes[Math.floor(r() * D.sizes.length)];
        if (dayIdx === 0 && i === 0) size = 1; // the first order of the week is one pancake: a quick first win
        for (var k = 0; k < size; k++) o.items.push(D.blue > 0 && r() < D.blue ? 'b' : 'p');
        if (D.isNew === 'blue' && i === 0) o.items[0] = 'b';
      }
      o.hurry = D.hurry > 0 && i > 0 && r() < D.hurry;
      if (D.isNew === 'rush' && i === 1) o.hurry = true;
      q.push(o);
    }
    return q;
  }

  function startDay(g, i) {
    var D = dayDef(i);
    S.day = i; S.D = D; S.phase = 'play'; S.served = 0; S.dayT = 0; S.bannerT = 2.6; S.endT = -1;
    S.festival = !!D.festival;
    S.spots = [null, null, null, null, null, null]; S.seats = [null, null, null]; S.warmer = []; S.flying = [];
    S.queue = genQueue(g, D, i); S.qi = 0; S.spawnT = i === 0 ? 0.6 : 1.0; S.dayPerf = 0; S.dayScore = 0;
    if (S.batter === 'b' && i < 2) S.batter = 'p';
    if (S.batter === 'g' && i < 5) S.batter = 'p';
    if (D.spots <= 3 && S.cursor > 2) S.cursor = 0;
    S.newPulse = D.isNew ? 5 : 0;
    if (D.isNew === 'griddle') S.open2 = 0;
    g.stat('day', i + 1);
    paintStars(g);
  }
  function paintStars(g) { g.stat('stars', S.stars > 0 ? '★★★'.slice(0, S.stars) + '☆☆☆'.slice(0, 3 - S.stars) : '☆☆☆'); }

  /* ---------- the cooking clock ---------- */
  function times(cake) {
    var D = S.D;
    var O = D.over || OVER_T;
    if (cake.giant) return { c: D.c * 1.45, G: D.G * 1.35, O: O * 1.25 };
    return { c: D.c, G: D.G, O: O };
  }
  function zoneOf(cake) {
    var T = times(cake), t = cake.t;
    if (t < T.c * 0.45) return 'early';
    if (t < T.c) return 'raw';
    if (t < T.c + T.G * PERFECT_AT) return 'golden';
    if (t < T.c + T.G) return 'perfect';
    if (t < T.c + T.G + T.O) return 'over';
    return 'burnt';
  }
  function rimCol(cake) {
    var T = times(cake), t = cake.t;
    if (t < T.c) return mix(BATTER, SET, t / T.c);
    if (t < T.c + T.G * PERFECT_AT) return mix(GOLD, PERF, (t - T.c) / (T.G * PERFECT_AT) * 0.6);
    if (t < T.c + T.G) return PERF;
    if (t < T.c + T.G + T.O) return mix(OVER, DARK, (t - T.c - T.G) / T.O);
    return BURNT;
  }
  function qCol(q) { return q === 'perfect' ? PERF : q === 'over' ? OVER : GOLD; }

  /* ---------- orders ---------- */
  function need(cu, type) {
    var n = 0;
    for (var i = 0; i < cu.items.length; i++) if (cu.items[i] === type && cu.st[i] === 0) n++;
    return n;
  }
  function slotsOf(items) { var n = 0; for (var i = 0; i < items.length; i++) n += items[i] === 'g' ? 2 : 1; return n; }
  function openDemand() {
    var n = 0;
    for (var k = 0; k < 3; k++) {
      var cu = S.seats[k];
      if (!cu || cu.leave) continue;
      for (var i = 0; i < cu.items.length; i++) if (cu.st[i] === 0) n += cu.items[i] === 'g' ? 2 : 1;
    }
    return n;
  }
  function cycleTime(D) { return 2 * (D.c + D.G * 0.5) + 0.8; }
  function activeCount() { var n = 0; for (var k = 0; k < 3; k++) if (S.seats[k] && !S.seats[k].leave) n++; return n; }

  function spawn(g) {
    var D = S.D, free = -1;
    for (var k = 0; k < D.seats; k++) if (!S.seats[k]) { free = k; break; }
    if (free < 0) return;
    if (S.served + activeCount() >= D.goal) return;
    var demand = openDemand();
    if (demand > D.spots * 1.7) return;
    var o = S.queue[S.qi % S.queue.length]; S.qi++;
    var own = slotsOf(o.items), cyc = cycleTime(D) * (o.items[0] === 'g' ? 1.4 : 1);
    var req = Math.ceil((demand + own) / D.spots) * cyc;
    var pat = Math.max(D.pat + D.per * o.items.length, req * (D.encore ? 1.05 : 1.25) + (D.encore ? 1.5 : 3));
    if (o.items[0] === 'g') pat += 8;
    if (o.hurry) pat = Math.max(pat * 0.58, (Math.ceil(own / D.spots) + 1) * cyc * 1.15 + 2);
    var cu = { id: S.nid++, seat: free, x: seatX(free, D.seats), items: o.items.slice(), st: o.items.map(function () { return 0; }), q: [], plate: [],
      pat: pat, patMax: pat, hurry: o.hurry, look: o.look, enter: 0, leave: null, lt: 0, bob: Math.random() * 6, blink: 1 + Math.random() * 3, happy: 0 };
    S.seats[free] = cu;
    sBell();
    if (cu.hurry && !S.firstRush) { S.firstRush = true; note(cu.x, TICK_Y + TICK_H + 14, 'RUSH! Serve first', COL.pink, 15); }
    S.spawnT = o.gap;
  }

  function note(x, y, s, col, size) { S.notes.push({ x: x, y: y, s: s, c: col, z: size || 15, t: 0 }); if (S.notes.length > 6) S.notes.shift(); }

  function loseStar(g, why, x, y, kind) {
    if (S.phase !== 'play') return;
    S.lost[kind || 'other'] = (S.lost[kind || 'other'] || 0) + 1;
    S.stars = Math.max(0, S.stars - 1); S.lostStars++;
    S.starAnim[S.stars] = 1;
    S.streak = 0;
    sBurn(); g.buzz([30, 40, 30]);
    g.fx.shake(7, 0.3); g.fx.flash('#ff3b6b', 0.18);
    note(x, y - 30, why, '#ff7a9c', 18);
    paintStars(g);
    if (S.stars <= 0) {
      S.phase = 'over';
      if (!S.overCalled) {
        S.overCalled = true;
        var D = S.D;
        g.over({ title: 'Out of stars', message: 'The café closed on ' + D.name + '. ' + (S.day < FINAL ? 'The Festival is on day 7.' : 'Can you go further?'),
          stats: [['Day', S.day + 1], ['Orders', S.totalServed], ['Perfect sides', S.perfects], ['Best streak', S.bestStreak]], delay: 1200 });
      }
    }
  }

  function mult() { return 1 + Math.min(4, Math.floor(S.streak / 3)) * 0.5; }

  /* score one cooked side; returns the text to float */
  function scoreSide(g, zone, x, y) {
    var pts = 0, txt, col;
    if (zone === 'perfect') {
      S.streak++; S.perfects++; S.dayPerf++; S.bestStreak = Math.max(S.bestStreak, S.streak);
      pts = Math.round(15 * mult()); txt = 'PERFECT +' + pts; col = COL.gold;
      sPerfect(S.streak);
      g.fx.burst(x, y, '#FFE6A0', 16, 200, 2.4, 0.5); g.fx.ring(x, y, COL.gold, SPOT_R + 18, 0.4);
      if (S.streak > 0 && S.streak % 3 === 0 && S.streak <= 12) note(W - 78, STRIP_Y + 10, 'Streak x' + mult().toFixed(1), COL.gold, 15);
    } else if (zone === 'golden') {
      if (S.streak >= 3) note(W - 78, STRIP_Y + 10, 'Streak lost', '#9fb0d8', 13);
      S.streak = 0; pts = 5; txt = 'Golden +5'; col = '#ffe2a6';
      g.fx.burst(x, y, '#F2B240', 8, 150, 2, 0.4);
    } else {
      if (S.streak >= 3) note(W - 78, STRIP_Y + 10, 'Streak lost', '#9fb0d8', 13);
      S.streak = 0; pts = 1; txt = 'Overdone +1'; col = '#d08a55';
      g.fx.burst(x, y, '#8a5a3a', 6, 120, 2, 0.4);
    }
    addPts(g, pts);
    g.fx.text(C(x, 74, W - 74), y - 34, txt, col, zone === 'perfect' ? 19 : 15);
  }
  function addPts(g, n) { S.score += n; S.dayScore += n; g.addScore(n); }

  /* ---------- player actions ---------- */
  function act(g, i) {
    if (S.phase !== 'play') return;
    if (i >= S.D.spots) return;
    var s = S.spots[i];
    if (s && s.link != null) { i = s.link; s = S.spots[i]; }
    var p = spotXY(i);
    if (!s) return pour(g, i);
    if (s.burnt) return;
    if (s.anim && s.anim.k === 'flip' && s.anim.t < 0.2) return;
    var z = zoneOf(s), at = cakeXY(i);
    if (z === 'early') { sNo(); note(at.x, at.y - 40, 'Wait for the gold', '#c8d4ff', 14); s.wob = 0.3; return; }
    if (z === 'raw') {
      g.fx.spray(at.x, at.y, '#F6E8C4', 14, -Math.PI / 2, 2.2, 220, 500);
      clearSpot(i);
      loseStar(g, s.side === 1 ? 'Raw flip!' : 'Raw pancake!', at.x, at.y, 'raw');
      return;
    }
    if (z === 'burnt') return;
    if (s.side === 1) {
      s.q1 = z; s.side = 2; s.t = 0; s.anim = { k: 'flip', t: 0 };
      sFlip(); g.buzz(8);
      scoreSide(g, z, at.x, at.y);
      if (!S.taught && S.day === 0) S.hintGold = Math.max(S.hintGold, 0);
      return;
    }
    // side 2: serve it
    var target = route(s.type);
    if (!target && (s.type === 'g' || S.warmer.length + countWarmFlying() >= 2)) {
      sNo(); note(at.x, at.y - 44, s.type === 'g' ? 'No giant order yet' : 'No order needs it, warmer full', '#c8d4ff', 13); s.wob = 0.3; return;
    }
    scoreSide(g, z, at.x, at.y);
    var perf = s.q1 === 'perfect' && z === 'perfect';
    var f = { x0: at.x, y0: at.y, t: 0, dur: 0.45, type: s.type, perf: perf, q: z, giant: !!s.giant };
    if (target) { var slot = target.slot; target.cu.st[slot] = 1; f.cu = target.cu; f.slot = slot; f.x1 = target.cu.x; f.y1 = COUNTER_Y + 10 - Math.min(target.cu.plate.length, 4) * 6; }
    else { f.warm = true; f.x1 = WARM_X[Math.min(1, S.warmer.length + countWarmFlying())]; f.y1 = WARM_Y; }
    S.flying.push(f);
    sServe(); g.buzz(10);
    clearSpot(i);
    if (!S.taught && S.day === 0 && S.served >= 1) { S.taught = true; TA.store.set('tinyarcade_flip-cakes_taught', true); }
  }
  function countWarmFlying() { var n = 0; for (var i = 0; i < S.flying.length; i++) if (S.flying[i].warm) n++; return n; }
  function route(type) {
    var best = null, bp = 1e9;
    for (var k = 0; k < 3; k++) {
      var cu = S.seats[k];
      if (!cu || cu.leave) continue;
      for (var i = 0; i < cu.items.length; i++) if (cu.items[i] === type && cu.st[i] === 0) {
        var pr = cu.pat - (cu.hurry ? 6 : 0);
        if (pr < bp) { bp = pr; best = { cu: cu, slot: i }; }
        break;
      }
    }
    return best;
  }
  function clearSpot(i) {
    var s = S.spots[i];
    if (s && s.giant && s.pair != null) S.spots[s.pair] = null;
    S.spots[i] = null;
  }
  function pour(g, i) {
    var type = S.batter, p = spotXY(i);
    if (type === 'g') {
      var row = i < 3 ? 0 : 3, j = -1;
      if (i % 3 < 2 && !S.spots[i + 1]) j = i + 1;
      else if (i % 3 > 0 && !S.spots[i - 1]) j = i - 1;
      if (j < 0) { sNo(); note(p.x, p.y - 44, 'Giant needs 2 free spots side by side', '#c8d4ff', 13); return; }
      var a = Math.min(i, j), b = Math.max(i, j);
      S.spots[a] = mkCake('g', true, b); S.spots[b] = { link: a };
      i = a; void row;
    } else S.spots[i] = mkCake(type, false, null);
    var at = cakeXY(i);
    sPour(); g.buzz(6);
    g.fx.burst(at.x, at.y, '#FFF3D6', 8, 90, 2.2, 0.35);
  }
  function mkCake(type, giant, pair) {
    var b = [];
    for (var k = 0; k < 9; k++) { var a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 0.78; b.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, at: 0.25 + Math.random() * 0.7, r: 1.6 + Math.random() * 2.2 }); }
    var berries = [];
    for (k = 0; k < (giant ? 0 : 6); k++) { var a2 = k / 6 * 6.283 + Math.random() * 0.5, d2 = 0.25 + Math.random() * 0.5; berries.push({ x: Math.cos(a2) * d2, y: Math.sin(a2) * d2 }); }
    return { type: type, giant: giant, pair: pair, side: 1, t: 0, q1: null, anim: { k: 'pour', t: 0 }, bub: b, berries: berries, wob: 0, rot: Math.random() * 6.283 };
  }
  function setBatter(g, id) {
    var bt = barButtons().filter(function (b) { return b.id === id; })[0];
    if (!bt || !bt.on) { sNo(); return; }
    if (S.batter !== id) { S.batter = id; sSelect(); g.buzz(5); }
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    bgT += dt;
    S.time += dt;
    music(dt);
    tickNotes(dt);
    for (var a = 0; a < 3; a++) if (S.starAnim[a] > 0) S.starAnim[a] = Math.max(0, S.starAnim[a] - dt * 1.5);
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.newPulse > 0) S.newPulse -= dt;
    if (S.D.spots > 3 && S.open2 < 1) S.open2 = Math.min(1, S.open2 + dt * 1.6);
    if (S.phase === 'result' || S.phase === 'ending') { S.resT += dt; animCustomers(g, dt); tickFlying(g, dt); return; }
    if (S.phase !== 'play') { animCustomers(g, dt); return; }
    S.dayT += dt;
    var cooking = false, i, s;
    for (i = 0; i < 6; i++) {
      s = S.spots[i];
      if (!s || s.link != null) continue;
      if (s.anim) { s.anim.t += dt; if (s.anim.t > (s.anim.k === 'flip' ? 0.42 : 0.3)) { if (s.anim.k === 'flip') { var lp = cakeXY(i); sLand(); g.fx.burst(lp.x, lp.y + 8, '#ffe9c0', 6, 80, 1.8, 0.3); } s.anim = null; } }
      if (s.wob > 0) s.wob -= dt;
      if (s.burnt) { s.bt += dt; if (s.bt > 1.0) clearSpot(i); continue; }
      s.t += dt; cooking = true;
      if (zoneOf(s) === 'burnt') {
        var bp = cakeXY(i);
        s.burnt = true; s.bt = 0;
        g.fx.spray(bp.x, bp.y - 6, '#3a3a44', 18, -Math.PI / 2, 1.2, 120, -40);
        loseStar(g, 'Burnt!', bp.x, bp.y, 'burnt');
        if (S.phase !== 'play') return;
      }
    }
    if (cooking) { S.sizzT -= dt; if (S.sizzT <= 0) { S.sizzT = 0.3 + Math.random() * 0.2; if (!FAST) TA.tone({ noise: true, f: 5200, d: 0.05, v: 0.012, hp: true }); } }
    // customers
    for (var k = 0; k < 3; k++) {
      var cu = S.seats[k];
      if (!cu || cu.leave) continue;
      cu.pat -= dt;
      if (cu.pat <= 0) {
        cu.leave = 'angry'; cu.lt = 0;
        g.fx.spray(cu.x, HEAD_Y - 30, '#ff6b8a', 10, -Math.PI / 2, 1.4, 160, 200);
        loseStar(g, 'Walked out!', cu.x, HEAD_Y, 'walk');
        if (S.phase !== 'play') return;
      }
    }
    animCustomers(g, dt);
    if (S.endT < 0) {
      S.spawnT -= dt;
      if (S.spawnT <= 0) spawn(g);
    }
    // the warmer: pancakes go stale, and feed any order that needs them
    for (i = S.warmer.length - 1; i >= 0; i--) {
      var w = S.warmer[i];
      w.t += dt;
      var tg = route(w.type);
      if (tg) {
        tg.cu.st[tg.slot] = 1;
        S.flying.push({ x0: WARM_X[i], y0: WARM_Y, x1: tg.cu.x, y1: COUNTER_Y + 10 - Math.min(tg.cu.plate.length, 4) * 6, t: 0, dur: 0.4, type: w.type, perf: false, warmed: true, cu: tg.cu, slot: tg.slot });
        S.warmer.splice(i, 1); sServe();
        continue;
      }
      if (w.t > WARM_LIFE) { S.warmer.splice(i, 1); note(WARM_X[i], WARM_Y - 24, 'Went cold', '#9fb0d8', 12); g.fx.burst(WARM_X[i], WARM_Y, '#8892b0', 6, 60, 2, 0.4); }
    }
    tickFlying(g, dt);
    if (S.served >= S.D.goal && S.endT < 0 && !S.flying.length) S.endT = 0.9;
    if (S.endT > 0) { S.endT -= dt; if (S.endT <= 0) endDay(g); }
  }
  function tickNotes(dt) { for (var i = S.notes.length - 1; i >= 0; i--) { S.notes[i].t += dt; if (S.notes[i].t > 1.6) S.notes.splice(i, 1); } }
  function animCustomers(g, dt) {
    for (var k = 0; k < 3; k++) {
      var cu = S.seats[k];
      if (!cu) continue;
      cu.enter = Math.min(1, cu.enter + dt * 2.6);
      cu.blink -= dt; if (cu.blink < -0.12) cu.blink = 1.5 + Math.random() * 3;
      if (cu.happy > 0) cu.happy -= dt;
      if (cu.leave) { cu.lt += dt; if (cu.lt > 1.0) { S.seats[k] = null; if (S.spawnT < 0.6) S.spawnT = 0.6; } }
    }
  }
  function tickFlying(g, dt) {
    for (var i = S.flying.length - 1; i >= 0; i--) {
      var f = S.flying[i];
      f.t += dt;
      if (f.t < f.dur) continue;
      S.flying.splice(i, 1);
      if (f.warm) {
        if (S.warmer.length < 2) S.warmer.push({ type: f.type, t: 0 });
        sPlate(); g.fx.burst(f.x1, f.y1, '#ffe2a6', 6, 70, 1.8, 0.3);
        continue;
      }
      var cu = f.cu;
      if (!cu || cu.leave || S.seats[cu.seat] !== cu) { note(f.x1, f.y1 - 20, 'Too late', '#9fb0d8', 12); continue; }
      cu.st[f.slot] = 2; cu.plate.push(f.type); cu.q.push(f.perf);
      sPlate(); g.fx.burst(f.x1, f.y1, '#ffe2a6', 7, 90, 2, 0.35);
      cu.happy = 0.3;
      var done = true;
      for (var j = 0; j < cu.st.length; j++) if (cu.st[j] !== 2) done = false;
      if (done) completeOrder(g, cu);
    }
  }
  function completeOrder(g, cu) {
    var n = cu.items[0] === 'g' ? 3 : cu.items.length, frac = C(cu.pat / cu.patMax, 0, 1);
    var base = 25 * n, tip = Math.round(frac * 12 * n) * (cu.hurry ? 2 : 1), allPerf = cu.q.every(function (x) { return x; }), bonus = allPerf ? 30 * n : 0;
    var total = base + tip + bonus;
    addPts(g, total);
    S.served++; S.totalServed++;
    cu.leave = 'happy'; cu.lt = 0;
    sOrder(allPerf); g.buzz(18);
    g.fx.burst(cu.x, HEAD_Y - 10, cu.look.col, 18, 220, 2.6, 0.6);
    g.fx.ring(cu.x, HEAD_Y, COL.gold, 60, 0.45);
    g.fx.text(C(cu.x, 60, W - 60), HEAD_Y - 40, '+' + total, COL.gold, 22);
    if (tip > 0) note(cu.x, HEAD_Y + 18, (cu.hurry ? 'Rush tip +' : 'Tip +') + tip, COL.green, 13);
    if (allPerf) note(cu.x, HEAD_Y - 66, 'Perfect stack!', '#ffe6a0', 15);
  }

  function endDay(g) {
    var gained = S.stars < 3;
    S.stars = Math.min(3, S.stars + 1);
    paintStars(g);
    for (var k = 0; k < 3; k++) { var cu = S.seats[k]; if (cu && !cu.leave) { cu.leave = 'happy'; cu.lt = 0; } }
    for (var i = 0; i < 6; i++) { var s = S.spots[i]; if (s && s.link == null) { var p = cakeXY(i); g.fx.burst(p.x, p.y, '#ffe9c0', 8, 100, 2, 0.4); } S.spots[i] = null; }
    S.warmer = [];
    S.dayStats = { day: S.day, name: S.D.name, orders: S.served, perf: S.dayPerf, pts: S.dayScore, star: gained };
    S.resT = 0;
    S.phase = S.day === FINAL ? 'ending' : 'result';
    g.fx.flash(COL.gold, 0.15);
    if (S.phase === 'ending') { TA.sfx('win'); for (var c = 0; c < 4; c++) g.fx.burst(60 + c * 93, 200, [COL.pink, COL.gold, COL.cyan, COL.green][c], 24, 260, 3, 0.9); }
    else TA.sfx('power');
  }
  function continueOn(g) {
    if (S.phase !== 'result' || S.resT < 0.7) return;
    startDay(g, S.day + 1);
    TA.sfx('select');
  }
  function encore(g) {
    if (S.phase !== 'ending' || S.resT < 0.9) return;
    startDay(g, S.day + 1);
    TA.sfx('select');
  }
  function finishRun(g) {
    if (S.phase !== 'ending' || S.resT < 0.9 || S.overCalled) return;
    S.overCalled = true; S.phase = 'over';
    g.over({ title: 'Festival champion!', message: 'You ran the café all week and the whole Festival Day.', stats: [['Days', S.day + 1], ['Orders', S.totalServed], ['Perfect sides', S.perfects], ['Best streak', S.bestStreak]], delay: 300 });
  }

  /* ---------- drawing: background ---------- */
  var baseCv = null, skyCv = null;
  function baseLayer() {
    if (baseCv) return baseCv;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(0.32, '#111522'); gr.addColorStop(0.36, '#0c0f1a'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // kitchen tiles behind the griddles
    x.strokeStyle = 'rgba(120,140,220,0.06)'; x.lineWidth = 1;
    for (var ty = COUNTER_Y + COUNTER_H; ty < H; ty += 26) { x.beginPath(); x.moveTo(0, ty); x.lineTo(W, ty); x.stroke(); }
    for (var row = 0, yy = COUNTER_Y + COUNTER_H; yy < H; yy += 26, row++) for (var tx = (row % 2) * 20; tx < W; tx += 40) { x.beginPath(); x.moveTo(tx, yy); x.lineTo(tx, yy + 26); x.stroke(); }
    var blob = function (cx, cy, r, col) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, r); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(W * 0.5, 410, 300, 'rgba(255,140,60,0.10)');
    blob(W * 0.1, 120, 200, 'rgba(139,92,246,0.18)');
    blob(W * 0.9, 140, 200, 'rgba(77,141,255,0.16)');
    baseCv = c; return c;
  }
  function skyLayer() {
    if (skyCv) return skyCv;
    var c = document.createElement('canvas'); c.width = W; c.height = 150;
    var x = c.getContext('2d'), r = TA.rng(91);
    var gr = x.createLinearGradient(0, 0, 0, 150); gr.addColorStop(0, '#141a3a'); gr.addColorStop(1, '#2a1846');
    x.fillStyle = gr; x.fillRect(0, 0, W, 150);
    for (var i = 0; i < 40; i++) { x.globalAlpha = 0.3 + r() * 0.6; x.fillStyle = '#dfe6ff'; x.fillRect(r() * W, r() * 70, 1.2, 1.2); }
    x.globalAlpha = 1;
    // two rows of skyline
    for (var layer = 0; layer < 2; layer++) {
      var bx = -10;
      while (bx < W + 10) {
        var bw = 18 + r() * 34, bh = (layer ? 40 : 60) + r() * (layer ? 50 : 50), top = 150 - bh;
        x.fillStyle = layer ? '#151a33' : '#1d2142'; x.fillRect(bx, top, bw, bh);
        for (var wy = top + 6; wy < 146; wy += 9) for (var wx = bx + 4; wx < bx + bw - 4; wx += 7) if (r() < (layer ? 0.3 : 0.18)) { x.fillStyle = r() < 0.5 ? 'rgba(255,209,102,0.55)' : 'rgba(53,217,242,0.45)'; x.fillRect(wx, wy, 3, 4); }
        bx += bw + 2;
      }
    }
    skyCv = c; return c;
  }
  function drawBackground(g, ctx) {
    ctx.drawImage(baseLayer(), 0, 0);
    // the big café window behind the customers
    ctx.save();
    TA.rrect(ctx, 8, HUD_H + 2, W - 16, COUNTER_Y - HUD_H - 2, 14); ctx.clip();
    ctx.drawImage(skyLayer(), 0, HUD_H + COUNTER_Y - HUD_H - 150);
    // moon and drifting clouds
    TA.glow(ctx, 330, HUD_H + 26, 40, '#ffe8b0', 0.25);
    ctx.fillStyle = '#fff1c9'; ctx.beginPath(); ctx.arc(330, HUD_H + 26, 11, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(160,140,220,0.10)';
    for (var c = 0; c < 3; c++) { var cx = ((bgT * (6 + c * 3) + c * 150) % (W + 160)) - 80; ctx.beginPath(); ctx.ellipse(cx, HUD_H + 30 + c * 16, 60, 9, 0, 0, 6.283); ctx.fill(); }
    // twinkling windows
    for (var tw = 0; tw < 6; tw++) { var a = 0.5 + 0.5 * Math.sin(bgT * (1.3 + tw * 0.4) + tw); ctx.globalAlpha = a * 0.7; ctx.fillStyle = tw % 2 ? COL.gold : COL.cyan; ctx.fillRect(30 + tw * 61, COUNTER_Y - 30 + (tw % 3) * 7, 3, 4); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 2; TA.rrect(ctx, 8, HUD_H + 2, W - 16, COUNTER_Y - HUD_H - 2, 14); ctx.stroke();
    // window frame bars
    ctx.fillStyle = 'rgba(12,14,28,0.8)'; ctx.fillRect(W / 3 - 2, HUD_H + 2, 4, COUNTER_Y - HUD_H); ctx.fillRect(W * 2 / 3 - 2, HUD_H + 2, 4, COUNTER_Y - HUD_H);
    // string lights
    var fest = S && S.festival;
    ctx.strokeStyle = 'rgba(200,200,255,0.25)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (var lx = 0; lx <= W; lx += 8) { var ly = HUD_H + 8 + Math.sin(lx / W * Math.PI * 3) * 5 + 5; if (lx === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly); }
    ctx.stroke();
    var bulbs = [COL.gold, COL.pink, COL.cyan, COL.green, COL.violet];
    for (var b = 0; b < 14; b++) {
      var bxp = 14 + b * 28, byp = HUD_H + 8 + Math.sin(bxp / W * Math.PI * 3) * 5 + 9, on = 0.55 + 0.45 * Math.sin(bgT * (fest ? 6 : 2) + b * 1.3);
      var col = bulbs[b % bulbs.length];
      TA.glow(ctx, bxp, byp, 12, col, 0.35 * on);
      ctx.globalAlpha = 0.5 + on * 0.5; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bxp, byp, 2.6, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (fest) {
      // bunting and drifting confetti on festival days
      for (var f = 0; f < 12; f++) {
        var fx0 = f * 36 + 4, col2 = bulbs[f % bulbs.length];
        ctx.fillStyle = col2; ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.moveTo(fx0, HUD_H + 26); ctx.lineTo(fx0 + 22, HUD_H + 26); ctx.lineTo(fx0 + 11, HUD_H + 42 + Math.sin(bgT * 3 + f) * 2); ctx.closePath(); ctx.fill();
      }
      for (var k = 0; k < 16; k++) {
        var px = (k * 53 + Math.sin(bgT * 0.7 + k) * 30 + 400) % W, py = ((bgT * (18 + k % 5 * 6) + k * 97) % (H - HUD_H)) + HUD_H;
        ctx.globalAlpha = 0.35; ctx.fillStyle = bulbs[k % 5];
        ctx.save(); ctx.translate(px, py); ctx.rotate(bgT * 2 + k); ctx.fillRect(-2.5, -1.2, 5, 2.4); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- drawing: customers, tickets, counter ---------- */
  function drawCustomer(g, ctx, cu) {
    var frac = C(cu.pat / cu.patMax, 0, 1), x = cu.x, y = HEAD_Y + Math.sin(bgT * 2.2 + cu.bob) * 2;
    var slide = (1 - TA.ease(cu.enter)) * (cu.seat === 0 ? -140 : cu.seat === 2 ? 140 : 0), drop = cu.seat === 1 ? (1 - TA.ease(cu.enter)) * 60 : 0;
    if (cu.leave) { var lt = TA.ease(C(cu.lt / 0.9, 0, 1)); slide += (cu.seat === 0 ? -1 : 1) * lt * 170; if (cu.leave === 'happy') y -= Math.abs(Math.sin(cu.lt * 9)) * 10 * (1 - lt); }
    x += slide; y += drop;
    var angry = cu.leave === 'angry' || (!cu.leave && frac < 0.25), col = cu.look.col;
    if (angry) col = mixHex(col, '#ff4f6b', 0.45);
    ctx.save();
    // body (the counter hides the lower half)
    ctx.fillStyle = col; ctx.globalAlpha = 0.95;
    TA.rrect(ctx, x - 30, y + 14, 60, 50, 22); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; TA.rrect(ctx, x - 12, y + 22, 24, 30, 10); ctx.fill();
    // ears
    ctx.fillStyle = col;
    var e = cu.look.ears;
    if (e === 0) { tri(ctx, x - 20, y - 12, x - 10, y - 34, x - 2, y - 16); tri(ctx, x + 20, y - 12, x + 10, y - 34, x + 2, y - 16); }
    else if (e === 1) { ctx.beginPath(); ctx.ellipse(x - 10, y - 30, 6, 16, -0.15, 0, 6.283); ctx.ellipse(x + 10, y - 30, 6, 16, 0.15, 0, 6.283); ctx.fill(); }
    else if (e === 2) { ctx.beginPath(); ctx.arc(x - 18, y - 16, 8, 0, 6.283); ctx.arc(x + 18, y - 16, 8, 0, 6.283); ctx.fill(); }
    else if (e === 3) { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 6, y - 20); ctx.lineTo(x - 12, y - 38); ctx.moveTo(x + 6, y - 20); ctx.lineTo(x + 12, y - 38); ctx.stroke(); ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(x - 12, y - 39, 3.5, 0, 6.283); ctx.arc(x + 12, y - 39, 3.5, 0, 6.283); ctx.fill(); }
    // head
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 24, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.arc(x - 8, y - 9, 10, 0, 6.283); ctx.fill();
    if (e === 4 || cu.look.hat) { ctx.fillStyle = '#f4f6ff'; TA.rrect(ctx, x - 16, y - 34, 32, 14, 6); ctx.fill(); ctx.fillStyle = COL.pink; ctx.fillRect(x - 16, y - 24, 32, 4); }
    // face
    var blink = cu.blink < 0;
    ctx.fillStyle = '#10121e';
    if (blink) { ctx.fillRect(x - 11, y - 2, 7, 2); ctx.fillRect(x + 4, y - 2, 7, 2); }
    else { ctx.beginPath(); ctx.arc(x - 8, y - 2, 3.6, 0, 6.283); ctx.arc(x + 8, y - 2, 3.6, 0, 6.283); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 7, y - 3, 1.2, 0, 6.283); ctx.arc(x + 9, y - 3, 1.2, 0, 6.283); ctx.fill(); }
    if (cu.look.cheek) { ctx.fillStyle = 'rgba(255,120,170,0.45)'; ctx.beginPath(); ctx.arc(x - 15, y + 6, 4, 0, 6.283); ctx.arc(x + 15, y + 6, 4, 0, 6.283); ctx.fill(); }
    ctx.strokeStyle = '#10121e'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath();
    if (cu.leave === 'happy' || cu.happy > 0 || (!cu.leave && frac > 0.55)) ctx.arc(x, y + 6, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (!angry) { ctx.moveTo(x - 5, y + 10); ctx.lineTo(x + 5, y + 10); }
    else ctx.arc(x, y + 15, 6, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
    if (angry && !cu.leave) { // a sweat drop and a puff of steam
      ctx.fillStyle = '#7dd3fc'; ctx.beginPath(); ctx.ellipse(x + 22, y - 12 + Math.sin(bgT * 6) * 2, 3, 5, 0, 0, 6.283); ctx.fill();
    }
    if (cu.leave === 'angry') { ctx.globalAlpha = 0.6; ctx.fillStyle = '#c8c8d8'; for (var s = 0; s < 3; s++) { ctx.beginPath(); ctx.arc(x - 16 + s * 16, y - 36 - cu.lt * 30 - s * 4, 5 + cu.lt * 6, 0, 6.283); ctx.fill(); } }
    if (cu.leave === 'happy') { ctx.fillStyle = COL.pink; heart(ctx, x + 26, y - 30 - cu.lt * 24, 7); }
    if (cu.hurry && !cu.leave) bolt(ctx, x + 24, y + 16, 1, COL.pink);
    ctx.restore();
  }
  function mixHex(a, b, t) { return rgb(mix(hex(a), hex(b), t)); }
  function tri(ctx, ax, ay, bx, by, cx, cy) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill(); }
  function heart(ctx, x, y, s) { ctx.beginPath(); ctx.moveTo(x, y + s * 0.9); ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35); ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9); ctx.fill(); }
  function bolt(ctx, x, y, k, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = col; ctx.strokeStyle = '#1a0b14'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(2, -10); ctx.lineTo(-6, 2); ctx.lineTo(-1, 2); ctx.lineTo(-3, 10); ctx.lineTo(6, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function star(ctx, x, y, r, fill) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); if (fill) ctx.fill(); else ctx.stroke();
  }

  /* a little pancake icon for tickets and plates */
  function miniCake(ctx, x, y, rx, ry, type, state, perf) {
    if (state === 0) {
      ctx.save(); ctx.fillStyle = type === 'b' ? 'rgba(140,120,255,0.16)' : 'rgba(246,232,196,0.12)';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.fill();
      ctx.setLineDash([4, 3]); ctx.strokeStyle = type === 'b' ? '#b3a6ff' : 'rgba(255,226,166,0.9)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.stroke(); ctx.restore();
      if (type === 'b') { ctx.fillStyle = '#9a8cff'; for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x - rx * 0.5 + k * rx * 0.5, y, 2.6, 0, 6.283); ctx.fill(); } }
      return;
    }
    ctx.globalAlpha = state === 1 ? 0.55 : 1;
    ctx.fillStyle = '#9a5a22'; ctx.beginPath(); ctx.ellipse(x, y + ry * 0.45, rx, ry, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = perf ? '#ffd66e' : '#f2b240'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(x - rx * 0.25, y - ry * 0.25, rx * 0.4, ry * 0.35, 0, 0, 6.283); ctx.fill();
    if (type === 'b') { ctx.fillStyle = '#4f3fd0'; for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(x - rx * 0.5 + j * rx * 0.5, y + (j % 2 ? -1 : 1), 2.2, 0, 6.283); ctx.fill(); } }
    ctx.globalAlpha = 1;
  }
  function drawTicket(g, ctx, cu) {
    var n = S.D.seats, tw = n === 2 ? 130 : 116, tx = cu.x - tw / 2, ty = TICK_Y, frac = C(cu.pat / cu.patMax, 0, 1);
    var a = cu.leave ? Math.max(0, 1 - cu.lt * 2.5) : TA.ease(cu.enter);
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a;
    var border = cu.hurry ? COL.pink : frac < 0.25 ? '#ff6b8a' : 'rgba(180,190,255,0.5)';
    var lowPulse = !cu.leave && frac < 0.25 ? 0.5 + 0.5 * Math.sin(bgT * 10) : 0;
    ctx.fillStyle = cu.hurry ? 'rgba(60,16,44,0.94)' : 'rgba(20,24,44,0.94)';
    TA.rrect(ctx, tx, ty, tw, TICK_H, 10); ctx.fill();
    ctx.lineWidth = 2 + lowPulse * 1.5; ctx.strokeStyle = border; TA.rrect(ctx, tx, ty, tw, TICK_H, 10); ctx.stroke();
    // tail toward the customer
    ctx.fillStyle = cu.hurry ? 'rgba(60,16,44,0.94)' : 'rgba(20,24,44,0.94)';
    tri(ctx, cu.x - 7, ty + TICK_H - 1, cu.x + 7, ty + TICK_H - 1, cu.x, ty + TICK_H + 8);
    // the stack wanted, bottom up
    var cy = ty + 40;
    if (cu.items[0] === 'g') {
      miniCake(ctx, cu.x, cy - 4, 36, 11, 'g', cu.st[0], cu.q[0]);
      plain(ctx, 'GIANT', cu.x, cy - 4, 10, cu.st[0] ? '#3a2208' : '#ffe2a6', 'center', '900');
    } else {
      var m = cu.items.length, sp = m > 3 ? 7 : 9;
      for (var i = 0; i < m; i++) miniCake(ctx, cu.x, cy - i * sp + (m - 1) * sp * 0.35, 22, 6.5, cu.items[i], cu.st[i], cu.q[i]);
      plain(ctx, '×' + m, tx + tw - 14, ty + 14, 12, '#c8d4ff', 'center', '800');
    }
    if (cu.hurry) bolt(ctx, tx + 14, ty + 14, 0.9, COL.pink);
    // patience bar
    var bw = tw - 20, bx = tx + 10, by = ty + TICK_H - 11;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, by, bw, 6, 3); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? COL.green : frac > 0.25 ? COL.gold : '#ff6b8a';
    TA.rrect(ctx, bx, by, Math.max(3, bw * frac), 6, 3); ctx.fill();
    ctx.restore();
  }
  function drawCounter(g, ctx) {
    var gr = ctx.createLinearGradient(0, COUNTER_Y, 0, COUNTER_Y + COUNTER_H);
    gr.addColorStop(0, '#2c2148'); gr.addColorStop(1, '#171230');
    ctx.fillStyle = gr; ctx.fillRect(0, COUNTER_Y, W, COUNTER_H);
    ctx.save(); ctx.shadowColor = COL.pink; ctx.shadowBlur = 10; ctx.fillStyle = COL.pink; ctx.fillRect(0, COUNTER_Y, W, 2.5); ctx.restore();
    ctx.fillStyle = 'rgba(244,114,182,0.12)'; ctx.fillRect(0, COUNTER_Y + COUNTER_H - 3, W, 3);
  }
  function drawPlate(g, ctx, cu) {
    var x = cu.x, y = COUNTER_Y + 14, a = cu.leave ? Math.max(0, 1 - cu.lt * 1.6) : TA.ease(cu.enter);
    if (cu.leave === 'happy') y -= 0;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(230,236,255,0.9)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 38, 9, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(160,170,210,0.9)'; ctx.beginPath(); ctx.ellipse(x, y + 3, 28, 6, 0, 0, 6.283); ctx.fill();
    for (var i = 0; i < cu.plate.length; i++) {
      if (cu.plate[i] === 'g') miniCake(ctx, x, y - 2, 34, 8, 'g', 2, cu.q[i]);
      else miniCake(ctx, x, y - i * 5.5, 25, 7, cu.plate[i], 2, cu.q[i]);
    }
    if (cu.leave === 'happy' && cu.plate.length) { // butter and syrup on the finished stack
      var top = y - (cu.plate.length - 1) * 5.5 - 3;
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(x - 5, top - 4, 10, 6);
      ctx.fillStyle = 'rgba(160,70,20,0.8)'; ctx.beginPath(); ctx.ellipse(x + 3, top + 1, 12, 3.5, 0, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- drawing: warmer, griddles, pancakes ---------- */
  function drawStrip(g, ctx) {
    ctx.fillStyle = 'rgba(17,21,34,0.85)'; TA.rrect(ctx, 10, STRIP_Y, 150, STRIP_H, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,71,0.35)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 10, STRIP_Y, 150, STRIP_H, 10); ctx.stroke();
    plain(ctx, 'WARMER', 150, STRIP_Y + 10, 8, 'rgba(255,200,140,0.65)', 'right', '800');
    for (var i = 0; i < 2; i++) {
      ctx.fillStyle = 'rgba(255,140,60,0.10)'; ctx.beginPath(); ctx.ellipse(WARM_X[i], WARM_Y + 3, 24, 9, 0, 0, 6.283); ctx.fill();
      var w = S.warmer[i];
      if (!w) continue;
      var fade = C((WARM_LIFE - w.t) / 4, 0.25, 1);
      ctx.globalAlpha = fade; miniCake(ctx, WARM_X[i], WARM_Y, 20, 6.5, w.type, 2, false); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.25 * fade) + ')'; ctx.lineWidth = 1.5;
      for (var s = 0; s < 2; s++) { var sx = WARM_X[i] - 5 + s * 10, ph = bgT * 2 + s + i; ctx.beginPath(); ctx.moveTo(sx, WARM_Y - 8); ctx.quadraticCurveTo(sx + Math.sin(ph) * 4, WARM_Y - 14, sx, WARM_Y - 20); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(WARM_X[i] - 18, WARM_Y + 13, 36, 3);
      ctx.fillStyle = fade > 0.6 ? '#ffb347' : '#8892b0'; ctx.fillRect(WARM_X[i] - 18, WARM_Y + 13, 36 * C(1 - w.t / WARM_LIFE, 0, 1), 3);
    }
    // perfect streak
    var m = mult(), on = S.streak > 0;
    ctx.fillStyle = 'rgba(17,21,34,0.85)'; TA.rrect(ctx, 170, STRIP_Y, 220, STRIP_H, 10); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(255,209,102,0.7)' : 'rgba(255,209,102,0.25)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 170, STRIP_Y, 220, STRIP_H, 10); ctx.stroke();
    if (S.day >= 1 || S.streak > 0) {
      plain(ctx, 'PERFECT STREAK', 184, STRIP_Y + 13, 9, 'rgba(255,226,166,0.75)', 'left', '800');
      for (var k = 0; k < 12; k++) {
        var lit = k < (S.streak > 12 ? 12 : S.streak);
        ctx.fillStyle = lit ? COL.gold : 'rgba(255,209,102,0.16)';
        ctx.beginPath(); ctx.arc(190 + k * 11, STRIP_Y + 28, lit ? 3.6 : 2.6, 0, 6.283); ctx.fill();
      }
      label(ctx, '×' + m.toFixed(1), 372, STRIP_Y + 20, m > 1 ? 18 : 15, m > 1 ? COL.gold : 'rgba(255,226,166,0.5)', 'right');
      if (m > 1) TA.glow(ctx, 352, STRIP_Y + 20, 30, COL.gold, 0.2 + 0.1 * Math.sin(bgT * 6));
    } else plain(ctx, 'Gold ring = tap time', 280, STRIP_Y + 20, 12, 'rgba(255,226,166,0.7)', 'center', '700');
  }
  function drawGriddle(g, ctx, row, open) {
    var y = row ? G2_Y : G1_Y, top = y - 62, h = 124;
    ctx.save();
    var gr = ctx.createLinearGradient(0, top, 0, top + h);
    gr.addColorStop(0, '#232a3f'); gr.addColorStop(1, '#10131f');
    ctx.fillStyle = gr; TA.rrect(ctx, 10, top, W - 20, h, 18); ctx.fill();
    ctx.strokeStyle = open ? 'rgba(53,217,242,0.55)' : 'rgba(120,130,170,0.25)'; ctx.lineWidth = 2; TA.rrect(ctx, 10, top, W - 20, h, 18); ctx.stroke();
    if (open) { ctx.shadowColor = '#ff8a3c'; ctx.shadowBlur = 14; ctx.fillStyle = '#ff8a3c'; ctx.fillRect(28, top + h - 3, W - 56, 2); ctx.shadowBlur = 0; }
    // knobs
    for (var k = 0; k < 2; k++) { ctx.fillStyle = '#2c3350'; ctx.beginPath(); ctx.arc(k ? W - 24 : 24, top + h - 16, 6, 0, 6.283); ctx.fill(); ctx.strokeStyle = open ? COL.cyan : '#555c7a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(k ? W - 24 : 24, top + h - 16); ctx.lineTo((k ? W - 24 : 24) + 3, top + h - 21); ctx.stroke(); }
    ctx.restore();
  }
  function drawSpotWell(g, ctx, i, active) {
    var p = spotXY(i), s = S.spots[i];
    var heat = s && s.link == null && !s.burnt ? 0.5 + 0.12 * Math.sin(bgT * 5 + i) : 0.18;
    if (active) TA.glow(ctx, p.x, p.y, SPOT_R + 20, '#ff7a2a', heat * 0.55);
    ctx.fillStyle = active ? '#171b2a' : '#141724';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, SPOT_R + 4, (SPOT_R + 4) * 0.72, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = active ? 'rgba(255,138,60,0.35)' : 'rgba(120,130,170,0.15)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, SPOT_R + 4, (SPOT_R + 4) * 0.72, 0, 0, 6.283); ctx.stroke();
    if (active && !s) {
      // an empty spot invites a pour: a soft plus that pulses when orders wait
      var want = openDemand() > 0 ? 0.5 + 0.5 * Math.sin(bgT * 4 + i) : 0.2;
      ctx.strokeStyle = 'rgba(255,226,166,' + (0.18 + want * 0.35) + ')'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 9, p.y); ctx.lineTo(p.x + 9, p.y); ctx.moveTo(p.x, p.y - 9); ctx.lineTo(p.x, p.y + 9); ctx.stroke();
    }
  }
  function drawRing(ctx, x, y, rx, ry, cake) {
    var T = times(cake), tot = T.c + T.G + T.O, a0 = -Math.PI / 2;
    var seg = function (from, to, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, a0 + from / tot * 6.283, a0 + to / tot * 6.283); ctx.stroke(); };
    ctx.save(); ctx.lineCap = 'butt';
    seg(0, tot, 'rgba(10,12,22,0.85)', 10);
    seg(0, T.c, 'rgba(160,175,220,0.35)', 6);
    seg(T.c, T.c + T.G * PERFECT_AT, 'rgba(232,150,40,0.95)', 6);
    ctx.save(); ctx.shadowColor = '#fff1a8'; ctx.shadowBlur = 8; seg(T.c + T.G * PERFECT_AT, T.c + T.G, '#fff3b8', 9); ctx.restore();
    seg(T.c + T.G, tot, 'rgba(255,80,90,0.75)', 6);
    // progress fill and a bright head
    var t = Math.min(cake.t, tot), z = zoneOf(cake);
    ctx.globalAlpha = 0.9; seg(0, t, z === 'perfect' ? '#fff6c8' : z === 'golden' ? '#ffd166' : z === 'over' ? '#ff6b6b' : '#e6ecff', 3);
    ctx.globalAlpha = 1;
    var ang = a0 + t / tot * 6.283, hx = x + Math.cos(ang) * rx, hy = y + Math.sin(ang) * ry;
    TA.glow(ctx, hx, hy, 14, z === 'perfect' ? '#fff2b0' : '#ffffff', 0.5);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx, hy, 4.2, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawCake(g, ctx, i) {
    var s = S.spots[i];
    if (!s || s.link != null) return;
    var p = cakeXY(i), r = s.giant ? 100 : SPOT_R - 4, ry = r * (s.giant ? 0.5 : 0.66), x = p.x, y = p.y, lift = 0, sy = 1;
    if (s.anim && s.anim.k === 'pour') { var k = TA.ease(s.anim.t / 0.3); r *= 0.35 + 0.65 * k; ry *= 0.35 + 0.65 * k; }
    var showTop = null;
    if (s.anim && s.anim.k === 'flip') {
      var f = C(s.anim.t / 0.42, 0, 1);
      lift = Math.sin(f * Math.PI) * (s.giant ? 34 : 46); sy = Math.abs(Math.cos(f * Math.PI)); sy = Math.max(0.08, sy);
      if (f < 0.5) showTop = 'raw';
    }
    if (s.wob > 0) x += Math.sin(s.wob * 60) * 3;
    var rim = s.burnt ? BURNT : rimCol(s), z = s.burnt ? 'burnt' : zoneOf(s);
    // ring first (under the pancake edge)
    if (!s.burnt && !(s.anim && s.anim.k === 'flip')) drawRing(ctx, x, y, (s.giant ? 112 : SPOT_R + 6), (s.giant ? 112 : SPOT_R + 6) * (s.giant ? 0.5 : 0.78), s);
    if (z === 'perfect') TA.glow(ctx, x, y, r + 26, '#ffe08a', 0.35 + 0.2 * Math.sin(bgT * 14));
    else if (z === 'golden') TA.glow(ctx, x, y, r + 16, '#ffb347', 0.22);
    else if (z === 'over') TA.glow(ctx, x, y, r + 16, '#ff5a3a', 0.2 + 0.15 * Math.sin(bgT * 18));
    ctx.save();
    ctx.translate(x, y - lift); ctx.scale(1, sy);
    // shadow on the griddle while it flies
    // the side band (cooked underside shows at the edge)
    ctx.fillStyle = rgb(rim, 0.75); ctx.beginPath(); ctx.ellipse(0, ry * 0.16, r, ry, 0, 0, 6.283); ctx.fill();
    // top surface
    var topC;
    if (s.burnt) topC = BURNT;
    else if (s.side === 1 || showTop === 'raw') topC = mix(BATTER, rim, 0.3 + 0.2 * C(s.t / times(s).c, 0, 1));
    else topC = qCol(s.q1);
    var gr = ctx.createRadialGradient(-r * 0.25, -ry * 0.3, 2, 0, 0, r);
    gr.addColorStop(0, rgb(topC, 1.08)); gr.addColorStop(0.75, rgb(topC)); gr.addColorStop(1, rgb(mix(topC, rim, 0.6)));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, r, ry, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rgb(rim); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, r - 1.5, ry - 1, 0, 0, 6.283); ctx.stroke();
    if (!s.burnt && s.side === 1 && showTop !== 'done') {
      // bubbles rise and pop as the bottom cooks: the classic flip cue
      var u = s.t / times(s).c;
      ctx.fillStyle = 'rgba(160,110,50,0.35)'; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
      for (var b = 0; b < s.bub.length; b++) {
        var bb = s.bub[b];
        if (u < bb.at) continue;
        var br = bb.r * C((u - bb.at) * 4, 0.2, 1) * (s.giant ? 1.4 : 1);
        ctx.beginPath(); ctx.arc(bb.x * r, bb.y * ry, br, 0, 6.283); ctx.fill(); ctx.stroke();
      }
    } else if (!s.burnt && s.side === 2) {
      // a grill pattern on the cooked top
      ctx.strokeStyle = rgb(mix(topC, DARK, 0.35)); ctx.globalAlpha = 0.35; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, ry * 0.6, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (s.type === 'b' && !s.burnt) {
      for (var q = 0; q < s.berries.length; q++) {
        var be = s.berries[q];
        ctx.fillStyle = '#4b3bc8'; ctx.beginPath(); ctx.arc(be.x * r, be.y * ry, 4.2, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(200,190,255,0.7)'; ctx.beginPath(); ctx.arc(be.x * r - 1.3, be.y * ry - 1.4, 1.3, 0, 6.283); ctx.fill();
      }
    }
    if (s.giant && !s.burnt) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -ry * 0.35, r * 0.35, ry * 0.25, 0, 0, 6.283); ctx.fill(); }
    if (s.burnt) { ctx.fillStyle = 'rgba(255,90,40,' + (0.4 * (1 - s.bt)) + ')'; for (var e = 0; e < 5; e++) { ctx.beginPath(); ctx.arc(Math.cos(e * 1.7) * r * 0.5, Math.sin(e * 2.3) * ry * 0.5, 3, 0, 6.283); ctx.fill(); } }
    ctx.restore();
    // steam while cooking, smoke when overdone
    if (!s.burnt && !(s.anim && s.anim.k === 'flip')) {
      var smoky = z === 'over';
      ctx.strokeStyle = smoky ? 'rgba(180,180,190,0.45)' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = smoky ? 3 : 2;
      for (var st = 0; st < (smoky ? 3 : 2); st++) {
        var sx = x - 14 + st * 14, ph = (bgT * (smoky ? 1.6 : 0.9) + st * 0.37 + i * 0.2) % 1;
        ctx.globalAlpha = (1 - ph) * (smoky ? 0.9 : 0.6);
        ctx.beginPath(); ctx.moveTo(sx, y - ry - 2 - ph * 22); ctx.quadraticCurveTo(sx + Math.sin(ph * 6 + st) * 6, y - ry - 10 - ph * 22, sx, y - ry - 18 - ph * 22); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // a big "TAP" cue for brand new players while the gold is on
    if (S.day === 0 && !S.taught && (z === 'golden' || z === 'perfect')) {
      var bob = Math.sin(bgT * 8) * 4;
      label(ctx, s.side === 1 ? 'TAP TO FLIP' : 'TAP TO SERVE', x, y - ry - 26 + bob, 15, '#fff2b0');
    }
  }
  function drawFlying(g, ctx) {
    for (var i = 0; i < S.flying.length; i++) {
      var f = S.flying[i], k = TA.ease(f.t / f.dur), x = TA.lerp(f.x0, f.x1, k), y = TA.lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * 70;
      var sz = f.warm ? TA.lerp(1, 0.7, k) : TA.lerp(1, 0.6, k);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(k * Math.PI) * 0.4);
      if (f.perf) TA.glow(ctx, 0, 0, 34, '#ffe08a', 0.4);
      miniCake(ctx, 0, 0, (f.giant ? 54 : 34) * sz, 11 * sz, f.type, 2, f.perf);
      ctx.restore();
    }
  }
  function drawClosedGriddle(g, ctx) {
    // a cloth over the second griddle until it opens on Thursday
    var y = G2_Y, top = y - 62, h = 124, k = S.D.spots > 3 ? S.open2 : 0;
    if (k >= 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.translate(0, -k * 40);
    var gr = ctx.createLinearGradient(0, top, 0, top + h); gr.addColorStop(0, '#2a1d44'); gr.addColorStop(1, '#1a1330');
    ctx.fillStyle = gr; TA.rrect(ctx, 14, top + 4, W - 28, h - 8, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5;
    for (var sx = 30; sx < W - 20; sx += 24) { ctx.beginPath(); ctx.moveTo(sx, top + 8); ctx.lineTo(sx, top + h - 8); ctx.stroke(); }
    ctx.fillStyle = 'rgba(10,10,20,0.6)'; TA.rrect(ctx, 30, y - 46, W - 60, 92, 12); ctx.fill();
    if (S.day === 0) {
      label(ctx, 'HOW TO COOK', W / 2, y - 30, 13, COL.cyan);
      plain(ctx, '1  Tap an empty spot to pour', W / 2, y - 9, 14, '#e6ecff', 'center', '700');
      plain(ctx, '2  Tap in the gold to flip', W / 2, y + 11, 14, '#ffd166', 'center', '700');
      plain(ctx, '3  Gold again: it flies to the order', W / 2, y + 31, 14, '#e6ecff', 'center', '700');
    } else {
      label(ctx, 'SECOND GRIDDLE', W / 2, y - 14, 15, '#c4b5fd');
      plain(ctx, 'Opens on Thursday', W / 2, y + 12, 14, '#9fb0d8', 'center', '700');
    }
    ctx.restore();
  }
  function drawBar(g, ctx) {
    var bts = barButtons(); S.btns = bts;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fillRect(0, BAR_Y - 2, W, H - BAR_Y + 2);
    ctx.fillStyle = 'rgba(139,92,246,0.35)'; ctx.fillRect(0, BAR_Y - 2, W, 1.5);
    for (var i = 0; i < bts.length; i++) {
      var b = bts[i], sel = S.batter === b.id && b.on, x = b.x, y = b.y;
      var pulse = b.on && S.newPulse > 0 && ((b.id === 'b' && S.D.isNew === 'blue') || (b.id === 'g' && S.D.isNew === 'giant')) ? 0.5 + 0.5 * Math.sin(bgT * 9) : 0;
      ctx.fillStyle = sel ? 'rgba(53,217,242,0.16)' : 'rgba(255,255,255,0.04)'; TA.rrect(ctx, x, y, b.w, b.h, 14); ctx.fill();
      ctx.strokeStyle = sel ? COL.cyan : pulse ? 'rgba(255,209,102,' + (0.4 + pulse * 0.6) + ')' : 'rgba(160,170,220,0.22)'; ctx.lineWidth = sel ? 3 : 2 + pulse * 2;
      TA.rrect(ctx, x, y, b.w, b.h, 14); ctx.stroke();
      if (sel) TA.glow(ctx, x + b.w / 2, y + b.h / 2, 60, COL.cyan, 0.12);
      if (!b.on) {
        ctx.globalAlpha = 0.5;
        lockIcon(ctx, x + b.w / 2, y + 22);
        plain(ctx, b.name, x + b.w / 2, y + 42, 12, '#8892b0', 'center', '700');
        plain(ctx, 'from ' + b.lock, x + b.w / 2, y + 55, 10, '#6c7596', 'center', '600');
        ctx.globalAlpha = 1;
        continue;
      }
      jug(ctx, x + 26, y + b.h / 2 + 2, b.id, sel);
      plain(ctx, b.name, x + 80, y + b.h / 2 - 7, b.name.length > 6 ? 12 : 15, sel ? '#ffffff' : '#c8d4ff', 'center', '800');
      plain(ctx, b.id === 'g' ? '2 spots' : b.id === 'b' ? 'berries' : 'batter', x + 80, y + b.h / 2 + 11, 10, sel ? '#9feaf7' : '#7f8ab0', 'center', '600');
      if (g.ptr && g.ptr.type !== 'touch' && S.cursorVis) plain(ctx, ['Z', 'X', 'C'][i], x + b.w - 10, y + 10, 9, '#6c7596', 'center', '800');
    }
  }
  function lockIcon(ctx, x, y) {
    ctx.strokeStyle = '#8892b0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y - 4, 6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#8892b0'; TA.rrect(ctx, x - 9, y - 4, 18, 13, 3); ctx.fill();
  }
  function jug(ctx, x, y, id, sel) {
    var k = id === 'g' ? 0.95 : 0.85;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(230,240,255,0.9)';
    ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(12, -16); ctx.lineTo(15, 16); ctx.lineTo(-15, 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(230,240,255,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(16, 0, 7, -1.3, 1.3); ctx.stroke();
    ctx.fillStyle = id === 'b' ? '#7b6cf0' : id === 'g' ? '#ffd166' : '#f6e8c4';
    ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(13, -4); ctx.lineTo(14.5, 14); ctx.lineTo(-14.5, 14); ctx.closePath(); ctx.fill();
    if (id === 'b') { ctx.fillStyle = '#3a2ca8'; ctx.beginPath(); ctx.arc(-5, 4, 2.5, 0, 6.283); ctx.arc(5, 8, 2.5, 0, 6.283); ctx.arc(2, 0, 2.2, 0, 6.283); ctx.fill(); }
    if (id === 'g') { plain(ctx, 'XL', 0, 5, 10, '#3a2208', 'center', '900'); }
    ctx.restore();
  }

  /* ---------- the world ---------- */
  function draw(g, ctx) {
    if (FAST || !S) return;
    drawBackground(g, ctx);
    var k;
    for (k = 0; k < 3; k++) if (S.seats[k]) drawCustomer(g, ctx, S.seats[k]);
    drawCounter(g, ctx);
    for (k = 0; k < 3; k++) if (S.seats[k]) drawPlate(g, ctx, S.seats[k]);
    for (k = 0; k < 3; k++) if (S.seats[k]) drawTicket(g, ctx, S.seats[k]);
    drawStrip(g, ctx);
    drawGriddle(g, ctx, 0, true);
    drawGriddle(g, ctx, 1, S.D.spots > 3);
    for (var i = 0; i < 6; i++) drawSpotWell(g, ctx, i, i < S.D.spots);
    drawClosedGriddle(g, ctx);
    if (g.state() === 'ready') drawDemo(g, ctx);
    for (i = 0; i < 6; i++) if (i < S.D.spots) drawCake(g, ctx, i);
    if (S.cursorVis && g.state() === 'play' && S.phase === 'play') {
      var cp = spotXY(S.cursor), cs = S.spots[S.cursor];
      if (cs && cs.link != null) cp = cakeXY(cs.link);
      ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -bgT * 20;
      ctx.beginPath(); ctx.ellipse(cp.x, cp.y, SPOT_R + 14, (SPOT_R + 14) * 0.8, 0, 0, 6.283); ctx.stroke(); ctx.restore();
    }
    drawFlying(g, ctx);
    drawBar(g, ctx);
    // the first order of the week: point at a spot so nobody waits
    if (S.day === 0 && !S.taught && S.phase === 'play' && g.state() === 'play' && openDemand() > 0) {
      var any = false;
      for (i = 0; i < 3; i++) if (S.spots[i]) any = true;
      if (!any && !S.flying.length) { var bob = Math.sin(bgT * 7) * 6; finger(ctx, SPOT_X[1] + 6, G1_Y + 18 + bob); label(ctx, 'TAP TO POUR', SPOT_X[1], G1_Y - 46 - bob * 0.3, 15, '#fff2b0'); }
    }
  }
  function finger(ctx, x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#fff1dc'; ctx.strokeStyle = '#1a1a2a'; ctx.lineWidth = 2;
    TA.rrect(ctx, -5, -14, 10, 26, 5); ctx.fill(); ctx.stroke();
    TA.rrect(ctx, -9, 4, 26, 22, 9); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  var demo = null;
  function mkDemoCust(seat, items, st, col, ears) {
    return { id: -1 - seat, seat: seat, x: seatX(seat, 2), items: items, st: st, q: st.map(function () { return false; }), plate: items.filter(function (it, i) { return st[i] === 2; }),
      pat: seat ? 30 : 18, patMax: 34, hurry: false, look: { col: col, ears: ears, hat: false, cheek: true }, enter: 1, leave: null, lt: 0, bob: seat * 2, blink: 2, happy: 0 };
  }
  function drawDemo(g, ctx) {
    if (!demo) {
      demo = [mkCake('p', false, null), mkCake('b', false, null), mkCake('p', false, null)];
      demo[0].t = 3.2; demo[1].side = 2; demo[1].q1 = 'perfect'; demo[1].t = 4.2; demo[2].t = 1.2;
      demo.forEach(function (c) { c.anim = null; });
    }
    var save = S.spots;
    if (!demo.cu) demo.cu = [mkDemoCust(0, ['p', 'p'], [2, 0], '#F472B6', 0), mkDemoCust(1, ['b'], [0], '#35D9F2', 2)];
    for (var d = 0; d < 2; d++) { drawCustomer(g, ctx, demo.cu[d]); }
    drawCounter(g, ctx);
    for (d = 0; d < 2; d++) { drawPlate(g, ctx, demo.cu[d]); drawTicket(g, ctx, demo.cu[d]); }
    S.spots = [demo[0], demo[1], demo[2], null, null, null];
    for (var i = 0; i < 3; i++) { demo[i].t = (demo[i].t + 1 / 60) % 5.6; if (demo[i].t < 0.1 && i !== 1) demo[i].t = 1.2; drawCake(g, ctx, i); }
    S.spots = save;
  }

  /* ---------- HUD and cards ---------- */
  function drawHud(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, HUD_H); gr.addColorStop(0, 'rgba(8,10,18,0.96)'); gr.addColorStop(1, 'rgba(17,21,34,0.92)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = 'rgba(139,92,246,0.4)'; ctx.fillRect(0, HUD_H - 1, W, 1);
    var D = S.D;
    plain(ctx, S.day > FINAL ? 'ENCORE' : 'DAY ' + (S.day + 1) + ' OF 7', 14, 15, 10, D.festival ? COL.pink : COL.cyan, 'left', '800');
    plain(ctx, D.name, 14, 33, D.name.length > 11 ? 14 : 17, '#ffffff', 'left', '900');
    // order goal
    var gx = 150, gw = 120, fr = C(S.served / D.goal, 0, 1);
    plain(ctx, 'ORDERS ' + S.served + ' / ' + D.goal, gx + gw / 2, 15, 11, '#e6ecff', 'center', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, gx, 26, gw, 10, 5); ctx.fill();
    ctx.fillStyle = D.festival ? COL.pink : COL.green; TA.rrect(ctx, gx, 26, Math.max(6, gw * fr), 10, 5); ctx.fill();
    for (var t = 1; t < D.goal; t++) { ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fillRect(gx + gw * t / D.goal - 0.5, 26, 1, 10); }
    // stars
    for (var i = 0; i < 3; i++) {
      var sx = 314 + i * 26, sy = 25, an = S.starAnim[i], on = i < S.stars;
      ctx.save();
      if (an > 0) { ctx.translate(sx, sy); ctx.scale(1 + an * 0.8, 1 + an * 0.8); ctx.translate(-sx, -sy); }
      if (on) { TA.glow(ctx, sx, sy, 18, COL.gold, 0.35); ctx.fillStyle = COL.gold; star(ctx, sx, sy, 10, true); }
      else { ctx.strokeStyle = an > 0 ? '#ff6b8a' : 'rgba(255,209,102,0.35)'; ctx.lineWidth = 2; star(ctx, sx, sy, 10, false); }
      ctx.restore();
    }
  }
  function drawNotes(ctx) {
    for (var i = 0; i < S.notes.length; i++) {
      var n = S.notes[i], a = C((1.6 - n.t) / 0.4, 0, 1), k = n.t < 0.12 ? 0.7 + n.t / 0.12 * 0.3 : 1;
      ctx.save(); ctx.globalAlpha = a; label(ctx, n.s, C(n.x, 70, W - 70), n.y - n.t * 14, Math.round(n.z * k), n.c); ctx.restore();
    }
  }
  function newsIcon(ctx, id, x, y) {
    if (id === 'blue') { miniCake(ctx, x, y, 22, 8, 'b', 2, false); }
    else if (id === 'perfect') { TA.glow(ctx, x, y, 26, '#ffe08a', 0.5); miniCake(ctx, x, y, 22, 8, 'p', 2, true); }
    else if (id === 'rush') { bolt(ctx, x, y, 1.8, COL.pink); }
    else if (id === 'giant') { miniCake(ctx, x, y, 30, 9, 'g', 2, false); plain(ctx, 'XL', x, y, 9, '#3a2208', 'center', '900'); }
    else if (id === 'griddle') { ctx.fillStyle = '#232a3f'; TA.rrect(ctx, x - 26, y - 12, 52, 24, 6); ctx.fill(); ctx.fillStyle = '#ff8a3c'; for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(x - 16 + k * 16, y, 6, 4, 0, 0, 6.283); ctx.fill(); } }
    else { ctx.fillStyle = COL.pink; star(ctx, x, y, 14, true); }
  }
  function drawResult(g, ctx) {
    var st = S.dayStats, a = C(S.resT / 0.3, 0, 1), nd = dayDef(S.day + 1), news = nd.isNew && !nd.encore ? NEWS[nd.isNew] : null;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,6,14,0.72)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
    var cw = 340, ch = news ? 430 : 290, cx = (W - cw) / 2, cy = (news ? 96 : 130) - (1 - a) * 20;
    ctx.fillStyle = 'rgba(17,21,34,0.97)'; TA.rrect(ctx, cx, cy, cw, ch, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.6)'; ctx.lineWidth = 2; TA.rrect(ctx, cx, cy, cw, ch, 20); ctx.stroke();
    plain(ctx, 'CAFÉ CLOSED FOR THE DAY', W / 2, cy + 26, 11, COL.cyan, 'center', '800');
    label(ctx, st.name + ' done!', W / 2, cy + 56, 28, '#ffffff');
    var rows = [['Orders served', st.orders], ['Perfect sides', st.perf], ['Points today', st.pts]];
    for (var i = 0; i < rows.length; i++) {
      plain(ctx, rows[i][0], cx + 34, cy + 94 + i * 26, 14, '#aab6dc', 'left', '600');
      plain(ctx, String(rows[i][1]), cx + cw - 34, cy + 94 + i * 26, 16, '#ffffff', 'right', '800');
    }
    plain(ctx, st.star ? 'A good day: +1 star back' : 'Stars are full', W / 2, cy + 178, 13, st.star ? COL.gold : '#8892b0', 'center', '700');
    var ny = cy + 206;
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(cx + 20, ny - 8, cw - 40, 1);
    plain(ctx, 'NEXT: ' + nd.name.toUpperCase() + ' · SERVE ' + nd.goal, W / 2, ny + 12, 13, nd.festival ? COL.pink : '#e6ecff', 'center', '800');
    plain(ctx, nd.sub, W / 2, ny + 32, 12, '#8892b0', 'center', '600');
    if (news) {
      var by = ny + 50;
      ctx.fillStyle = 'rgba(255,209,102,0.08)'; TA.rrect(ctx, cx + 16, by, cw - 32, 126, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 1.5; TA.rrect(ctx, cx + 16, by, cw - 32, 126, 14); ctx.stroke();
      newsIcon(ctx, nd.isNew, cx + 54, by + 30);
      plain(ctx, news.t, cx + 92, by + 30, 14, COL.gold, 'left', '900');
      wrap(ctx, news.s, W / 2, by + 62, cw - 52, 18, 13, '#e6ecff');
    }
    if (S.resT > 0.7) { ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(bgT * 5)); plain(ctx, 'Tap to open the café', W / 2, cy + ch - 24, 15, COL.cyan, 'center', '800'); }
    ctx.restore();
  }
  function endingButtons() {
    return [{ id: 'encore', x: 50, y: 438, w: 300, h: 56, t: 'Keep cooking (Encore days)' }, { id: 'finish', x: 50, y: 502, w: 300, h: 46, t: 'Finish and bank my score' }];
  }
  function drawEnding(g, ctx) {
    var a = C(S.resT / 0.4, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,6,14,0.75)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
    var cx = 30, cy = 110, cw = 340, ch = 470;
    ctx.fillStyle = 'rgba(17,21,34,0.97)'; TA.rrect(ctx, cx, cy, cw, ch, 22); ctx.fill();
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.5; TA.rrect(ctx, cx, cy, cw, ch, 22); ctx.stroke();
    TA.glow(ctx, W / 2, cy + 90, 120, COL.gold, 0.25 + 0.1 * Math.sin(bgT * 3));
    // a celebratory tall stack
    for (var i = 0; i < 6; i++) miniCake(ctx, W / 2, cy + 120 - i * 9, 46, 13, i % 2 ? 'b' : 'p', 2, true);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(W / 2 - 9, cy + 63, 18, 9);
    plain(ctx, 'THE WEEK IS DONE', W / 2, cy + 168, 12, COL.cyan, 'center', '800');
    label(ctx, 'Festival champion!', W / 2, cy + 198, 28, COL.gold);
    var rows = [['Score', S.score], ['Orders this week', S.totalServed], ['Perfect sides', S.perfects], ['Best streak', S.bestStreak]];
    for (var r = 0; r < rows.length; r++) {
      plain(ctx, rows[r][0], cx + 40, cy + 234 + r * 24, 14, '#aab6dc', 'left', '600');
      plain(ctx, String(rows[r][1]), cx + cw - 40, cy + 234 + r * 24, 16, '#ffffff', 'right', '800');
    }
    if (S.resT > 0.9) {
      var bts = endingButtons();
      for (var b = 0; b < bts.length; b++) {
        var bt = bts[b], pri = bt.id === 'encore';
        ctx.fillStyle = pri ? 'rgba(244,114,182,0.22)' : 'rgba(255,255,255,0.05)'; TA.rrect(ctx, bt.x, bt.y, bt.w, bt.h, 14); ctx.fill();
        ctx.strokeStyle = pri ? COL.pink : 'rgba(160,170,220,0.4)'; ctx.lineWidth = 2; TA.rrect(ctx, bt.x, bt.y, bt.w, bt.h, 14); ctx.stroke();
        plain(ctx, bt.t, W / 2, bt.y + bt.h / 2, pri ? 16 : 14, pri ? '#ffffff' : '#c8d4ff', 'center', '800');
      }
      plain(ctx, 'Keys: Space keeps cooking, F finishes', W / 2, cy + ch - 16, 11, '#6c7596', 'center', '600');
    }
    ctx.restore();
  }
  function drawTop(g, ctx) {
    if (FAST || !S) return;
    drawHud(g, ctx);
    if (g.state() !== 'play' && g.state() !== 'paused' && g.state() !== 'over') return;
    drawNotes(ctx);
    if (S.bannerT > 0 && S.phase === 'play') {
      // a slim banner over the warmer strip, so the griddle and the tickets stay in view
      var a = C(S.bannerT / 0.5, 0, 1), pop = 1 + Math.max(0, S.bannerT - 2.3) * 0.5, by = STRIP_Y + STRIP_H / 2;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(12,14,28,0.97)'; TA.rrect(ctx, 10, STRIP_Y - 2, W - 20, STRIP_H + 4, 12); ctx.fill();
      ctx.strokeStyle = S.festival ? COL.pink : COL.cyan; ctx.lineWidth = 2; TA.rrect(ctx, 10, STRIP_Y - 2, W - 20, STRIP_H + 4, 12); ctx.stroke();
      ctx.translate(W / 2, by); ctx.scale(pop, pop); ctx.translate(-W / 2, -by);
      label(ctx, (S.day > FINAL ? '' : 'DAY ' + (S.day + 1) + ' · ') + S.D.name.toUpperCase(), 24, by, 17, '#ffffff', 'left');
      label(ctx, 'Serve ' + S.D.goal + ' orders', W - 24, by, 16, S.festival ? COL.pink : COL.green, 'right');
      ctx.restore();
    }
    if (S.phase === 'result') drawResult(g, ctx);
    if (S.phase === 'ending') drawEnding(g, ctx);
  }
  function idle(g, dt) { bgT += dt; if (S) { tickNotes(dt); for (var a = 0; a < 3; a++) if (S.starAnim[a] > 0) S.starAnim[a] = Math.max(0, S.starAnim[a] - dt * 1.5); for (var k = 0; k < 3; k++) if (S.seats[k] && S.seats[k].leave) S.seats[k].lt += dt; } }

  /* ---------- input ---------- */
  function hitSpot(p) {
    var best = -1, bd = 1e9;
    for (var i = 0; i < S.D.spots; i++) {
      var q = spotXY(i), dx = p.x - q.x, dy = (p.y - q.y) * 1.2, d = dx * dx + dy * dy;
      if (d < HIT_R * HIT_R && d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function down(g, p) {
    if (S.phase === 'result') { continueOn(g); return; }
    if (S.phase === 'ending') {
      var bts = endingButtons();
      for (var b = 0; b < bts.length; b++) { var bt = bts[b]; if (p.x >= bt.x && p.x <= bt.x + bt.w && p.y >= bt.y && p.y <= bt.y + bt.h) { if (bt.id === 'encore') encore(g); else finishRun(g); } }
      return;
    }
    if (S.phase !== 'play') return;
    S.cursorVis = false;
    if (p.y >= BAR_Y - 4) {
      var bs = barButtons();
      for (var i = 0; i < bs.length; i++) if (p.x >= bs[i].x - 3 && p.x <= bs[i].x + bs[i].w + 3) { setBatter(g, bs[i].id); return; }
      return;
    }
    var s = hitSpot(p);
    if (s >= 0) { S.cursor = s; act(g, s); }
  }
  function key(g, k) {
    if (S.phase === 'result') { if (k === 'Space' || k === 'Enter') continueOn(g); return; }
    if (S.phase === 'ending') { if (k === 'Space' || k === 'Enter') encore(g); else if (k === 'KeyF') finishRun(g); return; }
    if (S.phase !== 'play') return;
    var m = /^(?:Digit|Numpad)([1-6])$/.exec(k);
    if (m) { var i = +m[1] - 1; if (i < S.D.spots) { S.cursor = i; S.cursorVis = true; act(g, i); } return; }
    if (k === 'KeyZ') { setBatter(g, 'p'); return; }
    if (k === 'KeyX') { setBatter(g, 'b'); return; }
    if (k === 'KeyC') { setBatter(g, 'g'); return; }
    if (k === 'KeyB') { var order = ['p', 'b', 'g'].filter(function (id) { return barButtons().filter(function (b) { return b.id === id; })[0].on; }); setBatter(g, order[(order.indexOf(S.batter) + 1) % order.length]); return; }
    var c = S.cursor, rows = S.D.spots > 3 ? 2 : 1;
    if (k === 'ArrowLeft' || k === 'KeyA') c = (c % 3 === 0) ? c + 2 : c - 1;
    else if (k === 'ArrowRight' || k === 'KeyD') c = (c % 3 === 2) ? c - 2 : c + 1;
    else if (k === 'ArrowUp' || k === 'KeyW') c = rows > 1 ? (c + 3) % 6 : c;
    else if (k === 'ArrowDown' || k === 'KeyS') c = rows > 1 ? (c + 3) % 6 : c;
    else if (k === 'Space' || k === 'Enter') { S.cursorVis = true; act(g, S.cursor); return; }
    else return;
    S.cursor = c; S.cursorVis = true; TA.sfx('tick');
  }

  /* ---------- wiring ---------- */
  if (DEBUG) {
    window.__flipcakes = function () { return S; };
    window.__flipcakesCore = { zoneOf: zoneOf, times: times, spotXY: spotXY, cakeXY: cakeXY, barButtons: barButtons, endingButtons: endingButtons, dayDef: dayDef, cycleTime: cycleTime, DAYS: DAYS, FINAL: FINAL, BAR_Y: BAR_Y,
      jump: function (d) { startDay(TA.current, d); } };
  }
  TA.run({
    slug: 'flip-cakes', width: W, height: H, maxScale: 1.25,
    waitAt: 0.27,
    coachAt: 0.13,
    waitForInput: true, waitText: 'Touch the griddle to open the café',
    coach: 'Tap a spot to pour. Tap in the gold to flip, then gold again to serve.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Seven café days up to the Festival, then Encore days for score. Three stars.' },
      { id: 'daily', label: "Today's run", hint: 'The same customers and orders for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: down,
    key: key
  });
})();
