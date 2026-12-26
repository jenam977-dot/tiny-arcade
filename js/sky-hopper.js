/* Sky Hopper: an endless upward jumper. A little paper lantern spirit bounces
   on its own; the player only steers left and right. The screen wraps
   sideways. Every generated platform is checked with a physics simulation
   (the same step function the game uses) before it is placed, so the next
   platform is always reachable. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var DEBUG = /[?&]debug\b/.test(location.search);

  /* ---------- physics constants (shared by the game and the reach simulation) ---------- */
  var PH = {
    G: 1300,          // gravity, px/s^2 (altitude grows upward)
    V: 650,           // bounce speed: apex about 162 px
    VS: 1100,         // spring speed: apex about 465 px
    VX: 310,          // top steering speed
    ACC: 10,          // steering response
    DT: 1 / 120,      // fixed physics step
    GLIDE_FALL: 70,   // max fall speed while gliding
    FOOT: 8,          // landing half width of the lantern's base
    CAM_FRAC: 0.40,   // camera keeps the lantern this far up from the bottom
    DEATH: 34,        // how far below the screen edge the lantern may sink
    SAFE: 50          // a platform must be this far above the bottom to count as a landing
  };
  var K_ACC = 1 - Math.exp(-PH.ACC * PH.DT), K_WIND = 1 - Math.exp(-6 * PH.DT);
  var K_GLIDE = 1 - Math.exp(-10 * PH.DT), K_CAM = 1 - Math.exp(-7 * PH.DT);
  var START_Y = 60, UNIT = 5;   // 1 height point = 5 px of climb
  var REGROW = 4;              // seconds before a crumbled or faded platform comes back

  var COL = {
    normal: '#5ef2d6', move: '#b08bff', crumble: '#ffb347', cloud: '#e6f4ff', spring: '#ff4fa3',
    ember: '#ffc94a', glide: '#9fe8ff', spark: '#ffe14d', wind: '#8fc8ff', flame: '#ff9a3d'
  };
  var SKIES = [
    { name: 'Dusk', banner: 'DUSK', top: [22, 18, 54], mid: [62, 30, 78], bot: [148, 64, 82], stars: 0.25, dusk: 1, night: 0, aur: 0, space: 0, neb: 0, gold: 0, accent: '#ffb347' },
    { name: 'Night', banner: 'NIGHT SKY', top: [5, 8, 24], mid: [11, 18, 52], bot: [26, 34, 82], stars: 1, dusk: 0, night: 1, aur: 0, space: 0, neb: 0, gold: 0, accent: '#9fc4ff' },
    { name: 'Aurora', banner: 'AURORA', top: [3, 13, 24], mid: [7, 30, 46], bot: [12, 44, 58], stars: 0.9, dusk: 0, night: 0.3, aur: 1, space: 0, neb: 0, gold: 0, accent: '#5dffb0' },
    { name: 'Space', banner: 'OUTER SPACE', top: [2, 2, 9], mid: [6, 6, 20], bot: [13, 11, 34], stars: 1.4, dusk: 0, night: 0, aur: 0, space: 1, neb: 0, gold: 0, accent: '#c9b8ff' },
    { name: 'Nebula', banner: 'NEBULA', top: [9, 3, 22], mid: [28, 9, 48], bot: [40, 14, 58], stars: 1.1, dusk: 0, night: 0, aur: 0, space: 0.5, neb: 1, gold: 0, accent: '#ff7ad9' },
    { name: 'Starlight', banner: 'STARLIGHT', top: [0, 0, 2], mid: [5, 4, 14], bot: [12, 10, 26], stars: 1.7, dusk: 0, night: 0, aur: 0.25, space: 0.7, neb: 0.3, gold: 1, accent: '#ffe27a' }
  ];
  var BOUNCE_TUNE = [0, 2, 4, 2, 5, 4, 7, 5, 4, 2, 4, 5];

  /* ---------- the climb: six named stages, then the stars ----------
     Each stage brings one new thing, introduced on its own. Dusk is the warm-up:
     wide ledges, short hops, and a fall is caught for free. */
  var STAGES = [
    { h: 0, name: 'Dusk', intro: 'Wide ledges, falls are caught free' },
    { h: 400, name: 'Night', intro: 'New: sliding ledges' },
    { h: 1000, name: 'Aurora', intro: 'New: ledges that crumble' },
    { h: 1700, name: 'Outer Space', intro: 'New: solar wind and cloud puffs' },
    { h: 2500, name: 'Nebula', intro: 'New: storm sparks, dodge them' },
    { h: 3400, name: 'Starlight', intro: 'Last stage, the stars are close' }
  ];
  var STARS_H = 4400;                         // the ending: the lantern joins the stars
  var DS = [0, 0.16, 0.34, 0.52, 0.7, 0.86, 1]; // difficulty at the start of each stage
  var FLAMES = 3, EMBERS_PER_FLAME = 30;
  function stageAt(h) { var s = 0; for (var i = 1; i < STAGES.length; i++) if (h >= STAGES[i].h) s = i; return s; }
  function stageEnd(s) { return s + 1 < STAGES.length ? STAGES[s + 1].h : STARS_H; }
  function diffAt(h) {
    if (h >= STARS_H) return 1;
    var s = stageAt(h), f = (h - STAGES[s].h) / (stageEnd(s) - STAGES[s].h);
    return DS[s] + (DS[s + 1] - DS[s]) * 0.4 * f;
  }

  /* ---------- small helpers ---------- */
  function wrapX(x) { return ((x % W) + W) % W; }
  function wrapDx(d) { return ((d % W) + W * 1.5) % W - W / 2; }
  function xAt(pl, t) { return pl.type === 'move' ? pl.cx + pl.amp * Math.sin(pl.ph + pl.om * t) : pl.cx; }
  function sy(alt) { return H - (alt - S.camY); }
  function heightOf(alt) { return Math.max(0, Math.floor((alt - START_Y) / UNIT)); }
  function smooth(t) { t = C(t, 0, 1); return t * t * (3 - 2 * t); }

  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  var S; // run state (world + player)

  /* ---------- shared physics ---------- */
  function windAt(y) {
    var z = S.winds;
    for (var i = 0; i < z.length; i++) if (y >= z[i].y0 && y <= z[i].y1) return z[i].f;
    return 0;
  }
  function windNear(y) {
    var z = S.winds;
    for (var i = 0; i < z.length; i++) if (z[i].y1 >= y - 20 && z[i].y0 <= y + 180) return z[i].f;
    return 0;
  }
  /* one fixed step of the lantern body: {x, y, vx, vy, wv} */
  function stepBody(b, steer, glide) {
    var dt = PH.DT;
    b.wv += (windAt(b.y) - b.wv) * K_WIND;
    b.vx += (steer * PH.VX - b.vx) * K_ACC;
    b.vy -= PH.G * dt;
    if (glide && b.vy < -PH.GLIDE_FALL) b.vy += (-PH.GLIDE_FALL - b.vy) * K_GLIDE;
    b.x = wrapX(b.x + (b.vx + b.wv) * dt);
    b.y += b.vy * dt;
  }
  function camStep(cam, b) {
    var lead = b.vy > 0 ? Math.min(50, b.vy * 0.08) : 0;
    var tgt = b.y + lead - H * PH.CAM_FRAC;
    if (tgt > cam) cam += (tgt - cam) * K_CAM;
    return cam;
  }

  /* ---------- reachability simulation ---------- */
  /* Steering used by the proof: aim for where the target will be when the
     lantern comes back down to its height, going the faster way round. */
  function aimSteer(b, next, t) {
    var disc = b.vy * b.vy + 2 * PH.G * (b.y - next.y);
    if (disc < 0) return 0;
    var tr = (b.vy + Math.sqrt(disc)) / PH.G;
    var d = wrapDx(xAt(next, t + tr) - b.x), wv = b.wv, wl = windAt(b.y);
    var d2 = d > 0 ? d - W : d + W;
    var t1 = Math.abs(d) / Math.max(20, PH.VX + (d > 0 ? wl : -wl));
    var t2 = Math.abs(d2) / Math.max(20, PH.VX + (d2 > 0 ? wl : -wl));
    var pick = t2 < t1 * 0.8 ? d2 : d;
    if (b.dir && (pick > 0 ? 1 : -1) !== b.dir) {
      // stay with the way we already chose unless the other way is much quicker
      var keep = (d > 0 ? 1 : -1) === b.dir ? d : d2, tk = keep === d ? t1 : t2, tp = keep === d ? t2 : t1;
      if (tp > tk * 0.6 && Math.abs(keep) > 30) pick = keep;
    }
    d = pick;
    if (Math.abs(d) > 30) b.dir = d > 0 ? 1 : -1;
    var need = d / Math.max(0.04, tr) - wv;
    return C(need / PH.VX * 1.2, -1, 1);
  }
  function simOne(prev, next, t0, off, vx0, wv0, spring, margin) {
    var b = { x: wrapX(xAt(prev, t0) + off), y: prev.y, vx: vx0, vy: spring ? PH.VS : PH.V, wv: wv0, dir: 0 };
    var cam = prev.y - PH.SAFE, t = t0;
    var steer = 0;
    for (var i = 0; i < 400; i++) {
      if (i % 3 === 0) steer = aimSteer(b, next, t);
      var py = b.y;
      stepBody(b, steer, false);
      t += PH.DT;
      cam = camStep(cam, b);
      if (b.y < cam - PH.DEATH) return false;
      if (b.vy <= 0 && py >= next.y && b.y < next.y) {
        return Math.abs(wrapDx(b.x - xAt(next, t))) < next.w / 2 + PH.FOOT - 3 - (margin || 0) && next.y >= cam + PH.SAFE + (margin || 0);
      }
      if (b.vy < 0 && b.y < next.y) return false;
    }
    return false;
  }
  /* Is `next` reachable from `prev` from every takeoff point, with any starting
     sideways speed, at any phase of moving platforms? (dense = test mode) */
  function reach(prev, next, dense) {
    var spring = !!prev.spring;
    var hw = spring ? prev.spring.w / 2 - 3 : Math.min(prev.w / 2 - 3, W / 2);
    var c0 = spring ? prev.spring.off : 0;
    var moving = prev.type === 'move' || next.type === 'move';
    var fr = dense || !moving ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1];
    var nt = moving ? (dense ? 16 : 12) : 1, margin = dense ? 0 : moving ? 14 : 8;
    var om = Math.min(prev.type === 'move' ? prev.om : 99, next.type === 'move' ? next.om : 99);
    var per = moving ? Math.PI * 2 / om : 0;
    var w0 = windAt(prev.y), w1 = windNear(prev.y), wvs = w1 !== w0 ? [w0, w1] : [w0];
    if (wvs.indexOf(0) < 0) wvs.push(0);
    for (var k = 0; k < nt; k++) {
      var t0 = per * k / nt + 0.37;
      for (var a = 0; a < fr.length; a++) {
        for (var v = 0; v < fr.length; v++) {
          for (var q = 0; q < wvs.length; q++) {
            if (!simOne(prev, next, t0, c0 + fr[a] * hw, fr[v] * PH.VX, wvs[q], spring, margin)) return false;
          }
        }
      }
    }
    return true;
  }

  /* ---------- world generation (uses only S.rng, so Today's climb is the same for everyone) ---------- */
  function makePlat(type, cx, y, w) {
    return { type: type, cx: cx, x: cx, y: y, w: w, amp: 0, om: 1, ph: 0, spring: null, dead: false, fade: 0, hitT: 0, crackT: 0, regrow: 0, popT: 0, path: false };
  }
  function placeX(pl, x) {
    var m = pl.w / 2 + 4 + (pl.type === 'move' ? pl.amp : 0);
    pl.cx = C(wrapX(x), m, W - m); pl.x = xAt(pl, S.time);
  }
  function newWorld(rng) {
    S.rng = rng;
    S.plats = []; S.embers = []; S.sparks = []; S.glides = []; S.winds = []; S.debris = [];
    var ground = makePlat('ground', W / 2, START_Y, W * 3);
    ground.path = true;
    S.plats.push(ground);
    S.lastPath = ground; S.genTop = START_Y;
    S.windTop = START_Y + STAGES[3].h * UNIT; S.nextGlide = START_Y + 2600; S.lastSparkY = 0;
    S.springLeft = 0; S.stepN = 0; S.genFails = 0; S.genTries = 0;
  }
  function ensureWind(upto) {
    var r = S.rng;
    while (S.windTop < upto) {
      var h = heightOf(S.windTop), d = C((diffAt(h) - DS[3]) / (1 - DS[3]), 0, 1);
      var hg = r.range(150, 230);
      S.winds.push({ y0: S.windTop, y1: S.windTop + hg, f: (r() < 0.5 ? -1 : 1) * r.range(55, 60 + 40 * d) });
      S.windTop += hg + r.range(800, 1700 - 500 * d);
    }
  }
  function nearWind(y) {
    for (var i = 0; i < S.winds.length; i++) if (y > S.winds[i].y0 - 190 && y < S.winds[i].y1 + 70) return true;
    return false;
  }
  function pickType(r, h, d) {
    var s = stageAt(h);
    var wN = 1, wM = s >= 1 ? 0.18 + 0.42 * d : 0, wC = s >= 2 ? 0.12 + 0.3 * d : 0, wL = s >= 3 ? 0.1 + 0.25 * d : 0;
    var x = r() * (wN + wM + wC + wL);
    if ((x -= wN) < 0) return 'normal';
    if ((x -= wM) < 0) return 'move';
    if ((x -= wC) < 0) return 'crumble';
    return 'cloud';
  }
  function genStep() {
    var r = S.rng, prev = S.lastPath, h = heightOf(prev.y), d = diffAt(h);
    var stg = stageAt(h), duskF = C(h / STAGES[1].h, 0, 1), dusk = stg === 0;
    ensureWind(prev.y + 1000);
    var spring = !!prev.spring;
    var lo, hi;
    if (spring) { lo = 275; hi = 345 + 25 * d; }
    else if (dusk) { lo = 46 + 6 * duskF; hi = 64 + 18 * duskF; }   // Dusk: short, gentle hops
    else { lo = 50 + 45 * d; hi = 84 + 44 * d; if (h > 1500) lo += 6; }
    if (S.stepN < 4) { lo = 50; hi = 66; }
    var gap = r.range(lo, hi);
    var type = S.stepN < 3 ? 'normal' : pickType(r, h, d);
    var willSpring = false;
    if (S.springLeft > 0) { willSpring = true; S.springLeft--; }
    else if (h > 150 && S.stepN > 5 && r() < (dusk ? 0.07 : 0.055 + 0.05 * d)) {
      willSpring = true;
      S.springLeft = (h > 800 && r() < 0.4) ? r.int(1, 2) : 0;
    }
    if (willSpring && (type === 'crumble' || type === 'cloud')) type = 'normal';
    if (type === 'move' && nearWind(prev.y + gap)) type = 'normal'; // no sliding platforms around wind bands
    var w = Math.round((dusk ? 104 - 22 * duskF : 78 - 22 * d) + r.range(-5, 5));
    if (type === 'cloud') w += 6;
    var cand = makePlat(type, 0, prev.y + gap, w);
    cand.path = true;
    if (type === 'move') { cand.amp = r.range(28, 55 + 55 * d); cand.om = Math.min(r.range(0.9, 1.35 + 1.0 * d), (95 + 55 * d) / cand.amp); cand.ph = r() * 6.283; if (prev.type === 'move') { cand.om = prev.om; cand.amp = Math.min(cand.amp, (95 + 55 * d) / cand.om); } }
    var maxdx = dusk ? 55 + 25 * duskF : 70 + 120 * d;
    var x = prev.cx + r.range(-maxdx, maxdx);
    placeX(cand, x);
    if (willSpring) cand.spring = { off: r.range(-(w / 2 - 15), w / 2 - 15), w: 26, t: 0 };
    // verify, pulling the candidate in until the simulation lands it
    var ok = reach(prev, cand, false), tries = 0;
    while (!ok && tries < 8) {
      tries++;
      gap = spring ? TA.lerp(gap, 305, 0.4) : TA.lerp(gap, 55, 0.35);
      cand.y = prev.y + gap;
      if (cand.type === 'move') cand.amp *= 0.6;
      placeX(cand, prev.cx + wrapDx(cand.cx - prev.cx) * 0.6);
      ok = reach(prev, cand, false);
    }
    if (!ok) { // last resort: a plain platform close above
      cand.type = cand.type === 'move' ? 'normal' : cand.type; cand.amp = 0;
      cand.y = prev.y + (spring ? 300 : 55);
      placeX(cand, prev.cx + (prev.spring ? prev.spring.off : 0));
      ok = reach(prev, cand, false);
      if (!ok) S.genFails++;
    }
    S.genTries += tries;
    S.plats.push(cand);
    if (S.genLog) S.genLog.push({ prev: prev, next: cand, ok: ok, tries: tries });

    // decoy platforms in normal gaps (never inside a spring gap)
    if (!spring && gap > 62 && S.stepN > 2 && r() < 0.6 - 0.35 * d) {
      var dy = gap * r.range(0.35, 0.65);
      var dtp = 'normal', rr = r();
      if (stg >= 2 && rr < 0.4) dtp = 'crumble'; else if (stg >= 3 && rr < 0.7) dtp = 'cloud';
      var dec = makePlat(dtp, 0, prev.y + dy, Math.round(w * 0.9));
      var tryX = r() * W, good = false;
      for (var k = 0; k < 6 && !good; k++) {
        placeX(dec, tryX);
        good = Math.abs(wrapDx(dec.cx - prev.cx)) > (dec.w + prev.w) / 2 + 12 && Math.abs(wrapDx(dec.cx - cand.cx)) > (dec.w + cand.w) / 2 + 12;
        tryX += 67;
      }
      if (good && reach(dec, cand, false)) {
        S.plats.push(dec);
        if (S.genLog) S.genLog.push({ prev: dec, next: cand, ok: true, decoy: true });
      }
    }

    // embers
    var e, n, i2;
    if (spring) {
      n = 6 + Math.floor((gap - 260) / 45);
      var bx = prev.cx + prev.spring.off;
      for (i2 = 0; i2 < n; i2++) {
        e = { x: wrapX(bx + Math.sin(i2 * 0.9) * 16), y: prev.y + 60 + (gap - 40) * i2 / n, got: false, ph: i2 * 0.5 };
        S.embers.push(e);
      }
    } else if (S.stepN > 1 && r() < 0.3 + 0.1 * d) {
      var ddx = wrapDx(cand.cx - prev.cx), lift = r.range(50, 90);
      for (i2 = 1; i2 <= 5; i2++) {
        var s = i2 / 6;
        S.embers.push({ x: wrapX(prev.cx + ddx * s), y: prev.y + gap * s + Math.sin(s * Math.PI) * lift + 22, got: false, ph: i2 * 0.6 });
      }
    } else if (S.stepN > 3 && r() < 0.22) {
      var ax = r() * W, ay = prev.y + gap * 0.5 + 30, rad = r.range(34, 46);
      for (i2 = 0; i2 < 5; i2++) {
        var an = Math.PI * (0.1 + 0.8 * i2 / 4);
        S.embers.push({ x: wrapX(ax + Math.cos(an) * rad), y: ay + Math.sin(an) * rad, got: false, ph: i2 * 0.6 });
      }
    }

    // glide wisp, rare
    if (!spring && prev.y > S.nextGlide) {
      S.glides.push({ x: wrapX(cand.cx + r.range(-70, 70)), y: prev.y + gap * 0.5 + 24, got: false, ph: 0 });
      S.nextGlide += r.range(4500, 7000);
    }

    // drifting storm sparks
    if (stg >= 4 && !spring && gap >= 90 && cand.y - S.lastSparkY > 480 - 160 * d && r() < 0.22 + 0.28 * d) {
      var spY = prev.y + gap * 0.5 + r.range(-6, 6);
      S.sparks.push({ x: r() * W, y: spY, yy: spY, vx: (r() < 0.5 ? -1 : 1) * r.range(26, 36 + 34 * d), ph: r() * 6.283, dead: false });
      S.lastSparkY = spY;
    }

    S.lastPath = cand; S.genTop = cand.y; S.stepN++;
  }
  function genUpTo(alt, maxSteps) { var n = 0; while (S.genTop < alt && n < (maxSteps || 60)) { genStep(); n++; } }

  /* ---------- run ---------- */
  function bestAltKey(g) { return 'tinyarcade_sky-hopper_alt_' + (g.mode === 'daily' ? 'daily_' + TA.todaySeed() : g.mode); }

  function newRun(g) {
    S = {
      p: { x: W / 2, y: START_Y, vx: 0, vy: PH.V * 0.7, wv: 0 },
      camY: 0, time: 0, acc: 0, steer: 0, phase: 'play', deadT: 0,
      maxAlt: START_Y, height: 0, emberCount: 0, emberPts: 0, chain: 0, bestChain: 0, chainPop: 0,
      springChain: 0, glideT: 0, stunT: 0, zapT: 0, def: 0, defV: 0, tilt: 0, blinkT: 2, smileT: 0,
      banner: null, stageShown: 0, noteI: 0, bounces: 0, trail: [], trailT: 0,
      bestAlt0: 0, passedBest: false, lastScore: -1, lastH: -1, danger: 0, windSnd: 0, windWas: 0,
      shoot: [], bgl: [], stars: [], clouds: [], zaps: 0, clock: 0, overSent: false,
      flames: FLAMES, catches: 0, freeCatches: 0, rescue: null, graceT: 0, lastPl: null, flameGainT: 0,
      stage: 0, won: false, wonT: 0, finishT: 0, bonus: 0, seen: {}, callouts: [], nextFlameAt: EMBERS_PER_FLAME
    };
    newWorld(g.rng);
    S.bestAlt0 = TA.store.get(bestAltKey(g), 0) || 0;
    var i;
    for (i = 0; i < 120; i++) S.stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() < 0.12 ? 1.8 : 1 + Math.random() * 0.6, tw: Math.random() * 6.28, par: 0.02 + Math.random() * 0.05 });
    for (i = 0; i < 7; i++) S.bgl.push({ x: Math.random() * W, y: Math.random() * H, sp: 8 + Math.random() * 14, sz: 0.5 + Math.random() * 0.6, ph: Math.random() * 6.28 });
    for (i = 0; i < 6; i++) S.clouds.push({ x: Math.random() * W, y: Math.random() * (H + 200), w: 90 + Math.random() * 120 });
    genUpTo(S.camY + H + 700);
    g.stat('height', 0);
  }

  // after Starlight the later skies come round again, so long climbs keep changing colour
  function skyIdx(i) { return i < SKIES.length ? i : 2 + ((i - SKIES.length) % (SKIES.length - 2)); }
  function currentSky(h) {
    var i, f;
    if (h < STARS_H) { i = stageAt(h); f = (h - STAGES[i].h) / (stageEnd(i) - STAGES[i].h); }
    else { var e = (h - STARS_H) / 1000; i = STAGES.length - 1 + Math.floor(e); f = e - Math.floor(e); }
    var k = smooth((f - 0.86) / 0.14);
    var a = SKIES[skyIdx(i)], b = SKIES[skyIdx(i + 1)];
    return { a: a, b: b, k: k, name: (k > 0.5 ? b : a).name };
  }
  function mix(a, b, k, key) { return a[key] + (b[key] - a[key]) * k; }
  function mixRGB(a, b, k) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k) + ')'; }

  /* ---------- sounds ---------- */
  function sndBounce(pl) {
    S.noteI = (S.noteI + 1) % BOUNCE_TUNE.length;
    var f = TA.note(BOUNCE_TUNE[S.noteI], 294);
    TA.tone({ f: f, f2: f * 1.5, d: 0.11, type: 'triangle', v: 0.13 });
    if (pl.type === 'crumble') { TA.tone({ noise: true, f: 1400, f2: 180, d: 0.22, v: 0.17 }); TA.tone({ f: 150, f2: 70, d: 0.16, type: 'square', v: 0.07 }); }
    else if (pl.type === 'cloud') TA.tone({ noise: true, f: 500, f2: 2200, d: 0.25, v: 0.09, hp: true });
    else TA.tone({ noise: true, f: 700, f2: 160, d: 0.05, v: 0.06 });
  }
  function sndSpring(n) {
    var f = TA.note(Math.min(13, (n - 1) * 2), 220);
    TA.tone({ f: f, f2: f * 3.2, d: 0.28, type: 'triangle', v: 0.2 });
    TA.tone({ f: f * 2, f2: f * 4, d: 0.18, type: 'square', v: 0.06, at: 0.04 });
  }

  /* ---------- play ---------- */
  function land(g, pl) {
    var p = S.p, x = p.x, y = sy(pl.y);
    if (pl.path) S.lastPl = pl;
    S.onPl = pl;
    var onSpring = pl.spring && Math.abs(wrapDx(p.x - (pl.x + pl.spring.off))) < pl.spring.w / 2 + PH.FOOT;
    if (S.chain >= 3) g.fx.text(C(x, 70, W - 70), y - 64, 'Chain of ' + S.chain + '!', '#ffe27a', 17);
    S.chain = 0;
    pl.hitT = 1;
    if (onSpring) {
      p.vy = PH.VS;
      S.springChain++;
      pl.spring.t = 1;
      sndSpring(S.springChain);
      g.fx.ring(x, y, COL.spring, 46, 0.35);
      g.fx.spray(x, y, COL.spring, 10, -Math.PI / 2, 1.2, 260, 300);
      g.fx.shake(3 + Math.min(5, S.springChain), 0.15);
      g.buzz(12);
      S.def = -0.5; S.defV = 0;
      if (S.springChain >= 2) g.fx.text(C(x, 60, W - 60), y + 24, 'Spring x' + S.springChain, '#ff8cc6', 16 + Math.min(8, S.springChain * 2));
    } else {
      p.vy = PH.V;
      S.springChain = 0;
      sndBounce(pl);
      S.def = -0.36; S.defV = 0;
    }
    S.smileT = 0.5;
    var col = pl.type === 'ground' ? COL.flame : COL[pl.type];
    g.fx.spray(x, y + 2, col, 4, Math.PI, 0.7, 120, 120);
    g.fx.spray(x, y + 2, col, 4, 0, 0.7, 120, 120);
    if (pl.type === 'crumble') {
      pl.dead = true; pl.crackT = 1; pl.regrow = REGROW;
      for (var i = 0; i < 5; i++) {
        S.debris.push({ x: pl.x - pl.w / 2 + (i + 0.5) * pl.w / 5, y: pl.y, vx: (i - 2) * 30 + (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 80, rot: 0, vr: (Math.random() - 0.5) * 8, w: pl.w / 5 - 1, life: 1.1, col: COL.crumble, delay: 0.08 });
      }
      g.fx.shake(2.5, 0.12);
    } else if (pl.type === 'cloud') {
      pl.dead = true; pl.fade = 1; pl.regrow = REGROW;
      g.fx.burst(pl.x, y + 4, '#e6f4ff', 10, 120, 3, 0.5);
    }
    S.bounces++;
  }

  function collectEmber(g, e) {
    e.got = true;
    S.chain++; S.emberCount++; S.chainPop = 1;
    if (S.chain > S.bestChain) S.bestChain = S.chain;
    var pts = 5 * Math.min(S.chain, 8);
    S.emberPts += pts;
    var x = e.x, y = sy(e.y);
    g.fx.burst(x, y, COL.ember, 8, 140, 2.4, 0.4);
    g.fx.text(C(x, 24, W - 24), y - 14, '+' + pts, S.chain >= 5 ? '#ffe27a' : '#fff3d6', 13 + Math.min(9, S.chain));
    g.sfx('coin', Math.min(13, S.chain - 1));
    if (S.chain === 5 || S.chain === 10 || S.chain === 15 || S.chain === 20) { g.sfx('combo', S.chain / 2); g.fx.ring(x, y, '#ffe27a', 40, 0.3); }
    // every 30 embers light a spare flame again (risky ember lines pay back in safety)
    if (S.emberCount >= S.nextFlameAt) {
      S.nextFlameAt += EMBERS_PER_FLAME;
      if (S.flames < FLAMES && !S.won) {
        S.flames++; S.flameGainT = 1;
        g.fx.text(C(x, 50, W - 50), y - 34, '+1 flame', '#ffd27a', 18); g.sfx('power');
      }
    }
  }

  /* ---------- the catch: fireflies carry a falling lantern back to a ledge ---------- */
  function catchTarget() {
    var best = null, i, pl, lo = S.camY + 90, hi = S.camY + H * 0.55;
    for (i = 0; i < S.plats.length; i++) {
      pl = S.plats[i];
      if (!pl.path || pl.dead || pl.type === 'ground' || pl.y < lo) continue;
      if (pl.y > hi && best) continue;
      if (!best || (pl.y < best.y)) best = pl;
    }
    return best;
  }
  function fall(g) {
    var free = S.stage === 0 && !S.won;
    if (!free && S.flames <= 0) { die(g); return; }
    var pl = catchTarget();
    if (!pl) { die(g); return; }
    if (free) S.freeCatches++; else S.flames--;
    S.catches++;
    var p = S.p;
    S.rescue = { t: 0, dur: 1.05, x0: p.x, y0: S.camY - 10, pl: pl, free: free };
    S.chain = 0; S.springChain = 0; S.glideT = 0;
    p.vx = 0; p.vy = 0; p.wv = 0;
    g.fx.flash('#ffe9a8', 0.18); g.fx.shake(4, 0.2); g.buzz([20, 40, 20]);
    TA.tone({ f: 392, f2: 784, d: 0.35, type: 'triangle', v: 0.14 });
    TA.tone({ f: 587, f2: 1175, d: 0.3, type: 'sine', v: 0.08, at: 0.12 });
    var msg = free ? 'Caught! Free in Dusk' : S.flames > 0 ? 'Caught! ' + S.flames + ' flame' + (S.flames > 1 ? 's' : '') + ' left' : 'Caught! Last flame used';
    S.banner = { title: 'CAUGHT', sub: msg, t: 0, dur: 1.5, col: free ? '#a3e635' : '#ffd27a', small: true };
  }
  function rescueStep(g) {
    var r = S.rescue, p = S.p, pl = r.pl;
    r.t += PH.DT;
    var k = C(r.t / r.dur, 0, 1), e = k * k * (3 - 2 * k);
    var tx = pl.x + (pl.spring ? pl.spring.off : 0);
    var dx = wrapDx(tx - r.x0);
    p.x = wrapX(r.x0 + dx * e);
    p.y = r.y0 + (pl.y + 16 - r.y0) * e + Math.sin(k * Math.PI) * 30;
    p.vx = 0; p.vy = 0;
    if (r.t >= r.dur) {
      // set down right on the ledge, so the next bounce always starts from it
      S.rescue = null; S.graceT = 1.8;
      if (pl.dead) { pl.dead = false; pl.regrow = 0; pl.fade = 0; pl.popT = 1; }
      p.x = wrapX(tx); p.y = pl.y;
      land(g, pl);
    }
  }
  function updateStage(g) {
    var h = S.height, p = S.p;
    if (!S.won && h >= STARS_H) { reachStars(g); return; }
    var s = S.won ? STAGES.length + Math.floor((h - STARS_H) / 1000) : stageAt(h);
    if (s <= S.stage) return;
    S.stage = s;
    var title, sub, col;
    if (S.won) { var sk0 = SKIES[skyIdx(s - 1)]; title = 'BEYOND ' + (STARS_H + (s - STAGES.length) * 1000); sub = sk0.name + ' again, keep climbing'; col = sk0.accent; }
    else { var sk = SKIES[s]; title = 'STAGE ' + (s + 1) + ': ' + STAGES[s].name.toUpperCase(); sub = STAGES[s].intro; col = sk.accent; }
    S.banner = { title: title, sub: sub, t: 0, dur: 2.6, col: col };
    g.sfx('win'); g.fx.flash(col, 0.18); g.fx.ring(p.x, sy(p.y) - 14, col, 160, 0.6);
  }
  function reachStars(g) {
    S.won = true; S.wonT = S.time; S.stage = STAGES.length;
    S.bonus = 1000 + 250 * S.flames;
    S.flamesAtStars = S.flames; S.flames = 0;   // spare flames are cashed in: beyond the stars one fall ends it
    S.banner = { title: 'YOU REACHED THE STARS', sub: '+' + S.bonus + ' bonus' + (g.mode === 'daily' ? '' : '. Beyond here one fall ends it'), t: 0, dur: 3.6, col: '#ffe27a' };
    var x = S.p.x, y = sy(S.p.y);
    for (var i = 0; i < 4; i++) g.fx.ring(x, y - 14, ['#ffe27a', '#35d9f2', '#f472b6', '#a3e635'][i], 120 + i * 50, 0.6 + i * 0.15);
    g.fx.burst(x, y, '#ffe27a', 40, 360, 3.2, 0.9); g.fx.burst(x, y, '#ffffff', 24, 260, 2.4, 0.7);
    g.fx.flash('#fff3c0', 0.35); g.fx.shake(6, 0.3); g.buzz([30, 40, 30, 40, 60]);
    g.sfx('win');
    for (var n = 0; n < 6; n++) TA.tone({ f: TA.note([0, 2, 4, 7, 9, 12][n], 392), d: 0.3, type: 'triangle', v: 0.12, at: n * 0.09 });
    if (g.mode === 'daily') S.finishT = 2.6;
  }

  function zap(g, s) {
    var p = S.p;
    s.dead = true;
    p.vy = Math.min(p.vy, -140); p.vx *= 0.3;
    S.stunT = 0.35; S.zapT = 1.1; S.chain = 0; S.springChain = 0; S.zaps++;
    var x = s.x, y = sy(s.yy);
    g.fx.burst(x, y, COL.spark, 24, 300, 2.6, 0.5);
    g.fx.ring(x, y, '#ffffff', 60, 0.3);
    g.fx.flash('#bfe3ff', 0.35); g.fx.shake(9, 0.3); g.fx.hitstop(0.06);
    g.sfx('hurt'); TA.tone({ noise: true, f: 4000, f2: 800, d: 0.25, v: 0.2, hp: true }); g.buzz([20, 30, 40]);
    g.fx.text(C(p.x, 44, W - 44), sy(p.y) - 44, 'Zapped!', '#bfe3ff', 18);
  }

  function die(g) {
    S.phase = 'dead'; S.deadT = 0;
    var x = S.p.x;
    g.fx.spray(x, H - 4, COL.flame, 26, -Math.PI / 2, 0.9, 330, 500);
    g.fx.flash('#3a1030', 0.35);
    g.fx.shake(6, 0.3);
    TA.tone({ f: 520, f2: 90, d: 0.6, type: 'triangle', v: 0.18 });
    g.sfx('whoosh');
    g.buzz(50);
  }

  function fixedStep(g) {
    var p = S.p, i, pl;
    S.time += PH.DT;
    for (i = 0; i < S.plats.length; i++) { pl = S.plats[i]; if (pl.type === 'move') pl.x = xAt(pl, S.time); }
    if (S.glideT > 0) S.glideT -= PH.DT;
    if (S.stunT > 0) S.stunT -= PH.DT;
    if (S.zapT > 0) S.zapT -= PH.DT;
    if (S.graceT > 0) S.graceT -= PH.DT;
    if (S.rescue) { rescueStep(g); return; }
    var py = p.y;
    stepBody(p, S.stunT > 0 ? 0 : S.steer, S.glideT > 0);
    if (p.vy <= 0) {
      var best = null;
      for (i = 0; i < S.plats.length; i++) {
        pl = S.plats[i];
        if (pl.dead || py < pl.y || p.y >= pl.y) continue;
        if (Math.abs(wrapDx(p.x - pl.x)) < pl.w / 2 + PH.FOOT && (!best || pl.y > best.y)) best = pl;
      }
      if (best) { p.y = best.y; land(g, best); }
    }
    var cy = p.y + 14;
    for (i = 0; i < S.embers.length; i++) {
      var e = S.embers[i];
      if (e.got) continue;
      var mr = S.glideT > 0 ? 34 : 18;
      if (Math.abs(wrapDx(p.x - e.x)) < mr && Math.abs(cy - e.y) < mr + 2) collectEmber(g, e);
    }
    for (i = 0; i < S.glides.length; i++) {
      var gw = S.glides[i];
      if (!gw.got && Math.abs(wrapDx(p.x - gw.x)) < 24 && Math.abs(cy - gw.y) < 24) {
        gw.got = true; S.glideT = 5;
        g.sfx('power'); g.fx.ring(gw.x, sy(gw.y), COL.glide, 70, 0.45); g.fx.burst(gw.x, sy(gw.y), COL.glide, 20, 220, 2.5);
        S.banner = { title: 'GLIDE', sub: 'Float slowly for a few seconds', t: 0, dur: 1.6, col: COL.glide };
      }
    }
    for (i = 0; i < S.sparks.length; i++) {
      var s = S.sparks[i];
      if (s.dead) continue;
      s.x = wrapX(s.x + s.vx * PH.DT);
      s.yy = s.y + Math.sin(S.time * 2.1 + s.ph) * 9;
      if (S.zapT <= 0 && S.graceT <= 0 && Math.hypot(wrapDx(p.x - s.x), cy - s.yy) < 19) zap(g, s);
    }
    S.camY = camStep(S.camY, p);
    if (p.y > S.maxAlt) S.maxAlt = p.y;
    if (p.y < S.camY - PH.DEATH) fall(g);
  }

  function shiftFx(g, dc) {
    var fx = g.fx, i;
    for (i = 0; i < fx.parts.length; i++) fx.parts[i].y += dc;
    for (i = 0; i < fx.texts.length; i++) fx.texts[i].y += dc;
    for (i = 0; i < fx.rings.length; i++) fx.rings[i].y += dc;
  }

  function readSteer(g) {
    var k = g.keys, s = 0;
    if (k.ArrowLeft || k.KeyA) s -= 1;
    if (k.ArrowRight || k.KeyD) s += 1;
    if (s) { inp.mouse = false; return s; }
    var t = activeTouch();
    if (t) {
      if (t.mode === 'hold') return t.x < W / 2 ? -1 : 1;
      var v = (t.x - t.ax) / TOUCH_R;
      return Math.abs(v) < 0.06 ? 0 : C(v, -1, 1);
    }
    if (inp.mouse) {
      var dx = inp.mouseX - S.p.x;
      return Math.abs(dx) < 3 ? 0 : C(dx / 36, -1, 1);
    }
    return 0;
  }

  /* ---------- first-sight callouts: each new thing gets a label the first time it shows ---------- */
  var CALL = {
    ember: ['EMBERS: CHAIN THEM', '#ffd27a'], spring: ['SPRING: BIG JUMP', '#ff8cc6'], move: ['THIS LEDGE SLIDES', '#c6a8ff'],
    crumble: ['CRUMBLES AFTER ONE BOUNCE', '#ffb347'], cloud: ['PUFFS AWAY AFTER ONE BOUNCE', '#e6f4ff'],
    wind: ['WIND PUSHES YOU SIDEWAYS', '#9fd0ff'], spark: ['SPARK: DODGE IT', '#ffe14d'], glide: ['FEATHER: FLOAT SLOWLY', '#9fe8ff']
  };
  function seeOnce(kind, ref) {
    if (S.seen[kind]) return;
    S.seen[kind] = true;
    S.callouts.push({ kind: kind, ref: ref, t: 0, dur: 2.8 });
    if (S.callouts.length === 1) TA.tone({ f: 880, f2: 1320, d: 0.09, type: 'sine', v: 0.06 });
  }
  function onView(alt) { var y = sy(alt); return y > 80 && y < H * 0.62; }
  function scanCallouts() {
    var i;
    for (i = 0; i < S.plats.length; i++) {
      var pl = S.plats[i];
      if (pl.dead || !onView(pl.y)) continue;
      if (pl.spring) seeOnce('spring', pl);
      if (pl.type === 'move' || pl.type === 'crumble' || pl.type === 'cloud') seeOnce(pl.type, pl);
    }
    for (i = 0; i < S.embers.length; i++) if (!S.embers[i].got && onView(S.embers[i].y) && S.height > 15) { seeOnce('ember', S.embers[i]); break; }
    for (i = 0; i < S.winds.length; i++) if (onView((S.winds[i].y0 + S.winds[i].y1) / 2)) seeOnce('wind', S.winds[i]);
    for (i = 0; i < S.sparks.length; i++) if (!S.sparks[i].dead && onView(S.sparks[i].y)) seeOnce('spark', S.sparks[i]);
    for (i = 0; i < S.glides.length; i++) if (!S.glides[i].got && onView(S.glides[i].y)) seeOnce('glide', S.glides[i]);
  }
  function calloutXY(c) {
    var r = c.ref;
    if (c.kind === 'wind') return { x: W / 2, y: sy((r.y0 + r.y1) / 2) };
    if (c.kind === 'spark') return { x: r.x, y: sy(r.yy) - 14 };
    if (c.kind === 'spring') return { x: r.x + r.spring.off, y: sy(r.y) - 16 };
    if (c.kind === 'ember' || c.kind === 'glide') return { x: r.x, y: sy(r.y) - 14 };
    return { x: r.x, y: sy(r.y) };
  }
  function drawCallout(ctx, c) {
    var q = calloutXY(c), a = C(Math.min(c.t / 0.2, (c.dur - c.t) / 0.4), 0, 1), txt = CALL[c.kind][0], col = CALL[c.kind][1];
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '800 13px system-ui, -apple-system, Segoe UI, sans-serif';
    var w = ctx.measureText(txt).width + 22, h = 24;
    var px = C(q.x, w / 2 + 6, W - w / 2 - 6), py = C(q.y - 34, 74, H - 60);
    ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, px - w / 2, py - h / 2, w, h, 12); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
    var tipX = C(q.x, px - w / 2 + 12, px + w / 2 - 12);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(tipX - 6, py + h / 2); ctx.lineTo(tipX + 6, py + h / 2); ctx.lineTo(tipX, py + h / 2 + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, px, py + 1);
    ctx.restore();
  }

  function fmtT(t) { t = Math.round(t); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); }
  function overInfo(h, prevBest) {
    var msg;
    if (S.won && g0mode() === 'daily') msg = 'You reached the stars in ' + fmtT(S.wonT) + ' with ' + S.flamesAtStars + ' flame' + (S.flamesAtStars === 1 ? '' : 's') + ' to spare.';
    else if (S.won) msg = 'You reached the stars, then climbed on to ' + h + '.';
    else {
      var st = stageAt(h), left = stageEnd(st) - h;
      msg = 'Your lantern climbed to ' + h + ' in stage ' + (st + 1) + ', ' + STAGES[st].name + '.';
      if (h > prevBest && prevBest > 0) msg += ' A new best height!';
      else if (left <= 120) msg += ' Only ' + left + ' short of ' + (st + 1 < STAGES.length ? STAGES[st + 1].name : 'the stars') + '.';
      else if (prevBest > 0 && prevBest - h < 150 && prevBest > h) msg += ' Only ' + (prevBest - h) + ' short of your best height.';
    }
    var stage = S.won ? 'Stars' : (stageAt(h) + 1) + ' of 6';
    return { title: S.won ? 'You reached the stars!' : 'Game Over', message: msg, stats: [['Height', h], ['Stage', stage], ['Embers', S.emberCount], ['Catches', S.catches]], delay: 250 };
  }
  function g0mode() { return TA.current ? TA.current.mode : 'endless'; }

  function update(g, dt) {
    var p = S.p, i;
    animate(g, dt);
    if (S.phase === 'dead') {
      S.deadT += dt;
      if (S.deadT > 0.75 && !S.overSent) {
        S.overSent = true;
        var h = S.height, prevBest = heightOf(S.bestAlt0);
        if (S.maxAlt > S.bestAlt0) TA.store.set(bestAltKey(g), Math.round(S.maxAlt));
        g.over(overInfo(h, prevBest));
      }
      return;
    }
    if (S.finishT > 0) {   // Today's climb ends at the stars
      S.finishT -= dt;
      if (S.finishT <= 0 && !S.overSent) {
        S.overSent = true;
        if (S.maxAlt > S.bestAlt0) TA.store.set(bestAltKey(g), Math.round(S.maxAlt));
        g.over(overInfo(S.height, heightOf(S.bestAlt0)));
        return;
      }
    }
    if (!S.introDone) {
      S.introDone = true;
      S.banner = { title: 'STAGE 1: DUSK', sub: 'Climb to 400. Falls are caught free here', t: 0, dur: 2.6, col: SKIES[0].accent };
    }
    S.steer = readSteer(g);
    var cam0 = S.camY;
    S.acc = Math.min(S.acc + dt, 0.1);
    while (S.acc >= PH.DT) {
      S.acc -= PH.DT;
      fixedStep(g);
      if (S.phase === 'dead') break;
    }
    var dc = S.camY - cam0;
    if (dc) shiftFx(g, dc);
    for (i = 0; i < S.bgl.length; i++) S.bgl[i].y += dc * 0.3;
    for (i = 0; i < S.clouds.length; i++) S.clouds[i].y += dc * 0.22;

    genUpTo(S.camY + H + 700, 1); // one platform per frame at most, far ahead of the screen
    if (S.genTop < S.camY + H + 60) genUpTo(S.camY + H + 60);
    cull();

    // height, score, milestones
    var h = heightOf(S.maxAlt);
    S.height = h;
    if (h !== S.lastH) { S.lastH = h; g.stat('height', h); }
    updateStage(g);
    scanCallouts();
    if (S.callouts.length) {
      var c0 = S.callouts[0], q0 = calloutXY(c0);
      c0.t += dt;
      if ((c0.ref.got || c0.ref.dead || q0.y > H - 40 || q0.y < 30) && c0.t < c0.dur - 0.4) c0.t = c0.dur - 0.4;
      if (c0.t > c0.dur) S.callouts.shift();
    }
    if (S.flameGainT > 0) S.flameGainT -= dt * 1.5;
    var sc = h + S.emberPts + S.bonus;
    if (sc !== S.lastScore) { S.lastScore = sc; g.setScore(sc); }
    if (!S.passedBest && S.bestAlt0 > START_Y + 200 && S.maxAlt > S.bestAlt0) {
      S.passedBest = true;
      S.banner = { title: 'NEW BEST HEIGHT', sub: 'Every bit from here is a record', t: 0, dur: 1.8, col: '#ffe27a' };
      g.sfx('power'); g.fx.ring(p.x, sy(p.y) - 14, '#ffe27a', 120, 0.5);
    }

    // trail of little embers behind the lantern
    S.trailT -= dt;
    if (S.trailT <= 0) {
      S.trailT = S.glideT > 0 ? 0.03 : 0.05;
      var spd = Math.abs(p.vy) + Math.abs(p.vx);
      g.fx.spray(p.x + (Math.random() - 0.5) * 6, sy(p.y) + 2, Math.random() < 0.5 ? '#ffb347' : '#ff7a3d', spd > 500 ? 2 : 1, Math.PI / 2, 1.2, 40 + spd * 0.06, 40);
    }
    S.trail.push({ x: p.x, y: p.y + 13 });
    if (S.trail.length > 12) S.trail.shift();

    // wind whoosh when entering a zone
    var wnow = windAt(p.y);
    if (wnow && !S.windWas) { g.sfx('whoosh'); }
    S.windWas = wnow;

    // danger glow when sinking toward the bottom
    var low = p.y - S.camY;
    S.danger = TA.lerp(S.danger, p.vy < 0 && low < 150 ? 1 - low / 150 : 0, 1 - Math.exp(-8 * dt));
  }

  function animate(g, dt) {
    var p = S.p, i;
    S.clock += dt;
    // squash and stretch: damped spring toward a stretch that follows speed
    var tgt = S.phase === 'dead' ? 0 : C(Math.abs(p.vy) / 2600, 0, 0.22);
    S.defV += (-(S.def - tgt) * 340 - S.defV * 15) * dt;
    S.def += S.defV * dt;
    S.tilt = TA.lerp(S.tilt, C((p.vx + p.wv) / PH.VX, -1.4, 1.4) * 0.16, 1 - Math.exp(-10 * dt));
    if (S.smileT > 0) S.smileT -= dt;
    if (S.chainPop > 0) S.chainPop -= dt * 4;
    S.blinkT -= dt; if (S.blinkT < -0.12) S.blinkT = 1.5 + Math.random() * 3;
    if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.dur) S.banner = null; }
    for (i = 0; i < S.plats.length; i++) {
      var pl = S.plats[i];
      if (pl.hitT > 0) pl.hitT = Math.max(0, pl.hitT - dt * 5);
      if (pl.spring && pl.spring.t > 0) pl.spring.t = Math.max(0, pl.spring.t - dt * 3);
      if (pl.fade > 0) pl.fade = Math.max(0, pl.fade - dt * 2.2);
      if (pl.crackT > 0) pl.crackT = Math.max(0, pl.crackT - dt * 8);
      if (pl.popT > 0) pl.popT = Math.max(0, pl.popT - dt * 3);
      if (pl.dead && pl.regrow > 0) {
        // broken platforms rebuild, so a miss can cost time but never trap you
        pl.regrow -= dt;
        if (pl.regrow <= 0) {
          pl.dead = false; pl.regrow = 0; pl.fade = 0; pl.popT = 1;
          var ry = sy(pl.y);
          if (ry > -20 && ry < H + 20 && g.state() === 'play') {
            g.fx.burst(pl.x, ry + 5, COL[pl.type], 8, 90, 2, 0.4);
            TA.tone({ f: 660, f2: 990, d: 0.08, type: 'sine', v: 0.06 });
          }
        }
      }
    }
    for (i = S.debris.length - 1; i >= 0; i--) {
      var d = S.debris[i];
      if (d.delay > 0) { d.delay -= dt; continue; }
      d.vy -= 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; d.life -= dt;
      if (d.life <= 0) S.debris.splice(i, 1);
    }
    for (i = 0; i < S.bgl.length; i++) {
      var l = S.bgl[i];
      l.y -= l.sp * dt;
      if (l.y < -20 || l.y > H + 40) { l.y = l.y < -20 ? H + 20 + Math.random() * 60 : -10; l.x = Math.random() * W; }
    }
    for (i = 0; i < S.clouds.length; i++) {
      var c = S.clouds[i];
      c.x = wrapX(c.x + 6 * dt);
      if (c.y > H + 140) { c.y -= H + 300; c.x = Math.random() * W; }
    }
    if (Math.random() < dt * 0.25) S.shoot.push({ x: Math.random() * W, y: Math.random() * H * 0.5, vx: (Math.random() < 0.5 ? -1 : 1) * 380, vy: 140, life: 0.7 });
    for (i = S.shoot.length - 1; i >= 0; i--) { var sh = S.shoot[i]; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt; if (sh.life <= 0) S.shoot.splice(i, 1); }
  }

  function cull() {
    var lim = S.camY - 140, i;
    for (i = S.plats.length - 1; i >= 0; i--) {
      var pl = S.plats[i];
      if (pl.y < lim && !(pl.type === 'ground' && S.camY < START_Y + 200)) S.plats.splice(i, 1);
    }
    for (i = S.embers.length - 1; i >= 0; i--) if (S.embers[i].got || S.embers[i].y < lim) S.embers.splice(i, 1);
    for (i = S.glides.length - 1; i >= 0; i--) if (S.glides[i].got || S.glides[i].y < lim) S.glides.splice(i, 1);
    for (i = S.sparks.length - 1; i >= 0; i--) if (S.sparks[i].dead || S.sparks[i].y < lim) S.sparks.splice(i, 1);
    for (i = S.winds.length - 1; i >= 0; i--) if (S.winds[i].y1 < lim) S.winds.splice(i, 1);
  }

  /* start screen: the lantern hops in place on the rooftops */
  function idle(g, dt) {
    if (!S) return;
    animate(g, dt);
    if (g.state() !== 'ready') return;
    var p = S.p;
    p.vy -= PH.G * dt; p.y += p.vy * dt;
    if (p.y < START_Y) { p.y = START_Y; p.vy = PH.V * 0.62; S.def = -0.34; S.defV = 0; S.smileT = 0.4; }
    S.time += dt;
    for (var i = 0; i < S.plats.length; i++) { var pl = S.plats[i]; if (pl.type === 'move') pl.x = xAt(pl, S.time); }
  }

  /* ---------- drawing ---------- */
  function drawSky(g, ctx) {
    var sk = currentSky(heightOf(Math.max(S.maxAlt, S.camY + H * 0.4))), a = sk.a, b = sk.b, k = sk.k, t = S.clock, i;
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, mixRGB(a.top, b.top, k));
    gr.addColorStop(0.55, mixRGB(a.mid, b.mid, k));
    gr.addColorStop(1, mixRGB(a.bot, b.bot, k));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    var dusk = mix(a, b, k, 'dusk'), night = mix(a, b, k, 'night'), aur = mix(a, b, k, 'aur'), space = mix(a, b, k, 'space'), neb = mix(a, b, k, 'neb'), gold = mix(a, b, k, 'gold'), stars = mix(a, b, k, 'stars');
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // sinking sunset glow
    if (dusk > 0.01) {
      var sunY = H + 30 + S.camY * 0.07;
      if (sunY < H + 380) { glow(ctx, W * 0.5, sunY, 420, '#ff7a45', 0.55 * dusk); glow(ctx, W * 0.5, sunY, 200, '#ffd27a', 0.5 * dusk); }
    }
    // nebula clouds
    if (neb > 0.01) {
      var off = S.camY * 0.03;
      glow(ctx, 80, ((140 + off) % (H + 300)) - 100, 230, '#ff4fa3', 0.35 * neb);
      glow(ctx, 330, ((420 + off) % (H + 300)) - 100, 260, '#3ad6ff', 0.28 * neb);
      glow(ctx, 220, ((640 + off) % (H + 300)) - 100, 210, '#a77bff', 0.32 * neb);
    }
    // stars
    if (stars > 0.02) {
      for (i = 0; i < S.stars.length; i++) {
        var s = S.stars[i];
        var yy = ((s.y + S.camY * s.par) % H + H) % H;
        var al = C(stars * (0.45 + 0.4 * Math.sin(t * 2 + s.tw)), 0, 1);
        ctx.globalAlpha = al * (s.s > 1.7 ? 1 : 0.8);
        ctx.fillStyle = gold > 0.3 && s.s > 1.5 ? '#ffe9a8' : '#dfe8ff';
        ctx.fillRect(s.x, yy, s.s, s.s);
        if (s.s > 1.7) { ctx.globalAlpha = al * 0.35; ctx.fillRect(s.x - 2, yy + 0.4, 5.8, 1); ctx.fillRect(s.x + 0.4, yy - 2, 1, 5.8); }
      }
      ctx.globalAlpha = 1;
      // shooting stars
      if (night + space > 0.3) {
        ctx.lineWidth = 1.5; ctx.lineCap = 'round';
        for (i = 0; i < S.shoot.length; i++) {
          var sh = S.shoot[i];
          ctx.strokeStyle = 'rgba(230,240,255,' + (sh.life * 0.9) + ')';
          ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.x - sh.vx * 0.06, sh.y - sh.vy * 0.06); ctx.stroke();
        }
      }
    }
    // aurora ribbons
    if (aur > 0.01) {
      var cols = ['#3dffa8', '#4ff0ff', '#b07bff'];
      for (var r = 0; r < 3; r++) {
        var base = 120 + r * 70 + ((S.camY * 0.04) % 80);
        ctx.strokeStyle = cols[r];
        for (var layer = 0; layer < 3; layer++) {
          ctx.globalAlpha = (0.07 - layer * 0.018) * aur;
          ctx.lineWidth = 34 + layer * 26;
          ctx.beginPath();
          for (var x = -20; x <= W + 20; x += 20) {
            var yy2 = base + Math.sin(x * 0.011 + t * 0.35 + r * 1.7) * 34 + Math.sin(x * 0.027 - t * 0.5 + r) * 12;
            if (x === -20) ctx.moveTo(x, yy2); else ctx.lineTo(x, yy2);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // moon (night) and ringed planet (space)
    if (night > 0.05) {
      var my = 110 + ((S.camY * 0.015) % 40);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 318, my, 70, '#9fc4ff', 0.4 * night); ctx.restore();
      ctx.globalAlpha = night;
      ctx.fillStyle = '#e8eeff'; ctx.beginPath(); ctx.arc(318, my, 17, 0, 6.283); ctx.fill();
      ctx.fillStyle = mixRGB(a.top, b.top, k); ctx.beginPath(); ctx.arc(326, my - 5, 15, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (space > 0.05) {
      var px = 86, pyy = 190 + ((S.camY * 0.02) % 60);
      ctx.save(); ctx.globalAlpha = space;
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, pyy, 80, '#8a6cff', 0.35); ctx.globalCompositeOperation = 'source-over';
      var pg = ctx.createLinearGradient(px - 26, pyy - 26, px + 26, pyy + 26);
      pg.addColorStop(0, '#9a86ff'); pg.addColorStop(1, '#2a1f66');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, pyy, 26, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(220,210,255,0.7)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(px, pyy, 46, 11, -0.35, 0, 6.283); ctx.stroke();
      ctx.restore();
    }
    // soft clouds and far lanterns in the lower skies
    var cloudA = dusk * 0.9 + night * 0.5;
    if (cloudA > 0.02) {
      ctx.fillStyle = dusk > 0.5 ? 'rgba(255,170,190,1)' : 'rgba(150,170,230,1)';
      for (i = 0; i < S.clouds.length; i++) {
        var c = S.clouds[i];
        ctx.globalAlpha = 0.06 * cloudA;
        ctx.beginPath(); ctx.ellipse(c.x, c.y - 100, c.w * 0.5, 12, 0, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.ellipse(c.x + c.w * 0.18, c.y - 108, c.w * 0.3, 10, 0, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    var farA = C(1 - space - neb * 0.6, 0, 1);
    if (farA > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < S.bgl.length; i++) {
        var l = S.bgl[i], lx = l.x + Math.sin(t * 0.6 + l.ph) * 6;
        glow(ctx, lx, l.y, 12 * l.sz + 6, '#ff9a3d', 0.55 * farA);
        ctx.globalAlpha = 0.8 * farA; ctx.fillStyle = '#ffd08a';
        ctx.fillRect(lx - 2.4 * l.sz, l.y - 3.2 * l.sz, 4.8 * l.sz, 6.4 * l.sz);
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }

  function drawVillage(ctx, pl) {
    var y = sy(pl.y);
    if (y > H + 10) return;
    ctx.fillStyle = '#0a0b1e';
    ctx.beginPath(); ctx.moveTo(0, H + 10);
    var roofs = [[0, 10], [38, -6], [70, 8], [104, -14], [150, 4], [178, -8], [222, 10], [258, -12], [300, 2], [338, -6], [372, 8], [400, 0]];
    for (var i = 0; i < roofs.length; i++) {
      var rx = roofs[i][0], ry = y + roofs[i][1];
      ctx.lineTo(rx, ry + 8); ctx.lineTo(rx + 16, ry); ctx.lineTo(rx + 32, ry + 8);
    }
    ctx.lineTo(W, H + 10); ctx.closePath(); ctx.fill();
    // lit windows
    ctx.fillStyle = '#ffcf7a';
    var wins = [[22, 26], [58, 22], [92, 30], [128, 20], [170, 28], [205, 24], [244, 22], [282, 30], [322, 24], [358, 26], [140, 46], [270, 48], [60, 52], [330, 50]];
    for (var j = 0; j < wins.length; j++) { ctx.globalAlpha = 0.55 + 0.25 * ((j * 7) % 3) / 2; ctx.fillRect(wins[j][0], y + wins[j][1], 5, 6); }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,170,90,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, y + 1); ctx.lineTo(W, y + 1); ctx.stroke();
  }

  function slab(ctx, x0, y, w, col, fill) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16; ctx.fillStyle = col;
    TA.rrect(ctx, x0 - 4, y - 4, w + 8, 18, 9); ctx.fill(); ctx.restore();
    ctx.fillStyle = fill || '#0c1430'; TA.rrect(ctx, x0, y, w, 10, 5); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.globalAlpha = 0.6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0 + 6, y + 2.5); ctx.lineTo(x0 + w - 6, y + 2.5); ctx.stroke(); ctx.globalAlpha = 1;
  }

  function drawPlat(ctx, pl, t) {
    if (pl.type === 'ground') { drawVillage(ctx, pl); return; }
    var y = sy(pl.y) + pl.hitT * 4, x0 = pl.x - pl.w / 2, w = pl.w;
    if (y < -30 || y > H + 30) return;
    if (pl.dead && pl.regrow > 0 && !(pl.type === 'cloud' && pl.fade > 0)) {
      var k = 1 - pl.regrow / REGROW;
      if (pl.type === 'crumble' && pl.regrow > REGROW - 0.5) return;
      ctx.save();
      ctx.globalAlpha = 0.18 + 0.3 * k;
      ctx.strokeStyle = COL[pl.type]; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
      TA.rrect(ctx, x0, y, w, 10, 5); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.5; ctx.fillStyle = COL[pl.type];
      ctx.fillRect(x0 + 5, y + 4, (w - 10) * k, 2);
      ctx.restore();
      return;
    }
    if (pl.popT > 0) { ctx.save(); ctx.translate(pl.x, y + 5); var ps = 1 + Math.sin(pl.popT * Math.PI) * 0.18; ctx.scale(ps, ps); ctx.translate(-pl.x, -y - 5); }
    if (pl.type === 'normal') slab(ctx, x0, y, w, COL.normal);
    else if (pl.type === 'move') {
      slab(ctx, x0, y, w, COL.move, '#150f33');
      var dir = Math.cos(pl.ph + pl.om * S.time) >= 0 ? 1 : -1;
      ctx.strokeStyle = COL.move; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
      for (var c = 0; c < 2; c++) {
        var cx = dir > 0 ? x0 + w + 6 + c * 6 : x0 - 6 - c * 6;
        ctx.beginPath(); ctx.moveTo(cx - 3 * dir, y + 1); ctx.lineTo(cx, y + 5); ctx.lineTo(cx - 3 * dir, y + 9); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (pl.type === 'crumble') {
      if (pl.dead) return;
      slab(ctx, x0, y, w, COL.crumble, '#2a1708');
      ctx.strokeStyle = 'rgba(255,179,71,0.75)'; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.3, y + 1); ctx.lineTo(x0 + w * 0.36, y + 5); ctx.lineTo(x0 + w * 0.31, y + 9);
      ctx.moveTo(x0 + w * 0.68, y + 1); ctx.lineTo(x0 + w * 0.62, y + 6); ctx.lineTo(x0 + w * 0.7, y + 9);
      ctx.stroke();
    } else if (pl.type === 'cloud') {
      var a = pl.dead ? pl.fade : 1;
      if (a <= 0) return;
      var rise = pl.dead ? (1 - pl.fade) * 10 : 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, pl.x, y + 4 - rise, w * 0.75, '#9fd0ff', 0.35 * a);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.92 * a; ctx.fillStyle = '#e6f4ff';
      var bob = Math.sin(t * 2 + pl.cx) * 1.2;
      ctx.beginPath();
      ctx.arc(x0 + w * 0.22, y + 6 + bob - rise, 8, 0, 6.283);
      ctx.arc(x0 + w * 0.45, y + 2 + bob - rise, 11, 0, 6.283);
      ctx.arc(x0 + w * 0.7, y + 4 + bob - rise, 9, 0, 6.283);
      ctx.arc(x0 + w * 0.86, y + 7 + bob - rise, 6, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = '#b9d6f5'; ctx.fillRect(x0 + w * 0.15, y + 9 + bob - rise, w * 0.75, 4);
      ctx.restore();
    }
    if (pl.popT > 0) ctx.restore();
    if (pl.spring) {
      var sx = pl.x + pl.spring.off, st = pl.spring.t, hgt = 12 - (st > 0.7 ? (1 - st) * 20 : 0) + (st > 0 && st <= 0.7 ? st * 6 : 0);
      hgt = C(hgt, 5, 16);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, sx, y - hgt, 22, COL.spring, 0.6); ctx.restore();
      ctx.strokeStyle = '#ff8cc6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx - 7, y);
      for (var z = 1; z <= 4; z++) ctx.lineTo(sx + (z % 2 ? 7 : -7), y - hgt * z / 4);
      ctx.stroke();
      ctx.fillStyle = COL.spring; TA.rrect(ctx, sx - 13, y - hgt - 4, 26, 5, 2.5); ctx.fill();
      ctx.fillStyle = '#ffd1e8'; ctx.fillRect(sx - 9, y - hgt - 3, 18, 1.4);
    }
  }

  function drawWind(ctx, z, t) {
    var top = sy(z.y1), bot = sy(z.y0);
    if (bot < -10 || top > H + 10) return;
    var hgt = bot - top, dir = z.f > 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(143,200,255,0.05)'; ctx.fillRect(0, top, W, hgt);
    ctx.strokeStyle = 'rgba(143,200,255,0.14)'; ctx.lineWidth = 1; ctx.setLineDash([6, 10]);
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(W, top); ctx.moveTo(0, bot); ctx.lineTo(W, bot); ctx.stroke(); ctx.setLineDash([]);
    ctx.lineCap = 'round';
    for (var i = 0; i < 14; i++) {
      var ly = top + (i + 0.5) / 14 * hgt, len = 22 + (i * 37) % 30;
      var x = (((i * 131) + t * z.f * 2.4) % (W + 120) + (W + 120)) % (W + 120) - 60;
      ctx.strokeStyle = 'rgba(190,225,255,' + (0.18 + ((i * 7) % 4) * 0.05) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, ly); ctx.lineTo(x - len * dir, ly); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(190,225,255,0.45)'; ctx.lineWidth = 2.2;
    var mid = top + hgt / 2;
    for (var c = 0; c < 3; c++) {
      var cx = (dir > 0 ? 26 : W - 26) + dir * c * 9 + ((t * 18) % 9) * dir;
      ctx.beginPath(); ctx.moveTo(cx - 4 * dir, mid - 6); ctx.lineTo(cx + 2 * dir, mid); ctx.lineTo(cx - 4 * dir, mid + 6); ctx.stroke();
    }
  }

  function drawEmber(ctx, e, t) {
    var y = sy(e.y) + Math.sin(t * 3 + e.ph) * 2.5;
    if (y < -20 || y > H + 20) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, e.x, y, 14, '#ff9a3d', 0.9);
    ctx.restore();
    var fl = 1 + Math.sin(t * 9 + e.ph * 3) * 0.12;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.moveTo(e.x, y - 6 * fl); ctx.quadraticCurveTo(e.x + 4.5, y, e.x, y + 4.5); ctx.quadraticCurveTo(e.x - 4.5, y, e.x, y - 6 * fl); ctx.fill();
    ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.arc(e.x, y + 1, 1.6, 0, 6.283); ctx.fill();
  }

  function drawGlideWisp(ctx, gw, t) {
    var y = sy(gw.y) + Math.sin(t * 2) * 4;
    if (y < -30 || y > H + 30) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, gw.x, y, 34, COL.glide, 0.8);
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 4);
    ctx.strokeStyle = COL.glide; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(gw.x, y, 18 + Math.sin(t * 4) * 2, 0, 6.283); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(gw.x, y); ctx.rotate(Math.sin(t * 1.7) * 0.35 + 0.5);
    ctx.fillStyle = '#effcff';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(9, -3, 0, 12); ctx.quadraticCurveTo(-9, -3, 0, -13); ctx.fill();
    ctx.strokeStyle = '#7fcfe6'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(4, -6); ctx.moveTo(0, 3); ctx.lineTo(-4, -1); ctx.stroke();
    ctx.restore();
  }

  function drawSpark(ctx, s, t) {
    var y = sy(s.yy);
    if (y < -30 || y > H + 30) return;
    for (var copy = -1; copy <= 1; copy++) {
      var x = s.x + copy * W;
      if (x < -30 || x > W + 30) continue;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y, 30, COL.spark, 0.85);
      // motion streaks
      var dir = s.vx > 0 ? 1 : -1;
      for (var k = 1; k <= 3; k++) { ctx.globalAlpha = 0.25 / k; ctx.fillStyle = COL.spark; ctx.beginPath(); ctx.arc(x - dir * k * 9, y, 4 - k * 0.6, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff6b0'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
      for (var i = 0; i < 6; i++) {
        var a = i / 6 * 6.283 + t * 2.5 + Math.random() * 0.3;
        var r1 = 4, r2 = 9 + Math.random() * 3, r3 = 13 + Math.random() * 4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        ctx.lineTo(x + Math.cos(a + 0.35) * r2, y + Math.sin(a + 0.35) * r2);
        ctx.lineTo(x + Math.cos(a - 0.1) * r3, y + Math.sin(a - 0.1) * r3);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  function drawLantern(ctx, x, y, t) {
    var p = S.p, zapped = S.zapT > 0.6 || (S.zapT > 0 && Math.floor(t * 20) % 2 === 0);
    var sx = 1 - S.def * 0.7, syy = 1 + S.def;
    var gl = S.glideT > 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    var flick = 1 + Math.sin(t * 13) * 0.04 + Math.sin(t * 7.3) * 0.03;
    glow(ctx, 0, -14, 52 * flick, zapped ? '#9fd8ff' : COL.flame, 0.75);
    if (gl) glow(ctx, 0, -14, 60, COL.glide, 0.5 + 0.2 * Math.sin(t * 6));
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(S.tilt);
    ctx.scale(sx * 1.12, syy * 1.12);
    // glide wings
    if (gl) {
      var flap = Math.sin(t * 10) * 0.25;
      ctx.fillStyle = 'rgba(220,250,255,0.85)';
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.save(); ctx.translate(sd * 10, -18); ctx.rotate(sd * (0.5 + flap));
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sd * 14, -8, sd * 18, 2); ctx.quadraticCurveTo(sd * 10, 2, 0, 4); ctx.fill();
        ctx.restore();
      }
    }
    // tassel
    var sw = C(-(p.vx + p.wv) / PH.VX, -1, 1) * 4 + Math.sin(t * 5) * 1;
    ctx.strokeStyle = '#ff4f6b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(sw * 0.4, 3, sw, 7); ctx.stroke();
    ctx.fillStyle = '#ff4f6b'; ctx.beginPath(); ctx.arc(sw, 8, 1.8, 0, 6.283); ctx.fill();
    // body
    var gr = ctx.createRadialGradient(0, -15, 1, 0, -15, 15);
    if (zapped) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#bfe8ff'); gr.addColorStop(1, '#5aa8e6'); }
    else { gr.addColorStop(0, '#fff4cf'); gr.addColorStop(0.45, '#ffc15e'); gr.addColorStop(1, '#ff6d3a'); }
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(-8, -4); ctx.quadraticCurveTo(-16, -15, -8, -26); ctx.lineTo(8, -26); ctx.quadraticCurveTo(16, -15, 8, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(170,58,24,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-3.5, -4); ctx.quadraticCurveTo(-7.5, -15, -3.5, -26); ctx.moveTo(3.5, -4); ctx.quadraticCurveTo(7.5, -15, 3.5, -26); ctx.stroke();
    // caps and hanger
    ctx.fillStyle = '#4a1f18';
    TA.rrect(ctx, -8, -5, 16, 4, 2); ctx.fill();
    TA.rrect(ctx, -7, -29, 14, 4, 2); ctx.fill();
    ctx.strokeStyle = '#4a1f18'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -31, 2.4, Math.PI, 0); ctx.stroke();
    // face
    var ex = C((p.vx + p.wv) / PH.VX, -1, 1) * 2.2, eyY = -16 + C(-p.vy / 1500, -1, 1) * 1.5;
    ctx.fillStyle = '#4a1d0c';
    if (S.blinkT < 0) { ctx.fillRect(-5.5 + ex, eyY, 3.4, 1.2); ctx.fillRect(2.1 + ex, eyY, 3.4, 1.2); }
    else { ctx.beginPath(); ctx.arc(-3.8 + ex, eyY, 1.9, 0, 6.283); ctx.arc(3.8 + ex, eyY, 1.9, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,90,110,0.45)';
    ctx.beginPath(); ctx.arc(-7 + ex, eyY + 3.5, 1.8, 0, 6.283); ctx.arc(7 + ex, eyY + 3.5, 1.8, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#4a1d0c'; ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (zapped) { ctx.arc(ex, eyY + 6, 1.6, 0, 6.283); }
    else if (S.smileT > 0 || p.vy > 300) ctx.arc(ex, eyY + 3.6, 2.3, 0.2, Math.PI - 0.2);
    else { ctx.moveTo(ex - 1.5, eyY + 5); ctx.lineTo(ex + 1.5, eyY + 5); }
    ctx.stroke();
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    if (DEBUG && window.__skyNoDraw) return;
    var t = S.clock, i;
    drawSky(g, ctx);
    for (i = 0; i < S.winds.length; i++) drawWind(ctx, S.winds[i], t);
    // best height line
    if (S.bestAlt0 > START_Y + 100) {
      var by = sy(S.bestAlt0);
      if (by > 10 && by < H) {
        ctx.save();
        ctx.globalAlpha = S.passedBest ? 0.3 : 0.75;
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 7]);
        ctx.beginPath(); ctx.moveTo(0, by); ctx.lineTo(W, by); ctx.stroke(); ctx.setLineDash([]);
        TA.text(ctx, 'BEST ' + heightOf(S.bestAlt0), W - 8, by - 9, 11, '#ffe27a', 'right', '800');
        ctx.restore();
      }
    }
    // the stars: the finish line of the climb
    if (!S.won) {
      var gy = sy(START_Y + STARS_H * UNIT);
      if (gy > -60 && gy < H + 20) drawStarGate(ctx, gy, t);
    }
    for (i = 0; i < S.plats.length; i++) drawPlat(ctx, S.plats[i], t);
    for (i = 0; i < S.debris.length; i++) {
      var d = S.debris[i], dy = sy(d.y);
      ctx.save(); ctx.translate(d.x, dy + 5); ctx.rotate(d.rot);
      ctx.globalAlpha = C(d.life / 0.5, 0, 1);
      ctx.fillStyle = '#2a1708'; ctx.strokeStyle = d.col; ctx.lineWidth = 1.6;
      ctx.fillRect(-d.w / 2, -5, d.w, 10); ctx.strokeRect(-d.w / 2, -5, d.w, 10);
      ctx.restore();
    }
    for (i = 0; i < S.embers.length; i++) if (!S.embers[i].got) drawEmber(ctx, S.embers[i], t);
    for (i = 0; i < S.glides.length; i++) if (!S.glides[i].got) drawGlideWisp(ctx, S.glides[i], t);
    for (i = 0; i < S.sparks.length; i++) if (!S.sparks[i].dead) drawSpark(ctx, S.sparks[i], t);

    if (S.phase !== 'dead') {
      var p = S.p, ly = sy(p.y);
      // soft trail
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < S.trail.length - 1; i++) {
        var tr = S.trail[i], k = i / S.trail.length;
        var tx = tr.x, ty = sy(tr.y);
        if (Math.abs(wrapDx(tx - p.x)) > 60) continue;
        glow(ctx, tx, ty, 6 + 10 * k, COL.flame, 0.22 * k);
      }
      ctx.restore();
      if (S.graceT > 0 && Math.floor(t * 12) % 2 === 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, ly - 14, 40, '#a3e635', 0.5); ctx.restore(); }
      drawLantern(ctx, p.x, ly, t);
      if (p.x < 22) drawLantern(ctx, p.x + W, ly, t);
      if (p.x > W - 22) drawLantern(ctx, p.x - W, ly, t);
      if (S.rescue) drawFireflies(ctx, p.x, ly - 14, t, S.rescue.free);
    }
    if (S.callouts.length && S.phase !== 'dead') drawCallout(ctx, S.callouts[0]);
  }

  function drawFireflies(ctx, x, y, t, free) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 9; i++) {
      var a = t * (2.4 + (i % 3) * 0.6) + i * 0.7, r = 20 + (i % 4) * 6 + Math.sin(t * 5 + i) * 3;
      var fx = x + Math.cos(a) * r, fy = y + 22 + Math.sin(a) * r * 0.55;
      glow(ctx, fx, fy, 9, free ? '#a3e635' : '#ffd27a', 0.8);
      ctx.fillStyle = '#fffbe0'; ctx.fillRect(fx - 1.2, fy - 1.2, 2.4, 2.4);
    }
    ctx.restore();
  }

  function drawStarGate(ctx, y, t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var gr = ctx.createLinearGradient(0, y - 40, 0, y + 30);
    gr.addColorStop(0, 'rgba(255,226,122,0)'); gr.addColorStop(0.6, 'rgba(255,226,122,0.22)'); gr.addColorStop(1, 'rgba(255,226,122,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, y - 40, W, 70);
    for (var i = 0; i < 18; i++) {
      var x = (i * 23 + t * 14) % W, tw = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7);
      glow(ctx, x, y - 6 + Math.sin(i * 2.1) * 6, 7, '#ffe27a', 0.5 + 0.4 * tw);
    }
    var pulse = 1 + Math.sin(t * 3) * 0.08;
    glow(ctx, W / 2, y - 30, 60 * pulse, '#ffe27a', 0.7);
    ctx.restore();
    ctx.save(); ctx.translate(W / 2, y - 30); ctx.rotate(t * 0.4); ctx.scale(pulse, pulse);
    ctx.fillStyle = '#fff3c0'; ctx.beginPath();
    for (var k = 0; k < 10; k++) { var rr = k % 2 ? 7 : 17, an = k / 10 * 6.283 - Math.PI / 2; if (k) ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); else ctx.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(255,226,122,0.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 6]);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    TA.text(ctx, 'THE STARS', W / 2, y + 16, 14, '#ffe27a', 'center', '800');
  }

  function drawTop(g, ctx) {
    if (!S) return;
    if (DEBUG && window.__skyNoDraw) return;
    var st = g.state();
    // danger glow along the bottom
    if (S.danger > 0.02 && S.phase !== 'dead') {
      var gr = ctx.createLinearGradient(0, H - 120, 0, H);
      gr.addColorStop(0, 'rgba(255,60,90,0)'); gr.addColorStop(1, 'rgba(255,60,90,' + (0.35 * S.danger) + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, H - 120, W, 120);
    }
    if (st === 'ready') return;
    var hb = ctx.createLinearGradient(0, 0, 0, 70);
    hb.addColorStop(0, 'rgba(6,7,16,0.62)'); hb.addColorStop(0.7, 'rgba(6,7,16,0.3)'); hb.addColorStop(1, 'rgba(6,7,16,0)');
    ctx.fillStyle = hb; ctx.fillRect(0, 0, W, 70);
    // ember counter
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 18, 20, 12, '#ff9a3d', 0.8); ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.moveTo(18, 14); ctx.quadraticCurveTo(22.5, 20, 18, 24.5); ctx.quadraticCurveTo(13.5, 20, 18, 14); ctx.fill();
    TA.text(ctx, String(S.emberCount), 30, 20, 15, '#ffe9a8', 'left', '800');
    // spare flames: each one is a catch after Dusk
    var dusk = S.stage === 0 && !S.won;
    for (var f = 0; f < FLAMES; f++) {
      var on = f < S.flames, fx = 18 + f * 20, fy = 46;
      var popf = on && f === S.flames - 1 && S.flameGainT > 0 ? 1 + S.flameGainT * 0.6 : 1;
      ctx.save(); ctx.translate(fx, fy); ctx.scale(popf, popf);
      if (on) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 11, dusk ? '#a3e635' : '#ff9a3d', 0.7); ctx.globalCompositeOperation = 'source-over'; }
      ctx.fillStyle = on ? (dusk ? '#d9ff9a' : '#ffd27a') : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(7, 0, 0, 7); ctx.quadraticCurveTo(-7, 0, 0, -8); ctx.fill();
      ctx.restore();
    }
    if (dusk) TA.text(ctx, 'free catches', 76, 46, 11, '#c5f27a', 'left', '700');
    // stage and goal
    var h = S.height, accent, l1, l2, prog;
    if (S.won && g.mode === 'daily') { accent = '#ffe27a'; l1 = 'THE STARS: CLIMB DONE'; l2 = 'in ' + fmtT(S.wonT); prog = 1; }
    else if (S.won) { accent = '#ffe27a'; l1 = 'BEYOND THE STARS'; l2 = 'no catches now'; prog = ((h - STARS_H) % 1000) / 1000; }
    else {
      var stg = stageAt(h), end = stageEnd(stg);
      accent = SKIES[stg].accent; l1 = 'STAGE ' + (stg + 1) + ' OF 6: ' + STAGES[stg].name.toUpperCase();
      l2 = (stg + 1 < STAGES.length ? STAGES[stg + 1].name : 'The stars') + ' at ' + end;
      prog = (h - STAGES[stg].h) / (end - STAGES[stg].h);
    }
    TA.text(ctx, l1, W - 12, 16, 12, accent, 'right', '800');
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; TA.rrect(ctx, W - 132, 27, 120, 6, 3); ctx.fill();
    ctx.fillStyle = accent; TA.rrect(ctx, W - 132, 27, Math.max(6, 120 * C(prog, 0, 1)), 6, 3); ctx.fill();
    TA.text(ctx, l2, W - 12, 46, 11, 'rgba(225,232,255,0.8)', 'right', '700');
    // ember chain
    if (S.chain >= 2) {
      var pop = 1 + Math.max(0, S.chainPop) * 0.35;
      ctx.save(); ctx.translate(W / 2, 74); ctx.scale(pop, pop);
      TA.text(ctx, 'Ember chain x' + S.chain, 0, 0, 15, S.chain >= 5 ? '#ffe27a' : '#fff3d6');
      ctx.restore();
    }
    // glide timer
    if (S.glideT > 0) {
      var gw = 120 * C(S.glideT / 5, 0, 1);
      ctx.fillStyle = 'rgba(159,232,255,0.15)'; TA.rrect(ctx, W / 2 - 60, 92, 120, 5, 2.5); ctx.fill();
      ctx.fillStyle = COL.glide; TA.rrect(ctx, W / 2 - 60, 92, gw, 5, 2.5); ctx.fill();
      TA.text(ctx, 'GLIDE', W / 2, 106, 11, COL.glide, 'center', '800');
    }
    // banner
    if (S.banner) {
      var b = S.banner, a = C(Math.min(b.t / 0.18, (b.dur - b.t) / 0.4), 0, 1);
      var sc = b.t < 0.18 ? 0.7 + 0.3 * TA.ease(b.t / 0.18) + 0.08 : 1;
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(W / 2, H * 0.27); ctx.scale(sc, sc);
      var fs = b.small ? 30 : 34;
      ctx.font = '800 ' + fs + 'px system-ui, -apple-system, Segoe UI, sans-serif';
      var tw = ctx.measureText(b.title).width;
      if (tw > W - 30) { fs = Math.floor(fs * (W - 30) / tw); ctx.font = '800 ' + fs + 'px system-ui, -apple-system, Segoe UI, sans-serif'; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,10,0.5)'; ctx.strokeText(b.title, 0, 0);
      ctx.fillStyle = b.col; ctx.fillText(b.title, 0, 0);
      TA.text(ctx, b.sub, 0, 30, 14, 'rgba(235,240,255,0.9)', 'center', '700');
      ctx.restore();
    }
  }

  /* ---------- input ---------- */
  var TOUCH_R = 55;
  var inp = { touches: {}, order: [], mouse: false, mouseX: W / 2 };
  function activeTouch() {
    for (var i = inp.order.length - 1; i >= 0; i--) { var t = inp.touches[inp.order[i]]; if (t) return t; }
    return null;
  }
  function dropTouch(id) {
    delete inp.touches[id];
    var i = inp.order.indexOf(id); if (i > -1) inp.order.splice(i, 1);
  }
  function clearInput() { inp.touches = {}; inp.order = []; }
  (function () {
    var cv = document.getElementById('game');
    if (!cv) return;
    var end = function (e) { if (e.pointerType !== 'mouse') dropTouch(e.pointerId); };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') inp.mouse = false; });
  })();

  if (DEBUG) {
    window.__sky = function () { return S; };
    window.__skyApi = {
      PH: PH, W: W, H: H, START_Y: START_Y, UNIT: UNIT, reach: reach, simOne: simOne, xAt: xAt, wrapDx: wrapDx, windAt: windAt, heightOf: heightOf, inp: inp,
      stepBody: stepBody, camStep: camStep, aimSteer: aimSteer, REGROW: REGROW,
      STAGES: STAGES, STARS_H: STARS_H, stageAt: stageAt, diffAt: diffAt, catchTarget: catchTarget,
      /* generate a world headless (does not touch the running game) */
      genWorld: function (seed, uptoHeight) {
        var saved = S;
        S = { time: 0, camY: 0 };
        newWorld(TA.rng(seed));
        S.genLog = [];
        var target = START_Y + uptoHeight * UNIT;
        while (S.genTop < target) genStep();
        var out = { log: S.genLog, plats: S.plats, winds: S.winds.slice(), embers: S.embers.length, sparks: S.sparks.length, glides: S.glides.length, fails: S.genFails, tries: S.genTries, world: S };
        S = saved;
        return out;
      },
      withWorld: function (w, fn) { var saved = S; S = w; try { return fn(); } finally { S = saved; } }
    };
  }

  TA.run({
    slug: 'sky-hopper', width: W, height: H, maxScale: 1.25,
    coachAt: 0.1,
    /* the climb holds still until the first touch, click or key; the controls
       tip rides in the same pill and leaves with it */
    coachIn: 'pill',
    waitForInput: true,
    get waitText() { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'Touch to start the climb' : 'Click or press an arrow key to start the climb'; },
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Six stages from dusk to the stars at 4400, then the sky goes on.' },
      { id: 'daily', label: "Today's climb", hint: 'The same sky for everyone today. Reach the stars to finish. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); clearInput(); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) {
      if (e.pointerType === 'mouse') { inp.mouse = true; inp.mouseX = p.x; return; }
      inp.touches[e.pointerId] = { sx: p.x, x: p.x, ax: p.x, mode: 'hold' };
      var i = inp.order.indexOf(e.pointerId); if (i > -1) inp.order.splice(i, 1);
      inp.order.push(e.pointerId);
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') { inp.mouse = true; inp.mouseX = p.x; return; }
      var t = inp.touches[e.pointerId];
      if (!t) return;
      t.x = p.x;
      if (t.mode === 'hold' && Math.abs(p.x - t.sx) > 14) { t.mode = 'drag'; t.ax = t.sx; }
      if (t.mode === 'drag') {
        if (t.x - t.ax > TOUCH_R) t.ax = t.x - TOUCH_R;
        if (t.x - t.ax < -TOUCH_R) t.ax = t.x + TOUCH_R;
      }
    },
    up: function (g, p, info, e) { if (e.pointerType !== 'mouse') dropTouch(e.pointerId); },
    key: function (g, k) { if (/^(Arrow|Key[AD]$)/.test(k)) inp.mouse = false; },
    onPause: function () { clearInput(); },
    onResume: function () { clearInput(); },
    onMode: function (g) { if (S) S.bestAlt0 = TA.store.get(bestAltKey(g), 0) || 0; }
  });
})();
