/* Nova Rush — dash-combat arena. Steer a spark of light, dash straight
   through enemies to destroy them, chain kills to refill your dash, and
   pick an upgrade after every wave. A boss arrives every fifth wave.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 640;
  var COL = { player: '#7df9ff', drifter: '#ff4fa3', charger: '#ff9f1c', shooter: '#a77bff', splitter: '#3ddc97', mini: '#7dffb8', tank: '#29b6ff', boss: '#ffd166', bullet: '#ff6b8b', shard: '#ffe27a' };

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

  var UPGRADES = [
    { id: 'reach', name: 'Long Dash', desc: 'Dash 25% farther', max: 3, icon: '➶' },
    { id: 'recharge', name: 'Quick Charge', desc: 'Dash recharges 20% faster', max: 3, icon: '⟳' },
    { id: 'charge', name: 'Twin Dash', desc: 'Hold one extra dash charge', max: 1, icon: '⇉' },
    { id: 'vital', name: 'Vital Core', desc: '+1 max heart and heal fully', max: 2, icon: '♥' },
    { id: 'shock', name: 'Shockwave', desc: 'Every dash ends in a blast', max: 2, icon: '✺' },
    { id: 'magnet', name: 'Magnet', desc: 'Pull shards from twice as far', max: 1, icon: '◎' },
    { id: 'warp', name: 'Time Warp', desc: 'Kills slow time for a moment', max: 1, icon: '⌛' },
    { id: 'shield', name: 'Phase Shield', desc: 'Block the first hit each wave', max: 1, icon: '⬡' },
    { id: 'keeper', name: 'Combo Keeper', desc: 'Combos last 50% longer', max: 2, icon: '✶' },
    { id: 'heal', name: 'Repair', desc: 'Restore 1 heart', max: 99, icon: '+' }
  ];

  var S; // run state

  function newRun(g) {
    S = {
      p: { x: W / 2, y: H * 0.62, vx: 0, vy: 0, r: 10, fx: 0, fy: -1, inv: 0, trail: [] },
      dash: null, charges: 1, chargeT: 0, lastDashAt: -9,
      hearts: 3, maxHearts: 3, shieldUp: false,
      up: {}, enemies: [], bullets: [], shards: [], spawns: [], queue: [],
      wave: 0, phase: 'intro', phaseT: 0, hitThisWave: false,
      combo: 0, comboT: 0, bestCombo: 0, kills: 0, dashes: 0, warpT: 0,
      choices: [], pick: -1, banner: '', bannerT: 0, pulses: [], deathT: 0,
      steerTouch: null, shardSoundT: 0, heartbeat: 0
    };
    g.stat('wave', 1);
    beginWave(g);
  }

  function lvl(id) { return S.up[id] || 0; }
  function dashDist() { return 150 * (1 + 0.25 * lvl('reach')); }
  function dashCooldown() { return 0.72 * Math.pow(0.8, lvl('recharge')); }
  function maxCharges() { return 1 + lvl('charge'); }
  function comboWindow() { return 1.7 * (1 + 0.5 * lvl('keeper')); }
  function multiplier() { return Math.min(8, 1 + Math.floor(S.combo / 4)); }

  /* ---------- waves ---------- */
  function beginWave(g) {
    S.wave++;
    g.stat('wave', S.wave);
    S.phase = 'wave'; S.phaseT = 0; S.hitThisWave = false;
    S.shieldUp = lvl('shield') > 0;
    S.banner = S.wave % 5 === 0 ? 'BOSS WAVE ' + S.wave : 'WAVE ' + S.wave; S.bannerT = 1.6;
    var n = S.wave, r = g.rng;
    var q = [];
    if (n % 5 === 0) {
      q.push({ type: 'boss', at: 1.0 });
      for (var b = 0; b < 2 + Math.floor(n / 5); b++) q.push({ type: 'drifter', at: 1.6 + b * 0.5 });
    } else {
      var count = 4 + Math.floor(n * 1.7);
      /* a newcomer's first wave is a short lesson: three slow drifters to dash through */
      if (n === 1 && g.mode !== 'daily' && TA.store.get('tinyarcade_plays_nova-rush', 0) <= 2) count = 3;
      var types = ['drifter'];
      if (n >= 2) types.push('charger');
      if (n >= 3) types.push('shooter');
      if (n >= 4) types.push('splitter');
      if (n >= 6) types.push('tank');
      var groups = n < 3 ? 2 : 3, t = 0.8;
      for (var i = 0; i < count; i++) {
        var type = i < 2 ? 'drifter' : r.pick(types);
        if (type === 'tank' && r() < 0.5) type = 'drifter';
        q.push({ type: type, at: t });
        t += (i + 1) % Math.ceil(count / groups) === 0 ? 3.2 - Math.min(1.4, n * 0.08) : 0.22 + r() * 0.25;
      }
    }
    S.queue = q;
    g.sfx('power');
  }

  function spawnPoint(g) {
    var r = g.rng, x, y, tries = 0;
    do {
      x = 40 + r() * (W - 80); y = 60 + r() * (H - 120); tries++;
    } while (TA.dist(x, y, S.p.x, S.p.y) < 170 && tries < 30);
    return { x: x, y: y };
  }

  function makeEnemy(type, x, y) {
    S.idc = (S.idc || 0) + 1;
    var w = S.wave, e = { id: S.idc, type: type, x: x, y: y, vx: 0, vy: 0, hp: 1, r: 12, t: 0, st: 'move', stT: 0, ang: 0, hitT: 0 };
    if (type === 'drifter') { e.speed = 62 + w * 3.2; e.r = 11; e.wob = Math.random() * 6; }
    if (type === 'mini') { e.speed = 120 + w * 3; e.r = 7; }
    if (type === 'charger') { e.speed = 45; e.r = 13; }
    if (type === 'shooter') { e.speed = 70; e.r = 13; e.fire = 1.2 + Math.random(); }
    if (type === 'splitter') { e.speed = 42 + w; e.r = 17; }
    if (type === 'tank') { e.speed = 34; e.r = 19; e.hp = 3; }
    if (type === 'boss') { e.r = 40; e.hp = e.maxHp = 10 + w * 2; e.speed = 40; e.fire = 2.2; e.summon = 6; }
    if (type === 'tank') e.speed += Math.min(30, w * 1.2);
    // from wave 9 some enemies come armoured: one extra hit, marked with a white ring
    if (type !== 'boss' && type !== 'mini' && w >= 9 && TA.current.rng() < Math.min(0.45, (w - 8) * 0.05)) { e.hp += 1; e.elite = true; }
    return e;
  }

  /* ---------- dash ---------- */
  function tryDash(g, dx, dy) {
    if (S.phase !== 'wave' || S.dash) return;
    if (S.charges <= 0) { g.sfx('miss'); return; }
    var len = Math.hypot(dx, dy);
    if (len < 0.001) { dx = S.p.fx; dy = S.p.fy; len = 1; }
    dx /= len; dy /= len;
    S.charges--; if (S.charges < maxCharges() && S.chargeT <= 0) S.chargeT = dashCooldown();
    S.dash = { dx: dx, dy: dy, t: 0, dur: 0.15, dist: dashDist(), sx: S.p.x, sy: S.p.y, kills: 0, hit: {} };
    S.p.fx = dx; S.p.fy = dy;
    S.dashes++; S.lastDashAt = g.t;
    g.sfx('dash'); g.buzz(8);
    g.fx.spray(S.p.x, S.p.y, COL.player, 10, Math.atan2(-dy, -dx), 0.9, 240);
  }

  function endDash(g) {
    var d = S.dash; S.dash = null;
    S.p.inv = Math.max(S.p.inv, 0.1);
    S.p.vx = d.dx * 160; S.p.vy = d.dy * 160;
    if (lvl('shock')) {
      var R = 55 + 25 * lvl('shock');
      g.fx.ring(S.p.x, S.p.y, COL.player, R, 0.3);
      for (var i = S.enemies.length - 1; i >= 0; i--) {
        var e = S.enemies[i];
        if (e.type !== 'boss' && TA.dist(e.x, e.y, S.p.x, S.p.y) < R + e.r) damage(g, e, 1, true);
      }
      for (var b = S.bullets.length - 1; b >= 0; b--) if (TA.dist(S.bullets[b].x, S.bullets[b].y, S.p.x, S.p.y) < R) { g.fx.burst(S.bullets[b].x, S.bullets[b].y, COL.bullet, 4, 120, 2); S.bullets.splice(b, 1); }
    }
  }

  /* ---------- combat ---------- */
  function damage(g, e, amount, viaDash) {
    e.hp -= amount; e.hitT = 0.12;
    if (e.type === 'boss') {
      g.fx.hitstop(0.06); g.fx.shake(7, 0.2); g.sfx('hit');
      g.fx.burst(e.x, e.y, COL.boss, 12, 260);
      if (e.hp > 0) { addCombo(g, e.x, e.y, 25); return false; }
    }
    if (e.hp > 0) {
      g.sfx('hit'); g.fx.burst(e.x, e.y, COL[e.type], 8, 200);
      var a = Math.atan2(e.y - S.p.y, e.x - S.p.x);
      e.vx += Math.cos(a) * 260; e.vy += Math.sin(a) * 260;
      return false;
    }
    kill(g, e);
    return true;
  }

  function addCombo(g, x, y, base) {
    S.combo++; S.comboT = comboWindow();
    if (S.combo > S.bestCombo) S.bestCombo = S.combo;
    var m = multiplier(), pts = base * m;
    g.addScore(pts);
    g.fx.text(x, y - 16, '+' + pts, m > 1 ? '#ffe27a' : '#ffffff', 15 + Math.min(10, m * 1.5));
    if (S.combo > 0 && S.combo % 4 === 0 && m > 1) { g.fx.text(W / 2, 92, 'x' + m + ' COMBO', '#ffe27a', 24); }
    g.sfx('combo', S.combo);
  }

  function kill(g, e) {
    var i = S.enemies.indexOf(e);
    if (i > -1) S.enemies.splice(i, 1);
    S.kills++;
    var base = { drifter: 10, mini: 8, charger: 20, shooter: 25, splitter: 20, tank: 40, boss: 500 }[e.type] || 10;
    addCombo(g, e.x, e.y, base);
    g.fx.burst(e.x, e.y, COL[e.type], e.type === 'boss' ? 70 : 18, e.type === 'boss' ? 420 : 260, e.type === 'boss' ? 4.5 : 3);
    g.fx.ring(e.x, e.y, COL[e.type], e.r * 3, 0.35);
    g.fx.hitstop(e.type === 'boss' ? 0.25 : 0.03);
    g.fx.shake(e.type === 'boss' ? 16 : 3.5, e.type === 'boss' ? 0.6 : 0.12);
    S.pulses.push({ x: e.x, y: e.y, t: 0, big: e.type === 'boss' });
    if (e.type === 'boss') { g.sfx('boom'); g.fx.flash('#ffd166', 0.45); g.buzz(60); }
    var drops = e.type === 'boss' ? 24 : e.type === 'tank' ? 4 : 1 + (Math.random() < 0.5 ? 1 : 0);
    for (var d = 0; d < drops; d++) {
      var a = Math.random() * 6.283, s = 60 + Math.random() * 140;
      S.shards.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 7 });
    }
    if (e.type === 'splitter') {
      for (var k = 0; k < 2; k++) {
        var m = makeEnemy('mini', e.x + (k ? 12 : -12), e.y);
        var an = Math.atan2(e.y - S.p.y, e.x - S.p.x) + (k ? 0.9 : -0.9);
        m.vx = Math.cos(an) * 220; m.vy = Math.sin(an) * 220; m.stun = 0.35;
        S.enemies.push(m);
      }
    }
    if (lvl('warp')) S.warpT = 0.45;
    if (S.dash) {
      S.dash.kills++;
      // the chain: a kill during a dash refunds one charge
      if (S.charges < maxCharges()) { S.charges++; if (S.charges >= maxCharges()) S.chargeT = 0; }
      S.refundFlash = 0.25;
    }
  }

  function hurt(g, src) {
    if (S.p.inv > 0 || S.dash || S.phase !== 'wave') return;
    if (S.shieldUp) {
      S.shieldUp = false; S.p.inv = 0.9;
      g.fx.ring(S.p.x, S.p.y, '#9be7ff', 70, 0.4); g.sfx('spring'); g.fx.shake(4, 0.15);
      return;
    }
    S.hearts--; S.hitThisWave = true; S.combo = 0; S.comboT = 0;
    S.p.inv = 1.3;
    g.fx.flash('#ff2e5b', 0.4); g.fx.shake(10, 0.35); g.fx.hitstop(0.09); g.sfx('hurt'); g.buzz([30, 30, 60]);
    g.fx.burst(S.p.x, S.p.y, '#ff6b8b', 22, 280);
    var a = src ? Math.atan2(S.p.y - src.y, S.p.x - src.x) : 0;
    S.p.vx = Math.cos(a) * 340; S.p.vy = Math.sin(a) * 340;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i]; if (e.type === 'boss') continue;
      var ea = Math.atan2(e.y - S.p.y, e.x - S.p.x), d = TA.dist(e.x, e.y, S.p.x, S.p.y);
      if (d < 140) { e.vx += Math.cos(ea) * 300; e.vy += Math.sin(ea) * 300; }
    }
    if (S.hearts <= 0) {
      S.phase = 'dead'; S.deathT = 0; g.timeScale = 0.35;
      g.fx.burst(S.p.x, S.p.y, COL.player, 60, 380, 4); g.sfx('boom');
    }
  }

  function segCircle(x1, y1, x2, y2, cx, cy, r) {
    var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    var t = l2 ? C(((cx - x1) * dx + (cy - y1) * dy) / l2, 0, 1) : 0;
    return Math.hypot(cx - (x1 + t * dx), cy - (y1 + t * dy)) < r;
  }

  /* ---------- upgrades ---------- */
  function offerUpgrades(g) {
    var pool = UPGRADES.filter(function (u) {
      if (u.id === 'heal') return S.hearts < S.maxHearts;
      return lvl(u.id) < u.max;
    });
    var picks = [];
    while (picks.length < 3 && pool.length) {
      var i = Math.floor(g.rng() * pool.length);
      picks.push(pool.splice(i, 1)[0]);
    }
    S.choices = picks; S.pick = -1;
    S.phase = 'upgrade'; S.phaseT = 0;
  }
  function choose(g, i) {
    if (S.phase !== 'upgrade' || S.phaseT < 0.35 || !S.choices[i]) return;
    var u = S.choices[i];
    S.up[u.id] = (S.up[u.id] || 0) + 1;
    if (u.id === 'vital') { S.maxHearts++; S.hearts = S.maxHearts; }
    if (u.id === 'heal') S.hearts = Math.min(S.maxHearts, S.hearts + 1);
    if (u.id === 'charge') S.charges = maxCharges();
    g.sfx('power');
    g.fx.text(W / 2, H / 2, u.name.toUpperCase(), '#7df9ff', 26);
    S.charges = maxCharges(); S.chargeT = 0;
    beginWave(g);
  }
  function cardRect(i) { var cw = 136, gap = 10, x0 = (W - (cw * 3 + gap * 2)) / 2; return { x: x0 + i * (cw + gap), y: 250, w: cw, h: 170 }; }

  /* ---------- update ---------- */
  function update(g, dt) {
    var p = S.p, i, e;
    if (S.warpT > 0) { S.warpT -= dt / Math.max(0.3, g.timeScale); g.timeScale = S.phase === 'dead' ? g.timeScale : 0.45; }
    else if (S.phase !== 'dead') g.timeScale = 1;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.refundFlash > 0) S.refundFlash -= dt;
    S.phaseT += dt;
    for (i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += dt; if (S.pulses[i].t > 0.9) S.pulses.splice(i, 1); }

    if (S.phase === 'dead') {
      S.deathT += dt / g.timeScale * g.timeScale;
      if (S.phaseT > 0.7) {
        g.timeScale = 1;
        g.over({
          message: 'You reached wave ' + S.wave + '.',
          stats: [['Wave', S.wave], ['Kills', S.kills], ['Best combo', S.bestCombo]],
          delay: 200
        });
      }
      updateWorld(g, dt);
      return;
    }
    if (S.phase === 'upgrade') { updateWorld(g, dt); return; }
    if (S.phase === 'clear') {
      updateWorld(g, dt);
      // pull all shards in
      if (S.phaseT > 1.4) offerUpgrades(g);
      return;
    }

    /* recharge */
    if (S.charges < maxCharges()) {
      S.chargeT -= dt;
      if (S.chargeT <= 0) { S.charges++; g.sfx('tick'); S.chargeT = S.charges < maxCharges() ? dashCooldown() : 0; }
    }
    if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) S.combo = 0; }
    if (p.inv > 0) p.inv -= dt;

    /* movement */
    if (S.dash) {
      var d = S.dash, sp = d.dist / d.dur;
      var ox = p.x, oy = p.y;
      d.t += dt;
      p.x += d.dx * sp * dt; p.y += d.dy * sp * dt;
      if (p.x < p.r || p.x > W - p.r) { d.dx *= -1; p.x = C(p.x, p.r, W - p.r); }
      if (p.y < p.r || p.y > H - p.r) { d.dy *= -1; p.y = C(p.y, p.r, H - p.r); }
      for (i = S.enemies.length - 1; i >= 0; i--) {
        e = S.enemies[i];
        if (d.hit[e.id]) continue;
        if (segCircle(ox, oy, p.x, p.y, e.x, e.y, e.r + p.r + 4)) {
          d.hit[e.id] = true;
          var died = damage(g, e, 1, true);
          if (e.type === 'boss' && !died) { // bounce off the boss
            var ba = Math.atan2(p.y - e.y, p.x - e.x);
            p.x = e.x + Math.cos(ba) * (e.r + p.r + 6); p.y = e.y + Math.sin(ba) * (e.r + p.r + 6);
            S.dash = null; p.vx = Math.cos(ba) * 300; p.vy = Math.sin(ba) * 300; p.inv = 0.5;
            break;
          }
        }
      }
      for (i = S.bullets.length - 1; i >= 0; i--) {
        var bl = S.bullets[i];
        if (segCircle(ox, oy, p.x, p.y, bl.x, bl.y, bl.r + p.r + 6)) {
          S.bullets.splice(i, 1); g.addScore(5); g.fx.burst(bl.x, bl.y, COL.bullet, 6, 160, 2); g.sfx('blip');
        }
      }
      p.trail.push({ x: p.x, y: p.y, a: 1, dash: true });
      if (S.dash && d.t >= d.dur) endDash(g);
    } else {
      var ax = 0, ay = 0, k = g.keys;
      if (k.ArrowLeft || k.KeyA) ax -= 1;
      if (k.ArrowRight || k.KeyD) ax += 1;
      if (k.ArrowUp || k.KeyW) ay -= 1;
      if (k.ArrowDown || k.KeyS) ay += 1;
      var maxV = 255;
      if (ax || ay) {
        var al = Math.hypot(ax, ay); ax /= al; ay /= al;
        p.vx = TA.lerp(p.vx, ax * maxV, 1 - Math.exp(-14 * dt));
        p.vy = TA.lerp(p.vy, ay * maxV, 1 - Math.exp(-14 * dt));
        p.fx = ax; p.fy = ay;
      } else if (g.ptr.type === 'mouse' && S.mouseSteer) {
        var mx = g.ptr.x - p.x, my = g.ptr.y - p.y, ml = Math.hypot(mx, my);
        if (ml > 4) {
          var want = Math.min(maxV, ml * 6);
          p.vx = TA.lerp(p.vx, mx / ml * want, 1 - Math.exp(-12 * dt));
          p.vy = TA.lerp(p.vy, my / ml * want, 1 - Math.exp(-12 * dt));
          p.fx = mx / ml; p.fy = my / ml;
        } else { p.vx *= Math.exp(-12 * dt); p.vy *= Math.exp(-12 * dt); }
      } else if (S.steerTouch) {
        // touchpad-style: finger movement is applied directly in move()
        p.vx *= Math.exp(-10 * dt); p.vy *= Math.exp(-10 * dt);
      } else {
        p.vx *= Math.exp(-8 * dt); p.vy *= Math.exp(-8 * dt);
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.x = C(p.x, p.r, W - p.r); p.y = C(p.y, p.r, H - p.r);
      p.trail.push({ x: p.x, y: p.y, a: 1 });
    }
    if (p.trail.length > 16) p.trail.splice(0, p.trail.length - 16);

    /* spawn queue */
    for (i = S.queue.length - 1; i >= 0; i--) {
      var q = S.queue[i];
      if (S.phaseT >= q.at) {
        var sp2 = q.type === 'boss' ? { x: W / 2, y: 150 } : spawnPoint(g);
        S.spawns.push({ type: q.type, x: sp2.x, y: sp2.y, t: 0, dur: q.type === 'boss' ? 1.4 : 0.8 });
        S.queue.splice(i, 1);
      }
    }
    for (i = S.spawns.length - 1; i >= 0; i--) {
      var s = S.spawns[i]; s.t += dt;
      if (s.t >= s.dur) {
        var ne = makeEnemy(s.type, s.x, s.y);
        S.enemies.push(ne); S.spawns.splice(i, 1);
        g.fx.ring(s.x, s.y, COL[s.type], ne.r * 2.5, 0.3);
        if (s.type === 'boss') { g.sfx('boom'); g.fx.shake(8, 0.4); }
      }
    }

    updateEnemies(g, dt);
    updateWorld(g, dt);

    if (!S.queue.length && !S.spawns.length && !S.enemies.length && S.phase === 'wave') {
      S.phase = 'clear'; S.phaseT = 0;
      var bonus = 100 * S.wave + (S.hitThisWave ? 0 : 150 + 30 * S.wave);
      g.addScore(bonus);
      S.banner = S.hitThisWave ? 'WAVE CLEAR  +' + bonus : 'FLAWLESS  +' + bonus; S.bannerT = 1.4;
      g.sfx('win');
      S.bullets.length = 0;
      S.charges = maxCharges(); S.chargeT = 0;
      if (S.dash) endDash(g);
    }

    if (S.hearts === 1) {
      S.heartbeat -= dt;
      if (S.heartbeat <= 0) { S.heartbeat = 0.9; g.sfx('tick'); }
    }
  }

  function updateEnemies(g, dt) {
    var p = S.p, i, e;
    for (i = S.enemies.length - 1; i >= 0; i--) {
      e = S.enemies[i];
      e.t += dt; if (e.hitT > 0) e.hitT -= dt;
      var dx = p.x - e.x, dy = p.y - e.y, dl = Math.hypot(dx, dy) || 1;
      var tx = 0, ty = 0;
      if (e.stun > 0) { e.stun -= dt; }
      else if (e.type === 'drifter' || e.type === 'mini' || e.type === 'splitter') {
        var wob = e.type === 'drifter' ? Math.sin(e.t * 3 + e.wob) * 0.6 : 0;
        var a = Math.atan2(dy, dx) + wob;
        tx = Math.cos(a) * e.speed; ty = Math.sin(a) * e.speed;
        e.ang = Math.atan2(dy, dx);
      } else if (e.type === 'charger') {
        e.stT += dt;
        if (e.st === 'move') {
          tx = dx / dl * e.speed; ty = dy / dl * e.speed; e.ang = Math.atan2(dy, dx);
          if (dl < 240 && e.stT > 0.8) { e.st = 'wind'; e.stT = 0; e.windT = 0.62 - Math.min(0.2, S.wave * 0.012); e.cx = dx / dl; e.cy = dy / dl; e.ang = Math.atan2(dy, dx); }
        } else if (e.st === 'wind') {
          if (e.stT > e.windT) { e.st = 'charge'; e.stT = 0; g.sfx('whoosh'); }
        } else if (e.st === 'charge') {
          var cs = 520 + Math.min(200, S.wave * 10); tx = e.cx * cs; ty = e.cy * cs;
          e.vx = tx; e.vy = ty;
          if (e.stT > 0.45 || e.x < e.r || e.x > W - e.r || e.y < e.r || e.y > H - e.r) { e.st = 'rest'; e.stT = 0; e.vx *= 0.2; e.vy *= 0.2; }
        } else if (e.st === 'rest') { if (e.stT > 0.7) { e.st = 'move'; e.stT = 0; } }
      } else if (e.type === 'shooter') {
        var want = dl > 230 ? 1 : dl < 170 ? -1 : 0;
        var side = Math.atan2(dy, dx) + Math.PI / 2;
        tx = dx / dl * e.speed * want + Math.cos(side) * 30; ty = dy / dl * e.speed * want + Math.sin(side) * 30;
        e.ang = Math.atan2(dy, dx);
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = Math.max(1.3, 2.6 - S.wave * 0.05);
          var ba = Math.atan2(dy, dx), bs = 165 + Math.min(90, S.wave * 4);
          var spread = S.wave >= 11 ? [-0.22, 0, 0.22] : [0];
          for (var sp3 = 0; sp3 < spread.length; sp3++) {
            var a3 = ba + spread[sp3];
            S.bullets.push({ x: e.x + Math.cos(a3) * e.r, y: e.y + Math.sin(a3) * e.r, vx: Math.cos(a3) * bs, vy: Math.sin(a3) * bs, r: 5, life: 5 });
          }
          g.sfx('blip');
        }
      } else if (e.type === 'tank') {
        tx = dx / dl * e.speed; ty = dy / dl * e.speed; e.ang += dt * 1.2;
      } else if (e.type === 'boss') {
        e.ang += dt * (0.6 + (1 - e.hp / e.maxHp) * 1.2);
        var bx = W / 2 + Math.sin(e.t * 0.5) * 140, by = 170 + Math.sin(e.t * 0.8) * 60;
        tx = (bx - e.x) * 1.4; ty = (by - e.y) * 1.4;
        e.fire -= dt;
        if (e.fire <= 0) {
          var rage = 1 - e.hp / e.maxHp;
          e.fire = 2.4 - rage * 0.9;
          var nB = 10 + Math.floor(rage * 8), off = e.t, gap = Math.floor(g.rng() * nB);
          for (var b = 0; b < nB; b++) {
            if (b === gap || b === (gap + 1) % nB) continue; // always leave a gap
            var aa = off + b / nB * Math.PI * 2;
            S.bullets.push({ x: e.x + Math.cos(aa) * e.r, y: e.y + Math.sin(aa) * e.r, vx: Math.cos(aa) * 130, vy: Math.sin(aa) * 130, r: 5, life: 6 });
          }
          g.sfx('whoosh');
        }
        e.summon -= dt;
        if (e.summon <= 0) {
          e.summon = 7;
          for (var m = 0; m < 2; m++) { var spp = spawnPoint(g); S.spawns.push({ type: 'drifter', x: spp.x, y: spp.y, t: 0, dur: 0.8 }); }
        }
      }
      if (e.type !== 'charger' || e.st !== 'charge') {
        e.vx = TA.lerp(e.vx, tx, 1 - Math.exp(-5 * dt));
        e.vy = TA.lerp(e.vy, ty, 1 - Math.exp(-5 * dt));
      }
      e.x += e.vx * dt; e.y += e.vy * dt;
      e.x = C(e.x, e.r, W - e.r); e.y = C(e.y, e.r, H - e.r);
      if (!S.dash && TA.dist(e.x, e.y, p.x, p.y) < e.r + p.r - 2) hurt(g, e);
    }
    /* light separation so swarms don't stack */
    for (i = 0; i < S.enemies.length; i++) {
      for (var j = i + 1; j < S.enemies.length; j++) {
        var a1 = S.enemies[i], a2 = S.enemies[j];
        var ddx = a2.x - a1.x, ddy = a2.y - a1.y, dd = Math.hypot(ddx, ddy), min = a1.r + a2.r;
        if (dd > 0 && dd < min) {
          var push = (min - dd) / 2, ux = ddx / dd, uy = ddy / dd;
          if (a1.type !== 'boss') { a1.x -= ux * push; a1.y -= uy * push; }
          if (a2.type !== 'boss') { a2.x += ux * push; a2.y += uy * push; }
        }
      }
    }
  }

  function updateWorld(g, dt) {
    var p = S.p, i;
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) { S.bullets.splice(i, 1); continue; }
      if (S.phase === 'wave' && !S.dash && TA.dist(b.x, b.y, p.x, p.y) < b.r + p.r - 3) { S.bullets.splice(i, 1); hurt(g, b); }
    }
    var mag = 75 * (lvl('magnet') ? 2 : 1);
    if (S.phase === 'clear' || S.phase === 'upgrade') mag = 2000;
    for (i = S.shards.length - 1; i >= 0; i--) {
      var s = S.shards[i];
      s.life -= dt;
      var d = TA.dist(s.x, s.y, p.x, p.y);
      if (d < mag && S.phase !== 'dead') {
        var pull = 900 * (1 - d / (mag + 1)) + 300;
        s.vx = TA.lerp(s.vx, (p.x - s.x) / d * pull, 1 - Math.exp(-8 * dt));
        s.vy = TA.lerp(s.vy, (p.y - s.y) / d * pull, 1 - Math.exp(-8 * dt));
      } else { s.vx *= Math.exp(-3 * dt); s.vy *= Math.exp(-3 * dt); }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (d < p.r + 8 && S.phase !== 'dead') {
        S.shards.splice(i, 1);
        var pts = 5 * multiplier(); g.addScore(pts);
        if (S.shardSoundT <= 0) { g.sfx('coin', Math.min(9, S.combo)); S.shardSoundT = 0.07; }
        continue;
      }
      if (s.life <= 0) S.shards.splice(i, 1);
    }
    if (S.shardSoundT > 0) S.shardSoundT -= dt;
    for (i = 0; i < p.trail.length; i++) p.trail[i].a -= dt * 4;
  }

  /* ---------- draw ---------- */
  function drawBg(g, ctx) {
    ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, W, H);
    var t = g.t;
    ctx.lineWidth = 1;
    for (var x = 0; x <= W; x += 40) {
      ctx.strokeStyle = 'rgba(90,120,255,0.07)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (var y = 0; y <= H; y += 40) {
      ctx.strokeStyle = 'rgba(90,120,255,0.07)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < S.pulses.length; i++) {
      var pu = S.pulses[i], k = pu.t / 0.9;
      ctx.strokeStyle = 'rgba(125,249,255,' + (0.25 * (1 - k)) + ')';
      ctx.lineWidth = pu.big ? 6 : 2;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, (pu.big ? 520 : 200) * TA.ease(k), 0, 6.283); ctx.stroke();
    }
    ctx.restore();
    // arena edge
    ctx.strokeStyle = 'rgba(125,249,255,' + (0.18 + 0.06 * Math.sin(t * 2)) + ')';
    ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
  }

  function poly(ctx, x, y, r, n, rot) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) { var a = rot + i / n * Math.PI * 2; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }

  function drawEnemy(ctx, e, t) {
    var col = e.hitT > 0 ? '#ffffff' : COL[e.type];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, e.x, e.y, e.r * 2.6, COL[e.type], 0.55);
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.fillStyle = 'rgba(5,6,15,0.85)';
    if (e.elite && e.hp > (e.type === 'tank' ? 3 : 1)) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, 6.283); ctx.stroke(); ctx.restore(); }
    if (e.type === 'drifter' || e.type === 'mini') {
      poly(ctx, e.x, e.y, e.r, 3, e.ang); ctx.fill(); ctx.stroke();
    } else if (e.type === 'charger') {
      if (e.st === 'wind') {
        ctx.save(); ctx.strokeStyle = 'rgba(255,159,28,' + (0.25 + 0.5 * (e.stT / (e.windT || 0.62))) + ')'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.cx * 240, e.y + e.cy * 240); ctx.stroke(); ctx.restore();
      }
      var sh = e.st === 'wind' ? Math.sin(t * 60) * 2 : 0;
      poly(ctx, e.x + sh, e.y, e.r * 1.15, 4, e.ang); ctx.fill(); ctx.stroke();
    } else if (e.type === 'shooter') {
      poly(ctx, e.x, e.y, e.r, 6, t); ctx.fill(); ctx.stroke();
      var ch = e.fire < 0.4 ? 1 - e.fire / 0.4 : 0;
      ctx.fillStyle = ch ? '#ffd1dc' : col;
      ctx.beginPath(); ctx.arc(e.x + Math.cos(e.ang) * 4, e.y + Math.sin(e.ang) * 4, 3.5 + ch * 2.5, 0, 6.283); ctx.fill();
    } else if (e.type === 'splitter') {
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x - 7, e.y); ctx.lineTo(e.x + 7, e.y); ctx.moveTo(e.x, e.y - 7); ctx.lineTo(e.x, e.y + 7); ctx.stroke();
    } else if (e.type === 'tank') {
      poly(ctx, e.x, e.y, e.r, 4, e.ang); ctx.fill(); ctx.stroke();
      for (var h = 0; h < e.hp; h++) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(e.x - 6 + h * 6, e.y, 2.2, 0, 6.283); ctx.fill(); }
    } else if (e.type === 'boss') {
      ctx.lineWidth = 3.5;
      poly(ctx, e.x, e.y, e.r, 8, e.ang); ctx.fill(); ctx.stroke();
      poly(ctx, e.x, e.y, e.r * 0.55, 8, -e.ang * 1.5); ctx.stroke();
      for (var s = 0; s < 8; s++) {
        var a = e.ang + s / 8 * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r); ctx.lineTo(e.x + Math.cos(a) * (e.r + 10), e.y + Math.sin(a) * (e.r + 10)); ctx.stroke();
      }
      // health bar
      var bw = 260, bx = (W - bw) / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(bx, 48, bw, 7);
      ctx.fillStyle = COL.boss; ctx.fillRect(bx, 48, bw * C(e.hp / e.maxHp, 0, 1), 7);
      TA.text(ctx, 'WARDEN', W / 2, 38, 11, '#ffd166');
    }
  }

  function draw(g, ctx) {
    if (!S) return;
    var p = S.p, i, t = g.t;
    drawBg(g, ctx);

    // spawn markers
    for (i = 0; i < S.spawns.length; i++) {
      var s = S.spawns[i], k = s.t / s.dur, rr = (s.type === 'boss' ? 60 : 22) * (1.4 - k * 0.6);
      ctx.strokeStyle = COL[s.type]; ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 14));
      ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    // shards
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.shards.length; i++) {
      var sh = S.shards[i];
      if (sh.life < 1.5 && Math.floor(sh.life * 10) % 2) continue;
      glow(ctx, sh.x, sh.y, 9, COL.shard, 0.7);
      ctx.fillStyle = COL.shard; poly(ctx, sh.x, sh.y, 3.2, 4, t * 4); ctx.fill();
    }
    ctx.restore();
    // enemies
    for (i = 0; i < S.enemies.length; i++) drawEnemy(ctx, S.enemies[i], t);
    // bullets
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.bullets.length; i++) {
      var b = S.bullets[i];
      glow(ctx, b.x, b.y, 13, COL.bullet, 0.8);
      ctx.fillStyle = '#ffd1dc'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 1, 0, 6.283); ctx.fill();
    }
    ctx.restore();

    // player
    if (S.phase !== 'dead') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 1; i < p.trail.length; i++) {
        var a0 = p.trail[i - 1], a1 = p.trail[i];
        if (a1.a <= 0) continue;
        ctx.strokeStyle = a1.dash ? 'rgba(125,249,255,' + (0.8 * a1.a) + ')' : 'rgba(125,249,255,' + (0.35 * a1.a) + ')';
        ctx.lineWidth = (a1.dash ? 14 : 6) * (i / p.trail.length);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
      }
      var blink = p.inv > 0 && !S.dash && Math.floor(t * 18) % 2 === 0;
      if (!blink) {
        glow(ctx, p.x, p.y, S.dash ? 46 : 34, COL.player, 0.9);
        ctx.fillStyle = '#e9feff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (S.dash ? 1.2 : 1), 0, 6.283); ctx.fill();
      }
      ctx.restore();
      // dash charge ring
      var mc = maxCharges();
      for (var c = 0; c < mc; c++) {
        var full = c < S.charges, start = -Math.PI / 2 + c * (Math.PI * 2 / mc) + 0.12, end = start + Math.PI * 2 / mc - 0.24;
        var frac = full ? 1 : (c === S.charges ? 1 - C(S.chargeT / dashCooldown(), 0, 1) : 0);
        ctx.strokeStyle = 'rgba(125,249,255,0.18)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 8, start, end); ctx.stroke();
        if (frac > 0) {
          ctx.strokeStyle = full ? (S.refundFlash > 0 ? '#ffffff' : '#7df9ff') : 'rgba(125,249,255,0.6)';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 8, start, start + (end - start) * frac); ctx.stroke();
        }
      }
      if (S.shieldUp) { ctx.strokeStyle = 'rgba(155,231,255,0.7)'; ctx.lineWidth = 1.5; poly(ctx, p.x, p.y, p.r + 15, 6, t); ctx.stroke(); }
      // facing tick
      ctx.fillStyle = 'rgba(233,254,255,0.85)';
      ctx.beginPath(); ctx.arc(p.x + p.fx * (p.r + 16), p.y + p.fy * (p.r + 16), 2.2, 0, 6.283); ctx.fill();
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    // hearts
    for (var i = 0; i < S.maxHearts; i++) {
      var on = i < S.hearts, x = 18 + i * 22, y = 20;
      ctx.fillStyle = on ? '#ff4f7b' : 'rgba(255,255,255,0.16)';
      if (on && S.hearts === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(g.t * 5));
      ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.bezierCurveTo(x - 10, y - 2, x - 5, y - 10, x, y - 4); ctx.bezierCurveTo(x + 5, y - 10, x + 10, y - 2, x, y + 6); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // combo meter
    if (S.combo > 1) {
      var m = multiplier();
      TA.text(ctx, S.combo + ' chain' + (m > 1 ? '  ·  x' + m : ''), W - 14, 18, 13, m > 1 ? '#ffe27a' : '#c9d6ff', 'right');
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 120, 30, 106, 4);
      ctx.fillStyle = '#ffe27a'; ctx.fillRect(W - 120, 30, 106 * C(S.comboT / comboWindow(), 0, 1), 4);
    }
    // banner
    if (S.bannerT > 0) {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.2);
      ctx.globalAlpha = a;
      TA.text(ctx, S.banner, W / 2, H * 0.36, Math.round(30 * sc), S.banner.indexOf('BOSS') === 0 ? '#ffd166' : '#ffffff');
      ctx.globalAlpha = 1;
    }
    // upgrade picker
    if (S.phase === 'upgrade') {
      ctx.fillStyle = 'rgba(4,5,12,' + C(S.phaseT * 3, 0, 0.82) + ')'; ctx.fillRect(0, 0, W, H);
      TA.text(ctx, 'CHOOSE AN UPGRADE', W / 2, 200, 20, '#ffffff');
      TA.text(ctx, 'Tap a card, or press 1, 2 or 3', W / 2, 226, 12, '#9aa3c7', 'center', '600');
      for (var c = 0; c < S.choices.length; c++) {
        var u = S.choices[c], r = cardRect(c), pop = TA.ease((S.phaseT - c * 0.08) * 4);
        if (pop <= 0) continue;
        ctx.save();
        ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(pop, pop); ctx.translate(-r.w / 2, -r.h / 2);
        var hov = S.pick === c;
        ctx.fillStyle = hov ? '#1d2350' : '#141836';
        TA.rrect(ctx, 0, 0, r.w, r.h, 14); ctx.fill();
        ctx.strokeStyle = hov ? '#7df9ff' : 'rgba(125,249,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
        TA.text(ctx, u.icon, r.w / 2, 46, 34, '#7df9ff');
        TA.text(ctx, u.name, r.w / 2, 94, 15, '#ffffff');
        wrapText(ctx, u.desc, r.w / 2, 118, r.w - 20, 15, 11.5, '#b9c2e6');
        var lv = lvl(u.id);
        if (u.max > 1 && u.max < 99) TA.text(ctx, 'Level ' + (lv + 1) + ' of ' + u.max, r.w / 2, r.h - 16, 10.5, '#7a84ad', 'center', '700');
        TA.text(ctx, String(c + 1), 14, 14, 11, '#7a84ad', 'center', '700');
        ctx.restore();
      }
    }
  }

  function wrapText(ctx, str, x, y, maxW, lh, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, Segoe UI, sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', '600');
  }

  function cardAt(x, y) {
    for (var i = 0; i < S.choices.length; i++) { var r = cardRect(i); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i; }
    return -1;
  }

  /* ---------- input ---------- */
  var swipe = { pts: [] };
  if (/[?&]debug\b/.test(location.search)) window.__nova = function () { return S; };
  TA.run({
    slug: 'nova-rush', width: W, height: H, maxScale: 1.25,
    modes: [
      { id: 'endless', label: 'Endless run', hint: 'Waves get harder forever. A boss every fifth wave.' },
      { id: 'daily', label: "Today's run", hint: 'Same waves and upgrade offers for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 31,
    setup: function (g) { newRun(g); S.mouseSteer = false; },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S && S.phase === 'dead') updateWorld(g, dt); },
    down: function (g, p, e) {
      if (S.phase === 'upgrade') { var c = cardAt(p.x, p.y); if (c > -1) { S.pick = c; choose(g, c); } return; }
      if (e.pointerType === 'mouse') {
        S.mouseSteer = true;
        tryDash(g, p.x - S.p.x, p.y - S.p.y);
      } else {
        S.steerTouch = { x: p.x, y: p.y };
        swipe.pts = [{ x: p.x, y: p.y, t: performance.now() }];
      }
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') {
        S.mouseSteer = true;
        if (S.phase === 'upgrade') S.pick = cardAt(p.x, p.y);
        return;
      }
      if (!S.steerTouch || S.phase !== 'wave') return;
      var now = performance.now();
      swipe.pts.push({ x: p.x, y: p.y, t: now });
      while (swipe.pts.length > 2 && now - swipe.pts[0].t > 70) swipe.pts.shift();
      var f = swipe.pts[0], vx = (p.x - f.x) / Math.max(1, now - f.t) * 1000, vy = (p.y - f.y) / Math.max(1, now - f.t) * 1000;
      if (!S.dash && Math.hypot(vx, vy) > 1500 && g.t - S.lastDashAt > 0.18 && S.charges > 0) {
        tryDash(g, vx, vy);
        swipe.pts = [{ x: p.x, y: p.y, t: now }];
        return;
      }
      if (!S.dash) {
        var k = 1.25;
        S.p.x = C(S.p.x + dx * k, S.p.r, W - S.p.r);
        S.p.y = C(S.p.y + dy * k, S.p.r, H - S.p.r);
        var l = Math.hypot(dx, dy);
        if (l > 0.8) { S.p.fx = dx / l; S.p.fy = dy / l; }
      }
    },
    up: function (g, p, info, e) {
      if (e.pointerType !== 'mouse') {
        if (info.tap && S.phase === 'wave') tryDash(g, S.p.fx, S.p.fy);
        S.steerTouch = null;
      }
    },
    key: function (g, k) {
      if (S.phase === 'upgrade') {
        if (k === 'Digit1' || k === 'Numpad1') choose(g, 0);
        if (k === 'Digit2' || k === 'Numpad2') choose(g, 1);
        if (k === 'Digit3' || k === 'Numpad3') choose(g, 2);
        return;
      }
      if (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyJ' || k === 'KeyK') {
        var ax = 0, ay = 0, kk = g.keys;
        if (kk.ArrowLeft || kk.KeyA) ax -= 1; if (kk.ArrowRight || kk.KeyD) ax += 1;
        if (kk.ArrowUp || kk.KeyW) ay -= 1; if (kk.ArrowDown || kk.KeyS) ay += 1;
        if (!ax && !ay) { ax = S.p.fx; ay = S.p.fy; }
        S.mouseSteer = false;
        tryDash(g, ax, ay);
      }
      if (/^(Arrow|Key[WASD]$)/.test(k)) S.mouseSteer = false;
    }
  });
})();
