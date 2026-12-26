/* Trace Back — path memory. A glowing spark traces a path across a dot grid,
   one dot at a time, each dot with its own note. Then the grid goes dark and
   you redraw the same path from its start: drag through the dots, tap them
   one by one, or steer a cursor with the arrow keys and press Space.
   Every round adds a step. Later rounds bring twists: the path is shown
   mirrored (or flipped) and you draw the real one, or you draw it backwards
   from its end. A wrong dot costs one of 3 lives and the round comes back
   with a fresh path of the same length. Quick, clean traces score a speed
   bonus and build a streak multiplier.
   Every path is a walk between neighbouring dots (diagonals included) that
   never visits a dot twice and never crosses itself; the debug proof checks
   thousands of generated rounds with an independent validator.
   Endless: until 3 lives are gone. Today's run: the same 10 rounds for
   everyone today.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var LIVES = 3, DAILY_N = 10, MAX_STEPS = 22;
  var BG = '#080A12', BG2 = '#111522', VIOLET = '#8B5CF6', LILAC = '#B9A2FF', BLUE = '#4D8DFF', CYAN = '#35D9F2',
    PINK = '#F472B6', LIME = '#A3E635', GOLD = '#FFD166', RED = '#FF5A7A', GREY = '#7C84A6', INK = '#E6EAFF';
  var GX = 200, GY = 318, GSPAN = 300;        // grid centre and width (first to last dot)
  var DAILY = ['n', 'n', 'n', 'm', 'n', 'r', 'f', 'm', 'r', 'mr'];
  var TWIST = {
    n: { name: '', tag: '', col: CYAN, how: 'Draw the same path' },
    m: { name: 'MIRROR', tag: 'Mirror', col: PINK, how: 'It is shown mirrored left to right. Draw the real path.' },
    f: { name: 'FLIP', tag: 'Flip', col: BLUE, how: 'It is shown upside down. Draw the real path.' },
    r: { name: 'REVERSE', tag: 'Reverse', col: GOLD, how: 'Draw it backwards, from its last dot to its first.' },
    mr: { name: 'MIRROR + REVERSE', tag: 'Mirror + Reverse', col: LILAC, how: 'Shown mirrored. Draw the real path, backwards.' }
  };
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  /* ---------- difficulty curve ---------- */
  function stepsFor(round) { return Math.min(MAX_STEPS, round + 2); }
  function sizeFor(steps) { return steps <= 5 ? 4 : steps <= 10 ? 5 : 6; }
  function stepTimeFor(round) { return Math.max(0.2, 0.44 - 0.016 * (round - 1)); }
  function fadeFor(round) { return Math.max(0.85, 3.2 - 0.2 * (round - 1)); }   // how long a trail segment stays lit
  function diagFor(round) { return round <= 2 ? 0.15 : Math.min(1, 0.45 + 0.06 * round); } // weight of diagonal moves
  function twistFor(round, rng, prev) {
    if (round <= 3) return 'n';
    var fixed = { 4: 'm', 5: 'n', 6: 'r', 7: 'n', 8: 'f' };
    if (fixed[round]) return fixed[round];
    var opts = [['n', 3], ['m', 2], ['r', 2], ['f', 1.5]];
    if (round >= 11) opts.push(['mr', 1.5 + Math.min(2, (round - 11) * 0.25)]);
    for (var tries = 0; tries < 20; tries++) {
      var tot = 0, i; for (i = 0; i < opts.length; i++) tot += opts[i][1];
      var x = rng() * tot;
      for (i = 0; i < opts.length; i++) { x -= opts[i][1]; if (x < 0) break; }
      var k = opts[Math.min(i, opts.length - 1)][0];
      if (k === 'n' || k !== prev) return k;
    }
    return 'n';
  }

  /* ---------- path generator ---------- */
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  /* Does the diagonal step a->b cross a diagonal already in the path?
     The other diagonal of the same unit square joins (ax,by) and (bx,ay). */
  function crosses(n, a, b, edges) {
    var ax = a % n, ay = (a / n) | 0, bx = b % n, by = (b / n) | 0;
    if (ax === bx || ay === by) return false;
    var p = by * n + ax, q = ay * n + bx;
    return !!edges[Math.min(p, q) + ':' + Math.max(p, q)];
  }
  function ekey(a, b) { return Math.min(a, b) + ':' + Math.max(a, b); }
  /* Random self-avoiding, non-crossing walk of `steps` moves on an n x n grid. */
  function genPath(rng, n, steps, diagW) {
    for (var attempt = 0; attempt < 40; attempt++) {
      var start = rng.int(0, n * n - 1), path = [start], used = {}, edges = {}, budget = 4000, straight = 0;
      used[start] = 1;
      var ok = (function dfs(lastDir, run) {
        if (path.length - 1 === steps) return true;
        if (--budget <= 0) return false;
        var cur = path[path.length - 1], cx = cur % n, cy = (cur / n) | 0, cand = [];
        for (var d = 0; d < 8; d++) {
          var nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
          if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
          var nb = ny * n + nx;
          if (used[nb] || crosses(n, cur, nb, edges)) continue;
          var nrun = d === lastDir ? run + 1 : 1;
          if (nrun > 3) continue;                       // at most three steps in one straight line
          var w = (d < 4 ? 1 : diagW) * (d === lastDir ? 0.7 : 1);
          cand.push({ nb: nb, d: d, run: nrun, k: rng() * w + 0.0001 * w });
        }
        cand.sort(function (a, b) { return b.k - a.k; });
        for (var i = 0; i < cand.length; i++) {
          var c = cand[i];
          used[c.nb] = 1; edges[ekey(cur, c.nb)] = 1; path.push(c.nb);
          if (dfs(c.d, c.run)) return true;
          path.pop(); delete edges[ekey(cur, c.nb)]; delete used[c.nb];
        }
        return false;
      })(-1, 0);
      if (ok) return path;
    }
    // fallback (never needed in the proof): a snake through the rows
    var fb = [];
    for (var y = 0; y < n && fb.length <= steps; y++) for (var x = 0; x < n && fb.length <= steps; x++) fb.push(y * n + (y % 2 ? n - 1 - x : x));
    fb.fallback = true;
    return fb;
  }
  function mirrorX(n, i) { return ((i / n) | 0) * n + (n - 1 - i % n); }
  function flipY(n, i) { return (n - 1 - ((i / n) | 0)) * n + i % n; }
  /* A round: base path P; `shown` is what the spark traces, `target` what you draw. */
  function makeRound(rng, round, twist) {
    var steps = stepsFor(round), n = sizeFor(steps), P = genPath(rng, n, steps, diagFor(round));
    var shown = P.slice(), target = P.slice();
    if (twist === 'm' || twist === 'mr') shown = P.map(function (i) { return mirrorX(n, i); });
    if (twist === 'f') shown = P.map(function (i) { return flipY(n, i); });
    if (twist === 'r' || twist === 'mr') target = P.slice().reverse();
    return { round: round, twist: twist, steps: steps, n: n, base: P, shown: shown, target: target, fallback: !!P.fallback,
      stepT: stepTimeFor(round), fade: fadeFor(round) };
  }

  /* ---------- geometry ---------- */
  function spacing(n) { return GSPAN / (n - 1); }
  function dotXY(n, i) { var s = spacing(n); return { x: GX - GSPAN / 2 + (i % n) * s, y: GY - GSPAN / 2 + ((i / n) | 0) * s }; }
  function dotAt(n, x, y, rf) {
    var s = spacing(n), r = s * rf, best = -1, bd = 1e9;
    for (var i = 0; i < n * n; i++) { var p = dotXY(n, i), d = Math.hypot(p.x - x, p.y - y); if (d < r && d < bd) { bd = d; best = i; } }
    return best;
  }
  /* dots whose centre lies within r of segment a->b, ordered along it */
  function dotsOnSegment(n, ax, ay, bx, by, rf) {
    var s = spacing(n), r = s * rf, out = [], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
    for (var i = 0; i < n * n; i++) {
      var p = dotXY(n, i), t = L2 ? C(((p.x - ax) * vx + (p.y - ay) * vy) / L2, 0, 1) : 0;
      var qx = ax + vx * t, qy = ay + vy * t;
      if (Math.hypot(p.x - qx, p.y - qy) < r) out.push({ i: i, t: t });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    return out.map(function (o) { return o.i; });
  }
  var HIT_DOWN = 0.42, HIT_DRAG = 0.34;

  /* ---------- run state ---------- */
  var S = null;
  function newRun(g) {
    S = {
      daily: g.mode === 'daily', rng: g.rng, round: 1, lives: LIVES, phase: 'intro', pt: 0, R: null,
      drawn: [], cursor: 0, dragging: false, lastP: null, wrongDot: -1, inputT: 0,
      streak: 0, bestStreak: 0, cleared: 0, twistsCleared: 0, longest: 0, mistakes: 0, seen: {}, prevTwist: 'n',
      lastGain: 0, lastSpeed: 0, beat: 0, keysUsed: false, glow: {}, overSent: false, finished: false,
      demo: null
    };
    beginRound(g, false, true);
    g.stat('round', S.daily ? '1 / ' + DAILY_N : 1); g.stat('lives', LIVES);
  }
  function twistOf(round) {
    if (S.daily) return DAILY[round - 1] || 'n';
    return twistFor(round, S.rng, S.prevTwist);
  }
  function beginRound(g, retry, quiet) {
    var tw = retry && S.R ? S.R.twist : twistOf(S.round);
    S.R = makeRound(S.rng, S.round, tw);
    S.retry = !!retry;
    S.phase = 'intro'; S.pt = 0;
    var first = tw !== 'n' && !S.seen[tw];
    S.introLen = S.round === 1 && !retry ? 1.5 : first ? 2.6 : 1.15;
    S.firstTwist = first;
    S.seen[tw] = 1;
    S.drawn = []; S.wrongDot = -1; S.dragging = false; S.glow = {};
    g.stat('round', S.daily ? S.round + ' / ' + DAILY_N : S.round);
    if (quiet) return;
    if (first) g.sfx('power'); else g.sfx('tick');
  }

  /* ---------- sound ---------- */
  function noteOf(k) { return TA.note(k % 11, 330); }
  function showNote(k) {
    var f = noteOf(k);
    TA.tone({ f: f, d: 0.18, type: 'triangle', v: 0.17 });
    TA.tone({ f: f * 2, d: 0.06, type: 'sine', v: 0.06 });
  }
  function drawNote(k) {
    var f = noteOf(k);
    TA.tone({ f: f, d: 0.16, type: 'square', v: 0.07 });
    TA.tone({ f: f, d: 0.22, type: 'triangle', v: 0.16 });
  }
  /* the note a target dot had during the show (so reverse plays the tune backwards) */
  function targetNote(k) { var R = S.R; return (R.twist === 'r' || R.twist === 'mr') ? R.steps - k : k; }

  /* ---------- input ---------- */
  function select(g, i) {
    if (S.phase !== 'input' || i < 0) return;
    var R = S.R;
    if (S.drawn.indexOf(i) >= 0) { S.cursor = i; return; }      // passing back over your own line is free
    var k = S.drawn.length, want = R.target[k], p = dotXY(R.n, i);
    if (i === want) {
      S.drawn.push(i); S.cursor = i; S.glow[i] = 1;
      drawNote(targetNote(k));
      g.fx.burst(p.x, p.y, CYAN, 8, 140, 2.4, 0.4);
      g.fx.ring(p.x, p.y, CYAN, spacing(R.n) * 0.45, 0.3);
      g.addScore(5);
      if (S.drawn.length === R.target.length) clearRound(g);
    } else {
      S.wrongDot = i; S.phase = 'wrong'; S.pt = 0; S.dragging = false; S.mistakes++;
      g.sfx('hurt'); g.buzz(60);
      g.fx.shake(9, 0.35); g.fx.flash(RED, 0.25); g.fx.hitstop(0.08);
      g.fx.burst(p.x, p.y, RED, 22, 240, 3, 0.6);
      S.streak = 0;
    }
  }
  function speedFrac(t, steps) {
    var full = 0.2 * steps + 0.3, zero = 1.0 * steps + 2.5;
    return C((zero - t) / (zero - full), 0, 1);
  }
  function clearRound(g) {
    var R = S.R, base = 25 * R.steps * (R.twist === 'n' ? 1 : R.twist === 'mr' ? 2 : 1.5);
    var sp = speedFrac(S.inputT, R.steps), bonus = Math.round(base * 0.5 * sp);
    var mult = 1 + 0.25 * Math.min(4, S.streak), gain = Math.round((base + bonus) * mult);
    g.addScore(gain);
    S.lastGain = gain; S.lastSpeed = bonus; S.lastMult = mult;
    S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
    S.cleared++; S.longest = Math.max(S.longest, R.steps);
    if (R.twist !== 'n') S.twistsCleared++;
    S.prevTwist = R.twist;
    S.phase = 'clear'; S.pt = 0;
    g.sfx('win'); if (S.streak > 1) g.sfx('combo', S.streak);
    g.fx.flash(CYAN, 0.12);
    R.target.forEach(function (i, k) { var p = dotXY(R.n, i); g.fx.burst(p.x, p.y, k % 2 ? VIOLET : CYAN, 5, 160, 2.6, 0.7); });
    g.fx.text(GX, GY - 20, '+' + gain, GOLD, 30);
    if (bonus > 0) g.fx.text(GX, GY + 16, 'speed +' + bonus, LIME, 16);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    if (!S) return;
    S.pt += dt; S.beat += dt;
    var R = S.R;
    for (var k in S.glow) { S.glow[k] -= dt * 2.5; if (S.glow[k] <= 0) delete S.glow[k]; }
    if (S.phase === 'intro') {
      if (S.pt >= S.introLen) { S.phase = 'show'; S.pt = 0; S.shownK = -1; }
    } else if (S.phase === 'show') {
      var k = Math.floor(S.pt / R.stepT);
      while (S.shownK < Math.min(k, R.steps)) {
        S.shownK++;
        showNote(S.shownK);
        var p = dotXY(R.n, R.shown[S.shownK]);
        g.fx.burst(p.x, p.y, TWIST[R.twist].col, 5, 90, 2, 0.35);
      }
      if (S.pt >= R.steps * R.stepT + 0.55) { S.phase = 'dark'; S.pt = 0; g.sfx('whoosh'); }
    } else if (S.phase === 'dark') {
      if (S.pt >= 0.45) {
        S.phase = 'input'; S.pt = 0; S.inputT = 0;
        S.drawn = [R.target[0]]; S.cursor = R.target[0];
        var p0 = dotXY(R.n, R.target[0]);
        g.fx.ring(p0.x, p0.y, LIME, 40, 0.5);
        drawNote(targetNote(0));
      }
    } else if (S.phase === 'input') {
      S.inputT += dt;
    } else if (S.phase === 'wrong') {
      if (S.pt >= 1.7) {
        S.lives--; g.stat('lives', S.lives);
        if (S.lives <= 0) { finish(g, false); return; }
        beginRound(g, true);
      }
    } else if (S.phase === 'clear') {
      if (S.pt >= 1.0) {
        if (S.daily && S.round >= DAILY_N) { finish(g, true); return; }
        S.round++; beginRound(g, false);
      }
    }
  }
  function finish(g, won) {
    if (S.overSent) return;
    S.overSent = true; S.finished = won; S.phase = 'over'; S.pt = 0;
    if (won) { g.fx.flash(GOLD, 0.3); g.fx.burst(GX, GY, GOLD, 60, 320, 3.4, 1); }
    g.over({
      title: won ? 'Run complete!' : 'Out of lives',
      message: won ? 'All ' + DAILY_N + ' paths traced. Come back tomorrow for new ones.' :
        (S.cleared ? 'You traced ' + S.cleared + ' path' + (S.cleared > 1 ? 's' : '') + ', the longest ' + S.longest + ' steps.' : 'Watch the spark, then start from the green dot.'),
      stats: [['Paths', S.daily ? S.cleared + ' / ' + DAILY_N : S.cleared], ['Longest', S.longest + ' steps'], ['Twists', S.twistsCleared], ['Best streak', S.bestStreak]],
      delay: 900
    });
  }

  /* ---------- demo on the start screen ---------- */
  var demoRng = TA.rng(4242);
  function demoTick(dt) {
    if (!S) return;
    if (!S.demo || S.demo.t > S.demo.R.steps * 0.32 + 2.2) {
      var R = makeRound(demoRng, 3 + demoRng.int(0, 5), 'n');
      S.demo = { R: R, t: 0 };
    }
    S.demo.t += dt;
  }

  /* ---------- drawing ---------- */
  function drawBg(ctx, g) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    var gr = ctx.createRadialGradient(GX, GY, 20, GX, GY, 330);
    gr.addColorStop(0, '#171c3a'); gr.addColorStop(0.6, '#0e1224'); gr.addColorStop(1, BG);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // faint starfield
    ctx.fillStyle = 'rgba(139,92,246,0.35)';
    for (var i = 0; i < 26; i++) {
      var x = (i * 97.3) % W, y = (i * 211.7) % H, tw = 0.5 + 0.5 * Math.sin(g.t * 1.3 + i);
      ctx.globalAlpha = 0.25 + 0.35 * tw; ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    // panel
    ctx.fillStyle = 'rgba(17,21,34,0.72)';
    TA.rrect(ctx, GX - GSPAN / 2 - 34, GY - GSPAN / 2 - 34, GSPAN + 68, GSPAN + 68, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.28)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function strokePath(ctx, n, list, upto, color, width, alphaFn) {
    for (var k = 0; k < Math.min(upto, list.length - 1); k++) {
      var a = dotXY(n, list[k]), b = dotXY(n, list[k + 1]);
      var al = alphaFn ? alphaFn(k) : 1;
      if (al <= 0.01) continue;
      ctx.globalAlpha = al * 0.35; ctx.strokeStyle = color; ctx.lineWidth = width * 2.6;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.globalAlpha = al; ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawDots(ctx, n, bright, t) {
    var s = spacing(n), r = Math.max(5, s * 0.085);
    for (var i = 0; i < n * n; i++) {
      var p = dotXY(n, i);
      ctx.globalAlpha = 0.12 + 0.2 * bright;
      ctx.fillStyle = VIOLET; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 0.45 + 0.5 * bright;
      ctx.fillStyle = bright > 0.5 ? LILAC : '#5b5f8f';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function spark(ctx, x, y, color, t) {
    TA.glow(ctx, x, y, 34, color, 0.75);
    TA.glow(ctx, x, y, 14, '#ffffff', 0.9);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.2832); ctx.fill();
  }
  function drawAxis(ctx, tw, a) {
    if (tw !== 'm' && tw !== 'mr' && tw !== 'f') return;
    ctx.save(); ctx.globalAlpha = a; ctx.setLineDash([7, 8]); ctx.lineWidth = 2;
    ctx.strokeStyle = TWIST[tw].col;
    ctx.beginPath();
    var e = GSPAN / 2 + 26;
    if (tw === 'f') { ctx.moveTo(GX - e, GY); ctx.lineTo(GX + e, GY); } else { ctx.moveTo(GX, GY - e); ctx.lineTo(GX, GY + e); }
    ctx.stroke(); ctx.restore();
  }
  /* trace of the show phase at time t */
  function drawShow(ctx, R, t, color) {
    var k = Math.floor(t / R.stepT), f = C((t - k * R.stepT) / R.stepT, 0, 1);
    var done = Math.min(k, R.steps);
    var age = function (j) { var end = (j + 1) * R.stepT; return C(1 - (t - end) / R.fade, 0, 1); };
    strokePath(ctx, R.n, R.shown, done, color, 5, age);
    var sx, sy;
    if (k < R.steps) {
      var a = dotXY(R.n, R.shown[k]), b = dotXY(R.n, R.shown[k + 1]), e = TA.ease(f);
      sx = a.x + (b.x - a.x) * e; sy = a.y + (b.y - a.y) * e;
      ctx.globalAlpha = 0.9; ctx.strokeStyle = color; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(sx, sy); ctx.stroke(); ctx.globalAlpha = 1;
    } else { var z = dotXY(R.n, R.shown[R.steps]); sx = z.x; sy = z.y; }
    // first dot of what is shown
    var s0 = dotXY(R.n, R.shown[0]);
    ctx.strokeStyle = color; ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s0.x, s0.y, 13, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    spark(ctx, sx, sy, color, t);
  }
  function draw(g, ctx) {
    drawBg(ctx, g);
    if (!S) return;
    var st = g.state();
    if (st === 'ready' && S.demo) {
      var D = S.demo, ddim = C(1 - (D.t - (D.R.steps * D.R.stepT + 1.2)) / 0.6, 0.2, 1);
      drawDots(ctx, D.R.n, 0.8, g.t);
      ctx.globalAlpha = ddim; drawShow(ctx, D.R, Math.min(D.t, D.R.steps * D.R.stepT + 0.01), CYAN); ctx.globalAlpha = 1;
      return;
    }
    var R = S.R, ph = S.phase, col = TWIST[R.twist].col;
    if (ph === 'intro') {
      drawDots(ctx, R.n, C(S.pt / 0.4, 0, 1), g.t);
      drawAxis(ctx, R.twist, 0.5 * C(S.pt / 0.5, 0, 1));
    } else if (ph === 'show') {
      drawDots(ctx, R.n, 1, g.t);
      drawAxis(ctx, R.twist, 0.55);
      drawShow(ctx, R, S.pt, col);
    } else if (ph === 'dark') {
      var a = 1 - S.pt / 0.45;
      drawDots(ctx, R.n, a, g.t);
      drawAxis(ctx, R.twist, 0.3 + 0.25 * a);
      ctx.globalAlpha = a; drawShow(ctx, R, R.steps * R.stepT + 0.01, col); ctx.globalAlpha = 1;
    } else {
      drawDots(ctx, R.n, 0, g.t);
      drawAxis(ctx, R.twist, 0.28);
      // your line
      var lineCol = ph === 'wrong' || (ph === 'over' && !S.finished) ? '#6d4a7a' : CYAN;
      strokePath(ctx, R.n, S.drawn, S.drawn.length, lineCol, 5);
      for (var j = 0; j < S.drawn.length; j++) {
        var q = dotXY(R.n, S.drawn[j]), gl = S.glow[S.drawn[j]] || 0;
        TA.glow(ctx, q.x, q.y, 18 + 16 * gl, lineCol, 0.55 + 0.4 * gl);
        ctx.fillStyle = j === 0 ? LIME : '#e9feff'; ctx.beginPath(); ctx.arc(q.x, q.y, 6 + 3 * gl, 0, 6.2832); ctx.fill();
      }
      if (ph === 'input') {
        // start marker and pulse on the head of the line
        var s0 = dotXY(R.n, R.target[0]);
        TA.text(ctx, 'start', s0.x, s0.y - 22, 11, LIME, 'center', '800');
        var hd = dotXY(R.n, S.drawn[S.drawn.length - 1]), pu = 0.5 + 0.5 * Math.sin(S.beat * 6);
        ctx.strokeStyle = CYAN; ctx.globalAlpha = 0.35 + 0.4 * pu; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hd.x, hd.y, 15 + 4 * pu, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
        // keyboard cursor
        if (S.keysUsed) {
          var cp = dotXY(R.n, S.cursor);
          ctx.strokeStyle = PINK; ctx.lineWidth = 3;
          TA.rrect(ctx, cp.x - 17, cp.y - 17, 34, 34, 9); ctx.stroke();
        }
      }
      if (ph === 'wrong' || (ph === 'over' && !S.finished)) {
        var wt = ph === 'wrong' ? S.pt : 2;
        // reveal the real path in gold
        var rev = C((wt - 0.35) / 0.9, 0, 1), m = Math.floor(rev * R.steps + 0.0001);
        strokePath(ctx, R.n, R.target, m, GOLD, 4, function () { return 0.85; });
        var t0 = dotXY(R.n, R.target[0]);
        ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t0.x, t0.y, 12, 0, 6.2832); ctx.stroke();
        if (S.wrongDot >= 0) {
          var w = dotXY(R.n, S.wrongDot), sh = Math.max(0, 1 - wt * 2) * 4;
          ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.lineCap = 'round';
          var ox = Math.sin(wt * 60) * sh;
          ctx.beginPath(); ctx.moveTo(w.x - 9 + ox, w.y - 9); ctx.lineTo(w.x + 9 + ox, w.y + 9); ctx.moveTo(w.x + 9 + ox, w.y - 9); ctx.lineTo(w.x - 9 + ox, w.y + 9); ctx.stroke();
          ctx.lineCap = 'butt';
          // the dot that was wanted
          var wantI = R.target[S.drawn.length];
          if (wantI != null && rev > 0.05) {
            var wp = dotXY(R.n, wantI);
            ctx.strokeStyle = GOLD; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(wt * 10); ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(wp.x, wp.y, 14, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
          }
        }
      }
    }
  }
  function heart(ctx, x, y, on, s) {
    s = s || 1;
    ctx.fillStyle = on ? PINK : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.moveTo(x, y + 6 * s);
    ctx.bezierCurveTo(x - 10 * s, y - 2 * s, x - 5 * s, y - 10 * s, x, y - 4 * s);
    ctx.bezierCurveTo(x + 5 * s, y - 10 * s, x + 10 * s, y - 2 * s, x, y + 6 * s); ctx.fill();
  }
  function wrap(ctx, str, x, y, maxW, lh, size, color, weight) {
    ctx.font = (weight || '600') + ' ' + size + 'px ' + FONT;
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var tst = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = words[i]; } else line = tst;
    }
    if (line) lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', weight || '600');
    return lines.length;
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var st = g.state();
    if (st === 'ready') return;
    var R = S.R, ph = S.phase, tw = TWIST[R.twist];
    // header
    TA.text(ctx, 'ROUND ' + S.round + (S.daily ? ' / ' + DAILY_N : ''), 20, 28, 18, INK, 'left', '900');
    TA.text(ctx, R.steps + ' steps' + (tw.tag ? '  ·  ' : ''), 20, 52, 13, GREY, 'left', '700');
    if (tw.tag) {
      ctx.font = '700 13px ' + FONT;
      var wsteps = ctx.measureText(R.steps + ' steps  ·  ').width;
      TA.text(ctx, tw.tag, 20 + wsteps, 52, 13, tw.col, 'left', '800');
    }
    for (var i = 0; i < LIVES; i++) heart(ctx, W - 26 - i * 26, 30, i < S.lives, 1.05);
    if (S.streak > 0) TA.text(ctx, 'streak ' + S.streak + (S.streak > 0 ? '  ·  x' + String(+(1 + 0.25 * Math.min(4, S.streak)).toFixed(2)) : ''), W - 18, 56, 12, GOLD, 'right', '800');
    // step pips
    var pipsY = GY + GSPAN / 2 + 58, n = R.steps, pw = Math.min(16, 300 / n), px0 = GX - pw * n / 2;
    for (var k = 0; k < n; k++) {
      var filled = ph === 'input' || ph === 'wrong' || ph === 'clear' || ph === 'over' ? k < S.drawn.length - 1 : ph === 'show' ? k < S.shownK : false;
      ctx.fillStyle = filled ? (ph === 'show' ? tw.col : CYAN) : 'rgba(255,255,255,0.13)';
      TA.rrect(ctx, px0 + k * pw + 1.5, pipsY - 4, pw - 3, 8, 4); ctx.fill();
    }
    // status line + speed bar
    var sy = pipsY + 34;
    if (ph === 'intro') {
      var a = C(S.pt / 0.25, 0, 1) * C((S.introLen - S.pt) / 0.25, 0, 1);
      ctx.globalAlpha = a;
      if (S.retry) TA.text(ctx, 'Try again: a new path', W / 2, sy, 16, INK, 'center', '800');
      else if (tw.name) TA.text(ctx, (S.firstTwist ? 'NEW TWIST: ' : '') + tw.name, W / 2, sy, S.firstTwist ? 19 : 17, tw.col, 'center', '900');
      else TA.text(ctx, S.round === 1 ? 'Watch the spark' : 'Round ' + S.round, W / 2, sy, 17, INK, 'center', '800');
      wrap(ctx, tw.name ? tw.how : 'Then draw its path again from the green dot.', W / 2, sy + 26, 330, 18, 13, '#b9c2e6');
      ctx.globalAlpha = 1;
      // big centre banner on a dark band so it reads over the dots
      var sc = 1 + 0.25 * Math.max(0, 0.3 - S.pt);
      ctx.globalAlpha = a * 0.82; ctx.fillStyle = BG;
      TA.rrect(ctx, GX - 165, GY - 34, 330, 68, 20); ctx.fill();
      ctx.globalAlpha = a * 0.5; ctx.strokeStyle = tw.name ? tw.col : VIOLET; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.globalAlpha = a * 0.95;
      TA.text(ctx, tw.name || ('ROUND ' + S.round), GX, GY, Math.round((tw.name.length > 8 ? 26 : 34) * sc), tw.name ? tw.col : '#ffffff', 'center', '900');
      ctx.globalAlpha = 1;
    } else if (ph === 'show' || ph === 'dark') {
      TA.text(ctx, ph === 'show' ? 'Watch…' : 'Your turn', W / 2, sy, 16, ph === 'show' ? tw.col : INK, 'center', '800');
    } else if (ph === 'input') {
      var hint = R.twist === 'n' ? 'Draw the path from the green dot' : R.twist === 'r' ? 'Backwards: from the end to the start' :
        R.twist === 'mr' ? 'Real path, backwards' : 'Draw the real, un-' + (R.twist === 'f' ? 'flipped' : 'mirrored') + ' path';
      TA.text(ctx, hint, W / 2, sy, 15, R.twist === 'n' ? INK : tw.col, 'center', '800');
      var fr = speedFrac(S.inputT, R.steps), bw = 220;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, W / 2 - bw / 2, sy + 22, bw, 7, 4); ctx.fill();
      if (fr > 0) { ctx.fillStyle = fr > 0.5 ? LIME : GOLD; TA.rrect(ctx, W / 2 - bw / 2, sy + 22, bw * fr, 7, 4); ctx.fill(); }
      TA.text(ctx, fr > 0 ? 'speed bonus' : 'no rush, take your time', W / 2, sy + 42, 11, GREY, 'center', '700');
    } else if (ph === 'wrong') {
      TA.text(ctx, S.lives > 1 ? 'Wrong dot: the real path is in gold' : 'Wrong dot: last life gone', W / 2, sy, 15, RED, 'center', '800');
    } else if (ph === 'clear') {
      TA.text(ctx, S.lastMult > 1 ? 'Traced!  streak x' + String(+S.lastMult.toFixed(2)) : 'Traced!', W / 2, sy, 18, LIME, 'center', '900');
    }
  }

  /* ---------- keyboard ---------- */
  var KEYMOVE = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
    KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
    Numpad4: [-1, 0], Numpad6: [1, 0], Numpad8: [0, -1], Numpad2: [0, 1], Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1]
  };
  function key(g, k) {
    if (!S) return;
    if (S.phase === 'intro' && (k === 'Space' || k === 'Enter') && S.pt > 0.35) { S.pt = S.introLen; return; }
    if (S.phase !== 'input') return;
    var R = S.R, mv = KEYMOVE[k];
    if (mv) {
      S.keysUsed = true;
      var x = C(S.cursor % R.n + mv[0], 0, R.n - 1), y = C(((S.cursor / R.n) | 0) + mv[1], 0, R.n - 1);
      S.cursor = y * R.n + x; g.sfx('tick');
      return;
    }
    if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter' || k === 'Numpad5') { S.keysUsed = true; select(g, S.cursor); }
  }

  if (/[?&]debug\b/.test(location.search)) window.__traceBack = {
    S: function () { return S; }, genPath: genPath, makeRound: makeRound, stepsFor: stepsFor, sizeFor: sizeFor,
    stepTimeFor: stepTimeFor, fadeFor: fadeFor, twistFor: twistFor, dotXY: dotXY, spacing: spacing, DAILY: DAILY,
    HIT_DOWN: HIT_DOWN, HIT_DRAG: HIT_DRAG, mirrorX: mirrorX, flipY: flipY, speedFrac: speedFrac
  };

  TA.run({
    slug: 'trace-back', width: W, height: H, maxScale: 1.25,
    coachWidth: 0.55,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Paths grow a step every round, with twists from round 4. Three wrong dots end the run.' },
      { id: 'daily', label: "Today's run", hint: 'The same 10 paths and twists for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { var d = S && S.demo; newRun(g); S.demo = d; },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      g.t += dt;
      if (g.state() === 'ready') demoTick(dt);
      else if (S) { S.pt += dt; S.beat += dt; }
    },
    down: function (g, p) {
      if (!S) return;
      if (S.phase === 'intro' && S.pt > 0.35) { S.pt = S.introLen; return; }
      if (S.phase !== 'input') return;
      S.keysUsed = false;
      S.dragging = true; S.lastP = { x: p.x, y: p.y };
      var i = dotAt(S.R.n, p.x, p.y, HIT_DOWN);
      if (i >= 0) select(g, i);
    },
    move: function (g, p) {
      if (!S || !S.dragging || S.phase !== 'input' || !g.ptr.down) return;
      var a = S.lastP || p, list = dotsOnSegment(S.R.n, a.x, a.y, p.x, p.y, HIT_DRAG);
      S.lastP = { x: p.x, y: p.y };
      for (var j = 0; j < list.length && S.phase === 'input'; j++) {
        if (list[j] === S.drawn[S.drawn.length - 1]) continue;
        select(g, list[j]);
      }
    },
    up: function () { if (S) { S.dragging = false; S.lastP = null; } },
    key: key
  });
})();
