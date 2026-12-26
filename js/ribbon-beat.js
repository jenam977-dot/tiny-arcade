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
   Endless: songs get longer, faster and narrower until the glow runs out.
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
    var n = Math.min(10, 3 + k), lo = Math.min(3, k), hi = Math.min(6, 3 + k), tiers = [];
    for (var j = 0; j < n; j++) tiers.push(Math.round(lo + (hi - lo) * (n === 1 ? 1 : j / (n - 1))));
    if (k >= 2) for (var s = 1; s < n - 2; s++) if (rng() < 0.3) { var tmp = tiers[s]; tiers[s] = tiers[s + 1]; tiers[s + 1] = tmp; }
    return { bpm: Math.min(176, 96 + 8 * k), tiers: tiers, x0: x0, t0: t0, w: Math.max(22, 34 - 2 * k), idx: k, name: rng.pick(ADJ) + ' ' + rng.pick(NOUN) };
  }
  function dailyOpts(rng) {
    var bpm = 100 + rng.int(0, 4) * 4, bar = 240 / bpm;
    var nsec = Math.max(6, Math.round((90 / bar - 2) / 4)), tiers = [];
    for (var j = 0; j < nsec; j++) tiers.push(Math.min(6, Math.round(j * 6 / (nsec - 1))));
    return { bpm: bpm, tiers: tiers, x0: 200, t0: 0, w: 31, idx: 0, name: rng.pick(ADJ) + ' ' + rng.pick(NOUN) };
  }

  /* ---------- run state ---------- */
  var S = null;
  function newRun(g, demo) {
    var seed = Math.floor(g.rng() * 4294967296);
    S = {
      rng: TA.rng(seed), seed: seed, daily: g.mode === 'daily', demo: !!demo, phase: 'play',
      T: 0, frameMs: performance.now(), aoff: null, songs: [], beads: [], bi: 0,
      cx: 200, kv: 0, glow: 0.5, bright: 1, on: true, onT: 0, playT: 0, rp: 0,
      combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, stray: 0, cleared: 0, topBpm: 0,
      nSongs: 0, trail: [], banner: null, secIdx: -1, curSong: 0, steerId: null, step: { s: 0, k: 0 }, deadT: 0,
      beatPulse: 0, hitGlow: 0, lastBeat: -1, warnT: 0, offWarned: false
    };
    addSong(g);
    if (!demo) { g.stat('song', 1); g.stat('combo', 0); }
  }
  function addSong() {
    var last = S.songs[S.songs.length - 1], k = S.nSongs++;
    var o = S.daily ? dailyOpts(S.rng) : endlessOpts(k, last ? last.endX : 200, last ? last.end : 0, S.rng);
    var s = genSong(Math.floor(S.rng() * 4294967296), o);
    S.songs.push(s);
    for (var i = 0; i < s.beads.length; i++) S.beads.push(s.beads[i]);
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
  function tap(g) {
    if (!S || S.phase !== 'play') return;
    var tt = nowT(), best = null;
    for (var i = S.bi; i < S.beads.length; i++) {
      var b = S.beads[i];
      if (b.t > tt + GOOD) break;
      if (b.judged) continue;
      if (Math.abs(b.t - tt) <= GOOD) { best = b; break; }
    }
    if (!best) {
      // a tap with no bead in reach costs a little glow and the combo (so mashing never pays),
      // except during the count-in and the outro, where taps are free
      var cs = songAt(tt), free = tt - cs.t0 < cs.bar || tt >= cs.outro, near = null;
      for (i = S.bi; i < S.beads.length && S.beads[i].t < tt + 0.4; i++) if (!S.beads[i].judged && Math.abs(S.beads[i].t - tt) < 0.4) { near = S.beads[i]; break; }
      if (!free) {
        S.stray++; S.combo = 0; S.glow = Math.max(0, S.glow - 0.03);
        if (!S.demo) { g.stat('combo', 0); g.sfx('tick'); g.fx.text(C(S.cx, 70, W - 70), LINE - 34, near ? (near.t > tt ? 'too early' : 'too late') : 'no bead', GREY, 14); }
      } else if (!S.demo) TA.tone({ f: 900, d: 0.03, type: 'triangle', v: 0.05 });
      if (!S.demo) S.tapRing = { x: S.cx, t: 0, ok: false };
      return;
    }
    var d = best.t - tt, perfect = Math.abs(d) <= PERF, onR = Math.abs(S.cx - ribX(best.t)) <= songAt(best.t).w * 1.15;
    best.judged = perfect ? 'P' : 'G'; best.off = d;
    var m = mult(S.glow), pts = (perfect ? 100 : 50) * m * (onR ? 1 : 0.5) + Math.min(S.combo, 50);
    S.combo++; if (S.combo > S.maxCombo) S.maxCombo = S.combo;
    if (perfect) S.perfect++; else S.good++;
    S.glow = Math.min(1, S.glow + (perfect ? 0.03 : 0.01));
    S.hitGlow = 1;
    if (S.demo) return;
    g.addScore(pts);
    g.stat('combo', S.combo);
    beadSound(best, perfect);
    var bx = ribX(best.t), col = best.dbl ? PINK : GOLD;
    g.fx.burst(bx, LINE, col, perfect ? 16 : 9, perfect ? 240 : 160, 3);
    g.fx.ring(bx, LINE, perfect ? '#ffffff' : col, perfect ? 46 : 32, 0.3);
    g.fx.text(C(bx, 90, W - 90), LINE - 44, (perfect ? 'PERFECT' : (d > 0 ? 'early' : 'late')) + (onR ? '' : ' · half (off ribbon)'), perfect ? GOLD : CYAN, perfect ? 17 : 14);
    if (S.combo > 0 && S.combo % 25 === 0) { g.fx.text(W / 2, 300, S.combo + ' COMBO', PINK, 26); g.sfx('combo', Math.min(13, S.combo / 25 + 4)); g.fx.flash(PINK, 0.12); }
    if (perfect) g.buzz(6);
    S.tapRing = { x: S.cx, t: 0, ok: true };
  }

  function missBead(g, b) {
    b.judged = 'M';
    var k = songAt(b.t).idx;
    S.miss++; S.combo = 0;
    S.glow = Math.max(0, S.glow - Math.min(0.2, 0.08 + 0.015 * k));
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
    if (S.on) {
      S.onT += dt;
      if (!counting) S.glow = Math.min(1, S.glow + 0.05 * dt);
      S.rp += dt * 12 * mult(S.glow);
      if (S.rp >= 1 && !S.demo) { var add = Math.floor(S.rp); S.rp -= add; g.addScore(add); }
      S.offWarned = false;
    } else if (!counting) {
      S.glow = Math.max(0, S.glow - Math.min(0.8, 0.25 + 0.06 * cur.idx) * dt);
      if (!S.offWarned && !S.demo) { S.offWarned = true; g.sfx('whoosh'); }
    }
    // from song 5 on, the glow also fades on its own, a little more every song: only beads keep
    // it up, and somewhere past song 15 even a flawless player can no longer outrun it
    if (!counting && !S.daily && cur.idx >= 4) S.glow = Math.max(0, S.glow - Math.min(0.3, 0.012 * (cur.idx - 3)) * dt);
    S.bright += ((S.on ? 1 : 0.2) - S.bright) * Math.min(1, dt * 6);
    // beads that passed
    while (S.bi < S.beads.length && (S.beads[S.bi].judged || S.beads[S.bi].t < S.T - GOOD)) {
      if (!S.beads[S.bi].judged) missBead(g, S.beads[S.bi]);
      S.bi++;
    }
    // section and song banners
    var si = -1;
    for (var i = 0; i < cur.secs.length; i++) if (cur.secs[i].t <= S.T) si = i;
    var key = cur.idx * 100 + si;
    if (key !== S.secIdx) {
      S.secIdx = key;
      var sec = cur.secs[si];
      if (sec.tier === -1) {
        S.banner = { title: (S.daily ? "Today's song" : 'Song ' + (cur.idx + 1)), sub: cur.name + ' · ' + cur.bpm + ' BPM', col: VIOLET, t: 0 };
        S.curSong = cur.idx; S.topBpm = Math.max(S.topBpm, cur.bpm);
        if (!S.demo) g.stat('song', cur.idx + 1);
      } else if (sec.tier === -2) {
        if (!S.demo) songClear(g, cur);
      } else {
        var T0 = TIERS[sec.tier];
        if (si === 1 || cur.secs[si - 1].tier !== sec.tier) S.banner = { title: T0.name, sub: T0.sub, col: T0.col, t: 0 };
        if (!S.demo && si > 1) g.sfx('whoosh');
      }
    }
    // beat pulse
    var bt = Math.floor((S.T - cur.t0) / cur.beat);
    if (bt !== S.lastBeat) { S.lastBeat = bt; S.beatPulse = 1; }
    S.beatPulse = Math.max(0, S.beatPulse - dt * 4);
    S.hitGlow = Math.max(0, S.hitGlow - dt * 3);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 1.8) S.banner = null; }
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
    var m = mult(S.glow), bonus = (S.daily ? 1000 : 250 * (s.idx + 1)) * m;
    g.addScore(bonus);
    S.glow = Math.min(1, S.glow + 0.15);
    S.banner = { title: S.daily ? 'Song complete!' : 'Song ' + (s.idx + 1) + ' clear!', sub: '+' + bonus + ' bonus', col: LIME, t: 0 };
    g.sfx('win'); g.fx.flash(LIME, 0.14); g.buzz(20);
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
    var stats = S.daily ? [['Accuracy', acc + '%'], ['On ribbon', onPct + '%'], ['Perfect', S.perfect], ['Best combo', S.maxCombo]]
      : [['Songs cleared', S.cleared], ['Top tempo', S.topBpm + ' BPM'], ['Accuracy', acc + '%'], ['On ribbon', onPct + '%'], ['Best combo', S.maxCombo]];
    var msg = cleared ? 'You rode the whole song. ' + S.perfect + ' perfect, ' + S.good + ' good, ' + S.miss + ' missed.'
      : 'The glow ran out' + (S.daily ? ' before the end of the song.' : ' in song ' + (S.curSong + 1) + '.') + ' Stay on the ribbon to keep it lit.';
    g.over({ title: cleared ? 'Song complete!' : 'Glow out', message: msg, stats: stats, delay: cleared ? 900 : 500 });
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
  function draw(g, ctx) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, BG2); bg.addColorStop(0.75, BG); bg.addColorStop(1, '#05060c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (!S) return;
    var cur = songAt(S.T), b = S.bright;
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
    // side rails
    ctx.fillStyle = 'rgba(77,141,255,0.05)'; ctx.fillRect(0, 0, 10, H); ctx.fillRect(W - 10, 0, 10, H);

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
      if (dtb > 0 && dtb < 0.45) {
        ctx.globalAlpha = 1 - dtb / 0.45; ctx.strokeStyle = col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by, 10 + dtb * 60, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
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
    TA.text(ctx, (S.daily ? 'Today · ' : 'Song ' + (cur.idx + 1) + ' · ') + cur.bpm + ' BPM', mx + mw, my + mh + 20, 11, GREY, 'right', '700');
    // combo
    if (S.combo >= 4) {
      TA.text(ctx, S.combo + '', W - 40, 46, 17, S.combo >= 25 ? PINK : INK, 'center', '900');
      TA.text(ctx, 'combo', W - 40, 62, 10, GREY, 'center', '700');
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
      var bt = S.banner.t, a = bt < 0.2 ? bt / 0.2 : bt > 1.4 ? Math.max(0, 1 - (bt - 1.4) / 0.4) : 1;
      ctx.globalAlpha = a;
      TA.rrect(ctx, 60, 84, 280, 64, 16); ctx.fillStyle = 'rgba(8,10,18,0.66)'; ctx.fill();
      ctx.strokeStyle = S.banner.col; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.banner.title, W / 2, 108, 23, S.banner.col, 'center', '900');
      TA.text(ctx, S.banner.sub, W / 2, 132, 13, INK, 'center', '600');
      ctx.globalAlpha = 1;
    }
    if (S.demo) {
      TA.text(ctx, 'Stay on the ribbon · tap the beads', W / 2, LINE + 44, 13, GREY, 'center', '700');
    } else if (S.playT < 6 && S.phase === 'play') {
      ctx.globalAlpha = C(1 - (S.playT - 4.5) / 1.5, 0, 1);
      TA.text(ctx, 'Steer anywhere · tap as beads hit the line', W / 2, LINE + 44, 13, INK, 'center', '700');
      TA.text(ctx, 'Keys: ← → to steer, Space to tap', W / 2, LINE + 64, 12, GREY, 'center', '600');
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
    K: { VMAX: VMAX, AMAX: AMAX, MIN_REV: MIN_REV, KEY_SPEED: KEY_SPEED, PERF: PERF, GOOD: GOOD, MIN_GAP: MIN_GAP, LINE: LINE, VS: VS }
  };

  var cvs = document.getElementById('game');
  function releasePtr(e) { if (S && e.pointerId === S.steerId) S.steerId = null; }
  if (cvs) { cvs.addEventListener('pointerup', releasePtr); cvs.addEventListener('pointercancel', releasePtr); }

  TA.run({
    slug: 'ribbon-beat', width: W, height: H, maxScale: 1.25,
    coachAt: 0.15,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Song after song, each one longer, faster and narrower. The run ends when the glow runs out.' },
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
      var touch = e && e.pointerType === 'touch';
      if (!touch || S.steerId == null || S.steerId === e.pointerId) { S.cx = C(p.x, 12, W - 12); if (touch) S.steerId = e.pointerId; }
      tap(g);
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
