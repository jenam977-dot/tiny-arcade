/* Rally Volley - a top-down neon table-tennis rally against a ladder of
   computer opponents. Where the ball meets your paddle sets the angle, and
   moving the paddle fast as you hit (a flick) puts spin on the ball, which
   curves it across the table. First to 7 points wins the match and brings a
   tougher opponent: faster returns, quicker feet, smarter placement.
   Fairness: every return and serve the computer makes is chosen only from
   shots that the game's own physics proves you can reach. Before it hits,
   the opponent simulates each candidate shot with the same fixed-step ball
   physics as the game, then simulates your paddle at full speed from where
   it is, assuming you keep drifting the wrong way for a reaction delay
   first. A shot is only allowed if your paddle gets there with room to
   spare. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var COL = {
    bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2',
    pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F7FF', dim: '#8C95B8', red: '#FF5C7A'
  };

  /* ---------- table and physics (shared by the game, the opponent and tests) ---------- */
  var TX0 = 30, TX1 = 370, TY0 = 42, TY1 = 598, NETY = 320;
  var PY = 566, AY = 74, PH = 14, PHW = 39, AHW = 34, BR = 7;
  var PFACE = PY - PH / 2 - BR;      // ball centre y when it meets your paddle
  var AFACE = AY + PH / 2 + BR;      // ball centre y when it meets the opponent's paddle
  var LATE = 16;                     // you can still scoop a ball this far past your paddle face
  var STEP = 1 / 240;
  var PMAX = 820, PACC = 7000, GAIN = 16;   // your paddle: top speed, acceleration
  var PXMIN = TX0 + 12, PXMAX = TX1 - 12;
  var AXMIN = TX0 + 10, AXMAX = TX1 - 10;
  var MAXANG = 55 * Math.PI / 180;
  var SPIN_ACC = 540, SPIN_DECAY = Math.exp(-0.8 * STEP), VXCAP = 1.6;
  var REACT = 0.25, SAFE = 8;        // fairness: assumed reaction time, spare reach in px
  var BOUNCE_AT = 0.68;              // where on its flight the ball touches the table (looks only)

  /* one fixed step of ball flight; returns 1 when it bounces off a rail */
  function ballStep(b) {
    b.vx += b.spin * SPIN_ACC * STEP;
    var cap = Math.abs(b.vy) * VXCAP;
    if (b.vx > cap) b.vx = cap; else if (b.vx < -cap) b.vx = -cap;
    b.spin *= SPIN_DECAY;
    b.x += b.vx * STEP; b.y += b.vy * STEP;
    if (b.x < TX0 + BR) { b.x = 2 * (TX0 + BR) - b.x; b.vx = Math.abs(b.vx); b.spin = -b.spin * 0.6; return 1; }
    if (b.x > TX1 - BR) { b.x = 2 * (TX1 - BR) - b.x; b.vx = -Math.abs(b.vx); b.spin = -b.spin * 0.6; return 1; }
    return 0;
  }
  /* where and after how many steps a ball reaches a paddle face */
  function simArrive(b0, toPlayer) {
    var b = { x: b0.x, y: b0.y, vx: b0.vx, vy: b0.vy, spin: b0.spin }, n = 0, rails = 0;
    while (n < 3000) {
      rails += ballStep(b); n++;
      if (toPlayer ? b.y >= PFACE : b.y <= AFACE) break;
    }
    return { x: b.x, steps: n, t: n * STEP, rails: rails, spin: b.spin };
  }
  /* one fixed step of a paddle. p: {x, v, tx, dir}; dir (keys) overrides the target.
     The ends are soft: a paddle always brakes to a stop at the end of its range
     instead of being stopped dead by it, so running into an end never helps. */
  function padStep(p, vmax, acc, lo, hi) {
    var want = p.dir ? p.dir * vmax : C((p.tx - p.x) * GAIN, -vmax, vmax);
    var up = Math.sqrt(2 * acc * Math.max(0, hi - p.x)), dn = Math.sqrt(2 * acc * Math.max(0, p.x - lo));
    if (want > up) want = up; else if (want < -dn) want = -dn;
    var dv = want - p.v, m = acc * STEP;
    p.v += dv > m ? m : dv < -m ? -m : dv;
    p.x += p.v * STEP;
    if (p.x < lo) { p.x = lo; if (p.v < 0) p.v = 0; }
    if (p.x > hi) { p.x = hi; if (p.v > 0) p.v = 0; }
  }
  /* Fairness. When the opponent hits, you cannot react yet: for the reaction time
     plus one frame of input delay your paddle keeps following whatever you were
     already doing (a held key, or where your pointer was taking it), or you let go
     at some moment in that time and it glides to a stop. Only then do you chase
     the ball at full speed. A ball is fair only if, in every one of those cases,
     your paddle is there in time with SAFE px of reach to spare.
     chaseEnd: where a paddle in state (x, v) at step 'from' is at step 'steps'
     when it chases a ball arriving at X. */
  var chaseP = { x: 0, v: 0, tx: 0, dir: 0 }, holdX = [], holdV = [], caseX = [], caseV = [];
  function stopAt(p) { return C(p.x + p.v * Math.abs(p.v) / (2 * PACC), PXMIN, PXMAX); }
  function chaseEnd(x, v, from, steps, X) {
    var p = chaseP; p.x = x; p.v = v; p.tx = X; p.dir = 0;
    for (var i = from; i < steps; i++) padStep(p, PMAX, PACC, PXMIN, PXMAX);
    return p.x;
  }
  /* the paddle's possible states when you can first react, one per let-go moment h */
  function reactStates(P, steps, react) {
    var rs = Math.min(steps, Math.round((react + 1 / 60) / STEP)), h, i;
    var p = { x: P.x, v: P.v, tx: P.tx, dir: P.dir };
    holdX[0] = p.x; holdV[0] = p.v;
    for (h = 0; h < rs; h++) { padStep(p, PMAX, PACC, PXMIN, PXMAX); if (p.dir) p.tx = stopAt(p); holdX[h + 1] = p.x; holdV[h + 1] = p.v; }
    caseX.length = caseV.length = 0;
    caseX.push(holdX[rs]); caseV.push(holdV[rs]);
    if (P.dir) {   /* a held key can be let go; a pointer target just stays where it was */
      for (h = 0; h < rs; h++) {
        p.x = holdX[h]; p.v = holdV[h]; p.dir = 0; p.tx = stopAt(p);
        for (i = h; i < rs; i++) padStep(p, PMAX, PACC, PXMIN, PXMAX);
        caseX.push(p.x); caseV.push(p.v);
      }
    }
    return rs;
  }
  /* The fair window: arrival x values that pass in every case above, as [lo, hi],
     or null. Each case's window is found by bisection from a point inside it and
     rounded inward, so the window only ever errs on the safe side. */
  var BX0 = TX0 + BR, BX1 = TX1 - BR;
  function fairWindow(P, steps, react) {
    var rs = reactStates(P, steps, react), lo = BX0, hi = BX1, lim = PHW + BR - SAFE;
    for (var c = 0; c < caseX.length; c++) {
      var x = caseX[c], v = caseV[c];
      var ok = function (X) { return Math.abs(chaseEnd(x, v, rs, steps, X) - X) <= lim; };
      var seed = C(x + v * Math.abs(v) / (2 * PACC), BX0, BX1);
      if (!ok(seed)) { seed = C(x, BX0, BX1); if (!ok(seed)) return null; }
      var a, b, k, mid;
      if (ok(BX0)) a = BX0; else { a = seed; b = BX0; for (k = 0; k < 8; k++) { mid = (a + b) / 2; if (ok(mid)) a = mid; else b = mid; } }
      if (a > lo) lo = a;
      if (ok(BX1)) a = BX1; else { a = seed; b = BX1; for (k = 0; k < 8; k++) { mid = (a + b) / 2; if (ok(mid)) a = mid; else b = mid; } }
      if (a < hi) hi = a;
      if (lo > hi) return null;
    }
    return [lo, hi];
  }
  /* Exact spare reach for one arrival (every let-go moment), for tests and the log. */
  function reachMargin(P, arr, react) {
    var rs = reactStates(P, arr.steps, react), worst = 1e9;
    for (var c = 0; c < caseX.length; c++) worst = Math.min(worst, PHW + BR - Math.abs(chaseEnd(caseX[c], caseV[c], rs, arr.steps, arr.x) - arr.x));
    return worst;
  }

  /* ---------- opponents ---------- */
  var LADDER = [
    { name: 'Kip', role: 'Club rookie', color: COL.green },
    { name: 'Lumi', role: 'Park champion', color: COL.cyan },
    { name: 'Brix', role: 'League hitter', color: COL.gold },
    { name: 'Sable', role: 'Spin doctor', color: COL.pink, spin: 1.5 },
    { name: 'Orin', role: 'The wall', color: COL.blue, feet: 1.12, smart: 0.8 },
    { name: 'Vexa', role: 'Sharpshooter', color: COL.violet, smart: 1.3 },
    { name: 'Zed', role: 'Pro tour', color: '#E9EEFF' }
  ];
  var DAILY_NAMES = ['Ash', 'Bo', 'Cyra', 'Dax', 'Echo', 'Fenn', 'Gia', 'Hex', 'Iko', 'Jax', 'Kai', 'Lyra', 'Mox', 'Nim', 'Oki', 'Pax', 'Quin', 'Rue', 'Siv', 'Tal'];
  var DAILY_ROLES = ['Quick feet', 'Spinner', 'Angle hunter', 'Big hitter', 'Steady wall', 'Trickster'];
  var DAILY_COLS = [COL.green, COL.cyan, COL.gold, COL.pink, COL.blue, COL.violet];
  var DAILY_MATCHES = 5;
  var ROMAN = ['', '', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

  function makeOpp(L, base, jit) {
    jit = jit || function () { return 1; };
    var k = L - 1, feet = base.feet || 1, smartK = base.smart || 1, spinK = base.spin || 1;
    return {
      level: L, name: base.name, role: base.role, color: base.color,
      speed: Math.min(950, (240 + 55 * k) * feet * jit()),            // paddle top speed
      acc: 3600 + 400 * k,
      react: Math.max(0.1, 0.32 - 0.025 * k),                          // seconds before it starts reading your shot
      gap: Math.max(0.04, 0.2 - 0.02 * k),                             // seconds between its re-reads of the ball
      readErr: (10 + 53 * Math.pow(0.8, k)) * jit(),                  // misread of a plain shot, px
      spinRead: Math.max(0.18, 1 - 0.08 * k) / Math.sqrt(spinK),       // how much your spin fools it
      s0: Math.min(620, 400 + 20 * k) * jit(),                         // rally speed at the start of a point
      sInc: 20 + 2 * k, sMax: Math.min(920, 700 + 22 * k),
      smart: C((0.25 + 0.12 * k) * smartK, 0, 0.95),                   // how often it hunts the hardest reachable spot
      spinUse: C((0.1 + 0.12 * k) * spinK, 0, 0.92),
      spinMax: C(0.6 + 0.07 * k * spinK, 0, 1),
      smash: Math.min(0.5, 0.04 + 0.05 * k),                          // chance of a faster return
      extra: Math.max(0, 0.15 - 0.05 * k)                             // extra reaction time it grants you on top of REACT
    };
  }
  function ladderOpp(L) {
    var i = L - 1, base = LADDER[i % LADDER.length], lap = Math.floor(i / LADDER.length);
    var o = makeOpp(L, base);
    if (lap > 0) o.name = base.name + (ROMAN[lap + 1] || ' +' + lap);
    return o;
  }
  function dailyLadder(rng) {
    var names = DAILY_NAMES.slice(), out = [];
    for (var i = 0; i < DAILY_MATCHES; i++) {
      var ni = Math.floor(rng() * names.length), name = names.splice(ni, 1)[0];
      var ri = Math.floor(rng() * DAILY_ROLES.length), role = DAILY_ROLES[ri];
      var base = { name: name, role: role, color: DAILY_COLS[(i + ri) % DAILY_COLS.length] };
      if (role === 'Quick feet') base.feet = 1.1;
      if (role === 'Spinner' || role === 'Trickster') base.spin = 1.4;
      if (role === 'Angle hunter') base.smart = 1.3;
      if (role === 'Steady wall') { base.feet = 1.08; base.smart = 0.8; }
      out.push(makeOpp(i + 1 + (i >= 3 ? 1 : 0), base, function () { return 0.94 + rng() * 0.12; }));
      if (role === 'Big hitter') { out[i].s0 = Math.min(640, out[i].s0 * 1.08); out[i].sInc *= 1.15; }
    }
    return out;
  }

  /* ---------- run state ---------- */
  var S;
  var stats = { aiShots: 0, minMargin: 99, fallbacks: 0, cands: 0 };

  function newBall() { return { x: W / 2, y: PFACE, vx: 0, vy: 0, spin: 0, z: 0, from: 'p', p0: PFACE, p1: AFACE, bounced: false, passed: false, trail: [] }; }

  function newRun(g) {
    S = {
      P: { x: W / 2, v: 0, tx: W / 2, dir: 0, swing: 0, flash: 0 },
      A: { x: W / 2, v: 0, tx: W / 2, dir: 0, swing: 0, flash: 0, thinkT: 0, bias: 0, T0: 1, nextThink: 0 },
      ball: newBall(), acc: 0,
      level: 1, opp: null, daily: g.mode === 'daily', ladder: null,
      pts: [0, 0], served: 0, server: 'p', speed: 400,
      phase: 'intro', phaseT: 0, serveT: 0, rally: 0, playerHits: 0, aiTouched: false,
      banner: '', bannerSub: '', bannerT: 0, bannerCol: COL.white,
      beaten: 0, ptsWon: 0, ptsLost: 0, longest: 0, winners: 0, curves: 0, aces: 0,
      speedLines: [], marks: [], railFlash: [0, 0], crowd: [], excite: 0, roarT: 0,
      heart: 0, lastPoint: null, keyL: false, keyR: false, touch: null, demo: false
    };
    for (var i = 0; i < 26; i++) S.speedLines.push({ x: TX0 + Math.random() * (TX1 - TX0), y: Math.random() * H, l: 30 + Math.random() * 60 });
    for (var side = 0; side < 2; side++) {
      for (var r = 0; r < 26; r++) for (var c = 0; c < 2; c++) {
        S.crowd.push({ x: side ? 377 + c * 11 + (r % 2) * 3 : 8 + c * 11 + (r % 2) * 3, y: 52 + r * 21 + c * 6, ph: Math.random() * TAU, col: [COL.violet, COL.blue, COL.cyan, COL.pink, COL.green, COL.gold][Math.floor(Math.random() * 6)], jump: 0 });
      }
    }
    if (S.daily) S.ladder = dailyLadder(g.rng);
    setOpp(g, 1);
    g.stat('match', '0–0');
  }

  function setOpp(g, L) {
    S.level = L;
    S.opp = S.daily ? S.ladder[L - 1] : ladderOpp(L);
    S.pts = [0, 0]; S.served = 0;
    S.phase = 'intro'; S.phaseT = 0;
    S.A.x = S.A.tx = W / 2; S.A.v = 0;
    g.stat('opp', S.opp.name);
    g.stat('match', '0–0');
  }

  function serverFor() {
    var n = S.pts[0] + S.pts[1];
    if (S.pts[0] >= 6 && S.pts[1] >= 6) return n % 2 ? 'a' : 'p';
    return Math.floor(n / 2) % 2 ? 'a' : 'p';
  }

  function beginServe(g) {
    S.server = serverFor();
    S.phase = 'serve'; S.phaseT = 0; S.serveT = 0;
    S.rally = 0; S.playerHits = 0; S.aiTouched = false;
    S.speed = S.opp.s0;
    var b = S.ball = newBall();
    b.from = S.server;
    if (S.server === 'a') { S.A.tx = TX0 + 60 + g.rng() * (TX1 - TX0 - 120); b.y = AFACE; }
    var mp = S.pts[0] === 6 || S.pts[1] === 6;
    if (S.pts[0] === 6 && S.pts[1] === 6) setBanner('DECIDER', 'Next point wins the match', COL.gold, 1.3);
    else if (S.pts[0] === 6) setBanner('MATCH POINT', 'One more to beat ' + S.opp.name, COL.gold, 1.3);
    else if (mp) setBanner('MATCH POINT', S.opp.name + ' needs one more', COL.pink, 1.3);
  }

  function setBanner(t, sub, col, dur) { S.banner = t; S.bannerSub = sub || ''; S.bannerCol = col || COL.white; S.bannerT = S.bannerMax = dur || 1.2; }

  /* ---------- hits ---------- */
  function hitSound(n, strong) {
    var f = TA.note(Math.min(13, Math.floor(n / 2)), 330);
    TA.tone({ f: f, d: 0.07, type: 'square', v: 0.13 });
    TA.tone({ f: f * 2, f2: f, d: 0.05, type: 'triangle', v: 0.1 });
    TA.tone({ noise: true, f: 5200, hp: true, d: 0.03, v: strong ? 0.16 : 0.09 });
  }

  function launch(b, x, y, vx, vy, spin, from) {
    b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.spin = spin; b.from = from;
    b.p0 = y; b.p1 = from === 'p' ? AFACE : PFACE; b.bounced = false; b.passed = false;
  }

  function playerHit(g, late) {
    var b = S.ball, P = S.P;
    var o = C((b.x - P.x) / (PHW + BR * 0.4), -1, 1);
    var ang = o * MAXANG * (late ? 0.7 : 1);
    var f = P.v / PMAX, af = Math.abs(f);
    var spin = af > 0.3 ? (f > 0 ? 1 : -1) * Math.min(1, (af - 0.3) / 0.6) : 0;
    var s = S.speed;
    S.speed = Math.min(S.opp.sMax, S.speed + S.opp.sInc);
    launch(b, b.x, PFACE, s * Math.tan(ang), -s, spin, 'p');
    S.rally++; S.playerHits++;
    P.swing = 1; P.flash = 1;
    var strong = Math.abs(o) > 0.72 || Math.abs(spin) > 0.6;
    hitSound(S.rally, strong);
    g.fx.spray(b.x, b.y, spin ? COL.pink : COL.cyan, 10 + (strong ? 6 : 0), -Math.PI / 2 + ang, 0.9, 260);
    g.fx.ring(b.x, b.y, COL.cyan, 26, 0.25);
    if (Math.abs(spin) > 0.6) { g.fx.text(b.x, b.y - 26, 'CURVE', COL.pink, 16); TA.sfx('whoosh'); S.curves++; }
    else if (Math.abs(o) > 0.78) g.fx.text(b.x, b.y - 26, 'SHARP', COL.gold, 15);
    else if (late) g.fx.text(b.x, b.y - 26, 'SAVE!', COL.green, 15);
    if (strong) { g.fx.hitstop(0.035); g.fx.shake(2.5, 0.1); }
    g.buzz(6);
    milestone(g);
    aiRead(g);
  }

  function milestone(g) {
    if (S.rally > S.longest) S.longest = S.rally;
    if (S.rally >= 5 && S.rally % 5 === 0) {
      g.fx.text(W / 2, NETY - 48, 'RALLY ' + S.rally + '!', S.rally >= 15 ? COL.gold : COL.cyan, 20 + Math.min(10, S.rally / 3));
      TA.sfx('combo', Math.min(12, S.rally / 5 + 3));
      crowdMurmur(Math.min(1, S.rally / 20));
      S.excite = Math.min(1, S.excite + 0.35);
    }
  }

  /* the opponent starts reading your shot */
  function aiRead(g) {
    var A = S.A, O = S.opp, b = S.ball;
    var arr = simArrive(b, false);
    var sig = O.readErr + 170 * Math.abs(b.spin) * O.spinRead + 25 * Math.abs(b.vx / b.vy) + Math.max(0, S.speed - 430) * 0.12;
    A.bias = gauss(g.rng) * sig;
    A.T0 = arr.t; A.thinkT = O.react; A.nextThink = 0;
  }
  function gauss(r) { var u = Math.max(1e-6, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }

  /* the opponent picks a return (or a serve) from shots you can provably reach */
  function aiShot(g, fromX, serve) {
    var O = S.opp, P = S.P, b = S.ball;
    var react = REACT + O.extra;
    var smash = !serve && S.rally >= 2 && g.rng() < O.smash;
    var s = serve ? O.s0 * 0.92 : smash ? Math.min(O.sMax * 1.15, S.speed * 1.25) : S.speed;
    var spins = [0];
    if (g.rng() < O.spinUse) spins.push(O.spinMax, -O.spinMax, O.spinMax * 0.5, -O.spinMax * 0.5);
    var cands = [], tries = 0;
    while (!cands.length && tries < 6) {
      var steps = simArrive({ x: fromX, y: AFACE, vx: 0, vy: s, spin: 0 }, true).steps;   /* the same for every angle */
      var win = fairWindow(P, steps, react);
      if (win) {
        for (var i = -20; i <= 20; i++) {
          var a = i / 20 * MAXANG;
          for (var k = 0; k < spins.length; k++) {
            var arr = simArrive({ x: fromX, y: AFACE, vx: s * Math.tan(a), vy: s, spin: spins[k] }, true);
            if (arr.steps !== steps || arr.x < win[0] || arr.x > win[1]) continue;
            /* harder = farther from the middle of what you can reach, plus spin */
            cands.push({ a: a, spin: spins[k], s: s, arr: arr, d: Math.abs(arr.x - (win[0] + win[1]) / 2) + 40 * Math.abs(spins[k]) });
          }
        }
      }
      if (!cands.length) { s *= 0.9; tries++; }
    }
    var pick;
    if (!cands.length) {
      /* never expected (straight at your paddle is always reachable); kept as a guard */
      stats.fallbacks++;
      var aim = Math.atan2(C(P.x, TX0 + 40, TX1 - 40) - fromX, PFACE - AFACE);
      pick = { a: aim, spin: 0, s: O.s0 * 0.7 };
    } else {
      stats.cands += cands.length;
      cands.sort(function (x, y) { return y.d - x.d; });
      if (g.rng() < Math.min(0.97, O.smart + 0.03 * S.rally)) pick = cands[Math.floor(g.rng() * Math.max(1, Math.ceil(cands.length * 0.12)))];
      else {
        /* a plainer shot: anywhere in the easier two thirds */
        var lo = Math.floor(cands.length * 0.33);
        pick = cands[lo + Math.floor(g.rng() * (cands.length - lo))];
      }
    }
    stats.aiShots++;
    launch(b, fromX, AFACE, pick.s * Math.tan(pick.a), pick.s, pick.spin, 'a');
    S.lastAi = { smash: smash && pick.s > S.speed * 1.1, x: fromX, a: pick.a, spin: pick.spin, s: pick.s, arrX: pick.arr ? pick.arr.x : null, steps: pick.arr ? pick.arr.steps : null, m: null, P: { x: P.x, v: P.v, tx: P.tx, dir: P.dir }, react: react };
    if (S.log && pick.arr) { S.lastAi.m = reachMargin(S.lastAi.P, pick.arr, react); stats.minMargin = Math.min(stats.minMargin, S.lastAi.m); }
    if (S.log) S.log.push(S.lastAi);
    S.A.swing = 1; S.A.flash = 1;
    if (!serve) S.speed = Math.min(O.sMax, S.speed + O.sInc);
    S.rally++; S.aiTouched = true;
    hitSound(S.rally, Math.abs(pick.spin) > 0.5);
    g.fx.spray(fromX, AFACE, O.color, 9, Math.PI / 2 + pick.a, 0.9, 240);
    g.fx.ring(fromX, AFACE, O.color, 24, 0.25);
    if (Math.abs(pick.spin) > 0.5) TA.tone({ noise: true, f: 500, f2: 2600, d: 0.16, v: 0.08 });
    if (smash && pick.s > S.speed * 1.1) { g.fx.text(fromX, AFACE + 30, 'SMASH', COL.gold, 16); g.fx.shake(3, 0.12); TA.tone({ noise: true, f: 3000, f2: 300, d: 0.12, v: 0.14 }); }
    milestone(g);
  }

  /* ---------- points ---------- */
  function crowdRoar(big) {
    var v = big ? 0.3 : 0.2;
    TA.tone({ noise: true, f: 700, f2: 2200, d: 1.3, v: v, q: 0.6 });
    TA.tone({ noise: true, f: 1600, f2: 900, d: 1.0, v: v * 0.6, at: 0.08, q: 0.8 });
    TA.tone({ noise: true, f: 3200, hp: true, d: 0.7, v: v * 0.35, at: 0.15 });
    if (big) TA.tone({ noise: true, f: 1200, f2: 3000, d: 1.6, v: 0.18, at: 0.4 });
  }
  function crowdMurmur(k) { TA.tone({ noise: true, f: 500, f2: 900 + 700 * k, d: 0.9, v: 0.06 + 0.08 * k, q: 0.5 }); }

  function pointTo(g, who) {
    var b = S.ball, O = S.opp;
    S.phase = 'point'; S.phaseT = 0;
    var mine = who === 'p';
    S.pts[mine ? 0 : 1]++;
    g.stat('match', S.pts[0] + '–' + S.pts[1]);
    S.lastPoint = who;
    if (mine) {
      S.ptsWon++;
      var pts = 100 + 15 * Math.min(40, S.rally), label = 'POINT';
      var ace = S.server === 'p' && !S.aiTouched;
      if (ace) { pts += 50; label = 'ACE'; S.aces++; }
      else if (Math.abs(b.spin) > 0.25) { pts += 40; label = 'CURVE WINNER'; }
      else if (S.rally >= 10) label = 'RALLY WON';
      else label = 'WINNER';
      S.winners++;
      g.addScore(pts);
      g.fx.text(C(b.x, 70, 330), NETY - 130, '+' + pts, COL.gold, 24);
      setBanner(label, (S.rally > 1 ? S.rally + ' shot rally  ·  ' : '') + '+' + pts, COL.gold, 1.1);
      var big = S.rally >= 8 || ace || label === 'CURVE WINNER';
      crowdRoar(big);
      TA.sfx('coin', Math.min(9, S.pts[0] + 2));
      g.fx.flash(COL.gold, 0.18); g.fx.shake(big ? 7 : 4, 0.25);
      for (var i = 0; i < S.crowd.length; i++) S.crowd[i].jump = 0.6 + Math.random() * 0.6 + (big ? 0.5 : 0);
      g.fx.spray(14, 320, COL.gold, 12, 0, 1.2, 260, 200);
      g.fx.spray(W - 14, 320, COL.pink, 12, Math.PI, 1.2, 260, 200);
      S.excite = 1;
    } else {
      S.ptsLost++;
      setBanner(O.name.toUpperCase() + ' SCORES', S.rally > 1 ? S.rally + ' shot rally' : '', O.color, 1.0);
      TA.sfx('miss'); TA.tone({ f: 180, f2: 70, d: 0.3, type: 'sawtooth', v: 0.12 });
      g.fx.flash(COL.red, 0.16); g.fx.shake(5, 0.2); g.buzz(25);
      S.excite = Math.max(0, S.excite - 0.3);
    }
    if (S.pts[0] >= 7) { S.phase = 'won'; S.phaseT = 0; matchWon(g); }
    else if (S.pts[1] >= 7) { S.phase = 'lost'; S.phaseT = 0; setBanner('MATCH LOST', S.opp.name + ' wins ' + S.pts[1] + '–' + S.pts[0], COL.pink, 2); TA.sfx('lose'); }
  }

  function matchWon(g) {
    S.beaten++;
    var bonus = 250 * S.level + 40 * (7 - S.pts[1]);
    var flawless = S.pts[1] === 0;
    if (flawless) bonus += 300;
    var champ = S.daily && S.level >= DAILY_MATCHES;
    if (champ) bonus += 1000;
    g.addScore(bonus);
    setBanner(champ ? 'CHAMPION!' : flawless ? 'FLAWLESS!' : 'MATCH WON', (S.pts[0] + '–' + S.pts[1]) + '  ·  +' + bonus, COL.gold, 2.3);
    TA.sfx('win'); crowdRoar(true);
    g.fx.flash(COL.gold, 0.3); g.fx.shake(9, 0.4); g.fx.hitstop(0.08);
    for (var i = 0; i < 6; i++) g.fx.burst(60 + i * 56, 200 + (i % 2) * 220, [COL.gold, COL.pink, COL.cyan, COL.green][i % 4], 22, 320, 3.5, 0.9);
    for (var j = 0; j < S.crowd.length; j++) S.crowd[j].jump = 1.6;
  }

  function finish(g, champ) {
    var title = champ ? 'Champion!' : 'Match lost';
    var msg = champ ? 'You beat all ' + DAILY_MATCHES + ' of today\'s opponents.' :
      S.opp.name + ' (' + S.opp.role.toLowerCase() + ') beat you ' + S.pts[1] + '–' + S.pts[0] + (S.beaten ? ' after ' + S.beaten + ' win' + (S.beaten > 1 ? 's' : '') + '.' : '.');
    S.phase = 'over';
    g.over({ title: title, message: msg, stats: [['Opponents beaten', S.beaten], ['Points won', S.ptsWon], ['Longest rally', S.longest]], delay: 300 });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    if (!S) return;
    S.phaseT += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    S.acc += dt;
    var n = 0;
    while (S.acc >= STEP && n < 40) { S.acc -= STEP; tick(g); n++; if (S.phase === 'over') return; }
    animate(g, dt);

    if (S.phase === 'intro' && S.phaseT > 2.6) beginServe(g);
    else if (S.phase === 'point' && S.phaseT > 1.15) beginServe(g);
    else if (S.phase === 'won' && S.phaseT > 2.4) {
      if (S.daily && S.level >= DAILY_MATCHES) { finish(g, true); return; }
      setOpp(g, S.level + 1); TA.sfx('power');
    } else if (S.phase === 'lost' && S.phaseT > 1.8) finish(g, false);
  }

  function playerInput() {
    var P = S.P;
    P.dir = (S.keyR ? 1 : 0) - (S.keyL ? 1 : 0);
    if (P.dir) P.tx = stopAt(P);   /* let go of the key and the paddle glides to a stop */
  }

  function tick(g) {
    var P = S.P, A = S.A, b = S.ball, O = S.opp;
    playerInput();
    padStep(P, PMAX, PACC, PXMIN, PXMAX);

    /* opponent feet */
    if (S.phase === 'rally' && b.from === 'p') {
      if (A.thinkT > 0) A.thinkT -= STEP;
      else {
        A.nextThink -= STEP;
        if (A.nextThink <= 0) {
          A.nextThink = O.gap;
          var arr = simArrive(b, false);
          var k = Math.pow(C(arr.t / Math.max(0.05, A.T0), 0, 1), 0.8);
          A.tx = C(arr.x + A.bias * k, AXMIN, AXMAX);
        }
      }
    } else if (S.phase === 'rally' && b.from === 'a') {
      A.tx = W / 2 + (b.x - W / 2) * 0.25;
    } else if (S.phase !== 'serve' || S.server !== 'a') A.tx = W / 2;
    padStep(A, O.speed, O.acc, AXMIN, AXMAX);

    if (S.phase === 'serve') {
      S.serveT += STEP;
      if (S.server === 'p') {
        b.x = P.x; b.y = PFACE;
        if (S.serveT > 5) serve(g);
      } else {
        b.x = A.x; b.y = AFACE;
        if (S.serveT > 0.95) aiShot(g, A.x, true);
        if (S.serveT > 0.95) S.phase = 'rally';
      }
      return;
    }
    if (S.phase !== 'rally' && S.phase !== 'point' && S.phase !== 'won' && S.phase !== 'lost') return;
    if (S.phase !== 'rally') { if (!b.gone) { ballStep(b); if (b.y < -40 || b.y > H + 40) b.gone = true; } return; }

    var oy = b.y;
    if (ballStep(b)) railHit(g, b);
    var prog = C((b.y - b.p0) / (b.p1 - b.p0), 0, 1);
    if (!b.bounced && prog >= BOUNCE_AT) { b.bounced = true; S.marks.push({ x: b.x, y: b.y, t: 0, c: b.from === 'p' ? O.color : COL.cyan }); TA.tone({ noise: true, f: 1800, f2: 600, d: 0.04, v: 0.08 }); }

    if (b.vy > 0) {
      if (!b.passed && oy < PFACE && b.y >= PFACE) {
        if (Math.abs(b.x - P.x) <= PHW + BR) { playerHit(g, false); return; }
        b.passed = true;
      }
      if (b.passed && b.y < PFACE + LATE && Math.abs(b.x - P.x) <= PHW + BR - 4) { playerHit(g, true); return; }
      if (b.y > TY1 + 30) pointTo(g, 'a');
    } else {
      if (!b.passed && oy > AFACE && b.y <= AFACE) {
        if (Math.abs(b.x - A.x) <= AHW + BR) { aiShot(g, b.x, false); return; }
        b.passed = true;
      }
      if (b.y < TY0 - 30) pointTo(g, 'p');
    }
  }

  function railHit(g, b) {
    var side = b.x < W / 2 ? 0 : 1;
    S.railFlash[side] = 1; S.railY = b.y;
    TA.tone({ f: 1300, f2: 900, d: 0.03, type: 'triangle', v: 0.08 });
    g.fx.burst(side ? TX1 : TX0, b.y, COL.violet, 6, 140, 2, 0.35);
  }

  function serve(g) {
    if (S.phase !== 'serve' || S.server !== 'p') return;
    var P = S.P, b = S.ball, f = C(P.v / PMAX, -1, 1), af = Math.abs(f);
    var ang = f * 30 * Math.PI / 180;
    var spin = af > 0.3 ? (f > 0 ? 1 : -1) * Math.min(1, (af - 0.3) / 0.6) : 0;
    var s = S.opp.s0 * 0.92;
    launch(b, P.x, PFACE, s * Math.tan(ang), -s, spin, 'p');
    S.phase = 'rally'; S.rally = 1; S.playerHits = 1;
    P.swing = 1; P.flash = 1;
    hitSound(1, spin !== 0);
    g.fx.spray(b.x, b.y, spin ? COL.pink : COL.cyan, 10, -Math.PI / 2 + ang, 0.8, 240);
    if (Math.abs(spin) > 0.6) g.fx.text(b.x, b.y - 26, 'CURVE SERVE', COL.pink, 15);
    aiRead(g);
  }

  /* looks: crowd, paddles, trail, marks */
  function animate(g, dt) {
    var i, b = S.ball;
    S.P.swing = Math.max(0, S.P.swing - dt * 5); S.A.swing = Math.max(0, S.A.swing - dt * 5);
    S.P.flash = Math.max(0, S.P.flash - dt * 4); S.A.flash = Math.max(0, S.A.flash - dt * 4);
    S.railFlash[0] = Math.max(0, S.railFlash[0] - dt * 4); S.railFlash[1] = Math.max(0, S.railFlash[1] - dt * 4);
    S.excite = Math.max(S.phase === 'rally' ? Math.min(1, S.rally / 18) : 0, S.excite - dt * 0.4);
    for (i = 0; i < S.crowd.length; i++) { var c = S.crowd[i]; c.ph += dt * (2 + 6 * S.excite); if (c.jump > 0) c.jump -= dt; }
    for (i = S.marks.length - 1; i >= 0; i--) { S.marks[i].t += dt; if (S.marks[i].t > 0.7) S.marks.splice(i, 1); }
    /* height for the look of a table-tennis arc: up off the bat, down onto the table, up again */
    var prog = C((b.y - b.p0) / ((b.p1 - b.p0) || 1), 0, 1);
    if (S.phase === 'serve') b.z = 6 + Math.sin(S.serveT * 6) * 4;
    else if (prog < BOUNCE_AT) b.z = 24 * Math.sin(Math.PI * prog / BOUNCE_AT);
    else b.z = 11 * Math.sin(Math.PI * Math.min(1, (prog - BOUNCE_AT) / (1 - BOUNCE_AT)) * 0.75);
    if (S.phase === 'rally' || S.phase === 'point') { b.trail.push({ x: b.x, y: b.y - b.z }); if (b.trail.length > 12) b.trail.shift(); }
    else b.trail.length = 0;
    /* speed lines */
    var sp = Math.hypot(b.vx, b.vy), inten = speedIntensity();
    for (i = 0; i < S.speedLines.length; i++) {
      var L = S.speedLines[i];
      L.y += (b.vy >= 0 ? 1 : -1) * (300 + sp * 1.4) * dt * (0.4 + inten);
      if (L.y > H + 80) { L.y = -80; L.x = TX0 + Math.random() * (TX1 - TX0); }
      if (L.y < -80) { L.y = H + 80; L.x = TX0 + Math.random() * (TX1 - TX0); }
    }
    /* heartbeat in long rallies */
    if (S.phase === 'rally' && S.rally >= 8) {
      S.heart -= dt;
      if (S.heart <= 0) { S.heart = Math.max(0.32, 0.7 - S.rally * 0.012); TA.tone({ f: 70, f2: 45, d: 0.14, type: 'sine', v: 0.22 }); }
    }
  }
  function speedIntensity() {
    if (S.phase !== 'rally') return 0;
    return C((S.speed - 440) / 300, 0, 1) * 0.7 + C(S.rally / 20, 0, 1) * 0.5;
  }

  /* start-screen demo: a gentle rally between two ghost paddles */
  function demo(g, dt) {
    var b = S.ball, P = S.P, A = S.A;
    S.acc += dt;
    while (S.acc >= STEP) {
      S.acc -= STEP;
      if (b.vy === 0) launch(b, W / 2, PFACE, 140, -360, 0, 'p');
      ballStep(b);
      if (b.vy < 0 && b.y <= AFACE) launch(b, b.x, AFACE, (Math.random() - 0.5) * 420, 360, (Math.random() - 0.5) * 0.6, 'a');
      if (b.vy > 0 && b.y >= PFACE) launch(b, b.x, PFACE, (Math.random() - 0.5) * 420, -360, (Math.random() - 0.5) * 0.6, 'p');
      P.tx = b.vy > 0 ? simArrive(b, true).x : W / 2; A.tx = b.vy < 0 ? simArrive(b, false).x : W / 2;
      padStep(P, 600, 5000, PXMIN, PXMAX); padStep(A, 600, 5000, AXMIN, AXMAX);
    }
    S.phase = 'demo';
    animate(g, dt);
  }

  /* ---------- draw ---------- */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.6; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) { ctx.globalAlpha = a == null ? 1 : a; ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

  function draw(g, ctx) {
    if (!S) return;
    var O = S.opp, t = g.t + (S.demoT || 0), i;
    ctx.fillStyle = COL.bg0; ctx.fillRect(0, 0, W, H);
    /* crowd */
    for (i = 0; i < S.crowd.length; i++) {
      var c = S.crowd[i], j = c.jump > 0 ? Math.abs(Math.sin(c.jump * 9)) * 5 : 0;
      var bob = Math.sin(c.ph) * (0.6 + 1.6 * S.excite);
      ctx.globalAlpha = 0.25 + 0.35 * S.excite + (c.jump > 0 ? 0.3 : 0);
      ctx.fillStyle = c.col;
      ctx.beginPath(); ctx.arc(c.x, c.y - bob - j, 3.6, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* table */
    var tg = ctx.createLinearGradient(0, TY0, 0, TY1);
    tg.addColorStop(0, rgba(O.color, 0.10)); tg.addColorStop(0.5, '#0e1328'); tg.addColorStop(1, 'rgba(53,217,242,0.10)');
    ctx.fillStyle = COL.bg1; TA.rrect(ctx, TX0, TY0, TX1 - TX0, TY1 - TY0, 10); ctx.fill();
    ctx.fillStyle = tg; TA.rrect(ctx, TX0, TY0, TX1 - TX0, TY1 - TY0, 10); ctx.fill();
    /* speed lines */
    var inten = speedIntensity();
    if (inten > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.5;
      for (i = 0; i < S.speedLines.length; i++) {
        var L = S.speedLines[i];
        ctx.strokeStyle = i % 3 ? 'rgba(53,217,242,' + (0.22 * inten) + ')' : 'rgba(255,209,102,' + (0.2 * inten) + ')';
        ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.x, L.y + L.l * (0.6 + inten)); ctx.stroke();
      }
      ctx.restore();
    }
    /* lines */
    ctx.strokeStyle = 'rgba(244,247,255,0.22)'; ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(W / 2, TY0 + 8); ctx.lineTo(W / 2, TY1 - 8); ctx.stroke(); ctx.setLineDash([]);
    /* rally number */
    if (S.rally > 1 && S.phase !== 'intro') {
      var ra = S.phase === 'rally' ? 0.1 + 0.25 * C(S.rally / 20, 0, 1) : 0.08;
      ctx.globalAlpha = ra;
      TA.text(ctx, String(S.rally), W / 2, NETY - 72, 84, S.rally >= 15 ? COL.gold : COL.cyan);
      TA.text(ctx, 'RALLY', W / 2, NETY - 26, 14, COL.white);
      ctx.globalAlpha = 1;
    }
    /* edge glow + rails */
    var ex = S.excite;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(COL.violet, 0.55 + 0.35 * ex * (0.5 + 0.5 * Math.sin(t * 8))); ctx.lineWidth = 3;
    TA.rrect(ctx, TX0, TY0, TX1 - TX0, TY1 - TY0, 10); ctx.stroke();
    for (var sd = 0; sd < 2; sd++) {
      if (S.railFlash[sd] > 0) {
        var rx = sd ? TX1 : TX0, ry = S.railY || NETY;
        var gr = ctx.createLinearGradient(0, ry - 90, 0, ry + 90);
        gr.addColorStop(0, 'rgba(139,92,246,0)'); gr.addColorStop(0.5, 'rgba(230,220,255,' + S.railFlash[sd] + ')'); gr.addColorStop(1, 'rgba(139,92,246,0)');
        ctx.strokeStyle = gr; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(rx, ry - 90); ctx.lineTo(rx, ry + 90); ctx.stroke();
      }
    }
    ctx.restore();
    /* end lines tinted */
    ctx.strokeStyle = rgba(O.color, 0.7); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(TX0 + 10, TY0 + 1.5); ctx.lineTo(TX1 - 10, TY0 + 1.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(53,217,242,0.8)';
    ctx.beginPath(); ctx.moveTo(TX0 + 10, TY1 - 1.5); ctx.lineTo(TX1 - 10, TY1 - 1.5); ctx.stroke();
    /* bounce marks */
    for (i = 0; i < S.marks.length; i++) {
      var mk = S.marks[i], k = mk.t / 0.7;
      ctx.strokeStyle = rgba(mk.c, 0.7 * (1 - k)); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(mk.x, mk.y, 6 + 16 * k, 4 + 10 * k, 0, 0, TAU); ctx.stroke();
    }
    /* net */
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(TX0 - 6, NETY + 3, TX1 - TX0 + 12, 6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, TX0 - 8, NETY, 14, COL.white, 0.6); glow(ctx, TX1 + 8, NETY, 14, COL.white, 0.6);
    ctx.restore();
    ctx.strokeStyle = 'rgba(244,247,255,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(TX0 - 8, NETY); ctx.lineTo(TX1 + 8, NETY); ctx.stroke();
    ctx.strokeStyle = 'rgba(244,247,255,0.25)'; ctx.lineWidth = 1;
    for (var nx = TX0; nx < TX1; nx += 8) { ctx.beginPath(); ctx.moveTo(nx, NETY - 3); ctx.lineTo(nx + 4, NETY + 3); ctx.stroke(); }
    ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(TX0 - 8, NETY, 4, 0, TAU); ctx.arc(TX1 + 8, NETY, 4, 0, TAU); ctx.fill();
    /* match score beside the net */
    if (S.phase !== 'demo') {
      TA.text(ctx, String(S.pts[1]), TX1 - 28, NETY - 30, 30, O.color);
      TA.text(ctx, String(S.pts[0]), TX1 - 28, NETY + 32, 30, COL.cyan);
      TA.text(ctx, O.name.toUpperCase(), TX1 - 28, NETY - 54, 9.5, COL.dim, 'center', '800');
      TA.text(ctx, 'YOU', TX1 - 28, NETY + 56, 9.5, COL.dim, 'center', '800');
    }
    drawPaddle(ctx, S.A.x, AY, AHW, O.color, S.A.swing, S.A.flash, true);
    drawPaddle(ctx, S.P.x, PY, PHW, COL.cyan, S.P.swing, S.P.flash, false);
    drawBall(ctx, t);
  }

  function drawPaddle(ctx, x, y, hw, color, swing, flash, top) {
    var off = (top ? 1 : -1) * swing * 6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y + off, hw * 1.6, color, 0.55 + 0.4 * flash);
    ctx.restore();
    ctx.fillStyle = flash > 0.4 ? '#ffffff' : color;
    TA.rrect(ctx, x - hw, y - PH / 2 + off, hw * 2, PH, 7); ctx.fill();
    ctx.fillStyle = 'rgba(8,10,18,0.55)';
    TA.rrect(ctx, x - hw + 4, y - PH / 2 + 4 + off, hw * 2 - 8, PH - 8, 3); ctx.fill();
    /* sweet spot and edge ticks: centre hits go straight, edge hits go wide */
    ctx.fillStyle = color;
    ctx.fillRect(x - 1.5, y - PH / 2 + 3 + off, 3, PH - 6);
    ctx.globalAlpha = 0.7;
    ctx.fillRect(x - hw + 6, y - 2 + off, 4, 4); ctx.fillRect(x + hw - 10, y - 2 + off, 4, 4);
    ctx.globalAlpha = 1;
  }

  function drawBall(ctx, t) {
    var b = S.ball;
    if (b.gone) return;
    var spinA = Math.min(1, Math.abs(b.spin));
    var hot = C((Math.abs(b.vy) - 480) / 300, 0, 1);
    var col = spinA > 0.2 ? COL.pink : hot > 0.4 ? COL.gold : COL.white;
    var zy = b.y - b.z * 0.9, r = BR * (1 + b.z / 70);
    /* shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(b.x + b.z * 0.3, b.y + 2, BR * (1 - b.z / 90), BR * 0.7 * (1 - b.z / 90), 0, 0, TAU); ctx.fill();
    /* trail */
    if (b.trail.length > 1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (var i = 1; i < b.trail.length; i++) {
        var a0 = b.trail[i - 1], a1 = b.trail[i], k = i / b.trail.length;
        ctx.strokeStyle = rgba(col === COL.white ? COL.cyan : col, 0.5 * k);
        ctx.lineWidth = r * 1.6 * k;
        ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, b.x, zy, r * 3.4, col === COL.white ? COL.cyan : col, 0.8);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, zy, r, 0, TAU); ctx.fill();
    if (spinA > 0.1) {
      /* spinning seam */
      var a = t * 30 * (b.spin > 0 ? 1 : -1);
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, zy, r * 0.65, a, a + 2.2); ctx.stroke();
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var O = S.opp, t = g.t;
    /* top strip: who you are playing */
    if (S.phase !== 'demo') {
      ctx.fillStyle = O.color; ctx.beginPath(); ctx.arc(16, 20, 6, 0, TAU); ctx.fill();
      TA.text(ctx, O.name, 28, 20, 16, COL.white, 'left');
      ctx.font = '800 16px system-ui, -apple-system, "Segoe UI", sans-serif';
      var nw = ctx.measureText(O.name).width;
      TA.text(ctx, O.role, 36 + nw, 21, 11.5, COL.dim, 'left', '700');
      TA.text(ctx, S.daily ? 'MATCH ' + S.level + ' OF ' + DAILY_MATCHES : 'OPPONENT ' + S.level, W - 12, 20, 11.5, O.color, 'right', '800');
    }
    /* bottom strip */
    if (S.phase === 'serve' && S.server === 'p') {
      var pulse = 0.65 + 0.35 * Math.sin(t * 6);
      ctx.globalAlpha = pulse;
      TA.text(ctx, 'Your serve: tap or press Space', W / 2, H - 26, 14, COL.white);
      ctx.globalAlpha = 1;
      TA.text(ctx, 'Move while you serve to put spin on it', W / 2, H - 10, 10.5, COL.dim, 'center', '600');
    } else if (S.phase === 'serve') {
      TA.text(ctx, O.name + ' to serve', W / 2, H - 20, 12, COL.dim, 'center', '700');
    } else if (S.phase === 'rally' && S.ptsWon + S.ptsLost === 0 && S.level === 1 && S.rally <= 3) {
      TA.text(ctx, 'Hit with the paddle edge to angle it, move fast to curve it', W / 2, H - 20, 10.5, COL.dim, 'center', '600');
    }
    /* banner */
    if (S.bannerT > 0 && S.phase !== 'intro') {
      var age = S.bannerMax - S.bannerT, a = C(S.bannerT / 0.3, 0, 1), sc = age < 0.15 ? 1.3 - age / 0.15 * 0.3 : 1;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, NETY + 70, W, S.bannerSub ? 70 : 50);
      TA.text(ctx, S.banner, W / 2, NETY + 96, Math.round(30 * sc), S.bannerCol);
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, NETY + 124, 13, COL.white, 'center', '700');
      ctx.globalAlpha = 1;
    }
    /* opponent intro */
    if (S.phase === 'intro') {
      var k = TA.ease(S.phaseT * 3);
      ctx.fillStyle = 'rgba(8,10,18,' + (0.8 * C(S.phaseT * 4, 0, 1)) + ')'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W / 2, 300); ctx.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k); ctx.globalAlpha = k;
      ctx.fillStyle = '#111522'; TA.rrect(ctx, -150, -130, 300, 270, 18); ctx.fill();
      ctx.strokeStyle = O.color; ctx.lineWidth = 2; TA.rrect(ctx, -150, -130, 300, 270, 18); ctx.stroke();
      TA.text(ctx, S.daily ? 'TODAY · MATCH ' + S.level + ' OF ' + DAILY_MATCHES : S.level === 1 ? 'FIRST OPPONENT' : 'NEXT OPPONENT', 0, -102, 12, COL.dim, 'center', '800');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -56, 46, O.color, 0.7); ctx.restore();
      TA.text(ctx, O.name, 0, -56, 40, O.color);
      TA.text(ctx, O.role, 0, -22, 14, COL.white, 'center', '700');
      var bars = [['Speed', C((O.speed - 150) / 800, 0.06, 1)], ['Reads you', C(1 - (O.readErr - 8) / 60, 0.06, 1)], ['Spin', C(O.spinUse / 0.92, 0.06, 1)], ['Placement', C(O.smart / 0.95, 0.06, 1)]];
      for (var i = 0; i < bars.length; i++) {
        var y = 10 + i * 24;
        TA.text(ctx, bars[i][0], -120, y, 11.5, COL.dim, 'left', '700');
        ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, -24, y - 5, 140, 10, 5); ctx.fill();
        ctx.fillStyle = O.color; TA.rrect(ctx, -24, y - 5, 140 * bars[i][1] * C(S.phaseT * 2.5 - i * 0.15, 0, 1), 10, 5); ctx.fill();
      }
      TA.text(ctx, 'First to 7 points', 0, 116, 12, COL.white, 'center', '700');
      ctx.restore();
      if (S.phaseT > 0.6) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6); TA.text(ctx, 'Tap or press Space to start', W / 2, 470, 13, COL.white, 'center', '700'); ctx.globalAlpha = 1; }
    }
  }

  /* ---------- input ---------- */
  function press(g) {
    if (S.phase === 'intro' && S.phaseT > 0.6) { beginServe(g); TA.sfx('click'); return; }
    if (S.phase === 'serve' && S.server === 'p') serve(g);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__rally = {
      S: function () { return S; }, stats: stats, simArrive: simArrive, reachMargin: reachMargin, fairWindow: fairWindow, reactStates: reactStates, padStep: padStep, ballStep: ballStep,
      ladderOpp: ladderOpp, dailyLadder: dailyLadder, setLevel: function (L) { setOpp(TA.current, L); },
      K: { W: W, H: H, TX0: TX0, TX1: TX1, PY: PY, AY: AY, PFACE: PFACE, AFACE: AFACE, PHW: PHW, AHW: AHW, BR: BR, STEP: STEP, PMAX: PMAX, PACC: PACC, PXMIN: PXMIN, PXMAX: PXMAX, REACT: REACT, SAFE: SAFE, MAXANG: MAXANG, LATE: LATE, DAILY_MATCHES: DAILY_MATCHES }
    };
  }

  TA.run({
    slug: 'rally-volley', width: W, height: H, maxScale: 1.25,
    coachAt: 0.11,
    modes: [
      { id: 'endless', label: 'Endless ladder', hint: 'Beat each opponent to 7 points to face a tougher one. One lost match ends the run.' },
      { id: 'daily', label: "Today's run", hint: 'The same five opponents for everyone today. Beat all five to be champion.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') demo(g, dt);
      else { animate(g, dt); }
    },
    down: function (g, p, e) {
      if (e.pointerType === 'mouse') { S.P.tx = C(p.x, PXMIN, PXMAX); S.mouse = true; }
      else S.touch = { x: p.x };
      S.keyL = S.keyR = false;
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') { S.P.tx = C(p.x, PXMIN, PXMAX); S.mouse = true; return; }
      if (!S.touch) return;
      /* touch works like a touchpad: drag anywhere, the paddle follows your finger's movement */
      S.P.tx = C(S.P.tx + dx * 1.3, PXMIN, PXMAX);
    },
    up: function (g, p, info, e) {
      if (e.pointerType !== 'mouse') S.touch = null;
      if (info.tap || e.pointerType === 'mouse') press(g);
    },
    key: function (g, k) {
      if (k === 'ArrowLeft' || k === 'KeyA') S.keyL = true;
      if (k === 'ArrowRight' || k === 'KeyD') S.keyR = true;
      if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'Enter') press(g);
    },
    keyup: function (g, k) {
      if (k === 'ArrowLeft' || k === 'KeyA') S.keyL = false;
      if (k === 'ArrowRight' || k === 'KeyD') S.keyR = false;
    },
    onMode: function (g) { newRun(g); }
  });
})();
