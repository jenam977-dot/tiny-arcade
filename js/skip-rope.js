/* Rope Rhyme — a night-playground jump rope game set to a song built live
   from TA.tone. Two friends turn a long glowing rope; tap to jump it as it
   slaps the ground. Every clean jump sings the next word of the stage's chant.
   Eight playground songs, each with a jump goal, bring in one new thing at a
   time: a tempo that speeds up, spin tricks (hold while jumping: more points,
   tighter timing), gold double-unders (tap, then tap again in the air),
   friends who jump in and multiply your points, and a second rope for double
   dutch. The eighth song is the Championship; Encore songs go on after it.
   The world runs on song time: rope passes are placed on the beat grid, and
   the jump is plain physics checked at the exact moment each pass hits the
   ground, so tests can fly a ghost through the same code. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2, PI = Math.PI;
  var GY = 526;                 // ground line (feet)
  var HANDY = 452;              // turners' hands
  var TLX = 52, TRX = 348;      // turners' hand x
  var PX = 200;                 // jumper x
  var ROPE_UP = 176, ROPE_DN = 150;
  var SUB = 1 / 240;            // physics step (s)
  var HJ_K = 155;               // jump height in px per second of airtime
  var CLR = 0.25;               // feet must be this far up (share of the jump height) when the rope passes
  var SPIN_CLR = 0.7;           // a spin needs the rope to pass near the top of the jump
  var KICK = 0.95;              // the second tap of a double-under: upward speed as a share of the take-off speed
  var LOCK = 0.22;              // landing from a jump that covered no rope: wobble, no jump for this long
  var BUF = 0.12;               // a tap this close before landing jumps right on landing
  var SPIN_HOLD = 0.12;         // hold this long after take-off to start a spin
  var PERF = 0.18;              // perfect: take-off within this share of the airtime of the ideal moment
  var DBL_MIN_S = 0.5;          // no double-unders when beats are closer than this
  var MAXH = 3;
  var COL = { bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EAF6FF', red: '#ff5d73' };

  function jumpTime(s) { return C(0.5 * s, 0.16, 0.4); }
  function dblQ(s) { return 0.2 * s; }

  /* ---------- the songs ---------- */
  var STAGES = [
    { name: 'Chalk Lines', goal: 16, key: 57, prog: [[0, 0], [5, 0], [7, 0], [5, 0]], col: COL.cyan,
      chant: 'Chalk on the ground, the rope goes round, jump up high and touch the sky!',
      secs: [{ bpm: 76 }],
      intro: { title: 'JUMP THE ROPE', text: 'Tap just before the rope hits the ground.', col: COL.cyan } },
    { name: 'Swing High', goal: 20, key: 60, prog: [[0, 0], [9, 1], [5, 0], [7, 0]], col: COL.blue,
      chant: 'Faster, faster, turn it round, keep your feet up off the ground!',
      secs: [{ upto: 6, bpm: 82 }, { upto: 13, bpm: 92 }, { bpm: 102 }],
      intro: { title: 'SPEEDING UP', text: 'The turners swing faster as the song goes on.', col: COL.blue } },
    { name: 'Spin Cycle', goal: 22, key: 55, prog: [[0, 0], [7, 0], [9, 1], [5, 0]], col: COL.pink,
      chant: 'Spin like a top and never stop, twirl in the air and land right there!',
      secs: [{ bpm: 88 }], spins: true,
      intro: { title: 'NEW: SPIN TRICK', text: 'Hold while you jump to spin: +30 points, tighter timing.', col: COL.pink } },
    { name: 'Double Dare', goal: 24, key: 62, prog: [[0, 0], [5, 0], [0, 0], [7, 0]], col: COL.gold,
      chant: 'Two times under, rope like thunder, jump up tall and clear it all!',
      secs: [{ bpm: 84, dbl: 0.3 }], firstDbl: true,
      intro: { title: 'NEW: DOUBLE-UNDER', text: 'Gold rope spins twice: tap, then tap again in the air.', col: COL.gold } },
    { name: 'Friends In', goal: 26, key: 59, prog: [[0, 1], [8, 0], [3, 0], [10, 0]], col: COL.green,
      chant: 'Come on in my friend, jump in, round and round we go again!',
      secs: [{ upto: 12, bpm: 94, dbl: 0.18 }, { bpm: 100, dbl: 0.16 }], friends: true,
      intro: { title: 'NEW: FRIENDS JUMP IN', text: '8 clean jumps in a row: a friend joins, x2 points. Trip and one runs off.', col: COL.green } },
    { name: 'Two Ropes', goal: 28, key: 57, prog: [[0, 1], [5, 1], [7, 0], [0, 1]], col: COL.violet,
      chant: 'Left rope, right rope, tick and tock, quick little feet go round the clock!',
      secs: [{ upto: 14, bpm: 124, dd: true }, { bpm: 134, dd: true }],
      intro: { title: 'NEW: DOUBLE DUTCH', text: 'Two ropes take turns: quick little hops.', col: COL.violet } },
    { name: 'Lamp Post Mix', goal: 32, key: 60, prog: [[0, 0], [7, 0], [9, 1], [4, 1]], col: COL.cyan,
      chant: 'Under the lamp the night is bright, the whole street jumps until the light!',
      secs: [{ upto: 10, bpm: 100, dbl: 0.24 }, { upto: 21, bpm: 140, dd: true }, { bpm: 106, dbl: 0.26 }],
      intro: { title: 'THE MIX', text: 'One rope, two ropes, then one again. Listen for the change.', col: COL.cyan } },
    { name: 'Championship', goal: 44, key: 62, prog: [[0, 0], [5, 0], [9, 1], [7, 0]], col: COL.gold, final: true,
      chant: 'Here comes the champ of the block, jump to the top and never stop, one more round, hear the crowd, jump it high and jump it proud!',
      secs: [{ upto: 10, bpm: 100 }, { upto: 21, bpm: 104, dbl: 0.3 }, { upto: 33, bpm: 148, dd: true }, { bpm: 106, bpm2: 114, dbl: 0.28 }],
      intro: { title: 'THE CHAMPIONSHIP', text: 'The last song. Clear 44 jumps to be the champ of the block.', col: COL.gold } }
  ];
  var FINAL = STAGES.length - 1;
  function stageDef(i) {
    if (i < STAGES.length) return STAGES[i];
    var k = i - STAGES.length + 1;
    return { name: 'Encore ' + k, goal: 32, encore: k, key: [57, 60, 55, 62][k % 4], prog: STAGES[k % STAGES.length].prog, col: [COL.pink, COL.cyan, COL.green, COL.violet][k % 4],
      chant: 'Encore, encore, give us more, the whole block is calling out for more!',
      secs: [{ upto: 10, bpm: Math.min(118, 102 + 4 * k), dbl: 0.3 }, { upto: 22, bpm: Math.min(220, 138 + 8 * k), dd: true }, { bpm: Math.min(120, 104 + 4 * k), dbl: 0.32 }] };
  }
  function secOf(def, n) {
    for (var i = 0; i < def.secs.length; i++) if (def.secs[i].upto == null || n < def.secs[i].upto) return i;
    return def.secs.length - 1;
  }
  function bpmAt(def, si, n) {
    var sc = def.secs[si];
    if (!sc.bpm2) return sc.bpm;
    var a = si ? def.secs[si - 1].upto : 0, b = def.goal;
    return sc.bpm + (sc.bpm2 - sc.bpm) * C((n - a) / Math.max(1, b - a), 0, 1);
  }
  var FRIENDS = [
    { name: 'Juno', shirt: COL.green, skin: '#c68642', hair: '#1b1026', style: 2, shoe: COL.gold },
    { name: 'Pip', shirt: COL.gold, skin: '#f1c9a0', hair: '#6b3b1e', style: 3, shoe: COL.blue }
  ];

  var S = null, anim = 0;

  function newRun(g, demo) {
    S = {
      demo: !!demo, rng: demo ? TA.rng(12345) : g.rng, seed: demo ? 12345 : Math.floor(g.rng() * 4294967296), T: 0, lastNow: performance.now(),
      stage: 0, def: STAGES[0], count: 0, total: 0, hearts: MAXH, streak: 0, bestStreak: 0,
      spins: 0, doubles: 0, perfects: 0, friends: [], leaving: [],
      events: [], beats: [], ropes: [{ passes: [], last: null, alpha: 1, wob: 0 }, { passes: [], last: null, alpha: 0, wob: 0 }],
      gen: { t: 99, dd: false, flip: 0, since: 0, lastDbl: false, sec: -1, bpm: 76, n: 0, done: true },
      P: newP(), q: [], held: {}, word: 0, wordGen: 0, nextId: 1,
      banner: null, callout: null, msgs: [], pops: [], countIn: [], trip: null, dead: false, deadT: 0,
      nextStageAt: 0, champT: -1, sitT: -9, step16: 0, aoff: null, beatPulse: 0, slapT: -9, cheer: 0, crowd: false,
      demoPlan: null, seenDbl: false
    };
    startStage(g, 0, true);
    return S;
  }
  function newP() { return { h: 0, vy: 0, air: false, ts: -9, J: 0.4, Hj: 60, G: 1, v0: 1, kicked: false, spin: false, spinA: 0, covered: false, lock: -9, buf: null, src: null, landT: -9, kickT: -9, wobT: -9 }; }

  /* ---------- jump physics (shared with the tests) ---------- */
  function takeoff(P, t, J) {
    P.air = true; P.ts = t; P.J = J; P.Hj = HJ_K * J; P.G = 8 * P.Hj / (J * J); P.v0 = 4 * P.Hj / J;
    P.vy = P.v0; P.h = 0; P.kicked = false; P.spin = false; P.spinA = 0; P.covered = false;
  }
  function kick(P) { P.vy = KICK * P.v0 + Math.max(0, P.vy) * 0.3; P.kicked = true; }
  function physStep(P, dt) {
    if (!P.air) return false;
    P.vy -= P.G * dt; P.h += P.vy * dt;
    if (P.spin) P.spinA += dt * TAU / Math.max(0.2, P.J * 0.8);
    if (P.h <= 0 && P.vy < 0) { P.h = 0; P.air = false; return true; }
    return false;
  }
  function landEta(P) { if (!P.air) return 0; return (P.vy + Math.sqrt(P.vy * P.vy + 2 * P.G * P.h)) / P.G; }
  function needH(P) { return (P.spin ? SPIN_CLR : CLR) * P.Hj; }

  /* ---------- flow ---------- */
  function startStage(g, i, first) {
    S.stage = i; S.def = stageDef(i); S.count = 0; S.healed = false; S.word = 0; S.wordGen = 0;
    S.words = S.def.chant.split(' ');
    S.melody = makeMelody(i);
    S.nextStageAt = 0;
    S.crowd = !!(S.def.final || S.def.encore);
    var d = first ? 1.2 : 0.2;
    S.banner = { t0: S.T + d - 0.2, dur: 3.6, kind: 'title' };
    if (S.def.intro && !S.demo) S.callout = { t0: S.T + d + 0.5, dur: 4.6, c: S.def.intro };
    restart(S.T + d + 1.1);
    if (!S.demo && g) g.stat('lvl', S.def.encore ? 'E' + S.def.encore : String(i + 1));
  }
  function proj() { var n = S.count; for (var i = 0; i < S.events.length; i++) if (!S.events[i].judged) n++; return n; }
  function cancelFuture() {
    S.events = S.events.filter(function (e) { return e.judged; });
    for (var r = 0; r < 2; r++) S.ropes[r].passes = S.ropes[r].passes.filter(function (p) { return p.t <= S.T + 1e-9; });
    S.beats = S.beats.filter(function (b) { return b.t <= S.T; });
    S.countIn = [];
  }
  /* rope rests; count-in beats at t0, t0+s, t0+2s; first pass on t0+3s */
  function restart(t0) {
    cancelFuture();
    var si = secOf(S.def, S.count), sc = S.def.secs[si], s = 60 / bpmAt(S.def, si, S.count);
    S.gen = { t: t0 + 3 * s, dd: !!sc.dd, flip: 0, since: 0, lastDbl: false, sec: si, bpm: 60 / s, n: 0, done: false };
    S.ropes[0].last = null; S.ropes[1].last = null;
    for (var k = 0; k < 3; k++) {
      S.countIn.push({ t: t0 + k * s, s: s, label: String(3 - k) });
      S.beats.push({ t: t0 + k * s, s: s, count: true, n: k });
    }
    S.countIn.push({ t: t0 + 3 * s, s: s, label: 'JUMP!' });
    S.standT = t0;
  }
  function genUntil(lim) {
    var G = S.gen;
    while (!G.done && G.t <= lim) {
      var n = proj();
      if (n >= S.def.goal) { G.done = true; break; }
      var si = secOf(S.def, n), sc = S.def.secs[si], bpm = bpmAt(S.def, si, n), s = 60 / bpm, dd = !!sc.dd;
      if (si !== G.sec) {
        var msg = null;
        if (dd && !G.dd) msg = 'TWO ROPES!';
        else if (!dd && G.dd) msg = 'ONE ROPE!';
        else if (bpm > G.bpm + 5) msg = 'FASTER!';
        else if (bpm < G.bpm - 5) msg = 'SLOWER';
        if (msg) S.msgs.push({ t: G.t - s, text: msg, col: S.def.col, dur: 1.4 });
        G.sec = si;
        if (dd !== G.dd) { G.dd = dd; G.flip = 0; }
      }
      G.bpm = bpm;
      var kind = 'n';
      if (!dd && sc.dbl && s >= DBL_MIN_S && !G.lastDbl && G.since >= 2) {
        var force = S.def.firstDbl && !S.seenDbl && G.since === 3;
        if (force || (S.seenDbl || !S.def.firstDbl) && chartRand(n) < sc.dbl) kind = 'd';
      }
      if (kind === 'd') S.seenDbl = true;
      var rope = dd ? (G.flip++ % 2) : 0, per = dd ? 2 * s : s, J = jumpTime(s);
      var ev = { id: S.nextId++, t: G.t, kind: kind, s: s, J: J, judged: false, passes: [], word: S.wordGen++, dd: dd };
      var times = kind === 'd' ? [G.t - dblQ(s), G.t + dblQ(s)] : [G.t];
      for (var k = 0; k < times.length; k++) {
        var R = S.ropes[rope], tp = times[k];
        var rev = (R.last != null && tp - R.last <= 2.3 * per) ? tp - R.last : per;
        var ps = { t: tp, rev: rev, rope: rope, ev: ev, judged: false, ok: false, dbl: kind === 'd', snd: false };
        R.passes.push(ps); R.last = tp; ev.passes.push(ps);
      }
      if (kind === 'd') { ev.ideal = times[0] - 0.3 * J; ev.kickIdeal = ev.ideal + 0.45 * J; }
      else ev.ideal = G.t - J / 2;
      S.events.push(ev);
      S.beats.push({ t: G.t, s: s, n: G.n, dd: dd, dbl: kind === 'd' });
      G.n++; G.since++; G.lastDbl = kind === 'd';
      G.t += s;
    }
  }
  /* the chart depends only on the song and the jump number, so a trip never changes what comes next
     and Today's run is the same for everyone */
  function chartRand(n) { return TA.rng(((S.seed >>> 0) ^ Math.imul(S.stage + 1, 0x9E3779B1) ^ Math.imul(n + 1, 0x85EBCA77)) >>> 0)(); }
  function target() { for (var i = 0; i < S.events.length; i++) if (!S.events[i].judged) return S.events[i]; return null; }
  function nextPass() {
    var best = null;
    for (var i = 0; i < S.events.length; i++) {
      var e = S.events[i]; if (e.judged) continue;
      for (var k = 0; k < e.passes.length; k++) if (!e.passes[k].judged && (!best || e.passes[k].t < best.t)) best = e.passes[k];
      if (best) return best;
    }
    return best;
  }

  /* ---------- input ---------- */
  function nowT() { return S.T + C((performance.now() - S.lastNow) / 1000, 0, 0.05); }
  function inputDown(g, src) {
    if (!S || S.dead) return;
    if (S.held[src]) return;
    S.held[src] = true;
    S.q.push({ t: nowT(), d: 1, src: src });
  }
  function inputUp(g, src) {
    if (!S || !S.held[src]) return;
    delete S.held[src];
    S.q.push({ t: nowT(), d: 0, src: src });
  }
  function canKick() {
    var P = S.P, ev = target();
    return P.air && !P.kicked && ev && ev.kind === 'd' && !ev.passes[1].judged;
  }
  function handleInput(g, it) {
    var P = S.P;
    if (it.d === 0) { if (P.src === it.src) P.src = null; return; }
    if (S.T < S.sitT + 0.35 || (S.trip && S.T < S.standT)) return;   // sitting after a trip
    if (P.air) {
      if (canKick()) { kick(P); P.kickT = S.T; P.src = null; sfx('kick'); return; }
      if (landEta(P) <= BUF) P.buf = it.src;
      return;
    }
    if (S.T < P.lock) { if (P.lock - S.T <= BUF) P.buf = it.src; return; }
    jump(it.src);
  }
  function jump(src) {
    var P = S.P, ev = target();
    takeoff(P, S.T, ev ? ev.J : 0.36);
    P.src = src != null && S.held[src] ? src : null;
    P.buf = null;
    sfx('jump');
  }

  /* ---------- the clock ---------- */
  function advance(g, dt) {
    var end = S.T + dt;
    S.q.sort(function (a, b) { return a.t - b.t; });
    while (S.q.length && S.q[0].t <= end) {
      var it = S.q.shift();
      stepTo(g, Math.max(S.T, it.t));
      if (S.dead) { S.q.length = 0; break; }
      handleInput(g, it);
    }
    stepTo(g, end);
  }
  function stepTo(g, t) {
    var P = S.P;
    while (S.T < t - 1e-9) {
      var nt = Math.min(t, S.T + SUB), np = nextPass();
      if (np && np.t < nt) nt = Math.max(S.T, np.t);
      var landed = physStep(P, nt - S.T);
      S.T = nt;
      if (landed) onLand(g);
      if (P.air && !P.spin && S.def.spinsOn && P.src != null && S.held[P.src] && S.T - P.ts >= SPIN_HOLD) {
        var ev = target();
        if (!ev || ev.kind !== 'd') { P.spin = true; sfx('spin'); }
      }
      if (np && np.t <= S.T + 1e-9 && !np.judged) judgePass(g, np);
      if (S.dead) return;
    }
  }
  function onLand(g) {
    var P = S.P;
    P.landT = S.T;
    if (!P.covered && !S.demo) { P.lock = S.T + LOCK; P.wobT = S.T; }
    if (!S.demo) sfx('land');
    if (P.buf != null && S.T >= P.lock - 1e-9) { var b = P.buf; P.buf = null; jump(b); }
    else if (P.buf != null) { /* wait for the wobble to end */ S.pendingBuf = P.buf; P.buf = null; }
  }

  /* ---------- judging ---------- */
  function judgePass(g, ps) {
    var P = S.P, ev = ps.ev;
    ps.judged = true;
    S.slapT = S.T; S.slapRope = ps.rope;
    var ok = P.air && P.h >= needH(P), prev = S.prevPassT == null ? -9 : S.prevPassT;
    S.prevPassT = ps.t;
    if (!ok) { trip(g, ps, P.air ? (P.spin && P.h >= CLR * P.Hj ? 'spin' : P.vy > 0 ? 'late' : 'early') : (P.ts > prev ? 'early' : 'late')); return; }
    ps.ok = true; P.covered = true;
    if (!S.demo) g.fx.spray(PX, GY + 2, ps.dbl ? COL.gold : S.def.col, 8, -PI / 2, 2.4, 140, 260);
    if (ev.passes.every(function (p) { return p.ok; })) clearEvent(g, ev);
    else { if (!S.demo) { g.fx.text(PX + 42, GY - P.h - 70, '1...', COL.gold, 16); sfx('half'); } }
  }
  function clearEvent(g, ev) {
    var P = S.P;
    ev.judged = true; ev.ok = true;
    S.count++; S.total++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
    S.word = ev.word + 1;
    S.pops.push({ t0: S.T, n: S.count, col: ev.kind === 'd' ? COL.gold : P.spin ? COL.pink : '#ffffff' });
    if (S.demo) { if (S.count >= S.def.goal) { S.count = 0; } return; }
    var mult = 1 + S.friends.length;
    var perfect = Math.abs(P.ts - ev.ideal) <= PERF * ev.J;
    var pts = ev.kind === 'd' ? 30 : 10, label = null, col = '#dfe6ff';
    if (perfect) { pts += ev.kind === 'd' ? 15 : 5; S.perfects++; label = 'PERFECT'; col = COL.cyan; }
    if (ev.kind === 'd') { S.doubles++; label = perfect ? 'PERFECT DOUBLE' : 'DOUBLE!'; col = COL.gold; }
    if (P.spin) { pts += 30; S.spins++; label = 'SPIN!'; col = COL.pink; g.fx.burst(PX, GY - P.h - 50, COL.pink, 16, 200, 3); g.fx.shake(2, 0.12); }
    g.addScore(pts * mult);
    S.side = -(S.side || 1);
    g.fx.text(PX + S.side * 96, GY - 150, '+' + pts * mult, col, label ? 20 : 16);
    if (label) g.fx.text(PX + S.side * 96, GY - 128, label, col, 13);
    if (perfect || ev.kind === 'd' || P.spin) g.fx.ring(PX, GY - P.h - 40, col, 46, 0.35);
    sing(ev);
    S.beatPulse = 1;
    if (S.def.friendsOn && S.streak % 8 === 0 && S.friends.length < FRIENDS.length) addFriend(g);
    if (S.streak === 25 && S.hearts < MAXH && !S.healed) { S.hearts++; S.healed = true; S.msgs.push({ t: S.T, text: '+1 HEART  (25 in a row)', col: COL.red, dur: 1.6 }); sfx('heart'); }
    if (S.count >= S.def.goal) stageClear(g);
  }
  function addFriend(g) {
    var f = FRIENDS[S.friends.length];
    S.friends.push({ d: f, slot: S.friends.length, t0: S.T });
    S.msgs.push({ t: S.T, text: f.name.toUpperCase() + ' JUMPS IN!  x' + (1 + S.friends.length), col: f.shirt, dur: 1.8 });
    sfx('friend');
    g.fx.burst(S.friends.length === 1 ? PX - 74 : PX + 74, GY - 40, f.shirt, 18, 200, 3);
  }
  function trip(g, ps, why) {
    var P = S.P;
    ps.ev.judged = true;
    P.air = false; P.h = 0; P.vy = 0; P.spin = false; P.buf = null; S.pendingBuf = null;
    S.sitT = S.T; S.trip = { t: S.T, why: why };
    S.streak = 0;
    if (S.demo) { cancelFuture(); restart(S.T + 1.2); return; }
    var free = S.stage === 0 && !S.freeUsed;
    if (free) S.freeUsed = true; else S.hearts--;
    g.fx.shake(free ? 5 : 9, 0.35); g.fx.flash(COL.red, 0.25); g.fx.burst(PX, GY - 6, COL.red, 22, 240, 3.2);
    sfx('trip'); g.buzz(60);
    var text = why === 'spin' ? 'SPUN OUT!' : why === 'late' ? 'TOO LATE!' : 'TOO EARLY!';
    S.msgs.push({ t: S.T, text: text, col: COL.red, dur: 1.5 });
    if (S.friends.length) {
      var f = S.friends.pop();
      S.leaving.push({ d: f.d, slot: f.slot, t0: S.T });
      S.msgs.push({ t: S.T + 0.5, text: f.d.name.toUpperCase() + ' RAN OFF', col: '#9aa3c7', dur: 1.4 });
    }
    cancelFuture();
    if (S.hearts <= 0) { S.dead = true; S.deadT = 0; return; }
    S.msgs.push({ t: S.T + 0.6, text: free ? 'FREE TRY ON THE FIRST SONG' : S.hearts === 1 ? 'LAST HEART' : S.hearts + ' HEARTS LEFT', col: free ? COL.cyan : '#ffd0d8', dur: free ? 1.8 : 1.3 });
    restart(S.T + 2.5);
  }
  function stageClear(g) {
    cancelFuture();
    S.gen.done = true;
    var bonus = 100 * Math.min(S.stage + 1, 12) + 25 * S.hearts;
    var champ = S.stage === FINAL;
    if (champ) bonus += 1000;
    g.addScore(bonus * 1);
    S.hearts = Math.min(MAXH, S.hearts + 1);
    S.banner = { t0: S.T + 0.35, dur: champ ? 4.4 : 2.2, kind: champ ? 'champ' : 'clear', bonus: bonus };
    if (champ) { S.champT = S.T; S.cheer = 1; sfx('champ'); g.fx.flash(COL.gold, 0.35); }
    else sfx('clear');
    for (var i = 0; i < 4; i++) g.fx.burst(60 + i * 93, 180 + (i % 2) * 60, [COL.gold, COL.pink, COL.cyan, COL.green][i], 22, 260, 3);
    S.nextStageAt = S.T + (champ ? 4.9 : 2.6);
  }

  /* ---------- sound ---------- */
  function midiF(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  function makeMelody(i) {
    var r = TA.rng(i * 131 + 17), m = [], p = 4;
    for (var k = 0; k < 16; k++) { p = C(p + r.int(-2, 2), 1, 8); if (k % 4 === 3 && r() < 0.5) p = 4; m.push(p); }
    m[15] = 5; return m;
  }
  function sing(ev) {
    if (S.demo) return;
    var key = S.def.key, p = S.melody[ev.word % 16], f = midiF(key + 12 + PENT[p]);
    TA.tone({ f: f, d: 0.16, type: 'square', v: 0.05 });
    TA.tone({ f: f, d: 0.24, type: 'triangle', v: 0.11 });
    if (ev.kind === 'd') TA.tone({ f: f * 1.5, d: 0.2, type: 'triangle', v: 0.08, at: 0.06 });
    if (S.P.spin) TA.tone({ f: f * 2, f2: f * 3, d: 0.18, type: 'sine', v: 0.06, at: 0.04 });
  }
  function sfx(n) {
    if (S && S.demo) return;
    switch (n) {
      case 'jump': TA.tone({ f: 330, f2: 560, d: 0.08, type: 'triangle', v: 0.09 }); break;
      case 'kick': TA.tone({ f: 420, f2: 1100, d: 0.14, type: 'triangle', v: 0.14 }); TA.tone({ noise: true, f: 900, f2: 3500, d: 0.1, v: 0.06, hp: true }); break;
      case 'land': TA.tone({ noise: true, f: 420, f2: 140, d: 0.05, v: 0.07 }); break;
      case 'spin': TA.tone({ noise: true, f: 500, f2: 3000, d: 0.2, v: 0.08, hp: true }); TA.tone({ f: 600, f2: 1300, d: 0.18, type: 'sine', v: 0.06 }); break;
      case 'half': TA.tone({ f: 990, d: 0.05, type: 'square', v: 0.05 }); break;
      case 'trip': TA.sfx('hurt'); TA.tone({ f: 260, f2: 70, d: 0.35, type: 'square', v: 0.07, at: 0.05 }); break;
      case 'friend': TA.sfx('power'); break;
      case 'heart': TA.sfx('coin', 5); break;
      case 'clear': TA.sfx('win'); TA.tone({ noise: true, f: 3000, f2: 800, d: 0.8, v: 0.06, at: 0.1 }); break;
      case 'champ': TA.sfx('win'); [0, 4, 7, 12, 16].forEach(function (s, i) { TA.tone({ f: midiF(62 + s), d: 0.4, type: 'square', v: 0.07, at: 0.4 + i * 0.12 }); TA.tone({ f: midiF(74 + s), d: 0.5, type: 'triangle', v: 0.08, at: 0.4 + i * 0.12 }); });
        TA.tone({ noise: true, f: 2500, f2: 600, d: 2.2, v: 0.12, at: 0.2 }); break;
    }
  }
  /* the band: drums and bass on the beat grid, rope slaps on every pass */
  function schedule() {
    if (S.demo) return;
    var ac = null;
    try { ac = TA.isMuted() ? null : TA.audioContext(); } catch (e) { ac = null; }
    if (!ac) { for (var z = 0; z < S.beats.length; z++) if (S.beats[z].t <= S.T + 0.12) S.beats[z].snd = true; return; }
    var raw = ac.currentTime - S.T;
    if (S.aoff == null || Math.abs(raw - S.aoff) > 0.06) S.aoff = raw; else S.aoff += (raw - S.aoff) * 0.03;
    var look = S.T + 0.12, i, at;
    for (i = 0; i < S.beats.length; i++) {
      var b = S.beats[i];
      if (b.snd || b.t > look) continue;
      b.snd = true;
      at = b.t + S.aoff - ac.currentTime;
      if (at < -0.02) continue;
      playBeat(b, Math.max(0, at));
    }
    for (var r = 0; r < 2; r++) {
      var ps = S.ropes[r].passes;
      for (i = 0; i < ps.length; i++) {
        var p = ps[i];
        if (p.snd || p.t > look) continue;
        p.snd = true;
        at = p.t + S.aoff - ac.currentTime;
        if (at < -0.02) continue;
        at = Math.max(0, at);
        TA.tone({ noise: true, f: p.dbl ? 5200 : 3800, hp: true, d: 0.045, v: 0.13, at: at });
        TA.tone({ noise: true, f: 700, f2: 200, d: 0.05, v: 0.07, at: at });
      }
    }
  }
  function playBeat(b, at) {
    if (b.count) {
      TA.tone({ f: b.n === 2 ? 1320 : 990, d: 0.05, type: 'square', v: 0.07, at: at });
      TA.tone({ f: 165, f2: 50, d: 0.12, type: 'sine', v: 0.3, at: at });
      return;
    }
    var n = b.n, bar = Math.floor(n / 4), st = n % 4, s = b.s, key = S.def.key;
    var ch = S.def.prog[bar % 4], root = key - 12 + ch[0];
    TA.tone({ f: 150, f2: 45, d: 0.18, type: 'sine', v: st === 0 ? 0.5 : 0.32, at: at });
    if (st === 1 || st === 3) {
      TA.tone({ noise: true, f: 1500, hp: true, d: 0.12, v: 0.13, at: at });
      TA.tone({ noise: true, f: 2400, hp: true, d: 0.04, v: 0.06, at: at + 0.012 });
    }
    TA.tone({ noise: true, f: 8000, hp: true, d: 0.03, v: 0.05, at: at + s / 2 });
    if (S.stage >= 1 && !b.dd) TA.tone({ noise: true, f: 9500, hp: true, d: 0.02, v: 0.025, at: at + s * 0.25 });
    TA.tone({ f: midiF(root), d: s * 0.42, type: 'triangle', v: 0.24, at: at });
    TA.tone({ f: midiF(root + (st % 2 ? 12 : 7)), d: s * 0.3, type: 'triangle', v: 0.12, at: at + s / 2 });
    if (st === 0) {
      var third = ch[1] ? 3 : 4;
      [0, third, 7].forEach(function (iv) { TA.tone({ f: midiF(root + 24 + iv), d: s * 1.6, type: 'sine', v: 0.035, at: at }); });
    }
    if (S.crowd && st === 0 && bar % 2 === 0) TA.tone({ noise: true, f: 1800, f2: 900, d: s * 1.5, v: 0.04, at: at });
  }

  /* ---------- per-frame upkeep ---------- */
  function upkeep(g, dt) {
    var i;
    for (i = S.events.length - 1; i >= 0; i--) if (S.events[i].judged && S.events[i].t < S.T - 3) S.events.splice(i, 1);
    for (var r = 0; r < 2; r++) {
      var R = S.ropes[r], ps = R.passes;
      while (ps.length > 2 && ps[1].t < S.T - 2) ps.shift();
      var st = ropeState(r, S.T), want = r === 0 ? 1 : (st.turning || (st.lastT != null && S.T - st.lastT < 0.45) ? 1 : 0);
      R.alpha += (want - R.alpha) * C(dt * (want ? 6 : 3), 0, 1);
    }
    S.beats = S.beats.filter(function (b) { return b.t > S.T - 2; });
    S.msgs = S.msgs.filter(function (m) { return S.T < m.t + m.dur; });
    S.pops = S.pops.filter(function (p) { return S.T < p.t0 + 0.9; });
    S.leaving = S.leaving.filter(function (f) { return S.T < f.t0 + 1.6; });
    S.beatPulse = Math.max(0, S.beatPulse - dt * 3);
    S.cheer = Math.max(0, S.cheer - dt * 0.25);
    if (S.pendingBuf != null && S.T >= S.P.lock && !S.P.air) { var b = S.pendingBuf; S.pendingBuf = null; jump(b); }
    if (S.trip && S.T > S.standT + 0.1) S.trip = null;
  }
  function update(g, dt, raw) {
    if (!S) return;
    anim += raw;
    if (S.dead) {
      S.deadT += raw; S.T += raw;
      upkeep(g, raw);
      if (S.deadT > 1.6) finish(g);
      return;
    }
    if (S.nextStageAt && S.T >= S.nextStageAt) startStage(g, S.stage + 1, false);
    S.def.spinsOn = spinsOn(); S.def.friendsOn = friendsOn();
    genUntil(S.T + raw + 2.2);
    advance(g, raw);
    S.lastNow = performance.now();
    if (!S.dead) { genUntil(S.T + 2.2); schedule(); }
    upkeep(g, raw);
  }
  function spinsOn() { return S.stage >= 2; }
  function friendsOn() { return S.stage >= 4; }
  function finish(g) {
    var name = S.def.encore ? S.def.name : 'Stage ' + (S.stage + 1) + ': ' + S.def.name;
    var champ = S.stage > FINAL;
    var msg = champ ? 'Champion of the block! You tripped in ' + S.def.name + ' at ' + S.count + ' of ' + S.def.goal + '.'
      : 'Tripped in ' + name + ' at ' + S.count + ' of ' + S.def.goal + ' jumps.';
    g.over({
      title: champ ? 'Champion!' : 'Tripped up!', message: msg,
      stats: [['Stage', S.def.encore ? 'E' + S.def.encore : String(S.stage + 1)], ['Jumps', String(S.total)], ['Best streak', String(S.bestStreak)], ['Spins', String(S.spins)], ['Doubles', String(S.doubles)]]
    });
  }

  /* demo on the start screen: a perfect little bot, no sound */
  function demoInput() {
    var ev = target();
    if (!ev) return;
    var P = S.P;
    if (!S.demoPlan || S.demoPlan.id !== ev.id) S.demoPlan = { id: ev.id, tap: false, kick: ev.kind !== 'd' };
    if (!S.demoPlan.tap && S.T >= ev.ideal) { S.demoPlan.tap = true; S.q.push({ t: S.T, d: 1, src: 'demo' }); S.q.push({ t: S.T, d: 0, src: 'demo' }); }
    else if (S.demoPlan.tap && !S.demoPlan.kick && S.T >= ev.kickIdeal && P.air) { S.demoPlan.kick = true; S.q.push({ t: S.T, d: 1, src: 'demo' }); S.q.push({ t: S.T, d: 0, src: 'demo' }); }
  }

  /* ---------- rope geometry ---------- */
  function ropeState(r, t) {
    var ps = S.ropes[r].passes, lastT = null, nx = null;
    for (var i = 0; i < ps.length; i++) { if (ps[i].t <= t) lastT = ps[i].t; else { nx = ps[i]; break; } }
    if (nx && t >= nx.t - nx.rev) return { ph: PI + TAU * (t - (nx.t - nx.rev)) / nx.rev, turning: true, lastT: lastT, nx: nx, rev: nx.rev };
    return { ph: PI, turning: false, lastT: lastT, nx: nx, rev: 1 };
  }
  function handPos(side, ph, rest) {
    var x = side < 0 ? TLX : TRX, k = rest ? 0.2 : 1;
    return { x: x + Math.sin(ph) * 5 * k * side * -1, y: HANDY - Math.cos(ph) * 9 * k + (rest ? 8 : 0) };
  }
  function ropePoints(ph, hl, hr, sway) {
    var c = Math.cos(ph), mid = c > 0 ? -c * ROPE_UP : -c * ROPE_DN;
    var cx = (hl.x + hr.x) / 2 + (sway || 0), cy = (hl.y + hr.y) / 2 + 2 * mid, pts = [];
    for (var i = 0; i <= 26; i++) {
      var u = i / 26, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u;
      var x = a * hl.x + b * cx + d * hr.x, y = a * hl.y + b * cy + d * hr.y;
      if (y > GY + 1) y = GY + 1;
      pts.push(x, y);
    }
    return pts;
  }

  /* ---------- drawing ---------- */
  var BG = null;
  function makeBg() {
    var r = TA.rng(4242), stars = [], b1 = [], b2 = [], chalk = [];
    for (var i = 0; i < 70; i++) stars.push({ x: r() * W, y: r() * 330, s: r() * 1.4 + 0.3, p: r() * TAU });
    var x = -10;
    while (x < W + 10) { var w = r.int(30, 60), h = r.int(60, 150); b1.push({ x: x, w: w, h: h, win: winList(r, w, h) }); x += w + r.int(2, 8); }
    x = -20;
    while (x < W + 10) { var w2 = r.int(40, 80), h2 = r.int(110, 220); b2.push({ x: x, w: w2, h: h2, win: winList(r, w2, h2) }); x += w2 + r.int(6, 20); }
    BG = { stars: stars, b1: b1, b2: b2 };
  }
  function winList(r, w, h) {
    var out = [];
    for (var yy = 10; yy < h - 8; yy += 14) for (var xx = 6; xx < w - 6; xx += 11) if (r() < 0.32) out.push({ x: xx, y: yy, c: r.pick([COL.gold, COL.pink, COL.cyan, '#ffe9b0']), p: r() * TAU, f: r() < 0.15 });
    return out;
  }
  function draw(g, ctx) {
    if (!BG) makeBg();
    if (!S) return;
    var t = S.T, accent = S.def.col;
    /* sky */
    var gr = ctx.createLinearGradient(0, 0, 0, GY);
    gr.addColorStop(0, '#05060d'); gr.addColorStop(0.55, '#0d1022'); gr.addColorStop(1, '#1a1438');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    var i, s;
    for (i = 0; i < BG.stars.length; i++) {
      s = BG.stars[i];
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(anim * 1.3 + s.p);
      ctx.fillStyle = '#dfe9ff'; ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    /* moon */
    TA.glow(ctx, 318, 118, 90, '#7f8cff', 0.22);
    ctx.fillStyle = '#e8ecff'; ctx.beginPath(); ctx.arc(318, 118, 30, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0d1022'; ctx.beginPath(); ctx.arc(330, 110, 27, 0, TAU); ctx.fill();
    /* skyline, two layers */
    drawCity(ctx, BG.b2, GY - 118, '#0e1124', 0.55, 0);
    drawCity(ctx, BG.b1, GY - 72, '#121530', 0.9, 1);
    /* fence */
    ctx.save();
    ctx.strokeStyle = 'rgba(139,92,246,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var fx = -40; fx < W + 40; fx += 16) { ctx.moveTo(fx, GY - 96); ctx.lineTo(fx + 40, GY - 18); ctx.moveTo(fx + 40, GY - 96); ctx.lineTo(fx, GY - 18); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GY - 96); ctx.lineTo(W, GY - 96); ctx.stroke();
    ctx.restore();
    /* crowd on the championship and encores */
    if (S.crowd) drawCrowd(ctx, t);
    /* lamps */
    drawLamp(ctx, 16, GY, t); drawLamp(ctx, W - 16, GY, t);
    /* ground */
    var gg = ctx.createLinearGradient(0, GY, 0, H);
    gg.addColorStop(0, '#171a33'); gg.addColorStop(1, '#0a0c18');
    ctx.fillStyle = gg; ctx.fillRect(0, GY - 2, W, H - GY + 2);
    ctx.strokeStyle = hexA(accent, 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GY); ctx.lineTo(W, GY); ctx.stroke();
    drawChalk(ctx);
    /* spotlight under the jumper */
    var pulse = beatPulse();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var sp = ctx.createRadialGradient(PX, GY + 4, 4, PX, GY + 4, 130);
    sp.addColorStop(0, hexA(accent, 0.22 + 0.12 * pulse)); sp.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sp; ctx.beginPath(); ctx.ellipse(PX, GY + 4, 150, 30, 0, 0, TAU); ctx.fill();
    ctx.restore();

    /* ropes and people, back to front */
    var ra = ropeState(0, t), rb = ropeState(1, t);
    var two = S.ropes[1].alpha > 0.02;
    var hlA = handPos(-1, ra.ph, !ra.turning), hrA = handPos(1, ra.ph, !ra.turning);
    var hlB = handPos(-1, rb.ph, !rb.turning), hrB = handPos(1, rb.ph, !rb.turning);
    if (two) { hlB.y -= 0; hrB.y -= 0; hlA.x -= 3; hrA.x += 3; hlB.x += 4; hrB.x -= 4; }
    var colA = ropeColor(0), colB = ropeColor(1);
    var back = [], front = [];
    (Math.sin(ra.ph) > 0 ? front : back).push({ r: 0, st: ra, hl: hlA, hr: hrA, col: colA });
    if (two) (Math.sin(rb.ph) > 0 ? front : back).push({ r: 1, st: rb, hl: hlB, hr: hrB, col: colB });
    for (i = 0; i < back.length; i++) drawRope(ctx, back[i], false);
    /* turners */
    drawTurner(ctx, -1, hlA, two ? hlB : null, t);
    drawTurner(ctx, 1, hrA, two ? hrB : null, t);
    /* friends behind-ish, then the jumper */
    drawFriends(ctx, t);
    drawJumper(ctx, t);
    for (i = 0; i < front.length; i++) drawRope(ctx, front[i], true);
    /* the approach ring: closes on the moment to tap */
    drawApproach(ctx, t);
  }
  function ropeColor(r) {
    var st = ropeState(r, S.T), ps = S.ropes[r].passes, i = st.nx ? ps.indexOf(st.nx) : -1;
    if (i >= 0 && (ps[i].dbl || (ps[i + 1] && ps[i + 1].dbl && ps[i + 1].t - S.T < 0.9))) return COL.gold;
    return r === 0 ? (S.def.col === COL.gold ? '#ffe9b0' : S.def.col) : COL.pink;
  }
  function drawRope(ctx, o, isFront) {
    var R = S.ropes[o.r], pts, i;
    var sway = Math.sin(anim * 2 + o.r) * 2;
    if (!o.st.turning) {
      var since = o.st.lastT != null ? S.T - o.st.lastT : 9;
      sway += Math.sin(since * 14) * Math.exp(-since * 3) * 14;
    }
    pts = ropePoints(o.st.ph, o.hl, o.hr, sway);
    ctx.save();
    ctx.globalAlpha = R.alpha * (isFront ? 1 : 0.55);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* speed ghost */
    if (o.st.turning && o.st.rev < 0.9) {
      var gpts = ropePoints(o.st.ph - 0.5, o.hl, o.hr, sway);
      ctx.globalAlpha = R.alpha * 0.18;
      ctx.strokeStyle = o.col; ctx.lineWidth = 6;
      poly(ctx, gpts); ctx.stroke();
      ctx.globalAlpha = R.alpha * (isFront ? 1 : 0.55);
    }
    ctx.strokeStyle = hexA(o.col, 0.25); ctx.lineWidth = isFront ? 10 : 6; poly(ctx, pts); ctx.stroke();
    ctx.strokeStyle = o.col; ctx.lineWidth = isFront ? 3.6 : 2.4; poly(ctx, pts); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; poly(ctx, pts); ctx.stroke();
    ctx.restore();
  }
  function poly(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); }
  function beatPulse() {
    var best = 9;
    for (var i = 0; i < S.beats.length; i++) { var d = S.T - S.beats[i].t; if (d >= 0 && d < best) best = d; }
    return Math.exp(-best * 7);
  }
  function drawCity(ctx, list, base, col, wa, layer) {
    for (var i = 0; i < list.length; i++) {
      var b = list[i], y = base - b.h;
      ctx.fillStyle = col; ctx.fillRect(b.x, y, b.w, b.h + 120);
      ctx.strokeStyle = layer ? 'rgba(77,141,255,0.18)' : 'rgba(139,92,246,0.12)'; ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, y + 0.5, b.w - 1, b.h);
      for (var k = 0; k < b.win.length; k++) {
        var w = b.win[k], on = w.f ? (Math.sin(anim * 0.7 + w.p) > 0.2) : true;
        if (!on) continue;
        ctx.globalAlpha = wa * (0.55 + 0.25 * Math.sin(anim * 0.5 + w.p));
        ctx.fillStyle = w.c; ctx.fillRect(b.x + w.x, y + w.y, 5, 6);
      }
      ctx.globalAlpha = 1;
    }
  }
  function drawLamp(ctx, x, gy, t) {
    var pulse = beatPulse();
    ctx.strokeStyle = '#2a2f55'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy - 210); ctx.stroke();
    ctx.fillStyle = '#ffe7a8'; ctx.beginPath(); ctx.arc(x, gy - 212, 6, 0, TAU); ctx.fill();
    TA.glow(ctx, x, gy - 212, 46 + 8 * pulse, COL.gold, 0.45);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.06 + 0.04 * pulse;
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(x - 5, gy - 210); ctx.lineTo(x + (x < W / 2 ? 120 : -120), gy); ctx.lineTo(x + (x < W / 2 ? -30 : 30), gy); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawChalk(ctx) {
    ctx.save();
    ctx.lineWidth = 2; ctx.globalAlpha = 0.28;
    /* hopscotch */
    ctx.strokeStyle = COL.pink;
    var hx = 26, hy = GY + 30;
    for (var i = 0; i < 4; i++) ctx.strokeRect(hx + i * 22, hy + (i % 2) * 2, 20, 18);
    TA.text(ctx, '1 2 3 4', hx + 42, hy + 30, 10, COL.pink, 'center', '700');
    /* star and heart */
    ctx.strokeStyle = COL.gold; star(ctx, W - 50, GY + 44, 13); ctx.stroke();
    ctx.strokeStyle = COL.cyan; ctx.beginPath(); ctx.arc(W - 96, GY + 30, 9, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }
  function drawCrowd(ctx, t) {
    var pulse = beatPulse(), cols = [COL.violet, COL.blue, COL.pink, COL.green, COL.gold, COL.cyan];
    for (var i = 0; i < 16; i++) {
      var x = 10 + i * 25.5, bob = Math.max(0, Math.sin(anim * 8 + i * 1.7)) * (3 + 6 * S.cheer) + pulse * 2 * ((i % 2) ? 1 : 0);
      var y = GY - 98 - bob;
      ctx.fillStyle = '#1b1f3d'; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
      ctx.fillRect(x - 9, y + 6, 18, 14);
      ctx.strokeStyle = hexA(cols[i % 6], 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
      if ((i + Math.floor(anim * 2)) % 5 === 0 || S.cheer > 0.3) { ctx.beginPath(); ctx.moveTo(x - 6, y + 8); ctx.lineTo(x - 11, y - 8 - bob); ctx.moveTo(x + 6, y + 8); ctx.lineTo(x + 11, y - 8 - bob); ctx.stroke(); }
    }
    /* bunting */
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 250); ctx.quadraticCurveTo(W / 2, 290, W, 250); ctx.stroke();
    for (var k = 0; k < 14; k++) {
      var u = (k + 0.5) / 14, bx = u * W, by = (1 - u) * (1 - u) * 250 + 2 * u * (1 - u) * 290 + u * u * 250;
      ctx.fillStyle = hexA(cols[k % 6], 0.7);
      ctx.beginPath(); ctx.moveTo(bx - 8, by); ctx.lineTo(bx + 8, by); ctx.lineTo(bx, by + 14 + Math.sin(anim * 3 + k) * 2); ctx.closePath(); ctx.fill();
    }
  }
  function drawApproach(ctx, t) {
    var ev = target(), P = S.P;
    if (!ev || S.dead) return;
    var lead = ev.ideal - t;
    if (lead > 0.9 || lead < -0.15) return;
    var col = ev.kind === 'd' ? COL.gold : S.def.col;
    var k = C(lead / 0.9, 0, 1), rx = 22 + 70 * k, a = (1 - k) * 0.9;
    if (P.air && lead < 0) return;
    ctx.save();
    ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(PX, GY + 3, rx, rx * 0.24, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.35; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(PX, GY + 3, 22, 5.5, 0, 0, TAU); ctx.stroke();
    if (ev.kind === 'd') { ctx.globalAlpha = Math.min(1, a + 0.3); TA.text(ctx, 'TAP TAP', PX, GY + 26, 13, COL.gold); }
    ctx.restore();
  }

  /* people */
  function drawKid(ctx, x, fy, o) {
    var sc = o.scale || 1, h = o.h || 0, tuck = o.tuck || 0, y = fy - h;
    ctx.save();
    /* shadow */
    ctx.globalAlpha = 0.45 * C(1 - h / 140, 0.25, 1);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, fy + 2, 18 * sc * C(1 - h / 160, 0.5, 1), 4.5 * sc, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.translate(x, y); ctx.scale(sc, sc);
    var sx = 1;
    if (o.spin) { sx = Math.cos(o.spin); if (Math.abs(sx) < 0.5) sx = sx < 0 ? -0.5 : 0.5; }
    var face = o.face || 1;
    if (sx < 0) face = -face;
    ctx.scale(Math.abs(sx) * (o.flip || 1), 1);
    var sit = o.sit || 0;
    var hipY = -34 + tuck * 10 + sit * 24, shY = hipY - 32, headY = shY - 15;
    /* legs */
    ctx.strokeStyle = o.pants || '#2a2f55'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var kneeOut = 6 + tuck * 8, footY = -tuck * 4 + (o.run ? 0 : 0);
    for (var L = -1; L <= 1; L += 2) {
      var step = o.run ? Math.sin(o.run + (L > 0 ? PI : 0)) * 8 : 0;
      ctx.beginPath(); ctx.moveTo(L * 5, hipY);
      if (sit) { ctx.lineTo(L * 12 + 10, -6); ctx.lineTo(L * 6 + 20, -2); }
      else { ctx.lineTo(L * kneeOut + step * 0.5, hipY + 16 - tuck * 4); ctx.lineTo(L * 5 + step, footY - 2); }
      ctx.stroke();
      ctx.fillStyle = o.shoe || COL.pink;
      var fxp = sit ? L * 6 + 22 : L * 5 + step;
      ctx.beginPath(); ctx.ellipse(fxp + 3 * face, sit ? -2 : footY - 1, 6, 3.6, 0, 0, TAU); ctx.fill();
    }
    /* body */
    ctx.fillStyle = o.shirt; TA.rrect(ctx, -13, shY, 26, hipY - shY + 4, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-13, hipY - 6, 26, 6);
    /* arms */
    ctx.strokeStyle = o.shirt; ctx.lineWidth = 6;
    var arms = o.arms || [[-18, shY + 22], [18, shY + 22]];
    for (var A = 0; A < 2; A++) {
      var side = A ? 1 : -1, hx = arms[A][0], hy = arms[A][1];
      ctx.beginPath(); ctx.moveTo(side * 10, shY + 5); ctx.quadraticCurveTo(side * 16, (shY + 5 + hy) / 2, hx, hy); ctx.stroke();
      ctx.fillStyle = o.skin; ctx.beginPath(); ctx.arc(hx, hy, 3.6, 0, TAU); ctx.fill();
    }
    /* head */
    ctx.fillStyle = o.skin; ctx.beginPath(); ctx.arc(0, headY, 13, 0, TAU); ctx.fill();
    hair(ctx, o, headY, face);
    /* face */
    if (Math.abs(sx) > 0.35 || !o.spin) {
      var ex = 4.5 * face + 1.5 * face;
      ctx.fillStyle = '#141020';
      var blink = (Math.sin(anim * 1.7 + (o.seed || 0)) > 0.985) ? 0.6 : 2.2;
      ctx.fillRect(ex - 5.5 - 1, headY - 2, 2.4, blink); ctx.fillRect(ex + 1, headY - 2, 2.4, blink);
      ctx.strokeStyle = '#141020'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (o.ouch) { ctx.arc(ex - 2, headY + 7, 2.6, 0, TAU); }
      else ctx.arc(ex - 2, headY + 3.5, o.grin ? 4 : 3, 0.15 * PI, 0.85 * PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(244,114,182,0.35)'; ctx.beginPath(); ctx.arc(ex - 9, headY + 4, 2.2, 0, TAU); ctx.arc(ex + 5, headY + 4, 2.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function hair(ctx, o, hy, face) {
    ctx.fillStyle = o.hair;
    var st = o.style || 0;
    ctx.beginPath(); ctx.arc(0, hy - 3, 13.5, PI, TAU); ctx.fill();
    if (st === 0) { /* ponytail that bounces */
      var b = Math.sin(anim * 9) * 3 + (o.h ? -o.h * 0.05 : 0);
      ctx.beginPath(); ctx.ellipse(-12 * face, hy - 4 + b, 5, 9, 0.5 * face, 0, TAU); ctx.fill();
      ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(-9 * face, hy - 9, 2.5, 0, TAU); ctx.fill();
    } else if (st === 1) { /* cap */
      ctx.fillStyle = o.cap || COL.gold; ctx.beginPath(); ctx.arc(0, hy - 4, 13.5, PI, TAU); ctx.fill();
      ctx.fillRect(face > 0 ? 0 : -18, hy - 6, 18, 3.5);
    } else if (st === 2) { /* puffs */
      ctx.beginPath(); ctx.arc(-11, hy - 11, 7, 0, TAU); ctx.arc(11, hy - 11, 7, 0, TAU); ctx.fill();
    } else { /* spiky */
      ctx.beginPath(); for (var i = -2; i <= 2; i++) { ctx.moveTo(i * 5 - 3, hy - 12); ctx.lineTo(i * 5, hy - 20 - Math.abs(i) * -1); ctx.lineTo(i * 5 + 3, hy - 12); } ctx.fill();
    }
  }
  function drawTurner(ctx, side, hand, hand2, t) {
    var x = side < 0 ? 30 : W - 30;
    var shirt = side < 0 ? COL.violet : COL.pink;
    var bob = Math.sin(anim * 3 + side) * 1.2 + beatPulse() * 1.5;
    var hx1 = (hand.x - x), hy1 = hand.y - (GY - bob);
    var arms = side < 0 ? [[hx1 - 26, hy1 + 6], [hx1, hy1]] : [[hx1, hy1], [hx1 + 26, hy1 + 6]];
    if (hand2) { var hx2 = hand2.x - x, hy2 = hand2.y - (GY - bob); if (side < 0) arms[0] = [hx2, hy2]; else arms[1] = [hx2, hy2]; }
    drawKid(ctx, x, GY - bob, { shirt: shirt, skin: side < 0 ? '#8d5524' : '#e0ac69', hair: side < 0 ? '#120c1c' : '#3a2416', style: side < 0 ? 1 : 3, cap: COL.cyan, shoe: side < 0 ? COL.cyan : COL.gold, face: -side, arms: arms, scale: 1, grin: S.cheer > 0.2, seed: side * 3 });
  }
  function hopH(ev, t) {
    /* a perfect friend's hop for one beat: peaks on the pass */
    var J = ev.J, Hj = HJ_K * J * 0.85;
    if (ev.kind === 'd') {
      var a = ev.passes[0].t - J * 0.45, b = ev.passes[1].t + J * 0.45;
      if (t < a || t > b) return 0;
      var u = (t - a) / (b - a); return 4 * Hj * 1.5 * u * (1 - u);
    }
    var u2 = (t - (ev.t - J / 2)) / J;
    if (u2 < 0 || u2 > 1) return 0;
    return 4 * Hj * u2 * (1 - u2);
  }
  function friendH(t) {
    var h = 0;
    for (var i = 0; i < S.events.length; i++) { var e = S.events[i]; if (Math.abs(e.t - t) < 1) h = Math.max(h, hopH(e, t)); }
    return h;
  }
  function drawFriends(ctx, t) {
    var h = (S.trip ? 0 : friendH(t)), i, f, x;
    for (i = 0; i < S.friends.length; i++) {
      f = S.friends[i];
      var k = C((t - f.t0) / 0.5, 0, 1), home = f.slot === 0 ? PX - 74 : PX + 74, from = f.slot === 0 ? -30 : W + 30;
      x = from + (home - from) * TA.ease(k);
      drawKid(ctx, x, GY, { shirt: f.d.shirt, skin: f.d.skin, hair: f.d.hair, style: f.d.style, shoe: f.d.shoe, h: k < 1 ? 0 : h, tuck: k < 1 ? 0 : C(h / 40, 0, 1) * 0.6, scale: 0.9, face: f.slot === 0 ? 1 : -1, run: k < 1 ? anim * 18 : 0, arms: h > 4 ? [[-20, -70], [20, -70]] : null, grin: true, seed: i + 7 });
    }
    for (i = 0; i < S.leaving.length; i++) {
      f = S.leaving[i];
      var k2 = C((t - f.t0) / 1.4, 0, 1), start = f.slot === 0 ? PX - 74 : PX + 74, to = f.slot === 0 ? -40 : W + 40;
      x = start + (to - start) * k2 * k2;
      drawKid(ctx, x, GY, { shirt: f.d.shirt, skin: f.d.skin, hair: f.d.hair, style: f.d.style, shoe: f.d.shoe, scale: 0.9, face: f.slot === 0 ? -1 : 1, run: anim * 20, alpha: 1 - k2 * 0.5, ouch: true, seed: i });
    }
  }
  function drawJumper(ctx, t) {
    var P = S.P, h = P.h, sit = 0, ouch = false;
    if (S.trip || S.dead) { sit = 1; ouch = true; }
    var tuck = P.air ? C(h / (P.Hj || 60), 0, 1) * 0.8 : 0;
    var wob = (t - P.wobT < LOCK + 0.05) ? Math.sin((t - P.wobT) * 40) * 0.6 : 0;
    var arms;
    if (sit) arms = [[-20, -26], [20, -26]];
    else if (P.air) { var up = C(h / 30, 0, 1); arms = [[-22, -50 - up * 26], [22, -50 - up * 26]]; }
    else if (wob) arms = [[-24, -64 + wob * 20], [24, -64 - wob * 20]];
    else { var sw = Math.sin(anim * 5) * 3; arms = [[-19, -44 + sw], [19, -44 - sw]]; }
    if (P.spin) {
      TA.glow(ctx, PX, GY - h - 45, 60, COL.pink, 0.35);
      ctx.save(); ctx.strokeStyle = COL.pink; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (var k = 0; k < 3; k++) {
        var a0 = P.spinA * 1.0 + k * 2.1, yy = GY - h - 20 - k * 26;
        ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.ellipse(PX, yy, 30, 7, 0, a0, a0 + 1.6); ctx.stroke();
      }
      ctx.restore();
    }
    if (P.air && P.kicked) TA.glow(ctx, PX, GY - h - 30, 50, COL.gold, 0.3);
    drawKid(ctx, PX + wob * 3, GY, { shirt: COL.cyan, skin: '#f1c27d', hair: '#2a1530', style: 0, shoe: COL.pink, pants: '#262b52', h: h, tuck: tuck, spin: P.spin ? P.spinA : 0, arms: arms, sit: sit, ouch: ouch, grin: S.streak >= 8, scale: 1.08, seed: 1 });
  }

  /* ---------- HUD ---------- */
  function drawTop(g, ctx) {
    if (!S) return;
    var t = S.T, i;
    /* top bar */
    ctx.fillStyle = 'rgba(8,10,18,0.62)'; TA.rrect(ctx, 10, 10, W - 20, 64, 14); ctx.fill();
    ctx.strokeStyle = hexA(S.def.col, 0.35); ctx.lineWidth = 1.5; ctx.stroke();
    var label = S.def.encore ? 'ENCORE ' + S.def.encore : 'STAGE ' + (S.stage + 1) + ' OF ' + STAGES.length;
    TA.text(ctx, label, 24, 27, 11, '#9aa3c7', 'left', '800');
    TA.text(ctx, S.def.name, 24, 45, 17, S.def.col, 'left', '800');
    for (i = 0; i < MAXH; i++) heart(ctx, W - 32 - i * 24, 30, 8.5, i < S.hearts ? COL.red : 'rgba(255,255,255,0.14)', i < S.hearts && S.hearts === 1 ? 1 + 0.12 * Math.sin(anim * 8) : 1);
    /* goal bar */
    var bx = 24, by = 58, bw = W - 48, k = C(S.count / S.def.goal, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, bx, by, bw, 8, 4); ctx.fill();
    if (k > 0) { ctx.fillStyle = S.def.col; TA.rrect(ctx, bx, by, Math.max(8, bw * k), 8, 4); ctx.fill(); TA.glow(ctx, bx + bw * k, by + 4, 16, S.def.col, 0.5); }
    TA.text(ctx, S.count + ' / ' + S.def.goal + ' jumps', W - 24, 45, 13, '#ffffff', 'right', '800');
    /* multiplier + streak */
    var y2 = 88;
    if (S.friends.length) {
      ctx.fillStyle = hexA(COL.green, 0.18); TA.rrect(ctx, 14, y2 - 11, 74, 22, 11); ctx.fill();
      TA.text(ctx, 'x' + (1 + S.friends.length) + ' POINTS', 51, y2, 11, COL.green, 'center', '900');
    }
    if (S.streak >= 3) TA.text(ctx, S.streak + ' in a row', W - 18, y2, 12, S.streak >= 8 ? COL.gold : '#c9d6ff', 'right', '800');
    if (S.def.friendsOn && S.friends.length < FRIENDS.length && S.streak > 0 && !S.dead) {
      var left = 8 - S.streak % 8;
      TA.text(ctx, left + ' more for a friend', W - 18, y2 + 16, 10.5, hexA(COL.green, 0.8), 'right', '700');
    }
    /* count pop above the jumper */
    for (i = 0; i < S.pops.length; i++) {
      var p = S.pops[i], a = t - p.t0, sc = a < 0.1 ? 0.6 + a * 6 : 1.2 - a * 0.25;
      ctx.globalAlpha = C(1 - a / 0.9, 0, 1);
      TA.text(ctx, String(p.n), PX, GY - 128 - S.P.h - a * 30, Math.round(30 * sc), p.col);
      ctx.globalAlpha = 1;
    }
    drawChant(ctx, t);
    drawCountIn(ctx, t);
    /* messages */
    var my = 128;
    for (i = 0; i < S.msgs.length; i++) {
      var m = S.msgs[i], ma = t - m.t;
      if (ma < 0) continue;
      ctx.globalAlpha = C(ma / 0.12, 0, 1) * C((m.dur - ma) / 0.3, 0, 1);
      var ms = 1 + Math.max(0, 0.15 - ma) * 2;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.font = '900 ' + Math.round(20 * ms) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(m.text, W / 2, my); TA.text(ctx, m.text, W / 2, my, Math.round(20 * ms), m.col, 'center', '900');
      ctx.globalAlpha = 1;
      my += 28;
    }
    drawBanner(ctx, t);
    drawCallout(ctx, t);
    if (S.demo) drawDemoHint(ctx);
  }
  function drawChant(ctx, t) {
    var words = S.words, cur = S.word % words.length, y = GY + 76;
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; TA.rrect(ctx, 14, y - 19, W - 28, 38, 12); ctx.fill();
    /* show a window of words around the current one */
    ctx.font = '800 15px system-ui, -apple-system, "Segoe UI", sans-serif';
    var start = Math.max(0, cur - 2), list = [], wsum = 0;
    for (var i = start; i < words.length && wsum < W - 60; i++) { var w = ctx.measureText(words[i] + ' ').width; if (wsum + w > W - 56 && list.length) break; list.push({ s: words[i], w: w, i: i }); wsum += w; }
    var x = W / 2 - wsum / 2;
    for (var k = 0; k < list.length; k++) {
      var it = list[k], done = it.i < cur, now = it.i === cur;
      var col = done ? S.def.col : now ? '#ffffff' : 'rgba(220,228,255,0.38)';
      var bounce = 0;
      if (done && it.i === cur - 1 && S.pops.length) bounce = -Math.max(0, 0.25 - (t - S.pops[S.pops.length - 1].t0)) * 24;
      TA.text(ctx, it.s, x, y + bounce, 15, col, 'left', '800');
      x += it.w;
    }
    TA.text(ctx, '♪', 24, y - 26, 12, hexA(S.def.col, 0.7), 'left', '800');
  }
  function drawCountIn(ctx, t) {
    for (var i = 0; i < S.countIn.length; i++) {
      var c = S.countIn[i], a = t - c.t;
      if (a < 0 || a > c.s * 0.92) continue;
      var big = c.label === 'JUMP!', sc = 1 + Math.max(0, 0.12 - a) * 3;
      ctx.globalAlpha = C(1 - a / (c.s * 0.92), 0, 1) * 0.95;
      TA.text(ctx, c.label, PX, big ? 350 : 362, Math.round((big ? 34 : 54) * sc), big ? COL.gold : '#ffffff');
      ctx.globalAlpha = 1;
    }
  }
  function drawBanner(ctx, t) {
    var b = S.banner;
    if (!b) return;
    var a = t - b.t0;
    if (a < 0 || a > b.dur) return;
    var al = C(a / 0.25, 0, 1) * C((b.dur - a) / 0.35, 0, 1), slide = (1 - TA.ease(a * 3)) * 26;
    ctx.globalAlpha = al;
    if (b.kind === 'title') {
      ctx.fillStyle = 'rgba(8,10,18,0.78)'; TA.rrect(ctx, 40, 150 - slide, W - 80, 92, 16); ctx.fill();
      ctx.strokeStyle = S.def.col; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.def.encore ? 'ENCORE ' + S.def.encore : S.def.final ? 'FINAL SONG' : 'SONG ' + (S.stage + 1) + ' OF ' + STAGES.length, W / 2, 172 - slide, 12, '#9aa3c7', 'center', '800');
      TA.text(ctx, S.def.name, W / 2, 200 - slide, 28, S.def.col);
      TA.text(ctx, 'Jump ' + S.def.goal + ' times', W / 2, 226 - slide, 14, '#ffffff', 'center', '700');
    } else if (b.kind === 'clear') {
      TA.text(ctx, 'SONG CLEAR!', W / 2, 200 - slide, 34, S.def.col);
      TA.text(ctx, '+' + b.bonus + '  ·  +1 heart', W / 2, 236 - slide, 15, '#ffffff', 'center', '800');
    } else if (b.kind === 'champ') {
      ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, 0, W, H);
      drawTrophy(ctx, W / 2, 200 - slide, 1 + 0.05 * Math.sin(anim * 6));
      TA.text(ctx, 'CHAMPION!', W / 2, 290 - slide, 44, COL.gold);
      TA.text(ctx, 'Champ of the block. +' + b.bonus, W / 2, 326 - slide, 16, '#ffffff', 'center', '800');
      TA.text(ctx, 'Encore songs come next, for score', W / 2, 352 - slide, 13, '#c9d6ff', 'center', '600');
      if (Math.random() < 0.15 && TA.current) TA.current.fx.burst(40 + Math.random() * (W - 80), 80 + Math.random() * 200, [COL.gold, COL.pink, COL.cyan, COL.green][Math.floor(Math.random() * 4)], 16, 220, 2.6);
    }
    ctx.globalAlpha = 1;
  }
  function drawTrophy(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    TA.glow(ctx, 0, 0, 80, COL.gold, 0.4);
    ctx.fillStyle = COL.gold;
    ctx.beginPath(); ctx.moveTo(-30, -34); ctx.lineTo(30, -34); ctx.quadraticCurveTo(28, 10, 0, 16); ctx.quadraticCurveTo(-28, 10, -30, -34); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(-30, -20, 12, PI / 2, 1.5 * PI); ctx.stroke(); ctx.beginPath(); ctx.arc(30, -20, 12, -PI / 2, PI / 2); ctx.stroke();
    ctx.fillRect(-5, 14, 10, 16); ctx.fillRect(-20, 30, 40, 9);
    ctx.fillStyle = '#fff6d6'; star(ctx, 0, -14, 10); ctx.fill();
    ctx.restore();
  }
  function drawCallout(ctx, t) {
    var c = S.callout;
    if (!c) return;
    var a = t - c.t0;
    if (a < 0 || a > c.dur) return;
    var al = C(a / 0.25, 0, 1) * C((c.dur - a) / 0.4, 0, 1), y0 = 252;
    ctx.globalAlpha = al;
    ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, 22, y0, W - 44, 58, 12); ctx.fill();
    ctx.strokeStyle = c.c.col; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, c.c.title, W / 2, y0 + 18, 14, c.c.col, 'center', '900');
    wrap(ctx, c.c.text, W / 2, y0 + 39, W - 64, 12.5, '#dfe6ff');
    ctx.globalAlpha = 1;
  }
  function wrap(ctx, str, x, y, maxW, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) { var tst = line ? line + ' ' + words[i] : words[i]; if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = words[i]; } else line = tst; }
    lines.push(line);
    var y0 = y - (lines.length - 1) * (size + 2) / 2;
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y0 + j * (size + 3), size, color, 'center', '600');
  }
  function drawDemoHint(ctx) { }
  function heart(ctx, x, y, r, col, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, r * 0.9);
    ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.7, -r * 1.2, 0, -r * 0.45);
    ctx.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.4, -r * 0.1, 0, r * 0.9);
    ctx.fill(); ctx.restore();
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ---------- wire up ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__skipRope = {
      S: function () { return S; },
      K: { GY: GY, SUB: SUB, HJ_K: HJ_K, CLR: CLR, SPIN_CLR: SPIN_CLR, KICK: KICK, LOCK: LOCK, BUF: BUF, SPIN_HOLD: SPIN_HOLD, PERF: PERF, DBL_MIN_S: DBL_MIN_S, STAGES: STAGES },
      jumpTime: jumpTime, dblQ: dblQ, newP: newP, takeoff: takeoff, kick: kick, physStep: physStep, needH: needH, stageDef: stageDef, bpmAt: bpmAt, secOf: secOf
    };
  }
  function isJumpKey(code) { return code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyJ' || code === 'KeyK' || code === 'ArrowDown' || code === 'KeyS'; }
  TA.run({
    slug: 'skip-rope', width: W, height: H, maxScale: 1.25,
    coachAt: 0.155,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Eight playground songs to the Championship, then Encore songs for score. Gold ropes land in new places every run.' },
      { id: 'daily', label: "Today's run", hint: 'The same songs and ropes for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 23,
    waitForInput: true, waitText: 'Tap to start the song',
    coach: 'Tap just before the rope hits the ground. Space or Up arrow works too.',
    setup: function (g) { newRun(g, false); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      anim += dt;
      if (!S) return;
      if (g.state() === 'ready') {
        if (!S.demo) { newRun(g, true); S.banner = null; }
        S.def.spinsOn = false; S.def.friendsOn = false;
        genUntil(S.T + dt + 2.2);
        demoInput();
        advance(g, dt);
        S.lastNow = performance.now();
        upkeep(g, dt);
      } else if (S.dead) { S.T += dt; upkeep(g, dt); }
    },
    key: function (g, code) { if (isJumpKey(code)) inputDown(g, 'k' + code); },
    keyup: function (g, code) { if (isJumpKey(code)) inputUp(g, 'k' + code); },
    down: function (g, p, e) { inputDown(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0)); },
    up: function (g, p, info, e) { inputUp(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0)); },
    onPause: function () {
      if (!S) return;
      S.held = {}; S.P.src = null;
    },
    onResume: function () {
      if (!S || S.dead) return;
      S.aoff = null; S.lastNow = performance.now();
      /* never resume into a rope already on its way: give a fresh count-in */
      if (!S.nextStageAt && !S.gen.done || target()) {
        var P = S.P; P.air = false; P.h = 0; P.vy = 0; P.spin = false; P.buf = null;
        restart(S.T + 0.6);
      }
    }
  });
})();
