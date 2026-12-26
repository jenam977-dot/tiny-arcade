/* Spin Match: a mental rotation game. A target shape made of glowing blocks
   is shown; tap the one option that is the same shape, only turned. The
   decoys are its mirror image, the shape with one block moved, or both.
   A shrinking timer bar and a streak multiplier push the pace; shapes grow
   from 4 to 7 blocks, the options tilt off the grid and later spin. Every
   round is checked when it is made: exactly one option is a rotation of the
   target and no two options are the same shape. Endless ends after three
   misses; Today's run is the same 20 rounds for everyone. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, L = TA.lerp, W = 400, H = 640, PI = Math.PI, PI2 = PI * 2, HALF = PI / 2;
  var VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166', RED = '#ff4d6d';
  var PANEL = { x: 20, y: 92, w: 360, h: 196 };
  var DAILY_ROUNDS = 20, LIVES = 3, GRACE = 0.35, OK_T = 0.95, MISS_T = 1.7;
  /* Endless: misses in the first WARMUP rounds cost no heart; every HEAL_STREAK matches in a row win a lost heart back */
  var WARMUP = 6, HEAL_STREAK = 5;
  /* the game's own sounds */
  var SND = {
    match: function (streak) {
      var b = TA.note(Math.min(10, 1 + streak), 330);
      TA.tone({ f: b, d: 0.12, type: 'triangle', v: 0.14 });
      TA.tone({ f: b * 1.26, d: 0.12, type: 'triangle', v: 0.12, at: 0.06 });
      TA.tone({ f: b * 1.5, d: 0.22, type: 'sine', v: 0.12, at: 0.12 });
    },
    wrong: function () {
      TA.tone({ f: 300, f2: 140, d: 0.22, type: 'sawtooth', v: 0.1 });
      TA.tone({ f: 212, f2: 100, d: 0.26, type: 'square', v: 0.06, at: 0.04 });
    },
    slow: function () { TA.tone({ f: 520, f2: 180, d: 0.4, type: 'triangle', v: 0.14 }); },
    free: function () { TA.tone({ f: 440, f2: 520, d: 0.14, type: 'sine', v: 0.1 }); TA.tone({ f: 392, d: 0.16, type: 'sine', v: 0.08, at: 0.1 }); },
    heal: function () { [0, 2, 4, 7].forEach(function (k, i) { TA.tone({ f: TA.note(k, 523), d: 0.14, type: 'triangle', v: 0.12, at: i * 0.06 }); }); },
    deal: function (n) {
      TA.tone({ noise: true, f: 900, f2: 3600, d: 0.16, v: 0.06, hp: true });
      for (var i = 0; i < n; i++) TA.tone({ f: 660 + i * 90, d: 0.04, type: 'square', v: 0.04, at: 0.05 + i * 0.045 });
    },
    note: function () { TA.tone({ f: 784, d: 0.1, type: 'sine', v: 0.12 }); TA.tone({ f: 1175, d: 0.2, type: 'sine', v: 0.1, at: 0.09 }); },
    tick: function (hot) { TA.tone({ f: hot ? 1400 : 1000, d: 0.03, type: 'square', v: 0.06 }); TA.tone({ noise: true, f: 4000, d: 0.02, v: 0.04, hp: true }); },
    sel: function () { TA.tone({ f: 880, d: 0.025, type: 'triangle', v: 0.06 }); }
  };
  var KIND_LABEL = { mirror: 'MIRROR IMAGE', off: 'ONE BLOCK OFF', mirrorOff: 'MIRROR + ONE OFF' };

  /* ---------- polyomino maths (cells are [x, y] integer pairs) ---------- */
  function norm(cells) {
    var mx = 1e9, my = 1e9, i;
    for (i = 0; i < cells.length; i++) { if (cells[i][0] < mx) mx = cells[i][0]; if (cells[i][1] < my) my = cells[i][1]; }
    return cells.map(function (c) { return [c[0] - mx, c[1] - my]; });
  }
  function key(cells) {
    return norm(cells).map(function (c) { return c[0] + ',' + c[1]; }).sort().join(';');
  }
  function rot90(cells) { return cells.map(function (c) { return [-c[1], c[0]]; }); }   // turns a quarter clockwise on screen (y down)
  function rotK(cells, k) { for (var i = 0; i < ((k % 4) + 4) % 4; i++) cells = rot90(cells); return cells; }
  function mirror(cells) { return norm(cells.map(function (c) { return [-c[0], c[1]]; })); }
  /* the same key for every turn of a shape (mirror images get a different one) */
  function canon(cells) {
    var best = null, cur = cells;
    for (var k = 0; k < 4; k++) { var s = key(cur); if (best === null || s < best) best = s; cur = rot90(cur); }
    return best;
  }
  /* quarter turns (1..3) that leave the shape looking the same */
  function symKs(cells) {
    var base = key(cells), out = [];
    for (var k = 1; k < 4; k++) if (key(rotK(cells, k)) === base) out.push(k);
    return out;
  }
  function has(cells, x, y) { for (var i = 0; i < cells.length; i++) if (cells[i][0] === x && cells[i][1] === y) return true; return false; }
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function connected(cells) {
    if (!cells.length) return false;
    var seen = [0], stack = [0];
    while (stack.length) {
      var c = cells[stack.pop()];
      for (var d = 0; d < 4; d++) {
        var nx = c[0] + DIRS[d][0], ny = c[1] + DIRS[d][1];
        for (var j = 0; j < cells.length; j++) if (seen.indexOf(j) < 0 && cells[j][0] === nx && cells[j][1] === ny) { seen.push(j); stack.push(j); }
      }
    }
    return seen.length === cells.length;
  }
  function dims(cells) {
    var n = norm(cells), w = 0, h = 0;
    n.forEach(function (c) { if (c[0] + 1 > w) w = c[0] + 1; if (c[1] + 1 > h) h = c[1] + 1; });
    return { w: w, h: h };
  }
  /* a random connected shape of n blocks, compact enough to read on a phone */
  function grow(rng, n) {
    for (var t = 0; t < 400; t++) {
      var cells = [[0, 0]];
      while (cells.length < n) {
        var b = cells[Math.floor(rng() * cells.length)], d = DIRS[Math.floor(rng() * 4)];
        if (!has(cells, b[0] + d[0], b[1] + d[1])) cells.push([b[0] + d[0], b[1] + d[1]]);
      }
      cells = norm(cells);
      var dm = dims(cells), big = Math.max(dm.w, dm.h), small = Math.min(dm.w, dm.h);
      if (small < 2 || big > (n <= 5 ? 3 : 4)) continue;
      if (symKs(cells).indexOf(1) >= 0) continue;           // looks the same after a quarter turn: useless
      return cells;
    }
    return norm([[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [1, 0], [2, 0]].slice(0, n));
  }
  /* every shape made by moving exactly one block (still connected, same size), one per rotation class */
  function oneOffs(cells) {
    var out = [], seen = {};
    for (var i = 0; i < cells.length; i++) {
      var rest = cells.filter(function (c, j) { return j !== i; });
      if (!connected(rest)) continue;
      for (var r = 0; r < rest.length; r++) for (var d = 0; d < 4; d++) {
        var nx = rest[r][0] + DIRS[d][0], ny = rest[r][1] + DIRS[d][1];
        if (has(rest, nx, ny) || (nx === cells[i][0] && ny === cells[i][1])) continue;
        var s = norm(rest.concat([[nx, ny]])), k = canon(s);
        if (seen[k]) continue;
        seen[k] = 1; out.push({ cells: s, canon: k });
      }
    }
    return out;
  }

  /* ---------- difficulty by step d (Endless: the round; Today's run: compressed into 20 rounds) ---------- */
  function blocksFor(d) { return d < 4 ? 4 : d < 10 ? 5 : d < 18 ? 6 : 7; }
  function optsFor(d) { return d < 2 ? 3 : 4; }
  function tiltFor(rng, d) {
    if (d < 6) return 0;
    if (d < 14) return rng.pick([0, 0, PI / 4, -PI / 4]);
    return rng.range(-0.85, 0.85);              // under 50 degrees, so a turn never looks like no turn
  }
  function spinFor(rng, d) {
    if (d < 26) return 0;
    var s = d < 34 ? rng.range(0.25, 0.5) : rng.range(0.4, 0.8);
    return rng() < 0.5 ? -s : s;
  }
  function timeFor(d, n, nOpts, spin) {
    return (6 + 1.0 * (n - 4) + (nOpts - 3) * 0.6) * Math.max(0.5, 1 - d * 0.013) + (spin ? 0.8 : 0);
  }
  function dOf(mode, r) { return mode === 'daily' ? Math.round(r * 1.55) : r; }

  function shuffle(rng, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* One round. Everything random comes from rng, so Today's run is the same for everyone. */
  function makeRound(rng, d, prevCanon) {
    var n = blocksFor(d), nOpts = optsFor(d), shape, c, cm, chiral, t;
    for (t = 0; t < 60; t++) {
      shape = grow(rng, n); c = canon(shape); cm = canon(mirror(shape)); chiral = cm !== c;
      if (c === prevCanon) continue;
      if (d >= 3 && !chiral && t < 40) continue;   // mirror decoys need a shape whose mirror is really different
      break;
    }
    var used = {}; used[c] = 1;
    var offs = oneOffs(shape).filter(function (o) { return o.canon !== c && o.canon !== cm; });
    var offSet = {}; offs.forEach(function (o) { offSet[o.canon] = 1; });
    var mOffs = chiral ? oneOffs(mirror(shape)).filter(function (o) { return !offSet[o.canon] && o.canon !== c && o.canon !== cm; }) : [];
    shuffle(rng, offs); shuffle(rng, mOffs);
    var kinds = [];
    if (chiral && d >= 3) kinds.push('mirror');
    if (chiral && d >= 12 && rng() < 0.6) kinds.push('mirrorOff');
    while (kinds.length < nOpts - 1) kinds.push('off');
    var decoys = [];
    kinds.forEach(function (kind) {
      var pick = null;
      if (kind === 'mirror') pick = { cells: mirror(shape), canon: cm };
      else {
        var list = kind === 'off' ? offs : mOffs;
        for (var i = 0; i < list.length; i++) if (!used[list[i].canon]) { pick = list[i]; break; }
        if (!pick && kind === 'mirrorOff') { kind = 'off'; for (i = 0; i < offs.length; i++) if (!used[offs[i].canon]) { pick = offs[i]; break; } }
      }
      if (!pick || used[pick.canon]) return;
      used[pick.canon] = 1;
      decoys.push({ cells: pick.cells, kind: kind, canon: pick.canon });
    });
    var tgtA = d >= 20 ? rng.range(-0.7, 0.7) : 0;
    var turns = [1, 2, 3].filter(function (k) { return symKs(shape).indexOf(k) < 0; });
    var k = rng.pick(turns);
    var opts = [{ cells: shape, kind: 'match', canon: c, turn: k, ang: tgtA + k * HALF + tiltFor(rng, d), spin: spinFor(rng, d) }];
    decoys.forEach(function (dc) {
      opts.push({ cells: dc.cells, kind: dc.kind, canon: dc.canon, turn: 0, ang: tgtA + rng.int(0, 3) * HALF + tiltFor(rng, d), spin: spinFor(rng, d) });
    });
    shuffle(rng, opts);
    var correct = -1;
    opts.forEach(function (o, i) { if (o.kind === 'match') correct = i; o.ang0 = o.ang; });
    var spin = opts.some(function (o) { return o.spin; });
    return {
      d: d, n: n, shape: shape, canon: c, chiral: chiral, tgtA: tgtA, opts: opts, correct: correct,
      tilt: d >= 6, spin: spin, time: timeFor(d, n, opts.length, spin)
    };
  }

  /* ---------- layout ---------- */
  function tileRect(i, nOpts) {
    var w = 174, h = 142, y0 = 334, y1 = 486;
    if (nOpts === 3) return i < 2 ? { x: i ? 206 : 20, y: y0, w: w, h: h } : { x: 113, y: y1, w: w, h: h };
    return { x: i % 2 ? 206 : 20, y: i < 2 ? y0 : y1, w: w, h: h };
  }
  function tileAt(x, y) {
    if (!S || !S.rd) return -1;
    for (var i = 0; i < S.rd.opts.length; i++) {
      var r = tileRect(i, S.rd.opts.length);
      if (x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 4) return i;
    }
    return -1;
  }
  /* radius of the circle a shape needs (about its centre) at any angle, in cells */
  function centroid(cells) {
    var x = 0, y = 0;
    cells.forEach(function (c) { x += c[0] + 0.5; y += c[1] + 0.5; });
    return { x: x / cells.length, y: y / cells.length };
  }
  function radius(cells) {
    var m = centroid(cells), r = 0;
    cells.forEach(function (c) { r = Math.max(r, Math.hypot(c[0] + 0.5 - m.x, c[1] + 0.5 - m.y) + 0.72); });
    return r;
  }
  function sizes(rd) {
    var cs = 1e9;
    rd.opts.forEach(function (o) { cs = Math.min(cs, 142 * 0.44 / radius(o.cells)); });
    rd.cs = Math.min(cs, 30);
    rd.tcs = Math.min(PANEL.h * 0.43 / radius(rd.shape), 40);
  }

  var S;

  function newRun(g) {
    S = {
      r: 0, rd: null, phase: 'play', time: 0, rt: 0, pt: 0, anim: S ? S.anim : 0,
      misses: 0, streak: 0, bestStreak: 0, solved: 0, quick: 0, biggest: 4, result: '', picked: -1,
      sel: 0, kbd: false, banner: '', bannerT: 0, bannerC: GOLD, tickT: 0, lastPts: 0, heartT: [0, 0, 0], healT: [0, 0, 0], freeMiss: false,
      daily: g.mode === 'daily', rounds: null, seen: {}, overSent: false,
      deco: []
    };
    for (var i = 0; i < 12; i++) S.deco.push({ x: Math.random() * W, y: Math.random() * H, s: 10 + Math.random() * 26, a: Math.random() * PI2, w: (Math.random() - 0.5) * 0.5, v: 6 + Math.random() * 10, c: [VIOLET, BLUE, CYAN][i % 3] });
    if (S.daily) {
      S.rounds = [];
      var prev = null;
      for (var r = 0; r < DAILY_ROUNDS; r++) { var rd = makeRound(g.rng, dOf('daily', r), prev); prev = rd.canon; S.rounds.push(rd); }
    }
    beginRound(g, 0, true);
  }

  function multFor(streak) { return Math.min(5, 1 + Math.floor(streak / 3)); }

  function beginRound(g, r, first) {
    var prev = S.rd ? S.rd.canon : null;
    S.r = r;
    S.rd = S.daily ? S.rounds[r] : makeRound(g.rng, dOf('endless', r), prev);
    S.rd.opts.forEach(function (o) { o.ang = o.ang0; });
    sizes(S.rd);
    S.time = S.rd.time; S.rt = 0; S.phase = 'play'; S.picked = -1; S.result = ''; S.tickT = 0;
    if (S.sel >= S.rd.opts.length) S.sel = 0;
    if (S.rd.n > S.biggest) S.biggest = S.rd.n;
    g.stat('round', S.daily ? (r + 1) + '/' + DAILY_ROUNDS : r + 1);
    g.stat('streak', S.streak);
    // first-time notes
    var note = null, rd = S.rd;
    if (!S.seen['n' + rd.n] && rd.n > 4) note = [rd.n + ' BLOCKS', CYAN];
    else if (!S.seen.mirror && rd.opts.some(function (o) { return o.kind === 'mirror'; })) note = ['WATCH FOR MIRROR IMAGES', PINK];
    else if (!S.seen.tilt && rd.opts.some(function (o) { return Math.abs(o.ang0 - rd.tgtA - Math.round((o.ang0 - rd.tgtA) / HALF) * HALF) > 0.01; })) note = ['NEW: TILTED OPTIONS', GOLD];
    else if (!S.seen.mOff && rd.opts.some(function (o) { return o.kind === 'mirrorOff'; })) note = ['NEW: MIRROR + ONE OFF', PINK];
    else if (!S.seen.tgt && rd.tgtA !== 0) note = ['NEW: TILTED TARGET', GOLD];
    else if (!S.seen.spin && rd.spin) note = ['NEW: SPINNING OPTIONS', GREEN];
    S.seen['n' + rd.n] = 1;
    if (rd.opts.some(function (o) { return o.kind === 'mirror'; })) S.seen.mirror = 1;
    if (rd.tilt) S.seen.tilt = 1;
    if (rd.opts.some(function (o) { return o.kind === 'mirrorOff'; })) S.seen.mOff = 1;
    if (rd.tgtA !== 0) S.seen.tgt = 1;
    if (rd.spin) S.seen.spin = 1;
    if (note && !first) { S.banner = note[0]; S.bannerC = note[1]; S.bannerT = 2.2; SND.note(); }
    if (!first) SND.deal(S.rd.opts.length);
    if (first) { S.banner = 'SAME SHAPE, ONLY TURNED'; S.bannerC = CYAN; S.bannerT = 2.4; }
    else if (!S.daily && r === WARMUP) { S.banner = 'WARM-UP OVER: MISSES COST HEARTS'; S.bannerC = PINK; S.bannerT = 2.4; SND.note(); }
  }

  /* ---------- actions ---------- */
  function pick(g, i) {
    if (S.phase !== 'play' || i < 0 || i >= S.rd.opts.length) return;
    var rd = S.rd, tr = tileRect(i, rd.opts.length), cx = tr.x + tr.w / 2, cy = tr.y + tr.h / 2;
    S.picked = i; S.phase = 'reveal'; S.pt = 0;
    if (i === rd.correct) {
      var frac = C(S.time / rd.time, 0, 1), quick = frac > 0.6;
      var before = multFor(S.streak);
      S.streak++; S.solved++; if (quick) S.quick++;
      if (S.streak > S.bestStreak) S.bestStreak = S.streak;
      var mult = multFor(S.streak);
      var pts = Math.round(10 * rd.n * (1 + frac)) * mult;
      g.addScore(pts); S.lastPts = pts; S.result = 'ok'; S.revealT = OK_T; S.quickHit = quick;
      g.fx.burst(cx, cy, GREEN, 18 + Math.min(16, S.streak * 2), 260, 3.2);
      g.fx.ring(cx, cy, GREEN, 90, 0.45);
      g.fx.text(cx, tr.y + 18, '+' + pts, quick ? GOLD : '#ffffff', 20 + Math.min(10, S.streak));
      if (quick) g.fx.text(cx, tr.y + tr.h - 16, 'QUICK!', GOLD, 15);
      SND.match(S.streak);
      if (!S.daily && S.misses > 0 && S.streak % HEAL_STREAK === 0) {
        S.misses--; S.heartT[S.misses] = 0; S.healT[S.misses] = 0.001;
        var hx2 = W / 2 + (S.misses - 1) * 30;
        g.fx.burst(hx2, 30, PINK, 16, 180, 2.6); g.fx.ring(hx2, 30, PINK, 26, 0.45);
        g.fx.text(W / 2, PANEL.y + PANEL.h - 26, 'HEART BACK', PINK, 20);
        SND.heal();
      }
      if (mult > before) {
        g.sfx('combo', mult); g.fx.text(W / 2, PANEL.y + PANEL.h / 2, 'x' + mult + ' MULTIPLIER', PINK, 30);
        g.fx.flash(VIOLET, 0.14); g.fx.shake(4, 0.15);
      }
      g.buzz(12);
    } else {
      miss(g, 'wrong', cx, cy);
    }
    g.stat('streak', S.streak);
  }

  function miss(g, why, cx, cy) {
    S.result = why; S.revealT = MISS_T; S.streak = 0;
    var free = !S.daily && S.r < WARMUP;
    if (!S.daily && !free) { S.misses++; S.heartT[S.misses - 1] = 0.001; S.healT[S.misses - 1] = 0; }
    S.freeMiss = free;
    if (!S.daily && S.r < WARMUP) { g.fx.shake(4, 0.2); g.fx.flash('#ff2e5b', 0.08); }
    else { g.fx.shake(9, 0.3); g.fx.flash('#ff2e5b', 0.2); g.fx.hitstop(0.06); }
    g.fx.burst(cx, cy, RED, 14, 200, 2.8);
    if (why === 'slow') g.fx.text(W / 2, PANEL.y + PANEL.h / 2, 'TOO SLOW', RED, 30);
    else g.fx.text(cx, cy - 40, KIND_LABEL[S.rd.opts[S.picked].kind] || 'MISS', '#ff8fa6', 16);
    if (free) {
      g.fx.text(W / 2, PANEL.y + PANEL.h - 26, 'WARM-UP: NO HEART LOST', CYAN, 16);
      SND.free(); g.buzz(20);
    } else if (!S.daily) {
      var hx = W / 2 + (S.misses - 2) * 30;
      g.fx.burst(hx, 30, PINK, 12, 160, 2.4);
    }
    if (why === 'slow') SND.slow(); else SND.wrong();
    if (!free) { g.sfx('hit'); g.buzz([30, 30, 50]); }
  }

  function finishReveal(g) {
    var done = S.daily ? S.r + 1 >= DAILY_ROUNDS : S.misses >= LIVES;
    if (!done) { beginRound(g, S.r + 1); return; }
    S.phase = 'end'; S.pt = 0;
    if (!S.overSent) {
      S.overSent = true;
      var stats = [['Solved', S.daily ? S.solved + '/' + DAILY_ROUNDS : S.solved], ['Best streak', S.bestStreak], ['Quick picks', S.quick], ['Biggest shape', S.biggest + ' blocks']];
      g.over(S.daily ? {
        title: "Today's run done", message: 'You matched ' + S.solved + ' of ' + DAILY_ROUNDS + ' shapes. Same rounds for everyone today.', stats: stats, delay: 350
      } : {
        title: 'Three misses', message: 'You matched ' + S.solved + ' shape' + (S.solved === 1 ? '' : 's') + ' and reached round ' + (S.r + 1) + '.', stats: stats, delay: 350
      });
    }
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    if (S.phase !== 'play' && g.coachUp && g.endCoach) g.endCoach(); /* its spot shows the result now */
    S.anim += dt; S.rt += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    for (var h = 0; h < 3; h++) { if (S.heartT[h] > 0) S.heartT[h] += dt; if (S.healT[h] > 0) { S.healT[h] += dt; if (S.healT[h] > 0.6) S.healT[h] = 0; } }
    S.deco.forEach(function (o) { o.a += o.w * dt; o.y -= o.v * dt; if (o.y < -40) { o.y = H + 40; o.x = Math.random() * W; } });
    if (S.phase === 'reveal') {
      S.pt += dt;
      if (S.pt >= S.revealT) finishReveal(g);
      return;
    }
    if (S.phase !== 'play') return;
    S.rd.opts.forEach(function (o) { if (o.spin) o.ang += o.spin * dt; });
    if (S.rt < GRACE) return;
    S.time -= dt;
    if (S.time < 2.2 && S.time > 0) {
      S.tickT -= dt;
      if (S.tickT <= 0) { SND.tick(S.time < 1); S.tickT = S.time < 1 ? 0.18 : 0.36; }
    }
    if (S.time <= 0) {
      S.time = 0; S.phase = 'reveal'; S.pt = 0; S.picked = -1;
      var tr = tileRect(S.rd.correct, S.rd.opts.length);
      miss(g, 'slow', tr.x + tr.w / 2, tr.y + tr.h / 2);
      g.stat('streak', 0);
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

  /* a shape of glowing blocks, turned by ang about its centre */
  function drawShape(ctx, cells, x, y, ang, cs, col, a, sc) {
    var m = centroid(cells), s = cs * (sc == null ? 1 : sc), b = s * 0.86, rr = Math.max(2, s * 0.18);
    if (a <= 0 || s <= 0.5) return;
    glow(ctx, x, y, radius(cells) * s * 1.25, col, 0.32 * a);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.globalAlpha = a;
    ctx.lineWidth = Math.max(1.5, s * 0.09); ctx.strokeStyle = col;
    for (var i = 0; i < cells.length; i++) {
      var px = (cells[i][0] + 0.5 - m.x) * s - b / 2, py = (cells[i][1] + 0.5 - m.y) * s - b / 2;
      ctx.fillStyle = col; ctx.globalAlpha = a * 0.26;
      TA.rrect(ctx, px, py, b, b, rr); ctx.fill();
      ctx.globalAlpha = a; ctx.stroke();
      ctx.globalAlpha = a * 0.55; ctx.fillStyle = '#ffffff';
      TA.rrect(ctx, px + b * 0.18, py + b * 0.16, b * 0.34, b * 0.12, b * 0.06); ctx.fill();
    }
    ctx.restore();
  }

  function drawBg(g, ctx) {
    ctx.fillStyle = '#080A12'; ctx.fillRect(0, 0, W, H);
    var t = S.anim;
    glow(ctx, 80 + Math.sin(t * 0.2) * 40, 200 + Math.cos(t * 0.17) * 50, 240, VIOLET, 0.22);
    glow(ctx, 330 + Math.cos(t * 0.18) * 40, 500 + Math.sin(t * 0.22) * 50, 250, BLUE, 0.2);
    ctx.save(); ctx.lineWidth = 1.2;
    S.deco.forEach(function (o) {
      ctx.globalAlpha = 0.12; ctx.strokeStyle = o.c;
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a); TA.rrect(ctx, -o.s / 2, -o.s / 2, o.s, o.s, o.s * 0.2); ctx.stroke(); ctx.restore();
    });
    ctx.restore();
  }

  function heart(ctx, x, y, s, col, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-11, -2, -6, -11, 0, -5); ctx.bezierCurveTo(6, -11, 11, -2, 0, 6); ctx.fill();
    ctx.restore();
  }

  function drawHud(g, ctx) {
    var rd = S.rd;
    TA.text(ctx, 'ROUND', 22, 22, 11, '#8a93b8', 'left', '700');
    TA.text(ctx, S.daily ? (S.r + 1) + '/' + DAILY_ROUNDS : String(S.r + 1), 22, 41, 22, '#ffffff', 'left', '900');
    TA.text(ctx, rd.n + ' blocks', S.daily ? 84 : 62, 42, 12, CYAN, 'left', '800');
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
    TA.text(ctx, 'MULTIPLIER', W - 22, 22, 11, '#8a93b8', 'right', '700');
    TA.text(ctx, 'x' + mult, W - 22, 41, 22, mult >= 3 ? GOLD : mult > 1 ? PINK : '#8a93b8', 'right', '900');
    if (mult < 5) for (var p = 0; p < 3; p++) {
      ctx.fillStyle = p < 3 - toNext ? PINK : '#252a40';
      ctx.fillRect(W - 92 + p * 9, 38, 6, 6);
    }
    // timer bar
    var bx = 20, by = 62, bw = W - 40, bh = 12, f = C(S.time / rd.time, 0, 1);
    if (S.phase === 'play' && S.rt < GRACE) f = 1;
    ctx.fillStyle = '#111522'; TA.rrect(ctx, bx, by, bw, bh, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (f > 0) {
      var low = f < 0.3 && S.phase === 'play';
      var gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (low) { gr.addColorStop(0, RED); gr.addColorStop(1, PINK); } else { gr.addColorStop(0, CYAN); gr.addColorStop(1, VIOLET); }
      ctx.save(); ctx.globalAlpha = low && Math.floor(S.anim * 8) % 2 ? 0.6 : 1;
      ctx.fillStyle = gr; TA.rrect(ctx, bx + 2, by + 2, Math.max(5, (bw - 4) * f), bh - 4, 4); ctx.fill(); ctx.restore();
      glow(ctx, bx + 2 + (bw - 4) * f, by + bh / 2, 18, low ? RED : CYAN, 0.6);
    }
  }

  function drawTarget(g, ctx) {
    var rd = S.rd, p = PANEL, cx = p.x + p.w / 2, cy = p.y + p.h / 2 + 6;
    ctx.fillStyle = 'rgba(17,21,34,0.88)'; TA.rrect(ctx, p.x, p.y, p.w, p.h, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(53,217,242,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, 'TARGET', p.x + 16, p.y + 18, 11, CYAN, 'left', '800');
    // a faint turning ring behind the target
    ctx.save(); ctx.strokeStyle = 'rgba(139,92,246,0.25)'; ctx.lineWidth = 2; ctx.setLineDash([6, 10]);
    ctx.translate(cx, cy); ctx.rotate(S.anim * 0.4);
    ctx.beginPath(); ctx.arc(0, 0, Math.min(86, radius(rd.shape) * rd.tcs + 8), 0, PI2); ctx.stroke(); ctx.restore();
    var e = TA.ease(S.phase === 'play' ? S.rt / 0.3 : 1);
    drawShape(ctx, rd.shape, cx, cy, rd.tgtA + (1 - e) * -0.6, rd.tcs, CYAN, 1, 0.6 + 0.4 * e);
  }

  function optColor(i) {
    var rd = S.rd;
    if (S.phase === 'play') return S.kbd && S.sel === i ? '#c4b5fd' : VIOLET;
    if (i === rd.correct) return GREEN;
    if (i === S.picked) return RED;
    return '#5d6488';
  }

  function drawOptions(g, ctx) {
    var rd = S.rd, nO = rd.opts.length, rev = S.phase !== 'play';
    for (var i = 0; i < nO; i++) {
      var o = rd.opts[i], tr = tileRect(i, nO), cx = tr.x + tr.w / 2, cy = tr.y + tr.h / 2;
      var e = TA.ease((S.rt - i * 0.06) / 0.25);
      if (rev) e = 1;
      var col = optColor(i), isC = i === rd.correct;
      ctx.fillStyle = '#111522'; TA.rrect(ctx, tr.x, tr.y, tr.w, tr.h, 16); ctx.fill();
      ctx.lineWidth = rev && (isC || i === S.picked) ? 3 : 1.5;
      ctx.strokeStyle = rev ? (isC ? GREEN : i === S.picked ? RED : 'rgba(139,92,246,0.18)') : (S.kbd && S.sel === i ? CYAN : 'rgba(139,92,246,0.35)');
      TA.rrect(ctx, tr.x, tr.y, tr.w, tr.h, 16); ctx.stroke();
      TA.text(ctx, String(i + 1), tr.x + 14, tr.y + 15, 11, '#5d6488', 'center', '800');
      var dim = rev && !isC && i !== S.picked ? 0.45 : 1;
      drawShape(ctx, o.cells, cx, cy - (rev ? 6 : 0), o.ang, rd.cs, col, dim * e, 0.5 + 0.5 * e);
      if (rev && !isC) {
        var lab = KIND_LABEL[o.kind];
        ctx.save(); ctx.globalAlpha = TA.ease(S.pt / 0.25);
        ctx.font = '800 10px system-ui, sans-serif';
        var lw = ctx.measureText(lab).width + 14;
        ctx.fillStyle = i === S.picked ? 'rgba(255,77,109,0.9)' : 'rgba(37,42,64,0.95)';
        TA.rrect(ctx, cx - lw / 2, tr.y + tr.h - 24, lw, 17, 8); ctx.fill();
        TA.text(ctx, lab, cx, tr.y + tr.h - 15, 10, '#ffffff', 'center', '800');
        ctx.restore();
      }
      if (rev && isC) {
        ctx.save(); ctx.globalAlpha = TA.ease(S.pt / 0.25);
        TA.text(ctx, S.result === 'ok' ? 'MATCH' : 'THIS ONE', cx, tr.y + tr.h - 15, 11, GREEN, 'center', '900');
        ctx.restore();
      }
    }
    // the turn, shown: a ghost of the target flies to the match and turns into it
    if (rev) {
      var c = rd.opts[rd.correct], ct = tileRect(rd.correct, nO);
      var k = TA.ease(S.pt / (S.revealT * 0.55));
      var delta = c.ang - rd.tgtA; delta = ((delta % PI2) + PI2) % PI2; if (delta > PI) delta -= PI2;
      var gx = L(PANEL.x + PANEL.w / 2, ct.x + ct.w / 2, k), gy = L(PANEL.y + PANEL.h / 2 + 6, ct.y + ct.h / 2 - 6, k);
      var fade = S.pt > S.revealT * 0.7 ? 1 - (S.pt - S.revealT * 0.7) / (S.revealT * 0.3) : 1;
      drawShape(ctx, rd.shape, gx, gy, rd.tgtA + delta * k, L(rd.tcs, rd.cs, k), GOLD, 0.55 * C(fade, 0, 1), 1);
      if (k < 1) {
        var deg = Math.round(Math.abs(delta) * 180 / PI);
        TA.text(ctx, 'TURNED ' + deg + '°', W / 2, 312, 14, GOLD, 'center', '900');
      }
    }
  }

  function drawPrompt(g, ctx) {
    if (S.phase !== 'play') {
      if (S.pt > S.revealT * 0.55 || !S.rd) {
        var msg = S.result === 'ok' ? (S.quickHit ? 'QUICK MATCH!' : 'MATCH!') : S.result === 'slow' ? 'OUT OF TIME' : 'NOT A TURN OF IT';
        TA.text(ctx, msg, W / 2, 312, 15, S.result === 'ok' ? GREEN : '#ff8fa6', 'center', '900');
      }
      return;
    }
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.4, 0, 1) * C((2.4 - S.bannerT) / 0.15 + 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '900 14px system-ui, sans-serif';
      var bw = ctx.measureText(S.banner).width + 30;
      ctx.fillStyle = 'rgba(17,21,34,0.95)'; TA.rrect(ctx, W / 2 - bw / 2, 299, bw, 26, 13); ctx.fill();
      ctx.strokeStyle = S.bannerC; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.banner, W / 2, 312, 14, S.bannerC, 'center', '900');
      ctx.restore();
    } else if (!g.coachUp) { /* on a first run the kit's coach tip sits on this line */
      TA.text(ctx, 'Which one is the target, only turned?', W / 2, 312, 14, '#8a93b8', 'center', '700');
    }
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    drawHud(g, ctx);
    drawTarget(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawOptions(g, ctx);
    drawPrompt(g, ctx);
  }

  /* ---------- input ---------- */
  function skip(g) { if (S.phase === 'reveal' && S.pt > 0.3) finishReveal(g); }
  function move(dir) {
    var n = S.rd.opts.length, s = S.sel;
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
    window.__spinmatch = function () { return S; };
    window.__spinmatchApi = { makeRound: makeRound, canon: canon, key: key, mirror: mirror, rot90: rot90, rotK: rotK, symKs: symKs, connected: connected, oneOffs: oneOffs, tileRect: tileRect, dOf: dOf, blocksFor: blocksFor, timeFor: timeFor, PANEL: PANEL };
  }

  TA.run({
    slug: 'spin-match', width: W, height: H, maxScale: 1.25,
    coach: 'Tap an option. Keys: 1 to 4, or arrows and Space.',
    coachDelay: 2.5,
    coachAt: 0.484,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Shapes grow, tilt and spin. The first 6 rounds are warm-up; after that three misses ends the run, and 5 in a row wins a heart back.' },
      { id: 'daily', label: "Today's run", hint: 'The same 20 rounds for everyone today. Misses only cost your streak.' }
    ],
    seedSalt: 61,
    setup: newRun,
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.anim += dt; S.rt += dt;
      if (S.phase === 'reveal' || S.phase === 'end') S.pt += dt;
      S.deco.forEach(function (o) { o.a += o.w * dt; o.y -= o.v * dt; if (o.y < -40) { o.y = H + 40; o.x = Math.random() * W; } });
    },
    down: function (g, p) {
      S.kbd = false;
      if (S.phase === 'reveal') { skip(g); return; }
      pick(g, tileAt(p.x, p.y));
    },
    key: function (g, k) {
      if (/^Arrow/.test(k)) {
        if (!S.kbd) { S.kbd = true; g.sfx('click'); return; }
        if (S.phase === 'play') { move(k); SND.sel(); }
        return;
      }
      var m = /^(?:Digit|Numpad)([1-4])$/.exec(k);
      if (m) {
        if (S.phase === 'reveal') { skip(g); return; }
        S.sel = +m[1] - 1; pick(g, S.sel); return;
      }
      if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') {
        if (S.phase === 'reveal') { skip(g); return; }
        if (!S.kbd) { S.kbd = true; g.sfx('click'); return; }
        pick(g, S.sel);
      }
    }
  });
})();
