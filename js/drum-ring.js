/* Drum Ring — notes fly inward along the twelve spokes of a glowing ring
   toward the hit circle in the middle. The ring is two drums: notes on the
   left spokes are the pink left drum (F, or tap the left half of the screen),
   notes on the right spokes are the cyan right drum (J, or tap the right half).
   Gold notes on the top and bottom spokes are big hits: both drums at once.
   Green-tailed notes are holds. The backing track (bass, hats, chords, arps)
   is synthesized live with TA.tone; the chart IS the drum part of that song,
   so every note you hit plays the drum that belongs there.
   Charts are generated bar by bar from the beat grid with rising density.
   Every candidate note passes a hand-room check (same-drum gaps, hold
   occupancy, both-hand big hits) before it is kept, and the debug proof
   re-checks whole songs with an independent validator and a ghost player
   that runs the real judging code.
   Endless: tempo and density climb every section until five misses in a row.
   Today's run: one fixed 5-section song for everyone, graded at the end.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, CX = 200, CY = 326, RO = 178, RH = 58;
  var PERF = 0.05, GOOD = 0.11, CATCH = 0.14, EARLY_MISS = 0.24, EARLY = 0.34;
  var GAP_SAME = 0.16, GAP_HOLD = 0.2, GAP_DBL = 0.16, GAP_CROSS = 0.24;
  var SEC_BEATS = 32, DAILY_SECS = 5;
  var PINK = '#F472B6', CYAN = '#35D9F2', GOLD = '#FFD166', LIME = '#A3E635', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', GREY = '#8A90B0';
  var SIDE_COL = { L: PINK, R: CYAN };
  var SPOKES = { L: [120, 150, 180, 210, 240], R: [300, 330, 0, 30, 60], D: [270, 90] };
  var LEVELS = [
    { name: 'Warm Up', sub: 'Pink: left drum. Cyan: right drum' },
    { name: 'Offbeats', sub: 'Notes between the beats' },
    { name: 'Big Hits', sub: 'Gold notes: hit BOTH drums together' },
    { name: 'Hold On', sub: 'Green tails: hold the drum to the end' },
    { name: 'Rolls', sub: 'Quick notes, swap hands' },
    { name: 'Crossfire', sub: 'Tap one drum while holding the other' },
    { name: 'Fever', sub: 'Everything, faster' },
    { name: 'Overdrive', sub: 'Full speed' }
  ];
  var CH = { i: [0, 1], iv: [5, 1], v: [7, 1], VI: [8, 0], III: [3, 0], VII: [10, 0] };
  var PROGS = [['i', 'VI', 'III', 'VII'], ['i', 'iv', 'VI', 'v'], ['i', 'VII', 'VI', 'VII'], ['VI', 'VII', 'i', 'i'], ['i', 'III', 'iv', 'VI']];
  var BASS = [[0, -1, 0, 1, 0, -1, 2, 1], [0, 0, -1, 0, 1, 0, 2, -1], [0, -1, 1, -1, 0, 2, 1, 0], [0, 1, 0, 1, 0, 1, 2, 1]];
  var KEYS = [45, 43, 47, 41, 44, 46];
  var LEFT_P = { 2: 0.6, 6: 0.35, 10: 0.6, 14: 0.3 }; // chance an offbeat is a kick (left drum)
  function midiF(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function mult(c) { return c >= 60 ? 4 : c >= 30 ? 3 : c >= 10 ? 2 : 1; }
  function nextMult(c) { return c < 10 ? 10 : c < 30 ? 30 : c < 60 ? 60 : 0; }
  function secCfg(s, daily) {
    if (daily) {
      var k = Math.min(s, DAILY_SECS - 1);
      return { L: [0, 1, 2, 3, 5][k], bpm: [104, 112, 120, 128, 138][k], app: [1.7, 1.6, 1.5, 1.4, 1.3][k] };
    }
    return { L: s, bpm: Math.min(196, 104 + 8 * s), app: Math.max(0.7, 1.75 - 0.08 * s) };
  }
  function lvInfo(L) { return LEVELS[Math.min(L, LEVELS.length - 1)]; }

  var S = null;
  var STUB = { addScore: function () {}, stat: function () {}, sfx: function () {}, buzz: function () {}, fx: { burst: function () {}, ring: function () {}, text: function () {}, shake: function () {}, flash: function () {}, spray: function () {} } };

  /* ---------- time <-> beats ---------- */
  function ensureSec(s) { while (S.secs.length <= s) genSec(S.secs.length); }
  function timeAt(b) {
    var s = Math.max(0, Math.floor(b / SEC_BEATS));
    ensureSec(s);
    var sc = S.secs[s];
    return sc.t0 + (b - sc.b0) * 60 / sc.bpm;
  }
  function secAtTime(t) {
    var s = 0;
    ensureSec(1);
    if (t < 0) return S.secs[0];
    while (true) { ensureSec(s + 1); if (S.secs[s + 1].t0 > t) break; s++; }
    return S.secs[s];
  }
  function beatAt(t) { var sc = secAtTime(t); return sc.b0 + (t - sc.t0) * sc.bpm / 60; }

  /* ---------- song + chart ---------- */
  function genSec(s) {
    var r = S.rng, prev = S.secs[s - 1], cf = secCfg(s, S.daily);
    var sc = {
      s: s, b0: s * SEC_BEATS, bpm: cf.bpm, app: cf.app, L: cf.L,
      t0: prev ? prev.t0 + SEC_BEATS * 60 / prev.bpm : 0,
      prog: s === 0 ? PROGS[0] : r.pick(PROGS), bass: s === 0 ? BASS[0] : r.pick(BASS),
      arp: r.int(0, 2), notes: 0, misses: 0, from: S.notes.length, outro: S.daily && s >= DAILY_SECS
    };
    S.secs.push(sc);
    if (!sc.outro) genChart(sc);
    sc.to = S.notes.length;
    sc.notes = sc.to - sc.from;
  }
  function sidesOf(n) { return n.k === 'dbl' ? 'LR' : n.side; }
  /* c comes after every note already in the chart: may it be placed? */
  function canPlace(c, L) {
    var ns = S.notes, cs = sidesOf(c);
    for (var i = ns.length - 1; i >= 0; i--) {
      var n = ns[i];
      if (n.t < c.t - 3) break;
      if (Math.abs(n.t - c.t) < 0.03) return false;
      var nEnd = n.k === 'hold' ? n.te : n.t, ss = sidesOf(n), shared = false;
      for (var j = 0; j < cs.length; j++) if (ss.indexOf(cs[j]) > -1) shared = true;
      if (shared && c.t < nEnd + (n.k === 'hold' ? GAP_HOLD : n.k === 'dbl' || c.k === 'dbl' ? GAP_DBL : GAP_SAME)) return false;
      if (!shared && n.k === 'hold' && c.t <= n.te + 0.02) {
        // a note for the other hand while one hand holds: late levels only, taps only
        if (L < 5 || c.k !== 'tap' || c.t - n.t < GAP_CROSS) return false;
      }
    }
    return true;
  }
  function mkNote(k, side, b, sc) {
    var n = { k: k, side: side, b: b, t: timeAt(b), app: sc.app, s: sc.s, res: null, d: 0, hitL: null, hitR: null, act: false, done: false, tick: b, spoke: 0, fade: 0 };
    return n;
  }
  function pickSpoke(n) {
    if (n.k === 'dbl') { S.gen.dsp = 1 - S.gen.dsp; return SPOKES.D[S.gen.dsp]; }
    var list = SPOKES[n.side], cur = S.gen.sp[n.side], r = S.rng;
    if (n.k === 'hold') cur = 2; else {
      var step = r.pick([-1, 1, 1, -1, 2, -2]);
      cur += step; if (cur < 0) cur = 1; if (cur > 4) cur = 3;
      if (cur === S.gen.sp[n.side]) cur = (cur + 1) % 5;
    }
    S.gen.sp[n.side] = cur;
    return list[cur];
  }
  function place(n) {
    var L = S.secs[n.s].L;
    if (!canPlace(n, L)) return false;
    n.spoke = pickSpoke(n);
    S.notes.push(n);
    return true;
  }
  function genChart(sc) {
    var r = S.rng, L = sc.L, G = S.gen;
    for (var bar = 0; bar < 8; bar++) {
      var phrase = bar % 4;
      for (var st = 0; st < 16; st++) {
        var b = sc.b0 + bar * 4 + st / 4, q = st % 4 === 0, e8 = st % 2 === 0 && !q;
        var side = null, k = 'tap', p;
        if (sc.s === 0 && bar < 2) {
          // the first two bars teach the drums: left, left, then right, right
          if (bar === 0 && (st === 0 || st === 8)) side = 'L';
          else if (bar === 1 && (st === 4 || st === 12)) side = 'R';
          if (!side) continue;
          place(mkNote('tap', side, b, sc));
          continue;
        }
        if (q) p = L === 0 ? (st % 8 === 0 ? 0.95 : 0.8) : 0.92;
        else if (e8) p = L < 1 ? 0 : Math.min(0.62, 0.3 + 0.05 * (L - 1));
        else p = L < 4 ? 0 : Math.min(0.32, 0.12 + 0.04 * (L - 4));
        if (phrase === 3 && st >= 12 && L >= 2) p = Math.min(1, p + 0.3);
        if (r() >= p) continue;
        if (st === 0 || st === 8) side = 'L';
        else if (st === 4 || st === 12) side = 'R';
        else if (!q && st % 2) {
          var last = S.notes[S.notes.length - 1];
          side = last && last.t > timeAt(b - 0.4) ? (last.k === 'dbl' ? (r() < 0.5 ? 'L' : 'R') : last.side === 'L' ? 'R' : 'L') : (r() < 0.5 ? 'L' : 'R');
        } else side = r() < LEFT_P[st] ? 'L' : 'R';
        if (L >= 2 && st === 0 && phrase === 0 && r() < 0.85) k = 'dbl';
        else if (L >= 4 && st === 0 && phrase === 2 && r() < 0.5) k = 'dbl';
        else if (L >= 6 && q && r() < 0.07) k = 'dbl';
        else if (L >= 3 && q && b >= G.holdNext && r() < 0.4) k = 'hold';
        var n = mkNote(k, side, b, sc);
        if (k === 'hold') {
          var len = (L >= 5 && r() < 0.5) ? 2 : r() < 0.5 ? 1 : 1.5;
          len = Math.min(len, sc.b0 + SEC_BEATS - 1 - b);
          if (len < 1) { k = 'tap'; n = mkNote('tap', side, b, sc); }
          else { n.be = b + len; n.te = sc.t0 + (n.be - sc.b0) * 60 / sc.bpm; }
        }
        if (place(n)) {
          if (k === 'hold') G.holdNext = b + (L >= 5 ? 4 : 8);
          continue;
        }
        if (k !== 'tap') { n = mkNote('tap', side, b, sc); if (place(n)) continue; }
        if (!(st % 4 === 0 && st % 8 === 0)) place(mkNote('tap', side === 'L' ? 'R' : 'L', b, sc));
      }
    }
  }

  /* ---------- run state ---------- */
  function newRun(g, demo) {
    var seed = Math.floor(g.rng() * 4294967296);
    S = {
      rng: TA.rng(seed), seed: seed, daily: g.mode === 'daily', demo: !!demo, secs: [], notes: [], ni: 0,
      gen: { holdNext: 0, sp: { L: 2, R: 2 }, dsp: 0 },
      T: 0, frameMs: 0, step16: -1e9, aoff: null, srcs: {}, held: { L: 0, R: 0 }, key: KEYS[0],
      combo: 0, maxCombo: 0, missRow: 0, perfect: 0, good: 0, miss: 0, early: 0, holds: 0, judged: 0,
      jdg: null, banner: null, sec: -1, pad: { L: 0, R: 0 }, ringHit: { L: 0, R: 0 }, pulse: 0, boom: 0, danger: 0,
      motes: [], dead: false, deadT: 0, finished: false, overSent: false, first: {}, cleanSecs: 0, lastClean: -1, spokeLit: {}
    };
    S.key = KEYS[Math.floor(S.rng() * KEYS.length)];
    ensureSec(S.daily ? DAILY_SECS + 1 : 2);
    S.T = -4 * 60 / S.secs[0].bpm - 0.35;
    S.step16 = Math.floor(beatAt(S.T) * 4) - 1;
    var mr = TA.rng(91);
    for (var i = 0; i < 46; i++) S.motes.push({ a: mr() * 6.2832, r: RH + mr() * (RO + 60), v: 8 + mr() * 22, z: 0.4 + mr() * 1.2 });
    if (!demo) { g.stat('combo', 0); g.stat('section', 1); }
  }

  /* ---------- sound ---------- */
  function snd(o) { if (!S.demo && !S.silent) TA.tone(o); }
  function drum(side, v, at) {
    at = at || 0; v = v == null ? 1 : v;
    if (side === 'L') {
      snd({ f: 168, f2: 52, d: 0.24, type: 'sine', v: 0.62 * v, at: at });
      snd({ f: 330, f2: 120, d: 0.06, type: 'triangle', v: 0.16 * v, at: at });
      snd({ noise: true, f: 900, f2: 200, d: 0.05, v: 0.12 * v, at: at });
    } else {
      snd({ noise: true, f: 2600, hp: true, d: 0.09, v: 0.26 * v, at: at });
      snd({ f: 640, f2: 380, d: 0.07, type: 'triangle', v: 0.17 * v, at: at });
      snd({ f: 1250, d: 0.025, type: 'square', v: 0.05 * v, at: at });
    }
  }
  function crash(v) { snd({ noise: true, f: 5200, hp: true, d: 0.55, v: 0.14 * v }); snd({ noise: true, f: 9000, hp: true, d: 0.2, v: 0.08 * v }); }
  function chordAt(sc, b) { var bar = Math.floor((b - sc.b0) / 4); return CH[sc.prog[Math.floor(bar / 2) % 4]]; }
  function schedule() {
    if (S.demo || S.dead || S.silent) return;
    var ac = null;
    try { ac = TA.isMuted() ? null : TA.audioContext(); } catch (e) { ac = null; }
    if (ac) {
      var raw = ac.currentTime - S.T;
      if (S.aoff == null || Math.abs(raw - S.aoff) > 0.06) S.aoff = raw;
      else S.aoff += (raw - S.aoff) * 0.03;
    }
    var look = S.T + 0.12;
    for (var n = S.step16 + 1; ; n++) {
      var t = timeAt(n / 4);
      if (t > look) break;
      S.step16 = n;
      if (!ac || t < S.T - 0.02) continue;
      var at = t + S.aoff - ac.currentTime;
      if (at < -0.015) continue;
      playStep(n, Math.max(0, at));
    }
  }
  function playStep(n, at) {
    var b = n / 4, st = ((n % 16) + 16) % 16;
    if (b < 0) {
      if (st % 4 === 0) { TA.tone({ f: b === -1 ? 1760 : 1320, d: 0.035, type: 'square', v: 0.07, at: at }); TA.tone({ noise: true, f: 6000, hp: true, d: 0.02, v: 0.06, at: at }); }
      return;
    }
    var sc = S.secs[Math.floor(b / SEC_BEATS)];
    if (!sc || sc.outro) {
      if (sc && sc.outro && b === sc.b0) { TA.tone({ noise: true, f: 5200, hp: true, d: 1.4, v: 0.1, at: at }); TA.tone({ f: midiF(S.key), d: 1.6, type: 'triangle', v: 0.22, at: at }); }
      return;
    }
    var ch = chordAt(sc, b), root = S.key + ch[0], beatLen = 60 / sc.bpm, L = sc.L;
    // hats: the pulse you drum against
    if (st % 2 === 0) TA.tone({ noise: true, f: st % 4 === 2 ? 7000 : 9000, hp: true, d: st % 4 === 2 ? 0.07 : 0.03, v: st % 4 === 2 ? 0.06 : 0.04, at: at });
    else if (L >= 4) TA.tone({ noise: true, f: 10000, hp: true, d: 0.02, v: 0.022, at: at });
    // bass on 8ths
    if (st % 2 === 0) {
      var bp = sc.bass[st / 2 % 8];
      if (bp >= 0) {
        var semi = bp === 0 ? 0 : bp === 1 ? 12 : 7;
        TA.tone({ f: midiF(root + semi), d: beatLen * 0.42, type: 'triangle', v: 0.24, at: at });
        TA.tone({ f: midiF(root + semi) * 2, d: beatLen * 0.22, type: 'square', v: 0.025, at: at });
      }
    }
    // chord stabs at each bar start, offbeat stabs from level 1
    var tones = [0, ch[1] ? 3 : 4, 7];
    if (st === 0) tones.forEach(function (x, i) { TA.tone({ f: midiF(root + 24 + x), d: beatLen * 3.2, type: 'triangle', v: 0.04, at: at + i * 0.008 }); });
    if (L >= 1 && (st === 6 || st === 14)) tones.forEach(function (x) { TA.tone({ f: midiF(root + 36 + x), d: beatLen * 0.2, type: 'square', v: 0.014, at: at }); });
    // arp from level 2
    if (L >= 2 && st % 2 === 0) {
      var seq = [[0, 1, 2, 1], [0, 2, 1, 2], [2, 1, 0, 1]][sc.arp], idx = seq[(st / 2) % 4];
      var oct = (st >= 8 && L >= 4) ? 48 : 36;
      TA.tone({ f: midiF(root + oct + tones[idx]), d: beatLen * 0.28, type: 'sine', v: 0.05, at: at });
    }
    if (L >= 3 && st === 0 && (Math.floor((b - sc.b0) / 4) % 4) === 0) TA.tone({ noise: true, f: 4000, f2: 9000, hp: true, d: beatLen * 2, v: 0.03, at: at });
  }

  /* ---------- judging ---------- */
  function grade(d) { d = Math.abs(d); return d <= PERF ? 'perfect' : d <= GOOD ? 'good' : 'miss'; }
  function notePos(n, u) {
    var a = n.spoke * Math.PI / 180, r = RH + u * (RO - RH);
    return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r };
  }
  function addPts(g, n) { if (!S.demo) g.addScore(n); }
  function setCombo(g, c) {
    S.combo = c;
    if (c > S.maxCombo) S.maxCombo = c;
    if (!S.demo) g.stat('combo', c);
  }
  function showJ(txt, col, sub) { S.jdg = { txt: txt, col: col, sub: sub || '', t: 0 }; }
  function resolve(g, n, res, d, opts) {
    opts = opts || {};
    n.res = res; n.d = d; S.judged++;
    var p = notePos(n, 0), sc = S.secs[n.s];
    if (res === 'miss') {
      S.miss++; sc.misses++; S.missRow++;
      if (S.combo >= 10 && !S.demo) g.sfx('miss');
      setCombo(g, 0);
      showJ('MISS', GREY, opts.why || '');
      if (!S.demo) g.fx.shake(3, 0.12);
      /* a newcomer's first notes are free: misses only count toward the five
         in a row once a note has been hit, or after the first 16 beats */
      var counts = S.perfect + S.good > 0 || n.b >= 16;
      if (!counts) { S.missRow = 0; if (!S.demo && !S.first.tip) { S.first.tip = 1; showJ('MISS', GREY, 'hit on the ring'); } }
      if (!S.demo && S.missRow >= 3 && !S.daily) { g.fx.flash(PINK, 0.08 + 0.03 * S.missRow); S.danger = 1; }
      if (!S.demo && S.missRow >= 5 && !S.daily) die(g);
      n.fade = 1;
      return;
    }
    S.missRow = 0;
    if (res === 'perfect') S.perfect++; else S.good++;
    setCombo(g, S.combo + 1);
    var m = mult(S.combo), base = res === 'perfect' ? 300 : 100;
    if (n.k === 'dbl' && !opts.half) base *= 2;
    addPts(g, base * m);
    var col = n.k === 'dbl' ? GOLD : SIDE_COL[n.side];
    var late = d > 0 ? 'late' : 'early';
    if (res === 'perfect') showJ(n.k === 'dbl' && !opts.half ? 'BIG!' : 'PERFECT', GOLD);
    else showJ('GOOD', BLUE, opts.half ? 'one drum' : late);
    g.fx.burst(p.x, p.y, col, res === 'perfect' ? 14 : 8, 210, 3, 0.45);
    g.fx.ring(p.x, p.y, col, res === 'perfect' ? 40 : 28, 0.3);
    if (!S.demo) {
      var o = notePos(n, 0.32);
      g.fx.text(o.x, o.y, '+' + base * m, res === 'perfect' ? GOLD : '#cfe3ff', 14);
    }
    S.spokeLit[n.spoke] = 1;
    if (n.k === 'dbl') {
      S.boom = 1;
      g.fx.burst(CX, CY, PINK, 10, 260, 3, 0.5); g.fx.burst(CX, CY, CYAN, 10, 260, 3, 0.5);
      if (!S.demo) { g.fx.shake(opts.half ? 2 : 6, 0.16); g.fx.flash(GOLD, 0.1); }
      crash(opts.half ? 0.5 : 1);
    }
    if (S.combo > 0 && S.combo % 25 === 0 && !S.demo) {
      g.sfx('combo', Math.min(13, S.combo / 25 + 3));
      g.fx.ring(CX, CY, GOLD, RO + 20, 0.6);
      g.fx.text(CX, CY + RO + 22, S.combo + ' combo!', GOLD, 22);
      g.buzz(15);
    }
    if (nextMult(S.combo - 1) === S.combo && !S.demo) {
      g.fx.text(CX, CY + RH + 30, 'x' + mult(S.combo) + ' multiplier', LIME, 18);
      g.sfx('power');
    }
    if (n.k === 'hold') { n.act = true; n.tick = n.b; return; }
    n.done = true;
  }
  /* the catchable unjudged note for a side nearest to time tp */
  function findNote(side, tp, reach) {
    var best = null, bd = 1e9, ns = S.notes;
    for (var i = S.ni; i < ns.length; i++) {
      var n = ns[i];
      if (n.t > tp + reach) break;
      if (n.res || n.done) continue;
      if (n.k === 'dbl') { if ((side === 'L' ? n.hitL : n.hitR) != null) continue; }
      else if (n.side !== side) continue;
      var d = Math.abs(tp - n.t);
      if (d <= reach && d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function pressSide(g, side, tp) {
    S.pad[side] = 1;
    var n = findNote(side, tp, CATCH);
    if (!n) {
      drum(side, 0.55);
      var ahead = findNote(side, tp, EARLY);
      if (ahead && ahead.t > tp) {
        S.early++;
        // just before the window: that note is lost; further out: only the combo
        if (ahead.t - tp <= EARLY_MISS) resolve(g, ahead, 'miss', tp - ahead.t, { why: 'too early' });
        else if (S.combo > 0) { setCombo(g, 0); showJ('TOO EARLY', GREY, 'combo lost'); if (!S.demo) g.sfx('miss'); }
      }
      return;
    }
    var d = tp - n.t;
    if (n.k === 'dbl') {
      if (side === 'L') n.hitL = d; else n.hitR = d;
      n.firstP = n.firstP == null ? tp : n.firstP;
      drum(side, 0.9);
      if (n.hitL != null && n.hitR != null) {
        var w = Math.abs(n.hitL) > Math.abs(n.hitR) ? n.hitL : n.hitR;
        resolve(g, n, grade(w), w);
      }
      return;
    }
    var gr = grade(d);
    drum(side, gr === 'perfect' ? 1 : gr === 'good' ? 0.8 : 0.5);
    S.ringHit[side] = 1;
    resolve(g, n, gr, d, { why: d < 0 ? 'too early' : 'too late' });
  }
  function releaseSide(g, side, tp) {
    var ns = S.notes;
    for (var i = S.ni; i < ns.length; i++) {
      var n = ns[i];
      if (n.t > tp) break;
      if (!n.act || n.side !== side) continue;
      if (tp >= n.te - 0.1) holdDone(g, n);
      else holdBreak(g, n);
    }
  }
  function holdDone(g, n) {
    n.act = false; n.done = true; S.holds++;
    var m = mult(S.combo), p = notePos(n, 0);
    addPts(g, 150 * m);
    g.fx.burst(p.x, p.y, LIME, 16, 240, 3.2, 0.5);
    g.fx.ring(p.x, p.y, LIME, 44, 0.35);
    if (!S.demo) g.fx.text(p.x, p.y - 20, 'Hold +' + 150 * m, LIME, 15);
    drum(n.side, 0.9);
  }
  function holdBreak(g, n) {
    n.act = false; n.done = true; n.broke = true; n.fade = 1;
    S.miss++; S.secs[n.s].misses++; S.missRow++;
    setCombo(g, 0);
    showJ('LET GO', GREY, 'hold to the end');
    if (!S.demo) { g.sfx('miss'); g.fx.shake(3, 0.12); }
    if (!S.demo && S.missRow >= 5 && !S.daily) die(g);
  }
  function judgeTick(g, T) {
    var ns = S.notes;
    for (var i = S.ni; i < ns.length; i++) {
      var n = ns[i];
      if (n.t > T + 0.2) break;
      if (n.act) {
        // roll ticks while held, then auto-finish at the tail
        while (n.tick + 0.25 <= n.be - 1e-6 && timeAt(n.tick + 0.25) <= T) {
          n.tick += 0.25;
          addPts(g, 15 * mult(S.combo));
          if (!S.demo) drum(n.side, 0.3);
          var pp = notePos(n, 0);
          g.fx.spray(pp.x, pp.y, LIME, 2, n.spoke * Math.PI / 180, 0.8, 120, 0);
        }
        if (T >= n.te) holdDone(g, n);
        continue;
      }
      if (n.res) continue;
      if (n.k === 'dbl' && (n.hitL != null || n.hitR != null)) {
        if (T - n.firstP > 0.09 || T > n.t + CATCH) {
          var one = n.hitL != null ? n.hitL : n.hitR, gr = grade(one);
          resolve(g, n, gr === 'miss' ? 'miss' : 'good', one, { half: true, why: 'hit both drums' });
        }
        continue;
      }
      if (T > n.t + CATCH) resolve(g, n, 'miss', CATCH, { why: n.k === 'dbl' ? 'hit both drums' : '' });
    }
    while (S.ni < ns.length && ns[S.ni].res && !ns[S.ni].act && ns[S.ni].t < T - 1) S.ni++;
  }

  /* ---------- input ---------- */
  function nowT() { return S.T + C((performance.now() - S.frameMs) / 1000, 0, 0.05); }
  function inputDown(g, src, side) {
    if (!S || S.dead || S.demo || S.finished) return;
    if (S.srcs[src]) return;
    S.srcs[src] = side; S.held[side]++;
    pressSide(g, side, nowT());
  }
  function inputUp(g, src) {
    if (!S || !S.srcs[src]) return;
    var side = S.srcs[src];
    delete S.srcs[src]; S.held[side] = Math.max(0, S.held[side] - 1);
    if (S.held[side] === 0 && !S.dead && !S.demo) releaseSide(g, side, nowT());
  }
  var KEYMAP = { KeyF: 'L', KeyD: 'L', ArrowLeft: 'L', KeyS: 'L', KeyJ: 'R', KeyK: 'R', ArrowRight: 'R', KeyL: 'R' };

  /* ---------- per frame ---------- */
  function sectionTick(g) {
    var sc = secAtTime(S.T + 0.05);
    if (sc.s !== S.sec && !sc.outro) {
      S.sec = sc.s;
      var info = lvInfo(sc.L), prevL = sc.s ? S.secs[sc.s - 1].L : -1;
      S.banner = { title: (S.daily ? 'Part ' + (sc.s + 1) + ' of ' + DAILY_SECS : 'Section ' + (sc.s + 1)) + ' · ' + info.name, sub: sc.L !== prevL && sc.L < LEVELS.length ? info.sub : sc.bpm + ' BPM', t: 0 };
      if (!S.demo) { g.stat('section', sc.s + 1); if (sc.s > 0) g.sfx('whoosh'); }
    }
    // clean section bonus once its last note is settled
    var prev = S.secs[S.lastClean + 1];
    if (prev && !prev.outro && S.T > prev.t0 + SEC_BEATS * 60 / prev.bpm + 0.5) {
      S.lastClean++;
      if (prev.misses === 0 && prev.notes > 0 && !S.demo) {
        var bonus = 500 * (prev.s + 1);
        S.cleanSecs++;
        addPts(g, bonus);
        g.fx.text(CX, CY + RO + 22, 'Clean section +' + bonus, LIME, 20);
        g.fx.ring(CX, CY, LIME, RO + 30, 0.7);
        g.sfx('win');
      }
    }
  }
  function songEnd() { var last = S.secs[DAILY_SECS]; return last ? last.t0 : 1e9; }
  function advance(g, dt) {
    S.T += dt;
    S.frameMs = performance.now();
    ensureSec(secAtTime(S.T).s + 2);
    judgeTick(g, S.T);
  }
  function visuals(dt) {
    var b = beatAt(S.T), fr = b - Math.floor(b);
    S.pulse = b < -4 ? 0 : Math.pow(1 - fr, 3);
    S.pad.L = Math.max(0, S.pad.L - dt * 5); S.pad.R = Math.max(0, S.pad.R - dt * 5);
    S.ringHit.L = Math.max(0, S.ringHit.L - dt * 4); S.ringHit.R = Math.max(0, S.ringHit.R - dt * 4);
    S.boom = Math.max(0, S.boom - dt * 2.5);
    S.danger = Math.max(0, S.danger - dt * 1.5);
    if (S.held.L) S.pad.L = Math.max(S.pad.L, 0.6);
    if (S.held.R) S.pad.R = Math.max(S.pad.R, 0.6);
    for (var k in S.spokeLit) { S.spokeLit[k] -= dt * 3; if (S.spokeLit[k] <= 0) delete S.spokeLit[k]; }
    if (S.jdg) { S.jdg.t += dt; if (S.jdg.t > 0.8) S.jdg = null; }
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.8) S.banner = null; }
    var sc = secAtTime(Math.max(0, S.T)), sp = 1 + (sc.bpm - 104) / 60;
    for (var i = 0; i < S.motes.length; i++) {
      var m = S.motes[i];
      m.r -= m.v * sp * dt * (1 + S.boom * 3);
      if (m.r < RH) { m.r = RO + 30 + Math.random() * 40; m.a = Math.random() * 6.2832; }
    }
    for (i = S.ni; i < S.notes.length; i++) { var n = S.notes[i]; if (n.t > S.T + 2) break; if (n.fade > 0) n.fade = Math.max(0, n.fade - dt * 2.5); }
  }
  function die(g) {
    if (S.dead) return;
    S.dead = true; S.deadT = 0;
    g.sfx('hurt');
    snd({ f: 300, f2: 50, d: 1.2, type: 'sawtooth', v: 0.08 });
    g.fx.shake(10, 0.45); g.fx.flash(PINK, 0.35);
    g.fx.burst(CX, CY, PINK, 30, 320, 3.5, 0.8); g.fx.burst(CX, CY, CYAN, 30, 320, 3.5, 0.8);
    g.buzz(120);
  }
  function accuracy() { var tot = S.perfect + S.good + S.miss; return tot ? (S.perfect + S.good * 0.5) / tot * 100 : 0; }
  function rank() { var a = accuracy(); return S.miss === 0 && S.perfect + S.good > 0 && a >= 95 ? 'S+' : a >= 92 ? 'S' : a >= 84 ? 'A' : a >= 72 ? 'B' : a >= 58 ? 'C' : 'D'; }
  function finish(g) {
    if (S.overSent) return;
    S.overSent = true;
    var sc = secAtTime(Math.max(0, S.T)), acc = Math.round(accuracy()) + '%';
    if (S.daily) {
      g.over({
        title: 'Song complete · Rank ' + rank(),
        message: S.miss === 0 ? 'Full combo! Every single note.' : 'Today\'s song is the same for everyone. Beat your rank tomorrow, or chase a full combo now.',
        stats: [['Rank', rank()], ['Accuracy', acc], ['Best combo', S.maxCombo], ['Perfect', S.perfect], ['Good', S.good], ['Miss', S.miss]], delay: 900
      });
    } else {
      g.over({
        title: 'Out of rhythm',
        message: 'Five misses in a row. You reached section ' + (sc.s + 1) + ' at ' + sc.bpm + ' BPM.',
        stats: [['Section', sc.s + 1], ['Best combo', S.maxCombo], ['Accuracy', acc], ['Perfect', S.perfect], ['Clean sections', S.cleanSecs]], delay: 700
      });
    }
  }

  /* ---------- demo on the start screen ---------- */
  function demoReset() {
    S.T = timeAt(SEC_BEATS * 2 + 2); S.ni = 0; S.combo = 0;
    S.notes.forEach(function (n) { var past = n.t < S.T; n.res = past ? 'perfect' : null; n.done = past; n.act = false; n.hitL = n.hitR = null; n.firstP = null; n.fade = 0; n.broke = false; });
  }
  function demoPlay(g, dt) {
    var ns = S.notes, T = S.T;
    for (var i = S.ni; i < ns.length; i++) {
      var n = ns[i];
      if (n.t > T) break;
      if (n.res) { if (n.act && T >= n.te - 0.02) { S.held[n.side] = 0; } continue; }
      if (n.k === 'dbl') { pressSide(g, 'L', n.t); pressSide(g, 'R', n.t); S.ringHit.L = S.ringHit.R = 1; }
      else { pressSide(g, n.side, n.t); if (n.k === 'hold') S.held[n.side] = 1; }
    }
  }

  /* ---------- drawing ---------- */
  var bgC = null;
  function bgSprite() {
    if (bgC) return bgC;
    bgC = document.createElement('canvas'); bgC.width = W; bgC.height = H;
    var c = bgC.getContext('2d');
    var gr = c.createRadialGradient(CX, CY, 20, CX, CY, 420);
    gr.addColorStop(0, '#171c33'); gr.addColorStop(0.5, '#0d1120'); gr.addColorStop(1, '#080A12');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    var lg = c.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(244,114,182,0.07)'); lg.addColorStop(0.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(53,217,242,0.07)');
    c.fillStyle = lg; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(139,92,246,0.10)'; c.lineWidth = 1;
    for (var r = RH + 30; r < RO; r += 30) { c.beginPath(); c.arc(CX, CY, r, 0, 6.2832); c.stroke(); }
    for (var a = 0; a < 360; a += 30) {
      var rad = a * Math.PI / 180, col = a === 90 || a === 270 ? 'rgba(255,209,102,0.16)' : Math.cos(rad) < 0 ? 'rgba(244,114,182,0.14)' : 'rgba(53,217,242,0.14)';
      c.strokeStyle = col; c.lineWidth = 2;
      c.beginPath(); c.moveTo(CX + Math.cos(rad) * (RH + 6), CY + Math.sin(rad) * (RH + 6)); c.lineTo(CX + Math.cos(rad) * (RO + 4), CY + Math.sin(rad) * (RO + 4)); c.stroke();
      c.fillStyle = col;
      c.beginPath(); c.arc(CX + Math.cos(rad) * (RO + 4), CY + Math.sin(rad) * (RO + 4), 3, 0, 6.2832); c.fill();
    }
    // the split line between the two drums
    c.strokeStyle = 'rgba(255,209,102,0.10)'; c.setLineDash([4, 8]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(CX, 70); c.lineTo(CX, CY - RO - 10); c.moveTo(CX, CY + RO + 10); c.lineTo(CX, 540); c.stroke();
    c.setLineDash([]);
    return bgC;
  }
  function hexA(hex, a) { var v = parseInt(hex.slice(1), 16); return 'rgba(' + (v >> 16) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')'; }
  function uOf(n, t) { return (t - S.T) / n.app; }
  function draw(g, ctx) {
    ctx.drawImage(bgSprite(), 0, 0);
    if (!S) return;
    var pulse = S.pulse, i;
    // drifting motes, pulled toward the ring on big hits
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.motes.length; i++) {
      var m = S.motes[i], x = CX + Math.cos(m.a) * m.r, y = CY + Math.sin(m.a) * m.r;
      ctx.globalAlpha = 0.25 + 0.2 * pulse;
      ctx.fillStyle = Math.cos(m.a) < 0 ? PINK : CYAN;
      ctx.fillRect(x, y, m.z, m.z);
    }
    ctx.restore();
    // outer ring, beating with the song
    TA.glow(ctx, CX, CY, RO + 50, VIOLET, 0.08 + 0.1 * pulse + 0.2 * S.boom);
    ctx.save();
    ctx.strokeStyle = hexA(VIOLET, 0.35 + 0.4 * pulse); ctx.lineWidth = 2 + 2 * pulse;
    ctx.beginPath(); ctx.arc(CX, CY, RO + 8 + pulse * 3, 0, 6.2832); ctx.stroke();
    ctx.restore();
    for (var sk in S.spokeLit) {
      var rad = sk * Math.PI / 180, lv = S.spokeLit[sk];
      ctx.save(); ctx.globalAlpha = lv * 0.6; ctx.strokeStyle = sk == 90 || sk == 270 ? GOLD : Math.cos(rad) < 0 ? PINK : CYAN; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(CX + Math.cos(rad) * RH, CY + Math.sin(rad) * RH); ctx.lineTo(CX + Math.cos(rad) * RO, CY + Math.sin(rad) * RO); ctx.stroke(); ctx.restore();
    }
    drawDrum(ctx);
    drawNotes(ctx);
    drawPads(ctx);
  }
  function drawDrum(ctx) {
    var pL = Math.max(S.pad.L, S.ringHit.L), pR = Math.max(S.pad.R, S.ringHit.R);
    // drum faces
    ctx.save();
    ctx.fillStyle = hexA(PINK, 0.08 + 0.3 * pL);
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, RH - 7, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = hexA(CYAN, 0.08 + 0.3 * pR);
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, RH - 7, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (pL > 0.05) TA.glow(ctx, CX - 20, CY, RH + 30 * pL, PINK, 0.45 * pL);
    if (pR > 0.05) TA.glow(ctx, CX + 20, CY, RH + 30 * pR, CYAN, 0.45 * pR);
    // hit ring: left arc pink, right arc cyan, gold caps where big hits land
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 5 + 2 * S.pulse;
    ctx.shadowColor = PINK; ctx.strokeStyle = PINK;
    ctx.beginPath(); ctx.arc(CX, CY, RH, Math.PI / 2 + 0.2, Math.PI * 1.5 - 0.2); ctx.stroke();
    ctx.shadowColor = CYAN; ctx.strokeStyle = CYAN;
    ctx.beginPath(); ctx.arc(CX, CY, RH, -Math.PI / 2 + 0.2, Math.PI / 2 - 0.2); ctx.stroke();
    ctx.shadowColor = GOLD; ctx.strokeStyle = GOLD;
    ctx.beginPath(); ctx.arc(CX, CY, RH, -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12); ctx.stroke();
    ctx.beginPath(); ctx.arc(CX, CY, RH, Math.PI / 2 - 0.12, Math.PI / 2 + 0.12); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(CX, CY - RH + 8); ctx.lineTo(CX, CY + RH - 8); ctx.stroke(); ctx.restore();
  }
  function drawNotes(ctx) {
    var ns = S.notes, T = S.T, i, n, u, p, rr;
    var fadeIn = function (u) { return C((1.12 - u) / 0.14, 0, 1); };
    // tails first
    for (i = S.ni; i < ns.length; i++) {
      n = ns[i];
      if (n.t - T > n.app * 1.15) break;
      if (n.k !== 'hold' || (n.done && !n.fade) || (n.res === 'miss' && !n.fade)) continue;
      var u0 = n.act ? 0 : uOf(n, n.t), u1 = Math.min(1.1, uOf(n, n.te));
      if (u1 <= u0 || u1 < 0) continue;
      var a0 = notePos(n, Math.max(u0, -0.2)), a1 = notePos(n, u1);
      ctx.save();
      ctx.globalAlpha = (n.res === 'miss' || n.broke ? 0.35 * n.fade : 1) * fadeIn(Math.max(0, u0));
      ctx.lineCap = 'round';
      ctx.strokeStyle = hexA(SIDE_COL[n.side], n.act ? 0.55 : 0.32); ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
      ctx.strokeStyle = n.act ? '#eaffc0' : LIME; ctx.lineWidth = n.act ? 6 : 4;
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
      ctx.fillStyle = LIME; ctx.beginPath(); ctx.arc(a1.x, a1.y, 5, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    for (i = S.ni; i < ns.length; i++) {
      n = ns[i];
      if (n.t - T > n.app * 1.15) break;
      if (n.done && !n.fade) continue;
      if (n.res && n.res !== 'miss' && !n.act) continue;
      u = n.act ? 0 : uOf(n, n.t);
      if (u > 1.12) continue;
      if (n.res === 'miss' || n.broke) {
        if (!n.fade) continue;
        p = notePos(n, Math.max(-0.5, u));
        ctx.save(); ctx.globalAlpha = 0.5 * n.fade; ctx.strokeStyle = GREY; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, 6.2832); ctx.stroke(); ctx.restore();
        continue;
      }
      p = notePos(n, Math.max(u, -0.45));
      var al = fadeIn(u) * (u < 0 ? C(1 + u / 0.4, 0, 1) : 1);
      var sz = 0.72 + 0.28 * (1 - C(u, 0, 1));
      ctx.save(); ctx.globalAlpha = al;
      if (n.k === 'dbl') {
        rr = 17 * sz;
        TA.glow(ctx, p.x, p.y, rr * 2.4, GOLD, 0.55);
        ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.2832); ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = PINK; ctx.beginPath(); ctx.arc(p.x, p.y, rr + 4, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
        ctx.strokeStyle = CYAN; ctx.beginPath(); ctx.arc(p.x, p.y, rr + 4, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.42, 0, 6.2832); ctx.fill();
        if (n.hitL != null || n.hitR != null) { ctx.fillStyle = n.hitL != null ? PINK : CYAN; ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.42, 0, 6.2832); ctx.fill(); }
      } else {
        var col = SIDE_COL[n.side];
        rr = 12.5 * sz;
        TA.glow(ctx, p.x, p.y, rr * 2.3, col, 0.5);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.45, 0, 6.2832); ctx.fill();
        if (n.k === 'hold') { ctx.strokeStyle = LIME; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, rr + 3.5, 0, 6.2832); ctx.stroke(); }
      }
      ctx.restore();
      firstHint(ctx, n, p, u);
    }
  }
  function firstHint(ctx, n, p, u) {
    if (S.demo || u > 1 || u < 0.05) return;
    var key = n.k === 'tap' ? n.side : n.k;
    if (S.first[key] != null && S.first[key] !== n) return;
    S.first[key] = n;
    var txt = n.k === 'dbl' ? 'BOTH drums!' : n.k === 'hold' ? 'HOLD' : n.side === 'L' ? 'F · left' : 'J · right';
    var col = n.k === 'dbl' ? GOLD : n.k === 'hold' ? LIME : SIDE_COL[n.side];
    var ox = n.k === 'dbl' ? 52 : 0, oy = n.k === 'dbl' ? 0 : -24;
    ctx.save();
    ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,10,18,0.85)'; ctx.strokeText(txt, p.x + ox, p.y + oy);
    ctx.fillStyle = col; ctx.fillText(txt, p.x + ox, p.y + oy);
    ctx.restore();
  }
  function drawPads(ctx) {
    var y = 552, h = 70;
    ['L', 'R'].forEach(function (side) {
      var x = side === 'L' ? 14 : 206, w = 180, col = SIDE_COL[side], lit = S.pad[side];
      ctx.save();
      ctx.fillStyle = hexA(col, 0.07 + 0.28 * lit);
      TA.rrect(ctx, x, y, w, h, 16); ctx.fill();
      ctx.strokeStyle = hexA(col, 0.45 + 0.5 * lit); ctx.lineWidth = 2;
      TA.rrect(ctx, x, y, w, h, 16); ctx.stroke();
      ctx.restore();
      if (lit > 0.1) TA.glow(ctx, x + w / 2, y + h / 2, 90, col, 0.3 * lit);
      TA.text(ctx, side === 'L' ? 'F' : 'J', x + w / 2, y + 28, 26, col);
      TA.text(ctx, side === 'L' ? 'tap left · left drum' : 'tap right · right drum', x + w / 2, y + 54, 12, 'rgba(220,228,255,0.7)', 'center', '600');
    });
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var sc = secAtTime(Math.max(0, S.T));
    // multiplier pill
    var m = mult(S.combo), col = m >= 4 ? GOLD : m === 3 ? PINK : m === 2 ? CYAN : 'rgba(220,228,255,0.6)';
    ctx.save();
    ctx.fillStyle = 'rgba(17,21,34,0.8)'; TA.rrect(ctx, 14, 14, 64, 30, 15); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; TA.rrect(ctx, 14, 14, 64, 30, 15); ctx.stroke();
    ctx.restore();
    TA.text(ctx, 'x' + m, 46, 30, 18, col);
    var nm = nextMult(S.combo);
    if (nm) {
      var prevT = m === 1 ? 0 : m === 2 ? 10 : 30, f = (S.combo - prevT) / (nm - prevT);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(18, 48, 56, 3);
      ctx.fillStyle = col; ctx.fillRect(18, 48, 56 * f, 3);
    }
    TA.text(ctx, sc.bpm + ' BPM', CX, 24, 13, 'rgba(220,228,255,0.75)', 'center', '700');
    TA.text(ctx, (S.daily ? 'Part ' + Math.min(DAILY_SECS, sc.s + 1) + '/' + DAILY_SECS : 'Section ' + (sc.s + 1)), CX, 42, 15, '#fff');
    if (S.daily) {
      var prog = C(S.T / songEnd(), 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, 300, 24, 86, 8, 4); ctx.fill();
      ctx.fillStyle = LIME; TA.rrect(ctx, 300, 24, Math.max(8, 86 * prog), 8, 4); ctx.fill();
      TA.text(ctx, 'song', 343, 44, 11, 'rgba(220,228,255,0.6)', 'center', '600');
    } else {
      for (var i = 0; i < 5; i++) {
        var on = i < S.missRow, x = 310 + i * 17;
        ctx.save();
        ctx.fillStyle = on ? PINK : 'rgba(255,255,255,0.1)';
        ctx.beginPath(); ctx.arc(x, 28, 6, 0, 6.2832); ctx.fill();
        ctx.restore();
        if (on && S.missRow >= 3) TA.glow(ctx, x, 28, 14, PINK, 0.5);
      }
      TA.text(ctx, 'misses in a row', 344, 46, 11, 'rgba(220,228,255,0.6)', 'center', '600');
    }
    // banner
    if (S.banner) {
      var bt = S.banner.t, a = bt < 0.25 ? bt / 0.25 : bt > 2.3 ? (2.8 - bt) / 0.5 : 1;
      ctx.save(); ctx.globalAlpha = C(a, 0, 1);
      ctx.fillStyle = 'rgba(17,21,34,0.78)'; TA.rrect(ctx, 34, 66, W - 68, 56, 14); ctx.fill();
      ctx.strokeStyle = hexA(VIOLET, 0.6); ctx.lineWidth = 1.5; TA.rrect(ctx, 34, 66, W - 68, 56, 14); ctx.stroke();
      TA.text(ctx, S.banner.title, CX, 86, 17, '#fff');
      TA.text(ctx, S.banner.sub, CX, 107, 12.5, LIME, 'center', '700');
      ctx.restore();
    }
    // judgement + combo inside the drum
    if (S.jdg) {
      var jt = S.jdg.t, sc2 = jt < 0.08 ? 0.7 + jt / 0.08 * 0.4 : 1.1 - Math.min(0.1, jt - 0.08);
      ctx.save(); ctx.globalAlpha = C((0.8 - jt) / 0.25, 0, 1);
      ctx.font = '900 ' + Math.round((S.jdg.txt.length > 7 ? 15 : 19) * sc2) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,10,18,0.8)'; ctx.strokeText(S.jdg.txt, CX, CY - 12);
      ctx.fillStyle = S.jdg.col; ctx.fillText(S.jdg.txt, CX, CY - 12);
      if (S.jdg.sub) { ctx.font = '700 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(220,228,255,0.75)'; ctx.fillText(S.jdg.sub, CX, CY + 6); }
      ctx.restore();
    }
    if (S.combo >= 3) {
      TA.text(ctx, String(S.combo), CX, CY + 26, 20, '#fff');
      TA.text(ctx, 'combo', CX, CY + 42, 10, 'rgba(220,228,255,0.6)', 'center', '700');
    }
    if (S.T < 0 && !S.demo) {
      var cb = Math.ceil(-beatAt(S.T));
      if (cb >= 1 && cb <= 4) TA.text(ctx, cb === 4 ? 'Get ready' : String(cb), CX, CY - RO - 30, cb === 4 ? 18 : 24, GOLD);
    }
    if (S.danger > 0 && !S.daily) {
      ctx.save(); ctx.globalAlpha = 0.25 * S.danger; ctx.strokeStyle = PINK; ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10); ctx.restore();
    }
  }

  /* ---------- debug + proof ---------- */
  /* Independent checker: replays the chart as two hands and flags anything a
     player could not physically do. */
  function validate(notes) {
    var bad = [], last = { L: null, R: null }, holdOn = { L: null, R: null };
    var minSame = 9, minAny = 9, prev = null;
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i], sides = n.k === 'dbl' ? ['L', 'R'] : [n.side];
      if (i && n.t < notes[i - 1].t) bad.push([i, 'unsorted']);
      if (prev) { minAny = Math.min(minAny, n.t - prev.t); if (n.t - prev.t < 0.075) bad.push([i, 'two notes too close']); }
      prev = n;
      ['L', 'R'].forEach(function (s) { if (holdOn[s] && holdOn[s].te + 0.15 < n.t) holdOn[s] = null; });
      sides.forEach(function (s) {
        var h = holdOn[s];
        if (h && n.t < h.te + 0.18) bad.push([i, 'press during own hold']);
        var l = last[s];
        if (l != null) { minSame = Math.min(minSame, n.t - l); if (n.t - l < 0.15) bad.push([i, 'same drum too fast']); }
        last[s] = n.k === 'hold' ? n.te : n.t;
      });
      var other = n.k === 'dbl' ? null : n.side === 'L' ? 'R' : 'L';
      if (n.k === 'dbl' && (holdOn.L && n.t <= holdOn.L.te || holdOn.R && n.t <= holdOn.R.te)) bad.push([i, 'big hit during hold']);
      if (other && holdOn[other] && n.t <= holdOn[other].te) {
        if (n.k !== 'tap') bad.push([i, 'hold or big hit during other hold']);
        if (S.secs[n.s].L < 5) bad.push([i, 'cross hold too early in the song']);
      }
      if (n.k === 'hold') { if (!(n.te > n.t + 0.2)) bad.push([i, 'hold too short']); holdOn[n.side] = n; }
    }
    return { bad: bad, minSame: minSame, minAny: minAny };
  }
  /* Ghost: presses every note through the real judging code. jitter in seconds. */
  function ghost(jitter, rr) {
    var ev = [];
    S.notes.forEach(function (n) {
      var j = jitter ? C((rr() + rr() + rr() - 1.5) * jitter * 1.4, -jitter * 2, jitter * 2) : 0;
      if (n.k === 'dbl') {
        var j2 = jitter ? C((rr() - 0.5) * jitter, -jitter, jitter) : 0;
        ev.push({ t: n.t + j, s: 'L', d: 1 }, { t: n.t + j + j2, s: 'R', d: 1 }, { t: n.t + 0.05, s: 'L', d: 0 }, { t: n.t + 0.05, s: 'R', d: 0 });
      } else if (n.k === 'hold') ev.push({ t: n.t + j, s: n.side, d: 1 }, { t: n.te + 0.02, s: n.side, d: 0 });
      else ev.push({ t: n.t + j, s: n.side, d: 1 }, { t: n.t + j + 0.05, s: n.side, d: 0 });
    });
    ev.sort(function (a, b) { return a.t - b.t || a.d - b.d; });
    var end = S.notes.length ? S.notes[S.notes.length - 1].te || S.notes[S.notes.length - 1].t : 0;
    var k = 0, T = S.T;
    S.T = -1;
    while (S.T < end + 1) {
      var nt = S.T + 1 / 120;
      while (k < ev.length && ev[k].t <= nt) {
        var e = ev[k++];
        if (e.d) pressSide(STUB, e.s, e.t); else releaseSide(STUB, e.s, e.t);
      }
      S.T = nt;
      judgeTick(STUB, S.T);
    }
    void T;
    return { perfect: S.perfect, good: S.good, miss: S.miss, early: S.early, holds: S.holds, notes: S.notes.length };
  }
  if (/[?&]debug\b/.test(location.search)) {
    window.__drumRing = {
      S: function () { return S; },
      K: { W: W, H: H, CX: CX, CY: CY, RO: RO, RH: RH, PERF: PERF, GOOD: GOOD, CATCH: CATCH, SEC_BEATS: SEC_BEATS, DAILY_SECS: DAILY_SECS },
      timeAt: timeAt, beatAt: beatAt, secCfg: secCfg,
      /* build a whole song for a seed, validate it, then ghost-play it */
      proof: function (seed, sections, daily, jitter) {
        var keep = S, out;
        var fakeG = { rng: TA.rng(seed), mode: daily ? 'daily' : 'endless', stat: function () {} };
        try {
          newRun(fakeG, false);
          S.silent = true;
          ensureSec(daily ? DAILY_SECS : sections);
          if (!daily) S.notes = S.notes.filter(function (n) { return n.s < sections; });
          var v = validate(S.notes), per = [];
          S.secs.forEach(function (sc) { if (sc.s < (daily ? DAILY_SECS : sections)) per.push({ s: sc.s, bpm: sc.bpm, L: sc.L, notes: sc.notes, nps: sc.notes / (SEC_BEATS * 60 / sc.bpm), holds: 0, dbls: 0 }); });
          S.notes.forEach(function (n) { if (per[n.s]) { if (n.k === 'hold') per[n.s].holds++; if (n.k === 'dbl') per[n.s].dbls++; } });
          var gh = ghost(jitter || 0, TA.rng(seed + 1));
          out = { bad: v.bad, minSame: v.minSame, minAny: v.minAny, per: per, ghost: gh };
        } finally { S = keep; }
        return out;
      }
    };
  }

  /* ---------- wire up ---------- */
  var canvasEl = document.getElementById('game');
  function ptrUp(e) { if (TA.current) inputUp(TA.current, 'p' + (e.pointerId != null ? e.pointerId : 0)); }
  if (canvasEl) { canvasEl.addEventListener('pointerup', ptrUp); canvasEl.addEventListener('pointercancel', ptrUp); }

  TA.run({
    slug: 'drum-ring', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new song every run. Faster every section until five misses in a row.' },
      { id: 'daily', label: "Today's run", hint: 'One five-part song, the same for everyone today. Play it through and chase the top rank.' }
    ],
    seedSalt: 83,
    /* the count-in waits for the player's first touch (a free drum hit) */
    waitForInput: true, waitText: 'Tap a drum to start the song',
    setup: function (g) { newRun(g, false); },
    update: function (g, dt, raw) {
      if (!S) return;
      if (S.dead || S.finished) {
        S.deadT += raw;
        visuals(raw);
        if (S.deadT > (S.dead ? 1.0 : 0.4)) finish(g);
        return;
      }
      advance(g, raw);
      sectionTick(g);
      schedule();
      visuals(raw);
      if (S.daily && S.T > songEnd() + 0.6) { S.finished = true; S.deadT = 0; }
    },
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        if (!S.demo) { newRun({ rng: TA.rng(5), mode: 'endless', stat: function () {} }, true); demoReset(); }
        S.T += dt; S.frameMs = performance.now();
        ensureSec(secAtTime(S.T).s + 2);
        if (S.T > timeAt(SEC_BEATS * 4)) demoReset();
        demoPlay(g, dt);
        judgeTick(g, S.T);
        sectionTick(g);
        visuals(dt);
        S.banner = null;
      } else visuals(dt);
    },
    key: function (g, code) { var s = KEYMAP[code]; if (s) inputDown(g, 'k' + code, s); },
    keyup: function (g, code) { inputUp(g, 'k' + code); },
    onResume: function () { if (S) S.aoff = null; },
    onPause: function () { if (!S) return; S.srcs = {}; S.held = { L: 0, R: 0 }; },
    down: function (g, p, e) { inputDown(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0), p.x < W / 2 ? 'L' : 'R'); },
    up: function (g, p, info, e) { inputUp(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0)); }
  });
})();
