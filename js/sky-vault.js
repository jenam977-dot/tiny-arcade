/* Sky Vault - a neon pole vault seen from the side, played as a season of
   meets. Tap in a steady rhythm to build run-up speed, press on the take-off
   mark to plant the pole, keep holding while it bends, and let go as the gold
   ring closes to push off over the bar.
   Six meets, each a few heights with its own venue: Night Trials (the first
   vault is guided: the game waits for you to plant and to let go), Neon Open
   (a stiff pole joins the soft one: pick one before each run), Harbour Wind
   (head- and tailwinds), Gale Point (crosswind gusts move the moment the ring
   closes), Skyline Classic (a moving bar that locks at your first stride) and
   the Sky Final against a rival, Kestrel. Win the title by clearing a height
   Kestrel misses; Endless then goes on as a record chase. Three misses at one
   height ends the run. Score = highest bar cleared, in cm.
   Every bar can be cleared: a perfect vault with the stiff pole clears it even
   in the worst wind allowed there (tests in testenv check this with the same
   functions). Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F7FF', dim: '#9AA3C7', red: '#FF5C7A'
  };
  var CROWD_COLS = [COL.violet, COL.blue, COL.cyan, COL.pink, COL.green, COL.gold];
  var RIVAL = 'KESTREL';

  /* ---------- physics + rules (pure; shared with tests) ---------- */
  var K = {
    G: 9.81, HC0: 1.0, BODY: 0.15, VTOP: 9.4, WK: 0.2, RUNWAY: 30, DSTAR: 3.0,
    ZONE_FAR: 4.4, ZONE_NEAR: 1.6, TSW: 0.8, KICK: 2.2, GAIN: 0.26, MASH: 0.15,
    XB: 0.45, HH: 2.0, STALL_T: 1.25, AUTO_REL: 0.30, MV_LO: -0.10, MV_HI: 0.12, MV_PER: 2.6
  };
  /* two poles: the soft one forgives timing, the stiff one gives height */
  var POLES = {
    soft: { id: 'soft', name: 'SOFT POLE', sub: 'easy timing', kp: 0.10, A: 0.12, w: 0.10, B: 0.40, stall: 3.4, bend: 1.25 },
    stiff: { id: 'stiff', name: 'STIFF POLE', sub: 'height, tight timing', kp: 0.50, A: 0.32, w: 0.035, B: 1.0, stall: 5.2, bend: 0.8 }
  };
  /* one stride tap; R is the run-up state, now is real seconds */
  function stride(R, now) {
    var res = { q: 1, kind: 'start' };
    if (R.lastTap == null) {
      R.v = Math.max(R.v, K.KICK); R.lastTap = now; R.taps = 1; R.q = 1; R.streak = 0;
      return res;
    }
    var d = now - R.lastTap;
    R.lastTap = now; R.taps++;
    if (R.skip) { R.skip = false; res.kind = 'steady'; return res; }
    if (d < K.MASH) {
      R.v = Math.max(1.5, R.v - 0.7); R.q = 0; R.streak = 0;
      res.q = 0; res.kind = 'mash'; return res;
    }
    var dev = R.ema ? Math.abs(d - R.ema) / R.ema : 0;
    var qs = 1 - C((dev - 0.05) / 0.25, 0, 1);
    var qc = d < 0.2 ? 1 - (0.2 - d) / 0.05 * 0.5 : d > 0.55 ? Math.max(0, 1 - (d - 0.55) / 0.4) : 1;
    var q = qs * qc, top = R.vtop * (0.55 + 0.45 * q);
    if (top > R.v) R.v += (top - R.v) * K.GAIN; else R.v += (top - R.v) * 0.35;
    R.ema = R.ema ? R.ema * 0.65 + d * 0.35 : d;
    R.q = q;
    if (q > 0.85) R.streak++; else R.streak = 0;
    res.q = q;
    res.kind = q > 0.85 ? 'steady' : d < 0.2 ? 'rushed' : d > 0.55 ? 'slow' : 'uneven';
    return res;
  }
  /* run-up motion for dt game seconds */
  function runStep(R, dt) {
    R.gap += dt;
    if (R.lastTap != null) {
      if (R.gap > 0.6) R.v = Math.max(0, R.v - 1.6 * dt);
      else R.v -= 0.02 * R.v * dt;
    }
    R.x += R.v * dt;
  }
  function newRunup(vtop) { return { x: -K.RUNWAY, v: 0, vtop: vtop, lastTap: null, ema: 0, q: 1, taps: 0, streak: 0, gap: 0, skip: false }; }
  function vtopFor(w) { return K.VTOP + K.WK * w; }
  /* speed at the ideal mark after perfectly even taps (0.28 s) - the best a run-up can give */
  var vpCache = {};
  function vPerfect(w) {
    var key = Math.round(w * 100);
    if (vpCache[key] != null) return vpCache[key];
    var R = newRunup(vtopFor(w)), t = 0, next = 0, h = 1 / 240;
    while (R.x < -K.DSTAR) {
      if (t >= next - 1e-9 && -R.x > K.ZONE_FAR + 0.3) { stride(R, t); R.gap = 0; next = t + 0.28; }
      runStep(R, h); t += h;
    }
    return (vpCache[key] = R.v);
  }
  /* the vault: speed v at plant, take-off distance D, hold fraction, release error dt (game s), pole power pw */
  function outcome(o) {
    var P = o.pole || POLES.soft;
    var err = o.D - K.DSTAR, pe = C(1 - P.kp * err * err, 0.5, 1);
    var ve = o.v * pe;
    var hb = K.HC0 + o.pw * ve * ve / (2 * K.G);
    var holdE = 0.84 + 0.16 * C(o.hold, 0, 1);
    var a = Math.abs(o.dt);
    var rel = P.A * Math.exp(-(o.dt / P.w) * (o.dt / P.w)) - P.B * Math.min(1, a / 0.30);
    var peak = hb * holdE + rel;
    var stall = ve < P.stall;
    return { peak: peak, ve: ve, pe: pe, hb: hb, holdE: holdE, rel: rel, stall: stall, clear: !stall && peak - K.BODY >= o.bar };
  }
  /* peak is linear in pw: solve for the pw that makes vault o reach target */
  function solvePw(o, target) {
    var a = Object.assign({}, o, { pw: 0 }), b = Object.assign({}, o, { pw: 1 });
    var p0 = outcome(a).peak, p1 = outcome(b).peak;
    return Math.max(0.3, (target - p0) / (p1 - p0));
  }
  /* pole rating so a PERFECT vault in the worst headwind allowed (windMax) clears bar by margin */
  function calibrate(pole, bar, margin, windMax) {
    return solvePw({ v: vPerfect(-(windMax || 0)), D: K.DSTAR, hold: 1, dt: 0, pole: pole }, bar + K.BODY + margin);
  }
  /* the guided first vault: even a slow jog, the earliest plant, a short hold
     and the latest release still clear it */
  function guidedPw(bar) {
    return solvePw({ v: 5.0, D: K.ZONE_FAR, hold: 0.3, dt: K.AUTO_REL, pole: POLES.soft }, bar + K.BODY + 0.05);
  }
  /* best height a pole can give (perfect vault) in this wind */
  function reachOf(pole, pw, wind) {
    return outcome({ v: vPerfect(wind || 0), D: K.DSTAR, hold: 1, dt: 0, pw: pw, pole: pole, bar: 0 }).peak - K.BODY;
  }
  function wind10(w) { var r = Math.floor(Math.abs(w) * 10 + 1e-9) / 10; return w < 0 ? -r : r; }

  /* the season: margins are what a perfect vault has to spare in the worst
     headwind allowed at that meet (ms soft pole, mt stiff pole) */
  var MEETS = [
    { name: 'NIGHT TRIALS', h: [2.00, 2.40, 2.80], ms: [0, 1.7, 1.45], mt: null, wind: 0, cross: 0, pal: 0, isNew: 'guide', assist: true },
    { name: 'NEON OPEN', h: [3.10, 3.40, 3.70], ms: [1.0, 0.6, 0.35], mt: [1.35, 1.0, 0.8], wind: 0, cross: 0, pal: 1, isNew: 'stiff' },
    { name: 'HARBOUR WIND', h: [3.90, 4.10, 4.30], ms: [0.2, 0.05, -0.1], mt: [0.45, 0.38, 0.32], wind: 1.5, cross: 0, pal: 2, isNew: 'wind' },
    { name: 'GALE POINT', h: [4.45, 4.60, 4.75], ms: [-0.1, -0.2, -0.25], mt: [0.32, 0.28, 0.25], wind: 1.0, cross: 0.11, pal: 3, isNew: 'cross' },
    { name: 'SKYLINE CLASSIC', h: [4.90, 5.05, 5.20], ms: [-0.3, -0.35, -0.4], mt: [0.25, 0.21, 0.18], wind: 0.9, cross: 0.07, moving: true, pal: 4, isNew: 'moving' },
    { name: 'SKY FINAL', h: [5.35, 5.50, 5.65, 5.80, 5.95], ms: [-0.45, -0.5, -0.55, -0.6, -0.65], mt: [0.16, 0.12, 0.09, 0.07, 0.05], wind: 0.8, cross: 0.06, pal: 5, isNew: 'rival', rival: true, final: true }
  ];
  var RECORD = { name: 'RECORD CHASE', wind: 0.8, cross: 0.08, pal: 6, isNew: 'record', record: true };
  function recordMargin(n) { return Math.max(0.02, 0.07 - 0.01 * n); }
  function condFor(m, rng) {
    return {
      wind: m.wind ? wind10((rng() * 2 - 1) * m.wind) : 0,
      cross: m.cross ? (rng() < 0.5 ? -1 : 1) * m.cross * (0.55 + 0.45 * rng()) : 0,
      mv: rng() * TAU
    };
  }
  function rivalFor(rng) {
    var r = rng(), out = r < 0.25 ? 1 : r < 0.72 ? 2 : 3, tries = [], mb = 0;
    for (var i = 0; i < out; i++) { var q = rng(), n = q < 0.6 ? 1 : q < 0.9 ? 2 : 3; tries.push(n); mb += n - 1; }
    return { out: out, tries: tries, missesBefore: mb, isOut: false, best: 0 };
  }
  /* Today's run: the same winds, gusts, bar phase and rival for everyone */
  function dailyPlan(rng) {
    var hs = MEETS.map(function (m) { return m.h.map(function () { return condFor(m, rng); }); });
    return { heights: hs, rival: rivalFor(rng) };
  }
  function poleLen(bar) { return Math.max(3.6, Math.min(5.2, bar - 0.5)); }
  var PHYS = {
    K: K, POLES: POLES, MEETS: MEETS, RECORD: RECORD, stride: stride, runStep: runStep, newRunup: newRunup, vtopFor: vtopFor,
    vPerfect: vPerfect, outcome: outcome, calibrate: calibrate, guidedPw: guidedPw, reachOf: reachOf, recordMargin: recordMargin,
    condFor: condFor, rivalFor: rivalFor, dailyPlan: dailyPlan, wind10: wind10
  };

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    S = {
      mi: 0, hi: 0, record: false, recN: 0, misses: 0, attempt: 0, cleared: 0, firstTry: 0, bestBar: 0, topSpeed: 0, marks: [],
      meetsWon: 0, plan: g.mode === 'daily' ? dailyPlan(g.rng) : null, rival: null, finalMisses: 0, finalMissesAt: 0,
      pole: 'soft', poles: false, triedStiff: false, champ: false, champNow: false, silver: false,
      phase: 'intro', phaseT: 0, cam: { x: 0.6, s: 58, sTarget: 58 }, crowd: [], stars: [], confetti: [], streaks: [],
      excite: 0, clapT: 0, msg: '', msgSub: '', msgSub2: '', msgCol: COL.white, msgT: 0, fb: '', fbCol: COL.white, fbT: 0,
      barFall: null, barWob: 0, runner: null, sw: null, fly: null, res: null, frameNow: 0, ringPulse: 0, beatT: 0,
      dead: false, overSent: false, frozen: null, ghost: null, fwT: 1.5, lastBeat: -1, pickT: 0, gustT: 0, wind: 0, cross: 0
    };
    if (S.plan) S.rival = S.plan.rival;
    var r = TA.rng(77);
    for (var i = 0; i < 170; i++) {
      var row = Math.floor(i / 34);
      S.crowd.push({ x: (i % 34) * 13 + (row % 2) * 6, row: row, ph: r() * TAU, col: CROWD_COLS[Math.floor(r() * 6)], jump: 0 });
    }
    for (var j = 0; j < 70; j++) S.stars.push({ x: r() * 900, y: r() * 280, s: 0.6 + r() * 1.4, tw: r() * TAU });
    for (var k = 0; k < 22; k++) S.streaks.push({ x: r() * W, y: 70 + r() * 420, l: 14 + r() * 30, sp: 0.6 + r() * 0.8 });
    setHeight(g);
  }
  function curMeet() { return S.record ? RECORD : MEETS[S.mi]; }
  function setHeight(g) {
    var m = curMeet(), soft = POLES.soft, stiff = POLES.stiff;
    S.guided = !S.record && S.mi === 0 && S.hi === 0;
    S.assist = !!m.assist;
    if (S.record) {
      S.nominal = Math.round((Math.max(S.bestBar, 5.35) + 0.10) * 100) / 100;
      var mt = recordMargin(S.recN);
      S.pw = { soft: calibrate(soft, S.nominal, mt - 0.7, m.wind), stiff: calibrate(stiff, S.nominal, mt, m.wind) };
      S.moving = (g.rng() < 0.35);
      S.poles = true;
    } else {
      S.nominal = m.h[S.hi];
      S.pw = {
        soft: S.guided ? guidedPw(S.nominal) : calibrate(soft, S.nominal, m.ms[S.hi], m.wind),
        stiff: m.mt ? calibrate(stiff, S.nominal, m.mt[S.hi], m.wind) : 0
      };
      S.moving = !!m.moving;
      S.poles = !!m.mt;
      if (m.rival && !S.rival) S.rival = rivalFor(g.rng);
    }
    if (!S.poles) S.pole = 'soft';
    S.bar = S.nominal;
    S.P = poleLen(S.nominal);
    S.misses = 0; S.attempt = 0; S.marks = [];
    S.finalMissesAt = S.finalMisses;
    S.cam.sTarget = Math.min(58, 450 / (S.nominal + 1.1));
    g.stat('bar', S.bar.toFixed(2) + ' m');
    paintTries(g);
    if (S.hi === 0) {
      S.phase = 'intro'; S.phaseT = 0; introSound(m);
      S.barFall = null; S.fly = null; S.sw = null; S.runner = newRunup(K.VTOP); S.wind = 0; S.cross = 0; S.moving = S.moving && true;
      S.locked = true;
      return;
    }
    afterIntro(g);
  }
  function afterIntro(g) {
    var m = curMeet();
    if (m.rival && S.rival && !S.rival.isOut) startRival(g);
    else newAttempt(g);
  }
  function paintTries(g) {
    var s = '';
    for (var i = 0; i < 3; i++) s += S.marks[i] === 'x' ? '✕' : S.marks[i] === 'o' ? '✓' : '·';
    g.stat('tries', s.split('').join(' '));
  }
  function newAttempt(g) {
    S.attempt++;
    var m = curMeet(), cond;
    if (S.plan && !S.record) cond = S.plan.heights[S.mi][S.hi];
    else cond = condFor(m, g.rng);
    S.wind = cond.wind; S.cross = cond.cross; S.mvPh = cond.mv;
    if (S.record && !S.plan && g.rng() < 0.5) S.cross = 0;
    S.locked = !S.moving; S.mvT = 0;
    S.bar = S.moving ? mvHeight() : S.nominal;
    S.runner = newRunup(vtopFor(S.wind));
    S.phase = 'ready'; S.phaseT = 0; S.sw = null; S.fly = null; S.res = null; S.barFall = null; S.frozen = null; S.ghost = null;
    S.legPh = 0; S.footT = 0; S.knocked = false; S.form = ''; S.formT = 0; S.plantInfo = null; S.lastBeat = -1;
    S.cam.x = S.runner.x + 1.8;
    g.timeScale = 1;
    g.stat('bar', S.nominal.toFixed(2) + ' m');
  }
  function mvHeight() {
    var f = 0.5 + 0.5 * Math.sin(S.mvPh + S.mvT * TAU / K.MV_PER);
    return Math.round((S.nominal + K.MV_LO + (K.MV_HI - K.MV_LO) * f) * 100) / 100;
  }
  function poleObj() { return POLES[S.pole]; }
  function curPw() { return S.pw[S.pole]; }

  /* ---------- rival (Sky Final) ---------- */
  function startRival(g) {
    var rv = S.rival, k = S.hi;
    var clears = k < rv.out, tries = clears ? rv.tries[k] : 3;
    S.ghost = { t: 0, clears: clears, tries: tries, shown: false };
    S.phase = 'rival'; S.phaseT = 0;
    S.runner = newRunup(K.VTOP); S.sw = null; S.fly = null; S.barFall = null;
    S.bar = S.nominal; S.locked = true; S.wind = 0; S.cross = 0;
    g.stat('bar', S.bar.toFixed(2) + ' m');
  }
  function endRival(g) {
    var gh = S.ghost, rv = S.rival;
    if (!gh) { newAttempt(g); return; }
    if (!gh.shown) rivalResult(g);
    if (!gh.clears) { rv.isOut = true; rv.outBar = S.nominal; }
    S.ghost = null;
    newAttempt(g);
  }
  function rivalResult(g) {
    var gh = S.ghost, rv = S.rival;
    gh.shown = true;
    if (gh.clears) {
      rv.best = S.nominal;
      fb(RIVAL + ' CLEARS ' + S.nominal.toFixed(2) + (gh.tries > 1 ? ' (TRY ' + gh.tries + ')' : ''), COL.pink);
      cheer(false, 0.6);
    } else {
      fb(RIVAL + ' MISSES: ✕ ✕ ✕', COL.green);
      groan(); clang();
      S.barWob = 1;
    }
  }

  /* ---------- sounds ---------- */
  function footSound(q) {
    TA.tone({ noise: true, f: 700 + 900 * q, f2: 160, d: 0.05, v: 0.12 });
    TA.tone({ f: 120, f2: 55, d: 0.07, type: 'sine', v: 0.16 + 0.1 * q });
  }
  function clap(v) { TA.tone({ noise: true, f: 2400, f2: 900, d: 0.04, v: v, hp: true, q: 0.8 }); }
  function cheer(big, k) {
    k = k == null ? 1 : k;
    TA.tone({ noise: true, f: 700, f2: 1500, d: big ? 1.6 : 1.1, v: (big ? 0.2 : 0.14) * k, q: 0.6 });
    TA.tone({ noise: true, f: 1800, f2: 1100, d: big ? 1.3 : 0.9, v: 0.08 * k, q: 0.9, at: 0.1 });
    for (var i = 0; i < 10; i++) TA.tone({ noise: true, f: 2600, f2: 1200, d: 0.035, v: 0.07 * k, hp: true, at: 0.2 + i * 0.09 + Math.random() * 0.04 });
  }
  function groan() { TA.tone({ noise: true, f: 900, f2: 300, d: 0.9, v: 0.12, q: 0.7 }); TA.tone({ f: 300, f2: 170, d: 0.7, type: 'sine', v: 0.08 }); }
  function clang() { TA.tone({ f: 880, d: 0.4, type: 'square', v: 0.07 }); TA.tone({ f: 1318, d: 0.3, type: 'triangle', v: 0.08, at: 0.02 }); TA.tone({ f: 660, d: 0.25, type: 'square', v: 0.05, at: 0.18 }); }
  function thunk(stiff) { TA.tone({ f: stiff ? 180 : 140, f2: 50, d: 0.16, type: 'sine', v: 0.32 }); TA.tone({ noise: true, f: 1200, f2: 200, d: 0.1, v: 0.18 }); }
  function creak(v, stiff) { TA.tone({ f: (stiff ? 260 : 180) + v * 10, f2: stiff ? 140 : 90, d: 0.5, type: 'triangle', v: 0.08 }); }
  function twang(stiff) {
    if (stiff) { TA.tone({ f: 330, f2: 990, d: 0.18, type: 'triangle', v: 0.16 }); TA.tone({ f: 660, d: 0.12, type: 'square', v: 0.05, at: 0.05 }); }
    else TA.tone({ f: 260, f2: 520, d: 0.14, type: 'sine', v: 0.18 });
  }
  function gustSound() { TA.tone({ noise: true, f: 300, f2: 1600, d: 0.5, v: 0.12, q: 2 }); TA.tone({ noise: true, f: 1400, f2: 500, d: 0.4, v: 0.08, q: 3, at: 0.25 }); }
  function lockSound() { TA.tone({ f: 700, f2: 1200, d: 0.08, type: 'square', v: 0.09 }); TA.tone({ f: 1400, d: 0.1, type: 'triangle', v: 0.08, at: 0.06 }); }
  function introSound(m) {
    var base = [392, 440, 349, 330, 466, 523, 587][m.pal] || 392;
    [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, base), d: 0.16, type: 'triangle', v: 0.12, at: 0.05 + i * 0.08 }); });
  }
  function fanfare() {
    [0, 2, 4, 7, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: i === 6 ? 0.6 : 0.18, type: 'square', v: 0.1, at: i * 0.12 }); TA.tone({ f: TA.note(s, 262), d: 0.2, type: 'triangle', v: 0.1, at: i * 0.12 }); });
  }

  /* ---------- input ---------- */
  function nowS() { return performance.now() / 1000; }
  function extraGame(g) { return C((performance.now() - S.frameNow) / 1000, 0, 0.05) * g.timeScale; }
  var CARD = { y: 184, h: 70, x: [22, 206], w: 172 };
  function poleHit(p) {
    if (p.y < CARD.y - 10 || p.y > CARD.y + CARD.h + 10) return null;
    if (p.x >= CARD.x[0] - 10 && p.x <= CARD.x[0] + CARD.w + 6) return 'soft';
    if (p.x >= CARD.x[1] - 6 && p.x <= CARD.x[1] + CARD.w + 10) return 'stiff';
    return null;
  }
  function pick(g, id) {
    if (!S.poles || S.phase !== 'ready') return;
    if (S.pole !== id) { S.pole = id; twang(id === 'stiff'); g.buzz(8); }
    else g.sfx('click');
    if (id === 'stiff') S.triedStiff = true;
    S.pickT = 0.4;
  }
  function press(g, p) {
    S.holding = true;
    var ph = S.phase;
    if (ph === 'intro') { if (S.phaseT > 0.5) { g.sfx('click'); afterIntro(g); } return; }
    if (ph === 'rival') { if (S.phaseT > 0.4) endRival(g); return; }
    if (ph === 'ready') {
      if (S.phaseT < 0.2) return;
      if (p && S.poles) { var hit = poleHit(p); if (hit) { pick(g, hit); return; } }
      startRun(g);
      return;
    }
    if (ph === 'run') {
      var D = -(S.runner.x + S.runner.v * extraGame(g));
      if (S.frozen === 'plant') D = K.DSTAR;
      if (D <= K.ZONE_FAR) plant(g, D); else doStride(g);
      return;
    }
    if (ph === 'swing') { S.sw.pressAt = S.sw.t; return; }
    if (ph === 'result' && S.phaseT > 0.7 && !S.dead) next(g);
  }
  function release(g) {
    S.holding = false;
    if (S.phase === 'swing' && S.sw.t >= S.sw.T * 0.45 && !S.sw.stall) {
      var t = S.frozen === 'release' ? S.sw.T : S.sw.t + extraGame(g);
      S.frozen = null;
      letGo(g, t);
    }
  }
  function startRun(g) {
    if (S.moving && !S.locked) {
      S.bar = mvHeight(); S.locked = true; lockSound();
      g.stat('bar', S.bar.toFixed(2) + ' m');
      fb('BAR LOCKED AT ' + S.bar.toFixed(2) + ' m', S.bar > S.nominal ? COL.gold : COL.cyan);
    }
    S.phase = 'run'; S.phaseT = 0;
    S.beatT = 0;
    doStride(g);
  }
  function doStride(g) {
    var R = S.runner, res = stride(R, nowS());
    R.gap = 0;
    var sp = scr(R.x, 0);
    S.footT = 1; S.legFlip = !S.legFlip;
    if (res.kind === 'mash') {
      S.form = 'TOO FAST'; S.formCol = COL.red; S.formT = 0.7;
      g.sfx('miss'); g.buzz(12);
      g.fx.spray(sp.x, sp.y - 2, '#6b6f99', 6, Math.PI * 1.15, 0.9, 90, 120);
      return;
    }
    footSound(res.q);
    if (res.kind === 'steady' || res.kind === 'start') {
      S.form = R.streak >= 6 ? 'STEADY x' + R.streak : 'STEADY'; S.formCol = R.streak >= 6 ? COL.gold : COL.green;
      if (R.streak >= 4) { S.clapT = 0.12; clap(0.05 + Math.min(0.06, R.streak * 0.006)); for (var i = 0; i < S.crowd.length; i += 3) S.crowd[i].jump = 0.25; }
      g.fx.spray(sp.x, sp.y - 2, R.streak >= 6 ? COL.gold : COL.cyan, 5 + Math.min(8, R.streak), Math.PI * 1.12, 0.6, 90 + R.v * 14, 120);
    } else {
      S.form = res.kind === 'rushed' ? 'RUSHED' : res.kind === 'slow' ? 'TOO SLOW' : 'UNEVEN'; S.formCol = COL.pink;
      g.fx.spray(sp.x, sp.y - 2, '#8f7bd6', 4, Math.PI * 1.12, 0.8, 80, 120);
    }
    S.formT = 0.7;
    if (R.v > S.topSpeed) S.topSpeed = R.v;
  }
  function plant(g, D) {
    var R = S.runner, pole = poleObj();
    S.frozen = null;
    var r = outcome({ v: R.v, D: D, hold: 1, dt: 0, pw: curPw(), bar: S.bar, pole: pole });
    var err = D - K.DSTAR;
    S.phase = 'swing'; S.phaseT = 0;
    var c0 = Math.min(Math.hypot(D, K.HH), S.P);
    S.sw = { t: 0, T: K.TSW + (S.cross || 0), D: D, v: R.v, err: err, pe: r.pe, ve: r.ve, held: 0, stall: r.stall, phi0: -Math.atan2(D, K.HH), c0: c0, rel: null, pressAt: 0, gust: !!S.cross };
    var good = Math.abs(err) <= (pole.id === 'stiff' ? 0.2 : 0.3);
    S.plantInfo = good ? 'PERFECT PLANT' : Math.abs(err) <= 0.6 ? (err > 0 ? 'A BIT EARLY' : 'A BIT LATE') : (err > 0 ? 'EARLY PLANT' : 'LATE PLANT');
    fb(S.plantInfo, good ? COL.gold : Math.abs(err) <= 0.6 ? COL.green : COL.pink);
    thunk(pole.id === 'stiff'); creak(r.ve, pole.id === 'stiff'); g.buzz(20);
    var bx = scr(0, 0);
    g.fx.spray(bx.x, bx.y, poleCol(pole.id), 18, -Math.PI / 2, 1.6, 220, 260);
    g.fx.shake(good ? 5 : 3, 0.18);
    if (good) g.fx.hitstop(0.05);
    if (S.sw.gust) { gustSound(); S.gustT = 2.2; }
  }
  function swingTop(sw) {
    var r = outcome({ v: sw.v, D: sw.D, hold: 1, dt: 0, pw: curPw(), bar: S.bar, pole: poleObj() });
    return r.peak;
  }
  function letGo(g, t) {
    var sw = S.sw;
    if (sw.rel != null) return;
    sw.rel = t;
    var hold = C(sw.held / (sw.T * 0.5), 0, 1);
    var dt = t - sw.T, pole = poleObj();
    var r = outcome({ v: sw.v, D: sw.D, hold: hold, dt: dt, pw: curPw(), bar: S.bar, pole: pole });
    var hp = handPos(sw, t);
    var peak = Math.min(r.peak, Math.max(S.bar + K.BODY + 0.95, hp.y + 0.5)); // big margins fly a little lower on screen
    var vy = Math.sqrt(2 * K.G * Math.max(0.03, peak - hp.y));
    var tUp = vy / K.G;
    var vx = C((K.XB + 0.15 - hp.x) / tUp, 0.4, 3.0);
    var rot0 = bodyAng(sw, t);
    S.fly = { x: hp.x, y: hp.y, vx: vx, vy: vy, t: 0, rot: rot0, rot0: rot0, tc: Math.max(0.2, tUp + 0.08), crossed: false, peak: hp.y, landed: false, poleAng: phiAt(sw, t), poleW: -0.4 };
    S.res = r; S.res.dt = dt; S.res.hold = hold;
    S.phase = 'fly'; S.phaseT = 0;
    var a = Math.abs(dt), good = pole.id === 'stiff' ? 0.03 : 0.05, ok = pole.id === 'stiff' ? 0.07 : 0.11;
    var info = a <= good ? 'PERFECT PUSH' : a <= ok ? (dt < 0 ? 'PUSH: EARLY' : 'PUSH: LATE') : (dt < 0 ? 'LET GO TOO EARLY' : 'LET GO TOO LATE');
    fb(info, a <= good ? COL.gold : a <= ok ? COL.green : COL.pink);
    g.sfx('whoosh');
    if (a <= good) { g.sfx('spring'); var sp = scr(hp.x, hp.y); g.fx.ring(sp.x, sp.y, COL.gold, 50, 0.4); }
  }
  function fb(s, c) { S.fb = s; S.fbCol = c; S.fbT = 1.6; }

  function phiTop(sw) {
    var pk = swingTop(sw);
    if (sw.stall) return sw.phi0 + 0.45;
    return pk > S.P ? 0.06 : -Math.acos(C(pk / S.P, 0.55, 1)) * 0.9;
  }
  function ease(s) { s = C(s, 0, 1); return s * s * (3 - 2 * s); }
  function phiAt(sw, t) {
    if (sw.top == null) sw.top = phiTop(sw);
    var s = t / sw.T;
    if (sw.stall) return s < 0.8 ? sw.phi0 + (sw.top - sw.phi0) * ease(s / 0.8) : sw.top - (s - 0.8) * 1.6 * (s - 0.8);
    if (s <= 1) return sw.phi0 + (sw.top - sw.phi0) * (0.15 * s + 0.85 * ease(s));
    return sw.top + (t - sw.T) * 0.9;
  }
  function chordAt(sw, t) {
    var s = t / sw.T, P = S.P;
    var B = C((0.06 + 0.0025 * sw.ve * sw.ve) * poleObj().bend, 0.04, 0.34) * P;
    var w = Math.PI / sw.T, z = 0.5;
    var c = P - B * Math.exp(-z * t) * Math.sin(w * t);
    if (s < 0.1) c = TA.lerp(sw.c0, c, s / 0.1);
    return Math.min(P, c);
  }
  function bendAt(sw, t) {
    var P = S.P, c = chordAt(sw, t);
    var b = Math.sqrt(Math.max(0, 3 * c * (P - c) / 8));
    if (t > sw.T) b -= 0.08 * P * Math.exp(-3 * (t - sw.T)) * Math.sin(Math.PI * 2 * (t - sw.T) / 0.35);
    if (sw.gust) b += 0.05 * Math.sin(t * 23) * C(1 - Math.abs(t - sw.T * 0.6) * 2, 0, 1);
    return b;
  }
  function handPos(sw, t) { var c = chordAt(sw, t), p = phiAt(sw, t); return { x: c * Math.sin(p), y: c * Math.cos(p) }; }
  function bodyAng(sw, t) {
    var hold = C(sw.held / (sw.T * 0.5), 0, 1), s = C(t / sw.T, 0, 1.4);
    var reach = 1.3 + 1.85 * hold;
    return -0.35 + (reach + 0.35) * ease(s * 1.05);
  }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    S.frameNow = performance.now();
    S.phaseT += raw;
    if (S.fbT > 0) S.fbT -= raw;
    if (S.formT > 0) S.formT -= raw;
    if (S.msgT > 0) S.msgT -= raw;
    if (S.pickT > 0) S.pickT -= raw;
    if (S.gustT > 0) S.gustT -= raw;
    if (S.barWob > 0) S.barWob = Math.max(0, S.barWob - raw * 1.2);
    S.footT = Math.max(0, S.footT - raw * 5);
    S.excite = Math.max(0, S.excite - raw * 0.25);
    S.ringPulse += raw;
    ambient(g, raw);
    var ph = S.phase, R = S.runner;
    if (ph === 'intro') {
      g.timeScale = 1;
      if (S.phaseT > 6) afterIntro(g);
    } else if (ph === 'rival') {
      g.timeScale = 1;
      updateGhost(g, raw);
    } else if (ph === 'ready') {
      g.timeScale = 1;
      if (S.moving && !S.locked) {
        var prev = S.bar;
        S.mvT += raw; S.bar = mvHeight();
        if (Math.round(prev * 20) !== Math.round(S.bar * 20)) TA.tone({ f: 500 + (S.bar - S.nominal) * 2400, d: 0.03, type: 'sine', v: 0.03 });
      }
    } else if (ph === 'run') {
      var slow = S.assist ? 0.35 : 0.5;
      if (S.frozen === 'plant') {
        g.timeScale = TA.lerp(g.timeScale, 0, 1 - Math.exp(-raw * 20));
      } else {
        runStep(R, dt);
        if (S.guided && R.lastTap != null) R.v = Math.max(R.v, 5.0);
        S.legPh += dt * R.v / 1.9;
        var D = -R.x;
        g.timeScale = D < 6.5 ? TA.lerp(g.timeScale, slow, 1 - Math.exp(-raw * 10)) : 1;
        if (S.guided && D <= K.DSTAR) { R.x = -K.DSTAR; S.frozen = 'plant'; g.sfx('tick'); }
        if (R.v > S.topSpeed) S.topSpeed = R.v;
        if (D <= K.ZONE_NEAR) failAttempt(g, 'runthrough');
        else if (R.lastTap != null && R.v < 0.3 && S.phaseT > 1.5) failAttempt(g, 'stopped');
        if (S.assist && R.lastTap != null && S.phase === 'run') {
          S.beatT += raw;
          var b = Math.floor(S.beatT / 0.3);
          if (b !== S.lastBeat && -R.x > K.ZONE_FAR + 1) { S.lastBeat = b; TA.tone({ f: b % 4 ? 1500 : 1900, d: 0.02, type: 'square', v: 0.035 }); }
        }
      }
    } else if (ph === 'swing') {
      var sw = S.sw;
      if (S.frozen === 'release') {
        g.timeScale = TA.lerp(g.timeScale, 0, 1 - Math.exp(-raw * 20));
      } else {
        g.timeScale = TA.lerp(g.timeScale, S.assist ? 0.35 : 0.45, 1 - Math.exp(-raw * 12));
        if (S.holding && sw.t < sw.T * 0.5) sw.held += Math.min(dt, sw.T * 0.5 - sw.t);
        sw.t += dt;
        if (S.guided && S.holding && !sw.stall && sw.t >= sw.T) { sw.t = sw.T; S.frozen = 'release'; g.sfx('tick'); }
        else if (sw.stall && sw.t > sw.T * K.STALL_T) {
          var hp = handPos(sw, sw.t);
          S.fly = { x: hp.x, y: hp.y, vx: -1.2, vy: 0, t: 0, rot: bodyAng(sw, sw.t), crossed: false, peak: hp.y, landed: false, poleAng: phiAt(sw, sw.t), poleW: -1.2, stall: true };
          S.res = { stall: true, clear: false, peak: hp.y, ve: sw.ve, pe: sw.pe, holdE: 1, rel: 0, dt: 0, hold: 1 };
          S.phase = 'fly'; S.phaseT = 0;
        } else if (!sw.stall && sw.t > sw.T + K.AUTO_REL) letGo(g, sw.t);
      }
    } else if (ph === 'fly') {
      updateFly(g, dt, raw);
    } else if (ph === 'result') {
      g.timeScale = 1;
      if (S.fly && !S.fly.landed) updateFly(g, dt, raw);
      if (S.dead && S.phaseT > (S.champ ? 3.4 : 1.6) && !S.overSent) { S.overSent = true; endRun(g); }
      if (!S.dead && S.phaseT > (S.champNow ? 4.5 : 2.8)) next(g);
    }
    if (S.barFall) {
      var bf = S.barFall; bf.vy -= K.G * dt; bf.y += bf.vy * dt; bf.rot += bf.w * dt;
      if (bf.y < 0.85) { bf.y = 0.85; bf.vy = -bf.vy * 0.25; bf.w *= 0.4; }
    }
    updateCam(g, raw);
  }
  /* crowd, confetti, streaks, fireworks: also on the start and game-over screens */
  function ambient(g, raw) {
    for (var i = 0; i < S.crowd.length; i++) { var c = S.crowd[i]; c.ph += raw * (1.5 + 5 * S.excite); if (c.jump > 0) c.jump -= raw; }
    updateConfetti(raw);
    var m = curMeet(), wv = (S.wind || 0) + (S.cross ? (S.cross > 0 ? 1.2 : -1.2) : 0);
    var sp = 120 + Math.abs(wv) * 160;
    for (var k = 0; k < S.streaks.length; k++) {
      var s = S.streaks[k];
      s.x += (wv >= 0 ? 1 : -1) * sp * s.sp * raw;
      if (S.cross) s.y += Math.sin(S.ringPulse * 3 + k) * 20 * raw;
      if (s.x > W + 40) s.x = -40;
      if (s.x < -40) s.x = W + 40;
    }
    if (m.pal >= 5) {
      S.fwT -= raw;
      var busy = !(S.phase === 'intro' || S.phase === 'rival' || S.phase === 'result');
      if (S.fwT <= 0) {
        S.fwT = (S.champ ? 0.45 : 1.8) + Math.random() * (S.champ ? 0.5 : 1.6);
        if (!busy && g.fx.parts.length < 300 && g.state() === 'play') {
          var fx0 = 40 + Math.random() * (W - 80), fy = 110 + Math.random() * 70, col = CROWD_COLS[Math.floor(Math.random() * 6)];
          g.fx.burst(fx0, fy, col, S.champ ? 30 : 18, 150, 2.2, 1.0);
          g.fx.ring(fx0, fy, col, 40, 0.5);
          TA.tone({ noise: true, f: 900, f2: 120, d: 0.35, v: S.champ ? 0.1 : 0.05 });
        }
      }
    }
  }
  function updateGhost(g, raw) {
    var gh = S.ghost;
    if (!gh) return;
    gh.t += raw;
    var dur = 1.5;
    if (!gh.shown && gh.t > dur * 0.62) rivalResult(g);
    if (gh.t > dur + 1.6) endRival(g);
  }
  function updateFly(g, dt, raw) {
    var f = S.fly;
    if (f.poleAng != null) { f.poleW -= 2.2 * dt; f.poleAng += f.poleW * dt; }
    if (f.landed) return;
    f.t += dt;
    f.vy -= K.G * dt; f.x += f.vx * dt; f.y += f.vy * dt;
    f.vx += (S.wind || 0) * 0.04 * dt;
    if (f.y > f.peak) f.peak = f.y;
    if (f.stall) f.rot -= 1.5 * dt;
    else if (f.t < f.tc) f.rot = f.rot0 + (1.6 * Math.PI - f.rot0) * ease(f.t / f.tc);
    else f.rot += 1.6 * dt;
    var near = !f.stall && Math.abs(f.x - K.XB) < 0.9 && f.y > S.bar - 0.6;
    if (S.phase === 'fly') g.timeScale = TA.lerp(g.timeScale, near ? 0.28 : 0.65, 1 - Math.exp(-raw * 8));
    if (!f.crossed && f.x >= K.XB && !f.stall) {
      f.crossed = true;
      if (S.res.clear) clearFx(g);
      else if (S.res.peak - K.BODY > S.bar - 0.45) { S.knocked = true; knockFx(g); }
      else { groan(); g.fx.shake(3, 0.15); }
    }
    var floor = f.x > 0.35 ? 0.95 : 0.55;
    if (f.vy < 0 && f.y <= floor) {
      f.y = floor; f.landed = true;
      var p = scr(f.x, f.y);
      g.sfx('land'); g.fx.burst(p.x, p.y + 8, f.x > 0.35 ? COL.pink : COL.dim, 14, 140, 2.5);
      g.fx.shake(4, 0.15);
      if (S.phase === 'fly') {
        if (f.stall) failAttempt(g, 'stall');
        else if (!f.crossed) failAttempt(g, 'back');
        else if (S.res.clear) succeed(g); else failAttempt(g, S.knocked ? 'knock' : 'under');
      }
    }
  }
  function clearFx(g) {
    var p = scr(K.XB, S.bar);
    g.fx.flash(COL.cyan, 0.18);
    g.fx.ring(p.x, p.y, COL.cyan, 90, 0.5);
    g.fx.burst(p.x, p.y, COL.cyan, 22, 260, 2.6);
    cheer(S.res.peak - K.BODY - S.bar > 0.25);
    S.excite = 1;
    for (var i = 0; i < S.crowd.length; i++) S.crowd[i].jump = 0.8 + Math.random() * 0.8;
    spawnConfetti(p.x, p.y - 30);
  }
  function knockFx(g) {
    var p = scr(K.XB, S.bar);
    S.barFall = { y: S.bar, vy: 0.8, rot: 0, w: (Math.random() < 0.5 ? -1 : 1) * 2.5 };
    clang(); groan(); g.fx.shake(6, 0.25); g.buzz(30);
    g.fx.burst(p.x, p.y, COL.pink, 16, 200, 2.4);
  }
  function succeed(g) {
    var r = S.res, by = Math.round((r.peak - K.BODY - S.bar) * 100), m = curMeet();
    S.cleared++;
    if (S.attempt === 1) S.firstTry++;
    S.marks.push('o'); paintTries(g);
    if (S.bar > S.bestBar) S.bestBar = S.bar;
    g.setScore(Math.round(S.bestBar * 100));
    g.sfx('win');
    S.msg = 'CLEARED ' + S.bar.toFixed(2) + ' m'; S.msgCol = COL.cyan;
    S.msgSub = (by > 60 ? 'with room to spare' : by > 0 ? 'with ' + by + ' cm to spare' : 'just over!') + (S.attempt === 1 ? '  ·  first try' : '');
    S.msgSub2 = '';
    if (S.record) { S.recN++; S.msgSub2 = 'RECORD HEIGHT ' + S.recN; }
    else if (m.final && S.rival && S.rival.isOut) champion(g, false);
    else if (S.hi + 1 >= m.h.length) { S.msgSub2 = 'MEET WON: ' + m.name; g.sfx('power'); }
    S.msgT = S.champ ? 4.5 : 2.8;
    S.phase = 'result'; S.phaseT = 0; S.won = true;
  }
  function champion(g, countback) {
    S.champ = true; S.meetsWon++;
    S.msg = countback ? 'CHAMPION ON COUNTBACK' : 'SKY CHAMPION!'; S.msgCol = COL.gold;
    S.msgSub2 = 'You beat ' + cap(RIVAL) + (S.rival.best ? ' (' + S.rival.best.toFixed(2) + ' m)' : '');
    fanfare(); cheer(true);
    g.fx.flash(COL.gold, 0.3); g.fx.shake(6, 0.3);
    for (var i = 0; i < 4; i++) spawnConfetti(60 + i * 90, 160);
    S.fwT = 0.1;
    if (g.mode === 'daily' || countback) S.dead = true;
    else S.champNow = true;
  }
  function startRecord(g) {
    S.record = true; S.mi = MEETS.length; S.hi = 0; S.recN = 0;
    setHeight(g);
  }
  function lossReason() {
    var r = S.res, sw = S.sw, why = [], pole = poleObj();
    var vp = vPerfect(S.wind);
    why.push([1 - (sw.v / vp) * (sw.v / vp), 'Need more speed: tap in a steady beat']);
    why.push([1 - r.pe * r.pe, sw.err > 0 ? 'Planted too early: wait for the ring to close' : 'Planted too late: press as the ring closes']);
    why.push([(pole.A - r.rel) / 4, r.dt < 0 ? 'Let go too early: wait for the gold ring' : 'Let go too late: release as the ring closes']);
    why.push([(1 - r.holdE) * 1.2, 'Keep holding while the pole bends']);
    why.sort(function (a, b) { return b[0] - a[0]; });
    var reach = reachOf(pole, curPw(), S.wind);
    if (pole.id === 'soft' && S.poles && reach < S.bar + 0.12) return 'The soft pole can\'t reach this: try the stiff one';
    return why[0][1];
  }
  function failAttempt(g, kind) {
    S.misses++; S.marks.push('x'); paintTries(g);
    if (curMeet().final) S.finalMisses++;
    var title = { knock: 'BAR DOWN', under: 'UNDER THE BAR', back: 'FELL SHORT', stall: 'STALLED', runthrough: 'NO PLANT', stopped: 'NO RUN' }[kind] || 'MISS';
    var sub;
    if (kind === 'runthrough') sub = 'Press as the ring closes on the green mark';
    else if (kind === 'stopped') sub = 'Keep tapping to run';
    else if (kind === 'stall') sub = poleObj().id === 'stiff' ? 'The stiff pole needs more speed to swing up' : 'Not enough speed to swing the pole up';
    else sub = lossReason();
    if (kind === 'runthrough' || kind === 'stopped') { g.sfx('miss'); groan(); }
    S.msg = title; S.msgSub = sub; S.msgSub2 = ''; S.msgCol = COL.pink; S.msgT = 2.8;
    S.phase = 'result'; S.phaseT = 0; S.won = false;
    g.timeScale = 1;
    if (S.misses >= 3) {
      S.dead = true;
      var m = curMeet();
      if (m.final && S.rival && S.rival.isOut && S.finalMissesAt < S.rival.missesBefore) { S.msgT = 4.5; champion(g, true); return; }
      g.sfx('lose');
      if (m.final) { S.silver = true; S.msgSub2 = S.rival && S.rival.isOut ? 'Tied with ' + cap(RIVAL) + ': silver on countback' : 'Silver at the Sky Final'; }
    }
  }
  function next(g) {
    if (S.dead) return;
    if (S.won) {
      if (S.champNow) { S.champNow = false; startRecord(g); return; }
      S.hi++;
      var m = curMeet();
      if (!S.record && S.hi >= m.h.length) {
        S.mi++; S.hi = 0; S.meetsWon++;
        if (S.mi >= MEETS.length) { startRecord(g); return; }
      }
      setHeight(g);
    } else newAttempt(g);
  }
  function endRun(g) {
    var m = curMeet(), where = S.record ? 'the record chase' : 'Meet ' + (S.mi + 1) + ', ' + cap(m.name);
    var title, msg;
    if (S.champ && g.mode === 'daily') { title = "Today's champion!"; msg = 'You won the Sky Final. Best clearance ' + S.bestBar.toFixed(2) + ' m.'; }
    else if (S.champ && !S.record) { title = 'Champion on countback'; msg = 'Tied on height with fewer misses than ' + cap(RIVAL) + '.'; }
    else if (S.champ) { title = 'Champion · ' + S.bestBar.toFixed(2) + ' m'; msg = 'Sky Final won, then a record chase to ' + S.bestBar.toFixed(2) + ' m.'; }
    else if (S.silver) { title = 'Silver at the Sky Final'; msg = cap(RIVAL) + ' took the title with ' + (S.rival.best ? S.rival.best.toFixed(2) + ' m' : 'the first height') + '. Clear a height ' + cap(RIVAL) + ' misses to win.'; }
    else if (S.bestBar) { title = 'Out at ' + S.bar.toFixed(2) + ' m'; msg = 'Reached ' + where + '. Best clearance ' + S.bestBar.toFixed(2) + ' m.'; }
    else { title = 'Out at ' + S.bar.toFixed(2) + ' m'; msg = 'Tap with the beat, press as the ring closes on the mark, let go as the gold ring closes.'; }
    g.over({
      title: title, message: msg,
      stats: [['Meets won', S.meetsWon + ' of ' + MEETS.length], ['Heights cleared', S.cleared], ['First-try clears', S.firstTry]],
      delay: 700
    });
  }
  function cap(s) { return s.toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); }); }
  function updateCam(g, raw) {
    var c = S.cam, ph = S.phase, tx;
    c.s = TA.lerp(c.s, c.sTarget || 58, 1 - Math.exp(-raw * 3));
    if (ph === 'ready' || ph === 'run') {
      var rx = S.runner.x, D = -rx;
      tx = rx + 1.8 + 0.3 * C((8 - D) / 5, 0, 1);
      if (ph === 'ready') { c.x = TA.lerp(c.x, tx, 1 - Math.exp(-raw * 5)); return; }
      c.x = tx;
    } else {
      tx = ph === 'swing' ? 0.2 : ph === 'intro' || ph === 'rival' ? 0.6 : 0.9;
      c.x = TA.lerp(c.x, tx, 1 - Math.exp(-raw * 2.2));
    }
  }
  /* world (m) -> screen (px) */
  var GY = 562;
  function scr(x, y) { return { x: (x - S.cam.x) * S.cam.s + W * 0.5, y: GY - y * S.cam.s }; }

  /* ---------- confetti ---------- */
  function spawnConfetti(x, y) {
    for (var i = 0; i < 46 && S.confetti.length < 160; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, s = 140 + Math.random() * 260;
      S.confetti.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * TAU, w: (Math.random() - 0.5) * 14, life: 1.8 + Math.random(), col: CROWD_COLS[i % 6] });
    }
  }
  function updateConfetti(dt) {
    for (var i = S.confetti.length - 1; i >= 0; i--) {
      var p = S.confetti[i]; p.life -= dt;
      if (p.life <= 0) { S.confetti.splice(i, 1); continue; }
      p.vx *= Math.exp(-1.8 * dt); p.vy = p.vy * Math.exp(-1.8 * dt) + 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt;
    }
  }

  /* ---------- drawing ---------- */
  /* one look per meet: sky, far skyline and accent colours */
  var PALS = [
    { s0: '#04050D', s1: '#171338', s2: '#080A12', acc: COL.violet, acc2: COL.cyan, far: 'hills' },
    { s0: '#030713', s1: '#0D1F48', s2: '#080A12', acc: COL.blue, acc2: COL.cyan, far: 'city' },
    { s0: '#02101A', s1: '#0A2E3E', s2: '#06111A', acc: COL.cyan, acc2: COL.green, far: 'harbour' },
    { s0: '#0D0514', s1: '#3D1645', s2: '#0B0812', acc: COL.pink, acc2: COL.violet, far: 'cliff' },
    { s0: '#05070F', s1: '#2C2244', s2: '#0A0A14', acc: COL.gold, acc2: COL.blue, far: 'towers' },
    { s0: '#06030E', s1: '#2E1555', s2: '#090612', acc: COL.gold, acc2: COL.pink, far: 'arena' },
    { s0: '#020A0C', s1: '#0E302C', s2: '#060A10', acc: COL.green, acc2: COL.cyan, far: 'aurora' }
  ];
  var FAR = (function () {
    var r = TA.rng(91), out = { city: [], towers: [], cranes: [], hills: [] };
    for (var x = 0; x < 900; x += 26 + Math.floor(r() * 22)) out.city.push({ x: x, w: 22 + r() * 22, h: 50 + r() * 110, lit: r() });
    for (var t = 0; t < 900; t += 70 + Math.floor(r() * 60)) out.towers.push({ x: t, w: 10 + r() * 14, h: 120 + r() * 120, ph: r() * TAU });
    for (var c = 0; c < 900; c += 150 + Math.floor(r() * 80)) out.cranes.push({ x: c, h: 90 + r() * 50, arm: 50 + r() * 40, dir: r() < 0.5 ? -1 : 1 });
    for (var h = 0; h <= 900; h += 30) out.hills.push(40 + Math.sin(h * 0.011) * 22 + Math.sin(h * 0.031 + 1) * 10 + r() * 6);
    return out;
  })();
  var gradCache = {};
  function draw(g, ctx) {
    if (!S) return;
    var c = S.cam, m = curMeet(), pal = PALS[m.pal] || PALS[0], gk = m.pal;
    if (!gradCache[gk]) {
      var gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, pal.s0); gr.addColorStop(0.5, pal.s1); gr.addColorStop(1, pal.s2);
      gradCache[gk] = gr;
    }
    ctx.fillStyle = gradCache[gk]; ctx.fillRect(0, 0, W, H);
    var px = c.x * 4;
    for (var i = 0; i < S.stars.length; i++) {
      var st = S.stars[i], sx = ((st.x - px) % 900 + 900) % 900 - 250;
      if (sx < -5 || sx > W + 5) continue;
      ctx.globalAlpha = 0.3 + 0.35 * Math.sin(S.ringPulse * 1.3 + st.tw);
      ctx.fillStyle = '#c9d6ff'; ctx.fillRect(sx, st.y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    drawFar(ctx, c, pal);
    drawStadium(ctx, c, pal);
    drawStreaks(ctx);
    drawGround(ctx, c, pal);
    drawPit(ctx);
    drawStandards(ctx, true);
    if (S.phase === 'rival') drawGhost(ctx);
    drawVaulter(g, ctx);
    drawStandards(ctx, false);
    for (var k = 0; k < S.confetti.length; k++) {
      var p = S.confetti[k];
      ctx.save(); ctx.globalAlpha = C(p.life, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.col; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore();
    }
  }
  function wrapX(x, span) { return ((x % span) + span) % span; }
  /* far skyline: the still parts are painted once per venue into a 900 px
     strip that wraps; lights, beams and the aurora move on top of it */
  var FAR_TOP = 96, farCache = {};
  function farLayer(kind) {
    if (farCache[kind] !== undefined) return farCache[kind];
    var cv = null;
    try {
      cv = document.createElement('canvas'); cv.width = 900; cv.height = 306 - FAR_TOP;
      var c2 = cv.getContext('2d');
      if (!c2 || !c2.fillRect) cv = null; else paintFar(c2, kind, 306 - FAR_TOP);
    } catch (e) { cv = null; }
    farCache[kind] = cv;
    return cv;
  }
  function paintFar(ctx, kind, base) {
    var i, k, x;
    if (kind === 'hills' || kind === 'aurora') {
      ctx.fillStyle = kind === 'aurora' ? '#0A2A27' : '#1E1746';
      ctx.beginPath(); ctx.moveTo(0, base);
      for (i = 0; i < FAR.hills.length; i++) ctx.lineTo(i * 30, base - FAR.hills[i % (FAR.hills.length - 1)]);
      ctx.lineTo(900, base); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = kind === 'aurora' ? 'rgba(163,230,53,0.35)' : 'rgba(139,92,246,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (i = 0; i < FAR.hills.length; i++) ctx.lineTo(i * 30, base - FAR.hills[i % (FAR.hills.length - 1)]);
      ctx.stroke();
      return;
    }
    if (kind === 'cliff') {
      var cy = function (x) { return base - 60 - Math.abs(Math.sin(x * 0.013963)) * 70 - ((x / 20) % 3) * 6; };
      ctx.fillStyle = '#341440';
      ctx.beginPath(); ctx.moveTo(0, base);
      for (x = 0; x <= 900; x += 20) ctx.lineTo(x, cy(x));
      ctx.lineTo(900, base); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(244,114,182,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); for (x = 0; x <= 900; x += 20) ctx.lineTo(x, cy(x)); ctx.stroke();
      return;
    }
    for (k = -1; k <= 1; k++) {
      var sh = k * 900;
      if (kind === 'city' || kind === 'arena') {
        for (i = 0; i < FAR.city.length; i++) {
          var bd = FAR.city[i]; x = bd.x + sh;
          var hgt = kind === 'arena' ? bd.h * 0.6 : bd.h;
          ctx.fillStyle = kind === 'arena' ? '#170C2C' : '#0B1634'; ctx.fillRect(x, base - hgt, bd.w, hgt);
          ctx.fillStyle = kind === 'arena' ? 'rgba(255,209,102,0.5)' : 'rgba(53,217,242,0.55)';
          for (var wy = base - hgt + 6; wy < base - 8; wy += 9) for (var wx = 4; wx < bd.w - 4; wx += 7) {
            if (((Math.round(wx) * 7 + Math.round(wy) * 13 + i * 5) % 11) < 3 + bd.lit * 3) ctx.fillRect(x + wx, wy, 3, 4);
          }
        }
      } else if (kind === 'harbour') {
        ctx.fillStyle = '#06202C'; ctx.fillRect(sh, base - 14, 900, 14);
        for (i = 0; i < FAR.cranes.length; i++) {
          var cr = FAR.cranes[i]; x = cr.x + sh;
          ctx.strokeStyle = '#11445A'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(x - 10, base); ctx.lineTo(x, base - cr.h); ctx.lineTo(x + 10, base); ctx.stroke();
          ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - cr.arm * 0.3 * cr.dir, base - cr.h); ctx.lineTo(x + cr.arm * cr.dir, base - cr.h); ctx.stroke();
          ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + cr.arm * 0.8 * cr.dir, base - cr.h); ctx.lineTo(x + cr.arm * 0.8 * cr.dir, base - cr.h + 30); ctx.stroke();
        }
      } else if (kind === 'towers') {
        for (i = 0; i < FAR.towers.length; i++) {
          var tw = FAR.towers[i]; x = tw.x + sh;
          ctx.fillStyle = '#18203D'; ctx.fillRect(x, base - tw.h, tw.w, tw.h);
          ctx.fillStyle = 'rgba(255,209,102,0.35)';
          for (var ty = base - tw.h + 8; ty < base; ty += 12) ctx.fillRect(x + 2, ty, tw.w - 4, 2);
        }
      }
    }
  }
  function drawFar(ctx, c, pal) {
    var off = -c.x * c.s * 0.08, base = 306, t = S.ringPulse, i, x, sx = wrapX(off, 900);
    if (pal.far === 'aurora') {
      for (var b = 0; b < 3; b++) {
        ctx.globalAlpha = 0.16 - b * 0.03;
        ctx.fillStyle = b === 1 ? COL.cyan : COL.green;
        ctx.beginPath(); ctx.moveTo(0, 90 + b * 30);
        for (x = 0; x <= W; x += 20) ctx.lineTo(x, 90 + b * 30 + Math.sin(x * 0.018 + t * 0.6 + b) * 18);
        for (x = W; x >= 0; x -= 20) ctx.lineTo(x, 140 + b * 34 + Math.sin(x * 0.022 + t * 0.4 + b * 2) * 14);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (pal.far === 'hills') {
      TA.glow(ctx, 330, 238, 70, '#B9A7FF', 0.2);
      ctx.fillStyle = '#E9E4FF'; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(330, 238, 18, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    } else if (pal.far === 'harbour') {
      TA.glow(ctx, 70, 236, 80, '#9FF3FF', 0.18);
      ctx.fillStyle = '#E4FBFF'; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(70, 236, 20, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    } else if (pal.far === 'cliff') {
      var lx = wrapX(320 + off, 900);
      if (lx < W + 40) {
        var ly = base - 150;
        ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = COL.gold;
        var a = Math.PI + Math.sin(t * 0.8) * 0.9;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(a - 0.12) * 420, ly + Math.sin(a - 0.12) * 420); ctx.lineTo(lx + Math.cos(a + 0.12) * 420, ly + Math.sin(a + 0.12) * 420); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    var cv = farLayer(pal.far);
    if (cv) { ctx.drawImage(cv, sx - 900, FAR_TOP); ctx.drawImage(cv, sx, FAR_TOP); }
    if (pal.far === 'arena') {
      ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W / 2, 330, 210, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,114,182,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(W / 2, 330, 190, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    } else if (pal.far === 'harbour') {
      for (i = 0; i < FAR.cranes.length; i++) {
        var cr = FAR.cranes[i]; x = wrapX(cr.x + off, 900);
        if (x > W + 20) continue;
        ctx.fillStyle = Math.sin(t * 3 + i) > 0 ? COL.red : '#5a2030'; ctx.fillRect(x - 2, base - cr.h - 4, 4, 4);
      }
    } else if (pal.far === 'towers') {
      for (i = 0; i < FAR.towers.length; i++) {
        var tw = FAR.towers[i]; x = wrapX(tw.x + off, 900);
        if (x > W + 20) continue;
        ctx.fillStyle = Math.sin(t * 2.5 + tw.ph) > 0.3 ? COL.red : '#4a1b28';
        ctx.fillRect(x + tw.w / 2 - 2, base - tw.h - 6, 4, 6);
      }
    } else if (pal.far === 'cliff') {
      var lx2 = wrapX(320 + off, 900);
      if (lx2 < W + 40) {
        var ly2 = base - 150;
        ctx.fillStyle = '#3A1A4A'; ctx.fillRect(lx2 - 7, ly2, 14, 60);
        ctx.fillStyle = '#F4F7FF'; ctx.fillRect(lx2 - 7, ly2 + 14, 14, 6); ctx.fillRect(lx2 - 7, ly2 + 34, 14, 6);
        TA.glow(ctx, lx2, ly2, 26, COL.gold, 0.6);
      }
    } else if (pal.far === 'city' && S.phase !== 'swing') {
      /* a few windows switch on and off */
      ctx.fillStyle = 'rgba(53,217,242,0.7)';
      for (i = 0; i < 6; i++) { var q = Math.floor(t * 0.7 + i * 13.7) * 7919 % 900; ctx.fillRect(wrapX(q + off, 900), base - 30 - (q % 80), 3, 4); }
    }
  }
  function drawStadium(ctx, c, pal) {
    var off = -c.x * c.s * 0.25;
    var top = 300, h = 170;
    for (var i = -2; i < 6; i++) {
      var tx = ((i * 260 + off) % 1040 + 1040) % 1040 - 200;
      ctx.strokeStyle = 'rgba(77,141,255,0.25)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tx, top + 20); ctx.lineTo(tx, 110); ctx.stroke();
      ctx.fillStyle = '#1b2148'; ctx.fillRect(tx - 22, 96, 44, 16);
      for (var b = 0; b < 4; b++) { ctx.fillStyle = '#FFF4D6'; ctx.fillRect(tx - 19 + b * 10, 99, 7, 9); }
      TA.glow(ctx, tx, 104, 70, pal.acc === COL.violet ? '#FFD166' : pal.acc, 0.16);
    }
    ctx.fillStyle = '#0d1129';
    ctx.beginPath(); ctx.moveTo(0, top + 18); ctx.lineTo(W, top); ctx.lineTo(W, top + h); ctx.lineTo(0, top + h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = pal.acc; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, top + 18); ctx.lineTo(W, top); ctx.stroke(); ctx.globalAlpha = 1;
    var cOff = ((off * 1.2) % 442 + 442) % 442;
    for (var k = 0; k < S.crowd.length; k++) {
      var p = S.crowd[k];
      var x = ((p.x + cOff) % 442) - 21;
      if (x < -6 || x > W + 6) continue;
      var y = top + 34 + p.row * 24 - x * 0.045;
      var j = p.jump > 0 ? Math.abs(Math.sin(p.jump * 10)) * 6 : 0;
      var bob = Math.sin(p.ph) * (0.8 + 1.5 * S.excite);
      ctx.globalAlpha = 0.28 + 0.45 * S.excite + (p.jump > 0 ? 0.15 : 0);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(x, y - j - bob, 3.4, 0, TAU); ctx.fill();
      ctx.fillRect(x - 3, y - j - bob + 3, 6, 6);
      if (p.jump > 0.3 && S.excite > 0.3) { ctx.fillRect(x - 5, y - j - bob - 8, 1.6, 6); ctx.fillRect(x + 3.4, y - j - bob - 8, 1.6, 6); }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#121735'; ctx.fillRect(0, top + h - 4, W, 22);
    ctx.strokeStyle = pal.acc2; ctx.globalAlpha = 0.4; ctx.lineWidth = 1.5; ctx.strokeRect(-2, top + h - 4, W + 4, 22); ctx.globalAlpha = 1;
    var wo = ((off * 1.6) % 240 + 240) % 240, nm = curMeet().name;
    ctx.font = '800 11px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var a = -1; a < 4; a++) {
      ctx.fillStyle = a % 2 ? 'rgba(244,114,182,0.7)' : 'rgba(163,230,53,0.7)';
      ctx.fillText(a % 2 ? 'SKY VAULT' : nm, a * 240 + wo, top + h + 7);
    }
  }
  function drawStreaks(ctx) {
    var w = Math.abs(S.wind || 0) + (S.cross ? 1.2 : 0);
    if (w < 0.25 || S.phase === 'intro' || S.phase === 'rival') return;
    ctx.strokeStyle = S.cross ? 'rgba(244,114,182,0.5)' : (S.wind > 0 ? 'rgba(163,230,53,0.4)' : 'rgba(244,114,182,0.4)');
    ctx.lineWidth = 1.5;
    var n = Math.min(S.streaks.length, Math.round(4 + w * 8)), dir = (S.wind || 0) + (S.cross > 0 ? 1 : S.cross < 0 ? -1 : 0) >= 0 ? 1 : -1;
    ctx.globalAlpha = 0.6;
    for (var i = 0; i < n; i++) {
      var s = S.streaks[i];
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - dir * s.l, s.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawGround(ctx, c, pal) {
    var y0 = GY;
    ctx.fillStyle = '#0a0d1d'; ctx.fillRect(0, y0, W, H - y0);
    var a = scr(-K.RUNWAY - 4, 0).x, b = scr(0.1, 0).x;
    ctx.fillStyle = '#1a1438'; ctx.fillRect(a, y0, b - a, 12);
    ctx.strokeStyle = pal.acc; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(Math.max(-5, a), y0); ctx.lineTo(Math.min(W + 5, b), y0); ctx.stroke();
    /* distance ticks every 5 m (the numbers are in the speed panel) */
    for (var m = 5; m <= 30; m += 5) {
      var x = scr(-m, 0).x; if (x < -20 || x > W + 20) continue;
      ctx.fillStyle = 'rgba(201,214,255,0.4)'; ctx.fillRect(x - 1, y0 + 2, 2, 9);
    }
    if (S.phase === 'run' || S.phase === 'ready') {
      var zf = scr(-K.ZONE_FAR, 0).x, zn = scr(-K.ZONE_NEAR, 0).x;
      var gr = ctx.createLinearGradient(zf, 0, zn, 0);
      gr.addColorStop(0, 'rgba(244,114,182,0.5)'); gr.addColorStop(0.32, 'rgba(255,209,102,0.55)');
      gr.addColorStop(0.5, 'rgba(163,230,53,0.95)');
      gr.addColorStop(0.68, 'rgba(255,209,102,0.55)'); gr.addColorStop(1, 'rgba(244,114,182,0.5)');
      ctx.fillStyle = gr; ctx.fillRect(zf, y0 + 1, zn - zf, 9);
      var mk = scr(-K.DSTAR, 0).x, pulse = 0.5 + 0.5 * Math.sin(S.ringPulse * 8);
      var D = -S.runner.x, near = D < 9;
      ctx.strokeStyle = COL.green; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mk, y0 + 12); ctx.lineTo(mk, y0 - (near ? 18 + 8 * pulse : 10)); ctx.stroke();
      TA.glow(ctx, mk, y0, near ? 34 : 20, COL.green, 0.5);
      /* plant ring: shrinks onto the mark as the vaulter arrives */
      if (S.phase === 'run' && D < 8 && D > K.ZONE_NEAR) {
        var rr = Math.max(0, D - K.DSTAR) * c.s * 0.55 + 12;
        var hot = Math.abs(D - K.DSTAR) < 0.35 || S.frozen === 'plant';
        ctx.strokeStyle = hot ? COL.gold : 'rgba(163,230,53,0.85)'; ctx.lineWidth = hot ? 4 : 2.5;
        ctx.beginPath(); ctx.ellipse(mk, y0 - 4, rr, rr * 0.55, 0, 0, TAU); ctx.stroke();
        if (hot) TA.glow(ctx, mk, y0 - 4, 40, COL.gold, 0.5);
      }
      if (near) T(ctx, 'PLANT', mk, y0 - 36 - 6 * pulse, 13, COL.green, 'center', '900');
    }
    var bx = scr(0, 0);
    ctx.fillStyle = '#2a2050'; ctx.beginPath(); ctx.moveTo(bx.x - 16, y0); ctx.lineTo(bx.x + 2, y0 + 10); ctx.lineTo(bx.x + 4, y0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
  }
  function drawPit(ctx) {
    var a = scr(0.35, 0.95), b = scr(5.6, 0);
    var h = b.y - a.y;
    ctx.fillStyle = '#3a1f5e'; TA.rrect(ctx, a.x, a.y, b.x - a.x, h, 6); ctx.fill();
    ctx.fillStyle = '#4b2878'; TA.rrect(ctx, a.x + 6, a.y - 6, b.x - a.x, 10, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(244,114,182,0.85)'; ctx.lineWidth = 2; TA.rrect(ctx, a.x, a.y, b.x - a.x, h, 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(244,114,182,0.3)'; ctx.lineWidth = 1;
    for (var i = 1; i < 5; i++) { var x = a.x + (b.x - a.x) * i / 5; ctx.beginPath(); ctx.moveTo(x, a.y + 4); ctx.lineTo(x, b.y - 3); ctx.stroke(); }
  }
  function drawStandards(ctx, back) {
    var s = S.cam.s, base = scr(K.XB, 0), barY = scr(0, S.bar).y;
    var dx = back ? 12 : -10, dy = back ? -8 : 6;
    var x = base.x + dx, yb = base.y + dy;
    var topY = scr(0, S.moving ? S.nominal + K.MV_HI : S.bar).y + dy - 0.35 * s;
    var postTop = Math.min(topY, barY + dy - 10);
    ctx.strokeStyle = back ? 'rgba(139,92,246,0.55)' : COL.violet; ctx.lineWidth = back ? 3 : 4;
    ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x, postTop); ctx.stroke();
    ctx.fillStyle = back ? 'rgba(139,92,246,0.55)' : COL.violet; ctx.fillRect(x - 6, yb - 3, 12, 4);
    if (back) {
      /* wind flag on the back standard */
      var w = S.wind || 0, dir = w >= 0 ? 1 : -1, str = C(Math.abs(w) / 1.5, 0.15, 1);
      ctx.fillStyle = w > 0.05 ? COL.green : w < -0.05 ? COL.pink : COL.dim; ctx.globalAlpha = 0.85;
      var fl = 22 * (0.5 + str), flap = Math.sin(S.ringPulse * (6 + 8 * str)) * 3 + (S.cross ? Math.sin(S.ringPulse * 17) * 4 : 0);
      ctx.beginPath(); ctx.moveTo(x, postTop); ctx.lineTo(x + dir * fl, postTop + 5 + flap); ctx.lineTo(x, postTop + 11); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }
    ctx.fillStyle = 'rgba(201,214,255,0.4)';
    for (var m = 1; m < S.bar + 0.3; m++) ctx.fillRect(x - 5, scr(0, m).y + dy - 0.5, 4, 1.5);
    /* the rival's best mark */
    if (S.rival && S.rival.best && curMeet().final) {
      var ry = scr(0, S.rival.best).y + dy;
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(x - 30, ry); ctx.lineTo(x + 28, ry - 10); ctx.stroke(); ctx.setLineDash([]);
      TA.text(ctx, 'K ' + S.rival.best.toFixed(2), x - 34, ry + 2, 12, COL.pink, 'right', '900');
    }
    var bf = S.barFall;
    var x1 = base.x + 12, y1 = barY - 8, x2 = base.x - 10, y2 = barY + 6;
    ctx.save();
    if (bf) {
      var cy = scr(0, bf.y).y, cx = base.x + 1 + (S.bar - bf.y) * 6;
      ctx.translate(cx, cy); ctx.rotate(bf.rot * 0.3); ctx.translate(-(x1 + x2) / 2, -(y1 + y2) / 2);
    } else if (S.barWob > 0) {
      ctx.translate(0, Math.sin(S.barWob * 30) * 4 * S.barWob);
    }
    var hot = S.phase === 'fly' || S.phase === 'swing';
    var bc = bf ? COL.pink : S.moving && !S.locked ? COL.gold : COL.cyan;
    TA.glow(ctx, (x1 + x2) / 2, (y1 + y2) / 2, hot ? 40 : 26, bc, 0.6);
    ctx.strokeStyle = bc; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
    ctx.lineCap = 'butt';
    if (!bf && S.phase !== 'intro') TA.text(ctx, S.bar.toFixed(2), base.x + 30, barY - 4, 13, 'rgba(220,228,255,0.85)', 'left', '800');
  }
  function limb(ctx, pts, w, color) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  function poleCol(id) { return id === 'stiff' ? COL.gold : COL.cyan; }
  function drawPole(ctx, x0, y0, x1, y1, bend, glowA, id) {
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    var nx = -dy / L, ny = dx / L;
    var cx = mx + nx * bend * 2, cy = my + ny * bend * 2;
    var pid = id || S.pole, col = poleCol(pid), stiff = pid === 'stiff';
    ctx.lineCap = 'round';
    var ga = ctx.globalAlpha;
    ctx.strokeStyle = col; ctx.globalAlpha = ga * 0.25 * Math.min(2, glowA); ctx.lineWidth = stiff ? 12 : 10;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    ctx.globalAlpha = ga;
    ctx.strokeStyle = col; ctx.lineWidth = stiff ? 4.5 : 3.5;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    if (stiff) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }
  /* headband ribbon: trails behind the head, shows speed and wind */
  function ribbon(ctx, hx, hy, dx, dy, len, sc) {
    var t = S.ringPulse, l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    var nx = -dy, ny = dx;
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 3 * sc + 0.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy);
    for (var i = 1; i <= 5; i++) {
      var k = i / 5, w = Math.sin(t * 14 - i * 1.3) * 3.5 * k * sc;
      ctx.lineTo(hx + dx * len * k + nx * w, hy + dy * len * k + ny * w);
    }
    ctx.stroke(); ctx.lineCap = 'butt';
  }
  var BODY_COL = { skin: '#e9feff', suit: COL.cyan, arm: '#bff7ff' };
  function figure(ctx, hx, hy, a, s, opts) {
    var cols = opts.cols || BODY_COL;
    var ux = Math.sin(-a), uy = Math.cos(a);
    var arch = opts.arch || 0, sc = s / 58;
    var sh = { x: hx + ux * 12 * sc, y: hy + uy * 12 * sc };
    var hip = { x: sh.x + ux * 24 * sc + uy * arch * sc, y: sh.y + uy * 24 * sc - ux * arch * sc };
    var kn = { x: hip.x + ux * 18 * sc + uy * (opts.knee || 0) * sc, y: hip.y + uy * 18 * sc - ux * (opts.knee || 0) * sc };
    var ft = { x: kn.x + ux * 18 * sc, y: kn.y + uy * 18 * sc };
    var head = { x: sh.x - ux * 2 * sc - uy * 9 * sc * (opts.face || 1), y: sh.y - uy * 2 * sc + ux * 9 * sc * (opts.face || 1) };
    if (!opts.ghost) TA.glow(ctx, hip.x, hip.y, 46 * sc, cols.suit, 0.35);
    if (!opts.ghost) ribbon(ctx, head.x, head.y, -ux - 0.6, -uy + 0.2, 16 * sc, sc);
    limb(ctx, [{ x: hx, y: hy }, sh], 4 * sc + 0.5, cols.arm);
    limb(ctx, [sh, hip], 9 * sc + 0.5, cols.suit);
    limb(ctx, [hip, kn, ft], 6 * sc + 0.5, cols.suit);
    ctx.fillStyle = cols.skin; ctx.beginPath(); ctx.arc(ft.x, ft.y, 2.6 * sc + 0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(head.x, head.y, 6.5 * sc, 0, TAU); ctx.fill();
    return hip;
  }
  function drawRunner(g, ctx) {
    var R = S.runner, s = S.cam.s, sc = s / 58;
    var p = scr(R.x, 0);
    if (p.x < -80 || p.x > W + 80) return;
    var ph = S.legPh * Math.PI, v = R.v, amp = C(v / 9, 0.15, 1);
    var bob = Math.abs(Math.sin(ph)) * 3 * amp * sc;
    var hip = { x: p.x, y: p.y - 44 * sc - bob };
    var lean = 0.12 + 0.12 * amp;
    var sh = { x: hip.x + Math.sin(lean) * 26 * sc, y: hip.y - Math.cos(lean) * 26 * sc };
    var head = { x: sh.x + 3 * sc, y: sh.y - 9 * sc };
    function leg(o) {
      var sw = Math.sin(ph + o) * 0.9 * amp;
      var kn = { x: hip.x + Math.sin(sw) * 20 * sc, y: hip.y + Math.cos(sw) * 20 * sc };
      var bend = Math.max(0, -Math.cos(ph + o)) * 1.3 * amp + 0.15;
      var ft = { x: kn.x + Math.sin(sw - bend) * 21 * sc, y: Math.min(p.y, kn.y + Math.cos(sw - bend) * 21 * sc) };
      return [hip, kn, ft];
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 3, 18 * sc, 4 * sc, 0, 0, TAU); ctx.fill();
    limb(ctx, leg(Math.PI), 5.5 * sc + 0.5, 'rgba(53,217,242,0.55)');
    var D = -R.x, drop = C((9 - D) / 7, 0, 1);
    var ang = TA.lerp(-0.55, -0.05, drop);
    var hand = { x: sh.x + 6 * sc, y: sh.y + 12 * sc };
    var len = S.P * s * 0.95;
    var tip = { x: hand.x + Math.cos(ang) * len, y: hand.y + Math.sin(ang) * len };
    var tail = { x: hand.x - Math.cos(ang) * 0.6 * s, y: hand.y - Math.sin(ang) * 0.6 * s };
    drawPole(ctx, tail.x, tail.y, tip.x, tip.y, 0, 1);
    TA.glow(ctx, hip.x, hip.y - 10 * sc, 50 * sc, COL.cyan, 0.3 + 0.3 * S.footT);
    ribbon(ctx, head.x - 4 * sc, head.y - 2 * sc, -1 - v * 0.05 + (S.wind || 0) * 0.1, v > 6 ? 0.05 : 0.4, (8 + v * 1.6) * sc, sc);
    limb(ctx, [sh, { x: sh.x + 10 * sc, y: sh.y + 10 * sc }, hand], 4 * sc + 0.5, '#bff7ff');
    limb(ctx, [sh, hip], 9 * sc + 0.5, COL.cyan);
    var front = leg(0);
    limb(ctx, front, 6 * sc + 0.5, COL.cyan);
    ctx.fillStyle = '#e9feff';
    ctx.beginPath(); ctx.arc(front[2].x, front[2].y, 2.6 * sc + 0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(head.x, head.y, 6.5 * sc, 0, TAU); ctx.fill();
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 2 * sc + 0.5; ctx.beginPath(); ctx.arc(head.x, head.y, 6.5 * sc, Math.PI * 1.0, Math.PI * 1.75); ctx.stroke();
    if (v > 6) {
      ctx.strokeStyle = 'rgba(53,217,242,' + ((v - 6) / 8) + ')'; ctx.lineWidth = 2;
      for (var i = 0; i < 4; i++) {
        var yy = hip.y - 20 * sc + i * 14 * sc, l = (v - 5) * 7 * sc;
        var x0 = hip.x - 22 * sc - ((S.legPh * 40 + i * 23) % 30) * sc;
        ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 - l, yy); ctx.stroke();
      }
    }
  }
  var GHOST_COL = { skin: 'rgba(255,200,230,0.85)', suit: 'rgba(244,114,182,0.8)', arm: 'rgba(255,190,220,0.75)' };
  function drawGhost(ctx) {
    var gh = S.ghost;
    if (!gh) return;
    var dur = 1.5, k = C(gh.t / dur, 0, 1), s = S.cam.s;
    var x = TA.lerp(-1.6, 2.4, k), top = gh.clears ? S.bar + K.BODY + 0.25 : S.bar - 0.05;
    var y = 1.2 + (top - 1.2) * Math.sin(k * Math.PI);
    if (!gh.clears && k > 0.6) y = Math.max(0.9, top - (k - 0.6) * 6);
    var p = scr(x, y), rot = Math.PI * (0.4 + 1.4 * k);
    ctx.globalAlpha = C((dur + 1.4 - gh.t) * 2, 0, 1) * 0.9;
    TA.glow(ctx, p.x, p.y, 40, COL.pink, 0.4);
    var ux = Math.sin(-rot), uy = Math.cos(rot), sc = s / 58;
    figure(ctx, p.x - ux * 36 * sc, p.y - uy * 36 * sc, rot, s, { cols: GHOST_COL, ghost: true, arch: -6, knee: 6, face: 1 });
    ctx.globalAlpha = 1;
  }
  function drawVaulter(g, ctx) {
    var ph = S.phase, s = S.cam.s, box = scr(0, 0);
    if (ph === 'ready' || ph === 'run' || ph === 'intro' || ph === 'rival') { if (S.runner) drawRunner(g, ctx); return; }
    var sw = S.sw;
    if (ph === 'swing' && sw) {
      var hp = handPos(sw, sw.t), hs = scr(hp.x, hp.y);
      var bend = bendAt(sw, sw.t) * s;
      drawPole(ctx, box.x, box.y, hs.x, hs.y, bend, 1 + bend / 20);
      var a = bodyAng(sw, sw.t) - phiAt(sw, sw.t) * 0.3;
      figure(ctx, hs.x, hs.y, a, s, { arch: 0, knee: S.holding ? -6 : 3, face: 1 });
      if (!sw.stall) {
        var left = sw.T - sw.t, rr = Math.max(0, left) * 120 + 14;
        var win = poleObj().id === 'stiff' ? 0.03 : 0.05;
        var inWin = Math.abs(left) < win || S.frozen === 'release';
        if (sw.t > sw.T * 0.3) {
          ctx.strokeStyle = inWin ? COL.gold : 'rgba(255,209,102,0.75)'; ctx.lineWidth = inWin ? 4 : 2.5;
          ctx.beginPath(); ctx.arc(hs.x, hs.y, rr, 0, TAU); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(hs.x, hs.y, 14, 0, TAU); ctx.stroke();
          if (inWin) TA.glow(ctx, hs.x, hs.y, 50, COL.gold, 0.6);
        }
      }
      return;
    }
    var f = S.fly;
    if (!f) return;
    if (f.poleAng != null) {
      var pa = f.poleAng, tip = scr(S.P * Math.sin(pa), S.P * Math.cos(pa));
      if (Math.cos(pa) > 0.05) {
        ctx.globalAlpha = C(1 - f.t * 0.6, 0.25, 1);
        drawPole(ctx, box.x, box.y, tip.x, tip.y, 0, 0.6);
        ctx.globalAlpha = 1;
      }
    }
    var p = scr(f.x, f.y);
    if (!f.landed) TA.glow(ctx, p.x, p.y, 40, COL.cyan, 0.25);
    var rot = f.landed ? 1.8 : f.rot;
    var archK = f.landed ? 0 : C(1 - Math.abs(f.x - K.XB) / 1.2, 0, 1);
    var ux = Math.sin(-rot), uy = Math.cos(rot), sc = s / 58;
    var hx = p.x - ux * 36 * sc, hy = p.y - uy * 36 * sc;
    figure(ctx, hx, hy, rot, s, { arch: -10 * archK, knee: 8 * archK, face: 1 });
  }

  /* ---------- HUD and overlays ---------- */
  /* text with a dark outline, for words over the busy backdrop */
  function T(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || '800') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(5,6,14,0.8)'; ctx.strokeText(str, x, y);
    TA.text(ctx, str, x, y, size, color, align, weight);
  }
  function wrapLines(ctx, str, maxW, size, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function textBlock(ctx, str, x, y, maxW, size, color, lh, weight) {
    var ls = wrapLines(ctx, str, maxW, size, weight);
    for (var i = 0; i < ls.length; i++) TA.text(ctx, ls[i], x, y + i * lh, size, color, 'center', weight || '700');
    return ls.length;
  }
  var NEW = {
    guide: { t: 'FIRST VAULT IS GUIDED', d: 'Tap with the beat to run. The game slows down and waits for you to plant and to let go.', c: COL.green },
    stiff: { t: 'NEW: STIFF POLE', d: 'More height, but the plant and push-off windows are tight. Pick a pole before each run.', c: COL.gold },
    wind: { t: 'NEW: WIND', d: 'A headwind (pink) costs run-up speed, a tailwind (green) adds it. Check it before you pick a pole.', c: COL.cyan },
    cross: { t: 'NEW: CROSSWIND', d: 'Gusts twist the pole, so the gold ring closes sooner or later than usual. Watch the ring, not the beat.', c: COL.pink },
    moving: { t: 'NEW: MOVING BAR', d: 'The bar slides up and down until your first stride locks it. Lock it high for more score, low to play safe.', c: COL.gold },
    rival: { t: 'NEW: RIVAL ' + RIVAL, d: cap(RIVAL) + ' vaults first at each height. Clear a height ' + cap(RIVAL) + ' misses to win the title.', c: COL.pink },
    record: { t: 'YOU ARE THE CHAMPION', d: 'Now chase a record: the bar rises 10 cm at a time, in any weather. How high can you go?', c: COL.green }
  };
  function drawIntro(ctx) {
    var m = curMeet(), n = NEW[m.isNew], k = TA.ease(C(S.phaseT * 3, 0, 1));
    var y0 = 138 + (1 - k) * 30;
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 22, y0, W - 44, 254, 16); ctx.fill();
    ctx.strokeStyle = (PALS[m.pal] || PALS[0]).acc; ctx.lineWidth = 2; TA.rrect(ctx, 22, y0, W - 44, 254, 16); ctx.stroke();
    TA.text(ctx, m.record ? 'AFTER THE FINAL' : 'MEET ' + (S.mi + 1) + ' OF ' + MEETS.length, W / 2, y0 + 24, 13, COL.dim, 'center', '800');
    TA.text(ctx, m.name, W / 2, y0 + 54, 28, COL.white, 'center', '900');
    var goal = m.record ? 'Next bar ' + S.nominal.toFixed(2) + ' m' : m.final ? 'From ' + m.h[0].toFixed(2) + ' m · beat ' + cap(RIVAL) : 'Clear ' + m.h.map(function (h) { return h.toFixed(2); }).join(' · ') + ' m';
    TA.text(ctx, goal, W / 2, y0 + 86, 15, COL.cyan, 'center', '800');
    if (n) {
      ctx.fillStyle = n.c; ctx.globalAlpha = k * 0.16; TA.rrect(ctx, 40, y0 + 106, W - 80, 30, 15); ctx.fill(); ctx.globalAlpha = k;
      TA.text(ctx, n.t, W / 2, y0 + 121, 16, n.c, 'center', '900');
      textBlock(ctx, n.d, W / 2, y0 + 156, W - 90, 14, COL.white, 19, '700');
    }
    var a = 0.55 + 0.45 * Math.sin(S.ringPulse * 5);
    ctx.globalAlpha = k * (S.phaseT > 0.5 ? a : 0.3);
    TA.text(ctx, 'tap to start', W / 2, y0 + 236, 13, COL.dim, 'center', '800');
    ctx.globalAlpha = 1;
  }
  function drawPoleCards(ctx) {
    var ids = ['soft', 'stiff'];
    for (var i = 0; i < 2; i++) {
      var id = ids[i], P = POLES[id], x = CARD.x[i], y = CARD.y, sel = S.pole === id;
      var col = poleCol(id), reach = reachOf(P, S.pw[id], S.wind), barNow = S.moving && !S.locked ? S.nominal : S.bar;
      var spare = reach - barNow;
      ctx.fillStyle = sel ? 'rgba(17,21,34,0.94)' : 'rgba(8,10,18,0.72)';
      TA.rrect(ctx, x, y, CARD.w, CARD.h, 12); ctx.fill();
      if (sel) TA.glow(ctx, x + CARD.w / 2, y + CARD.h / 2, 90, col, 0.18 + (S.pickT > 0 ? S.pickT : 0));
      ctx.strokeStyle = sel ? col : 'rgba(154,163,199,0.35)'; ctx.lineWidth = sel ? 3 : 1.5;
      TA.rrect(ctx, x, y, CARD.w, CARD.h, 12); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = id === 'stiff' ? 4 : 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 14, y + CARD.h - 12);
      ctx.quadraticCurveTo(x + (id === 'stiff' ? 20 : 30), y + CARD.h / 2, x + 18, y + 12); ctx.stroke(); ctx.lineCap = 'butt';
      TA.text(ctx, P.name, x + 34, y + 18, 15, sel ? COL.white : COL.dim, 'left', '900');
      TA.text(ctx, P.sub, x + 34, y + 37, 12, COL.dim, 'left', '700');
      var rc = spare >= 0.35 ? COL.green : spare >= 0.12 ? COL.gold : COL.red;
      TA.text(ctx, 'reach ' + reach.toFixed(2) + ' m', x + 34, y + 56, 13, rc, 'left', '800');
      if (sel) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + CARD.w - 14, y + 14, 6, 0, TAU); ctx.fill(); }
    }
  }
  function drawMovingGauge(ctx) {
    var y = CARD.y + CARD.h + 40, x0 = 70, x1 = W - 70, lo = S.nominal + K.MV_LO, hi = S.nominal + K.MV_HI;
    var f = C((S.bar - lo) / (hi - lo), 0, 1);
    ctx.fillStyle = 'rgba(8,10,18,0.8)'; TA.rrect(ctx, 24, y - 30, W - 48, 46, 10); ctx.fill();
    var gr = ctx.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, COL.cyan); gr.addColorStop(1, COL.gold);
    ctx.fillStyle = gr; ctx.globalAlpha = 0.55; TA.rrect(ctx, x0, y - 3, x1 - x0, 6, 3); ctx.fill(); ctx.globalAlpha = 1;
    var mx = x0 + (x1 - x0) * f;
    ctx.fillStyle = S.locked ? COL.white : COL.gold; ctx.beginPath(); ctx.arc(mx, y, 8, 0, TAU); ctx.fill();
    TA.text(ctx, 'SAFE', 47, y, 11, COL.cyan, 'center', '800');
    TA.text(ctx, 'HIGH', W - 47, y, 11, COL.gold, 'center', '800');
    TA.text(ctx, S.bar.toFixed(2) + ' m', C(mx, 100, W - 100), y - 17, 12, COL.white, 'center', '900');
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var ph = S.phase, m = curMeet();
    ctx.fillStyle = 'rgba(8,10,18,0.74)'; TA.rrect(ctx, 10, 10, W - 20, 54, 12); ctx.fill();
    ctx.strokeStyle = (PALS[m.pal] || PALS[0]).acc; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5; TA.rrect(ctx, 10, 10, W - 20, 54, 12); ctx.stroke(); ctx.globalAlpha = 1;
    var moving = S.moving && !S.locked && ph === 'ready';
    TA.text(ctx, moving ? 'BAR (MOVING)' : 'BAR', W / 2, 23, 11, moving ? COL.gold : COL.dim, 'center', '800');
    TA.text(ctx, S.bar.toFixed(2) + ' m', W / 2, 45, 24, moving ? COL.gold : COL.white);
    TA.text(ctx, 'TRY', 40, 23, 11, COL.dim, 'center', '800');
    for (var i = 0; i < 3; i++) {
      var x = 24 + i * 16, y = 45, mk = S.marks[i];
      ctx.lineWidth = 2;
      if (mk === 'x') { ctx.strokeStyle = COL.pink; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
      else if (mk === 'o') { ctx.fillStyle = COL.green; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); }
      else { ctx.strokeStyle = i === S.marks.length ? COL.white : 'rgba(201,214,255,0.35)'; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.stroke(); }
    }
    var w = S.wind || 0, wc = w > 0.05 ? COL.green : w < -0.05 ? COL.pink : COL.dim;
    TA.text(ctx, S.cross ? 'WIND + GUST' : 'WIND', W - 54, 23, 11, S.cross ? COL.pink : COL.dim, 'center', '800');
    TA.text(ctx, (w > 0 ? '+' : '') + w.toFixed(1), W - 64, 45, 15, wc, 'center', '800');
    ctx.save(); ctx.translate(W - 32, 45); if (w < 0) ctx.scale(-1, 1);
    var al = 4 + Math.abs(w) * 3, wob = Math.sin(S.ringPulse * 6) * 1.5;
    ctx.strokeStyle = wc; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-al, wob * 0.3); ctx.lineTo(al, 0); ctx.moveTo(al - 5, -5); ctx.lineTo(al, 0); ctx.lineTo(al - 5, 5); ctx.stroke();
    ctx.restore();
    if (ph === 'intro') { drawIntro(ctx); return; }
    var line = m.record ? 'RECORD CHASE · HEIGHT ' + (S.recN + 1) : 'MEET ' + (S.mi + 1) + '/' + MEETS.length + ' · ' + m.name + ' · HEIGHT ' + (S.hi + 1) + '/' + m.h.length;
    T(ctx, line, W / 2, 78, 12, COL.dim, 'center', '800');
    if (m.final && S.rival) {
      var rv = S.rival, rl = S.champ ? 'Sky champion: you beat ' + cap(RIVAL) : rv.isOut ? cap(RIVAL) + ' is out (best ' + (rv.best ? rv.best.toFixed(2) : '-') + '): clear this to win' : rv.best ? cap(RIVAL) + "'s best: " + rv.best.toFixed(2) + ' m' : cap(RIVAL) + ' has no height yet';
      T(ctx, rl, W / 2, 96, 13, S.champ ? COL.gold : rv.isOut ? COL.green : COL.pink, 'center', '900');
    }
    var fbY = m.final ? 116 : 104;
    if (ph === 'run' || ph === 'ready') {
      var R = S.runner, mx = 40, my = 600, mw = W - 80;
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; TA.rrect(ctx, mx - 14, 574, mw + 28, 60, 10); ctx.fill();
      TA.text(ctx, 'SPEED', mx, 587, 11, COL.dim, 'left', '800');
      TA.text(ctx, R.v.toFixed(1) + ' m/s', mx + mw, 587, 12, COL.white, 'right', '800');
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, mx, my - 4, mw, 9, 4.5); ctx.fill();
      var f = C(R.v / vtopFor(S.wind), 0, 1);
      var gr = ctx.createLinearGradient(mx, 0, mx + mw, 0);
      gr.addColorStop(0, COL.blue); gr.addColorStop(0.7, COL.cyan); gr.addColorStop(1, COL.gold);
      ctx.fillStyle = gr; TA.rrect(ctx, mx, my - 4, Math.max(6, mw * f), 9, 4.5); ctx.fill();
      ctx.fillStyle = 'rgba(8,10,18,0.9)';
      for (var t = 1; t < 10; t++) ctx.fillRect(mx + mw * t / 10 - 1, my - 4, 2, 9);
      if (S.formT > 0) { ctx.globalAlpha = C(S.formT / 0.3, 0, 1); TA.text(ctx, S.form, W / 2, 587, 13, S.formCol, 'center', '900'); ctx.globalAlpha = 1; }
      var toMark = Math.max(0, -R.x - K.DSTAR);
      if (S.assist && ph === 'run' && toMark > K.ZONE_FAR - K.DSTAR + 1) {
        var bt = Math.floor(S.beatT / 0.3) % 4, frac = (S.beatT % 0.3) / 0.3;
        TA.text(ctx, 'TAP WITH THE BEAT', mx, 620, 11, COL.dim, 'left', '800');
        for (var bi = 0; bi < 4; bi++) {
          var on = bi === bt, bx = W / 2 + 40 + bi * 26;
          ctx.fillStyle = on ? COL.green : 'rgba(163,230,53,0.22)';
          ctx.beginPath(); ctx.arc(bx, 620, on ? 7 - frac * 2 : 4, 0, TAU); ctx.fill();
        }
      } else {
        TA.text(ctx, ph === 'ready' ? 'Runway 30 m' : toMark > 0.05 ? Math.ceil(toMark) + ' m to the mark' : 'PLANT!', mx, 620, 12, toMark < 2 && ph === 'run' ? COL.green : COL.dim, 'left', '800');
        TA.text(ctx, poleObj().name, mx + mw, 620, 12, poleCol(S.pole), 'right', '800');
      }
    }
    if (ph === 'ready') {
      var a = 0.6 + 0.4 * Math.sin(S.ringPulse * 5);
      ctx.globalAlpha = a;
      var first = S.guided && S.attempt === 1;
      T(ctx, first ? 'TAP TO START RUNNING' : S.poles ? 'PICK A POLE, THEN TAP TO RUN' : 'TAP TO RUN', W / 2, 136, first ? 18 : 16, COL.white);
      ctx.globalAlpha = 1;
      T(ctx, first ? 'then keep tapping with the beat' : 'Attempt ' + S.attempt + ' of 3' + (S.poles ? ' · tap away from the cards' : ''), W / 2, 159, 13, COL.dim, 'center', '700');
      if (S.poles) drawPoleCards(ctx);
      if (S.moving) drawMovingGauge(ctx);
    }
    if (ph === 'run') {
      var D = -S.runner.x;
      if (S.frozen === 'plant') {
        var pz = 0.75 + 0.25 * Math.sin(S.ringPulse * 9);
        T(ctx, 'PRESS AND HOLD NOW', W / 2, 140, Math.round(22 * pz + 2), COL.gold, 'center', '900');
        T(ctx, 'time waits for you', W / 2, 166, 13, COL.dim, 'center', '700');
      } else if (D < 9) {
        ctx.globalAlpha = C((9 - D) / 2, 0, 1);
        T(ctx, 'PRESS AS THE RING CLOSES', W / 2, 140, 16, COL.green);
        T(ctx, 'and keep holding', W / 2, 162, 13, COL.dim, 'center', '700');
        ctx.globalAlpha = 1;
      } else if (S.runner.taps < 8 && S.assist) {
        T(ctx, 'tap · tap · tap  -  keep it even', W / 2, 140, 14, COL.dim, 'center', '700');
      }
    }
    if (ph === 'swing' && S.sw && !S.sw.stall) {
      var sw = S.sw, left = sw.T - sw.t;
      if (S.frozen === 'release') {
        var pz2 = 0.75 + 0.25 * Math.sin(S.ringPulse * 9);
        T(ctx, 'LET GO NOW', W / 2, 140, Math.round(24 * pz2 + 2), COL.gold, 'center', '900');
      } else if (left > 0.05) T(ctx, S.holding ? 'HOLD...' : 'HOLD ON!', W / 2, 140, 17, S.holding ? COL.white : COL.pink);
      else T(ctx, 'LET GO!', W / 2, 140, 21, COL.gold);
      T(ctx, 'let go as the gold ring closes', W / 2, 164, 13, COL.dim, 'center', '700');
      if (sw.gust && S.gustT > 0) { ctx.globalAlpha = C(S.gustT * 2, 0, 1); T(ctx, sw.T > K.TSW ? 'GUST: THE RING CLOSES LATE' : 'GUST: THE RING CLOSES EARLY', W / 2, 188, 14, COL.pink, 'center', '900'); ctx.globalAlpha = 1; }
    }
    if (ph === 'rival') {
      T(ctx, cap(RIVAL) + ' vaults first', W / 2, 140, 18, COL.pink, 'center', '900');
      T(ctx, 'tap to skip', W / 2, 162, 12, COL.dim, 'center', '700');
    }
    if (S.fbT > 0) {
      ctx.globalAlpha = C(S.fbT / 0.4, 0, 1);
      T(ctx, S.fb, W / 2, ph === 'rival' ? 196 : fbY, 16, S.fbCol, 'center', '900');
      ctx.globalAlpha = 1;
    }
    if (ph === 'result' && S.msgT > 0) {
      var k = C(S.phaseT * 4, 0, 1), sc = 0.8 + 0.2 * TA.ease(k), bh = S.msgSub2 ? 112 : 90;
      ctx.globalAlpha = C(S.msgT / 0.4, 0, 1) * k;
      ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, 22, 196, W - 44, bh, 14); ctx.fill();
      ctx.strokeStyle = S.msgCol; ctx.lineWidth = 2; TA.rrect(ctx, 22, 196, W - 44, bh, 14); ctx.stroke();
      TA.text(ctx, S.msg, W / 2, 226, Math.round(24 * sc), S.msgCol);
      TA.text(ctx, S.msgSub, W / 2, 256, 13, COL.white, 'center', '700');
      if (S.msgSub2) TA.text(ctx, S.msgSub2, W / 2, 284, 14, S.champ ? COL.gold : S.silver ? COL.pink : COL.green, 'center', '900');
      var by = 196 + bh + 16;
      if (!S.dead && S.phaseT > 0.7) T(ctx, 'tap to continue', W / 2, by, 12, COL.dim, 'center', '700');
      if (S.dead && !S.champ) T(ctx, 'Three misses at ' + S.bar.toFixed(2) + ' m', W / 2, by, 13, COL.pink, 'center', '800');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- kit hookup ---------- */
  if (/[?&]debug\b/.test(location.search)) window.__skyVault = { S: function () { return S; }, P: PHYS, press: function (g, p) { press(g, p); }, release: function (g) { release(g); }, card: CARD, jump: function (g, mi, hi, best) { if (best) S.bestBar = best; if (mi >= MEETS.length) { startRecord(g); return; } S.record = false; S.mi = mi; S.hi = hi || 0; setHeight(g); } };
  var keyHeld = false;
  var RUN_KEYS = /^(Space|ArrowUp|KeyW|Enter)$/;
  TA.run({
    slug: 'sky-vault', width: W, height: H, maxScale: 1.25,
    coach: false,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Six meets up to the Sky Final, then a record chase. Three misses at one height ends the run.' },
      { id: 'daily', label: "Today's run", hint: 'The same meets, winds and rival for everyone today. Win the Sky Final for the title.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); keyHeld = false; S.holding = false; },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      S.ringPulse += dt;
      ambient(g, dt);
      if (S.fly && !S.fly.landed) { S.frameNow = performance.now(); updateFly(g, dt * 0.6, dt); }
      if (S.barFall) { var b = S.barFall; b.vy -= K.G * dt; b.y += b.vy * dt; b.rot += b.w * dt; if (b.y < 0.85) { b.y = 0.85; b.vy = -b.vy * 0.25; b.w *= 0.4; } }
    },
    down: function (g, p) { press(g, p); },
    up: function (g) { if (!keyHeld) release(g); },
    key: function (g, k) {
      if (S && S.phase === 'ready' && S.poles) {
        if (k === 'ArrowLeft' || k === 'KeyA' || k === 'Digit1') { pick(g, 'soft'); return; }
        if (k === 'ArrowRight' || k === 'KeyD' || k === 'Digit2') { pick(g, 'stiff'); return; }
      }
      if (RUN_KEYS.test(k)) { keyHeld = true; press(g); }
    },
    keyup: function (g, k) {
      if (RUN_KEYS.test(k)) { keyHeld = false; release(g); }
    },
    onResume: function () { if (S && S.runner) S.runner.skip = true; },
    onPause: function () { if (S) S.holding = false; }
  });
})();
