/* Pulse Copy — call and response. A steady beat runs the whole time. On the
   call bar a glowing pad plays a short rhythm (synthesized live with TA.tone,
   no files) and the notes light up on the beat grid. On the next bar it is
   your turn: tap the same rhythm back on the pad. Every hit is judged
   Perfect, Good or Miss against the beat grid, and when the bar ends the grid
   slides into the "Last bar" strip, which shows a ghost of your taps against
   the target so you can see whether you rushed or dragged.
   Patterns grow from quarter notes to eighths, rests, syncopation, two pads,
   sixteenths and two-bar calls. Every pattern is generated from rhythm cells
   on the 16-step grid and only kept when its notes are far enough apart to
   be tapped at that pattern's tempo; the debug proof re-checks whole runs
   with an independent validator and a ghost player that taps through the
   real judging code.
   Endless: faster and longer until three failed bars.
   Today's run: the same 12 patterns for everyone today.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var PERF = 0.045, GOOD = 0.095;          // judge windows (seconds either side)
  var GAP_PAD = 0.14, GAP_ANY = 0.12;      // generator: same pad / any two notes
  var V_PAD = 0.135, V_ANY = 0.115;        // independent validator limits
  var LIVES = 3, DAILY_N = 12, STRAY_OK = 1, PRACTICE = 2;
  var BG = '#080A12', BG2 = '#111522', VIOLET = '#8B5CF6', LILAC = '#B9A2FF', BLUE = '#4D8DFF', CYAN = '#35D9F2',
    PINK = '#F472B6', LIME = '#A3E635', GOLD = '#FFD166', GREY = '#7C84A6', INK = '#E6EAFF';
  var PADCOL = { C: LILAC, L: PINK, R: CYAN };
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  /* rhythm cells: one beat = 4 sixteenth steps */
  var CELL = { q: 'x...', r: '....', e: 'x.x.', o: '..x.', d: 'x..x', a: 'xx..', b: '..xx', c: 'x.xx', f: 'xxx.' };
  var HALVES = ['x..x..x.', '..x...x.', 'x..x....', 'x.....x.', '..x..x..'];
  var HALVES16 = ['x..x..x.', '...x..x.', 'x..x.x..', '.x..x...'];
  var TIERS = [
    { name: 'Quarter notes', sub: 'Tap on the beat', cells: { q: 6, r: 1 }, pads: 1, min: 2, max: 4, start: true, guide: true },
    { name: 'Eighths', sub: 'Two notes in one beat', cells: { q: 4, e: 3, r: 1 }, pads: 1, min: 3, max: 6, start: true, guide: true },
    { name: 'Rests', sub: 'Leave the gaps empty', cells: { q: 3, e: 3, r: 3, o: 1 }, pads: 1, min: 3, max: 6 },
    { name: 'Syncopation', sub: 'Notes between the beats', cells: { q: 2, e: 2, r: 2, o: 3 }, halves: 0.4, pads: 1, min: 3, max: 7 },
    { name: 'Two pads', sub: 'Pink on the left, cyan on the right', cells: { q: 4, e: 3, r: 2 }, pads: 2, min: 3, max: 6 },
    { name: 'Cross talk', sub: 'Syncopation on two pads', cells: { q: 2, e: 3, r: 2, o: 3 }, halves: 0.35, pads: 2, min: 4, max: 7 },
    { name: 'Sixteenths', sub: 'Half time, quick pairs', cells: { q: 2, e: 2, r: 2, o: 1, d: 2, a: 2, b: 1 }, halves: 0.25, half16: true, pads: 1, min: 4, max: 8, cap: 100 },
    { name: 'Rolls', sub: 'Quick notes across both pads', cells: { q: 1, e: 2, r: 2, o: 2, d: 2, a: 2, b: 2, c: 1, f: 1 }, halves: 0.2, half16: true, pads: 2, min: 5, max: 9, cap: 118 },
    { name: 'Long calls', sub: 'Two bars to remember', cells: { q: 3, e: 3, r: 3, o: 3 }, halves: 0.35, pads: 0, min: 6, max: 12, bars: 2 }
  ];
  var TIER_AT = [0, 2, 4, 6, 9, 12, 15, 18, 22];
  var DAILY = [[0, 86], [1, 88], [1, 92], [2, 94], [3, 96], [4, 98], [2, 104], [5, 104], [6, 100], [7, 106], [8, 108], [8, 112]];
  var ROOTS = [0, 5, 3, 7, 8, 5, 10, 7];

  function bpmAt(passed) { return Math.min(156, Math.round(84 + 2.5 * passed)); }
  function tierAt(passed) { var t = 0; for (var i = 0; i < TIER_AT.length; i++) if (passed >= TIER_AT[i]) t = i; return t; }
  function mult(c) { return c >= 30 ? 4 : c >= 16 ? 3 : c >= 6 ? 2 : 1; }

  /* ---------- pattern generator ---------- */
  function pickW(rng, w) {
    var tot = 0, k;
    for (k in w) tot += w[k];
    var x = rng() * tot;
    for (k in w) { x -= w[k]; if (x < 0) return k; }
    return k;
  }
  function genHalf(rng, T) {
    if (T.halves && rng() < T.halves) return rng.pick(T.half16 && rng() < 0.5 ? HALVES16 : HALVES);
    return CELL[pickW(rng, T.cells)] + CELL[pickW(rng, T.cells)];
  }
  function count(str) { var n = 0; for (var i = 0; i < str.length; i++) if (str[i] === 'x') n++; return n; }
  /* spec = { ti, bpm, nb, pads, notes:[{s, pad, p}] } */
  function genSpec(rng, ti, bpm, prevKey, grow) {
    var T = TIERS[ti], gmin = T.min + (T.bars ? Math.min(3, grow || 0) : 0), gmax = T.max + (T.bars ? Math.min(5, grow || 0) : 0);
    if (T.cap) bpm = Math.min(bpm, T.cap);
    var nb = T.bars || 1, sx = 15 / bpm; // seconds per sixteenth step
    for (var tries = 0; tries < 80; tries++) {
      var str = genHalf(rng, T) + genHalf(rng, T);
      if (nb === 2) str += rng() < 0.5 ? str.slice(0, 8) + genHalf(rng, T) : genHalf(rng, T) + str.slice(8);
      if (T.start && str[0] !== 'x') continue;
      var n = count(str);
      if (n < gmin || n > gmax) continue;
      if (nb === 2 && str.slice(0, 16) === str.slice(16)) continue;
      var pads = T.pads || (rng() < 0.6 ? 2 : 1);
      var notes = [], last = { C: -9, L: -9, R: -9 }, run = { C: 0, L: 0, R: 0 }, lastAny = -9, prevPad = rng() < 0.5 ? 'L' : 'R', ok = true;
      var pw = { C: rng.int(0, 3), L: rng.int(0, 3), R: rng.int(1, 4) };
      for (var s = 0; s < str.length && ok; s++) {
        if (str[s] !== 'x') continue;
        var t = s * sx, pad = 'C';
        if (t - lastAny < GAP_ANY - 1e-9) { ok = false; break; }
        if (pads === 2) {
          var fast = notes.length && t - lastAny < 0.2;
          pad = notes.length ? (rng() < (fast ? 0.7 : 0.45) ? (prevPad === 'L' ? 'R' : 'L') : prevPad) : prevPad;
          if (t - last[pad] < GAP_PAD - 1e-9) pad = pad === 'L' ? 'R' : 'L';
        }
        if (t - last[pad] < GAP_PAD - 1e-9) { ok = false; break; }
        run[pad] = t - last[pad] < 0.2 ? run[pad] + 1 : 1;
        if (run[pad] > 3) { ok = false; break; } // at most three quick notes in a row on one pad
        pw[pad] = C(pw[pad] + rng.pick([-2, -1, -1, 1, 1, 2, 0]), 0, 7);
        notes.push({ s: s, pad: pad, p: pw[pad] });
        last[pad] = t; lastAny = t; prevPad = pad;
      }
      if (!ok) continue;
      if (pads === 2) {
        var hasL = notes.some(function (x) { return x.pad === 'L'; }), hasR = notes.some(function (x) { return x.pad === 'R'; });
        if (!hasL || !hasR) continue;
      }
      var key = notes.map(function (x) { return x.s + x.pad; }).join(',');
      if (key === prevKey) continue;
      return { ti: ti, bpm: bpm, nb: nb, pads: pads, notes: notes, key: key };
    }
    // fallback that is always playable: four quarter notes on one pad
    var fb = [0, 4, 8, 12].map(function (s, i) { return { s: s, pad: 'C', p: [0, 2, 4, 2][i] }; });
    return { ti: ti, bpm: bpm, nb: 1, pads: 1, notes: fb, key: 'fallback', fallback: true };
  }

  /* ---------- run state ---------- */
  var S = null;
  var STUB = { addScore: function () {}, stat: function () {}, sfx: function () {}, buzz: function () {}, over: function () {}, fx: { burst: function () {}, ring: function () {}, text: function () {}, shake: function () {}, flash: function () {}, spray: function () {}, hitstop: function () {} } };

  function newRun(g, demo) {
    var seed = Math.floor(g.rng() * 4294967296);
    S = {
      rng: TA.rng(seed), seed: seed, daily: g.mode === 'daily', demo: !!demo, silent: false,
      rounds: [], ev: [], ei: 0, jr: 0, T: 0, frameMs: 0, aoff: null,
      lives: LIVES, practice: 0, passed: 0, played: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, stray: 0,
      flawless: 0, maxBpm: 0, review: null, lastBanner: -1, seenTier: {}, padHit: { C: 0, L: 0, R: 0 }, padGlow: { C: 0, L: 0, R: 0 },
      split: 0, dead: false, finished: false, deadT: 0, overSent: false, specs: null, listen: 0, beatPulse: 0,
      verdict: null, danger: 0, auto: demo ? TA.rng(77) : null, autoDone: {}, offs: []
    };
    if (S.daily) {
      S.specs = [];
      var prev = '';
      for (var i = 0; i < DAILY_N; i++) { var sp = genSpec(S.rng, DAILY[i][0], DAILY[i][1], prev); prev = sp.key; S.specs.push(sp); }
    }
    var firstBpm = S.daily ? S.specs[0].bpm : bpmAt(0), bar = 240 / firstBpm, beat = bar / 4;
    S.T = -bar - 0.45;
    for (var b = 0; b < 4; b++) S.ev.push({ t: -bar + b * beat, k: 'count', acc: b === 0, n: 4 - b });
    addRound();
    if (!demo) { g.stat('bar', 1); g.stat('lives', LIVES); }
  }
  function nextSpec() {
    var k = S.rounds.length, prev = k ? S.rounds[k - 1].key : '';
    if (S.specs) return S.specs[k] || null;
    var ti = tierAt(S.passed), bpm = bpmAt(S.passed);
    // past the top tier, long calls come more often and hold more notes
    if (ti >= 8 && S.rng() > Math.min(0.8, 0.45 + 0.012 * (S.passed - 22))) ti = S.rng.int(3, 7);
    return genSpec(S.rng, ti, bpm, prev, Math.floor(Math.max(0, S.passed - 28) / 4));
  }
  function addRound() {
    var sp = nextSpec();
    if (!sp) return null;
    var k = S.rounds.length, prev = S.rounds[k - 1];
    var bar = 240 / sp.bpm, st = bar / 16, t0 = prev ? prev.re : 0;
    var r = {
      k: k, ti: sp.ti, bpm: sp.bpm, nb: sp.nb, pads: sp.pads, key: sp.key, bar: bar, st: st, slots: 16 * sp.nb,
      t0: t0, rs: t0 + sp.nb * bar, re: t0 + 2 * sp.nb * bar, root: ROOTS[k % ROOTS.length],
      notes: sp.notes.map(function (n) { return { s: n.s, pad: n.pad, p: n.p, ct: t0 + n.s * st, t: t0 + sp.nb * bar + n.s * st, res: null, d: 0 }; }),
      taps: [], misses: 0, strays: 0, done: false, pass: false
    };
    S.rounds.push(r);
    // sound events: beat clicks, offbeat hats, bass, and the call notes
    for (var b = 0; b < 8 * sp.nb; b++) {
      var tb = t0 + b * bar / 4, resp = b >= 4 * sp.nb;
      S.ev.push({ t: tb, k: 'click', acc: b % 4 === 0, resp: resp });
      if (b % 4 === 0) S.ev.push({ t: tb, k: 'bass', root: r.root, resp: resp });
      S.ev.push({ t: tb + bar / 8, k: 'hat', resp: resp });
    }
    r.notes.forEach(function (n) { S.ev.push({ t: n.ct, k: 'note', pad: n.pad, p: n.p }); });
    S.ev.sort(function (a, b) { return a.t - b.t; });
    return r;
  }
  function roundAt(T) {
    for (var i = S.rounds.length - 1; i >= 0; i--) if (T >= S.rounds[i].t0) return S.rounds[i];
    return S.rounds[0];
  }
  function judgeRoundAt(T) {
    for (var i = S.jr; i < S.rounds.length; i++) {
      var r = S.rounds[i];
      if (!r.done && T >= r.rs - GOOD && T <= r.re + GOOD) return r;
    }
    return null;
  }

  /* ---------- sound ---------- */
  function snd(o) { if (!S.demo && !S.silent) TA.tone(o); }
  function padSound(pad, p, at, v) {
    at = at || 0; v = v == null ? 1 : v;
    var f;
    if (pad === 'L') {
      f = TA.note(p, 196);
      snd({ f: f, f2: f * 0.5, d: 0.24, type: 'sine', v: 0.5 * v, at: at });
      snd({ f: f, d: 0.12, type: 'triangle', v: 0.2 * v, at: at });
      snd({ noise: true, f: 900, f2: 200, d: 0.04, v: 0.1 * v, at: at });
    } else if (pad === 'R') {
      f = TA.note(p, 523);
      snd({ f: f, d: 0.2, type: 'triangle', v: 0.26 * v, at: at });
      snd({ f: f * 2, d: 0.05, type: 'square', v: 0.05 * v, at: at });
      snd({ noise: true, f: 5000, hp: true, d: 0.03, v: 0.06 * v, at: at });
    } else {
      f = TA.note(p, 330);
      snd({ f: f, d: 0.24, type: 'triangle', v: 0.3 * v, at: at });
      snd({ f: f * 2, d: 0.1, type: 'sine', v: 0.12 * v, at: at });
      snd({ f: f * 0.5, d: 0.08, type: 'sine', v: 0.16 * v, at: at });
    }
  }
  function playEv(e, at) {
    if (e.k === 'count') { snd({ f: e.acc ? 1760 : 1320, d: 0.04, type: 'square', v: 0.08, at: at }); return; }
    if (e.k === 'click') {
      if (e.resp) snd({ f: e.acc ? 1250 : 980, d: 0.03, type: 'triangle', v: e.acc ? 0.12 : 0.08, at: at });
      else snd({ f: e.acc ? 2100 : 1600, d: 0.025, type: 'square', v: e.acc ? 0.06 : 0.04, at: at });
      snd({ noise: true, f: 6500, hp: true, d: 0.015, v: 0.03, at: at });
      return;
    }
    if (e.k === 'hat') { snd({ noise: true, f: 8000, hp: true, d: 0.025, v: e.resp ? 0.035 : 0.025, at: at }); return; }
    if (e.k === 'bass') { var f = 55 * Math.pow(2, e.root / 12); snd({ f: f * 2, d: 0.45, type: 'sine', v: 0.22, at: at }); snd({ f: f * 4, d: 0.18, type: 'triangle', v: 0.05, at: at }); return; }
    if (e.k === 'note') padSound(e.pad, e.p, at, 1);
  }
  function schedule() {
    var ac = null;
    if (!S.demo && !S.silent && !S.dead) { try { ac = TA.isMuted() ? null : TA.audioContext(); } catch (er) { ac = null; } }
    if (ac) {
      var raw = ac.currentTime - S.T;
      if (S.aoff == null || Math.abs(raw - S.aoff) > 0.06) S.aoff = raw;
      else S.aoff += (raw - S.aoff) * 0.03;
    }
    var look = S.T + 0.12;
    while (S.ei < S.ev.length && S.ev[S.ei].t <= look) {
      var e = S.ev[S.ei++];
      if (!ac || e.t < S.T - 0.02) continue;
      var at = e.t + S.aoff - ac.currentTime;
      if (at < -0.015) continue;
      playEv(e, Math.max(0, at));
    }
    if (S.ei > 400) { S.ev.splice(0, S.ei); S.ei = 0; }
  }

  /* ---------- geometry ---------- */
  var GX0 = 44, GX1 = 356, GY = 198, GH = 124, CALLY = 238, YOUY = 292;
  var RX0 = 44, RX1 = 356, RY = 66, RH = 74, RTY = 98, RYY = 122;
  function padPos(pad, split) {
    split = split == null ? S.split : split;
    var y = 500;
    if (pad === 'L') return { x: TA.lerp(200, 106, split), y: y, r: TA.lerp(98, 82, split) };
    if (pad === 'R') return { x: TA.lerp(200, 294, split), y: y, r: TA.lerp(98, 82, split) };
    return { x: 200, y: y, r: 98 };
  }
  function laneOff(pad, pads, k) { return pads === 2 ? (pad === 'L' ? -k : k) : 0; }

  /* ---------- judging ---------- */
  function textAt(g, r, t, str, col, y) {
    var x = GX0 + C((t - r.rs) / (r.re - r.rs), -0.03, 1.03) * (GX1 - GX0);
    g.fx.text(C(x, 40, 360), y || YOUY - 30, str, col, 13);
  }
  function tap(g, pad, T) {
    if (!S || S.dead || S.finished) return;
    var r = judgeRoundAt(T), cur = roundAt(T);
    var pads = (r || cur).pads;
    if (pads === 1) pad = 'C';
    else if (pad === 'C') return;
    S.padHit[pad] = 1;
    var pp = padPos(pad);
    if (!r) {
      // tapping along during the call: just a soft echo, no penalty
      padSound(pad, 2, 0, 0.35);
      S.listen = 1;
      g.fx.ring(pp.x, pp.y, 'rgba(185,162,255,0.6)', pp.r * 0.8, 0.3);
      return;
    }
    var hit = null, other = null;
    for (var i = 0; i < r.notes.length; i++) {
      var n = r.notes[i];
      if (n.res || Math.abs(T - n.t) > GOOD) continue;
      if (n.pad === pad) { hit = n; break; }
      if (!other) other = n;
    }
    if (!hit) {
      r.strays++; S.stray++;
      r.taps.push({ t: T, pad: pad, res: 'stray' });
      snd({ f: 150, f2: 90, d: 0.1, type: 'square', v: 0.1 });
      textAt(g, r, T, other ? 'Wrong pad' : 'Extra', PINK);
      g.fx.burst(pp.x, pp.y, PINK, 6, 120, 2.5, 0.35);
      return;
    }
    var d = T - hit.t, ad = Math.abs(d);
    hit.res = ad <= PERF ? 'perfect' : 'good'; hit.d = d;
    r.taps.push({ t: T, pad: pad, res: hit.res, n: hit });
    if (!S.demo) S.offs.push(d);
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
    var m = mult(S.combo), pts = (hit.res === 'perfect' ? 100 : 50) * m;
    if (hit.res === 'perfect') S.perfect++; else S.good++;
    if (!S.demo) g.addScore(pts);
    padSound(pad, hit.p, 0, 1);
    var col = hit.res === 'perfect' ? GOLD : CYAN;
    S.padGlow[pad] = 1;
    g.fx.burst(pp.x, pp.y - pp.r * 0.2, col, hit.res === 'perfect' ? 14 : 8, 200, 3, 0.45);
    g.fx.ring(pp.x, pp.y, col, pp.r + 18, 0.3);
    textAt(g, r, T, hit.res === 'perfect' ? 'Perfect' : (d < 0 ? 'Good · early' : 'Good · late'), col);
    if (m > 1 && (S.combo === 6 || S.combo === 16 || S.combo === 30)) {
      g.fx.text(200, 352, 'x' + m + ' multiplier', GOLD, 18); g.sfx('combo', m * 2);
    }
  }
  function judgeTick(g, T) {
    for (var i = S.jr; i < S.rounds.length; i++) {
      var r = S.rounds[i];
      if (r.done) continue;
      if (T < r.rs - GOOD) break;
      for (var j = 0; j < r.notes.length; j++) {
        var n = r.notes[j];
        if (!n.res && T > n.t + GOOD) {
          n.res = 'miss'; r.misses++; S.miss++; S.combo = 0;
          textAt(g, r, n.t, 'Miss', PINK);
          if (!S.demo) g.sfx('miss');
        }
      }
      if (T > r.re + GOOD + 0.01) finishRound(g, r);
    }
    while (S.jr < S.rounds.length && S.rounds[S.jr].done) S.jr++;
  }
  function finishRound(g, r) {
    r.done = true; S.played++;
    S.maxBpm = Math.max(S.maxBpm, r.bpm);
    r.pass = r.misses === 0 && r.strays <= STRAY_OK;
    var perfects = r.notes.filter(function (n) { return n.res === 'perfect'; }).length;
    var flaw = r.pass && perfects === r.notes.length && r.strays === 0;
    var offs = r.notes.filter(function (n) { return n.res && n.res !== 'miss'; }).map(function (n) { return n.d; });
    var avg = offs.length ? offs.reduce(function (a, b) { return a + b; }, 0) / offs.length : 0;
    S.review = { r: r, t: 0, avg: avg, flaw: flaw, n: offs.length };
    if (r.pass) {
      S.passed++;
      var bonus = 40 * r.notes.length * (1 + Math.floor(r.ti / 2)) * (flaw ? 2 : 1);
      if (flaw) S.flawless++;
      if (!S.demo) {
        g.addScore(bonus);
        g.fx.text(200, 352, (flaw ? 'Flawless +' : 'Clean +') + bonus, flaw ? GOLD : LIME, 20);
        g.fx.ring(200, RY + RH / 2, flaw ? GOLD : LIME, 200, 0.5);
        if (flaw) g.fx.flash(GOLD, 0.12);
        g.sfx(flaw ? 'power' : 'coin', 4);
      }
      S.verdict = { txt: flaw ? 'FLAWLESS' : 'CLEAN', col: flaw ? GOLD : LIME, t: 0 };
    } else if (!S.daily && !S.demo && S.perfect + S.good === 0 && S.practice < PRACTICE) {
      /* Endless: until the player has hit a single note, a failed bar is a
         practice bar and costs no life, so a newcomer learns the turn-taking
         (listen, then copy) before the run can be lost */
      S.practice++;
      S.verdict = { txt: 'PRACTICE', col: CYAN, t: 0 };
      g.sfx('miss');
      g.fx.text(200, 352, 'No life lost · tap it back after the next call', CYAN, 15);
    } else {
      S.lives--;
      S.verdict = { txt: 'FAILED', col: PINK, t: 0 };
      if (!S.demo) {
        g.stat('lives', Math.max(0, S.lives));
        g.sfx('hurt'); g.buzz(80);
        g.fx.shake(7, 0.3); g.fx.flash(PINK, 0.18);
        g.fx.text(200, 352, r.misses ? 'Bar failed · ' + r.misses + ' missed' : 'Bar failed · extra taps', PINK, 18);
      }
      if (S.lives <= 0 && !S.demo) { S.dead = true; S.deadT = 0; }
    }
    if (S.daily && S.played >= DAILY_N && !S.dead) { S.finished = true; S.deadT = 0; }
    if (!S.demo) g.stat('bar', Math.min(S.played + 1, S.daily ? DAILY_N : 9999));
  }

  /* ---------- per frame ---------- */
  function advance(g, dt) {
    S.T += dt;
    S.frameMs = performance.now();
    var last = S.rounds[S.rounds.length - 1];
    if (last && S.T >= last.rs - 0.3 && !S.dead) addRound();
    judgeTick(g, S.T);
  }
  function visuals(g, dt) {
    var r = roundAt(S.T), want = r.pads === 2 ? 1 : 0;
    if (S.T > r.t0 - 0.4) {
      var nx = S.rounds[r.k + 1];
      if (nx && S.T > r.re - 0.35) want = nx.pads === 2 ? 1 : 0;
    }
    S.split += (want - S.split) * Math.min(1, dt * 9);
    ['C', 'L', 'R'].forEach(function (p) { S.padHit[p] = Math.max(0, S.padHit[p] - dt * 5); S.padGlow[p] = Math.max(0, S.padGlow[p] - dt * 4); });
    S.listen = Math.max(0, S.listen - dt * 1.2);
    if (S.review) S.review.t += dt;
    if (S.verdict) S.verdict.t += dt;
    var beat = (S.T - r.t0) / (r.bar / 4);
    S.beatPulse = S.T < 0 ? Math.pow(1 - ((S.T + 100 * r.bar) / (r.bar / 4)) % 1, 3) : Math.pow(1 - (beat - Math.floor(beat)), 3);
    S.danger = !S.daily && S.lives === 1 ? Math.min(1, S.danger + dt * 2) : Math.max(0, S.danger - dt * 2);
    // banner when a call starts
    if (S.T >= r.t0 - 0.05 && S.lastBanner !== r.k && S.T >= -0.05) {
      S.lastBanner = r.k;
      var T = TIERS[r.ti], isNew = !S.seenTier[r.ti];
      S.seenTier[r.ti] = true;
      S.banner = { k: r.k, isNew: isNew && r.k > 0, name: T.name, sub: T.sub };
      if (!S.demo && r.k > 0) g.sfx(isNew ? 'whoosh' : 'tick');
    }
  }
  function nowT() { return S.T + C((performance.now() - S.frameMs) / 1000, 0, 0.05); }

  /* demo on the start screen: plays itself, silently */
  function demoPlay(g) {
    var r = judgeRoundAt(S.T);
    if (!r) return;
    r.notes.forEach(function (n, i) {
      var id = r.k + ':' + i;
      if (S.autoDone[id] == null) S.autoDone[id] = (S.auto() - 0.5) * 0.06;
      if (S.autoDone[id] !== true && S.T >= n.t + S.autoDone[id]) { S.autoDone[id] = true; tap(g, n.pad, S.T); }
    });
  }

  /* ---------- drawing ---------- */
  function heart(ctx, x, y, s, col, fill) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 16, s / 16);
    ctx.beginPath();
    ctx.moveTo(0, 6); ctx.bezierCurveTo(-14, -3, -8, -14, 0, -7); ctx.bezierCurveTo(8, -14, 14, -3, 0, 6);
    ctx.closePath();
    if (fill) { ctx.fillStyle = col; ctx.fill(); }
    ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
    ctx.restore();
  }
  function noteDot(ctx, x, y, col, rad, hollow, a) {
    ctx.save(); ctx.globalAlpha = a == null ? 1 : a;
    if (!hollow) TA.glow(ctx, x, y, rad * 3, col, 0.35);
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832);
    if (hollow) { ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke(); }
    else { ctx.fillStyle = col; ctx.fill(); }
    ctx.restore();
  }
  function cross(ctx, x, y, s, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke();
    ctx.restore();
  }
  function gridLines(ctx, x0, x1, y0, y1, slots, litBeat) {
    var w = x1 - x0;
    for (var s = 0; s <= slots; s++) {
      var x = x0 + s / slots * w, bar = s % 16 === 0, beat = s % 4 === 0, e8 = s % 2 === 0;
      ctx.strokeStyle = bar ? 'rgba(185,162,255,0.55)' : beat ? (litBeat === s / 4 ? 'rgba(230,234,255,0.7)' : 'rgba(150,160,220,0.32)') : e8 ? 'rgba(120,130,200,0.16)' : 'rgba(120,130,200,0.07)';
      ctx.lineWidth = bar ? 2 : beat ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
    }
  }
  function draw(g, ctx) {
    if (!S) return;
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, BG2); bg.addColorStop(1, BG);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // soft beat bloom behind the pads
    TA.glow(ctx, 200, 500, 230, VIOLET, 0.08 + 0.1 * S.beatPulse);
    // dotted floor
    ctx.fillStyle = 'rgba(120,130,200,0.12)';
    for (var yy = 380; yy < H; yy += 26) for (var xx = 13; xx < W; xx += 26) ctx.fillRect(xx, yy, 2, 2);
    drawHud(g, ctx);
    drawReview(ctx);
    drawGrid(ctx);
    drawPads(ctx);
  }
  function drawHud(g, ctx) {
    for (var i = 0; i < LIVES; i++) heart(ctx, 26 + i * 24, 30, 15, PINK, i < S.lives);
    var shown = S.dead || S.finished ? Math.max(1, S.played) : S.played + 1;
    var label = S.daily ? 'PATTERN ' + Math.min(shown, DAILY_N) + ' / ' + DAILY_N : 'PATTERN ' + shown;
    if (S.demo) label = 'DEMO';
    TA.text(ctx, label, 200, 24, 13, INK, 'center', '800');
    var m = mult(S.combo);
    TA.text(ctx, S.combo > 1 ? S.combo + ' combo' + (m > 1 ? '  ·  x' + m : '') : 'combo builds x2 x3 x4', 200, 42, 11, m > 1 ? GOLD : GREY, 'center', '700');
    var r = roundAt(S.T);
    TA.text(ctx, r.bpm + ' BPM', 374, 24, 13, CYAN, 'right', '800');
    // metronome light
    ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * S.beatPulse;
    ctx.fillStyle = S.T >= r.rs ? LIME : LILAC;
    ctx.beginPath(); ctx.arc(368, 42, 4, 0, 6.2832); ctx.fill(); ctx.restore();
    TA.text(ctx, 'beat', 358, 42, 10, GREY, 'right', '700');
  }
  function drawReview(ctx) {
    TA.rrect(ctx, 20, RY, 360, RH, 12);
    ctx.fillStyle = 'rgba(17,21,34,0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    TA.text(ctx, 'LAST BAR', 30, RY + 13, 10, GREY, 'left', '800');
    var rv = S.review;
    if (!rv) { TA.text(ctx, 'Your taps show up here against the target', 200, RY + 44, 12, 'rgba(160,168,210,0.7)', 'center', '600'); return; }
    var r = rv.r, a = C(rv.t / 0.25, 0, 1), slide = 1 - TA.ease(rv.t / 0.35);
    ctx.save();
    TA.rrect(ctx, 20, RY, 360, RH, 12); ctx.clip();
    ctx.globalAlpha = a; ctx.translate(0, slide * 60);
    var v = S.verdict;
    if (v) TA.text(ctx, v.txt, 370, RY + 13, 11, v.col, 'right', '900');
    if (rv.n) {
      var ms = Math.round(rv.avg * 1000), txt = Math.abs(ms) <= 8 ? 'right on the beat' : 'avg ' + Math.abs(ms) + ' ms ' + (ms < 0 ? 'early' : 'late');
      TA.text(ctx, txt, 200, RY + 13, 10, 'rgba(200,206,240,0.8)', 'center', '700');
    }
    gridLines(ctx, RX0, RX1, RTY - 10, RYY + 9, r.slots, -1);
    var len = r.re - r.rs, w = RX1 - RX0;
    TA.text(ctx, 'call', RX0 - 6, RTY, 9, GREY, 'right', '700');
    TA.text(ctx, 'you', RX0 - 6, RYY, 9, GREY, 'right', '700');
    r.notes.forEach(function (n) {
      var x = RX0 + n.s / r.slots * w, y = RTY + laneOff(n.pad, r.pads, 4);
      var col = n.res === 'miss' ? PINK : PADCOL[n.pad];
      noteDot(ctx, x, y, col, 4, n.res === 'miss', 1);
    });
    r.taps.forEach(function (tp) {
      var x = RX0 + C((tp.t - r.rs) / len, -0.04, 1.04) * w, y = RYY + laneOff(tp.pad, r.pads, 4);
      if (tp.res === 'stray') { cross(ctx, x, y, 4, PINK); return; }
      var col = tp.res === 'perfect' ? GOLD : CYAN;
      var nx = RX0 + tp.n.s / r.slots * w;
      ctx.strokeStyle = col; ctx.globalAlpha = a * 0.5; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(nx, RTY + laneOff(tp.pad, r.pads, 4) + 4); ctx.lineTo(x, y - 4); ctx.stroke();
      ctx.globalAlpha = a;
      noteDot(ctx, x, y, col, 4, false, 1);
    });
    r.notes.forEach(function (n) { if (n.res === 'miss') cross(ctx, RX0 + n.s / r.slots * w, RYY + laneOff(n.pad, r.pads, 4), 4, PINK); });
    ctx.restore();
  }
  function drawGrid(ctx) {
    var r = roundAt(S.T), T = S.T, phase = T < 0 ? 'count' : T < r.rs ? 'call' : 'resp';
    var w = GX1 - GX0, len = r.rs - r.t0, start = phase === 'resp' ? r.rs : r.t0;
    var frac = phase === 'count' ? C((T + r.bar) / r.bar, 0, 1) : C((T - start) / len, 0, 1);
    var tier = TIERS[r.ti];
    // phase label
    var col = phase === 'resp' ? LIME : phase === 'call' ? LILAC : GOLD;
    var big = phase === 'resp' ? 'YOUR TURN' : phase === 'call' ? 'LISTEN' : 'GET READY';
    if (phase === 'call' && T > r.rs - r.bar / 4) big = 'YOUR TURN NEXT';
    if (S.dead || S.finished) { big = S.dead ? 'OUT OF LIVES' : 'ALL 12 DONE'; col = S.dead ? PINK : GOLD; phase = 'end'; }
    TA.text(ctx, big, 200, 164, phase === 'call' && big.length > 8 ? 20 : 24, col, 'center', '900');
    var bn = S.banner && S.banner.k === r.k ? S.banner : null, sub;
    if (phase === 'end') sub = S.passed + ' bars copied';
    else if (phase === 'count') sub = S.demo ? 'Watch the call, then copy it' : 'Watch the call, then tap it back';
    else if (bn && bn.isNew && phase === 'call') sub = 'NEW · ' + bn.name + ': ' + bn.sub;
    else sub = tier.name + (r.nb === 2 && !tier.bars ? ' · two bars' : '') + (r.pads === 2 && tier.pads !== 2 ? ' · two pads' : '');
    TA.text(ctx, sub, 200, 186, 12, bn && bn.isNew && phase === 'call' ? GOLD : 'rgba(200,206,240,0.78)', 'center', '700');
    // panel
    TA.rrect(ctx, 20, GY, 360, GH, 14);
    ctx.fillStyle = 'rgba(17,21,34,0.95)'; ctx.fill();
    ctx.strokeStyle = phase === 'resp' ? 'rgba(163,230,53,0.45)' : 'rgba(139,92,246,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    var litBeat = phase === 'count' ? Math.floor(frac * 4) : Math.floor(frac * 4 * r.nb);
    gridLines(ctx, GX0, GX1, GY + 14, GY + GH - 14, r.slots, litBeat);
    // row labels
    TA.text(ctx, 'call', GX0 - 8, CALLY, 10, phase === 'call' ? LILAC : GREY, 'right', '800');
    TA.text(ctx, 'you', GX0 - 8, YOUY, 10, phase === 'resp' ? LIME : GREY, 'right', '800');
    ctx.strokeStyle = 'rgba(120,130,200,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(GX0, (CALLY + YOUY) / 2); ctx.lineTo(GX1, (CALLY + YOUY) / 2); ctx.stroke();
    // call notes
    r.notes.forEach(function (n) {
      var x = GX0 + n.s / r.slots * w, y = CALLY + laneOff(n.pad, r.pads, 9), c = PADCOL[n.pad];
      if (phase === 'end') return;
      if (phase === 'call' || phase === 'count') {
        if (T < n.ct) return;
        var age = T - n.ct, pop = 1 + 0.8 * Math.exp(-age * 9);
        noteDot(ctx, x, y, c, 6 * pop, false, 1);
      } else {
        // during your turn the call fades; early tiers keep a faint guide
        var fade = C(1 - (T - r.rs) / (r.bar * 0.25), 0, 1);
        if (tier.guide) noteDot(ctx, x, y, c, 6, true, Math.max(0.3, fade));
        else if (fade > 0) noteDot(ctx, x, y, c, 6, false, fade);
        else { ctx.save(); ctx.globalAlpha = 0.4; TA.text(ctx, '?', x, y, 12, GREY, 'center', '800'); ctx.restore(); }
      }
    });
    if (phase === 'resp' && !tier.guide && T - r.rs > r.bar * 0.25)
      TA.text(ctx, 'from memory', GX1, GY + 12, 9, 'rgba(160,168,210,0.6)', 'right', '700');
    // your taps (live)
    if (phase === 'resp') {
      r.taps.forEach(function (tp) {
        var x = GX0 + C((tp.t - r.rs) / len, -0.04, 1.04) * w, y = YOUY + laneOff(tp.pad, r.pads, 9);
        if (tp.res === 'stray') cross(ctx, x, y, 6, PINK);
        else {
          noteDot(ctx, x, y, tp.res === 'perfect' ? GOLD : CYAN, 6, false, 1);
          if (r.pads === 2) noteDot(ctx, x, y, PADCOL[tp.pad], 8.5, true, 0.9);
        }
      });
      r.notes.forEach(function (n) {
        if (n.res === 'miss') cross(ctx, GX0 + n.s / r.slots * w, YOUY + laneOff(n.pad, r.pads, 9), 6, PINK);
      });
    }
    // playhead
    var px = GX0 + frac * w;
    ctx.save();
    ctx.strokeStyle = col; ctx.globalAlpha = 0.9; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(px, GY + 10); ctx.lineTo(px, GY + GH - 10); ctx.stroke();
    ctx.restore();
    TA.glow(ctx, px, GY + GH / 2, 26, col, 0.25);
    // beat counter
    var nbeats = phase === 'count' ? 4 : 4 * r.nb;
    for (var b = 0; b < nbeats; b++) {
      var bx = GX0 + (b + 0.5) / nbeats * w, on = b === litBeat;
      var lab = phase === 'count' ? String(4 - b) : String(b % 4 + 1);
      TA.text(ctx, lab, bx, GY + GH + 14, on ? 15 : 12, on ? col : 'rgba(150,160,220,0.45)', 'center', on ? '900' : '700');
    }
  }
  function drawPad(ctx, pad, show) {
    var p = padPos(pad), col = PADCOL[pad], hit = S.padHit[pad], glow = S.padGlow[pad];
    var r = roundAt(S.T), speak = 0;
    if (S.T < r.rs) r.notes.forEach(function (n) { if (n.pad === pad && S.T >= n.ct) speak = Math.max(speak, Math.exp(-(S.T - n.ct) * 7)); });
    var lit = Math.max(speak, glow, hit * 0.7);
    var rr = p.r * (1 - 0.05 * hit + 0.06 * speak) * show;
    if (rr < 4) return;
    TA.glow(ctx, p.x, p.y, rr * 1.7, col, 0.12 + 0.5 * lit);
    var gr = ctx.createRadialGradient(p.x, p.y - rr * 0.3, rr * 0.1, p.x, p.y, rr);
    gr.addColorStop(0, lit > 0.05 ? col : 'rgba(40,44,74,1)');
    gr.addColorStop(1, 'rgba(12,14,26,1)');
    ctx.save();
    ctx.globalAlpha = show;
    ctx.fillStyle = gr; ctx.globalAlpha = show * (0.55 + 0.45 * lit);
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = show;
    ctx.lineWidth = 4 + 3 * lit; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.2832); ctx.stroke();
    // inner rings pulse on the beat
    ctx.globalAlpha = show * (0.25 + 0.35 * S.beatPulse);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.66, 0, 6.2832); ctx.stroke();
    ctx.globalAlpha = show * 0.18;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.36, 0, 6.2832); ctx.stroke();
    ctx.restore();
    // key hint
    var key = pad === 'L' ? 'F' : pad === 'R' ? 'J' : 'SPACE';
    ctx.save(); ctx.globalAlpha = show * 0.75;
    TA.text(ctx, key, p.x, p.y + rr + 18, 11, 'rgba(200,206,240,0.8)', 'center', '800');
    ctx.restore();
  }
  function drawPads(ctx) {
    var sp = S.split;
    if (sp < 0.98) drawPad(ctx, 'C', 1 - sp);
    if (sp > 0.02) { drawPad(ctx, 'L', sp); drawPad(ctx, 'R', sp); }
    // centre hint inside the pads area
    var r = roundAt(S.T), T = S.T;
    var hint = '';
    if (S.demo) hint = '';
    else if (T < 0) hint = '';
    else if (T < r.rs && S.listen > 0.2) hint = 'Wait for your turn';
    else if (r.k < 2 && T < r.rs) hint = 'Watch the pad';
    else if (r.k < 2) hint = r.pads === 2 ? 'Tap left or right' : 'Tap the same rhythm';
    if (hint) TA.text(ctx, hint, 200, 372, 14, T < r.rs ? LILAC : LIME, 'center', '800');
  }
  function drawTop(g, ctx) {
    if (!S) return;
    if (S.danger > 0) {
      ctx.save(); ctx.globalAlpha = 0.22 * S.danger * (0.6 + 0.4 * S.beatPulse); ctx.strokeStyle = PINK; ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10); ctx.restore();
    }
    var v = S.verdict;
    if (v && v.t < 0.9 && !S.demo) {
      var sc = v.t < 0.1 ? 0.7 + v.t * 4 : 1.1 - Math.min(0.1, (v.t - 0.1));
      ctx.save(); ctx.globalAlpha = C((0.9 - v.t) / 0.3, 0, 1);
      ctx.font = '900 ' + Math.round(30 * sc) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(8,10,18,0.85)';
      ctx.strokeText(v.txt, 200, GY + GH / 2); ctx.fillStyle = v.col; ctx.fillText(v.txt, 200, GY + GH / 2);
      ctx.restore();
    }
  }

  /* ---------- end of run ---------- */
  function finish(g) {
    if (S.overSent) return;
    S.overSent = true;
    var acc = S.perfect + S.good + S.miss ? Math.round((S.perfect + S.good * 0.5) / (S.perfect + S.good + S.miss) * 100) : 0;
    var stats = [['Bars copied', S.passed + ' / ' + S.played], ['Perfect hits', S.perfect], ['Best combo', S.maxCombo], ['Top tempo', S.maxBpm + ' BPM']];
    if (S.daily) {
      var rank = S.dead ? 'C' : acc >= 92 && S.lives === LIVES ? 'S' : acc >= 80 ? 'A' : 'B';
      stats.unshift(['Rank', rank]);
      g.over({ title: S.dead ? 'Out of lives' : "Today's run done", message: S.dead ? 'Three failed bars. The same 12 patterns are here all day.' : 'Accuracy ' + acc + '%. Rank ' + rank + '. Come back tomorrow for new patterns.', stats: stats, delay: 500 });
    } else {
      g.over({ title: 'Out of lives', message: 'You copied ' + S.passed + ' bars and reached ' + S.maxBpm + ' BPM. Accuracy ' + acc + '%.', stats: stats, delay: 500 });
    }
  }

  /* ---------- debug + proof ---------- */
  /* Independent checker: recomputes note times from the steps and tempo. */
  function validate(spec) {
    var bad = [], sx = 15 / spec.bpm, last = {}, run = {}, lastAny = null, minPad = 9, minAny = 9;
    if (spec.notes.length < 2) bad.push('fewer than 2 notes');
    spec.notes.forEach(function (n, i) {
      var t = n.s * sx;
      if (n.s < 0 || n.s >= 16 * spec.nb) bad.push('step out of bar');
      if (i && n.s <= spec.notes[i - 1].s) bad.push('unsorted or chord');
      if (spec.pads === 1 && n.pad !== 'C') bad.push('wrong pad on one pad pattern');
      if (spec.pads === 2 && n.pad !== 'L' && n.pad !== 'R') bad.push('wrong pad on two pad pattern');
      if (lastAny != null) { minAny = Math.min(minAny, t - lastAny); if (t - lastAny < V_ANY) bad.push('two notes too close'); }
      if (last[n.pad] != null) { minPad = Math.min(minPad, t - last[n.pad]); if (t - last[n.pad] < V_PAD) bad.push('same pad too fast'); }
      run[n.pad] = last[n.pad] != null && t - last[n.pad] < 0.2 ? run[n.pad] + 1 : 1;
      if (run[n.pad] > 3) bad.push('more than three quick notes in a row on one pad');
      last[n.pad] = t; lastAny = t;
    });
    return { bad: bad, minPad: minPad, minAny: minAny };
  }
  /* Ghost: builds a run from specs and taps every note through the real judge. */
  function ghost(specs, jitter, rr) {
    var keep = S;
    var out;
    try {
      newRun({ rng: TA.rng(1), mode: 'endless', stat: function () {} }, false);
      S.silent = true; S.specs = specs.slice(); S.rounds = []; S.ev = []; S.ei = 0; S.lives = 99;
      addRound();
      var taps = [], k = 0, end;
      while (S.rounds.length < specs.length) addRound();
      S.rounds.forEach(function (r) {
        r.notes.forEach(function (n) {
          var j = jitter ? C((rr() + rr() + rr() - 1.5) * jitter * 1.4, -jitter * 2, jitter * 2) : 0;
          taps.push({ t: n.t + j, pad: n.pad });
        });
      });
      taps.sort(function (a, b) { return a.t - b.t; });
      end = S.rounds[S.rounds.length - 1].re + 0.5;
      S.T = -1;
      while (S.T < end) {
        var nt = S.T + 1 / 240;
        while (k < taps.length && taps[k].t <= nt) { var e = taps[k++]; tap(STUB, e.pad, e.t); }
        S.T = nt;
        judgeTick(STUB, S.T);
      }
      out = { rounds: S.rounds.length, passed: S.passed, perfect: S.perfect, good: S.good, miss: S.miss, stray: S.stray };
    } finally { S = keep; }
    return out;
  }
  function endlessSpecs(seed, n) {
    var keep = S, list = [];
    try {
      newRun({ rng: TA.rng(seed), mode: 'endless', stat: function () {} }, false);
      S.silent = true;
      S.rounds = [];
      for (var i = 0; i < n; i++) {
        S.passed = i;
        var sp = nextSpec();
        list.push(sp);
        S.rounds.push({ key: sp.key });
      }
    } finally { S = keep; }
    return list;
  }
  function dailySpecs(seed) {
    var keep = S, list;
    try { newRun({ rng: TA.rng(seed), mode: 'daily', stat: function () {} }, false); list = S.specs; } finally { S = keep; }
    return list;
  }
  if (/[?&]debug\b/.test(location.search)) {
    window.__pulseCopy = {
      S: function () { return S; },
      K: { W: W, H: H, PERF: PERF, GOOD: GOOD, GX0: GX0, GX1: GX1, LIVES: LIVES, DAILY_N: DAILY_N, TIERS: TIERS.length },
      padPos: function (p) { return padPos(p, p === 'C' ? 0 : 1); },
      validate: validate, endlessSpecs: endlessSpecs, dailySpecs: dailySpecs,
      ghost: function (specs, jitter, seed) { return ghost(specs, jitter || 0, TA.rng(seed || 3)); }
    };
  }

  /* ---------- keys ---------- */
  var KEYL = { KeyF: 1, KeyD: 1, KeyS: 1, KeyA: 1, ArrowLeft: 1 };
  var KEYR = { KeyJ: 1, KeyK: 1, KeyL: 1, Semicolon: 1, ArrowRight: 1 };
  var KEYC = { Space: 1, Enter: 1, ArrowUp: 1, ArrowDown: 1, KeyB: 1, KeyN: 1, KeyH: 1, KeyG: 1 };
  function padForKey(code) {
    var r = judgeRoundAt(S.T) || roundAt(S.T);
    if (KEYL[code]) return r.pads === 2 ? 'L' : 'C';
    if (KEYR[code]) return r.pads === 2 ? 'R' : 'C';
    if (KEYC[code]) return r.pads === 2 ? null : 'C';
    return null;
  }

  TA.run({
    slug: 'pulse-copy', width: W, height: H, maxScale: 1.25,
    coachAt: 0.6,
    /* the beat and the count-in wait for the player's first touch */
    waitForInput: true, waitText: 'Tap the pad to start the beat',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'New patterns every run, faster and longer as you go. Three failed bars and it ends.' },
      { id: 'daily', label: "Today's run", hint: 'The same 12 patterns for everyone today. Copy them all and chase the top rank.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g, false); },
    update: function (g, dt, raw) {
      if (!S) return;
      if (S.dead || S.finished) {
        S.deadT += raw;
        visuals(g, raw);
        if (S.deadT > (S.dead ? 0.9 : 0.6)) finish(g);
        return;
      }
      advance(g, raw);
      schedule();
      visuals(g, raw);
    },
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        if (!S.demo) newRun({ rng: TA.rng(11), mode: 'endless', stat: function () {} }, true);
        S.T += dt; S.frameMs = performance.now();
        var last = S.rounds[S.rounds.length - 1];
        if (S.T >= last.rs - 0.3) { S.passed = Math.max(S.passed, last.k + 1); addRound(); }
        demoPlay(g);
        judgeTick(g, S.T);
        if (S.played >= 6) newRun({ rng: TA.rng(11), mode: 'endless', stat: function () {} }, true);
        visuals(g, dt);
      } else visuals(g, dt);
    },
    key: function (g, code) { if (!S) return; var p = padForKey(code); if (p) tap(g, p, nowT()); },
    onResume: function () { if (S) S.aoff = null; },
    down: function (g, p) {
      if (!S) return;
      var r = judgeRoundAt(S.T) || roundAt(S.T);
      tap(g, r.pads === 2 ? (p.x < W / 2 ? 'L' : 'R') : 'C', nowT());
    }
  });
})();
