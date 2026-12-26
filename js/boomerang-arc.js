/* Glowrang — throw a glowing boomerang across a night field of crystal
   chimes. Touch where it should turn, slide sideways to swing it out wide,
   let go to throw. It loops out and comes home: chimes hit on the way back
   score double, and you must tap to catch it as it reaches your hand or it
   is lost. A wider swing reaches more chimes but comes home faster and
   hovers for less time, so it is harder to catch.
   Twelve stages bring in one new thing at a time (gold chimes, drifting
   chimes, stone walls that knock it back, wind, shielded chimes, a second
   boomerang) up to the final arena and the Great Bell. Encore stages follow.
   Every stage is checked before you see it: a search over throws, using the
   same flight code as the game, has to clear it within the throws you get
   (and only counts throws that still work with every contact made a little
   bigger and a little smaller).
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, PI = Math.PI, TAU = PI * 2;
  var HX = 200, HY = 566, GROUND = 606, TOPB = 52;
  var RB = 11, RC = 62, FINAL = 12, MAXL = 3, SALT = 41;
  var AX0 = 14, AX1 = 386, AY0 = 70, AY1 = 492, LMIN = 120;
  var CURVE_GAIN = 1.6, CFRAC = 0.62, CABS = 210, WIND_PX = 95;
  var DU = 0.0075;
  var FX0 = 34, FX1 = 366, FY0 = 124, FY1 = 466;

  var COL = { out: '#35D9F2', back: '#F472B6', gold: '#FFD166', green: '#A3E635', violet: '#8B5CF6', blue: '#4D8DFF', white: '#F4F7FF' };
  var CHIME_COLS = ['#35D9F2', '#8FB8FF', '#B79CFF', '#7FF0E0'];

  /* stages: n targets, need, moving, walls, wind, shields, gold, twin, slack, min throws */
  var TABLE = [null,
    [3, 3, 0, 0, 0, 0, 0, 0, 3, 1],   // 1  first throws
    [5, 5, 0, 0, 0, 0, 0, 0, 2, 2],   // 2  curve: x2 on the way back
    [6, 5, 0, 0, 0, 0, 1, 0, 2, 2],   // 3  gold chime
    [6, 6, 2, 0, 0, 0, 1, 0, 2, 2],   // 4  drifting chimes
    [6, 6, 0, 2, 0, 0, 1, 0, 2, 2],   // 5  walls
    [7, 7, 2, 2, 0, 0, 1, 0, 2, 3],   // 6
    [7, 7, 1, 1, 1, 0, 1, 0, 2, 3],   // 7  wind
    [7, 7, 0, 1, 0, 3, 1, 0, 2, 3],   // 8  shields
    [8, 8, 2, 2, 1, 2, 1, 0, 2, 3],   // 9
    [9, 8, 2, 1, 0, 2, 1, 1, 2, 3],   // 10 second boomerang
    [9, 9, 3, 2, 1, 3, 1, 1, 1, 3],   // 11
    null                              // 12 the arena
  ];
  var ZONES = [
    { name: 'Moon Meadow', sky0: '#060914', sky1: '#10203c', hill0: '#0b1830', hill1: '#0f2342', acc: '#35D9F2', glow: 'rgba(53,217,242,0.10)' },
    { name: 'Old Ruins', sky0: '#08060f', sky1: '#1d1238', hill0: '#140e2a', hill1: '#1d1540', acc: '#8B5CF6', glow: 'rgba(139,92,246,0.12)' },
    { name: 'Windy Ridge', sky0: '#070a14', sky1: '#24173a', hill0: '#121a33', hill1: '#2a1838', acc: '#F472B6', glow: 'rgba(244,114,182,0.10)' },
    { name: 'Twin Peaks', sky0: '#050c10', sky1: '#0f2a2a', hill0: '#0a1d22', hill1: '#10302e', acc: '#A3E635', glow: 'rgba(163,230,53,0.08)' },
    { name: 'The Arena', sky0: '#0d0806', sky1: '#33200c', hill0: '#1d140a', hill1: '#2b1b0c', acc: '#FFD166', glow: 'rgba(255,209,102,0.12)' },
    { name: 'Encore', sky0: '#060a12', sky1: '#141a3a', hill0: '#0d1430', hill1: '#161d44', acc: '#4D8DFF', glow: 'rgba(77,141,255,0.10)' }
  ];
  function zoneOf(L) { return L <= 3 ? 0 : L <= 6 ? 1 : L <= 9 ? 2 : L <= 11 ? 3 : L === 12 ? 4 : (L - 13) % 6 === 5 ? 4 : 5; }

  var TIPS = {
    first: { t: 'THROW IT', s: 'Touch a chime and let go. Tap as it comes home to catch it.' },
    curve: { t: 'SWING IT', s: 'Hold and slide sideways to curve. Hits on the way home: x2.' },
    gold: { t: 'NEW: GOLD CHIME', s: 'Worth 3 times the points. Swing wide to reach it.' },
    mov: { t: 'NEW: DRIFTING CHIMES', s: 'They slide on a track. Let go when one is on your path.' },
    walls: { t: 'NEW: STONE WALLS', s: 'A wall knocks the boomerang straight back the way it came.' },
    wind: { t: 'NEW: WIND', s: 'Wind bends the flight and blows it off your hand. Catch fast.' },
    shield: { t: 'NEW: SHIELDED CHIMES', s: 'A shield knocks it back. Hit its open side.' },
    twin: { t: 'NEW: SECOND BOOMERANG', s: 'Throw again while the first one flies. Catch them both.' },
    arena: { t: 'FINAL ARENA: THE GREAT BELL', s: 'Ring it 6 times. Its spinning plates knock throws back.' },
    risk: { t: 'WIDE = RISKY', s: 'A wide swing hits more but is harder to catch. See the meter.' }
  };

  var S = null;

  /* ---------- flight model (shared by the game, the aim preview and the solver) ---------- */
  function makeThrow(ax, ay, c, wind, spd) {
    ax = C(ax, AX0, AX1); ay = C(ay, AY0, AY1);
    var dx = ax - HX, dy = ay - HY, L = Math.hypot(dx, dy);
    if (L < LMIN) {
      if (L < 1) { dx = 0; dy = -1; L = 1; }
      var k = LMIN / L; dx *= k; dy *= k; L = LMIN; ax = HX + dx; ay = HY + dy;
    }
    var cm = Math.min(CABS, L * CFRAC);
    c = C(c, -cm, cm);
    var fx = dx / L, fy = dy / L;
    return { ax: ax, ay: ay, L: L, fx: fx, fy: fy, nx: -fy, ny: fx, c: c, cm: cm, wind: wind || 0, wx: (wind || 0) * WIND_PX * (L / 400), T: (0.7 + L / 380) * (spd || 1), spd: spd || 1 };
  }
  function pathPos(th, u, o) {
    var s = Math.sin(PI * u), s2 = Math.sin(TAU * u);
    o.x = HX + th.fx * th.L * s + th.nx * th.c * s2 + th.wx * s;
    o.y = HY + th.fy * th.L * s + th.ny * th.c * s2;
    return o;
  }
  function riskOf(th) { return C(Math.abs(th.c) / (CFRAC * th.L), 0, 1); }
  function hoverTime(th) { return (0.62 - 0.42 * riskOf(th)) * (1 - 0.3 * Math.abs(th.wind)) * th.spd; }

  function tpos(tg, t, o) {
    var s = tg.w ? Math.sin(tg.w * t + tg.ph) : 0;
    o.x = tg.x0 + tg.mx * s; o.y = tg.y0 + tg.my * s;
    return o;
  }
  function circleRect(x, y, r, w) {
    var cx = C(x, w.x, w.x + w.w), cy = C(y, w.y, w.y + w.h);
    var dx = x - cx, dy = y - cy;
    return dx * dx + dy * dy < r * r;
  }
  function angDiff(a, b) { var d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; }
  function blocked(tg, p, tp, t) {
    var dx = p.x - tp.x, dy = p.y - tp.y, d = Math.hypot(dx, dy) || 1;
    if (tg.shield != null) return (dx / d) * Math.cos(tg.shield) + (dy / d) * Math.sin(tg.shield) > 0.35;
    if (tg.plates) {
      var a = Math.atan2(dy, dx) - tg.spin * t;
      for (var i = 0; i < tg.plates.length; i++) if (Math.abs(angDiff(a, tg.plates[i])) < tg.span / 2) return true;
    }
    return false;
  }
  function newFlight(th, tw) {
    return { th: th, u: 0, dir: 1, t: 0, tw: tw, inside: {}, hits: 0, out: 0, back: 0, state: 'fly', hv: 0, hvMax: hoverTime(th), pos: { x: HX, y: HY }, trail: [], spin: 0, vy: 0, dropT: 0, auto: false, bounced: false };
  }
  var TP = { x: 0, y: 0 };
  function collide(f, t, world, ev, pad) {
    var p = f.pos, i;
    if (f.dir > 0) {
      for (i = 0; i < world.walls.length; i++) {
        if (circleRect(p.x, p.y, RB + pad, world.walls[i])) { f.dir = -1; f.bounced = true; ev.push({ k: 'wall', x: p.x, y: p.y, t: t }); return; }
      }
    }
    var tg = world.targets;
    for (i = 0; i < tg.length; i++) {
      var o = tg[i];
      if (!o.alive) continue;
      tpos(o, t, TP);
      var dx = p.x - TP.x, dy = p.y - TP.y, d = Math.sqrt(dx * dx + dy * dy), con = o.r + RB + pad;
      if (d < con) {
        if (f.inside[o.id]) continue;
        f.inside[o.id] = 1;
        var back = f.dir < 0 || f.u > 0.5;
        if (blocked(o, p, TP, t)) {
          ev.push({ k: 'block', id: o.id, x: p.x, y: p.y, t: t });
          if (f.dir > 0) { f.dir = -1; f.bounced = true; return; }
        } else {
          if (o.hp > 1) o.hp--; else { o.hp = 0; o.alive = false; }
          f.hits++; if (back) f.back++; else f.out++;
          ev.push({ k: 'hit', id: o.id, back: back, x: TP.x, y: TP.y, t: t, n: f.hits, kind: o.kind, dead: !o.alive });
        }
      } else if (d > con + 3) f.inside[o.id] = 0;
    }
  }
  /* move a flying boomerang on by dt seconds; world time at the start is f.tw + f.t */
  function advance(f, dt, world, ev, pad) {
    var rem = dt, th = f.th, guard = 0;
    while (rem > 1e-9 && f.state === 'fly' && guard++ < 4000) {
      var rate = f.dir > 0 ? (1.5 - f.u) / th.T : (0.5 + f.u) / th.T;
      var h = Math.min(rem, DU / rate), nu, arrived = false;
      if (f.dir > 0) {
        nu = 1.5 - (1.5 - f.u) * Math.exp(-h / th.T);
        if (nu >= 1) { h = th.T * Math.log((1.5 - f.u) / 0.5); nu = 1; arrived = true; }
      } else {
        nu = (0.5 + f.u) * Math.exp(-h / th.T) - 0.5;
        if (nu <= 0) { h = th.T * Math.log((0.5 + f.u) / 0.5); nu = 0; arrived = true; }
      }
      f.u = nu; f.t += h; rem -= Math.max(h, 0);
      pathPos(th, f.u, f.pos);
      collide(f, f.tw + f.t, world, ev, pad);
      if (arrived && f.state === 'fly' && ((f.dir > 0 && f.u >= 1) || (f.dir < 0 && f.u <= 0))) { f.state = 'hover'; f.hv = 0; f.pos.x = HX; f.pos.y = HY; }
    }
    return rem;
  }
  function cloneWorld(w) { return { walls: w.walls, targets: w.targets.map(function (o) { return Object.assign({}, o); }) }; }
  /* a whole throw on a copy of the world: events and flight time */
  function simThrow(th, t0, world, pad) {
    var f = newFlight(th, t0), ev = [];
    advance(f, 30, world, ev, pad);
    return { ev: ev, dur: f.t, f: f };
  }
  function sig(ev) { return ev.map(function (e) { return e.k + (e.id == null ? '' : e.id); }).join(','); }

  /* ---------- stage generation ---------- */
  function paramsOf(L) {
    if (L <= 11) {
      var r = TABLE[L];
      return { L: L, n: r[0], need: r[1], mov: r[2], walls: r[3], wind: r[4], shield: r[5], gold: r[6], twin: !!r[7], slack: r[8], minT: r[9] };
    }
    if (L === 12) return { L: 12, arena: true, n: 5, mov: 2, walls: 2, wind: 0, shield: 1, gold: 1, twin: true, slack: 2, minT: 3, hp: 6 };
    var E = L - 12;
    if (E % 6 === 0) return { L: L, arena: true, n: 6, mov: 3, walls: 2, wind: 1, shield: 2, gold: 1, twin: true, slack: 1, minT: 3, hp: 7, spd: Math.max(0.65, 1 - 0.035 * E) };
    return { L: L, n: Math.min(12, 9 + (E >> 1)), need: Math.min(12, 9 + (E >> 1)), mov: Math.min(5, 2 + (E >> 1)), walls: Math.min(3, 1 + (E % 3)), wind: E % 2, shield: Math.min(5, 2 + (E >> 1)), gold: 1, twin: true, slack: E <= 2 || E % 3 === 0 ? 1 : 0, minT: 3, spd: Math.max(0.65, 1 - 0.035 * E) };
  }
  function freeSpot(rng, list, walls, x0, x1, y0, y1, sep) {
    for (var k = 0; k < 60; k++) {
      var x = rng.range(x0, x1), y = rng.range(y0, y1), ok = true, i;
      if (Math.hypot(x - HX, y - HY) < 160) continue;
      for (i = 0; i < list.length && ok; i++) if (Math.hypot(x - list[i].x0, y - list[i].y0) < sep + (list[i].big || 0)) ok = false;
      for (i = 0; i < walls.length && ok; i++) if (circleRect(x, y, 36, walls[i])) ok = false;
      if (ok) return { x: x, y: y };
    }
    return null;
  }
  function genLayout(P, rng) {
    var walls = [], targets = [], i, sp;
    for (i = 0; i < P.walls; i++) {
      for (var k = 0; k < 30; k++) {
        var horiz = rng() < 0.6, ww = horiz ? rng.range(70, 116) : 16, wh = horiz ? 16 : rng.range(60, 96);
        var wx = rng.range(40, W - 40 - ww), wy = rng.range(150, 420 - wh);
        var wl = { x: wx, y: wy, w: ww, h: wh };
        if (circleRect(HX, HY, 200, wl) && wy + wh > 380) continue;
        if (walls.some(function (o) { return !(wl.x > o.x + o.w + 40 || wl.x + wl.w < o.x - 40 || wl.y > o.y + o.h + 40 || wl.y + wl.h < o.y - 40); })) continue;
        walls.push(wl); break;
      }
    }
    var id = 0;
    if (P.arena) {
      targets.push({ id: id++, kind: 'bell', x0: 200, y0: 210, mx: 0, my: 0, w: 0, ph: 0, r: 30, hp: P.hp, max: P.hp, alive: true, plates: [0, TAU / 3, 2 * TAU / 3], span: 1.0, spin: P.hp > 6 ? 1.0 : 0.8, shield: null, big: 50 });
      walls = [{ x: 82, y: 300, w: 16, h: 70 }, { x: 302, y: 300, w: 16, h: 70 }];
    }
    var golds = P.gold, movs = P.mov, shields = P.shield;
    for (i = 0; i < P.n; i++) {
      var gold = golds > 0 && i === P.n - 1;
      if (gold) sp = rng() < 0.5 ? freeSpot(rng, targets, walls, FX0, rng() < 0.5 ? 80 : FX1, FY0, 150, 56) : freeSpot(rng, targets, walls, rng() < 0.5 ? FX0 : 300, rng() < 0.5 ? 100 : FX1, FY0, FY1, 56);
      else sp = freeSpot(rng, targets, walls, FX0, FX1, FY0, FY1, 54);
      if (!sp) return null;
      var o = { id: id++, kind: gold ? 'gold' : 'chime', x0: sp.x, y0: sp.y, mx: 0, my: 0, w: 0, ph: 0, r: gold ? 15 : 17, hp: 1, max: 1, alive: true, shield: null, col: CHIME_COLS[i % CHIME_COLS.length] };
      if (!gold && movs > 0 && i >= P.n - 1 - P.mov) {
        var amp = rng.range(38, 66), ok = true, horizM = rng() < 0.75;
        o.mx = horizM ? amp : 0; o.my = horizM ? 0 : amp * 0.8;
        if (o.x0 - o.mx < FX0 || o.x0 + o.mx > FX1 || o.y0 - o.my < FY0 || o.y0 + o.my > FY1) ok = false;
        for (var s = 0; s <= 8 && ok; s++) {
          var q = -1 + s / 4, qx = o.x0 + o.mx * q, qy = o.y0 + o.my * q;
          walls.forEach(function (wl) { if (circleRect(qx, qy, 34, wl)) ok = false; });
        }
        if (ok) { o.w = TAU / rng.range(3.6, 5.6); o.ph = rng.range(0, TAU); o.big = amp; movs--; }
        else { o.mx = 0; o.my = 0; }
      }
      if (!gold && shields > 0 && !o.w && i < P.n - 1 - P.mov) {
        var toHand = Math.atan2(HY - o.y0, HX - o.x0);
        o.shield = toHand + rng.range(-0.9, 0.9);
        shields--;
      }
      targets.push(o);
    }
    if (P.arena) {
      // the bell starts as target 0
    }
    var lay = { walls: walls, targets: targets, wind: P.wind ? (rng() < 0.5 ? -1 : 1) * rng.range(0.6, 1) : 0, need: P.arena ? 1 : P.need, arena: !!P.arena, spd: P.spd || 1 };
    return lay;
  }
  /* ---------- the solver: greedy search over throws ----------
     Each candidate throw's path is sampled once per stage (walls and wind
     never change within a stage), and the contacts with still chimes are
     found once with the same contact rules as collide(); only moving things
     are checked per sample. A throw only counts if it gives the same result
     with every contact 3 px bigger and 3 px smaller. */
  var CANDS = null, CF = [-0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7];
  function cands() {
    if (CANDS) return CANDS;
    CANDS = [];
    for (var ix = 0; ix < 8; ix++) for (var iy = 0; iy < 7; iy++) for (var k = 0; k < CF.length; k++)
      CANDS.push({ ax: 30 + ix * (340 / 7), ay: 84 + iy * (390 / 6), cf: CF[k] });
    return CANDS;
  }
  function isDyn(o) { return !!(o.w || o.plates); }
  var pathCache = {}, pathCount = 0, windCache = { w: null, map: {} };
  function basePath(cd, spd) {
    var key = cd.ax + ':' + cd.ay + ':' + cd.cf + ':' + spd;
    if (pathCache[key]) return pathCache[key];
    var th = makeThrow(cd.ax, cd.ay, 0, 0, spd);
    th = makeThrow(cd.ax, cd.ay, cd.cf * th.cm, 0, spd);
    var K = Math.ceil(1 / DU), xs = new Float64Array(K + 1), ys = new Float64Array(K + 1), us = new Float64Array(K + 1), sn = new Float64Array(K + 1), p = { x: 0, y: 0 };
    var tf = new Float64Array(K + 1), lr = new Float64Array(K + 1), k;
    for (k = 0; k <= K; k++) {
      var u = Math.min(1, k * DU); us[k] = u; pathPos(th, u, p); xs[k] = p.x; ys[k] = p.y; sn[k] = Math.sin(PI * u);
      tf[k] = th.T * Math.log(1.5 / (1.5 - u)); lr[k] = th.T * Math.log(0.5 + u);
    }
    if (++pathCount > 4000) { pathCache = {}; pathCount = 0; }
    return (pathCache[key] = { cd: cd, th: th, K: K, xs: xs, ys: ys, us: us, sn: sn, tf: tf, lr: lr });
  }
  /* wind only adds a sideways bulge, so a windy path is the still path plus that bulge */
  function candPath(cd, wind, spd) {
    var bp = basePath(cd, spd), K = bp.K, k, xs = bp.xs;
    if (wind) {
      if (windCache.w !== wind + ':' + spd) windCache = { w: wind + ':' + spd, map: {} };
      var key = cd.ax + ':' + cd.ay + ':' + cd.cf;
      if (windCache.map[key]) return windCache.map[key];
      var th = makeThrow(cd.ax, cd.ay, bp.th.c, wind, spd), wx = th.wx;
      xs = new Float64Array(K + 1);
      for (k = 0; k <= K; k++) xs[k] = bp.xs[k] + wx * bp.sn[k];
      var cpw = { th: th, K: K, xs: xs, ys: bp.ys, us: bp.us, tf: bp.tf, lr: bp.lr };
      boxOf(cpw);
      return (windCache.map[key] = cpw);
    }
    if (!bp.box) boxOf(bp);
    return bp;
  }
  function boxOf(cp) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (var k = 0; k <= cp.K; k++) { var x = cp.xs[k], y = cp.ys[k]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    cp.box = [x0, y0, x1, y1];
  }
  function prepCand(lay, cd, pad) {
    var cp = candPath(cd, lay.wind, lay.spd), K = cp.K, xs = cp.xs, ys = cp.ys, b = cp.box;
    var wallK = K + 1, k, i;
    for (i = 0; i < lay.walls.length; i++) {
      var wl = lay.walls[i], m = RB + pad + 1;
      if (wl.x - m > b[2] || wl.x + wl.w + m < b[0] || wl.y - m > b[3] || wl.y + wl.h + m < b[1]) continue;
      for (k = 1; k < wallK; k++) if (circleRect(xs[k], ys[k], RB + pad, wl)) { wallK = k; break; }
    }
    var ent = [], tg = lay.targets, TPs = { x: 0, y: 0 };
    for (i = 0; i < tg.length; i++) {
      var o = tg[i];
      if (isDyn(o)) continue;
      var con = o.r + RB + pad, inside = false, ox = o.x0, oy = o.y0, lim = con + 4;
      if (ox + lim < b[0] || ox - lim > b[2] || oy + lim < b[1] || oy - lim > b[3]) continue;
      for (k = 1; k <= K && k < wallK; k++) {
        var dx = xs[k] - ox, dy = ys[k] - oy;
        if (dx > lim || dx < -lim || dy > lim || dy < -lim) { inside = false; continue; }
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < con) { if (!inside) { inside = true; TPs.x = ox; TPs.y = oy; ent.push({ k: k, id: o.id, bl: blocked(o, { x: xs[k], y: ys[k] }, TPs, 0) }); } }
        else if (d > con + 3) inside = false;
      }
    }
    ent.sort(function (a, b2) { return a.k - b2.k || a.id - b2.id; });
    // moving things: only the samples where the path comes near their track
    var dk = [], di = [];
    for (i = 0; i < tg.length; i++) {
      var q = tg[i];
      if (!isDyn(q)) continue;
      var lm = q.r + RB + pad + 4, bx0 = q.x0 - Math.abs(q.mx) - lm, bx1 = q.x0 + Math.abs(q.mx) + lm, by0 = q.y0 - Math.abs(q.my) - lm, by1 = q.y0 + Math.abs(q.my) + lm;
      if (bx1 < b[0] || bx0 > b[2] || by1 < b[1] || by0 > b[3]) continue;
      for (k = 1; k <= K; k++) if (xs[k] >= bx0 && xs[k] <= bx1 && ys[k] >= by0 && ys[k] <= by1) { dk.push(k); di.push(q.id); }
    }
    var ord = dk.map(function (v, j) { return j; }).sort(function (a, b2) { return dk[a] - dk[b2] || di[a] - di[b2]; });
    return { th: cp.th, K: K, xs: xs, ys: ys, us: cp.us, tf: cp.tf, lr: cp.lr, wallK: wallK, ent: ent, pad: pad, dk: ord.map(function (j) { return dk[j]; }), di: ord.map(function (j) { return di[j]; }) };
  }
  /* one throw against the current alive/hp state; returns the flight time */
  function fastSim(pc, t0, st, lay, ev) {
    var tg = lay.targets, inside = st.inside, last = st.last, TPd = { x: 0, y: 0 }, P = { x: 0, y: 0 };
    var si = 0, qi = 0, revK = -1, k, o, d, con, nq = pc.dk.length;
    for (var j = 0; j < pc.di.length; j++) { inside[pc.di[j]] = 0; last[pc.di[j]] = -9; }
    function check(kk, id, t, rev) {
      o = tg[id];
      if (!st.alive[id]) return false;
      if (last[id] !== kk + (rev ? 1 : -1)) inside[id] = 0;
      last[id] = kk;
      tpos(o, t, TPd);
      var dx = pc.xs[kk] - TPd.x, dy = pc.ys[kk] - TPd.y;
      d = Math.sqrt(dx * dx + dy * dy); con = o.r + RB + pc.pad;
      if (d < con) {
        if (inside[id]) return false;
        inside[id] = 1;
        P.x = pc.xs[kk]; P.y = pc.ys[kk];
        if (blocked(o, P, TPd, t)) { ev.push('block' + id); return !rev; }
        if (st.hp[id] > 1) st.hp[id]--; else { st.hp[id] = 0; st.alive[id] = 0; }
        ev.push('hit' + id); st.gain(o, !st.alive[id], rev || pc.us[kk] > 0.5);
      } else if (d > con + 3) inside[id] = 0;
      return false;
    }
    out:
    for (k = 1; k <= pc.K; k++) {
      if (k >= pc.wallK) { ev.push('wall'); revK = k; break; }
      while (si < pc.ent.length && pc.ent[si].k === k) {
        var e = pc.ent[si++];
        if (!st.alive[e.id]) continue;
        if (e.bl) { ev.push('block' + e.id); revK = k; break out; }
        o = tg[e.id];
        if (st.hp[e.id] > 1) st.hp[e.id]--; else { st.hp[e.id] = 0; st.alive[e.id] = 0; }
        ev.push('hit' + e.id); st.gain(o, !st.alive[e.id], pc.us[k] > 0.5);
      }
      while (qi < nq && pc.dk[qi] < k) qi++;
      while (qi < nq && pc.dk[qi] === k) { if (check(k, pc.di[qi], t0 + pc.tf[k], false)) { revK = k; break out; } qi++; }
    }
    var T = pc.th.T;
    if (revK < 0) return T * Math.log(3);
    var tr = pc.tf[revK], base = pc.lr[revK];
    for (j = 0; j < pc.di.length; j++) last[pc.di[j]] = -9;
    for (qi = nq - 1; qi >= 0; qi--) {
      k = pc.dk[qi];
      if (k >= revK) continue;
      check(k, pc.di[qi], t0 + tr + base - pc.lr[k], true);
    }
    return tr + base - T * Math.log(0.5);
  }
  /* a stage builder that can run a few milliseconds at a time */
  function Builder(L, seed) {
    this.L = L; this.P = paramsOf(L); this.rng = TA.rng(seed + L * 7717); this.tries = 0; this.best = null; this.done = null;
    this.job = null;
  }
  Builder.prototype.newJob = function () {
    var P = this.P;
    if (this.tries >= 10) { this.fallback(); return; }
    this.tries++; this.totalTries = (this.totalTries || 0) + 1;
    var lay = genLayout(P, this.rng);
    if (!lay) return;
    var list = cands(), pcs = [[], [], []];
    for (var i = 0; i < list.length; i++) pcs[0].push(prepCand(lay, list[i], 0));
    var dyn = lay.targets.filter(isDyn).map(function (o) { return o.id; });
    this.job = { lay: lay, pcs: pcs, dyn: dyn, waits: dyn.length ? [0, 0.7, 1.4] : [0], t: 0.6, plan: [], alive: lay.targets.map(function () { return 1; }), hp: lay.targets.map(function (o) { return o.hp; }), it: 0, wi: 0, ci: 0, bestI: -1, bestW: 0, bestS: 0 };
  };
  Builder.prototype.fallback = function () {
    // ten layouts in a row failed: fall back to a plain field, which always works
    this.P = Object.assign({}, this.P, { n: 4, need: 4, mov: 0, walls: 0, wind: 0, shield: 0, gold: 0, arena: false, slack: 2, minT: 1 });
    this.tries = 0; this.best = null;
  };
  function evalCand(J, pc, tw, alive, hp, inside) {
    var ev = [], g = 0, arena = J.lay.arena;
    var st = { alive: alive, hp: hp, dyn: J.dyn, inside: inside, last: J.last || (J.last = {}), gain: function (o, dead) { if (arena) g += o.kind === 'bell' ? (dead ? 3 : 2) : 0.25; else if (dead) g += 1; } };
    var dur = fastSim(pc, tw, st, J.lay, ev);
    return { g: g, dur: dur, sig: ev.join(',') };
  }
  Builder.prototype.doneCount = function (J) {
    if (J.lay.arena) return J.alive[0] ? 0 : 1;
    var n = 0; for (var i = 0; i < J.alive.length; i++) if (!J.alive[i]) n++; return n;
  };
  /* runs up to n candidate checks; returns true when the stage is ready */
  Builder.prototype.step = function (n) {
    if (this.done) return true;
    if (!this.job) { this.newJob(); return false; }
    var J = this.job, list = cands(), inside = {};
    if (J.ci === 0 && J.wi === 0) {
      if (this.doneCount(J) >= J.lay.need) return this.accept(J);
      if (J.it >= 12) { this.job = null; return false; }
    }
    while (n-- > 0) {
      var pc = J.pcs[0][J.ci], tw = J.t + J.waits[J.wi];
      var a = J.alive.slice(), h = J.hp.slice();
      var r = evalCand(J, pc, tw, a, h, inside);
      var sc = r.g * 100 - Math.abs(list[J.ci].cf) * 8 - J.waits[J.wi] * 3;
      if (r.g > 0 && sc > J.bestS) {
        if (!J.pcs[1][J.ci]) { J.pcs[1][J.ci] = prepCand(J.lay, list[J.ci], -3); J.pcs[2][J.ci] = prepCand(J.lay, list[J.ci], 3); }
        var r1 = evalCand(J, J.pcs[1][J.ci], tw, J.alive.slice(), J.hp.slice(), inside);
        if (r1.sig === r.sig) {
          var r2 = evalCand(J, J.pcs[2][J.ci], tw, J.alive.slice(), J.hp.slice(), inside);
          if (r2.sig === r.sig) { J.bestS = sc; J.bestI = J.ci; J.bestW = J.wi; }
        }
      }
      J.ci++;
      if (J.ci >= list.length) { J.ci = 0; J.wi++; }
      if (J.wi >= J.waits.length) {
        J.wi = 0;
        if (J.bestI < 0) { this.job = null; return false; }
        var pcb = J.pcs[0][J.bestI], twb = J.t + J.waits[J.bestW];
        var rb = evalCand(J, pcb, twb, J.alive, J.hp, inside);
        J.plan.push({ ax: pcb.th.ax, ay: pcb.th.ay, c: pcb.th.c, at: twb, sig: rb.sig, cf: list[J.bestI].cf });
        J.t = twb + rb.dur + 0.4;
        J.it++; J.bestI = -1; J.bestS = 0;
        return false;
      }
    }
    return false;
  };
  /* the proof: replay the plan through the game's own flight code */
  function replays(lay, plan, pad) {
    var w = cloneWorld(lay);
    for (var i = 0; i < plan.length; i++) simThrow(makeThrow(plan[i].ax, plan[i].ay, plan[i].c, lay.wind, lay.spd), plan[i].at, w, pad);
    if (lay.arena) return !w.targets[0].alive;
    return w.targets.filter(function (o) { return !o.alive; }).length >= lay.need;
  }
  Builder.prototype.accept = function (J) {
    var P = this.P, thr = J.plan.length;
    if (!replays(J.lay, J.plan, 0) || !replays(J.lay, J.plan, -2) || !replays(J.lay, J.plan, 2)) { this.job = null; this.rejected = (this.rejected || 0) + 1; return false; }
    if ((thr < P.minT && this.tries < 8) || thr > 7) {
      if (!this.best && thr <= 7) this.best = J;
      this.job = null;
      if (this.tries >= 10 && this.best) return this.finish(this.best);
      return false;
    }
    return this.finish(J);
  };
  Builder.prototype.finish = function (J) {
    var P = this.P, thr = J.plan.length;
    var budget = Math.max(thr + P.slack, this.L <= 3 ? Math.ceil(J.lay.need * 0.75) + 1 : 0);
    this.done = { L: this.L, P: P, lay: J.lay, plan: J.plan, solThrows: thr, budget: budget, twin: P.twin, need: J.lay.need, arena: J.lay.arena };
    return true;
  };
  Builder.prototype.run = function (ms) {
    var end = Date.now() + ms;
    while (!this.done && Date.now() < end) this.step(24);
    return this.done;
  };
  Builder.prototype.finishNow = function () { while (!this.done) this.step(500); return this.done; };
  function buildStage(L, seed) { return new Builder(L, seed).finishNow(); }

  /* ---------- run state ---------- */
  function newRun(g) {
    S = {
      seed: Math.floor(g.rng() * 1e9), stage: 1, lives: MAXL, phase: 'card', phaseT: 0, st: 0,
      flights: [], aim: null, kb: { x: 200, y: 280, c: 0, on: false }, fumble: 0, streak: 0,
      callout: null, seen: {}, totalHits: 0, bestThrow: 0, catches: 0, drops: 0, popT: 0, bgT: 0,
      handAnim: 0, handPose: 'idle', beat: false, ended: false, banner: null, whirT: 0, dropsFree: 0
    };
    loadStage(g, 1);
  }
  function loadStage(g, L) {
    S.stage = L;
    S.def = S.nextB && S.nextB.L === L ? S.nextB.finishNow() : buildStage(L, S.seed);
    S.nextB = new Builder(L + 1, S.seed);
    resetStage(g);
    S.phase = 'card'; S.phaseT = 0;
    g.stat('lvl', L <= FINAL ? L + ' / ' + FINAL : 'Encore ' + (L - FINAL));
    g.stat('rangs', S.lives);
  }
  function resetStage(g) {
    var d = S.def;
    S.world = cloneWorld(d.lay);
    S.world.wind = d.lay.wind; S.world.spd = d.lay.spd;
    S.throwsLeft = d.budget;
    S.flights = []; S.aim = null; S.st = 0; S.hitsStage = 0;
    S.pops = [];
  }
  function popped() {
    var t = S.world.targets, n = 0;
    if (S.def.arena) return t[0].alive ? 0 : 1;
    for (var i = 0; i < t.length; i++) if (!t[i].alive) n++;
    return n;
  }
  function inHand() { return S.lives - S.flights.length; }
  function canThrow() {
    if (S.phase !== 'play' || S.throwsLeft <= 0 || inHand() <= 0) return false;
    if (S.flights.length >= (S.def.twin ? 2 : 1)) return false;
    return popped() < S.def.need;
  }
  function callout(g, key) {
    if (S.seen[key]) return;
    S.seen[key] = 1;
    S.callout = { key: key, t: 0 };
    g.sfx('select');
  }
  function stageTips(g) {
    var L = S.stage, P = S.def.P;
    if (L === 1) callout(g, 'first');
    else if (L === 2) callout(g, 'curve');
    else if (L === 3) callout(g, 'gold');
    else if (L === 4) callout(g, 'mov');
    else if (L === 5) callout(g, 'walls');
    else if (L === 7) callout(g, 'wind');
    else if (L === 8) callout(g, 'shield');
    else if (L === 10) callout(g, 'twin');
    else if (L === 12) callout(g, 'arena');
    else if (L === 6) callout(g, 'risk');
    else if (P.twin && !S.seen.twin) callout(g, 'twin');
  }

  /* ---------- throwing and catching ---------- */
  function doThrow(g, ax, ay, c) {
    if (!canThrow()) return false;
    var th = makeThrow(ax, ay, c, S.world.wind, S.world.spd);
    var f = newFlight(th, S.st);
    S.flights.push(f);
    S.throwsLeft--;
    S.handPose = 'throw'; S.handAnim = 0;
    g.sfx('whoosh');
    TA.tone({ f: 220, f2: 520, d: 0.16, type: 'triangle', v: 0.1 });
    g.fx.spray(HX, HY, COL.out, 8, Math.atan2(th.fy, th.fx), 0.8, 160, 0);
    return true;
  }
  function catchable(f) {
    if (f.state === 'hover') return Math.hypot(f.pos.x - HX, f.pos.y - HY) < RC + 14;
    if (f.state !== 'fly') return false;
    var ret = f.dir < 0 ? f.u < 0.3 : f.u > 0.7;
    return ret && Math.hypot(f.pos.x - HX, f.pos.y - HY) < RC;
  }
  function nearing(f) {
    if (f.state !== 'fly') return false;
    var ret = f.dir < 0 ? f.u < 0.35 : f.u > 0.6;
    return ret && Math.hypot(f.pos.x - HX, f.pos.y - HY) < RC * 2.6;
  }
  /* a press: catch if one is catchable; a press just too early fumbles */
  function tryCatch(g) {
    if (S.phase !== 'play' && S.phase !== 'clear') return false;
    var best = null, i, f;
    for (i = 0; i < S.flights.length; i++) { f = S.flights[i]; if (catchable(f) && (!best || f.state === 'hover')) best = f; }
    if (best && S.fumble <= 0) { doCatch(g, best); return true; }
    if (best && S.fumble > 0) return true;
    // a press just too early fumbles, unless a second throw is possible (then it aims)
    if (S.phase === 'play' && canThrow()) return false;
    for (i = 0; i < S.flights.length; i++) if (nearing(S.flights[i])) {
      if (S.fumble <= 0) {
        S.fumble = 0.3; g.sfx('miss');
        g.fx.text(HX + 92, HY - 6, 'Too soon!', '#ffb3d1', 15);
      }
      return true;
    }
    return false;
  }
  function doCatch(g, f) {
    var clean = f.state === 'hover' ? f.hv < 0.16 : Math.hypot(f.pos.x - HX, f.pos.y - HY) < 26;
    f.state = 'caught';
    S.streak = Math.min(10, S.streak + 1);
    S.catches++;
    var pts = 5 * S.streak + (clean ? 15 : 0) + Math.round(riskOf(f.th) * 30);
    g.addScore(pts);
    S.handPose = 'catch'; S.handAnim = 0;
    g.sfx('coin', Math.min(9, S.streak));
    if (clean) TA.tone({ f: 1320, d: 0.12, type: 'triangle', v: 0.1, at: 0.05 });
    g.fx.ring(HX, HY, clean ? COL.gold : COL.green, 46, 0.35);
    g.fx.burst(HX, HY, clean ? COL.gold : COL.green, 12, 160, 2.6, 0.45);
    g.fx.text(HX, HY - 70, (clean ? 'Clean catch! +' : 'Caught +') + pts, clean ? COL.gold : COL.green, clean ? 18 : 16);
    g.buzz(12);
    finishFlight(g, f);
  }
  function finishFlight(g, f) {
    if (f.hits > S.bestThrow) S.bestThrow = f.hits;
    if (f.out > 0 && f.back > 0) {
      g.addScore(25);
      g.fx.text(HX, HY - 100, 'DOUBLE! +25', COL.back, 18);
    }
    if (f.hits === 0 && f.state === 'caught' && !f.auto) g.fx.text(HX, HY - 96, 'No chimes', '#9aa6c8', 13);
  }
  function dropLost(g, f) {
    f.state = 'gone';
    S.streak = 0;
    finishFlight(g, f);
    if (S.stage === 1 && S.dropsFree < 2) {
      S.dropsFree++;
      g.fx.text(HX, HY - 80, 'Dropped! Tap as it comes home.', '#ffd6a0', 15);
      g.sfx('miss');
      return;
    }
    S.lives--; S.drops++;
    g.stat('rangs', S.lives);
    g.sfx('hurt'); g.fx.shake(7, 0.3); g.fx.flash('#F472B6', 0.18); g.buzz(60);
    g.fx.text(HX, HY - 80, 'Lost it! -1 boomerang', COL.back, 17);
  }

  /* ---------- update ---------- */
  function chimeTone(n, back, kind) {
    var f = TA.note(Math.min(12, n - 1 + (back ? 2 : 0)), 523);
    TA.tone({ f: f, d: 0.45, type: 'sine', v: 0.2 });
    TA.tone({ f: f * 2, d: 0.25, type: 'triangle', v: 0.06 });
    if (kind === 'gold') TA.tone({ f: f * 1.5, d: 0.3, type: 'triangle', v: 0.08, at: 0.05 });
  }
  function handleEvents(g, f, ev) {
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.k === 'wall') {
        TA.tone({ f: 170, f2: 80, d: 0.14, type: 'square', v: 0.12 }); TA.tone({ noise: true, f: 1400, f2: 200, d: 0.1, v: 0.12 });
        g.fx.burst(e.x, e.y, '#c9b8ff', 10, 180, 2.4, 0.4); g.fx.shake(3, 0.12);
        g.fx.text(e.x, e.y - 18, 'Knocked back', '#c9b8ff', 12);
      } else if (e.k === 'block') {
        TA.tone({ f: 1500, f2: 1100, d: 0.09, type: 'square', v: 0.09 });
        g.fx.burst(e.x, e.y, COL.gold, 10, 200, 2.2, 0.35); g.fx.shake(2.5, 0.1);
        g.fx.text(e.x, e.y - 18, 'Shield!', COL.gold, 13);
      } else if (e.k === 'hit') {
        var tg = S.world.targets[e.id], mult = (e.back ? 2 : 1) * (e.kind === 'gold' ? 3 : 1);
        var pts = 10 * e.n * mult;
        if (e.kind === 'bell') {
          pts = 60 * (e.back ? 2 : 1) + (e.dead ? 400 : 0);
          TA.tone({ f: 196, d: 0.9, type: 'sine', v: 0.32 }); TA.tone({ f: 392, d: 0.6, type: 'triangle', v: 0.1 }); TA.tone({ f: 587, d: 0.5, type: 'sine', v: 0.06, at: 0.03 });
          g.fx.ring(e.x, e.y, COL.gold, 80, 0.5); g.fx.shake(e.dead ? 12 : 6, e.dead ? 0.5 : 0.22); g.fx.hitstop(0.05);
          g.fx.burst(e.x, e.y, COL.gold, e.dead ? 60 : 18, e.dead ? 380 : 220, 3.4, 0.7);
          if (e.dead) { g.fx.flash('#FFD166', 0.4); g.fx.burst(e.x, e.y, COL.back, 40, 300, 3, 0.8); }
        } else {
          chimeTone(e.n, e.back, e.kind);
          var col = e.kind === 'gold' ? COL.gold : (tg.col || COL.out);
          g.fx.burst(e.x, e.y, col, 18, 230, 3, 0.55);
          g.fx.burst(e.x, e.y, '#ffffff', 6, 120, 1.8, 0.35);
          g.fx.ring(e.x, e.y, e.back ? COL.back : col, 38, 0.3);
          g.fx.shake(2 + Math.min(4, e.n), 0.12);
          S.pops.push({ x: e.x, y: e.y, t: 0, col: col });
        }
        g.addScore(pts);
        S.totalHits++; S.hitsStage++;
        g.fx.text(e.x, e.y - 24, (e.back ? 'x2 ' : '') + '+' + pts, e.back ? COL.back : (e.kind === 'gold' ? COL.gold : '#e8fbff'), e.back ? 19 : 16);
        if (e.n >= 3) g.fx.text(e.x, e.y - 46, e.n + ' in one throw!', COL.green, 14);
      }
    }
  }
  function update(g, dt) {
    S.bgT += dt;
    S.phaseT += dt;
    if (S.nextB && !S.nextB.done) S.nextB.run(3);
    if (S.callout) { S.callout.t += dt; if (S.callout.t > 4.2) S.callout = null; }
    if (S.fumble > 0) S.fumble -= dt;
    S.handAnim += dt;
    for (var pi = S.pops.length - 1; pi >= 0; pi--) { S.pops[pi].t += dt; if (S.pops[pi].t > 0.5) S.pops.splice(pi, 1); }
    if (S.phase === 'card') {
      if (S.phaseT > 1.5) { S.phase = 'play'; S.phaseT = 0; stageTips(g); }
      return;
    }
    if (S.phase === 'ending') {
      // fireworks of chime light while the win card shows
      S.endFx = (S.endFx || 0) - dt;
      if (S.endFx <= 0 && S.phaseT < 12) {
        S.endFx = 0.45;
        var ex = 40 + Math.random() * 320, ey = 90 + Math.random() * 120 + (Math.random() < 0.5 ? 0 : 330), ec = [COL.gold, COL.back, COL.out, COL.green][Math.floor(Math.random() * 4)];
        g.fx.burst(ex, ey, ec, 22, 240, 2.8, 0.9); g.fx.ring(ex, ey, ec, 50, 0.5);
        TA.tone({ f: TA.note(Math.floor(Math.random() * 8), 523), d: 0.4, type: 'sine', v: 0.08 });
      }
      return;
    }
    if (S.phase === 'play' || S.phase === 'clear') S.st += dt;
    // keyboard aiming
    if (S.phase === 'play') {
      var k = g.keys, sp = 250 * dt;
      if (k.ArrowLeft) { S.kb.x -= sp; S.kb.on = true; }
      if (k.ArrowRight) { S.kb.x += sp; S.kb.on = true; }
      if (k.ArrowUp) { S.kb.y -= sp; S.kb.on = true; }
      if (k.ArrowDown) { S.kb.y += sp; S.kb.on = true; }
      if (k.KeyA || k.KeyQ || k.KeyZ) { S.kb.c -= 170 * dt; S.kb.on = true; }
      if (k.KeyD || k.KeyE || k.KeyX) { S.kb.c += 170 * dt; S.kb.on = true; }
      S.kb.x = C(S.kb.x, AX0, AX1); S.kb.y = C(S.kb.y, AY0, AY1); S.kb.c = C(S.kb.c, -CABS, CABS);
    }
    // flights
    S.whirT -= dt;
    for (var i = S.flights.length - 1; i >= 0; i--) {
      var f = S.flights[i];
      f.spin += dt * (f.state === 'drop' ? 8 : 22);
      if (f.state === 'fly') {
        var ev = [];
        advance(f, dt, S.world, ev, 0);
        handleEvents(g, f, ev);
        f.trail.push({ x: f.pos.x, y: f.pos.y, back: f.dir < 0 || f.u > 0.5 });
        if (f.trail.length > 18) f.trail.shift();
        if (S.whirT <= 0) { S.whirT = 0.2; TA.tone({ f: 300 + 80 * Math.sin(f.spin), d: 0.05, type: 'triangle', v: 0.025 }); }
      } else if (f.state === 'hover') {
        f.hv += dt;
        f.pos.x = HX + f.th.wind * 80 * f.hv;
        f.pos.y = HY + Math.sin(f.hv * 14) * 2 + 18 * f.hv;
        f.trail.push({ x: f.pos.x, y: f.pos.y, back: true }); if (f.trail.length > 18) f.trail.shift();
        if (f.auto) { doCatch(g, f); }
        else if (f.hv > f.hvMax) { f.state = 'drop'; f.vy = 60; f.dropT = 0; g.sfx('miss'); }
      } else if (f.state === 'drop') {
        f.dropT += dt; f.vy += 900 * dt; f.pos.y += f.vy * dt; f.pos.x += f.th.wind * 60 * dt;
        if (f.trail.length) f.trail.shift();
        if (f.pos.y > GROUND + 18 && !f.landed) { f.landed = true; g.fx.burst(f.pos.x, GROUND + 18, '#7d86a8', 10, 120, 2, 0.4); TA.tone({ noise: true, f: 500, f2: 120, d: 0.08, v: 0.1 }); }
        if (f.dropT > 0.55) dropLost(g, f);
      }
      if (f.state === 'caught' || f.state === 'gone') S.flights.splice(i, 1);
    }
    // stage state
    if (S.phase === 'play') {
      if (popped() >= S.def.need) {
        S.flights.forEach(function (fl) { fl.auto = true; if (fl.state === 'drop') { fl.state = 'caught'; } });
        S.phase = 'clear'; S.phaseT = 0; S.aim = null;
        stageClear(g);
      } else if (S.lives <= 0) {
        endRun(g, 'Out of boomerangs.');
      } else if (S.throwsLeft <= 0 && S.flights.length === 0) {
        S.phase = 'fail'; S.phaseT = 0; S.aim = null;
        S.lives--; S.streak = 0;
        g.stat('rangs', S.lives);
        [5, 3, 1].forEach(function (s, j) { TA.tone({ f: TA.note(s, 262), d: 0.22, type: 'triangle', v: 0.16, at: j * 0.12 }); });
        g.fx.shake(5, 0.25);
      }
    } else if (S.phase === 'clear') {
      if (S.phaseT > 2.1 && S.flights.length === 0) {
        if (S.stage === FINAL && !S.beat) { S.beat = true; S.phase = 'ending'; S.phaseT = 0; arenaWin(g); }
        else nextStage(g);
      }
    } else if (S.phase === 'fail') {
      if (S.phaseT > 1.9) {
        if (S.lives <= 0) endRun(g, 'Out of throws and out of boomerangs.');
        else { resetStage(g); S.phase = 'card'; S.phaseT = 0; }
      }
    }
  }
  function stageClear(g) {
    var spare = S.throwsLeft, bonus = 100 * S.stage + 50 * spare;
    if (S.def.arena) bonus += S.stage === FINAL ? 1500 : 800;
    S.clearInfo = { spare: spare, bonus: bonus };
    g.addScore(bonus);
    var refill = S.lives < MAXL;
    if (refill) { S.lives++; g.stat('rangs', S.lives); }
    S.clearInfo.refill = refill;
    g.sfx('win');
    g.fx.flash(ZONES[zoneOf(S.stage)].acc, 0.15);
    for (var i = 0; i < 4; i++) g.fx.burst(60 + i * 93, 140 + (i % 2) * 60, [COL.out, COL.back, COL.gold, COL.green][i], 16, 240, 3, 0.8);
  }
  function arenaWin(g) {
    [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'triangle', v: 0.16, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.4, type: 'sine', v: 0.12, at: i * 0.1 }); });
    g.fx.flash('#FFD166', 0.35); g.fx.shake(6, 0.4);
    for (var i = 0; i < 8; i++) g.fx.burst(40 + i * 46, 120 + (i % 3) * 70, [COL.gold, COL.back, COL.out, COL.green][i % 4], 22, 280, 3.4, 1);
  }
  function nextStage(g) { loadStage(g, S.stage + 1); }
  function endRun(g, why) {
    if (S.ended) return;
    S.ended = true;
    S.phase = 'over';
    var reached = S.stage <= FINAL ? 'Stage ' + S.stage : 'Encore ' + (S.stage - FINAL);
    g.over({
      title: S.beat ? 'Arena champion' : 'Game Over',
      message: why + (S.beat ? ' You beat the Great Bell.' : ' Reached ' + reached + (S.stage < FINAL ? ' of ' + FINAL + '.' : '.')),
      stats: [['Stage', S.stage <= FINAL ? S.stage + '/' + FINAL : 'E' + (S.stage - FINAL)], ['Chimes', S.totalHits], ['Best throw', S.bestThrow], ['Catches', S.catches]]
    });
  }

  /* ---------- aim preview ---------- */
  function aimThrow() {
    if (S.aim) return makeThrow(S.aim.ax, S.aim.ay, S.aim.c, S.world.wind, S.world.spd);
    if (S.kb.on && canThrow()) return makeThrow(S.kb.x, S.kb.y, S.kb.c, S.world.wind, S.world.spd);
    return null;
  }
  function predict(th) {
    var w = cloneWorld(S.world);
    var f = newFlight(th, S.st), ev = [], pts = [], p = { x: 0, y: 0 }, steps = 0;
    var bounceAt = null;
    // walk the flight in small pieces, keeping points for the dots
    while (f.state === 'fly' && steps++ < 600) {
      var before = f.dir;
      advance(f, 0.02, w, ev, 0);
      pts.push({ x: f.pos.x, y: f.pos.y, back: f.dir < 0 || f.u > 0.5 });
      if (before > 0 && f.dir < 0 && !bounceAt) bounceAt = { x: f.pos.x, y: f.pos.y };
    }
    return { pts: pts, ev: ev, bounce: bounceAt };
  }

  /* ---------- input ---------- */
  function downAt(g, p, e) {
    if (S.phase === 'card') { if (S.phaseT > 0.35) { S.phase = 'play'; S.phaseT = 0; stageTips(g); } return; }
    if (S.phase === 'ending') { if (S.phaseT > 1.2) { nextStage(g); } return; }
    if (S.phase === 'clear' || S.phase === 'fail') { tryCatch(g); return; }
    if (S.phase !== 'play') return;
    if (tryCatch(g)) { S.consumed = true; return; }
    S.consumed = false;
    if (!canThrow()) { if (S.flights.length) g.sfx('tick'); return; }
    if (p.y > GROUND - 30) { return; }
    S.aim = { ax: C(p.x, AX0, AX1), ay: C(p.y, AY0, AY1), px: p.x, py: p.y, c: 0, cancel: false };
    S.kb.on = false;
    S.handPose = 'aim'; S.handAnim = 0;
    g.sfx('click');
  }
  function moveAt(g, p) {
    if (!S.aim) return;
    var dx = p.x - S.aim.px;
    S.aim.c = dx * CURVE_GAIN;
    S.aim.cancel = p.y > GROUND - 6;
  }
  function upAt(g, p) {
    if (!S.aim) return;
    var a = S.aim; S.aim = null;
    if (a.cancel) { g.sfx('tick'); S.handPose = 'idle'; return; }
    doThrow(g, a.ax, a.ay, a.c);
  }
  function keyAct(g) {
    if (S.phase === 'card') { if (S.phaseT > 0.35) { S.phase = 'play'; S.phaseT = 0; stageTips(g); } return; }
    if (S.phase === 'ending') { if (S.phaseT > 1.2) nextStage(g); return; }
    if (tryCatch(g)) return;
    if (S.phase !== 'play') return;
    if (canThrow()) {
      if (!S.kb.on) { S.kb.on = true; g.sfx('click'); return; }
      doThrow(g, S.kb.x, S.kb.y, S.kb.c);
    }
  }

  /* ---------- drawing ---------- */
  var bgCache = {};
  function bgFor(zi) {
    if (bgCache[zi]) return bgCache[zi];
    var z = ZONES[zi], c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), r = TA.rng(91 + zi * 13);
    var gr = x.createLinearGradient(0, 0, 0, GROUND);
    gr.addColorStop(0, z.sky0); gr.addColorStop(1, z.sky1);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // stars
    for (var i = 0; i < 90; i++) {
      x.globalAlpha = 0.2 + r() * 0.55; x.fillStyle = r() < 0.2 ? '#ffe7c4' : '#dfe8ff';
      x.beginPath(); x.arc(r() * W, r() * 420, 0.4 + r() * 1.1, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
    // moon
    var mx = zi % 2 ? 320 : 86, my = 120;
    var mg = x.createRadialGradient(mx, my, 4, mx, my, 120);
    mg.addColorStop(0, 'rgba(255,240,210,0.30)'); mg.addColorStop(1, 'rgba(255,240,210,0)');
    x.fillStyle = mg; x.fillRect(0, 0, W, H);
    x.fillStyle = '#f6ecd6'; x.beginPath(); x.arc(mx, my, 22, 0, TAU); x.fill();
    x.fillStyle = z.sky1; x.globalAlpha = 0.55; x.beginPath(); x.arc(mx + 9, my - 5, 19, 0, TAU); x.fill(); x.globalAlpha = 1;
    // far hills
    function hills(base, amp, col, seed) {
      var rr = TA.rng(seed);
      x.fillStyle = col; x.beginPath(); x.moveTo(0, GROUND);
      var a1 = rr() * 6, a2 = rr() * 6;
      for (var hx = 0; hx <= W; hx += 8) x.lineTo(hx, base - amp * (0.6 * Math.sin(hx / 70 + a1) + 0.4 * Math.sin(hx / 31 + a2)));
      x.lineTo(W, GROUND); x.closePath(); x.fill();
    }
    hills(500, 36, z.hill0, 5 + zi);
    hills(548, 26, z.hill1, 17 + zi);
    if (zi === 1 || zi === 4) { // ruin columns on the far hill
      x.fillStyle = z.hill0;
      [[40, 70], [70, 50], [330, 80], [356, 56]].forEach(function (c2) { x.fillRect(c2[0], 520 - c2[1], 14, c2[1]); x.fillRect(c2[0] - 4, 520 - c2[1] - 6, 22, 6); });
    }
    // field glow and range rings around the hand
    var fg = x.createRadialGradient(HX, HY, 20, HX, HY, 520);
    fg.addColorStop(0, z.glow); fg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fg; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(180,200,255,0.06)'; x.lineWidth = 1; x.setLineDash([3, 7]);
    for (var rr2 = 120; rr2 <= 480; rr2 += 120) { x.beginPath(); x.arc(HX, HY, rr2, PI * 1.02, PI * 1.98); x.stroke(); }
    x.setLineDash([]);
    // ground
    var gg = x.createLinearGradient(0, GROUND, 0, H);
    gg.addColorStop(0, '#0d1424'); gg.addColorStop(1, '#070a12');
    x.fillStyle = gg; x.fillRect(0, GROUND, W, H - GROUND);
    x.strokeStyle = z.acc; x.globalAlpha = 0.35; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(0, GROUND); x.lineTo(W, GROUND); x.stroke(); x.globalAlpha = 1;
    bgCache[zi] = c; return c;
  }
  var flies = null, grass = null;
  function decor() {
    if (flies) return;
    var r = TA.rng(5);
    flies = []; for (var i = 0; i < 16; i++) flies.push({ x: r() * W, y: 80 + r() * 460, p: r() * 6, s: 0.4 + r() * 0.8 });
    grass = []; for (var j = 0; j < 46; j++) grass.push({ x: r() * W, h: 6 + r() * 12, p: r() * 6 });
  }
  function drawBg(ctx, t) {
    decor();
    var zi = zoneOf(S ? S.stage : 1), z = ZONES[zi];
    ctx.drawImage(bgFor(zi), 0, 0);
    // twinkles
    for (var i = 0; i < 10; i++) {
      var a = 0.5 + 0.5 * Math.sin(t * (1.3 + i * 0.2) + i * 3.1);
      ctx.globalAlpha = a * 0.7; ctx.fillStyle = '#ffffff';
      var sx = (i * 97 + 31) % W, sy = (i * 61 + 23) % 380 + 20;
      ctx.fillRect(sx - 2.5, sy - 0.5, 5, 1); ctx.fillRect(sx - 0.5, sy - 2.5, 1, 5);
    }
    ctx.globalAlpha = 1;
    // fireflies
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < flies.length; k++) {
      var fl = flies[k], fx = fl.x + Math.sin(t * fl.s + fl.p) * 26, fy = fl.y + Math.cos(t * fl.s * 0.8 + fl.p) * 18;
      if (S && S.world && S.world.wind) fx = (fx + t * S.world.wind * 30 + W * 4) % W;
      var al = 0.3 + 0.3 * Math.sin(t * 2 + fl.p);
      ctx.globalAlpha = al; ctx.fillStyle = k % 3 ? z.acc : COL.green;
      ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = al * 0.25; ctx.beginPath(); ctx.arc(fx, fy, 5, 0, TAU); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
    // wind streaks
    if (S && S.world && S.world.wind) {
      var wd = S.world.wind;
      ctx.strokeStyle = 'rgba(220,235,255,0.16)'; ctx.lineWidth = 1.5;
      for (var s = 0; s < 14; s++) {
        var len = 30 + (s % 4) * 12, yy = 80 + (s * 37) % 440, xx = ((s * 83 + t * 160 * wd) % (W + 80) + W + 80) % (W + 80) - 40;
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx - wd * len / 2, yy - 3, xx - wd * len, yy); ctx.stroke();
      }
    }
    // grass
    ctx.strokeStyle = 'rgba(120,200,160,0.35)'; ctx.lineWidth = 1.4;
    for (var j = 0; j < grass.length; j++) {
      var gb = grass[j], sway = Math.sin(t * 1.6 + gb.p) * 3 + (S && S.world ? S.world.wind * 4 : 0);
      ctx.beginPath(); ctx.moveTo(gb.x, GROUND + 2); ctx.quadraticCurveTo(gb.x + sway * 0.4, GROUND - gb.h * 0.5, gb.x + sway, GROUND - gb.h); ctx.stroke();
    }
  }
  function drawWall(ctx, wl) {
    ctx.save();
    TA.glow(ctx, wl.x + wl.w / 2, wl.y + wl.h / 2, Math.max(wl.w, wl.h) * 0.8, '#8B5CF6', 0.18);
    var gr = ctx.createLinearGradient(wl.x, wl.y, wl.x, wl.y + wl.h);
    gr.addColorStop(0, '#2b2348'); gr.addColorStop(1, '#17122c');
    ctx.fillStyle = gr; TA.rrect(ctx, wl.x, wl.y, wl.w, wl.h, 4); ctx.fill();
    ctx.strokeStyle = '#a58bff'; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.85; ctx.stroke();
    // stone seams
    ctx.globalAlpha = 0.35; ctx.strokeStyle = '#c9b8ff'; ctx.lineWidth = 1;
    if (wl.w > wl.h) for (var x = wl.x + 22; x < wl.x + wl.w - 6; x += 24) { ctx.beginPath(); ctx.moveTo(x, wl.y + 3); ctx.lineTo(x, wl.y + wl.h - 3); ctx.stroke(); }
    else for (var y = wl.y + 22; y < wl.y + wl.h - 6; y += 24) { ctx.beginPath(); ctx.moveTo(wl.x + 3, y); ctx.lineTo(wl.x + wl.w - 3, y); ctx.stroke(); }
    ctx.restore();
  }
  function chimePath(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.3); ctx.lineTo(r * 0.72, -r * 0.45); ctx.lineTo(r * 0.72, r * 0.45);
    ctx.lineTo(0, r * 1.3); ctx.lineTo(-r * 0.72, r * 0.45); ctx.lineTo(-r * 0.72, -r * 0.45); ctx.closePath();
  }
  function drawTarget(ctx, o, t, hl) {
    var p = tpos(o, S.st, { x: 0, y: 0 });
    if (o.w) { // track
      ctx.save(); ctx.strokeStyle = 'rgba(160,190,255,0.22)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(o.x0 - o.mx, o.y0 - o.my); ctx.lineTo(o.x0 + o.mx, o.y0 + o.my); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(160,190,255,0.35)';
      ctx.beginPath(); ctx.arc(o.x0 - o.mx, o.y0 - o.my, 3, 0, TAU); ctx.arc(o.x0 + o.mx, o.y0 + o.my, 3, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (!o.alive) return;
    if (o.kind === 'bell') { drawBell(ctx, o, p, t); return; }
    var bob = Math.sin(t * 2.2 + o.id * 1.7) * 2.5, x = p.x, y = p.y + bob, r = o.r;
    var col = o.kind === 'gold' ? COL.gold : o.col;
    TA.glow(ctx, x, y, r * 3, col, 0.32);
    if (hl) {
      ctx.save(); ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 10); ctx.strokeStyle = hl.back ? COL.back : '#ffffff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r + 9, 0, TAU); ctx.stroke(); ctx.restore();
      if (hl.back) TA.text(ctx, 'x2', x + r + 12, y - r - 6, 12, COL.back, 'center', '900');
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.4 + o.id) * 0.08);
    // hanging thread
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -r * 1.3); ctx.lineTo(0, -r * 1.3 - 9); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -r * 1.3 - 11, 2.2, 0, TAU); ctx.stroke();
    var gr = ctx.createLinearGradient(-r, -r, r, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, '#0b1430');
    ctx.fillStyle = gr; chimePath(ctx, r); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.3); ctx.lineTo(0, r * 1.3); ctx.moveTo(-r * 0.72, -r * 0.45); ctx.lineTo(0, 0); ctx.lineTo(r * 0.72, -r * 0.45); ctx.stroke();
    ctx.globalAlpha = 1;
    if (o.kind === 'gold') {
      var tw = 0.6 + 0.4 * Math.sin(t * 5 + o.id);
      ctx.fillStyle = '#fff'; ctx.globalAlpha = tw;
      ctx.fillRect(r * 0.5 - 0.7, -r - 6, 1.4, 10); ctx.fillRect(r * 0.5 - 5, -r - 1.7, 10, 1.4); ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (o.shield != null) {
      ctx.save(); ctx.translate(x, y);
      var sp = Math.acos(0.35);
      ctx.strokeStyle = '#2a3c78'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, r + 9, o.shield - sp, o.shield + sp); ctx.stroke();
      ctx.strokeStyle = '#9fc6ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, r + 9, o.shield - sp, o.shield + sp); ctx.stroke();
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, r + 13, o.shield - sp, o.shield + sp); ctx.stroke();
      ctx.restore();
    }
  }
  function drawBell(ctx, o, p, t) {
    var x = p.x, y = p.y, r = o.r;
    TA.glow(ctx, x, y, r * 4, COL.gold, 0.35);
    // plates
    for (var i = 0; i < o.plates.length; i++) {
      var a = o.plates[i] + o.spin * S.st;
      ctx.strokeStyle = '#3b2a6a'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y, r + RB + 2, a - o.span / 2, a + o.span / 2); ctx.stroke();
      ctx.strokeStyle = '#b99cff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, r + RB + 2, a - o.span / 2, a + o.span / 2); ctx.stroke();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.3) * 0.06);
    var gr = ctx.createLinearGradient(-r, -r, r, r);
    gr.addColorStop(0, '#fff3c4'); gr.addColorStop(0.45, COL.gold); gr.addColorStop(1, '#6a3d10');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, r * 0.75);
    ctx.quadraticCurveTo(-r * 0.75, r * 0.1, -r * 0.6, -r * 0.45);
    ctx.quadraticCurveTo(0, -r * 1.25, r * 0.6, -r * 0.45);
    ctx.quadraticCurveTo(r * 0.75, r * 0.1, r * 0.9, r * 0.75);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, r * 0.88, r * 0.16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a3a14'; ctx.fillRect(-r * 0.95, r * 0.7, r * 1.9, 4);
    ctx.restore();
    for (var k = 0; k < o.max; k++) {
      var on = k < o.hp;
      ctx.fillStyle = on ? COL.gold : 'rgba(255,209,102,0.18)';
      ctx.beginPath(); ctx.arc(x - (o.max - 1) * 7 + k * 14, y + r + 26, 4.5, 0, TAU); ctx.fill();
    }
  }
  function drawRang(ctx, x, y, ang, col, sc, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc || 1, sc || 1);
    ctx.globalAlpha = a == null ? 1 : a;
    TA.glow(ctx, 0, 0, 26, col, 0.55);
    ctx.beginPath();
    ctx.moveTo(-14, -9); ctx.quadraticCurveTo(-2, -6, 3, 3); ctx.quadraticCurveTo(-4, -1, -15, -3); ctx.closePath();
    ctx.moveTo(14, -9); ctx.quadraticCurveTo(2, -6, -3, 3); ctx.quadraticCurveTo(4, -1, 15, -3); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  function drawThrower(ctx, t) {
    var x = HX, by = GROUND + 6, bob = Math.sin(t * 2.4) * 1.2;
    var pose = S ? S.handPose : 'idle', pa = S ? S.handAnim : 1;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x, by + 26, 22, 5, 0, 0, TAU); ctx.fill();
    // legs
    ctx.strokeStyle = '#2b3566'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 6, by + 10); ctx.lineTo(x - 8, by + 25); ctx.moveTo(x + 6, by + 10); ctx.lineTo(x + 8, by + 25); ctx.stroke();
    // cloak
    var gr = ctx.createLinearGradient(x, by - 22, x, by + 14);
    gr.addColorStop(0, '#6d4bd8'); gr.addColorStop(1, '#2a1f63');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(x - 9, by - 18 + bob); ctx.lineTo(x + 9, by - 18 + bob); ctx.lineTo(x + 17, by + 13); ctx.lineTo(x - 17, by + 13); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b39bff'; ctx.lineWidth = 1.5; ctx.stroke();
    // scarf blowing
    var wind = S && S.world ? S.world.wind : 0;
    ctx.strokeStyle = COL.back; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 4, by - 16 + bob); ctx.quadraticCurveTo(x + 14 + wind * 6, by - 18 + Math.sin(t * 6) * 3, x + 22 + wind * 10, by - 12 + Math.sin(t * 6 + 1) * 4); ctx.stroke();
    // head
    var hy = by - 28 + bob;
    ctx.fillStyle = '#1a2148'; ctx.beginPath(); ctx.arc(x, hy, 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8fa6ff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = COL.out; TA.rrect(ctx, x - 7, hy - 3, 14, 4.5, 2); ctx.fill();
    TA.glow(ctx, x, hy - 1, 14, COL.out, 0.35);
    // arm to the hand
    var hx = HX, hy2 = HY;
    if (pose === 'throw' && pa < 0.3) { hx = HX + 14 * (1 - pa / 0.3); hy2 = HY - 10 * (1 - pa / 0.3); }
    if (pose === 'aim') { hx = HX - 6; hy2 = HY + 6; }
    ctx.strokeStyle = '#4b3aa8'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(x + 7, by - 14 + bob); ctx.quadraticCurveTo(x + 14, hy2 + 18, hx + 3, hy2 + 8); ctx.stroke();
    ctx.fillStyle = '#c7d2ff'; ctx.beginPath(); ctx.arc(hx + 3, hy2 + 7, 3.4, 0, TAU); ctx.fill();
    if (pose === 'catch' && pa < 0.3) { ctx.strokeStyle = COL.green; ctx.globalAlpha = 1 - pa / 0.3; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx + 3, hy2 + 7, 8 + pa * 40, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  function drawPreview(ctx, th, t) {
    var pr = predict(th);
    var hits = {};
    pr.ev.forEach(function (e) { if (e.k === 'hit' && !S.world.targets[e.id].w) hits[e.id] = { back: e.back }; });
    var acc = 0, last = { x: HX, y: HY };
    for (var i = 0; i < pr.pts.length; i++) {
      var q = pr.pts[i];
      acc += Math.hypot(q.x - last.x, q.y - last.y); last = q;
      if (acc < 11) continue;
      acc = 0;
      var a = 0.85 - 0.35 * (i / pr.pts.length);
      ctx.globalAlpha = a; ctx.fillStyle = q.back ? COL.back : COL.out;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.back ? 2.6 : 3, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (pr.bounce) {
      ctx.strokeStyle = '#ffd6a0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pr.bounce.x, pr.bounce.y, 8, 0, TAU); ctx.stroke();
      TA.text(ctx, 'back', pr.bounce.x, pr.bounce.y - 16, 11, '#ffd6a0', 'center', '800');
    }
    // apex marker
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(th.ax, th.ay, 7 + Math.sin(t * 8), 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(th.ax - 12, th.ay); ctx.lineTo(th.ax - 5, th.ay); ctx.moveTo(th.ax + 5, th.ay); ctx.lineTo(th.ax + 12, th.ay); ctx.stroke();
    return hits;
  }
  function draw(g, ctx) {
    var t = S ? S.bgT : 0;
    drawBg(ctx, t);
    if (!S || !S.world) return;
    S.world.walls.forEach(function (wl) { drawWall(ctx, wl); });
    var th = (S.phase === 'play') ? aimThrow() : null;
    var hits = {};
    if (th) hits = drawPreview(ctx, th, t);
    S.world.targets.forEach(function (o) { drawTarget(ctx, o, t, hits[o.id]); });
    for (var i = 0; i < S.pops.length; i++) {
      var pp = S.pops[i], k = pp.t / 0.5;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = pp.col; ctx.lineWidth = 2;
      for (var s = 0; s < 6; s++) { var a = s * TAU / 6 + k; ctx.beginPath(); ctx.moveTo(pp.x + Math.cos(a) * 8 * (1 + k * 3), pp.y + Math.sin(a) * 8 * (1 + k * 3)); ctx.lineTo(pp.x + Math.cos(a) * 14 * (1 + k * 3), pp.y + Math.sin(a) * 14 * (1 + k * 3)); ctx.stroke(); }
      ctx.restore();
    }
    // catch ring
    var any = S.flights.some(catchable), near = S.flights.some(nearing);
    if (S.flights.length) {
      ctx.save();
      var pulse = 0.5 + 0.5 * Math.sin(t * 14);
      ctx.strokeStyle = any ? COL.green : near ? 'rgba(163,230,53,0.45)' : 'rgba(163,230,53,0.14)';
      ctx.lineWidth = any ? 3 + pulse * 2 : 2; ctx.setLineDash(any ? [] : [5, 7]);
      ctx.beginPath(); ctx.arc(HX, HY, RC, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (any) TA.text(ctx, 'TAP!', HX, HY - RC - 14, 20 + pulse * 3, COL.green, 'center', '900');
      ctx.restore();
    }
    drawThrower(ctx, t);
    // boomerang in hand
    if (S.phase !== 'over' && inHand() > 0 && S.flights.length < (S.def.twin ? 2 : 1) && S.throwsLeft > 0) {
      drawRang(ctx, HX + 3, HY - 2 + Math.sin(t * 3) * 1.5, -0.3 + Math.sin(t * 2) * 0.1, COL.out, 0.8, 0.95);
    }
    // flying boomerangs
    S.flights.forEach(function (f) {
      for (var j = 1; j < f.trail.length; j++) {
        var a = f.trail[j - 1], b = f.trail[j];
        ctx.globalAlpha = j / f.trail.length * 0.7; ctx.strokeStyle = b.back ? COL.back : COL.out; ctx.lineWidth = 1 + j / f.trail.length * 5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      var back = f.dir < 0 || f.u > 0.5 || f.state !== 'fly';
      drawRang(ctx, f.pos.x, f.pos.y, f.spin, back ? COL.back : COL.out, 1, f.state === 'drop' ? Math.max(0, 1 - f.dropT / 0.55) : 1);
    });
  }
  function panel(ctx, x, y, w, h, col, a) {
    ctx.save(); ctx.globalAlpha = a == null ? 1 : a;
    ctx.fillStyle = 'rgba(8,10,18,0.84)'; TA.rrect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  function goalText() {
    var d = S.def;
    if (d.arena) return 'Ring the Great Bell ' + d.lay.targets[0].max + ' times';
    return d.need === d.lay.targets.length ? 'Hit all ' + d.need + ' chimes' : 'Hit ' + d.need + ' of ' + d.lay.targets.length + ' chimes';
  }
  function stageName() { return S.stage <= FINAL ? (S.stage === FINAL ? 'FINAL ARENA' : 'STAGE ' + S.stage) : 'ENCORE ' + (S.stage - FINAL); }
  function drawTop(g, ctx) {
    if (!S || !S.def) return;
    var t = S.bgT, z = ZONES[zoneOf(S.stage)];
    // top band
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fillRect(0, 0, W, TOPB);
    ctx.fillStyle = z.acc; ctx.globalAlpha = 0.5; ctx.fillRect(0, TOPB - 1, W, 1); ctx.globalAlpha = 1;
    TA.text(ctx, stageName(), 12, 16, 12, z.acc, 'left', '900');
    var prog = S.def.arena ? (S.def.lay.targets[0].max - S.world.targets[0].hp) + ' / ' + S.def.lay.targets[0].max : popped() + ' / ' + S.def.need;
    TA.text(ctx, goalText(), 12, 36, 14, '#e8ecff', 'left', '800');
    TA.text(ctx, prog, W - 12, 16, 15, '#ffffff', 'right', '900');
    // throws pips
    var n = S.throwsLeft, tot = S.def.budget;
    TA.text(ctx, 'THROWS', W - 12 - Math.min(tot, 9) * 13 - 6, 37, 10, '#9aa6c8', 'right', '800');
    for (var i = 0; i < Math.min(tot, 9); i++) {
      var on = i < n;
      ctx.fillStyle = on ? COL.out : 'rgba(53,217,242,0.16)';
      ctx.beginPath(); ctx.arc(W - 16 - i * 13, 37, 4.2, 0, TAU); ctx.fill();
    }
    // wind gauge
    if (S.world.wind) {
      var wd = S.world.wind, cx = W / 2 + 40;
      TA.text(ctx, 'WIND', cx - 34, 16, 10, '#9aa6c8', 'center', '800');
      ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = 2;
      var len = 14 + Math.abs(wd) * 18;
      ctx.beginPath(); ctx.moveTo(cx - wd * len / 2 * 1, 16); ctx.lineTo(cx + wd * len / 2, 16); ctx.lineTo(cx + wd * len / 2 - wd * 6, 11); ctx.moveTo(cx + wd * len / 2, 16); ctx.lineTo(cx + wd * len / 2 - wd * 6, 21); ctx.stroke();
    }
    // lives: boomerangs in the bag (bottom left)
    TA.text(ctx, 'BOOMERANGS', 12, GROUND + 14, 9, '#9aa6c8', 'left', '800');
    for (var k = 0; k < MAXL; k++) drawRang(ctx, 22 + k * 26, GROUND + 28, -0.3, k < S.lives ? COL.out : '#39405e', 0.62, k < S.lives ? 1 : 0.5);
    // streak (bottom right)
    if (S.streak > 1) TA.text(ctx, 'Catch streak x' + S.streak, W - 12, GROUND + 22, 12, COL.green, 'right', '800');
    // catch meter while aiming
    var th = S.phase === 'play' ? aimThrow() : null;
    if (th) {
      var rk = riskOf(th), lbl = rk < 0.34 ? 'easy' : rk < 0.7 ? 'tricky' : 'hard', col = rk < 0.34 ? COL.green : rk < 0.7 ? COL.gold : COL.back;
      var mx = W - 112, my = GROUND + 12;
      panel(ctx, mx - 6, my - 10, 106, 28, col, 0.95);
      TA.text(ctx, 'Catch: ' + lbl, mx + 47, my + 4, 12, col, 'center', '900');
      if (S.aim && S.aim.cancel) TA.text(ctx, 'Let go here to cancel', W / 2, GROUND - 14, 13, '#ffd6a0', 'center', '800');
    }
    // first-throw pointer on stage 1
    if (S.stage === 1 && S.phase === 'play' && S.totalHits === 0 && !S.aim && S.flights.length === 0) {
      var tg = S.world.targets.filter(function (o) { return o.alive; })[0];
      if (tg) {
        var pr = 0.5 + 0.5 * Math.sin(t * 5);
        ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.5 + 0.4 * pr; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tg.x0, tg.y0, 30 + pr * 6, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
        TA.text(ctx, 'Touch it', tg.x0, tg.y0 + 48, 14, '#ffffff', 'center', '800');
      }
    }
    // callout: compact, and see-through while you aim or a boomerang flies
    if (S.callout) {
      var c = S.callout, tip = TIPS[c.key], a = C(c.t / 0.25, 0, 1) * C((4.2 - c.t) / 0.4, 0, 1);
      if (S.aim || S.flights.some(function (fl) { return fl.state === 'fly'; })) a *= 0.35;
      var py = 58 + (1 - C(c.t / 0.25, 0, 1)) * -8, cc = c.key === 'arena' ? COL.gold : z.acc;
      var nl = wrapLines(ctx, tip.s, W - 44, 12).length, ph = 34 + nl * 15;
      panel(ctx, 14, py, W - 28, ph, cc, a);
      ctx.save(); ctx.globalAlpha = a;
      TA.text(ctx, tip.t, W / 2, py + 14, 13, cc, 'center', '900');
      wrapText(ctx, tip.s, W / 2, py + 27 + nl * 7.5, W - 44, 12, '#e8ecff');
      ctx.restore();
    }
    // phase cards
    if (S.phase === 'card') {
      var a2 = C(S.phaseT / 0.2, 0, 1) * C((1.5 - S.phaseT) / 0.25, 0, 1);
      panel(ctx, 50, 230, W - 100, 132, z.acc, a2);
      ctx.save(); ctx.globalAlpha = a2;
      TA.text(ctx, stageName(), W / 2, 258, 13, z.acc, 'center', '900');
      TA.text(ctx, S.stage === FINAL ? 'The Great Bell' : S.stage > FINAL ? 'Keep it going' : z.name, W / 2, 284, 22, '#ffffff', 'center', '900');
      TA.text(ctx, goalText(), W / 2, 314, 15, '#e8ecff', 'center', '800');
      TA.text(ctx, S.def.budget + ' throws', W / 2, 338, 13, '#9aa6c8', 'center', '800');
      ctx.restore();
    } else if (S.phase === 'clear') {
      var a3 = C(S.phaseT / 0.2, 0, 1);
      panel(ctx, 50, 236, W - 100, 120, COL.green, a3);
      ctx.save(); ctx.globalAlpha = a3;
      TA.text(ctx, S.def.arena ? 'BELL RUNG!' : 'STAGE CLEAR', W / 2, 264, 22, COL.green, 'center', '900');
      TA.text(ctx, '+' + S.clearInfo.bonus + ' bonus', W / 2, 294, 16, '#ffffff', 'center', '800');
      TA.text(ctx, S.clearInfo.spare + ' spare throw' + (S.clearInfo.spare === 1 ? '' : 's') + (S.clearInfo.refill ? ' · +1 boomerang' : ''), W / 2, 322, 13, '#cfd6ee', 'center', '700');
      ctx.restore();
    } else if (S.phase === 'fail') {
      panel(ctx, 50, 240, W - 100, 104, COL.back, C(S.phaseT / 0.2, 0, 1));
      TA.text(ctx, 'OUT OF THROWS', W / 2, 268, 20, COL.back, 'center', '900');
      TA.text(ctx, S.lives > 0 ? '-1 boomerang. Try the field again.' : 'No boomerangs left.', W / 2, 300, 14, '#e8ecff', 'center', '700');
    } else if (S.phase === 'ending') {
      var a4 = C(S.phaseT / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha = a4 * 0.5; ctx.fillStyle = '#080A12'; ctx.fillRect(0, 0, W, H); ctx.restore();
      panel(ctx, 30, 190, W - 60, 220, COL.gold, a4);
      ctx.save(); ctx.globalAlpha = a4;
      TA.glow(ctx, W / 2, 236, 90, COL.gold, 0.3 + 0.1 * Math.sin(t * 3));
      TA.text(ctx, 'YOU BEAT THE ARENA', W / 2, 230, 22, COL.gold, 'center', '900');
      TA.text(ctx, 'The Great Bell rings out across the hills.', W / 2, 262, 13, '#e8ecff', 'center', '700');
      TA.text(ctx, 'Score ' + g.score, W / 2, 296, 20, '#ffffff', 'center', '900');
      TA.text(ctx, S.catches + (S.catches === 1 ? ' catch' : ' catches') + ' · best throw ' + S.bestThrow + (S.bestThrow === 1 ? ' chime' : ' chimes'), W / 2, 324, 13, '#cfd6ee', 'center', '700');
      if (S.phaseT > 1.2) TA.text(ctx, 'Tap to keep going: Encore stages', W / 2, 370, 15, COL.green, 'center', '900');
      ctx.restore();
    }
  }
  function wrapLines(ctx, str, maxW, size) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var tst = cur ? cur + ' ' + w : w; if (ctx.measureText(tst).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tst; });
    if (cur) lines.push(cur);
    return lines;
  }
  function wrapText(ctx, str, x, y, maxW, size, col) {
    var lines = wrapLines(ctx, str, maxW, size);
    var y0 = y - (lines.length - 1) * 15 / 2;
    lines.forEach(function (ln, i) { TA.text(ctx, ln, x, y0 + i * 15, size, col, 'center', '700'); });
  }

  /* idle screens: a demo boomerang looping over the field */
  var demo = null;
  function idle(g, dt) {
    if (!S) return;
    S.bgT += dt;
    if (S.phase === 'over' || g.state() === 'over') { for (var i = 0; i < S.flights.length; i++) { var f = S.flights[i]; f.spin += dt * 10; } return; }
    if (!demo || demo.state !== 'fly') {
      var ang = Math.sin(S.bgT * 0.7) * 0.6;
      demo = newFlight(makeThrow(HX + Math.sin(ang) * 330, HY - Math.cos(ang) * 330, (Math.random() < 0.5 ? -1 : 1) * 140, 0), 0);
    }
    var ev = [];
    advance(demo, dt, { walls: [], targets: [] }, ev, 0);
    demo.spin += dt * 22;
    demo.trail.push({ x: demo.pos.x, y: demo.pos.y, back: demo.u > 0.5 }); if (demo.trail.length > 18) demo.trail.shift();
    S.flights = [demo];
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__glowrang = function () { return S; };
    window.__glowrangApi = {
      makeThrow: makeThrow, simThrow: simThrow, cloneWorld: cloneWorld, Builder: Builder, prepCand: prepCand, evalCand: evalCand, buildStage: buildStage, sig: sig, paramsOf: paramsOf,
      catchable: catchable, nearing: nearing, riskOf: riskOf, hoverTime: hoverTime, canThrow: function () { return canThrow(); },
      inHand: function () { return inHand(); }, cands: cands, CURVE_GAIN: CURVE_GAIN, HX: HX, HY: HY, RC: RC, FINAL: FINAL,
      jump: function (L) { S.nextB = null; loadStage(TA.current, L); }, replays: replays
    };
  }

  TA.run({
    slug: 'boomerang-arc', width: W, height: H, maxScale: 1.25,
    coachAt: 0.15,
    waitForInput: true,
    coach: 'Touch where it should turn, slide sideways to curve, let go to throw. Tap as it comes home to catch it.',
    modes: [
      { id: 'endless', label: 'Endless', hint: '12 stages up to the Great Bell, then Encore stages that keep getting harder. Three boomerangs.' },
      { id: 'daily', label: "Today's run", hint: 'Same fields for everyone today. Your best for today is kept.' }
    ],
    seedSalt: SALT,
    setup: function (g) { demo = null; newRun(g); },
    update: update,
    draw: draw,
    drawTop: function (g, ctx) { if (g.state() === 'play' || g.state() === 'paused') drawTop(g, ctx); else drawTitle(g, ctx); },
    idle: idle,
    onPause: function () { if (S) S.aim = null; },
    down: function (g, p, e) { downAt(g, p, e); },
    move: function (g, p) { moveAt(g, p); },
    up: function (g, p) { if (S.consumed) { S.consumed = false; S.aim = null; return; } upAt(g, p); },
    key: function (g, k) {
      if (k === 'Space' || k === 'Enter') keyAct(g);
      else if (/^Arrow|^Key[ADQEZX]$/.test(k) && S.phase === 'play') S.kb.on = true;
    }
  });
  function drawTitle(g, ctx) {
    if (g.state() !== 'ready') return;
    ctx.save();
    TA.glow(ctx, W / 2, 150, 150, COL.out, 0.18);
    ctx.restore();
  }
})();
