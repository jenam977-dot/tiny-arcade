/* Beat Lanes — a four lane rhythm game whose music is synthesized live.
   Every run builds a song from scratch: drums, bass, a pentatonic lead, then
   arps and pads, adding a layer every 16 bars while the tempo climbs. The note
   chart comes from the same pattern data as the music, so every note sits on
   the beat grid. Timing is judged against the audio clock when sound is on,
   and against performance.now() when it is muted or unavailable.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var LANES = 4, LW = W / LANES, HIT_Y = 548, HORIZON = 121;
  var LANE_COL = ['#ff4fa3', '#a77bff', '#29d9ff', '#7dffb8'];
  var LANE_KEY = ['D', 'F', 'J', 'K'];
  var KEYMAP = {
    KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3,
    Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
    Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3,
    ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3
  };
  var WIN = { perfect: 0.045, great: 0.09, good: 0.135, early: 0.22 };
  var GRADE = {
    perfect: { txt: 'PERFECT', col: '#ffe27a', pts: 100, w: 1, hp: 1 },
    great: { txt: 'GREAT', col: '#7df9ff', pts: 70, w: 0.75, hp: 0.6 },
    good: { txt: 'GOOD', col: '#b49bff', pts: 40, w: 0.4, hp: 0.1 },
    miss: { txt: 'MISS', col: '#ff4f7b', pts: 0, w: 0, hp: -10 }
  };
  var BPM0 = 96, BPM_STEP = 0.85, BPM_MID = 172, BPM_MAX = 190, SEC_BARS = 16;
  var PENT = [0, 3, 5, 7, 10];
  var PROGS = [
    [[0, 1], [8, 0], [3, 0], [10, 0]],
    [[0, 1], [5, 1], [8, 0], [7, 0]],
    [[0, 1], [10, 0], [8, 0], [10, 0]],
    [[8, 0], [10, 0], [0, 1], [0, 1]],
    [[0, 1], [7, 1], [8, 0], [5, 1]],
    [[0, 1], [3, 0], [10, 0], [5, 1]]
  ];
  var BASS_PATS = [
    [[0, 0], [3, 0], [6, 1], [8, 0], [11, 0], [14, 1]],
    [[0, 0], [4, 0], [6, 1], [8, 0], [12, 0], [14, 2]],
    [[0, 0], [3, 0], [8, 0], [10, 1], [12, 0]],
    [[0, 0], [6, 0], [8, 1], [11, 0], [14, 0]],
    [[0, 0], [2, 0], [6, 1], [8, 0], [10, 0], [14, 2]]
  ];
  var KEYS = [45, 48, 50, 52, 43]; // A2 C3 D3 E3 G2 roots
  var SEC = [
    { name: 'Warm Up', sub: 'Tap along with the bass' },
    { name: 'Groove', sub: 'Snare and a bass line join in' },
    { name: 'Melody', sub: 'Now the notes follow the lead synth' },
    { name: 'Long Notes', sub: 'Hold the long notes down' },
    { name: 'Drive', sub: 'Double notes on the big beats' },
    { name: 'Fever', sub: 'Fast pairs and the full band' }
  ];
  function secInfo(s) { return s < SEC.length ? SEC[s] : { name: 'Encore ' + (s - SEC.length + 1), sub: 'Faster and faster' }; }
  function midiF(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  var OFFSET_KEY = 'tinyarcade_beat-lanes_offset';
  var offsetMs = C(Math.round(Number(TA.store.get(OFFSET_KEY, 0)) || 0), -250, 250);

  var S; // run state

  /* ---------- clock ----------
     Song time is read from one of two sources. 'audio' follows the time of the
     sample being heard right now (AudioContext output timestamp, smoothed);
     'perf' follows performance.now(). Switching keeps song time continuous. */
  var CK = { src: 'perf', t0perf: 0, t0ac: 0, frozen: null };
  var AU = { ac: null, tried: false, graphFor: null, map: 0, mapOk: false, lastResume: 0, live: [], cut: 18000 };

  function clockAt(ms) {
    if (CK.frozen != null) return CK.frozen;
    if (CK.src === 'audio') return ms / 1000 + AU.map - CK.t0ac;
    return (ms - CK.t0perf) / 1000;
  }
  function setClock(src, songT, ms) {
    CK.src = src; CK.frozen = null;
    if (src === 'audio') CK.t0ac = ms / 1000 + AU.map - songT;
    else CK.t0perf = ms - songT * 1000;
  }
  function updateAcMap(ms) {
    var ac = AU.ac, raw = null;
    try {
      var ts = ac.getOutputTimestamp && ac.getOutputTimestamp();
      if (ts && ts.performanceTime > 0 && ts.contextTime > 0) {
        raw = ts.contextTime - ts.performanceTime / 1000;
        var heard = ms / 1000 + raw;
        if (heard > ac.currentTime + 0.02 || heard < ac.currentTime - 0.5) raw = null;
      }
    } catch (e) { raw = null; }
    if (raw == null) raw = ac.currentTime - (ac.outputLatency || ac.baseLatency || 0) - ms / 1000;
    if (!AU.mapOk || Math.abs(raw - AU.map) > 0.035) { AU.map = raw; AU.mapOk = true; }
    else AU.map += (raw - AU.map) * 0.04;
  }
  function wantAudio() { return !!(AU.ac && AU.graphFor === AU.ac && AU.ac.state === 'running' && !TA.isMuted()); }

  function syncClockSource(ms) {
    if (!AU.tried) {
      AU.tried = true;
      try { AU.ac = TA.audioContext ? TA.audioContext() : null; } catch (e) { AU.ac = null; }
      if (AU.ac && AU.graphFor !== AU.ac) buildGraph(AU.ac);
    } else if (AU.ac && AU.ac.state === 'suspended' && ms - AU.lastResume > 1000) {
      AU.lastResume = ms;
      try { AU.ac.resume(); } catch (e) {}
    }
    if (AU.ac && AU.ac.state === 'running') updateAcMap(ms);
    var want = wantAudio() ? 'audio' : 'perf';
    if (want !== CK.src) {
      var t = clockAt(ms);
      if (want === 'audio') { AU.mapOk = false; updateAcMap(ms); }
      setClock(want, t, ms);
      if (want === 'audio') { rewindPointers(t); busOn(); } else { stopAll(); busOff(); }
    }
  }

  /* ---------- music synth (own graph, so pause and mute are instant) ---------- */
  function buildGraph(ac) {
    try {
      var bus = ac.createGain(); bus.gain.value = 0.0001;
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.8;
      var comp = ac.createDynamicsCompressor ? ac.createDynamicsCompressor() : null;
      bus.connect(lp);
      if (comp) { comp.threshold.value = -14; comp.ratio.value = 4; lp.connect(comp); comp.connect(ac.destination); } else lp.connect(ac.destination);
      // echo for the lead
      var send = ac.createGain(); send.gain.value = 0.26;
      var dl = ac.createDelay(1.5); dl.delayTime.value = 0.35;
      var dlp = ac.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
      var fb = ac.createGain(); fb.gain.value = 0.34;
      send.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(bus);
      var nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = nb.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      AU.bus = bus; AU.lp = lp; AU.send = send; AU.delay = dl; AU.noise = nb;
      AU.graphFor = ac; AU.cut = 18000;
    } catch (e) { AU.graphFor = null; }
  }
  function busOn() {
    if (!AU.bus) return;
    var t = AU.ac.currentTime;
    AU.bus.gain.cancelScheduledValues(t); AU.bus.gain.setValueAtTime(AU.bus.gain.value, t);
    AU.bus.gain.setTargetAtTime(0.62, t, 0.03);
    AU.lp.frequency.cancelScheduledValues(t); AU.lp.frequency.setValueAtTime(AU.cut, t);
  }
  function busOff() {
    if (!AU.bus) return;
    var t = AU.ac.currentTime;
    AU.bus.gain.cancelScheduledValues(t); AU.bus.gain.setValueAtTime(0.0001, t);
  }
  function stopAll() {
    for (var i = 0; i < AU.live.length; i++) {
      var v = AU.live[i];
      try { v.out.disconnect(); } catch (e) {}
      for (var j = 0; j < v.src.length; j++) { try { v.src[j].stop(0); } catch (e2) {} }
    }
    AU.live.length = 0;
  }
  function voice(out, srcs, end) {
    AU.live.push({ out: out, src: srcs, end: end });
    if (AU.live.length > 260) trimLive();
  }
  function trimLive() {
    var now = AU.ac.currentTime;
    for (var i = AU.live.length - 1; i >= 0; i--) if (AU.live[i].end < now) AU.live.splice(i, 1);
  }
  function envGain(ac, t, a, peak, d, dest) {
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(dest || AU.bus);
    return g;
  }
  function osc(ac, type, f, t, end, dest, f2, f2t) {
    var o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + f2t);
    o.connect(dest); o.start(t); o.stop(end + 0.02);
    return o;
  }
  function noiseSrc(ac, t, end, type, f, q, dest) {
    var s = ac.createBufferSource(); s.buffer = AU.noise;
    var fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.8;
    s.connect(fl); fl.connect(dest);
    s.start(t, Math.random() * 0.4); s.stop(end + 0.02);
    return s;
  }
  function playEvent(e, t) {
    var ac = AU.ac, g, v = e.v == null ? 1 : e.v, a, b;
    switch (e.k) {
      case 'kick':
        g = envGain(ac, t, 0.004, 0.95 * v, 0.34);
        a = osc(ac, 'sine', 150, t, t + 0.34, g, 42, 0.12);
        b = noiseSrc(ac, t, t + 0.02, 'lowpass', 2500, 0.7, envGain(ac, t, 0.001, 0.18 * v, 0.02));
        voice(g, [a, b], t + 0.4); break;
      case 'snare':
        g = envGain(ac, t, 0.002, 0.42 * v, 0.17);
        a = noiseSrc(ac, t, t + 0.18, 'highpass', 1100, 0.7, g);
        var g2 = envGain(ac, t, 0.002, 0.3 * v, 0.09);
        b = osc(ac, 'triangle', 200, t, t + 0.1, g2, 140, 0.08);
        voice(g, [a, b], t + 0.2); break;
      case 'hat':
        g = envGain(ac, t, 0.001, 0.13 * v, e.open ? 0.2 : 0.045);
        a = noiseSrc(ac, t, t + (e.open ? 0.22 : 0.06), 'highpass', 7200, 0.9, g);
        voice(g, [a], t + 0.25); break;
      case 'crash':
        g = envGain(ac, t, 0.003, 0.2 * v, 1.5);
        a = noiseSrc(ac, t, t + 1.5, 'highpass', 4200, 0.6, g);
        voice(g, [a], t + 1.6); break;
      case 'stick':
        g = envGain(ac, t, 0.001, 0.16 * v, 0.04);
        a = osc(ac, 'square', 1760, t, t + 0.05, g);
        voice(g, [a], t + 0.06); break;
      case 'bass': {
        var bd = Math.max(0.09, e.d);
        g = envGain(ac, t, 0.006, 0.34 * v, bd);
        var fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 5;
        fl.frequency.setValueAtTime(1400, t); fl.frequency.exponentialRampToValueAtTime(260, t + bd);
        fl.connect(g);
        a = osc(ac, 'sawtooth', e.f, t, t + bd, fl);
        b = osc(ac, 'sine', e.f / 2, t, t + bd, g);
        voice(g, [a, b], t + bd + 0.05); break;
      }
      case 'lead': {
        var ld = Math.max(0.1, e.d), hold = e.hold;
        g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.2 * v, t + 0.006);
        if (hold) { g.gain.setValueAtTime(0.2 * v, t + ld * 0.2); g.gain.exponentialRampToValueAtTime(0.11 * v, t + ld * 0.85); }
        g.gain.exponentialRampToValueAtTime(0.0001, t + ld + 0.06);
        g.connect(AU.bus); g.connect(AU.send);
        a = osc(ac, 'triangle', e.f, t, t + ld + 0.06, g);
        var sq = ac.createGain(); sq.gain.value = 0.28; sq.connect(g);
        b = osc(ac, 'square', e.f * 1.004, t, t + ld + 0.06, sq);
        var srcs = [a, b];
        if (e.oct) { var og = ac.createGain(); og.gain.value = 0.22; og.connect(g); srcs.push(osc(ac, 'triangle', e.f * 2, t, t + ld + 0.06, og)); }
        voice(g, srcs, t + ld + 0.1); break;
      }
      case 'arp':
        g = envGain(ac, t, 0.003, 0.055 * v, Math.max(0.06, e.d));
        var af = ac.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 2200; af.connect(g);
        a = osc(ac, 'square', e.f, t, t + e.d, af);
        voice(g, [a], t + e.d + 0.03); break;
      case 'pad': {
        var pd = e.d;
        g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05 * v, t + Math.min(0.3, pd * 0.25));
        g.gain.setValueAtTime(0.05 * v, t + pd * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, t + pd);
        var pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 1100; pf.connect(g); g.connect(AU.bus);
        var ps = [];
        for (var i = 0; i < e.fs.length; i++) { ps.push(osc(ac, 'sawtooth', e.fs[i] * 0.997, t, t + pd, pf)); ps.push(osc(ac, 'sawtooth', e.fs[i] * 1.003, t, t + pd, pf)); }
        voice(g, ps, t + pd + 0.05); break;
      }
    }
  }
  function schedule() {
    var ac = AU.ac, now = ac.currentTime, horizon = now + 0.3;
    while (S.mi < S.mev.length) {
      var e = S.mev[S.mi], at = e.t + CK.t0ac;
      if (at > horizon) break;
      S.mi++;
      if (at < now - 0.008) continue;
      try { playEvent(e, Math.max(at, now)); } catch (err) {}
    }
  }
  function rewindPointers(t) {
    var i = 0;
    while (i < S.mev.length && S.mev[i].t < t) i++;
    S.mi = i;
  }
  function setFilter() {
    if (!AU.lp || CK.src !== 'audio') return;
    var base = S.hp >= 40 ? 17000 : 1100 + Math.pow(S.hp / 40, 2) * 15900;
    var cut = base * (1 - 0.82 * S.dip);
    if (Math.abs(cut - AU.cut) / AU.cut > 0.04) {
      AU.cut = cut;
      AU.lp.frequency.setTargetAtTime(cut, AU.ac.currentTime, 0.025);
    }
  }

  /* ---------- song and chart generation (all from S.rng) ---------- */
  function makeMotif(s, r) {
    var p16 = s >= 5 ? 0.3 + Math.min(0.12, (s - 5) * 0.03) : 0, p8 = s >= 4 ? 0.58 : 0.48;
    var on = [], k, n = 0;
    for (k = 0; k < 16; k++) {
      var want;
      if (k === 0) want = true;
      else if (k % 2) want = on[k - 1] && r() < p16; // a 16th only right after an 8th onset
      else want = r() < (k % 4 === 0 ? p8 + 0.18 : p8);
      on.push(!!want); if (want) n++;
    }
    var lo = s >= 4 ? 6 : 4, hi = s >= 5 ? 10 : s >= 4 ? 8 : 7;
    var guard = 0;
    while (n < lo && guard++ < 40) { k = r.int(1, 7) * 2; if (!on[k]) { on[k] = true; n++; } }
    while (n > hi && guard++ < 80) { k = r.int(1, 15); if (on[k] && !(k % 2 === 0 && on[k + 1])) { on[k] = false; n--; } }
    var notes = [], p = r.int(2, 4);
    for (k = 0; k < 16; k++) if (on[k]) {
      if (notes.length) p = C(p + r.pick([-2, -1, -1, 0, 1, 1, 2]), 0, 6);
      notes.push({ k: k, p: p });
    }
    return notes;
  }
  function makeSection(s) {
    var r = S.rng;
    var A = makeMotif(s, r), B = makeMotif(s, r);
    var A2 = A.map(function (n) { return { k: n.k, p: n.p }; });
    if (A2.length > 1) { var last = A2[A2.length - 1]; last.p = C(last.p + r.pick([-2, -1, 1, 2]), 0, 6); }
    B[B.length - 1].p = r() < 0.5 ? 0 : 5; // phrase ends home
    return {
      prog: s === 0 ? PROGS[0] : r.pick(PROGS),
      motifs: [A, A2, A, B],
      bass: r.pick(BASS_PATS),
      holdP: s >= 3 ? 0.55 : 0,
      dblP0: s >= 4 ? 0.5 : 0, dblP8: s >= 5 ? 0.35 : 0
    };
  }
  function chordTones(ch) { return [ch[0] % 12, (ch[0] + (ch[1] ? 3 : 4)) % 12, (ch[0] + 7) % 12]; }
  function snapToChord(p, ch) {
    var tones = chordTones(ch);
    for (var d = 0; d <= 2; d++) {
      var cands = d ? [p - d, p + d] : [p];
      for (var i = 0; i < cands.length; i++) {
        var q = cands[i];
        if (q < 0 || q > 6) continue;
        if (tones.indexOf(PENT[q % 5]) > -1) return q;
      }
    }
    return p;
  }
  function pentSemi(p) { return 12 * Math.floor(p / 5) + PENT[p % 5]; }

  /* tempo climbs fast to 172, then creeps toward 190 */
  function barBpm(i) {
    var b = BPM0 + i * BPM_STEP;
    if (b <= BPM_MID) return b;
    var knee = (BPM_MID - BPM0) / BPM_STEP;
    return Math.min(BPM_MAX, BPM_MID + (i - knee) * 0.2);
  }
  function ensureBars(until) {
    while (!S.bars.length || S.bars[S.bars.length - 1].t0 < until) genBar(S.bars.length);
  }

  function genBar(i) {
    var prev = S.bars[S.bars.length - 1];
    var bpm = barBpm(i), step = 60 / bpm / 4;
    var t0 = prev ? prev.t0 + prev.step * 16 : 0;
    var s = Math.floor(i / SEC_BARS), bi = i % SEC_BARS, pb = i % 4, r = S.rng;
    if (bi === 0) S.secs[s] = makeSection(s);
    var sec = S.secs[s], ch = sec.prog[pb];
    var bar = { i: i, t0: t0, bpm: bpm, step: step, s: s, len: step * 16 };
    S.bars.push(bar);
    var ev = [];
    function E(k, st, o) { o = o || {}; o.k = k; o.t = t0 + st * step; o.st = st; ev.push(o); return o; }
    var key = S.key, k;

    /* drums */
    if (bi === 0 || (s >= 4 && bi === 8)) E('crash', 0, { v: bi === 0 ? 1 : 0.6 });
    for (k = 0; k < 16; k += 2) {
      if (s >= 4 && k % 4 === 2) E('hat', k, { open: true, v: 0.9 });
      else E('hat', k, { v: k % 4 === 0 ? 1 : 0.7 });
    }
    if (s >= 5) for (k = 1; k < 16; k += 2) E('hat', k, { v: 0.45 });
    if (s >= 4) { E('kick', 0); E('kick', 4); E('kick', 8); E('kick', 12); }
    else { E('kick', 0); E('kick', 8); if (s >= 1 && bi % 2 === 1) E('kick', 10, { v: 0.8 }); }
    if (s >= 1) {
      if (bi === SEC_BARS - 1) {
        var fill = s >= 3 ? [4, 8, 10, 12, 13, 14, 15] : [4, 12, 13, 14, 15];
        fill.forEach(function (st, j) { E('snare', st, { v: 0.55 + j / fill.length * 0.5 }); });
      } else { E('snare', 4); E('snare', 12); }
    }

    /* bass */
    var pat = sec.bass;
    if (s === 0) {
      pat = [[0, 0], [4, 0], [8, 2], [12, 1]];
      if (bi >= 4 && bi % 2 === 1) pat.splice(2, 0, [6, 0]);
      if (bi >= 8 && bi % 2 === 0) pat.push([14, 0]);
    }
    var bassNotes = [];
    for (k = 0; k < pat.length; k++) {
      var st = pat[k][0], nx = k + 1 < pat.length ? pat[k + 1][0] : 16;
      var semi = ch[0] + (pat[k][1] === 1 ? 12 : pat[k][1] === 2 ? 7 : 0);
      E('bass', st, { f: midiF(key + semi), d: (nx - st) * step * 0.92 });
      bassNotes.push({ st: st, pitch: semi, gap: nx - st });
    }
    if (s >= 4) {
      for (k = 0; k < 16; k += 2) {
        if (pat.some(function (q) { return q[0] === k; })) continue;
        E('bass', k, { f: midiF(key + ch[0] + 12), d: step * 1.6, v: 0.55 });
      }
    }

    /* lead */
    var leadNotes = [];
    if (s >= 2) {
      var mot = sec.motifs[pb];
      for (k = 0; k < mot.length; k++) {
        var mn = mot[k], ng = (k + 1 < mot.length ? mot[k + 1].k : 16) - mn.k;
        var p = (mn.k === 0 || mn.k === 8) ? snapToChord(mn.p, ch) : mn.p;
        var hold = sec.holdP > 0 && ng >= 4 && r() < sec.holdP;
        var dur = hold ? (ng - 0.6) * step : Math.min(ng, 3) * step * 0.9;
        E('lead', mn.k, { f: midiF(key + 24 + pentSemi(p)), d: dur, hold: hold, oct: s >= 5, p: p });
        leadNotes.push({ st: mn.k, pitch: pentSemi(p), gap: ng, hold: hold, p: p });
      }
    }

    /* arp and pad */
    if (s >= 3) {
      var tones = [ch[0], ch[0] + (ch[1] ? 3 : 4), ch[0] + 7, ch[0] + 12];
      var every = s >= 5 ? 1 : 2;
      for (k = 0; k < 16; k += every) E('arp', k, { f: midiF(key + 12 + tones[(k / every) % 4]), d: step * every * 0.8, v: k % 4 === 0 ? 1 : 0.7 });
      E('pad', 0, { fs: [midiF(key + 12 + tones[0]), midiF(key + 12 + tones[1]), midiF(key + 12 + tones[2])], d: bar.len * 0.98 });
    }

    ev.sort(function (a, b) { return a.t - b.t; });
    for (k = 0; k < ev.length; k++) S.mev.push(ev[k]);

    /* chart: from the bass in the first two sections, then from the lead */
    var src = s >= 2 ? leadNotes : bassNotes;
    for (k = 0; k < src.length; k++) {
      var sn = src[k], t = t0 + sn.st * step;
      var lane = pickLane(sn.pitch, t, step);
      if (lane < 0) continue;
      var note = { t: t, lane: lane, f: s >= 2 ? midiF(key + 24 + sn.pitch) : midiF(key + 24 + sn.pitch % 12), bar: i, st: sn.st, state: 0 };
      if (sn.hold) {
        note.hold = true; note.tEnd = t + (sn.gap - 1) * step;
        S.busy[lane] = note.tEnd + Math.max(step * 2, 0.16);
      }
      S.notes.push(note);
      S.laneLast[lane] = note.hold ? note.tEnd : t;
      S.chartCount++;
      if (note.hold && s >= 4) holdTaps(note, sn, bar, ev);
      var dblP = sn.st === 0 ? sec.dblP0 : sn.st === 8 ? sec.dblP8 : 0;
      if (dblP && !sn.hold && r() < dblP) {
        var opts = [];
        for (var l = 0; l < LANES; l++) if (Math.abs(l - lane) >= 2 && laneFree(l, t, step)) opts.push(l);
        if (opts.length) {
          var l2 = opts[Math.floor(r() * opts.length)];
          S.notes.push({ t: t, lane: l2, f: note.f * 1.5, bar: i, st: sn.st, state: 0, dbl: true });
          S.laneLast[l2] = t; S.chartCount++;
        }
      }
    }
  }
  /* From the Drive section on, drum hits that land inside a long note become
     taps in another lane, so one thumb holds while the other keeps the beat. */
  function holdTaps(h, sn, bar, ev) {
    var lo = h.t + bar.step * 1.5, hi = h.tEnd - bar.step * 1.5, last = -9;
    for (var j = 0; j < ev.length; j++) {
      var e = ev[j];
      if (e.t < lo || e.t > hi || e.t - last < bar.step * 2 - 1e-6) continue;
      if (!(e.k === 'snare' || (bar.s >= 5 && e.k === 'kick'))) continue;
      var opts = [];
      for (var l = 0; l < LANES; l++) if (l !== h.lane && laneFree(l, e.t, bar.step)) opts.push(l);
      if (!opts.length) continue;
      // prefer the far side of the held lane
      opts.sort(function (a, b) { return Math.abs(b - h.lane) - Math.abs(a - h.lane); });
      var l2 = opts[S.rng() < 0.7 ? 0 : Math.min(1, opts.length - 1)];
      S.notes.push({ t: e.t, lane: l2, f: e.k === 'snare' ? 523 : 392, bar: bar.i, st: e.st, state: 0, drum: true });
      S.laneLast[l2] = e.t; S.chartCount++; last = e.t;
    }
  }
  function laneFree(l, t, step) {
    return t >= S.busy[l] && t - S.laneLast[l] >= Math.max(step * 2, 0.2) - 1e-6;
  }
  /* Lanes follow the melody's contour: up moves right, down moves left,
     repeated pitches zigzag. Lanes held by a long note are skipped. */
  function pickLane(pitch, t, step) {
    var L = S.lane, target;
    if (L.lane < 0) target = 1;
    else {
      var d = pitch - L.pitch;
      if (d > 0) target = L.lane + (d >= 4 ? 2 : 1);
      else if (d < 0) target = L.lane - (d <= -4 ? 2 : 1);
      else { target = L.lane + L.zig; }
      if (target > 3) { target = L.lane === 3 ? 2 : 3; L.zig = -1; }
      if (target < 0) { target = L.lane === 0 ? 1 : 0; L.zig = 1; }
      if (d === 0 && (target === 3 || target === 0)) L.zig = target === 3 ? -1 : 1;
    }
    if (!laneFree(target, t, step)) {
      var best = -1, bd = 9;
      for (var l = 0; l < LANES; l++) if (laneFree(l, t, step) && Math.abs(l - target) < bd) { bd = Math.abs(l - target); best = l; }
      target = best;
    }
    if (target >= 0) { L.lane = target; L.pitch = pitch; }
    return target;
  }

  /* ---------- run ---------- */
  function newRun(g) {
    var seed = Math.floor(g.rng() * 4294967296);
    S = {
      rng: TA.rng(seed), key: 0, bars: [], secs: [], mev: [], mi: 0, vi: 0,
      notes: [], nj: 0, busy: [0, 0, 0, 0].map(function () { return -9; }), laneLast: [-9, -9, -9, -9],
      lane: { lane: -1, pitch: 0, zig: 1 }, chartCount: 0,
      raw: 0, now: 0, phase: 'play', deadT: 0, deadNow: 0,
      hp: 100, combo: 0, bestCombo: 0, hits: 0, judged: 0, accSum: 0, perfects: 0, misses: 0,
      held: [0, 0, 0, 0], srcLane: {}, holding: [null, null, null, null],
      flash: [0, 0, 0, 0], hitGlow: [0, 0, 0, 0],
      env: { kick: 0, snare: 0, hat: 0, bass: 0, lead: 0, leadP: 3, crash: 0, stick: 0 },
      eq: [], dip: 0, pulse: 0, beatN: -99, bar: -1, sec: -1, maxSec: 0, secMiss: 0,
      banner: null, jdg: null, errs: [], errSum: 0, errN: 0, hpFlash: 0, resumeT: 0, resumeMax: 0,
      demo: true, demoT0: null, speed: 260 + BPM0 * 1.3
    };
    for (var i = 0; i < 12; i++) S.eq.push(0);
    S.key = KEYS[Math.floor(S.rng() * KEYS.length)];
    var beat = 60 / BPM0;
    for (var c = 0; c < 4; c++) S.mev.push({ k: 'stick', t: -beat * (4 - c), v: c === 3 ? 1 : 0.75 });
    S.countIn = -beat * 4 - 0.35;
    g.stat('combo', 0);
  }

  function startClock(g) {
    var ms = performance.now();
    CK.frozen = null;
    AU.tried = false;
    setClock('perf', S.countIn, ms);
    syncClockSource(ms);
    S.raw = clockAt(ms);
    S.demo = false;
  }

  function multiplier() { return Math.min(4, 1 + Math.floor(S.combo / 10)); }

  function judge(g, n, grade, d) {
    var G = GRADE[grade], x = n.lane * LW + LW / 2;
    n.state = grade === 'miss' ? 2 : (n.hold ? 3 : 1);
    S.judged++; S.accSum += G.w;
    if (grade === 'miss') {
      S.misses++; S.secMiss++;
      if (S.combo >= 10) g.fx.text(W / 2, 330, 'Combo lost', '#ff8fa8', 14);
      S.combo = 0;
      /* until the first hit, the first two bars cost no health: a newcomer
         gets to find the beat before the song starts to bite */
      if (S.hits === 0 && n.t < 8 * 60 / BPM0) {
        S.jdg = { txt: 'MISS', col: G.col, t: 0, el: 'Tap as notes reach the line' };
        g.stat('combo', 0);
        return;
      }
      S.hp = C(S.hp - (7 + Math.min(5, Math.max(0, S.sec) * 0.8)), 0, 100);
      S.dip = 1; S.hpFlash = 0.5;
      g.fx.shake(4, 0.12);
      g.fx.flash('#ff2e5b', 0.08);
      TA.tone({ f: 120, f2: 70, d: 0.12, type: 'square', v: 0.06 });
      g.buzz(18);
    } else {
      S.hits++;
      if (grade === 'perfect') S.perfects++;
      S.combo++;
      if (S.combo > S.bestCombo) S.bestCombo = S.combo;
      var m = multiplier();
      g.addScore(G.pts * m);
      S.hp = C(S.hp + G.hp, 0, 100);
      S.errSum += d; S.errN++;
      S.errs.push({ d: d, t: 1 }); if (S.errs.length > 18) S.errs.shift();
      hitFx(g, n, grade);
      TA.tone({ f: Math.min(2600, n.f * 2), d: 0.09, type: 'sine', v: grade === 'perfect' ? 0.08 : 0.055 });
      if (S.combo % 20 === 0) {
        S.hp = C(S.hp + 6, 0, 100); S.hpFlash = -0.6;
        g.fx.text(W / 2, 380, S.combo + ' STREAK', '#7dffb8', 20);
        g.sfx('combo', Math.min(12, S.combo / 20 + 3));
      } else if (S.combo % 10 === 0) g.sfx('combo', Math.min(12, S.combo / 10));
    }
    g.stat('combo', S.combo);
    S.jdg = { txt: G.txt, col: G.col, t: 0, el: grade === 'great' || grade === 'good' ? (d < 0 ? 'Early' : 'Late') : '' };
    if (S.hp <= 0 && S.phase === 'play') die(g);
  }
  function hitFx(g, n, grade) {
    var x = n.lane * LW + LW / 2, col = LANE_COL[n.lane];
    S.hitGlow[n.lane] = 1;
    g.fx.burst(x, HIT_Y, col, grade === 'perfect' ? 16 : 10, grade === 'perfect' ? 300 : 220, 3, 0.45);
    if (grade === 'perfect') { g.fx.ring(x, HIT_Y, '#ffffff', 46, 0.28); g.fx.burst(x, HIT_Y, '#ffffff', 5, 160, 2, 0.3); }
    else g.fx.ring(x, HIT_Y, col, 36, 0.25);
  }

  function press(g, lane, src, ms) {
    if (S.srcLane[src] != null) return;
    S.srcLane[src] = lane; S.held[lane]++; S.flash[lane] = 1;
    if (S.phase !== 'play') return;
    var jt = clockAt(ms) - offsetMs / 1000, best = null;
    for (var i = S.nj; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.t > jt + WIN.early) break;
      if (n.state !== 0 || n.lane !== lane) continue;
      if (jt - n.t > WIN.good) continue;
      best = n; break;
    }
    if (!best) return;
    var d = jt - best.t, ad = Math.abs(d);
    var grade = d < -WIN.good ? 'miss' : ad <= WIN.perfect ? 'perfect' : ad <= WIN.great ? 'great' : 'good';
    judge(g, best, grade, d);
    if (best.hold && grade !== 'miss') { best.holdSrc = src; S.holding[lane] = best; }
  }
  function release(g, src) {
    var lane = S.srcLane[src];
    if (lane == null) return;
    delete S.srcLane[src];
    S.held[lane] = Math.max(0, S.held[lane] - 1);
    var n = S.holding[lane];
    if (n && S.held[lane] === 0 && S.phase === 'play') {
      var jt = clockAt(performance.now()) - offsetMs / 1000;
      if (jt >= n.tEnd - 0.12) holdDone(g, n); else holdBreak(g, n);
    }
  }
  function holdDone(g, n) {
    S.holding[n.lane] = null; n.state = 1;
    S.judged++; S.accSum += 1;
    S.combo++; if (S.combo > S.bestCombo) S.bestCombo = S.combo;
    g.stat('combo', S.combo);
    var pts = 60 * multiplier(); g.addScore(pts);
    S.hp = C(S.hp + 2, 0, 100);
    var x = n.lane * LW + LW / 2;
    g.fx.text(x, HIT_Y - 46, '+' + pts, '#ffe27a', 15);
    g.fx.burst(x, HIT_Y, LANE_COL[n.lane], 18, 280, 3.2, 0.5);
    g.fx.ring(x, HIT_Y, '#ffffff', 58, 0.35);
    TA.tone({ f: Math.min(2600, n.f * 2), d: 0.08, type: 'triangle', v: 0.07 });
    TA.tone({ f: Math.min(3000, n.f * 3), d: 0.12, type: 'sine', v: 0.06, at: 0.06 });
  }
  function holdBreak(g, n) {
    S.holding[n.lane] = null; n.state = 2; n.broke = true;
    S.judged++; S.misses++; S.secMiss++;
    S.combo = 0; g.stat('combo', 0);
    S.hp = C(S.hp - 5, 0, 100); S.dip = 0.7; S.hpFlash = 0.4;
    S.jdg = { txt: 'LET GO', col: '#ff8fa8', t: 0, el: '' };
    TA.tone({ f: 160, f2: 90, d: 0.14, type: 'square', v: 0.06 });
    if (S.hp <= 0 && S.phase === 'play') die(g);
  }

  function die(g) {
    S.phase = 'dead'; S.deadT = 0; S.deadNow = S.now;
    for (var l = 0; l < LANES; l++) S.holding[l] = null;
    if (CK.src === 'audio' && AU.bus) {
      var t = AU.ac.currentTime;
      AU.lp.frequency.cancelScheduledValues(t); AU.lp.frequency.setValueAtTime(AU.cut, t);
      AU.lp.frequency.exponentialRampToValueAtTime(140, t + 1.1);
      AU.bus.gain.cancelScheduledValues(t); AU.bus.gain.setValueAtTime(AU.bus.gain.value, t);
      AU.bus.gain.linearRampToValueAtTime(0.0001, t + 1.3);
    }
    TA.tone({ f: 330, f2: 55, d: 1.1, type: 'sawtooth', v: 0.14 });
    g.fx.flash('#ff2e5b', 0.35); g.fx.shake(10, 0.4); g.buzz([40, 40, 80]);
  }

  function finish(g) {
    var acc = S.judged ? Math.round(S.accSum / S.judged * 1000) / 10 : 0;
    var info = secInfo(S.maxSec);
    var msg = 'You reached section ' + (S.maxSec + 1) + ': ' + info.name + '.';
    S.suggest = null;
    if (S.errN >= 12) {
      var avg = S.errSum / S.errN * 1000;
      if (Math.abs(avg) >= 12) {
        S.suggest = C(Math.round((offsetMs + avg) / 5) * 5, -250, 250);
        msg += ' Your hits ran ' + Math.round(Math.abs(avg)) + ' ms ' + (avg > 0 ? 'late' : 'early') + '. Press Auto below the game to fix your timing.';
      }
    }
    lastSuggest = S.suggest;
    paintCal();
    stopAll();
    g.over({
      title: 'Song over',
      message: msg,
      stats: [['Notes hit', S.hits], ['Accuracy', acc + '%'], ['Best combo', S.bestCombo], ['Sections', S.maxSec + 1]],
      delay: 250
    });
  }

  /* ---------- per frame ---------- */
  function trackSong(g, t, live) {
    // visual music events (also run without audio, so the screen pulses either way)
    while (S.vi < S.mev.length && S.mev[S.vi].t <= t) {
      var e = S.mev[S.vi++];
      if (e.k === 'kick') { S.env.kick = 1; S.eq[0] = Math.max(S.eq[0], 1); S.eq[1] = Math.max(S.eq[1], 0.8); }
      else if (e.k === 'snare') { S.env.snare = Math.max(S.env.snare, e.v || 1); S.eq[4] = Math.max(S.eq[4], 0.9); S.eq[5] = Math.max(S.eq[5], 0.7); }
      else if (e.k === 'hat') { S.env.hat = 1; S.eq[10] = Math.max(S.eq[10], e.open ? 0.9 : 0.5); S.eq[11] = Math.max(S.eq[11], e.open ? 0.7 : 0.35); }
      else if (e.k === 'bass') { S.env.bass = 1; S.eq[2] = Math.max(S.eq[2], 0.85); S.eq[3] = Math.max(S.eq[3], 0.6); }
      else if (e.k === 'lead') { S.env.lead = 1; S.env.leadP = e.p; var b = 6 + Math.min(3, Math.floor(e.p / 2)); S.eq[b] = Math.max(S.eq[b], 1); }
      else if (e.k === 'arp') { S.eq[9] = Math.max(S.eq[9], 0.5); }
      else if (e.k === 'crash') { S.env.crash = 1; }
      else if (e.k === 'stick') { S.env.stick = 1; }
    }
    // bar / section tracking
    while (S.bar + 1 < S.bars.length && S.bars[S.bar + 1].t0 <= t) {
      S.bar++;
      var bar = S.bars[S.bar];
      if (bar.s !== S.sec) {
        var prevSec = S.sec;
        S.sec = bar.s; S.maxSec = Math.max(S.maxSec, S.sec);
        var inf = secInfo(S.sec);
        S.banner = { title: 'SECTION ' + (S.sec + 1), name: inf.name, sub: inf.sub, t: 0 };
        if (live && prevSec >= 0) {
          var bonus = 250 * (prevSec + 1), clean = S.secMiss === 0;
          if (clean) bonus = Math.round(bonus * 1.5);
          g.addScore(bonus);
          S.banner.bonus = (clean ? 'Clean section bonus  +' : 'Section bonus  +') + bonus; S.banner.clean = clean;
          g.fx.flash(clean ? '#ffe27a' : '#7df9ff', 0.12);
          g.sfx(clean ? 'win' : 'power');
        }
        S.secMiss = 0;
      }
    }
    // beat pulse
    var bi = beatAt(t);
    S.pulse = Math.exp(-bi.frac * 6) * (bi.beat === 0 ? 1 : 0.6);
  }
  function curBarObj(t) {
    var b = S.bar >= 0 ? S.bars[S.bar] : null;
    return b;
  }
  function beatAt(t) {
    var b = curBarObj(t);
    if (!b || t < 0) { var bl = 60 / BPM0, x = t / bl, fl = Math.floor(x); return { beat: ((fl % 4) + 4) % 4, frac: x - fl, idx: fl }; }
    var bl2 = b.step * 4, x2 = (t - b.t0) / bl2, f2 = Math.floor(x2);
    return { beat: f2, frac: x2 - f2, idx: b.i * 4 + f2 };
  }
  function bpmNow() { var b = curBarObj(); return b ? b.bpm : BPM0; }

  function decay(dt) {
    var e = S.env;
    e.kick *= Math.exp(-dt * 9); e.snare *= Math.exp(-dt * 10); e.hat *= Math.exp(-dt * 16); e.bass *= Math.exp(-dt * 7);
    e.lead *= Math.exp(-dt * 6); e.crash = (e.crash || 0) * Math.exp(-dt * 2.5); e.stick = (e.stick || 0) * Math.exp(-dt * 8);
    for (var i = 0; i < S.eq.length; i++) S.eq[i] *= Math.exp(-dt * 5);
    for (var l = 0; l < LANES; l++) { S.flash[l] *= Math.exp(-dt * 9); S.hitGlow[l] *= Math.exp(-dt * 7); }
    S.dip *= Math.exp(-dt * 5);
    if (S.jdg) S.jdg.t += dt;
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.6) S.banner = null; }
    for (var j = 0; j < S.errs.length; j++) S.errs[j].t -= dt * 0.25;
    if (S.hpFlash > 0) S.hpFlash = Math.max(0, S.hpFlash - dt); else if (S.hpFlash < 0) S.hpFlash = Math.min(0, S.hpFlash + dt);
    S.speed = TA.lerp(S.speed, 260 + bpmNow() * 1.3, 1 - Math.exp(-dt * 2));
  }

  function trimArrays() {
    // drop notes that are finished and off screen, and music events long past
    var cut = 0, lim = S.now - 1.2;
    while (cut < S.notes.length && S.notes[cut].state !== 0 && S.notes[cut].state !== 3 && (S.notes[cut].hold ? S.notes[cut].tEnd : S.notes[cut].t) < lim) cut++;
    if (cut > 40) { S.notes.splice(0, cut); S.nj = Math.max(0, S.nj - cut); }
    // the scheduler pointer only matters while the audio clock drives the song
    var mc = 0, ml = S.raw - 3, lim = CK.src === 'audio' ? Math.min(S.mi, S.vi) : S.vi;
    while (mc < S.mev.length && mc < lim && S.mev[mc].t < ml) mc++;
    if (mc > 200) { S.mev.splice(0, mc); S.mi = Math.max(0, S.mi - mc); S.vi -= mc; }
  }

  function update(g, dt) {
    var ms = performance.now();
    if (S.demo) startClock(g);
    syncClockSource(ms);
    var raw = clockAt(ms);
    if (S.phase === 'dead') {
      S.deadT += dt;
      S.now = S.deadNow + (1 - Math.exp(-S.deadT * 2.2)) * 0.35;
      decay(dt);
      if (S.deadT > 1.25 && !S.finished) { S.finished = true; finish(g); }
      return;
    }
    S.raw = Math.max(S.raw, raw);
    S.now = S.raw - offsetMs / 1000;
    ensureBars(S.raw + 4);
    if (CK.src === 'audio') { schedule(); setFilter(); }
    trackSong(g, S.now, true);
    if (S.resumeT > 0) S.resumeT = Math.max(0, S.resumeT - dt);

    // late misses
    var i, n;
    while (S.nj < S.notes.length && S.notes[S.nj].state !== 0) S.nj++;
    for (i = S.nj; i < S.notes.length; i++) {
      n = S.notes[i];
      if (n.t > S.now - WIN.good) break;
      if (n.state === 0) { judge(g, n, 'miss', S.now - n.t); if (S.phase !== 'play') return; }
    }
    // holds
    for (var l = 0; l < LANES; l++) {
      n = S.holding[l];
      if (!n) continue;
      if (S.now >= n.tEnd) holdDone(g, n);
      else if (Math.random() < 0.5) g.fx.spray(l * LW + LW / 2, HIT_Y - 6, LANE_COL[l], 1, -Math.PI / 2, 1.2, 220, 0);
      if (S.phase !== 'play') return;
    }
    decay(dt);
    trimArrays();
  }

  function demo(g, dt) {
    var ms = performance.now();
    if (S.demoT0 == null) S.demoT0 = ms;
    var t = (ms - S.demoT0) / 1000 - 1.2;
    if (t > 70) { newRun(g); S.demoT0 = ms; return; }
    S.raw = S.now = t;
    ensureBars(t + 4);
    trackSong(g, t, false);
    for (var i = S.nj; i < S.notes.length; i++) {
      var n = S.notes[i];
      if (n.t > t) break;
      if (n.state === 0) {
        n.state = n.hold ? 3 : 1; S.flash[n.lane] = 1; hitFx(g, n, 'perfect');
        if (n.hold) S.holding[n.lane] = n;
      }
    }
    for (var l = 0; l < LANES; l++) { var h = S.holding[l]; if (h && t >= h.tEnd) { h.state = 1; S.holding[l] = null; } }
    while (S.nj < S.notes.length && S.notes[S.nj].state !== 0) S.nj++;
    decay(dt);
    trimArrays();
  }

  /* ---------- drawing ---------- */
  var sprites = {};
  function noteSprite(l, kind) {
    var id = l + kind;
    if (sprites[id]) return sprites[id];
    var w = LW - 16, h = 22, pad = 16, c = document.createElement('canvas');
    c.width = w + pad * 2; c.height = h + pad * 2;
    var x = c.getContext('2d'), col = LANE_COL[l];
    x.shadowColor = col; x.shadowBlur = 14;
    var gr = x.createLinearGradient(0, pad, 0, pad + h);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, col);
    x.fillStyle = gr;
    TA.rrect(x, pad, pad, w, h, 11); x.fill();
    x.shadowBlur = 0;
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 2;
    TA.rrect(x, pad + 1, pad + 1, w - 2, h - 2, 10); x.stroke();
    x.fillStyle = 'rgba(5,6,15,0.35)';
    TA.rrect(x, pad + w * 0.3, pad + h * 0.55, w * 0.4, 4, 2); x.fill();
    if (kind === 'd') { x.fillStyle = '#ffffff'; x.beginPath(); x.arc(pad + w / 2, pad + h / 2, 4, 0, 6.283); x.fill(); }
    sprites[id] = c; return c;
  }
  var bgCache = null;
  function bgSprite() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0d1238'); gr.addColorStop(0.45, '#070a1f'); gr.addColorStop(1, '#05060f');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    for (var l = 0; l < LANES; l++) {
      var lg = x.createLinearGradient(0, 60, 0, HIT_Y + 30);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, hexA(LANE_COL[l], 0.07));
      x.fillStyle = lg; x.fillRect(l * LW + 4, 0, LW - 8, HIT_Y + 30);
    }
    x.strokeStyle = 'rgba(140,160,255,0.12)'; x.lineWidth = 1;
    for (var d = 1; d < LANES; d++) { x.beginPath(); x.moveTo(d * LW + 0.5, 0); x.lineTo(d * LW + 0.5, H); x.stroke(); }
    bgCache = c; return c;
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function drawBg(g, ctx) {
    ctx.drawImage(bgSprite(), 0, 0);
    var e = S.env, p = S.pulse;
    // beat wash
    ctx.fillStyle = 'rgba(90,110,255,' + (0.05 * p + 0.05 * e.crash) + ')'; ctx.fillRect(0, 0, W, H);
    // sun and equalizer on the horizon
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var sr = 54 + e.kick * 10;
    TA.glow(ctx, W / 2, 118, sr * 2.2, '#ff4fa3', 0.18 + e.kick * 0.14);
    ctx.strokeStyle = 'rgba(255,120,200,' + (0.25 + e.kick * 0.35) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W / 2, 118, sr, Math.PI, 0); ctx.stroke();
    for (var s = 0; s < 4; s++) {
      ctx.strokeStyle = 'rgba(255,120,200,' + (0.12 + e.kick * 0.15) * (1 - s / 4) + ')';
      ctx.beginPath(); ctx.moveTo(W / 2 - sr + s * 4, 118 - s * 9 - 6); ctx.lineTo(W / 2 + sr - s * 4, 118 - s * 9 - 6); ctx.stroke();
    }
    var n = S.eq.length, bw = 12;
    for (var i = 0; i < n; i++) {
      var hgt = 6 + S.eq[i] * 46, col = i < 4 ? '#ff4fa3' : i < 6 ? '#a77bff' : i < 10 ? '#29d9ff' : '#7dffb8';
      ctx.fillStyle = hexA(col, 0.14 + S.eq[i] * 0.22);
      var xr = W / 2 + 6 + i * (bw + 3), xl = W / 2 - 6 - bw - i * (bw + 3);
      ctx.fillRect(xr, 120 - hgt, bw, hgt); ctx.fillRect(xl, 120 - hgt, bw, hgt);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(125,249,255,' + (0.18 + 0.2 * p) + ')'; ctx.fillRect(0, 120, W, 1);

    // beat lines scrolling with the notes
    var sp = S.speed, now = S.now;
    ctx.lineWidth = 1;
    var first = Math.max(0, S.bar - 1);
    for (var b = first; b < S.bars.length; b++) {
      var bar = S.bars[b];
      if (HIT_Y - (bar.t0 - now) * sp < 120) break;
      for (var q = 0; q < 4; q++) {
        var y = HIT_Y - (bar.t0 + q * bar.step * 4 - now) * sp;
        if (y < 122 || y > HIT_Y) continue;
        ctx.strokeStyle = q === 0 ? 'rgba(160,180,255,0.2)' : 'rgba(160,180,255,0.07)';
        ctx.beginPath(); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); ctx.stroke();
      }
    }
    // lane flashes
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var l = 0; l < LANES; l++) {
      var f = Math.max(S.flash[l] * 0.5, S.held[l] ? 0.32 : 0, S.hitGlow[l]);
      if (f < 0.02) continue;
      var lg = ctx.createLinearGradient(0, HIT_Y - 260, 0, HIT_Y + 20);
      lg.addColorStop(0, hexA(LANE_COL[l], 0)); lg.addColorStop(1, hexA(LANE_COL[l], 0.32 * f));
      ctx.fillStyle = lg; ctx.fillRect(l * LW + 3, HIT_Y - 260, LW - 6, 280);
    }
    ctx.restore();
  }

  function drawReceptors(g, ctx) {
    var p = S.pulse;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(125,249,255,' + (0.25 + 0.35 * p) + ')'; ctx.fillRect(0, HIT_Y - 1, W, 2);
    ctx.restore();
    for (var l = 0; l < LANES; l++) {
      var cx = l * LW + LW / 2, col = LANE_COL[l], on = S.held[l] > 0, hg = S.hitGlow[l];
      var sc = 1 + 0.05 * p + 0.08 * hg, w = (LW - 18) * sc, h = 26 * sc;
      if (hg > 0.05 || on) TA.glow(ctx, cx, HIT_Y, 60, col, 0.35 * Math.max(hg, on ? 0.5 : 0));
      ctx.fillStyle = on ? hexA(col, 0.35) : 'rgba(5,6,15,0.55)';
      TA.rrect(ctx, cx - w / 2, HIT_Y - h / 2, w, h, 13); ctx.fill();
      ctx.strokeStyle = hexA(col, 0.55 + 0.45 * Math.max(hg, on ? 1 : 0, p * 0.4)); ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.15 + 0.5 * hg) + ')'; ctx.lineWidth = 1;
      TA.rrect(ctx, cx - w / 2 + 6, HIT_Y - 1, w - 12, 2, 1); ctx.stroke();
      TA.text(ctx, LANE_KEY[l], cx, HIT_Y + 34, 13, on ? '#ffffff' : 'rgba(200,210,255,0.45)', 'center', '800');
    }
  }

  function drawNotes(g, ctx) {
    var now = S.now, sp = S.speed, i, n, y, l, cx;
    var horizon = now + (HIT_Y - HORIZON + 30) / sp;
    var dead = S.phase === 'dead';
    ctx.save();
    ctx.beginPath(); ctx.rect(0, HORIZON, W, H - HORIZON); ctx.clip();
    // hold beams first
    for (i = 0; i < S.notes.length; i++) {
      n = S.notes[i];
      if (n.t > horizon) break;
      if (!n.hold || n.state === 1) continue;
      l = n.lane; cx = l * LW + LW / 2;
      var yh = HIT_Y - (n.t - now) * sp, yt = HIT_Y - (n.tEnd - now) * sp;
      if (n.state === 3) yh = HIT_Y;
      if (yt > H + 20) continue;
      var col = LANE_COL[l], miss = n.state === 2;
      var top = Math.max(yt, -20), bot = Math.min(yh, H);
      if (bot <= top) continue;
      ctx.save();
      ctx.globalAlpha = miss ? 0.25 : 1;
      var holdOn = n.state === 3;
      ctx.fillStyle = hexA(col, holdOn ? 0.42 + 0.18 * S.pulse : 0.26);
      ctx.fillRect(cx - 17, top, 34, bot - top);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = hexA(col, holdOn ? 0.9 : 0.55);
      ctx.fillRect(cx - 3, top, 6, bot - top);
      ctx.fillStyle = 'rgba(255,255,255,' + (holdOn ? 0.6 : 0.25) + ')';
      ctx.fillRect(cx - 1, top, 2, bot - top);
      ctx.restore();
      // tail cap
      if (yt > -20) {
        ctx.globalAlpha = miss ? 0.3 : 1;
        ctx.fillStyle = col; TA.rrect(ctx, cx - 20, yt - 5, 40, 10, 5); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    // heads
    for (i = 0; i < S.notes.length; i++) {
      n = S.notes[i];
      if (n.t > horizon) break;
      if (n.state === 1 || n.state === 3) continue;
      y = HIT_Y - (n.t - now) * sp;
      if (y > H + 30) continue;
      var spr = noteSprite(n.lane, n.dbl ? 'd' : n.hold ? 'h' : 'n');
      var fade = C((y - HORIZON) / 44, 0, 1);
      ctx.globalAlpha = fade * (n.state === 2 ? 0.28 : dead ? 0.6 : 1);
      ctx.drawImage(spr, n.lane * LW + 8 - 16, y - 11 - 16);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    // combo sits behind the notes so it never hides one
    if (S.combo >= 4 && S.phase === 'play') {
      var m = multiplier(), pop = 1 + 0.12 * S.pulse;
      ctx.globalAlpha = S.resumeT > 0 ? 0.15 : 0.62;
      TA.text(ctx, String(S.combo), W / 2, 300, Math.round(56 * pop), m >= 4 ? '#ffe27a' : '#ffffff');
      TA.text(ctx, 'COMBO' + (m > 1 ? '   x' + m : ''), W / 2, 338, 12, m > 1 ? '#ffe27a' : '#9aa3c7', 'center', '800');
      ctx.globalAlpha = 1;
    }
    drawCenter(g, ctx);
    drawNotes(g, ctx);
    drawReceptors(g, ctx);
  }
  /* big text lives behind the notes so it never hides one */
  function drawCenter(g, ctx) {
    // judgement
    if (S.jdg && S.jdg.t < 0.6) {
      var a = C(1 - (S.jdg.t - 0.35) / 0.25, 0, 1), sc = S.jdg.t < 0.08 ? 0.7 + S.jdg.t / 0.08 * 0.45 : 1.15 - Math.min(0.15, S.jdg.t);
      ctx.globalAlpha = a;
      ctx.save(); ctx.shadowColor = S.jdg.col; ctx.shadowBlur = 16;
      TA.text(ctx, S.jdg.txt, W / 2, 432, Math.round(30 * sc), S.jdg.col);
      ctx.restore();
      if (S.jdg.el) TA.text(ctx, S.jdg.el, W / 2, 458, 12, '#c9d6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    // banner
    if (S.banner && !S.demo) {
      var bt = S.banner.t, ba = bannerAlpha(), bh = S.banner.bonus ? 108 : 84;
      var slide = (1 - TA.ease(bt / 0.4)) * 40;
      ctx.globalAlpha = ba;
      ctx.fillStyle = 'rgba(5,6,15,0.78)'; ctx.fillRect(0, 140, W, bh);
      ctx.fillStyle = 'rgba(125,249,255,0.55)'; ctx.fillRect(0, 140, W, 1); ctx.fillRect(0, 139 + bh, W, 1);
      if (S.banner.bonus) TA.text(ctx, S.banner.bonus, W / 2 + slide * 0.5, 234, 14, S.banner.clean ? '#ffe27a' : '#ffffff', 'center', '800');
      TA.text(ctx, S.banner.title, W / 2 - slide, 158, 12, '#7df9ff', 'center', '800');
      ctx.save(); ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 18;
      TA.text(ctx, S.banner.name.toUpperCase(), W / 2 + slide, 184, 30, '#ffffff');
      ctx.restore();
      TA.text(ctx, S.banner.sub, W / 2 - slide * 0.5, 210, 13, '#c9d6ff', 'center', '600');
      ctx.globalAlpha = 1;
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    if (g.begun === false && g.state() === 'play') {
      TA.text(ctx, 'Tap a lane as its note', W / 2, 300, 24, '#ffffff');
      TA.text(ctx, 'reaches the line', W / 2, 330, 24, '#ffffff');
    }
    var t = S.now, i;
    // top bar backing
    var tg = ctx.createLinearGradient(0, 0, 0, 64);
    tg.addColorStop(0, 'rgba(5,6,15,0.92)'); tg.addColorStop(1, 'rgba(5,6,15,0)');
    ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 64);
    // health
    var hp = S.hp / 100, hx = 34, hw = W - hx - 14, hy = 11;
    var hcol = S.hp > 50 ? '#7dffb8' : S.hp > 25 ? '#ffe27a' : '#ff4f7b';
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, hx, hy, hw, 10, 5); ctx.fill();
    if (hp > 0) {
      ctx.save(); ctx.shadowColor = hcol; ctx.shadowBlur = 10;
      ctx.fillStyle = S.hpFlash > 0 && Math.floor(S.hpFlash * 20) % 2 ? '#ffffff' : S.hpFlash < 0 ? '#c8ffe6' : hcol;
      TA.rrect(ctx, hx, hy, Math.max(10, hw * hp), 10, 5); ctx.fill(); ctx.restore();
    }
    drawHeart(ctx, 18, 16, S.hp <= 25 ? 0.6 + 0.4 * S.pulse : 1, hcol);
    // section line
    var sec = Math.max(0, S.sec), inf = secInfo(sec);
    TA.text(ctx, 'SECTION ' + (sec + 1) + '  ·  ' + inf.name.toUpperCase(), 14, 36, 11, '#c9d6ff', 'left', '800');
    TA.text(ctx, Math.round(bpmNow()) + ' BPM', W - 14, 36, 11, '#7a84ad', 'right', '800');
    var bi = S.bar >= 0 ? S.bar % SEC_BARS : -1, segW = (W - 28 - 15 * 2) / 16;
    for (i = 0; i < 16; i++) {
      ctx.fillStyle = i < bi ? 'rgba(125,249,255,0.55)' : i === bi ? 'rgba(255,255,255,' + (0.5 + 0.5 * S.pulse) + ')' : 'rgba(255,255,255,0.1)';
      ctx.fillRect(14 + i * (segW + 2), 46, segW, 3);
    }
    // timing meter
    var my = 620, mw = 120;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(W / 2 - mw / 2, my - 1, mw, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(W / 2 - 1, my - 6, 2, 12);
    for (i = 0; i < S.errs.length; i++) {
      var er = S.errs[i]; if (er.t <= 0) continue;
      var ex = W / 2 + C(er.d / WIN.good, -1, 1) * mw / 2, ad = Math.abs(er.d);
      ctx.globalAlpha = C(er.t, 0, 1);
      ctx.fillStyle = ad <= WIN.perfect ? '#ffe27a' : ad <= WIN.great ? '#7df9ff' : '#b49bff';
      ctx.fillRect(ex - 1, my - 5, 2, 10);
    }
    ctx.globalAlpha = 1;
    TA.text(ctx, 'early', W / 2 - mw / 2 - 18, my, 9, 'rgba(200,210,255,0.35)', 'center', '700');
    TA.text(ctx, 'late', W / 2 + mw / 2 + 16, my, 9, 'rgba(200,210,255,0.35)', 'center', '700');
    // count in
    if (t < 0 && !S.demo) {
      var beat = 60 / BPM0, left = Math.ceil(-t / beat), fr = (-t / beat) - Math.floor(-t / beat);
      var label = left >= 4 ? 'READY' : String(left);
      if (left <= 4) {
        ctx.globalAlpha = C(0.3 + fr, 0, 1);
        TA.text(ctx, label, W / 2, 340, Math.round((left >= 4 ? 30 : 64) * (0.9 + fr * 0.2)), '#ffffff');
        ctx.globalAlpha = 1;
      }
    } else if (t >= 0 && t < 60 / BPM0 && !S.demo) {
      ctx.globalAlpha = C(1 - t / (60 / BPM0), 0, 1);
      TA.text(ctx, 'GO!', W / 2, 340, 60, '#7df9ff');
      ctx.globalAlpha = 1;
    }
    // resume
    if (S.resumeT > 0 && S.phase === 'play') {
      var k = S.resumeT / S.resumeMax;
      ctx.strokeStyle = 'rgba(125,249,255,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(W / 2, 340, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
      TA.text(ctx, 'Get ready', W / 2, 340, 14, '#ffffff', 'center', '800');
    }
    // low health vignette
    if (S.hp < 30 || S.phase === 'dead') {
      var va = S.phase === 'dead' ? 0.5 : (1 - S.hp / 30) * (0.25 + 0.25 * S.pulse);
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
      vg.addColorStop(0, 'rgba(255,30,80,0)'); vg.addColorStop(1, 'rgba(255,30,80,' + va + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    if (S.phase === 'dead') {
      ctx.fillStyle = 'rgba(5,6,15,' + C(S.deadT * 0.5, 0, 0.55) + ')'; ctx.fillRect(0, 0, W, H);
      TA.text(ctx, 'THE MUSIC STOPS', W / 2, 330, 26, '#ff8fa8');
    }
  }
  function bannerAlpha() {
    if (!S.banner || S.demo) return 0;
    var bt = S.banner.t;
    return bt < 0.25 ? bt / 0.25 : bt > 2.1 ? C((2.6 - bt) / 0.5, 0, 1) : 1;
  }
  function drawHeart(ctx, x, y, a, col) {
    ctx.globalAlpha = a; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.bezierCurveTo(x - 10, y - 2, x - 5, y - 10, x, y - 4); ctx.bezierCurveTo(x + 5, y - 10, x + 10, y - 2, x, y + 6); ctx.fill();
    ctx.globalAlpha = 1;
  }

  /* ---------- pause ---------- */
  function onPause(g) {
    var ms = performance.now();
    var t = clockAt(ms);
    CK.frozen = t;
    stopAll(); busOff();
    for (var l = 0; l < LANES; l++) { var n = S.holding[l]; if (n) holdDone(g, n); }
    S.srcLane = {}; S.held = [0, 0, 0, 0];
  }
  function onResume(g) {
    var ms = performance.now();
    var t = CK.frozen != null ? CK.frozen : clockAt(ms);
    var rew = Math.min(1.6, Math.max(1.0, 2 * 60 / bpmNow()));
    var nt = Math.max(S.countIn, t - rew);
    CK.frozen = null;
    setClock(CK.src, nt, ms);
    S.raw = nt; S.now = nt - offsetMs / 1000;
    rewindPointers(nt);
    S.vi = S.mi;
    if (CK.src === 'audio') busOn();
    S.resumeT = S.resumeMax = t - nt;
  }

  /* ---------- timing offset controls (below the canvas) ---------- */
  var lastSuggest = null;
  function $(id) { return document.getElementById(id); }
  function paintCal() {
    var v = $('blCalVal');
    if (v) v.textContent = 'Timing ' + (offsetMs > 0 ? '+' : '') + offsetMs + ' ms' + (lastSuggest != null && lastSuggest !== offsetMs ? '  ·  Auto' : '');
    if (v) v.setAttribute('aria-label', 'Timing offset ' + offsetMs + ' milliseconds' + (lastSuggest != null ? '. Press to apply the suggested offset of ' + lastSuggest + ' milliseconds' : ''));
  }
  function setOffset(v) {
    offsetMs = C(Math.round(v), -250, 250);
    TA.store.set(OFFSET_KEY, offsetMs);
    paintCal();
    TA.sfx('click');
  }
  function bindCal() {
    var dn = $('blCalDown'), up = $('blCalUp'), v = $('blCalVal');
    function blur(b) { try { b.blur(); } catch (e) {} }
    if (dn) dn.addEventListener('click', function () { setOffset(offsetMs - 10); blur(dn); });
    if (up) up.addEventListener('click', function () { setOffset(offsetMs + 10); blur(up); });
    if (v) v.addEventListener('click', function () {
      if (lastSuggest != null) { setOffset(lastSuggest); lastSuggest = null; paintCal(); }
      else if (offsetMs !== 0) { setOffset(0); }
      blur(v);
    });
    paintCal();
  }

  /* ---------- input ---------- */
  var canvas = document.getElementById('game');
  function toWorld(e) {
    var r = canvas.getBoundingClientRect();
    var sx = r.width ? W / r.width : 1, sy = r.height ? H / r.height : 1;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  }
  var G = null;
  canvas.addEventListener('pointerdown', function (e) {
    if (!G || G.state() !== 'play' || !S || S.demo) return;
    var p = toWorld(e), lane = C(Math.floor(p.x / LW), 0, LANES - 1);
    press(G, lane, 'p' + e.pointerId, performance.now());
  });
  function ptrUp(e) { if (G && S) release(G, 'p' + e.pointerId); }
  canvas.addEventListener('pointerup', ptrUp);
  canvas.addEventListener('pointercancel', ptrUp);
  window.addEventListener('blur', function () { if (!S || !G) return; for (var k in S.srcLane) if (k.charAt(0) === 'k') release(G, k); });

  if (/[?&]debug\b/.test(location.search)) {
    window.__beat = function () { return S; };
    window.__beatApi = { CK: CK, AU: AU, clockAt: clockAt, WIN: WIN, offset: function () { return offsetMs; }, setOffset: setOffset, lastSuggest: function () { return lastSuggest; }, gen: function (until) { ensureBars(until); } };
  }

  G = TA.run({
    slug: 'beat-lanes', width: W, height: H, maxScale: 1.25,
    coachAt: 0.11,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new song every run. It keeps building until you drop the beat.' },
      { id: 'daily', label: "Today's run", hint: 'Everyone gets the same song today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    /* the count-in starts on the player's first touch (that touch is free) */
    waitForInput: true, waitText: 'Tap to start the song',
    setup: function (g) { stopAll(); busOff(); newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') demo(g, dt);
      else { if (S.phase === 'dead') { S.deadT += dt; S.now = S.deadNow + (1 - Math.exp(-S.deadT * 2.2)) * 0.35; } decay(dt); }
    },
    key: function (g, k) {
      var l = KEYMAP[k];
      if (l != null && !S.demo) press(g, l, 'k' + k, performance.now());
    },
    keyup: function (g, k) { if (KEYMAP[k] != null) release(g, 'k' + k); },
    onPause: onPause,
    onResume: onResume
  });
  bindCal();
})();
