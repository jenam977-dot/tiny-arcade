/* Count Flash: a quick-count brain game. A scatter of glowing shapes flashes
   for a moment and vanishes; then one question: how many pink circles, which
   colour had the most, were there more stars or squares, which colour was
   not there. Tap one of the options. The flash gets shorter and the scenes
   get busier and more mixed. Every question is checked when it is made: it
   has exactly one correct option, and "most" questions never have a tie at
   the top. After each answer the scene comes back and the right shapes are
   counted out one by one. Endless ends after three misses; Today's run is the
   same 20 questions for everyone. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, L = TA.lerp, W = 400, H = 640, PI = Math.PI, PI2 = PI * 2;
  var VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166', RED = '#ff4d6d';
  var PANEL = { x: 16, y: 84, w: 368, h: 340 };
  var DAILY_ROUNDS = 20, LIVES = 3, WOBBLE = 4, GAP = 10, MASK_T = 0.24;
  /* Endless: misses in the first WARMUP questions cost no heart; HEAL_STREAK right in a row (before question HEAL_UNTIL) win a lost heart back */
  var WARMUP = 5, HEAL_STREAK = 5, HEAL_UNTIL = 25;
  var COLS = [
    { id: 0, name: 'PINK', hex: '#F472B6' },
    { id: 1, name: 'CYAN', hex: '#35D9F2' },
    { id: 2, name: 'GOLD', hex: '#FFD166' },
    { id: 3, name: 'GREEN', hex: '#A3E635' },
    { id: 4, name: 'VIOLET', hex: '#A78BFA' }
  ];
  var SHAPES = [
    { id: 0, name: 'CIRCLE', many: 'CIRCLES' },
    { id: 1, name: 'SQUARE', many: 'SQUARES' },
    { id: 2, name: 'TRIANGLE', many: 'TRIANGLES' },
    { id: 3, name: 'STAR', many: 'STARS' },
    { id: 4, name: 'CROSS', many: 'CROSSES' }
  ];

  function shuffle(rng, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }

  /* ---------- difficulty by step d (Endless: the question; Today's run: compressed into 20) ---------- */
  function colorsFor(d) { return d < 2 ? 2 : d < 5 ? 3 : d < 10 ? 4 : 5; }
  function shapesFor(d) { return d < 2 ? 2 : d < 6 ? 3 : d < 12 ? 4 : 5; }
  function countFor(rng, d) { return Math.min(22, 5 + Math.floor(d * 0.6)) + rng.int(0, 2); }
  function flashFor(d, type, qFirst) { return Math.max(0.7, 2.3 - d * 0.055) + (type === 'total' ? 0.45 : 0) + (qFirst ? 0.3 : 0); }
  function askFor(d, type) { return Math.max(3.4, 6.5 - d * 0.1) + (type === 'cmp' ? 0 : 0.3); }
  function radiusFor(d) { return Math.max(15, 25 - d * 0.42); }
  function marginFor(d) { return d < 8 ? 2 : 1; }
  function dOf(mode, r) { return mode === 'daily' ? Math.round(r * 1.6) : r; }
  function typesFor(d) {
    var t = ['cShape', 'cColor'];
    if (d >= 2) t.push('cBoth', 'cBoth');
    if (d >= 4) t.push('mostC', 'mostS');
    if (d >= 6) t.push('cmp', 'cmp');
    if (d >= 9) t.push('total', 'missC', 'missS');
    return t;
  }

  /* ---------- scene ---------- */
  function placeItems(rng, n, rad) {
    for (var pass = 0; pass < 30; pass++) {
      var items = [], ok = true;
      for (var i = 0; i < n && ok; i++) {
        var r = rad * (0.88 + rng() * 0.24), placed = false;
        for (var t = 0; t < 260; t++) {
          var m = r + WOBBLE + 4;
          var x = PANEL.x + m + rng() * (PANEL.w - 2 * m), y = PANEL.y + m + rng() * (PANEL.h - 2 * m), clash = false;
          for (var j = 0; j < items.length; j++) {
            var o = items[j];
            if (Math.hypot(o.x - x, o.y - y) < o.r + r + GAP + 2 * WOBBLE) { clash = true; break; }
          }
          if (!clash) { items.push({ x: x, y: y, r: r, c: 0, s: 0, ph: rng() * PI2, wf: 1.5 + rng() * 1.5 }); placed = true; break; }
        }
        if (!placed) ok = false;
      }
      if (ok) return items;
      rad *= 0.94;
    }
    throw new Error('count-flash: could not place ' + n + ' shapes');
  }
  function tally(items) {
    var col = [0, 0, 0, 0, 0], shp = [0, 0, 0, 0, 0], pair = {};
    items.forEach(function (it) { col[it.c]++; shp[it.s]++; pair[it.c + ',' + it.s] = (pair[it.c + ',' + it.s] || 0) + 1; });
    return { col: col, shp: shp, pair: function (c, s) { return pair[c + ',' + s] || 0; } };
  }
  function makeScene(rng, d, type) {
    var nc = colorsFor(d), ns = shapesFor(d), n = countFor(rng, d);
    if (type === 'missC') nc = 4;
    if (type === 'missS') ns = 4;
    if (type === 'total') n = Math.min(n, Math.min(13, 7 + Math.floor(d / 5)));
    n = Math.max(n, Math.max(nc, ns) + 1);
    var cols = shuffle(rng, range(5)).slice(0, nc), shps = shuffle(rng, range(5)).slice(0, ns);
    var items = placeItems(rng, n, radiusFor(d));
    // every active colour and shape shows at least once, the rest at random
    var cDeck = cols.slice(), sDeck = shps.slice();
    while (cDeck.length < n) cDeck.push(cols[Math.floor(rng() * nc)]);
    while (sDeck.length < n) sDeck.push(shps[Math.floor(rng() * ns)]);
    shuffle(rng, cDeck); shuffle(rng, sDeck);
    items.forEach(function (it, i) { it.c = cDeck[i]; it.s = sDeck[i]; });
    return { items: items, cols: cols, shps: shps };
  }

  /* ---------- questions ---------- */
  function numOpts(rng, truth) {
    var start = Math.max(0, truth - rng.int(0, 3)), out = [];
    for (var i = 0; i < 4; i++) out.push({ kind: 'num', value: start + i });
    return out;
  }
  function W_(s, c) { return [s, c || '#ffffff']; }
  /* Build a question of this type for this scene, or null if the scene does not suit it. */
  function buildQ(rng, d, type, sc, wantSame) {
    var T = tally(sc.items), q = { type: type }, i, best, second, k;
    if (type === 'cShape' || type === 'cColor') {
      var isS = type === 'cShape', list = shuffle(rng, (isS ? sc.shps : sc.cols).slice());
      for (i = 0; i < list.length; i++) {
        var v = isS ? T.shp[list[i]] : T.col[list[i]];
        if (v >= 1 && v <= 10) {
          q.truth = v; q.a = list[i]; q.dim = isS ? 's' : 'c';
          q.text = isS ? [W_('HOW MANY '), W_(SHAPES[q.a].many, GOLD), W_('?')] : [W_('HOW MANY '), W_(COLS[q.a].name, COLS[q.a].hex), W_(' SHAPES?')];
          q.opts = numOpts(rng, v);
          return q;
        }
      }
      return null;
    }
    if (type === 'cBoth') {
      var zero = d >= 8 && rng() < 0.12, pairs = [];
      sc.cols.forEach(function (c) { sc.shps.forEach(function (s) { pairs.push([c, s]); }); });
      shuffle(rng, pairs);
      for (i = 0; i < pairs.length; i++) {
        var pv = T.pair(pairs[i][0], pairs[i][1]);
        if (zero ? pv === 0 : pv >= 1 && pv <= 6) {
          q.truth = pv; q.a = pairs[i][0]; q.b = pairs[i][1];
          q.text = [W_('HOW MANY '), W_(COLS[q.a].name, COLS[q.a].hex), W_(' '), W_(SHAPES[q.b].many), W_('?')];
          q.opts = numOpts(rng, pv);
          return q;
        }
      }
      return null;
    }
    if (type === 'total') {
      q.truth = sc.items.length;
      if (q.truth > 13) return null;
      q.text = [W_('HOW MANY SHAPES '), W_('IN ALL', GOLD), W_('?')];
      q.opts = numOpts(rng, q.truth);
      return q;
    }
    if (type === 'mostC' || type === 'mostS') {
      var cnt = type === 'mostC' ? T.col : T.shp, m = marginFor(d);
      best = -1; second = -1; k = -1;
      for (i = 0; i < 5; i++) { if (cnt[i] > best) { second = best; best = cnt[i]; k = i; } else if (cnt[i] > second) second = cnt[i]; }
      if (best - second < m) return null;
      var dim = type === 'mostC' ? 'c' : 's', act = (dim === 'c' ? sc.cols : sc.shps).filter(function (x) { return x !== k; });
      var rest = range(5).filter(function (x) { return x !== k && act.indexOf(x) < 0; });
      var others = shuffle(rng, act).concat(shuffle(rng, rest)).slice(0, 3);
      q.truth = k; q.dim = dim;
      q.text = [W_('WHICH '), W_(dim === 'c' ? 'COLOUR' : 'SHAPE', GOLD), W_(' HAD THE '), W_('MOST', GOLD), W_('?')];
      q.opts = shuffle(rng, [k].concat(others)).map(function (x) { return { kind: dim, value: x }; });
      return q;
    }
    if (type === 'cmp') {
      var byS = rng() < 0.5, pool = (byS ? sc.shps : sc.cols).slice(), want = wantSame ? 'same' : 'diff';
      if (pool.length < 2) return null;
      shuffle(rng, pool);
      var A = pool[0], B = pool[1], ca = byS ? T.shp[A] : T.col[A], cb = byS ? T.shp[B] : T.col[B];
      var md = d < 12 ? 2 : 1;
      if (want === 'same' ? ca !== cb : Math.abs(ca - cb) < md) return null;
      q.a = A; q.b = B; q.dim = byS ? 's' : 'c'; q.ca = ca; q.cb = cb;
      q.truth = ca > cb ? 0 : cb > ca ? 1 : 2;
      q.text = byS ? [W_('MORE '), W_(SHAPES[A].many, GOLD), W_(' OR '), W_(SHAPES[B].many, GOLD), W_('?')]
        : [W_('MORE '), W_(COLS[A].name, COLS[A].hex), W_(' OR '), W_(COLS[B].name, COLS[B].hex), W_('?')];
      q.opts = [{ kind: q.dim, value: A }, { kind: q.dim, value: B }, { kind: 'same', value: -1 }];
      return q;
    }
    if (type === 'missC' || type === 'missS') {
      var dm = type === 'missC' ? 'c' : 's', present = (dm === 'c' ? sc.cols : sc.shps), absent = range(5).filter(function (x) { return present.indexOf(x) < 0; });
      var cc = dm === 'c' ? T.col : T.shp;
      if (absent.length !== 1 || present.some(function (x) { return cc[x] < 1; })) return null;
      q.truth = absent[0]; q.dim = dm;
      q.text = [W_('WHICH '), W_(dm === 'c' ? 'COLOUR' : 'SHAPE', GOLD), W_(' WAS '), W_('NOT', RED), W_(' THERE?')];
      q.opts = shuffle(rng, [absent[0]].concat(shuffle(rng, present.slice()).slice(0, 3))).map(function (x) { return { kind: dm, value: x }; });
      return q;
    }
    return null;
  }

  /* Which options are right, worked out straight from the shapes (used to check every question). */
  function judge(rd) {
    var T = tally(rd.items), q = rd.q;
    return q.opts.map(function (o) {
      switch (q.type) {
        case 'cShape': return o.value === T.shp[q.a];
        case 'cColor': return o.value === T.col[q.a];
        case 'cBoth': return o.value === T.pair(q.a, q.b);
        case 'total': return o.value === rd.items.length;
        case 'mostC': case 'mostS':
          var cnt = q.type === 'mostC' ? T.col : T.shp;
          for (var i = 0; i < 5; i++) if (i !== o.value && cnt[i] >= cnt[o.value]) return false;
          return true;
        case 'cmp':
          var a = q.dim === 's' ? T.shp[q.a] : T.col[q.a], b = q.dim === 's' ? T.shp[q.b] : T.col[q.b];
          return o.kind === 'same' ? a === b : o.value === q.a ? a > b : b > a;
        case 'missC': return T.col[o.value] === 0;
        case 'missS': return T.shp[o.value] === 0;
      }
      return false;
    });
  }

  /* recent: the types of the last questions (or one type), not asked again right away */
  function makeRound(rng, d, recent) {
    recent = recent ? [].concat(recent) : [];
    var all = typesFor(d), types = all.filter(function (t) { return recent.indexOf(t) < 0; });
    if (!types.length) types = all;
    var type = rng.pick(types), sc, q = null, tries = 0, wantSame = rng() < 0.2;
    for (tries = 0; tries < 160 && !q; tries++) {
      if (tries === 50) wantSame = false;
      if (tries === 100) type = 'cShape';
      sc = makeScene(rng, d, type);
      q = buildQ(rng, d, type, sc, wantSame);
    }
    if (!q) throw new Error('count-flash: no question for d=' + d);
    var qFirst = d < 3;
    var rd = { d: d, type: q.type, items: sc.items, cols: sc.cols, shps: sc.shps, q: q, n: sc.items.length, qFirst: qFirst, wobble: d >= 14, flash: flashFor(d, q.type, qFirst), ask: askFor(d, q.type) };
    var right = judge(rd), nRight = 0;
    right.forEach(function (r, i) { if (r) { nRight++; rd.correct = i; } });
    if (nRight !== 1) throw new Error('count-flash: question with ' + nRight + ' right options');
    rd.marks = marksFor(rd);
    return rd;
  }

  /* the shapes counted out on the reveal, in reading order: [{i, col}] */
  function marksFor(rd) {
    var q = rd.q, out = [];
    function add(test, col) {
      var list = [];
      rd.items.forEach(function (it, i) { if (test(it)) list.push(i); });
      list.sort(function (a, b) { var A = rd.items[a], B = rd.items[b]; return Math.abs(A.y - B.y) < 22 ? A.x - B.x : A.y - B.y; });
      list.forEach(function (i, j) { out.push({ i: i, col: col, n: j + 1 }); });
    }
    if (q.type === 'cShape') add(function (it) { return it.s === q.a; }, GOLD);
    else if (q.type === 'cColor') add(function (it) { return it.c === q.a; }, COLS[q.a].hex);
    else if (q.type === 'cBoth') add(function (it) { return it.c === q.a && it.s === q.b; }, COLS[q.a].hex);
    else if (q.type === 'total') add(function () { return true; }, GOLD);
    else if (q.type === 'mostC') add(function (it) { return it.c === q.truth; }, COLS[q.truth].hex);
    else if (q.type === 'mostS') add(function (it) { return it.s === q.truth; }, GOLD);
    else if (q.type === 'cmp') {
      add(function (it) { return q.dim === 's' ? it.s === q.a : it.c === q.a; }, q.dim === 's' ? CYAN : COLS[q.a].hex);
      add(function (it) { return q.dim === 's' ? it.s === q.b : it.c === q.b; }, q.dim === 's' ? PINK : COLS[q.b].hex);
    }
    return out;
  }

  /* ---------- layout ---------- */
  function optRect(i, n) {
    var w = 176, h = 72, y0 = 470, y1 = 554;
    if (n === 3) return i < 2 ? { x: i ? 208 : 16, y: y0, w: w, h: h } : { x: 112, y: y1, w: w, h: h };
    return { x: i % 2 ? 208 : 16, y: i < 2 ? y0 : y1, w: w, h: h };
  }
  function optAt(x, y) {
    if (!S || !S.rd) return -1;
    var n = S.rd.q.opts.length;
    for (var i = 0; i < n; i++) {
      var r = optRect(i, n);
      if (x >= r.x - 5 && x <= r.x + r.w + 5 && y >= r.y - 5 && y <= r.y + r.h + 5) return i;
    }
    return -1;
  }

  var S;

  function newRun(g) {
    S = {
      r: 0, rd: null, phase: 'get', pt: 0, anim: S ? S.anim : 0,
      misses: 0, streak: 0, bestStreak: 0, solved: 0, fastest: 0, busiest: 0, shortest: 0, result: '', picked: -1,
      sel: 0, kbd: false, banner: '', bannerT: 0, bannerC: GOLD, tickT: 0, lastPts: 0, heartT: [0, 0, 0], healT: [0, 0, 0],
      daily: g.mode === 'daily', rounds: null, seen: {}, overSent: false, markT: 0, marksShown: 0, askLeft: 0,
      deco: []
    };
    for (var i = 0; i < 14; i++) S.deco.push({ x: Math.random() * W, y: Math.random() * H, r: 5 + Math.random() * 10, s: i % 5, c: COLS[i % 5].hex, v: 5 + Math.random() * 9, a: Math.random() * PI2 });
    if (S.daily) {
      S.rounds = [];
      var recent = [];
      for (var r = 0; r < DAILY_ROUNDS; r++) { var rd = makeRound(g.rng, dOf('daily', r), recent); recent = [rd.type].concat(recent).slice(0, 2); S.rounds.push(rd); }
    }
    beginRound(g, 0, true);
  }

  function multFor(streak) { return Math.min(5, 1 + Math.floor(streak / 3)); }

  var NOTES = {
    cBoth: ['NEW: COLOUR AND SHAPE', PINK], mostC: ['NEW: WHICH HAD THE MOST?', GOLD], cmp: ['NEW: MORE OF WHICH?', CYAN],
    total: ['NEW: COUNT THEM ALL', GOLD], missC: ['NEW: WHAT WAS MISSING?', RED], missS: ['NEW: WHAT WAS MISSING?', RED]
  };
  function beginRound(g, r, first) {
    if (S.rd) S.recent = [S.rd.type].concat(S.recent || []).slice(0, 2);
    S.r = r;
    S.rd = S.daily ? S.rounds[r] : makeRound(g.rng, dOf('endless', r), S.recent);
    var rd = S.rd;
    S.phase = 'get'; S.pt = 0; S.getT = first ? 1.25 : rd.qFirst ? 1.0 : 0.62;
    S.picked = -1; S.result = ''; S.tickT = 0; S.marksShown = 0; S.markT = 0;
    if (S.sel >= rd.q.opts.length) S.sel = 0;
    g.stat('round', S.daily ? (r + 1) + '/' + DAILY_ROUNDS : r + 1);
    g.stat('streak', S.streak);
    var note = null;
    var key = rd.type === 'mostS' ? 'mostC' : rd.type;
    if (NOTES[key] && !S.seen[key]) note = NOTES[key];
    else if (!rd.qFirst && !S.seen.after) note = ['NOW THE QUESTION COMES AFTER', GOLD];
    else if (rd.wobble && !S.seen.wobble) note = ['NEW: WOBBLING SHAPES', GREEN];
    S.seen[key] = 1; if (!rd.qFirst) S.seen.after = 1; if (rd.wobble) S.seen.wobble = 1;
    if (note && !first) { S.banner = note[0]; S.bannerC = note[1]; S.bannerT = 1.6; S.getT += 0.5; g.sfx('power'); }
    if (first) { S.banner = 'COUNT FAST, THE SHAPES VANISH'; S.bannerC = CYAN; S.bannerT = 1.25; }
    else if (!S.daily && r === WARMUP && !note) { S.banner = 'WARM-UP OVER: MISSES COST HEARTS'; S.bannerC = PINK; S.bannerT = 1.6; S.getT += 0.5; g.sfx('power'); }
  }

  function startFlash(g) {
    S.phase = 'flash'; S.pt = 0;
    var rd = S.rd;
    TA.tone({ f: 1400, f2: 2200, d: 0.08, type: 'sine', v: 0.1 });
    TA.tone({ noise: true, f: 5000, d: 0.06, v: 0.05, hp: true });
    g.fx.flash('#ffffff', 0.08);
    if (rd.n > S.busiest) S.busiest = rd.n;
    if (!S.shortest || rd.flash < S.shortest) S.shortest = rd.flash;
  }
  function startMask(g) {
    S.phase = 'mask'; S.pt = 0;
    TA.tone({ noise: true, f: 3000, f2: 300, d: 0.22, v: 0.09 });
    var rd = S.rd;
    for (var i = 0; i < rd.items.length; i++) {
      var it = rd.items[i];
      g.fx.burst(it.x, it.y, COLS[it.c].hex, 3, 70, 1.8, 0.3);
    }
  }
  function startAsk(g) {
    S.phase = 'ask'; S.pt = 0; S.askLeft = S.rd.ask;
    g.sfx('blip');
  }

  /* ---------- actions ---------- */
  function pick(g, i) {
    var rd = S.rd;
    if (S.phase !== 'ask' || i < 0 || i >= rd.q.opts.length) return;
    var tr = optRect(i, rd.q.opts.length), cx = tr.x + tr.w / 2, cy = tr.y + tr.h / 2;
    var took = rd.ask - S.askLeft;
    S.picked = i; S.phase = 'reveal'; S.pt = 0;
    if (i === rd.correct) {
      var frac = C(S.askLeft / rd.ask, 0, 1), quick = frac > 0.6;
      var before = multFor(S.streak);
      S.streak++; S.solved++;
      if (S.streak > S.bestStreak) S.bestStreak = S.streak;
      if (!S.fastest || took < S.fastest) S.fastest = took;
      var mult = multFor(S.streak);
      var pts = Math.round((10 + 2 * rd.n) * (1 + frac)) * mult;
      g.addScore(pts); S.lastPts = pts; S.result = 'ok'; S.quickHit = quick;
      g.fx.burst(cx, cy, GREEN, 16 + Math.min(16, S.streak * 2), 240, 3);
      g.fx.ring(cx, cy, GREEN, 80, 0.45);
      g.fx.text(cx, tr.y - 6, '+' + pts, quick ? GOLD : '#ffffff', 20 + Math.min(10, S.streak));
      g.sfx('coin', Math.min(9, S.streak));
      if (!S.daily && S.misses > 0 && S.r < HEAL_UNTIL && S.streak % HEAL_STREAK === 0) {
        S.misses--; S.heartT[S.misses] = 0; S.healT[S.misses] = 0.001;
        var hx2 = W / 2 + (S.misses - 1) * 30;
        g.fx.burst(hx2, 30, PINK, 16, 180, 2.6); g.fx.ring(hx2, 30, PINK, 26, 0.45);
        g.fx.text(W / 2, PANEL.y + PANEL.h - 26, 'HEART BACK', PINK, 20);
        [0, 2, 4, 7].forEach(function (k, j) { TA.tone({ f: TA.note(k, 523), d: 0.14, type: 'triangle', v: 0.12, at: j * 0.06 }); });
      }
      if (mult > before) {
        g.sfx('combo', mult); g.fx.text(W / 2, PANEL.y + 40, 'x' + mult + ' MULTIPLIER', PINK, 28);
        g.fx.flash(VIOLET, 0.14); g.fx.shake(4, 0.15);
      }
      g.buzz(12);
    } else {
      miss(g, 'wrong', cx, cy);
    }
    S.revealT = revealLen(rd);
    g.stat('streak', S.streak);
  }

  function revealLen(rd) {
    var k = rd.marks.length, step = markStep(rd);
    return Math.max(S.result === 'ok' ? 1.35 : 2.1, 0.35 + k * step + (S.result === 'ok' ? 0.7 : 1.1));
  }
  function markStep(rd) { return Math.min(0.13, 1.1 / Math.max(1, rd.marks.length)); }

  function miss(g, why, cx, cy) {
    S.result = why; S.streak = 0;
    var free = !S.daily && S.r < WARMUP;
    if (!S.daily && !free) { S.misses++; S.heartT[S.misses - 1] = 0.001; S.healT[S.misses - 1] = 0; }
    if (free) { g.fx.shake(4, 0.2); g.fx.flash('#ff2e5b', 0.08); }
    else { g.fx.shake(9, 0.3); g.fx.flash('#ff2e5b', 0.2); g.fx.hitstop(0.06); }
    g.fx.burst(cx, cy, RED, 14, 200, 2.8);
    if (why === 'slow') g.fx.text(W / 2, PANEL.y + PANEL.h / 2, 'TOO SLOW', RED, 30);
    if (free) { g.fx.text(W / 2, PANEL.y + PANEL.h - 26, 'WARM-UP: NO HEART LOST', CYAN, 16); TA.tone({ f: 440, f2: 520, d: 0.14, type: 'sine', v: 0.1 }); TA.tone({ f: 392, d: 0.16, type: 'sine', v: 0.08, at: 0.1 }); g.sfx('miss'); g.buzz(20); return; }
    if (!S.daily) g.fx.burst(W / 2 + (S.misses - 2) * 30, 30, PINK, 12, 160, 2.4);
    g.sfx(why === 'slow' ? 'hurt' : 'hit'); g.sfx('miss'); g.buzz([30, 30, 50]);
  }

  function finishReveal(g) {
    var done = S.daily ? S.r + 1 >= DAILY_ROUNDS : S.misses >= LIVES;
    if (!done) { beginRound(g, S.r + 1); return; }
    S.phase = 'end'; S.pt = 0;
    if (!S.overSent) {
      S.overSent = true;
      var stats = [['Correct', S.daily ? S.solved + '/' + DAILY_ROUNDS : S.solved], ['Best streak', S.bestStreak],
        ['Fastest answer', S.fastest ? S.fastest.toFixed(1) + 's' : '-'], ['Busiest scene', S.busiest + ' shapes']];
      g.over(S.daily ? {
        title: "Today's run done", message: 'You got ' + S.solved + ' of ' + DAILY_ROUNDS + ' right. The shortest flash was ' + S.shortest.toFixed(2) + 's. Same questions for everyone today.', stats: stats, delay: 350
      } : {
        title: 'Three misses', message: 'You got ' + S.solved + ' right and reached question ' + (S.r + 1) + ', with flashes down to ' + S.shortest.toFixed(2) + 's.', stats: stats, delay: 350
      });
    }
  }

  /* ---------- update ---------- */
  function animDeco(dt) {
    S.deco.forEach(function (o) { o.a += dt * 0.3; o.y -= o.v * dt; if (o.y < -30) { o.y = H + 30; o.x = Math.random() * W; } });
  }
  function update(g, dt) {
    S.anim += dt; S.pt += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    for (var h = 0; h < 3; h++) { if (S.heartT[h] > 0) S.heartT[h] += dt; if (S.healT[h] > 0) { S.healT[h] += dt; if (S.healT[h] > 0.6) S.healT[h] = 0; } }
    animDeco(dt);
    var rd = S.rd;
    if (S.phase === 'get') {
      var left = S.getT - S.pt;
      if (left < 0.45 && S.tickT !== 1) { S.tickT = 1; g.sfx('tick'); }
      if (S.pt >= S.getT) startFlash(g);
    } else if (S.phase === 'flash') {
      if (S.pt >= rd.flash) startMask(g);
    } else if (S.phase === 'mask') {
      if (S.pt >= MASK_T) startAsk(g);
    } else if (S.phase === 'ask') {
      S.askLeft -= dt;
      if (S.askLeft < 2 && S.askLeft > 0) {
        S.tickT -= dt;
        if (S.tickT <= 0) { g.sfx('tick'); S.tickT = S.askLeft < 1 ? 0.18 : 0.36; }
      }
      if (S.askLeft <= 0) {
        S.askLeft = 0; S.phase = 'reveal'; S.pt = 0; S.picked = -1;
        var tr = optRect(rd.correct, rd.q.opts.length);
        miss(g, 'slow', tr.x + tr.w / 2, tr.y + tr.h / 2);
        S.revealT = revealLen(rd);
        g.stat('streak', 0);
      }
    } else if (S.phase === 'reveal') {
      var step = markStep(rd), want = Math.min(rd.marks.length, Math.floor(Math.max(0, S.pt - 0.3) / step) + (S.pt > 0.3 ? 1 : 0));
      while (S.marksShown < want) {
        var mk = rd.marks[S.marksShown], it = rd.items[mk.i];
        S.marksShown++;
        TA.tone({ f: TA.note(Math.min(13, mk.n - 1), 440), d: 0.06, type: 'triangle', v: 0.09 });
        g.fx.ring(it.x, it.y, mk.col, it.r + 12, 0.3);
      }
      if (S.pt >= S.revealT) finishReveal(g);
    }
  }

  /* ---------- drawing ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (glowCache[color] = c);
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  function shapePath(ctx, s, x, y, r) {
    ctx.beginPath();
    if (s === 0) ctx.arc(x, y, r, 0, PI2);
    else if (s === 1) { var q = r * 0.84; TA.rrect(ctx, x - q, y - q, q * 2, q * 2, r * 0.18); }
    else if (s === 2) {
      var tr = r * 1.12;
      ctx.moveTo(x, y - tr); ctx.lineTo(x + tr * 0.94, y + tr * 0.62); ctx.lineTo(x - tr * 0.94, y + tr * 0.62); ctx.closePath();
    } else if (s === 3) {
      var R = r * 1.12, ri = R * 0.46;
      for (var k = 0; k < 10; k++) { var a = -PI / 2 + k * PI / 5, rr = k % 2 ? ri : R; ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath();
    } else {
      var A = r * 0.95, B = r * 0.36;
      ctx.moveTo(x - B, y - A); ctx.lineTo(x + B, y - A); ctx.lineTo(x + B, y - B); ctx.lineTo(x + A, y - B); ctx.lineTo(x + A, y + B);
      ctx.lineTo(x + B, y + B); ctx.lineTo(x + B, y + A); ctx.lineTo(x - B, y + A); ctx.lineTo(x - B, y + B); ctx.lineTo(x - A, y + B);
      ctx.lineTo(x - A, y - B); ctx.lineTo(x - B, y - B); ctx.closePath();
    }
  }
  function drawItem(ctx, s, x, y, r, col, a, fillA) {
    if (a <= 0 || r <= 0.5) return;
    glow(ctx, x, y, r * 2.1, col, 0.42 * a);
    ctx.save();
    shapePath(ctx, s, x, y, r);
    ctx.globalAlpha = a * (fillA == null ? 0.34 : fillA); ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = a; ctx.lineWidth = Math.max(2, r * 0.15); ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.stroke();
    ctx.restore();
  }

  function drawBg(g, ctx) {
    ctx.fillStyle = '#080A12'; ctx.fillRect(0, 0, W, H);
    var t = S.anim;
    glow(ctx, 70 + Math.sin(t * 0.2) * 40, 230 + Math.cos(t * 0.17) * 50, 240, VIOLET, 0.2);
    glow(ctx, 330 + Math.cos(t * 0.18) * 40, 520 + Math.sin(t * 0.22) * 40, 240, BLUE, 0.18);
    ctx.save(); ctx.globalAlpha = 0.12; ctx.lineWidth = 1.4;
    S.deco.forEach(function (o) { ctx.strokeStyle = o.c; shapePath(ctx, o.s, o.x, o.y, o.r); ctx.stroke(); });
    ctx.restore();
  }

  function heart(ctx, x, y, s, col, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-11, -2, -6, -11, 0, -5); ctx.bezierCurveTo(6, -11, 11, -2, 0, 6); ctx.fill();
    ctx.restore();
  }

  function drawHud(g, ctx) {
    var rd = S.rd;
    TA.text(ctx, 'QUESTION', 18, 22, 11, '#8a93b8', 'left', '700');
    TA.text(ctx, S.daily ? (S.r + 1) + '/' + DAILY_ROUNDS : String(S.r + 1), 18, 41, 22, '#ffffff', 'left', '900');
    if (S.daily) {
      for (var i = 0; i < DAILY_ROUNDS; i++) {
        var dx = W / 2 - 57 + (i % 10) * 12.6, dy = 18 + Math.floor(i / 10) * 12;
        ctx.fillStyle = i < S.r ? VIOLET : i === S.r ? GOLD : '#252a40';
        ctx.beginPath(); ctx.arc(dx, dy, 3.6, 0, PI2); ctx.fill();
      }
    } else {
      for (var h = 0; h < LIVES; h++) {
        var hx = W / 2 + (h - 1) * 30, lost = h < S.misses, ht = S.heartT[h];
        if (lost) heart(ctx, hx, 30, 1.15, '#252a40', 1);
        else { var hp = S.healT[h] > 0 ? 1 + 0.6 * Math.sin(S.healT[h] / 0.6 * Math.PI) : 1; glow(ctx, hx, 30, 18 * hp, PINK, 0.35); heart(ctx, hx, 30, (1.15 + 0.06 * Math.sin(S.anim * 5 + h)) * hp, PINK, 1); }
        if (lost && ht > 0 && ht < 0.5) heart(ctx, hx, 30 - ht * 30, 1.15 + ht * 1.5, PINK, 1 - ht * 2);
      }
      if (S.r < WARMUP) TA.text(ctx, 'WARM-UP · ' + (WARMUP - S.r) + ' LEFT', W / 2, 54, 11, CYAN, 'center', '800');
    }
    var mult = multFor(S.streak), toNext = 3 - S.streak % 3;
    TA.text(ctx, 'MULTIPLIER', W - 18, 22, 11, '#8a93b8', 'right', '700');
    TA.text(ctx, 'x' + mult, W - 18, 41, 22, mult >= 3 ? GOLD : mult > 1 ? PINK : '#8a93b8', 'right', '900');
    if (mult < 5) for (var p = 0; p < 3; p++) {
      ctx.fillStyle = p < 3 - toNext ? PINK : '#252a40';
      ctx.fillRect(W - 92 + p * 9, 38, 6, 6);
    }
    // the bar: gold while the shapes are up, cyan while you answer
    var bx = 16, by = 62, bw = W - 32, bh = 12, f = 0, mode = 'idle';
    if (S.phase === 'flash') { f = 1 - S.pt / rd.flash; mode = 'flash'; }
    else if (S.phase === 'get') { f = 1; mode = 'flash'; }
    else if (S.phase === 'mask') { f = 1; mode = 'ask'; }
    else if (S.phase === 'ask') { f = S.askLeft / rd.ask; mode = 'ask'; }
    else f = S.picked >= 0 ? S.askLeft / rd.ask : 0;
    f = C(f, 0, 1);
    ctx.fillStyle = '#111522'; TA.rrect(ctx, bx, by, bw, bh, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (f > 0) {
      var low = mode === 'ask' && f < 0.3;
      var gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (mode === 'flash') { gr.addColorStop(0, GOLD); gr.addColorStop(1, '#ffb347'); }
      else if (low) { gr.addColorStop(0, RED); gr.addColorStop(1, PINK); }
      else { gr.addColorStop(0, CYAN); gr.addColorStop(1, VIOLET); }
      ctx.save(); ctx.globalAlpha = (low && Math.floor(S.anim * 8) % 2 ? 0.6 : 1) * (mode === 'idle' ? 0.5 : 1);
      ctx.fillStyle = gr; TA.rrect(ctx, bx + 2, by + 2, Math.max(5, (bw - 4) * f), bh - 4, 4); ctx.fill(); ctx.restore();
      if (mode !== 'idle') glow(ctx, bx + 2 + (bw - 4) * f, by + bh / 2, 18, mode === 'flash' ? GOLD : low ? RED : CYAN, 0.6);
    }
  }

  function drawPanel(g, ctx) {
    var rd = S.rd, p = PANEL, ph = S.phase;
    ctx.fillStyle = 'rgba(17,21,34,0.9)'; TA.rrect(ctx, p.x, p.y, p.w, p.h, 18); ctx.fill();
    var edge = ph === 'flash' ? 'rgba(255,209,102,0.7)' : ph === 'ask' ? 'rgba(53,217,242,0.4)' : 'rgba(139,92,246,0.4)';
    ctx.strokeStyle = edge; ctx.lineWidth = 2; TA.rrect(ctx, p.x, p.y, p.w, p.h, 18); ctx.stroke();
    // corner brackets
    ctx.save(); ctx.strokeStyle = ph === 'flash' ? GOLD : CYAN; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.globalAlpha = 0.8;
    [[p.x + 10, p.y + 10, 1, 1], [p.x + p.w - 10, p.y + 10, -1, 1], [p.x + 10, p.y + p.h - 10, 1, -1], [p.x + p.w - 10, p.y + p.h - 10, -1, -1]].forEach(function (c) {
      ctx.beginPath(); ctx.moveTo(c[0], c[1] + 18 * c[3]); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0] + 18 * c[2], c[1]); ctx.stroke();
    });
    ctx.restore();
    var cx = p.x + p.w / 2, cy = p.y + p.h / 2, i, it;
    if (ph === 'get') {
      var k = C(S.pt / S.getT, 0, 1);
      ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.globalAlpha = 0.35 + 0.65 * k;
      ctx.beginPath(); ctx.arc(cx, cy, L(120, 26, TA.ease(k)), 0, PI2); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 12, cy); ctx.lineTo(cx + 12, cy); ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy + 12); ctx.stroke();
      ctx.restore();
      TA.text(ctx, 'GET READY', cx, cy + 62, 13, '#8a93b8', 'center', '800');
    } else if (ph === 'flash' || ph === 'mask') {
      var pop = ph === 'flash' ? TA.ease(S.pt / 0.08) : 1 - TA.ease(S.pt / MASK_T);
      for (i = 0; i < rd.items.length; i++) {
        it = rd.items[i];
        var ox = rd.wobble ? Math.sin(S.anim * it.wf * 2 + it.ph) * WOBBLE : 0, oy = rd.wobble ? Math.cos(S.anim * it.wf * 1.7 + it.ph) * WOBBLE : 0;
        drawItem(ctx, it.s, it.x + ox, it.y + oy, it.r * (ph === 'mask' ? pop : 0.7 + 0.3 * pop), COLS[it.c].hex, ph === 'mask' ? pop : 1);
      }
      if (ph === 'mask') {
        // a quick static wipe so nothing lingers
        ctx.save(); ctx.globalAlpha = 0.35 * (1 - S.pt / MASK_T);
        for (i = 0; i < 70; i++) { ctx.fillStyle = COLS[i % 5].hex; ctx.fillRect(p.x + 10 + Math.random() * (p.w - 20), p.y + 10 + Math.random() * (p.h - 20), 3, 3); }
        ctx.restore();
      }
    } else if (ph === 'ask') {
      // dim twinkles and a question mark: the shapes are gone
      ctx.save();
      for (i = 0; i < 40; i++) {
        var tx = p.x + 20 + ((i * 97) % 328), ty = p.y + 20 + ((i * 61) % 300);
        ctx.globalAlpha = 0.08 + 0.08 * Math.sin(S.anim * 3 + i);
        ctx.fillStyle = COLS[i % 5].hex; ctx.beginPath(); ctx.arc(tx, ty, 2, 0, PI2); ctx.fill();
      }
      ctx.restore();
      var pulse = 1 + 0.05 * Math.sin(S.anim * 5);
      glow(ctx, cx, cy, 110, VIOLET, 0.35);
      TA.text(ctx, '?', cx, cy + 4, Math.round(120 * pulse), 'rgba(196,181,253,0.85)', 'center', '900');
    } else if (ph === 'reveal' || ph === 'end') {
      var marked = {};
      for (i = 0; i < Math.min(S.marksShown, rd.marks.length); i++) marked[rd.marks[i].i] = rd.marks[i];
      var fade = TA.ease(S.pt / 0.2);
      for (i = 0; i < rd.items.length; i++) {
        it = rd.items[i];
        var mk = marked[i], col = COLS[it.c].hex;
        drawItem(ctx, it.s, it.x, it.y, it.r, col, mk ? 1 : 0.28 * fade + (1 - fade) * 0.9, mk ? 0.5 : 0.25);
      }
      for (var key in marked) {
        var m = marked[key]; it = rd.items[m.i];
        ctx.save();
        ctx.fillStyle = 'rgba(8,10,18,0.85)'; ctx.beginPath(); ctx.arc(it.x + it.r * 0.8, it.y - it.r * 0.8, 10, 0, PI2); ctx.fill();
        ctx.strokeStyle = m.col; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
        TA.text(ctx, String(m.n), it.x + it.r * 0.8, it.y - it.r * 0.8 + 0.5, 12, '#ffffff', 'center', '900');
      }
    }
  }

  /* text made of coloured parts, centred, shrunk to fit */
  function richText(ctx, parts, x, y, size, maxW) {
    var font = function (s) { return '900 ' + s + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; };
    ctx.font = font(size);
    var w = 0; parts.forEach(function (p) { w += ctx.measureText(p[0]).width; });
    if (w > maxW) { size = Math.floor(size * maxW / w); ctx.font = font(size); w = 0; parts.forEach(function (p) { w += ctx.measureText(p[0]).width; }); }
    var px = x - w / 2;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    parts.forEach(function (p) { ctx.fillStyle = p[1]; ctx.fillText(p[0], px, y); px += ctx.measureText(p[0]).width; });
  }

  function answerLine(rd) {
    var q = rd.q;
    switch (q.type) {
      case 'cShape': return [[q.truth + ' ' + (q.truth === 1 ? SHAPES[q.a].name : SHAPES[q.a].many), GOLD]];
      case 'cColor': return [[q.truth + ' ', '#ffffff'], [COLS[q.a].name, COLS[q.a].hex], [q.truth === 1 ? ' SHAPE' : ' SHAPES', '#ffffff']];
      case 'cBoth': return [[q.truth + ' ', '#ffffff'], [COLS[q.a].name, COLS[q.a].hex], [' ' + (q.truth === 1 ? SHAPES[q.b].name : SHAPES[q.b].many), '#ffffff']];
      case 'total': return [[q.truth + ' SHAPES IN ALL', GOLD]];
      case 'mostC': case 'mostS':
        var T = tally(rd.items), cnt = q.type === 'mostC' ? T.col : T.shp, sec = -1, si = 0;
        for (var i = 0; i < 5; i++) if (i !== q.truth && cnt[i] > sec) { sec = cnt[i]; si = i; }
        return q.type === 'mostC' ? [[COLS[q.truth].name + ' ' + cnt[q.truth], COLS[q.truth].hex], ['  beat  ', '#8a93b8'], [COLS[si].name + ' ' + sec, COLS[si].hex]]
          : [[SHAPES[q.truth].many + ' ' + cnt[q.truth], GOLD], ['  beat  ', '#8a93b8'], [SHAPES[si].many + ' ' + sec, '#ffffff']];
      case 'cmp':
        var an = q.dim === 's' ? SHAPES[q.a].many : COLS[q.a].name, bn = q.dim === 's' ? SHAPES[q.b].many : COLS[q.b].name;
        var ac = q.dim === 's' ? CYAN : COLS[q.a].hex, bc = q.dim === 's' ? PINK : COLS[q.b].hex;
        return [[an + ' ' + q.ca, ac], [q.ca > q.cb ? '  >  ' : q.ca < q.cb ? '  <  ' : '  =  ', '#ffffff'], [bn + ' ' + q.cb, bc]];
      case 'missC': return [['NO ', '#ffffff'], [COLS[q.truth].name, COLS[q.truth].hex], [' AT ALL', '#ffffff']];
      case 'missS': return [['NO ' + SHAPES[q.truth].many + ' AT ALL', GOLD]];
    }
    return [['', '#fff']];
  }

  function drawPrompt(g, ctx) {
    var rd = S.rd, y = 447, ph = S.phase;
    if (g.state() === 'ready') { TA.text(ctx, 'Count fast: the shapes vanish', W / 2, y, 15, '#8a93b8', 'center', '800'); return; }
    if (S.bannerT > 0 && (ph === 'get' || ph === 'flash') && !rd.qFirst) {
      var a = C(S.bannerT / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '900 14px system-ui, sans-serif';
      var bw = ctx.measureText(S.banner).width + 30;
      ctx.fillStyle = 'rgba(17,21,34,0.95)'; TA.rrect(ctx, W / 2 - bw / 2, y - 13, bw, 26, 13); ctx.fill();
      ctx.strokeStyle = S.bannerC; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.banner, W / 2, y, 14, S.bannerC, 'center', '900');
      ctx.restore();
      return;
    }
    if (ph === 'get' || ph === 'flash') {
      if (rd.qFirst) richText(ctx, rd.q.text, W / 2, y, 19, W - 30);
      else TA.text(ctx, ph === 'get' ? 'Watch closely...' : 'COUNT!', W / 2, y, ph === 'get' ? 14 : 18, ph === 'get' ? '#8a93b8' : GOLD, 'center', '900');
    } else if (ph === 'mask' || ph === 'ask') {
      var e = ph === 'ask' ? TA.ease(S.pt / 0.18) : 0.3;
      ctx.save(); ctx.globalAlpha = e;
      richText(ctx, rd.q.text, W / 2, y + (1 - e) * 8, 19, W - 30);
      ctx.restore();
    } else {
      var head = S.result === 'ok' ? (S.quickHit ? 'QUICK! ' : 'RIGHT! ') : S.result === 'slow' ? 'OUT OF TIME: ' : 'NOPE: ';
      var parts = [[head, S.result === 'ok' ? GREEN : '#ff8fa6']].concat(answerLine(rd));
      richText(ctx, parts, W / 2, y, 17, W - 30);
    }
  }

  function optLabel(o) {
    if (o.kind === 'c') return COLS[o.value].name;
    if (o.kind === 's') return SHAPES[o.value].many;
    if (o.kind === 'same') return 'SAME';
    return String(o.value);
  }
  function drawOptions(g, ctx) {
    var rd = S.rd, ph = S.phase, opts = rd.q.opts, n = opts.length;
    var show = ph === 'ask' || ph === 'reveal' || ph === 'end';
    var rev = ph === 'reveal' || ph === 'end';
    for (var i = 0; i < n; i++) {
      var o = opts[i], tr = optRect(i, n), cx = tr.x + tr.w / 2, cy = tr.y + tr.h / 2;
      var e = show ? (rev ? 1 : TA.ease((S.pt - i * 0.04) / 0.18)) : 0;
      var isC = i === rd.correct, isP = i === S.picked;
      ctx.save();
      ctx.globalAlpha = show ? 0.35 + 0.65 * e : 0.35;
      ctx.fillStyle = '#111522'; TA.rrect(ctx, tr.x, tr.y, tr.w, tr.h, 16); ctx.fill();
      ctx.lineWidth = rev && (isC || isP) ? 3 : 1.5;
      ctx.strokeStyle = rev ? (isC ? GREEN : isP ? RED : 'rgba(139,92,246,0.18)') : (S.kbd && S.sel === i && show ? CYAN : 'rgba(139,92,246,0.4)');
      TA.rrect(ctx, tr.x, tr.y, tr.w, tr.h, 16); ctx.stroke();
      ctx.restore();
      TA.text(ctx, String(i + 1), tr.x + 13, tr.y + 13, 10, '#5d6488', 'center', '800');
      if (!show) continue;
      ctx.save();
      var dim = rev && !isC && !isP ? 0.4 : 1;
      ctx.globalAlpha = e * dim;
      var oy = (1 - e) * 10;
      var txtCol = rev ? (isC ? GREEN : isP ? '#ff8fa6' : '#ffffff') : '#ffffff';
      if (o.kind === 'num') {
        TA.text(ctx, optLabel(o), cx, cy + oy + 1, 34, txtCol, 'center', '900');
      } else {
        var label = optLabel(o), ix = tr.x + 36, iy = cy + oy;
        if (o.kind === 'c') { drawItem(ctx, 0, ix, iy, 13, COLS[o.value].hex, ctx.globalAlpha, 0.6); }
        else if (o.kind === 's') { drawItem(ctx, o.value, ix, iy, 13, '#e6e9ff', ctx.globalAlpha, 0.22); }
        else { TA.text(ctx, '=', ix, iy + 1, 30, GOLD, 'center', '900'); }
        var tc = o.kind === 'c' && !rev ? COLS[o.value].hex : txtCol;
        ctx.font = '900 17px system-ui, sans-serif';
        var fs = Math.min(17, Math.floor(17 * 112 / Math.max(1, ctx.measureText(label).width)));
        TA.text(ctx, label, tr.x + 60, iy + 1, fs, tc, 'left', '900');
      }
      ctx.restore();
      if (rev && isC) TA.text(ctx, S.result === 'ok' ? '✓' : 'THIS ONE', tr.x + tr.w - (S.result === 'ok' ? 16 : 34), tr.y + 13, 10, GREEN, 'center', '900');
    }
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    drawHud(g, ctx);
    drawPanel(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawOptions(g, ctx);
    drawPrompt(g, ctx);
  }

  /* ---------- input ---------- */
  function skip(g) { if (S.phase === 'reveal' && S.pt > 0.35) finishReveal(g); }
  function moveSel(dir) {
    var n = S.rd.q.opts.length, s = S.sel;
    if (n === 3) {
      if (dir === 'ArrowLeft' || dir === 'ArrowRight') s = s === 2 ? 2 : 1 - s;
      else s = s === 2 ? 0 : 2;
    } else {
      if (dir === 'ArrowLeft' || dir === 'ArrowRight') s = s ^ 1;
      else s = s ^ 2;
    }
    S.sel = s;
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__countflash = function () { return S; };
    window.__countflashApi = { makeRound: makeRound, judge: judge, tally: tally, optRect: optRect, dOf: dOf, flashFor: flashFor, askFor: askFor, typesFor: typesFor, PANEL: PANEL, WOBBLE: WOBBLE, GAP: GAP, finishReveal: finishReveal };
  }

  TA.run({
    slug: 'count-flash', width: W, height: H, maxScale: 1.25,
    coachAt: 0.13,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Flashes get shorter and scenes busier. The first 5 questions are warm-up; then three misses ends the run.' },
      { id: 'daily', label: "Today's run", hint: 'The same 20 questions for everyone today. Misses only cost your streak.' }
    ],
    seedSalt: 83,
    setup: newRun,
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.anim += dt; S.pt += dt;
      animDeco(dt);
    },
    down: function (g, p) {
      S.kbd = false;
      if (S.phase === 'reveal') { skip(g); return; }
      if (S.phase === 'ask') pick(g, optAt(p.x, p.y));
    },
    key: function (g, k) {
      if (/^Arrow/.test(k)) {
        if (!S.kbd) { S.kbd = true; g.sfx('click'); return; }
        if (S.phase === 'ask') { moveSel(k); g.sfx('tick'); }
        return;
      }
      var m = /^(?:Digit|Numpad)([1-4])$/.exec(k);
      if (m) {
        if (S.phase === 'reveal') { skip(g); return; }
        if (S.phase !== 'ask' || +m[1] > S.rd.q.opts.length) return;
        S.sel = +m[1] - 1; pick(g, S.sel); return;
      }
      if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') {
        if (S.phase === 'reveal') { skip(g); return; }
        if (S.phase !== 'ask') return;
        if (!S.kbd) { S.kbd = true; g.sfx('click'); return; }
        pick(g, S.sel);
      }
    }
  });
})();
