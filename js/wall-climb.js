/* Gecko Spire — a vertical auto-run climber for a phone held upright.
   A little neon gecko runs on its own and turns at walls. Tap to jump, tap
   again while it clings to a wall to kick off it, and climb a tower of
   hand-built sections while the glowing tide rises from below. Eight stages,
   each with a checkpoint flag and one new thing (wall kicks, thorns, ash
   ledges, springs, lifts, updrafts), lead to the summit; above it the towers
   go on for score. Coyote time and a jump buffer keep it fair, and every
   section is proven passable by a search over tap timings (see testenv).
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, T = 40, COLS = 10;
  var STEP = 1 / 60;
  var HW = 11, PH = 26;                       // gecko hit box: 22 x 26, x = centre, y = feet
  var RUN = 165, G = 1800, JV = 600, WJV = 610, SLIDE = 100, MAXF = 760;
  var COY = 0.1, BUF = 0.15, WCOY = 0.11;
  var SPRING = 930, WUP = 1250, WMAX = 330;
  var CRUMBLE_T = 0.55, CRUMBLE_BACK = 2.6;
  var SEC = 12, PER_STAGE = 3, STAGE_ROWS = SEC * PER_STAGE, FINAL = 8;
  var MAX_HEARTS = 3, GEMS_FOR_HEART = 10;
  var TGAP = 330;                              // the tide hurries to stay this close below (>= the 300 px the proofs assume)
  var cl = TA.clamp;

  /* ---------- the tower: hand-built 12-row sections ----------
     Rows are written top first; row 0 of every section (a full ledge, or the
     checkpoint flag row at a stage start) is added by the builder.
     #  stone           -  ledge (land on it from above, jump up through it)
     ^  thorns          v  hanging thorns        c  ash ledge (crumbles)
     s  spring          w  updraft               *  gem
     h  a lift that slides along its row (3 wide)
     V  a lift that rises and falls (2 wide, the cells it travels through) */
  var SECTIONS = {
    /* stage 1: jumping */
    j0: ['#........#', '#..------#', '#........#', '#------..#', '#....*...#', '#..------#', '#........#', '#------..#', '#........#', '#..------#', '#........#'],
    j1: ['#........#', '#-----...#', '#........#', '#...--.--#', '#........#', '#--...---#', '#...*....#', '#...--...#', '#........#', '#---..---#', '#........#'],
    j2: ['#........#', '#.------.#', '#........#', '#-..--..-#', '#*......*#', '#..----..#', '#........#', '#--....--#', '#........#', '#...--...#', '#........#'],
    j3: ['#........#', '#----....#', '#......*.#', '#.....---#', '#........#', '#----....#', '#........#', '#....----#', '#.*......#', '#---.....#', '#........#'],
    /* stage 2: wall kicks */
    w0: ['#........#', '#..------#', '#........#', '#------..#', '#.....#..#', '#.....#..#', '#.....#*.#', '#.....#..#', '#.....#..#', '#.....#..#', '#.....#..#'],
    w1: ['#........#', '#------..#', '#..#.....#', '#..#.....#', '#..#..*..#', '#..#.---.#', '#..#.....#', '#..#---..#', '#..#.....#', '#..#..--.#', '#..#.....#'],
    w2: ['#........#', '#...-----#', '#..#.....#', '#..#.....#', '#..#.....#', '#.......*#', '#-----#..#', '#.....#..#', '#.....#..#', '#.....#..#', '#.....#..#'],
    w3: ['#........#', '#.------.#', '#........#', '#--#..#--#', '#..#..#..#', '#..#..#..#', '#..#*.#..#', '#..#..#..#', '#..#..#..#', '#..#..#..#', '#..#..#..#'],
    /* stage 3: thorns */
    t0: ['#........#', '#..------#', '#........#', '#------..#', '#........#', '#..---^--#', '#........#', '#-----...#', '#........#', '#...---..#', '#........#'],
    t1: ['#........#', '#.....---#', '#........#', '#--^--...#', '#.....*..#', '#...---^-#', '#........#', '#-^---...#', '#........#', '#....--..#', '#........#'],
    t2: ['#........#', '#--------#', '#........#', '#..#..#..#', '#..#^^#..#', '#..#..#..#', '#..#..#..#', '#.*#..#..#', '#..#..#..#', '#..#..#..#', '#..#..#..#'],
    t3: ['#........#', '#----.---#', '#........#', '#..v.....#', '#.---^--.#', '#........#', '#^----...#', '#........#', '#...---^-#', '#........#', '#........#'],
    /* stage 4: ash ledges */
    c0: ['#........#', '#..------#', '#........#', '#cccc....#', '#........#', '#....----#', '#........#', '#----....#', '#........#', '#...cccc.#', '#........#'],
    c1: ['#........#', '#------..#', '#........#', '#....cccc#', '#........#', '#cccc....#', '#...*....#', '#...cccc.#', '#........#', '#cc....cc#', '#........#'],
    c2: ['#........#', '#.cccccc.#', '#........#', '#cc#..#cc#', '#..#..#..#', '#..#*.#..#', '#..#..#..#', '#..#cc#..#', '#..#..#..#', '#..#..#..#', '#..#..#..#'],
    c3: ['#........#', '#---ccc..#', '#........#', '#.....cc-#', '#........#', '#-cc.....#', '#....^...#', '#...cccc.#', '#........#', '#.cc..cc.#', '#........#'],
    /* stage 5: springs */
    p0: ['#........#', '#........#', '#.*......#', '#........#', '#......s.#', '#------..#', '#........#', '#........#', '#........#', '#........#', '#..s.....#'],
    p1: ['#........#', '#...-----#', '#........#', '#........#', '#........#', '#........#', '#--s.....#', '#........#', '#.....*..#', '#........#', '#.....s..#'],
    p2: ['#........#', '#------..#', '#........#', '#.....*..#', '#.......s#', '#.......-#', '#........#', '#........#', '#--.....s#', '#........#', '#...---..#'],
    p3: ['#........#', '#..------#', '#........#', '#........#', '#...^^...#', '#--s..s--#', '#........#', '#........#', '#........#', '#...ss...#', '#........#'],
    /* stage 6: lifts */
    m0: ['#..------#', '#........#', '#..------#', '#VV#.....#', '#VV#.....#', '#VV#..*..#', '#VV#.....#', '#VV#.---.#', '#VV#.....#', '#VV#..--.#', '#VV#.....#'],
    m1: ['#........#', '#.....---#', '#........#', '#hhhhhhhh#', '#........#', '#--......#', '#........#', '#...---..#', '#........#', '#---.....#', '#........#'],
    m2: ['#........#', '#---.....#', '#........#', '#hhhhhhhh#', '#........#', '#.....VV.#', '#.....VV.#', '#.....VV.#', '#..*..VV.#', '#.....VV.#', '#........#'],
    m3: ['#........#', '#------..#', '#........#', '#..#VV#..#', '#..#VV#..#', '#..#VV#..#', '#..#VV#..#', '#..#VV#..#', '#..#VV#..#', '#*.#VV#..#', '#..#..#..#'],
    /* stage 7: updrafts */
    u0: ['#........#', '#.-----..#', '#........#', '#.....www#', '#.....www#', '#.....www#', '#.....www#', '#.....www#', '#.....www#', '#.....www#', '#.....www#'],
    u1: ['#........#', '#----....#', '#........#', '#www.....#', '#www.....#', '#www..*..#', '#www.....#', '#www.---.#', '#www.....#', '#---.....#', '#........#'],
    u2: ['#........#', '#------..#', '#..wwww..#', '#..wwww..#', '#..wwww..#', '#..wwww..#', '#..wwww..#', '#..wwww..#', '#--wwww--#', '#........#', '#...--...#'],
    u3: ['#........#', '#..-----.#', '#........#', '#..#ww#..#', '#..#ww#..#', '#..#ww#..#', '#.*#ww#..#', '#..#ww#..#', '#..#ww#..#', '#..#ww#..#', '#........#'],
    /* stage 8: everything */
    x0: ['#........#', '#.------.#', '#........#', '#cc#..#cc#', '#..#..#..#', '#..#..#..#', '#..#ss#..#', '#..#..#..#', '#..#..#..#', '#......^.#', '#........#'],
    x1: ['#........#', '#.....---#', '#........#', '#hhhhhh..#', '#........#', '#^--s....#', '#........#', '#..--.www#', '#.....www#', '#cc...www#', '#........#'],
    x2: ['#........#', '#...-----#', '#..#.....#', '#..#..*..#', '#..#.----#', '#..#.....#', '#..#.....#', '#..#cc...#', '#..#.....#', '#..#..^..#', '#..#.....#'],
    x3: ['#........#', '#-----...#', '#........#', '#..v..v..#', '#.ccc.--.#', '#........#', '#--s...^-#', '#........#', '#........#', '#....s...#', '#........#']
  };
  var STAGES = [
    { name: 'Lantern Steps', pool: ['j0', 'j1', 'j2', 'j3'], n: 2, speed: 15, intro: 'jump', a: '#35D9F2', b: '#4D8DFF', sky: ['#0a1030', '#060812'] },
    { name: 'Twin Chimneys', pool: ['w0', 'w1', 'w2', 'w3'], speed: 18, intro: 'wall', a: '#8B5CF6', b: '#35D9F2', sky: ['#160c36', '#07060f'] },
    { name: 'Thorn Ledges', pool: ['t0', 't1', 't2', 't3'], speed: 21, intro: 'spike', a: '#4D8DFF', b: '#F472B6', sky: ['#2a0b2a', '#0b0610'] },
    { name: 'Ash Bridges', pool: ['c0', 'c1', 'c2', 'c3'], speed: 23, intro: 'crumble', a: '#35D9F2', b: '#FFD166', sky: ['#2a160a', '#0d0806'] },
    { name: 'Spring Garden', pool: ['p0', 'p1', 'p2', 'p3'], speed: 25, intro: 'spring', a: '#8B5CF6', b: '#A3E635', sky: ['#0b2416', '#050c08'] },
    { name: 'Clockwork Lifts', pool: ['m0', 'm1', 'm2', 'm3'], speed: 27, intro: 'lift', a: '#35D9F2', b: '#FFD166', sky: ['#0a1838', '#05080f'] },
    { name: 'Updraft Hall', pool: ['u0', 'u1', 'u2', 'u3'], speed: 29, intro: 'wind', a: '#8B5CF6', b: '#35D9F2', sky: ['#062631', '#040a0d'] },
    { name: 'Storm Crown', pool: ['x0', 'x1', 'x2', 'x3'], speed: 31, intro: null, a: '#C4B5FD', b: '#FFD166', sky: ['#1d1236', '#08060f'] }
  ];
  /* m2 is left out: its long lift wait is proven only at its own stage's tide speed */
  var ENDLESS_POOL = ['w1', 'w2', 'w3', 't1', 't2', 't3', 'c1', 'c2', 'c3', 'p1', 'p2', 'p3', 'm1', 'm3', 'u1', 'u2', 'u3', 'x0', 'x1', 'x2', 'x3'];
  function stageInfo(k) {
    if (k < FINAL) return STAGES[k];
    var j = k - FINAL + 1, c = STAGES[k % FINAL];
    return { name: 'Sky Tower ' + j, pool: null, speed: Math.min(46, 32 + 2 * j), intro: null, a: c.a, b: c.b, sky: c.sky, beyond: j };
  }

  /* ---------- building the tower ---------- */
  function mirrorRow(s) { return s.split('').reverse().join(''); }
  function Level(seed) {
    this.rng = TA.rng(seed);
    this.rows = [];          // bottom up, strings of 10
    this.movers = [];
    this.stages = [];
    this.secs = [];          // {id, base}
  }
  Level.prototype.tile = function (c, r) {
    if (c < 0 || c >= COLS || r < 0) return '#';
    var row = this.rows[r];
    return row ? row.charAt(c) : '.';
  };
  Level.prototype.addSection = function (id, first, mirror) {
    var src = SECTIONS[id], base = this.rows.length, rows = [first ? '#========#' : '#--------#'];
    for (var i = src.length - 1; i >= 0; i--) rows.push(mirror ? mirrorRow(src[i]) : src[i]);
    // lifts: group connected cells of h / V
    var seen = {}, r, c;
    for (r = 0; r < rows.length; r++) for (c = 0; c < COLS; c++) {
      var ch = rows[r].charAt(c);
      if ((ch !== 'h' && ch !== 'V') || seen[r * COLS + c]) continue;
      var q = [[r, c]], cells = [], rmin = r, rmax = r, cmin = c, cmax = c;
      seen[r * COLS + c] = 1;
      while (q.length) {
        var cur = q.pop(); cells.push(cur);
        rmin = Math.min(rmin, cur[0]); rmax = Math.max(rmax, cur[0]); cmin = Math.min(cmin, cur[1]); cmax = Math.max(cmax, cur[1]);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var rr = cur[0] + d[0], cc = cur[1] + d[1];
          if (rr < 0 || rr >= rows.length || cc < 0 || cc >= COLS || seen[rr * COLS + cc]) return;
          if (rows[rr].charAt(cc) !== ch) return;
          seen[rr * COLS + cc] = 1; q.push([rr, cc]);
        });
      }
      var m;
      if (ch === 'h') m = { w: 3, c0: cmin, c1: cmax - 2, r0: base + rmin, r1: base + rmin };
      else m = { w: cmax - cmin + 1, c0: cmin, c1: cmin, r0: base + rmin, r1: base + rmax };
      var dist = Math.abs(m.c1 - m.c0) + Math.abs(m.r1 - m.r0);
      m.period = Math.max(2.4, dist * T * 2 / 66);
      m.ph = (this.movers.length % 3) * 2.1;
      this.movers.push(m);
      cells.forEach(function (cc) { rows[cc[0]] = rows[cc[0]].substr(0, cc[1]) + '.' + rows[cc[0]].substr(cc[1] + 1); });
    }
    for (i = 0; i < rows.length; i++) this.rows.push(rows[i]);
    this.secs.push({ id: id, base: base, mirror: mirror });
  };
  Level.prototype.addStage = function () {
    var k = this.stages.length, info = stageInfo(k), rng = this.rng, ids;
    if (info.pool) {
      var rest = info.pool.slice(1);
      for (var i = rest.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
      ids = [info.pool[0]].concat(rest.slice(0, (info.n || PER_STAGE) - 1));
    } else {
      ids = [];
      while (ids.length < PER_STAGE) { var id = ENDLESS_POOL[Math.floor(rng() * ENDLESS_POOL.length)]; if (ids.indexOf(id) < 0) ids.push(id); }
    }
    var base = this.rows.length;
    for (var s = 0; s < ids.length; s++) this.addSection(ids[s], s === 0, k > 0 && rng() < 0.5);
    this.stages.push({ k: k, base: base, top: this.rows.length, info: info, ids: ids });
  };
  Level.prototype.ensure = function (row) { while (this.rows.length < row + 24) this.addStage(); };
  Level.prototype.stageAtRow = function (r) {
    for (var i = this.stages.length - 1; i >= 0; i--) if (r >= this.stages[i].base) return i;
    return 0;
  };

  function moverPos(m, t, out) {
    var u = 0.5 - 0.5 * Math.cos(6.283185307 * t / m.period + m.ph);
    out.x = (m.c0 + (m.c1 - m.c0) * u) * T;
    out.y = -(m.r0 + (m.r1 - m.r0) * u) * T;
    return out;
  }

  /* ---------- the one physics step (game, ghost tests and the solver share it) ----------
     p: {x, y, vy, dir, gr, wall, lw, coy, wcoy, buf, plat}
     cr: crumble state {key: {t, gone}}; t: world time at the end of this step. */
  var MA = { x: 0, y: 0 }, MB = { x: 0, y: 0 };
  function solid(L, c, r) { return L.tile(c, r) === '#'; }
  function boxSolid(L, x, y) {
    var c0 = Math.floor((x - HW) / T + 1e-6), c1 = Math.floor((x + HW) / T - 1e-6);
    var h0 = -y, r0 = Math.floor(h0 / T + 1e-6), r1 = Math.floor((h0 + PH) / T - 1e-6);
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) if (solid(L, c, r)) return true;
    return false;
  }
  function crumbleUp(cr, key) { var o = cr[key]; return !(o && o.gone > 0); }
  function newPlayer(x, y, dir) {
    return { x: x, y: y, vy: 0, dir: dir || 1, gr: true, wall: 0, lw: 0, coy: 0, wcoy: 0, buf: 0, plat: -1, dead: 0 };
  }
  function clonePlayer(p) {
    return { x: p.x, y: p.y, vy: p.vy, dir: p.dir, gr: p.gr, wall: p.wall, lw: p.lw, coy: p.coy, wcoy: p.wcoy, buf: p.buf, plat: p.plat, dead: p.dead };
  }
  function stepCrumbles(cr, dt, L, p) {
    for (var k in cr) {
      var o = cr[k];
      if (o.gone > 0) {
        o.gone -= dt;
        if (o.gone <= 0) {
          // come back only when the gecko is not inside it
          var r = Math.floor(k / COLS), c = k % COLS, sy = -r * T;
          if (Math.abs(p.x - (c + 0.5) * T) < HW + T / 2 && p.y > sy - PH - 2 && p.y < sy + 14) o.gone = 0.05;
          else delete cr[k];
        }
      } else if (o.t > 0) {
        o.t -= dt;
        if (o.t <= 0) { o.t = 0; o.gone = CRUMBLE_BACK; o.fell = 1; }
      }
    }
  }
  function step(p, L, cr, t, ev) {
    var dt = STEP, i;
    if (p.buf > 0) p.buf -= dt;
    if (p.coy > 0) p.coy -= dt;
    if (p.wcoy > 0) p.wcoy -= dt;
    stepCrumbles(cr, dt, L, p);
    // ride a lift
    if (p.plat >= 0) {
      var mv = L.movers[p.plat];
      moverPos(mv, t - dt, MA); moverPos(mv, t, MB);
      p.x += MB.x - MA.x; p.y += MB.y - MA.y;
      if (boxSolid(L, p.x, p.y)) { p.x -= MB.x - MA.x; }
    }
    // jump / wall kick
    if (p.buf > 0) {
      if (p.gr || p.coy > 0) {
        p.vy = -JV; p.gr = false; p.coy = 0; p.buf = 0; p.plat = -1;
        if (ev) ev.push('jump');
      } else if (p.wall || p.wcoy > 0) {
        var wd = p.wall || p.lw;
        p.dir = -wd; p.vy = -WJV; p.wall = 0; p.wcoy = 0; p.buf = 0;
        if (ev) ev.push('kick');
      }
    }
    // gravity, updrafts, wall slide
    p.vy += G * dt;
    var wc = Math.floor(p.x / T), wr = Math.floor((-p.y + PH / 2) / T);
    if (L.tile(wc, wr) === 'w') { p.vy -= (G + WUP) * dt; if (p.vy < -WMAX) p.vy = -WMAX; p.inWind = 1; } else p.inWind = 0;
    if (p.wall && p.vy > SLIDE) p.vy = Math.max(SLIDE, p.vy - 2600 * dt);
    if (p.vy > MAXF) p.vy = MAXF;
    // horizontal
    if (p.wall) {
      if (!boxSolid(L, p.x + p.wall * 1.5, p.y)) { p.lw = p.wall; p.wall = 0; p.wcoy = WCOY; }
    }
    if (!p.wall) {
      p.x += p.dir * RUN * dt;
      if (boxSolid(L, p.x, p.y)) {
        if (p.dir > 0) p.x = Math.floor((p.x + HW) / T - 1e-6) * T - HW - 0.001;
        else p.x = (Math.floor((p.x - HW) / T + 1e-6) + 1) * T + HW + 0.001;
        if (p.gr) { p.dir = -p.dir; if (ev) ev.push('turn'); }
        else { p.wall = p.dir; p.lw = p.dir; if (ev) ev.push('cling'); }
      }
    }
    // vertical
    var wasGr = p.gr, prevH = -p.y;
    p.gr = false;
    var onPlat = -1;
    p.y += p.vy * dt;
    var h0 = -p.y;
    var c0 = Math.floor((p.x - HW) / T + 1e-6), c1 = Math.floor((p.x + HW) / T - 1e-6);
    if (p.vy < 0) {
      var rh = Math.floor((h0 + PH) / T - 1e-6);
      for (i = c0; i <= c1; i++) if (solid(L, i, rh)) { p.y = -(rh * T - PH); p.vy = 0; if (ev) ev.push('bonk'); break; }
    } else {
      var landed = false, spring = false;
      var rs = Math.floor(h0 / T + 1e-6);
      for (i = c0; i <= c1; i++) if (solid(L, i, rs)) { p.y = -(rs + 1) * T; landed = true; break; }
      if (!landed) {
        var rTop = Math.floor(prevH / T + 1e-6), rBot = Math.ceil(h0 / T - 1e-6);
        for (var r = rTop; r >= rBot && !landed; r--) {
          var sy = r * T;
          if (prevH < sy - 0.01 || h0 > sy) continue;
          for (i = c0; i <= c1; i++) {
            var ch = L.tile(i, r);
            if (ch === '-' || ch === '=' || ch === '^' || (ch === 'c' && crumbleUp(cr, r * COLS + i))) {
              p.y = -sy; landed = true;
              if (ch === 'c') { var key = r * COLS + i; if (!cr[key]) { cr[key] = { t: CRUMBLE_T, gone: 0 }; if (ev) ev.push('crack'); } }
            } else if (ch === 's' && Math.abs(p.x - (i + 0.5) * T) < HW + 12) { p.y = -sy; landed = true; spring = true; }
          }
        }
      }
      if (!landed && L.movers.length) {
        for (i = 0; i < L.movers.length; i++) {
          var m = L.movers[i];
          if (Math.abs(m.r0 * T + p.y) > 520 && Math.abs(m.r1 * T + p.y) > 520) continue;
          moverPos(m, t, MB); moverPos(m, t - dt, MA);
          var msy = -MB.y, psy = -MA.y;
          if (p.x + HW <= MB.x + 2 || p.x - HW >= MB.x + m.w * T - 2) continue;
          if (prevH >= Math.min(psy, msy) - 0.6 && h0 <= msy) { p.y = -msy; landed = true; onPlat = i; break; }
        }
      }
      if (landed) {
        if (spring) {
          p.vy = -SPRING; p.wall = 0; p.coy = 0; p.plat = -1;
          if (ev) ev.push('spring');
        } else {
          if (!wasGr && ev) ev.push('land');
          p.vy = 0; p.gr = true; p.wall = 0; p.wcoy = 0;
        }
      }
    }
    p.plat = p.gr ? onPlat : -1;
    if (wasGr && !p.gr && p.vy >= 0) p.coy = COY;
    // thorns
    var hx0 = p.x - HW + 3, hx1 = p.x + HW - 3, hy0 = p.y - PH + 3, hy1 = p.y - 1;
    var r0 = Math.floor(-hy1 / T + 1e-6), r1 = Math.floor(-hy0 / T - 1e-6);
    for (var rr = r0; rr <= r1; rr++) for (i = c0; i <= c1; i++) {
      var tc = L.tile(i, rr);
      if (tc !== '^' && tc !== 'v') continue;
      var ax0 = i * T + 6, ax1 = i * T + T - 6, ay0, ay1;
      if (tc === '^') { ay1 = -rr * T + 1; ay0 = ay1 - 17; } else { ay0 = -(rr + 1) * T; ay1 = ay0 + 16; }
      if (hx1 > ax0 && hx0 < ax1 && hy1 > ay0 && hy0 < ay1) { p.dead = 1; if (ev) ev.push('thorn'); return; }
    }
  }

  /* ---------- exported for tests ---------- */
  var API = {
    SECTIONS: SECTIONS, STAGES: STAGES, ENDLESS_POOL: ENDLESS_POOL, Level: Level, step: step, newPlayer: newPlayer, clonePlayer: clonePlayer,
    moverPos: moverPos, stageInfo: stageInfo,
    K: { W: W, H: H, T: T, COLS: COLS, STEP: STEP, HW: HW, PH: PH, RUN: RUN, G: G, JV: JV, WJV: WJV, BUF: BUF, COY: COY, SEC: SEC, STAGE_ROWS: STAGE_ROWS, FINAL: FINAL, TGAP: TGAP }
  };
  if (/[?&]debug\b/.test(location.search) || window.__wallClimbNode) window.__wallClimb = API;
  if (window.__wallClimbNode) return;
  /* ================= the game ================= */
  var C = cl, PI2 = 6.283185307;
  var INTRO = {
    jump: { title: 'TAP TO JUMP', text: 'Your gecko runs by itself and turns at walls.', col: '#35D9F2' },
    wall: { title: 'NEW · WALL KICKS', text: 'Jump into a wall, then tap again to kick off it.', col: '#8B5CF6' },
    spike: { title: 'NEW · THORNS', text: 'Pink thorns hurt. Jump over them or wait a lap.', col: '#F472B6' },
    crumble: { title: 'NEW · ASH LEDGES', text: 'They crack under you. Jump before they fall!', col: '#FFD166' },
    spring: { title: 'NEW · SPRINGS', text: 'Land on one to fly up six rows.', col: '#A3E635' },
    lift: { title: 'NEW · LIFTS', text: 'Ride the moving platforms. Time your jump.', col: '#4D8DFF' },
    wind: { title: 'NEW · UPDRAFTS', text: 'Rising air carries you up. Steer by turning.', col: '#35D9F2' },
    crown: { title: 'FINAL STAGE', text: 'Everything at once. The summit is above!', col: '#FFD166' }
  };
  var TIPS = {
    tide: 'Tip: the tide only rises. Keep climbing and tap early near walls.',
    thorn: 'Tip: thorns sit on pink ledges. Jump just before you reach them.'
  };
  var S = null, clock = 0;
  function hexA(h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function mix(h1, h2, t) {
    var a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
    var r = Math.round((a >> 16) + ((b >> 16) - (a >> 16)) * t), gg = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t), bb = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
    return 'rgb(' + r + ',' + gg + ',' + bb + ')';
  }
  function isTouch() { try { return window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }

  /* the kit draws effects in screen space; the game speaks in world space, and
     every frame the effects are carried along with the camera */
  var FXW = null;
  function wfx(g) {
    if (FXW && FXW.fx === g.fx) return FXW;
    var f = g.fx;
    FXW = {
      fx: f,
      burst: function (x, y, c, n, sp, sz, l) { f.burst(x, y - S.camY, c, n, sp, sz, l); },
      spray: function (x, y, c, n, a, s2, sp, gr) { f.spray(x, y - S.camY, c, n, a, s2, sp, gr); },
      ring: function (x, y, c, r, l) { f.ring(x, y - S.camY, c, r, l); },
      text: function (x, y, s3, c, sz) { f.text(C(x, 90, W - 90), y - S.camY, s3, c, sz); },
      shake: function (m, t) { f.shake(m, t); }, flash: function (c, a) { f.flash(c, a); }, hitstop: function (s4) { f.hitstop(s4); }
    };
    return FXW;
  }
  function carryFx(g, dy) {
    if (!dy) return;
    var f = g.fx, i;
    for (i = 0; i < f.parts.length; i++) f.parts[i].y -= dy;
    for (i = 0; i < f.texts.length; i++) f.texts[i].y -= dy;
    for (i = 0; i < f.rings.length; i++) f.rings[i].y -= dy;
  }
  function newRun(g) {
    var L = new Level(Math.floor(g.rng() * 1e9) + 1);
    L.ensure(60);
    S = {
      L: L, p: newPlayer(5 * T, 0, 1), cr: {}, wt: 0, acc: 0, ev: [],
      water: 300, camY: 80 - H, springAt: -1, springT: 0, hearts: MAX_HEARTS, gems: 0, gemBank: 0, got: {},
      maxRow: 0, cp: { k: 0, x: 5 * T, y: 0, dir: 1 }, stageK: 0, stageT: 0, summit: false, beyond: 0,
      phase: 'play', deadT: 0, cause: '', callout: { kind: 'jump', t: 0 }, banner: null,
      jumps: 0, chain: 0, bestChain: 0, deaths: 0, run: 0, sq: 0, trail: [], warnT: 0, beatT: 0,
      windSnd: 0, fireT: 0, summitT: 0, lastLand: 0, shown: { jump: 1 }
    };
    g.stat('lvl', 1); g.stat('gems', 0);
  }

  /* ---------- update ---------- */
  function stageOfRow(r) { return S.L.stageAtRow(Math.max(0, r)); }
  function waterSpeed() {
    var info = stageInfo(S.stageK), base = info.speed;
    var gap = S.water - S.p.y;
    if (gap > TGAP) base += (gap - TGAP) * 1.5;
    return base;
  }
  function update(g, dt) {
    clock += dt;
    if (S.callout) { S.callout.t += dt; if (S.callout.t > 4.2) S.callout = null; }
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.6) S.banner = null; }
    S.sq *= Math.exp(-dt * 12);
    if (S.springT > 0) S.springT = Math.max(0, S.springT - dt * 4);
    if (S.phase === 'dead') {
      S.deadT += dt;
      if (S.deadT > 1.15) {
        if (S.hearts <= 0) { finish(g); return; }
        respawn(g);
      }
      camera(dt, true, g);
      return;
    }
    if (S.summitT > 0) {
      S.summitT -= dt; S.fireT -= dt;
      if (S.fireT <= 0) {
        S.fireT = 0.28;
        var cols = ['#FFD166', '#F472B6', '#35D9F2', '#A3E635', '#8B5CF6'];
        var fx0 = 70 + Math.random() * 260, fy0 = S.camY + 80 + Math.random() * 220, c = cols[Math.floor(Math.random() * cols.length)];
        wfx(g).burst(fx0, fy0, c, 26, 260, 3, 0.9); wfx(g).ring(fx0, fy0, c, 70, 0.5);
        TA.tone({ noise: true, f: 2400, f2: 300, d: 0.25, v: 0.12 });
      }
    }
    S.acc += dt;
    var guard = 0;
    while (S.acc >= STEP - 1e-7 && guard++ < 6) {
      S.acc -= STEP;
      tick(g);
      if (S.phase !== 'play') break;
    }
    if (S.acc > STEP * 3) S.acc = 0;
    camera(dt, false, g);
    S.L.ensure(Math.floor(-S.camY / T) + 30);
  }
  function tick(g) {
    var p = S.p, ev = S.ev;
    ev.length = 0;
    S.wt += STEP;
    var wasWall = p.wall, wasGr = p.gr;
    step(p, S.L, S.cr, S.wt, ev);
    S.stageT += STEP;
    if (p.gr) S.run += STEP * 10;
    for (var i = 0; i < ev.length; i++) onEvent(g, ev[i]);
    for (var ck in S.cr) {
      var co = S.cr[ck];
      if (co.fell === 1) {
        co.fell = 2;
        var fr = Math.floor(ck / COLS), fc = ck % COLS;
        TA.tone({ noise: true, f: 700, f2: 90, d: 0.3, v: 0.14 });
        wfx(g).spray((fc + 0.5) * T, -fr * T, '#FFB347', 10, Math.PI / 2, 1.2, 120, 700);
      }
    }
    if (p.dead) { die(g, 'thorn'); return; }
    // tide
    if (S.summitT <= 0) S.water -= waterSpeed() * STEP;
    if (p.y - PH / 2 > S.water) { die(g, 'tide'); return; }
    // gems
    var c0 = Math.floor((p.x - HW) / T), c1 = Math.floor((p.x + HW) / T), r0 = Math.floor(-p.y / T), r1 = Math.floor((-p.y + PH) / T);
    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) {
      if (S.L.tile(c, r) !== '*') continue;
      var key = r * COLS + c;
      if (S.got[key]) continue;
      var gx = (c + 0.5) * T, gy = -(r + 0.5) * T;
      if (Math.abs(gx - p.x) > HW + 10 || Math.abs(gy - (p.y - PH / 2)) > PH / 2 + 10) continue;
      S.got[key] = 1; takeGem(g, gx, gy);
    }
    // height
    var row = Math.floor(-p.y / T + 0.02);
    if (p.gr && row > S.maxRow) {
      g.addScore((row - S.maxRow) * 10);
      S.maxRow = row;
    }
    // checkpoints and stages
    if (p.gr) {
      var k = stageOfRow(row);
      if (k > S.cp.k) reachStage(g, k);
    }
    // wind sound
    if (p.inWind) { S.windSnd -= STEP; if (S.windSnd <= 0) { S.windSnd = 0.5; TA.tone({ noise: true, f: 500, f2: 1600, d: 0.4, v: 0.05 }); } }
    // trail
    if ((S.wt * 60 | 0) % 3 === 0) { S.trail.push({ x: p.x, y: p.y - PH / 2, a: 1 }); if (S.trail.length > 10) S.trail.shift(); }
    // tide warning
    var gap = S.water - p.y;
    S.warn = gap < 150 ? C(1 - (gap - 20) / 130, 0, 1) : 0;
    if (S.warn > 0.15) { S.beatT -= STEP; if (S.beatT <= 0) { S.beatT = 0.62 - S.warn * 0.3; TA.tone({ f: 90, f2: 60, d: 0.12, type: 'sine', v: 0.18 * S.warn + 0.05 }); } }
  }
  function onEvent(g, e) {
    var p = S.p, fx = wfx(g);
    if (e === 'jump') {
      S.jumps++; S.sq = -0.35;
      g.sfx('jump');
      fx.spray(p.x, p.y, 'rgba(200,220,255,0.7)', 6, -Math.PI / 2, 2.2, 90, 200);
      if (S.callout && S.callout.kind === 'jump' && S.jumps >= 3) S.callout.t = Math.max(S.callout.t, 3.8);
    } else if (e === 'kick') {
      S.chain++; S.bestChain = Math.max(S.bestChain, S.chain); S.sq = -0.3;
      var wx = p.x - p.dir * HW;
      TA.tone({ f: 380 + Math.min(8, S.chain) * 60, f2: 900 + S.chain * 80, d: 0.1, type: 'square', v: 0.11 });
      fx.spray(wx, p.y - PH / 2, '#8B5CF6', 9, p.dir > 0 ? 0 : Math.PI, 1.2, 160, 300);
      fx.ring(wx, p.y - PH / 2, '#C4B5FD', 22, 0.25);
      if (S.chain >= 2) { var b = 5 * S.chain; g.addScore(b); fx.text(p.x, p.y - PH - 12, 'KICK x' + S.chain + ' +' + b, '#C4B5FD', 14); }
      g.buzz(8);
    } else if (e === 'cling') {
      TA.tone({ f: 200, d: 0.04, type: 'triangle', v: 0.1 });
      fx.burst(p.x + p.wall * HW, p.y - PH / 2, '#C4B5FD', 4, 60, 2, 0.3);
    } else if (e === 'turn') {
      TA.tone({ f: 600, f2: 420, d: 0.04, type: 'triangle', v: 0.05 });
    } else if (e === 'land') {
      S.chain = 0; S.sq = 0.4;
      g.sfx('land');
      fx.spray(p.x, p.y, 'rgba(220,230,255,0.6)', 5, -Math.PI / 2, 2.6, 70, 120);
      if (p.plat >= 0) TA.tone({ f: 700, f2: 500, d: 0.05, type: 'square', v: 0.07 });
    } else if (e === 'spring') {
      S.chain = 0; S.sq = -0.6;
      g.sfx('spring');
      S.springAt = Math.round(-p.y / T) * COLS + Math.floor(p.x / T); S.springT = 1;
      fx.ring(p.x, p.y, '#A3E635', 40, 0.35); fx.spray(p.x, p.y, '#A3E635', 12, -Math.PI / 2, 1.0, 260, 400);
      g.buzz(12);
    } else if (e === 'crack') {
      TA.tone({ noise: true, f: 1400, f2: 200, d: 0.18, v: 0.16 });
      fx.spray(p.x, p.y, '#FFD166', 8, Math.PI / 2, 1.5, 80, 500);
    } else if (e === 'bonk') {
      TA.tone({ f: 160, f2: 110, d: 0.06, type: 'square', v: 0.08 });
    }
  }
  function takeGem(g, x, y) {
    S.gems++; S.gemBank++;
    g.addScore(50);
    g.sfx('coin', Math.min(10, S.gemBank % GEMS_FOR_HEART));
    wfx(g).burst(x, y, '#FFD166', 14, 200, 2.6, 0.5); wfx(g).ring(x, y, '#FFD166', 26, 0.3);
    wfx(g).text(x, y - 16, '+50', '#FFD166', 16);
    if (S.gemBank >= GEMS_FOR_HEART) {
      S.gemBank = 0;
      if (S.hearts < MAX_HEARTS) { S.hearts++; wfx(g).text(x, y - 40, '+1 HEART', '#F472B6', 18); g.sfx('power'); }
      else { g.addScore(250); wfx(g).text(x, y - 40, 'FULL HEARTS +250', '#F472B6', 16); g.sfx('power'); }
    }
    g.stat('gems', S.gems);
  }
  function reachStage(g, k) {
    var prev = S.L.stages[S.cp.k], info = stageInfo(k);
    // stage clear: bonus, and a time bonus under par
    var par = 8 * prev.ids.length + Math.min(k, 8), fast = Math.max(0, Math.round((par - S.stageT) * 10));
    var bonus = 200 + fast;
    g.addScore(bonus);
    S.cp = { k: k, x: S.p.x, y: -S.L.stages[k].base * T, dir: S.p.dir };
    S.stageK = k; S.stageT = 0;
    g.stat('lvl', k + 1);
    wfx(g).flash(info.a, 0.18);
    wfx(g).burst(S.p.x, S.p.y - 10, info.a, 26, 260, 3, 0.7);
    wfx(g).text(S.p.x, S.p.y - 50, 'CHECKPOINT +' + bonus, '#FFD166', 18);
    if (fast > 0) wfx(g).text(S.p.x, S.p.y - 74, 'FAST CLIMB +' + fast, '#35D9F2', 14);
    if (k === FINAL && !S.summit) {
      S.summit = true; S.summitT = 4; S.fireT = 0;
      g.addScore(1000);
      S.hearts = MAX_HEARTS;
      g.sfx('win'); wfx(g).shake(6, 0.4); g.buzz(40);
      S.banner = { big: 'SUMMIT!', sub: 'You climbed Gecko Spire. +1000 · hearts refilled', col: '#FFD166', t: 0, long: 1 };
      S.callout = { kind: 'beyond', t: -2.2 };
      S.water = Math.max(S.water, S.cp.y + 360);
      return;
    }
    g.sfx('power');
    var name = info.beyond ? info.name : 'STAGE ' + (k + 1) + ' OF ' + FINAL;
    S.banner = { big: info.beyond ? info.name.toUpperCase() : info.name.toUpperCase(), sub: info.beyond ? 'The tide is faster now' : name, col: info.a, t: 0 };
    if (info.intro && !S.shown[info.intro]) { S.shown[info.intro] = 1; S.callout = { kind: info.intro, t: -0.6 }; }
    else if (k === FINAL - 1 && !S.shown.crown) { S.shown.crown = 1; S.callout = { kind: 'crown', t: -0.6 }; }
    S.water = Math.max(S.water, S.cp.y + 300);
  }
  function die(g, cause) {
    var p = S.p;
    S.phase = 'dead'; S.deadT = 0; S.cause = cause; S.hearts--; S.deaths++; S.chain = 0;
    wfx(g).shake(cause === 'tide' ? 6 : 9, 0.35); wfx(g).hitstop(0.08);
    wfx(g).flash(cause === 'tide' ? '#35D9F2' : '#F472B6', 0.3);
    wfx(g).burst(p.x, p.y - PH / 2, '#A3E635', 22, 240, 3, 0.6);
    wfx(g).burst(p.x, p.y - PH / 2, cause === 'tide' ? '#35D9F2' : '#F472B6', 18, 200, 2.5, 0.6);
    g.sfx('hurt'); g.buzz(60);
    if (cause === 'tide') TA.tone({ noise: true, f: 900, f2: 200, d: 0.4, v: 0.2 });
    wfx(g).text(p.x, p.y - 40, S.hearts > 0 ? (S.hearts === 1 ? 'LAST HEART' : '-1 HEART') : 'OUT OF HEARTS', '#F472B6', 18);
  }
  function respawn(g) {
    S.phase = 'play';
    S.p = newPlayer(S.cp.x, S.cp.y, S.cp.dir);
    S.cr = {};
    S.water = Math.max(S.water, S.cp.y + 300);
    S.stageT = 0; S.trail.length = 0;
    wfx(g).ring(S.p.x, S.p.y - PH / 2, '#A3E635', 40, 0.4);
    g.sfx('select');
  }
  function finish(g) {
    var k = S.stageK, info = stageInfo(k);
    var where = info.beyond ? info.name : 'Stage ' + (k + 1) + ': ' + info.name;
    var msg = (S.summit ? 'Summit climbed! You reached ' : 'You reached ') + where + ' at ' + S.maxRow + ' m.';
    var gap = g.best - g.score;
    if (g.score > g.best && g.best > 0) msg += ' New best!';
    else if (g.best > 0 && g.score <= g.best && gap <= Math.max(1, g.best * 0.15)) msg += ' So close: ' + gap + ' short of your best.';
    else if (TIPS[S.cause] && !S.summit && k < 3) msg += ' ' + TIPS[S.cause];
    S.phase = 'over';
    g.over({
      title: S.summit ? 'Summit climbed!' : 'Game Over',
      message: msg,
      stats: [['Height', S.maxRow + ' m'], ['Stage', info.beyond ? 'Sky ' + info.beyond : (k + 1) + '/' + FINAL], ['Gems', S.gems], ['Best kick chain', S.bestChain]],
      delay: 250
    });
  }
  function camera(dt, slow, g) {
    var old = S.camY;
    cameraMove(dt);
    if (g) carryFx(g, S.camY - old);
  }
  function cameraMove(dt) {
    var p = S.p, target = p.y - PH / 2 - H * 0.6;
    if (S.phase === 'dead' && S.deadT > 0.55 && S.hearts > 0) target = S.cp.y - H * 0.6;
    var k = 1 - Math.exp(-dt * (target < S.camY ? 6 : 9));
    S.camY += (target - S.camY) * k;
    if (S.camY > 80 - H) S.camY = 80 - H;
  }

  /* ---------- drawing ---------- */
  var starCache = null;
  function stars() {
    if (starCache) return starCache;
    var r = TA.rng(77), out = [];
    for (var i = 0; i < 90; i++) out.push({ x: r() * W, y: r() * 1400, s: 0.6 + r() * 1.6, a: 0.25 + r() * 0.6, tw: r() * 6 });
    return (starCache = out);
  }
  function skyAt(row) {
    var k = stageOfRow(row), st = S.L.stages[k], info = st.info;
    var u = C((row - st.base) / (st.top - st.base), 0, 1), nx = stageInfo(k + 1);
    var blend = C((u - 0.7) / 0.3, 0, 1);
    return { top: mix(info.sky[0], nx.sky[0], blend), bot: mix(info.sky[1], nx.sky[1], blend), a: info.a, b: info.b, info: info };
  }
  function drawBack(ctx) {
    var midRow = Math.floor(-(S.camY + H / 2) / T), sk = skyAt(Math.max(0, midRow));
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, sk.top); gr.addColorStop(1, sk.bot);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // stars, slow parallax
    var st = stars(), off = (-S.camY * 0.08) % 1400;
    for (var i = 0; i < st.length; i++) {
      var s = st[i], y = (s.y + off) % 1400 - 380;
      if (y < -4 || y > H + 4) continue;
      ctx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(clock * 2 + s.tw));
      ctx.fillStyle = '#dfe6ff'; ctx.fillRect(s.x, y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    // far spires (parallax 0.25)
    var p2 = -S.camY * 0.25;
    for (var j = 0; j < 5; j++) {
      var bx = [30, 120, 230, 300, 370][j], bw = [36, 24, 44, 28, 34][j], tall = [520, 380, 640, 440, 560][j];
      var period = 900 + j * 130, top = ((p2 + j * 260) % period) - 200;
      ctx.fillStyle = hexA(j % 2 ? sk.a : sk.b, 0.07);
      ctx.beginPath(); ctx.moveTo(bx - bw / 2, top + tall); ctx.lineTo(bx - bw / 2, top + 40); ctx.lineTo(bx, top); ctx.lineTo(bx + bw / 2, top + 40); ctx.lineTo(bx + bw / 2, top + tall); ctx.fill();
      ctx.fillStyle = hexA(sk.a, 0.18);
      for (var w = 0; w < 4; w++) ctx.fillRect(bx - 3, top + 70 + w * 70, 6, 10);
    }
    // drifting mist bands
    for (var m = 0; m < 3; m++) {
      var my = ((-S.camY * 0.45 + m * 260) % 780) - 70, mx = Math.sin(clock * 0.2 + m) * 40;
      var mg = ctx.createLinearGradient(0, my - 40, 0, my + 40);
      mg.addColorStop(0, 'rgba(0,0,0,0)'); mg.addColorStop(0.5, hexA(sk.b, 0.06)); mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg; ctx.fillRect(mx - 40, my - 40, W + 80, 80);
    }
  }
  function ledge(ctx, x, y, w, col, glow) {
    ctx.fillStyle = hexA(col, 0.22); ctx.fillRect(x + 2, y - 2, w - 4, 10);
    ctx.fillStyle = col; ctx.fillRect(x + 2, y - 2, w - 4, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 4, y - 2, w - 8, 1);
    if (glow) { ctx.fillStyle = hexA(col, 0.12); ctx.fillRect(x, y - 8, w, 8); }
  }
  function drawRow(ctx, r, info) {
    var row = S.L.rows[r];
    if (!row) return;
    var y0 = -(r + 1) * T, yb = -r * T, a = info.a, b = info.b, c, ch;
    for (c = 0; c < COLS; c++) {
      ch = row.charAt(c);
      var x = c * T;
      if (ch === '#') {
        ctx.fillStyle = '#121730'; ctx.fillRect(x, y0, T, T);
        ctx.fillStyle = '#181e3c';
        var odd = r & 1;
        ctx.fillRect(x + 2, y0 + 2, (odd ? 16 : 36) - 2, 16); ctx.fillRect(x + (odd ? 18 : 2), y0 + 2, odd ? 20 : 0, 16);
        ctx.fillRect(x + 2, y0 + 21, odd ? 36 : 22, 17); if (!odd) ctx.fillRect(x + 26, y0 + 21, 12, 17);
        // glowing edges where stone meets air
        ctx.fillStyle = hexA(b, 0.55);
        if (S.L.tile(c + 1, r) !== '#' && c < COLS - 1) ctx.fillRect(x + T - 2, y0, 2, T);
        if (S.L.tile(c - 1, r) !== '#' && c > 0) ctx.fillRect(x, y0, 2, T);
        if (S.L.tile(c, r + 1) !== '#') ctx.fillRect(x, y0, T, 2);
      } else if (ch === '-') {
        ledge(ctx, x, yb, T, a, false);
      } else if (ch === '=') {
        ledge(ctx, x, yb, T, '#FFD166', true);
      } else if (ch === '^') {
        ledge(ctx, x, yb, T, '#F472B6', false);
        thorns(ctx, x, yb - 2, 1);
      } else if (ch === 'v') {
        thorns(ctx, x, y0, -1);
      } else if (ch === 'c') {
        var key = r * COLS + c, o = S.cr[key];
        if (o && o.gone > 0) {
          ctx.strokeStyle = hexA('#FFD166', 0.25 + 0.2 * C(1 - o.gone / 2.6, 0, 1)); ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 3, yb - 3, T - 6, 6); ctx.setLineDash([]);
        } else {
          var sh = o && o.t > 0 ? (Math.random() - 0.5) * 3 : 0, crack = o && o.t > 0 ? 1 - o.t / 0.55 : 0;
          ctx.fillStyle = '#6b4632'; ctx.fillRect(x + 3 + sh, yb - 3, T - 6, 7);
          ctx.fillStyle = mix('#FFB347', '#F472B6', crack); ctx.fillRect(x + 3 + sh, yb - 3, T - 6, 2);
          ctx.fillStyle = 'rgba(255,179,71,' + (0.5 + 0.4 * Math.sin(clock * 4 + c * 1.7 + r)).toFixed(2) + ')';
          ctx.fillRect(x + 9 + sh, yb + 1, 2, 2); ctx.fillRect(x + 21 + sh, yb, 3, 2); ctx.fillRect(x + 31 + sh, yb + 1, 2, 2);
          if (crack > 0) { ctx.strokeStyle = '#FFE3B0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 8 + sh, yb - 3); ctx.lineTo(x + 14 + sh, yb + 1); ctx.lineTo(x + 20 + sh, yb - 2); ctx.lineTo(x + 26 + sh, yb + 2); ctx.lineTo(x + 33 + sh, yb - 2); ctx.stroke(); }
        }
      } else if (ch === 's') {
        var cx = x + T / 2, comp = 0;
        if (S.springAt === r * COLS + c) comp = C(S.springT, 0, 1);
        ctx.strokeStyle = '#A3E635'; ctx.lineWidth = 2.5; ctx.beginPath();
        for (var k = 0; k <= 4; k++) { var yy = yb - 2 - k * (3.2 - comp * 1.8); ctx.lineTo(cx + (k % 2 ? 9 : -9), yy); }
        ctx.stroke();
        ctx.fillStyle = '#D9F99D'; TA.rrect(ctx, cx - 14, yb - 17 + comp * 7, 28, 5, 2); ctx.fill();
        TA.glow(ctx, cx, yb - 10, 26, '#A3E635', 0.25);
      } else if (ch === 'w') {
        ctx.fillStyle = 'rgba(53,217,242,0.06)'; ctx.fillRect(x, y0, T, T);
        for (var q = 0; q < 2; q++) {
          var ph = ((clock * 1.6 + (c * 0.37 + r * 0.53 + q * 0.5)) % 1), sy = yb - ph * T;
          ctx.fillStyle = 'rgba(160,240,255,' + (0.35 * Math.sin(ph * Math.PI)).toFixed(3) + ')';
          ctx.fillRect(x + 8 + q * 18 + Math.sin(clock * 3 + r) * 2, sy - 8, 2, 10);
        }
      } else if (ch === '*' && !S.got[r * COLS + c]) {
        var gx = x + T / 2, gy = y0 + T / 2 + Math.sin(clock * 3 + c) * 3, sp = Math.cos(clock * 3 + r);
        TA.glow(ctx, gx, gy, 22, '#FFD166', 0.4);
        ctx.fillStyle = '#FFD166'; ctx.beginPath();
        ctx.moveTo(gx, gy - 9); ctx.lineTo(gx + 7 * sp, gy); ctx.lineTo(gx, gy + 9); ctx.lineTo(gx - 7 * sp, gy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.moveTo(gx, gy - 9); ctx.lineTo(gx + 3 * sp, gy - 2); ctx.lineTo(gx, gy); ctx.closePath(); ctx.fill();
      }
    }
  }
  function thorns(ctx, x, y, dir) {
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    for (var i = 0; i < 4; i++) {
      var bx = x + 6 + i * 7;
      ctx.moveTo(bx, y); ctx.lineTo(bx + 3.5, y - 15 * dir); ctx.lineTo(bx + 7, y);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,240,0.8)';
    for (var j = 0; j < 4; j++) ctx.fillRect(x + 9 + j * 7, y - 13 * dir - (dir > 0 ? 0 : 1), 1, 2);
    TA.glow(ctx, x + T / 2, y - 8 * dir, 22, '#F472B6', 0.18);
  }
  var MP = { x: 0, y: 0 };
  function drawMovers(ctx, rTop, rBot) {
    for (var i = 0; i < S.L.movers.length; i++) {
      var m = S.L.movers[i];
      if (Math.max(m.r0, m.r1) < rBot - 2 || Math.min(m.r0, m.r1) > rTop + 2) continue;
      // track
      ctx.strokeStyle = 'rgba(77,141,255,0.28)'; ctx.setLineDash([3, 6]); ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.c0 * T + m.w * T / 2, -m.r0 * T); ctx.lineTo(m.c1 * T + m.w * T / 2, -m.r1 * T); ctx.stroke(); ctx.setLineDash([]);
      moverPos(m, S.wt, MP);
      var x = MP.x, y = MP.y, w = m.w * T;
      TA.glow(ctx, x + w / 2, y + 2, w * 0.6, '#4D8DFF', 0.22);
      ctx.fillStyle = '#1b2a5e'; TA.rrect(ctx, x + 2, y - 2, w - 4, 10, 3); ctx.fill();
      ctx.fillStyle = '#4D8DFF'; ctx.fillRect(x + 2, y - 2, w - 4, 3);
      ctx.fillStyle = '#FFD166';
      for (var g2 = 0; g2 < m.w; g2++) { ctx.beginPath(); ctx.arc(x + g2 * T + T / 2, y + 4, 2, 0, PI2); ctx.fill(); }
    }
  }
  function drawFlagRow(ctx, st, isSummit) {
    var y = -st.base * T, info = st.info;
    var fx0 = S.L.tile(1, st.base) === '=' ? 52 : 52;
    ctx.strokeStyle = '#dfe6ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx0, y - 2); ctx.lineTo(fx0, y - 46); ctx.stroke();
    var wave = Math.sin(clock * 5) * 3, reached = S.cp.k >= st.k;
    ctx.fillStyle = reached ? '#FFD166' : info.a;
    ctx.beginPath(); ctx.moveTo(fx0, y - 46); ctx.quadraticCurveTo(fx0 + 14, y - 46 + wave, fx0 + 26, y - 40); ctx.lineTo(fx0, y - 32); ctx.fill();
    ctx.globalAlpha = 0.85;
    TA.text(ctx, isSummit ? 'SUMMIT' : (st.info.beyond ? st.info.name.toUpperCase() : 'STAGE ' + (st.k + 1)), W - 100, y - 36, 11, reached ? '#FFD166' : '#dfe6ff', 'center', '800');
    ctx.globalAlpha = 1;
    if (isSummit) {
      TA.glow(ctx, W / 2, y - 60, 140, '#FFD166', 0.22 + 0.06 * Math.sin(clock * 3));
      // beacon
      ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.moveTo(W / 2 - 14, y - 2); ctx.lineTo(W / 2, y - 44); ctx.lineTo(W / 2 + 14, y - 2); ctx.fill();
      ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(W / 2, y - 50, 7 + Math.sin(clock * 4), 0, PI2); ctx.fill();
    }
  }
  function drawGecko(ctx, p, alpha) {
    var x = p.x, y = p.y, sq = S.sq;
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.translate(x, y - 11);
    var sx = 1 + sq * 0.35, sy = 1 - sq * 0.35;
    if (p.wall) { ctx.scale(p.wall, 1); ctx.rotate(-Math.PI / 2 + 0.1); ctx.translate(0, -2); }
    else { ctx.scale(p.dir, 1); if (!p.gr) ctx.rotate(C(p.vy / 1400, -0.45, 0.45)); else ctx.rotate(-0.12); }
    ctx.scale(sx * 1.12, sy * 1.12);
    var run = S.run, leg = p.gr ? Math.sin(run * 1.6) : (p.wall ? Math.sin(clock * 14) * 0.4 : 0.6);
    TA.glow(ctx, 0, 0, 26, '#A3E635', 0.25);
    // tail
    var tw = Math.sin(clock * 7 + run) * 4;
    ctx.strokeStyle = '#6fbf1f'; ctx.lineCap = 'round';
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-8, 1); ctx.quadraticCurveTo(-18, 2 + tw * 0.5, -22, -4 + tw); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-21, -3 + tw); ctx.quadraticCurveTo(-25, -9 + tw, -21, -12 + tw); ctx.stroke();
    // legs
    ctx.strokeStyle = '#8fd12a'; ctx.lineWidth = 3;
    var legs = [[6, 1], [-5, -1]];
    for (var i = 0; i < 2; i++) {
      var lx = legs[i][0], ph = (i ? -1 : 1) * leg;
      ctx.beginPath(); ctx.moveTo(lx, 3); ctx.lineTo(lx + ph * 5, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx - 1, 3); ctx.lineTo(lx - 1 - ph * 5, 10); ctx.stroke();
      ctx.fillStyle = '#D9F99D';
      ctx.beginPath(); ctx.arc(lx + ph * 5, 10.5, 2, 0, PI2); ctx.arc(lx - 1 - ph * 5, 10.5, 2, 0, PI2); ctx.fill();
    }
    // body
    ctx.fillStyle = '#A3E635';
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, PI2); ctx.fill();
    ctx.fillStyle = '#D9F99D'; ctx.beginPath(); ctx.ellipse(1, 3, 9, 3, 0, 0, PI2); ctx.fill();
    ctx.fillStyle = '#35D9F2';
    ctx.beginPath(); ctx.arc(-4, -4, 2, 0, PI2); ctx.arc(2, -5, 1.8, 0, PI2); ctx.arc(-9, -1, 1.5, 0, PI2); ctx.fill();
    // head
    ctx.fillStyle = '#A3E635'; ctx.beginPath(); ctx.ellipse(12, -5, 8, 6.5, -0.2, 0, PI2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(14, -9, 4, 0, PI2); ctx.fill();
    var blink = (clock % 3.3) < 0.12;
    ctx.fillStyle = '#080A12';
    if (blink) ctx.fillRect(11.5, -9.5, 5, 1.5);
    else { ctx.beginPath(); ctx.arc(15.2, -9, 2, 0, PI2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(15.6, -10.6, 1, 1); }
    ctx.strokeStyle = '#2f5a0c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(16, -3, 3, 0.2, 1.4); ctx.stroke();
    ctx.restore();
  }
  function drawTide(ctx) {
    var wy = S.water;
    if (wy > S.camY + H + 30) return;
    var top = wy - 10;
    var grd = ctx.createLinearGradient(0, top, 0, top + 260);
    grd.addColorStop(0, 'rgba(53,217,242,0.55)'); grd.addColorStop(0.25, 'rgba(77,141,255,0.45)'); grd.addColorStop(1, 'rgba(20,16,60,0.92)');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.moveTo(0, S.camY + H + 10);
    for (var x = 0; x <= W; x += 10) ctx.lineTo(x, wy + Math.sin(x * 0.035 + clock * 2.4) * 4 + Math.sin(x * 0.09 - clock * 3.1) * 2);
    ctx.lineTo(W, S.camY + H + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b9f6ff'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (x = 0; x <= W; x += 10) { var yy = wy + Math.sin(x * 0.035 + clock * 2.4) * 4 + Math.sin(x * 0.09 - clock * 3.1) * 2; if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
    ctx.stroke();
    var gl = ctx.createLinearGradient(0, wy - 60, 0, wy);
    gl.addColorStop(0, 'rgba(53,217,242,0)'); gl.addColorStop(1, 'rgba(53,217,242,0.22)');
    ctx.fillStyle = gl; ctx.fillRect(0, wy - 60, W, 60);
    // bubbles
    for (var i = 0; i < 14; i++) {
      var bx = (i * 73 + Math.sin(clock + i) * 10) % W, by = wy + 30 + ((i * 47 - clock * 40) % 200 + 200) % 200;
      ctx.fillStyle = 'rgba(200,250,255,0.35)'; ctx.beginPath(); ctx.arc(bx, by, 1.5 + (i % 3), 0, PI2); ctx.fill();
    }
  }
  function draw(g, ctx) {
    if (!S) return;
    drawBack(ctx);
    ctx.save();
    ctx.translate(0, -Math.round(S.camY));
    var rTop = Math.floor(-S.camY / T) + 1, rBot = Math.max(-2, Math.floor(-(S.camY + H) / T));
    for (var r = rBot; r <= rTop; r++) {
      if (r < 0) continue;
      var k = stageOfRow(r);
      drawRow(ctx, r, S.L.stages[k].info);
    }
    for (var s = 0; s < S.L.stages.length; s++) {
      var st = S.L.stages[s];
      if (st.base > rTop + 2 || st.base < rBot - 2) continue;
      drawFlagRow(ctx, st, s === FINAL);
    }
    if (S.camY + H > 0) {
      ctx.fillStyle = '#121730'; ctx.fillRect(0, 0, W, S.camY + H + 4);
      ctx.fillStyle = '#181e3c';
      for (var by = 0; by < S.camY + H; by += 20) for (var bx = (by / 20) % 2 ? -20 : 0; bx < W; bx += 40) ctx.fillRect(bx + 2, by + 2, 36, 16);
      var gg = ctx.createLinearGradient(0, 0, 0, 30); gg.addColorStop(0, 'rgba(255,209,102,0.25)'); gg.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = gg; ctx.fillRect(0, 0, W, 30);
    }
    drawMovers(ctx, rTop, rBot);
    // trail and gecko
    if (S.phase !== 'dead' && S.phase !== 'over') {
      for (var i = 0; i < S.trail.length; i++) {
        var tr = S.trail[i]; ctx.globalAlpha = (i + 1) / S.trail.length * 0.18;
        ctx.fillStyle = '#A3E635'; ctx.beginPath(); ctx.arc(tr.x, tr.y, 6, 0, PI2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawGecko(ctx, S.p);
    }
    drawTide(ctx);
    ctx.restore();
  }
  function heart(ctx, x, y, s, on) {
    ctx.fillStyle = on ? '#F472B6' : 'rgba(244,114,182,0.18)';
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9); ctx.fill();
  }
  function drawTop(g, ctx) {
    if (!S) return;
    // tide warning vignette
    if (S.warn > 0 && S.phase === 'play') {
      var vg = ctx.createLinearGradient(0, H - 200, 0, H);
      vg.addColorStop(0, 'rgba(53,217,242,0)'); vg.addColorStop(1, 'rgba(53,217,242,' + (0.28 * S.warn * (0.7 + 0.3 * Math.sin(clock * 10))).toFixed(3) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, H - 200, W, 200);
      TA.text(ctx, 'THE TIDE IS RISING', W / 2, H - 22, 13, 'rgba(200,250,255,' + (0.5 + 0.5 * S.warn).toFixed(2) + ')');
    }
    // hearts, stage line, gems
    ctx.fillStyle = 'rgba(8,10,18,0.62)'; TA.rrect(ctx, 46, 8, W - 92, 30, 10); ctx.fill();
    for (var i = 0; i < MAX_HEARTS; i++) heart(ctx, 64 + i * 22, 22, 7, i < S.hearts);
    var info = stageInfo(S.stageK);
    TA.text(ctx, info.beyond ? info.name : 'Stage ' + (S.stageK + 1) + '/' + FINAL, W / 2, 23, 13, info.a, 'center', '800');
    ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.moveTo(W - 98, 15); ctx.lineTo(W - 92, 23); ctx.lineTo(W - 98, 31); ctx.lineTo(W - 104, 23); ctx.fill();
    TA.text(ctx, S.gemBank + '/' + GEMS_FOR_HEART, W - 72, 23, 12, '#FFD166', 'center', '800');
    // progress meter inside the right wall
    var st = S.L.stages[S.stageK];
    var mx = W - 20, my0 = 70, my1 = H - 90, hgt = my1 - my0;
    ctx.fillStyle = 'rgba(8,10,18,0.6)'; TA.rrect(ctx, mx - 5, my0 - 6, 10, hgt + 12, 5); ctx.fill();
    var u = C((-S.p.y / T - st.base) / (st.top - st.base), 0, 1);
    ctx.fillStyle = hexA(info.a, 0.9); TA.rrect(ctx, mx - 3, my1 - hgt * u, 6, hgt * u, 3); ctx.fill();
    var wu = C((-S.water / T - st.base) / (st.top - st.base), -0.05, 1);
    if (wu > -0.05) { ctx.fillStyle = '#35D9F2'; ctx.fillRect(mx - 7, my1 - hgt * Math.max(0, wu) - 1, 14, 3); }
    ctx.fillStyle = S.stageK + 1 === FINAL ? '#FFD166' : '#dfe6ff';
    ctx.beginPath(); ctx.moveTo(mx - 1, my0 - 4); ctx.lineTo(mx - 1, my0 - 20); ctx.lineTo(mx + 10, my0 - 15); ctx.lineTo(mx - 1, my0 - 10); ctx.fill();
    ctx.fillStyle = '#A3E635'; ctx.beginPath(); ctx.arc(mx, my1 - hgt * u, 5, 0, PI2); ctx.fill();
    // stage banner
    if (S.banner) {
      var b = S.banner, a = C(b.t / 0.25, 0, 1) * C((2.6 - b.t) / 0.5, 0, 1), sl = (1 - TA.ease(b.t * 3)) * 24;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, 150 - sl, W, 74);
      TA.text(ctx, b.sub, W / 2, 168 - sl, 13, '#dfe6ff', 'center', '700');
      TA.text(ctx, b.big, W / 2, 198 - sl, b.long ? 40 : 30, b.col);
      ctx.globalAlpha = 1;
    }
    // new-thing callout
    if (S.callout && S.callout.t > 0) {
      var c = S.callout, al = C(c.t / 0.25, 0, 1) * C((4.2 - c.t) / 0.4, 0, 1), y0 = 238 + (1 - TA.ease(c.t * 3)) * -14;
      var I = c.kind === 'beyond' ? { title: 'THE TOWERS GO ON', text: 'Sky Towers mix every trick. The tide speeds up.', col: '#FFD166' } : INTRO[c.kind];
      if (c.kind === 'jump') { y0 = 56; I = { title: isTouch() ? 'TAP TO JUMP' : 'CLICK OR SPACE TO JUMP', text: 'Climb to the flag. Beat the rising tide!', col: '#35D9F2' }; }
      ctx.globalAlpha = al;
      ctx.fillStyle = 'rgba(8,10,18,0.86)'; TA.rrect(ctx, 56, y0, W - 112, 62, 12); ctx.fill();
      ctx.strokeStyle = I.col; ctx.lineWidth = 2; ctx.stroke();
      icon(ctx, c.kind, 84, y0 + 31, I.col);
      TA.text(ctx, I.title, W / 2 + 16, y0 + 20, 14, I.col);
      wrapText(ctx, I.text, W / 2 + 16, y0 + 40, 220, 12, '#dfe6ff');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'dead' && S.hearts > 0 && S.deadT > 0.4) {
      ctx.globalAlpha = C((S.deadT - 0.4) / 0.2, 0, 1);
      TA.text(ctx, 'Back to the flag', W / 2, H * 0.45, 20, '#dfe6ff');
      ctx.globalAlpha = 1;
    }
  }
  function wrapText(ctx, str, x, y, maxW, size, col) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = words[i]; } else line = t;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * (size + 3) - (lines.length - 1) * (size + 3) / 2 + (lines.length > 1 ? 4 : 0), size, col, 'center', '600');
  }
  function icon(ctx, kind, x, y, col) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    if (kind === 'jump' || kind === 'beyond' || kind === 'crown') {
      ctx.beginPath(); ctx.arc(0, -2, 10, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(10, -2); ctx.lineTo(14, -6); ctx.stroke();
      ctx.fillRect(-14, 8, 28, 3);
    } else if (kind === 'wall') {
      ctx.fillRect(-14, -14, 5, 28); ctx.beginPath(); ctx.moveTo(-7, 10); ctx.lineTo(4, -2); ctx.lineTo(12, -12); ctx.stroke();
    } else if (kind === 'spike') {
      thorns(ctx, -20, 8, 1);
    } else if (kind === 'crumble') {
      ctx.fillRect(-14, 0, 12, 5); ctx.fillRect(1, 2, 12, 5); ctx.fillRect(-4, 10, 4, 4); ctx.fillRect(6, 12, 3, 3);
    } else if (kind === 'spring') {
      ctx.beginPath(); for (var k = 0; k <= 4; k++) ctx.lineTo(k % 2 ? 7 : -7, 10 - k * 4); ctx.stroke(); ctx.fillRect(-11, -9, 22, 4);
    } else if (kind === 'lift') {
      ctx.fillRect(-13, -2, 26, 6); ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, -16); ctx.moveTo(0, 10); ctx.lineTo(0, 16); ctx.stroke();
    } else if (kind === 'wind') {
      for (var q = -1; q <= 1; q++) { ctx.beginPath(); ctx.moveTo(q * 8, 14); ctx.quadraticCurveTo(q * 8 + 4, 0, q * 8, -14); ctx.stroke(); }
    }
    ctx.restore();
  }

  /* ---------- input ---------- */
  function press(g) {
    if (!S || S.phase !== 'play') return;
    S.p.buf = BUF;
  }
  API.S = function () { return S; };
  API.press = press;
  TA.run({
    slug: 'wall-climb', width: W, height: H, maxScale: 1.25,
    waitAt: 0.76,
    coachAt: 0.11,
    waitForInput: true,
    coach: 'Tap anywhere to jump. Tap again on a wall to kick off it. Keys: Space or Up.',
    modes: [
      { id: 'endless', label: 'Endless climb', hint: 'Eight stages to the summit, a checkpoint flag on each. Then the Sky Towers go on.' },
      { id: 'daily', label: "Today's run", hint: 'The same tower for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) S.sq *= Math.exp(-dt * 12); },
    down: function (g) { press(g); },
    key: function (g, k) {
      if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'KeyJ' || k === 'KeyZ' || k === 'KeyX') press(g);
    }
  });
})();
