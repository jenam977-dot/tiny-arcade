/* Scale Sense: a balance-scale logic game. A row of glowing gems that all
   look the same, but one is heavier (or lighter, or two are heavy, or one
   is off either way). Put gems on the two pans, press Weigh and the beam
   swings. Find the odd gem within the weighing limit, then tap it in.
   Some puzzles are shape algebra instead: a few balances are given, and you
   work out how many of one shape balance another.
   Every puzzle is checked by a decision-tree solver when it is made: there is
   always a strategy that finds the answer within the limit, whatever the
   scale shows. Spare weighings score extra. Endless: three lives. Today's
   run: the same 8 puzzles for everyone. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, L = TA.lerp, W = 400, H = 640, PI = Math.PI, PI2 = PI * 2;
  var VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166', RED = '#ff5a7a';
  var MUTED = '#8a93b8', DIM = '#252a40';
  var GEMC = [CYAN, VIOLET, PINK, GREEN, BLUE];
  var SHAPEC = [PINK, CYAN, GOLD, GREEN];
  var SHAPEN = ['circle', 'square', 'triangle', 'hexagon'];
  var LIVES = 3, DAILY_N = 8, PAN_MAX = 7, TOK_MAX = 8;
  var PIV = { x: 200, y: 108 }, ARM = 122, STR = 100, MAXA = 0.2;
  var HIST = { x: 12, y: 308, w: 376, h: 98 };
  var BTN = {
    clear: { x: 12, y: 572, w: 100, h: 54 },
    weigh: { x: 122, y: 572, w: 156, h: 54 },
    ans: { x: 288, y: 572, w: 100, h: 54 }
  };
  var P3 = [1, 3, 9, 27, 81, 243, 729];

  function shuffle(rng, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function inRect(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

  /* ---------- solver 1: one odd gem (heavy, light, or either) ----------
     The player's knowledge is a count of gems in four classes: u could be
     heavy or light, h could only be heavy, l could only be light, g known
     good. Gems in one class are interchangeable, so a weighing is just how
     many of each class go on each pan. solv1 returns a weighing that wins
     in k more weighings whatever the scale shows, true if already solved,
     or false if no strategy can. */
  var memo1 = {};
  function solv1(u, h, l, g, k) {
    if (u + h + l <= 1) return true;
    if (k <= 0 || u + h + l > P3[k]) return false;
    var key = u + ',' + h + ',' + l + ',' + g + ',' + k;
    if (key in memo1) return memo1[key];
    var n = u + h + l + g, res = false;
    search:
    for (var u1 = 0; u1 <= u; u1++) for (var u2 = 0; u2 <= u - u1; u2++)
      for (var h1 = 0; h1 <= h; h1++) for (var h2 = 0; h2 <= h - h1; h2++)
        for (var l1 = 0; l1 <= l; l1++) for (var l2 = 0; l2 <= l - l1; l2++) {
          var a = u1 + h1 + l1, b = u2 + h2 + l2;
          for (var g1 = 0; g1 <= g; g1++) {
            var g2 = a + g1 - b;
            if (g2 < 0 || g1 + g2 > g || a + g1 === 0 || a + g1 > PAN_MAX) continue;
            var outs = [[0, u1 + h1, u2 + l2], [0, u2 + h2, u1 + l1], [u - u1 - u2, h - h1 - h2, l - l1 - l2]], ok = true;
            for (var o = 0; o < 3 && ok; o++) {
              var s = outs[o], c = s[0] + s[1] + s[2];
              if (c && !solv1(s[0], s[1], s[2], n - c, k - 1)) ok = false;
            }
            if (ok) { res = { u1: u1, h1: h1, l1: l1, g1: g1, u2: u2, h2: h2, l2: l2, g2: g2 }; break search; }
          }
        }
    memo1[key] = res;
    return res;
  }

  /* ---------- solver 2: two heavy gems (up to 8 gems, so 28 pairs) ----------
     Brute force over every even weighing, memoised on the set of pairs that
     are still possible (a bit mask). */
  var pairCache = {}, asgCache = {}, memo2 = {};
  function pairList(n) {
    if (pairCache[n]) return pairCache[n];
    var p = [];
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) p.push([a, b]);
    return (pairCache[n] = p);
  }
  function assigns(n) {
    if (asgCache[n]) return asgCache[n];
    var out = [], pl = pairList(n), tot = Math.pow(3, n);
    for (var c = 0; c < tot; c++) {
      var s = [], x = c, nl = 0, nr = 0, first = -1;
      for (var i = 0; i < n; i++) { s.push(x % 3); x = Math.floor(x / 3); if (s[i] === 1) nl++; if (s[i] === 2) nr++; if (s[i] && first < 0) first = i; }
      if (nl === 0 || nl !== nr || nl > PAN_MAX || s[first] !== 1) continue; /* mirror images are equivalent */
      var mL = 0, mR = 0, mE = 0;
      for (var j = 0; j < pl.length; j++) {
        var p = pl[j], d = (s[p[0]] === 1) + (s[p[1]] === 1) - (s[p[0]] === 2) - (s[p[1]] === 2);
        if (d > 0) mL |= 1 << j; else if (d < 0) mR |= 1 << j; else mE |= 1 << j;
      }
      out.push({ s: s, m: [mL, mR, mE] });
    }
    return (asgCache[n] = out);
  }
  function bits(m) { var c = 0; while (m) { m &= m - 1; c++; } return c; }
  function solv2(n, mask, k) {
    var c = bits(mask);
    if (c <= 1) return true;
    if (k <= 0 || c > P3[k]) return false;
    var key = n + ':' + mask + ':' + k;
    if (key in memo2) return memo2[key];
    var A = assigns(n), res = false;
    for (var i = 0; i < A.length && !res; i++) {
      var m = A[i].m, ok = true, o, s;
      for (o = 0; o < 3; o++) { s = m[o] & mask; if (s === mask || bits(s) > P3[k - 1]) { ok = false; break; } }
      for (o = 0; o < 3 && ok; o++) { s = m[o] & mask; if (s && !solv2(n, s, k - 1)) ok = false; }
      if (ok) res = A[i].s;
    }
    memo2[key] = res;
    return res;
  }
  function fullMask(n) { return Math.pow(2, n * (n - 1) / 2) - 1; }
  function minWeigh(type, n) {
    for (var k = 0; k <= 6; k++) {
      var r = type === 'H' ? solv1(0, n, 0, 0, k) : type === 'L' ? solv1(0, 0, n, 0, k) : type === 'X' ? solv1(n, 0, 0, 0, k) : solv2(n, fullMask(n), k);
      if (r) return k;
    }
    return 99;
  }

  /* ---------- hypotheses: what the odd gem(s) could be ---------- */
  function initHyps(pz) {
    var hy = [], i;
    if (pz.type === '2H') pairList(pz.n).forEach(function (p) { hy.push({ a: p[0], b: p[1] }); });
    else for (i = 0; i < pz.n; i++) {
      if (pz.type !== 'L') hy.push({ g: i, d: 1 });
      if (pz.type !== 'H') hy.push({ g: i, d: -1 });
    }
    return hy;
  }
  function outcomeFor(hyp, Lset, Rset) {
    var d;
    if (hyp.a != null) d = (Lset[hyp.a] ? 1 : 0) + (Lset[hyp.b] ? 1 : 0) - (Rset[hyp.a] ? 1 : 0) - (Rset[hyp.b] ? 1 : 0);
    else d = (Lset[hyp.g] ? hyp.d : 0) - (Rset[hyp.g] ? hyp.d : 0);
    return d > 0 ? 1 : d < 0 ? -1 : 0;
  }
  function toSet(list) { var s = {}; list.forEach(function (i) { s[i] = true; }); return s; }
  function filterHyps(hy, Lids, Rids, res) {
    var Ls = toSet(Lids), Rs = toSet(Rids);
    return hy.filter(function (h) { return outcomeFor(h, Ls, Rs) === res; });
  }
  function candGems(hy) {
    var s = {};
    hy.forEach(function (h) { if (h.a != null) { s[h.a] = 1; s[h.b] = 1; } else s[h.g] = 1; });
    return Object.keys(s).map(Number);
  }
  function solvedBy(hy) { return hy.length <= 1 || (hy[0].a == null && candGems(hy).length <= 1); }
  /* The weighing of a fastest plan that still wins within k, as two lists of gem ids, or null. */
  function planWeighing(pz, hy, k) {
    for (var j = 1; j <= k; j++) { var pl = planWith(pz, hy, j); if (pl) return pl; }
    return null;
  }
  function planWith(pz, hy, k) {
    if (solvedBy(hy) || k <= 0) return null;
    var i, Lids = [], Rids = [];
    if (pz.type === '2H') {
      var mask = 0, pl = pairList(pz.n);
      hy.forEach(function (h) { for (var j = 0; j < pl.length; j++) if (pl[j][0] === h.a && pl[j][1] === h.b) mask |= 1 << j; });
      var s = solv2(pz.n, mask, k);
      if (!s || s === true) return null;
      for (i = 0; i < pz.n; i++) { if (s[i] === 1) Lids.push(i); if (s[i] === 2) Rids.push(i); }
      return { L: Lids, R: Rids };
    }
    var cls = { u: [], h: [], l: [], g: [] }, canH = {}, canL = {};
    hy.forEach(function (h) { if (h.d > 0) canH[h.g] = 1; else canL[h.g] = 1; });
    for (i = 0; i < pz.n; i++) cls[canH[i] && canL[i] ? 'u' : canH[i] ? 'h' : canL[i] ? 'l' : 'g'].push(i);
    var w = solv1(cls.u.length, cls.h.length, cls.l.length, cls.g.length, k);
    if (!w || w === true) return null;
    function take(c, a, b) { var list = cls[c]; for (var q = 0; q < a; q++) Lids.push(list[q]); for (q = a; q < a + b; q++) Rids.push(list[q]); }
    take('u', w.u1, w.u2); take('h', w.h1, w.h2); take('l', w.l1, w.l2); take('g', w.g1, w.g2);
    return { L: Lids, R: Rids };
  }

  /* ---------- shape algebra ---------- */
  function rankOf(rows, n) {
    var m = rows.map(function (r) { return r.slice(); }), rank = 0;
    for (var col = 0; col < n && rank < m.length; col++) {
      var piv = -1;
      for (var r = rank; r < m.length; r++) if (Math.abs(m[r][col]) > 1e-9) { piv = r; break; }
      if (piv < 0) continue;
      var t = m[piv]; m[piv] = m[rank]; m[rank] = t;
      for (r = 0; r < m.length; r++) if (r !== rank) {
        var f = m[r][col] / m[rank][col];
        for (var c = 0; c < n; c++) m[r][c] -= f * m[rank][c];
      }
      rank++;
    }
    return rank;
  }
  function makeAlgebra(rng, hard) {
    var ns = hard ? 4 : 3, m = hard ? 3 : 2;
    for (var tries = 0; tries < 600; tries++) {
      var kinds = shuffle(rng, [0, 1, 2, 3]).slice(0, ns);
      var b = rng.int(1, 3), k = rng.int(2, hard ? 7 : 5), w = [k * b, b];
      while (w.length < ns) {
        var v = rng.int(1, 14);
        if (w.indexOf(v) < 0) w.push(v);
      }
      /* every small pile: counts 0..3 per shape, 1..4 shapes in all */
      var piles = [], c = [];
      (function rec(i) {
        if (i === ns) { var s = 0, wt = 0; for (var q = 0; q < ns; q++) { s += c[q]; wt += c[q] * w[q]; } if (s >= 1 && s <= 4) piles.push({ c: c.slice(), wt: wt, s: s }); return; }
        for (var x = 0; x <= 3; x++) { c[i] = x; rec(i + 1); }
      })(0);
      var eqs = [];
      for (var i = 0; i < piles.length; i++) for (var j = i + 1; j < piles.length; j++) {
        var P = piles[i], Q = piles[j];
        if (P.wt !== Q.wt) continue;
        var overlap = false, others = false;
        for (var q = 0; q < ns; q++) { if (P.c[q] && Q.c[q]) overlap = true; if (q > 1 && (P.c[q] || Q.c[q])) others = true; }
        if (overlap || !others) continue; /* no shared shapes; never the answer handed over directly */
        eqs.push(rng() < 0.5 ? [P.c, Q.c] : [Q.c, P.c]);
      }
      if (eqs.length < m) continue;
      shuffle(rng, eqs);
      for (var att = 0; att < 40; att++) {
        var pick = shuffle(rng, eqs.slice()).slice(0, m);
        var rows = pick.map(function (e) { return e[0].map(function (x, q) { return x - e[1][q]; }); });
        if (rankOf(rows, ns) !== ns - 1) continue;
        var minimal = true;
        for (var d = 0; d < m && minimal; d++) if (rankOf(rows.filter(function (r, z) { return z !== d; }), ns) === ns - 1) minimal = false;
        if (!minimal) continue;
        return { kinds: kinds, w: w, ans: k, givens: pick.map(function (e) { return { L: e[0], R: e[1] }; }) };
      }
    }
    return null;
  }

  /* ---------- puzzle specs: the difficulty curve ---------- */
  function specFor(rng, p) {
    var hl = rng() < 0.5 ? 'H' : 'L';
    switch (p) {
      case 1: return { type: hl, n: 3, slack: 0 };
      case 2: return { type: hl, n: rng.int(5, 8), slack: 1 };
      case 3: return { type: 'X', n: 4, slack: 1 };
      case 4: return { type: hl, n: 9, slack: 1 };
      case 5: return { type: 'A', hard: false };
      case 6: return { type: '2H', n: 4, slack: 1 };
      case 7: return { type: hl, n: rng.int(10, 12), slack: 0 };
      case 8: return { type: 'X', n: rng.int(5, 8), slack: 0 };
      case 9: return { type: '2H', n: 5, slack: 0 };
      case 10: return { type: 'A', hard: true };
      case 99: /* the finale of Today's run: always one of the hardest kinds */
        return rng.pick([{ type: 'X', n: rng.int(12, 13), slack: 0 }, { type: '2H', n: 7, slack: 0 }, { type: hl, n: 13, slack: 0 }, { type: 'A', hard: true }]);
    }
    var h = C((p - 11) / 12, 0, 1);
    var pool = [
      [2 - h, function () { return { type: hl, n: rng.int(10, 13), slack: 0 }; }],
      [1, function () { return { type: hl, n: rng.int(7, 9), slack: 0 }; }],
      [1.5 + 2 * h, function () { return { type: 'X', n: rng.int(9 + Math.round(h * 2), 13), slack: 0 }; }],
      [0.8, function () { return { type: 'X', n: rng.int(3, 4), slack: 0 }; }],
      [1 + 2 * h, function () { return { type: '2H', n: rng.int(6, 7), slack: 0 }; }],
      [h, function () { return { type: '2H', n: 8, slack: 0 }; }],
      [1.1, function () { return { type: 'A', hard: true }; }]
    ];
    var tot = 0, i;
    for (i = 0; i < pool.length; i++) tot += pool[i][0];
    var r = rng() * tot;
    for (i = 0; i < pool.length; i++) { r -= pool[i][0]; if (r <= 0) return pool[i][1](); }
    return pool[0][1]();
  }
  var DAILY_P = [2, 3, 4, 5, 6, 8, 9, 99];
  function makePuzzle(rng, p, color) {
    var sp = specFor(rng, p), pz;
    if (sp.type === 'A') {
      var al = makeAlgebra(rng, sp.hard) || makeAlgebra(rng, false);
      pz = { type: 'A', n: 0, limit: 2, minW: 0, slack: 2, al: al, tight: false };
    } else {
      var minW = minWeigh(sp.type, sp.n);
      pz = { type: sp.type, n: sp.n, minW: minW, limit: minW + sp.slack, slack: sp.slack, tight: sp.slack === 0 && sp.n > 3 };
      if (sp.type === '2H') { var pr = rng.pick(pairList(sp.n)); pz.odd = [pr[0], pr[1]]; pz.dir = 1; }
      else { pz.odd = [rng.int(0, sp.n - 1)]; pz.dir = sp.type === 'H' ? 1 : sp.type === 'L' ? -1 : (rng() < 0.5 ? 1 : -1); }
    }
    pz.p = p;
    pz.color = color;
    return pz;
  }

  /* ---------- run state ---------- */
  var S = null;

  function newRun(g) {
    S = {
      p: 0, idx: 0, daily: g.mode === 'daily', lives: LIVES, streak: 0, bestStreak: 0, solved: 0, spare: 0, played: 0,
      pz: null, gems: [], panL: [], panR: [], hist: [], used: 0, hyps: [],
      phase: 'intro', pt: 0, ptime: 0, beam: { a: 0, v: 0, target: 0, locked: true, lastV: 0 }, result: null,
      active: 'L', ansMode: false, sel: [], press: null, drag: null, cursor: 0, kbd: false, ansPick: -1,
      anim: S ? S.anim : 0, banner: 0, deco: S ? S.deco : makeDeco(), msg: '', msgT: 0, reveal: null,
      tokL: [], tokR: [], tokId: 0, panJig: [0, 0], lastWeighKey: ''
    };
    g.stat('puzzle', 1);
    g.stat('lives', S.daily ? '-' : LIVES);
    nextPuzzle(g, true);
  }
  function makeDeco() {
    var d = [];
    for (var i = 0; i < 26; i++) d.push({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.6, tw: Math.random() * 6, c: GEMC[i % GEMC.length] });
    return d;
  }

  function nextPuzzle(g, first) {
    S.p++;
    var p = S.daily ? DAILY_P[S.p - 1] : S.p;
    S.pz = makePuzzle(g.rng, p, GEMC[(S.p - 1) % GEMC.length]);
    S.pz.num = S.p;
    S.gems = [];
    for (var i = 0; i < S.pz.n; i++) {
      var tp = trayPos(i, S.pz.n);
      S.gems.push({ id: i, x: tp.x, y: H + 40 + i * 14, vx: 0, vy: 0, glint: Math.random() * 5 });
    }
    S.panL = []; S.panR = []; S.tokL = []; S.tokR = []; S.hist = []; S.used = 0;
    if (S.pz.type === 'A') S.pz.al.givens.forEach(function (gv) { S.hist.push({ given: true, L: gv.L, R: gv.R, res: 0 }); });
    else S.hyps = initHyps(S.pz);
    S.phase = 'intro'; S.pt = 0; S.ptime = 0; S.result = null; S.reveal = null;
    S.beam.target = 0; S.beam.locked = true;
    S.active = 'L'; S.ansMode = false; S.sel = []; S.ansPick = -1; S.press = null; S.drag = null; S.cursor = 0;
    S.banner = 1.4;
    g.stat('puzzle', S.daily ? S.p + '/' + DAILY_N : S.p);
    if (!first) g.sfx('whoosh');
    TA.tone({ f: 523, f2: 784, d: 0.18, type: 'triangle', v: 0.12, at: 0.05 });
  }

  /* ---------- layout ---------- */
  function trayPos(i, n) {
    var per = n <= 6 ? n : Math.ceil(n / 2), rows = Math.ceil(n / per), row = Math.floor(i / per), col = i % per;
    var inRow = row < rows - 1 ? per : n - per * (rows - 1);
    var sp = Math.min(64, 372 / per);
    return { x: W / 2 + (col - (inRow - 1) / 2) * sp, y: rows === 1 ? 484 : row === 0 ? 452 : 516, r: per > 6 ? 21 : 23 };
  }
  function beamEnds() {
    var a = S.beam.a, cx = Math.cos(a) * ARM, sy = Math.sin(a) * ARM;
    return { lx: PIV.x - cx, ly: PIV.y + sy, rx: PIV.x + cx, ry: PIV.y - sy };
  }
  function panCenter(side) {
    var e = beamEnds();
    return side === 'L' ? { x: e.lx, y: e.ly + STR + S.panJig[0] } : { x: e.rx, y: e.ry + STR + S.panJig[1] };
  }
  function panSlot(side, idx, cnt, per) {
    per = per || 4;
    var pc = panCenter(side), row = Math.floor(idx / per), col = idx % per;
    var inRow = Math.min(per, cnt - row * per), sp = 30;
    return { x: pc.x + (col - (inRow - 1) / 2) * sp, y: pc.y - 6 - row * 26 };
  }
  function pileRect(j, ns) {
    var w = 82, gap = 10, tot = ns * w + (ns - 1) * gap;
    return { x: W / 2 - tot / 2 + j * (w + gap), y: 420, w: w, h: 66 };
  }
  function numRect(v) { return { x: 12 + (v - 1) * 47.4, y: 502, w: 43, h: 52 }; }
  function sideAt(x, y) { return y > 70 && y < 300 ? (x < W / 2 ? 'L' : 'R') : null; }
  function locOf(id) { return S.panL.indexOf(id) >= 0 ? 'L' : S.panR.indexOf(id) >= 0 ? 'R' : 'T'; }
  function gemPos(gm) {
    var loc = locOf(gm.id);
    if (loc === 'T') return trayPos(gm.id, S.pz.n);
    var list = loc === 'L' ? S.panL : S.panR, s = panSlot(loc, list.indexOf(gm.id), list.length);
    s.r = 15;
    return s;
  }
  function gemAt(x, y) {
    if (!S.pz || S.pz.type === 'A') return -1;
    var best = -1, bd = 1e9;
    S.gems.forEach(function (gm) {
      var d = TA.dist(x, y, gm.x, gm.y), lim = locOf(gm.id) === 'T' ? 30 : 18;
      if (d < lim && d < bd) { bd = d; best = gm.id; }
    });
    return best;
  }
  function tokAt(x, y) {
    var hit = null;
    ['L', 'R'].forEach(function (sd) {
      var list = sd === 'L' ? S.tokL : S.tokR;
      list.forEach(function (tk, i) { var s = panSlot(sd, i, list.length); if (TA.dist(x, y, s.x, s.y) < 15) hit = { side: sd, i: i }; });
    });
    return hit;
  }

  /* ---------- placing things ---------- */
  function playable() { return S.phase === 'play'; }
  function contentsChanged(g) {
    S.msgT = 0;
    if (S.result != null) { S.result = null; S.beam.locked = true; S.beam.target = 0; }
  }
  function placeGem(g, id, where) {
    var cur = locOf(id);
    if (cur === where) return;
    if (where !== 'T') {
      var list = where === 'L' ? S.panL : S.panR;
      if (list.length >= PAN_MAX) { say(g, 'That pan is full'); g.sfx('miss'); return; }
    }
    if (cur === 'L') S.panL.splice(S.panL.indexOf(id), 1);
    if (cur === 'R') S.panR.splice(S.panR.indexOf(id), 1);
    if (where === 'L') S.panL.push(id);
    if (where === 'R') S.panR.push(id);
    contentsChanged(g);
    if (where === 'T') g.sfx('click');
    else {
      var cnt = (where === 'L' ? S.panL : S.panR).length;
      g.sfx('pop', cnt + 1);
      S.panJig[where === 'L' ? 0 : 1] = 5;
      var pc = panCenter(where);
      g.fx.burst(pc.x, pc.y - 6, S.pz.color, 5, 90, 2, 0.35);
    }
  }
  function addTok(g, kind, side) {
    var list = side === 'L' ? S.tokL : S.tokR;
    if (list.length >= TOK_MAX) { say(g, 'That pan is full'); g.sfx('miss'); return; }
    list.push({ k: kind, id: ++S.tokId });
    contentsChanged(g);
    g.sfx('pop', list.length + 1);
    S.panJig[side === 'L' ? 0 : 1] = 5;
    var pc = panCenter(side);
    g.fx.burst(pc.x, pc.y - 6, SHAPEC[S.pz.al.kinds[kind]], 5, 90, 2, 0.35);
  }
  function removeTok(g, side, i) {
    (side === 'L' ? S.tokL : S.tokR).splice(i, 1);
    contentsChanged(g); g.sfx('click');
  }
  function clearPans(g) {
    if (!S.panL.length && !S.panR.length && !S.tokL.length && !S.tokR.length) return;
    S.panL = []; S.panR = []; S.tokL = []; S.tokR = [];
    contentsChanged(g); g.sfx('whoosh');
  }
  function say(g, m) { S.msg = m; S.msgT = 1.8; }
  function setActive(g, side) {
    if (S.active !== side) { S.active = side; g.sfx('tick'); }
  }

  /* ---------- weighing ---------- */
  function weighState() {
    var pz = S.pz;
    if (S.used >= pz.limit) return { ok: false, why: 'No weighings left' };
    if (pz.type === 'A') {
      if (!S.tokL.length || !S.tokR.length) return { ok: false, why: 'Put shapes on both pans' };
      return { ok: true };
    }
    if (!S.panL.length && !S.panR.length) return { ok: false, why: 'Put gems on both pans' };
    if (S.panL.length !== S.panR.length) return { ok: false, why: 'Use the same number of gems on each pan' };
    if (S.result != null) return { ok: false, why: 'Change the pans first' };
    return { ok: true };
  }
  function weightOf(side) {
    var pz = S.pz, wt = 0;
    if (pz.type === 'A') {
      (side === 'L' ? S.tokL : S.tokR).forEach(function (t) { wt += pz.al.w[t.k]; });
      return wt;
    }
    (side === 'L' ? S.panL : S.panR).forEach(function (id) { wt += 10 + (pz.odd.indexOf(id) >= 0 ? pz.dir : 0); });
    return wt;
  }
  function weigh(g) {
    if (!playable() || S.ansMode) return;
    var ws = weighState();
    if (!ws.ok) { say(g, ws.why); g.sfx('miss'); g.buzz(10); return; }
    var d = weightOf('L') - weightOf('R'), res = d > 0 ? 1 : d < 0 ? -1 : 0;
    S.used++;
    var entry = { L: S.pz.type === 'A' ? countsOf(S.tokL) : S.panL.slice(), R: S.pz.type === 'A' ? countsOf(S.tokR) : S.panR.slice(), res: res };
    S.hist.push(entry);
    if (S.pz.type !== 'A') S.hyps = filterHyps(S.hyps, entry.L, entry.R, res);
    S.result = res; S.pendingRes = res;
    S.beam.locked = false; S.beam.target = res * MAXA;
    S.beam.v += (res === 0 ? (Math.random() < 0.5 ? 1 : -1) * 0.9 : 0);
    S.phase = 'swing'; S.pt = 0;
    g.sfx('whoosh');
    TA.tone({ f: 1400, f2: 700, d: 0.05, type: 'square', v: 0.08 });
    g.fx.burst(PIV.x, PIV.y, GOLD, 10, 160, 2.4, 0.4);
  }
  function countsOf(toks) {
    var c = [0, 0, 0, 0];
    toks.forEach(function (t) { c[t.k]++; });
    return c.slice(0, S.pz.al.kinds.length);
  }
  function settle(g) {
    S.phase = 'play';
    var res = S.pendingRes;
    var e = beamEnds();
    if (res === 0) {
      [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.2, type: 'triangle', v: 0.12, at: i * 0.06 }); });
      g.fx.ring(PIV.x, PIV.y + 40, GREEN, 80, 0.45);
    } else {
      g.sfx('land');
      TA.tone({ f: 150, f2: 90, d: 0.18, type: 'sine', v: 0.3 });
      var sx = res > 0 ? e.lx : e.rx, sy = (res > 0 ? e.ly : e.ry) + STR + 8;
      g.fx.spray(sx, sy, S.pz.type === 'A' ? GOLD : S.pz.color, 12, -PI / 2, 2.4, 160, 300);
      g.fx.shake(3, 0.15);
    }
    if (S.pz.type !== 'A' && S.used >= S.pz.limit) { S.ansMode = true; S.sel = []; say(g, 'Out of weighings: tap your answer'); }
  }

  /* ---------- answering ---------- */
  function need() { return S.pz.type === '2H' ? 2 : 1; }
  function toggleSel(g, id) {
    var i = S.sel.indexOf(id);
    if (i >= 0) { S.sel.splice(i, 1); g.sfx('click'); return; }
    if (S.sel.length >= need()) S.sel.shift();
    S.sel.push(id);
    g.sfx('select');
    var gm = S.gems[id];
    g.fx.ring(gm.x, gm.y, GOLD, 30, 0.3);
  }
  function canLock() { return S.pz.type === 'A' ? S.ansPick > 0 : S.sel.length === need(); }
  function lockIn(g) {
    if (!playable() || !canLock()) { if (playable()) { say(g, S.pz.type === 'A' ? 'Pick a number first' : need() === 2 ? 'Tap two gems first' : 'Tap a gem first'); g.sfx('miss'); } return; }
    var pz = S.pz, ok;
    if (pz.type === 'A') ok = S.ansPick === pz.al.ans;
    else ok = S.sel.length === pz.odd.length && S.sel.every(function (id) { return pz.odd.indexOf(id) >= 0; });
    S.played++;
    var spare = pz.limit - S.used, base = 100 + 10 * Math.min(20, pz.p - 1) + (pz.tight ? 50 : 0);
    var quick = Math.max(0, Math.round((45 - S.ptime) * 2));
    var mult = 1 + 0.25 * Math.min(8, S.streak);
    var R = { ok: ok, spare: spare, base: base, quick: quick, mult: mult, pts: 0, certain: pz.type === 'A' || solvedBy(S.hyps) };
    if (ok) {
      R.pts = Math.round((base + spare * 60 + quick) * mult);
      S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); S.solved++; S.spare += spare;
      g.addScore(R.pts);
      g.sfx('win'); g.buzz(20);
      g.fx.flash(GREEN, 0.12);
      g.fx.text(W / 2, 252, '+' + R.pts, GOLD, 30);
      if (spare > 0) g.fx.text(W / 2, 284, spare + ' spare x60', CYAN, 16);
    } else {
      S.streak = 0;
      if (!S.daily) { S.lives--; g.stat('lives', S.lives); }
      g.sfx('hurt'); g.buzz(80);
      g.fx.shake(10, 0.35); g.fx.flash(RED, 0.25);
    }
    if (pz.type !== 'A') {
      pz.odd.forEach(function (id) {
        var gm = S.gems[id];
        g.fx.burst(gm.x, gm.y, ok ? GOLD : RED, 26, 260, 3, 0.7);
        g.fx.ring(gm.x, gm.y, GOLD, 60, 0.5);
      });
    } else {
      /* show the answer on the scale: one of A against k of B */
      S.tokL = [{ k: 0, id: ++S.tokId }]; S.tokR = [];
      for (var i = 0; i < pz.al.ans; i++) S.tokR.push({ k: 1, id: ++S.tokId });
      S.beam.locked = false; S.beam.target = 0; S.beam.v = 0.6;
      var bx = numRect(pz.al.ans);
      g.fx.burst(bx.x + bx.w / 2, bx.y + bx.h / 2, ok ? GOLD : RED, 20, 200, 3, 0.6);
    }
    S.reveal = R;
    S.phase = 'reveal'; S.pt = 0; S.ansMode = false;
  }
  function finishReveal(g) {
    var endless = !S.daily;
    if ((endless && S.lives <= 0) || (S.daily && S.p >= DAILY_N)) {
      S.phase = 'end'; S.pt = 1;
      var title = S.daily ? "Today's run done" : 'Out of lives';
      g.over({
        title: title,
        message: S.daily ? 'Solved ' + S.solved + ' of ' + DAILY_N + ' puzzles. Come back tomorrow for a new set.' : 'You reached puzzle ' + S.p + '. Spare weighings are worth 60 each.',
        stats: [['Solved', S.solved + (S.daily ? '/' + DAILY_N : '')], ['Best streak', S.bestStreak], ['Spare weighings', S.spare]],
        delay: 500
      });
      return;
    }
    nextPuzzle(g, false);
  }

  /* ---------- input ---------- */
  function down(g, p) {
    S.kbd = false;
    if (S.phase === 'reveal') { if (S.pt > 0.6) finishReveal(g); return; }
    S.press = { x: p.x, y: p.y, gem: -1, pile: -1, tok: null };
    if (!playable()) return;
    if (S.pz.type === 'A') {
      for (var j = 0; j < S.pz.al.kinds.length; j++) if (inRect(pileRect(j, S.pz.al.kinds.length), p.x, p.y)) S.press.pile = j;
      S.press.tok = tokAt(p.x, p.y);
    } else S.press.gem = gemAt(p.x, p.y);
  }
  function move(g, p) {
    var pr = S.press;
    if (!pr || !playable()) return;
    if (!S.drag && TA.dist(pr.x, pr.y, p.x, p.y) > 12) {
      if (pr.gem >= 0 && !S.ansMode) { S.drag = { gem: pr.gem }; g.sfx('tick'); }
      else if (pr.pile >= 0) { S.drag = { kind: pr.pile }; g.sfx('tick'); }
      else if (pr.tok) {
        var list = pr.tok.side === 'L' ? S.tokL : S.tokR, tk = list[pr.tok.i];
        if (tk) { removeTok(g, pr.tok.side, pr.tok.i); S.drag = { kind: tk.k }; }
      }
    }
    if (S.drag) { S.drag.x = p.x; S.drag.y = p.y; }
  }
  function up(g, p, info) {
    var pr = S.press; S.press = null;
    if (!playable()) { S.drag = null; return; }
    if (S.drag) {
      var dg = S.drag; S.drag = null;
      var side = sideAt(p.x, p.y);
      if (dg.gem != null) placeGem(g, dg.gem, side || (p.y > 380 ? 'T' : locOf(dg.gem)));
      else if (side) addTok(g, dg.kind, side);
      else g.sfx('click');
      return;
    }
    if (!pr) return;
    tapAt(g, pr.x, pr.y);
  }
  function tapAt(g, x, y) {
    var pz = S.pz;
    for (var b in BTN) if (inRect(BTN[b], x, y)) { pressBtn(g, b); return; }
    if (pz.type === 'A') {
      for (var v = 1; v <= 8; v++) if (inRect(numRect(v), x, y)) { S.ansPick = S.ansPick === v ? -1 : v; g.sfx(S.ansPick > 0 ? 'select' : 'click'); return; }
      var ns = pz.al.kinds.length;
      for (var j = 0; j < ns; j++) if (inRect(pileRect(j, ns), x, y)) { addTok(g, j, S.active); return; }
      var tk = tokAt(x, y);
      if (tk) { removeTok(g, tk.side, tk.i); return; }
      var sd = sideAt(x, y);
      if (sd) setActive(g, sd);
      return;
    }
    var id = gemAt(x, y);
    if (S.ansMode) { if (id >= 0) toggleSel(g, id); return; }
    if (id >= 0) { S.cursor = id; placeGem(g, id, locOf(id) === 'T' ? S.active : 'T'); return; }
    var side = sideAt(x, y);
    if (side) setActive(g, side);
  }
  function pressBtn(g, b) {
    var pz = S.pz;
    if (b === 'clear') {
      if (S.ansMode && pz.type !== 'A') { if (S.used < pz.limit) { S.ansMode = false; S.sel = []; g.sfx('click'); } else say(g, 'No weighings left'); }
      else clearPans(g);
    } else if (b === 'weigh') {
      if (S.ansMode) lockIn(g);
      else weigh(g);
    } else if (b === 'ans') {
      if (pz.type === 'A') lockIn(g);
      else if (S.ansMode) lockIn(g);
      else { S.ansMode = true; S.sel = []; g.sfx('select'); }
    }
  }
  /* keyboard: arrows move a cursor, A / D put a gem on the left / right pan, S puts it back,
     Space toggles it, W or Enter weighs, X switches to answering, C clears. */
  function key(g, k) {
    if (S.phase === 'reveal') { if ((k === 'Space' || k === 'Enter') && S.pt > 0.6) finishReveal(g); return; }
    if (!playable()) return;
    S.kbd = true;
    var pz = S.pz, n = pz.type === 'A' ? pz.al.kinds.length + 8 : pz.n;
    if (pz.type === 'A') return keyAlg(g, k);
    if (k === 'ArrowRight') { S.cursor = (S.cursor + 1) % n; g.sfx('tick'); }
    else if (k === 'ArrowLeft') { S.cursor = (S.cursor + n - 1) % n; g.sfx('tick'); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') {
      var per = n <= 6 ? n : Math.ceil(n / 2);
      if (n > 6) { S.cursor = k === 'ArrowDown' ? Math.min(n - 1, S.cursor + per) : Math.max(0, S.cursor - per); g.sfx('tick'); }
    } else if (/^Digit[1-9]$/.test(k)) { var v = +k.slice(5) - 1; if (v < n) { S.cursor = v; g.sfx('tick'); } }
    else if (k === 'Digit0' && n >= 10) { S.cursor = 9; g.sfx('tick'); }
    else if (S.ansMode) {
      if (k === 'Space') toggleSel(g, S.cursor);
      else if (k === 'Enter' || k === 'KeyW') lockIn(g);
      else if (k === 'KeyX' || k === 'Backspace' || k === 'KeyC') pressBtn(g, 'clear');
    } else {
      if (k === 'KeyA' || k === 'KeyQ') placeGem(g, S.cursor, 'L');
      else if (k === 'KeyD' || k === 'KeyE') placeGem(g, S.cursor, 'R');
      else if (k === 'KeyS') placeGem(g, S.cursor, 'T');
      else if (k === 'Space') placeGem(g, S.cursor, locOf(S.cursor) === 'T' ? S.active : 'T');
      else if (k === 'KeyW' || k === 'Enter') weigh(g);
      else if (k === 'KeyX') pressBtn(g, 'ans');
      else if (k === 'KeyC' || k === 'Backspace') clearPans(g);
    }
  }
  function keyAlg(g, k) {
    var ns = S.pz.al.kinds.length;
    if (k === 'ArrowRight') { S.cursor = (S.cursor + 1) % ns; g.sfx('tick'); }
    else if (k === 'ArrowLeft') { S.cursor = (S.cursor + ns - 1) % ns; g.sfx('tick'); }
    else if (/^Digit[1-8]$/.test(k)) { S.ansPick = +k.slice(5); g.sfx('select'); }
    else if (k === 'KeyA' || k === 'KeyQ') addTok(g, S.cursor, 'L');
    else if (k === 'KeyD' || k === 'KeyE') addTok(g, S.cursor, 'R');
    else if (k === 'Space') addTok(g, S.cursor, S.active);
    else if (k === 'KeyS') {
      var list = S.active === 'L' ? S.tokL : S.tokR;
      for (var i = list.length - 1; i >= 0; i--) if (list[i].k === S.cursor) { removeTok(g, S.active, i); break; }
    } else if (k === 'KeyW') weigh(g);
    else if (k === 'Enter') { if (S.ansPick > 0) lockIn(g); else weigh(g); }
    else if (k === 'KeyC' || k === 'Backspace') clearPans(g);
  }

  /* ---------- update ---------- */
  function physics(dt) {
    var b = S.beam, tgt = b.locked ? 0 : b.target;
    var steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
    for (var i = 0; i < steps; i++) {
      var acc = -58 * (b.a - tgt) - 3.4 * b.v;
      b.v += acc * h; b.a += b.v * h;
    }
    S.panJig[0] *= Math.exp(-dt * 9); S.panJig[1] *= Math.exp(-dt * 9);
  }
  function animate(dt) {
    S.anim += dt;
    S.gems.forEach(function (gm, i) {
      var t = gemPos(gm);
      if (S.drag && S.drag.gem === gm.id) { t = { x: S.drag.x, y: S.drag.y - 6 }; }
      var delay = S.phase === 'intro' && !S.idling ? Math.max(0, S.pt - i * 0.04) : 1;
      if (delay <= 0) return;
      var k = 1 - Math.exp(-dt * (locOf(gm.id) === 'T' ? 14 : 22));
      gm.x = L(gm.x, t.x, k); gm.y = L(gm.y, t.y, k);
    });
    S.deco.forEach(function (o) { o.tw += dt; });
  }
  function update(g, dt) {
    S.pt += dt;
    if (S.banner > 0) S.banner -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var lastV = S.beam.v;
    physics(dt);
    animate(dt);
    if (S.phase === 'intro') {
      if (S.pt > 0.55) { S.phase = 'play'; S.pt = 0; }
    } else if (S.phase === 'play') {
      S.ptime += dt;
    } else if (S.phase === 'swing') {
      S.ptime += dt;
      if (lastV * S.beam.v < 0 && Math.abs(S.beam.a - S.beam.target) > 0.01) TA.tone({ f: 320, f2: 250, d: 0.07, type: 'triangle', v: C(Math.abs(S.beam.a - S.beam.target) * 0.5, 0.02, 0.1) });
      var close = Math.abs(S.beam.a - S.beam.target) < 0.012 && Math.abs(S.beam.v) < 0.08;
      if ((S.pt > 0.75 && close) || S.pt > 1.6) settle(g);
    } else if (S.phase === 'reveal') {
      if (S.pt > 2.6) finishReveal(g);
    }
  }
  function idle(g, dt) {
    if (!S) return;
    if (g.state() === 'ready') {
      S.beam.locked = false; S.beam.target = Math.sin(S.anim * 0.7) * MAXA * 0.6;
    }
    S.idling = true; physics(dt); animate(dt); S.idling = false;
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
  function txt(ctx, s, x, y, size, col, align, weight) { TA.text(ctx, s, x, y, size, col, align, weight); }
  function outlined(ctx, s, x, y, size, col, align) {
    ctx.font = '900 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,6,15,0.85)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }

  function gemPath(ctx, x, y, r) {
    /* a cut gem: flat table on top, pointed pavilion below */
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y - r * 0.78);
    ctx.lineTo(x + r * 0.55, y - r * 0.78);
    ctx.lineTo(x + r, y - r * 0.2);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y - r * 0.2);
    ctx.closePath();
  }
  function drawGem(ctx, x, y, r, col, label, o) {
    o = o || {};
    var a = o.a == null ? 1 : o.a;
    if (o.glow !== false) glow(ctx, x, y, r * 2.3, col, 0.35 * a);
    ctx.save();
    ctx.globalAlpha = a;
    gemPath(ctx, x, y, r);
    var gr = ctx.createLinearGradient(x, y - r, x, y + r);
    gr.addColorStop(0, col); gr.addColorStop(0.45, 'rgba(17,21,34,0.75)'); gr.addColorStop(1, col);
    ctx.fillStyle = gr; ctx.fill();
    ctx.globalAlpha = a * 0.22; ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = a;
    ctx.lineWidth = Math.max(1.6, r * 0.11); ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.stroke();
    /* facets */
    ctx.globalAlpha = a * 0.55; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 0.2); ctx.lineTo(x + r, y - r * 0.2);
    ctx.moveTo(x - r * 0.55, y - r * 0.78); ctx.lineTo(x - r * 0.25, y - r * 0.2); ctx.lineTo(x, y + r);
    ctx.moveTo(x + r * 0.55, y - r * 0.78); ctx.lineTo(x + r * 0.25, y - r * 0.2); ctx.lineTo(x, y + r);
    ctx.moveTo(x, y - r * 0.78); ctx.lineTo(x - r * 0.25, y - r * 0.2); ctx.moveTo(x, y - r * 0.78); ctx.lineTo(x + r * 0.25, y - r * 0.2);
    ctx.stroke();
    ctx.restore();
    if (o.glint) {
      var gt = o.glint % 4;
      if (gt < 0.5) {
        var s = Math.sin(gt / 0.5 * PI) * r * 0.5;
        ctx.save(); ctx.globalAlpha = a * 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x - r * 0.35 - s, y - r * 0.5); ctx.lineTo(x - r * 0.35 + s, y - r * 0.5);
        ctx.moveTo(x - r * 0.35, y - r * 0.5 - s); ctx.lineTo(x - r * 0.35, y - r * 0.5 + s); ctx.stroke(); ctx.restore();
      }
    }
    if (label != null) outlined(ctx, String(label), x, y - r * 0.05, Math.round(r * 0.68), '#ffffff');
  }
  function shapePath(ctx, k, x, y, r) {
    ctx.beginPath();
    if (k === 0) ctx.arc(x, y, r, 0, PI2);
    else if (k === 1) { var q = r * 0.86; TA.rrect(ctx, x - q, y - q, q * 2, q * 2, r * 0.16); }
    else if (k === 2) { var t = r * 1.15; ctx.moveTo(x, y - t); ctx.lineTo(x + t * 0.95, y + t * 0.62); ctx.lineTo(x - t * 0.95, y + t * 0.62); ctx.closePath(); }
    else { for (var i = 0; i < 6; i++) { var a = i * PI / 3; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05); } ctx.closePath(); }
  }
  function drawShape(ctx, kind, x, y, r, a, noGlow) {
    var col = SHAPEC[kind];
    if (!noGlow) glow(ctx, x, y, r * 2.1, col, 0.35 * (a == null ? 1 : a));
    ctx.save(); ctx.globalAlpha = a == null ? 1 : a;
    shapePath(ctx, kind, x, y, r);
    ctx.globalAlpha *= 0.3; ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = a == null ? 1 : a; ctx.lineWidth = Math.max(1.6, r * 0.16); ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.stroke();
    ctx.restore();
  }
  function heart(ctx, x, y, s, col, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-11, -2, -6, -11, 0, -5); ctx.bezierCurveTo(6, -11, 11, -2, 0, 6); ctx.fill();
    ctx.restore();
  }

  function drawBg(ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0c1020'); gr.addColorStop(0.55, '#080A12'); gr.addColorStop(1, '#0b0e1a');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    var t = S.anim;
    glow(ctx, PIV.x, 170, 230, VIOLET, 0.16 + 0.03 * Math.sin(t * 0.8));
    glow(ctx, 60 + Math.sin(t * 0.21) * 30, 520, 200, BLUE, 0.1);
    glow(ctx, 340 + Math.cos(t * 0.17) * 30, 470, 180, PINK, 0.07);
    ctx.save();
    S.deco.forEach(function (o) {
      ctx.globalAlpha = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(o.tw * 1.3));
      ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, PI2); ctx.fill();
    });
    ctx.restore();
  }

  function drawScale(ctx) {
    var e = beamEnds(), pz = S.pz;
    /* stand */
    ctx.save();
    ctx.fillStyle = '#111522'; ctx.strokeStyle = 'rgba(139,92,246,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(150, 284); ctx.lineTo(250, 284); ctx.lineTo(228, 266); ctx.lineTo(172, 266); ctx.closePath(); ctx.fill(); ctx.stroke();
    var pg = ctx.createLinearGradient(194, 0, 206, 0);
    pg.addColorStop(0, '#2a2350'); pg.addColorStop(0.5, '#5b45b8'); pg.addColorStop(1, '#2a2350');
    ctx.fillStyle = pg; ctx.fillRect(195, PIV.y + 6, 10, 266 - PIV.y - 6);
    ctx.strokeStyle = 'rgba(139,92,246,0.6)'; ctx.lineWidth = 1.2; ctx.strokeRect(195, PIV.y + 6, 10, 266 - PIV.y - 6);
    /* tick marks on the stand: a dial behind the pointer */
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
    for (var i = -3; i <= 3; i++) {
      var aa = PI / 2 + i * 0.09;
      ctx.beginPath(); ctx.moveTo(PIV.x + Math.cos(aa) * 52, PIV.y + Math.sin(aa) * 52); ctx.lineTo(PIV.x + Math.cos(aa) * (i ? 58 : 62), PIV.y + Math.sin(aa) * (i ? 58 : 62)); ctx.stroke();
    }
    /* pointer: hangs straight down from the beam */
    var pa = PI / 2 - S.beam.a;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(PIV.x, PIV.y); ctx.lineTo(PIV.x + Math.cos(pa) * 56, PIV.y + Math.sin(pa) * 56); ctx.stroke();
    ctx.restore();
    /* strings and pans */
    var col = pz && pz.type !== 'A' ? pz.color : GOLD;
    ['L', 'R'].forEach(function (sd) {
      var hx = sd === 'L' ? e.lx : e.rx, hy = sd === 'L' ? e.ly : e.ry, pc = panCenter(sd);
      var act = S.phase === 'play' && !S.ansMode && S.active === sd && (S.result == null);
      ctx.save();
      ctx.strokeStyle = 'rgba(200,210,255,0.45)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(pc.x - 60, pc.y - 4); ctx.moveTo(hx, hy); ctx.lineTo(pc.x + 60, pc.y - 4); ctx.moveTo(hx, hy); ctx.lineTo(pc.x, pc.y - 4); ctx.stroke();
      if (act) glow(ctx, pc.x, pc.y, 90, col, 0.22 + 0.06 * Math.sin(S.anim * 4));
      ctx.beginPath(); ctx.moveTo(pc.x - 66, pc.y - 4); ctx.quadraticCurveTo(pc.x, pc.y + 26, pc.x + 66, pc.y - 4); ctx.closePath();
      ctx.fillStyle = 'rgba(17,21,34,0.92)'; ctx.fill();
      ctx.strokeStyle = act ? col : 'rgba(139,92,246,0.9)'; ctx.lineWidth = act ? 3 : 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pc.x - 66, pc.y - 4); ctx.lineTo(pc.x + 66, pc.y - 4);
      ctx.strokeStyle = act ? col : 'rgba(77,141,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    });
    /* beam */
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(e.lx, e.ly); ctx.lineTo(e.rx, e.ry); ctx.stroke();
    ctx.strokeStyle = VIOLET; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(e.lx, e.ly); ctx.lineTo(e.rx, e.ry); ctx.stroke();
    ctx.strokeStyle = '#d9ccff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(e.lx, e.ly); ctx.lineTo(e.rx, e.ry); ctx.stroke();
    [[e.lx, e.ly], [e.rx, e.ry]].forEach(function (q) { ctx.fillStyle = '#111522'; ctx.beginPath(); ctx.arc(q[0], q[1], 5, 0, PI2); ctx.fill(); ctx.strokeStyle = CYAN; ctx.lineWidth = 2; ctx.stroke(); });
    ctx.restore();
    /* pivot jewel and lock clamps */
    glow(ctx, PIV.x, PIV.y, 30, GOLD, 0.5);
    ctx.save();
    ctx.fillStyle = GOLD; ctx.beginPath();
    ctx.moveTo(PIV.x, PIV.y - 11); ctx.lineTo(PIV.x + 9, PIV.y); ctx.lineTo(PIV.x, PIV.y + 11); ctx.lineTo(PIV.x - 9, PIV.y); ctx.closePath(); ctx.fill();
    ctx.restore();
    var lock = S.beam.locked && S.phase !== 'swing' ? 1 : 0;
    S.lockAnim = L(S.lockAnim == null ? 1 : S.lockAnim, lock, 0.25);
    var gap = 14 + (1 - S.lockAnim) * 10;
    ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * S.lockAnim; ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(PIV.x - gap, PIV.y - 16); ctx.lineTo(PIV.x - gap, PIV.y + 16); ctx.moveTo(PIV.x + gap, PIV.y - 16); ctx.lineTo(PIV.x + gap, PIV.y + 16); ctx.stroke();
    ctx.restore();
  }

  function drawPanItems(ctx) {
    var pz = S.pz;
    if (pz.type === 'A') {
      ['L', 'R'].forEach(function (sd) {
        var list = sd === 'L' ? S.tokL : S.tokR;
        list.forEach(function (tk, i) { var s = panSlot(sd, i, list.length); drawShape(ctx, pz.al.kinds[tk.k], s.x, s.y, 10.5); });
      });
      return;
    }
    /* counts under the pans */
    ['L', 'R'].forEach(function (sd) {
      var list = sd === 'L' ? S.panL : S.panR, pc = panCenter(sd);
      if (!list.length) return;
      var even = S.panL.length === S.panR.length;
      txt(ctx, String(list.length), pc.x, pc.y + 24, 12, even ? GREEN : MUTED, 'center', '800');
    });
  }

  function drawGems(ctx) {
    var pz = S.pz;
    if (pz.type === 'A') return;
    var rv = (S.phase === 'reveal' || S.phase === 'end') && S.reveal, i, gm;
    /* empty sockets in the tray */
    for (i = 0; i < pz.n; i++) {
      var tp = trayPos(i, pz.n);
      ctx.save(); ctx.strokeStyle = 'rgba(139,92,246,0.25)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(tp.x, tp.y + 2, tp.r + 5, 0, PI2); ctx.stroke(); ctx.restore();
      if (locOf(i) !== 'T') txt(ctx, String(i + 1), tp.x, tp.y + 2, 12, 'rgba(138,147,184,0.6)', 'center', '800');
    }
    var order = S.gems.slice().sort(function (a, b) { return (S.drag && S.drag.gem === a.id ? 1 : 0) - (S.drag && S.drag.gem === b.id ? 1 : 0); });
    for (i = 0; i < order.length; i++) {
      gm = order[i];
      var loc = locOf(gm.id), r = loc === 'T' ? trayPos(gm.id, pz.n).r : 15;
      if (S.drag && S.drag.gem === gm.id) r = 20;
      var sel = S.sel.indexOf(gm.id) >= 0, odd = rv && pz.odd.indexOf(gm.id) >= 0;
      var a = rv && !odd ? 0.35 : 1;
      if (S.ansMode && !sel) a = 0.9;
      if (sel || odd) {
        var rr = r + 8 + Math.sin(S.anim * 6) * 2;
        glow(ctx, gm.x, gm.y, rr * 2.2, odd ? GOLD : '#ffffff', 0.5);
        ctx.save(); ctx.strokeStyle = odd ? GOLD : '#ffffff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(gm.x, gm.y, rr, 0, PI2); ctx.stroke(); ctx.restore();
      }
      drawGem(ctx, gm.x, gm.y, r, odd ? GOLD : pz.color, gm.id + 1, { a: a, glint: S.anim + gm.glint });
      if (odd) txt(ctx, pz.dir > 0 ? 'HEAVY' : 'LIGHT', gm.x, gm.y - r - 13, 11, GOLD, 'center', '900');
      if (S.kbd && S.cursor === gm.id && S.phase === 'play') {
        ctx.save(); ctx.strokeStyle = CYAN; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -S.anim * 20;
        ctx.beginPath(); ctx.arc(gm.x, gm.y, r + 11, 0, PI2); ctx.stroke(); ctx.restore();
      }
    }
  }

  function drawAlgebraTray(ctx) {
    var al = S.pz.al, ns = al.kinds.length;
    for (var j = 0; j < ns; j++) {
      var r = pileRect(j, ns), cx = r.x + r.w / 2;
      ctx.fillStyle = 'rgba(17,21,34,0.92)'; TA.rrect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.strokeStyle = S.kbd && S.cursor === j ? CYAN : 'rgba(139,92,246,0.45)'; ctx.lineWidth = S.kbd && S.cursor === j ? 2.5 : 1.5; ctx.stroke();
      drawShape(ctx, al.kinds[j], cx - 6, r.y + 30, 11, 0.45, true);
      drawShape(ctx, al.kinds[j], cx + 6, r.y + 26, 11, 0.7, true);
      drawShape(ctx, al.kinds[j], cx, r.y + 30, 13);
      txt(ctx, SHAPEN[al.kinds[j]].toUpperCase(), cx, r.y + r.h - 10, 9, MUTED, 'center', '800');
    }
    txt(ctx, 'ANSWER', 14, 496, 10, MUTED, 'left', '800');
    for (var v = 1; v <= 8; v++) {
      var b = numRect(v), on = S.ansPick === v, rv = S.phase === 'reveal' && S.reveal;
      rv = rv || (S.phase === 'end' && S.reveal);
      var right = rv && v === al.ans, wrong = rv && on && !right;
      ctx.fillStyle = on || right ? 'rgba(255,209,102,0.16)' : 'rgba(17,21,34,0.92)';
      TA.rrect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
      ctx.strokeStyle = right ? GREEN : wrong ? RED : on ? GOLD : 'rgba(77,141,255,0.5)'; ctx.lineWidth = on || right ? 2.5 : 1.5; ctx.stroke();
      txt(ctx, String(v), b.x + b.w / 2, b.y + b.h / 2 + 1, 22, right ? GREEN : wrong ? RED : on ? GOLD : '#ffffff', 'center', '900');
    }
  }

  function drawMini(ctx, side, x, y, dirn) {
    /* one side of a history line: gems or shapes, drawn small, growing away from the centre */
    var pz = S.pz, items = [], i, j;
    if (pz.type === 'A') { for (i = 0; i < side.length; i++) for (j = 0; j < side[i]; j++) items.push(i); }
    else items = side;
    var sp = pz.type === 'A' ? 17 : 19;
    for (i = 0; i < items.length; i++) {
      var xx = x + dirn * ((dirn < 0 ? items.length - 1 - i : i) * sp + 9); /* both sides read left to right */
      if (pz.type === 'A') drawShape(ctx, pz.al.kinds[items[i]], xx, y, 6.5, 1, true);
      else {
        var odd = S.phase === 'reveal' && pz.odd.indexOf(items[i]) >= 0;
        ctx.fillStyle = odd ? 'rgba(255,209,102,0.25)' : 'rgba(17,21,34,1)';
        ctx.beginPath(); ctx.arc(xx, y, 8.5, 0, PI2); ctx.fill();
        ctx.strokeStyle = odd ? GOLD : pz.color; ctx.lineWidth = 1.5; ctx.stroke();
        txt(ctx, String(items[i] + 1), xx, y + 0.5, 10, '#ffffff', 'center', '800');
      }
    }
  }
  function drawResIcon(ctx, x, y, res, s) {
    /* a tiny beam tipped the way the scale went */
    var a = res * 0.35;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = res === 0 ? GREEN : GOLD; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * Math.cos(a), s * Math.sin(a)); ctx.lineTo(s * Math.cos(a), -s * Math.sin(a)); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 7); ctx.stroke();
    ctx.restore();
  }
  function drawHistory(ctx) {
    var p = HIST, pz = S.pz;
    ctx.fillStyle = 'rgba(17,21,34,0.82)'; TA.rrect(ctx, p.x, p.y, p.w, p.h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
    var rows = S.hist, max = 5, start = Math.max(0, rows.length - max);
    if (!rows.length) {
      txt(ctx, pz.type === 'A' ? '' : 'Your weighings show up here', p.x + p.w / 2, p.y + p.h / 2 - 8, 13, MUTED, 'center', '700');
      if (pz.type !== 'A') txt(ctx, 'Tap a gem to put it on the glowing pan', p.x + p.w / 2, p.y + p.h / 2 + 12, 11, 'rgba(138,147,184,0.7)', 'center', '600');
      return;
    }
    var lh = 18.5, y0 = p.y + 12 + (max - Math.min(max, rows.length)) * lh / 2;
    var wi = 0;
    for (var i = 0; i < start; i++) if (!rows[i].given) wi++;
    for (i = start; i < rows.length; i++) {
      var r = rows[i], y = y0 + (i - start) * lh;
      if (!r.given) wi++;
      txt(ctx, r.given ? 'GIVEN' : 'W' + wi, p.x + 10, y, 10, r.given ? GOLD : MUTED, 'left', '800');
      drawMini(ctx, r.L, W / 2 - 18, y, -1);
      drawMini(ctx, r.R, W / 2 + 18, y, 1);
      if (r.given) txt(ctx, '=', W / 2, y, 15, GOLD, 'center', '900');
      else drawResIcon(ctx, W / 2, y - 2, r.res, 9);
    }
  }

  function drawButtons(ctx) {
    var pz = S.pz, ws = weighState();
    var ansMode = S.ansMode && pz.type !== 'A';
    var labels = {
      clear: ansMode ? (S.used < pz.limit ? 'Back' : '') : 'Clear',
      weigh: ansMode ? 'Lock in' : 'Weigh',
      ans: pz.type === 'A' ? 'Lock in' : ansMode ? '' : 'Answer'
    };
    var on = {
      clear: ansMode ? S.used < pz.limit : (S.panL.length + S.panR.length + S.tokL.length + S.tokR.length) > 0,
      weigh: ansMode ? canLock() : ws.ok,
      ans: pz.type === 'A' ? canLock() : !ansMode
    };
    for (var b in BTN) {
      if (!labels[b]) continue;
      var r = BTN[b], main = b === 'weigh', act = on[b] && S.phase === 'play';
      var col = main ? (ansMode ? GOLD : CYAN) : b === 'ans' ? GOLD : VIOLET;
      if (main && act) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 90, col, 0.25 + 0.08 * Math.sin(S.anim * 4));
      ctx.save();
      ctx.globalAlpha = act ? 1 : 0.45;
      ctx.fillStyle = main && act ? (ansMode ? 'rgba(255,209,102,0.16)' : 'rgba(53,217,242,0.14)') : 'rgba(17,21,34,0.95)';
      TA.rrect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = main ? 2.5 : 1.8; ctx.stroke();
      txt(ctx, labels[b], r.x + r.w / 2, r.y + r.h / 2 - (main && !ansMode ? 6 : 0), main ? 20 : 15, act ? '#ffffff' : MUTED, 'center', '900');
      if (main && !ansMode) {
        var left = pz.limit - S.used;
        txt(ctx, left + ' left', r.x + r.w / 2, r.y + r.h / 2 + 14, 11, act ? col : MUTED, 'center', '800');
      }
      ctx.restore();
    }
  }

  function inlineShapes(ctx, parts, x, y, size) {
    /* parts: strings and {shape} icons, centred on x */
    ctx.font = '900 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var widths = parts.map(function (p) { return typeof p === 'string' ? ctx.measureText(p).width : size * 1.25; });
    var tot = widths.reduce(function (a, b) { return a + b; }, 0), cx = x - tot / 2;
    parts.forEach(function (p, i) {
      if (typeof p === 'string') txt(ctx, p, cx, y, size, '#ffffff', 'left', '900');
      else drawShape(ctx, p.k, cx + widths[i] / 2, y, size * 0.42, 1, true);
      cx += widths[i];
    });
  }
  function drawTopBar(ctx) {
    var pz = S.pz;
    if (pz.type === 'A') {
      var k = pz.al.kinds;
      inlineShapes(ctx, ['How many ', { k: k[1] }, ' balance one ', { k: k[0] }, ' ?'], W / 2, 24, 18);
    } else {
      var t = pz.type === 'H' ? ['One gem is ', 'HEAVIER', GOLD] : pz.type === 'L' ? ['One gem is ', 'LIGHTER', CYAN] : pz.type === 'X' ? ['One gem is ', 'OFF', PINK] : ['', 'TWO', GREEN];
      var tail = pz.type === 'X' ? ': heavy or light' : pz.type === '2H' ? ' gems are heavier' : '. Find it.';
      ctx.font = '900 18px system-ui, -apple-system, "Segoe UI", sans-serif';
      var w1 = ctx.measureText(t[0]).width, w2 = ctx.measureText(t[1]).width, w3 = ctx.measureText(tail).width, x = W / 2 - (w1 + w2 + w3) / 2;
      txt(ctx, t[0], x, 24, 18, '#ffffff', 'left', '900');
      txt(ctx, t[1], x + w1, 24, 18, t[2], 'left', '900');
      txt(ctx, tail, x + w1 + w2, 24, 18, '#ffffff', 'left', '900');
    }
    /* line 2: puzzle, weighing pips, lives */
    txt(ctx, (S.daily ? 'PUZZLE ' + S.p + '/' + DAILY_N : 'PUZZLE ' + S.p) + (pz.tight ? '  TIGHT' : ''), 14, 52, 11, pz.tight ? PINK : MUTED, 'left', '800');
    var n = pz.limit, x0 = W / 2 - (n - 1) * 11;
    for (var i = 0; i < n; i++) {
      var used = i < S.used, px = x0 + i * 22;
      ctx.save(); ctx.translate(px, 52); ctx.rotate(PI / 4);
      if (!used) { glow(ctx, 0, 0, 14, CYAN, 0.4); ctx.fillStyle = CYAN; ctx.fillRect(-5, -5, 10, 10); }
      else { ctx.strokeStyle = DIM; ctx.lineWidth = 2; ctx.strokeRect(-5, -5, 10, 10); }
      ctx.restore();
    }
    if (pz.type === 'A') txt(ctx, 'optional', W / 2 + n * 11 + 8, 52, 10, MUTED, 'left', '700');
    if (!S.daily) for (var h = 0; h < LIVES; h++) {
      var hx = W - 20 - (LIVES - 1 - h) * 22;
      if (h < S.lives) { glow(ctx, hx, 52, 14, PINK, 0.3); heart(ctx, hx, 53, 0.95, PINK, 1); }
      else heart(ctx, hx, 53, 0.95, DIM, 1);
    }
    else if (S.streak > 0) txt(ctx, 'x' + (1 + 0.25 * Math.min(8, S.streak)).toFixed(2).replace(/0$/, ''), W - 14, 52, 12, GOLD, 'right', '900');
    if (!S.daily && S.streak > 0) txt(ctx, 'x' + (1 + 0.25 * Math.min(8, S.streak)).toFixed(2).replace(/0$/, ''), W - 88, 52, 12, GOLD, 'right', '900');
    /* quick-bonus bar */
    var q = C(1 - S.ptime / 45, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(14, 64, W - 28, 3);
    if (q > 0) { ctx.fillStyle = GOLD; ctx.globalAlpha = 0.7; ctx.fillRect(14, 64, (W - 28) * q, 3); ctx.globalAlpha = 1; }
  }

  function drawResultLabel(ctx) {
    var y = 298;
    if (S.phase === 'reveal' && S.reveal) return;
    if (S.result != null && S.phase === 'play') {
      var res = S.result, s = res > 0 ? 'LEFT IS HEAVIER' : res < 0 ? 'RIGHT IS HEAVIER' : 'BALANCED';
      outlined(ctx, s, W / 2, y, 15, res === 0 ? GREEN : GOLD);
    } else if (S.msgT > 0) {
      ctx.save(); ctx.globalAlpha = C(S.msgT / 0.3, 0, 1);
      outlined(ctx, S.msg, W / 2, y, 13, PINK); ctx.restore();
    } else if (S.phase === 'play' && S.pz.type === 'A' && !S.tokL.length && !S.tokR.length) {
      txt(ctx, 'Work it out from the givens, or weigh shapes to check', W / 2, y, 11, MUTED, 'center', '700');
    } else if (S.phase === 'play' && S.ansMode) {
      outlined(ctx, need() === 2 ? 'Tap the two heavy gems, then Lock in' : 'Tap the odd gem, then Lock in', W / 2, y, 13, GOLD);
    }
  }

  function drawReveal(ctx) {
    var R = S.reveal; if (!R || (S.phase !== 'reveal' && S.phase !== 'end')) return;
    var k = TA.ease(S.pt / 0.3), pz = S.pz;
    ctx.save(); ctx.globalAlpha = k;
    var y = HIST.y + 34;
    ctx.fillStyle = 'rgba(8,10,18,0.94)'; TA.rrect(ctx, HIST.x, HIST.y, HIST.w, HIST.h, 14); ctx.fill();
    ctx.strokeStyle = R.ok ? GREEN : RED; ctx.lineWidth = 2.5; ctx.stroke();
    outlined(ctx, R.ok ? (R.spare > 0 ? 'SOLVED + ' + R.spare + ' SPARE' : 'SOLVED') : 'NOT QUITE', W / 2, y - 12, 22, R.ok ? GREEN : RED);
    var line;
    if (pz.type === 'A') line = '1 ' + SHAPEN[pz.al.kinds[0]] + ' = ' + pz.al.ans + ' ' + SHAPEN[pz.al.kinds[1]] + (pz.al.ans > 1 ? 's' : '');
    else if (pz.type === '2H') line = 'Gems ' + (pz.odd[0] + 1) + ' and ' + (pz.odd[1] + 1) + ' were heavy';
    else line = 'Gem ' + (pz.odd[0] + 1) + ' was ' + (pz.dir > 0 ? 'heavier' : 'lighter');
    txt(ctx, line, W / 2, y + 14, 14, '#ffffff', 'center', '800');
    var tip = R.ok ? (R.mult > 1 ? 'Streak x' + R.mult.toFixed(2).replace(/0$/, '') : (pz.minW ? 'Fewest possible: ' + pz.minW + ' weighing' + (pz.minW > 1 ? 's' : '') : 'Worked out from the givens')) :
      (!R.certain ? 'The scale had not ruled out every other gem yet' : pz.minW ? 'Fewest possible: ' + pz.minW + ' weighing' + (pz.minW > 1 ? 's' : '') : 'Check the givens again');
    txt(ctx, tip, W / 2, y + 36, 11, MUTED, 'center', '700');
    ctx.restore();
  }

  function drawBanner(ctx) {
    if (S.banner <= 0 || S.phase === 'reveal') return;
    var t = 1.4 - S.banner, a = C(Math.min(t / 0.15, S.banner / 0.35), 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    var y = 172 + (1 - TA.ease(t / 0.3)) * 14;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 110, y - 26, 180, 52, 14); ctx.fill();
    ctx.strokeStyle = S.pz.color; ctx.lineWidth = 2; ctx.stroke();
    outlined(ctx, 'PUZZLE ' + S.p, W / 2, y - 6, 22, '#ffffff');
    var sub = S.pz.type === 'A' ? 'Shape logic' : S.pz.n + ' gems, ' + S.pz.limit + ' weighing' + (S.pz.limit > 1 ? 's' : '');
    txt(ctx, sub, W / 2, y + 14, 11, S.pz.type === 'A' ? GOLD : S.pz.color, 'center', '800');
    ctx.restore();
  }

  function drawDrag(ctx) {
    if (!S.drag || S.drag.kind == null) return;
    drawShape(ctx, S.pz.al.kinds[S.drag.kind], S.drag.x, S.drag.y - 6, 14);
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(ctx);
    drawScale(ctx);
    drawPanItems(ctx);
    drawHistory(ctx);
    if (S.pz.type === 'A') drawAlgebraTray(ctx);
    drawGems(ctx);
    drawButtons(ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawTopBar(ctx);
    drawResultLabel(ctx);
    drawBanner(ctx);
    drawReveal(ctx);
    drawDrag(ctx);
  }

  TA.run({
    slug: 'scale-sense', width: W, height: H, maxScale: 1.25,
    coach: 'Tap a pan to pick it, tap gems to load it (or drag them), then Weigh.',
    coachAt: 0.15,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Puzzles keep coming and get harder. A wrong answer costs one of 3 lives.' },
      { id: 'daily', label: "Today's run", hint: 'The same 8 puzzles for everyone today. No lives: just solve as many as you can.' }
    ],
    seedSalt: 53,
    setup: newRun,
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: down, move: move, up: up,
    key: key,
    onMode: function (g) { newRun(g); }
  });

  if (/[?&]debug\b/.test(location.search)) {
    window.__scalesense = function () { return S; };
    window.__scalesenseApi = {
      solv1: solv1, solv2: solv2, minWeigh: minWeigh, makePuzzle: makePuzzle, makeAlgebra: makeAlgebra, specFor: specFor, planWeighing: planWeighing,
      initHyps: initHyps, filterHyps: filterHyps, candGems: candGems, solvedBy: solvedBy, rankOf: rankOf, pairList: pairList,
      trayPos: trayPos, panCenter: panCenter, pileRect: pileRect, numRect: numRect, BTN: BTN, DAILY_P: DAILY_P, panSlot: panSlot
    };
  }
})();
