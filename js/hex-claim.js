/* Hex Claim: a quick turn-based territory duel on a small hex board.
   Each turn you claim one empty hex that touches your land. A rival hex
   flips to you when 3 or more of its sides are yours and you outnumber its
   own colour around it, and flips can cascade. Gold hexes are worth 2 or 3 points, walls block.
   Hold more points than the rival when the board fills to move on to a
   bigger board and a smarter rival (greedy, then one move of lookahead,
   then two, then a sharper two). Every board is point-symmetric, so both
   sides start with exactly the same chances. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, C = TA.clamp, SQ3 = Math.sqrt(3);
  var YOU = 1, RIV = 2, WALL = 1;
  var BOARD_TOP = 84, BOARD_BOT = 566;
  var CYAN = '#35D9F2', BLUE = '#4D8DFF', PINK = '#F472B6', VIOLET = '#8B5CF6', GOLD = '#FFD166', GREEN = '#A3E635';
  var RIVALS = [
    { name: 'Grabby', depth: 1, mob: 0, think: 0.5, blurb: 'grabs the best hex in sight' },
    { name: 'Planner', depth: 2, mob: 0.15, think: 0.6, blurb: 'looks one move ahead' },
    { name: 'Schemer', depth: 3, mob: 0.25, think: 0.7, blurb: 'looks two moves ahead' },
    { name: 'Mastermind', depth: 3, mob: 0.6, think: 0.75, blurb: 'two moves ahead, and hunts for room' },
    { name: 'Oracle', depth: 4, mob: 0.6, think: 0.8, blurb: 'looks three moves ahead' }
  ];
  var S = null, BG = null;

  /* ---------- board specs: bigger boards and smarter rivals ---------- */
  function spec(b) {
    if (b === 0) return { C: 5, R: 6, walls: 1, v2: 3, v3: 1, rival: 0 };
    if (b === 1) return { C: 6, R: 8, walls: 3, v2: 4, v3: 2, rival: 1 };
    if (b === 2) return { C: 7, R: 8, walls: 4, v2: 5, v3: 2, rival: 2 };
    return { C: 7, R: 10, walls: Math.min(7, 4 + (b - 3)), v2: 6, v3: 3, rival: b >= 5 ? 4 : 3 };
  }

  /* ---------- geometry (pointy-top hexes, odd rows shifted right) ---------- */
  function nbCoords(c, r) {
    return (r & 1) ? [[c - 1, r], [c + 1, r], [c, r - 1], [c + 1, r - 1], [c, r + 1], [c + 1, r + 1]]
                   : [[c - 1, r], [c + 1, r], [c - 1, r - 1], [c, r - 1], [c - 1, r + 1], [c, r + 1]];
  }
  /* 180 degree turn about the board centre. With an even row count this maps
     every cell to another cell and keeps every adjacency. */
  function mirror(B, i) { var c = i % B.C, r = (i / B.C) | 0; return (B.C - 1 - c) + (B.R - 1 - r) * B.C; }

  function makeBoard(sp, rng) {
    var Cn = sp.C, R = sp.R, N = Cn * R, tries = 0;
    for (;;) {
      tries++;
      var B = { C: Cn, R: R, N: N, kind: new Int8Array(N), val: new Int8Array(N), nb: [], sp: sp };
      for (var i = 0; i < N; i++) B.val[i] = 1;
      var c0 = Math.floor((Cn - 1) / 2) + ((Cn % 2 === 0 && rng() < 0.5) ? 1 : 0);
      if (Cn >= 7 && rng() < 0.5) c0 += rng() < 0.5 ? -1 : 1;
      B.start = [0, c0 + (R - 2) * Cn, 0];
      B.start[RIV] = mirror(B, B.start[YOU]);
      var res = {};
      [B.start[YOU], B.start[RIV]].forEach(function (s) {
        res[s] = 1;
        nbCoords(s % Cn, (s / Cn) | 0).forEach(function (q) { if (q[0] >= 0 && q[0] < Cn && q[1] >= 0 && q[1] < R) res[q[0] + q[1] * Cn] = 1; });
      });
      var pickCell = function (rowLo, rowHi) {
        for (var k = 0; k < 200; k++) {
          var r = rng.int(rowLo, rowHi), c = rng.int(0, Cn - 1), j = c + r * Cn;
          if (res[j] || B.kind[j] || B.val[j] !== 1) continue;
          return j;
        }
        return -1;
      };
      var place = function (n, fn, lo, hi) {
        for (var k = 0; k < n; k++) { var j = pickCell(lo, hi); if (j < 0) continue; fn(j); fn(mirror(B, j)); }
      };
      place(sp.walls, function (j) { B.kind[j] = WALL; }, 1, R - 2);
      place(sp.v3, function (j) { B.val[j] = 3; }, Math.max(0, R / 2 - 2), R / 2 - 1);
      place(sp.v2, function (j) { B.val[j] = 2; }, 0, R - 1);
      for (i = 0; i < N; i++) {
        var list = [];
        if (!B.kind[i]) nbCoords(i % Cn, (i / Cn) | 0).forEach(function (q) {
          if (q[0] >= 0 && q[0] < Cn && q[1] >= 0 && q[1] < R && !B.kind[q[0] + q[1] * Cn]) list.push(q[0] + q[1] * Cn);
        });
        B.nb.push(list);
      }
      if (valid(B) || tries > 60) { layout(B); return B; }
    }
  }
  function valid(B) {
    var seen = new Int8Array(B.N), q = [B.start[YOU]], open = 0, n = 0, i;
    seen[q[0]] = 1;
    while (q.length) { var x = q.pop(); n++; B.nb[x].forEach(function (y) { if (!seen[y]) { seen[y] = 1; q.push(y); } }); }
    for (i = 0; i < B.N; i++) if (!B.kind[i]) { open++; if (B.nb[i].length < 2) return false; }
    if (n !== open) return false;
    for (i = 0; i < B.N; i++) { var m = mirror(B, i); if (B.kind[i] !== B.kind[m] || B.val[i] !== B.val[m]) return false; }
    return true;
  }
  function layout(B) {
    var s = Math.min(42, 380 / ((B.C + 0.5) * SQ3), (BOARD_BOT - BOARD_TOP - 12) / (1.5 * (B.R - 1) + 2));
    var w = SQ3 * s, totW = (B.C + 0.5) * w, totH = (1.5 * (B.R - 1) + 2) * s;
    var ox = W / 2 - totW / 2 + w / 2, oy = (BOARD_TOP + BOARD_BOT) / 2 - totH / 2 + s;
    B.s = s; B.w = w; B.x = []; B.y = [];
    for (var i = 0; i < B.N; i++) {
      var c = i % B.C, r = (i / B.C) | 0;
      B.x.push(ox + (c + 0.5 * (r & 1)) * w); B.y.push(oy + r * 1.5 * s);
    }
    B.cx = W / 2; B.cy = (BOARD_TOP + BOARD_BOT) / 2;
  }

  /* ---------- rules (pure, shared by the game, the rival and the tests) ---------- */
  function legal(B, own, who) {
    var out = [];
    for (var i = 0; i < B.N; i++) {
      if (B.kind[i] || own[i]) continue;
      var nb = B.nb[i];
      for (var k = 0; k < nb.length; k++) if (own[nb[k]] === who) { out.push(i); break; }
    }
    return out;
  }
  /* Claim cell i for who. Returns the cells that changed as waves:
     waves[0] = [i], waves[1..] = cells flipped in each cascade step. */
  function play(B, own, i, who) {
    var opp = 3 - who, waves = [[i]], front = [i];
    own[i] = who;
    while (front.length) {
      var cand = [], seen = {};
      for (var f = 0; f < front.length; f++) {
        var nb = B.nb[front[f]];
        for (var k = 0; k < nb.length; k++) { var j = nb[k]; if (own[j] === opp && !seen[j]) { seen[j] = 1; cand.push(j); } }
      }
      var flip = [];
      for (f = 0; f < cand.length; f++) {
        var j2 = cand[f], nb2 = B.nb[j2], mine = 0, theirs = 0;
        for (k = 0; k < nb2.length; k++) { if (own[nb2[k]] === who) mine++; else if (own[nb2[k]] === opp) theirs++; }
        if (flips(mine, theirs, nb2.length)) flip.push(j2);
      }
      for (f = 0; f < flip.length; f++) own[flip[f]] = who;
      if (flip.length) waves.push(flip);
      front = flip;
    }
    return waves;
  }
  /* The flip rule: a rival hex flips when at least 3 of its sides are yours
     (all of them if it has fewer than 3 open sides) and you outnumber the
     hexes of its own colour around it. */
  function flips(mine, theirs, open) { return mine >= Math.min(3, open) && mine > theirs; }
  function undo(own, waves, who) {
    for (var w = 1; w < waves.length; w++) for (var k = 0; k < waves[w].length; k++) own[waves[w][k]] = 3 - who;
    own[waves[0][0]] = 0;
  }
  function points(B, own, who) {
    var p = 0;
    for (var i = 0; i < B.N; i++) if (own[i] === who) p += B.val[i];
    return p;
  }
  function empties(B, own) { var n = 0; for (var i = 0; i < B.N; i++) if (!B.kind[i] && !own[i]) n++; return n; }

  function evalPos(B, own, who, mob) {
    var d = points(B, own, who) - points(B, own, 3 - who);
    if (empties(B, own) === 0) return d > 0 ? 1000 + d : d < 0 ? -1000 + d : 0;
    if (mob) d += mob * (legal(B, own, who).length - legal(B, own, 3 - who).length);
    return d;
  }
  function negamax(B, own, who, depth, alpha, beta, mob) {
    if (depth <= 0 || empties(B, own) === 0) return evalPos(B, own, who, mob);
    var moves = legal(B, own, who);
    if (!moves.length) return -negamax(B, own, 3 - who, depth - 1, -beta, -alpha, mob);
    var best = -1e9;
    for (var m = 0; m < moves.length; m++) {
      var wv = play(B, own, moves[m], who);
      var v = -negamax(B, own, 3 - who, depth - 1, -beta, -alpha, mob);
      undo(own, wv, who);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  /* Pick a move: full lookahead of depth plies on the point lead (plus a
     little room-to-move for the smarter rivals). Ties are broken at random. */
  function choose(B, own, who, ai, rng) {
    var moves = legal(B, own, who);
    if (!moves.length) return -1;
    var best = -1e9, pick = moves[0];
    for (var m = 0; m < moves.length; m++) {
      var wv = play(B, own, moves[m], who);
      var v = -negamax(B, own, 3 - who, ai.depth - 1, -1e9, 1e9, ai.mob) + rng() * 0.05;
      undo(own, wv, who);
      if (v > best) { best = v; pick = moves[m]; }
    }
    return pick;
  }

  /* ---------- sounds ---------- */
  function quiet() { return !S || S.demo; }
  function sClaim(v, who) {
    if (quiet()) return;
    var base = who === YOU ? 440 : 330;
    TA.tone({ f: base * (v === 3 ? 1.5 : v === 2 ? 1.25 : 1), f2: base * 2, d: 0.09, type: 'triangle', v: 0.2 });
    TA.tone({ noise: true, f: 2600, f2: 700, d: 0.05, v: 0.12 });
    if (v > 1) TA.sfx('coin', v);
  }
  function sFlip(n, who) {
    if (quiet()) return;
    TA.sfx('combo', n * 2 + (who === YOU ? 2 : 0));
    TA.tone({ f: who === YOU ? 660 : 260, f2: who === YOU ? 1320 : 130, d: 0.14, type: 'square', v: 0.07 });
  }
  function sThink() { if (!quiet()) TA.tone({ f: 1500 + Math.random() * 400, d: 0.02, type: 'sine', v: 0.04 }); }

  /* ---------- run / board flow ---------- */
  function newRun(g, demo) {
    var seed = (g.rng() * 4294967296) >>> 0;
    S = {
      demo: !!demo, seed: seed, b: 0, banked: 0, won: 0, claims: 0, flips: 0, bestCascade: 0,
      aiRng: TA.rng(seed ^ 0x5bd1e995), kbd: false, cursor: -1, prefX: W / 2, shownScore: -1,
      banner: '', sub: '', bannerT: 0, bannerCol: '#fff', msg: '', msgT: 0, hintT: 0, nudge: 0
    };
    startBoard(g);
  }
  function startBoard(g) {
    var sp = spec(S.b);
    S.sp = sp; S.rival = RIVALS[sp.rival];
    S.B = makeBoard(sp, TA.rng((S.seed + S.b * 7919 + 17) >>> 0));
    var B = S.B;
    S.own = new Int8Array(B.N); S.disp = new Int8Array(B.N);
    S.vis = [];
    for (var i = 0; i < B.N; i++) {
      var d = Math.hypot(B.x[i] - B.cx, B.y[i] - B.cy);
      S.vis.push({ pop: -0.25 - d / 900, flipAt: -1, flipT: 1, from: 0, hot: 0 });
    }
    S.own[B.start[YOU]] = YOU; S.own[B.start[RIV]] = RIV;
    S.disp.set(S.own);
    S.clock = 0; S.phase = 'intro'; S.phaseT = 0; S.turn = YOU; S.lastRiv = -1; S.lastYou = -1;
    S.cursor = B.start[YOU]; S.prefX = B.x[S.cursor];
    S.legalSet = {}; S.animEnd = 0; S.cascade = 0; S.turns = 0;
    if (!S.demo) {
      banner('BOARD ' + (S.b + 1), 'Rival: ' + S.rival.name + ', ' + S.rival.blurb, '#ffffff', 1.3);
      g.stat('board', S.b + 1); g.stat('won', S.won);
    }
  }
  function banner(t, sub, col, dur) { S.banner = t; S.sub = sub || ''; S.bannerCol = col || '#fff'; S.bannerT = dur || 1.6; S.bannerMax = S.bannerT; }

  function beginTurn(g, who) {
    var B = S.B;
    if (empties(B, S.own) === 0) return endBoard(g);
    var mv = legal(B, S.own, who);
    if (!mv.length) {
      var om = legal(B, S.own, 3 - who);
      if (!om.length) return endBoard(g);
      if (!S.demo) {
        S.msg = who === YOU ? 'You are boxed in: rival moves' : 'Rival is boxed in: your move again';
        S.msgT = 1.6;
        if (who === YOU) g.sfx('miss');
      }
      who = 3 - who; mv = om;
    }
    S.turn = who; S.phaseT = 0;
    S.legalSet = {};
    mv.forEach(function (i) { S.legalSet[i] = 1; });
    if (who === YOU && !S.demo) { S.phase = 'you'; S.youMoves = mv; return; }
    S.phase = 'rival';
    var ai = S.demo ? RIVALS[0] : S.rival;
    if (S.demo && who === YOU) ai = RIVALS[0];
    S.aiPick = choose(B, S.own, who, ai, S.aiRng);
    var boxed = legal(B, S.own, 3 - who).length === 0;
    S.thinkDur = S.demo ? 0.35 : (boxed ? 0.22 : ai.think);
    S.scan = mv.slice(); S.scanI = -1; S.scanT = 0;
  }

  function commit(g, i, who) {
    var B = S.B, waves = play(B, S.own, i, who), col = who === YOU ? CYAN : PINK;
    S.turns++;
    var v = S.vis[i];
    v.pop = 0; v.claimT = 0; S.disp[i] = who;
    if (who === YOU) { S.lastYou = i; S.claims++; } else S.lastRiv = i;
    S.legalSet = {};
    sClaim(B.val[i], who);
    g.fx.burst(B.x[i], B.y[i], col, 10 + B.val[i] * 4, 160, 2.6, 0.45);
    g.fx.ring(B.x[i], B.y[i], col, B.s * 1.3, 0.35);
    if (!S.demo) g.fx.text(C(B.x[i], 26, W - 26), B.y[i] - B.s * 0.9, '+' + B.val[i], B.val[i] > 1 ? GOLD : col, 15 + B.val[i] * 3);
    if (B.val[i] > 1 && !S.demo) g.fx.shake(2 + B.val[i], 0.15);
    var t0 = S.clock + 0.26, n = 0;
    for (var w = 1; w < waves.length; w++) {
      for (var k = 0; k < waves[w].length; k++) {
        var vv = S.vis[waves[w][k]];
        vv.flipAt = t0 + (w - 1) * 0.2 + k * 0.05; vv.flipWho = who; vv.wave = w; n++;
      }
    }
    S.cascade = waves.length - 1;
    S.pendingFlips = n;
    S.animEnd = S.clock + (n ? 0.26 + (waves.length - 2) * 0.2 + 0.4 : 0.32);
    S.phase = 'anim'; S.phaseT = 0; S.mover = who;
    if (who === YOU && !S.demo && n) { S.flips += n; S.bestCascade = Math.max(S.bestCascade, n); }
  }

  function runFlips(g) {
    var B = S.B;
    for (var i = 0; i < B.N; i++) {
      var v = S.vis[i];
      if (v.flipAt >= 0 && S.clock >= v.flipAt) {
        v.flipAt = -1; v.from = S.disp[i]; v.flipT = 0; S.disp[i] = v.flipWho;
        var col = v.flipWho === YOU ? CYAN : PINK;
        sFlip(v.wave + (S.cascadeCount || 0), v.flipWho);
        S.cascadeCount = (S.cascadeCount || 0) + 1;
        g.fx.burst(B.x[i], B.y[i], col, 18, 230, 3, 0.55);
        g.fx.ring(B.x[i], B.y[i], '#ffffff', B.s * 1.6, 0.4);
        if (!S.demo) {
          g.fx.text(C(B.x[i], 40, W - 40), B.y[i] - B.s * 0.7, S.cascadeCount > 1 ? 'FLIP x' + S.cascadeCount : 'FLIP!', col, 15 + Math.min(8, S.cascadeCount * 2));
          g.fx.shake(3 + Math.min(6, S.cascadeCount * 1.5), 0.2);
          g.fx.hitstop(0.035);
          if (S.cascadeCount >= 3) g.fx.flash(col, 0.12);
          g.buzz(12);
        }
      }
    }
  }

  function endBoard(g) {
    var B = S.B, me = points(B, S.own, YOU), them = points(B, S.own, RIV);
    S.phase = 'end'; S.phaseT = 0;
    if (S.demo) { S.endWin = me >= them; return; }
    if (me >= them) {
      var bonus = 10 * (S.b + 1);
      S.banked += me + bonus; S.won++;
      g.setScore(S.banked); S.shownScore = S.banked;
      S.endWin = true;
      banner(me === them ? 'TIE GOES TO YOU' : 'BOARD WON', me + ' to ' + them + '   +' + bonus + ' bonus', GREEN, 2.2);
      g.sfx('win'); g.fx.flash(CYAN, 0.25); g.fx.shake(6, 0.3);
      for (var k = 0; k < 6; k++) g.fx.burst(60 + Math.random() * 280, 140 + Math.random() * 360, k % 2 ? GOLD : CYAN, 22, 260, 3.2, 0.9);
      g.stat('won', S.won);
    } else {
      S.endWin = false;
      S.finalMsg = S.rival.name + ' out-claimed you ' + them + ' to ' + me + ' on board ' + (S.b + 1) + '.';
      banner('BOARD LOST', them + ' to ' + me, PINK, 2.2);
      g.fx.shake(9, 0.4); g.fx.flash(PINK, 0.3); g.sfx('hurt');
    }
  }

  /* ---------- update ---------- */
  function updateCosmetics(dt) {
    if (!S) return;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.nudge > 0) S.nudge -= dt;
    for (var i = 0; i < S.vis.length; i++) {
      var v = S.vis[i];
      if (v.pop < 1) v.pop = Math.min(1, v.pop + dt * 2.6);
      if (v.flipT < 1) v.flipT = Math.min(1, v.flipT + dt * 3.6);
      if (v.claimT != null && v.claimT < 1) v.claimT = Math.min(1, v.claimT + dt * 2.2);
    }
  }
  function update(g, dt) {
    if (!S) return;
    updateCosmetics(dt);
    S.clock += dt; S.phaseT += dt;
    var B = S.B;
    if (S.phase === 'intro') {
      if (S.phaseT > (S.demo ? 0.6 : 1.0)) beginTurn(g, YOU);
    } else if (S.phase === 'rival') {
      S.scanT += dt;
      var step = S.demo ? 0.12 : 0.09;
      if (S.scanT > step && S.phaseT < S.thinkDur - 0.1) {
        S.scanT = 0; S.scanI = S.scan[(S.aiRng() * S.scan.length) | 0]; sThink();
      }
      if (S.phaseT >= S.thinkDur) commit(g, S.aiPick, S.turn);
    } else if (S.phase === 'anim') {
      runFlips(g);
      if (S.clock >= S.animEnd) { S.cascadeCount = 0; beginTurn(g, 3 - S.mover); }
    } else if (S.phase === 'end') {
      if (S.phaseT > (S.demo ? 1.2 : 2.4)) {
        if (S.demo) { S.b = (S.b + 1) % 3; startBoard(g); }
        else if (S.endWin) { S.b++; startBoard(g); }
        else if (!S.overSent) {
          S.overSent = true;
          g.over({ title: 'Out-claimed', message: S.finalMsg, delay: 300,
            stats: [['Boards won', S.won], ['Hexes claimed', S.claims], ['Flips', S.flips], ['Best cascade', S.bestCascade]] });
        }
      }
    }
    if (!S.demo) {
      var sc = S.banked + (S.phase === 'end' && S.endWin ? 0 : points(B, S.disp, YOU));
      if (S.phase === 'end' && S.endWin) sc = S.banked;
      if (sc !== S.shownScore) { S.shownScore = sc; g.setScore(sc); }
    }
  }

  /* ---------- input ---------- */
  function tryClaim(g, i) {
    if (!S || S.demo || S.phase !== 'you' || i < 0) return false;
    if (S.legalSet[i]) { commit(g, i, YOU); return true; }
    var B = S.B;
    if (!B.kind[i] && !S.own[i]) { S.msg = 'Claim a hex that touches your land'; S.msgT = 1.3; S.nudge = 0.8; g.sfx('miss'); g.fx.shake(2, 0.12); }
    else g.sfx('tick');
    return false;
  }
  function cellAt(x, y) {
    if (!S) return -1;
    var B = S.B, best = -1, bd = B.s * 1.05;
    for (var i = 0; i < B.N; i++) { var d = Math.hypot(B.x[i] - x, B.y[i] - y); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function moveCursor(g, dc, dr) {
    var B = S.B, i = S.cursor < 0 ? B.start[YOU] : S.cursor, c = i % B.C, r = (i / B.C) | 0;
    if (!S.kbd) { S.kbd = true; g.sfx('tick'); return; }
    if (dc) {
      c = C(c + dc, 0, B.C - 1); S.cursor = c + r * B.C; S.prefX = B.x[S.cursor];
    } else {
      var nr = C(r + dr, 0, B.R - 1), best = -1, bd = 1e9;
      for (var cc = 0; cc < B.C; cc++) { var j = cc + nr * B.C, d = Math.abs(B.x[j] - S.prefX) + cc * 0.001; if (d < bd) { bd = d; best = j; } }
      S.cursor = best;
    }
    g.sfx('tick');
  }

  /* ---------- drawing ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.6; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function hexPath(ctx, x, y, r, sx) {
    sx = sx == null ? 1 : sx;
    ctx.beginPath();
    for (var k = 0; k < 6; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 3, px = x + Math.cos(a) * r * sx, py = y + Math.sin(a) * r;
      if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function buildBg() {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0d1122'); gr.addColorStop(0.5, '#080A12'); gr.addColorStop(1, '#0b0d1c');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var rg = x.createRadialGradient(W / 2, H * 0.5, 20, W / 2, H * 0.5, H * 0.6);
    rg.addColorStop(0, 'rgba(139,92,246,0.16)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = rg; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(77,141,255,0.05)'; x.lineWidth = 1;
    for (var yy = 0, row = 0; yy < H + 30; yy += 21, row++) {
      for (var xx = (row & 1) ? 12 : 0; xx < W + 30; xx += 24.2) { hexPath(x, xx, yy, 13); x.stroke(); }
    }
    return c;
  }
  var DARK = { 0: '#121830', 1: '#0b3a4a', 2: '#4a1838' };
  var MID = { 1: '#118aa6', 2: '#b03a7d' };
  var EDGE = { 0: 'rgba(77,141,255,0.32)', 1: CYAN, 2: PINK };
  function drawCell(g, ctx, i, alpha) {
    var B = S.B, v = S.vis[i], x = B.x[i], y = B.y[i], s = B.s;
    var p = C(v.pop, 0, 1);
    if (p <= 0) return;
    var sc = TA.ease(p) * (p < 1 ? 1 + Math.sin(p * Math.PI) * 0.12 : 1);
    var r = s * 0.93 * sc, val = B.val[i];
    if (B.kind[i]) {
      ctx.globalAlpha = alpha;
      hexPath(ctx, x, y + 3, r * 0.9); ctx.fillStyle = '#05060c'; ctx.fill();
      hexPath(ctx, x, y, r * 0.9);
      var wg = ctx.createLinearGradient(x, y - r, x, y + r);
      wg.addColorStop(0, '#2a2250'); wg.addColorStop(1, '#120f26');
      ctx.fillStyle = wg; ctx.fill();
      ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(180,160,255,0.25)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - r * 0.35, y - r * 0.3); ctx.lineTo(x + r * 0.05, y + r * 0.05); ctx.lineTo(x - r * 0.1, y + r * 0.4);
      ctx.moveTo(x + r * 0.05, y + r * 0.05); ctx.lineTo(x + r * 0.4, y - r * 0.05); ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    var own = S.disp[i], sx = 1;
    if (v.flipT < 1) {
      var ft = v.flipT;
      sx = Math.abs(Math.cos(ft * Math.PI));
      if (ft < 0.5) own = v.from;
      sx = Math.max(0.06, sx);
      r *= 1 + Math.sin(ft * Math.PI) * 0.18;
    }
    var claimK = v.claimT != null && v.claimT < 1 ? 1 - v.claimT : 0;
    if (claimK > 0) r *= 1 + 0.22 * Math.sin(claimK * Math.PI) * claimK;
    ctx.globalAlpha = alpha;
    if (own) glow(ctx, x, y, s * 1.25, own === YOU ? CYAN : PINK, 0.22 + claimK * 0.5);
    hexPath(ctx, x, y, r, sx);
    if (own) {
      var fg = ctx.createLinearGradient(x, y - r, x, y + r);
      fg.addColorStop(0, MID[own]); fg.addColorStop(1, DARK[own]);
      ctx.fillStyle = fg;
    } else ctx.fillStyle = DARK[0];
    ctx.fill();
    ctx.lineWidth = own ? 2.2 : 1.4; ctx.strokeStyle = EDGE[own]; ctx.stroke();
    if (own) { hexPath(ctx, x, y, r * 0.72, sx); ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke(); }
    if (claimK > 0 || (v.flipT < 1 && v.flipT > 0.3)) {
      ctx.globalAlpha = alpha * Math.max(claimK, v.flipT < 1 ? 1 - v.flipT : 0) * 0.8;
      hexPath(ctx, x, y, r, sx); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.globalAlpha = alpha;
    }
    if (val > 1 && sx > 0.4) {
      if (!own) {
        hexPath(ctx, x, y, r * 0.66); ctx.strokeStyle = 'rgba(255,209,102,' + (val === 3 ? 0.75 : 0.5) + ')'; ctx.lineWidth = val === 3 ? 2 : 1.5; ctx.stroke();
        glow(ctx, x, y, s * 0.8, GOLD, val === 3 ? 0.28 : 0.16);
      }
      TA.text(ctx, String(val), x, y + 1, Math.round(s * (val === 3 ? 0.62 : 0.54)), own ? '#ffffff' : GOLD);
      if (val === 3) star(ctx, x, y - s * 0.48, s * 0.12, own ? '#ffffff' : GOLD);
    } else if (!own) {
      ctx.fillStyle = 'rgba(120,150,255,0.25)'; ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function star(ctx, x, y, r, col) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) { var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }

  function draw(g, ctx) {
    if (!BG) BG = buildBg();
    ctx.drawImage(BG, 0, 0, W, H);
    if (!S) return;
    var B = S.B, i, alpha = 1;
    if (S.phase === 'end' && S.phaseT > (S.demo ? 0.9 : 2.0) && (S.endWin || S.demo)) alpha = C(1 - (S.phaseT - (S.demo ? 0.9 : 2.0)) / 0.35, 0, 1);
    // board plate
    ctx.globalAlpha = 0.5 * alpha;
    TA.rrect(ctx, 6, BOARD_TOP - 4, W - 12, BOARD_BOT - BOARD_TOP + 8, 18);
    ctx.fillStyle = 'rgba(17,21,34,0.55)'; ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.18)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.globalAlpha = 1;
    for (i = 0; i < B.N; i++) drawCell(g, ctx, i, alpha);
    // legal moves for you
    var pul = 0.5 + 0.5 * Math.sin(g.t * 5);
    if (S.phase === 'you') {
      var strong = (S.b === 0 && S.turns < 4) || S.nudge > 0;
      ctx.setLineDash([5, 4]);
      for (i = 0; i < B.N; i++) {
        if (!S.legalSet[i]) continue;
        hexPath(ctx, B.x[i], B.y[i], B.s * 0.8);
        ctx.strokeStyle = 'rgba(53,217,242,' + ((strong ? 0.55 : 0.3) + pul * (strong ? 0.4 : 0.2)) + ')';
        ctx.lineWidth = strong ? 2.4 : 1.6; ctx.lineDashOffset = -g.t * 12; ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    // rival scanning
    if (S.phase === 'rival' && S.scanI >= 0) {
      var sx = B.x[S.scanI], sy = B.y[S.scanI];
      glow(ctx, sx, sy, B.s * 1.1, S.turn === YOU ? CYAN : PINK, 0.5);
      hexPath(ctx, sx, sy, B.s * 0.82); ctx.strokeStyle = S.turn === YOU ? CYAN : PINK; ctx.lineWidth = 2; ctx.stroke();
    }
    // last rival move marker
    if (S.lastRiv >= 0 && S.phase === 'you' && !S.demo) {
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.35 + 0.3 * pul) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(B.x[S.lastRiv], B.y[S.lastRiv], B.s * 0.36, 0, 6.283); ctx.stroke();
    }
    // keyboard cursor
    if (S.kbd && S.cursor >= 0 && !S.demo && S.phase !== 'end') {
      var cx = B.x[S.cursor], cy = B.y[S.cursor], ok = S.legalSet[S.cursor] && S.phase === 'you';
      hexPath(ctx, cx, cy, B.s * (1.0 + pul * 0.05));
      ctx.strokeStyle = ok ? GREEN : 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.stroke();
      if (ok) glow(ctx, cx, cy, B.s * 1.2, GREEN, 0.3);
    }
  }

  function drawTop(g, ctx) {
    if (!S || S.demo) return;
    var B = S.B, me = points(B, S.disp, YOU), them = points(B, S.disp, RIV), total = 0, i;
    for (i = 0; i < B.N; i++) if (!B.kind[i]) total += B.val[i];
    // header
    TA.text(ctx, 'BOARD ' + (S.b + 1), 16, 16, 12, '#9aa6d8', 'left', '800');
    TA.text(ctx, 'vs ' + S.rival.name.toUpperCase(), W - 16, 16, 12, PINK, 'right', '800');
    var turnTxt = S.phase === 'you' ? 'YOUR TURN' : S.phase === 'rival' ? (S.turn === RIV ? 'RIVAL THINKING' + '...'.slice(0, 1 + ((g.t * 3) | 0) % 3) : '') : '';
    if (turnTxt) TA.text(ctx, turnTxt, W / 2, 16, 13, S.phase === 'you' ? CYAN : PINK, 'center', '900');
    // tug bar
    var bx = 16, bw = W - 32, by = 50, bh = 14;
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; TA.rrect(ctx, bx, by, bw, bh, 7); ctx.fill();
    var a = bw * me / total, b2 = bw * them / total;
    ctx.save(); TA.rrect(ctx, bx, by, bw, bh, 7); ctx.clip();
    var g1 = ctx.createLinearGradient(bx, 0, bx + a, 0); g1.addColorStop(0, BLUE); g1.addColorStop(1, CYAN);
    ctx.fillStyle = g1; ctx.fillRect(bx, by, a, bh);
    var g2 = ctx.createLinearGradient(bx + bw - b2, 0, bx + bw, 0); g2.addColorStop(0, PINK); g2.addColorStop(1, VIOLET);
    ctx.fillStyle = g2; ctx.fillRect(bx + bw - b2, by, b2, bh);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(W / 2 - 1, by - 3, 2, bh + 6);
    TA.text(ctx, 'YOU ' + me, bx, by - 11, 15, CYAN, 'left', '900');
    TA.text(ctx, them + ' RIVAL', bx + bw, by - 11, 15, PINK, 'right', '900');
    // footer
    var left = empties(B, S.own);
    TA.text(ctx, left + (left === 1 ? ' hex left' : ' hexes left'), W / 2, 584, 12, '#9aa6d8', 'center', '700');
    var rule = 'Touch a rival hex on 3 sides, more than its own colour, to flip it';
    TA.text(ctx, rule, W / 2, 606, 11.5, S.b === 0 ? '#e6ebff' : '#7f8ab8', 'center', '700');
    TA.text(ctx, 'Most points when the board fills wins. Gold hexes are worth 2 or 3', W / 2, 624, 10.5, '#6c76a3', 'center', '600');
    // coaching on the first turn
    if (S.b === 0 && S.phase === 'you' && S.turns < 2) {
      /* the hint sits in the gap below the board (or above it), never on the hexes */
      var bTop = 1e9, bBot = -1e9;
      for (var hi = 0; hi < B.N; hi++) { bTop = Math.min(bTop, B.y[hi] - B.s); bBot = Math.max(bBot, B.y[hi] + B.s); }
      var sy = bBot + 30 <= 572 ? Math.min(560, bBot + 8) - 1 : Math.max(70, (72 + bTop) / 2 - 12);
      ctx.fillStyle = 'rgba(6,9,24,0.88)'; TA.rrect(ctx, W / 2 - 128, sy - 1, 256, 24, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(53,217,242,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      TA.text(ctx, 'Tap a glowing hex next to your land', W / 2, sy + 11, 12.5, CYAN, 'center', '800');
    }
    // message
    if (S.msgT > 0) {
      ctx.globalAlpha = C(S.msgT / 0.3, 0, 1);
      ctx.fillStyle = 'rgba(6,9,24,0.9)'; TA.rrect(ctx, W / 2 - 140, 72, 280, 24, 12); ctx.fill();
      TA.text(ctx, S.msg, W / 2, 84, 12.5, GOLD, 'center', '800');
      ctx.globalAlpha = 1;
    }
    // banner
    if (S.bannerT > 0) {
      var age = S.bannerMax - S.bannerT, k = C(S.bannerT / 0.35, 0, 1) * C(age / 0.15, 0, 1);
      var sc = 1 + Math.max(0, 0.15 - age) * 2;
      ctx.globalAlpha = k;
      ctx.fillStyle = 'rgba(6,8,18,0.82)'; TA.rrect(ctx, 30, H * 0.42 - 44, W - 60, 88, 16); ctx.fill();
      ctx.strokeStyle = S.bannerCol; ctx.globalAlpha = k * 0.6; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = k;
      TA.text(ctx, S.banner, W / 2, H * 0.42 - 12, Math.round(30 * sc), S.bannerCol, 'center', '900');
      if (S.sub) TA.text(ctx, S.sub, W / 2, H * 0.42 + 22, 13, '#cfd8ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  if (/[?&]debug\b/.test(location.search)) window.__hex = function () {
    return { S: S, RIVALS: RIVALS, spec: spec, makeBoard: makeBoard, mirror: mirror, valid: valid,
      legal: legal, play: play, undo: undo, points: points, empties: empties, choose: choose };
  };

  TA.run({
    slug: 'hex-claim', width: W, height: H, maxScale: 1.25,
    coachAt: 0.13,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'New boards every run. Each win brings a bigger board and a smarter rival.' },
      { id: 'daily', label: "Today's run", hint: 'Same boards for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g, false); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (g.state() === 'ready') {
        if (!S || !S.demo) newRun(g, true);
        g.t += dt;
        update(g, dt);
      } else updateCosmetics(dt);
    },
    down: function (g, p) {
      var i = cellAt(p.x, p.y);
      if (i < 0) return;
      S.kbd = false; S.cursor = i; S.prefX = S.B.x[i];
      tryClaim(g, i);
    },
    key: function (g, k, e) {
      if (!S || S.demo) return;
      if (k === 'ArrowLeft' || k === 'KeyA') moveCursor(g, -1, 0);
      else if (k === 'ArrowRight' || k === 'KeyD') moveCursor(g, 1, 0);
      else if (k === 'ArrowUp' || k === 'KeyW') moveCursor(g, 0, -1);
      else if (k === 'ArrowDown' || k === 'KeyS') moveCursor(g, 0, 1);
      else if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') {
        if (!S.kbd) { S.kbd = true; if (S.cursor < 0) S.cursor = S.B.start[YOU]; }
        tryClaim(g, S.cursor);
      }
    }
  });
})();
