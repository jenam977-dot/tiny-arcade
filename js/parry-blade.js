/* Parry Blade — a one-on-one sword duel up a ladder of five opponents.
   The opponent winds up toward one of four sides; a ring closes on that side.
   Swipe (or tap, or press the arrow) toward the ring as it closes to parry.
   A perfect parry staggers them and opens a gold gap: swipe at it to strike
   back. Strike early for one hit, or wait for the gap's ring to close for a
   double-damage crit, but wait too long (or swing at a guarded foe) and they
   strike back fast. Each opponent brings one new thing: up and down strikes
   and doubles, feints with a dashed ring that jumps, heavy two-hit blows,
   then the champion's flurries. Beat the champion to take the crown; Endless
   goes on with challengers. No blood: hits are sparks and light.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 720, TAU = Math.PI * 2;
  var CX = 240, FEET = 474;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F7FF', red: '#FF5C7A' };
  var DIRS = ['L', 'R', 'U', 'D'];
  var POS = { L: { x: 78, y: 352 }, R: { x: 402, y: 352 }, U: { x: 240, y: 186 }, D: { x: 240, y: 528 } };
  var VEC = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };
  var ARROW = { L: '←', R: '→', U: '↑', D: '↓' };
  var RING0 = 30, RINGMAX = 92;

  /* ---------- the ladder ---------- */
  var STAGES = [
    { name: 'Tin Sparrer', sub: 'A training automaton', look: 'bot', col: COL.cyan, col2: COL.blue, bg: '#071320',
      hp: 3, tel: 1.3, rest: [1.0, 1.35], perf: 0.12, ge: 0.32, gl: 0.16, cw: 1.45, crit: 0.4, dirs: 'LR',
      moves: { single: 1 }, riposte: false, warm: 2,
      news: ['Swipe toward the closing ring to parry', 'A PERFECT parry opens a gap to strike back'] },
    { name: 'Vesk the Quick', sub: 'A fast fencer', look: 'fencer', col: COL.pink, col2: COL.gold, bg: '#140716',
      hp: 4, tel: 0.95, rest: [0.75, 1.05], perf: 0.095, ge: 0.27, gl: 0.13, cw: 1.2, crit: 0.34, dirs: 'LRUD',
      moves: { single: 3, double: 2 }, gap: 0.62, riposte: true, first: 'double',
      news: ['NEW: strikes from above and below', 'NEW: double strikes. Numbers show the order'] },
    { name: 'Mirra the Veil', sub: 'The feint master', look: 'veil', col: COL.violet, col2: COL.cyan, bg: '#0c0819',
      hp: 6, tel: 1.05, rest: [0.75, 1.05], perf: 0.09, ge: 0.26, gl: 0.125, cw: 1.1, crit: 0.32, dirs: 'LRUD',
      moves: { single: 2, feint: 3, double: 1 }, gap: 0.6, feintLeft: 0.6, riposte: true, first: 'feint',
      news: ['NEW: feints. A dashed ring is a fake', 'Wait: it jumps to the real side'] },
    { name: 'Gorrum the Anvil', sub: 'A heavy two-hit striker', look: 'heavy', col: COL.green, col2: COL.gold, bg: '#08120a',
      hp: 7, tel: 1.15, rest: [0.8, 1.1], perf: 0.09, ge: 0.26, gl: 0.125, cw: 1.05, crit: 0.32, dirs: 'LRUD',
      moves: { single: 2, heavy: 4, feint: 1 }, gap2: 0.48, feintLeft: 0.6, riposte: true, first: 'heavy',
      news: ['NEW: heavy blows hit twice', 'Parry both. The second side is shown from the start'] },
    { name: 'The Crowned Blade', sub: 'Champion of the ring', look: 'champ', col: COL.gold, col2: COL.pink, bg: '#140d06',
      hp: 9, tel: 0.88, rest: [0.6, 0.9], perf: 0.085, ge: 0.25, gl: 0.12, cw: 1.0, crit: 0.3, dirs: 'LRUD',
      moves: { single: 2, double: 2, feint: 2, heavy: 2, flurry: 2 }, gap: 0.56, gap2: 0.48, flurryGap: 0.52, feintLeft: 0.55, riposte: true, first: 'flurry', champ: true,
      news: ['The final duel: every trick so far', 'NEW: flurries of three. Read the numbers'] }
  ];
  var RIVAL_LOOKS = ['fencer', 'veil', 'heavy', 'bot', 'champ'];
  var RIVAL_COLS = [[COL.cyan, COL.pink], [COL.pink, COL.cyan], [COL.green, COL.violet], [COL.blue, COL.gold], [COL.violet, COL.green], [COL.gold, COL.cyan]];
  var EPITHETS = ['the Restless', 'the Bright', 'of the North Gate', 'the Patient', 'the Storm', 'the Thorn', 'the Lantern', 'the Echo', 'the Ember', 'the Tide'];
  var NAMES = ['Ilsa', 'Corvan', 'Teo', 'Wren', 'Sable', 'Juno', 'Marek', 'Lio', 'Pell', 'Ondra', 'Kasi', 'Rhun'];
  var CALL = {
    counter: ['STRIKE BACK!', 'Swipe at the gold gap before it closes'],
    crit: ['WAIT FOR THE CRIT', 'Hit as the gap\'s ring closes for double damage. Too late and they strike first'],
    double: ['DOUBLE STRIKE', 'Two strikes, one after the other. Follow the numbers'],
    feint: ['FEINT!', 'The dashed ring is a fake. Wait for the jump'],
    heavy: ['HEAVY BLOW', 'It lands twice. Parry both hits'],
    flurry: ['FLURRY', 'Three fast strikes. Read 1, 2, 3 and go'],
    riposte: ['FAST STRIKE', 'Swinging at a guarded foe, or waiting too long, invites a quick strike'],
    brk: ['GUARD BREAK', 'Four blocks without a hit opened a gap too'],
    phase2: ['THE CHAMPION SPEEDS UP', 'Half way there. Stay calm'],
    rival: ['ENDLESS LADDER', 'Challengers keep coming, each a little faster']
  };

  var S = null, clock = 0;
  var embers = [];
  for (var ei = 0; ei < 34; ei++) embers.push({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.4, v: 8 + Math.random() * 22, ph: Math.random() * TAU });

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function plays() { return TA.store.get('tinyarcade_plays_parry-blade', 0) || 0; }
  function ease(t) { return TA.ease(t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function angLerp(a, b, t) { var d = ((b - a + Math.PI * 3) % TAU) - Math.PI; return a + d * t; }
  function font(size, w) { return (w || '800') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; }
  function pickW(r, moves) {
    var tot = 0, k;
    for (k in moves) tot += moves[k];
    var x = r() * tot;
    for (k in moves) { x -= moves[k]; if (x < 0) return k; }
    return 'single';
  }
  function otherDir(r, d, dirs) {
    var list = dirs.split('').filter(function (x) { return x !== d; });
    return list[Math.floor(r() * list.length)];
  }

  /* own sounds */
  var snd = {
    clang: function (p) { TA.tone({ f: 1400 + (p || 0) * 120, f2: 900, d: 0.16, type: 'square', v: 0.09 }); TA.tone({ noise: true, f: 5200, f2: 2200, d: 0.12, v: 0.16, hp: true }); TA.tone({ f: 2900, d: 0.22, type: 'sine', v: 0.05, at: 0.01 }); },
    perfect: function (n) { var f = TA.note(Math.min(9, n || 0), 660); TA.tone({ f: f, d: 0.3, type: 'sine', v: 0.16 }); TA.tone({ f: f * 2, d: 0.35, type: 'triangle', v: 0.07, at: 0.02 }); TA.tone({ noise: true, f: 7000, d: 0.08, v: 0.14, hp: true }); },
    windup: function (d) { TA.tone({ f: d === 'U' ? 520 : d === 'D' ? 300 : 400, f2: d === 'U' ? 700 : 420, d: 0.12, type: 'triangle', v: 0.06 }); TA.tone({ noise: true, f: 500, f2: 1600, d: 0.18, v: 0.05 }); },
    swing: function () { TA.tone({ noise: true, f: 900, f2: 3800, d: 0.11, v: 0.09, hp: true }); },
    whiff: function () { TA.tone({ noise: true, f: 1500, f2: 400, d: 0.14, v: 0.08 }); TA.tone({ f: 200, f2: 150, d: 0.08, type: 'square', v: 0.05 }); },
    jump: function () { TA.tone({ f: 880, f2: 330, d: 0.12, type: 'sawtooth', v: 0.07 }); TA.tone({ f: 1320, d: 0.05, type: 'square', v: 0.05, at: 0.04 }); },
    open: function () { TA.tone({ f: 523, f2: 784, d: 0.18, type: 'triangle', v: 0.13 }); },
    strike: function (crit) {
      TA.tone({ f: crit ? 140 : 180, f2: 50, d: 0.25, type: 'sine', v: 0.3 });
      TA.tone({ noise: true, f: 2600, f2: 300, d: 0.18, v: 0.18 });
      if (crit) [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s + 5, 523), d: 0.16, type: 'square', v: 0.08, at: 0.05 + i * 0.05 }); });
    },
    blocked: function () { TA.tone({ f: 330, f2: 220, d: 0.14, type: 'square', v: 0.1 }); TA.tone({ noise: true, f: 3000, d: 0.08, v: 0.1, hp: true }); },
    stage: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 294), d: 0.34, type: 'triangle', v: 0.13, at: i * 0.12 }); TA.tone({ f: TA.note(s, 147), d: 0.34, type: 'sine', v: 0.1, at: i * 0.12 }); }); },
    ko: function () { TA.tone({ f: 260, f2: 70, d: 0.6, type: 'triangle', v: 0.2 }); [0, 2, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.22, type: 'square', v: 0.08, at: 0.2 + i * 0.08 }); }); },
    crown: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.36, type: 'square', v: 0.09, at: i * 0.11 }); TA.tone({ f: TA.note(s, 196), d: 0.36, type: 'triangle', v: 0.09, at: i * 0.11 }); }); },
    guard: function () { TA.tone({ f: 240, f2: 200, d: 0.1, type: 'square', v: 0.08 }); },
    heart: function () { TA.tone({ f: 523, f2: 1046, d: 0.2, type: 'triangle', v: 0.14 }); }
  };

  /* ---------- run ---------- */
  function newRun(g) {
    S = {
      T: 0, stage: 0, P: null, hp: 3, maxHp: 3, hearts: 3, maxHearts: 3,
      phase: 'intro', phaseT: 0, cardDur: 2.2, seq: null, restUntil: 0, open: null, lock: 0,
      chain: 0, bestChain: 0, perfects: 0, goods: 0, counters: 0, crits: 0, taken: 0, brk: 0,
      seen: {}, callout: null, slowUntil: 0, seqCount: 0, hitThisBout: 0, warmLeft: 0,
      pose: { hx: 285, hy: 345, a: -1.9, len: 110 }, guard: null, recoil: 0, stagger: 0, flashO: 0, ko: 0,
      cause: '', won: false, champBeaten: false, rival: 0, phase2: false, nextRiposte: false, deadT: 0,
      newbie: g.mode !== 'daily' && plays() <= 2, seed: g.mode === 'daily' ? TA.todaySeed() * 31 + 7 : Math.floor(g.rng() * 1e9), input: S ? S.input : null, sparks: [], later: []
    };
    setStage(g, 1);
  }

  function rivalParams(g, k) {
    /* challengers after the champion: every trick, a step faster each time,
       with floors that keep every strike readable and every combo passable */
    var r = S.sr, f = Math.pow(0.94, k), q = Math.pow(0.97, k), c = RIVAL_COLS[Math.floor(r() * RIVAL_COLS.length)];
    return {
      name: NAMES[Math.floor(r() * NAMES.length)] + ' ' + EPITHETS[Math.floor(r() * EPITHETS.length)], sub: 'Challenger ' + k,
      look: RIVAL_LOOKS[(k - 1) % RIVAL_LOOKS.length], col: c[0], col2: c[1], bg: '#0b0a16',
      hp: Math.min(10, 6 + Math.floor(k / 2)), tel: Math.max(0.5, 0.85 * f), rest: [Math.max(0.35, 0.6 * f), Math.max(0.5, 0.9 * f)],
      perf: Math.max(0.06, 0.085 * q), ge: Math.max(0.2, 0.25 * Math.pow(0.98, k)), gl: 0.11,
      cw: Math.max(0.75, Math.pow(0.98, k)), crit: Math.max(0.22, 0.3 * Math.pow(0.98, k)), dirs: 'LRUD',
      moves: { single: 1, double: 2, feint: 2, heavy: 2, flurry: 2 + Math.floor(k / 3) },
      gap: Math.max(0.42, 0.56 * q), gap2: Math.max(0.42, 0.48 * Math.pow(0.98, k)), flurryGap: Math.max(0.42, 0.52 * q),
      feintLeft: Math.max(0.42, 0.55 * q), riposte: true, rival: k,
      news: ['Challenger ' + k + ': every trick, a bit faster', k % 2 ? 'No heart back for this win. Every second win gives one' : 'Win this one for a heart back']
    };
  }

  function setStage(g, n) {
    S.stage = n;
    /* one pattern stream per duel: in Today's run the k-th attack of each duel
       is the same for everyone, whatever happened before it */
    S.sr = TA.rng(S.seed + n * 1009);
    var P;
    if (n <= 5) { P = {}; var src = STAGES[n - 1]; for (var k in src) P[k] = src[k]; }
    else { S.rival = n - 5; P = rivalParams(g, S.rival); }
    P.ripTel = n === 1 ? 0.8 : n <= 5 ? Math.max(0.6, Math.min(0.66, P.tel * 0.72)) : Math.max(0.5, Math.min(0.62, P.tel * 0.8));
    S.P = P;
    S.hp = S.maxHp = P.hp;
    S.phase = 'intro'; S.phaseT = 0; S.cardDur = n === 1 ? 2.0 : 2.6;
    S.seq = null; S.open = null; S.seqCount = 0; S.hitThisBout = 0; S.brk = 0; S.phase2 = false;
    S.warmLeft = P.warm || 0; S.ko = 0; S.stagger = 0; S.nextRiposte = false;
    g.stat('lvl', n <= 5 ? n + ' / 5' : 'C' + S.rival);
  }

  /* ---------- attack sequences ---------- */
  function addImp(list, t, dir, ring, extra) {
    var o = { t: t, dir: dir, ring: ring, res: null, at: 0 };
    if (extra) for (var k in extra) o[k] = extra[k];
    list.push(o);
    return o;
  }
  function buildSeq(g, kind) {
    var r = kind === 'riposte' ? g.rng : S.sr, P = S.P, t0 = S.T, imps = [], d, d2, d3, tel = P.tel;
    var dirs = P.dirs;
    if (S.stage === 2 && S.seqCount < 1) dirs = 'UD';      // show the new sides first
    d = dirs[Math.floor(r() * dirs.length)];
    if (kind === 'riposte') {
      addImp(imps, t0 + P.ripTel, d, P.ripTel);
    } else if (kind === 'double') {
      d2 = otherDir(r, d, P.dirs);
      addImp(imps, t0 + tel, d, tel);
      addImp(imps, t0 + tel + P.gap, d2, P.gap, { n: 2 });
      imps[0].n = 1;
    } else if (kind === 'feint') {
      var real = otherDir(r, d, P.dirs);
      addImp(imps, t0 + tel, real, P.feintLeft, { from: d, jumpT: t0 + tel - P.feintLeft, jumped: false, fullRing: tel });
    } else if (kind === 'heavy') {
      d2 = r() < 0.5 ? d : otherDir(r, d, P.dirs);
      addImp(imps, t0 + tel, d, tel, { heavy: true, n: 1 });
      addImp(imps, t0 + tel + P.gap2, d2, P.gap2, { heavy: true, n: 2 });
    } else if (kind === 'flurry') {
      d2 = otherDir(r, d, P.dirs); d3 = otherDir(r, d2, P.dirs);
      addImp(imps, t0 + tel, d, tel, { n: 1 });
      addImp(imps, t0 + tel + P.flurryGap, d2, P.flurryGap, { n: 2 });
      addImp(imps, t0 + tel + P.flurryGap * 2, d3, P.flurryGap, { n: 3 });
    } else {
      addImp(imps, t0 + tel, d, tel);
    }
    return { kind: kind, t0: t0, imps: imps, hits: 0, practice: S.warmLeft > 0 && kind !== 'riposte' };
  }
  function nextSeq(g) {
    var P = S.P, kind;
    if (S.nextRiposte) { kind = 'riposte'; S.nextRiposte = false; }
    else if (P.first && !S.seen[P.first] && S.seqCount >= (P.first === 'double' || P.first === 'flurry' ? 1 : 0)) kind = P.first;
    else kind = pickW(S.sr, P.moves);
    S.seq = buildSeq(g, kind);
    if (kind !== 'riposte') S.seqCount++;
    if (S.seq.practice) S.warmLeft--;
    var teach = { double: 1, feint: 1, heavy: 1, flurry: 1, riposte: 1 };
    if (teach[kind] && !S.seen[kind]) {
      S.seen[kind] = true;
      callout(kind);
      var last = S.seq.imps[S.seq.imps.length - 1];
      S.slowUntil = last.t + 0.25;
    }
    var f = S.seq.imps[0];
    snd.windup(f.from || f.dir);
  }
  function callout(id) {
    var c = CALL[id];
    if (!c) return;
    S.callout = { title: c[0], body: c[1], t: 0, dur: 3.4, id: id };
    TA.tone({ f: 660, d: 0.08, type: 'triangle', v: 0.12 }); TA.tone({ f: 990, d: 0.12, type: 'triangle', v: 0.1, at: 0.08 });
  }
  function shownDir(imp) { return imp.from && !imp.jumped ? imp.from : imp.dir; }

  /* ---------- scoring ---------- */
  function mult() { return Math.min(5, 1 + Math.floor(S.chain / 4)); }
  function award(g, pts, x, y, color, label) {
    var p = Math.round(pts);
    g.addScore(p);
    g.fx.text(x, y, (label ? label + ' ' : '') + '+' + p, color || COL.white, label ? 20 : 16);
    return p;
  }

  /* ---------- input ---------- */
  function act(g, dir) {
    if (!S || g.state() !== 'play') return;
    if (S.phase === 'intro') { if (S.phaseT > 0.7) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25); return; }
    if (S.phase !== 'fight') return;
    if (S.T < S.lock) return;
    S.guard = { dir: dir, t: 0 };
    var P = S.P, pos = POS[dir];
    if (S.seq) {
      var imp = null, i, q;
      for (i = 0; i < S.seq.imps.length; i++) {
        q = S.seq.imps[i];
        if (q.res) continue;
        var dt = S.T - q.t;
        if (dt >= -P.ge && dt <= P.gl) { imp = q; break; }
        break; /* the earliest unresolved strike is the only one that counts */
      }
      if (!imp) {
        /* swung before the window: the guard drops for a moment */
        S.lock = S.T + 0.22; S.guard.miss = true;
        g.fx.text(pos.x, pos.y - 46, 'TOO EARLY', '#9aa3c7', 15);
        snd.whiff();
        return;
      }
      if (dir !== imp.dir) { hitPlayer(g, imp, 'wrong'); return; }
      parry(g, imp, Math.abs(S.T - imp.t) <= P.perf);
      return;
    }
    if (S.open) {
      var o = S.open;
      if (dir === o.dir) { counterHit(g, S.T > o.t0 + o.len - o.crit); return; }
      S.open = null; S.lock = S.T + 0.12;
      g.fx.text(pos.x, pos.y - 46, 'BLOCKED', '#9aa3c7', 16);
      snd.blocked(); g.fx.shake(3, 0.12);
      afterOpen(g, true);
      return;
    }
    /* swinging at a guarded opponent */
    S.lock = S.T + 0.2;
    snd.guard();
    g.fx.text(CX, 260, 'GUARDED', '#9aa3c7', 16);
    S.guard.miss = true;
    if (P.riposte && S.restUntil - S.T > 0.05) { S.nextRiposte = true; S.restUntil = Math.min(S.restUntil, S.T + 0.25); }
  }

  function parry(g, imp, perfect) {
    var P = S.P, pos = POS[imp.dir];
    imp.res = perfect ? 'perfect' : 'good'; imp.at = S.T;
    S.lock = S.T + 0.08; S.recoil = 1;
    var m;
    if (perfect) {
      S.perfects++; S.chain++; S.bestChain = Math.max(S.bestChain, S.chain); m = mult();
      award(g, 30 * m, pos.x, pos.y - 50, COL.gold, 'PERFECT');
      snd.perfect(S.chain);
      g.fx.burst(pos.x, pos.y, COL.gold, 22, 300, 3.2, 0.55);
      g.fx.burst(pos.x, pos.y, COL.white, 10, 200, 2.2, 0.35);
      g.fx.ring(pos.x, pos.y, COL.gold, 70, 0.35);
      g.fx.hitstop(0.05); g.fx.shake(4, 0.12); g.fx.flash('#fff6d8', 0.12);
      g.buzz(12);
    } else {
      S.goods++; m = mult();
      award(g, 10 * m, pos.x, pos.y - 50, COL.cyan, 'BLOCK');
      snd.clang(S.brk);
      g.fx.burst(pos.x, pos.y, COL.cyan, 12, 220, 2.6, 0.4);
      g.fx.ring(pos.x, pos.y, COL.cyan, 48, 0.25);
      g.fx.shake(2.5, 0.1);
      g.buzz(6);
      S.brk = Math.min(4, S.brk + 1);
    }
    sparks(pos, perfect ? COL.gold : COL.cyan);
    var seq = S.seq, last = seq.imps[seq.imps.length - 1] === imp;
    if (last) {
      var opened = false;
      if (seq.hits === 0 && !seq.practice) {
        if (perfect) opened = true;
        else if (S.brk >= 4) { opened = true; S.brk = 0; if (!S.seen.brk) { S.seen.brk = true; callout('brk'); } g.fx.text(CX, 230, 'GUARD BREAK', COL.cyan, 22); }
      } else if (seq.practice && perfect && seq.hits === 0) opened = true;
      finishSeq(g, opened);
    }
  }

  function hitPlayer(g, imp, why) {
    var pos = POS[imp.dir];
    imp.res = 'hit'; imp.at = S.T;
    S.seq.hits++;
    S.lock = S.T + 0.15;
    S.chain = 0; S.brk = 0;
    S.cause = why === 'wrong' ? 'wrong' : (imp.from ? 'feint' : imp.heavy ? 'heavy' : S.seq.imps.length > 1 ? 'combo' : S.seq.kind === 'riposte' ? 'riposte' : 'late');
    g.fx.shake(10, 0.3); g.fx.flash(COL.red, 0.28); g.fx.hitstop(0.09);
    g.fx.burst(pos.x, pos.y, COL.red, 18, 260, 3, 0.5);
    g.fx.burst(pos.x, pos.y, COL.white, 6, 160, 2, 0.3);
    g.buzz(40);
    if (S.seq.practice) {
      g.fx.text(pos.x, pos.y - 50, why === 'wrong' ? 'WRONG SIDE' : 'PRACTICE: NO HARM', '#ffb3c1', 15);
      snd.whiff();
      TA.tone({ f: 200, f2: 120, d: 0.16, type: 'triangle', v: 0.12 });
    } else {
      S.hearts--; S.taken++; S.hitThisBout++;
      g.fx.text(pos.x, pos.y - 50, why === 'wrong' ? 'WRONG SIDE' : imp.from ? 'FEINTED' : 'HIT', COL.red, 20);
      g.sfx('hurt');
      if (S.hearts <= 0) { S.phase = 'dead'; S.deadT = 0; S.seq = null; S.open = null; g.timeScale = 1; return; }
    }
    var seq = S.seq;
    if (seq.imps[seq.imps.length - 1] === imp) finishSeq(g, false);
  }

  function finishSeq(g, opened) {
    var P = S.P, hits = S.seq.hits;
    S.seq = null;
    if (opened) {
      var r = g.rng, d = P.dirs.length < 4 ? P.dirs[Math.floor(r() * P.dirs.length)] : DIRS[Math.floor(r() * 4)];
      S.open = { dir: d, t0: S.T, len: P.cw, crit: P.crit };
      S.stagger = 1;
      snd.open();
      if (!S.seen.counter) { S.seen.counter = true; callout('counter'); S.slowUntil = S.T + P.cw; }
      else if (!S.seen.crit && S.stage >= 2) { S.seen.crit = true; callout('crit'); S.slowUntil = S.T + P.cw; }
    } else {
      S.restUntil = S.T + lerp(P.rest[0], P.rest[1], g.rng()) + (hits ? 0.55 : 0);
    }
  }

  function counterHit(g, crit) {
    var o = S.open, pos = POS[o.dir], m;
    S.open = null; S.lock = S.T + 0.1;
    S.counters++; S.chain++; S.bestChain = Math.max(S.bestChain, S.chain); m = mult();
    var dmg = crit ? 2 : 1;
    S.hp = Math.max(0, S.hp - dmg);
    if (crit) { S.crits++; award(g, 250 * m, pos.x, pos.y - 54, COL.gold, 'CRIT'); }
    else award(g, 100 * m, pos.x, pos.y - 54, COL.white, 'HIT');
    snd.strike(crit);
    S.flashO = 1; S.recoil = 1.4;
    g.fx.burst(pos.x, pos.y, crit ? COL.gold : S.P.col, crit ? 34 : 22, crit ? 380 : 280, 3.4, 0.6);
    g.fx.burst(CX, 330, COL.white, 10, 220, 2.4, 0.4);
    g.fx.ring(pos.x, pos.y, crit ? COL.gold : COL.white, crit ? 110 : 70, 0.4);
    g.fx.shake(crit ? 12 : 7, 0.25); g.fx.hitstop(crit ? 0.12 : 0.07); g.fx.flash(crit ? COL.gold : '#ffffff', crit ? 0.3 : 0.16);
    g.buzz(crit ? 50 : 25);
    sparks(pos, crit ? COL.gold : COL.white);
    if (S.hp <= 0) { boutWon(g); return; }
    if (S.P.champ && !S.phase2 && S.hp <= S.maxHp / 2) {
      S.phase2 = true; S.P.tel *= 0.9; S.P.rest = [S.P.rest[0] * 0.85, S.P.rest[1] * 0.85]; S.P.ripTel = Math.max(0.6, S.P.ripTel * 0.95);
      callout('phase2');
    }
    S.restUntil = S.T + 0.85;
  }

  function afterOpen(g, punished) {
    var P = S.P;
    S.stagger = 0;
    if (punished && P.riposte) { S.nextRiposte = true; S.restUntil = S.T + 0.15; }
    else S.restUntil = S.T + lerp(P.rest[0], P.rest[1], g.rng());
  }

  function boutWon(g) {
    var P = S.P;
    S.phase = 'won'; S.phaseT = 0; S.ko = 0; S.seq = null; S.open = null;
    g.timeScale = 1;
    snd.ko();
    var bonus = 300 * Math.min(S.stage, 8) + 100 * S.hearts, flawless = S.hitThisBout === 0;
    award(g, bonus, CX, 222, COL.gold, 'BOUT WON');
    if (flawless) later(0.35, function () { award(g, 300, CX, 296, COL.cyan, 'FLAWLESS'); });
    g.fx.burst(CX, 330, P.col, 40, 360, 3.6, 0.9);
    g.fx.flash(P.col, 0.25);
    if (P.champ) {
      S.champBeaten = true; S.won = true;
      later(0.6, function () { award(g, 2000, CX, 260, COL.gold, 'CHAMPION'); snd.crown(); });
    }
    S.healed = S.hearts < S.maxHearts && (S.stage <= 5 || S.rival % 2 === 0);
    if (S.healed) { S.hearts++; later(0.9, function () { snd.heart(); }); }
  }

  /* ---------- update ---------- */
  function later(t, fn) { S.later.push({ t: t, fn: fn }); }
  function update(g, dt, rawDt) {
    S.T += dt;
    clock += rawDt;
    if (S.callout) { S.callout.t += rawDt; if (S.callout.t > S.callout.dur) S.callout = null; }
    if (S.guard) { S.guard.t += rawDt; if (S.guard.t > 0.3) S.guard = null; }
    S.recoil = Math.max(0, S.recoil - rawDt * 4);
    S.flashO = Math.max(0, S.flashO - rawDt * 3);
    updSparks(rawDt);
    for (var li = S.later.length - 1; li >= 0; li--) { var lt = S.later[li]; lt.t -= rawDt; if (lt.t <= 0) { S.later.splice(li, 1); lt.fn(); } }
    g.timeScale = S.phase === 'fight' && S.T < S.slowUntil ? 0.55 : 1;

    if (S.phase === 'intro') {
      S.phaseT += rawDt;
      if (S.phaseT === rawDt) snd.stage();
      if (S.phaseT >= S.cardDur) { S.phase = 'fight'; S.restUntil = S.T + 0.7; if (S.rival === 1 && !S.seen.rival) { S.seen.rival = true; callout('rival'); } }
      pose(g, dt, rawDt);
      return;
    }
    if (S.phase === 'won') {
      S.phaseT += rawDt; S.ko = Math.min(1, S.ko + rawDt * 1.6);
      var hold = S.P.champ ? 3.6 : 2.2;
      if (S.P.champ && S.phaseT < 3 && Math.random() < rawDt * 9) {
        var fx = 60 + Math.random() * 360, fy = 120 + Math.random() * 260, cc = [COL.gold, COL.pink, COL.cyan, COL.white][Math.floor(Math.random() * 4)];
        g.fx.burst(fx, fy, cc, 26, 260, 2.8, 0.9);
        TA.tone({ noise: true, f: 1800, f2: 200, d: 0.3, v: 0.08 });
      }
      if (S.phaseT >= hold) {
        if (S.P.champ && g.mode === 'daily') { finish(g, true); return; }
        setStage(g, S.stage + 1);
      }
      pose(g, dt, rawDt);
      return;
    }
    if (S.phase === 'dead') {
      S.deadT += rawDt;
      pose(g, dt, rawDt);
      if (S.deadT > 1.1) finish(g, false);
      return;
    }

    /* fight */
    var P = S.P;
    if (S.seq) {
      for (var i = 0; S.seq && i < S.seq.imps.length; i++) {
        var q = S.seq.imps[i];
        if (q.from && !q.jumped && S.T >= q.jumpT) {
          q.jumped = true; snd.jump();
          g.fx.text(POS[q.from].x, POS[q.from].y - 40, 'FAKE!', COL.violet, 15);
          g.fx.spray(POS[q.from].x, POS[q.from].y, COL.violet, 8, Math.atan2(POS[q.dir].y - POS[q.from].y, POS[q.dir].x - POS[q.from].x), 0.6, 260, 0);
        }
        if (!q.res && S.T > q.t + P.gl) { hitPlayer(g, q, 'late'); if (S.phase !== 'fight') return; }
        if (!q.swung && S.T >= q.t - 0.06) { q.swung = true; snd.swing(); if (q.heavy) g.fx.shake(2, 0.1); }
        if (!q.res) break;
      }
    } else if (S.open) {
      if (S.T > S.open.t0 + S.open.len) {
        var pos = POS[S.open.dir];
        g.fx.text(pos.x, pos.y - 46, 'TOO SLOW', '#9aa3c7', 16);
        snd.blocked();
        S.open = null;
        afterOpen(g, true);
      }
    } else if (S.T >= S.restUntil) {
      nextSeq(g);
    }
    S.stagger = S.open ? 1 : Math.max(0, S.stagger - rawDt * 3);
    pose(g, dt, rawDt);
  }

  function finish(g, cleared) {
    var P = S.P, msg;
    var who = P.name;
    if (cleared) msg = 'You beat today\'s ladder and took the crown with ' + S.hearts + ' heart' + (S.hearts === 1 ? '' : 's') + ' left.';
    else {
      var tip = {
        wrong: 'Swipe toward the side the ring is on.',
        late: 'Swipe as the ring meets the circle, not after.',
        feint: 'A dashed ring is a fake. Wait for it to jump.',
        heavy: 'Heavy blows land twice: parry both.',
        combo: 'Follow the numbers: 1, then 2, then 3.',
        riposte: 'Fast strikes come when you swing at a guard or wait too long.'
      }[S.cause] || 'Watch the ring, then swipe toward it.';
      msg = (S.champBeaten ? 'Champion beaten! ' : '') + 'Fell to ' + who + '. ' + tip;
    }
    if (cleared) { var b = 500 * S.hearts; g.addScore(b); }
    var stats = [['Stage', S.stage <= 5 ? S.stage + ' of 5' : 'Challenger ' + S.rival], ['Perfect', S.perfects], ['Counters', S.counters], ['Crits', S.crits], ['Best chain', S.bestChain]];
    g.over({ title: cleared ? 'Ladder cleared!' : 'Defeated', message: msg, stats: stats, delay: 500 });
  }

  /* ---------- opponent pose ---------- */
  var REST = { hx: 285, hy: 350, a: -1.95, len: 108 };
  var WIND = {
    L: { hx: 196, hy: 300, a: -2.55, len: 100 }, R: { hx: 300, hy: 292, a: -0.55, len: 100 },
    U: { hx: 256, hy: 238, a: -1.72, len: 104 }, D: { hx: 292, hy: 418, a: 0.55, len: 96 }
  };
  var HAND = { L: { x: 192, y: 346 }, R: { x: 296, y: 346 }, U: { x: 240, y: 282 }, D: { x: 252, y: 432 } };
  function strikePose(d) {
    var h = HAND[d], p = POS[d];
    return { hx: h.x, hy: h.y, a: Math.atan2(p.y - h.y, p.x - h.x), len: Math.hypot(p.x - h.x, p.y - h.y) };
  }
  function pose(g, dt, rawDt) {
    var tgt = REST, k = 9, P = S.P;
    if (S.phase === 'fight' && S.seq) {
      var imps = S.seq.imps, act = null;
      for (var i = 0; i < imps.length; i++) {
        var q = imps[i];
        if (!q.res || S.T - q.at < 0.12) { act = q; break; }
      }
      if (act) {
        var left = act.t - S.T;
        if (act.res && S.T - act.at < 0.12) { tgt = act.res === 'hit' ? strikePose(act.dir) : WIND[act.dir]; k = act.res === 'hit' ? 30 : 22; }
        else if (left < 0.08) { tgt = strikePose(act.dir); k = 34; }
        else { tgt = WIND[shownDir(act)]; k = act.from && act.jumped ? 22 : 10; }
      }
    } else if (S.open || S.stagger > 0.2) {
      tgt = { hx: 304, hy: 430, a: 1.15, len: 98 }; k = 8;
    } else if (S.phase === 'won') {
      tgt = { hx: 300, hy: 452, a: 0.2, len: 104 }; k = 4;
    } else if (S.phase === 'dead') {
      tgt = { hx: 280, hy: 330, a: -1.65, len: 112 }; k = 4;
    }
    var p = S.pose, f = 1 - Math.exp(-k * dt);
    p.hx = lerp(p.hx, tgt.hx, f); p.hy = lerp(p.hy, tgt.hy, f);
    p.a = angLerp(p.a, tgt.a, f); p.len = lerp(p.len, tgt.len, f);
  }

  /* little sparks that fly off the blades */
  function sparks(pos, color) {
    for (var i = 0; i < 10; i++) {
      var a = Math.random() * TAU, s = 120 + Math.random() * 320;
      S.sparks.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.35 + Math.random() * 0.3, c: color });
    }
    if (S.sparks.length > 120) S.sparks.splice(0, S.sparks.length - 120);
  }
  function updSparks(dt) {
    for (var i = S.sparks.length - 1; i >= 0; i--) {
      var s = S.sparks[i];
      s.life -= dt; if (s.life <= 0) { S.sparks.splice(i, 1); continue; }
      s.vy += 600 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.98;
    }
  }

  /* ---------- drawing: arena ---------- */
  function draw(g, ctx) {
    var P = S.P, col = P.col, t = clock;
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, P.bg); gr.addColorStop(0.55, COL.bg2); gr.addColorStop(1, COL.bg);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    /* far arches */
    ctx.save();
    for (var i = 0; i < 6; i++) {
      var ax = -20 + i * 104 + Math.sin(t * 0.1 + i) * 2, aw = 70, top = 150 + (i % 2) * 18;
      ctx.fillStyle = 'rgba(6,8,16,0.85)';
      ctx.fillRect(ax - 10, top - 10, 14, 330);
      ctx.strokeStyle = hexA(col, 0.12); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ax, 470); ctx.lineTo(ax, top + aw / 2); ctx.arc(ax + aw / 2, top + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, 470); ctx.stroke();
    }
    /* banners */
    for (var b = 0; b < 4; b++) {
      var bx = 60 + b * 120, sw = Math.sin(t * 1.3 + b * 1.7) * 5, bc = b % 2 ? P.col2 : col;
      ctx.fillStyle = hexA(bc, 0.16);
      ctx.beginPath(); ctx.moveTo(bx - 16, 92); ctx.lineTo(bx + 16, 92); ctx.lineTo(bx + 16 + sw, 170); ctx.lineTo(bx + sw, 158); ctx.lineTo(bx - 16 + sw, 170); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = hexA(bc, 0.35); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = hexA(bc, 0.5); ctx.fillRect(bx - 20, 88, 40, 4);
    }
    ctx.restore();
    /* floor and duel circle */
    var fg = ctx.createLinearGradient(0, 440, 0, H);
    fg.addColorStop(0, 'rgba(17,21,34,0.0)'); fg.addColorStop(0.2, 'rgba(17,21,34,0.9)'); fg.addColorStop(1, '#06070d');
    ctx.fillStyle = fg; ctx.fillRect(0, 440, W, H - 440);
    ctx.save();
    ctx.strokeStyle = hexA(col, 0.10); ctx.lineWidth = 1;
    for (var gl = 0; gl < 9; gl++) { var gx = (gl - 4) * 70; ctx.beginPath(); ctx.moveTo(CX + gx * 0.45, 462); ctx.lineTo(CX + gx * 2.2, H); ctx.stroke(); }
    for (var gy = 0; gy < 6; gy++) { var yy = 470 + gy * gy * 9; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke(); }
    ctx.strokeStyle = hexA(col, 0.32 + Math.sin(t * 2) * 0.06); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(CX, FEET + 4, 170, 30, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = hexA(P.col2, 0.18); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(CX, FEET + 4, 120, 20, 0, 0, TAU); ctx.stroke();
    ctx.restore();
    /* embers */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var e = 0; e < embers.length; e++) {
      var m = embers[e];
      m.y -= m.v * (1 / 60); if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 2 + m.ph);
      ctx.fillStyle = e % 3 ? col : P.col2;
      ctx.beginPath(); ctx.arc(m.x + Math.sin(t + m.ph) * 6, m.y, m.s, 0, TAU); ctx.fill();
    }
    ctx.restore();

    drawSockets(ctx);
    drawDuelist(ctx, P);
    drawMarkers(ctx);
    drawPlayer(ctx);
    /* sparks */
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (var s = 0; s < S.sparks.length; s++) {
      var sp = S.sparks[s];
      ctx.globalAlpha = C(sp.life / 0.4, 0, 1); ctx.strokeStyle = sp.c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x - sp.vx * 0.03, sp.y - sp.vy * 0.03); ctx.stroke();
    }
    ctx.restore();
  }

  function drawSockets(ctx) {
    ctx.save();
    for (var i = 0; i < 4; i++) {
      var d = DIRS[i], p = POS[d];
      if (S.P.dirs.indexOf(d) < 0 && !(S.phase === 'intro')) { ctx.globalAlpha = 0.35; } else ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(180,190,230,0.16)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, RING0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(180,190,230,0.14)';
      ctx.font = font(18); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ARROW[d], p.x, p.y + 1);
    }
    ctx.restore();
  }

  /* ---------- drawing: markers (rings, numbers, the counter gap) ---------- */
  function drawMarkers(ctx) {
    var P = S.P, T = S.T;
    if (S.phase === 'fight' && S.seq) {
      var imps = S.seq.imps, firstOpen = -1;
      for (var i = 0; i < imps.length; i++) if (!imps[i].res) { firstOpen = i; break; }
      for (var j = imps.length - 1; j >= 0; j--) {
        var q = imps[j];
        if (q.res) continue;
        var active = j === firstOpen;
        drawStrike(ctx, q, active, imps.length > 1);
      }
    }
    if (S.open) drawGap(ctx, S.open);
    /* guard flash where the player swung */
    if (S.guard) {
      var gp = POS[S.guard.dir], a = 1 - S.guard.t / 0.3, ang = Math.atan2(gp.y - 330, gp.x - CX);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
      ctx.strokeStyle = S.guard.miss ? '#7a84ad' : COL.white; ctx.lineWidth = 6 * a + 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(gp.x - Math.cos(ang) * 10, gp.y - Math.sin(ang) * 10, 44, ang + Math.PI - 0.9, ang + Math.PI + 0.9); ctx.stroke();
      ctx.restore();
    }
  }
  function ringR(left, dur) { return RING0 + (RINGMAX - RING0) * C(left / dur, 0, 1); }
  function drawStrike(ctx, q, active, numbered) {
    var P = S.P, T = S.T, d = shownDir(q), p = POS[d], left = q.t - T;
    var ringDur = q.from && !q.jumped ? q.fullRing : q.ring;
    var rr = q.from && !q.jumped ? RING0 + (RINGMAX - RING0) * C((q.t - T) / q.fullRing, 0, 1) : ringR(left, ringDur);
    if (q.from && q.jumped) rr = ringR(left, q.ring);
    var col = q.heavy ? COL.green : S.seq.kind === 'riposte' ? COL.red : P.col;
    if (P.look === 'heavy' || q.heavy) col = COL.green;
    var inPerf = Math.abs(left) <= P.perf, inGood = left <= P.ge && left >= -P.gl;
    ctx.save();
    if (!active) {
      /* the next strike in a combo: dim, with its number */
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.arc(p.x, p.y, RING0 + 4, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.85;
      numberTag(ctx, p, q.n, col);
      ctx.restore();
      return;
    }
    TA.glow(ctx, p.x, p.y, 70, col, inGood ? 0.55 : 0.3);
    /* the target circle */
    ctx.fillStyle = hexA(col, inPerf ? 0.5 : 0.22);
    ctx.beginPath(); ctx.arc(p.x, p.y, RING0, 0, TAU); ctx.fill();
    ctx.strokeStyle = inPerf ? COL.white : col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, RING0, 0, TAU); ctx.stroke();
    /* the closing ring */
    ctx.lineWidth = q.heavy ? 6 : 4;
    ctx.strokeStyle = inPerf ? COL.gold : col;
    if (q.from && !q.jumped) ctx.setLineDash([10, 8]);
    ctx.globalAlpha = C(1.4 - (rr - RING0) / (RINGMAX - RING0) * 0.6, 0.4, 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(RING0, rr), 0, TAU); ctx.stroke();
    if (q.heavy) { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(RING0, rr) + 8, 0, TAU); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    /* arrow toward the side */
    ctx.fillStyle = COL.white;
    ctx.font = font(24); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ARROW[d], p.x, p.y + 1);
    if (numbered && q.n) numberTag(ctx, p, q.n, col);
    if (q.heavy && q.n === 1) TA.text(ctx, 'x2', p.x + 30, p.y + 30, 13, COL.green);
    ctx.restore();
  }
  function numberTag(ctx, p, n, col) {
    if (!n) return;
    var x = p.x + 24, y = p.y - 24;
    ctx.fillStyle = '#0b0e1a'; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, String(n), x, y + 1, 13, COL.white);
  }
  function drawGap(ctx, o) {
    var p = POS[o.dir], left = o.t0 + o.len - S.T, rr = RING0 + (RINGMAX - RING0) * C(left / o.len, 0, 1);
    var crit = left <= o.crit;
    ctx.save();
    TA.glow(ctx, p.x, p.y, 80, COL.gold, crit ? 0.7 : 0.4);
    ctx.translate(p.x, p.y);
    var pulse = 1 + Math.sin(clock * 14) * 0.05;
    ctx.fillStyle = hexA(COL.gold, crit ? 0.6 : 0.28);
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -RING0 * pulse); ctx.lineTo(RING0 * pulse, 0); ctx.lineTo(0, RING0 * pulse); ctx.lineTo(-RING0 * pulse, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = crit ? COL.white : COL.gold; ctx.lineWidth = crit ? 5 : 3;
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    TA.text(ctx, crit ? 'CRIT!' : 'STRIKE', 0, -Math.max(RING0, rr) - 14, 14, crit ? COL.white : COL.gold);
    TA.text(ctx, ARROW[o.dir], 0, 1, 22, '#1a1206');
    ctx.restore();
  }

  /* ---------- drawing: the opponent ---------- */
  function drawDuelist(ctx, P) {
    var p = S.pose, t = clock, look = P.look, c = P.col, c2 = P.col2;
    var s = look === 'heavy' ? 1.14 : look === 'fencer' ? 0.94 : look === 'bot' ? 0.98 : 1;
    var bob = Math.sin(t * 2.4) * 3, lean = S.stagger * 16 + S.recoil * 6;
    var ko = S.ko, down = ko * 46, alpha = 1 - ko * 0.6;
    if (S.phase === 'dead') { lean = -S.deadT * 8; }
    ctx.save();
    ctx.globalAlpha = alpha;
    /* shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(CX, FEET + 4, 70 * s, 12, 0, 0, TAU); ctx.fill();
    TA.glow(ctx, CX, FEET - 150, 150, c, 0.18 + S.flashO * 0.3);
    var by = FEET + down, sx = CX + lean * 0.3;
    var sh = { x: CX + lean, y: by - 160 * s + bob };            // shoulders centre
    var hip = { x: CX + lean * 0.4, y: by - 74 * s + bob * 0.5 };
    var head = { x: sh.x + lean * 0.2, y: sh.y - 34 * s };
    var body = S.flashO > 0.3 ? '#2a2f48' : '#121628';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    /* cape / cloak behind */
    if (look === 'champ' || look === 'veil') {
      var wave = Math.sin(t * 2.2) * 8;
      ctx.fillStyle = look === 'champ' ? hexA(c2, 0.28) : hexA(c, 0.22);
      ctx.strokeStyle = look === 'champ' ? hexA(c2, 0.7) : hexA(c, 0.6); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sh.x - 36 * s, sh.y); ctx.lineTo(sh.x + 36 * s, sh.y);
      ctx.quadraticCurveTo(sh.x + 64 * s + wave, by - 40, sh.x + 50 * s + wave, by - 4);
      ctx.lineTo(sh.x - 50 * s - wave, by - 4);
      ctx.quadraticCurveTo(sh.x - 64 * s - wave, by - 40, sh.x - 36 * s, sh.y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    /* legs */
    var step = Math.sin(t * 2.4) * 3;
    ctx.strokeStyle = body; ctx.lineWidth = (look === 'heavy' ? 16 : look === 'fencer' ? 8 : 11) * s;
    ctx.beginPath(); ctx.moveTo(hip.x - 12 * s, hip.y); ctx.lineTo(CX - 30 * s - step, by - 2); ctx.moveTo(hip.x + 12 * s, hip.y); ctx.lineTo(CX + 32 * s + step, by - 2); ctx.stroke();
    ctx.strokeStyle = hexA(c, 0.8); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hip.x - 12 * s, hip.y); ctx.lineTo(CX - 30 * s - step, by - 2); ctx.moveTo(hip.x + 12 * s, hip.y); ctx.lineTo(CX + 32 * s + step, by - 2); ctx.stroke();
    /* torso */
    var shw = (look === 'heavy' ? 50 : look === 'fencer' ? 28 : look === 'bot' ? 36 : 36) * s, wst = (look === 'heavy' ? 34 : look === 'fencer' ? 16 : 24) * s;
    ctx.fillStyle = body; ctx.strokeStyle = c; ctx.lineWidth = 3;
    ctx.beginPath();
    if (look === 'bot') { TA.rrect(ctx, sh.x - shw, sh.y - 4, shw * 2, hip.y - sh.y + 8, 8); }
    else if (look === 'veil') {
      ctx.moveTo(sh.x - 22 * s, sh.y - 6); ctx.lineTo(sh.x + 22 * s, sh.y - 6);
      ctx.lineTo(hip.x + 44 * s + Math.sin(t * 2) * 4, by - 18); ctx.lineTo(hip.x - 44 * s + Math.sin(t * 2 + 1) * 4, by - 18); ctx.closePath();
    } else { ctx.moveTo(sh.x - shw, sh.y); ctx.lineTo(sh.x + shw, sh.y); ctx.lineTo(hip.x + wst, hip.y); ctx.lineTo(hip.x - wst, hip.y); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    /* chest detail */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (look === 'bot') {
      ctx.fillStyle = hexA(c, 0.5 + 0.3 * Math.sin(t * 5));
      ctx.beginPath(); ctx.arc(sh.x, sh.y + 40 * s, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = hexA(c2, 0.6); ctx.lineWidth = 2;
      for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(sh.x - 22, sh.y + 62 + k * 8); ctx.lineTo(sh.x + 22, sh.y + 62 + k * 8); ctx.stroke(); }
    } else if (look === 'fencer') {
      ctx.strokeStyle = hexA(c2, 0.8); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sh.x - 20 * s, sh.y + 6); ctx.lineTo(hip.x + 12 * s, hip.y - 6); ctx.stroke();
    } else if (look === 'veil') {
      ctx.strokeStyle = hexA(c2, 0.6); ctx.lineWidth = 1.5;
      for (var v = 0; v < 3; v++) { ctx.beginPath(); ctx.moveTo(sh.x + (v - 1) * 10, sh.y + 10); ctx.lineTo(hip.x + (v - 1) * 26, by - 24); ctx.stroke(); }
    } else if (look === 'heavy') {
      ctx.fillStyle = hexA(c, 0.35);
      ctx.beginPath(); ctx.arc(sh.x - shw + 6, sh.y + 2, 18 * s, Math.PI, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(sh.x + shw - 6, sh.y + 2, 18 * s, Math.PI, TAU); ctx.fill();
      ctx.strokeStyle = hexA(c2, 0.7); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sh.x - 20, sh.y + 30); ctx.lineTo(sh.x, sh.y + 46); ctx.lineTo(sh.x + 20, sh.y + 30); ctx.stroke();
    } else {
      ctx.strokeStyle = hexA(c, 0.8); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sh.x - 24, sh.y + 16); ctx.lineTo(sh.x, sh.y + 40); ctx.lineTo(sh.x + 24, sh.y + 16); ctx.stroke();
      ctx.fillStyle = hexA(c2, 0.7); ctx.beginPath(); ctx.arc(sh.x, sh.y + 40, 5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    /* off arm to the hip */
    ctx.strokeStyle = body; ctx.lineWidth = (look === 'heavy' ? 13 : 9) * s;
    ctx.beginPath(); ctx.moveTo(sh.x - shw + 4, sh.y + 6); ctx.lineTo(sh.x - shw - 10 * s, sh.y + 56 * s); ctx.lineTo(hip.x - wst - 4, hip.y - 6); ctx.stroke();
    ctx.strokeStyle = hexA(c, 0.7); ctx.lineWidth = 2; ctx.stroke();
    /* head */
    drawHead(ctx, look, head, s, c, c2, t);
    /* sword arm: shoulder to hand */
    var shoulder = { x: sh.x + shw - 4, y: sh.y + 6 }, hx = p.hx + lean, hy = p.hy + down + bob * 0.6;
    var elbow = { x: (shoulder.x + hx) / 2 + 14, y: (shoulder.y + hy) / 2 + 10 };
    ctx.strokeStyle = body; ctx.lineWidth = (look === 'heavy' ? 13 : 9) * s;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = hexA(c, 0.8); ctx.lineWidth = 2; ctx.stroke();
    drawSword(ctx, look, hx, hy, p.a + (S.phase === 'dead' ? 0 : 0), p.len, c, c2);
    ctx.fillStyle = body; ctx.strokeStyle = c; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(hx, hy, 7 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawHead(ctx, look, h, s, c, c2, t) {
    var r = 21 * s, dazed = S.stagger > 0.3 || S.ko > 0.2;
    ctx.fillStyle = '#151a2e'; ctx.strokeStyle = c; ctx.lineWidth = 3;
    if (look === 'bot') {
      TA.rrect(ctx, h.x - r, h.y - r, r * 2, r * 2, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(h.x, h.y - r); ctx.lineTo(h.x + 4, h.y - r - 14); ctx.stroke();
      TA.glow(ctx, h.x + 4, h.y - r - 16, 10, c2, 0.8);
      ctx.fillStyle = dazed ? '#556' : c;
      ctx.fillRect(h.x - r + 6, h.y - 4, r * 2 - 12, 6);
      return;
    }
    if (look === 'veil') {
      /* hood */
      ctx.fillStyle = '#120f22';
      ctx.beginPath(); ctx.moveTo(h.x, h.y - r - 14); ctx.quadraticCurveTo(h.x + r + 12, h.y - 4, h.x + r - 2, h.y + r + 6); ctx.lineTo(h.x - r + 2, h.y + r + 6); ctx.quadraticCurveTo(h.x - r - 12, h.y - 4, h.x, h.y - r - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      /* half mask */
      ctx.fillStyle = '#e8e2ff';
      ctx.beginPath(); ctx.moveTo(h.x, h.y - r + 6); ctx.quadraticCurveTo(h.x + r - 4, h.y - 6, h.x + 2, h.y + r - 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dazed ? '#556' : c2; ctx.beginPath(); ctx.arc(h.x + 8, h.y - 2, 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = dazed ? '#556' : c; ctx.beginPath(); ctx.arc(h.x - 8, h.y - 2, 3.2, 0, TAU); ctx.fill();
      return;
    }
    ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, TAU); ctx.fill(); ctx.stroke();
    if (look === 'fencer') {
      /* mesh mask and a plume */
      ctx.strokeStyle = hexA(c, 0.5); ctx.lineWidth = 1;
      for (var i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(h.x + i * 6, h.y - r + 6); ctx.lineTo(h.x + i * 6, h.y + r - 6); ctx.stroke(); }
      var sway = Math.sin(t * 3) * 4;
      ctx.strokeStyle = c2; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(h.x, h.y - r); ctx.quadraticCurveTo(h.x - 10 + sway, h.y - r - 30, h.x - 32 + sway, h.y - r - 22); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(h.x - 4, h.y - r - 6); ctx.quadraticCurveTo(h.x - 16 + sway, h.y - r - 26, h.x - 34 + sway, h.y - r - 12); ctx.stroke();
    } else if (look === 'heavy') {
      /* horned helm */
      ctx.strokeStyle = c2; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(h.x - r + 4, h.y - 8); ctx.quadraticCurveTo(h.x - r - 16, h.y - 14, h.x - r - 12, h.y - r - 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(h.x + r - 4, h.y - 8); ctx.quadraticCurveTo(h.x + r + 16, h.y - 14, h.x + r + 12, h.y - r - 14); ctx.stroke();
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(h.x, h.y - r); ctx.lineTo(h.x, h.y + r); ctx.stroke();
    } else if (look === 'champ') {
      /* crown crest */
      ctx.fillStyle = c; ctx.strokeStyle = COL.white; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(h.x - 16, h.y - r + 2); ctx.lineTo(h.x - 16, h.y - r - 14); ctx.lineTo(h.x - 8, h.y - r - 4); ctx.lineTo(h.x, h.y - r - 18); ctx.lineTo(h.x + 8, h.y - r - 4); ctx.lineTo(h.x + 16, h.y - r - 14); ctx.lineTo(h.x + 16, h.y - r + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      TA.glow(ctx, h.x, h.y - r - 12, 22, c, 0.5);
    }
    /* visor slit eyes */
    ctx.fillStyle = dazed ? '#556' : (look === 'champ' ? COL.white : c);
    ctx.fillRect(h.x - 13, h.y - 3, 9, 4); ctx.fillRect(h.x + 4, h.y - 3, 9, 4);
  }

  function drawSword(ctx, look, x, y, a, len, c, c2) {
    var tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len, nx = -Math.sin(a), ny = Math.cos(a);
    var wide = look === 'heavy' ? 9 : look === 'fencer' ? 2 : look === 'bot' ? 7 : 4;
    var bc = look === 'bot' ? '#9fb3c8' : COL.white;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(c, 0.35); ctx.lineWidth = wide * 2 + 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.lineCap = 'round';
    if (look === 'heavy') {
      /* broad cleaver */
      ctx.fillStyle = '#d9ffd0'; ctx.strokeStyle = c; ctx.lineWidth = 2;
      var bx = x + Math.cos(a) * 18, by = y + Math.sin(a) * 18;
      ctx.beginPath();
      ctx.moveTo(bx + nx * wide, by + ny * wide); ctx.lineTo(tx + nx * wide * 1.6, ty + ny * wide * 1.6);
      ctx.lineTo(tx + Math.cos(a) * 10, ty + Math.sin(a) * 10); ctx.lineTo(tx - nx * wide * 0.6, ty - ny * wide * 0.6); ctx.lineTo(bx - nx * wide, by - ny * wide); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      ctx.strokeStyle = c; ctx.lineWidth = wide + 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = bc; ctx.lineWidth = Math.max(1.5, wide - 1);
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.lineTo(tx, ty); ctx.stroke();
      if (look === 'bot') {
        /* padded practice baton */
        ctx.fillStyle = hexA(c2, 0.9);
        for (var i = 1; i <= 3; i++) { var px = x + Math.cos(a) * len * i / 3.4, py = y + Math.sin(a) * len * i / 3.4; ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU); ctx.fill(); }
      }
    }
    /* guard */
    var gw = look === 'fencer' ? 9 : look === 'heavy' ? 16 : 13, gx = x + Math.cos(a) * 12, gy = y + Math.sin(a) * 12;
    ctx.strokeStyle = c2; ctx.lineWidth = 4;
    if (look === 'fencer') { ctx.beginPath(); ctx.arc(gx, gy, gw, 0, TAU); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(gx + nx * gw, gy + ny * gw); ctx.lineTo(gx - nx * gw, gy - ny * gw); ctx.stroke(); }
    ctx.restore();
  }

  /* ---------- drawing: the player's own blade, hearts, meters ---------- */
  function drawPlayer(ctx) {
    var hx = CX, hy = 724, a = -Math.PI / 2, len = 96;
    if (S.guard && !S.guard.miss) {
      var gp = POS[S.guard.dir], k = 1 - S.guard.t / 0.3;
      var ta = Math.atan2(gp.y - hy, gp.x - hx);
      a = angLerp(a, ta, ease(k)); len = 96 + 30 * k;
    }
    if (S.phase === 'dead') { a = -Math.PI / 2 + Math.min(1.2, S.deadT * 2); len = 90; }
    var tx = hx + Math.cos(a) * len, ty = hy + Math.sin(a) * len;
    ctx.save(); ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(COL.cyan, 0.3); ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = COL.white; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * 26, hy + Math.sin(a) * 26); ctx.lineTo(tx, ty); ctx.stroke();
    var gx = hx + Math.cos(a) * 24, gy = hy + Math.sin(a) * 24, nx = -Math.sin(a), ny = Math.cos(a);
    ctx.strokeStyle = COL.violet; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(gx + nx * 18, gy + ny * 18); ctx.lineTo(gx - nx * 18, gy - ny * 18); ctx.stroke();
    ctx.restore();
  }

  function drawTop(g, ctx) {
    var P = S.P;
    /* top bar: who you face and how far to go */
    ctx.save();
    var bar = ctx.createLinearGradient(0, 0, 0, 84);
    bar.addColorStop(0, 'rgba(8,10,18,0.92)'); bar.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = bar; ctx.fillRect(0, 0, W, 84);
    var label = S.stage <= 5 ? 'STAGE ' + S.stage + ' OF 5' : 'CHALLENGER ' + S.rival;
    TA.text(ctx, label, 14, 18, 11, '#9aa3c7', 'left', '800');
    TA.text(ctx, P.name, CX, 20, 17, P.col);
    var n = S.maxHp, pw = 22, x0 = CX - (n * pw) / 2 + pw / 2;
    for (var i = 0; i < n; i++) {
      var on = i < S.hp, px = x0 + i * pw, py = 44;
      ctx.fillStyle = on ? P.col : 'rgba(150,160,200,0.15)'; ctx.strokeStyle = on ? COL.white : 'rgba(150,160,200,0.3)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); for (var k = 0; k < 6; k++) { var aa = k / 6 * TAU + Math.PI / 6; var X = px + Math.cos(aa) * 8, Y = py + Math.sin(aa) * 8; if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    var goal = S.phase === 'won' ? (P.champ ? 'CHAMPION DEFEATED' : 'BOUT WON') : S.hp + (S.hp === 1 ? ' more hit' : ' more hits') + ' to win' + (S.stage > 1 ? ' · a crit is 2' : '');
    if (S.phase !== 'won' && S.warmLeft >= 0 && S.seq && S.seq.practice) goal = 'Practice strike: no harm';
    TA.text(ctx, goal, CX, 66, 12.5, S.phase === 'won' ? COL.gold : '#dfe6ff', 'center', '700');
    /* hearts */
    for (var h = 0; h < S.maxHearts; h++) heart(ctx, 30 + h * 32, 690, h < S.hearts);
    /* chain and guard break */
    var m = mult();
    if (S.chain > 0) TA.text(ctx, 'x' + m + '  chain ' + S.chain, W - 16, 676, 14, m > 1 ? COL.gold : '#dfe6ff', 'right', '800');
    TA.text(ctx, 'BREAK', W - 98, 700, 10.5, '#7a84ad', 'right', '800');
    for (var b = 0; b < 4; b++) {
      var bx = W - 84 + b * 18, by = 700, on2 = b < S.brk;
      ctx.fillStyle = on2 ? COL.cyan : 'rgba(150,160,200,0.15)';
      ctx.beginPath(); ctx.moveTo(bx, by - 6); ctx.lineTo(bx + 6, by); ctx.lineTo(bx, by + 6); ctx.lineTo(bx - 6, by); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    if (S.phase === 'intro') drawCard(g, ctx);
    if (S.phase === 'won') drawWon(ctx);
    if (S.callout && S.phase === 'fight') drawCallout(ctx, S.callout);
    if (g.timeScale < 1 && S.phase === 'fight') TA.text(ctx, 'SLOW MOTION', CX, 146, 10, hexA(COL.cyan, 0.7), 'center', '800');
  }

  function heart(ctx, x, y, on) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = on ? COL.pink : 'rgba(150,160,200,0.14)';
    ctx.strokeStyle = on ? '#ffd3e8' : 'rgba(150,160,200,0.3)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 9); ctx.bezierCurveTo(-16, -2, -10, -14, 0, -6); ctx.bezierCurveTo(10, -14, 16, -2, 0, 9); ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (on) TA.glow(ctx, 0, 0, 18, COL.pink, 0.35);
    ctx.restore();
  }

  function wrap(ctx, str, x, y, maxW, lh, size, color, weight) {
    ctx.font = font(size, weight || '600');
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', weight || '600');
    return y + lines.length * lh;
  }

  function drawCard(g, ctx) {
    var P = S.P, t = S.phaseT, a = C(t / 0.25, 0, 1) * C((S.cardDur - t) / 0.25, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(6,8,16,0.72)'; ctx.fillRect(0, 0, W, H);
    var y = 230 - (1 - ease(C(t / 0.4, 0, 1))) * 20;
    TA.rrect(ctx, 34, y - 70, W - 68, 250, 18);
    ctx.fillStyle = 'rgba(17,21,34,0.95)'; ctx.fill();
    ctx.strokeStyle = hexA(P.col, 0.8); ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, S.stage <= 5 ? 'STAGE ' + S.stage + ' OF 5' : 'ENDLESS · CHALLENGER ' + S.rival, CX, y - 44, 13, '#9aa3c7', 'center', '800');
    TA.text(ctx, P.name, CX, y - 10, 30, P.col);
    TA.text(ctx, P.sub, CX, y + 22, 15, '#dfe6ff', 'center', '600');
    TA.text(ctx, 'Land ' + P.hp + ' hits to win', CX, y + 56, 16, COL.gold, 'center', '800');
    var ny = y + 92;
    for (var i = 0; i < (P.news || []).length; i++) ny = wrap(ctx, P.news[i], CX, ny, W - 110, 19, 14, i === 0 ? COL.white : '#c9d1f2', '700') + 4;
    if (S.stage === 1 && S.warmLeft > 0) TA.text(ctx, 'The first ' + S.warmLeft + ' strikes are practice', CX, y + 168, 12.5, '#9aa3c7', 'center', '600');
    ctx.restore();
  }
  function drawWon(ctx) {
    var P = S.P, t = S.phaseT, a = C(t / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    var sc = 1 + Math.max(0, 0.4 - t) * 1.2;
    ctx.translate(CX, 126); ctx.scale(sc, sc);
    ctx.font = font(P.champ ? 34 : 30); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    var msg = P.champ ? 'YOU TAKE THE CROWN' : 'VICTORY';
    ctx.strokeText(msg, 0, 0); ctx.fillStyle = COL.gold; ctx.fillText(msg, 0, 0);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = C((t - 0.5) / 0.3, 0, 1);
    var sub = P.champ ? (S.rival === 0 && S.stage === 5 ? 'Champion of the ring' : '') : (S.healed ? '+1 heart' : 'Next opponent ahead');
    if (sub) TA.text(ctx, sub, CX, 162, 15, S.healed && !P.champ ? COL.pink : '#dfe6ff', 'center', '700');
    ctx.restore();
  }
  function drawCallout(ctx, c) {
    var a = C(c.t / 0.2, 0, 1) * C((c.dur - c.t) / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    TA.rrect(ctx, 24, 82, W - 48, 50, 12);
    ctx.fillStyle = 'rgba(11,14,26,0.9)'; ctx.fill();
    ctx.strokeStyle = hexA(COL.gold, 0.8); ctx.lineWidth = 1.5; ctx.stroke();
    TA.text(ctx, c.title, CX, 97, 14, COL.gold);
    ctx.font = font(12.5, '600');
    var body = c.body;
    while (ctx.measureText(body).width > W - 70 && body.length > 10) body = body.slice(0, -2);
    TA.text(ctx, body === c.body ? body : body + '…', CX, 117, 12.5, '#dfe6ff', 'center', '600');
    ctx.restore();
  }

  /* ---------- input plumbing ---------- */
  var sw = { on: false, x: 0, y: 0, fired: false };
  function dirOfVec(dx, dy) { return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'L' : 'R') : (dy < 0 ? 'U' : 'D'); }
  var KEYMAP = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D' };

  if (/[?&]debug\b/.test(location.search)) window.__parry = { S: function () { return S; }, POS: POS, STAGES: STAGES };
  TA.run({
    slug: 'parry-blade', width: W, height: H, maxScale: 1.25,
    coachAt: 0.17,
    waitForInput: true,
    coach: 'Swipe, tap or press an arrow toward the ring as it closes. Perfect parries open a gold gap: hit it.',
    modes: [
      { id: 'endless', label: 'Endless ladder', hint: 'Five duels up to the champion, then challengers for as long as you last.' },
      { id: 'daily', label: "Today's run", hint: 'The same five duels for everyone today, ending at the champion. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      clock += dt; if (!S) return;
      updSparks(dt);
      if (S.phase === 'dead') { S.deadT += dt; pose(g, dt, dt); }
      else pose(g, dt, dt);
    },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      sw.on = true; sw.x = p.x; sw.y = p.y; sw.fired = false;
    },
    move: function (g, p) {
      if (!sw.on || sw.fired) return;
      var dx = p.x - sw.x, dy = p.y - sw.y;
      if (Math.hypot(dx, dy) >= 26) { sw.fired = true; act(g, dirOfVec(dx, dy)); }
    },
    up: function (g, p) {
      if (!sw.on) return;
      sw.on = false;
      if (sw.fired) return;
      var dx = p.x - sw.x, dy = p.y - sw.y;
      if (Math.hypot(dx, dy) >= 18) { act(g, dirOfVec(dx, dy)); return; }
      /* a tap counts toward the side of the screen it lands on */
      var tx = p.x - CX, ty = p.y - 352;
      if (Math.hypot(tx, ty) < 34) { if (S.phase === 'intro') act(g, 'U'); return; }
      act(g, dirOfVec(tx, ty));
    },
    key: function (g, k) {
      var d = KEYMAP[k];
      if (d) { S.input = 'keys'; act(g, d); }
      else if ((k === 'Space' || k === 'Enter') && S.phase === 'intro') act(g, 'U');
    }
  });
})();
