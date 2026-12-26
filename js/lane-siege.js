/* Lane Tussle — a pocket real-time strategy duel on three lanes.
   Energy fills over time. Tap a unit card, then a lane, and the little
   critter marches up that lane and fights whatever it meets. Units counter
   each other rock-paper-scissors style: Bonk the shield beats the Zips, the
   Zips beat Glim the zapper, Glim beats Bonk. Knock down the rival's three
   towers, or hold more towers when the clock runs out. Seven rivals in a
   ladder, each with their own deck and trick; new units and lane features
   join one match at a time (Chomp, the rope bridge, Puff, the healing
   shrine, the fog lane), and Vela the Champion waits at the top. Beat her
   for the crown, then Encore matches go on for score. A full energy bar
   makes your next unit Gold (stronger), but full energy stops filling:
   save up or spend now. Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 760, TAU = Math.PI * 2;
  var LX = [84, 240, 396];
  var RT_Y = 104, PT_Y = 596, RIVER_Y = 350, RIVER_H = 32, SPAWN_P = 560, SPAWN_R = 140;
  var TRAY_Y = 672, TRAY_H = 80, EBAR_Y = 646;
  var CHARGE = 1.25, TOWER_R = 26, MATCH_T = 50, RUSH_T = 12, OT_T = 15, EMAX = 10;
  var P_REGEN = 1 / 1.3;
  var COL = { you: '#35D9F2', you2: '#4D8DFF', foe: '#F472B6', foe2: '#8B5CF6', gold: '#FFD166', green: '#A3E635', violet: '#8B5CF6', ink: '#080A12' };

  /* ---------- units ---------- */
  var T = {
    bonk: { name: 'BONK', cost: 3, hp: 190, dmg: 16, rate: 0.9, range: 0, speed: 38, r: 15, n: 1, tower: 1.3, beats: 'beats ZIPS', acc: '#A3E635',
      intro: 'A sturdy shield. Bonk beats Zips and Puffs, but Glims zap it from afar.' },
    zips: { name: 'ZIPS', cost: 2, hp: 52, dmg: 6, rate: 0.5, range: 0, speed: 74, r: 9, n: 3, tower: 0.6, beats: 'beats GLIM', acc: '#FFD166',
      intro: 'Three quick nibblers. Zips beat Glims and Chomps, but bounce off Bonk.' },
    glim: { name: 'GLIM', cost: 3, hp: 80, dmg: 22, rate: 1.05, range: 95, speed: 40, r: 12, n: 1, tower: 1.0, beats: 'beats BONK', acc: '#35D9F2',
      intro: 'A zapper that shoots from range. Glim beats Bonk, but Zips catch it.' },
    chomp: { name: 'CHOMP', cost: 7, hp: 600, dmg: 50, rate: 1.4, range: 0, speed: 28, r: 24, n: 1, tower: 2.0, beats: 'smashes towers', acc: '#8B5CF6',
      intro: 'Costs 7. Big, tough and great at towers. A swarm of Zips nibbles it down: guard it with Bonk.' },
    puff: { name: 'PUFF', cost: 4, hp: 95, dmg: 25, rate: 1.5, range: 85, speed: 35, r: 13, n: 1, tower: 1.0, beats: 'beats SWARMS', acc: '#FFA53D', splash: 38,
      intro: 'Lobs a bomb that hits a whole crowd. Puff beats Zips, but Bonk walks right up to it.' }
  };
  /* attacker -> defender damage multiplier (missing = 1) */
  var BONUS = {
    bonk: { zips: 1.8, puff: 2 },
    zips: { glim: 2, chomp: 7, bonk: 0.5 },
    glim: { bonk: 1.8, puff: 1.4 },
    puff: { zips: 2.2 },
    chomp: {}
  };
  var COUNTER = { bonk: 'glim', zips: 'bonk', glim: 'zips', chomp: 'zips', puff: 'bonk' };
  var ORDER = ['bonk', 'zips', 'glim', 'chomp', 'puff'];

  /* ---------- the rival ladder ---------- */
  var RIVALS = [
    { name: 'Pip', col: '#A3E635', hat: 'sprout', deck: ['bonk', 'zips', 'glim'], regen: 0.6, counter: 0.15, react: 2.6, attackAt: 5, lane: 'random', hp: 260, trick: 'Just learning. Plays slow.', first: 8 },
    { name: 'Marlo', col: '#8B5CF6', hat: 'horns', deck: ['bonk', 'zips', 'glim', 'chomp'], regen: 0.75, counter: 0.25, react: 1.9, attackAt: 6, lane: 'random', saveBig: 0.55, hp: 280, trick: 'Saves up for big Chomps.', unlock: 'chomp' },
    { name: 'Tessa', col: '#4D8DFF', hat: 'bow', deck: ['bonk', 'zips', 'glim', 'chomp'], regen: 0.85, counter: 0.3, react: 1.6, attackAt: 6, lane: 'mid', saveBig: 0.3, hp: 300, trick: 'Loves the middle. Snaps the bridge.', feature: 'bridge' },
    { name: 'Bombo', col: '#FFA53D', hat: 'fuse', deck: ['bonk', 'zips', 'glim', 'puff', 'chomp'], regen: 0.92, counter: 0.33, react: 1.4, attackAt: 6, lane: 'weakest', saveBig: 0.25, hp: 310, trick: 'Bombs your crowds with Puffs.', unlock: 'puff', features: ['bridge'] },
    { name: 'Ilo', col: '#2EE6A8', hat: 'leaf', deck: ['bonk', 'zips', 'glim', 'puff', 'chomp'], regen: 0.95, counter: 0.36, react: 1.3, attackAt: 7, lane: 'shrine', saveBig: 0.3, hp: 320, trick: 'Camps the healing shrine.', feature: 'shrine', features: ['bridge'] },
    { name: 'Nell', col: '#C4B5FD', hat: 'hood', deck: ['bonk', 'zips', 'glim', 'puff', 'chomp'], regen: 1.0, counter: 0.4, react: 1.2, attackAt: 6, lane: 'fog', saveBig: 0.3, hp: 330, trick: 'Sneaks units through the fog.', feature: 'fog', features: ['bridge', 'shrine'] },
    { name: 'Vela', col: '#FFD166', hat: 'crown', deck: ['bonk', 'zips', 'glim', 'puff', 'chomp'], regen: 1.08, counter: 0.45, react: 1.0, attackAt: 7, lane: 'smart', saveBig: 0.4, hp: 360, trick: 'The Champion. Uses every trick.', features: ['bridge', 'shrine', 'fog'], champ: true, goldy: true }
  ];
  var LADDER = RIVALS.length;
  var FEAT = {
    bridge: { title: 'NEW · ROPE BRIDGE', col: '#FFD166', text: 'The middle bridge creaks under every unit and snaps when the rope runs out. Units on it float away.' },
    shrine: { title: 'NEW · HEALING SHRINE', col: '#2EE6A8', text: 'Units standing by the left shrine heal. Hold it and your army keeps fighting.' },
    fog: { title: 'NEW · FOG LANE', col: '#C4B5FD', text: 'The right lane is foggy. Rival units hide in it until they come close.' }
  };
  var TWISTS = [
    { id: 'swift', name: 'Swift feet', text: 'All units walk 20% faster' },
    { id: 'sturdy', name: 'Sturdy towers', text: 'All towers have 25% more health' },
    { id: 'flow', name: 'Overflow', text: 'Energy fills 20% faster for both sides' },
    { id: 'swarm', name: 'Swarm day', text: 'Zips come in fours' },
    { id: 'goldrush', name: 'Gold rush', text: 'Gold units at 8 energy' }
  ];

  var S, clock = 0, uid = 1;
  var fast = false; /* test hook: skip drawing */

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (glowCache[color] = c);
  }
  function glow(ctx, x, y, r, color, a) {
    if (r <= 0) return;
    ctx.save(); ctx.globalAlpha *= (a == null ? 0.5 : a); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function isTouch() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function laneAt(x) { return x < 162 ? 0 : x < 318 ? 1 : 2; }
  function rivalCfg(lvl, g) {
    if (lvl <= LADDER) return RIVALS[lvl - 1];
    var k = lvl - LADDER, base = RIVALS[(k - 1) % (LADDER - 1) + 1];
    var feats = ['bridge', 'shrine', 'fog'].filter(function () { return g.rng() < 0.6; });
    return {
      name: base.name, col: base.col, hat: base.hat, deck: RIVALS[6].deck, regen: Math.min(1.8, 1.2 + 0.08 * k), counter: Math.min(0.8, 0.52 + 0.03 * k),
      react: Math.max(0.6, 0.9 - 0.03 * k), attackAt: 7, lane: g.rng() < 0.5 ? 'smart' : base.lane, saveBig: 0.4, hp: 360 + 15 * k,
      trick: 'Encore ' + k + ': back for a rematch, tougher.', features: feats, encore: k, goldy: true
    };
  }
  function hasFeat(R, f) { return R.feature === f || (R.features && R.features.indexOf(f) > -1); }
  function deckFor(lvl) {
    var d = ['bonk', 'zips', 'glim'];
    if (lvl >= 2) d.push('chomp');
    if (lvl >= 4) d.push('puff');
    return d;
  }

  /* ---------- sound ---------- */
  var snd = {
    deploy: function (type) {
      var f = { bonk: 220, zips: 520, glim: 660, chomp: 130, puff: 330 }[type] || 400;
      TA.tone({ f: f, f2: f * 1.6, d: 0.12, type: 'triangle', v: 0.2 });
      TA.tone({ noise: true, f: 900, f2: 300, d: 0.08, v: 0.08 });
    },
    swing: function () { TA.tone({ f: 300 + Math.random() * 80, f2: 160, d: 0.05, type: 'square', v: 0.05 }); },
    zap: function () { TA.tone({ f: 1100, f2: 1700, d: 0.06, type: 'sine', v: 0.06 }); },
    lob: function () { TA.tone({ f: 260, f2: 520, d: 0.18, type: 'sine', v: 0.07 }); },
    bomb: function () { TA.tone({ noise: true, f: 1200, f2: 120, d: 0.22, v: 0.16 }); },
    poof: function () { TA.tone({ f: 700, f2: 1300, d: 0.08, type: 'triangle', v: 0.07 }); },
    counter: function () { TA.tone({ f: 880, d: 0.05, type: 'square', v: 0.08 }); TA.tone({ f: 1320, d: 0.08, type: 'square', v: 0.07, at: 0.04 }); },
    towerHit: function () { TA.tone({ f: 120, f2: 70, d: 0.08, type: 'sine', v: 0.14 }); },
    towerShot: function () { TA.tone({ f: 500, f2: 260, d: 0.05, type: 'triangle', v: 0.04 }); },
    creak: function () { TA.tone({ f: 140, f2: 110, d: 0.12, type: 'sawtooth', v: 0.05 }); },
    snap: function () { TA.tone({ noise: true, f: 2600, f2: 200, d: 0.35, v: 0.24 }); TA.tone({ f: 200, f2: 60, d: 0.4, type: 'sawtooth', v: 0.12 }); },
    splash: function () { TA.tone({ noise: true, f: 700, f2: 2400, d: 0.3, v: 0.12, hp: true }); },
    heal: function () { TA.tone({ f: TA.note(7, 523), d: 0.1, type: 'sine', v: 0.05 }); },
    full: function () { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 660), d: 0.12, type: 'triangle', v: 0.1, at: i * 0.05 }); }); },
    alert: function () { TA.tone({ f: 660, d: 0.08, type: 'square', v: 0.09 }); TA.tone({ f: 990, d: 0.12, type: 'square', v: 0.09, at: 0.09 }); },
    fight: function () { [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.12, type: 'square', v: 0.1, at: i * 0.07 }); }); },
    beat: function (k) { TA.tone({ f: k ? 98 : 73, f2: 40, d: 0.14, type: 'sine', v: 0.16 }); }
  };

  /* ---------- run / match setup ---------- */
  function newRun(g) {
    var tw = g.mode === 'daily' ? TWISTS[Math.floor(g.rng() * TWISTS.length)] : null;
    S = {
      lvl: 1, crests: 3, phase: 'intro', phaseT: 0, units: [], shots: [], towers: [], decor: [],
      en: 5, ren: 4, sel: -1, lastSel: 0, timer: MATCH_T, frac: 0, twist: tw,
      felled: 0, counters: 0, won: 0, golds: 0, kills: 0, seenFirstCounter: false, seenGold: false, tutor: true,
      banner: '', bannerSub: '', bannerT: 0, bannerCol: '#fff', callouts: [], tip: '', tipT: 0,
      ai: { t: 0, threatAt: [0, 0, 0], queue: null, wantBig: false, nextAttack: 0 },
      rush: false, crowned: false, result: null, deadT: 0, hint: null, press: null, ended: false, beatT: 0
    };
    startMatch(g);
  }
  function startMatch(g) {
    var R = S.R = rivalCfg(S.lvl, g);
    S.units = []; S.shots = []; S.towers = [];
    var mul = S.twist && S.twist.id === 'sturdy' ? 1.25 : 1;
    for (var i = 0; i < 3; i++) {
      S.towers.push({ team: 0, lane: i, x: LX[i], y: PT_Y, hp: Math.round(360 * mul), max: Math.round(360 * mul), cd: 0.5, alive: true, hitT: 0, fallT: 0 });
      S.towers.push({ team: 1, lane: i, x: LX[i], y: RT_Y, hp: Math.round(R.hp * mul), max: Math.round(R.hp * mul), cd: 0.5, alive: true, hitT: 0, fallT: 0 });
    }
    S.deck = deckFor(Math.min(S.lvl, LADDER));
    S.sel = -1;
    S.en = 5; S.ren = 4; S.timer = MATCH_T; S.rush = false; S.ot = false; S.ko = [0, 0];
    S.ai = { t: 0, threatAt: [-1, -1, -1], queue: null, plan: null, wantBig: false, nextAttack: R.first || 2.5, firstWait: R.first || 0 };
    S.bridge = hasFeat(R, 'bridge') ? { strain: 0, broken: false, rebuild: 0, creakT: 0 } : null;
    S.shrine = hasFeat(R, 'shrine') ? { x: LX[0], y: RIVER_Y, r: 46, pulse: 0 } : null;
    S.fog = hasFeat(R, 'fog');
    S.phase = 'intro'; S.phaseT = 0; S.result = null;
    S.matchScore = 0; S.matchStart = S.score0 = 0;
    S.callouts = [];
    var nu = R.unlock ? T[R.unlock] : null;
    if (nu) S.callouts.push({ title: 'NEW UNIT · ' + nu.name, text: nu.intro, col: nu.acc, unit: R.unlock, t: 0 });
    if (R.feature) S.callouts.push({ title: FEAT[R.feature].title, text: FEAT[R.feature].text, col: FEAT[R.feature].col, feat: R.feature, t: 0 });
    if (R.champ) S.callouts.push({ title: 'THE CHAMPION', text: 'Vela fills energy fastest, counters what you send and saves up for Gold units.', col: COL.gold, t: 0 });
    S.introDur = 2.6;
    g.stat('lvl', S.lvl <= LADDER ? S.lvl + '/' + LADDER : 'E' + (S.lvl - LADDER));
    g.stat('crests', crestStr());
    buildField();
  }
  function crestStr() { var s = ''; for (var i = 0; i < 3; i++) s += i < S.crests ? '♥' : '·'; return s; }

  function spawn(team, type, lane, gold) {
    var d = T[type], n = d.n;
    if (type === 'zips' && S.twist && S.twist.id === 'swarm') n = 4;
    var made = [];
    for (var i = 0; i < n; i++) {
      var off = n > 1 ? (i - (n - 1) / 2) * 15 : (Math.random() - 0.5) * 10;
      var hp = d.hp * (gold ? 1.5 : 1);
      var u = {
        id: uid++, team: team, type: type, lane: lane, x: LX[lane] + off, xo: off, y: (team ? SPAWN_R : SPAWN_P) + (n > 1 ? Math.abs(i - 1) * 8 * (team ? -1 : 1) : 0),
        hp: hp, max: hp, cd: 0.25 + i * 0.08, atkT: 0, hitT: 0, gold: !!gold, r: d.r, walk: Math.random() * 6, dead: false, crossed: false, spawnT: 0, fall: 0, healFx: 0
      };
      S.units.push(u); made.push(u);
    }
    return made;
  }

  /* player plays a card into a lane; returns true if it worked */
  function playCard(g, idx, lane) {
    var type = S.deck[idx];
    if (!type) return false;
    var d = T[type];
    if (S.en < d.cost) {
      S.tip = 'Need ' + d.cost + ' energy'; S.tipT = 1.1; g.sfx('miss');
      return false;
    }
    var gold = S.en >= goldAt() - 0.001;
    S.en -= d.cost;
    var us = spawn(0, type, lane, gold);
    snd.deploy(type);
    g.fx.ring(LX[lane], SPAWN_P, gold ? COL.gold : COL.you, 46, 0.4);
    g.fx.burst(LX[lane], SPAWN_P, gold ? COL.gold : COL.you, gold ? 22 : 10, 160, 2.6, 0.5);
    if (gold) {
      S.golds++; addPts(g, 25);
      g.fx.text(LX[lane], SPAWN_P - 34, 'GOLD ' + d.name + '!', COL.gold, 18);
      g.fx.flash(COL.gold, 0.12); g.sfx('power');
    }
    S.tutor = false;
    if (S.ai.firstWait > 0) S.ai.firstWait = Math.min(S.ai.firstWait, 2.2);
    S.lastSel = idx;
    return us.length > 0;
  }
  function flowMul() { return (S.ot ? 3 : S.rush ? 2 : 1) * (S.twist && S.twist.id === 'flow' ? 1.2 : 1); }
  function goldAt() { return S.twist && S.twist.id === 'goldrush' ? 8 : EMAX; }
  function addPts(g, n) {
    S.frac += n;
    var w = Math.floor(S.frac);
    if (w > 0) { S.frac -= w; g.addScore(w); S.matchScore += w; }
  }

  /* ---------- the rival's brain ---------- */
  function rivalPlay(g, type, lane) {
    var d = T[type];
    if (S.ren < d.cost) return false;
    var gold = S.R.goldy && S.ren >= EMAX - 0.001;
    S.ren -= d.cost;
    spawn(1, type, lane, gold);
    g.fx.ring(LX[lane], SPAWN_R, gold ? COL.gold : COL.foe, 40, 0.35);
    if (!(S.fog && lane === 2)) g.fx.burst(LX[lane], SPAWN_R, gold ? COL.gold : COL.foe, 8, 140, 2.4, 0.45);
    TA.tone({ f: 300, f2: 200, d: 0.08, type: 'triangle', v: 0.06 });
    return true;
  }
  function laneThreat(lane) {
    var th = 0, top = null;
    for (var i = 0; i < S.units.length; i++) {
      var u = S.units[i];
      if (u.dead || u.team !== 0 || u.lane !== lane || u.fall) continue;
      if (u.y > 400) continue;
      var w = u.hp * (T[u.type].cost / T[u.type].hp * 60) * (1 + (400 - u.y) / 250);
      th += w;
      if (!top || w > top.w) top = { type: u.type, w: w };
    }
    var cover = 0;
    for (i = 0; i < S.units.length; i++) {
      var v = S.units[i];
      if (!v.dead && v.team === 1 && v.lane === lane && v.y < 360) cover += v.hp * (T[v.type].cost / T[v.type].hp * 60);
    }
    return { th: th - cover * 0.8, top: top ? top.type : null };
  }
  function pickLane(g, R) {
    var alive = [0, 1, 2].filter(function (l) { return towerOf(0, l).alive; });
    var pool = alive.length ? alive : [0, 1, 2];
    var pref = R.lane;
    if (pref === 'mid' && g.rng() < 0.6) return 1;
    if (pref === 'shrine' && g.rng() < 0.55) return 0;
    if (pref === 'fog' && g.rng() < 0.6) return 2;
    if (pref === 'weakest' || pref === 'smart') {
      if (g.rng() < (pref === 'smart' ? 0.75 : 0.6)) {
        var best = pool[0];
        pool.forEach(function (l) { if (towerOf(0, l).hp < towerOf(0, best).hp) best = l; });
        return best;
      }
    }
    return pool[Math.floor(g.rng() * pool.length)];
  }
  function aiUpdate(g, dt) {
    var A = S.ai, R = S.R;
    var regen = P_REGEN * R.regen * flowMul();
    S.ren = Math.min(EMAX, S.ren + regen * dt);
    if (A.firstWait > 0) { A.firstWait -= dt; return; }
    A.t -= dt;
    if (A.t > 0) return;
    A.t = 0.3;
    var deck = R.deck;
    /* follow-up queued behind a big unit */
    if (A.queue && S.ren >= T[A.queue.type].cost && !(A.queue.at > g.t)) { rivalPlay(g, A.queue.type, A.queue.lane); A.queue = null; return; }
    /* defend */
    var worst = -1, wt = 60, info = null;
    for (var l = 0; l < 3; l++) {
      var th = laneThreat(l);
      if (th.th > 40) { if (A.threatAt[l] < 0) A.threatAt[l] = g.t; } else A.threatAt[l] = -1;
      if (th.th > wt && A.threatAt[l] >= 0 && g.t - A.threatAt[l] >= R.react) { wt = th.th; worst = l; info = th; }
    }
    if (worst > -1) {
      var want = g.rng() < R.counter ? COUNTER[info.top] : deck[Math.floor(g.rng() * Math.min(3, deck.length))];
      if (want === 'bonk' && info.top === 'zips' && deck.indexOf('puff') > -1 && g.rng() < 0.4) want = 'puff';
      if (deck.indexOf(want) < 0) want = 'bonk';
      if (S.ren >= T[want].cost) { rivalPlay(g, want, worst); A.threatAt[worst] = g.t - R.react + 0.9; return; }
      if (S.ren >= 2 && T[want].cost > 3 && g.rng() < 0.3) { rivalPlay(g, 'zips', worst); return; }
      return; /* save for the counter */
    }
    /* attack */
    if (A.wantBig) {
      var bigAt = R.goldy && g.rng() < 0.5 ? EMAX : 7;
      if (S.ren >= bigAt || (S.ren >= 7 && S.ren >= EMAX - 0.5)) {
        var lane = pickLane(g, R);
        rivalPlay(g, 'chomp', lane); A.wantBig = false;
        if (g.rng() < 0.7) A.queue = { type: g.rng() < 0.5 ? 'glim' : (deck.indexOf('puff') > -1 ? 'puff' : 'bonk'), lane: lane };
      }
      return;
    }
    if (S.ren >= Math.min(EMAX - 0.4, R.attackAt + (A.jit || 0)) || S.ren >= EMAX - 0.4) {
      A.jit = g.rng() * 2 - 0.5;
      if (deck.indexOf('chomp') > -1 && R.saveBig && g.rng() < R.saveBig) { A.wantBig = true; return; }
      if (S.lvl > 1 && !A.plan && g.rng() < 0.35 + 0.5 * R.counter) {
        var fr = g.rng() < 0.6 ? 'bonk' : 'zips', bk = deck.indexOf('puff') > -1 && g.rng() < 0.4 ? 'puff' : fr === 'bonk' ? 'glim' : 'bonk';
        A.plan = { front: fr, back: bk, lane: pickLane(g, R) };
      }
      if (A.plan) {
        if (S.ren >= T[A.plan.front].cost + T[A.plan.back].cost || S.ren >= EMAX - 0.4) {
          rivalPlay(g, A.plan.front, A.plan.lane);
          A.queue = { type: A.plan.back, lane: A.plan.lane, at: g.t + 0.7 };
          A.plan = null;
        }
        return;
      }
      var opts = deck.filter(function (k) { return k !== 'chomp' && T[k].cost <= S.ren; });
      if (!opts.length) return;
      var pick = opts[Math.floor(g.rng() * opts.length)];
      var ln = pickLane(g, R);
      /* smart rivals read your lane and send its counter */
      if ((R.lane === 'smart' || R.counter > 0.5) && g.rng() < R.counter * 0.6) {
        var mine = strongestMine(ln);
        if (mine && deck.indexOf(COUNTER[mine]) > -1 && T[COUNTER[mine]].cost <= S.ren) pick = COUNTER[mine];
      }
      rivalPlay(g, pick, ln);
      if (S.lvl > 1 && g.rng() < 0.3 + 0.5 * R.counter) A.queue = { type: pick === 'bonk' ? 'glim' : pick === 'glim' ? 'bonk' : pick === 'zips' ? 'bonk' : 'zips', lane: ln };
    }
  }
  function strongestMine(lane) {
    var best = null, bw = 0;
    S.units.forEach(function (u) { if (!u.dead && u.team === 0 && u.lane === lane) { var w = u.hp; if (w > bw) { bw = w; best = u.type; } } });
    return best;
  }
  function towerOf(team, lane) { for (var i = 0; i < S.towers.length; i++) if (S.towers[i].team === team && S.towers[i].lane === lane) return S.towers[i]; return null; }

  /* ---------- combat ---------- */
  function speedOf(u) { return T[u.type].speed * (S.twist && S.twist.id === 'swift' ? 1.2 : 1); }
  function findTarget(u) {
    var d = T[u.type], dir = u.team ? 1 : -1, best = null, bd = 1e9;
    for (var i = 0; i < S.units.length; i++) {
      var e = S.units[i];
      if (e.dead || e.fall || e.team === u.team || e.lane !== u.lane) continue;
      var dy = (e.y - u.y) * dir;
      if (dy < -(u.r + e.r)) continue;
      var reach = d.range > 0 ? d.range : u.r + e.r + 6;
      var dist = Math.abs(e.y - u.y);
      if (dist <= reach && dist + e.hp * 0.001 < bd) { bd = dist + e.hp * 0.001; best = e; }
    }
    if (best) return best;
    var tw = towerOf(1 - u.team, u.lane);
    if (tw && tw.alive) {
      var dd = Math.abs(tw.y - u.y), rr = (d.range > 0 ? d.range : u.r + 6) + TOWER_R;
      if (dd <= rr) return tw;
    }
    return null;
  }
  function hurt(g, tgt, amt, atype, ateam, gold) {
    if (tgt.lane == null) return;
    var mul = gold ? 1.5 : 1;
    if (tgt.type) {
      if (tgt.dead) return;
      var b = (BONUS[atype] && BONUS[atype][tgt.type]) || 1;
      tgt.hp -= amt * b * mul;
      tgt.hitT = 0.12;
      if (b > 1 && Math.random() < 0.35 && visible(tgt)) g.fx.burst(tgt.x, tgt.y, ateam ? COL.foe : COL.you, 4, 120, 2, 0.3);
      if (tgt.hp <= 0) kill(g, tgt, ateam, b > 1);
    } else {
      if (!tgt.alive) return;
      var dmg = amt * mul * (T[atype] ? T[atype].tower : 1);
      tgt.hp -= dmg; tgt.hitT = 0.15;
      if (ateam === 0) addPts(g, dmg / 4);
      if (Math.random() < 0.4) snd.towerHit();
      if (tgt.hp <= 0) fell(g, tgt);
    }
  }
  function visible(u) { return !(S.fog && u.team === 1 && u.lane === 2 && u.y > 150 && u.y < 470); }
  function kill(g, u, byTeam, wasCounter) {
    u.dead = true; u.hp = 0;
    S.ko[byTeam ? 1 : 0] += T[u.type].cost / T[u.type].n;
    if (visible(u)) {
      g.fx.burst(u.x, u.y, u.team ? COL.foe : COL.you, 10, 150, 2.6, 0.5);
      g.fx.burst(u.x, u.y, '#ffffff', 4, 80, 1.8, 0.35);
      S.decor.push({ k: 'ghost', x: u.x, y: u.y, t: 0, col: u.team ? COL.foe : COL.you });
    }
    if (Math.random() < 0.6) snd.poof();
    if (byTeam === 0) {
      S.kills++;
      if (wasCounter) {
        S.counters++;
        addPts(g, 20);
        g.fx.text(u.x, u.y - 18, 'COUNTER +20', COL.gold, 14);
        snd.counter();
        if (!S.seenFirstCounter) {
          S.seenFirstCounter = true;
          S.callouts.push({ title: 'COUNTER!', text: 'The right unit hits twice as hard. Check what each card beats.', col: COL.gold, t: 0, short: true });
        }
      } else { addPts(g, 5); g.fx.text(u.x, u.y - 16, '+5', '#dfe6ff', 12); }
    }
  }
  function fell(g, tw) {
    tw.alive = false; tw.hp = 0; tw.fallT = 0.001;
    g.fx.shake(10, 0.4); g.fx.hitstop(0.06); g.sfx('boom');
    g.fx.burst(tw.x, tw.y, tw.team ? COL.foe : COL.you, 30, 260, 3.4, 0.8);
    g.fx.burst(tw.x, tw.y, COL.gold, 14, 200, 2.4, 0.6);
    g.fx.ring(tw.x, tw.y, COL.gold, 90, 0.5);
    if (tw.team === 1) {
      S.felled++;
      var pts = 150 * Math.min(S.lvl, 12);
      addPts(g, pts);
      g.fx.text(tw.x, tw.y + 40, 'TOWER DOWN +' + pts, COL.gold, 18);
      S.banner = 'TOWER DOWN!'; S.bannerSub = towersLeft(1) + ' to go'; S.bannerCol = COL.gold; S.bannerT = 1.3;
    } else {
      g.fx.flash('#ff4f7b', 0.18); g.buzz(80);
      S.banner = 'YOUR TOWER FELL'; S.bannerSub = 'Defend the other lanes'; S.bannerCol = COL.foe; S.bannerT = 1.3;
    }
  }
  function towersLeft(team) { var n = 0; S.towers.forEach(function (t) { if (t.team === team && t.alive) n++; }); return n; }

  function attack(g, u, tgt) {
    var d = T[u.type];
    u.cd = d.rate * (0.92 + Math.random() * 0.16);
    u.atkT = 0.2;
    var tx = tgt.x, ty = tgt.y, dmg = d.dmg * (u.charged ? CHARGE : 1);
    if (d.range > 0 && u.type === 'glim') {
      S.shots.push({ k: 'bolt', team: u.team, x: u.x, y: u.y - (u.team ? -8 : 8), tgt: tgt, tx: tx, ty: ty, sp: 300, dmg: dmg, at: u.type, gold: u.gold, lane: u.lane });
      if (visible(u) && Math.random() < 0.5) snd.zap();
    } else if (u.type === 'puff') {
      S.shots.push({ k: 'bomb', team: u.team, x: u.x, y: u.y, sx: u.x, sy: u.y, tx: tx, ty: ty, t: 0, dur: 0.55, dmg: dmg, at: u.type, gold: u.gold, lane: u.lane });
      if (visible(u)) snd.lob();
    } else {
      hurt(g, tgt, dmg, u.type, u.team, u.gold);
      if (u.type === 'chomp' && tgt.type) cleave(g, u, tgt);
      if (visible(u) && Math.random() < 0.3) snd.swing();
      if (u.type === 'chomp' && visible(u)) { g.fx.shake(2.5, 0.12); g.fx.burst((u.x + tx) / 2, (u.y + ty) / 2, '#ffffff', 5, 120, 2, 0.3); }
    }
  }

  /* Chomp's big swing also bonks anyone crowded next to its target */
  function cleave(g, u, tgt) {
    for (var i = 0; i < S.units.length; i++) {
      var e = S.units[i];
      if (e === tgt || e.dead || e.fall || e.team === u.team || e.lane !== u.lane) continue;
      if (Math.hypot(e.x - tgt.x, e.y - tgt.y) < 22 + e.r) hurt(g, e, T.chomp.dmg * 0.15, 'chomp', u.team, u.gold);
    }
  }
  function updateUnits(g, dt) {
    var bandTop = RIVER_Y - RIVER_H / 2, bandBot = RIVER_Y + RIVER_H / 2;
    /* everyone picks a target from the same snapshot, so update order never decides a fight */
    for (var k = 0; k < S.units.length; k++) { var q = S.units[k]; q._tgt = q.dead || q.fall ? null : findTarget(q); }
    for (var i = 0; i < S.units.length; i++) {
      var u = S.units[i];
      if (u.dead) continue;
      u.spawnT += dt;
      if (u.fall) { u.fall += dt; if (u.fall > 1.1) u.dead = true; continue; }
      u.cd -= dt; if (u.atkT > 0) u.atkT -= dt; if (u.hitT > 0) u.hitT -= dt;
      u.x += (LX[u.lane] + u.xo - u.x) * Math.min(1, dt * 4);
      var tgt = u._tgt;
      if (tgt && ((tgt.type && (tgt.dead || tgt.fall)) || (!tgt.type && !tgt.alive))) tgt = null;
      if (tgt === undefined) tgt = findTarget(u);
      if (tgt) {
        if (u.cd <= 0) attack(g, u, tgt);
        u.moving = false;
      } else {
        var dir = u.team ? 1 : -1, ny = u.y + dir * speedOf(u) * dt;
        /* broken bridge: wait at the bank */
        if (S.bridge && u.lane === 1 && S.bridge.broken) {
          var edgeIn = u.team ? bandTop - u.r : bandBot + u.r;
          if ((u.team && u.y <= edgeIn && ny > edgeIn) || (!u.team && u.y >= edgeIn && ny < edgeIn)) ny = edgeIn;
        }
        u.y = ny; u.walk += dt * speedOf(u) * 0.25; u.moving = true;
        /* past a fallen tower: breach into the camp */
        var endY = u.team ? PT_Y + 10 : RT_Y - 10;
        if ((u.team && u.y >= endY) || (!u.team && u.y <= endY)) breach(g, u);
      }
      /* across the river your critters are fired up: they hit harder in rival land */
      var was = u.charged;
      u.charged = u.team ? u.y > RIVER_Y + RIVER_H / 2 : u.y < RIVER_Y - RIVER_H / 2;
      if (u.charged && !was && visible(u) && !fast) g.fx.burst(u.x, u.y, u.team ? COL.foe : COL.gold, 5, 90, 1.8, 0.35);
      /* bridge strain */
      if (S.bridge && u.lane === 1 && !u.crossed && u.y > bandTop && u.y < bandBot) {
        u.crossed = true;
        if (!S.bridge.broken) {
          S.bridge.strain += { zips: 0.045, bonk: 0.09, glim: 0.075, puff: 0.09, chomp: 0.3 }[u.type];
          S.bridge.creakT = 0.3; if (Math.random() < 0.5) snd.creak();
          if (S.bridge.strain >= 1) snapBridge(g);
        }
      }
      /* shrine */
      if (S.shrine && Math.abs(u.x - S.shrine.x) < S.shrine.r + 10 && Math.abs(u.y - S.shrine.y) < S.shrine.r && u.hp < u.max) {
        u.hp = Math.min(u.max, u.hp + Math.min(12, u.max * 0.04) * dt);
        u.healFx -= dt;
        if (u.healFx <= 0) { u.healFx = 0.35; if (visible(u)) g.fx.spray(u.x, u.y, '#2EE6A8', 2, -Math.PI / 2, 0.8, 50, -20); }
      }
    }
    for (i = S.units.length - 1; i >= 0; i--) if (S.units[i].dead) S.units.splice(i, 1);
  }
  function breach(g, u) {
    u.dead = true;
    var foes = S.towers.filter(function (t) { return t.team !== u.team && t.alive; });
    if (!foes.length) return;
    foes.sort(function (a, b) { return Math.abs(a.x - u.x) - Math.abs(b.x - u.x); });
    var tw = foes[0], dmg = (30 + u.hp * 0.25) * (u.type === 'chomp' ? 1.5 : 1);
    S.decor.push({ k: 'leap', x0: u.x, y0: u.y, x1: tw.x, y1: tw.y, t: 0, col: u.team ? COL.foe : COL.you, r: u.r });
    tw.hp -= dmg; tw.hitT = 0.2;
    if (u.team === 0) { addPts(g, dmg / 4 + 15); g.fx.text(u.x, u.y + 16, 'BREACH!', COL.you, 14); }
    g.sfx('hit');
    if (tw.hp <= 0) fell(g, tw);
  }
  function snapBridge(g) {
    var b = S.bridge;
    b.broken = true; b.rebuild = 8; b.strain = 1;
    snd.snap(); g.fx.shake(6, 0.3);
    g.fx.burst(LX[1], RIVER_Y, COL.gold, 18, 220, 2.6, 0.6);
    var n = 0;
    S.units.forEach(function (u) {
      if (!u.dead && u.lane === 1 && Math.abs(u.y - RIVER_Y) < RIVER_H / 2 + u.r * 0.5) { u.fall = 0.001; n++; }
    });
    if (n) snd.splash();
    S.banner = 'SNAP!'; S.bannerSub = 'The bridge broke · back in 8s'; S.bannerCol = COL.gold; S.bannerT = 1.2;
  }
  function updateShots(g, dt) {
    for (var i = S.shots.length - 1; i >= 0; i--) {
      var s = S.shots[i];
      if (s.k === 'bomb') {
        s.t += dt;
        var k = C(s.t / s.dur, 0, 1);
        s.x = TA.lerp(s.sx, s.tx, k); s.y = TA.lerp(s.sy, s.ty, k);
        if (k >= 1) {
          S.shots.splice(i, 1);
          var R = T.puff.splash, hitAny = false;
          for (var j = 0; j < S.units.length; j++) {
            var e = S.units[j];
            if (!e.dead && !e.fall && e.team !== s.team && e.lane === s.lane && Math.hypot(e.x - s.tx, e.y - s.ty) < R + e.r) { hurt(g, e, s.dmg, 'puff', s.team, s.gold); hitAny = true; }
          }
          var tw = towerOf(1 - s.team, s.lane);
          if (tw && tw.alive && Math.abs(tw.y - s.ty) < R + TOWER_R) hurt(g, tw, s.dmg, 'puff', s.team, s.gold);
          var vis = !(S.fog && s.lane === 2 && s.ty > 150 && s.ty < 470);
          if (vis) {
            g.fx.burst(s.tx, s.ty, '#FFA53D', 14, 200, 2.8, 0.45); g.fx.ring(s.tx, s.ty, '#FFD166', R, 0.3);
            snd.bomb(); if (hitAny) g.fx.shake(2, 0.1);
          }
        }
        continue;
      }
      var t = s.tgt;
      if (t && ((t.type && !t.dead && !t.fall) || (!t.type && t.alive))) { s.tx = t.x; s.ty = t.y; }
      else s.tgt = null;
      var dx = s.tx - s.x, dy = s.ty - s.y, l = Math.hypot(dx, dy), st = s.sp * dt;
      if (l <= st + 4) {
        S.shots.splice(i, 1);
        if (s.tgt) hurt(g, s.tgt, s.dmg, s.at, s.team, s.gold);
        if (s.k !== 'tshot' || Math.random() < 0.5) g.fx.burst(s.tx, s.ty, s.team ? COL.foe : COL.you, 3, 90, 1.8, 0.25);
      } else { s.x += dx / l * st; s.y += dy / l * st; }
    }
  }
  function updateTowers(g, dt) {
    for (var i = 0; i < S.towers.length; i++) {
      var tw = S.towers[i];
      if (tw.hitT > 0) tw.hitT -= dt;
      if (!tw.alive) { tw.fallT += dt; continue; }
      if (S.ot) continue; /* sudden tussle: towers hold fire */
      tw.cd -= dt;
      if (tw.cd > 0) continue;
      var best = null, bd = 88;
      for (var j = 0; j < S.units.length; j++) {
        var u = S.units[j];
        if (u.dead || u.fall || u.team === tw.team || u.lane !== tw.lane) continue;
        var d = Math.abs(u.y - tw.y);
        if (d < bd) { bd = d; best = u; }
      }
      if (best) {
        tw.cd = 0.85;
        S.shots.push({ k: 'tshot', team: tw.team, x: tw.x, y: tw.y + (tw.team ? 14 : -14), tgt: best, tx: best.x, ty: best.y, sp: 380, dmg: 7, at: 'tower', gold: false, lane: tw.lane });
        if (Math.random() < 0.3) snd.towerShot();
      } else tw.cd = 0.1;
    }
  }

  /* ---------- match flow ---------- */
  function update(g, dt, rawDt) {
    clock += rawDt;
    updateDecor(dt);
    if (S.bannerT > 0) S.bannerT -= rawDt;
    if (S.tipT > 0) S.tipT -= rawDt;
    S.phaseT += rawDt;
    if (S.phase === 'intro') {
      if (S.phaseT >= S.introDur) { S.phase = 'fight'; S.phaseT = 0; S.banner = 'FIGHT!'; S.bannerSub = ''; S.bannerCol = COL.you; S.bannerT = 0.9; snd.fight(); }
      return;
    }
    if (S.phase === 'result') {
      updateShots(g, dt * 0.5);
      if (S.phaseT > 3.4) afterResult(g);
      return;
    }
    if (S.phase === 'crown') {
      if (S.phaseT > 4.6) { S.lvl++; startMatch(g); }
      if (Math.random() < 0.3) g.fx.spray(Math.random() * W, H + 10, [COL.gold, COL.foe, COL.you, COL.green][Math.floor(Math.random() * 4)], 2, -Math.PI / 2, 0.5, 520, 260);
      return;
    }
    if (S.phase !== 'fight') return;
    /* callouts tick */
    if (S.callouts.length) { var c = S.callouts[0]; c.t += rawDt; if (c.t > (c.short ? 3.2 : 5)) S.callouts.shift(); }
    var regen = P_REGEN * flowMul();
    var was = S.en;
    S.en = Math.min(EMAX, S.en + regen * dt);
    if (S.en >= goldAt() && was < goldAt()) {
      snd.full();
      if (!S.seenGold) { S.seenGold = true; S.callouts.push({ title: 'GOLD READY', text: 'Full energy: your next unit is Gold, +50% health and damage. But a full bar stops filling.', col: COL.gold, t: 0, short: true, gold: true }); }
    }
    aiUpdate(g, dt);
    updateUnits(g, dt);
    updateShots(g, dt);
    updateTowers(g, dt);
    if (S.bridge && S.bridge.broken) { S.bridge.rebuild -= dt; if (S.bridge.rebuild <= 0) { S.bridge.broken = false; S.bridge.strain = 0; g.fx.burst(LX[1], RIVER_Y, COL.gold, 10, 120, 2, 0.4); g.sfx('spring'); } }
    if (S.bridge && S.bridge.creakT > 0) S.bridge.creakT -= dt;
    S.timer -= dt;
    if (!S.rush && !S.ot && S.timer <= RUSH_T) { S.rush = true; S.banner = 'RUSH!'; S.bannerSub = 'Energy fills twice as fast'; S.bannerCol = COL.foe; S.bannerT = 1.4; g.sfx('power'); }
    if (S.rush) { S.beatT -= dt; if (S.beatT <= 0) { S.beatT = S.timer < 6 ? 0.25 : 0.5; snd.beat(S.timer < 6 ? 1 : 0); } }
    else if (S.timer < MATCH_T - 1 && Math.floor(S.timer) !== Math.floor(S.timer + dt) && S.timer < 4) g.sfx('tick');
    var mine = towersLeft(0), theirs = towersLeft(1);
    if (theirs === 0) return endMatch(g, true, 'all');
    if (mine === 0) return endMatch(g, false, 'all');
    if (S.ot && mine !== theirs) return endMatch(g, mine > theirs, 'ot');
    if (S.timer <= 0) {
      S.timer = 0;
      if (mine !== theirs) return endMatch(g, mine > theirs, 'time');
      if (!S.ot) {
        S.ot = true; S.timer = OT_T; S.otTowers = mine;
        S.banner = 'SUDDEN TUSSLE'; S.bannerSub = 'Towers stop shooting · next to fall loses'; S.bannerCol = COL.gold; S.bannerT = 1.8;
        g.sfx('power'); g.fx.flash(COL.gold, 0.15);
        return;
      }
      var hp0 = 0, hp1 = 0;
      S.towers.forEach(function (t) { if (t.team) hp1 += t.hp / t.max; else hp0 += t.hp / t.max; });
      if (Math.abs(hp0 - hp1) < 0.01) return endMatch(g, S.ko[0] >= S.ko[1], 'ko');
      return endMatch(g, hp0 > hp1, 'hp');
    }
  }
  function endMatch(g, won, how) {
    S.phase = 'result'; S.phaseT = 0;
    var res = { won: !!won, draw: won === null, how: how, lines: [] };
    if (res.draw) {
      g.sfx('miss');
    } else if (won) {
      var lvlMul = Math.min(S.lvl, 12);
      var base = 400 * lvlMul, kept = towersLeft(0) * 150, tb = S.ot ? 0 : Math.round(S.timer) * 5;
      res.lines = [['Match won', base], ['Towers kept', kept], ['Time left', tb]];
      addPts(g, base + kept + tb);
      S.won++;
      g.sfx('win'); g.fx.flash(COL.gold, 0.2);
      for (var i = 0; i < 3; i++) g.fx.spray(LX[i], RT_Y, COL.gold, 16, Math.PI / 2, 1.4, 260, 200);
    } else {
      S.crests--;
      g.stat('crests', crestStr());
      g.sfx('lose'); g.fx.shake(6, 0.4);
    }
    res.title = res.draw ? 'DRAW' : won ? (how === 'all' ? 'CLEAN SWEEP!' : 'VICTORY') : (S.crests > 0 ? 'DEFEAT' : 'OUT OF HEARTS');
    res.sub = res.draw ? 'Nobody broke through · rematch, no heart lost' : won ? (how === 'hp' ? 'Won on tower health' : how === 'time' ? 'More towers standing' : how === 'ot' ? 'Won the sudden tussle' : how === 'ko' ? 'Towers even · you knocked out more (' + Math.round(S.ko[0]) + ' vs ' + Math.round(S.ko[1]) + ')' : 'All three towers down') :
      (how === 'hp' ? 'Lost on tower health' : how === 'time' ? S.R.name + ' held more towers' : how === 'ot' ? S.R.name + ' won the sudden tussle' : how === 'ko' ? 'Towers even · ' + S.R.name + ' knocked out more (' + Math.round(S.ko[1]) + ' vs ' + Math.round(S.ko[0]) + ')' : S.R.name + ' took all your towers');
    S.result = res;
  }
  function afterResult(g) {
    var r = S.result;
    if (r.draw) { startMatch(g); return; }
    if (r.won) {
      if (S.lvl === LADDER && !S.crowned) {
        S.crowned = true; S.phase = 'crown'; S.phaseT = 0;
        addPts(g, 3000);
        g.sfx('win'); g.fx.flash(COL.gold, 0.35);
        return;
      }
      S.lvl++;
      startMatch(g);
    } else if (S.crests > 0) {
      startMatch(g);
    } else {
      S.phase = 'over';
      var top = S.crowned ? 'Champion · Encore ' + Math.max(0, S.lvl - LADDER) : 'Match ' + S.lvl + ' of ' + LADDER;
      g.over({
        title: S.crowned ? 'Crown kept!' : 'Run over',
        message: S.crowned ? 'You beat Vela and won the crown. Encores won: ' + (S.lvl - LADDER - 1) + '.' : S.lvl === LADDER ? 'Vela the Champion kept her crown. So close!' : S.R.name + ' stopped you at match ' + S.lvl + ' of ' + LADDER + '. Vela waits at the top.',
        stats: [['Reached', top], ['Towers felled', S.felled], ['Counters', S.counters], ['Gold units', S.golds]],
        delay: 300
      });
    }
  }

  /* ---------- background ---------- */
  var field = null;
  function buildField() {
    if (fast) return;
    try {
      field = document.createElement('canvas'); field.width = W; field.height = H;
      var x = field.getContext('2d');
      var gr = x.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#140a1c'); gr.addColorStop(0.45, '#0b0f1e'); gr.addColorStop(0.55, '#0b0f1e'); gr.addColorStop(1, '#07121a');
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      /* meadow dots */
      var r = TA.rng(S.lvl * 977 + 3);
      for (var i = 0; i < 220; i++) {
        var px = r() * W, py = 60 + r() * (TRAY_Y - 80);
        x.globalAlpha = 0.12 + r() * 0.18;
        x.fillStyle = py < RIVER_Y ? (r() < 0.5 ? '#F472B6' : '#8B5CF6') : (r() < 0.5 ? '#35D9F2' : '#A3E635');
        x.beginPath(); x.arc(px, py, 0.8 + r() * 1.6, 0, TAU); x.fill();
      }
      x.globalAlpha = 1;
      /* lane paths */
      for (var l = 0; l < 3; l++) {
        var lg = x.createLinearGradient(0, RT_Y, 0, PT_Y);
        lg.addColorStop(0, 'rgba(244,114,182,0.13)'); lg.addColorStop(0.5, 'rgba(139,92,246,0.06)'); lg.addColorStop(1, 'rgba(53,217,242,0.13)');
        x.fillStyle = lg; TA.rrect(x, LX[l] - 46, RT_Y - 10, 92, PT_Y - RT_Y + 20, 30); x.fill();
        x.strokeStyle = 'rgba(160,170,255,0.12)'; x.lineWidth = 1.5; x.setLineDash([6, 10]);
        x.beginPath(); x.moveTo(LX[l] - 46, RT_Y + 20); x.lineTo(LX[l] - 46, PT_Y - 20); x.moveTo(LX[l] + 46, RT_Y + 20); x.lineTo(LX[l] + 46, PT_Y - 20); x.stroke();
        x.setLineDash([]);
        /* cobbles */
        for (var yy = RT_Y + 30; yy < PT_Y - 20; yy += 26) {
          if (Math.abs(yy - RIVER_Y) < RIVER_H) continue;
          x.fillStyle = 'rgba(200,210,255,0.05)';
          x.beginPath(); x.ellipse(LX[l] + (r() - 0.5) * 40, yy, 9 + r() * 6, 4 + r() * 2, 0, 0, TAU); x.fill();
        }
      }
      /* camps */
      var cg = x.createLinearGradient(0, 56, 0, 150);
      cg.addColorStop(0, 'rgba(244,114,182,0.22)'); cg.addColorStop(1, 'rgba(244,114,182,0)');
      x.fillStyle = cg; x.fillRect(0, 56, W, 94);
      var pg = x.createLinearGradient(0, PT_Y + 44, 0, PT_Y - 50);
      pg.addColorStop(0, 'rgba(53,217,242,0.22)'); pg.addColorStop(1, 'rgba(53,217,242,0)');
      x.fillStyle = pg; x.fillRect(0, PT_Y - 50, W, 94);
      /* river */
      var rg = x.createLinearGradient(0, RIVER_Y - RIVER_H / 2, 0, RIVER_Y + RIVER_H / 2);
      rg.addColorStop(0, '#0e2a4a'); rg.addColorStop(0.5, '#164a7a'); rg.addColorStop(1, '#0e2a4a');
      x.fillStyle = rg; x.fillRect(0, RIVER_Y - RIVER_H / 2, W, RIVER_H);
      x.strokeStyle = 'rgba(77,141,255,0.6)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(0, RIVER_Y - RIVER_H / 2); x.lineTo(W, RIVER_Y - RIVER_H / 2); x.moveTo(0, RIVER_Y + RIVER_H / 2); x.lineTo(W, RIVER_Y + RIVER_H / 2); x.stroke();
      /* sturdy bridges (the rope bridge is drawn live) */
      for (l = 0; l < 3; l++) {
        if (l === 1 && S.bridge) continue;
        drawPlankBridge(x, LX[l], '#6b5a8f', '#a998d8');
      }
    } catch (e) { field = null; }
  }
  function drawPlankBridge(x, cx, dark, light) {
    x.fillStyle = dark; TA.rrect(x, cx - 34, RIVER_Y - RIVER_H / 2 - 6, 68, RIVER_H + 12, 6); x.fill();
    x.strokeStyle = light; x.lineWidth = 1.5;
    for (var k = 0; k < 5; k++) { var py = RIVER_Y - RIVER_H / 2 - 2 + k * ((RIVER_H + 4) / 4); x.beginPath(); x.moveTo(cx - 30, py); x.lineTo(cx + 30, py); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,0.25)'; x.strokeRect(cx - 34, RIVER_Y - RIVER_H / 2 - 6, 68, RIVER_H + 12);
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    if (fast || !S) return;
    if (field) ctx.drawImage(field, 0, 0); else { ctx.fillStyle = '#0b0f1e'; ctx.fillRect(0, 0, W, H); }
    /* water shimmer */
    ctx.save();
    ctx.strokeStyle = 'rgba(125,200,255,0.35)'; ctx.lineWidth = 1.2;
    for (var i = 0; i < 9; i++) {
      var wx = ((clock * 22 + i * 61) % (W + 60)) - 30, wy = RIVER_Y - 8 + (i % 3) * 8;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 8, wy - 3, wx + 16, wy); ctx.stroke();
    }
    ctx.restore();
    /* selected card: lanes light up */
    var selT = S.sel > -1 ? S.deck[S.sel] : null;
    if (selT && S.phase === 'fight') {
      var ok = S.en >= T[selT].cost;
      for (var l = 0; l < 3; l++) {
        ctx.save(); ctx.globalAlpha = 0.12 + 0.07 * Math.sin(clock * 6 + l);
        ctx.fillStyle = ok ? COL.you : '#7a8299';
        TA.rrect(ctx, LX[l] - 70, RIVER_Y + 20, 140, PT_Y - RIVER_Y + 10, 26); ctx.fill();
        ctx.restore();
        ctx.save(); ctx.globalAlpha = 0.6 + 0.3 * Math.sin(clock * 6 + l);
        ctx.strokeStyle = ok ? COL.you : '#7a8299'; ctx.lineWidth = 2.5;
        var ay = SPAWN_P - 70 + Math.sin(clock * 5) * 4;
        ctx.beginPath(); ctx.moveTo(LX[l] - 12, ay + 10); ctx.lineTo(LX[l], ay - 4); ctx.lineTo(LX[l] + 12, ay + 10); ctx.stroke();
        ctx.restore();
      }
    }
    if (S.shrine) drawShrine(ctx);
    if (S.bridge) drawRopeBridge(ctx);
    drawTowers(ctx, 1);
    /* units sorted by y for depth */
    var list = S.units.slice().sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) drawUnitIn(ctx, list[i]);
    drawShots(ctx);
    drawTowers(ctx, 0);
    if (S.fog) drawFog(ctx);
    drawDecor(ctx);
  }
  function drawShrine(ctx) {
    var s = S.shrine, p = 0.5 + 0.5 * Math.sin(clock * 3);
    glow(ctx, s.x, s.y, s.r + 18, '#2EE6A8', 0.25 + 0.15 * p);
    ctx.save();
    ctx.strokeStyle = hexA('#2EE6A8', 0.5 + 0.3 * p); ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, clock * 0.6, clock * 0.6 + TAU); ctx.stroke(); ctx.setLineDash([]);
    /* lotus */
    ctx.translate(s.x + 52, s.y);
    for (var k = 0; k < 5; k++) {
      ctx.save(); ctx.rotate(-Math.PI / 2 + (k - 2) * 0.5);
      ctx.fillStyle = hexA('#2EE6A8', 0.75); ctx.beginPath(); ctx.ellipse(0, -9, 4.5, 10, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#eafff6'; ctx.beginPath(); ctx.arc(0, 0, 3.5 + p, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.fillStyle = '#2EE6A8'; ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.85; ctx.fillText('+', s.x + 52, s.y - 24 - p * 3); ctx.restore();
  }
  function drawRopeBridge(ctx) {
    var b = S.bridge, cx = LX[1], top = RIVER_Y - RIVER_H / 2 - 8, bot = RIVER_Y + RIVER_H / 2 + 8;
    var sh = b.creakT > 0 ? Math.sin(clock * 60) * 1.5 : 0;
    ctx.save();
    /* posts */
    ctx.fillStyle = '#8a6a3a';
    [[cx - 36, top], [cx + 36, top], [cx - 36, bot], [cx + 36, bot]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 4.5, 0, TAU); ctx.fill(); });
    if (b.broken) {
      ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 2;
      var sw = Math.sin(clock * 3) * 4;
      ctx.beginPath(); ctx.moveTo(cx - 36, top); ctx.quadraticCurveTo(cx - 30 + sw, top + 14, cx - 26 + sw, top + 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 36, bot); ctx.quadraticCurveTo(cx + 30 - sw, bot - 14, cx + 26 - sw, bot - 18); ctx.stroke();
      ctx.globalAlpha = 0.9;
      TA.text(ctx, Math.ceil(b.rebuild) + 's', cx, RIVER_Y, 14, COL.gold);
    } else {
      var hue = b.strain > 0.7 ? '#ff8a8a' : b.strain > 0.4 ? '#FFD166' : '#e2c48a';
      ctx.fillStyle = '#5b4426';
      for (var k = 0; k < 6; k++) {
        var py = top + 4 + k * ((bot - top - 8) / 5), cr = b.strain > (k + 1) / 7;
        ctx.save(); ctx.translate(cx + sh, py); ctx.rotate(cr ? (k % 2 ? 0.1 : -0.1) : 0);
        ctx.fillStyle = cr ? '#4a3620' : '#7a5a32'; ctx.fillRect(-30, -3, 60, 6);
        ctx.restore();
      }
      ctx.strokeStyle = hue; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 36, top); ctx.quadraticCurveTo(cx - 40 + sh, RIVER_Y, cx - 36, bot); ctx.moveTo(cx + 36, top); ctx.quadraticCurveTo(cx + 40 + sh, RIVER_Y, cx + 36, bot); ctx.stroke();
      /* rope meter */
      ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, cx + 44, RIVER_Y - 6, 34, 12, 6); ctx.fill();
      ctx.fillStyle = hue; TA.rrect(ctx, cx + 46, RIVER_Y - 4, 30 * (1 - b.strain), 8, 4); ctx.fill();
    }
    ctx.restore();
  }
  function drawFog(ctx) {
    ctx.save();
    var x0 = 318, y0 = 150, y1 = 470;
    var gr = ctx.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, 'rgba(196,181,253,0)'); gr.addColorStop(0.15, 'rgba(120,110,170,0.72)'); gr.addColorStop(0.85, 'rgba(120,110,170,0.72)'); gr.addColorStop(1, 'rgba(196,181,253,0)');
    ctx.fillStyle = gr; ctx.fillRect(x0, y0, W - x0, y1 - y0);
    for (var i = 0; i < 7; i++) {
      var fx = x0 + 20 + ((clock * 9 + i * 47) % 150), fy = y0 + 30 + i * 42;
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#d9d0ff';
      ctx.beginPath(); ctx.ellipse(fx, fy, 34, 12, 0, 0, TAU); ctx.fill();
    }
    /* hint of hidden rival units */
    ctx.globalAlpha = 0.55 + 0.2 * Math.sin(clock * 4);
    var hidden = 0;
    S.units.forEach(function (u) { if (!u.dead && u.team === 1 && !visible(u)) hidden++; });
    if (hidden) TA.text(ctx, '?', LX[2] + Math.sin(clock * 2) * 10, 300, 26, '#ffffff');
    ctx.restore();
  }
  function drawTowers(ctx, team) {
    for (var i = 0; i < S.towers.length; i++) {
      var t = S.towers[i];
      if (t.team !== team) continue;
      var col = team ? COL.foe : COL.you, col2 = team ? COL.foe2 : COL.you2;
      ctx.save();
      var jx = t.hitT > 0 ? (Math.random() - 0.5) * 4 : 0;
      ctx.translate(t.x + jx, t.y);
      if (!t.alive) {
        ctx.fillStyle = '#20243a';
        for (var k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(Math.cos(k * 1.3) * 16, Math.sin(k * 2.1) * 8 + 6, 7 + (k % 3) * 2, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = hexA(col, 0.35); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 6, 22, 0, TAU); ctx.stroke();
        if (t.fallT < 6 && Math.random() < 0.08 && !fast) S.decor.push({ k: 'smoke', x: t.x + (Math.random() - 0.5) * 20, y: t.y, t: 0 });
        ctx.restore();
        continue;
      }
      glow(ctx, 0, 0, 52, col, 0.22);
      /* base */
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 20, 30, 9, 0, 0, TAU); ctx.fill();
      var bg = ctx.createLinearGradient(0, -30, 0, 22);
      bg.addColorStop(0, '#2a2f52'); bg.addColorStop(1, '#141830');
      ctx.fillStyle = bg; TA.rrect(ctx, -22, -18, 44, 38, 10); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
      /* crenels */
      ctx.fillStyle = '#2a2f52';
      for (k = -1; k <= 1; k++) { TA.rrect(ctx, k * 15 - 6, -28, 12, 12, 3); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
      /* face window */
      ctx.fillStyle = hexA(col, t.hitT > 0 ? 1 : 0.75); TA.rrect(ctx, -9, -6, 18, 16, 8); ctx.fill();
      ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(-4, 1, 2, 0, TAU); ctx.arc(4, 1, 2, 0, TAU); ctx.fill();
      /* gem */
      var gy = -38 + Math.sin(clock * 2.5 + t.lane) * 2;
      glow(ctx, 0, gy, 16, col2, 0.6);
      ctx.fillStyle = col2; ctx.beginPath(); ctx.moveTo(0, gy - 8); ctx.lineTo(6, gy); ctx.lineTo(0, gy + 8); ctx.lineTo(-6, gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(0, gy - 6); ctx.lineTo(3, gy - 1); ctx.lineTo(0, gy); ctx.fill();
      ctx.restore();
      /* health bar */
      var by = team ? t.y + 28 : t.y + 30, fr = C(t.hp / t.max, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.85)'; TA.rrect(ctx, t.x - 30, by, 60, 8, 4); ctx.fill();
      ctx.fillStyle = fr < 0.3 ? '#ff6b8b' : col; TA.rrect(ctx, t.x - 29, by + 1, 58 * fr, 6, 3); ctx.fill();
    }
  }
  function drawShots(ctx) {
    for (var i = 0; i < S.shots.length; i++) {
      var s = S.shots[i];
      if (S.fog && s.lane === 2 && s.team === 1 && s.y > 150 && s.y < 470) continue;
      var col = s.team ? COL.foe : COL.you;
      if (s.k === 'bomb') {
        var k = C(s.t / s.dur, 0, 1), hgt = Math.sin(k * Math.PI) * 46;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 6, 3, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2a2140'; ctx.beginPath(); ctx.arc(s.x, s.y - hgt, 6, 0, TAU); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
        glow(ctx, s.x + 3, s.y - hgt - 6, 8, COL.gold, 0.8);
      } else if (s.k === 'tshot') {
        glow(ctx, s.x, s.y, 10, col, 0.6);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, TAU); ctx.fill();
      } else {
        glow(ctx, s.x, s.y, 12, s.gold ? COL.gold : col, 0.7);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, TAU); ctx.fill();
      }
    }
  }
  function drawUnitIn(ctx, u) {
    if (!visible(u)) return;
    var a = u.fall ? C(1 - u.fall / 1.1, 0, 1) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    var y = u.y + (u.fall ? u.fall * 10 : 0), x = u.x + (u.fall ? Math.sin(u.fall * 6) * 6 : 0);
    var lunge = u.atkT > 0 ? Math.sin((u.atkT / 0.2) * Math.PI) * 5 * (u.team ? 1 : -1) : 0;
    var sc = Math.min(1, u.spawnT * 5) * (u.fall ? 1 - u.fall * 0.4 : 1);
    if (u.charged && !u.fall) glow(ctx, x, y + lunge, u.r * 1.9, u.team ? COL.foe : COL.gold, 0.22 + 0.08 * Math.sin(clock * 8 + u.id));
    drawUnit(ctx, u.type, x, y + lunge, u.team, u.moving ? u.walk : 0, u.hitT > 0, u.gold, sc);
    if (u.fall && u.fall < 1.1) {
      ctx.strokeStyle = 'rgba(180,220,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, u.r + 6, 0, TAU); ctx.stroke();
    }
    if (u.hp < u.max && !u.fall) {
      var w = u.r * 2 + 4, fr = C(u.hp / u.max, 0, 1);
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; ctx.fillRect(x - w / 2, y - u.r - 10, w, 4);
      ctx.fillStyle = u.team ? COL.foe : COL.you; ctx.fillRect(x - w / 2, y - u.r - 10, w * fr, 4);
    }
    ctx.restore();
  }
  /* a critter: team body colour, type shape and accessory, eyes looking ahead */
  /* Unit bodies are painted once per look into a small sprite, then stamped. */
  var unitCache = {};
  function unitSprite(type, team, flash, gold) {
    var key = type + team + (flash ? 'f' : '') + (gold ? 'g' : '');
    if (unitCache[key]) return unitCache[key];
    var r = T[type].r, half = Math.ceil(r * 2.9), res = 2;
    var c = document.createElement('canvas'); c.width = c.height = half * 2 * res;
    var x = c.getContext('2d');
    x.scale(res, res); x.translate(half, half);
    paintUnit(x, type, team, flash, gold);
    return (unitCache[key] = { c: c, half: half });
  }
  function drawUnit(ctx, type, x, y, team, walk, flash, gold, sc) {
    var d = T[type], r = d.r;
    var deep = team ? '#7a2a6a' : '#1f5f9a';
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc || 1, sc || 1);
    var bob = Math.sin(walk * 2) * (type === 'zips' ? 2.4 : 1.4);
    if (type === 'glim') bob = Math.sin(clock * 4 + x) * 2.5;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, r * 0.75, r * 0.9, r * 0.35, 0, 0, TAU); ctx.fill();
    if (gold) glow(ctx, 0, 0, r * 2.4, COL.gold, 0.45);
    ctx.translate(0, -Math.abs(bob));
    if (type !== 'glim') {
      var fs = Math.sin(walk * 2) * r * 0.25;
      ctx.fillStyle = deep;
      ctx.beginPath(); ctx.ellipse(-r * 0.45, r * 0.7 + fs * 0.2, r * 0.28, r * 0.2, 0, 0, TAU); ctx.ellipse(r * 0.45, r * 0.7 - fs * 0.2, r * 0.28, r * 0.2, 0, 0, TAU); ctx.fill();
    }
    var sp = fast ? null : unitSprite(type, team, flash, gold);
    if (sp) ctx.drawImage(sp.c, -sp.half, -sp.half, sp.half * 2, sp.half * 2);
    if (type === 'puff') glow(ctx, r * 0.3, -r * 1.88, r * 0.5, COL.gold, 0.4 + 0.4 * Math.sin(clock * 14));
    if (type === 'glim') glow(ctx, 0, -r * 1.75, r * (0.7 + 0.2 * Math.sin(clock * 6)), d.acc, 0.5);
    ctx.restore();
  }
  function paintUnit(ctx, type, team, flash, gold) {
    var d = T[type], r = d.r, dir = team ? 1 : -1, walk = 0;
    var body = team ? COL.foe : COL.you, deep = team ? '#7a2a6a' : '#1f5f9a';
    ctx.save();
    /* ears for zips */
    if (type === 'zips') {
      ctx.fillStyle = d.acc;
      ctx.save(); ctx.rotate(-0.35 + Math.sin(walk * 2) * 0.1); ctx.beginPath(); ctx.ellipse(-r * 0.4, -r * 1.05, r * 0.25, r * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(0.35 - Math.sin(walk * 2) * 0.1); ctx.beginPath(); ctx.ellipse(r * 0.4, -r * 1.05, r * 0.25, r * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    if (type === 'chomp') {
      ctx.fillStyle = d.acc;
      ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.6); ctx.lineTo(-r * 0.5, -r * 1.15); ctx.lineTo(-r * 0.25, -r * 0.75); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 0.6); ctx.lineTo(r * 0.5, -r * 1.15); ctx.lineTo(r * 0.25, -r * 0.75); ctx.fill();
    }
    /* body */
    var bg = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    bg.addColorStop(0, flash ? '#ffffff' : '#ffffff'); bg.addColorStop(0.25, flash ? '#ffffff' : body); bg.addColorStop(1, flash ? '#ffd0e0' : deep);
    ctx.fillStyle = bg;
    if (type === 'puff') {
      ctx.beginPath(); ctx.arc(-r * 0.45, r * 0.1, r * 0.65, 0, TAU); ctx.arc(r * 0.45, r * 0.1, r * 0.65, 0, TAU); ctx.arc(0, -r * 0.25, r * 0.75, 0, TAU); ctx.fill();
    } else if (type === 'bonk') {
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.92, 0, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = gold ? COL.gold : hexA('#ffffff', 0.5); ctx.lineWidth = gold ? 2.5 : 1.2;
    if (type !== 'puff') ctx.stroke();
    /* eyes */
    var ey = -r * 0.15 + dir * r * 0.12, es = type === 'chomp' ? 0.2 : 0.26;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-r * 0.36, ey, r * es, r * (es + 0.06), 0, 0, TAU); ctx.ellipse(r * 0.36, ey, r * es, r * (es + 0.06), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.ink;
    var pd = dir * r * 0.09;
    ctx.beginPath(); ctx.arc(-r * 0.34, ey + pd, r * es * 0.55, 0, TAU); ctx.arc(r * 0.38, ey + pd, r * es * 0.55, 0, TAU); ctx.fill();
    /* mouth */
    if (type === 'chomp') {
      ctx.fillStyle = '#2a0f2a';
      ctx.beginPath(); ctx.ellipse(0, r * 0.38, r * 0.5, r * 0.22, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r * 0.3, r * 0.36, r * 0.16, r * 0.16); ctx.fillRect(r * 0.14, r * 0.36, r * 0.16, r * 0.16);
    } else {
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, r * 0.3, r * 0.18, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    /* cheeks */
    ctx.fillStyle = 'rgba(255,140,190,0.45)';
    ctx.beginPath(); ctx.arc(-r * 0.62, r * 0.22, r * 0.13, 0, TAU); ctx.arc(r * 0.62, r * 0.22, r * 0.13, 0, TAU); ctx.fill();
    /* accessories */
    if (type === 'bonk') {
      ctx.save(); ctx.translate(r * 0.85, r * 0.2);
      ctx.fillStyle = '#1b2a10'; ctx.strokeStyle = d.acc; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.45, -r * 0.4); ctx.lineTo(r * 0.4, r * 0.25); ctx.lineTo(0, r * 0.55); ctx.lineTo(-r * 0.4, r * 0.25); ctx.lineTo(-r * 0.45, -r * 0.4); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = d.acc; ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = d.acc; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r * 0.98, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    } else if (type === 'glim') {
      ctx.strokeStyle = hexA('#ffffff', 0.7); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.4, -r * 1.4, 0, -r * 1.7); ctx.stroke();
      glow(ctx, 0, -r * 1.75, r * 0.9, d.acc, 0.9);
      ctx.fillStyle = '#eaffff'; ctx.beginPath(); ctx.arc(0, -r * 1.75, r * 0.3, 0, TAU); ctx.fill();
    } else if (type === 'puff') {
      ctx.fillStyle = '#231a33'; ctx.beginPath(); ctx.arc(0, -r * 1.05, r * 0.42, 0, TAU); ctx.fill();
      ctx.strokeStyle = d.acc; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 1.4); ctx.quadraticCurveTo(r * 0.45, -r * 1.7, r * 0.3, -r * 1.85); ctx.stroke();
      glow(ctx, r * 0.3, -r * 1.88, r * 0.5, COL.gold, 0.6 + 0.4 * Math.sin(clock * 14));
    }
    if (gold) {
      ctx.fillStyle = COL.gold;
      var cy = -r - (type === 'glim' || type === 'puff' ? r * 1.15 : 4) - 4;
      ctx.beginPath(); ctx.moveTo(-6, cy + 4); ctx.lineTo(-6, cy - 3); ctx.lineTo(-3, cy); ctx.lineTo(0, cy - 5); ctx.lineTo(3, cy); ctx.lineTo(6, cy - 3); ctx.lineTo(6, cy + 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function updateDecor(dt) {
    for (var i = S.decor.length - 1; i >= 0; i--) {
      var d = S.decor[i]; d.t += dt;
      if ((d.k === 'ghost' && d.t > 0.9) || (d.k === 'smoke' && d.t > 1.4) || (d.k === 'leap' && d.t > 0.5)) S.decor.splice(i, 1);
    }
    if (S.decor.length > 80) S.decor.splice(0, S.decor.length - 80);
  }
  function drawDecor(ctx) {
    for (var i = 0; i < S.decor.length; i++) {
      var d = S.decor[i];
      ctx.save();
      if (d.k === 'ghost') {
        ctx.globalAlpha = C(1 - d.t / 0.9, 0, 1) * 0.8;
        var gy = d.y - d.t * 40;
        ctx.fillStyle = d.col;
        ctx.beginPath(); ctx.moveTo(d.x, gy - 7); for (var k = 0; k < 5; k++) { var ang = -Math.PI / 2 + k * TAU / 5; ctx.lineTo(d.x + Math.cos(ang) * 7, gy + Math.sin(ang) * 7); ctx.lineTo(d.x + Math.cos(ang + TAU / 10) * 3, gy + Math.sin(ang + TAU / 10) * 3); } ctx.closePath(); ctx.fill();
      } else if (d.k === 'smoke') {
        ctx.globalAlpha = C(1 - d.t / 1.4, 0, 1) * 0.35;
        ctx.fillStyle = '#9aa3c7'; ctx.beginPath(); ctx.arc(d.x, d.y - d.t * 30, 6 + d.t * 8, 0, TAU); ctx.fill();
      } else if (d.k === 'leap') {
        var k2 = C(d.t / 0.5, 0, 1);
        var lx = TA.lerp(d.x0, d.x1, k2), ly = TA.lerp(d.y0, d.y1, k2) - Math.sin(k2 * Math.PI) * 40;
        ctx.globalAlpha = 1 - k2 * 0.5; glow(ctx, lx, ly, d.r * 1.6, d.col, 0.8);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(lx, ly, d.r * 0.5, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  /* ---------- HUD ---------- */
  function cardRects() {
    var n = S.deck.length, gap = 8, w = Math.min(104, (W - 20 - gap * (n - 1)) / n), total = n * w + (n - 1) * gap, x0 = (W - total) / 2;
    var out = [];
    for (var i = 0; i < n; i++) out.push({ x: x0 + i * (w + gap), y: TRAY_Y, w: w, h: TRAY_H });
    return out;
  }
  function drawPortrait(ctx, R, x, y, r) {
    ctx.save(); ctx.translate(x, y);
    glow(ctx, 0, 0, r * 1.8, R.col, 0.35);
    var gr = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, R.col); gr.addColorStop(1, hexA(R.col, 0.5));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.05, r * 0.2, r * 0.26, 0, 0, TAU); ctx.ellipse(r * 0.35, -r * 0.05, r * 0.2, r * 0.26, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(-r * 0.33, r * 0.02, r * 0.11, 0, TAU); ctx.arc(r * 0.37, r * 0.02, r * 0.11, 0, TAU); ctx.fill();
    ctx.strokeStyle = COL.ink; ctx.lineWidth = Math.max(1.2, r * 0.08);
    ctx.beginPath(); ctx.arc(0, r * 0.35, r * 0.2, 0.15, Math.PI - 0.15); ctx.stroke();
    var h = R.hat;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = R.col; ctx.lineWidth = 2;
    if (h === 'sprout') { ctx.fillStyle = COL.green; ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 1.05, r * 0.3, r * 0.14, -0.5, 0, TAU); ctx.ellipse(r * 0.25, -r * 1.05, r * 0.3, r * 0.14, 0.5, 0, TAU); ctx.fill(); }
    else if (h === 'horns') { ctx.fillStyle = '#e8ddff'; ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.6); ctx.lineTo(-r * 0.55, -r * 1.2); ctx.lineTo(-r * 0.3, -r * 0.8); ctx.moveTo(r * 0.7, -r * 0.6); ctx.lineTo(r * 0.55, -r * 1.2); ctx.lineTo(r * 0.3, -r * 0.8); ctx.fill(); }
    else if (h === 'bow') { ctx.fillStyle = COL.foe; ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(-r * 0.5, -r * 1.2); ctx.lineTo(-r * 0.5, -r * 0.65); ctx.closePath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(r * 0.5, -r * 1.2); ctx.lineTo(r * 0.5, -r * 0.65); ctx.closePath(); ctx.fill(); }
    else if (h === 'fuse') { ctx.strokeStyle = '#ffe2a8'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.4, -r * 1.4, r * 0.2, -r * 1.6); ctx.stroke(); glow(ctx, r * 0.2, -r * 1.6, r * 0.5, COL.gold, 0.9); }
    else if (h === 'leaf') { ctx.fillStyle = '#2EE6A8'; ctx.beginPath(); ctx.ellipse(r * 0.1, -r * 1.05, r * 0.22, r * 0.45, 0.6, 0, TAU); ctx.fill(); }
    else if (h === 'hood') { ctx.fillStyle = hexA('#6b5bb8', 0.9); ctx.beginPath(); ctx.arc(0, -r * 0.2, r * 1.06, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(r * 0.9, -r * 0.4); ctx.quadraticCurveTo(0, -r * 0.75, -r * 0.9, -r * 0.4); ctx.closePath(); ctx.fill(); }
    else if (h === 'crown') { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.75); ctx.lineTo(-r * 0.6, -r * 1.3); ctx.lineTo(-r * 0.3, -r * 1.0); ctx.lineTo(0, -r * 1.45); ctx.lineTo(r * 0.3, -r * 1.0); ctx.lineTo(r * 0.6, -r * 1.3); ctx.lineTo(r * 0.6, -r * 0.75); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function fmtT(t) { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function drawHud(g, ctx) {
    /* top bar */
    ctx.fillStyle = 'rgba(8,10,18,0.82)'; ctx.fillRect(0, 0, W, 56);
    ctx.fillStyle = hexA(S.R.col, 0.5); ctx.fillRect(0, 55, W, 1.5);
    drawPortrait(ctx, S.R, 30, 30, 16);
    TA.text(ctx, S.R.name.toUpperCase() + (S.R.champ ? ' · CHAMPION' : ''), 56, 21, 15, S.R.col, 'left');
    TA.text(ctx, S.lvl <= LADDER ? 'Match ' + S.lvl + ' of ' + LADDER : 'Encore ' + (S.lvl - LADDER), 56, 40, 11.5, '#c9d6ff', 'left', '600');
    var tc = S.rush ? (Math.sin(clock * 10) > 0 ? COL.foe : '#ffffff') : '#ffffff';
    TA.text(ctx, fmtT(S.phase === 'intro' ? MATCH_T : S.timer), W / 2 + 20, 24, 22, tc);
    TA.text(ctx, S.ot ? 'SUDDEN x3' : S.rush ? 'RUSH x2' : 'KO ' + Math.round(S.ko[0]) + '–' + Math.round(S.ko[1]), W / 2 + 20, 44, 10.5, S.rush || S.ot ? COL.foe : '#8f9bc4', 'center', '700');
    /* towers tally + hearts */
    var tl = towersLeft(0), tr = towersLeft(1);
    TA.text(ctx, tl + ' vs ' + tr, W - 78, 21, 14, '#ffffff');
    TA.text(ctx, 'towers', W - 78, 38, 10, '#8f9bc4', 'center', '600');
    for (var i = 0; i < 3; i++) heart(ctx, W - 32 + (i - 1) * 0 , 14 + i * 13, i < S.crests);
    /* energy bar */
    var full = S.en >= goldAt() - 0.001;
    ctx.fillStyle = 'rgba(8,10,18,0.85)'; TA.rrect(ctx, 14, EBAR_Y - 4, W - 28, 22, 11); ctx.fill();
    var segW = (W - 70) / EMAX;
    for (i = 0; i < EMAX; i++) {
      var f = C(S.en - i, 0, 1), sx = 42 + i * segW;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, sx + 1, EBAR_Y, segW - 3, 14, 5); ctx.fill();
      if (f > 0) { ctx.fillStyle = full ? COL.gold : (i < 3 ? COL.violet : i < 7 ? '#a06bff' : '#c58cff'); if (full) ctx.fillStyle = COL.gold; TA.rrect(ctx, sx + 1, EBAR_Y, (segW - 3) * f, 14, 5); ctx.fill(); }
    }
    if (full) glow(ctx, W / 2, EBAR_Y + 7, 130, COL.gold, 0.18 + 0.1 * Math.sin(clock * 6));
    TA.text(ctx, Math.floor(S.en), 27, EBAR_Y + 7, 14, full ? COL.gold : '#ffffff');
    if (full) TA.text(ctx, 'GOLD READY', W / 2, EBAR_Y - 12, 12, COL.gold);
    /* cards */
    var rs = cardRects();
    for (i = 0; i < rs.length; i++) drawCard(ctx, i, rs[i], full);
  }
  function heart(ctx, x, y, on) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = on ? '#ff5f8f' : 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-7, -1, -4, -7, 0, -3); ctx.bezierCurveTo(4, -7, 7, -1, 0, 4); ctx.fill();
    ctx.restore();
  }
  function drawCard(ctx, i, r, full) {
    var type = S.deck[i], d = T[type], sel = S.sel === i, ok = S.en >= d.cost;
    var lift = sel ? -8 : 0, isNew = S.R.unlock === type && S.phase !== 'result' && clock % 1 < 0.6 && S.callouts.length && S.callouts[0].unit === type;
    ctx.save();
    ctx.translate(0, lift);
    if (sel) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.9, full ? COL.gold : COL.you, 0.4);
    var bg = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    bg.addColorStop(0, ok ? '#1d2346' : '#151829'); bg.addColorStop(1, ok ? '#11152c' : '#0d0f1b');
    ctx.fillStyle = bg; TA.rrect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = sel ? (full ? COL.gold : COL.you) : ok ? hexA(d.acc, 0.8) : 'rgba(255,255,255,0.14)'; ctx.lineWidth = sel ? 3 : isNew ? 3 : 1.6;
    if (isNew) ctx.strokeStyle = COL.gold;
    ctx.stroke();
    /* charge fill while unaffordable */
    if (!ok) {
      var f = C(S.en / d.cost, 0, 1);
      ctx.save(); TA.rrect(ctx, r.x, r.y, r.w, r.h, 12); ctx.clip();
      ctx.fillStyle = 'rgba(139,92,246,0.16)'; ctx.fillRect(r.x, r.y + r.h * (1 - f), r.w, r.h * f);
      ctx.restore();
    }
    ctx.globalAlpha = ok ? 1 : 0.55;
    drawUnit(ctx, type, r.x + r.w / 2, r.y + (type === 'glim' || type === 'puff' ? 36 : 30), 0, ok ? clock * 3 : 0, false, full && ok, type === 'chomp' ? 0.75 : type === 'zips' ? 1.25 : 1.05);
    ctx.globalAlpha = 1;
    TA.text(ctx, d.name, r.x + r.w / 2, r.y + r.h - 22, 12.5, ok ? '#ffffff' : '#8a90a8');
    TA.text(ctx, d.beats, r.x + r.w / 2, r.y + r.h - 9, 9.5, ok ? d.acc : '#6c7290', 'center', '700');
    /* cost bubble */
    ctx.fillStyle = ok ? COL.violet : '#3a3560'; ctx.beginPath(); ctx.arc(r.x + 13, r.y + 13, 11, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();
    TA.text(ctx, d.cost, r.x + 13, r.y + 13.5, 13, '#ffffff');
    if (!isTouch()) TA.text(ctx, String(i + 1), r.x + r.w - 10, r.y + 12, 10, '#6c7290');
    ctx.restore();
  }
  function drawTop(g, ctx) {
    if (!S || fast) return;
    drawHud(g, ctx);
    if (S.phase === 'fight') drawCallout(ctx);
    if (S.phase === 'fight' && S.tutor && S.lvl === 1) drawTutor(ctx);
    if (S.tipT > 0) { ctx.globalAlpha = C(S.tipT / 0.3, 0, 1); TA.text(ctx, S.tip, W / 2, TRAY_Y - 40, 15, '#ffb3c8'); ctx.globalAlpha = 1; }
    if (S.bannerT > 0 && S.phase === 'fight') {
      var a = C(S.bannerT / 0.35, 0, 1), sc = 1 + Math.max(0, S.bannerT - 0.9) * 0.5;
      ctx.globalAlpha = a;
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.font = '800 ' + Math.round(32 * sc) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.strokeText(S.banner, W / 2, 262);
      TA.text(ctx, S.banner, W / 2, 262, Math.round(32 * sc), S.bannerCol);
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, 292, 14, '#dfe6ff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (S.phase === 'intro') drawIntro(ctx);
    if (S.phase === 'result') drawResult(ctx);
    if (S.phase === 'crown') drawCrown(ctx);
  }
  function drawCallout(ctx) {
    if (!S.callouts.length) return;
    var c = S.callouts[0], dur = c.short ? 3.2 : 5, al = C(c.t / 0.25, 0, 1) * C((dur - c.t) / 0.4, 0, 1);
    var y0 = 410 + (1 - TA.ease(c.t * 3)) * 16;
    if (c.gold) y0 = 470;
    ctx.save(); ctx.globalAlpha = al;
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; TA.rrect(ctx, 26, y0, W - 52, 74, 14); ctx.fill();
    ctx.strokeStyle = c.col; ctx.lineWidth = 2; ctx.stroke();
    if (c.unit) drawUnit(ctx, c.unit, 62, y0 + 40, 0, clock * 3, false, false, c.unit === 'chomp' ? 0.9 : 1.2);
    var tx = c.unit ? 100 : 44;
    TA.text(ctx, c.title, tx, y0 + 18, 15, c.col, 'left');
    wrap(ctx, c.text, tx, y0 + 38, W - 40 - tx, 15, 12, '#dfe6ff');
    /* pointer to the feature */
    if (c.feat && c.t < dur) {
      var fx = c.feat === 'shrine' ? LX[0] : c.feat === 'fog' ? LX[2] : LX[1], fy = c.feat === 'fog' ? 300 : RIVER_Y;
      ctx.strokeStyle = c.col; ctx.lineWidth = 2.5; ctx.globalAlpha = al * (0.6 + 0.4 * Math.sin(clock * 8));
      ctx.beginPath(); ctx.arc(fx, fy, 44 + Math.sin(clock * 6) * 4, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  function wrap(ctx, str, x, y, maxW, lh, size, col) {
    ctx.font = '600 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), line = '', yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { TA.text(ctx, line, x, yy, size, col, 'left', '600'); line = words[i]; yy += lh; }
      else line = test;
    }
    if (line) TA.text(ctx, line, x, yy, size, col, 'left', '600');
  }
  function drawTutor(ctx) {
    var rs = cardRects(), a = 1;
    var msg, sub, px, py;
    if (S.sel < 0) {
      var r = rs[0]; px = r.x + r.w / 2; py = r.y - 12;
      msg = isTouch() ? 'TAP A CARD' : 'CLICK A CARD (or press 1)'; sub = 'Bonk costs 3 energy';
    } else {
      px = LX[1]; py = SPAWN_P - 40;
      msg = isTouch() ? 'NOW TAP A LANE' : 'NOW CLICK A LANE (or A S D)'; sub = 'Your unit marches up it and fights';
    }
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, 60, 452, W - 120, 52, 14); ctx.fill();
    ctx.strokeStyle = hexA(COL.you, 0.6 + 0.4 * Math.sin(clock * 5)); ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, msg, W / 2, 470, 17, COL.you);
    TA.text(ctx, sub, W / 2, 490, 12, '#c9d6ff', 'center', '600');
    /* pointing finger: a bouncing arrow */
    var b = Math.sin(clock * 6) * 6;
    ctx.fillStyle = COL.gold;
    ctx.beginPath(); ctx.moveTo(px, py + b); ctx.lineTo(px - 10, py - 14 + b); ctx.lineTo(px + 10, py - 14 + b); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawIntro(ctx) {
    var t = S.phaseT, a = C(t * 4, 0, 1) * C((S.introDur - t) / 0.3, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(4,5,12,' + 0.65 * a + ')'; ctx.fillRect(0, 56, W, TRAY_Y - 80);
    ctx.globalAlpha = a;
    var slide = (1 - TA.ease(t * 2.5)) * 30;
    TA.text(ctx, S.lvl <= LADDER ? 'MATCH ' + S.lvl + ' OF ' + LADDER : 'ENCORE ' + (S.lvl - LADDER), W / 2, 170 - slide, 15, '#dfe6ff', 'center', '700');
    drawPortrait(ctx, S.R, W / 2, 240, 38);
    TA.text(ctx, S.R.name.toUpperCase(), W / 2, 312, 38, S.R.col);
    TA.text(ctx, S.R.trick, W / 2, 344, 14, '#dfe6ff', 'center', '600');
    var goal = 'Knock down 3 towers, or hold more in ' + MATCH_T + 's';
    TA.text(ctx, goal, W / 2, 380, 13, COL.you, 'center', '700');
    if (S.twist) TA.text(ctx, 'Today: ' + S.twist.name + ' · ' + S.twist.text, W / 2, 406, 12, COL.gold, 'center', '700');
    if (S.crests < 3) TA.text(ctx, S.crests + (S.crests === 1 ? ' heart left' : ' hearts left'), W / 2, 430, 12, '#ff8fb0', 'center', '700');
    ctx.restore();
  }
  function drawResult(ctx) {
    var r = S.result, t = S.phaseT, a = C(t * 3, 0, 1) * C((3.4 - t) / 0.3, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(4,5,12,' + 0.78 * a + ')'; ctx.fillRect(0, 56, W, TRAY_Y - 80);
    ctx.globalAlpha = a;
    var sc = 1 + Math.max(0, 0.3 - t) * 1.2;
    TA.text(ctx, r.title, W / 2, 230, Math.round(40 * sc), r.won ? COL.gold : r.draw ? '#c9d6ff' : COL.foe);
    TA.text(ctx, r.sub, W / 2, 268, 14, '#dfe6ff', 'center', '600');
    if (r.won) {
      for (var i = 0; i < r.lines.length; i++) {
        if (t < 0.4 + i * 0.25) break;
        TA.text(ctx, r.lines[i][0], W / 2 - 90, 312 + i * 26, 14, '#c9d6ff', 'left', '600');
        TA.text(ctx, '+' + r.lines[i][1], W / 2 + 90, 312 + i * 26, 15, COL.gold, 'right');
      }
      if (S.lvl < LADDER) TA.text(ctx, 'Next: ' + RIVALS[S.lvl].name, W / 2, 410, 13, '#8f9bc4', 'center', '700');
    } else if (r.draw) {
      TA.text(ctx, 'Push harder: stack two units in one lane', W / 2, 312, 13, '#c9d6ff', 'center', '600');
    } else {
      TA.text(ctx, S.crests > 0 ? 'Try ' + S.R.name + ' again · ' + S.crests + (S.crests === 1 ? ' heart left' : ' hearts left') : 'No hearts left', W / 2, 312, 14, '#ffb3c8', 'center', '700');
      TA.text(ctx, 'Tip: send the card that beats what is coming', W / 2, 340, 12, '#8f9bc4', 'center', '600');
    }
    ctx.restore();
  }
  function drawCrown(ctx) {
    var t = S.phaseT, a = C(t * 2, 0, 1) * C((4.6 - t) / 0.4, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(4,5,12,' + 0.7 * a + ')'; ctx.fillRect(0, 56, W, TRAY_Y - 80);
    ctx.globalAlpha = a;
    var by = 210 + Math.sin(clock * 3) * 4;
    glow(ctx, W / 2, by, 110, COL.gold, 0.5);
    ctx.fillStyle = COL.gold;
    ctx.beginPath(); ctx.moveTo(W / 2 - 50, by + 26); ctx.lineTo(W / 2 - 50, by - 22); ctx.lineTo(W / 2 - 25, by); ctx.lineTo(W / 2, by - 36); ctx.lineTo(W / 2 + 25, by); ctx.lineTo(W / 2 + 50, by - 22); ctx.lineTo(W / 2 + 50, by + 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.foe; ctx.beginPath(); ctx.arc(W / 2, by + 10, 7, 0, TAU); ctx.fill();
    TA.text(ctx, 'YOU WON THE CROWN!', W / 2, 296, 30, COL.gold);
    TA.text(ctx, 'All seven rivals beaten. +3000', W / 2, 330, 14, '#ffffff', 'center', '700');
    TA.text(ctx, 'Encore matches go on for score.', W / 2, 356, 13, '#c9d6ff', 'center', '600');
    ctx.restore();
  }

  /* ---------- input ---------- */
  function cardAt(x, y) {
    var rs = cardRects();
    for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 14 && y <= H) return i; }
    return -1;
  }
  function skip() {
    if (S.phase === 'intro' && S.phaseT > 0.6) S.phaseT = Math.max(S.phaseT, S.introDur - 0.2);
    else if (S.phase === 'result' && S.phaseT > 1.2) S.phaseT = Math.max(S.phaseT, 3.3);
    else if (S.phase === 'crown' && S.phaseT > 2) S.phaseT = Math.max(S.phaseT, 4.5);
  }
  function selectCard(g, i) {
    if (i < 0 || i >= S.deck.length) return;
    if (S.sel === i && S.phase === 'fight') { S.sel = -1; g.sfx('click'); return; }
    S.sel = i; g.sfx('click');
    if (S.en < T[S.deck[i]].cost) { S.tip = 'Charging · ' + T[S.deck[i]].cost + ' energy'; S.tipT = 0.9; }
  }
  function laneTap(g, lane) {
    if (S.phase !== 'fight') return;
    if (S.sel < 0) { S.tip = 'Pick a card first'; S.tipT = 1; g.sfx('miss'); return; }
    playCard(g, S.sel, lane);
  }
  if (/[?&]debug\b/.test(location.search)) {
    window.__lane = function () { return S; };
    window.__laneCards = function () { return cardRects(); };
    window.__laneFast = function (v) { fast = !!v; };
    window.__laneT = T;
    window.__laneSpawn = function (team, type, lane, gold) { return spawn(team, type, lane, gold); };
    window.__laneJump = function (lvl) { var g = TA.current; S.lvl = lvl; if (lvl > LADDER) S.crowned = true; startMatch(g); };
  }
  TA.run({
    slug: 'lane-siege', width: W, height: H, maxScale: 1.25,
    coachAt: 0.22,
    waitForInput: true,
    waitText: isTouch() ? 'Touch the game to begin' : 'Click or press Space to begin',
    coach: isTouch() ? 'Tap a card, then tap a lane to send it.' : 'Click a card, then a lane. Keys: 1-5 pick a card, A S D send it left, middle, right.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Seven rivals, then the Champion. Three hearts. Encores after the crown.' },
      { id: 'daily', label: "Today's run", hint: 'Same rivals and the same twist for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) updateDecor(dt); },
    down: function (g, p, e) {
      if (S.phase !== 'fight') { skip(); return; }
      var c = cardAt(p.x, p.y);
      S.press = { card: c, x: p.x, y: p.y };
      if (c > -1) { if (S.sel !== c) { S.sel = c; g.sfx('click'); if (S.en < T[S.deck[c]].cost) { S.tip = 'Charging · ' + T[S.deck[c]].cost + ' energy'; S.tipT = 0.9; } } else S.press.again = true; }
    },
    up: function (g, p, info) {
      var pr = S.press; S.press = null;
      if (!pr || S.phase !== 'fight') return;
      if (pr.card > -1) {
        /* dragged a card into a lane */
        if (p.y < TRAY_Y - 30 && info.travel > 30) { laneTap(g, laneAt(p.x)); return; }
        if (pr.again && info.tap) { S.sel = -1; g.sfx('click'); }
        return;
      }
      if (p.y < TRAY_Y - 6 && p.y > 56) laneTap(g, laneAt(p.x));
    },
    key: function (g, k) {
      if (S.phase !== 'fight') { if (k === 'Space' || k === 'Enter') skip(); return; }
      var m = /^(?:Digit|Numpad)([1-5])$/.exec(k);
      if (m) { selectCard(g, +m[1] - 1); return; }
      var lane = { KeyA: 0, ArrowLeft: 0, KeyJ: 0, KeyS: 1, ArrowUp: 1, ArrowDown: 1, KeyK: 1, KeyW: 1, KeyD: 2, ArrowRight: 2, KeyL: 2 }[k];
      if (lane != null) {
        if (S.sel < 0) S.sel = S.lastSel;
        laneTap(g, lane);
      }
    }
  });
})();
