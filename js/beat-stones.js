/* Beat Stones — a small glowing creature crosses a night river by hopping
   from stone to stone. The stones lie under the water and rise to the
   surface exactly on the beat of a groove synthesized live with TA.tone (no
   audio files): a shrinking ring around each stone closes on its beat, and
   the beat rail at the bottom shows what is coming. Tap on the beat to hop.
   Endless is a set list of six songs, each one river reach that ends on an
   island, each bringing one new kind of stone with a callout the first time
   it appears: plain stones (the warm-up), forks (left or right; the gold
   stone has tighter timing but carries a coin), pink swirls (rests: do not
   tap), quick eighth-note pairs, off-beat stones, and the Moonfall finale.
   Clearing the finale completes the set; then the Encore runs on with
   faster verses and tighter windows until the river takes you. Today's run
   is one fixed 90-second river to the far bank, the same for everyone.
   An off-beat tap, a tap on a swirl, a slip on a gold stone or a missed
   stone sinks your footing a notch; three and you splash. Clean hops and
   every island win footing back.
   Fairness: every chart is built on an eighth-note grid with the tempo capped
   at 150 BPM, so two events are never closer than 0.2 s, and each event's
   Good window is cut to half the gap to its neighbours, so a swirl never
   sits inside a stone's window. validate() re-checks every bar.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = 6.2832;
  var BG = '#080A12', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166';
  var PERFECT = 0.045, GOOD = 0.125, MIN_GOOD = 0.10, MIN_WIN = 0.07, GOLD_WIN = 0.075, MISSW = 0.18, LEAD = 2.2; // seconds / beats
  var HERO_SY = 455, RAIL_Y = H - 30, RAIL_X = 58, RAIL_PX = 140;
  var MAX_BPM = 150, MAX_SINK = 3, STEADY = 8;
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
  /* the set list: one river reach per song, each ends on an island */
  var SONGS = [
    { name: 'SHALLOWS', tier: 0, bpm: 92, bars: 8, pal: 0, key: 0 },
    { name: 'FORK RUN', tier: 1, bpm: 96, bars: 8, pal: 1, key: 2 },
    { name: 'SWIRL POOL', tier: 2, bpm: 100, bars: 8, pal: 2, key: -3 },
    { name: 'QUICK STEPS', tier: 3, bpm: 106, bars: 9, pal: 3, key: 5 },
    { name: 'OFF-BEAT REEDS', tier: 4, bpm: 112, bars: 9, pal: 4, key: 0 },
    { name: 'MOONFALL', tier: 5, bpm: 118, bars: 10, pal: 5, key: 3, finale: true }
  ];
  function songSpec(i) {
    if (i < SONGS.length) return SONGS[i];
    var e = i - SONGS.length;
    return { name: 'ENCORE ' + (e + 1), tier: 5, bpm: Math.min(MAX_BPM, 124 + e * 6), bars: 10, pal: (e + 2) % 6, key: [0, 2, 5, -2][e % 4], encore: e + 1,
      win: Math.max(MIN_WIN + 0.005, 0.105 - e * 0.01) };
  }
  /* first time each kind of stone shows up: a callout points at it */
  var CALL = {
    fork: ['FORK', 'Tap the LEFT or RIGHT side', 'Gold stone: tighter timing, coin +150'],
    rest: ['REST SWIRL', 'Pink swirl = rest. Don\'t tap!', 'The music keeps going: wait it out'],
    eighth: ['QUICK STEPS', 'Two stones in one beat: hop-hop', 'Tap twice, in time'],
    offbeat: ['OFF-BEAT STONE', 'This one lands between the beats', 'Listen for the off-beat'],
    island: ['ISLAND', 'Hop on to finish the song', 'An island gives back one footing']
  };
  /* water palettes per song: [deep, mid, streak, glint, accent] as rgb */
  var PALS = [
    [[8, 26, 40], [14, 52, 70], [53, 217, 242], [170, 240, 255], [163, 230, 53]],
    [[8, 16, 42], [16, 38, 92], [77, 141, 255], [160, 200, 255], [255, 209, 102]],
    [[18, 10, 42], [44, 22, 86], [139, 92, 246], [210, 180, 255], [244, 114, 182]],
    [[6, 26, 28], [14, 60, 52], [163, 230, 53], [200, 255, 170], [53, 217, 242]],
    [[28, 8, 34], [70, 18, 70], [244, 114, 182], [255, 190, 230], [255, 209, 102]],
    [[12, 12, 40], [38, 34, 100], [255, 209, 102], [255, 240, 190], [139, 92, 246]]
  ];

  var S;
  var debug = /[?&]debug\b/.test(location.search);

  /* ---------- scenery (looks only) ---------- */
  var DECO = { fish: [], fly: [], bed: [], float: [] };
  (function () {
    var R = TA.rng(9091), i;
    for (i = 0; i < 5; i++) DECO.fish.push({ x: R() * W, y: R() * 900, sp: R.range(18, 34) * (R.chance(0.5) ? 1 : -1), ph: R() * TAU, sz: R.range(0.8, 1.25), col: R.pick([GOLD, PINK, CYAN, '#ff9a5c']) });
    for (i = 0; i < 18; i++) DECO.fly.push({ x: R() * W, y: R() * H, vx: R.range(-8, 8), vy: R.range(-6, 6), ph: R() * TAU });
    for (i = 0; i < 40; i++) DECO.bed.push({ x: R() * W, y: R() * 1200, rx: R.range(5, 16), ry: R.range(3, 9), a: R.range(0.15, 0.35) });
    for (i = 0; i < 8; i++) DECO.float.push({ x: R() * W, y: R() * 1000, sp: R.range(8, 16), kind: i % 3, ph: R() * TAU, r: R.range(7, 11) });
  })();
  function mixPal(f, j) {
    var a = PALS[Math.floor(f) % PALS.length][j], b = PALS[Math.ceil(f) % PALS.length][j], u = f - Math.floor(f);
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  }
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; }

  /* ---------- chart ---------- */
  function dailyBar(t) {
    var tier = Math.min(5, Math.floor(t / 15));
    return { tier: tier, bpm: S.dailyBase + 5 * Math.floor(t / 18) };
  }
  function mkBar(i, bpm, tier) {
    var bar = { i: i, t0: S.nextT, bpm: bpm, tier: tier, beat: 60 / bpm, dur: 240 / bpm, eddies: {}, stones: {}, shore: false, song: 0, sbar: 0, pal: 0, key: 0, win: GOOD, encore: 0 };
    S.nextT += bar.dur;
    S.bars.push(bar);
    return bar;
  }

  function newBar(g) {
    var i = S.bars.length, r = g.rng, bar, sp;
    if (i === 0) {
      bar = mkBar(0, S.mode === 'daily' ? S.dailyBase : SONGS[0].bpm, 0);
      bar.countIn = true;
      return bar;
    }
    if (S.mode === 'daily') {
      var spec = dailyBar(S.nextT);
      bar = mkBar(i, spec.bpm, spec.tier); bar.pal = spec.tier;
      if (bar.t0 >= S.songLen) { bar.shore = true; bar.final = true; addEvent(g, bar, 0, 'shore'); S.lastBar = i; return bar; }
    } else {
      sp = songSpec(S.gen.song);
      if (S.gen.sbar >= sp.bars) {
        // the island at the end of the song; the next song is counted in on it
        var nx = songSpec(S.gen.song + 1);
        bar = mkBar(i, nx.bpm, sp.tier); bar.shore = true; bar.song = S.gen.song; bar.pal = sp.pal; bar.key = nx.key; bar.nextSong = S.gen.song + 1;
        bar.finale = !!sp.finale; bar.encore = sp.encore || 0;
        addEvent(g, bar, 0, 'shore');
        S.gen.song++; S.gen.sbar = 0;
        return bar;
      }
      S.gen.sbar++;
      var bpm = Math.min(MAX_BPM, sp.bpm + (sp.finale ? 2 * Math.floor((S.gen.sbar - 1) / 3) : 0));
      bar = mkBar(i, bpm, sp.tier); bar.song = S.gen.song; bar.sbar = S.gen.sbar; bar.pal = sp.pal; bar.key = sp.key; bar.win = sp.win || GOOD;
      bar.encore = sp.encore || 0;
    }
    var tier = bar.tier, pt = tier;
    // the first bar of a new tier always shows the new idea; later bars mix
    var fresh = S.tierSeen < tier;
    if (fresh) S.tierSeen = tier;
    if (!fresh && tier >= 2 && r() < 0.3) pt = r.int(Math.max(1, tier - 2), tier - 1);
    var cells = PAT[pt], cell;
    if (fresh && tier >= 2) cell = cells[0];
    else cell = r.pick(cells);
    if (i === 1) cell = [0, 2, 4, 6];
    for (var k = 0; k < 8; k++) {
      if (cell.indexOf(k) > -1) { bar.stones[k] = 1; addEvent(g, bar, k, 'stone', cell); }
      else if (k % 2 === 0) { bar.eddies[k] = 1; addEvent(g, bar, k, 'eddy'); }
    }
    return bar;
  }

  function addEvent(g, bar, k, type, cell) {
    var r = g.rng, t = bar.t0 + k * bar.beat / 2;
    var prev = S.lastSlot, gapB = prev ? (t - prev.t) / bar.beat : 1;
    var dy = 62 + 38 * Math.min(1.5, gapB);
    var y = (prev ? prev.y : 0) - dy;
    if (prev && prev.type === 'shore') y = prev.y - 175;   // step off the island
    var nb = gapB * bar.beat / 2;
    if (prev) prev.win = Math.min(prev.win, nb);
    var e = { id: ++S.idc, win: prev ? Math.min(bar.win, nb) : bar.win, t: t, type: type, bar: bar.i, k: k, beat: bar.beat, tier: bar.tier, judged: false, res: null, opts: [], pick: -1, decT: null, leftT: null, isNew: null };
    if (type === 'eddy') {
      e.x = S.pathX; e.y = y; e.judged = true; // rests never need a tap
      if (!S.seenKind.rest) { S.seenKind.rest = 1; e.isNew = 'rest'; }
    } else if (type === 'shore') {
      e.x = 200; e.y = y - 70; e.opts.push({ x: 200, y: y - 70, coin: false, shape: shape(), r: 0 });
      e.finale = bar.finale; e.final = bar.final; e.song = bar.song; e.nextSong = bar.nextSong;
      if (!S.seenKind.island && !bar.final) { S.seenKind.island = 1; e.isNew = 'island'; }
      S.pathX = 200;
    } else {
      var lastStone = S.lastStone;
      var gapStone = lastStone ? t - lastStone.t : 9;
      var forkP = bar.tier >= 2 ? 0.26 : bar.tier === 1 ? 0.4 : 0;
      var fork = forkP > 0 && (S.mode === 'daily' || bar.sbar >= 2) && k % 2 === 0 && gapStone >= bar.beat * 0.99 && !(lastStone && lastStone.opts.length > 1) && S.stoneCount > 3 && r() < forkP;
      if (fork) {
        var cx = C(S.pathX + r.range(-30, 30), 128, 272);
        var gold = r() < 0.5 ? 0 : 1;
        e.opts.push({ x: cx - 70, y: y, coin: gold === 0, gold: gold === 0, shape: shape() });
        e.opts.push({ x: cx + 70, y: y, coin: gold === 1, gold: gold === 1, shape: shape() });
        e.x = cx; e.y = y; S.pathX = cx;
        if (!S.seenKind.fork) { S.seenKind.fork = 1; e.isNew = 'fork'; }
      } else {
        var nx = C(S.pathX + r.range(-58, 58), 88, 312);
        if (Math.abs(nx - S.pathX) < 18) nx = C(S.pathX + (nx < 200 ? 30 : -30), 88, 312);
        S.pathX = nx;
        e.x = nx; e.y = y;
        e.opts.push({ x: nx, y: y, coin: false, shape: shape() });
        if (cell && k % 2 === 1) {
          var kind = cell.indexOf(k + 1) > -1 || k === 7 ? 'eighth' : 'offbeat';
          if (!S.seenKind[kind]) { S.seenKind[kind] = 1; e.isNew = kind; }
        }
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
     every stone's Good window, tempo never above the cap; windows narrower
     than 100 ms only in the encore */
  function validate(evs) {
    var bad = [], i, a, b;
    for (i = 0; i < evs.length; i++) {
      a = evs[i];
      if (a.win < MIN_WIN - 1e-9) bad.push('window ' + a.win.toFixed(3) + ' at ' + a.t.toFixed(2));
      if (a.win > GOOD + 1e-9) bad.push('window too wide at ' + a.t.toFixed(2));
      var ab = S.bars[a.bar];
      if (a.win < MIN_GOOD - 1e-9 && !(ab && ab.encore)) bad.push('narrow window outside the encore at ' + a.t.toFixed(2));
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
      sb: 0, sk: 0, aoff: null, gen: { song: 0, sbar: 0 }, seenKind: {},
      hero: { x: 200, y: 0, fx: 200, fy: 0, tx: 200, ty: 0, hopT: 1, hopDur: 0.15, squash: 0, look: 0 },
      cur: null, camY: -HERO_SY, sinks: 0, clean: 0, combo: 0, bestCombo: 0,
      perfect: 0, good: 0, miss: 0, offbeat: 0, hush: 0, rests: 0, coins: 0, slips: 0, hits: 0,
      lastHitT: -9, lastMissT: -9, lastOffT: -9, dipT: 0, splashT: 0,
      topBpm: 0, topTier: 0, endT: 0, songLen: 90, dailyBase: 100 + Math.floor(g.rng() * 9), lastBar: -1,
      lastStatBpm: 0, lastJudge: null, songsDone: 0, setDone: false, card: null, call: null, pal: 0, rip: [], beatK: -1, beatPulse: 0, flash: 0, fishScare: 0,
      warmEnd: 0, graceEnd: 0, steady: STEADY
    };
    S.key = [0, 2, 3, 5, 7, -2][Math.floor(g.rng() * 6)];
    S.home = { x: 200, y: 0 };
    S.hero.x = S.hero.fx = S.hero.tx = 200; S.hero.y = S.hero.fy = S.hero.ty = 0;
    if (S.mode === 'daily') { while (!S.bars.length || !S.bars[S.bars.length - 1].shore) newBar(g); }
    else while (S.nextT < 8) newBar(g);
    S.pal = S.bars[1] ? S.bars[1].pal : 0;
    // both modes: until the first hop, the first two bars of stones cost no footing
    S.graceEnd = S.bars[0].dur + S.bars[1].dur * 2;
    if (S.mode !== 'daily') {
      /* Endless warm-up: the whole first song (plain quarter notes) lets a
         newcomer find the beat; a miss there breaks the combo but costs no
         footing. A player's first three runs also get the first half of
         song 2 free and win footing back sooner. */
      var rookie = TA.store.get('tinyarcade_plays_beat-stones', 0) <= 3;
      S.warmEnd = 240 / SONGS[0].bpm * (1 + SONGS[0].bars) + (rookie ? 240 / SONGS[1].bpm * 5 : 0);
      if (rookie) S.steady = 5;
    } else {
      // today's run: the plain stones and the first forks (about 30 s) are a warm-up too
      S.warmEnd = S.bars[0].dur;
      for (var wb = 1; wb < S.bars.length && S.bars[wb].tier <= 1; wb++) S.warmEnd = S.bars[wb].t0 + S.bars[wb].dur;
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
  function curSong() { var b = barAt(S.T); return b.shore && S.cur && S.cur.type === 'shore' && b.nextSong != null ? b.nextSong : b.song; }

  /* ---------- audio ---------- */
  function fq(base, semi) { return base * Math.pow(2, semi / 12); }
  function playStep(bar, k, at) {
    var tone = TA.tone;
    var bass = 55 * Math.pow(2, (S.key + (bar.key || 0)) / 12);
    if (bar.countIn) {
      if (k % 2 === 0) tone({ f: k === 6 ? 1760 : 1320, d: 0.05, type: 'square', v: 0.07, at: at });
      return;
    }
    if (bar.shore) {
      if (k === 0) {
        tone({ f: bass * 2, d: 1.6, type: 'sine', v: 0.22, at: at });
        [0, 4, 7, 12, 16].forEach(function (st, i) { tone({ f: fq(bass * 4, st), d: 1.4, type: 'triangle', v: 0.05, at: at + i * 0.06 }); });
      }
      // count the next song in on the island: two clicks, then go
      if (!bar.final && (k === 4 || k === 6)) tone({ f: k === 6 ? 1760 : 1320, d: 0.05, type: 'square', v: 0.07, at: at });
      return;
    }
    var tier = bar.tier, root = ROOTS[bar.i % 4];
    if (k === 0 || k === 4 || (tier >= 3 && k === 7 && bar.i % 2 === 1) || (tier >= 5 && k === 3)) tone({ f: 130, f2: 42, d: 0.2, type: 'sine', v: 0.42, at: at });
    if (tier >= 1 && (k === 2 || k === 6)) tone({ noise: true, f: 1900, f2: 700, d: 0.12, v: 0.13, at: at });
    if (tier >= 5 && (k === 2 || k === 6)) tone({ noise: true, f: 3200, f2: 1500, d: 0.06, v: 0.08, hp: true, at: at + 0.012 }); // clap
    tone({ noise: true, f: k % 2 ? 9000 : 7000, hp: true, d: tier >= 4 && k % 2 ? 0.07 : 0.025, v: k % 2 ? 0.03 : 0.045, at: at });
    if (k === 0 || k === 4 || (tier >= 2 && k === 7) || (tier >= 4 && k === 3)) tone({ f: fq(bass, root) * (k === 7 ? 2 : 1) * 2, d: 0.26, type: 'triangle', v: 0.2, at: at });
    if (k === 0) [0, 4, 7].forEach(function (st) { tone({ f: fq(bass * 4, root + st), d: bar.dur * 0.95, type: 'sine', v: 0.03, at: at }); });
    if (tier >= 3 && k % 2 === 1) tone({ f: fq(bass * 8, root + [0, 4, 7, 12][(k >> 1) % 4]), d: 0.08, type: 'square', v: 0.018, at: at });
    if (tier >= 5 && k % 2 === 0 && bar.sbar % 2 === 0) tone({ f: fq(bass * 16, root + [12, 7, 4, 7][(k >> 1) % 4]), d: 0.12, type: 'sine', v: 0.03, at: at }); // moonfall bells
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
    var bar = S.bars[e.bar] || {}, base = 392 * Math.pow(2, (S.key + (bar.key || 0)) / 12), f = TA.note(e.pitch || 0, base);
    TA.tone({ f: f, d: 0.22, type: 'triangle', v: perfect ? 0.2 : 0.14 });
    TA.tone({ f: f * 2, d: 0.1, type: 'sine', v: perfect ? 0.09 : 0.05, at: 0.01 });
    TA.tone({ noise: true, f: 1400, f2: 500, d: 0.07, v: 0.05 });   // a small splash
  }

  /* ---------- play ---------- */
  function ripple(x, y, col, max) { if (S.rip.length < 24) S.rip.push({ x: x, y: y, t: 0, col: col, max: max || 0.7 }); }

  function tap(g, side) {
    if (!S || S.phase !== 'play' || S.hold > 0) return;
    var tt = nowT(), i, e;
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
    for (i = Math.max(0, S.ei - 6); i < S.ev.length; i++) {
      e = S.ev[i];
      if (e.t > tt + GOOD) break;
      if (e.type === 'eddy' && !e.tapped && Math.abs(e.t - tt) <= e.win) {
        e.tapped = true; S.hush++;
        sink(g, 'REST!', e.x, e.y);
        return;
      }
    }
    for (i = S.ei; i < S.ev.length; i++) {
      e = S.ev[i];
      if (e.t > tt + MISSW) break;
      if (!e.judged && e.type !== 'shore' && e.t - tt > e.win && e.t - tt <= MISSW) { missStone(g, e, 'EARLY'); S.lastMissT = e.t; return; }
    }
    if (Math.abs(tt - S.lastMissT) <= MISSW + 0.01) return; // another tap for a stone already lost
    if (tt < S.bars[0].dur - 0.25) return; // taps during the count-in are free
    var cb = barAt(tt);
    if (cb.shore && S.cur && S.cur.type === 'shore') return; // resting on an island is free
    if (tt - S.lastOffT < 0.3) return;
    S.lastOffT = tt; S.offbeat++;
    sink(g, 'OFF BEAT', S.hero.x, S.hero.y);
  }

  function hit(g, e, d, side) {
    var perfect = Math.abs(d) <= PERFECT, o;
    e.judged = true; e.res = 'hit'; e.decT = S.T;
    if (e.opts.length > 1) {
      // a plain hop (Space) takes the safe stone; a side tap takes that side
      var safe = e.opts[0].gold ? 1 : 0;
      e.pick = side === 'L' ? 0 : side === 'R' ? 1 : safe;
    } else e.pick = 0;
    o = e.opts[e.pick];
    if (S.cur) S.cur.leftT = S.T;
    S.cur = e;
    var h = S.hero;
    h.fx = h.x; h.fy = h.y; h.tx = o.x; h.ty = o.y; h.hopT = 0;
    h.hopDur = e.type === 'shore' ? 0.4 : 0.15;
    S.lastHitT = nowT();
    // the gold stone: tighter timing, a coin only if you land it clean
    if (o.gold && Math.abs(d) > GOLD_WIN) {
      o.coin = false; o.slipped = true; S.slips++; S.good++;
      hopSound(e, false);
      ripple(o.x, o.y, PINK, 0.6);
      sink(g, 'SLIPPED', o.x, o.y);
      return;
    }
    S.hits++; S.combo++; S.clean++;
    if (S.combo > S.bestCombo) S.bestCombo = S.combo;
    if (perfect) S.perfect++; else S.good++;
    var m = mult(), pts = (perfect ? 100 : 50) * m;
    g.addScore(pts);
    S.lastJudge = { t: S.T, txt: perfect ? 'PERFECT' : 'GOOD', col: perfect ? GREEN : CYAN, d: d };
    g.fx.text(o.x, o.y - 40, (perfect ? 'PERFECT ' : 'GOOD ') + '+' + pts, perfect ? GREEN : CYAN, perfect ? 18 : 16);
    hopSound(e, perfect);
    o.lit = 1;
    ripple(o.x, o.y, perfect ? GREEN : CYAN, 0.7);
    if (perfect) { g.fx.ring(o.x, o.y, GREEN, 50, 0.35); g.fx.burst(o.x, o.y, '#d9ffb0', 8, 140, 2, 0.35); S.flash = 0.25; }
    if (o.coin) {
      o.coin = false; o.got = true; S.coins++;
      var cp = 150 * m; g.addScore(cp);
      g.sfx('coin', Math.min(8, S.coins));
      g.fx.burst(o.x, o.y - 18, GOLD, 18, 220, 2.8);
      g.fx.text(o.x, o.y - 64, 'GOLD +' + cp, GOLD, 17);
    }
    if (S.combo > 0 && S.combo % 10 === 0 && S.combo <= 30) { g.fx.text(W / 2, 250, 'x' + mult() + ' COMBO', GOLD, 26); g.sfx('combo', S.combo / 10); S.fishScare = 1; }
    var bar = S.bars[e.bar];
    if (S.clean >= S.steady && S.sinks > 0 && !(bar && bar.encore)) {
      S.sinks--; S.clean = 0;
      g.fx.text(o.x, o.y - 86, 'STEADY! footing back', GREEN, 15); g.sfx('power');
    }
    g.stat('combo', S.combo);
    if (e.type === 'shore') arrive(g, e);
  }

  function missStone(g, e, label) {
    e.judged = true; e.res = 'miss'; e.decT = S.T; S.miss++;
    var warm = e.t < S.warmEnd || (S.hits === 0 && e.t < S.graceEnd);
    if (warm && e.type === 'stone') {
      /* warm-up: the creature scrambles onto the stone it missed, so the next
         stones stay on screen while the player finds the beat */
      var h = S.hero, pk = e.opts.length > 1 && e.opts[0].gold ? 1 : 0;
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
      g.fx.text(x, y - 40, label, PINK, 16);
      g.fx.text(x, y - 60, S.T < S.warmEnd ? 'warm-up: no footing lost' : 'tap as the ring closes', '#dfe6ff', 13);
      g.sfx('miss');
      return;
    }
    S.sinks++; S.combo = 0; S.clean = 0; S.dipT = 0.45;
    g.stat('combo', 0);
    S.lastJudge = { t: S.T, txt: label, col: PINK, d: 0 };
    g.fx.text(x, y - 40, label, PINK, 18);
    g.fx.spray(S.hero.x, S.hero.y + 8, BLUE, 12, -Math.PI / 2, 2.4, 170, 420);
    g.fx.shake(4, 0.18);
    ripple(S.hero.x, S.hero.y, PINK, 0.8);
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

  function arrive(g, e) {
    var h = S.hero;
    g.fx.burst(h.tx, h.ty, GOLD, 40, 300, 3);
    ripple(h.tx, h.ty, GOLD, 1);
    if (S.mode === 'daily' || e.final) {
      S.phase = 'shore'; S.endT = 0;
      var bonus = 300 * (MAX_SINK - S.sinks) + 50 * S.coins;
      g.addScore(bonus);
      g.fx.text(W / 2, 200, 'ACROSS!  +' + bonus, GOLD, 26);
      g.sfx('win');
      return;
    }
    // an island: the song is done, footing comes back, the next song counts in
    var si = e.song, sp = songSpec(si);
    S.songsDone = si + 1;
    var back = S.sinks > 0 && !sp.encore ? 1 : 0;   // encore islands give no footing back
    S.sinks -= back;
    var bonus2 = 200 + 100 * Math.min(si, 8) + (MAX_SINK - S.sinks) * 50;
    g.addScore(bonus2);
    var nx = songSpec(si + 1);
    if (e.finale) {
      S.setDone = true;
      bonus2 += 1000; g.addScore(1000);
      S.card = { t: 0, a: 'SET COMPLETE!', b: 'All six songs crossed. Encore next', top: 'MOONFALL CLEARED  +' + bonus2, big: true };
      g.fx.flash(GOLD, 0.3); g.fx.shake(5, 0.3);
      for (var i = 0; i < 4; i++) g.fx.burst(60 + i * 93, 180 + (i % 2) * 40, [GOLD, PINK, CYAN, GREEN][i], 26, 260, 3, 0.9);
      g.sfx('win');
    } else {
      S.card = { t: 0, a: nx.name, b: nx.bpm + ' BPM' + (nx.finale ? '  \u00b7  the finale' : nx.encore ? '  \u00b7  tighter timing' : ''), top: sp.name + ' CLEARED  +' + bonus2 + (back ? '  +1 footing' : ''), next: si + 1 };
      g.sfx('power');
    }
    g.fx.text(h.tx, h.ty - 50, 'SONG CLEAR', GOLD, 22);
  }

  function finish(g, won) {
    var judged = S.perfect + S.good + S.miss;
    var pct = judged ? Math.round(S.perfect / judged * 100) : 0;
    var enc = Math.max(0, S.songsDone - SONGS.length);
    var songsTxt = S.setDone ? 'Set + ' + enc + ' encore' : S.songsDone + ' of ' + SONGS.length;
    var msg;
    if (S.mode === 'daily') msg = won ? 'You crossed today\'s river with ' + (MAX_SINK - S.sinks) + ' footing left.' : 'You hopped ' + S.hits + ' stones before the river took you.';
    else if (S.setDone) msg = 'Set complete, then ' + enc + ' encore verse' + (enc === 1 ? '' : 's') + '. ' + S.hits + ' stones hopped.';
    else msg = 'The river took you in song ' + (S.songsDone + 1) + ' of ' + SONGS.length + ' (' + songSpec(S.songsDone).name.toLowerCase() + '). ' + S.hits + ' stones hopped.';
    var stats = S.mode === 'daily' ? [['Stones', S.hits], ['Perfect', pct + '%'], ['Best combo', S.bestCombo], ['Gold', S.coins], ['Top tempo', S.topBpm]]
      : [['Songs', songsTxt], ['Stones', S.hits], ['Perfect', pct + '%'], ['Best combo', S.bestCombo], ['Gold', S.coins]];
    g.over({ title: won ? 'Across the river!' : S.setDone ? 'Encore over' : 'Splash!', message: msg, stats: stats, delay: 300 });
  }

  function update(g, dt, rawDt) {
    S.frameMs = performance.now();
    var h = S.hero;
    if (S.dipT > 0) S.dipT -= rawDt;
    stepLooks(rawDt);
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
    // the beat: everything on screen pulses with it
    var bk = Math.floor((S.T - bar.t0) / bar.beat), bid = bar.i * 4 + bk;
    if (bid !== S.beatK) {
      S.beatK = bid; S.beatPulse = 1;
      if (bk === 0 && S.T > S.bars[0].dur) ripple(h.x, h.y, rgba(mixPal(S.pal, 2), 0.9), 0.9);
    }
    S.pal += ((bar.pal || 0) - S.pal) * (1 - Math.exp(-1.2 * rawDt));

    // events: misses, kept rests, callouts
    for (var i = S.ei; i < S.ev.length; i++) {
      var e = S.ev[i];
      if (e.t - S.T > LEAD * e.beat + 0.7) break;
      if (e.isNew && !e.called) { e.called = true; S.call = { e: e, kind: e.isNew, t: 0 }; g.sfx('select'); }
      if (e.t - S.T > LEAD * e.beat) continue;
      if (e.type === 'eddy') {
        if (!e.kept && !e.tapped && S.T > e.t + e.win) { e.kept = true; S.rests++; g.addScore(10); g.fx.text(e.x, e.y - 24, 'rest', PINK, 13); }
        continue;
      }
      if (!e.judged && S.T > e.t + e.win) {
        if (e.type === 'shore') { // the bank is wide: a late arrival still lands, just no points
          e.judged = true; e.res = 'hit'; if (S.cur) S.cur.leftT = S.T; S.cur = e;
          h.fx = h.x; h.fy = h.y; h.tx = e.opts[0].x; h.ty = e.opts[0].y; h.hopT = 0; h.hopDur = 0.5;
          arrive(g, e); if (S.phase !== 'play') break; continue;
        }
        missStone(g, e, 'MISS');
        S.lastMissT = e.t;
        if (S.phase !== 'play') break;
      }
    }
    while (S.ei < S.ev.length && S.ev[S.ei].judged && S.ev[S.ei].t < S.T - GOOD - 0.05 && S.ev[S.ei] !== S.cur && S.ei < S.ev.length - 1) S.ei++;
    if (S.ei > 60) { var cut = S.ei - 30; S.ev.splice(0, cut); S.ei -= cut; }
  }
  function stepLooks(dt) {
    var i;
    S.beatPulse = Math.max(0, S.beatPulse - dt * 4);
    S.flash = Math.max(0, S.flash - dt * 2);
    S.fishScare = Math.max(0, S.fishScare - dt * 0.8);
    for (i = S.rip.length - 1; i >= 0; i--) { S.rip[i].t += dt; if (S.rip[i].t > S.rip[i].max) S.rip.splice(i, 1); }
    if (S.call) { S.call.t += dt; var ce = S.call.e; if ((ce.judged || ce.kept || ce.tapped) && S.T > ce.t + 0.9 && S.call.t > 2.4) S.call = null; }
    if (S.card) { S.card.t += dt; if (S.card.t > (S.card.big ? 3.4 : 2.4)) S.card = null; }
    for (i = 0; i < S.ev.length; i++) { var e = S.ev[i]; for (var j = 0; j < e.opts.length; j++) if (e.opts[j].lit) e.opts[j].lit = Math.max(0, e.opts[j].lit - dt * 3); }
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

  function stonePath(ctx, o, R) {
    ctx.beginPath();
    for (var i = 0; i < 7; i++) {
      var a = i / 7 * TAU + 0.3, rr = R * o.shape[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function drawStone(ctx, o, e, oi, u, isCur) {
    var R = 23, x = o.x, y = o.y;
    var lead = e.t - S.T, vis = lead > 0 ? C(1 - lead / (LEAD * e.beat), 0, 1) : 0;
    var bodyA = Math.max(vis * 0.4, u);
    if (bodyA <= 0.02) return;
    var sinkV = isCur ? S.sinks / MAX_SINK : 0;
    var dip = isCur && S.dipT > 0 ? Math.sin(S.dipT / 0.45 * Math.PI) * 4 : 0;
    var s = 0.72 + 0.28 * u, yy = y + (1 - u) * 8 + dip + sinkV * 4;
    ctx.strokeStyle = 'rgba(160,230,255,' + (0.3 * u) + ')'; ctx.lineWidth = 1.5;
    var rp = (S.T * 1.3 + e.id * 0.37) % 1;
    ctx.beginPath(); ctx.ellipse(x, yy + 4, R * s * (1.15 + rp * 0.5), R * s * (0.75 + rp * 0.3), 0, 0, TAU);
    ctx.globalAlpha = u * (1 - rp); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.globalAlpha = bodyA * 0.5; ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.ellipse(x + 3, yy + 7, R * s, R * s * 0.6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, yy); ctx.scale(s, s * 0.82);
    ctx.globalAlpha = bodyA;
    stonePath(ctx, o, R);
    var gr = ctx.createLinearGradient(0, -R, 0, R);
    if (o.gold) { gr.addColorStop(0, '#7a6330'); gr.addColorStop(1, '#3a2c14'); }
    else { gr.addColorStop(0, '#4a5080'); gr.addColorStop(0.5, '#2c3060'); gr.addColorStop(1, '#171a34'); }
    ctx.fillStyle = gr; ctx.fill();
    var rim = e.res === 'miss' || o.slipped ? PINK : (e.res === 'hit' && e.pick === oi) ? CYAN : (o.gold ? GOLD : VIOLET);
    ctx.strokeStyle = rim; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = o.gold ? 'rgba(255,209,102,0.35)' : 'rgba(163,230,53,0.22)';
    ctx.beginPath(); ctx.ellipse(-6, -8, 7, 3.5, -0.3, 0, TAU); ctx.fill();
    if (u > 0.6) {
      ctx.strokeStyle = o.gold ? 'rgba(255,240,190,' + (0.4 + 0.4 * S.beatPulse) + ')' : 'rgba(190,220,255,' + (0.18 + 0.3 * S.beatPulse) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(0, -3); ctx.lineTo(5, 4); ctx.stroke();
    }
    if (u < 1) { stonePath(ctx, o, R); ctx.globalAlpha = bodyA * (1 - u) * 0.75; ctx.fillStyle = '#0c1a3c'; ctx.fill(); }
    if (sinkV > 0) {
      stonePath(ctx, o, R);
      ctx.save(); ctx.clip();
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(30,70,160,' + (0.35 + sinkV * 0.3) + ')';
      ctx.fillRect(-R * 1.3, R * (1 - sinkV * 1.5), R * 2.6, R * 2);
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (o.lit) TA.glow(ctx, x, yy, 50, o.gold ? GOLD : CYAN, 0.6 * o.lit);
    if (Math.abs(lead) < 0.12 && !e.judged) TA.glow(ctx, x, yy, 42, o.gold ? GOLD : CYAN, 0.45 * (1 - Math.abs(lead) / 0.12));
    if (o.coin && bodyA > 0.05 && (!e.judged || u > 0.05)) {
      if (!e.judged) u = Math.max(u, 0.35 + vis * 0.65);
      var cy = yy - 24 - Math.sin(S.T * 5 + e.id) * 3, cw = Math.abs(Math.cos(S.T * 3 + e.id)) * 7 + 2;
      TA.glow(ctx, x, cy, 20, GOLD, 0.5 * u);
      ctx.globalAlpha = u; ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.ellipse(x, cy, cw, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(x - cw * 0.25, cy - 2, cw * 0.3, 3, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawRing(ctx, x, y, e, col, dashed, tight) {
    var lead = e.t - S.T;
    if (lead < -0.02 || lead > LEAD * e.beat) return;
    var b = lead / e.beat, r = 25 + b * 26;
    ctx.globalAlpha = C(1 - b / LEAD, 0, 1) * 0.9;
    ctx.strokeStyle = col; ctx.lineWidth = b < 0.25 ? 3.5 : 2;
    if (dashed && ctx.setLineDash) ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    if (dashed && ctx.setLineDash) ctx.setLineDash([]);
    if (tight) { ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.stroke(); }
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
    TA.glow(ctx, 0, 0, 30, PINK, 0.25);
    ctx.strokeStyle = PINK; ctx.lineWidth = 2.2;
    for (var arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (var s = 0; s <= 16; s++) {
        var t = s / 16, ang = spin + arm * 2.094 + t * 3.2, rr = 3 + t * 18;
        var px = Math.cos(ang) * rr, py = Math.sin(ang) * rr * 0.6;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#2a0f26'; ctx.beginPath(); ctx.ellipse(0, 0, 4, 2.6, 0, 0, TAU); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
    if (!e.kept && !e.tapped) drawRing(ctx, e.x, e.y, e, PINK, true);
  }

  function drawHero(ctx, g) {
    var h = S.hero, t = g.t;
    var air = h.hopT < 1 ? Math.sin(h.hopT * Math.PI) : 0;
    var lift = air * (h.hopDur > 0.3 ? 40 : 24);
    var bob = air ? 0 : S.beatPulse * 0.14;   // waiting on a stone, it bobs to the beat
    var sq = h.squash * 0.25 + bob, sx = 1 + sq - air * 0.12, sy = 1 - sq + air * 0.18;
    var sinkY = S.phase === 'splash' ? S.splashT * 30 : 0;
    var x = h.x, y = h.y - 14 - lift + sinkY + (S.sinks / MAX_SINK) * 4;
    if (S.phase === 'splash' && S.splashT > 0.5) return;
    ctx.globalAlpha = 0.35 - air * 0.15; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(h.x, h.y + 2, 12 - air * 3, 4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    TA.glow(ctx, x, y, 34 + S.beatPulse * 8, CYAN, 0.45);
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
    ctx.fillStyle = '#5fd8ee';
    ctx.beginPath(); ctx.moveTo(-10, 6); ctx.quadraticCurveTo(-20, 8 + Math.sin(t * 6) * 3, -18, 0); ctx.quadraticCurveTo(-14, 4, -10, 2); ctx.fill();
    ctx.strokeStyle = '#bff6ff'; ctx.lineWidth = 1.6;
    var ax = 2 + Math.sin(t * 4) * 2 - air * 3;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(4, -20, ax, -24); ctx.stroke();
    ctx.fillStyle = PINK; ctx.beginPath(); ctx.arc(ax, -25, 3 + S.beatPulse, 0, TAU); ctx.fill();
    TA.glow(ctx, ax, -25, 9 + S.beatPulse * 4, PINK, 0.6);
    var gr = ctx.createRadialGradient(-3, -4, 1, 0, 0, 14);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#9ff3ff'); gr.addColorStop(1, CYAN);
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7fe9fa'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(-15, -6 * air); ctx.moveTo(11, 2); ctx.lineTo(15, -6 * air); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#7fe9fa';
    ctx.beginPath(); ctx.ellipse(-6, 11, 4, 2.4, 0, 0, TAU); ctx.ellipse(6, 11, 4, 2.4, 0, 0, TAU); ctx.fill();
    var nx = 0, nxt = nextStone();
    if (nxt) nx = C((nxt.x - h.x) / 60, -1, 1) * 2;
    var blink = (t % 3.3) < 0.1 ? 0.2 : 1;
    ctx.fillStyle = '#0b1030';
    ctx.beginPath(); ctx.ellipse(-4.5 + nx, -3, 2.2, 3 * blink, 0, 0, TAU); ctx.ellipse(4.5 + nx, -3, 2.2, 3 * blink, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-3.8 + nx, -4.2, 0.8, 0, TAU); ctx.arc(5.2 + nx, -4.2, 0.8, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(244,114,182,0.5)';
    ctx.beginPath(); ctx.arc(-8, 3, 2.2, 0, TAU); ctx.arc(8, 3, 2.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0b1030'; ctx.lineWidth = 1.3;
    var happy = S.lastJudge && S.lastJudge.col === GREEN && S.T - S.lastJudge.t < 0.5;
    ctx.beginPath(); ctx.arc(nx * 0.5, 2.5, happy ? 3.2 : 2.2, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.restore();
  }
  function nextStone() {
    for (var i = S.ei; i < S.ev.length; i++) { var e = S.ev[i]; if (!e.judged && e.type !== 'eddy') return e; }
    return null;
  }

  function edgeY(x, y, up, ph) { return y + Math.sin(x * 0.05 + (up ? 1.7 : 0) + ph) * 6 + Math.sin(x * 0.13 + ph) * 2; }
  /* land between a lower edge y0 and an upper edge y1 (y1 < y0); a null edge runs off screen */
  function landPath(ctx, y0, y1, ph) {
    var x;
    ctx.beginPath();
    if (y1 == null) { ctx.moveTo(0, y0 - 700); ctx.lineTo(W, y0 - 700); }
    else { ctx.moveTo(0, edgeY(0, y1, true, ph)); for (x = 10; x <= W; x += 10) ctx.lineTo(x, edgeY(x, y1, true, ph)); }
    if (y0 == null) { ctx.lineTo(W, y1 + 700); ctx.lineTo(0, y1 + 700); }
    else { for (x = W; x >= 0; x -= 10) ctx.lineTo(x, edgeY(x, y0, false, ph)); }
    ctx.closePath();
  }
  function drawLand(ctx, y0, y1, ph, label) {
    var top = y1 == null ? y0 - 220 : y1, bot = y0 == null ? y1 + 220 : y0;
    var gr = ctx.createLinearGradient(0, top, 0, bot);
    gr.addColorStop(0, '#2c2756'); gr.addColorStop(0.5, '#1d1a3c'); gr.addColorStop(1, '#2c2756');
    landPath(ctx, y0, y1, ph);
    ctx.fillStyle = gr; ctx.fill();
    var x, yy, i;
    [y0, y1].forEach(function (ey, side) {
      if (ey == null) return;
      var up = side === 1, dir = up ? 1 : -1;
      ctx.strokeStyle = 'rgba(163,230,53,0.22)'; ctx.lineWidth = 12;
      ctx.beginPath();
      for (x = 0; x <= W; x += 10) { yy = edgeY(x, ey, up, ph) + dir * 6; if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(163,230,53,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (x = 0; x <= W; x += 10) { yy = edgeY(x, ey, up, ph); if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      ctx.stroke();
      // foam on the water side, lifting on the beat
      ctx.strokeStyle = 'rgba(200,240,255,' + (0.25 + 0.25 * S.beatPulse) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (x = 0; x <= W; x += 10) { yy = edgeY(x, ey, up, ph) - dir * (4 + Math.sin(S.T * 2 + x * 0.1) * 1.5); if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(163,230,53,0.55)'; ctx.lineWidth = 1.6;
      for (x = 14; x < W; x += 29) {
        if (Math.abs(x - 200) < 40) continue;
        var by = edgeY(x, ey, up, ph) + dir * 4, sw = Math.sin(S.T * 1.5 + x) * 3 + S.beatPulse * 2;
        ctx.beginPath(); ctx.moveTo(x, by); ctx.quadraticCurveTo(x + sw, by + dir * 12, x + sw * 2, by + dir * 24); ctx.stroke();
      }
    });
    // glowing flowers and mushrooms, pulsing on the beat
    var mid = (top + bot) / 2, span = Math.min(110, (bot - top) / 2 - 18);
    for (i = 0; i < 16; i++) {
      var fx = (i * 83 + Math.round(ph * 40)) % 380 + 10;
      if (Math.abs(fx - 200) < 36) continue;
      var fy = mid + ((i * 47) % 100 - 50) / 50 * span;
      var col = i % 3 === 0 ? GOLD : i % 3 === 1 ? PINK : GREEN;
      ctx.globalAlpha = C(0.5 + 0.3 * Math.sin(S.T * 2 + i) + 0.2 * S.beatPulse, 0, 1);
      if (i % 4 === 0) {
        ctx.fillStyle = '#c9d6ff'; ctx.fillRect(fx - 1, fy, 2, 6);
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(fx, fy, 5, 3, 0, Math.PI, TAU); ctx.fill();
        TA.glow(ctx, fx, fy, 12, col, 0.3);
      } else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (label) {
      var lx = 262, ly = mid + 6;
      ctx.fillStyle = '#4a4380'; ctx.fillRect(lx - 1.5, ly - 30, 3, 32);
      TA.glow(ctx, lx, ly - 34, 22 + S.beatPulse * 6, GOLD, 0.5);
      ctx.fillStyle = GOLD; TA.rrect(ctx, lx - 6, ly - 42, 12, 14, 4); ctx.fill();
      ctx.fillStyle = 'rgba(8,10,18,0.75)'; TA.rrect(ctx, lx + 10, ly - 44, 74, 22, 8); ctx.fill();
      TA.text(ctx, label, lx + 47, ly - 33, 12, '#ffe9b0', 'center', '900');
    }
  }

  function drawWater(ctx, cam) {
    var deep = mixPal(S.pal, 0), midc = mixPal(S.pal, 1), streak = mixPal(S.pal, 2), glint = mixPal(S.pal, 3), acc = mixPal(S.pal, 4);
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, rgba(deep, 1)); bg.addColorStop(0.5, rgba(midc, 1)); bg.addColorStop(1, rgba(deep, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var ft = S.phase === 'play' ? S.T : S.T + (S.splashT || 0) + (S.endT || 0);
    var i;
    // riverbed pebbles far below (slower than the surface)
    var c0 = cam * 0.7;
    for (i = 0; i < DECO.bed.length; i++) {
      var pb = DECO.bed[i], py = ((pb.y - c0) % 1200 + 1200) % 1200 - 100;
      if (py > H + 20) continue;
      ctx.fillStyle = 'rgba(0,0,0,' + pb.a + ')';
      ctx.beginPath(); ctx.ellipse(pb.x, py, pb.rx, pb.ry, 0, 0, TAU); ctx.fill();
    }
    // the moon's reflection: a broken column of light
    for (i = 0; i < 16; i++) {
      var my = i * 42 + ((ft * 18 + i * 13) % 42) - 10, mw = 14 + Math.sin(ft * 1.3 + i) * 8 + (i % 3) * 4;
      ctx.fillStyle = rgba(glint, 0.08 + 0.04 * Math.sin(ft * 2 + i) + 0.06 * S.beatPulse + Math.max(0, S.pal - 4) * 0.05);
      ctx.fillRect(330 - mw / 2 + Math.sin(ft + i * 0.7) * 5, my, mw, 3);
    }
    // glowing fish below the surface
    for (i = 0; i < DECO.fish.length; i++) {
      var fi = DECO.fish[i], spd = fi.sp * (1 + S.fishScare * 3);
      var fxp = ((fi.x + ft * spd) % (W + 80) + W + 80) % (W + 80) - 40;
      var fyp = ((fi.y - cam * 0.85) % 900 + 900) % 900 - 130 + Math.sin(ft * 0.6 + fi.ph) * 14;
      if (fyp < -30 || fyp > H + 30) continue;
      var dir = spd > 0 ? 1 : -1, wig = Math.sin(ft * 8 + fi.ph) * 0.35;
      ctx.save(); ctx.translate(fxp, fyp); ctx.scale(dir * fi.sz, fi.sz);
      ctx.globalAlpha = 0.4;
      TA.glow(ctx, 0, 0, 22, fi.col, 0.35);
      ctx.fillStyle = fi.col;
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 4.5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-17, -5 + wig * 8); ctx.lineTo(-17, 5 + wig * 8); ctx.closePath(); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    // current streaks (flowing left to right)
    ctx.lineCap = 'round';
    for (i = 0; i < 22; i++) {
      var wy = Math.floor(cam / 46) * 46 + i * 46;
      var seed = ((wy / 46) * 73856093) & 1023;
      var sy = wy - cam + (seed % 20);
      var len = 26 + (seed % 50), sp = 22 + (seed % 30);
      var sx = ((seed * 7 + ft * sp) % (W + 140)) - 70;
      ctx.strokeStyle = rgba(streak, 0.1 + (seed % 7) * 0.014); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + len / 2, sy - 3, sx + len, sy + Math.sin(sx * 0.02) * 2); ctx.stroke();
      var sx2 = ((seed * 13 + ft * sp * 0.7 + 200) % (W + 140)) - 70;
      ctx.strokeStyle = rgba(acc, 0.07);
      ctx.beginPath(); ctx.moveTo(sx2, sy + 22); ctx.lineTo(sx2 + len * 0.7, sy + 22); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    // star glints on the water, flashing on the beat
    ctx.fillStyle = rgba(glint, 1);
    for (i = 0; i < 18; i++) {
      var gy = Math.floor(cam / 70) * 70 + i * 70, gs = ((gy / 70) * 2654435761) >>> 0;
      var gx = (gs % 380) + 10 + Math.sin(ft * 0.7 + i) * 6, gyy = gy - cam + (gs >> 10) % 50;
      ctx.globalAlpha = 0.14 + 0.5 * S.beatPulse * ((gs >> 4) % 3 === 0 ? 1 : 0.35);
      var gz = (gs >> 4) % 3 === 0 ? 3 : 2;
      ctx.fillRect(gx, gyy, gz, gz);
    }
    ctx.globalAlpha = 1;
    // drifting lily pads and paper lanterns, carried by the current
    for (i = 0; i < DECO.float.length; i++) {
      var fl = DECO.float[i];
      var lx = ((fl.x + ft * fl.sp) % (W + 60) + W + 60) % (W + 60) - 30;
      var ly = ((fl.y - cam) % 1000 + 1000) % 1000 - 180;
      if (ly < -30 || ly > H + 30) continue;
      if (fl.kind === 2) {
        TA.glow(ctx, lx, ly, 22 * (1 + S.beatPulse * 0.25), '#b9a3ff', 0.35);
        ctx.globalAlpha = 0.55; ctx.fillStyle = '#e2d8ff'; TA.rrect(ctx, lx - 4, ly - 6, 8, 10, 3); ctx.fill(); ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 0.3; ctx.fillStyle = fl.kind ? '#4f8a3a' : '#3d7a45';
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, fl.r, 0.4 + fl.ph, TAU - 0.2 + fl.ph); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function draw(g, ctx) {
    if (!S) { ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); return; }
    var cam = S.camY, i;
    drawWater(ctx, cam);
    ctx.save();
    ctx.translate(0, -cam);
    // ripples from hops and from every downbeat
    for (i = 0; i < S.rip.length; i++) {
      var rp = S.rip[i], u = rp.t / rp.max;
      ctx.strokeStyle = rp.col; ctx.globalAlpha = (1 - u) * 0.6; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y + 4, 20 + u * 60, 10 + u * 30, 0, 0, TAU); ctx.stroke();
      if (u > 0.25) { ctx.globalAlpha = (1 - u) * 0.35; ctx.beginPath(); ctx.ellipse(rp.x, rp.y + 4, 10 + u * 36, 5 + u * 18, 0, 0, TAU); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    // start bank, islands and (today) the far bank
    if (S.home.y + 30 - cam < H + 20) drawLand(ctx, null, S.home.y + 30, 0, null);
    var vis = [];
    for (i = Math.max(0, S.ei - 6); i < S.ev.length; i++) {
      var e = S.ev[i];
      if (e.type === 'shore') {
        if (e.y - cam > -300 && e.y - cam < H + 200) {
          if (e.final) drawLand(ctx, e.y + 40, null, 0.6, null);
          else drawLand(ctx, e.y + 46, e.y - 74, e.id * 0.37, 'SONG ' + (e.song + 1));
        }
        continue;
      }
      if (e.y - cam > H + 60) continue;
      if (e.y - cam < -60) break;
      vis.push(e);
    }
    vis.forEach(function (e) { if (e.type === 'eddy') drawEddy(ctx, e); });
    vis.forEach(function (e) {
      if (e.type === 'eddy') return;
      for (var oi = 0; oi < e.opts.length; oi++) drawStone(ctx, e.opts[oi], e, oi, stoneUp(e, oi), e === S.cur);
    });
    // the island's (or far bank's) landing spot
    for (i = Math.max(0, S.ei - 2); i < S.ev.length; i++) {
      var se = S.ev[i];
      if (se.type !== 'shore' || se.judged) continue;
      if (se.y - cam < -60 || se.y - cam > H + 60) continue;
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(S.T * 4);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(se.x, se.y + 4, 34, 14, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
      TA.glow(ctx, se.x, se.y, 50, GOLD, 0.35);
      drawRing(ctx, se.x, se.y, se, GOLD, false);
    }
    vis.forEach(function (e) {
      if (e.type === 'eddy' || e.judged) return;
      for (var oi = 0; oi < e.opts.length; oi++) drawRing(ctx, e.opts[oi].x, e.opts[oi].y, e, e.opts[oi].gold ? GOLD : CYAN, false, e.opts[oi].gold);
      if (e.opts.length > 1 && e.t - S.T < LEAD * e.beat) {
        var a = C(1 - (e.t - S.T) / (LEAD * e.beat), 0, 1);
        ctx.globalAlpha = a * 0.9;
        TA.text(ctx, 'L', e.opts[0].x - 38, e.opts[0].y, 15, '#dfe6ff', 'center', '900');
        TA.text(ctx, 'R', e.opts[1].x + 38, e.opts[1].y, 15, '#dfe6ff', 'center', '900');
        ctx.globalAlpha = 1;
      }
    });
    if (!S.cur || S.T < 1.5) {
      var hu = S.cur ? C(1 - (S.T - (S.cur.t)) / 0.5, 0, 1) : 1;
      if (hu > 0) {
        ctx.globalAlpha = hu; ctx.fillStyle = '#2a2f55'; ctx.strokeStyle = GREEN; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(S.home.x, S.home.y + 4, 30, 15, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    drawHero(ctx, g);
    ctx.restore();
    // fireflies above the water, brighter on the beat
    var ft = S.T + (S.splashT || 0) + (S.endT || 0);
    for (i = 0; i < DECO.fly.length; i++) {
      var fy = DECO.fly[i], px = ((fy.x + Math.sin(ft * 0.5 + fy.ph) * 30 + ft * fy.vx) % W + W) % W, py = ((fy.y + Math.cos(ft * 0.4 + fy.ph) * 24 + ft * fy.vy) % H + H) % H;
      var fa = C(0.25 + 0.3 * (0.5 + 0.5 * Math.sin(ft * 3 + fy.ph)) + 0.35 * S.beatPulse, 0, 1);
      TA.glow(ctx, px, py, 9, '#e6ff9e', fa * 0.6);
      ctx.globalAlpha = fa; ctx.fillStyle = '#f4ffcf'; ctx.fillRect(px - 1, py - 1, 2, 2); ctx.globalAlpha = 1;
    }
    if (S.flash > 0) { // a perfect: a soft glow at the screen's edges
      var vg = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 420);
      vg.addColorStop(0, 'rgba(163,230,53,0)'); vg.addColorStop(1, 'rgba(163,230,53,' + (0.22 * S.flash / 0.25).toFixed(3) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawRail(ctx) {
    var y = RAIL_Y, cur = barAt(S.T);
    ctx.fillStyle = 'rgba(8,10,18,0.82)';
    TA.rrect(ctx, 10, y - 17, W - 20, 34, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,' + (0.35 + 0.4 * S.beatPulse).toFixed(3) + ')'; ctx.lineWidth = 1 + S.beatPulse; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.rect(12, y - 16, W - 24, 32); ctx.clip();
    for (var bi = Math.max(0, S.bars.indexOf(cur) - 1); bi < S.bars.length; bi++) {
      var b = S.bars[bi];
      if (RAIL_X + (b.t0 - S.T) * RAIL_PX > W) break;
      for (var q = 0; q < 4; q++) {
        var x = RAIL_X + (b.t0 + q * b.beat - S.T) * RAIL_PX;
        if (x < 0 || x > W) continue;
        ctx.strokeStyle = q === 0 ? 'rgba(139,92,246,0.6)' : 'rgba(77,141,255,0.25)';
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
        ctx.fillStyle = e.opts[0].gold ? GOLD : CYAN; ctx.beginPath(); ctx.arc(ex, y - 6, 4.5, 0, TAU); ctx.fill();
        ctx.fillStyle = e.opts[1].gold ? GOLD : CYAN; ctx.beginPath(); ctx.arc(ex, y + 6, 4.5, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(ex, y, 6, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(RAIL_X, y, 9 + S.beatPulse * 2, 0, TAU); ctx.stroke();
    TA.glow(ctx, RAIL_X, y, 18 + S.beatPulse * 8, CYAN, 0.3 + S.beatPulse * 0.3);
  }

  function pill(ctx, x, y, w, h, stroke) {
    ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, x - w / 2, y - h / 2, w, h, Math.min(14, h / 2)); ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  function drawCall(ctx) {
    var c = S.call; if (!c) return;
    var info = CALL[c.kind], e = c.e;
    var a = C(c.t / 0.25, 0, 1);
    if ((e.judged && e.type !== 'eddy') || e.kept || e.tapped) a = Math.min(a, C(1 - (S.T - e.t - 0.4) / 0.5, 0, 1));
    if (a <= 0) return;
    var bx = W / 2, by = 532, bw = 316, bh = 66;   // below the creature, so it never covers what is coming
    ctx.globalAlpha = a;
    var tx = e.x, ty = e.y - S.camY;
    if (ty > 70 && ty < by - bh / 2 - 50) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; if (ctx.setLineDash) ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(bx + (tx - bx) * 0.3, by - bh / 2); ctx.lineTo(tx, ty + (e.opts.length > 1 ? 10 : 42)); ctx.stroke();
      if (ctx.setLineDash) ctx.setLineDash([]);
      var rr = e.opts.length > 1 ? 104 : 40;
      ctx.beginPath(); ctx.ellipse(tx, ty, rr + Math.sin(S.T * 8) * 3, 40 + Math.sin(S.T * 8) * 3, 0, 0, TAU); ctx.stroke();
    }
    pill(ctx, bx, by, bw, bh, GOLD);
    ctx.fillStyle = GOLD; TA.rrect(ctx, bx - bw / 2 + 10, by - 11, 40, 18, 6); ctx.fill();
    TA.text(ctx, 'NEW', bx - bw / 2 + 30, by - 1.5, 11, '#1a1206', 'center', '900');
    TA.text(ctx, info[0], bx - bw / 2 + 60, by - 16, 15, GOLD, 'left', '900');
    TA.text(ctx, info[1], bx - bw / 2 + 60, by + 3, 13, '#ffffff', 'left', '800');
    TA.text(ctx, info[2], bx - bw / 2 + 60, by + 20, 12, '#c9d6ff', 'left', '700');
    ctx.globalAlpha = 1;
  }

  function drawTop(g, ctx) {
    if (!S) return;
    TA.text(ctx, 'FOOTING', 14, 16, 12, '#b5bde0', 'left', '800');
    for (var i = 0; i < MAX_SINK; i++) {
      var on = i < MAX_SINK - S.sinks, x = 22 + i * 26, y = 37;
      ctx.fillStyle = on ? '#2e3360' : 'rgba(255,255,255,0.06)';
      ctx.strokeStyle = on ? (S.sinks === MAX_SINK - 1 ? PINK : CYAN) : 'rgba(255,255,255,0.18)';
      if (on && S.sinks === MAX_SINK - 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(g.t * 5));
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y, 10, 7, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    var bar = barAt(S.T);
    if (S.T < S.warmEnd && S.T >= S.bars[0].dur && S.phase === 'play') {
      TA.text(ctx, 'WARM-UP ' + Math.ceil(S.warmEnd - S.T) + 's', 14, 61, 12, GREEN, 'left', '900');
    } else if (S.sinks > 0 && S.phase === 'play' && !bar.encore) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(12, 50, 70, 3);
      ctx.fillStyle = GREEN; ctx.fillRect(12, 50, 70 * C(S.clean / S.steady, 0, 1), 3);
    }
    if (S.combo > 1) {
      var m = mult();
      TA.text(ctx, S.combo + ' combo' + (m > 1 ? '  x' + m : ''), W - 14, 18, 15, m > 1 ? GOLD : '#dfe6ff', 'right', '900');
    }
    TA.text(ctx, bar.bpm + ' BPM', W - 14, 39, 13, '#9aa3c7', 'right', '800');
    if (S.mode === 'daily') {
      var fr = C(S.T / (S.songLen + 2), 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; TA.rrect(ctx, 125, 31, 150, 6, 3); ctx.fill();
      ctx.fillStyle = GOLD; TA.rrect(ctx, 125, 31, Math.max(6, 150 * fr), 6, 3); ctx.fill();
      TA.text(ctx, 'TO THE FAR BANK', 200, 18, 13, '#ffffff', 'center', '900');
    } else {
      var si = curSong(), sp = songSpec(si);
      var title = si < SONGS.length ? (si + 1) + '/' + SONGS.length + '  ' + sp.name : sp.name;
      TA.text(ctx, title, 200, 18, 13, sp.finale || sp.encore ? GOLD : '#ffffff', 'center', '900');
      var done = bar.shore ? (bar.song === si ? 1 : 0) : bar.song === si ? (bar.sbar || 0) / sp.bars : 0;
      if (bar.countIn) done = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; TA.rrect(ctx, 130, 30, 140, 6, 3); ctx.fill();
      ctx.fillStyle = sp.finale || sp.encore ? GOLD : CYAN; TA.rrect(ctx, 130, 30, Math.max(6, 140 * C(done, 0, 1)), 6, 3); ctx.fill();
      for (var d = 0; d < SONGS.length; d++) {
        ctx.fillStyle = d < S.songsDone ? GOLD : d === si ? '#ffffff' : 'rgba(255,255,255,0.2)';
        ctx.beginPath(); ctx.arc(200 - (SONGS.length - 1) * 8 + d * 16, 47, 3.2, 0, TAU); ctx.fill();
      }
    }
    if (g.begun === false && g.state() === 'play') {
      TA.text(ctx, 'Hop on the beat', W / 2, 250, 30, '#ffffff');
      TA.text(ctx, 'Tap when the ring closes on a stone', W / 2, 286, 15, '#dfe6ff', 'center', '800');
    } else if (S.bars.length && S.T < S.bars[0].dur && S.phase === 'play' && g.state() !== 'ready') {
      var b0 = S.bars[0], n = Math.floor(S.T / b0.beat), ph = (S.T % b0.beat) / b0.beat;
      ctx.globalAlpha = 1 - ph * 0.7;
      TA.text(ctx, n < 3 ? String(3 - n) : 'HOP!', W / 2, 250, Math.round(54 * (1.15 - ph * 0.2)), n < 3 ? '#ffffff' : GREEN);
      ctx.globalAlpha = 1;
      TA.text(ctx, 'Tap when the ring closes on a stone', W / 2, 300, 15, '#dfe6ff', 'center', '800');
    }
    if (S.hold > 0) {
      ctx.fillStyle = 'rgba(8,10,18,0.5)'; ctx.fillRect(0, 0, W, H);
      TA.text(ctx, String(Math.ceil(S.hold / S.holdBeat)), W / 2, 260, 56, '#ffffff');
      TA.text(ctx, 'Get ready', W / 2, 306, 16, '#dfe6ff', 'center', '800');
    }
    // song card, shown on an island
    if (S.card && S.phase === 'play' && !S.call) {   // a callout for a new stone comes first
      var cd = S.card, dur = cd.big ? 3.4 : 2.4, ca = cd.t < 0.25 ? cd.t / 0.25 : cd.t > dur - 0.4 ? Math.max(0, (dur - cd.t) / 0.4) : 1;
      var cy = cd.big ? 536 : 546, ch = cd.big ? 100 : 88;   // low on the screen, clear of the next stones
      ctx.globalAlpha = ca;
      ctx.fillStyle = 'rgba(8,10,18,0.74)'; ctx.fillRect(0, cy - ch / 2, W, ch);
      ctx.fillStyle = cd.big ? GOLD : VIOLET; ctx.fillRect(0, cy - ch / 2, W, 2); ctx.fillRect(0, cy + ch / 2 - 2, W, 2);
      TA.text(ctx, cd.top, W / 2, cy - ch / 2 + 15, 12, '#c9d6ff', 'center', '800');
      if (!cd.big) TA.text(ctx, cd.next < SONGS.length ? 'NEXT: SONG ' + (cd.next + 1) + ' OF ' + SONGS.length : 'ENCORE', W / 2, cy - 14, 12, '#9aa3c7', 'center', '800');
      TA.text(ctx, cd.a, W / 2, cy + (cd.big ? 2 : 8), cd.big ? 32 : 26, GOLD, 'center', '900');
      TA.text(ctx, cd.b, W / 2, cy + ch / 2 - 15, 13, '#ffffff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'play') drawCall(ctx);
    if (S.lastJudge && S.T - S.lastJudge.t < 0.8 && S.phase === 'play') {
      var j = S.lastJudge, al = C(1 - (S.T - j.t) / 0.8, 0, 1);
      ctx.globalAlpha = al * 0.85;
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(W / 2 - 60, RAIL_Y - 30, 120, 3);
      ctx.fillStyle = GREEN; ctx.fillRect(W / 2 - 60 * PERFECT / GOOD, RAIL_Y - 30, 120 * PERFECT / GOOD, 3);
      if (j.col !== PINK) { ctx.fillStyle = '#fff'; ctx.fillRect(W / 2 + C(j.d / GOOD, -1, 1) * 60 - 1.5, RAIL_Y - 34, 3, 11); }
      ctx.globalAlpha = 1;
    }
    drawRail(ctx);
  }

  /* ---------- input ---------- */
  if (debug) window.__beatStones = { S: function () { return S; }, validate: function () { return validate(S.ev); }, GOOD: GOOD, PERFECT: PERFECT, MISSW: MISSW, GOLD_WIN: GOLD_WIN, SONGS: SONGS, songSpec: songSpec };

  function idleLooks(g, dt) {
    if (!S) return;
    stepLooks(dt);
    if (S.phase === 'splash') S.splashT += dt;
    if (S.phase === 'shore') S.endT += dt;
    if (S.hero.hopT < 1) { S.hero.hopT = Math.min(1, S.hero.hopT + dt / S.hero.hopDur); var p = TA.ease(S.hero.hopT); S.hero.x = TA.lerp(S.hero.fx, S.hero.tx, p); S.hero.y = TA.lerp(S.hero.fy, S.hero.ty, p); }
    S.camY += (S.hero.y - HERO_SY - S.camY) * (1 - Math.exp(-6 * dt));
  }

  TA.run({
    slug: 'beat-stones', width: W, height: H, maxScale: 1.25,
    coachAt: 0.2,
    modes: [
      { id: 'endless', label: 'Endless river', hint: 'A set of six songs, island to island, each with a new kind of stone. Clear the Moonfall finale, then play the encore.' },
      { id: 'daily', label: "Today's run", hint: 'A fixed 90-second song, the same for everyone today. Reach the far bank. Your best for today is kept.' }
    ],
    seedSalt: 61,
    waitForInput: true, waitText: 'Tap to start the music',
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idleLooks,
    onResume: function (g) { if (S && S.phase === 'play') { S.holdBeat = Math.max(0.4, barAt(S.T).beat); S.hold = S.holdBeat * 3 - 1e-6; } },
    down: function (g, p) { tap(g, p.x < W / 2 ? 'L' : 'R'); },
    key: function (g, k) {
      if (k === 'ArrowLeft' || k === 'KeyA' || k === 'KeyF') tap(g, 'L');
      else if (k === 'ArrowRight' || k === 'KeyD' || k === 'KeyJ') tap(g, 'R');
      else if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'Enter' || k === 'KeyK') tap(g, null);
    }
  });
})();
