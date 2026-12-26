/* Card Ridge — a fast solitaire played on hand-drawn mountain ridges.
   Overlapping cards form a ridge. Tap any uncovered card that is one higher
   or one lower than the card on your pile (King and Ace wrap round) to move
   it there and build a streak. Stuck? Draw from the stock, which ends the
   streak. Clear every ridge before the stock runs out.
   Ten stages, each with its own ridge shape and one new thing at a time:
   wild cards, locked cards with key cards, the stock shop, frozen cards and
   the summit board. After the summit, Encore boards go on for score.
   Every deal is built backwards from a full clearing line, and the stock
   gets a few spare cards on top of the best line, so each board can always
   be cleared with good play. The rules live in a small pure core shared by
   the game and by the solver in the tests. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 700, TAU = Math.PI * 2;
  var CW = 50, CH = 70, HX = 25, RY = 36, X0 = 25, Y0 = 76;
  var FINAL = 10, TRIES = 3, BUY_MAX = 3;
  var PILE = { x: 162, y: 586, w: 76, h: 104 }, STOCK = { x: 34, y: 586, w: 76, h: 104 }, SHOP = { x: 290, y: 586, w: 76, h: 104 };
  var DEBUG = /[?&]debug\b/.test(location.search), NODRAW = DEBUG && /[?&]nodraw\b/.test(location.search);
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', text: '#E8ECFF', dim: '#8F9AC6', ice: '#9FE8FF', red: '#FF6B8A' };
  var SUITS = [{ n: 'sun', c: COL.gold }, { n: 'moon', c: COL.cyan }, { n: 'pine', c: COL.green }, { n: 'gem', c: COL.pink }];
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var LOCK_COL = [COL.gold, COL.pink];

  /* ---------- the ridges: cards by half-card column, one row per line (row 0 at the top) ---------- */
  var LAYOUTS = [
    { name: 'Foothill', rows: [[6], [5, 7], [4, 6, 8], [3, 5, 7, 9]] },
    { name: 'Twin Knolls', rows: [[3, 9], [2, 4, 8, 10], [1, 3, 5, 7, 9, 11]] },
    { name: 'The Saddle', rows: [[1, 11], [0, 2, 10, 12], [1, 3, 9, 11], [2, 4, 6, 8, 10]] },
    { name: 'Long Ridge', rows: [[2, 6, 10], [1, 3, 5, 7, 9, 11], [0, 2, 4, 6, 8, 10, 12], [3, 9]] },
    { name: 'The Spire', rows: [[6], [5, 7], [4, 6, 8], [3, 5, 7, 9], [2, 4, 6, 8, 10], [1, 3, 5, 7, 9, 11]] },
    { name: 'Broken Crags', rows: [[0, 6, 12], [1, 5, 7, 11], [0, 2, 4, 6, 8, 10, 12], [1, 3, 5, 7, 9, 11], [4, 8]] },
    { name: 'Three Sisters', rows: [[2, 6, 10], [1, 3, 5, 7, 9, 11], [0, 2, 4, 6, 8, 10, 12], [1, 3, 5, 7, 9, 11], [3, 9]] },
    { name: 'Glacier Wall', rows: [[0, 2, 4, 6, 8, 10, 12], [1, 3, 5, 7, 9, 11], [0, 2, 4, 6, 8, 10, 12], [1, 3, 5, 7, 9, 11]] },
    { name: 'Twin Spires', rows: [[3, 9], [2, 4, 8, 10], [1, 3, 5, 7, 9, 11], [0, 2, 4, 6, 8, 10, 12], [1, 3, 5, 7, 9, 11], [6]] },
    { name: 'The Summit', rows: [[6], [5, 7], [4, 6, 8], [3, 5, 7, 9], [2, 4, 6, 8, 10], [1, 3, 5, 7, 9, 11], [0, 2, 4, 6, 8, 10, 12]] }
  ];
  /* stage plan: run = clearing-line streak lengths, slack = spare stock cards over that line,
     decoy = extra stock cards mixed into the line */
  var PLAN = [null,
    { lay: 0, run: [3, 6], slack: 6, decoy: 0, wild: 0, lock: 0, frozen: 0 },
    { lay: 1, run: [3, 6], slack: 5, decoy: 0, wild: 0, lock: 0, frozen: 0 },
    { lay: 2, run: [3, 5], slack: 5, decoy: 0, wild: 1, lock: 0, frozen: 0 },
    { lay: 3, run: [2, 5], slack: 5, decoy: 1, wild: 1, lock: 1, frozen: 0 },
    { lay: 4, run: [2, 5], slack: 5, decoy: 1, wild: 1, lock: 1, frozen: 0 },
    { lay: 5, run: [2, 5], slack: 5, decoy: 1, wild: 1, lock: 1, frozen: 1 },
    { lay: 6, run: [2, 4], slack: 5, decoy: 2, wild: 1, lock: 1, frozen: 1 },
    { lay: 7, run: [2, 4], slack: 5, decoy: 2, wild: 1, lock: 2, frozen: 1 },
    { lay: 8, run: [2, 4], slack: 5, decoy: 2, wild: 2, lock: 1, frozen: 2 },
    { lay: 9, run: [2, 4], slack: 5, decoy: 2, wild: 2, lock: 2, frozen: 1, summit: true }
  ];
  function params(L) {
    if (L <= FINAL) { var p = PLAN[L]; return { L: L, lay: p.lay, run: p.run, slack: p.slack, decoy: p.decoy, wild: p.wild, lock: p.lock, frozen: p.frozen, summit: !!p.summit, shop: L >= 5 }; }
    var E = L - FINAL;
    return { L: L, lay: 3 + (E - 1) % 7, run: E < 4 ? [2, 4] : [2, 3], slack: Math.max(1, 4 - Math.floor(E / 2)), decoy: 2 + (E > 4 ? 1 : 0), wild: E % 2 ? 1 : 2, lock: E < 3 ? 1 : 2, frozen: E < 5 ? 1 : 2, summit: false, shop: true, encore: true };
  }
  function stageName(L) { return L <= FINAL ? LAYOUTS[PLAN[L].lay].name : 'Encore ' + (L - FINAL) + ': ' + LAYOUTS[params(L).lay].name; }

  /* ---------- pure core: geometry, deals, rules ---------- */
  function geom(rows, mirror) {
    var cards = [];
    rows.forEach(function (cols, row) {
      cols.forEach(function (col) {
        var c = mirror ? 12 - col : col;
        cards.push({ i: cards.length, col: c, row: row, x: X0 + c * HX, y: Y0 + row * RY });
      });
    });
    cards.forEach(function (a) {
      a.cov = []; a.under = [];
      cards.forEach(function (b) {
        if (b.row === a.row + 1 && Math.abs(b.col - a.col) <= 1) a.cov.push(b.i);
        if (b.row === a.row - 1 && Math.abs(b.col - a.col) <= 1) a.under.push(b.i);
      });
      a.covMask = 0; a.cov.forEach(function (j) { a.covMask |= (1 << j); });
      a.peak = a.under.length === 0 && a.cov.length > 0;
    });
    return cards;
  }
  function wrapRank(r) { return r < 1 ? r + 13 : r > 13 ? r - 13 : r; }
  function adj(a, b) { var d = Math.abs(a - b); return d === 1 || d === 12; }
  function mixSeed(seed, L, attempt) { return ((seed >>> 0) ^ Math.imul(L + 1, 0x9E3779B1) ^ Math.imul(attempt + 7, 0x85EBCA77)) >>> 0; }

  /* Build a deal backwards from a clearing line: pick a legal removal order,
     cut it into streaks, give each streak a stock card to start from, then
     add decoys and spare cards to the stock. */
  function genBoard(L, attempt, seed) {
    var r = TA.rng(mixSeed(seed, L, attempt)), P = params(L), lay = LAYOUTS[P.lay];
    var cards = geom(lay.rows, r() < 0.5), N = cards.length, gone = [], order = [], k, i;
    for (i = 0; i < N; i++) gone.push(false);
    for (k = 0; k < N; k++) {
      var avail = [];
      for (i = 0; i < N; i++) if (!gone[i] && cards[i].cov.every(function (j) { return gone[j]; })) avail.push(i);
      var pick = r.pick(avail); gone[pick] = true; order.push(pick); cards[pick].ord = k;
    }
    cards.forEach(function (c) { c.wild = false; c.lockBy = -1; c.keyFor = -1; c.thaw = 0; c.summit = false; c.suit = r.int(0, 3); c.lockCol = 0; });
    var free = function (c) { return !c.wild && c.lockBy < 0 && c.keyFor < 0 && !c.thaw && !c.summit; };
    if (P.summit) cards.forEach(function (c) { if (c.row === 0) c.summit = true; });
    var tries = 0, n;
    for (n = 0; n < P.wild; n++) {
      for (tries = 0; tries < 50; tries++) { k = r.int(2, N - 2); if (free(cards[order[k]])) { cards[order[k]].wild = true; break; } }
    }
    for (n = 0; n < P.lock; n++) {
      for (tries = 0; tries < 80; tries++) {
        var li = r.int(Math.floor(N * 0.4), N - 1), ki = r.int(0, li - 2);
        var lc = cards[order[li]], kc = cards[order[ki]];
        if (ki >= 0 && free(lc) && free(kc)) { lc.lockBy = kc.i; kc.keyFor = lc.i; lc.lockCol = kc.lockCol = n; break; }
      }
    }
    for (n = 0; n < P.frozen; n++) {
      var F = r.int(4, Math.min(9, N - 3));
      for (tries = 0; tries < 60; tries++) { k = r.int(F + 1, N - 1); if (free(cards[order[k]])) { cards[order[k]].thaw = F; break; } }
    }
    // ranks along the line
    var line = [], top = 0, left = 0, dir = 1;
    for (k = 0; k < N; k++) {
      var c = cards[order[k]];
      if (left <= 0) { var s = r.int(1, 13); line.push(s); top = s; left = r.int(P.run[0], P.run[1]); dir = r() < 0.5 ? 1 : -1; }
      if (c.wild) { c.r = 0; top = 0; }
      else if (top === 0) { c.r = r.int(1, 13); top = c.r; }
      else { if (r() < 0.3) dir = -dir; c.r = wrapRank(top + dir); top = c.r; }
      left--;
    }
    var stock = line.slice();
    for (n = 0; n < P.decoy; n++) stock.splice(r.int(1, stock.length), 0, r.int(1, 13));
    var pathDraws = stock.length - 1;
    for (n = 0; n < P.slack + 6; n++) stock.push(r.int(1, 13));
    var b = { L: L, attempt: attempt, name: lay.name, cards: cards, n: N, stock: stock, draws: stock.length - 1, pathDraws: pathDraws, order: order, P: P, extra: r };
    // the stock you get: the fewest draws that clear this deal, plus this stage's spare cards
    var best = solve(b, b.draws, 250000), need = best.draws >= 0 ? best.draws : pathDraws;
    b.best = best.draws; b.draws = Math.min(stock.length - 1, need + P.slack); b.stock = stock.slice(0, b.draws + 1);
    return b;
  }

  /* the one rule for what may be played; used by the game, the bots and the solver */
  function canPlay(b, gone, plays, top, i) {
    var c = b.cards[i];
    if (gone[i]) return false;
    for (var k = 0; k < c.cov.length; k++) if (!gone[c.cov[k]]) return false;
    if (c.lockBy >= 0 && !gone[c.lockBy]) return false;
    if (c.thaw && plays < c.thaw) return false;
    return c.wild || top === 0 || adj(c.r, top);
  }
  function isOpen(b, gone, i) {
    if (gone[i]) return false;
    var c = b.cards[i];
    for (var k = 0; k < c.cov.length; k++) if (!gone[c.cov[k]]) return false;
    return true;
  }

  /* Exact solver: fewest stock draws that clear the board (or -1). Layer by layer
     over draws; inside a layer every order of ridge plays is explored. */
  function solve(b, maxDraws, cap) {
    var N = b.n, full = (N >= 31 ? 0x7fffffff : (1 << N) - 1) >>> 0, states = 0;
    cap = cap || 3e6;
    if (maxDraws == null) maxDraws = b.draws;
    var front = [full], goneArr = [];
    for (var d = 0; d <= maxDraws; d++) {
      var seen = new Map(), next = new Set(), stack = [];
      for (var f = 0; f < front.length; f++) stack.push(front[f], b.stock[d]);
      while (stack.length) {
        var top = stack.pop(), mask = stack.pop(), key = mask * 16 + top;
        if (seen.has(key)) continue;
        seen.set(key, 1); next.add(mask);
        if (mask === 0) return { draws: d, states: states };
        if (++states > cap) return { draws: -2, states: states };
        var plays = 0;
        for (var i = 0; i < N; i++) { goneArr[i] = !((mask >>> i) & 1); if (goneArr[i]) plays++; }
        for (i = 0; i < N; i++) {
          if (!goneArr[i] && canPlay(b, goneArr, plays, top, i)) {
            var c = b.cards[i];
            stack.push((mask & ~(1 << i)) >>> 0, c.wild ? 0 : c.r);
          }
        }
      }
      front = Array.from(next);
    }
    return { draws: -1, states: states };
  }

  /* ---------- run state ---------- */
  var S = null;
  var TIPS = {
    basic: { t: 'HOW IT WORKS', s: 'Tap a glowing card: one higher or one lower than your pile card. K and A link up.', icon: 'card' },
    wild: { t: 'NEW: WILD CARD', s: 'Plays on any card, and any card plays on it. Keeps your streak alive.', icon: 'wild' },
    lock: { t: 'NEW: LOCKED CARD', s: 'Play its key card first. The key has the same colour.', icon: 'lock' },
    shop: { t: 'NEW: STOCK SHOP', s: 'Spend points on an extra stock card. Spare stock pays a bonus.', icon: 'shop' },
    frozen: { t: 'NEW: FROZEN CARD', s: 'Thaws after that many cards reach your pile. Streaks thaw it fast.', icon: 'ice' },
    summit: { t: 'FINAL STAGE: THE SUMMIT', s: 'The crown card on top is worth 1,000. Clear it all to win.', icon: 'crown' }
  };
  var STREAK_WORDS = { 5: 'Nice streak!', 8: 'Hot streak!', 12: 'Rockslide!', 16: 'Avalanche!', 21: 'Legendary!' };

  function newRun(g) {
    S = {
      seed: Math.floor(g.rng() * 4294967296) >>> 0, L: 1, attempt: 0, tries: TRIES,
      seenTips: {}, tip: null, tipT: 0, tipActs: 0, bestStreak: 0, cleared: 0, peaks: 0, bought: 0, summitDone: false,
      phase: 'deal', phaseT: 0, banner: 0, btns: [], kb: false, cur: -1, flash: {}, floaters: [], snow: [], res: null, endless: false, t: 0
    };
    for (var i = 0; i < 34; i++) S.snow.push({ x: Math.random() * W, y: Math.random() * H, v: 6 + Math.random() * 14, r: 0.6 + Math.random() * 1.4, p: Math.random() * TAU });
    startBoard(g, false);
    g.stat('lvl', 1); g.stat('tries', TRIES);
  }

  function startBoard(g, sound) {
    var b = genBoard(S.L, S.attempt, S.seed);
    S.b = b; S.gone = []; for (var i = 0; i < b.n; i++) S.gone.push(false);
    S.plays = 0; S.left = b.n; S.stock = b.stock.slice(1, b.draws + 1); S.pile = [{ r: b.stock[0], suit: 0, wild: false, fx: STOCK.x, fy: STOCK.y, t: 1 }];
    S.top = b.stock[0]; S.streak = 0; S.boardBest = 0; S.buys = 0; S.drawsUsed = 0;
    S.phase = 'deal'; S.phaseT = 0; S.banner = 1.7; S.stuckT = 0; S.res = null; S.cur = -1; S.wiggle = {}; S.thawFx = {};
    S.ridge = null;
    b.cards.forEach(function (c) { c.dealT = S.L === 1 && S.attempt === 0 ? 1 : -0.04 * (b.n - c.i) - 0.1; });
    var P = b.P, want = null;
    if (S.L === 1 && !S.seenTips.basic) want = 'basic';
    else if (P.summit && !S.seenTips.summit) want = 'summit';
    else if (P.wild && !S.seenTips.wild) want = 'wild';
    else if (P.lock && !S.seenTips.lock) want = 'lock';
    else if (P.shop && !S.seenTips.shop) want = 'shop';
    else if (P.frozen && !S.seenTips.frozen) want = 'frozen';
    S.pendingTips = [];
    ['basic', 'summit', 'wild', 'lock', 'shop', 'frozen'].forEach(function (k) {
      if (k === want || S.seenTips[k]) return;
      if ((k === 'wild' && P.wild) || (k === 'lock' && P.lock) || (k === 'shop' && P.shop) || (k === 'frozen' && P.frozen)) S.pendingTips.push(k);
    });
    S.tip = null; S.tipT = 0;
    if (want) showTip(want);
    if (sound !== false) { g.sfx('whoosh'); }
    g.stat('lvl', S.L > FINAL ? 'E' + (S.L - FINAL) : S.L);
  }
  function showTip(k) { S.seenTips[k] = true; S.tip = TIPS[k]; S.tip.k = k; S.tipT = 6; S.tipActs = 0; }

  function stockLeft() { return S.stock.length; }
  function buyCost() { return 150 + 25 * Math.min(S.L, 30) + 150 * S.buys; }
  function canBuy(g) { return S.b.P.shop && S.buys < BUY_MAX && g.score >= buyCost() && S.phase === 'play'; }
  function playable(i) { return canPlay(S.b, S.gone, S.plays, S.top, i); }
  function anyPlayable() { for (var i = 0; i < S.b.n; i++) if (playable(i)) return true; return false; }

  function act() { if (S.tip && S.banner <= 0 && ++S.tipActs >= 3 && S.tipT > 1.2) S.tipT = 1.2; }

  function playCard(g, i) {
    var c = S.b.cards[i];
    S.gone[i] = true; S.plays++; S.left--; S.streak++;
    if (S.streak > S.boardBest) S.boardBest = S.streak;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    S.top = c.wild ? 0 : c.r;
    S.pile.push({ r: c.r, suit: c.suit, wild: c.wild, summit: c.summit, fx: c.x, fy: c.y, t: 0 });
    if (S.pile.length > 6) S.pile.shift();
    var pts = 10 * S.streak, cx = c.x + CW / 2, cy = c.y + CH / 2;
    g.addScore(pts);
    S.floaters.push({ x: cx, y: c.y + 10, s: '+' + pts, c: S.streak >= 8 ? COL.pink : S.streak >= 4 ? COL.gold : '#ffffff', t: 0.9 });
    g.fx.burst(cx, cy, c.wild ? COL.violet : SUITS[c.suit].c, 10 + Math.min(14, S.streak), 200, 2.6, 0.5);
    var step = Math.min(13, S.streak - 1);
    TA.tone({ f: TA.note(step, 330), d: 0.13, type: 'triangle', v: 0.2 });
    TA.tone({ f: TA.note(step, 330) * 2, d: 0.06, type: 'square', v: 0.05, at: 0.03 });
    if (c.peak && !c.summit) {
      g.addScore(100); S.peaks++;
      S.floaters.push({ x: cx, y: c.y - 8, s: 'PEAK +100', c: COL.cyan, t: 1.2 });
      g.sfx('coin', 4); g.fx.ring(cx, cy, COL.cyan, 60, 0.45);
    }
    if (c.summit) {
      g.addScore(1000); S.summitDone = true;
      S.floaters.push({ x: cx, y: c.y - 8, s: 'SUMMIT +1,000', c: COL.gold, t: 1.6 });
      g.sfx('power'); g.fx.ring(cx, cy, COL.gold, 120, 0.7); g.fx.flash(COL.gold, 0.25); g.fx.shake(6, 0.3);
    }
    if (c.keyFor >= 0) {
      var lc = S.b.cards[c.keyFor];
      g.sfx('power'); g.fx.burst(lc.x + CW / 2, lc.y + 14, LOCK_COL[lc.lockCol], 18, 180, 2.5, 0.6); g.fx.ring(lc.x + CW / 2, lc.y + CH / 2, LOCK_COL[lc.lockCol], 50, 0.4);
      S.floaters.push({ x: lc.x + CW / 2, y: lc.y + 4, s: 'Unlocked', c: LOCK_COL[lc.lockCol], t: 1.1 });
    }
    S.b.cards.forEach(function (f) {
      if (f.thaw && !S.gone[f.i] && S.plays === f.thaw) {
        g.fx.burst(f.x + CW / 2, f.y + CH / 2, COL.ice, 16, 160, 2.2, 0.6);
        TA.tone({ noise: true, f: 5000, f2: 1500, d: 0.18, v: 0.12, hp: true }); TA.tone({ f: 1400, f2: 2200, d: 0.12, type: 'sine', v: 0.08 });
        S.floaters.push({ x: f.x + CW / 2, y: f.y + 4, s: 'Thawed', c: COL.ice, t: 1.1 });
      }
    });
    if (STREAK_WORDS[S.streak]) {
      S.callout = { s: STREAK_WORDS[S.streak], t: 1.3, c: S.streak >= 12 ? COL.pink : COL.gold };
      g.sfx('combo', Math.min(12, S.streak)); g.fx.shake(Math.min(7, 2 + S.streak * 0.3), 0.2);
    }
    if (S.streak >= 3) g.buzz(8);
    act();
    if (S.left === 0) boardClear(g);
  }

  function drawStock(g) {
    if (!stockLeft()) return false;
    var r = S.stock.shift();
    if (S.streak >= 3) { S.floaters.push({ x: PILE.x + PILE.w / 2, y: PILE.y - 18, s: 'Streak ' + S.streak + ' banked', c: COL.dim, t: 1.0 }); TA.tone({ f: 260, f2: 180, d: 0.14, type: 'triangle', v: 0.12 }); }
    S.streak = 0; S.top = r; S.drawsUsed++;
    S.pile.push({ r: r, suit: (S.drawsUsed * 3 + r) % 4, wild: false, fx: STOCK.x, fy: STOCK.y, t: 0 });
    if (S.pile.length > 6) S.pile.shift();
    g.sfx('whoosh'); TA.tone({ f: 700, d: 0.03, type: 'square', v: 0.07, at: 0.08 });
    act();
    return true;
  }

  function buyCard(g) {
    if (!canBuy(g)) { g.sfx('miss'); if (S.b.P.shop && S.buys < BUY_MAX) S.floaters.push({ x: SHOP.x + SHOP.w / 2, y: SHOP.y - 12, s: 'Need ' + buyCost() + ' points', c: COL.red, t: 1 }); return false; }
    var cost = buyCost();
    g.addScore(-cost); S.buys++; S.bought++;
    S.stock.unshift(S.b.extra.int(1, 13));
    S.floaters.push({ x: SHOP.x + SHOP.w / 2, y: SHOP.y - 12, s: '-' + cost + ' · +1 card', c: COL.gold, t: 1.1 });
    g.sfx('coin', 2); g.fx.burst(STOCK.x + STOCK.w / 2, STOCK.y + STOCK.h / 2, COL.gold, 16, 180, 2.4, 0.5);
    S.stuckT = 0; act();
    return true;
  }

  function boardClear(g) {
    var L = S.L, left = stockLeft();
    var clearB = 300 + 100 * Math.min(L, 15), stockB = left * (20 + 10 * Math.min(L, 15));
    var tryBack = left >= 4 && S.tries < TRIES;
    g.addScore(clearB + stockB);
    if (tryBack) { S.tries++; g.stat('tries', S.tries); }
    S.cleared++;
    S.res = { win: true, clearB: clearB, stockB: stockB, left: left, tryBack: tryBack, best: S.boardBest };
    S.phase = 'clear'; S.phaseT = 0;
    g.sfx('win'); g.fx.flash('#ffffff', 0.18); g.fx.shake(5, 0.3);
    for (var k = 0; k < 4; k++) g.fx.burst(60 + k * 95, 200 + (k % 2) * 60, [COL.cyan, COL.pink, COL.gold, COL.green][k], 22, 260, 3, 0.8);
    if (L === FINAL) { S.phase = 'ending'; S.endBonus = 3000 + 1000 * S.tries; g.addScore(S.endBonus); g.sfx('power'); }
  }

  function boardFail(g) {
    S.tries--; g.stat('tries', S.tries);
    S.res = { win: false, left: S.left, over: S.tries <= 0, best: S.boardBest };
    S.phase = 'fail'; S.phaseT = 0;
    g.sfx('hurt'); g.fx.shake(6, 0.3); g.buzz(60);
    if (S.tries <= 0) finishRun(g, false);
  }

  function finishRun(g, won) {
    if (g.state() !== 'play') return;
    var stats = [['Stage', S.L > FINAL ? 'Encore ' + (S.L - FINAL) : S.L + ' / ' + FINAL], ['Ridges cleared', S.cleared], ['Best streak', S.bestStreak], ['Peaks', S.peaks]];
    var msg = won ? 'You reached the summit and cleared all ' + FINAL + ' ridges.' : S.summitDone ? 'Summit reached. Encore boards ended at ' + stageName(S.L) + '.' : 'Out of tries on stage ' + S.L + ', ' + stageName(S.L) + '.';
    g.over({ title: won ? 'Summit!' : 'Out of tries', message: msg, stats: stats, delay: won ? 300 : 1100 });
  }

  function continueOn(g) {
    if (S.phase === 'clear') { S.L++; S.attempt = 0; startBoard(g); return; }
    if (S.phase === 'fail' && !S.res.over) { S.attempt++; startBoard(g); return; }
  }
  function encore(g) { S.endless = true; S.L = FINAL + 1; S.attempt = 0; startBoard(g); g.sfx('select'); }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.t += dt; S.phaseT += dt;
    if (S.banner > 0) S.banner -= dt;
    if (S.tipT > 0 && S.banner <= 0) { S.tipT -= dt; if (S.tipT <= 0) { S.tip = null; if (S.pendingTips.length && S.phase === 'play') showTip(S.pendingTips.shift()); } }
    if (S.callout) { S.callout.t -= dt; if (S.callout.t <= 0) S.callout = null; }
    for (var i = S.floaters.length - 1; i >= 0; i--) { var f = S.floaters[i]; f.t -= dt; f.y -= 26 * dt; if (f.t <= 0) S.floaters.splice(i, 1); }
    S.pile.forEach(function (p) { if (p.t < 1) p.t = Math.min(1, p.t + dt / 0.2); });
    S.b.cards.forEach(function (c) { if (c.dealT < 1) c.dealT = Math.min(1, c.dealT + dt / 0.35); });
    for (var k in S.wiggle) { S.wiggle[k] -= dt; if (S.wiggle[k] <= 0) delete S.wiggle[k]; }
    if (S.phase === 'deal') {
      if (Math.floor((S.phaseT - dt) * 22) !== Math.floor(S.phaseT * 22) && S.phaseT < S.b.n * 0.04 + 0.1) TA.tone({ f: 900 + Math.random() * 300, d: 0.02, type: 'square', v: 0.04 });
      if (S.phaseT > 0.45 + S.b.n * 0.04) { S.phase = 'play'; S.phaseT = 0; }
    }
    if (S.phase === 'play') {
      if (!stockLeft() && !anyPlayable()) {
        S.stuckT += dt;
        if (!canBuy(g) && S.stuckT > 1.1) boardFail(g);
      } else S.stuckT = 0;
    }
    updateSnow(dt);
    layoutBtns(g);
  }
  function updateSnow(dt) {
    S.snow.forEach(function (s) { s.y += s.v * dt; s.x += Math.sin(S.t * 0.6 + s.p) * 6 * dt; if (s.y > H) { s.y = -4; s.x = Math.random() * W; } });
  }

  /* ---------- input ---------- */
  function hitCard(px, py) {
    var b = S.b, i, best = -1;
    for (i = 0; i < b.n; i++) {
      var c = b.cards[i];
      if (S.gone[i]) continue;
      if (px >= c.x - 4 && px <= c.x + CW + 4 && py >= c.y - 4 && py <= c.y + CH + 4 && (best < 0 || c.row > b.cards[best].row)) best = i;
    }
    // forgiving: a playable card whose slightly larger box holds the tap wins
    if (best < 0 || !playable(best)) {
      var bd = 1e9, alt = -1;
      for (i = 0; i < b.n; i++) {
        if (!playable(i)) continue;
        var cc = b.cards[i], dx = Math.max(cc.x - px, 0, px - (cc.x + CW)), dy = Math.max(cc.y - py, 0, py - (cc.y + CH));
        var d = Math.hypot(dx, dy);
        if (d <= 14 && d < bd) { bd = d; alt = i; }
      }
      if (alt >= 0) return alt;
    }
    return best;
  }
  function inBox(p, R, pad) { pad = pad || 0; return p.x >= R.x - pad && p.x <= R.x + R.w + pad && p.y >= R.y - pad && p.y <= R.y + R.h + pad; }
  var END_BTN = { id: 'end', x: 246, y: 500, w: 130, h: 30 };
  function endBtnDims() { return { bw: 146, bh: 48, y0: 150 }; }
  function layoutBtns(g) {
    S.btns = [];
    if (S.phase === 'ending' && S.phaseT > 1.0) {
      var d = endBtnDims(), by = d.y0 + 284;
      S.btns.push({ id: 'finish', x: 40, y: by, w: d.bw, h: d.bh }, { id: 'encore', x: W - 40 - d.bw, y: by, w: d.bw, h: d.bh });
    } else if (S.phase === 'play' && !stockLeft() && !anyPlayable() && canBuy(g)) S.btns.push(END_BTN);
  }
  function hitBtn(x, y) { for (var i = 0; i < S.btns.length; i++) { var b = S.btns[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; } return null; }

  function tapAt(g, p) {
    if (S.phase === 'clear' || S.phase === 'fail') { if (S.phaseT > 0.6) continueOn(g); return; }
    if (S.phase === 'ending') {
      layoutBtns(g);
      var id = hitBtn(p.x, p.y);
      if (id === 'finish') finishRun(g, true); else if (id === 'encore') encore(g);
      return;
    }
    if (S.phase !== 'play' && !(S.phase === 'deal' && S.phaseT > 0.3)) return;
    layoutBtns(g);
    if (S.phase === 'deal') { S.phase = 'play'; S.phaseT = 0; S.b.cards.forEach(function (c) { c.dealT = 1; }); }
    S.kb = false;
    var bid = hitBtn(p.x, p.y);
    if (bid === 'end') { boardFail(g); return; }
    if (inBox(p, STOCK, 10)) { if (!drawStock(g)) { g.sfx('miss'); S.wiggle.stock = 0.3; } return; }
    if (S.b.P.shop && inBox(p, SHOP, 10)) { buyCard(g); return; }
    if (p.y > 440) return;
    var i = hitCard(p.x, p.y);
    if (i < 0) return;
    if (playable(i)) playCard(g, i);
    else refuse(g, i);
  }
  function refuse(g, i) {
    var c = S.b.cards[i];
    S.wiggle[i] = 0.3; g.sfx('miss');
    var why = !isOpen(S.b, S.gone, i) ? 'Covered' : (c.lockBy >= 0 && !S.gone[c.lockBy]) ? 'Play its key first' : (c.thaw && S.plays < c.thaw) ? 'Frozen ' + (c.thaw - S.plays) + ' more' : 'Needs ' + needText();
    S.floaters.push({ x: C(c.x + CW / 2, 60, W - 60), y: c.y - 4, s: why, c: COL.red, t: 0.9 });
  }
  function needText() {
    if (S.top === 0) return 'any card';
    return RANKS[wrapRank(S.top - 1)] + ' or ' + RANKS[wrapRank(S.top + 1)];
  }
  function openList() {
    var out = [];
    for (var i = 0; i < S.b.n; i++) if (isOpen(S.b, S.gone, i)) out.push(i);
    out.sort(function (a, b) { var A = S.b.cards[a], B = S.b.cards[b]; return A.col - B.col || B.row - A.row; });
    return out;
  }
  function moveCursor(d) {
    var list = openList().filter(playable);
    if (!list.length) list = openList();
    if (!list.length) return;
    var at = list.indexOf(S.cur);
    if (at < 0) { S.cur = list[d > 0 ? 0 : list.length - 1]; }
    else S.cur = list[(at + d + list.length) % list.length];
    S.kb = true; g0.sfx('tick');
  }
  var g0 = null;
  function keyDown(g, k) {
    if (S.phase === 'clear' || S.phase === 'fail') { if ((k === 'Space' || k === 'Enter') && S.phaseT > 0.6) continueOn(g); return; }
    if (S.phase === 'ending') { if (k === 'Space' || k === 'Enter' || k === 'KeyE') encore(g); else if (k === 'KeyF') finishRun(g, true); return; }
    if (S.phase === 'deal') { if (S.phaseT > 0.3) { S.phase = 'play'; S.phaseT = 0; S.b.cards.forEach(function (c) { c.dealT = 1; }); } else return; }
    if (k === 'ArrowLeft' || k === 'KeyA') moveCursor(-1);
    else if (k === 'ArrowRight' || k === 'KeyD') moveCursor(1);
    else if (k === 'Space' || k === 'Enter' || k === 'ArrowUp' || k === 'KeyW') {
      if (S.cur < 0 || S.gone[S.cur]) moveCursor(1);
      if (S.cur >= 0 && !S.gone[S.cur]) { if (playable(S.cur)) { playCard(g, S.cur); if (S.phase === 'play') { S.cur = -1; var l = openList().filter(playable); if (l.length) S.cur = l[0]; } } else refuse(g, S.cur); }
      S.kb = true;
    } else if (k === 'ArrowDown' || k === 'KeyS' || k === 'KeyX') { if (!drawStock(g)) g.sfx('miss'); var l2 = openList().filter(playable); S.cur = l2.length ? l2[0] : -1; S.kb = true; }
    else if (k === 'KeyB') buyCard(g);
    else if (k === 'KeyE' && !stockLeft() && !anyPlayable()) boardFail(g);
  }

  /* ---------- drawing ---------- */
  var bgCache = null;
  function bgBase() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#080A12'); gr.addColorStop(0.45, '#111522'); gr.addColorStop(1, '#0b0e1c');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var r = TA.rng(4711);
    for (var i = 0; i < 110; i++) {
      x.globalAlpha = 0.15 + r() * 0.55; x.fillStyle = r() < 0.2 ? '#ffe9c4' : '#d4e2ff';
      x.beginPath(); x.arc(r() * W, r() * H * 0.62, 0.3 + r() * 1.1, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
    // far ranges: two hand-drawn silhouettes
    var ranges = [{ y: 300, amp: 60, col: 'rgba(77,141,255,0.10)', line: 'rgba(77,141,255,0.22)', seed: 3 }, { y: 360, amp: 46, col: 'rgba(139,92,246,0.12)', line: 'rgba(139,92,246,0.30)', seed: 9 }];
    ranges.forEach(function (R) {
      var rr = TA.rng(R.seed), pts = [], px = -10;
      while (px < W + 20) { pts.push([px, R.y - rr() * R.amp]); px += 24 + rr() * 34; pts.push([px, R.y - R.amp * 0.2 - rr() * 18]); px += 16 + rr() * 26; }
      x.beginPath(); x.moveTo(-10, H);
      pts.forEach(function (p) { x.lineTo(p[0], p[1]); });
      x.lineTo(W + 20, H); x.closePath(); x.fillStyle = R.col; x.fill();
      x.beginPath(); pts.forEach(function (p, k) { if (k) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); });
      x.strokeStyle = R.line; x.lineWidth = 1.4; x.stroke();
    });
    // the table: a soft lit slab under the pile
    var tg = x.createLinearGradient(0, 444, 0, H);
    tg.addColorStop(0, 'rgba(10,12,24,0.95)'); tg.addColorStop(1, 'rgba(16,19,38,1)');
    x.fillStyle = tg; x.fillRect(0, 450, W, H - 450);
    x.strokeStyle = 'rgba(53,217,242,0.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 450.5); x.lineTo(W, 450.5); x.stroke();
    bgCache = c; return c;
  }
  function drawSky(ctx, t) {
    ctx.drawImage(bgBase(), 0, 0);
    // aurora ribbons
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 2; k++) {
      ctx.beginPath();
      for (var x = 0; x <= W; x += 10) {
        var y = 120 + k * 46 + Math.sin(x * 0.012 + t * (0.25 + k * 0.1) + k * 2) * 26 + Math.sin(x * 0.031 - t * 0.4) * 8;
        if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = k ? 'rgba(244,114,182,0.07)' : 'rgba(53,217,242,0.08)'; ctx.lineWidth = 28; ctx.stroke();
      ctx.strokeStyle = k ? 'rgba(244,114,182,0.10)' : 'rgba(53,217,242,0.12)'; ctx.lineWidth = 6; ctx.stroke();
    }
    ctx.restore();
    if (S) {
      ctx.fillStyle = '#dfe8ff';
      S.snow.forEach(function (s) { ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2 + s.p); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); });
      ctx.globalAlpha = 1;
    }
  }

  /* the near ridge drawn from the board: a silhouette that hugs the tops of the cards */
  function ridgeCanvas() {
    if (S.ridge) return S.ridge;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), b = S.b, prof = [];
    for (var px = 0; px <= W; px += 4) {
      var top = 452;
      b.cards.forEach(function (cd) {
        var cx = cd.x + CW / 2, dd = Math.abs(px - cx), lift = cd.peak || cd.under.length === 0 ? 30 : 14;
        top = Math.min(top, cd.y - lift + Math.max(0, dd - 6) * (cd.peak ? 1.25 : 0.9));
      });
      prof.push([px, top]);
    }
    for (var s = 0; s < 2; s++) for (var i = 1; i < prof.length - 1; i++) prof[i][1] = (prof[i - 1][1] + prof[i][1] * 2 + prof[i + 1][1]) / 4;
    var r = TA.rng(b.L * 131 + b.attempt);
    x.beginPath(); x.moveTo(0, 452);
    prof.forEach(function (p) { x.lineTo(p[0], p[1]); });
    x.lineTo(W, 452); x.closePath();
    var gr = x.createLinearGradient(0, 60, 0, 452);
    gr.addColorStop(0, 'rgba(42,34,92,0.95)'); gr.addColorStop(1, 'rgba(12,14,32,0.98)');
    x.fillStyle = gr; x.fill();
    // strata lines inside the rock
    x.save(); x.clip();
    x.strokeStyle = 'rgba(139,92,246,0.16)'; x.lineWidth = 1;
    for (var k = 0; k < 9; k++) { x.beginPath(); var y0 = 120 + k * 34; for (var xx = 0; xx <= W; xx += 20) { var yy = y0 + Math.sin(xx * 0.02 + k) * 8 + (r() - 0.5) * 4; if (xx) x.lineTo(xx, yy); else x.moveTo(xx, yy); } x.stroke(); }
    // snow caps on the high points
    x.fillStyle = 'rgba(220,235,255,0.3)';
    prof.forEach(function (p, j) { if (j % 7 === 3 && p[1] < 260) { x.beginPath(); x.moveTo(p[0] - 9, p[1] + 3); x.lineTo(p[0], p[1] + 1); x.lineTo(p[0] + 9, p[1] + 3); x.lineTo(p[0] + 4, p[1] + 9); x.lineTo(p[0] - 3, p[1] + 6); x.closePath(); x.fill(); } });
    x.restore();
    // hand-drawn outline: two loose strokes
    for (var pass = 0; pass < 2; pass++) {
      x.beginPath();
      prof.forEach(function (p, j) { var yy = p[1] + (r() - 0.5) * (pass ? 2.6 : 1.2); if (j) x.lineTo(p[0], yy); else x.moveTo(p[0], yy); });
      x.strokeStyle = pass ? 'rgba(53,217,242,0.35)' : 'rgba(139,92,246,0.9)'; x.lineWidth = pass ? 1 : 2.2; x.stroke();
    }
    S.ridge = c; return c;
  }

  function suitGlyph(ctx, n, x, y, s, col) {
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * 0.16);
    if (n === 0) { // sun
      ctx.beginPath(); ctx.arc(x, y, s * 0.42, 0, TAU); ctx.fill();
      for (var k = 0; k < 8; k++) { var a = k * TAU / 8; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6); ctx.lineTo(x + Math.cos(a) * s * 0.9, y + Math.sin(a) * s * 0.9); ctx.stroke(); }
    } else if (n === 1) { // moon
      ctx.beginPath(); ctx.arc(x, y, s * 0.8, 0.6, TAU - 0.6, false); ctx.arc(x + s * 0.42, y - s * 0.1, s * 0.62, TAU - 0.9, 0.9, true); ctx.closePath(); ctx.fill();
    } else if (n === 2) { // pine
      ctx.beginPath(); ctx.moveTo(x, y - s * 0.9); ctx.lineTo(x + s * 0.55, y - s * 0.1); ctx.lineTo(x + s * 0.3, y - s * 0.1); ctx.lineTo(x + s * 0.75, y + s * 0.55); ctx.lineTo(x - s * 0.75, y + s * 0.55); ctx.lineTo(x - s * 0.3, y - s * 0.1); ctx.lineTo(x - s * 0.55, y - s * 0.1); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - s * 0.12, y + s * 0.55, s * 0.24, s * 0.35);
    } else { // gem
      ctx.beginPath(); ctx.moveTo(x, y - s * 0.85); ctx.lineTo(x + s * 0.7, y - s * 0.15); ctx.lineTo(x, y + s * 0.85); ctx.lineTo(x - s * 0.7, y - s * 0.15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(x - s * 0.7, y - s * 0.15); ctx.lineTo(x + s * 0.7, y - s * 0.15); ctx.stroke();
    }
  }
  function starShape(ctx, x, y, r1, r2, n) {
    ctx.beginPath();
    for (var k = 0; k < n * 2; k++) { var a = -Math.PI / 2 + k * Math.PI / n, rr = k % 2 ? r2 : r1; if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }
  function keyIcon(ctx, x, y, s, col) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = s * 0.22;
    ctx.beginPath(); ctx.arc(x - s * 0.45, y, s * 0.35, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - s * 0.1, y); ctx.lineTo(x + s * 0.75, y); ctx.lineTo(x + s * 0.75, y + s * 0.35); ctx.moveTo(x + s * 0.45, y); ctx.lineTo(x + s * 0.45, y + s * 0.3); ctx.stroke();
  }
  function lockIcon(ctx, x, y, s, col) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = s * 0.2;
    ctx.beginPath(); ctx.arc(x, y - s * 0.2, s * 0.38, Math.PI, 0); ctx.stroke();
    TA.rrect(ctx, x - s * 0.55, y - s * 0.2, s * 1.1, s * 0.85, s * 0.15); ctx.fill();
    ctx.fillStyle = '#0b0e1c'; ctx.beginPath(); ctx.arc(x, y + s * 0.15, s * 0.13, 0, TAU); ctx.fill();
  }
  function crown(ctx, x, y, s, col) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x - s, y + s * 0.5); ctx.lineTo(x - s, y - s * 0.4); ctx.lineTo(x - s * 0.5, y + s * 0.05); ctx.lineTo(x, y - s * 0.6); ctx.lineTo(x + s * 0.5, y + s * 0.05); ctx.lineTo(x + s, y - s * 0.4); ctx.lineTo(x + s, y + s * 0.5); ctx.closePath(); ctx.fill();
  }
  function flake(ctx, x, y, s, col) {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * 0.16);
    for (var k = 0; k < 3; k++) { var a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); ctx.stroke(); }
  }

  /* one card face; w/h let the pile draw a bigger card */
  function cardFace(ctx, c, x, y, w, h, opt) {
    opt = opt || {};
    var k = w / CW, col = c.wild ? COL.violet : SUITS[c.suit].c;
    ctx.save();
    var ga = ctx.globalAlpha;
    if (opt.glow) { ctx.shadowColor = col; ctx.shadowBlur = 14 * k; }
    var gr = ctx.createLinearGradient(x, y, x, y + h);
    if (c.wild) { gr.addColorStop(0, '#3a2380'); gr.addColorStop(1, '#1b1240'); }
    else if (c.summit) { gr.addColorStop(0, '#3d3016'); gr.addColorStop(1, '#1a1530'); }
    else { gr.addColorStop(0, '#1d2446'); gr.addColorStop(1, '#121730'); }
    ctx.fillStyle = gr; TA.rrect(ctx, x, y, w, h, 6 * k); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = opt.ring || (c.summit ? COL.gold : col); ctx.globalAlpha = ga * (opt.ring ? 1 : 0.75); ctx.lineWidth = (opt.ring ? 2.6 : 1.4) * Math.max(1, k * 0.8);
    TA.rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6 * k); ctx.stroke(); ctx.globalAlpha = ga;
    if (c.wild) {
      ctx.fillStyle = COL.violet; ctx.globalAlpha = ga * 0.35; starShape(ctx, x + w / 2, y + h * 0.62, 16 * k, 7 * k, 5); ctx.fill(); ctx.globalAlpha = ga;
      ctx.fillStyle = '#ffffff'; starShape(ctx, x + w / 2, y + h * 0.62, 11 * k, 5 * k, 5); ctx.fill();
      TA.text(ctx, 'WILD', x + w / 2, y + 13 * k, Math.round(11 * k), '#ffffff', 'center', '900');
    } else {
      TA.text(ctx, RANKS[c.r], x + 5 * k, y + 13 * k, Math.round((c.r === 10 ? 15 : 17) * k), '#ffffff', 'left', '900');
      if (!opt.noSuit) suitGlyph(ctx, c.suit, x + w - 11 * k, y + 13 * k, 6.5 * k, col);
      if (c.summit) crown(ctx, x + w / 2, y + h * 0.62, 13 * k, COL.gold);
      else { ctx.globalAlpha = ga * 0.9; suitGlyph(ctx, c.suit, x + w / 2, y + h * 0.63, 13 * k, col); ctx.globalAlpha = ga; }
    }
    ctx.restore();
  }

  function drawBoard(g, ctx) {
    var b = S.b, t = S.t;
    ctx.drawImage(ridgeCanvas(), 0, 0);
    var any = false;
    for (var i = 0; i < b.n; i++) {
      var c = b.cards[i];
      if (S.gone[i]) continue;
      var dk = C(c.dealT, 0, 1);
      if (dk <= 0) continue;
      var e = TA.ease(dk), x = TA.lerp(STOCK.x + 13, c.x, e), y = TA.lerp(STOCK.y + 18, c.y, e);
      if (S.wiggle[i]) x += Math.sin(S.wiggle[i] * 60) * 4 * (S.wiggle[i] / 0.3);
      var open = isOpen(b, S.gone, i), play = S.phase === 'play' || S.phase === 'deal' ? playable(i) : false;
      if (play) any = true;
      var sel = S.kb && S.cur === i;
      if (play) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, x + CW / 2, y + CH / 2, 46, c.wild ? COL.violet : COL.cyan, 0.22 + 0.1 * Math.sin(t * 5 + i)); ctx.restore(); }
      var locked = c.lockBy >= 0 && !S.gone[c.lockBy], frozen = c.thaw && S.plays < c.thaw;
      cardFace(ctx, c, x, y, CW, CH, { glow: play, noSuit: c.keyFor >= 0 || locked || frozen, ring: sel ? '#ffffff' : play ? (c.wild ? '#c4b0ff' : COL.cyan) : null });
      if (!open) { ctx.fillStyle = 'rgba(6,8,20,0.5)'; TA.rrect(ctx, x, y, CW, CH, 6); ctx.fill(); }
      else if (!play && S.phase === 'play') { ctx.fillStyle = 'rgba(6,8,20,0.22)'; TA.rrect(ctx, x, y, CW, CH, 6); ctx.fill(); }
      // lock, key and frost marks sit in the top strip, which stays visible under the cards below
      if (c.keyFor >= 0) { ctx.fillStyle = 'rgba(8,10,20,0.8)'; TA.rrect(ctx, x + CW - 25, y + 3, 22, 18, 5); ctx.fill(); keyIcon(ctx, x + CW - 14, y + 11, 7, LOCK_COL[c.lockCol]); }
      if (locked) {
        var lcol = LOCK_COL[c.lockCol];
        ctx.save(); ctx.strokeStyle = lcol; ctx.globalAlpha = 0.65; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 3, y + 22); ctx.lineTo(x + CW - 3, y + CH - 6); ctx.moveTo(x + CW - 3, y + 22); ctx.lineTo(x + 3, y + CH - 6); ctx.stroke(); ctx.restore();
        ctx.fillStyle = 'rgba(8,10,20,0.85)'; TA.rrect(ctx, x + CW - 25, y + 2, 22, 20, 5); ctx.fill();
        lockIcon(ctx, x + CW - 14, y + 12, 11, lcol);
        if (open) { ctx.fillStyle = 'rgba(8,10,20,0.7)'; ctx.beginPath(); ctx.arc(x + CW / 2, y + 47, 13, 0, TAU); ctx.fill(); lockIcon(ctx, x + CW / 2, y + 48, 15, lcol); }
      }
      if (frozen) {
        ctx.save();
        var ig = ctx.createLinearGradient(x, y, x + CW, y + CH);
        ig.addColorStop(0, 'rgba(159,232,255,0.55)'); ig.addColorStop(1, 'rgba(77,141,255,0.35)');
        ctx.fillStyle = ig; TA.rrect(ctx, x, y, CW, CH, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 8, y + 30); ctx.lineTo(x + 20, y + 44); ctx.lineTo(x + 14, y + 58); ctx.moveTo(x + 20, y + 44); ctx.lineTo(x + 36, y + 50); ctx.stroke();
        ctx.fillStyle = 'rgba(8,16,36,0.9)'; TA.rrect(ctx, x + CW - 30, y + 2, 28, 20, 6); ctx.fill();
        flake(ctx, x + CW - 22, y + 12, 5, COL.ice);
        TA.text(ctx, String(c.thaw - S.plays), x + CW - 10, y + 12.5, 13, '#ffffff', 'center', '900');
        ctx.restore();
      }
      if (c.peak && !c.summit && open) {
        // a small flag on each peak card still standing
        ctx.strokeStyle = '#dfe8ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + CW - 6, y - 2); ctx.lineTo(x + CW - 6, y - 16); ctx.stroke();
        ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.moveTo(x + CW - 6, y - 16); ctx.lineTo(x + CW + 6 + Math.sin(t * 6 + i) * 1.5, y - 12); ctx.lineTo(x + CW - 6, y - 8); ctx.closePath(); ctx.fill();
      } else if (c.peak && !c.summit) {
        ctx.strokeStyle = 'rgba(223,232,255,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + CW - 6, y - 1); ctx.lineTo(x + CW - 6, y - 12); ctx.stroke();
        ctx.fillStyle = 'rgba(53,217,242,0.6)'; ctx.beginPath(); ctx.moveTo(x + CW - 6, y - 12); ctx.lineTo(x + CW + 3, y - 9); ctx.lineTo(x + CW - 6, y - 6); ctx.closePath(); ctx.fill();
      }
      if (c.summit) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, x + CW / 2, y + 8, 40, COL.gold, 0.25 + 0.1 * Math.sin(t * 3)); ctx.restore(); }
    }
    S.anyPlay = any;
  }

  function cardBack(ctx, x, y, w, h) {
    var gr = ctx.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#2b2170'); gr.addColorStop(1, '#122046');
    ctx.fillStyle = gr; TA.rrect(ctx, x, y, w, h, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.9)'; ctx.lineWidth = 1.5; TA.rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 1; TA.rrect(ctx, x + 5, y + 5, w - 10, h - 10, 5); ctx.stroke();
    // mountain emblem
    ctx.fillStyle = 'rgba(53,217,242,0.5)'; ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.66); ctx.lineTo(x + w * 0.45, y + h * 0.36); ctx.lineTo(x + w * 0.58, y + h * 0.5); ctx.lineTo(x + w * 0.68, y + h * 0.42); ctx.lineTo(x + w * 0.82, y + h * 0.66); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(x + w * 0.45, y + h * 0.36); ctx.lineTo(x + w * 0.51, y + h * 0.43); ctx.lineTo(x + w * 0.39, y + h * 0.43); ctx.closePath(); ctx.fill();
  }

  function drawTable(g, ctx) {
    var t = S.t, n = stockLeft(), stuck = S.phase === 'play' && !n && !S.anyPlay;
    // stock
    var sx = STOCK.x + (S.wiggle.stock ? Math.sin(S.wiggle.stock * 60) * 4 : 0), sy = STOCK.y;
    if (n) {
      for (var k = Math.min(3, n) - 1; k >= 0; k--) cardBack(ctx, sx + k * 3, sy - k * 3, STOCK.w, STOCK.h);
      var nudge = S.phase === 'play' && !S.anyPlay;
      if (nudge) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, sx + STOCK.w / 2, sy + STOCK.h / 2, 70, COL.violet, 0.3 + 0.2 * Math.sin(t * 6)); ctx.restore(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; TA.rrect(ctx, sx - 2, sy - 2, STOCK.w + 4, STOCK.h + 4, 9); ctx.stroke(); }
      // a peek at the next stock card, and how many are left
      ctx.fillStyle = 'rgba(8,10,20,0.88)'; TA.rrect(ctx, sx + 6, sy + 6, STOCK.w - 12, 20, 10); ctx.fill();
      TA.text(ctx, 'next ' + RANKS[S.stock[0]], sx + STOCK.w / 2, sy + 16.5, 12, COL.cyan, 'center', '800');
      ctx.fillStyle = 'rgba(8,10,20,0.88)'; TA.rrect(ctx, sx + 8, sy + STOCK.h - 28, STOCK.w - 16, 22, 11); ctx.fill();
      TA.text(ctx, n + ' left', sx + STOCK.w / 2, sy + STOCK.h - 16.5, 13, n <= 2 ? COL.red : '#ffffff', 'center', '900');
    } else {
      ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(143,154,198,0.45)'; ctx.lineWidth = 1.5; TA.rrect(ctx, sx, sy, STOCK.w, STOCK.h, 7); ctx.stroke(); ctx.setLineDash([]);
      TA.text(ctx, 'STOCK', sx + STOCK.w / 2, sy + STOCK.h / 2 - 9, 11, COL.dim, 'center', '800');
      TA.text(ctx, 'EMPTY', sx + STOCK.w / 2, sy + STOCK.h / 2 + 9, 12, COL.dim, 'center', '900');
    }
    // pile
    var p = S.pile;
    if (p.length > 1) { var q = p[p.length - 2]; cardFace(ctx, q, PILE.x, PILE.y, PILE.w, PILE.h, {}); }
    var tp = p[p.length - 1], e = TA.ease(tp.t), fromStock = tp.fx === STOCK.x;
    var fw = TA.lerp(fromStock ? PILE.w : CW, PILE.w, e), fh = TA.lerp(fromStock ? PILE.h : CH, PILE.h, e);
    var px = TA.lerp(tp.fx, PILE.x, e), py = TA.lerp(tp.fy, PILE.y, e);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, PILE.x + PILE.w / 2, PILE.y + PILE.h / 2, 80, S.streak >= 8 ? COL.pink : S.streak >= 4 ? COL.gold : COL.cyan, 0.16 + Math.min(0.25, S.streak * 0.02)); ctx.restore();
    cardFace(ctx, tp, px, py, fw, fh, { glow: true });
    // shop, or the cards-left box before the shop opens
    if (S.b.P.shop) {
      var ok = canBuy(g), full = S.buys >= BUY_MAX, hot = ok && !n && !S.anyPlay;
      ctx.save();
      if (hot) { ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, SHOP.x + SHOP.w / 2, SHOP.y + SHOP.h / 2, 70, COL.gold, 0.3 + 0.2 * Math.sin(t * 6)); ctx.globalCompositeOperation = 'source-over'; }
      ctx.fillStyle = ok ? 'rgba(255,209,102,0.14)' : 'rgba(255,255,255,0.04)'; TA.rrect(ctx, SHOP.x, SHOP.y, SHOP.w, SHOP.h, 8); ctx.fill();
      ctx.strokeStyle = ok ? COL.gold : 'rgba(143,154,198,0.35)'; ctx.lineWidth = hot ? 2.4 : 1.4; TA.rrect(ctx, SHOP.x + 0.5, SHOP.y + 0.5, SHOP.w - 1, SHOP.h - 1, 8); ctx.stroke();
      ctx.restore();
      TA.text(ctx, 'BUY +1', SHOP.x + SHOP.w / 2, SHOP.y + 15, 12, ok ? COL.gold : COL.dim, 'center', '900');
      ctx.globalAlpha = ok ? 1 : 0.45; cardBack(ctx, SHOP.x + 23, SHOP.y + 27, 30, 40); ctx.globalAlpha = 1;
      TA.text(ctx, full ? 'sold out' : buyCost() + ' pts', SHOP.x + SHOP.w / 2, SHOP.y + 79, 13, ok ? '#ffffff' : COL.dim, 'center', '800');
      TA.text(ctx, (BUY_MAX - S.buys) + ' in shop', SHOP.x + SHOP.w / 2, SHOP.y + 94, 10, COL.dim, 'center', '700');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.04)'; TA.rrect(ctx, SHOP.x, SHOP.y, SHOP.w, SHOP.h, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(143,154,198,0.3)'; ctx.lineWidth = 1.2; TA.rrect(ctx, SHOP.x + 0.5, SHOP.y + 0.5, SHOP.w - 1, SHOP.h - 1, 8); ctx.stroke();
      TA.text(ctx, String(S.left), SHOP.x + SHOP.w / 2, SHOP.y + 38, 32, '#ffffff', 'center', '900');
      TA.text(ctx, 'cards to', SHOP.x + SHOP.w / 2, SHOP.y + 66, 12, COL.dim, 'center', '800');
      TA.text(ctx, 'clear', SHOP.x + SHOP.w / 2, SHOP.y + 81, 12, COL.dim, 'center', '800');
    }
    // streak meter, then the hint line (both sit above the kit's start pill)
    var my = 462;
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; TA.rrect(ctx, 34, my, W - 68, 12, 6); ctx.fill();
    var f = C(S.streak / 12, 0, 1);
    if (f > 0) { var sg = ctx.createLinearGradient(34, 0, W - 34, 0); sg.addColorStop(0, COL.cyan); sg.addColorStop(0.5, COL.gold); sg.addColorStop(1, COL.pink); ctx.fillStyle = sg; TA.rrect(ctx, 34, my, Math.max(12, (W - 68) * f), 12, 6); ctx.fill(); }
    TA.text(ctx, S.streak ? 'STREAK ' + S.streak + '  ·  next card +' + 10 * (S.streak + 1) : 'STREAK 0  ·  each card in a row is worth more', W / 2, my + 27, 13, S.streak >= 8 ? COL.pink : S.streak >= 4 ? COL.gold : '#c9d2f5', 'center', '800');
    var hint = '';
    if (S.phase === 'play') {
      if (stuck) hint = canBuy(g) ? 'Out of moves: buy a card, or' : 'Out of moves and stock';
      else if (!S.anyPlay) hint = 'No match on the ridge: tap the stock to draw';
      else hint = 'Play ' + needText() + (S.top === 0 ? ' (wild on your pile)' : '') + (n ? '  ·  or draw' : '');
    }
    if (stuck && canBuy(g)) {
      TA.text(ctx, hint, W / 2 - 64, my + 52, 13, COL.red, 'center', '700');
      var B = END_BTN;
      ctx.fillStyle = 'rgba(255,107,138,0.18)'; TA.rrect(ctx, B.x, B.y, B.w, B.h, B.h / 2); ctx.fill();
      ctx.strokeStyle = COL.red; ctx.lineWidth = 1.4; ctx.stroke();
      TA.text(ctx, 'End this board', B.x + B.w / 2, B.y + B.h / 2 + 0.5, 13, COL.red, 'center', '800');
    } else TA.text(ctx, hint, W / 2, my + 52, 13, stuck ? COL.red : COL.dim, 'center', '700');
  }

  function drawHud(g, ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, 52);
    gr.addColorStop(0, 'rgba(8,10,20,0.96)'); gr.addColorStop(1, 'rgba(8,10,20,0.7)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 52);
    ctx.fillStyle = 'rgba(139,92,246,0.35)'; ctx.fillRect(0, 51, W, 1);
    // tries: little summit flags
    for (var i = 0; i < TRIES; i++) {
      var on = i < S.tries, x = 16 + i * 22;
      ctx.strokeStyle = on ? '#dfe8ff' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, 14); ctx.stroke();
      ctx.fillStyle = on ? COL.pink : 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x + 13, 19); ctx.lineTo(x, 25); ctx.closePath(); ctx.fill();
    }
    if (!coachShown()) TA.text(ctx, 'TRIES', 16, 44, 9, COL.dim, 'left', '800');
    var L = S.L;
    // the kit's first-runs tip covers the top of the game for a few seconds: keep these labels out from under it
    if (coachShown()) return;
    TA.text(ctx, L > FINAL ? 'ENCORE ' + (L - FINAL) : 'STAGE ' + L + ' / ' + FINAL, W / 2, 17, 14, '#ffffff', 'center', '900');
    TA.text(ctx, S.b.name + '  ·  clear the ridge', W / 2, 36, 12, L > FINAL ? COL.green : COL.cyan, 'center', '700');
    TA.text(ctx, String(g.score), W - 14, 18, 16, COL.gold, 'right', '900');
    TA.text(ctx, S.left + ' left', W - 14, 37, 11, COL.dim, 'right', '800');
  }

  var coachChk = 0, coachOn = false;
  function coachShown() {
    var now = performance.now();
    if (now - coachChk > 250 || now < coachChk) { coachChk = now; var el = document.querySelector('.ta-coach'); coachOn = !!(el && !el.classList.contains('is-out')); }
    return coachOn;
  }
  function wrap(ctx, str, maxW, size) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) { var t = line ? line + ' ' + words[i] : words[i]; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = words[i]; } else line = t; }
    lines.push(line); return lines;
  }
  function outlined(ctx, s, x, y, size, col) {
    ctx.font = '900 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(4,5,14,0.85)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }

  /* callouts sit in the gap between the ridge and the table, clear of the kit's top and bottom boxes */
  function drawTip(g, ctx) {
    if (!S.tip || S.tipT <= 0 || S.banner > 0 || (S.phase !== 'play' && S.phase !== 'deal')) return;
    var a = C(S.tipT / 0.5, 0, 1) * C((6 - S.tipT) * 4, 0, 1);
    var lines = wrap(ctx, S.tip.s, 270, 13), h = 30 + lines.length * 16, y = 372, x = 16, w = W - 32;
    if (y + h > 446) y = 446 - h;
    // point at a real example of the new thing
    var target = null, k = S.tip.k;
    S.b.cards.forEach(function (c) { if (S.gone[c.i]) return; if ((k === 'wild' && c.wild) || (k === 'lock' && c.lockBy >= 0) || (k === 'frozen' && c.thaw) || (k === 'summit' && c.summit)) target = target || c; });
    var tx = null, ty = null;
    if (target) { tx = target.x + CW / 2; ty = target.y + 12; } else if (k === 'shop') { tx = SHOP.x + SHOP.w / 2; ty = SHOP.y; } else if (k === 'basic') { tx = PILE.x + PILE.w / 2; ty = PILE.y; }
    ctx.save(); ctx.globalAlpha = a;
    if (tx != null) {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); ctx.lineDashOffset = -S.t * 20;
      ctx.beginPath(); ctx.moveTo(C(tx, x + 30, x + w - 30), ty < y ? y : y + h); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
      if (target) { ctx.beginPath(); ctx.arc(tx, target.y + CH / 2, 40 + Math.sin(S.t * 6) * 2, 0, TAU); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(12,14,36,0.95)'; TA.rrect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    var ix = x + 30, iy = y + h / 2;
    if (k === 'wild') { ctx.fillStyle = COL.violet; starShape(ctx, ix, iy, 13, 6, 5); ctx.fill(); }
    else if (k === 'lock') lockIcon(ctx, ix, iy, 18, COL.gold);
    else if (k === 'shop') { cardBack(ctx, ix - 11, iy - 15, 22, 30); }
    else if (k === 'frozen') flake(ctx, ix, iy, 12, COL.ice);
    else if (k === 'summit') crown(ctx, ix, iy, 13, COL.gold);
    else { cardFace(ctx, { r: 7, suit: 0 }, ix - 12, iy - 17, 24, 34, {}); }
    TA.text(ctx, S.tip.t, x + 56, y + 16, 12, COL.gold, 'left', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], x + 56, y + 33 + i * 16, 13, '#e8ecff', 'left', '700');
    ctx.restore();
  }

  function panel(ctx, y, h, edge) {
    ctx.fillStyle = 'rgba(4,5,14,0.55)'; ctx.fillRect(0, 52, W, H - 52);
    ctx.fillStyle = 'rgba(16,19,44,0.97)'; TA.rrect(ctx, 24, y, W - 48, h, 18); ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
  }
  function drawResult(g, ctx) {
    var R = S.res, k = TA.ease(S.phaseT / 0.35), y0 = 180 + (1 - k) * 30;
    ctx.save(); ctx.globalAlpha = k;
    if (R.win) {
      panel(ctx, y0, 290, 'rgba(53,217,242,0.6)');
      outlined(ctx, 'Ridge cleared!', W / 2, y0 + 40, 30, COL.cyan);
      TA.text(ctx, stageName(S.L), W / 2, y0 + 72, 14, COL.dim, 'center', '700');
      var y = y0 + 108;
      TA.text(ctx, 'Clear bonus', 60, y, 15, '#e8ecff', 'left', '700'); TA.text(ctx, '+' + R.clearB, W - 60, y, 15, '#ffffff', 'right', '900');
      y += 28; TA.text(ctx, 'Stock left ' + R.left + ' cards', 60, y, 15, '#e8ecff', 'left', '700'); TA.text(ctx, '+' + R.stockB, W - 60, y, 15, COL.gold, 'right', '900');
      y += 28; TA.text(ctx, 'Best streak', 60, y, 15, '#e8ecff', 'left', '700'); TA.text(ctx, String(R.best), W - 60, y, 15, COL.pink, 'right', '900');
      y += 30;
      TA.text(ctx, R.tryBack ? 'Saved 4+ stock cards: a try back!' : R.left >= 4 ? 'Saved 4+ stock cards (tries full)' : 'Save 4 stock cards to win a try back', W / 2, y, 13, R.tryBack ? COL.green : COL.dim, 'center', '800');
      if (S.phaseT > 0.6) { ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(S.phaseT * 5)); TA.text(ctx, S.L + 1 === FINAL ? 'Tap for the final stage: the Summit' : 'Tap to climb on', W / 2, y0 + 262, 15, COL.cyan, 'center', '900'); }
    } else {
      panel(ctx, y0, 250, 'rgba(255,107,138,0.6)');
      outlined(ctx, R.over ? 'Out of tries' : 'Out of stock', W / 2, y0 + 40, 30, COL.red);
      TA.text(ctx, R.left + (R.left === 1 ? ' card' : ' cards') + ' still on the ridge', W / 2, y0 + 78, 15, '#e8ecff', 'center', '700');
      TA.text(ctx, 'Tip: the "next" card on the stock shows what a draw gives.', W / 2, y0 + 112, 12, COL.gold, 'center', '700');
      TA.text(ctx, 'Sometimes a short streak now beats waiting.', W / 2, y0 + 130, 12, COL.gold, 'center', '700');
      TA.text(ctx, S.tries + (S.tries === 1 ? ' try' : ' tries') + ' left', W / 2, y0 + 166, 14, COL.dim, 'center', '800');
      if (!R.over && S.phaseT > 0.6) { ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(S.phaseT * 5)); TA.text(ctx, 'Tap for a new deal of this stage', W / 2, y0 + 216, 15, '#ffb0c4', 'center', '900'); }
    }
    ctx.restore();
  }
  function drawEnding(g, ctx) {
    var k = TA.ease(S.phaseT / 0.6), y0 = 150 + (1 - k) * 40;
    ctx.save(); ctx.globalAlpha = k;
    panel(ctx, y0, 360, 'rgba(255,209,102,0.75)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; TA.glow(ctx, W / 2, y0 + 60, 160, COL.gold, 0.3 + 0.1 * Math.sin(S.phaseT * 3)); ctx.restore();
    crown(ctx, W / 2, y0 + 40, 20, COL.gold);
    outlined(ctx, 'SUMMIT!', W / 2, y0 + 86, Math.round(42 * (1 + Math.max(0, 0.4 - S.phaseT))), '#ffe27a');
    TA.text(ctx, 'You cleared all ' + FINAL + ' ridges.', W / 2, y0 + 122, 15, '#e8ecff', 'center', '700');
    TA.text(ctx, 'Summit bonus +' + S.endBonus, W / 2, y0 + 156, 18, '#ffffff', 'center', '900');
    TA.text(ctx, '3,000 + 1,000 per try left', W / 2, y0 + 178, 12, COL.dim, 'center', '700');
    TA.text(ctx, 'Best streak ' + S.bestStreak + '  ·  Peaks ' + S.peaks + '  ·  Score ' + g.score, W / 2, y0 + 208, 13, '#c9d2f5', 'center', '700');
    TA.text(ctx, 'Encore boards keep going and get harder.', W / 2, y0 + 238, 13, COL.green, 'center', '700');
    if (S.phaseT > 1.0) {
      var bw = 146, bh = 48, by = y0 + 284, b1 = 40, b2 = W - 40 - bw;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, b1, by, bw, bh, 24); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, 'Finish run', b1 + bw / 2, by + bh / 2 + 1, 16, '#ffffff', 'center', '800');
      var gr = ctx.createLinearGradient(b2, 0, b2 + bw, 0); gr.addColorStop(0, COL.green); gr.addColorStop(1, COL.cyan);
      ctx.fillStyle = gr; TA.rrect(ctx, b2, by, bw, bh, 24); ctx.fill();
      TA.text(ctx, 'Encore ▶', b2 + bw / 2, by + bh / 2 + 1, 16, '#06102a', 'center', '900');
    }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (NODRAW) return;
    drawSky(ctx, S ? S.t : 0);
    if (!S) return;
    drawBoard(g, ctx);
    drawTable(g, ctx);
  }
  function drawTop(g, ctx) {
    if (NODRAW || !S) return;
    if (g.state() === 'ready') return;
    drawHud(g, ctx);
    // floating text
    S.floaters.forEach(function (f) { ctx.globalAlpha = C(f.t / 0.3, 0, 1); outlined(ctx, f.s, f.x, f.y, 14, f.c); });
    ctx.globalAlpha = 1;
    if (g.state() === 'over') { if (S.phase === 'fail') drawResult(g, ctx); return; }
    if (g.state() !== 'play' && g.state() !== 'paused') return;
    if (S.banner > 0 && (S.phase === 'deal' || S.phase === 'play')) {
      var a = C(S.banner / 0.4, 0, 1), sc = 1 + Math.max(0, S.banner - 1.8) * 0.8, by = 410;
      ctx.save(); ctx.globalAlpha = a * 0.92;
      outlined(ctx, S.L > FINAL ? 'ENCORE ' + (S.L - FINAL) : 'STAGE ' + S.L, W / 2, by - 22, Math.round(30 * sc), '#ffffff');
      outlined(ctx, S.b.name, W / 2, by + 10, 18, S.b.P.summit ? COL.gold : COL.cyan);
      ctx.restore();
    }
    if (S.callout && S.phase === 'play') { var ca = C(S.callout.t / 0.3, 0, 1), cs = 1 + Math.max(0, S.callout.t - 1.0) * 1.2; ctx.globalAlpha = ca; outlined(ctx, S.callout.s, W / 2, 404, Math.round(26 * cs), S.callout.c); ctx.globalAlpha = 1; }
    drawTip(g, ctx);
    if (S.phase === 'clear' || S.phase === 'fail') drawResult(g, ctx);
    if (S.phase === 'ending') drawEnding(g, ctx);
  }
  function idle(g, dt) { if (S) { S.t += dt; S.phaseT += dt; updateSnow(dt); } }

  /* ---------- wiring ---------- */
  if (DEBUG) {
    window.__peakcards = function () { return S; };
    window.__peakcardsCore = {
      genBoard: genBoard, solve: solve, canPlay: canPlay, isOpen: isOpen, params: params, LAYOUTS: LAYOUTS, FINAL: FINAL,
      view: { CW: CW, CH: CH, PILE: PILE, STOCK: STOCK, SHOP: SHOP, W: W, H: H },
      playable: function (i) { return playable(i); }, buyCost: buyCost, canBuy: function () { return canBuy(TA.current); },
      jump: function (L) { S.L = L; S.attempt = 0; startBoard(TA.current); }
    };
  }
  g0 = TA.run({
    slug: 'peak-cards', width: W, height: H, maxScale: 1.25,
    coachAt: 0.42,
    waitForInput: true,
    coach: 'Tap a glowing card one higher or lower than your pile. Stuck? Tap the stock.',
    modes: [
      { id: 'endless', label: 'Endless', hint: '10 ridges up to the Summit, then Encore boards that keep getting harder. Three tries.' },
      { id: 'daily', label: "Today's run", hint: 'Same deals for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 41,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p) { tapAt(g, p); },
    key: keyDown
  });
})();
