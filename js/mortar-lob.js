/* Hill Lob — a turn-based artillery duel over rolling night hills. You and a
   rival each run a little cannon critter. Drag back to set angle and power
   (the dotted arc only shows the start of the flight), read the wind flag,
   and lob shells that carve craters out of the ground. Empty the rival's
   health or knock it off its ledge to win. Eight rivals in a ladder, each
   with one new twist (wind, moving cover, bouncy shells, a wall, low gravity,
   shields), a champion at the top, then Encore duels with two twists at once.
   Each turn you pick a shell: a safe normal shell, or a big or split shell
   with two uses per duel (every one you save pays a bonus). Rivals aim by
   simulating the real shot and then miss by a human amount that shrinks as
   the duel goes on, but never reaches zero. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 640, TAU = Math.PI * 2, DEG = Math.PI / 180;
  var FLOOR = 548, PANEL_Y = 568, EDGE = 13, VOIDW = 10;
  var VMAX = 620, G0 = 400, WINDK = 22, DRAG_FULL = 170, CR = 14, SUB = 1 / 120;
  var LADDER = 8;
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', ink: '#080A12' };
  var SHELLS = {
    normal: { r: 5, R: 30, dmg: 34, kb: 150, wind: 1, prev: 0.5, col: '#eaf4ff' },
    big: { r: 8, R: 50, dmg: 54, kb: 220, wind: 0.65, prev: 0.26, col: COL.gold },
    split: { r: 5.5, R: 30, dmg: 34, kb: 150, wind: 1, prev: 0.5, col: COL.pink },
    bomb: { r: 4, R: 22, dmg: 18, kb: 95, wind: 1, col: COL.pink }
  };
  var TWIST = {
    wind: { name: 'Wind', text: 'Wind pushes every shell. The flag shows which way and how hard.' },
    cover: { name: 'Moving cover', text: 'A floating slab drifts up and down. Time your shot around it.' },
    bounce: { name: 'Bouncy shells', text: 'Every shell bounces once before it bursts. Aim a little short.' },
    wall: { name: 'The wall', text: 'A crystal wall stands in the middle. Lob high, or chip it down.' },
    lowg: { name: 'Low gravity', text: 'Shells float much farther here. Use less power.' },
    shield: { name: 'Shields', text: 'A bubble blocks one hit, then returns two turns later. Split shells pop it.' }
  };
  /* sp / sa: spread of power and angle errors; fl: how far the spread can
     shrink as the rival finds its range (never to zero); sw: wind misread */
  var RIVALS = [
    { name: 'Pebble', col: '#F472B6', hp: 60, sp: 0.12, sa: 7.5, fl: 0.62, sw: 0.5, tw: [], wind: 0 },
    { name: 'Gusto', col: '#A3E635', hp: 70, sp: 0.105, sa: 6.5, fl: 0.56, sw: 0.45, tw: ['wind'], wind: 3 },
    { name: 'Slab', col: '#FFB347', hp: 80, sp: 0.095, sa: 6, fl: 0.52, sw: 0.4, tw: ['cover'], wind: 2 },
    { name: 'Boing', col: '#4D8DFF', hp: 85, sp: 0.09, sa: 5.5, fl: 0.5, sw: 0.4, tw: ['bounce'], wind: 3 },
    { name: 'Bastion', col: '#8B5CF6', hp: 90, sp: 0.085, sa: 5, fl: 0.48, sw: 0.35, tw: ['wall'], wind: 3 },
    { name: 'Moth', col: '#C4B5FD', hp: 95, sp: 0.08, sa: 4.8, fl: 0.46, sw: 0.35, tw: ['lowg'], wind: 3 },
    { name: 'Bubble', col: '#FB7185', hp: 95, sp: 0.078, sa: 4.6, fl: 0.45, sw: 0.32, tw: ['shield'], wind: 4 },
    { name: 'Big Kettle', col: '#FFD166', hp: 130, sp: 0.072, sa: 4.2, fl: 0.42, sw: 0.3, tw: ['cover', 'shield'], wind: 4, champ: true }
  ];
  var ENCORE_TW = ['cover', 'bounce', 'wall', 'lowg', 'shield'];

  var S = null, clock = 0;
  /* tests only: ?debug&fast draws one frame in ten so bots run quicker */
  var FAST = /[?&]debug\b/.test(location.search) && /[?&]fast\b/.test(location.search), frameN = 0;

  /* ---------- helpers ---------- */
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.6; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function gauss(r) { var u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  function isTouch() { return S && S.input ? S.input === 'touch' : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function plays() { return TA.store.get('tinyarcade_plays_mortar-lob', 0) || 0; }
  function wrap(ctx, str, maxW) {
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function font(size, weight) { return (weight || '800') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif'; }

  /* own sounds */
  var snd = {
    fire: function (big) { TA.tone({ f: big ? 120 : 170, f2: 50, d: 0.22, type: 'sine', v: 0.4 }); TA.tone({ noise: true, f: 2200, f2: 300, d: 0.16, v: 0.22 }); },
    whistle: function (d) { TA.tone({ f: 1500, f2: 520, d: C(d, 0.4, 3), type: 'sine', v: 0.035 }); },
    aim: function (k) { TA.tone({ f: 500 + k * 700, d: 0.03, type: 'triangle', v: 0.05 }); },
    shield: function () { TA.tone({ f: 900, f2: 300, d: 0.25, type: 'triangle', v: 0.18 }); TA.tone({ f: 1350, f2: 450, d: 0.2, type: 'sine', v: 0.1, at: 0.04 }); },
    shieldUp: function () { TA.tone({ f: 400, f2: 1200, d: 0.3, type: 'sine', v: 0.1 }); },
    fall: function () { TA.tone({ f: 700, f2: 90, d: 0.9, type: 'triangle', v: 0.18 }); },
    duel: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.3, type: 'triangle', v: 0.13, at: i * 0.1 }); }); },
    champ: function () { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.32, type: 'square', v: 0.1, at: i * 0.11 }); TA.tone({ f: TA.note(s, 196), d: 0.32, type: 'triangle', v: 0.1, at: i * 0.11 }); }); },
    wind: function (w) { if (w) TA.tone({ noise: true, f: 300 + Math.abs(w) * 160, f2: 900, d: 0.35, v: 0.05 + Math.abs(w) * 0.012 }); },
    callout: function () { TA.tone({ f: 660, d: 0.09, type: 'triangle', v: 0.15 }); TA.tone({ f: 990, d: 0.14, type: 'triangle', v: 0.13, at: 0.09 }); }
  };

  /* ---------- run and duels ---------- */
  function newRun(g) {
    var keepInput = S ? S.input : null;
    S = {
      duel: 0, attempt: 0, lives: 3, score0: 0,
      seed: Math.floor(g.rng() * 1e9), arng: TA.rng(Math.floor(g.rng() * 1e9) + 5),
      phase: 'card', phaseT: 0, card: null, time: 0, acc: 0,
      ground: new Float32Array(W), hard: new Uint8Array(W), terrDirty: true,
      P: null, R: null, shells: [], craters: [], wind: 0, windShow: 0, flagPh: 0,
      turn: 'P', shotsP: 0, shotsR: 0, rounds: 0, ammo: { big: 2, split: 2 }, rAmmo: { big: 2, split: 2 },
      sel: 'normal', aim: { ang: 45, pow: 0.6 }, lastAim: null, ghost: null, ghostHit: null, drag: null,
      cover: null, tw: {}, rv: null, seen: {}, callout: null, plan: null, statusT: 0,
      direct: 0, won: 0, longest: 0, lastLoss: '', input: keepInput, keyHold: 0, tickAcc: 0, deadT: 0,
      tutor: g.mode !== 'daily' && plays() <= 3, shotsEver: 0, banner: null
    };
    g.stat('lives', S.lives);
    startDuel(g);
  }

  function rivalDef(n) {
    if (n < LADDER) return RIVALS[n];
    var e = n - LADDER + 1, r = TA.rng(S.seed + n * 131), base = RIVALS[1 + Math.floor(r() * 6)];
    var a = ENCORE_TW[Math.floor(r() * ENCORE_TW.length)], b;
    do { b = ENCORE_TW[Math.floor(r() * ENCORE_TW.length)]; } while (b === a || (a === 'wall' && b === 'cover') || (a === 'cover' && b === 'wall'));
    var k = Math.max(0.8, 1 - 0.03 * e), ch = RIVALS[7];
    return { name: base.name + ' ' + ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][Math.min(7, e - 1)], col: base.col, hp: Math.min(200, 120 + e * 8),
      sp: ch.sp * k, sa: ch.sa * k, fl: ch.fl, sw: ch.sw * k, tw: [a, b], wind: 4, encore: e };
  }

  function startDuel(g) {
    var def = rivalDef(S.duel);
    S.rv = def;
    S.tw = { wind: def.wind > 0 };
    def.tw.forEach(function (t) { S.tw[t] = true; });
    var r = TA.rng(S.seed + S.duel * 1013 + S.attempt * 71);
    S.wrng = TA.rng(S.seed + S.duel * 1013 + S.attempt * 71 + 999);
    genTerrain(r);
    var px = S.px, rx = S.rx;
    S.P = critter(px, 1, COL.cyan, 'You', 100);
    S.R = critter(rx, -1, def.col, def.name, def.hp);
    S.R.champ = !!def.champ; S.R.encore = def.encore || 0;
    if (S.tw.shield) { S.R.shield = 1; S.R.shieldT = 0; }
    S.cover = S.tw.cover ? { x: 240 + (r() - 0.5) * 50, w: 84, h: 15, y0: 262, amp: 56, sp: 1.25 + r() * 0.35, ph: r() * TAU } : null;
    S.shells.length = 0; S.craters.length = 0;
    S.shotsP = 0; S.shotsR = 0; S.rounds = 0;
    S.ammo = { big: 2, split: 2 }; S.rAmmo = { big: 2, split: 2 };
    S.sel = 'normal'; S.ghost = null; S.ghostHit = null; S.lastAim = null; S.drag = null;
    S.aim = { ang: 48, pow: 0.6 };
    S.time = 0; S.acc = 0; S.callout = null;
    var news = [];
    if (!S.seen.wind && S.tw.wind && S.duel < LADDER) news.push('wind');
    def.tw.forEach(function (t) { if (!S.seen[t]) news.push(t); });
    S.card = { kind: 'intro', news: news, dur: S.duel === 0 && S.attempt === 0 ? 3.6 : 3.0 };
    S.phase = 'card'; S.phaseT = 0;
    g.stat('lvl', S.duel < LADDER ? (S.duel + 1) + '/' + LADDER : 'E' + (S.duel - LADDER + 1));
    bgDirty = true;
  }

  function critter(x, side, col, name, hp) {
    var c = { x: x, y: 0, vx: 0, vy: 0, side: side, col: col, name: name, hp: hp, max: hp, ang: 45, angShow: 45, recoil: 0, hurt: 0, blink: 1 + Math.random() * 2, fall: false, out: false, ko: false, bob: Math.random() * 6, shield: 0, shieldT: 0, shownHp: hp };
    c.y = standY(x);
    return c;
  }

  /* ---------- terrain ---------- */
  function genTerrain(r) {
    var gr = S.ground, hd = S.hard, i;
    S.px = 68 + r() * 30; S.rx = W - 68 - r() * 30;
    var base = 470 + r() * 14, a1 = r() * TAU, a2 = r() * TAU, a3 = r() * TAU;
    var hx = 240 + (r() - 0.5) * 80, hh = 60 + r() * 95 + Math.min(30, S.duel * 4), hw = 62 + r() * 40;
    var b2x = 150 + r() * 40, b2h = r() * 40, b3x = 290 + r() * 40, b3h = r() * 40;
    var pY = base - 10 - r() * 36, rY = base - 10 - r() * 36;
    var wallTop = 248 + r() * 22;
    for (i = 0; i < W; i++) {
      var y = base + 13 * Math.sin(i * 0.021 + a1) + 8 * Math.sin(i * 0.047 + a2) + 3.5 * Math.sin(i * 0.12 + a3);
      y -= hh * Math.exp(-Math.pow((i - hx) / hw, 2));
      y -= b2h * Math.exp(-Math.pow((i - b2x) / 30, 2)) + b3h * Math.exp(-Math.pow((i - b3x) / 30, 2));
      var wp = smooth(1 - Math.abs(i - S.px) / 34), wr = smooth(1 - Math.abs(i - S.rx) / 34);
      y = y * (1 - wp) + (pY + 2 * Math.sin(i * 0.2)) * wp;
      y = y * (1 - wr) + (rY + 2 * Math.sin(i * 0.2 + 1)) * wr;
      hd[i] = 0;
      if (S.tw.wall && Math.abs(i - 240) < 13) { y = Math.min(y, wallTop + Math.abs(i - 240) * 0.8); hd[i] = 1; }
      gr[i] = C(y, 230, FLOOR - 36);
      if (i < VOIDW || i >= W - VOIDW) gr[i] = 9999;
    }
    S.terrDirty = true;
  }
  function smooth(t) { t = C(t, 0, 1); return t * t * (3 - 2 * t); }
  function groundAt(x) { var i = Math.floor(x); if (i < 0 || i >= W) return 9999; return S.ground[i]; }
  function standY(x) {
    var m = 9999;
    for (var i = Math.round(x - 5); i <= Math.round(x + 5); i++) { if (i >= 0 && i < W) m = Math.min(m, S.ground[i]); }
    return m;
  }
  function carve(x, y, R) {
    var hit = false;
    for (var i = Math.floor(x - R); i <= Math.ceil(x + R); i++) {
      if (i < VOIDW || i >= W - VOIDW) continue;
      var rr = S.hard[i] ? R * 0.5 : R, dx = i - x;
      if (Math.abs(dx) > rr) continue;
      var bottom = y + Math.sqrt(rr * rr - dx * dx);
      if (bottom > S.ground[i]) { S.ground[i] = Math.min(FLOOR, bottom); hit = true; }
    }
    if (hit) S.terrDirty = true;
  }

  /* ---------- physics (shared by the real flight, the preview and the rival's aim) ---------- */
  function grav() { return S.tw.lowg ? G0 * 0.56 : G0; }
  function coverAt(t) {
    var c = S.cover; if (!c) return null;
    return { x: c.x - c.w / 2, y: c.y0 + Math.sin(t * c.sp + c.ph) * c.amp - c.h / 2, w: c.w, h: c.h };
  }
  function makeShell(c, ang, pow, kind) {
    var a = ang * DEG, v = VMAX * C(pow, 0.05, 1), sp = SHELLS[kind];
    return { x: c.x + c.side * Math.cos(a) * 21, y: c.y - 13 - Math.sin(a) * 21, vx: c.side * Math.cos(a) * v, vy: -Math.sin(a) * v,
      kind: kind, r: sp.r, owner: c, age: 0, bounces: S.tw.bounce ? 1 : 0, trail: [], apex: 9999, x0: c.x, split: kind === 'split' };
  }
  /* one fixed step; returns null or a hit {type, who} */
  function advance(b, wind, t) {
    var sp = SHELLS[b.kind];
    b.vx += wind * WINDK * sp.wind * (S.tw.lowg ? 0.7 : 1) * SUB;
    b.vy += grav() * SUB;
    b.x += b.vx * SUB; b.y += b.vy * SUB; b.age += SUB;
    if (b.y < b.apex) b.apex = b.y;
    if (b.x < -80 || b.x > W + 80 || b.y > H + 10) return { type: 'out' };
    var cs = [S.P, S.R];
    for (var k = 0; k < 2; k++) {
      var c = cs[k];
      if (c.ko || c.out || (c === b.owner && b.age < 0.3)) continue;
      var dx = b.x - c.x, dy = b.y - (c.y - 14), d = Math.hypot(dx, dy);
      if (c.shield > 0 && d < 27 + b.r) return { type: 'shield', who: c };
      if (d < CR + b.r) return { type: 'critter', who: c };
    }
    var cv = coverAt(t);
    if (cv && b.x > cv.x - b.r && b.x < cv.x + cv.w + b.r && b.y > cv.y - b.r && b.y < cv.y + cv.h + b.r) return { type: 'cover' };
    var gy = groundAt(b.x);
    if (b.y >= gy) {
      if (b.bounces > 0) {
        var i = Math.floor(b.x), s = (groundAt(i + 3) - groundAt(i - 3)) / 6;
        if (!isFinite(s) || Math.abs(s) > 50) s = 0;
        var nl = Math.hypot(s, 1), nx = s / nl, ny = -1 / nl, dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * 0.62; b.vy = (b.vy - 2 * dot * ny) * 0.62;
        b.y = gy - 1; b.bounces--; b.bounced = true;
        return { type: 'bounce' };
      }
      return { type: 'ground' };
    }
    return null;
  }
  /* simulate a whole shot without changing anything */
  function simShot(c, ang, pow, kind, wind, t0) {
    var b = makeShell(c, ang, pow, kind === 'split' ? 'normal' : kind), t = t0 == null ? S.time : t0, end = 6, h;
    for (var k = 0; k < end / SUB; k++) {
      h = advance(b, wind, t); t += SUB;
      if (h && h.type !== 'bounce') return { x: b.x, y: b.y, type: h.type, who: h.who, t: b.age, apex: b.apex };
    }
    return { x: b.x, y: b.y, type: 'time', t: b.age, apex: b.apex };
  }
  /* best angle/power for a shooter to hit a target, by search */
  function solve(c, target, wind, kind, t0) {
    var best = null;
    for (var ang = 14; ang <= 88; ang += 3) {
      var lo = 0.12, hi = 1, res = null;
      for (var k = 0; k < 10; k++) {
        var mid = (lo + hi) / 2;
        res = simShot(c, ang, mid, kind, wind, t0);
        var e = res.who === target ? 0 : (res.x - target.x) * c.side;
        if (res.type === 'shield' && res.who === target) e = 0;
        if (res.who === c) e = -999;
        if (e < 0) lo = mid; else hi = mid;
      }
      var pw = (lo + hi) / 2;
      res = simShot(c, ang, pw, kind, wind, t0);
      var d = res.who === target ? 0 : Math.hypot(res.x - target.x, res.y - (target.y - 14));
      if (!best || d < best.d - 2 || (Math.abs(d - best.d) <= 2 && Math.abs(ang - 50) < Math.abs(best.ang - 50))) best = { ang: ang, pow: pw, d: d };
    }
    return best;
  }

  /* ---------- turns ---------- */
  function nextWind() {
    if (!S.tw.wind) return 0;
    var m = S.rv.wind;
    return Math.round((S.wrng() * 2 - 1) * (m + 0.49));
  }
  function newTurn(g, who) {
    S.turn = who;
    var w = nextWind();
    if (w !== S.wind) snd.wind(w);
    S.wind = w;
    if (who === 'P') {
      S.phase = 'aim'; S.phaseT = 0;
      if (!S.ammo[S.sel] && S.sel !== 'normal') S.sel = 'normal';
      if (S.R.shield === 0 && S.tw.shield && S.R.shieldT <= 0 && !S.R.ko) { /* handled at rival turn */ }
      maybeCallout(g);
    } else {
      S.phase = 'rivalAim'; S.phaseT = 0;
      var R = S.R;
      if (S.tw.shield && R.shield === 0) { R.shieldT--; if (R.shieldT <= 0) { R.shield = 1; snd.shieldUp(); g.fx.ring(R.x, R.y - 12, R.col, 34, 0.5); } }
      planRival(g);
    }
  }
  function planRival(g) {
    var R = S.R, P = S.P, d = S.rv, r = S.arng;
    var kind = 'normal';
    if (S.shotsR >= 1 && S.rAmmo.big > 0 && r() < 0.28) kind = 'big';
    else if (S.shotsR >= 1 && S.rAmmo.split > 0 && r() < 0.18) kind = 'split';
    var west = S.wind + gauss(r) * d.sw * Math.max(1, Math.abs(S.wind)) * 0.6;
    var wait = 0.9 + r() * 0.5;
    var best = solve(R, P, west, kind, S.time + wait + 0.6);
    var sc = Math.max(d.fl, 1.55 * Math.pow(0.76, S.shotsR));
    var ang = C(best.ang + gauss(r) * d.sa * sc, 12, 85), pow = C(best.pow + gauss(r) * d.sp * sc, 0.1, 1);
    S.plan = { ang: ang, pow: pow, kind: kind, wait: wait };
  }
  function maybeCallout(g) {
    if (S.callout) return;
    var order = ['wind', 'cover', 'bounce', 'wall', 'lowg', 'shield'];
    for (var i = 0; i < order.length; i++) {
      var t = order[i];
      if (S.tw[t] && !S.seen[t] && (t !== 'wind' || S.duel < LADDER)) {
        S.seen[t] = true; S.callout = { kind: t, t: 0, dur: 4.6 }; snd.callout(); return;
      }
    }
  }

  function fire(g, c, ang, pow, kind) {
    var b = makeShell(c, ang, pow, kind);
    S.shells.push(b);
    c.recoil = 1; c.ang = ang;
    snd.fire(kind === 'big');
    var est = simShot(c, ang, pow, kind, S.wind);
    snd.whistle(est.t);
    g.fx.spray(b.x, b.y, '#ffe9b8', 10, Math.atan2(b.vy, b.vx), 0.6, 160, 0);
    g.fx.burst(b.x, b.y, hexA(c.col, 0.9), 6, 90, 2.5, 0.3);
    g.fx.shake(2, 0.1);
    if (c === S.P) {
      S.shotsP++; S.shotsEver++;
      if (kind !== 'normal') S.ammo[kind]--;
      S.lastAim = { ang: ang, pow: pow }; S.ghostPts = []; S.ghostHit = null;
      if (S.sel !== 'normal' && !S.ammo[S.sel]) S.sel = 'normal';
    } else {
      S.shotsR++;
      if (kind !== 'normal') S.rAmmo[kind]--;
    }
    S.phase = 'fly'; S.phaseT = 0;
    S.drag = null;
    if (c === S.P) S.callout = null;
  }

  function explode(g, b, x, y, kind, hit) {
    var sp = SHELLS[kind], owner = b.owner, P = S.P, R = S.R;
    if (hit && hit.type === 'shield') {
      var who = hit.who;
      who.shield = 0; who.shieldT = 2;
      snd.shield(); g.fx.ring(who.x, who.y - 12, '#bfe9ff', 40, 0.45); g.fx.burst(x, y, '#bfe9ff', 22, 260, 3, 0.5); g.fx.shake(4, 0.2);
      g.fx.text(who.x, who.y - 54, 'SHIELD POP', '#bfe9ff', 16);
      if (owner === P) award(g, 40, null);
      return;
    }
    if (hit && hit.type !== 'cover') carve(x, y, sp.R);
    S.craters.push({ x: x, y: y, R: sp.R * (kind === 'big' ? 1 : 0.9), life: 1.4 });
    if (S.craters.length > 12) S.craters.shift();
    g.sfx('boom');
    g.fx.burst(x, y, sp.col, kind === 'big' ? 34 : 22, kind === 'big' ? 360 : 260, 3.4, 0.6);
    g.fx.burst(x, y, '#ffb35c', 14, 180, 4, 0.45);
    g.fx.ring(x, y, sp.col, sp.R * 1.3, 0.4);
    g.fx.spray(x, y, '#5b6fb8', kind === 'big' ? 22 : 14, -Math.PI / 2, 2.4, 300, 700);
    g.fx.shake(kind === 'big' ? 9 : kind === 'bomb' ? 3.5 : 6, 0.28);
    if (kind === 'big') g.fx.flash('#ffd166', 0.15);
    var total = 0, direct = hit && hit.type === 'critter';
    [P, R].forEach(function (c) {
      if (c.ko || c.out) return;
      var dx = c.x - x, dy = (c.y - 14) - y, d = Math.hypot(dx, dy), reach = sp.R + CR;
      var isDirect = direct && hit.who === c;
      if (d >= reach && !isDirect) return;
      if (c.shield > 0) {
        c.shield = 0; c.shieldT = 2; snd.shield(); g.fx.ring(c.x, c.y - 12, '#bfe9ff', 40, 0.45);
        g.fx.text(c.x, c.y - 54, 'SHIELD POP', '#bfe9ff', 16);
        if (owner === P && c === R) award(g, 40, null);
        return;
      }
      var f = isDirect ? 1 : C(1 - d / reach, 0, 1);
      var dmg = Math.round(sp.dmg * (isDirect ? 1.15 : 0.25 + 0.75 * f));
      c.hp = Math.max(0, c.hp - dmg); c.hurt = 1;
      var dir = Math.abs(dx) < 3 ? (c.x >= owner.x ? 1 : -1) : (dx > 0 ? 1 : -1);
      if (c === owner && Math.abs(dx) < 3) dir = -c.side;
      c.vx += dir * sp.kb * (0.35 + 0.65 * f);
      c.vy = -60 * f;
      g.fx.text(c.x, c.y - 58, '-' + dmg, c === P ? '#ff6b8b' : '#ffffff', 20);
      g.fx.burst(c.x, c.y - 12, c.col, 14, 220, 3, 0.5);
      g.sfx(c === P ? 'hurt' : 'hit'); g.buzz(c === P ? 40 : 20);
      if (c === R && owner === P) total += dmg;
      if (c === P && owner === R) S.lastHitKind = kind;
    });
    if (total > 0) {
      var pts = total * 3, lines = [];
      if (direct && hit.who === R) { pts += 60; lines.push('DIRECT HIT +60'); S.direct++; g.fx.hitstop(0.08); }
      var dist = Math.abs(x - b.x0);
      if (dist > S.longest) S.longest = Math.round(dist);
      if (b.apex < 0) { pts += 100; lines.push('MOON SHOT +100'); }
      if (dist > 330) { pts += 50; lines.push('LONG SHOT +50'); }
      award(g, pts, lines);
    }
  }
  function award(g, pts, lines) {
    g.addScore(pts);
    if (lines && lines.length) S.banner = { lines: lines, t: 1.6 };
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt; S.phaseT += dt;
    S.windShow += (S.wind - S.windShow) * Math.min(1, dt * 5);
    S.flagPh += dt * (3 + Math.abs(S.windShow) * 1.6);
    if (S.callout) { S.callout.t += dt; if (S.callout.t > S.callout.dur) S.callout = null; }
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    for (var i = S.craters.length - 1; i >= 0; i--) { S.craters[i].life -= dt; if (S.craters[i].life <= 0) S.craters.splice(i, 1); }
    animCritter(S.P, dt); animCritter(S.R, dt);
    if (S.phase !== 'fly') S.time += dt;

    if (S.phase === 'card') {
      if (S.card.kind === 'intro' && S.phaseT > S.card.dur) { S.card = null; newTurn(g, 'P'); }
      else if (S.card && S.card.kind !== 'intro' && S.phaseT > S.card.dur) cardDone(g);
      if (S.card && S.card.kind === 'champ' && Math.random() < dt * 6) fireworks(g);
      return;
    }
    if (S.phase === 'aim') { keyAim(g, dt); return; }
    if (S.phase === 'rivalAim') {
      var R = S.R, pl = S.plan, k = C((S.phaseT - 0.25) / 0.8, 0, 1);
      var target = TA.lerp(R.ang, pl.ang, TA.ease(k));
      if (Math.floor(R.angShow / 4) !== Math.floor(target / 4) && k < 1) snd.aim(0.3);
      R.angShow = target;
      if (S.phaseT > pl.wait + 0.6) fire(g, R, pl.ang, pl.pow, pl.kind);
      return;
    }
    if (S.phase === 'fly') { flyStep(g, dt); return; }
    if (S.phase === 'settle') { settle(g, dt); return; }
    if (S.phase === 'dead') {
      S.deadT += dt;
      settleCritter(S.P, dt); settleCritter(S.R, dt);
      if (S.deadT > 1.3 && !S.overSent) { S.overSent = true; endRun(g); }
    }
  }

  function flyStep(g, dt) {
    S.acc += Math.min(dt, 0.05);
    while (S.acc >= SUB && S.shells.length) {
      S.acc -= SUB; S.time += SUB;
      for (var i = S.shells.length - 1; i >= 0; i--) {
        var b = S.shells[i], h = advance(b, S.wind, S.time);
        if (b.owner === S.P && S.ghostPts && (Math.round(b.age / SUB) % 5 === 0)) S.ghostPts.push(b.x, b.y);
        if (b.split && b.vy >= 0 && b.age > 0.2) {
          b.split = false;
          S.shells.splice(i, 1);
          [-62, 0, 62].forEach(function (dv) {
            var nb = { x: b.x, y: b.y, vx: b.vx + dv, vy: b.vy - 10, kind: 'bomb', r: 4, owner: b.owner, age: b.age, bounces: b.bounces, trail: [], apex: b.apex, x0: b.x0 };
            S.shells.push(nb);
          });
          g.sfx('pop', 3); g.fx.burst(b.x, b.y, COL.pink, 12, 160, 2.5, 0.35); g.fx.ring(b.x, b.y, COL.pink, 22, 0.25);
          break;
        }
        if (!h) continue;
        if (h.type === 'bounce') { g.sfx('spring'); g.fx.burst(b.x, b.y, '#9fd8ff', 8, 120, 2.5, 0.3); continue; }
        S.shells.splice(i, 1);
        if (b.owner === S.P && !S.ghostHit) S.ghostHit = { x: b.x, y: b.y };
        if (h.type === 'out') { g.sfx('miss'); if (b.y > H) g.fx.text(C(b.x, 30, W - 30), H - 90, 'Lost in the dark', '#9aa3c7', 13); continue; }
        explode(g, b, b.x, b.y, b.kind, h);
      }
    }
    for (var j = 0; j < S.shells.length; j++) {
      var s = S.shells[j]; s.trail.push(s.x, s.y); if (s.trail.length > 28) s.trail.splice(0, 2);
    }
    if (!S.shells.length) { if (S.ghostPts && S.turn === 'P') S.ghost = S.ghostPts; S.phase = 'settle'; S.phaseT = 0; }
  }

  function settleCritter(c, dt) {
    if (c.ko && !c.out) { c.vx = 0; }
    c.x += c.vx * dt;
    c.vx *= Math.exp(-5 * dt);
    if (Math.abs(c.vx) < 2) c.vx = 0;
    if (!c.out && (c.x < EDGE || c.x > W - EDGE)) {
      c.out = true; c.vx *= 0.4; c.vy = Math.min(c.vy, -80); snd.fall();
    }
    if (c.out) { c.vy += G0 * dt; c.y += c.vy * dt; return; }
    var gy = standY(c.x);
    /* slide down a steep crater wall */
    var l = groundAt(c.x - 7), r = groundAt(c.x + 7);
    if (Math.abs(c.y - gy) < 1 && isFinite(l) && isFinite(r) && Math.abs(l - r) > 16 && l < 9000 && r < 9000) c.x += (l > r ? -1 : 1) * 46 * dt;
    if (c.y < gy - 0.5 || c.vy < 0) {
      c.vy += G0 * dt; c.y += c.vy * dt;
      if (c.y >= gy) { if (c.vy > 120) { TA.sfx('land'); } c.y = gy; c.vy = 0; }
    } else { c.y = gy; c.vy = 0; }
  }
  function stable(c) { return c.out ? c.y > H + 40 : Math.abs(c.vx) < 3 && Math.abs(c.vy) < 1 && Math.abs(c.y - standY(c.x)) < 1; }

  function settle(g, dt) {
    settleCritter(S.P, dt); settleCritter(S.R, dt);
    var done = (stable(S.P) && stable(S.R) && S.phaseT > 0.35) || S.phaseT > 2.4;
    if (!done) return;
    var P = S.P, R = S.R;
    if (R.out || R.hp <= 0) {
      if (P.out || P.hp <= 0) { P.out = false; P.hp = Math.max(1, P.hp); if (P.y > H) { P.x = S.px; P.y = standY(P.x); P.vy = 0; } g.fx.text(P.x, P.y - 60, 'PHEW!', COL.gold, 18); }
      duelWon(g, R.out);
      return;
    }
    if (P.out || P.hp <= 0) { duelLost(g, P.out); return; }
    if (S.turn === 'P') newTurn(g, 'R'); else { S.rounds++; newTurn(g, 'P'); }
  }

  function duelWon(g, ringOut) {
    var R = S.R, P = S.P, lines = [], n = S.duel;
    R.ko = true;
    if (!R.out) { g.fx.burst(R.x, R.y - 12, R.col, 40, 340, 4, 0.8); g.fx.ring(R.x, R.y - 12, R.col, 70, 0.6); }
    g.fx.shake(8, 0.4);
    var base = 150 + 50 * Math.min(n + 1, 12);
    lines.push(['Duel won', base]);
    if (ringOut) lines.push(['Knocked off the ledge', 250]);
    if (S.shotsP <= 3) lines.push(['Quick win (' + S.shotsP + ' shots)', 300]);
    else if (S.shotsP <= 5) lines.push(['Quick win (' + S.shotsP + ' shots)', 150]);
    if (P.hp > 0) lines.push(['Health left', P.hp * 2]);
    var saved = S.ammo.big + S.ammo.split;
    if (saved) lines.push(['Saved shells x' + saved, saved * 100]);
    var sum = 0; lines.forEach(function (l) { sum += l[1]; });
    g.addScore(sum);
    S.won++;
    var champ = n === LADDER - 1;
    S.card = { kind: champ ? 'champ' : 'won', lines: lines, sum: sum, dur: champ ? 5.5 : 3.6, ringOut: ringOut };
    S.phase = 'card'; S.phaseT = 0;
    if (champ) { snd.champ(); g.fx.flash('#ffd166', 0.3); } else snd.duel();
  }
  function duelLost(g, ringOut) {
    var P = S.P;
    P.ko = true;
    if (!P.out) { g.fx.burst(P.x, P.y - 12, P.col, 36, 300, 4, 0.8); }
    g.fx.shake(9, 0.45); g.sfx('hurt');
    S.lives--; g.stat('lives', S.lives);
    S.lastLoss = ringOut ? 'ledge' : (S.lastHitKind || 'normal');
    if (S.lives <= 0) { S.phase = 'dead'; S.deadT = 0; return; }
    S.card = { kind: 'lost', dur: 3.4, ringOut: ringOut };
    S.phase = 'card'; S.phaseT = 0;
    g.sfx('lose');
  }
  function cardDone(g) {
    var k = S.card.kind;
    S.card = null;
    if (k === 'lost') { S.attempt++; startDuel(g); return; }
    S.duel++; S.attempt = 0; startDuel(g);
  }
  function fireworks(g) {
    var x = 60 + Math.random() * (W - 120), y = 120 + Math.random() * 160, c = [COL.gold, COL.pink, COL.cyan, COL.green, COL.violet][Math.floor(Math.random() * 5)];
    g.fx.burst(x, y, c, 26, 240, 3, 0.9); g.fx.ring(x, y, c, 50, 0.5); g.sfx('pop', Math.floor(Math.random() * 8));
  }
  function endRun(g) {
    var where = S.duel < LADDER ? 'duel ' + (S.duel + 1) + ' of ' + LADDER + ' (' + S.rv.name + ')' : 'Encore ' + (S.duel - LADDER + 1);
    var msg = S.duel >= LADDER ? 'You beat the champion and reached ' + where + '.' : 'Reached ' + where + '.';
    var tips = {
      ledge: 'Tip: a blast pushes you away from it. Keep the rival from landing shells on your inner side.',
      big: 'Tip: rivals save their big shells for later turns. Finish them fast.',
      normal: S.tw.wind ? 'Tip: lean into the wind. A strong wind needs a lot of correction.' : 'Tip: the faint line shows your last shot. Adjust from it a little at a time.',
      split: 'Tip: split shells spread wide. A direct hit beats three small ones.',
      bomb: 'Tip: split shells spread wide. A direct hit beats three small ones.'
    };
    var gap = g.best - g.score;
    if (g.score > g.best) msg += ' New best!';
    else if (g.best > 0 && gap <= Math.max(1, g.best * 0.15)) msg += ' So close: ' + gap + ' short of your best.';
    else if (tips[S.lastLoss]) msg += ' ' + tips[S.lastLoss];
    g.over({ title: S.duel >= LADDER ? 'Champion run!' : 'Off the hill', message: msg,
      stats: [['Duels won', S.won], ['Direct hits', S.direct], ['Longest hit', S.longest + ' m']], delay: 300 });
  }

  function animCritter(c, dt) {
    c.recoil = Math.max(0, c.recoil - dt * 3.5);
    c.hurt = Math.max(0, c.hurt - dt * 2.2);
    c.blink -= dt; if (c.blink < -0.12) c.blink = 1.5 + Math.random() * 2.5;
    c.bob += dt;
    c.shownHp += (c.hp - c.shownHp) * Math.min(1, dt * 4);
    if (c === S.P && S.phase === 'aim') c.angShow += (S.aim.ang - c.angShow) * Math.min(1, dt * 18);
    else if (c === S.P) c.angShow += (c.ang - c.angShow) * Math.min(1, dt * 10);
  }

  /* ---------- aiming input ---------- */
  function setAim(g, ang, pow) {
    ang = C(ang, 3, 89); pow = C(pow, 0, 1);
    var oa = Math.round(S.aim.ang / 3), op = Math.round(S.aim.pow * 30);
    S.aim.ang = ang; S.aim.pow = pow;
    if ((oa !== Math.round(ang / 3) || op !== Math.round(pow * 30)) && clock - (S.tickAt || 0) > 0.045) { S.tickAt = clock; snd.aim(pow); }
  }
  function keyAim(g, dt) {
    var k = g.keys, da = 0, dp = 0;
    if (k.ArrowLeft || k.KeyA) da += 1; if (k.ArrowRight || k.KeyD) da -= 1;
    if (k.ArrowUp || k.KeyW) dp += 1; if (k.ArrowDown || k.KeyS) dp -= 1;
    if (da || dp) {
      S.keyHold += dt;
      if (S.keyHold > 0.28) setAim(g, S.aim.ang + da * 26 * dt, S.aim.pow + dp * 0.3 * dt);
    } else S.keyHold = 0;
  }
  function btnRects() {
    var w = (W - 32) / 3, out = [];
    ['normal', 'big', 'split'].forEach(function (id, i) { out.push({ id: id, x: 10 + i * (w + 6), y: PANEL_Y + 4, w: w, h: 60 }); });
    return out;
  }
  function btnAt(x, y) {
    var bs = btnRects();
    for (var i = 0; i < bs.length; i++) { var b = bs[i]; if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 8 && y <= b.y + b.h + 6) return b.id; }
    return null;
  }
  function pick(g, id) {
    if (id !== 'normal' && !S.ammo[id]) { g.sfx('miss'); g.fx.text(W / 2, PANEL_Y - 14, 'No ' + id + ' shells left this duel', '#ff9fb0', 13); return; }
    if (S.sel === id) return;
    S.sel = id; g.sfx('click');
  }
  function playerFire(g) {
    if (S.phase !== 'aim') return;
    if (S.aim.pow < 0.08) { g.fx.text(S.P.x + 40, S.P.y - 70, 'Pull back farther', '#c9d6ff', 14); g.sfx('miss'); return; }
    fire(g, S.P, S.aim.ang, S.aim.pow, S.sel);
  }

  /* ---------- background ---------- */
  var bgCan = null, bgDirty = true, terrCan = null, stars = null;
  function buildBg() {
    if (!bgCan) { bgCan = document.createElement('canvas'); bgCan.width = W; bgCan.height = H; }
    var x = bgCan.getContext('2d'), r = TA.rng(77 + (S ? S.duel * 5 : 0)), tint = S && S.rv ? S.rv.col : COL.violet;
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#05060d'); gr.addColorStop(0.45, '#0c1024'); gr.addColorStop(0.8, '#161a3a'); gr.addColorStop(1, '#111522');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    var neb = x.createRadialGradient(330, 220, 0, 330, 220, 260);
    neb.addColorStop(0, hexA(tint, 0.1)); neb.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = neb; x.fillRect(0, 0, W, H);
    var neb2 = x.createRadialGradient(90, 300, 0, 90, 300, 220);
    neb2.addColorStop(0, 'rgba(77,141,255,0.08)'); neb2.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = neb2; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
    /* moon */
    var mx = 66 + r() * 52, my = 112 + r() * 30;
    var mg = x.createRadialGradient(mx, my, 0, mx, my, 90);
    mg.addColorStop(0, 'rgba(255,233,180,0.22)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = mg; x.beginPath(); x.arc(mx, my, 90, 0, TAU); x.fill();
    x.fillStyle = '#f6edd2'; x.beginPath(); x.arc(mx, my, 24, 0, TAU); x.fill();
    x.fillStyle = 'rgba(180,170,150,0.35)';
    [[-8, -5, 5], [7, 6, 4], [4, -10, 3], [-5, 9, 3]].forEach(function (k) { x.beginPath(); x.arc(mx + k[0], my + k[1], k[2], 0, TAU); x.fill(); });
    /* two far hill layers */
    [[370, '#141a3c', 0.012, 46, '#2b3a7a'], [420, '#10152f', 0.019, 34, '#3a2f6e']].forEach(function (L, li) {
      x.beginPath(); x.moveTo(0, H);
      var a = r() * TAU, b = r() * TAU;
      for (var i = 0; i <= W; i += 6) x.lineTo(i, L[0] + Math.sin(i * L[2] + a) * L[3] + Math.sin(i * L[2] * 2.7 + b) * L[3] * 0.35);
      x.lineTo(W, H); x.closePath();
      x.fillStyle = L[1]; x.fill();
      x.strokeStyle = L[4]; x.globalAlpha = 0.6; x.lineWidth = 1.5; x.stroke(); x.globalAlpha = 1;
      if (li === 0) {
        /* little lit windows of a far village */
        for (var k = 0; k < 7; k++) {
          var wx = 30 + r() * (W - 60), wy = L[0] + Math.sin(wx * L[2] + a) * L[3] + 8 + r() * 10;
          x.fillStyle = 'rgba(255,209,102,0.55)'; x.fillRect(wx, wy, 2, 2);
        }
      }
    });
    stars = [];
    for (var s = 0; s < 70; s++) stars.push({ x: r() * W, y: r() * 380, s: 0.5 + r() * 1.3, p: r() * TAU, c: r() < 0.15 ? COL.cyan : r() < 0.1 ? COL.pink : '#ffffff' });
    bgDirty = false;
  }
  function buildTerrain() {
    if (!terrCan) { terrCan = document.createElement('canvas'); terrCan.width = W; terrCan.height = H; }
    var x = terrCan.getContext('2d'), gr = S.ground, i;
    x.clearRect(0, 0, W, H);
    function path(off) {
      x.beginPath(); x.moveTo(VOIDW, H);
      for (i = VOIDW; i < W - VOIDW; i += 2) x.lineTo(i, gr[i] + off);
      x.lineTo(W - VOIDW - 1, gr[W - VOIDW - 1] + off); x.lineTo(W - VOIDW - 1, H); x.closePath();
    }
    path(0);
    var fill = x.createLinearGradient(0, 260, 0, H);
    fill.addColorStop(0, '#232a5c'); fill.addColorStop(0.35, '#181d42'); fill.addColorStop(1, '#0b0e20');
    x.fillStyle = fill; x.fill();
    /* strata */
    x.save(); path(0); x.clip();
    [[30, 'rgba(139,92,246,0.11)'], [70, 'rgba(77,141,255,0.08)']].forEach(function (s) {
      x.beginPath();
      for (i = VOIDW; i < W - VOIDW; i += 3) { var y = Math.max(gr[i], 300) + s[0] + Math.sin(i * 0.05 + s[0]) * 5; if (i === VOIDW) x.moveTo(i, y); else x.lineTo(i, y); }
      x.strokeStyle = s[1]; x.lineWidth = 1.5; x.setLineDash([10, 7]); x.stroke(); x.setLineDash([]);
    });
    /* pebbles */
    var rr = TA.rng(S.duel * 31 + 7);
    for (var k = 0; k < 40; k++) {
      var px = VOIDW + rr() * (W - VOIDW * 2), py = gr[Math.floor(px)] + 10 + rr() * 90;
      x.fillStyle = 'rgba(160,180,255,' + (0.05 + rr() * 0.08) + ')'; x.beginPath(); x.arc(px, py, 1 + rr() * 2.5, 0, TAU); x.fill();
    }
    x.restore();
    /* glowing grass edge */
    x.beginPath();
    for (i = VOIDW; i < W - VOIDW; i += 2) { if (i === VOIDW) x.moveTo(i, gr[i]); else x.lineTo(i, gr[i]); }
    x.strokeStyle = 'rgba(163,230,53,0.25)'; x.lineWidth = 7; x.lineJoin = 'round'; x.stroke();
    x.strokeStyle = '#A3E635'; x.lineWidth = 2; x.stroke();
    /* crystal wall columns */
    var wa = -1, wb = -1;
    for (i = 0; i < W; i++) if (S.hard[i]) { if (wa < 0) wa = i; wb = i; }
    if (wa >= 0) {
      x.save();
      x.beginPath(); x.moveTo(wa, H);
      for (i = wa; i <= wb; i++) x.lineTo(i, gr[i]);
      x.lineTo(wb, H); x.closePath();
      var wg = x.createLinearGradient(wa, 0, wb, 0);
      wg.addColorStop(0, '#3b2a85'); wg.addColorStop(0.5, '#8B5CF6'); wg.addColorStop(1, '#3b2a85');
      x.fillStyle = wg; x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1;
      x.strokeStyle = '#d8c8ff'; x.lineWidth = 1.5; x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1;
      for (var yy = 290; yy < FLOOR; yy += 26) { var cx0 = (wa + wb) / 2; if (yy > gr[Math.round(cx0)]) { x.beginPath(); x.moveTo(wa + 2, yy); x.lineTo(cx0, yy - 8); x.lineTo(wb - 2, yy); x.stroke(); } }
      x.restore();
    }
    S.terrDirty = false;
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    if (!S) return;
    if (FAST && (frameN++ % 10)) return;
    if (bgDirty || !bgCan) buildBg();
    if (S.terrDirty || !terrCan) buildTerrain();
    ctx.drawImage(bgCan, 0, 0);
    var t = clock;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i]; ctx.globalAlpha = 0.35 + 0.45 * Math.sin(t * 1.7 + s.p) * 0.5 + 0.25;
      ctx.fillStyle = s.c; ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    /* chasms at both edges */
    ctx.fillStyle = '#03040a'; ctx.fillRect(0, S.ground[VOIDW], VOIDW, H); ctx.fillRect(W - VOIDW, S.ground[W - VOIDW - 1], VOIDW, H);
    var mist = ctx.createLinearGradient(0, H - 120, 0, H);
    mist.addColorStop(0, 'rgba(139,92,246,0)'); mist.addColorStop(1, 'rgba(139,92,246,0.35)');
    ctx.fillStyle = mist; ctx.fillRect(0, H - 120, VOIDW + 6, 120); ctx.fillRect(W - VOIDW - 6, H - 120, VOIDW + 6, 120);
    drawCover(ctx);
    ctx.drawImage(terrCan, 0, 0);
    drawLedges(ctx);
    /* hot crater rims */
    for (var k = 0; k < S.craters.length; k++) {
      var cr = S.craters[k], a = C(cr.life / 1.4, 0, 1);
      ctx.strokeStyle = 'rgba(255,170,80,' + (a * 0.8) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cr.x, cr.y, cr.R, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      glow(ctx, cr.x, cr.y + cr.R * 0.6, cr.R * 0.9, '#ff9a3c', a * 0.5);
    }
    /* fireflies */
    for (var f = 0; f < 9; f++) {
      var fx = (f * 61 + Math.sin(t * 0.4 + f) * 40 + t * (6 + f)) % W, fy = 300 + Math.sin(t * 0.7 + f * 2) * 50 + f * 9;
      glow(ctx, fx, fy, 6, f % 2 ? COL.green : COL.gold, 0.35 + 0.3 * Math.sin(t * 3 + f));
    }
    drawGhost(ctx);
    drawCritter(ctx, S.P);
    drawCritter(ctx, S.R);
    drawShells(ctx);
    if (S.phase === 'aim') drawPreview(ctx);
  }

  /* the ledge edges: a glowing lip and warning ticks down the cliff */
  function drawLedges(ctx) {
    var pulse = 0.55 + 0.25 * Math.sin(clock * 3);
    [[VOIDW, 1], [W - VOIDW - 1, -1]].forEach(function (e) {
      var x = e[0], gy = S.ground[x];
      if (gy > H) return;
      ctx.strokeStyle = 'rgba(244,114,182,' + pulse + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, H); ctx.stroke();
      glow(ctx, x, gy, 16, COL.pink, 0.6 * pulse);
      ctx.fillStyle = 'rgba(244,114,182,' + (pulse * 0.7) + ')';
      for (var y = gy + 10; y < FLOOR; y += 18) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e[1] * 7, y + 5); ctx.lineTo(x, y + 10); ctx.fill(); }
    });
  }
  function drawCover(ctx) {
    var cv = coverAt(S.time); if (!cv) return;
    glow(ctx, cv.x + cv.w / 2, cv.y + cv.h / 2, cv.w * 0.7, COL.gold, 0.25);
    TA.rrect(ctx, cv.x, cv.y, cv.w, cv.h, 6);
    var gr = ctx.createLinearGradient(0, cv.y, 0, cv.y + cv.h);
    gr.addColorStop(0, '#5a4a2a'); gr.addColorStop(1, '#2a2214');
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
    /* little thrusters */
    var fl = 4 + Math.sin(clock * 30) * 2;
    ctx.fillStyle = 'rgba(53,217,242,0.8)';
    ctx.beginPath(); ctx.moveTo(cv.x + 14, cv.y + cv.h); ctx.lineTo(cv.x + 18, cv.y + cv.h + fl); ctx.lineTo(cv.x + 22, cv.y + cv.h); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cv.x + cv.w - 22, cv.y + cv.h); ctx.lineTo(cv.x + cv.w - 18, cv.y + cv.h + fl); ctx.lineTo(cv.x + cv.w - 14, cv.y + cv.h); ctx.fill();
  }

  function drawCritter(ctx, c) {
    if (c.ko && !c.out) {
      /* knocked out: a little smoking shell on the ground */
      ctx.fillStyle = '#1b1f35'; ctx.beginPath(); ctx.ellipse(c.x, c.y - 4, 12, 5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = hexA(c.col, 0.6); ctx.lineWidth = 2; ctx.stroke();
      for (var s = 0; s < 3; s++) { var sy = (clock * 30 + s * 12) % 36; ctx.fillStyle = 'rgba(180,190,220,' + (0.3 * (1 - sy / 36)) + ')'; ctx.beginPath(); ctx.arc(c.x + Math.sin(clock * 2 + s) * 4, c.y - 10 - sy, 3 + sy / 10, 0, TAU); ctx.fill(); }
      return;
    }
    if (c.y > H + 60) return;
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1.12, 1.12); ctx.translate(-c.x, -c.y);
    drawCritterBody(ctx, c);
    ctx.restore();
  }
  function drawCritterBody(ctx, c) {
    var x = c.x, y = c.y, side = c.side, bob = Math.sin(c.bob * 3) * 0.8, sq = 1 + c.hurt * 0.18 * Math.sin(c.hurt * 20);
    var active = (S.turn === 'P' && c === S.P && S.phase === 'aim') || (S.turn === 'R' && c === S.R && S.phase === 'rivalAim');
    /* shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 15, 4, 0, 0, TAU); ctx.fill();
    if (active) glow(ctx, x, y - 12, 40, c.col, 0.35 + 0.15 * Math.sin(clock * 5));
    /* feet */
    ctx.fillStyle = '#0f1226';
    ctx.beginPath(); ctx.ellipse(x - 7, y - 2, 5, 3.2, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 7, y - 2, 5, 3.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = hexA(c.col, 0.7); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x - 7, y - 2, 5, 3.2, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 7, y - 2, 5, 3.2, 0, 0, TAU); ctx.stroke();
    var cy = y - 13 + bob;
    /* barrel */
    var a = c.angShow * DEG, rec = c.recoil * 6;
    ctx.save();
    ctx.translate(x, cy - 2);
    ctx.rotate(side > 0 ? -a : Math.PI + a);
    TA.rrect(ctx, 4 - rec, -4.5, 20, 9, 3.5);
    ctx.fillStyle = '#20264a'; ctx.fill(); ctx.strokeStyle = c.col; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = c.col; ctx.fillRect(20 - rec, -5.5, 4, 11);
    if (c.recoil > 0.6) glow(ctx, 28, 0, 16, '#ffd9a0', (c.recoil - 0.6) * 2);
    ctx.restore();
    /* body */
    ctx.save();
    ctx.translate(x, cy); ctx.scale(1 / sq, sq);
    var bg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.25, c.col); bg.addColorStop(1, hexA(c.col, 0.55));
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    /* belly */
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(0, 6, 7, 4.5, 0, 0, TAU); ctx.fill();
    /* face looks along its side */
    var ex = side * 3.5, lookX = side * 1.4, lookY = -Math.sin(a) * 1.4;
    if (c.hurt > 0.4) {
      ctx.strokeStyle = '#0b0d1a'; ctx.lineWidth = 2;
      [-4, 4].forEach(function (o) { ctx.beginPath(); ctx.moveTo(ex + o - 2, -5); ctx.lineTo(ex + o + 2, -1); ctx.moveTo(ex + o + 2, -5); ctx.lineTo(ex + o - 2, -1); ctx.stroke(); });
    } else if (c.blink < 0) {
      ctx.strokeStyle = '#0b0d1a'; ctx.lineWidth = 2;
      [-4, 4].forEach(function (o) { ctx.beginPath(); ctx.moveTo(ex + o - 2.5, -3); ctx.lineTo(ex + o + 2.5, -3); ctx.stroke(); });
    } else {
      [-4, 4].forEach(function (o) {
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex + o, -3, 3.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0b0d1a'; ctx.beginPath(); ctx.arc(ex + o + lookX, -3 + lookY, 1.7, 0, TAU); ctx.fill();
      });
    }
    ctx.strokeStyle = '#0b0d1a'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (c.hp < c.max * 0.35) { ctx.arc(ex, 6, 3, 1.15 * Math.PI, 1.85 * Math.PI); }
    else ctx.arc(ex, 2.5, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
    /* champion crown, encore band */
    if (c.champ || c.encore) {
      ctx.fillStyle = COL.gold; ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 8, cy - 11); ctx.lineTo(x - 9, cy - 20); ctx.lineTo(x - 4, cy - 15); ctx.lineTo(x, cy - 22); ctx.lineTo(x + 4, cy - 15); ctx.lineTo(x + 9, cy - 20); ctx.lineTo(x + 8, cy - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (c.shield > 0) {
      ctx.strokeStyle = 'rgba(191,233,255,' + (0.55 + 0.2 * Math.sin(clock * 4)) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, cy, 23, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(120,200,255,0.08)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, cy, 21, 1.1 * Math.PI, 1.4 * Math.PI); ctx.stroke();
    }
  }

  function drawShells(ctx) {
    for (var i = 0; i < S.shells.length; i++) {
      var b = S.shells[i], sp = SHELLS[b.kind], tr = b.trail;
      for (var k = 0; k + 1 < tr.length; k += 2) {
        var a = k / tr.length;
        ctx.globalAlpha = a * 0.6; ctx.fillStyle = sp.col;
        ctx.beginPath(); ctx.arc(tr[k], tr[k + 1], b.r * (0.3 + a * 0.6), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (b.y < -4) {
        /* off the top: show a marker */
        var my = 8;
        ctx.fillStyle = sp.col;
        ctx.beginPath(); ctx.moveTo(b.x, my - 4); ctx.lineTo(b.x - 6, my + 6); ctx.lineTo(b.x + 6, my + 6); ctx.closePath(); ctx.fill();
        continue;
      }
      glow(ctx, b.x, b.y, b.r * 4, sp.col, 0.8);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.75, 0, TAU); ctx.fill();
      ctx.strokeStyle = sp.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
    }
  }

  function drawPreview(ctx) {
    var P = S.P, kind = S.sel, b = makeShell(P, S.aim.ang, S.aim.pow, kind === 'split' ? 'normal' : kind), t = S.time;
    var maxT = SHELLS[kind].prev, n = 0, col = SHELLS[kind].col;
    for (var k = 0; k < maxT / SUB; k++) {
      var h = advance(b, S.wind, t); t += SUB;
      if (h && h.type !== 'bounce') break;
      if (k % 5 === 0) {
        var a = 1 - k * SUB / maxT;
        ctx.globalAlpha = 0.25 + a * 0.7; ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(b.x, b.y, 2.6 + a * 1.2, 0, TAU); ctx.fill();
        n++;
      }
    }
    ctx.globalAlpha = 1;
    /* drag line */
    if (S.drag && S.drag.on) {
      var d = S.drag;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(d.sx, d.sy); ctx.lineTo(d.x, d.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(d.sx, d.sy, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = hexA(COL.cyan, 0.5); ctx.beginPath(); ctx.arc(d.x, d.y, 14, 0, TAU); ctx.fill();
    }
  }

  function drawGhost(ctx) {
    if (!S.ghost || S.turn !== 'P' || (S.phase !== 'aim' && S.phase !== 'fly')) return;
    var gp = S.ghost;
    ctx.fillStyle = 'rgba(200,215,255,0.22)';
    for (var i = 0; i + 1 < gp.length; i += 4) { ctx.beginPath(); ctx.arc(gp[i], gp[i + 1], 1.4, 0, TAU); ctx.fill(); }
    if (S.ghostHit && S.ghostHit.y < H) {
      var h = S.ghostHit;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(h.x - 5, h.y - 5); ctx.lineTo(h.x + 5, h.y + 5); ctx.moveTo(h.x + 5, h.y - 5); ctx.lineTo(h.x - 5, h.y + 5); ctx.stroke();
    }
  }

  function drawTop(g, ctx) {
    if (!S) return;
    if (FAST && ((frameN - 1) % 10)) return;
    drawBars(ctx);
    drawPanel(ctx);
    if (S.phase !== 'card' && S.phase !== 'dead') { drawWind(ctx); drawStatus(ctx); }
    if (S.phase === 'aim') drawAimInfo(ctx);
    drawCallout(ctx);
    drawTutor(ctx);
    if (S.banner) {
      var a = C(S.banner.t / 0.4, 0, 1);
      ctx.globalAlpha = a;
      for (var i = 0; i < S.banner.lines.length; i++) {
        ctx.font = font(17); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.textAlign = 'center';
        ctx.strokeText(S.banner.lines[i], W / 2, 236 + i * 24);
        TA.text(ctx, S.banner.lines[i], W / 2, 236 + i * 24, 17, COL.gold);
      }
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'card' && S.card) drawCard(g, ctx);
  }

  function drawBars(ctx) {
    [S.P, S.R].forEach(function (c) {
      if (c.out && c.y > H) return;
      var bw = 62, x = C(c.x - bw / 2, 4, W - bw - 4), y = Math.min(c.y, FLOOR) - 52;
      ctx.font = font(11); ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText(c.name, x + bw / 2, y - 8);
      TA.text(ctx, c.name, x + bw / 2, y - 8, 11, c === S.P ? '#e9feff' : c.col);
      TA.rrect(ctx, x, y, bw, 7, 3.5); ctx.fillStyle = 'rgba(5,6,14,0.8)'; ctx.fill();
      var f = C(c.shownHp / c.max, 0, 1), fr = C(c.hp / c.max, 0, 1);
      if (f > fr) { TA.rrect(ctx, x + 1, y + 1, (bw - 2) * f, 5, 2.5); ctx.fillStyle = '#ff6b8b'; ctx.fill(); }
      if (fr > 0) { TA.rrect(ctx, x + 1, y + 1, (bw - 2) * fr, 5, 2.5); ctx.fillStyle = fr > 0.5 ? COL.green : fr > 0.25 ? COL.gold : '#ff6b8b'; ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; TA.rrect(ctx, x, y, bw, 7, 3.5); ctx.stroke();
      var active = (S.turn === 'P' && c === S.P && S.phase === 'aim') || (S.turn === 'R' && c === S.R && S.phase === 'rivalAim');
      if (active) {
        var ay = y - 24 + Math.sin(clock * 6) * 3;
        ctx.fillStyle = c === S.P ? COL.cyan : c.col;
        ctx.beginPath(); ctx.moveTo(c.x - 6, ay - 6); ctx.lineTo(c.x + 6, ay - 6); ctx.lineTo(c.x, ay + 1); ctx.closePath(); ctx.fill();
      }
    });
  }

  function drawWind(ctx) {
    var x = W / 2, y0 = 110, w = S.windShow, aw = Math.abs(w), dir = w >= 0 ? 1 : -1;
    if (!S.tw.wind) { TA.text(ctx, 'CALM NIGHT · NO WIND', x, 124, 11, '#7f8ab8', 'center', '800'); return; }
    ctx.strokeStyle = '#c9d6ff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + 40); ctx.stroke();
    ctx.fillStyle = '#c9d6ff'; ctx.beginPath(); ctx.arc(x, y0, 2.5, 0, TAU); ctx.fill();
    var len = 10 + aw * 9, lift = aw < 0.3 ? 14 : C(14 - aw * 3, 0, 14);
    var fc = aw >= 4 ? COL.pink : aw >= 2 ? COL.gold : COL.cyan;
    ctx.fillStyle = fc;
    ctx.beginPath(); ctx.moveTo(x, y0 + 2);
    for (var k = 0; k <= 8; k++) { var tt = k / 8; ctx.lineTo(x + dir * len * tt, y0 + 2 + lift * tt + Math.sin(S.flagPh - tt * 4) * 2.5 * tt); }
    for (k = 8; k >= 0; k--) { var t2 = k / 8; ctx.lineTo(x + dir * len * t2, y0 + 15 + lift * t2 * 0.6 + Math.sin(S.flagPh - t2 * 4) * 2.5 * t2); }
    ctx.closePath(); ctx.fill();
    glow(ctx, x + dir * len * 0.5, y0 + 9, len, fc, 0.25);
    var n = Math.round(S.wind), label = n === 0 ? 'WIND 0' : (n < 0 ? '◀ ' : '') + 'WIND ' + Math.abs(n) + (n > 0 ? ' ▶' : '');
    TA.text(ctx, label, x, y0 + 54, 12, fc, 'center', '800');
    /* drifting wind streaks */
    if (aw > 0.3) {
      ctx.strokeStyle = 'rgba(201,214,255,0.12)'; ctx.lineWidth = 1.5;
      for (var s = 0; s < 6; s++) {
        var sx = ((clock * 40 * w + s * 97) % (W + 80) + W + 80) % (W + 80) - 40, sy = 190 + s * 23;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * (14 + aw * 4), sy); ctx.stroke();
      }
    }
  }

  function drawStatus(ctx) {
    var txt = '', col = '#dfe6ff';
    if (S.phase === 'aim') { txt = isTouch() ? 'Your shot · drag back, let go to fire' : (S.input === 'keys' ? 'Your shot · arrows aim, Space fires' : 'Your shot · drag back, let go to fire'); col = COL.cyan; }
    else if (S.phase === 'rivalAim') { txt = S.rv.name + ' is aiming…'; col = S.rv.col; }
    else if (S.turn === 'R' && S.phase === 'fly' && S.plan && S.plan.kind !== 'normal') { txt = S.rv.name + ' fired a ' + S.plan.kind + ' shell!'; col = S.rv.col; }
    if (!txt) return;
    ctx.font = font(13, '700');
    var w = ctx.measureText(txt).width + 26;
    TA.rrect(ctx, W / 2 - w / 2, 180, w, 24, 12); ctx.fillStyle = 'rgba(8,10,18,0.66)'; ctx.fill();
    ctx.strokeStyle = hexA(col.length === 7 ? col : '#dfe6ff', 0.35); ctx.lineWidth = 1; ctx.stroke();
    TA.text(ctx, txt, W / 2, 192.5, 13, col, 'center', '700');
  }

  function drawAimInfo(ctx) {
    var P = S.P, x = C(P.x + 34, 40, W - 120), y = P.y - 96;
    var txt = Math.round(S.aim.ang) + '°  ' + Math.round(S.aim.pow * 100) + '%';
    ctx.font = font(13); ctx.textAlign = 'left'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(txt, x, y); TA.text(ctx, txt, x, y, 13, '#ffffff', 'left');
    if (S.lastAim) {
      var lt = 'last ' + Math.round(S.lastAim.ang) + '°  ' + Math.round(S.lastAim.pow * 100) + '%';
      TA.text(ctx, lt, x, y + 15, 10.5, '#8f9bc9', 'left', '700');
    }
    /* power meter arc around the cannon */
    var cx = P.x, cy = P.y - 13;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(cx, cy, 30, -Math.PI * 0.5, 0); ctx.stroke();
    ctx.strokeStyle = S.aim.pow > 0.85 ? COL.pink : S.aim.pow > 0.55 ? COL.gold : COL.cyan;
    ctx.beginPath(); ctx.arc(cx, cy, 30, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 0.5 * S.aim.pow); ctx.stroke();
  }

  function drawPanel(ctx) {
    var y = PANEL_Y - 2;
    var pg = ctx.createLinearGradient(0, y - 8, 0, H);
    pg.addColorStop(0, 'rgba(8,10,18,0)'); pg.addColorStop(0.2, 'rgba(8,10,18,0.78)'); pg.addColorStop(1, 'rgba(8,10,18,0.92)');
    ctx.fillStyle = pg; ctx.fillRect(0, y - 8, W, H - y + 8);
    var live = S.phase === 'aim';
    btnRects().forEach(function (b) {
      var sel = S.sel === b.id, left = b.id === 'normal' ? -1 : S.ammo[b.id], empty = left === 0;
      var col = b.id === 'normal' ? '#dfe8ff' : b.id === 'big' ? COL.gold : COL.pink;
      ctx.globalAlpha = live ? (empty ? 0.35 : 1) : 0.5;
      TA.rrect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fillStyle = sel ? hexA(col.length === 7 ? col : '#dfe8ff', 0.18) : 'rgba(17,21,34,0.92)'; ctx.fill();
      ctx.strokeStyle = sel ? col : 'rgba(255,255,255,0.14)'; ctx.lineWidth = sel ? 2.5 : 1.2; ctx.stroke();
      /* icon */
      var ix = b.x + 26, iy = b.y + b.h / 2;
      if (b.id === 'normal') { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ix, iy, 6, 0, TAU); ctx.fill(); }
      else if (b.id === 'big') { glow(ctx, ix, iy, 18, col, 0.5); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ix, iy, 9.5, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = col; [[-7, 3], [0, -5], [7, 3]].forEach(function (o) { ctx.beginPath(); ctx.arc(ix + o[0], iy + o[1], 4, 0, TAU); ctx.fill(); }); }
      var name = b.id === 'normal' ? 'Shell' : b.id === 'big' ? 'Big' : 'Split';
      TA.text(ctx, name, b.x + 48, b.y + 22, 15, '#ffffff', 'left');
      var sub = b.id === 'normal' ? 'Always ready' : left + ' left · +100 if kept';
      TA.text(ctx, sub, b.x + 48, b.y + 41, 10, b.id === 'normal' ? '#8f9bc9' : col, 'left', '700');
      ctx.globalAlpha = 1;
    });
  }

  function drawCallout(ctx) {
    var c = S.callout; if (!c) return;
    var info = TWIST[c.kind], a = C(c.t * 4, 0, 1) * C((c.dur - c.t) / 0.4, 0, 1);
    var y = 216;
    ctx.globalAlpha = a;
    ctx.font = font(12.5, '600');
    var lines = wrap(ctx, info.text, 320), h = 34 + lines.length * 16;
    TA.rrect(ctx, W / 2 - 180, y, 360, h, 12);
    ctx.fillStyle = 'rgba(10,12,26,0.9)'; ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.stroke();
    TA.text(ctx, 'NEW · ' + info.name.toUpperCase(), W / 2, y + 16, 13, COL.gold);
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], W / 2, y + 36 + i * 16, 12.5, '#dfe6ff', 'center', '600');
    /* pointer to the thing */
    var tx = null, ty = null;
    if (c.kind === 'wind') { tx = W / 2 + 34; ty = 128; }
    else if (c.kind === 'cover') { var cv = coverAt(S.time); tx = cv.x + cv.w / 2; ty = cv.y + cv.h / 2; }
    else if (c.kind === 'wall') { tx = 240; ty = S.ground[240] - 6; }
    else if (c.kind === 'shield') { tx = S.R.x; ty = S.R.y - 40; }
    if (tx != null) {
      var fy = ty < y ? y : y + h, pulse = 6 + Math.sin(clock * 8) * 2;
      ctx.strokeStyle = hexA(COL.gold, 0.7); ctx.lineWidth = 2; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(C(tx, W / 2 - 160, W / 2 + 160), fy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(tx, ty, pulse + 6, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawTutor(ctx) {
    if (S.phase !== 'aim' || S.duel !== 0 || S.shotsEver > 1 || (S.drag && S.drag.on)) return;
    if (S.input === 'keys') return;
    /* a ghost finger pulls back from the middle of the sky */
    var t = (clock % 2.2) / 2.2, k = TA.ease(C(t / 0.7, 0, 1));
    var sx = 300, sy = 290, ex = sx - 70 * k, ey = sy + 52 * k;
    ctx.globalAlpha = C(1 - Math.max(0, t - 0.8) * 5, 0, 1) * 0.9;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(53,217,242,0.55)'; ctx.beginPath(); ctx.arc(ex, ey, 13, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ex, ey, 13, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = font(13, '700'); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.textAlign = 'center';
    ctx.strokeText('Pull back like a slingshot', sx - 20, sy - 54);
    TA.text(ctx, 'Pull back like a slingshot', sx - 20, sy - 54, 13, '#ffffff', 'center', '700');
    TA.text(ctx, 'farther back = more power', sx - 20, sy - 36, 11.5, '#b8c2e6', 'center', '600');
  }

  function drawCard(g, ctx) {
    var c = S.card, t = S.phaseT, a = C(c.kind === 'intro' && S.duel === 0 && S.attempt === 0 ? 1 : t * 3, 0, 1) * C((c.dur - t) / 0.3, 0, 1);
    ctx.fillStyle = 'rgba(4,5,12,' + (0.5 * a) + ')'; ctx.fillRect(0, 0, W, PANEL_Y - 10);
    ctx.globalAlpha = a;
    var x0 = 40, y0 = 158, w = W - 80;
    var col = c.kind === 'intro' ? S.rv.col : c.kind === 'lost' ? '#ff6b8b' : COL.gold;
    var lines = [], h;
    if (c.kind === 'intro') {
      var kick = S.duel < LADDER - 1 ? 'DUEL ' + (S.duel + 1) + ' OF ' + LADDER : S.duel === LADDER - 1 ? 'FINAL DUEL · THE CHAMPION' : 'ENCORE ' + (S.duel - LADDER + 1);
      if (S.attempt > 0) kick += ' · TRY ' + (S.attempt + 1);
      ctx.font = font(12, '600');
      c.news.forEach(function (n) { lines.push({ head: 'NEW · ' + TWIST[n].name.toUpperCase(), body: wrap(ctx, TWIST[n].text, w - 40) }); });
      if (!c.news.length && S.duel >= LADDER - 1) lines.push({ head: 'TWISTS', body: [S.rv.tw.map(function (k) { return TWIST[k].name; }).join(' + ') + ', wind up to ' + S.rv.wind] });
      if (S.duel === LADDER - 1) lines.push({ head: 'THE TOP OF THE HILL', body: ['Beat the champion to win the ladder.'] });
      if (S.duel === 0 && S.attempt === 0) lines.push({ head: 'GOAL', body: ['Empty ' + S.rv.name + "'s health, or knock it off its ledge."] });
      h = 112 + lines.reduce(function (s, l) { return s + 20 + l.body.length * 15; }, 0);
      panel(ctx, x0, y0, w, h, col);
      TA.text(ctx, kick, W / 2, y0 + 22, 12, '#c9d6ff', 'center', '800');
      TA.text(ctx, 'vs ' + S.rv.name.toUpperCase(), W / 2, y0 + 56, 30, col);
      TA.text(ctx, 'Health ' + S.rv.hp + (S.tw.wind ? ' · wind up to ' + S.rv.wind : ' · no wind'), W / 2, y0 + 84, 12, '#9aa3c7', 'center', '700');
      var yy = y0 + 110;
      lines.forEach(function (l) {
        TA.text(ctx, l.head, W / 2, yy, 12, COL.gold, 'center', '800'); yy += 17;
        l.body.forEach(function (b) { TA.text(ctx, b, W / 2, yy, 12, '#dfe6ff', 'center', '600'); yy += 15; });
        yy += 4;
      });
      ladder(ctx, W / 2, y0 + h + 22);
    } else if (c.kind === 'won' || c.kind === 'champ') {
      h = 104 + c.lines.length * 19;
      panel(ctx, x0, y0, w, h, col);
      var title = c.kind === 'champ' ? 'CHAMPION BEATEN!' : S.rv.name.toUpperCase() + (c.ringOut ? ' FELL OFF!' : ' IS OUT!');
      var sc = 1 + Math.max(0, 0.3 - t) * 1.6;
      TA.text(ctx, title, W / 2, y0 + 32, Math.round((c.kind === 'champ' ? 28 : 25) * sc), col);
      var yy2 = y0 + 62;
      c.lines.forEach(function (l, i) {
        var show = t > 0.25 + i * 0.16;
        if (!show) return;
        TA.text(ctx, l[0], x0 + 30, yy2, 13, '#dfe6ff', 'left', '600');
        TA.text(ctx, '+' + l[1], x0 + w - 30, yy2, 13, COL.gold, 'right', '800');
        yy2 += 19;
      });
      if (t > 0.25 + c.lines.length * 0.16) TA.text(ctx, 'Total +' + c.sum, W / 2, yy2 + 10, 16, '#ffffff');
      if (c.kind === 'champ') TA.text(ctx, 'You hold the hill. Encore duels next: two twists at once.', W / 2, y0 + h + 22, 12, '#ffffff', 'center', '700');
      else ladder(ctx, W / 2, y0 + h + 22, true);
    } else if (c.kind === 'lost') {
      h = 118;
      panel(ctx, x0, y0, w, h, col);
      TA.text(ctx, c.ringOut ? 'KNOCKED OFF THE LEDGE' : S.rv.name.toUpperCase() + ' WINS THIS ONE', W / 2, y0 + 32, 21, col);
      TA.text(ctx, 'Lives left: ' + S.lives, W / 2, y0 + 62, 15, '#ffffff', 'center', '800');
      TA.text(ctx, 'Same rival, new hills. Your score is kept.', W / 2, y0 + 88, 12, '#c9d6ff', 'center', '600');
    }
    if (t > 0.6) TA.text(ctx, isTouch() ? 'Tap to continue' : 'Click or press Space', W / 2, y0 - 16, 11, 'rgba(220,228,255,' + (0.5 + 0.3 * Math.sin(clock * 5)) + ')', 'center', '700');
    ctx.globalAlpha = 1;
  }
  function panel(ctx, x, y, w, h, col) {
    TA.rrect(ctx, x, y, w, h, 16);
    ctx.fillStyle = 'rgba(10,12,26,0.92)'; ctx.fill();
    ctx.strokeStyle = hexA(col, 0.8); ctx.lineWidth = 2; ctx.stroke();
  }
  /* the road to the champion */
  function ladder(ctx, cx, y, after) {
    if (S.duel >= LADDER) return;
    var step = 44, x0 = cx - step * (LADDER - 1) / 2, cur = after ? S.duel + 1 : S.duel;
    for (var i = 0; i < LADDER; i++) {
      var x = x0 + i * step, done = i < cur, now = i === cur, rc = RIVALS[i].col;
      if (i < LADDER - 1) { ctx.strokeStyle = done ? hexA(rc, 0.8) : 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + step - 8, y); ctx.stroke(); }
      ctx.fillStyle = done ? rc : now ? '#ffffff' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(x, y, now ? 7.5 : 5.5, 0, TAU); ctx.fill();
      if (now) { ctx.strokeStyle = rc; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 11 + Math.sin(clock * 6) * 1.5, 0, TAU); ctx.stroke(); }
      if (i === LADDER - 1) { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(x - 6, y - 10); ctx.lineTo(x - 7, y - 17); ctx.lineTo(x - 3, y - 13); ctx.lineTo(x, y - 19); ctx.lineTo(x + 3, y - 13); ctx.lineTo(x + 7, y - 17); ctx.lineTo(x + 6, y - 10); ctx.closePath(); ctx.fill(); }
    }
  }

  /* ---------- input ---------- */
  function cardTap(g) {
    if (!S.card || S.phaseT < 0.45) return;
    if (S.card.kind === 'intro') { S.card = null; newTurn(g, 'P'); }
    else cardDone(g);
    g.sfx('click');
  }
  if (/[?&]debug\b/.test(location.search)) {
    window.__hillLob = {
      S: function () { return S; },
      solve: function (kind, wind, dt) { return solve(S.P, S.R, wind == null ? S.wind : wind, kind || S.sel, S.time + (dt || 0)); },
      sim: function (ang, pow, kind, dt) { return simShot(S.P, ang, pow, kind || S.sel, S.wind, S.time + (dt || 0)); },
      rivalShot: function (shot) {
        S.shotsR = shot; planRival(TA.current); var p = S.plan, P = S.P;
        var r = simShot(S.R, p.ang, p.pow, p.kind, S.wind, S.time + p.wait + 0.6);
        return { type: r.type, direct: r.who === P, d: Math.hypot(r.x - P.x, r.y - (P.y - 14)), kind: p.kind, reach: SHELLS[p.kind === 'split' ? 'normal' : p.kind].R + CR };
      },
      setWind: function (w) { S.wind = w; },
      jump: function (n) { S.duel = n; S.attempt = 0; startDuel(TA.current); },
      rivals: RIVALS, consts: { W: W, H: H, DRAG_FULL: DRAG_FULL, PANEL_Y: PANEL_Y }, btnRects: btnRects
    };
  }
  TA.run({
    slug: 'mortar-lob', width: W, height: H, maxScale: 1.25,
    waitForInput: true,
    coach: 'Drag back from anywhere and let go to lob a shell. Keys: arrows aim, Space fires.',
    modes: [
      { id: 'endless', label: 'Endless run', hint: 'Eight rivals up the hill, the champion at the top, then Encore duels.' },
      { id: 'daily', label: "Today's run", hint: 'Same hills, wind and rivals for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) { animCritter(S.P, dt); animCritter(S.R, dt); if (S.phase === 'dead') { settleCritter(S.P, dt); settleCritter(S.R, dt); } } },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (S.phase === 'card') { cardTap(g); return; }
      if (S.phase !== 'aim') return;
      if (p.y >= PANEL_Y - 8) { var id = btnAt(p.x, p.y); if (id) pick(g, id); return; }
      S.drag = { sx: p.x, sy: p.y, x: p.x, y: p.y, on: true };
    },
    move: function (g, p) {
      if (!S.drag || !S.drag.on || S.phase !== 'aim') return;
      S.drag.x = p.x; S.drag.y = p.y;
      var dx = S.drag.sx - p.x, dy = S.drag.sy - p.y, len = Math.hypot(dx, dy);
      if (len < 12) return;
      var ang = Math.atan2(-dy, dx) / DEG;
      if (ang < -90) ang = 89; else if (ang < 0) ang = 3; else if (ang > 90) ang = 89;
      setAim(g, ang, len / DRAG_FULL);
    },
    up: function (g, p) {
      if (!S.drag || !S.drag.on) return;
      var d = S.drag, len = Math.hypot(d.sx - p.x, d.sy - p.y);
      S.drag = null;
      if (S.phase !== 'aim') return;
      if (len < 16) { g.fx.text(W / 2, 260, 'Drag back farther to fire', '#c9d6ff', 14); g.sfx('miss'); return; }
      playerFire(g);
    },
    key: function (g, k) {
      if (/^(Arrow|Key[WASD]$|Space$|Digit)/.test(k)) S.input = 'keys';
      if (S.phase === 'card') { if (k === 'Space' || k === 'Enter') cardTap(g); return; }
      if (S.phase !== 'aim') return;
      if (k === 'Digit1' || k === 'Numpad1') pick(g, 'normal');
      if (k === 'Digit2' || k === 'Numpad2') pick(g, 'big');
      if (k === 'Digit3' || k === 'Numpad3') pick(g, 'split');
      if (k === 'ArrowLeft' || k === 'KeyA') setAim(g, S.aim.ang + 1, S.aim.pow);
      if (k === 'ArrowRight' || k === 'KeyD') setAim(g, S.aim.ang - 1, S.aim.pow);
      if (k === 'ArrowUp' || k === 'KeyW') setAim(g, S.aim.ang, S.aim.pow + 0.01);
      if (k === 'ArrowDown' || k === 'KeyS') setAim(g, S.aim.ang, S.aim.pow - 0.01);
      if (k === 'Space' || k === 'Enter') playerFire(g);
    }
  });
})();
