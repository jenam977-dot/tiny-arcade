/* Ring Sort — glowing rings stacked on pegs. Tap a peg to lift its top ring,
   tap another to drop it: only onto an empty peg or a ring of the same
   colour, and never higher than the peg allows. Sort every peg to one colour.
   Two twists: linked pairs (two rings welded together that always move as
   one and need two spaces), and locked pegs that stay shut until their key
   colour is fully sorted somewhere else.
   Every level starts from the sorted state and is scrambled backwards with
   moves that are legal in reverse, so it can always be solved. An A* solver
   with an admissible bound then proves it and sets par, the fewest moves.
   Endless: levels grow; running out of moves costs one of 3 hearts.
   Today's run: 5 seeded levels for everyone. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', ink: '#e6ebff', dim: '#8d96c2', red: '#FF5A6E', rod: '#2a3150' };
  /* ring colours, each with its own mark so colours never rely on hue alone */
  var PAL = [
    { c: '#8B5CF6', hi: '#c4b0ff', name: 'violet', mark: 'diamond' },
    { c: '#4D8DFF', hi: '#b3cdff', name: 'blue', mark: 'square' },
    { c: '#35D9F2', hi: '#b8f5ff', name: 'cyan', mark: 'dot' },
    { c: '#F472B6', hi: '#ffc4e3', name: 'pink', mark: 'tri' },
    { c: '#A3E635', hi: '#ddff9e', name: 'green', mark: 'plus' },
    { c: '#FFD166', hi: '#fff0c4', name: 'gold', mark: 'star' },
    { c: '#FF8A3D', hi: '#ffd0ad', name: 'orange', mark: 'bar' },
    { c: '#DCE3FF', hi: '#ffffff', name: 'silver', mark: 'cross' }
  ];
  var BTNS = [
    { id: 'undo', x: 16, y: 574, w: 116, h: 52, label: 'Undo', key: 'U' },
    { id: 'hint', x: 142, y: 574, w: 116, h: 52, label: 'Hint', key: 'H' },
    { id: 'reset', x: 268, y: 574, w: 116, h: 52, label: 'Reset', key: 'R' }
  ];
  var UNDOS = 3, HINT_COST = 25, HEARTS = 3, SOLVE_BUDGET = 120000;

  /* ================= core: rules, solver, generator ================= */
  /* A piece is one char: code = colour * 2 + pair bit (a pair is two welded
     rings of one colour). A peg is a string of pieces, bottom first. */
  function ch(c, pair) { return String.fromCharCode(97 + c * 2 + (pair ? 1 : 0)); }
  function code(s, i) { return s.charCodeAt(i) - 97; }
  function colOf(k) { return k >> 1; }
  function sizeOf(k) { return 1 + (k & 1); }
  function used(s) { var u = 0; for (var i = 0; i < s.length; i++) u += sizeOf(code(s, i)); return u; }
  function topCol(s) { return s.length ? colOf(code(s, s.length - 1)) : -1; }
  function topCode(s) { return s.length ? code(s, s.length - 1) : -1; }
  /* later rules: a tinted peg takes only its own colour; a bolted peg's
     bottom ring never leaves it. spec marks both kinds, so the solver never
     treats such a peg as one of the interchangeable plain pegs. */
  function tintOf(L, i) { return L.tint ? L.tint[i] : -1; }
  function boltedPeg(L, i) { return L.bolt ? (L.bolt >> i) & 1 : 0; }
  function lockedMask(L, open) { var m = 0; for (var i = 0; i < L.locks.length; i++) if (!(open & (1 << i))) m |= 1 << L.locks[i].peg; return m; }
  function full(L, s, c) { if (!s.length || used(s) !== L.H) return false; for (var i = 0; i < s.length; i++) if (colOf(code(s, i)) !== c) return false; return true; }
  function sortedPeg(L, s) { return s.length > 0 && full(L, s, colOf(code(s, 0))); }
  function isComplete(L, p, lm, c) { for (var i = 0; i < p.length; i++) if (!(lm & (1 << i)) && full(L, p[i], c)) return true; return false; }
  /* a lock opens the moment its key colour fills an open peg, and stays open */
  function openLocks(L, p, open) {
    var changed = true;
    while (changed) {
      changed = false;
      var lm = lockedMask(L, open);
      for (var i = 0; i < L.locks.length; i++) if (!(open & (1 << i)) && isComplete(L, p, lm, L.locks[i].key)) { open |= 1 << i; changed = true; }
    }
    return open;
  }
  /* why a move is not allowed ('' = allowed) */
  function whyNot(L, p, lm, a, b) {
    if (a === b) return 'same';
    if ((lm & (1 << a)) || (lm & (1 << b))) return 'lock';
    var A = p[a]; if (!A.length) return 'empty';
    if (A.length === 1 && boltedPeg(L, a)) return 'bolt';
    var k = topCode(A), B = p[b], tb = tintOf(L, b);
    if (tb >= 0 && colOf(k) !== tb) return 'tint';
    if (B.length && topCol(B) !== colOf(k)) return 'colour';
    if (used(B) + sizeOf(k) > L.H) return sizeOf(k) === 2 && used(B) + 1 <= L.H ? 'pairroom' : 'full';
    return '';
  }
  function canMove(L, p, lm, a, b) { return whyNot(L, p, lm, a, b) === ''; }
  function solved(L, p) { for (var i = 0; i < p.length; i++) if (p[i].length && !sortedPeg(L, p[i])) return false; return true; }
  function anyMove(L, p, open) {
    var lm = lockedMask(L, open);
    for (var a = 0; a < p.length; a++) for (var b = 0; b < p.length; b++) if (canMove(L, p, lm, a, b)) return true;
    return false;
  }
  function keyOf(L, p, open) {
    var lm = lockedMask(L, open) | (L.spec || 0), a = [], b = '';
    for (var i = 0; i < p.length; i++) if (lm & (1 << i)) b += i + ':' + p[i] + ','; else a.push(p[i]);
    a.sort();
    return a.join('|') + '#' + b;
  }
  /* Admissible bound: every piece above a peg's bottom run must move at least
     once, and of several bottom runs of one colour all but one must move. */
  function heur(L, p) {
    var h = 0, runs = {}, best = {};
    for (var i = 0; i < p.length; i++) {
      var s = p[i]; if (!s.length) continue;
      var c0 = colOf(code(s, 0)), j = 1;
      while (j < s.length && colOf(code(s, j)) === c0) j++;
      h += s.length - j;
      runs[c0] = (runs[c0] || 0) + j; best[c0] = Math.max(best[c0] || 0, j);
    }
    for (var c in runs) h += runs[c] - best[c];
    return h;
  }
  /* A* search (w = 1 gives the optimal answer). Returns {path:[[from,to],...]},
     {dead:true} when no layout reachable from here is sorted, or null when the
     node budget ran out first. */
  function solve(L, p0, open0, maxNodes, w) {
    w = w || 1;
    open0 = openLocks(L, p0, open0 || 0);
    var nodesP = [p0], nodesO = [open0], nodesG = [0], par = [-1], mv = [null];
    var heap = [], hf = [], seen = {};
    function better(x, y) { return hf[x] < hf[y] || (hf[x] === hf[y] && nodesG[heap[x]] > nodesG[heap[y]]); }
    function swap(x, y) { var t = heap[x]; heap[x] = heap[y]; heap[y] = t; t = hf[x]; hf[x] = hf[y]; hf[y] = t; }
    function push(i, f) {
      heap.push(i); hf.push(f); var k = heap.length - 1;
      while (k > 0) { var q = (k - 1) >> 1; if (better(k, q)) { swap(k, q); k = q; } else break; }
    }
    function pop() {
      var top = heap[0], lh = heap.pop(), lf = hf.pop();
      if (heap.length) {
        heap[0] = lh; hf[0] = lf; var k = 0, n = heap.length;
        for (;;) { var l = 2 * k + 1, r = l + 1, m = k; if (l < n && better(l, m)) m = l; if (r < n && better(r, m)) m = r; if (m === k) break; swap(k, m); k = m; }
      }
      return top;
    }
    seen[keyOf(L, p0, open0)] = 0;
    push(0, w * heur(L, p0));
    var expanded = 0;
    while (heap.length) {
      var i = pop(), p = nodesP[i], op = nodesO[i], g = nodesG[i];
      if (solved(L, p)) {
        var path = []; while (par[i] >= 0) { path.unshift(mv[i]); i = par[i]; }
        return { path: path, nodes: expanded };
      }
      if (seen[keyOf(L, p, op)] < g) continue;
      if (++expanded > maxNodes) return null;
      var lm = lockedMask(L, op), spec = L.spec || 0;
      for (var a = 0; a < p.length; a++) {
        if (!p[a].length || (lm & (1 << a))) continue;
        var emptyTried = false;
        for (var b = 0; b < p.length; b++) {
          if (!canMove(L, p, lm, a, b)) continue;
          /* all open plain empty pegs are alike; a lone piece to one changes nothing */
          if (!p[b].length && !(spec & (1 << b))) { if (emptyTried) continue; emptyTried = true; if (p[a].length === 1 && !(spec & (1 << a))) continue; }
          var A = p[a], np = p.slice();
          np[a] = A.slice(0, -1); np[b] = p[b] + A.charAt(A.length - 1);
          var no = openLocks(L, np, op), key = keyOf(L, np, no), ng = g + 1;
          if (seen[key] !== undefined && seen[key] <= ng) continue;
          seen[key] = ng;
          var j = nodesP.length; nodesP.push(np); nodesO.push(no); nodesG.push(ng); par.push(i); mv.push([a, b]);
          push(j, ng + w * heur(L, np));
        }
      }
    }
    return { dead: true, nodes: expanded };
  }

  /* Generator. Start sorted, then walk backwards: a reverse step lifts a top
     piece that sits on its own colour (or alone) and puts it anywhere with
     room, so the forward move that undoes it is always legal. Locks are added
     in reverse too: while the key colour is still complete, a peg is frozen
     shut, and the walk then never touches it again. The final layout is the
     most tangled one a small beam search finds, and A* proves it and sets par. */
  function gen(P, r) {
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    var best = null, K = P.K, HH = P.H, n = K + P.E, L0 = { H: HH };
    for (var attempt = 0; attempt < P.tries; attempt++) {
      var c, i, q;
      var pairs = []; for (c = 0; c < K; c++) pairs.push(0);
      var left = P.P, guard = 0;
      while (left > 0 && guard++ < 300) { c = Math.floor(r() * K); if (pairs[c] < Math.floor(HH / 2) && (pairs[c] < 1 || r() < 0.25)) { pairs[c]++; left--; } }
      var pegs = [];
      for (c = 0; c < K; c++) {
        var pcs = []; for (i = 0; i < pairs[c]; i++) pcs.push(ch(c, 1)); for (i = 0; i < HH - 2 * pairs[c]; i++) pcs.push(ch(c, 0));
        pegs.push(shuffle(pcs).join(''));
      }
      for (i = 0; i < P.E; i++) pegs.push('');
      shuffle(pegs);
      /* tinted and bolted pegs are picked from the sorted layout (P.T / P.B > 0 only,
         so older levels draw exactly the same numbers as before) */
      var tint = null, boltM = 0, specM = 0;
      if (P.T || P.B) {
        tint = []; for (i = 0; i < n; i++) tint.push(-1);
        var fullIx = []; for (i = 0; i < n; i++) if (pegs[i].length) fullIx.push(i);
        shuffle(fullIx);
        for (i = 0; i < P.T; i++) { tint[fullIx[i]] = colOf(code(pegs[fullIx[i]], 0)); specM |= 1 << fullIx[i]; }
        for (i = P.T; i < P.T + P.B; i++) { boltM |= 1 << fullIx[i]; specM |= 1 << fullIx[i]; }
      }
      var ks = []; for (c = 0; c < K; c++) ks.push(c);
      var keys = shuffle(ks).slice(0, P.Lk), locks = [], lockedM = 0, last = null;
      var pegOfKey = function (k) { for (var z = 0; z < n; z++) if (full(L0, pegs[z], k)) return z; return -1; };
      var revMoves = function (cur, block) {
        var out = [];
        for (var y = 0; y < n; y++) {
          if ((block & (1 << y)) || !cur[y].length) continue;
          var Y = cur[y], k = topCode(Y), rest = Y.slice(0, -1);
          if (rest.length && topCol(rest) !== colOf(k)) continue;
          if (!rest.length && (boltM & (1 << y))) continue;
          for (var x = 0; x < n; x++) {
            if (x === y || (block & (1 << x)) || used(cur[x]) + sizeOf(k) > HH) continue;
            if (tint && tint[x] >= 0 && tint[x] !== colOf(k)) continue;
            out.push([y, x]);
          }
        }
        return out;
      };
      var applyRev = function (cur, m) { var np = cur.slice(), Y = cur[m[0]]; np[m[1]] = cur[m[1]] + Y.charAt(Y.length - 1); np[m[0]] = Y.slice(0, -1); return np; };
      var walk = function (count, block) {
        for (var s = 0; s < count; s++) {
          var ms = revMoves(pegs, block).filter(function (m) { return !(last && last[0] === m[1] && last[1] === m[0]); });
          if (!ms.length) return;
          var wsum = 0, ws = ms.map(function (m) { var wv = pegs[m[1]].length ? (topCol(pegs[m[1]]) !== topCol(pegs[m[0]]) ? 3 : 1) : 0.6; wsum += wv; return wv; });
          var pick = r() * wsum, mi = 0;
          for (; mi < ms.length - 1; mi++) { pick -= ws[mi]; if (pick <= 0) break; }
          pegs = applyRev(pegs, ms[mi]); last = [ms[mi][0], ms[mi][1]];
        }
      };
      var beam = function (count, block, width) {
        var pop = [{ p: pegs, h: -1 }], bestS = pop[0];
        for (var s = 0; s < count; s++) {
          var next = [], seenB = {};
          for (var bi = 0; bi < pop.length; bi++) {
            var ms = revMoves(pop[bi].p, block);
            for (var mi = 0; mi < ms.length; mi++) {
              var np = applyRev(pop[bi].p, ms[mi]), kk = np.join('|');
              if (seenB[kk]) continue; seenB[kk] = 1;
              next.push({ p: np, h: heur(L0, np) + r() });
            }
          }
          if (!next.length) break;
          next.sort(function (u, v) { return v.h - u.h; });
          pop = next.slice(0, width);
          if (pop[0].h > bestS.h) bestS = pop[0];
        }
        pegs = bestS.p;
      };
      var per = Math.ceil(P.steps / (P.Lk + 1)), fail = false;
      for (var li = P.Lk - 1; li >= -1; li--) {
        var unt = 0;
        for (q = 0; q <= li; q++) { var kp = pegOfKey(keys[q]); if (kp >= 0) unt |= 1 << kp; }
        if (li === -1) beam(P.steps - per * P.Lk, lockedM, 10);
        else walk(per, lockedM | unt);
        if (li >= 0) {
          var kp2 = pegOfKey(keys[li]);
          if (kp2 < 0) { fail = true; break; }
          var opts = [];
          for (q = 0; q < n; q++) if (!(lockedM & (1 << q)) && !(unt & (1 << q)) && !(specM & (1 << q)) && q !== kp2) opts.push(q);
          var stuff = opts.filter(function (z) { return pegs[z].length; });
          var pl = (stuff.length && r() < 0.75) ? stuff[Math.floor(r() * stuff.length)] : opts[Math.floor(r() * opts.length)];
          if (pl === undefined) { fail = true; break; }
          locks.unshift({ peg: pl, key: keys[li] });
          lockedM |= 1 << pl; last = null;
        }
      }
      if (fail || locks.length !== P.Lk) continue;
      var L = { H: HH, K: K, n: n, locks: locks };
      if (tint) { L.tint = tint; L.bolt = boltM; L.spec = specM; }
      var bad = false;
      for (q = 0; q < n; q++) if (sortedPeg(L, pegs[q])) bad = true;
      if (bad) continue;
      var res = solve(L, pegs, 0, SOLVE_BUDGET, 1);
      if (!res || !res.path) continue;
      var cand = { L: L, start: pegs.slice(), par: res.path.length, sol: res.path };
      if (cand.par >= P.minPar) return cand;
      if (!best || cand.par > best.par) best = cand;
    }
    return best;
  }

  /* ================= level table ================= */
  /* K colours, H peg height, E empty pegs, P linked pairs, Lk locks, minPar */
  var TABLE = [null,
    [3, 3, 2, 0, 0, 6], [3, 4, 2, 0, 0, 9], [4, 4, 2, 1, 0, 12], [4, 4, 2, 1, 1, 11], [5, 4, 2, 2, 1, 13],
    [5, 4, 2, 3, 1, 13], [6, 4, 2, 3, 1, 15], [6, 4, 2, 3, 2, 15], [7, 4, 2, 3, 2, 17], [7, 4, 2, 4, 2, 18],
    [6, 5, 2, 4, 2, 19], [7, 5, 2, 4, 2, 21], [8, 4, 2, 4, 2, 19], [8, 5, 2, 5, 2, 22], [8, 5, 2, 5, 3, 23],
    /* 16-20: one new rule per level, then the final level uses them all.
       extra columns: T tinted pegs, B bolted pegs */
    [7, 5, 2, 4, 2, 21, 1, 0], [7, 5, 2, 4, 2, 21, 0, 1], [6, 4, 1, 2, 1, 14, 0, 0], [7, 6, 2, 4, 2, 23, 0, 0], [8, 5, 2, 5, 2, 23, 1, 1]
  ];
  var FINAL = 20;
  var DAILY_SET = [2, 5, 8, 11, 14];
  function params(n) {
    var t, extra = 0;
    if (n < TABLE.length) t = TABLE[n];
    else { t = TABLE[16 + (n - TABLE.length) % 5]; extra = Math.min(4, Math.floor((n - TABLE.length) / 5) + 1); }
    return { K: t[0], H: t[1], E: t[2], P: t[3], Lk: t[4], minPar: t[5] + extra, T: t[6] || 0, B: t[7] || 0, steps: t[0] * t[1] * 2, tries: 6 };
  }
  /* slack beyond par before the moves run out shrinks as levels go on */
  function limitFor(par, n) {
    if (n > FINAL) return par + Math.max(1, 5 - Math.floor((n - FINAL - 1) / 2));   /* Encore: the room past par shrinks every 2 levels */
    return par + Math.max(6, Math.ceil(par * (1.0 - 0.02 * Math.min(n, 16))));
  }
  function twoStar(par) { return par + Math.max(2, Math.ceil(par * 0.25)); }
  function starsFor(moves, par, hinted) { var s = moves <= par ? 3 : moves <= twoStar(par) ? 2 : 1; return hinted ? Math.min(2, s) : s; }

  /* ================= run state ================= */
  var S;
  function newRun(g) {
    S = {
      daily: g.mode === 'daily', n: 0, Lv: null, p: [], open: 0, moves: 0, limit: 0, undos: UNDOS, hist: [],
      held: -1, anim: null, phase: 'enter', phaseT: 0, hearts: HEARTS, cleared: 0, stars: 0, perfect: 0, streak: 0, bestStreak: 0,
      hints: 0, levelHint: false, hint: null, cursor: 0, kbd: false, msg: '', msgT: 0, msgWarn: false,
      banner: '', sub: '', bannerT: 0, bannerMax: 1, pulse: [], shakeP: [], done: [], lockFx: [], next: null, seeds: [],
      clock: 0, result: null, totalMoves: 0, totalPar: 0, seenPair: false, seenLock: false, seenTall: false,
      seenTint: false, seenBolt: false, seenSpare: false, seenTaller: false, focus: null, beatFinal: false,
      press: null, dead: false, motes: [], failed: 0
    };
    for (var m = 0; m < 26; m++) S.motes.push({ x: Math.random() * W, y: Math.random() * H, v: 6 + Math.random() * 14, r: 0.6 + Math.random() * 1.4, c: PAL[m % 6].c });
    if (S.daily) for (var i = 0; i < DAILY_SET.length; i++) S.seeds.push(Math.floor(g.rng() * 4294967296));
    loadLevel(g, makeLevel(g, 1));
  }
  function levelParams(n) { return params(S.daily ? DAILY_SET[n - 1] : n); }
  function makeLevel(g, n) {
    var seed = S.daily ? S.seeds[n - 1] : Math.floor(g.rng() * 4294967296);
    var r = TA.rng(seed), P = levelParams(n), lv = gen(P, r);
    /* colour order is shuffled per level so every level looks fresh */
    var order = [0, 1, 2, 3, 4, 5, 6, 7];
    for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    lv.pal = order; lv.n = n; lv.P = P;
    return lv;
  }
  function loadLevel(g, lv, retry) {
    S.Lv = lv; S.n = lv.n;
    S.p = lv.start.slice(); S.open = openLocks(lv.L, S.p, 0);
    S.moves = 0; S.limit = limitFor(lv.par, S.daily ? DAILY_SET[S.n - 1] : S.n); S.undos = UNDOS; S.hist = [];
    S.held = -1; S.anim = null; S.hint = null; S.levelHint = false; S.dead = false; S.result = null;
    S.pulse = []; S.shakeP = []; S.done = []; S.lockFx = [];
    for (var i = 0; i < S.p.length; i++) { S.pulse.push(0); S.shakeP.push(0); S.done.push(false); S.lockFx.push(0); }
    S.cursor = Math.min(S.cursor, S.p.length - 1);
    S.phase = 'enter'; S.phaseT = 0; S.tapGuard = S.cleared || S.failed ? 0.35 : 0;
    S.banner = S.daily ? 'LEVEL ' + S.n + ' / ' + DAILY_SET.length : S.n > FINAL ? 'ENCORE ' + (S.n - FINAL) : S.n === FINAL ? 'FINAL LEVEL' : 'LEVEL ' + S.n + ' / ' + FINAL;
    S.sub = 'Par ' + lv.par + ' moves';
    S.bannerT = 1.6;
    if (!retry) S.focus = null;
    if (retry) { S.sub = 'Try again: par ' + lv.par; }
    else if (S.n === FINAL && !S.daily) { S.sub = 'Every rule at once. Sort it to win!'; S.bannerT = 2.6; }
    else if (S.n === 1 && !S.daily) { S.sub = 'Sort every peg to one colour'; S.bannerT = 2.2; }
    if (!retry && lv.P.P > 0 && !S.seenPair) { S.seenPair = true; S.sub = 'New: linked pairs move together'; S.bannerT = 2.4; }
    else if (!retry && lv.P.Lk > 0 && !S.seenLock) { S.seenLock = true; S.sub = 'New: locks open when their colour is sorted'; S.bannerT = 2.6; }
    else if (!retry && lv.P.H >= 5 && !S.seenTall) { S.seenTall = true; S.sub = 'New: taller pegs, 5 rings each'; S.bannerT = 2.4; }
    else if (!retry && lv.P.T > 0 && !S.seenTint) { S.seenTint = true; newRule('New: a tinted peg', 'tint', 'The tinted peg takes only its own colour. Every other colour bounces off it.'); }
    else if (!retry && lv.P.B > 0 && !S.seenBolt) { S.seenBolt = true; newRule('New: a bolted ring', 'bolt', 'The bottom ring with bolts never moves. Build its colour on top of it.'); }
    else if (!retry && lv.P.E === 1 && !S.seenSpare) { S.seenSpare = true; newRule('New: one peg fewer', 'none', 'Only one peg more than there are colours: very little room. Plan before you lift.'); }
    else if (!retry && lv.P.H >= 6 && !S.seenTaller) { S.seenTaller = true; newRule('New: the tallest pegs', 'none', 'Six rings high: more room, and longer stacks to untangle.'); }
    if (retry && S.focus) { S.focus.t = 0; flashMsg(S.focus.text); S.msgT = 6; }
    S.bannerMax = S.bannerT;
    if (!retry) S.next = null;
    g.stat('level', S.daily ? S.n + '/' + DAILY_SET.length : S.n);
    g.stat('moves', '0/' + S.limit);
  }

  /* a new rule: banner, a glow on the peg it lives on, and the rule spelled
     out above the buttons until the first move */
  function newRule(title, kind, text) {
    var L = S.Lv.L, peg = -1, i;
    for (i = 0; i < S.p.length && peg < 0; i++) {
      if (kind === 'tint' && tintOf(L, i) >= 0) peg = i;
      else if (kind === 'bolt' && boltedPeg(L, i)) peg = i;
      else if (kind === 'spare' && !S.p[i].length) peg = i;
    }
    S.sub = title; S.bannerT = 2.6;
    S.focus = { peg: peg, kind: kind, text: text, t: 0 };
    flashMsg(text); S.msgT = 7;
    TA.tone({ f: 660, f2: 990, d: 0.16, type: 'triangle', v: 0.12, at: 0.2 });
    TA.tone({ f: 990, f2: 1320, d: 0.2, type: 'triangle', v: 0.1, at: 0.36 });
  }

  /* ================= geometry ================= */
  function layout() {
    var n = S.p.length, Hh = S.Lv.L.H, rows = n <= 5 ? 1 : 2;
    var top = rows === 1 ? Math.ceil(n) : Math.ceil(n / 2);
    var rh = rows === 1 ? (Hh >= 6 ? 22 : Hh >= 5 ? 26 : 30) : (Hh >= 6 ? 18 : Hh >= 5 ? 21 : 25);
    var out = [];
    for (var i = 0; i < n; i++) {
      var row = i < top ? 0 : 1, inRow = row === 0 ? top : n - top, col = row === 0 ? i : i - top;
      var sp = Math.min(80, 384 / inRow), x = W / 2 + (col - (inRow - 1) / 2) * sp;
      var base = rows === 1 ? Math.round(345 + Hh * rh / 2) : (row === 0 ? 306 : 516);
      var rw = Math.min(62, sp - 14);
      var rodTop = base - Hh * rh - 18;
      out.push({ x: x, base: base, rh: rh, rw: rw, rodTop: rodTop, liftY: rodTop - 22, hit: { x: x - sp / 2, y: rodTop - 58, w: sp, h: base - rodTop + 76 }, row: row });
    }
    return out;
  }
  var LAY = null;
  function geo(i) { return LAY[i]; }
  function pieceY(i, slot, size) { var G = geo(i); return G.base - 4 - (slot + size / 2) * G.rh; }
  function pegAt(p) {
    for (var i = 0; i < LAY.length; i++) { var h = LAY[i].hit; if (p.x >= h.x && p.x < h.x + h.w && p.y >= h.y && p.y < h.y + h.h) return i; }
    return -1;
  }
  function lockOf(i) { var L = S.Lv.L; for (var k = 0; k < L.locks.length; k++) if (L.locks[k].peg === i) return k; return -1; }
  function isLocked(i) { var k = lockOf(i); return k >= 0 && !(S.open & (1 << k)); }
  function palOf(c) { return PAL[S.Lv.pal[c]]; }

  /* ================= moves ================= */
  function flashMsg(m, warn) { S.msg = m; S.msgT = 2.8; S.msgWarn = !!warn; }
  function finishAnim() { S.anim = null; }
  function tapPeg(g, i) {
    if (S.phase === 'enter') { S.phase = 'play'; S.phaseT = 0; }
    if (S.phase !== 'play') return;
    if (S.anim) finishAnim();
    var L = S.Lv.L;
    if (S.held < 0) {
      if (isLocked(i)) { lockedTap(g, i); return; }
      if (!S.p[i].length) { g.sfx('miss'); S.shakeP[i] = 0.25; return; }
      if (S.p[i].length === 1 && boltedPeg(L, i)) { illegal(g, i, 'bolt'); return; }
      S.held = i; S.pulse[i] = 0.2;
      var k = topCode(S.p[i]);
      TA.tone({ f: 330 + colOf(k) * 30, f2: 620 + colOf(k) * 40, d: 0.09, type: 'triangle', v: 0.14 });
      var G = geo(i);
      g.fx.burst(G.x, G.liftY, palOf(colOf(k)).c, 5, 80, 2, 0.3);
      return;
    }
    var a = S.held;
    if (i === a) { S.held = -1; g.sfx('land'); return; }
    var why = whyNot(L, S.p, lockedMask(L, S.open), a, i);
    if (why) { illegal(g, i, why); return; }
    doMove(g, a, i, true);
  }
  function lockedTap(g, i) {
    var lk = S.Lv.L.locks[lockOf(i)];
    g.sfx('miss'); S.shakeP[i] = 0.3; S.lockFx[i] = 0.4;
    flashMsg('Locked. Sort a full peg of ' + palOf(lk.key).name + ' to open it.', true);
  }
  function illegal(g, i, why) {
    S.shakeP[i] = 0.3; g.sfx('miss'); g.buzz(12);
    var G = geo(i); g.fx.burst(G.x, G.rodTop, COL.red, 6, 90, 2, 0.3);
    if (why === 'lock') { lockedTap(g, i); return; }
    if (why === 'tint') flashMsg('This tinted peg takes only ' + palOf(tintOf(S.Lv.L, i)).name + ' rings.', true);
    else if (why === 'bolt') flashMsg('That ring is bolted down. Stack its colour on top of it.', true);
    else if (why === 'colour') flashMsg('Only onto the same colour, or onto an empty peg.', true);
    else if (why === 'pairroom') flashMsg('A linked pair needs two free spaces.', true);
    else flashMsg('That peg is full.', true);
  }
  function doMove(g, a, b, byPlayer) {
    var L = S.Lv.L, A = S.p[a], piece = A.charAt(A.length - 1), k = piece.charCodeAt(0) - 97;
    var toSlot = used(S.p[b]);
    S.p[a] = A.slice(0, -1); S.p[b] = S.p[b] + piece;
    S.hist.push({ a: a, b: b, open: S.open });
    S.held = -1; S.hint = null;
    var ga = geo(a), gb = geo(b);
    S.anim = { k: k, b: b, x0: ga.x, y0: ga.liftY - sizeOf(k) * ga.rh / 2, x1: gb.x, y1: pieceY(b, toSlot, sizeOf(k)), lift: gb.liftY, t: 0, dur: 0.2 };
    S.moves++; S.totalMoves++;
    if (S.focus && byPlayer) S.focus = null;
    g.stat('moves', S.moves + '/' + S.limit);
    var oldOpen = S.open;
    S.open = openLocks(L, S.p, S.open);
    afterMove(g, b, k, oldOpen);
  }
  function afterMove(g, b, k, oldOpen) {
    var L = S.Lv.L, i;
    /* newly finished pegs */
    for (i = 0; i < S.p.length; i++) {
      var now = sortedPeg(L, S.p[i]);
      if (now && !S.done[i]) {
        S.done[i] = true;
        var G = geo(i), pc = palOf(colOf(code(S.p[i], 0))).c;
        S.pulse[i] = 0.6;
        g.fx.ring(G.x, (G.base + G.rodTop) / 2, pc, 70, 0.45);
        g.fx.burst(G.x, G.rodTop, pc, 22, 220, 2.8, 0.6);
        g.addScore(10); g.fx.text(G.x, G.rodTop - 26, '+10', pc, 16);
        [0, 2, 4].forEach(function (s, ix) { TA.tone({ f: TA.note(s + colOf(k) % 3, 523), d: 0.14, type: 'triangle', v: 0.12, at: 0.08 + ix * 0.06 }); });
      } else if (!now) S.done[i] = false;
    }
    /* locks that just opened */
    for (i = 0; i < L.locks.length; i++) {
      if ((S.open & (1 << i)) && !(oldOpen & (1 << i))) {
        var pg = L.locks[i].peg, G2 = geo(pg), kc = palOf(L.locks[i].key).c;
        S.lockFx[pg] = 1; S.pulse[pg] = 0.6;
        g.fx.burst(G2.x, G2.rodTop - 14, kc, 30, 260, 3, 0.7); g.fx.ring(G2.x, G2.rodTop - 14, kc, 90, 0.5);
        g.fx.flash(kc, 0.14); g.fx.shake(5, 0.2); g.sfx('power'); g.buzz(20);
        flashMsg('Unlocked! That peg is free to use now.');
      }
    }
    TA.tone({ f: TA.note(colOf(k) + 2, 262), f2: TA.note(colOf(k) + 2, 262) * 1.5, d: 0.08, type: 'triangle', v: 0.14, at: 0.16 });
    if (solved(L, S.p)) { levelClear(g); return; }
    if (S.moves >= S.limit) { outOfMoves(g); return; }
    S.dead = false;
    if (!anyMove(L, S.p, S.open)) { S.dead = true; flashMsg('No moves left. Undo or Reset.', true); return; }
    var chk = solve(L, S.p, S.open, 2500, 1.5);
    if (chk && chk.dead) { S.dead = true; flashMsg('Dead end: this layout can no longer be sorted. Undo or Reset.', true); }
    if (S.moves === S.Lv.par + 1 && !S.dead) flashMsg('Over par. Finish within ' + twoStar(S.Lv.par) + ' for 2 stars.');
    else if (S.limit - S.moves <= 3 && !S.dead) { flashMsg((S.limit - S.moves) + (S.limit - S.moves === 1 ? ' move' : ' moves') + ' left!', true); TA.tone({ f: 880, f2: 660, d: 0.09, type: 'square', v: 0.08 }); }
  }
  function undo(g) {
    if (S.phase !== 'play') return;
    if (S.held >= 0) { S.held = -1; g.sfx('land'); return; }
    if (!S.hist.length) { g.sfx('miss'); flashMsg('Nothing to undo'); return; }
    if (S.undos <= 0) { g.sfx('miss'); flashMsg('No undos left on this level. Reset starts it over.', true); return; }
    var h = S.hist.pop(), B = S.p[h.b], piece = B.charAt(B.length - 1);
    S.p[h.b] = B.slice(0, -1); S.p[h.a] += piece; S.open = h.open;
    S.undos--; S.moves--; S.totalMoves--; S.anim = null; S.hint = null; S.dead = false;
    for (var i = 0; i < S.p.length; i++) S.done[i] = sortedPeg(S.Lv.L, S.p[i]);
    g.stat('moves', S.moves + '/' + S.limit);
    var G = geo(h.a);
    g.fx.burst(G.x, G.liftY, COL.violet, 10, 140, 2.4, 0.4); S.pulse[h.a] = 0.3;
    g.sfx('whoosh');
    flashMsg('Undone. ' + S.undos + (S.undos === 1 ? ' undo' : ' undos') + ' left on this level.');
  }
  function reset(g) {
    if (S.phase !== 'play') return;
    if (!S.hist.length) { g.sfx('miss'); flashMsg('Already at the start'); return; }
    S.p = S.Lv.start.slice(); S.open = openLocks(S.Lv.L, S.p, 0); S.hist = []; S.held = -1; S.anim = null; S.hint = null; S.dead = false;
    for (var i = 0; i < S.p.length; i++) { S.done[i] = false; S.pulse[i] = 0.3; }
    g.sfx('dash'); g.fx.flash(COL.violet, 0.12); g.fx.shake(3, 0.15);
    flashMsg('Back to the start. The move count keeps going.');
  }
  function hint(g) {
    if (S.phase !== 'play') return;
    if (S.hint) { S.pulse[S.hint.a] = 0.4; S.pulse[S.hint.b] = 0.4; return; }
    var L = S.Lv.L, res = solve(L, S.p, S.open, 40000, 1);
    if (!res) res = solve(L, S.p, S.open, 60000, 2.5);
    if (res && res.dead) { S.dead = true; flashMsg('No way to sort from here. Undo or Reset.', true); g.sfx('miss'); return; }
    if (!res || !res.path || !res.path.length) { flashMsg('Too tangled to see a way. Try Reset.', true); g.sfx('miss'); return; }
    var mv = res.path[0];
    if (S.held >= 0 && S.held !== mv[0]) S.held = -1;
    S.hint = { a: mv[0], b: mv[1], t: 0 };
    S.hints++; S.levelHint = true;
    var lost = Math.min(g.score, HINT_COST);
    if (lost > 0) { g.addScore(-lost); var gh = geo(mv[0]); g.fx.text(gh.x, gh.liftY - 20, '-' + lost, COL.gold, 17); }
    g.sfx('select');
    flashMsg('Move the glowing ring onto the arrow. This level now tops out at 2 stars.');
  }

  /* ================= level end ================= */
  function levelClear(g) {
    var lv = S.Lv, st = starsFor(S.moves, lv.par, S.levelHint), pts = (30 + 10 * lv.par) * st, left = (S.limit - S.moves) * 3;
    S.cleared++; S.stars += st; S.totalPar += lv.par;
    if (st === 3) { S.perfect++; S.streak++; } else S.streak = 0;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    var bonus = S.streak > 1 ? 40 * (S.streak - 1) : 0, heal = false;
    if (!S.daily && st === 3 && S.hearts < HEARTS && S.n <= FINAL) { S.hearts++; heal = true; }
    var fin = !S.daily && S.n === FINAL, finBonus = 0;
    if (fin) { finBonus = 300 + 100 * S.hearts; S.hearts = HEARTS; S.beatFinal = true; }
    g.addScore(pts + left + bonus + finBonus);
    S.result = { stars: st, pts: pts, left: left, bonus: bonus, heal: heal, moves: S.moves, par: lv.par, t: 0, shown: 0, fin: fin, finBonus: finBonus };
    S.phase = 'clear'; S.phaseT = 0; S.held = -1; S.hint = null;
    g.fx.flash('#ffffff', 0.12); g.fx.shake(4, 0.2);
    for (var i = 0; i < LAY.length; i++) if (S.p[i].length) g.fx.burst(LAY[i].x, LAY[i].rodTop, palOf(colOf(code(S.p[i], 0))).c, 14, 240, 2.6, 0.7);
    g.sfx('win'); g.buzz(25);
    if (fin) {
      g.fx.flash(COL.gold, 0.3); g.fx.shake(8, 0.4); g.fx.hitstop(0.08);
      for (var f = 0; f < 6; f++) g.fx.burst(60 + f * 56, 200 + (f % 2) * 60, PAL[f].c, 26, 300, 3.2, 1.1);
      [0, 2, 4, 7, 9, 12].forEach(function (s2, ix) { TA.tone({ f: TA.note(s2, 392), d: 0.22, type: 'triangle', v: 0.13, at: 0.25 + ix * 0.11 }); });
    }
  }
  function outOfMoves(g) {
    S.phase = 'fail'; S.phaseT = 0; S.held = -1; S.hint = null; S.failed++;
    g.fx.flash(COL.red, 0.35); g.fx.shake(9, 0.4); g.sfx('hurt'); g.buzz([40, 40, 80]);
    if (!S.daily) S.hearts--;
    S.banner = 'OUT OF MOVES'; S.sub = S.daily ? 'No stars for this level' : (S.hearts > 0 ? 'You lose a heart. Same level again.' : 'No hearts left');
    S.bannerT = S.bannerMax = 1.6;
    for (var i = 0; i < S.pulse.length; i++) S.shakeP[i] = 0.5;
  }
  function endRun(g) {
    if (S.daily) {
      g.over({ title: "Today's pegs sorted", message: 'Stars ' + S.stars + ' of ' + DAILY_SET.length * 3 + '. Same 5 levels for everyone today.',
        stats: [['Stars', S.stars + '/' + DAILY_SET.length * 3], ['Moves', S.totalMoves], ['Total par', S.totalPar], ['Hints', S.hints]] });
    } else {
      g.over({ title: 'Out of hearts', message: S.beatFinal ? 'You beat the final level and reached Encore ' + (S.n - FINAL) + '.' : 'You reached level ' + S.n + ' of ' + FINAL + '. Fewer moves earn more points, and a 3-star level gives a heart back.',
        stats: [['Levels', S.cleared], ['Stars', S.stars], ['3-star', S.perfect], ['Best streak', S.bestStreak]] });
    }
  }
  function nextLevel(g) {
    if (S.daily && S.n >= DAILY_SET.length) { S.phase = 'done'; endRun(g); return; }
    var lv = S.next || makeLevel(g, S.n + 1);
    loadLevel(g, lv);
  }

  /* ================= update ================= */
  function update(g, dt) {
    S.clock += dt; S.phaseT += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.press) { S.press.t -= dt; if (S.press.t <= 0) S.press = null; }
    for (var i = 0; i < S.pulse.length; i++) {
      if (S.pulse[i] > 0) S.pulse[i] = Math.max(0, S.pulse[i] - dt);
      if (S.shakeP[i] > 0) S.shakeP[i] = Math.max(0, S.shakeP[i] - dt);
      if (S.lockFx[i] > 0 && !isLocked(i)) S.lockFx[i] = Math.max(0, S.lockFx[i] - dt * 0.9);
      else if (S.lockFx[i] > 0) S.lockFx[i] = Math.max(0, S.lockFx[i] - dt * 2);
    }
    if (S.anim) {
      S.anim.t += dt;
      if (S.anim.t >= S.anim.dur) {
        var A = S.anim, pc = palOf(colOf(A.k)).c;
        g.fx.burst(A.x1, A.y1, pc, 6, 110, 2.2, 0.35);
        S.pulse[A.b] = Math.max(S.pulse[A.b], 0.15);
        S.anim = null;
      }
    }
    if (S.hint) S.hint.t += dt;
    updateMotes(dt);
    if (S.phase === 'enter') {
      if (S.phaseT > 0.7) { S.phase = 'play'; S.phaseT = 0; }
    } else if (S.phase === 'play') {
      /* build the next level while the player thinks (one short hitch) */
      if (!S.next && S.phaseT > 0.5 && !(S.daily && S.n >= DAILY_SET.length)) S.next = makeLevel(g, S.n + 1);
    } else if (S.phase === 'clear') {
      var R = S.result; R.t += dt;
      while (R.shown < R.stars && R.t > 0.35 + R.shown * 0.28) {
        g.sfx('coin', R.shown * 2 + 2);
        var sx = W / 2 + (R.shown - 1) * 66, sy = 268;
        g.fx.burst(sx, sy, R.shown === 2 ? COL.green : COL.gold, 14, 200, 2.6, 0.5);
        R.shown++;
        if (R.shown === 3) g.sfx('combo', 6 + Math.min(6, S.streak));
      }
      if (S.phaseT > (R.fin ? 5 : 2.6)) nextLevel(g);
    } else if (S.phase === 'fail') {
      if (S.phaseT > 1.5) {
        if (S.daily) { S.result = null; nextLevel(g); }
        else if (S.hearts > 0) loadLevel(g, S.Lv, true);
        else { S.phase = 'done'; endRun(g); }
      }
    }
  }
  function updateMotes(dt) {
    for (var i = 0; i < S.motes.length; i++) { var m = S.motes[i]; m.y -= m.v * dt; if (m.y < -4) { m.y = H + 4; m.x = Math.random() * W; } }
  }

  /* ================= input ================= */
  function inBtn(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
  function press(g, id) {
    S.press = { id: id, t: 0.15 };
    if (S.phase === 'enter') { S.phase = 'play'; S.phaseT = 0; }
    if (id === 'undo') undo(g); else if (id === 'hint') hint(g); else reset(g);
  }
  function down(g, p) {
    if (S.phase === 'clear' && S.phaseT > 0.9) { S.phaseT = 99; return; }
    if (S.phase !== 'play' && S.phase !== 'enter') return;
    for (var k = 0; k < BTNS.length; k++) if (inBtn(p, BTNS[k])) { press(g, BTNS[k].id); return; }
    var i = pegAt(p);
    if (S.phase === 'enter' && S.phaseT < S.tapGuard) return; /* a tap meant for the last level's card */
    if (i < 0) { if (S.held >= 0) { S.held = -1; g.sfx('land'); } return; }
    S.kbd = false; S.cursor = i;
    tapPeg(g, i);
  }
  function moveCursor(dx, dy) {
    var cur = LAY[S.cursor], best = -1, bs = 1e9;
    for (var i = 0; i < LAY.length; i++) {
      if (i === S.cursor) continue;
      var ox = LAY[i].x - cur.x, oy = LAY[i].base - cur.base;
      var along = ox * dx + oy * dy, perp = Math.abs(ox * dy - oy * dx);
      if (along < 10) continue;
      var sc = along + perp * 2.2;
      if (sc < bs) { bs = sc; best = i; }
    }
    if (best < 0 && dx) best = (S.cursor + dx + LAY.length) % LAY.length;
    if (best >= 0) S.cursor = best;
  }
  function key(g, code2, e) {
    if (S.phase === 'clear') { if (S.phaseT > 0.9 && (code2 === 'Space' || code2 === 'Enter')) S.phaseT = 99; return; }
    if (S.phase !== 'play' && S.phase !== 'enter') return;
    if (code2 === 'KeyU' || code2 === 'KeyZ' || code2 === 'Backspace') { press(g, 'undo'); return; }
    if (code2 === 'KeyH') { press(g, 'hint'); return; }
    if (code2 === 'KeyR') { press(g, 'reset'); return; }
    var dm = /^(Digit|Numpad)(\d)$/.exec(code2);
    if (dm) { var d = +dm[2], idx = d === 0 ? 9 : d - 1; if (idx < S.p.length) { S.cursor = idx; S.kbd = true; tapPeg(g, idx); } return; }
    if (code2 === 'Space' || code2 === 'Enter') {
      if (e && e.preventDefault) e.preventDefault();
      if (!S.kbd) { S.kbd = true; g.sfx('blip'); if (S.held >= 0) S.cursor = S.held; return; }
      tapPeg(g, S.cursor); return;
    }
    if (code2 === 'Escape') return;
    var dx = 0, dy = 0;
    if (code2 === 'ArrowLeft' || code2 === 'KeyA') dx = -1;
    else if (code2 === 'ArrowRight' || code2 === 'KeyD') dx = 1;
    else if (code2 === 'ArrowUp' || code2 === 'KeyW') dy = -1;
    else if (code2 === 'ArrowDown' || code2 === 'KeyS') dy = 1;
    else return;
    if (!S.kbd) { S.kbd = true; g.sfx('blip'); return; }
    moveCursor(dx, dy); g.sfx('tick');
  }

  /* ================= drawing ================= */
  function drawBg(g, ctx) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#111522'); bg.addColorStop(1, '#080A12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var t = S ? S.clock : 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var gr = ctx.createRadialGradient(W / 2, 300, 10, W / 2, 300, 330);
    gr.addColorStop(0, 'rgba(139,92,246,0.13)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    if (S) for (var i = 0; i < S.motes.length; i++) {
      var m = S.motes[i];
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + i);
      ctx.fillStyle = m.c; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }
  function markPath(ctx, kind, x, y, s) {
    ctx.beginPath();
    if (kind === 'diamond') { ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); }
    else if (kind === 'square') ctx.rect(x - s * 0.8, y - s * 0.8, s * 1.6, s * 1.6);
    else if (kind === 'dot') ctx.arc(x, y, s * 0.85, 0, 6.2832);
    else if (kind === 'tri') { ctx.moveTo(x, y - s); ctx.lineTo(x + s, y + s * 0.8); ctx.lineTo(x - s, y + s * 0.8); ctx.closePath(); }
    else if (kind === 'plus') { ctx.rect(x - s, y - s * 0.32, s * 2, s * 0.64); ctx.rect(x - s * 0.32, y - s, s * 0.64, s * 2); }
    else if (kind === 'star') { for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * 0.45 : s * 1.1; if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
    else if (kind === 'bar') ctx.rect(x - s * 1.2, y - s * 0.38, s * 2.4, s * 0.76);
    else { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.rect(-s, -s * 0.3, s * 2, s * 0.6); ctx.rect(-s * 0.3, -s, s * 0.6, s * 2); ctx.restore(); }
  }
  /* one ring seen from the side: a glowing band with a lit top lip */
  function drawRing(ctx, x, y, rw, rh, pc, alpha) {
    var h = rh - 3, w = rw, top = y - h / 2;
    ctx.globalAlpha = alpha;
    var gr = ctx.createLinearGradient(0, top, 0, top + h);
    gr.addColorStop(0, pc.hi); gr.addColorStop(0.35, pc.c); gr.addColorStop(1, shade(pc.c));
    ctx.fillStyle = gr;
    TA.rrect(ctx, x - w / 2, top, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - w / 2 + h / 2, top + 2.5); ctx.lineTo(x + w / 2 - h / 2, top + 2.5); ctx.stroke();
    ctx.fillStyle = 'rgba(8,10,18,0.62)';
    markPath(ctx, pc.mark, x, y + 1, Math.min(5.5, h * 0.27)); ctx.fill();
    ctx.globalAlpha = 1;
  }
  var shadeCache = {};
  function shade(hex) {
    if (shadeCache[hex]) return shadeCache[hex];
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) * 0.45, gg = ((n >> 8) & 255) * 0.45, b = (n & 255) * 0.45;
    return (shadeCache[hex] = 'rgb(' + (r | 0) + ',' + (gg | 0) + ',' + (b | 0) + ')');
  }
  function drawPiece(ctx, k, x, yc, G, alpha, glowA) {
    var pc = palOf(colOf(k)), size = sizeOf(k), rh = G.rh;
    if (glowA > 0) TA.glow(ctx, x, yc, G.rw * 0.75 + size * 6, pc.c, glowA);
    if (size === 1) { drawRing(ctx, x, yc, G.rw, rh, pc, alpha); return; }
    var y1 = yc + rh / 2, y2 = yc - rh / 2;
    drawRing(ctx, x, y1, G.rw, rh, pc, alpha);
    drawRing(ctx, x, y2, G.rw, rh, pc, alpha);
    /* the welded link: clasps on both sides and a bright seam */
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    var cw = 5, chh = rh * 1.15;
    TA.rrect(ctx, x - G.rw / 2 - 2, yc - chh / 2, cw, chh, 2.5); ctx.fill();
    TA.rrect(ctx, x + G.rw / 2 - cw + 2, yc - chh / 2, cw, chh, 2.5); ctx.fill();
    ctx.fillStyle = pc.c;
    TA.rrect(ctx, x - G.rw / 2 - 0.5, yc - chh / 2 + 2, 2, chh - 4, 1); ctx.fill();
    TA.rrect(ctx, x + G.rw / 2 - 1.5, yc - chh / 2 + 2, 2, chh - 4, 1); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(x - G.rw / 2 + 8, yc); ctx.lineTo(x + G.rw / 2 - 8, yc); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  function drawPegs(g, ctx) {
    var L = S.Lv.L, t = S.clock, enter = S.phase === 'enter' ? S.phaseT : 9;
    for (var i = 0; i < S.p.length; i++) {
      var G = geo(i), locked = isLocked(i), sh = S.shakeP[i] > 0 ? Math.sin(S.shakeP[i] * 60) * S.shakeP[i] * 14 : 0;
      var x = G.x + sh, cur = S.cursor === i && S.kbd && S.phase === 'play';
      var done = S.done[i], pulse = S.pulse[i];
      /* base + rod */
      if (done) TA.glow(ctx, x, (G.base + G.rodTop) / 2, G.rw * 1.1, palOf(colOf(code(S.p[i], 0))).c, 0.28 + pulse * 0.6);
      if (cur) { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); TA.rrect(ctx, G.hit.x + 4, G.hit.y + 6, G.hit.w - 8, G.hit.h - 10, 12); ctx.stroke(); ctx.setLineDash([]); }
      var tc = tintOf(L, i), tp = tc >= 0 ? palOf(tc) : null;
      /* the new rule's peg glows until the first move */
      if (S.focus && S.focus.peg === i && S.phase !== 'clear') {
        var fa = 0.55 + 0.35 * Math.sin(t * 5);
        ctx.save(); ctx.strokeStyle = COL.gold; ctx.globalAlpha = fa; ctx.lineWidth = 2.5; ctx.shadowColor = COL.gold; ctx.shadowBlur = 14;
        TA.rrect(ctx, G.hit.x + 5, G.rodTop - 10, G.hit.w - 10, G.base - G.rodTop + 30, 12); ctx.stroke(); ctx.restore();
        TA.text(ctx, 'NEW', x, G.rodTop - 20, 12, COL.gold, 'center', '900');
      }
      if (tp) {
        /* a tinted peg: coloured column and rod, its colour's mark on the base */
        ctx.save(); ctx.globalAlpha = 0.1 + 0.04 * Math.sin(t * 2 + i); ctx.fillStyle = tp.c;
        TA.rrect(ctx, x - G.rw / 2 - 3, G.rodTop - 4, G.rw + 6, G.base - G.rodTop + 8, 10); ctx.fill(); ctx.restore();
        ctx.save(); ctx.strokeStyle = tp.c; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
        TA.rrect(ctx, x - G.rw / 2 - 3, G.rodTop - 4, G.rw + 6, G.base - G.rodTop + 8, 10); ctx.stroke(); ctx.restore();
      }
      var rodG = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
      rodG.addColorStop(0, '#1b2036'); rodG.addColorStop(0.5, tp ? tp.c : locked ? '#3a3f5c' : '#56608f'); rodG.addColorStop(1, '#1b2036');
      ctx.fillStyle = rodG; TA.rrect(ctx, x - 4, G.rodTop, 8, G.base - G.rodTop, 4); ctx.fill();
      ctx.fillStyle = done ? palOf(colOf(code(S.p[i], 0))).c : tp ? tp.c : (locked ? '#2a2f48' : '#323a62');
      TA.rrect(ctx, x - G.rw / 2 - 6, G.base - 2, G.rw + 12, 9, 4.5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x - G.rw / 2 - 2, G.base - 1, G.rw + 4, 1.5);
      if (tp) { ctx.fillStyle = '#0c0f1c'; markPath(ctx, tp.mark, x - G.rw / 2 - 12, G.base + 2.5, 5); ctx.fill(); ctx.fillStyle = tp.c; markPath(ctx, tp.mark, x - G.rw / 2 - 12, G.base + 2.5, 3.6); ctx.fill(); }
      /* number tag for keyboard players */
      TA.text(ctx, String((i + 1) % 10), x, G.base + 16, 11, cur ? '#ffffff' : 'rgba(141,150,194,0.6)', 'center', '700');
      /* rings */
      var s = S.p[i], slot = 0, n = s.length;
      for (var j = 0; j < n; j++) {
        var k = code(s, j), sz = sizeOf(k);
        var isTopHeld = S.held === i && j === n - 1, isAnim = S.anim && S.anim.b === i && j === n - 1;
        var y = pieceY(i, slot, sz);
        slot += sz;
        if (isTopHeld || isAnim) continue;
        var drop = 0;
        if (enter < 9) { var dl = i * 0.035 + j * 0.05, e2 = TA.ease(C((enter - dl) / 0.32, 0, 1)); drop = (1 - e2) * -260; if (e2 <= 0) continue; }
        var ga = done ? 0.28 + pulse * 0.4 : (pulse > 0 && j === n - 1 ? pulse : 0);
        var hl = S.hint && S.hint.a === i && j === n - 1 ? 0.35 + 0.3 * Math.sin(S.hint.t * 8) : 0;
        drawPiece(ctx, k, x, y + drop, G, locked ? 0.62 : 1, Math.max(ga, hl));
      }
      if (boltedPeg(L, i) && s.length && enter > 0.45) drawBolts(ctx, x, pieceY(i, 0, sizeOf(code(s, 0))), G, sizeOf(code(s, 0)));
      if (locked || S.lockFx[i] > 0) drawLock(ctx, i, x, G, locked);
      /* hint target arrow */
      if (S.hint && S.hint.b === i) {
        var bob = Math.sin(S.hint.t * 7) * 4, ay = G.liftY - 30 + bob;
        ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(x - 10, ay - 8); ctx.lineTo(x + 10, ay - 8); ctx.lineTo(x, ay + 6); ctx.closePath(); ctx.fill();
        TA.glow(ctx, x, ay, 22, COL.gold, 0.4);
      }
    }
    /* the held piece floats over its peg */
    if (S.held >= 0) {
      var Gh = geo(S.held), kh = topCode(S.p[S.held]), bobh = Math.sin(t * 6) * 3;
      drawPiece(ctx, kh, Gh.x, Gh.liftY - sizeOf(kh) * Gh.rh / 2 + bobh, Gh, 1, 0.55);
    }
    if (S.anim) {
      var A = S.anim, u = C(A.t / A.dur, 0, 1), Gb = geo(A.b);
      var ax = TA.lerp(A.x0, A.x1, TA.ease(Math.min(1, u * 1.4)));
      var peak = Math.min(A.y0, A.lift) - 34;
      var ay2 = u < 0.6 ? TA.lerp(A.y0, peak, Math.sin(u / 0.6 * Math.PI / 2)) : TA.lerp(peak, A.y1, (u - 0.6) / 0.4 * ((u - 0.6) / 0.4));
      drawPiece(ctx, A.k, ax, ay2, Gb, 1, 0.45);
    }
  }
  /* a bolted bottom ring: steel brackets and bolt heads on both sides */
  function drawBolts(ctx, x, y, G, size) {
    var hh = size * G.rh - 4;
    for (var sd = -1; sd <= 1; sd += 2) {
      var bx = x + sd * (G.rw / 2 + 3);
      ctx.fillStyle = '#3b4468'; TA.rrect(ctx, bx - 4, y - hh / 2, 8, hh, 3); ctx.fill();
      ctx.strokeStyle = '#c9d2f2'; ctx.lineWidth = 1.2; TA.rrect(ctx, bx - 4, y - hh / 2, 8, hh, 3); ctx.stroke();
      ctx.fillStyle = '#e6ebff'; ctx.beginPath(); ctx.arc(bx, y, 3.6, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#3b4468'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(bx - 2.2, y - 2.2); ctx.lineTo(bx + 2.2, y + 2.2); ctx.stroke();
    }
    ctx.fillStyle = '#c9d2f2'; ctx.fillRect(x - G.rw / 2 - 1, G.base - 4 - 1.5, G.rw + 2, 3);
  }
  function drawLock(ctx, i, x, G, locked) {
    var lk = S.Lv.L.locks[lockOf(i)], kc = palOf(lk.key), f = S.lockFx[i];
    var cy = G.rodTop - 16, open = locked ? 0 : 1 - f;
    ctx.save();
    if (!locked) { ctx.globalAlpha = f; cy -= (1 - f) * 40; }
    /* cage bars over the peg */
    if (locked) {
      ctx.strokeStyle = 'rgba(230,235,255,0.22)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var b = -2; b <= 2; b++) { var bx = x + b * (G.rw / 4.4); ctx.moveTo(bx, G.rodTop + 4); ctx.lineTo(bx, G.base - 4); }
      ctx.stroke();
    }
    TA.glow(ctx, x, cy, 28, kc.c, locked ? 0.35 + 0.15 * Math.sin(S.clock * 3 + i) : 0.6);
    /* shackle */
    ctx.strokeStyle = kc.c; ctx.lineWidth = 3.5;
    ctx.beginPath();
    var lift = open * 8;
    ctx.arc(x, cy - 6 - lift, 7, Math.PI, 0); ctx.moveTo(x - 7, cy - 6 - lift); ctx.lineTo(x - 7, cy - lift); ctx.moveTo(x + 7, cy - 6 - lift); ctx.lineTo(x + 7, cy - 2 - lift * 0.3);
    ctx.stroke();
    /* body */
    ctx.fillStyle = '#0c0f1c'; TA.rrect(ctx, x - 12, cy - 3, 24, 19, 5); ctx.fill();
    ctx.strokeStyle = kc.c; ctx.lineWidth = 2.5; TA.rrect(ctx, x - 12, cy - 3, 24, 19, 5); ctx.stroke();
    ctx.fillStyle = kc.c; markPath(ctx, kc.mark, x, cy + 6.5, 4.5); ctx.fill();
    ctx.restore();
  }
  function star(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function heart(ctx, x, y, s, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    ctx.fillStyle = fill; ctx.fill();
  }
  function drawHud(g, ctx) {
    var lv = S.Lv;
    TA.text(ctx, S.daily ? "TODAY'S RUN " + S.n + '/' + DAILY_SET.length : S.n > FINAL ? 'ENCORE ' + (S.n - FINAL) : S.n === FINAL ? 'FINAL LEVEL' : 'LEVEL ' + S.n + ' / ' + FINAL, 20, 26, 17, S.n >= FINAL && !S.daily ? COL.gold : COL.ink, 'left', '900');
    if (!S.daily) for (var h = 0; h < HEARTS; h++) heart(ctx, W - 28 - h * 26, 26, 9, h < S.hearts ? COL.pink : 'rgba(141,150,194,0.25)');
    else { star(ctx, W - 74, 26, 9, COL.gold); TA.text(ctx, S.stars + '/' + DAILY_SET.length * 3, W - 58, 27, 15, COL.gold, 'left', '800'); }
    /* move meter: 3-star zone up to par, 2-star zone, then 1-star zone up to the limit */
    var x0 = 20, x1 = W - 20, y = 66, ww = x1 - x0, lim = S.limit, par = lv.par, two = Math.min(lim, twoStar(par));
    var px = x0 + ww * par / lim, tx = x0 + ww * two / lim;
    ctx.fillStyle = 'rgba(255,209,102,0.16)'; TA.rrect(ctx, x0, y, px - x0, 10, 5); ctx.fill();
    ctx.fillStyle = 'rgba(163,230,53,0.14)'; ctx.fillRect(px, y, tx - px, 10);
    ctx.fillStyle = 'rgba(77,141,255,0.14)'; TA.rrect(ctx, tx, y, x1 - tx, 10, 5); ctx.fill();
    var fillW = ww * Math.min(1, S.moves / lim), fc = S.moves <= par ? COL.gold : S.moves <= two ? COL.green : S.moves >= lim - 3 ? COL.red : COL.blue;
    if (fillW > 0) { ctx.fillStyle = fc; TA.rrect(ctx, x0, y, Math.max(10, fillW), 10, 5); ctx.fill(); TA.glow(ctx, x0 + fillW, y + 5, 16, fc, 0.5); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, y - 4, 2, 18); ctx.fillRect(tx - 1, y - 3, 2, 16);
    var sy = y + 26;
    for (var s1 = 0; s1 < 3; s1++) star(ctx, (x0 + px) / 2 - 12 + s1 * 12, sy, 5, S.moves <= par ? COL.gold : 'rgba(255,209,102,0.25)');
    for (var s2 = 0; s2 < 2; s2++) star(ctx, (px + tx) / 2 - 6 + s2 * 12, sy, 5, S.moves <= two ? COL.green : 'rgba(163,230,53,0.25)');
    star(ctx, (tx + x1) / 2, sy, 5, S.moves < lim ? COL.blue : 'rgba(77,141,255,0.25)');
    TA.text(ctx, 'Moves ' + S.moves, x0, y - 13, 13, fc, 'left', '800');
    TA.text(ctx, 'Par ' + par, Math.max(x0 + 100, Math.min(px, x1 - 84)), y - 13, 12, COL.gold, 'center', '800');
    TA.text(ctx, 'Limit ' + lim, x1, y - 13, 12, COL.dim, 'right', '700');
  }
  function drawButtons(g, ctx) {
    for (var i = 0; i < BTNS.length; i++) {
      var b = BTNS[i], pr = S.press && S.press.id === b.id, off = b.id === 'undo' && (S.undos <= 0 || !S.hist.length) && S.held < 0;
      var col = b.id === 'undo' ? COL.violet : b.id === 'hint' ? COL.gold : COL.cyan;
      if (b.id === 'undo' && S.dead) col = COL.pink;
      ctx.fillStyle = pr ? 'rgba(255,255,255,0.14)' : 'rgba(17,21,34,0.92)';
      TA.rrect(ctx, b.x, b.y + (pr ? 2 : 0), b.w, b.h, 14); ctx.fill();
      ctx.strokeStyle = col; ctx.globalAlpha = off ? 0.3 : 0.85; ctx.lineWidth = 2; TA.rrect(ctx, b.x, b.y + (pr ? 2 : 0), b.w, b.h, 14); ctx.stroke(); ctx.globalAlpha = 1;
      var label = b.label;
      if (b.id === 'undo') label = S.held >= 0 ? 'Drop' : 'Undo ' + S.undos;
      TA.text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 - 5 + (pr ? 2 : 0), 17, off ? 'rgba(230,235,255,0.4)' : COL.ink, 'center', '800');
      TA.text(ctx, b.id === 'hint' ? '-' + HINT_COST + ' pts' : b.key, b.x + b.w / 2, b.y + b.h / 2 + 13 + (pr ? 2 : 0), 10, COL.dim, 'center', '700');
    }
  }
  function draw(g, ctx) {
    drawBg(g, ctx);
    if (!S || !S.Lv) return;
    LAY = layout();
    drawPegs(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S || !S.Lv) return;
    drawHud(g, ctx);
    drawButtons(g, ctx);
    if (S.msgT > 0 && S.phase === 'play') {
      ctx.globalAlpha = C(S.msgT / 0.4, 0, 1);
      wrapText(ctx, S.msg, W / 2, 553, 370, 13, S.msgWarn ? '#ffb3c0' : COL.ink);
      ctx.globalAlpha = 1;
    }
    if (S.bannerT > 0 && (S.phase === 'enter' || S.phase === 'play' || S.phase === 'fail')) {
      var a = C(S.bannerT / 0.35, 0, 1) * C((S.bannerMax - S.bannerT) / 0.15, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, 40, 116, 320, 66, 16); ctx.fill();
      ctx.strokeStyle = S.phase === 'fail' ? COL.red : COL.violet; ctx.lineWidth = 2; TA.rrect(ctx, 40, 116, 320, 66, 16); ctx.stroke();
      TA.text(ctx, S.banner, W / 2, 140, 22, S.phase === 'fail' ? COL.red : '#ffffff', 'center', '900');
      TA.text(ctx, S.sub, W / 2, 166, 13, COL.cyan, 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'clear' && S.result) drawClear(g, ctx);
  }
  function wrapText(ctx, str, x, y, maxW, size, color) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    var y0 = y - (lines.length - 1) * (size + 3) / 2;
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y0 + j * (size + 3), size, color, 'center', '700');
  }
  function drawClear(g, ctx) {
    var R = S.result, a = C(S.phaseT / 0.25, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, 44, 186, 312, 214, 20); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; TA.rrect(ctx, 44, 186, 312, 214, 20); ctx.stroke();
    TA.text(ctx, R.fin ? 'ALL RULES MASTERED!' : 'SORTED!', W / 2, 220, R.fin ? 23 : 26, R.fin ? COL.gold : '#ffffff', 'center', '900');
    for (var i = 0; i < 3; i++) {
      var on = i < R.shown, sx = W / 2 + (i - 1) * 66, sy = 268;
      star(ctx, sx, sy, on ? 22 : 18, on ? (i === 2 ? COL.green : COL.gold) : null, on ? null : 'rgba(255,255,255,0.25)', 2);
    }
    TA.text(ctx, R.moves + ' moves  ·  par ' + R.par, W / 2, 312, 14, COL.ink, 'center', '700');
    var line = '+' + R.pts + ' stars   +' + R.left + ' moves left' + (R.bonus ? '   +' + R.bonus + ' streak' : '');
    TA.text(ctx, line, W / 2, 338, 13, COL.gold, 'center', '800');
    if (R.fin) TA.text(ctx, '+' + R.finBonus + ' final bonus · hearts refilled · Encore next', W / 2, 360, 13, COL.pink, 'center', '800');
    else if (R.heal) TA.text(ctx, '3 stars: a heart comes back', W / 2, 360, 13, COL.pink, 'center', '800');
    if (S.phaseT > 0.9) TA.text(ctx, 'Tap to continue', W / 2, 384, 12, COL.dim, 'center', '700');
    ctx.globalAlpha = 1;
  }

  TA.run({
    slug: 'ring-sort', width: W, height: H, maxScale: 1.25,
    coach: 'Phone or mouse: tap a peg to lift, tap another to drop. Keys: number keys or arrows and Space, U undo.',
    coachAt: 0.33,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Levels keep growing. Running out of moves costs a heart; a 3-star level gives one back.' },
      { id: 'daily', label: "Today's run", hint: 'The same 5 levels for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); LAY = layout(); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S) { S.clock += dt; updateMotes(dt); } },
    down: down,
    key: key
  });

  if (/[?&]debug\b/.test(location.search)) window.__ringSort = {
    S: function () { return S; }, geo: function (i) { return LAY[i]; }, buttons: BTNS,
    solve: solve, gen: gen, params: params, canMove: canMove, whyNot: whyNot, lockedMask: lockedMask, openLocks: openLocks,
    jump: function (n) { S.n = n - 1; loadLevel(TA.current, makeLevel(TA.current, n)); },
    solved: solved, heur: heur, limitFor: limitFor, starsFor: starsFor, DAILY_SET: DAILY_SET,
    legalMoves: function () { var L = S.Lv.L, lm = lockedMask(L, S.open), out = []; for (var a = 0; a < S.p.length; a++) for (var b = 0; b < S.p.length; b++) if (canMove(L, S.p, lm, a, b)) out.push([a, b]); return out; }
  };
})();
