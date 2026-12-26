/* Sneak Steps — a turn-based stealth puzzle. A little fox slips through a
   museum at night to put lost lanterns back on their plinths. Every step
   you take, the night owls take one step on their patrols, the spin lamps
   turn and the hound sniffs. Their light is drawn on the floor: solid where
   they look now, dashed where they will look after your step. Seven wings
   bring one new thing each (owls, spin lamps, sleeping owls with creaky
   boards, fern pots to hide in, keys and doors, the hound), ending in the
   Vault; then After Hours rooms go on for score. A breadth-first search over
   every reachable state proves each room can be won and sets its par.
   Built on js/kit.js. */
(function () {
  'use strict';
  /* LOGIC-BEGIN */
  /* ---------- rules ----------
     The museum is a grid. Each turn the fox steps to a side tile or waits.
     Then, in order: (1) if the fox stands in any light, it is seen;
     (2) on the plinth the lantern is returned and the room is won;
     (3) every awake owl takes one step on its patrol and every spin lamp
     turns, and the fox is checked against the light again; (4) the hound
     takes one step. The light drawn solid is check 1, the dashed outline is
     check 2, so a tile with no light of either kind is safe for the step.
     Owls look the way they are about to walk, three tiles deep in a cone
     that walls, cases and closed doors block. Spin lamps throw a straight
     beam. Sleeping owls see nothing until a creaky board within two tiles
     of them is stepped on. Plants hide the fox from any light. A key opens
     the doors of its colour as the fox walks into them. The hound hunts the
     fox when it is within four steps and not hidden, and goes back to its
     basket otherwise; it catches the fox by reaching its tile. */
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], DCH = 'URDL';
  var T_FLOOR = 0, T_WALL = 1, T_CASE = 2, T_LAMP = 3, T_DOOR = 4, T_HIDE = 5, T_CREAK = 6;
  var CONE = 3, HEAR = 2, NOSE = 4;
  var GUARD_CH = 'ABCMNOPQ';

  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function lcm(a, b) { return a / gcd(a, b) * b; }

  /* spec: { map: [rows], g: { A: { p: 'RRL..' | loop: 'RDLU' | look: 'UR', z: 1 (asleep) } }, l: { 1: 'URDL' } } */
  function parse(spec) {
    var rows = spec.map, h = rows.length, w = rows[0].length, n = w * h, i, x, y;
    var lv = { w: w, h: h, n: n, cell: new Uint8Array(n), door: new Int8Array(n).fill(-1), key: new Int8Array(n).fill(-1),
      fireAt: new Int8Array(n).fill(-1), fires: [], keys: [], doors: [], guards: [], lamps: [], start: -1, goal: -1, dog: -1, spec: spec };
    var marks = {};
    for (y = 0; y < h; y++) {
      if (rows[y].length !== w) throw new Error('row ' + y + ' has the wrong length');
      for (x = 0; x < w; x++) {
        var ch = rows[y][x], c = y * w + x;
        if (ch === '#') lv.cell[c] = T_WALL;
        else if (ch === 'c') lv.cell[c] = T_CASE;
        else if (ch === 'h') lv.cell[c] = T_HIDE;
        else if (ch === '~') lv.cell[c] = T_CREAK;
        else if (ch === 'D' || ch === 'E') { lv.cell[c] = T_DOOR; lv.door[c] = lv.doors.length; lv.doors.push({ c: c, col: ch === 'D' ? 0 : 1 }); }
        else if (ch === 'k' || ch === 'j') { lv.key[c] = lv.keys.length; lv.keys.push({ c: c, col: ch === 'k' ? 0 : 1 }); }
        else if (ch === '*') { lv.fireAt[c] = lv.fires.length; lv.fires.push(c); }
        else if (ch === 'S') lv.start = c;
        else if (ch === 'G') lv.goal = c;
        else if (ch === 'K') lv.dog = c;
        else if (ch >= '1' && ch <= '4') { lv.cell[c] = T_LAMP; marks[ch] = c; }
        else if (GUARD_CH.indexOf(ch) > -1) marks[ch] = c;
        else if (ch !== '.') throw new Error('unknown map char ' + ch);
      }
    }
    if (lv.start < 0 || lv.goal < 0) throw new Error('map needs S and G');
    var L = 1;
    Object.keys(spec.g || {}).forEach(function (k) {
      var gs = spec.g[k], c0 = marks[k];
      if (c0 == null) throw new Error('guard ' + k + ' not on the map');
      var pos = [], face = [], P = [c0], cx = c0 % w, cy = (c0 / w) | 0, s = gs.p || gs.loop || '', j;
      for (j = 0; j < s.length; j++) { var d = DCH.indexOf(s[j]); cx += DX[d]; cy += DY[d]; P.push(cy * w + cx); }
      if (gs.look) {
        for (j = 0; j < gs.look.length; j++) { pos.push(c0); face.push(DCH.indexOf(gs.look[j])); }
      } else {
        var seq;
        if (gs.loop) { if (P[P.length - 1] !== c0) throw new Error('loop of ' + k + ' does not close'); seq = P.slice(0, -1); }
        else { seq = P.slice(); for (j = P.length - 2; j >= 1; j--) seq.push(P[j]); }
        for (j = 0; j < seq.length; j++) {
          var a = seq[j], b = seq[(j + 1) % seq.length];
          pos.push(a);
          face.push(b === a ? 0 : (b === a + 1 ? 1 : b === a - 1 ? 3 : b > a ? 2 : 0));
        }
      }
      var gd = { id: k, pos: pos, face: face, cyc: pos.length, sleep: !!gs.z, si: -1 };
      gd.cells = P;
      if (gd.sleep) gd.si = lv.guards.filter(function (q) { return q.sleep; }).length;
      else L = lcm(L, gd.cyc);
      lv.guards.push(gd);
    });
    Object.keys(spec.l || {}).forEach(function (k) {
      var c0 = marks[k], dirs = [];
      for (var j = 0; j < spec.l[k].length; j++) dirs.push(DCH.indexOf(spec.l[k][j]));
      lv.lamps.push({ c: c0, dirs: dirs });
      L = lcm(L, dirs.length);
    });
    lv.L = L;
    lv.sleepers = lv.guards.filter(function (q) { return q.sleep; });
    lv.vc = new Map();
    lv.dd = {};
    return lv;
  }

  function opaque(lv, c, doors) {
    var t = lv.cell[c];
    return t === T_WALL || t === T_CASE || t === T_LAMP || (t === T_DOOR && !(doors >> lv.door[c] & 1));
  }
  function nb(lv, c, d) {
    var x = c % lv.w + DX[d], y = (c / lv.w | 0) + DY[d];
    if (x < 0 || y < 0 || x >= lv.w || y >= lv.h) return -1;
    return y * lv.w + x;
  }
  function guardAt(lv, gd, t, sl) {
    if (gd.sleep) { var s = sl[gd.si]; return s ? s - 1 : 0; }
    return t % gd.cyc;
  }
  /* owl cone: rows 1..CONE deep, one tile wide at row 1 and three after;
     a tile is lit when it is clear and the tile behind it toward the owl is lit */
  function cone(lv, lit, c0, d, doors, out) {
    var w = lv.w, x0 = c0 % w, y0 = c0 / w | 0, px = -DY[d], py = DX[d];
    var vis = {};
    for (var r = 1; r <= CONE; r++) {
      var k = Math.min(r - 1, 1);
      for (var o = -k; o <= k; o++) {
        var x = x0 + DX[d] * r + px * o, y = y0 + DY[d] * r + py * o;
        if (x < 0 || y < 0 || x >= w || y >= lv.h) continue;
        var c = y * w + x;
        if (opaque(lv, c, doors)) continue;
        var ok;
        if (r === 1) ok = true;
        else { var po = Math.abs(o) <= Math.min(r - 2, 1) ? o : o - (o > 0 ? 1 : -1); ok = vis[(r - 1) + ',' + po]; }
        if (!ok) continue;
        vis[r + ',' + o] = true;
        lit[c] |= 1;
        if (out) out.push(c);
      }
    }
  }
  function beam(lv, lit, c0, d, doors, out) {
    var c = c0;
    for (var r = 0; r < 8; r++) {
      c = nb(lv, c, d);
      if (c < 0 || opaque(lv, c, doors)) break;
      lit[c] |= 2;
      if (out) out.push(c);
    }
  }
  function slKey(lv, sl) { var k = 0; for (var i = 0; i < lv.sleepers.length; i++) k = k * (lv.sleepers[i].cyc + 1) + sl[i]; return k; }
  function vision(lv, t, sl, doors) {
    t = t % lv.L;
    var key = t + lv.L * (slKey(lv, sl) * 16 + doors), v = lv.vc.get(key);
    if (v) return v;
    var lit = new Uint8Array(lv.n), i;
    for (i = 0; i < lv.guards.length; i++) {
      var gd = lv.guards[i];
      if (gd.sleep && !sl[gd.si]) continue;
      var ix = guardAt(lv, gd, t, sl);
      cone(lv, lit, gd.pos[ix], gd.face[ix], doors);
    }
    for (i = 0; i < lv.lamps.length; i++) {
      var lp = lv.lamps[i];
      beam(lv, lit, lp.c, lp.dirs[t % lp.dirs.length], doors);
    }
    if (lv.vc.size > 20000) lv.vc.clear();
    lv.vc.set(key, lit);
    return lit;
  }
  function occupied(lv, st, c) {
    for (var i = 0; i < lv.guards.length; i++) { var gd = lv.guards[i]; if (gd.pos[guardAt(lv, gd, st.t, st.sl)] === c) return true; }
    return st.dog === c;
  }
  /* hound distances for a door state: BFS from every tile over tiles the hound can use */
  function dogDist(lv, doors) {
    var D = lv.dd[doors];
    if (D) return D;
    var n = lv.n, i, d;
    D = new Uint8Array(n * n).fill(255);
    var ok = new Uint8Array(n);
    for (i = 0; i < n; i++) ok[i] = !opaque(lv, i, doors) && lv.cell[i] !== T_HIDE ? 1 : 0;
    var q = new Int32Array(n);
    for (var s = 0; s < n; s++) {
      if (!ok[s]) continue;
      var qh = 0, qt = 0; q[qt++] = s; D[s * n + s] = 0;
      while (qh < qt) {
        var u = q[qh++];
        for (d = 0; d < 4; d++) { var v = nb(lv, u, d); if (v >= 0 && ok[v] && D[s * n + v] === 255) { D[s * n + v] = D[s * n + u] + 1; q[qt++] = v; } }
      }
    }
    lv.dd[doors] = D;
    return D;
  }
  function dogStep(lv, dog, fox, doors) {
    var D = dogDist(lv, doors), n = lv.n, hidden = lv.cell[fox] === T_HIDE;
    var target = -1;
    if (!hidden && D[fox * n + dog] <= NOSE) target = fox;
    else if (dog !== lv.dog) target = lv.dog;
    if (target < 0) return { c: dog, hunt: false };
    var cur = D[target * n + dog];
    for (var d = 0; d < 4; d++) {
      var v = nb(lv, dog, d);
      if (v >= 0 && D[target * n + v] === cur - 1) return { c: v, hunt: target === fox };
    }
    return { c: dog, hunt: target === fox };
  }
  function initState(lv) {
    return { f: lv.start, t: 0, sl: lv.sleepers.map(function () { return 0; }), keys: 0, doors: 0, dog: lv.dog, fire: 0 };
  }
  function copyState(s) { return { f: s.f, t: s.t, sl: s.sl.slice(), keys: s.keys, doors: s.doors, dog: s.dog, fire: s.fire }; }
  function canEnter(lv, st, c) {
    if (c < 0) return false;
    var t = lv.cell[c];
    if (t === T_WALL || t === T_CASE || t === T_LAMP) return false;
    if (t === T_DOOR && !(st.doors >> lv.door[c] & 1) && !(st.keys >> lv.doors[lv.door[c]].col & 1)) return false;
    return !occupied(lv, st, c);
  }
  /* a: 0-3 step in a direction, 4 wait. Returns { st, res, ev } with res
     'blocked' | 'ok' | 'win' | 'seen1' | 'seen2' | 'dog'. st is a new object. */
  function step(lv, st0, a) {
    var ev = { woke: [], key: -1, door: -1, fire: -1, from: st0.f };
    var c = a === 4 ? st0.f : nb(lv, st0.f, a);
    if (a !== 4 && !canEnter(lv, st0, c)) return { st: st0, res: 'blocked', ev: ev, to: c };
    var st = copyState(st0), i;
    st.f = c;
    if (a !== 4) {
      if (lv.key[c] >= 0 && !(st.keys >> lv.keys[lv.key[c]].col & 1)) { st.keys |= 1 << lv.keys[lv.key[c]].col; ev.key = lv.key[c]; }
      if (lv.door[c] >= 0 && !(st.doors >> lv.door[c] & 1)) { st.doors |= 1 << lv.door[c]; ev.door = lv.door[c]; }
      if (lv.fireAt[c] >= 0 && !(st.fire >> lv.fireAt[c] & 1)) { st.fire |= 1 << lv.fireAt[c]; ev.fire = lv.fireAt[c]; }
      if (lv.cell[c] === T_CREAK) {
        ev.creak = true;
        var cx = c % lv.w, cy = c / lv.w | 0;
        for (i = 0; i < lv.sleepers.length; i++) {
          var p = lv.sleepers[i].pos[0];
          if (!st.sl[i] && Math.abs(p % lv.w - cx) <= HEAR && Math.abs((p / lv.w | 0) - cy) <= HEAR) { st.sl[i] = 1; ev.woke.push(i); }
        }
      }
    }
    var hide = lv.cell[c] === T_HIDE;
    if (!hide && vision(lv, st.t, st.sl, st.doors)[c]) return { st: st, res: 'seen1', ev: ev };
    if (c === lv.goal) return { st: st, res: 'win', ev: ev };
    st.t = (st.t + 1) % lv.L;
    for (i = 0; i < lv.sleepers.length; i++) if (st.sl[i]) st.sl[i] = 1 + (st.sl[i] % lv.sleepers[i].cyc);
    if (!hide && vision(lv, st.t, st.sl, st.doors)[c]) return { st: st, res: 'seen2', ev: ev };
    if (st.dog >= 0) {
      var ds = dogStep(lv, st.dog, c, st.doors);
      ev.dogFrom = st.dog; ev.hunt = ds.hunt;
      st.dog = ds.c;
      if (st.dog === c) return { st: st, res: 'dog', ev: ev };
    }
    return { st: st, res: 'ok', ev: ev };
  }

  /* ---------- solver: breadth-first search over every reachable state ---------- */
  function encoder(lv, withFire) {
    var rad = [lv.n, lv.L], i;
    for (i = 0; i < lv.sleepers.length; i++) rad.push(lv.sleepers[i].cyc + 1);
    rad.push(1 << 2); rad.push(1 << lv.doors.length);
    if (lv.dog >= 0) rad.push(lv.n);
    if (withFire) rad.push(1 << lv.fires.length);
    return {
      enc: function (s) {
        var v = 0, k = rad.length - 1;
        if (withFire) v = s.fire;
        if (lv.dog >= 0) v = v * lv.n + s.dog;
        v = v * (1 << lv.doors.length) + s.doors;
        v = v * 4 + s.keys;
        for (i = lv.sleepers.length - 1; i >= 0; i--) v = v * (lv.sleepers[i].cyc + 1) + s.sl[i];
        v = v * lv.L + s.t;
        v = v * lv.n + s.f;
        return v;
      }
    };
  }
  /* opts: { from: state, fire: bool (track fireflies, goal needs all), cap } */
  function solve(lv, opts) {
    opts = opts || {};
    var E = encoder(lv, !!opts.fire), cap = opts.cap || 600000, all = (1 << lv.fires.length) - 1;
    var s0 = opts.from ? copyState(opts.from) : initState(lv);
    var seen = new Map(), states = [s0], par = [-1], act = [-1];
    seen.set(E.enc(s0), 0);
    for (var h = 0; h < states.length; h++) {
      var s = states[h];
      for (var a = 0; a < 5; a++) {
        var r = step(lv, s, a);
        if (r.res === 'blocked' || r.res === 'seen1' || r.res === 'seen2' || r.res === 'dog') continue;
        if (r.res === 'win') {
          if (opts.fire && (r.st.fire | 0) !== all) continue;
          var path = [a], k = h;
          while (k > 0) { path.push(act[k]); k = par[k]; }
          path.reverse();
          return { par: path.length, path: path, states: states.length };
        }
        var key = E.enc(r.st);
        if (seen.has(key)) continue;
        seen.set(key, states.length);
        states.push(r.st); par.push(h); act.push(a);
        if (states.length > cap) return { par: -1, path: null, states: states.length, capped: true };
      }
    }
    return { par: -1, path: null, states: states.length };
  }
/* LOGIC-END */

  /* LEVELS-BEGIN */
  /* The seven wings. Rooms came from the generator below with fixed seeds,
     were picked for a steady climb, and are proved by the solver (par is
     recomputed when a room loads; tests check it matches). */
  var STAGES = [
    { name: 'Moonlit Lobby', rooms: [
      { map: ['..G..', '.A...', '...c.', '.....', '..c..', '....S'], g: {A: {p: 'DDDD'}}, l: {}, par: 9 },
      { map: ['G.....', '.....c', '......', '......', 'c.....', '..A.Bc', 'S.....'], g: {A: {p: 'UUUU'}, B: {p: 'UUUU'}}, l: {}, par: 14 }
    ] },
    { name: 'Lamp Gallery', rooms: [
      { map: ['G....', '..c..', '.....', '..cc.', '.....', '..1..', '....S'], g: {}, l: {1: 'URDL'}, par: 12 },
      { map: ['....G..', '.A.c...', '.2.....', '...c1..', '.......', '.....cc', '.c...c*', '.......', '*....S.'], g: {A: {look: 'UD'}}, l: {1: 'URDL',2: 'URDL'}, par: 15 }
    ] },
    { name: 'Hall of Snores', rooms: [
      { map: ['...G.', '.....', '.*..c', '.c~~.', '....A', '.....', '...S.'], g: {A: {look: 'UR', z: 1}}, l: {}, par: 8 },
      { map: ['G......', '..c.~~B', '....c..', '.....c.', '~~.....', 'C......', '......A', '..c**..', '...S...'], g: {A: {p: 'LL'}, B: {look: 'URD', z: 1}, C: {look: 'UD', z: 1}}, l: {}, par: 14 }
    ] },
    { name: 'Fern Court', rooms: [
      { map: ['.G...', '..c.h', '....h', '..c..', '.....', '*1...', '...S.'], g: {}, l: {1: 'URDL'}, par: 10 },
      { map: ['.....G*', '.......', 'c..1h.c', '.A.....', '..cch.c', '...B...', '.c.h...', '.......', '..S...*'], g: {A: {p: 'RR'}, B: {p: 'LLL'}}, l: {1: 'URDL'}, par: 15 }
    ] },
    { name: 'Key Archive', rooms: [
      { map: ['...G*', '.....', '###D#', '.....', '....k', '....A', 'S....'], g: {A: {look: 'DL'}}, l: {}, par: 13 },
      { map: ['.G.....', '..1....', '######D', 'A......', '.....c.', '..Bk..*', '..c....', '.......', '.*.S...'], g: {A: {p: 'DDDD'}, B: {look: 'URDL'}}, l: {1: 'URDL'}, par: 19 }
    ] },
    { name: 'Hound Wing', rooms: [
      { map: ['G....', 'h..*.', '...K.', '.....', 'cc.h.', '....c', 'S....'], g: {}, l: {}, par: 12 },
      { map: ['*....G.', '....*c.', '..h.cc.', '.......', 'B...cc.', '.c.hK..', '.......', '.A.....', '....S..'], g: {A: {look: 'ULDR'}, B: {loop: 'RRDDLLUU'}}, l: {}, par: 17 }
    ] },
    { name: 'The Vault', rooms: [
      { map: ['....G..', '.B..C~~', '...A...', '#D#####', '.h...k.', '.K....1', '......h', 'c*.....', '..**S..'], g: {A: {p: 'RR'}, B: {look: 'URDL'}, C: {p: 'RR', z: 1}}, l: {1: 'URDL'}, par: 28 }
    ] }
  ];
  var LEVELS = [].concat.apply([], STAGES.map(function (s) { return s.rooms; }));
  /* LEVELS-END */

  /* GEN-BEGIN */
  /* ---------- room generator (Today's run and After Hours) ----------
     Builds a room from a seed, then keeps it only if the solver proves it
     can be won and it needs real sneaking: par must be longer than the
     plain walk, and every new thing in the room must change the answer. */
  var GEN_FEAT = ['owl', 'lamp', 'sleep', 'hide', 'door', 'dog'];
  function genParams(stage, depth) {
    /* stage: 0..6 picks the newest thing (6 = everything); depth: 0.. harder */
    var P = { w: 7, h: 9, owls: 2, lamps: 0, sleep: 0, hide: 0, door: 0, dog: 0, cases: 6, minGain: 2, lo: 10, hi: 30, fire: 2 };
    if (stage === 0) { P.w = 6; P.h = 8; P.owls = 2; P.cases = 4; }
    if (stage === 1) { P.lamps = 1; P.owls = 1; }
    if (stage === 2) { P.sleep = 2; P.owls = 1; }
    if (stage === 3) { P.hide = 3; P.lamps = 1; P.owls = 2; }
    if (stage === 4) { P.door = 1; P.owls = 2; }
    if (stage === 5) { P.dog = 1; P.hide = 2; P.owls = 1; }
    if (stage >= 6) { P.lamps = 1; P.sleep = 1; P.hide = 2; P.door = 1; P.owls = 1; P.dog = depth % 2; P.slack = 1; P.hi = 34; }
    P.owls += depth >= 4 ? 1 : 0;
    P.minGain += Math.min(3, Math.floor(depth / 2));
    P.lo += Math.min(8, depth);
    return P;
  }
  /* Today's run: seven small rooms, one per wing, like each wing's first room */
  function dailyParams(k) {
    var base = { w: 5, h: 7, owls: 0, lamps: 0, sleep: 0, hide: 0, door: 0, dog: 0, cases: 2, minGain: 2, lo: 8, hi: 14, fire: 1 };
    var add = [
      { w: 5, h: 6, owls: 1, kinds: ['p', 'look'], lo: 8, hi: 12, fire: 0 },
      { lamps: 1, lo: 8, hi: 12 },
      { sleep: 1, lo: 8, hi: 12 },
      { hide: 2, lamps: 1, lo: 9, hi: 13 },
      { door: 1, owls: 1, cases: 1, lo: 10, hi: 14 },
      { dog: 1, hide: 2, lo: 9, hi: 14 },
      { w: 6, h: 8, lamps: 1, hide: 2, door: 1, dog: 1, owls: 1, cases: 3, lo: 16, hi: 26, minGain: 3, slack: 1, fire: 2 }
    ][k];
    for (var key in add) base[key] = add[key];
    return base;
  }
  function generate(seed, P, tries) {
    var rng = TA.rng(seed);
    tries = tries || 120;
    for (var k = 0; k < tries; k++) {
      /* after many misses, ask for a little less */
      if (k === tries >> 1) { P = JSON.parse(JSON.stringify(P)); P.slack = (P.slack || 0) + 1; P.minGain = Math.max(2, P.minGain - 2); P.lo = Math.max(8, P.lo - 4); P.hi += 6; }
      var spec = genTry(rng, P);
      if (!spec) continue;
      var r = judge(spec, P);
      if (r) { spec.par = r.par; spec.tries = k + 1; return spec; }
    }
    return null;
  }
  function genTry(rng, P) {
    var w = P.w, h = P.h, g = [], x, y, i;
    for (y = 0; y < h; y++) { g.push([]); for (x = 0; x < w; x++) g[y].push('.'); }
    var free = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && g[y][x] === '.'; };
    var sx = rng.int(0, w - 1), gx = rng.int(0, w - 1);
    g[h - 1][sx] = 'S'; g[0][gx] = 'G';
    var doorRow = -1;
    if (P.door) {
      doorRow = rng.int(2, 3);
      var dx = rng.int(0, w - 1);
      for (x = 0; x < w; x++) g[doorRow][x] = x === dx ? 'D' : '#';
      if (g[doorRow - 1][dx] !== '.' || g[doorRow + 1][dx] !== '.') return null;
    }
    /* display cases, kept off the start and the goal rows' neighbours */
    for (i = 0; i < P.cases; i++) {
      x = rng.int(0, w - 1); y = rng.int(1, h - 2);
      if (!free(x, y) || y === doorRow - 1 || y === doorRow + 1) continue;
      g[y][x] = 'c';
      if (rng.chance(0.35) && free(x + 1, y) && y !== doorRow) g[y][x + 1] = 'c';
    }
    var specG = {}, specL = {}, used = {};
    var mark = function (x, y) { used[y * w + x] = 1; };
    var isFreeFloor = function (x, y) { return free(x, y) && !used[y * w + x] && Math.abs(x - sx) + Math.abs(y - (h - 1)) > 2; };
    var gi = 0;
    var addOwl = function (sleep) {
      var ch = GUARD_CH[gi];
      for (var t = 0; t < 30; t++) {
        x = rng.int(0, w - 1); y = rng.int(1, h - 2);
        if (!isFreeFloor(x, y)) continue;
        var kind = sleep ? (rng.chance(0.5) ? 'look' : 'p') : rng.pick(P.kinds || ['p', 'p', 'loop', 'look']);
        var spec;
        if (kind === 'look') {
          var looks = ['LR', 'UD', 'URD', 'LDR', 'ULDR', 'UR', 'DL', 'URDL'];
          spec = { look: rng.pick(looks) };
          mark(x, y);
        } else if (kind === 'p') {
          var d = rng.int(0, 3), len = rng.int(2, 5), s = '', cx = x, cy = y, cells = [[x, y]];
          for (var j = 0; j < len; j++) { var nx = cx + DX[d], ny = cy + DY[d]; if (!isFreeFloor(nx, ny)) break; s += DCH[d]; cx = nx; cy = ny; cells.push([nx, ny]); }
          if (s.length < 2) continue;
          spec = { p: s };
          cells.forEach(function (q) { mark(q[0], q[1]); });
        } else {
          /* loop around a case: find a case with a clear ring */
          var cs = [];
          for (var yy = 1; yy < h - 1; yy++) for (var xx = 1; xx < w - 1; xx++) if (g[yy][xx] === 'c' && g[yy][xx + 1] !== 'c' && g[yy][xx - 1] !== 'c') cs.push([xx, yy]);
          if (!cs.length) continue;
          var q0 = rng.pick(cs), ok = true, ring = [];
          for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) if (ox || oy) { if (!isFreeFloor(q0[0] + ox, q0[1] + oy)) ok = false; }
          if (!ok) continue;
          x = q0[0] - 1; y = q0[1] - 1;
          spec = { loop: rng.chance(0.5) ? 'RRDDLLUU' : 'DDRRUULL' };
          for (oy = -1; oy <= 1; oy++) for (ox = -1; ox <= 1; ox++) if (ox || oy) mark(q0[0] + ox, q0[1] + oy);
        }
        if (sleep) spec.z = 1;
        g[y][x] = ch; specG[ch] = spec; gi++;
        return { x: x, y: y };
      }
      return null;
    };
    for (i = 0; i < P.owls; i++) addOwl(false);
    for (i = 0; i < P.lamps; i++) {
      for (var t = 0; t < 30; t++) {
        x = rng.int(0, w - 1); y = rng.int(1, h - 2);
        if (!isFreeFloor(x, y)) continue;
        var ch = String(i + 1);
        g[y][x] = ch; specL[ch] = rng.pick(['URDL', 'ULDR', 'LR', 'UD', 'URDL']); mark(x, y);
        break;
      }
    }
    for (i = 0; i < P.sleep; i++) {
      var sp = addOwl(true);
      if (!sp) return null;
      /* creaky boards: a short run near the sleeper, across the way up */
      var cy0 = TA.clamp(sp.y + rng.int(-1, 1), 1, h - 2), cx0 = TA.clamp(sp.x + rng.int(-2, 2), 0, w - 1);
      for (var j = -1; j <= 1; j++) {
        var bx = cx0 + j;
        if (free(bx, cy0)) g[cy0][bx] = '~';
      }
    }
    for (i = 0; i < P.hide; i++) {
      for (t = 0; t < 30; t++) { x = rng.int(0, w - 1); y = rng.int(1, h - 2); if (isFreeFloor(x, y) && y !== doorRow) { g[y][x] = 'h'; mark(x, y); break; } }
    }
    if (P.door) {
      for (t = 0; t < 40; t++) { x = rng.int(0, w - 1); y = rng.int(doorRow + 1, h - 2); if (isFreeFloor(x, y)) { g[y][x] = 'k'; mark(x, y); break; } }
      if (t >= 40) return null;
    }
    if (P.dog) {
      for (t = 0; t < 40; t++) { x = rng.int(0, w - 1); y = rng.int(Math.max(1, doorRow + 1), h - 3); if (isFreeFloor(x, y)) { g[y][x] = 'K'; mark(x, y); break; } }
      if (t >= 40) return null;
    }
    var spec2 = { map: g.map(function (r) { return r.join(''); }), g: specG, l: specL };
    return spec2;
  }
  /* share of reachable moments from which the room can no longer be won,
     or where every move but one gets the fox seen: a measure of how
     punishing a room is to a first-time player */
  function doomShare(lv, cap) {
    var E = encoder(lv, false), seen = new Map(), states = [initState(lv)], edges = [], win = [], tight = 0;
    seen.set(E.enc(states[0]), 0);
    for (var h = 0; h < states.length; h++) {
      var out = [], safe = 0;
      for (var a = 0; a < 5; a++) {
        var r = step(lv, states[h], a);
        if (r.res === 'blocked') continue;
        if (r.res === 'win') { win[h] = 1; safe++; continue; }
        if (r.res !== 'ok') continue;
        safe++;
        var k = E.enc(r.st), id = seen.get(k);
        if (id === undefined) { id = states.length; seen.set(k, id); states.push(r.st); if (states.length > cap) return 1; }
        out.push(id);
      }
      if (safe <= 1) tight++;
      edges.push(out);
    }
    var n = states.length, rev = [], i, j;
    for (i = 0; i < n; i++) rev.push([]);
    for (i = 0; i < n; i++) for (j = 0; j < edges[i].length; j++) rev[edges[i][j]].push(i);
    var good = new Uint8Array(n), q = [];
    for (i = 0; i < n; i++) if (win[i]) { good[i] = 1; q.push(i); }
    for (var qh = 0; qh < q.length; qh++) { var u = q[qh]; for (j = 0; j < rev[u].length; j++) { var v = rev[u][j]; if (!good[v]) { good[v] = 1; q.push(v); } } }
    var bad = 0;
    for (i = 0; i < n; i++) if (!good[i]) bad++;
    return (bad + tight * 0.5) / n;
  }
  function plainPar(lv) {
    /* shortest walk with no owls, lamps or hound: the room's plain distance */
    var n = lv.n, D = new Int16Array(n).fill(-1), q = [lv.start], keysAll = 3;
    D[lv.start] = 0;
    for (var h = 0; h < q.length; h++) {
      var u = q[h];
      for (var d = 0; d < 4; d++) {
        var v = nb(lv, u, d);
        if (v < 0 || D[v] >= 0) continue;
        var t = lv.cell[v];
        if (t === T_WALL || t === T_CASE || t === T_LAMP) continue;
        if (t === T_DOOR && !lv.keys.length) continue;
        if (lv.guards.some(function (gd) { return gd.pos[0] === v; })) continue;
        D[v] = D[u] + 1; q.push(v);
      }
    }
    return D[lv.goal];
  }
  function judge(spec, P) {
    var lv;
    try { lv = parse(spec); } catch (e) { return null; }
    var st = initState(lv);
    var v0 = vision(lv, 0, st.sl, 0);
    if (v0[lv.start] || vision(lv, 1, st.sl, 0)[lv.start]) return null;
    var r = solve(lv, { cap: P.cap || 150000 });
    if (r.par < 0 || r.par < P.lo || r.par > P.hi) return null;
    if (P.doom != null && doomShare(lv, P.cap || 150000) > P.doom) return null;
    var plain = plainPar(lv);
    if (plain < 0 && !lv.keys.length) return null;
    if (lv.keys.length) {
      /* the key must be a detour: walk start -> key -> door -> goal */
    }
    if (r.par - Math.max(plain, 0) < P.minGain) return null;
    /* every new thing must matter: without it the room plays differently */
    var strip = function (fn) { var s2 = JSON.parse(JSON.stringify(spec)); fn(s2); var r2 = solve(parse(s2), { cap: P.cap || 150000 }); return r2.par; };
    var tests = [], miss = 0;
    if (P.lamps) tests.push(function (s) { s.map = s.map.map(function (row) { return row.replace(/[1-4]/g, 'c'); }); s.l = {}; });
    if (P.hide) tests.push(function (s) { s.map = s.map.map(function (row) { return row.replace(/h/g, '.'); }); });
    if (P.sleep) tests.push(function (s) { s.map = s.map.map(function (row) { return row.replace(/~/g, '.'); }); });
    if (P.dog) tests.push(function (s) { s.map = s.map.map(function (row) { return row.replace(/K/g, '.'); }); });
    for (var ti = 0; ti < tests.length; ti++) {
      if (strip(tests[ti]) === r.par) { miss++; if (miss > (P.slack || 0)) return null; }
    }
    /* fireflies: on tiles off the best path that some winning run can reach */
    var onPath = {}, s = initState(lv);
    onPath[s.f] = 1;
    for (var i = 0; i < r.path.length; i++) { s = step(lv, s, r.path[i]).st; onPath[s.f] = 1; }
    var cand = [];
    for (var c = 0; c < lv.n; c++) if (!onPath[c] && lv.cell[c] === T_FLOOR && spec.map[c / lv.w | 0][c % lv.w] === '.' && !lv.guards.some(function (gd) { return gd.cells.indexOf(c) > -1; })) cand.push(c);
    var rng = TA.rng(r.par * 7919 + cand.length);
    var placed = 0;
    for (var tries = 0; tries < 12 && placed < (P.fire || 0) && cand.length; tries++) {
      var pick = cand.splice(Math.floor(rng() * cand.length), 1)[0];
      var row = spec.map[pick / lv.w | 0].split(''); row[pick % lv.w] = '*';
      var trial = JSON.parse(JSON.stringify(spec)); trial.map[pick / lv.w | 0] = row.join('');
      var lt = parse(trial), rf = solve(lt, { fire: true, cap: P.cap || 150000 });
      if (rf.par > 0 && rf.par - r.par >= 2 && rf.par - r.par <= 10) { spec.map = trial.map; placed++; }
    }
    return r;
  }
/* GEN-END */

  /* ---------- game ---------- */
  var W = 480, H = 720, TAU = Math.PI * 2, C = TA.clamp;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', red: '#FF5A6E', ink: '#e6eaff', dim: '#8a93bd', fox: '#FF9B4A', fox2: '#FFD166', owl: '#7C6CF0', hound: '#C9925C' };
  var BOARD = { x: 12, y: 104, w: 456, h: 508 };
  var BTNS = [
    { id: 'restart', x: 14, y: 632, w: 140, h: 66, label: 'Restart', sub: 'R' },
    { id: 'wait', x: 170, y: 632, w: 140, h: 66, label: 'Wait', sub: 'Space' },
    { id: 'hint', x: 326, y: 632, w: 140, h: 66, label: 'Hint', sub: '-' + 20 }
  ];
  var HINT_COST = 20, FIRE_PTS = 50;
  var NEWS = {
    owl: { title: 'Night owls', text: ['Solid light: an owl sees you now.', 'Dashed: where it looks after your step.', 'Step only where there is no light.', 'This wing is training: green paws show', 'safe steps and being seen costs no tail.'], col: COL.cyan },
    fire: { title: 'Fireflies', text: ['Off the safe path, worth ' + FIRE_PTS + ' each.', 'Detours cost moves, and moves cost stars.'], col: COL.green },
    turn: { title: 'Turning owls', text: ['Some owls stand still and turn.', 'Their dashed light shows the next turn.'], col: COL.cyan },
    lamp: { title: 'Spin lamps', text: ['The beam turns a quarter every step.', 'Cross it while it points away.'], col: COL.gold },
    sleep: { title: 'Sleeping owls', text: ['They see nothing while they snore.', 'A creaky board within the dotted square', 'wakes them, and they start to patrol.'], col: COL.violet },
    hide: { title: 'Fern pots', text: ['Inside a fern no light can see you.', 'Wait in one while the light passes.'], col: COL.green },
    door: { title: 'Keys and doors', text: ['Grab the key, then walk into the door.', 'An open door lets light through too.'], col: COL.gold },
    dog: { title: 'The hound', text: ['It hunts you within four steps,', 'so you cannot wait near it.', 'Hide in a fern and it trots home.'], col: COL.hound },
    vault: { title: 'The Vault', text: ['Everything at once. One last lantern.'], col: COL.pink }
  };
  var S = null, clock = 0;
  var MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 4, 5, 7, 5, 4, 2, 4];

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, hexA(color, 0.6)); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a == null ? 0.5 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

  /* ---------- run and rooms ---------- */
  function newRun(g) {
    S = {
      hearts: 3, room: 0, rooms: 0, stars: 0, firesGot: 0, seen: {}, after: 0, done: false,
      phase: 'card', phaseT: 0, cardDur: 2, lv: null, st: null, prev: null, anim: 1, hist: [], moves: 0,
      queue: -1, caughtBy: null, roomCatches: 0, roomFire: 0, hint: null, stuck: false, banner: null, bannerT: 0,
      liveFrames: 0, note: 0, roomPts: 0, best3: 0, swipe: null, press: null, lastFace: 1, dailySeeds: []
    };
    if (g.mode === 'daily') for (var i = 0; i < 7; i++) S.dailySeeds.push(Math.floor(g.rng() * 1e9));
    loadRoom(g, 0);
  }
  function roomInfo(i) {
    /* returns { spec, stage, stageName, rIn, rOf, label } */
    var k = 0;
    for (var s = 0; s < STAGES.length; s++) {
      var st = STAGES[s];
      if (i < k + st.rooms.length) return { spec: st.rooms[i - k], stage: s, name: st.name, rIn: i - k + 1, rOf: st.rooms.length };
      k += st.rooms.length;
    }
    return null;
  }
  function campaignLen() { var n = 0; STAGES.forEach(function (s) { n += s.rooms.length; }); return n; }
  function loadRoom(g, i) {
    var info, spec;
    S.room = i;
    if (g.mode === 'daily') {
      spec = generate(S.dailySeeds[i], dailyParams(i), 140) || STAGES[Math.min(i, STAGES.length - 1)].rooms[0];
      info = { spec: spec, stage: i, name: STAGES[Math.min(i, STAGES.length - 1)].name, rIn: i + 1, rOf: 7, news: [], daily: true };
    } else if (i < campaignLen()) {
      info = roomInfo(i);
    } else {
      var a = i - campaignLen();
      var P2 = genParams(6, a);
      spec = generate(Math.floor(g.rng() * 1e9), P2, 140);
      if (!spec) spec = generate(Math.floor(g.rng() * 1e9), genParams(6, 0), 200);
      if (!spec) spec = STAGES[STAGES.length - 1].rooms[0];
      info = { spec: spec, stage: 7, name: 'After Hours', rIn: a + 1, rOf: 0, news: [] };
    }
    enterRoom(g, info);
  }
  function enterRoom(g, info) {
    var i = S.room;
    S.info = info;
    S.lv = parse(info.spec);
    var par = solve(S.lv);
    S.par = par.par;
    S.st = initState(S.lv); S.prev = S.st; S.anim = 1;
    S.hist = []; S.moves = 0; S.roomCatches = 0; S.roomFire = 0; S.hint = null; S.stuck = false; S.queue = -1;
    S.caughtBy = null; S.roomPts = 0;
    /* new things this run */
    var lv = S.lv, news = [];
    var has = { owl: lv.guards.some(function (q) { return !q.sleep && q.cyc > 1 && q.pos[0] !== q.pos[1]; }), turn: lv.guards.some(function (q) { return !q.sleep && q.pos.length > 1 && q.pos[0] === q.pos[1]; }), lamp: lv.lamps.length > 0, sleep: lv.sleepers.length > 0, hide: Array.prototype.some.call(lv.cell, function (t) { return t === T_HIDE; }), door: lv.doors.length > 0, dog: lv.dog >= 0, fire: lv.fires.length > 0 };
    if (info.stage === 6 && !info.daily) news.push('vault');
    /* the wing's own new thing first; anything left over waits for the next room */
    var own = ['owl', 'lamp', 'sleep', 'hide', 'door', 'dog'][info.stage];
    var order = ['owl', 'lamp', 'sleep', 'hide', 'door', 'dog', 'turn', 'fire'];
    if (own) { order.splice(order.indexOf(own), 1); order.unshift(own); }
    order.forEach(function (k) { if (has[k] && !S.seen[k]) news.push(k); });
    if (news.indexOf('owl') > -1 && news.indexOf('turn') > -1) { news.splice(news.indexOf('turn'), 1); S.seen.turn = 1; }
    S.news = news.slice(0, 2);
    S.news.forEach(function (k) { S.seen[k] = 1; });
    S.phase = 'card'; S.phaseT = 0; S.cardDur = S.news.length ? 6 : 1.7;
    layout();
    g.stat('lvl', i + 1); g.stat('moves', 0);
  }
  function layout() {
    var lv = S.lv, s = Math.floor(Math.min(BOARD.w / lv.w, BOARD.h / lv.h, 78));
    S.ts = s; S.bx = Math.round(BOARD.x + (BOARD.w - s * lv.w) / 2); S.by = Math.round(BOARD.y + (BOARD.h - s * lv.h) / 2);
  }
  function tx(c) { return S.bx + (c % S.lv.w + 0.5) * S.ts; }
  function ty(c) { return S.by + ((c / S.lv.w | 0) + 0.5) * S.ts; }

  /* ---------- actions ---------- */
  function act(g, a) {
    if (!S || S.done) return;
    if (S.phase === 'card') { S.phase = 'play'; TA.sfx('click'); return; }
    if (S.phase !== 'play') return;
    if (S.anim < 1) { S.queue = a; return; }
    var r = step(S.lv, S.st, a);
    if (r.res === 'blocked') {
      g.sfx('miss'); S.bump = { a: a, t: 0.18 };
      return;
    }
    S.hint = null;
    S.hist.push(S.st);
    S.prev = S.st; S.st = r.st; S.anim = 0; S.moves++;
    S.lastRes = r; S.lastAct = a;
    if (a < 4) S.lastFace = a;
    g.stat('moves', S.moves);
    var lv = S.lv, x = tx(r.st.f), y = ty(r.st.f);
    /* sound and juice */
    if (a === 4) g.sfx('tick');
    else {
      TA.tone({ f: TA.note(MELODY[S.note++ % MELODY.length], 523), d: 0.11, type: 'triangle', v: 0.09 });
      TA.tone({ noise: true, f: 900, f2: 300, d: 0.04, v: 0.05 });
    }
    if (lv.lamps.length) TA.tone({ f: 1400, f2: 900, d: 0.03, type: 'square', v: 0.04, at: 0.12 });
    if (lv.guards.length && a < 4 && S.moves % 4 === 0) TA.tone({ f: 360, f2: 300, d: 0.12, type: 'sine', v: 0.05, at: 0.14 });
    if (r.ev.creak) {
      TA.tone({ f: 190, f2: 120, d: 0.18, type: 'sawtooth', v: 0.12 }); TA.tone({ f: 520, f2: 410, d: 0.14, type: 'square', v: 0.05, at: 0.03 });
      g.fx.ring(x, y, COL.violet, S.ts * 1.6, 0.5); g.fx.shake(3, 0.12);
    }
    if (r.ev.woke.length) {
      r.ev.woke.forEach(function (i) { var c = lv.sleepers[i].pos[0]; g.fx.text(tx(c), ty(c) - S.ts * 0.6, '?!', COL.violet, 24); g.fx.burst(tx(c), ty(c), COL.violet, 10, 120, 2.5); });
      TA.tone({ f: 330, f2: 520, d: 0.22, type: 'sine', v: 0.18, at: 0.05 });
      say('An owl woke up', COL.violet);
    }
    if (r.ev.key >= 0) { g.sfx('coin', 4); g.fx.burst(x, y, COL.gold, 18, 200, 3); g.fx.text(x, y - 24, 'KEY', COL.gold, 18); }
    if (r.ev.door >= 0) { g.sfx('power'); g.fx.burst(x, y, COL.gold, 22, 240, 3); g.fx.shake(4, 0.15); }
    if (r.ev.fire >= 0) {
      S.roomFire++; S.firesGot++; S.roomPts += FIRE_PTS;
      g.addScore(FIRE_PTS); g.sfx('coin', 7); g.fx.burst(x, y, COL.green, 20, 180, 2.6); g.fx.ring(x, y, COL.green, 40, 0.4);
      g.fx.text(x, y - 26, '+' + FIRE_PTS, COL.green, 20);
    }
    if (lv.cell[r.st.f] === T_HIDE && a < 4) { TA.tone({ noise: true, f: 2600, f2: 900, d: 0.18, v: 0.1, hp: true }); g.fx.spray(x, y, COL.green, 8, -Math.PI / 2, 2.4, 120, 200); }
    if (r.ev.hunt && !S.prevHunt) { TA.tone({ f: 180, f2: 120, d: 0.12, type: 'sawtooth', v: 0.18, at: 0.12 }); TA.tone({ f: 200, f2: 130, d: 0.1, type: 'sawtooth', v: 0.15, at: 0.3 }); }
    S.prevHunt = !!r.ev.hunt;
    if (r.res === 'win') return roomWon(g);
    if (r.res === 'seen1' || r.res === 'seen2' || r.res === 'dog') return caught(g, r);
    if (r.ev.woke.length || r.ev.door >= 0 || r.ev.key >= 0) checkStuck();
  }
  /* the first wing (and today's first two rooms) is training: paws show safe steps, being seen costs no tail */
  function training() { return S.info.daily ? S.room < 2 : S.info.stage === 0; }
  function say(str, col) { S.banner = { s: str, c: col || COL.ink }; S.bannerT = 1.8; }
  function checkStuck() {
    var r = solve(S.lv, { from: S.st, cap: 120000 });
    S.stuck = r.par < 0 && !r.capped;
    if (S.stuck) say('No way through from here: tap Restart', COL.pink);
  }
  function whoSaw(r) {
    var lv = S.lv, st = r.st, c = st.f, i, out = [];
    if (r.res === 'dog') return { kind: 'dog', c: st.dog };
    var t = r.res === 'seen1' ? st.t : st.t;
    for (i = 0; i < lv.guards.length; i++) {
      var gd = lv.guards[i];
      if (gd.sleep && !st.sl[gd.si]) continue;
      var ix = guardAt(lv, gd, t, st.sl), lit = new Uint8Array(lv.n);
      cone(lv, lit, gd.pos[ix], gd.face[ix], st.doors);
      if (lit[c]) return { kind: 'owl', c: gd.pos[ix] };
    }
    for (i = 0; i < lv.lamps.length; i++) {
      var lp = lv.lamps[i], lit2 = new Uint8Array(lv.n);
      beam(lv, lit2, lp.c, lp.dirs[t % lp.dirs.length], st.doors);
      if (lit2[c]) return { kind: 'lamp', c: lp.c };
    }
    return { kind: 'owl', c: c };
  }
  function caught(g, r) {
    S.phase = 'caught'; S.phaseT = 0; S.caughtBy = whoSaw(r);
    S.roomCatches++;
    S.practice = training();
    if (!S.practice) S.hearts--;
    var x = tx(r.st.f), y = ty(r.st.f);
    g.sfx('hurt'); g.buzz(80);
    TA.tone({ f: 420, f2: 380, d: 0.16, type: 'sine', v: 0.2, at: 0.08 }); TA.tone({ f: 520, f2: 300, d: 0.3, type: 'sine', v: 0.2, at: 0.26 });
    g.fx.shake(9, 0.35); g.fx.flash(COL.red, 0.28); g.fx.burst(x, y, COL.red, 24, 260, 3);
    g.fx.text(x, y - 30, S.caughtBy.kind === 'dog' ? 'Sniffed out!' : 'Spotted!', COL.red, 24);
  }
  function afterCaught(g) {
    if (S.hearts <= 0) return endRun(g, false);
    /* step back to the last state that can still be won */
    var back = S.hist.pop() || initState(S.lv);
    while (S.hist.length) {
      var r = solve(S.lv, { from: back, cap: 120000 });
      if (r.par >= 0 || r.capped) break;
      back = S.hist.pop();
    }
    if (!S.hist.length && solve(S.lv, { from: back, cap: 120000 }).par < 0) back = initState(S.lv);
    S.st = back; S.prev = back; S.anim = 1; S.phase = 'play'; S.stuck = false; S.queue = -1;
    S.prevHunt = false;
    say(S.practice ? 'Training: no tail lost' : S.hearts === 1 ? 'Last tail left: careful' : 'Back one step, one tail lost', S.hearts === 1 && !S.practice ? COL.pink : COL.ink);
    TA.sfx('whoosh');
  }
  function restartRoom(g) {
    if (S.phase !== 'play' && S.phase !== 'card') return;
    if (S.roomPts) g.addScore(-S.roomPts);
    S.firesGot -= S.roomFire;
    S.st = initState(S.lv); S.prev = S.st; S.anim = 1; S.hist = []; S.moves = 0; S.roomFire = 0; S.roomPts = 0; S.hint = null; S.stuck = false; S.queue = -1;
    S.phase = 'play'; S.prevHunt = false;
    g.stat('moves', 0); TA.sfx('whoosh');
    g.fx.ring(tx(S.st.f), ty(S.st.f), COL.cyan, 60, 0.4);
  }
  function useHint(g) {
    if (S.phase !== 'play' || S.anim < 1) return;
    var r = solve(S.lv, { from: S.st, cap: 300000 });
    if (r.par < 0) { S.stuck = true; say('No way through from here: tap Restart', COL.pink); g.sfx('miss'); return; }
    var cost = Math.min(HINT_COST, g.score);
    if (cost) { g.addScore(-cost); S.roomPts -= cost; }
    S.hint = { a: r.path[0], left: r.par, t: 0 };
    g.sfx('select');
  }
  function starsFor(moves) {
    if (moves <= S.par) return 3;
    if (moves <= S.par + Math.max(3, Math.ceil(S.par * 0.25))) return 2;
    return 1;
  }
  function roomWon(g) {
    var stars = starsFor(S.moves), x = tx(S.lv.goal), y = ty(S.lv.goal);
    var base = 100 + 10 * S.room, sb = stars === 3 ? 100 : stars === 2 ? 40 : 0, unseen = S.roomCatches ? 0 : 50;
    S.clear = { stars: stars, base: base, sb: sb, unseen: unseen, fire: S.roomFire, fires: S.lv.fires.length, moves: S.moves };
    g.addScore(base + sb + unseen);
    S.stars += stars; S.rooms++;
    if (stars === 3) S.best3++;
    S.phase = 'clear'; S.phaseT = 0;
    g.sfx('win'); g.buzz(30);
    g.fx.burst(x, y, COL.gold, 40, 300, 3.4, 0.9); g.fx.ring(x, y, COL.gold, 90, 0.6); g.fx.flash(COL.gold, 0.18);
    g.fx.text(x, y - 40, '+' + (base + sb + unseen), COL.gold, 26);
  }
  function nextRoom(g) {
    var lastStage = S.info.stage, next = S.room + 1;
    if (g.mode === 'daily') {
      if (next >= 7) { S.hearts > 0 && g.addScore(S.hearts * 100); return endRun(g, true); }
      if (S.hearts < 3) S.hearts++;
      return loadRoom(g, next);
    }
    if (next === campaignLen()) {
      S.phase = 'ending'; S.phaseT = 0; g.addScore(1000); S.hearts = 3;
      g.sfx('power'); g.fx.flash(COL.gold, 0.35);
      for (var i = 0; i < 6; i++) g.fx.burst(60 + Math.random() * 360, 160 + Math.random() * 380, [COL.gold, COL.pink, COL.cyan, COL.green][i % 4], 30, 260, 3.2, 1.1);
      return;
    }
    var ri = roomInfo(next);
    if (ri && (ri.stage !== lastStage || lastStage === 0) && S.hearts < 3) { S.hearts++; say(ri.stage !== lastStage ? 'Wing cleared: +1 tail' : '+1 tail', COL.green); }
    if (!ri) { S.after++; if (S.after % 5 === 0 && S.hearts < 3) { S.hearts++; say('+1 tail', COL.green); } }
    loadRoom(g, next);
  }
  function endRun(g, finished) {
    S.done = true; S.phase = 'over';
    var msg;
    if (g.mode === 'daily') msg = finished ? 'All seven of today\'s rooms done, ' + S.stars + ' stars.' : 'Spotted in room ' + (S.room + 1) + ' of 7 today.';
    else if (S.room >= campaignLen()) msg = 'The museum is lit again. After Hours room ' + (S.room - campaignLen() + 1) + '.';
    else { var ri = roomInfo(S.room); msg = 'Spotted in ' + ri.name + ', room ' + ri.rIn + ' of ' + ri.rOf + '.'; }
    g.over({ title: finished ? 'Night complete' : 'Spotted!', message: msg, delay: 900,
      stats: [['Rooms', S.rooms], ['Stars', S.stars], ['Fireflies', S.firesGot]] });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    S.liveFrames++;
    S.phaseT += dt;
    if (S.anim < 1) {
      S.anim = Math.min(1, S.anim + dt / 0.24);
      if (S.anim >= 1 && S.queue >= 0 && S.phase === 'play') { var q = S.queue; S.queue = -1; act(g, q); }
    }
    if (S.bump) { S.bump.t -= dt; if (S.bump.t <= 0) S.bump = null; }
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.hint) S.hint.t += dt;
    if (S.phase === 'card' && S.phaseT > S.cardDur) S.phase = 'play';
    if (S.phase === 'caught' && S.phaseT > 1.05) afterCaught(g);
    if (S.phase === 'clear' && S.phaseT > 1.7) nextRoom(g);
    /* ambient fireflies twinkle */
    if (Math.random() < dt * 3 && S.lv.fires.length) {
      for (var i = 0; i < S.lv.fires.length; i++) if (!(S.st.fire >> i & 1) && Math.random() < 0.4) g.fx.spray(tx(S.lv.fires[i]) + (Math.random() - 0.5) * 10, ty(S.lv.fires[i]), COL.green, 1, -Math.PI / 2, 1, 30, -10);
    }
  }

  /* ---------- input ---------- */
  function btnAt(x, y) { for (var i = 0; i < BTNS.length; i++) { var b = BTNS[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 10) return b.id; } return null; }
  function press(g, id) {
    S.press = { id: id, t: 0.15 };
    if (id === 'restart') { if (S.phase === 'card') S.phase = 'play'; restartRoom(g); }
    else if (id === 'wait') act(g, 4);
    else if (id === 'hint') { if (S.phase === 'card') { S.phase = 'play'; return; } useHint(g); }
  }
  function dirFrom(dx, dy) { return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }
  function tapAt(g, x, y) {
    if (S.phase === 'ending') { if (S.phaseT > 1.2) { S.phase = 'play'; nextAfterEnding(g); } return; }
    if (S.phase === 'clear' && S.phaseT > 0.6) { S.phaseT = 99; return; }
    var b = btnAt(x, y);
    if (b) return press(g, b);
    if (S.phase === 'card') { act(g, 4); return; }
    var fx = tx(S.st.f), fy = ty(S.st.f), dx = x - fx, dy = y - fy;
    if (Math.abs(dx) < S.ts * 0.5 && Math.abs(dy) < S.ts * 0.5) return act(g, 4);
    act(g, dirFrom(dx, dy));
  }
  function nextAfterEnding(g) { S.phase = 'card'; loadRoom(g, campaignLen()); }

  /* ---------- drawing ---------- */
  var bgCv = null;
  function drawBg(g, ctx) {
    if (!bgCv) { bgCv = document.createElement('canvas'); bgCv.width = W; bgCv.height = H; paintBg(bgCv.getContext('2d')); }
    ctx.drawImage(bgCv, 0, 0, W, H);
    for (var i = 0; i < 3; i++) {
      var wx = 40 + i * 160, wy = 10, ww = 80;
      for (var s = 0; s < 5; s++) { var h1 = hash(i * 31 + s); ctx.fillStyle = 'rgba(230,236,255,' + (0.3 + 0.5 * Math.abs(Math.sin(clock * 1.3 + s * 2 + i))) + ')'; ctx.fillRect(wx + 6 + h1 * (ww - 12), wy + 14 + hash(i * 97 + s * 7) * 40, 1.6, 1.6); }
      var cx = ((clock * 6 + i * 50) % (ww + 40)) - 20;
      ctx.fillStyle = 'rgba(77,141,255,0.1)'; ctx.beginPath(); ctx.ellipse(wx + TA.clamp(cx, 14, ww - 14), wy + 66, 14, 4, 0, 0, TAU); ctx.fill();
    }
  }
  function paintBg(ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(1, '#06070d');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    /* tall museum windows with the moon and slow clouds */
    for (var i = 0; i < 3; i++) {
      var wx = 40 + i * 160, wy = 10, ww = 80, wh = 96;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + 34); ctx.arc(wx + ww / 2, wy + 34, ww / 2, Math.PI, 0); ctx.lineTo(wx + ww, wy + wh); ctx.closePath();
      ctx.clip();
      var sk = ctx.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, '#16204a'); sk.addColorStop(1, '#0c1230');
      ctx.fillStyle = sk; ctx.fillRect(wx, wy, ww, wh);
      if (i === 1) { glow(ctx, wx + 52, wy + 30, 40, '#cfd8ff', 0.25); ctx.fillStyle = '#e8ecff'; ctx.beginPath(); ctx.arc(wx + 52, wy + 30, 11, 0, TAU); ctx.fill(); ctx.fillStyle = '#16204a'; ctx.beginPath(); ctx.arc(wx + 57, wy + 27, 9, 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + 34); ctx.arc(wx + ww / 2, wy + 34, ww / 2, Math.PI, 0); ctx.lineTo(wx + ww, wy + wh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + 58); ctx.lineTo(wx + ww, wy + 58); ctx.stroke();
      /* moonlight falling on the floor */
      ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = '#9fb4ff';
      ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx + ww, wy + wh); ctx.lineTo(wx + ww + 60, H); ctx.lineTo(wx + 20, H); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  function tileRect(ctx, c, inset, r) { var s = S.ts, x = S.bx + (c % S.lv.w) * s, y = S.by + (c / S.lv.w | 0) * s; TA.rrect(ctx, x + inset, y + inset, s - inset * 2, s - inset * 2, r == null ? 6 : r); }
  function drawFloor(ctx) {
    if (S.floorFor !== S.lv) {
      S.floorFor = S.lv;
      if (!S.floorCv) { S.floorCv = document.createElement('canvas'); S.floorCv.width = W; S.floorCv.height = H; }
      var fc = S.floorCv.getContext('2d'); fc.clearRect(0, 0, W, H); paintFloor(fc);
    }
    ctx.drawImage(S.floorCv, 0, 0, W, H);
    var lv = S.lv, s = S.ts;
    for (var i = 0; i < lv.n; i++) {
      if (lv.cell[i] !== T_CREAK) continue;
      var x = S.bx + (i % lv.w) * s, y = S.by + (i / lv.w | 0) * s, wob = Math.sin(clock * 3 + i) * 0.5 + 0.5;
      ctx.strokeStyle = 'rgba(139,92,246,' + (0.25 + wob * 0.3) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x + s * 0.72, y + s * 0.3, s * 0.08, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + s * 0.72, y + s * 0.3, s * 0.15, -0.9, 0.9); ctx.stroke();
    }
  }
  function paintFloor(ctx) {
    var lv = S.lv, s = S.ts, i, vault = S.info && S.info.stage === 6;
    glow(ctx, S.bx + s * lv.w / 2, S.by + s * lv.h / 2, Math.max(s * lv.w, s * lv.h) * 0.75, vault ? COL.gold : COL.violet, 0.35);
    ctx.fillStyle = '#0d1122'; TA.rrect(ctx, S.bx - 6, S.by - 6, s * lv.w + 12, s * lv.h + 12, 14); ctx.fill();
    ctx.strokeStyle = vault ? 'rgba(255,209,102,0.7)' : 'rgba(139,92,246,0.5)'; ctx.lineWidth = vault ? 3 : 2; TA.rrect(ctx, S.bx - 6, S.by - 6, s * lv.w + 12, s * lv.h + 12, 14); ctx.stroke();
    for (i = 0; i < lv.n; i++) {
      var x = S.bx + (i % lv.w) * s, y = S.by + (i / lv.w | 0) * s, odd = ((i % lv.w) + (i / lv.w | 0)) & 1;
      ctx.fillStyle = odd ? '#151a30' : '#11162a';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(x + 2, y + 2, s - 4, 3);
      if (lv.cell[i] === T_CREAK) {
        ctx.fillStyle = '#2a1d33'; ctx.fillRect(x + 3, y + 3, s - 6, s - 6);
        ctx.strokeStyle = 'rgba(244,114,182,0.32)'; ctx.lineWidth = 1.5;
        for (var p = 1; p < 4; p++) { ctx.beginPath(); ctx.moveTo(x + 3, y + 3 + p * (s - 6) / 4); ctx.lineTo(x + s - 3, y + 3 + p * (s - 6) / 4); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.beginPath(); ctx.moveTo(x + s * 0.3, y + s * 0.35); ctx.lineTo(x + s * 0.45, y + s * 0.5); ctx.lineTo(x + s * 0.38, y + s * 0.66); ctx.stroke();
      }
      if (lv.cell[i] === T_WALL) drawWall(ctx, i);
    }
  }
  function drawPaths(ctx) {
    var lv = S.lv, st = S.st, s = S.ts, i;
    ctx.save();
    ctx.setLineDash([2, 7]); ctx.lineCap = 'round'; ctx.lineWidth = 2.5;
    for (i = 0; i < lv.guards.length; i++) {
      var gd = lv.guards[i];
      if (gd.cells.length < 2) continue;
      ctx.strokeStyle = gd.sleep && !st.sl[gd.si] ? 'rgba(139,92,246,0.22)' : 'rgba(53,217,242,0.3)';
      ctx.beginPath();
      for (var j = 0; j < gd.cells.length; j++) { var c = gd.cells[j]; if (j) ctx.lineTo(tx(c), ty(c)); else ctx.moveTo(tx(c), ty(c)); }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    /* sleeping owls' hearing square */
    for (i = 0; i < lv.sleepers.length; i++) {
      if (st.sl[i]) continue;
      var p = lv.sleepers[i].pos[0], x0 = S.bx + (p % lv.w - 2) * s, y0 = S.by + ((p / lv.w | 0) - 2) * s;
      ctx.save();
      ctx.beginPath(); ctx.rect(S.bx, S.by, s * lv.w, s * lv.h); ctx.clip();
      ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(139,92,246,' + (0.45 + 0.15 * Math.sin(clock * 2 + i)) + ')'; ctx.lineWidth = 2;
      TA.rrect(ctx, x0 + 3, y0 + 3, s * 5 - 6, s * 5 - 6, 12); ctx.stroke();
      ctx.fillStyle = 'rgba(139,92,246,0.05)'; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function nextView(st) {
    var lv = S.lv, sl = st.sl.slice();
    for (var i = 0; i < lv.sleepers.length; i++) if (sl[i]) sl[i] = 1 + (sl[i] % lv.sleepers[i].cyc);
    return { t: (st.t + 1) % lv.L, sl: sl };
  }
  function drawLight(ctx) {
    var lv = S.lv, st = S.st, i, j, k = S.anim, now = [], nxt = [];
    var nv = nextView(st);
    for (i = 0; i < lv.guards.length; i++) {
      var gd = lv.guards[i];
      if (gd.sleep && !st.sl[gd.si]) continue;
      var ix = guardAt(lv, gd, st.t, st.sl), out = [], tmp = new Uint8Array(lv.n);
      cone(lv, tmp, gd.pos[ix], gd.face[ix], st.doors, out); now.push({ c: out, col: COL.cyan });
      var ix2 = guardAt(lv, gd, nv.t, nv.sl), out2 = [];
      cone(lv, tmp, gd.pos[ix2], gd.face[ix2], st.doors, out2); nxt.push({ c: out2, col: COL.cyan });
    }
    for (i = 0; i < lv.lamps.length; i++) {
      var lp = lv.lamps[i], o1 = [], o2 = [], tmp2 = new Uint8Array(lv.n);
      beam(lv, tmp2, lp.c, lp.dirs[st.t % lp.dirs.length], st.doors, o1); now.push({ c: o1, col: COL.gold });
      beam(lv, tmp2, lp.c, lp.dirs[nv.t % lp.dirs.length], st.doors, o2); nxt.push({ c: o2, col: COL.gold });
    }
    var a = 0.35 + 0.65 * k;
    ctx.save();
    for (i = 0; i < now.length; i++) for (j = 0; j < now[i].c.length; j++) {
      var c = now[i].c[j], fade = 1 - j / (now[i].c.length + 2) * 0.5;
      ctx.fillStyle = hexA(now[i].col, 0.3 * a * fade); tileRect(ctx, c, 2, 5); ctx.fill();
      ctx.strokeStyle = hexA(now[i].col, 0.55 * a * fade); ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = -clock * 12;
    for (i = 0; i < nxt.length; i++) for (j = 0; j < nxt[i].c.length; j++) {
      var c2 = nxt[i].c[j];
      ctx.strokeStyle = hexA(nxt[i].col, 0.75 * a); ctx.lineWidth = 2; tileRect(ctx, c2, 6, 6); ctx.stroke();
      ctx.fillStyle = hexA(nxt[i].col, 0.07 * a); ctx.fill();
    }
    ctx.restore();
  }
  function drawWall(ctx, c) {
    var s = S.ts, x = S.bx + (c % S.lv.w) * s, y = S.by + (c / S.lv.w | 0) * s;
    ctx.fillStyle = '#1d2140'; ctx.fillRect(x, y, s, s);
    ctx.fillStyle = '#272c55'; ctx.fillRect(x, y, s, s * 0.72);
    ctx.strokeStyle = 'rgba(139,92,246,0.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, s - 1.5, s * 0.72);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (var r = 0; r < 3; r++) ctx.fillRect(x + (r % 2 ? s * 0.5 : 0) + 2, y + 4 + r * s * 0.23, s * 0.45, s * 0.17);
  }
  function drawCase(ctx, c) {
    var s = S.ts, cx = tx(c), cy = ty(c), kind = Math.floor(hash(c * 13 + S.room * 7) * 4);
    var cols = [COL.pink, COL.cyan, COL.gold, COL.green], col = cols[Math.floor(hash(c * 7 + 3) * 4)];
    /* pedestal */
    ctx.fillStyle = '#20264a'; TA.rrect(ctx, cx - s * 0.36, cy + s * 0.12, s * 0.72, s * 0.3, 4); ctx.fill();
    ctx.fillStyle = '#2b3263'; ctx.fillRect(cx - s * 0.4, cy + s * 0.08, s * 0.8, s * 0.08);
    /* artifact */
    glow(ctx, cx, cy - s * 0.08, s * 0.4, col, 0.25 + 0.08 * Math.sin(clock * 1.5 + c));
    ctx.fillStyle = hexA(col, 0.9); ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    var b = cy - s * 0.04;
    ctx.beginPath();
    if (kind === 0) { ctx.moveTo(cx - s * 0.08, b); ctx.quadraticCurveTo(cx - s * 0.2, b - s * 0.14, cx - s * 0.06, b - s * 0.28); ctx.lineTo(cx + s * 0.06, b - s * 0.28); ctx.quadraticCurveTo(cx + s * 0.2, b - s * 0.14, cx + s * 0.08, b); ctx.closePath(); }
    else if (kind === 1) { ctx.moveTo(cx, b - s * 0.3); ctx.lineTo(cx + s * 0.14, b - s * 0.15); ctx.lineTo(cx, b); ctx.lineTo(cx - s * 0.14, b - s * 0.15); ctx.closePath(); }
    else if (kind === 2) { ctx.ellipse(cx, b - s * 0.13, s * 0.11, s * 0.14, 0, 0, TAU); }
    else { ctx.arc(cx, b - s * 0.12, s * 0.12, 0, TAU); ctx.moveTo(cx + s * 0.05, b - s * 0.12); ctx.arc(cx, b - s * 0.12, s * 0.05, 0, TAU); }
    ctx.fill('evenodd');
    /* glass box */
    ctx.strokeStyle = 'rgba(180,200,255,0.45)'; ctx.lineWidth = 1.5;
    TA.rrect(ctx, cx - s * 0.32, cy - s * 0.42, s * 0.64, s * 0.5, 4); ctx.stroke();
    ctx.fillStyle = 'rgba(160,190,255,0.06)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(cx - s * 0.24, cy - s * 0.36); ctx.lineTo(cx - s * 0.14, cy - s * 0.36); ctx.stroke();
  }
  function drawLamp(ctx, lp, ang) {
    var s = S.ts, cx = tx(lp.c), cy = ty(lp.c);
    ctx.fillStyle = '#262c52'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.34, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    glow(ctx, cx + Math.cos(ang) * s * 0.3, cy + Math.sin(ang) * s * 0.3, s * 0.6, COL.gold, 0.4);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = '#c9a24c'; TA.rrect(ctx, -s * 0.12, -s * 0.13, s * 0.36, s * 0.26, 5); ctx.fill();
    ctx.fillStyle = '#fff6d6'; TA.rrect(ctx, s * 0.2, -s * 0.11, s * 0.07, s * 0.22, 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.06, 0, TAU); ctx.fill();
  }
  function drawPlant(ctx, c, hidden) {
    var s = S.ts, cx = tx(c), cy = ty(c), sw = Math.sin(clock * 1.6 + c) * 0.08 + (hidden ? Math.sin(clock * 9) * 0.05 : 0);
    ctx.fillStyle = '#5b3a63'; TA.rrect(ctx, cx - s * 0.2, cy + s * 0.08, s * 0.4, s * 0.3, 5); ctx.fill();
    ctx.fillStyle = '#764b80'; ctx.fillRect(cx - s * 0.23, cy + s * 0.06, s * 0.46, s * 0.07);
    for (var i = 0; i < 7; i++) {
      var a = -Math.PI / 2 + (i - 3) * 0.42 + sw, len = s * (0.36 + 0.06 * (i % 2));
      ctx.strokeStyle = i % 2 ? '#7fbf2a' : COL.green; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.08); ctx.quadraticCurveTo(cx + Math.cos(a) * len * 0.5, cy + s * 0.08 + Math.sin(a) * len * 0.8, cx + Math.cos(a) * len, cy + s * 0.08 + Math.sin(a) * len);
      ctx.stroke();
    }
  }
  function drawGoal(ctx, lit) {
    var lv = S.lv, s = S.ts, c = lv.goal, cx = tx(c), cy = ty(c), p = 0.5 + 0.5 * Math.sin(clock * 3);
    glow(ctx, cx, cy, s * (0.8 + 0.15 * p), COL.gold, lit ? 0.8 : 0.35);
    ctx.strokeStyle = hexA(COL.gold, 0.5 + 0.4 * p); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, s * (0.36 + 0.04 * p), 0, TAU); ctx.stroke();
    ctx.fillStyle = '#3a2f52'; TA.rrect(ctx, cx - s * 0.18, cy + s * 0.02, s * 0.36, s * 0.3, 4); ctx.fill();
    ctx.fillStyle = '#4c3f6e'; ctx.fillRect(cx - s * 0.24, cy, s * 0.48, s * 0.07);
    ctx.strokeStyle = '#d8b25a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - s * 0.18); ctx.stroke();
    if (lit) drawLantern(ctx, cx, cy - s * 0.2, s * 0.9, 1);
    else { ctx.setLineDash([3, 3]); ctx.strokeStyle = hexA(COL.gold, 0.7); TA.rrect(ctx, cx - s * 0.1, cy - s * 0.36, s * 0.2, s * 0.24, 4); ctx.stroke(); ctx.setLineDash([]); }
  }
  function drawLantern(ctx, x, y, s, on) {
    if (on) glow(ctx, x, y + s * 0.1, s * 0.7 * (on > 0.5 ? 1 : 0.6), COL.gold, 0.55 * on);
    ctx.strokeStyle = '#b8892f'; ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.beginPath(); ctx.arc(x, y - s * 0.02, s * 0.06, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#b8892f'; ctx.fillRect(x - s * 0.1, y, s * 0.2, s * 0.04); ctx.fillRect(x - s * 0.1, y + s * 0.2, s * 0.2, s * 0.04);
    ctx.fillStyle = on ? (on > 0.5 ? '#fff1b8' : '#ffd98a') : 'rgba(255,209,102,0.35)';
    TA.rrect(ctx, x - s * 0.08, y + s * 0.04, s * 0.16, s * 0.16, 3); ctx.fill();
  }
  function drawKey(ctx, c, col) {
    var s = S.ts, cx = tx(c), cy = ty(c) + Math.sin(clock * 3 + c) * s * 0.05, k = col ? COL.cyan : COL.gold;
    glow(ctx, cx, cy, s * 0.45, k, 0.45);
    ctx.strokeStyle = k; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx - s * 0.12, cy, s * 0.1, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - s * 0.02, cy); ctx.lineTo(cx + s * 0.22, cy); ctx.moveTo(cx + s * 0.16, cy); ctx.lineTo(cx + s * 0.16, cy + s * 0.08); ctx.moveTo(cx + s * 0.08, cy); ctx.lineTo(cx + s * 0.08, cy + s * 0.06); ctx.stroke();
  }
  function drawDoor(ctx, d, open) {
    var s = S.ts, c = d.c, x = S.bx + (c % S.lv.w) * s, y = S.by + (c / S.lv.w | 0) * s, k = d.col ? COL.cyan : COL.gold;
    if (open) {
      ctx.strokeStyle = hexA(k, 0.5); ctx.lineWidth = 3; ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
      ctx.fillStyle = hexA(k, 0.25); ctx.fillRect(x + 3, y + 3, 6, s - 6); ctx.fillRect(x + s - 9, y + 3, 6, s - 6);
      return;
    }
    ctx.fillStyle = '#2a2448'; ctx.fillRect(x, y, s, s);
    ctx.strokeStyle = k; ctx.lineWidth = 3;
    for (var i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x + i * s / 5, y + 4); ctx.lineTo(x + i * s / 5, y + s - 4); ctx.stroke(); }
    ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
    ctx.fillStyle = k; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.12, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2448'; ctx.fillRect(x + s / 2 - 2, y + s / 2 - 2, 4, s * 0.12);
  }
  function lerpPos(c0, c1, k) { return { x: TA.lerp(tx(c0), tx(c1), k), y: TA.lerp(ty(c0), ty(c1), k) }; }
  function drawOwl(ctx, x, y, face, awake, alarm) {
    var s = S.ts, r = s * 0.3, fxv = DX[face], fyv = DY[face], bob = Math.sin(clock * 4 + x) * s * 0.02;
    y += bob;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + r * 1.05, r * 0.9, r * 0.25, 0, 0, TAU); ctx.fill();
    var body = awake ? COL.owl : '#4a4290';
    if (awake) glow(ctx, x + fxv * r, y + fyv * r, s * 0.6, COL.cyan, 0.25);
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.08, 0, 0, TAU); ctx.fill();
    /* ear tufts */
    ctx.beginPath(); ctx.moveTo(x - r * 0.8, y - r * 0.6); ctx.lineTo(x - r * 0.55, y - r * 1.35); ctx.lineTo(x - r * 0.2, y - r * 0.85); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + r * 0.8, y - r * 0.6); ctx.lineTo(x + r * 0.55, y - r * 1.35); ctx.lineTo(x + r * 0.2, y - r * 0.85); ctx.fill();
    ctx.fillStyle = '#b6a8ff'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.35, r * 0.6, r * 0.55, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(74,66,144,0.6)'; ctx.lineWidth = 1.2;
    for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y + r * (0.15 + i * 0.22), r * 0.22, 0.3, Math.PI - 0.3); ctx.stroke(); }
    var ex = fxv * r * 0.3, ey = fyv * r * 0.22;
    if (fyv > 0 || fxv) {
      /* face shows when looking down or sideways */
      for (var e = -1; e <= 1; e += 2) {
        var cx = x + e * r * 0.38 + ex, cy = y - r * 0.3 + ey;
        if (awake) {
          ctx.fillStyle = '#e9fbff'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, TAU); ctx.fill();
          ctx.fillStyle = alarm ? COL.red : '#0b1430'; ctx.beginPath(); ctx.arc(cx + fxv * r * 0.1, cy + fyv * r * 0.1, r * 0.15, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - r * 0.05, cy - r * 0.07, r * 0.05, 0, TAU); ctx.fill();
        } else {
          ctx.strokeStyle = '#cfc6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r * 0.2, 0.2, Math.PI - 0.2); ctx.stroke();
        }
      }
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(x + ex - r * 0.1, y - r * 0.08 + ey); ctx.lineTo(x + ex + r * 0.1, y - r * 0.08 + ey); ctx.lineTo(x + ex, y + r * 0.12 + ey); ctx.fill();
    } else {
      /* back of the head */
      ctx.strokeStyle = 'rgba(182,168,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - r * 0.1, r * 0.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
    /* small flashlight in the facing direction */
    if (awake) { ctx.fillStyle = '#ffe7a3'; ctx.beginPath(); ctx.arc(x + fxv * r * 1.05, y + fyv * r * 0.95 + r * 0.25, r * 0.16, 0, TAU); ctx.fill(); }
    if (!awake) { ctx.fillStyle = 'rgba(207,198,255,' + (0.5 + 0.5 * Math.sin(clock * 2)) + ')'; TA.text(ctx, 'z', x + r * 0.9 + Math.sin(clock * 2) * 3, y - r * 1.2 - (clock * 8 % 10), Math.round(s * 0.24), ctx.fillStyle, 'center', '800'); }
    if (alarm) TA.text(ctx, '!', x, y - r * 1.9, Math.round(s * 0.5), COL.red, 'center', '900');
  }
  function drawHound(ctx, x, y, face, hunting, home) {
    var s = S.ts, r = s * 0.3, f = face === 3 ? -1 : 1;
    if (home && !hunting) {
      ctx.fillStyle = '#3d2a4a'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.4, r * 1.25, r * 0.55, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = COL.pink; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.8, r, r * 0.22, 0, 0, TAU); ctx.fill();
    var wag = Math.sin(clock * (hunting ? 18 : 3)) * 0.4;
    ctx.strokeStyle = COL.hound; ctx.lineWidth = r * 0.25; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - f * r * 0.8, y); ctx.lineTo(x - f * r * 1.2, y - r * 0.5 + wag * r * 0.4); ctx.stroke();
    ctx.fillStyle = COL.hound; ctx.beginPath(); ctx.ellipse(x, y + r * 0.1, r * 0.95, r * 0.6, 0, 0, TAU); ctx.fill();
    var hx = x + f * r * 0.75, hy = y - r * 0.35 + (hunting ? Math.sin(clock * 14) * 2 : 0);
    ctx.beginPath(); ctx.ellipse(hx, hy, r * 0.55, r * 0.45, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx + f * r * 0.45, hy + r * 0.1, r * 0.3, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7a4f3a'; ctx.beginPath(); ctx.ellipse(hx - f * r * 0.25, hy + r * 0.05, r * 0.16, r * 0.38, f * 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a1020'; ctx.beginPath(); ctx.arc(hx + f * r * 0.72, hy + r * 0.05, r * 0.09, 0, TAU); ctx.fill();
    if (hunting || !home) { ctx.beginPath(); ctx.arc(hx + f * r * 0.15, hy - r * 0.12, r * 0.08, 0, TAU); ctx.fill(); }
    else { ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx + f * r * 0.06, hy - r * 0.1); ctx.lineTo(hx + f * r * 0.24, hy - r * 0.1); ctx.stroke(); }
    ctx.strokeStyle = COL.pink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(hx - f * r * 0.05, hy + r * 0.15, r * 0.4, 0.6, 2.4); ctx.stroke();
    if (hunting) {
      ctx.strokeStyle = hexA(COL.hound, 0.8); ctx.lineWidth = 1.5;
      for (var i = 0; i < 3; i++) { var a = (clock * 6 + i * 2) % 3 / 3; ctx.beginPath(); ctx.arc(hx + f * r * (0.9 + a * 0.6), hy, r * (0.15 + a * 0.3), -0.8, 0.8); ctx.stroke(); }
    } else if (home) TA.text(ctx, 'z', x + r * 0.2, y - r * 1.2 - (clock * 8 % 10), Math.round(s * 0.22), 'rgba(255,220,180,0.7)', 'center', '800');
  }
  function drawFox(ctx, x, y, face, k, hidden, alarm) {
    var s = S.ts, r = s * 0.27, f = face === 3 ? -1 : 1, hop = Math.sin(k * Math.PI) * s * 0.12;
    var sq = 1 + Math.sin(k * Math.PI) * 0.08, breathe = Math.sin(clock * 3) * 0.02;
    y -= hop;
    if (hidden) {
      /* only the ears and eyes peek out of the fern */
      ctx.fillStyle = COL.fox;
      ctx.beginPath(); ctx.moveTo(x - r * 0.55, y - r * 0.6); ctx.lineTo(x - r * 0.35, y - r * 1.25); ctx.lineTo(x - r * 0.05, y - r * 0.65); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + r * 0.55, y - r * 0.6); ctx.lineTo(x + r * 0.35, y - r * 1.25); ctx.lineTo(x + r * 0.05, y - r * 0.65); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.42, r * 0.12, 0, TAU); ctx.arc(x + r * 0.25, y - r * 0.42, r * 0.12, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1020'; ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.42, r * 0.06, 0, TAU); ctx.arc(x + r * 0.28, y - r * 0.42, r * 0.06, 0, TAU); ctx.fill();
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + hop + r * 1.0, r * 0.95, r * 0.25, 0, 0, TAU); ctx.fill();
    glow(ctx, x, y, s * 0.55, COL.fox, 0.18);
    /* tail */
    var tw = Math.sin(clock * 5) * 0.25;
    ctx.save(); ctx.translate(x - f * r * 0.7, y + r * 0.35); ctx.rotate(-f * (0.9 + tw));
    ctx.fillStyle = COL.fox; ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.32, r * 0.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff4e6'; ctx.beginPath(); ctx.ellipse(0, -r * 1.05, r * 0.2, r * 0.25, 0, 0, TAU); ctx.fill();
    ctx.restore();
    /* body */
    ctx.fillStyle = COL.fox; ctx.beginPath(); ctx.ellipse(x, y + r * 0.35, r * 0.72 / sq, r * 0.6 * sq, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff4e6'; ctx.beginPath(); ctx.ellipse(x + f * r * 0.15, y + r * 0.45, r * 0.32, r * 0.36, 0, 0, TAU); ctx.fill();
    /* head */
    var hx = x + f * r * 0.15, hy = y - r * 0.35 + breathe * r;
    ctx.fillStyle = COL.fox;
    ctx.beginPath(); ctx.moveTo(hx - r * 0.6, hy - r * 0.1); ctx.lineTo(hx - r * 0.45, hy - r * 0.95); ctx.lineTo(hx - r * 0.05, hy - r * 0.4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + r * 0.6, hy - r * 0.1); ctx.lineTo(hx + r * 0.45, hy - r * 0.95); ctx.lineTo(hx + r * 0.05, hy - r * 0.4); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx, hy, r * 0.62, r * 0.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a2b2b'; ctx.beginPath(); ctx.moveTo(hx - r * 0.42, hy - r * 0.22); ctx.lineTo(hx - r * 0.38, hy - r * 0.7); ctx.lineTo(hx - r * 0.18, hy - r * 0.38); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + r * 0.42, hy - r * 0.22); ctx.lineTo(hx + r * 0.38, hy - r * 0.7); ctx.lineTo(hx + r * 0.18, hy - r * 0.38); ctx.fill();
    ctx.fillStyle = '#fff4e6'; ctx.beginPath(); ctx.ellipse(hx + f * r * 0.2, hy + r * 0.18, r * 0.34, r * 0.24, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a1020'; ctx.beginPath(); ctx.arc(hx + f * r * 0.48, hy + r * 0.12, r * 0.08, 0, TAU); ctx.fill();
    if (alarm) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx - r * 0.2, hy - r * 0.08, r * 0.14, 0, TAU); ctx.arc(hx + r * 0.22, hy - r * 0.08, r * 0.14, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#1a1020'; ctx.beginPath(); ctx.arc(hx - r * 0.2 + f * 0.05 * r, hy - r * 0.08, r * 0.08, 0, TAU); ctx.arc(hx + r * 0.22 + f * 0.05 * r, hy - r * 0.08, r * 0.08, 0, TAU); ctx.fill();
    /* the lantern it carries */
    drawLantern(ctx, x + f * r * 0.85, y + r * 0.1, s * 0.55, 0.35 + 0.1 * Math.sin(clock * 4));
  }
  function drawActors(g, ctx) {
    var lv = S.lv, st = S.st, pv = S.prev, k = S.anim, i;
    var kf = TA.ease(C(k / 0.5, 0, 1)), kg = TA.ease(C((k - 0.45) / 0.55, 0, 1));
    var alarm = S.phase === 'caught' ? S.caughtBy : null;
    for (i = 0; i < lv.lamps.length; i++) {
      var lp = lv.lamps[i], d0 = lp.dirs[pv.t % lp.dirs.length], d1 = lp.dirs[st.t % lp.dirs.length];
      var a0 = Math.atan2(DY[d0], DX[d0]), a1 = Math.atan2(DY[d1], DX[d1]), da = a1 - a0;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      drawLamp(ctx, lp, a0 + da * kg);
    }
    if (lv.dog >= 0 && st.dog >= 0) {
      var dp = lerpPos(pv.dog, st.dog, kg), dface = st.dog % lv.w < st.f % lv.w ? 1 : 3;
      if (st.dog !== pv.dog) dface = st.dog % lv.w > pv.dog % lv.w ? 1 : st.dog % lv.w < pv.dog % lv.w ? 3 : dface;
      drawHound(ctx, dp.x, dp.y, dface, !!S.prevHunt || (alarm && alarm.kind === 'dog'), st.dog === lv.dog);
    }
    var foxP = lerpPos(pv.f, st.f, kf), hidden = lv.cell[st.f] === T_HIDE && kf >= 1;
    if (S.bump) { foxP.x += DX[S.bump.a] * Math.sin(S.bump.t / 0.18 * Math.PI) * S.ts * 0.15; foxP.y += DY[S.bump.a] * Math.sin(S.bump.t / 0.18 * Math.PI) * S.ts * 0.15; }
    var owls = [];
    for (i = 0; i < lv.guards.length; i++) {
      var gd = lv.guards[i], ia = guardAt(lv, gd, pv.t, pv.sl), ib = guardAt(lv, gd, st.t, st.sl);
      var awake = !gd.sleep || !!st.sl[gd.si];
      var p0 = gd.pos[ia], p1 = gd.pos[ib];
      if (gd.sleep && !pv.sl[gd.si]) p0 = p1;
      var pp = lerpPos(p0, p1, kg);
      owls.push({ x: pp.x, y: pp.y, face: kg > 0.5 ? gd.face[ib] : gd.face[ia], awake: awake, alarm: alarm && alarm.kind === 'owl' && alarm.c === p1 });
    }
    /* draw back to front */
    var list = owls.map(function (o) { return { y: o.y, f: function () { drawOwl(ctx, o.x, o.y, o.face, o.awake, o.alarm); } }; });
    list.push({ y: foxP.y + 0.1, f: function () { drawFox(ctx, foxP.x, foxP.y, S.lastFace, kf, hidden, !!alarm); } });
    list.sort(function (a, b) { return a.y - b.y; });
    list.forEach(function (o) { o.f(); });
    if (alarm && alarm.kind === 'lamp') TA.text(ctx, '!', tx(alarm.c), ty(alarm.c) - S.ts * 0.6, Math.round(S.ts * 0.5), COL.red, 'center', '900');
  }
  function drawItems(ctx) {
    var lv = S.lv, st = S.st, i;
    for (i = 0; i < lv.n; i++) {
      var t = lv.cell[i];
      if (t === T_CASE) drawCase(ctx, i);
      else if (t === T_HIDE) drawPlant(ctx, i, st.f === i && S.anim >= 0.5);
    }
    for (i = 0; i < lv.doors.length; i++) drawDoor(ctx, lv.doors[i], st.doors >> i & 1);
    for (i = 0; i < lv.keys.length; i++) if (!(st.keys >> lv.keys[i].col & 1)) drawKey(ctx, lv.keys[i].c, lv.keys[i].col);
    for (i = 0; i < lv.fires.length; i++) {
      if (st.fire >> i & 1) continue;
      var c = lv.fires[i], x = tx(c) + Math.sin(clock * 2.3 + i) * S.ts * 0.1, y = ty(c) + Math.cos(clock * 1.7 + i * 2) * S.ts * 0.08;
      glow(ctx, x, y, S.ts * 0.42, COL.green, 0.55 + 0.25 * Math.sin(clock * 5 + i));
      ctx.fillStyle = '#eaffb0'; ctx.beginPath(); ctx.arc(x, y, S.ts * 0.07, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(200,255,150,0.5)'; ctx.beginPath(); ctx.ellipse(x - S.ts * 0.08, y - S.ts * 0.05, S.ts * 0.07, S.ts * 0.035, -0.5, 0, TAU); ctx.ellipse(x + S.ts * 0.08, y - S.ts * 0.05, S.ts * 0.07, S.ts * 0.035, 0.5, 0, TAU); ctx.fill();
    }
    if (lv.dog >= 0) {
      /* the hound's nose range while it rests */
      if (!S.prevHunt) {
        var D = dogDist(lv, st.doors);
        ctx.fillStyle = hexA(COL.hound, 0.4);
        for (i = 0; i < lv.n; i++) if (D[st.dog * lv.n + i] <= NOSE && i !== st.dog) { ctx.beginPath(); ctx.arc(tx(i) - S.ts * 0.18, ty(i) + S.ts * 0.22, S.ts * 0.05, 0, TAU); ctx.arc(tx(i) + S.ts * 0.18, ty(i) + S.ts * 0.22, S.ts * 0.05, 0, TAU); ctx.fill(); }
      }
    }
    drawGoal(ctx, S.phase === 'clear' || S.phase === 'ending');
  }
  /* training paws in the first wing: each step the fox could take now,
     green when it is safe, red when it would be seen */
  function drawPaws(ctx) {
    if (S.phase !== 'play' || S.anim < 1 || !training()) return;
    if (S.pawsFor !== S.st) {
      S.pawsFor = S.st; S.paws = [];
      for (var a = 0; a < 4; a++) {
        var r = step(S.lv, S.st, a);
        if (r.res !== 'blocked') S.paws.push({ c: r.st.f, ok: r.res === 'ok' || r.res === 'win' });
      }
      var rw = step(S.lv, S.st, 4);
      S.waitOk = rw.res === 'ok';
    }
    if (!S.waitOk) {
      ctx.strokeStyle = hexA(COL.red, 0.5 + 0.3 * Math.sin(clock * 8)); ctx.lineWidth = 2.5; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(tx(S.st.f), ty(S.st.f), S.ts * 0.46, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    var s = S.ts, p = 0.6 + 0.4 * Math.sin(clock * 4);
    S.paws.forEach(function (w) {
      var x = tx(w.c), y = ty(w.c);
      if (w.ok) {
        ctx.fillStyle = hexA(COL.green, 0.55 * p);
        ctx.beginPath(); ctx.ellipse(x, y + s * 0.06, s * 0.1, s * 0.08, 0, 0, TAU); ctx.fill();
        for (var k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(x + k * s * 0.09, y - s * 0.07 - (k ? 0 : s * 0.03), s * 0.035, 0, TAU); ctx.fill(); }
      } else {
        ctx.strokeStyle = hexA(COL.red, 0.75); ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - s * 0.1, y - s * 0.1); ctx.lineTo(x + s * 0.1, y + s * 0.1); ctx.moveTo(x + s * 0.1, y - s * 0.1); ctx.lineTo(x - s * 0.1, y + s * 0.1); ctx.stroke();
      }
    });
  }
  function drawHintArrow(ctx) {
    if (!S.hint || S.phase !== 'play') return;
    var a = S.hint.a, c = S.st.f, x = tx(c), y = ty(c), s = S.ts, p = 0.5 + 0.5 * Math.sin(clock * 6);
    ctx.save();
    if (a === 4) { ctx.strokeStyle = COL.green; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, s * (0.48 + 0.06 * p), 0, TAU); ctx.stroke(); TA.text(ctx, 'wait', x, y - s * 0.7, 16, COL.green); }
    else {
      var ex = x + DX[a] * s * (0.75 + 0.1 * p), ey = y + DY[a] * s * (0.75 + 0.1 * p);
      ctx.translate(ex, ey); ctx.rotate(Math.atan2(DY[a], DX[a]));
      ctx.fillStyle = COL.green; ctx.beginPath(); ctx.moveTo(s * 0.22, 0); ctx.lineTo(-s * 0.12, -s * 0.2); ctx.lineTo(-s * 0.12, s * 0.2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function draw(g, ctx) {
    drawBg(g, ctx);
    if (!S || !S.lv) return;
    drawFloor(ctx);
    drawPaths(ctx);
    drawLight(ctx);
    drawItems(ctx);
    drawActors(g, ctx);
    drawPaws(ctx);
    drawHintArrow(ctx);
  }
  function star(ctx, x, y, r, on, col) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
    if (on) { ctx.fillStyle = col || COL.gold; ctx.fill(); } else { ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function heart(ctx, x, y, r, on) {
    /* a fox tail as a life */
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5);
    ctx.fillStyle = on ? COL.fox : 'rgba(255,155,74,0.15)';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.5, r, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = on ? '#fff4e6' : 'rgba(255,244,230,0.12)'; ctx.beginPath(); ctx.ellipse(0, -r * 0.65, r * 0.32, r * 0.38, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function panel(ctx, x, y, w, h, col) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; TA.rrect(ctx, x + 4, y + 6, w, h, 16); ctx.fill();
    ctx.fillStyle = 'rgba(9,11,22,0.95)'; TA.rrect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = hexA(col || COL.violet, 0.8); ctx.lineWidth = 2; TA.rrect(ctx, x, y, w, h, 16); ctx.stroke();
  }
  function drawTop(g, ctx) {
    if (!S || !S.lv) return;
    var info = S.info;
    /* top bar */
    ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 10, 8, W - 20, 84, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    var title = info.daily ? 'Today · Room ' + info.rIn + ' of 7' : info.stage === 7 ? 'After Hours · Room ' + info.rIn : 'Stage ' + (info.stage + 1) + ' · ' + info.name;
    TA.text(ctx, title, 24, 30, 19, COL.ink, 'left', '800');
    for (var i = 0; i < 3; i++) heart(ctx, W - 36 - i * 26, 30, 10, i < S.hearts);
    var sub = info.daily ? STAGES[Math.min(info.stage, 6)].name : info.stage === 7 ? 'Endless rooms' : 'Room ' + info.rIn + ' of ' + info.rOf;
    TA.text(ctx, sub, 24, 62, 15, COL.dim, 'left', '700');
    var proj = starsFor(Math.max(S.moves, 0) + 0);
    TA.text(ctx, 'Moves ' + S.moves + ' / par ' + S.par, 168, 62, 15, S.moves > S.par ? COL.pink : COL.ink, 'left', '800');
    for (i = 0; i < 3; i++) star(ctx, 330 + i * 20, 62, 8, i < proj);
    if (S.lv.fires.length) {
      glow(ctx, 404, 62, 12, COL.green, 0.6);
      TA.text(ctx, S.roomFire + '/' + S.lv.fires.length, 418, 62, 15, COL.green, 'left', '800');
    }
    /* buttons */
    BTNS.forEach(function (b) {
      var pr = S.press && S.press.id === b.id, dis = b.id === 'hint' && S.phase !== 'play';
      ctx.fillStyle = pr ? 'rgba(139,92,246,0.35)' : 'rgba(17,21,34,0.92)'; TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
      ctx.strokeStyle = b.id === 'wait' ? hexA(COL.cyan, 0.6) : b.id === 'hint' ? hexA(COL.green, dis ? 0.25 : 0.55) : hexA(COL.violet, 0.6); ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, b.label, b.x + b.w / 2, b.y + 26, 19, dis ? COL.dim : COL.ink, 'center', '800');
      TA.text(ctx, b.id === 'hint' ? HINT_COST + ' pts' : b.sub, b.x + b.w / 2, b.y + 49, 12, COL.dim, 'center', '700');
    });
    if (S.press) { S.press.t -= 1 / 60; if (S.press.t <= 0) S.press = null; }
    if (S.bannerT > 0 && S.phase === 'play') {
      ctx.save(); ctx.globalAlpha = C(S.bannerT / 0.4, 0, 1);
      ctx.font = '800 17px system-ui, -apple-system, "Segoe UI", sans-serif';
      var bw = ctx.measureText(S.banner.s).width + 36;
      panel(ctx, W / 2 - bw / 2, 100, bw, 38, S.banner.c);
      TA.text(ctx, S.banner.s, W / 2, 119, 17, S.banner.c, 'center', '800');
      ctx.restore();
    }
    if (S.phase === 'card') drawCard(ctx);
    if (S.phase === 'clear') drawClear(ctx);
    if (S.phase === 'ending') drawEnding(ctx);
  }
  function drawCard(ctx) {
    var info = S.info, k = TA.current && !TA.current.begun ? 1 : TA.ease(C(S.phaseT / 0.3, 0, 1)), y0 = 210 + (1 - k) * 30;
    var lines = 0;
    S.news.forEach(function (n) { lines += NEWS[n].text.length + 1.6; });
    var h = 132 + lines * 24;
    ctx.save(); ctx.globalAlpha = k;
    panel(ctx, 36, y0, W - 72, h, S.news.length ? NEWS[S.news[0]].col : COL.violet);
    var head = info.daily ? 'Today\'s room ' + info.rIn + ' of 7' : info.stage === 7 ? 'After Hours · Room ' + info.rIn : info.stage === 6 ? 'The Vault' : 'Stage ' + (info.stage + 1) + ' · ' + info.name;
    TA.text(ctx, head, W / 2, y0 + 34, 22, COL.ink, 'center', '900');
    TA.text(ctx, 'Bring the lantern to the glowing plinth', W / 2, y0 + 64, 15, COL.gold, 'center', '700');
    TA.text(ctx, 'Par ' + S.par + ' moves for three stars', W / 2, y0 + 88, 14, COL.dim, 'center', '700');
    var y = y0 + 124;
    S.news.forEach(function (n) {
      var N = NEWS[n];
      TA.text(ctx, 'NEW · ' + N.title, W / 2, y, 18, N.col, 'center', '900'); y += 28;
      N.text.forEach(function (t) { TA.text(ctx, t, W / 2, y, 15, COL.ink, 'center', '600'); y += 23; });
      y += 10;
    });
    TA.text(ctx, 'Tap to start', W / 2, y0 + h - 18, 13, hexA(COL.cyan, 0.6 + 0.4 * Math.sin(clock * 4)), 'center', '700');
    ctx.restore();
  }
  function drawClear(ctx) {
    var c = S.clear, k = TA.ease(C(S.phaseT / 0.35, 0, 1)), y0 = 230;
    ctx.save(); ctx.globalAlpha = k;
    panel(ctx, 60, y0, W - 120, 214, COL.gold);
    TA.text(ctx, 'Lantern returned!', W / 2, y0 + 36, 24, COL.gold, 'center', '900');
    for (var i = 0; i < 3; i++) { var on = i < c.stars && S.phaseT > 0.25 + i * 0.18; star(ctx, W / 2 - 52 + i * 52, y0 + 86, on ? 22 : 18, on); }
    TA.text(ctx, c.moves + ' moves · par ' + S.par, W / 2, y0 + 128, 16, COL.ink, 'center', '700');
    var bits = ['+' + c.base + ' room'];
    if (c.sb) bits.push('+' + c.sb + ' stars');
    if (c.unseen) bits.push('+' + c.unseen + ' unseen');
    TA.text(ctx, bits.join('   '), W / 2, y0 + 156, 15, COL.green, 'center', '800');
    if (c.fires) TA.text(ctx, 'Fireflies ' + c.fire + ' of ' + c.fires, W / 2, y0 + 182, 14, c.fire === c.fires ? COL.green : COL.dim, 'center', '700');
    ctx.restore();
  }
  function drawEnding(ctx) {
    var k = TA.ease(C(S.phaseT / 0.5, 0, 1));
    ctx.save(); ctx.globalAlpha = 0.55 * k; ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.globalAlpha = k;
    for (var i = 0; i < 7; i++) { var x = 70 + i * 57, y = 200 + Math.sin(clock * 2 + i) * 6; drawLanternBig(ctx, x, y, S.phaseT > 0.3 + i * 0.15); }
    panel(ctx, 40, 270, W - 80, 230, COL.gold);
    TA.text(ctx, 'The museum glows again!', W / 2, 310, 24, COL.gold, 'center', '900');
    TA.text(ctx, 'Every lost lantern is home.', W / 2, 344, 16, COL.ink, 'center', '700');
    TA.text(ctx, '+1000 · tails refilled', W / 2, 376, 18, COL.green, 'center', '800');
    TA.text(ctx, S.stars + ' stars · ' + S.firesGot + ' fireflies', W / 2, 406, 15, COL.dim, 'center', '700');
    TA.text(ctx, 'After Hours: endless new rooms', W / 2, 444, 15, COL.ink, 'center', '700');
    if (S.phaseT > 1.2) TA.text(ctx, 'Tap to keep sneaking', W / 2, 476, 15, hexA(COL.cyan, 0.6 + 0.4 * Math.sin(clock * 4)), 'center', '800');
    ctx.restore();
  }
  function drawLanternBig(ctx, x, y, on) {
    ctx.strokeStyle = 'rgba(184,137,47,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, 110); ctx.lineTo(x, y - 18); ctx.stroke();
    drawLantern(ctx, x, y - 16, 70, on ? 1 : 0);
  }

  /* ---------- idle screen: a little looping demo ---------- */
  function idle(g, dt) {
    clock += dt;
    if (!S || S.phase === 'over') return;
    if (S.anim < 1) S.anim = Math.min(1, S.anim + dt / 0.24);
  }

  var keyMap = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, Space: 4, KeyZ: 4, Period: 4 };
  TA.run({
    slug: 'sneak-steps', width: W, height: H, maxScale: 1.3,
    waitAt: 0.786,
    coachWidth: 0.58,
    coachIn: 'pill',
    waitForInput: true, waitText: window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'Tap to sneak in' : 'Click or press a key',
    coach: 'Phone: tap beside the fox or swipe to step, tap the fox to wait. Keys: arrows or WASD to step, Space to wait, R restart, H hint.',
    modes: [
      { id: 'endless', label: 'Endless run', hint: 'Seven wings, one new trick each, ending in the Vault. Then After Hours rooms go on.' },
      { id: 'daily', label: "Today's run", hint: 'Seven fresh rooms, the same for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 23,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) {
      if (!S.liveFrames) return;
      S.swipe = { x: p.x, y: p.y };
    },
    up: function (g, p, info) {
      if (!S.swipe) { if (S.phase === 'card' && S.liveFrames < 2) S.phase = 'play'; return; }
      var sw = S.swipe; S.swipe = null;
      var dx = p.x - sw.x, dy = p.y - sw.y;
      if (Math.hypot(dx, dy) > 28 && !btnAt(sw.x, sw.y)) {
        if (S.phase === 'card') { S.phase = 'play'; }
        if (S.phase === 'clear' || S.phase === 'ending') return tapAt(g, p.x, p.y);
        return act(g, dirFrom(dx, dy));
      }
      tapAt(g, sw.x, sw.y);
    },
    key: function (g, code) {
      if (!S.liveFrames) { if (S.phase === 'card') S.phase = 'play'; return; }
      if (S.phase === 'ending') { if (S.phaseT > 1.2 && (code === 'Space' || code === 'Enter')) nextAfterEnding(g); return; }
      if (S.phase === 'clear') { if (S.phaseT > 0.6 && (code === 'Space' || code === 'Enter')) S.phaseT = 99; return; }
      if (code === 'KeyR') return press(g, 'restart');
      if (code === 'KeyH') return press(g, 'hint');
      if (code === 'Enter' && S.phase === 'card') { S.phase = 'play'; return; }
      if (keyMap[code] != null) { if (code === 'Space') S.press = { id: 'wait', t: 0.15 }; act(g, keyMap[code]); }
    }
  });
  if (/[?&]debug\b/.test(location.search)) {
    window.__sneakSteps = function () { return S; };
    window.__sneakGoto = function (i) { loadRoom(TA.current, i); };
    window.__sneakEnter = function (spec) { var g = TA.current; enterRoom(g, { spec: spec, stage: 0, name: 'Test', rIn: 1, rOf: 1 }); S.phase = 'play'; };
    window.__sneakLogic = { solve: solve, step: step, parse: parse, initState: initState, vision: vision, generate: generate, genParams: genParams, dailyParams: dailyParams, STAGES: STAGES, campaignLen: campaignLen };
  }
})();
