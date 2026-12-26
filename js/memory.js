/* Memory Match — flip cards, find pairs. Rebuilt on js/kit.js.
   Six boards that grow (3x4, 4x4, 4x4, 4x5, 4x5, 5x6), each with a goal and
   one new card kind introduced with a callout: Glimpse cards (open their
   neighbours for a moment), a Bomb pair (shown at the start, avoid it),
   Shifters (slide to a neighbour when you miss with them) and a Gold pair.
   Board 6, the Vault, is the ending; Encore boards with a fuse follow.
   Score: pairs in a row build a combo. A "slip" (missing a pair whose other
   card you had already seen) costs a heart; trying new cards is free.
   Peeks (earned every 3 pairs in a row) open the whole board for a moment,
   but spending one ends the combo; held Peeks pay at every board clear.
   Best keys: Endless points in tinyarcade_memory_score_best; the classic
   key tinyarcade_memory_best keeps meaning what it always did, the fewest
   moves to clear a 16-card board (board 2 here, without a Peek), which the
   home page, Your Arcade and the achievements read as moves. */
(function () {
  'use strict';
  var TA = window.TA;
  if (!TA || !TA.run) return;

  var W = 400, H = 640;
  var BG0 = '#080A12', BG1 = '#111522';
  var VI = '#8B5CF6', BL = '#4D8DFF', CY = '#35D9F2', PK = '#F472B6', GR = '#A3E635', GO = '#FFD166';
  var CORAL = '#FF6B6B', INK = '#E8ECFF', MUTED = '#9AA3C7';
  var MOVES_KEY = 'tinyarcade_memory_best';        /* classic: fewest moves, 16 cards */
  var POINTS_KEY = 'tinyarcade_memory_score_best'; /* Endless points */
  var SALT = 61;

  /* card faces: drawn shapes, each its own colour */
  var SYMS = [
    { s: 'ring', c: CY }, { s: 'tri', c: PK }, { s: 'square', c: GR }, { s: 'diamond', c: BL },
    { s: 'star', c: '#A78BFA' }, { s: 'hex', c: '#2DD4BF' }, { s: 'plus', c: '#FB923C' }, { s: 'moon', c: '#C4B5FD' },
    { s: 'heart', c: '#FF5C8A' }, { s: 'bolt', c: '#FDE047' }, { s: 'wave', c: '#38BDF8' }, { s: 'drop', c: '#F0ABFC' },
    { s: 'flower', c: '#FCA5A5' }, { s: 'cross', c: INK }
  ];
  var GOLD = { s: 'crown', c: GO }, BOMB = { s: 'bomb', c: CORAL };

  var BOARDS = [
    { name: 'Warm up', cols: 3, rows: 4, kinds: {}, accent: CY, goal: 'Find the 6 pairs' },
    { name: 'Classic 16', cols: 4, rows: 4, kinds: {}, accent: BL, goal: 'Find the 8 pairs' },
    { name: 'Glimpse', cols: 4, rows: 4, kinds: { glimpse: 1 }, accent: VI, goal: 'Find the 8 pairs', intro: 'glimpse' },
    { name: 'Bombs', cols: 4, rows: 5, kinds: { bomb: 1, glimpse: 1 }, accent: PK, goal: 'Find 9 pairs, dodge the bombs', intro: 'bomb' },
    { name: 'Shifters', cols: 4, rows: 5, kinds: { bomb: 1, shift: 1 }, accent: GR, goal: 'Find 9 pairs, watch the shifter', intro: 'shift' },
    { name: 'The Vault', cols: 5, rows: 6, kinds: { bomb: 1, shift: 1, glimpse: 1, gold: 1 }, accent: GO, goal: 'Find 14 pairs to open it', intro: 'gold', final: true }
  ];
  var ENC_ACCENTS = [CY, PK, GR, BL, VI, GO];
  function encoreDef(e) {
    return {
      name: 'Encore ' + e, cols: 5, rows: 6, accent: ENC_ACCENTS[(e - 1) % ENC_ACCENTS.length],
      kinds: { bomb: Math.min(3, 1 + Math.ceil(e / 2)), shift: Math.min(3, 1 + Math.floor(e / 2)), glimpse: 1, gold: 1 },
      fuse: Math.max(14, 40 - 3 * (e - 1)), encore: e, goal: 'Clear it before the fuse burns'
    };
  }
  var CALLOUTS = {
    glimpse: { title: 'New: Glimpse card', lines: ['Flip it and the cards beside it', 'open for a moment. Look fast!'], sym: 0, kind: 'glimpse' },
    bomb: { title: 'New: Bomb pair', lines: ['The bombs show at the start.', 'Remember them: one costs a heart.', 'You never need to match them.'], kind: 'bomb' },
    shift: { title: 'New: Shifter card', lines: ['Miss with it and it slides', 'to swap with a neighbour.', 'Watch where it goes.'], sym: 3, kind: 'shift' },
    gold: { title: 'Final board: the Vault', lines: ['A Gold pair is hidden here,', 'worth three times the points.', 'Every card kind is back.'], kind: 'gold' },
    fuse: { title: 'Encore boards', lines: ['A fuse burns on every board now.', 'When it runs out you lose a heart.', 'More bombs and shifters each time.'], kind: 'fuse' }
  };

  var S = null;
  var DEBUG = /[?&]debug\b/.test(location.search);

  /* ---------- storage: Endless points have their own key ---------- */
  function readPoints() { var v = TA.store.get(POINTS_KEY, 0); return typeof v === 'number' && isFinite(v) ? v : 0; }
  function readMoves() { var v = 0; try { v = parseFloat(localStorage.getItem(MOVES_KEY)) || 0; } catch (e) {} return v > 0 ? v : 0; }
  var pendingRestore = null;
  window.addEventListener('ta:gameover', function (e) {
    var d = e.detail || {};
    if (d.slug !== 'memory' || d.mode === 'daily' || !pendingRestore) return;
    /* the kit saves the first mode's best under the classic key: keep that
       key for the fewest-moves record and put points under their own key */
    if (d.isBest) TA.store.set(POINTS_KEY, d.score);
    try {
      if (pendingRestore.raw == null) localStorage.removeItem(MOVES_KEY);
      else localStorage.setItem(MOVES_KEY, pendingRestore.raw);
    } catch (er) {}
    pendingRestore = null;
  });

  /* ---------- run / boards ---------- */
  function newRun(g) {
    var keepNoDraw = S ? S.noDraw : false;
    S = {
      seed: Math.floor(g.rng() * 1e9), daily: g.mode === 'daily',
      board: 0, enc: 0, def: BOARDS[0], cards: [], cols: 3, rows: 4, geo: null,
      phase: 'intro', pt: 0, open: [], pend: null, pendT: 0,
      combo: 0, bestCombo: 0, hearts: 3, shield: false, peeks: 0, peekT: 0,
      moves: 0, slips: 0, bombHits: 0, usedPeek: false, pairsLeft: 0, pairs: 0, pairsFound: 0,
      fuse: 0, fuseMax: 0, tickAt: 0, callout: null, banner: null, cur: 0, kb: false,
      hintT: 0, firstSlipTaught: false, classicMoves: 0, movesBest: readMoves(), clearInfo: null,
      events: [], stars: makeStars(), bgT: 0, noDraw: keepNoDraw
    };
    if (!S.daily) g.best = readPoints();
    loadBoard(g, 0);
  }
  function makeStars() {
    var r = TA.rng(7), a = [];
    for (var i = 0; i < 70; i++) a.push({ x: r() * W, y: r() * H, z: 0.3 + r() * 0.9, p: r() * 6.28 });
    return a;
  }

  function layout(cols, rows) {
    var gap = cols >= 5 ? 7 : 9, top = 76, bot = 566, left = 10, right = 390;
    var cw = Math.min((right - left - (cols - 1) * gap) / cols, ((bot - top - (rows - 1) * gap) / rows) / 1.25);
    var ch = cw * 1.25;
    var gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap;
    return { cw: cw, ch: ch, gap: gap, gx: (W - gw) / 2, gy: top + (bot - top - gh) / 2 };
  }
  function cellXY(c, r) { var o = S.geo; return { x: o.gx + c * (o.cw + o.gap) + o.cw / 2, y: o.gy + r * (o.ch + o.gap) + o.ch / 2 }; }

  /* one board's deck from its own seed, so Today's run deals the same
     boards to everyone whatever they did on the boards before */
  function makeDeck(def, seed, salt) {
    var rng = TA.rng((seed + salt * 7919) >>> 0);
    var n = def.cols * def.rows, k = def.kinds;
    var bombs = k.bomb || 0, symPairs = n / 2 - bombs;
    var pool = SYMS.map(function (s, i) { return i; }), i, j, t;
    for (i = pool.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    var deck = [], pid = 0, kindsList = [];
    for (i = 0; i < (k.glimpse || 0); i++) kindsList.push('glimpse');
    for (i = 0; i < (k.shift || 0); i++) kindsList.push('shift');
    for (i = 0; i < symPairs; i++) {
      var kind = 'plain', sym;
      if (k.gold && i === symPairs - 1) { kind = 'gold'; sym = GOLD; }
      else { sym = SYMS[pool[i % pool.length]]; if (i < kindsList.length) kind = kindsList[i]; }
      deck.push({ sym: sym, kind: kind, pair: pid }, { sym: sym, kind: kind, pair: pid });
      pid++;
    }
    for (i = 0; i < bombs; i++) { deck.push({ sym: BOMB, kind: 'bomb', pair: pid }, { sym: BOMB, kind: 'bomb', pair: pid }); pid++; }
    for (i = deck.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    return { deck: deck, pairs: symPairs };
  }

  function loadBoard(g, idx, enc) {
    var def = enc ? encoreDef(enc) : BOARDS[idx];
    var salt = enc ? 1000 + enc : idx;
    S.board = idx; S.enc = enc || 0; S.def = def;
    S.cols = def.cols; S.rows = def.rows; S.geo = layout(def.cols, def.rows);
    S.brng = TA.rng((S.seed ^ (0x5bd1e995 + salt * 131)) >>> 0);
    var made = makeDeck(def, S.seed, salt), n = made.deck.length;
    S.cards = made.deck.map(function (d, q) {
      var c = q % def.cols, r = Math.floor(q / def.cols), p = cellXY(c, r);
      return { sym: d.sym, kind: d.kind, pair: d.pair, c: c, r: r, x: p.x, y: p.y, fx: p.x, fy: p.y, mv: 1,
        up: false, flip: 0, matched: false, gone: 0, shake: 0, peek: 0, seen: false, out: false,
        deal: 0.08 + q * (0.5 / n), hint: 0, pop: 0 };
    });
    S.pairs = made.pairs; S.pairsLeft = made.pairs;
    S.open = []; S.pend = null; S.moves = 0; S.slips = 0; S.bombHits = 0; S.usedPeek = false;
    S.shield = idx >= 1 || !!enc;
    S.fuseMax = def.fuse || 0; S.fuse = S.fuseMax; S.tickAt = 5;
    S.cur = 0; S.hintT = 0; S.clearInfo = null;
    S.events.push({ type: 'board', idx: idx, enc: S.enc });
    S.callout = def.intro && !enc ? CALLOUTS[def.intro] : (enc === 1 ? CALLOUTS.fuse : null);
    S.banner = { t: 0, a: (enc ? 'ENCORE ' + enc : 'BOARD ' + (idx + 1) + ' OF ' + BOARDS.length), b: def.name, c: def.goal };
    S.phase = 'intro'; S.pt = 0;
    if (g.state && g.state() === 'play') g.sfx('whoosh');
    paint(g);
    announce(S.banner.a + ': ' + def.name + '. ' + def.goal + '.');
  }

  function paint(g) {
    g.stat('lvl', S.enc ? 'E' + S.enc : (S.board + 1) + '/' + BOARDS.length);
    g.stat('moves', S.moves);
  }
  function announce(txt) { var el = document.getElementById('board'); if (el) el.textContent = txt; }

  /* ---------- actions ---------- */
  function neighbours(card) {
    var out = [];
    S.cards.forEach(function (o) { if (Math.abs(o.c - card.c) + Math.abs(o.r - card.r) === 1) out.push(o); });
    return out;
  }
  function partnerOf(card) { for (var i = 0; i < S.cards.length; i++) { var o = S.cards[i]; if (o !== card && o.pair === card.pair) return o; } return null; }

  function flipSound(card) {
    TA.tone({ f: 620 + card.c * 70 + card.r * 25, f2: 980 + card.c * 60, d: 0.05, type: 'triangle', v: 0.13 });
    TA.tone({ noise: true, f: 2600, f2: 900, d: 0.04, v: 0.06, hp: true });
  }

  function finishPending(g) {
    var p = S.pend; if (!p) return;
    S.pend = null;
    if (p.type === 'match') {
      p.a.matched = p.b.matched = true; p.a.pop = p.b.pop = 1;
      S.pairsLeft--; S.pairsFound++;
      S.open = [];
      if (S.pairsLeft <= 0) boardClear(g);
      return;
    }
    S.open = [];
    if (S.phase === 'dead') return;
    p.cards.forEach(function (c) { if (!c.out) c.up = false; });
    p.cards.forEach(function (c) { if (c.kind === 'shift' && !c.matched) shiftCard(g, c, p.cards); });
  }

  function shiftCard(g, card, exclude) {
    var cand = neighbours(card).filter(function (o) { return !o.matched && !o.up && !o.out && o.mv >= 1 && o.kind !== 'bomb' && exclude.indexOf(o) < 0; });
    if (!cand.length) return;
    var o = cand[Math.floor(S.brng() * cand.length)];
    var c = card.c, r = card.r;
    card.c = o.c; card.r = o.r; o.c = c; o.r = r;
    [card, o].forEach(function (k) { var p = cellXY(k.c, k.r); k.fx = k.x; k.fy = k.y; k.x = p.x; k.y = p.y; k.mv = 0; });
    S.events.push({ type: 'swap', a: S.cards.indexOf(card), b: S.cards.indexOf(o) });
    g.sfx('dash');
    g.fx.spray(card.fx, card.fy, GR, 8, Math.atan2(card.y - card.fy, card.x - card.fx), 0.6, 140, 0);
  }

  function loseHeart(g, why, x, y, noShield) {
    if (S.shield && !noShield) {
      S.shield = false;
      g.fx.text(x, y - 30, why + ' Shield saved you', CY, 17); g.fx.ring(x, y, CY, 50, 0.4); g.sfx('hit'); g.buzz(25);
      return;
    }
    S.hearts--;
    g.fx.shake(7, 0.3); g.fx.flash(CORAL, 0.16); g.sfx('hurt'); g.buzz(60);
    g.fx.text(x, y - 30, why + ' -1 heart', CORAL, 18);
    if (S.hearts <= 0) {
      S.hearts = 0; S.phase = 'dead'; S.pt = 0;
      S.cards.forEach(function (c) { if (!c.matched) c.up = true; });
      announce('Out of hearts.');
    }
  }

  function flip(g, i, pos) {
    if (S.phase !== 'play') return;
    if (S.pend) {
      finishPending(g);
      if (S.phase !== 'play') return;
      if (pos) i = cardAt(pos.x, pos.y); /* a shifter may have just moved */
    }
    var card = S.cards[i];
    if (!card || card.matched || card.up || card.out || card.mv < 1) { if (card && !card.matched && !card.up) g.sfx('tick'); return; }
    if (g.endCoach && S.pairsFound + S.moves > 0) g.endCoach();
    card.up = true; card.shake = 0;
    flipSound(card);
    S.cur = i;
    if (card.kind === 'bomb') {
      card.out = true; card.seen = true;
      S.bombHits++; S.combo = 0;
      if (S.open.length === 1) { S.moves++; S.pend = { type: 'miss', cards: [S.open[0]] }; S.pendT = 0.55; }
      g.sfx('boom'); g.fx.burst(card.x, card.y, CORAL, 30, 280, 4, 0.7); g.fx.burst(card.x, card.y, GO, 12, 180, 3, 0.5);
      g.fx.shake(11, 0.4); g.fx.hitstop(0.06);
      S.events.push({ type: 'bomb', i: i });
      loseHeart(g, 'Bomb!', card.x, card.y);
      announce('Bomb.');
      paint(g);
      return;
    }
    if (card.kind === 'glimpse') {
      neighbours(card).forEach(function (o) { if (!o.matched && !o.up) o.peek = Math.max(o.peek, 0.95); });
      g.fx.ring(card.x, card.y, VI, S.geo.cw * 1.3, 0.5);
      TA.tone({ f: 880, f2: 1320, d: 0.25, type: 'sine', v: 0.12 }); TA.tone({ f: 1320, d: 0.2, type: 'sine', v: 0.07, at: 0.08 });
    }
    S.open.push(card);
    if (S.open.length === 2) {
      var a = S.open[0], b = S.open[1];
      S.moves++;
      if (a.pair === b.pair) matchPair(g, a, b);
      else missPair(g, a, b);
      a.seen = b.seen = true;
    }
    paint(g);
  }

  function matchPair(g, a, b) {
    S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo);
    var mult = Math.min(S.combo, 6), encF = S.enc ? 1 + 0.1 * Math.min(10, S.enc) : 1, gold = a.kind === 'gold';
    var pts = Math.round(50 * mult * (gold ? 3 : 1) * encF);
    g.addScore(pts);
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    [a, b].forEach(function (c) { g.fx.burst(c.x, c.y, c.sym.c, gold ? 26 : 16, 230, 3.2, 0.6); g.fx.ring(c.x, c.y, c.sym.c, S.geo.cw * 0.8, 0.35); });
    g.fx.text(mx, my, '+' + pts, gold ? GO : INK, gold ? 26 : 21);
    if (S.combo >= 2) g.fx.text(mx, my + 26, 'x' + mult + ' combo', PK, 16);
    g.sfx('coin', Math.min(13, S.combo * 2)); if (S.combo >= 3) g.sfx('combo', S.combo);
    if (gold) { g.sfx('power'); g.fx.flash(GO, 0.18); g.fx.shake(4, 0.2); }
    if (S.combo % 3 === 0 && S.peeks < 3) {
      S.peeks++; g.fx.text(W / 2, 592, 'Peek earned!', CY, 18);
      TA.tone({ f: 660, f2: 1320, d: 0.2, type: 'triangle', v: 0.14, at: 0.12 });
    }
    S.pend = { type: 'match', a: a, b: b }; S.pendT = 0.26;
    S.events.push({ type: 'match' });
    announce('Pair found. ' + (S.pairsLeft - 1) + ' left.');
  }

  function missPair(g, a, b) {
    var pa = partnerOf(a);
    var knew = pa && pa.seen && !pa.matched;
    var free = S.board === 0 && !S.enc;
    S.combo = 0;
    a.shake = b.shake = 0.35;
    g.sfx('miss');
    if (knew) {
      S.slips++;
      pa.hint = 1.2;
      if (!S.firstSlipTaught) { S.firstSlipTaught = true; S.hintT = 3.4; }
      if (free) g.fx.text(b.x, b.y - 30, 'Slip!', GO, 19);
      else loseHeart(g, 'Slip!', b.x, b.y);
    }
    S.pend = { type: 'miss', cards: [a, b] }; S.pendT = 0.8;
    S.events.push({ type: 'miss', slip: !!knew && !free });
    announce('No match.');
  }

  function usePeek(g) {
    if (S.phase !== 'play' || S.peeks <= 0 || S.peekT > 0) return;
    if (S.pend) finishPending(g);
    if (S.phase !== 'play') return;
    S.peeks--; S.usedPeek = true; S.peekT = 1.3;
    var lost = S.combo; S.combo = 0;
    S.cards.forEach(function (c) { if (!c.matched && !c.up) c.peek = 1.3; });
    g.sfx('whoosh'); TA.tone({ f: 523, f2: 1046, d: 0.35, type: 'sine', v: 0.12 });
    g.fx.flash(CY, 0.12);
    if (lost >= 2) g.fx.text(W / 2, 560, 'Combo spent', MUTED, 15);
    S.events.push({ type: 'peek' });
  }

  function boardClear(g) {
    var bonus = S.enc ? 800 + 100 * Math.min(10, S.enc) : 250 + 100 * (S.board + 1);
    var clean = S.slips === 0 && S.bombHits === 0;
    var held = S.peeks * 75;
    g.addScore(bonus + (clean ? 300 : 0) + held);
    S.clearInfo = { bonus: bonus, clean: clean, held: held, heart: false, record: 0 };
    if (!S.enc && S.hearts < 5) { S.hearts++; S.clearInfo.heart = true; }
    if (!S.enc && S.board === 1 && !S.usedPeek) {
      S.classicMoves = S.moves;
      /* the shared leaderboard for this game ranks fewest moves here */
      if (!S.daily && window.TinyArcadeLeaderboard) {
        try {
          var lb = window.TinyArcadeLeaderboard;
          lb.submit('memory', S.moves).then(function () { if (lb.refresh) lb.refresh(); });
        } catch (e) {}
      }
      if (!(S.movesBest > 0) || S.moves < S.movesBest) {
        S.clearInfo.record = S.moves; S.movesBest = S.moves;
        try { localStorage.setItem(MOVES_KEY, String(S.moves)); } catch (e) {}
        if (window.TAGamePage && window.TAGamePage.paintBest) try { window.TAGamePage.paintBest(); } catch (e) {}
      }
    }
    S.phase = 'clear'; S.pt = 0;
    g.sfx('win'); g.fx.flash(S.def.accent, 0.14);
    for (var i = 0; i < 4; i++) g.fx.burst(60 + i * 93, 300 + (i % 2) * 60, [CY, PK, GO, GR][i], 22, 260, 3.4, 0.9);
    S.events.push({ type: 'clear' });
    announce('Board cleared.');
    paint(g);
  }

  function nextBoard(g) {
    if (S.enc) { loadBoard(g, S.board, S.enc + 1); return; }
    if (S.def.final) {
      S.phase = 'ending'; S.pt = 0; S.events.push({ type: 'ending' });
      g.sfx('power'); setTimeout(function () { TA.sfx('win'); }, 260);
      announce('The Vault is open.');
      return;
    }
    loadBoard(g, S.board + 1);
  }

  function vaultMsg() { return 'You opened the Vault with ' + S.hearts + ' heart' + (S.hearts === 1 ? '' : 's') + ' left.'; }
  function finishRun(g, title, message) {
    var stats = [['Board', S.enc ? 'Encore ' + S.enc : (S.board + 1) + ' of ' + BOARDS.length], ['Pairs', S.pairsFound], ['Best combo', 'x' + Math.min(6, S.bestCombo)]];
    if (S.movesBest > 0) stats.push(['Classic 16', S.movesBest + ' moves']);
    if (!S.daily) { var raw = null; try { raw = localStorage.getItem(MOVES_KEY); } catch (e) {} pendingRestore = { raw: raw }; }
    S.phase = 'done';
    var o = { title: title, stats: stats };
    if (message) o.message = message;
    g.over(o);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.pt += dt; S.bgT += dt;
    var i, c;
    for (i = 0; i < S.cards.length; i++) {
      c = S.cards[i];
      var want = (c.up || c.matched || c.peek > 0) ? 1 : 0;
      if (S.phase === 'preview' && c.kind === 'bomb') want = 1;
      c.flip += (want - c.flip) * Math.min(1, dt * 16);
      if (Math.abs(want - c.flip) < 0.01) c.flip = want;
      if (c.matched) c.gone = Math.min(1, c.gone + dt * 2.2);
      if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
      if (c.peek > 0) c.peek = Math.max(0, c.peek - dt);
      if (c.hint > 0) c.hint = Math.max(0, c.hint - dt);
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dt * 3);
      if (c.mv < 1) c.mv = Math.min(1, c.mv + dt / 0.38);
    }
    if (S.events.length > 120) S.events.splice(0, S.events.length - 120);
    if (S.peekT > 0) S.peekT = Math.max(0, S.peekT - dt);
    if (S.hintT > 0) S.hintT = Math.max(0, S.hintT - dt);
    if (S.pend) { S.pendT -= dt; if (S.pendT <= 0) finishPending(g); }

    if (S.phase === 'intro') {
      if (S.banner) S.banner.t += dt;
      if (S.pt > 1.25) {
        if (S.callout) { S.phase = 'callout'; S.pt = 0; g.sfx('select'); }
        else startPlay(g);
      }
    } else if (S.phase === 'preview') {
      if (S.pt > (S.enc ? 1.2 : 1.8)) { S.phase = 'play'; S.pt = 0; }
    } else if (S.phase === 'play') {
      if (S.fuseMax > 0 && !S.pend) {
        S.fuse -= dt;
        if (S.fuse <= S.tickAt && S.tickAt > 0) { g.sfx('tick'); S.tickAt -= 1; }
        if (S.fuse <= 0) {
          S.fuse = S.fuseMax * 0.6; S.tickAt = 5;
          S.events.push({ type: 'fuse' });
          loseHeart(g, 'Fuse out!', W / 2, 560, true);
        }
      }
    } else if (S.phase === 'clear') {
      if (S.pt > 1.8) nextBoard(g);
    } else if (S.phase === 'ending') {
      if (Math.random() < dt * 7) g.fx.burst(40 + Math.random() * 320, 70 + Math.random() * 190, [GO, PK, CY, GR][Math.floor(Math.random() * 4)], 14, 200, 3, 0.8);
      if (S.daily && S.pt > 2.8) finishRun(g, 'Vault open!', vaultMsg());
    } else if (S.phase === 'dead') {
      if (S.pt > 1.5) finishRun(g, 'Out of hearts');
    }
  }
  function startPlay(g) {
    var hasBomb = S.cards.some(function (c) { return c.kind === 'bomb'; });
    S.phase = hasBomb ? 'preview' : 'play'; S.pt = 0;
    if (hasBomb) { g.sfx('hit'); S.events.push({ type: 'preview' }); }
  }

  /* ---------- input ---------- */
  /* forgiving: a tap in the gap between cards picks the nearer card */
  function cardAt(x, y) {
    var o = S.geo, sx = o.cw + o.gap, sy = o.ch + o.gap;
    var c = Math.floor((x - o.gx + o.gap / 2) / sx), r = Math.floor((y - o.gy + o.gap / 2) / sy);
    if (c < 0 || r < 0 || c >= S.cols || r >= S.rows) return -1;
    for (var i = 0; i < S.cards.length; i++) if (S.cards[i].c === c && S.cards[i].r === r) return i;
    return -1;
  }
  var PEEK_BTN = { x: W / 2 - 84, y: 584, w: 168, h: 46 };
  function inRect(p, r) { return p.x >= r.x - 8 && p.x <= r.x + r.w + 8 && p.y >= r.y - 8 && p.y <= r.y + r.h + 8; }
  var END_BTNS = { enc: { x: 70, y: 420, w: 260, h: 54 }, fin: { x: 110, y: 488, w: 180, h: 44 } };
  function gridBottom() { return S.geo.gy + S.rows * (S.geo.ch + S.geo.gap) - S.geo.gap; }

  function closeCallout(g) { S.callout = null; g.sfx('click'); startPlay(g); }
  function down(g, p) {
    S.kb = false;
    if (S.phase === 'callout') { if (S.pt > 0.45) closeCallout(g); return; }
    if (S.phase === 'ending') {
      if (S.daily) return;
      if (inRect(p, END_BTNS.fin)) { g.sfx('click'); finishRun(g, 'Vault open!', vaultMsg()); }
      else if (S.pt > 0.6) { g.sfx('select'); loadBoard(g, S.board, 1); }
      return;
    }
    if (S.phase !== 'play') return;
    if (S.peeks > 0 && p.y > gridBottom() + 2 && inRect(p, PEEK_BTN)) { usePeek(g); return; }
    var i = cardAt(p.x, p.y);
    if (i >= 0) flip(g, i, p);
  }
  function key(g, k) {
    if (S.phase === 'callout') { if ((k === 'Space' || k === 'Enter') && S.pt > 0.3) closeCallout(g); return; }
    if (S.phase === 'ending') {
      if (S.daily) return;
      if (k === 'KeyF') finishRun(g, 'Vault open!', vaultMsg());
      else if ((k === 'Space' || k === 'Enter') && S.pt > 0.6) loadBoard(g, S.board, 1);
      return;
    }
    if (k === 'KeyE' || k === 'KeyQ') { usePeek(g); return; }
    var cur = S.cards[S.cur], c = cur ? cur.c : 0, r = cur ? cur.r : 0;
    var dc = 0, dr = 0;
    if (k === 'ArrowLeft' || k === 'KeyA') dc = -1; else if (k === 'ArrowRight' || k === 'KeyD') dc = 1;
    else if (k === 'ArrowUp' || k === 'KeyW') dr = -1; else if (k === 'ArrowDown' || k === 'KeyS') dr = 1;
    if (dc || dr) {
      if (!S.kb) { S.kb = true; return; }
      c = (c + dc + S.cols) % S.cols; r = (r + dr + S.rows) % S.rows;
      for (var i = 0; i < S.cards.length; i++) if (S.cards[i].c === c && S.cards[i].r === r) S.cur = i;
      g.sfx('tick');
      return;
    }
    if (k === 'Space' || k === 'Enter') { S.kb = true; flip(g, S.cur); }
  }

  /* ---------- drawing ---------- */
  function drawBg(g, ctx) {
    var acc = S.def.accent;
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, BG1); gr.addColorStop(1, BG0);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    var t = S.bgT;
    TA.glow(ctx, 80 + Math.sin(t * 0.21) * 40, 180 + Math.cos(t * 0.17) * 50, 230, acc, 0.16);
    TA.glow(ctx, 330 + Math.cos(t * 0.19) * 40, 470 + Math.sin(t * 0.23) * 50, 240, VI, 0.13);
    ctx.save();
    for (var i = 0; i < S.stars.length; i++) {
      var s = S.stars[i];
      var y = (s.y + t * 8 * s.z) % H;
      ctx.globalAlpha = 0.25 + 0.35 * s.z * (0.6 + 0.4 * Math.sin(t * 2 + s.p));
      ctx.fillStyle = s.z > 0.9 ? acc : '#C9D2FF';
      ctx.fillRect(s.x, y, s.z * 1.8, s.z * 1.8);
    }
    ctx.globalAlpha = 0.06; ctx.strokeStyle = acc; ctx.lineWidth = 1;
    var off = (t * 10) % 40;
    for (var gy = 70 + off; gy < 572; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    ctx.restore();
  }

  function symPath(ctx, s, r) {
    var i, a;
    ctx.beginPath();
    switch (s) {
      case 'ring': ctx.arc(0, 0, r * 0.62, 0, 6.2832); break;
      case 'tri': ctx.moveTo(0, -r * 0.7); ctx.lineTo(r * 0.66, r * 0.48); ctx.lineTo(-r * 0.66, r * 0.48); ctx.closePath(); break;
      case 'square': TA.rrect(ctx, -r * 0.52, -r * 0.52, r * 1.04, r * 1.04, r * 0.16); break;
      case 'diamond': ctx.moveTo(0, -r * 0.75); ctx.lineTo(r * 0.52, 0); ctx.lineTo(0, r * 0.75); ctx.lineTo(-r * 0.52, 0); ctx.closePath(); break;
      case 'star': for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; var rr = i % 2 ? r * 0.3 : r * 0.72; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); break;
      case 'hex': for (i = 0; i < 6; i++) { a = i * Math.PI / 3; ctx.lineTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64); } ctx.closePath(); break;
      case 'plus': var q = r * 0.2, L = r * 0.64; ctx.moveTo(-q, -L); ctx.lineTo(q, -L); ctx.lineTo(q, -q); ctx.lineTo(L, -q); ctx.lineTo(L, q); ctx.lineTo(q, q); ctx.lineTo(q, L); ctx.lineTo(-q, L); ctx.lineTo(-q, q); ctx.lineTo(-L, q); ctx.lineTo(-L, -q); ctx.lineTo(-q, -q); ctx.closePath(); break;
      case 'moon': ctx.arc(0, 0, r * 0.64, Math.PI * 0.32, Math.PI * 1.68); ctx.arc(r * 0.3, -r * 0.05, r * 0.5, Math.PI * 1.45, Math.PI * 0.55, true); ctx.closePath(); break;
      case 'heart': ctx.moveTo(0, r * 0.62); ctx.bezierCurveTo(-r * 0.95, -r * 0.02, -r * 0.5, -r * 0.82, 0, -r * 0.32); ctx.bezierCurveTo(r * 0.5, -r * 0.82, r * 0.95, -r * 0.02, 0, r * 0.62); ctx.closePath(); break;
      case 'bolt': ctx.moveTo(r * 0.12, -r * 0.75); ctx.lineTo(-r * 0.42, r * 0.08); ctx.lineTo(-r * 0.04, r * 0.08); ctx.lineTo(-r * 0.16, r * 0.75); ctx.lineTo(r * 0.44, -r * 0.12); ctx.lineTo(r * 0.04, -r * 0.12); ctx.closePath(); break;
      case 'drop': ctx.moveTo(0, -r * 0.75); ctx.bezierCurveTo(r * 0.3, -r * 0.3, r * 0.56, 0, r * 0.56, r * 0.22); ctx.arc(0, r * 0.22, r * 0.56, 0, Math.PI); ctx.bezierCurveTo(-r * 0.56, 0, -r * 0.3, -r * 0.3, 0, -r * 0.75); ctx.closePath(); break;
      case 'flower': for (i = 0; i < 4; i++) { a = i * Math.PI / 2 + Math.PI / 4; ctx.moveTo(Math.cos(a) * r * 0.34 + r * 0.27, Math.sin(a) * r * 0.34); ctx.arc(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, r * 0.27, 0, 6.2832); } break;
      case 'crown': ctx.moveTo(-r * 0.66, r * 0.46); ctx.lineTo(-r * 0.66, -r * 0.3); ctx.lineTo(-r * 0.3, r * 0.04); ctx.lineTo(0, -r * 0.6); ctx.lineTo(r * 0.3, r * 0.04); ctx.lineTo(r * 0.66, -r * 0.3); ctx.lineTo(r * 0.66, r * 0.46); ctx.closePath(); break;
      case 'bomb': ctx.arc(0, r * 0.12, r * 0.5, 0, 6.2832); break;
    }
  }
  function drawSym(ctx, sym, x, y, r, alpha, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    var col = sym.c;
    if (glow) { ctx.shadowColor = col; ctx.shadowBlur = r * 0.45; }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (sym.s === 'wave' || sym.s === 'cross') {
      ctx.strokeStyle = col; ctx.lineWidth = r * 0.18;
      ctx.beginPath();
      if (sym.s === 'wave') {
        for (var k = 0; k < 2; k++) { var yy = -r * 0.2 + k * r * 0.42; ctx.moveTo(-r * 0.66, yy); for (var i = 1; i <= 16; i++) { var xx = -r * 0.66 + i * r * 1.32 / 16; ctx.lineTo(xx, yy + Math.sin(i / 16 * Math.PI * 2) * r * 0.16); } }
      } else { var L = r * 0.5; ctx.moveTo(-L, -L); ctx.lineTo(L, L); ctx.moveTo(L, -L); ctx.lineTo(-L, L); }
      ctx.stroke();
    } else {
      symPath(ctx, sym.s, r);
      ctx.fillStyle = col; ctx.globalAlpha = alpha * (sym.s === 'ring' ? 0 : sym.s === 'bomb' ? 0.45 : 0.28); ctx.fill();
      ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = r * (sym.s === 'ring' ? 0.17 : 0.11); ctx.stroke();
      ctx.shadowBlur = 0;
      if (sym.s === 'ring') { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * 0.17, 0, 6.2832); ctx.fill(); }
      if (sym.s === 'crown') { ctx.fillStyle = '#FFF4CC'; [-0.66, 0, 0.66].forEach(function (f, j) { ctx.beginPath(); ctx.arc(f * r, j === 1 ? -r * 0.66 : -r * 0.36, r * 0.09, 0, 6.2832); ctx.fill(); }); }
      if (sym.s === 'bomb') {
        ctx.strokeStyle = '#FFD7A8'; ctx.lineWidth = r * 0.08;
        ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.28); ctx.quadraticCurveTo(r * 0.5, -r * 0.62, r * 0.18, -r * 0.7); ctx.stroke();
        ctx.fillStyle = GO; ctx.beginPath(); ctx.arc(r * 0.18, -r * 0.72, r * 0.1, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.02, r * 0.11, 0, 6.2832); ctx.fill();
      }
    }
    ctx.restore();
  }
  function badge(ctx, kind, x, y, s) {
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (kind === 'glimpse') {
      ctx.strokeStyle = VI; ctx.fillStyle = VI;
      ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.9, s, 0); ctx.quadraticCurveTo(0, s * 0.9, -s, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, 6.2832); ctx.fill();
    } else if (kind === 'peek') {
      ctx.strokeStyle = CY; ctx.fillStyle = CY;
      ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.9, s, 0); ctx.quadraticCurveTo(0, s * 0.9, -s, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, 6.2832); ctx.fill();
    } else if (kind === 'shift') {
      ctx.strokeStyle = GR;
      ctx.beginPath(); ctx.moveTo(-s, -s * 0.35); ctx.lineTo(s, -s * 0.35); ctx.lineTo(s * 0.55, -s * 0.75);
      ctx.moveTo(s, s * 0.35); ctx.lineTo(-s, s * 0.35); ctx.lineTo(-s * 0.55, s * 0.75); ctx.stroke();
    }
    ctx.restore();
  }

  function drawCard(g, ctx, c, idx) {
    var o = S.geo, w = o.cw, h = o.ch;
    var x = c.x, y = c.y;
    if (c.mv < 1) { var e = TA.ease(c.mv); x = TA.lerp(c.fx, c.x, e); y = TA.lerp(c.fy, c.y, e) - Math.sin(c.mv * Math.PI) * 16; }
    if (S.phase === 'intro' && g.state() === 'play') {
      var dealK = TA.ease(TA.clamp((S.pt - c.deal) / 0.35, 0, 1));
      if (dealK <= 0) return;
      x = TA.lerp(W / 2, x, dealK); y = TA.lerp(H + 40, y, dealK);
    }
    if (c.shake > 0) x += Math.sin(c.shake * 60) * 5 * (c.shake / 0.35);
    var f = c.flip, sx = Math.abs(Math.cos(f * Math.PI));
    var face = f > 0.5;
    var lift = 1 + Math.sin(f * Math.PI) * 0.07 + c.pop * 0.12;
    if (c.matched) {
      var gk = TA.ease(c.gone);
      ctx.save();
      ctx.globalAlpha = 0.5 - gk * 0.25;
      ctx.strokeStyle = c.sym.c; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
      TA.rrect(ctx, x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 10); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      if (gk < 1) {
        ctx.save(); ctx.translate(x, y); var sc = (1 - gk * 0.6) * lift; ctx.scale(sc, sc); ctx.globalAlpha = 1 - gk;
        faceRect(ctx, c, w, h); drawSym(ctx, c.sym, 0, 0, w * 0.42, 1, true);
        ctx.restore();
      }
      drawSym(ctx, c.sym, x, y, w * 0.26, 0.3 * gk, false);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.max(0.02, sx) * lift, lift);
    var peekOnly = face && !c.up && !(S.phase === 'preview' && c.kind === 'bomb') && S.phase !== 'dead';
    if (face) {
      faceRect(ctx, c, w, h, peekOnly);
      drawSym(ctx, c.sym, 0, 0, w * 0.42, peekOnly ? 0.85 : 1, !peekOnly || S.peekT <= 0);
      if (c.kind === 'glimpse' || c.kind === 'shift') badge(ctx, c.kind, -w / 2 + 13, -h / 2 + 12, 7);
      if (c.out) {
        ctx.strokeStyle = 'rgba(255,107,107,0.85)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-w * 0.32, -h * 0.32); ctx.lineTo(w * 0.32, h * 0.32); ctx.stroke();
      }
    } else {
      backRect(ctx, w, h, idx);
    }
    ctx.restore();
    if (c.hint > 0 && !face) {
      ctx.save(); ctx.globalAlpha = Math.min(1, c.hint * 2) * (0.6 + 0.4 * Math.sin(S.bgT * 18));
      ctx.strokeStyle = GO; ctx.lineWidth = 3; TA.rrect(ctx, x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 13); ctx.stroke(); ctx.restore();
    }
    if (S.kb && idx === S.cur && S.phase === 'play') {
      ctx.save(); ctx.globalAlpha = 0.7 + 0.3 * Math.sin(S.bgT * 8); ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      TA.rrect(ctx, x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 14); ctx.stroke(); ctx.restore();
    }
  }
  function faceRect(ctx, c, w, h, dim) {
    var col = c.sym.c, gold = c.kind === 'gold';
    var gr = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, gold ? '#2A2210' : '#161B30'); gr.addColorStop(1, gold ? '#17120A' : '#0C0F1C');
    TA.rrect(ctx, -w / 2, -h / 2, w, h, 11);
    ctx.fillStyle = gr; ctx.fill();
    ctx.globalAlpha = dim ? 0.55 : 1;
    ctx.strokeStyle = col; ctx.lineWidth = gold ? 3 : 2; ctx.stroke();
    ctx.globalAlpha = 0.16; ctx.fillStyle = col;
    TA.rrect(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 8); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function backRect(ctx, w, h, idx) {
    var acc = S.def.accent;
    var gr = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    gr.addColorStop(0, '#1C2140'); gr.addColorStop(1, '#10132A');
    TA.rrect(ctx, -w / 2, -h / 2, w, h, 11);
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = acc; ctx.globalAlpha = 0.75; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalAlpha = 0.16; ctx.lineWidth = 1;
    ctx.save(); TA.rrect(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 8); ctx.clip();
    ctx.beginPath();
    for (var k = -h; k < h; k += 12) { ctx.moveTo(-w / 2, k); ctx.lineTo(w / 2, k + w); ctx.moveTo(w / 2, k); ctx.lineTo(-w / 2, k + w); }
    ctx.stroke(); ctx.restore();
    var pulse = 0.55 + 0.25 * Math.sin(S.bgT * 2.2 + idx * 0.7);
    ctx.globalAlpha = pulse; ctx.fillStyle = acc;
    var s = Math.min(w, h) * 0.16;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.32, -s * 0.32); ctx.lineTo(s, 0); ctx.lineTo(s * 0.32, s * 0.32); ctx.lineTo(0, s); ctx.lineTo(-s * 0.32, s * 0.32); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.32, -s * 0.32); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function heartIcon(ctx, x, y, r, full, col) {
    ctx.save(); ctx.translate(x, y);
    symPath(ctx, 'heart', r * 1.5);
    if (full) { ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(154,163,199,0.45)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.restore();
  }

  function drawHud(g, ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fillRect(0, 0, W, 66);
    ctx.fillStyle = S.def.accent; ctx.globalAlpha = 0.5; ctx.fillRect(0, 66, W, 1.5); ctx.globalAlpha = 1;
    TA.text(ctx, S.enc ? 'ENCORE ' + S.enc : 'BOARD ' + (S.board + 1) + '/' + BOARDS.length, 14, 18, 13, S.def.accent, 'left', '800');
    TA.text(ctx, S.def.name, 14, 39, 18, INK, 'left', '800');
    var left = S.pairsLeft;
    TA.text(ctx, left > 0 ? left + (left === 1 ? ' pair left' : ' pairs left') : 'Cleared!', 14, 57, 13, MUTED, 'left', '700');
    TA.text(ctx, 'SCORE', W / 2, 17, 12, MUTED, 'center', '800');
    TA.text(ctx, String(g.score), W / 2, 41, 25, INK, 'center', '900');
    var hx = W - 18;
    for (var i = 4; i >= 0; i--) heartIcon(ctx, hx - (4 - i) * 20, 21, 6.5, i < S.hearts, PK);
    if (S.shield) {
      ctx.save(); ctx.translate(hx - 5 * 20 + 1, 21);
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, -5); ctx.quadraticCurveTo(7, 6, 0, 10); ctx.quadraticCurveTo(-7, 6, -8, -5); ctx.closePath();
      ctx.fillStyle = 'rgba(53,217,242,0.25)'; ctx.fill(); ctx.strokeStyle = CY; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore();
    }
    if (S.combo >= 2) TA.text(ctx, 'COMBO x' + Math.min(6, S.combo), W - 14, 50, 16, PK, 'right', '900');
    else if (S.phase === 'play' || S.phase === 'preview') TA.text(ctx, S.moves + (S.moves === 1 ? ' move' : ' moves'), W - 14, 50, 13, MUTED, 'right', '700');
    ctx.restore();
  }

  function drawBottom(g, ctx) {
    var by = Math.max(gridBottom() + 10, 580);
    if (S.phase === 'preview') {
      ctx.save(); ctx.globalAlpha = 0.75 + 0.25 * Math.sin(S.bgT * 9);
      TA.text(ctx, 'Remember the bombs!', W / 2, by + 24, 19, CORAL, 'center', '900');
      ctx.restore();
      return;
    }
    if (S.hintT > 0 && S.phase === 'play') {
      ctx.save(); ctx.globalAlpha = Math.min(1, S.hintT * 2);
      TA.text(ctx, 'Slip: you had seen its pair (gold outline).', W / 2, by + 12, 14, GO, 'center', '800');
      TA.text(ctx, S.board === 0 && !S.enc ? 'Free on board 1. Later a slip costs a heart.' : 'Slips cost a heart. New cards are free to try.', W / 2, by + 33, 13, INK, 'center', '700');
      ctx.restore();
      return;
    }
    if (S.fuseMax > 0 && S.phase === 'play') {
      var k = TA.clamp(S.fuse / S.fuseMax, 0, 1), low = S.fuse < 6;
      ctx.save();
      TA.rrect(ctx, 16, 628, W - 32, 7, 3.5); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
      TA.rrect(ctx, 16, 628, Math.max(7, (W - 32) * k), 7, 3.5); ctx.fillStyle = low ? CORAL : GO; ctx.fill();
      TA.glow(ctx, 16 + (W - 32) * k, 631, 14, low ? CORAL : GO, 0.8);
      ctx.restore();
    }
    if (S.phase !== 'play') return;
    var fuseTxt = S.fuseMax > 0 ? 'FUSE ' + Math.ceil(S.fuse) + 's' : '';
    if (S.peeks > 0) {
      var r = PEEK_BTN, pulse = 0.75 + 0.25 * Math.sin(S.bgT * 4);
      ctx.save();
      TA.rrect(ctx, r.x, r.y - 4, r.w, r.h, 23);
      ctx.fillStyle = 'rgba(53,217,242,0.14)'; ctx.fill();
      ctx.globalAlpha = pulse; ctx.strokeStyle = CY; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      badge(ctx, 'peek', r.x + 30, r.y + r.h / 2 - 4, 10);
      ctx.restore();
      TA.text(ctx, 'PEEK x' + S.peeks, r.x + r.w / 2 + 14, r.y + r.h / 2 - 4, 18, CY, 'center', '900');
      if (fuseTxt) TA.text(ctx, fuseTxt, 18, 606, 13, S.fuse < 6 ? CORAL : GO, 'left', '800');
      if (S.combo >= 2) TA.text(ctx, 'ends combo', W - 18, 606, 12, MUTED, 'right', '700');
    } else if (S.board >= 1 || S.enc) {
      var dots = S.combo % 3, tx = fuseTxt ? W / 2 + 36 : W / 2 - 18;
      if (fuseTxt) TA.text(ctx, fuseTxt, 18, 606, 13, S.fuse < 6 ? CORAL : GO, 'left', '800');
      TA.text(ctx, 'Peek: 3 pairs in a row', tx, 606, 13, MUTED, 'center', '700');
      for (var i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(tx + 84 + i * 13, 606, 4.5, 0, 6.2832);
        ctx.fillStyle = i < dots ? CY : 'rgba(154,163,199,0.25)'; ctx.fill();
      }
    }
  }

  function panel(ctx, x, y, w, h, col) {
    ctx.save();
    TA.rrect(ctx, x, y, w, h, 18);
    ctx.fillStyle = 'rgba(10,12,24,0.94)'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }

  function drawCallout(g, ctx) {
    var co = S.callout, k = TA.ease(S.pt / 0.3);
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(5,6,12,0.55)'; ctx.fillRect(0, 67, W, H - 67);
    var py = 160 + (1 - k) * 30;
    var col = co.kind === 'bomb' ? CORAL : co.kind === 'gold' || co.kind === 'fuse' ? GO : co.kind === 'shift' ? GR : VI;
    panel(ctx, 30, py, 340, 310, col);
    TA.text(ctx, co.title, W / 2, py + 34, 22, INK, 'center', '900');
    var demo = co.kind === 'bomb' ? BOMB : co.kind === 'gold' ? GOLD : co.kind === 'fuse' ? null : SYMS[co.sym];
    var cx = W / 2, cy = py + 110;
    if (demo) {
      var cw = 64, ch = 80;
      if (co.kind === 'glimpse') { ctx.save(); ctx.globalAlpha = k * (0.5 + 0.3 * Math.sin(S.bgT * 4)); ctx.strokeStyle = VI; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 60, 0, 6.2832); ctx.stroke(); ctx.restore(); }
      ctx.save(); ctx.translate(cx, cy + Math.sin(S.bgT * 2.5) * 3);
      faceRect(ctx, { sym: demo, kind: co.kind }, cw, ch); drawSym(ctx, demo, 0, 0, cw * 0.42, 1, true);
      if (co.kind === 'glimpse' || co.kind === 'shift') badge(ctx, co.kind, -cw / 2 + 13, -ch / 2 + 12, 7);
      ctx.restore();
      if (co.kind === 'shift') { ctx.save(); ctx.strokeStyle = GR; ctx.lineWidth = 3; ctx.lineCap = 'round'; var sw = Math.sin(S.bgT * 3) * 6; ctx.beginPath(); ctx.moveTo(cx + 46 + sw, cy - 6); ctx.lineTo(cx + 74 + sw, cy - 6); ctx.lineTo(cx + 66 + sw, cy - 14); ctx.moveTo(cx - 46 - sw, cy + 6); ctx.lineTo(cx - 74 - sw, cy + 6); ctx.lineTo(cx - 66 - sw, cy + 14); ctx.stroke(); ctx.restore(); }
    } else {
      ctx.save(); TA.rrect(ctx, 80, cy - 6, 240, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
      var fk = 0.35 + 0.65 * ((Math.sin(S.bgT * 1.5) + 1) / 2);
      TA.rrect(ctx, 80, cy - 6, 240 * fk, 12, 6); ctx.fillStyle = GO; ctx.fill(); TA.glow(ctx, 80 + 240 * fk, cy, 20, GO, 0.9); ctx.restore();
    }
    for (var i = 0; i < co.lines.length; i++) TA.text(ctx, co.lines[i], W / 2, py + 184 + i * 25, 16, INK, 'center', '700');
    ctx.globalAlpha = k * (0.6 + 0.4 * Math.sin(S.bgT * 5));
    TA.text(ctx, 'Tap to start the board', W / 2, py + 282, 16, CY, 'center', '800');
    ctx.restore();
  }

  function drawClear(g, ctx) {
    var ci = S.clearInfo, a2 = TA.clamp(S.pt / 0.2, 0, 1) * TA.clamp((1.8 - S.pt) / 0.25, 0, 1);
    var rows = [['Board bonus', '+' + ci.bonus]];
    if (ci.clean) rows.push(['Clean board', '+300']);
    if (ci.held) rows.push(['Peeks held', '+' + ci.held]);
    if (ci.heart) rows.push(['Heart', '+1']);
    if (ci.record) rows.push(['Classic 16 record', ci.record + ' moves']);
    else if (!S.enc && S.board === 1 && S.classicMoves) rows.push(['Classic 16', S.classicMoves + ' moves']);
    var ph = 80 + rows.length * 25, top = 310 - ph / 2;
    ctx.save(); ctx.globalAlpha = a2;
    panel(ctx, 50, top, 300, ph, S.def.accent);
    TA.text(ctx, S.def.final && !S.enc ? 'Vault cleared!' : 'Board clear!', W / 2, top + 33, 25, INK, 'center', '900');
    rows.forEach(function (r, j) {
      var yy = top + 68 + j * 25;
      TA.text(ctx, r[0], 76, yy, 15, MUTED, 'left', '700');
      TA.text(ctx, r[1], 324, yy, 15, r[0] === 'Heart' ? PK : r[0].indexOf('record') > -1 ? GO : INK, 'right', '800');
    });
    ctx.restore();
  }

  function drawEnding(g, ctx) {
    var k3 = TA.ease(S.pt / 0.5);
    ctx.save(); ctx.globalAlpha = k3;
    ctx.fillStyle = 'rgba(5,6,12,0.66)'; ctx.fillRect(0, 0, W, H);
    for (var r2 = 0; r2 < 12; r2++) {
      var ang = r2 / 12 * 6.2832 + S.bgT * 0.4;
      ctx.save(); ctx.globalAlpha = k3 * 0.1; ctx.fillStyle = GO; ctx.translate(W / 2, 200); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(320, -28); ctx.lineTo(320, 28); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.translate(W / 2, 196 + Math.sin(S.bgT * 2) * 4); ctx.scale(1.5, 1.5);
    faceRect(ctx, { sym: GOLD, kind: 'gold' }, 70, 88); drawSym(ctx, GOLD, 0, 0, 30, 1, true); ctx.restore();
    TA.text(ctx, 'THE VAULT IS OPEN', W / 2, 300, 29, GO, 'center', '900');
    TA.text(ctx, 'All six boards beaten, ' + S.hearts + ' heart' + (S.hearts === 1 ? '' : 's') + ' left', W / 2, 334, 16, INK, 'center', '700');
    TA.text(ctx, 'Score ' + g.score, W / 2, 366, 20, INK, 'center', '900');
    if (!S.daily) {
      var e1 = END_BTNS.enc, e2 = END_BTNS.fin;
      TA.rrect(ctx, e1.x, e1.y, e1.w, e1.h, 27); ctx.fillStyle = GO; ctx.fill();
      TA.text(ctx, 'Play Encore boards', W / 2, e1.y + e1.h / 2, 19, '#1A1406', 'center', '900');
      TA.rrect(ctx, e2.x, e2.y, e2.w, e2.h, 22); ctx.strokeStyle = 'rgba(232,236,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'Finish run', W / 2, e2.y + e2.h / 2, 16, INK, 'center', '800');
      TA.text(ctx, 'Encore: more points, a fuse on every board', W / 2, 560, 13, MUTED, 'center', '700');
    } else TA.text(ctx, "Today's run complete", W / 2, 420, 18, CY, 'center', '800');
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S || S.noDraw) return;
    drawBg(g, ctx);
    for (var i = 0; i < S.cards.length; i++) drawCard(g, ctx, S.cards[i], i);
  }
  function drawTop(g, ctx) {
    if (!S || S.noDraw) return;
    drawHud(g, ctx);
    drawBottom(g, ctx);
    if (S.phase === 'intro' && S.banner && g.state() === 'play') {
      var b = S.banner, a = TA.clamp(b.t / 0.2, 0, 1) * TA.clamp((1.25 - b.t) / 0.25, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      panel(ctx, 40, 252, 320, 126, S.def.accent);
      TA.text(ctx, b.a, W / 2, 280, 14, S.def.accent, 'center', '900');
      TA.text(ctx, b.b, W / 2, 313, 31, INK, 'center', '900');
      TA.text(ctx, b.c, W / 2, 350, 16, MUTED, 'center', '700');
      ctx.restore();
    }
    if (S.phase === 'callout' && S.callout) drawCallout(g, ctx);
    if (S.phase === 'clear' && S.clearInfo) drawClear(g, ctx);
    if (S.phase === 'ending') drawEnding(g, ctx);
  }

  if (DEBUG) {
    window.__memory = function () { return S; };
    window.__memoryCore = { BOARDS: BOARDS, encoreDef: encoreDef, layout: layout, makeDeck: makeDeck, cardAt: cardAt, PEEK_BTN: PEEK_BTN, END_BTNS: END_BTNS,
      jump: function (g, i, e) { loadBoard(g, i, e); } };
  }

  TA.run({
    slug: 'memory', width: W, height: H, maxScale: 1.25,
    coachAt: 'bottom',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Six boards to the Vault, then Encore boards for score. Slips cost hearts.' },
      { id: 'daily', label: "Today's run", hint: 'The same six boards for everyone today, ending at the Vault. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S) S.bgT += dt; },
    down: down,
    key: key,
    onMode: function (g, m) { if (m !== 'daily') { g.best = readPoints(); g.setScore(g.score); } }
  });
})();
