/* Nova Rush — dash-combat arena. Steer a spark of light and dash straight
   through enemies to destroy them. A kill during a dash refills the dash, so
   one good line can clear a crowd. Four named stages of five waves, each
   ending in a boss; beat the Null Heart at the end of stage 4 to clear the
   Core, then Overdrive waves go on for score. New enemy types arrive one at a
   time with a callout; between waves you pick a power, some with a real cost.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 640, TAU = Math.PI * 2;
  var COL = {
    player: '#7df9ff', drifter: '#F472B6', mini: '#ffb3dc', charger: '#FFA53D', shooter: '#A78BFA',
    splitter: '#A3E635', tank: '#4D8DFF', bulwark: '#FF6B6B', pulsar: '#2EE6A8',
    boss: '#FFD166', bullet: '#ff6b8b', shard: '#FFD166', heart: '#ff4f7b', overdrive: '#A3E635'
  };
  var NAME = { overdrive: 'OVERDRIVE', drifter: 'DRIFTER', charger: 'CHARGER', shooter: 'SHOOTER', splitter: 'SPLITTER', tank: 'TANK', bulwark: 'BULWARK', pulsar: 'PULSAR' };
  var INTRO = {
    charger: 'Draws a line, then charges. Step off the line, then strike.',
    shooter: 'Fires shots at you. Dash through shots to pop them.',
    splitter: 'Splits in two when hit. Chain through both halves.',
    tank: 'Takes three hits. Each dash knocks it back.',
    bulwark: 'Its shield blocks dashes from the front. Hit it from the side.',
    pulsar: 'Fills up, then fires a ring. Kill it before the ring fills.',
    overdrive: 'From now on, every enemy you destroy bursts into shots.'
  };
  /* stage palettes: a = main accent, b = second accent, bg = deep base */
  var PAL = [
    { a: '#35D9F2', b: '#4D8DFF', bg: '#070b17' },
    { a: '#F472B6', b: '#FFA53D', bg: '#12070f' },
    { a: '#8B5CF6', b: '#35D9F2', bg: '#0b0719' },
    { a: '#FFD166', b: '#ff4f7b', bg: '#120a07' },
    { a: '#A3E635', b: '#8B5CF6', bg: '#06110b' }
  ];
  var STAGES = [
    { name: 'Glow Shallows', boss: 'WARDEN', kind: 'ring', hp: 8 },
    { name: 'Ember Reach', boss: 'FURNACE', kind: 'fan', hp: 12 },
    { name: 'Prism Deep', boss: 'PRISM', kind: 'spiral', hp: 16 },
    { name: 'Null Core', boss: 'NULL HEART', kind: 'final', hp: 22 }
  ];
  /* hand-made waves for stages 1-4 (wave 5 of each stage is its boss) */
  var WAVES = [
    [[['drifter', 5]], [['drifter', 7]], [['charger', 2], ['drifter', 4]], [['charger', 3], ['drifter', 5]]],
    [[['shooter', 2], ['drifter', 4]], [['shooter', 2], ['charger', 2], ['drifter', 4]], [['splitter', 3], ['drifter', 3]], [['splitter', 2], ['shooter', 2], ['charger', 2], ['drifter', 3]]],
    [[['tank', 2], ['shooter', 1], ['drifter', 5]], [['tank', 2], ['shooter', 3], ['splitter', 2], ['drifter', 3]], [['bulwark', 3], ['shooter', 1], ['drifter', 4]], [['bulwark', 2], ['tank', 1], ['charger', 2], ['shooter', 3], ['drifter', 4]]],
    [[['pulsar', 2], ['shooter', 2], ['drifter', 4]], [['pulsar', 3], ['charger', 3], ['shooter', 2], ['drifter', 4]], [['pulsar', 2], ['bulwark', 2], ['tank', 2], ['splitter', 2], ['shooter', 2], ['drifter', 3]], [['pulsar', 3], ['bulwark', 2], ['shooter', 3], ['charger', 3], ['tank', 1], ['drifter', 4]]]
  ];
  var BASE_PTS = { drifter: 10, mini: 8, charger: 20, shooter: 25, splitter: 20, tank: 40, bulwark: 35, pulsar: 30 };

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
    { id: 'heal', name: 'Repair', desc: 'Restore 1 heart', max: 99, icon: '+' },
    { id: 'cache', name: 'Shard Cache', desc: 'Bank 250 points per stage now', max: 999, icon: '◈', filler: true },
    /* risk cards: a real upside with a real cost */
    { id: 'glass', name: 'Glass Core', plus: 'All score x1.5', minus: 'Lose 1 max heart', max: 1, icon: '◇', risk: true },
    { id: 'heavy', name: 'Heavy Dash', plus: 'Dashes hit twice as hard', minus: 'Recharge 35% slower', max: 1, icon: '⬢', risk: true },
    { id: 'greed', name: 'Greed', plus: 'Shards worth x3', minus: 'Shards no longer fly to you after a wave', max: 1, icon: '◆', risk: true },
    { id: 'overload', name: 'Overload', plus: '+1 dash charge', minus: 'Enemies move 15% faster', max: 1, icon: '⚡', risk: true }
  ];

  var S, clock = 0;

  /* ---------- small helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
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
  function poly(ctx, x, y, r, n, rot) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) { var a = rot + i / n * TAU; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function shuffle(arr, r) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  function isTouch() { return S && S.input ? S.input === 'touch' : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function plays() { return TA.store.get('tinyarcade_plays_nova-rush', 0) || 0; }
  function palIndex(stage) { return stage <= 4 ? stage - 1 : 4; }
  function stageName(stage) { return stage <= 4 ? STAGES[stage - 1].name : 'Overdrive ' + (stage - 4); }

  /* own sounds, on top of the kit presets */
  var snd = {
    alert: function () { TA.tone({ f: 660, d: 0.09, type: 'triangle', v: 0.16 }); TA.tone({ f: 990, d: 0.14, type: 'triangle', v: 0.14, at: 0.09 }); },
    block: function () { TA.tone({ f: 190, f2: 120, d: 0.1, type: 'square', v: 0.16 }); TA.tone({ noise: true, f: 2600, d: 0.07, v: 0.12, hp: true }); },
    stage: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.32, type: 'triangle', v: 0.13, at: i * 0.11 }); }); },
    warn: function () { TA.tone({ f: 110, f2: 70, d: 0.6, type: 'sawtooth', v: 0.14 }); TA.tone({ f: 112, f2: 72, d: 0.6, type: 'sawtooth', v: 0.1, at: 0.65 }); },
    charge: function (k) { TA.tone({ f: 300 + k * 500, d: 0.05, type: 'sine', v: 0.06 }); },
    ring: function () { TA.tone({ f: 520, f2: 180, d: 0.22, type: 'triangle', v: 0.14 }); },
    victory: function () { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.3, type: 'square', v: 0.1, at: i * 0.1 }); TA.tone({ f: TA.note(s, 196), d: 0.3, type: 'triangle', v: 0.1, at: i * 0.1 }); }); },
    heart: function () { TA.tone({ f: 523, f2: 1046, d: 0.18, type: 'triangle', v: 0.16 }); }
  };

  /* ---------- run ---------- */
  function newRun(g) {
    S = {
      p: { x: W / 2, y: H * 0.62, vx: 0, vy: 0, r: 10, fx: 0, fy: -1, inv: 0, trail: [], spin: 0 },
      dash: null, charges: 1, chargeT: 0, lastDashAt: -9,
      hearts: 3, maxHearts: 3, shieldUp: false,
      up: {}, enemies: [], bullets: [], shards: [], spawns: [], groups: [], pickups: [], bursts: [],
      wave: 0, stage: 1, local: 0, phase: 'stageCard', phaseT: 0, hitThisWave: false, groupT: 0,
      combo: 0, comboT: 0, bestCombo: 0, kills: 0, dashes: 0, warpT: 0,
      choices: [], pick: -1, banner: '', bannerSub: '', bannerT: 0, bannerCol: '#fff', pulses: [], deadT: 0,
      steerTouch: null, shardSoundT: 0, heartbeat: 0, seen: {}, callout: null, tags: [],
      won: false, lastHitBy: '', newbie: g.mode !== 'daily' && plays() <= 2, tutor: g.mode !== 'daily' && plays() <= 5,
      seed: g.mode === 'daily' ? TA.todaySeed() * 7 + 31 : Math.floor(Math.random() * 1e9),
      palFrom: 0, palTo: 0, palT: 1, heartDropped: false, input: S ? S.input : null,
      cardRects: [cardRect(0), cardRect(1), cardRect(2)], dashReach: 150
    };
    g.stat('wave', 1);
    nextWave(g);
  }

  function lvl(id) { return S.up[id] || 0; }
  function dashDist() { return 150 * (1 + 0.25 * lvl('reach')); }
  function dashCooldown() { return 0.72 * Math.pow(0.8, lvl('recharge')) * (lvl('heavy') ? 1.35 : 1); }
  function maxCharges() { return 1 + lvl('charge') + lvl('overload'); }
  function comboWindow() { return 1.7 * (1 + 0.5 * lvl('keeper')); }
  function multiplier() { return Math.min(8, 1 + Math.floor(S.combo / 4)); }
  function scoreMul() { return lvl('glass') ? 1.5 : 1; }
  /* Overdrive (stage 5 on) gets faster in clear steps, one per stage */
  function speedFactor() { return Math.min(1.8, 1 + Math.max(0, S.stage - 4) * 0.15) * (lvl('overload') ? 1.15 : 1); }
  function award(g, pts) { pts = Math.round(pts * scoreMul()); g.addScore(pts); return pts; }

  /* ---------- waves and stages ---------- */
  function nextWave(g) {
    S.wave++;
    S.stage = Math.ceil(S.wave / 5); S.local = (S.wave - 1) % 5 + 1;
    g.stat('wave', S.wave);
    S.bullets.length = 0;
    if (S.local === 1) {
      S.phase = 'stageCard'; S.phaseT = 0;
      S.palFrom = S.palTo; S.palTo = palIndex(S.stage); S.palT = S.wave === 1 ? 1 : 0;
      S.cardDur = S.wave === 1 ? 1.7 : 2.3; S.cardSnd = false;
    } else startWave(g);
  }

  function buildWave(g) {
    var wr = TA.rng(S.seed + S.wave * 977), list = [], spec;
    if (S.stage <= 4) spec = WAVES[S.stage - 1][S.local - 1];
    else {
      /* Overdrive leans on things that shoot */
      var pool = ['charger', 'charger', 'shooter', 'shooter', 'shooter', 'splitter', 'tank', 'bulwark', 'pulsar', 'pulsar'];
      var n = Math.min(26, 10 + S.local * 2 + (S.stage - 5) * 3);
      spec = [['drifter', 3]];
      for (var k = 0; k < n - 3; k++) spec.push([pool[Math.floor(wr() * pool.length)], 1]);
      if (wr() < 0.5) spec.push(['drifter', 2]);
    }
    if (S.wave === 1 && S.newbie) spec = [['drifter', 3]];
    var intro = null;
    spec.forEach(function (it) {
      for (var i = 0; i < it[1]; i++) list.push(it[0]);
      if (!intro && it[0] !== 'drifter' && !S.seen[it[0]]) intro = it[0];
    });
    var first = [];
    if (intro) { list.splice(list.indexOf(intro), 1); first.push(intro); }
    else if (S.wave === 1) { list.splice(0, 1); first.push('drifter'); }
    shuffle(list, wr);
    var size = S.stage === 1 ? 3 : S.stage <= 3 ? 4 : Math.min(7, 5 + Math.floor((S.stage - 4) / 2));
    var groups = [];
    if (first.length) groups.push(first);
    for (var j = 0; j < list.length; j += size) groups.push(list.slice(j, j + size));
    return groups;
  }

  function startWave(g) {
    S.phase = 'wave'; S.phaseT = 0; S.hitThisWave = false; S.heartDropped = false; S.groupsSpawned = 0;
    S.shieldUp = lvl('shield') > 0;
    S.groupT = 0;
    if (S.local === 5) {
      var bk = bossInfo();
      S.groups = [['boss']]; S.firstSolo = false;
      S.banner = 'BOSS · ' + bk.name; S.bannerSub = S.stage === 4 ? 'The final guardian' : 'Stage ' + S.stage + ' finale'; S.bannerCol = '#FFD166'; S.bannerT = 2.2;
      snd.warn();
    } else {
      S.groups = buildWave(g); S.firstSolo = S.groups.length > 1 && S.groups[0].length === 1;
      if (S.stage === 5 && S.local === 1) { S.callout = { type: 'overdrive', t: -0.8 }; snd.alert(); }
      S.banner = 'WAVE ' + S.local + ' / 5'; S.bannerSub = stageName(S.stage); S.bannerCol = PAL[palIndex(S.stage)].a; S.bannerT = 1.5;
      g.sfx('power');
    }
    S.firstGroupAt = S.local === 5 ? 1.0 : 0.7;
  }

  function bossInfo() {
    if (S.stage <= 4) { var st = STAGES[S.stage - 1]; return { name: st.boss, kind: st.kind, hp: st.hp }; }
    var k = (S.stage - 5) % 4, base = STAGES[k];
    return { name: base.boss + ' +' + (S.stage - 4), kind: base.kind, hp: Math.round(base.hp * (1.4 + 0.35 * (S.stage - 5))) };
  }

  function spawnPoint(g, near) {
    var r = g.rng, x, y, tries = 0, best = null, bd = -1;
    if (near) { /* tutorial: right in front of the spark, at a fair distance */
      return { x: C(S.p.x, 60, W - 60), y: C(S.p.y - 200, 110, H - 80) };
    }
    do {
      x = 44 + r() * (W - 88); y = 96 + r() * (H - 150); tries++;
      var d = TA.dist(x, y, S.p.x, S.p.y);
      for (var i = 0; i < S.spawns.length; i++) d = Math.min(d, TA.dist(x, y, S.spawns[i].x, S.spawns[i].y) + 110);
      if (d > bd) { bd = d; best = { x: x, y: y }; }
    } while (bd < 190 && tries < 40);
    return best;
  }

  function makeEnemy(g, type, x, y) {
    S.idc = (S.idc || 0) + 1;
    var st = Math.min(S.stage, 12), lw = S.local, sf = speedFactor();
    var e = { id: S.idc, type: type, x: x, y: y, vx: 0, vy: 0, hp: 1, r: 12, t: 0, st: 'move', stT: 0, ang: 0, hitT: 0, wob: Math.random() * 6, face: 0 };
    e.face = Math.atan2(S.p.y - y, S.p.x - x);
    if (type === 'drifter') { e.speed = (S.wave === 1 ? 38 : 48 + 7 * st + 2 * lw) * sf; e.r = 11; }
    if (type === 'mini') { e.speed = (100 + 6 * st) * sf; e.r = 7; }
    if (type === 'charger') { e.speed = 45 * sf; e.r = 13; }
    if (type === 'shooter') { e.speed = 62 * sf; e.r = 13; e.fire = 1.3 + Math.random(); }
    if (type === 'splitter') { e.speed = (40 + 3 * st) * sf; e.r = 17; }
    if (type === 'tank') { e.speed = (34 + 3 * st) * sf; e.r = 19; e.hp = 3; }
    if (type === 'bulwark') { e.speed = 40 * sf; e.r = 15; e.turn = 1.1 + 0.06 * st; }
    if (type === 'pulsar') { e.speed = 26 * sf; e.r = 14; e.full = Math.max(2.2, 3.0 - 0.12 * Math.max(0, st - 4)); e.fill = -0.6 - Math.random() * 0.8; }
    if (type === 'boss') {
      var bi = bossInfo();
      e.kind = bi.kind; e.name = bi.name; e.r = bi.kind === 'final' ? 46 : 40;
      e.hp = e.maxHp = bi.hp; e.speed = 40; e.fire = 2.0; e.summon = 7; e.cycle = 0; e.mode = 'move'; e.modeT = 0; e.arm = 0; e.phaseN = 1; e.armor = 0;
    }
    if (type !== 'boss' && type !== 'mini' && st >= 4 && TA.current.rng() < Math.min(0.6, (st - 3) * (st > 4 ? 0.12 : 0.07) + lw * 0.015)) { e.hp += 1; e.elite = true; }
    return e;
  }

  /* ---------- aim assist ---------- */
  function findTarget(dx, dy, cone, range) {
    var p = S.p, best = null, bs = 1e9, l = Math.hypot(dx, dy);
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i], vx = e.x - p.x, vy = e.y - p.y, dl = Math.hypot(vx, vy) || 1, d = dl - e.r;
      if (d > range) continue;
      var score = d;
      if (l > 0) {
        var ang = Math.acos(C((vx * dx + vy * dy) / (dl * l), -1, 1));
        if (ang > cone) continue;
        score = d * (1 + ang * 1.6);
      }
      if (e.type === 'bulwark' && shieldFront(e, p.x, p.y)) score += 60;
      if (score < bs) { bs = score; best = e; }
    }
    return best;
  }
  function aimAt(e) { return { x: e.x + e.vx * 0.06 - S.p.x, y: e.y + e.vy * 0.06 - S.p.y }; }
  function tapRange() { return dashDist() + 80; }
  /* where the next dash would go for the current input, used for the reticle */
  function previewTarget(g) {
    if (S.phase !== 'wave' || S.charges <= 0 || S.dash) return null;
    var inp = S.input || (isTouch() ? 'touch' : 'keys');
    if (inp === 'touch') return findTarget(0, 0, 0, tapRange());
    if (inp === 'mouse') return findTarget(g.ptr.x - S.p.x, g.ptr.y - S.p.y, 0.3, dashDist() + 40);
    return findTarget(S.p.fx, S.p.fy, 0.45, dashDist() + 40);
  }
  function shieldFront(e, x, y) {
    var a = Math.atan2(y - e.y, x - e.x), d = Math.abs(((a - e.face) % TAU + TAU * 1.5) % TAU - Math.PI);
    return d < 1.1;
  }

  /* ---------- dash ---------- */
  function tryDash(g, dx, dy, cone, range) {
    if (S.phase !== 'wave' || S.dash) return;
    if (S.charges <= 0) { g.sfx('miss'); S.emptyFlash = 0.3; return; }
    var len = Math.hypot(dx, dy), tgt = null;
    if (cone != null) {
      tgt = findTarget(len ? dx : 0, len ? dy : 0, cone, range || dashDist() + 40);
      if (tgt) { var a = aimAt(tgt); dx = a.x; dy = a.y; len = Math.hypot(dx, dy); }
    }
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
    S.p.inv = Math.max(S.p.inv, 0.12);
    S.p.vx = d.dx * 160; S.p.vy = d.dy * 160;
    if (d.kills >= 3) { g.fx.text(S.p.x, S.p.y - 30, d.kills + ' IN ONE!', '#FFD166', 20); award(g, 25 * d.kills); g.sfx('combo', 8); }
    if (lvl('shock')) {
      var R = 45 + 20 * lvl('shock');
      g.fx.ring(S.p.x, S.p.y, COL.player, R, 0.3);
      for (var i = S.enemies.length - 1; i >= 0; i--) {
        var e = S.enemies[i];
        if (e.type !== 'boss' && TA.dist(e.x, e.y, S.p.x, S.p.y) < R + e.r) damage(g, e, 1);
      }
      for (var b = S.bullets.length - 1; b >= 0; b--) if (TA.dist(S.bullets[b].x, S.bullets[b].y, S.p.x, S.p.y) < R) { g.fx.burst(S.bullets[b].x, S.bullets[b].y, COL.bullet, 4, 120, 2); S.bullets.splice(b, 1); }
    }
  }

  /* ---------- combat ---------- */
  function damage(g, e, amount) {
    if (e.type === 'boss') {
      if (e.armor > 0) { snd.block(); g.fx.text(e.x, e.y - e.r - 10, 'SHIELDED', '#ffffff', 14); return false; }
      if (e.mode === 'dizzy') { amount *= 2; g.fx.text(e.x, e.y - e.r - 12, 'CRITICAL', '#FFD166', 16); }
      e.hp -= amount; e.hitT = 0.12;
      g.fx.hitstop(0.06); g.fx.shake(7, 0.2); g.sfx('hit');
      g.fx.burst(e.x, e.y, e.col || COL.boss, 14, 260);
      if (e.hp > 0) { addCombo(g, e.x, e.y, 25); bossPhaseCheck(g, e); return false; }
      kill(g, e); return true;
    }
    e.hp -= amount; e.hitT = 0.12;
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
    var m = multiplier(), pts = award(g, base * m);
    g.fx.text(x, y - 16, '+' + pts, m > 1 ? '#ffe27a' : '#ffffff', 15 + Math.min(10, m * 1.5));
    if (S.combo > 0 && S.combo % 4 === 0 && m > 1) g.fx.text(W / 2, 112, 'x' + m + ' COMBO', '#ffe27a', 24);
    g.sfx('combo', S.combo);
  }

  function kill(g, e) {
    var i = S.enemies.indexOf(e);
    if (i > -1) S.enemies.splice(i, 1);
    var col = e.type === 'boss' ? (e.col || COL.boss) : COL[e.type];
    if (e.type === 'boss') return killBoss(g, e);
    S.kills++;
    addCombo(g, e.x, e.y, BASE_PTS[e.type] || 10);
    if (e.type === 'pulsar' && e.fill < e.full * 0.8 && e.fill > 0) { g.fx.text(e.x, e.y + 18, 'DEFUSED +' + award(g, 40), '#2EE6A8', 14); }
    g.fx.burst(e.x, e.y, col, 18, 260, 3);
    g.fx.ring(e.x, e.y, col, e.r * 3, 0.35);
    g.fx.hitstop(0.03); g.fx.shake(3.5, 0.12);
    S.pulses.push({ x: e.x, y: e.y, t: 0, big: false, col: col });
    var drops = e.type === 'tank' ? 4 : e.type === 'bulwark' || e.type === 'pulsar' ? 3 : 1 + (Math.random() < 0.5 ? 1 : 0);
    dropShards(e.x, e.y, drops);
    /* a lifeline: a heart sometimes drops when you are down to your last one */
    if (S.hearts === 1 && !S.heartDropped && !S.pickups.length && Math.random() < 0.08) {
      S.pickups.push({ x: e.x, y: e.y, t: 0, life: 9 }); S.heartDropped = true;
    }
    if (e.type === 'splitter') {
      for (var k = 0; k < 2; k++) {
        var m = makeEnemy(g, 'mini', e.x + (k ? 12 : -12), e.y);
        var an = Math.atan2(e.y - S.p.y, e.x - S.p.x) + (k ? 0.9 : -0.9);
        m.vx = Math.cos(an) * 220; m.vy = Math.sin(an) * 220; m.stun = 0.35;
        S.enemies.push(m);
      }
    }
    /* Overdrive: the dead burst into a few shots after a short, visible fuse */
    if (S.stage >= 5) S.bursts.push({ x: e.x, y: e.y, t: 0, fuse: 0.4, n: Math.min(10, 5 + S.stage - 5), sp: Math.min(220, 150 + 15 * (S.stage - 5)) });
    if (lvl('warp')) S.warpT = 0.45;
    if (S.dash) {
      S.dash.kills++;
      /* the chain: a kill during a dash refunds one charge */
      if (S.charges < maxCharges()) { S.charges++; if (S.charges >= maxCharges()) S.chargeT = 0; }
      S.refundFlash = 0.25;
      if (S.tutor && S.kills === 1) g.fx.text(W / 2, H - 120, 'Kills refill your dash!', '#7df9ff', 18);
    }
  }
  function dropShards(x, y, n) {
    for (var d = 0; d < n; d++) {
      var a = Math.random() * TAU, s = 60 + Math.random() * 140;
      S.shards.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 7 });
    }
  }

  function killBoss(g, e) {
    S.kills++;
    var pts = award(g, 400 * Math.min(S.stage, 8));
    g.fx.text(e.x, e.y - 20, '+' + pts, '#FFD166', 26);
    g.fx.burst(e.x, e.y, e.col || COL.boss, 80, 440, 4.5);
    g.fx.burst(e.x, e.y, '#ffffff', 30, 300, 3);
    g.fx.ring(e.x, e.y, e.col || COL.boss, 200, 0.6);
    g.fx.hitstop(0.28); g.fx.shake(16, 0.6); g.fx.flash('#FFD166', 0.45); g.buzz(70);
    g.sfx('boom');
    S.pulses.push({ x: e.x, y: e.y, t: 0, big: true, col: e.col || COL.boss });
    dropShards(e.x, e.y, 24);
    /* the boss takes its minions and shots with it */
    for (var i = S.enemies.length - 1; i >= 0; i--) {
      var m = S.enemies[i];
      g.fx.burst(m.x, m.y, COL[m.type] || '#fff', 10, 200); dropShards(m.x, m.y, 1);
    }
    S.enemies.length = 0; S.spawns.length = 0; S.groups.length = 0;
    S.bullets.forEach(function (b) { g.fx.burst(b.x, b.y, COL.bullet, 2, 80, 2); });
    S.bullets.length = 0; S.bursts.length = 0;
    if (S.hearts < S.maxHearts && S.stage <= 4) { S.hearts++; g.fx.text(S.p.x, S.p.y - 26, '+1 ♥', '#ff4f7b', 18); }
  }

  function hurt(g, src, by) {
    if (S.p.inv > 0 || S.dash || S.phase !== 'wave') return;
    if (S.shieldUp) {
      S.shieldUp = false; S.p.inv = 0.9;
      g.fx.ring(S.p.x, S.p.y, '#9be7ff', 70, 0.4); g.sfx('spring'); g.fx.shake(4, 0.15);
      g.fx.text(S.p.x, S.p.y - 26, 'SHIELD', '#9be7ff', 15);
      return;
    }
    S.hearts--; S.hitThisWave = true; S.combo = 0; S.comboT = 0; S.lastHitBy = by || '';
    S.p.inv = 1.5;
    g.fx.flash('#ff2e5b', 0.4); g.fx.shake(10, 0.35); g.fx.hitstop(0.09); g.sfx('hurt'); g.buzz([30, 30, 60]);
    g.fx.burst(S.p.x, S.p.y, '#ff6b8b', 22, 280);
    var a = src ? Math.atan2(S.p.y - src.y, S.p.x - src.x) : 0;
    S.p.vx = Math.cos(a) * 340; S.p.vy = Math.sin(a) * 340;
    /* breathing room: knock back and stun whatever is close */
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i]; if (e.type === 'boss') continue;
      var ea = Math.atan2(e.y - S.p.y, e.x - S.p.x), d = TA.dist(e.x, e.y, S.p.x, S.p.y);
      if (d < 160) { e.vx += Math.cos(ea) * 340; e.vy += Math.sin(ea) * 340; e.stun = Math.max(e.stun || 0, 0.7); if (e.st === 'charge' || e.st === 'wind') { e.st = 'rest'; e.stT = 0; } }
    }
    for (var b = S.bullets.length - 1; b >= 0; b--) if (TA.dist(S.bullets[b].x, S.bullets[b].y, S.p.x, S.p.y) < 70) S.bullets.splice(b, 1);
    if (S.hearts <= 0) {
      S.phase = 'dead'; S.deadT = 0; g.timeScale = 0.35;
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
    var orng = TA.rng(S.seed * 3 + S.wave * 131 + 7);
    var avail = UPGRADES.filter(function (u) {
      /* Repair is offered only before and after a boss (just after it, in Overdrive) */
      if (u.id === 'heal') return S.hearts < S.maxHearts && (S.local === 5 || (S.local === 4 && S.stage <= 4));
      if (u.filler) return false;
      if (u.id === 'glass') return lvl(u.id) < u.max && S.maxHearts >= 3;
      return lvl(u.id) < u.max;
    });
    var safe = avail.filter(function (u) { return !u.risk; }), risky = avail.filter(function (u) { return u.risk; });
    var picks = [];
    /* from wave 3 on, one card in two is a gamble */
    var wantRisk = S.wave >= 3 && risky.length && orng() < 0.55;
    if (wantRisk) picks.push(risky[Math.floor(orng() * risky.length)]);
    /* low on hearts before a boss: make sure Repair is on the table */
    if (S.hearts === 1 && S.maxHearts > 1 && S.local === 4) { var h = safe.filter(function (u) { return u.id === 'heal'; })[0]; if (h) { picks.push(h); safe.splice(safe.indexOf(h), 1); } }
    while (picks.length < 3 && safe.length) picks.push(safe.splice(Math.floor(orng() * safe.length), 1)[0]);
    while (picks.length < 3 && risky.length) { var rk = risky.splice(Math.floor(orng() * risky.length), 1)[0]; if (picks.indexOf(rk) < 0) picks.push(rk); }
    /* everything maxed out: fill with point caches so there is always a choice */
    var cache = UPGRADES.filter(function (u) { return u.id === 'cache'; })[0];
    while (picks.length < 3) picks.push(cache);
    shuffle(picks, orng);
    S.choices = picks; S.pick = -1;
    S.phase = 'upgrade'; S.phaseT = 0;
  }
  function choose(g, i) {
    if (S.phase !== 'upgrade' || S.phaseT < 0.45 || !S.choices[i]) return;
    var u = S.choices[i];
    S.up[u.id] = (S.up[u.id] || 0) + 1;
    if (u.id === 'vital') { S.maxHearts++; S.hearts = S.maxHearts; }
    if (u.id === 'heal') S.hearts = Math.min(S.maxHearts, S.hearts + 1);
    if (u.id === 'glass') { S.maxHearts--; S.hearts = Math.min(S.hearts, S.maxHearts); }
    if (u.id === 'cache') award(g, 250 * S.stage);
    g.sfx('power');
    g.fx.text(W / 2, H / 2 + 40, u.name.toUpperCase(), u.risk ? '#FFD166' : '#7df9ff', 26);
    S.charges = maxCharges(); S.chargeT = 0;
    nextWave(g);
  }
  function cardRect(i) { var cw = 140, gap = 10, x0 = (W - (cw * 3 + gap * 2)) / 2; return { x: x0 + i * (cw + gap), y: 232, w: cw, h: 196 }; }

  /* ---------- update ---------- */
  function update(g, dt, rawDt) {
    var p = S.p, i, e;
    rawDt = rawDt || dt;
    clock += rawDt;
    if (S.phase !== 'dead') {
      if (S.warpT > 0) { S.warpT -= rawDt; g.timeScale = 0.5; } else g.timeScale = 1;
    }
    if (S.bannerT > 0) S.bannerT -= rawDt;
    if (S.refundFlash > 0) S.refundFlash -= rawDt;
    if (S.emptyFlash > 0) S.emptyFlash -= rawDt;
    if (S.palT < 1) S.palT = Math.min(1, S.palT + rawDt / 1.4);
    if (S.callout) { S.callout.t += rawDt; if (S.callout.t > 3.6) S.callout = null; }
    for (i = S.tags.length - 1; i >= 0; i--) { S.tags[i].t += rawDt; if (S.tags[i].t > 2.6) S.tags.splice(i, 1); }
    S.phaseT += dt;
    p.spin += dt * (S.dash ? 14 : 3);
    for (i = S.pulses.length - 1; i >= 0; i--) { S.pulses[i].t += dt; if (S.pulses[i].t > 0.9) S.pulses.splice(i, 1); }

    if (S.phase === 'dead') {
      S.deadT += rawDt;
      updateWorld(g, dt);
      if (S.deadT > 1.1) { g.timeScale = 1; endRun(g); }
      return;
    }
    if (S.phase === 'stageCard') {
      if (!S.cardSnd) { S.cardSnd = true; snd.stage(); }
      updateWorld(g, dt); if (S.phaseT > S.cardDur) startWave(g); return;
    }
    if (S.phase === 'upgrade') { updateWorld(g, dt); return; }
    if (S.phase === 'clear') {
      updateWorld(g, dt);
      if (S.phaseT > 1.3) {
        if (S.local === 5 && S.stage === 4 && !S.won) { S.won = true; S.phase = 'victory'; S.phaseT = 0; snd.victory(); g.fx.flash('#FFD166', 0.5); var vb = award(g, 5000); g.fx.text(W / 2, H * 0.62, '+' + vb, '#FFD166', 30); for (var f = 0; f < 5; f++) g.fx.burst(60 + f * 90, 140 + (f % 2) * 80, PAL[f % 5].a, 30, 320, 3.5, 1.2); }
        else offerUpgrades(g);
      }
      return;
    }
    if (S.phase === 'victory') {
      updateWorld(g, dt);
      if (Math.random() < dt * 4) g.fx.burst(40 + Math.random() * (W - 80), 80 + Math.random() * 300, PAL[Math.floor(Math.random() * 5)].a, 22, 280, 3, 1);
      if (S.phaseT > 4.2) offerUpgrades(g);
      return;
    }

    /* recharge */
    if (S.charges < maxCharges()) {
      S.chargeT -= dt;
      if (S.chargeT <= 0) { S.charges++; g.sfx('tick'); S.chargeT = S.charges < maxCharges() ? dashCooldown() : 0; }
    }
    if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) S.combo = 0; }
    if (p.inv > 0) p.inv -= dt;
    if (p.knock > 0) p.knock -= dt;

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
        if (!e || d.hit[e.id]) continue;
        if (segCircle(ox, oy, p.x, p.y, e.x, e.y, e.r + p.r + 4)) {
          d.hit[e.id] = true;
          if (e.type === 'bulwark' && shieldFront(e, ox, oy)) { /* blocked by the shield */
            var ka = Math.atan2(oy - e.y, ox - e.x);
            p.x = e.x + Math.cos(ka) * (e.r + p.r + 8); p.y = e.y + Math.sin(ka) * (e.r + p.r + 8);
            S.dash = null; p.vx = Math.cos(ka) * 340; p.vy = Math.sin(ka) * 340; p.inv = 0.8; p.knock = 0.35;
            e.vx -= Math.cos(ka) * 220; e.vy -= Math.sin(ka) * 220; e.stun = 0.6;
            snd.block(); g.fx.shake(4, 0.12); g.fx.burst(p.x, p.y, '#ffffff', 10, 200, 2.5);
            g.fx.text(e.x, e.y - 26, 'BLOCKED', '#ffffff', 14);
            break;
          }
          var died = damage(g, e, lvl('heavy') ? 2 : 1);
          if (e.type === 'boss' && !died) { /* bounce off the boss */
            var ba = Math.atan2(p.y - e.y, p.x - e.x);
            p.x = e.x + Math.cos(ba) * (e.r + p.r + 6); p.y = e.y + Math.sin(ba) * (e.r + p.r + 6);
            S.dash = null; p.vx = Math.cos(ba) * 340; p.vy = Math.sin(ba) * 340; p.inv = 0.8; p.knock = 0.35;
            break;
          }
        }
      }
      for (i = S.bullets.length - 1; i >= 0; i--) {
        var bl = S.bullets[i];
        if (segCircle(ox, oy, p.x, p.y, bl.x, bl.y, bl.r + p.r + 6)) {
          S.bullets.splice(i, 1); award(g, 5); g.fx.burst(bl.x, bl.y, COL.bullet, 6, 160, 2); g.sfx('blip');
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
      /* a bounce off a shield or a boss carries you clear before steering returns */
      if (p.knock > 0) { ax = 0; ay = 0; p.vx *= Math.exp(-4 * dt); p.vy *= Math.exp(-4 * dt); }
      else if (ax || ay) {
        var al = Math.hypot(ax, ay); ax /= al; ay /= al;
        p.vx = TA.lerp(p.vx, ax * maxV, 1 - Math.exp(-14 * dt));
        p.vy = TA.lerp(p.vy, ay * maxV, 1 - Math.exp(-14 * dt));
        p.fx = ax; p.fy = ay;
      } else if (S.input === 'mouse' && S.mouseSteer) {
        var mx = g.ptr.x - p.x, my = g.ptr.y - p.y, ml = Math.hypot(mx, my);
        if (ml > 4) {
          var want = Math.min(maxV, ml * 6);
          p.vx = TA.lerp(p.vx, mx / ml * want, 1 - Math.exp(-12 * dt));
          p.vy = TA.lerp(p.vy, my / ml * want, 1 - Math.exp(-12 * dt));
          p.fx = mx / ml; p.fy = my / ml;
        } else { p.vx *= Math.exp(-12 * dt); p.vy *= Math.exp(-12 * dt); }
      } else if (S.steerTouch) {
        /* touchpad-style: finger movement is applied directly in move() */
        p.vx *= Math.exp(-10 * dt); p.vy *= Math.exp(-10 * dt);
      } else {
        p.vx *= Math.exp(-8 * dt); p.vy *= Math.exp(-8 * dt);
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.x = C(p.x, p.r, W - p.r); p.y = C(p.y, p.r, H - p.r);
      p.trail.push({ x: p.x, y: p.y, a: 1 });
    }
    if (p.trail.length > 16) p.trail.splice(0, p.trail.length - 16);

    /* spawn groups: the next group comes when the field thins out, or after a while */
    S.groupT += dt;
    var alive = S.enemies.length + S.spawns.length;
    if (S.groups.length && S.phaseT >= S.firstGroupAt) {
      var thin = alive <= (S.stage === 1 ? 1 : S.stage <= 4 ? 2 : 3);
      var gap = S.stage <= 4 ? Math.max(3.2, 6.5 - 0.6 * S.stage) : 2.6;
      /* a first-of-its-kind enemy (or the very first drifter) is met alone for a moment */
      if (S.groupsSpawned === 1 && S.firstSolo) { thin = alive === 0; gap = S.wave === 1 ? 7 : 4.5; }
      if (!S.groupsSpawned || thin || S.groupT > gap) {
        var grp = S.groups.shift();
        for (var gi = 0; gi < grp.length; gi++) {
          var ty = grp[gi], tut = S.wave === 1 && !S.groupsSpawned && gi === 0;
          var sp2 = ty === 'boss' ? { x: W / 2, y: 170 } : spawnPoint(g, tut);
          S.spawns.push({ type: ty, x: sp2.x, y: sp2.y, t: -gi * 0.28, dur: ty === 'boss' ? 1.6 : S.stage === 1 ? 1.1 : 0.9 });
        }
        S.groupsSpawned = (S.groupsSpawned || 0) + 1; S.groupT = 0;
      }
    }
    for (i = S.spawns.length - 1; i >= 0; i--) {
      var s = S.spawns[i]; s.t += dt;
      /* never materialise on top of the spark: wait a moment, then open somewhere else */
      if (s.t >= s.dur && s.type !== 'boss' && TA.dist(s.x, s.y, p.x, p.y) < 90) {
        if (s.t > s.dur + 0.5) { var np = spawnPoint(g); s.x = np.x; s.y = np.y; s.t = s.dur * 0.4; }
        continue;
      }
      if (s.t >= s.dur) {
        var ne = makeEnemy(g, s.type, s.x, s.y);
        S.enemies.push(ne); S.spawns.splice(i, 1);
        g.fx.ring(s.x, s.y, s.type === 'boss' ? COL.boss : COL[s.type], ne.r * 2.5, 0.3);
        if (s.type === 'boss') { g.sfx('boom'); g.fx.shake(8, 0.4); }
        else g.sfx('pop', 2);
        if (s.type !== 'boss' && s.type !== 'mini' && !S.seen[s.type]) {
          S.seen[s.type] = 1;
          S.tags.push({ e: ne, t: 0 });
          if (s.type !== 'drifter') { S.callout = { type: s.type, t: 0 }; snd.alert(); }
        }
      }
    }

    updateEnemies(g, dt);
    for (i = S.bursts.length - 1; i >= 0; i--) {
      var bu = S.bursts[i]; bu.t += dt;
      if (bu.t >= bu.fuse) {
        var off = Math.random() * TAU;
        for (var bn = 0; bn < bu.n; bn++) { var ba2 = off + bn / bu.n * TAU; S.bullets.push({ x: bu.x, y: bu.y, vx: Math.cos(ba2) * bu.sp, vy: Math.sin(ba2) * bu.sp, r: 4.5, life: 4, by: 'burst' }); }
        S.bursts.splice(i, 1);
      }
    }
    updateWorld(g, dt);

    if (!S.groups.length && !S.spawns.length && !S.enemies.length && S.phase === 'wave') {
      S.phase = 'clear'; S.phaseT = 0; S.groupsSpawned = 0;
      var bonus = award(g, 100 * S.wave + (S.hitThisWave ? 0 : 150 + 30 * S.wave));
      if (S.local === 5) {
        var sb = award(g, 1000 * Math.min(S.stage, 8));
        S.banner = S.stage === 4 && !S.won ? 'CORE CLEARED' : 'STAGE ' + S.stage + ' CLEAR'; S.bannerSub = '+' + (bonus + sb); S.bannerCol = '#FFD166'; S.bannerT = 1.6;
      } else {
        S.banner = S.hitThisWave ? 'WAVE CLEAR' : 'FLAWLESS'; S.bannerSub = '+' + bonus; S.bannerCol = S.hitThisWave ? '#ffffff' : '#A3E635'; S.bannerT = 1.4;
      }
      g.sfx('win');
      S.bullets.length = 0; S.bursts.length = 0;
      S.charges = maxCharges(); S.chargeT = 0;
      if (S.dash) endDash(g);
    }

    if (S.hearts === 1) {
      S.heartbeat -= dt;
      if (S.heartbeat <= 0) { S.heartbeat = 0.9; g.sfx('tick'); }
    }
  }

  function fireRing(g, e, n, speed, gapN, off) {
    var gap = Math.floor(g.rng() * n);
    for (var b = 0; b < n; b++) {
      var skip = false;
      for (var q = 0; q < gapN; q++) if (b === (gap + q) % n) skip = true;
      if (skip) continue; /* always leave a way out */
      var aa = off + b / n * TAU;
      S.bullets.push({ x: e.x + Math.cos(aa) * e.r, y: e.y + Math.sin(aa) * e.r, vx: Math.cos(aa) * speed, vy: Math.sin(aa) * speed, r: 5, life: 6, by: e.type });
    }
  }
  function fireAt(e, ang, speed, by) {
    S.bullets.push({ x: e.x + Math.cos(ang) * e.r, y: e.y + Math.sin(ang) * e.r, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 5, life: 6, by: by || e.type });
  }
  function summon(g, type, n) {
    var cap = S.stage <= 2 ? 5 : 7;
    for (var m = 0; m < n && S.enemies.length + S.spawns.length < cap; m++) { var spp = spawnPoint(g); S.spawns.push({ type: type, x: spp.x, y: spp.y, t: -m * 0.3, dur: 0.9 }); }
  }
  function bossPhaseCheck(g, e) {
    if (e.kind !== 'final') return;
    var f = e.hp / e.maxHp, want = f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
    if (want > e.phaseN) {
      e.phaseN = want; e.armor = 1.2; e.mode = 'move'; e.modeT = 0; e.fire = 1.2;
      S.bullets.length = 0;
      S.banner = 'PHASE ' + want; S.bannerSub = want === 2 ? 'It starts to spin' : 'It charges. Wait for it to tire.'; S.bannerCol = '#FFD166'; S.bannerT = 1.6;
      g.fx.ring(e.x, e.y, '#ffffff', 260, 0.6); g.sfx('boom'); g.fx.shake(10, 0.4);
    }
  }

  function updateBoss(g, e, dt, dx, dy, dl) {
    var rage = 1 - e.hp / e.maxHp, st = S.stage, tx, ty;
    var kind = e.kind;
    if (kind === 'final') kind = e.phaseN === 1 ? 'ring' : e.phaseN === 2 ? 'spiral' : 'fan';
    if (e.armor > 0) e.armor -= dt;
    e.ang += dt * (0.6 + rage * 1.2);
    e.modeT += dt;
    var bx = W / 2 + Math.sin(e.t * 0.5) * 140, by = 170 + Math.sin(e.t * 0.8) * 60;
    tx = (bx - e.x) * 1.4; ty = (by - e.y) * 1.4;
    var bs = Math.min(175, 100 + st * 10);
    if (kind === 'ring') {
      e.fire -= dt;
      if (e.fire <= 0) {
        e.fire = (st === 1 ? 3.0 : 2.6) - rage * 0.8;
        fireRing(g, e, 10 + Math.floor(rage * 6) + Math.min(4, st), bs, st === 1 ? 3 : 2, e.t);
        snd.ring();
      }
      e.summon -= dt;
      if (e.summon <= 0) { e.summon = 8; summon(g, 'drifter', 2); }
    } else if (kind === 'fan') {
      if (e.mode === 'move') {
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = 2.1 - rage * 0.6;
          var a0 = Math.atan2(dy, dx);
          for (var f = -2; f <= 2; f++) fireAt(e, a0 + f * 0.24, bs + 30);
          g.sfx('blip');
        }
        if (e.modeT > (e.kind === 'final' ? 4.5 : 6)) { e.mode = 'wind'; e.modeT = 0; e.cx = dx / dl; e.cy = dy / dl; snd.warn(); }
      } else if (e.mode === 'wind') {
        tx = 0; ty = 0; e.vx *= 0.9; e.vy *= 0.9;
        if (e.modeT > 1.0) { e.mode = 'charge'; e.modeT = 0; g.sfx('whoosh'); }
      } else if (e.mode === 'charge') {
        e.vx = e.cx * 470; e.vy = e.cy * 470;
        if (e.modeT > 0.8 || e.x <= e.r + 1 || e.x >= W - e.r - 1 || e.y <= e.r + 1 || e.y >= H - e.r - 1) {
          e.mode = 'dizzy'; e.modeT = 0; e.vx *= 0.1; e.vy *= 0.1; g.fx.shake(8, 0.3); g.sfx('land');
          if (e.kind === 'final') fireRing(g, e, 12, 120, 3, e.t);
        }
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.x = C(e.x, e.r, W - e.r); e.y = C(e.y, e.r, H - e.r);
        return true; /* moved itself */
      } else if (e.mode === 'dizzy') {
        tx = 0; ty = 0;
        if (e.modeT > 1.6) { e.mode = 'move'; e.modeT = 0; e.fire = 0.8; }
      }
      e.summon -= dt;
      if (e.summon <= 0) { e.summon = 10; summon(g, st >= 2 ? 'charger' : 'drifter', 1); }
    } else if (kind === 'spiral') {
      if (e.mode !== 'burst' && e.mode !== 'rest') { e.mode = 'rest'; e.modeT = 0; }
      if (e.mode === 'burst') {
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = 0.17;
          var arms = e.kind === 'final' ? 4 : 3;
          for (var k = 0; k < arms; k++) fireAt(e, e.arm + k * TAU / arms, 112 + st * 3);
          e.arm += 0.3;
          if (Math.floor(e.modeT * 6) % 3 === 0) g.sfx('tick');
        }
        if (e.modeT > 3.2) { e.mode = 'rest'; e.modeT = 0; }
      } else {
        if (e.modeT > 2.2) { e.mode = 'burst'; e.modeT = 0; e.fire = 0; e.arm = Math.atan2(dy, dx) + 0.6; }
        if (e.modeT > 0.2 && e.modeT - dt <= 0.2) summon(g, e.cycle++ % 2 ? 'shooter' : 'splitter', 1);
      }
      if (e.kind === 'final') { e.fire2 = (e.fire2 || 1.5) - dt; if (e.fire2 <= 0) { e.fire2 = 1.6; fireAt(e, Math.atan2(dy, dx), 170); } }
    }
    e.tx = tx; e.ty = ty;
    return false;
  }

  function updateEnemies(g, dt) {
    var p = S.p, i, e, st = S.stage;
    for (i = S.enemies.length - 1; i >= 0; i--) {
      e = S.enemies[i];
      e.t += dt; if (e.hitT > 0) e.hitT -= dt;
      var dx = p.x - e.x, dy = p.y - e.y, dl = Math.hypot(dx, dy) || 1;
      var tx = 0, ty = 0, moved = false;
      if (e.stun > 0) { e.stun -= dt; }
      else if (e.type === 'drifter' || e.type === 'mini' || e.type === 'splitter') {
        var wob = e.type === 'drifter' ? Math.sin(e.t * 3 + e.wob) * (S.wave === 1 ? 0.9 : 0.6) : 0;
        var a = Math.atan2(dy, dx) + wob;
        tx = Math.cos(a) * e.speed; ty = Math.sin(a) * e.speed;
        e.ang = Math.atan2(dy, dx);
      } else if (e.type === 'charger') {
        e.stT += dt;
        if (e.st === 'move') {
          tx = dx / dl * e.speed; ty = dy / dl * e.speed; e.ang = Math.atan2(dy, dx);
          if (dl < 250 && e.stT > 0.9) { e.st = 'wind'; e.stT = 0; e.windT = Math.max(0.45, 0.8 - 0.06 * st); e.cx = dx / dl; e.cy = dy / dl; e.ang = Math.atan2(dy, dx); g.sfx('tick'); }
        } else if (e.st === 'wind') {
          if (e.stT > e.windT) { e.st = 'charge'; e.stT = 0; g.sfx('whoosh'); }
        } else if (e.st === 'charge') {
          var cs = Math.min(680, 480 + 35 * st); tx = e.cx * cs; ty = e.cy * cs;
          e.vx = tx; e.vy = ty;
          if (e.stT > 0.45 || e.x < e.r || e.x > W - e.r || e.y < e.r || e.y > H - e.r) { e.st = 'rest'; e.stT = 0; e.vx *= 0.2; e.vy *= 0.2; }
        } else if (e.st === 'rest') { if (e.stT > 0.8) { e.st = 'move'; e.stT = 0; } }
      } else if (e.type === 'shooter') {
        var want = dl > 230 ? 1 : dl < 170 ? -1 : 0;
        var side = Math.atan2(dy, dx) + Math.PI / 2;
        tx = dx / dl * e.speed * want + Math.cos(side) * 30; ty = dy / dl * e.speed * want + Math.sin(side) * 30;
        e.ang = Math.atan2(dy, dx);
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = Math.max(1.0, 2.4 - st * 0.18);
          var ba = Math.atan2(dy, dx), bsp = Math.min(260, 160 + 14 * st);
          var spread = st >= 3 ? [-0.22, 0, 0.22] : [0];
          for (var s3 = 0; s3 < spread.length; s3++) fireAt(e, ba + spread[s3], bsp);
          g.sfx('blip');
        }
      } else if (e.type === 'tank') {
        tx = dx / dl * e.speed; ty = dy / dl * e.speed; e.ang += dt * 1.2;
      } else if (e.type === 'bulwark') {
        var fa = Math.atan2(dy, dx), dd = ((fa - e.face) % TAU + TAU * 1.5) % TAU - Math.PI;
        e.face += C(dd, -e.turn * dt, e.turn * dt);
        tx = dx / dl * e.speed; ty = dy / dl * e.speed;
        e.shieldFacing = { x: Math.cos(e.face), y: Math.sin(e.face) };
      } else if (e.type === 'pulsar') {
        tx = dx / dl * e.speed * (dl > 120 ? 1 : -0.6); ty = dy / dl * e.speed * (dl > 120 ? 1 : -0.6);
        e.fill += dt;
        if (e.fill > e.full - 0.8 && Math.floor(e.fill * 8) !== Math.floor((e.fill - dt) * 8)) snd.charge((e.fill - e.full + 0.8) / 0.8);
        if (e.fill >= e.full) {
          e.fill = 0;
          fireRing(g, e, 9 + Math.min(4, Math.max(0, st - 4)), 120, 0, e.t);
          snd.ring(); g.fx.ring(e.x, e.y, COL.pulsar, 60, 0.3);
        }
      } else if (e.type === 'boss') {
        moved = updateBoss(g, e, dt, dx, dy, dl);
        tx = e.tx; ty = e.ty;
      }
      if (!moved) {
        if (e.type !== 'charger' || e.st !== 'charge') {
          e.vx = TA.lerp(e.vx, tx, 1 - Math.exp(-5 * dt));
          e.vy = TA.lerp(e.vy, ty, 1 - Math.exp(-5 * dt));
        }
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.x = C(e.x, e.r, W - e.r); e.y = C(e.y, e.r, H - e.r);
      }
      /* fresh splitter halves are harmless for a moment, so a split never hits you point-blank */
      if (!S.dash && !(e.type === 'mini' && e.t < 0.5) && TA.dist(e.x, e.y, p.x, p.y) < e.r + p.r - 2) hurt(g, e, e.type);
    }
    /* light separation so swarms don't stack */
    for (i = 0; i < S.enemies.length; i++) {
      for (var j = i + 1; j < S.enemies.length; j++) {
        var a1 = S.enemies[i], a2 = S.enemies[j];
        var ddx = a2.x - a1.x, ddy = a2.y - a1.y, dd2 = Math.hypot(ddx, ddy), min = a1.r + a2.r;
        if (dd2 > 0 && dd2 < min) {
          var push = (min - dd2) / 2, ux = ddx / dd2, uy = ddy / dd2;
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
      if (!b) continue; /* a hit can clear nearby shots mid-loop */
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) { S.bullets.splice(i, 1); continue; }
      if (S.phase === 'wave' && !S.dash && TA.dist(b.x, b.y, p.x, p.y) < b.r + p.r - 3) { S.bullets.splice(i, 1); hurt(g, b, 'bullet'); }
    }
    if (S.bullets.length > 220) S.bullets.splice(0, S.bullets.length - 220);
    var mag = 75 * (lvl('magnet') ? 2 : 1);
    if ((S.phase === 'clear' || S.phase === 'upgrade' || S.phase === 'victory' || S.phase === 'stageCard') && !lvl('greed')) mag = 2000;
    var worth = lvl('greed') ? 15 : 5;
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
        award(g, worth * multiplier());
        if (S.shardSoundT <= 0) { g.sfx('coin', Math.min(9, S.combo)); S.shardSoundT = 0.07; }
        continue;
      }
      if (s.life <= 0) S.shards.splice(i, 1);
    }
    if (S.shardSoundT > 0) S.shardSoundT -= dt;
    for (i = S.pickups.length - 1; i >= 0; i--) {
      var h = S.pickups[i]; h.t += dt;
      if (S.phase === 'wave' && TA.dist(h.x, h.y, p.x, p.y) < p.r + 16) {
        S.pickups.splice(i, 1);
        if (S.hearts < S.maxHearts) S.hearts++;
        snd.heart(); g.fx.text(h.x, h.y - 20, '+1 ♥', '#ff4f7b', 20); g.fx.burst(h.x, h.y, '#ff4f7b', 16, 200);
        continue;
      }
      if (h.t > h.life || S.phase === 'dead') S.pickups.splice(i, 1);
    }
    for (i = 0; i < p.trail.length; i++) p.trail[i].a -= dt * 4;
  }

  function endRun(g) {
    var where = 'Stage ' + S.stage + ' · ' + stageName(S.stage) + ', wave ' + S.local + ' of 5.';
    var tips = {
      drifter: isTouch() ? 'Tip: tap anywhere to dash at the nearest enemy.' : 'Tip: touching an enemy hurts. Dash through it instead.',
      mini: 'Tip: chain from a splitter straight into its two halves.',
      charger: 'Tip: a charger draws a line first. Step off it, then strike.',
      bullet: 'Tip: a dash pops every shot it passes through.',
      shooter: 'Tip: shooters keep their distance. Dash in after a shot.',
      tank: 'Tip: tanks take three dashes. Keep a charge to finish.',
      bulwark: 'Tip: circle a bulwark and hit it from the side.',
      pulsar: 'Tip: kill pulsars before their ring fills.',
      boss: 'Tip: dash into the boss and you bounce off safely.'
    };
    var msg = S.won ? 'You cleared the Core and reached ' + where : 'Reached ' + where;
    var gap = g.best - g.score;
    if (g.score > g.best) msg += ' New best!';
    else if (g.best > 0 && gap <= Math.max(1, g.best * 0.15)) msg += ' So close: ' + gap + ' short of your best.';
    else if (tips[S.lastHitBy]) msg += ' ' + tips[S.lastHitBy];
    g.over({
      title: S.won ? 'Core cleared!' : 'Game Over',
      message: msg,
      stats: [['Stage', S.stage + '-' + S.local], ['Kills', S.kills], ['Best combo', S.bestCombo]],
      delay: 200
    });
  }

  /* ---------- background ---------- */
  var nebCache = {};
  function nebula(i) {
    if (nebCache[i]) return nebCache[i];
    var c = document.createElement('canvas'); c.width = W + 80; c.height = H + 80;
    var x = c.getContext('2d'), P = PAL[i], r = TA.rng(1000 + i * 77);
    x.fillStyle = P.bg; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 6; k++) {
      var cx = r() * c.width, cy = r() * c.height, rad = 150 + r() * 230, col = k % 2 ? P.a : P.b;
      var gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, hexA(col, 0.13 + r() * 0.06)); gr.addColorStop(0.5, hexA(col, 0.05)); gr.addColorStop(1, hexA(col, 0));
      x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
    }
    for (var s = 0; s < 170; s++) {
      x.fillStyle = 'rgba(255,255,255,' + (0.08 + r() * 0.3).toFixed(2) + ')';
      x.fillRect(r() * c.width, r() * c.height, r() < 0.9 ? 1 : 2, 1);
    }
    nebCache[i] = c; return c;
  }
  var STARS = [], SHAPES = [];
  (function () {
    var r = TA.rng(4242);
    for (var i = 0; i < 64; i++) STARS.push({ x: r() * W, y: r() * H, z: 0.3 + r() * 0.7, tw: r() * 6 });
    for (var j = 0; j < 6; j++) SHAPES.push({ x: r() * W, y: r() * H, r: 40 + r() * 90, n: 3 + Math.floor(r() * 4), rot: r() * 6, spd: (r() - 0.5) * 0.3 });
  })();

  function drawBg(g, ctx) {
    var t = clock, p = S.p, ox = -(p.x - W / 2) * 0.06 - 40, oy = -(p.y - H / 2) * 0.06 - 40;
    ctx.drawImage(nebula(S.palFrom), ox, oy);
    if (S.palT < 1) { ctx.globalAlpha = S.palT; ctx.drawImage(nebula(S.palTo), ox, oy); ctx.globalAlpha = 1; }
    else if (S.palFrom !== S.palTo) S.palFrom = S.palTo;
    var P = PAL[S.palTo];
    /* mid layer: slow giant outlines */
    ctx.lineWidth = 1.5;
    for (var i = 0; i < SHAPES.length; i++) {
      var sh = SHAPES[i];
      ctx.strokeStyle = hexA(i % 2 ? P.a : P.b, 0.07);
      poly(ctx, sh.x - (p.x - W / 2) * 0.1, sh.y - (p.y - H / 2) * 0.1, sh.r, sh.n, sh.rot + t * sh.spd);
      ctx.stroke();
    }
    /* near layer: drifting, twinkling stars */
    for (var k = 0; k < STARS.length; k++) {
      var s = STARS[k], sx = ((s.x - (p.x - W / 2) * 0.16 * s.z) % W + W) % W, sy = ((s.y + t * 14 * s.z - (p.y - H / 2) * 0.16 * s.z) % H + H) % H;
      ctx.fillStyle = 'rgba(220,235,255,' + (0.25 + 0.45 * s.z * (0.6 + 0.4 * Math.sin(t * 2 + s.tw))).toFixed(2) + ')';
      ctx.fillRect(sx, sy, s.z > 0.8 ? 2 : 1.3, s.z > 0.8 ? 2 : 1.3);
    }
    /* floor grid with a slow scan band */
    ctx.strokeStyle = hexA(P.b, 0.06); ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x <= W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (var y = 0; y <= H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    var band = (t * 70) % (H + 240) - 120;
    var bg = ctx.createLinearGradient(0, band - 60, 0, band + 60);
    bg.addColorStop(0, hexA(P.a, 0)); bg.addColorStop(0.5, hexA(P.a, 0.05)); bg.addColorStop(1, hexA(P.a, 0));
    ctx.fillStyle = bg; ctx.fillRect(0, band - 60, W, 120);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var q = 0; q < S.pulses.length; q++) {
      var pu = S.pulses[q], kk = pu.t / 0.9;
      ctx.strokeStyle = hexA(pu.col && pu.col.charAt(0) === '#' && pu.col.length === 7 ? pu.col : '#7df9ff', 0.22 * (1 - kk));
      ctx.lineWidth = pu.big ? 6 : 2;
      ctx.beginPath(); ctx.arc(pu.x, pu.y, (pu.big ? 520 : 200) * TA.ease(kk), 0, TAU); ctx.stroke();
    }
    ctx.restore();
    /* arena edge with corner brackets */
    ctx.strokeStyle = hexA(P.a, 0.2 + 0.07 * Math.sin(t * 2)); ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
    ctx.strokeStyle = hexA(P.a, 0.7); ctx.lineWidth = 3;
    ctx.beginPath();
    [[3, 3, 1, 1], [W - 3, 3, -1, 1], [3, H - 3, 1, -1], [W - 3, H - 3, -1, -1]].forEach(function (c) {
      ctx.moveTo(c[0], c[1] + c[3] * 26); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0] + c[2] * 26, c[1]);
    });
    ctx.stroke();
  }

  /* ---------- draw: things ---------- */
  function eye(ctx, e, r) {
    var a = Math.atan2(S.p.y - e.y, S.p.x - e.x);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#05060f'; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * r * 0.45, e.y + Math.sin(a) * r * 0.45, r * 0.5, 0, TAU); ctx.fill();
  }

  function drawEnemy(ctx, e, t) {
    var base = e.type === 'boss' ? (e.col || COL.boss) : COL[e.type];
    var col = e.hitT > 0 ? '#ffffff' : base;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, e.x, e.y, e.r * 2.6, base, 0.5);
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.fillStyle = 'rgba(5,6,15,0.86)';
    if (e.elite && e.hp > (e.type === 'tank' ? 3 : 1)) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, t, t + TAU); ctx.stroke(); ctx.restore(); }
    if (e.type === 'drifter' || e.type === 'mini') {
      /* a little comet: body plus a wiggling tail */
      var ta = e.ang + Math.PI;
      ctx.save(); ctx.strokeStyle = hexA(base, 0.5); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x + Math.cos(ta) * e.r * 0.8, e.y + Math.sin(ta) * e.r * 0.8);
      ctx.quadraticCurveTo(e.x + Math.cos(ta + Math.sin(t * 10 + e.wob) * 0.6) * e.r * 1.8, e.y + Math.sin(ta + Math.sin(t * 10 + e.wob) * 0.6) * e.r * 1.8, e.x + Math.cos(ta) * e.r * 2.4, e.y + Math.sin(ta) * e.r * 2.4);
      ctx.stroke(); ctx.restore();
      poly(ctx, e.x, e.y, e.r, 3, e.ang); ctx.fill(); ctx.stroke();
      if (e.type === 'drifter') eye(ctx, e, 3.4);
      if (e.type === 'mini' && e.t < 0.5) { ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, TAU); ctx.stroke(); ctx.restore(); }
    } else if (e.type === 'charger') {
      if (e.st === 'wind') {
        var k = e.stT / (e.windT || 0.62);
        ctx.save(); ctx.strokeStyle = 'rgba(255,165,61,' + (0.3 + 0.6 * k) + ')'; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 60; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.cx * 300, e.y + e.cy * 300); ctx.stroke(); ctx.restore();
      }
      var sh = e.st === 'wind' ? Math.sin(t * 60) * 2 : 0;
      poly(ctx, e.x + sh, e.y, e.r * 1.2, 4, e.ang); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x + sh + Math.cos(e.ang) * 9, e.y + Math.sin(e.ang) * 9); ctx.lineTo(e.x + sh + Math.cos(e.ang + 2.5) * 6, e.y + Math.sin(e.ang + 2.5) * 6); ctx.lineTo(e.x + sh + Math.cos(e.ang - 2.5) * 6, e.y + Math.sin(e.ang - 2.5) * 6); ctx.closePath();
      ctx.fillStyle = e.st === 'wind' || e.st === 'charge' ? '#ffffff' : col; ctx.fill();
    } else if (e.type === 'shooter') {
      poly(ctx, e.x, e.y, e.r, 6, t * 0.8); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x + Math.cos(e.ang) * e.r * 0.6, e.y + Math.sin(e.ang) * e.r * 0.6); ctx.lineTo(e.x + Math.cos(e.ang) * (e.r + 7), e.y + Math.sin(e.ang) * (e.r + 7)); ctx.lineWidth = 4; ctx.stroke();
      var ch = e.fire < 0.45 ? 1 - e.fire / 0.45 : 0;
      ctx.fillStyle = ch ? '#ffd1dc' : col;
      ctx.beginPath(); ctx.arc(e.x, e.y, 3.5 + ch * 3, 0, TAU); ctx.fill();
    } else if (e.type === 'splitter') {
      var sp = 1 + Math.sin(t * 5 + e.wob) * 0.06;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * sp, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x + Math.cos(e.ang + 1.57) * e.r, e.y + Math.sin(e.ang + 1.57) * e.r); ctx.lineTo(e.x - Math.cos(e.ang + 1.57) * e.r, e.y - Math.sin(e.ang + 1.57) * e.r); ctx.stroke();
      var e1 = { x: e.x + Math.cos(e.ang + 1.57) * 6, y: e.y + Math.sin(e.ang + 1.57) * 6 }, e2 = { x: e.x - Math.cos(e.ang + 1.57) * 6, y: e.y - Math.sin(e.ang + 1.57) * 6 };
      eye(ctx, e1, 2.6); eye(ctx, e2, 2.6);
    } else if (e.type === 'tank') {
      poly(ctx, e.x, e.y, e.r, 4, e.ang); ctx.fill(); ctx.stroke();
      poly(ctx, e.x, e.y, e.r * 0.62, 4, -e.ang); ctx.stroke();
      for (var h = 0; h < Math.min(e.hp, 4); h++) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(e.x - (Math.min(e.hp, 4) - 1) * 3.5 + h * 7, e.y, 2.4, 0, TAU); ctx.fill(); }
    } else if (e.type === 'bulwark') {
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill(); ctx.stroke();
      eye(ctx, e, 3.6);
      ctx.save(); ctx.strokeStyle = e.hitT > 0 ? '#ffffff' : '#f8fafc'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, e.face - 1.05, e.face + 1.05); ctx.stroke(); ctx.restore();
    } else if (e.type === 'pulsar') {
      var fk = C(e.fill / e.full, 0, 1);
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.strokeStyle = hexA(COL.pulsar, 0.35 + fk * 0.5); ctx.lineWidth = 2; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6 + (1 - fk) * 30, 0, TAU); ctx.stroke(); ctx.restore();
      if (fk > 0) { ctx.strokeStyle = fk > 0.75 && Math.floor(t * 16) % 2 ? '#ffffff' : COL.pulsar; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r - 4, -Math.PI / 2, -Math.PI / 2 + TAU * fk); ctx.stroke(); }
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(e.x, e.y, 3 + fk * 3, 0, TAU); ctx.fill();
    } else if (e.type === 'boss') drawBoss(ctx, e, t, col);
  }

  function drawBoss(ctx, e, t, col) {
    var kind = e.kind;
    ctx.lineWidth = 3.5;
    if (e.mode === 'wind' && e.cx != null) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,165,61,' + (0.3 + 0.5 * Math.min(1, e.modeT)) + ')'; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 80; ctx.lineWidth = e.r * 0.9; ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.cx * 700, e.y + e.cy * 700); ctx.stroke(); ctx.restore();
    }
    if (kind === 'ring' || kind === 'final') {
      poly(ctx, e.x, e.y, e.r, 8, e.ang); ctx.fill(); ctx.stroke();
      poly(ctx, e.x, e.y, e.r * 0.55, 8, -e.ang * 1.5); ctx.stroke();
      for (var s = 0; s < 8; s++) {
        var a = e.ang + s / 8 * TAU;
        ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r); ctx.lineTo(e.x + Math.cos(a) * (e.r + 10), e.y + Math.sin(a) * (e.r + 10)); ctx.stroke();
      }
      if (kind === 'final') { ctx.strokeStyle = hexA('#ff4f7b', 0.8); poly(ctx, e.x, e.y, e.r + 16, 3, -e.ang * 0.7); ctx.stroke(); poly(ctx, e.x, e.y, e.r + 16, 3, -e.ang * 0.7 + Math.PI); ctx.stroke(); }
    } else if (kind === 'fan') {
      poly(ctx, e.x, e.y, e.r, 5, e.ang * 0.4 - Math.PI / 2); ctx.fill(); ctx.stroke();
      for (var f = 0; f < 5; f++) { var fa = e.ang * 0.4 - Math.PI / 2 + f / 5 * TAU; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(fa) * e.r, e.y + Math.sin(fa) * e.r); ctx.lineTo(e.x + Math.cos(fa) * (e.r + 14 + Math.sin(t * 9 + f) * 4), e.y + Math.sin(fa) * (e.r + 14 + Math.sin(t * 9 + f) * 4)); ctx.stroke(); }
    } else if (kind === 'spiral') {
      poly(ctx, e.x, e.y, e.r, 6, e.ang); ctx.fill(); ctx.stroke();
      poly(ctx, e.x, e.y, e.r * 0.7, 6, -e.ang); ctx.stroke();
      poly(ctx, e.x, e.y, e.r * 0.4, 6, e.ang * 2); ctx.stroke();
    }
    /* a big eye that follows you, shut while dizzy */
    var ea = Math.atan2(S.p.y - e.y, S.p.x - e.x), er = e.r * 0.3;
    if (e.mode === 'dizzy') {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(e.x - er, e.y); ctx.lineTo(e.x + er, e.y); ctx.stroke();
      for (var z = 0; z < 3; z++) { var za = t * 4 + z * 2.1; TA.text(ctx, '✦', e.x + Math.cos(za) * (e.r + 10), e.y - e.r - 8 + Math.sin(za) * 6, 14, '#FFD166'); }
    } else {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(e.x, e.y, er, 0, TAU); ctx.fill();
      ctx.fillStyle = '#05060f'; ctx.beginPath(); ctx.arc(e.x + Math.cos(ea) * er * 0.45, e.y + Math.sin(ea) * er * 0.45, er * 0.5, 0, TAU); ctx.fill();
    }
    if (e.armor > 0) { ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 + 0.4 * Math.sin(t * 20)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 22, 0, TAU); ctx.stroke(); }
  }

  function drawPlayer(g, ctx) {
    var p = S.p, t = clock, i;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 1; i < p.trail.length; i++) {
      var a0 = p.trail[i - 1], a1 = p.trail[i];
      if (a1.a <= 0) continue;
      ctx.strokeStyle = a1.dash ? 'rgba(125,249,255,' + (0.8 * a1.a) + ')' : 'rgba(125,249,255,' + (0.35 * a1.a) + ')';
      ctx.lineWidth = (a1.dash ? 16 : 6) * (i / p.trail.length);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
    }
    var blink = p.inv > 0 && !S.dash && Math.floor(t * 18) % 2 === 0;
    if (!blink) {
      glow(ctx, p.x, p.y, S.dash ? 50 : 36, COL.player, 0.9);
      var fa = Math.atan2(p.fy, p.fx);
      /* four-point star body, stretched along the dash */
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(fa);
      if (S.dash) ctx.scale(1.6, 0.7);
      ctx.fillStyle = '#bff9ff';
      ctx.beginPath();
      for (var k = 0; k < 8; k++) { var rr = k % 2 ? 4.5 : (k === 0 ? 17 : 12), aa = k / 8 * TAU; ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
      ctx.restore();
      /* two orbiting motes */
      for (var m = 0; m < 2; m++) { var ma = p.spin + m * Math.PI; ctx.fillStyle = '#7df9ff'; ctx.beginPath(); ctx.arc(p.x + Math.cos(ma) * 15, p.y + Math.sin(ma) * 15 * 0.6, 1.8, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
    /* dash charge ring */
    var mc = maxCharges();
    for (var c = 0; c < mc; c++) {
      var full = c < S.charges, st = -Math.PI / 2 + c * (TAU / mc) + 0.12, en = st + TAU / mc - 0.24;
      var frac = full ? 1 : (c === S.charges ? 1 - C(S.chargeT / dashCooldown(), 0, 1) : 0);
      ctx.strokeStyle = S.emptyFlash > 0 ? 'rgba(255,79,123,0.7)' : 'rgba(125,249,255,0.18)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 12, st, en); ctx.stroke();
      if (frac > 0) {
        ctx.strokeStyle = full ? (S.refundFlash > 0 ? '#ffffff' : '#7df9ff') : 'rgba(125,249,255,0.6)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 12, st, st + (en - st) * frac); ctx.stroke();
      }
    }
    if (S.shieldUp) { ctx.strokeStyle = 'rgba(155,231,255,0.7)'; ctx.lineWidth = 1.5; poly(ctx, p.x, p.y, p.r + 19, 6, t); ctx.stroke(); }
  }

  function drawReticle(g, ctx) {
    var e = previewTarget(g);
    if (!e) return;
    var p = S.p, t = clock, d = TA.dist(p.x, p.y, e.x, e.y) - e.r, inReach = d < dashDist() + 10;
    var P = PAL[S.palTo];
    ctx.save();
    ctx.strokeStyle = hexA(P.a, inReach ? 0.32 : 0.14); ctx.lineWidth = 2; ctx.setLineDash([3, 7]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(e.x, e.y); ctx.stroke();
    ctx.setLineDash([]);
    var R = e.r + 9 + Math.sin(t * 8) * 2;
    ctx.strokeStyle = hexA(P.a, inReach ? 0.9 : 0.4); ctx.lineWidth = 2.5;
    for (var k = 0; k < 4; k++) {
      var a = t * 2 + k * Math.PI / 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, R, a - 0.35, a + 0.35); ctx.stroke();
    }
    ctx.restore();
  }

  function draw(g, ctx) {
    if (!S) return;
    var i, t = clock;
    drawBg(g, ctx);
    /* spawn markers, with a ghost of what is coming */
    for (i = 0; i < S.spawns.length; i++) {
      var s = S.spawns[i]; if (s.t < 0) continue;
      var k = s.t / s.dur, rr = (s.type === 'boss' ? 64 : 24) * (1.4 - k * 0.6), sc = s.type === 'boss' ? COL.boss : COL[s.type];
      ctx.strokeStyle = sc; ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 14));
      ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.25 + 0.5 * k; ctx.lineWidth = 1.5;
      poly(ctx, s.x, s.y, s.type === 'boss' ? 30 : 9, s.type === 'drifter' || s.type === 'mini' ? 3 : s.type === 'charger' || s.type === 'tank' ? 4 : s.type === 'shooter' ? 6 : 12, t); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* shards */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.shards.length; i++) {
      var sh = S.shards[i];
      if (sh.life < 1.5 && Math.floor(sh.life * 10) % 2) continue;
      glow(ctx, sh.x, sh.y, 9, COL.shard, 0.7);
      ctx.fillStyle = lvl('greed') ? '#ffffff' : COL.shard; poly(ctx, sh.x, sh.y, 3.4, 4, t * 4); ctx.fill();
    }
    ctx.restore();
    /* heart pickups */
    for (i = 0; i < S.pickups.length; i++) {
      var hp = S.pickups[i];
      if (hp.life - hp.t < 2 && Math.floor(hp.t * 8) % 2) continue;
      var hy = hp.y + Math.sin(hp.t * 4) * 4;
      glow(ctx, hp.x, hy, 26, COL.heart, 0.8);
      heartShape(ctx, hp.x, hy, 1.3, COL.heart);
    }
    for (i = 0; i < S.bursts.length; i++) {
      var fz = S.bursts[i], fk = fz.t / fz.fuse;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.3 + 0.6 * fk) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(fz.x, fz.y, 4 + 18 * (1 - fk), 0, TAU); ctx.stroke();
      glow(ctx, fz.x, fz.y, 14, COL.bullet, 0.4 + 0.5 * fk);
    }
    drawReticle(g, ctx);
    for (i = 0; i < S.enemies.length; i++) drawEnemy(ctx, S.enemies[i], t);
    /* bullets */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.bullets.length; i++) {
      var b = S.bullets[i];
      glow(ctx, b.x, b.y, 13, COL.bullet, 0.8);
      ctx.fillStyle = '#ffd1dc'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 1, 0, TAU); ctx.fill();
    }
    ctx.restore();
    if (S.phase !== 'dead') drawPlayer(g, ctx);
  }

  function heartShape(ctx, x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x, y + 6 * s); ctx.bezierCurveTo(x - 10 * s, y - 2 * s, x - 5 * s, y - 10 * s, x, y - 4 * s); ctx.bezierCurveTo(x + 5 * s, y - 10 * s, x + 10 * s, y - 2 * s, x, y + 6 * s); ctx.fill();
  }

  /* ---------- draw: HUD and overlays ---------- */
  function drawHud(g, ctx) {
    var i, P = PAL[S.palTo];
    for (i = 0; i < S.maxHearts; i++) {
      var on = i < S.hearts;
      if (on && S.hearts === 1) ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(clock * 5));
      heartShape(ctx, 20 + i * 24, 22, 1.15, on ? '#ff4f7b' : 'rgba(255,255,255,0.16)');
      ctx.globalAlpha = 1;
    }
    /* stage and wave progress, top centre */
    TA.text(ctx, ('STAGE ' + S.stage + ' · ' + stageName(S.stage)).toUpperCase(), W / 2, 14, 12, P.a, 'center', '800');
    var pw = 18, px0 = W / 2 - pw * 2;
    for (i = 1; i <= 5; i++) {
      var x = px0 + (i - 1) * pw, cur = i === S.local, done = i < S.local || (i === S.local && S.phase !== 'wave' && S.phase !== 'stageCard');
      if (i === 5) {
        ctx.fillStyle = done ? '#FFD166' : cur ? '#FFD166' : 'rgba(255,209,102,0.3)';
        poly(ctx, x, 32, cur ? 7.5 : 6, 4, clock * (cur ? 2 : 0)); ctx.fill();
      } else {
        ctx.fillStyle = done ? P.a : cur ? '#ffffff' : 'rgba(255,255,255,0.2)';
        ctx.beginPath(); ctx.arc(x, 32, cur ? 5 : 3.8, 0, TAU); ctx.fill();
      }
    }
    if (S.phase === 'wave' && S.local < 5) {
      var left = S.enemies.length + S.spawns.length; for (i = 0; i < S.groups.length; i++) left += S.groups[i].length;
      TA.text(ctx, left + ' LEFT', W / 2, 48, 11, '#c9d6ff', 'center', '700');
    }
    /* combo, top right */
    if (S.combo > 1) {
      var m = multiplier();
      TA.text(ctx, S.combo + ' chain' + (m > 1 ? ' · x' + m : ''), W - 14, 16, 13, m > 1 ? '#ffe27a' : '#c9d6ff', 'right');
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(W - 112, 28, 98, 4);
      ctx.fillStyle = '#ffe27a'; ctx.fillRect(W - 112, 28, 98 * C(S.comboT / comboWindow(), 0, 1), 4);
    }
    if (lvl('glass')) TA.text(ctx, 'x1.5', W - 14, 44, 11, '#FFD166', 'right', '800');
    /* boss bar */
    var boss = null;
    for (i = 0; i < S.enemies.length; i++) if (S.enemies[i].type === 'boss') boss = S.enemies[i];
    if (boss) {
      var bw = 300, bx = (W - bw) / 2;
      TA.text(ctx, boss.name, W / 2, 62, 12, '#FFD166');
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; TA.rrect(ctx, bx, 71, bw, 8, 4); ctx.fill();
      ctx.fillStyle = boss.armor > 0 ? '#ffffff' : '#FFD166'; TA.rrect(ctx, bx, 71, Math.max(4, bw * C(boss.hp / boss.maxHp, 0, 1)), 8, 4); ctx.fill();
      if (boss.kind === 'final') for (var q = 1; q < 3; q++) { ctx.fillStyle = '#05060f'; ctx.fillRect(bx + bw * q / 3 - 1, 70, 2, 10); }
    }
  }

  function drawCallouts(g, ctx) {
    /* name tag above a first-seen enemy */
    for (var i = 0; i < S.tags.length; i++) {
      var tg = S.tags[i], e = tg.e;
      if (S.enemies.indexOf(e) < 0) continue;
      var a = C((2.6 - tg.t) / 0.4, 0, 1) * C(tg.t / 0.15, 0, 1), y = e.y - e.r - 22 + Math.sin(clock * 6) * 2;
      ctx.globalAlpha = a;
      TA.text(ctx, e.type === 'drifter' ? 'DASH THROUGH IT' : 'NEW: ' + NAME[e.type], e.x, y, 12, COL[e.type]);
      ctx.fillStyle = COL[e.type]; ctx.beginPath(); ctx.moveTo(e.x - 5, y + 9); ctx.lineTo(e.x + 5, y + 9); ctx.lineTo(e.x, y + 14); ctx.fill();
      ctx.globalAlpha = 1;
    }
    /* the explainer panel for a brand-new enemy type */
    if (S.callout) {
      var c = S.callout, al = C(c.t / 0.2, 0, 1) * C((3.6 - c.t) / 0.4, 0, 1), col = COL[c.type], y0 = 92 + (1 - TA.ease(c.t * 4)) * -20;
      ctx.globalAlpha = al;
      ctx.fillStyle = 'rgba(8,10,18,0.88)'; TA.rrect(ctx, 30, y0, W - 60, 58, 12); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'NEW ENEMY · ' + NAME[c.type], W / 2, y0 + 18, 15, col);
      TA.text(ctx, INTRO[c.type], W / 2, y0 + 40, 12.5, '#dfe6ff', 'center', '600');
      ctx.globalAlpha = 1;
    }
  }

  function drawTutor(g, ctx) {
    if (!S.tutor || S.wave !== 1 || S.phase !== 'wave' || S.kills >= 2 || !S.enemies.length) return;
    var a = 0.75 + 0.25 * Math.sin(clock * 5), inp = S.input || (isTouch() ? 'touch' : 'keys');
    var line1 = inp === 'touch' ? 'TAP to dash through the nearest enemy' : inp === 'mouse' ? 'CLICK to dash toward the pointer' : 'SPACE to dash · arrows or WASD to move';
    var line2 = inp === 'touch' ? 'Drag anywhere to steer' : inp === 'mouse' ? 'Your spark follows the pointer' : 'Touching an enemy without dashing hurts';
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, 40, H - 92, W - 80, 56, 14); ctx.fill();
    TA.text(ctx, line1, W / 2, H - 72, 16, '#7df9ff');
    TA.text(ctx, line2, W / 2, H - 50, 12.5, '#c9d6ff', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function drawTop(g, ctx) {
    if (!S) return;
    drawHud(g, ctx);
    drawCallouts(g, ctx);
    drawTutor(g, ctx);
    if (S.bannerT > 0 && S.phase !== 'stageCard' && S.phase !== 'upgrade' && S.phase !== 'victory') {
      var a = C(S.bannerT / 0.4, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.2) * 0.4;
      ctx.globalAlpha = a;
      TA.text(ctx, S.banner, W / 2, H * 0.36, Math.round(30 * sc), S.bannerCol);
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, H * 0.36 + 30, 15, '#dfe6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'stageCard') drawStageCard(g, ctx);
    if (S.phase === 'victory') drawVictory(g, ctx);
    if (S.phase === 'upgrade') drawUpgrades(g, ctx);
  }

  function drawStageCard(g, ctx) {
    var t = S.phaseT, a = C(t * 3, 0, 1) * C((S.cardDur - t) / 0.35, 0, 1), P = PAL[palIndex(S.stage)];
    ctx.fillStyle = 'rgba(4,5,12,' + (0.55 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var slide = (1 - TA.ease(t * 2.5)) * 40;
    TA.text(ctx, S.stage <= 4 ? 'STAGE ' + S.stage + ' OF 4' : 'ENDLESS', W / 2, 190 - slide, 15, '#dfe6ff', 'center', '700');
    TA.text(ctx, stageName(S.stage).toUpperCase(), W / 2, 228, 36, P.a);
    var sub = S.stage <= 4 ? '4 waves, then the boss: ' + STAGES[S.stage - 1].boss : 'Harder waves for score. How far can you go?';
    TA.text(ctx, sub, W / 2, 266, 13, '#c9d6ff', 'center', '600');
    /* the road to the Core */
    var y = 318, x0 = W / 2 - 120;
    ctx.lineWidth = 3;
    for (var i = 0; i < 4; i++) {
      var x = x0 + i * 80, done = i + 1 < S.stage, cur = i + 1 === S.stage, Pi = PAL[i];
      if (i < 3) { ctx.strokeStyle = done ? Pi.a : 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + 68, y); ctx.stroke(); }
      ctx.fillStyle = done ? Pi.a : cur ? '#ffffff' : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(x, y, cur ? 11 : 8, 0, TAU); ctx.fill();
      if (cur) { ctx.strokeStyle = Pi.a; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 16 + Math.sin(clock * 6) * 2, 0, TAU); ctx.stroke(); ctx.lineWidth = 3; }
      TA.text(ctx, i === 3 ? 'CORE' : String(i + 1), x, y + 26, 11, done || cur ? '#ffffff' : '#7a84ad', 'center', '800');
    }
    if (S.stage === 1 && S.wave === 1) TA.text(ctx, 'Clear all 4 stages to reach the Core.', W / 2, 470, 13, '#9aa3c7', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function drawVictory(g, ctx) {
    var t = S.phaseT, a = C(t * 2, 0, 1) * C((4.2 - t) / 0.4, 0, 1);
    ctx.fillStyle = 'rgba(4,5,12,' + (0.6 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var s = 1 + Math.max(0, 0.4 - t) * 1.5;
    TA.text(ctx, 'CORE CLEARED', W / 2, 220, Math.round(40 * s), '#FFD166');
    TA.text(ctx, 'You beat all four stages of Nova Rush.', W / 2, 262, 15, '#ffffff', 'center', '700');
    TA.text(ctx, 'Overdrive waves come next, for score.', W / 2, 288, 13, '#c9d6ff', 'center', '600');
    ctx.globalAlpha = 1;
  }

  function drawUpgrades(g, ctx) {
    ctx.fillStyle = 'rgba(4,5,12,' + C(S.phaseT * 3, 0, 0.84) + ')'; ctx.fillRect(0, 0, W, H);
    TA.text(ctx, 'CHOOSE A POWER', W / 2, 172, 22, '#ffffff');
    TA.text(ctx, isTouch() ? 'Tap a card' : 'Click a card, or press 1, 2 or 3', W / 2, 198, 12.5, '#9aa3c7', 'center', '600');
    for (var c = 0; c < S.choices.length; c++) {
      var u = S.choices[c], r = cardRect(c), pop = TA.ease((S.phaseT - c * 0.08) * 4);
      if (pop <= 0) continue;
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(pop, pop); ctx.translate(-r.w / 2, -r.h / 2);
      var hov = S.pick === c, edge = u.risk ? '#FFD166' : '#7df9ff';
      ctx.fillStyle = hov ? '#1d2350' : u.risk ? '#1f1a14' : '#141836';
      TA.rrect(ctx, 0, 0, r.w, r.h, 14); ctx.fill();
      ctx.strokeStyle = hov ? edge : hexA(edge, 0.45); ctx.lineWidth = 2; ctx.stroke();
      if (u.risk) {
        ctx.fillStyle = '#FFD166'; TA.rrect(ctx, r.w / 2 - 26, -9, 52, 18, 9); ctx.fill();
        TA.text(ctx, 'RISK', r.w / 2, 0, 11, '#1a1206', 'center', '900');
      }
      TA.text(ctx, u.icon, r.w / 2, 42, 32, edge);
      TA.text(ctx, u.name, r.w / 2, 84, 15, '#ffffff');
      if (u.risk) {
        var yy = wrapText(ctx, '+ ' + u.plus, r.w / 2, 108, r.w - 18, 15, 12, '#A3E635');
        wrapText(ctx, '– ' + u.minus, r.w / 2, yy + 6, r.w - 18, 15, 12, '#ff8fab');
      } else wrapText(ctx, u.desc, r.w / 2, 110, r.w - 18, 15, 12, '#b9c2e6');
      var lv = lvl(u.id);
      if (u.max > 1 && u.max < 99) TA.text(ctx, 'Level ' + (lv + 1) + ' of ' + u.max, r.w / 2, r.h - 16, 11, '#7a84ad', 'center', '700');
      if (!isTouch()) TA.text(ctx, String(c + 1), 14, 14, 11, '#7a84ad', 'center', '700');
      ctx.restore();
    }
    /* what is coming, so the pick can be a plan */
    var nw = S.wave + 1, nst = Math.ceil(nw / 5), nl = (nw - 1) % 5 + 1, next;
    if (nl === 5) next = 'Next: BOSS · ' + (nst <= 4 ? STAGES[nst - 1].boss : 'Overdrive boss');
    else if (nl === 1) next = 'Next: Stage ' + nst + ' · ' + stageName(nst);
    else next = 'Next: wave ' + nl + ' of 5';
    TA.text(ctx, next, W / 2, 458, 14, nl === 5 ? '#FFD166' : '#dfe6ff', 'center', '700');
    var owned = UPGRADES.filter(function (u) { return lvl(u.id) && u.id !== 'heal' && !u.filler; }).map(function (u) { return u.icon + (lvl(u.id) > 1 ? lvl(u.id) : ''); }).join('  ');
    if (owned) TA.text(ctx, 'Your powers: ' + owned, W / 2, 486, 12.5, '#9aa3c7', 'center', '600');
  }

  function wrapText(ctx, str, x, y, maxW, lh, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', '600');
    return y + lines.length * lh;
  }

  function cardAt(x, y) {
    for (var i = 0; i < S.choices.length; i++) { var r = cardRect(i); if (x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 10 && y <= r.y + r.h + 10) return i; }
    return -1;
  }

  /* ---------- input ---------- */
  var swipe = { pts: [] };
  if (/[?&]debug\b/.test(location.search)) window.__nova = function () { if (S) S.dashReach = dashDist(); return S; };
  TA.run({
    slug: 'nova-rush', width: W, height: H, maxScale: 1.25,
    coachAt: 0.11,
    waitForInput: true,
    modes: [
      { id: 'endless', label: 'Endless run', hint: 'Four stages, a boss at the end of each. Beat the Core, then keep going.' },
      { id: 'daily', label: "Today's run", hint: 'Same waves and power offers for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 31,
    setup: function (g) { newRun(g); S.mouseSteer = false; },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S && S.phase === 'dead') updateWorld(g, dt); },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (S.phase === 'upgrade') { var c = cardAt(p.x, p.y); if (c > -1) { S.pick = c; choose(g, c); } return; }
      if (S.phase === 'stageCard' && S.phaseT > 0.8) { S.phaseT = Math.max(S.phaseT, S.cardDur - 0.3); }
      if (e.pointerType === 'mouse') {
        S.mouseSteer = true;
        tryDash(g, p.x - S.p.x, p.y - S.p.y, 0.26);
      } else {
        S.steerTouch = { x: p.x, y: p.y };
        swipe.pts = [{ x: p.x, y: p.y, t: performance.now() }];
        swipe.flicked = false;
      }
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') {
        if (S.input !== 'mouse' && Math.hypot(dx, dy) < 2) return;
        S.input = 'mouse'; S.mouseSteer = true;
        if (S.phase === 'upgrade') S.pick = cardAt(p.x, p.y);
        return;
      }
      if (!S.steerTouch || S.phase !== 'wave') return;
      var now = performance.now();
      swipe.pts.push({ x: p.x, y: p.y, t: now });
      while (swipe.pts.length > 2 && now - swipe.pts[0].t > 70) swipe.pts.shift();
      var f = swipe.pts[0], vx = (p.x - f.x) / Math.max(1, now - f.t) * 1000, vy = (p.y - f.y) / Math.max(1, now - f.t) * 1000;
      if (!S.dash && Math.hypot(vx, vy) > 1300 && g.t - S.lastDashAt > 0.18 && S.charges > 0) {
        tryDash(g, vx, vy, 0.6, dashDist() + 60);
        swipe.pts = [{ x: p.x, y: p.y, t: now }]; swipe.flicked = true;
        return;
      }
      if (!S.dash && !(S.p.knock > 0)) {
        var k = 1.3;
        S.p.x = C(S.p.x + dx * k, S.p.r, W - S.p.r);
        S.p.y = C(S.p.y + dy * k, S.p.r, H - S.p.r);
        var l = Math.hypot(dx, dy);
        if (l > 0.8) { S.p.fx = dx / l; S.p.fy = dy / l; }
      }
    },
    up: function (g, p, info, e) {
      if (e.pointerType !== 'mouse') {
        /* a tap dashes at the nearest enemy in reach (or straight ahead) */
        if (info.tap && S.phase === 'wave' && !swipe.flicked) tryDash(g, 0, 0, 0, tapRange());
        S.steerTouch = null;
      }
    },
    key: function (g, k) {
      if (S.phase === 'upgrade') {
        S.input = S.input === 'touch' ? 'keys' : S.input || 'keys';
        if (k === 'Digit1' || k === 'Numpad1') choose(g, 0);
        if (k === 'Digit2' || k === 'Numpad2') choose(g, 1);
        if (k === 'Digit3' || k === 'Numpad3') choose(g, 2);
        if (k === 'ArrowLeft' || k === 'KeyA') S.pick = S.pick <= 0 ? 0 : S.pick - 1;
        if (k === 'ArrowRight' || k === 'KeyD') S.pick = S.pick < 0 ? 0 : Math.min(S.choices.length - 1, S.pick + 1);
        if ((k === 'Space' || k === 'Enter') && S.pick > -1) choose(g, S.pick);
        return;
      }
      if (/^(Arrow|Key[WASD]$|Space$|Shift)/.test(k)) { S.mouseSteer = false; S.input = 'keys'; }
      if (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyJ' || k === 'KeyK') {
        var ax = 0, ay = 0, kk = g.keys;
        if (kk.ArrowLeft || kk.KeyA) ax -= 1; if (kk.ArrowRight || kk.KeyD) ax += 1;
        if (kk.ArrowUp || kk.KeyW) ay -= 1; if (kk.ArrowDown || kk.KeyS) ay += 1;
        if (!ax && !ay) { ax = S.p.fx; ay = S.p.fy; }
        tryDash(g, ax, ay, 0.45);
      }
    }
  });
})();
