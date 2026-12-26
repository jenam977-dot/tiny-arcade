/* Baton Beat — conduct a small neon orchestra with swipes.
   Arrow notes glide into the baton ring in the direction they point; swipe
   the same way as each one reaches the ring. Hits keep the players in tempo
   and bring new instruments in one by one (timpani, cello, violins, horn,
   harp, flute), and every player in multiplies your score. A miss drops a
   player, costs ensemble and makes the music wobble out of tune.
   A concert of six pieces, each with an accuracy goal: the Overture, a
   waltz, a nocturne with hold notes (press on the beat, then trace the
   glowing line), a scherzo whose tempo jumps, a march with quick pairs, and
   the final Neon Symphony. After it, Encores go on for score.
   Risk and reward: before a crescendo a gold note appears. Swipe it up to
   take the crescendo (double-time zigzag strokes worth x3), or let it pass
   and play the calm version.
   All music is written here and played live with TA.tone; no recordings.
   Fairness: every chart is generated from bar patterns on a beat grid and
   checked (minimum gaps, clear space around holds, the crescendo choice is
   decided before any of its notes can be seen). Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var CX = 200, CY = 420, RING = 40, DIST = 196;
  var WIN = { p: 0.075, g: 0.14, o: 0.21 };
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var DCOL = ['#35D9F2', '#FFD166', '#F472B6', '#A3E635'];
  var DNAME = ['UP', 'RIGHT', 'DOWN', 'LEFT'];
  var HOLD_COL = '#8B5CF6', GOLD = '#FFD166';
  var NODRAW = /[?&]nodraw\b/.test(location.search);

  /* the orchestra: join after this many hits in a row within a piece */
  var PLAYERS = [
    { id: 'drum', name: 'TIMPANI', col: '#FFD166', thr: 0, seat: [170, 116] },
    { id: 'cello', name: 'CELLO', col: '#F472B6', thr: 3, seat: [52, 178] },
    { id: 'violin', name: 'VIOLINS', col: '#35D9F2', thr: 6, seat: [108, 140] },
    { id: 'horn', name: 'HORN', col: '#8B5CF6', thr: 10, seat: [232, 116] },
    { id: 'harp', name: 'HARP', col: '#A3E635', thr: 15, seat: [292, 140] },
    { id: 'flute', name: 'FLUTE', col: '#4D8DFF', thr: 21, seat: [348, 178] }
  ];

  /* chords as [root semitone, minor] */
  var I = [0, 0], ii = [2, 1], iii = [4, 1], IV = [5, 0], V = [7, 0], vi = [9, 1];
  var PIECES = [
    { name: 'Overture', bpm: 92, meter: 4, bars: 14, goal: 60, players: 3, lv: [3, 99], sideFrom: 5, prog: [I, V, vi, IV], key: 0, acc: '#35D9F2' },
    { name: 'Moonlit Waltz', bpm: 104, meter: 3, bars: 20, goal: 65, players: 4, lv: [1, 12], cresc: [[11, 13]], prog: [I, vi, ii, V], key: 5, acc: '#F472B6' },
    { name: 'Nocturne', bpm: 84, meter: 4, bars: 13, goal: 68, players: 5, lv: [1, 8], holdFrom: 3, prog: [vi, IV, I, V], key: -3, acc: '#8B5CF6' },
    { name: 'Scherzo', bpm: 100, meter: 4, bars: 16, goal: 72, players: 5, lv: [1, 6], holdFrom: 2, tempo: [{ bar: 6, bpm: 126, ramp: 1 }], cresc: [[11, 13]], prog: [I, IV, V, IV], key: 2, acc: '#A3E635' },
    { name: 'Neon March', bpm: 112, meter: 4, bars: 17, goal: 75, players: 6, lv: [1, 5], holdFrom: 2, pairsFrom: 3, cresc: [[12, 14]], prog: [I, I, IV, V], key: 7, acc: '#4D8DFF' },
    { name: 'The Neon Symphony', bpm: 104, meter: 4, bars: 26, goal: 78, players: 6, lv: [1, 4], holdFrom: 2, pairsFrom: 3, tempo: [{ bar: 7, bpm: 122, ramp: 1 }, { bar: 14, bpm: 96 }, { bar: 18, bpm: 132, ramp: 2 }], cresc: [[10, 12], [21, 23]], prog: [I, V, vi, iii, IV, I, IV, V], key: 0, acc: '#FFD166', final: true }
  ];
  var NEWS = {
    0: 'Swipe the way each arrow points as it reaches the ring.',
    1: 'New: the crescendo. Take it for x3, or play it safe.',
    2: 'New: hold notes. Touch on the beat and trace the line.',
    3: 'New: the tempo jumps halfway through.',
    4: 'New: quick pairs, two strokes on one beat.',
    5: 'Everything you have learned. Bring the house down.'
  };
  var TIPS = {
    side: { t: 'SIDEWAYS STROKES', s: 'Arrows come from the sides now. Swipe left or right.', col: '#A3E635' },
    cresc: { t: 'CRESCENDO AHEAD', s: 'Swipe UP on the gold note: double-time strokes, x3 points. Let it pass to play safe.', col: GOLD },
    hold: { t: 'HOLD NOTE', s: 'Touch as it reaches the ring, keep your finger down and trace the glowing line.', col: HOLD_COL },
    tempo: { t: 'TEMPO CHANGE', s: 'The beat is about to speed up. Follow the ring pulse.', col: '#F472B6' },
    slow: { t: 'TEMPO CHANGE', s: 'The beat slows down for a moment. Breathe.', col: '#35D9F2' },
    pairs: { t: 'QUICK PAIRS', s: 'Two arrows on one beat: flick there and back.', col: '#35D9F2' }
  };
  /* hold-line shapes (cubic Bezier offsets from the ring) */
  var SHAPES = [
    [[0, 0], [0, -120], [-140, -120], [-140, 0]],
    [[0, 0], [90, -40], [120, 90], [0, 110]],
    [[0, 0], [-100, -30], [100, -90], [0, -150]],
    [[0, 0], [120, 0], [130, -110], [10, -120]],
    [[0, 0], [-60, 80], [60, 140], [0, 160]],
    [[0, 0], [110, -100], [-110, -100], [-20, 10]]
  ];

  var S = null, clock = 0;
  function plays() { return TA.store.get('tinyarcade_plays_baton-beat', 0) || 0; }

  /* ---------- glow sprites ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ---------- tempo map ---------- */
  function makeClock(spec) {
    var meter = spec.meter, ch = (spec.tempo || []).slice().sort(function (a, b) { return a.bar - b.bar; });
    function bpmAt(beat) {
      var bpm = spec.bpm;
      for (var i = 0; i < ch.length; i++) {
        var s = ch[i].bar * meter, r = (ch[i].ramp || 0) * meter;
        if (beat >= s + r) bpm = ch[i].bpm;
        else if (r && beat >= s) { bpm = bpm + (ch[i].bpm - bpm) * (beat - s) / r; break; }
        else break;
      }
      return bpm;
    }
    var RES = 4, n = (spec.bars * meter + 4) * RES, tab = [0];
    for (var k = 0; k < n; k++) tab.push(tab[k] + (60 / bpmAt((k + 0.5) / RES)) / RES);
    var beat0 = 60 / spec.bpm;
    function t(beat) {
      if (beat < 0) return beat * beat0;
      var f = beat * RES, i = Math.floor(f);
      if (i >= n) return tab[n] + (beat - n / RES) * 60 / bpmAt(beat);
      return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
    }
    return { t: t, bpmAt: bpmAt };
  }

  /* ---------- hold-line paths (arc-length table) ---------- */
  function makePath(shape, mx, dur) {
    var pts = [], n = 48, len = [0];
    for (var i = 0; i <= n; i++) {
      var u = i / n, a = 1 - u;
      var b0 = a * a * a, b1 = 3 * a * a * u, b2 = 3 * a * u * u, b3 = u * u * u;
      pts.push({ x: mx * (b0 * shape[0][0] + b1 * shape[1][0] + b2 * shape[2][0] + b3 * shape[3][0]), y: b0 * shape[0][1] + b1 * shape[1][1] + b2 * shape[2][1] + b3 * shape[3][1] });
      if (i) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    /* never faster than a relaxed thumb can trace */
    var k = len[n] / dur > 185 ? 185 * dur / len[n] : 1;
    if (k < 1) for (i = 0; i <= n; i++) { pts[i].x *= k; pts[i].y *= k; len[i] *= k; }
    return { pts: pts, len: len, total: len[n], dur: dur };
  }
  function pathAt(P, u) {
    u = C(u, 0, 1);
    var d = u * P.total, lo = 0, hi = P.len.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (P.len[m] < d) lo = m; else hi = m; }
    var seg = P.len[hi] - P.len[lo], f = seg > 0 ? (d - P.len[lo]) / seg : 0;
    return { x: P.pts[lo].x + (P.pts[hi].x - P.pts[lo].x) * f, y: P.pts[lo].y + (P.pts[hi].y - P.pts[lo].y) * f };
  }

  /* ---------- chart generation ---------- */
  function encoreSpec(n, rng) {
    var bpm = Math.min(134, 108 + n * 5), meter = 4, progs = [[I, V, vi, IV], [vi, IV, I, V], [I, IV, ii, V], [I, iii, IV, V]];
    var tempo = rng() < 0.6 ? [{ bar: 8, bpm: Math.min(148, bpm + 14), ramp: 1 }] : [];
    return { name: 'Encore ' + n, bpm: bpm, meter: meter, bars: 15, goal: 80, players: 6, lv: [1, 3], holdFrom: 2, pairsFrom: 2, tempo: tempo, cresc: [[5, 7]], prog: progs[Math.floor(rng() * progs.length)], key: Math.floor(rng() * 12) - 5, acc: ['#35D9F2', '#F472B6', '#A3E635', '#8B5CF6'][n % 4], encore: n };
  }

  function makePiece(spec, rng) {
    var clk = makeClock(spec), m = spec.meter, notes = [], hard = [], gates = [];
    var approach = C(2.4 * 60 / spec.bpm, 1.15, 1.55);
    var zones = (spec.cresc || []).map(function (z, i) { return { a: z[0], b: z[1], i: i }; });
    function zoneOf(bar) { for (var i = 0; i < zones.length; i++) if (bar >= zones[i].a && bar < zones[i].b) return zones[i]; return null; }
    function isGate(bar) { for (var i = 0; i < zones.length; i++) if (bar === zones[i].a - 1) return true; return false; }
    function afterZone(bar) { for (var i = 0; i < zones.length; i++) if (bar === zones[i].b) return true; return false; }
    var holdBars = {}, prevHold = false, firstHold = true;
    if (spec.holdFrom != null) {
      for (var b = spec.holdFrom; b < spec.bars - 1; b++) {
        var ok = !zoneOf(b) && !afterZone(b) && !isGate(b) && !isGate(b + 1) && !prevHold && b !== spec.pairsFrom;
        if (ok && (firstHold || rng() < 0.33)) { holdBars[b] = true; prevHold = true; firstHold = false; } else prevHold = false;
      }
    }
    var lastDirs = [];
    function pickDir(allowed) {
      var d, tries = 0;
      do { d = allowed[Math.floor(rng() * allowed.length)]; tries++; }
      while (tries < 8 && ((lastDirs.length >= 2 && lastDirs[0] === d && lastDirs[1] === d) || (lastDirs.length && lastDirs[0] === d && rng() < 0.45)));
      lastDirs.unshift(d); lastDirs.length = Math.min(lastDirs.length, 3);
      return d;
    }
    function add(list, beat, d, extra) {
      var n = { beat: beat, T: clk.t(beat), d: d, type: 'tap', state: 0 };
      if (extra) for (var k in extra) n[k] = extra[k];
      list.push(n); return n;
    }
    var L0 = m === 3 ? [[0], [0, 2]] : [[0], [0, 2]];
    var L1 = m === 3 ? [[0, 1, 2], [0, 2], [0, 1]] : [[0, 2], [0, 1, 2], [0, 2, 3], [0, 1, 2, 3], [0, 1, 3]];
    var L2 = m === 3 ? [[0, 1, 2], [0, 1, 2], [0, 2]] : [[0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3], [0, 2, 3], [0, 1, 2]];
    var P2 = m === 3 ? [[0, 0.5, 2], [0, 1, 1.5]] : [[0, 0.5, 2, 3], [0, 1, 2, 2.5], [0, 1, 1.5, 3]];
    for (var bar = 0; bar < spec.bars; bar++) {
      var base = bar * m, side = spec.sideFrom == null || bar >= spec.sideFrom;
      var allowed = side ? [0, 1, 2, 3] : [0, 2];
      if (bar === spec.bars - 1) { add(notes, base, pickDir(allowed), { cad: true }); continue; }
      if (spec.sideFrom != null && bar === spec.sideFrom) { add(notes, base, 1); add(notes, base + 2, 3); continue; }
      if (isGate(bar)) { add(notes, base, 0, { type: 'gold', gate: gates.length }); gates.push(bar + 1); continue; }
      var z = zoneOf(bar);
      if (holdBars[bar]) {
        var dur = m === 3 ? 2 : (bar >= spec.bars - 4 || rng() < 0.4 ? 3 : 2);
        var sh = SHAPES[Math.floor(rng() * SHAPES.length)], mx = rng() < 0.5 ? -1 : 1;
        var P = makePath(sh, mx, clk.t(base + dur) - clk.t(base));
        var tx = P.pts[3].x - P.pts[0].x, ty = P.pts[3].y - P.pts[0].y, tl = Math.hypot(tx, ty) || 1;
        add(notes, base, -1, { type: 'hold', dur: P.dur, path: P, hx: tx / tl, hy: ty / tl, beats: dur });
        if (dur === 2 && m === 4 && rng() < 0.6) add(notes, base + 3, pickDir(allowed));
        continue;
      }
      var lvl = bar < spec.lv[0] ? 0 : bar >= spec.lv[1] ? 2 : 1;
      var pairsOk = spec.pairsFrom != null && bar >= spec.pairsFrom && clk.bpmAt(base) <= 126 && !holdBars[bar - 1];
      var before = (spec.holdFrom != null && holdBars[bar + 1] && !holdBars[bar - 1] && bar + 1 === firstHoldBar()) || (spec.pairsFrom != null && bar === spec.pairsFrom - 1);
      var pats = before ? [[0]] : lvl === 0 ? L0 : lvl === 1 ? L1 : (pairsOk && rng() < 0.55 ? P2 : L2);
      if (pairsOk && bar === spec.pairsFrom) pats = [P2[0]];
      if (holdBars[bar - 1] && m === 4) pats = [[1, 2, 3], [1, 3], [2, 3]];
      if (holdBars[bar - 1] && m === 3) pats = [[1, 2], [2]];
      var pat = pats[Math.floor(rng() * pats.length)];
      for (var i = 0; i < pat.length; i++) {
        var bt = pat[i], half = bt % 1 !== 0;
        var d = half ? (lastDirs[0] + 2) % 4 : pickDir(allowed);
        if (half) { lastDirs.unshift(d); lastDirs.length = 3; }
        add(notes, base + bt, d, { zone: z ? z.i : null, pair: half });
      }
      if (z) {
        /* the crescendo version: zigzag eighths on one axis */
        var ax = rng() < 0.5 ? 0 : 1;
        for (var e = 0; e < m * 2; e++) add(hard, base + e / 2, ax === 0 ? (e % 2 ? 2 : 0) : (e % 2 ? 3 : 1), { zone: z.i, cres: true });
      }
    }
    function firstHoldBar() { for (var k in holdBars) return +k; return -1; }
    notes.sort(function (a, b) { return a.T - b.T; });
    hard.sort(function (a, b) { return a.T - b.T; });
    var end = clk.t(spec.bars * m);
    return { spec: spec, clk: clk, notes: notes, hard: hard, approach: approach, end: end, gates: gates, zones: zones, countIn: m * 60 / spec.bpm };
  }

  /* checks a generated piece; returns a list of problems (empty = fair) */
  function verifyPiece(pc, takeAll) {
    var bad = [], list = pc.notes.slice();
    if (takeAll) {
      list = list.filter(function (n) { return n.zone == null; }).concat(pc.hard);
      list.sort(function (a, b) { return a.T - b.T; });
    }
    for (var i = 1; i < list.length; i++) {
      var a = list[i - 1], b = list[i], aEnd = a.type === 'hold' ? a.T + a.dur : a.T;
      var gap = b.T - aEnd, need = a.type === 'hold' ? 0.38 : b.type === 'hold' ? 0.4 : 0.2;
      if (gap < need - 1e-6) bad.push('gap ' + gap.toFixed(3) + ' at beat ' + b.beat);
    }
    list.forEach(function (n) {
      if (n.T < 0 || n.T > pc.end + 0.01) bad.push('note outside piece at ' + n.beat);
      if (n.type === 'hold') {
        for (var k = 0; k < 49; k++) { var p = n.path.pts[k]; if (CX + p.x < 30 || CX + p.x > W - 30 || CY + p.y < 230 || CY + p.y > H - 30) { bad.push('hold off screen'); break; } }
        if (n.path.total / n.dur > 220) bad.push('hold too fast ' + Math.round(n.path.total / n.dur));
      }
    });
    pc.notes.forEach(function (gn) {
      if (gn.type !== 'gold') return;
      var zl = pc.hard.concat(pc.notes).filter(function (n) { return n.zone === gn.gate; });
      var first = Math.min.apply(null, zl.map(function (n) { return n.T; }));
      if (first - pc.approach < gn.T + WIN.o + 0.05) bad.push('crescendo notes visible before the choice');
    });
    if (pc.approach < 1.1) bad.push('approach too short');
    return bad;
  }

  /* ---------- run ---------- */
  function newRun(g) {
    S = {
      phase: 'card', phaseT: 0, idx: 0, encore: 0, pc: null, ct: 0, notes: [],
      score: 0, ens: 100, wob: 0, energy: 0, inP: 1, streak: 0, bestStreak: 0,
      tot: { hit: 0, n: 0, perfect: 0 }, pk: null, cresc: null, hold: null,
      callout: null, calls: [], seen: {}, judge: null, baton: { ang: -Math.PI / 2, fl: 0, fx: 0, fy: -1 },
      sw: { active: false, ax: 0, ay: 0, last: -1, lastAt: -9, downAt: -9 },
      musicK: 0, beatPulse: 0, lastBeatIdx: -99, joinFx: [], dropFx: [], flung: [], pieces: 0,
      tutor: g.mode !== 'daily' && plays() <= 3, tutorLeft: 3, input: null, resultCard: null, failWhy: '',
      rng: g.rng, sparks: [], deadT: 0, crowd: 0, keyHold: null, strayT: 0
    };
    if (!S.motes) {
      S.motes = [];
      for (var i = 0; i < 34; i++) S.motes.push({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.4, v: 4 + Math.random() * 10, ph: Math.random() * TAU });
    }
    startPiece(g, 0);
  }

  function specFor(idx) { return idx < PIECES.length ? PIECES[idx] : encoreSpec(idx - PIECES.length + 1, S.rng); }

  function startPiece(g, idx) {
    S.idx = idx;
    var spec = specFor(idx);
    S.pc = makePiece(spec, S.rng);
    S.notes = S.pc.notes.slice();
    S.phase = 'card'; S.phaseT = 0; S.cardDur = idx === 0 ? 1.9 : 2.6;
    S.ct = -S.pc.countIn; S.musicK = -spec.meter * 2;
    S.pk = { hit: 0, n: 0, perfect: 0, good: 0, ok: 0, miss: 0 };
    S.energy = 0; S.inP = 1; S.cresc = null; S.hold = null; S.keyHold = null; S.lastBeatIdx = -99;
    S.ens = Math.min(100, S.ens + (idx === 0 ? 0 : 35));
    S.sense = S.pc.end;
    g.stat('lvl', idx < PIECES.length ? (idx + 1) + '/6' : 'E' + (idx - PIECES.length + 1));
    snd.card();
  }

  function unlocked() { return Math.min(PLAYERS.length, S.pc.spec.players); }
  function countIn() {
    var n = 0, u = unlocked();
    for (var i = 0; i < u; i++) if (PLAYERS[i].thr <= S.energy) n++;
    return Math.max(1, n);
  }
  function missDamage() { return S.idx < PIECES.length ? [8, 9, 10, 11, 12, 12][S.idx] : 12; }

  /* ---------- sound ---------- */
  function fr(semi) { return 261.63 * Math.pow(2, (semi + S.pc.spec.key) / 12); }
  function tone(o) {
    if (S.wob > 0.02 && !o.noise) {
      var w = S.wob * (0.5 + Math.random() * 0.5);
      o.f *= 1 + (Math.random() < 0.5 ? -1 : 1) * w * 0.03;
      o.f2 = o.f * (1 - w * 0.045);
    }
    TA.tone(o);
  }
  var snd = {
    card: function () { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: 392 * Math.pow(2, s / 12), d: 0.35, type: 'triangle', v: 0.08, at: i * 0.08 }); }); },
    tick: function (hi, at) { TA.tone({ f: hi ? 1568 : 1046, d: 0.05, type: 'sine', v: 0.11, at: at }); },
    stroke: function (n, grade) {
      var ch = chordNow(), tones = chordTones(ch), idx = [3, 2, 0, 1][n.d] || 0;
      var f = fr(tones[idx] + 12);
      tone({ f: f, d: 0.28, type: 'triangle', v: 0.13 });
      if (grade === 'p') tone({ f: f * 2, d: 0.18, type: 'sine', v: 0.05, at: 0.01 });
      TA.tone({ noise: true, f: 5200, d: 0.05, v: 0.05, hp: true });
    },
    sour: function () { TA.tone({ f: 233, f2: 207, d: 0.3, type: 'sawtooth', v: 0.09 }); TA.tone({ f: 247, f2: 220, d: 0.3, type: 'sawtooth', v: 0.07 }); },
    join: function (i) { var t = chordTones(chordNow()); [0, 1, 2].forEach(function (k) { TA.tone({ f: fr(t[k] + 12 + (i > 3 ? 12 : 0)), d: 0.22, type: 'triangle', v: 0.06, at: k * 0.05 }); }); },
    gold: function () { [0, 4, 7, 12, 16].forEach(function (s, i) { TA.tone({ f: fr(s + 12), d: 0.2, type: 'square', v: 0.06, at: i * 0.045 }); }); },
    collapse: function () { [7, 5, 3, 0, -2].forEach(function (s, i) { TA.tone({ f: fr(s), f2: fr(s) * 0.9, d: 0.32, type: 'sawtooth', v: 0.08, at: i * 0.12 }); }); },
    applause: function (at) { for (var i = 0; i < 6; i++) TA.tone({ noise: true, f: 2000 + Math.random() * 3000, d: 0.05, v: 0.06, hp: true, at: at + Math.random() * 0.4 }); },
    holdTick: function (u) { var t = chordTones(chordNow()); TA.tone({ f: fr(t[Math.floor(u * 4) % 4] + 12), d: 0.2, type: 'sine', v: 0.06 }); }
  };
  function chordAtBar(bar) { var p = S.pc.spec.prog; return p[((bar % p.length) + p.length) % p.length]; }
  function chordNow() {
    var m = S.pc.spec.meter, beat = beatAtTime(S.ct);
    return chordAtBar(Math.floor(beat / m));
  }
  function chordTones(ch) { return [ch[0], ch[0] + (ch[1] ? 3 : 4), ch[0] + 7, ch[0] + 12]; }
  function beatAtTime(t) {
    if (t < 0) return t / (60 / S.pc.spec.bpm);
    var lo = 0, hi = S.pc.spec.bars * S.pc.spec.meter + 2;
    for (var k = 0; k < 30; k++) { var md = (lo + hi) / 2; if (S.pc.clk.t(md) < t) lo = md; else hi = md; }
    return lo;
  }
  function stepTime(k) { return S.pc.clk.t(k / 2); }

  function playStep(k, at) {
    var sp = S.pc.spec, m = sp.meter, beat = k / 2, isBeat = k % 2 === 0, last = sp.bars * m * 2;
    var inBar = ((beat % m) + m) % m, bar = Math.floor(beat / m);
    if (k < 0) { if (isBeat) snd.tick(inBar === 0, at); return; }
    if (k === last) {
      var ct = chordTones(chordAtBar(0));
      [ct[0] - 12, ct[0], ct[1], ct[2], ct[3] + 12].forEach(function (s, i) { tone({ f: fr(s), d: 1.4, type: i ? 'triangle' : 'sine', v: 0.07, at: at }); });
      TA.tone({ f: 70, f2: 48, d: 0.8, type: 'sine', v: 0.24, at: at });
      return;
    }
    if (k > last) return;
    var ch = chordTones(chordAtBar(bar)), n = S.inP, beatLen = 60 / S.pc.clk.bpmAt(beat), loud = S.cresc && S.cresc.active ? 1.35 : 1;
    /* timpani (always): a boom on the downbeat, soft ticks on the others */
    if (inBar === 0) { TA.tone({ f: 82, f2: 52, d: 0.32, type: 'sine', v: 0.22 * loud, at: at }); TA.tone({ noise: true, f: 900, f2: 200, d: 0.08, v: 0.06, at: at }); }
    else if (isBeat) TA.tone({ noise: true, f: 6000, d: 0.035, v: 0.045 * loud, hp: true, at: at });
    if (n >= 2 && (inBar === 0 || (m === 4 && inBar === 2))) tone({ f: fr(ch[0] - 12), d: beatLen * 0.9, type: 'triangle', v: 0.13, at: at });
    if (n >= 3 && inBar === 0) [0, 1, 2].forEach(function (i) { tone({ f: fr(ch[i]), d: beatLen * m * 0.92, type: 'triangle', v: 0.032 * loud, at: at }); });
    if (n >= 4 && isBeat && (inBar === 0 || inBar === (m === 4 ? 2 : 1))) {
      var mel = [ch[2], ch[1], ch[3], ch[2]][(bar + inBar) % 4];
      tone({ f: fr(mel), d: beatLen * 0.7, type: 'square', v: 0.028 * loud, at: at });
    }
    if (n >= 5) tone({ f: fr(ch[(k % 4 + 4) % 4] + 12), d: 0.28, type: 'triangle', v: 0.035 * loud, at: at });
    if (n >= 6 && !isBeat && (inBar === 1.5 || inBar === m - 0.5)) tone({ f: fr(ch[(bar % 3) + 1] + 24), d: beatLen * 0.6, type: 'sine', v: 0.045, at: at });
  }

  /* ---------- callouts ---------- */
  function callout(key) {
    if (S.seen[key]) return;
    S.seen[key] = true;
    S.calls.push(key);
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    S.phaseT += dt;
    S.wob = Math.max(0, S.wob - dt * 0.7);
    S.beatPulse = Math.max(0, S.beatPulse - dt * 3.2);
    S.baton.fl = Math.max(0, S.baton.fl - dt * 4);
    S.strayT = Math.max(0, S.strayT - dt);
    if (S.judge) { S.judge.t -= dt; if (S.judge.t <= 0) S.judge = null; }
    tickFx(dt);
    if (S.callout) { S.callout.t += dt; if (S.callout.t > 3.6) S.callout = null; }
    if (!S.callout && S.calls.length) S.callout = { key: S.calls.shift(), t: 0 };

    if (S.phase === 'card') {
      if (S.phaseT >= S.cardDur) { S.phase = 'play'; S.phaseT = 0; }
      return;
    }
    if (S.phase === 'result') {
      if (S.phaseT > 3.2) nextAfterResult(g);
      return;
    }
    if (S.phase === 'ovation') {
      if (Math.random() < dt * 6) snd.applause(0);
      if (Math.random() < dt * 10) g.fx.spray(Math.random() * W, H + 4, [GOLD, '#F472B6', '#35D9F2', '#A3E635'][Math.floor(Math.random() * 4)], 6, -Math.PI / 2, 0.6, 520, 420);
      if (S.phaseT > 4.6) {
        if (g.mode === 'daily') finish(g, 'win');
        else startPiece(g, PIECES.length);
      }
      return;
    }
    if (S.phase === 'dead') {
      S.deadT += dt;
      if (S.deadT > 1.3) finish(g, 'lost');
      return;
    }
    /* play */
    S.ct += dt;
    var pc = S.pc;
    /* music */
    var lastStep = pc.spec.bars * pc.spec.meter * 2;
    while (S.musicK <= lastStep && stepTime(S.musicK) < S.ct + 0.1) {
      playStep(S.musicK, Math.max(0, stepTime(S.musicK) - S.ct));
      S.musicK++;
    }
    var bi = Math.floor(beatAtTime(S.ct) + 1e-6);
    if (bi !== S.lastBeatIdx) { S.lastBeatIdx = bi; S.beatPulse = 1; }
    /* callouts for what is coming */
    for (var i = 0; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.T - S.ct > pc.approach + 1.6) break;
      if (n.state) continue;
      if (n.type === 'gold') callout('cresc');
      else if (n.type === 'hold') callout('hold');
      else if (n.pair) callout('pairs');
      else if ((n.d === 1 || n.d === 3) && S.idx === 0) callout('side');
    }
    (pc.spec.tempo || []).forEach(function (tc) {
      var tt = pc.clk.t(tc.bar * pc.spec.meter);
      if (S.ct > tt - 2.4 && S.ct < tt) callout(tc.bpm > pc.clk.bpmAt(tc.bar * pc.spec.meter - 1) ? 'tempo' : 'slow');
    });
    /* touch-and-hold that started a little early starts the hold on time */
    if (!S.hold) {
      for (i = 0; i < S.notes.length; i++) {
        n = S.notes[i];
        if (n.T - S.ct > WIN.o) break;
        if (n.state || n.type !== 'hold') continue;
        if (S.ct >= n.T - 0.01 && S.ct - n.T < WIN.o) {
          if (g.ptr.down && S.sw.active && S.sw.last === -1 && S.ct - S.sw.downAt < 0.6) startHold(g, n, 'ptr', 'g');
          else if (S.keyHold && S.ct - S.keyHold.at < 0.6) startHold(g, n, 'key', 'g');
        }
      }
    }
    /* holds */
    if (S.hold) updateHold(g, dt);
    /* misses */
    for (i = 0; i < S.notes.length; i++) {
      n = S.notes[i];
      if (n.T > S.ct) break;
      if (n.state) continue;
      if (S.ct > n.T + WIN.o) {
        if (n.type === 'gold') { n.state = 4; decline(g, n); }
        else miss(g, n, 'MISS');
        if (S.phase !== 'play') return;
      }
    }
    if (S.cresc && S.cresc.active && S.ct > S.cresc.end + 0.3) { S.cresc.active = false; }
    /* end of piece */
    if (S.ct > pc.end + 0.9 && !S.hold) {
      var left = S.notes.some(function (x) { return !x.state; });
      if (!left) endPiece(g);
    }
  }

  function tickFx(dt) {
    var i;
    for (i = S.flung.length - 1; i >= 0; i--) { var f = S.flung[i]; f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.t > 0.4) S.flung.splice(i, 1); }
    for (i = S.joinFx.length - 1; i >= 0; i--) { S.joinFx[i].t += dt; if (S.joinFx[i].t > 1.4) S.joinFx.splice(i, 1); }
    for (i = S.dropFx.length - 1; i >= 0; i--) { S.dropFx[i].t += dt; if (S.dropFx[i].t > 1.2) S.dropFx.splice(i, 1); }
    for (i = 0; i < S.motes.length; i++) { var mt = S.motes[i]; mt.y -= mt.v * dt; if (mt.y < -4) { mt.y = H + 4; mt.x = Math.random() * W; } }
  }

  function setJudge(str, col, sub) { S.judge = { str: str, col: col, sub: sub || '', t: 0.7, max: 0.7 }; }

  function refreshPlayers(g) {
    var before = S.inP;
    S.inP = countIn();
    if (S.inP > before) {
      for (var i = before; i < S.inP; i++) {
        var P = PLAYERS[i];
        S.joinFx.push({ i: i, t: 0 });
        g.fx.burst(P.seat[0], P.seat[1] - 8, P.col, 16, 160, 2.6, 0.6);
        g.fx.ring(P.seat[0], P.seat[1] - 8, P.col, 44, 0.5);
      }
      snd.join(S.inP);
    }
  }

  function hit(g, n, diff, grade) {
    n.state = 1;
    var base = grade === 'p' ? 100 : grade === 'g' ? 70 : 40;
    var mul = S.inP * (n.cres ? 3 : 1);
    var pts = base * mul;
    g.addScore(pts);
    S.pk.hit++; S.pk.n++; S.tot.hit++; S.tot.n++;
    if (grade === 'p') { S.pk.perfect++; S.tot.perfect++; } else if (grade === 'g') S.pk.good++; else S.pk.ok++;
    S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
    S.energy++;
    S.ens = Math.min(100, S.ens + (grade === 'p' ? 4 : grade === 'g' ? 3 : 2));
    refreshPlayers(g);
    var col = n.cres ? GOLD : DCOL[n.d];
    setJudge(grade === 'p' ? 'PERFECT' : grade === 'g' ? 'GOOD' : 'OK', grade === 'p' ? '#ffffff' : col, '+' + pts + (diff < -0.02 ? '  early' : diff > 0.02 && grade !== 'p' ? '  late' : ''));
    g.fx.burst(CX, CY, col, grade === 'p' ? 18 : 10, grade === 'p' ? 260 : 180, 3, 0.5);
    g.fx.ring(CX, CY, col, grade === 'p' ? 70 : 54, 0.32);
    if (grade === 'p' && S.streak % 10 === 0) g.fx.text(CX, CY - 128, S.streak + ' in a row!', GOLD, 18);
    S.flung.push({ x: CX, y: CY, vx: DX[n.d] * 900, vy: DY[n.d] * 900, d: n.d, t: 0, col: col });
    flick(n.d);
    snd.stroke(n, grade);
    if (n.cres && S.cresc) S.cresc.hits++;
  }

  function flick(d) { S.baton.fx = DX[d]; S.baton.fy = DY[d]; S.baton.fl = 1; }

  function miss(g, n, why) {
    n.state = 2;
    S.pk.miss++; S.pk.n++; S.tot.n++;
    S.streak = 0;
    var dmg = missDamage() * (n.cres ? 1.5 : 1);
    S.ens -= dmg;
    S.wob = Math.min(1, S.wob + 0.8);
    var was = S.inP;
    if (was > 1) { S.energy = PLAYERS[was - 2].thr; S.inP = countIn(); S.dropFx.push({ i: was - 1, t: 0 }); }
    else S.energy = 0;
    setJudge(why, '#ff6b8b');
    g.fx.shake(5, 0.2);
    g.fx.flash('#3a0820', 0.18);
    snd.sour();
    g.buzz(30);
    if (S.ens <= 0) {
      S.ens = 0; S.phase = 'dead'; S.deadT = 0; S.failWhy = 'ens';
      snd.collapse();
      g.fx.shake(10, 0.5);
      for (var i = 0; i < PLAYERS.length; i++) g.fx.burst(PLAYERS[i].seat[0], PLAYERS[i].seat[1], '#6b7399', 8, 120, 2, 0.6);
    }
  }

  function accept(g, n) {
    n.state = 1;
    var z = n.gate;
    S.notes = S.notes.filter(function (x) { return x.zone !== z || x.cres; });
    S.pc.hard.forEach(function (h) { if (h.zone === z) S.notes.push(h); });
    S.notes.sort(function (a, b) { return a.T - b.T; });
    var zl = S.pc.hard.filter(function (h) { return h.zone === z; });
    S.cresc = { active: true, start: zl[0].T, end: zl[zl.length - 1].T, hits: 0, total: zl.length };
    setJudge('CRESCENDO!', GOLD, 'x3 points');
    g.fx.burst(CX, CY, GOLD, 30, 320, 3.4, 0.8);
    g.fx.flash(GOLD, 0.16);
    g.fx.shake(4, 0.2);
    flick(0);
    snd.gold();
    S.took = (S.took || 0) + 1;
  }
  function decline(g, n) {
    setJudge('PLAYING SAFE', '#9aa3c7');
    S.notes.forEach(function (x) { if (x.zone === n.gate && !x.cres) x.calm = true; });
  }

  function endPiece(g) {
    var pk = S.pk, acc = pk.n ? Math.round(pk.hit / pk.n * 100) : 100, goal = S.pc.spec.goal;
    S.pieces = Math.max(S.pieces, S.idx);
    if (acc < goal) {
      S.failWhy = 'acc'; S.failAcc = acc;
      S.phase = 'dead'; S.deadT = 0;
      snd.collapse();
      return;
    }
    S.pieces = S.idx + 1;
    var bonus = acc * 10 * Math.min(S.idx + 1, 10);
    g.addScore(bonus);
    var rate = acc >= 97 ? 'BRAVISSIMO!' : acc >= 88 ? 'BRAVO!' : acc >= goal + 8 ? 'WELL PLAYED' : 'JUST MADE IT';
    S.resultCard = { acc: acc, goal: goal, bonus: bonus, rate: rate, perfect: pk.perfect, n: pk.n, name: S.pc.spec.name };
    S.phase = 'result'; S.phaseT = 0;
    TA.sfx('win');
    g.fx.flash(S.pc.spec.acc, 0.12);
    for (var i = 0; i < 4; i++) g.fx.spray(60 + i * 93, H, [GOLD, '#F472B6', '#35D9F2', '#A3E635'][i], 10, -Math.PI / 2, 0.5, 480, 420);
  }

  function nextAfterResult(g) {
    var spec = S.pc.spec;
    if (spec.final) {
      g.addScore(5000);
      S.phase = 'ovation'; S.phaseT = 0; S.won = true;
      g.fx.flash(GOLD, 0.3);
      snd.applause(0); snd.applause(0.3); TA.sfx('win');
      return;
    }
    startPiece(g, S.idx + 1);
  }

  function finish(g, how) {
    var acc = S.tot.n ? Math.round(S.tot.hit / S.tot.n * 100) : 0;
    var stats = [['Pieces', S.pieces], ['Accuracy', acc + '%'], ['Best streak', S.bestStreak]];
    var name = S.pc.spec.name, msg, title;
    if (how === 'win') { title = 'Concert complete!'; msg = 'You conducted all six pieces of today\'s concert. Standing ovation.'; }
    else if (S.failWhy === 'acc') { title = 'Curtain falls'; msg = name + ' needed ' + S.pc.spec.goal + '% accuracy; you played ' + S.failAcc + '%.'; }
    else { title = 'Out of tune'; msg = 'The orchestra lost the beat in ' + name + '. Hits win ensemble back.'; }
    if (S.won && how !== 'win') msg = 'Symphony done, then ' + msg.charAt(0).toLowerCase() + msg.slice(1);
    S.phase = 'over';
    g.over({ title: title, message: msg, stats: stats, delay: 500 });
  }

  /* ---------- holds ---------- */
  function startHold(g, n, src, grade) {
    n.state = 3;
    S.hold = { n: n, src: src, ox: g.ptr.x, oy: g.ptr.y, on: 0, tick: 0, tip: { x: CX, y: CY }, grade: grade, lastU: 0 };
    setJudge('HOLD', HOLD_COL, 'trace the line');
    g.fx.ring(CX, CY, HOLD_COL, 60, 0.4);
    snd.holdTick(0);
  }
  function updateHold(g, dt) {
    var h = S.hold, n = h.n, u = (S.ct - n.T) / n.dur;
    var guide = pathAt(n.path, u);
    if (h.src === 'ptr') { h.tip.x = CX + (g.ptr.x - h.ox); h.tip.y = CY + (g.ptr.y - h.oy); }
    else { h.tip.x += (CX + guide.x - h.tip.x) * Math.min(1, dt * 14); h.tip.y += (CY + guide.y - h.tip.y) * Math.min(1, dt * 14); }
    var held = h.src === 'ptr' ? g.ptr.down : !!S.keyHold;
    var d = Math.hypot(h.tip.x - CX - guide.x, h.tip.y - CY - guide.y);
    h.close = held && d < 52;
    if (h.close) {
      h.on += dt;
      h.tick += dt;
      if (h.tick > 0.12) {
        h.tick = 0;
        var pts = 8 * S.inP; g.addScore(pts);
        g.fx.burst(CX + guide.x, CY + guide.y, HOLD_COL, 3, 90, 2.4, 0.4);
      }
      if (Math.floor(u * 4) !== Math.floor(h.lastU * 4)) snd.holdTick(u);
    }
    h.lastU = u;
    if (u >= 1 || !held) {
      var frac = C(h.on / n.dur, 0, 1);
      S.hold = null;
      if (h.src === 'ptr') S.sw.active = false;
      if (frac >= 0.55) {
        n.state = 1;
        var bonus = Math.round(160 * frac) * S.inP;
        g.addScore(bonus);
        S.pk.hit++; S.pk.n++; S.tot.hit++; S.tot.n++;
        if (frac > 0.9) { S.pk.perfect++; S.tot.perfect++; } else S.pk.good++;
        S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); S.energy++;
        S.ens = Math.min(100, S.ens + 6);
        refreshPlayers(g);
        setJudge(frac > 0.9 ? 'SMOOTH!' : 'HELD', frac > 0.9 ? '#ffffff' : HOLD_COL, '+' + bonus);
        var end = pathAt(n.path, 1);
        g.fx.burst(CX + end.x, CY + end.y, HOLD_COL, 20, 240, 3, 0.6);
        g.fx.ring(CX + end.x, CY + end.y, '#ffffff', 50, 0.4);
        TA.sfx('combo', 4);
      } else miss(g, n, u < 1 ? 'LET GO' : 'LOST THE LINE');
    }
  }

  /* ---------- input ---------- */
  function swipe(g, dir, src) {
    if (S.phase !== 'play' || S.hold) return;
    var t = S.ct - (src === 'ptr' ? 0.03 : 0), best = null, bestD = 9, wrong = null, wrongD = 9;
    for (var i = 0; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.T - t > WIN.o) break;
      if (n.state || n.type === 'hold') continue;
      var df = t - n.T, ad = Math.abs(df);
      if (ad > WIN.o) continue;
      if (n.d === dir) { if (ad < bestD) { best = n; bestD = ad; } }
      else if (ad < wrongD && n.type !== 'gold') { wrong = n; wrongD = ad; }
    }
    if (best) {
      if (best.type === 'gold') { accept(g, best); return; }
      var df2 = t - best.T, grade = bestD <= WIN.p ? 'p' : bestD <= WIN.g ? 'g' : 'o';
      hit(g, best, df2, grade);
      if (S.tutorLeft > 0) S.tutorLeft--;
      return;
    }
    if (wrong && wrongD <= WIN.g) { miss(g, wrong, 'WRONG WAY'); flick(dir); return; }
    /* a stroke with nothing there: a soft swish, no penalty */
    flick(dir);
    TA.tone({ noise: true, f: 1800, f2: 600, d: 0.08, v: 0.04 });
    var soon = S.notes.some(function (x) { return !x.state && x.T - S.ct > 0 && x.T - S.ct < 0.45; });
    if (soon && S.strayT <= 0) { setJudge('TOO EARLY', '#9aa3c7'); S.strayT = 0.5; }
  }

  function holdHeadNear() {
    for (var i = 0; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.T - S.ct > WIN.o) break;
      if (!n.state && n.type === 'hold' && Math.abs(S.ct - n.T) <= WIN.o) return n;
    }
    return null;
  }
  function pressHold(g, src) {
    var n = holdHeadNear();
    if (!n || S.hold) return false;
    var ad = Math.abs(S.ct - n.T);
    startHold(g, n, src, ad <= WIN.p ? 'p' : 'g');
    return true;
  }

  function skipCard(g) {
    if (S.phase === 'card' && S.phaseT > 0.7) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25);
    else if (S.phase === 'result' && S.phaseT > 1.0) nextAfterResult(g);
  }

  var KEYDIR = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    if (NODRAW || !S) return;
    var acc = S.pc.spec.acc, t = clock;
    /* hall */
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#080A12'); bg.addColorStop(0.55, '#111522'); bg.addColorStop(1, '#0b0d18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var cresc = S.cresc && S.cresc.active && S.ct > S.cresc.start - 1 && S.ct < S.cresc.end + 0.3;
    glow(ctx, CX, 120, 260, cresc ? GOLD : acc, cresc ? 0.32 : 0.16 + S.beatPulse * 0.05);
    /* proscenium arches */
    ctx.lineWidth = 2;
    for (var a = 0; a < 3; a++) {
      ctx.strokeStyle = hexA(a === 1 ? acc : '#4D8DFF', 0.1 + a * 0.03);
      ctx.beginPath(); ctx.ellipse(CX, 236, 230 - a * 22, 210 - a * 24, 0, Math.PI, TAU); ctx.stroke();
    }
    /* spotlights */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var s = 0; s < 3; s++) {
      var sx = 60 + s * 140, sw = Math.sin(t * 0.6 + s * 2) * 40, sc = s === 1 ? acc : '#4D8DFF';
      var lg = ctx.createLinearGradient(sx, 0, sx + sw, 230);
      lg.addColorStop(0, hexA(sc, 0.16)); lg.addColorStop(1, hexA(sc, 0));
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(sx - 8, 0); ctx.lineTo(sx + 8, 0); ctx.lineTo(sx + sw + 60, 230); ctx.lineTo(sx + sw - 60, 230); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* dust motes */
    for (var i = 0; i < S.motes.length; i++) {
      var mt = S.motes[i];
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 2 + mt.ph);
      ctx.fillStyle = i % 3 ? '#9fb4ff' : acc;
      ctx.beginPath(); ctx.arc(mt.x + Math.sin(t + mt.ph) * 6, mt.y, mt.s, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* risers */
    ctx.strokeStyle = 'rgba(141,160,255,0.14)'; ctx.lineWidth = 1.5;
    [[130, 150], [160, 178], [196, 212]].forEach(function (r) { ctx.beginPath(); ctx.ellipse(CX, r[0] - 40, 186, r[1] - r[0] + 70, 0, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke(); });
    var wob = S.wob;
    ctx.save();
    if (wob > 0.01) { ctx.translate(CX, CY); ctx.rotate(Math.sin(t * 11) * wob * 0.018); ctx.translate(-CX, -CY); }
    drawOrchestra(g, ctx);
    drawFloor(ctx);
    drawRing(g, ctx);
    drawCallout(ctx);
    drawNotes(g, ctx);
    drawBaton(ctx);
    ctx.restore();
    drawAudience(ctx);
  }

  function beatPhase() {
    if (!S || !S.pc || S.phase !== 'play') return clock * 1.5 % 1;
    var b = beatAtTime(S.ct); return b - Math.floor(b);
  }

  function drawOrchestra(g, ctx) {
    var ph = beatPhase(), bob = Math.pow(1 - ph, 3), un = S.pc ? unlocked() : 6;
    for (var i = 0; i < PLAYERS.length; i++) {
      var P = PLAYERS[i], x = P.seat[0], y = P.seat[1];
      var on = i < S.inP && S.phase !== 'card', lock = i >= un;
      var sway = S.wob * Math.sin(clock * 9 + i * 1.7) * 4;
      var col = on ? P.col : lock ? '#1e2236' : '#3a4266';
      x += sway;
      var by = on ? -bob * 3 : 0;
      if (on) glow(ctx, x, y - 6, 46, P.col, 0.35 + bob * 0.25);
      /* chair */
      ctx.fillStyle = on ? hexA(P.col, 0.18) : 'rgba(40,46,74,0.4)';
      TA.rrect(ctx, x - 14, y + 6, 28, 7, 3); ctx.fill();
      /* body */
      ctx.save();
      ctx.translate(x, y + by);
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = col; ctx.fillStyle = on ? '#10142a' : '#0c0f1c';
      ctx.beginPath(); ctx.moveTo(-10, 8); ctx.quadraticCurveTo(-11, -10, 0, -12); ctx.quadraticCurveTo(11, -10, 10, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -20, 7, 0, TAU); ctx.fill(); ctx.stroke();
      if (on) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-2.5, -21, 1.2, 0, TAU); ctx.arc(2.5, -21, 1.2, 0, TAU); ctx.fill(); }
      drawInstrument(ctx, P.id, col, on, ph);
      ctx.restore();
      if (lock) TA.text(ctx, '?', x, y - 20, 11, '#3a4266', 'center', '800');
    }
    /* who just joined / dropped */
    for (i = 0; i < S.joinFx.length; i++) {
      var J = S.joinFx[i], Q = PLAYERS[J.i], a = C((1.4 - J.t) / 0.4, 0, 1);
      ctx.globalAlpha = a;
      TA.text(ctx, Q.name + ' IN', Q.seat[0], Q.seat[1] - 40 - J.t * 14, 11, Q.col, 'center', '900');
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < S.dropFx.length; i++) {
      var D = S.dropFx[i], R = PLAYERS[D.i];
      ctx.globalAlpha = C((1.2 - D.t) / 0.4, 0, 1);
      TA.text(ctx, R.name + ' LOST', R.seat[0], R.seat[1] - 40 + D.t * 8, 10.5, '#ff8fab', 'center', '800');
      ctx.globalAlpha = 1;
    }
  }

  function drawInstrument(ctx, id, col, on, ph) {
    var mv = on ? Math.sin(clock * 8) : 0;
    ctx.strokeStyle = col; ctx.lineWidth = 2.2;
    if (id === 'drum') {
      ctx.fillStyle = on ? hexA(col, 0.25) : '#121628';
      [-16, 16].forEach(function (dx) { ctx.beginPath(); ctx.ellipse(dx, 12, 11, 5, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(dx - 11, 12); ctx.quadraticCurveTo(dx, 30, dx + 11, 12); ctx.stroke(); });
      var lift = on ? Math.pow(1 - ph, 4) * 8 : 0;
      ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-15, 6 - lift); ctx.moveTo(7, -4); ctx.lineTo(15, 6 - (on ? Math.pow(ph, 4) * 8 : 0)); ctx.stroke();
    } else if (id === 'cello') {
      ctx.fillStyle = on ? hexA(col, 0.22) : '#121628';
      ctx.beginPath(); ctx.ellipse(14, 6, 7, 10, 0.15, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(9, -26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2 + mv * 5, 0); ctx.lineTo(24 + mv * 5, 6); ctx.stroke();
    } else if (id === 'violin') {
      ctx.fillStyle = on ? hexA(col, 0.22) : '#121628';
      ctx.beginPath(); ctx.ellipse(-9, -10, 6, 3.6, -0.6, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14 + mv * 4, -22); ctx.lineTo(6 + mv * 4, -2); ctx.stroke();
    } else if (id === 'horn') {
      ctx.beginPath(); ctx.arc(12, -2, 7, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, -6); ctx.quadraticCurveTo(26, -10, 27, -16 - (on ? mv * 1.5 : 0)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(2, -16); ctx.stroke();
    } else if (id === 'harp') {
      ctx.beginPath(); ctx.moveTo(14, 12); ctx.lineTo(14, -28); ctx.quadraticCurveTo(24, -22, 26, -6); ctx.lineTo(14, 12); ctx.stroke();
      ctx.lineWidth = 1; for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(14, -20 + k * 9); ctx.lineTo(18 + k * 2 + (on ? Math.sin(clock * 14 + k) * 1.2 : 0), -16 + k * 9); ctx.stroke(); }
    } else if (id === 'flute') {
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(24, -12 + mv); ctx.stroke();
      if (on) for (var q = 0; q < 2; q++) { var nt = (clock * 0.8 + q * 0.5) % 1; ctx.globalAlpha = 1 - nt; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(26 + nt * 6, -16 - nt * 22, 2.2, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    }
  }

  function drawFloor(ctx) {
    /* lanes */
    ctx.save();
    ctx.setLineDash([4, 10]); ctx.lineWidth = 2;
    for (var d = 0; d < 4; d++) {
      ctx.strokeStyle = hexA(DCOL[d], 0.13);
      ctx.beginPath(); ctx.moveTo(CX - DX[d] * DIST, CY - DY[d] * DIST); ctx.lineTo(CX - DX[d] * (RING + 8), CY - DY[d] * (RING + 8)); ctx.stroke();
    }
    ctx.restore();
    /* beat ripples */
    var p = S.beatPulse;
    if (S.phase === 'play') {
      ctx.strokeStyle = hexA(S.pc.spec.acc, 0.35 * p); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(CX, CY, 60 + (1 - p) * 70, 60 + (1 - p) * 70, 0, 0, TAU); ctx.stroke();
    }
  }

  function drawRing(g, ctx) {
    var p = S.beatPulse, r = RING + p * 4, acc = S.pc.spec.acc;
    glow(ctx, CX, CY, 92, acc, 0.22 + p * 0.2);
    ctx.fillStyle = 'rgba(8,10,18,0.75)'; ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.55 + p * 0.45; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CX, CY, r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    /* direction ticks */
    for (var d = 0; d < 4; d++) {
      ctx.fillStyle = hexA(DCOL[d], 0.65);
      ctx.save(); ctx.translate(CX + DX[d] * (r + 9), CY + DY[d] * (r + 9)); ctx.rotate(d * Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    /* ensemble meter: an arc around the ring */
    var e = C(S.ens / 100, 0, 1), ec = e > 0.6 ? '#A3E635' : e > 0.3 ? GOLD : '#F472B6';
    ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.arc(CX, CY, 62, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    ctx.strokeStyle = ec;
    if (e > 0.005) { ctx.beginPath(); ctx.arc(CX, CY, 62, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * e); ctx.stroke(); }
    ctx.lineCap = 'butt';
    if (e < 0.3 && S.phase === 'play') { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 10); TA.text(ctx, 'ENSEMBLE LOW', CX, CY + 82, 10.5, '#F472B6', 'center', '900'); ctx.globalAlpha = 1; }
    /* players / multiplier under the ring */
    var cres = S.cresc && S.cresc.active && S.ct >= S.cresc.start - 0.3;
    TA.text(ctx, 'x' + (S.inP * (cres ? 3 : 1)), CX, CY + 66, 13, cres ? GOLD : '#dfe6ff', 'center', '900');
    /* count-in */
    if (S.phase === 'play' && S.ct < 0) {
      var beatsLeft = Math.ceil(-S.ct / (60 / S.pc.spec.bpm));
      TA.text(ctx, String(beatsLeft), CX, CY, 30, '#ffffff', 'center', '900');
    }
  }

  function noteXY(n) {
    var rem = n.T - S.ct, f = rem / S.pc.approach;
    if (n.type === 'hold') return { x: CX - n.hx * DIST * f, y: CY - n.hy * DIST * f, f: f };
    return { x: CX - DX[n.d] * DIST * f, y: CY - DY[n.d] * DIST * f, f: f };
  }

  function drawArrow(ctx, x, y, s, d, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(d * Math.PI / 2);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, -s * 0.05); ctx.lineTo(s * 0.34, -s * 0.05); ctx.lineTo(s * 0.34, s * 0.8);
    ctx.lineTo(-s * 0.34, s * 0.8); ctx.lineTo(-s * 0.34, -s * 0.05); ctx.lineTo(-s * 0.85, -s * 0.05); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawNotes(g, ctx) {
    if (S.phase !== 'play' && S.phase !== 'dead') return;
    var A = S.pc.approach, i, n;
    /* hold lines first */
    for (i = 0; i < S.notes.length; i++) {
      n = S.notes[i];
      if (n.type !== 'hold' || n.T - S.ct > A + 0.2) continue;
      if (n.state === 1 || n.state === 2) continue;
      var act = S.hold && S.hold.n === n, pre = act ? 1 : C(1 - (n.T - S.ct) / A, 0.15, 0.8);
      drawHoldPath(ctx, n, act ? (S.ct - n.T) / n.dur : 0, pre, act);
    }
    for (i = S.notes.length - 1; i >= 0; i--) {
      n = S.notes[i];
      var rem = n.T - S.ct;
      if (rem > A || n.state === 1 || n.state === 3) continue;
      if (n.state === 2 && rem < -0.5) continue;
      if (n.state === 4 && rem < -0.4) continue;
      var p = noteXY(n), fade = rem < 0 ? C(1 + rem / 0.35, 0, 1) : C((A - rem) / 0.18, 0, 1);
      if (n.state === 2) fade *= 0.5;
      ctx.globalAlpha = fade;
      if (n.type === 'hold') {
        glow(ctx, p.x, p.y, 40, HOLD_COL, 0.6);
        ctx.fillStyle = '#140f2a'; ctx.strokeStyle = HOLD_COL; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 21, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = '#d9ccff'; ctx.beginPath(); ctx.arc(p.x, p.y, 13 + Math.sin(clock * 8) * 1.5, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, TAU); ctx.fill();
        TA.text(ctx, 'HOLD', p.x, p.y - 32, 10, '#d9ccff', 'center', '900');
      } else if (n.type === 'gold') {
        glow(ctx, p.x, p.y, 54, GOLD, 0.8);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(clock * 1.5);
        ctx.fillStyle = '#2a1f06'; ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
        ctx.beginPath();
        for (var k = 0; k < 10; k++) { var rr = k % 2 ? 13 : 27, aa = k / 10 * TAU - Math.PI / 2; if (k) ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); else ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
        ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
        drawArrow(ctx, p.x, p.y, 11, 0, '#fff6d6');
        if (n.state === 0) TA.text(ctx, 'CRESCENDO? SWIPE UP', p.x, p.y + 42, 11, GOLD, 'center', '900');
      } else {
        var col = n.cres ? GOLD : DCOL[n.d], s = 22 + (rem < 0.25 && rem > -0.1 ? 2 : 0);
        /* trail */
        ctx.strokeStyle = hexA(col, 0.35); ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - DX[n.d] * 34, p.y - DY[n.d] * 34); ctx.stroke(); ctx.lineCap = 'butt';
        glow(ctx, p.x, p.y, 40, col, 0.55);
        ctx.fillStyle = '#0d1020'; ctx.strokeStyle = col; ctx.lineWidth = 3;
        TA.rrect(ctx, p.x - s, p.y - s, s * 2, s * 2, 11); ctx.fill(); ctx.stroke();
        drawArrow(ctx, p.x, p.y, 13, n.d, n.state === 2 ? '#6b7399' : col);
        if (n.calm) { ctx.globalAlpha = fade * 0.5; ctx.strokeStyle = '#9aa3c7'; ctx.lineWidth = 1; TA.rrect(ctx, p.x - s - 4, p.y - s - 4, s * 2 + 8, s * 2 + 8, 13); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
    /* struck notes fly off the way you swiped */
    for (i = 0; i < S.flung.length; i++) {
      var f = S.flung[i];
      ctx.globalAlpha = C(1 - f.t / 0.4, 0, 1);
      ctx.strokeStyle = f.col; ctx.lineWidth = 3;
      TA.rrect(ctx, f.x - 18, f.y - 18, 36, 36, 9); ctx.stroke();
      drawArrow(ctx, f.x, f.y, 10, f.d, f.col);
      ctx.globalAlpha = 1;
    }
    /* tutor: a ghost finger for the very first arrows */
    if (S.tutor && S.tutorLeft > 0 && S.idx === 0) {
      var nx = null;
      for (i = 0; i < S.notes.length; i++) if (!S.notes[i].state) { nx = S.notes[i]; break; }
      if (nx && nx.T - S.ct < A && nx.type === 'tap') {
        var u = (clock * 1.2) % 1, gx = CX + 70 + DX[nx.d] * (u * 60 - 30), gy = CY + 110 + DY[nx.d] * (u * 60 - 30);
        ctx.globalAlpha = 0.85 * Math.sin(u * Math.PI);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(gx, gy, 11, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gx, gy, 18, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
        TA.text(ctx, 'SWIPE ' + DNAME[nx.d] + ' as it hits the ring', CX, CY + 170, 14, DCOL[nx.d], 'center', '900');
      }
    }
  }

  function drawHoldPath(ctx, n, u, a, act) {
    var P = n.path, pts = P.pts;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = a * 0.5; ctx.strokeStyle = HOLD_COL; ctx.lineWidth = 26;
    ctx.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) ctx.lineTo(CX + pts[i].x, CY + pts[i].y); else ctx.moveTo(CX + pts[i].x, CY + pts[i].y); } ctx.stroke();
    ctx.globalAlpha = a; ctx.strokeStyle = '#d9ccff'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -clock * 40;
    ctx.stroke(); ctx.setLineDash([]);
    var e = pts[pts.length - 1];
    ctx.fillStyle = HOLD_COL; ctx.beginPath(); ctx.arc(CX + e.x, CY + e.y, 9, 0, TAU); ctx.fill();
    if (act) {
      /* the done part glows bright */
      var dn = Math.max(1, Math.round(C(u, 0, 1) * (pts.length - 1)));
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
      ctx.beginPath(); for (i = 0; i <= dn; i++) { if (i) ctx.lineTo(CX + pts[i].x, CY + pts[i].y); else ctx.moveTo(CX + pts[i].x, CY + pts[i].y); } ctx.stroke();
      var gp = pathAt(P, u), h = S.hold;
      glow(ctx, CX + gp.x, CY + gp.y, 50, h.close ? '#ffffff' : '#F472B6', 0.8);
      ctx.fillStyle = h.close ? '#ffffff' : '#F472B6';
      ctx.beginPath(); ctx.arc(CX + gp.x, CY + gp.y, 13, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(CX + gp.x, CY + gp.y, 52, 0, TAU); ctx.stroke();
      if (!h.close) TA.text(ctx, 'FOLLOW THE LIGHT', CX + gp.x, CY + gp.y - 30, 11, '#F472B6', 'center', '900');
    }
    ctx.restore();
  }

  function drawBaton(ctx) {
    var h = S.hold, tx, ty;
    if (h) { tx = h.tip.x; ty = h.tip.y; }
    else {
      var fl = S.baton.fl, rest = { x: CX + 20, y: CY - 26 };
      tx = rest.x + S.baton.fx * 34 * fl; ty = rest.y + S.baton.fy * 34 * fl;
    }
    var hx = CX + 34, hy = CY + 34;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#c9b48a'; ctx.beginPath(); ctx.arc(hx, hy, 5, 0, TAU); ctx.fill();
    glow(ctx, tx, ty, 20, '#ffffff', 0.9);
    ctx.restore();
  }

  function drawAudience(ctx) {
    var ex = S.inP >= 4 && S.phase === 'play' ? 1 : S.phase === 'result' || S.phase === 'ovation' ? 2 : 0;
    ctx.fillStyle = '#05060c';
    ctx.fillRect(0, H - 22, W, 22);
    for (var i = 0; i < 15; i++) {
      var x = 14 + i * 27 + (i % 2) * 6, jump = ex ? Math.max(0, Math.sin(clock * (ex === 2 ? 9 : 5) + i * 1.3)) * (ex === 2 ? 7 : 3) : 0;
      ctx.beginPath(); ctx.arc(x, H - 26 - jump + (i % 3) * 2, 10, 0, TAU); ctx.fill();
      if (ex === 2 && i % 3 === 0) { ctx.fillRect(x - 12, H - 52 - jump, 3, 18); ctx.fillRect(x + 9, H - 52 - jump, 3, 18); }
    }
  }

  function drawCallout(ctx) {
    if (!S.callout) return;
    var c = S.callout, tip = TIPS[c.key], al = C(c.t / 0.2, 0, 1) * C((3.6 - c.t) / 0.4, 0, 1);
    var y0 = 164 + (1 - TA.ease(c.t * 4)) * 12;
    ctx.globalAlpha = al * 0.95;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 22, y0, W - 44, 56, 12); ctx.fill();
    ctx.strokeStyle = tip.col; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, tip.t, W / 2, y0 + 14, 13.5, tip.col, 'center', '900');
    wrap(ctx, tip.s, W / 2, y0 + 32, W - 70, 15, 12, '#dfe6ff');
    ctx.globalAlpha = 1;
  }

  function wrap(ctx, str, x, y, maxW, lh, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', '600');
    return y + lines.length * lh;
  }

  function drawTop(g, ctx) {
    if (NODRAW || !S) return;
    var sp = S.pc.spec;
    /* top bar */
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fillRect(0, 0, W, 48);
    var label = S.idx < PIECES.length ? 'PIECE ' + (S.idx + 1) + ' OF 6' : 'ENCORE';
    TA.text(ctx, label, 12, 13, 10.5, '#9aa3c7', 'left', '800');
    TA.text(ctx, sp.name.toUpperCase(), 12, 31, 15, sp.acc, 'left', '900');
    var pk = S.pk, acc = pk.n ? Math.round(pk.hit / pk.n * 100) : null;
    TA.text(ctx, 'GOAL ' + sp.goal + '%', W - 12, 13, 10.5, '#9aa3c7', 'right', '800');
    TA.text(ctx, acc == null ? '—' : acc + '%', W - 12, 31, 17, acc == null ? '#dfe6ff' : acc >= sp.goal ? '#A3E635' : '#F472B6', 'right', '900');
    var bpm = Math.round(S.pc.clk.bpmAt(Math.max(0, beatAtTime(S.ct))));
    TA.text(ctx, '\u2669 = ' + bpm, W / 2 + 50, 31, 11, '#9aa3c7', 'center', '800');
    /* piece progress, crescendo zones in gold */
    var pr = C(S.ct / S.pc.end, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, 46, W, 3);
    S.pc.zones.forEach(function (z) {
      var a = S.pc.clk.t(z.a * sp.meter) / S.pc.end, b = S.pc.clk.t(z.b * sp.meter) / S.pc.end;
      ctx.fillStyle = hexA(GOLD, 0.45); ctx.fillRect(a * W, 46, (b - a) * W, 3);
    });
    ctx.fillStyle = sp.acc; ctx.fillRect(0, 46, pr * W, 3);
    /* judgement */
    if (S.judge && S.phase === 'play') {
      var j = S.judge, age = 1 - j.t / j.max, sc = age < 0.15 ? 0.8 + age / 0.15 * 0.3 : 1.1 - Math.min(0.1, age - 0.15);
      ctx.globalAlpha = C(j.t / 0.25, 0, 1);
      TA.text(ctx, j.str, CX, CY - 92, Math.round(24 * sc), j.col, 'center', '900');
      if (j.sub) TA.text(ctx, j.sub, CX, CY - 70, 12, '#dfe6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.cresc && S.cresc.active && S.ct >= S.cresc.start - 0.4 && S.ct <= S.cresc.end + 0.2) {
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(clock * 12);
      TA.text(ctx, 'CRESCENDO  x3', CX, 236, 16, GOLD, 'center', '900');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'card') drawCard(ctx, g);
    if (S.phase === 'result') drawResult(ctx);
    if (S.phase === 'ovation') drawOvation(ctx);
    if (S.phase === 'dead') {
      ctx.fillStyle = 'rgba(4,5,12,' + C(S.deadT, 0, 0.6) + ')'; ctx.fillRect(0, 0, W, H);
      TA.text(ctx, S.failWhy === 'acc' ? 'NOT QUITE' : 'OUT OF TUNE', CX, 300, 30, '#F472B6', 'center', '900');
    }
  }

  function drawRoad(ctx, y) {
    var x0 = 70, step = 52;
    for (var i = 0; i < 6; i++) {
      var x = x0 + i * step, done = i < S.idx, cur = i === S.idx, c = PIECES[i].acc;
      if (i < 5) { ctx.strokeStyle = done ? c : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 10, y); ctx.lineTo(x + step - 10, y); ctx.stroke(); }
      ctx.fillStyle = done ? c : cur ? '#ffffff' : 'rgba(255,255,255,0.12)';
      if (i === 5) {
        ctx.beginPath(); for (var k = 0; k < 10; k++) { var rr = k % 2 ? 5 : 12, aa = k / 10 * TAU - Math.PI / 2; if (k) ctx.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); else ctx.moveTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(x, y, cur ? 10 : 7, 0, TAU); ctx.fill(); }
      if (cur) { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 16 + Math.sin(clock * 6) * 2, 0, TAU); ctx.stroke(); }
      TA.text(ctx, i === 5 ? 'FINALE' : String(i + 1), x, y + 26, 10.5, done || cur ? '#ffffff' : '#7a84ad', 'center', '800');
    }
  }

  function drawCard(ctx, g) {
    var t = S.phaseT, a = g.begun ? C(t * 3, 0, 1) * C((S.cardDur - t) / 0.3, 0, 1) : 1, sp = S.pc.spec;
    ctx.fillStyle = 'rgba(4,5,12,' + (0.8 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var slide = (1 - TA.ease(t * 2.5)) * 30;
    TA.text(ctx, S.idx < PIECES.length ? 'PIECE ' + (S.idx + 1) + ' OF 6' : 'ENCORE ' + sp.encore, CX, 214 - slide, 14, '#dfe6ff', 'center', '800');
    TA.text(ctx, sp.name.toUpperCase(), CX, 250, sp.name.length > 14 ? 27 : 34, sp.acc, 'center', '900');
    TA.text(ctx, 'Goal: ' + sp.goal + '% accuracy', CX, 288, 16, '#ffffff', 'center', '800');
    var news = S.idx < PIECES.length ? NEWS[S.idx] : 'Faster every encore. How long can you keep it?';
    wrap(ctx, news, CX, 318, W - 80, 17, 13, '#c9d6ff');
    if (S.idx < PIECES.length) {
      drawRoad(ctx, 392);
      var nu = unlocked(), prev = S.idx ? PIECES[S.idx - 1].players : 1;
      if (nu > prev) TA.text(ctx, 'New player' + (nu - prev > 1 ? 's' : '') + ': ' + PLAYERS.slice(prev, nu).map(function (p) { return p.name; }).join(', '), CX, 456, 12.5, PLAYERS[nu - 1].col, 'center', '800');
    }
    if (S.idx === 0) TA.text(ctx, 'Hits in a row bring the players in.', CX, 480, 12, '#9aa3c7', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function drawResult(ctx) {
    var r = S.resultCard, t = S.phaseT, a = C(t * 3, 0, 1) * C((3.2 - t) / 0.3, 0, 1);
    ctx.fillStyle = 'rgba(4,5,12,' + (0.74 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var s = 1 + Math.max(0, 0.3 - t) * 1.6;
    TA.text(ctx, r.name.toUpperCase() + ' COMPLETE', CX, 210, 15, '#dfe6ff', 'center', '800');
    TA.text(ctx, r.rate, CX, 250, Math.round(36 * s), GOLD, 'center', '900');
    TA.text(ctx, r.acc + '% accuracy', CX, 292, 20, '#A3E635', 'center', '900');
    TA.text(ctx, 'goal ' + r.goal + '%  \u00b7  ' + r.perfect + ' perfect of ' + r.n, CX, 318, 12.5, '#c9d6ff', 'center', '700');
    TA.text(ctx, '+' + r.bonus + ' accuracy bonus', CX, 346, 14, '#ffffff', 'center', '800');
    if (S.idx < PIECES.length - 1) TA.text(ctx, 'Next: ' + PIECES[S.idx + 1].name, CX, 384, 13, PIECES[S.idx + 1].acc, 'center', '800');
    else if (S.idx === PIECES.length - 1) TA.text(ctx, 'That was the final piece!', CX, 384, 13, GOLD, 'center', '800');
    ctx.globalAlpha = 1;
  }

  function drawOvation(ctx) {
    var t = S.phaseT, a = C(t * 2, 0, 1) * C((4.6 - t) / 0.4, 0, 1);
    ctx.fillStyle = 'rgba(4,5,12,' + (0.5 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var s = 1 + Math.max(0, 0.4 - t) * 1.5;
    TA.text(ctx, 'STANDING OVATION', CX, 230, Math.round(30 * s), GOLD, 'center', '900');
    TA.text(ctx, 'You conducted the Neon Symphony.', CX, 266, 15, '#ffffff', 'center', '800');
    TA.text(ctx, '+5000', CX, 298, 18, '#A3E635', 'center', '900');
    TA.text(ctx, S.mode === 'daily' ? "That's today's concert." : 'The crowd wants encores. Here they come.', CX, 326, 13, '#c9d6ff', 'center', '700');
    ctx.globalAlpha = 1;
  }

  /* ---------- debug hook (tests only) ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__baton = function () { return S; };
    window.__batonGen = { jump: function (i) { startPiece(TA.current, i); }, PIECES: PIECES, makePiece: makePiece, verifyPiece: verifyPiece, encoreSpec: encoreSpec, pathAt: pathAt, WIN: WIN, CX: CX, CY: CY };
  }

  TA.run({
    slug: 'baton-beat', width: W, height: H, maxScale: 1.25,
    coachIn: 'pill',
    waitAt: 0.86,
    waitForInput: true,
    waitText: 'Touch the game to raise the baton',
    coach: 'Phone: swipe the way each arrow points as it reaches the ring. Keys: arrow keys or WASD, hold Space on hold notes.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Six pieces and the Neon Symphony, then encores that keep getting faster.' },
      { id: 'daily', label: "Today's run", hint: "Today's concert: the same six pieces for everyone today. Your best for today is kept." }
    ],
    seedSalt: 58,
    setup: function (g) { S = S || {}; S.mode = g.mode; newRun(g); S.mode = g.mode; },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) tickFx(dt); },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (S.phase === 'card' || S.phase === 'result') { skipCard(g); return; }
      if (S.phase !== 'play') return;
      S.sw = { active: true, ax: p.x, ay: p.y, last: -1, lastAt: -9, downAt: S.ct };
      pressHold(g, 'ptr');
    },
    move: function (g, p) {
      var sw = S.sw;
      if (!sw.active || S.phase !== 'play') return;
      if (S.hold && S.hold.src === 'ptr') return;
      var dx = p.x - sw.ax, dy = p.y - sw.ay, adx = Math.abs(dx), ady = Math.abs(dy), mx = Math.max(adx, ady);
      var first = sw.last === -1;
      if (mx < (first ? 22 : 30)) return;
      var dir = adx > ady ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      if (dir === sw.last) { sw.ax = p.x; sw.ay = p.y; return; }
      if (!first && (Math.max(adx, ady) < Math.min(adx, ady) * 1.6 || S.ct - sw.lastAt < 0.09)) return;
      sw.last = dir; sw.lastAt = S.ct; sw.ax = p.x; sw.ay = p.y;
      swipe(g, dir, 'ptr');
    },
    up: function (g) { S.sw.active = false; },
    key: function (g, k) {
      if (S.phase === 'card' || S.phase === 'result') { if (k === 'Space' || k === 'Enter' || KEYDIR[k] != null) skipCard(g); return; }
      if (S.phase !== 'play') return;
      S.input = 'keys';
      if (k === 'Space' || KEYDIR[k] != null) {
        S.keyHold = { code: k, at: S.ct };
        if (pressHold(g, 'key')) return;
      }
      if (KEYDIR[k] != null) swipe(g, KEYDIR[k], 'key');
    },
    keyup: function (g, k) { if (S.keyHold && S.keyHold.code === k) S.keyHold = null; },
    onPause: function () { if (S) { S.sw.active = false; S.keyHold = null; } }
  });
})();
