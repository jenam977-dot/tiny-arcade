/* Puck Crown — neon air hockey against a ladder of computer rivals, made for
   a phone held upright. Drag your mallet around your half of the table and
   knock the puck into the top goal; first to 7 wins the match and brings the
   next rival. Each rival plays its own way (a rookie, a wall-banker, a goalie,
   a fast striker, a trick player with two pucks) and each match adds one new
   table feature (bumpers, a sliding middle wall, boost lanes), with a short
   callout. Beat the Champion to take the Puck Crown, then defend it in
   endless matches. Risk and reward: hold still in the smash zone to charge a
   smash, a very fast shot, but after it your mallet is slow for a moment and
   your goal stands open. Puck physics run in small sub-steps, so a fast puck
   never passes through a mallet or a wall. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, TAU = Math.PI * 2;
  var W = 400, H = 660;
  var L = 14, R = 386, T = 64, B = 646, MID = (T + B) / 2, CX = W / 2;
  var GW = 72;            /* goal half width */
  var MR = 27, PR = 14;   /* mallet and puck radius */
  var ZONE = MID + 112;   /* smash zone: mallet centre above this line */
  var MAXV = 1020, SMASHV = 1260, BOOSTMAX = 1300;
  var WIN_GOALS = 7, LADDER = 6;
  var COL = { you: '#35D9F2', puck: '#ffffff', gold: '#FFD166', violet: '#8B5CF6', blue: '#4D8DFF', pink: '#F472B6', green: '#A3E635', hot: '#FFA53D' };

  /* the ladder: each rival has its own way to play */
  var RIVALS = [
    { id: 'rook', name: 'ROOK', title: 'The Rookie', line: 'Slow hands. Shoots straight at your goal.', col: '#A3E635', face: 'round',
      grip: 0.05, spd: 250, acc: 1500, react: 0.42, err: 90, home: 64, atkMax: 600, strike: 520, shot: 470, bank: 0, deep: 999 },
    { id: 'carom', name: 'CAROM', title: 'The Wall-Banker', line: 'Bounces shots off the side walls. Watch the angles.', col: '#F472B6', face: 'slant',
      grip: 0.2, spd: 380, acc: 2200, react: 0.26, err: 36, home: 70, atkMax: 700, strike: 760, shot: 680, bank: 0.8, deep: 999 },
    { id: 'bastion', name: 'BASTION', title: 'The Goalie', line: 'Guards the goal mouth. Beat it with angles and smashes.', col: '#4D8DFF', face: 'visor',
      grip: 0.35, spd: 430, acc: 2500, react: 0.19, err: 26, home: 34, atkMax: 420, strike: 700, shot: 720, bank: 0.2, deep: 170 },
    { id: 'volt', name: 'VOLT', title: 'The Striker', line: 'Rushes forward and shoots hard. Stay home.', col: '#FFA53D', face: 'bolt',
      grip: 0.3, spd: 540, acc: 3200, react: 0.17, err: 34, home: 120, atkMax: 900, strike: 900, shot: 900, bank: 0.15, deep: 999 },
    { id: 'duo', name: 'DUO', title: 'The Trickster', line: 'Plays with two pucks at once. Keep both in sight.', col: '#8B5CF6', face: 'split',
      grip: 0.25, spd: 450, acc: 2600, react: 0.2, err: 30, home: 70, atkMax: 760, strike: 800, shot: 740, bank: 0.35, deep: 999, twin: true },
    { id: 'regent', name: 'REGENT', title: 'The Champion', line: 'Banks, blocks and strikes. Win this for the Crown.', col: '#FFD166', face: 'crown',
      grip: 0.45, spd: 580, acc: 3300, react: 0.12, err: 22, home: 76, atkMax: 860, strike: 960, shot: 920, bank: 0.4, deep: 999 }
  ];
  /* table features by match (each one is new when it first appears) */
  var FEATS = [[], ['bumpers'], ['bumpers', 'wall'], ['bumpers', 'wall', 'boost'], ['bumpers', 'boost'], ['bumpers', 'wall', 'boost']];
  var INTRO = {
    bumpers: { name: 'BUMPERS', text: 'Round posts kick the puck back hard. Bank shots off them.' },
    wall: { name: 'SLIDING WALL', text: 'A wall slides along the middle line. Time your shots past it.' },
    boost: { name: 'BOOST LANES', text: 'The arrow lanes by the walls speed the puck up. Fast bank shots!' },
    twin: { name: 'TWO PUCKS', text: 'Two pucks in play. Either one can score.' },
    smash: { name: 'SMASH', text: 'Hold still above the dashed line until the ring fills, then hit: the puck rockets at a corner. Your mallet is slow after it.' }
  };

  var S = null, clock = 0, G = null;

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
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowCache[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function plays() { return TA.store.get('tinyarcade_plays_puck-duel', 0) || 0; }
  function isTouch() { return S && S.input ? S.input === 'touch' : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }

  /* own sounds */
  var snd = {
    hit: function (k) { TA.tone({ f: 320 + k * 420, f2: 140 + k * 200, d: 0.07, type: 'triangle', v: 0.12 + k * 0.12 }); TA.tone({ noise: true, f: 2400 + k * 2000, f2: 600, d: 0.05, v: 0.08 + k * 0.1 }); },
    wall: function (k) { TA.tone({ f: 190 + k * 120, f2: 120, d: 0.05, type: 'square', v: 0.05 + k * 0.07 }); },
    bumper: function () { TA.tone({ f: 520, f2: 1240, d: 0.12, type: 'triangle', v: 0.16 }); TA.tone({ f: 780, d: 0.08, type: 'sine', v: 0.08, at: 0.03 }); },
    boost: function () { TA.tone({ noise: true, f: 700, f2: 5000, d: 0.16, v: 0.12, hp: true }); TA.tone({ f: 400, f2: 1300, d: 0.14, type: 'sawtooth', v: 0.06 }); },
    charge: function (k) { TA.tone({ f: 300 + k * 600, d: 0.04, type: 'sine', v: 0.05 }); },
    ready: function () { TA.tone({ f: 880, d: 0.06, type: 'square', v: 0.1 }); TA.tone({ f: 1320, d: 0.12, type: 'triangle', v: 0.12, at: 0.06 }); },
    smash: function () { TA.tone({ noise: true, f: 5200, f2: 300, d: 0.28, v: 0.3 }); TA.tone({ f: 140, f2: 46, d: 0.3, type: 'sawtooth', v: 0.22 }); TA.tone({ f: 990, f2: 1980, d: 0.12, type: 'square', v: 0.07 }); },
    goal: function () { [0, 4, 7, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.2, type: 'square', v: 0.1, at: i * 0.07 }); }); TA.tone({ noise: true, f: 3000, f2: 500, d: 0.4, v: 0.14 }); },
    concede: function () { TA.tone({ f: 260, f2: 120, d: 0.32, type: 'sawtooth', v: 0.14 }); TA.tone({ f: 196, f2: 98, d: 0.4, type: 'triangle', v: 0.12, at: 0.12 }); },
    card: function () { [0, 4, 7, 9].forEach(function (s, i) { TA.tone({ f: TA.note(s, 330), d: 0.3, type: 'triangle', v: 0.12, at: i * 0.1 }); }); },
    matchWin: function () { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.26, type: 'square', v: 0.1, at: i * 0.09 }); TA.tone({ f: TA.note(s, 196), d: 0.26, type: 'triangle', v: 0.1, at: i * 0.09 }); }); },
    crown: function () { [0, 4, 7, 12, 16, 19, 24].forEach(function (s, i) { TA.tone({ f: TA.note(Math.min(13, s / 2 | 0), 392), d: 0.36, type: 'square', v: 0.1, at: i * 0.11 }); TA.tone({ f: TA.note(Math.min(13, s / 2 | 0), 196), d: 0.4, type: 'triangle', v: 0.12, at: i * 0.11 }); }); },
    punch: function () { TA.tone({ f: 180, f2: 70, d: 0.18, type: 'square', v: 0.16 }); TA.tone({ noise: true, f: 4000, f2: 800, d: 0.14, v: 0.16 }); },
    alert: function () { TA.tone({ f: 660, d: 0.09, type: 'triangle', v: 0.16 }); TA.tone({ f: 990, d: 0.14, type: 'triangle', v: 0.14, at: 0.09 }); },
    tick: function () { TA.tone({ f: 1400, d: 0.03, type: 'square', v: 0.06 }); }
  };

  /* ---------- run and matches ---------- */
  function newRun(g) {
    var prevInput = S ? S.input : null;
    S = {
      match: 0, defence: 0, won: false, goalsFor: 0, goalsAgainst: 0, smashGoals: 0, smashes: 0, charges: 0, beaten: 0,
      me: { x: CX, y: B - 118, vx: 0, vy: 0, px: CX, py: B - 118 }, ai: { x: CX, y: T + 64, vx: 0, vy: 0, px: CX, py: T + 64 },
      target: null, off: { x: 0, y: 0 }, drag: false, kv: { x: 0, y: 0 },
      charge: 0, still: 0, charged: false, recoil: 0, speed: 0,
      pucks: [], my: 0, their: 0, streak: 0, phase: 'card', phaseT: 0, cardDur: 2.4,
      seen: {}, callout: null, banner: null, input: prevInput, tutor: g.mode !== 'daily' && plays() <= 3,
      firstHit: false, smashTaught: false, aiState: { think: 0, tx: CX, ty: T + 64, mode: 'def', atkT: 0, aimX: CX, bank: 0, pick: 0 },
      wall: { x: CX, t: 0 }, sparks: [], lastScorer: '', matchTime: 0, totalTime: 0, hits: 0
    };
    startMatch(g);
  }

  function rival() {
    if (S.match < LADDER) return RIVALS[S.match];
    var base = RIVALS[(S.defence - 1) % LADDER];
    var k = Math.min(1.9, 1 + 0.14 * S.defence);
    return {
      id: base.id, name: base.name, title: 'Crown challenger ' + S.defence, line: base.line, col: base.col, face: base.face,
      spd: Math.min(720, base.spd * k + 40), acc: base.acc * k, react: Math.max(0.08, base.react / k - 0.03), err: Math.max(12, base.err / k),
      grip: Math.min(0.6, base.grip + 0.03 * S.defence), home: base.home, atkMax: base.atkMax * k, strike: Math.min(1000, base.strike * k), shot: Math.min(MAXV, base.shot * k + 60), bank: base.bank, deep: base.deep, twin: base.twin
    };
  }
  function feats() {
    if (S.match < LADDER) return FEATS[S.match];
    return ['bumpers', 'wall', 'boost'];
  }
  /* ladder matches go to 7; Crown defences are quicker, to 5 */
  function winGoals() { return S.match < LADDER ? WIN_GOALS : 5; }
  function has(f) { return feats().indexOf(f) > -1; }

  function startMatch(g) {
    S.rv = rival();
    S.my = 0; S.their = 0; S.streak = 0; S.matchTime = 0;
    S.pucks = [];
    S.phase = 'card'; S.phaseT = 0;
    S.cardDur = S.match === 0 && S.defence === 0 ? 2.2 : 3.4;
    S.newThings = [];
    feats().forEach(function (f) { if (!S.seen[f]) S.newThings.push(f); });
    if (S.rv.twin && !S.seen.twin) S.newThings.push('twin');
    S.me.x = CX; S.me.y = B - 118; S.me.px = S.me.x; S.me.py = S.me.y; S.me.vx = S.me.vy = 0;
    S.ai.x = CX; S.ai.y = T + S.rv.home; S.ai.px = S.ai.x; S.ai.py = S.ai.y; S.ai.vx = S.ai.vy = 0;
    S.target = null; S.charge = 0; S.charged = false; S.recoil = 0; S.aiStun = 0; S.aiKnock = null;
    S.aiState.mode = 'def'; S.aiState.think = 0;
    g.stat('lvl', S.match < LADDER ? (S.match + 1) + '/' + LADDER : 'Crown ' + S.defence);
    g.stat('tally', '0–0');
    if (S.match > 0 || S.defence > 0) snd.card();
  }

  function beginPlay(g) {
    S.phase = 'play'; S.phaseT = 0;
    S.newThings.forEach(function (f) { S.seen[f] = true; });
    if (S.newThings.length) {
      var f = S.newThings[S.newThings.length - 1];
      S.callout = { type: f, t: 0 };
      snd.alert();
    }
    /* the first puck waits in your half: your first touch is a shot */
    serve(g, 'me', true);
    if (S.rv.twin) serve(g, 'ai', true);
  }

  function serve(g, side, quiet) {
    var r = g.rng;
    var x = CX + (side === 'me' ? 1 : -1) * (S.rv.twin ? 70 : 0) + (r() - 0.5) * 60;
    var y = side === 'me' ? MID + 92 : MID - 92;
    /* keep the spawn clear of mallets */
    var m = side === 'me' ? S.me : S.ai;
    if (Math.hypot(m.x - x, m.y - y) < MR + PR + 6) x = m.x < CX ? m.x + MR + PR + 16 : m.x - MR - PR - 16;
    x = C(x, L + PR + 40, R - PR - 40);
    var p = { x: x, y: y, vx: 0, vy: 0, trail: [], spawn: 0.5, last: '', bank: false, boosted: false, smash: false, bump: false, slow: 0, boostCd: 0, hue: 0 };
    p.vx = (r() - 0.5) * 30; p.vy = 0;
    S.pucks.push(p);
    if (!quiet) { snd.ready(); g.fx.ring(x, y, '#ffffff', 40, 0.4); }
    return p;
  }

  /* ---------- physics ---------- */
  function clampMallet(m, top) {
    if (top) { m.x = C(m.x, L + MR, R - MR); m.y = C(m.y, T + MR, MID - MR); }
    else { m.x = C(m.x, L + MR, R - MR); m.y = C(m.y, MID + MR, B - MR); }
  }

  function bumpers() { return [{ x: L + 58, y: MID, r: 17 }, { x: R - 58, y: MID, r: 17 }]; }
  function wallSeg() { return { x0: S.wall.x - 46, x1: S.wall.x + 46, y: MID, r: 6 }; }
  function boostLanes() { return [{ x0: L, x1: L + 30, y0: MID - 130, y1: MID + 130 }, { x0: R - 30, x1: R, y0: MID - 130, y1: MID + 130 }]; }

  function capSpeed(p, max) {
    var s = Math.hypot(p.vx, p.vy);
    if (s > max) { p.vx *= max / s; p.vy *= max / s; }
    return Math.min(s, max);
  }

  function malletHit(g, p, m, mvx, mvy, isMe) {
    var dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), min = MR + PR;
    if (d >= min) return false;
    if (d < 0.001) { dx = 0; dy = isMe ? -1 : 1; d = 1; }
    var nx = dx / d, ny = dy / d;
    /* a smash is too hot to hold: unless the rival has a firm grip, it knocks the mallet aside and flies on */
    if (!isMe && p.smash && (p.vx - mvx) * nx + (p.vy - mvy) * ny < 0) {
      if (g.rng() >= S.rv.grip) {
        p.ghost = 0.22; S.aiStun = 0.6; S.aiKnock = { x: -nx * 34, y: -ny * 34 };
        g.fx.text(m.x, m.y + 40, 'TOO HOT!', COL.gold, 18); g.fx.ring(m.x, m.y, COL.gold, 56, 0.35);
        g.fx.burst(m.x, m.y, S.rv.col, 14, 260, 2.6, 0.4); g.fx.shake(5, 0.2);
        snd.punch();
        return true;
      }
      g.fx.text(m.x, m.y + 40, 'SAVED!', S.rv.col, 16);
    }
    p.x = m.x + nx * min; p.y = m.y + ny * min;
    var rvx = p.vx - mvx, rvy = p.vy - mvy, vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      var e = 0.82;
      p.vx -= (1 + e) * vn * nx; p.vy -= (1 + e) * vn * ny;
      var sp = Math.hypot(p.vx, p.vy);
      /* a charged hit fires the smash, unless the puck came from behind the mallet */
      var smashing = isMe && S.charged && !(ny > 0.35 && mvy >= -20);
      if (smashing) {
        /* the smash rockets toward the top goal; where it meets the mallet bends the line a little */
        var mv = Math.hypot(mvx, mvy), ax = nx, ay = ny;
        if (mv > 40) { ax += mvx / mv * 0.5; ay += mvy / mv * 0.5; }
        var an = Math.atan2(ay, ax), ag = Math.atan2(T - 10 - p.y, CX - p.x), da = an - ag;
        while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        /* a smash always goes for a corner: the side you angle it to, or a straight hit takes the side away from the rival */
        var side = Math.abs(da) > 0.2 ? (da > 0 ? 1 : -1) : (S.ai.x < CX ? 1 : -1);
        var gx = CX + side * (GW - 22), gdx = gx - p.x, gdy = T - 10 - p.y, gl = Math.hypot(gdx, gdy);
        ax = gdx / gl; ay = gdy / gl;
        p.vx = ax * SMASHV; p.vy = ay * SMASHV; p.smash = true;
        S.charged = false; S.charge = 0; S.recoil = 0.95; S.smashes++;
        g.fx.hitstop(0.06); g.fx.shake(9, 0.3); g.fx.flash('#FFD166', 0.18);
        g.fx.spray(p.x, p.y, COL.gold, 24, Math.atan2(ay, ax), 0.9, 520, 0);
        g.fx.ring(p.x, p.y, COL.gold, 70, 0.4);
        g.fx.text(p.x, p.y - 34, 'SMASH!', COL.gold, 22);
        snd.smash(); g.buzz(30);
      } else {
        var keepSmash = p.smash && isMe;
        if (p.smash && !isMe) p.smash = false;
        capSpeed(p, keepSmash ? SMASHV : isMe ? MAXV : S.rv.shot);
        sp = Math.hypot(p.vx, p.vy);
        var k = C(sp / MAXV, 0, 1);
        if (S.hitSndT <= 0) { snd.hit(k); S.hitSndT = 0.05; }
        g.fx.burst(p.x - nx * PR, p.y - ny * PR, isMe ? COL.you : S.rv.col, 4 + Math.round(k * 8), 120 + k * 260, 2.4, 0.35);
        if (k > 0.65) g.fx.shake(2 + k * 3, 0.12);
      }
      p.last = isMe ? 'me' : 'ai'; p.bank = false; p.boosted = false; p.bump = false;
      if (isMe) { S.hits++; if (!S.firstHit) S.firstHit = true; }
      if (!isMe) p.boosted = false;
    }
    return true;
  }

  function wallBounce(g, p) {
    var e = 0.9, hit = 0, sp;
    if (p.x < L + PR) { p.x = L + PR; if (p.vx < 0) { p.vx = -p.vx * e; hit = 1; } }
    if (p.x > R - PR) { p.x = R - PR; if (p.vx > 0) { p.vx = -p.vx * e; hit = 1; } }
    var inGap = Math.abs(p.x - CX) < GW - PR * 0.3;
    if (p.y < T + PR && !inGap) { p.y = T + PR; if (p.vy < 0) { p.vy = -p.vy * e; hit = 2; } }
    if (p.y > B - PR && !inGap) { p.y = B - PR; if (p.vy > 0) { p.vy = -p.vy * e; hit = 2; } }
    /* goal posts: round so a puck at the edge of the mouth glances off */
    for (var s = -1; s <= 1; s += 2) {
      postHit(p, CX + s * GW, T); postHit(p, CX + s * GW, B);
    }
    if (hit) {
      sp = Math.hypot(p.vx, p.vy);
      if (hit === 1 && p.last === 'me') p.bank = true;
      if (S.wallSndT <= 0 && sp > 60) { snd.wall(C(sp / MAXV, 0, 1)); S.wallSndT = 0.05; }
      if (sp > 380) g.fx.burst(p.x, p.y, '#c9b8ff', 3, 120, 2, 0.25);
    }
  }
  function postHit(p, px, py) {
    var dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy), min = PR + 3;
    if (d < min && d > 0.001) {
      var nx = dx / d, ny = dy / d; p.x = px + nx * min; p.y = py + ny * min;
      var vn = p.vx * nx + p.vy * ny; if (vn < 0) { p.vx -= 1.85 * vn * nx; p.vy -= 1.85 * vn * ny; }
    }
  }

  function featureHits(g, p) {
    var i, d, nx, ny, vn;
    if (has('bumpers')) {
      var bs = bumpers();
      for (i = 0; i < bs.length; i++) {
        var b = bs[i], dx = p.x - b.x, dy = p.y - b.y; d = Math.hypot(dx, dy);
        if (d < b.r + PR && d > 0.001) {
          nx = dx / d; ny = dy / d; p.x = b.x + nx * (b.r + PR); p.y = b.y + ny * (b.r + PR);
          vn = p.vx * nx + p.vy * ny;
          if (vn < 0) {
            p.vx -= 2 * vn * nx; p.vy -= 2 * vn * ny;
            var s = Math.hypot(p.vx, p.vy), want = Math.min(MAXV, Math.max(320, s * 1.12));
            if (s > 0) { p.vx *= want / s; p.vy *= want / s; }
            b.flash = 1; S.bumpFlash[i] = 1;
            if (p.last === 'me') p.bump = true;
            snd.bumper(); g.fx.burst(b.x + nx * b.r, b.y + ny * b.r, COL.pink, 8, 220, 2.6, 0.35);
          }
        }
      }
    }
    if (has('wall')) {
      var w = wallSeg(), cx = C(p.x, w.x0, w.x1), ddx = p.x - cx, ddy = p.y - w.y; d = Math.hypot(ddx, ddy);
      if (d < w.r + PR) {
        if (d < 0.001) { ddx = 0; ddy = p.vy > 0 ? -1 : 1; d = 1; }
        nx = ddx / d; ny = ddy / d; p.x = cx + nx * (w.r + PR); p.y = w.y + ny * (w.r + PR);
        var wv = S.wall.v || 0;
        var rvx = p.vx - wv; vn = rvx * nx + p.vy * ny;
        if (vn < 0) {
          p.vx -= 1.9 * vn * nx; p.vy -= 1.9 * vn * ny;
          S.wallFlash = 1;
          if (S.wallSndT <= 0) { snd.wall(0.8); S.wallSndT = 0.05; }
          g.fx.burst(p.x - nx * PR, p.y - ny * PR, COL.violet, 6, 180, 2.4, 0.3);
        }
      }
    }
    if (has('boost')) {
      var ls = boostLanes();
      p.boostCd -= 0;
      for (i = 0; i < ls.length; i++) {
        var ln = ls[i];
        if (p.x > ln.x0 && p.x < ln.x1 + PR * 0.5 && p.y > ln.y0 && p.y < ln.y1 && p.boostCd <= 0) {
          var sp = Math.hypot(p.vx, p.vy);
          if (sp > 90) {
            var ns = Math.min(BOOSTMAX, sp * 1.45 + 120);
            /* boost runs along the lane, so it points the puck up or down the table */
            var dir = p.vy >= 0 ? 1 : -1;
            p.vy = dir * Math.max(Math.abs(p.vy), sp * 0.7);
            var s2 = Math.hypot(p.vx, p.vy); p.vx *= ns / s2; p.vy *= ns / s2;
            p.boostCd = 0.6; if (p.last === 'me') p.boosted = true;
            S.laneFlash[i] = 1;
            snd.boost(); g.fx.spray(p.x, p.y, COL.green, 12, Math.atan2(-p.vy, -p.vx), 0.6, 260, 0);
          }
        }
      }
    }
  }

  /* push the puck out of a mallet; if a rail or the other mallet holds it, the mallet gives way instead */
  function sep(p, m, top, movePuck) {
    var dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), min = MR + PR;
    if (d >= min || d < 0.001 || p.gone) return;
    if (movePuck) { p.x = C(m.x + dx / d * min, L + PR, R - PR); p.y = m.y + dy / d * min; }
    dx = p.x - m.x; dy = p.y - m.y; d = Math.hypot(dx, dy);
    if (d < min && d > 0.001) { m.x = p.x - dx / d * min; m.y = p.y - dy / d * min; clampMallet(m, top); }
  }
  function puckPair(g) {
    if (S.pucks.length < 2) return;
    var a = S.pucks[0], b = S.pucks[1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = PR * 2;
    if (d < min && d > 0.001) {
      var nx = dx / d, ny = dy / d, ov = (min - d) / 2;
      a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      var vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) { a.vx += vn * nx; a.vy += vn * ny; b.vx -= vn * nx; b.vy -= vn * ny; snd.wall(0.6); }
    }
  }

  function physics(g, dt, me0, ai0) {
    /* sub-steps: nothing moves more than 5 px per step, so nothing tunnels */
    var maxMove = Math.max(Math.hypot(S.me.x - me0.x, S.me.y - me0.y), Math.hypot(S.ai.x - ai0.x, S.ai.y - ai0.y));
    for (var i = 0; i < S.pucks.length; i++) maxMove = Math.max(maxMove, Math.hypot(S.pucks[i].vx, S.pucks[i].vy) * dt);
    var n = C(Math.ceil(maxMove / 5), 1, 24), h = dt / n;
    var mvx = (S.me.x - me0.x) / dt, mvy = (S.me.y - me0.y) / dt, avx = (S.ai.x - ai0.x) / dt, avy = (S.ai.y - ai0.y) / dt;
    var meT = { x: S.me.x, y: S.me.y }, aiT = { x: S.ai.x, y: S.ai.y };
    for (var s = 1; s <= n; s++) {
      var f = s / n;
      var mx = me0.x + (meT.x - me0.x) * f, my = me0.y + (meT.y - me0.y) * f;
      var ax = ai0.x + (aiT.x - ai0.x) * f, ay = ai0.y + (aiT.y - ai0.y) * f;
      if (has('wall')) { S.wall.t += h; var wx = CX + Math.sin(S.wall.t * 1.15) * 118; S.wall.v = (wx - S.wall.x) / h; S.wall.x = wx; }
      for (i = 0; i < S.pucks.length; i++) {
        var p = S.pucks[i];
        if (p.gone) continue;
        p.x += p.vx * h; p.y += p.vy * h;
        featureHits(g, p);
        malletHit(g, p, { x: mx, y: my }, mvx, mvy, true);
        if (!(p.ghost > 0)) malletHit(g, p, { x: ax, y: ay }, avx, avy, false);
        wallBounce(g, p);
        /* a mallet can push the puck into a bumper or the middle wall: resolve those again */
        if (has('bumpers') || has('wall')) featureHits(g, p);
        /* a puck pinned between a mallet and a wall pushes the mallet back */
        var md = Math.hypot(p.x - mx, p.y - my);
        if (md < MR + PR - 0.5) { var k = (MR + PR) / Math.max(0.001, md); mx = p.x + (mx - p.x) * k; my = p.y + (my - p.y) * k; meT.x = mx; meT.y = my; me0 = { x: mx, y: my }; }
        var ad = p.ghost > 0 ? 1e9 : Math.hypot(p.x - ax, p.y - ay);
        if (ad < MR + PR - 0.5) { var k2 = (MR + PR) / Math.max(0.001, ad); ax = p.x + (ax - p.x) * k2; ay = p.y + (ay - p.y) * k2; aiT.x = ax; aiT.y = ay; ai0 = { x: ax, y: ay }; }
        if (p.y < T - PR * 0.6) { goal(g, p, 'me'); }
        else if (p.y > B + PR * 0.6) { goal(g, p, 'ai'); }
      }
      puckPair(g);
      if (S.phase !== 'play') break;
    }
    S.me.x = meT.x; S.me.y = meT.y; clampMallet(S.me, false);
    S.ai.x = aiT.x; S.ai.y = aiT.y;
    if (S.aiKnock) { S.ai.x += S.aiKnock.x; S.ai.y += S.aiKnock.y; S.ai.vx = S.aiKnock.x * 4; S.ai.vy = S.aiKnock.y * 4; S.aiKnock = null; }
    clampMallet(S.ai, true);
    /* last word on overlaps: a clamped mallet never ends a frame inside a puck */
    for (i = 0; i < S.pucks.length; i++) { if (!(S.pucks[i].ghost > 0)) sep(S.pucks[i], S.ai, true, false); sep(S.pucks[i], S.me, false, true); }
    S.pucks = S.pucks.filter(function (p) { return !p.gone; });
  }

  /* ---------- goals and match flow ---------- */
  function goal(g, p, who) {
    if (p.gone) return;
    if (S.phase === 'matchEnd') { p.gone = true; return; }
    p.gone = true;
    var gy = who === 'me' ? T : B;
    if (who === 'me') {
      S.my++; S.goalsFor++; S.streak++;
      var mi = S.match < LADDER ? S.match : LADDER + S.defence - 1;
      var pts = 50 + 25 * mi, tags = [];
      if (p.smash) { pts += 100; tags.push('SMASH +100'); S.smashGoals++; }
      if (p.bank) { pts += 50; tags.push('BANK +50'); }
      if (p.bump) { pts += 40; tags.push('BUMPER +40'); }
      if (p.boosted) { pts += 40; tags.push('BOOST +40'); }
      if (S.streak > 1) { pts += 25 * (S.streak - 1); tags.push('STREAK x' + S.streak); }
      g.addScore(pts);
      g.fx.text(p.x, T + 70, '+' + pts, COL.gold, 26);
      if (tags.length) g.fx.text(CX, T + 104, tags.join(' · '), '#ffffff', 14);
      g.fx.burst(p.x, gy + 6, COL.you, 40, 420, 3.6, 0.8);
      g.fx.burst(p.x, gy + 6, COL.gold, 20, 300, 2.6, 0.7);
      g.fx.flash(COL.you, 0.22); g.fx.shake(8, 0.35);
      snd.goal(); g.buzz(25);
      S.banner = { text: 'GOAL!', sub: tags[0] || '', col: COL.you, t: 1.3 };
      S.lastScorer = 'me';
    } else {
      S.their++; S.goalsAgainst++; S.streak = 0;
      if (p.last === 'me') S.ownGoals = (S.ownGoals || 0) + 1;
      g.fx.burst(p.x, gy - 6, S.rv.col, 36, 380, 3.4, 0.8);
      g.fx.flash('#ff4f7b', 0.2); g.fx.shake(7, 0.3);
      snd.concede(); g.buzz(60);
      S.banner = { text: S.rv.name + ' SCORES', sub: '', col: S.rv.col, t: 1.2 };
      S.lastScorer = 'ai';
    }
    g.stat('tally', S.my + '–' + S.their);
    if (S.my >= winGoals() || S.their >= winGoals()) {
      S.phase = 'matchEnd'; S.phaseT = 0; S.pucks.forEach(function (q) { q.gone = true; });
      S.banner = null; S.callout = null;
      if (S.my >= winGoals()) winMatch(g);
      else S.lost = true;
    } else {
      S.phase = 'goal'; S.phaseT = 0; S.pendingServe = who === 'me' ? 'ai' : 'me';
    }
  }

  function winMatch(g) {
    S.beaten++;
    var mi = S.match < LADDER ? S.match : LADDER + S.defence - 1;
    var pts = 250 * (mi + 1) + 40 * (S.my - S.their) + (S.their === 0 ? 300 : 0);
    S.matchPts = pts;
    g.addScore(pts);
    g.fx.text(CX, MID - 40, '+' + pts, COL.gold, 30);
    if (S.match === LADDER - 1) {
      g.addScore(2000); S.matchPts += 2000; S.won = true; S.crowned = true;
      snd.crown(); g.fx.flash(COL.gold, 0.4); g.fx.shake(10, 0.5);
      for (var i = 0; i < 5; i++) g.fx.burst(60 + i * 70, MID - 60 + (i % 2) * 60, i % 2 ? COL.gold : COL.pink, 26, 380, 3.4, 1.1);
    } else {
      snd.matchWin(); g.fx.flash(COL.gold, 0.2);
      g.fx.burst(CX, MID, COL.gold, 40, 420, 3.4, 0.9);
    }
  }

  function nextMatch(g) {
    if (S.match < LADDER - 1) S.match++;
    else { S.match = LADDER; S.defence++; }
    startMatch(g);
  }

  function endRun(g) {
    var stageTxt = S.match < LADDER ? 'Match ' + (S.match + 1) + ' of ' + LADDER : 'Crown defence ' + S.defence;
    var msg;
    if (S.won) msg = 'You took the Puck Crown and beat ' + (S.beaten - LADDER) + ' challenger' + (S.beaten - LADDER === 1 ? '' : 's') + '. ' + S.rv.name + ' won ' + S.their + '–' + S.my + '.';
    else msg = S.rv.name + ' won ' + S.their + '–' + S.my + '. ' + (S.match === 0 ? 'Hit the puck into the top goal. Charge a smash to beat the goalie later.' : 'Next time: ' + (S.match >= 2 ? 'hold still in the smash zone for a fast shot.' : 'bank shots off the walls fool rivals.'));
    g.over({
      title: S.won ? 'Crown lost' : 'Match lost',
      message: msg,
      stats: [['Reached', stageTxt], ['Rivals beaten', S.beaten], ['Goals', S.goalsFor + '–' + S.goalsAgainst], ['Smash goals', S.smashGoals]],
      delay: 300
    });
  }

  /* ---------- the rival's brain ---------- */
  function predictX(p, yLine) {
    if ((yLine - p.y) * p.vy <= 0 || Math.abs(p.vy) < 1) return p.x;
    var t = (yLine - p.y) / p.vy, x = p.x + p.vx * t, lo = L + PR, hi = R - PR, span = hi - lo;
    var u = (x - lo) % (2 * span); if (u < 0) u += 2 * span;
    return u <= span ? lo + u : hi - (u - span);
  }

  function aiThink(g, dt) {
    var rv = S.rv, A = S.aiState, m = S.ai, r = g.rng;
    A.think -= dt;
    if (A.think > 0) return;
    A.think = rv.react * (0.75 + r() * 0.5);
    if (!S.pucks.length) { A.mode = 'def'; A.tx = CX; A.ty = T + rv.home; return; }
    /* pick the puck that matters most */
    var best = null, bestV = -1e9;
    S.pucks.forEach(function (p) {
      var v = 0;
      if (p.y < MID) v += 600 - (p.y - T);
      if (p.vy < -40) v += 400 + (-p.vy) * 0.3 - (p.y - T) * 0.5;
      if (v > bestV) { bestV = v; best = p; }
    });
    var p = best, sp = Math.hypot(p.vx, p.vy);
    /* look a little ahead */
    var lead = C(rv.react * 0.6, 0.04, 0.2), fx = p.x + p.vx * lead, fy = p.y + p.vy * lead;
    var canAttack = fy < MID - 6 && fy > T + 8 && (sp < rv.atkMax || p.vy > 120) && (p.y - T) < rv.deep;
    /* most rivals back off to the goal when your smash is charged; the striker never does */
    var wary = S.charged && rv.id !== 'volt' && rv.id !== 'rook' && p.y > MID - 70;
    if (wary) canAttack = false;
    var incoming = p.vy < -60 && p.y > T + 60;
    if (incoming && sp > rv.atkMax * 0.9) canAttack = false;
    if (canAttack) {
      if (A.mode !== 'atk') {
        A.mode = 'atk'; A.atkT = 0;
        A.aimX = CX + (r() - 0.5) * 2 * (GW - 18) + (r() - 0.5) * rv.err;
        A.bank = r() < rv.bank ? (r() < 0.5 ? -1 : 1) : 0;
        A.pick = S.pucks.indexOf(p);
      }
      var gx = A.aimX, gy = B + 20;
      if (A.bank) gx = A.bank < 0 ? 2 * (L + PR) - gx : 2 * (R - PR) - gx;
      var dx = gx - fx, dy = gy - fy, dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
      var bx = fx - dx * (MR + PR + 10), by = fy - dy * (MR + PR + 10);
      var rel = (m.x - fx) * dx + (m.y - fy) * dy, lat = Math.abs((m.x - fx) * -dy + (m.y - fy) * dx);
      if ((rel < -(MR + PR) * 0.55 && lat < 18) || A.atkT > 1.4) {
        A.tx = fx + dx * 70; A.ty = fy + dy * 70; A.strike = true;
      } else if (rel > -4) {
        /* the mallet is on the wrong side of the puck: go round it */
        var sd = ((m.x - fx) * -dy + (m.y - fy) * dx) >= 0 ? 1 : -1;
        A.tx = fx + -dy * sd * (MR + PR + 16) - dx * 20; A.ty = fy + dx * sd * (MR + PR + 16) - dy * 20; A.strike = false;
        if (A.ty < T + MR) { A.tx = bx; A.ty = by; }
      } else { A.tx = bx; A.ty = by; A.strike = false; }
    } else {
      A.mode = 'def'; A.strike = false;
      var hy = T + rv.home, tx;
      if (p.vy < -20) tx = predictX(p, hy);
      else tx = CX + (p.x - CX) * 0.5;
      tx += (r() - 0.5) * rv.err * 0.6;
      A.tx = C(tx, CX - GW - 26, CX + GW + 26);
      A.ty = hy;
      /* the goalie hugs its line; others step toward a slow puck */
      if (rv.deep > 900 && p.y < MID && sp < 200 && !wary) A.ty = Math.min(hy + 40, p.y - MR - PR - 10);
    }
  }

  function aiMove(g, dt) {
    var rv = S.rv, A = S.aiState, m = S.ai;
    if (S.aiStun > 0) {
      /* knocked aside by a smash: it slides and cannot steer for a moment */
      S.aiStun -= dt; m.vx *= Math.exp(-dt * 8); m.vy *= Math.exp(-dt * 8);
      m.x += m.vx * dt; m.y += m.vy * dt; clampMallet(m, true); A.think = 0;
      return;
    }
    if (A.mode === 'atk') A.atkT += dt;
    var ty = C(A.ty, T + MR, MID - MR), tx = C(A.tx, L + MR, R - MR);
    var dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
    var top = A.strike ? rv.strike : rv.spd;
    var want = Math.min(top, d * 9);
    var wvx = d > 0.5 ? dx / d * want : 0, wvy = d > 0.5 ? dy / d * want : 0;
    var acc = (A.strike ? rv.acc * 1.6 : rv.acc) * dt;
    var ddx = wvx - m.vx, ddy = wvy - m.vy, dd = Math.hypot(ddx, ddy);
    if (dd > acc) { ddx *= acc / dd; ddy *= acc / dd; }
    m.vx += ddx; m.vy += ddy;
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (m.y <= T + MR || m.y >= MID - MR) m.vy *= 0.3;
    clampMallet(m, true);
  }

  /* ---------- your mallet ---------- */
  function meMove(g, dt) {
    var m = S.me, k = g.keys, ax = 0, ay = 0;
    if (k.ArrowLeft || k.KeyA) ax -= 1; if (k.ArrowRight || k.KeyD) ax += 1;
    if (k.ArrowUp || k.KeyW) ay -= 1; if (k.ArrowDown || k.KeyS) ay += 1;
    var cap = S.recoil > 0 ? 430 : 2600;
    if (ax || ay) {
      S.target = null;
      var l = Math.hypot(ax, ay), top = S.recoil > 0 ? 320 : 620;
      S.kv.x = TA.lerp(S.kv.x, ax / l * top, C(dt * 14, 0, 1)); S.kv.y = TA.lerp(S.kv.y, ay / l * top, C(dt * 14, 0, 1));
    } else { S.kv.x *= Math.exp(-dt * 16); S.kv.y *= Math.exp(-dt * 16); }
    if (S.target) {
      var tx = C(S.target.x, L + MR, R - MR), ty = C(S.target.y, MID + MR, B - MR);
      var dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy), mv = cap * dt;
      if (d > mv) { dx *= mv / d; dy *= mv / d; }
      m.x += dx; m.y += dy;
    } else if (Math.abs(S.kv.x) + Math.abs(S.kv.y) > 1) {
      m.x += S.kv.x * dt; m.y += S.kv.y * dt;
    }
    clampMallet(m, false);
  }

  function chargeUpdate(g, dt, moved) {
    var sp = moved / Math.max(dt, 1e-4);
    S.speed = TA.lerp(S.speed, sp, C(dt * 12, 0, 1));
    var inZone = S.me.y < ZONE;
    if (S.recoil > 0) { S.recoil -= dt; S.charge = 0; S.still = 0; return; }
    if (S.charged) {
      if (S.me.y > ZONE + 12) { S.charged = false; S.charge = 0; g.sfx('miss'); g.fx.text(S.me.x, S.me.y - 40, 'charge lost', '#9aa3c7', 12); }
      return;
    }
    if (inZone && S.speed < 40) {
      S.still += dt;
      if (S.still > 0.18) {
        var before = S.charge;
        S.charge = Math.min(1, S.charge + dt / 0.6);
        if (Math.floor(before * 5) !== Math.floor(S.charge * 5)) snd.charge(S.charge);
        if (S.charge >= 1) {
          S.charged = true; S.charges++;
          g.sfx('power'); g.fx.ring(S.me.x, S.me.y, COL.gold, 52, 0.4);
          if (!S.seen.smash) { S.seen.smash = true; S.callout = { type: 'smash', t: 0 }; }
        }
      }
    } else {
      S.still = 0;
      S.charge = Math.max(0, S.charge - dt * (inZone ? 2.2 : 4));
    }
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    clock += dt;
    S.hitSndT = (S.hitSndT || 0) - dt; S.wallSndT = (S.wallSndT || 0) - dt;
    S.phaseT += dt; S.totalTime += dt;
    if (S.callout) { S.callout.t += dt; if (S.callout.t > 4.2) S.callout = null; }
    if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
    decayFlashes(dt);
    var me0 = { x: S.me.x, y: S.me.y }, ai0 = { x: S.ai.x, y: S.ai.y };
    if (S.phase === 'card') {
      /* the very first card was on screen while the game waited for a touch */
      if (!S.firstSkip && S.match === 0 && S.defence === 0) { S.firstSkip = true; S.phaseT = Math.max(S.phaseT, S.cardDur - 0.45); }
      if (S.phaseT >= S.cardDur) beginPlay(g);
      return;
    }
    meMove(g, dt);
    chargeUpdate(g, dt, Math.hypot(S.me.x - me0.x, S.me.y - me0.y));
    if (S.phase === 'play') {
      S.matchTime += dt;
      aiThink(g, dt); aiMove(g, dt);
      for (var i = 0; i < S.pucks.length; i++) {
        var p = S.pucks[i];
        p.vx *= Math.exp(-0.16 * dt); p.vy *= Math.exp(-0.16 * dt);
        if (p.spawn > 0) p.spawn -= dt;
        if (p.ghost > 0) p.ghost -= dt;
        p.boostCd -= dt;
        if (p.smash && Math.hypot(p.vx, p.vy) < 520) p.smash = false;
        /* a puck that rests too long drifts toward the middle (the table's air) */
        var spd = Math.hypot(p.vx, p.vy);
        if (spd < 26) p.slow += dt; else p.slow = 0;
        if (p.slow > (p.y < MID ? 2.2 : 3.2)) { p.vy += (p.y > MID ? -1 : 1) * 150; p.vx += (CX - p.x) * 0.4; p.slow = 0; snd.tick(); }
      }
      physics(g, dt, me0, ai0);
      for (i = 0; i < S.pucks.length; i++) {
        var q = S.pucks[i];
        q.trail.push({ x: q.x, y: q.y });
        if (q.trail.length > 12) q.trail.shift();
      }
      if (S.rv.twin && S.phase === 'play' && S.pucks.length < 2 && !S.pendingTwin) { S.pendingTwin = 1.0; }
      if (S.pendingTwin) { S.pendingTwin -= dt; if (S.pendingTwin <= 0) { S.pendingTwin = 0; if (S.pucks.length < 2) serve(g, S.lastScorer === 'me' ? 'ai' : 'me'); } }
    } else if (S.phase === 'goal') {
      aiThinkIdle(g, dt);
      if (S.phaseT > 0.95) {
        S.phase = 'play';
        serve(g, S.pendingServe);
      }
    } else if (S.phase === 'matchEnd') {
      aiThinkIdle(g, dt);
      var dur = S.lost ? 1.4 : S.crowned ? 5.2 : 2.6;
      if (S.phaseT > dur) {
        if (S.lost) { S.phase = 'over'; endRun(g); }
        else { S.crowned = false; nextMatch(g); }
      }
    }
  }
  function aiThinkIdle(g, dt) {
    var m = S.ai, ty = T + S.rv.home;
    m.x = TA.lerp(m.x, CX, C(dt * 3, 0, 1)); m.y = TA.lerp(m.y, ty, C(dt * 3, 0, 1)); m.vx = m.vy = 0;
    S.aiState.mode = 'def'; S.aiState.think = 0.2; S.aiStun = 0;
  }
  function decayFlashes(dt) {
    S.bumpFlash = S.bumpFlash || [0, 0]; S.laneFlash = S.laneFlash || [0, 0];
    for (var i = 0; i < 2; i++) { S.bumpFlash[i] = Math.max(0, S.bumpFlash[i] - dt * 4); S.laneFlash[i] = Math.max(0, S.laneFlash[i] - dt * 3); }
    S.wallFlash = Math.max(0, (S.wallFlash || 0) - dt * 4);
  }

  /* ---------- drawing ---------- */
  var tableCache = null;
  function tableLayer() {
    if (tableCache) return tableCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, T, 0, B);
    gr.addColorStop(0, '#120f2a'); gr.addColorStop(0.5, '#0c1226'); gr.addColorStop(1, '#0a1a2a');
    x.fillStyle = gr; TA.rrect(x, L, T, R - L, B - T, 18); x.fill();
    /* air holes */
    x.fillStyle = 'rgba(160,180,255,0.10)';
    for (var yy = T + 14; yy < B - 6; yy += 18) for (var xx = L + 14 + ((yy - T) / 18 % 2) * 9; xx < R - 6; xx += 18) { x.beginPath(); x.arc(xx, yy, 1.3, 0, TAU); x.fill(); }
    /* goal creases */
    x.lineWidth = 2;
    x.strokeStyle = 'rgba(244,114,182,0.35)'; x.beginPath(); x.arc(CX, T, GW + 26, 0, Math.PI); x.stroke();
    x.strokeStyle = 'rgba(53,217,242,0.35)'; x.beginPath(); x.arc(CX, B, GW + 26, Math.PI, TAU); x.stroke();
    /* centre line and circle */
    x.strokeStyle = 'rgba(139,92,246,0.55)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(L, MID); x.lineTo(R, MID); x.stroke();
    x.strokeStyle = 'rgba(139,92,246,0.4)'; x.lineWidth = 2;
    x.beginPath(); x.arc(CX, MID, 52, 0, TAU); x.stroke();
    x.fillStyle = 'rgba(139,92,246,0.5)'; x.beginPath(); x.arc(CX, MID, 5, 0, TAU); x.fill();
    tableCache = c; return c;
  }

  var stars = null;
  function drawBack(ctx) {
    ctx.fillStyle = '#080A12'; ctx.fillRect(0, 0, W, H);
    if (!stars) { stars = []; var r = TA.rng(77); for (var i = 0; i < 50; i++) stars.push({ x: r() * W, y: r() * H, s: 0.5 + r() * 1.3, p: r() * 6 }); }
    glow(ctx, 70 + Math.sin(clock * 0.3) * 40, 120, 220, '#2a1a6a', 0.5);
    glow(ctx, 330 + Math.cos(clock * 0.25) * 40, 560, 240, '#0e3a5a', 0.5);
    ctx.fillStyle = '#ffffff';
    for (var j = 0; j < stars.length; j++) { var st = stars[j]; ctx.globalAlpha = 0.2 + 0.25 * Math.sin(clock * 1.4 + st.p); ctx.fillRect(st.x, st.y, st.s, st.s); }
    ctx.globalAlpha = 1;
  }

  function drawTable(g, ctx) {
    ctx.drawImage(tableLayer(), 0, 0);
    var rc = S && S.rv ? S.rv.col : COL.pink;
    /* air shimmer */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var sy = T + ((clock * 60) % (B - T));
    var sg = ctx.createLinearGradient(0, sy - 50, 0, sy + 50);
    sg.addColorStop(0, 'rgba(77,141,255,0)'); sg.addColorStop(0.5, 'rgba(77,141,255,0.06)'); sg.addColorStop(1, 'rgba(77,141,255,0)');
    ctx.fillStyle = sg; ctx.fillRect(L, Math.max(T, sy - 50), R - L, 100);
    ctx.restore();
    /* smash zone */
    var zc = S && S.charged ? COL.gold : 'rgba(255,209,102,0.38)';
    ctx.save();
    ctx.setLineDash([8, 8]); ctx.lineDashOffset = -clock * 20;
    ctx.strokeStyle = zc; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L + 8, ZONE); ctx.lineTo(R - 8, ZONE); ctx.stroke();
    ctx.restore();
    if (S && S.charge > 0 && !S.charged) { ctx.fillStyle = 'rgba(255,209,102,' + (0.05 * S.charge) + ')'; ctx.fillRect(L, MID, R - L, ZONE - MID); }
    var zoneLabelBusy = S && (S.charge > 0.05 || S.charged || S.recoil > 0) && Math.abs(S.me.x - (R - 48)) < 110 && Math.abs(S.me.y + MR + 20 - (ZONE - 10)) < 24;
    /* on a first run the kit's coach tip sits over this label */
    if (!zoneLabelBusy && !g.coachUp) TA.text(ctx, 'SMASH ZONE', R - 48, ZONE - 10, 9, 'rgba(255,209,102,0.55)', 'center', '800');
    /* rails */
    ctx.lineWidth = 6; ctx.strokeStyle = hexA(COL.violet, 0.25); TA.rrect(ctx, L - 3, T - 3, R - L + 6, B - T + 6, 20); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#a58bff'; TA.rrect(ctx, L, T, R - L, B - T, 18); ctx.stroke();
    /* goals */
    drawGoal(ctx, T, rc, -1);
    drawGoal(ctx, B, COL.you, 1);
    if (!S) return;
    if (has('boost')) drawLanes(ctx);
    if (has('bumpers')) drawBumpers(ctx);
    if (has('wall')) drawWall(ctx);
  }
  function drawGoal(ctx, y, col, dir) {
    ctx.fillStyle = '#05060c'; ctx.fillRect(CX - GW, y - (dir < 0 ? 14 : 0), GW * 2, 14);
    glow(ctx, CX, y, 90, col, 0.35 + 0.1 * Math.sin(clock * 3));
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(CX - GW, y); ctx.lineTo(CX + GW, y); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(CX - GW, y, 5, 0, TAU); ctx.arc(CX + GW, y, 5, 0, TAU); ctx.fill();
  }
  function drawBumpers(ctx) {
    var bs = bumpers();
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], f = S.bumpFlash ? S.bumpFlash[i] : 0;
      glow(ctx, b.x, b.y, 40 + f * 20, COL.pink, 0.5 + f * 0.5);
      ctx.fillStyle = '#2a0f22'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + f * 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = f > 0.1 ? '#ffffff' : COL.pink; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = COL.pink; ctx.beginPath(); ctx.arc(b.x, b.y, 6 + Math.sin(clock * 4 + i) * 1.5, 0, TAU); ctx.fill();
    }
  }
  function drawWall(ctx) {
    var w = wallSeg(), f = S.wallFlash || 0;
    glow(ctx, w.x0 + 46, w.y, 70, COL.violet, 0.5 + f * 0.4);
    ctx.lineCap = 'round';
    ctx.strokeStyle = hexA(COL.violet, 0.5); ctx.lineWidth = w.r * 2 + 6;
    ctx.beginPath(); ctx.moveTo(w.x0, w.y); ctx.lineTo(w.x1, w.y); ctx.stroke();
    ctx.strokeStyle = f > 0.1 ? '#ffffff' : '#c4b0ff'; ctx.lineWidth = w.r * 2;
    ctx.beginPath(); ctx.moveTo(w.x0, w.y); ctx.lineTo(w.x1, w.y); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  function drawLanes(ctx) {
    var ls = boostLanes();
    for (var i = 0; i < ls.length; i++) {
      var ln = ls[i], f = S.laneFlash ? S.laneFlash[i] : 0;
      ctx.fillStyle = 'rgba(163,230,53,' + (0.08 + f * 0.2) + ')'; ctx.fillRect(ln.x0, ln.y0, ln.x1 - ln.x0, ln.y1 - ln.y0);
      ctx.strokeStyle = 'rgba(163,230,53,0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(ln.x0 + 0.5, ln.y0, ln.x1 - ln.x0 - 1, ln.y1 - ln.y0);
      var cx = (ln.x0 + ln.x1) / 2;
      for (var k = 0; k < 6; k++) {
        var ph = (clock * 1.6 + k / 6) % 1;
        var yUp = ln.y0 + 10 + (1 - ph) * (ln.y1 - ln.y0 - 20) * 0.5, yDn = MID + 5 + ph * (ln.y1 - MID - 15);
        ctx.globalAlpha = 0.25 + 0.6 * Math.sin(ph * Math.PI);
        ctx.strokeStyle = COL.green; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(cx - 7, yUp + 5); ctx.lineTo(cx, yUp - 2); ctx.lineTo(cx + 7, yUp + 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 7, yDn - 5); ctx.lineTo(cx, yDn + 2); ctx.lineTo(cx + 7, yDn - 5); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawMallet(ctx, x, y, col, opts) {
    opts = opts || {};
    var r = opts.r || MR, s = r / MR;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x + 3 * s, y + 5 * s, r, r * 0.92, 0, 0, TAU); ctx.fill();
    glow(ctx, x, y, r * 2.1, col, opts.dim ? 0.25 : 0.55);
    var gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, hexA(col, 0.35));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = opts.dim ? hexA(col, 0.5) : '#ffffff'; ctx.lineWidth = 2 * s; ctx.stroke();
    /* the knob */
    ctx.fillStyle = '#0b0f1e'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5 * s; ctx.stroke();
    if (opts.face) drawFace(ctx, x, y, s, col, opts.face, opts.look || { x: 0, y: 1 }, opts.mood || 0);
    else { ctx.fillStyle = hexA(col, 0.9); ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, TAU); ctx.fill(); }
  }
  /* each rival's knob is a face: eyes that follow the puck, and a style mark */
  function drawFace(ctx, x, y, s, col, face, look, mood) {
    var ll = Math.hypot(look.x, look.y) || 1, lx = look.x / ll * 2.2 * s, ly = look.y / ll * 2.2 * s;
    var ex = 5.2 * s, ey = -1 * s;
    ctx.fillStyle = '#ffffff';
    if (face === 'visor') {
      ctx.fillStyle = hexA(col, 0.9); TA.rrect(ctx, x - 10 * s, y - 5 * s, 20 * s, 7 * s, 3 * s); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 6 * s + lx * 1.5, y - 3 * s, 4 * s, 3 * s); ctx.fillRect(x + 2 * s + lx * 1.5, y - 3 * s, 4 * s, 3 * s);
    } else {
      ctx.beginPath(); ctx.arc(x - ex, y + ey, 4 * s, 0, TAU); ctx.arc(x + ex, y + ey, 4 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0b0f1e';
      ctx.beginPath(); ctx.arc(x - ex + lx, y + ey + ly, 2 * s, 0, TAU); ctx.arc(x + ex + lx, y + ey + ly, 2 * s, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = col; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
    if (face === 'slant') { ctx.beginPath(); ctx.moveTo(x - 9 * s, y - 8 * s); ctx.lineTo(x - 2 * s, y - 6 * s); ctx.moveTo(x + 9 * s, y - 8 * s); ctx.lineTo(x + 2 * s, y - 6 * s); ctx.stroke(); }
    if (face === 'bolt') { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + 1 * s, y - 14 * s); ctx.lineTo(x - 4 * s, y - 7 * s); ctx.lineTo(x, y - 7 * s); ctx.lineTo(x - 2 * s, y - 2 * s); ctx.lineTo(x + 4 * s, y - 9 * s); ctx.lineTo(x, y - 9 * s); ctx.closePath(); ctx.fill(); }
    if (face === 'split') { ctx.strokeStyle = hexA('#ffffff', 0.5); ctx.beginPath(); ctx.moveTo(x, y - 12 * s); ctx.lineTo(x, y + 12 * s); ctx.stroke(); }
    if (face === 'crown') {
      ctx.fillStyle = COL.gold; ctx.beginPath();
      ctx.moveTo(x - 9 * s, y - 7 * s); ctx.lineTo(x - 9 * s, y - 14 * s); ctx.lineTo(x - 4.5 * s, y - 10 * s); ctx.lineTo(x, y - 16 * s); ctx.lineTo(x + 4.5 * s, y - 10 * s); ctx.lineTo(x + 9 * s, y - 14 * s); ctx.lineTo(x + 9 * s, y - 7 * s); ctx.closePath(); ctx.fill();
    }
    /* mouth: a grin when ahead, a flat line when level, a frown when behind */
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    if (mood > 0) ctx.arc(x, y + 3 * s, 4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (mood < 0) ctx.arc(x, y + 9 * s, 4 * s, 1.15 * Math.PI, 1.85 * Math.PI);
    else { ctx.moveTo(x - 3.5 * s, y + 6 * s); ctx.lineTo(x + 3.5 * s, y + 6 * s); }
    ctx.stroke(); ctx.lineCap = 'butt';
  }

  function drawPuck(ctx, p) {
    var col = p.smash ? COL.gold : p.boosted ? COL.green : '#ffffff';
    var sp = Math.hypot(p.vx, p.vy);
    for (var i = 0; i < p.trail.length; i++) {
      var tp = p.trail[i], a = (i + 1) / p.trail.length;
      ctx.globalAlpha = a * C(sp / 900, 0.1, 0.6);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tp.x, tp.y, PR * (0.4 + 0.6 * a), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    glow(ctx, p.x, p.y, PR * 3, col, 0.7);
    ctx.fillStyle = '#05060c'; ctx.beginPath(); ctx.arc(p.x + 2, p.y + 3, PR, 0, TAU); ctx.fill();
    var spawnA = p.spawn > 0 ? 1 - p.spawn / 0.5 : 1;
    ctx.globalAlpha = 0.4 + 0.6 * spawnA;
    ctx.fillStyle = '#1b2140'; ctx.beginPath(); ctx.arc(p.x, p.y, PR, 0, TAU); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, PR * 0.42, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw(g, ctx) {
    drawBack(ctx);
    drawTable(g, ctx);
    if (!S) return;
    var i;
    /* aim hint: the first time, show where to send it */
    var rv = S.rv, lead = S.my - S.their;
    var look = { x: 0, y: 1 };
    if (S.pucks.length) { look.x = S.pucks[0].x - S.ai.x; look.y = S.pucks[0].y - S.ai.y; }
    var aiR = S.phase === 'matchEnd' && !S.lost ? MR * (1 - C(S.phaseT * 1.5, 0, 0.6)) : MR;
    drawMallet(ctx, S.ai.x, S.ai.y, rv.col, { face: rv.face, look: look, mood: -lead > 0 ? 1 : -lead < 0 ? -1 : 0, r: aiR, dim: (S.phase === 'matchEnd' && !S.lost) || S.aiStun > 0 });
    if (S.aiStun > 0) {
      /* dizzy stars after a smash knocked it aside */
      ctx.fillStyle = COL.gold;
      for (i = 0; i < 3; i++) {
        var sa = clock * 9 + i * TAU / 3, sx = S.ai.x + Math.cos(sa) * (MR + 6), sy = S.ai.y - 6 + Math.sin(sa) * 9;
        ctx.beginPath(); for (var k = 0; k < 10; k++) { var rr = k % 2 ? 2 : 5, aa = k * Math.PI / 5; ctx.lineTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr); } ctx.closePath(); ctx.fill();
      }
    }
    for (i = 0; i < S.pucks.length; i++) drawPuck(ctx, S.pucks[i]);
    /* your mallet: charge ring, smash glow, recoil dim */
    var m = S.me;
    if (S.charge > 0 || S.charged) {
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(m.x, m.y, MR + 9, -Math.PI / 2, -Math.PI / 2 + TAU * (S.charged ? 1 : S.charge)); ctx.stroke();
      if (S.charged) { glow(ctx, m.x, m.y, MR * 3 + Math.sin(clock * 12) * 6, COL.gold, 0.6); }
    }
    drawMallet(ctx, m.x, m.y, S.charged ? COL.gold : COL.you, { dim: S.recoil > 0 });
    if (S.recoil > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(m.x, m.y, MR + 6, -Math.PI / 2, -Math.PI / 2 + TAU * (S.recoil / 0.95)); ctx.stroke();
    }
  }

  /* ---------- HUD and cards ---------- */
  function drawHud(g, ctx) {
    var rv = S.rv;
    /* top band */
    ctx.fillStyle = 'rgba(8,10,18,0.75)'; ctx.fillRect(0, 0, W, T - 8);
    drawMallet(ctx, 30, 28, rv.col, { r: 15, face: rv.face, look: { x: 0, y: 1 } });
    TA.text(ctx, rv.name, 52, 21, 14, rv.col, 'left', '900');
    TA.text(ctx, S.match < LADDER ? rv.title : 'Crown defence ' + S.defence, 52, 38, 10.5, '#9aa3c7', 'left', '700');
    /* the score, big in the middle */
    TA.text(ctx, String(S.my), CX - 26, 27, 30, COL.you, 'center', '900');
    TA.text(ctx, ':', CX, 25, 24, '#5d6690', 'center', '900');
    TA.text(ctx, String(S.their), CX + 26, 27, 30, rv.col, 'center', '900');
    /* pips to 7 */
    for (var i = 0, wg = winGoals(); i < wg; i++) {
      ctx.fillStyle = i < S.my ? COL.you : 'rgba(255,255,255,0.14)';
      ctx.fillRect(CX - 70 + i * 9, 48, 6, 4);
      ctx.fillStyle = i < S.their ? rv.col : 'rgba(255,255,255,0.14)';
      ctx.fillRect(CX + 70 - 6 - i * 9, 48, 6, 4);
    }
    /* the ladder, top right */
    var lx = R - 8 - (LADDER - 1) * 14;
    for (i = 0; i < LADDER; i++) {
      var x = lx + i * 14, done = i < S.match || S.match >= LADDER, cur = i === S.match;
      if (i === LADDER - 1) {
        ctx.fillStyle = done ? COL.gold : cur ? COL.gold : 'rgba(255,209,102,0.3)';
        crown(ctx, x, 22, cur ? 1.1 : 0.85);
      } else {
        ctx.fillStyle = done ? RIVALS[i].col : cur ? '#ffffff' : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(x, 22, cur ? 5 : 3.6, 0, TAU); ctx.fill();
      }
    }
    TA.text(ctx, S.match < LADDER ? 'MATCH ' + (S.match + 1) + '/' + LADDER : 'CROWN HELD', R - 8, 40, 10.5, '#c9d6ff', 'right', '800');
    if (S.streak > 1) TA.text(ctx, 'STREAK x' + S.streak, R - 8, 53, 10, COL.gold, 'right', '800');
  }
  function crown(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x - 7 * s, y + 5 * s); ctx.lineTo(x - 7 * s, y - 4 * s); ctx.lineTo(x - 3.5 * s, y); ctx.lineTo(x, y - 6 * s); ctx.lineTo(x + 3.5 * s, y); ctx.lineTo(x + 7 * s, y - 4 * s); ctx.lineTo(x + 7 * s, y + 5 * s); ctx.closePath(); ctx.fill();
  }

  function drawCard(g, ctx) {
    var t = S.phaseT, dur = S.cardDur, a = C(t * 4, 0, 1) * C((dur - t) / 0.3, 0, 1);
    if (!g.begun) a = 1;
    var rv = S.rv;
    ctx.fillStyle = 'rgba(4,5,12,' + (0.72 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    var slide = (1 - TA.ease(t * 2.5)) * 30;
    TA.text(ctx, S.match < LADDER ? 'MATCH ' + (S.match + 1) + ' OF ' + LADDER : 'CROWN DEFENCE ' + S.defence, CX, 122 - slide, 14, '#dfe6ff', 'center', '800');
    /* the rival, big, bobbing */
    var by = 200 + Math.sin(clock * 3) * 4;
    glow(ctx, CX, by, 120, rv.col, 0.5);
    drawMallet(ctx, CX, by, rv.col, { r: 50, face: rv.face, look: { x: Math.sin(clock * 1.7), y: 1 }, mood: 1 });
    TA.text(ctx, 'vs ' + rv.name, CX, 280, 34, rv.col, 'center', '900');
    TA.text(ctx, rv.title, CX, 310, 14, '#ffffff', 'center', '700');
    TA.text(ctx, rv.line, CX, 334, 12.5, '#c9d6ff', 'center', '600');
    TA.text(ctx, 'First to ' + winGoals() + ' goals wins', CX, 360, 13, COL.gold, 'center', '800');
    /* the ladder road */
    var y = 400, x0 = CX - 125;
    for (var i = 0; i < LADDER; i++) {
      var x = x0 + i * 50, done = i < S.match || S.match >= LADDER, cur = i === S.match;
      if (i < LADDER - 1) { ctx.strokeStyle = done ? RIVALS[i].col : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 10, y); ctx.lineTo(x + 40, y); ctx.stroke(); }
      if (i === LADDER - 1) { ctx.fillStyle = done || cur ? COL.gold : 'rgba(255,209,102,0.35)'; crown(ctx, x, y, cur ? 1.7 : 1.3); }
      else { ctx.fillStyle = done ? RIVALS[i].col : cur ? '#ffffff' : 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.arc(x, y, cur ? 9 : 6.5, 0, TAU); ctx.fill(); }
      if (cur && i < LADDER - 1) { ctx.strokeStyle = rv.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14 + Math.sin(clock * 6) * 2, 0, TAU); ctx.stroke(); }
    }
    TA.text(ctx, 'Beat the Champion to take the Puck Crown', CX, 428, 11.5, '#9aa3c7', 'center', '700');
    /* the new thing on this table */
    if (S.newThings.length) {
      var f = S.newThings[S.newThings.length - 1], info = INTRO[f];
      var yy = 456, fc = f === 'bumpers' ? COL.pink : f === 'wall' ? COL.violet : f === 'boost' ? COL.green : COL.violet;
      var nl = wrapLines(ctx, info.text, W - 90, 12).length;
      ctx.fillStyle = 'rgba(17,21,34,0.95)'; TA.rrect(ctx, 34, yy, W - 68, 40 + nl * 15, 12); ctx.fill();
      ctx.strokeStyle = fc; ctx.lineWidth = 2; ctx.stroke();
      TA.text(ctx, 'NEW ON THE TABLE · ' + info.name, CX, yy + 20, 13, fc, 'center', '900');
      wrapText(ctx, info.text, CX, yy + 41, W - 90, 15, 12, '#dfe6ff');
    }
    if (g.begun && t > 0.5) TA.text(ctx, isTouch() ? 'Tap to face off' : 'Click or press Space to face off', CX, 548, 12, '#7a84ad', 'center', '700');
    ctx.globalAlpha = 1;
  }

  function wrapLines(ctx, str, maxW, size) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; } else line = test;
    }
    lines.push(line);
    return lines;
  }
  function wrapText(ctx, str, x, y, maxW, lh, size, color) {
    var lines = wrapLines(ctx, str, maxW, size);
    for (var j = 0; j < lines.length; j++) TA.text(ctx, lines[j], x, y + j * lh, size, color, 'center', '600');
    return y + lines.length * lh;
  }

  function drawCallout(g, ctx) {
    var c = S.callout; if (!c) return;
    var info = INTRO[c.type], al = C(c.t / 0.2, 0, 1) * C((4.2 - c.t) / 0.4, 0, 1);
    var col = c.type === 'smash' ? COL.gold : c.type === 'bumpers' ? COL.pink : c.type === 'boost' ? COL.green : COL.violet;
    var y0 = MID - 150 + (1 - TA.ease(c.t * 4)) * -16;
    ctx.globalAlpha = al;
    var nl = wrapLines(ctx, info.text, W - 84, 12).length;
    ctx.fillStyle = 'rgba(8,10,18,0.88)'; TA.rrect(ctx, 30, y0, W - 60, 38 + nl * 15, 12); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, (c.type === 'smash' ? 'YOU CAN SMASH · ' : 'NEW · ') + info.name, CX, y0 + 18, 14, col, 'center', '900');
    wrapText(ctx, info.text, CX, y0 + 39, W - 84, 15, 12, '#dfe6ff');
    ctx.globalAlpha = 1;
  }

  function drawTutor(g, ctx) {
    if (S.phase !== 'play') return;
    var a = 0.7 + 0.3 * Math.sin(clock * 5);
    if (S.tutor && !S.firstHit && S.match === 0) {
      var line1 = isTouch() ? 'DRAG to move your mallet' : S.input === 'keys' ? 'ARROWS or WASD move your mallet' : 'MOVE the mouse to move your mallet';
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,10,18,0.72)'; TA.rrect(ctx, 50, B - 66, W - 100, 48, 12); ctx.fill();
      TA.text(ctx, line1, CX, B - 50, 15, COL.you, 'center', '900');
      TA.text(ctx, 'Hit the puck into the TOP goal', CX, B - 31, 12.5, '#dfe6ff', 'center', '700');
      ctx.globalAlpha = 1;
      /* arrows beside the goal you shoot at */
      var py = T + 26 + Math.sin(clock * 4) * 5;
      ctx.globalAlpha = 0.75; ctx.fillStyle = COL.you;
      for (var sd = -1; sd <= 1; sd += 2) {
        var ax = CX + sd * (GW + 26);
        ctx.beginPath(); ctx.moveTo(ax, py - 10); ctx.lineTo(ax - 11, py + 6); ctx.lineTo(ax + 11, py + 6); ctx.closePath(); ctx.fill();
      }
      TA.text(ctx, 'SHOOT HERE', CX, T + 18, 11, COL.you, 'center', '900');
      ctx.globalAlpha = 1;
    }
    /* teach the smash once you know the basics */
    if (!S.seen.smash && !S.smashTaught && S.match === 0 && (S.goalsFor >= 1 || S.matchTime > 16) && !S.callout) {
      S.smashTaught = true; S.callout = { type: 'smash', t: 0 }; S.seen.smash = true; snd.alert();
    }
    if (S.charge > 0.05 && !S.charged) TA.text(ctx, 'CHARGING', S.me.x, S.me.y + MR + 20, 10, COL.gold, 'center', '900');
    if (S.charged) TA.text(ctx, 'SMASH READY · HIT IT', S.me.x, S.me.y + MR + 20, 10.5, COL.gold, 'center', '900');
    if (S.recoil > 0) TA.text(ctx, 'RECOVERING', S.me.x, S.me.y + MR + 20, 10, '#c9d6ff', 'center', '800');
  }

  function drawMatchEnd(g, ctx) {
    var t = S.phaseT, a = C(t * 3, 0, 1);
    ctx.fillStyle = 'rgba(4,5,12,' + (0.6 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    if (S.lost) {
      TA.text(ctx, S.rv.name + ' WINS', CX, MID - 30, 34, S.rv.col, 'center', '900');
      TA.text(ctx, S.their + ' – ' + S.my, CX, MID + 10, 20, '#ffffff', 'center', '800');
    } else if (S.crowned) {
      var s = 1 + Math.max(0, 0.4 - t) * 1.5;
      ctx.fillStyle = COL.gold; crown(ctx, CX, MID - 120 + Math.sin(clock * 3) * 4, 5 * s);
      glow(ctx, CX, MID - 120, 120, COL.gold, 0.5);
      TA.text(ctx, 'THE PUCK CROWN', CX, MID - 40, Math.round(32 * s), COL.gold, 'center', '900');
      TA.text(ctx, 'You beat the whole ladder!', CX, MID - 4, 16, '#ffffff', 'center', '800');
      TA.text(ctx, '+' + S.matchPts + ' points', CX, MID + 24, 15, COL.gold, 'center', '800');
      TA.text(ctx, 'Now defend it: faster challengers, first to 5.', CX, MID + 52, 13, '#c9d6ff', 'center', '600');
    } else {
      TA.text(ctx, 'YOU WIN', CX, MID - 40, 38, COL.you, 'center', '900');
      TA.text(ctx, S.my + ' – ' + S.their + ' vs ' + S.rv.name, CX, MID - 2, 18, '#ffffff', 'center', '800');
      TA.text(ctx, '+' + S.matchPts + (S.their === 0 ? '  · shut-out bonus' : ''), CX, MID + 26, 15, COL.gold, 'center', '800');
      var nx = S.match < LADDER - 1 ? RIVALS[S.match + 1] : null;
      TA.text(ctx, nx ? 'Next: ' + nx.name + ', ' + nx.title.toLowerCase() : 'Next: a challenger for your Crown', CX, MID + 56, 13, '#c9d6ff', 'center', '700');
    }
    ctx.globalAlpha = 1;
  }

  function drawTop(g, ctx) {
    if (!S) return;
    drawHud(g, ctx);
    if (S.phase === 'card') { drawCard(g, ctx); return; }
    drawCallout(g, ctx);
    drawTutor(g, ctx);
    if (S.banner) {
      var b = S.banner, a = C(b.t / 0.35, 0, 1), sc = 1 + Math.max(0, b.t - 1.0) * 0.6;
      ctx.globalAlpha = a;
      TA.text(ctx, b.text, CX, MID - 4, Math.round(34 * sc), b.col, 'center', '900');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'matchEnd' || S.phase === 'over') drawMatchEnd(g, ctx);
  }

  /* ---------- input ---------- */
  function pointerTarget(p, e) {
    if (e.pointerType === 'mouse') return { x: p.x, y: p.y };
    return { x: p.x + S.off.x, y: p.y + S.off.y };
  }
  if (/[?&]debug\b/.test(location.search)) window.__puck = function () { return S; };
  TA.run({
    slug: 'puck-duel', width: W, height: H, maxScale: 1.3,
    coachAt: 0.72,
    waitForInput: true,
    coach: 'Phone: drag your mallet, hit the puck up. Mouse: move to steer. Keys: arrows or WASD.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Beat six rivals to take the Puck Crown, then defend it against faster challengers.' },
      { id: 'daily', label: "Today's run", hint: 'The same serves and rival moves for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 47,
    setup: function (g) { G = g; newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; },
    onPause: function () { if (S) { S.drag = false; } },
    down: function (g, p, e) {
      S.input = e.pointerType === 'mouse' ? 'mouse' : 'touch';
      if (S.phase === 'card' && S.phaseT > 0.5) { S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25); }
      if (e.pointerType !== 'mouse') {
        var d = Math.hypot(p.x - S.me.x, p.y - S.me.y);
        /* grab the mallet where you touch it; touching elsewhere keeps it just above your thumb */
        if (d < 80) { S.off.x = S.me.x - p.x; S.off.y = S.me.y - p.y; }
        else { S.off.x = 0; S.off.y = -30; }
        S.drag = true;
      }
      S.target = pointerTarget(p, e);
    },
    move: function (g, p, dx, dy, e) {
      if (e.pointerType === 'mouse') {
        if (S.input !== 'mouse' && Math.hypot(dx, dy) < 2) return;
        S.input = 'mouse'; S.target = { x: p.x, y: p.y }; return;
      }
      if (!S.drag) return;
      S.target = pointerTarget(p, e);
    },
    up: function (g, p, info, e) {
      if (e.pointerType !== 'mouse') { S.drag = false; S.target = null; }
    },
    key: function (g, k) {
      if (/^(Arrow|Key[WASD]$)/.test(k)) S.input = 'keys';
      if ((k === 'Space' || k === 'Enter') && S.phase === 'card' && S.phaseT > 0.5) S.phaseT = Math.max(S.phaseT, S.cardDur - 0.25);
    }
  });
})();
