/* Tube Run — a neon tunnel runner. You ride the inside of a glowing tube;
   steer left or right to spin around it, dodge barrier blocks and holes in
   the floor, and fly through gold light rings. Speed keeps rising and later
   sections twist, squeeze and pulse. The tube is drawn with plain canvas 2D
   perspective. Every barrier ring is placed only after an arc-reachability
   check proves that, from anywhere you could be after the ring before it, an
   open lane is in reach at the current turning speed (with 30% to spare).
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, CX = 200, CY = 290;
  var C = TA.clamp, lerp = TA.lerp, TAU = Math.PI * 2;
  var N = 16, SW = TAU / N;            // tube sectors (lanes)
  var R = 3, Z0 = 4.5, F = 277.5;       // tube radius (m), camera behind the rider (m), focal length
  var FAR = 66, NEAR = -3;              // drawn depth range (m, relative to the rider)
  var HW = 0.10;                        // rider half-width (radians) for collisions
  var HW_GEN = 0.13;                    // half-width the generator plans with (wider = safer)
  var SLACK = 0.70;                     // generator assumes only 70% of the real turning speed
  var NA = 720, RES = TAU / NA;         // angle samples for the reachability check
  var EDGE = HW_GEN - HW;                // real riders can stand this much closer to a block than the plan
  var FRAME2 = 2 / 60;                  // two frames of time the plan gives away
  var HF = 0.56;                        // barrier blocks rise to this fraction of the radius
  var PICK_W = 0.24;                    // light ring catch half-width (radians)
  var COL = { bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EAF6FF' };
  var TYPES = {
    drift: { name: 'Drift', col: 'violet', tip: 'Spin around the blocks' },
    split: { name: 'Split', col: 'blue', tip: 'Half the tube closes. Swap sides' },
    holes: { name: 'Holes', col: 'green', tip: 'Stay off the dark holes' },
    twist: { name: 'Twist', col: 'cyan', tip: 'Follow the spiral' },
    squeeze: { name: 'Squeeze', col: 'violet', tip: 'One narrow lane open' },
    pulse: { name: 'Pulse', col: 'blue', tip: 'Ride the beat' }
  };
  var PULSE_COLS = ['violet', 'blue', 'cyan', 'green'];
  /* hull: HULL hits end the run; section 1 is practice (hits there cost nothing); a hit gives a short
     ghost time so one block can't take two. Section CORE_SECT (index) is the core: a milestone that
     repairs the hull and pays CORE_BONUS, then the tunnel runs on in overdrive. */
  var HULL = 3, GHOST = 1.3, CORE_SECT = 8, CORE_BONUS = 1000, BONUS_PTS = 25;

  /* ---------- difficulty by distance (metres) ---------- */
  function diff(D) { return 1 - Math.exp(-Math.max(0, D) / 1600); }
  function speed(D) { return 15 + 21 * diff(D); }      // forward speed, m/s
  function omega(D) { return 3.4 + 1.3 * diff(D); }    // turning speed, rad/s

  function mod(x) { x %= TAU; return x < 0 ? x + TAU : x; }
  /* Does an arc of half-width hw centred on angle a touch a blocked sector? (hw < SW) */
  function collides(mask, a, hw) {
    var s1 = Math.floor(mod(a - hw) / SW) % N, s2 = Math.floor(mod(a + hw) / SW) % N;
    return mask[s1] === 1 || mask[s2] === 1;
  }

  /* ---------- arc sets on the circle (NA samples) ---------- */
  function safeSet(mask, hw) {
    var s = new Uint8Array(NA);
    for (var i = 0; i < NA; i++) s[i] = collides(mask, i * RES, hw) ? 0 : 1;
    return s;
  }
  /* circular distance (in samples) to the nearest set cell; with `within`, only through cells of within */
  function distTo(A, within) {
    var out = new Float64Array(NA), d = 1e9, k, i;
    for (i = 0; i < NA; i++) out[i] = 1e9;
    for (k = 0; k < 2 * NA; k++) { i = k % NA; if (within && !within[i]) d = 1e9; else if (A[i]) d = 0; else d += 1; if (d < out[i]) out[i] = d; }
    d = 1e9;
    for (k = 2 * NA - 1; k >= 0; k--) { i = k % NA; if (within && !within[i]) d = 1e9; else if (A[i]) d = 0; else d += 1; if (d < out[i]) out[i] = d; }
    return out;
  }
  function fullSet() { var s = new Uint8Array(NA); s.fill(1); return s; }

  /* ---------- the tunnel generator ---------- */
  function newGen(rng) {
    var gen = { rng: rng, rings: [], picks: [], marks: [], end: 20, R: fullSet(), sectIdx: -1, sectType: 'drift', sectEnd: 0, pat: {}, prevType: '', checked: 0, retries: 0, widened: 0, worstRatio: 0, id: 0 };
    newSection(gen);
    return gen;
  }
  function pickType(gen) {
    var r = gen.rng, i = gen.sectIdx;
    if (i === 0) return 'drift';
    if (i === 1) return r() < 0.5 ? 'split' : 'holes';
    if (i === 2) return 'twist';
    if (i === 3) return r() < 0.5 ? 'squeeze' : 'pulse';
    var pool = ['drift', 'split', 'holes', 'twist', 'twist', 'squeeze', 'pulse', 'pulse'].filter(function (t) { return t !== gen.prevType; });
    return pool[Math.floor(r() * pool.length)];
  }
  function newSection(gen) {
    gen.sectIdx++;
    gen.prevType = gen.sectType;
    var type = pickType(gen);
    gen.sectType = type; gen.pat = {};
    var z = gen.sectIdx === 0 ? 0 : gen.end;
    gen.marks.push({ z: z, idx: gen.sectIdx, type: type });
    if (gen.sectIdx > 0) {
      // breather: a spiral of light rings, no barriers
      var th = gen.rng() * TAU, dir = gen.rng() < 0.5 ? 1 : -1;
      for (var k = 0; k < 10; k++) gen.picks.push({ z: gen.end + 8 + k * 3.6, th: mod(th + dir * k * 0.32), id: ++gen.id });
      gen.end += 50;
      gen.R = fullSet();      // after a breather you could be anywhere
    }
    gen.sectEnd = gen.end + 360 + gen.rng() * 140;
  }

  function runMask(mask, start, len, v) { for (var k = 0; k < len; k++) mask[mod2(start + k)] = v; }
  function mod2(i) { return ((i % N) + N) % N; }
  function openCount(mask) { var n = 0; for (var i = 0; i < N; i++) n += mask[i] ? 0 : 1; return n; }

  /* One barrier ring for the current section: { mask, kind, len, gap, next } (next = section state on accept) */
  function pattern(gen, d, tries) {
    var r = gen.rng, st = gen.pat, mask = new Uint8Array(N), kind = 'wall', len = 1, gap = 20, next = {}, i, c, w;
    switch (gen.sectType) {
      case 'drift':
        if (gen.end > 120 && r() < 0.12 + 0.12 * d) {
          kind = 'hole'; len = 3 + 3 * d;
          runMask(mask, r.int(0, N - 1), r.int(5, 8), 1);
        } else {
          var nb = Math.round(lerp(3, 9, d) + r() * 2), cl = 1 + (r() < 0.45 ? 1 : 0) + (d > 0.35 && r() < 0.35 ? 1 : 0);
          for (c = 0; c < cl; c++) runMask(mask, r.int(0, N - 1), Math.max(1, Math.round(nb / cl)), 1);
        }
        gap = lerp(24, 12, d) * (0.85 + 0.3 * r());
        break;
      case 'split':
        w = 7 + (r() < 0.3 + 0.5 * d ? 1 : 0) + (d > 0.5 && r() < 0.4 ? 1 : 0);
        var s0 = st.s == null ? r.int(0, N - 1) : st.s + 8 + r.int(-2, 2);
        runMask(mask, s0, w, 1); next.s = s0;
        if (r() < 0.22) { kind = 'hole'; len = 3 + 2 * r(); }
        gap = lerp(25, 14, d) * (0.9 + 0.2 * r());
        break;
      case 'holes':
        kind = 'hole'; len = lerp(4, 9, d) * (0.8 + 0.4 * r());
        for (i = 0; i < N; i++) mask[i] = 1;
        var lanes = d < 0.4 || r() < 0.5 ? 2 : 1;
        for (c = 0; c < lanes; c++) runMask(mask, r.int(0, N - 1), lanes === 1 ? r.int(3, 5) : r.int(2, 4), 0);
        gap = lerp(22, 13, d) * (0.9 + 0.2 * r());
        break;
      case 'twist':
        w = d < 0.45 ? 5 : 4;
        c = st.c == null ? r.int(0, N - 1) : st.c;
        var dir = st.dir || (r() < 0.5 ? 1 : -1);
        if (st.c != null && r() < 0.14) dir = -dir;
        c = mod2(c + dir * (r() < 0.2 + 0.2 * d ? 2 : 1));
        for (i = 0; i < N; i++) mask[i] = 1;
        runMask(mask, c, w, 0);
        next.c = c; next.dir = dir;
        len = 0.9; gap = lerp(10, 7, d);
        break;
      case 'squeeze':
        w = d < 0.3 ? 3 : 2;
        c = st.c == null ? r.int(0, N - 1) : st.c + r.int(-5, 5);
        for (i = 0; i < N; i++) mask[i] = 1;
        runMask(mask, c, w, 0); next.c = mod2(c);
        if (r() < 0.35) { kind = 'hole'; len = 3 + 2 * r(); }
        gap = lerp(19, 12, d) * (0.9 + 0.2 * r());
        break;
      case 'pulse':
        var ph = (st.ph == null ? r.int(0, 3) : st.ph) + (r() < 0.75 ? 2 : 1);
        for (i = 0; i < N; i++) mask[i] = ((i + ph) % 4) < 2 ? 1 : 0;
        next.ph = ph % 4; len = 0.9;
        gap = speed(gen.end) * lerp(0.62, 0.42, d);
        break;
    }
    if (openCount(mask) < 2) { mask[0] = 0; mask[1] = 0; }
    return { mask: mask, kind: kind, len: len, gap: gap + tries * 1.2, next: next };
  }

  /* The fairness check: can every position you might hold after the last ring reach an open lane of this one? */
  function evalRing(gen, mask, z1, len) {
    var safe = safeSet(mask, HW_GEN), any = 0, i;
    for (i = 0; i < NA; i++) any |= safe[i];
    if (!any) return null;
    var z0 = gen.end, gap = z1 - z0;
    // what we promise: turning at only SLACK of the real speed, over the gap minus two frames (a ring is tested
    // over each frame's whole stretch of tunnel), from anywhere within EDGE of where you could be
    var reach = SLACK * omega(z0) * Math.max(0, gap / speed(z1) - FRAME2);
    var dS = distTo(safe), dR0 = distTo(gen.R), worst = 0;
    for (i = 0; i < NA; i++) if (dR0[i] * RES <= EDGE + RES && dS[i] > worst) worst = dS[i];
    worst = (worst + 1) * RES;   // one more sample for the grid
    if (worst > reach) return { ok: false, worst: worst, reach: reach };
    // where you could be on entering (fast turning, long time: a superset), then while crossing
    var wide = omega(z1) * gap / speed(z0), dR = dR0, Rin = new Uint8Array(NA);
    for (i = 0; i < NA; i++) Rin[i] = safe[i] && dR[i] * RES <= wide ? 1 : 0;
    var cross = omega(z1 + len) * ((len + 0.8) / speed(z1) + FRAME2), dG = distTo(Rin, safe), Rout = new Uint8Array(NA);
    for (i = 0; i < NA; i++) Rout[i] = safe[i] && dG[i] * RES <= cross ? 1 : 0;
    return { ok: true, worst: worst, reach: reach, Rin: Rin, Rout: Rout };
  }

  function accept(gen, p, z1, ev) {
    gen.pat = p.next;
    var ring = { id: ++gen.id, z1: z1, z2: z1 + p.len, mask: p.mask, kind: p.kind, type: gen.sectType, worst: ev.worst, reach: ev.reach, passed: false, close: false, hit: false };
    gen.rings.push(ring);
    gen.worstRatio = Math.max(gen.worstRatio, ev.worst / Math.max(1e-6, ev.reach));
    // light rings on the way into one open lane (the biggest one you can enter)
    if (gen.rng() < 0.5 + 0.1 * Math.min(4, gen.sectIdx)) {
      var best = -1, bestLen = 0, i, k;
      var start = 0; while (start < NA && ev.Rin[start]) start++;
      if (start === NA) { best = Math.floor(gen.rng() * NA); bestLen = NA; }
      else for (k = 0; k < NA; k++) {
        i = (start + k) % NA;
        if (ev.Rin[i]) {
          var j = 0; while (j < NA && ev.Rin[(i + j) % NA]) j++;
          if (j > bestLen) { bestLen = j; best = i; }
          k += j;
        }
      }
      if (best > -1) {
        var th = mod((best + bestLen / 2) * RES), n = 2 + Math.floor(gen.rng() * 3);
        for (k = 0; k < n; k++) {
          var z = z1 - 2.4 - k * 2.6;
          if (z > gen.end + 1.2) gen.picks.push({ z: z, th: th, id: ++gen.id });
        }
        gen.picks.sort(function (a, b) { return a.z - b.z; });
      }
    }
    if (p.kind === 'wall' && gen.sectIdx >= 1 && ring.id % 3 === 0) addBonus(gen, ring, ev);
    gen.end = ring.z2;
    gen.R = ev.Rout;
    return ring;
  }

  /* a bonus ring on the risky line of a ring: the narrowest of several open gaps, or else the edge
     lane of the only gap, right next to the blocks (no random numbers, so courses don't change) */
  function addBonus(gen, ring, ev) {
    var m = ring.mask, runs = [], i, st = -1;
    for (i = 0; i < N; i++) if (m[i] && !m[mod2(i + 1)]) { st = mod2(i + 1); break; }
    if (st < 0) return;
    for (i = 0; i < N; i++) {
      var k = mod2(st + i);
      if (!m[k]) { if (!runs.length || runs[runs.length - 1].end !== i - 1) runs.push({ s: k, len: 0, end: i }); var rr = runs[runs.length - 1]; rr.len++; rr.end = i; }
    }
    if (!runs.length) return;
    runs.sort(function (a, b) { return a.len - b.len; });
    var nar = runs[0], wid = runs[runs.length - 1], sec;
    if (runs.length > 1 && nar.len < wid.len && nar.len <= 3) sec = nar.s + (nar.len - 1) / 2;
    else if (runs.length === 1 && wid.len >= 4) sec = ring.id % 4 < 2 ? wid.s : wid.s + wid.len - 1;
    else return;
    var th = mod((sec + 0.5) * SW), si = Math.floor(th / RES) % NA;
    if (!ev.Rin[si]) return;
    gen.picks.push({ z: (ring.z1 + ring.z2) / 2, th: th, id: ++gen.id, bonus: true });
    gen.picks.sort(function (a, b) { return a.z - b.z; });
  }

  function addRing(gen) {
    if (gen.end >= gen.sectEnd) newSection(gen);
    var d = diff(gen.end), p, ev, t;
    gen.checked++;
    for (t = 0; t < 8; t++) {
      p = pattern(gen, d, t);
      ev = evalRing(gen, p.mask, gen.end + p.gap, p.len);
      if (ev && ev.ok) return accept(gen, p, gen.end + p.gap, ev);
      gen.retries++;
    }
    // still too tight: keep the last pattern and push it just far enough away to be fair
    // (the worst distance does not depend on the gap, so solve for the gap, then step if rounding needs it)
    var g2 = p.gap;
    if (ev && ev.worst) for (t = 0; t < 6; t++) g2 = Math.max(g2, speed(gen.end + g2) * (ev.worst / (SLACK * omega(gen.end)) + FRAME2));
    for (t = 0; t < 400; t++) {
      if (t) g2 += 1.5;
      ev = evalRing(gen, p.mask, gen.end + g2, p.len);
      if (ev && ev.ok) { gen.widened++; return accept(gen, p, gen.end + g2, ev); }
    }
    throw new Error('tube-run: no fair ring');
  }
  function genUntil(gen, z) { while (gen.end < z) addRing(gen); }

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    S = {
      gen: newGen(g.rng), D: 0, a: 0, lean: 0, dir: 0,
      bonus: 0, picks: 0, chain: 0, bestChain: 0, closes: 0, ringsPassed: 0,
      sect: 0, sectType: 'drift', markI: 0, banner: null,
      dead: null, deadT: 0, fallR: 0.9, hint: 4.5,
      col: hexRgb(COL.violet), colT: hexRgb(COL.violet), twist: 0.25, squeeze: 0, pulse: 0, pulseI: 0,
      drag: null, hold: 0, ptrSide: 0, attract: 0, beatT: 0, beatN: 0, lastM: -1,
      streaks: [], meters: 0, maxV: 0,
      hull: HULL, ghost: 0, hitT: 0, hits: 0, saves: 0, core: false, bonusN: 0
    };
    for (var i = 0; i < 26; i++) S.streaks.push({ th: Math.random() * TAU, z: Math.random() * FAR, l: 1 + Math.random() * 2.5 });
    genUntil(S.gen, 140);
    S.banner = { text: 'SECTION 1 · ' + TYPES.drift.name.toUpperCase(), sub: TYPES.drift.tip, t: 2.4 };
    g.stat('meters', 0); g.stat('sect', 1);
  }

  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + C(a, 0, 1).toFixed(3) + ')'; }
  function mix(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }

  function mult() { return Math.min(5, 1 + Math.floor(S.chain / 5)); }

  function die(g, kind) {
    if (S.dead) return;
    S.dead = kind; S.deadT = 0;
    var p = riderXY();
    if (kind === 'wall') {
      g.sfx('boom'); g.sfx('hurt'); g.fx.shake(16, 0.5); g.fx.flash(COL.pink, 0.45); g.fx.hitstop(0.08); g.buzz([40, 30, 80]);
      g.fx.burst(p.x, p.y, COL.pink, 46, 380, 4); g.fx.burst(p.x, p.y, COL.cyan, 30, 300, 3);
      g.fx.ring(p.x, p.y, COL.white, 90, 0.4);
    } else {
      TA.tone({ f: 520, f2: 70, d: 0.9, type: 'triangle', v: 0.22 }); TA.tone({ noise: true, f: 1400, f2: 120, d: 0.7, v: 0.16 });
      g.fx.shake(7, 0.3); g.fx.flash('#000000', 0.25); g.buzz(60);
      g.fx.spray(p.x, p.y, COL.cyan, 22, Math.PI / 2, 1.2, 240, 300);
    }
  }

  function hullHit(g, rg) {
    rg.hit = true; rg.ghost = true;
    var practice = S.sect === 0, p = riderXY();
    if (!practice) S.hull--;
    S.ghost = GHOST; S.hitT = 0.5; S.hits++; S.chain = 0;
    g.fx.shake(practice ? 5 : 10, 0.3); g.fx.flash(COL.pink, practice ? 0.12 : 0.3); g.fx.hitstop(0.05); g.buzz([30, 30, 50]);
    g.fx.burst(p.x, p.y, COL.pink, 22, 260, 3); g.fx.ring(p.x, p.y, COL.cyan, 70, 0.35);
    g.sfx('hurt');
    TA.tone({ noise: true, f: 2200, f2: 300, d: 0.25, v: 0.12 });
    g.fx.text(p.x, p.y - 50, practice ? 'PRACTICE: NO DAMAGE' : 'HULL HIT · ' + S.hull + ' LEFT', practice ? COL.green : COL.pink, 16);
  }
  function reachCore(g) {
    S.core = true; S.hull = HULL; S.bonus += CORE_BONUS;
    var p = riderXY();
    S.banner = { text: 'THE CORE!  +' + CORE_BONUS, sub: 'Hull repaired · overdrive from here', t: 3 };
    g.sfx('win'); g.fx.flash(COL.gold, 0.35); g.fx.shake(6, 0.3);
    g.fx.burst(p.x, p.y - 80, COL.gold, 40, 360, 3.4, 0.9); g.fx.burst(p.x, p.y - 80, COL.cyan, 30, 300, 3, 0.8);
    g.fx.ring(W / 2, CY, COL.gold, 200, 0.7);
    [0, 2, 4, 7, 9].forEach(function (k, i) { TA.tone({ f: TA.note(k, 392), d: 0.18, type: 'triangle', v: 0.12, at: i * 0.07 }); });
  }

  function finish(g) {
    var tp = TYPES[S.sectType];
    g.over({
      title: S.dead === 'wall' ? 'Crashed!' : 'Fell out!',
      message: 'You flew ' + Math.floor(S.D) + ' m and reached section ' + (S.sect + 1) + ' (' + tp.name + ')' + (S.core ? ', past the core.' : '. The core is at section ' + (CORE_SECT + 1) + '.'),
      stats: [['Metres', Math.floor(S.D)], ['Light rings', S.picks], ['Best chain', S.bestChain], ['Close calls', S.closes]],
      delay: 250
    });
  }

  /* ---------- update ---------- */
  function steerDir(g) {
    var k = g.keys, d = 0;
    if (k.ArrowLeft || k.KeyA) d += 1;
    if (k.ArrowRight || k.KeyD) d -= 1;
    if (!d && S.hold) d = S.hold;
    return d;
  }

  function update(g, dt) {
    var gen = S.gen, i;
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    if (S.hint > 0) S.hint -= dt;
    if (S.ghost > 0) S.ghost -= dt;
    if (S.hitT > 0) S.hitT -= dt;
    S.pulse = Math.max(0, S.pulse - dt * 3);
    if (S.dead) {
      S.deadT += dt;
      if (S.dead === 'hole') { S.fallR += dt * (0.8 + S.deadT * 3); S.D += speed(S.D) * dt * Math.max(0, 1 - S.deadT * 1.5); }
      visuals(g, dt, S.dead === 'hole' ? speed(S.D) * Math.max(0, 1 - S.deadT * 1.5) : 0);
      if (S.deadT > 0.95) finish(g);
      return;
    }
    // steering: instant turning at omega (the speed the fairness check uses)
    var om = omega(S.D), d = steerDir(g), move = 0;
    if (d) move = d * om * dt;
    else if (S.drag) {
      var diffA = S.drag.target - S.a;
      move = C(diffA, -om * dt, om * dt);
      d = Math.abs(diffA) > 0.02 ? (diffA > 0 ? 1 : -1) : 0;
    }
    S.a += move;
    if (S.drag) S.drag.target = S.a + C(S.drag.target - S.a, -1.6, 1.6);
    S.dir = d;
    S.lean = lerp(S.lean, d, 1 - Math.exp(-12 * dt));

    var v = speed(S.D), D0 = S.D;
    S.D += v * dt;
    S.maxV = Math.max(S.maxV, v);
    genUntil(gen, S.D + 140);

    // barrier rings
    for (i = 0; i < gen.rings.length; i++) {
      var rg = gen.rings[i];
      if (rg.z1 > S.D) break;
      if (rg.z2 < D0 || rg.passed) {
        if (!rg.passed && rg.z2 < S.D) passRing(g, rg);
        continue;
      }
      if (S.ghost > 0) { rg.ghost = true; if (rg.z2 < S.D) passRing(g, rg); continue; }
      if (!rg.ghost && collides(rg.mask, S.a, HW)) {
        if (S.sect === 0 || S.hull > 1) { hullHit(g, rg); continue; }
        S.hull = 0; rg.hit = true; S.D = Math.max(D0, rg.kind === 'wall' ? rg.z1 - 0.15 : S.D); die(g, rg.kind); return;
      }
      if (collides(rg.mask, S.a, HW + 0.06)) rg.close = true;
      if (rg.z2 < S.D) passRing(g, rg);
    }
    // light rings
    for (i = 0; i < gen.picks.length; i++) {
      var pk = gen.picks[i];
      if (pk.z > S.D + 0.4) break;
      if (pk.done) continue;
      var da = Math.abs(mod(pk.th - S.a + Math.PI) - Math.PI);
      if (pk.z >= D0 - 0.4 && da < PICK_W) collect(g, pk);
      else if (pk.z < D0 - 0.4) { pk.done = 'missed'; if (pk.bonus) continue; if (S.chain >= 5) { g.fx.text(W / 2, 140, 'chain lost', '#9aa3c7', 14); g.sfx('miss'); } S.chain = 0; }
    }
    // sections
    var mk = gen.marks[S.markI + 1];
    if (mk && S.D >= mk.z) enterSection(g, mk);

    // tidy
    while (gen.rings.length && gen.rings[0].z2 < S.D - 8) gen.rings.shift();
    while (gen.picks.length && gen.picks[0].z < S.D - 8) gen.picks.shift();
    while (gen.marks.length > 2 && gen.marks[1].z < S.D - 8 && S.markI > 0) { gen.marks.shift(); S.markI--; }

    var m = Math.floor(S.D);
    if (m !== S.lastM) { S.lastM = m; g.stat('meters', m); }
    var sc = m + S.bonus;
    if (sc !== g.score) g.setScore(sc);
    visuals(g, dt, v);
    beat(g, dt, v);
  }

  function passRing(g, rg) {
    rg.passed = true; S.ringsPassed++;
    if (S.sectType === 'pulse') { S.pulse = 1; S.pulseI++; S.colT = hexRgb(COL[PULSE_COLS[S.pulseI % 4]]); TA.tone({ f: TA.note(S.pulseI % 6, 262), d: 0.09, type: 'triangle', v: 0.1 }); }
    else { S.pulse = Math.max(S.pulse, 0.45); TA.tone({ noise: true, f: 900, f2: 250, d: 0.1, v: 0.07 }); }
    if (rg.close && rg.kind === 'wall') {
      S.closes++;
      var pts = 10 * mult(); S.bonus += pts;
      var p = riderXY();
      g.fx.text(p.x, p.y - 46, 'CLOSE +' + pts, COL.cyan, 16);
      g.fx.spray(p.x, p.y, COL.white, 8, -Math.PI / 2, 2.4, 200);
      g.sfx('dash');
    }
  }

  function collect(g, pk) {
    pk.done = 'got';
    S.picks++; S.chain++;
    if (S.chain > S.bestChain) S.bestChain = S.chain;
    var m = mult(), pts = (pk.bonus ? BONUS_PTS : 5) * m;
    S.bonus += pts;
    var p = proj(pk.th, pk.z - S.D, 0.8);
    if (pk.bonus) {
      S.bonusN++;
      g.fx.burst(p.x, p.y, COL.pink, 18, 260, 3, 0.5); g.fx.text(p.x, p.y - 40, 'RISKY +' + pts, COL.pink, 18);
      TA.tone({ f: 988, f2: 1480, d: 0.16, type: 'triangle', v: 0.14 }); TA.tone({ f: 1480, d: 0.18, type: 'sine', v: 0.1, at: 0.07 });
    }
    g.fx.burst(p.x, p.y, COL.gold, 12, 220, 2.6, 0.45);
    g.fx.ring(p.x, p.y, COL.gold, 34, 0.3);
    g.fx.text(p.x, p.y - 22, '+' + pts, m > 1 ? COL.gold : COL.white, 13 + m * 2);
    g.sfx('coin', Math.min(12, S.chain % 5 + m * 2));
    if (S.chain % 5 === 0 && S.chain <= 20) { g.fx.text(W / 2, 140, 'x' + m + ' CHAIN', COL.gold, 24); g.sfx('combo', m * 2); S.pulse = 1; }
  }

  function enterSection(g, mk) {
    S.markI++;
    S.sect = mk.idx; S.sectType = mk.type;
    var tp = TYPES[mk.type];
    S.colT = hexRgb(COL[tp.col]);
    var bonus = 50 * mk.idx; S.bonus += bonus;
    S.banner = { text: 'SECTION ' + (mk.idx + 1) + ' · ' + tp.name.toUpperCase(), sub: tp.tip + '  ·  +' + bonus, t: 2.4 };
    if (mk.idx === 1) S.banner.sub = 'Practice over: hits cost hull now · +' + bonus;
    g.stat('sect', mk.idx + 1);
    g.sfx('power'); g.fx.flash(COL[tp.col], 0.18); S.pulse = 1;
    if (mk.idx === CORE_SECT && !S.core) reachCore(g);
  }

  function visuals(g, dt, v) {
    S.col = mix(S.col, S.colT, 1 - Math.exp(-3 * dt));
    S.twist = lerp(S.twist, S.sectType === 'twist' ? 1 : 0.25, 1 - Math.exp(-1.2 * dt));
    S.squeeze = lerp(S.squeeze, S.sectType === 'squeeze' ? 1 : 0, 1 - Math.exp(-1.5 * dt));
    for (var i = 0; i < S.streaks.length; i++) {
      var st = S.streaks[i];
      st.z -= v * dt;
      if (st.z < NEAR) { st.z = FAR - Math.random() * 12; st.th = Math.random() * TAU; st.l = 1 + Math.random() * 2.5; }
    }
  }

  function beat(g, dt, v) {
    // a quiet engine beat that speeds up with you
    S.beatT -= dt;
    if (S.beatT <= 0) {
      S.beatT += 60 / (104 + v * 1.6);
      S.beatN++;
      TA.tone({ f: 110, f2: 42, d: 0.11, type: 'sine', v: 0.08 });
      if (S.beatN % 2 === 0) TA.tone({ noise: true, f: 6000, d: 0.03, v: S.sectType === 'pulse' ? 0.05 : 0.025, hp: true });
    }
  }

  /* ---------- projection ---------- */
  var bx = 0, by = 0, radV = R;
  function setView(D) {
    var amp = S ? S.twist : 0.25;
    bx = amp * 0.0011 * Math.sin(D * 0.011);
    by = amp * 0.0007 * Math.sin(D * 0.0083 + 1.3);
    radV = R * (1 - 0.14 * (S ? S.squeeze : 0)) * (1 + 0.025 * (S ? S.pulse : 0));
  }
  var viewA = 0;
  function proj(th, z, rad, out) {
    var s = F / (z + Z0), ph = Math.PI / 2 + (th - viewA), z2 = z * z * s;
    var x = CX + bx * z2 + rad * radV * s * Math.cos(ph), y = CY + by * z2 + rad * radV * s * Math.sin(ph);
    if (out) { out.x = x; out.y = y; return out; }
    return { x: x, y: y };
  }
  function riderXY() { return { x: CX, y: CY + (S ? S.fallR : 0.9) * radV * F / Z0 }; }

  /* ---------- drawing ---------- */
  var P = [];   // P[j][i] tube points
  function draw(g, ctx) {
    if (!S) return;
    var D = S.D + S.attract, t = g.t + S.attract, i, j, k;
    viewA = S.a;
    setView(D);
    var col = S.col, pulse = S.pulse;
    ctx.fillStyle = COL.bg0; ctx.fillRect(0, 0, W, H);
    // depth samples: one in front of the camera, then every 4 m of tube (they scroll), then the far end
    var zs = [NEAR], off = D % 4;
    for (var z = 4 - off - 4; z < FAR; z += 4) if (z > NEAR + 0.2) zs.push(z);
    zs.push(FAR);
    for (j = 0; j < zs.length; j++) {
      if (!P[j]) P[j] = [];
      for (i = 0; i < N; i++) { if (!P[j][i]) P[j][i] = { x: 0, y: 0 }; proj(i * SW, zs[j], 1, P[j][i]); }
    }
    var nz = zs.length;
    // floor panels: alternating lanes, tinted by the section colour
    var base = hexRgb(COL.bg1), dark = hexRgb('#0B0E1A');
    var cA = rgba(mix(base, col, 0.13 + 0.06 * pulse), 1), cB = rgba(mix(dark, col, 0.05 + 0.04 * pulse), 1);
    for (i = 0; i < N; i++) {
      var i2 = (i + 1) % N;
      ctx.beginPath();
      ctx.moveTo(P[0][i].x, P[0][i].y);
      for (j = 1; j < nz; j++) ctx.lineTo(P[j][i].x, P[j][i].y);
      for (j = nz - 1; j >= 0; j--) ctx.lineTo(P[j][i2].x, P[j][i2].y);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? cA : cB; ctx.fill();
    }
    // fog toward the far end, and the light at the end of the tunnel
    var fc = proj(0, FAR, 0), fr = radV * F / (FAR + Z0);
    var fog = ctx.createRadialGradient(fc.x, fc.y, 0, fc.x, fc.y, 150);
    fog.addColorStop(0, 'rgba(4,5,10,1)'); fog.addColorStop(0.35, 'rgba(4,5,10,0.75)'); fog.addColorStop(1, 'rgba(4,5,10,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, W, H);
    TA.glow(ctx, fc.x, fc.y, fr * 3.2, rgba(mix(col, [255, 255, 255], 0.3), 1), 0.35 + 0.25 * pulse);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    // lane lines along the tube
    ctx.strokeStyle = rgba(col, 0.22 + 0.15 * pulse); ctx.lineWidth = 1.4;
    for (i = 0; i < N; i++) {
      ctx.beginPath(); ctx.moveTo(P[0][i].x, P[0][i].y);
      for (j = 1; j < nz; j++) ctx.lineTo(P[j][i].x, P[j][i].y);
      ctx.stroke();
    }
    // rings every 4 m, brighter near you
    for (j = 1; j < nz - 1; j++) {
      var zf = zs[j], fade = Math.pow(C(1 - zf / FAR, 0, 1), 1.4), s = F / (zf + Z0);
      ctx.beginPath(); ctx.moveTo(P[j][0].x, P[j][0].y);
      for (i = 1; i < N; i++) ctx.lineTo(P[j][i].x, P[j][i].y);
      ctx.closePath();
      ctx.strokeStyle = rgba(col, (0.16 + 0.5 * pulse) * fade); ctx.lineWidth = Math.max(1, s * 0.12); ctx.stroke();
      ctx.strokeStyle = rgba(mix(col, [255, 255, 255], 0.5), (0.55 + 0.4 * pulse) * fade); ctx.lineWidth = Math.max(0.6, s * 0.03); ctx.stroke();
    }
    // speed streaks along the wall
    var sp = speed(S.D);
    ctx.lineCap = 'round';
    for (k = 0; k < S.streaks.length; k++) {
      var st = S.streaks[k];
      if (st.z > FAR - 2) continue;
      var a1 = proj(st.th, Math.max(NEAR + 0.3, st.z), 0.97), a2 = proj(st.th, st.z + st.l * (0.6 + sp / 30), 0.97);
      ctx.strokeStyle = 'rgba(234,246,255,' + (0.35 * C(1 - st.z / FAR, 0, 1)).toFixed(3) + ')';
      ctx.lineWidth = Math.max(0.6, 2.2 * F / (Math.max(0.5, st.z) + Z0) / 30);
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
    }
    ctx.restore();

    // barriers, holes and light rings, far to near; things already behind you go over the rider
    var show = g.state() !== 'ready', gen = S.gen, items = [];
    if (show) {
      for (k = 0; k < gen.rings.length; k++) { var rg = gen.rings[k], zr = rg.z1 - S.D; if (zr < FAR && rg.z2 - S.D > NEAR + 0.4) items.push({ z: zr, r: rg }); }
      for (k = 0; k < gen.picks.length; k++) { var pk = gen.picks[k], zp = pk.z - S.D; if (!pk.done && zp < FAR && zp > NEAR + 1) items.push({ z: zp, p: pk }); }
      items.sort(function (a, b) { return b.z - a.z; });
    }
    var drawnRider = false;
    // holes are part of the floor: the rider always draws over them (and over its own fall)
    items.sort(function (a, b) { var ha = a.r && a.r.kind === 'hole' && a.z < 0 ? 1 : 0, hb = b.r && b.r.kind === 'hole' && b.z < 0 ? 1 : 0; return hb - ha || b.z - a.z; });
    for (k = 0; k < items.length; k++) {
      if (!drawnRider && items[k].z < -0.2 && !(items[k].r && items[k].r.kind === 'hole')) { drawRider(g, ctx, t); drawnRider = true; }
      if (items[k].r) drawRing(ctx, items[k].r, t); else drawPick(ctx, items[k].p, t);
    }
    if (!drawnRider) drawRider(g, ctx, t);
  }

  function drawRing(ctx, rg, t) {
    var zn = Math.max(NEAR + 0.4, rg.z1 - S.D), zf = rg.z2 - S.D, fade = C((FAR - zn) / 14, 0, 1), i, a, b, c, d;
    if (rg.kind === 'wall') { fade *= C(1 + (rg.z1 - S.D) / 2.2, 0, 1); if (fade <= 0) return; }   // blocks you passed fade out
    var hot = rg.type === 'pulse' ? 0.3 * S.pulse : 0;
    ctx.save();
    ctx.lineJoin = 'round';
    if (rg.kind === 'hole') {
      for (i = 0; i < N; i++) {
        if (!rg.mask[i]) continue;
        a = proj(i * SW, zn, 1); b = proj((i + 1) * SW, zn, 1); c = proj((i + 1) * SW, zf, 1); d = proj(i * SW, zf, 1);
        ctx.globalAlpha = fade;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
        ctx.fillStyle = '#010104'; ctx.fill();
      }
      // glowing rim on the outline of each hole run
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(hexRgb(COL.pink), 0.85 * fade); ctx.lineWidth = Math.max(1.2, 0.09 * F / (Math.max(0.3, zn) + Z0));
      for (i = 0; i < N; i++) {
        if (!rg.mask[i]) continue;
        a = proj(i * SW, zn, 1); b = proj((i + 1) * SW, zn, 1); c = proj((i + 1) * SW, zf, 1); d = proj(i * SW, zf, 1);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(c.x, c.y); ctx.stroke();
        if (!rg.mask[(i + N - 1) % N]) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
        if (!rg.mask[(i + 1) % N]) { ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
      }
    } else {
      var pink = hexRgb(COL.pink), wht = [255, 236, 248];
      for (i = 0; i < N; i++) {
        if (!rg.mask[i]) continue;
        var a0 = proj(i * SW, zn, 1), a1 = proj((i + 1) * SW, zn, 1), b0 = proj(i * SW, zn, HF), b1 = proj((i + 1) * SW, zn, HF);
        var c0 = proj(i * SW, zf, HF), c1 = proj((i + 1) * SW, zf, HF);
        ctx.globalAlpha = fade;
        // top face
        ctx.beginPath(); ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(c1.x, c1.y); ctx.lineTo(c0.x, c0.y); ctx.closePath();
        ctx.fillStyle = rgba(mix([60, 14, 44], pink, 0.35 + hot), 1); ctx.fill();
        // front face
        ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b0.x, b0.y); ctx.closePath();
        ctx.fillStyle = rgba(mix([40, 8, 30], pink, 0.55 + hot), 1); ctx.fill();
        ctx.strokeStyle = rgba(wht, 0.9); ctx.lineWidth = Math.max(1, 0.05 * F / (Math.max(0.3, zn) + Z0)); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.5;
      ctx.strokeStyle = COL.pink; ctx.lineWidth = Math.max(2, 0.16 * F / (Math.max(0.3, zn) + Z0));
      for (i = 0; i < N; i++) {
        if (!rg.mask[i]) continue;
        b0 = proj(i * SW, zn, HF); b1 = proj((i + 1) * SW, zn, HF);
        ctx.beginPath(); ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
      }
    }
    ctx.restore();
  }

  var goldGlow = null;
  function glowSprite() {
    if (goldGlow) return goldGlow;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, COL.gold); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (goldGlow = c);
  }
  function drawPick(ctx, pk, t) {
    var z = pk.z - S.D, p = proj(pk.th, z, 0.78), s = F / (z + Z0), r = Math.max(1.5, 0.34 * s), fade = C((FAR - z) / 12, 0, 1);
    var sq = 0.55 + 0.45 * Math.abs(Math.sin(t * 3 + pk.id));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade * 0.45;
    ctx.drawImage(glowSprite(), p.x - r * 2.6, p.y - r * 2.6, r * 5.2, r * 5.2);
    ctx.globalAlpha = fade;
    if (pk.bonus) {
      var rb = r * 1.35, sp = t * 4 + pk.id;
      ctx.strokeStyle = COL.pink; ctx.lineWidth = Math.max(1.2, r * 0.36);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rb * sq, rb, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = COL.gold; ctx.beginPath();
      for (var q = 0; q < 10; q++) { var ra = q % 2 ? rb * 0.28 : rb * 0.7, an = sp + q * Math.PI / 5; ctx[q ? 'lineTo' : 'moveTo'](p.x + Math.cos(an) * ra, p.y + Math.sin(an) * ra); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
      return;
    }
    ctx.strokeStyle = COL.gold; ctx.lineWidth = Math.max(1, r * 0.32);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * sq, r, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = Math.max(0.6, r * 0.1);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * sq, r, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawRider(g, ctx, t) {
    if (S.dead === 'wall') return;
    var p = riderXY(), sc = S.dead === 'hole' ? Math.max(0.2, 1 - S.deadT * 0.8) : 1;
    var lean = S.lean, bob = Math.sin(t * 9) * 1.2;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    // under-glow on the floor
    TA.glow(ctx, 0, 10, 46 * sc, COL.cyan, S.dead ? 0.2 : 0.42);
    ctx.rotate(-lean * 0.32);
    ctx.scale(sc, sc);
    ctx.globalAlpha = S.dead === 'hole' ? Math.max(0, 1 - S.deadT * 1.1) : S.ghost > 0 && Math.floor(S.ghost * 14) % 2 === 0 ? 0.35 : 1;
    // engine flame
    var fl = 8 + Math.random() * 6 + speed(S.D) * 0.2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(53,217,242,0.55)';
    ctx.beginPath(); ctx.moveTo(-9, 6); ctx.lineTo(0, 6 + fl); ctx.lineTo(9, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(0, 6 + fl * 0.55); ctx.lineTo(4, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    // hull: a swept wedge pointing into the tunnel
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(23, 6); ctx.lineTo(9, 3); ctx.lineTo(0, 8); ctx.lineTo(-9, 3); ctx.lineTo(-23, 6); ctx.closePath();
    ctx.fillStyle = '#0d2b3a'; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = COL.cyan; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(5, 1); ctx.lineTo(0, 3); ctx.lineTo(-5, 1); ctx.closePath();
    ctx.fillStyle = COL.white; ctx.fill();
    // wing tips light up on the side you turn toward
    ctx.fillStyle = lean < -0.2 ? COL.white : 'rgba(53,217,242,0.6)';
    ctx.beginPath(); ctx.arc(21, 5, 2.4, 0, TAU); ctx.fill();
    ctx.fillStyle = lean > 0.2 ? COL.white : 'rgba(53,217,242,0.6)';
    ctx.beginPath(); ctx.arc(-21, 5, 2.4, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var st = g.state();
    if (st === 'ready') return;
    // section + speed, top left
    var tp = TYPES[S.sectType];
    var sl = S.core ? 'OVERDRIVE ' + (S.sect + 1) : 'SECTION ' + (S.sect + 1) + '/' + (CORE_SECT + 1);
    TA.text(ctx, sl + ' · ' + tp.name.toUpperCase(), 14, 20, 12, rgba(mix(S.col, [255, 255, 255], 0.55), 0.95), 'left', '800');
    TA.text(ctx, Math.round(speed(S.D) * 3.6) + ' km/h', 14, 38, 11, 'rgba(201,214,255,0.7)', 'left', '700');
    // hull pips (green "practice" in section 1)
    var hp = S.hitT > 0 ? 1 + S.hitT : 1;
    TA.text(ctx, S.sect === 0 ? 'PRACTICE' : 'HULL', 14, 56, 10, S.sect === 0 ? COL.green : 'rgba(201,214,255,0.7)', 'left', '800');
    for (var hi = 0; hi < HULL; hi++) {
      var on = hi < S.hull;
      ctx.fillStyle = on ? (S.sect === 0 ? COL.green : S.hull === 1 ? COL.pink : COL.cyan) : 'rgba(255,255,255,0.14)';
      ctx.save(); ctx.translate(76 + hi * 15, 55); ctx.scale(hp, hp);
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(6, 4); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    // chain, top right
    var m = mult();
    TA.text(ctx, 'x' + m, W - 14, 22, 20, m > 1 ? COL.gold : 'rgba(234,246,255,0.75)', 'right', '900');
    var into = m >= 5 ? 5 : S.chain % 5;
    for (var i = 0; i < 5; i++) {
      ctx.fillStyle = i < into ? COL.gold : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(W - 88 + i * 9, 22, 3, 0, TAU); ctx.fill();
    }
    TA.text(ctx, 'chain', W - 14, 40, 10, 'rgba(201,214,255,0.6)', 'right', '700');
    // section banner
    if (S.banner) {
      var b = S.banner, a = C(b.t / 0.4, 0, 1) * C((2.4 - b.t) / 0.2, 0, 1), sc = 1 + 0.25 * Math.max(0, b.t - 2.1) / 0.3;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(4,5,12,0.55)'; TA.rrect(ctx, 40, 168, W - 80, 64, 14); ctx.fill();
      TA.text(ctx, b.text, W / 2, 190, Math.round(20 * sc), COL.white);
      TA.text(ctx, b.sub, W / 2, 214, 12, rgba(mix(S.col, [255, 255, 255], 0.5), 1), 'center', '700');
      ctx.restore();
    }
    // controls hint at the start of a run
    if (S.hint > 0 && !S.dead) {
      var ha = C(S.hint / 0.6, 0, 1) * 0.9;
      ctx.save(); ctx.globalAlpha = ha;
      TA.text(ctx, '◀  HOLD LEFT', 70, 600, 13, COL.white, 'center', '800');
      TA.text(ctx, 'HOLD RIGHT  ▶', W - 70, 600, 13, COL.white, 'center', '800');
      TA.text(ctx, 'or drag · arrow keys · A / D', W / 2, 622, 11, 'rgba(201,214,255,0.8)', 'center', '700');
      ctx.strokeStyle = 'rgba(234,246,255,0.18)'; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(W / 2, 520); ctx.lineTo(W / 2, 636); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
    // held side glows at the screen edge
    if (S.hold && !S.dead) {
      var gx = S.hold > 0 ? 0 : W;
      var gr = ctx.createLinearGradient(gx, 0, gx + (S.hold > 0 ? 40 : -40), 0);
      gr.addColorStop(0, 'rgba(53,217,242,0.28)'); gr.addColorStop(1, 'rgba(53,217,242,0)');
      ctx.fillStyle = gr; ctx.fillRect(S.hold > 0 ? 0 : W - 40, 0, 40, H);
    }
  }

  /* ---------- input ---------- */
  var DRAG_K = 0.0085;   // radians per world pixel of horizontal drag
  function down(g, p) {
    S.ptrSide = p.x < W / 2 ? 1 : -1;
    S.hold = S.ptrSide;
    S.drag = null;
    S.dragX = p.x; S.dragDist = 0;
  }
  function move(g, p, dx) {
    if (!g.ptr.down) return;
    S.dragDist += Math.abs(dx);
    if (!S.drag && Math.abs(p.x - S.dragX) > 14) { S.drag = { target: S.a }; S.hold = 0; }
    if (S.drag) S.drag.target -= dx * DRAG_K;
  }
  function up() { S.hold = 0; S.drag = null; }

  if (/[?&]debug\b/.test(location.search)) {
    window.__tubeRun = {
      S: function () { return S; },
      K: { N: N, SW: SW, HW: HW, HW_GEN: HW_GEN, SLACK: SLACK, NA: NA, RES: RES, PICK_W: PICK_W, W: W, H: H },
      speed: speed, omega: omega, diff: diff, collides: collides, mod: mod,
      newGen: newGen, genUntil: genUntil, safeSet: safeSet, distTo: distTo, rng: TA.rng
    };
  }

  TA.run({
    slug: 'tube-run', width: W, height: H, maxScale: 1.25, waitForInput: true,
    coachAt: 0.14,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new tunnel every run. Reach the core at section 9, then ride the overdrive. The hull takes 3 hits.' },
      { id: 'daily', label: "Today's run", hint: 'The same tunnel for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        S.attract += dt * 14; S.a += dt * 0.35; viewA = S.a;
        visuals(g, dt, 14);
        S.pulse = Math.max(0, S.pulse - dt * 3);
      } else if (S.dead) {
        S.deadT += dt;
        if (S.dead === 'hole') { S.fallR += dt * (0.8 + S.deadT * 3); }
        S.pulse = Math.max(0, S.pulse - dt * 3);
      }
    },
    down: down,
    move: move,
    up: up,
    onPause: function () { if (S) { S.hold = 0; S.drag = null; } }
  });
})();
