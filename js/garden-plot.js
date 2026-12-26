/* Garden Plot — a calm placement strategy game on a 6x6 garden bed.
   Each turn you are offered 3 plant tiles and plant one. Plants score by their
   neighbours: sunflowers like open space, berries love big patches, hives
   double the flowers next to them, mint spreads every bloom and rocks block it.
   Every 6 turns the garden blooms and scores; when the bed is full it has one
   last bloom and the garden is done.
   Endless: beat each garden's target to start a new one with a higher target
   and more weeds. Today's run: one seeded garden, the same offers for everyone.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 720, N = 6, CS = 68, GX = 36, GY = 114;
  var BG0 = '#080A12', BG1 = '#111522', VIO = '#8B5CF6', BLU = '#4D8DFF', CY = '#35D9F2', PINK = '#F472B6', GRN = '#A3E635', GOLD = '#FFD166';
  var RED = '#FF5A6E', DIM = '#7d87b2', TXT = '#e8ecff', SOIL = '#161a2e';
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  var EMPTY = 0, SUN = 1, BERRY = 2, MINT = 3, HIVE = 4, ROCK = 5, WEED = 6, HOE = 7;
  var HOE_LAST = 54, SEASON = 6, BERRY_CAP = 6, MINT_PTS = 2, WEED_PTS = -2;
  var KIND = [
    null,
    { name: 'Sunflower', col: GOLD, rule: '1 point, +1 for each empty or rock tile next to it' },
    { name: 'Berries', col: PINK, rule: 'Each berry scores the size of its patch (up to 6)' },
    { name: 'Mint', col: GRN, rule: '2 points. Spreads into an empty tile next to it at every bloom' },
    { name: 'Bee hive', col: '#FFB347', rule: 'Doubles every sunflower and berry next to it' },
    { name: 'Rock', col: '#9AA7D6', rule: 'Blocks mint. Counts as open space for sunflowers' },
    { name: 'Weed', col: RED, rule: 'Minus 2 at every bloom. Clear it with the hoe' },
    { name: 'Hoe', col: CY, rule: 'Clears any tile back to empty soil' }
  ];
  var SEASONS = ['Spring', 'Summer', 'Rain', 'Autumn', 'Frost', 'Harvest', 'Thaw', 'Late bloom'];
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  /* ---------- rules (pure, shared by the game and the tests) ---------- */
  var NB = [];
  (function () {
    for (var i = 0; i < N * N; i++) {
      var x = i % N, y = (i / N) | 0, a = [];
      for (var k = 0; k < 4; k++) { var nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (nx >= 0 && ny >= 0 && nx < N && ny < N) a.push(ny * N + nx); }
      NB.push(a);
    }
  })();
  function patches(grid) {
    var id = [], size = [], i;
    for (i = 0; i < N * N; i++) id.push(-1);
    for (i = 0; i < N * N; i++) {
      if (grid[i] !== BERRY || id[i] >= 0) continue;
      var q = [i], p = size.length; id[i] = p;
      for (var h = 0; h < q.length; h++) {
        var nb = NB[q[h]];
        for (var k = 0; k < nb.length; k++) { var j = nb[k]; if (grid[j] === BERRY && id[j] < 0) { id[j] = p; q.push(j); } }
      }
      size.push(q.length);
    }
    return { id: id, size: size };
  }
  /* points every tile would score if the garden bloomed now */
  function value(grid) {
    var per = [], total = 0, pt = patches(grid), i, k;
    for (i = 0; i < N * N; i++) {
      var t = grid[i], p = 0;
      if (t === SUN || t === BERRY) {
        var hives = 0, open = 0, nb = NB[i];
        for (k = 0; k < nb.length; k++) { var o = grid[nb[k]]; if (o === HIVE) hives++; if (o === EMPTY || o === ROCK) open++; }
        p = t === SUN ? 1 + open : Math.min(BERRY_CAP, pt.size[pt.id[i]]);
        p *= 1 + Math.min(2, hives);
      } else if (t === MINT) p = MINT_PTS;
      else if (t === WEED) p = WEED_PTS;
      per.push(p); total += p;
    }
    return { per: per, total: total, raw: total, bloom: Math.max(0, total), pt: pt };
  }
  function canPlace(grid, i, k) { return k === HOE ? grid[i] !== EMPTY : grid[i] === EMPTY; }
  function placed(grid, i, k) { var g = grid.slice(); g[i] = k === HOE ? EMPTY : k; return g; }
  function emptyCount(grid) { var n = 0; for (var i = 0; i < grid.length; i++) if (grid[i] === EMPTY) n++; return n; }
  /* every mint grows into its first empty neighbour (up, right, down, left) */
  function spreadPlan(grid) {
    var taken = {}, out = [];
    for (var i = 0; i < N * N; i++) {
      if (grid[i] !== MINT) continue;
      var nb = NB[i];
      for (var k = 0; k < nb.length; k++) { var j = nb[k]; if (grid[j] === EMPTY && !taken[j]) { taken[j] = 1; out.push([i, j]); break; } }
    }
    return out;
  }
  function seedOf(r) { return Math.floor(r() * 4294967295) >>> 0; }

  /* garden levels: weeds on the bed, offer weights, target */
  /* the target is this share of what the reference gardener scores on the same garden */
  /* a gentle climb to the final garden (4), then Encore gardens climb faster */
  var FRAC = [0, 0.40, 0.44, 0.49, 0.55, 0.64, 0.74, 0.84, 0.94, 1.04, 1.12];
  var BASE = [0, 650, 950, 1130, 1180, 1280];
  var FINAL_G = 4, GNAMES = ['', 'Seed Bed', 'Weedy Patch', 'Mint Hollow', 'Show Garden'];
  function gTitle(level) { return level > FINAL_G ? 'Encore ' + (level - FINAL_G) : level === FINAL_G ? 'Final garden' : 'Garden ' + level + ' of ' + FINAL_G; }
  function levelCfg(level) {
    var L = Math.max(1, level);
    return {
      weeds: L === 1 ? 0 : Math.min(10, L),
      hoe: L >= 2,
      w: [0, 25, 24, 10 + Math.min(14, 2 * (L - 1)), 13, 12, 0, L >= 2 ? 7 : 0],
      noHoe: [0, 25, 24, 10 + Math.min(14, 2 * (L - 1)), 13, 12, 0, 0],
      mult: 1 + 0.25 * (L - 1),
      frac: FRAC[Math.min(L, FRAC.length - 1)]
    };
  }
  function drawOffer(r, w) {
    var sum = 0, k; for (k = 0; k < w.length; k++) sum += w[k];
    var x = r() * sum;
    for (k = 0; k < w.length; k++) { x -= w[k]; if (x < 0) return k; }
    return SUN;
  }
  /* one fixed list of offers per garden: it never depends on your choices */
  function offerList(seed, cfg, n) {
    var r = TA.rng(seed), out = [];
    for (var t = 0; t < n; t++) {
      var o;
      for (var tries = 0; tries < 30; tries++) {
        var w = t < HOE_LAST ? cfg.w : cfg.noHoe;
        o = [drawOffer(r, w), drawOffer(r, w), drawOffer(r, w)];
        var good = o.some(function (k) { return k === SUN || k === BERRY || k === HIVE; });
        var same = o[0] === o[1] && o[1] === o[2];
        var hoes = o.filter(function (k) { return k === HOE; }).length;
        if (good && !same && hoes <= 1) break;
      }
      out.push(o);
    }
    return out;
  }
  function makeGarden(level, seed, daily) {
    var r = TA.rng(seed >>> 0), cfg = levelCfg(level), grid = [], i;
    for (i = 0; i < N * N; i++) grid.push(EMPTY);
    var cells = []; for (i = 0; i < N * N; i++) cells.push(i);
    for (i = cells.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
    var w = 0;
    for (i = 0; i < cells.length && w < cfg.weeds; i++) {
      var c = cells[i], ok = true;
      /* weeds never touch each other, so the bed stays open */
      for (var k = 0; k < NB[c].length; k++) if (grid[NB[c][k]] === WEED) ok = false;
      if (ok) { grid[c] = WEED; w++; }
    }
    var gd = { level: level, cfg: cfg, grid: grid, offers: offerList(seedOf(r), cfg, 100), mult: daily ? 1 : cfg.mult };
    gd.ref = simulate(gd, refPick).score;
    /* the target leans halfway (geometric) toward a typical garden of this level,
       so a lucky or unlucky set of offers moves it less. Up to the final garden it
       is never above 90% of the reference gardener; late Encore gardens ask more */
    var typ = BASE[Math.min(level, BASE.length - 1)], tg = cfg.frac * Math.sqrt(gd.ref * typ);
    gd.target = Math.max(5, Math.floor(Math.min(tg, gd.ref * (level > FINAL_G ? 1.15 : 0.9)) / 5) * 5);
    gd.goal = Math.floor(gd.ref * 0.9 / 5) * 5;
    return gd;
  }
  /* play one garden with a picker (bots, the target check and the tests) */
  function simulate(gd, pick, rnd) {
    var grid = gd.grid.slice(), turn = 0, score = 0, blooms = 0, best = 0, maxPatch = 0;
    function bloom() {
      var v = value(grid), b = Math.round(v.bloom * gd.mult); score += b; blooms++; best = Math.max(best, b);
      v.pt.size.forEach(function (s) { maxPatch = Math.max(maxPatch, s); });
    }
    while (emptyCount(grid) > 0 && turn < gd.offers.length) {
      var offers = gd.offers[turn];
      var mv = pick(grid, offers, turn, rnd);
      grid = placed(grid, mv[1], offers[mv[0]]);
      turn++;
      if (emptyCount(grid) === 0) { bloom(); break; }
      if (turn % SEASON === 0) {
        bloom();
        spreadPlan(grid).forEach(function (s) { grid[s[1]] = MINT; });
        if (emptyCount(grid) === 0) { bloom(); break; }
      }
    }
    return { score: score, blooms: blooms, best: best, turns: turn, maxPatch: maxPatch, grid: grid };
  }
  function moves(grid, offers) {
    var out = [];
    for (var o = 0; o < 3; o++) for (var i = 0; i < N * N; i++) if (canPlace(grid, i, offers[o])) out.push([o, i]);
    return out;
  }
  function greedyPick(grid, offers) {
    var base = value(grid).total, best = null, bs = -1e9;
    moves(grid, offers).forEach(function (m) {
      var d = value(placed(grid, m[1], offers[m[0]])).total - base;
      if (d > bs) { bs = d; best = m; }
    });
    return best;
  }
  function randomPick(grid, offers, turn, rnd) { var m = moves(grid, offers); return m[Math.floor(rnd() * m.length)]; }
  /* the reference gardener used to cap targets: greedy, plus a little foresight
     (mint near empty soil costs the space it will eat, hives want company) */
  function refPick(grid, offers, turn) {
    var cur = value(grid).total, best = null, bs = -1e9, left = emptyCount(grid);
    moves(grid, offers).forEach(function (m) {
      var k = offers[m[0]], i = m[1], g2 = placed(grid, i, k), d = value(g2).total - cur;
      if (k === MINT) { var e = 0; NB[i].forEach(function (j) { if (g2[j] === EMPTY) e++; }); d -= e * 1.6; }
      if (k === HOE && grid[i] === MINT) d += 1.5;
      if (k === HIVE) NB[i].forEach(function (j) { if (g2[j] === EMPTY) d += 0.8; });
      if (k === BERRY) { var nbB = 0; NB[i].forEach(function (j) { if (g2[j] === EMPTY) nbB++; }); d += 0.35 * nbB * (left > 8 ? 1 : 0); }
      if (k === SUN) { var nbS = 0; NB[i].forEach(function (j) { if (g2[j] === BERRY) nbS++; }); d -= 0.4 * nbS; }
      d += (i % 7) * 1e-4;
      if (d > bs) { bs = d; best = m; }
    });
    return best;
  }
  var RULES = { N: N, EMPTY: EMPTY, SUN: SUN, BERRY: BERRY, MINT: MINT, HIVE: HIVE, ROCK: ROCK, WEED: WEED, HOE: HOE, SEASON: SEASON, value: value, canPlace: canPlace, placed: placed, spreadPlan: spreadPlan, levelCfg: levelCfg, makeGarden: makeGarden, simulate: simulate, greedyPick: greedyPick, randomPick: randomPick, refPick: refPick, moves: moves, emptyCount: emptyCount };

  /* ---------- run state ---------- */
  var S, motes = [];
  function cellX(i) { return GX + (i % N) * CS + CS / 2; }
  function cellY(i) { return GY + ((i / N) | 0) * CS + CS / 2; }
  function cellAt(x, y) {
    var cx = Math.floor((x - GX) / CS), cy = Math.floor((y - GY) / CS);
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return -1;
    return cy * N + cx;
  }
  var CARD_Y = 590, CARD_H = 116, CARD_W = 138;
  function cardX(k) { return 24 + k * (CARD_W + 9); }
  function cardAt(x, y) {
    if (y < CARD_Y || y > CARD_Y + CARD_H) return -1;
    for (var k = 0; k < 3; k++) if (x >= cardX(k) && x <= cardX(k) + CARD_W) return k;
    return -1;
  }

  function newRun(g) {
    S = { level: 1, total: 0, blooms: 0, bestBloom: 0, maxPatch: 0, gardens: 0, mode: g.mode, seedR: TA.rng(seedOf(g.rng)), t: 0, won: false, fireT: 0 };
    startGarden(g, 1);
  }
  function startGarden(g, level) {
    var lv = g.mode === 'daily' ? 2 : level;
    var gd = makeGarden(lv, seedOf(S.seedR), g.mode === 'daily');
    S.level = level; S.gd = gd; S.grid = gd.grid.slice(); S.turn = 0; S.season = 0; S.gScore = 0;
    S.target = g.mode === 'daily' ? gd.goal : gd.target;
    S.sel = 0; S.cursor = 14; S.hover = -1; S.armed = -1; S.phase = 'place';
    S.pop = []; S.shake = []; for (var i = 0; i < N * N; i++) { S.pop.push(0); S.shake.push(0); }
    S.bloom = null; S.spread = null; S.banner = null; S.cache = null; S.lastDelta = null; S.clearT = 0;
    S.offers = gd.offers[0];
    pickValidSel();
    g.stat('garden', g.mode === 'daily' ? 'Today' : level);
    g.stat('target', S.target);
    S.banner = { start: true, text: g.mode === 'daily' ? "Today's garden" : level > FINAL_G ? 'Encore ' + (level - FINAL_G) : level === FINAL_G ? 'Final garden: ' + GNAMES[level] : 'Garden ' + level + ': ' + GNAMES[level], sub: (g.mode === 'daily' ? 'Goal ' + S.target : 'Target ' + S.target) + (gd.cfg.weeds ? ' · ' + gd.cfg.weeds + ' weeds' : '') + (gd.mult > 1 ? ' · blooms x' + gd.mult : ''), t: 0, life: 1.8, col: GRN };
  }
  /* start each turn on the card that can add the most right now */
  function pickValidSel() {
    var best = null;
    for (var k = 0; k < 3; k++) {
      if (!hasSpot(S.offers[k])) continue;
      var v = bestFor(S.offers[k]);
      if (best == null || v > best) { best = v; S.sel = k; }
    }
  }
  function hasSpot(k) { for (var i = 0; i < N * N; i++) if (canPlace(S.grid, i, k)) return true; return false; }

  /* preview: what the selected offer adds on each tile, cached per grid + offer */
  function preview() {
    var k = S.offers[S.sel], key = S.grid.join('') + ':' + k;
    if (S.cache && S.cache.key === key) return S.cache;
    var cur = value(S.grid), d = [], best = -1e9;
    for (var i = 0; i < N * N; i++) {
      if (!canPlace(S.grid, i, k)) { d.push(null); continue; }
      var v = value(placed(S.grid, i, k)).total - cur.total;
      d.push(v); if (v > best) best = v;
    }
    var nBest = 0; for (i = 0; i < d.length; i++) if (d[i] === best) nBest++;
    S.cache = { key: key, d: d, best: best, nBest: nBest, cur: cur, spread: spreadPlan(S.grid) };
    return S.cache;
  }
  function detail(i) {
    var k = S.offers[S.sel];
    if (i < 0 || !canPlace(S.grid, i, k)) return null;
    var pc = preview();
    if (pc.det && pc.det.i === i) return pc.det.v;
    pc.det = { i: i, v: detailRaw(i, k) };
    return pc.det.v;
  }
  function detailRaw(i, k) {
    var cur = preview().cur, nv = value(placed(S.grid, i, k)), ch = [];
    for (var j = 0; j < N * N; j++) if (j !== i && nv.per[j] !== cur.per[j]) ch.push([j, nv.per[j] - cur.per[j]]);
    return { self: k === HOE ? 0 : nv.per[i], ch: ch, delta: nv.total - cur.total };
  }

  function place(g, i) {
    if (S.phase !== 'place') return;
    var k = S.offers[S.sel];
    if (i < 0 || !canPlace(S.grid, i, k)) {
      if (i >= 0) { S.shake[i] = 0.3; g.sfx('miss'); }
      return;
    }
    var before = value(S.grid).total, old = S.grid[i];
    S.grid = placed(S.grid, i, k);
    var d = value(S.grid).total - before;
    S.turn++; S.armed = -1; S.pop[i] = 0.35; S.cache = null;
    var x = cellX(i), y = cellY(i);
    if (k === HOE) {
      g.sfx('dash'); g.fx.burst(x, y, KIND[old].col, 16, 160, 3, 0.5); g.fx.burst(x, y, '#6b5a4a', 10, 120, 2.5, 0.6);
    } else {
      g.sfx('pop', C(Math.round(d / 2) + 3, 0, 12)); g.fx.burst(x, y, KIND[k].col, 14, 150, 2.8, 0.5); g.fx.ring(x, y, KIND[k].col, 40, 0.35);
    }
    g.buzz(12);
    g.fx.text(x, y - 26, (d > 0 ? '+' : '') + d, d > 0 ? GRN : d < 0 ? RED : DIM, d >= 8 ? 24 : 18);
    if (d >= 10) { g.fx.text(W / 2, GY - 12, d >= 16 ? 'Perfect spot!' : 'Great spot!', GOLD, 20); g.sfx('combo', 4); }
    S.lastDelta = d;
    afterPlace(g);
  }
  function afterPlace(g) {
    if (emptyCount(S.grid) === 0) return startBloom(g, true);
    if (S.turn % SEASON === 0) return startBloom(g, false);
    nextTurn(g);
  }
  function nextTurn(g) {
    S.phase = 'place';
    S.offers = S.gd.offers[Math.min(S.turn, S.gd.offers.length - 1)];
    S.cache = null;
    pickValidSel();
  }
  function startBloom(g, final) {
    var v = value(S.grid), order = [], i;
    for (i = 0; i < N * N; i++) if (v.per[i] !== 0) order.push(i);
    order.sort(function (a, b) {
      var da = Math.abs(a % N - 2.5) + Math.abs(((a / N) | 0) - 2.5), db = Math.abs(b % N - 2.5) + Math.abs(((b / N) | 0) - 2.5);
      return da - db || a - b;
    });
    var name = final ? 'Final bloom' : SEASONS[S.season % SEASONS.length] + ' bloom';
    S.bloom = { v: v, order: order, k: 0, t: 0, step: Math.min(0.07, 1.3 / Math.max(1, order.length)), final: final, name: name, run: 0, done: false };
    S.phase = 'bloom'; S.armed = -1;
    g.sfx('whoosh');
  }
  function updateBloom(g, dt) {
    var b = S.bloom;
    b.t += dt;
    while (b.k < b.order.length && b.t >= b.k * b.step) {
      var i = b.order[b.k], p = b.v.per[i], x = cellX(i), y = cellY(i);
      b.run += p; b.k++;
      S.pop[i] = 0.3;
      var col = KIND[S.grid[i]] ? KIND[S.grid[i]].col : GRN;
      g.fx.text(x, y - 18, (p > 0 ? '+' : '') + p, p > 0 ? col : RED, 13 + Math.min(10, Math.abs(p)));
      if (p > 0) g.fx.spray(x, y, col, Math.min(10, 3 + p), -Math.PI / 2, 1.8, 120, 160);
      if (b.k % 2 === 1 || b.order.length < 14) {
        if (p > 0) TA.tone({ f: TA.note(Math.min(13, Math.floor(b.k * 13 / Math.max(1, b.order.length))), 392), d: 0.09, type: 'triangle', v: 0.1 });
        else TA.tone({ f: 160, f2: 110, d: 0.08, type: 'square', v: 0.07 });
      }
    }
    var end = b.order.length * b.step;
    if (!b.done && b.t >= end + 0.35) {
      b.done = true;
      var pts = Math.round(b.v.bloom * S.gd.mult);
      S.gScore += pts; S.total += pts; S.blooms++; S.bestBloom = Math.max(S.bestBloom, pts);
      b.v.pt.size.forEach(function (s) { S.maxPatch = Math.max(S.maxPatch, s); });
      g.addScore(pts);
      S.banner = { text: b.name + ' +' + pts, sub: (S.gd.mult > 1 ? b.v.bloom + ' x' + S.gd.mult + ' · ' : '') + (S.gScore >= S.target ? 'Target reached!' : (S.target - S.gScore) + ' to the target'), t: 0, life: 1.3, col: GOLD };
      g.sfx('win'); g.fx.flash(GOLD, 0.12); g.fx.shake(4, 0.2);
      g.fx.ring(W / 2, GY + 3 * CS, GOLD, 260, 0.6);
      if (!b.final) S.season++;
    }
    if (b.done && b.t >= end + 1.35) {
      S.bloom = null;
      if (b.final) return endGarden(g);
      startSpread(g);
    }
  }
  function startSpread(g) {
    var plan = spreadPlan(S.grid);
    if (!plan.length) return afterSpread(g);
    plan.forEach(function (s) {
      S.grid[s[1]] = MINT; S.pop[s[1]] = 0.4;
      g.fx.text(cellX(s[1]), cellY(s[1]) - 20, 'mint!', GRN, 14);
      g.fx.spray(cellX(s[1]), cellY(s[1]), GRN, 8, Math.atan2(cellY(s[1]) - cellY(s[0]), cellX(s[1]) - cellX(s[0])), 0.9, 140, 0);
    });
    TA.tone({ noise: true, f: 900, f2: 3000, d: 0.25, v: 0.08, hp: true });
    TA.tone({ f: 300, f2: 520, d: 0.2, type: 'triangle', v: 0.1 });
    S.spread = { t: 0, n: plan.length }; S.phase = 'spread'; S.cache = null;
  }
  function afterSpread(g) {
    S.spread = null;
    if (emptyCount(S.grid) === 0) return startBloom(g, true);
    nextTurn(g);
  }
  function endGarden(g) {
    S.gardens++;
    var reached = S.gScore >= S.target;
    if (g.mode === 'daily') {
      S.phase = 'done';
      return g.over({ title: reached ? 'Goal reached!' : 'Garden complete', message: reached ? 'Your garden beat today\'s goal of ' + S.target + '.' : 'Today\'s goal was ' + S.target + '. Same offers all day: try a new plan.', stats: overStats(), delay: 900 });
    }
    if (!reached) {
      S.phase = 'done';
      g.sfx('hurt');
      return g.over({ title: 'Target missed', message: (S.won ? 'You grew the Show Garden. ' : '') + gTitle(S.level) + ' scored ' + S.gScore + ' of ' + S.target + '.', stats: overStats(), delay: 900 });
    }
    S.phase = 'cleared'; S.clearT = 0;
    g.sfx('power'); g.fx.flash(GRN, 0.2);
    for (var i = 0; i < 6; i++) g.fx.burst(GX + Math.random() * 408, GY + Math.random() * 408, [GOLD, PINK, GRN, CY][i % 4], 16, 220, 3, 0.9);
    var nc = levelCfg(S.level + 1);
    if (S.level === FINAL_G) {
      /* the ending: all five gardens grown */
      var bonus = 300;
      S.won = true; S.fireT = 0; S.total += bonus; g.addScore(bonus);
      g.fx.flash(GOLD, 0.3); g.fx.shake(6, 0.35); g.sfx('win');
      [0, 2, 4, 7, 9, 12, 14].forEach(function (s2, ix) { TA.tone({ f: TA.note(s2, 392), d: 0.24, type: 'triangle', v: 0.12, at: 0.2 + ix * 0.12 }); });
      S.banner = { text: 'Show Garden complete!', sub: 'All ' + FINAL_G + ' gardens grown · +' + bonus + ' bonus. Encore gardens next. Tap to go on', t: 0, life: 99, col: GOLD, y: CARD_Y + CARD_H / 2 - 4, big: true };
      return;
    }
    S.banner = { text: gTitle(S.level) + ' blooms! ' + S.gScore + ' / ' + S.target, sub: 'Next: ' + (S.level + 1 === FINAL_G ? 'the final garden, ' : '') + nc.weeds + ' weeds' + (S.level === 1 ? ', the hoe' : '') + ', blooms x' + nc.mult + '. Tap to go on', t: 0, life: 99, col: GRN, y: CARD_Y + CARD_H / 2 - 4 };
  }
  function overStats() {
    var first = S.mode === 'daily' ? ['Goal', S.target] : ['Gardens cleared', (S.gardens - (S.gScore >= S.target ? 0 : 1)) + (S.won ? ' (Show Garden won)' : '')];
    return [first, ['Blooms', S.blooms], ['Best bloom', S.bestBloom], ['Biggest patch', S.maxPatch]];
  }
  function nextGarden(g) {
    if (S.phase !== 'cleared' || S.clearT < (S.level === FINAL_G ? 1.4 : 0.6)) return;
    g.sfx('select');
    startGarden(g, S.level + 1);
  }

  /* ---------- drawing ---------- */
  var bgCache = null;
  function background(ctx) {
    if (!bgCache) {
      bgCache = document.createElement('canvas'); bgCache.width = W; bgCache.height = H;
      var b = bgCache.getContext('2d');
      var gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0c1020'); gr.addColorStop(0.6, BG1); gr.addColorStop(1, BG0);
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      var rg = b.createRadialGradient(W / 2, GY + 204, 20, W / 2, GY + 204, 320);
      rg.addColorStop(0, 'rgba(139,92,246,0.16)'); rg.addColorStop(1, 'rgba(139,92,246,0)');
      b.fillStyle = rg; b.fillRect(0, 0, W, H);
      /* garden bed frame */
      b.save(); b.shadowColor = 'rgba(163,230,53,0.35)'; b.shadowBlur = 18;
      b.strokeStyle = 'rgba(163,230,53,0.55)'; b.lineWidth = 2.5; TA.rrect(b, GX - 10, GY - 10, N * CS + 20, N * CS + 20, 18); b.stroke(); b.restore();
      b.fillStyle = '#0b0e1b'; TA.rrect(b, GX - 8, GY - 8, N * CS + 16, N * CS + 16, 16); b.fill();
      for (var i = 0; i < N * N; i++) {
        var x = GX + (i % N) * CS, y = GY + ((i / N) | 0) * CS;
        var sg = b.createLinearGradient(x, y, x, y + CS); sg.addColorStop(0, '#1b1f36'); sg.addColorStop(1, '#12152a');
        b.fillStyle = sg; TA.rrect(b, x + 3, y + 3, CS - 6, CS - 6, 10); b.fill();
        b.fillStyle = 'rgba(255,255,255,0.035)';
        for (var s = 0; s < 5; s++) { var px = x + 10 + ((i * 37 + s * 23) % 48), py = y + 10 + ((i * 53 + s * 29) % 48); b.fillRect(px, py, 2, 2); }
      }
    }
    ctx.drawImage(bgCache, 0, 0);
  }

  /* glow sprites, cached per colour (radial gradients every frame are slow on phones) */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    var o = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    ctx.globalAlpha = o * a; ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = o; ctx.globalCompositeOperation = op;
  }
  function drawPlant(ctx, k, x, y, s, t, seed) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    var i, a;
    if (k === SUN) {
      ctx.rotate(Math.sin(t * 1.3 + seed) * 0.08);
      glow(ctx, 0, 0, 30, GOLD, 0.28);
      ctx.fillStyle = GOLD;
      for (i = 0; i < 11; i++) { a = i / 11 * 6.2832 + t * 0.15; ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -14, 5, 10, 0, 0, 6.2832); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#FF9F43';
      for (i = 0; i < 11; i++) { a = (i + 0.5) / 11 * 6.2832 + t * 0.15; ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -11, 3.2, 7, 0, 0, 6.2832); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#3a2415'; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#6b4423'; for (i = 0; i < 6; i++) { a = i * 1.05; ctx.beginPath(); ctx.arc(Math.cos(a) * 4, Math.sin(a) * 4, 1.4, 0, 6.2832); ctx.fill(); }
    } else if (k === BERRY) {
      ctx.fillStyle = '#2f6b3a';
      for (i = 0; i < 6; i++) { a = i * 1.047 + seed; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 11, Math.sin(a) * 11, 10, 6, a, 0, 6.2832); ctx.fill(); }
      ctx.fillStyle = '#3f8a46'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.2832); ctx.fill();
      var bp = [[-6, -5], [6, -6], [0, 5], [-9, 7], [9, 6]];
      for (i = 0; i < bp.length; i++) {
        var bob = Math.sin(t * 2 + i + seed) * 0.7;
        glow(ctx, bp[i][0], bp[i][1] + bob, 10, PINK, 0.35);
        ctx.fillStyle = i % 2 ? '#c13fb0' : PINK; ctx.beginPath(); ctx.arc(bp[i][0], bp[i][1] + bob, 4.6, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(bp[i][0] - 1.4, bp[i][1] + bob - 1.5, 1.2, 0, 6.2832); ctx.fill();
      }
    } else if (k === MINT) {
      ctx.rotate(Math.sin(t * 1.7 + seed) * 0.06);
      glow(ctx, 0, 0, 26, GRN, 0.22);
      ctx.strokeStyle = '#5c8a1f'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -16); ctx.stroke();
      for (i = 0; i < 4; i++) {
        var ly = 12 - i * 9, lw = 12 - i * 2;
        ctx.fillStyle = i % 2 ? GRN : '#7fc42a';
        ctx.beginPath(); ctx.ellipse(-lw * 0.6, ly, lw * 0.6, 4.2, -0.5, 0, 6.2832); ctx.fill();
        ctx.beginPath(); ctx.ellipse(lw * 0.6, ly - 2, lw * 0.6, 4.2, 0.5, 0, 6.2832); ctx.fill();
      }
    } else if (k === HIVE) {
      glow(ctx, 0, 0, 30, '#FFB347', 0.3);
      ctx.fillStyle = '#d98a1c';
      ctx.beginPath(); for (i = 0; i < 6; i++) { a = i / 6 * 6.2832 + 0.5236; ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#7a4a0c'; ctx.fillRect(-13, -6, 26, 3); ctx.fillRect(-14, 2, 28, 3);
      ctx.fillStyle = '#2a1606'; ctx.beginPath(); ctx.arc(0, 10, 3.2, 0, 6.2832); ctx.fill();
      for (i = 0; i < 3; i++) {
        a = t * (2.2 + i * 0.4) + i * 2.1 + seed;
        var bx = Math.cos(a) * 24, by = Math.sin(a * 1.3) * 16;
        ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(220,240,255,0.7)'; ctx.beginPath(); ctx.ellipse(bx, by - 2.5, 2.2, 1.3, 0, 0, 6.2832); ctx.fill();
      }
    } else if (k === ROCK) {
      var rg = ctx.createLinearGradient(-16, -14, 14, 16); rg.addColorStop(0, '#8a96c6'); rg.addColorStop(1, '#3b4468');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(-18, 8); ctx.lineTo(-13, -8); ctx.lineTo(-3, -15); ctx.lineTo(10, -12); ctx.lineTo(18, -1); ctx.lineTo(15, 12); ctx.lineTo(-6, 15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(200,215,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(-10, -6); ctx.lineTo(-2, -11); ctx.lineTo(7, -9); ctx.stroke();
    } else if (k === WEED) {
      ctx.rotate(Math.sin(t * 2.4 + seed) * 0.08);
      glow(ctx, 0, 0, 30, RED, 0.3);
      for (i = 0; i < 7; i++) {
        a = i / 7 * 6.2832 + seed;
        ctx.save(); ctx.rotate(a);
        ctx.fillStyle = i % 2 ? '#7a2346' : '#a8325c';
        ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(0, -21); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(0, -20, 2.2, 0, 6.2832); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#3b0f22'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (k === HOE) {
      ctx.rotate(-0.6);
      glow(ctx, 0, 0, 24, CY, 0.25);
      ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -12); ctx.stroke();
      ctx.fillStyle = CY; ctx.beginPath(); ctx.moveTo(-3, -12); ctx.lineTo(14, -14); ctx.lineTo(14, -6); ctx.lineTo(-3, -8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function badge(ctx, x, y, str, col, size, bg) {
    ctx.font = '800 ' + size + 'px ' + FONT;
    var w = Math.max(size + 4, ctx.measureText(str).width + 8);
    ctx.fillStyle = bg || 'rgba(8,10,18,0.82)'; TA.rrect(ctx, x - w / 2, y - size * 0.62, w, size * 1.24, size * 0.6); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
    TA.text(ctx, str, x, y + 0.5, size, col, 'center', '800');
  }

  function draw(g, ctx) {
    var t = g.t + S.t, i;
    background(ctx);
    if (S.mode !== 'daily' && S.level >= FINAL_G) {
      /* the final garden and Encore beds wear a gold frame */
      ctx.save(); ctx.strokeStyle = S.level === FINAL_G ? GOLD : VIO; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 2); ctx.lineWidth = 3; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16;
      TA.rrect(ctx, GX - 12, GY - 12, N * CS + 24, N * CS + 24, 19); ctx.stroke(); ctx.restore();
    }
    /* pollen motes */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < motes.length; i++) { var m = motes[i]; ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + i); ctx.fillStyle = m.c; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.2832); ctx.fill(); }
    ctx.restore();
    drawHud(g, ctx);
    var pv = S.phase === 'place' ? preview() : null;
    var cur = S.phase === 'place' ? pv.cur : value(S.grid);
    var focus = focusCell();
    var det = pv && focus >= 0 ? detail(focus) : null;
    /* berry patch links */
    ctx.save(); ctx.strokeStyle = 'rgba(244,114,182,0.45)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (i = 0; i < N * N; i++) {
      if (S.grid[i] !== BERRY) continue;
      if (i % N < N - 1 && S.grid[i + 1] === BERRY) { ctx.beginPath(); ctx.moveTo(cellX(i), cellY(i)); ctx.lineTo(cellX(i + 1), cellY(i + 1)); ctx.stroke(); }
      if (i + N < N * N && S.grid[i + N] === BERRY) { ctx.beginPath(); ctx.moveTo(cellX(i), cellY(i)); ctx.lineTo(cellX(i + N), cellY(i + N)); ctx.stroke(); }
    }
    ctx.restore();
    /* hive links to the plants they double */
    ctx.save(); ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.6;
    for (i = 0; i < N * N; i++) {
      if (S.grid[i] !== HIVE) continue;
      NB[i].forEach(function (j) { if (S.grid[j] === SUN || S.grid[j] === BERRY) { ctx.beginPath(); ctx.moveTo(cellX(i), cellY(i)); ctx.lineTo(cellX(j), cellY(j)); ctx.stroke(); } });
    }
    ctx.restore();
    for (i = 0; i < N * N; i++) {
      var x = cellX(i), y = cellY(i), k = S.grid[i];
      if (S.shake[i] > 0) x += Math.sin(S.shake[i] * 60) * 4 * S.shake[i] / 0.3;
      var ps = S.pop[i] > 0 ? 1 + 0.28 * Math.sin((1 - S.pop[i] / 0.35) * Math.PI) : 1;
      if (S.bloom && S.bloom.k > 0 && k !== EMPTY) {
        var oi = S.bloom.order.indexOf(i);
        if (oi >= 0 && oi < S.bloom.k) { ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = GOLD; TA.rrect(ctx, x - CS / 2 + 3, y - CS / 2 + 3, CS - 6, CS - 6, 10); ctx.fill(); ctx.restore(); }
      }
      if (k !== EMPTY) {
        var dim = det && S.offers[S.sel] === HOE && i === focus;
        if (dim) ctx.globalAlpha = 0.35;
        drawPlant(ctx, k, x, y, ps, t, i * 1.7);
        ctx.globalAlpha = 1;
        var p = cur.per[i];
        if (k !== HIVE && k !== ROCK) badge(ctx, x + 22, y + 23, String(p), p < 0 ? RED : p >= 6 ? GOLD : '#cfd6ff', 11);
      }
    }
    /* mint spread preview: where mint will grow at the next bloom */
    if (pv) {
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(163,230,53,0.55)'; ctx.lineWidth = 1.5;
      pv.spread.forEach(function (s) {
        var sx = cellX(s[1]), sy = cellY(s[1]);
        ctx.beginPath(); ctx.arc(sx, sy, 15 + Math.sin(t * 3) * 1.5, 0, 6.2832); ctx.stroke();
        ctx.globalAlpha = 0.35; drawPlant(ctx, MINT, sx, sy, 0.45, t, s[1]); ctx.globalAlpha = 1;
      });
      ctx.restore();
    }
    /* score preview for the selected offer on every legal tile */
    if (pv) {
      var kk = S.offers[S.sel];
      for (i = 0; i < N * N; i++) {
        var dv = pv.d[i]; if (dv == null || i === focus) continue;
        var isBest = dv === pv.best && dv > 0 && pv.nBest <= 6;
        var col = dv > 0 ? (isBest ? GOLD : 'rgba(163,230,53,0.85)') : dv < 0 ? 'rgba(255,90,110,0.85)' : 'rgba(150,160,200,0.6)';
        if (kk === HOE) { badge(ctx, cellX(i) - 20, cellY(i) - 22, (dv > 0 ? '+' : '') + dv, col, 11); continue; }
        ctx.save(); ctx.globalAlpha = isBest ? 0.95 : 0.7;
        TA.text(ctx, (dv > 0 ? '+' : '') + dv, cellX(i), cellY(i), isBest ? 18 : 15, col, 'center', '800');
        ctx.restore();
      }
    }
    /* focused tile: ghost plant, delta and neighbour changes */
    if (S.phase === 'place' && focus >= 0) {
      var fx = cellX(focus), fy = cellY(focus), k2 = S.offers[S.sel], ok = canPlace(S.grid, focus, k2);
      var pulse = 0.6 + 0.4 * Math.sin(t * 5);
      ctx.save();
      ctx.strokeStyle = ok ? (S.armed === focus ? GOLD : CY) : 'rgba(255,90,110,0.7)'; ctx.lineWidth = S.armed === focus ? 3.5 : 2.5;
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12 * pulse;
      TA.rrect(ctx, fx - CS / 2 + 2, fy - CS / 2 + 2, CS - 4, CS - 4, 11); ctx.stroke();
      ctx.restore();
      if (ok && det) {
        if (k2 !== HOE) { ctx.globalAlpha = 0.55 + 0.2 * pulse; drawPlant(ctx, k2, fx, fy, 0.9, t, 0); ctx.globalAlpha = 1; }
        det.ch.forEach(function (c) {
          var cc = c[1] > 0 ? GRN : RED;
          ctx.save(); ctx.strokeStyle = cc; ctx.globalAlpha = 0.7; ctx.lineWidth = 2; TA.rrect(ctx, cellX(c[0]) - CS / 2 + 5, cellY(c[0]) - CS / 2 + 5, CS - 10, CS - 10, 9); ctx.stroke(); ctx.restore();
          badge(ctx, cellX(c[0]) - 18, cellY(c[0]) - 22, (c[1] > 0 ? '+' : '') + c[1], cc, 12);
        });
        var dc = det.delta > 0 ? GRN : det.delta < 0 ? RED : '#cfd6ff';
        var by = fy - CS / 2 - 4; if (by < GY + 10) by = fy + CS / 2 + 4;
        badge(ctx, fx, by, (det.delta > 0 ? '+' : '') + det.delta, dc, 20, 'rgba(8,10,18,0.92)');
      }
    }
  }

  function drawHud(g, ctx) {
    var t = g.t + S.t;
    var title = S.mode === 'daily' ? "TODAY'S GARDEN" : S.level > FINAL_G ? 'ENCORE ' + (S.level - FINAL_G) : 'GARDEN ' + S.level + '/' + FINAL_G;
    TA.text(ctx, title, 24, 26, 18, S.level >= FINAL_G && S.mode !== 'daily' ? GOLD : TXT, 'left', '900');
    if (S.mode !== 'daily' && S.level <= FINAL_G) { ctx.font = '900 18px ' + FONT; TA.text(ctx, GNAMES[S.level], 24 + ctx.measureText(title).width + 10, 27, 13, S.level === FINAL_G ? GOLD : GRN, 'left', '700'); }
    TA.text(ctx, 'Total ' + S.total, W - 24, 26, 15, DIM, 'right', '800');
    /* progress to target */
    var bx = 24, bw = W - 48, by = 44, f = C(S.gScore / S.target, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; TA.rrect(ctx, bx, by, bw, 12, 6); ctx.fill();
    if (f > 0) {
      var gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, GRN); gr.addColorStop(1, GOLD);
      ctx.fillStyle = gr; TA.rrect(ctx, bx, by, Math.max(12, bw * f), 12, 6); ctx.fill();
    }
    /* what the next bloom would add, shown as a ghost on the bar */
    var nv = Math.round((S.phase === 'place' ? preview().cur : value(S.grid)).bloom * S.gd.mult), f2 = C((S.gScore + nv) / S.target, 0, 1);
    if (f2 > f && S.phase === 'place') { ctx.save(); ctx.globalAlpha = 0.25 + 0.1 * Math.sin(t * 3); ctx.fillStyle = GOLD; ctx.fillRect(bx + bw * f, by + 2, bw * (f2 - f), 8); ctx.restore(); }
    TA.text(ctx, S.gScore + ' / ' + S.target, bx + 6, by + 24, 13, S.gScore >= S.target ? GOLD : '#cfd6ff', 'left', '800');
    if (S.phase !== 'done' && S.phase !== 'cleared') TA.text(ctx, 'Next bloom +' + nv, W - 24, by + 24, 13, GOLD, 'right', '800');
    /* season pips */
    var left = SEASON - (S.turn % SEASON), done = SEASON - left;
    if (S.phase !== 'place') done = SEASON;
    var px = W / 2 - 52, py = 90;
    TA.text(ctx, S.phase === 'place' ? (left === 1 ? 'Blooms after this plant' : 'Bloom in ' + left + ' plants') : S.phase === 'cleared' || S.phase === 'done' ? 'Garden full' : 'Blooming', W / 2, py - 14, 12, DIM, 'center', '700');
    for (var i = 0; i < SEASON; i++) {
      var on = i < done, x = px + i * 21;
      ctx.save(); ctx.translate(x, py); ctx.rotate(-0.6);
      ctx.fillStyle = on ? GRN : 'rgba(163,230,53,0.16)';
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.6, 0, 0, 6.2832); ctx.fill(); ctx.restore();
    }
    var emp = emptyCount(S.grid);
    TA.text(ctx, emp + ' free', 24, py, 12, DIM, 'left', '700');
    TA.text(ctx, SEASONS[S.season % SEASONS.length], W - 24, py, 12, DIM, 'right', '700');
  }

  function drawTop(g, ctx) {
    var t = g.t + S.t;
    /* rule line + offers */
    var k = S.offers[S.sel], ry = GY + N * CS + 26;
    if (S.phase === 'cleared' && S.level === FINAL_G) {
      TA.text(ctx, 'You grew all four gardens!', W / 2, ry + 6, 18, GOLD, 'center', '900');
    } else if (S.phase === 'place' && g.coachUp) {
      /* on a first run the kit's coach tip sits on these two lines for a few seconds */
    } else if (S.phase === 'place') {
      var line = KIND[k].name + ': ' + KIND[k].rule;
      var hov = S.hover >= 0 ? S.hover : -1;
      if (hov >= 0 && S.grid[hov] !== EMPTY && k !== HOE) line = explain(hov);
      fitText(ctx, line, W / 2, ry, 14, '#cfd6ff', W - 40);
      var tip = S.armed >= 0 ? 'Tap the gold tile again to plant' : (g.ptr.type === 'mouse' ? 'Click a tile to plant · 1 2 3 pick a tile' : 'Tap a tile to preview, tap again to plant');
      TA.text(ctx, tip, W / 2, ry + 22, 12, S.armed >= 0 ? GOLD : DIM, 'center', '700');
    } else if (S.phase === 'spread') {
      TA.text(ctx, 'The mint is spreading…', W / 2, ry, 14, GRN, 'center', '800');
    } else if (S.phase === 'bloom' && S.bloom) {
      TA.text(ctx, S.bloom.name + '  +' + Math.max(0, S.bloom.run), W / 2, ry + 8, 22, GOLD, 'center', '900');
    }
    for (var c = 0; c < 3; c++) {
      var ok = c < S.offers.length && hasSpot(S.offers[c]), x = cardX(c), y = CARD_Y, sel = c === S.sel && S.phase === 'place';
      var kc = S.offers[c], col = KIND[kc].col;
      ctx.save();
      if (S.phase !== 'place') ctx.globalAlpha = 0.45;
      if (sel) { y -= 6; ctx.shadowColor = col; ctx.shadowBlur = 16; }
      ctx.fillStyle = sel ? 'rgba(30,34,62,0.98)' : 'rgba(20,24,44,0.92)';
      TA.rrect(ctx, x, y, CARD_W, CARD_H, 14); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = sel ? col : 'rgba(125,135,178,0.35)'; ctx.lineWidth = sel ? 2.5 : 1.5; ctx.stroke();
      if (!ok) ctx.globalAlpha *= 0.4;
      drawPlant(ctx, kc, x + CARD_W / 2, y + 42, 1.05, t, c * 3);
      TA.text(ctx, KIND[kc].name, x + CARD_W / 2, y + 82, 15, sel ? col : TXT, 'center', '800');
      TA.text(ctx, String(c + 1), x + 14, y + 16, 12, DIM, 'center', '800');
      var pv2 = S.phase === 'place' && ok ? bestFor(kc) : null;
      if (pv2 != null) TA.text(ctx, 'best ' + (pv2 > 0 ? '+' : '') + pv2, x + CARD_W / 2, y + 101, 12, pv2 > 0 ? GRN : DIM, 'center', '700');
      ctx.restore();
    }
    /* banners */
    if (S.banner) {
      var b = S.banner, a = C(Math.min(b.t / 0.18, (b.life - b.t) / 0.3), 0, 1);
      if (a > 0) {
        var sc = 0.8 + 0.2 * TA.ease(b.t / 0.25), cy = b.y || GY + 3 * CS;
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(8,10,18,0.78)'; TA.rrect(ctx, 40, cy - 46, W - 80, 92, 18); ctx.fill();
        ctx.strokeStyle = b.col; ctx.lineWidth = 2; ctx.stroke();
        ctx.translate(W / 2, cy); ctx.scale(sc, sc);
        var fs = 28; ctx.font = '900 ' + fs + 'px ' + FONT;
        while (fs > 16 && ctx.measureText(b.text).width > W - 110) { fs--; ctx.font = '900 ' + fs + 'px ' + FONT; }
        TA.text(ctx, b.text, 0, -12, fs, b.col, 'center', '900');
        fitText(ctx, b.sub, 0, 22, 14, '#cfd6ff', W - 100);
        ctx.restore();
      }
    }
  }
  function fitText(ctx, str, x, y, size, col, maxW) {
    ctx.font = '700 ' + size + 'px ' + FONT;
    while (size > 10 && ctx.measureText(str).width > maxW) { size--; ctx.font = '700 ' + size + 'px ' + FONT; }
    TA.text(ctx, str, x, y, size, col, 'center', '700');
  }
  var bestMemo = { key: '', v: {} };
  function bestFor(k) {
    var key = S.grid.join('');
    if (bestMemo.key !== key) bestMemo = { key: key, v: {} };
    if (bestMemo.v[k] != null) return bestMemo.v[k];
    var cur = value(S.grid).total, best = null;
    for (var i = 0; i < N * N; i++) if (canPlace(S.grid, i, k)) { var d = value(placed(S.grid, i, k)).total - cur; if (best == null || d > best) best = d; }
    bestMemo.v[k] = best; return best;
  }
  function explain(i) {
    var k = S.grid[i], v = value(S.grid), p = v.per[i], hives = 0, open = 0;
    NB[i].forEach(function (j) { if (S.grid[j] === HIVE) hives++; if (S.grid[j] === EMPTY || S.grid[j] === ROCK) open++; });
    var mult = hives ? ' x' + (1 + Math.min(2, hives)) + ' (hive)' : '';
    if (k === SUN) return 'Sunflower: 1 + ' + open + ' open' + mult + ' = ' + p;
    if (k === BERRY) return 'Berries: patch of ' + v.pt.size[v.pt.id[i]] + mult + ' = ' + p;
    if (k === MINT) return 'Mint: 2 points, spreads at every bloom';
    if (k === HIVE) return 'Bee hive: doubles sunflowers and berries next to it';
    if (k === ROCK) return 'Rock: blocks mint, open space for sunflowers';
    if (k === WEED) return 'Weed: minus 2 at every bloom. Clear it with the hoe';
    return '';
  }

  function focusCell() {
    if (S.phase !== 'place') return -1;
    if (S.hover >= 0) return S.hover;
    if (S.armed >= 0) return S.armed;
    return S.kbd ? S.cursor : -1;
  }
  function hideStartBanner() { if (S.banner && S.banner.start && S.banner.life - S.banner.t > 0.3) S.banner.life = S.banner.t + 0.3; }
  function moveCursor(dx, dy) {
    S.kbd = true;
    var x = C(S.cursor % N + dx, 0, N - 1), y = C(((S.cursor / N) | 0) + dy, 0, N - 1);
    S.cursor = y * N + x; S.hover = -1; S.armed = -1;
  }
  function selectOffer(g, c) {
    if (c < 0 || c > 2 || S.phase !== 'place') return;
    if (!hasSpot(S.offers[c])) { g.sfx('miss'); return; }
    if (S.sel !== c) { S.sel = c; S.armed = -1; g.sfx('click'); }
  }

  TA.run({
    slug: 'garden-plot', width: W, height: H, maxScale: 1.25, seedSalt: 61,
    coach: 'Phone: tap a card, then a square twice to plant. Mouse: hover to preview, click to plant. Keys: 1 2 3 pick a card, arrows move, Space plants.',
    coachAt: 0.772,
    modes: [{ id: 'endless', label: 'Endless', hint: 'Beat each garden\'s target to plant a new one, with more weeds.' }, { id: 'daily', label: "Today's run", hint: 'One garden with the same offers for everyone today.' }],
    setup: function (g) {
      newRun(g);
      if (!motes.length) for (var i = 0; i < 26; i++) motes.push({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 1.6, vx: (Math.random() - 0.5) * 8, vy: -4 - Math.random() * 8, c: [GOLD, GRN, PINK, CY][i % 4] });
    },
    update: function (g, dt) {
      var i;
      for (i = 0; i < N * N; i++) { if (S.pop[i] > 0) S.pop[i] = Math.max(0, S.pop[i] - dt); if (S.shake[i] > 0) S.shake[i] = Math.max(0, S.shake[i] - dt); }
      for (i = 0; i < motes.length; i++) { var m = motes[i]; m.x += m.vx * dt; m.y += m.vy * dt; if (m.y < -4) { m.y = H + 4; m.x = Math.random() * W; } if (m.x < -4) m.x = W + 4; if (m.x > W + 4) m.x = -4; }
      if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.life) S.banner = null; }
      if (S.phase === 'bloom' && S.bloom) updateBloom(g, dt);
      else if (S.phase === 'spread' && S.spread) { S.spread.t += dt; if (S.spread.t > 0.6) afterSpread(g); }
      else if (S.phase === 'cleared') {
        S.clearT += dt;
        if (S.level === FINAL_G) {
          S.fireT -= dt;
          if (S.fireT <= 0 && S.clearT < 6) { S.fireT = 0.35; var fx2 = 70 + Math.random() * 340, fy2 = GY + 40 + Math.random() * 300, fc = [GOLD, PINK, GRN, CY, VIO][Math.floor(Math.random() * 5)]; g.fx.burst(fx2, fy2, fc, 26, 260, 3, 1); g.fx.ring(fx2, fy2, fc, 60, 0.5); TA.tone({ f: TA.note(Math.floor(Math.random() * 10), 523), d: 0.12, type: 'triangle', v: 0.07 }); }
          if (S.clearT > 7) nextGarden(g);
        } else if (S.clearT > 4) nextGarden(g);
      }
    },
    idle: function (g, dt) {
      S.t += dt;
      for (var i = 0; i < N * N; i++) if (S.pop[i] > 0) S.pop[i] = Math.max(0, S.pop[i] - dt);
      if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.life) S.banner = null; }
    },
    draw: draw,
    drawTop: drawTop,
    down: function (g, p, e) {
      if (S.phase === 'cleared') { nextGarden(g); return; }
      if (S.phase !== 'place') return;
      hideStartBanner();
      var c = cardAt(p.x, p.y);
      if (c >= 0) { selectOffer(g, c); return; }
      var i = cellAt(p.x, p.y);
      if (i < 0) return;
      if (e.pointerType === 'mouse') { S.cursor = i; S.hover = i; place(g, i); return; }
      S.kbd = false;
      if (S.armed === i) { place(g, i); return; }
      S.cursor = i; S.hover = -1;
      if (canPlace(S.grid, i, S.offers[S.sel])) { S.armed = i; g.sfx('tick'); }
      else { S.armed = -1; S.shake[i] = 0.3; g.sfx('miss'); }
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType !== 'mouse') return;
      var i = cellAt(p.x, p.y);
      if (i !== S.hover) { S.hover = i; if (i >= 0) S.cursor = i; }
    },
    key: function (g, k) {
      if (S.phase === 'cleared') { if (k === 'Space' || k === 'Enter') nextGarden(g); return; }
      hideStartBanner();
      if (k === 'Digit1' || k === 'Numpad1') selectOffer(g, 0);
      else if (k === 'Digit2' || k === 'Numpad2') selectOffer(g, 1);
      else if (k === 'Digit3' || k === 'Numpad3') selectOffer(g, 2);
      else if (k === 'KeyQ' || k === 'KeyE') {
        var dir = k === 'KeyQ' ? 2 : 1;
        for (var n = 1; n <= 3; n++) { var s = (S.sel + dir * n) % 3; if (hasSpot(S.offers[s])) { selectOffer(g, s); break; } }
      }
      else if (k === 'ArrowLeft' || k === 'KeyA') moveCursor(-1, 0);
      else if (k === 'ArrowRight' || k === 'KeyD') moveCursor(1, 0);
      else if (k === 'ArrowUp' || k === 'KeyW') moveCursor(0, -1);
      else if (k === 'ArrowDown' || k === 'KeyS') moveCursor(0, 1);
      else if (k === 'Space' || k === 'Enter') {
        if (!S.kbd && S.armed < 0 && S.hover < 0) { S.kbd = true; return; }
        var at = S.hover >= 0 ? S.hover : S.armed >= 0 ? S.armed : S.cursor;
        S.hover = -1; S.kbd = true; S.cursor = at; place(g, at);
      }
    },
    onMode: function (g) { newRun(g); S.banner = null; }
  });

  if (/[?&]debug\b/.test(location.search)) window.__gardenPlot = { S: function () { return S; }, jump: function (lv) { startGarden(TA.current, lv); }, finish: function () { S.gScore = S.target; endGarden(TA.current); }, rules: RULES, geo: { GX: GX, GY: GY, CS: CS, cellX: cellX, cellY: cellY, cardX: cardX, CARD_Y: CARD_Y, CARD_W: CARD_W, CARD_H: CARD_H } };
})();
