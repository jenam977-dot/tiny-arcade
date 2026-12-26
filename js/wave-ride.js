/* Curl Chaser — side-on surfing on a peeling, curling wave.
   Hold to carve up the face, let go to drop down. Steep up-and-down lines
   keep you near the curl (the pocket) where points count x2 and x3, but if
   the curl catches you it wipes you out. Fly off the lip with speed for an
   air; hold in the air to spin, and finish the spin before you land.
   Seven beaches, each with a goal for one ride and three waves to reach it.
   New things arrive one at a time (rocks, other surfers, sea birds,
   closeouts) and the seventh beach, Titan's Reach, is the big-wave final.
   After it the open swells go on for score. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 480, H = 640, TAU = Math.PI * 2, C = TA.clamp, lerp = TA.lerp;
  var TROUGH = 572;                      // screen y of the bottom of the wave
  var HZ = 372;                          // screen y of the far horizon
  var STEP = 1 / 120;                    // fixed physics step
  var TURN = 3.5, THMAX = 1.25;          // carve rate (rad/s) and steepest line
  var G_FACE = 150, PULL = 1.1;          // speed lost climbing / pull of the wave
  var GA = 540, KICK = 1.7;              // air gravity and the lip's throw
  var LAUNCH_K = 0.7, LAUNCH_TH = 0.5;  // speed (x curl speed) and angle needed to fly
  var SPINR = 10, LAND_OK = 0.55;        // spin rate; spin still to finish at touchdown
  var POCKET3 = 115, POCKET2 = 235;      // distance to the curl for x3 and x2
  var WAVES = 3;
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#ff5a6e', white: '#eafcff' };

  var ALL = ['rock', 'surfer', 'gull', 'closeout'];
  var STAGES = [
    { name: 'Glass Cove', goal: ['score', 900], P: 158, Hf: 236, len: 4200, things: [], intro: null, dens: 1 },
    { name: 'Driftwood Point', goal: ['airs', 3], P: 166, Hf: 246, len: 4600, things: [], intro: 'air', dens: 1 },
    { name: 'Reef Teeth', goal: ['score', 1300], P: 172, Hf: 252, len: 5000, things: ['rock'], intro: 'rock', dens: 1.1 },
    { name: 'Crowd Bay', goal: ['score', 1800], P: 178, Hf: 258, len: 5400, things: ['rock', 'surfer'], intro: 'surfer', dens: 1.05 },
    { name: 'Gull Rocks', goal: ['spins', 1], P: 184, Hf: 264, len: 5600, things: ['rock', 'surfer', 'gull'], intro: 'gull', dens: 1 },
    { name: 'Closeout Shore', goal: ['score', 2200], P: 190, Hf: 270, len: 6000, things: ALL, intro: 'closeout', dens: 1 },
    { name: "Titan's Reach", goal: ['ride', 1], P: 200, Hf: 306, len: 6600, things: ALL, intro: 'titan', dens: 1.05, final: true }
  ];
  var FINAL = STAGES.length;
  var EXTRA = [];
  function stageOf(k) {
    if (k < FINAL) return STAGES[k];
    if (!EXTRA[k]) {
      var j = k - FINAL, kind = j % 3;
      EXTRA[k] = { name: 'Open Swell ' + (j + 1), P: Math.min(262, 208 + 8 * j), Hf: Math.min(320, 290 + 4 * j), len: 6200, things: ALL, intro: null,
        dens: Math.max(0.62, 0.9 - 0.05 * j),
        goal: kind === 0 ? ['score', 3200 + 700 * j] : kind === 1 ? ['spins', Math.min(6, 2 + (j >> 1))] : ['ride', 1] };
    }
    return EXTRA[k];
  }
  var PAL = [
    { s0: '#060818', s1: '#121a3c', s2: '#3b2a66', sea: '#0b1230', f0: '#071530', f1: '#0f3d78', f2: '#2fa9da', lip: '#c8fbff', acc: '#35D9F2', orb: '#FFD166' },
    { s0: '#04101a', s1: '#0b2a3a', s2: '#1f5a63', sea: '#07202a', f0: '#051c26', f1: '#0b4d60', f2: '#2fcfc2', lip: '#d6fff6', acc: '#A3E635', orb: '#eafcff' },
    { s0: '#120818', s1: '#2a1240', s2: '#7a2f5e', sea: '#1a0d26', f0: '#0b1134', f1: '#23307a', f2: '#6a7ff0', lip: '#ffd6f0', acc: '#F472B6', orb: '#ff9ec9' },
    { s0: '#050a1c', s1: '#0e1c48', s2: '#24408a', sea: '#091433', f0: '#061331', f1: '#103a8a', f2: '#4D8DFF', lip: '#dbe8ff', acc: '#4D8DFF', orb: '#FFD166' },
    { s0: '#0f0a14', s1: '#2b1a2c', s2: '#a0603a', sea: '#1c1420', f0: '#0a152e', f1: '#15467a', f2: '#3cb7d8', lip: '#fff1cc', acc: '#FFD166', orb: '#ffcf73' },
    { s0: '#10061a', s1: '#28104a', s2: '#5a2a8a', sea: '#150a2a', f0: '#0d0a31', f1: '#2c1f7e', f2: '#8B5CF6', lip: '#efe2ff', acc: '#8B5CF6', orb: '#F472B6' },
    { s0: '#03050c', s1: '#0b1020', s2: '#1d2a3c', sea: '#060a14', f0: '#03101d', f1: '#0b3550', f2: '#1fa3a8', lip: '#e8fff4', acc: '#A3E635', orb: '#FFD166', storm: true }
  ];
  function palOf(k) { return PAL[k < FINAL ? k : (k - FINAL) % (FINAL - 1)]; }
  var NAME = { air: 'AIRS', rock: 'REEF ROCKS', surfer: 'OTHER SURFERS', gull: 'SEA BIRDS', closeout: 'CLOSEOUTS', titan: 'TITAN' };
  var INTRO = {
    air: 'Climb fast to the lip to fly. In the air, hold to spin, and finish the spin before you land.',
    rock: 'Rocks stick up from the bottom. Ride high over them.',
    surfer: 'Slow surfers drift on the face. Go above, below, or jump them for a bonus.',
    gull: 'Sea birds skim the lip. Look before you fly.',
    closeout: 'A section breaks all at once. Stay low under it, or fly over it for big points.',
    titan: 'The giant wave. Ride it to the very end without falling.'
  };
  var ICOL = { air: COL.gold, rock: COL.violet, surfer: COL.green, gull: COL.white, closeout: COL.pink, titan: COL.gold };
  var GAP = { rock: 560, surfer: 880, gull: 700, closeout: 920 };
  var AHEAD = { rock: 640, surfer: 600, gull: 700, closeout: 640 };

  var S = null, clock = 0, EV = [];
  var stars = [];
  (function () { var r = TA.rng(77); for (var i = 0; i < 80; i++) stars.push({ x: r() * W, y: r() * HZ * 0.92, s: 0.5 + r() * 1.4, p: r() * TAU }); })();

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function hash(n) { var s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }
  function sstep(a, b, x) { var t = C((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function angD(a, b) { var d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function plays() { return TA.store.get('tinyarcade_plays_wave-ride', 0) || 0; }
  function mult(gap) { return gap < POCKET3 ? 3 : gap < POCKET2 ? 2 : 1; }
  function goalText(goal) {
    if (goal[0] === 'score') return 'Score ' + goal[1] + ' in one ride';
    if (goal[0] === 'airs') return 'Land ' + goal[1] + ' airs in one ride';
    if (goal[0] === 'spins') return goal[1] === 1 ? 'Land a spin (360) in one ride' : 'Land ' + goal[1] + ' spins in one ride';
    return 'Ride the whole wave';
  }

  /* own sounds, on top of the kit presets */
  var snd = {
    carve: function () { TA.tone({ noise: true, f: 900, f2: 2600, d: 0.16, v: 0.07, hp: true }); },
    snap: function (p) { TA.tone({ noise: true, f: 3400, f2: 900, d: 0.14, v: 0.14, hp: true }); TA.tone({ f: TA.note(p, 440), d: 0.08, type: 'triangle', v: 0.1 }); },
    launch: function () { TA.tone({ f: 260, f2: 900, d: 0.2, type: 'triangle', v: 0.16 }); TA.tone({ noise: true, f: 1200, f2: 4000, d: 0.22, v: 0.1, hp: true }); },
    spin: function (n) { TA.tone({ f: TA.note(4 + n, 523), d: 0.05, type: 'square', v: 0.07 }); },
    land: function (n) { TA.tone({ noise: true, f: 700, f2: 160, d: 0.16, v: 0.16 }); TA.tone({ f: TA.note(n, 392), d: 0.12, type: 'triangle', v: 0.14, at: 0.03 }); },
    perfect: function () { [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.12, type: 'square', v: 0.1, at: i * 0.05 }); }); },
    swell: function () { TA.tone({ noise: true, f: 260, f2: 120, d: 1.1, v: 0.07 }); },
    warn: function () { TA.tone({ f: 150, f2: 110, d: 0.12, type: 'sawtooth', v: 0.08 }); },
    wipe: function () { TA.tone({ noise: true, f: 1600, f2: 90, d: 0.9, v: 0.3 }); TA.tone({ f: 120, f2: 40, d: 0.6, type: 'sine', v: 0.3 }); },
    gull: function () { TA.tone({ f: 1500, f2: 900, d: 0.09, type: 'triangle', v: 0.08 }); TA.tone({ f: 1400, f2: 800, d: 0.11, type: 'triangle', v: 0.07, at: 0.12 }); },
    alert: function () { TA.tone({ f: 660, d: 0.09, type: 'triangle', v: 0.15 }); TA.tone({ f: 990, d: 0.14, type: 'triangle', v: 0.13, at: 0.09 }); },
    goal: function () { [0, 2, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.16, type: 'triangle', v: 0.14, at: i * 0.07 }); }); },
    clear: function () { [0, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.28, type: 'square', v: 0.09, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.3, type: 'triangle', v: 0.1, at: i * 0.1 }); }); },
    titan: function () { [0, 2, 4, 7, 9, 12, 14].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.34, type: 'square', v: 0.09, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.36, type: 'triangle', v: 0.11, at: i * 0.1 }); }); TA.tone({ noise: true, f: 500, f2: 80, d: 1.4, v: 0.12, at: 0.7 }); }
  };

  /* ---------- the rider: one pure physics step, shared by the game and the tests ---------- */
  function newRider(Hf) {
    return { X: 0, f: Hf * 0.74, th: -0.55, sp: 270, gap: 235, t: 0, air: false, vx: 0, vy: 0, pitch: 0,
      ph: 0, spT: 0, spDone: -9, spinOK: false, pressT: 0, grab: false, airT: 0, launchGap: 0, prev: false, arm: false, snapAt: -9, stall: false, noLaunch: false, dead: null };
  }
  function target(u, gap, P) {
    var s = Math.pow(P / 158, 0.85) * (120 + 150 * sstep(0, 0.4, u) - 30 * sstep(0.82, 1, u));
    if (gap > 260) s *= 1 - 0.45 * C((gap - 260) / 200, 0, 1);
    return s;
  }
  function objX(o, t) { return o.v ? o.x0 + o.v * (t - o.t0) : o.x0; }
  function objF(o, t) {
    if (o.type === 'surfer') return o.f + 9 * Math.sin(1.6 * (t - o.t0) + o.ph);
    if (o.type === 'gull') return o.f + 13 * Math.sin(2.7 * (t - o.t0) + o.ph);
    return 0;
  }
  function hits(R, wv) {
    var objs = wv.objs, Hf = wv.Hf;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.gone) continue;
      var x = objX(o, R.t), dx = R.X - x, df;
      if (o.type === 'rock') { if (Math.abs(dx) < o.w * 0.5 - 2 && R.f < o.h * (1 - 0.35 * Math.pow(dx / (o.w * 0.5), 2)) - 5) return 'rock'; }
      else if (o.type === 'surfer') { df = R.f - objF(o, R.t); if ((dx / 23) * (dx / 23) + (df / 18) * (df / 18) < 1) return 'surfer'; }
      else if (o.type === 'gull') { df = R.f + 14 - objF(o, R.t); if ((dx / 19) * (dx / 19) + (df / 16) * (df / 16) < 1) return 'gull'; }
      else if (o.type === 'closeout') { if (R.X > x + 22 && R.X < x + o.L - 8 && R.f > o.lo + 4 && R.f < Hf + 12) return 'closeout'; }
    }
    return null;
  }
  function stepRider(R, hold, wv, dt, ev) {
    var Hf = wv.Hf;
    R.t += dt;
    if (!R.air) {
      R.th = C(R.th + (hold ? TURN : -TURN) * dt, -THMAX, THMAX);
      if (!hold) R.noLaunch = false;
      if (R.f <= 0 && R.th < 0) R.th = 0;
      if (R.stall) R.sp += (0.7 * wv.P - R.sp) * 1.5 * dt;
      else R.sp += (-G_FACE * Math.sin(R.th) + PULL * (target(R.f / Hf, R.gap, wv.P) - R.sp)) * dt;
      R.sp = C(R.sp, 70, 560);
      var hx = R.sp * (0.62 + 0.38 * Math.cos(R.th));
      R.f += R.sp * Math.sin(R.th) * dt; R.X += hx * dt; R.gap += (hx - wv.P) * dt;
      R.stall = false;
      if (R.f <= 0) { R.f = 0; if (R.th < 0) R.th = 0; }
      if (R.f >= Hf) {
        if (R.th > LAUNCH_TH && R.sp > LAUNCH_K * wv.P && !R.noLaunch) {
          R.air = true; R.vx = hx; R.vy = R.sp * Math.sin(R.th) * KICK; R.pitch = R.th; R.ph = 0; R.spT = 0;
          R.spinOK = !hold; R.pressT = 0; R.grab = false; R.airT = 0; R.f = Hf + 0.5; R.launchGap = R.gap; R.arm = false; R.noLaunch = hold;
          if (ev) ev.push('launch');
        } else { R.f = Hf; if (R.th > 0) R.th = 0; R.stall = true; }
      }
      if (!R.air) {
        /* snaps: arm on a steep climb high on the face, score on the turn back down */
        if (R.th > 0.35 && R.f > Hf * 0.55) R.arm = true;
        if (R.arm && !hold && R.prev && R.f > Hf * 0.62 && R.t - R.snapAt > 0.5) { R.arm = false; R.snapAt = R.t; if (ev) ev.push(R.f > Hf * 0.9 ? 'lip' : 'snap'); }
        if (R.f < Hf * 0.45) R.arm = false;
      }
    } else {
      R.airT += dt;
      R.vy -= GA * dt; R.f += R.vy * dt; R.X += R.vx * dt; R.gap += (R.vx - wv.P) * dt;
      var phi = Math.atan2(R.vy, R.vx);
      R.pitch += angD(phi, R.pitch) * Math.min(1, 9 * dt);
      if (!hold) { R.spinOK = true; R.pressT = 0; }
      else if (R.spinOK) R.pressT += dt;
      if (hold && R.spinOK && R.pressT > 0.1) {
        if (R.ph >= R.spT - 1e-9) {
          /* the first turn only starts if there is air time to finish it (else it is a grab);
             holding on into a second turn is your own risk */
          var tl = (R.vy + Math.sqrt(Math.max(0, R.vy * R.vy + 2 * GA * (R.f - Hf)))) / GA;
          if (R.spT > 0 || tl > TAU / SPINR + 0.03) { R.spT += TAU; if (ev) ev.push('spin'); }
          else if (!R.grab) { R.grab = true; if (ev) ev.push('grab'); }
        }
        R.ph = Math.min(R.spT, R.ph + SPINR * dt);
        if (R.ph >= R.spT - 1e-9) R.spDone = R.t;
      } else if (R.ph < R.spT) {
        R.ph = Math.min(R.spT, R.ph + SPINR * dt);
        if (R.ph >= R.spT - 1e-9) R.spDone = R.t;
      }
      if (R.vy < 0 && R.f <= Hf) {
        var rem = R.spT - R.ph, spins = Math.round(R.spT / TAU);
        R.air = false; R.f = Hf - 0.5;
        R.th = C(phi, -THMAX, -0.25);
        R.sp = C(Math.hypot(R.vx, R.vy) * 0.9, 160, 520);
        if (rem > LAND_OK) { R.dead = 'spin'; }
        else {
          var perfect = spins > 0 && (rem > 0.01 || R.t - R.spDone < 0.2);
          if (ev) ev.push({ k: 'land', spins: spins, perfect: perfect, airT: R.airT, gap: R.launchGap, grab: R.grab && !spins });
          R.ph = 0; R.spT = 0;
        }
      }
    }
    R.prev = hold;
    if (!R.dead) { var h = hits(R, wv); if (h) R.dead = h; }
    if (!R.dead && R.gap <= 0) R.dead = 'curl';
  }
  function cloneRider(R) { var o = {}; for (var k in R) o[k] = R[k]; return o; }

  /* ---------- run, stages and waves ---------- */
  function newRun(g) {
    S = {
      stage: 0, waves: WAVES, waveNo: 0, phase: 'card', phaseT: 0, cardDur: 2.6, cardBig: true,
      bestRide: 0, airsTotal: 0, spinsTotal: 0, rides: 0, seen: {}, callouts: [], banner: null,
      R: null, wv: null, events: [], ei: 0, ride: 0, frac: 0, airs: 0, goalMet: false, acc: 0,
      sx: 200, trail: [], spray: [], tut: g.mode !== 'daily' && plays() <= 3, tutSnaps: 0,
      wonTitan: false, slowT: 0, warnT: 0, lastMult: 1, info: null, kickBonus: 0, why: '', swellT: 0,
      seed: g.mode === 'daily' ? TA.todaySeed() * 13 + 5 : Math.floor(g.rng() * 1e9), deadT: 0, wobj: null,
      lightning: 0, holdPrev: false
    };
    g.stat('lvl', 1);
    setupWave(g, true);
  }
  function setupWave(g, stageStart) {
    var st = stageOf(S.stage);
    if (stageStart) { S.waves = WAVES; S.waveNo = 0; }
    S.waveNo++;
    S.wv = { P: st.P, Hf: st.Hf, len: st.len, objs: [] };
    S.R = newRider(st.Hf);
    var r = TA.rng(S.seed + S.stage * 7919 + S.waveNo * 131 + 17);
    S.events = buildEvents(st, r); S.ei = 0;
    S.ride = 0; S.frac = 0; S.airs = 0; S.spins = 0; S.goalMet = false; S.acc = 0; S.trail.length = 0;
    S.lastMult = mult(S.R.gap); S.kickBonus = 0; S.wobj = null;
    S.sx = targetSx(S.R.gap);
    S.phase = 'card'; S.phaseT = 0; S.cardBig = stageStart; S.cardDur = stageStart ? (S.stage === 0 ? 2.4 : 2.9) : 1.5;
    if (stageStart && st.intro && !S.seen[st.intro] && (st.intro === 'air' || st.intro === 'titan')) S.pendingIntro = st.intro;
  }
  function buildEvents(st, r) {
    var ev = [], types = st.things, x = 760;
    if (!types.length) return ev;
    var fresh = st.intro && types.indexOf(st.intro) > -1 ? st.intro : null;
    if (fresh && !S.seen[fresh]) { ev.push(mkEvent(fresh, x, r, st, true)); x += GAP[fresh] * 1.3; }
    while (x < st.len - 820) {
      var t = fresh && r() < 0.4 ? fresh : types[Math.floor(r() * types.length)];
      ev.push(mkEvent(t, x, r, st, false));
      x += GAP[t] * st.dens * (0.85 + r() * 0.45);
    }
    return ev;
  }
  function mkEvent(type, trig, r, st, easy) {
    var e = { type: type, trig: trig, ph: r() * TAU };
    if (type === 'rock') { e.h = st.Hf * (easy ? 0.24 : 0.24 + r() * 0.18); e.w = 36 + r() * 16; e.seed = Math.floor(r() * 1000); }
    else if (type === 'surfer') { e.f = st.Hf * (easy ? 0.42 : 0.3 + r() * 0.3); e.v = st.P * (0.5 + r() * 0.1); e.hue = r() < 0.5 ? COL.green : COL.violet; }
    else if (type === 'gull') { e.f = st.Hf + (easy ? 45 : -14 + r() * 92); e.v = -(95 + r() * 30); }
    else if (type === 'closeout') { e.L = easy ? 150 : 150 + r() * 60; e.lo = st.Hf * (easy ? 0.68 : 0.62); }
    return e;
  }
  function targetSx(gap) { return C(112 + gap * 0.55, 135, 290); }

  function startRide(g) {
    S.phase = 'ride'; S.phaseT = 0; snd.swell();
    if (S.pendingIntro) { callout(g, S.pendingIntro); S.pendingIntro = null; }
  }
  function callout(g, type) {
    S.seen[type] = true;
    S.callouts.push({ type: type, t: 0 });
    snd.alert();
  }
  function award(g, pts, x, y, label, color, size) {
    pts = Math.round(pts);
    if (pts <= 0) return;
    S.ride += pts; g.addScore(pts);
    if (label != null) g.fx.text(x, y, label + ' +' + pts, color || COL.white, size || 18);
    checkGoal(g);
  }
  function checkGoal(g) {
    if (S.goalMet) return;
    var goal = stageOf(S.stage).goal;
    if ((goal[0] === 'score' && S.ride >= goal[1]) || (goal[0] === 'airs' && S.airs >= goal[1]) || (goal[0] === 'spins' && S.spins >= goal[1])) goalReached(g);
  }
  function goalReached(g) {
    S.goalMet = true;
    if (S.phase === 'ride') S.banner = { text: 'GOAL!', sub: 'Beach cleared. Keep riding for points.', col: COL.gold, t: 0 };
    snd.goal(); g.buzz(30);
    g.fx.flash(COL.gold, 0.18);
    var p = riderScreen();
    g.fx.burst(p.x, p.y - 20, COL.gold, 26, 260, 3.4, 0.8);
  }
  function riderScreen() { return { x: S.sx, y: TROUGH - S.R.f }; }
  function camX() { return S.R.X - S.sx; }

  function holding(g) {
    var k = g.keys;
    return !!(g.ptr.down || k.Space || k.ArrowUp || k.KeyW || k.Enter);
  }

  /* ---------- update ---------- */
  function update(g, dt, rawDt) {
    clock += rawDt;
    S.phaseT += dt;
    var hold = holding(g);
    if (S.slowT > 0) { S.slowT -= rawDt; g.timeScale = S.slowT > 0 ? 0.5 : 1; }
    if (S.banner) { S.banner.t += rawDt; if (S.banner.t > 2.2) S.banner = null; }
    for (var i = S.callouts.length - 1; i >= 0; i--) { S.callouts[i].t += rawDt; if (S.callouts[i].t > 4.2) S.callouts.splice(i, 1); }
    if (S.lightning > 0) S.lightning -= rawDt;
    if (stageOf(S.stage) === STAGES[FINAL - 1] && Math.random() < rawDt * 0.12) { S.lightning = 0.35; TA.tone({ noise: true, f: 400, f2: 60, d: 1.2, v: 0.1, at: 0.25 }); }

    if (S.phase === 'card') {
      if (S.phaseT >= S.cardDur) startRide(g);
    } else if (S.phase === 'ride') ride(g, dt, hold);
    else if (S.phase === 'wipe') {
      S.wv.curlX += S.wv.P * dt;
      if (S.phaseT > 1.75) endRide(g, false);
    } else if (S.phase === 'kick') {
      S.R.f += 260 * dt * (1 - S.phaseT); S.R.X += 160 * dt;
      if (S.phaseT > 1.2) endRide(g, true);
    } else if (S.phase === 'result') {
      if (S.wv.curlX != null) S.wv.curlX += S.wv.P * dt;
      if (S.phaseT > S.resultDur) afterResult(g);
    } else if (S.phase === 'clear') {
      if (S.phaseT > S.clearDur) { S.stage++; g.stat('lvl', S.stage + 1); setupWave(g, true); }
    }
    S.holdPrev = hold;
    /* camera */
    if (S.phase === 'ride' || S.phase === 'card') S.sx += (targetSx(S.R.gap) - S.sx) * Math.min(1, 3.5 * rawDt);
    updSpray(rawDt);
  }

  function ride(g, dt, hold) {
    var R = S.R, wv = S.wv, ev = EV;
    ev.length = 0;
    S.acc += dt;
    var steps = 0;
    while (S.acc >= STEP && steps < 12) {
      S.acc -= STEP; steps++;
      spawn(g);
      stepRider(R, hold, wv, STEP, ev);
      passChecks(g);
      if (R.dead || R.X >= wv.len) break;
    }
    var p = riderScreen(), i;
    for (i = 0; i < ev.length; i++) onEvent(g, ev[i], p);
    if (R.dead) { wipe(g, R.dead); return; }
    /* pocket points, all the time you ride */
    var m = mult(R.gap);
    S.frac += 14 * m * dt * (R.air ? 0.6 : 1);
    if (S.frac >= 1) { var n = Math.floor(S.frac); S.frac -= n; award(g, n); }
    if (m !== S.lastMult) {
      if (m > S.lastMult) {
        g.sfx('combo', m * 2);
        g.fx.text(p.x, p.y - 58, m === 3 ? 'POCKET x3' : 'x2', m === 3 ? COL.gold : COL.cyan, m === 3 ? 22 : 18);
        if (!S.seen.pocket && m >= 2) { S.seen.pocket = true; S.callouts.push({ type: 'pocket', t: 0 }); }
      }
      S.lastMult = m;
    }
    if (R.gap < 70) { S.warnT -= dt; if (S.warnT <= 0) { snd.warn(); S.warnT = 0.32; } } else S.warnT = 0;
    /* carving spray and sounds */
    if (!R.air) {
      if (hold !== S.holdPrev && R.sp > 180) snd.carve();
      if (Math.random() < 0.6) {
        var back = Math.PI + (-R.th);
        g.fx.spray(p.x - Math.cos(R.th) * 18, p.y + Math.sin(R.th) * 18 + 2, Math.random() < 0.7 ? COL.white : hexA(palOf(S.stage).f2, 1), 1, back - 0.5, 0.9, 60 + R.sp * 0.35, 260);
      }
    }
    S.trail.push({ X: R.X, f: R.f });
    if (S.trail.length > 46) S.trail.shift();
    if (S.tut && S.stage === 0 && S.waveNo === 1 && S.phaseT > 9) S.tut = false;
    if (R.X >= wv.len && !R.air) kickOut(g);
  }

  function spawn(g) {
    var R = S.R;
    while (S.ei < S.events.length && S.events[S.ei].trig <= R.X) {
      var e = S.events[S.ei++], o = {};
      for (var k in e) o[k] = e[k];
      o.x0 = R.X + AHEAD[e.type]; o.t0 = R.t; o.passed = false; o.gone = false; o.over = false;
      S.wv.objs.push(o);
      if (!S.seen[e.type]) { callout(g, e.type); S.slowT = 1.3; }
      if (e.type === 'gull') snd.gull();
    }
    var objs = S.wv.objs, curl = R.X - R.gap;
    for (var i = objs.length - 1; i >= 0; i--) {
      var ob = objs[i], x = objX(ob, R.t);
      if (x < R.X - 520) { objs.splice(i, 1); continue; }
      if (ob.type === 'surfer' && !ob.gone && x < curl) {
        ob.gone = true; ob.goneT = R.t;
        var sx = x - camX();
        if (sx > -30 && sx < W + 30) { g.fx.burst(sx, TROUGH - objF(ob, R.t), COL.white, 16, 200, 3, 0.6); g.sfx('pop', 1); }
      }
    }
  }

  function passChecks(g) {
    var R = S.R, objs = S.wv.objs, Hf = S.wv.Hf, p = riderScreen();
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.passed || o.gone) continue;
      var x = objX(o, R.t), m = mult(R.gap);
      if (o.type === 'closeout') {
        if (R.X > x && R.X < x + o.L && R.air && R.f > Hf + 12) o.over = true;
        if (R.X > x + o.L) {
          o.passed = true;
          if (o.over) { award(g, 250 * m, p.x, p.y - 44, 'OVER THE CLOSEOUT', COL.pink, 20); snd.perfect(); g.fx.ring(p.x, p.y - 10, COL.pink, 70, 0.5); }
          else award(g, 60 * m, p.x, p.y - 44, 'UNDER IT', COL.cyan, 16);
        }
        continue;
      }
      if (R.X < x + (o.type === 'rock' ? o.w * 0.5 : 6)) continue;
      o.passed = true;
      if (o.type === 'rock') { if (R.f - o.h < 36) { award(g, 30 * m, p.x, p.y - 40, 'REEF SKIM', COL.violet, 15); g.sfx('tick'); } }
      else if (o.type === 'surfer') {
        var df = R.f - objF(o, R.t);
        if (R.air && df > 18) { award(g, 120 * m, p.x, p.y - 44, 'HOP', COL.green, 19); g.sfx('coin', 3); }
        else if (Math.abs(df) < 52) { award(g, 40 * m, p.x, p.y - 44, 'CLOSE', COL.green, 15); g.sfx('tick'); }
      } else if (o.type === 'gull') {
        var dg = Math.abs(R.f + 14 - objF(o, R.t));
        if (dg < 60) { award(g, 50 * m, p.x, p.y - 44, 'BIRD BRUSH', COL.white, 15); g.sfx('tick'); }
      }
    }
  }

  function onEvent(g, e, p) {
    var R = S.R, m = mult(R.gap), pal = palOf(S.stage);
    if (e === 'launch') {
      snd.launch(); g.fx.spray(p.x, p.y, COL.white, 14, -Math.PI / 2 - 0.4, 1.2, 240, 520);
      if (!S.seen.air) callout(g, 'air');
    } else if (e === 'spin') {
      snd.spin(Math.round(R.spT / TAU));
    } else if (e === 'grab') {
      g.sfx('pop', 5);
    } else if (e === 'snap' || e === 'lip') {
      var lip = e === 'lip';
      award(g, (lip ? 45 : 20) * m, p.x + 10, p.y - 40, lip ? 'LIP SNAP' : 'SNAP', lip ? COL.gold : COL.cyan, lip ? 18 : 15);
      snd.snap(lip ? 7 : 4);
      g.fx.spray(p.x, p.y, COL.white, lip ? 22 : 12, -Math.PI / 2 - 0.9, 1.3, lip ? 330 : 240, 520);
      if (lip) g.fx.spray(p.x, p.y, pal.lip, 8, -Math.PI / 2 - 0.6, 1, 260, 400);
      S.tutSnaps++;
    } else if (e && e.k === 'land') {
      var mm = mult(e.gap), base = (30 + 150 * e.airT) * (1 + e.spins) * (e.perfect ? 1.5 : 1) * (e.grab ? 1.3 : 1) * mm;
      S.airs++; S.airsTotal++; S.spinsTotal += e.spins; S.spins += e.spins;
      var label = e.spins ? (e.spins * 360) + (e.perfect ? ' PERFECT' : '') : e.grab ? 'GRAB' : 'AIR';
      award(g, base, p.x, p.y - 52, label, e.spins ? COL.gold : COL.cyan, e.spins ? 22 : 19);
      snd.land(e.spins * 2 + 2); if (e.perfect || e.spins) snd.perfect();
      g.fx.spray(p.x, p.y, COL.white, 20, -Math.PI / 2 + 0.7, 1.4, 260, 480);
      g.fx.ring(p.x, p.y, e.spins ? COL.gold : COL.cyan, 46 + e.spins * 18, 0.4);
      g.fx.shake(e.spins ? 5 : 3, 0.15);
      if (e.spins) g.fx.hitstop(0.05);
      g.buzz(e.spins ? 25 : 12);
      if (S.airs > 1) g.fx.text(p.x, p.y - 80, S.airs + ' airs', '#cfe9ff', 13);
      checkGoal(g);
    }
  }

  var WHY = { curl: 'The curl caught you.', spin: 'You landed mid spin.', rock: 'You hit a reef rock.', surfer: 'You ran into a surfer.', gull: 'A sea bird knocked you off.', closeout: 'The closeout buried you.' };
  function wipe(g, why) {
    S.phase = 'wipe'; S.phaseT = 0; S.why = why;
    S.wv.curlX = S.R.X - S.R.gap;
    var p = riderScreen();
    snd.wipe(); g.sfx('hurt'); g.buzz([40, 30, 60]);
    g.fx.shake(10, 0.45); g.fx.flash(COL.white, 0.22);
    g.fx.burst(p.x, p.y, COL.white, 34, 320, 3.6, 0.9);
    g.fx.burst(p.x, p.y, palOf(S.stage).f2, 16, 220, 3, 0.8);
    S.wobj = { x: p.x, y: p.y, vx: 90, vy: -220, r: 0, bx: p.x, by: p.y, bvx: 160, bvy: -320, br: 0 };
  }
  function kickOut(g) {
    S.phase = 'kick'; S.phaseT = 0;
    var p = riderScreen(), inPocket = S.R.gap < POCKET2;
    award(g, 150 + (inPocket ? 150 : 0), p.x, p.y - 50, inPocket ? 'POCKET FINISH' : 'KICK OUT', COL.gold, 20);
    g.sfx('whoosh'); g.fx.spray(p.x, p.y, COL.white, 26, -Math.PI / 2, 1.4, 300, 400);
    var goal = stageOf(S.stage).goal;
    if (goal[0] === 'ride' && !S.goalMet) goalReached(g);
  }
  function endRide(g, finished) {
    S.rides++;
    if (S.ride > S.bestRide) S.bestRide = S.ride;
    S.phase = 'result'; S.phaseT = 0;
    S.info = { finished: finished, ride: S.ride, met: S.goalMet, why: S.why };
    if (!S.goalMet) S.waves--;
    S.resultDur = S.goalMet ? 1.3 : S.waves > 0 ? 2.1 : 1.6;
    if (!S.goalMet && S.waves > 0) g.sfx('miss');
  }
  function afterResult(g) {
    var st = stageOf(S.stage);
    if (S.goalMet) {
      S.phase = 'clear'; S.phaseT = 0;
      var bonus = st.final ? 2000 : 250 * (S.stage + 1);
      g.addScore(bonus); S.clearBonus = bonus;
      if (st.final) { S.wonTitan = true; S.clearDur = 4.2; snd.titan(); g.fx.flash(COL.gold, 0.3); fireworks(g); }
      else { S.clearDur = 2.4; snd.clear(); }
      g.buzz(40);
      return;
    }
    if (S.waves <= 0) { gameOver(g); return; }
    setupWave(g, false);
  }
  function fireworks(g) {
    var cols = [COL.gold, COL.pink, COL.cyan, COL.green, COL.violet];
    for (var i = 0; i < 6; i++) g.fx.burst(60 + Math.random() * (W - 120), 120 + Math.random() * 200, cols[i % cols.length], 30, 280, 3.2, 1.1);
  }
  function gameOver(g) {
    S.phase = 'over';
    var st = stageOf(S.stage);
    var msg = S.wonTitan ? 'You rode Titan and reached ' + st.name + '.' : 'Out of waves at Stage ' + (S.stage + 1) + ', ' + st.name + '.';
    if (!S.wonTitan) msg += ' Goal: ' + goalText(st.goal).toLowerCase() + '.';
    g.over({ title: S.wonTitan ? 'Swell over' : 'Out of waves', message: msg, delay: 300,
      stats: [['Stage', S.stage + 1], ['Best ride', S.bestRide], ['Airs', S.airsTotal], ['Spins', S.spinsTotal]] });
  }

  /* ambient spray off the lip */
  function updSpray(dt) {
    var arr = S.spray;
    if (S.phase !== 'over' && arr.length < 60 && Math.random() < dt * 30) {
      arr.push({ x: Math.random() * (W + 80), y: 0, vx: -40 - Math.random() * 60, vy: -20 - Math.random() * 30, life: 0.8 + Math.random() * 0.8, max: 1.6, s: 1 + Math.random() * 1.6 });
    }
    for (var i = arr.length - 1; i >= 0; i--) {
      var s = arr[i];
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 30 * dt;
      if (s.life <= 0) arr.splice(i, 1);
    }
    if (S.wobj && S.phase === 'wipe') {
      var w = S.wobj;
      w.vy += 520 * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.r += 7 * dt;
      w.bvy += 620 * dt; w.bx += w.bvx * dt; w.by += w.bvy * dt; w.br += 11 * dt;
      if (w.y > TROUGH - 10) { w.y = TROUGH - 10; w.vy *= -0.2; w.vx *= 0.5; }
      if (w.by > TROUGH - 4) { w.by = TROUGH - 4; w.bvy *= -0.35; w.bvx *= 0.6; }
    }
  }

  /* ---------- drawing ---------- */
  function lipY(x, cx, Hf, cam) {
    var dx = x - cx;
    var bump = dx > 0 ? 20 * Math.exp(-dx / 110) : 20;
    return TROUGH - Hf - bump + 3.5 * Math.sin((x + cam) * 0.021 + clock * 1.3) + 2 * Math.sin((x + cam) * 0.057 - clock * 0.8);
  }
  function drawSky(ctx, pal) {
    var gr = ctx.createLinearGradient(0, 0, 0, HZ);
    gr.addColorStop(0, pal.s0); gr.addColorStop(0.6, pal.s1); gr.addColorStop(1, pal.s2);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, HZ + 2);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(clock * 1.7 + s.p));
      ctx.globalAlpha = a * (1 - s.y / HZ * 0.7); ctx.fillStyle = '#eef4ff';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    /* moon or sun with a soft glow */
    var mx = W - 92, my = 172;
    TA.glow(ctx, mx, my, 120, pal.orb, 0.28);
    ctx.fillStyle = pal.orb; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(mx, my, 30, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.18; ctx.fillStyle = pal.s0; ctx.beginPath(); ctx.arc(mx - 9, my - 6, 8, 0, TAU); ctx.arc(mx + 10, my + 9, 5, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    /* drifting cloud bands */
    for (var c = 0; c < 4; c++) {
      var cx = ((c * 170 - clock * (6 + c * 2)) % (W + 260) + W + 260) % (W + 260) - 130, cy = 70 + c * 52;
      ctx.fillStyle = hexA(pal.s2, 0.12 + 0.05 * (c % 2));
      ctx.beginPath(); ctx.ellipse(cx, cy, 110, 9, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 40, cy - 5, 60, 7, 0, 0, TAU); ctx.fill();
    }
    if (pal.storm && S && S.lightning > 0) {
      ctx.globalAlpha = C(S.lightning / 0.35, 0, 1) * 0.5; ctx.fillStyle = '#dff6ff'; ctx.fillRect(0, 0, W, HZ);
      ctx.globalAlpha = 1; ctx.strokeStyle = COL.gold; ctx.lineWidth = 2.5; ctx.beginPath();
      var lx = 90 + hash(Math.floor(clock * 3)) * 300; ctx.moveTo(lx, 0);
      for (var k = 1; k < 6; k++) ctx.lineTo(lx + (hash(k * 9 + Math.floor(clock)) - 0.5) * 50, k * 45);
      ctx.stroke();
    }
  }
  function drawFar(ctx, pal, cam) {
    /* far sea and headlands */
    ctx.fillStyle = pal.sea; ctx.fillRect(0, HZ, W, TROUGH - HZ + 20);
    var off = cam * 0.05;
    ctx.fillStyle = hexA(pal.s0, 0.95);
    ctx.beginPath(); ctx.moveTo(0, HZ);
    for (var x = 0; x <= W + 20; x += 20) {
      var wx = x + off, h = 14 + 22 * Math.max(0, Math.sin(wx * 0.006) + 0.3 * Math.sin(wx * 0.023));
      ctx.lineTo(x, HZ - h);
    }
    ctx.lineTo(W + 20, HZ); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = hexA(pal.acc, 0.35); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = hexA(pal.orb, 0.08);
    for (var i = 0; i < 8; i++) ctx.fillRect(330 + Math.sin(clock + i) * 10 - i * 3, HZ + 6 + i * 7, 60 - i * 5, 2);
  }
  var foamSpr = null;
  function foamSprite() {
    if (foamSpr) return foamSpr;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(240,252,255,0.85)'); gr.addColorStop(0.8, 'rgba(200,240,255,0.25)'); gr.addColorStop(1, 'rgba(200,240,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    foamSpr = c; return c;
  }
  function drawFoam(ctx, x0, x1, yTop, yBot, cam, dens, seed, size) {
    var spr = foamSprite(), sz = size || 1;
    var stepW = 22 / (dens || 1), k0 = Math.floor((x0 + cam) / stepW) - 1, k1 = Math.ceil((x1 + cam) / stepW) + 1;
    for (var k = k0; k <= k1; k++) {
      for (var j = 0; j < 2; j++) {
        var hk = k * 2 + j + (seed || 0);
        var x = k * stepW - cam + Math.sin(clock * 2.1 + hk) * 5;
        if (x < x0 - 30 || x > x1 + 30) continue;
        var y = lerp(yTop, yBot, hash(hk * 3.1)) + Math.sin(clock * 2.7 + hk * 1.7) * 4;
        var r = (14 + hash(hk * 7.7) * 22 + Math.sin(clock * 3 + hk) * 3) * sz;
        ctx.globalAlpha = 0.3 + hash(hk * 1.9) * 0.45;
        ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawWave(ctx, pal, Hf, cx, cam) {
    var top = TROUGH - Hf, x;
    /* the broken water behind the curl */
    var bt = TROUGH - Hf * 0.5;
    ctx.fillStyle = pal.f1; ctx.fillRect(-10, bt, Math.max(0, cx + 20), TROUGH - bt + 30);
    /* the open face, from the curl to the right */
    var x0 = Math.max(-20, cx - 6);
    ctx.beginPath(); ctx.moveTo(x0, TROUGH + 30);
    for (x = x0; x <= W + 12; x += 12) ctx.lineTo(x, lipY(x, cx, Hf, cam));
    ctx.lineTo(W + 12, TROUGH + 30); ctx.closePath();
    var gr = ctx.createLinearGradient(0, top - 20, 0, TROUGH + 10);
    gr.addColorStop(0, pal.f2); gr.addColorStop(0.08, hexA(pal.f2, 0.75)); gr.addColorStop(0.3, pal.f1); gr.addColorStop(0.75, pal.f0); gr.addColorStop(1, '#040812');
    ctx.fillStyle = gr; ctx.fill();
    /* the face curves: lit near the curl, darker out on the shoulder */
    var sh = ctx.createLinearGradient(cx, 0, W + 40, 0);
    sh.addColorStop(0, 'rgba(255,255,255,0.07)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(2,4,12,0.4)');
    ctx.fillStyle = sh; ctx.fill();
    /* concave bottom: a band of shadow and foam where the face meets the flats */
    var bb = ctx.createLinearGradient(0, TROUGH - 60, 0, TROUGH + 10);
    bb.addColorStop(0, 'rgba(2,4,12,0)'); bb.addColorStop(1, 'rgba(2,4,12,0.55)');
    ctx.fillStyle = bb; ctx.fillRect(x0, TROUGH - 60, W + 20 - x0, 70);
    /* slow sheen highlights sliding over the face */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var hh = 0; hh < 5; hh++) {
      var hxp = ((hh * 137 - cam * 0.7 - clock * 20) % (W + 200) + W + 200) % (W + 200) - 100, hyp = top + Hf * (0.25 + 0.12 * hh);
      ctx.fillStyle = hexA(pal.f2, 0.06);
      ctx.beginPath(); ctx.ellipse(hxp, hyp, 80 - hh * 6, 6, -0.05, 0, TAU); ctx.fill();
    }
    ctx.restore();
    /* the pocket: brighter water near the curl, with x3 and x2 marks */
    if (cx > -POCKET2 && cx < W) {
      var pg = ctx.createLinearGradient(cx, 0, cx + POCKET2, 0);
      pg.addColorStop(0, hexA(pal.acc, 0.2)); pg.addColorStop(POCKET3 / POCKET2, hexA(pal.acc, 0.1)); pg.addColorStop(1, hexA(pal.acc, 0));
      ctx.fillStyle = pg; ctx.fillRect(cx, top + 8, POCKET2, Hf - 6);
      ctx.save(); ctx.setLineDash([4, 8]); ctx.lineWidth = 1.5;
      ctx.strokeStyle = hexA(COL.gold, 0.35); ctx.beginPath(); ctx.moveTo(cx + POCKET3, top + 20); ctx.lineTo(cx + POCKET3, TROUGH); ctx.stroke();
      ctx.strokeStyle = hexA(COL.cyan, 0.28); ctx.beginPath(); ctx.moveTo(cx + POCKET2, top + 20); ctx.lineTo(cx + POCKET2, TROUGH); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 0.6;
      TA.text(ctx, 'x3', cx + POCKET3 - 18, TROUGH - 14, 13, COL.gold);
      TA.text(ctx, 'x2', cx + POCKET2 - 18, TROUGH - 14, 13, COL.cyan);
      ctx.globalAlpha = 1;
    }
    /* water lines drawn up the face */
    ctx.save(); ctx.beginPath(); ctx.moveTo(x0, TROUGH + 30);
    for (x = x0; x <= W + 12; x += 24) ctx.lineTo(x, lipY(x, cx, Hf, cam) + 4);
    ctx.lineTo(W + 12, TROUGH + 30); ctx.closePath(); ctx.clip();
    ctx.lineWidth = 1.4;
    for (var i = 0; i < 9; i++) {
      var u = ((i / 9 + clock * 0.05) % 1), y = TROUGH - u * Hf, a = 0.05 + 0.14 * u;
      ctx.strokeStyle = 'rgba(220,250,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      var seg = 70 + i * 9, off = (cam * (0.9 + u * 0.1) + i * 37) % seg;
      for (x = -off; x < W; x += seg) { ctx.moveTo(x, y + Math.sin(x * 0.02 + i) * 2); ctx.lineTo(x + seg * 0.45, y + Math.sin((x + seg * 0.45) * 0.02 + i) * 2); }
      ctx.stroke();
    }
    ctx.restore();
    /* the glowing lip */
    ctx.beginPath();
    for (x = x0; x <= W + 12; x += 12) { var ly = lipY(x, cx, Hf, cam); if (x === x0) ctx.moveTo(x, ly); else ctx.lineTo(x, ly); }
    ctx.strokeStyle = hexA(pal.lip, 0.25); ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = pal.lip; ctx.lineWidth = 2.4; ctx.stroke();
    /* lip spray */
    ctx.fillStyle = '#eafcff';
    for (i = 0; i < S.spray.length; i++) {
      var s = S.spray[i], sxp = s.x;
      if (sxp < cx) continue;
      ctx.globalAlpha = C(s.life / s.max, 0, 1) * 0.6;
      ctx.beginPath(); ctx.arc(sxp, lipY(sxp, cx, Hf, cam) + s.y, s.s, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawFoam(ctx, Math.max(x0, cx + 10), W + 20, TROUGH - 2, TROUGH + 8, cam, 0.8, 300, 0.4);
    /* the trough line and the flat water in front */
    var fg = ctx.createLinearGradient(0, TROUGH, 0, H);
    fg.addColorStop(0, hexA(pal.f0, 1)); fg.addColorStop(1, '#03060d');
    ctx.fillStyle = fg; ctx.fillRect(-10, TROUGH + 8, W + 20, H - TROUGH);
    ctx.strokeStyle = hexA(pal.acc, 0.3); ctx.lineWidth = 1.2;
    for (i = 0; i < 4; i++) {
      var yy = TROUGH + 16 + i * 14, offx = (cam * (0.6 + i * 0.15) + i * 50) % 90;
      ctx.beginPath();
      for (x = -offx; x < W; x += 90) { ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + 22, yy - 3, x + 44, yy); }
      ctx.stroke();
    }
  }
  function drawCurl(ctx, pal, Hf, cx, cam) {
    if (cx < -160) return;
    var ly = lipY(cx, cx, Hf, cam), bt = TROUGH - Hf * 0.5;
    /* inside of the tube */
    var tg = ctx.createRadialGradient(cx + 18, TROUGH - Hf * 0.4, 6, cx + 18, TROUGH - Hf * 0.4, Hf * 0.5);
    tg.addColorStop(0, '#02050c'); tg.addColorStop(0.6, hexA(pal.f0, 0.7)); tg.addColorStop(1, hexA(pal.f1, 0));
    ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(cx + 22, TROUGH - Hf * 0.4, 58, Hf * 0.46, 0, 0, TAU); ctx.fill();
    /* the throwing lip: a sheet that pitches out over the face and falls to the flats */
    var ax = cx + 104, ay = lipY(ax, cx, Hf, cam);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cx + 34, ly - 34, cx - 8, ly + Hf * 0.18);
    ctx.quadraticCurveTo(cx - 30, TROUGH - Hf * 0.25, cx - 30, TROUGH + 6);
    ctx.lineTo(cx + 6, TROUGH + 6);
    ctx.quadraticCurveTo(cx + 2, ly + Hf * 0.4, cx + 30, ly + 16);
    ctx.quadraticCurveTo(cx + 62, ly - 2, ax, ay + 7);
    ctx.closePath();
    var lg = ctx.createLinearGradient(0, ly - 36, 0, TROUGH);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.25, hexA(pal.lip, 0.85)); lg.addColorStop(1, hexA(pal.f2, 0.35));
    ctx.fillStyle = lg; ctx.fill();
    ctx.strokeStyle = hexA(pal.lip, 0.95); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx + 34, ly - 34, cx - 8, ly + Hf * 0.18); ctx.quadraticCurveTo(cx - 30, TROUGH - Hf * 0.25, cx - 30, TROUGH + 6); ctx.stroke();
    /* streaks running down the falling sheet */
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;
    for (var q = 0; q < 4; q++) {
      var u = (q / 4 + clock * 0.6) % 1;
      ctx.beginPath(); ctx.moveTo(cx + 40 - q * 10, ly - 18 + q * 4); ctx.quadraticCurveTo(cx - 6 - q * 4, ly + Hf * (0.15 + 0.3 * u), cx - 14 + q * 3, TROUGH - Hf * 0.1 * u); ctx.stroke();
    }
    TA.glow(ctx, cx + 10, ly - 4, 80, pal.lip, 0.2);
    drawFoam(ctx, cx - 40, cx + 20, TROUGH - 26, TROUGH + 8, cam, 1.8, 77);
    /* whitewater: the broken wave behind the curl */
    drawFoam(ctx, -40, cx - 30, bt - 26, TROUGH + 6, cam, 1.1, 0);
    drawFoam(ctx, cx - 80, cx - 20, TROUGH - Hf * 0.38, TROUGH, cam, 1.6, 50);
    /* danger glow at the curl edge */
    if (S.R && S.R.gap < 90 && S.phase === 'ride') {
      var a = (1 - S.R.gap / 90) * (0.4 + 0.3 * Math.sin(clock * 18));
      TA.glow(ctx, cx, TROUGH - Hf * 0.4, 110, COL.red, a);
    }
  }
  function drawCurlMarker(ctx, cx, gap, Hf) {
    if (cx > -20) return;
    var y = TROUGH - Hf * 0.45;
    ctx.fillStyle = hexA(COL.white, 0.75);
    ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(22, y - 10); ctx.lineTo(22, y + 10); ctx.closePath(); ctx.fill();
    TA.text(ctx, 'CURL', 42, y - 2, 11, '#dff6ff', 'center', '800');
    TA.text(ctx, Math.round(gap / 10) + ' m', 42, y + 12, 11, '#9fc8e8', 'center', '700');
  }
  function drawRock(ctx, o, x, pal) {
    var hw = o.w * 0.5, base = TROUGH + 6, top = TROUGH - o.h, r = TA.rng(o.seed || 1);
    ctx.beginPath(); ctx.moveTo(x - hw - 6, base);
    var n = 6;
    for (var i = 0; i <= n; i++) {
      var u = i / n, px = x - hw + u * o.w, k = 1 - Math.pow(u * 2 - 1, 2) * 0.7;
      ctx.lineTo(px + (r() - 0.5) * 6, base - (o.h + 5) * k * (0.78 + r() * 0.25));
    }
    ctx.lineTo(x + hw + 6, base); ctx.closePath();
    var gr = ctx.createLinearGradient(0, top, 0, base);
    gr.addColorStop(0, '#2b2350'); gr.addColorStop(1, '#0c0a1c');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = hexA(COL.violet, 0.95); ctx.lineWidth = 2; ctx.stroke();
    TA.glow(ctx, x, top + 8, 34, COL.violet, 0.25);
    ctx.fillStyle = 'rgba(240,252,255,0.55)';
    for (var j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(x - hw + j * hw * 0.66 + Math.sin(clock * 3 + j) * 3, TROUGH + 4, 7 + Math.sin(clock * 4 + j) * 2, 0, TAU); ctx.fill(); }
  }
  function drawCloseout(ctx, o, x, Hf, cam, pal) {
    var y0 = TROUGH - Hf - 12, y1 = TROUGH - o.lo;
    TA.glow(ctx, x + o.L / 2, (y0 + y1) / 2, o.L * 0.7, COL.pink, 0.18);
    var cg = ctx.createLinearGradient(0, y0, 0, y1);
    cg.addColorStop(0, 'rgba(255,255,255,0.85)'); cg.addColorStop(0.5, hexA(pal.lip, 0.55)); cg.addColorStop(1, hexA(pal.f2, 0.25));
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(x - 6, y0 + 22); ctx.quadraticCurveTo(x + o.L / 2, y0 - 14, x + o.L + 6, y0 + 22);
    ctx.lineTo(x + o.L, y1); ctx.quadraticCurveTo(x + o.L / 2, y1 + 14, x, y1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.2;
    for (var q = 0; q < 6; q++) { var qx = x + 12 + q * (o.L - 24) / 5, u = (clock * 0.9 + q * 0.37) % 1; ctx.beginPath(); ctx.moveTo(qx, y0 + 16); ctx.lineTo(qx - 4, y0 + 16 + (y1 - y0 - 16) * u); ctx.stroke(); }
    drawFoam(ctx, x + 8, x + o.L - 8, y0 + 8, y1 - 6, cam, 1.8, 90);
    ctx.strokeStyle = hexA(COL.pink, 0.85); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.quadraticCurveTo(x + o.L / 2, y1 + 14, x + o.L, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 6, y0 + 20); ctx.quadraticCurveTo(x + o.L / 2, y0 - 16, x + o.L + 6, y0 + 20); ctx.stroke();
  }
  /* markers on the right edge for what is coming, at the height it will be */
  function drawAhead(ctx, o, x, Hf) {
    var near = C(1 - (x - W) / 560, 0, 1), a = (0.35 + 0.55 * near) * (0.75 + 0.25 * Math.sin(clock * 9)), col = ICOL[o.type], y;
    ctx.globalAlpha = a; ctx.fillStyle = col;
    if (o.type === 'closeout') {
      var y0 = TROUGH - Hf - 12, y1 = TROUGH - o.lo;
      ctx.fillRect(W - 7, y0, 5, y1 - y0);
      TA.text(ctx, '!', W - 18, (y0 + y1) / 2, 18, col, 'center', '800');
    } else {
      y = o.type === 'rock' ? TROUGH - o.h * 0.5 : TROUGH - objF(o, S.R.t) - (o.type === 'gull' ? 0 : 10);
      ctx.beginPath(); ctx.moveTo(W - 5, y); ctx.lineTo(W - 19, y - 9); ctx.lineTo(W - 19, y + 9); ctx.closePath(); ctx.fill();
      if (o.type === 'rock') ctx.fillRect(W - 6, TROUGH - o.h, 3, o.h);
    }
    ctx.globalAlpha = 1;
  }
  function drawGull(ctx, o, x, y) {
    var fl = Math.sin(clock * 11 + o.ph);
    TA.glow(ctx, x, y, 26, '#ffffff', 0.18);
    ctx.strokeStyle = '#f4fbff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 16, y - 6 * fl - 2); ctx.quadraticCurveTo(x - 8, y - 10 * fl - 6, x, y); ctx.quadraticCurveTo(x + 8, y - 10 * fl - 6, x + 16, y - 6 * fl - 2); ctx.stroke();
    ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.ellipse(x, y + 1, 8, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x - 13, y + 2); ctx.lineTo(x - 7, y + 3); ctx.fill();
    ctx.fillStyle = COL.pink; ctx.fillRect(x - 5, y - 1, 2, 2);
  }
  /* a surfer: board along the line, body upright and leaning into the turn */
  function drawSurfer(ctx, x, y, ang, flip, crouch, board, shirt, glowOn, armsUp, lean) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1.2, 1.2);
    if (glowOn) TA.glow(ctx, 0, -10, 40, board, 0.35);
    ctx.rotate(-ang);
    var sc = Math.abs(flip) < 0.18 ? (flip < 0 ? -0.18 : 0.18) : flip;
    ctx.scale(sc, 1);
    /* board */
    ctx.fillStyle = board; TA.rrect(ctx, -24, -2, 48, 7, 3.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-18, 0.5, 34, 1.6);
    ctx.fillStyle = hexA(board, 0.9); ctx.beginPath(); ctx.moveTo(-17, 5); ctx.lineTo(-13, 11); ctx.lineTo(-10, 5); ctx.fill();
    /* legs */
    var hipX = -1 + (lean || 0) * 3, hipY = -17 + crouch * 6;
    ctx.strokeStyle = '#e9f6ff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(-7 - crouch * 2, -9 + crouch * 1.5); ctx.lineTo(hipX, hipY);
    ctx.moveTo(9, -2); ctx.lineTo(8 + crouch * 2, -10 + crouch * 1.5); ctx.lineTo(hipX, hipY); ctx.stroke();
    /* torso stays nearer upright than the board */
    ctx.translate(hipX, hipY); ctx.rotate(ang * 0.6 + (lean || 0) * 0.25);
    ctx.strokeStyle = shirt; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1, -14 + crouch * 2); ctx.stroke();
    ctx.strokeStyle = '#e9f6ff'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (armsUp) { ctx.moveTo(1, -12); ctx.lineTo(-10, -22); ctx.moveTo(1, -12); ctx.lineTo(12, -22); }
    else { ctx.moveTo(1, -12); ctx.lineTo(-13, -7 - crouch * 3); ctx.moveTo(1, -12); ctx.lineTo(14, -14 + crouch * 2); }
    ctx.stroke();
    ctx.fillStyle = '#ffe2c4'; ctx.beginPath(); ctx.arc(2, -20 + crouch * 2, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1b1030'; ctx.beginPath(); ctx.arc(2, -22 + crouch * 2, 5, Math.PI, TAU); ctx.fill();
    ctx.restore();
  }
  function drawTrail(ctx, cam) {
    var t = S.trail;
    if (t.length < 3) return;
    ctx.lineCap = 'round';
    for (var i = 1; i < t.length; i++) {
      var a = i / t.length;
      ctx.strokeStyle = 'rgba(235,252,255,' + (a * 0.55).toFixed(3) + ')';
      ctx.lineWidth = 1 + a * 3.5;
      ctx.beginPath(); ctx.moveTo(t[i - 1].X - cam, TROUGH - t[i - 1].f + 3); ctx.lineTo(t[i].X - cam, TROUGH - t[i].f + 3); ctx.stroke();
    }
  }

  function draw(g, ctx) {
    if (!S) return;
    var st = stageOf(S.stage), pal = palOf(S.stage), Hf = S.wv.Hf, R = S.R;
    var cam = R.X - S.sx;
    var curlWorld = (S.phase === 'wipe' || S.phase === 'result' || S.phase === 'over') && S.wv.curlX != null ? S.wv.curlX : R.X - R.gap;
    var cx = curlWorld - cam;
    drawSky(ctx, pal);
    drawFar(ctx, pal, cam);
    drawWave(ctx, pal, Hf, cx, cam);
    var objs = S.wv.objs, i, o, x;
    for (i = 0; i < objs.length; i++) {
      o = objs[i]; x = objX(o, R.t) - cam;
      if (x < -120 || x > W + 140) continue;
      if (o.type === 'closeout') drawCloseout(ctx, o, x, Hf, cam, pal);
    }
    for (i = 0; i < objs.length; i++) {
      o = objs[i]; x = objX(o, R.t) - cam;
      if (x < -60 || x > W + 60) continue;
      if (o.type === 'rock') drawRock(ctx, o, x, pal);
      else if (o.type === 'surfer' && !o.gone) {
        var of = objF(o, R.t), oa = 0.25 * Math.sin(1.6 * (R.t - o.t0) + o.ph + 1.2);
        drawSurfer(ctx, x, TROUGH - of, oa, 1, 0.5, o.hue, '#4D8DFF', false, false, 0);
      }
    }
    /* the rider */
    if (S.phase === 'card') {
      var bob = Math.sin(clock * 3) * 3;
      drawSurfer(ctx, S.sx, TROUGH - R.f + bob, -0.4, 1, 0.8, COL.pink, COL.cyan, true, false, 0);
    } else if (S.phase === 'wipe' && S.wobj) {
      var w = S.wobj;
      ctx.save(); ctx.translate(w.bx, w.by); ctx.rotate(w.br); ctx.fillStyle = COL.pink; TA.rrect(ctx, -24, -3.5, 48, 7, 3.5); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.r);
      ctx.strokeStyle = '#e9f6ff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(0, 0); ctx.lineTo(10, 7); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.moveTo(-9, -16); ctx.lineTo(0, -10); ctx.lineTo(9, -16); ctx.stroke();
      ctx.fillStyle = '#ffe2c4'; ctx.beginPath(); ctx.arc(0, -18, 5, 0, TAU); ctx.fill();
      ctx.restore();
    } else if (S.phase === 'ride' || S.phase === 'kick') {
      drawTrail(ctx, cam);
      var hold = S.holdPrev, crouch = R.air ? 0.4 : hold ? 0.9 : 0.3;
      var ang = R.air ? R.pitch : R.th, flip = R.air ? Math.cos(R.ph) : 1;
      var ky = S.phase === 'kick' ? -S.phaseT * 30 : 0;
      ctx.globalAlpha = S.phase === 'kick' ? C(1.2 - S.phaseT, 0, 1) : 1;
      drawSurfer(ctx, S.sx, TROUGH - R.f + ky, ang, flip, crouch, COL.pink, COL.cyan, true, R.air && R.ph < R.spT, hold ? 1 : -1);
      ctx.globalAlpha = 1;
      if (R.air && R.spT > 0) {
        var prog = R.ph / R.spT;
        ctx.strokeStyle = hexA(COL.gold, 0.85); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(S.sx, TROUGH - R.f - 12, 30, -Math.PI / 2, -Math.PI / 2 + TAU * (R.ph % TAU === 0 && R.ph > 0 ? 1 : (R.ph % TAU) / TAU)); ctx.stroke();
        if (prog < 1) TA.text(ctx, 'finish the spin', S.sx, TROUGH - R.f - 54, 12, COL.gold, 'center', '700');
      }
    }
    drawCurl(ctx, pal, Hf, cx, cam);
    for (i = 0; i < objs.length; i++) {
      o = objs[i];
      x = objX(o, R.t) - cam;
      if (o.type === 'gull' && x > -40 && x <= W + 4) drawGull(ctx, o, x, TROUGH - objF(o, R.t));
      if (x > W + (o.type === 'closeout' ? 0 : 4) && x < W + 560 && !o.gone && S.phase === 'ride') drawAhead(ctx, o, x, Hf);
    }
    drawCurlMarker(ctx, cx, R.gap, Hf);
  }

  /* ---------- HUD and cards ---------- */
  function pill(ctx, x, y, w, h, fill, stroke) {
    TA.rrect(ctx, x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function panel(ctx, x, y, w, h, fill, stroke) {
    TA.rrect(ctx, x, y, w, h, 16); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function boardIcon(ctx, x, y, on, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5);
    TA.rrect(ctx, -10, -3, 20, 6, 3);
    ctx.fillStyle = on ? col : 'rgba(255,255,255,0.12)'; ctx.fill();
    ctx.restore();
  }
  function drawHud(g, ctx) {
    var st = stageOf(S.stage), pal = palOf(S.stage), R = S.R;
    /* ride progress */
    var prog = C(R.X / S.wv.len, 0, 1);
    pill(ctx, 16, 12, W - 32, 8, 'rgba(255,255,255,0.1)');
    pill(ctx, 16, 12, Math.max(8, (W - 32) * prog), 8, hexA(pal.acc, 0.8));
    ctx.fillStyle = COL.gold; ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W - 18, 6); ctx.lineTo(W - 18, 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 18, 6); ctx.lineTo(W - 8, 10); ctx.lineTo(W - 18, 14); ctx.fill();
    /* stage + waves left */
    TA.text(ctx, 'STAGE ' + (S.stage + 1) + ' · ' + st.name.toUpperCase(), 18, 40, 14, '#eaf2ff', 'left', '800');
    for (var i = 0; i < WAVES; i++) boardIcon(ctx, W - 30 - i * 24, 40, i < S.waves, COL.pink);
    /* goal */
    var goal = st.goal, have, need = goal[1];
    if (goal[0] === 'score') have = S.ride; else if (goal[0] === 'airs') have = S.airs; else if (goal[0] === 'spins') have = S.spins; else have = S.goalMet ? 1 : prog;
    var gp = goal[0] === 'ride' ? prog : C(have / need, 0, 1);
    TA.text(ctx, goalText(goal), 18, 62, 13, S.goalMet ? COL.gold : '#b9c7e6', 'left', '700');
    pill(ctx, 18, 72, 150, 6, 'rgba(255,255,255,0.1)');
    pill(ctx, 18, 72, Math.max(6, 150 * (S.goalMet ? 1 : gp)), 6, S.goalMet ? COL.gold : hexA(COL.gold, 0.7));
    if (S.goalMet) TA.text(ctx, '✓ DONE', 178, 75, 12, COL.gold, 'left', '800');
    else if (goal[0] !== 'ride') TA.text(ctx, have + ' / ' + need, 178, 75, 12, '#dfe6ff', 'left', '800');
    /* ride score and pocket multiplier */
    if (S.phase === 'ride' || S.phase === 'kick' || S.phase === 'wipe') {
      TA.text(ctx, 'RIDE', W - 18, 62, 11, '#9fb1d6', 'right', '800');
      TA.text(ctx, String(S.ride), W - 18, 82, 22, '#ffffff', 'right', '800');
      var m = mult(R.gap);
      if (m > 1 && S.phase === 'ride') {
        var c = m === 3 ? COL.gold : COL.cyan, pz = 1 + 0.06 * Math.sin(clock * 9);
        pill(ctx, W - 92, 96, 74, 24, hexA(c, 0.18), c);
        TA.text(ctx, 'POCKET x' + m, W - 55, 108.5, Math.round(12 * pz), c, 'center', '800');
      }
    }
  }
  function drawCallouts(g, ctx) {
    if (!S.callouts.length) return;
    var c = S.callouts[0], a = C(c.t / 0.25, 0, 1) * C((4.2 - c.t) / 0.4, 0, 1);
    var title = c.type === 'pocket' ? 'THE POCKET' : 'NEW: ' + NAME[c.type];
    var line = c.type === 'pocket' ? 'The closer you ride to the curl, the more points. Too close and it gets you.' : INTRO[c.type];
    var col = c.type === 'pocket' ? COL.gold : ICOL[c.type];
    var y = 132 - (1 - TA.ease(c.t * 4)) * 14;
    ctx.globalAlpha = a;
    panel(ctx, 30, y, W - 60, 64, 'rgba(8,10,18,0.84)', hexA(col, 0.8));
    TA.text(ctx, title, W / 2, y + 17, 15, col, 'center', '800');
    wrap(ctx, line, W / 2, y + 36, W - 96, 12.5, '#dfe8ff');
    ctx.globalAlpha = 1;
  }
  function wrap(ctx, str, x, y, maxW, size, color) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var tst = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(tst).width > maxW && line) { lines.push(line); line = words[i]; } else line = tst;
    }
    if (line) lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * (size + 4), size, color, 'center', '700');
    return lines.length;
  }
  function drawTutor(g, ctx) {
    if (!S.tut || S.phase !== 'ride' || S.stage !== 0 || S.waveNo !== 1 || S.tutSnaps >= 3 || S.callouts.length) return;
    var a = C(S.phaseT / 0.4, 0, 1) * C((9 - S.phaseT) / 0.6, 0, 1), p = riderScreen();
    ctx.globalAlpha = a * 0.92;
    var hold = S.holdPrev;
    var y = Math.min(p.y - 70, 440);
    pill(ctx, W / 2 - 150, 210, 300, 46, 'rgba(8,10,18,0.75)', hexA(COL.cyan, 0.6));
    TA.text(ctx, hold ? 'Holding: carving UP the face' : 'Hold to carve up · let go to drop', W / 2, 233, 15, hold ? COL.gold : '#eaf6ff', 'center', '800');
    ctx.strokeStyle = hexA(COL.gold, 0.9); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x + 34, y + 40); ctx.lineTo(p.x + 34, y + 10); ctx.moveTo(p.x + 26, y + 18); ctx.lineTo(p.x + 34, y + 8); ctx.lineTo(p.x + 42, y + 18); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function drawCard(g, ctx) {
    var st = stageOf(S.stage), pal = palOf(S.stage), t = S.phaseT;
    var a = C(t / 0.25, 0, 1) * C((S.cardDur - t) / 0.3, 0, 1);
    ctx.globalAlpha = a;
    if (S.cardBig) {
      ctx.fillStyle = 'rgba(5,7,14,0.45)'; ctx.fillRect(0, 0, W, H);
      var y = 190;
      panel(ctx, 28, y - 34, W - 56, 236, 'rgba(8,10,20,0.86)', hexA(pal.acc, 0.55));
      TA.text(ctx, st.final ? 'THE FINAL BEACH' : S.stage >= FINAL ? 'BEYOND TITAN' : 'STAGE ' + (S.stage + 1) + ' OF ' + FINAL, W / 2, y, 14, pal.acc, 'center', '800');
      TA.text(ctx, st.name, W / 2, y + 36, 34, '#ffffff', 'center', '800');
      pill(ctx, W / 2 - 150, y + 66, 300, 38, 'rgba(255,209,102,0.12)', hexA(COL.gold, 0.7));
      TA.text(ctx, 'Goal: ' + goalText(st.goal), W / 2, y + 85, 16, COL.gold, 'center', '800');
      var nw = st.intro && st.intro !== 'air' && st.intro !== 'titan' ? 'New on this beach: ' + NAME[st.intro].toLowerCase() : st.final ? 'A giant wave. Fall once and that wave is gone.' : st.intro === 'air' ? 'Fly off the lip: climb fast and steep.' : S.stage === 0 ? 'Ride close to the curl for x2 and x3 points.' : 'Every danger at once, a little faster each swell.';
      TA.text(ctx, nw, W / 2, y + 124, 13, '#cfdaf5', 'center', '700');
      for (var i = 0; i < WAVES; i++) boardIcon(ctx, W / 2 - 24 + i * 24, y + 156, i < S.waves, COL.pink);
      TA.text(ctx, '3 waves to reach the goal', W / 2, y + 178, 12, '#9fb1d6', 'center', '700');
    } else {
      panel(ctx, W / 2 - 130, 200, 260, 64, 'rgba(8,10,18,0.84)', hexA(pal.acc, 0.7));
      TA.text(ctx, 'WAVE ' + S.waveNo + ' · ' + S.waves + ' LEFT', W / 2, 220, 15, '#ffffff', 'center', '800');
      TA.text(ctx, goalText(st.goal), W / 2, 244, 13, COL.gold, 'center', '800');
    }
    ctx.globalAlpha = 1;
  }
  function drawResult(g, ctx) {
    var I = S.info, t = S.phaseT, a = C(t / 0.25, 0, 1);
    var st = stageOf(S.stage);
    ctx.globalAlpha = a;
    panel(ctx, 40, 186, W - 80, 118, 'rgba(8,10,18,0.86)', hexA(I.met ? COL.gold : I.finished ? COL.cyan : COL.red, 0.8));
    TA.text(ctx, I.finished ? 'RIDE COMPLETE' : 'WIPEOUT', W / 2, 210, 20, I.finished ? COL.cyan : COL.red, 'center', '800');
    if (!I.finished) TA.text(ctx, WHY[I.why] || '', W / 2, 234, 13, '#dfe6ff', 'center', '700');
    TA.text(ctx, 'Ride score ' + I.ride, W / 2, 258, 16, '#ffffff', 'center', '800');
    var line = I.met ? 'Goal reached!' : S.waves > 0 ? goalText(st.goal) + ' · ' + S.waves + (S.waves === 1 ? ' wave' : ' waves') + ' left' : 'No waves left';
    TA.text(ctx, line, W / 2, 284, 13, I.met ? COL.gold : '#b9c7e6', 'center', '800');
    ctx.globalAlpha = 1;
  }
  function drawClear(g, ctx) {
    var st = stageOf(S.stage), t = S.phaseT, a = C(t / 0.3, 0, 1) * C((S.clearDur - t) / 0.4, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,7,14,0.5)'; ctx.fillRect(0, 0, W, H);
    if (st.final) {
      var sc = 1 + 0.05 * Math.sin(clock * 5);
      TA.text(ctx, 'TITAN RIDDEN!', W / 2, 220, Math.round(40 * sc), COL.gold, 'center', '800');
      TA.text(ctx, 'You beat the big wave.', W / 2, 262, 17, '#ffffff', 'center', '800');
      TA.text(ctx, '+' + S.clearBonus + ' legend bonus', W / 2, 292, 16, COL.green, 'center', '800');
      TA.text(ctx, 'The open swells go on. How far can you ride?', W / 2, 330, 13, '#cfdaf5', 'center', '700');
    } else {
      TA.text(ctx, 'BEACH CLEARED', W / 2, 230, 32, COL.gold, 'center', '800');
      TA.text(ctx, st.name, W / 2, 266, 16, '#ffffff', 'center', '800');
      TA.text(ctx, '+' + S.clearBonus + ' beach bonus', W / 2, 296, 15, COL.green, 'center', '800');
      if (S.stage + 1 === FINAL - 1) TA.text(ctx, 'Next: the big wave', W / 2, 330, 14, COL.pink, 'center', '800');
    }
    ctx.globalAlpha = 1;
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawHud(g, ctx);
    if (S.phase === 'card') drawCard(g, ctx);
    else if (S.phase === 'result') drawResult(g, ctx);
    else if (S.phase === 'clear') drawClear(g, ctx);
    drawCallouts(g, ctx);
    drawTutor(g, ctx);
    if (S.banner && (S.phase === 'ride' || S.phase === 'kick')) {
      var b = S.banner, a = C(b.t / 0.15, 0, 1) * C((2.2 - b.t) / 0.4, 0, 1), sc = 1 + Math.max(0, 0.3 - b.t) * 1.2;
      ctx.globalAlpha = a;
      var by = S.callouts.length ? 238 : 168;
      TA.text(ctx, b.text, W / 2, by, Math.round(34 * sc), b.col, 'center', '800');
      TA.text(ctx, b.sub, W / 2, by + 28, 13, '#eaf2ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  function press(g) {
    if (S.phase === 'card' && S.phaseT > 0.45) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.15);
    else if (S.phase === 'result' && S.phaseT > 0.6) S.phaseT = S.resultDur;
    else if (S.phase === 'clear' && S.phaseT > 1.2) S.phaseT = S.clearDur;
  }

  if (/[?&]debug\b/.test(location.search)) window.__waveRide = { S: function () { return S; }, step: stepRider, clone: cloneRider, mult: mult, stage: stageOf, objX: objX, objF: objF, STEP: STEP,
    jump: function (k) { S.stage = k; TA.current.stat('lvl', k + 1); setupWave(TA.current, true); } };
  TA.run({
    slug: 'wave-ride', width: W, height: H, maxScale: 1.25,
    coachAt: 0.2,
    waitForInput: true,
    coach: 'Hold to carve up the wave, let go to drop. Ride near the curl for more points.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Seven beaches with a goal each, then Titan, the big wave. Ride on into the open swells after.' },
      { id: 'daily', label: "Today's run", hint: 'The same waves for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 23,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) { updSpray(dt); if (S.phase === 'wipe' || S.phase === 'over') S.wv.curlX = (S.wv.curlX || 0) + S.wv.P * dt; } },
    down: function (g) { press(g); },
    key: function (g, k) { if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'Enter') press(g); }
  });
})();
