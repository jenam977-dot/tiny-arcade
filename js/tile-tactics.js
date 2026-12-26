/* Tile Tactics — a quick turn-based skirmish on a glowing 7x7 grid.
   You lead three units (Runner, Striker, Guard) against an AI squad. Every
   enemy shows where it will strike next turn (red tiles), so you can step out,
   strike first, shove it away or shield the target. Win a battle by defeating
   the whole squad or by holding the centre flag for 3 rounds; lose if all three
   of your units fall or a foe holds the flag for 3 rounds.
   Endless: a ladder of battles with tougher squads and an upgrade after each win.
   Today's run: three seeded battles, the same for everyone today.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 720, N = 7, CELL = 64, BX = 16, BY = 84;
  var BG0 = '#080A12', BG1 = '#111522', VIO = '#8B5CF6', LVIO = '#A78BFA', BLU = '#4D8DFF', CY = '#35D9F2', PINK = '#F472B6', GRN = '#A3E635', GOLD = '#FFD166';
  var RED = '#FF5A6E', ORG = '#FF9F43', MAG = '#E879F9', DIM = '#7d87b2', TXT = '#e8ecff';
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  var FLOOR = 0, COVER = 1, WATER = 2;
  var FLAG = 3 * N + 3, FLAG_HOLD = 3, ROUND_LIMIT = 25, DAILY_BATTLES = 3, DAILY_LEVELS = [2, 4, 5];
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  /* ---------- rules (pure, shared by the game and the tests) ---------- */
  var KINDS = {
    runner: { side: 'p', name: 'Runner', hp: 4, move: 4, atk: 2, col: CY, line: 'Moves far' },
    striker: { side: 'p', name: 'Striker', hp: 4, move: 2, atk: 4, col: LVIO, line: 'Hits hard, 2 tiles away' },
    guard: { side: 'p', name: 'Guard', hp: 7, move: 2, atk: 1, col: GRN, shield: 1, line: 'Shields neighbours, shoves' },
    grunt: { side: 'e', name: 'Grunt', hp: 3, move: 3, atk: 2, col: PINK, line: 'strikes one tile next to it' },
    archer: { side: 'e', name: 'Archer', hp: 2, move: 2, atk: 2, range: 4, col: ORG, line: 'shoots the first unit in a line' },
    brute: { side: 'e', name: 'Brute', hp: 6, move: 2, atk: 3, col: RED, heavy: true, line: 'sweeps 3 tiles, too heavy to shove' },
    warden: { side: 'e', name: 'Warden', hp: 5, move: 2, atk: 1, col: MAG, shield: 1, line: 'shields foes next to it' }
  };
  var PERKS = [
    { id: 'stride', name: 'Long Stride', desc: 'Runner moves 1 more tile.', max: 2, col: CY },
    { id: 'edge', name: 'Sharp Edge', desc: 'Runner hits 1 harder.', max: 2, col: CY },
    { id: 'heavy', name: 'Heavy Blow', desc: 'Striker hits 1 harder.', max: 2, col: LVIO },
    { id: 'reach', name: 'Long Shot', desc: 'Striker hits up to 3 tiles away.', max: 1, col: LVIO },
    { id: 'bulwark', name: 'Bulwark', desc: 'Guard gets 2 more max HP.', max: 2, col: GRN },
    { id: 'shove', name: 'Shove', desc: 'Guard\'s bash hits 1 harder.', max: 2, col: GRN },
    { id: 'quick', name: 'Quick Step', desc: 'Guard and Striker move 1 more tile.', max: 1, col: GOLD },
    { id: 'tough', name: 'Thick Skin', desc: 'All three units get 1 more max HP.', max: 2, col: GOLD },
    { id: 'rally', name: 'Rally', desc: 'Units next to the Guard heal 1 every turn.', max: 1, col: GOLD }
  ];
  function perkN(perks, id) { return (perks && perks[id]) || 0; }
  function pStats(kind, pk) {
    var k = KINDS[kind], s = { hp: k.hp, move: k.move, atk: k.atk, rmax: 1 };
    s.hp += perkN(pk, 'tough');
    if (kind === 'runner') { s.move += perkN(pk, 'stride'); s.atk += perkN(pk, 'edge'); }
    if (kind === 'striker') { s.atk += perkN(pk, 'heavy'); s.rmax = 2 + perkN(pk, 'reach'); s.move += perkN(pk, 'quick'); }
    if (kind === 'guard') { s.hp += 2 * perkN(pk, 'bulwark'); s.atk += perkN(pk, 'shove'); s.move += perkN(pk, 'quick'); }
    return s;
  }
  function inb(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }
  function man(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }
  function seedOf(r) { return Math.floor(r() * 4294967295) >>> 0; }
  function shuffle(r, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var P_START = { striker: [2, 6], guard: [3, 6], runner: [4, 6] };

  /* map: symmetric cover and water; every open tile connected */
  function genMap(r) {
    for (var tries = 0; tries < 400; tries++) {
      var g = [], i;
      for (i = 0; i < N * N; i++) g.push(FLOOR);
      var point = r() < 0.5;
      var part = function (x, y) { return point ? [N - 1 - x, N - 1 - y] : [N - 1 - x, y]; };
      var reserved = function (x, y) { return (x === 3 && y === 3) || y === 6 || y === 0; };
      var put = function (x, y, t) {
        if (!inb(x, y) || reserved(x, y) || (t === WATER && (y < 2 || y > 4))) return false;
        var q = part(x, y);
        if (reserved(q[0], q[1])) return false;
        g[y * N + x] = t; g[q[1] * N + q[0]] = t; return true;
      };
      var nw = r.int(1, 3), nc = r.int(2, 4), k;
      for (k = 0; k < nw; k++) {
        var wx = r.int(0, 3), wy = r.int(2, 4);
        if (put(wx, wy, WATER) && r() < 0.55) { var d = DIRS[r.int(0, 3)]; put(wx + d[0], wy + d[1], WATER); }
      }
      for (k = 0; k < nc; k++) { var cx = r.int(0, 3), cy = r.int(1, 5); if (g[cy * N + cx] === FLOOR) put(cx, cy, COVER); }
      if (validMap(g)) return g;
    }
    var f = []; for (i = 0; i < N * N; i++) f.push(FLOOR); f[2 * N + 1] = COVER; f[2 * N + 5] = COVER; f[4 * N + 1] = WATER; f[4 * N + 5] = WATER;
    return f;
  }
  function validMap(g) {
    var open = 0, i, x, y;
    for (i = 0; i < N * N; i++) if (g[i] !== WATER) open++;
    var water = N * N - open;
    if (water < 2 || water > 9) return false;
    if (g[FLAG] !== FLOOR) return false;
    var fn = 0;
    DIRS.forEach(function (d) { if (g[(3 + d[1]) * N + 3 + d[0]] !== WATER) fn++; });
    if (fn < 3) return false;
    for (x = 0; x < N; x++) if (g[x] === WATER || g[6 * N + x] === WATER) return false;
    for (y = 1; y < N - 1; y++) { var rw = 0; for (x = 0; x < N; x++) if (g[y * N + x] === WATER) rw++; if (rw > 4) return false; }
    /* connectivity, and your squad must not have a long detour to the flag */
    var dist = {}, q = [FLAG]; dist[FLAG] = 0;
    for (var h = 0; h < q.length; h++) {
      var cur = q[h];
      x = cur % N; y = (cur / N) | 0;
      for (var k = 0; k < 4; k++) {
        var nx = x + DIRS[k][0], ny = y + DIRS[k][1], ni = ny * N + nx;
        if (inb(nx, ny) && g[ni] !== WATER && dist[ni] == null) { dist[ni] = dist[cur] + 1; q.push(ni); }
      }
    }
    if (q.length !== open) return false;
    return dist[6 * N + 3] <= 4 && dist[6 * N + 2] <= 5 && dist[6 * N + 4] <= 5;
  }

  /* squads: fixed shapes for the first battles, then a growing budget */
  /* level -> [squad size, reinforcements, +HP, +damage] */
  var LADDER = [null, [3, 0, 0, 0], [3, 1, 0, 0], [4, 1, 0, 0], [4, 1, 1, 0], [5, 2, 1, 0], [5, 2, 2, 1], [6, 3, 2, 1], [6, 3, 2, 2], [7, 3, 2, 2], [7, 3, 3, 2], [7, 4, 3, 2]];
  function squadFor(level, r) {
    var L = LADDER[Math.min(level, LADDER.length - 1)].slice();
    if (level >= LADDER.length) { L[2] += Math.floor((level - 10) / 2); L[3] += Math.floor((level - 9) / 3); }
    var base = ['grunt', 'grunt', 'archer', 'brute', 'warden'];
    var pool = ['grunt', 'grunt', 'grunt', 'archer', 'archer', 'brute', 'brute', 'warden'];
    var pick = function () { return pool[Math.floor(r() * pool.length)]; };
    var o = { s: [], res: [] }, i;
    for (i = 0; i < L[0]; i++) o.s.push(i < base.length && level <= 6 ? base[i] : (i < 3 ? base[i] : pick()));
    for (i = 0; i < L[1]; i++) o.res.push(level <= 2 ? 'grunt' : level <= 4 ? 'archer' : pick());
    shuffle(r, o.s);
    o.hpB = L[2]; o.atkB = L[3];
    o.noise = [0, 26, 16, 9, 4][level] || 0;
    o.flagW = level <= 1 ? 7 : level === 2 ? 11 : 15;
    return o;
  }

  function Battle(o) {
    var r = this.r = TA.rng(o.seed >>> 0);
    this.level = o.level; this.perks = o.perks || {};
    this.grid = genMap(TA.rng(seedOf(r)));
    var sq = squadFor(this.level, TA.rng(seedOf(r)));
    this.hpB = sq.hpB; this.atkB = sq.atkB; this.noise = sq.noise; this.flagW = sq.flagW;
    this.units = []; this.uid = 0;
    var self = this;
    ['striker', 'guard', 'runner'].forEach(function (k) { self.add(k, P_START[k][0], P_START[k][1]); });
    /* enemy starts: rows 0-1, open tiles, spread out */
    var cand = [];
    for (var y = 0; y < 2; y++) for (var x = 0; x < N; x++) if (this.grid[y * N + x] !== WATER) cand.push([x, y]);
    shuffle(r, cand);
    var used = [];
    sq.s.forEach(function (k) {
      var best = null, bs = -1;
      cand.forEach(function (c) {
        if (used.some(function (u) { return u[0] === c[0] && u[1] === c[1]; })) return;
        var md = 9; used.forEach(function (u) { md = Math.min(md, man(u[0], u[1], c[0], c[1])); });
        var s = Math.min(md, 3) + r() * 0.5 + (k === 'archer' && c[1] === 0 ? 0.6 : 0);
        if (s > bs) { bs = s; best = c; }
      });
      used.push(best); self.add(k, best[0], best[1]);
    });
    this.reserve = sq.res.map(function (k, i) { return { kind: k, round: 2 + i }; });
    this.spawns = [];
    /* the foes move first, so their first attacks are on the board when your first turn starts */
    this.round = 0; this.flagP = 0; this.flagE = 0; this.phase = 'enemy'; this.result = null; this.by = '';
    this.q = []; this.plan = {}; this.order = 0; this.ver = 0;
    for (var i = 0; i < this.units.length; i++) if (this.units[i].side === 'e') this.q.push({ t: 'exec', id: this.units[i].id });
    this.q.push({ t: 'aim' }, { t: 'tele' }, { t: 'start' });
    this.points = 0; this.kills = 0; this.lost = 0; this.taken = 0; this.dealt = 0;
  }
  var BP = Battle.prototype;
  BP.add = function (kind, x, y) {
    var k = KINDS[kind], u = { id: this.uid++, kind: kind, side: k.side, x: x, y: y, alive: true, moved: false, acted: false, intent: null };
    if (k.side === 'p') { var s = pStats(kind, this.perks); u.max = s.hp; u.move = s.move; u.atk = s.atk; u.rmax = s.rmax; }
    else { u.max = k.hp + (kind === 'archer' ? Math.floor(this.hpB / 2) : this.hpB); u.move = k.move; u.atk = k.atk + this.atkB; u.rmax = k.range || 1; }
    u.hp = u.max;
    this.units.push(u);
    return u;
  };
  BP.clone = function () {
    var c = Object.create(BP);
    for (var k in this) if (Object.prototype.hasOwnProperty.call(this, k)) c[k] = this[k];
    c.units = this.units.map(function (u) { var v = {}; for (var j in u) v[j] = u[j]; return v; });
    c.reserve = this.reserve.slice(); c.spawns = this.spawns.slice(); c.q = []; c.plan = {}; c.r = null;
    return c;
  };
  BP.at = function (x, y) { for (var i = 0; i < this.units.length; i++) { var u = this.units[i]; if (u.alive && u.x === x && u.y === y) return u; } return null; };
  BP.byId = function (id) { for (var i = 0; i < this.units.length; i++) if (this.units[i].id === id) return this.units[i]; return null; };
  BP.alive = function (side) { return this.units.filter(function (u) { return u.alive && u.side === side; }); };
  BP.tile = function (x, y) { return this.grid[y * N + x]; };
  BP.shieldFor = function (t) {
    for (var i = 0; i < this.units.length; i++) {
      var u = this.units[i];
      if (u.alive && u.side === t.side && KINDS[u.kind].shield && man(u.x, u.y, t.x, t.y) <= 1) return 1;
    }
    return 0;
  };
  /* a hold only counts while no unit of the other side stands next to the flag */
  BP.contested = function (side) {
    for (var k = 0; k < 4; k++) { var o = this.at(3 + DIRS[k][0], 3 + DIRS[k][1]); if (o && o.side !== side) return true; }
    return false;
  };
  BP.dmgTo = function (atk, t) { return Math.max(1, atk - (this.tile(t.x, t.y) === COVER ? 1 : 0) - this.shieldFor(t)); };
  /* tiles a unit can end its move on, with the path back */
  BP.reach = function (u, steps) {
    var dist = [], prev = [], i;
    for (i = 0; i < N * N; i++) { dist.push(-1); prev.push(-1); }
    var s = u.y * N + u.x, q = [s], out = [];
    dist[s] = 0;
    steps = steps == null ? u.move : steps;
    for (var h = 0; h < q.length; h++) {
      var cur = q[h], cx = cur % N, cy = (cur / N) | 0;
      if (dist[cur] >= steps) continue;
      for (var k = 0; k < 4; k++) {
        var nx = cx + DIRS[k][0], ny = cy + DIRS[k][1];
        if (!inb(nx, ny)) continue;
        var ni = ny * N + nx;
        if (dist[ni] >= 0 || this.grid[ni] === WATER) continue;
        var o = this.at(nx, ny);
        if (o && o.side !== u.side) continue;
        dist[ni] = dist[cur] + 1; prev[ni] = cur; q.push(ni);
      }
    }
    for (i = 0; i < q.length; i++) { var t = q[i], o2 = this.at(t % N, (t / N) | 0); if (!o2 || o2 === u) out.push(t); }
    return { tiles: out, dist: dist, prev: prev };
  };
  BP.pathTo = function (rc, idx) { var p = []; while (idx >= 0) { p.unshift(idx); idx = rc.prev[idx]; } return p; };

  /* ---- player side ---- */
  BP.canMove = function (u) { return this.phase === 'player' && !this.result && u && u.alive && u.side === 'p' && !u.moved && !u.acted; };
  BP.canAct = function (u) { return this.phase === 'player' && !this.result && u && u.alive && u.side === 'p' && !u.acted; };
  BP.moveTo = function (u, idx) {
    if (!this.canMove(u)) return null;
    var rc = this.reach(u);
    if (rc.tiles.indexOf(idx) < 0) return null;
    var path = this.pathTo(rc, idx);
    u.x = idx % N; u.y = (idx / N) | 0; u.moved = true; this.ver++;
    return path;
  };
  /* what this unit could hit from (x, y): exact damage, before you commit */
  BP.targets = function (u, x, y) {
    var out = [], self = this;
    if (x == null) { x = u.x; y = u.y; }
    var ox = u.x, oy = u.y; u.x = x; u.y = y;
    this.units.forEach(function (t) {
      if (!t.alive || t.side === u.side) return;
      var d = man(x, y, t.x, t.y);
      if (d < 1 || d > (u.kind === 'guard' ? 1 : u.rmax)) return;
      var o = { t: t, dmg: self.dmgTo(u.atk, t), bash: u.kind === 'guard' };
      if (o.bash && o.dmg < t.hp) {
        var nx = t.x * 2 - x, ny = t.y * 2 - y;
        if (KINDS[t.kind].heavy) o.heavy = true;
        else if (!inb(nx, ny) || (self.at(nx, ny) && self.at(nx, ny) !== u)) { o.bump = true; o.dmg += 1; }
        else if (self.grid[ny * N + nx] === WATER) o.drown = true;
        else { o.push = ny * N + nx; o.cancel = true; }
      }
      o.ko = o.drown || o.dmg >= t.hp;
      out.push(o);
    });
    u.x = ox; u.y = oy;
    return out;
  };
  BP.hurt = function (u, dmg, ev, why) {
    if (!u.alive || dmg <= 0) return;
    dmg = Math.min(dmg, u.hp);
    u.hp -= dmg;
    var died = u.hp <= 0;
    if (u.side === 'p') this.taken += dmg; else this.dealt += dmg;
    if (died) {
      u.alive = false; u.intent = null;
      if (u.side === 'e') { this.kills++; this.points += 10 * this.level; } else this.lost++;
    }
    ev.hits.push({ id: u.id, dmg: dmg, died: died, x: u.x, y: u.y, why: why || '' });
    this.ver++;
  };
  BP.attack = function (u, t) {
    if (!this.canAct(u) || !t || !t.alive) return null;
    var opt = null;
    this.targets(u).forEach(function (o) { if (o.t === t) opt = o; });
    if (!opt) return null;
    var ev = { t: 'attack', id: u.id, tid: t.id, kind: u.kind, hits: [], from: [u.x, u.y], to: [t.x, t.y] };
    this.hurt(t, this.dmgTo(u.atk, t), ev);
    if (u.kind === 'guard' && t.alive && !KINDS[t.kind].heavy) {
      var nx = t.x * 2 - u.x, ny = t.y * 2 - u.y;
      if (!inb(nx, ny) || this.at(nx, ny)) { this.hurt(t, 1, ev, 'bump'); ev.bump = true; }
      else if (this.grid[ny * N + nx] === WATER) {
        t.x = nx; t.y = ny; ev.drown = [nx, ny];
        this.hurt(t, t.hp, ev, 'water');
      } else {
        t.x = nx; t.y = ny; ev.push = [nx, ny];
        t.intent = null; t.stun = true; ev.cancel = true;
      }
    }
    u.moved = true; u.acted = true; this.ver++;
    this.checkWin();
    return ev;
  };
  BP.wait = function (u) { if (!this.canAct(u)) return false; u.moved = true; u.acted = true; this.ver++; return true; };
  BP.checkWin = function () {
    if (this.result) return;
    if (!this.alive('p').length) this.finish('loss', 'wiped');
    else if (!this.alive('e').length && !this.reserve.length && !this.spawns.length) this.finish('win', 'squad');
  };
  BP.finish = function (res, by) {
    this.result = res; this.by = by; this.q = []; this.ver++;
    if (res === 'win') {
      var alive = this.alive('p').length;
      this.bonus = { base: 100 * this.level, alive: 25 * alive, fast: Math.max(0, 9 - this.round) * 10, flag: by === 'flag' ? 50 : 0 };
      this.points += this.bonus.base + this.bonus.alive + this.bonus.fast + this.bonus.flag;
    }
  };

  /* ---- enemy side ----
     A foe's intent names the unit it will attack. When you end your turn each foe
     in order walks (up to its move) to a tile from which it can hit that unit, and
     strikes. If the target got out of reach, or the foe was shoved, it misses.
     Foes without a target just reposition. Then every foe picks its next target. */
  BP.execOrder = function () {
    var withI = this.alive('e').filter(function (u) { return u.intent; }).sort(function (a, b) { return a.intent.ord - b.intent.ord; });
    var rest = this.alive('e').filter(function (u) { return !u.intent; }).sort(function (a, b) { return a.id - b.id; });
    return withI.concat(rest).map(function (u) { return u.id; });
  };
  BP.endTurn = function () {
    if (this.phase !== 'player' || this.result) return false;
    this.phase = 'enemy';
    var self = this;
    this.q = [{ t: 'pflag' }];
    this.execOrder().forEach(function (id) { self.q.push({ t: 'exec', id: id }); });
    this.q.push({ t: 'spawn' }, { t: 'eflag' }, { t: 'aim' }, { t: 'tele' }, { t: 'start' });
    this.ver++;
    return true;
  };
  BP.flagTick = function (side) {
    var occ = this.at(3, 3), key = side === 'p' ? 'flagP' : 'flagE', v0 = this[key];
    var held = occ && occ.side === side, ct = held && this.contested(side);
    this[key] = held ? this[key] + (ct ? 0 : 1) : 0;
    return { t: 'flag', side: side, n: this[key], d: this[key] - v0, contested: !!ct };
  };
  /* one atomic step of the enemy phase: returns an event, or null when it is over */
  BP.step = function () {
    var s = this.q.shift();
    if (!s) return null;
    this.ver++;
    var self = this, ev;
    if (s.t === 'pflag') {
      ev = this.flagTick('p');
      if (this.flagP >= FLAG_HOLD) this.finish('win', 'flag');
      return ev;
    }
    if (s.t === 'exec') {
      ev = this.execEnemy(this.byId(s.id));
      this.checkWin();
      return ev;
    }
    if (s.t === 'spawn') {
      ev = { t: 'spawn', list: [] };
      /* board cleared but more are coming: they arrive at once */
      if (!this.alive('e').length && !this.spawns.length && this.reserve.length) this.telegraph();
      var sp = this.spawns; this.spawns = [];
      sp.forEach(function (o) {
        var occ = self.at(o.x, o.y);
        if (occ) { ev.list.push({ x: o.x, y: o.y, kind: o.kind, blocked: true }); self.reserve.unshift({ kind: o.kind, round: self.round + 1 }); }
        else { var u = self.add(o.kind, o.x, o.y); ev.list.push({ x: o.x, y: o.y, kind: o.kind, id: u.id }); }
      });
      return ev;
    }
    if (s.t === 'eflag') {
      ev = this.flagTick('e');
      if (this.flagE >= FLAG_HOLD) this.finish('loss', 'flag');
      else if (this.round >= ROUND_LIMIT) this.finish('loss', 'time');
      return ev;
    }
    if (s.t === 'aim') return this.aimAll();
    if (s.t === 'tele') return this.telegraph();
    if (s.t === 'start') {
      this.round++; this.phase = 'player';
      ev = { t: 'start', heals: [] };
      var guard = this.alive('p').filter(function (u) { return u.kind === 'guard'; })[0];
      this.alive('p').forEach(function (u) {
        u.moved = false; u.acted = false;
        if (perkN(self.perks, 'rally') && guard && u !== guard && man(u.x, u.y, guard.x, guard.y) <= 1 && u.hp < u.max) { u.hp++; ev.heals.push(u.id); }
      });
      return ev;
    }
    return { t: 'noop' };
  };
  /* the best tile (within this turn's move) for foe u to hit unit T from; null if it cannot */
  BP.strikeFrom = function (u, T, rc) {
    var best = null, bs = -1e9, ox = u.x, oy = u.y, self = this, k = u.kind;
    rc.tiles.forEach(function (ti) {
      var x = ti % N, y = (ti / N) | 0, dx = T.x - x, dy = T.y - y, d = Math.abs(dx) + Math.abs(dy);
      var o = null;
      u.x = x; u.y = y;
      if (k === 'archer') {
        if (d < 1 || d > u.rmax || (dx !== 0 && dy !== 0)) { u.x = ox; u.y = oy; return; }
        var sx = Math.sign(dx), sy = Math.sign(dy), path = [], first = null;
        for (var s = 1; s <= u.rmax; s++) {
          var tx = x + sx * s, ty = y + sy * s;
          if (!inb(tx, ty)) break;
          path.push(ty * N + tx);
          var f = self.at(tx, ty);
          if (f && !first) first = f;
        }
        if (!first || first.side === 'e') { u.x = ox; u.y = oy; return; }
        o = { ti: ti, dir: [sx, sy], type: 'shot', tiles: path, clear: first === T, sc: (first === T ? 20 : 6) + (d >= 2 ? 3 : 0) };
      } else {
        if (d !== 1) { u.x = ox; u.y = oy; return; }
        var tiles = [T.y * N + T.x], sc = 10;
        if (k === 'brute') [[-dy, dx], [dy, -dx]].forEach(function (p) {
          var px = T.x + p[0], py = T.y + p[1];
          if (!inb(px, py)) return;
          tiles.push(py * N + px);
          var v = self.at(px, py);
          if (v && v !== u) sc += v.side === 'p' ? 8 : -12;
        });
        o = { ti: ti, dir: [dx, dy], type: k === 'brute' ? 'sweep' : 'melee', tiles: tiles, sc: sc };
      }
      o.sc += self.posScore(u, x, y) - rc.dist[ti] * 0.05 - ti * 0.0001;
      u.x = ox; u.y = oy;
      if (o.sc > bs) { bs = o.sc; best = o; }
    });
    return best;
  };
  BP.execEnemy = function (u) {
    var ev = { t: 'exec', id: u ? u.id : -1, hits: [] };
    if (!u || !u.alive) { ev.skip = true; return ev; }
    var it = u.intent, T = it ? this.byId(it.tid) : null, rc = this.reach(u), self = this, dest, st = null;
    u.intent = null;
    ev.from = [u.x, u.y]; ev.aim = !!it;
    if (u.stun) { u.stun = false; ev.stun = true; ev.path = [u.y * N + u.x]; return ev; }
    if (T && T.alive) {
      st = this.strikeFrom(u, T, rc);
      if (!st) {
        /* its target got away: it hits the best other unit it can reach instead */
        var bv = -1;
        this.alive('p').forEach(function (p) {
          if (p === T) return;
          var s2 = self.strikeFrom(u, p, rc);
          if (!s2 || (u.kind === 'archer' && !s2.clear)) return;
          var d2 = self.dmgTo(u.atk, p), v2 = d2 * 10 + (d2 >= p.hp ? 30 : 0) + (p.kind === 'striker' ? 4 : p.kind === 'runner' ? 2 : 0) - p.id * 0.01;
          if (v2 > bv) { bv = v2; st = s2; T = p; }
        });
        if (st) ev.retarget = T.id;
      }
      if (st) dest = st.ti;
      else {
        /* out of reach: close in */
        var bd = 1e9;
        rc.tiles.forEach(function (ti) { var d = man(ti % N, (ti / N) | 0, T.x, T.y) * 2 - self.posScore(u, ti % N, (ti / N) | 0) * 0.5 + ti * 0.00001; if (d < bd) { bd = d; dest = ti; } });
        ev.miss = 'reach'; ev.tid = T.id;
      }
    } else {
      var bp = -1e9;
      rc.tiles.forEach(function (ti) { var sc = self.posScore(u, ti % N, (ti / N) | 0) - ti * 0.0001; if (sc > bp) { bp = sc; dest = ti; } });
      if (it) { ev.miss = 'gone'; }
    }
    ev.path = this.pathTo(rc, dest);
    u.x = dest % N; u.y = (dest / N) | 0;
    if (st) {
      ev.it = { type: st.type, tiles: st.tiles, dir: st.dir, tid: T.id };
      if (st.type === 'shot') {
        ev.end = st.tiles[st.tiles.length - 1];
        for (var i = 0; i < st.tiles.length; i++) {
          var ti = st.tiles[i], o = this.at(ti % N, (ti / N) | 0);
          if (o) { ev.end = ti; this.hurt(o, this.dmgTo(u.atk, o), ev); break; }
        }
      } else {
        var list = [];
        st.tiles.forEach(function (ti) { var o2 = self.at(ti % N, (ti / N) | 0); if (o2 && o2 !== u) list.push(o2); });
        list.forEach(function (o2) { self.hurt(o2, self.dmgTo(u.atk, o2), ev); });
      }
      if (!ev.hits.length) ev.miss = 'empty';
    }
    this.ver++;
    return ev;
  };
  /* how much the AI wants to hit unit o for d (with focus fire and kill bonus) */
  BP.hitValue = function (o, d) {
    var planned = this.plan[o.id] || 0;
    if (planned >= o.hp) return 1;
    var v = Math.min(d, o.hp - planned) * 10;
    if (planned + d >= o.hp) v += 30;
    if (o.kind === 'striker') v += 4; else if (o.kind === 'runner') v += 2;
    if (o.x === 3 && o.y === 3) v += 6 * (1 + this.flagP);
    return v;
  };
  BP.aimAll = function () {
    var ps = this.alive('p'), self = this, ev = { t: 'aim', list: [] };
    this.plan = {};
    var near = function (u) { var m = 99; ps.forEach(function (p) { m = Math.min(m, man(p.x, p.y, u.x, u.y)); }); return m; };
    this.alive('e').sort(function (a, b) { return near(a) - near(b) || a.id - b.id; }).forEach(function (u) {
      u.intent = null;
      var rc = self.reach(u), best = null, bs = 0;
      ps.forEach(function (p) {
        var st = self.strikeFrom(u, p, rc);
        if (!st || (u.kind === 'archer' && !st.clear)) return;
        var v = self.hitValue(p, self.dmgTo(u.atk, p)) + (self.noise ? self.r() * self.noise : 0);
        if (v > bs) { bs = v; best = p; }
      });
      if (best) {
        u.intent = { tid: best.id, ord: ++self.order };
        self.plan[best.id] = (self.plan[best.id] || 0) + self.dmgTo(u.atk, best);
        ev.list.push(u.id);
      }
    });
    this.ver++;
    return ev;
  };
  BP.posScore = function (u, x, y) {
    var s = 0, idx = y * N + x, ps = this.alive('p'), near = 99;
    ps.forEach(function (p) { near = Math.min(near, man(p.x, p.y, x, y)); });
    if (this.grid[idx] === COVER) s += 3;
    if (idx === FLAG) s += this.flagW * (1 + this.flagE) + Math.max(0, this.round - 5) * 4;
    else {
      s -= man(x, y, 3, 3) * 0.6;
      if (man(x, y, 3, 3) === 1) { var h = this.at(3, 3); if (h && h.side === 'p') s += 9 * (1 + this.flagP); }
    }
    if (u.kind === 'archer') s -= (near <= 1 ? 8 : 0) + Math.abs(near - 3) * 1.2;
    else s -= near * 2.2;
    if (this.level >= 3 && !KINDS[u.kind].heavy && ps.some(function (p) { return p.kind === 'guard'; })) {
      for (var k = 0; k < 4; k++) { var nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (inb(nx, ny) && this.grid[ny * N + nx] === WATER) { s -= 3; break; } }
    }
    this.units.forEach(function (o) {
      if (!o.alive || o.side !== 'e' || o === u || man(o.x, o.y, x, y) !== 1) return;
      if (u.kind === 'warden') s += 3;
      else if (o.kind === 'warden') s += 2;
    });
    return s;
  };
  BP.telegraph = function () {
    var ev = { t: 'tele', list: [] }, self = this;
    var due = this.reserve.filter(function (o) { return o.round <= self.round + 1; });
    if (!this.alive('e').length) due = this.reserve.slice();
    due = due.slice(0, 3);
    var ps = this.alive('p');
    due.forEach(function (o) {
      var best = null, bs = -1;
      for (var y = 0; y < 2 && !best; y++) {
        for (var x = 0; x < N; x++) {
          if (self.grid[y * N + x] === WATER || self.at(x, y) || self.spawns.some(function (s) { return s.x === x && s.y === y; })) continue;
          var m = 99; ps.forEach(function (p) { m = Math.min(m, man(p.x, p.y, x, y)); });
          var sc = Math.min(m, 5) + self.r() * 1.5;
          if (sc > bs) { bs = sc; best = [x, y]; }
        }
      }
      if (!best) return;
      self.reserve.splice(self.reserve.indexOf(o), 1);
      self.spawns.push({ x: best[0], y: best[1], kind: o.kind });
      ev.list.push({ x: best[0], y: best[1], kind: o.kind });
    });
    return ev;
  };
  /* live preview: exactly what the foes will do if the turn ended now */
  BP.preview = function () {
    var c = this.clone(), out = {}, foes = {};
    c.execOrder().forEach(function (id) {
      var u = c.byId(id);
      if (!u.alive) return;
      var had = u.intent;
      var ev = c.execEnemy(u);
      foes[id] = { path: ev.path, it: ev.it || null, end: ev.end, miss: had ? ev.miss || '' : 'none', tid: had ? had.tid : -1 };
      ev.hits.forEach(function (h) { var o = out[h.id] || (out[h.id] = { dmg: 0, died: false }); o.dmg += h.dmg; o.died = o.died || h.died; });
    });
    var occ = c.at(3, 3);
    return { units: out, foes: foes, flagFoe: !!(occ && occ.side === 'e' && !c.contested('e')) };
  };

  /* ---------- run state and game layer ---------- */
  var S = null;
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function cellX(i) { return BX + (i % N) * CELL + CELL / 2; }
  function cellY(i) { return BY + ((i / N) | 0) * CELL + CELL / 2; }
  var CARDS = [0, 1, 2].map(function (i) { return { x: 16 + i * 151, y: 542, w: 146, h: 68 }; });
  var BTN = { undo: { x: 16, y: 640, w: 96, h: 58 }, wait: { x: 120, y: 640, w: 120, h: 58 }, end: { x: 248, y: 640, w: 216, h: 58 } };
  var PCARDS = [0, 1, 2].map(function (i) { return { x: 40, y: 250 + i * 112, w: 400, h: 96 }; });
  var ORDER = ['striker', 'guard', 'runner'];

  function battleSeed(n) { var r = TA.rng((S.runSeed ^ Math.imul(n, 0x9e3779b1)) >>> 0); r(); return seedOf(r); }
  function newRun(g) {
    S = {
      runSeed: seedOf(g.rng), level: 1, perks: {}, runScore: 0, won: 0, kills: 0, rounds: 0, taken: 0,
      sel: null, cur: FLAG, kbd: false, hover: -1, anim: null, eT: 0, mode: 'battle', modeT: 0,
      banner: '', bannerSub: '', bannerT: 0, bannerCol: GOLD, hint: '', hintT: 0, undo: [],
      offers: [], pick: 0, cache: {}, t: 0, press: null, pressT: 0, endPulse: 0, runOver: false, daily: g.mode === 'daily'
    };
    S.pr = TA.rng((S.runSeed ^ 0x51ed27) >>> 0);
    startBattle(g, true);
  }
  function startBattle(g, first) {
    S.b = new Battle({ seed: battleSeed(S.level), level: S.daily ? DAILY_LEVELS[S.level - 1] : S.level, perks: S.perks });
    S.b.units.forEach(function (u) { place(u); u.spawnT = first ? 0 : 0.5 + u.y * 0.04; });
    S.sel = null; S.anim = null; S.eT = 1.1; S.undo = []; S.cache = {}; S.mode = 'battle'; S.inspect = -1;
    S.cur = FLAG;
    var last = S.daily && S.level === DAILY_BATTLES;
    banner(last ? 'FINAL BATTLE' : 'BATTLE ' + S.level, squadLine(), GOLD);
    syncHud(g);
  }
  function squadLine() {
    var b = S.b, c = {};
    b.alive('e').forEach(function (u) { c[u.kind] = (c[u.kind] || 0) + 1; });
    var s = Object.keys(c).map(function (k) { return c[k] + ' ' + KINDS[k].name + (c[k] > 1 ? 's' : ''); }).join(', ');
    if (b.reserve.length) s += ' · +' + b.reserve.length + ' later';
    return s;
  }
  function place(u) { u.px = cellX(u.y * N + u.x); u.py = cellY(u.y * N + u.x); u.lx = 0; u.ly = 0; u.flash = 0; u.deadT = u.alive ? -1 : 9; }
  function banner(t, sub, col, slim) { S.banner = t; S.bannerSub = sub || ''; S.bannerT = slim ? 1.0 : 1.9; S.bannerCol = col || GOLD; S.bannerSlim = !!slim; }
  function hint(msg) { S.hint = msg; S.hintT = 2.2; }
  function syncHud(g) {
    g.setScore(S.runScore + S.b.points);
    g.stat('battle', S.daily ? S.level + '/' + DAILY_BATTLES : S.level);
    g.stat('round', S.b.round);
  }
  function selU() { return S.sel == null ? null : S.b.byId(S.sel); }
  function preview() {
    var b = S.b;
    if (S.cache.pv && S.cache.pvV === b.ver) return S.cache.pv;
    S.cache.pv = b.preview(); S.cache.pvV = b.ver;
    return S.cache.pv;
  }
  /* for the selected unit: reachable tiles and the damage it would take on each */
  function reachInfo() {
    var b = S.b, u = selU();
    if (!u || !b.canMove(u)) return null;
    var key = b.ver + ':' + u.id;
    if (S.cache.rkey === key) return S.cache.r;
    var rc = b.reach(u), danger = {};
    rc.tiles.forEach(function (ti) {
      var c = b.clone(), cu = c.byId(u.id);
      cu.x = ti % N; cu.y = (ti / N) | 0;
      var pv = c.preview().units[u.id];
      if (pv && pv.dmg) danger[ti] = pv;
    });
    S.cache.r = { tiles: rc.tiles, danger: danger, rc: rc }; S.cache.rkey = key;
    return S.cache.r;
  }
  function targetsOf(u, x, y) {
    var b = S.b;
    if (!u || !b.canAct(u)) return [];
    var key = b.ver + ':' + u.id + ':' + x + ',' + y;
    if (S.cache.tkey === key) return S.cache.t;
    S.cache.t = b.targets(u, x, y); S.cache.tkey = key;
    return S.cache.t;
  }
  function busy() { return S.mode !== 'battle' || S.b.phase !== 'player' || !!S.anim || !!S.b.result; }

  function select(g, u, quiet) {
    if (!u) { S.sel = null; return; }
    S.sel = u.id; S.cur = u.y * N + u.x;
    if (!quiet) g.sfx('click');
  }
  function nextReady() {
    var b = S.b, cur = selU(), list = ORDER.map(function (k) { return b.alive('p').filter(function (u) { return u.kind === k; })[0]; }).filter(function (u) { return u && !u.acted; });
    if (!list.length) return null;
    var i = cur ? list.indexOf(cur) : -1;
    return list[(i + 1) % list.length];
  }
  function snapshot() {
    return S.b.units.filter(function (u) { return u.side === 'p'; }).map(function (u) { return [u.id, u.x, u.y, u.moved, u.acted]; });
  }
  function doMove(g, u, ti) {
    var b = S.b, snap = snapshot(), path = b.moveTo(u, ti);
    if (!path) return false;
    S.undo.push({ snap: snap, sel: u.id });
    if (path.length > 1) { S.anim = { id: u.id, path: path, t: 0, sp: 0.075 }; g.sfx('dash'); }
    var tg = targetsOf(u);
    if (!tg.length) hint('No foe in reach here. Wait, Undo, or pick another unit.');
    syncHud(g);
    return true;
  }
  function doAttack(g, u, t) {
    var b = S.b, ev = b.attack(u, t);
    if (!ev) return false;
    S.undo = [];
    playAttack(g, ev, u);
    afterAction(g);
    return true;
  }
  function doWait(g) {
    var u = selU();
    if (!u || busy() || !S.b.wait(u)) { g.sfx('miss'); return; }
    g.sfx('tick'); g.fx.text(u.px, u.py - 30, 'DONE', DIM, 14);
    S.undo = [];
    afterAction(g);
  }
  function afterAction(g) {
    syncHud(g);
    if (S.b.result) return;
    var n = nextReady();
    if (n) select(g, n, true); else { S.sel = null; S.endPulse = 1; }
  }
  function doUndo(g) {
    if (busy() || !S.undo.length) { g.sfx('miss'); return; }
    var u = S.undo.pop(), b = S.b;
    u.snap.forEach(function (s) { var x = b.byId(s[0]); x.x = s[1]; x.y = s[2]; x.moved = s[3]; x.acted = s[4]; place(x); });
    b.ver++;
    S.sel = u.sel; S.cache = {};
    g.sfx('whoosh');
  }
  function doEnd(g) {
    if (busy()) return;
    var b = S.b;
    if (!b.endTurn()) return;
    S.sel = null; S.undo = []; S.eT = 0.35; S.endPulse = 0;
    banner('ENEMY TURN', '', PINK, true);
    g.sfx('whoosh');
  }
  function tapCell(g, ti) {
    if (busy()) return;
    var b = S.b, x = ti % N, y = (ti / N) | 0, o = b.at(x, y), u = selU();
    S.cur = ti;
    if (!o || o.side !== 'e') S.inspect = -1;
    if (o && o.side === 'p') {
      if (u === o) { if (o.moved && !o.acted && !targetsOf(o).length) hint('No foe in reach. Tap Wait or Undo.'); return; }
      select(g, o);
      if (o.acted) hint(KINDS[o.kind].name + ' is done this turn.');
      return;
    }
    if (u && o && o.side === 'e' && b.canAct(u)) {
      var tg = targetsOf(u).filter(function (q) { return q.t === o; })[0];
      if (tg) { doAttack(g, u, o); return; }
    }
    if (u && b.canMove(u) && !o) {
      var ri = reachInfo();
      if (ri && ri.tiles.indexOf(ti) >= 0) { doMove(g, u, ti); return; }
    }
    if (o && o.side === 'e') {
      var k = KINDS[o.kind];
      S.inspect = S.inspect === o.id ? -1 : o.id;
      hint(k.name + ' · HP ' + o.hp + '/' + o.max + ' · hits ' + o.atk + ' · moves ' + o.move + ' · ' + k.line);
      g.sfx('blip');
      return;
    }
    S.inspect = -1;
    if (u && !o) { S.sel = null; g.sfx('blip'); }
  }

  /* ---- events into effects ---- */
  function hitFx(g, h, col) {
    var b = S.b, u = b.byId(h.id), x = cellX(h.y * N + h.x), y = cellY(h.y * N + h.x);
    if (u) { u.flash = 1; u.pend = false; }
    g.fx.text(x, y - 26, h.died ? 'KO' : '-' + h.dmg, u && u.side === 'p' ? RED : GOLD, h.died ? 24 : 20);
    g.fx.burst(x, y, col, h.died ? 26 : 12, h.died ? 260 : 170, 3, 0.5);
    if (h.died) {
      g.fx.ring(x, y, col, 46, 0.4); g.fx.shake(7, 0.25); g.fx.hitstop(0.06);
      if (u) u.deadT = 0;
      g.sfx('boom');
    }
  }
  function playAttack(g, ev, u) {
    var t = S.b.byId(ev.tid), dx = ev.to[0] - ev.from[0], dy = ev.to[1] - ev.from[1], m = Math.max(1, Math.abs(dx) + Math.abs(dy));
    u.lx = dx / m * 16; u.ly = dy / m * 16;
    var tx = cellX(ev.to[1] * N + ev.to[0]), ty = cellY(ev.to[1] * N + ev.to[0]);
    if (u.kind === 'striker' && m > 1) { S.beam = { x0: u.px, y0: u.py, x1: tx, y1: ty, t: 0.3, col: LVIO }; }
    g.sfx(u.kind === 'striker' ? 'power' : 'hit'); g.buzz(18);
    g.fx.shake(u.kind === 'striker' ? 5 : 3, 0.18);
    ev.hits.forEach(function (h) { hitFx(g, h, KINDS[S.b.byId(h.id).kind].col); });
    if (ev.push && t) { g.sfx('land'); g.fx.text(tx, ty + 24, ev.cancel ? 'STUNNED' : 'SHOVED', GRN, 13); }
    if (ev.drown && t) {
      var wx = cellX(ev.drown[1] * N + ev.drown[0]), wy = cellY(ev.drown[1] * N + ev.drown[0]);
      t.px = wx; t.py = wy;
      g.fx.spray(wx, wy, CY, 26, -Math.PI / 2, 1.6, 240, 500); g.fx.text(wx, wy + 22, 'SPLASH', CY, 15);
    }
    if (ev.bump && t) g.fx.text(tx, ty + 24, 'BUMP +1', GOLD, 13);
  }
  function execFx(g, ev) {
    var b = S.b, u = b.byId(ev.id), it = ev.it, col = KINDS[u.kind].col;
    if (!it) {
      if (ev.miss === 'reach') { g.fx.text(u.px, u.py - 30, 'OUT OF REACH', DIM, 13); g.sfx('miss'); S.eT = 0.35; }
      else S.eT = 0.08;
      return;
    }
    u.lx = it.dir[0] * 14; u.ly = it.dir[1] * 14;
    if (it.type === 'shot') { S.beam = { x0: u.px, y0: u.py, x1: cellX(ev.end), y1: cellY(ev.end), t: 0.32, col: ORG }; g.sfx('dash'); }
    else if (it.type === 'sweep') { S.sweep = { tiles: it.tiles, t: 0.35 }; g.sfx('whoosh'); }
    else g.sfx('hit');
    if (ev.retarget != null) { var rt = b.byId(ev.retarget); if (rt) g.fx.text(rt.px, rt.py + 30, 'NEW TARGET', ORG, 12); }
    ev.hits.forEach(function (h) { var o = b.byId(h.id); hitFx(g, h, o.side === 'p' ? KINDS[o.kind].col : col); });
    if (ev.hits.some(function (h) { return b.byId(h.id).side === 'p'; })) { g.sfx('hurt'); g.fx.shake(6, 0.22); g.fx.flash(RED, 0.12); g.buzz(30); }
    if (ev.miss) {
      var mi = it.type === 'shot' ? ev.end : it.tiles[0];
      g.fx.text(cellX(mi), cellY(mi), 'MISS', DIM, 16); g.sfx('miss');
    }
    S.eT = 0.5;
  }
  function handle(g, ev) {
    var b = S.b;
    if (ev.t === 'exec') {
      if (ev.skip) { S.eT = 0; return; }
      var u = b.byId(ev.id);
      u.intentT = null;
      if (ev.stun) { g.fx.text(u.px, u.py - 30, 'STUNNED', GRN, 13); g.sfx('tick'); S.eT = 0.3; return; }
      ev.hits.forEach(function (h) { var o = b.byId(h.id); if (o) o.pend = true; });
      if (ev.path && ev.path.length > 1) { S.anim = { id: ev.id, path: ev.path, t: 0, sp: 0.085, then: ev }; S.eT = 0; }
      else execFx(g, ev);
    } else if (ev.t === 'spawn') {
      ev.list.forEach(function (s) {
        var i = s.y * N + s.x;
        if (s.blocked) { g.fx.text(cellX(i), cellY(i) - 26, 'BLOCKED', CY, 15); }
        else { var u2 = b.byId(s.id); place(u2); u2.spawnT = 0.45; g.fx.ring(cellX(i), cellY(i), KINDS[s.kind].col, 40, 0.5); g.fx.burst(cellX(i), cellY(i), KINDS[s.kind].col, 14, 150); }
      });
      if (ev.list.length) g.sfx('power');
      S.eT = ev.list.length ? 0.5 : 0;
    } else if (ev.t === 'flag') {
      var fx = cellX(FLAG), fy = cellY(FLAG), mine = ev.side === 'p', fc = mine ? CY : PINK;
      S.eT = 0;
      if (ev.d > 0) {
        g.fx.text(fx, fy - 40, (mine ? 'FLAG ' : 'FOES HOLD ') + ev.n + '/' + FLAG_HOLD, fc, 18); g.fx.ring(fx, fy, fc, 44, 0.5);
        if (mine) g.sfx('coin', ev.n * 2); else { g.sfx('tick'); g.sfx('miss'); }
        S.eT = 0.55;
      } else if (ev.contested) { g.fx.text(fx, fy - 40, 'CONTESTED', GOLD, 15); S.eT = 0.4; }
    } else if (ev.t === 'aim') {
      ev.list.forEach(function (id) { var au = b.byId(id); au.intentT = 0; });
      if (ev.list.length) g.sfx('tick');
      S.eT = ev.list.length ? 0.35 : 0;
    } else if (ev.t === 'tele') {
      ev.list.forEach(function (s) { var i = s.y * N + s.x; g.fx.ring(cellX(i), cellY(i), PINK, 34, 0.5); });
      S.eT = ev.list.length ? 0.3 : 0;
    } else if (ev.t === 'start') {
      ev.heals.forEach(function (id) { var hu = b.byId(id); g.fx.text(hu.px, hu.py - 28, '+1', GRN, 16); });
      banner('YOUR TURN', 'Round ' + b.round, CY, true);
      g.sfx('select');
      var n = nextReady(); if (n) select(g, n, true);
      S.eT = 0;
    } else S.eT = 0;
    syncHud(g);
  }
  function finishBattle(g) {
    var b = S.b;
    S.rounds += b.round; S.kills += b.kills; S.taken += b.taken;
    if (b.result === 'win') {
      S.won++;
      S.runScore += b.points; b.points = 0;
      g.setScore(S.runScore);
      banner('VICTORY', b.by === 'flag' ? 'Held the flag! +' + (b.bonus.base + b.bonus.alive + b.bonus.fast + b.bonus.flag) : 'Squad defeated! +' + (b.bonus.base + b.bonus.alive + b.bonus.fast), GRN);
      S.bannerT = 2.2;
      g.sfx('win'); g.fx.flash(GRN, 0.15);
      for (var i = 0; i < 5; i++) g.fx.burst(80 + Math.random() * 320, 140 + Math.random() * 300, [CY, GOLD, GRN, PINK][i % 4], 22, 260, 3.2, 0.8);
      S.mode = 'won'; S.modeT = 1.8;
    } else {
      S.runScore += b.points; b.points = 0; g.setScore(S.runScore);
      var why = b.by === 'flag' ? 'The foes held the flag' : b.by === 'time' ? 'Out of rounds' : 'Your squad fell';
      banner('DEFEAT', why, RED); S.bannerT = 2.2;
      g.fx.shake(9, 0.4); g.fx.flash(RED, 0.25);
      S.mode = 'lost'; S.modeT = 1.5;
    }
  }
  function endRun(g, victory) {
    if (S.runOver) return;
    S.runOver = true;
    var b = S.b;
    g.over({
      title: victory ? 'Run complete!' : 'Defeated',
      message: victory ? 'All three of today\'s battles won.' : (b.by === 'flag' ? 'A foe held the centre flag for 3 rounds.' : b.by === 'time' ? 'The battle ran out of rounds.' : 'All three of your units fell.') + ' Battles won: ' + S.won + '.',
      stats: [['Battles won', S.won], ['Foes defeated', S.kills], ['Reached battle', S.level]],
      delay: 500
    });
  }
  function offers() {
    var avail = PERKS.filter(function (p) { return perkN(S.perks, p.id) < p.max; });
    shuffle(S.pr, avail);
    return avail.slice(0, 3);
  }
  function pickPerk(g, i) {
    if (S.mode !== 'perk' || !S.offers[i]) return;
    var p = S.offers[i];
    S.perks[p.id] = perkN(S.perks, p.id) + 1;
    g.sfx('power'); g.fx.flash(p.col, 0.12);
    S.level++;
    startBattle(g, false);
  }

  function animate(g, dt) {
    if (!S) return;
    S.t += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.hintT > 0) S.hintT -= dt;
    if (S.beam) { S.beam.t -= dt; if (S.beam.t <= 0) S.beam = null; }
    if (S.sweep) { S.sweep.t -= dt; if (S.sweep.t <= 0) S.sweep = null; }
    if (S.endPulse > 0) S.endPulse = Math.max(0.3, S.endPulse);
    var b = S.b;
    if (S.anim) {
      var a = S.anim, au = b.byId(a.id);
      a.t += dt;
      var seg = a.t / a.sp, k = Math.floor(seg);
      if (k >= a.path.length - 1) {
        au.px = cellX(a.path[a.path.length - 1]); au.py = cellY(a.path[a.path.length - 1]); S.anim = null;
        if (a.then) execFx(g, a.then); else g.sfx('land');
      }
      else {
        var f = TA.ease(seg - k), p0 = a.path[k], p1 = a.path[k + 1];
        au.px = TA.lerp(cellX(p0), cellX(p1), f); au.py = TA.lerp(cellY(p0), cellY(p1), f);
      }
    }
    b.units.forEach(function (u) {
      if (!S.anim || S.anim.id !== u.id) {
        if (u.alive || u.deadT < 0) {
          var tx = cellX(u.y * N + u.x), ty = cellY(u.y * N + u.x);
          u.px += (tx - u.px) * Math.min(1, dt * 16); u.py += (ty - u.py) * Math.min(1, dt * 16);
        }
      }
      u.lx *= Math.exp(-dt * 12); u.ly *= Math.exp(-dt * 12);
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
      if (u.deadT >= 0 && u.deadT < 9) u.deadT += dt;
      if (u.spawnT > 0) u.spawnT = Math.max(0, u.spawnT - dt);
      if (u.intentT != null && u.intentT < 1) u.intentT = Math.min(1, u.intentT + dt * 4);
    });
  }
  function update(g, dt) {
    animate(g, dt);
    var b = S.b;
    if (S.mode === 'won') {
      S.modeT -= dt;
      if (S.modeT <= 0) {
        if (S.daily && S.level >= DAILY_BATTLES) endRun(g, true);
        else { S.mode = 'perk'; S.offers = offers(); S.pick = 0; S.modeT = 0; g.sfx('select'); }
      }
      return;
    }
    if (S.mode === 'lost') { S.modeT -= dt; if (S.modeT <= 0) endRun(g, false); return; }
    if (S.mode !== 'battle') return;
    if (b.result) { if (!S.anim && S.eT <= 0) finishBattle(g); else S.eT -= dt; return; }
    if (b.phase === 'enemy' && !S.anim) {
      S.eT -= dt;
      var guard = 0;
      while (S.eT <= 0 && b.phase === 'enemy' && !S.anim && !b.result && guard++ < 50) {
        var ev = b.step();
        if (!ev) break;
        handle(g, ev);
      }
      if (b.result) S.eT = Math.max(S.eT, 0.4);
    }
  }

  /* ---------- drawing ---------- */
  var boardCache = null, boardFor = null;
  function boardImage() {
    if (boardFor === S.b && boardCache) return boardCache;
    var cv = document.createElement('canvas');
    cv.width = N * CELL; cv.height = N * CELL;
    var c = cv.getContext('2d');
    if (!c) return null;
    for (var i = 0; i < N * N; i++) {
      var x = (i % N) * CELL, y = ((i / N) | 0) * CELL, t = S.b.grid[i];
      if (t === WATER) continue;
      c.fillStyle = ((i % N) + ((i / N) | 0)) % 2 ? '#10152a' : '#0d1224';
      TA.rrect(c, x + 2, y + 2, CELL - 4, CELL - 4, 9); c.fill();
      c.strokeStyle = 'rgba(77,141,255,0.22)'; c.lineWidth = 1.2; c.stroke();
      if (t === COVER) {
        var gr = c.createLinearGradient(0, y + 12, 0, y + CELL - 10);
        gr.addColorStop(0, '#2b2368'); gr.addColorStop(1, '#17143a');
        TA.rrect(c, x + 13, y + 14, CELL - 26, CELL - 24, 7); c.fillStyle = gr; c.fill();
        c.strokeStyle = 'rgba(139,92,246,0.9)'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = 'rgba(200,180,255,0.35)'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(x + 17, y + 22); c.lineTo(x + CELL - 17, y + 22); c.stroke();
        c.beginPath(); c.moveTo(x + 22, y + 30); c.lineTo(x + 22, y + CELL - 14); c.moveTo(x + CELL - 22, y + 30); c.lineTo(x + CELL - 22, y + CELL - 14); c.stroke();
      }
    }
    boardCache = cv; boardFor = S.b;
    return cv;
  }
  function drawBg(ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, BG1); gr.addColorStop(1, BG0);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.5;
    TA.glow(ctx, W / 2, BY + 224, 300, 'rgba(77,141,255,0.18)', 1);
    ctx.restore();
  }
  function drawWater(ctx, i) {
    var x = BX + (i % N) * CELL, y = BY + ((i / N) | 0) * CELL;
    TA.rrect(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 9);
    ctx.fillStyle = '#0a2346'; ctx.fill();
    ctx.strokeStyle = 'rgba(53,217,242,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, CELL - 8, CELL - 8); ctx.clip();
    ctx.strokeStyle = 'rgba(53,217,242,0.45)'; ctx.lineWidth = 1.6;
    for (var k = 0; k < 3; k++) {
      var yy = y + 16 + k * 15, ph = S.t * 1.6 + k * 1.7 + i;
      ctx.beginPath();
      for (var s = 0; s <= 8; s++) { var xx = x + 6 + s * 6.5; ctx[s ? 'lineTo' : 'moveTo'](xx, yy + Math.sin(ph + s * 0.9) * 2.2); }
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawFlag(ctx) {
    var b = S.b, x = cellX(FLAG), y = cellY(FLAG), p = b.flagP, e = b.flagE;
    var col = p > 0 ? CY : e > 0 ? PINK : GOLD;
    var pulse = 0.5 + Math.sin(S.t * 3) * 0.2;
    TA.glow(ctx, x, y, 44, rgba(col, 0.55), pulse);
    TA.rrect(ctx, x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 9);
    ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 2.2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -S.t * 12; ctx.stroke(); ctx.setLineDash([]);
    /* hold pips */
    for (var k = 0; k < FLAG_HOLD; k++) {
      var on = k < Math.max(p, e), px = x - 14 + k * 14, py = y + 24;
      ctx.beginPath(); ctx.arc(px, py, 3.6, 0, 6.283);
      ctx.fillStyle = on ? col : 'rgba(255,255,255,0.14)'; ctx.fill();
    }
    if (!b.at(3, 3)) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x - 8, y + 16); ctx.lineTo(x - 8, y - 18); ctx.stroke();
      var wv = Math.sin(S.t * 4) * 2;
      ctx.beginPath(); ctx.moveTo(x - 7, y - 18); ctx.quadraticCurveTo(x + 4, y - 20 + wv, x + 13, y - 13 + wv); ctx.lineTo(x - 7, y - 6); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    }
  }
  function glyph(ctx, kind, s, col) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'runner') {
      ctx.moveTo(-s * 0.7, s * 0.05); ctx.lineTo(0, -s * 0.6); ctx.lineTo(s * 0.7, s * 0.05);
      ctx.moveTo(-s * 0.7, s * 0.65); ctx.lineTo(0, 0); ctx.lineTo(s * 0.7, s * 0.65); ctx.stroke();
    } else if (kind === 'striker') {
      ctx.moveTo(-s * 0.55, s * 0.55); ctx.lineTo(s * 0.6, -s * 0.6); ctx.moveTo(-s * 0.6, -s * 0.05); ctx.lineTo(s * 0.05, s * 0.6);
      ctx.stroke(); ctx.beginPath(); ctx.arc(s * 0.6, -s * 0.6, 2.6, 0, 6.283); ctx.fill();
    } else if (kind === 'guard') {
      ctx.moveTo(0, -s * 0.72); ctx.lineTo(s * 0.62, -s * 0.42); ctx.lineTo(s * 0.5, s * 0.25); ctx.lineTo(0, s * 0.75); ctx.lineTo(-s * 0.5, s * 0.25); ctx.lineTo(-s * 0.62, -s * 0.42); ctx.closePath();
      ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -s * 0.35); ctx.lineTo(0, s * 0.4); ctx.stroke();
    } else if (kind === 'grunt') {
      ctx.moveTo(-s * 0.6, -s * 0.5); ctx.lineTo(-s * 0.15, s * 0.55); ctx.moveTo(0, -s * 0.65); ctx.lineTo(s * 0.1, s * 0.6); ctx.moveTo(s * 0.6, -s * 0.5); ctx.lineTo(s * 0.3, s * 0.5); ctx.stroke();
    } else if (kind === 'archer') {
      ctx.arc(-s * 0.15, 0, s * 0.65, -1.15, 1.15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.55, 0); ctx.lineTo(s * 0.7, 0); ctx.moveTo(s * 0.4, -s * 0.25); ctx.lineTo(s * 0.7, 0); ctx.lineTo(s * 0.4, s * 0.25); ctx.stroke();
    } else if (kind === 'brute') {
      TA.rrect(ctx, -s * 0.6, -s * 0.45, s * 1.2, s * 0.95, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.45); ctx.lineTo(-s * 0.2, s * 0.05); ctx.moveTo(s * 0.2, -s * 0.45); ctx.lineTo(s * 0.2, s * 0.05); ctx.stroke();
    } else if (kind === 'warden') {
      for (var i = 0; i < 6; i++) { var a = i / 6 * 6.283 + 0.52; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s * 0.68, Math.sin(a) * s * 0.68); }
      ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.283); ctx.fill();
    }
  }
  function token(ctx, u, x, y, alpha, ghost) {
    var k = KINDS[u.kind], col = k.col, r = 22;
    ctx.save(); ctx.globalAlpha = alpha;
    if (!ghost) TA.glow(ctx, x, y, 38, rgba(col, 0.6), 0.55);
    ctx.beginPath();
    if (u.side === 'p') ctx.arc(x, y, r, 0, 6.283);
    else { ctx.moveTo(x, y - r - 3); ctx.lineTo(x + r + 3, y); ctx.lineTo(x, y + r + 3); ctx.lineTo(x - r - 3, y); ctx.closePath(); }
    ctx.fillStyle = u.flash > 0 ? rgba('#ffffff', 0.25 + u.flash * 0.5) : (u.side === 'p' ? '#0c1430' : '#240b1e');
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = col; if (ghost) ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(x, y);
    glyph(ctx, u.kind, 13, ghost ? rgba(col, 0.8) : '#fff');
    ctx.restore();
  }
  function hpBar(ctx, u, x, y, incoming) {
    var n = u.max, w = Math.min(46, n * 7 + 4), seg = (w - 4) / n;
    TA.rrect(ctx, x - w / 2, y - 4, w, 8, 3); ctx.fillStyle = 'rgba(5,7,16,0.85)'; ctx.fill();
    var col = u.side === 'p' ? GRN : PINK, blink = 0.45 + Math.sin(S.t * 9) * 0.35;
    for (var i = 0; i < n; i++) {
      var on = i < u.hp, lost = incoming && i >= u.hp - incoming && i < u.hp;
      if (!on) continue;
      ctx.fillStyle = lost ? rgba(RED, blink + 0.2) : col;
      ctx.fillRect(x - w / 2 + 2 + i * seg + 0.5, y - 2, Math.max(1, seg - 1), 4);
    }
  }
  function tileRect(ctx, i, fill, stroke, lw, inset) {
    inset = inset || 4;
    var x = BX + (i % N) * CELL, y = BY + ((i / N) | 0) * CELL;
    TA.rrect(ctx, x + inset, y + inset, CELL - inset * 2, CELL - inset * 2, 8);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function arrow(ctx, x0, y0, x1, y1, col, w) {
    var a = Math.atan2(y1 - y0, x1 - x0);
    ctx.strokeStyle = col; ctx.lineWidth = w || 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - Math.cos(a - 0.5) * 9, y1 - Math.sin(a - 0.5) * 9); ctx.moveTo(x1, y1); ctx.lineTo(x1 - Math.cos(a + 0.5) * 9, y1 - Math.sin(a + 0.5) * 9); ctx.stroke();
  }
  function badge(ctx, x, y, str, col, fg) {
    ctx.font = '900 13px ' + FONT;
    var w = Math.max(20, ctx.measureText(str).width + 10);
    TA.rrect(ctx, x - w / 2, y - 9, w, 18, 9); ctx.fillStyle = col; ctx.fill();
    TA.text(ctx, str, x, y + 0.5, 13, fg || '#14060c', 'center', '900');
  }
  function drawIntents(ctx) {
    var b = S.b, pv = preview(), pulse = 0.55 + Math.sin(S.t * 5) * 0.2;
    if (b.phase !== 'player') return;
    b.units.forEach(function (u) {
      if (!u.alive || u.side !== 'e' || !u.intent) return;
      var f = pv.foes[u.id], k = u.intentT == null ? 1 : u.intentT;
      if (!f) return;
      ctx.save(); ctx.globalAlpha = k;
      if (!f.it) {
        var T = b.byId(u.intent.tid);
        if (T && T.alive) {
          ctx.setLineDash([3, 6]);
          arrow(ctx, u.px, u.py, TA.lerp(u.px, T.px, 0.55), TA.lerp(u.py, T.py, 0.55), 'rgba(125,135,178,0.55)', 2);
          ctx.setLineDash([]);
        }
        ctx.restore();
        return;
      }
      var it = f.it, col = it.type === 'shot' ? ORG : RED, st = f.path[f.path.length - 1];
      var sx = cellX(st), sy = cellY(st);
      if (f.path.length > 1) {
        ctx.strokeStyle = rgba(KINDS[u.kind].col, 0.55); ctx.lineWidth = 2; ctx.setLineDash([2, 5]);
        ctx.beginPath(); ctx.moveTo(u.px, u.py);
        for (var i = 1; i < f.path.length; i++) ctx.lineTo(cellX(f.path[i]), cellY(f.path[i]));
        ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(sx, sy - 15); ctx.lineTo(sx + 15, sy); ctx.lineTo(sx, sy + 15); ctx.lineTo(sx - 15, sy); ctx.closePath();
        ctx.strokeStyle = rgba(KINDS[u.kind].col, 0.7); ctx.lineWidth = 1.8; ctx.stroke();
      }
      if (it.type === 'shot') {
        var hitI = it.tiles.indexOf(f.end);
        it.tiles.forEach(function (ti, j) { if (j <= hitI) tileRect(ctx, ti, rgba(ORG, j === hitI ? 0.18 + 0.2 * pulse : 0.08), null); });
        ctx.setLineDash([7, 6]); ctx.lineDashOffset = -S.t * 30;
        arrow(ctx, sx + it.dir[0] * 16, sy + it.dir[1] * 16, cellX(f.end) - it.dir[0] * 16, cellY(f.end) - it.dir[1] * 16, rgba(ORG, 0.95), 2.6);
        ctx.setLineDash([]);
        tileRect(ctx, f.end, null, rgba(ORG, 0.9), 2.2, 6);
      } else {
        it.tiles.forEach(function (ti) {
          tileRect(ctx, ti, rgba(col, 0.12 + 0.16 * pulse), rgba(col, 0.85), 2, 5);
          var cx = cellX(ti), cy = cellY(ti);
          ctx.strokeStyle = rgba(col, 0.7); ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(cx, cy, 27, 0, 6.283); ctx.stroke();
        });
        var t0 = it.tiles[0];
        arrow(ctx, sx + it.dir[0] * 16, sy + it.dir[1] * 16, cellX(t0) - it.dir[0] * 24, cellY(t0) - it.dir[1] * 24, rgba(col, 0.95), 3);
      }
      ctx.restore();
    });
    /* a tapped foe shows how far it can reach next turn */
    var iu = S.inspect >= 0 ? b.byId(S.inspect) : null;
    if (iu && iu.alive && iu.side === 'e') {
      var rc = b.reach(iu), zone = {};
      rc.tiles.forEach(function (ti) {
        zone[ti] = 1;
        if (iu.kind === 'archer') return;
        DIRS.forEach(function (d) { var nx = ti % N + d[0], ny = ((ti / N) | 0) + d[1]; if (inb(nx, ny) && !zone[ny * N + nx]) zone[ny * N + nx] = 2; });
      });
      Object.keys(zone).forEach(function (ti) { ti = +ti; if (b.grid[ti] !== WATER) tileRect(ctx, ti, rgba(KINDS[iu.kind].col, zone[ti] === 1 ? 0.16 : 0.07), rgba(KINDS[iu.kind].col, 0.35), 1, 6); });
    }
  }
  function drawSelection(ctx) {
    var b = S.b, u = selU();
    if (!u || b.phase !== 'player' || S.mode !== 'battle') return;
    var ri = reachInfo();
    if (ri) {
      ri.tiles.forEach(function (ti) {
        if (ti === u.y * N + u.x) return;
        var hov = ti === S.hover || (S.kbd && ti === S.cur);
        tileRect(ctx, ti, rgba(BLU, hov ? 0.36 : 0.2), rgba(BLU, hov ? 0.95 : 0.55), hov ? 2.4 : 1.4, 5);
        var dg = ri.danger[ti];
        if (dg) {
          var x = BX + (ti % N) * CELL, y = BY + ((ti / N) | 0) * CELL;
          ctx.beginPath(); ctx.moveTo(x + CELL - 5, y + 5); ctx.lineTo(x + CELL - 5, y + 25); ctx.lineTo(x + CELL - 25, y + 5); ctx.closePath();
          ctx.fillStyle = rgba(RED, 0.85); ctx.fill();
          TA.text(ctx, dg.died ? '!' : String(dg.dmg), x + CELL - 11, y + 12, 10, '#fff', 'center', '900');
        }
      });
    }
    /* ghost preview at the hovered / cursor tile */
    var gt = S.hover >= 0 ? S.hover : (S.kbd ? S.cur : -1);
    var fromX = u.x, fromY = u.y, ghost = false;
    if (ri && gt >= 0 && ri.tiles.indexOf(gt) >= 0 && gt !== u.y * N + u.x) { fromX = gt % N; fromY = (gt / N) | 0; ghost = true; token(ctx, u, cellX(gt), cellY(gt), 0.5, true); }
    S.selDraw = { u: u, fromX: fromX, fromY: fromY, ghost: ghost };
  }
  function drawTargets(ctx) {
    var sd = S.selDraw; S.selDraw = null;
    if (!sd) return;
    var u = sd.u, ghost = sd.ghost;
    var tg = targetsOf(u, sd.fromX, sd.fromY), pulse = 0.6 + Math.sin(S.t * 6) * 0.3;
    tg.forEach(function (o) {
      var t = o.t, x = cellX(t.y * N + t.x), y = cellY(t.y * N + t.x);
      ctx.save(); ctx.globalAlpha = ghost ? 0.6 : 1;
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6; if (ghost) ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(x, y, 30 + (ghost ? 0 : pulse * 2), 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      if (o.push != null) arrow(ctx, x + (cellX(o.push) - x) * 0.35, y + (cellY(o.push) - y) * 0.35, x + (cellX(o.push) - x) * 0.78, y + (cellY(o.push) - y) * 0.78, GRN, 3);
      badge(ctx, x, y - 34, o.ko ? (o.drown ? 'SPLASH' : 'KO') : '-' + o.dmg + (o.push != null && o.cancel ? ' STUN' : '') + (o.heavy ? ' HEAVY' : ''), o.ko ? GOLD : '#ffe7a8');
      ctx.restore();
    });
    /* selected ring */
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(u.px, u.py, 28 + Math.sin(S.t * 5) * 1.5, 0, 6.283); ctx.stroke();
  }
  function drawUnits(ctx) {
    var b = S.b, pv = b.phase === 'player' && S.mode === 'battle' ? preview().units : {};
    var list = b.units.slice().sort(function (a, c) { return a.py - c.py; }), late = [];
    list.forEach(function (u) {
      var shown = u.alive || u.pend;
      if (!shown && (u.deadT < 0 || u.deadT > 0.5)) return;
      var a = shown ? 1 : 1 - u.deadT / 0.5;
      if (u.spawnT > 0) a *= 1 - u.spawnT / 0.5;
      var dim = u.side === 'p' && u.acted && b.phase === 'player' ? 0.55 : 1;
      var x = u.px + u.lx, y = u.py + u.ly - (u.spawnT > 0 ? u.spawnT * 30 : 0);
      token(ctx, u, x, y, a * dim);
      if (!shown) return;
      var inc = pv[u.id];
      ctx.save(); ctx.globalAlpha = dim;
      hpBar(ctx, u, x, y + 27, inc ? inc.dmg : 0);
      ctx.restore();
      if (inc && inc.dmg) late.push([x + 20, y - 22, inc.died ? 'KO' : '-' + inc.dmg]);
      if (u.side === 'e' && u.stun && b.phase === 'player') {
        ctx.strokeStyle = GRN; ctx.lineWidth = 2;
        for (var z = 0; z < 3; z++) { var za = S.t * 3 + z * 2.094; ctx.beginPath(); ctx.arc(x + Math.cos(za) * 14, y - 30 + Math.sin(za) * 4, 2.5, 0, 6.283); ctx.stroke(); }
      }
      if (u.side === 'e' && u.intent && b.phase === 'player') {
        ctx.beginPath(); ctx.arc(x - 21, y - 20, 8, 0, 6.283); ctx.fillStyle = '#1a0b16'; ctx.fill(); ctx.strokeStyle = KINDS[u.kind].col; ctx.lineWidth = 1.5; ctx.stroke();
        TA.text(ctx, String(orderOf(u)), x - 21, y - 19.5, 10, '#fff', 'center', '900');
      }
      if (u.side === 'p' && u.acted && b.phase === 'player') {
        ctx.strokeStyle = rgba(TXT, 0.8); ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(x + 13, y - 18); ctx.lineTo(x + 17, y - 14); ctx.lineTo(x + 24, y - 23); ctx.stroke();
      }
    });
    late.forEach(function (l) { badge(ctx, l[0], l[1], l[2], RED, '#fff'); });
  }
  function orderOf(u) {
    var b = S.b, list = b.alive('e').filter(function (e) { return e.intent; }).sort(function (a, c) { return a.intent.ord - c.intent.ord; });
    return list.indexOf(u) + 1;
  }
  function drawFxLayer(ctx) {
    if (S.beam) {
      var bm = S.beam, k = bm.t / 0.32;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = C(k, 0, 1);
      ctx.strokeStyle = bm.col; ctx.lineWidth = 8 * k + 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bm.x0, bm.y0); ctx.lineTo(bm.x1, bm.y1); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bm.x0, bm.y0); ctx.lineTo(bm.x1, bm.y1); ctx.stroke();
      ctx.restore();
    }
    if (S.sweep) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = C(S.sweep.t / 0.35, 0, 1);
      S.sweep.tiles.forEach(function (ti) { tileRect(ctx, ti, rgba(RED, 0.45), '#fff', 2, 3); });
      ctx.restore();
    }
  }
  function drawSpawns(ctx) {
    S.b.spawns.forEach(function (s) {
      var i = s.y * N + s.x, x = cellX(i), y = cellY(i), p = 0.5 + Math.sin(S.t * 6) * 0.5;
      ctx.strokeStyle = rgba(KINDS[s.kind].col, 0.5 + p * 0.4); ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]); ctx.lineDashOffset = S.t * 20;
      ctx.beginPath(); ctx.arc(x, y, 18 + p * 6, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      TA.text(ctx, '!', x, y + 1, 20, KINDS[s.kind].col, 'center', '900');
      TA.text(ctx, KINDS[s.kind].name.toUpperCase(), x, y + 23, 9, rgba(KINDS[s.kind].col, 0.9), 'center', '800');
    });
  }
  function drawTopBar(g, ctx) {
    var b = S.b;
    TA.text(ctx, S.daily ? 'TODAY · BATTLE' : 'BATTLE', 16, 22, 11, DIM, 'left', '800');
    TA.text(ctx, S.daily ? S.level + '/' + DAILY_BATTLES : String(S.level), 16, 46, 26, GOLD, 'left', '900');
    var ph = b.result ? (b.result === 'win' ? 'VICTORY' : 'DEFEAT') : b.round === 0 ? 'GET READY' : b.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN';
    TA.text(ctx, ph, W / 2, 20, 13, b.phase === 'player' ? CY : PINK, 'center', '900');
    var warn = '', wcol = DIM;
    if (b.phase === 'player' && !b.result && S.mode === 'battle') {
      var pv = preview(), occ = b.at(3, 3);
      if (pv.flagFoe) { warn = b.flagE + 1 >= FLAG_HOLD ? 'FOES WILL TAKE THE FLAG!' : 'FOES WILL HOLD THE FLAG'; wcol = PINK; }
      else if (occ && occ.side === 'p') { warn = b.contested('p') ? 'FLAG CONTESTED' : 'END NOW: FLAG ' + (b.flagP + 1) + '/' + FLAG_HOLD; wcol = b.contested('p') ? GOLD : CY; }
    }
    if (warn) { ctx.save(); ctx.globalAlpha = 0.75 + Math.sin(S.t * 6) * 0.25; TA.text(ctx, warn, W / 2, 37, 10, wcol, 'center', '900'); ctx.restore(); }
    else if (b.round > 0) TA.text(ctx, 'ROUND ' + b.round + (b.round >= 15 ? ' OF ' + ROUND_LIMIT : ''), W / 2, 37, 10, b.round >= 15 ? GOLD : DIM, 'center', '800');
    /* flag meter */
    var fx = W / 2, fy = 60;
    for (var k = 0; k < FLAG_HOLD; k++) {
      var on = k < b.flagP;
      TA.rrect(ctx, fx - 22 - (FLAG_HOLD - k) * 16, fy - 5, 13, 10, 3); ctx.fillStyle = on ? CY : 'rgba(53,217,242,0.16)'; ctx.fill();
      var on2 = k < b.flagE;
      TA.rrect(ctx, fx + 22 + 3 + k * 16, fy - 5, 13, 10, 3); ctx.fillStyle = on2 ? PINK : 'rgba(244,114,182,0.16)'; ctx.fill();
    }
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx - 5, fy + 8); ctx.lineTo(fx - 5, fy - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx - 4, fy - 9); ctx.lineTo(fx + 8, fy - 5); ctx.lineTo(fx - 4, fy - 1); ctx.closePath(); ctx.fillStyle = GOLD; ctx.fill();
    TA.text(ctx, 'YOU', fx - 22 - FLAG_HOLD * 16 - 6, fy, 9, CY, 'right', '800');
    TA.text(ctx, 'FOES', fx + 22 + FLAG_HOLD * 16 + 9, fy, 9, PINK, 'left', '800');
    var foes = b.alive('e').length, more = b.reserve.length + b.spawns.length;
    TA.text(ctx, 'FOES', W - 16, 22, 11, DIM, 'right', '800');
    TA.text(ctx, String(foes) + (more ? ' +' + more : ''), W - 16, 46, 24, PINK, 'right', '900');
  }
  function drawPanel(g, ctx) {
    var b = S.b, pv = b.phase === 'player' ? preview().units : {}, sel = selU();
    ORDER.forEach(function (kind, i) {
      var u = b.units.filter(function (x) { return x.kind === kind; })[0], r = CARDS[i], k = KINDS[kind];
      var on = u && u.alive, isSel = sel === u;
      TA.rrect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fillStyle = isSel ? rgba(k.col, 0.18) : 'rgba(17,21,40,0.92)'; ctx.fill();
      ctx.strokeStyle = isSel ? GOLD : rgba(k.col, on ? 0.55 : 0.2); ctx.lineWidth = isSel ? 2.4 : 1.4; ctx.stroke();
      ctx.save(); ctx.globalAlpha = on ? 1 : 0.4;
      ctx.save(); ctx.translate(r.x + 22, r.y + 24); glyph(ctx, kind, 12, k.col); ctx.restore();
      TA.text(ctx, k.name, r.x + 40, r.y + 17, 14, '#fff', 'left', '800');
      var st = !on ? 'DOWN' : b.phase !== 'player' ? '' : u.acted ? 'DONE' : u.moved ? 'MOVED' : 'READY';
      TA.text(ctx, st, r.x + r.w - 10, r.y + 17, 10, st === 'READY' ? GRN : st === 'DOWN' ? RED : DIM, 'right', '900');
      if (u) {
        var inc = pv[u.id], hp = u.alive ? u.hp : 0;
        TA.text(ctx, 'HP ' + hp + '/' + u.max + (inc && inc.dmg ? '  → ' + Math.max(0, hp - inc.dmg) : ''), r.x + 40, r.y + 35, 11, inc && inc.dmg ? RED : TXT, 'left', '800');
        TA.text(ctx, 'MOVE ' + u.move + '  HIT ' + u.atk + (kind === 'striker' ? '  RNG ' + u.rmax : ''), r.x + 10, r.y + 55, 10, DIM, 'left', '800');
      }
      ctx.restore();
    });
    /* info line */
    var msg = S.hintT > 0 ? S.hint : infoLine();
    TA.text(ctx, msg, W / 2, 626, 12, S.hintT > 0 ? GOLD : TXT, 'center', '700');
    var pl = b.phase === 'player' && S.mode === 'battle' && !b.result;
    button(ctx, BTN.undo, 'UNDO', 'Z', BLU, pl && S.undo.length > 0, S.press === 'undo');
    button(ctx, BTN.wait, 'WAIT', 'W · unit done', DIM, pl && !!sel && b.canAct(sel), S.press === 'wait');
    var allDone = pl && !b.alive('p').some(function (u) { return !u.acted; });
    button(ctx, BTN.end, 'END TURN', 'E · foes strike', allDone ? GOLD : CY, pl, S.press === 'end', allDone ? 0.5 + Math.sin(S.t * 6) * 0.5 : 0);
  }
  function infoLine() {
    var b = S.b, u = selU();
    if (b.result) return b.result === 'win' ? 'Victory!' : 'Defeat.';
    if (b.round === 0) return 'Foes move first. Then it is your turn.';
    if (b.phase !== 'player') return 'Foes are acting…';
    if (!u) {
      if (!b.alive('p').some(function (x) { return !x.acted; })) return 'All units done. Tap END TURN.';
      return 'Tap a unit. Red marks show who each foe will hit.';
    }
    var k = KINDS[u.kind];
    if (u.acted) return k.name + ' is done this turn.';
    var tg = targetsOf(u).length;
    if (!u.moved) return k.name + ': tap a blue tile to move' + (tg ? ', or a gold-ringed foe to ' + (u.kind === 'guard' ? 'bash' : 'hit') : '') + '.';
    return tg ? 'Tap a gold-ringed foe to ' + (u.kind === 'guard' ? 'bash and shove it' : 'hit it') + ', or WAIT.' : 'Nothing in reach. WAIT, UNDO, or pick another unit.';
  }
  function button(ctx, r, label, sub, col, on, press, pulse) {
    var sc = press ? 0.96 : 1 + (pulse || 0) * 0.04;
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc);
    TA.rrect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 13);
    ctx.fillStyle = on ? rgba(col, press ? 0.32 : 0.16 + (pulse || 0) * 0.12) : 'rgba(30,34,56,0.7)'; ctx.fill();
    ctx.lineWidth = on ? 2 : 1.2; ctx.strokeStyle = on ? col : 'rgba(125,135,178,0.35)'; ctx.stroke();
    TA.text(ctx, label, 0, -7, 16, on ? '#fff' : DIM, 'center', '900');
    TA.text(ctx, sub, 0, 13, 10, on ? col : 'rgba(125,135,178,0.6)', 'center', '800');
    ctx.restore();
  }
  function drawPerk(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,8,16,0.82)'; ctx.fillRect(0, 0, W, H);
    TA.text(ctx, 'BATTLE ' + S.level + ' WON', W / 2, 170, 30, GRN, 'center', '900');
    TA.text(ctx, 'Pick an upgrade for the next battle', W / 2, 206, 15, TXT, 'center', '700');
    S.offers.forEach(function (p, i) {
      var r = PCARDS[i], on = S.pick === i;
      TA.rrect(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = on ? rgba(p.col, 0.2) : 'rgba(17,21,40,0.95)'; ctx.fill();
      ctx.strokeStyle = on ? p.col : rgba(p.col, 0.5); ctx.lineWidth = on ? 3 : 1.6; ctx.stroke();
      TA.text(ctx, String(i + 1), r.x + 30, r.y + r.h / 2, 26, p.col, 'center', '900');
      TA.text(ctx, p.name + (perkN(S.perks, p.id) ? '  (' + (perkN(S.perks, p.id) + 1) + ')' : ''), r.x + 62, r.y + 34, 19, '#fff', 'left', '900');
      TA.text(ctx, p.desc, r.x + 62, r.y + 62, 13, TXT, 'left', '700');
    });
    TA.text(ctx, 'Tap a card, or press 1, 2 or 3', W / 2, 600, 12, DIM, 'center', '700');
    ctx.restore();
  }
  function draw(g, ctx) {
    if (!S) return;
    drawBg(ctx);
    var img = boardImage();
    if (img) ctx.drawImage(img, BX, BY);
    for (var i = 0; i < N * N; i++) if (S.b.grid[i] === WATER) drawWater(ctx, i);
    ctx.strokeStyle = 'rgba(53,217,242,0.25)'; ctx.lineWidth = 1.5;
    TA.rrect(ctx, BX - 4, BY - 4, N * CELL + 8, N * CELL + 8, 14); ctx.stroke();
    drawFlag(ctx);
    drawSpawns(ctx);
    drawIntents(ctx);
    drawSelection(ctx);
    drawUnits(ctx);
    drawTargets(ctx);
    drawFxLayer(ctx);
    if (S.kbd && S.mode === 'battle') {
      var cx = BX + (S.cur % N) * CELL, cy = BY + ((S.cur / N) | 0) * CELL;
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      TA.rrect(ctx, cx + 1, cy + 1, CELL - 2, CELL - 2, 10); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawTopBar(g, ctx);
    drawPanel(g, ctx);
    if (S.mode === 'perk') drawPerk(ctx);
    if (S.bannerT > 0 && g.state() === 'play' && S.bannerSlim) {
      var ks = S.bannerT, as = C(ks / 0.25, 0, 1) * C((1.0 - ks) / 0.12 + 0.2, 0, 1);
      ctx.save(); ctx.globalAlpha = as;
      ctx.font = '900 16px ' + FONT;
      var bw = ctx.measureText(S.banner + (S.bannerSub ? '  ·  ' + S.bannerSub : '')).width + 40;
      TA.rrect(ctx, W / 2 - bw / 2, BY + 8, bw, 32, 16); ctx.fillStyle = 'rgba(6,8,16,0.88)'; ctx.fill();
      ctx.strokeStyle = S.bannerCol; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, S.banner + (S.bannerSub ? '  ·  ' + S.bannerSub : ''), W / 2, BY + 24.5, 16, S.bannerCol, 'center', '900');
      ctx.restore();
    } else if (S.bannerT > 0 && g.state() === 'play') {
      var k = S.bannerT, a = C(k / 0.3, 0, 1) * C((2.2 - k) / 0.2 + 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(6,8,16,0.7)'; ctx.fillRect(0, BY + 170, W, 104);
      ctx.fillStyle = rgba(S.bannerCol, 0.8); ctx.fillRect(0, BY + 170, W, 2); ctx.fillRect(0, BY + 272, W, 2);
      TA.text(ctx, S.banner, W / 2, BY + 210, 34, S.bannerCol, 'center', '900');
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, BY + 245, 14, TXT, 'center', '700');
      ctx.restore();
    }
  }

  /* ---------- input ---------- */
  function inR(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function cellAt(x, y) {
    var cx = Math.floor((x - BX) / CELL), cy = Math.floor((y - BY) / CELL);
    return inb(cx, cy) ? cy * N + cx : -1;
  }
  function pointerDown(g, p) {
    if (S.mode === 'perk') { for (var i = 0; i < 3; i++) if (inR(PCARDS[i], p.x, p.y)) { S.pick = i; pickPerk(g, i); return; } return; }
    var ci = cellAt(p.x, p.y);
    if (ci >= 0) { S.kbd = false; tapCell(g, ci); return; }
    for (var j = 0; j < 3; j++) if (inR(CARDS[j], p.x, p.y)) {
      if (busy()) return;
      var u = S.b.units.filter(function (x) { return x.kind === ORDER[j] && x.alive; })[0];
      if (u) { select(g, u); if (u.acted) hint(KINDS[u.kind].name + ' is done this turn.'); }
      return;
    }
    if (inR(BTN.undo, p.x, p.y)) { S.press = 'undo'; doUndo(g); }
    else if (inR(BTN.wait, p.x, p.y)) { S.press = 'wait'; doWait(g); }
    else if (inR(BTN.end, p.x, p.y)) { S.press = 'end'; doEnd(g); }
  }
  function key(g, k) {
    if (S.mode === 'perk') {
      if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') pickPerk(g, +k.slice(5) - 1);
      else if (k === 'ArrowUp' || k === 'KeyW') { S.pick = (S.pick + 2) % 3; g.sfx('blip'); }
      else if (k === 'ArrowDown' || k === 'KeyS') { S.pick = (S.pick + 1) % 3; g.sfx('blip'); }
      else if (k === 'Space' || k === 'Enter') pickPerk(g, S.pick);
      return;
    }
    var mv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
    if (mv) {
      S.kbd = true; S.hover = -1;
      var x = C(S.cur % N + mv[0], 0, N - 1), y = C(((S.cur / N) | 0) + mv[1], 0, N - 1);
      S.cur = y * N + x; g.sfx('tick');
      return;
    }
    if (busy()) return;
    if (k === 'Space' || k === 'Enter') { S.kbd = true; tapCell(g, S.cur); }
    else if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') {
      var u = S.b.units.filter(function (x2) { return x2.kind === ORDER[+k.slice(5) - 1] && x2.alive; })[0];
      if (u) select(g, u);
    } else if (k === 'KeyQ' || k === 'Tab') { var n = nextReady(); if (n) select(g, n); }
    else if (k === 'KeyW') doWait(g);
    else if (k === 'KeyE') doEnd(g);
    else if (k === 'KeyZ' || k === 'KeyU' || k === 'Backspace') doUndo(g);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__tileTactics = {
      S: function () { return S; },
      Battle: Battle, KINDS: KINDS, PERKS: PERKS, pStats: pStats, squadFor: squadFor, genMap: genMap, validMap: validMap,
      N: N, FLAG: FLAG, FLAG_HOLD: FLAG_HOLD, ROUND_LIMIT: ROUND_LIMIT, DAILY_BATTLES: DAILY_BATTLES, DAILY_LEVELS: DAILY_LEVELS, TILE: { FLOOR: FLOOR, COVER: COVER, WATER: WATER },
      geo: { BX: BX, BY: BY, CELL: CELL, CARDS: CARDS, BTN: BTN, PCARDS: PCARDS, cellX: cellX, cellY: cellY },
      api: {
        move: function (id, ti) { var u = S.b.byId(id); return doMove(TA.current, u, ti); },
        attack: function (id, tid) { return doAttack(TA.current, S.b.byId(id), S.b.byId(tid)); },
        wait: function (id) { select(TA.current, S.b.byId(id), true); doWait(TA.current); },
        end: function () { doEnd(TA.current); }, pick: function (i) { pickPerk(TA.current, i); }, busy: busy,
        jump: function (lv) { S.level = lv; startBattle(TA.current, false); }
      }
    };
  }

  TA.run({
    slug: 'tile-tactics', width: W, height: H, maxScale: 1.25,
    coach: false,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A ladder of battles. Squads grow tougher; pick an upgrade after every win.' },
      { id: 'daily', label: "Today's run", hint: 'Three seeded battles that get tougher: the same maps and squads for everyone today.' }
    ],
    seedSalt: 73,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { animate(g, dt); },
    onMode: function (g) { newRun(g); },
    down: pointerDown,
    move: function (g, p, dx, dy, e) {
      if (!S || (e && e.pointerType && e.pointerType !== 'mouse')) return;
      S.hover = S.mode === 'battle' ? cellAt(p.x, p.y) : -1;
      if (S.mode === 'perk') for (var i = 0; i < 3; i++) if (inR(PCARDS[i], p.x, p.y)) S.pick = i;
    },
    up: function () { S.press = null; },
    key: key
  });
})();
