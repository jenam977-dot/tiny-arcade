/* Ribbon Beat — follow a glowing ribbon and tap its pulse beads on the beat.
   A ribbon scrolls down the screen in time with a song that is synthesized
   live with TA.tone (no audio files). Keep your cursor on the ribbon where it
   crosses the hit line (finger, mouse or left/right keys) and tap when a pulse
   bead reaches the line. Staying on the ribbon fills the glow meter, which
   multiplies your score; drifting off drains it and dims the music.
   Songs are built from four-bar sections that grow from gentle curves to
   sway, weave, zigzags, double beads, sharp zigzags and wide drifts.
   Fairness: every ribbon is built from keyframes whose lateral speed is
   capped, then smoothed twice with a box filter at least 0.15 s wide, so its
   lateral speed never exceeds VMAX and its lateral acceleration never exceeds
   AMAX (2 * VLIM / 0.15 s). Corners never come closer than MIN_REV seconds.
   The debug hook re-checks every generated song numerically and runs a
   motor-limited follower (keyboard speed and ramp) along it.
   Endless: a set list of five songs (a forgiving warm-up first, the Finale
   last), then Encore songs where the glow fades on its own, so every run
   ends. Star beads sit just off the ribbon: swing out for big points, at the
   cost of glow while you are off it.
   Touch: the only finger on the screen steers, and its touch-down still
   hits a bead in reach; putting it down again where no bead is near is free.
   Today's run: one seeded 90-second song for everyone today.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, LINE = 520, VS = 290;  // hit line y, scroll px per second
  var SR = 120;                                              // ribbon samples per second
  var VMAX = 300, VLIM = VMAX * 0.92, AMAX = 4200, MIN_C = 0.15, MIN_REV = 0.25; // fairness limits
  var KEY_SPEED = 470, KEY_RAMP = 0.06;
  var PERF = 0.05, GOOD = 0.11, MIN_GAP = 0.14;
  var XMIN = 72, XMAX = 328;
  var BG = '#080A12', BG2 = '#111522', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6',
    LIME = '#A3E635', GOLD = '#FFD166', INK = '#E6EAFF', GREY = '#7C84A6';
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  var TIERS = [
    { name: 'Gentle curves', sub: 'Stay on the ribbon', col: VIOLET },
    { name: 'Sway', sub: 'Follow the swing', col: BLUE },
    { name: 'Weave', sub: 'Beads between the beats', col: CYAN },
    { name: 'Zigzag', sub: 'Tap on every corner', col: CYAN },
    { name: 'Double beads', sub: 'Tap tap!', col: PINK },
    { name: 'Sharp zigzag', sub: 'Quick corners', col: PINK },
    { name: 'Drift', sub: 'Wide sweeps', col: GOLD }
  ];
  var ADJ = ['Velvet', 'Neon', 'Silver', 'Midnight', 'Paper', 'Glass', 'Electric', 'Sleepy', 'Golden', 'Cobalt', 'Lunar', 'Coral'];
  var NOUN = ['Tide', 'Kites', 'Rivers', 'Lanterns', 'Comets', 'Static', 'Gardens', 'Signals', 'Echoes', 'Harbor', 'Orbit', 'Waves'];
  var PROGS = [[0, 9, 5, 7], [9, 5, 0, 7], [0, 7, 9, 5], [5, 7, 0, 9], [0, 5, 9, 7]];
  var KEYS = [0, 2, 3, 5, 7];
  /* Endless is a set list: five songs, the last one the Finale, then Encore
     songs that keep going until the glow runs out. Song 1 is a forgiving
     warm-up: full glow, slow drain, no cost for a stray tap. */
  var SET = [
    { name: 'Opener', bpm: 92, w: 40, tiers: [0, 0, 1] },
    { name: 'Second Wind', bpm: 100, w: 35, tiers: [0, 1, 2, 1] },
    { name: 'Crosswind', bpm: 108, w: 32, tiers: [1, 2, 3, 2] },
    { name: 'Double Time', bpm: 116, w: 30, tiers: [2, 3, 4, 4] },
    { name: 'Finale', bpm: 124, w: 28, tiers: [3, 4, 5, 4, 5, 6] }
  ];
  var NSET = SET.length;
  /* glow rules per song: drain per second off the ribbon, cost of a missed
     bead, cost of a stray tap, and (Encore only) a fade that never stops */
  function rules(idx, daily, tier) {
    // Today's run is one long song: its rules rise with the section, gentle to firm
    if (daily) { var tq = Math.max(0, tier || 0); return { drain: 0.06 + 0.022 * tq, miss: 0.025 + 0.007 * tq, stray: tq ? 0.03 : 0, fade: 0 }; }
    if (idx >= NSET) { var e = idx - NSET; return { drain: 0.32 + 0.04 * e, miss: 0.1 + 0.015 * e, stray: 0.04, fade: 0.08 + 0.06 * e }; }
    return [
      { drain: 0.05, miss: 0.02, stray: 0, fade: 0 },
      { drain: 0.13, miss: 0.045, stray: 0.02, fade: 0 },
      { drain: 0.19, miss: 0.06, stray: 0.03, fade: 0 },
      { drain: 0.23, miss: 0.07, stray: 0.03, fade: 0 },
      { drain: 0.27, miss: 0.08, stray: 0.03, fade: 0 }
    ][idx];
  }
  /* each song has its own stage lights */
  var PALS = [
    { a: VIOLET, b: BLUE, sky: '#151033' },
    { a: BLUE, b: CYAN, sky: '#0d1a33' },
    { a: CYAN, b: LIME, sky: '#0c2229' },
    { a: PINK, b: VIOLET, sky: '#2a1030' },
    { a: GOLD, b: PINK, sky: '#2b1a12' },
    { a: LIME, b: CYAN, sky: '#122612' }
  ];
  function palOf(idx, daily) { return daily ? PALS[2] : PALS[Math.min(idx, NSET)]; }
  var STAR_OFF = 30, STAR_R = 26, STAR_PTS = 300;

  function mult(gl) { return gl >= 0.85 ? 4 : gl >= 0.6 ? 3 : gl >= 0.35 ? 2 : 1; }

  /* ---------- song generator ---------- */
  /* o = { bpm, tiers:[...], x0, w, t0, idx, name } -> song */
  function genSong(seed, o) {
    var r = TA.rng(seed);
    var bpm = o.bpm, beat = 60 / bpm, bar = 4 * beat, step = beat / 4;
    var nsec = o.tiers.length, dur = (nsec * 4 + 2) * bar;   // count-in bar + sections + outro bar
    var kf = [[0, o.x0]], lastT = 0, lastX = o.x0;
    function go(t, x) {
      x = C(x, XMIN, XMAX);
      var dt = t - lastT;
      if (dt <= 1e-6) return;
      var lim = VLIM * dt;
      x = C(x, lastX - lim, lastX + lim);
      kf.push([t, x]); lastT = t; lastX = x;
    }
    var secs = [{ t: 0, tier: -1, c: 0.4 }], beads = [], corners = [];
    // count-in: hold for half a bar, then drift toward the middle
    go(bar / 2, o.x0);
    go(bar, lastX + (200 - lastX) * 0.4);
    var lastBead = -9, pw = r.int(3, 6);
    function bead(t, kind) {
      if (t - lastBead < MIN_GAP - 1e-9) return;
      pw = C(pw + r.pick([-2, -1, -1, 1, 1, 2, 0]), 1, 10);
      var pair = t - lastBead < beat * 0.6;
      if (pair) beads[beads.length - 1].dbl = true;
      beads.push({ t: t, p: pw, dbl: pair, pair: pair, kind: kind });
      lastBead = t;
    }
    function pattern(ts, bars, pats) {
      for (var m = 0; m < bars; m++) {
        var pt = r.pick(pats);
        for (var i = 0; i < pt.length; i++) bead(ts + m * bar + pt[i] * step, 0);
      }
    }
    function sine(ts, te, A, P) {
      var center = C(lastX, XMIN + A, XMAX - A), dir = lastX > 200 ? -1 : 1;
      for (var t = ts + step; t <= te + 1e-9; t += step) go(t, center + dir * A * Math.sin(2 * Math.PI * (t - ts) / P));
    }
    function zig(ts, te, seg, A, drift) {
      // keep moving the way the ribbon already goes, so no extra corner appears at the join
      var prev = kf.length > 1 ? kf[kf.length - 2][1] : lastX, mv = lastX - prev;
      var center = C(lastX, XMIN + A, XMAX - A), dir = Math.abs(mv) > 1 ? (mv > 0 ? 1 : -1) : (lastX > 200 ? -1 : 1), k = 0;
      for (var t = ts + seg; t <= te + 1e-9; t += seg) {
        center = C(center + r.range(-drift, drift), XMIN + A, XMAX - A);
        go(t, center + dir * A); dir = -dir; k++;
        corners.push(t);
      }
    }
    for (var j = 0; j < nsec; j++) {
      var tier = o.tiers[j], ts = (1 + 4 * j) * bar, te = ts + 4 * bar, c = 0.4, seg, A;
      if (tier === 0) {
        c = 0.5; sine(ts, te, r.range(45, 70), 4 * bar);
        pattern(ts, 4, [[0, 8], [0, 8], [0, 8, 12]]);
      } else if (tier === 1) {
        c = 0.4; sine(ts, te, r.range(80, 105), 2 * bar);
        pattern(ts, 4, [[0, 4, 8], [0, 8, 12], [0, 4, 12], [0, 4, 8, 12]]);
      } else if (tier === 2) {
        c = Math.max(0.2, 0.45 * beat);
        for (var t2 = ts + beat; t2 <= te + 1e-9; t2 += beat) {
          var nx = lastX + r.range(-1, 1) * Math.min(115, VLIM * beat * 0.8);
          if (nx < XMIN + 20 || nx > XMAX - 20) nx = 2 * lastX - nx;
          go(t2, nx);
        }
        pattern(ts, 4, [[0, 6, 8, 14], [2, 6, 10, 14], [0, 4, 6, 12], [0, 6, 12], [0, 6, 8, 12]]);
      } else if (tier === 3) {
        seg = beat; A = Math.min(110, VLIM * seg / 2 * 0.95);
        c = Math.max(MIN_C, 0.3 * seg); zig(ts, te, seg, A, 22);
        pattern(ts, 4, [[0, 4, 8, 12], [0, 4, 8, 12], [0, 8, 12]]);
      } else if (tier === 4) {
        c = 0.35; sine(ts, te, r.range(70, 95), 2 * bar);
        var dp = [[0, 2, 8, 10], [4, 6, 12, 14], [0, 2, 8, 12], [0, 4, 6, 12], [0, 6, 8, 10]];
        if (step >= MIN_GAP) dp.push([0, 1, 8, 9], [0, 4, 5, 12]);
        pattern(ts, 4, dp);
      } else if (tier === 5) {
        seg = beat / 2 >= 0.3 ? beat / 2 : beat; A = Math.min(seg === beat ? 120 : 70, VLIM * seg / 2 * 0.95);
        c = Math.max(MIN_C, 0.3 * seg); zig(ts, te, seg, A, 10);
        var sp = seg === beat ? [[0, 4, 8, 12], [0, 2, 4, 8, 12], [0, 4, 8, 10, 12]] : [[0, 2, 4, 6, 8, 12], [0, 4, 6, 8, 12, 14], [0, 2, 4, 8, 10, 12]];
        pattern(ts, 4, sp);
      } else {
        c = Math.max(0.2, 0.4 * beat);
        var side = lastX > 200 ? -1 : 1;
        for (var t6 = ts + 2 * beat; t6 <= te + 1e-9; t6 += 2 * beat) { go(t6, side > 0 ? r.range(268, 320) : r.range(80, 132)); side = -side; }
        pattern(ts, 4, [[0, 3, 6, 8, 12], [0, 3, 6, 10, 12], [0, 2, 8, 11, 14], [0, 6, 8, 10]]);
      }
      secs.push({ t: ts, tier: tier, c: c });
    }
    // outro: settle and hold still
    var to = (1 + 4 * nsec) * bar;
    secs.push({ t: to, tier: -2, c: 0.4 });
    go(to + bar / 2, lastX); go(dur, lastX);
    // sample, then smooth with two passes of a box filter
    // one window for the whole song (a window that changed width mid-curve would jump):
    // the narrowest any of its sections asks for, never under MIN_C
    var cw = 9;
    for (var q0 = 1; q0 < secs.length - 1; q0++) cw = Math.min(cw, secs[q0].c);
    cw = Math.max(MIN_C, Math.min(cw, 0.4));
    var n = Math.ceil(dur * SR) + 1, raw = new Float32Array(n), x = new Float32Array(n), h = Math.max(1, Math.round(cw * SR / 2));
    var ki = 0;
    for (var i = 0; i < n; i++) {
      var tt = i / SR;
      while (ki < kf.length - 2 && kf[ki + 1][0] <= tt) ki++;
      var a = kf[ki], b = kf[Math.min(kf.length - 1, ki + 1)];
      raw[i] = b[0] > a[0] ? a[1] + (b[1] - a[1]) * C((tt - a[0]) / (b[0] - a[0]), 0, 1) : a[1];
    }
    function box(src, dst) {
      var pre = new Float64Array(n + 1);
      for (var q = 0; q < n; q++) pre[q + 1] = pre[q] + src[q];
      for (q = 0; q < n; q++) {
        var lo = q - h, hi = q + h, s = 0;
        // pad with the end values
        if (lo < 0) { s += -lo * src[0]; lo = 0; }
        if (hi > n - 1) { s += (hi - n + 1) * src[n - 1]; hi = n - 1; }
        s += pre[hi + 1] - pre[lo];
        dst[q] = s / (2 * h + 1);
      }
    }
    box(raw, x); box(x, raw);
    var song = {
      idx: o.idx, name: o.name, bpm: bpm, beat: beat, bar: bar, step: step, t0: o.t0, dur: dur, end: o.t0 + dur,
      w: o.w, x: raw, n: n, secs: secs, corners: corners, tiers: o.tiers,
      key: r.pick(KEYS), prog: r.pick(PROGS), beadsEnd: o.t0 + to, outro: o.t0 + to
    };
    for (i = 0; i < beads.length; i++) beads[i].t += o.t0;
    for (i = 0; i < secs.length; i++) secs[i].t += o.t0;
    song.beads = beads;
    song.endX = raw[n - 1];
    // star beads: optional detours just outside the ribbon, never near a bead
    song.stars = [];
    if (o.stars) {
      var lastStar = -9;
      for (var bb = 0; bb < nsec * 4; bb++) {
        if (o.tiers[Math.floor(bb / 4)] < 1 || r() > o.stars) continue;
        var cands = [];
        for (var sp = 2; sp < 16; sp += 2) {
          var tc = o.t0 + (1 + bb) * bar + sp * step, clear = tc - lastStar > 1.2;
          for (var q = 0; q < beads.length && clear; q++) if (Math.abs(beads[q].t - tc) < 0.26) clear = false;
          if (clear) cands.push(tc);
        }
        if (!cands.length) continue;
        var ts0 = r.pick(cands), rx0 = songX(song, ts0), side = rx0 < 200 ? 1 : -1;
        song.stars.push({ t: ts0, x: rx0 + side * (o.w + STAR_OFF), star: true });
        lastStar = ts0;
      }
    }
    return song;
  }

  function songX(s, tau) {
    var f = (tau - s.t0) * SR;
    if (f <= 0) return s.x[0];
    if (f >= s.n - 1) return s.x[s.n - 1];
    var i = f | 0, k = f - i;
    return s.x[i] + (s.x[i + 1] - s.x[i]) * k;
  }

  function endlessOpts(k, x0, t0, rng) {
    if (k < NSET) {
      var sl = SET[k];
      return { bpm: sl.bpm, tiers: sl.tiers.slice(), x0: x0, t0: t0, w: sl.w, idx: k, name: sl.name, stars: [0, 0.3, 0.38, 0.45, 0.45][k] };
    }
    // Encore: five sections drawn from the hardest kinds, a little faster and narrower each time
    var e = k - NSET, tiers = [];
    for (var j = 0; j < 5; j++) tiers.push(rng.pick(j < 2 ? [3, 4, 5] : [4, 5, 6]));
    return { bpm: Math.min(170, 132 + 6 * e), tiers: tiers, x0: x0, t0: t0, w: Math.max(22, 27 - 2 * e), idx: k, name: rng.pick(ADJ) + ' ' + rng.pick(NOUN), stars: 0.45 };
  }
  function dailyOpts(rng) {
    var bpm = 100 + rng.int(0, 4) * 4, bar = 240 / bpm;
    var nsec = Math.max(6, Math.round((90 / bar - 2) / 4)), tiers = [];
    for (var j = 0; j < nsec; j++) tiers.push(Math.min(6, Math.round(j * 6 / (nsec - 1))));
    return { bpm: bpm, tiers: tiers, x0: 200, t0: 0, w: 31, idx: 0, name: rng.pick(ADJ) + ' ' + rng.pick(NOUN), stars: 0.3 };
  }

  /* ---------- run state ---------- */
  var S = null;
  function newRun(g, demo) {
    var seed = Math.floor(g.rng() * 4294967296);
    S = {
      rng: TA.rng(seed), seed: seed, daily: g.mode === 'daily', demo: !!demo, phase: 'play',
      T: 0, frameMs: performance.now(), aoff: null, songs: [], beads: [], bi: 0,
      cx: 200, kv: 0, glow: 1, bright: 1, on: true, onT: 0, playT: 0, rp: 0,
      combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, stray: 0, cleared: 0, topBpm: 0,
      nSongs: 0, trail: [], banner: null, secIdx: -1, curSong: 0, steerId: null, step: { s: 0, k: 0 }, deadT: 0,
      beatPulse: 0, barPulse: 0, hitGlow: 0, lastBeat: -1, warnT: 0, offWarned: false,
      stars: [], si: 0, starHits: 0, lastTap: -9, seen: {}, callout: null, setDone: false, firstHits: 0, lastSoloDown: -9,
      eq: new Float32Array(16)
    };
    addSong(g);
    if (!demo) { g.stat('song', songLabel(0)); g.stat('combo', 0); }
  }
  function addSong() {
    var last = S.songs[S.songs.length - 1], k = S.nSongs++;
    var o = S.daily ? dailyOpts(S.rng) : endlessOpts(k, last ? last.endX : 200, last ? last.end : 0, S.rng);
    var s = genSong(Math.floor(S.rng() * 4294967296), o);
    S.songs.push(s);
    for (var i = 0; i < s.beads.length; i++) S.beads.push(s.beads[i]);
    for (i = 0; i < s.stars.length; i++) S.stars.push(s.stars[i]);
    return s;
  }
  function songAt(tau) {
    for (var i = S.songs.length - 1; i >= 0; i--) if (tau >= S.songs[i].t0) return S.songs[i];
    return S.songs[0];
  }
  function ribX(tau) { return songX(songAt(tau), tau); }
  function secAt(s, tau) { var sec = s.secs[0]; for (var i = 0; i < s.secs.length; i++) if (s.secs[i].t <= tau) sec = s.secs[i]; return sec; }
  function nowT() { return S.T + C((performance.now() - S.frameMs) / 1000, 0, 0.05); }
  function curW() { return songAt(S.T).w; }
  function songLabel(idx) { return S.daily ? '1' : idx < NSET ? (idx + 1) + '/' + NSET : 'E' + (idx - NSET + 1); }
  function songTitle(s) {
    if (S.daily) return { title: "Today's song", sub: s.name + ' · ' + s.bpm + ' BPM', col: VIOLET };
    if (s.idx === NSET - 1) return { title: 'FINALE', sub: 'Last song of the set · ' + s.bpm + ' BPM', col: GOLD };
    if (s.idx >= NSET) return { title: 'ENCORE ' + (s.idx - NSET + 1), sub: 'Bonus song · the glow now fades on its own', col: LIME };
    return { title: 'Song ' + (s.idx + 1) + ' of ' + NSET, sub: s.name + ' · ' + s.bpm + ' BPM' + (s.idx === 0 ? ' · warm-up' : ''), col: palOf(s.idx).a };
  }

  /* ---------- audio ---------- */
  function snd(o) { if (o.v) o.v *= 0.35 + 0.65 * S.bright; TA.tone(o); }
  function fq(base, semi) { return base * Math.pow(2, semi / 12); }
  function chord(s, bar) { var root = s.prog[bar % 4]; return { root: root, third: root === 9 ? 3 : 4 }; }
  function playStep(s, k, at) {
    var bar = Math.floor(k / 16), pos = k % 16, nb = s.tiers.length * 4 + 2;
    var tier = bar === 0 || bar >= nb - 1 ? -1 : s.tiers[Math.floor((bar - 1) / 4)];
    var bright = S.bright > 0.6, key = s.key;
    if (bar === 0) { // count-in
      if (pos % 4 === 0) snd({ f: pos === 0 ? 1760 : 1320, d: 0.04, type: 'square', v: 0.06, at: at });
      if (pos === 8 || pos === 12) snd({ noise: true, f: 7000, hp: true, d: 0.03, v: 0.04, at: at });
      return;
    }
    var ch = chord(s, bar - 1), bass = 55 * Math.pow(2, key / 12);
    if (bar >= nb - 1) { // outro: one long chord
      if (pos === 0) {
        snd({ f: fq(bass, 0) * 2, d: 1.6, type: 'sine', v: 0.2, at: at });
        [0, 4, 7, 12].forEach(function (st, i) { snd({ f: fq(bass * 4, st), d: 1.4, type: 'triangle', v: 0.05, at: at + i * 0.05 }); });
      }
      return;
    }
    // kick
    if (pos === 0 || pos === 8 || (tier >= 2 && (pos === 4 || pos === 12)) || (tier >= 5 && pos === 10)) snd({ f: 130, f2: 42, d: 0.2, type: 'sine', v: 0.42, at: at });
    // snare / clap
    if (tier >= 1 && (pos === 4 || pos === 12)) snd({ noise: true, f: 1900, f2: 700, d: 0.13, v: 0.13, at: at });
    // hats (dropped when the music dims)
    if (bright) {
      if (pos % 4 === 2) snd({ noise: true, f: 8000, hp: true, d: 0.03, v: 0.045, at: at });
      else if (tier >= 4 && pos % 2 === 1) snd({ noise: true, f: 9000, hp: true, d: 0.018, v: 0.022, at: at });
    }
    // bass
    if (pos === 0 || pos === 8 || (tier >= 3 && pos === 10) || (tier >= 5 && pos === 14)) {
      var bf = fq(bass, ch.root) * (pos === 10 ? 2 : 1);
      snd({ f: bf * 2, d: 0.28, type: bright ? 'triangle' : 'sine', v: 0.2, at: at });
    }
    // pad chord at each bar
    if (pos === 0) [0, ch.third, 7].forEach(function (st) { snd({ f: fq(bass * 4, ch.root + st), d: s.bar * 0.95, type: 'sine', v: 0.035, at: at }); });
    // arpeggio (only while bright)
    if (bright && tier >= 2 && pos % 2 === 0) {
      var arp = [0, ch.third, 7, 12, 7, ch.third, 12, 7][(pos / 2) % 8];
      snd({ f: fq(bass * 8, ch.root + arp), d: 0.09, type: 'square', v: 0.022, at: at });
    }
  }
  function schedule() {
    var ac = null;
    if (!S.demo && S.phase === 'play') { try { ac = TA.isMuted() ? null : TA.audioContext(); } catch (er) { ac = null; } }
    if (ac) {
      var rawOff = ac.currentTime - S.T;
      if (S.aoff == null || Math.abs(rawOff - S.aoff) > 0.06) S.aoff = rawOff;
      else S.aoff += (rawOff - S.aoff) * 0.03;
    }
    var look = S.T + 0.12, st = S.step;
    for (var guard = 0; guard < 64; guard++) {
      var s = S.songs[st.s];
      if (!s) break;
      var tk = s.t0 + st.k * s.step;
      if (tk >= s.end - 1e-6) { st.s++; st.k = 0; continue; }
      if (tk > look) break;
      if (ac && tk >= S.T - 0.02) {
        var at = tk + S.aoff - ac.currentTime;
        if (at >= -0.015) playStep(s, st.k, Math.max(0, at));
      }
      st.k++;
    }
  }
  function beadSound(b, quality) {
    var s = songAt(b.t), base = 392 * Math.pow(2, s.key / 12);
    snd({ f: TA.note(b.p, base), d: 0.22, type: 'triangle', v: quality ? 0.2 : 0.14 });
    snd({ f: TA.note(b.p, base) * 2, d: 0.12, type: 'sine', v: quality ? 0.1 : 0.06, at: 0.01 });
  }

  /* ---------- play ---------- */
  /* solo: the touch-down of the only finger on the screen. That finger also
     steers, so putting it down (or back down) where no bead is in reach is
     free: only a second solo touch within 0.4 s (mashing) counts as a stray. */
  function tap(g, solo) {
    if (!S || S.phase !== 'play') return;
    var tt = nowT(), best = null, mash = tt - S.lastTap < 0.4;
    S.lastTap = tt;
    for (var i = S.bi; i < S.beads.length; i++) {
      var b = S.beads[i];
      if (b.t > tt + GOOD) break;
      if (b.judged) continue;
      if (Math.abs(b.t - tt) <= GOOD) { best = b; break; }
    }
    if (!best) {
      // a star bead in reach, with the orb out beside it
      for (i = S.si; i < S.stars.length; i++) {
        var st = S.stars[i];
        if (st.t > tt + GOOD) break;
        if (st.judged || Math.abs(st.t - tt) > GOOD) continue;
        if (Math.abs(S.cx - st.x) <= STAR_R) { starHit(g, st, Math.abs(st.t - tt) <= PERF); return; }
      }
      var soloFree = solo && tt - S.lastSoloDown > 0.4;
      if (solo) S.lastSoloDown = tt;
      // a tap with no bead in reach breaks the combo and (after song 1) costs a little glow,
      // so mashing never pays; taps in the count-in and the outro are free
      var cs = songAt(tt), free = soloFree || tt - cs.t0 < cs.bar || tt >= cs.outro, near = null;
      for (i = S.bi; i < S.beads.length && S.beads[i].t < tt + 0.4; i++) if (!S.beads[i].judged && Math.abs(S.beads[i].t - tt) < 0.4) { near = S.beads[i]; break; }
      if (!free) {
        // tapping again within 0.4 s of the last tap is mashing, and costs extra
        S.stray++; S.combo = 0; S.glow = Math.max(0, S.glow - rules(cs.idx, S.daily, secAt(cs, tt).tier).stray - (mash ? 0.04 : 0));
        if (!S.demo) { g.stat('combo', 0); g.sfx('tick'); g.fx.text(C(S.cx, 70, W - 70), LINE - 34, near ? (near.t > tt ? 'too early' : 'too late') : 'no bead', GREY, 14); }
      } else if (!S.demo && !soloFree) TA.tone({ f: 900, d: 0.03, type: 'triangle', v: 0.05 });
      if (!S.demo && !soloFree) S.tapRing = { x: S.cx, t: 0, ok: false };
      return;
    }
    if (solo) S.lastSoloDown = tt;
    var d = best.t - tt, perfect = Math.abs(d) <= PERF, onR = Math.abs(S.cx - ribX(best.t)) <= songAt(best.t).w * 1.15;
    best.judged = perfect ? 'P' : 'G'; best.off = d;
    var m = mult(S.glow), pts = (perfect ? 100 : 50) * m * (onR ? 1 : 0.5) + Math.min(S.combo, 50);
    S.combo++; if (S.combo > S.maxCombo) S.maxCombo = S.combo;
    if (perfect) S.perfect++; else S.good++;
    S.glow = Math.min(1, S.glow + (perfect ? 0.03 : 0.01));
    S.hitGlow = 1;
    if (S.demo) return;
    S.firstHits++;
    g.addScore(pts);
    g.stat('combo', S.combo);
    beadSound(best, perfect);
    var bx = ribX(best.t), col = best.dbl ? PINK : GOLD;
    g.fx.burst(bx, LINE, col, perfect ? 18 : 10, perfect ? 260 : 170, 3);
    g.fx.spray(bx, LINE - 4, perfect ? '#ffffff' : col, perfect ? 8 : 4, -Math.PI / 2, 0.9, 340, 260);
    g.fx.ring(bx, LINE, perfect ? '#ffffff' : col, perfect ? 50 : 34, 0.32);
    if (perfect) g.fx.ring(bx, LINE, col, 80, 0.45);
    var word = S.firstHits === 1 ? 'NICE!' : perfect ? 'PERFECT' : (d > 0 ? 'early' : 'late');
    g.fx.text(C(bx, 90, W - 90), LINE - 44, word + (onR ? '' : ' · half (off ribbon)'), perfect || S.firstHits === 1 ? GOLD : CYAN, perfect ? 17 : 14);
    if (S.combo > 0 && S.combo % 25 === 0) { g.fx.text(W / 2, 300, S.combo + ' COMBO', PINK, 26); g.sfx('combo', Math.min(13, S.combo / 25 + 4)); g.fx.flash(PINK, 0.12); }
    if (perfect) g.buzz(6);
    S.tapRing = { x: S.cx, t: 0, ok: true };
  }

  function starHit(g, st, perfect) {
    st.judged = 'S';
    var m = mult(S.glow), pts = (perfect ? STAR_PTS * 1.5 : STAR_PTS) * m;
    S.starHits++;
    S.hitGlow = 1;
    if (S.demo) return;
    g.addScore(pts);
    g.fx.burst(st.x, LINE, CYAN, 26, 300, 3.2);
    g.fx.burst(st.x, LINE, '#ffffff', 10, 200, 2.4);
    g.fx.ring(st.x, LINE, CYAN, 70, 0.4);
    g.fx.text(C(st.x, 70, W - 70), LINE - 48, 'STAR +' + pts, CYAN, 18);
    g.sfx('coin', 7); g.buzz(10);
    S.tapRing = { x: S.cx, t: 0, ok: true };
  }

  function missBead(g, b) {
    b.judged = 'M';
    var k = songAt(b.t).idx;
    S.miss++; S.combo = 0;
    S.glow = Math.max(0, S.glow - rules(k, S.daily, secAt(songAt(b.t), b.t).tier).miss);
    if (S.demo) return;
    g.stat('combo', 0);
    g.sfx('miss');
    g.fx.text(ribX(b.t), LINE - 30, 'miss', '#ff6b8b', 14);
    g.fx.shake(2.5, 0.12);
  }

  function steer(g, dt) {
    var dir = 0;
    if (g.keys.ArrowLeft || g.keys.KeyA) dir -= 1;
    if (g.keys.ArrowRight || g.keys.KeyD) dir += 1;
    var target = dir * KEY_SPEED, rate = KEY_SPEED / KEY_RAMP * dt;
    S.kv = S.kv + C(target - S.kv, -rate, rate);
    if (dir === 0 && Math.abs(S.kv) < 1) S.kv = 0;
    S.cx = C(S.cx + S.kv * dt, 12, W - 12);
  }

  function advance(g, dt) {
    if (S.glow <= 0 && !S.demo) { die(g); return; } // emptied by a tap since the last frame
    S.T += dt; S.frameMs = performance.now();
    var cur = songAt(S.T), last = S.songs[S.songs.length - 1];
    if (!S.daily && S.T > last.end - 5) addSong(g);
    if (!S.demo) steer(g, dt);
    var rx = ribX(S.T), w = cur.w;
    S.on = Math.abs(S.cx - rx) <= w;
    var counting = S.T - cur.t0 < cur.bar || S.T >= cur.outro;
    S.playT += dt;
    var R0 = rules(cur.idx, S.daily, secAt(cur, S.T).tier);
    if (S.on) {
      S.onT += dt;
      if (!counting) S.glow = Math.min(1, S.glow + 0.05 * dt);
      S.rp += dt * 12 * mult(S.glow);
      if (S.rp >= 1 && !S.demo) { var add = Math.floor(S.rp); S.rp -= add; g.addScore(add); }
      S.offWarned = false;
    } else if (!counting) {
      S.glow = Math.max(0, S.glow - R0.drain * dt);
      if (!S.offWarned && !S.demo) { S.offWarned = true; g.sfx('whoosh'); }
    }
    // in the Encore the glow also fades on its own, more every song: only beads keep it up,
    // and a few Encore songs in even a flawless player can no longer outrun it
    if (!counting && R0.fade) S.glow = Math.max(0, S.glow - R0.fade * dt);
    S.bright += ((S.on ? 1 : 0.2) - S.bright) * Math.min(1, dt * 6);
    // beads that passed
    while (S.bi < S.beads.length && (S.beads[S.bi].judged || S.beads[S.bi].t < S.T - GOOD)) {
      if (!S.beads[S.bi].judged) missBead(g, S.beads[S.bi]);
      S.bi++;
    }
    while (S.si < S.stars.length && (S.stars[S.si].judged || S.stars[S.si].t < S.T - GOOD)) S.si++;
    // first sight of a star bead: a callout while it is still high on the screen
    if (!S.seen.star && !S.demo) {
      var ns = S.stars[S.si];
      if (ns && ns.t - S.T < 1.6) { S.seen.star = true; S.callout = { title: 'NEW: star beads', sub: 'Swing out beside the ribbon and tap · +' + STAR_PTS + ' x glow', col: CYAN, t: 0, y: 236 }; g.sfx('power'); }
    }
    // section and song banners
    var si = -1;
    for (var i = 0; i < cur.secs.length; i++) if (cur.secs[i].t <= S.T) si = i;
    var key = cur.idx * 100 + si;
    if (key !== S.secIdx) {
      S.secIdx = key;
      var sec = cur.secs[si];
      if (sec.tier === -1) {
        var st0 = songTitle(cur);
        S.banner = { title: st0.title, sub: st0.sub, col: st0.col, t: 0 };
        S.curSong = cur.idx; S.topBpm = Math.max(S.topBpm, cur.bpm);
        if (!S.demo) { g.stat('song', songLabel(cur.idx)); if (cur.idx === NSET - 1 || cur.idx >= NSET) g.sfx('power'); }
      } else if (sec.tier === -2) {
        if (!S.demo) songClear(g, cur);
      } else {
        var T0 = TIERS[sec.tier], isNew = !S.seen['t' + sec.tier];
        S.seen['t' + sec.tier] = true;
        if (isNew && sec.tier > 0 && !S.demo) { S.banner = { title: 'NEW: ' + T0.name, sub: T0.sub, col: T0.col, t: 0, isNew: true }; g.sfx('power'); }
        else if (si === 1 || cur.secs[si - 1].tier !== sec.tier) S.banner = { title: T0.name, sub: T0.sub, col: T0.col, t: 0 };
        if (!S.demo && si > 1) g.sfx('whoosh');
      }
    }
    // beat pulse
    var bt = Math.floor((S.T - cur.t0) / cur.beat);
    if (bt !== S.lastBeat) { S.lastBeat = bt; S.beatPulse = 1; if (bt % 4 === 0) S.barPulse = 1; }
    S.beatPulse = Math.max(0, S.beatPulse - dt * 4);
    S.barPulse = Math.max(0, S.barPulse - dt * 1.6);
    for (var qe = 0; qe < 16; qe++) {
      var want = (counting ? 0.15 : 0.35 + 0.65 * S.bright) * (0.35 + 0.65 * S.beatPulse) * (0.45 + 0.55 * Math.abs(Math.sin(S.T * (2.1 + qe * 0.37) + qe * 1.7)));
      S.eq[qe] += (want - S.eq[qe]) * Math.min(1, dt * 14);
    }
    if (S.callout) { S.callout.t += dt; if (S.callout.t > 3) S.callout = null; }
    S.hitGlow = Math.max(0, S.hitGlow - dt * 3);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > (S.banner.isNew || S.banner.big ? 2.6 : 1.8)) S.banner = null; }
    if (S.tapRing) { S.tapRing.t += dt; if (S.tapRing.t > 0.3) S.tapRing = null; }
    S.trail.push(S.T, S.cx);
    while (S.trail.length > 2 && S.trail[0] < S.T - 0.5) S.trail.splice(0, 2);
    if (S.songs.length > 3 && S.songs[1].end < S.T - 3) { S.songs.shift(); S.step.s = Math.max(0, S.step.s - 1); }
    if (S.bi > 300) { S.beads.splice(0, S.bi); S.bi = 0; }
    if (S.demo) return;
    schedule();
    if (S.glow <= 0) die(g);
    else if (S.daily && S.T >= cur.end - 0.2) finish(g, true);
  }

  function songClear(g, s) {
    S.cleared = Math.max(S.cleared, s.idx + 1);
    var m = mult(S.glow), fin = !S.daily && s.idx === NSET - 1;
    var bonus = (S.daily ? 1000 : fin ? 3000 : s.idx >= NSET ? 1500 : 250 * (s.idx + 1)) * m;
    g.addScore(bonus);
    S.glow = fin ? 1 : Math.min(1, S.glow + 0.15);
    if (fin) {
      S.setDone = true;
      S.banner = { title: 'SET COMPLETE!', sub: '+' + bonus + ' · now the Encore', col: GOLD, t: 0, big: true };
      g.sfx('win'); setTimeout(function () { if (S && S.phase === 'play') g.sfx('power'); }, 380);
      g.fx.flash(GOLD, 0.25); g.fx.shake(5, 0.3); g.buzz([20, 40, 20]);
      for (var k = 0; k < 5; k++) g.fx.burst(50 + k * 75, 180 + (k % 2) * 90, [GOLD, PINK, CYAN, LIME, VIOLET][k], 26, 300, 3.4, 0.9);
    } else {
      var nm = S.daily ? 'Song complete!' : s.idx >= NSET ? 'Encore ' + (s.idx - NSET + 1) + ' clear!' : 'Song ' + (s.idx + 1) + ' clear!';
      S.banner = { title: nm, sub: '+' + bonus + ' bonus' + (!S.daily && s.idx === NSET - 2 ? ' · the Finale is next' : ''), col: LIME, t: 0 };
      g.sfx('win'); g.fx.flash(LIME, 0.14); g.buzz(20);
    }
    g.fx.burst(S.cx, LINE, LIME, 30, 320, 3.4);
    g.fx.ring(S.cx, LINE, LIME, 90, 0.5);
  }

  function die(g) {
    S.phase = 'dead'; S.deadT = 0; g.timeScale = 0.35;
    g.sfx('lose'); g.fx.shake(8, 0.4); g.fx.flash('#ff2e5b', 0.3); g.buzz([30, 30, 60]);
    g.fx.burst(S.cx, LINE, PINK, 40, 300, 3.5);
  }
  function finish(g, cleared) {
    if (S.phase === 'over') return;
    S.phase = 'over';
    var total = S.perfect + S.good + S.miss, acc = total ? Math.round((S.perfect + S.good * 0.5) / total * 100) : 0;
    var onPct = S.playT ? Math.round(S.onT / S.playT * 100) : 0;
    var enc = Math.max(0, S.cleared - NSET);
    var stats = S.daily ? [['Accuracy', acc + '%'], ['On ribbon', onPct + '%'], ['Perfect', S.perfect], ['Stars', S.starHits], ['Best combo', S.maxCombo]]
      : [['Set', Math.min(S.cleared, NSET) + '/' + NSET + (enc ? ' + ' + enc + ' encore' : '')], ['Accuracy', acc + '%'], ['On ribbon', onPct + '%'], ['Stars', S.starHits], ['Best combo', S.maxCombo]];
    var msg, title;
    if (S.daily) {
      title = cleared ? 'Song complete!' : 'Glow out';
      msg = cleared ? 'You rode the whole song. ' + S.perfect + ' perfect, ' + S.good + ' good, ' + S.miss + ' missed.'
        : 'The glow ran out before the end of the song. Stay on the ribbon to keep it lit.';
    } else if (S.setDone) {
      title = 'Set complete!';
      msg = 'You played the whole set' + (enc ? ' and ' + enc + ' encore song' + (enc > 1 ? 's' : '') : '') + '. The glow went out in Encore ' + (S.curSong - NSET + 1) + '.';
    } else {
      title = 'Glow out';
      msg = 'The glow ran out in song ' + (S.curSong + 1) + ' of ' + NSET + (S.curSong === NSET - 1 ? ', the Finale' : '') + '. Stay on the ribbon to keep it lit.';
    }
    g.over({ title: title, message: msg, stats: stats, delay: cleared ? 900 : 500 });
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
  function tierCol(s, tau) { var sec = secAt(s, tau); return sec.tier < 0 ? VIOLET : TIERS[sec.tier].col; }
  function yOf(tau) { return LINE - (tau - S.T) * VS; }

  var PX = new Float32Array(100), PY = new Float32Array(100);
  var STARS = (function () { var r = TA.rng(77), a = []; for (var i = 0; i < 70; i++) a.push({ x: r() * W, y: r() * H, z: r() < 0.6 ? 0.08 : 0.2, s: 0.6 + r() * 1.4, p: r() * 6.28 }); return a; })();
  function draw(g, ctx) {
    var cur = S ? songAt(S.T) : null, pal = cur ? palOf(cur.idx, S.daily) : PALS[0];
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, pal.sky); bg.addColorStop(0.55, BG2); bg.addColorStop(0.8, BG); bg.addColorStop(1, '#05060c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (!S) return;
    var b = S.bright, T = S.T;
    // two layers of drifting stars (parallax with the scroll)
    for (var si0 = 0; si0 < STARS.length; si0++) {
      var sp0 = STARS[si0], sy = (sp0.y + T * VS * sp0.z) % H;
      ctx.globalAlpha = (sp0.z > 0.1 ? 0.55 : 0.3) * (0.6 + 0.4 * Math.sin(T * 2 + sp0.p));
      ctx.fillStyle = sp0.z > 0.1 ? INK : pal.b;
      ctx.fillRect(sp0.x, sy, sp0.s, sp0.s);
    }
    ctx.globalAlpha = 1;
    // stage lights: two beams that sway with the bar and flare on the beat
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var swing = Math.sin(T * Math.PI / cur.bar);
    for (var lb = 0; lb < 2; lb++) {
      var ox = lb ? W - 40 : 40, ang = (lb ? -1 : 1) * (0.35 + 0.22 * swing);
      var tx = ox + Math.sin(ang) * 620, ty = Math.cos(ang) * 620;
      var lg = ctx.createLinearGradient(ox, 0, tx, ty);
      lg.addColorStop(0, lb ? pal.b : pal.a); lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (0.08 + 0.12 * S.beatPulse) * (0.4 + 0.6 * b);
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(ox - 6, -4); ctx.lineTo(tx - 70, ty); ctx.lineTo(tx + 70, ty); ctx.lineTo(ox + 6, -4); ctx.closePath(); ctx.fill();
    }
    // a ring that blooms from the hit line on every bar
    if (S.barPulse > 0) {
      var rr = (1 - S.barPulse) * 420;
      ctx.globalAlpha = 0.22 * S.barPulse * b; ctx.strokeStyle = pal.a; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W / 2, LINE, rr, Math.PI, 2 * Math.PI); ctx.stroke();
    }
    ctx.restore();
    // beat lines across the screen
    var bt0 = Math.ceil((S.T - 0.5 - cur.t0) / cur.beat);
    ctx.lineWidth = 1;
    for (var k = bt0; ; k++) {
      var tb = cur.t0 + k * cur.beat, y = yOf(tb);
      if (y < -4) break;
      if (y > H + 4) continue;
      var barLine = ((k % 4) + 4) % 4 === 0;
      ctx.strokeStyle = barLine ? 'rgba(139,92,246,0.22)' : 'rgba(77,141,255,0.08)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // side rails with level lights that bounce with the music
    ctx.fillStyle = 'rgba(77,141,255,0.05)'; ctx.fillRect(0, 0, 10, H); ctx.fillRect(W - 10, 0, 10, H);
    for (var e0 = 0; e0 < 8; e0++) {
      var lv = S.eq[e0], lv2 = S.eq[e0 + 8], yb = 200 + e0 * 40;
      ctx.globalAlpha = 0.35 + 0.65 * lv; ctx.fillStyle = e0 < 3 ? pal.a : e0 < 6 ? pal.b : PINK;
      ctx.fillRect(1, yb, 8 * lv + 1.5, 32);
      ctx.globalAlpha = 0.35 + 0.65 * lv2;
      ctx.fillRect(W - 2.5 - 8 * lv2, yb, 8 * lv2 + 1.5, 32);
    }
    ctx.globalAlpha = 1;

    // ribbon
    var n = 0, w = cur.w;
    for (var yy = -12; yy <= H + 12; yy += 8) { PY[n] = yy; PX[n] = ribX(S.T + (LINE - yy) / VS); n++; }
    var topCol = tierCol(songAt(S.T + (LINE + 12) / VS), S.T + (LINE + 12) / VS), lineCol = tierCol(cur, S.T);
    var gr = ctx.createLinearGradient(0, 0, 0, LINE);
    gr.addColorStop(0, topCol); gr.addColorStop(1, lineCol);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // soft halo
    ctx.globalAlpha = 0.08 + 0.1 * b;
    ctx.strokeStyle = gr; ctx.lineWidth = w * 2 + 22; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(PX[0], PY[0]); for (var i = 1; i < n; i++) ctx.lineTo(PX[i], PY[i]); ctx.stroke();
    // body (exact tolerance: x +/- w)
    ctx.globalAlpha = 0.16 + 0.14 * b;
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(PX[0] - w, PY[0]);
    for (i = 1; i < n; i++) ctx.lineTo(PX[i] - w, PY[i]);
    for (i = n - 1; i >= 0; i--) ctx.lineTo(PX[i] + w, PY[i]);
    ctx.closePath(); ctx.fill();
    // edges
    ctx.globalAlpha = 0.45 + 0.4 * b; ctx.lineWidth = 2; ctx.strokeStyle = gr;
    ctx.beginPath(); ctx.moveTo(PX[0] - w, PY[0]); for (i = 1; i < n; i++) ctx.lineTo(PX[i] - w, PY[i]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(PX[0] + w, PY[0]); for (i = 1; i < n; i++) ctx.lineTo(PX[i] + w, PY[i]); ctx.stroke();
    // core
    ctx.globalAlpha = 0.25 + 0.35 * b; ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([10, 14]); ctx.lineDashOffset = -S.T * VS;
    ctx.beginPath(); ctx.moveTo(PX[0], PY[0]); for (i = 1; i < n; i++) ctx.lineTo(PX[i], PY[i]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // fade the part that already passed the line
    var fade = ctx.createLinearGradient(0, LINE, 0, H);
    fade.addColorStop(0, 'rgba(8,10,18,0)'); fade.addColorStop(1, 'rgba(5,6,12,0.85)');
    ctx.fillStyle = fade; ctx.fillRect(0, LINE + 2, W, H - LINE);
    // a row of level bars along the floor, bouncing with the beat
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var fq0 = 0; fq0 < 16; fq0++) {
      var lvq = S.eq[(fq0 * 5) % 16], bh0 = 6 + 40 * lvq, bx0 = 8 + fq0 * 24.2;
      var fg = ctx.createLinearGradient(0, H - bh0, 0, H);
      fg.addColorStop(0, fq0 % 2 ? pal.a : pal.b); fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.22 + 0.25 * lvq; ctx.fillStyle = fg;
      ctx.fillRect(bx0, H - bh0, 18, bh0);
    }
    ctx.restore();

    // beads
    for (i = S.bi; i < S.beads.length; i++) {
      var bd = S.beads[i];
      var by = yOf(bd.t);
      if (by < -20) break;
      if (bd.judged || by > H + 20) continue;
      var bx = ribX(bd.t), col = bd.dbl ? PINK : GOLD;
      if (bd.pair && i > 0) {
        var pv = S.beads[i - 1];
        if (!pv.judged || pv.judged === 'M') { ctx.strokeStyle = 'rgba(244,114,182,0.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ribX(pv.t), yOf(pv.t)); ctx.lineTo(bx, by); ctx.stroke(); }
      }
      glow(ctx, bx, by, 24, col, 0.8);
      ctx.fillStyle = BG; ctx.beginPath(); ctx.arc(bx, by, 10, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, 10, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, 6.2832); ctx.fill();
      var dtb = bd.t - S.T;
      if (!S.demo && S.firstHits < 3 && cur.idx === 0 && !S.daily && dtb > 0 && dtb < 1.2) {
        ctx.globalAlpha = C(1.2 - dtb, 0, 1);
        TA.text(ctx, 'TAP', bx + (bx > 300 ? -40 : 40), by, 16, GOLD, 'center', '900');
        ctx.globalAlpha = 1;
      }
      if (dtb > 0 && dtb < 0.45) {
        ctx.globalAlpha = 1 - dtb / 0.45; ctx.strokeStyle = col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by, 10 + dtb * 60, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }

    // star beads: a dotted detour from the ribbon edge out to a spinning star
    for (i = S.si; i < S.stars.length; i++) {
      var sb = S.stars[i], sy2 = yOf(sb.t);
      if (sy2 < -30) break;
      if (sb.judged || sy2 > H + 30) continue;
      var srx = ribX(sb.t), sx2 = sb.x;
      ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(srx + (sx2 > srx ? w : -w), sy2); ctx.lineTo(sx2, sy2); ctx.stroke(); ctx.setLineDash([]);
      glow(ctx, sx2, sy2, 30, CYAN, 0.7);
      ctx.save(); ctx.translate(sx2, sy2); ctx.rotate(S.T * 2.2 + i);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = CYAN; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var pk = 0; pk < 10; pk++) { var rad = pk % 2 ? 5.5 : 13, an = pk * Math.PI / 5; ctx.lineTo(Math.cos(an) * rad, Math.sin(an) * rad); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      // a landing ring at the line, so the reach is easy to read
      if (sb.t - S.T < 1) {
        ctx.globalAlpha = 0.5 * (1 - (sb.t - S.T)); ctx.strokeStyle = CYAN; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx2, LINE, STAR_R, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }

    // hit line
    var lp = S.beatPulse;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(53,217,242,' + (0.06 + 0.1 * lp) + ')'; ctx.fillRect(0, LINE - 10, W, 20);
    ctx.restore();
    ctx.strokeStyle = 'rgba(230,234,255,' + (0.35 + 0.35 * lp) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(14, LINE); ctx.lineTo(W - 14, LINE); ctx.stroke();
    // ribbon gate at the line
    var rx = ribX(S.T);
    ctx.strokeStyle = S.on ? CYAN : PINK; ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(rx - w, LINE - 12); ctx.lineTo(rx - w, LINE + 12); ctx.moveTo(rx + w, LINE - 12); ctx.lineTo(rx + w, LINE + 12); ctx.stroke();
    ctx.globalAlpha = 1;

    // cursor trail (where you were)
    if (S.trail.length > 4) {
      ctx.strokeStyle = S.on ? 'rgba(53,217,242,0.55)' : 'rgba(244,114,182,0.5)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      for (i = 0; i < S.trail.length; i += 2) {
        var ty = LINE + (S.T - S.trail[i]) * VS;
        if (i === 0) ctx.moveTo(S.trail[i + 1], ty); else ctx.lineTo(S.trail[i + 1], ty);
      }
      ctx.stroke();
    }
    // cursor orb
    var oc = S.on ? CYAN : PINK, orbR = 12 + 3 * S.hitGlow;
    glow(ctx, S.cx, LINE, 40 + 16 * S.hitGlow, oc, S.on ? 0.9 : 0.6);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(S.cx, LINE, orbR * 0.55, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = oc; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(S.cx, LINE, orbR, 0, 6.2832); ctx.stroke();
    if (S.tapRing) {
      ctx.globalAlpha = 1 - S.tapRing.t / 0.3; ctx.strokeStyle = S.tapRing.ok ? '#fff' : GREY; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(S.tapRing.x, LINE, 14 + S.tapRing.t * 80, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (!S.on && S.phase === 'play') {
      // arrow toward the ribbon
      var dir = rx > S.cx ? 1 : -1, ax = S.cx + dir * 24;
      ctx.fillStyle = PINK;
      ctx.beginPath(); ctx.moveTo(ax + dir * 10, LINE); ctx.lineTo(ax, LINE - 7); ctx.lineTo(ax, LINE + 7); ctx.closePath(); ctx.fill();
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var cur = songAt(S.T), m = mult(S.glow);
    // dim vignette when off the ribbon
    if (S.bright < 0.95) {
      var vg = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 430);
      vg.addColorStop(0, 'rgba(5,6,12,0)'); vg.addColorStop(1, 'rgba(5,6,12,' + (0.65 * (1 - S.bright)) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    if (S.glow < 0.22 && S.phase === 'play' && !S.demo) {
      ctx.strokeStyle = 'rgba(255,46,91,' + (0.25 + 0.25 * Math.sin(S.T * 12)) + ')'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
    }
    // dark band behind the HUD so it reads over a bright ribbon
    var band = ctx.createLinearGradient(0, 0, 0, 78);
    band.addColorStop(0, 'rgba(8,10,18,0.92)'); band.addColorStop(0.7, 'rgba(8,10,18,0.7)'); band.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = band; ctx.fillRect(0, 0, W, 78);
    // glow meter
    var mx = 18, my = 16, mw = 300, mh = 14;
    TA.rrect(ctx, mx, my, mw, mh, 7); ctx.fillStyle = 'rgba(17,21,34,0.9)'; ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    var fw = Math.max(0, mw * S.glow);
    if (fw > 2) {
      var mg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
      mg.addColorStop(0, VIOLET); mg.addColorStop(0.5, CYAN); mg.addColorStop(1, GOLD);
      TA.rrect(ctx, mx, my, fw, mh, 7); ctx.fillStyle = mg; ctx.fill();
      glow(ctx, mx + fw, my + mh / 2, 18, S.glow > 0.6 ? GOLD : CYAN, 0.7);
    }
    ctx.fillStyle = 'rgba(230,234,255,0.5)';
    [0.35, 0.6, 0.85].forEach(function (v) { ctx.fillRect(mx + mw * v - 1, my - 2, 2, mh + 4); });
    TA.text(ctx, 'GLOW', mx + 2, my + mh + 20, 11, GREY, 'left', '700');
    TA.text(ctx, 'x' + m, W - 40, my + 8, 26, m >= 4 ? GOLD : m >= 3 ? CYAN : m >= 2 ? '#B9A2FF' : GREY, 'center', '900');
    // song progress
    var pr = C((S.T - cur.t0) / cur.dur, 0, 1);
    ctx.fillStyle = 'rgba(77,141,255,0.18)'; ctx.fillRect(mx, my + mh + 6, mw, 3);
    ctx.fillStyle = BLUE; ctx.fillRect(mx, my + mh + 6, mw * pr, 3);
    // the set list: one light per song, a star for the Finale
    var dy = my + mh + 20;
    if (S.daily) TA.text(ctx, 'Today · ' + cur.bpm + ' BPM', mx + mw, dy, 12, GREY, 'right', '700');
    else if (cur.idx >= NSET) TA.text(ctx, 'ENCORE ' + (cur.idx - NSET + 1) + ' · ' + cur.bpm + ' BPM', mx + mw, dy, 12, LIME, 'right', '800');
    else {
      for (var d0 = 0; d0 < NSET; d0++) {
        var dx = mx + mw - (NSET - 1 - d0) * 18 - 6, done = d0 < cur.idx, now = d0 === cur.idx, dc = d0 === NSET - 1 ? GOLD : palOf(d0).a;
        ctx.globalAlpha = done ? 1 : now ? 0.75 + 0.25 * S.beatPulse : 0.35;
        ctx.fillStyle = done || now ? dc : 'rgba(124,132,166,0.6)';
        if (d0 === NSET - 1) {
          ctx.beginPath();
          for (var q1 = 0; q1 < 10; q1++) { var rq = q1 % 2 ? 3 : 7, aq = q1 * Math.PI / 5 - Math.PI / 2; ctx.lineTo(dx + Math.cos(aq) * rq, dy + Math.sin(aq) * rq); }
          ctx.closePath(); ctx.fill();
        } else { ctx.beginPath(); ctx.arc(dx, dy, now ? 5.5 : 4.5, 0, 6.2832); ctx.fill(); }
        if (now) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(dx, dy, 8, 0, 6.2832); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      TA.text(ctx, 'SONG ' + (cur.idx + 1) + '/' + NSET, mx + mw - NSET * 18 - 4, dy, 12, GREY, 'right', '800');
    }
    // combo
    if (S.combo >= 4) {
      TA.text(ctx, S.combo + '', W - 40, 46, 17, S.combo >= 25 ? PINK : INK, 'center', '900');
      TA.text(ctx, 'combo', W - 40, 62, 11, GREY, 'center', '700');
    }
    // count-in
    var ci = S.T - cur.t0;
    if (g.begun === false && S.phase === 'play' && !S.demo) {
      TA.text(ctx, 'Ride the ribbon', W / 2, 330, 30, INK, 'center', '900');
    } else if (ci < cur.bar && S.phase === 'play' && !S.demo) {
      var beatN = Math.floor(ci / cur.beat), fr = ci / cur.beat - beatN;
      var lbl = beatN < 3 ? String(3 - beatN) : 'GO';
      ctx.globalAlpha = 1 - fr * 0.7;
      TA.text(ctx, lbl, W / 2, 330, 64 - fr * 14, beatN < 3 ? INK : LIME, 'center', '900');
      ctx.globalAlpha = 1;
    }
    // banner
    if (S.banner && !S.demo) {
      var bt = S.banner.t, bd0 = S.banner.isNew || S.banner.big ? 2.6 : 1.8, a = bt < 0.2 ? bt / 0.2 : bt > bd0 - 0.4 ? Math.max(0, 1 - (bt - bd0 + 0.4) / 0.4) : 1;
      var big = S.banner.big, bh = big ? 84 : 64, sc0 = bt < 0.2 ? 0.85 + 0.15 * bt / 0.2 : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 84 + bh / 2); ctx.scale(sc0, sc0); ctx.translate(-W / 2, -84 - bh / 2);
      TA.rrect(ctx, big ? 36 : 50, 84, big ? 328 : 300, bh, 16); ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fill();
      ctx.strokeStyle = S.banner.col; ctx.lineWidth = big ? 3 : 2; ctx.stroke();
      TA.text(ctx, S.banner.title, W / 2, big ? 114 : 108, big ? 32 : 23, S.banner.col, 'center', '900');
      TA.text(ctx, S.banner.sub, W / 2, big ? 146 : 132, 13, INK, 'center', '600');
      ctx.restore();
    }
    // a callout for a new kind of bead, lower down so it never covers the banner
    if (S.callout && !S.demo) {
      var ct = S.callout.t, ca = ct < 0.2 ? ct / 0.2 : ct > 2.6 ? Math.max(0, 1 - (ct - 2.6) / 0.4) : 1;
      ctx.globalAlpha = ca;
      TA.rrect(ctx, 40, S.callout.y - 28, 320, 56, 14); ctx.fillStyle = 'rgba(8,10,18,0.74)'; ctx.fill();
      ctx.strokeStyle = S.callout.col; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.callout.title, W / 2, S.callout.y - 9, 19, S.callout.col, 'center', '900');
      TA.text(ctx, S.callout.sub, W / 2, S.callout.y + 13, 12, INK, 'center', '600');
      ctx.globalAlpha = 1;
    }
    if (S.demo) {
      TA.text(ctx, 'Stay on the ribbon · tap the beads', W / 2, LINE + 44, 13, GREY, 'center', '700');
    } else if (S.playT < 6 && S.phase === 'play' && g.begun !== false) {
      ctx.globalAlpha = C(1 - (S.playT - 4.5) / 1.5, 0, 1);
      TA.text(ctx, S.touch ? 'Slide your thumb to steer · tap as a bead hits the line' : 'Steer on the ribbon · tap as a bead hits the line', W / 2, LINE + 44, 13, INK, 'center', '700');
      TA.text(ctx, S.touch ? 'Lifting and placing your thumb again is free' : 'Mouse: move and click · Keys: ← → and Space', W / 2, LINE + 64, 12, GREY, 'center', '600');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- demo player for the start screen ---------- */
  function demoStep(dt) {
    var tx = ribX(S.T + 0.05);
    S.cx += (tx - S.cx) * Math.min(1, dt * 14);
    for (var i = S.bi; i < S.beads.length && S.beads[i].t <= S.T; i++) if (!S.beads[i].judged) { S.beads[i].judged = 'P'; S.hitGlow = 1; }
  }

  /* ---------- fairness check (debug only) ---------- */
  function verifySong(s) {
    var x = s.x, n = s.n, vmax = 0, amax = 0, minRev = 99, lastExt = -1, lastExtX = x[0], trend = 0, i;
    for (i = 1; i < n - 1; i++) {
      var v = (x[i + 1] - x[i - 1]) * SR / 2, a = (x[i + 1] - 2 * x[i] + x[i - 1]) * SR * SR;
      if (Math.abs(v) > vmax) vmax = Math.abs(v);
      if (Math.abs(a) > amax) amax = Math.abs(a);
    }
    // reversals: local extremes that stand at least 10 px proud
    var ext = [], hi = x[0], lo = x[0], hiI = 0, loI = 0, dir = 0;
    for (i = 1; i < n; i++) {
      if (x[i] > hi) { hi = x[i]; hiI = i; }
      if (x[i] < lo) { lo = x[i]; loI = i; }
      if (dir >= 0 && hi - x[i] > 10) { ext.push(hiI); dir = -1; lo = x[i]; loI = i; }
      else if (dir <= 0 && x[i] - lo > 10) { ext.push(loI); dir = 1; hi = x[i]; hiI = i; }
    }
    for (i = 2; i < ext.length; i++) minRev = Math.min(minRev, (ext[i] - ext[i - 1]) / SR);
    var xmin = 999, xmax = -999;
    for (i = 0; i < n; i++) { if (x[i] < xmin) xmin = x[i]; if (x[i] > xmax) xmax = x[i]; }
    var gap = 99;
    for (i = 1; i < s.beads.length; i++) gap = Math.min(gap, s.beads[i].t - s.beads[i - 1].t);
    return { vmax: vmax, amax: amax, minRev: minRev, xmin: xmin, xmax: xmax, minGap: gap, ok: vmax <= VMAX && amax <= AMAX && minRev >= MIN_REV && xmin >= XMIN - 1 && xmax <= XMAX + 1 && gap >= MIN_GAP - 1e-6 };
  }
  /* A keyboard player: holds left or right at KEY_SPEED with the real ramp,
     reads the ribbon 0.12 s ahead, and must never leave it. */
  function followSong(s, keySpeed) {
    keySpeed = keySpeed || KEY_SPEED;
    var cx = s.x[0], kv = 0, dt = 1 / 120, worst = 0, off = 0, steps = 0;
    for (var t = s.t0; t < s.end; t += dt) {
      var ahead = songX(s, t + 0.12), want = (ahead - cx) / 0.12;
      var dir = Math.abs(want) < 25 ? 0 : want > 0 ? 1 : -1;
      var target = dir * Math.min(keySpeed, Math.abs(want) * 1.0), rate = keySpeed / KEY_RAMP * dt;
      kv += C(target - kv, -rate, rate);
      cx += kv * dt;
      var e = Math.abs(cx - songX(s, t));
      if (e > worst) worst = e;
      if (e > s.w) off++;
      steps++;
    }
    return { worst: worst, offFrac: off / steps, w: s.w };
  }

  if (/[?&]debug\b/.test(location.search)) window.__ribbonBeat = {
    S: function () { return S; }, genSong: genSong, verifySong: verifySong, followSong: followSong,
    endlessOpts: endlessOpts, dailyOpts: dailyOpts, songX: songX, ribX: function (t) { return ribX(t); },
    rules: rules, SET: SET, NSET: NSET,
    K: { STAR_R: STAR_R, VMAX: VMAX, AMAX: AMAX, MIN_REV: MIN_REV, KEY_SPEED: KEY_SPEED, PERF: PERF, GOOD: GOOD, MIN_GAP: MIN_GAP, LINE: LINE, VS: VS }
  };

  var cvs = document.getElementById('game');
  function releasePtr(e) { if (S && e.pointerId === S.steerId) S.steerId = null; }
  if (cvs) { cvs.addEventListener('pointerup', releasePtr); cvs.addEventListener('pointercancel', releasePtr); }

  TA.run({
    slug: 'ribbon-beat', width: W, height: H, maxScale: 1.25,
    coachIn: 'pill',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A set of five songs, warm-up first and the Finale last, then Encore songs until the glow runs out.' },
      { id: 'daily', label: "Today's run", hint: 'One 90-second song, the same for everyone today. Ride it to the end for a big bonus.' }
    ],
    seedSalt: 83,
    /* the ribbon waits for the first touch, which also puts the cursor on it */
    waitForInput: true, waitText: 'Touch the ribbon to start the song',
    setup: function (g) { newRun(g, false); },
    update: function (g, dt, raw) {
      if (!S) return;
      if (S.phase === 'dead') {
        S.deadT += raw; S.T += dt; S.frameMs = performance.now();
        S.bright = Math.max(0, S.bright - raw * 2);
        if (S.deadT > 0.9) finish(g, false);
        return;
      }
      if (S.phase !== 'play') return;
      advance(g, dt);
    },
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        if (!S.demo) newRun({ rng: TA.rng(5), mode: 'endless', stat: function () {} }, true);
        advance(g, dt);
        demoStep(dt);
        S.glow = 0.75;
        if (S.T > 40) newRun({ rng: TA.rng(5), mode: 'endless', stat: function () {} }, true);
      }
    },
    key: function (g, code) {
      if (!S) return;
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyJ' || code === 'KeyF' || code === 'KeyK') tap(g);
    },
    down: function (g, p, e) {
      if (!S) return;
      var touch = e && e.pointerType === 'touch', solo = false;
      if (touch) S.touch = true;
      if (!touch || S.steerId == null || S.steerId === e.pointerId) {
        S.cx = C(p.x, 12, W - 12);
        // the only finger down steers; its touch-down still hits a bead in reach,
        // but placing it again where no bead is near costs nothing
        if (touch) { S.steerId = e.pointerId; solo = true; }
      }
      tap(g, solo);
    },
    move: function (g, p, dx, dy, e) {
      if (!S) return;
      var touch = e && e.pointerType === 'touch';
      if (touch && S.steerId != null && e.pointerId !== S.steerId) return;
      S.cx = C(p.x, 12, W - 12);
    },
    onResume: function () { if (S) S.aoff = null; }
  });
})();
