/* Odd Glow: find the odd one out, fast. A grid of glowing shapes appears and
   exactly one of them differs: its shade, its size, its turn, a missing line,
   a mirror image, its spin speed or its pulse beat. Tap it before the timer
   bar runs dry. Grids grow from 2x2 to 7x7 and the differences get subtler,
   but every one has a floor that stays visible on a phone. Fast finds add
   bonus time and build a streak; a wrong tap costs time. After every find
   a short flash shows what the difference was. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, L = TA.lerp, W = 400, H = 640, PI2 = Math.PI * 2;
  var BOARD = { x: 20, y: 100, s: 360 };
  var START_TIME = 12, MAX_TIME = 15, WRONG_COST = 2.5, REVEAL_T = 0.85, END_T = 1.5;
  var GOLD = '#FFD166', PINK = '#F472B6', CYAN = '#35D9F2', VIOLET = '#8B5CF6', GREEN = '#A3E635', BLUE = '#4D8DFF';

  /* base colours (hsl) from the site palette */
  var PAL = [
    { h: 188, s: 88, l: 58 }, { h: 258, s: 90, l: 66 }, { h: 219, s: 100, l: 65 },
    { h: 330, s: 86, l: 70 }, { h: 82, s: 78, l: 55 }, { h: 42, s: 100, l: 68 }
  ];
  function hsl(h, s, l) { return 'hsl(' + h + ',' + s + '%,' + Math.round(l) + '%)'; }

  /* Glyphs: strokes in unit space (y down). None has a mirror symmetry, so the
     mirrored one, the turned one and the spinning one always show; every
     stroke is long enough to be missed when it is gone. */
  var GLYPHS = [
    { id: 'flag', s: [[-0.45, -0.85, -0.45, 0.85], [-0.45, -0.85, 0.7, -0.42, -0.45, 0.0], [-0.9, 0.85, 0.1, 0.85]] },
    { id: 'bolt', s: [[0.3, -0.9, -0.42, 0.06, 0.2, 0.06], [0.2, 0.06, -0.3, 0.9], [0.38, 0.26, 0.9, 0.72]] },
    { id: 'hook', s: [[0.32, -0.85, 0.32, 0.35, -0.05, 0.82, -0.6, 0.58], [-0.18, -0.85, 0.78, -0.85], [-0.82, -0.45, -0.82, 0.28]] },
    { id: 'eff', s: [[-0.5, -0.88, -0.5, 0.88], [-0.5, -0.88, 0.66, -0.88], [-0.5, -0.04, 0.32, -0.04], [0.2, 0.36, 0.68, 0.9]] },
    { id: 'zed', s: [[-0.75, -0.75, 0.75, -0.75], [0.75, -0.75, -0.75, 0.75], [-0.75, 0.75, 0.2, 0.75], [0.62, 0.12, 0.62, 0.86]] },
    { id: 'step', s: [[-0.88, 0.68, -0.3, 0.68, -0.3, 0.08, 0.3, 0.08, 0.3, -0.52, 0.88, -0.52], [0.88, -0.52, 0.88, 0.2], [-0.9, -0.86, -0.16, -0.86]] },
    { id: 'kite', s: [[0, -0.9, 0.62, -0.1, 0, 0.5, -0.38, -0.2, 0, -0.9], [0, 0.5, 0.4, 1.0], [-0.38, -0.2, -0.98, -0.5]] }
  ];
  GLYPHS.forEach(function (gl) {
    gl.len = gl.s.map(function (p) { var l = 0; for (var i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; });
    gl.byLen = gl.len.map(function (l, i) { return i; }).sort(function (a, b) { return gl.len[b] - gl.len[a]; });
  });

  var KINDS = [
    { id: 'shade', at: 0, hint: 'One glows a different shade' },
    { id: 'size', at: 0, hint: 'One is a different size' },
    { id: 'turn', at: 2, hint: 'One is turned a little' },
    { id: 'stroke', at: 4, hint: 'One is missing a line' },
    { id: 'mirror', at: 6, hint: 'One is a mirror image' },
    { id: 'spin', at: 8, hint: 'One spins at its own speed' },
    { id: 'pulse', at: 10, hint: 'One pulses to its own beat' }
  ];
  var SPIN_W = 1.6, PULSE_F = 1.1, PULSE_A = 0.15;

  /* Chapters: 8 rounds each, a goal of fast finds, and a gold chapter final.
     Chapter 5's final is the last round of the game; after it the run goes on
     as encore chapters. Between chapters the player picks Steady or Bold. */
  var CH_LEN = 8, LAST_CH = 5, BOLD_COST = 5, STEADY_GAIN = 4, AUTO_PICK = 8;
  var CHAPTERS = [
    { name: 'First light', goal: 3 },
    { name: 'Moving parts', goal: 4 },
    { name: 'Fine print', goal: 4 },
    { name: 'Deep field', goal: 5 },
    { name: 'Final glow', goal: 5 }
  ];
  function chOf(r) { return Math.floor(r / CH_LEN) + 1; }
  function chInfo(c) { return c <= LAST_CH ? CHAPTERS[c - 1] : { name: 'Encore ' + (c - LAST_CH), goal: 6 }; }
  function isChFinal(r) { return r % CH_LEN === CH_LEN - 1; }
  function isLastRound(r) { return r === CH_LEN * LAST_CH - 1; }

  function gridFor(r) { return r < 2 ? 2 : r < 5 ? 3 : r < 9 ? 4 : r < 14 ? 5 : r < 20 ? 6 : 7; }
  /* chapter 1 is a gentle warm-up: the bar drains slower and finds give a second more */
  function drainFor(r) { return r < 8 ? 0.75 : 1 + Math.min(0.8, r * 0.0125); }
  function gainFor(r) { return 1 - Math.min(0.4, Math.max(0, r - 25) * 0.015); }

  var S;

  /* ---------- rounds (all randomness here uses g.rng: Today's run is the same for everyone) ---------- */
  function makeRound(g, r, force) {
    var rng = g.rng, n = isLastRound(r) ? 7 : gridFor(r), kind = null, i;
    for (i = 0; i < KINDS.length; i++) if (KINDS[i].at === r && r > 0) kind = KINDS[i];
    if (force) for (i = 0; i < KINDS.length; i++) if (KINDS[i].id === force.kind) kind = KINDS[i];
    if (!kind) {
      var avail = KINDS.filter(function (k) { return k.at <= r && k.id !== S.lastKind; });
      kind = rng.pick(avail);
    }
    var tk = C((r - kind.at) / 32, 0, 1);
    var s = 1 - tk * rng.range(0.8, 1);           // 1 = easiest, 0 = the floor
    var glyphs = GLYPHS.filter(function (gl) { return gl.id !== S.lastGlyph; });
    var gl = rng.pick(glyphs), pal = rng.pick(PAL);
    if (force) { if (force.s != null) s = force.s; if (force.glyph != null) gl = GLYPHS[force.glyph]; if (force.pal != null) pal = PAL[force.pal]; }
    var rd = {
      r: r, n: n, kind: kind.id, hint: kind.hint, fresh: kind.at === r && r > 0, glyph: gl, pal: pal, strength: s,
      base: rng() * PI2, odd: rng.int(0, n * n - 1), sign: rng() < 0.5 ? -1 : 1, label: ''
    };
    if (kind.id === 'shade') {
      var d = Math.round(L(14, 32, s));
      var dir = pal.l + d > 84 ? -1 : pal.l - d < 36 ? 1 : rd.sign;
      rd.dl = d * dir; rd.label = (dir > 0 ? 'Lighter' : 'Darker') + ' shade';
    } else if (kind.id === 'size') {
      var sc = L(0.18, 0.42, s);
      rd.scale = 1 + sc * rd.sign; rd.label = (rd.sign > 0 ? 'Bigger' : 'Smaller') + ' by ' + Math.round(sc * 100) + '%';
    } else if (kind.id === 'turn') {
      var deg = Math.round(L(20, 70, s));
      rd.turn = deg * Math.PI / 180 * rd.sign; rd.label = 'Turned ' + deg + '°';
    } else if (kind.id === 'stroke') {
      rd.skip = gl.byLen[Math.round((1 - s) * (gl.s.length - 1))];
      rd.label = 'Missing a line';
    } else if (kind.id === 'mirror') {
      rd.label = 'Mirror image';
    } else if (kind.id === 'spin') {
      var dw = L(0.42, 1.6, s) * SPIN_W * rd.sign;
      rd.w = SPIN_W; rd.w2 = SPIN_W + dw;
      rd.label = rd.w2 < 0 ? 'Spins the other way' : rd.w2 > SPIN_W ? 'Spins ' + (rd.w2 / SPIN_W).toFixed(1) + '× faster' : 'Spins ' + (SPIN_W / rd.w2).toFixed(1) + '× slower';
    } else if (kind.id === 'pulse') {
      rd.f2 = PULSE_F * (1 + L(0.28, 0.5, s));
      rd.ph = L(Math.PI / 3, Math.PI, s);
      rd.label = 'Pulses to its own beat';
    }
    rd.par = 0.9 + 0.22 * n + (kind.id === 'spin' || kind.id === 'pulse' ? 0.9 : 0);
    S.lastKind = kind.id; S.lastGlyph = gl.id;
    return rd;
  }

  function newRun(g) {
    S = {
      time: START_TIME, round: 0, rd: null, phase: 'play', rt: 0, pt: 0, anim: 0,
      streak: 0, bestStreak: 0, found: 0, fast: 0, wrong: 0, biggest: 2,
      cur: { x: 0, y: 0 }, kbd: false, marks: [], tickT: 0, lastKind: null, lastGlyph: null,
      popT: 0, hintNew: false, lastPts: 0,
      ch: 1, chFast: 0, chBannerT: 2.2, bold: false, goalsMet: 0, beat: false, brk: null, fwT: 0
    };
    S.rd = makeRound(g, 0);
    g.stat('round', 1); g.stat('streak', 0);
  }

  function nextRound(g) {
    var prevN = S.rd.n;
    S.round++;
    S.rd = makeRound(g, S.round);
    S.phase = 'play'; S.rt = 0; S.marks.length = 0;
    if (chOf(S.round) !== S.ch) { S.ch = chOf(S.round); S.chFast = 0; S.chBannerT = 2.2; g.sfx('power'); }
    if (isChFinal(S.round)) { g.sfx('whoosh'); TA.tone({ f: 523, f2: 784, d: 0.3, type: 'triangle', v: 0.1 }); }
    S.cur.x = Math.min(S.cur.x, S.rd.n - 1); S.cur.y = Math.min(S.cur.y, S.rd.n - 1);
    if (S.rd.n > S.biggest) S.biggest = S.rd.n;
    g.stat('round', S.round + 1);
    if (S.rd.n > prevN) {
      g.sfx('whoosh');
      g.fx.text(W / 2, BOARD.y + BOARD.s / 2, S.rd.n + ' × ' + S.rd.n, CYAN, 34);
    }
    if (S.rd.fresh) { g.sfx('power'); S.hintNew = true; } else S.hintNew = false;
  }

  /* ---------- geometry ---------- */
  function cellSize() { return BOARD.s / S.rd.n; }
  function cellCenter(i) {
    var n = S.rd.n, cs = cellSize();
    return { x: BOARD.x + (i % n + 0.5) * cs, y: BOARD.y + (Math.floor(i / n) + 0.5) * cs };
  }
  function cellAt(x, y) {
    var n = S.rd.n, cs = cellSize();
    var cx = Math.floor((x - BOARD.x) / cs), cy = Math.floor((y - BOARD.y) / cs);
    if (cx < 0 || cy < 0 || cx >= n || cy >= n) return -1;
    return cy * n + cx;
  }

  /* how cell i looks right now */
  function look(rd, i, t) {
    var odd = i === rd.odd, k = rd.kind;
    var o = { rot: rd.base, scale: 1, mir: false, skip: -1, l: rd.pal.l, a: 1 };
    if (odd) {
      if (k === 'shade') o.l += rd.dl;
      if (k === 'size') o.scale = rd.scale;
      if (k === 'turn') o.rot += rd.turn;
      if (k === 'stroke') o.skip = rd.skip;
      if (k === 'mirror') o.mir = true;
    }
    if (k === 'spin') o.rot += (odd ? rd.w2 : rd.w) * t;
    if (k === 'pulse') {
      var p = odd ? Math.sin(PI2 * rd.f2 * t + rd.ph) : Math.sin(PI2 * PULSE_F * t);
      o.scale *= 1 + PULSE_A * p; o.a = 0.78 + 0.22 * p;
    }
    return o;
  }

  /* ---------- actions ---------- */
  function pick(g, i) {
    if (S.phase !== 'play' || i < 0) return;
    var rd = S.rd, c = cellCenter(i);
    if (i === rd.odd) {
      var fast = S.rt <= rd.par;
      S.streak++; S.found++; if (fast) S.fast++;
      if (S.streak > S.bestStreak) S.bestStreak = S.streak;
      var mult = 1 + 0.1 * Math.min(S.streak - 1, 30);
      var pts = Math.round(10 * rd.n * mult * (fast ? 1.5 : 1) * (isChFinal(rd.r) ? 2 : 1) * (S.bold ? 2 : 1));
      if (fast) S.chFast++;
      g.addScore(pts); S.lastPts = pts;
      var gain = (1 + 0.25 * rd.n) * gainFor(rd.r) + (fast ? 1 : 0) + (rd.r < CH_LEN ? 1 : 0);
      S.time = Math.min(MAX_TIME, S.time + gain);
      S.gainT = 0.6; S.gainV = gain;
      var col = hsl(rd.pal.h, rd.pal.s, Math.min(85, rd.pal.l + 10));
      g.fx.burst(c.x, c.y, col, 16 + Math.min(14, S.streak), 240, 3);
      g.fx.ring(c.x, c.y, GOLD, cellSize() * 0.9, 0.4);
      g.fx.text(c.x, c.y - cellSize() * 0.45, '+' + pts, fast ? GOLD : '#ffffff', 16 + Math.min(10, S.streak * 0.6));
      g.sfx('coin', Math.min(9, S.streak));
      if (S.streak > 1 && S.streak % 5 === 0) { g.sfx('combo', S.streak / 5); g.fx.text(W / 2, BOARD.y + BOARD.s * 0.5, S.streak + ' STREAK', PINK, 28); g.fx.flash(VIOLET, 0.12); }
      TA.tone({ f: TA.note(Math.min(13, 2 + S.streak % 12), 392), d: 0.3, type: 'sine', v: 0.12, at: 0.05 });
      g.buzz(10);
      g.stat('streak', S.streak);
      S.phase = 'reveal'; S.pt = 0; S.revealFast = fast;
    } else {
      var cost = S.bold ? BOLD_COST : WRONG_COST;
      S.time = Math.max(0, S.time - cost);
      S.streak = 0; S.wrong++;
      g.stat('streak', 0);
      S.marks.push({ i: i, t: 0 });
      g.fx.shake(7, 0.22); g.fx.flash('#ff2e5b', 0.16);
      g.fx.burst(c.x, c.y, '#ff4d6d', 10, 160, 2.5);
      g.fx.text(c.x, c.y - 10, '-' + cost + 's', '#ff6b8b', 20);
      g.sfx('miss'); g.sfx('hit'); g.buzz([20, 30, 20]);
    }
  }

  /* ---------- chapters ---------- */
  function startFinale(g) {
    S.phase = 'finale'; S.pt = 0; S.fwT = 0; S.beat = true;
    g.addScore(1000);
    g.fx.flash(GOLD, 0.35); g.fx.shake(8, 0.4);
    g.sfx('win'); g.sfx('combo', 6); g.buzz([30, 40, 30, 40, 80]);
    g.fx.text(W / 2, BOARD.y + BOARD.s * 0.8, '+1000', GOLD, 34);
  }
  function startBreak(g) {
    var info = chInfo(S.ch), met = S.chFast >= info.goal, bonus = met ? 150 * S.ch : 0;
    if (met) { S.goalsMet++; g.addScore(bonus); S.time = Math.min(MAX_TIME, S.time + 2); }
    S.brk = { ch: S.ch, met: met, bonus: bonus, fast: S.chFast, goal: info.goal, sel: 0 };
    S.phase = 'break'; S.pt = 0; S.kbd = false;
    if (met) { g.sfx('win'); g.fx.flash(GREEN, 0.14); g.fx.burst(W / 2, 190, GREEN, 24, 240, 3); } else g.sfx('select');
  }
  /* Steady: +4 s now. Bold: no time now, but double points for the whole
     next chapter, and a wrong tap costs 5 s instead of 2.5 s. */
  function choose(g, bold) {
    if (S.phase !== 'break') return;
    S.bold = !!bold;
    if (bold) { g.sfx('power'); g.fx.flash(PINK, 0.14); g.fx.burst(BTN_B.x + BTN_B.w / 2, BTN_B.y + BTN_B.h / 2, PINK, 22, 260, 3); }
    else { S.time = Math.min(MAX_TIME, S.time + STEADY_GAIN); g.sfx('coin', 4); g.fx.burst(BTN_S.x + BTN_S.w / 2, BTN_S.y + BTN_S.h / 2, CYAN, 22, 240, 3); S.gainT = 0.6; S.gainV = STEADY_GAIN; S.revealFast = false; }
    S.brk = null;
    nextRound(g);
  }
  var BTN_S = { x: 34, y: 300, w: 158, h: 128 }, BTN_B = { x: 208, y: 300, w: 158, h: 128 };
  function inBtn(b, x, y) { return x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; }

  /* ---------- update ---------- */
  function update(g, dt) {
    S.anim += dt; S.rt += dt;
    if (S.gainT > 0) S.gainT -= dt;
    for (var i = S.marks.length - 1; i >= 0; i--) { S.marks[i].t += dt; if (S.marks[i].t > 0.6) S.marks.splice(i, 1); }
    if (S.chBannerT > 0) S.chBannerT -= dt;
    if (S.phase === 'reveal') {
      S.pt += dt;
      if (S.pt >= REVEAL_T) {
        if (isLastRound(S.rd.r)) startFinale(g);
        else if (isChFinal(S.rd.r)) startBreak(g);
        else nextRound(g);
      }
      return;
    }
    if (S.phase === 'finale') {
      S.pt += dt; S.fwT -= dt;
      if (S.fwT <= 0 && S.pt < 2.4) {
        S.fwT = 0.28;
        var fx = 50 + Math.random() * 300, fy = 140 + Math.random() * 260;
        var cols = [GOLD, PINK, CYAN, GREEN, VIOLET];
        g.fx.burst(fx, fy, cols[Math.floor(Math.random() * cols.length)], 26, 260, 3, 0.9);
        TA.tone({ f: 300 + Math.random() * 500, f2: 900, d: 0.2, type: 'sine', v: 0.05 });
      }
      if (S.pt >= 3.2) startBreak(g);
      return;
    }
    if (S.phase === 'break') {
      S.pt += dt;
      if (S.pt >= AUTO_PICK) choose(g, false);
      return;
    }
    if (S.phase === 'end') {
      S.pt += dt;
      if (S.pt >= END_T && !S.overSent) {
        S.overSent = true;
        g.over({
          title: S.beat ? 'You saw it all' : 'Out of time',
          message: 'The odd one was: ' + S.rd.label.toLowerCase() + '. You found ' + S.found + (S.beat ? ' and beat the Final glow.' : ' and reached chapter ' + S.ch + ' of ' + LAST_CH + '.'),
          stats: [['Found', S.found], ['Chapter', S.ch > LAST_CH ? 'Encore ' + (S.ch - LAST_CH) : S.ch + '/' + LAST_CH], ['Goals met', S.goalsMet], ['Best streak', S.bestStreak], ['Fast finds', S.fast]],
          delay: 250
        });
      }
      return;
    }
    S.time -= dt * drainFor(S.round);
    if (S.time <= 4 && S.time > 0) {
      S.tickT -= dt;
      if (S.tickT <= 0) { g.sfx('tick'); S.tickT = S.time < 2 ? 0.25 : 0.5; }
    }
    if (S.time <= 0) {
      S.time = 0; S.phase = 'end'; S.pt = 0;
      var c = cellCenter(S.rd.odd);
      g.fx.shake(10, 0.35); g.fx.flash('#ff2e5b', 0.3); g.sfx('hurt'); g.buzz([40, 40, 80]);
      g.fx.ring(c.x, c.y, GOLD, cellSize(), 0.6);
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

  function drawGlyph(ctx, gl, x, y, R, o, col, core) {
    var lw = Math.max(2.2, R * 0.15);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(o.rot); if (o.mir) ctx.scale(-1, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var j = 0; j < gl.s.length; j++) {
      if (j === o.skip) continue;
      var p = gl.s[j];
      ctx.moveTo(p[0] * R, p[1] * R);
      for (var k = 2; k < p.length; k += 2) ctx.lineTo(p[k] * R, p[k + 1] * R);
    }
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.25 * o.a; ctx.lineWidth = lw * 3.2; ctx.stroke();
    ctx.globalAlpha = o.a; ctx.lineWidth = lw; ctx.stroke();
    if (core) { ctx.globalAlpha = 0.6 * o.a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = lw * 0.36; ctx.stroke(); }
    ctx.restore();
  }

  function drawBg(g, ctx) {
    ctx.fillStyle = '#080A12'; ctx.fillRect(0, 0, W, H);
    var t = S ? S.anim : 0;
    glow(ctx, 90 + Math.sin(t * 0.21) * 40, 180 + Math.cos(t * 0.17) * 50, 230, VIOLET, 0.22);
    glow(ctx, 320 + Math.cos(t * 0.19) * 40, 470 + Math.sin(t * 0.23) * 50, 240, BLUE, 0.2);
    ctx.fillStyle = 'rgba(139,92,246,0.10)';
    for (var y = 14; y < H; y += 28) for (var x = 14; x < W; x += 28) ctx.fillRect(x, y, 1.5, 1.5);
  }

  function drawHud(g, ctx) {
    var rd = S.rd, inCh = S.round % CH_LEN + 1;
    TA.text(ctx, S.ch > LAST_CH ? 'ENCORE' : 'CHAPTER ' + S.ch, 20, 20, 13, '#9aa3c8', 'left', '800');
    TA.text(ctx, inCh + '/' + CH_LEN, 20, 44, 26, '#ffffff', 'left', '900');
    var sc = S.streak;
    TA.text(ctx, 'STREAK', W - 20, 20, 13, '#9aa3c8', 'right', '800');
    TA.text(ctx, sc ? 'x' + (1 + 0.1 * Math.min(sc - 1, 30)).toFixed(1) + '  ' + sc : '0', W - 20, 44, 24, sc >= 5 ? GOLD : sc ? PINK : '#5d6488', 'right', '900');
    // timer bar
    var bx = 20, by = 62, bw = W - 40, bh = 14, f = C(S.time / MAX_TIME, 0, 1);
    ctx.fillStyle = '#111522'; TA.rrect(ctx, bx, by, bw, bh, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (f > 0) {
      var low = S.time < 4, blink = low && Math.floor(S.anim * 6) % 2 === 0;
      var gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (low) { gr.addColorStop(0, '#ff4d6d'); gr.addColorStop(1, PINK); }
      else { gr.addColorStop(0, CYAN); gr.addColorStop(1, VIOLET); }
      ctx.save(); ctx.globalAlpha = blink ? 0.65 : 1;
      ctx.fillStyle = gr; TA.rrect(ctx, bx + 2, by + 2, Math.max(6, (bw - 4) * f), bh - 4, 5); ctx.fill();
      ctx.restore();
      glow(ctx, bx + 2 + (bw - 4) * f, by + bh / 2, 22, low ? '#ff4d6d' : CYAN, 0.6);
    }
    var ts = S.time.toFixed(1) + 's';
    TA.text(ctx, ts, W / 2, 40, 22, S.time < 4 ? '#ff6b8b' : '#dfe4ff', 'center', '900');
    if (S.gainT > 0) {
      ctx.save(); ctx.globalAlpha = C(S.gainT / 0.25, 0, 1);
      TA.text(ctx, '+' + S.gainV.toFixed(1) + 's' + (S.revealFast ? ' FAST' : ''), W / 2 - 42, 40 - (0.6 - S.gainT) * 14, 14, GREEN, 'right', '800');
      ctx.restore();
    }
    // chapter line: the chapter's name flashes in, then its goal and progress
    var info = chInfo(S.ch), gy = 89;
    if (S.chBannerT > 0 && S.phase !== 'break') {
      var ba = C(Math.min((2.2 - S.chBannerT) / 0.2, S.chBannerT / 0.3), 0, 1);
      ctx.save(); ctx.globalAlpha = ba;
      TA.text(ctx, (S.ch > LAST_CH ? '' : 'CHAPTER ' + S.ch + ' · ') + info.name.toUpperCase(), W / 2, gy, 15, GOLD, 'center', '900');
      ctx.restore();
    } else {
      var met = S.chFast >= info.goal;
      var line = S.phase === 'break' ? (S.ch > LAST_CH ? 'ENCORE CLEAR' : 'CHAPTER ' + S.ch + ' CLEAR') : isLastRound(S.round) ? 'FINAL ROUND · find it to beat the game' : isChFinal(S.round) ? 'CHAPTER FINAL · double points' : 'Goal: ' + info.goal + ' fast finds   ' + Math.min(S.chFast, info.goal) + '/' + info.goal + (met ? '  ✓' : '');
      TA.text(ctx, line, W / 2, gy, 13, isChFinal(S.round) ? GOLD : met ? GREEN : '#c9d0ee', 'center', '800');
    }
    if (S.bold) {
      ctx.fillStyle = 'rgba(244,114,182,0.18)'; TA.rrect(ctx, W / 2 - 92, 4, 46, 16, 8); ctx.fill();
      TA.text(ctx, 'BOLD', W / 2 - 69, 12.5, 10, PINK, 'center', '900');
    }
  }

  function drawBoard(g, ctx) {
    var rd = S.rd, n = rd.n, cs = cellSize(), R = cs * 0.3, gl = rd.glyph;
    var col = hsl(rd.pal.h, rd.pal.s, rd.pal.l);
    var ending = S.phase === 'end', revealing = S.phase === 'reveal';
    var pad = Math.max(3, cs * 0.06);
    for (var i = 0; i < n * n; i++) {
      var c = cellCenter(i), x0 = c.x - cs / 2 + pad, y0 = c.y - cs / 2 + pad, w = cs - pad * 2;
      var isOdd = i === rd.odd;
      // tile
      ctx.fillStyle = '#111522';
      TA.rrect(ctx, x0, y0, w, w, Math.min(14, cs * 0.18)); ctx.fill();
      ctx.strokeStyle = 'rgba(139,92,246,0.16)'; ctx.lineWidth = 1; ctx.stroke();
      // entry pop: rings out from the centre
      var cx = i % n - (n - 1) / 2, cy = Math.floor(i / n) - (n - 1) / 2;
      var e = TA.ease((S.rt - Math.hypot(cx, cy) * 0.035) / 0.22);
      if (revealing || ending) e = 1;
      if (e <= 0) continue;
      var o = look(rd, i, S.rt);
      var dim = (ending || revealing) && !isOdd;
      if (dim) o.a *= 0.35;
      var cc = o.l !== rd.pal.l ? hsl(rd.pal.h, rd.pal.s, o.l) : col;
      glow(ctx, c.x, c.y, R * 2.1 * o.scale * e, cc, 0.4 * o.a);
      drawGlyph(ctx, gl, c.x, c.y, R * o.scale * e, o, cc, rd.kind !== 'shade');
      if ((ending || revealing) && isOdd) {
        var k = revealing ? S.pt / REVEAL_T : Math.min(1, S.pt / 0.5);
        ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(S.anim * 12);
        TA.rrect(ctx, x0 - 1, y0 - 1, w + 2, w + 2, Math.min(14, cs * 0.18)); ctx.stroke(); ctx.restore();
        if (ending) glow(ctx, c.x, c.y, cs * (0.9 + 0.2 * Math.sin(S.anim * 6)), GOLD, 0.35 * k);
      }
    }
    // wrong taps
    for (var m = 0; m < S.marks.length; m++) {
      var mk = S.marks[m], mc = cellCenter(mk.i), a = 1 - mk.t / 0.6, h = cs * 0.22;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      TA.rrect(ctx, mc.x - cs / 2 + pad, mc.y - cs / 2 + pad, cs - pad * 2, cs - pad * 2, Math.min(14, cs * 0.18)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mc.x - h, mc.y - h); ctx.lineTo(mc.x + h, mc.y + h); ctx.moveTo(mc.x + h, mc.y - h); ctx.lineTo(mc.x - h, mc.y + h); ctx.stroke();
      ctx.restore();
    }
    if (isChFinal(rd.r) && (S.phase === 'play' || S.phase === 'reveal')) {
      ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.45 + 0.25 * Math.sin(S.anim * 4);
      TA.rrect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.s + 12, BOARD.s + 12, 18); ctx.stroke(); ctx.restore();
    }
    // keyboard highlight
    if (S.kbd && S.phase === 'play') {
      var ci = S.cur.y * n + S.cur.x, kc = cellCenter(ci);
      ctx.save(); ctx.strokeStyle = CYAN; ctx.lineWidth = 3; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(S.anim * 8);
      TA.rrect(ctx, kc.x - cs / 2 + 1, kc.y - cs / 2 + 1, cs - 2, cs - 2, Math.min(16, cs * 0.2)); ctx.stroke(); ctx.restore();
    }
  }

  /* the strip under the board: hints while playing, the answer after a find */
  function drawPanel(g, ctx) {
    var rd = S.rd, y0 = BOARD.y + BOARD.s + 14, cx = W / 2;
    if (S.phase === 'reveal' || S.phase === 'end' || S.phase === 'finale') {
      var k = TA.ease((S.phase === 'end' ? S.pt : S.pt) / 0.18);
      ctx.save(); ctx.globalAlpha = k;
      ctx.fillStyle = 'rgba(17,21,34,0.92)'; TA.rrect(ctx, 20, y0, W - 40, 150, 16); ctx.fill();
      ctx.strokeStyle = S.phase === 'end' ? 'rgba(244,114,182,0.55)' : 'rgba(255,209,102,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.phase === 'end' ? 'OUT OF TIME. IT WAS THIS ONE:' : (S.revealFast ? 'FAST FIND!' : 'FOUND IT!'), cx, y0 + 18, 12, S.phase === 'end' ? PINK : GREEN, 'center', '800');
      var R = 30, col = hsl(rd.pal.h, rd.pal.s, rd.pal.l), oddI = rd.odd, normI = oddI === 0 ? 1 : 0;
      var lo = look(rd, normI, S.rt), oo = look(rd, oddI, S.rt);
      var oc = oo.l !== rd.pal.l ? hsl(rd.pal.h, rd.pal.s, oo.l) : col;
      glow(ctx, cx - 70, y0 + 68, R * 2 * lo.scale, col, 0.4);
      drawGlyph(ctx, rd.glyph, cx - 70, y0 + 68, R * lo.scale, lo, col, rd.kind !== 'shade');
      glow(ctx, cx + 70, y0 + 68, R * 2 * oo.scale, oc, 0.4);
      drawGlyph(ctx, rd.glyph, cx + 70, y0 + 68, R * oo.scale, oo, oc, rd.kind !== 'shade');
      TA.text(ctx, 'the rest', cx - 70, y0 + 112, 11, '#8a93b8', 'center', '700');
      TA.text(ctx, 'odd one', cx + 70, y0 + 112, 11, GOLD, 'center', '700');
      TA.text(ctx, 'vs', cx, y0 + 68, 13, '#5d6488', 'center', '800');
      TA.text(ctx, rd.label.toUpperCase(), cx, y0 + 134, 17, GOLD, 'center', '900');
      ctx.restore();
      return;
    }
    var showHint = S.hintNew || S.rt > 5;
    if (showHint) {
      var a = S.hintNew ? 1 : C((S.rt - 5) / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(17,21,34,0.85)'; TA.rrect(ctx, 40, y0 + 10, W - 80, 54, 14); ctx.fill();
      ctx.strokeStyle = S.hintNew ? 'rgba(255,209,102,0.5)' : 'rgba(53,217,242,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.hintNew ? 'NEW TWIST' : 'HINT', cx, y0 + 27, 11, S.hintNew ? GOLD : CYAN, 'center', '800');
      TA.text(ctx, rd.hint, cx, y0 + 47, 15, '#ffffff', 'center', '700');
      ctx.restore();
    } else if (!g.coachUp) { /* on a first run the kit's coach tip sits here and says the same */
      TA.text(ctx, 'Tap the one that is different', cx, y0 + 37, 14, '#8a93b8', 'center', '700');
    }
    // the twists met so far, as small dots
    var have = KINDS.filter(function (kd) { return kd.at <= S.round; }).length;
    for (var i = 0; i < KINDS.length; i++) {
      var dx = cx + (i - (KINDS.length - 1) / 2) * 16;
      ctx.fillStyle = i < have ? (KINDS[i].id === rd.kind && S.rt > 5 ? GOLD : VIOLET) : '#252a40';
      ctx.beginPath(); ctx.arc(dx, y0 + 96, 4, 0, PI2); ctx.fill();
    }
    TA.text(ctx, have + ' of ' + KINDS.length + ' twists unlocked', cx, y0 + 116, 11, '#5d6488', 'center', '700');
  }

  function drawBreak(g, ctx) {
    var b = S.brk; if (!b) return;
    var k = TA.ease(C(S.pt / 0.25, 0, 1));
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 16, 104, W - 32, 360, 20); ctx.fill();
    ctx.strokeStyle = b.met ? 'rgba(163,230,53,0.6)' : 'rgba(139,92,246,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    var title = S.beat && b.ch === LAST_CH ? 'THE FINAL GLOW IS YOURS' : (b.ch > LAST_CH ? 'ENCORE ' + (b.ch - LAST_CH) : 'CHAPTER ' + b.ch) + ' CLEAR';
    TA.text(ctx, title, W / 2, 140, b.ch === LAST_CH && S.beat ? 20 : 24, '#ffffff', 'center', '900');
    TA.text(ctx, b.met ? 'Goal met: ' + b.fast + ' fast finds  +' + b.bonus + '  +2s' : 'Goal missed: ' + b.fast + ' of ' + b.goal + ' fast finds', W / 2, 172, 14, b.met ? GREEN : '#c9d0ee', 'center', '800');
    var next = chInfo(b.ch + 1);
    TA.text(ctx, 'Next: ' + (b.ch + 1 > LAST_CH ? next.name : 'Chapter ' + (b.ch + 1) + ' · ' + next.name), W / 2, 214, 15, GOLD, 'center', '800');
    TA.text(ctx, 'How do you want to play it?', W / 2, 262, 14, '#c9d0ee', 'center', '700');
    var opts = [[BTN_S, 'STEADY', '+' + STEADY_GAIN + 's now', 'misses cost 2.5s', CYAN], [BTN_B, 'BOLD', 'x2 points', 'misses cost ' + BOLD_COST + 's', PINK]];
    for (var i = 0; i < 2; i++) {
      var o = opts[i], bt = o[0], sel = S.kbd && b.sel === i;
      ctx.fillStyle = sel ? 'rgba(255,255,255,0.10)' : 'rgba(17,21,34,0.95)'; TA.rrect(ctx, bt.x, bt.y, bt.w, bt.h, 16); ctx.fill();
      ctx.strokeStyle = o[4]; ctx.lineWidth = sel ? 3.5 : 2; ctx.stroke();
      glow(ctx, bt.x + bt.w / 2, bt.y + 34, 40, o[4], 0.25);
      TA.text(ctx, o[1], bt.x + bt.w / 2, bt.y + 34, 22, o[4], 'center', '900');
      TA.text(ctx, o[2], bt.x + bt.w / 2, bt.y + 70, 16, '#ffffff', 'center', '800');
      TA.text(ctx, o[3], bt.x + bt.w / 2, bt.y + 98, 12.5, '#9aa3c8', 'center', '700');
    }
    var left = Math.max(0, Math.ceil(AUTO_PICK - S.pt));
    TA.text(ctx, 'Steady in ' + left + 's · keys 1 or 2', W / 2, 446, 12, '#7c86b8', 'center', '700');
    ctx.restore();
  }
  function drawFinale(g, ctx) {
    var k = C(S.pt / 0.3, 0, 1), sc = S.pt < 0.3 ? 0.6 + 0.4 * TA.ease(S.pt / 0.3) : 1 + 0.03 * Math.sin(S.pt * 5);
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, BOARD.y, W, BOARD.s);
    ctx.translate(W / 2, BOARD.y + BOARD.s * 0.42); ctx.scale(sc, sc);
    ctx.font = '900 38px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText('YOU SAW IT ALL', 0, 0);
    ctx.fillStyle = GOLD; ctx.fillText('YOU SAW IT ALL', 0, 0);
    TA.text(ctx, 'All 5 chapters beaten. Encore rounds next.', 0, 38, 14, '#ffffff', 'center', '700');
    ctx.restore();
  }
  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    drawHud(g, ctx);
    drawBoard(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    if (S.phase === 'break') { drawBreak(g, ctx); return; }
    drawPanel(g, ctx);
    if (S.phase === 'finale') drawFinale(g, ctx);
  }

  /* ---------- input ---------- */
  function skipReveal(g) { if (S.phase === 'reveal' && S.pt > 0.25) nextRound(g); }

  if (/[?&]debug\b/.test(location.search)) {
    window.__oddglow = function () { return S; };
    window.__oddglowApi = {
      force: function (kind, s, r, glyph, pal) { S.round = r == null ? 60 : r; S.rd = makeRound(TA.current, S.round, { kind: kind, s: s, glyph: glyph, pal: pal }); S.phase = 'play'; S.rt = 0; S.marks.length = 0; S.hintNew = false; return S.rd; },
      cellCenter: function (i) { return cellCenter(i); }, btn: function (bold) { var b = bold ? BTN_B : BTN_S; return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }, look: look, drawGlyph: drawGlyph, glow: glow, hsl: hsl, gridFor: gridFor, BOARD: BOARD, KINDS: KINDS, GLYPHS: GLYPHS };
  }

  TA.run({
    slug: 'odd-glow', width: W, height: H, maxScale: 1.25,
    coachAt: 0.8,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Five chapters and a final round, then encores. How far can your eyes go?' },
      { id: 'daily', label: "Today's run", hint: 'The same rounds for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 47,
    setup: newRun,
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S) { S.anim += dt; S.rt += dt; if (S.phase === 'end') S.pt += dt; } },
    down: function (g, p, e) {
      S.kbd = false;
      if (S.phase === 'break') { if (S.pt > 0.35) { if (inBtn(BTN_S, p.x, p.y)) choose(g, false); else if (inBtn(BTN_B, p.x, p.y)) choose(g, true); } return; }
      if (S.phase === 'finale') return;
      if (S.phase === 'reveal') { skipReveal(g); return; }
      pick(g, cellAt(p.x, p.y));
    },
    key: function (g, k) {
      var n = S.rd.n;
      if (S.phase === 'break') {
        if (S.pt <= 0.35) return;
        if (k === 'Digit1' || k === 'Numpad1') choose(g, false);
        else if (k === 'Digit2' || k === 'Numpad2') choose(g, true);
        else if (k === 'ArrowLeft' || k === 'ArrowRight') { S.kbd = true; S.brk.sel = k === 'ArrowLeft' ? 0 : 1; g.sfx('tick'); }
        else if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') { if (!S.kbd) { S.kbd = true; g.sfx('click'); } else choose(g, S.brk.sel === 1); }
        return;
      }
      if (S.phase === 'finale') return;
      if (/^Arrow/.test(k)) {
        if (!S.kbd) { S.kbd = true; g.sfx('click'); return; }
        if (k === 'ArrowLeft') S.cur.x = (S.cur.x + n - 1) % n;
        if (k === 'ArrowRight') S.cur.x = (S.cur.x + 1) % n;
        if (k === 'ArrowUp') S.cur.y = (S.cur.y + n - 1) % n;
        if (k === 'ArrowDown') S.cur.y = (S.cur.y + 1) % n;
        g.sfx('tick');
        return;
      }
      if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') {
        if (S.phase === 'reveal') { skipReveal(g); return; }
        if (!S.kbd) { S.kbd = true; g.sfx('click'); return; }
        pick(g, S.cur.y * n + S.cur.x);
      }
    }
  });
})();
