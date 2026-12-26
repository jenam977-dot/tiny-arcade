/* Orb Reef — an aim-and-fire orb shooter under the sea. Pip the octopus
   fires glowing orbs up into a cluster that hangs from the reef roof.
   Three or more of one colour pop; orbs left with no link to the roof
   fall, and falling orbs score big. Drag to aim (the dotted guide shows
   the first wall bounce), let go to fire, tap the next orb to swap.
   Every miss counts down to the roof dropping a row.
   Ten hand-made stages bring in one new thing at a time (critters to free,
   stone orbs, bank shots, bomb orbs, rainbow orbs, a drifting reef) up to
   the Gloom Crown, a boss board. After it, Deep stages go on for score.
   Every stage is played through by a simulated aiming player in testing.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, TAU = Math.PI * 2;
  var W = 400, H = 640, R = 16, D = 32, ROWH = D * Math.sqrt(3) / 2;
  var LEFT = 8, RIGHT = 392, Y0 = 58, LX = 200, LY = 582, DANGER = 538;
  var V = 960, STEP = 1 / 240, HITD = 26, NR = 24;
  var AMIN = 0.13, AMAX = Math.PI - 0.13;
  var NEXT_X = 268, NEXT_Y = 610, NEXT_HIT = 40;
  var COLS = ['#F472B6', '#35D9F2', '#FFD166', '#A3E635', '#8B5CF6', '#4D8DFF'];
  var LIGHT = ['#ffd3ea', '#c8f7ff', '#fff1c7', '#e6ffb8', '#ddd0ff', '#cfe0ff'];
  var DARK = ['#8a1f5c', '#0b6f86', '#9a6a00', '#4c7a00', '#3d1d93', '#1c3f9e'];
  var RB = 9;
  var SALT = 31;
  var FINAL = 10;

  /* Stages. Row strings: even rows have 12 cells, odd rows 11 (they sit half
     a cell to the right). a-e = colour slots, A-E = a critter in that colour,
     s = stone, x = bomb, K = the Crown's body, . = empty. */
  var STAGES = [
    { name: 'First Light', goal: 'clear', nc: 3, roof: 8, par: 16, tip: 'basics', rows: [
      'a a a b b b c c c a a a',
      ' a a b b b c c c a a b',
      'c c c a a a b b b c c c',
      ' c c a a a b b b c c c'
    ] },
    { name: 'Hanging Gardens', goal: 'clear', nc: 3, roof: 7, par: 14, tip: 'drop', rows: [
      '. . . a . . . . b . . .',
      ' . . a . . . . b . . .',
      '. c c b b . . c c a a .',
      ' c b b c c . c a a c c',
      '. b c c b . . a c c a a',
      ' . c b b c . . a a c .'
    ] },
    { name: 'Little Lights', goal: 'free', nc: 3, roof: 7, par: 14, tip: 'critter', rows: [
      'a a b b c c a a b b c c',
      ' a b b c c a a b b c c',
      'b b c c a a b b c c a a',
      ' b C c a a B b c c A a',
      'c c a a b b c c a a b b',
      ' c a a b b c c a a b b'
    ] },
    { name: 'Stone Garden', goal: 'clear', nc: 3, roof: 8, par: 16, tip: 'stone', rows: [
      'a a a b b b c c c a a a',
      ' a a b b b c c c a a b',
      'c s s a a a b b b s s c',
      ' c c s a a b b s c c c'
    ] },
    { name: 'Bank Shots', goal: 'free', nc: 4, roof: 8, par: 16, tip: 'bank', rows: [
      'a b c d a b c d a b c d',
      ' b c d a b c d a b c d',
      'c d s s s s s s s s d a',
      ' d a . . . . . . . c b',
      'B b . . . . . . . . a A'
    ] },
    { name: 'Spark Bombs', goal: 'clear', nc: 4, roof: 7, par: 18, tip: 'bomb', rows: [
      'a a b b c c d d a a b b',
      ' a b b c x d d a a b b',
      'c c d d c c a a x b c c',
      ' c d x a a b b c c d d',
      'd d a a b b c c d d a a',
      ' d a a b b c x d d a a',
      '. . b b . . . . c c . .'
    ] },
    { name: 'Rainbow Tide', goal: 'free', nc: 4, roof: 7, par: 16, tip: 'rainbow', rb: true, rows: [
      'a a b b c c d d a a b b',
      ' b c c d d a a b b c c',
      'c d d a a b b c c d d a',
      ' d a C b b c c D d a a',
      'a b b c c d d a a b b c',
      ' b c c d d A a b b c c'
    ] },
    { name: 'Drifting Reef', goal: 'clear', nc: 4, roof: 7, par: 16, tip: 'drift', amp: 30, w: 0.7, rows: [
      '. a a b b c c d d a a .',
      ' . b b c c d d a a b .',
      '. c c d d a a b b c c .',
      ' . d a a b b c c d d .',
      '. . . b b c c d d . . .'
    ] },
    { name: 'Deep Mix', goal: 'free', nc: 5, roof: 7, par: 22, tip: 'mix', rows: [
      'a a b b c c d d e e a a',
      ' b c c d s e e a x b b',
      'c d d e s a a s b c c d',
      ' d e a s b b s c b d e',
      'e a a x c c d d e e a a',
      ' A b b c c s d e e a b',
      'b c C d d e e a a b b c',
      ' c d d e e a a B b c c'
    ] },
    { name: 'The Gloom Crown', goal: 'boss', nc: 4, roof: 7, par: 26, tip: 'boss', boss: { hp: 10, every: 4 }, rows: [
      'a b c d a K K a b c d a',
      ' b c d a K K K b c d a',
      'c d a b c K K d a b c d',
      ' d a b c d a b c d a b',
      'a b c d a b c d a b c d',
      ' b c d a b c d a b c d',
      'c c d d a a b b c c d d'
    ] }
  ];

  var TIPS = {
    basics: { t: 'HOW IT WORKS', s: 'Drag to aim, let go to fire. Three or more of one colour pop.' },
    swap: { t: 'SWAP', s: 'Tap the orb beside Pip to swap it with the one you hold.' },
    drop: { t: 'CUT THEM LOOSE', s: 'Orbs with no link to the roof fall. Falling orbs score big.' },
    roof: { t: 'THE ROOF DROPS', s: 'Shots that pop nothing count down. At zero the roof comes down.' },
    critter: { t: 'FREE THE CRITTERS', s: 'Pop or drop the orbs that hold the little fish.' },
    stone: { t: 'NEW: STONE ORB', s: 'Stones never pop. Cut them loose and they fall.' },
    bank: { t: 'BANK SHOTS', s: 'One wall bounce scores x1.5, two bounces x3. The guide shows one.' },
    bomb: { t: 'NEW: BOMB ORB', s: 'Land a shot next to a bomb, or pop orbs touching it. Boom.' },
    rainbow: { t: 'NEW: RAINBOW ORB', s: 'Takes the best colour where it lands. Drop 8 at once to earn one.' },
    drift: { t: 'NEW: DRIFTING REEF', s: 'The whole reef sways. Aim where it will be.' },
    mix: { t: 'EVERYTHING AT ONCE', s: 'Five colours now. Free the three fish.' },
    boss: { t: 'FINAL STAGE: THE GLOOM CROWN', s: 'Pop orbs that touch the Crown to hurt it. It grows new ones.' },
    streak: { t: 'STREAK', s: 'Pop on every shot to raise your multiplier, up to x3.' },
    deep: { t: 'THE DEEP', s: 'Down here every shot counts toward the roof, not just misses.' }
  };

  var S = null, clock = 0;

  /* ---------- grid helpers ---------- */
  function ncols(r) { return r & 1 ? 11 : 12; }
  function baseX(r, c) { return LEFT + R + c * D + (r & 1 ? R : 0); }
  function offX(b, t) { return b.amp ? b.amp * Math.sin(t * b.w) : 0; }
  function cellY(b, r) { return b.y0 + R + r * ROWH; }
  function inGrid(r, c) { return r >= 0 && r < NR && c >= 0 && c < ncols(r); }
  function valid(b, r, c) {
    if (!inGrid(r, c)) return false;
    if (!b.amp) return true;
    var x = baseX(r, c);
    return x - b.amp >= LEFT + R - 0.5 && x + b.amp <= RIGHT - R + 0.5;
  }
  function nbrs(r, c) {
    if (r & 1) return [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]];
    return [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]];
  }
  function at(b, r, c) { return inGrid(r, c) ? b.g[r][c] : null; }
  function emptyGrid() { var g = []; for (var r = 0; r < NR; r++) { var row = []; for (var c = 0; c < ncols(r); c++) row.push(null); g.push(row); } return g; }

  /* ---------- boards ---------- */
  function parseRows(def, cmap) {
    var g = emptyGrid(), boss = null, crit = 0;
    def.rows.forEach(function (s, r) {
      var tk = s.trim().split(/\s+/);
      if (tk.length !== ncols(r)) throw new Error('orb-shot: row ' + r + ' of ' + def.name + ' has ' + tk.length + ' cells');
      tk.forEach(function (ch, c) {
        if (ch === '.') return;
        if (ch === 's') g[r][c] = { k: 's' };
        else if (ch === 'x') g[r][c] = { k: 'x' };
        else if (ch === 'K') { g[r][c] = { k: 'K' }; if (!boss) boss = { cells: [] }; boss.cells.push([r, c]); }
        else {
          var low = ch.toLowerCase(), i = 'abcdef'.indexOf(low);
          g[r][c] = { k: 'c', c: cmap[i] };
          if (ch !== low) { g[r][c].cr = 1; crit++; }
        }
      });
    });
    return { g: g, boss: boss, crit: crit };
  }
  function makeBoard(def, cmap) {
    var p = parseRows(def, cmap);
    var b = { g: p.g, y0: Y0, amp: def.amp || 0, w: def.w || 0, t: 0, crit: p.crit, freed: 0, misses: 0, shots: 0,
      roof: def.roof, allCount: !!def.deep, goal: def.goal, nc: def.nc, colors: cmap.slice(0, def.nc), boss: null };
    if (p.boss) {
      b.boss = { hp: def.boss.hp, max: def.boss.hp, every: def.boss.every, cells: p.boss.cells, flash: 0 };
    }
    return b;
  }
  function cloneBoard(b) {
    var n = {}; for (var k in b) n[k] = b[k];
    n.g = b.g.map(function (row) { return row.slice(); });
    if (b.boss) { n.boss = {}; for (k in b.boss) n.boss[k] = b.boss[k]; }
    return n;
  }
  function count(b, fn) { var n = 0; for (var r = 0; r < NR; r++) for (var c = 0; c < b.g[r].length; c++) { var x = b.g[r][c]; if (x && fn(x)) n++; } return n; }
  function leftToClear(b) { return count(b, function (x) { return x.k !== 'K'; }); }
  function presentColors(b) {
    var seen = {}, out = [];
    for (var r = 0; r < NR; r++) for (var c = 0; c < b.g[r].length; c++) { var x = b.g[r][c]; if (x && x.k === 'c' && !seen[x.c]) { seen[x.c] = 1; out.push(x.c); } }
    return out;
  }
  function lowestRow(b) { for (var r = NR - 1; r >= 0; r--) for (var c = 0; c < b.g[r].length; c++) if (b.g[r][c]) return r; return -1; }
  function overLine(b) { var r = lowestRow(b); return r >= 0 && cellY(b, r) + R > DANGER; }
  function goalDone(b) {
    if (b.goal === 'clear') return leftToClear(b) === 0;
    if (b.goal === 'free') return b.freed >= b.crit;
    if (b.goal === 'boss') return b.boss && b.boss.hp <= 0;
    return false;
  }

  /* ---------- shot flight: one fixed-step path, used by the game, the guide and the test player ---------- */
  function trace(b, ang, t0, pts) {
    var x = LX, y = LY, vx = Math.cos(ang) * V * STEP, vy = -Math.sin(ang) * V * STEP, t = t0, bn = 0, hit = null, i, r, c;
    for (i = 0; i < 1400; i++) {
      x += vx; y += vy; t += STEP;
      if (x < LEFT + R) { x = 2 * (LEFT + R) - x; vx = -vx; bn++; if (pts) pts.bounces.push(pts.xy.length); }
      else if (x > RIGHT - R) { x = 2 * (RIGHT - R) - x; vx = -vx; bn++; if (pts) pts.bounces.push(pts.xy.length); }
      if (pts) pts.xy.push(x, y);
      if (y - R <= b.y0) { hit = 'top'; break; }
      var ox = offX(b, t), rr = Math.round((y - b.y0 - R) / ROWH);
      for (r = Math.max(0, rr - 1); r <= Math.min(NR - 1, rr + 1) && !hit; r++) {
        var cy = b.y0 + R + r * ROWH;
        if (Math.abs(cy - y) > HITD) continue;
        var row = b.g[r];
        for (c = 0; c < row.length; c++) {
          if (!row[c]) continue;
          var dx = baseX(r, c) + ox - x, dy = cy - y;
          if (dx * dx + dy * dy < HITD * HITD) { hit = [r, c]; break; }
        }
      }
      if (hit) break;
    }
    var cell = snap(b, x, y, t, hit);
    return { r: cell ? cell[0] : -1, c: cell ? cell[1] : -1, bn: bn, n: i + 1, x: x, y: y, t: t, hit: hit };
  }
  function snap(b, x, y, t, hit) {
    var ox = offX(b, t), best = null, bd = 1e12, r, c;
    function consider(rr, cc) {
      if (!valid(b, rr, cc) || b.g[rr][cc]) return;
      var dx = baseX(rr, cc) + ox - x, dy = cellY(b, rr) - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = [rr, cc]; }
    }
    if (hit && hit !== 'top') nbrs(hit[0], hit[1]).forEach(function (n) { consider(n[0], n[1]); });
    if (hit === 'top' || y - b.y0 < R + ROWH * 0.7) for (c = 0; c < 12; c++) consider(0, c);
    if (!best) {
      for (r = 0; r < NR; r++) for (c = 0; c < ncols(r); c++) {
        if (b.g[r][c] || !valid(b, r, c)) continue;
        var att = r === 0 || nbrs(r, c).some(function (n) { return at(b, n[0], n[1]); });
        if (att) consider(r, c);
      }
    }
    return best;
  }

  /* ---------- what happens when a shot lands ---------- */
  function flood(b, r, c, col) {
    var seen = {}, out = [], st = [[r, c]];
    seen[r * 16 + c] = 1;
    while (st.length) {
      var p = st.pop(); out.push(p);
      var ns = nbrs(p[0], p[1]);
      for (var i = 0; i < 6; i++) {
        var q = ns[i], x = at(b, q[0], q[1]), key = q[0] * 16 + q[1];
        if (x && x.k === 'c' && x.c === col && !seen[key]) { seen[key] = 1; st.push(q); }
      }
    }
    return out;
  }
  function rainbowColor(b, r, c) {
    var best = -1, bn = -1, ns = nbrs(r, c);
    for (var i = 0; i < 6; i++) {
      var x = at(b, ns[i][0], ns[i][1]);
      if (!x || x.k !== 'c') continue;
      b.g[r][c] = { k: 'c', c: x.c };
      var n = flood(b, r, c, x.c).length;
      b.g[r][c] = null;
      if (n > bn) { bn = n; best = x.c; }
    }
    return best;
  }
  function resolve(b, r, c, kind, rnd) {
    var res = { r: r, c: c, pop: [], drop: [], blast: [], freed: 0, boss: 0, col: kind, grew: [], roof: false };
    var col = kind;
    if (kind === RB) { col = rainbowColor(b, r, c); if (col < 0) col = b.colors[Math.floor((rnd ? rnd() : 0) * b.colors.length)]; res.rb = true; }
    res.col = col;
    b.g[r][c] = { k: 'c', c: col };
    var gone = {}, list = [], bombs = [];
    function take(rr, cc) { var k = rr * 16 + cc; if (gone[k]) return; var x = at(b, rr, cc); if (!x || x.k === 'K') return; gone[k] = 1; list.push([rr, cc, x]); if (x.k === 'x') bombs.push([rr, cc]); }
    function bombsNear(rr, cc) { nbrs(rr, cc).forEach(function (n) { var x = at(b, n[0], n[1]); if (x && x.k === 'x') take(n[0], n[1]); }); }
    var grp = flood(b, r, c, col);
    if (grp.length >= 3) { grp.forEach(function (p) { take(p[0], p[1]); }); grp.forEach(function (p) { bombsNear(p[0], p[1]); }); }
    else {
      var nb = nbrs(r, c).some(function (n) { var x = at(b, n[0], n[1]); return x && x.k === 'x'; });
      if (nb) { take(r, c); bombsNear(r, c); }
    }
    /* bombs blast every cell within two rings, and set off other bombs */
    for (var bi = 0; bi < bombs.length; bi++) {
      var bb = bombs[bi], bx = baseX(bb[0], bb[1]), by = bb[0] * ROWH;
      res.blast.push([bb[0], bb[1]]);
      for (var rr = Math.max(0, bb[0] - 2); rr <= Math.min(NR - 1, bb[0] + 2); rr++) {
        for (var cc = 0; cc < ncols(rr); cc++) {
          if (!b.g[rr][cc]) continue;
          var dx = baseX(rr, cc) - bx, dy = rr * ROWH - by;
          if (dx * dx + dy * dy <= 65 * 65) take(rr, cc);
        }
      }
    }
    var bossTouch = 0;
    list.forEach(function (p) {
      b.g[p[0]][p[1]] = null;
      if (p[2].cr) res.freed++;
      res.pop.push({ r: p[0], c: p[1], cell: p[2] });
    });
    if (b.boss && list.length) {
      list.forEach(function (p) {
        if (nbrs(p[0], p[1]).some(function (n) { var x = at(b, n[0], n[1]); return x && x.k === 'K'; })) bossTouch++;
      });
      if (bossTouch) { res.boss = Math.min(3, bossTouch); b.boss.hp = Math.max(0, b.boss.hp - res.boss); }
    }
    /* anything without a link to the roof (or the Crown) falls */
    var seen = {}, st = [], rr2, cc2;
    for (cc2 = 0; cc2 < 12; cc2++) if (b.g[0][cc2]) { seen[cc2] = 1; st.push([0, cc2]); }
    if (b.boss) b.boss.cells.forEach(function (p) { var k = p[0] * 16 + p[1]; if (!seen[k]) { seen[k] = 1; st.push(p); } });
    while (st.length) {
      var p = st.pop(), ns = nbrs(p[0], p[1]);
      for (var i = 0; i < 6; i++) { var q = ns[i], k = q[0] * 16 + q[1]; if (!seen[k] && at(b, q[0], q[1])) { seen[k] = 1; st.push(q); } }
    }
    for (rr2 = 0; rr2 < NR; rr2++) for (cc2 = 0; cc2 < ncols(rr2); cc2++) {
      var x = b.g[rr2][cc2];
      if (x && !seen[rr2 * 16 + cc2]) { b.g[rr2][cc2] = null; if (x.cr) res.freed++; res.drop.push({ r: rr2, c: cc2, cell: x }); }
    }
    b.freed += res.freed;
    b.shots++;
    if (!res.pop.length || b.allCount) {
      b.misses++;
      if (b.misses >= b.roof) { b.misses = 0; b.y0 += ROWH; res.roof = true; }
    }
    if (b.boss && b.boss.hp > 0 && b.boss.every && b.shots % b.boss.every === 0) grow(b, res, rnd);
    return res;
  }
  /* the Crown grows up to three new orbs in the empty cells around it */
  function grow(b, res, rnd) {
    var spots = [], seen = {};
    b.boss.cells.forEach(function (p) {
      nbrs(p[0], p[1]).forEach(function (n) {
        var k = n[0] * 16 + n[1];
        if (!seen[k] && valid(b, n[0], n[1]) && !b.g[n[0]][n[1]]) { seen[k] = 1; spots.push(n); }
      });
    });
    var rf = rnd || Math.random;
    for (var i = 0; i < 3 && spots.length; i++) {
      var j = Math.floor(rf() * spots.length), s = spots.splice(j, 1)[0];
      var col = b.colors[Math.floor(rf() * b.colors.length)];
      b.g[s[0]][s[1]] = { k: 'c', c: col };
      res.grew.push([s[0], s[1]]);
    }
  }
  function nextColor(b, rnd) {
    var pc = presentColors(b);
    if (!pc.length) pc = b.colors;
    return pc[Math.floor(rnd() * pc.length)];
  }

  /* ---------- scoring ---------- */
  function shotPoints(res, streak) {
    var mult = Math.min(3, 1 + 0.25 * Math.max(0, streak - 1));
    var bank = res.bn >= 2 ? 3 : res.bn === 1 ? 1.5 : 1;
    if (!res.pop.length) return { pop: 0, drop: 0, total: 0, mult: mult, bank: 1 };
    var n = Math.min(30, res.drop.length);
    var pop = res.pop.length * 10, drop = 20 * n + 10 * n * (n - 1) / 2;
    var extra = res.freed * 150 + res.boss * 100;
    return { pop: pop, drop: drop, extra: extra, mult: mult, bank: bank, total: Math.round((pop + drop) * mult * bank + extra) };
  }

  /* ---------- the aiming player (used by tests and by the fairness check) ---------- */
  function evalShot(b, kind, ang, t0) {
    var tr = trace(b, ang, t0);
    if (tr.r < 0) return null;
    var nb = cloneBoard(b);
    var res = resolve(nb, tr.r, tr.c, kind, function () { return 0.5; });
    var v;
    if (goalDone(nb)) v = 1000;
    else if (overLine(nb)) v = -1000;
    else {
      v = res.pop.length + res.drop.length * 1.6 + res.freed * 10 + res.boss * 14 + res.blast.length * 2;
      if (!res.pop.length) {
        var same = 0;
        nbrs(tr.r, tr.c).forEach(function (n) { var x = at(nb, n[0], n[1]); if (x && x.k === 'c' && x.c === res.col) same++; });
        v = same * 0.9 - 1.2;
        if (res.roof) v -= 2.5;
      }
      var low = lowestRow(nb);
      if (low >= 0) v -= Math.max(0, (cellY(nb, low) + R) - (DANGER - 4 * ROWH)) / ROWH * 1.5;
      if (nb.goal === 'free') {
        /* the test player looks toward the fish: hitting near them helps */
        var best = 99;
        for (var r = 0; r < NR; r++) for (var c = 0; c < ncols(r); c++) { var x = nb.g[r][c]; if (x && x.cr) best = Math.min(best, Math.abs(r - tr.r) + Math.abs(c - tr.c) / 2); }
        if (best < 99) v -= best * 0.08;
      }
      if (nb.boss) {
        var bd = 99;
        nb.boss.cells.forEach(function (p) { bd = Math.min(bd, Math.abs(p[0] - tr.r) + Math.abs(p[1] - tr.c) / 2); });
        v -= bd * 0.06;
      }
    }
    return { v: v, tr: tr, res: res };
  }
  function bestShot(b, cur, next, t0, opts) {
    opts = opts || {};
    var n = opts.n || 90, best = null, kinds = opts.noSwap || next == null ? [cur] : [cur, next];
    for (var k = 0; k < kinds.length; k++) {
      for (var i = 0; i <= n; i++) {
        var a = AMIN + (AMAX - AMIN) * i / n;
        var e = evalShot(b, kinds[k], a, t0);
        if (!e) continue;
        var v = e.v - (k ? 0.05 : 0);
        if (!best || v > best.v) best = { v: v, ang: a, swap: k === 1, tr: e.tr };
      }
    }
    return best;
  }
  /* plays one stage to the end with no drawing; returns how it went */
  function simStage(def, cmap, seed, opts) {
    var rnd = TA.rng(seed), b = makeBoard(def, cmap), q = [firstColor(b, rnd), nextColor(b, rnd)], rbHeld = !!def.rb;
    if (rbHeld) q[1] = RB;
    var t = 0, shots = 0;
    var banks = 0;
    while (shots < 200) {
      var pick = bestShot(b, q[0], q[1], t, opts);
      if (pick.swap) { var tmp = q[0]; q[0] = q[1]; q[1] = tmp; }
      var tr = trace(b, pick.ang, t);
      t = tr.t + 0.45;
      var res = resolve(b, tr.r, tr.c, q[0], rnd);
      shots++;
      if (tr.bn && res.pop.length) banks++;
      if (goalDone(b)) return { win: true, shots: shots, banks: banks };
      if (overLine(b)) return { win: false, shots: shots, banks: banks };
      q[0] = q[1];
      q[1] = nextColor(b, rnd);
      var pc = presentColors(b);
      if (q[0] !== RB && pc.length && pc.indexOf(q[0]) < 0) q[0] = nextColor(b, rnd);
      if (opts && opts.earnRb && res.drop.length >= 8) q[1] = RB;
      else if (q[1] !== RB && pc.length && pc.indexOf(q[1]) < 0) q[1] = nextColor(b, rnd);
    }
    return { win: false, shots: shots, banks: banks };
  }
  function firstColor(b, rnd) {
    /* the first orb matches something in the bottom row, so the first shot can pop */
    var low = lowestRow(b), cs = [];
    for (var c = 0; c < ncols(low); c++) { var x = b.g[low][c]; if (x && x.k === 'c') cs.push(x.c); }
    return cs.length ? cs[Math.floor(cs.length / 2)] : nextColor(b, rnd);
  }

  /* ---------- Deep stages (after the Crown): seeded reefs ---------- */
  function deepDef(n, rnd) {
    var boss = n % 5 === 0;
    var nc = n >= 4 ? 6 : 5, rows = Math.min(12, 6 + Math.floor(n / 2));
    var goal = boss ? 'boss' : rnd() < 0.5 ? 'free' : 'clear';
    var amp = !boss && n > 2 && rnd() < 0.3 ? 28 : 0;
    var letters = 'abcdef'.slice(0, nc), out = [], crit = 0, prev = null;
    var stoneP = n > 1 ? Math.min(0.16, 0.05 + n * 0.008) : 0, bombP = Math.max(0.01, 0.03 - n * 0.002);
    for (var r = 0; r < rows; r++) {
      var row = [];
      for (var c = 0; c < ncols(r); c++) {
        var ch;
        var bx = baseX(r, c);
        if (amp && (bx - amp < LEFT + R - 0.5 || bx + amp > RIGHT - R + 0.5)) { row.push('.'); continue; }
        if (boss && r <= 2 && ((r === 0 && (c === 5 || c === 6)) || (r === 1 && c >= 4 && c <= 6) || (r === 2 && (c === 5 || c === 6)))) { row.push('K'); continue; }
        var left = row.length ? row[row.length - 1] : null, up = prev ? prev[(r & 1) ? c : Math.max(0, c - 1)] : null;
        var sameOf = rnd() < 0.5 ? left : up;
        if (r > 0 && rnd() < stoneP) ch = 's';
        else if (r > 0 && rnd() < bombP) ch = 'x';
        else if (sameOf && /[a-f]/i.test(sameOf) && rnd() < 0.55) ch = sameOf.toLowerCase();
        else ch = letters[Math.floor(rnd() * nc)];
        row.push(ch);
      }
      out.push(row);
      prev = row;
    }
    if (goal === 'free') {
      var want = 3 + Math.min(3, Math.floor(n / 3)), tries = 0;
      while (crit < want && tries++ < 200) {
        var rr = Math.floor(rows / 2) + Math.floor(rnd() * Math.ceil(rows / 2)), cc = Math.floor(rnd() * ncols(rr));
        if (/[a-f]/.test(out[rr][cc])) { out[rr][cc] = out[rr][cc].toUpperCase(); crit++; }
      }
    }
    var strs = out.map(function (row, r) { return (r & 1 ? ' ' : '') + row.join(' '); });
    return { name: boss ? 'Crown of the Deep ' + (n / 5) : 'Deep ' + n, goal: goal, nc: nc, roof: Math.max(3, 9 - Math.floor(n / 2)), par: 20 + n,
      rows: strs, amp: amp, w: 0.7 + rnd() * 0.3, boss: boss ? { hp: 10 + Math.floor(n / 2), every: 4 } : null, deep: n, tip: n === 1 ? 'deep' : null };
  }
  function stageDef(i, run) {
    if (i < FINAL) return STAGES[i];
    var n = i - FINAL + 1;
    if (!run.deep[n]) run.deep[n] = deepDef(n, TA.rng(run.deepSeed + n * 7717));
    return run.deep[n];
  }

  /* ---------- sound ---------- */
  function sFire() { TA.tone({ f: 520, f2: 980, d: 0.09, type: 'triangle', v: 0.14 }); TA.tone({ noise: true, f: 900, f2: 3000, d: 0.1, v: 0.06, hp: true }); }
  function sBounce() { TA.tone({ f: 1300, f2: 900, d: 0.04, type: 'square', v: 0.06 }); }
  function sLand() { TA.tone({ f: 260, f2: 180, d: 0.06, type: 'triangle', v: 0.14 }); }
  function sPops(n, base) { for (var i = 0; i < Math.min(n, 12); i++) TA.tone({ f: TA.note(Math.min(13, i + base), 392), d: 0.08, type: 'triangle', v: 0.13, at: i * 0.035 }); }
  function sDrops(n) { for (var i = 0; i < Math.min(n, 10); i++) TA.tone({ f: TA.note(Math.max(0, 12 - i), 523), d: 0.1, type: 'sine', v: 0.11, at: 0.12 + i * 0.05 }); }
  function sFree() { TA.tone({ f: 880, f2: 1500, d: 0.12, type: 'sine', v: 0.14 }); TA.tone({ f: 1320, f2: 1760, d: 0.1, type: 'sine', v: 0.1, at: 0.08 }); }
  function sRoof() { TA.tone({ f: 90, f2: 50, d: 0.45, type: 'sawtooth', v: 0.2 }); TA.tone({ noise: true, f: 500, f2: 80, d: 0.4, v: 0.2 }); }
  function sSwap() { TA.tone({ f: 600, f2: 400, d: 0.05, type: 'triangle', v: 0.12 }); TA.tone({ f: 400, f2: 700, d: 0.06, type: 'triangle', v: 0.1, at: 0.05 }); }
  function sWarn() { TA.tone({ f: 330, d: 0.07, type: 'square', v: 0.08 }); TA.tone({ f: 330, d: 0.07, type: 'square', v: 0.08, at: 0.12 }); }

  /* ---------- run ---------- */
  function newRun(g) {
    var perm = [0, 1, 2, 3, 4, 5];
    for (var i = perm.length - 1; i > 0; i--) { var j = Math.floor(g.rng() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    S = {
      cmap: perm, stage: 0, lives: 3, streak: 0, bestStreak: 0, freedAll: 0, dropsBest: 0, deep: {}, deepSeed: Math.floor(g.rng() * 1e9),
      phase: 'aim', aim: Math.PI / 2, aiming: false, hover: false, ptrDown: false, swapPress: false,
      shot: null, falls: [], pops: [], tips: {}, tip: null, banner: null, card: null, settle: 0,
      y0d: Y0 - 340, pip: { sq: 0, mood: 0, blink: 2 }, guide: null, keyAim: 0, shotsTotal: 0, cleared: 0,
      bossFx: 0, ended: false, swapAnim: 0, rbHeld: 0, warned: false, lastRoof: 0
    };
    loadStage(g, 0, true);
    S.y0d = Y0; S.banner.life = 3.4;
    g.stat('lvl', '1/' + FINAL);
    g.stat('lives', S.lives);
  }
  function loadStage(g, i, first) {
    var def = stageDef(i, S);
    S.stage = i; S.def = def;
    S.b = makeBoard(def, S.cmap);
    S.queue = [firstColor(S.b, g.rng), nextColor(S.b, g.rng)];
    if (def.rb) S.queue[1] = RB;
    S.phase = 'aim'; S.shot = null; S.settle = 0; S.card = null;
    S.y0d = Y0 - 340; S.stageT = 0; S.stageScore = 0; S.warned = false;
    S.banner = { t: 0, life: 2.8 };
    S.particles = [];
    if (def.tip) showTip(def.tip);
    g.stat('lvl', i < FINAL ? (i + 1) + '/' + FINAL : 'D' + (i - FINAL + 1));
    if (!first) g.sfx('whoosh');
  }
  function showTip(key) {
    if (S.tips[key]) return;
    S.tips[key] = 1;
    S.tip = { key: key, t: 0, life: 5.2 };
  }

  function aimAt(x, y) {
    var dx = x - LX, dy = LY - y;
    if (dy < 8) dy = 8;
    S.aim = C(Math.atan2(dy, dx), AMIN, AMAX);
  }
  function canFire() { return S.phase === 'aim' && !S.shot; }
  function fire(g) {
    if (!canFire()) return false;
    var pts = { xy: [], bounces: [] };
    var tr = trace(S.b, S.aim, S.b.t, pts);
    if (tr.r < 0) { g.sfx('miss'); return false; }
    S.shot = { kind: S.queue[0], tr: tr, pts: pts, i: 0, t: 0, bi: 0, ang: S.aim };
    S.queue[0] = S.queue[1];
    S.queue[1] = nextColor(S.b, g.rng); /* checked again after the shot lands */
    S.pip.sq = 1;
    if (S.tip && S.tip.key === 'basics') S.tip.life = Math.min(S.tip.life, S.tip.t + 1.2);
    if (S.banner) S.banner.life = Math.min(S.banner.life, S.banner.t + 0.4);
    sFire(); g.buzz(8);
    S.shotsTotal++;
    return true;
  }
  function swap(g) {
    if (S.phase !== 'aim' || S.queue[1] == null) return;
    var t = S.queue[0]; S.queue[0] = S.queue[1]; S.queue[1] = t;
    S.swapAnim = 1; sSwap();
  }

  function land(g) {
    var sh = S.shot, tr = sh.tr, b = S.b;
    b.t = tr.t;
    var res = resolve(b, tr.r, tr.c, sh.kind, g.rng);
    res.bn = tr.bn;
    S.shot = null;
    var lx = baseX(tr.r, tr.c) + offX(b, b.t), ly = cellY(b, tr.r);
    sLand();
    if (res.pop.length) S.streak++; else S.streak = 0;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    var pts = shotPoints(res, S.streak);
    if (pts.total) { g.addScore(pts.total); S.stageScore += pts.total; }
    /* pops */
    var colorOf = function (cell) { return cell.k === 'c' ? COLS[cell.c] : cell.k === 'x' ? '#FFD166' : '#9aa3b8'; };
    res.pop.forEach(function (p, i) {
      var x = baseX(p.r, p.c) + offX(b, b.t), y = cellY(b, p.r);
      S.pops.push({ x: x, y: y, cell: p.cell, t: -i * 0.03 });
      if (S.pops.length < 90) g.fx.burst(x, y, colorOf(p.cell), 7, 170, 2.8, 0.45);
      if (p.cell.cr) freeFish(g, x, y);
    });
    if (res.pop.length) {
      sPops(res.pop.length, Math.min(6, S.streak - 1));
      var cx = 0, cy = 0; res.pop.forEach(function (p) { cx += baseX(p.r, p.c); cy += cellY(b, p.r); });
      cx = cx / res.pop.length + offX(b, b.t); cy /= res.pop.length;
      var label = '+' + Math.round(pts.pop * pts.mult * pts.bank);
      g.fx.text(C(cx, 50, 350), cy, label, COLS[res.col] || '#fff', 18);
      if (pts.bank > 1) { g.fx.text(200, 506, pts.bank === 3 ? 'DOUBLE BANK x3' : 'BANK SHOT x1.5', '#35D9F2', pts.bank === 3 ? 20 : 16); if (pts.bank === 3) g.sfx('power'); }
    } else {
      g.fx.burst(lx, ly, COLS[res.col] || '#fff', 5, 80, 2, 0.3);
    }
    if (res.blast.length) {
      res.blast.forEach(function (p) {
        var x = baseX(p[0], p[1]) + offX(b, b.t), y = cellY(b, p[0]);
        g.fx.ring(x, y, '#FFD166', 80, 0.45); g.fx.burst(x, y, '#FFD166', 26, 320, 3.5, 0.6); g.fx.burst(x, y, '#F472B6', 14, 240, 3, 0.5);
      });
      g.fx.shake(9, 0.3); g.fx.flash('#FFD166', 0.18); g.sfx('boom'); g.buzz(40);
    }
    /* falls */
    if (res.drop.length) {
      res.drop.forEach(function (p) {
        var x = baseX(p.r, p.c) + offX(b, b.t), y = cellY(b, p.r);
        S.falls.push({ x: x, y: y, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 120, cell: p.cell, rot: 0, vr: (Math.random() - 0.5) * 8 });
        if (p.cell.cr) freeFish(g, x, y);
      });
      var dpts = Math.round(pts.drop * pts.mult * pts.bank);
      var my = 0, mx = 0; res.drop.forEach(function (p) { mx += baseX(p.r, p.c); my += cellY(b, p.r); });
      mx = mx / res.drop.length; my = my / res.drop.length;
      g.fx.text(C(mx, 135, 265), my + 24, (res.drop.length >= 8 ? 'BIG DROP! ' : 'DROP ') + '+' + dpts, '#FFD166', res.drop.length >= 8 ? 24 : 19);
      sDrops(res.drop.length);
      if (res.drop.length >= 6) { g.fx.shake(4 + Math.min(8, res.drop.length / 3), 0.25); S.pip.mood = 1.6; }
      S.dropsBest = Math.max(S.dropsBest, res.drop.length);
      showTip('drop');
      if (res.drop.length >= 8 && S.stage >= 6 && S.queue[1] !== RB) {
        S.rbHeld = 1; g.fx.text(LX, LY - 60, 'RAINBOW ORB EARNED', '#fff', 17); g.sfx('power');
      }
    }
    if (res.freed) { sFree(); g.fx.text(C(lx, 100, 300), ly - 30, res.freed > 1 ? res.freed + ' FISH FREE +' + res.freed * 150 : 'FISH FREE +150', '#A3E635', 18); }
    if (res.boss) {
      b.boss.flash = 1; S.bossFx = 1;
      var bc = bossCenter(b);
      g.fx.burst(bc.x, bc.y + 10, '#8B5CF6', 22, 260, 3.4, 0.6); g.fx.burst(bc.x, bc.y, '#FFD166', 10, 200, 3, 0.5);
      g.fx.text(bc.x, bc.y + 60, 'CROWN -' + res.boss, '#F472B6', 20); g.fx.shake(6, 0.2); g.sfx('hit'); g.fx.hitstop(0.05);
    }
    if (res.grew.length) {
      res.grew.forEach(function (p) { g.fx.ring(baseX(p[0], p[1]) + offX(b, b.t), cellY(b, p[0]), '#8B5CF6', 22, 0.4); });
      TA.tone({ f: 140, f2: 260, d: 0.25, type: 'sine', v: 0.16 });
    }
    if (res.roof) { sRoof(); g.fx.shake(7, 0.35); showTip('roof'); S.lastRoof = 1; }
    if (S.streak === 3) showTip('streak');
    if (S.streak >= 3 && res.pop.length) g.sfx('combo', S.streak);
    if (S.shotsTotal === 4) showTip('swap');
    if (res.pop.length >= 6 || res.drop.length >= 6) g.fx.hitstop(0.04);
    if (b.misses === b.roof - 1 && b.misses > 0) sWarn();
    /* refill the queue from the colours that are left */
    var pc = presentColors(b);
    if (S.queue[0] !== RB && pc.length && pc.indexOf(S.queue[0]) < 0) S.queue[0] = nextColor(b, g.rng);
    if (S.rbHeld) S.queue[1] = RB;
    else if (S.queue[1] !== RB && pc.length && pc.indexOf(S.queue[1]) < 0) S.queue[1] = nextColor(b, g.rng);
    S.rbHeld = 0;
    S.phase = 'settle';
    S.settle = Math.min(0.5, 0.16 + res.pop.length * 0.012 + (res.drop.length ? 0.15 : 0) + (res.roof ? 0.25 : 0));
    S.lastRes = res;
  }
  function freeFish(g, x, y) {
    S.particles.push({ fish: 1, x: x, y: y, vx: (Math.random() - 0.5) * 60, vy: -120, t: 0 });
    g.fx.burst(x, y, '#A3E635', 10, 150, 2.5, 0.5);
  }
  function afterSettle(g) {
    var b = S.b;
    if (goalDone(b)) { stageClear(g); return; }
    if (overLine(b)) { stageFail(g); return; }
    S.phase = 'aim';
  }
  function stageClear(g) {
    var b = S.b, def = S.def;
    var bonus = 200 + 25 * Math.max(0, def.par - b.shots), left = 0;
    /* whatever is still hanging falls for a little extra */
    for (var r = 0; r < NR; r++) for (var c = 0; c < ncols(r); c++) {
      var x = b.g[r][c];
      if (x) {
        left++;
        S.falls.push({ x: baseX(r, c) + offX(b, b.t), y: cellY(b, r), vx: (Math.random() - 0.5) * 120, vy: -100 - Math.random() * 150, cell: x, rot: 0, vr: (Math.random() - 0.5) * 8 });
        b.g[r][c] = null;
      }
    }
    var leftPts = left * 10, bossPts = def.goal === 'boss' ? 2000 : 0;
    g.addScore(bonus + leftPts + bossPts);
    S.cleared++;
    S.freedAll += b.freed;
    if (def.goal === 'boss') {
      var bc = bossCenter(b);
      for (var i = 0; i < 4; i++) g.fx.burst(bc.x + (Math.random() - 0.5) * 60, bc.y + (Math.random() - 0.5) * 40, i % 2 ? '#FFD166' : '#8B5CF6', 30, 380, 4, 0.9);
      g.fx.shake(14, 0.6); g.fx.flash('#fff', 0.5); g.sfx('boom');
      S.lives = Math.min(5, S.lives + 1); g.stat('lives', S.lives);
    }
    g.sfx('win'); g.buzz(30);
    S.phase = 'card';
    var ending = S.stage === FINAL - 1 && !S.ended;
    S.card = { kind: ending ? 'ending' : 'clear', t: 0, rows: [['Stage bonus', 200], ['Shots under par', 25 * Math.max(0, def.par - b.shots)], ['Left hanging', leftPts]].concat(bossPts ? [['Crown broken', bossPts]] : []), shots: b.shots, par: def.par };
    if (ending) S.ended = true;
  }
  function stageFail(g) {
    S.lives--; g.stat('lives', S.lives);
    S.streak = 0;
    g.sfx('hurt'); g.fx.shake(10, 0.4); g.fx.flash('#F472B6', 0.25); g.buzz(60);
    S.pip.mood = -2;
    if (S.lives <= 0) { finish(g, false); return; }
    S.phase = 'card';
    S.card = { kind: 'fail', t: 0 };
  }
  function finish(g, won) {
    S.phase = 'over';
    var stageTxt = S.stage < FINAL ? 'Stage ' + (S.stage + 1) : 'Deep ' + (S.stage - FINAL + 1);
    g.over({
      title: won ? 'Reef freed!' : 'The reef closed in',
      message: won ? 'You broke the Gloom Crown. Try for a bigger score, or keep diving next time.' : (S.stage >= FINAL - 1 ? 'You reached ' + stageTxt + '.' : undefined),
      stats: [['Stage', S.stage < FINAL ? (S.stage + 1) + '/' + FINAL : 'Deep ' + (S.stage - FINAL + 1)], ['Fish freed', S.freedAll + (S.b ? S.b.freed : 0)], ['Best drop', S.dropsBest], ['Best streak', S.bestStreak]],
      delay: won ? 300 : 900
    });
  }
  function cardContinue(g, choice) {
    var k = S.card.kind;
    if (S.card.t < 0.45) return;
    if (k === 'fail') { loadStage(g, S.stage); g.sfx('select'); return; }
    if (k === 'ending') {
      if (choice === 'finish') { S.freedAll -= 0; S.b.freed = 0; finish(g, true); return; }
      loadStage(g, S.stage + 1); g.sfx('select'); return;
    }
    S.b.freed = 0;
    loadStage(g, S.stage + 1); g.sfx('select');
  }
  var BTN = { finish: { x: 70, y: 400, w: 120, h: 50 }, dive: { x: 210, y: 400, w: 120, h: 50 } };
  function btnAt(x, y) {
    for (var k in BTN) { var o = BTN[k]; if (x >= o.x - 6 && x <= o.x + o.w + 6 && y >= o.y - 8 && y <= o.y + o.h + 8) return k; }
    return null;
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    var b = S.b;
    S.stageT += dt;
    if (S.phase !== 'card') b.t += dt;
    S.y0d += (b.y0 - S.y0d) * Math.min(1, dt * (S.y0d < b.y0 - 60 ? 4 : 9));
    if (Math.abs(S.y0d - b.y0) < 0.2) S.y0d = b.y0;
    if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.life) S.banner = null; }
    if (S.tip) { S.tip.t += dt; if (S.tip.t > S.tip.life) S.tip = null; }
    if (S.card) S.card.t += dt;
    S.pip.sq = Math.max(0, S.pip.sq - dt * 5);
    if (S.pip.mood > 0) S.pip.mood = Math.max(0, S.pip.mood - dt); else if (S.pip.mood < 0) S.pip.mood = Math.min(0, S.pip.mood + dt);
    S.pip.blink -= dt; if (S.pip.blink < -0.12) S.pip.blink = 2 + Math.random() * 3;
    S.swapAnim = Math.max(0, S.swapAnim - dt * 5);
    if (b.boss) b.boss.flash = Math.max(0, b.boss.flash - dt * 3);
    /* keyboard aim */
    var ka = 0;
    if (g.keys.ArrowLeft || g.keys.KeyA) ka += 1;
    if (g.keys.ArrowRight || g.keys.KeyD) ka -= 1;
    if (ka) { S.keyAim = Math.min(1, S.keyAim + dt * 2.5); S.aim = C(S.aim + ka * dt * (0.7 + 1.3 * S.keyAim), AMIN, AMAX); S.hover = true; } else S.keyAim = 0;
    /* the shot */
    if (S.shot) {
      var sh = S.shot;
      sh.t += dt;
      var n = sh.tr.n, idx = Math.min(n, Math.floor(sh.t / STEP));
      while (sh.bi < sh.pts.bounces.length && sh.pts.bounces[sh.bi] / 2 <= idx) { sh.bi++; sBounce(); var bx = sh.pts.xy[sh.pts.bounces[sh.bi - 1]]; g.fx.spray(bx, sh.pts.xy[sh.pts.bounces[sh.bi - 1] + 1], '#35D9F2', 6, bx < 200 ? 0 : Math.PI, 1.4, 160, 0); }
      sh.i = idx;
      if (idx >= n) land(g);
    }
    if (S.phase === 'settle') { S.settle -= dt; if (S.settle <= 0) afterSettle(g); }
    /* falling orbs */
    for (var i = S.falls.length - 1; i >= 0; i--) {
      var f = S.falls[i];
      f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
      if (f.x < LEFT + R) { f.x = LEFT + R; f.vx = Math.abs(f.vx) * 0.6; }
      if (f.x > RIGHT - R) { f.x = RIGHT - R; f.vx = -Math.abs(f.vx) * 0.6; }
      if (f.y > H + 30) { S.falls.splice(i, 1); if (Math.random() < 0.4) g.fx.burst(f.x, H - 4, f.cell.k === 'c' ? COLS[f.cell.c] : '#9aa3b8', 3, 120, 2, 0.3); }
    }
    for (i = S.pops.length - 1; i >= 0; i--) { S.pops[i].t += dt; if (S.pops[i].t > 0.2) S.pops.splice(i, 1); }
    for (i = S.particles.length - 1; i >= 0; i--) {
      var p = S.particles[i]; p.t += dt; p.vy -= 40 * dt; p.x += p.vx * dt + Math.sin(p.t * 9) * 0.6; p.y += p.vy * dt;
      if (p.y < -30 || p.t > 4) S.particles.splice(i, 1);
    }
    /* roof warning */
    var left = b.roof - b.misses;
    if (left === 1 && !S.warned && b.shots > 0) { S.warned = true; showTip('roof'); }
    if (left > 1) S.warned = false;
    S.lastRoof = Math.max(0, S.lastRoof - dt);
    if (S.phase === 'aim' && S.queue[0] == null) S.queue[0] = nextColor(b, g.rng);
  }
  function idle(g, dt) {
    clock += dt;
    if (!S) return;
    S.y0d += (S.b.y0 - S.y0d) * Math.min(1, dt * 4);
    for (var i = S.falls.length - 1; i >= 0; i--) { var f = S.falls[i]; f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; if (f.y > H + 30) S.falls.splice(i, 1); }
    S.pip.blink -= dt; if (S.pip.blink < -0.12) S.pip.blink = 2 + Math.random() * 3;
  }

  /* ---------- drawing ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var sprites = {};
  function orbSprite(ci) {
    if (sprites[ci]) return sprites[ci];
    var s = 56, c = document.createElement('canvas'); c.width = c.height = s;
    var x = c.getContext('2d'), m = s / 2;
    var gl = x.createRadialGradient(m, m, 10, m, m, m);
    gl.addColorStop(0, hexA(COLS[ci], 0.45)); gl.addColorStop(1, hexA(COLS[ci], 0));
    x.fillStyle = gl; x.fillRect(0, 0, s, s);
    var gr = x.createRadialGradient(m - 5, m - 6, 1, m, m, R);
    gr.addColorStop(0, LIGHT[ci]); gr.addColorStop(0.45, COLS[ci]); gr.addColorStop(1, DARK[ci]);
    x.fillStyle = gr; x.beginPath(); x.arc(m, m, R - 0.5, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1.2; x.beginPath(); x.arc(m, m, R - 1, 0, TAU); x.stroke();
    /* a small mark per colour, so colours read apart even when they look alike */
    x.fillStyle = 'rgba(10,12,30,0.32)'; x.strokeStyle = 'rgba(10,12,30,0.36)'; x.lineWidth = 2.2;
    x.beginPath();
    if (ci === 0) { x.arc(m, m + 1, 3.6, 0, TAU); x.fill(); }
    else if (ci === 1) { x.arc(m, m + 1, 4.5, 0, TAU); x.stroke(); }
    else if (ci === 2) { x.moveTo(m, m - 4.5); x.lineTo(m + 4.5, m + 1); x.lineTo(m, m + 5.5); x.lineTo(m - 4.5, m + 1); x.closePath(); x.fill(); }
    else if (ci === 3) { x.moveTo(m, m - 4); x.lineTo(m + 5, m + 4.5); x.lineTo(m - 5, m + 4.5); x.closePath(); x.fill(); }
    else if (ci === 4) { x.moveTo(m - 5, m + 1); x.lineTo(m + 5, m + 1); x.moveTo(m, m - 4); x.lineTo(m, m + 6); x.stroke(); }
    else { x.rect(m - 3.6, m - 2.6, 7.2, 7.2); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,0.75)'; x.beginPath(); x.ellipse(m - 5.5, m - 7, 5, 3, -0.6, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(m - 7, m - 8, 1.4, 0, TAU); x.fill();
    sprites[ci] = c; return c;
  }
  function stoneSprite() {
    if (sprites.s) return sprites.s;
    var s = 56, c = document.createElement('canvas'); c.width = c.height = s;
    var x = c.getContext('2d'), m = s / 2;
    var gr = x.createRadialGradient(m - 4, m - 5, 2, m, m, R);
    gr.addColorStop(0, '#a7afc4'); gr.addColorStop(0.6, '#5c6479'); gr.addColorStop(1, '#2b3042');
    x.fillStyle = gr; x.beginPath();
    for (var i = 0; i < 7; i++) { var a = i / 7 * TAU + 0.3, rr = R - (i % 2 ? 1.5 : 0); x.lineTo(m + Math.cos(a) * rr, m + Math.sin(a) * rr); }
    x.closePath(); x.fill();
    x.strokeStyle = 'rgba(15,18,30,0.7)'; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(m - 6, m - 3); x.lineTo(m - 1, m + 1); x.lineTo(m - 2, m + 7); x.moveTo(m - 1, m + 1); x.lineTo(m + 6, m - 1); x.stroke();
    x.fillStyle = '#A3E635'; x.globalAlpha = 0.7;
    [[m + 6, m + 6, 2.2], [m + 9, m + 3, 1.5], [m - 8, m + 8, 1.6]].forEach(function (d) { x.beginPath(); x.arc(d[0], d[1], d[2], 0, TAU); x.fill(); });
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(255,255,255,0.25)'; x.beginPath(); x.ellipse(m - 5, m - 7, 4, 2.4, -0.5, 0, TAU); x.fill();
    sprites.s = c; return c;
  }
  function drawBomb(ctx, x, y, s) {
    var pulse = 0.5 + 0.5 * Math.sin(clock * 7 + x * 0.1);
    TA.glow(ctx, x, y, 26 * s, '#FFD166', 0.25 + 0.25 * pulse);
    var gr = ctx.createRadialGradient(x - 4, y - 5, 1, x, y, R * s);
    gr.addColorStop(0, '#59607a'); gr.addColorStop(0.5, '#23273a'); gr.addColorStop(1, '#0d0f1a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, (R - 0.5) * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = hexA('#FFD166', 0.55 + 0.4 * pulse); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 9 * s, 0, TAU); ctx.stroke();
    ctx.fillStyle = hexA('#F472B6', 0.6 + 0.4 * pulse); ctx.beginPath(); ctx.arc(x, y, 4 * s, 0, TAU); ctx.fill();
    /* fuse with a spark */
    ctx.strokeStyle = '#c9a36b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6 * s, y - 12 * s); ctx.quadraticCurveTo(x + 11 * s, y - 18 * s, x + 14 * s, y - 15 * s); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 14 * s, y - 15 * s, 1.5 + pulse * 1.6, 0, TAU); ctx.fill();
    TA.glow(ctx, x + 14 * s, y - 15 * s, 8, '#FFD166', 0.7);
  }
  function drawRainbow(ctx, x, y, s) {
    TA.glow(ctx, x, y, 28 * s, '#ffffff', 0.25);
    for (var i = 0; i < 6; i++) {
      var a0 = clock * 2 + i / 6 * TAU;
      ctx.fillStyle = COLS[i]; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, (R - 0.5) * s, a0, a0 + TAU / 6 + 0.02); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x, y, 5 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, (R - 1) * s, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(x - 5 * s, y - 7 * s, 4.5 * s, 2.6 * s, -0.6, 0, TAU); ctx.fill();
  }
  function drawFish(ctx, x, y, s, ph) {
    var wig = Math.sin(clock * 6 + ph) * 0.25;
    ctx.save(); ctx.translate(x, y + Math.sin(clock * 2.2 + ph) * 1.2); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(8,10,25,0.55)'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-1, 0, 7, 5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(10, -4 + wig * 8); ctx.lineTo(10, 4 + wig * 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b1020'; ctx.beginPath(); ctx.arc(-4, -1, 1.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#F472B6'; ctx.beginPath(); ctx.arc(-1, 2.5, 1.1, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawCell(ctx, cell, x, y, s, ph) {
    s = s || 1;
    if (cell === RB || (cell && cell.k === 'rb')) { drawRainbow(ctx, x, y, s); return; }
    if (typeof cell === 'number') cell = { k: 'c', c: cell };
    if (cell.k === 'c') {
      var sp = orbSprite(cell.c), sz = 56 * s;
      ctx.drawImage(sp, x - sz / 2, y - sz / 2, sz, sz);
      if (cell.cr) drawFish(ctx, x, y, s * 0.95, ph || 0);
    } else if (cell.k === 's') { var st = stoneSprite(), z = 56 * s; ctx.drawImage(st, x - z / 2, y - z / 2, z, z); }
    else if (cell.k === 'x') drawBomb(ctx, x, y, s);
  }

  /* background: deep water with light shafts, drifting motes and coral */
  var motes = [];
  for (var mi = 0; mi < 46; mi++) motes.push({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.8, s: 6 + Math.random() * 16, p: Math.random() * TAU });
  var bubbles = [];
  for (mi = 0; mi < 12; mi++) bubbles.push({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() * 3, s: 20 + Math.random() * 30 });
  var bgCache = null;
  function bgLayer() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#111a33'); gr.addColorStop(0.45, '#0b1024'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var rg = x.createRadialGradient(W / 2, H * 0.35, 20, W / 2, H * 0.35, 360);
    rg.addColorStop(0, 'rgba(77,141,255,0.14)'); rg.addColorStop(1, 'rgba(77,141,255,0)');
    x.fillStyle = rg; x.fillRect(0, 0, W, H);
    /* far coral silhouettes */
    x.fillStyle = 'rgba(60,40,120,0.35)';
    function frond(bx, by, h, lean) {
      x.beginPath(); x.moveTo(bx - 6, by);
      x.quadraticCurveTo(bx + lean, by - h * 0.5, bx + lean * 1.6, by - h);
      x.quadraticCurveTo(bx + lean + 6, by - h * 0.5, bx + 6, by); x.fill();
    }
    [[20, 120, 10], [44, 80, -14], [64, 150, 16], [340, 140, -12], [366, 100, 14], [388, 70, -8]].forEach(function (f) { frond(f[0], H, f[1], f[2]); });
    x.fillStyle = 'rgba(20,24,48,0.9)';
    x.beginPath(); x.moveTo(0, H); x.lineTo(0, H - 30); x.quadraticCurveTo(60, H - 48, 120, H - 22); x.quadraticCurveTo(200, H - 6, 280, H - 22); x.quadraticCurveTo(340, H - 48, W, H - 30); x.lineTo(W, H); x.fill();
    bgCache = c; return c;
  }
  function drawBg(ctx) {
    ctx.drawImage(bgLayer(), 0, 0);
    /* light shafts */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 4; i++) {
      var sx = 60 + i * 95 + Math.sin(clock * 0.25 + i * 1.7) * 30;
      var a = 0.035 + 0.025 * Math.sin(clock * 0.6 + i);
      var gr = ctx.createLinearGradient(0, 40, 0, 520);
      gr.addColorStop(0, 'rgba(53,217,242,' + a + ')'); gr.addColorStop(1, 'rgba(53,217,242,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(sx - 18, 40); ctx.lineTo(sx + 18, 40); ctx.lineTo(sx + 70, 520); ctx.lineTo(sx - 10, 520); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(200,230,255,0.5)';
    for (i = 0; i < motes.length; i++) {
      var m = motes[i];
      var my = (m.y - clock * m.s) % H; if (my < 0) my += H;
      var mx = m.x + Math.sin(clock * 0.5 + m.p) * 8;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(clock + m.p);
      ctx.beginPath(); ctx.arc(mx, my, m.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(180,230,255,0.35)'; ctx.lineWidth = 1;
    for (i = 0; i < bubbles.length; i++) {
      var bb = bubbles[i], by = (bb.y - clock * bb.s) % H; if (by < 0) by += H;
      ctx.beginPath(); ctx.arc(bb.x + Math.sin(clock + i) * 4, by, bb.r, 0, TAU); ctx.stroke();
    }
    /* side walls */
    ctx.strokeStyle = 'rgba(53,217,242,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(LEFT - 1, 60); ctx.lineTo(LEFT - 1, H - 40); ctx.moveTo(RIGHT + 1, 60); ctx.lineTo(RIGHT + 1, H - 40); ctx.stroke();
  }
  function drawRoof(ctx, y0) {
    /* rock band from the top down to the roof line, with glowing anemones on its edge */
    var gr = ctx.createLinearGradient(0, 0, 0, y0 + 6);
    gr.addColorStop(0, '#1a1438'); gr.addColorStop(1, '#2a2050');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, y0);
    for (var x = W; x >= 0; x -= 20) ctx.lineTo(x, y0 + 4 + Math.sin(x * 0.21) * 3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); for (x = 0; x <= W; x += 20) { var yy = y0 + 4 + Math.sin(x * 0.21) * 3; if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); } ctx.stroke();
    /* if the roof has come down, show its drop as layered rock */
    if (y0 > Y0 + 4) {
      ctx.strokeStyle = 'rgba(139,92,246,0.18)'; ctx.lineWidth = 1;
      for (var yl = Y0; yl < y0 - 4; yl += ROWH) { ctx.beginPath(); ctx.moveTo(0, yl); ctx.lineTo(W, yl); ctx.stroke(); }
    }
    for (x = 24; x < W; x += 52) {
      var sway = Math.sin(clock * 1.6 + x) * 2.5, ay = y0 + 5 + Math.sin(x * 0.21) * 3;
      for (var k = -2; k <= 2; k++) {
        ctx.strokeStyle = k % 2 ? 'rgba(244,114,182,0.75)' : 'rgba(255,209,102,0.7)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x + k * 2, ay); ctx.quadraticCurveTo(x + k * 3 + sway, ay + 5, x + k * 4 + sway * 1.5, ay + 8); ctx.stroke();
      }
    }
  }
  function bossCenter(b) {
    var x = 0, y = 0;
    b.boss.cells.forEach(function (p) { x += baseX(p[0], p[1]); y += p[0]; });
    var n = b.boss.cells.length;
    return { x: x / n + offX(b, b.t), y: (S && S.b === b ? S.y0d : b.y0) + R + (y / n) * ROWH };
  }
  function drawBoss(ctx, b) {
    var bc = bossCenter(b), x = bc.x, y = bc.y, hp = b.boss.hp / b.boss.max, f = b.boss.flash;
    var breathe = 1 + Math.sin(clock * 2) * 0.03;
    /* tentacles */
    ctx.save();
    for (var i = 0; i < 6; i++) {
      var tx = x - 40 + i * 16, ph = clock * 1.8 + i;
      ctx.strokeStyle = hexA('#8B5CF6', 0.55); ctx.lineWidth = 5 - Math.abs(i - 2.5);
      ctx.beginPath(); ctx.moveTo(tx, y + 24);
      ctx.bezierCurveTo(tx + Math.sin(ph) * 14, y + 60, tx - Math.sin(ph + 1) * 14, y + 90, tx + Math.sin(ph + 2) * 10, y + 120);
      ctx.stroke();
    }
    ctx.restore();
    TA.glow(ctx, x, y, 90, '#8B5CF6', 0.35 + f * 0.4);
    ctx.save(); ctx.translate(x, y); ctx.scale(breathe, breathe);
    var gr = ctx.createRadialGradient(-12, -14, 4, 0, 0, 50);
    gr.addColorStop(0, f > 0 ? '#ffffff' : '#6d4bd8'); gr.addColorStop(0.5, '#3a2280'); gr.addColorStop(1, '#170c3a');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(0, 0, 50, 40, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(244,114,182,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    /* crown spikes */
    ctx.fillStyle = '#FFD166';
    for (i = 0; i < 5; i++) {
      var ax = -32 + i * 16, h = (i === 2 ? 22 : 15) * (0.6 + 0.4 * hp);
      ctx.beginPath(); ctx.moveTo(ax - 7, -30); ctx.lineTo(ax, -30 - h); ctx.lineTo(ax + 7, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = i % 2 ? '#F472B6' : '#35D9F2'; ctx.beginPath(); ctx.arc(ax, -30 - h, 2.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#FFD166';
    }
    ctx.fillRect(-38, -34, 76, 6);
    /* the eye follows your aim */
    var ex = Math.cos(S.aim) * 7, ey = 4 + Math.min(6, Math.sin(S.aim) * -1 + 6);
    ctx.fillStyle = '#f5f0ff'; ctx.beginPath(); ctx.ellipse(0, 2, 20, f > 0.3 ? 4 : 15, 0, 0, TAU); ctx.fill();
    if (f <= 0.3) {
      ctx.fillStyle = '#F472B6'; ctx.beginPath(); ctx.arc(ex, ey, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#160a2c'; ctx.beginPath(); ctx.ellipse(ex, ey, 2.6, 6, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function drawPip(ctx) {
    var x = LX, y = 620, sq = S.pip.sq, mood = S.pip.mood;
    var sy = 1 - sq * 0.12, sx = 1 + sq * 0.1;
    ctx.save(); ctx.translate(x, y);
    /* tentacles */
    for (var i = 0; i < 6; i++) {
      var tx = -15 + i * 6, ph = clock * 4 + i * 0.9;
      ctx.strokeStyle = '#7a4be8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, 6); ctx.quadraticCurveTo(tx + Math.sin(ph) * 6 + (tx * 0.4), 16, tx * 1.5 + Math.sin(ph + 1) * 4, 24); ctx.stroke();
    }
    /* arms up to the orb */
    ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-28, -22, -15, LY - y + 6); ctx.moveTo(14, -6); ctx.quadraticCurveTo(28, -22, 15, LY - y + 6); ctx.stroke();
    ctx.scale(sx, sy);
    TA.glow(ctx, 0, -4, 34, '#8B5CF6', 0.3);
    var gr = ctx.createRadialGradient(-6, -10, 2, 0, -4, 22);
    gr.addColorStop(0, '#c9b6ff'); gr.addColorStop(0.55, '#8B5CF6'); gr.addColorStop(1, '#4b2aa8');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, -4, 19, 15, 0, 0, TAU); ctx.fill();
    /* eyes look where you aim */
    var lx = Math.cos(S.aim) * 2.5, ly = -Math.sin(S.aim) * 2;
    var blink = S.pip.blink < 0;
    [-7, 7].forEach(function (ex) {
      ctx.fillStyle = '#fff';
      if (blink || mood > 0.2) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); if (mood > 0.2) ctx.arc(ex, -4, 4, Math.PI * 1.1, Math.PI * 1.9); else { ctx.moveTo(ex - 4, -5); ctx.lineTo(ex + 4, -5); } ctx.stroke(); }
      else { ctx.beginPath(); ctx.ellipse(ex, -5, 4.6, 5.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#140b30'; ctx.beginPath(); ctx.arc(ex + lx, -5 + ly, 2.4, 0, TAU); ctx.fill(); }
    });
    ctx.strokeStyle = '#2a1460'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (mood < -0.2) ctx.arc(0, 7, 4, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(0, 2, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(244,114,182,0.5)'; ctx.beginPath(); ctx.arc(-12, 1, 2.6, 0, TAU); ctx.arc(12, 1, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawGuide(ctx) {
    var b = S.b, pts = { xy: [], bounces: [] };
    var tr = trace(b, S.aim, b.t, pts);
    var xy = pts.xy, n = xy.length / 2, stopAt = n;
    if (pts.bounces.length >= 2) stopAt = pts.bounces[1] / 2;
    var shownLand = stopAt >= n;
    var col = S.queue[0] === RB ? '#ffffff' : COLS[S.queue[0]];
    ctx.save();
    var spacing = 18, phase = (clock * 60) % spacing, dist = 0, lastX = LX, lastY = LY, k = 0;
    for (var i = 0; i < stopAt; i++) {
      var x = xy[i * 2], y = xy[i * 2 + 1];
      dist += Math.hypot(x - lastX, y - lastY); lastX = x; lastY = y;
      if (dist >= spacing - phase + k * spacing) {
        k++;
        var afterBounce = pts.bounces.length && i * 2 >= pts.bounces[0];
        ctx.globalAlpha = afterBounce ? 0.5 : 0.85;
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, afterBounce ? 2.4 : 3, 0, TAU); ctx.fill();
      }
    }
    if (pts.bounces.length) {
      var bi = pts.bounces[0];
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(xy[bi], xy[bi + 1], 7, 0, TAU); ctx.stroke();
    }
    if (shownLand && tr.r >= 0) {
      var gx = baseX(tr.r, tr.c) + offX(b, b.t), gy = S.y0d + R + tr.r * ROWH;
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(clock * 8);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(gx, gy, R - 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function draw(g, ctx) {
    drawBg(ctx);
    if (!S) return;
    var b = S.b, ox = offX(b, b.t), y0 = S.y0d;
    /* danger line */
    var low = lowestRow(b), near = low >= 0 ? (DANGER - (cellY(b, low) + R)) / ROWH : 9;
    var dA = near < 2.2 ? 0.45 + 0.4 * Math.sin(clock * 9) : 0.16;
    ctx.save(); ctx.strokeStyle = hexA('#F472B6', Math.max(0.1, dA)); ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -clock * 20;
    ctx.beginPath(); ctx.moveTo(LEFT, DANGER); ctx.lineTo(RIGHT, DANGER); ctx.stroke(); ctx.restore();
    drawRoof(ctx, y0);
    if (b.boss && b.boss.hp > 0) drawBoss(ctx, b);
    for (var r = 0; r < NR; r++) {
      var row = b.g[r], cy = y0 + R + r * ROWH;
      for (var c = 0; c < row.length; c++) { var cell = row[c]; if (!cell || cell.k === 'K') continue; drawCell(ctx, cell, baseX(r, c) + ox, cy, 1, r * 3 + c); }
    }
    for (var i = 0; i < S.pops.length; i++) {
      var p = S.pops[i]; if (p.t < 0) { drawCell(ctx, p.cell, p.x, p.y, 1); continue; }
      var k = p.t / 0.2; ctx.globalAlpha = 1 - k; drawCell(ctx, p.cell, p.x, p.y, 1 + k * 0.6); ctx.globalAlpha = 1;
    }
    for (i = 0; i < S.falls.length; i++) { var f = S.falls[i]; drawCell(ctx, f.cell, f.x, f.y, 0.95, i); }
    for (i = 0; i < S.particles.length; i++) { var q = S.particles[i]; ctx.globalAlpha = C(1 - q.t / 4, 0, 1); drawFish(ctx, q.x, q.y, 1.1, i); ctx.globalAlpha = 1; }
    if ((S.phase === 'aim' || S.phase === 'settle') && (S.aiming || S.hover) && !S.shot && S.queue[0] != null) drawGuide(ctx);
    if (S.shot) {
      var sh = S.shot, j = Math.min(sh.tr.n - 1, sh.i) * 2;
      var sx = sh.pts.xy[j], sy = sh.pts.xy[j + 1];
      for (var tt = 1; tt <= 4; tt++) { var jj = Math.max(0, j - tt * 6); ctx.globalAlpha = 0.18 * (5 - tt) / 4; drawCell(ctx, sh.kind, sh.pts.xy[jj], sh.pts.xy[jj + 1], 0.9 - tt * 0.1); }
      ctx.globalAlpha = 1; drawCell(ctx, sh.kind, sx, sy, 1);
    }
    drawPip(ctx);
    /* the orb in Pip's arms and the next one */
    if (S.queue[0] != null && !(S.shot && S.queue[0] == null)) {
      var lift = S.swapAnim * 10;
      drawCell(ctx, S.queue[0], LX, LY - lift + Math.sin(clock * 3) * 1.2, 1);
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(53,217,242,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(NEXT_X, NEXT_Y, 21, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(17,21,34,0.7)'; ctx.fill();
    /* swap arrows */
    ctx.strokeStyle = 'rgba(53,217,242,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(NEXT_X, NEXT_Y, 27, -2.7, -1.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(NEXT_X - 16, NEXT_Y - 26); ctx.lineTo(NEXT_X - 9, NEXT_Y - 26); ctx.lineTo(NEXT_X - 12, NEXT_Y - 20); ctx.stroke();
    ctx.restore();
    if (S.queue[1] != null) drawCell(ctx, S.queue[1], NEXT_X, NEXT_Y, 0.72);
    TA.text(ctx, 'NEXT', NEXT_X, NEXT_Y + 27, 9, 'rgba(200,230,255,0.7)', 'center', '800');
  }

  function wrapText(ctx, s, maxW) {
    var words = s.split(' '), lines = [], line = '';
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    return lines;
  }
  function panel(ctx, x, y, w, h, edge) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = edge || 'rgba(139,92,246,0.7)'; ctx.lineWidth = 2; TA.rrect(ctx, x, y, w, h, 14); ctx.stroke();
    ctx.restore();
  }
  function goalText(b) {
    if (b.goal === 'clear') return 'Clear the reef';
    if (b.goal === 'free') return 'Free ' + b.crit + ' fish';
    return 'Break the Crown';
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var b = S.b, def = S.def;
    /* top bar */
    ctx.save();
    var hg = ctx.createLinearGradient(0, 0, 0, 52); hg.addColorStop(0, 'rgba(8,10,18,0.92)'); hg.addColorStop(1, 'rgba(8,10,18,0.55)');
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, 50);
    var sl = S.stage < FINAL ? 'STAGE ' + (S.stage + 1) + '/' + FINAL : (def.boss ? 'DEEP BOSS' : 'DEEP ' + (S.stage - FINAL + 1));
    TA.text(ctx, sl, 14, 15, 11, '#35D9F2', 'left', '800');
    TA.text(ctx, def.name, 14, 34, 16, '#ffffff', 'left', '800');
    /* goal on the right */
    var gx = W - 14;
    if (b.goal === 'clear') {
      var left = leftToClear(b);
      TA.text(ctx, 'CLEAR THE REEF', gx, 15, 11, '#FFD166', 'right', '800');
      TA.text(ctx, left + ' left', gx, 34, 16, '#fff', 'right', '800');
    } else if (b.goal === 'free') {
      TA.text(ctx, 'FREE THE FISH', gx, 15, 11, '#A3E635', 'right', '800');
      for (var i = 0; i < b.crit; i++) {
        var fx = gx - 10 - (b.crit - 1 - i) * 22;
        ctx.globalAlpha = i < b.freed ? 1 : 0.3; drawFish(ctx, fx, 34, 0.75, i); ctx.globalAlpha = 1;
      }
    } else if (b.boss) {
      TA.text(ctx, 'BREAK THE CROWN', gx, 15, 11, '#F472B6', 'right', '800');
      var bw = 130, bx = gx - bw, hp = b.boss.hp / b.boss.max;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; TA.rrect(ctx, bx, 28, bw, 10, 5); ctx.fill();
      ctx.fillStyle = '#F472B6'; TA.rrect(ctx, bx, 28, Math.max(6, bw * hp), 10, 5); ctx.fill();
      if (b.boss.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + b.boss.flash * 0.6 + ')'; TA.rrect(ctx, bx, 28, bw, 10, 5); ctx.fill(); }
    }
    /* lives as hearts in the middle */
    for (i = 0; i < Math.max(3, S.lives); i++) {
      var hx = 200 - (Math.max(3, S.lives) - 1) * 8 + i * 16, hy = 16;
      ctx.fillStyle = i < S.lives ? '#F472B6' : 'rgba(244,114,182,0.2)';
      ctx.beginPath(); ctx.moveTo(hx, hy + 5); ctx.bezierCurveTo(hx - 8, hy - 1, hx - 4, hy - 7, hx, hy - 3); ctx.bezierCurveTo(hx + 4, hy - 7, hx + 8, hy - 1, hx, hy + 5); ctx.fill();
    }
    ctx.restore();
    /* roof countdown, sitting on the roof edge */
    var leftShots = b.roof - b.misses, ry = S.y0d + 4;
    ctx.save();
    var warn = leftShots <= 1;
    var pw = 22 + b.roof * 9;
    ctx.fillStyle = warn ? hexA('#F472B6', 0.25 + 0.2 * Math.sin(clock * 10)) : 'rgba(8,10,18,0.6)';
    TA.rrect(ctx, 200 - pw / 2, 50, pw, 12, 6); ctx.fill();
    for (i = 0; i < b.roof; i++) {
      ctx.fillStyle = i < leftShots ? (warn ? '#F472B6' : '#8B5CF6') : 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.arc(200 - pw / 2 + 16 + i * 9, 56, 2.8, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = warn ? '#F472B6' : '#b7a3ff';
    ctx.beginPath(); ctx.moveTo(200 - pw / 2 + 4, 52.5); ctx.lineTo(200 - pw / 2 + 10, 52.5); ctx.lineTo(200 - pw / 2 + 7, 59); ctx.closePath(); ctx.fill();
    ctx.restore();
    /* streak */
    if (S.streak >= 2) {
      var m = Math.min(3, 1 + 0.25 * (S.streak - 1));
      TA.text(ctx, 'STREAK', 50, 604, 10, 'rgba(255,209,102,0.8)', 'center', '800');
      TA.text(ctx, 'x' + (Math.round(m * 100) / 100), 50, 621, 18, '#FFD166', 'center', '900');
    }
    /* stage banner */
    if (S.banner && S.phase !== 'card') {
      var bn = S.banner, a = g.begun === false ? 1 : C(Math.min(bn.t / 0.25, (bn.life - bn.t) / 0.35), 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      var by = 360 - (1 - a) * 12;
      panel(ctx, 60, by - 46, 280, 92, 'rgba(53,217,242,0.7)');
      TA.text(ctx, S.stage < FINAL ? 'STAGE ' + (S.stage + 1) : 'THE DEEP', 200, by - 26, 12, '#35D9F2', 'center', '800');
      TA.text(ctx, def.name, 200, by - 3, 24, '#ffffff', 'center', '900');
      TA.text(ctx, goalText(b), 200, by + 24, 15, b.goal === 'free' ? '#A3E635' : b.goal === 'boss' ? '#F472B6' : '#FFD166', 'center', '800');
      ctx.restore();
    }
    /* new-thing callout */
    if (S.tip && S.phase !== 'card') {
      var tp = TIPS[S.tip.key], ta = g.begun === false ? 1 : C(Math.min(S.tip.t / 0.25, (S.tip.life - S.tip.t) / 0.4), 0, 1);
      ctx.save(); ctx.globalAlpha = ta;
      ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      var hasIcon = /stone|bomb|rainbow|critter/.test(S.tip.key);
      var lines = wrapText(ctx, tp.s, hasIcon ? 262 : 300), ph = 34 + lines.length * 17, py = 470 - ph / 2;
      panel(ctx, 34, py, 332, ph, 'rgba(255,209,102,0.8)');
      if (S.tip.key === 'stone') drawCell(ctx, { k: 's' }, 58, py + ph / 2, 0.8);
      else if (S.tip.key === 'bomb') drawCell(ctx, { k: 'x' }, 58, py + ph / 2, 0.8);
      else if (S.tip.key === 'rainbow') drawCell(ctx, RB, 58, py + ph / 2, 0.8);
      else if (S.tip.key === 'critter') drawCell(ctx, { k: 'c', c: S.cmap[0], cr: 1 }, 58, py + ph / 2, 0.8);
      var tx = /stone|bomb|rainbow|critter/.test(S.tip.key) ? 214 : 200;
      TA.text(ctx, tp.t, tx, py + 16, 13, '#FFD166', 'center', '900');
      lines.forEach(function (ln, li) { TA.text(ctx, ln, tx, py + 35 + li * 17, 13, '#e8ecff', 'center', '700'); });
      ctx.restore();
    }
    if (S.phase === 'card' && S.card) drawCard(ctx);
  }
  function drawCard(ctx) {
    var cd = S.card, a = C(cd.t / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,6,12,0.55)'; ctx.fillRect(0, 0, W, H);
    if (cd.kind === 'fail') {
      panel(ctx, 50, 230, 300, 170, 'rgba(244,114,182,0.85)');
      TA.text(ctx, 'THE REEF REACHED PIP', 200, 266, 18, '#F472B6', 'center', '900');
      TA.text(ctx, S.lives + (S.lives === 1 ? ' life left' : ' lives left'), 200, 304, 16, '#fff', 'center', '800');
      TA.text(ctx, S.b.allCount ? 'Down here every shot brings the roof closer.' : 'Misses bring the roof down. Pop more, miss less.', 200, 336, 12, '#c7cde6', 'center', '700');
      if (cd.t > 0.45) TA.text(ctx, 'Tap to try ' + S.def.name + ' again', 200, 374, 14, '#35D9F2', 'center', '800');
    } else {
      var ending = cd.kind === 'ending';
      var top = ending ? 150 : 200, hgt = ending ? 330 : 240;
      panel(ctx, 40, top, 320, hgt, ending ? 'rgba(255,209,102,0.9)' : 'rgba(163,230,53,0.85)');
      if (ending) {
        TA.text(ctx, 'THE REEF IS FREE!', 200, top + 34, 24, '#FFD166', 'center', '900');
        TA.text(ctx, 'You broke the Gloom Crown.', 200, top + 62, 14, '#fff', 'center', '700');
      } else {
        TA.text(ctx, 'STAGE CLEAR', 200, top + 32, 22, '#A3E635', 'center', '900');
        TA.text(ctx, S.def.name + ' in ' + cd.shots + ' shots (par ' + cd.par + ')', 200, top + 58, 13, '#e8ecff', 'center', '700');
      }
      var ry = top + (ending ? 96 : 90);
      cd.rows.forEach(function (rw, i) {
        TA.text(ctx, rw[0], 70, ry + i * 24, 14, '#c7cde6', 'left', '700');
        TA.text(ctx, '+' + rw[1], 330, ry + i * 24, 14, '#FFD166', 'right', '800');
      });
      if (ending) {
        TA.text(ctx, 'Finish now, or keep diving into', 200, top + 210, 13, '#e8ecff', 'center', '700');
        TA.text(ctx, 'the Deep for a bigger score?', 200, top + 228, 13, '#e8ecff', 'center', '700');
        var fb = BTN.finish, db = BTN.dive;
        fb.y = db.y = top + 252;
        ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, fb.x, fb.y, fb.w, fb.h, 12); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; TA.rrect(ctx, fb.x, fb.y, fb.w, fb.h, 12); ctx.stroke();
        TA.text(ctx, 'Finish', fb.x + fb.w / 2, fb.y + fb.h / 2, 17, '#fff', 'center', '800');
        var dg = ctx.createLinearGradient(db.x, 0, db.x + db.w, 0); dg.addColorStop(0, '#35D9F2'); dg.addColorStop(1, '#8B5CF6');
        ctx.fillStyle = dg; TA.rrect(ctx, db.x, db.y, db.w, db.h, 12); ctx.fill();
        TA.text(ctx, 'Keep diving', db.x + db.w / 2, db.y + db.h / 2, 17, '#fff', 'center', '900');
      } else if (cd.t > 0.45) {
        TA.text(ctx, S.stage + 1 === FINAL - 1 ? 'Tap for the final stage' : 'Tap for the next stage', 200, top + hgt - 26, 14, '#35D9F2', 'center', '800');
      }
    }
    ctx.restore();
  }

  /* ---------- input ---------- */
  function onDown(g, p, e) {
    S.ptrDown = true;
    if (S.phase === 'card') {
      if (S.card.kind === 'ending') { var bt = btnAt(p.x, p.y); if (bt) cardContinue(g, bt); }
      else cardContinue(g);
      S.ptrDown = false;
      return;
    }
    if (Math.hypot(p.x - NEXT_X, p.y - NEXT_Y) < NEXT_HIT && S.phase === 'aim') { swap(g); S.swapPress = true; return; }
    S.swapPress = false;
    S.aiming = true;
    aimAt(p.x, p.y);
  }
  function onMove(g, p, dx, dy, e) {
    if (S.aiming) aimAt(p.x, p.y);
    else if (e && e.pointerType === 'mouse' && S.phase !== 'card') {
      if (p.y < LY - 10 && Math.hypot(p.x - NEXT_X, p.y - NEXT_Y) > NEXT_HIT) { aimAt(p.x, p.y); S.hover = true; }
    }
  }
  function onUp(g, p) {
    S.ptrDown = false;
    if (S.swapPress) { S.swapPress = false; return; }
    if (!S.aiming) return;
    S.aiming = false;
    if (p.y > LY + 4) { g.sfx('click'); return; } /* let go below Pip to cancel */
    aimAt(p.x, p.y);
    if (!fire(g)) S.queuedFire = S.phase === 'settle';
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__orbshot = function () { return S; };
    window.__orbshotCore = { STAGES: STAGES, FINAL: FINAL, trace: trace, resolve: resolve, cloneBoard: cloneBoard, makeBoard: makeBoard, bestShot: bestShot, evalShot: evalShot,
      simStage: simStage, deepDef: deepDef, stageDef: function (i) { return stageDef(i, S); }, goalDone: goalDone, overLine: overLine, leftToClear: leftToClear, lowestRow: lowestRow,
      baseX: baseX, cellY: cellY, offX: offX, nextColor: nextColor, firstColor: firstColor, presentColors: presentColors,
      LX: LX, LY: LY, AMIN: AMIN, AMAX: AMAX, NEXT_X: NEXT_X, NEXT_Y: NEXT_Y, RB: RB, W: W, H: H,
      jump: function (g, i) { S.cleared = i; loadStage(g, i); } };
  }

  TA.run({
    slug: 'orb-shot', width: W, height: H, maxScale: 1.25,
    waitAt: 0.82,
    coachAt: 0.36,
    waitForInput: true,
    coach: 'Drag to aim, let go to fire. Tap the orb beside Pip to swap.',
    modes: [
      { id: 'endless', label: 'Endless', hint: '10 stages to the Gloom Crown, then Deep stages for score. Three lives.' },
      { id: 'daily', label: "Today's run", hint: 'Same colours, orb order and Deep reefs for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { newRun(g); },
    update: function (g, dt) {
      update(g, dt);
      if (S.queuedFire && S.phase === 'aim' && !S.aiming) { S.queuedFire = false; fire(g); }
    },
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: onDown,
    move: onMove,
    up: onUp,
    onPause: function () { S.aiming = false; },
    key: function (g, k) {
      if (S.phase === 'card') {
        if (S.card.kind === 'ending') { if (k === 'KeyF') cardContinue(g, 'finish'); else if (k === 'Space' || k === 'Enter') cardContinue(g, 'dive'); }
        else if (k === 'Space' || k === 'Enter') cardContinue(g);
        return;
      }
      if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'Enter') { S.hover = true; if (!fire(g) && S.phase === 'settle') S.queuedFire = true; }
      else if (k === 'KeyX' || k === 'KeyC' || k === 'ArrowDown' || k === 'KeyS' || k === 'ShiftLeft' || k === 'ShiftRight') swap(g);
      else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'KeyA' || k === 'KeyD') S.hover = true;
    }
  });
})();
