/* Dash Link — a glowing blade on a field of anchor points.
   Tap an anchor to dash to it in a straight line. Every orb your line
   crosses is sliced, and the more you slice in one dash the more each slice
   is worth. Spiked orbs end the run if your line crosses them, the anchor
   you stand on crumbles after a few seconds, and the field speeds up.
   Fairness: every frame the game checks that at least one anchor can be
   reached on a line that stays clear of spikes for a full reaction time
   plus the dash; if none can, it adds a safe anchor before you need it.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var COL = { bg: '#080A12', bg2: '#111522', violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#EEF7FF' };
  var K = {
    BLADE_R: 8,        // blade size for slicing
    GUARD: 34,         // orbs bounce off the resting blade at this distance (+ their radius)
    TAP_R: 58,         // how near a tap must be to an anchor
    REACT: 0.45,       // the fairness check assumes this reaction time...
    DASH_MAX: 0.2,     // ...plus the longest dash
    STEP: 0.04,        // prediction step
    MARGIN: 6,         // extra clearance the fairness check demands
    KILL_K: 0.8,       // spike hit radius = r * KILL_K + BLADE_R / 2
    TOP: 96, BOT: 604, LEFT: 34, RIGHT: 366,
    DAILY_T: 90
  };
  var BASE = { orb: 10, mote: 15, gold: 60 };
  var NAMES = ['', '', 'DOUBLE', 'TRIPLE', 'QUAD', 'PENTA', 'HEXA'];

  /* glow sprites, cached per colour */
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* difficulty: a pure function of run time, so Today's run is the same for everyone */
  function D(t) {
    return {
      lv: 1 + Math.floor(t / 18),
      gap: Math.max(0.3, 1.2 - t * 0.0085),
      speed: 55 + Math.min(175, t * 1.1),
      spikeP: t < 7 ? 0 : Math.min(0.6, 0.16 + t * 0.0038),
      stand: Math.max(1.2, 3.2 - t * 0.016),
      anchors: t < 45 ? 6 : t < 110 ? 5 : 4,
      life: Math.max(4, 9 - t * 0.05),
      cap: Math.min(28, Math.floor(9 + t * 0.16)),
      formP: t < 12 ? 0 : Math.min(0.34, 0.16 + t * 0.002),
      bruteP: t < 40 ? 0 : Math.min(0.35, (t - 40) * 0.006)
    };
  }

  var S;

  function newRun(g) {
    S = {
      p: { x: W / 2, y: 520 }, ang: -Math.PI / 2, cur: null, standT: 3.2, started: false,
      dash: null, anchors: [], pendingA: [], enemies: [], halves: [], trail: [], pulses: [],
      t: 0, nextSpawn: 0.6, lv: 1, streak: 0, mult: 1, slices: 0, bestChain: 0, dashes: 0,
      sel: null, hover: null, kbd: false, dead: null, done: false, banner: '', bannerT: 0, bannerC: '#fff',
      tickT: 0, bumpSnd: 0, seenSpike: false, safeN: 0, blocked: {},
      stats: { rescues: 0, fizzles: 0, minSafe: 99, unsafeFrames: 0 }, idc: 0
    };
    S.arng = TA.rng(Math.floor(g.rng() * 4294967296));
    var first = mkAnchor(W / 2, 520); first.life = 99; first.appear = 1; S.anchors.push(first); S.cur = first;
    var starts = [[110, 400], [290, 400], [200, 300], [90, 230], [310, 230]];
    starts.forEach(function (s) { var a = mkAnchor(s[0], s[1]); a.life = D(0).life + S.arng() * 2; a.appear = 1; S.anchors.push(a); });
    g.stat('level', 1); g.stat('combo', 'x1');
  }

  function mkAnchor(x, y) { S.idc++; return { id: S.idc, x: x, y: y, life: D(S.t).life * (0.85 + S.arng() * 0.3), appear: 0, rescue: false }; }

  /* ---------- geometry ---------- */
  function segDist(x1, y1, x2, y2, cx, cy) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    var t = l2 ? C(((cx - x1) * dx + (cy - y1) * dy) / l2, 0, 1) : 0;
    return Math.hypot(cx - (x1 + t * dx), cy - (y1 + t * dy));
  }
  function killR(e) { return e.r * K.KILL_K + K.BLADE_R * 0.5; }
  function dashDur(len) { return Math.min(K.DASH_MAX, 0.07 + len / 3200); }

  /* one movement step for an orb; shared by the game and its fairness prediction */
  function stepBody(o, dt, rest, px, py) {
    if (o.warn > 0) { o.warn -= dt; if (o.warn > 0) return false; dt = -o.warn; o.warn = 0; }
    o.x += o.vx * dt; o.y += o.vy * dt;
    if (!o.inside && o.x > o.r && o.x < W - o.r && o.y > o.r && o.y < H - o.r) o.inside = true;
    if (rest) {
      var dx = o.x - px, dy = o.y - py, d = Math.hypot(dx, dy), R = K.GUARD + o.r;
      if (d < R && d > 0.01) {
        var nx = dx / d, ny = dy / d, vn = o.vx * nx + o.vy * ny;
        o.x = px + nx * R; o.y = py + ny * R;
        if (vn < 0) { o.vx -= 2 * vn * nx; o.vy -= 2 * vn * ny; return true; }
      }
    }
    return false;
  }

  /* ---------- fairness: which anchors can be reached safely? ---------- */
  function spikeTracks(horizon) {
    var out = [], resting = !S.dash, n = Math.ceil(horizon / K.STEP);
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.type !== 'spike' && e.type !== 'brute') continue;
      var o = { x: e.x, y: e.y, vx: e.vx, vy: e.vy, r: e.r, warn: e.warn, inside: true }, pts = [[o.x, o.y]];
      for (var k = 0; k < n; k++) { stepBody(o, K.STEP, resting, S.p.x, S.p.y); pts.push([o.x, o.y]); }
      out.push({ r: killR(e), pts: pts });
    }
    return out;
  }
  /* earliest prediction step at which the line from the blade to (ax, ay) is blocked; -1 if never */
  function blockedAt(ax, ay, tracks, margin) {
    var first = -1;
    for (var i = 0; i < tracks.length; i++) {
      var tr = tracks[i], R = tr.r + margin;
      for (var k = 0; k < tr.pts.length; k++) {
        if (first > -1 && k >= first) break;
        if (segDist(S.p.x, S.p.y, ax, ay, tr.pts[k][0], tr.pts[k][1]) < R) { first = k; break; }
      }
    }
    return first;
  }
  function horizon() { return K.REACT + K.DASH_MAX; }
  function usable(a) { return a !== S.cur && a.appear >= 0.6 && a.life > horizon() && !a.dying; }
  function assess() {
    var tr = spikeTracks(horizon()), n = 0, vis = Math.ceil((K.DASH_MAX + 0.02) / K.STEP);
    S.blocked = {};
    for (var i = 0; i < S.anchors.length; i++) {
      var a = S.anchors[i];
      if (a === S.cur) continue;
      var b = blockedAt(a.x, a.y, tr, K.MARGIN);
      a.safe = b < 0;
      if (b > -1 && b <= vis) S.blocked[a.id] = true;
      if (a.safe && usable(a)) n++;
    }
    return { n: n, tracks: tr };
  }

  function rescue(g) {
    var best = null, i;
    var longTr = spikeTracks(1.0);
    // try a ring of spots around the blade, starting at a random angle
    var a0 = S.arng() * Math.PI * 2, dists = [120, 170, 90, 220, 270, 70, 320];
    // first pass wants a line clear for a full second with extra room; the second only what the check needs
    var passes = [[longTr, K.MARGIN + 8], [spikeTracks(horizon() + 0.1), K.MARGIN + 2]];
    for (var ps = 0; ps < passes.length && !best; ps++) {
      for (var di = 0; di < dists.length && !best; di++) {
        for (i = 0; i < 24 && !best; i++) {
          var ang = a0 + i / 24 * Math.PI * 2 + di * 0.3, d = dists[di];
          var x = S.p.x + Math.cos(ang) * d, y = S.p.y + Math.sin(ang) * d;
          if (x < K.LEFT - 10 || x > K.RIGHT + 10 || y < K.TOP - 20 || y > K.BOT + 16) continue;
          if (blockedAt(x, y, passes[ps][0], passes[ps][1]) > -1) continue;
          var ok = true;
          for (var j = 0; j < S.anchors.length; j++) if (TA.dist(x, y, S.anchors[j].x, S.anchors[j].y) < 58) { ok = false; break; }
          if (ok) best = { x: x, y: y };
        }
      }
    }
    if (best) {
      var a = mkAnchor(best.x, best.y); a.appear = 0.6; a.life = Math.max(a.life, 4); a.rescue = true;
      S.anchors.push(a); S.stats.rescues++;
      g.fx.ring(a.x, a.y, COL.cyan, 34, 0.35);
      return true;
    }
    // last resort (a few times in hours of bot play): the nearest spike fizzles out harmlessly
    var near = null, nd = 1e9;
    for (i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i]; if (e.type !== 'spike' && e.type !== 'brute') continue;
      var dd = TA.dist(e.x, e.y, S.p.x, S.p.y); if (dd < nd) { nd = dd; near = e; }
    }
    if (near) { S.enemies.splice(S.enemies.indexOf(near), 1); g.fx.burst(near.x, near.y, '#6b6f8a', 10, 120, 2); S.stats.fizzles++; S.stats.fz = (S.stats.fz || []).concat([[Math.round(S.t), Math.round(nd), S.enemies.length, Math.round(S.p.x), Math.round(S.p.y)]]); }
    return false;
  }

  /* ---------- spawning ---------- */
  function spawnTick(g) {
    var r = g.rng, d = D(S.t);
    // every value is drawn even when nothing spawns, so Today's run never drifts
    var form = r() < d.formP, edge = Math.floor(r() * 4), along = r(), tx = 70 + r() * 260, ty = 150 + r() * 380;
    var sp = d.speed * (0.8 + r() * 0.4), kindR = r(), goldR = r(), bruteR = r(), count = 3 + Math.floor(r() * 3), spikeIn = r(), gapJ = r();
    S.nextSpawn = S.t + d.gap * (form ? 2.2 : 1) * (0.75 + gapJ * 0.5);
    // Endless caps the crowd; Today's run never skips a spawn, so everyone meets the same orbs
    var live = g.mode === 'daily' ? 0 : S.enemies.length;
    if (live >= d.cap) return;
    var sx, sy, m = 30;
    if (edge === 0) { sx = 30 + along * (W - 60); sy = -m; }
    else if (edge === 1) { sx = W + m; sy = 80 + along * (H - 160); }
    else if (edge === 2) { sx = 30 + along * (W - 60); sy = H + m; }
    else { sx = -m; sy = 80 + along * (H - 160); }
    var dx = tx - sx, dy = ty - sy, l = Math.hypot(dx, dy), vx = dx / l, vy = dy / l;
    function typeFor(k) {
      if (k < d.spikeP) return bruteR < d.bruteP ? 'brute' : 'spike';
      if (goldR < 0.07) return 'gold';
      return k < d.spikeP + 0.28 ? 'mote' : 'orb';
    }
    if (form) {
      // a row of orbs side by side: slice them all with one long line
      var n = Math.min(count, d.cap - live + 2), px = -vy, py = vx, spikeAt = S.t > 30 && spikeIn < 0.45 ? Math.floor(spikeIn * 10) % n : -1;
      for (var i = 0; i < n; i++) {
        var off = (i - (n - 1) / 2) * 36;
        addEnemy(i === spikeAt ? 'spike' : 'orb', sx + px * off - vx * i * 4, sy + py * off - vy * i * 4, vx * sp * 0.85, vy * sp * 0.85);
      }
    } else {
      var type = typeFor(kindR), k = type === 'mote' ? 1.35 : type === 'brute' ? 0.65 : type === 'gold' ? 1.2 : 1;
      addEnemy(type, sx, sy, vx * sp * k, vy * sp * k);
    }
  }
  function addEnemy(type, x, y, vx, vy) {
    S.idc++;
    var r = { orb: 13, mote: 9, gold: 11, spike: 14, brute: 20 }[type];
    var e = { id: S.idc, type: type, x: x, y: y, vx: vx, vy: vy, r: r, warn: 0.7, inside: false, t: 0, spin: (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random()), bumpT: 0 };
    S.enemies.push(e);
    if ((type === 'spike' || type === 'brute') && !S.seenSpike) { S.seenSpike = true; banner('SPIKES: never cross them', COL.pink, 2.2); }
  }

  function fillAnchors(g, dt) {
    var d = D(S.t), i;
    for (i = S.pendingA.length - 1; i >= 0; i--) {
      S.pendingA[i] -= dt;
      if (S.pendingA[i] <= 0) { S.pendingA.splice(i, 1); placeAnchor(); }
    }
    var count = 0;
    for (i = 0; i < S.anchors.length; i++) if (!S.anchors[i].dying) count++;
    while (count + S.pendingA.length < d.anchors + 1) S.pendingA.push(0.35 + S.arng() * 0.5);
  }
  function placeAnchor() {
    for (var tries = 0; tries < 40; tries++) {
      var x = K.LEFT + S.arng() * (K.RIGHT - K.LEFT), y = K.TOP + S.arng() * (K.BOT - K.TOP);
      var d = TA.dist(x, y, S.p.x, S.p.y);
      if (d < 95 || d > 380) continue;
      var ok = true;
      for (var j = 0; j < S.anchors.length; j++) if (TA.dist(x, y, S.anchors[j].x, S.anchors[j].y) < 78) { ok = false; break; }
      for (j = 0; ok && j < S.enemies.length; j++) { var e = S.enemies[j]; if ((e.type === 'spike' || e.type === 'brute') && TA.dist(x, y, e.x, e.y) < e.r + 40) ok = false; }
      if (ok) { S.anchors.push(mkAnchor(x, y)); return; }
    }
  }

  function banner(txt, color, t) { S.banner = txt; S.bannerC = color || '#fff'; S.bannerT = t || 1.6; }

  /* ---------- dashing ---------- */
  function tryDash(g, a) {
    if (!a || S.dash || S.dead || S.done || a === S.cur || a.appear < 0.35 || a.dying) return false;
    var len = TA.dist(S.p.x, S.p.y, a.x, a.y);
    S.dash = { a: a, sx: S.p.x, sy: S.p.y, len: len, t: 0, dur: dashDur(len), hits: [] };
    S.ang = Math.atan2(a.y - S.p.y, a.x - S.p.x);
    var from = S.cur; S.cur = null;
    if (from) { from.dying = 0.001; g.fx.burst(from.x, from.y, COL.violet, 10, 160, 2.4, 0.4); }
    S.started = true; S.dashes++; S.sel = null;
    g.sfx('dash'); g.buzz(8);
    return true;
  }

  function updateDash(g, dt) {
    var d = S.dash, ox = S.p.x, oy = S.p.y;
    d.t += dt;
    var k = C(d.t / d.dur, 0, 1);
    S.p.x = d.sx + (d.a.x - d.sx) * k; S.p.y = d.sy + (d.a.y - d.sy) * k;
    S.trail.push({ x1: ox, y1: oy, x2: S.p.x, y2: S.p.y, life: 0.32 });
    for (var i = S.enemies.length - 1; i >= 0; i--) {
      var e = S.enemies[i];
      if (e.warn > 0) continue;
      var sd = segDist(ox, oy, S.p.x, S.p.y, e.x, e.y);
      if (e.type === 'spike' || e.type === 'brute') {
        if (sd < killR(e)) { die(g, 'spike', e); return; }
      } else if (sd < e.r + K.BLADE_R + 4) {
        slice(g, e, d.hits.length);
        d.hits.push(e.type);
        S.enemies.splice(i, 1);
      }
    }
    if (k >= 1) land(g);
  }

  function slice(g, e, idx) {
    var a = S.ang, nx = -Math.sin(a), ny = Math.cos(a), col = e.type === 'gold' ? COL.gold : e.type === 'mote' ? COL.green : COL.cyan;
    for (var s = -1; s <= 1; s += 2) {
      if (S.halves.length > 60) S.halves.shift();
      S.halves.push({ x: e.x, y: e.y, vx: nx * s * 120 + e.vx * 0.3, vy: ny * s * 120 + e.vy * 0.3, ang: a + (s > 0 ? 0 : Math.PI), spin: s * 4, r: e.r, color: col, life: 0.6 });
    }
    g.fx.spray(e.x, e.y, col, 10, a, 0.9, 260);
    g.fx.burst(e.x, e.y, '#ffffff', 5, 140, 2, 0.3);
    S.pulses.push({ x: e.x, y: e.y, t: 0, c: col });
    TA.tone({ f: TA.note(Math.min(13, idx * 2), 587), f2: TA.note(Math.min(13, idx * 2), 587) * 1.5, d: 0.09, type: 'triangle', v: 0.16 });
    if (e.type === 'gold') g.sfx('coin', 4);
    S.slices++;
  }

  function land(g) {
    var d = S.dash, a = d.a, n = d.hits.length;
    S.dash = null;
    S.p.x = a.x; S.p.y = a.y;
    S.cur = a; a.life = 99; S.standT = D(S.t).stand; S.tickT = 0;
    g.fx.ring(a.x, a.y, n ? COL.gold : COL.cyan, n ? 40 + n * 8 : 26, 0.3);
    g.sfx('land');
    if (n > 0) {
      var base = 0;
      for (var i = 0; i < d.hits.length; i++) base += BASE[d.hits[i]] || 10;
      S.streak++;
      S.mult = Math.min(6, 1 + Math.floor(S.streak / 2));
      var pts = base * n * S.mult, up = a.y < 150 ? -1 : 1; // near the top, float the text below the anchor
      g.addScore(pts);
      if (n > S.bestChain) S.bestChain = n;
      g.fx.text(a.x, a.y - 30 * up, '+' + pts, n > 1 ? COL.gold : '#ffffff', 16 + Math.min(14, n * 3));
      if (n >= 2) {
        var name = n < NAMES.length ? NAMES[n] : n + '-LINK';
        g.fx.text(W / 2, 150, name + ' SLICE  x' + n, n >= 4 ? COL.pink : COL.gold, 22 + Math.min(10, n * 2));
        g.fx.shake(2 + n * 1.5, 0.2); g.fx.hitstop(0.02 + Math.min(0.07, n * 0.015));
        g.sfx('combo', n * 2); g.buzz(14 + n * 6);
        if (n >= 4) g.fx.flash(COL.gold, 0.18);
      } else g.fx.shake(1.5, 0.1);
      if (S.streak % 2 === 0 && S.mult > 1 && S.streak <= 10) { g.fx.text(a.x, a.y - 52 * up, 'COMBO x' + S.mult, COL.cyan, 15); }
    } else {
      if (S.streak >= 2) g.fx.text(a.x, a.y < 150 ? a.y + 30 : a.y - 30, 'combo lost', '#8f97c0', 13);
      S.streak = 0; S.mult = 1;
    }
    g.stat('combo', 'x' + S.mult);
  }

  function die(g, kind, e) {
    if (S.dead) return;
    S.dead = { kind: kind, t: 0 };
    S.dash = null;
    g.timeScale = 0.35;
    if (kind === 'spike') {
      g.fx.burst(S.p.x, S.p.y, COL.white, 40, 380, 3.5); g.fx.burst(e.x, e.y, COL.pink, 24, 260, 3);
      g.fx.flash(COL.pink, 0.45); g.fx.shake(14, 0.5); g.sfx('hurt'); g.sfx('boom'); g.buzz([40, 30, 80]);
      e.hitT = 1;
    } else {
      g.fx.burst(S.p.x, S.p.y, COL.violet, 26, 200, 3); g.fx.shake(6, 0.3); g.sfx('whoosh'); g.buzz(60);
      if (S.cur) S.cur.dying = 0.001;
    }
  }

  function finish(g, title, msg) {
    var d = D(S.t);
    g.over({
      title: title, message: msg,
      stats: [['Time', Math.floor(S.t) + 's'], ['Slices', S.slices], ['Best chain', S.bestChain], ['Level', d.lv]],
      delay: 250
    });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    var i;
    if (S.bannerT > 0) S.bannerT -= dt;
    updateFx(dt);
    if (S.dead) {
      S.dead.t += dt;
      if (S.dead.kind === 'fall') S.p.y += dt * 140 * S.dead.t * 4;
      moveEnemies(g, dt);
      if (S.dead.t > 0.42) {
        g.timeScale = 1;
        finish(g, S.dead.kind === 'spike' ? 'Spiked!' : 'Anchor crumbled',
          S.dead.kind === 'spike' ? 'Your dash line crossed a spiked orb.' : 'Dash before the gold ring around your anchor runs out.');
      }
      return;
    }
    S.t += dt;
    var d = D(S.t);
    if (d.lv !== S.lv) { S.lv = d.lv; g.stat('level', S.lv); banner('LEVEL ' + S.lv + '  ·  FASTER', COL.cyan, 1.5); g.sfx('power'); }
    if (g.mode === 'daily' && S.t >= K.DAILY_T) {
      S.done = true; g.addScore(500);
      g.fx.text(W / 2, H / 2, 'SURVIVED  +500', COL.gold, 26); g.fx.flash(COL.gold, 0.25);
      finish(g, 'Run complete!', 'You lasted all ' + K.DAILY_T + ' seconds of today\'s run.');
      return;
    }

    /* anchors */
    for (i = S.anchors.length - 1; i >= 0; i--) {
      var a = S.anchors[i];
      if (a.appear < 1) a.appear = Math.min(1, a.appear + dt * 3);
      if (a.dying) { a.dying += dt; if (a.dying > 0.3) S.anchors.splice(i, 1); continue; }
      if (a !== S.cur && !(S.dash && S.dash.a === a)) {
        a.life -= dt;
        if (a.life <= 0) { a.dying = 0.001; if (S.sel === a) S.sel = null; }
      }
    }
    fillAnchors(g, dt);

    /* the anchor under the blade */
    if (S.cur && !S.dash && S.started) {
      S.standT -= dt;
      if (S.standT < 0.9) { S.tickT -= dt; if (S.tickT <= 0) { S.tickT = 0.22; g.sfx('tick'); } }
      if (S.standT <= 0) { die(g, 'fall'); return; }
    }

    /* spawns */
    if (S.t >= S.nextSpawn) spawnTick(g);

    if (S.dash) { updateDash(g, dt); if (S.dead) return; }
    moveEnemies(g, dt);

    /* fairness guard */
    if (!S.dash) {
      var as = assess();
      S.safeN = as.n;
      if (as.n < S.stats.minSafe) S.stats.minSafe = as.n;
      if (as.n === 0) { S.stats.unsafeFrames++; rescue(g); var as2 = assess(); S.safeN = as2.n; }
    }
  }

  function moveEnemies(g, dt) {
    var rest = !S.dash && !S.dead;
    for (var i = S.enemies.length - 1; i >= 0; i--) {
      var e = S.enemies[i];
      e.t += dt; if (e.bumpT > 0) e.bumpT -= dt;
      if (stepBody(e, dt, rest, S.p.x, S.p.y)) {
        e.bumpT = 0.25;
        S.pulses.push({ x: S.p.x, y: S.p.y, t: 0.45, c: COL.violet, guard: true });
        if (S.bumpSnd <= 0) { TA.tone({ f: 220, f2: 330, d: 0.06, type: 'sine', v: 0.08 }); S.bumpSnd = 0.12; }
      }
      if (e.inside && (e.x < -e.r - 20 || e.x > W + e.r + 20 || e.y < -e.r - 20 || e.y > H + e.r + 20)) S.enemies.splice(i, 1);
      else if (!e.inside && e.warn <= 0 && e.t > 12) S.enemies.splice(i, 1);
    }
    if (S.bumpSnd > 0) S.bumpSnd -= dt;
  }

  function updateFx(dt) {
    var i;
    for (i = S.trail.length - 1; i >= 0; i--) { S.trail[i].life -= dt; if (S.trail[i].life <= 0) S.trail.splice(i, 1); }
    for (i = S.halves.length - 1; i >= 0; i--) {
      var h = S.halves[i]; h.life -= dt; h.x += h.vx * dt; h.y += h.vy * dt; h.ang += h.spin * dt; h.vx *= 0.96; h.vy *= 0.96;
      if (h.life <= 0) S.halves.splice(i, 1);
    }
    for (i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += dt; if (S.pulses[i].t > 0.8) S.pulses.splice(i, 1); }
  }

  /* ---------- picking an anchor ---------- */
  function anchorAt(x, y) {
    var best = null, bd = K.TAP_R;
    for (var i = 0; i < S.anchors.length; i++) {
      var a = S.anchors[i]; if (a === S.cur || a.dying || a.appear < 0.35) continue;
      var d = TA.dist(x, y, a.x, a.y); if (d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function pickDir(dx, dy) {
    var list = [];
    for (var i = 0; i < S.anchors.length; i++) {
      var a = S.anchors[i]; if (a === S.cur || a.dying || a.appear < 0.35) continue;
      var vx = a.x - S.p.x, vy = a.y - S.p.y, l = Math.hypot(vx, vy) || 1;
      var cos = (vx * dx + vy * dy) / l, ang = Math.acos(C(cos, -1, 1));
      if (ang > 1.2) continue;
      list.push({ a: a, s: l * (1 + ang * 1.8) });
    }
    list.sort(function (p, q) { return p.s - q.s; });
    if (!list.length) return null;
    // pressing the same way again steps to the next anchor in that direction
    if (S.sel && S.selDir && S.selDir[0] === dx && S.selDir[1] === dy) {
      for (var j = 0; j < list.length; j++) if (list[j].a === S.sel) return list[(j + 1) % list.length].a;
    }
    return list[0].a;
  }
  function nearest() {
    var best = null, bd = 1e9;
    for (var i = 0; i < S.anchors.length; i++) {
      var a = S.anchors[i]; if (a === S.cur || a.dying || a.appear < 0.35) continue;
      var d = TA.dist(S.p.x, S.p.y, a.x, a.y) + (a.safe ? 0 : 400); if (d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function lineCount(a) {
    var n = 0;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i]; if (e.warn > 0 || e.type === 'spike' || e.type === 'brute') continue;
      if (segDist(S.p.x, S.p.y, a.x, a.y, e.x, e.y) < e.r + K.BLADE_R + 4) n++;
    }
    return n;
  }

  /* ---------- draw ---------- */
  var bgCache = null;
  function background() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = COL.bg; x.fillRect(0, 0, W, H);
    var gr = x.createRadialGradient(W / 2, H * 0.55, 40, W / 2, H * 0.55, H * 0.7);
    gr.addColorStop(0, '#171c33'); gr.addColorStop(0.6, COL.bg2); gr.addColorStop(1, COL.bg);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(139,92,246,0.16)';
    for (var gx = 20; gx < W; gx += 40) for (var gy = 20; gy < H; gy += 40) { x.beginPath(); x.arc(gx, gy, 1.2, 0, 6.283); x.fill(); }
    x.strokeStyle = 'rgba(77,141,255,0.06)'; x.lineWidth = 1;
    for (var k = -H; k < W; k += 80) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + H * 0.6, H); x.stroke(); }
    bgCache = c; return c;
  }

  function star(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = rot + i / (n * 2) * Math.PI * 2, r = i % 2 ? r2 : r1;
      if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }

  function draw(g, ctx) {
    if (!S) return;
    var i, t = g.t + (S.idleT || 0);
    ctx.drawImage(background(), 0, 0);
    ctx.strokeStyle = 'rgba(53,217,242,' + (0.14 + 0.05 * Math.sin(t * 2)) + ')'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);

    // pulses
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.pulses.length; i++) {
      var pu = S.pulses[i], k = pu.t / 0.8;
      ctx.globalAlpha = (pu.guard ? 0.5 : 0.22) * (1 - k);
      ctx.strokeStyle = pu.c; ctx.lineWidth = pu.guard ? 2 : 3;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, pu.guard ? K.GUARD * (0.9 + 0.3 * k) : 20 + 120 * TA.ease(k), 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.restore();

    // threads from the blade to every anchor
    if (!S.dash && !S.dead) {
      ctx.save();
      for (i = 0; i < S.anchors.length; i++) {
        var a = S.anchors[i]; if (a === S.cur || a.dying || a.appear < 0.35) continue;
        var hot = a === S.sel || a === S.hover, bad = S.blocked[a.id];
        var fade = C(a.life / 1.2, 0, 1) * a.appear;
        if (bad) {
          ctx.setLineDash([5, 7]); ctx.strokeStyle = 'rgba(244,114,182,' + ((hot ? 0.75 : 0.32) * fade) + ')'; ctx.lineWidth = hot ? 2 : 1.4;
        } else {
          ctx.setLineDash([]); ctx.strokeStyle = 'rgba(53,217,242,' + ((hot ? 0.8 : 0.2) * fade) + ')'; ctx.lineWidth = hot ? 2.5 : 1.3;
        }
        ctx.beginPath(); ctx.moveTo(S.p.x, S.p.y); ctx.lineTo(a.x, a.y); ctx.stroke();
      }
      ctx.restore();
    }

    // anchors
    for (i = 0; i < S.anchors.length; i++) drawAnchor(ctx, S.anchors[i], t);

    // edge warnings for incoming orbs
    for (i = 0; i < S.enemies.length; i++) {
      var w = S.enemies[i]; if (w.warn <= 0) continue;
      var ex = C(w.x, 14, W - 14), ey = C(w.y, 58, H - 14), wc = w.type === 'spike' || w.type === 'brute' ? COL.pink : w.type === 'gold' ? COL.gold : w.type === 'mote' ? COL.green : COL.cyan;
      var ang = Math.atan2(w.vy, w.vx), bl = 0.4 + 0.6 * Math.abs(Math.sin(t * 12));
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang); ctx.globalAlpha = bl;
      ctx.strokeStyle = wc; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-5, -7); ctx.lineTo(3, 0); ctx.lineTo(-5, 7); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }

    // sliced halves
    for (i = 0; i < S.halves.length; i++) {
      var h = S.halves[i];
      ctx.globalAlpha = C(h.life / 0.6, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; ctx.strokeStyle = h.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r, h.ang, h.ang + Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // orbs
    for (i = 0; i < S.enemies.length; i++) drawEnemy(ctx, S.enemies[i], t);

    // dash trail
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (i = 0; i < S.trail.length; i++) {
      var tr = S.trail[i], f = tr.life / 0.32;
      ctx.strokeStyle = 'rgba(53,217,242,' + (0.55 * f) + ')'; ctx.lineWidth = 14 * f + 2;
      ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * f) + ')'; ctx.lineWidth = 3 * f + 1;
      ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
    }
    ctx.restore();

    drawBlade(ctx, t);
  }

  function drawAnchor(ctx, a, t) {
    var sc = TA.ease(a.appear), alpha = 1;
    if (a.dying) { sc *= 1 + a.dying * 2; alpha = 1 - a.dying / 0.3; }
    else if (a !== S.cur && a.life < 1.6) alpha = Math.floor(t * (a.life < 0.7 ? 16 : 8)) % 2 ? 0.35 : 0.85;
    if (alpha <= 0 || sc <= 0) return;
    var isCur = a === S.cur, R = 12 * sc;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, a.x, a.y, 34 * sc, isCur ? COL.gold : COL.violet, 0.75 * alpha);
    ctx.restore();
    ctx.globalAlpha = alpha;
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.PI / 4 + t * 0.6);
    ctx.strokeStyle = isCur ? COL.gold : '#b79bff'; ctx.lineWidth = 2.5; ctx.fillStyle = 'rgba(8,10,18,0.75)';
    ctx.beginPath(); ctx.rect(-R * 0.75, -R * 0.75, R * 1.5, R * 1.5); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = isCur ? '#fff3c9' : COL.cyan;
    ctx.beginPath(); ctx.arc(a.x, a.y, 3.6 * sc, 0, 6.283); ctx.fill();
    if (a.rescue && !isCur) { ctx.strokeStyle = 'rgba(53,217,242,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(a.x, a.y, 18 * sc, 0, 6.283); ctx.stroke(); }
    // life arc on free anchors
    if (!isCur && !a.dying && a.life < 3) {
      ctx.strokeStyle = 'rgba(183,155,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(a.x, a.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * C(a.life / 3, 0, 1)); ctx.stroke();
    }
    // the stand timer around the blade's anchor
    if (isCur && S.started && !S.dead) {
      var fr = C(S.standT / D(S.t).stand, 0, 1), low = S.standT < 0.9;
      ctx.strokeStyle = 'rgba(255,209,102,0.18)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(a.x, a.y, 24, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = low ? (Math.floor(t * 10) % 2 ? COL.pink : '#ffffff') : COL.gold; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(a.x, a.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fr); ctx.stroke(); ctx.lineCap = 'butt';
    }
    // keyboard / hover highlight
    if ((a === S.sel || a === S.hover) && !isCur) {
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(t * 2);
      ctx.strokeStyle = S.blocked[a.id] ? COL.pink : '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, 6.283); ctx.stroke(); ctx.restore();
      var n = lineCount(a);
      if (n > 0) TA.text(ctx, n + (n > 1 ? ' slices' : ' slice'), a.x, a.y + 36, 12, COL.gold);
    }
    ctx.globalAlpha = 1;
  }

  function drawEnemy(ctx, e, t) {
    if (e.warn > 0) return;
    var spiky = e.type === 'spike' || e.type === 'brute';
    var col = spiky ? COL.pink : e.type === 'gold' ? COL.gold : e.type === 'mote' ? COL.green : COL.cyan;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, e.x, e.y, e.r * 2.7, col, spiky ? 0.7 : 0.6);
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = e.hitT ? '#ffffff' : col; ctx.fillStyle = 'rgba(8,10,18,0.85)';
    if (spiky) {
      var n = e.type === 'brute' ? 10 : 8;
      star(ctx, e.x, e.y, e.r * 1.18, e.r * 0.62, n, e.t * e.spin); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.25, 0, 6.283); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(e.x - e.r * 0.3, e.y - e.r * 0.3, e.r * 0.3, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      if (e.type === 'gold') { ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 1.5; star(ctx, e.x, e.y, e.r * 1.8, e.r * 0.3, 4, e.t * 2); ctx.stroke(); }
    }
    if (e.bumpT > 0) { ctx.strokeStyle = 'rgba(255,255,255,' + (e.bumpT * 3) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, 6.283); ctx.stroke(); }
  }

  function drawBlade(ctx, t) {
    if (S.dead && S.dead.kind === 'spike') return;
    var x = S.p.x, y = S.p.y, a = S.ang, dash = !!S.dash;
    if (S.dead) ctx.globalAlpha = C(1 - S.dead.t / 0.42, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, dash ? 46 : 30 + Math.sin(t * 4) * 2, COL.cyan, 0.9);
    ctx.restore();
    var L = dash ? 22 : 16, Wd = dash ? 4 : 5.5;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#f2fdff'; ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(0, -Wd); ctx.lineTo(-L * 0.7, 0); ctx.lineTo(0, Wd); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawTop(g, ctx) {
    if (!S) return;
    // combo pips
    var x0 = W - 16;
    TA.text(ctx, 'COMBO x' + S.mult, x0, 22, 13, S.mult > 1 ? COL.gold : '#9aa3c7', 'right');
    for (var i = 0; i < 10; i++) {
      ctx.fillStyle = i < Math.min(10, S.streak) ? (S.mult > 1 ? COL.gold : COL.cyan) : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x0 - 100 + i * 10.4, 34, 8, 4);
    }
    TA.text(ctx, 'LEVEL ' + S.lv, 16, 22, 13, '#c9d6ff', 'left');
    if (g.mode === 'daily') {
      var left = Math.max(0, K.DAILY_T - S.t);
      TA.text(ctx, Math.ceil(left) + 's', W / 2, 22, 16, left < 10 ? COL.pink : '#ffffff');
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(16, 46, W - 32, 3);
      ctx.fillStyle = COL.gold; ctx.fillRect(16, 46, (W - 32) * left / K.DAILY_T, 3);
    }
    if (!S.started && g.state() === 'play') {
      var al = 0.55 + 0.45 * Math.sin(g.t * 5);
      ctx.globalAlpha = al;
      TA.text(ctx, 'Tap a glowing anchor to dash', W / 2, 590, 17, '#ffffff');
      TA.text(ctx, 'Slice the round orbs. Never cross the spiky ones.', W / 2, 614, 12, '#b9c2e6', 'center', '600');
      ctx.globalAlpha = 1;
    }
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.4, 0, 1);
      ctx.globalAlpha = a;
      TA.text(ctx, S.banner, W / 2, 84, 18, S.bannerC);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- input + run ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__dashLink = {
      S: function () { return S; }, K: K, D: D, BASE: BASE,
      safeTargets: function () { assess(); return S.anchors.filter(function (a) { return a.safe && usable(a); }); },
      blockedAt: blockedAt, spikeTracks: spikeTracks, segDist: segDist, killR: killR, dashDur: dashDur
    };
  }
  TA.run({
    slug: 'dash-link', width: W, height: H, maxScale: 1.25,
    coachAt: 0.1,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Survive as long as you can. The field speeds up every 18 seconds.' },
      { id: 'daily', label: "Today's run", hint: 'Everyone gets the same orbs for 90 seconds today. Survive to the end for +500.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (!S) return; S.idleT = (S.idleT || 0) + dt; updateFx(dt); if (S.dead) moveEnemies(g, dt); },
    down: function (g, p) {
      S.kbd = false;
      var a = anchorAt(p.x, p.y);
      if (a) tryDash(g, a);
      else { g.fx.ring(p.x, p.y, 'rgba(255,255,255,0.5)', 18, 0.2); g.sfx('click'); }
    },
    move: function (g, p, dx, dy, e) {
      if (e && e.pointerType === 'mouse') S.hover = anchorAt(p.x, p.y);
    },
    key: function (g, k) {
      var dir = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[k];
      if (dir) {
        var a = pickDir(dir[0], dir[1]);
        if (a) { S.sel = a; S.selDir = dir; S.kbd = true; g.sfx('blip'); } else g.sfx('miss');
        return;
      }
      if (k === 'Space' || k === 'KeyJ' || k === 'ShiftLeft' || k === 'ShiftRight') {
        if (S.sel && !S.sel.dying && S.anchors.indexOf(S.sel) > -1) tryDash(g, S.sel);
        else { S.sel = nearest(); S.selDir = null; if (S.sel) g.sfx('blip'); }
      }
    }
  });
})();
