/* Rope Swing — a grappling swing across an endless canyon of glowing hooks.
   Hold to fire your rope at the nearest hook and swing; let go to fly.
   Real pendulum physics (gravity, a taut rope, a little self-pumping on the
   forward swing). A collapse creeps in from the left, so keep moving.
   Every new hook is placed only after a simulated swing on the hook before it
   proves a fair release window reaches it. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640;
  var C = TA.clamp, lerp = TA.lerp;
  var G = 1500;            // gravity, px/s^2
  var GRAB = 235;          // rope reach
  var LMIN = 80, LMAX = 160, REEL = 230;  // rope reels in to between LMIN and LMAX
  var SNAP = 260, SNAP_KEEP = 150;  // catching while nearly still starts a 260 px/s forward swing
  var PUMP = 700;          // forward-swing push, px/s^2
  var VSWING = 960, VMAX = 1150;
  var STEP = 1 / 120;      // physics step
  var RB_MUL = 1.1, RB_ADD = 30, RING_R = 30;  // boost ring: speed x1.1 + 30, catch radius
  var FLOOR = H + 26;      // below this you are lost in the abyss
  var LEDGE_X = 64, LEDGE_Y = 430;
  var M = 20;              // pixels per metre
  var COL = { bg0: '#080A12', bg1: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EAF6FF' };

  /* ---------- difficulty by distance (metres) ---------- */
  function diffAt(m) { return 1 - Math.exp(-m / 650); }
  function voidSpeed(m) { return 52 + 230 * (1 - Math.exp(-m / 1100)); }
  var VOID_GAP = 640;      // the collapse is never further behind than this

  /* ---------- one physics step, shared by the player, the generator and tests ---------- */
  // b: {x,y,vx,vy,att,hx,hy,hvx,hvy,L,Lt}
  function phys(b, h) {
    b.vy += G * h;
    if (b.att) {
      var rx = b.x - b.hx, ry = b.y - b.hy, rl = Math.hypot(rx, ry) || 1;
      if (ry > 0) {                         // below the hook: pump the forward swing
        var tx = -ry / rl, ty = rx / rl;
        if (tx < 0) { tx = -tx; ty = -ty; }
        // pump like a playground swing: push along the swing (harder forward), and kick off from still
        var vt = b.vx * tx + b.vy * ty, pk = vt > -25 ? PUMP : -PUMP * 0.55;
        b.vx += tx * pk * h; b.vy += ty * pk * h;
      }
      if (b.L > b.Lt) b.L = Math.max(b.Lt, b.L - REEL * h);
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > VSWING) { b.vx *= VSWING / sp; b.vy *= VSWING / sp; }
    } else {
      var k = Math.exp(-0.04 * h); b.vx *= k; b.vy *= k;
    }
    b.x += b.vx * h; b.y += b.vy * h;
    if (b.att) {
      var dx = b.x - b.hx, dy = b.y - b.hy, d = Math.hypot(dx, dy) || 1;
      if (d > b.L) {
        var ux = dx / d, uy = dy / d;
        b.x = b.hx + ux * b.L; b.y = b.hy + uy * b.L;
        var vr = (b.vx - (b.hvx || 0)) * ux + (b.vy - (b.hvy || 0)) * uy;
        if (vr > 0) { b.vx -= vr * ux; b.vy -= vr * uy; }
      }
    }
    var s2 = Math.hypot(b.vx, b.vy);
    if (s2 > VMAX) { b.vx *= VMAX / s2; b.vy *= VMAX / s2; }
  }
  function attachBody(b, hx, hy) {
    var d = Math.hypot(b.x - hx, b.y - hy) || 1;
    b.att = true; b.hx = hx; b.hy = hy; b.hvx = 0; b.hvy = 0;
    b.L = d; b.Lt = C(d, LMIN, LMAX);
    // the catch keeps only the swing part of your speed; a near-still catch gets a forward snap
    var ux = (b.x - hx) / d, uy = (b.y - hy) / d, tx = -uy, ty = ux;
    if (tx < 0) { tx = -tx; ty = -ty; }
    var vr = b.vx * ux + b.vy * uy, vt = b.vx * tx + b.vy * ty;
    if (vr > 0) vr = 0;
    if (vt > -SNAP_KEEP && vt < SNAP) vt = SNAP;
    b.vx = ux * vr + tx * vt; b.vy = uy * vr + ty * vt;
  }
  /* Which hook a rope fired now would catch: the nearest one above you, not far behind. */
  function canGrab(px, py, hx, hy) { return hy < py - 18 && hx > px - 60 && (hx - px) * (hx - px) + (hy - py) * (hy - py) < GRAB * GRAB; }

  /* ---------- the fairness check used while building the course ----------
     From a plain catch on hook A (rope length L, 40 degrees behind the hook,
     moving 300 px/s), try letting go on every frame for maxT seconds. Count the
     longest run of consecutive frames whose free flight reaches a point where
     the rope would pick hook B (B in reach, above you, nearer than A) while you
     are still well above the abyss. */
  function flightReaches(b, ax, ay, bx, by, margin, isRelease) {
    var f = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, att: false };
    if (isRelease) sweetRelease(f);
    var gr = GRAB * margin;
    for (var i = 0; i < 132; i++) {
      phys(f, STEP); phys(f, STEP);
      if (f.y > H - 90) return null;
      if (by < f.y - 24 && bx > f.x - 60) {
        var dB = Math.hypot(bx - f.x, by - f.y);
        if (dB < gr) {
          var dA = Math.hypot(ax - f.x, ay - f.y);
          if (!(ay < f.y - 18 && ax > f.x - 60 && dA < GRAB) || dB < dA) return { t: (i + 1) / 60, x: f.x, y: f.y };
        }
      }
    }
    return null;
  }
  var ENTRY_A = 0.7;   // a plain catch: 40 degrees behind the hook
  function releaseWindow(ax, ay, bx, by, L, maxT, need, path, v0, ang) {
    var ea = ang == null ? ENTRY_A : ang;
    var b = { x: ax - L * Math.sin(ea), y: ay + L * Math.cos(ea), vx: v0 * Math.cos(ea), vy: v0 * Math.sin(ea), att: true, hx: ax, hy: ay, hvx: 0, hvy: 0, L: L, Lt: L };
    var run = 0, best = 0, bestAir = 0, n = Math.round(maxT * 60);
    for (var fr = 0; fr < n; fr++) {
      phys(b, STEP); phys(b, STEP);
      if (b.vx <= 0) { run = 0; continue; }
      var r = flightReaches(b, ax, ay, bx, by, 0.92, true);
      if (r) {
        run++; if (run > best) best = run;
        if (path && r.t > bestAir) { bestAir = r.t; path.x = b.x; path.y = b.y; path.vx = b.vx; path.vy = b.vy; path.t = r.t; }
        if (!path && best >= need) return best;
      } else run = 0;
    }
    return best;
  }
  var NEED = 5;            // frames (1/12 s) of release window at the very least
  /* A plain catch (300 px/s) with a long and a short rope must both have a
     window; a crumbling hook gives you only its crumble time, and must also
     work from a slow catch (120 px/s). */
  function reachCheck(a, bx, by, path) {
    var maxT = a.crumble ? a.crumbleT * 0.92 : 3.0;
    if (releaseWindow(a.x, a.y, bx, by, 150, maxT, NEED, path, 300) < NEED) return false;
    if (releaseWindow(a.x, a.y, bx, by, 100, maxT, 3, null, 300) < 3) return false;
    if (a.crumble && (releaseWindow(a.x, a.y, bx, by, 150, maxT, 3, null, 120) < 3 || releaseWindow(a.x, a.y, bx, by, 90, maxT, 3, null, 120) < 3 ||
        releaseWindow(a.x, a.y, bx, by, 150, maxT, 3, null, SNAP, 0) < 3 || releaseWindow(a.x, a.y, bx, by, 100, maxT, 3, null, SNAP, 0) < 3)) return false;
    return true;
  }

  /* ---------- run state ---------- */
  var S;
  function hookPos(hk, t) {
    if (!hk.mv) return { x: hk.x, y: hk.y, vx: 0, vy: 0 };
    var w = Math.PI * 2 / hk.per, s = Math.sin(t * w + hk.ph), c = Math.cos(t * w + hk.ph) * w * hk.amp;
    return hk.mv === 'x' ? { x: hk.x + s * hk.amp, y: hk.y, vx: c, vy: 0 } : { x: hk.x, y: hk.y + s * hk.amp, vx: 0, vy: c };
  }

  function newRun(g) {
    S = {
      g: g, time: 0, phase: 'ledge',
      b: { x: 36, y: LEDGE_Y - 11, vx: 0, vy: 0, att: false, hx: 0, hy: 0, hvx: 0, hvy: 0, L: 0, Lt: 0 },
      hook: -1, hooks: [], rings: [], nextId: 0, rng: g.rng, genFix: 0, genChecked: 0,
      cam: { x: -60, y: 0 }, voidX: -420, voidOn: false, maxX: 36,
      ptrHold: false, keyHold: {}, hold: false, missT: 0, missA: 0, fireT: 0,
      airT: 0, flying: false, flightSkips: 0, apexY: 999, passed: {},
      hangT: 0, chain: 0, style: 0, meters: 0, ringCount: 0, ringChain: 0,
      bestFlight: 0, hooksUsed: 0, sweet: 0, nextMile: 100,
      trail: [], banner: '', bannerT: 0, tip: 0, released: false, deathT: 0, deathBy: '',
      crackT: 0, warnT: 0, stars: [], embers: [], lastTarget: -1
    };
    var r = TA.rng(7);
    for (var i = 0; i < 70; i++) S.stars.push({ x: r() * 1400, y: r() * 420, s: 0.5 + r() * 1.4, p: r() * 6.28 });
    // the first hook is fixed: in reach from the ledge
    addHook({ x: 172, y: 246, type: 'static' });
    while (S.hooks[S.hooks.length - 1].x < 1400) genHook();
    g.stat('dist', '0 m');
    g.setScore(0);
  }

  function addHook(o) {
    var hk = { id: S.nextId++, x: o.x, y: o.y, type: o.type || 'static', mv: o.mv || null, amp: o.amp || 0, per: o.per || 3, ph: o.ph || 0, crumble: o.type === 'crumble', crumbleT: o.crumbleT || 1.2, left: o.crumbleT || 1.2, gone: false, used: false, pulse: 0 };
    S.hooks.push(hk);
    return hk;
  }

  function genHook() {
    var r = S.rng, prev = S.hooks[S.hooks.length - 1], n = S.hooks.length;
    var m = prev.x / M, d = diffAt(m);
    var dx = r.range(150 + 70 * d, 205 + 110 * d);
    var y = C(prev.y + r.range(-85 - 45 * d, 85 + 45 * d), 125 - 20 * d, 315 + 45 * d);
    var roll = r(), type = 'static', mv = null, amp = 0, per = 3, ph = r() * 6.283, cT = 1.25;
    if (n >= 7) {
      if (roll < 0.30 * d && !prev.crumble) { type = 'crumble'; cT = 1.5 - 0.5 * d; }
      else if (roll < 0.30 * d + 0.36 * Math.min(1, d * 1.6)) { type = 'moving'; mv = r() < 0.5 ? 'x' : 'y'; amp = r.range(22, 36 + 26 * d); per = r.range(3.0, 4.0) - 0.8 * d; if (mv === 'y') y = Math.min(y, 380 - amp); }
    }
    var wantRing = n >= 3 && r() < 0.42;
    if (prev.crumble) dx *= 0.86;
    var x = prev.x + dx, ok = false, path = { t: 0 };
    for (var tries = 0; tries < 8 && !ok; tries++) {
      S.genChecked++;
      ok = true;
      var spots = mv ? (mv === 'x' ? [[x - amp, y], [x, y], [x + amp, y]] : [[x, y - amp], [x, y], [x, y + amp]]) : [[x, y]];
      for (var s = 0; s < spots.length && ok; s++) ok = reachCheck(prev, spots[s][0], spots[s][1], s === (spots.length > 1 ? 1 : 0) ? path : null);
      if (!ok) { S.genFix++; x = prev.x + (x - prev.x) * 0.86; y = lerp(y, prev.y - 10, 0.3); amp *= 0.7; }
    }
    if (!ok) { x = prev.x + 150; y = C(prev.y - 20, 130, 300); type = 'static'; mv = null; S.genFix++; path = { t: 0 }; reachCheck(prev, x, y, path); }
    var hk = addHook({ x: x, y: y, type: type, mv: mv, amp: amp, per: per, ph: ph, crumbleT: cT });
    // a boost ring on a proven arc: a point along the longest good flight, kept
    // only if the boosted flight after it still reaches the new hook
    if (wantRing && path.t > 0.45) {
      var f = { x: path.x, y: path.y, vx: path.vx, vy: path.vy, att: false }, steps = Math.round(path.t * 60 * 0.45);
      sweetRelease(f);
      for (var i = 0; i < steps; i++) { phys(f, STEP); phys(f, STEP); }
      if (f.y > 40 && f.y < H - 140) {
        var sp = Math.hypot(f.vx, f.vy) || 1, ns = Math.min(VMAX, sp * RB_MUL + RB_ADD);
        var fb = { x: f.x, y: f.y, vx: f.vx / sp * ns, vy: f.vy / sp * ns };
        if (flightReaches(fb, prev.x, prev.y, x, y, 0.85)) S.rings.push({ x: f.x, y: f.y, a: Math.atan2(f.vy, f.vx), hit: false, t: 0, id: hk.id });
      }
    }
  }

  /* ---------- helpers ---------- */
  function hookNow(hk) { return hookPos(hk, S.time); }
  function targetFor(px, py) {
    var best = -1, bd = 1e9;
    for (var i = 0; i < S.hooks.length; i++) {
      var hk = S.hooks[i];
      if (hk.gone) continue;
      var p = hookNow(hk);
      if (hk.x - 80 > px + GRAB) break;
      if (!canGrab(px, py, p.x, p.y)) continue;
      var d = Math.hypot(p.x - px, p.y - py);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function holding() { if (S.ptrHold) return true; for (var k in S.keyHold) if (S.keyHold[k]) return true; return false; }

  function grab(g, i) {
    var hk = S.hooks[i], p = hookNow(hk), b = S.b;
    attachBody(b, p.x, p.y);
    S.hook = i; S.fireT = 0.09; hk.pulse = 1; S.hangT = 0;
    if (S.phase === 'ledge') { S.phase = 'swing'; S.voidOn = true; S.voidX = b.x - 420; S.tip = 1; }
    if (S.flying) endFlight(g, hk);
    S.flying = false;
    if (!hk.used) { hk.used = true; S.hooksUsed++; }
    if (hk.crumble && hk.left === hk.crumbleT) S.crackT = 0;
    g.fx.burst(p.x, p.y, hk.crumble ? COL.gold : hk.mv ? COL.pink : COL.cyan, 10, 160, 2.4, 0.4);
    g.fx.ring(p.x, p.y, COL.white, 26, 0.25);
    TA.tone({ f: 520, f2: 260, d: 0.09, type: 'triangle', v: 0.18 });
    TA.tone({ noise: true, f: 2600, f2: 900, d: 0.05, v: 0.08, hp: true });
    g.buzz(6);
  }

  function release(g) {
    var b = S.b;
    if (!b.att) return;
    b.att = false; S.hook = -1;
    S.flying = true; S.airT = 0; S.flightSkips = 0; S.apexY = b.y; S.passed = {};
    if (S.tip === 1) S.tip = 2;
    if (sweetRelease(b)) {
      S.sweet++;
      var pts = 5 * mult();
      S.style += pts; refreshScore(g);
      g.fx.text(b.x, b.y - 22, 'SWEET RELEASE +' + pts, COL.green, 15);
      g.fx.spray(b.x, b.y, COL.green, 12, Math.atan2(-b.vy, -b.vx), 0.7, 220);
      TA.tone({ f: 660, f2: 1320, d: 0.14, type: 'triangle', v: 0.16 });
    } else g.fx.spray(b.x, b.y, COL.cyan, 6, Math.atan2(-b.vy, -b.vx), 0.8, 160);
    g.sfx('whoosh');
  }

  /* Letting go while rising forward at speed (22 to 60 degrees up) is a sweet release: +7% speed. */
  function sweetRelease(b) {
    var sp = Math.hypot(b.vx, b.vy), ang = Math.atan2(-b.vy, b.vx);
    if (!(b.vx > 0 && sp > 520 && ang > 0.38 && ang < 1.05)) return false;
    var k = Math.min(1.07, VMAX / sp); b.vx *= k; b.vy *= k;
    return true;
  }
  function mult() { return 1 + Math.min(3, Math.floor(S.chain / 3)); }

  function endFlight(g, hk) {
    var a = S.airT, b = S.b;
    if (a > S.bestFlight) S.bestFlight = a;
    if (a >= 0.7) {
      S.chain++;
      var m = mult(), base = Math.round(14 * a * a) + 10 * S.flightSkips + (S.apexY < 40 ? 20 : 0);
      var pts = base * m;
      S.style += pts; refreshScore(g);
      var label = '+' + pts + (S.flightSkips ? '  SKIP' + (S.flightSkips > 1 ? ' x' + S.flightSkips : '') : '') + (S.apexY < 40 ? '  SKY HIGH' : '');
      g.fx.text(b.x, b.y - 26, label, m > 1 ? COL.gold : COL.white, 14 + Math.min(8, a * 4));
      g.fx.text(b.x, b.y - 8, a.toFixed(1) + 's flight' + (m > 1 ? '  x' + m : ''), '#b9c6ea', 11);
      g.sfx('combo', Math.min(12, S.chain));
      if (S.chain % 3 === 0 && S.chain <= 9) { S.banner = 'STYLE x' + mult(); S.bannerT = 1.1; }
    }
  }

  function refreshScore(g) { g.setScore(S.meters + S.style); }

  /* ---------- update ---------- */
  function update(g, dt) {
    var b = S.b, i;
    S.time += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.fireT > 0) S.fireT -= dt;
    if (S.missT > 0) S.missT -= dt;
    for (i = 0; i < S.hooks.length; i++) if (S.hooks[i].pulse > 0) S.hooks[i].pulse -= dt * 3;

    if (S.phase === 'dead') {
      S.deathT += dt;
      if (S.deathBy === 'fall') { b.vy += G * 0.4 * dt; b.y += b.vy * dt * 0.3; }
      updateCam(dt);
      if (S.deathT > 0.75) {
        g.timeScale = 1;
        g.over({
          title: S.deathBy === 'void' ? 'Caught by the collapse' : 'Lost in the canyon',
          message: 'You swung ' + S.meters + ' m' + (S.bestFlight >= 1 ? ' with a best flight of ' + S.bestFlight.toFixed(1) + ' s.' : '.'),
          stats: [['Distance', S.meters + ' m'], ['Best flight', S.bestFlight.toFixed(1) + ' s'], ['Rings', S.ringCount], ['Style', S.style]],
          delay: 250
        });
      }
      return;
    }

    var hold = holding();
    S.hold = hold;
    if (S.phase === 'ledge') {
      if (hold) { var t0 = targetFor(b.x, b.y); if (t0 > -1) grab(g, t0); }
      updateCam(dt);
      return;
    }

    /* rope: let go, or catch the nearest hook while held */
    if (!hold && b.att) release(g);
    if (hold && !b.att) {
      var ti = targetFor(b.x, b.y);
      if (ti > -1) grab(g, ti);
      else if (!S.missLock) { S.missLock = true; S.missT = 0.18; S.missA = Math.atan2(-0.8, 0.6); g.sfx('miss'); }
    }
    if (!hold) S.missLock = false;

    /* crumbling hook */
    if (b.att && S.hook > -1) {
      var hk = S.hooks[S.hook];
      S.hangT += dt;
      if (hk.crumble) {
        hk.left -= dt;
        S.crackT -= dt;
        if (S.crackT <= 0) { S.crackT = 0.22; TA.tone({ f: 1500 + Math.random() * 400, d: 0.025, type: 'square', v: 0.06 }); var cp = hookNow(hk); g.fx.burst(cp.x, cp.y + 4, COL.gold, 3, 60, 1.6, 0.4); }
        if (hk.left <= 0) {
          hk.gone = true;
          var hp = hookNow(hk);
          g.fx.burst(hp.x, hp.y, COL.gold, 22, 220, 3, 0.7);
          g.fx.spray(hp.x, hp.y, '#c9a24a', 10, Math.PI / 2, 1.2, 140, 600);
          g.sfx('hit'); g.fx.shake(4, 0.15);
          b.att = false; S.hook = -1; S.flying = true; S.airT = 0; S.flightSkips = 0; S.apexY = b.y; S.passed = {};
          S.missLock = true;
        }
      }
      if (S.hangT > 2.6 && S.chain > 0) { S.chain = 0; g.fx.text(b.x, b.y - 30, 'style lost', '#9aa3c7', 12); }
    }

    /* physics */
    var n = Math.max(1, Math.ceil(dt / STEP - 1e-6)), h = dt / n;
    for (var s = 0; s < n; s++) {
      if (b.att && S.hook > -1) { var hp2 = hookPos(S.hooks[S.hook], S.time - dt + h * (s + 1)); b.hx = hp2.x; b.hy = hp2.y; b.hvx = hp2.vx; b.hvy = hp2.vy; }
      phys(b, h);
      checkRings(g);
    }

    /* flight bookkeeping */
    if (S.flying) {
      S.airT += dt;
      if (b.y < S.apexY) S.apexY = b.y;
      for (i = 0; i < S.hooks.length; i++) {
        var k = S.hooks[i];
        if (k.gone || S.passed[k.id]) continue;
        var kp = hookNow(k);
        if (kp.x > b.x) break;
        if (kp.x < b.x - 40 || k.x < S.lastFlightStartX) continue;
        S.passed[k.id] = true;
        if (!k.used) S.flightSkips++;
      }
      if (S.airT > 1.2 && Math.floor(S.airT * 4) !== Math.floor((S.airT - dt) * 4)) TA.tone({ f: 300 + S.airT * 120, d: 0.04, type: 'sine', v: 0.05 });
    }
    if (!S.flying) S.lastFlightStartX = b.x;

    /* distance + collapse */
    if (b.x > S.maxX) {
      S.maxX = b.x;
      var m = Math.max(0, Math.floor((S.maxX - 36) / M));
      if (m !== S.meters) { S.meters = m; refreshScore(g); g.stat('dist', m + ' m'); }
      if (m >= S.nextMile) {
        g.fx.text(S.cam.x + W / 2, S.cam.y + 104, S.nextMile + ' m', COL.cyan, 22);
        TA.sfx('coin', 6); S.nextMile += 100;
      }
    }
    if (S.voidOn) {
      S.voidX += voidSpeed(S.meters) * dt;
      if (S.voidX < b.x - VOID_GAP) S.voidX = b.x - VOID_GAP;
      var gap = b.x - S.voidX;
      if (gap < 190) { S.warnT -= dt; if (S.warnT <= 0) { S.warnT = 0.15 + gap / 400; g.sfx('tick'); } }
      if (Math.random() < 0.6) g.fx.spray(S.voidX - 4, S.cam.y + Math.random() * H, Math.random() < 0.5 ? COL.violet : COL.pink, 1, Math.PI, 1.0, 90, -40);
      if (gap < 0) die(g, 'void');
    }
    /* ledge */
    if (!b.att && b.x < LEDGE_X && b.y > LEDGE_Y - 11 && b.y < LEDGE_Y + 30 && b.vy > 0) { b.y = LEDGE_Y - 11; b.vy = 0; b.vx *= 0.5; if (Math.abs(b.vx) < 5) b.vx = 0; }
    if (b.y > FLOOR) die(g, 'fall');

    /* course upkeep */
    while (S.hooks[S.hooks.length - 1].x < S.cam.x + W + 700) genHook();
    while (S.hooks.length > 4 && S.hooks[0].x < S.voidX - 260 && S.hook !== 0) { S.hooks.shift(); if (S.hook > 0) S.hook--; }
    for (i = S.rings.length - 1; i >= 0; i--) if (S.rings[i].x < S.cam.x - 200) S.rings.splice(i, 1);

    /* trail */
    S.trail.push({ x: b.x, y: b.y });
    if (S.trail.length > 22) S.trail.shift();
    updateCam(dt);
  }

  function checkRings(g) {
    var b = S.b;
    for (var i = 0; i < S.rings.length; i++) {
      var rg = S.rings[i];
      if (rg.hit) continue;
      if ((b.x - rg.x) * (b.x - rg.x) + (b.y - rg.y) * (b.y - rg.y) < RING_R * RING_R) {
        rg.hit = true; rg.t = 0; S.ringCount++;
        var sp = Math.hypot(b.vx, b.vy) || 1, ns = Math.min(VMAX, sp * RB_MUL + RB_ADD);
        b.vx = b.vx / sp * ns; b.vy = b.vy / sp * ns;
        var pts = 25 * mult();
        S.style += pts; refreshScore(g);
        g.fx.ring(rg.x, rg.y, COL.green, 60, 0.4);
        g.fx.burst(rg.x, rg.y, COL.green, 16, 240, 2.6, 0.5);
        g.fx.text(rg.x, rg.y - 30, 'BOOST +' + pts, COL.green, 16);
        g.fx.flash(COL.green, 0.08);
        g.sfx('power'); g.buzz(10);
      }
    }
  }

  function die(g, by) {
    if (S.phase === 'dead') return;
    S.phase = 'dead'; S.deathBy = by; S.deathT = 0; S.b.att = false; S.hook = -1;
    g.timeScale = 0.5;
    var b = S.b;
    if (by === 'fall') {
      g.fx.burst(b.x, H - 20, COL.pink, 30, 300, 3, 0.8);
      g.fx.spray(b.x, H - 20, COL.violet, 18, -Math.PI / 2, 0.8, 360, 700);
      g.sfx('hurt'); g.fx.shake(8, 0.35);
    } else {
      g.fx.burst(b.x, b.y, COL.violet, 40, 340, 3.5, 0.8);
      g.fx.flash(COL.violet, 0.35);
      g.sfx('boom'); g.fx.shake(12, 0.45);
    }
    g.buzz([30, 30, 60]);
  }

  function updateCam(dt) {
    var b = S.b;
    var tx = b.x - 125 + C(b.vx * 0.06, -20, 40);
    if (S.phase === 'ledge') tx = -60;
    var ty = Math.min(0, b.y - 110);
    if (S.phase === 'dead' && S.deathBy === 'fall') ty = 0;
    var k = 1 - Math.exp(-5 * dt);
    S.cam.x = lerp(S.cam.x, tx, k);
    S.cam.y = lerp(S.cam.y, ty, k);
  }

  /* ---------- draw ---------- */
  function ridge(x, seed, amp) { return Math.sin(x * 0.011 + seed) * amp + Math.sin(x * 0.027 + seed * 2.3) * amp * 0.45 + Math.sin(x * 0.061 + seed * 5.1) * amp * 0.18; }

  function drawBg(ctx) {
    var cx = S.cam.x, cy = S.cam.y, t = S.time;
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, COL.bg1); gr.addColorStop(0.55, '#0c1020'); gr.addColorStop(1, COL.bg0);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // stars
    for (var i = 0; i < S.stars.length; i++) {
      var st = S.stars[i], sx = ((st.x - cx * 0.06) % 1400 + 1400) % 1400 - 500;
      if (sx < -4 || sx > W + 4) continue;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.7 + st.p);
      ctx.fillStyle = i % 5 === 0 ? COL.cyan : '#c8d4ff';
      ctx.fillRect(sx, st.y - cy * 0.06, st.s, st.s);
    }
    ctx.globalAlpha = 1;
    // a violet haze moon
    TA.glow(ctx, 300 - (cx * 0.03) % 600, 120 - cy * 0.05, 120, 'rgba(139,92,246,0.55)', 0.35);
    // far canyon walls
    var layers = [[0.12, 1.2, 70, 400, '#121834', 'rgba(77,141,255,0.18)'], [0.3, 3.7, 60, 470, '#0e132a', 'rgba(139,92,246,0.25)'], [0.55, 6.1, 46, 540, '#0a0e1f', 'rgba(53,217,242,0.22)']];
    for (var l = 0; l < layers.length; l++) {
      var L = layers[l], par = L[0], base = L[3] - cy * par;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (var x = -10; x <= W + 20; x += 14) ctx.lineTo(x, base + ridge(x + cx * par, L[1], L[2]));
      ctx.lineTo(W + 20, H); ctx.closePath();
      ctx.fillStyle = L[4]; ctx.fill();
      ctx.strokeStyle = L[5]; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var x2 = -10; x2 <= W + 20; x2 += 14) { var yy = base + ridge(x2 + cx * par, L[1], L[2]); if (x2 === -10) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy); }
      ctx.stroke();
      if (l === 1) {   // glowing crystal clusters on the middle wall
        var off = cx * par, k0 = Math.floor((off - 40) / 230), k1 = Math.floor((off + W + 40) / 230);
        for (var kk = k0; kk <= k1; kk++) {
          var hsh = Math.abs(Math.sin(kk * 91.7) * 1000) % 1;
          if (hsh < 0.35) continue;
          var px = kk * 230 + hsh * 120 - off, py = base + ridge(px + off, L[1], L[2]) + 3;
          var cc = hsh > 0.7 ? COL.cyan : hsh > 0.5 ? COL.violet : COL.pink;
          TA.glow(ctx, px, py - 6, 22, cc, 0.35);
          ctx.fillStyle = cc; ctx.globalAlpha = 0.75;
          ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px - 1, py - 15); ctx.lineTo(px + 2, py); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(px + 1, py); ctx.lineTo(px + 6, py - 9); ctx.lineTo(px + 8, py); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  function drawAbyss(ctx) {
    var t = S.time, top = H - 46;
    var gr = ctx.createLinearGradient(0, top - 60, 0, H + 40);
    gr.addColorStop(0, 'rgba(244,114,182,0)'); gr.addColorStop(0.5, 'rgba(139,92,246,0.35)'); gr.addColorStop(1, 'rgba(244,114,182,0.55)');
    ctx.fillStyle = gr; ctx.fillRect(-20, top - 60, W + 40, H + 100 - top);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 2; k++) {
      ctx.strokeStyle = k ? 'rgba(53,217,242,0.45)' : 'rgba(244,114,182,0.7)';
      ctx.lineWidth = k ? 1.5 : 2.5;
      ctx.beginPath();
      for (var x = -10; x <= W + 20; x += 10) {
        var wx = x + S.cam.x;
        var y = top + 18 + k * 10 + Math.sin(wx * 0.03 + t * (2 + k)) * 4 + Math.sin(wx * 0.07 - t * 3) * 2;
        if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // embers
    if (S.embers.length < 26 && Math.random() < 0.4) S.embers.push({ x: Math.random() * W, y: H + 4, v: 20 + Math.random() * 40, l: 1.6 + Math.random() });
    for (var i = S.embers.length - 1; i >= 0; i--) {
      var e = S.embers[i];
      e.y -= e.v * 0.016; e.l -= 0.016;
      if (e.l <= 0) { S.embers.splice(i, 1); continue; }
      ctx.globalAlpha = C(e.l, 0, 1) * 0.8; ctx.fillStyle = i % 3 ? COL.pink : COL.gold;
      ctx.fillRect(e.x + Math.sin(e.y * 0.05) * 4, e.y, 2, 2);
    }
    ctx.restore();
  }

  function drawLedge(ctx) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-300, LEDGE_Y);
    ctx.lineTo(LEDGE_X - 6, LEDGE_Y); ctx.lineTo(LEDGE_X, LEDGE_Y + 8); ctx.lineTo(LEDGE_X - 8, LEDGE_Y + 40); ctx.lineTo(LEDGE_X + 2, LEDGE_Y + 90);
    ctx.lineTo(LEDGE_X - 14, LEDGE_Y + 160); ctx.lineTo(LEDGE_X - 4, H + 60); ctx.lineTo(-300, H + 60); ctx.closePath();
    ctx.fillStyle = '#0d1226'; ctx.fill();
    ctx.strokeStyle = 'rgba(53,217,242,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = COL.cyan; ctx.globalAlpha = 0.8; ctx.fillRect(LEDGE_X - 50, LEDGE_Y - 2, 40, 3); ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawVoid(ctx) {
    var vx = S.voidX, t = S.time;
    if (vx < S.cam.x - 60) return;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(vx - 2000, S.cam.y - 40);
    for (var y = S.cam.y - 40; y <= S.cam.y + H + 40; y += 16) ctx.lineTo(vx + Math.sin(y * 0.09 + t * 5) * 7 + Math.sin(y * 0.23 - t * 9) * 4, y);
    ctx.lineTo(vx - 2000, S.cam.y + H + 40); ctx.closePath();
    var gr = ctx.createLinearGradient(vx - 120, 0, vx + 10, 0);
    gr.addColorStop(0, 'rgba(8,10,18,0.97)'); gr.addColorStop(0.8, 'rgba(40,16,70,0.92)'); gr.addColorStop(1, 'rgba(139,92,246,0.6)');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.5; ctx.shadowColor = COL.violet; ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.85; ctx.stroke();
    ctx.restore();
  }

  function drawHook(ctx, hk) {
    var p = hookNow(hk), t = S.time;
    var col = hk.crumble ? COL.gold : hk.mv ? COL.pink : COL.cyan;
    if (hk.gone) return;
    // track for moving hooks
    if (hk.mv) {
      ctx.strokeStyle = 'rgba(244,114,182,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath();
      if (hk.mv === 'x') { ctx.moveTo(hk.x - hk.amp, hk.y); ctx.lineTo(hk.x + hk.amp, hk.y); }
      else { ctx.moveTo(hk.x, hk.y - hk.amp); ctx.lineTo(hk.x, hk.y + hk.amp); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    var shake = 0;
    if (hk.crumble && S.hook > -1 && S.hooks[S.hook] === hk) shake = (1 - hk.left / hk.crumbleT) * 3 * Math.sin(t * 70);
    var x = p.x + shake, y = p.y;
    // floating rock above the ring
    ctx.fillStyle = '#151b36';
    ctx.beginPath(); ctx.moveTo(x - 14, y - 15); ctx.lineTo(x - 7, y - 25); ctx.lineTo(x + 6, y - 26); ctx.lineTo(x + 15, y - 17); ctx.lineTo(x + 5, y - 10); ctx.lineTo(x - 6, y - 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = col; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x, y - 7); ctx.stroke(); ctx.globalAlpha = 1;
    TA.glow(ctx, x, y, 26 + hk.pulse * 14, col, 0.55);
    ctx.lineWidth = 3; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.283); ctx.stroke();
    ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.283); ctx.fill();
    if (hk.crumble) {
      var k = 1 - hk.left / hk.crumbleT;
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.5 + k * 0.5) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 4, y - 24); ctx.lineTo(x - 1, y - 18); ctx.lineTo(x - 5, y - 13);
      if (k > 0.3) { ctx.moveTo(x + 5, y - 24); ctx.lineTo(x + 2, y - 17); ctx.lineTo(x + 7, y - 12); }
      ctx.stroke();
      if (S.hook > -1 && S.hooks[S.hook] === hk) {
        ctx.strokeStyle = COL.gold; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 13, -Math.PI / 2, -Math.PI / 2 + 6.283 * (hk.left / hk.crumbleT)); ctx.stroke();
      }
    }
  }

  function drawRing(ctx, rg) {
    var t = S.time;
    if (rg.hit) { rg.t += 0.016; if (rg.t > 0.5) return; ctx.globalAlpha = 1 - rg.t * 2; }
    ctx.save(); ctx.translate(rg.x, rg.y); ctx.rotate(rg.a);
    TA.glow(ctx, 0, 0, 40, COL.green, 0.3);
    ctx.strokeStyle = COL.green; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 26 + Math.sin(t * 4) * 1.5, 0, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = 'rgba(163,230,53,0.5)'; ctx.lineWidth = 1.5;
    for (var k = 0; k < 3; k++) { var o = -24 + ((t * 40 + k * 12) % 36); ctx.beginPath(); ctx.moveTo(o, -6); ctx.lineTo(o + 7, 0); ctx.lineTo(o, 6); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawPlayer(ctx) {
    var b = S.b, t = S.time;
    if (S.phase === 'dead' && S.deathBy === 'void') return;
    // scarf trail
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (var i = 1; i < S.trail.length; i++) {
      var a0 = S.trail[i - 1], a1 = S.trail[i], k = i / S.trail.length;
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.55 * k) + ')'; ctx.lineWidth = 7 * k;
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y - 4); ctx.lineTo(a1.x, a1.y - 4); ctx.stroke();
    }
    ctx.restore();
    TA.glow(ctx, b.x, b.y, 30, COL.cyan, 0.5);
    var ang = b.att ? Math.atan2(b.hy - b.y, b.hx - b.x) + Math.PI / 2 : C(b.vx * 0.0012, -0.5, 0.5) + (S.flying ? Math.sin(t * 9) * 0.1 : 0);
    if (S.phase === 'ledge') ang = 0;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(ang);
    ctx.strokeStyle = COL.white; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 6);                // body
    var kick = S.flying ? Math.sin(t * 14) * 4 : 2;
    ctx.moveTo(0, 6); ctx.lineTo(-4, 12 + kick * 0.3); ctx.moveTo(0, 6); ctx.lineTo(4 + kick * 0.4, 11); // legs
    ctx.moveTo(0, -2); ctx.lineTo(b.att || S.hold ? 2 : 6, b.att || S.hold ? -12 : -6);   // arm
    ctx.stroke();
    ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(0, -9, 4.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = COL.cyan; ctx.fillRect(-1, -11, 5, 2);
    ctx.restore();
  }

  function drawRope(ctx) {
    var b = S.b;
    if (b.att && S.hook > -1) {
      var p = hookNow(S.hooks[S.hook]), d = Math.hypot(p.x - b.x, p.y - b.y);
      var f = S.fireT > 0 ? 1 - S.fireT / 0.09 : 1;
      var ex = lerp(b.x, p.x, f), ey = lerp(b.y - 6, p.y, f);
      var slack = Math.max(0, b.L - d);
      ctx.save(); ctx.lineCap = 'round';
      for (var k = 0; k < 2; k++) {
        ctx.strokeStyle = k ? COL.white : 'rgba(53,217,242,0.35)'; ctx.lineWidth = k ? 2 : 6;
        ctx.beginPath(); ctx.moveTo(b.x, b.y - 6);
        if (slack > 2 && f >= 1) ctx.quadraticCurveTo((b.x + p.x) / 2, (b.y + p.y) / 2 + Math.min(40, slack * 0.6), ex, ey);
        else ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    } else if (S.missT > 0) {
      var r = (1 - Math.abs(S.missT / 0.18 - 0.5) * 2) * 90;
      ctx.strokeStyle = 'rgba(234,246,255,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(b.x, b.y - 6); ctx.lineTo(b.x + Math.cos(S.missA) * r, b.y - 6 + Math.sin(S.missA) * r); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  function drawTarget(ctx) {
    var b = S.b;
    if (b.att || S.phase === 'dead') { S.lastTarget = -1; return; }
    var ti = targetFor(b.x, b.y);
    S.lastTarget = ti;
    if (ti < 0) return;
    var p = hookNow(S.hooks[ti]), t = S.time;
    ctx.save();
    ctx.strokeStyle = 'rgba(234,246,255,0.32)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 7]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(b.x, b.y - 6); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
    var r = 15 + Math.sin(t * 8) * 2;
    ctx.strokeStyle = COL.white; ctx.lineWidth = 2;
    for (var q = 0; q < 4; q++) { var a = q * Math.PI / 2 + t * 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, r, a - 0.35, a + 0.35); ctx.stroke(); }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(ctx);
    ctx.save();
    ctx.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
    drawLedge(ctx);
    for (var i = 0; i < S.hooks.length; i++) { var hk = S.hooks[i]; if (hk.x > S.cam.x - 60 && hk.x < S.cam.x + W + 60) drawHook(ctx, hk); }
    for (var j = 0; j < S.rings.length; j++) { var rg = S.rings[j]; if (rg.x > S.cam.x - 60 && rg.x < S.cam.x + W + 60) drawRing(ctx, rg); }
    drawTarget(ctx);
    drawRope(ctx);
    drawPlayer(ctx);
    drawVoid(ctx);
    ctx.restore();
    ctx.save(); ctx.translate(0, -S.cam.y); drawAbyss(ctx); ctx.restore();
    // the fx layer draws in world space: shift it for this frame
    ctx.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
  }

  function drawTop(g, ctx) {
    if (!S) return;
    ctx.translate(Math.round(S.cam.x), Math.round(S.cam.y));
    var b = S.b, t = S.time;
    // distance
    ctx.save();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.font = '800 30px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(S.meters + ' m', W / 2, 34);
    ctx.restore();
    TA.text(ctx, S.meters + ' m', W / 2, 34, 30, COL.white);
    var m = mult();
    if (S.chain > 0) TA.text(ctx, 'STYLE x' + m + '  ·  ' + S.chain + ' flight' + (S.chain > 1 ? 's' : ''), W / 2, 60, 12, m > 1 ? COL.gold : '#b9c6ea', 'center', '700');
    if (S.flying && S.airT > 0.6 && S.phase !== 'dead') TA.text(ctx, S.airT.toFixed(1) + ' s', W / 2, 80, 13, COL.cyan, 'center', '700');
    // off the top of the screen
    var sy = b.y - S.cam.y;
    if (sy < 8 && S.phase !== 'dead') {
      var sx = C(b.x - S.cam.x, 14, W - 14);
      ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.moveTo(sx, 6); ctx.lineTo(sx - 7, 16); ctx.lineTo(sx + 7, 16); ctx.closePath(); ctx.fill();
    }
    // collapse warning
    if (S.voidOn && S.phase !== 'dead') {
      var gap = b.x - S.voidX;
      if (gap < 230) {
        var a = C(1 - gap / 230, 0, 1) * (0.55 + 0.45 * Math.abs(Math.sin(t * 8)));
        var gr = ctx.createLinearGradient(0, 0, 70, 0);
        gr.addColorStop(0, 'rgba(244,114,182,' + (0.5 * a) + ')'); gr.addColorStop(1, 'rgba(244,114,182,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, 70, H);
        TA.text(ctx, 'COLLAPSE!', 46, H / 2, 12, 'rgba(244,114,182,' + Math.max(0.3, a) + ')', 'center', '800');
        TA.text(ctx, 'keep moving →', 46, H / 2 + 16, 10, 'rgba(234,246,255,' + Math.max(0.3, a) * 0.8 + ')', 'center', '700');
      }
    }
    // tips
    if (g.state() === 'play' || g.state() === 'paused') {
      var tip = '';
      if (S.phase === 'ledge') tip = 'HOLD to fire your rope';
      else if (S.tip === 1 && b.att) tip = 'LET GO to fly';
      else if (S.tip === 2 && !b.att) tip = 'HOLD again to catch the next hook';
      else if (S.tip === 2 && b.att) S.tip = 3;
      if (tip) {
        var bob = Math.sin(t * 5) * 3;
        ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, W / 2 - 132, H - 150 + bob, 264, 36, 18); ctx.fill();
        ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
        TA.text(ctx, tip, W / 2, H - 132 + bob, 15, COL.white, 'center', '800');
      }
    }
    if (S.bannerT > 0) {
      ctx.globalAlpha = C(S.bannerT / 0.3, 0, 1);
      TA.text(ctx, S.banner, W / 2, 130, 24 + Math.max(0, S.bannerT - 0.8) * 20, COL.gold);
      ctx.globalAlpha = 1;
    }
  }

  function idle(g, dt) {
    if (!S) return;
    S.time += dt;
    for (var i = 0; i < S.hooks.length; i++) if (S.hooks[i].pulse > 0) S.hooks[i].pulse -= dt * 3;
    if (S.phase === 'dead') { S.deathT += dt; if (S.deathBy === 'fall') { S.b.vy += G * 0.2 * dt; S.b.y += S.b.vy * dt * 0.2; } }
  }

  /* ---------- input ---------- */
  var HOLD_KEYS = /^(Space|ArrowUp|ArrowRight|KeyW|KeyD|KeyX|KeyZ|KeyJ|KeyK|ShiftLeft|ShiftRight)$/;
  if (/[?&]debug\b/.test(location.search)) window.__ropeSwing = {
    S: function () { return S; },
    K: { RB_MUL: RB_MUL, RB_ADD: RB_ADD, RING_R: RING_R, VMAX: VMAX, W: W, H: H, G: G, GRAB: GRAB, STEP: STEP, FLOOR: FLOOR, LMIN: LMIN, LMAX: LMAX, NEED: NEED, M: M },
    phys: phys, attachBody: attachBody, sweetRelease: sweetRelease, canGrab: canGrab, hookPos: hookPos, targetFor: function (x, y) { return targetFor(x, y); },
    gen: function (toX) { while (S.hooks[S.hooks.length - 1].x < toX) genHook(); },
    reachCheck: reachCheck, releaseWindow: releaseWindow, voidSpeed: voidSpeed, diffAt: diffAt, VOID_GAP: VOID_GAP
  };
  TA.run({
    slug: 'rope-swing', width: W, height: H, maxScale: 1.25,
    coachAt: 0.13,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new canyon every run. It gets wider, wilder and faster the further you swing.' },
      { id: 'daily', label: "Today's run", hint: 'One fixed canyon for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update, draw: draw, drawTop: drawTop, idle: idle,
    down: function (g) { S.ptrHold = true; },
    up: function (g) { S.ptrHold = false; },
    key: function (g, k) { if (HOLD_KEYS.test(k)) S.keyHold[k] = true; },
    keyup: function (g, k) { if (S.keyHold[k]) S.keyHold[k] = false; },
    onResume: function (g) {
      // re-read what is still held: a finger or key let go during the pause lets go of the rope
      S.ptrHold = !!g.ptr.down; S.keyHold = {};
      for (var k in g.keys) if (g.keys[k] && HOLD_KEYS.test(k)) S.keyHold[k] = true;
    }
  });
})();
