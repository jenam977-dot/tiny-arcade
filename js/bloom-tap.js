/* Bloom Tap — a calm night garden. Buds sprout in nine garden plots and open
   over a few seconds. Tap each flower right at full bloom (the closing ring
   meets the petals and the centre turns gold) for a Perfect; too early picks
   a weak bud, too late and it is already wilting. Every Perfect grows a
   glowing vine across the top of the garden, and the vine is the score
   multiplier. Bees bring a bonus, weeds must be left alone.
   The spawn schedule only depends on the clock and the run's seed, never on
   what the player taps: every plot stays reserved for a flower's whole
   lifetime and full blooms are kept a fair gap apart, so a steady player can
   always make every Perfect. Today's run is a fixed seeded 90-second garden.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, L = TA.lerp, W = 400, H = 640;
  var PINK = '#F472B6', VIOLET = '#8B5CF6', BLUE = '#4D8DFF', CYAN = '#35D9F2', GOLD = '#FFD166', LIME = '#A3E635', STEM = '#3cc79a';
  var PETALS = [PINK, VIOLET, CYAN, BLUE, GOLD];
  var COLS = [72, 200, 328], ROWS = [236, 382, 528];
  var PLOTS = [];
  ROWS.forEach(function (y) { COLS.forEach(function (x) { PLOTS.push({ x: x, y: y }); }); });
  var KEYMAP = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5, KeyZ: 6, KeyX: 7, KeyC: 8, Numpad7: 0, Numpad8: 1, Numpad9: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad1: 6, Numpad2: 7, Numpad3: 8 };
  var KEYLBL = ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'];
  var SPROUT = 0.35, R = 34, HIT_R = 60, BEE_R = 48;
  var VMAX = 30, VSTEP = 6, MAXMULT = 4, LIVES = 3, DAILY_LEN = 90, NIGHT_LEN = 25;
  var POLLEN_T = 5;
  /* Endless night 1 (the first NIGHT_LEN seconds) is a gentle night: wilts and weeds cost no leaf */
  function gentle() { return S && !S.daily && !S.demo && S.night === 1; }

  /* glow sprites, cached per colour */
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
    if (a <= 0) return;
    ctx.globalAlpha = a == null ? 1 : Math.min(1, a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function hex2rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  var WILT_RGB = [96, 84, 104];
  function mix(h, k, a) {
    var c = hex2rgb(h);
    return 'rgba(' + Math.round(L(c[0], WILT_RGB[0], k)) + ',' + Math.round(L(c[1], WILT_RGB[1], k)) + ',' + Math.round(L(c[2], WILT_RGB[2], k)) + ',' + (a == null ? 1 : a) + ')';
  }

  /* ---------- background (drawn once) ---------- */
  var bg = null, stars = [];
  function buildBg() {
    bg = document.createElement('canvas'); bg.width = W; bg.height = H;
    var x = bg.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0b0e1c'); gr.addColorStop(0.45, '#111522'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var r = TA.rng(4417);
    for (var i = 0; i < 70; i++) {
      var sx = r() * W, sy = r() * 200, s = r() < 0.15 ? 1.4 : 0.8;
      x.fillStyle = 'rgba(220,230,255,' + (0.25 + r() * 0.45) + ')';
      x.beginPath(); x.arc(sx, sy, s, 0, 6.283); x.fill();
      if (i < 12) stars.push({ x: sx, y: sy, ph: r() * 6.28, sp: 1 + r() * 2 });
    }
    // moon
    var mg = x.createRadialGradient(330, 64, 0, 330, 64, 90);
    mg.addColorStop(0, 'rgba(180,170,255,0.30)'); mg.addColorStop(1, 'rgba(139,92,246,0)');
    x.fillStyle = mg; x.beginPath(); x.arc(330, 64, 90, 0, 6.283); x.fill();
    x.fillStyle = '#e9e4ff'; x.beginPath(); x.arc(330, 64, 17, 0, 6.283); x.fill();
    x.fillStyle = '#0d1020'; x.beginPath(); x.arc(338, 58, 15, 0, 6.283); x.fill();
    // far hills
    var hills = [[150, 26, 0.013, 1.2, '#0d1124'], [178, 16, 0.021, 4.0, '#10152b']];
    hills.forEach(function (hl) {
      x.fillStyle = hl[4];
      x.beginPath(); x.moveTo(0, H);
      for (var hx = 0; hx <= W; hx += 10) x.lineTo(hx, hl[0] + Math.sin(hx * hl[2] + hl[3]) * hl[1] + Math.sin(hx * 0.06 + hl[3]) * 3);
      x.lineTo(W, H); x.closePath(); x.fill();
    });
    // tree silhouettes on the far hill
    [[34, 150], [58, 158], [372, 150], [250, 168]].forEach(function (tr) {
      x.fillStyle = '#0b0f20';
      x.beginPath(); x.moveTo(tr[0], tr[1] - 30); x.lineTo(tr[0] + 9, tr[1] + 6); x.lineTo(tr[0] - 9, tr[1] + 6); x.closePath(); x.fill();
    });
    var gg = x.createLinearGradient(0, 150, 0, H);
    gg.addColorStop(0, 'rgba(53,217,242,0)'); gg.addColorStop(0.3, 'rgba(53,217,242,0.03)'); gg.addColorStop(1, 'rgba(139,92,246,0.07)');
    x.fillStyle = gg; x.fillRect(0, 150, W, H - 150);
    // garden bed rows
    for (var p = 0; p < PLOTS.length; p++) {
      var pl = PLOTS[p], by = pl.y + 52;
      var sg = x.createRadialGradient(pl.x, by, 0, pl.x, by, 46);
      sg.addColorStop(0, 'rgba(77,141,255,0.14)'); sg.addColorStop(1, 'rgba(77,141,255,0)');
      x.fillStyle = sg; x.beginPath(); x.arc(pl.x, by, 46, 0, 6.283); x.fill();
      x.fillStyle = '#171b33';
      x.beginPath(); x.ellipse(pl.x, by + 4, 34, 9, 0, 0, 6.283); x.fill();
      x.strokeStyle = 'rgba(120,140,220,0.22)'; x.lineWidth = 1;
      x.beginPath(); x.ellipse(pl.x, by + 3, 34, 8, 0, Math.PI, 6.283); x.stroke();
    }
    // grass at the bottom
    x.fillStyle = '#0b1020';
    x.fillRect(0, 612, W, 28);
    for (var gx = 0; gx < W; gx += 5) {
      var gh = 10 + r() * 16;
      x.strokeStyle = 'rgba(60,199,154,' + (0.18 + r() * 0.25) + ')'; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(gx, 640); x.quadraticCurveTo(gx + 2, 640 - gh * 0.6, gx + (r() - 0.5) * 8, 640 - gh); x.stroke();
    }
  }

  /* ---------- tuning ---------- */
  function P(now, daily) {
    var k = daily ? C(now / 85, 0, 1) * 0.85 : C(now / 140, 0, 1);
    var late = daily ? 0 : C((now - 140) / 200, 0, 1);
    return {
      k: k,
      open: L(2.55, 1.4, k) - late * 0.15,
      perf: L(0.17, 0.125, k),
      good: L(0.42, 0.3, k),
      wilt: L(1.55, 1.0, k),
      every: L(1.1, 0.44, k) - late * 0.06,
      alive: Math.round(L(3, 9, k)),
      weed: now < 12 ? 0 : L(0.1, 0.22, k),
      gap: L(0.4, 0.25, k),
      bee: L(15, 10, k)
    };
  }
  function mult() { return Math.min(MAXMULT, 1 + Math.floor(S.vine / VSTEP)); }

  var S = null;

  function newRun(g, demo) {
    S = {
      demo: !!demo, daily: !demo && g.mode === 'daily', items: [], bee: null, peaks: [],
      busy: [0, 0, 0, 0, 0, 0, 0, 0, 0], nextSpawn: 0.6, nextBee: 9 + g.rng() * 4, lastPlot: -1, spawned: 0,
      lives: LIVES, vine: 0, vineShow: 0, vineLevel: 0, bestVine: 0, fullVines: 0,
      perfects: 0, goods: 0, early: 0, late: 0, wilts: 0, weedHits: 0, beesCaught: 0, flowers: 0,
      phase: 'play', endT: 0, night: 1, banner: '', bannerSub: '', bannerT: 0, pollenT: 0,
      kbd: null, padT: 0, padStep: 0, now: 0, flies: [], leafFall: [], vineFlash: 0, lastTapAt: -9, demoT: 0
    };
    for (var i = 0; i < 14; i++) S.flies.push({ x: Math.random() * W, y: 160 + Math.random() * 450, ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.6, col: Math.random() < 0.5 ? GOLD : LIME });
    if (!demo) {
      g.stat('night', S.daily ? '—' : 1);
      g.stat('vine', 'x1');
      S.banner = S.daily ? "Today's garden" : 'Night 1';
      S.bannerSub = S.daily ? 'Tap each flower at full bloom' : 'Tap each flower at full bloom · a gentle night';
      S.bannerT = 2.2;
    }
  }

  /* ---------- schedule (depends only on clock + seed) ---------- */
  function peakSlot(want, gap) {
    var t = want, moved = true, guard = 0;
    while (moved && guard++ < 40) {
      moved = false;
      for (var i = 0; i < S.peaks.length; i++) if (Math.abs(S.peaks[i] - t) < gap) { t = S.peaks[i] + gap; moved = true; }
    }
    return t;
  }
  function schedule(g, now) {
    var pr = P(now, S.daily), r = g.rng;
    S.peaks = S.peaks.filter(function (p) { return p > now - 2; });
    if (now >= S.nextBee && !S.bee && !(S.daily && now > DAILY_LEN - 7)) {
      var fromLeft = r() < 0.5;
      S.bee = { x: fromLeft ? -30 : W + 30, dir: fromLeft ? 1 : -1, y0: 260 + r() * 230, ph: r() * 6.28, t: 0, speed: 78 + pr.k * 30, caught: false, hint: !S.beeSeen };
      S.beeSeen = true;
      S.nextBee = now + pr.bee + r() * 4;
      if (!S.demo) TA.tone({ noise: true, f: 260, f2: 420, d: 0.5, v: 0.05 });
    }
    if (now < S.nextSpawn) return;
    var alive = 0, free = [];
    for (var p = 0; p < 9; p++) { if (S.busy[p] > now) alive++; else if (p !== S.lastPlot) free.push(p); }
    if (alive >= pr.alive || !free.length) { S.nextSpawn = now + 0.1; return; }
    var plot = free[Math.floor(r() * free.length)];
    var weed = S.spawned >= 4 && r() < pr.weed;
    var it = { plot: plot, x: PLOTS[plot].x + (r() - 0.5) * 18, y: PLOTS[plot].y + (r() - 0.5) * 14, born: now, weed: weed, st: 'grow', stT: 0, sway: r() * 6.28 };
    if (weed) {
      it.life = 3.2;
      if (!S.weedSeen) { S.weedSeen = true; it.hint = true; }
      S.busy[plot] = now + it.life + 0.4;
    } else {
      var peak = peakSlot(now + pr.open, pr.gap);
      if (S.daily && peak > DAILY_LEN - 0.6) { S.nextSpawn = DAILY_LEN + 99; return; }
      it.peak = peak; it.perf = pr.perf; it.good = pr.good; it.wilt = pr.wilt;
      it.col = PETALS[Math.floor(r() * PETALS.length)];
      it.n = 5 + Math.floor(r() * 4);
      it.pointy = r() < 0.4;
      it.rot = r() * 0.6;
      it.note = Math.floor(r() * 8);
      S.peaks.push(peak);
      S.busy[plot] = peak + it.wilt + 0.5;
      S.flowers++;
    }
    S.spawned++;
    S.lastPlot = plot;
    S.items.push(it);
    S.nextSpawn = now + pr.every * (0.8 + r() * 0.4);
  }

  /* ---------- sound ---------- */
  function chime(step, v, at) {
    if (S.demo) return;
    var f = TA.note(C(step, 0, 13), 523);
    TA.tone({ f: f, d: 1.1, type: 'sine', v: v, at: at });
    TA.tone({ f: f * 2, d: 0.55, type: 'sine', v: v * 0.32, at: at });
    TA.tone({ f: f * 3.01, d: 0.22, type: 'triangle', v: v * 0.1, at: at });
  }
  function pad(now) {
    if (S.demo || now < S.padT) return;
    var roots = [0, 3, 1, 4], base = 196;
    var st = roots[S.padStep % 4]; S.padStep++;
    TA.tone({ f: TA.note(st, base) / 2, d: 3.4, type: 'sine', v: 0.05 });
    TA.tone({ f: TA.note(st + 2, base), d: 2.6, type: 'sine', v: 0.022, at: 0.05 });
    S.padT = now + 2.8;
  }

  /* ---------- judging ---------- */
  function phaseOf(it, now) {
    var d = now - it.peak, pw = it.perf * (S.pollenT > 0 ? 1.6 : 1);
    if (Math.abs(d) <= pw) return 'perfect';
    if (Math.abs(d) <= it.good) return 'good';
    return d < 0 ? 'early' : 'late';
  }
  function vineAdd(g, n) {
    var before = mult();
    S.vine = C(S.vine + n, 0, VMAX);
    if (S.vine > S.bestVine) S.bestVine = S.vine;
    var m = mult();
    if (!S.demo) {
      g.stat('vine', 'x' + m);
      if (m > before) { g.fx.text(W / 2, 160, 'Vine x' + m, GOLD, 22); g.sfx('power'); }
    }
    if (S.vine >= VMAX) {
      S.fullVines++; S.vineLevel++;
      var bonus = 1000;
      if (!S.demo) {
        g.addScore(bonus);
        g.fx.flash(GOLD, 0.25); g.fx.text(W / 2, 176, 'Full vine! +' + bonus, GOLD, 24);
        for (var i = 0; i <= 10; i++) { var vp = vinePt(i / 10); g.fx.burst(vp.x, vp.y, i % 2 ? GOLD : CYAN, 6, 140, 2.6); }
        [0, 2, 4, 7, 9].forEach(function (s, j) { chime(s + 3, 0.1, j * 0.09); });
        if (!S.daily && S.lives < LIVES) { S.lives++; g.fx.text(40, 64, '+1 leaf', LIME, 16); }
      }
      S.vine = VSTEP * 2; S.vineShow = Math.min(S.vineShow, VMAX);
      S.vineFlash = 1;
      if (!S.demo) g.stat('vine', 'x' + mult());
    }
  }
  function vineCut(g, n) {
    if (S.vine <= 0) return;
    var before = mult();
    S.vine = Math.max(0, S.vine - n);
    if (!S.demo) {
      g.stat('vine', 'x' + mult());
      if (mult() < before) { var vp = vinePt(S.vine / VMAX); g.fx.burst(vp.x, vp.y, '#7a7290', 10, 120, 2.4); }
    }
  }

  function tapItem(g, it) {
    var now = S.now, x = it.x, y = it.y;
    if (it.weed) {
      it.st = 'pulled'; it.stT = 0;
      S.weedHits++;
      g.fx.burst(x, y, LIME, 18, 220, 2.8); g.fx.shake(6, 0.22); g.fx.flash(PINK, 0.16);
      g.sfx('hit'); g.buzz(40);
      g.fx.text(x, y - 46, 'Weed!', LIME, 20);
      vineCut(g, 6);
      loseLife(g, x, y);
      return;
    }
    var ph = phaseOf(it, now), m = mult(), pts;
    it.st = 'picked'; it.stT = 0; it.res = ph;
    if (ph === 'perfect') {
      pts = 100 * m; S.perfects++;
      g.addScore(pts);
      g.fx.burst(x, y, it.col, 22, 240, 3.2, 0.7); g.fx.spray(x, y, GOLD, 8, -Math.PI / 2, 1.4, 160, 120);
      g.fx.ring(x, y, GOLD, R * 2.4, 0.4); g.fx.shake(1.6, 0.08);
      g.fx.text(x, y - 50, 'Perfect', GOLD, 20); g.fx.text(x, y - 28, '+' + pts, '#ffffff', 15);
      chime(2 + Math.floor(S.vine / 2.5), 0.16);
      TA.tone({ noise: true, f: 7000, hp: true, d: 0.25, v: 0.03 });
      g.buzz(10);
      vineAdd(g, 1);
    } else if (ph === 'good') {
      pts = 40 * m; S.goods++;
      g.addScore(pts);
      g.fx.burst(x, y, it.col, 12, 180, 2.6);
      g.fx.text(x, y - 48, 'Good', '#c9d6ff', 17); g.fx.text(x, y - 28, '+' + pts, '#ffffff', 14);
      chime(Math.floor(S.vine / 2.5), 0.11);
    } else if (ph === 'early') {
      pts = 10; S.early++;
      g.addScore(pts);
      g.fx.burst(x, y, STEM, 8, 120, 2.2);
      g.fx.text(x, y - 46, 'Too early', '#9fb4d8', 16);
      TA.tone({ f: 260, f2: 180, d: 0.16, type: 'triangle', v: 0.1 });
      vineCut(g, 3);
    } else {
      pts = 15; S.late++;
      g.addScore(pts);
      g.fx.burst(x, y, '#8b7f9a', 10, 120, 2.4);
      g.fx.text(x, y - 46, 'Late', '#b49ab8', 16);
      TA.tone({ f: 230, f2: 150, d: 0.2, type: 'triangle', v: 0.1 });
      vineCut(g, 3);
    }
  }

  function loseLife(g, x, y) {
    if (S.daily || S.demo) return;
    if (gentle()) {
      g.fx.text(x, y - 62, 'Night 1: no leaf lost', '#ffe8a8', 13);
      g.fx.ring(22 + (S.lives - 1) * 26, 26, LIME, 20, 0.35);
      TA.tone({ f: 440, f2: 520, d: 0.14, type: 'sine', v: 0.08 });
      return;
    }
    S.lives--;
    S.leafFall.push({ x: 22 + S.lives * 26, y: 26, vy: 0, vx: 30, rot: 0, t: 0 });
    g.fx.shake(5, 0.25); g.buzz([20, 30, 40]);
    if (S.lives <= 0 && S.phase === 'play') {
      S.phase = 'end'; S.endT = 0; g.timeScale = 0.35;
      g.fx.flash('#2a1840', 0.35);
    }
  }

  function wiltItem(g, it) {
    it.st = 'dead'; it.stT = 0;
    if (S.demo) return;
    S.wilts++;
    g.fx.spray(it.x, it.y, '#7a7290', 10, Math.PI / 2, 1.6, 70, 140);
    g.fx.text(it.x, it.y - 40, 'Wilted', '#a99abf', 17);
    TA.tone({ f: 330, f2: 140, d: 0.6, type: 'sine', v: 0.13 });
    TA.tone({ f: 165, f2: 90, d: 0.5, type: 'triangle', v: 0.06 });
    vineCut(g, 6);
    /* the garden's first seconds are for learning: a flower that wilts
       before the player has picked any costs no leaf */
    if (S.now < 12 && S.perfects + S.goods + S.early + S.late === 0) { g.fx.text(it.x, it.y - 62, 'Tap at full bloom', '#ffe8a8', 14); return; }
    loseLife(g, it.x, it.y);
  }

  function catchBee(g) {
    var b = S.bee; if (!b || b.caught) return;
    b.caught = true; b.ct = 0;
    S.beesCaught++;
    var pts = 250 * mult();
    g.addScore(pts);
    S.pollenT = POLLEN_T;
    g.fx.burst(b.x, b.y, GOLD, 26, 260, 3, 0.8); g.fx.ring(b.x, b.y, GOLD, 70, 0.45);
    g.fx.text(b.x, b.y - 36, 'Bee bonus +' + pts, GOLD, 18);
    g.fx.text(W / 2, 182, 'Pollen: wider Perfect', '#ffe8a8', 14);
    g.sfx('power'); g.buzz(15);
  }

  function tapAt(g, x, y) {
    S.lastTapAt = S.now;
    if (S.phase !== 'play') return;
    var b = S.bee, best = null, bd = HIT_R;
    for (var i = 0; i < S.items.length; i++) {
      var it = S.items[i];
      if (it.st !== 'grow') continue;
      var d = TA.dist(x, y, it.x, it.y + 6);
      if (d < bd) { bd = d; best = it; }
    }
    // the bee wins when the tap is closer to it than to any flower, but a flower
    // in its bloom window keeps the tap unless the bee itself was tapped squarely
    if (b && !b.caught) {
      var db = TA.dist(x, y, b.x, b.y), ripe = best && !best.weed && Math.abs(S.now - best.peak) <= best.good;
      if (db < BEE_R && db < bd && (!ripe || db < 16)) { catchBee(g); return; }
    }
    if (best) tapItem(g, best);
    else g.fx.burst(x, y, 'rgba(160,170,220,0.6)', 4, 60, 1.6, 0.35);
  }
  function tapPlot(g, p) {
    for (var i = 0; i < S.items.length; i++) { var it = S.items[i]; if (it.plot === p && it.st === 'grow') { tapItem(g, it); return; } }
    g.fx.burst(PLOTS[p].x, PLOTS[p].y + 40, 'rgba(160,170,220,0.6)', 4, 60, 1.6, 0.35);
  }

  /* ---------- update ---------- */
  function world(g, dt, now) {
    for (var i = S.items.length - 1; i >= 0; i--) {
      var it = S.items[i];
      it.stT += dt;
      if (it.st === 'grow') {
        if (it.weed) { if (now > it.born + it.life) { it.st = 'gone'; it.stT = 0; } }
        else {
          if (!it.cued && now >= it.peak - it.perf) { it.cued = true; if (!S.demo) TA.tone({ f: TA.note(it.note + 4, 1046), d: 0.3, type: 'sine', v: 0.03 }); }
          if (S.demo && now >= it.peak + 0.05) { it.st = 'picked'; it.res = 'perfect'; it.stT = 0; g.fx.burst(it.x, it.y, it.col, 10, 160, 2.4); }
          else if (now > it.peak + it.wilt && S.phase === 'play') wiltItem(g, it);
        }
      }
      var done = (it.st === 'picked' && it.stT > 0.55) || (it.st === 'dead' && it.stT > 1.1) || (it.st === 'gone' && it.stT > 0.6) || (it.st === 'pulled' && it.stT > 0.5);
      if (done) S.items.splice(i, 1);
    }
    var b = S.bee;
    if (b) {
      b.t += dt;
      if (b.caught) { b.ct += dt; b.y -= 140 * dt; b.x += b.dir * 160 * dt; if (b.ct > 0.8) S.bee = null; }
      else {
        b.x += b.dir * b.speed * dt;
        b.y = b.y0 + Math.sin(b.t * 2.2 + b.ph) * 34 + Math.sin(b.t * 5.1) * 6;
        if (Math.random() < dt * 12) g.fx.parts.length < 500 && g.fx.parts.push({ x: b.x - b.dir * 8, y: b.y + 2, vx: -b.dir * 20, vy: 10, life: 0.5, max: 0.5, size: 1.4, color: GOLD, drag: 2, g: 0 });
        if (b.x < -50 || b.x > W + 50) S.bee = null;
      }
    }
    if (S.pollenT > 0) S.pollenT = Math.max(0, S.pollenT - dt);
    S.vineShow += (S.vine - S.vineShow) * Math.min(1, dt * 6);
    if (S.vineFlash > 0) S.vineFlash = Math.max(0, S.vineFlash - dt * 1.2);
    if (S.bannerT > 0) S.bannerT -= dt;
    for (i = S.leafFall.length - 1; i >= 0; i--) {
      var lf = S.leafFall[i]; lf.t += dt; lf.vy += 260 * dt; lf.y += lf.vy * dt; lf.x += Math.sin(lf.t * 6) * 40 * dt + lf.vx * dt; lf.rot += dt * 3;
      if (lf.y > H + 20) S.leafFall.splice(i, 1);
    }
  }
  function ambient(dt) {
    for (var i = 0; i < S.flies.length; i++) {
      var f = S.flies[i]; f.ph += dt * f.sp;
      f.x += Math.cos(f.ph * 1.3) * 12 * dt; f.y += Math.sin(f.ph) * 10 * dt;
      if (f.x < -10) f.x = W + 10; if (f.x > W + 10) f.x = -10;
      if (f.y < 150) f.y = 150; if (f.y > 620) f.y = 620;
    }
  }

  function update(g, dt, raw) {
    var now = S.now = g.t;
    ambient(raw);
    if (S.phase === 'end') {
      S.endT += raw;
      world(g, dt, now);
      if (S.endT > 1.2) finish(g);
      return;
    }
    if (S.daily && now >= DAILY_LEN) { S.phase = 'end'; S.endT = 0.6; g.fx.flash(GOLD, 0.18); return; }
    schedule(g, now);
    world(g, dt, now);
    pad(now);
    if (!S.daily) {
      var n = 1 + Math.floor(now / NIGHT_LEN);
      if (n !== S.night) {
        S.night = n; g.stat('night', n);
        S.banner = 'Night ' + n; S.bannerSub = n === 2 ? 'Now a wilt or a weed costs a leaf' : 'The garden grows faster'; S.bannerT = 2.2;
        [0, 4, 7].forEach(function (s, j) { chime(s, 0.07, j * 0.12); });
      }
    }
  }

  function finish(g) {
    var total = S.perfects + S.goods + S.early + S.late + S.wilts;
    var acc = total ? Math.round(S.perfects / total * 100) : 0;
    if (S.daily) {
      var rank = acc >= 90 ? 'S' : acc >= 75 ? 'A' : acc >= 55 ? 'B' : acc >= 35 ? 'C' : 'D';
      g.over({
        title: 'Garden closed', message: 'Garden rating ' + rank + ' · ' + acc + '% of flowers picked at full bloom. Same garden for everyone today.',
        stats: [['Perfect', S.perfects], ['Wilted', S.wilts], ['Longest vine', S.bestVine], ['Bees', S.beesCaught]], delay: 700
      });
    } else {
      g.over({
        title: 'The garden sleeps', message: 'Three flowers wilted on night ' + S.night + '. ' + acc + '% picked at full bloom.',
        stats: [['Perfect', S.perfects], ['Night', S.night], ['Longest vine', S.bestVine], ['Bees', S.beesCaught]], delay: 700
      });
    }
    g.timeScale = 1;
  }

  /* demo garden behind the start screen */
  function idle(g, dt) {
    if (!S) return;
    ambient(dt);
    if (g.state() === 'ready') {
      if (!S.demo) newRun(g, true);
      S.demoT += dt; S.now = S.demoT;
      schedule(g, S.demoT); world(g, dt, S.demoT);
    } else {
      S.now += dt * 0.35; world(g, dt * 0.35, S.now);
    }
  }

  /* ---------- drawing ---------- */
  function vinePt(u) {
    var x = 16 + u * (W - 32);
    return { x: x, y: 124 + Math.sin(u * Math.PI * 4) * 12 + Math.sin(u * 17) * 2 };
  }
  var VINE_COLS = [CYAN, GOLD, PINK, VIOLET];
  function drawVine(ctx, t) {
    var i, u, p, steps = 90;
    // track
    ctx.strokeStyle = 'rgba(140,150,220,0.13)'; ctx.lineWidth = 2; ctx.setLineDash([3, 6]);
    ctx.beginPath();
    for (i = 0; i <= steps; i++) { p = vinePt(i / steps); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
    ctx.stroke(); ctx.setLineDash([]);
    for (var m = 1; m <= 3; m++) {
      p = vinePt(m * VSTEP / VMAX);
      var lit = S.vine >= m * VSTEP;
      TA.text(ctx, 'x' + (m + 1), p.x, p.y - 17, 10, lit ? GOLD : 'rgba(170,180,230,0.4)', 'center', '800');
    }
    p = vinePt(1);
    TA.text(ctx, '★', p.x - 2, p.y - 17, 12, S.vine >= VMAX - 4 ? GOLD : 'rgba(170,180,230,0.4)');
    var len = C(S.vineShow / VMAX, 0, 1);
    var col = VINE_COLS[S.vineLevel % VINE_COLS.length];
    if (len > 0.002) {
      var n = Math.max(2, Math.round(steps * len));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = col; ctx.globalAlpha = 0.22; ctx.lineWidth = 9;
      ctx.beginPath();
      for (i = 0; i <= n; i++) { p = vinePt(i / steps * (len * steps / n)); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
      ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 2.6; ctx.strokeStyle = col; ctx.stroke();
      ctx.restore();
      // leaves and little blossoms along it
      var segs = Math.floor(S.vineShow + 0.001);
      for (i = 1; i <= segs; i++) {
        u = i / VMAX; p = vinePt(u);
        var side = i % 2 ? -1 : 1, q = vinePt(u + 0.004), ang = Math.atan2(q.y - p.y, q.x - p.x) + side * 1.0;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
        ctx.fillStyle = i % VSTEP === 0 ? GOLD : STEM; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.ellipse(6, 0, 6, 2.6, 0, 0, 6.283); ctx.fill();
        ctx.restore();
        if (i % 3 === 0) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          glow(ctx, p.x, p.y, 9, i % VSTEP === 0 ? GOLD : col, 0.6 + 0.3 * Math.sin(t * 3 + i));
          ctx.restore();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 6.283); ctx.fill();
        }
      }
      p = vinePt(len);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y, 16 + 4 * Math.sin(t * 6), col, 0.9);
      ctx.restore();
    }
    if (S.vineFlash > 0) {
      ctx.save(); ctx.globalAlpha = S.vineFlash * 0.6; ctx.strokeStyle = GOLD; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); for (i = 0; i <= steps; i++) { p = vinePt(i / steps); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); } ctx.stroke();
      ctx.restore();
    }
  }

  function petal(ctx, ang, len, wid, pointy) {
    ctx.save(); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    if (pointy) {
      ctx.quadraticCurveTo(wid, len * 0.45, 0, len);
      ctx.quadraticCurveTo(-wid, len * 0.45, 0, 0);
    } else {
      ctx.bezierCurveTo(wid * 1.1, len * 0.25, wid * 0.9, len, 0, len);
      ctx.bezierCurveTo(-wid * 0.9, len, -wid * 1.1, len * 0.25, 0, 0);
    }
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawFlower(ctx, it, now, t) {
    var age = now - it.born, sprout = C(age / SPROUT, 0, 1);
    var d = now - it.peak, openDur = Math.max(0.3, it.peak - it.born - SPROUT);
    var o = TA.ease(C((age - SPROUT) / openDur, 0, 1));
    var w = it.st === 'dead' ? 1 : C((d - it.perf) / Math.max(0.2, it.wilt - it.perf), 0, 1);
    var alpha = 1, scale = 1, lift = 0;
    if (it.st === 'picked') {
      var k = C(it.stT / 0.55, 0, 1);
      alpha = 1 - k; scale = it.res === 'perfect' ? 1 + k * 0.5 : 1 - k * 0.5; lift = -k * 18;
      if (it.res !== 'early' && it.res !== 'late') w = 0;
    }
    if (it.st === 'dead') { alpha = 1 - C((it.stT - 0.4) / 0.7, 0, 1); }
    var baseX = PLOTS[it.plot].x, baseY = PLOTS[it.plot].y + 52;
    var sway = Math.sin(t * 1.4 + it.sway) * 2.5 * (1 - w);
    var hx = it.x + sway + w * 6, hy = L(baseY, it.y, sprout) + w * 22 + lift;
    ctx.globalAlpha = alpha;
    // stem
    ctx.strokeStyle = w > 0.5 ? mix(STEM, w * 0.8) : STEM; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(baseX + (hx - baseX) * 0.2 - 8 * (1 - w), (baseY + hy) / 2, hx, hy + 4);
    ctx.stroke();
    if (sprout > 0.6) {
      var ly = L(baseY, hy, 0.45), lx = L(baseX, hx, 0.4), lw = 11 * C((sprout - 0.6) / 0.4, 0, 1);
      ctx.fillStyle = mix(STEM, w * 0.7, 0.9);
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(-0.6 + w * 0.8); ctx.beginPath(); ctx.ellipse(lw * 0.8, 0, lw, 3.6, 0, 0, 6.283); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(lx, ly + 6); ctx.rotate(Math.PI + 0.6 - w * 0.8); ctx.beginPath(); ctx.ellipse(lw * 0.7, 0, lw * 0.85, 3.2, 0, 0, 6.283); ctx.fill(); ctx.restore();
    }
    if (sprout < 1) { ctx.globalAlpha = 1; return; }
    var ph = it.st === 'grow' ? phaseOf(it, now) : null;
    var full = ph === 'perfect';
    // approach ring: closes onto the petal tips at full bloom
    if (it.st === 'grow' && d < it.good && S.phase === 'play') {
      var lead = C(-d / 1.3, 0, 1), rr = R + 4 + lead * R * 1.25;
      if (-d < 1.3) {
        ctx.lineWidth = full ? 3 : 2;
        ctx.strokeStyle = full ? GOLD : (ph === 'good' ? 'rgba(201,214,255,0.75)' : 'rgba(201,214,255,' + (0.14 + (1 - lead) * 0.45) + ')');
        if (!full) ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.arc(hx, hy, full ? R + 4 + Math.sin(t * 30) * 1.2 : rr, 0, 6.283); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.save(); ctx.translate(hx, hy); ctx.scale(scale, scale);
    if (S.pollenT > 0 && it.st === 'grow') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * 1.6, GOLD, 0.16 * alpha); ctx.restore(); }
    var bloomGlow = o * (1 - w) * (full ? 1 : 0.45);
    if (bloomGlow > 0.02) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * (full ? 2.3 : 1.8), it.col, bloomGlow * alpha); ctx.restore(); }
    ctx.globalAlpha = alpha;
    // sepals (bud cup)
    if (o < 0.7) {
      ctx.fillStyle = STEM;
      for (var s = -1; s <= 1; s += 2) { ctx.save(); ctx.rotate(s * 0.5); ctx.beginPath(); ctx.ellipse(0, 4, 4, 9 * (1 - o), 0, 0, 6.283); ctx.fill(); ctx.restore(); }
    }
    var n = it.n, len = L(R * 0.5, R, o), wid = L(R * 0.2, R * (it.pointy ? 0.36 : 0.42), o) * (1 - w * 0.4);
    var droop = w * 1.2;
    ctx.fillStyle = mix(it.col, w * 0.85, 0.32 + o * 0.38);
    ctx.strokeStyle = mix(it.col, w * 0.85, 0.95); ctx.lineWidth = 1.8;
    for (var i = 0; i < n; i++) {
      var fullA = it.rot + i / n * Math.PI * 2, closedA = Math.PI + (i - (n - 1) / 2) * 0.16;
      var a = L(closedA, fullA, o);
      // wilting: petals fall toward the ground
      var down = 0; // petal angle where it points straight down (rotate frame: 0 = down)
      var diff = Math.atan2(Math.sin(down - a), Math.cos(down - a));
      a += diff * droop * 0.55;
      petal(ctx, a, len * (1 - w * 0.25), wid, it.pointy);
    }
    // centre
    var cr = L(3, R * 0.27, o);
    ctx.fillStyle = full ? '#fff6d6' : mix(it.col === GOLD ? PINK : GOLD, w * 0.8);
    ctx.beginPath(); ctx.arc(0, 0, cr, 0, 6.283); ctx.fill();
    if (full) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke(); }
    if (o > 0.5 && w < 0.5) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (var dd = 0; dd < 5; dd++) { var da = dd * 1.256 + t * 0.4; ctx.beginPath(); ctx.arc(Math.cos(da) * cr * 0.55, Math.sin(da) * cr * 0.55, 1, 0, 6.283); ctx.fill(); }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawWeed(ctx, it, now, t) {
    var age = now - it.born, grow = TA.ease(C(age / 0.45, 0, 1));
    var fade = it.st === 'gone' ? 1 - C(it.stT / 0.6, 0, 1) : it.st === 'pulled' ? 1 - C(it.stT / 0.5, 0, 1) : 1;
    var shrink = it.st === 'gone' ? 1 - C(it.stT / 0.6, 0, 1) * 0.6 : 1;
    var baseX = PLOTS[it.plot].x, baseY = PLOTS[it.plot].y + 52;
    var hx = it.x + Math.sin(t * 3 + it.sway) * 4, hy = L(baseY, it.y + 8, grow);
    var lift = it.st === 'pulled' ? -C(it.stT / 0.5, 0, 1) * 40 : 0;
    hy += lift;
    ctx.globalAlpha = fade;
    // thorny stem
    ctx.strokeStyle = '#5f7f22'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(baseX, baseY + lift * 0.6); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = LIME; ctx.lineWidth = 1.6;
    for (var k = 1; k <= 3; k++) {
      var sx = L(baseX, hx, k / 4), sy = L(baseY, hy, k / 4), s = k % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + s * 8, sy - 5); ctx.stroke();
    }
    // jagged leaves at the base
    ctx.fillStyle = '#1b2410'; ctx.strokeStyle = LIME; ctx.lineWidth = 1.4;
    for (var side = -1; side <= 1; side += 2) {
      ctx.beginPath(); ctx.moveTo(baseX, baseY);
      for (var j = 1; j <= 5; j++) ctx.lineTo(baseX + side * j * 5.5 * grow, baseY - (j % 2 ? 9 : 3) * grow - j * 1.2);
      ctx.lineTo(baseX + side * 30 * grow, baseY - 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // spiky head
    var r1 = 22 * grow * shrink, r0 = 10 * grow * shrink, pts = 11, spin = t * 0.6 + it.sway;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, hx, hy, r1 * 2, LIME, 0.22 * fade); ctx.restore();
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#16101f'; ctx.strokeStyle = LIME; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < pts * 2; i++) {
      var a = spin + i / (pts * 2) * Math.PI * 2, rr = i % 2 ? r0 : r1;
      if (i) ctx.lineTo(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr); else ctx.moveTo(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PINK;
    ctx.beginPath(); ctx.arc(hx - 4, hy - 1, 2 * grow, 0, 6.283); ctx.arc(hx + 4, hy - 1, 2 * grow, 0, 6.283); ctx.fill();
    if (it.hint && it.st === 'grow' && !S.demo) TA.text(ctx, 'Weed: leave it!', hx, hy - 36, 13, LIME, 'center', '800');
    ctx.globalAlpha = 1;
  }

  function drawBee(ctx, b, t) {
    var a = b.caught ? 1 - C(b.ct / 0.8, 0, 1) : 1;
    ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.dir, 1);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 34, GOLD, 0.5 * a); ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a;
    if (!b.caught) { ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.arc(0, 0, BEE_R - 10, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); }
    var flap = Math.sin(t * 40) * 0.5;
    ctx.fillStyle = 'rgba(220,235,255,0.55)'; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
    ctx.save(); ctx.rotate(-0.4 + flap); ctx.beginPath(); ctx.ellipse(-2, -11, 6, 10, 0, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.rotate(0.2 - flap); ctx.beginPath(); ctx.ellipse(4, -10, 5, 8, 0, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#1a1424';
    ctx.fillRect(-5, -8.5, 3.4, 17); ctx.fillRect(2, -8.2, 3.4, 16.4);
    ctx.beginPath(); ctx.arc(11, -1, 4.5, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(12.5, -2, 1.3, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#1a1424'; ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-18, -2); ctx.lineTo(-13, 3); ctx.fill();
    ctx.restore();
    if (b.hint && !b.caught && !S.demo) TA.text(ctx, 'Tap the bee!', b.x, b.y - 34, 13, GOLD, 'center', '800');
  }

  function leafIcon(ctx, x, y, on, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || -0.5);
    ctx.fillStyle = on ? LIME : 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.quadraticCurveTo(0, -9, 10, 0); ctx.quadraticCurveTo(0, 9, -9, 0); ctx.fill();
    if (on) { ctx.strokeStyle = 'rgba(10,20,10,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(8, 0); ctx.stroke(); }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!bg) buildBg();
    var t = g.t + (S ? S.demoT : 0), now = S ? S.now : 0, i;
    ctx.drawImage(bg, 0, 0);
    for (i = 0; i < stars.length; i++) {
      var st = stars[i], a = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph));
      ctx.fillStyle = 'rgba(235,240,255,' + a + ')'; ctx.beginPath(); ctx.arc(st.x, st.y, 1.5, 0, 6.283); ctx.fill();
    }
    if (!S) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.flies.length; i++) {
      var f = S.flies[i], fa = 0.35 + 0.35 * Math.sin(f.ph * 3);
      glow(ctx, f.x, f.y, 7, f.col, fa);
    }
    ctx.restore();
    drawVine(ctx, t);
    // key labels on the plots (hidden once the player taps by touch)
    if (S.kbd !== 'touch' && !S.demo) {
      for (i = 0; i < 9; i++) TA.text(ctx, KEYLBL[i], PLOTS[i].x + 44, PLOTS[i].y + 58, 10, S.kbd === 'key' ? 'rgba(201,214,255,0.55)' : 'rgba(201,214,255,0.22)', 'center', '800');
    }
    for (i = 0; i < S.items.length; i++) {
      var it = S.items[i];
      if (it.weed) drawWeed(ctx, it, now, t); else drawFlower(ctx, it, now, t);
    }
    if (S.bee) drawBee(ctx, S.bee, t);
  }

  function drawTop(g, ctx) {
    if (!S || S.demo) return;
    var i;
    if (S.daily) {
      var left = C(DAILY_LEN - S.now, 0, DAILY_LEN), frac = left / DAILY_LEN;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; TA.rrect(ctx, 16, 20, 150, 8, 4); ctx.fill();
      ctx.fillStyle = left < 10 ? PINK : CYAN; TA.rrect(ctx, 16, 20, Math.max(8, 150 * frac), 8, 4); ctx.fill();
      TA.text(ctx, Math.ceil(left) + 's', 176, 24, 13, '#e6ecff', 'left');
    } else {
      for (i = 0; i < LIVES; i++) leafIcon(ctx, 22 + i * 26, 26, i < S.lives);
      if (gentle()) {
        var gl = C(NIGHT_LEN - S.now, 0, NIGHT_LEN);
        TA.text(ctx, 'GENTLE NIGHT · ' + Math.ceil(gl) + 's', 12, 52, 10, LIME, 'left', '800');
      }
      for (i = 0; i < S.leafFall.length; i++) { var lf = S.leafFall[i]; leafIcon(ctx, lf.x, lf.y, true, lf.rot); }
    }
    var m = mult();
    TA.text(ctx, 'x' + m, W - 18, 26, 22, m > 1 ? GOLD : '#c9d6ff', 'right', '900');
    TA.text(ctx, 'VINE', W - 52, 27, 10, 'rgba(201,214,255,0.6)', 'right', '800');
    if (S.pollenT > 0) {
      ctx.fillStyle = 'rgba(255,209,102,0.18)'; TA.rrect(ctx, W - 118, 44, 100, 5, 3); ctx.fill();
      ctx.fillStyle = GOLD; TA.rrect(ctx, W - 118, 44, 100 * S.pollenT / POLLEN_T, 5, 3); ctx.fill();
      TA.text(ctx, 'pollen', W - 124, 47, 10, GOLD, 'right', '700');
    }
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.5, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.5)'; TA.rrect(ctx, W / 2 - 120, 154, 240, 50, 14); ctx.fill();
      TA.text(ctx, S.banner, W / 2, 171, 22, '#ffffff', 'center', '900');
      TA.text(ctx, S.bannerSub, W / 2, 192, 12, '#c9d6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- run ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__bloom = {
      S: function () { return S; }, P: P, plots: PLOTS, phaseOf: phaseOf,
      K: { R: R, HIT_R: HIT_R, BEE_R: BEE_R, VMAX: VMAX, DAILY_LEN: DAILY_LEN, SPROUT: SPROUT }
    };
  }
  TA.run({
    slug: 'bloom-tap', width: W, height: H, maxScale: 1.25,
    coachAt: 0.37,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'The garden grows faster every night. Night 1 is gentle; after that three lost leaves end the run.' },
      { id: 'daily', label: "Today's run", hint: 'One 90 second garden, the same for everyone today. No lives, just your best score.' }
    ],
    seedSalt: 53,
    /* the first buds wait for the player's first touch */
    waitForInput: true, waitText: 'Tap to wake the garden',
    setup: function (g) { newRun(g, false); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: function (g, p, e) {
      S.kbd = e && e.pointerType === 'touch' ? 'touch' : 'mouse';
      tapAt(g, p.x, p.y);
    },
    key: function (g, k) {
      if (k in KEYMAP) { S.kbd = 'key'; if (S.phase === 'play') tapPlot(g, KEYMAP[k]); return; }
      if (k === 'Space' || k === 'KeyB') { S.kbd = 'key'; if (S.bee && !S.bee.caught && S.phase === 'play' && S.bee.x > 0 && S.bee.x < W) catchBee(g); }
    }
  });
})();
