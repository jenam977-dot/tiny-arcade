/* Grid Dodge — top-down laser arena on a glowing grid. Steer a small craft
   while laser walls telegraph, then fire across rows, columns and diagonals.
   Slow homing mines drift in; energy cores score and refill your dash.
   Every pattern is checked before it appears: a time-aware search over the
   grid proves a safe path exists within the warning time. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 640;
  var WARM_T = 20;
  /* shield: SHIELD hits end the run, each hit gives HURT_T of safety; Endless phase FINAL_PHASE (1-based)
     is the finale: survive it to clear the grid (bonus, shield refilled), then overtime runs on */
  var SHIELD = 3, HURT_T = 1.6, FINAL_PHASE = 10, CLEAR_BONUS = 1500;
  var COLS = 8, ROWS = 10, CELL = 54, AX = 24, AY = 82, AW = COLS * CELL, AH = ROWS * CELL, N = COLS * ROWS;
  var K = {
    SPEED: 270, DRAG_MAX: 640, V_EFF: 0.85, REACT: 0.25, PAD: 0.03, FIRE: 0.34, INSET: 2,
    DASH_T: 0.15, DASH_D: 108, DASH_INV: 0.3, DASH_CD: 1.8, R: 7, MINE_R: 9,
    PHASE_T: 14, DAILY_T: 90, DAILY_BONUS: 1000, MAX_MINES: 5
  };
  /* one grid step in the fairness search: crossing a whole cell at 85% speed */
  K.DT = CELL / (K.SPEED * K.V_EFF);
  var COL = { bg: '#080A12', panel: '#0c1020', grid: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', violet: '#8B5CF6', gold: '#FFD166', green: '#A3E635', white: '#f2fbff', blue: '#4D8DFF' };

  /* glow sprites, cached per colour */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* ---------- grid ---------- */
  function cx(c) { return AX + c * CELL + CELL / 2; }
  function cy(r) { return AY + r * CELL + CELL / 2; }
  function cellAt(x, y) {
    var c = C(Math.floor((x - AX) / CELL), 0, COLS - 1), r = C(Math.floor((y - AY) / CELL), 0, ROWS - 1);
    return r * COLS + c;
  }
  var NB = [];
  (function () {
    for (var i = 0; i < N; i++) {
      var r = Math.floor(i / COLS), c = i % COLS, l = [];
      if (r > 0) l.push(i - COLS); if (r < ROWS - 1) l.push(i + COLS);
      if (c > 0) l.push(i - 1); if (c < COLS - 1) l.push(i + 1);
      NB.push(l);
    }
  })();
  /* lines: row v, col v, diag (c - r = v), anti (c + r = v) */
  function lineCells(k, v) {
    var out = [], r, c;
    if (k === 'row') for (c = 0; c < COLS; c++) out.push(v * COLS + c);
    else if (k === 'col') for (r = 0; r < ROWS; r++) out.push(r * COLS + v);
    else if (k === 'diag') { for (r = 0; r < ROWS; r++) { c = r + v; if (c >= 0 && c < COLS) out.push(r * COLS + c); } }
    else { for (r = 0; r < ROWS; r++) { c = v - r; if (c >= 0 && c < COLS) out.push(r * COLS + c); } }
    return out;
  }
  function lineEnds(k, v, cells) {
    if (k === 'row') return [AX, cy(v), AX + AW, cy(v)];
    if (k === 'col') return [cx(v), AY, cx(v), AY + AH];
    var a = cells[0], b = cells[cells.length - 1];
    var r0 = Math.floor(a / COLS), c0 = a % COLS, r1 = Math.floor(b / COLS), c1 = b % COLS;
    if (k === 'diag') return [AX + c0 * CELL, AY + r0 * CELL, AX + (c1 + 1) * CELL, AY + (r1 + 1) * CELL];
    return [AX + (c0 + 1) * CELL, AY + r0 * CELL, AX + c1 * CELL, AY + (r1 + 1) * CELL];
  }
  function validLine(k, v) {
    if (k === 'row') return v >= 0 && v < ROWS;
    if (k === 'col') return v >= 0 && v < COLS;
    return lineCells(k, v).length >= 3;
  }

  /* ---------- fairness: time-aware search over the grid ----------
     Time is cut into steps of K.DT, the time the craft needs to cross one whole
     cell at 85% of its speed. In each step the craft either stays in its cell
     or moves to a side neighbour, and counts as standing in BOTH cells for the
     whole step. A beam blocks its cells from its fire time minus a pad to its
     end plus a pad. Returns alive[c]: can a craft that is in cell c at time t0
     survive every beam scheduled so far. New patterns are checked from
     t0 = now + K.REACT, with the craft held in its cell until then: the player
     gets a reaction time before they have to start moving. */
  function solve(lasers, now, full) {
    var act = [], i, j, k, L, tEnd = now;
    for (i = 0; i < lasers.length; i++) { L = lasers[i]; if (L.f1 + K.PAD > now) { act.push(L); tEnd = Math.max(tEnd, L.f1 + K.PAD); } }
    var a0 = new Uint8Array(N);
    if (!act.length) { a0.fill(1); return full ? { a0: a0, a1: a0, b0: new Uint8Array(N) } : a0; }
    var steps = Math.ceil((tEnd - now) / K.DT) + 1;
    var blocked = new Uint8Array(steps * N);
    for (i = 0; i < act.length; i++) {
      L = act[i];
      var s = L.f0 - K.PAD - now, e = L.f1 + K.PAD - now;
      for (k = 0; k < steps; k++) {
        var ta = k * K.DT, tb = ta + K.DT;
        if (ta < e && tb > s) for (j = 0; j < L.cells.length; j++) blocked[k * N + L.cells[j]] = 1;
      }
    }
    var next = new Uint8Array(N), cur = new Uint8Array(N), a1 = null, tmp;
    next.fill(1);
    for (k = steps - 1; k >= 0; k--) {
      var off = k * N;
      for (i = 0; i < N; i++) {
        if (blocked[off + i]) { cur[i] = 0; continue; }
        var ok = next[i];
        if (!ok) { var nb = NB[i]; for (j = 0; j < nb.length; j++) if (!blocked[off + nb[j]] && next[nb[j]]) { ok = 1; break; } }
        cur[i] = ok;
      }
      if (k === 1 && full) a1 = new Uint8Array(cur);
      tmp = next; next = cur; cur = tmp;
    }
    if (!full) return next;
    return { a0: next, a1: a1 || new Uint8Array(N).fill(1), b0: blocked.subarray(0, N) };
  }

  /* cells hit by a beam between now and now + K.REACT (the craft is held still then) */
  function holdMask(lasers, now) {
    var m = new Uint8Array(N);
    for (var i = 0; i < lasers.length; i++) {
      var L = lasers[i];
      if (L.f0 - K.PAD < now + K.REACT && L.f1 + K.PAD > now) for (var j = 0; j < L.cells.length; j++) m[L.cells[j]] = 1;
    }
    return m;
  }
  /* survivable cells for a player who only starts reacting at now + K.REACT */
  function reactAlive(lasers, now) {
    var a = solve(lasers, now + K.REACT), h = holdMask(lasers, now);
    for (var i = 0; i < N; i++) if (h[i]) a[i] = 0;
    return a;
  }

  /* ---------- patterns ---------- */
  var PATTERNS = [
    { id: 'line', lv: 0, w: 3 }, { id: 'pair', lv: 1, w: 2.2 }, { id: 'cross', lv: 2, w: 2 }, { id: 'diag', lv: 2, w: 2 },
    { id: 'bars', lv: 3, w: 1.4 }, { id: 'x', lv: 4, w: 1.6 }, { id: 'sweep', lv: 4, w: 1.1 }, { id: 'box', lv: 5, w: 1.3 },
    { id: 'rain', lv: 6, w: 1.5 }, { id: 'combo', lv: 7, w: 1.7 }, { id: 'lattice', lv: 8, w: 1 }
  ];
  var UNLOCK = { 1: 'PAIRS + MINES', 2: 'CROSSES + DIAGONALS', 3: 'BARS', 4: 'X-FIRE + SWEEPS', 5: 'CAGES', 6: 'LASER RAIN', 7: 'COMBOS', 8: 'LATTICE' };

  function warnFor(L) { return Math.max(0.6, 1.25 - 0.058 * L); }
  function near(r, v, spread, lo, hi) { return C(v + r.int(-spread, spread), lo, hi); }
  function build(id, L, r, fr, fc) {
    var out = [], i, v, k, a, b;
    var aim = r() < 0.7; /* aim at the focus cell most of the time */
    switch (id) {
      case 'line':
        if (r() < 0.5) out.push({ k: 'row', v: aim ? near(r, fr, 1, 0, ROWS - 1) : r.int(0, ROWS - 1) });
        else out.push({ k: 'col', v: aim ? near(r, fc, 1, 0, COLS - 1) : r.int(0, COLS - 1) });
        break;
      case 'pair':
        k = r() < 0.5 ? 'row' : 'col';
        var mx = k === 'row' ? ROWS - 1 : COLS - 1, f = k === 'row' ? fr : fc;
        a = aim ? near(r, f, 1, 0, mx) : r.int(0, mx); b = a + (r() < 0.5 ? -1 : 1) * r.int(2, 4);
        if (b < 0 || b > mx) b = a + (b < 0 ? 1 : -1) * r.int(2, 4);
        out.push({ k: k, v: a }); out.push({ k: k, v: C(b, 0, mx) });
        break;
      case 'cross':
        out.push({ k: 'row', v: near(r, fr, 1, 0, ROWS - 1) }); out.push({ k: 'col', v: near(r, fc, 1, 0, COLS - 1) });
        break;
      case 'diag':
        k = r() < 0.5 ? 'diag' : 'anti';
        v = (k === 'diag' ? fc - fr : fc + fr) + r.int(-1, 1);
        out.push({ k: k, v: v });
        if (L >= 5 && r() < 0.5) out.push({ k: k, v: v + (r() < 0.5 ? 3 : -3) });
        break;
      case 'bars':
        k = r() < 0.55 ? 'row' : 'col'; var par = r.int(0, 1), lim = k === 'row' ? ROWS : COLS;
        for (i = par; i < lim; i += 2) out.push({ k: k, v: i });
        break;
      case 'x':
        a = fc - fr + r.int(-1, 1); b = fc + fr + r.int(-1, 1);
        out.push({ k: 'diag', v: a }); out.push({ k: 'anti', v: b });
        break;
      case 'sweep':
        k = r() < 0.6 ? 'row' : 'col'; var n = k === 'row' ? ROWS : COLS, rev = r() < 0.5;
        var stag = Math.max(0.32, 0.48 - 0.012 * L), gap = r.int(1, n - 2);
        for (i = 0; i < n; i++) { var idx = rev ? n - 1 - i : i; if (idx === gap) continue; out.push({ k: k, v: idx, off: i * stag }); }
        break;
      case 'box':
        var r1 = fr - r.int(1, 2), r2 = fr + r.int(1, 2), c1 = fc - r.int(1, 2), c2 = fc + r.int(1, 2);
        [['row', r1], ['row', r2], ['col', c1], ['col', c2]].forEach(function (q) { if (validLine(q[0], q[1])) out.push({ k: q[0], v: q[1] }); });
        break;
      case 'rain':
        var cnt = 4 + Math.min(3, Math.floor((L - 6) / 2)) + r.int(0, 1);
        for (i = 0; i < cnt; i++) {
          k = r.pick(['row', 'col', 'row', 'col', 'diag', 'anti']);
          v = k === 'row' ? r.int(0, ROWS - 1) : k === 'col' ? r.int(0, COLS - 1) : k === 'diag' ? r.int(-6, 4) : r.int(3, 13);
          out.push({ k: k, v: v, off: i * Math.max(0.22, 0.34 - 0.01 * L) });
        }
        break;
      case 'combo':
        var p1 = r.pick(['line', 'pair', 'cross', 'diag', 'x']), p2 = r.pick(['line', 'diag', 'pair', 'cross']);
        out = build(p1, L, r, fr, fc);
        var later = r() < 0.5 ? 0 : 0.5;
        build(p2, L, r, fr, fc).forEach(function (q) { q.off = (q.off || 0) + later; out.push(q); });
        break;
      case 'lattice':
        var pc = r.int(0, 1), pr = r.int(0, 2);
        for (i = pc; i < COLS; i += 2) out.push({ k: 'col', v: i });
        for (i = pr; i < ROWS; i += 3) out.push({ k: 'row', v: i, off: 0.6 });
        break;
    }
    return out.filter(function (q) { return validLine(q.k, q.v); });
  }
  function pickPattern(r, L) {
    var pool = PATTERNS.filter(function (p) { return p.lv <= L; }), tot = 0, i;
    for (i = 0; i < pool.length; i++) tot += pool[i].w * (pool[i].lv === Math.min(L, 8) && L > 0 ? 1.6 : 1);
    var x = r() * tot;
    for (i = 0; i < pool.length; i++) { x -= pool[i].w * (pool[i].lv === Math.min(L, 8) && L > 0 ? 1.6 : 1); if (x <= 0) return pool[i].id; }
    return pool[pool.length - 1].id;
  }
  var lid = 0;
  function makeLasers(defs, now, warn, pid, vol) {
    var seen = {}, out = [];
    for (var i = 0; i < defs.length; i++) {
      var d = defs[i], key = d.k + d.v + '@' + (d.off || 0);
      if (seen[key]) continue; seen[key] = 1;
      var cells = lineCells(d.k, d.v), e = lineEnds(d.k, d.v, cells), f0 = now + warn + (d.off || 0);
      out.push({ id: ++lid, k: d.k, v: d.v, cells: cells, x1: e[0], y1: e[1], x2: e[2], y2: e[3], born: now, f0: f0, f1: f0 + K.FIRE, fired: false, pid: pid, vol: vol, graze: false });
    }
    return out;
  }
  function gapAfter(L, lasers, now) {
    var last = now; for (var i = 0; i < lasers.length; i++) last = Math.max(last, lasers[i].f0);
    var spread = last - now - warnFor(L);
    return Math.max(0.42, 1.5 - 0.1 * L) + spread * 0.55 + Math.min(0.5, lasers.length * 0.05);
  }
  /* Try patterns until one keeps a safe path open. starts: cells that must stay
     survivable (the player's cell, or every survivable cell in Today's run). */
  function tryVolley(r, L, now, existing, starts, fr, fc, vol, wmul) {
    var warn = warnFor(L) * (wmul || 1);
    for (var tries = 0; tries < 10; tries++) {
      var pid = tries < 7 ? pickPattern(r, L) : (tries < 9 ? 'line' : 'diag');
      var lasers = makeLasers(build(pid, L, r, fr, fc), now, warn, pid, vol);
      if (!lasers.length) continue;
      var alive = reactAlive(existing.concat(lasers), now);
      var ok = true;
      for (var i = 0; i < starts.length; i++) if (!alive[starts[i]]) { ok = false; break; }
      if (ok) return lasers;
    }
    return null;
  }

  /* Today's run: the whole 90 s schedule is built up front from the day's seed,
     so everyone faces the same beams, cores and mines. Each volley must keep
     every survivable cell survivable. */
  function buildDaily(r) {
    var sched = [], all = [], t = 1.2, vol = 0, guard = 0;
    while (t < K.DAILY_T - 0.9 && guard++ < 600) {
      var L = Math.min(8, Math.floor(t / 11));
      var before = reactAlive(all, t), starts = [];
      for (var i = 0; i < N; i++) if (before[i]) starts.push(i);
      var f = r.int(0, N - 1);
      var lasers = tryVolley(r, L, t, all, starts, Math.floor(f / COLS), f % COLS, ++vol);
      if (!lasers) { t += 0.15; continue; }
      sched.push({ t: t, lasers: lasers });
      all = all.concat(lasers).filter(function (q) { return q.f1 + 1 > t; });
      t += gapAfter(L, lasers, t);
    }
    var cores = [];
    for (var ct = 2.2; ct < K.DAILY_T - 2; ct += 2.6 + r() * 1.2) cores.push({ t: ct, cell: r.int(0, N - 1) });
    var mines = [];
    [12, 26, 40, 52, 62, 72, 80].forEach(function (mt) { mines.push({ t: mt + r() * 2, side: r.int(0, 3), u: r() }); });
    return { sched: sched, cores: cores, mines: mines };
  }

  /* ---------- run state ---------- */
  var S;
  function newRun(g) {
    S = {
      p: { x: cx(3) + CELL / 2, y: cy(6), vx: 0, vy: 0, fx: 0, fy: -1, inv: 0, trail: [] },
      t: 0, lasers: [], mines: [], cores: [], mineSpawns: [], pulses: [], sparks: [],
      nextVol: 1.2, vol: 0, phase: 0, easy: false, started: false, banner: 'SURVIVE', bannerSub: 'Beams fire where the lines glow', bannerT: 2.2,
      dash: null, dashCd: 0, dashReady: true, dead: false, deadT: 0, cause: '',
      streak: 1, cores_n: 0, grazes: 0, minesPopped: 0, beams: 0, survAcc: 0,
      nextCore: 2.2, nextMine: 16, coreIdx: 0, mineIdx: 0, volIdx: 0, fireMask: new Uint8Array(N),
      drag: null, pend: { x: 0, y: 0 }, mouseSteer: false, aim: null, lastTap: 0, lastTapX: 0, lastTapY: 0,
      zapT: 0, won: false, demo: 0, idleT: 0,
      shield: SHIELD, hurtT: 0, hits: 0, cleared: false, mineTip: false, shieldPop: 0
    };
    S.daily = g.mode === 'daily' ? buildDaily(g.rng) : null;
    /* a player's first runs in Endless open with a short warm-up: the first
       beam comes a little later and, for the first WARM_T seconds, beams
       glow longer before they fire. Today's run is never changed. */
    S.easy = !S.daily && TA.store.get('tinyarcade_plays_grid-dodge', 0) <= 3;
    if (S.easy) S.nextVol = 2.4;
    g.stat('time', '0:00');
    g.stat('streak', 'x1');
  }
  function level(g) { return g.mode === 'daily' ? Math.min(8, Math.floor(S.t / 11)) : Math.min(12, Math.floor(S.t / K.PHASE_T)); }
  function fmt(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); }

  /* ---------- dash ---------- */
  function tryDash(g, dx, dy) {
    if (S.dead || S.dash) return;
    if (S.dashCd > 0) { g.sfx('miss'); return; }
    var p = S.p, l = Math.hypot(dx, dy);
    if (l < 0.001) { dx = p.fx; dy = p.fy; l = Math.hypot(dx, dy) || 1; }
    dx /= l; dy /= l;
    S.dash = { dx: dx, dy: dy, t: 0 }; p.inv = K.DASH_INV; S.dashCd = K.DASH_CD; S.dashReady = false;
    p.fx = dx; p.fy = dy;
    g.sfx('dash'); g.buzz(8);
    g.fx.spray(p.x, p.y, COL.cyan, 12, Math.atan2(-dy, -dx), 0.9, 260);
  }

  /* ---------- update ---------- */
  function spawnCore(g, cell) {
    S.cores.push({ x: cx(cell % COLS), y: cy(Math.floor(cell / COLS)), life: 6.5, max: 6.5, t: 0 });
    g.fx.ring(cx(cell % COLS), cy(Math.floor(cell / COLS)), COL.gold, 26, 0.35);
  }
  function edgePoint(side, u) {
    if (side === 0) return { x: AX + 12 + u * (AW - 24), y: AY + 12 };
    if (side === 1) return { x: AX + AW - 12, y: AY + 12 + u * (AH - 24) };
    if (side === 2) return { x: AX + 12 + u * (AW - 24), y: AY + AH - 12 };
    return { x: AX + 12, y: AY + 12 + u * (AH - 24) };
  }
  function spawnMine(g, side, u) {
    var pt = edgePoint(side, u), tries = 0;
    while (TA.dist(pt.x, pt.y, S.p.x, S.p.y) < 170 && tries++ < 8) { side = (side + 1) % 4; pt = edgePoint(side, 1 - u); }
    S.mineSpawns.push({ x: pt.x, y: pt.y, t: 0, dur: 1.4 });
    g.sfx('tick');
    if (!S.mineTip) {
      S.mineTip = true;
      g.fx.text(C(pt.x, 110, W - 110), C(pt.y + (pt.y < AY + AH / 2 ? 34 : -34), AY + 20, AY + AH - 20), 'NEW: MINE · dash through to pop it', COL.violet, 14);
      g.fx.ring(pt.x, pt.y, COL.violet, 40, 0.6);
    }
  }

  function hurt(g, cause, mi) {
    if (S.dead || S.hurtT > 0) return;
    if (S.shield <= 1) { S.shield = 0; die(g, cause); return; }
    S.shield--; S.hits++; S.hurtT = HURT_T; S.shieldPop = 0.5; S.streak = 1;
    var p = S.p;
    if (mi != null && S.mines[mi]) { var m = S.mines[mi]; g.fx.burst(m.x, m.y, COL.violet, 16, 200, 2.6); S.mines.splice(mi, 1); }
    g.fx.burst(p.x, p.y, COL.pink, 22, 260, 3); g.fx.ring(p.x, p.y, COL.cyan, 46, 0.4); g.fx.ring(p.x, p.y, COL.white, 26, 0.25);
    g.fx.flash('#F472B6', 0.28); g.fx.shake(9, 0.3); g.fx.hitstop(0.06);
    g.fx.text(C(p.x, 80, W - 80), p.y - 30, 'SHIELD HIT · ' + S.shield + ' LEFT', COL.pink, 16);
    g.sfx('hurt'); g.buzz([30, 30, 50]);
    TA.tone({ f: 660, f2: 220, d: 0.25, type: 'square', v: 0.08 });
    g.stat('streak', 'x1');
  }
  function clearGrid(g) {
    S.cleared = true; S.shield = SHIELD; S.shieldPop = 0.8;
    g.addScore(CLEAR_BONUS);
    S.banner = 'GRID CLEARED!'; S.bannerSub = '+' + CLEAR_BONUS + ' · SHIELD FULL · OVERTIME'; S.bannerT = 3;
    g.fx.flash('#FFD166', 0.35); g.fx.shake(6, 0.3);
    g.fx.burst(S.p.x, S.p.y, COL.gold, 40, 340, 3.4, 0.9); g.fx.ring(W / 2, AY + AH / 2, COL.gold, 260, 0.8);
    g.fx.text(W / 2, AY + AH / 2, '+' + CLEAR_BONUS, COL.gold, 32);
    g.sfx('win');
    [0, 2, 4, 7, 9].forEach(function (k, i) { TA.tone({ f: TA.note(k, 392), d: 0.18, type: 'triangle', v: 0.12, at: i * 0.07 }); });
  }

  function die(g, cause) {
    if (S.dead) return;
    S.dead = true; S.deadT = 0; S.cause = cause; g.timeScale = 0.35;
    for (var i = 0; i < S.lasers.length; i++) { var L = S.lasers[i]; if (S.t >= L.f0 && S.t < L.f1) L.killer = true; }
    var p = S.p;
    g.fx.burst(p.x, p.y, COL.cyan, 46, 360, 3.6); g.fx.burst(p.x, p.y, COL.pink, 24, 260, 3);
    g.fx.ring(p.x, p.y, COL.white, 90, 0.5); g.fx.flash('#F472B6', 0.45); g.fx.shake(12, 0.45); g.fx.hitstop(0.08);
    g.sfx('hurt'); g.sfx('boom'); g.buzz([40, 30, 80]);
  }

  function finish(g) {
    var won = S.won;
    g.timeScale = 1;
    var L = level(g) + 1;
    g.over({
      title: won ? 'Survived!' : S.cleared ? 'Overtime over' : 'Game Over',
      message: won ? 'You lasted all 90 seconds of today\'s pattern.' : (S.cause === 'mine' ? 'A mine caught you after ' + fmt(S.t) + '.' : 'A beam caught you after ' + fmt(S.t) + '.'),
      stats: [['Time', fmt(S.t)], ['Phase', L], ['Cores', S.cores_n], ['Close calls', S.grazes]],
      delay: won ? 500 : 250
    });
  }

  function fireLaser(g, L) {
    L.fired = true; S.beams++;
    var big = L.cells.length;
    if (S.zapT <= 0) {
      TA.tone({ f: 1100, f2: 140, d: 0.22, type: 'sawtooth', v: 0.09 });
      TA.tone({ noise: true, f: 5000, f2: 900, d: 0.16, v: 0.08, hp: true });
      S.zapT = 0.06;
    }
    g.fx.shake(2.5 + Math.min(3, big * 0.3), 0.14);
    for (var i = 0; i < 3; i++) {
      var c = L.cells[Math.floor(Math.random() * L.cells.length)];
      g.fx.burst(cx(c % COLS), cy(Math.floor(c / COLS)), COL.pink, 4, 160, 2.2, 0.4);
    }
    g.fx.ring(L.x1, L.y1, COL.pink, 22, 0.3); g.fx.ring(L.x2, L.y2, COL.pink, 22, 0.3);
    S.pulses.push({ x: (L.x1 + L.x2) / 2, y: (L.y1 + L.y2) / 2, t: 0 });
  }

  function update(g, dt) {
    var p = S.p, i, j, L, m;
    S.t += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.zapT > 0) S.zapT -= dt;
    for (i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += dt; if (S.pulses[i].t > 0.8) S.pulses.splice(i, 1); }
    for (i = p.trail.length - 1; i >= 0; i--) { p.trail[i].a -= dt * 4; if (p.trail[i].a <= 0) p.trail.splice(i, 1); }

    if (S.dead) {
      S.deadT += dt;
      updateLasers(g, dt, true);
      updateMines(g, dt, true);
      if (S.deadT > 0.42) finish(g);
      return;
    }

    var lv = level(g);
    if (lv > S.phase) {
      S.phase = lv;
      S.banner = 'PHASE ' + (lv + 1); S.bannerSub = UNLOCK[lv] ? UNLOCK[lv] + ' ONLINE' : 'FASTER WARNINGS'; S.bannerT = 1.8;
      if (!S.daily && lv + 1 === FINAL_PHASE) { S.banner = 'FINAL PHASE'; S.bannerSub = 'SURVIVE ' + K.PHASE_T + ' S TO CLEAR THE GRID'; S.bannerT = 2.4; }
      if (!S.daily && lv === FINAL_PHASE && !S.cleared) clearGrid(g);
      else { g.sfx('power'); g.fx.flash('#8B5CF6', 0.12); }
    }

    /* survival score */
    S.survAcc += dt * 10;
    if (S.survAcc >= 1) { var pts = Math.floor(S.survAcc); S.survAcc -= pts; g.addScore(pts); }
    g.stat('time', g.mode === 'daily' ? fmt(K.DAILY_T - S.t) : fmt(S.t));

    /* dash cooldown */
    if (S.dashCd > 0) { S.dashCd -= dt; if (S.dashCd <= 0 && !S.dashReady) { S.dashReady = true; g.sfx('tick'); g.fx.ring(p.x, p.y, COL.cyan, 22, 0.25); } }
    if (p.inv > 0) p.inv -= dt;
    if (S.hurtT > 0) S.hurtT -= dt;
    if (S.shieldPop > 0) S.shieldPop -= dt;

    /* movement */
    if (S.dash) {
      var d = S.dash, sp = K.DASH_D / K.DASH_T;
      d.t += dt;
      p.x += d.dx * sp * dt; p.y += d.dy * sp * dt;
      p.vx = d.dx * K.SPEED; p.vy = d.dy * K.SPEED;
      p.trail.push({ x: p.x, y: p.y, a: 1, dash: true });
      if (d.t >= K.DASH_T) S.dash = null;
    } else {
      var ax = 0, ay = 0, k = g.keys;
      if (k.ArrowLeft || k.KeyA) ax -= 1;
      if (k.ArrowRight || k.KeyD) ax += 1;
      if (k.ArrowUp || k.KeyW) ay -= 1;
      if (k.ArrowDown || k.KeyS) ay += 1;
      var rate = 1 - Math.exp(-20 * dt);
      if (ax || ay) {
        var al = Math.hypot(ax, ay); ax /= al; ay /= al;
        S.mouseSteer = false;
        p.vx = TA.lerp(p.vx, ax * K.SPEED, rate); p.vy = TA.lerp(p.vy, ay * K.SPEED, rate);
        p.x += p.vx * dt; p.y += p.vy * dt;
      } else if (S.drag) {
        var pl = Math.hypot(S.pend.x, S.pend.y), mv = Math.min(pl, K.DRAG_MAX * dt);
        if (pl > 0.01) {
          var ux = S.pend.x / pl, uy = S.pend.y / pl;
          p.x += ux * mv; p.y += uy * mv; S.pend.x -= ux * mv; S.pend.y -= uy * mv;
          p.vx = ux * mv / dt; p.vy = uy * mv / dt;
        } else { p.vx *= 0.5; p.vy *= 0.5; }
      } else if (S.mouseSteer && S.aim) {
        var mx = S.aim.x - p.x, my = S.aim.y - p.y, ml = Math.hypot(mx, my);
        var want = Math.min(K.SPEED * 1.15, ml * 9);
        if (ml > 1) { p.vx = TA.lerp(p.vx, mx / ml * want, rate); p.vy = TA.lerp(p.vy, my / ml * want, rate); }
        else { p.vx = 0; p.vy = 0; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      } else {
        p.vx *= Math.exp(-14 * dt); p.vy *= Math.exp(-14 * dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      var spd = Math.hypot(p.vx, p.vy);
      if (spd > 30) { p.fx = p.vx / spd; p.fy = p.vy / spd; }
      if (spd > 40 && Math.random() < 0.6) p.trail.push({ x: p.x, y: p.y, a: 0.8 });
    }
    p.x = C(p.x, AX + K.R, AX + AW - K.R); p.y = C(p.y, AY + K.R, AY + AH - K.R);
    if (p.trail.length > 18) p.trail.splice(0, p.trail.length - 18);

    /* volleys */
    var pc = cellAt(p.x, p.y);
    if (S.daily) {
      var sc = S.daily.sched;
      while (S.volIdx < sc.length && sc[S.volIdx].t <= S.t) { addVolley(g, sc[S.volIdx].lasers); S.volIdx++; }
    } else if (S.t >= S.nextVol) {
      var live = S.lasers.filter(function (q) { return q.f1 + K.PAD > S.t; });
      var here = reactAlive(live, S.t);
      if (!here[pc]) S.nextVol = S.t + 0.12; /* already cornered by visible beams: add nothing */
      else {
        /* the player may already be drifting into a neighbouring cell while
           they react, so every survivable cell around them must stay survivable */
        var starts = [pc], r0 = Math.floor(pc / COLS), c0 = pc % COLS;
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
          var rr = r0 + dr, cc = c0 + dc;
          if ((dr || dc) && rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && here[rr * COLS + cc]) starts.push(rr * COLS + cc);
        }
        var warm = S.easy && S.t < WARM_T;
        var nl = tryVolley(g.rng, lv, S.t, live, starts, r0, c0, ++S.vol, warm ? 1.4 : 1);
        if (nl) { addVolley(g, nl); S.nextVol = S.t + gapAfter(lv, nl, S.t) + (warm ? 0.45 : 0); }
        else S.nextVol = S.t + 0.12;
      }
    }

    updateLasers(g, dt, false);

    /* cores */
    if (S.daily) {
      var cs = S.daily.cores;
      while (S.coreIdx < cs.length && cs[S.coreIdx].t <= S.t) { spawnCore(g, cs[S.coreIdx].cell); S.coreIdx++; }
    } else if (S.t >= S.nextCore && S.cores.length < (lv >= 6 ? 2 : 1)) {
      var cand = [], tele = teleMask();
      for (i = 0; i < N; i++) {
        var dr = Math.abs(Math.floor(i / COLS) - Math.floor(pc / COLS)), dc = Math.abs(i % COLS - pc % COLS);
        if (dr + dc >= 2 && dr + dc <= 6 && !tele[i]) cand.push(i);
      }
      if (cand.length) spawnCore(g, cand[Math.floor(g.rng() * cand.length)]);
      S.nextCore = S.t + 2.6 + g.rng() * 1.4;
    }
    for (i = S.cores.length - 1; i >= 0; i--) {
      var co = S.cores[i]; co.life -= dt; co.t += dt;
      if (TA.dist(co.x, co.y, p.x, p.y) < 22) {
        S.cores.splice(i, 1);
        var cpts = 100 * S.streak; g.addScore(cpts); S.cores_n++;
        g.fx.text(co.x, co.y - 18, '+' + cpts, S.streak > 1 ? COL.gold : COL.white, 16 + S.streak * 2);
        g.fx.burst(co.x, co.y, COL.gold, 18, 240, 2.8); g.fx.ring(co.x, co.y, COL.gold, 40, 0.35);
        g.sfx('coin', Math.min(9, S.streak * 2));
        S.streak = Math.min(5, S.streak + 1); g.stat('streak', 'x' + S.streak);
        if (S.dashCd > 0) { S.dashCd = 0; S.dashReady = true; g.fx.ring(p.x, p.y, COL.cyan, 30, 0.3); }
        continue;
      }
      if (co.life <= 0) {
        S.cores.splice(i, 1); g.fx.burst(co.x, co.y, 'rgba(255,209,102,0.6)', 8, 90, 2);
        if (S.streak > 1) { S.streak = 1; g.stat('streak', 'x1'); g.fx.text(co.x, co.y, 'streak lost', '#9aa3c7', 13); g.sfx('miss'); }
      }
    }

    /* mines */
    if (S.daily) {
      var ms = S.daily.mines;
      while (S.mineIdx < ms.length && ms[S.mineIdx].t <= S.t) { if (S.mines.length + S.mineSpawns.length < K.MAX_MINES) spawnMine(g, ms[S.mineIdx].side, ms[S.mineIdx].u); S.mineIdx++; }
    } else if (S.t >= S.nextMine) {
      var cap = Math.min(K.MAX_MINES, 1 + Math.floor((S.t - 16) / 24));
      if (S.mines.length + S.mineSpawns.length < cap) spawnMine(g, g.rng.int(0, 3), g.rng());
      S.nextMine = S.t + Math.max(4, 8 - lv * 0.35);
    }
    updateMines(g, dt, false);

    /* hits */
    if (!S.dash && p.inv <= 0) {
      var mask = S.fireMask;
      if (S.hurtT <= 0 && mask[pc]) {
        var lx = p.x - AX - (pc % COLS) * CELL, ly = p.y - AY - Math.floor(pc / COLS) * CELL;
        if (lx > K.INSET && lx < CELL - K.INSET && ly > K.INSET && ly < CELL - K.INSET) { hurt(g, 'beam'); if (S.dead) return; }
      }
      for (i = 0; i < S.mines.length && S.hurtT <= 0; i++) {
        m = S.mines[i];
        if (TA.dist(m.x, m.y, p.x, p.y) < K.R + K.MINE_R - 3) { hurt(g, 'mine', i); if (S.dead) return; break; }
      }
    } else {
      for (i = S.mines.length - 1; i >= 0; i--) {
        m = S.mines[i];
        if (TA.dist(m.x, m.y, p.x, p.y) < K.R + K.MINE_R + 4) { popMine(g, i, 60, 'DASH POP'); }
      }
    }

    if (S.daily && S.t >= K.DAILY_T) {
      S.won = true; g.addScore(K.DAILY_BONUS);
      g.fx.text(W / 2, H / 2, '+' + K.DAILY_BONUS, COL.gold, 30); g.fx.flash('#FFD166', 0.3);
      finish(g);
    }
  }

  function addVolley(g, lasers) {
    for (var i = 0; i < lasers.length; i++) S.lasers.push(lasers[i]);
    TA.tone({ f: 280, f2: 560, d: 0.12, type: 'sine', v: 0.07 });
  }
  function teleMask() {
    var m = new Uint8Array(N);
    for (var i = 0; i < S.lasers.length; i++) { var L = S.lasers[i]; if (L.f1 > S.t) for (var j = 0; j < L.cells.length; j++) m[L.cells[j]] = 1; }
    return m;
  }

  function updateLasers(g, dt, quiet) {
    var mask = S.fireMask, i, j, L, p = S.p;
    mask.fill(0);
    for (i = S.lasers.length - 1; i >= 0; i--) {
      L = S.lasers[i];
      if (!L.fired && S.t >= L.f0) { if (quiet) L.fired = true; else fireLaser(g, L); }
      if (S.t >= L.f0 && S.t < L.f1) for (j = 0; j < L.cells.length; j++) mask[L.cells[j]] = 1;
      if (S.t >= L.f1 && !L.graze && !quiet && !S.dead) {
        L.graze = true;
        /* close call: you sat right beside this beam while it fired */
        var pc = cellAt(p.x, p.y), r0 = Math.floor(pc / COLS), c0 = pc % COLS, close = false;
        for (j = 0; j < L.cells.length && !close; j++) {
          var cc = L.cells[j], dr = Math.abs(Math.floor(cc / COLS) - r0), dc = Math.abs(cc % COLS - c0);
          if (dr + dc === 1) close = true;
        }
        if (close && S.lastGrazeVol !== L.vol) {
          S.lastGrazeVol = L.vol; S.grazes++; g.addScore(25);
          g.fx.text(p.x, p.y - 22, 'CLOSE +25', COL.cyan, 14); g.sfx('whoosh');
        }
      }
      if (S.t > L.f1 + 0.35 && !L.killer) S.lasers.splice(i, 1);
    }
  }

  function popMine(g, i, pts, label) {
    var m = S.mines[i]; S.mines.splice(i, 1); S.minesPopped++;
    g.addScore(pts);
    g.fx.burst(m.x, m.y, COL.violet, 20, 260, 3); g.fx.burst(m.x, m.y, COL.pink, 10, 200, 2.4);
    g.fx.ring(m.x, m.y, COL.violet, 46, 0.35); g.fx.shake(5, 0.18);
    g.fx.text(m.x, m.y - 16, label + ' +' + pts, '#c9b4ff', 14);
    g.sfx('pop', 4); g.sfx('hit');
  }

  function updateMines(g, dt, frozen) {
    var p = S.p, i, j, m;
    for (i = S.mineSpawns.length - 1; i >= 0; i--) {
      var s = S.mineSpawns[i]; s.t += dt;
      if (s.t >= s.dur && !frozen) {
        S.mines.push({ x: s.x, y: s.y, vx: 0, vy: 0, t: 0, rot: 0 });
        S.mineSpawns.splice(i, 1); g.fx.ring(s.x, s.y, COL.violet, 30, 0.3); g.sfx('blip');
      }
    }
    var lv = level(g), spd = Math.min(78, 44 + lv * 3);
    for (i = S.mines.length - 1; i >= 0; i--) {
      m = S.mines[i]; m.t += dt; m.rot += dt * 2;
      if (!frozen) {
        var dx = p.x - m.x, dy = p.y - m.y, dl = Math.hypot(dx, dy) || 1;
        var tx = dx / dl * spd, ty = dy / dl * spd;
        for (j = 0; j < S.mines.length; j++) {
          if (j === i) continue;
          var o = S.mines[j], ox = m.x - o.x, oy = m.y - o.y, od = Math.hypot(ox, oy);
          if (od > 0 && od < 44) { tx += ox / od * 60; ty += oy / od * 60; }
        }
        m.vx = TA.lerp(m.vx, tx, 1 - Math.exp(-1.4 * dt)); m.vy = TA.lerp(m.vy, ty, 1 - Math.exp(-1.4 * dt));
        m.x += m.vx * dt; m.y += m.vy * dt;
        m.x = C(m.x, AX + K.MINE_R, AX + AW - K.MINE_R); m.y = C(m.y, AY + K.MINE_R, AY + AH - K.MINE_R);
      }
      if (!frozen && S.fireMask[cellAt(m.x, m.y)]) popMine(g, i, 40, 'ZAPPED');
    }
  }

  /* ---------- start-screen demo ---------- */
  function demo(g, dt) {
    S.idleT += dt; S.t += dt;
    var p = S.p;
    p.x = W / 2 + Math.sin(S.idleT * 0.9) * 120; p.y = AY + AH * 0.55 + Math.sin(S.idleT * 1.3) * 120;
    var pc = cellAt(p.x, p.y);
    if (S.t >= S.nextVol) {
      var r = Math.random, k = r() < 0.5 ? 'row' : r() < 0.5 ? 'col' : (r() < 0.5 ? 'diag' : 'anti');
      var v = k === 'row' ? Math.floor(r() * ROWS) : k === 'col' ? Math.floor(r() * COLS) : k === 'diag' ? Math.floor(r() * 11) - 6 : 3 + Math.floor(r() * 10);
      if (validLine(k, v) && lineCells(k, v).indexOf(pc) < 0) S.lasers.push(makeLasers([{ k: k, v: v }], S.t, 1.1, 'demo', 0)[0]);
      S.nextVol = S.t + 0.7;
    }
    var mask = S.fireMask; mask.fill(0);
    for (var i = S.lasers.length - 1; i >= 0; i--) {
      var L = S.lasers[i];
      if (S.t >= L.f0 && S.t < L.f1) for (var j = 0; j < L.cells.length; j++) mask[L.cells[j]] = 1;
      if (S.t > L.f1 + 0.35) S.lasers.splice(i, 1);
    }
    for (i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += dt; if (S.pulses[i].t > 0.8) S.pulses.splice(i, 1); }
  }

  /* ---------- draw ---------- */
  function drawBg(g, ctx) {
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
    var gr = ctx.createRadialGradient(W / 2, AY + AH / 2, 40, W / 2, AY + AH / 2, 420);
    gr.addColorStop(0, '#141a36'); gr.addColorStop(1, '#0a0d19');
    ctx.fillStyle = gr; ctx.fillRect(AX, AY, AW, AH);
    var t = S.t, i;
    /* grid */
    ctx.lineWidth = 1;
    for (i = 0; i <= COLS; i++) {
      ctx.strokeStyle = 'rgba(77,141,255,' + (i === 0 || i === COLS ? 0 : 0.16) + ')';
      ctx.beginPath(); ctx.moveTo(AX + i * CELL + 0.5, AY); ctx.lineTo(AX + i * CELL + 0.5, AY + AH); ctx.stroke();
    }
    for (i = 0; i <= ROWS; i++) {
      ctx.strokeStyle = 'rgba(77,141,255,' + (i === 0 || i === ROWS ? 0 : 0.16) + ')';
      ctx.beginPath(); ctx.moveTo(AX, AY + i * CELL + 0.5); ctx.lineTo(AX + AW, AY + i * CELL + 0.5); ctx.stroke();
    }
    /* intersection dots with a slow travelling shimmer */
    for (var r = 1; r < ROWS; r++) for (var c = 1; c < COLS; c++) {
      var a = 0.18 + 0.22 * Math.max(0, Math.sin(t * 1.6 - (r + c) * 0.45));
      ctx.fillStyle = 'rgba(53,217,242,' + a.toFixed(3) + ')';
      ctx.fillRect(AX + c * CELL - 1, AY + r * CELL - 1, 2.5, 2.5);
    }
    /* fire pulses light up the grid */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.pulses.length; i++) {
      var pu = S.pulses[i], k = pu.t / 0.8;
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.22 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, 30 + 300 * TA.ease(k), 0, 6.283); ctx.stroke();
    }
    ctx.restore();
    /* arena frame */
    ctx.save();
    ctx.shadowColor = COL.cyan; ctx.shadowBlur = 12;
    ctx.strokeStyle = 'rgba(53,217,242,' + (0.55 + 0.15 * Math.sin(t * 2)).toFixed(3) + ')'; ctx.lineWidth = 2;
    ctx.strokeRect(AX - 1, AY - 1, AW + 2, AH + 2);
    ctx.restore();
    /* corner brackets */
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 3;
    [[AX - 4, AY - 4, 1, 1], [AX + AW + 4, AY - 4, -1, 1], [AX - 4, AY + AH + 4, 1, -1], [AX + AW + 4, AY + AH + 4, -1, -1]].forEach(function (q) {
      ctx.beginPath(); ctx.moveTo(q[0] + q[2] * 16, q[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + q[3] * 16); ctx.stroke();
    });
  }

  function cellRect(ctx, cell, inset) {
    ctx.rect(AX + (cell % COLS) * CELL + inset, AY + Math.floor(cell / COLS) * CELL + inset, CELL - inset * 2, CELL - inset * 2);
  }

  function drawTelegraphs(ctx) {
    var t = S.t, i, j, L;
    for (i = 0; i < S.lasers.length; i++) {
      L = S.lasers[i];
      if (t >= L.f0) continue;
      var span = L.f0 - L.born, pr = C((t - L.born) / span, 0, 1), left = L.f0 - t;
      var hot = left < 0.22 ? (Math.floor(t * 30) % 2 ? 1 : 0.55) : 1;
      /* charging squares grow to fill each cell at the moment it fires */
      ctx.fillStyle = 'rgba(244,114,182,' + (0.12 + 0.2 * pr * hot).toFixed(3) + ')';
      ctx.beginPath();
      var ins = (CELL / 2 - 3) * (1 - pr) + 3;
      for (j = 0; j < L.cells.length; j++) cellRect(ctx, L.cells[j], ins);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.42 + 0.4 * pr * hot).toFixed(3) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (j = 0; j < L.cells.length; j++) cellRect(ctx, L.cells[j], 3);
      ctx.stroke();
      /* the warning line */
      ctx.save();
      ctx.setLineDash([6, 7]); ctx.lineDashOffset = -t * 40;
      ctx.strokeStyle = 'rgba(255,190,225,' + (0.55 + 0.4 * pr * hot).toFixed(3) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L.x1, L.y1); ctx.lineTo(L.x2, L.y2); ctx.stroke();
      ctx.restore();
      /* emitters at both ends */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, L.x1, L.y1, 10 + 12 * pr, COL.pink, 0.5 + 0.5 * pr * hot);
      glow(ctx, L.x2, L.y2, 10 + 12 * pr, COL.pink, 0.5 + 0.5 * pr * hot);
      ctx.restore();
      ctx.fillStyle = '#ffd6ea';
      ctx.beginPath(); ctx.arc(L.x1, L.y1, 2.5 + 2 * pr, 0, 6.283); ctx.arc(L.x2, L.y2, 2.5 + 2 * pr, 0, 6.283); ctx.fill();
    }
  }

  function drawBeams(ctx) {
    var t = S.t, i, j, L;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.lasers.length; i++) {
      L = S.lasers[i];
      if (t < L.f0) continue;
      var on = t < L.f1, k = on ? (t - L.f0) / K.FIRE : 1 + (t - L.f1) / 0.35;
      var a = on ? 1 - k * 0.25 : Math.max(L.killer ? 0.35 : 0, 1 - (k - 1)) * 0.6;
      if (a <= 0) continue;
      ctx.fillStyle = 'rgba(244,114,182,' + (0.42 * a).toFixed(3) + ')';
      ctx.beginPath();
      for (j = 0; j < L.cells.length; j++) cellRect(ctx, L.cells[j], on ? 1 : 4);
      ctx.fill();
      var wv = on ? 10 - 4 * k : 3;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.55 * a).toFixed(3) + ')'; ctx.lineWidth = wv * 2.4;
      ctx.beginPath(); ctx.moveTo(L.x1, L.y1); ctx.lineTo(L.x2, L.y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,250,' + (0.95 * a).toFixed(3) + ')'; ctx.lineWidth = wv * 0.7;
      ctx.beginPath(); ctx.moveTo(L.x1, L.y1); ctx.lineTo(L.x2, L.y2); ctx.stroke();
      if (on) { glow(ctx, L.x1, L.y1, 26, COL.pink, 0.9); glow(ctx, L.x2, L.y2, 26, COL.pink, 0.9); }
    }
    ctx.restore();
  }

  function drawCores(ctx) {
    var t = S.t;
    for (var i = 0; i < S.cores.length; i++) {
      var co = S.cores[i], blink = co.life < 1.6 && Math.floor(co.life * 8) % 2;
      var pop = TA.ease(co.t * 4), s = (7 + Math.sin(co.t * 5) * 1.2) * pop;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, co.x, co.y, 30 * pop, COL.gold, blink ? 0.35 : 0.8);
      ctx.restore();
      ctx.save(); ctx.translate(co.x, co.y); ctx.rotate(co.t * 1.8);
      ctx.fillStyle = blink ? 'rgba(255,209,102,0.5)' : COL.gold;
      ctx.beginPath(); ctx.moveTo(0, -s * 1.4); ctx.lineTo(s, 0); ctx.lineTo(0, s * 1.4); ctx.lineTo(-s, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(0, 0, s * 0.35, 0, 6.283); ctx.fill();
      ctx.restore();
      /* life ring */
      ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(co.x, co.y, 17, -Math.PI / 2, -Math.PI / 2 + 6.283 * C(co.life / co.max, 0, 1)); ctx.stroke();
    }
  }

  function drawMines(ctx) {
    var t = S.t, p = S.p, i;
    for (i = 0; i < S.mineSpawns.length; i++) {
      var s = S.mineSpawns[i], k = s.t / s.dur;
      ctx.save(); ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(139,92,246,' + (0.4 + 0.5 * Math.abs(Math.sin(t * 12))).toFixed(3) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y, 28 - 16 * k, 0, 6.283); ctx.stroke(); ctx.restore();
    }
    for (i = 0; i < S.mines.length; i++) {
      var m = S.mines[i], d = TA.dist(m.x, m.y, p.x, p.y), urgent = d < 90;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, m.x, m.y, 28, COL.violet, 0.7);
      ctx.restore();
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.rot);
      ctx.strokeStyle = '#b79bff'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var sp = 0; sp < 8; sp++) { var a = sp / 8 * 6.283; ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); }
      ctx.stroke();
      ctx.fillStyle = '#1a1236'; ctx.beginPath(); ctx.arc(0, 0, K.MINE_R - 0.5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = COL.violet; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.restore();
      var bl = Math.sin(m.t * (urgent ? 22 : 7)) > 0;
      ctx.fillStyle = bl ? COL.pink : '#5b2a4a';
      ctx.beginPath(); ctx.arc(m.x, m.y, 3.4, 0, 6.283); ctx.fill();
    }
  }

  function drawCraft(ctx, g) {
    var p = S.p, t = S.t, i;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 1; i < p.trail.length; i++) {
      var a0 = p.trail[i - 1], a1 = p.trail[i];
      if (a1.a <= 0) continue;
      ctx.strokeStyle = 'rgba(53,217,242,' + ((a1.dash ? 0.7 : 0.3) * a1.a).toFixed(3) + ')';
      ctx.lineWidth = (a1.dash ? 12 : 5) * (i / p.trail.length); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
    }
    glow(ctx, p.x, p.y, S.dash ? 40 : 28, COL.cyan, 0.9);
    ctx.restore();
    var blink = (p.inv > 0 && !S.dash && Math.floor(t * 20) % 2 === 0) || (S.hurtT > 0 && Math.floor(t * 14) % 2 === 0);
    var ang = Math.atan2(p.fy, p.fx);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
    ctx.fillStyle = blink ? 'rgba(233,254,255,0.4)' : '#e9feff';
    ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7.5); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 7.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    /* dash ring: full = ready */
    var frac = S.dashCd > 0 ? 1 - S.dashCd / K.DASH_CD : 1;
    ctx.strokeStyle = 'rgba(53,217,242,0.16)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = frac >= 1 ? 'rgba(53,217,242,0.85)' : 'rgba(53,217,242,0.45)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 17, -Math.PI / 2, -Math.PI / 2 + 6.283 * frac); ctx.stroke();
    if (p.inv > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, 21 + Math.sin(t * 40) * 1.5, 0, 6.283); ctx.stroke(); }
  }

  function draw(g, ctx) {
    if (!S) return;
    drawBg(g, ctx);
    drawTelegraphs(ctx);
    drawCores(ctx);
    drawMines(ctx);
    if (!S.dead) drawCraft(ctx, g);
    drawBeams(ctx);
  }

  function drawTop(g, ctx) {
    if (!S) return;
    var playing = g.state() !== 'ready';
    /* HUD strip */
    var daily = g.mode === 'daily', tt = playing ? S.t : 0;
    TA.text(ctx, daily ? fmt(K.DAILY_T - tt) : fmt(tt), AX + 2, 30, 24, COL.white, 'left');
    TA.text(ctx, daily ? 'LEFT' : 'TIME', AX + 2, 54, 11, '#8f9bd0', 'left', '700');
    if (playing && S.bannerT > 0) {
      /* phase banner lives in the HUD so it never hides a warning */
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.min(0.24, Math.max(0, S.bannerT - 1.5) * 0.8);
      ctx.globalAlpha = a;
      TA.text(ctx, S.banner, W / 2, 28, Math.round(24 * sc), COL.white);
      TA.text(ctx, S.bannerSub, W / 2, 56, 12, '#ffb3d9', 'center', '800');
      ctx.globalAlpha = 1;
    } else {
      TA.text(ctx, daily ? 'PHASE ' + (S.phase + 1) : S.cleared ? 'OVERTIME ' + (S.phase + 1 - FINAL_PHASE) : 'PHASE ' + (S.phase + 1) + '/' + FINAL_PHASE, W / 2, 30, 17, S.phase + 1 === FINAL_PHASE && !S.cleared && !daily ? COL.gold : '#c9b4ff');
      /* phase progress */
      var pp = daily ? C(tt / K.DAILY_T, 0, 1) : (S.phase >= 12 ? 1 : (tt % K.PHASE_T) / K.PHASE_T);
      ctx.fillStyle = 'rgba(139,92,246,0.18)'; TA.rrect(ctx, W / 2 - 60, 46, 120, 5, 2.5); ctx.fill();
      ctx.fillStyle = daily ? COL.gold : COL.violet; TA.rrect(ctx, W / 2 - 60, 46, Math.max(5, 120 * pp), 5, 2.5); ctx.fill();
    }
    TA.text(ctx, 'x' + S.streak, AX + AW - 2, 30, 22, S.streak > 1 ? COL.gold : '#c9d6ff', 'right');
    TA.text(ctx, 'CORE STREAK', AX + AW - 2, 54, 11, '#8f9bd0', 'right', '700');
    /* dash label under the arena */
    var ready = S.dashCd <= 0;
    TA.text(ctx, ready ? 'DASH READY' : 'DASH ' + S.dashCd.toFixed(1) + 's', W / 2, AY + AH + 12, 10.5, ready ? COL.cyan : '#6f7aa8', 'center', '800');
    /* shield pips, bottom left */
    TA.text(ctx, 'SHIELD', AX + 2, AY + AH + 12, 10.5, '#8f9bd0', 'left', '800');
    var sp = S.shieldPop > 0 ? 1 + S.shieldPop * 0.8 : 1;
    for (var si = 0; si < SHIELD; si++) {
      var on = si < S.shield, sx = AX + 62 + si * 16, sy = AY + AH + 12;
      ctx.fillStyle = on ? (S.shield === 1 ? COL.pink : COL.cyan) : 'rgba(255,255,255,0.14)';
      ctx.save(); ctx.translate(sx, sy); ctx.scale(sp, sp);
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, -3); ctx.lineTo(4, 3); ctx.lineTo(0, 6); ctx.lineTo(-4, 3); ctx.lineTo(-5, -3); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    /* wreck marker after a crash */
    if (S.dead) {
      var k = C(S.deadT / 0.4, 0, 1), wx = S.p.x, wy = S.p.y;
      ctx.strokeStyle = 'rgba(244,114,182,' + (0.9 - 0.3 * k).toFixed(3) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(wx - 9, wy - 9); ctx.lineTo(wx + 9, wy + 9); ctx.moveTo(wx + 9, wy - 9); ctx.lineTo(wx - 9, wy + 9); ctx.stroke();
      ctx.setLineDash([5, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(wx, wy, 24, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  /* ---------- input + run ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__gridDodge = {
      S: function () { return S; }, K: K, COLS: COLS, ROWS: ROWS, CELL: CELL, AX: AX, AY: AY, N: N, NB: NB,
      solve: solve, reactAlive: reactAlive, cellAt: cellAt, cx: cx, cy: cy, warnFor: warnFor, buildDaily: buildDaily, tryVolley: tryVolley, lineCells: lineCells
    };
  }
  TA.run({
    slug: 'grid-dodge', width: W, height: H, maxScale: 1.25,
    coachAt: 0.17,
    /* beams wait for the player's first touch, click or key */
    waitForInput: true,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new phase every 14 seconds adds patterns. Clear phase 10 to beat the grid, then go for overtime. Your shield takes 3 hits.' },
      { id: 'daily', label: "Today's run", hint: 'Everyone gets the same 90 second laser pattern today. Survive it for +1000.' }
    ],
    seedSalt: 67,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') demo(g, dt);
      else { S.t += dt * 0.35; updateLasers(g, 0, true); updateMines(g, dt * 0.35, true); }
    },
    onMode: function (g) { newRun(g); },
    down: function (g, p, e) {
      var first = !S.started; S.started = true;
      if (e && e.pointerType === 'mouse') {
        S.mouseSteer = true; S.aim = { x: p.x, y: p.y };
        if (!first) tryDash(g, p.x - S.p.x, p.y - S.p.y); /* the click that starts the run is not a dash */
        return;
      }
      S.drag = { x: p.x, y: p.y }; S.pend.x = 0; S.pend.y = 0; S.mouseSteer = false;
    },
    move: function (g, p, dx, dy, e) {
      if (e && e.pointerType === 'mouse') {
        if (!S.aim || Math.hypot(p.x - S.aim.x, p.y - S.aim.y) > 3) S.mouseSteer = true;
        S.aim = { x: p.x, y: p.y };
        return;
      }
      if (S.drag) {
        S.pend.x = C(S.pend.x + dx * 1.3, -90, 90); S.pend.y = C(S.pend.y + dy * 1.3, -90, 90);
        if (Math.hypot(dx, dy) > 0.5) { S.dragFx = dx; S.dragFy = dy; }
      }
    },
    up: function (g, p, info, e) {
      if (e && e.pointerType === 'mouse') return;
      S.drag = null;
      if (info.tap) {
        var now = performance.now();
        if (now - S.lastTap < 320 && Math.hypot(p.x - S.lastTapX, p.y - S.lastTapY) < 70) {
          S.lastTap = 0;
          tryDash(g, S.p.fx, S.p.fy);
        } else { S.lastTap = now; S.lastTapX = p.x; S.lastTapY = p.y; }
      }
    },
    key: function (g, k) {
      var first = !S.started; S.started = true;
      if (!first && (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyJ')) {
        var ax = 0, ay = 0, kk = g.keys;
        if (kk.ArrowLeft || kk.KeyA) ax -= 1; if (kk.ArrowRight || kk.KeyD) ax += 1;
        if (kk.ArrowUp || kk.KeyW) ay -= 1; if (kk.ArrowDown || kk.KeyS) ay += 1;
        tryDash(g, ax || ay ? ax : S.p.fx, ax || ay ? ay : S.p.fy);
      }
    }
  });
})();
