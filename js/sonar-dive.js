/* Sonar Dive — a tiny submarine sinks through a pitch-dark cave. Tap to send
   a sonar ping: an expanding ring lights up the walls, mines and pearls it
   passes for about two seconds, then the dark comes back. Pings recharge
   slowly, so you steer from memory. Three hull hits end the dive.
   The cave is built in sections of 40 rows. Each section is checked before
   it is used: from every open stretch of every row, a sub-sized body moving at
   a cautious 50% of the sub's real side speed can still reach the end of the
   section and on into the next (no dead-end branches), through a corridor
   at least 46 px wide (the sub is 26 px long, its hull radius 9). The sets
   of positions reached at a section's last row are carried into the check
   of the next section, so the guarantee chains all the way down. Sections
   that fail are rebuilt. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640;
  var DY = 8, SEC = 40;                 // cave row spacing (px) and rows per section
  var R = 9, SUBW = 26;                 // hull radius and drawn length of the sub
  var MARGIN = 12, INFL = R + MARGIN;   // fairness: open space kept around the hull
  var MIN_CORR = 4;                     // shrunk interval must be at least this wide
  var SUB_SPEED = 190, LAT_SAFE = 0.5 * SUB_SPEED;
  var PING_SPEED = 540, PING_R = 420, PING_LIFE = 2.1, PING_MAX = 3, PING_RECH = 3.2;
  var MINE_R = 7, SY_MIN = 70, SY_MAX = 430, SY0 = 200;
  var C = TA.clamp, lerp = TA.lerp;
  var CYAN = '#35D9F2', BLUE = '#4D8DFF', VIOLET = '#8B5CF6', PINK = '#F472B6', GREEN = '#A3E635', GOLD = '#FFD166';
  var ZONES = [
    { m: 0, name: 'Sunless Shelf', col: [53, 217, 242], sub: 'Wide water. Learn to ping and steer' },
    { m: 220, name: 'Midnight Trench', col: [77, 141, 255], sub: 'The cave narrows and the current quickens' },
    { m: 450, name: 'Violet Abyss', col: [139, 92, 246], sub: 'Silent mines and forked tunnels' },
    { m: 700, name: 'Ember Rift', col: [255, 209, 102], sub: 'Tight, fast and twisting' },
    { m: 950, name: 'Hadal Deep', col: [244, 114, 182], sub: 'The last stretch above the sea floor' }
  ];
  /* the dive ends on the sea floor: the cave opens into a wide chamber and the
     camera settles on the seabed */
  var FLOOR_M = 1200, FLOOR_Y = SY0 + FLOOR_M * 10 + 360, STOP_CAM = FLOOR_Y - H + 110;
  function goalOf(z) { return z + 1 < ZONES.length ? ZONES[z + 1].m : FLOOR_M; }

  /* ---------- difficulty by depth (metres; 10 px = 1 m) ---------- */
  function scrollAt(m) { return 48 + 72 * (1 - Math.exp(-m / 700)); }
  function gapAt(m) { return 88 + 192 * Math.exp(-m / 550); }
  function slopeAt(m) { return 0.22 + 0.45 * (1 - Math.exp(-m / 600)); }
  function jagAt(m) { return 3 + 7 * (1 - Math.exp(-m / 500)); }
  function mOfY(y) { return Math.max(0, (y - SY0) / 10); }
  function zoneAt(m) { var z = 0; for (var i = 0; i < ZONES.length; i++) if (m >= ZONES[i].m) z = i; return z; }

  var S;

  function newRun(g) {
    S = {
      time: 0, cam: 0,
      sub: { x: W / 2, sy: SY0, vx: 0, vy: 0, inv: 0, face: 1, prop: 0, tilt: 0 },
      hull: 3, depth: 0, pearls: 0, pearlPts: 0, blind: 0, pingsUsed: 0, hits: 0, fishSeen: 0,
      charges: PING_MAX, rech: 0, pings: [],
      rows: [], row0: 0,
      gen: { row: 0, c: W / 2, slope: 0, jl: 0, jr: 0, sections: 0, rebuilt: 0, fallbacks: 0, carry: null, unchecked: 0 },
      crng: TA.rng(Math.floor(g.rng() * 4294967296)),
      mines: [], pearlList: [], fish: [], patches: [],
      hold: false, holdT: 0, ptrX: W / 2, ptrY: SY0, ptrType: 'touch',
      dead: false, deadT: 0, overSent: false,
      milestone: 100, zone: 0, banner: '', bannerT: 0, bannerSub: '', tutT: 6.5, bonus: 0,
      seen: {}, call: null, callQ: [], landed: false, landT: 0, vents: null,
      snow: [], bubbles: [], bubT: 0, creakT: 5, beatT: 0, autoT: 0.3,
      lastStat: { d: -1, p: -1 }
    };
    for (var i = 0; i < 46; i++) S.snow.push({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + Math.random() * 1.4, w: Math.random() * 6 });
    ensureCave();
    g.stat('depth', '0 m'); g.stat('pearls', 0);
  }

  /* ---------- cave rows ---------- */
  function rowAt(i) {
    var r = S.rows[i - S.row0];
    if (r) return r;
    return i < S.row0 ? S.rows[0] : S.rows[S.rows.length - 1];
  }
  var WA = { L: 0, R: W, pc: 0, ph: 0 };
  function wallsAt(y) {
    var f = y / DY, i = Math.floor(f), t = f - i, a = rowAt(i), b = rowAt(i + 1);
    WA.L = a.L + (b.L - a.L) * t; WA.R = a.R + (b.R - a.R) * t;
    WA.pc = a.pc + (b.pc - a.pc) * t; WA.ph = a.ph + (b.ph - a.ph) * t;
    return WA;
  }

  /* open intervals of one row, shrunk by the hull radius + margin */
  function freeOf(row, y, mines) {
    var iv = [];
    if (row.ph > 0.5) {
      iv.push([row.L + INFL, row.pc - row.ph - INFL]);
      iv.push([row.pc + row.ph + INFL, row.R - INFL]);
    } else iv.push([row.L + INFL, row.R - INFL]);
    var rr = MINE_R + INFL;
    for (var k = 0; k < mines.length; k++) {
      var mi = mines[k], dy = Math.abs(y - mi.y);
      if (dy >= rr) continue;
      var h = Math.sqrt(rr * rr - dy * dy), a = mi.x - h, b = mi.x + h, out = [];
      for (var j = 0; j < iv.length; j++) {
        var s = iv[j];
        if (b <= s[0] || a >= s[1]) { out.push(s); continue; }
        if (a > s[0]) out.push([s[0], a]);
        if (b < s[1]) out.push([b, s[1]]);
      }
      iv = out;
    }
    return iv.filter(function (s) { return s[1] - s[0] >= MIN_CORR; });
  }
  function dilateMerge(set, d) {
    var a = set.map(function (s) { return [s[0] - d, s[1] + d]; }).sort(function (p, q) { return p[0] - q[0]; });
    var out = [];
    for (var i = 0; i < a.length; i++) {
      if (out.length && a[i][0] <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], a[i][1]);
      else out.push(a[i]);
    }
    return out;
  }
  function intersect(A, B) {
    var out = [];
    for (var i = 0; i < A.length; i++) for (var j = 0; j < B.length; j++) {
      var a = Math.max(A[i][0], B[j][0]), b = Math.min(A[i][1], B[j][1]);
      if (b > a) out.push([a, b]);
    }
    return out;
  }
  /* No dead ends: from every open interval of every row (and from every set
     carried in from the section above), a cautious sub must still reach row
     `to`. Returns the sets reached at `to` (carried into the next section),
     or null if any start is a dead end. */
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (Math.abs(a[i][0] - b[i][0]) > 0.5 || Math.abs(a[i][1] - b[i][1]) > 0.5) return false;
    return true;
  }
  function checkRange(from, to, freeAt, carried) {
    var F = {}, i, k;
    for (i = from; i <= to; i++) { F[i] = freeAt(i); if (!F[i].length) return null; }
    var starts = [];
    (carried || []).forEach(function (c) { starts.push({ row: from, set: c }); });
    for (i = from; i < to; i++) for (var s = 0; s < F[i].length; s++) starts.push({ row: i, set: [F[i][s]] });
    var out = [];
    for (var n = 0; n < starts.length; n++) {
      var set = starts[n].set;
      for (k = starts[n].row + 1; k <= to; k++) {
        var sh = LAT_SAFE * DY / scrollAt(mOfY(k * DY));
        set = intersect(dilateMerge(set, sh), F[k]);
        if (!set.length) return null;
      }
      set = dilateMerge(set, 0);
      var dup = false;
      for (var q = 0; q < out.length && !dup; q++) dup = sameSet(out[q], set);
      if (!dup) out.push(set);
    }
    return out;
  }

  function planSection(r, m, plain) {
    var p = { pillar: null, ledge: null, mines: 0 };
    if (plain || m >= FLOOR_M - 100) return p;
    if (m >= 40) p.mines = r.int(0, Math.min(4, 1 + Math.floor(m / 220)));
    if (m >= 100 && r() < 0.3 + 0.3 * (1 - Math.exp(-m / 800))) {
      var a = r.int(12, 15), len = r.int(12, 18);
      p.pillar = { a: a, b: a + len, w: r.range(10, 26), off: r.range(-0.12, 0.12), branch: 2 * INFL + MIN_CORR + r.range(8, 30) };
    }
    if (m >= 250 && !p.pillar && r() < 0.35) p.ledge = { a: r.int(4, SEC - 14), len: r.int(7, 11), side: r() < 0.5 ? -1 : 1, amp: r.range(0.12, 0.28) };
    return p;
  }

  function buildRows(G, r, start, plan, widen) {
    var rows = [];
    for (var j = 0; j < SEC; j++) {
      var i = start + j, y = i * DY, m = mOfY(y);
      var hw = gapAt(m) / 2 * widen;
      if (y < SY0 + 120) hw += 40 * C(1 - (y - 60) / (SY0 + 60), 0, 1);   // wide entrance
      var fk = C((m - (FLOOR_M - 70)) / 50, 0, 1);                        // the floor chamber opens out
      if (fk > 0) { hw += (W / 2 - 6 - hw) * fk; G.c += (W / 2 - G.c) * 0.15 * fk; }
      var ph = 0, bulge = 0, p = plan.pillar, need = hw;
      if (p) {
        var tb = (j - (p.a - 12)) / ((p.b + 12) - (p.a - 12));
        if (tb > 0 && tb < 1) bulge = Math.sin(Math.PI * tb);
        var t = (j - p.a) / (p.b - p.a);
        if (t > 0 && t < 1) ph = p.w * Math.pow(Math.sin(Math.PI * t), 0.7);
        need = p.w + p.branch;
      }
      var hwE = hw + Math.max(0, need - hw) * bulge;
      var sl = slopeAt(m);
      G.slope = C(G.slope + r.range(-0.09, 0.09), -sl, sl);
      if (y < SY0 + 80) G.slope *= 0.5;
      G.c += G.slope * DY;
      var lo = hwE + 14, hi = W - hwE - 14;
      if (lo > hi) { lo = hi = W / 2; }
      if (G.c < lo) { G.c = lo; G.slope = Math.abs(G.slope) * 0.5; }
      if (G.c > hi) { G.c = hi; G.slope = -Math.abs(G.slope) * 0.5; }
      var jag = jagAt(m) * (1 - 0.7 * fk);
      G.jl += (r.range(-1, 1) * jag - G.jl) * 0.4;
      G.jr += (r.range(-1, 1) * jag - G.jr) * 0.4;
      var ledL = 0, ledR = 0, le = plan.ledge;
      if (le && j >= le.a && j <= le.a + le.len) {
        var amt = Math.sin(Math.PI * (j - le.a) / le.len) * le.amp * hw * 2;
        if (le.side < 0) ledL = amt; else ledR = amt;
      }
      var L = Math.max(5, G.c - hwE + G.jl + ledL), Rr = Math.min(W - 5, G.c + hwE + G.jr - ledR);
      rows.push({ L: L, R: Rr, pc: p ? G.c + p.off * hwE : G.c, ph: ph });
    }
    return rows;
  }

  function placeMines(r, rows, start, n) {
    var out = [];
    for (var k = 0; k < n; k++) {
      for (var tries = 0; tries < 8; tries++) {
        var j = r.int(5, SEC - 6), row = rows[j], y = (start + j) * DY;
        var x = r.range(row.L + MINE_R + 6, row.R - MINE_R - 6);
        if (row.ph > 0 && Math.abs(x - row.pc) < row.ph + MINE_R + 6) continue;
        var ok = true;
        for (var q = 0; q < out.length; q++) if (TA.dist(x, y, out[q].x, out[q].y) < 44) ok = false;
        if (!ok) continue;
        out.push({ x: x, y: y, alive: true, ph: r() * 3, spin: r() * 6 });
        break;
      }
    }
    return out;
  }

  function genSection() {
    var G = S.gen, r = S.crng, start = G.row, m0 = mOfY(start * DY);
    var keep = { c: G.c, slope: G.slope, jl: G.jl, jr: G.jr };
    for (var attempt = 0; attempt < 16; attempt++) {
      var plain = attempt >= 12 || start * DY < SY0 + 160;
      var widen = attempt >= 14 ? 1.5 : 1;
      var plan = planSection(r, m0, plain);
      var rows = buildRows(G, r, start, plan, widen);
      var mines = placeMines(r, rows, start, plan.mines);
      var getRow = function (i) { return i < start ? rowAt(i) : rows[i - start]; };
      var ok = checkRange(Math.max(0, start - 1), start + SEC - 1, function (i) { return freeOf(getRow(i), i * DY, mines); }, start ? G.carry : null);
      if (ok) {
        G.carry = ok;
        if (attempt) G.rebuilt++;
        if (attempt >= 12) G.fallbacks++;
        commitSection(r, start, rows, mines, m0);
        return;
      }
      G.c = keep.c; G.slope = keep.slope; G.jl = keep.jl; G.jr = keep.jr;
    }
    // never seen in testing; keep the game going with a wide plain section
    plan = { pillar: null, ledge: null, mines: 0 };
    rows = buildRows(G, r, start, plan, 2);
    G.unchecked++; G.carry = null;
    commitSection(r, start, rows, [], m0);
  }

  function commitSection(r, start, rows, mines, m0) {
    var G = S.gen;
    for (var j = 0; j < rows.length; j++) S.rows.push(rows[j]);
    for (j = 0; j < mines.length; j++) S.mines.push(mines[j]);
    G.row += SEC; G.sections++;
    if (start * DY < SY0 + 40 || m0 > FLOOR_M - 60) return;
    // pearls, fish and hull patches go in open space (never needed to pass)
    var freeAt = function (i) { return freeOf(rows[i - start], i * DY, mines); };
    var np = r.int(1, 3);
    for (var k = 0; k < np; k++) {
      var i = start + r.int(2, SEC - 3), iv = freeAt(i);
      if (!iv.length) continue;
      var s = r.pick(iv), x = r.range(s[0] - 8, s[1] + 8);
      S.pearlList.push({ x: x, y: i * DY, gold: r() < 0.12, taken: false, ph: r() * 6 });
    }
    if (r() < 0.15 + 0.4 * Math.exp(-m0 / 900)) {
      var fi = start + r.int(6, SEC - 6), rw = rows[fi - start];
      S.fish.push({ x: r.range(rw.L + 20, rw.R - 20), y: fi * DY, vx: (r() < 0.5 ? -1 : 1) * r.range(28, 46), used: false, ph: r() * 6 });
    }
    if (m0 > 150 && r() < 0.07) {
      var pi = start + r.int(4, SEC - 4), piv = freeAt(pi);
      if (piv.length) { var ps = r.pick(piv); S.patches.push({ x: (ps[0] + ps[1]) / 2, y: pi * DY, taken: false }); }
    }
  }

  function ensureCave(perFrame) {
    var n = 0;   // in play, at most one new section per frame (the buffer is 2+ sections deep)
    while (S.gen.row * DY < S.cam + H + 700 && (!perFrame || n < perFrame)) { genSection(); n++; }
    var drop = 0;
    while (drop < S.rows.length - 2 && (S.row0 + drop + 1) * DY < S.cam - 120) drop++;
    if (drop > 30) { S.rows.splice(0, drop); S.row0 += drop; }
    var lim = S.cam - 80;
    if (S.mines.length && S.mines[0].y < lim) S.mines = S.mines.filter(function (o) { return o.y >= lim; });
    if (S.pearlList.length && S.pearlList[0].y < lim) S.pearlList = S.pearlList.filter(function (o) { return o.y >= lim; });
    if (S.fish.length && S.fish[0].y < lim) S.fish = S.fish.filter(function (o) { return o.y >= lim; });
    if (S.patches.length && S.patches[0].y < lim) S.patches = S.patches.filter(function (o) { return o.y >= lim; });
  }

  /* ---------- light ---------- */
  var HOT = 0;
  function lit(x, y) {
    var b = 0; HOT = 0;
    for (var i = 0; i < S.pings.length; i++) {
      var p = S.pings[i], dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy;
      if (d2 > p.r * p.r) continue;
      var d = Math.sqrt(d2), a = S.time - p.t - d / PING_SPEED;
      if (a < 0 || a > PING_LIFE) continue;
      var e = a < 0.06 ? a / 0.06 : Math.pow(1 - (a - 0.06) / (PING_LIFE - 0.06), 1.4);
      e *= 1 - 0.3 * d / p.r;
      if (e > b) b = e;
      if (a < 0.22) HOT = Math.max(HOT, 1 - a / 0.22);
    }
    return b;
  }
  function lamp(x, y) {
    var s = S.sub, wy = S.cam + s.sy, dx = x - s.x, dy = y - wy, d = Math.sqrt(dx * dx + dy * dy), b = 0;
    if (d < 58 && !S.dead) b = (1 - d / 58) * 0.85;
    for (var i = 0; i < S.fish.length; i++) {
      var f = S.fish[i];
      if (Math.abs(f.y - y) > 72) continue;
      var fd = TA.dist(x, y, f.x, f.y);
      if (fd < 72) b = Math.max(b, (1 - fd / 72) * 0.6);
    }
    return b;
  }
  function bright(x, y) { var a = lit(x, y); return Math.max(a, lamp(x, y)); }

  /* ---------- actions ---------- */
  function sonarTone(hi) {
    var f = hi ? 1700 : 1250;
    TA.tone({ f: f, f2: f * 0.72, d: 0.38, type: 'sine', v: 0.2 });
    TA.tone({ f: f, f2: f * 0.72, d: 0.3, type: 'sine', v: 0.07, at: 0.3 });
    TA.tone({ f: f, f2: f * 0.72, d: 0.25, type: 'sine', v: 0.03, at: 0.58 });
  }
  function ping(g, free) {
    if (S.dead) return;
    if (!free) {
      if (S.charges <= 0) { g.sfx('miss'); g.fx.text(S.sub.x, S.sub.sy - 26, 'recharging', '#8a93b8', 12); return; }
      if (S.charges === PING_MAX) S.rech = PING_RECH;
      S.charges--; S.pingsUsed++;
    }
    S.pings.push({ x: S.sub.x, y: S.cam + S.sub.sy, t: S.time, r: PING_R });
    sonarTone(false); g.buzz(6);
    S.tutT = Math.min(S.tutT, 1.2);
  }

  function damage(g, kind) {
    var s = S.sub, wy = S.cam + s.sy;
    S.hull--; S.hits++; s.inv = 1.3;
    g.fx.flash(PINK, 0.35); g.fx.shake(kind === 'mine' ? 12 : 8, 0.3); g.fx.hitstop(0.07);
    g.fx.burst(s.x, s.sy, kind === 'mine' ? '#ff6b8b' : GOLD, kind === 'mine' ? 30 : 16, kind === 'mine' ? 300 : 200, 3);
    g.sfx(kind === 'mine' ? 'boom' : 'hurt'); g.buzz([30, 30, 60]);
    S.pings.push({ x: s.x, y: wy, t: S.time, r: 170 });         // the crash lights the walls nearby
    if (S.hull <= 0) {
      S.dead = true; S.deadT = 0;
      g.fx.burst(s.x, s.sy, GOLD, 50, 340, 4); g.fx.burst(s.x, s.sy, CYAN, 30, 220, 3); g.sfx('boom');
      g.fx.flash('#ffffff', 0.4);
    } else {
      g.fx.text(s.x, s.sy - 28, S.hull === 1 ? 'HULL CRITICAL' : '-1 HULL', PINK, 15);
    }
  }

  function collide(g) {
    var s = S.sub, wy = S.cam + s.sy, hit = null;
    for (var k = -1; k <= 1; k++) {
      var oy = k * R * 0.7, half = Math.sqrt(R * R - oy * oy), w = wallsAt(wy + oy);
      if (s.x - half < w.L) { s.x = w.L + half + 0.5; hit = 'L'; }
      if (s.x + half > w.R) { s.x = w.R - half - 0.5; hit = 'R'; }
      if (w.ph > 0.5 && Math.abs(s.x - w.pc) < w.ph + half) {
        if (s.x < w.pc) { s.x = w.pc - w.ph - half - 0.5; hit = 'R'; } else { s.x = w.pc + w.ph + half + 0.5; hit = 'L'; }
      }
    }
    if (hit) {
      s.vx = hit === 'L' ? Math.max(s.vx, 150) : Math.min(s.vx, -150);
      if (s.inv <= 0) {
        damage(g, 'wall');
        g.fx.spray(s.x + (hit === 'L' ? -R : R), s.sy, GOLD, 10, hit === 'L' ? 0 : Math.PI, 1.4, 200);
      }
    }
    for (var i = 0; i < S.mines.length; i++) {
      var mi = S.mines[i];
      if (!mi.alive || Math.abs(mi.y - wy) > 30) continue;
      if (TA.dist(mi.x, mi.y, s.x, wy) < R + MINE_R) {
        mi.alive = false;
        g.fx.ring(mi.x, mi.y - S.cam, '#ff6b8b', 90, 0.45);
        if (s.inv <= 0) damage(g, 'mine'); else { g.sfx('boom'); g.fx.shake(6, 0.2); }
        var a = Math.atan2(wy - mi.y, s.x - mi.x);
        s.vx += Math.cos(a) * 160; s.vy += Math.sin(a) * 120;
      }
    }
  }

  function pickups(g) {
    var s = S.sub, wy = S.cam + s.sy, i;
    for (i = 0; i < S.pearlList.length; i++) {
      var p = S.pearlList[i];
      if (p.taken || Math.abs(p.y - wy) > 24) continue;
      if (TA.dist(p.x, p.y, s.x, wy) < R + 9) {
        p.taken = true; S.pearls++;
        var blindGrab = lit(p.x, p.y) < 0.05, pts = (p.gold ? 40 : 10) * (blindGrab ? 2 : 1);
        if (blindGrab) S.blind++;
        S.pearlPts += pts;
        g.fx.burst(p.x, p.y - S.cam, p.gold ? GOLD : '#ffffff', 12, 160, 2.4);
        g.fx.text(p.x, p.y - S.cam - 16, (blindGrab ? 'BLIND ' : '') + '+' + pts, blindGrab ? PINK : (p.gold ? GOLD : '#ffffff'), blindGrab ? 17 : 15);
        if (blindGrab) g.sfx('combo', 4 + (S.blind % 8)); else g.sfx('coin', S.pearls % 8);
      }
    }
    for (i = 0; i < S.fish.length; i++) {
      var f = S.fish[i];
      if (f.used || Math.abs(f.y - wy) > 30) continue;
      if (TA.dist(f.x, f.y, s.x, wy) < R + 13) {
        f.used = true; S.fishSeen++; S.pearlPts += 20;
        S.pings.push({ x: f.x, y: f.y, t: S.time, r: PING_R + 60 });
        sonarTone(true); g.sfx('power');
        g.fx.burst(f.x, f.y - S.cam, GREEN, 22, 220, 3);
        g.fx.text(f.x, f.y - S.cam - 18, 'GLIMPSE +20', GREEN, 15);
        g.fx.flash(GREEN, 0.08);
      }
    }
    for (i = 0; i < S.patches.length; i++) {
      var h = S.patches[i];
      if (h.taken || Math.abs(h.y - wy) > 24) continue;
      if (TA.dist(h.x, h.y, s.x, wy) < R + 11) {
        h.taken = true;
        if (S.hull < 3) { S.hull++; g.fx.text(h.x, h.y - S.cam - 16, 'HULL PATCHED', GREEN, 15); }
        else { S.pearlPts += 40; g.fx.text(h.x, h.y - S.cam - 16, '+40', GREEN, 15); }
        g.sfx('power'); g.fx.burst(h.x, h.y - S.cam, GREEN, 16, 180, 2.6);
      }
    }
  }

  /* ---------- update ---------- */
  function ambient(dt) {
    var i;
    for (i = S.pings.length - 1; i >= 0; i--) if (S.time - S.pings[i].t > S.pings[i].r / PING_SPEED + PING_LIFE) S.pings.splice(i, 1);
    for (i = S.bubbles.length - 1; i >= 0; i--) {
      var b = S.bubbles[i]; b.life -= dt; b.y -= 26 * dt; b.x += Math.sin(b.life * 9 + b.w) * 10 * dt;
      if (b.life <= 0) S.bubbles.splice(i, 1);
    }
    if (S.bannerT > 0) S.bannerT -= dt;
  }

  function update(g, dt) {
    S.time += dt;
    ambient(dt);
    var s = S.sub;
    if (S.dead) {
      S.deadT += dt; s.sy = Math.min(H - 60, s.sy + 40 * dt);
      if (S.deadT > 0.5 && S.autoT < 0) { S.autoT = 0; S.pings.push({ x: s.x, y: S.cam + s.sy, t: S.time, r: PING_R + 80 }); }
      if (S.deadT > 1.3 && !S.overSent) {
        S.overSent = true;
        var d = Math.floor(S.depth);
        g.over({
          title: 'Hull breached',
          message: (g.mode === 'daily' ? "Today's cave: " : 'You reached ') + d + ' m.',
          stats: [['Depth', d + ' m'], ['Pearls', S.pearls], ['Blind grabs', S.blind], ['Pings', S.pingsUsed]],
          delay: 250
        });
      }
      return;
    }
    var camM = mOfY(S.cam + SY0), spd0 = scrollAt(camM);
    if (S.cam > STOP_CAM - 420) spd0 *= C((STOP_CAM - S.cam) / 420, 0.12, 1);   // settle onto the seabed
    S.cam = Math.min(STOP_CAM, S.cam + spd0 * dt);
    ensureCave(1);
    if (S.landed) { landing(g, dt); return; }
    if (S.cam >= STOP_CAM - 0.5) { land(g); return; }

    /* steering */
    var k = g.keys, ax = 0, ay = 0, tvx = 0, tvy = 0;
    if (k.ArrowLeft || k.KeyA) ax -= 1;
    if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1;
    if (k.ArrowDown || k.KeyS) ay += 1;
    if (ax || ay) {
      var al = Math.hypot(ax, ay); tvx = ax / al * SUB_SPEED; tvy = ay / al * SUB_SPEED;
    } else if (S.hold && S.time - S.holdT > 0.1) {
      var tx = S.ptrX, ty = S.ptrY - (S.ptrType === 'mouse' ? 0 : 56);
      var ex = tx - s.x, ey = ty - s.sy, el = Math.hypot(ex, ey);
      if (el > 3) { var want = Math.min(SUB_SPEED, el * 5); tvx = ex / el * want; tvy = ey / el * want; }
    }
    var rate = (tvx || tvy) ? 10 : 5;
    s.vx = lerp(s.vx, tvx, 1 - Math.exp(-rate * dt));
    s.vy = lerp(s.vy, tvy, 1 - Math.exp(-rate * dt));
    s.x = C(s.x + s.vx * dt, R, W - R);
    s.sy += s.vy * dt;
    if (s.sy < SY_MIN) { s.sy = SY_MIN; if (s.vy < 0) s.vy = 0; }
    if (s.sy > SY_MAX) { s.sy = SY_MAX; if (s.vy > 0) s.vy = 0; }
    if (Math.abs(s.vx) > 12) s.face = s.vx > 0 ? 1 : -1;
    s.tilt = lerp(s.tilt, C(s.vy / SUB_SPEED, -1, 1) * 0.35, 1 - Math.exp(-8 * dt));
    var spd = Math.hypot(s.vx, s.vy);
    s.prop += dt * (6 + spd * 0.12);
    if (s.inv > 0) s.inv -= dt;
    S.bubT -= dt * (0.6 + spd / 80);
    if (S.bubT <= 0 && S.bubbles.length < 40) {
      S.bubT = 0.22;
      S.bubbles.push({ x: s.x - s.face * 14, y: S.cam + s.sy + (Math.random() - 0.5) * 4, life: 0.9 + Math.random() * 0.6, w: Math.random() * 6, r: 1 + Math.random() * 1.6 });
    }

    collide(g);
    if (S.dead) return;
    pickups(g);

    /* fish */
    for (var i = 0; i < S.fish.length; i++) {
      var f = S.fish[i], w = wallsAt(f.y);
      f.ph += dt; f.x += f.vx * dt;
      if (f.x < w.L + 14) f.vx = Math.abs(f.vx);
      if (f.x > w.R - 14) f.vx = -Math.abs(f.vx);
      if (w.ph > 0.5 && Math.abs(f.x - w.pc) < w.ph + 12) f.vx = (f.x < w.pc ? -1 : 1) * Math.abs(f.vx);
    }

    /* pings recharge */
    if (S.charges < PING_MAX) {
      S.rech -= dt;
      if (S.rech <= 0) {
        S.charges++; S.rech = S.charges < PING_MAX ? PING_RECH : 0;
        TA.tone({ f: 1900, d: 0.04, type: 'sine', v: 0.06 });
      }
    }
    S.autoT -= dt;
    if (S.autoT <= 0 && S.autoT > -1) { S.autoT = -9; S.pings.push({ x: s.x, y: S.cam + s.sy, t: S.time, r: PING_R }); sonarTone(false); }

    /* depth, score, zones */
    var dm = mOfY(S.cam + s.sy);
    if (dm > S.depth) S.depth = dm;
    g.setScore(Math.floor(S.depth) + S.pearlPts + S.bonus);
    var di = Math.floor(S.depth);
    if (di !== S.lastStat.d) { S.lastStat.d = di; g.stat('depth', di + ' m'); }
    if (S.pearls !== S.lastStat.p) { S.lastStat.p = S.pearls; g.stat('pearls', S.pearls); }
    if (S.depth >= S.milestone && S.milestone < FLOOR_M) {
      g.fx.text(W / 2, 120, S.milestone + ' m', '#ffffff', 22);
      g.sfx('combo', Math.min(12, S.milestone / 100));
      S.milestone += 100;
    }
    var z = zoneAt(S.depth);
    if (z !== S.zone) {
      S.zone = z; S.banner = 'STAGE ' + (z + 1) + ' · ' + ZONES[z].name.toUpperCase();
      S.bannerSub = 'Reach ' + (z === ZONES.length - 1 ? 'the sea floor at ' : '') + goalOf(z) + ' m · ' + ZONES[z].sub;
      S.bannerT = 2.6; g.sfx('power');
      S.bonus += 50;
      var fix = S.hull < 3; if (fix) { S.hull++; g.fx.burst(s.x, s.sy, GREEN, 16, 160, 2.4); }
      g.fx.text(s.x, s.sy - 34, fix ? 'STAGE CLEAR +50 · HULL +1' : 'STAGE CLEAR +50', GOLD, 16); g.fx.flash('rgb(' + ZONES[z].col.join(',') + ')', 0.12);
      TA.tone({ f: 523, f2: 784, d: 0.3, type: 'triangle', v: 0.1, at: 0.1 });
    }
    callouts(g, dt);
    if (S.tutT > 0) S.tutT -= dt;

    /* sounds of the deep */
    S.creakT -= dt;
    if (S.creakT <= 0) { S.creakT = 6 + Math.random() * 6; TA.tone({ noise: true, f: 260, f2: 90, d: 0.8, v: 0.045 }); TA.tone({ f: 55, f2: 48, d: 1.2, type: 'sine', v: 0.05 }); }
    if (S.hull === 1) { S.beatT -= dt; if (S.beatT <= 0) { S.beatT = 0.95; g.sfx('tick'); } }
  }

  /* ---------- the sea floor: the ending ---------- */
  function land(g) {
    var s = S.sub;
    S.landed = true; S.landT = 0; s.inv = 0; S.hold = false;
    var hb = 150 * S.hull, fb = 500 + hb;
    S.bonus += fb; S.floorBonus = fb;
    S.banner = 'THE SEA FLOOR'; S.bannerSub = 'You reached the bottom of the cave!'; S.bannerT = 3.4; S.call = null; S.callQ = [];
    S.pings.push({ x: W / 2, y: S.cam + H - 140, t: S.time, r: 760 });
    sonarTone(true); g.sfx('win'); g.fx.flash(GOLD, 0.25); g.fx.shake(5, 0.4);
    [0, 2, 4, 7, 9, 12].forEach(function (n, i) { TA.tone({ f: TA.note(n, 330), d: 0.5, type: 'sine', v: 0.09, at: 0.3 + i * 0.16 }); });
    g.fx.text(W / 2, H * 0.42, '+' + fb + ' FLOOR BONUS', GOLD, 20);
    g.setScore(Math.floor(S.depth) + S.pearlPts + S.bonus);
  }
  function landing(g, dt) {
    var s = S.sub;
    S.landT += dt;
    s.vx *= Math.exp(-3 * dt); s.x = C(s.x + s.vx * dt, 30, W - 30);
    s.sy = lerp(s.sy, H - 110 - 26 - 6, 1 - Math.exp(-1.2 * dt));   // settle just above the seabed
    s.tilt = lerp(s.tilt, 0, 1 - Math.exp(-4 * dt)); s.prop += dt * 3;
    if (S.landT > 1.2 && S.landT - dt <= 1.2) { g.fx.burst(s.x, s.sy + 14, '#d9c9a0', 26, 120, 2.4, 0.9); g.sfx('land'); }
    if (S.landT > 1.6 && Math.floor(S.landT * 2) !== Math.floor((S.landT - dt) * 2) && S.landT < 3.5) {
      var vx = 40 + Math.random() * (W - 80); g.fx.burst(vx, H - 120, [GOLD, CYAN, PINK, GREEN][Math.floor(Math.random() * 4)], 14, 160, 2.6, 0.8);
    }
    if (S.landT > 3.6 && !S.overSent) {
      S.overSent = true;
      g.over({
        title: 'Sea floor reached!',
        message: (g.mode === 'daily' ? "Today's cave beaten" : 'You beat the cave') + ' with ' + S.hull + ' hull left: +' + S.floorBonus + ' floor bonus.',
        stats: [['Depth', FLOOR_M + ' m'], ['Pearls', S.pearls], ['Blind grabs', S.blind], ['Pings', S.pingsUsed]],
        delay: 300
      });
    }
  }

  /* ---------- first-time callouts: each new thing gets a ring and a label
     the first time it shows up below the sub in a dive ---------- */
  var CALLS = {
    mine: { title: 'MINE', text: 'Touching one costs hull. Ping to see it.', col: PINK },
    gold: { title: 'GOLD PEARL', text: '40 points. Grab it in the dark for double.', col: GOLD },
    fish: { title: 'GLOWING FISH', text: 'Swim into it for a free wide ping.', col: GREEN },
    patch: { title: 'HULL PATCH', text: 'Repairs one hull point.', col: GREEN },
    fork: { title: 'FORK', text: 'A rock splits the tunnel. Pick a side early.', col: CYAN },
    dark: { title: 'SILENT MINES', text: 'Below 400 m mines stop blinking. Ping often.', col: PINK },
    floor: { title: 'SEA FLOOR AHEAD', text: 'Hold on: the cave opens out below.', col: GOLD }
  };
  function callouts(g, dt) {
    var s = S.sub, wy = S.cam + s.sy, lo = wy + 70, hi = S.cam + H - 60, i, o;
    function want(kind, obj, x, y) { if (S.seen[kind]) return; S.seen[kind] = 1; S.callQ.push({ kind: kind, obj: obj, x: x, y: y }); }
    if (!S.seen.mine) for (i = 0; i < S.mines.length; i++) { o = S.mines[i]; if (o.alive && o.y > lo && o.y < hi) { want('mine', o); break; } }
    if (!S.seen.gold) for (i = 0; i < S.pearlList.length; i++) { o = S.pearlList[i]; if (o.gold && !o.taken && o.y > lo && o.y < hi) { want('gold', o); break; } }
    if (!S.seen.fish) for (i = 0; i < S.fish.length; i++) { o = S.fish[i]; if (!o.used && o.y > lo && o.y < hi) { want('fish', o); break; } }
    if (!S.seen.patch) for (i = 0; i < S.patches.length; i++) { o = S.patches[i]; if (!o.taken && o.y > lo && o.y < hi) { want('patch', o); break; } }
    if (!S.seen.fork) for (var yy = lo; yy < hi; yy += DY * 3) { var w = wallsAt(yy); if (w.ph > 6) { want('fork', null, w.pc, yy + w.ph); break; } }
    if (!S.seen.dark && S.depth >= 400) want('dark', null);
    if (!S.seen.floor && S.depth >= FLOOR_M - 120) want('floor', null);
    if (S.call) { S.call.t += dt; if (S.call.t > S.call.life) S.call = null; }
    if (!S.call && S.callQ.length) {
      var c = S.callQ.shift();
      c.t = 0; c.life = c.obj || c.x != null ? 3 : 3.4; S.call = c;
      /* a small free glimpse of the new thing, once */
      if (c.obj || c.x != null) S.pings.push({ x: c.obj ? c.obj.x : c.x, y: c.obj ? c.obj.y : c.y, t: S.time, r: 110 });
      TA.tone({ f: 880, f2: 1320, d: 0.12, type: 'triangle', v: 0.09 }); TA.tone({ f: 1320, d: 0.1, type: 'triangle', v: 0.06, at: 0.12 });
    }
  }
  function drawCall(g, ctx) {
    var c = S.call; if (!c) return;
    var d = CALLS[c.kind], a = C(Math.min(c.t / 0.2, (c.life - c.t) / 0.4), 0, 1), x = null, y = null;
    if (c.obj) { x = c.obj.x; y = c.obj.y - S.cam; } else if (c.x != null) { x = c.x; y = c.y - S.cam; }
    ctx.save(); ctx.globalAlpha = a;
    var bw = 272, bh = 46, bx, by;
    if (x != null) {
      var rr = 20 + 3 * Math.sin(S.time * 8);
      ctx.strokeStyle = d.col; ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      TA.glow(ctx, x, y, 34, d.col, 0.25);
      bx = C(x - bw / 2, 10, W - bw - 10); by = y > H * 0.55 ? y - rr - 14 - bh : y + rr + 14;
      by = C(by, 60, H - 120);
      ctx.strokeStyle = d.col; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(x, y + (by > y ? rr : -rr)); ctx.lineTo(C(x, bx + 16, bx + bw - 16), by > y ? by : by + bh); ctx.stroke();
    } else { bx = (W - bw) / 2; by = 112; }
    ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = d.col; ctx.lineWidth = 1.5; TA.rrect(ctx, bx, by, bw, bh, 12); ctx.stroke();
    TA.text(ctx, 'NEW  ' + d.title, bx + bw / 2, by + 15, 13, d.col, 'center', '900');
    TA.text(ctx, d.text, bx + bw / 2, by + 33, 11.5, '#d6ddf7', 'center', '600');
    ctx.restore();
  }

  function idle(g, dt) {
    if (!S) return;
    S.time += dt;
    ambient(dt);
    if (g.state() === 'ready') {
      S.autoT -= dt;
      if (S.autoT <= 0) { S.autoT = 2.6; S.pings.push({ x: S.sub.x, y: S.cam + S.sub.sy, t: S.time, r: PING_R }); }
      S.sub.prop += dt * 6;
    } else if (S.dead) {
      S.sub.sy = Math.min(H - 60, S.sub.sy + 30 * dt);
      S.autoT -= dt;
      if (S.autoT <= 0) { S.autoT = 2.2; S.pings.push({ x: S.sub.x, y: S.cam + S.sub.sy, t: S.time, r: PING_R + 80 }); }
    }
  }

  /* ---------- draw ---------- */
  var BUCKETS = 10;
  function zoneColor() {
    var m = mOfY(S.cam + SY0), z = zoneAt(m), a = ZONES[z].col, n = ZONES[Math.min(ZONES.length - 1, z + 1)];
    var t = n === ZONES[z] ? 0 : C((m - (n.m - 60)) / 60, 0, 1), b = n.col;
    return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];
  }

  function drawBg(g, ctx) {
    var m = mOfY(S.cam + SY0), deep = C(m / 1500, 0, 1);
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, deep < 1 ? 'rgb(' + Math.round(14 - 6 * deep) + ',' + Math.round(20 - 10 * deep) + ',' + Math.round(36 - 18 * deep) + ')' : '#080a12');
    gr.addColorStop(1, '#05060d');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // sunlight near the surface
    if (S.cam < 420) {
      var a = 1 - S.cam / 420;
      var sg = ctx.createLinearGradient(0, -S.cam, 0, 260 - S.cam);
      sg.addColorStop(0, 'rgba(53,217,242,' + (0.28 * a) + ')'); sg.addColorStop(1, 'rgba(53,217,242,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.07 * a; ctx.fillStyle = '#bff6ff';
      for (var k = 0; k < 5; k++) {
        var x0 = 40 + k * 80 + Math.sin(S.time * 0.4 + k) * 20;
        ctx.beginPath(); ctx.moveTo(x0, -S.cam); ctx.lineTo(x0 + 26, -S.cam); ctx.lineTo(x0 + 70, 300 - S.cam); ctx.lineTo(x0 + 20, 300 - S.cam); ctx.fill();
      }
      ctx.restore();
    }
    // marine snow (rises as you sink)
    ctx.fillStyle = 'rgba(190,210,255,0.22)';
    for (var i = 0; i < S.snow.length; i++) {
      var p = S.snow[i], sy = ((p.y - S.cam * 0.85 * p.s / 1.4) % H + H) % H, sx = p.x + Math.sin(S.time * 0.5 + p.w) * 6;
      ctx.fillRect(sx, sy, p.s, p.s);
    }
  }

  function drawCave(g, ctx) {
    var zc = zoneColor(), base = zc[0] + ',' + zc[1] + ',' + zc[2];
    var i0 = Math.floor((S.cam - 16) / DY), i1 = Math.ceil((S.cam + H + 16) / DY);
    var edges = [[], [], [], []], hot = [[], [], [], []], X = [[], [], [], []], Y = [];
    var i, e;
    for (i = i0; i <= i1; i++) {
      var r = rowAt(i), y = i * DY;
      Y.push(y);
      var xs = [r.L, r.R, r.pc - r.ph, r.pc + r.ph];
      for (e = 0; e < 4; e++) {
        X[e].push(xs[e]);
        if (e >= 2 && r.ph <= 0.5) { edges[e].push(-1); hot[e].push(0); continue; }
        var b = bright(xs[e], y); edges[e].push(b); hot[e].push(HOT);
      }
    }
    var n = Y.length, fills = [], far = [], strokes = [], dots = [], hots = [];
    for (var q = 0; q <= BUCKETS; q++) { fills.push([]); far.push([]); strokes.push([]); dots.push([]); }
    for (i = 0; i < n - 1; i++) {
      for (e = 0; e < 4; e++) {
        var b0 = edges[e][i], b1 = edges[e][i + 1];
        if (b0 < 0 || b1 < 0) continue;
        var bb = (b0 + b1) / 2, qq = Math.round(bb * BUCKETS);
        if (qq <= 0) continue;
        strokes[qq].push(X[e][i], Y[i], X[e][i + 1], Y[i + 1]);
        if (e === 0) { fills[qq].push(X[0][i], X[0][i + 1], Y[i], Y[i + 1], X[0][i] - 34, X[0][i + 1] - 34); far[qq].push(X[0][i] - 34, X[0][i + 1] - 34, Y[i], Y[i + 1], -2, -2); }
        else if (e === 1) { fills[qq].push(X[1][i], X[1][i + 1], Y[i], Y[i + 1], X[1][i] + 34, X[1][i + 1] + 34); far[qq].push(X[1][i] + 34, X[1][i + 1] + 34, Y[i], Y[i + 1], W + 2, W + 2); }
        else if (e === 2) fills[qq].push(X[2][i], X[2][i + 1], Y[i], Y[i + 1], X[3][i], X[3][i + 1]);
        if ((i & 1) === 0) dots[qq].push(X[e][i], Y[i]);
        if (hot[e][i] > 0.25) hots.push(X[e][i], Y[i], hot[e][i]);
      }
    }
    var quads = function (f) {
      ctx.beginPath();
      for (var j = 0; j < f.length; j += 6) {
        ctx.moveTo(f[j], f[j + 2]); ctx.lineTo(f[j + 1], f[j + 3] + 0.6); ctx.lineTo(f[j + 5], f[j + 3] + 0.6); ctx.lineTo(f[j + 4], f[j + 2]); ctx.closePath();
      }
      ctx.fill();
    };
    for (q = 1; q <= BUCKETS; q++) {
      if (far[q].length) { ctx.fillStyle = 'rgba(' + Math.round(zc[0] * 0.25) + ',' + Math.round(zc[1] * 0.25) + ',' + Math.round(zc[2] * 0.3) + ',' + (0.55 * q / BUCKETS) + ')'; quads(far[q]); }
    }
    for (q = 1; q <= BUCKETS; q++) {
      var a = q / BUCKETS, f = fills[q];
      if (f.length) {
        ctx.fillStyle = 'rgba(' + base + ',' + (0.2 * a) + ')';
        quads(f);
      }
    }
    var j;
    ctx.lineCap = 'round';
    for (q = 1; q <= BUCKETS; q++) {
      var s = strokes[q]; if (!s.length) continue;
      a = q / BUCKETS;
      ctx.beginPath();
      for (j = 0; j < s.length; j += 4) { ctx.moveTo(s[j], s[j + 1]); ctx.lineTo(s[j + 2], s[j + 3]); }
      ctx.strokeStyle = 'rgba(' + base + ',' + (0.2 * a) + ')'; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = 'rgba(' + base + ',' + (0.95 * a) + ')'; ctx.lineWidth = 2; ctx.stroke();
      var d = dots[q];
      if (d.length) {
        ctx.fillStyle = 'rgba(235,250,255,' + (0.8 * a) + ')';
        for (j = 0; j < d.length; j += 2) ctx.fillRect(d[j] - 1, d[j + 1] - 1, 2, 2);
      }
    }
    if (hots.length) {
      ctx.fillStyle = '#ffffff';
      for (j = 0; j < hots.length; j += 3) { ctx.globalAlpha = hots[j + 2]; ctx.fillRect(hots[j] - 1.6, hots[j + 1] - 1.6, 3.2, 3.2); }
      ctx.globalAlpha = 1;
    }
  }

  function drawMine(ctx, mi, b, t) {
    var x = mi.x, y = mi.y;
    ctx.save(); ctx.globalAlpha = b;
    TA.glow(ctx, x, y, 26, '#ff4d6d', 0.5);
    ctx.strokeStyle = PINK; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var k = 0; k < 8; k++) {
      var a = mi.spin + k * Math.PI / 4;
      ctx.moveTo(x + Math.cos(a) * MINE_R, y + Math.sin(a) * MINE_R); ctx.lineTo(x + Math.cos(a) * (MINE_R + 5), y + Math.sin(a) * (MINE_R + 5));
    }
    ctx.stroke();
    ctx.fillStyle = '#1a0b16'; ctx.beginPath(); ctx.arc(x, y, MINE_R, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.283); ctx.fill();
    ctx.restore();
  }

  function drawObjects(g, ctx) {
    var top = S.cam - 30, bot = S.cam + H + 30, i, b, t = S.time;
    for (i = 0; i < S.mines.length; i++) {
      var mi = S.mines[i];
      if (!mi.alive || mi.y < top || mi.y > bot) continue;
      b = bright(mi.x, mi.y);
      if (b > 0.03) drawMine(ctx, mi, b, t);
      // shallow mines blink a faint red light; deep ones are silent
      if (mOfY(mi.y) < 400 && (t + mi.ph) % 2.2 < 0.14) {
        ctx.fillStyle = 'rgba(255,77,109,0.55)'; ctx.beginPath(); ctx.arc(mi.x, mi.y, 2, 0, 6.283); ctx.fill();
        TA.glow(ctx, mi.x, mi.y, 10, '#ff4d6d', 0.35);
      }
    }
    for (i = 0; i < S.pearlList.length; i++) {
      var p = S.pearlList[i];
      if (p.taken || p.y < top || p.y > bot) continue;
      b = bright(p.x, p.y);
      if (b <= 0.03) continue;
      var col = p.gold ? GOLD : '#f4f0ff';
      TA.glow(ctx, p.x, p.y, 18, p.gold ? GOLD : PINK, 0.45 * b);
      ctx.globalAlpha = b; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.gold ? 5.5 : 4.5, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x - 1.5, p.y - 1.5, 1.4, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < S.patches.length; i++) {
      var h = S.patches[i];
      if (h.taken || h.y < top || h.y > bot) continue;
      b = bright(h.x, h.y);
      if (b <= 0.03) continue;
      ctx.globalAlpha = b;
      TA.glow(ctx, h.x, h.y, 20, GREEN, 0.5);
      ctx.strokeStyle = GREEN; ctx.lineWidth = 2; TA.rrect(ctx, h.x - 8, h.y - 8, 16, 16, 4); ctx.stroke();
      ctx.fillStyle = GREEN; ctx.fillRect(h.x - 1.5, h.y - 5, 3, 10); ctx.fillRect(h.x - 5, h.y - 1.5, 10, 3);
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < S.fish.length; i++) {
      var f = S.fish[i];
      if (f.y < top || f.y > bot) continue;
      var dir = f.vx > 0 ? 1 : -1, wig = Math.sin(f.ph * 10) * 3, al = f.used ? 0.45 : 1;
      TA.glow(ctx, f.x, f.y, f.used ? 40 : 62, GREEN, (f.used ? 0.18 : 0.32) + 0.06 * Math.sin(f.ph * 3));
      ctx.globalAlpha = al; ctx.fillStyle = '#d9ff8a'; ctx.strokeStyle = GREEN; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, 8, 4.5, 0, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.moveTo(f.x - dir * 7, f.y); ctx.lineTo(f.x - dir * 14, f.y - 5 + wig); ctx.lineTo(f.x - dir * 14, f.y + 5 + wig); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0b1a05'; ctx.beginPath(); ctx.arc(f.x + dir * 4, f.y - 1, 1.3, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawPings(ctx) {
    for (var i = 0; i < S.pings.length; i++) {
      var p = S.pings[i], rad = (S.time - p.t) * PING_SPEED;
      if (rad > p.r || rad < 0) continue;
      var k = rad / p.r;
      ctx.strokeStyle = 'rgba(200,245,255,' + (0.55 * (1 - k)) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = 'rgba(53,217,242,' + (0.22 * (1 - k)) + ')'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0, rad - 6), 0, 6.283); ctx.stroke();
    }
  }

  function drawSub(g, ctx) {
    var s = S.sub, x = s.x, y = S.cam + s.sy, f = s.face;
    for (var i = 0; i < S.bubbles.length; i++) {
      var b = S.bubbles[i];
      ctx.strokeStyle = 'rgba(190,240,255,' + (0.35 * C(b.life, 0, 1)) + ')'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
    }
    if (S.dead && S.deadT > 0.15) return;
    TA.glow(ctx, x, y, 62, '#9fe9ff', 0.2);
    // headlight cone, angled the way you travel
    var ang = Math.atan2(Math.max(20, s.vy + 60), f * 60 + s.vx * 0.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var cg = ctx.createRadialGradient(x, y, 4, x, y, 64);
    cg.addColorStop(0, 'rgba(255,241,200,0.13)'); cg.addColorStop(1, 'rgba(255,241,200,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 64, ang - 0.5, ang + 0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (s.inv > 0 && Math.floor(S.time * 16) % 2 === 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(s.tilt * f); ctx.scale(f, 1);
    // propeller
    var pw = Math.abs(Math.sin(s.prop)) * 6 + 1;
    ctx.fillStyle = 'rgba(255,209,102,0.8)'; ctx.fillRect(-17, -pw / 2, 3, pw);
    // body
    ctx.fillStyle = S.hull === 1 ? '#ffb4c8' : GOLD;
    ctx.strokeStyle = '#fff2c6'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, SUBW / 2, 7, 0, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillRect(-3, -11, 8, 5); ctx.fillRect(1, -14, 2, 4);
    ctx.fillStyle = '#0b1530'; ctx.beginPath(); ctx.arc(5, -0.5, 3.4, 0, 6.283); ctx.fill();
    ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(5.6, -1, 2.2, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#c98a1e'; ctx.fillRect(-9, 3, 12, 1.6);
    ctx.restore();
  }

  /* the seabed: a sandy floor with vents and an old stone arch, faintly glowing
     on its own so it can be seen coming, and fully lit by the landing ping */
  function drawFloor(g, ctx) {
    if (FLOOR_Y > S.cam + H + 60) return;
    var t = S.time, i, x;
    if (!S.vents) { S.vents = []; for (i = 0; i < 5; i++) S.vents.push({ x: 40 + i * 80 + (i % 2 ? 12 : -8), h: 26 + (i * 37 % 30), c: [CYAN, PINK, GOLD, GREEN, VIOLET][i] }); }
    var lift = S.landed ? C(S.landT / 1.2, 0, 1) : 0, base = 0.25 + 0.75 * lift;
    var gr = ctx.createLinearGradient(0, FLOOR_Y - 20, 0, FLOOR_Y + 160);
    gr.addColorStop(0, 'rgba(70,58,44,' + (0.55 + 0.45 * lift) + ')'); gr.addColorStop(1, '#07080f');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(-4, FLOOR_Y + 200);
    for (x = -4; x <= W + 4; x += 16) ctx.lineTo(x, FLOOR_Y + Math.sin(x * 0.031) * 7 + Math.sin(x * 0.11) * 3);
    ctx.lineTo(W + 4, FLOOR_Y + 200); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,224,170,' + (0.3 + 0.6 * lift) + ')'; ctx.lineWidth = 2; ctx.beginPath();
    for (x = -4; x <= W + 4; x += 16) { var fy = FLOOR_Y + Math.sin(x * 0.031) * 7 + Math.sin(x * 0.11) * 3; if (x < 0) ctx.moveTo(x, fy); else ctx.lineTo(x, fy); }
    ctx.stroke();
    /* the arch */
    var ax = W / 2, ay = FLOOR_Y - 4;
    TA.glow(ctx, ax, ay - 40, 90, GOLD, 0.12 + 0.3 * lift);
    ctx.strokeStyle = 'rgba(255,209,102,' + (0.35 + 0.6 * lift) + ')'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(ax - 46, ay); ctx.lineTo(ax - 46, ay - 44); ctx.arc(ax, ay - 44, 46, Math.PI, 0); ctx.lineTo(ax + 46, ay); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax - 34, ay); ctx.lineTo(ax - 34, ay - 44); ctx.arc(ax, ay - 44, 34, Math.PI, 0); ctx.lineTo(ax + 34, ay); ctx.stroke();
    /* vents, puffing bubbles */
    for (i = 0; i < S.vents.length; i++) {
      var v = S.vents[i]; if (Math.abs(v.x - ax) < 60) continue;
      var vy = FLOOR_Y + Math.sin(v.x * 0.031) * 7;
      TA.glow(ctx, v.x, vy - v.h, 30, v.c, (0.25 + 0.2 * Math.sin(t * 3 + i)) * base + 0.1);
      ctx.fillStyle = 'rgba(40,34,40,0.95)'; ctx.beginPath(); ctx.moveTo(v.x - 10, vy + 2); ctx.lineTo(v.x - 4, vy - v.h); ctx.lineTo(v.x + 4, vy - v.h); ctx.lineTo(v.x + 10, vy + 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = v.c; ctx.globalAlpha = 0.4 + 0.5 * base; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      for (var b = 0; b < 3; b++) {
        var ph = (t * 0.7 + b / 3 + i * 0.37) % 1;
        ctx.strokeStyle = 'rgba(200,240,255,' + (0.5 * (1 - ph) * (0.4 + 0.6 * base)) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(v.x + Math.sin(ph * 9 + i) * 4, vy - v.h - ph * 60, 1.5 + ph * 2, 0, 6.283); ctx.stroke();
      }
    }
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    ctx.save(); ctx.translate(0, -S.cam);
    drawCave(g, ctx);
    drawFloor(g, ctx);
    drawObjects(g, ctx);
    drawPings(ctx);
    drawSub(g, ctx);
    ctx.restore();
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var t = S.time;
    // danger vignette
    if (S.hull === 1 && !S.dead) {
      var va = 0.18 + 0.1 * Math.sin(t * 6);
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
      vg.addColorStop(0, 'rgba(244,114,182,0)'); vg.addColorStop(1, 'rgba(244,114,182,' + va + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    // top bar
    ctx.fillStyle = 'rgba(8,10,18,0.62)'; TA.rrect(ctx, 8, 8, W - 16, 40, 12); ctx.fill();
    TA.text(ctx, 'HULL', 22, 28, 10, '#8a93b8', 'left', '800');
    for (var i = 0; i < 3; i++) {
      var on = i < S.hull;
      ctx.fillStyle = on ? (S.hull === 1 ? PINK : GOLD) : 'rgba(255,255,255,0.12)';
      if (on && S.hull === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 5));
      TA.rrect(ctx, 54 + i * 19, 21, 15, 14, 4); ctx.fill();
      ctx.globalAlpha = 1;
    }
    TA.text(ctx, (S.landed ? FLOOR_M : Math.floor(S.depth)) + ' m', W / 2, 22, 20, '#ffffff');
    var z = ZONES[S.zone], zc = 'rgb(' + z.col.join(',') + ')';
    TA.text(ctx, 'STAGE ' + (S.zone + 1) + '/' + ZONES.length + ' · ' + z.name, W / 2, 37, 10.5, zc, 'center', '800');
    /* progress through this stage toward its goal depth */
    var z0 = z.m, z1 = goalOf(S.zone), pf = S.landed ? 1 : C((S.depth - z0) / (z1 - z0), 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, 130, 43, W - 260, 3, 1.5); ctx.fill();
    ctx.fillStyle = zc; TA.rrect(ctx, 130, 43, (W - 260) * pf, 3, 1.5); ctx.fill();
    TA.text(ctx, String(S.pearls), W - 22, 28, 15, '#f4f0ff', 'right');
    ctx.fillStyle = '#f4f0ff'; ctx.beginPath(); ctx.arc(W - 22 - ctx.measureText(String(S.pearls)).width - 10, 28, 4.5, 0, 6.283); ctx.fill();
    // ping charges
    var cx0 = W / 2 - 34, cy = H - 30;
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; TA.rrect(ctx, W / 2 - 66, H - 52, 132, 42, 14); ctx.fill();
    for (i = 0; i < PING_MAX; i++) {
      var x = cx0 + i * 34, full = i < S.charges;
      ctx.strokeStyle = 'rgba(53,217,242,0.22)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, cy, 10, 0, 6.283); ctx.stroke();
      if (full) {
        ctx.strokeStyle = CYAN; ctx.beginPath(); ctx.arc(x, cy, 10, 0, 6.283); ctx.stroke();
        ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(x, cy, 3, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(53,217,242,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, cy, 6, 0, 6.283); ctx.stroke();
      } else if (i === S.charges) {
        var fr = 1 - C(S.rech / PING_RECH, 0, 1);
        ctx.strokeStyle = 'rgba(53,217,242,0.7)'; ctx.beginPath(); ctx.arc(x, cy, 10, -Math.PI / 2, -Math.PI / 2 + fr * 6.283); ctx.stroke();
      }
    }
    // tutorial
    if (S.tutT > 0 && g.state() === 'play') {
      var ta = C(S.tutT / 0.6, 0, 1);
      ctx.globalAlpha = ta;
      ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, 40, H - 112, W - 80, 48, 12); ctx.fill();
      TA.text(ctx, 'Tap or Space: sonar ping', W / 2, H - 98, 13, CYAN, 'center', '800');
      TA.text(ctx, 'Hold or arrows: steer. Remember the walls!', W / 2, H - 78, 11.5, '#c9d2f2', 'center', '600');
      ctx.globalAlpha = 1;
    }
    if (!S.landed) drawCall(g, ctx);
    if (S.bannerT > 0) {
      ctx.globalAlpha = C(S.bannerT / 0.5, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, 40, 56, W - 80, 46, 12); ctx.fill();
      TA.text(ctx, S.banner, W / 2, 72, 17, S.landed ? GOLD : zc);
      TA.text(ctx, S.bannerSub, W / 2, 90, 11, '#c9d2f2', 'center', '600');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- input + boot ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__sonarDive = function () { return S; };
    window.__sonarDiveDbg = {
      DY: DY, SEC: SEC, R: R, SUBW: SUBW, MARGIN: MARGIN, INFL: INFL, MIN_CORR: MIN_CORR, LAT_SAFE: LAT_SAFE, SUB_SPEED: SUB_SPEED,
      SY0: SY0, SY_MIN: SY_MIN, SY_MAX: SY_MAX, PING_MAX: PING_MAX,
      scrollAt: scrollAt, gapAt: gapAt, mOfY: mOfY, rowAt: rowAt,
      free: function (i) { return freeOf(rowAt(i), i * DY, S.mines.filter(function (m) { return m.alive; })); },
      freeAll: function (i) { return freeOf(rowAt(i), i * DY, S.mines); },
      checkRange: checkRange, freeOf: freeOf,
      genMore: function (toRow) { while (S.gen.row < toRow) genSection(); },
      lit: lit
    };
  }
  TA.run({
    slug: 'sonar-dive', width: W, height: H, maxScale: 1.25,
    coachAt: 0.14,
    modes: [
      { id: 'endless', label: 'Endless dive', hint: 'A new cave every dive. It narrows and speeds up the deeper you go.' },
      { id: 'daily', label: "Today's run", hint: 'The same cave, mines and pearls for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) {
      S.hold = true; S.holdT = S.time; S.ptrX = p.x; S.ptrY = p.y; S.ptrType = e.pointerType || 'touch';
    },
    move: function (g, p, dx, dy, e) { S.ptrX = p.x; S.ptrY = p.y; if (e.pointerType) S.ptrType = e.pointerType; },
    up: function (g, p, info) {
      S.hold = false;
      if (info.tap) ping(g, false);
    },
    key: function (g, k) {
      if (k === 'Space' || k === 'KeyE' || k === 'Enter') ping(g, false);
    }
  });
})();
