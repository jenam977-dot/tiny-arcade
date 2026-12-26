/* Planet Hop — a tiny astronaut runs around small round planets, each with
   its own ring of gravity. Tap to jump straight off the surface; once you
   cross into another planet's ring its pull bends your flight down onto it.
   Climb from planet to planet, grab stardust, leave before you run into
   spikes, slip past orbiting moons and get off fading planets in time. Miss
   every ring and you drift off into space.
   Fairness: every planet is placed only after a check that uses the very
   same flight physics as the game. It simulates a jump at every angle (and,
   where moons or fading planets make timing matter, at every moment of the
   shared 3.2 s cycle), then walks the astronaut forward from every place
   and moment you could have landed on the planet before, and only keeps the
   new planet when each of those landings meets a jump window at least as
   long as the current difficulty allows before any spike or fade. Spikes are
   placed after that, away from every landing spot. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, lerp = TA.lerp, W = 400, H = 640, TAU = Math.PI * 2;
  var DEBUG = /[?&]debug\b/.test(location.search);

  /* ---------- physics constants (shared by the game and the checker) ---------- */
  var PH = {
    G: 1000,        // pull inside a gravity ring, px/s^2 (same strength everywhere in the ring)
    PAD: 62,        // ring radius = planet radius + PAD
    V: 410,         // jump speed off the surface (a straight-up jump always leaves the ring)
    DT: 1 / 120,    // fixed physics step
    BODY: 7,        // astronaut radius in flight (feet touch when centre is this far from the surface)
    T: 3.2,         // shared cycle for moons and fading planets (s)
    MOON_R: 9,
    MAXF: 6,        // longest flight before you count as lost
    NA: 180,        // jump angle samples
    NT: 24,         // cycle samples when timing matters
    MAXWAIT: 7,     // the checker looks this far ahead on a planet
    REGROW: 1.6,    // a faded planet comes back after this long
    FADE_GAP: 0.05  // windows on a fading planet must end this long before you would still be in its ring
  };
  var DT = PH.DT;
  var COL = { bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EEF4FF' };
  var PCOL = [
    { c: '#8B5CF6', l: '#c4b0ff', d: '#24124f', rgb: '139,92,246' },
    { c: '#4D8DFF', l: '#a9c8ff', d: '#0d2457', rgb: '77,141,255' },
    { c: '#35D9F2', l: '#b5f3ff', d: '#063f4a', rgb: '53,217,242' },
    { c: '#A3E635', l: '#dcf7a8', d: '#2a4207', rgb: '163,230,53' }
  ];
  var LOST = { k: 'lost' };
  /* first jumps are forgiving: until planet TETHER_UNTIL a tether reels you back
     to the last planet you landed on (TETHERS per run) instead of ending the run */
  var TETHERS = 3, TETHER_UNTIL = 15, REEL = 0.55;

  function mod(x, m) { x %= m; return x < 0 ? x + m : x; }
  function wrapA(a) { a = mod(a + Math.PI, TAU); return a - Math.PI; }
  /* Fading planets start to fade when you land on them; the checker plans
     with every planet solid (genMode) and handles the fade with a deadline. */
  var genMode = false;
  function solidAt(p, t) {
    if (genMode || !p.flick || p.fadeAt == null) return true;
    return !(t >= p.fadeAt && t < p.fadeAt + PH.REGROW);
  }
  function moonAng(p, t) { return p.moon.ph + p.moon.w * t; }
  function onSpike(p, a, m) {
    for (var i = 0; i < p.spikes.length; i++) { var s = p.spikes[i]; if (Math.abs(wrapA(a - s.a)) < s.hw + m) return true; }
    return false;
  }
  function spikeMargin(p) { return 5 / p.r; }
  /* A landing on the spikes is not a landing. */
  function safeLand(Q, a) { return !Q.spikes.length || !onSpike(Q, a, spikeMargin(Q)); }

  /* ---------- flight ---------- */
  function launch(P, a, o) {
    var nx = Math.cos(a), ny = Math.sin(a), d = P.r + PH.BODY + 0.5;
    o.x = P.x + nx * d; o.y = P.y + ny * d;
    o.vx = nx * PH.V - ny * P.s * P.runV; o.vy = ny * PH.V + nx * P.s * P.runV;
    o.ft = 0; o.from = P; o.inF = true;
    return o;
  }
  /* Does the straight line ahead (no ring pulls here) cross any ring? */
  function rayHits(o, list) {
    var sp = Math.hypot(o.vx, o.vy); if (sp < 1) return false;
    var ux = o.vx / sp, uy = o.vy / sp;
    for (var i = 0; i < list.length; i++) {
      var p = list[i], rx = p.x - o.x, ry = p.y - o.y, pr = rx * ux + ry * uy;
      if (pr < 0) continue;
      if (rx * rx + ry * ry - pr * pr < p.f * p.f) return true;
    }
    return false;
  }
  /* One physics step at time t. nt: ignore timing (moons off, nothing fades);
     ghost: a planet treated as faded. Returns null or an outcome. */
  function stepFlight(o, list, t, nt, ghost) {
    var ax = 0, ay = 0, inF = false, i, p, dx, dy, d2, d;
    for (i = 0; i < list.length; i++) {
      p = list[i];
      if (p === ghost || (!nt && !solidAt(p, t))) continue;
      dx = p.x - o.x; dy = p.y - o.y; d2 = dx * dx + dy * dy;
      if (d2 < p.f * p.f) { d = Math.sqrt(d2) || 1; ax += PH.G * dx / d; ay += PH.G * dy / d; inF = true; }
    }
    o.vx += ax * DT; o.vy += ay * DT; o.x += o.vx * DT; o.y += o.vy * DT; o.ft += DT;
    var t1 = t + DT;
    for (i = 0; i < list.length; i++) {
      p = list[i];
      if (p === ghost || (!nt && !solidAt(p, t1))) continue;
      dx = o.x - p.x; dy = o.y - p.y; var rr = p.r + PH.BODY;
      if (dx * dx + dy * dy < rr * rr) {
        var a = Math.atan2(dy, dx);
        return onSpike(p, a, 0.02) ? { k: 'spike', p: p, a: a, t: t1 } : { k: 'land', p: p, a: a, t: t1 };
      }
    }
    if (!nt) for (i = 0; i < list.length; i++) {
      p = list[i];
      if (!p.moon) continue;
      var ma = moonAng(p, t1), mx = p.x + Math.cos(ma) * p.moon.orb - o.x, my = p.y + Math.sin(ma) * p.moon.orb - o.y, mr = PH.MOON_R + PH.BODY - 1;
      if (mx * mx + my * my < mr * mr) return { k: 'moon', p: p, t: t1 };
    }
    o.inF = inF;
    if (!inF && !rayHits(o, list)) return LOST;
    if (o.ft > PH.MAXF) return LOST;
    return null;
  }
  var simO = {};
  function simJump(list, P, a, t0, nt, ghost, path) {
    var o = launch(P, a, simO), t = t0, k = 0, res, ex = -1, f2 = P.f * P.f;
    for (;;) {
      res = stepFlight(o, list, t, nt, ghost);
      t += DT; k++;
      if (ex < 0) { var ddx = o.x - P.x, ddy = o.y - P.y; if (ddx * ddx + ddy * ddy > f2) ex = o.ft; }
      if (path && k % 4 === 0) path.push(o.x, o.y);
      if (res) { if (res === LOST) return { k: 'lost', ft: o.ft, ex: ex < 0 ? o.ft : ex }; res.ft = o.ft; res.ex = ex < 0 ? o.ft : ex; return res; }
    }
  }

  /* ---------- the reachability checker ---------- */
  /* Does timing matter for P to Q? Yes if either has a moon or fades, or if a
     flight toward Q passes through the ring of a planet that does. */
  function timeMatters(list, P, Q, cand) {
    if (P.moon || Q.moon) return true;
    var others = [], i, ia, k;
    for (i = 0; i < list.length; i++) if (list[i] !== P && list[i] !== Q && list[i].moon) others.push(list[i]);
    if (!others.length) return false;
    for (ia = 0; ia < PH.NA; ia++) {
      if (!cand[mod(ia - 3, PH.NA)] && !cand[ia] && !cand[mod(ia + 3, PH.NA)]) continue;
      var r = simPath(list, P, ia / PH.NA * TAU);
      for (k = 0; k < r.n; k++) for (i = 0; i < others.length; i++) {
        var o = others[i], dx = pathBuf[k * 2] - o.x, dy = pathBuf[k * 2 + 1] - o.y;
        if (dx * dx + dy * dy < (o.f + 2) * (o.f + 2)) return true;
      }
    }
    return false;
  }
  function nearTime(list, P) {
    for (var i = 0; i < list.length; i++) if (list[i].moon) return true;
    return false;
  }
  /* Jump outcomes from P toward Q for every angle (and cycle moment if timing matters). */
  var pathBuf = new Float64Array(Math.ceil(PH.MAXF / DT + 4) * 2);
  /* A flight with timing ignored, every position kept (for moon checks). */
  function simPath(list, P, a) {
    var o = launch(P, a, simO), t = 0, k = 0, res, ex = -1, f2 = P.f * P.f;
    for (;;) {
      res = stepFlight(o, list, t, true, null);
      t += DT; pathBuf[k * 2] = o.x; pathBuf[k * 2 + 1] = o.y; k++;
      if (ex < 0) { var ddx = o.x - P.x, ddy = o.y - P.y; if (ddx * ddx + ddy * ddy > f2) ex = o.ft; }
      if (res) { var e = ex < 0 ? o.ft : ex; if (res === LOST) return { k: 'lost', ft: o.ft, n: k, ex: e }; res.ft = o.ft; res.n = k; res.ex = e; return res; }
    }
  }
  /* Jump outcomes from P toward Q for every angle (and every cycle moment if
     timing matters). pre: timing ignored, a quick first filter. */
  /* A job that pauses every few dozen flights so the generator never holds up a frame for long. */
  function* pairGridJ(P, Q, list, pre) {
    var NA = PH.NA, ia, it, r, a, k, i, exitMax = 0;
    var cand = new Uint8Array(NA), cA = new Float32Array(NA);
    for (ia = 0; ia < NA; ia++) {
      if (ia && ia % 45 === 0) yield 0;
      a = ia / NA * TAU;
      r = simJump(list, P, a, 0, true, null);
      if (r.k === 'land' && r.p === Q && safeLand(Q, r.a)) { cand[ia] = 1; cA[ia] = r.a; if (r.ex > exitMax) exitMax = r.ex; }
    }
    var timeDep = !pre && nearTime(list, P) && timeMatters(list, P, Q, cand), NT = timeDep ? PH.NT : 1;
    var succ = new Uint8Array(NA * NT), lA = new Float32Array(NA * NT), lT = new Float32Array(NA * NT);
    if (!timeDep) for (ia = 0; ia < NA; ia++) if (cand[ia]) { succ[ia] = 1; lA[ia] = cA[ia]; lT[ia] = -1; }
    if (timeDep) {
      var moons = [];
      for (i = 0; i < list.length; i++) if (list[i].moon) moons.push(list[i]);
      var c2 = new Uint8Array(NA), mr2 = (PH.MOON_R + PH.BODY - 1) * (PH.MOON_R + PH.BODY - 1);
      for (ia = 0; ia < NA; ia++) if (cand[ia]) for (k = -3; k <= 3; k++) c2[mod(ia + k, NA)] = 1;
      for (ia = 0; ia < NA; ia++) {
        if (ia && ia % 30 === 0) yield 0;
        if (!c2[ia]) continue;
        // moons do not pull, so one flight serves every moment: only the moon check changes
        r = simPath(list, P, ia / NA * TAU);
        if (!(r.k === 'land' && r.p === Q && safeLand(Q, r.a))) continue;
        if (r.ex > exitMax) exitMax = r.ex;
        for (it = 0; it < NT; it++) {
          var t0 = it / NT * PH.T, hit = false;
          for (k = 0; k < r.n - 1 && !hit; k++) {
            var tk = t0 + (k + 1) * DT, x = pathBuf[k * 2], y = pathBuf[k * 2 + 1];
            for (i = 0; i < moons.length; i++) {
              var mp = moons[i], ma = moonAng(mp, tk), mx = mp.x + Math.cos(ma) * mp.moon.orb - x, my = mp.y + Math.sin(ma) * mp.moon.orb - y;
              if (mx * mx + my * my < mr2) { hit = true; break; }
            }
          }
          if (!hit) { var id0 = ia * NT + it; succ[id0] = 1; lA[id0] = r.a; lT[id0] = mod(t0 + r.ft, PH.T); }
        }
      }
    }
    var ok = new Uint8Array(NA * NT);
    for (ia = 0; ia < NA; ia++) for (it = 0; it < NT; it++) {
      var i0 = ia * NT + it;
      if (!succ[i0] || !succ[mod(ia - 1, NA) * NT + it] || !succ[mod(ia + 1, NA) * NT + it]) continue;
      if (NT > 1 && (!succ[ia * NT + mod(it - 1, NT)] || !succ[ia * NT + mod(it + 1, NT)])) continue;
      ok[i0] = 1;
    }
    return { NA: NA, NT: NT, succ: succ, ok: ok, lA: lA, lT: lT, cand: cand, timeDep: timeDep, exitMax: exitMax };
  }
  function pairGrid(P, Q, list, pre) {
    var j = pairGridJ(P, Q, list, pre), r;
    do { r = j.next(); } while (!r.done);
    return r.value;
  }
  function lKey(a, tau) {
    var qa = Math.round(mod(a, TAU) / TAU * PH.NA) % PH.NA;
    var qt = tau < 0 ? -1 : Math.round(tau / PH.T * PH.NT) % PH.NT;
    return qa * 64 + qt + 1;
  }
  function okAt(gr, a, t) {
    var ia = Math.round(mod(a, TAU) / TAU * gr.NA) % gr.NA;
    var it = gr.NT === 1 ? 0 : Math.round(mod(t, PH.T) / PH.T * gr.NT) % gr.NT;
    return gr.ok[ia * gr.NT + it] === 1;
  }
  /* Every distinct place and cycle moment where a good jump lands on the next planet. */
  function landings(gr) {
    var seen = {}, out = [];
    for (var i = 0; i < gr.succ.length; i++) {
      if (!gr.succ[i]) continue;
      var key = lKey(gr.lA[i], gr.lT[i]);
      if (seen[key]) continue;
      seen[key] = 1;
      var qt = gr.lT[i] < 0 ? -1 : Math.round(gr.lT[i] / PH.T * PH.NT) % PH.NT;
      out.push({ a: gr.lA[i], tau: qt < 0 ? -1 : qt / PH.NT * PH.T, key: key });
    }
    return out;
  }
  /* Walk the astronaut forward on P from (a0, t0): the step at which the first
     window of `need` good steps starts, or -1 if it dies or waits too long first. */
  function walk(P, gr, a0, t0, need, maxWait) {
    var run = 0, steps = Math.round((maxWait || PH.MAXWAIT) / DT), dA = P.s * P.w * DT, m = spikeMargin(P);
    var NA = gr.NA, NT = gr.NT, ok = gr.ok, spk = P.spikes.length > 0;
    // a fading planet: every jump of the window must be out of its ring before it fades
    if (P.flick) steps = Math.min(steps, Math.floor((P.flick.life - gr.exitMax - PH.FADE_GAP) / DT));
    var fa = mod(a0, TAU) / TAU * NA, dfa = dA / TAU * NA, ftt = NT > 1 ? mod(t0, PH.T) / PH.T * NT : 0, dft = NT > 1 ? DT / PH.T * NT : 0;
    for (var k = 0; k <= steps; k++) {
      if (k > 0 && spk && onSpike(P, a0 + dA * k, m)) return -1;
      var ia = Math.round(fa + dfa * k) % NA; if (ia < 0) ia += NA;
      var it = NT > 1 ? Math.round(ftt + dft * k) % NT : 0;
      if (ok[ia * NT + it] === 1) { if (++run >= need) return k - need + 1; } else run = 0;
    }
    return -1;
  }
  function validate(P, gr, L, minWin) {
    var j = validateJ(P, gr, L, minWin), r;
    do { r = j.next(); } while (!r.done);
    return r.value;
  }
  function* validateJ(P, gr, L, minWin) {
    var need = Math.max(2, Math.ceil(minWin / DT)), worst = 0, walks = 0;
    var anyT = gr.NT > 1 ? PH.NT : 1;
    if (anyT === 1) {
      // timing never matters here: one walk per landing angle
      var seen = {}, L2 = [];
      for (var q = 0; q < L.length; q++) { var ka = Math.round(mod(L[q].a, TAU) / TAU * PH.NA) % PH.NA; if (!seen[ka]) { seen[ka] = 1; L2.push({ a: L[q].a, tau: 0 }); } }
      L = L2;
    }
    for (var i = 0; i < L.length; i++) {
      var l = L[i], n = l.tau < 0 ? anyT : 1;
      for (var j = 0; j < n; j++) {
        var t0 = l.tau < 0 ? j / anyT * PH.T : l.tau;
        var w = walk(P, gr, l.a, t0, need);
        if (w < 0) return -1;
        if (++walks % 80 === 0) yield 0;
        if (w > worst) worst = w;
      }
    }
    return worst * DT;
  }

  /* ---------- difficulty ---------- */
  function diff(n) {
    return {
      rMin: Math.max(20, 36 - n * 0.4), rMax: Math.max(27, 46 - n * 0.42),
      gapMin: -34 + Math.min(44, n * 1.3), gapMax: 6 + Math.min(46, n * 1.4),
      runV: 80 + Math.min(90, n * 2.2), wMax: 2.3 + Math.min(2.6, n * 0.065),
      spikeP: n < 3 ? 0 : Math.min(0.34, 0.24 + n * 0.003), spikeMax: n < 12 ? 1 : n < 25 ? 2 : 3,
      moonP: n < 6 ? 0 : Math.min(0.36, 0.18 + (n - 6) * 0.006), fastMoon: n < 22 ? 0 : 0.35,
      flickP: n < 10 ? 0 : Math.min(0.22, 0.13 + (n - 10) * 0.004), life: Math.max(1.7, 2.7 - (n - 10) * 0.025),
      minWin: Math.max(0.11, 0.3 - n * 0.0055)
    };
  }

  /* ---------- the planet generator ---------- */
  /* How far out of step a lap of spin w is with a moon making k turns per cycle:
     0 = every lap meets the moon at the same place, 0.5 = it alternates. */
  function offStep(w, k) { var x = (TAU / w) / (PH.T / k); return Math.abs(x - Math.round(x)); }
  function craters() {
    var c = [];
    for (var i = 0; i < 4; i++) c.push({ a: Math.random() * TAU, d: 0.25 + Math.random() * 0.5, s: 0.1 + Math.random() * 0.14 });
    return c;
  }
  function firstPlanet() {
    return { i: 0, x: W / 2, y: 0, r: 46, f: 46 + PH.PAD, s: 1, w: 1.55, runV: 1.55 * 46, col: 2, spikes: [], moon: null, flick: null, minWin: 0.3, L: [{ a: -Math.PI / 2, tau: 0, key: -2 }], cr: craters(), spin: 0 };
  }
  function localList(S, i0, i1, extra) {
    var out = [];
    for (var i = 0; i < S.planets.length; i++) { var p = S.planets[i]; if (p.i >= i0 && p.i <= i1) out.push(p); }
    if (extra) out.push(extra);
    return out;
  }
  function makePlanet(S, n, P, rng, attempt, d) {
    var easy = Math.min(1, attempt / (P.moon || P.spikes.length || P.flick ? 16 : 30));
    // one feature per planet: spikes, a moon, a fading surface or none
    var plain = easy > 0.6, u = rng(), wantSpikes = !plain && u < d.spikeP && !P.moon;
    var moon = !plain && u >= d.spikeP && u < d.spikeP + d.moonP && !P.spikeN;
    var wantFlick = !plain && u >= d.spikeP + d.moonP && u < d.spikeP + d.moonP + d.flickP;
    // moons and spikes cut into the jump windows, so pairs with one get a little more room
    var roomy = moon || P.moon || wantSpikes || P.spikeN ? 1 : 0;
    var r = Math.min(48, rng.range(d.rMin, d.rMax) + easy * 10 + roomy * 5), f = r + PH.PAD;
    var gap = lerp(rng.range(d.gapMin, d.gapMax) - roomy * 14, -24, easy);
    var dist = Math.max(P.f + f + gap, P.r + r + 100);
    // lean back toward the middle of the screen when P sits near an edge
    var spread = 0.95 * (1 - easy * 0.6), ang = -Math.PI / 2 + (W / 2 - P.x) / W * 1.1 + rng.range(-spread, spread);
    var x = P.x + Math.cos(ang) * dist, lo = r + 14, hi = W - r - 14;
    if (x < lo || x > hi) { x = C(x, lo, hi); }
    var dx = x - P.x; if (Math.abs(dx) >= dist) return null;
    var y = P.y - Math.sqrt(dist * dist - dx * dx);
    if (P.y - y < 115) return null;
    for (var i = 0; i < S.planets.length; i++) {
      var o = S.planets[i]; if (o === P || o.i < n - 5) continue;
      var od = TA.dist(o.x, o.y, x, y);
      if (od < o.r + r + 110 || od < o.f + f - 20) return null;
    }
    var w = C(d.runV / r, 1.25, d.wMax) * rng.range(0.92, 1.08), mk = 1;
    if (moon) {
      // A moon must not keep step with your laps, or it could sit on every jump window
      // in a row. Pick its speed against P's laps (it blocks arrivals) and this planet's
      // spin against it (it blocks departures).
      mk = offStep(P.w, 1) >= offStep(P.w, 2) ? 1 : 2;
      if (d.fastMoon && rng.chance(d.fastMoon) && offStep(P.w, 2) >= 0.25) mk = 2;
      if (offStep(P.w, mk) < 0.25) moon = false;
      else {
        var bestW = 0;
        for (var j = 0; j <= 24; j++) {
          var w2 = w * (1 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.03);
          if (w2 >= 1.25 && w2 <= d.wMax * 1.05 && offStep(w2, mk) >= 0.3) { bestW = w2; break; }
        }
        if (bestW) w = bestW; else moon = false;
      }
    }
    var Q = { i: n, x: x, y: y, r: r, f: f, s: rng() < 0.5 ? 1 : -1, w: w, runV: w * r, col: (P.col + 1 + rng.int(0, 2)) % 4, spikes: [], moon: null, flick: null, minWin: d.minWin, L: null, cr: craters(), spin: 0, spikeN: 0 };
    if (moon) Q.moon = { orb: r + rng.range(34, PH.PAD - 10), w: mk * TAU / PH.T * (rng() < 0.5 ? 1 : -1), ph: rng() * TAU };
    if (wantFlick) Q.flick = { life: d.life * rng.range(0.95, 1.08) };
    if (wantSpikes) Q.spikeN = rng.int(1, d.spikeMax);
    return Q;
  }
  /* Spikes go on P once its next planet is proven: they take the widest part of
     P's surface that no landing spot and no run to a jump window ever crosses,
     so every landing still has its window. The pair is then checked again. */
  function* placeSpikes(P, gr) {
    if (!P.spikeN || P.i < 3 || !P.L || !P.L.length) return;
    var N = 360, used = new Uint8Array(N), need = Math.max(2, Math.ceil(P.minWin / DT));
    var m = spikeMargin(P) + 0.05, anyT = gr.NT > 1 ? PH.NT : 1, i, j, x;
    for (i = 0; i < P.L.length; i++) {
      var l = P.L[i], n = l.tau < 0 && anyT > 1 ? anyT : 1;
      for (j = 0; j < n; j++) {
        var t0 = l.tau < 0 ? j / anyT * PH.T : l.tau, k = walk(P, gr, l.a, t0, need);
        if (k < 0) return;
        if ((i * n + j) % 80 === 79) yield 0;
        var span = (k + need) * DT * P.w + 0.06, a0 = P.s > 0 ? l.a - m : l.a - span - m, a1 = P.s > 0 ? l.a + span + m : l.a + m;
        for (x = a0; x <= a1; x += TAU / N / 2) used[Math.floor(mod(x, TAU) / TAU * N) % N] = 1;
      }
    }
    var best = -1, bestLen = 0;
    for (i = 0; i < N; i++) {
      if (used[i] || !used[(i + N - 1) % N]) continue;
      var len = 0; while (len < N && !used[(i + len) % N]) len++;
      if (len > bestLen) { bestLen = len; best = i; }
    }
    if (best < 0) return;
    var arc = bestLen / N * TAU, hw = Math.min(P.spikeN * 8 / P.r, arc / 2 - spikeMargin(P) - 0.02);
    if (hw < 7 / P.r) return;
    hw = Math.max(1, Math.round(hw * P.r / 8)) * 8 / P.r;
    if (hw > arc / 2 - spikeMargin(P) - 0.02) hw -= 8 / P.r;
    if (hw < 7 / P.r) return;
    P.spikes = [{ a: wrapA((best + bestLen / 2) / N * TAU), hw: hw }];
    if ((yield* validateJ(P, gr, P.L, P.minWin)) < 0) P.spikes = [];
  }
  function placeDust(S, P, Q, gr, list) {
    // the middle of the widest run of good angles, flown without timing
    var NA = gr.NA, best = -1, bestLen = 0, ia;
    for (ia = 0; ia < NA; ia++) {
      if (!gr.cand[ia] || gr.cand[mod(ia - 1, NA)]) continue;
      var len = 0; while (len < NA && gr.cand[mod(ia + len, NA)]) len++;
      if (len > bestLen) { bestLen = len; best = ia; }
    }
    if (best < 0) return;
    var path = [];
    simJump(list, P, (best + bestLen / 2) / NA * TAU, 0, true, null, path);
    var n = path.length / 2;
    [0.3, 0.52, 0.74].forEach(function (fr) {
      var k = Math.floor(n * fr), x = path[k * 2], y = path[k * 2 + 1];
      if (x == null) return;
      for (var i = 0; i < list.length; i++) if (TA.dist(x, y, list[i].x, list[i].y) < list[i].r + 16) return;
      S.dust.push({ x: x, y: y, got: false, ph: Math.random() * TAU, pi: Q.i });
    });
  }
  /* The generator runs as a job in small slices between frames (see pump);
     genNext runs one to the end at once. */
  function runJob(job) {
    genMode = true;
    try { return job.next(); } finally { genMode = false; }
  }
  function genNext(S, rng) {
    var job = genSteps(S, rng), r;
    do { r = runJob(job); } while (!r.done);
    return r.value;
  }
  function* genSteps(S, rng) {
    var P = S.planets[S.planets.length - 1], n = P.i + 1;
    var O = S.planets.length > 1 ? S.planets[S.planets.length - 2] : null;
    var d = diff(n), tries = 0;
    for (var round = 0; round < 2; round++) {
      if (round === 1) {
        // could not fit one: make P plain (it is far above the screen) and try easier planets
        if (P.spikes.length || P.moon || P.flick) { P.spikes = []; P.moon = null; P.flick = null; S.unspiked++; }
      }
      for (var attempt = 0; attempt < 40; attempt++) {
        if (attempt) yield 0;
        tries++;
        var Q = makePlanet(S, n, P, rng, attempt + round * 20, d);
        if (!Q) continue;
        var list = localList(S, P.i - 3, P.i, Q), gq = (yield* pairGridJ(P, Q, list, true));
        if ((yield* validateJ(P, gq, P.L, P.minWin)) < 0) continue;
        if (nearTime(list, P)) { yield 0; gq = (yield* pairGridJ(P, Q, list, false)); if (gq.timeDep && (yield* validateJ(P, gq, P.L, P.minWin)) < 0) continue; }
        // the new planet may bend flights from O to P: check that pair again with it in place
        var LP = P.L;
        if (O) {
          yield 0;
          var gp = (yield* pairGridJ(O, P, localList(S, O.i - 3, P.i, Q), false));
          if ((yield* validateJ(O, gp, O.L, O.minWin)) < 0) continue;
          LP = landings(gp);
          if (!LP.length) continue;
          var known = {}, fresh = false, k;
          for (k = 0; k < P.L.length; k++) known[P.L[k].key] = 1;
          for (k = 0; k < LP.length && !fresh; k++) if (!known[LP[k].key]) fresh = true;
          if (fresh && (yield* validateJ(P, gq, LP, P.minWin)) < 0) continue;
        }
        P.L = LP;
        Q.L = landings(gq);
        if (!Q.L.length) continue;
        P.spTry = true; // spikes being tried are not drawn
        yield* placeSpikes(P, gq);
        if (P.spikeN && !P.spikes.length && O && P.i >= 3) {
          // no clear stretch: try spikes across some landing spots instead. Those spots become
          // deadly, so the jump from O to P has to be proven again without them.
          var listO = localList(S, O.i - 3, P.i, Q), base = rng() * TAU, hard = 0, mS = spikeMargin(P);
          for (var c = 0; c < 12 && hard < 2 && !P.spikes.length; c++) {
            P.spikes = [{ a: wrapA(base + c * 2.39996), hw: Math.max(1, P.spikeN - (c & 1)) * 8 / P.r }];
            var L2 = P.L.filter(function (l) { return !onSpike(P, l.a, mS); });
            if (L2.length < P.L.length * 0.4 || (yield* validateJ(P, gq, L2, P.minWin)) < 0) { P.spikes = []; continue; }
            hard++; yield 0;
            var gp2 = (yield* pairGridJ(O, P, listO, false)), LP2 = gp2 ? landings(gp2) : [];
            if (!LP2.length || (yield* validateJ(O, gp2, O.L, O.minWin)) < 0 || (yield* validateJ(P, gq, LP2, P.minWin)) < 0) { P.spikes = []; continue; }
            P.L = LP2;
          }
        }
        P.spTry = false;
        placeDust(S, P, Q, gq, list);
        S.planets.push(Q);
        S.genTries += tries;
        return Q;
      }
    }
    // last resort (never seen in testing): a big plain planet straight above
    S.unproven++;
    var F = { i: n, x: P.x, y: P.y - (P.f + 48 + PH.PAD - 30), r: 48, f: 48 + PH.PAD, s: 1, w: 1.4, runV: 1.4 * 48, col: (P.col + 1) % 4, spikes: [], moon: null, flick: null, minWin: d.minWin, L: null, cr: craters(), spin: 0 };
    F.L = landings(pairGrid(P, F, localList(S, P.i - 3, P.i, F), false));
    if (!F.L.length) F.L = [{ a: Math.PI / 2, tau: -1, key: -1 }];
    S.planets.push(F);
    return F;
  }

  /* ---------- run state ---------- */
  var S;
  var stars = [];
  (function makeStars() {
    var layers = [[70, 0.06, 0.8], [45, 0.16, 1.2], [26, 0.34, 1.7]];
    layers.forEach(function (L, li) {
      for (var i = 0; i < L[0]; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, f: L[1], s: L[2] * (0.6 + Math.random() * 0.6), tw: Math.random() * TAU, c: Math.random() < 0.15 ? (Math.random() < 0.5 ? COL.cyan : COL.pink) : '#ffffff', li: li });
    });
  })();
  var nebulas = [
    { x: 80, y: 120, r: 210, c: 'rgba(139,92,246,0.10)', f: 0.03 },
    { x: 330, y: 470, r: 240, c: 'rgba(77,141,255,0.08)', f: 0.03 },
    { x: 260, y: 860, r: 220, c: 'rgba(244,114,182,0.06)', f: 0.03 }
  ];

  function newRun(g) {
    var P0 = firstPlanet();
    S = {
      planets: [P0], dust: [], on: P0, a: -Math.PI / 2, lap: 0, st: 'stand', time: 0, acc: 0,
      o: { x: 0, y: 0, vx: 0, vy: 0, ft: 0, from: null, inF: true }, jumpReq: false, from: P0,
      cam: P0.y - H * 0.66, high: 0, streak: 0, bestStreak: 0, swiftLive: true, pendingSwift: false,
      dustN: 0, chain: 0, trail: [], deadT: 0, deadKind: '', overSent: false, rot: 0,
      banner: '', bannerT: 0, seen: {}, preview: [], prevRes: null, enterP: null, ringPulse: [],
      genTries: 0, unproven: 0, unspiked: 0, jumps: 0, idleA: 0, landT: 0, tilt: 0, swiftT: 0,
      tethers: TETHERS, home: P0, homeA: -Math.PI / 2, reelT: 0, reelFrom: null, tetherFx: 0
    };
    S.job = null;
    for (var i = 0; i < 6; i++) genNext(S, g.rng);
    g.stat('planets', 0); g.stat('dust', 0);
  }
  /* Keep AHEAD planets generated past the highest one reached: a little each
     frame, and at once if the climb gets close to the end of what is ready. */
  var AHEAD = 7, MUST = 3;
  function lastI() { return S.planets[S.planets.length - 1].i; }
  function pump(g, ms) {
    var t0 = Date.now();
    while (lastI() < S.high + AHEAD) {
      if (!S.job) S.job = genSteps(S, g.rng);
      var r = runJob(S.job);
      if (r.done) S.job = null;
      if (Date.now() - t0 >= ms && lastI() >= S.high + MUST) break;
    }
  }
  function ensureAhead(g) {
    pump(g, 0);
    // drop planets far below
    while (S.planets.length && S.planets[0].i < S.on.i - 4 && S.planets[0].i < S.high - 4) S.planets.shift();
    for (var i = S.dust.length - 1; i >= 0; i--) if (S.dust[i].pi < S.high - 3) S.dust.splice(i, 1);
  }
  function mult() { return Math.min(5, 1 + Math.floor(S.streak / 2)); }

  /* ---------- actions ---------- */
  function requestJump(g) {
    if (S.st === 'stand') S.jumpReq = true;
  }
  function doJump(g) {
    var P = S.on;
    launch(P, S.a, S.o);
    S.st = 'fly'; S.from = P; S.jumps++; S.chain = 0; S.enterP = null; S.trail.length = 0;
    S.pendingSwift = S.swiftLive && S.lap < TAU;
    var nx = Math.cos(S.a), ny = Math.sin(S.a), fx = P.x + nx * (P.r + 2), fy = P.y + ny * (P.r + 2);
    g.fx.spray(fx, fy, PCOL[P.col].l, 10, S.a, 1.1, 150);
    g.fx.ring(fx, fy, 'rgba(255,255,255,0.5)', 22, 0.25);
    TA.tone({ noise: true, f: 260, f2: 1500, d: 0.26, v: 0.09 });
    TA.tone({ f: 240, f2: 520, d: 0.16, type: 'sine', v: 0.08 });
    g.buzz(6);
  }
  function landOn(g, P, a) {
    var newer = P.i > S.high;
    S.st = 'stand'; S.on = P; S.a = a; S.lap = 0; S.landT = 0; S.swiftLive = true;
    S.home = P; S.homeA = a;
    if (P.flick) { P.fadeAt = S.time + P.flick.life; TA.tone({ f: 880, f2: 660, d: 0.12, type: 'triangle', v: 0.07 }); }
    var nx = Math.cos(a), ny = Math.sin(a), fx = P.x + nx * P.r, fy = P.y + ny * P.r;
    g.fx.burst(fx, fy, PCOL[P.col].l, 12, 160, 2.4, 0.45);
    S.ringPulse.push({ p: P, t: 0 });
    if (newer) {
      var jumped = P.i - S.high;
      S.high = P.i;
      if (S.pendingSwift) { S.streak++; S.swiftT = 1; } else S.streak = 0;
      if (S.streak > S.bestStreak) S.bestStreak = S.streak;
      var m = mult(), pts = 10 * jumped * m;
      g.addScore(pts);
      g.fx.text(fx + nx * 26, fy + ny * 26, '+' + pts, m > 1 ? COL.gold : '#ffffff', 16 + Math.min(8, m * 2));
      if (S.streak >= 2) g.sfx('combo', S.streak); else g.sfx('land');
      TA.tone({ f: TA.note(Math.min(12, S.streak + 2), 330), d: 0.14, type: 'triangle', v: 0.1 });
      g.stat('planets', S.high);
      g.fx.shake(2.5, 0.12);
      if (jumped > 1) { g.fx.text(W / 2, S.cam + 150, 'SKIP! x' + jumped, COL.cyan, 22); g.sfx('power'); }
      if (S.high % 10 === 0) { S.banner = S.high + ' PLANETS'; S.bannerT = 1.6; g.sfx('win'); g.fx.flash(COL.violet, 0.12); }
      ensureAhead(g);
      featureTips(g);
    } else {
      S.streak = 0;
      g.sfx('land');
    }
  }
  function featureTips(g) {
    var Q = nextPlanet(); if (!Q) return;
    var tip = null;
    if (Q.spikes.length && !S.seen.spike) { S.seen.spike = 1; tip = 'Spikes! Jump before you run into them'; }
    else if (Q.moon && !S.seen.moon) { S.seen.moon = 1; tip = 'Moons orbit across your path'; }
    else if (Q.flick && !S.seen.flick) { S.seen.flick = 1; tip = 'Fading planet: leave before it fades'; }
    if (tip) { S.tip = tip; S.tipT = 3.2; }
  }
  function nextPlanet() {
    for (var i = 0; i < S.planets.length; i++) if (S.planets[i].i === S.high + 1) return S.planets[i];
    return null;
  }
  function canTether() { return S.tethers > 0 && S.high < TETHER_UNTIL && solidAt(S.home, S.time) && !(S.home.spikes.length && onSpike(S.home, S.homeA, spikeMargin(S.home))); }
  function reel(g, kind, x, y) {
    S.tethers--; S.st = 'reel'; S.reelT = 0; S.reelFrom = { x: x, y: y }; S.jumpReq = false;
    S.streak = 0; S.o.x = x; S.o.y = y; S.tetherFx = 1;
    g.fx.shake(4, 0.2); g.buzz(25);
    g.fx.burst(x, y, kind === 'lost' ? COL.cyan : COL.pink, 14, 180, 2.4);
    g.fx.text(x, y - 26, 'TETHER! ' + S.tethers + ' left', COL.cyan, 17);
    TA.tone({ f: 300, f2: 900, d: 0.4, type: 'triangle', v: 0.12 });
    TA.tone({ noise: true, f: 600, f2: 2400, d: 0.35, v: 0.06 });
  }
  function die(g, kind) {
    if (S.st === 'dead' || S.st === 'lost' || S.st === 'reel') return;
    if (canTether()) {
      var rx = S.st === 'stand' ? S.on.x + Math.cos(S.a) * (S.on.r + 9) : S.o.x, ry = S.st === 'stand' ? S.on.y + Math.sin(S.a) * (S.on.r + 9) : S.o.y;
      reel(g, kind, rx, ry); return;
    }
    S.deadKind = kind; S.deadT = 0;
    var x = S.st === 'stand' ? S.on.x + Math.cos(S.a) * (S.on.r + 9) : S.o.x, y = S.st === 'stand' ? S.on.y + Math.sin(S.a) * (S.on.r + 9) : S.o.y;
    if (kind === 'lost') {
      S.st = 'lost';
      g.sfx('miss');
      TA.tone({ f: 420, f2: 90, d: 0.9, type: 'sine', v: 0.12 });
      g.fx.text(x, y - 26, 'LOST IN SPACE', '#c9d3ff', 18);
    } else {
      S.st = 'dead'; S.o.x = x; S.o.y = y;
      g.sfx('hurt'); g.fx.shake(9, 0.35); g.fx.flash(COL.pink, 0.3); g.fx.hitstop(0.08); g.buzz(40);
      g.fx.burst(x, y, COL.pink, 26, 260, 3);
      g.fx.burst(x, y, '#ffffff', 12, 180, 2.2);
      g.fx.text(x, y - 28, kind === 'spike' ? 'SPIKED' : 'MOON HIT', COL.pink, 20);
    }
  }
  function detach(g) {
    var P = S.on, nx = Math.cos(S.a), ny = Math.sin(S.a), d = P.r + PH.BODY + 0.5;
    S.o.x = P.x + nx * d; S.o.y = P.y + ny * d;
    S.o.vx = nx * 30 - ny * P.s * P.runV; S.o.vy = ny * 30 + nx * P.s * P.runV;
    S.o.ft = 0; S.o.from = P; S.st = 'fly'; S.from = P; S.pendingSwift = false; S.trail.length = 0;
    g.sfx('whoosh');
    g.fx.text(S.o.x, S.o.y - 24, 'FADED!', COL.violet, 16);
  }

  /* ---------- update ---------- */
  function fixed(g) {
    var P = S.on;
    if (S.st === 'stand') {
      if (S.jumpReq) { S.jumpReq = false; doJump(g); return; }
      S.a += P.s * P.w * DT; S.lap += P.w * DT; S.time += DT; S.landT += DT;
      if (S.lap >= TAU && S.swiftLive) { S.swiftLive = false; if (S.streak > 0) { g.sfx('miss'); g.fx.text(W / 2, S.cam + 70, 'STREAK LOST', '#9aa3c7', 14); } S.streak = 0; }
      if (P.spikes.length && onSpike(P, S.a, spikeMargin(P))) die(g, 'spike');
      else if (!solidAt(P, S.time)) detach(g);
      return;
    }
    if (S.st === 'fly') {
      var o = S.o, res = stepFlight(o, S.planets, S.time, false, null);
      S.time += DT;
      // stardust
      for (var i = 0; i < S.dust.length; i++) {
        var du = S.dust[i];
        if (du.got) continue;
        var ddx = du.x - o.x, ddy = du.y - o.y;
        if (ddx * ddx + ddy * ddy < 17 * 17) {
          du.got = true; S.dustN++; S.chain++;
          g.addScore(3 * S.chain);
          g.sfx('coin', Math.min(12, S.chain * 2));
          g.fx.burst(du.x, du.y, COL.gold, 10, 140, 2.2, 0.4);
          g.fx.text(du.x, du.y - 14, '+' + 3 * S.chain, COL.gold, 13);
          g.stat('dust', S.dustN);
        }
      }
      // entering a new ring: a soft whoosh
      var inside = null;
      for (var j = 0; j < S.planets.length; j++) { var q = S.planets[j]; if (q !== S.from && solidAt(q, S.time) && TA.dist(q.x, q.y, o.x, o.y) < q.f) { inside = q; break; } }
      if (inside && inside !== S.enterP) { S.enterP = inside; TA.tone({ noise: true, f: 1800, f2: 300, d: 0.3, v: 0.07 }); TA.tone({ f: 180, f2: 260, d: 0.25, type: 'sine', v: 0.06 }); S.ringPulse.push({ p: inside, t: 0, enter: true }); }
      if (res) {
        if (res.k === 'land') landOn(g, res.p, res.a);
        else if (res.k === 'spike') { S.on = res.p; S.a = res.a; S.st = 'stand'; die(g, 'spike'); }
        else if (res.k === 'moon') die(g, 'moon');
        else die(g, 'lost');
      }
      return;
    }
    if (S.st === 'reel') {
      S.time += DT; S.reelT += DT;
      var H0 = S.home, k = TA.ease(C(S.reelT / REEL, 0, 1)), tx = H0.x + Math.cos(S.homeA) * (H0.r + 9), ty = H0.y + Math.sin(S.homeA) * (H0.r + 9);
      S.o.x = lerp(S.reelFrom.x, tx, k); S.o.y = lerp(S.reelFrom.y, ty, k);
      if (S.reelT >= REEL) {
        S.st = 'stand'; S.on = H0; S.a = S.homeA; S.lap = 0; S.landT = 0; S.swiftLive = true; S.from = H0;
        g.fx.burst(tx, ty, COL.cyan, 10, 140, 2.2, 0.4); S.ringPulse.push({ p: H0, t: 0 });
        g.sfx('land');
      }
      return;
    }
    // drifting away / dead
    S.time += DT;
    if (S.st === 'lost') { S.o.x += S.o.vx * DT; S.o.y += S.o.vy * DT; }
  }

  function update(g, dt) {
    pump(g, 4);
    S.acc += dt;
    var n = 0;
    while (S.acc >= DT - 1e-9 && n < 10) { fixed(g); S.acc -= DT; n++; }
    if (n >= 10) S.acc = 0;
    visual(g, dt);
    if (S.st === 'dead' || S.st === 'lost') {
      S.deadT += dt;
      if (S.deadT > (S.st === 'lost' ? 1.3 : 1.0) && !S.overSent) {
        S.overSent = true;
        var msg = S.deadKind === 'lost' ? 'You drifted off into space after ' + S.high + ' planet' + (S.high === 1 ? '' : 's') + '.' :
          S.deadKind === 'spike' ? 'Ran into spikes on planet ' + S.on.i + '.' : 'Hit by a moon on the way to planet ' + (S.high + 1) + '.';
        g.over({ title: S.deadKind === 'lost' ? 'Lost in space' : 'Game over', message: msg, stats: [['Planets', S.high], ['Stardust', S.dustN], ['Best streak', S.bestStreak]], delay: 250 });
      }
    }
  }

  function visual(g, dt) {
    // camera
    var fy;
    if (S.st === 'stand' || S.st === 'dead') fy = S.on.y;
    else if (S.st === 'reel') fy = S.home.y;
    else if (S.st === 'fly') fy = lerp(S.from.y, Math.min(S.from.y, S.o.y), 0.85);
    else fy = null;
    if (fy != null) S.cam += (fy - H * 0.66 - S.cam) * (1 - Math.exp(-3.6 * dt));
    // trail and tilt
    if (S.st === 'fly' || S.st === 'lost') {
      S.trail.push(S.o.x, S.o.y); if (S.trail.length > 60) S.trail.splice(0, 2);
      var target = Math.atan2(S.o.vy, S.o.vx) + Math.PI / 2;
      S.rot += wrapA(target - S.rot) * (1 - Math.exp(-6 * dt));
      if (S.st === 'lost') S.rot += dt * 4;
    } else if (S.st === 'stand') {
      S.rot = S.a + Math.PI / 2;
      if (S.trail.length) S.trail.splice(0, 4);
    }
    for (var i = S.ringPulse.length - 1; i >= 0; i--) { S.ringPulse[i].t += dt; if (S.ringPulse[i].t > 0.6) S.ringPulse.splice(i, 1); }
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.tipT > 0) S.tipT -= dt;
    if (S.swiftT > 0) S.swiftT -= dt * 1.5;
    if (S.tetherFx > 0) S.tetherFx = Math.max(0, S.tetherFx - dt * 0.8);
    // tutorial preview for the first planets
    S.preview.length = 0; S.prevRes = null;
    if (S.st === 'stand' && S.high < 3 && g.state() === 'play') {
      var res = simJump(S.planets, S.on, S.a + S.on.s * S.on.w * DT, S.time + DT, false, null, S.preview);
      S.prevRes = res;
      if (res.k === 'lost') {
        // the checker gives up as soon as nothing can catch you; keep drawing the drift
        var px = simO.x, py = simO.y;
        for (var q = 1; q <= 12; q++) S.preview.push(px + simO.vx * q * 4 * DT * 2, py + simO.vy * q * 4 * DT * 2);
      }
    }
  }

  /* ---------- drawing ---------- */
  function drawBg(g, ctx) {
    var hue = C(S.high / 60, 0, 1);
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, hue > 0.5 ? '#140f2b' : '#0d1124');
    gr.addColorStop(1, COL.bg0);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var n = 0; n < nebulas.length; n++) {
      var nb = nebulas[n], ny = mod(nb.y - S.cam * nb.f, H * 1.6) - H * 0.3;
      var rg = ctx.createRadialGradient(nb.x, ny, 0, nb.x, ny, nb.r);
      rg.addColorStop(0, nb.c); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(nb.x - nb.r, ny - nb.r, nb.r * 2, nb.r * 2);
    }
    var t = g.t + S.idleA;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], sy = mod(s.y - S.cam * s.f, H);
      ctx.globalAlpha = (0.35 + 0.35 * s.li) * (0.6 + 0.4 * Math.sin(t * 2 + s.tw));
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x - s.s / 2, sy - s.s / 2, s.s, s.s);
      if (s.li === 2 && S.st === 'fly') { ctx.globalAlpha *= 0.4; ctx.fillRect(s.x - 0.5, sy - s.s / 2, 1, s.s + Math.min(10, Math.abs(S.o.vy) * 0.02)); }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawPlanet(ctx, p, t, isNext) {
    var pc = PCOL[p.col], solid = solidAt(p, t), left = 1;
    var alpha = 1, warn = false;
    if (p.flick && p.fadeAt != null) {
      var rem = p.fadeAt - t;
      if (!solid) alpha = 0.18;
      else if (rem > 0) {
        left = C(rem / p.flick.life, 0, 1);
        if (rem < 0.7) { warn = true; alpha = 0.45 + 0.55 * Math.abs(Math.cos(rem * 22)); }
      } else { var back = t - p.fadeAt - PH.REGROW; alpha = C(0.18 + back * 3, 0.18, 1); }
    }
    // gravity ring
    if (solid) {
      var inside = (S.st === 'fly' && TA.dist(p.x, p.y, S.o.x, S.o.y) < p.f) || (S.st === 'stand' && S.on === p);
      ctx.save();
      ctx.globalAlpha = (inside ? 0.55 : isNext ? 0.5 : 0.28) * alpha;
      ctx.strokeStyle = isNext ? COL.gold : pc.c; ctx.lineWidth = isNext ? 2 : 1.5;
      ctx.setLineDash([3, 7]); ctx.lineDashOffset = -t * 12 * p.s;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.f, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      var fg = ctx.createRadialGradient(p.x, p.y, p.r, p.x, p.y, p.f);
      fg.addColorStop(0, 'rgba(' + pc.rgb + ',0.13)'); fg.addColorStop(1, 'rgba(' + pc.rgb + ',0)');
      ctx.globalAlpha = alpha; ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.f, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // moon orbit + moon
    if (p.moon) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244,114,182,0.18)'; ctx.lineWidth = 1; ctx.setLineDash([2, 6]);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.moon.orb, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      var ma = moonAng(p, t), mx = p.x + Math.cos(ma) * p.moon.orb, my = p.y + Math.sin(ma) * p.moon.orb;
      // short motion arc
      ctx.strokeStyle = 'rgba(244,114,182,0.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      var dir = p.moon.w > 0 ? -1 : 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.moon.orb, Math.min(ma, ma + dir * 0.5), Math.max(ma, ma + dir * 0.5)); ctx.stroke();
      ctx.restore();
      TA.glow(ctx, mx, my, 26, COL.pink, 0.55);
      var mg = ctx.createRadialGradient(mx - 3, my - 3, 1, mx, my, PH.MOON_R);
      mg.addColorStop(0, '#fff1f8'); mg.addColorStop(1, '#b0679a');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, PH.MOON_R, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(90,30,70,0.45)';
      ctx.beginPath(); ctx.arc(mx + 2.5, my + 1.5, 2.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(mx - 3, my + 3, 1.5, 0, TAU); ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    if (!solid) {
      ctx.strokeStyle = pc.c; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      return;
    }
    TA.glow(ctx, p.x, p.y, p.r * 1.9, pc.c, 0.42);
    var bg = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.1, p.x, p.y, p.r);
    bg.addColorStop(0, pc.l); bg.addColorStop(0.55, pc.c); bg.addColorStop(1, pc.d);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    // craters
    ctx.fillStyle = 'rgba(8,10,30,0.22)';
    for (var c = 0; c < p.cr.length; c++) {
      var cr = p.cr[c];
      ctx.beginPath(); ctx.arc(p.x + Math.cos(cr.a) * p.r * cr.d, p.y + Math.sin(cr.a) * p.r * cr.d, p.r * cr.s, 0, TAU); ctx.fill();
    }
    // rim
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 0.5, -2.6, -1.0); ctx.stroke();
    // run direction chevrons
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6;
    for (var k = 0; k < 3; k++) {
      var ca = k / 3 * TAU + t * p.s * 0.6, cx = p.x + Math.cos(ca) * p.r * 0.62, cy = p.y + Math.sin(ca) * p.r * 0.62;
      var tx = -Math.sin(ca) * p.s, ty = Math.cos(ca) * p.s, nx = Math.cos(ca), ny = Math.sin(ca), sz = Math.max(3, p.r * 0.11);
      ctx.beginPath();
      ctx.moveTo(cx - tx * sz + nx * sz, cy - ty * sz + ny * sz); ctx.lineTo(cx, cy); ctx.lineTo(cx - tx * sz - nx * sz, cy - ty * sz - ny * sz);
      ctx.stroke();
    }
    // fade timer arc
    if (p.flick) {
      // fading planet: a ring of beads that drains once you stand on it
      var nb = 12;
      for (var b = 0; b < nb; b++) {
        var ba = -Math.PI / 2 + b / nb * TAU, on = b / nb < left;
        ctx.fillStyle = on ? (warn ? COL.pink : '#ffffff') : 'rgba(255,255,255,0.15)';
        ctx.beginPath(); ctx.arc(p.x + Math.cos(ba) * (p.r + 6), p.y + Math.sin(ba) * (p.r + 6), 2, 0, TAU); ctx.fill();
      }
    }
    // spikes
    for (var s = 0; s < p.spikes.length && !p.spTry; s++) {
      var sp = p.spikes[s], nsp = Math.max(1, Math.round(sp.hw * p.r / 8)), step = sp.hw * 2 / nsp;
      TA.glow(ctx, p.x + Math.cos(sp.a) * (p.r + 8), p.y + Math.sin(sp.a) * (p.r + 8), 20 + sp.hw * p.r, COL.pink, 0.7);
      for (var q = 0; q < nsp; q++) {
        var a0 = sp.a - sp.hw + q * step, a1 = a0 + step, am = (a0 + a1) / 2;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a0) * (p.r - 2), p.y + Math.sin(a0) * (p.r - 2));
        ctx.lineTo(p.x + Math.cos(am) * (p.r + 17), p.y + Math.sin(am) * (p.r + 17));
        ctx.lineTo(p.x + Math.cos(a1) * (p.r - 2), p.y + Math.sin(a1) * (p.r - 2));
        ctx.closePath();
        ctx.fillStyle = COL.pink; ctx.fill();
        ctx.strokeStyle = '#ffd6ea'; ctx.lineWidth = 1.2; ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawAstro(ctx, x, y, rot, run, fly, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    TA.glow(ctx, x, y, 22, COL.cyan, 0.45);
    ctx.translate(x, y); ctx.rotate(rot);
    var sw = fly ? 0.5 : Math.sin(run) * 0.8;
    // legs
    ctx.strokeStyle = '#dfe8ff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, 3); ctx.lineTo(-2 + Math.sin(sw) * 5, 3 + Math.cos(sw) * 5.5);
    ctx.moveTo(2, 3); ctx.lineTo(2 - Math.sin(sw) * 5, 3 + Math.cos(sw) * 5.5); ctx.stroke();
    // pack
    ctx.fillStyle = COL.violet; TA.rrect(ctx, -6.5 * (fly ? 1 : 1), -6, 4, 8, 1.5); ctx.fill();
    // body
    ctx.fillStyle = '#f2f6ff'; TA.rrect(ctx, -4, -4, 8, 9, 3); ctx.fill();
    // helmet
    ctx.beginPath(); ctx.arc(0, -8, 5.6, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.cyan; TA.rrect(ctx, -0.5, -10.5, 5.2, 4.4, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(1.5, -9.8, 1.4, 1.2);
    // arm
    ctx.strokeStyle = '#dfe8ff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(1, -2); ctx.lineTo(1 + (fly ? 5 : Math.cos(run) * 3.5), fly ? -6 : 2.5); ctx.stroke();
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    var t = S.time;
    // the world transform stays on for the kit's particles; drawTop undoes it
    ctx.translate(0, -S.cam);
    var nextP = S.st === 'stand' || S.st === 'fly' ? nextPlanet() : null;
    var i, p;
    for (i = 0; i < S.planets.length; i++) {
      p = S.planets[i];
      if (p.y + p.f < S.cam - 10 || p.y - p.f > S.cam + H + 10) continue;
      drawPlanet(ctx, p, t, p === nextP);
    }
    // ring pulses
    for (i = 0; i < S.ringPulse.length; i++) {
      var rp = S.ringPulse[i], k = rp.t / 0.6;
      ctx.strokeStyle = 'rgba(' + PCOL[rp.p.col].rgb + ',' + (0.6 * (1 - k)) + ')'; ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(rp.p.x, rp.p.y, rp.enter ? rp.p.f * (1 - 0.15 * k) : rp.p.r + 4 + 26 * TA.ease(k), 0, TAU); ctx.stroke();
    }
    // stardust
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.dust.length; i++) {
      var du = S.dust[i]; if (du.got) continue;
      if (du.y < S.cam - 20 || du.y > S.cam + H + 20) continue;
      var tw = 0.75 + 0.25 * Math.sin(g.t * 5 + du.ph), sz = 5.5 * tw;
      TA.glow(ctx, du.x, du.y, 15, COL.gold, 0.6);
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.moveTo(du.x, du.y - sz); ctx.lineTo(du.x + sz * 0.3, du.y - sz * 0.3); ctx.lineTo(du.x + sz, du.y); ctx.lineTo(du.x + sz * 0.3, du.y + sz * 0.3);
      ctx.lineTo(du.x, du.y + sz); ctx.lineTo(du.x - sz * 0.3, du.y + sz * 0.3); ctx.lineTo(du.x - sz, du.y); ctx.lineTo(du.x - sz * 0.3, du.y - sz * 0.3);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // preview path (first planets only)
    if (S.preview.length && S.prevRes) {
      var good = S.prevRes.k === 'land' && S.prevRes.p.i > S.on.i, lostP = S.prevRes.k === 'lost';
      ctx.fillStyle = good ? COL.green : lostP ? COL.pink : '#c8d2ff';
      for (i = 0; i < S.preview.length; i += 4) {
        ctx.globalAlpha = (good ? 0.95 : 0.75) * (1 - i / S.preview.length * 0.7);
        ctx.beginPath(); ctx.arc(S.preview[i], S.preview[i + 1], good ? 2.8 : 2.3, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (good) TA.glow(ctx, S.preview[S.preview.length - 2], S.preview[S.preview.length - 1], 18, COL.green, 0.6);
    }
    // swift lap arc on the current planet
    if (S.st === 'stand' && S.swiftLive && S.lap > 0.05) {
      var P = S.on, a1 = S.a, a0 = S.a - P.s * Math.min(S.lap, TAU);
      ctx.strokeStyle = 'rgba(53,217,242,' + (0.25 + 0.35 * (S.lap / TAU)) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(P.x, P.y, P.r + 2.5, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
    }
    // trail
    if (S.trail.length > 4) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (i = 2; i < S.trail.length; i += 2) {
        var f = i / S.trail.length;
        ctx.strokeStyle = 'rgba(53,217,242,' + (0.5 * f) + ')'; ctx.lineWidth = 1 + 4 * f;
        ctx.beginPath(); ctx.moveTo(S.trail[i - 2], S.trail[i - 1]); ctx.lineTo(S.trail[i], S.trail[i + 1]); ctx.stroke();
      }
      ctx.restore();
    }
    // tether line while reeling back
    if (S.st === 'reel') {
      var hp = S.home, hx0 = hp.x + Math.cos(S.homeA) * hp.r, hy0 = hp.y + Math.sin(S.homeA) * hp.r;
      ctx.save(); ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.85; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(S.o.x, S.o.y); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      TA.glow(ctx, S.o.x, S.o.y, 24, COL.cyan, 0.5);
    }
    // astronaut
    if (S.st !== 'dead') {
      var ax, ay, fly = S.st !== 'stand', al = 1;
      if (S.st === 'stand') { ax = S.on.x + Math.cos(S.a) * (S.on.r + 9); ay = S.on.y + Math.sin(S.a) * (S.on.r + 9); }
      else { ax = S.o.x; ay = S.o.y; }
      if (S.st === 'lost') al = C(1 - S.deadT / 1.4, 0, 1);
      var sc = S.st === 'lost' ? 1 - 0.5 * C(S.deadT / 1.4, 0, 1) : 1;
      ctx.save(); ctx.translate(ax, ay); ctx.scale(sc, sc); ctx.translate(-ax, -ay);
      drawAstro(ctx, ax, ay, S.rot, S.a * S.on.r * 0.22 * S.on.s + S.idleA * 9, fly, al);
      ctx.restore();
      // aim tick (jump direction) while standing
      if (S.st === 'stand' && g.state() === 'play') {
        var P2 = S.on, nx = Math.cos(S.a), ny = Math.sin(S.a), vx = nx * PH.V - ny * P2.s * P2.runV, vy = ny * PH.V + nx * P2.s * P2.runV, vl = Math.hypot(vx, vy);
        var bx = ax + nx * 12, by = ay + ny * 12;
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + vx / vl * 14, by + vy / vl * 14); ctx.stroke();
      }
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    ctx.translate(0, S.cam);
    var st = g.state();
    if (S.high < TETHER_UNTIL && S.st !== 'dead' && S.st !== 'lost') {
      var tp = 1 + S.tetherFx * 0.25;
      TA.text(ctx, 'TETHERS', 14, 18, 11, '#9aa3c7', 'left', '800');
      for (var ti = 0; ti < TETHERS; ti++) {
        ctx.globalAlpha = ti < S.tethers ? 1 : 0.25;
        ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2.2 * tp;
        ctx.beginPath(); ctx.arc(78 + ti * 16, 18, 5 * tp, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (S.streak > 0 && (S.st === 'stand' || S.st === 'fly')) {
      var m = mult(), pop = 1 + Math.max(0, S.swiftT) * 0.3;
      TA.text(ctx, 'SWIFT ' + S.streak + (m > 1 ? '  ·  x' + m : ''), W - 14, 20, Math.round(14 * pop), m > 1 ? COL.gold : COL.cyan, 'right');
    }
    if (S.bannerT > 0) {
      ctx.globalAlpha = C(S.bannerT / 0.4, 0, 1);
      TA.text(ctx, S.banner, W / 2, H * 0.2, 30, COL.gold);
      ctx.globalAlpha = 1;
    }
    if (st === 'play' && S.tipT > 0 && S.st !== 'dead' && S.st !== 'lost') {
      ctx.globalAlpha = C(S.tipT / 0.5, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 30, H - 66, W - 60, 34, 12); ctx.fill();
      TA.text(ctx, S.tip, W / 2, H - 49, 14, COL.white, 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (st === 'play' && S.high === 0 && S.st === 'stand' && S.jumps < 3) {
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 24, H - 72, W - 48, 46, 12); ctx.fill();
      TA.text(ctx, 'Tap to jump when the dotted path', W / 2, H - 58, 14, COL.white, 'center', '700');
      TA.text(ctx, 'turns green and reaches the next planet', W / 2, H - 39, 13, '#b9c2e6', 'center', '600');
    }
  }

  /* ---------- wiring ---------- */
  if (DEBUG) {
    window.__planetHop = function () { return S; };
    window.__planetHopAPI = { PH: PH, simJump: simJump, stepFlight: stepFlight, launch: launch, pairGrid: pairGrid, validate: validate, landings: landings, diff: diff, solidAt: solidAt, onSpike: onSpike, localList: localList, genNext: genNext, firstPlanet: firstPlanet, okAt: okAt, walk: walk, genSteps: genSteps, runJob: runJob };
  }
  TA.run({
    slug: 'planet-hop', width: W, height: H, maxScale: 1.25,
    modes: [
      { id: 'endless', label: 'Endless climb', hint: 'A new climb every run. Planets get smaller, faster and trickier forever.' },
      { id: 'daily', label: "Today's run", hint: 'The same climb for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') { S.idleA += dt; S.a += S.on.s * S.on.w * dt * 0.6; S.rot = S.a + Math.PI / 2; }
      else if (S.st === 'lost') { S.deadT += dt; S.o.x += S.o.vx * dt; S.o.y += S.o.vy * dt; S.rot += dt * 4; S.idleA += dt; }
      else S.idleA += dt;
    },
    down: function (g) { requestJump(g); },
    key: function (g, k) { if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'KeyJ' || k === 'ArrowDown' || k === 'KeyS') requestJump(g); }
  });
})();
