/* Beat Stones — a small glowing creature crosses a river by hopping from
   stone to stone. The stones lie under the water and rise to the surface
   exactly on the beat of a groove synthesized live with TA.tone (no audio
   files): a shrinking ring around each stone closes on its beat, and the beat
   rail at the bottom shows what is coming. Tap on the beat to hop. Where the
   path forks, tap the left or right half (or press left / right) to choose a
   stone; one of them carries a coin. Pink swirls are rests: do not tap.
   An off-beat tap, a tap on a swirl or a missed stone sinks your footing a
   notch; three and you splash. Eight clean hops in a row win a notch back.
   Rhythms grow from plain quarter notes to forks, rests, eighth notes and
   syncopated off-beat stones while the tempo climbs.
   Fairness: every chart is built on an eighth-note grid with the tempo capped
   at 150 BPM, so two events are never closer than 0.2 s, and each event's
   Good window (up to 125 ms) is cut to half the gap to its neighbours, so a
   swirl never sits inside a stone's window. validate() re-checks
   every bar, and the debug bot proves that taps exactly on the beat clear
   every pattern with no sinks.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var BG = '#080A12', BG2 = '#111522', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166';
  var PERFECT = 0.045, GOOD = 0.125, MIN_GOOD = 0.10, MISSW = 0.18, LEAD = 2.2; // seconds / beats
  /* each event's Good window is GOOD, narrowed to half the gap to its
     neighbours (stones and swirls), so windows never overlap; at the 150 BPM
     cap an eighth-note gap is 0.2 s, so no window is ever below MIN_GOOD */
  var HERO_SY = 455, RAIL_Y = H - 30, RAIL_X = 58, RAIL_PX = 140;
  var MAX_BPM = 150, MAX_SINK = 3, STEADY = 8;
  var PROG = [0, 5, 3, 4]; // bass roots per bar (scale degrees in semitones below)
  var ROOTS = [0, 7, 9, 5];
  /* rhythm cells: eighth positions 0..7 that hold a stone; quarter positions
     (0, 2, 4, 6) without a stone become swirls (rests) */
  var PAT = [
    [[0, 2, 4, 6]],
    [[0, 2, 4, 6]],
    [[0, 2, 4], [0, 4, 6], [0, 2, 6], [0, 4], [2, 4, 6], [0, 2, 4, 6]],
    [[0, 1, 2, 4, 6], [0, 2, 3, 4, 6], [0, 2, 4, 5, 6], [0, 1, 2, 4], [0, 2, 4, 6, 7], [0, 2, 3, 4]],
    [[0, 2, 3, 6], [0, 1, 4, 5], [0, 3, 4, 6], [0, 2, 5, 6], [0, 3, 6], [0, 2, 3, 5, 6], [1, 2, 4, 6]],
    [[0, 1, 2, 3, 4, 6], [0, 2, 3, 5, 6, 7], [0, 1, 3, 4, 6], [0, 3, 5, 6], [0, 1, 2, 4, 5, 6], [0, 3, 4, 5, 7], [1, 2, 3, 5, 6]]
  ];
  var TIER_MSG = ['', 'Forks: tap the LEFT or RIGHT side', 'Pink swirl = rest. Don\'t tap!', 'Eighth notes: quick double hops', 'Off-beat stones: hop between beats', 'Full groove!'];

  var S;
  var debug = /[?&]debug\b/.test(location.search);

  /* ---------- chart ---------- */
  function endlessBar(i) {
    // tier by bar, tempo by bar; lower tiers mix in for breathing room
    var tier = i <= 4 ? 0 : i <= 8 ? 1 : i <= 14 ? 2 : i <= 20 ? 3 : i <= 28 ? 4 : 5;
    var bpm = Math.min(MAX_BPM, 92 + 3 * Math.floor((i - 1) / 4));
    return { tier: tier, bpm: bpm };
  }
  function dailyBar(t) {
    var tier = Math.min(5, Math.floor(t / 15));
    return { tier: tier, bpm: S.dailyBase + 5 * Math.floor(t / 18) };
  }

  function newBar(g) {
    var i = S.bars.length, r = g.rng, spec;
    if (i === 0) spec = { tier: 0, bpm: S.mode === 'daily' ? S.dailyBase : 92 };
    else spec = S.mode === 'daily' ? dailyBar(S.nextT) : endlessBar(i);
    var bar = { i: i, t0: S.nextT, bpm: spec.bpm, tier: spec.tier, beat: 60 / spec.bpm, dur: 240 / spec.bpm, eddies: {}, stones: {}, shore: false };
    S.nextT += bar.dur;
    S.bars.push(bar);
    if (i === 0) return bar; // count-in
    if (S.mode === 'daily' && bar.t0 >= S.songLen) { bar.shore = true; addEvent(g, bar, 0, 'shore'); S.lastBar = i; return bar; }
    var tier = spec.tier, pt = tier;
    // first bar of a tier always shows the new idea; later bars mix
    var fresh = S.tierSeen < tier;
    if (fresh) S.tierSeen = tier;
    if (!fresh && tier >= 2 && r() < 0.3) pt = r.int(Math.max(1, tier - 2), tier - 1);
    var cells = PAT[pt], cell;
    if (fresh && tier >= 2) cell = cells[0];
    else cell = r.pick(cells);
    if (i === 1) cell = [0, 2, 4, 6];
    for (var k = 0; k < 8; k++) {
      if (cell.indexOf(k) > -1) { bar.stones[k] = 1; addEvent(g, bar, k, 'stone'); }
      else if (k % 2 === 0) { bar.eddies[k] = 1; addEvent(g, bar, k, 'eddy'); }
    }
    return bar;
  }

  function addEvent(g, bar, k, type) {
    var r = g.rng, t = bar.t0 + k * bar.beat / 2;
    var prev = S.lastSlot, gapB = prev ? (t - prev.t) / bar.beat : 1;
    var dy = 62 + 38 * Math.min(1.5, gapB);
    var y = (prev ? prev.y : 0) - dy;
    var nb = gapB * bar.beat / 2;
    if (prev) prev.win = Math.min(prev.win, nb);
    var e = { id: ++S.idc, win: prev ? Math.min(GOOD, nb) : GOOD, t: t, type: type, bar: bar.i, k: k, beat: bar.beat, tier: bar.tier, judged: false, res: null, opts: [], pick: -1, decT: null, leftT: null };
    if (type === 'eddy') {
      e.x = S.pathX; e.y = y; e.judged = true; // rests never need a tap
    } else if (type === 'shore') {
      e.x = 200; e.y = y - 70; e.opts.push({ x: 200, y: y - 70, coin: false, shape: shape(), r: 0 });
    } else {
      var lastStone = S.lastStone;
      var gapStone = lastStone ? t - lastStone.t : 9;
      var forkP = bar.tier >= 2 ? 0.26 : bar.tier === 1 ? 0.38 : 0;
      var fork = forkP > 0 && k % 2 === 0 && gapStone >= bar.beat * 0.99 && !(lastStone && lastStone.opts.length > 1) && S.stoneCount > 3 && r() < forkP;
      if (fork) {
        var cx = C(S.pathX + r.range(-30, 30), 128, 272);
        var coin = r() < 0.5 ? 0 : 1;
        e.opts.push({ x: cx - 70, y: y, coin: coin === 0, shape: shape() });
        e.opts.push({ x: cx + 70, y: y, coin: coin === 1, shape: shape() });
        e.x = cx; e.y = y; S.pathX = cx;
      } else {
        var nx = C(S.pathX + r.range(-58, 58), 88, 312);
        if (Math.abs(nx - S.pathX) < 18) nx = C(S.pathX + (nx < 200 ? 30 : -30), 88, 312);
        S.pathX = nx;
        e.x = nx; e.y = y;
        e.opts.push({ x: nx, y: y, coin: false, shape: shape() });
      }
      // melody: a random walk on the pentatonic scale
      S.mel = C(S.mel + r.pick([-2, -1, -1, 1, 1, 2, 0, 3, -3]), 0, 10);
      e.pitch = S.mel;
      S.lastStone = e; S.stoneCount++;
    }
    S.lastSlot = e;
    S.ev.push(e);
  }
  function shape() {
    var a = [];
    for (var i = 0; i < 7; i++) a.push(0.84 + Math.random() * 0.24);
    return a;
  }

  /* independent check of the chart: windows never overlap, swirls sit outside
     every stone's Good window, tempo never above the cap */
  function validate(evs) {
    var bad = [], i, a, b;
    for (i = 0; i < evs.length; i++) {
      a = evs[i];
      if (a.win < MIN_GOOD - 1e-9) bad.push('window ' + a.win.toFixed(3) + ' at ' + a.t.toFixed(2));
      if (a.win > GOOD + 1e-9) bad.push('window too wide at ' + a.t.toFixed(2));
      b = evs[i + 1];
      if (!b) continue;
      if (b.t - a.t < 2 * MIN_GOOD - 1e-9) bad.push('gap ' + (b.t - a.t).toFixed(3) + ' at ' + a.t.toFixed(2));
      if (a.win + b.win > b.t - a.t + 1e-9) bad.push('windows overlap at ' + a.t.toFixed(2));
    }
    S.bars.forEach(function (bar) { if (bar.bpm > MAX_BPM) bad.push('tempo ' + bar.bpm); });
    return bad;
  }

  /* ---------- run ---------- */
  function newRun(g) {
    S = {
      mode: g.mode, T: 0, frameMs: performance.now(), phase: 'play', hold: 0, holdBeat: 0.5,
      bars: [], ev: [], ei: 0, nextT: 0, idc: 0, pathX: 200, mel: 4, lastSlot: null, lastStone: null, stoneCount: 0, tierSeen: 0,
      sb: 0, sk: 0, aoff: null,
      hero: { x: 200, y: 0, fx: 200, fy: 0, tx: 200, ty: 0, hopT: 1, hopDur: 0.15, squash: 0, look: 0 },
      cur: null, camY: -HERO_SY, sinks: 0, clean: 0, combo: 0, bestCombo: 0,
      perfect: 0, good: 0, miss: 0, offbeat: 0, hush: 0, rests: 0, coins: 0, hits: 0,
      lastHitT: -9, lastMissT: -9, lastOffT: -9, dipT: 0, splashT: 0, msg: '', msgT: 0, msgCol: '#fff',
      seen: {}, topBpm: 0, topTier: 0, endT: 0, songLen: 90, dailyBase: 100 + Math.floor(g.rng() * 9), key: 0, lastBar: -1,
      lastStatBpm: 0, lastJudge: null,
      /* Endless warm-up: the first four stone bars (plain quarter notes) let
         a newcomer find the beat; a miss there breaks the combo but costs no
         footing. A player's first three runs also win footing back sooner. */
      warmEnd: 0, graceEnd: 0, steady: STEADY
    };
    S.key = [0, 2, 3, 5, 7, -2][Math.floor(g.rng() * 6)];
    // the start bank stone the creature stands on
    S.home = { x: 200, y: 0 };
    S.hero.x = S.hero.fx = S.hero.tx = 200; S.hero.y = S.hero.fy = S.hero.ty = 0;
    if (S.mode === 'daily') { while (!S.bars.length || !S.bars[S.bars.length - 1].shore) newBar(g); }
    else while (S.nextT < 8) newBar(g);
    // both modes: until the first hop, the first two bars of stones cost no footing
    S.graceEnd = S.bars[0].dur + S.bars[1].dur * 2;
    if (S.mode !== 'daily') {
      var rookie = TA.store.get('tinyarcade_plays_beat-stones', 0) <= 3;
      // bars 1-4 are 92 BPM; a rookie's warm-up also covers the first forks (bars 5-8, 95 BPM)
      S.warmEnd = S.bars[0].dur + 4 * (240 / 92) + (rookie ? 4 * (240 / 95) : 0);
      if (rookie) S.steady = 5;
    }
    S.camY = S.hero.y - HERO_SY;
    g.stat('bpm', S.bars[0].bpm); g.stat('combo', 0);
  }

  function nowT() { return S.T + C((performance.now() - S.frameMs) / 1000, 0, 0.05); }
  function barAt(t) {
    for (var i = S.bars.length - 1; i >= 0; i--) if (t >= S.bars[i].t0) return S.bars[i];
    return S.bars[0];
  }
  function mult() { return 1 + Math.min(3, Math.floor(S.combo / 10)); }

  /* ---------- audio ---------- */
  function fq(base, semi) { return base * Math.pow(2, semi / 12); }
  function playStep(bar, k, at) {
    var tone = TA.tone;
    if (bar.i === 0) {
      if (k % 2 === 0) tone({ f: k === 6 ? 1760 : 1320, d: 0.05, type: 'square', v: 0.07, at: at });
      return;
    }
    var bass = 55 * Math.pow(2, S.key / 12);
    if (bar.shore) {
      if (k === 0) {
        tone({ f: bass * 2, d: 1.8, type: 'sine', v: 0.22, at: at });
        [0, 4, 7, 12, 16].forEach(function (st, i) { tone({ f: fq(bass * 4, st), d: 1.6, type: 'triangle', v: 0.05, at: at + i * 0.06 }); });
      }
      return;
    }
    var tier = bar.tier, root = ROOTS[bar.i % 4];
    // kick
    if (k === 0 || k === 4 || (tier >= 3 && k === 7 && bar.i % 2 === 1) || (tier >= 5 && k === 3)) tone({ f: 130, f2: 42, d: 0.2, type: 'sine', v: 0.42, at: at });
    // snare
    if (tier >= 1 && (k === 2 || k === 6)) tone({ noise: true, f: 1900, f2: 700, d: 0.12, v: 0.13, at: at });
    // hats
    tone({ noise: true, f: k % 2 ? 9000 : 7000, hp: true, d: tier >= 4 && k % 2 ? 0.07 : 0.025, v: k % 2 ? 0.03 : 0.045, at: at });
    // bass
    if (k === 0 || k === 4 || (tier >= 2 && k === 7) || (tier >= 4 && k === 3)) tone({ f: fq(bass, root) * (k === 7 ? 2 : 1) * 2, d: 0.26, type: 'triangle', v: 0.2, at: at });
    // pad
    if (k === 0) [0, 4, 7].forEach(function (st) { tone({ f: fq(bass * 4, root + st), d: bar.dur * 0.95, type: 'sine', v: 0.03, at: at }); });
    // arp (later tiers)
    if (tier >= 3 && k % 2 === 1) tone({ f: fq(bass * 8, root + [0, 4, 7, 12][(k >> 1) % 4]), d: 0.08, type: 'square', v: 0.018, at: at });
    // rest cue: a soft bubble where a swirl turns
    if (bar.eddies[k]) tone({ f: 260, f2: 620, d: 0.09, type: 'sine', v: 0.08, at: at });
  }
  function schedule() {
    var ac = null;
    if (S.phase === 'play' && !TA.isMuted()) { try { ac = TA.audioContext(); } catch (er) { ac = null; } }
    if (ac) {
      var raw = ac.currentTime - S.T;
      if (S.aoff == null || Math.abs(raw - S.aoff) > 0.06) S.aoff = raw;
      else S.aoff += (raw - S.aoff) * 0.03;
    }
    var look = S.T + 0.12;
    for (var guard = 0; guard < 64; guard++) {
      var bar = S.bars[S.sb];
      if (!bar) break;
      if (S.sk >= 8) { S.sb++; S.sk = 0; continue; }
      var tk = bar.t0 + S.sk * bar.beat / 2;
      if (tk > look) break;
      if (ac && tk >= S.T - 0.02) {
        var at = tk + S.aoff - ac.currentTime;
        if (at >= -0.015) playStep(bar, S.sk, Math.max(0, at));
      }
      S.sk++;
    }
  }
  function hopSound(e, perfect) {
    var base = 392 * Math.pow(2, S.key / 12), f = TA.note(e.pitch || 0, base);
    TA.tone({ f: f, d: 0.22, type: 'triangle', v: perfect ? 0.2 : 0.14 });
    TA.tone({ f: f * 2, d: 0.1, type: 'sine', v: perfect ? 0.09 : 0.05, at: 0.01 });
  }

  /* ---------- play ---------- */
  function say(text, col) { S.msg = text; S.msgT = 2.4; S.msgCol = col || '#fff'; }

  function tap(g, side) {
    if (!S || S.phase !== 'play' || S.hold > 0) return;
    var tt = nowT(), i, e;
    // 1. a stone in its window
    var best = null, bd = 1e9;
    for (i = S.ei; i < S.ev.length; i++) {
      e = S.ev[i];
      if (e.t > tt + MISSW) break;
      if (e.judged) continue;
      var d = Math.abs(e.t - tt);
      if (d <= e.win && d < bd) { best = e; bd = d; }
    }
    if (best) { hit(g, best, tt - best.t, side); return; }
    if (tt - S.lastHitT < 0.12) return; // a double tap after a hop is forgiven
    // 2. a swirl: tapping a rest
    for (i = Math.max(0, S.ei - 6); i < S.ev.length; i++) {
      e = S.ev[i];
      if (e.t > tt + GOOD) break;
      if (e.type === 'eddy' && !e.tapped && Math.abs(e.t - tt) <= e.win) {
        e.tapped = true; S.hush++;
        sink(g, 'REST!', e.x, e.y);
        return;
      }
    }
    // 3. just outside a stone's window: that stone is lost (one sink, not two)
    for (i = S.ei; i < S.ev.length; i++) {
      e = S.ev[i];
      if (e.t > tt + MISSW) break;
      if (!e.judged && e.t - tt > e.win && e.t - tt <= MISSW) { missStone(g, e, 'EARLY'); S.lastMissT = e.t; return; }
    }
    if (Math.abs(tt - S.lastMissT) <= MISSW + 0.01) return; // another tap for a stone already lost
    if (tt < S.bars[0].dur - 0.25) return; // taps during the count-in are free
    // 4. nothing near: off beat
    if (tt - S.lastOffT < 0.3) return;
    S.lastOffT = tt; S.offbeat++;
    sink(g, 'OFF BEAT', S.hero.x, S.hero.y);
  }

  function hit(g, e, d, side) {
    var perfect = Math.abs(d) <= PERFECT, o;
    e.judged = true; e.res = 'hit'; e.decT = S.T;
    if (e.opts.length > 1) {
      var pick = side === 'L' ? 0 : side === 'R' ? 1 : (Math.abs(e.opts[0].x - S.hero.x) <= Math.abs(e.opts[1].x - S.hero.x) ? 0 : 1);
      e.pick = pick;
    } else e.pick = 0;
    o = e.opts[e.pick];
    if (S.cur) S.cur.leftT = S.T;
    S.cur = e;
    var h = S.hero;
    h.fx = h.x; h.fy = h.y; h.tx = o.x; h.ty = o.y; h.hopT = 0;
    h.hopDur = e.type === 'shore' ? 0.4 : 0.15;
    S.lastHitT = nowT();
    S.hits++; S.combo++; S.clean++;
    if (S.combo > S.bestCombo) S.bestCombo = S.combo;
    if (perfect) S.perfect++; else S.good++;
    var m = mult(), pts = (perfect ? 100 : 50) * m;
    g.addScore(pts);
    S.lastJudge = { t: S.T, txt: perfect ? 'PERFECT' : 'GOOD', col: perfect ? GREEN : CYAN, d: d };
    g.fx.text(o.x, o.y - 40, (perfect ? 'PERFECT ' : 'GOOD ') + '+' + pts, perfect ? GREEN : CYAN, perfect ? 17 : 15);
    hopSound(e, perfect);
    if (perfect) g.fx.ring(o.x, o.y, GREEN, 46, 0.35);
    if (o.coin) {
      o.coin = false; o.got = true; S.coins++;
      var cp = 150 * m; g.addScore(cp);
      g.sfx('coin', Math.min(8, S.coins));
      g.fx.burst(o.x, o.y - 18, GOLD, 16, 200, 2.6);
      g.fx.text(o.x, o.y - 62, 'COIN +' + cp, GOLD, 16);
    }
    if (S.combo > 0 && S.combo % 10 === 0 && S.combo <= 30) { g.fx.text(W / 2, 128, 'x' + mult() + ' COMBO', GOLD, 24); g.sfx('combo', S.combo / 10); }
    if (S.clean >= S.steady && S.sinks > 0) {
      S.sinks--; S.clean = 0;
      g.fx.text(o.x, o.y - 84, 'STEADY! footing back', GREEN, 15); g.sfx('power');
    }
    g.stat('combo', S.combo);
    if (e.type === 'shore') arrive(g);
  }

  function missStone(g, e, label) {
    e.judged = true; e.res = 'miss'; e.decT = S.T; S.miss++;
    var warm = e.t < S.warmEnd || (S.hits === 0 && e.t < S.graceEnd);
    if (warm && e.type === 'stone') {
      /* warm-up: the creature scrambles onto the stone it missed, so the next
         stones stay on screen while the player finds the beat */
      var h = S.hero, pk = e.opts.length > 1 && Math.abs(e.opts[1].x - h.x) < Math.abs(e.opts[0].x - h.x) ? 1 : 0;
      e.res = 'hit'; e.pick = pk;
      if (S.cur) S.cur.leftT = S.T;
      S.cur = e;
      h.fx = h.x; h.fy = h.y; h.tx = e.opts[pk].x; h.ty = e.opts[pk].y; h.hopT = 0; h.hopDur = 0.24;
    }
    sink(g, label, e.x, e.y, warm);
  }

  function sink(g, label, x, y, warm) {
    if (warm || (warm == null && (S.T < S.warmEnd || (S.hits === 0 && S.T < S.graceEnd)))) { // warm-up: the combo breaks, the footing holds
      S.combo = 0; S.clean = 0; g.stat('combo', 0);
      S.lastJudge = { t: S.T, txt: label, col: PINK, d: 0 };
      g.fx.text(x, y - 40, label, PINK, 15);
      g.fx.text(x, y - 60, S.T < S.warmEnd ? 'warm-up: no footing lost' : 'tap as the ring closes', '#c9d6ff', 12);
      g.sfx('miss');
      return;
    }
    S.sinks++; S.combo = 0; S.clean = 0; S.dipT = 0.45;
    g.stat('combo', 0);
    S.lastJudge = { t: S.T, txt: label, col: PINK, d: 0 };
    g.fx.text(x, y - 40, label, PINK, 17);
    g.fx.spray(S.hero.x, S.hero.y + 8, BLUE, 12, -Math.PI / 2, 2.4, 170, 420);
    g.fx.shake(4, 0.18);
    g.sfx('miss'); g.buzz(25);
    if (S.sinks >= MAX_SINK) splash(g);
  }

  function splash(g) {
    S.phase = 'splash'; S.splashT = 0;
    g.fx.spray(S.hero.x, S.hero.y, CYAN, 40, -Math.PI / 2, 2.2, 320, 600);
    g.fx.ring(S.hero.x, S.hero.y, BLUE, 80, 0.6);
    g.fx.flash(BLUE, 0.35); g.fx.shake(10, 0.4);
    g.sfx('hurt'); g.buzz([30, 30, 60]);
  }

  function arrive(g) {
    S.phase = 'shore'; S.endT = 0;
    var bonus = 300 * (MAX_SINK - S.sinks) + 50 * S.coins;
    g.addScore(bonus);
    g.fx.text(W / 2, 200, 'ACROSS!  +' + bonus, GOLD, 26);
    g.fx.burst(S.hero.tx, S.hero.ty, GOLD, 40, 300, 3);
    g.sfx('win');
  }

  function finish(g, won) {
    var judged = S.perfect + S.good + S.miss;
    var pct = judged ? Math.round(S.perfect / judged * 100) : 0;
    g.over({
      title: won ? 'Across the river!' : 'Splash!',
      message: won ? 'You crossed today\'s river with ' + (MAX_SINK - S.sinks) + ' footing left.' : 'You hopped ' + S.hits + ' stones before the river took you.',
      stats: [['Stones', S.hits], ['Perfect', pct + '%'], ['Best combo', S.bestCombo], ['Coins', S.coins], ['Top tempo', S.topBpm]],
      delay: 300
    });
  }

  function update(g, dt, rawDt) {
    S.frameMs = performance.now();
    var h = S.hero;
    if (S.msgT > 0) S.msgT -= rawDt;
    if (S.dipT > 0) S.dipT -= rawDt;
    if (h.hopT < 1) {
      h.hopT = Math.min(1, h.hopT + rawDt / h.hopDur);
      var p = TA.ease(h.hopT);
      h.x = TA.lerp(h.fx, h.tx, p); h.y = TA.lerp(h.fy, h.ty, p);
      if (h.hopT >= 1) {
        h.squash = 1; g.sfx('land');
        g.fx.ring(h.x, h.y + 4, CYAN, 30, 0.3);
        g.fx.spray(h.x, h.y + 10, BLUE, 6, -Math.PI / 2, 2.8, 90, 300);
      }
    }
    if (h.squash > 0) h.squash = Math.max(0, h.squash - rawDt * 5);
    S.camY += (h.y - HERO_SY - S.camY) * (1 - Math.exp(-6 * rawDt));

    if (S.hold > 0) { // count back in after a pause
      var before = Math.ceil(S.hold / S.holdBeat);
      S.hold -= rawDt;
      var after = Math.ceil(S.hold / S.holdBeat);
      if (after < before && after > 0) g.sfx('tick');
      if (S.hold <= 0) { S.hold = 0; S.frameMs = performance.now(); }
      return;
    }
    if (S.phase === 'splash') {
      S.splashT += rawDt;
      if (S.splashT > 1.1) finish(g, false);
      return;
    }
    if (S.phase === 'shore') {
      S.endT += rawDt;
      if (S.endT > 1.6) finish(g, true);
      return;
    }

    S.T += dt;
    if (S.mode !== 'daily') while (S.nextT < S.T + 8) newBar(g);
    schedule();

    var bar = barAt(S.T);
    if (bar.bpm > S.topBpm) S.topBpm = bar.bpm;
    if (bar.tier > S.topTier) S.topTier = bar.tier;
    if (bar.bpm !== S.lastStatBpm) { S.lastStatBpm = bar.bpm; g.stat('bpm', bar.bpm); }

    // events: misses, kept rests, tutorial messages
    for (var i = S.ei; i < S.ev.length; i++) {
      var e = S.ev[i];
      if (e.t - S.T > LEAD * e.beat) break;
      if (!e.announced) {
        e.announced = true;
        var b = S.bars[e.bar];
        if (!S.seen['tier' + b.tier] && TIER_MSG[b.tier] && e.k === 0) { S.seen['tier' + b.tier] = 1; say(TIER_MSG[b.tier], b.tier === 2 ? PINK : CYAN); }
        if (e.type === 'shore') say('The far bank! One last hop', GOLD);
        if (!S.seen.warm && S.warmEnd && e.type === 'stone') { S.seen.warm = 1; say('Warm-up: misses are free for now', GREEN); }
      }
      if (e.type === 'eddy') {
        if (!e.kept && !e.tapped && S.T > e.t + e.win) { e.kept = true; S.rests++; g.addScore(10); g.fx.text(e.x, e.y - 24, 'rest', PINK, 12); }
        continue;
      }
      if (!e.judged && S.T > e.t + e.win) {
        if (e.type === 'shore') { // the bank is wide: a late arrival still lands, just no points
          e.judged = true; e.res = 'hit'; if (S.cur) S.cur.leftT = S.T; S.cur = e;
          h.fx = h.x; h.fy = h.y; h.tx = e.opts[0].x; h.ty = e.opts[0].y; h.hopT = 0; h.hopDur = 0.5;
          arrive(g); break;
        }
        missStone(g, e, 'MISS');
        S.lastMissT = e.t;
        if (S.phase !== 'play') break;
      }
    }
    // drop the past
    while (S.ei < S.ev.length && S.ev[S.ei].judged && S.ev[S.ei].t < S.T - GOOD - 0.05 && S.ev[S.ei] !== S.cur && S.ei < S.ev.length - 1) S.ei++;
    if (S.ei > 60) { var cut = S.ei - 30; S.ev.splice(0, cut); S.ei -= cut; }
  }

  /* ---------- drawing ---------- */
  function stoneUp(e, oi) {
    var o = e.opts[oi];
    if (S.T < e.t) return TA.ease(C(1 - (e.t - S.T) / (e.beat * 0.9), 0, 1));
    if (e.res === 'hit' && e.pick === oi) {
      if (e === S.cur) return 1;
      return C(1 - (S.T - (e.leftT || S.T)) / 0.45, 0, 1);
    }
    if (!e.judged) return 1;
    return C(1 - (S.T - e.decT) / 0.35, 0, 1) * (o ? 1 : 0);
  }

  function drawStone(ctx, o, e, oi, u, isCur) {
    var R = 23, x = o.x, y = o.y;
    if (e.type === 'shore') {
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(S.T * 4);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y + 4, 34, 14, 0, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = 1;
      TA.glow(ctx, x, y, 50, GOLD, 0.35);
      return;
    }
    var lead = e.t - S.T, vis = lead > 0 ? C(1 - lead / (LEAD * e.beat), 0, 1) : 0;
    var bodyA = Math.max(vis * 0.34, u);
    if (bodyA <= 0.02) return;
    var sinkV = isCur ? S.sinks / MAX_SINK : 0;
    var dip = isCur && S.dipT > 0 ? Math.sin(S.dipT / 0.45 * Math.PI) * 4 : 0;
    var s = 0.72 + 0.28 * u, yy = y + (1 - u) * 8 + dip + sinkV * 4;
    // waterline ripple
    ctx.strokeStyle = 'rgba(53,217,242,' + (0.25 * u) + ')'; ctx.lineWidth = 1.5;
    var rp = (S.T * 1.3 + e.id * 0.37) % 1;
    ctx.beginPath(); ctx.ellipse(x, yy + 4, R * s * (1.15 + rp * 0.5), R * s * (0.75 + rp * 0.3), 0, 0, 6.283);
    ctx.globalAlpha = u * (1 - rp); ctx.stroke(); ctx.globalAlpha = 1;
    // body
    ctx.save(); ctx.translate(x, yy); ctx.scale(s, s * 0.82);
    ctx.globalAlpha = bodyA;
    ctx.beginPath();
    for (var i = 0; i < 7; i++) {
      var a = i / 7 * 6.283 + 0.3, rr = R * o.shape[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    var gr = ctx.createLinearGradient(0, -R, 0, R);
    gr.addColorStop(0, '#3b3f66'); gr.addColorStop(1, '#1a1d36');
    ctx.fillStyle = gr; ctx.fill();
    var rim = e.res === 'miss' ? PINK : (e.res === 'hit' && e.pick === oi) ? CYAN : (o.coin ? GOLD : VIOLET);
    ctx.strokeStyle = rim; ctx.lineWidth = 2.5; ctx.stroke();
    if (u < 1) { // still under water: a blue veil over the stone
      ctx.globalAlpha = bodyA * (1 - u) * 0.75; ctx.fillStyle = '#0c1a3c'; ctx.fill();
    }
    // water covering a sinking stone
    if (sinkV > 0) {
      ctx.save(); ctx.clip();
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(30,70,160,' + (0.35 + sinkV * 0.3) + ')';
      ctx.fillRect(-R * 1.3, R * (1 - sinkV * 1.5), R * 2.6, R * 2);
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // glow at the beat
    if (Math.abs(lead) < 0.12 && !e.judged) TA.glow(ctx, x, yy, 42, CYAN, 0.4 * (1 - Math.abs(lead) / 0.12));
    // coin
    if (o.coin && bodyA > 0.05 && (!e.judged || u > 0.05)) {
      if (!e.judged) u = Math.max(u, 0.35 + vis * 0.65);
      var cy = yy - 22 - Math.sin(S.T * 5 + e.id) * 3, cw = Math.abs(Math.cos(S.T * 3 + e.id)) * 7 + 2;
      TA.glow(ctx, x, cy, 20, GOLD, 0.5 * u);
      ctx.globalAlpha = u; ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.ellipse(x, cy, cw, 8, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(x - cw * 0.25, cy - 2, cw * 0.3, 3, 0, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawRing(ctx, x, y, e, col, dashed) {
    var lead = e.t - S.T;
    if (lead < -0.02 || lead > LEAD * e.beat) return;
    var b = lead / e.beat, r = 25 + b * 26;
    ctx.globalAlpha = C(1 - b / LEAD, 0, 1) * 0.9;
    ctx.strokeStyle = col; ctx.lineWidth = b < 0.25 ? 3.5 : 2;
    if (dashed && ctx.setLineDash) ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
    if (dashed && ctx.setLineDash) ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  function drawEddy(ctx, e) {
    var lead = e.t - S.T, vis = 0.3 + 0.7 * C(1 - lead / (LEAD * e.beat), 0, 1);
    if (lead > LEAD * e.beat) return;
    var fade = e.kept ? C(1 - (S.T - e.t - e.win) / 0.6, 0, 1) : e.tapped ? C(1 - (S.T - e.t) / 0.8, 0, 1) : 1;
    var a = vis * fade;
    if (a <= 0.01) return;
    var spin = S.T * (e.tapped ? 9 : 4) + e.id;
    ctx.save(); ctx.translate(e.x, e.y); ctx.globalAlpha = a;
    ctx.strokeStyle = PINK; ctx.lineWidth = 2;
    for (var arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (var s = 0; s <= 16; s++) {
        var t = s / 16, ang = spin + arm * 2.094 + t * 3.2, rr = 3 + t * 17;
        var px = Math.cos(ang) * rr, py = Math.sin(ang) * rr * 0.6;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#2a0f26'; ctx.beginPath(); ctx.ellipse(0, 0, 4, 2.6, 0, 0, 6.283); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
    if (!e.kept && !e.tapped) drawRing(ctx, e.x, e.y, e, PINK, true);
  }

  function drawHero(ctx, g) {
    var h = S.hero, t = g.t;
    var air = h.hopT < 1 ? Math.sin(h.hopT * Math.PI) : 0;
    var lift = air * (h.hopDur > 0.3 ? 40 : 24);
    var sq = h.squash * 0.25, sx = 1 + sq - air * 0.12, sy = 1 - sq + air * 0.18;
    var sinkY = S.phase === 'splash' ? S.splashT * 30 : 0;
    var x = h.x, y = h.y - 14 - lift + sinkY + (S.sinks / MAX_SINK) * 4;
    if (S.phase === 'splash' && S.splashT > 0.5) return;
    // shadow
    ctx.globalAlpha = 0.35 - air * 0.15; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(h.x, h.y + 2, 12 - air * 3, 4, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    var pulse = 0.5 + 0.5 * Math.sin(S.T * 6.283 / barAt(S.T).beat);
    TA.glow(ctx, x, y, 34 + pulse * 6, CYAN, 0.45);
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
    // antenna
    ctx.strokeStyle = '#bff6ff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(4, -20, 2 + Math.sin(t * 4) * 2, -24); ctx.stroke();
    ctx.fillStyle = PINK; ctx.beginPath(); ctx.arc(2 + Math.sin(t * 4) * 2, -25, 3, 0, 6.283); ctx.fill();
    TA.glow(ctx, 2, -25, 9, PINK, 0.6);
    // body
    var gr = ctx.createRadialGradient(-3, -4, 1, 0, 0, 14);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#9ff3ff'); gr.addColorStop(1, CYAN);
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 12, 0, 0, 6.283); ctx.fill();
    // feet
    ctx.fillStyle = '#7fe9fa';
    ctx.beginPath(); ctx.ellipse(-6, 11, 4, 2.4, 0, 0, 6.283); ctx.ellipse(6, 11, 4, 2.4, 0, 0, 6.283); ctx.fill();
    // eyes look toward the next stone
    var nx = 0, nxt = nextStone();
    if (nxt) nx = C((nxt.x - h.x) / 60, -1, 1) * 2;
    var blink = (t % 3.3) < 0.1 ? 0.2 : 1;
    ctx.fillStyle = '#0b1030';
    ctx.beginPath(); ctx.ellipse(-4.5 + nx, -3, 2.2, 3 * blink, 0, 0, 6.283); ctx.ellipse(4.5 + nx, -3, 2.2, 3 * blink, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(244,114,182,0.5)';
    ctx.beginPath(); ctx.arc(-8, 3, 2.2, 0, 6.283); ctx.arc(8, 3, 2.2, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function nextStone() {
    for (var i = S.ei; i < S.ev.length; i++) { var e = S.ev[i]; if (!e.judged && e.type !== 'eddy') return e; }
    return null;
  }

  function bankEdge(x, y, up) { return y + Math.sin(x * 0.05 + (up ? 1.7 : 0)) * 6 + Math.sin(x * 0.13) * 2; }
  function drawBank(ctx, y, up) {
    // y: the waterline; up: land lies above it (far bank) or below it (start bank)
    var far = up ? y - 460 : y + 460, x;
    var gr = ctx.createLinearGradient(0, y, 0, up ? y - 160 : y + 160);
    gr.addColorStop(0, '#2b2450'); gr.addColorStop(1, '#141028');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(0, far);
    for (x = 0; x <= W; x += 10) ctx.lineTo(x, bankEdge(x, y, up));
    ctx.lineTo(W, far); ctx.closePath(); ctx.fill();
    // moss strip along the waterline
    ctx.strokeStyle = 'rgba(163,230,53,0.22)'; ctx.lineWidth = 12;
    ctx.beginPath();
    for (x = 0; x <= W; x += 10) { var yy = bankEdge(x, y, up) + (up ? -6 : 6); if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(163,230,53,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (x = 0; x <= W; x += 10) { yy = bankEdge(x, y, up); if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
    ctx.stroke();
    // glowing flowers on the land
    for (var i = 0; i < 16; i++) {
      var fx = (i * 83 + (up ? 41 : 7)) % 380 + 10, fy = (up ? -1 : 1) * (30 + ((i * 47) % 120));
      var col = i % 3 === 0 ? GOLD : i % 3 === 1 ? PINK : GREEN;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(S.T * 2 + i);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(fx, bankEdge(fx, y, up) + fy, 2.2, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // reeds at the waterline
    ctx.strokeStyle = 'rgba(163,230,53,0.5)'; ctx.lineWidth = 1.6;
    for (x = 14; x < W; x += 31) {
      var by = bankEdge(x, y, up) + (up ? -4 : 4), sw = Math.sin(S.T * 1.5 + x) * 3;
      ctx.beginPath(); ctx.moveTo(x, by); ctx.quadraticCurveTo(x + sw, by - 12, x + sw * 2, by - 24); ctx.stroke();
    }
  }

  function draw(g, ctx) {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1024'); bg.addColorStop(1, BG);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (!S) return;
    var cam = S.camY;
    var mid = ctx.createRadialGradient(W / 2, H * 0.45, 20, W / 2, H * 0.45, 330);
    mid.addColorStop(0, 'rgba(77,141,255,0.10)'); mid.addColorStop(1, 'rgba(77,141,255,0)');
    ctx.fillStyle = mid; ctx.fillRect(0, 0, W, H);
    var ft = S.phase === 'play' ? S.T : S.T + (S.splashT || 0) + (S.endT || 0);
    // river current streaks (flowing left to right)
    ctx.lineCap = 'round';
    for (var i = 0; i < 22; i++) {
      var wy = Math.floor(cam / 46) * 46 + i * 46;
      var seed = ((wy / 46) * 73856093) & 1023;
      var sy = wy - cam + (seed % 20);
      var len = 26 + (seed % 50), sp = 22 + (seed % 30);
      var sx = ((seed * 7 + ft * sp) % (W + 140)) - 70;
      ctx.strokeStyle = 'rgba(77,141,255,' + (0.07 + (seed % 7) * 0.012) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + len, sy + Math.sin(sx * 0.02) * 2); ctx.stroke();
      var sx2 = ((seed * 13 + ft * sp * 0.7 + 200) % (W + 140)) - 70;
      ctx.strokeStyle = 'rgba(139,92,246,0.06)';
      ctx.beginPath(); ctx.moveTo(sx2, sy + 22); ctx.lineTo(sx2 + len * 0.7, sy + 22); ctx.stroke();
    }
    // glints on the water, pulsing with the beat
    var bt = barAt(S.T), bp = Math.pow(1 - ((S.T - bt.t0) % bt.beat) / bt.beat, 3);
    ctx.fillStyle = '#9fd0ff';
    for (i = 0; i < 14; i++) {
      var gy = Math.floor(cam / 90) * 90 + i * 90, gs = ((gy / 90) * 2654435761) >>> 0;
      var gx = (gs % 380) + 10 + Math.sin(ft * 0.7 + i) * 6, gyy = gy - cam + (gs >> 10) % 60;
      ctx.globalAlpha = 0.12 + 0.25 * bp * ((gs >> 4) % 3 === 0 ? 1 : 0.3);
      ctx.fillRect(gx, gyy, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(0, -cam);
    // start bank
    if (S.home.y + 30 - cam < H + 20) drawBank(ctx, S.home.y + 30, false);
    // far bank in today's run
    var last = S.ev[S.ev.length - 1];
    if (last && last.type === 'shore' && last.y - cam > -420) drawBank(ctx, last.y + 40, true);
    // path guide: faint dotted line between upcoming events
    var vis = [];
    for (i = Math.max(0, S.ei - 4); i < S.ev.length; i++) {
      var e = S.ev[i];
      if (e.y - cam > H + 60) continue;
      if (e.y - cam < -60) break;
      vis.push(e);
    }
    // swirls first, then stones, then rings
    vis.forEach(function (e) { if (e.type === 'eddy') drawEddy(ctx, e); });
    vis.forEach(function (e) {
      if (e.type === 'eddy') return;
      for (var oi = 0; oi < e.opts.length; oi++) drawStone(ctx, e.opts[oi], e, oi, stoneUp(e, oi), e === S.cur);
    });
    vis.forEach(function (e) {
      if (e.type === 'eddy' || e.judged) return;
      for (var oi = 0; oi < e.opts.length; oi++) drawRing(ctx, e.opts[oi].x, e.opts[oi].y, e, e.type === 'shore' ? GOLD : e.opts[oi].coin ? GOLD : CYAN, false);
      if (e.opts.length > 1 && e.t - S.T < LEAD * e.beat) {
        var a = C(1 - (e.t - S.T) / (LEAD * e.beat), 0, 1);
        ctx.globalAlpha = a * 0.8;
        TA.text(ctx, 'L', e.opts[0].x - 36, e.opts[0].y, 13, '#c9d6ff', 'center', '800');
        TA.text(ctx, 'R', e.opts[1].x + 36, e.opts[1].y, 13, '#c9d6ff', 'center', '800');
        ctx.globalAlpha = 1;
      }
    });
    // home stone
    if (!S.cur || S.T < 1.5) {
      var hu = S.cur ? C(1 - (S.T - (S.cur.t)) / 0.5, 0, 1) : 1;
      if (hu > 0) {
        ctx.globalAlpha = hu; ctx.fillStyle = '#2a2f55'; ctx.strokeStyle = GREEN; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(S.home.x, S.home.y + 4, 30, 15, 0, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    drawHero(ctx, g);
    ctx.restore();
  }

  function drawRail(ctx) {
    var y = RAIL_Y, cur = barAt(S.T);
    ctx.fillStyle = 'rgba(8,10,18,0.78)';
    TA.rrect(ctx, 10, y - 17, W - 20, 34, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.rect(12, y - 16, W - 24, 32); ctx.clip();
    // beat ticks
    for (var bi = Math.max(0, S.bars.indexOf(cur) - 1); bi < S.bars.length; bi++) {
      var b = S.bars[bi];
      if (RAIL_X + (b.t0 - S.T) * RAIL_PX > W) break;
      for (var q = 0; q < 4; q++) {
        var x = RAIL_X + (b.t0 + q * b.beat - S.T) * RAIL_PX;
        if (x < 0 || x > W) continue;
        ctx.strokeStyle = q === 0 ? 'rgba(139,92,246,0.55)' : 'rgba(77,141,255,0.22)';
        ctx.lineWidth = q === 0 ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(x, y - (q === 0 ? 13 : 8)); ctx.lineTo(x, y + (q === 0 ? 13 : 8)); ctx.stroke();
      }
    }
    for (var i = Math.max(0, S.ei - 4); i < S.ev.length; i++) {
      var e = S.ev[i], ex = RAIL_X + (e.t - S.T) * RAIL_PX;
      if (ex > W + 10) break;
      if (ex < 0) continue;
      if (e.type === 'eddy') {
        if (e.kept || e.tapped) continue;
        ctx.strokeStyle = PINK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ex - 4, y - 4); ctx.lineTo(ex + 4, y + 4); ctx.moveTo(ex + 4, y - 4); ctx.lineTo(ex - 4, y + 4); ctx.stroke();
        continue;
      }
      if (e.judged) continue;
      if (e.type === 'shore') { ctx.fillStyle = GOLD; ctx.fillRect(ex - 3, y - 11, 6, 22); continue; }
      if (e.opts.length > 1) {
        ctx.fillStyle = e.opts[0].coin ? GOLD : CYAN; ctx.beginPath(); ctx.arc(ex, y - 6, 4.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = e.opts[1].coin ? GOLD : CYAN; ctx.beginPath(); ctx.arc(ex, y + 6, 4.5, 0, 6.283); ctx.fill();
      } else {
        ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(ex, y, 6, 0, 6.283); ctx.fill();
      }
    }
    ctx.restore();
    // hit marker
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(RAIL_X, y, 9, 0, 6.283); ctx.stroke();
    TA.glow(ctx, RAIL_X, y, 18, CYAN, 0.3);
  }

  function drawTop(g, ctx) {
    if (!S) return;
    // footing pips (top left)
    TA.text(ctx, 'FOOTING', 14, 16, 10, '#9aa3c7', 'left', '700');
    for (var i = 0; i < MAX_SINK; i++) {
      var on = i < MAX_SINK - S.sinks, x = 22 + i * 26, y = 36;
      ctx.fillStyle = on ? '#2e3360' : 'rgba(255,255,255,0.06)';
      ctx.strokeStyle = on ? (S.sinks === MAX_SINK - 1 ? PINK : CYAN) : 'rgba(255,255,255,0.18)';
      if (on && S.sinks === MAX_SINK - 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(g.t * 5));
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y, 10, 7, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (S.T < S.warmEnd && S.T >= S.bars[0].dur && S.phase === 'play') {
      TA.text(ctx, 'WARM-UP ' + Math.ceil(S.warmEnd - S.T) + 's', 14, 60, 10, GREEN, 'left', '800');
    }
    if (S.sinks > 0 && S.phase === 'play') {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(12, 48, 70, 3);
      ctx.fillStyle = GREEN; ctx.fillRect(12, 48, 70 * C(S.clean / S.steady, 0, 1), 3);
    }
    // combo (top right)
    if (S.combo > 1) {
      var m = mult();
      TA.text(ctx, S.combo + ' combo' + (m > 1 ? '  x' + m : ''), W - 14, 18, 14, m > 1 ? GOLD : '#c9d6ff', 'right');
    }
    var bar = barAt(S.T);
    TA.text(ctx, bar.bpm + ' BPM', W - 14, 38, 11, '#7a84ad', 'right', '700');
    // today's song progress
    if (S.mode === 'daily') {
      var fr = C(S.T / (S.songLen + 2), 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, 120, 10, 160, 6, 3); ctx.fill();
      ctx.fillStyle = GOLD; TA.rrect(ctx, 120, 10, Math.max(6, 160 * fr), 6, 3); ctx.fill();
      TA.text(ctx, 'to the far bank', 200, 26, 10, '#9aa3c7', 'center', '700');
    }
    // count-in numbers
    if (g.begun === false && g.state() === 'play') {
      TA.text(ctx, 'Hop on the beat', W / 2, 250, 30, '#ffffff');
      TA.text(ctx, 'Tap when the ring closes on a stone', W / 2, 286, 14, '#c9d6ff', 'center', '700');
    } else if (S.bars.length && S.T < S.bars[0].dur && S.phase === 'play' && g.state() !== 'ready') {
      var b0 = S.bars[0], n = Math.floor(S.T / b0.beat), ph = (S.T % b0.beat) / b0.beat;
      ctx.globalAlpha = 1 - ph * 0.7;
      TA.text(ctx, n < 3 ? String(3 - n) : 'HOP!', W / 2, 250, Math.round(54 * (1.15 - ph * 0.2)), n < 3 ? '#ffffff' : GREEN);
      ctx.globalAlpha = 1;
      TA.text(ctx, 'Tap when the ring closes on a stone', W / 2, 300, 14, '#c9d6ff', 'center', '700');
    }
    if (S.hold > 0) {
      ctx.fillStyle = 'rgba(8,10,18,0.5)'; ctx.fillRect(0, 0, W, H);
      TA.text(ctx, String(Math.ceil(S.hold / S.holdBeat)), W / 2, 260, 56, '#ffffff');
      TA.text(ctx, 'Get ready', W / 2, 306, 15, '#c9d6ff', 'center', '700');
    }
    // tutorial / section message
    if (S.msgT > 0 && S.phase === 'play') {
      var a = C(S.msgT / 0.4, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.7)';
      ctx.font = '800 15px system-ui, -apple-system, "Segoe UI", sans-serif';
      var tw = ctx.measureText(S.msg).width;
      TA.rrect(ctx, W / 2 - tw / 2 - 14, 70, tw + 28, 30, 15); ctx.fill();
      ctx.strokeStyle = S.msgCol; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, S.msg, W / 2, 86, 15, S.msgCol);
      ctx.globalAlpha = 1;
    }
    // timing meter: last tap early / late
    if (S.lastJudge && S.T - S.lastJudge.t < 0.8 && S.phase === 'play') {
      var j = S.lastJudge, al = C(1 - (S.T - j.t) / 0.8, 0, 1);
      ctx.globalAlpha = al * 0.8;
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(W / 2 - 60, RAIL_Y - 30, 120, 3);
      ctx.fillStyle = GREEN; ctx.fillRect(W / 2 - 60 * PERFECT / GOOD, RAIL_Y - 30, 120 * PERFECT / GOOD, 3);
      if (j.col !== PINK) { ctx.fillStyle = '#fff'; ctx.fillRect(W / 2 + C(j.d / GOOD, -1, 1) * 60 - 1.5, RAIL_Y - 34, 3, 11); }
      ctx.globalAlpha = 1;
    }
    drawRail(ctx);
  }

  /* ---------- input ---------- */
  if (debug) window.__beatStones = { S: function () { return S; }, validate: function () { return validate(S.ev); }, GOOD: GOOD, PERFECT: PERFECT, MISSW: MISSW };

  TA.run({
    slug: 'beat-stones', width: W, height: H, maxScale: 1.25,
    coachAt: 0.13,
    modes: [
      { id: 'endless', label: 'Endless river', hint: 'The river never ends: forks, rests and off-beat stones arrive as the tempo climbs.' },
      { id: 'daily', label: "Today's run", hint: 'A fixed 90-second song, the same for everyone today. Reach the far bank. Your best for today is kept.' }
    ],
    seedSalt: 61,
    waitForInput: true, waitText: 'Tap to start the music',
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (S.phase === 'splash') S.splashT += dt;
      if (S.phase === 'shore') S.endT += dt;
      if (S.hero.hopT < 1) { S.hero.hopT = Math.min(1, S.hero.hopT + dt / S.hero.hopDur); var p = TA.ease(S.hero.hopT); S.hero.x = TA.lerp(S.hero.fx, S.hero.tx, p); S.hero.y = TA.lerp(S.hero.fy, S.hero.ty, p); }
      S.camY += (S.hero.y - HERO_SY - S.camY) * (1 - Math.exp(-6 * dt));
    },
    onResume: function (g) { if (S && S.phase === 'play') { S.holdBeat = Math.max(0.4, barAt(S.T).beat); S.hold = S.holdBeat * 3 - 1e-6; } },
    down: function (g, p) { tap(g, p.x < W / 2 ? 'L' : 'R'); },
    key: function (g, k) {
      if (k === 'ArrowLeft' || k === 'KeyA' || k === 'KeyF') tap(g, 'L');
      else if (k === 'ArrowRight' || k === 'KeyD' || k === 'KeyJ') tap(g, 'R');
      else if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'Enter' || k === 'KeyK') tap(g, null);
    }
  });
})();
