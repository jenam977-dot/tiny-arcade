/* Sigil Climb — a short deck-building duel climb. Each turn you draw 5 rune
   cards and spend 3 energy on attacks, shields and spells against one foe
   whose next move is shown above its head. Win a duel, pick 1 of 3 new cards
   (or rest), and climb: 8 duels with an elite on duel 4 and the Sigil Wyrm on
   duel 8. Before most duels you choose the calm path or a Rift: a stronger foe
   for rare cards and a double bonus. After the Wyrm the climb goes on for
   score. New cards and foe tricks arrive one at a time with a callout.
   The combat rules live in a small pure core (no drawing), shared by the game
   and by the balance tests. Built on js/kit.js. */
(function () {
  'use strict';
  var clamp = TA.clamp, W = 400, H = 700, TAU = Math.PI * 2;
  var CW = 74, CH = 112, HAND_Y = 566, FINAL = 8, HERO_MAX = 50, DRAW_N = 5, ENERGY = 3;
  var COL = { atk: '#F472B6', def: '#35D9F2', spl: '#8B5CF6', gold: '#FFD166', green: '#A3E635', blue: '#4D8DFF', red: '#FF5D7A', lilac: '#B39BFF', text: '#E8ECFF', dim: '#8F9AC6' };
  var TYPE_NAME = { atk: 'Attack', def: 'Shield', spl: 'Spell' };

  /* ---------- cards ---------- */
  // c cost, t type, r rare, intro = first duel whose reward can offer it
  var CARDS = {
    spark: { n: 'Spark', c: 1, t: 'atk', r: 0, dmg: 6, d: 'Deal 6 damage.', ico: 'bolt' },
    bolt: { n: 'Bolt', c: 2, t: 'atk', r: 0, dmg: 12, d: 'Deal 12 damage.', ico: 'bolt2' },
    ward: { n: 'Ward', c: 1, t: 'def', r: 0, blk: 5, d: 'Gain 5 block.', ico: 'shield' },
    twin: { n: 'Twin Fang', c: 1, t: 'atk', r: 0, dmg: 4, hits: 2, d: 'Deal 4 damage twice.', ico: 'fangs', intro: 1 },
    quake: { n: 'Quake', c: 2, t: 'atk', r: 0, dmg: 16, d: 'Deal 16 damage.', ico: 'hammer', intro: 1 },
    bastion: { n: 'Bastion', c: 2, t: 'def', r: 0, blk: 13, d: 'Gain 13 block.', ico: 'wall', intro: 1 },
    brace: { n: 'Brace', c: 1, t: 'def', r: 0, blk: 4, draw: 1, d: 'Gain 4 block. Draw 1 card.', ico: 'shieldplus', intro: 1 },
    ember: { n: 'Ember', c: 1, t: 'spl', r: 0, burn: 5, d: 'Burn 5: it loses HP every turn.', ico: 'flame', kw: 'burn', intro: 1 },
    focus: { n: 'Focus', c: 0, t: 'spl', r: 0, draw: 2, d: 'Draw 2 cards.', ico: 'cards', intro: 2 },
    crack: { n: 'Crack', c: 1, t: 'spl', r: 0, dmg: 3, crack: 2, d: 'Crack 2, then deal 3. Cracked foes take +50%.', ico: 'crack', kw: 'crack', intro: 2 },
    sweep: { n: 'Arc Sweep', c: 1, t: 'atk', r: 0, dmg: 6, all: true, d: 'Deal 6 damage to every foe.', ico: 'arc', kw: 'all', intro: 3 },
    hex: { n: 'Hex', c: 1, t: 'spl', r: 0, weak: 2, d: 'Weaken 2: it hits 25% softer.', ico: 'eye', kw: 'weak', intro: 4 },
    thorn: { n: 'Thorn Ward', c: 1, t: 'def', r: 0, blk: 5, thorns: 3, d: 'Gain 5 block. Thorns 3 until your next turn.', ico: 'spikes', kw: 'thorns', intro: 5 },
    surge: { n: 'Surge', c: 0, t: 'spl', r: 1, energy: 2, fade: true, d: 'Gain 2 energy. Fades.', ico: 'gem', kw: 'fade' },
    mend: { n: 'Mend', c: 1, t: 'spl', r: 1, heal: 7, fade: true, d: 'Heal 7 HP. Fades.', ico: 'heart', kw: 'fade' },
    echo: { n: 'Echo', c: 1, t: 'spl', r: 1, echo: 1, d: 'Your next card this turn plays twice.', ico: 'rings', kw: 'echo' },
    wildfire: { n: 'Wildfire', c: 1, t: 'spl', r: 1, wild: true, d: 'Double its Burn, then Burn 3.', ico: 'flames', kw: 'burn' },
    pierce: { n: 'Pierce', c: 1, t: 'atk', r: 1, dmg: 9, pierce: true, d: 'Deal 9. Ignores block.', ico: 'spear' },
    fortress: { n: 'Fortress', c: 2, t: 'def', r: 1, blk: 20, d: 'Gain 20 block.', ico: 'tower' },
    storm: { n: 'Rune Storm', c: 3, t: 'atk', r: 1, dmg: 8, hits: 3, d: 'Deal 8 damage 3 times.', ico: 'storm' },
    drain: { n: 'Drain', c: 2, t: 'atk', r: 1, dmg: 10, lifeheal: 4, d: 'Deal 10. Heal 4 HP.', ico: 'drop' }
  };
  var STARTER = ['spark', 'spark', 'spark', 'spark', 'spark', 'ward', 'ward', 'ward', 'ward', 'bolt'];
  var NEWCARD = { 1: 'ember', 2: 'crack', 3: 'sweep', 4: 'hex', 5: 'thorn' };
  function needsFoe(d) { return d.t === 'atk' || d.burn || d.crack || d.weak || d.wild; }
  function targetKind(d) { return d.all ? 'all' : needsFoe(d) ? 'foe' : 'self'; }
  function cardColor(d) { return COL[d.t]; }

  var KW = {
    burn: { t: 'NEW CARD: BURN', s: 'A burning foe loses that much HP each turn, then Burn drops by 1.' },
    crack: { t: 'NEW CARD: CRACK', s: 'A cracked foe takes 50% more damage from your hits for 2 turns.' },
    all: { t: 'NEW CARD: HITS ALL', s: 'Arc Sweep hits every foe at once. Handy when there are two.' },
    weak: { t: 'NEW CARD: WEAKEN', s: 'A weakened foe hits 25% softer for 2 turns.' },
    thorns: { t: 'NEW CARD: THORNS', s: 'Every hit on you until your next turn hurts the attacker.' },
    fade: { t: 'RARE CARD: FADES', s: 'A card that fades is used up until the next duel.' },
    echo: { t: 'RARE CARD: ECHO', s: 'The next card you play this turn works twice.' }
  };
  var TRICK = {
    atk: { t: 'ITS NEXT MOVE', s: 'The sign above the foe shows what it does next. A sword is an attack.' },
    blk: { t: 'FOE TRICK: SHIELD', s: 'A blue shield means it gains block. Block soaks up your hits first.' },
    weak: { t: 'FOE TRICK: CURSE', s: 'An eye means a curse: your attacks hit 25% softer for 2 turns.' },
    ally: { t: 'FOE TRICK: TWO FOES', s: 'The totem shields its master. Tap a card, then tap which foe to hit.' },
    burn: { t: 'FOE TRICK: BURN', s: 'A flame means it sets you burning: you lose HP each turn.' },
    charge: { t: 'FOE TRICK: CHARGE', s: 'It is gathering power. Next turn it slams hard: get your shields up.' },
    spikes: { t: 'FOE TRICK: SPIKES', s: 'Spikes up: each hit you land until its next move hurts you back.' },
    boss: { t: 'FINAL DUEL: THE WYRM', s: 'At half health it wakes up: it grows stronger and calls a helper.' }
  };

  /* ---------- foes ---------- */
  // intent fields: v damage per hit, n hits, b block, weak, burn (on you), th spikes, ally block to master, charge
  var FOES = {
    imp: { n: 'Moss Imp', hp: 21, art: 'imp', col: '#A3E635', size: 62, pat: [{ v: 6 }, { v: 8 }, { v: 5 }] },
    crab: { n: 'Shell Crawler', hp: 30, art: 'crab', col: '#35D9F2', size: 66, pat: [{ v: 5, b: 8 }, { v: 9 }, { v: 6 }] },
    wisp: { n: 'Gloom Wisp', hp: 32, art: 'wisp', col: '#8B5CF6', size: 64, pat: [{ v: 4, weak: 2 }, { v: 9 }, { v: 11 }] },
    warden: { n: 'Totem Warden', hp: 48, art: 'warden', col: '#FFD166', size: 72, elite: true, pat: [{ v: 11 }, { v: 5, n: 2 }, { v: 14 }] },
    totem: { n: 'Ward Totem', hp: 14, art: 'totem', col: '#FFD166', size: 44, minion: true, pat: [{ ally: 7 }] },
    hound: { n: 'Ember Hound', hp: 40, art: 'hound', col: '#F472B6', size: 68, pat: [{ v: 4, n: 2 }, { v: 5, burn: 3 }, { v: 12 }] },
    golem: { n: 'Stone Golem', hp: 58, art: 'golem', col: '#4D8DFF', size: 76, pat: [{ v: 6, b: 10 }, { charge: 1 }, { v: 25 }, { v: 8 }] },
    shade: { n: 'Mirror Shade', hp: 46, art: 'shade', col: '#B39BFF', size: 68, pat: [{ th: 3, b: 6 }, { v: 10 }, { v: 7, n: 2 }, { v: 13 }] },
    wyrm: { n: 'Sigil Wyrm', hp: 104, art: 'wyrm', col: '#FF5D8F', size: 88, boss: true, wake: 1,
      pat: [{ v: 11 }, { b: 10, burn: 3 }, { v: 6, n: 2 }, { charge: 1 }, { v: 22 }],
      pat2: [{ v: 6, n: 2 }, { v: 5, burn: 3 }, { v: 5, b: 12 }, { charge: 1 }, { v: 22 }] },
    mite: { n: 'Rune Mite', hp: 12, art: 'mite', col: '#FF5D8F', size: 40, minion: true, pat: [{ v: 5 }, { v: 4, weak: 1 }] }
  };
  var CLIMB = [null, 'imp', 'crab', 'wisp', 'warden', 'hound', 'golem', 'shade', 'wyrm'];
  var BEYOND = ['crab', 'wisp', 'hound', 'golem', 'shade', 'warden'];
  var ACTS = [
    { name: 'The Low Steps', a: '#8B5CF6', b: '#35D9F2', bg: '#0a0b1a', chord: [130.81, 110, 98, 116.54] },
    { name: 'The Gilded Gate', a: '#FFD166', b: '#F472B6', bg: '#120d0a', chord: [110, 87.31, 98, 82.41] },
    { name: 'The High Halls', a: '#F472B6', b: '#35D9F2', bg: '#130816', chord: [98, 116.54, 87.31, 110] },
    { name: 'The Sigil Crown', a: '#FF5D8F', b: '#FFD166', bg: '#16060c', chord: [82.41, 98, 73.42, 87.31] },
    { name: 'Beyond the Spire', a: '#A3E635', b: '#4D8DFF', bg: '#061210', chord: [110, 130.81, 98, 87.31] }
  ];
  function actOf(F) { return F > FINAL ? 4 : F === FINAL ? 3 : F >= 5 ? 2 : F === 4 ? 1 : 0; }

  /* ---------- the pure core (no drawing) ---------- */
  function shuffle(a, r) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function newRunState(seed) { return { seed: seed >>> 0, F: 1, hp: HERO_MAX, max: HERO_MAX, deck: STARTER.slice(), rifts: 0, wins: 0, dealt: 0, cleared: false }; }
  function foeKey(R, F) {
    if (F <= FINAL) return CLIMB[F];
    var k = F - FINAL;
    if (k % 4 === 0) return 'wyrm';
    return BEYOND[Math.floor(TA.rng((R.seed + F * 7333) >>> 0)() * BEYOND.length)];
  }
  function hasPath(R, F) { var k = foeKey(R, F); return F !== 1 && k !== 'warden' && k !== 'wyrm'; }
  function scaleFor(F, rift) {
    var hp = 1, dm = 1;
    if (F > FINAL) { var k = F - FINAL; hp = 1.18 + 0.11 * k; dm = 1.1 + 0.07 * k; }
    if (rift) { hp *= 1.3; dm *= 1.25; }
    return { hp: hp, dm: dm };
  }
  function makeFoe(key, sc) {
    var d = FOES[key], hp = Math.round(d.hp * sc.hp);
    return { key: key, n: d.n, hp: hp, max: hp, block: 0, burn: 0, crack: 0, weak: 0, th: 0, str: 0, pi: 0, pat: d.pat, dm: sc.dm, phase: 1,
      alive: true, minion: !!d.minion, boss: !!d.boss, elite: !!d.elite, col: d.col, art: d.art, size: d.size };
  }
  function intentOf(f) {
    var p = f.pat[f.pi % f.pat.length], o = {};
    for (var k in p) o[k] = p[k];
    if (o.v) o.v = Math.round(o.v * f.dm);
    if (o.b) o.b = Math.round(o.b * f.dm);
    if (o.ally) o.ally = Math.round(o.ally * f.dm);
    if (!o.n && o.v) o.n = 1;
    return o;
  }
  function foeHit(f, v) { var a = v + f.str; if (f.weak > 0) a = Math.floor(a * 0.75); return Math.max(0, a); }
  function nextIntent(f) { var p = f.pat[(f.pi + 1) % f.pat.length]; return p; }

  function newCombat(R, rift) {
    var F = R.F, key = foeKey(R, F), sc = scaleFor(F, rift);
    var foes = [makeFoe(key, sc)];
    if (key === 'warden') foes.push(makeFoe('totem', sc));
    var r = TA.rng((R.seed + F * 104729 + (rift ? 17 : 0)) >>> 0), uid = 1;
    var pile = R.deck.map(function (k) { return { uid: uid++, k: k }; });
    shuffle(pile, r);
    return { R: R, F: F, rift: !!rift, foes: foes, hero: { hp: R.hp, max: R.max, block: 0, burn: 0, weak: 0, th: 0 },
      energy: 0, draw: pile, hand: [], disc: [], fade: [], turn: 0, echo: 0, dealt: 0, lost: 0, rng: r, uid: uid };
  }
  function heroAlive(C) { return C.hero.hp > 0; }
  function isWon(C) { for (var i = 0; i < C.foes.length; i++) if (C.foes[i].alive && !C.foes[i].minion) return false; return true; }
  function drawN(C, n, ev) {
    for (var i = 0; i < n; i++) {
      if (C.hand.length >= 10) break;
      if (!C.draw.length) {
        if (!C.disc.length) break;
        C.draw = shuffle(C.disc, C.rng); C.disc = [];
        if (ev) ev.push({ k: 'shuffle' });
      }
      var c = C.draw.pop(); C.hand.push(c);
      if (ev) ev.push({ k: 'draw', c: c });
    }
  }
  function startTurn(C, ev) {
    var h = C.hero;
    C.turn++; h.block = 0; h.th = 0; C.echo = 0;
    if (h.burn > 0) {
      var a = h.burn; h.hp -= a; C.lost += a; h.burn--;
      if (ev) ev.push({ k: 'burnHero', a: a });
      if (h.hp <= 0) { h.hp = 0; return; }
    }
    C.energy = ENERGY;
    drawN(C, DRAW_N, ev);
  }
  function hurtHero(C, a, ev, src) {
    var h = C.hero, bl = Math.min(h.block, a); h.block -= bl; a -= bl;
    h.hp -= a; C.lost += a;
    if (ev) ev.push({ k: 'hitHero', a: a, blocked: bl, src: src });
    if (h.hp < 0) h.hp = 0;
  }
  function killFoe(C, f, ev) {
    f.alive = false; f.hp = 0; f.burn = 0; f.block = 0;
    if (ev) ev.push({ k: 'die', f: f });
    if (!f.minion && isWon(C)) for (var i = 0; i < C.foes.length; i++) if (C.foes[i].alive) { C.foes[i].alive = false; if (ev) ev.push({ k: 'flee', f: C.foes[i] }); }
  }
  function wake(C, f, ev) {
    f.phase = 2; f.str += FOES.wyrm.wake; f.pat = FOES.wyrm.pat2; f.pi = 0;
    var mite = null;
    if (C.foes.length < 2 || !C.foes[1].alive) {
      mite = makeFoe('mite', { hp: f.dm > 1.3 ? 1.5 : 1, dm: f.dm });
      if (C.foes.length < 2) C.foes.push(mite); else C.foes[1] = mite;
    }
    if (ev) ev.push({ k: 'wake', f: f, mite: mite });
  }
  function dmgFoe(C, f, base, pierce, ev) {
    if (!f.alive) return 0;
    var a = base;
    if (C.hero.weak > 0) a = Math.floor(a * 0.75);
    if (f.crack > 0) a = Math.floor(a * 1.5);
    var bl = 0;
    if (!pierce) { bl = Math.min(f.block, a); f.block -= bl; a -= bl; }
    var real = Math.min(a, f.hp);
    f.hp -= a; C.dealt += real;
    if (ev) ev.push({ k: 'hitFoe', f: f, a: a, real: real, blocked: bl });
    if (f.th > 0 && heroAlive(C)) hurtHero(C, f.th, ev, 'spikes');
    if (f.hp <= 0) killFoe(C, f, ev);
    else if (f.boss && f.phase === 1 && f.hp <= f.max / 2) wake(C, f, ev);
    return a;
  }
  function canPlay(C, i) { var c = C.hand[i]; return !!c && CARDS[c.k].c <= C.energy; }
  function defaultTarget(C) { for (var i = 0; i < C.foes.length; i++) if (C.foes[i].alive && !C.foes[i].minion) return i; return 0; }
  function applyCard(C, d, ti, ev) {
    var h = C.hero, f = C.foes[ti] && C.foes[ti].alive ? C.foes[ti] : C.foes[defaultTarget(C)];
    if (d.energy) C.energy += d.energy;
    if (d.blk) { h.block += d.blk; if (ev) ev.push({ k: 'block', a: d.blk }); }
    if (d.thorns) h.th += d.thorns;
    if (d.heal) { var hv = Math.min(d.heal, h.max - h.hp); h.hp += hv; if (ev) ev.push({ k: 'heal', a: hv }); }
    if (d.crack && f.alive) { f.crack += d.crack; if (ev) ev.push({ k: 'status', f: f, s: 'crack' }); }
    if (d.dmg) {
      var list = d.all ? C.foes.filter(function (x) { return x.alive; }) : [f];
      for (var j = 0; j < list.length; j++) for (var hh = 0; hh < (d.hits || 1); hh++) if (list[j].alive && heroAlive(C)) dmgFoe(C, list[j], d.dmg, d.pierce, ev);
    }
    if (d.lifeheal) { var lv = Math.min(d.lifeheal, h.max - h.hp); h.hp += lv; if (ev) ev.push({ k: 'heal', a: lv }); }
    if (d.burn && f.alive) { f.burn += d.burn; if (ev) ev.push({ k: 'status', f: f, s: 'burn' }); }
    if (d.wild && f.alive) { f.burn = f.burn * 2 + 3; if (ev) ev.push({ k: 'status', f: f, s: 'burn' }); }
    if (d.weak && f.alive) { f.weak += d.weak; if (ev) ev.push({ k: 'status', f: f, s: 'weak' }); }
    if (d.draw) drawN(C, d.draw, ev);
    if (d.echo) C.echo = 1;
  }
  function play(C, hi, ti, ev) {
    var c = C.hand[hi];
    if (!c) return false;
    var d = CARDS[c.k];
    if (d.c > C.energy || !heroAlive(C) || isWon(C)) return false;
    if (targetKind(d) === 'foe' && !(C.foes[ti] && C.foes[ti].alive)) ti = defaultTarget(C);
    C.energy -= d.c;
    C.hand.splice(hi, 1);
    var twice = C.echo && !d.echo;
    if (twice) C.echo = 0;
    if (ev) ev.push({ k: 'play', c: c, d: d, ti: ti, twice: twice });
    applyCard(C, d, ti, ev);
    if (twice && heroAlive(C) && !isWon(C)) { if (ev) ev.push({ k: 'echoed', c: c }); applyCard(C, d, ti, ev); }
    (d.fade ? C.fade : C.disc).push(c);
    return true;
  }
  function heroEnd(C, ev) {
    while (C.hand.length) { var c = C.hand.pop(); C.disc.push(c); if (ev) ev.push({ k: 'discard', c: c }); }
    if (C.hero.weak > 0) C.hero.weak--;
    C.echo = 0;
  }
  function foeAct(C, i, ev) {
    var f = C.foes[i];
    if (!f || !f.alive || !heroAlive(C)) return;
    f.block = 0; f.th = 0;
    if (f.burn > 0) {
      var a = Math.min(f.burn, f.hp); f.hp -= f.burn; C.dealt += a;
      if (ev) ev.push({ k: 'burnFoe', f: f, a: f.burn, real: a });
      f.burn--;
      if (f.hp <= 0) { killFoe(C, f, ev); return; }
      if (f.boss && f.phase === 1 && f.hp <= f.max / 2) { wake(C, f, ev); return; }
    }
    var it = intentOf(f);
    if (ev) ev.push({ k: 'act', f: f, it: it });
    if (it.b) { f.block += it.b; if (ev) ev.push({ k: 'foeBlock', f: f, a: it.b }); }
    if (it.ally) { var m = C.foes[0]; if (m.alive) { m.block += it.ally; if (ev) ev.push({ k: 'foeBlock', f: m, a: it.ally, from: f }); } }
    if (it.th) f.th = it.th;
    if (it.v) for (var n = 0; n < it.n; n++) {
      if (!f.alive || !heroAlive(C)) break;
      hurtHero(C, foeHit(f, it.v), ev, f);
      if (C.hero.th > 0 && f.alive) {
        var tv = Math.min(C.hero.th, f.hp); f.hp -= C.hero.th; C.dealt += tv;
        if (ev) ev.push({ k: 'thornFoe', f: f, a: C.hero.th });
        if (f.hp <= 0) killFoe(C, f, ev);
      }
    }
    if (it.weak && heroAlive(C)) { C.hero.weak += it.weak; if (ev) ev.push({ k: 'heroStatus', s: 'weak' }); }
    if (it.burn && heroAlive(C)) { C.hero.burn += it.burn; if (ev) ev.push({ k: 'heroStatus', s: 'burn' }); }
    if (it.charge && ev) ev.push({ k: 'charge', f: f });
    if (f.weak > 0) f.weak--;
    if (f.crack > 0) f.crack--;
    f.pi++;
  }
  /* the whole foe phase at once (the game plays it step by step with pauses) */
  function endTurn(C, ev) {
    heroEnd(C, ev);
    for (var i = 0; i < C.foes.length; i++) foeAct(C, i, ev);
    if (heroAlive(C) && !isWon(C)) startTurn(C, ev);
  }
  function rewardFor(R, F, rift) {
    var r = TA.rng(((R.seed ^ Math.imul(F, 2654435761)) + (rift ? 77 : 0)) >>> 0), out = [];
    var g = F <= 5 ? NEWCARD[F] : null;
    var nR = rift ? (g ? 2 : 3) : (F === 4 || F === FINAL ? 1 : F > FINAL ? 1 : F >= 6 ? (r() < 0.5 ? 1 : 0) : 0);
    var rares = [], commons = [], k;
    for (k in CARDS) {
      var d = CARDS[k];
      if (d.r) rares.push(k);
      else if (d.intro && d.intro <= F && k !== g) commons.push(k);
    }
    shuffle(rares, r); shuffle(commons, r);
    if (g) out.push(g);
    while (out.length < 3 && nR-- > 0 && rares.length) out.push(rares.pop());
    while (out.length < 3 && commons.length) out.push(commons.pop());
    shuffle(out, r);
    return out;
  }
  var REST_HEAL = 14, BREATH = 4;
  function winBonus(C) {
    var F = C.F, b = 100 * F * (C.rift ? 2 : 1), flaw = C.lost === 0 ? 150 : 0;
    var boss = C.foes[0].boss ? 2000 + 20 * C.hero.hp : 0;
    return { base: b, flaw: flaw, boss: boss, total: b + flaw + boss };
  }
  var core = { CARDS: CARDS, FOES: FOES, newRunState: newRunState, newCombat: newCombat, startTurn: startTurn, play: play, canPlay: canPlay,
    heroEnd: heroEnd, foeAct: foeAct, endTurn: endTurn, isWon: isWon, heroAlive: heroAlive, intentOf: intentOf, foeHit: foeHit, rewardFor: rewardFor,
    hasPath: hasPath, foeKey: foeKey, targetKind: targetKind, defaultTarget: defaultTarget, winBonus: winBonus, FINAL: FINAL, REST_HEAL: REST_HEAL, BREATH: BREATH,
    clone: function (C) {
      var c = JSON.parse(JSON.stringify({ foes: C.foes, hero: C.hero, energy: C.energy, draw: C.draw, hand: C.hand, disc: C.disc, fade: C.fade, turn: C.turn, echo: C.echo, dealt: C.dealt, lost: C.lost }));
      c.foes.forEach(function (f) { f.pat = f.boss && f.phase === 2 ? FOES.wyrm.pat2 : FOES[f.key].pat; });
      c.R = C.R; c.F = C.F; c.rift = C.rift; c.uid = C.uid; c.rng = TA.rng(12345);
      return c;
    } };

  /* ---------- sound ---------- */
  function sndCard() { TA.tone({ f: 700, f2: 980, d: 0.05, type: 'triangle', v: 0.12 }); }
  function sndDraw(i) { TA.tone({ f: 1400 + i * 120, f2: 900, d: 0.04, type: 'triangle', v: 0.05, at: i * 0.06 }); TA.tone({ noise: true, f: 5000, d: 0.03, v: 0.03, hp: true, at: i * 0.06 }); }
  function sndSlash(big) { TA.tone({ noise: true, f: 1200, f2: 6000, d: 0.12, v: 0.16, hp: true }); TA.tone({ f: big ? 220 : 330, f2: big ? 70 : 110, d: big ? 0.3 : 0.16, type: 'sawtooth', v: 0.16 }); }
  function sndBlock() { TA.tone({ f: 520, f2: 480, d: 0.18, type: 'square', v: 0.08 }); TA.tone({ f: 1040, d: 0.22, type: 'triangle', v: 0.08, at: 0.02 }); TA.tone({ noise: true, f: 3000, f2: 1200, d: 0.08, v: 0.08 }); }
  function sndSpell() { [0, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s + 2, 523), d: 0.16, type: 'sine', v: 0.11, at: i * 0.04 }); }); TA.tone({ noise: true, f: 6000, d: 0.12, v: 0.04, hp: true }); }
  function sndBurn() { TA.tone({ noise: true, f: 900, f2: 300, d: 0.25, v: 0.13 }); TA.tone({ f: 180, f2: 120, d: 0.2, type: 'triangle', v: 0.08 }); }
  function sndHeal() { [0, 2, 4, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 659), d: 0.2, type: 'sine', v: 0.09, at: i * 0.05 }); }); }
  function sndBlocked() { TA.tone({ f: 1600, f2: 1200, d: 0.08, type: 'square', v: 0.07 }); TA.tone({ noise: true, f: 4000, d: 0.05, v: 0.08, hp: true }); }
  function sndCharge() { TA.tone({ f: 80, f2: 240, d: 0.7, type: 'sawtooth', v: 0.08 }); TA.tone({ noise: true, f: 300, f2: 1500, d: 0.6, v: 0.06 }); }
  function sndRoar() { TA.tone({ f: 110, f2: 55, d: 0.9, type: 'sawtooth', v: 0.2 }); TA.tone({ noise: true, f: 1500, f2: 100, d: 0.9, v: 0.22 }); TA.tone({ f: 165, f2: 82, d: 0.9, type: 'square', v: 0.07 }); }
  function sndFoeAct() { TA.tone({ f: 260, f2: 200, d: 0.08, type: 'triangle', v: 0.08 }); }
  function sndTurn() { TA.tone({ f: 392, d: 0.12, type: 'triangle', v: 0.08 }); TA.tone({ f: 523, d: 0.16, type: 'triangle', v: 0.08, at: 0.08 }); }
  var MUS = { t: 0, beat: -1 };
  function music(raw) {
    MUS.t += raw;
    var b = Math.floor(MUS.t / 0.7);
    if (b === MUS.beat) return;
    MUS.beat = b;
    if (TA.isMuted && TA.isMuted()) return;
    var act = ACTS[actOf(S.R.F)], root = act.chord[Math.floor(b / 4) % 4], beat = b % 4;
    if (beat === 0) { TA.tone({ f: root * 2, d: 2.6, type: 'sine', v: 0.028 }); TA.tone({ f: root * 3, d: 2.6, type: 'sine', v: 0.016, at: 0.03 }); TA.tone({ f: root, d: 0.6, type: 'triangle', v: 0.04 }); }
    if (S.phase === 'player' || S.phase === 'reward' || S.phase === 'path') TA.tone({ f: root * [4, 5, 6, 5][beat] * (beat === 2 ? 1 : 1), d: 0.35, type: 'triangle', v: 0.012 });
    if (S.foeBoss && beat % 2 === 0) TA.tone({ noise: true, f: 200, f2: 80, d: 0.12, v: 0.05 });
  }

  /* ---------- run state (game layer) ---------- */
  var S = null, clock = 0;
  function tipsSeen() { var o = TA.store.get('tinyarcade_rune-deck_tips', {}); return o && typeof o === 'object' ? o : {}; }
  function newRun(g) {
    var seed = Math.floor(g.rng() * 4294967296) >>> 0;
    S = {
      R: newRunState(seed), C: null, phase: 'intro', phaseT: 0, q: [], sel: -1, tgt: 0, press: null, drag: null, hover: -1,
      hand: [], ghosts: [], foeV: [], pend: [], heroV: { hit: 0, cast: 0, castCol: COL.def, hp: HERO_MAX, block: 0 }, energyPulse: 0,
      tips: [], tip: null, tipT: 0, seenRun: {}, seenStore: tipsSeen(), taught: TA.store.get('tinyarcade_rune-deck_taught', 0) || 0,
      banner: null, info: null, infoT: 0, reward: null, path: null, rift: false, turnBanner: 0, plays: 0, overCalled: false,
      foeBoss: false, endPulse: 0, kbFocus: -1, stats: { rifts: 0, rests: 0, cards: 0, best: 0, turns: 0 }, deathT: 0, lostEnergyT: 0, flashCard: -1, flashT: 0
    };
    MUS.t = 0; MUS.beat = -1;
    enterFloor(g, true);
  }
  function enterFloor(g, first) {
    var R = S.R;
    g.stat('lvl', R.F > FINAL ? FINAL + '+' + (R.F - FINAL) : R.F);
    g.stat('hp', R.hp);
    if (hasPath(R, R.F)) { S.phase = 'path'; S.phaseT = 0; S.path = { key: foeKey(R, R.F), pick: -1 }; S.sel = -1; return; }
    startDuel(g, false);
  }
  function startDuel(g, rift) {
    var R = S.R;
    S.rift = rift;
    if (rift) S.stats.rifts++;
    S.C = newCombat(R, rift);
    S.foeV = S.C.foes.map(function (f, i) { return foeView(f, i); });
    S.foeBoss = S.C.foes[0].boss;
    S.hand = []; S.ghosts = []; S.sel = -1; S.tgt = defaultTarget(S.C);
    S.phase = 'intro'; S.phaseT = 0;
    var F = R.F, k = S.C.foes[0];
    S.banner = { kick: F > FINAL ? 'BEYOND THE SPIRE · CLIMB ' + (F - FINAL) : F === FINAL ? 'FINAL DUEL' : F === 4 ? 'ELITE DUEL' : ACTS[actOf(F)].name.toUpperCase(),
      big: F > FINAL ? 'Duel ' + F : 'Duel ' + F + ' of ' + FINAL, sub: (rift ? 'Rift ' : '') + k.n + (S.C.foes[1] ? ' + ' + S.C.foes[1].n : ''), t: 0, col: rift ? COL.atk : ACTS[actOf(F)].a };
    S.heroV.hp = S.C.hero.hp;
    // foe tricks, one callout each the first time they show up in a run
    var pat = FOES[k.key].pat;
    if (k.boss) addTip('boss', TRICK.boss);
    if (S.C.foes[1] && S.C.foes[1].key === 'totem') addTip('ally', TRICK.ally);
    if (F === 1) addTip('atk', TRICK.atk);
    pat.forEach(function (p) { if (p.b && !p.v) addTip('blk', TRICK.blk); if (p.b) addTip('blk', TRICK.blk); if (p.weak) addTip('weak', TRICK.weak); if (p.burn) addTip('burn', TRICK.burn); if (p.charge) addTip('charge', TRICK.charge); if (p.th) addTip('spikes', TRICK.spikes); });
    if (g.state() === 'play') { g.sfx('whoosh'); if (rift) { g.fx.flash(COL.atk, 0.2); TA.tone({ f: 70, f2: 140, d: 0.6, type: 'sawtooth', v: 0.1 }); } }
    queue(1.5, function () { beginTurn(g); });
  }
  function foeView(f, i) { return { x: 200, y: 200, hp: f.hp, hit: 0, lunge: 0, appear: 0, die: 0, block: 0, flash: 0, wob: Math.random() * 6, charge: 0, i: i }; }
  function layoutFoes() {
    var C = S.C; if (!C) return;
    var two = C.foes.length > 1;
    for (var i = 0; i < C.foes.length; i++) {
      var v = S.foeV[i] || (S.foeV[i] = foeView(C.foes[i], i));
      var f = C.foes[i];
      if (!two) { v.tx = 200; v.ty = f.boss ? 178 : 192; }
      else if (i === 0) { v.tx = 252; v.ty = f.boss ? 178 : 186; }
      else { v.tx = 88; v.ty = 222; }
      if (v.x === 200 && v.y === 200 && !v.placed) { v.x = v.tx; v.y = v.ty; v.placed = true; }
    }
  }
  function addTip(id, tip) {
    if (S.seenRun[id]) return;
    S.seenRun[id] = 1;
    if ((S.seenStore[id] || 0) >= 3) return;
    S.seenStore[id] = (S.seenStore[id] || 0) + 1;
    TA.store.set('tinyarcade_rune-deck_tips', S.seenStore);
    S.tips.push({ id: id, t: tip.t, s: tip.s });
  }
  function queue(delay, fn) { S.q.push({ at: S.phaseT + delay, fn: fn, ph: S.phase }); }

  function beginTurn(g) {
    if (S.phase === 'dead') return;
    var C = S.C, ev = [];
    S.phase = 'player'; S.phaseT = 0; S.q = [];
    startTurn(C, ev);
    S.stats.turns++;
    S.turnBanner = 1.1;
    sndTurn();
    handleEvents(g, ev);
    if (!heroAlive(C)) { die(g); return; }
    S.sel = -1; S.tgt = defaultTarget(C);
    S.energyPulse = 1;
  }
  function playSel(g, hi, ti) {
    var C = S.C;
    if (S.phase !== 'player') return false;
    var c = C.hand[hi];
    if (!c) return false;
    var d = CARDS[c.k];
    if (d.c > C.energy) { noEnergy(g, hi); return false; }
    var rect = cardRect(hi, C.hand.length), ev = [];
    if (!play(C, hi, ti, ev)) return false;
    S.plays++;
    if (!S.taught) { S.taught = 1; TA.store.set('tinyarcade_rune-deck_taught', 1); }
    // the card flies to its target
    var tk = targetKind(d), tp = tk === 'self' ? { x: 200, y: 392 } : tk === 'all' ? { x: 200, y: 200 } : foePos(ti);
    var vc = S.hand.filter(function (h) { return h.uid === c.uid; })[0];
    S.ghosts.push({ k: c.k, x: vc ? vc.x : rect.x + CW / 2, y: vc ? vc.y : rect.y + CH / 2, tx: tp.x, ty: tp.y, t: 0, r: vc ? vc.r : 0 });
    S.hand = S.hand.filter(function (h) { return h.uid !== c.uid; });
    S.sel = -1; S.drag = null;
    S.heroV.cast = 1; S.heroV.castCol = cardColor(d);
    if (S.tip && S.tipT > 2.5) S.tipT = Math.min(S.tipT, 2.5);
    S.pend.push({ ev: ev, t: 0.16 });
    if (d.c === 0) g.fx.text(200, 470, 'Free!', COL.gold, 14);
    return true;
  }
  function noEnergy(g, hi) {
    g.sfx('miss'); g.buzz(20);
    S.flashCard = hi; S.flashT = 0.4; S.lostEnergyT = 1.2;
    say('Not enough energy. Tap End turn to get 3 more.', 2.2, COL.red);
  }
  function say(s, t, col) { S.info = { s: s, col: col || COL.text }; S.infoT = t || 2; }

  function handleEvents(g, ev) {
    var C = S.C, drawI = 0;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i], v, p;
      switch (e.k) {
        case 'draw': S.hand.push({ uid: e.c.uid, k: e.c.k, x: 26, y: 532, r: -0.6, s: 0.4, delay: drawI * 0.07, fresh: 1 }); sndDraw(drawI); drawI++; break;
        case 'shuffle': g.fx.text(40, 500, 'Reshuffle', COL.dim, 13); TA.tone({ noise: true, f: 2500, f2: 6000, d: 0.25, v: 0.06, hp: true }); break;
        case 'discard':
          var hv = S.hand.filter(function (h) { return h.uid === e.c.uid; })[0];
          if (hv) S.ghosts.push({ k: e.c.k, x: hv.x, y: hv.y, tx: 378, ty: 532, t: 0, r: hv.r, disc: true });
          S.hand = S.hand.filter(function (h) { return h.uid !== e.c.uid; });
          break;
        case 'play':
          if (e.d.t === 'atk') sndSlash(e.d.dmg >= 12 || e.d.hits > 2); else if (e.d.t === 'def') sndBlock(); else sndSpell();
          g.buzz(10);
          if (e.twice) { g.fx.text(200, 330, 'ECHO x2', COL.gold, 18); }
          if (e.d.kw && KW[e.d.kw]) { /* already explained on the reward screen */ }
          break;
        case 'hitFoe':
          v = viewOf(e.f); p = foePos(C.foes.indexOf(e.f));
          v.hit = 1; v.flash = 1;
          if (e.a > 0) {
            g.addScore(e.real);
            var big = e.a >= 12;
            g.fx.burst(p.x, p.y, e.f.col, big ? 26 : 14, big ? 300 : 210, big ? 3.4 : 2.6, 0.55);
            g.fx.burst(p.x, p.y, '#ffffff', 6, 160, 2, 0.3);
            g.fx.text(p.x + (Math.random() - 0.5) * 40, p.y - 30, '-' + e.a, e.f.crack > 0 ? COL.gold : '#ffffff', big ? 30 : 22);
            g.fx.shake(big ? 7 : 4, 0.18);
            if (big) g.fx.hitstop(0.05);
            TA.tone({ f: 160, f2: 60, d: 0.14, type: 'square', v: 0.1 });
          }
          if (e.blocked > 0) { sndBlocked(); g.fx.ring(p.x, p.y, COL.def, e.f.size + 10, 0.35); g.fx.text(p.x + 40, p.y - 50, 'blocked ' + e.blocked, COL.def, 13); }
          break;
        case 'die':
          v = viewOf(e.f); p = foePos(C.foes.indexOf(e.f));
          v.die = 0.001;
          g.fx.burst(p.x, p.y, e.f.col, 46, 360, 3.6, 0.9); g.fx.burst(p.x, p.y, '#ffffff', 20, 260, 2.4, 0.6);
          g.fx.ring(p.x, p.y, e.f.col, 120, 0.6); g.fx.shake(10, 0.4); g.fx.flash(e.f.col, 0.18);
          g.sfx('boom'); g.buzz([30, 20, 40]);
          break;
        case 'flee': v = viewOf(e.f); v.die = 0.001; p = foePos(C.foes.indexOf(e.f)); g.fx.burst(p.x, p.y, e.f.col, 20, 200, 2.4, 0.6); break;
        case 'wake':
          v = viewOf(e.f); v.flash = 1;
          g.fx.flash('#ff2e5b', 0.35); g.fx.shake(14, 0.7); sndRoar(); g.buzz([60, 40, 60]);
          S.banner = { kick: 'THE WYRM WAKES', big: 'Strength +' + FOES.wyrm.wake, sub: e.mite ? 'A Rune Mite joins the fight' : 'It hits harder now', t: 0, col: '#FF5D8F', short: true };
          if (e.mite) { S.foeV[1] = foeView(e.mite, 1); S.foeV[1].appear = 0; }
          break;
        case 'status':
          p = foePos(C.foes.indexOf(e.f));
          var sc = e.s === 'burn' ? '#FF8A3D' : e.s === 'crack' ? COL.gold : COL.lilac;
          g.fx.burst(p.x, p.y, sc, 16, 180, 2.4, 0.6); g.fx.ring(p.x, p.y, sc, e.f.size + 6, 0.4);
          g.fx.text(p.x, p.y + 20, e.s === 'burn' ? 'Burn ' + e.f.burn : e.s === 'crack' ? 'Cracked!' : 'Weakened', sc, 17);
          if (e.s === 'burn') sndBurn();
          break;
        case 'block':
          g.fx.ring(200, 392, COL.def, 70, 0.4); g.fx.burst(200, 392, COL.def, 12, 160, 2.2, 0.5);
          g.fx.text(200, 340, '+' + e.a + ' block', COL.def, 18);
          break;
        case 'heal': if (e.a > 0) { g.fx.text(200, 345, '+' + e.a + ' HP', COL.green, 18); g.fx.burst(200, 392, COL.green, 14, 140, 2.4, 0.6); sndHeal(); } break;
        case 'burnHero': S.heroV.hit = 1; g.fx.text(200, 350, '-' + e.a + ' burn', '#FF8A3D', 18); g.fx.burst(200, 400, '#FF8A3D', 16, 160, 2.4, 0.6); sndBurn(); break;
        case 'hitHero':
          if (e.a > 0) {
            S.heroV.hit = 1;
            g.fx.text(200 + (Math.random() - 0.5) * 30, 345, '-' + e.a, COL.red, e.a >= 12 ? 30 : 22);
            g.fx.burst(200, 392, COL.red, e.a >= 12 ? 24 : 12, 240, 2.8, 0.5);
            g.fx.shake(Math.min(14, 4 + e.a * 0.4), 0.3); g.fx.flash('#ff2e5b', Math.min(0.3, 0.06 + e.a * 0.012));
            g.sfx('hurt'); g.buzz(25);
          }
          if (e.blocked > 0) { sndBlocked(); g.fx.ring(200, 392, COL.def, 64, 0.35); g.fx.text(250, 370, 'blocked ' + e.blocked, COL.def, 14); }
          if (e.src === 'spikes') g.fx.text(200, 320, 'Spikes!', COL.lilac, 15);
          break;
        case 'thornFoe': p = foePos(C.foes.indexOf(e.f)); viewOf(e.f).hit = 1; g.addScore(e.a); g.fx.text(p.x, p.y - 20, 'Thorns -' + e.a, COL.def, 16); g.fx.burst(p.x, p.y, COL.def, 10, 180, 2, 0.4); break;
        case 'burnFoe': p = foePos(C.foes.indexOf(e.f)); viewOf(e.f).hit = 1; g.addScore(e.real || 0); g.fx.text(p.x, p.y - 30, '-' + e.a + ' burn', '#FF8A3D', 20); g.fx.burst(p.x, p.y + 10, '#FF8A3D', 18, 160, 2.6, 0.7); sndBurn(); break;
        case 'act':
          v = viewOf(e.f); sndFoeAct();
          if (e.it.v) v.lunge = 1;
          break;
        case 'foeBlock': p = foePos(C.foes.indexOf(e.f)); g.fx.ring(p.x, p.y, COL.def, e.f.size + 14, 0.45); g.fx.text(p.x, p.y + e.f.size * 0.4, '+' + e.a + ' block', COL.def, 16); sndBlock(); break;
        case 'heroStatus': g.fx.text(200, 330, e.s === 'weak' ? 'Weakened!' : 'Burning!', e.s === 'weak' ? COL.lilac : '#FF8A3D', 18); g.fx.burst(200, 392, e.s === 'weak' ? COL.lilac : '#FF8A3D', 14, 150, 2.4, 0.5); TA.tone({ f: 300, f2: 150, d: 0.25, type: 'triangle', v: 0.1 }); break;
        case 'charge': v = viewOf(e.f); v.charge = 1; sndCharge(); p = foePos(C.foes.indexOf(e.f)); g.fx.text(p.x, p.y - e.f.size - 10, 'Charging...', COL.gold, 18); break;
        case 'echoed': break;
      }
    }
    g.stat('hp', C.hero.hp);
  }
  function viewOf(f) { var i = S.C.foes.indexOf(f); return S.foeV[i] || (S.foeV[i] = foeView(f, i)); }
  function foePos(i) { var v = S.foeV[i]; return v ? { x: v.tx || v.x, y: v.ty || v.y } : { x: 200, y: 200 }; }

  function endTurnNow(g) {
    if (S.phase !== 'player' || isWon(S.C) || S.pend.length) return;
    var C = S.C;
    S.phase = 'enemy'; S.phaseT = 0; S.q = []; S.sel = -1; S.drag = null; S.press = null;
    g.sfx('whoosh');
    var ev = []; heroEnd(C, ev); handleEvents(g, ev);
    var t = 0.45;
    C.foes.forEach(function (f, i) {
      queue(t, function () {
        if (!C.foes[i] || !C.foes[i].alive) return;
        var e2 = []; foeAct(C, i, e2); handleEvents(g, e2);
        if (!heroAlive(C)) die(g); else if (isWon(C)) winDuel(g);
      });
      t += 0.75;
    });
    // a foe added mid-turn (the Wyrm's mite) waits for the next round
    queue(t + 0.1, function () { if (S.phase === 'enemy') beginTurn(g); });
  }
  function winDuel(g) {
    if (S.phase === 'won' || S.phase === 'dead') return;
    var C = S.C, R = S.R, wb = winBonus(C);
    S.phase = 'won'; S.phaseT = 0; S.q = []; S.sel = -1;
    R.hp = C.hero.hp; R.wins++; R.dealt += C.dealt;
    g.addScore(wb.total);
    S.winInfo = wb;
    g.sfx('win'); g.buzz([30, 30, 60]);
    g.fx.flash('#ffffff', 0.25);
    for (var k = 0; k < 3; k++) g.fx.ring(200, 200, [COL.gold, COL.def, COL.atk][k], 140 + k * 60, 0.6 + k * 0.2);
    if (wb.boss) [0, 4, 7, 12, 16].forEach(function (s, i) { TA.tone({ f: TA.note(s, 262), d: 0.9, type: 'triangle', v: 0.12, at: 0.35 + i * 0.12 }); });
    queue(wb.boss ? 1.9 : 1.5, function () {
      if (C.foes[0].boss && R.F === FINAL && !R.cleared) { R.cleared = true; S.phase = 'cleared'; S.phaseT = 0; return; }
      openReward(g);
    });
  }
  function openReward(g) {
    var R = S.R, C = S.C;
    var heal = Math.min(BREATH, R.max - R.hp); R.hp += heal;
    S.reward = { cards: rewardFor(R, R.F, C.rift), heal: heal, pick: -1, rift: C.rift };
    S.phase = 'reward'; S.phaseT = 0;
    g.stat('hp', R.hp);
    S.reward.cards.forEach(function (k) { var d = CARDS[k]; if (d.kw && KW[d.kw]) addTip('kw-' + d.kw, KW[d.kw]); });
    g.sfx('power');
  }
  function takeReward(g, i) {
    if (S.phase !== 'reward' || S.phaseT < 0.45) return;
    var R = S.R, rw = S.reward;
    if (i === 'rest') { var h = Math.min(REST_HEAL, R.max - R.hp); R.hp += h; S.stats.rests++; g.fx.text(200, 470, '+' + h + ' HP', COL.green, 24); sndHeal(); }
    else { var k = rw.cards[i]; R.deck.push(k); S.stats.cards++; var p = rewardPos(i); g.fx.burst(p.x, p.y, cardColor(CARDS[k]), 30, 280, 3, 0.7); g.sfx('power'); g.fx.text(p.x, p.y - 100, 'Added!', COL.gold, 20); }
    g.stat('hp', R.hp);
    S.reward = null;
    R.F++;
    S.phase = 'travel'; S.phaseT = 0;
    queue(0.55, function () { enterFloor(g, false); });
  }
  function choosePath(g, rift) {
    if (S.phase !== 'path' || S.phaseT < 0.4) return;
    S.path.pick = rift ? 1 : 0;
    g.sfx('select');
    S.phase = 'pathgo'; S.phaseT = 0;
    queue(0.35, function () { startDuel(g, rift); });
  }
  function die(g) {
    if (S.phase === 'dead') return;
    S.phase = 'dead'; S.phaseT = 0; S.q = []; S.sel = -1;
    g.fx.flash('#ff2e5b', 0.5); g.fx.shake(16, 0.6); g.sfx('boom'); g.buzz([60, 40, 80]);
    g.fx.burst(200, 392, COL.red, 40, 300, 3.2, 1);
    var R = S.R, C = S.C;
    R.dealt += C ? C.dealt : 0;
    setTimeout(function () {}, 0);
    queue(1.4, function () {
      if (S.overCalled) return;
      S.overCalled = true;
      var F = R.F, foe = C ? C.foes[0].n : '';
      g.over({
        title: R.cleared ? 'Fell beyond the spire' : 'Fallen on duel ' + F,
        message: R.cleared ? 'You beat the Sigil Wyrm' + (F - FINAL - 1 > 0 ? ' and won ' + (F - FINAL - 1) + ' more beyond the spire' : '') + '. The ' + foe + ' stopped you on climb ' + (F - FINAL) + '.' : 'The ' + foe + ' stopped you on duel ' + F + ' of ' + FINAL + '. ' + (F <= 2 ? 'Tip: when a big hit is shown, play shields first.' : 'Rifts give rare cards, but only take one with HP to spare.'),
        stats: [['Duels won', R.wins], ['Damage', R.dealt], ['Deck', R.deck.length + ' cards']],
        delay: 200
      });
    });
  }
  function finishRun(g) {
    if (S.phase !== 'cleared' || S.phaseT < 1 || S.overCalled) return;
    S.overCalled = true;
    var R = S.R;
    g.over({ title: 'Spire climbed!', message: 'You beat all ' + FINAL + ' duels and broke the Sigil Wyrm with ' + R.hp + ' HP left.', stats: [['Duels won', R.wins], ['Damage', R.dealt], ['Rifts', S.stats.rifts]], delay: 300 });
  }
  function climbOn(g) {
    if (S.phase !== 'cleared' || S.phaseT < 1) return;
    g.sfx('select');
    openReward(g);
  }

  /* ---------- layout ---------- */
  function cardRect(i, n) {
    var step = n <= 5 ? CW + 4 : Math.min(CW + 4, (392 - CW) / (n - 1));
    var total = step * (n - 1) + CW, x0 = (W - total) / 2, off = i - (n - 1) / 2;
    return { x: x0 + i * step, y: HAND_Y + Math.abs(off) * Math.abs(off) * 2.4, w: CW, h: CH, r: off * 0.035, step: step };
  }
  function handHit(p) {
    var C = S.C, n = C.hand.length;
    if (p.y < HAND_Y - 30 || n === 0) return -1;
    // the selected card is drawn on top and lifted, test it first
    if (S.sel >= 0 && S.sel < n) { var s = cardRect(S.sel, n); if (p.x >= s.x - 4 && p.x <= s.x + CW + 4 && p.y >= s.y - 40 && p.y <= s.y + CH) return S.sel; }
    var best = -1, bd = 1e9;
    for (var i = 0; i < n; i++) {
      var r = cardRect(i, n), cx = r.x + CW / 2;
      if (p.x >= r.x - 3 && p.x <= r.x + r.step + 3 && p.y >= r.y - 20) { var dd = Math.abs(p.x - cx); if (dd < bd) { bd = dd; best = i; } }
    }
    if (best < 0) for (i = 0; i < n; i++) { r = cardRect(i, n); var d2 = Math.abs(p.x - (r.x + CW / 2)); if (d2 < bd && d2 < CW) { bd = d2; best = i; } }
    return best;
  }
  var END_BTN = { x: 302, y: 446, w: 90, h: 44 };
  function inRect(p, r, pad) { pad = pad || 0; return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad; }
  function foeAt(p) {
    var C = S.C, best = -1, bd = 1e9;
    for (var i = 0; i < C.foes.length; i++) {
      var f = C.foes[i]; if (!f.alive) continue;
      var q = foePos(i), d = Math.hypot(p.x - q.x, p.y - q.y), rr = f.size + 34;
      if (d < rr && d < bd) { bd = d; best = i; }
    }
    if (best < 0 && p.y < 330 && p.y > 40) {
      // forgiving: anywhere in the foe area picks the nearest foe
      for (i = 0; i < C.foes.length; i++) if (C.foes[i].alive) { var q2 = foePos(i), d3 = Math.abs(p.x - q2.x); if (d3 < bd) { bd = d3; best = i; } }
    }
    return best;
  }
  function heroAt(p) { return p.y > 332 && p.y < 445 && p.x > 70 && p.x < 330; }
  function rewardPos(i) { return { x: 200 + (i - 1) * 128, y: 262 }; }
  var REST_BTN = { x: 70, y: 470, w: 260, h: 50 };
  var DOORS = [{ x: 24, y: 138, w: 168, h: 292 }, { x: 208, y: 138, w: 168, h: 292 }];
  var CLEAR_BTNS = [{ id: 'finish', x: 40, y: 452, w: 150, h: 50 }, { id: 'climb', x: 210, y: 452, w: 150, h: 50 }];

  /* ---------- input ---------- */
  function onDown(g, p, e) {
    S.lastPtr = e && e.pointerType;
    if (S.phase === 'path') { if (inRect(p, DOORS[0], 6)) choosePath(g, false); else if (inRect(p, DOORS[1], 6)) choosePath(g, true); return; }
    if (S.phase === 'reward') {
      for (var i = 0; i < 3; i++) { var q = rewardPos(i); if (Math.abs(p.x - q.x) < 62 && Math.abs(p.y - q.y) < 125) { S.reward.pick = i; S.press = { reward: i }; return; } }
      if (inRect(p, REST_BTN, 8)) { S.press = { reward: 'rest' }; }
      return;
    }
    if (S.phase === 'cleared') { if (inRect(p, CLEAR_BTNS[0], 6)) finishRun(g); else if (inRect(p, CLEAR_BTNS[1], 6)) climbOn(g); return; }
    if (S.phase === 'intro' && S.phaseT > 0.5) { S.phaseT = Math.max(S.phaseT, 1.2); return; }
    if (S.phase !== 'player') return;
    var C = S.C;
    var hi = handHit(p);
    if (hi >= 0) { S.press = { hi: hi, x: p.x, y: p.y }; return; }
    if (inRect(p, END_BTN, 8)) { S.press = { end: true }; return; }
    if (S.sel >= 0) {
      var d = CARDS[C.hand[S.sel].k], tk = targetKind(d);
      if (tk !== 'self') { var fi = foeAt(p); if (fi >= 0) { S.press = { target: fi }; return; } }
      if (tk === 'self' && heroAt(p)) { S.press = { target: 'self' }; return; }
      if (tk === 'self' && p.y < 332 && p.y > 40) { S.press = { target: 'self' }; return; } // forgiving: tapping up into the arena plays it
      S.sel = -1; g.sfx('click');
      return;
    }
    var fa = foeAt(p);
    if (fa >= 0 && Math.hypot(p.x - foePos(fa).x, p.y - foePos(fa).y) < C.foes[fa].size + 30) { describeFoe(fa); g.sfx('tick'); }
  }
  function describeFoe(i) {
    var f = S.C.foes[i], it = intentOf(f);
    say(f.n + ': ' + intentText(f, it), 3, f.col);
  }
  function intentText(f, it) {
    var bits = [];
    if (it.charge) bits.push('gathering power for a big hit (' + foeHit(f, Math.round(f.pat[(f.pi + 1) % f.pat.length].v * f.dm)) + ') next turn');
    if (it.v) bits.push('attack ' + foeHit(f, it.v) + (it.n > 1 ? ' x' + it.n : ''));
    if (it.b) bits.push('gain ' + it.b + ' block');
    if (it.ally) bits.push('give its master ' + it.ally + ' block');
    if (it.weak) bits.push('weaken you');
    if (it.burn) bits.push('burn you ' + it.burn);
    if (it.th) bits.push('raise spikes ' + it.th);
    return 'next it will ' + bits.join(', ') + '.';
  }
  function onMove(g, p) {
    S.ptrX = p.x; S.ptrY = p.y;
    if (S.phase === 'player' && S.press && S.press.hi != null) {
      if (!S.drag && Math.hypot(p.x - S.press.x, p.y - S.press.y) > 14) { S.drag = { hi: S.press.hi }; if (S.sel !== S.press.hi) { S.sel = S.press.hi; sndCard(); } }
      if (S.drag) { S.drag.x = p.x; S.drag.y = p.y; }
    }
  }
  function onUp(g, p, info) {
    var pr = S.press; S.press = null;
    if (!pr) return;
    if (pr.reward != null) {
      if (S.phase === 'reward') {
        if (pr.reward === 'rest' ? inRect(p, REST_BTN, 14) : Math.abs(p.x - rewardPos(pr.reward).x) < 70) takeReward(g, pr.reward);
      }
      return;
    }
    if (S.phase !== 'player') { S.drag = null; return; }
    var C = S.C;
    if (pr.end) { if (inRect(p, END_BTN, 14)) endTurnNow(g); return; }
    if (pr.target != null) {
      if (S.sel < 0) return;
      playSel(g, S.sel, pr.target === 'self' ? 0 : pr.target);
      return;
    }
    if (pr.hi != null) {
      if (S.drag) {
        var hi = S.drag.hi; S.drag = null;
        if (p.y < HAND_Y - 36 && C.hand[hi]) {
          var d = CARDS[C.hand[hi].k], tk = targetKind(d), ti = S.tgt;
          if (tk === 'foe') { var fi = foeAt(p); ti = fi >= 0 ? fi : (aliveCount() === 1 ? defaultTarget(C) : -1); if (ti < 0) { say('Drop it on a foe.', 1.6); return; } }
          if (!playSel(g, hi, ti)) S.sel = -1;
        }
        return;
      }
      if (S.sel === pr.hi) { // second tap on the selected card plays it on the marked target
        var dd = CARDS[C.hand[pr.hi].k];
        if (dd.c > C.energy) { noEnergy(g, pr.hi); return; }
        playSel(g, pr.hi, targetKind(dd) === 'foe' ? validTgt() : 0);
      } else {
        S.sel = pr.hi; sndCard();
        var d2 = CARDS[C.hand[pr.hi].k];
        if (d2.c > C.energy) noEnergy(g, pr.hi);
        if (targetKind(d2) === 'foe' && !(C.foes[S.tgt] && C.foes[S.tgt].alive)) S.tgt = defaultTarget(C);
      }
    }
  }
  function aliveCount() { return S.C.foes.filter(function (f) { return f.alive; }).length; }
  function validTgt() { var C = S.C; return C.foes[S.tgt] && C.foes[S.tgt].alive ? S.tgt : defaultTarget(C); }
  function onKey(g, k) {
    if (S.phase === 'path') { if (k === 'Digit1' || k === 'ArrowLeft' || k === 'Enter' || k === 'Space') choosePath(g, false); else if (k === 'Digit2' || k === 'ArrowRight') choosePath(g, true); return; }
    if (S.phase === 'reward') {
      var m = /^Digit([1-3])$/.exec(k);
      if (m) takeReward(g, +m[1] - 1);
      else if (k === 'KeyR' || k === 'Digit4') takeReward(g, 'rest');
      else if (k === 'ArrowLeft' || k === 'ArrowRight') { S.reward.pick = ((S.reward.pick < 0 ? 1 : S.reward.pick) + (k === 'ArrowLeft' ? 2 : 1)) % 3; g.sfx('tick'); }
      else if ((k === 'Space' || k === 'Enter') && S.reward.pick >= 0) takeReward(g, S.reward.pick);
      return;
    }
    if (S.phase === 'cleared') { if (k === 'KeyF') finishRun(g); else if (k === 'Space' || k === 'Enter' || k === 'KeyC') climbOn(g); return; }
    if (S.phase === 'intro') { if (S.phaseT > 0.5) S.phaseT = Math.max(S.phaseT, 1.2); return; }
    if (S.phase !== 'player') return;
    var C = S.C, n = C.hand.length;
    var dm = /^Digit([0-9])$/.exec(k);
    if (dm) {
      var i = (+dm[1] || 10) - 1;
      if (i >= n) return;
      if (S.sel === i) { var d = CARDS[C.hand[i].k]; playSel(g, i, targetKind(d) === 'foe' ? validTgt() : 0); }
      else { S.sel = i; sndCard(); if (CARDS[C.hand[i].k].c > C.energy) noEnergy(g, i); }
      return;
    }
    if (k === 'ArrowLeft' || k === 'KeyA') { if (n) { S.sel = S.sel < 0 ? 0 : (S.sel + n - 1) % n; sndCard(); } return; }
    if (k === 'ArrowRight' || k === 'KeyD') { if (n) { S.sel = S.sel < 0 ? 0 : (S.sel + 1) % n; sndCard(); } return; }
    if (k === 'Tab' || k === 'KeyT') { var tries = C.foes.length; do { S.tgt = (S.tgt + 1) % C.foes.length; } while (!C.foes[S.tgt].alive && --tries > 0); g.sfx('tick'); return; }
    if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || (k === 'Enter' && S.sel >= 0)) {
      if (S.sel >= 0) { var d3 = CARDS[C.hand[S.sel].k]; playSel(g, S.sel, targetKind(d3) === 'foe' ? validTgt() : 0); }
      else if (n) { S.sel = 0; sndCard(); }
      return;
    }
    if (k === 'KeyE' || k === 'Enter') endTurnNow(g);
    if (k === 'ArrowDown' || k === 'KeyS') S.sel = -1;
  }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    clock += raw;
    if (!S) return;
    S.phaseT += dt;
    music(raw);
    // pending card effects land slightly after the card leaves the hand
    for (var pi = 0; pi < S.pend.length; pi++) {
      var pd = S.pend[pi]; pd.t -= dt;
      if (pd.t <= 0) { S.pend.splice(pi, 1); pi--; handleEvents(g, pd.ev); if (S.phase === 'player' || S.phase === 'enemy') { if (!heroAlive(S.C)) die(g); else if (isWon(S.C)) winDuel(g); } }
    }
    for (var i = 0; i < S.q.length; i++) { var q = S.q[i]; if (S.phaseT >= q.at && q.ph === S.phase) { S.q.splice(i, 1); i--; q.fn(); } }
    if (S.q.length && S.q[0] && S.q[0].ph !== S.phase) S.q = S.q.filter(function (x) { return x.ph === S.phase; });
    animate(dt);
  }
  function animate(dt) {
    var C = S.C;
    if (S.banner) S.banner.t += dt;
    if (S.turnBanner > 0) S.turnBanner -= dt;
    if (S.infoT > 0) { S.infoT -= dt; if (S.infoT <= 0) S.info = null; }
    if (S.flashT > 0) S.flashT -= dt;
    if (S.lostEnergyT > 0) S.lostEnergyT -= dt;
    S.energyPulse = Math.max(0, S.energyPulse - dt * 1.5);
    if (!S.tip && S.tips.length && (S.phase === 'player' || S.phase === 'reward') && (!S.banner || S.banner.t > 1.6)) { S.tip = S.tips.shift(); S.tipT = 7; }
    if (S.tip) { S.tipT -= dt; if (S.tipT <= 0) S.tip = null; }
    var hv = S.heroV;
    hv.hit = Math.max(0, hv.hit - dt * 2.5); hv.cast = Math.max(0, hv.cast - dt * 2.5);
    if (C) {
      hv.hp += (C.hero.hp - hv.hp) * Math.min(1, dt * 8);
      hv.block += (C.hero.block - hv.block) * Math.min(1, dt * 10);
      layoutFoes();
      for (var i = 0; i < C.foes.length; i++) {
        var v = S.foeV[i], f = C.foes[i];
        if (!v) continue;
        v.x += (v.tx - v.x) * Math.min(1, dt * 6); v.y += (v.ty - v.y) * Math.min(1, dt * 6);
        v.hp += (f.hp - v.hp) * Math.min(1, dt * 7);
        v.block += (f.block - v.block) * Math.min(1, dt * 10);
        v.hit = Math.max(0, v.hit - dt * 3); v.flash = Math.max(0, v.flash - dt * 4);
        v.lunge = Math.max(0, v.lunge - dt * 2.6);
        v.appear = Math.min(1, v.appear + dt * 2.2);
        var nx = f.pat[f.pi % f.pat.length];
        v.charge += ((f.alive && nx && nx.v && f.pat[(f.pi + f.pat.length - 1) % f.pat.length].charge && f.pi > 0 ? 1 : 0) - v.charge) * Math.min(1, dt * 3);
        if (v.die > 0) v.die += dt;
      }
      // hand cards glide to their slots
      var n = S.hand.length;
      for (i = 0; i < n; i++) {
        var h = S.hand[i], idx = indexInHand(h.uid);
        if (idx < 0) continue;
        if (h.delay > 0) { h.delay -= dt; continue; }
        var r = cardRect(idx, C.hand.length), sel = idx === S.sel, tx = r.x + CW / 2, ty = r.y + CH / 2 - (sel ? 30 : 0), ts = sel ? 1.12 : 1, tr = sel ? 0 : r.r;
        if (S.drag && S.drag.hi === idx && S.drag.x != null) { tx = S.drag.x; ty = S.drag.y - 20; ts = 0.95; tr = 0; }
        var k = Math.min(1, dt * (S.drag && S.drag.hi === idx ? 24 : 12));
        h.x += (tx - h.x) * k; h.y += (ty - h.y) * k; h.s += (ts - h.s) * k; h.r += (tr - h.r) * k;
      }
    }
    for (i = S.ghosts.length - 1; i >= 0; i--) { var gh = S.ghosts[i]; gh.t += dt * (gh.disc ? 3 : 4); if (gh.t >= 1) S.ghosts.splice(i, 1); }
  }
  function indexInHand(uid) { var hd = S.C.hand; for (var i = 0; i < hd.length; i++) if (hd[i].uid === uid) return i; return -1; }

  /* ---------- background ---------- */
  var bgCache = {}, runeSprites = null;
  function actBg(ai) {
    if (bgCache[ai]) return bgCache[ai];
    var A = ACTS[ai], c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, A.bg); gr.addColorStop(0.55, '#0b0e1c'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, col, a) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, r); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = g2; x.fillRect(0, 0, W, H); x.globalAlpha = 1; };
    blob(200, 170, 260, A.a, 0.28); blob(40, 60, 180, A.b, 0.14); blob(370, 420, 200, A.b, 0.1);
    // the spire, far away
    x.save(); x.globalAlpha = 0.5;
    var sg = x.createLinearGradient(0, 40, 0, 330); sg.addColorStop(0, 'rgba(30,26,60,0.0)'); sg.addColorStop(0.3, 'rgba(26,24,56,0.9)'); sg.addColorStop(1, 'rgba(16,16,36,1)');
    x.fillStyle = sg;
    x.beginPath(); x.moveTo(200, 30); x.lineTo(214, 90); x.lineTo(226, 92); x.lineTo(232, 150); x.lineTo(246, 154); x.lineTo(256, 230); x.lineTo(276, 236); x.lineTo(290, 330); x.lineTo(110, 330); x.lineTo(124, 236); x.lineTo(144, 230); x.lineTo(154, 154); x.lineTo(168, 150); x.lineTo(174, 92); x.lineTo(186, 90); x.closePath(); x.fill();
    x.fillStyle = A.a;
    var r = TA.rng(31 + ai);
    for (var i = 0; i < 26; i++) { var wy = 70 + r() * 250, half = 10 + (wy - 30) * 0.28; x.globalAlpha = 0.25 + r() * 0.5; x.fillRect(200 + (r() - 0.5) * half * 1.6, wy, 2, 4); }
    x.restore();
    // side pillars
    for (var s = 0; s < 2; s++) {
      var px = s ? W - 34 : 0;
      var pg = x.createLinearGradient(px, 0, px + 34, 0); pg.addColorStop(s ? 1 : 0, 'rgba(20,22,48,0.95)'); pg.addColorStop(s ? 0 : 1, 'rgba(20,22,48,0)');
      x.fillStyle = pg; x.fillRect(px, 40, 34, 300);
    }
    // stone floor
    var fg = x.createLinearGradient(0, 300, 0, 450); fg.addColorStop(0, 'rgba(18,20,44,0)'); fg.addColorStop(0.4, 'rgba(18,20,44,0.85)'); fg.addColorStop(1, 'rgba(10,12,26,1)');
    x.fillStyle = fg; x.fillRect(0, 290, W, 160);
    x.strokeStyle = 'rgba(140,150,255,0.07)'; x.lineWidth = 1;
    for (i = 0; i < 9; i++) { x.beginPath(); x.moveTo(200 + (i - 4) * 18, 300); x.lineTo(200 + (i - 4) * 90, 450); x.stroke(); }
    for (i = 0; i < 5; i++) { var yy = 310 + i * i * 6; x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
    // the card table
    var tg = x.createLinearGradient(0, 438, 0, H); tg.addColorStop(0, 'rgba(17,21,34,0.0)'); tg.addColorStop(0.12, 'rgba(17,21,34,0.92)'); tg.addColorStop(1, '#0a0c16');
    x.fillStyle = tg; x.fillRect(0, 430, W, H - 430);
    x.strokeStyle = 'rgba(139,92,246,0.25)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(16, 541); x.lineTo(W - 16, 541); x.stroke();
    bgCache[ai] = c; return c;
  }
  var GLYPHS = [[[0, -1, 0, 1], [-0.6, -0.4, 0.6, 0.4]], [[-0.6, 1, 0, -1], [0, -1, 0.6, 1], [-0.3, 0.2, 0.3, 0.2]], [[0, -1, 0, 1], [0, -0.3, 0.6, -0.8], [0, 0.1, 0.6, -0.4]], [[-0.6, -1, 0.6, 1], [0.6, -1, -0.6, 1]], [[0, -1, 0, 1], [0, -1, 0.6, -0.5], [0.6, -0.5, 0, 0]], [[-0.5, -1, -0.5, 1], [0.5, -1, 0.5, 1], [-0.5, 0, 0.5, 0]]];
  function glyph(ctx, x, y, s, gi) {
    var gl = GLYPHS[gi % GLYPHS.length];
    ctx.beginPath();
    for (var i = 0; i < gl.length; i++) { ctx.moveTo(x + gl[i][0] * s, y + gl[i][1] * s); ctx.lineTo(x + gl[i][2] * s, y + gl[i][3] * s); }
    ctx.stroke();
  }
  var motes = null;
  function drawBg(g, ctx) {
    var F = S ? S.R.F : 1, ai = actOf(F), A = ACTS[ai];
    ctx.drawImage(actBg(ai), 0, 0);
    if (!motes) { var r = TA.rng(5); motes = []; for (var i = 0; i < 22; i++) motes.push({ x: r() * W, y: r() * 440, s: 4 + r() * 6, v: 6 + r() * 12, gi: Math.floor(r() * 6), a: 0.1 + r() * 0.25, ph: r() * 6 }); }
    ctx.save(); ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (i = 0; i < motes.length; i++) {
      var m = motes[i], yy = ((m.y - clock * m.v) % 440 + 440) % 440;
      ctx.globalAlpha = m.a * (0.6 + 0.4 * Math.sin(clock * 1.3 + m.ph)) * clamp(yy / 60, 0, 1);
      ctx.strokeStyle = i % 3 ? A.a : A.b;
      glyph(ctx, m.x + Math.sin(clock * 0.5 + m.ph) * 8, yy, m.s, m.gi);
    }
    ctx.restore();
    // rune circle under the foes
    ctx.save(); ctx.translate(200, 300); ctx.scale(1, 0.24);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = A.a; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 150, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(0, 0, 122, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2.4; ctx.globalAlpha = 0.45;
    for (i = 0; i < 12; i++) { var a = clock * 0.15 + i * TAU / 12; ctx.save(); ctx.translate(Math.cos(a) * 136, Math.sin(a) * 136); ctx.scale(1, 4); glyph(ctx, 0, 0, 3.4, i); ctx.restore(); }
    ctx.restore();
  }

  /* ---------- creatures ---------- */
  function rg(ctx, x, y, r, c0, c1) { var g2 = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r); g2.addColorStop(0, c0); g2.addColorStop(1, c1); return g2; }
  function eye(ctx, x, y, r, col, look) {
    ctx.fillStyle = '#0a0a14'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.05, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y + (look || 0) * r * 0.35, r * 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.22, 0, TAU); ctx.fill();
  }
  var ART = {
    imp: function (ctx, t, f, v) {
      var b = Math.sin(t * 3) * 3, sq = 1 + Math.sin(t * 3) * 0.03;
      ctx.save(); ctx.translate(0, b); ctx.scale(1 / sq, sq);
      [-1, 1].forEach(function (s) {
        ctx.save(); ctx.translate(s * 36, -22); ctx.rotate(s * (0.7 + Math.sin(t * 4 + s) * 0.08));
        ctx.fillStyle = rg(ctx, 0, 0, 30, '#d7ff8a', '#3f7d12'); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 22, -18, s * 40, -2); ctx.quadraticCurveTo(s * 20, 10, 0, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(20,60,10,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 34, -3); ctx.stroke(); ctx.restore();
      });
      ctx.fillStyle = rg(ctx, 0, 4, 52, '#c6ff6e', '#2f6a10'); ctx.beginPath(); ctx.ellipse(0, 6, 46, 40, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(40,90,20,0.55)'; [[-24, 22, 7], [20, 28, 5], [30, 6, 4], [-30, 0, 4], [6, 36, 4]].forEach(function (m) { ctx.beginPath(); ctx.arc(m[0], m[1], m[2], 0, TAU); ctx.fill(); });
      ctx.fillStyle = '#e9ffb8'; ctx.beginPath(); ctx.moveTo(-4, -32); ctx.lineTo(0, -46); ctx.lineTo(4, -32); ctx.fill();
      var bl = Math.sin(t * 0.9) > 0.97 ? 0.15 : 1;
      ctx.save(); ctx.scale(1, bl); eye(ctx, -15, -2 / bl, 11, '#FFD166', 1); eye(ctx, 15, -2 / bl, 11, '#FFD166', 1); ctx.restore();
      ctx.strokeStyle = '#183a08'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 14, 12, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-7, 22); ctx.lineTo(-4, 28); ctx.lineTo(-1, 23); ctx.fill(); ctx.beginPath(); ctx.moveTo(7, 22); ctx.lineTo(4, 28); ctx.lineTo(1, 23); ctx.fill();
      ctx.fillStyle = '#2f6a10'; ctx.beginPath(); ctx.ellipse(-20, 46, 12, 6, 0, 0, TAU); ctx.ellipse(20, 46, 12, 6, 0, 0, TAU); ctx.fill();
      ctx.restore();
    },
    crab: function (ctx, t, f, v) {
      var b = Math.sin(t * 2.4) * 2, op = 0.25 + Math.max(0, Math.sin(t * 2)) * 0.35 + v.lunge * 0.4;
      ctx.save(); ctx.translate(0, b);
      ctx.strokeStyle = '#1a6f83'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (var i = 0; i < 3; i++) [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 30, 18); ctx.lineTo(s * (48 + i * 6), 30 + i * 6); ctx.lineTo(s * (54 + i * 8), 48 + i * 2 + Math.sin(t * 6 + i + s) * 2); ctx.stroke(); });
      [-1, 1].forEach(function (s) {
        ctx.save(); ctx.translate(s * 60, 0);
        ctx.fillStyle = rg(ctx, 0, 0, 24, '#bff7ff', '#1c8aa3');
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 17, 0, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(s * 8, -12); ctx.rotate(-s * op);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 20, -10, s * 24, -26); ctx.quadraticCurveTo(s * 8, -16, 0, 0); ctx.fill(); ctx.restore();
        ctx.restore();
      });
      ctx.fillStyle = rg(ctx, 0, 0, 60, '#d9fbff', '#137089');
      ctx.beginPath(); ctx.moveTo(-54, 18); ctx.quadraticCurveTo(-56, -42, 0, -44); ctx.quadraticCurveTo(56, -42, 54, 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(6,40,60,0.5)'; ctx.lineWidth = 2.5;
      for (i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 20, 16); ctx.quadraticCurveTo(i * 16, -20, i * 6, -42); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-50, -4); ctx.quadraticCurveTo(0, -20, 50, -4); ctx.stroke();
      ctx.fillStyle = '#0d4a5c'; ctx.fillRect(-46, 16, 92, 10);
      ctx.strokeStyle = '#137089'; ctx.lineWidth = 4;
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 12, -40); ctx.lineTo(s * 18, -60 + Math.sin(t * 3 + s) * 3); ctx.stroke(); eye(ctx, s * 18, -64 + Math.sin(t * 3 + s) * 3, 8, '#FFD166', 1); });
      ctx.restore();
    },
    wisp: function (ctx, t, f, v) {
      ctx.save(); ctx.translate(0, Math.sin(t * 2) * 6);
      var layers = [['rgba(139,92,246,0.55)', 1], ['rgba(179,155,255,0.75)', 0.72], ['rgba(230,220,255,0.9)', 0.42]];
      layers.forEach(function (L, li) {
        var s = L[1]; ctx.fillStyle = L[0];
        ctx.beginPath(); ctx.moveTo(-46 * s, 30 * s);
        for (var i = 0; i <= 8; i++) { var a = i / 8, x = -46 * s + a * 92 * s, y = 30 * s - Math.sin(a * Math.PI) * 50 * s - (i % 2 ? 30 : 60) * s * (0.8 + 0.2 * Math.sin(t * 7 + i * 1.7 + li)); ctx.lineTo(x, y); }
        ctx.quadraticCurveTo(46 * s, 60 * s, 0, 62 * s); ctx.quadraticCurveTo(-46 * s, 60 * s, -46 * s, 30 * s); ctx.fill();
      });
      ctx.fillStyle = '#120a2a';
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.ellipse(s * 15, 12, 9, 12, s * 0.3, 0, TAU); ctx.fill(); });
      ctx.fillStyle = '#F472B6'; [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(s * 15, 15, 3.5, 0, TAU); ctx.fill(); });
      ctx.fillStyle = '#120a2a'; ctx.beginPath(); ctx.ellipse(0, 36, 8, 4 + Math.sin(t * 5) * 2, 0, 0, TAU); ctx.fill();
      for (var k = 0; k < 4; k++) { var a2 = t * 1.4 + k * TAU / 4; TA.glow(ctx, Math.cos(a2) * 62, 20 + Math.sin(a2) * 18, 12, '#B39BFF', 0.7); ctx.fillStyle = '#efe8ff'; ctx.beginPath(); ctx.arc(Math.cos(a2) * 62, 20 + Math.sin(a2) * 18, 3, 0, TAU); ctx.fill(); }
      ctx.restore();
    },
    warden: function (ctx, t, f, v) {
      var b = Math.sin(t * 1.8) * 2;
      ctx.save(); ctx.translate(0, b);
      ctx.fillStyle = rg(ctx, 0, 20, 70, '#4a3a20', '#1c1408');
      ctx.beginPath(); ctx.moveTo(-50, 62); ctx.lineTo(-30, -8); ctx.lineTo(30, -8); ctx.lineTo(50, 62); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 58); ctx.stroke(); glyph(ctx, 0, 34, 10, 2); ctx.globalAlpha = 1;
      // staff
      ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-58, 66); ctx.lineTo(-52, -54); ctx.stroke();
      TA.glow(ctx, -52, -60, 24, '#FFD166', 0.8); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(-52, -60, 6, 0, TAU); ctx.fill();
      // crest rays
      ctx.fillStyle = '#b8872a';
      for (var i = -3; i <= 3; i++) { ctx.save(); ctx.translate(0, -38); ctx.rotate(i * 0.32); ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(0, -40 - (i % 2 ? 0 : 8)); ctx.lineTo(5, 0); ctx.fill(); ctx.restore(); }
      // mask
      ctx.fillStyle = rg(ctx, 0, -34, 40, '#fff0b8', '#c08a22');
      ctx.beginPath(); ctx.moveTo(-28, -64); ctx.quadraticCurveTo(0, -74, 28, -64); ctx.lineTo(24, -20); ctx.quadraticCurveTo(0, 0, -24, -20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a1005';
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 6, -44); ctx.lineTo(s * 22, -48); ctx.lineTo(s * 18, -36); ctx.closePath(); ctx.fill(); });
      ctx.fillStyle = '#FF5D7A'; [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(s * 15, -43, 2.6 + Math.sin(t * 4) * 0.6, 0, TAU); ctx.fill(); });
      ctx.strokeStyle = '#1a1005'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(8, -18); ctx.stroke();
      ctx.strokeStyle = '#ffe9a6'; ctx.lineWidth = 1.6; glyph(ctx, 0, -60, 5, 0);
      ctx.restore();
    },
    totem: function (ctx, t, f, v) {
      ctx.save(); ctx.translate(0, Math.sin(t * 2.6) * 2);
      var cols = [['#f2c25a', '#7a5414'], ['#d79e3a', '#5c3d0c'], ['#f2c25a', '#7a5414']];
      for (var i = 0; i < 3; i++) {
        var y = 18 - i * 26;
        ctx.fillStyle = rg(ctx, 0, y, 30, cols[i][0], cols[i][1]); TA.rrect(ctx, -22 + i * 2, y - 12, 44 - i * 4, 26, 6); ctx.fill();
        ctx.fillStyle = '#1a1005'; ctx.fillRect(-12 + i, y - 5, 7, 5); ctx.fillRect(5 - i, y - 5, 7, 5);
        ctx.fillStyle = '#FFD166'; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5 + i); ctx.fillRect(-11 + i, y - 4, 5, 3); ctx.fillRect(6 - i, y - 4, 5, 3); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#ffe39a';
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 18, -52); ctx.quadraticCurveTo(s * 40, -70 + Math.sin(t * 5) * 4, s * 44, -46); ctx.quadraticCurveTo(s * 30, -50, s * 18, -44); ctx.fill(); });
      ctx.restore();
    },
    hound: function (ctx, t, f, v) {
      var b = Math.sin(t * 4) * 2;
      ctx.save(); ctx.translate(0, b);
      // flame mane
      ctx.fillStyle = 'rgba(255,138,61,0.8)';
      ctx.beginPath();
      for (var i = 0; i <= 16; i++) { var a = Math.PI + i / 16 * Math.PI * 1.0 - 0.0, r = (i % 2 ? 50 : 70) + Math.sin(t * 9 + i) * 6; ctx.lineTo(Math.cos(a) * r, -6 + Math.sin(a) * r); }
      ctx.lineTo(54, 10); ctx.lineTo(-54, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(244,114,182,0.85)';
      ctx.beginPath(); for (i = 0; i <= 12; i++) { var a3 = Math.PI + i / 12 * Math.PI, r3 = (i % 2 ? 40 : 54) + Math.sin(t * 11 + i * 2) * 5; ctx.lineTo(Math.cos(a3) * r3, -4 + Math.sin(a3) * r3); } ctx.closePath(); ctx.fill();
      // legs
      ctx.fillStyle = '#5a1838'; ctx.fillRect(-34, 30, 16, 30); ctx.fillRect(18, 30, 16, 30);
      ctx.fillStyle = '#2a0a1a'; ctx.beginPath(); ctx.ellipse(-26, 60, 11, 5, 0, 0, TAU); ctx.ellipse(26, 60, 11, 5, 0, 0, TAU); ctx.fill();
      // head
      ctx.fillStyle = rg(ctx, 0, 0, 50, '#ff9ccf', '#7a1d4a');
      ctx.beginPath(); ctx.moveTo(-36, -18); ctx.quadraticCurveTo(0, -40, 36, -18); ctx.lineTo(30, 26); ctx.quadraticCurveTo(0, 44, -30, 26); ctx.closePath(); ctx.fill();
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 22, -28); ctx.lineTo(s * 40, -58 + Math.sin(t * 6) * 3); ctx.lineTo(s * 36, -18); ctx.fill(); });
      ctx.fillStyle = '#3a0c22'; ctx.beginPath(); ctx.ellipse(0, 22, 18, 13, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a0610'; ctx.beginPath(); ctx.ellipse(0, 14, 7, 5, 0, 0, TAU); ctx.fill();
      var op = 3 + v.lunge * 10;
      ctx.fillStyle = '#fff'; [-9, -3, 3, 9].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x - 2.5, 26); ctx.lineTo(x, 30 + op * 0.4); ctx.lineTo(x + 2.5, 26); ctx.fill(); });
      [-1, 1].forEach(function (s) { TA.glow(ctx, s * 16, -6, 14, '#FFD166', 0.7); ctx.fillStyle = '#FFD166'; ctx.beginPath(); ctx.ellipse(s * 16, -6, 7, 4, s * 0.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#1a0610'; ctx.fillRect(s * 16 - 1, -9, 2, 6); });
      ctx.restore();
    },
    golem: function (ctx, t, f, v) {
      var b = Math.sin(t * 1.4) * 2, ch = v.charge;
      ctx.save(); ctx.translate(0, b);
      ctx.fillStyle = rg(ctx, 0, 0, 60, '#6c7fb8', '#1e2748');
      [-1, 1].forEach(function (s) { ctx.save(); ctx.translate(s * 56, 4 - ch * 16); ctx.rotate(s * (0.1 + ch * 0.5)); TA.rrect(ctx, -16, -18, 32, 58, 8); ctx.fill(); ctx.fillStyle = '#2a3560'; TA.rrect(ctx, -18, 34, 36, 22, 6); ctx.fill(); ctx.fillStyle = rg(ctx, 0, 0, 60, '#6c7fb8', '#1e2748'); ctx.restore(); });
      TA.rrect(ctx, -44, -34, 88, 82, 14); ctx.fill();
      ctx.fillStyle = rg(ctx, 0, -50, 26, '#7d90c8', '#26305a'); TA.rrect(ctx, -22, -66, 44, 34, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(10,14,30,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-30, -20); ctx.lineTo(-18, -2); ctx.lineTo(-26, 22); ctx.moveTo(30, 30); ctx.lineTo(20, 12); ctx.lineTo(32, -6); ctx.stroke();
      var cr = 12 + ch * 8 + Math.sin(t * (3 + ch * 8)) * 2;
      TA.glow(ctx, 0, 6, cr * 3.2, ch > 0.3 ? '#FFD166' : '#4D8DFF', 0.6 + ch * 0.3);
      ctx.fillStyle = ch > 0.3 ? '#fff1c0' : '#bcd4ff'; ctx.beginPath(); ctx.arc(0, 6, cr * 0.6, 0, TAU); ctx.fill();
      ctx.fillStyle = ch > 0.3 ? '#FFD166' : '#35D9F2'; ctx.fillRect(-14, -54, 9, 5); ctx.fillRect(5, -54, 9, 5);
      ctx.strokeStyle = '#4D8DFF'; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.6; glyph(ctx, -26, -14, 6, 3); glyph(ctx, 26, 30, 6, 5); ctx.globalAlpha = 1;
      ctx.restore();
    },
    shade: function (ctx, t, f, v) {
      var sp = f.th > 0 ? 1 : 0;
      ctx.save(); ctx.translate(0, Math.sin(t * 2.2) * 4);
      ctx.fillStyle = rg(ctx, 0, -10, 70, '#3c2f6a', '#0c0a1c');
      ctx.beginPath(); ctx.moveTo(0, -66); ctx.quadraticCurveTo(30, -62, 30, -30); ctx.quadraticCurveTo(52, -10, 46, 30); ctx.quadraticCurveTo(30, 66, 0, 60); ctx.quadraticCurveTo(-30, 66, -46, 30); ctx.quadraticCurveTo(-52, -10, -30, -30); ctx.quadraticCurveTo(-30, -62, 0, -66); ctx.fill();
      ctx.strokeStyle = '#B39BFF'; ctx.lineWidth = 2; ctx.globalAlpha = 0.8; ctx.stroke(); ctx.globalAlpha = 1;
      eye(ctx, 0, -34, 12, '#F472B6', 1);
      for (var i = 0; i < 7; i++) {
        var a = t * 0.9 + i * TAU / 7, rr = 70 + sp * 8 + Math.sin(t * 2 + i) * 4;
        ctx.save(); ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr * 0.6); ctx.rotate(a + (sp ? Math.PI / 2 : t));
        var gl = ctx.createLinearGradient(-8, -12, 8, 12); gl.addColorStop(0, '#ffffff'); gl.addColorStop(0.5, '#B39BFF'); gl.addColorStop(1, '#4D8DFF');
        ctx.fillStyle = gl; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(0, -14 - sp * 6); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    },
    wyrm: function (ctx, t, f, v) {
      var p2 = f.phase === 2, sw = Math.sin(t * 1.6);
      ctx.save();
      if (p2) TA.glow(ctx, 0, 0, 140, '#FF5D7A', 0.35 + 0.1 * Math.sin(t * 5));
      // coils
      for (var i = 0; i < 4; i++) {
        var cx = -70 + i * 46 + sw * 4, cy = 58 - (i % 2) * 8;
        ctx.fillStyle = rg(ctx, cx, cy, 34, p2 ? '#ff7a9c' : '#ff9cb8', p2 ? '#4a0820' : '#6a1438'); ctx.beginPath(); ctx.ellipse(cx, cy, 34, 20, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy, 26, 13, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      }
      // neck
      ctx.strokeStyle = p2 ? '#8a1236' : '#a8285a'; ctx.lineWidth = 34; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(10, 50); ctx.quadraticCurveTo(40 + sw * 6, 10, 0, -20); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, 46); ctx.quadraticCurveTo(44 + sw * 6, 10, 6, -20); ctx.stroke();
      // head
      ctx.save(); ctx.translate(sw * 3, -36);
      ctx.fillStyle = '#ffd9a0';
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 20, -26); ctx.quadraticCurveTo(s * 44, -60, s * 30, -74); ctx.quadraticCurveTo(s * 34, -48, s * 10, -30); ctx.fill(); });
      ctx.fillStyle = rg(ctx, 0, 0, 56, p2 ? '#ff6f93' : '#ff8fb0', p2 ? '#5a0a26' : '#7a1844');
      ctx.beginPath(); ctx.moveTo(-46, -18); ctx.quadraticCurveTo(0, -46, 46, -18); ctx.lineTo(30, 22); ctx.quadraticCurveTo(0, 36 + v.lunge * 10, -30, 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a0412'; ctx.beginPath(); ctx.moveTo(-24, 14); ctx.quadraticCurveTo(0, 30 + v.lunge * 14, 24, 14); ctx.quadraticCurveTo(0, 22, -24, 14); ctx.fill();
      ctx.fillStyle = '#fff'; for (var k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(k * 6 - 2, 16); ctx.lineTo(k * 6, 22 + v.lunge * 6); ctx.lineTo(k * 6 + 2, 16); ctx.fill(); }
      var ec = p2 ? '#FFD166' : '#35D9F2';
      [[-22, -10, 7], [22, -10, 7], [0, -24, 5]].forEach(function (e) { TA.glow(ctx, e[0], e[1], e[2] * 3, ec, 0.6); eye(ctx, e[0], e[1], e[2], ec, 1); });
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2; ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 3); glyph(ctx, 0, -2, 6, 1); ctx.globalAlpha = 1;
      ctx.restore();
      ctx.restore();
    },
    mite: function (ctx, t, f, v) {
      ctx.save(); ctx.translate(0, Math.sin(t * 6) * 2);
      ctx.strokeStyle = '#7a1844'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (var i = 0; i < 3; i++) [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 10, 4 + i * 6); ctx.lineTo(s * 30, 12 + i * 8 + Math.sin(t * 12 + i + s) * 3); ctx.stroke(); });
      ctx.fillStyle = rg(ctx, 0, 0, 28, '#ff9cb8', '#7a1844'); ctx.beginPath(); ctx.ellipse(0, 6, 24, 20, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 1.5; glyph(ctx, 0, 14, 5, 4);
      eye(ctx, 0, -2, 9, '#35D9F2', 1);
      ctx.restore();
    }
  };
  function drawFoe(g, ctx, i) {
    var f = S.C.foes[i], v = S.foeV[i];
    if (!v) return;
    if (!f.alive && v.die > 0.8) return;
    var sc = f.size / 70, ap = TA.ease(v.appear), die = v.die > 0 ? clamp(v.die / 0.8, 0, 1) : 0;
    var lx = 0, ly = v.lunge > 0 ? Math.sin(v.lunge * Math.PI) * 40 : 0;
    ctx.save();
    ctx.translate(v.x + lx + (v.hit > 0 ? (Math.random() - 0.5) * 8 * v.hit : 0), v.y + ly + (1 - ap) * 30);
    // shadow and target ring
    ctx.save(); ctx.globalAlpha = 0.45 * (1 - die); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, f.size * 0.82 - ly, f.size * 0.8, f.size * 0.16, 0, 0, TAU); ctx.fill(); ctx.restore();
    TA.glow(ctx, 0, 0, f.size * 1.6, f.col, 0.18 * (1 - die));
    ctx.globalAlpha = ap * (1 - die);
    ctx.scale(sc * (1 + die * 0.4) * (0.85 + 0.15 * ap), sc * (1 - die * 0.6) * (0.85 + 0.15 * ap));
    ART[f.art](ctx, clock + v.wob, f, v);
    if (v.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = v.flash * 0.6; ART[f.art](ctx, clock + v.wob, f, v); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore();
  }
  function drawHero(g, ctx) {
    var hv = S.heroV, x = 200, y = 392, t = clock, hit = hv.hit, cast = hv.cast;
    ctx.save();
    ctx.translate(x + (hit > 0 ? (Math.random() - 0.5) * 10 * hit : 0), y + hit * 6);
    // rune circle at the feet
    ctx.save(); ctx.translate(0, 38); ctx.scale(1, 0.25);
    ctx.strokeStyle = S.C && S.C.hero.block > 0 ? COL.def : COL.spl; ctx.lineWidth = 3; ctx.globalAlpha = 0.6 + cast * 0.4;
    ctx.beginPath(); ctx.arc(0, 0, 58 + cast * 10, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2;
    for (var i = 0; i < 8; i++) { var a = -t * 0.5 + i * TAU / 8; ctx.save(); ctx.translate(Math.cos(a) * 48, Math.sin(a) * 48); ctx.scale(1, 4); glyph(ctx, 0, 0, 3, i); ctx.restore(); }
    ctx.restore();
    // cape
    var fl = Math.sin(t * 2.2) * 3;
    var cg = ctx.createLinearGradient(0, -40, 0, 40); cg.addColorStop(0, '#3a2a78'); cg.addColorStop(1, '#141030');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(-16, -30); ctx.quadraticCurveTo(-30, 0, -32 + fl, 38); ctx.lineTo(32 - fl, 38); ctx.quadraticCurveTo(30, 0, 16, -30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(-32 + fl, 38); ctx.lineTo(32 - fl, 38); ctx.stroke();
    ctx.globalAlpha = 0.45; glyph(ctx, 0, 12, 9, 1); ctx.globalAlpha = 1;
    // hood
    ctx.fillStyle = '#2a1f5e'; ctx.beginPath(); ctx.moveTo(0, -58); ctx.quadraticCurveTo(22, -50, 20, -28); ctx.quadraticCurveTo(0, -20, -20, -28); ctx.quadraticCurveTo(-22, -50, 0, -58); ctx.fill();
    ctx.strokeStyle = '#8B5CF6'; ctx.lineWidth = 1.5; ctx.stroke();
    // the face in the hood: dark, with two rune-lit eyes that blink
    ctx.fillStyle = '#07061a'; ctx.beginPath(); ctx.ellipse(0, -37, 12, 9.5, 0, 0, TAU); ctx.fill();
    var blink = Math.sin(t * 0.8 + 1) > 0.985 ? 0.2 : 1, ecol = hit > 0.2 ? '#ff5d7a' : cast > 0.1 ? hv.castCol : '#35D9F2';
    TA.glow(ctx, 0, -37, 18, ecol, 0.45);
    ctx.fillStyle = ecol;
    ctx.beginPath(); ctx.ellipse(-4.6, -37, 2.4, 2.4 * blink, 0, 0, TAU); ctx.ellipse(4.6, -37, 2.4, 2.4 * blink, 0, 0, TAU); ctx.fill();
    // staff and orb
    var ra = cast * 16;
    ctx.strokeStyle = '#6b5a9a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(30, 36); ctx.lineTo(34 + ra * 0.2, -46 - ra); ctx.stroke();
    var oc = cast > 0.05 ? hv.castCol : '#35D9F2';
    TA.glow(ctx, 34 + ra * 0.2, -52 - ra, 20 + cast * 26, oc, 0.7);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(34 + ra * 0.2, -52 - ra, 5 + cast * 3, 0, TAU); ctx.fill();
    if (hit > 0) { ctx.globalAlpha = hit * 0.5; ctx.fillStyle = '#ff2e5b'; ctx.beginPath(); ctx.arc(0, -10, 40, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    if (S.C && S.C.hero.block > 0) {
      ctx.globalAlpha = 0.25 + 0.1 * Math.sin(t * 4); ctx.strokeStyle = COL.def; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -8, 52, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ---------- icons ---------- */
  function icon(ctx, kind, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    switch (kind) {
      case 'sword': ctx.beginPath(); ctx.moveTo(-12, 12); ctx.lineTo(10, -10); ctx.lineTo(13, -13); ctx.lineTo(11, -8); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill(); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-13, 4); ctx.lineTo(-4, 13); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-12, 12); ctx.lineTo(-16, 16); ctx.stroke(); break;
      case 'shield': ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(12, -9); ctx.lineTo(11, 3); ctx.quadraticCurveTo(8, 11, 0, 15); ctx.quadraticCurveTo(-8, 11, -11, 3); ctx.lineTo(-12, -9); ctx.closePath(); ctx.fill(); break;
      case 'eye': ctx.beginPath(); ctx.moveTo(-15, 0); ctx.quadraticCurveTo(0, -13, 15, 0); ctx.quadraticCurveTo(0, 13, -15, 0); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); break;
      case 'flame': ctx.beginPath(); ctx.moveTo(0, -15); ctx.quadraticCurveTo(12, -2, 9, 7); ctx.quadraticCurveTo(6, 15, 0, 15); ctx.quadraticCurveTo(-6, 15, -9, 7); ctx.quadraticCurveTo(-11, -1, -3, -6); ctx.quadraticCurveTo(-2, 0, 1, 1); ctx.quadraticCurveTo(4, -6, 0, -15); ctx.fill(); break;
      case 'swirl': ctx.beginPath(); for (var i = 0; i < 40; i++) { var a = i * 0.35, r = i * 0.38; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke(); break;
      case 'spikes': ctx.beginPath(); for (i = 0; i < 8; i++) { var a2 = i * TAU / 8, a3 = a2 + TAU / 16; ctx.lineTo(Math.cos(a2) * 15, Math.sin(a2) * 15); ctx.lineTo(Math.cos(a3) * 6, Math.sin(a3) * 6); } ctx.closePath(); ctx.fill(); break;
      case 'up': ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(11, 0); ctx.lineTo(4, 0); ctx.lineTo(4, 13); ctx.lineTo(-4, 13); ctx.lineTo(-4, 0); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill(); break;
      case 'crack': ctx.beginPath(); ctx.moveTo(-2, -15); ctx.lineTo(4, -4); ctx.lineTo(-4, 2); ctx.lineTo(3, 15); ctx.stroke(); ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(12, -6); ctx.moveTo(-4, 2); ctx.lineTo(-12, 5); ctx.stroke(); break;
      case 'bolt': ctx.beginPath(); ctx.moveTo(4, -16); ctx.lineTo(-9, 2); ctx.lineTo(-1, 2); ctx.lineTo(-5, 16); ctx.lineTo(9, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill(); break;
      case 'heart': ctx.beginPath(); ctx.moveTo(0, 13); ctx.bezierCurveTo(-18, 0, -10, -16, 0, -6); ctx.bezierCurveTo(10, -16, 18, 0, 0, 13); ctx.fill(); break;
    }
    ctx.restore();
  }
  function cardArt(ctx, key, x, y, s, col, t) {
    var d = CARDS[key];
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    TA.glow(ctx, 0, 0, 30, col, 0.45);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var wh = '#ffffff';
    switch (d.ico) {
      case 'bolt': icon(ctx, 'bolt', 0, 0, 24, wh); break;
      case 'bolt2': icon(ctx, 'bolt', -7, 0, 22, col); icon(ctx, 'bolt', 6, 0, 26, wh); break;
      case 'fangs': ctx.fillStyle = wh; [-8, 8].forEach(function (fx) { ctx.beginPath(); ctx.moveTo(fx - 6, -14); ctx.quadraticCurveTo(fx + 2, -2, fx, 16); ctx.quadraticCurveTo(fx - 2, 0, fx - 6, -14); ctx.fill(); }); break;
      case 'hammer': ctx.save(); ctx.rotate(-0.5); ctx.fillStyle = '#c9b8ff'; ctx.fillRect(-2.5, -6, 5, 26); ctx.fillStyle = wh; TA.rrect(ctx, -15, -18, 30, 14, 3); ctx.fill(); ctx.restore(); break;
      case 'arc': ctx.strokeStyle = wh; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 8, 18, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(0, 12, 12, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); break;
      case 'spear': ctx.save(); ctx.rotate(0.78); ctx.fillStyle = '#c9b8ff'; ctx.fillRect(-2, -4, 4, 24); ctx.fillStyle = wh; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(7, -4); ctx.lineTo(-7, -4); ctx.closePath(); ctx.fill(); ctx.restore(); break;
      case 'storm': icon(ctx, 'bolt', -10, 2, 16, col); icon(ctx, 'bolt', 0, -2, 20, wh); icon(ctx, 'bolt', 10, 2, 16, col); break;
      case 'drop': ctx.fillStyle = wh; ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(14, 2, 0, 14); ctx.quadraticCurveTo(-14, 2, 0, -16); ctx.fill(); icon(ctx, 'heart', 0, 3, 9, COL.green); break;
      case 'shield': icon(ctx, 'shield', 0, 0, 26, wh); break;
      case 'wall': icon(ctx, 'shield', -7, 2, 20, col); icon(ctx, 'shield', 6, -1, 24, wh); break;
      case 'shieldplus': icon(ctx, 'shield', -3, 0, 22, wh); ctx.fillStyle = COL.gold; ctx.fillRect(9, -10, 10, 3); ctx.fillRect(12.5, -13.5, 3, 10); break;
      case 'spikes': icon(ctx, 'spikes', 0, 0, 22, col); icon(ctx, 'shield', 0, 0, 16, wh); break;
      case 'tower': ctx.fillStyle = wh; ctx.fillRect(-11, -8, 22, 24); for (var i = 0; i < 3; i++) ctx.fillRect(-11 + i * 9, -14, 4, 7); ctx.fillStyle = col; ctx.fillRect(-3, 6, 6, 10); break;
      case 'flame': icon(ctx, 'flame', 0, 0, 26, '#FF8A3D'); icon(ctx, 'flame', 0, 4, 14, '#ffe2a0'); break;
      case 'flames': icon(ctx, 'flame', -8, 2, 20, '#FF8A3D'); icon(ctx, 'flame', 7, -2, 24, '#FFD166'); break;
      case 'crack': ctx.strokeStyle = wh; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.stroke(); icon(ctx, 'crack', 0, 0, 20, COL.gold); break;
      case 'eye': icon(ctx, 'eye', 0, 0, 24, wh); break;
      case 'cards': ctx.fillStyle = '#c9b8ff'; ctx.save(); ctx.rotate(-0.3); TA.rrect(ctx, -9, -13, 16, 24, 3); ctx.fill(); ctx.restore(); ctx.fillStyle = wh; ctx.save(); ctx.rotate(0.2); TA.rrect(ctx, -6, -12, 16, 24, 3); ctx.fill(); ctx.restore(); break;
      case 'gem': ctx.fillStyle = wh; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(12, -3); ctx.lineTo(0, 15); ctx.lineTo(-12, -3); ctx.closePath(); ctx.fill(); ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(5, -3); ctx.lineTo(0, 15); ctx.lineTo(-5, -3); ctx.fill(); break;
      case 'heart': icon(ctx, 'heart', 0, 0, 26, COL.green); break;
      case 'rings': ctx.strokeStyle = wh; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-5, 0, 10, 0, TAU); ctx.stroke(); ctx.strokeStyle = COL.gold; ctx.beginPath(); ctx.arc(6, 0, 10, 0, TAU); ctx.stroke(); break;
    }
    ctx.restore();
  }
  function cardValue(key) {
    var d = CARDS[key], C = S && S.C, w = C && C.hero.weak > 0;
    var dm = function (v) { return w ? Math.floor(v * 0.75) : v; };
    if (d.dmg && !d.crack) return { s: dm(d.dmg) + (d.hits > 1 ? '×' + d.hits : '') + (d.all ? ' all' : ''), ic: 'sword', col: w ? COL.lilac : '#ffffff' };
    if (d.blk) return { s: d.blk + (d.thorns ? ' +' + d.thorns : ''), ic: 'shield', col: '#ffffff' };
    if (d.burn) return { s: 'Burn ' + d.burn, ic: null };
    if (d.crack) return { s: 'Crack', ic: null };
    if (d.weak) return { s: 'Weak ' + d.weak, ic: null };
    if (d.draw) return { s: 'Draw ' + d.draw, ic: null };
    if (d.energy) return { s: '+' + d.energy + ' energy', ic: null };
    if (d.heal) return { s: 'Heal ' + d.heal, ic: null };
    if (d.echo) return { s: 'Twice', ic: null };
    if (d.wild) return { s: 'Burn x2', ic: null };
    return { s: '', ic: null };
  }
  function drawCard(ctx, key, cx, cy, s, rot, opts) {
    opts = opts || {};
    var d = CARDS[key], col = cardColor(d), w = CW, h = CH;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0); ctx.scale(s, s);
    if (opts.glow) TA.glow(ctx, 0, 0, 80, col, 0.4 * opts.glow);
    ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; TA.rrect(ctx, -w / 2 + 2, -h / 2 + 4, w, h, 10); ctx.fill();
    var bg = ctx.createLinearGradient(0, -h / 2, 0, h / 2); bg.addColorStop(0, '#1f2547'); bg.addColorStop(1, '#0d1024');
    ctx.fillStyle = bg; TA.rrect(ctx, -w / 2, -h / 2, w, h, 10); ctx.fill();
    // type wash behind the art
    var wash = ctx.createRadialGradient(0, -6, 2, 0, -6, 40); wash.addColorStop(0, col); wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha *= 0.28; ctx.fillStyle = wash; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
    ctx.strokeStyle = d.r ? COL.gold : col; ctx.lineWidth = opts.sel ? 3 : 2; TA.rrect(ctx, -w / 2, -h / 2, w, h, 10); ctx.stroke();
    if (d.r) { ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1; TA.rrect(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 7); ctx.stroke(); }
    // name
    ctx.font = '800 11px system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.fillText(d.n, 0, -h / 2 + 33);
    // art
    cardArt(ctx, key, 0, 4, 0.82, col, clock);
    // value
    var val = cardValue(key);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; TA.rrect(ctx, -w / 2 + 6, h / 2 - 32, w - 12, 24, 7); ctx.fill();
    if (val.ic) {
      icon(ctx, val.ic, -w / 2 + 18, h / 2 - 20, 12, col);
      TA.text(ctx, val.s, 7, h / 2 - 19, val.s.length > 4 ? 14 : 17, val.col || '#fff', 'center', '900');
    } else TA.text(ctx, val.s, 0, h / 2 - 19, val.s.length > 8 ? 11 : 13, '#ffffff', 'center', '900');
    // cost gem
    var cg = ctx.createRadialGradient(-w / 2 + 11, -h / 2 + 11, 2, -w / 2 + 13, -h / 2 + 13, 14);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.4, opts.cantPay ? '#7a7f99' : '#FFD166'); cg.addColorStop(1, opts.cantPay ? '#3a3e55' : '#b8861c');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(-w / 2 + 12, -h / 2 + 12, 12, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#0d1024'; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, String(d.c), -w / 2 + 12, -h / 2 + 13, 15, '#1a1005', 'center', '900');
    if (d.r) { ctx.fillStyle = COL.gold; ctx.font = '900 10px system-ui, sans-serif'; ctx.fillText('★', w / 2 - 9, h / 2 - 40); }
    if (opts.cantPay) { ctx.fillStyle = 'rgba(8,10,18,0.45)'; TA.rrect(ctx, -w / 2, -h / 2, w, h, 10); ctx.fill(); }
    ctx.restore();
  }

  /* ---------- HUD pieces ---------- */
  function label(ctx, str, x, y, size, col, align, weight) {
    ctx.font = (weight || '900') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = 'rgba(4,5,14,0.8)'; ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y); ctx.fillStyle = col; ctx.fillText(str, x, y);
  }
  function wrap(ctx, str, maxW, size, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) { var tst = cur ? cur + ' ' + words[i] : words[i]; if (ctx.measureText(tst).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = tst; }
    if (cur) lines.push(cur);
    return lines;
  }
  function drawMap(ctx) {
    var R = S.R, F = R.F;
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fillRect(0, 0, W, 40);
    if (F > FINAL) {
      label(ctx, 'BEYOND THE SPIRE · CLIMB ' + (F - FINAL), 200, 20, 14, COL.green);
      ctx.restore(); return;
    }
    var x0 = 50, x1 = 350;
    ctx.strokeStyle = 'rgba(140,150,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, 20); ctx.lineTo(x1, 20); ctx.stroke();
    ctx.strokeStyle = ACTS[actOf(F)].a; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, 20); ctx.lineTo(x0 + (x1 - x0) * (F - 1) / (FINAL - 1), 20); ctx.stroke();
    for (var i = 1; i <= FINAL; i++) {
      var x = x0 + (x1 - x0) * (i - 1) / (FINAL - 1), cur = i === F, done = i < F;
      var col = i === FINAL ? '#FF5D8F' : i === 4 ? COL.gold : ACTS[actOf(i)].a;
      if (cur) TA.glow(ctx, x, 20, 22, col, 0.7 + 0.2 * Math.sin(clock * 4));
      ctx.fillStyle = done ? col : cur ? '#ffffff' : '#1a1f3a'; ctx.strokeStyle = col; ctx.lineWidth = 2;
      var r = i === FINAL ? 10 : i === 4 ? 8.5 : 7;
      ctx.beginPath();
      if (i === 4) { ctx.moveTo(x, 20 - r); ctx.lineTo(x + r, 20); ctx.lineTo(x, 20 + r); ctx.lineTo(x - r, 20); ctx.closePath(); }
      else ctx.arc(x, 20, r, 0, TAU);
      ctx.fill(); ctx.stroke();
      if (i === FINAL) { ctx.fillStyle = done || cur ? '#1a0610' : col; ctx.beginPath(); ctx.moveTo(x - 6, 23); ctx.lineTo(x - 6, 15); ctx.lineTo(x - 3, 19); ctx.lineTo(x, 13); ctx.lineTo(x + 3, 19); ctx.lineTo(x + 6, 15); ctx.lineTo(x + 6, 23); ctx.closePath(); ctx.fill(); }
      if (S.riftAt && S.riftAt[i]) { ctx.strokeStyle = COL.atk; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, 20, r + 4, 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
  }
  function hpBar(ctx, x, y, w, h, hp, shown, max, col, block) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; TA.rrect(ctx, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); ctx.fill();
    ctx.fillStyle = '#2a1020'; TA.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    var fs = clamp(shown / max, 0, 1), fr = clamp(hp / max, 0, 1);
    if (fs > fr) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; TA.rrect(ctx, x, y, Math.max(h, w * fs), h, h / 2); ctx.fill(); }
    if (fr > 0) { var gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, col); gr.addColorStop(1, '#ffffff'); ctx.fillStyle = gr; ctx.globalAlpha = 0.95; TA.rrect(ctx, x, y, Math.max(h, w * fr), h, h / 2); ctx.fill(); ctx.globalAlpha = 1; }
    label(ctx, Math.max(0, Math.ceil(hp)) + ' / ' + max, x + w / 2, y + h / 2 + 0.5, 12, '#ffffff');
    if (block > 0.5) {
      icon(ctx, 'shield', x - 12, y + h / 2, 26, COL.def);
      TA.text(ctx, String(Math.round(block)), x - 12, y + h / 2 + 1, 12, '#06202a', 'center', '900');
    }
  }
  function chips(ctx, list, cx, y) {
    if (!list.length) return;
    var w = 46, total = list.length * w + (list.length - 1) * 4, x = cx - total / 2;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      ctx.fillStyle = 'rgba(8,10,18,0.8)'; TA.rrect(ctx, x, y, w, 20, 10); ctx.fill();
      ctx.strokeStyle = c.col; ctx.lineWidth = 1.5; ctx.stroke();
      icon(ctx, c.ic, x + 11, y + 10, 12, c.col);
      TA.text(ctx, c.s, x + 30, y + 10.5, 12, '#ffffff', 'center', '800');
      x += w + 4;
    }
  }
  function statusChips(o, foe) {
    var l = [];
    if (o.burn > 0) l.push({ ic: 'flame', col: '#FF8A3D', s: String(o.burn) });
    if (o.crack > 0) l.push({ ic: 'crack', col: COL.gold, s: String(o.crack) });
    if (o.weak > 0) l.push({ ic: 'eye', col: COL.lilac, s: String(o.weak) });
    if (o.th > 0) l.push({ ic: 'spikes', col: foe ? COL.lilac : COL.def, s: String(o.th) });
    if (o.str > 0) l.push({ ic: 'up', col: COL.red, s: '+' + o.str });
    return l;
  }
  function drawIntent(ctx, i) {
    var f = S.C.foes[i], v = S.foeV[i];
    if (!f.alive || !v || v.appear < 0.6) return;
    var it = intentOf(f), parts = [];
    if (it.charge) parts.push({ ic: 'swirl', col: COL.gold, s: 'Charging' });
    if (it.v) parts.push({ ic: 'sword', col: COL.red, s: foeHit(f, it.v) + (it.n > 1 ? '×' + it.n : ''), big: true });
    if (it.b) parts.push({ ic: 'shield', col: COL.def, s: String(it.b) });
    if (it.ally) parts.push({ ic: 'shield', col: COL.def, s: '+' + it.ally + ' ally' });
    if (it.weak) parts.push({ ic: 'eye', col: COL.lilac, s: 'Curse' });
    if (it.burn) parts.push({ ic: 'flame', col: '#FF8A3D', s: String(it.burn) });
    if (it.th) parts.push({ ic: 'spikes', col: COL.lilac, s: String(it.th) });
    var x = v.x, y = Math.max(62, v.y - f.size - 30 + Math.sin(clock * 3 + i) * 2);
    ctx.save();
    ctx.font = '900 16px system-ui, sans-serif';
    var ws = parts.map(function (p) { return 24 + ctx.measureText(p.s).width + 8; }), tot = ws.reduce(function (a, b) { return a + b; }, 0) + (parts.length - 1) * 4;
    var bx = x - tot / 2;
    var danger = it.v && foeHit(f, it.v) * (it.n || 1) >= 14;
    ctx.fillStyle = danger ? 'rgba(60,8,22,0.9)' : 'rgba(10,12,28,0.88)'; TA.rrect(ctx, bx - 6, y - 15, tot + 12, 30, 15); ctx.fill();
    ctx.strokeStyle = danger ? COL.red : 'rgba(255,255,255,0.25)'; ctx.lineWidth = danger ? 2 : 1.2; ctx.stroke();
    ctx.fillStyle = danger ? 'rgba(60,8,22,0.9)' : 'rgba(10,12,28,0.88)'; ctx.beginPath(); ctx.moveTo(x - 6, y + 15); ctx.lineTo(x, y + 22); ctx.lineTo(x + 6, y + 15); ctx.fill();
    for (var k = 0; k < parts.length; k++) {
      var p = parts[k];
      icon(ctx, p.ic, bx + 12, y, 18, p.col);
      TA.text(ctx, p.s, bx + 24, y + 1, p.s.length > 5 ? 13 : 16, '#ffffff', 'left', '900');
      bx += ws[k] + 4;
    }
    if (it.charge) {
      var nx = f.pat[(f.pi + 1) % f.pat.length];
      if (nx && nx.v) label(ctx, 'then ' + foeHit(f, Math.round(nx.v * f.dm)) + '!', x, y + 30, 13, COL.gold);
    }
    ctx.restore();
  }
  function drawFoeHud(ctx, i) {
    var f = S.C.foes[i], v = S.foeV[i];
    if (!v || (!f.alive && v.die > 0.3)) return;
    var bw = Math.max(96, f.size * 1.7), y = v.y + f.size * 0.82 + 10;
    if (S.C.foes.length > 1 && i === 1) bw = 96;
    hpBar(ctx, v.x - bw / 2, y, bw, 14, f.hp, v.hp, f.max, f.col, f.block);
    chips(ctx, statusChips(f, true), v.x, y + 20);
    if (S.phase === 'intro' || S.C.foes.length > 1) label(ctx, f.n, v.x, y - 8 - (i === 1 ? 0 : 0), 11, '#c9d2f5', 'center', '800');
  }
  function drawHeroHud(ctx) {
    var C = S.C, h = C.hero;
    hpBar(ctx, 106, 459, 176, 16, h.hp, S.heroV.hp, h.max, COL.green, h.block);
    var l = statusChips(h, false);
    if (C.echo) l.push({ ic: 'up', col: COL.gold, s: 'x2' });
    chips(ctx, l, 194, 480);
    // incoming damage this coming foe turn
    var inc = 0;
    C.foes.forEach(function (f) { if (!f.alive) return; var it = intentOf(f); if (it.v) inc += foeHit(f, it.v) * it.n; });
    if (inc > 0 && (S.phase === 'player' || S.phase === 'intro')) {
      var net = Math.max(0, inc - h.block);
      ctx.save();
      var col = net === 0 ? COL.def : net >= h.hp ? '#ff2e5b' : COL.red;
      var tx = 194, ty = 444;
      label(ctx, net === 0 ? 'Incoming ' + inc + ': all blocked' : 'Incoming ' + inc + (h.block > 0 ? ' − ' + h.block + ' block = ' + net : ''), tx, ty, 12, col, 'center', '800');
      if (net >= h.hp) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 8); label(ctx, 'LETHAL! Block it', tx, ty - 16, 13, '#ff2e5b'); }
      ctx.restore();
    }
  }
  function drawEnergy(ctx) {
    var C = S.C, x = 46, y = 466, e = C.energy, pulse = S.energyPulse, lost = S.lostEnergyT > 0;
    TA.glow(ctx, x, y, 44 + pulse * 20, lost ? COL.red : COL.gold, 0.5);
    var gr = ctx.createRadialGradient(x - 6, y - 8, 3, x, y, 27); gr.addColorStop(0, '#fff6d6'); gr.addColorStop(0.4, e > 0 ? '#FFD166' : '#6b6f86'); gr.addColorStop(1, e > 0 ? '#9a6a12' : '#2a2d3e');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 25 + pulse * 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = lost ? COL.red : '#ffe39a'; ctx.lineWidth = 2.5; ctx.stroke();
    for (var i = 0; i < Math.max(ENERGY, e); i++) {
      var a = -Math.PI / 2 + (i - (Math.max(ENERGY, e) - 1) / 2) * 0.5;
      ctx.fillStyle = i < e ? '#FFD166' : 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 4, 0, TAU); ctx.fill();
    }
    TA.text(ctx, e + '/' + ENERGY, x, y + 1, 17, '#1a1005', 'center', '900');
    label(ctx, 'ENERGY', x, y + 36, 10, '#ffe39a', 'center', '800');
  }
  function playableAny() { var C = S.C; for (var i = 0; i < C.hand.length; i++) if (CARDS[C.hand[i].k].c <= C.energy) return true; return false; }
  function drawEndBtn(ctx) {
    var b = END_BTN, on = S.phase === 'player', idle = on && !playableAny();
    var p = idle ? 0.5 + 0.5 * Math.sin(clock * 6) : 0;
    if (idle) TA.glow(ctx, b.x + b.w / 2, b.y + b.h / 2, 70, COL.gold, 0.4 + p * 0.3);
    var gr = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    gr.addColorStop(0, on ? (idle ? '#ffe08a' : '#6a4ad8') : '#2a2d44'); gr.addColorStop(1, on ? (idle ? '#c08a22' : '#3a228a') : '#1a1c2c');
    ctx.fillStyle = gr; TA.rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = on ? (idle ? '#fff3c4' : '#b39bff') : '#3a3e55'; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, S.phase === 'enemy' ? 'Foe turn' : 'End turn', b.x + b.w / 2, b.y + b.h / 2 + 1, 15, idle ? '#1a1005' : on ? '#ffffff' : '#8f9ac6', 'center', '900');
  }
  function drawPiles(ctx) {
    var C = S.C;
    // draw pile, bottom left; used pile, bottom right
    for (var s = 0; s < 2; s++) {
      var x = s ? 378 : 22, y = 532, n = s ? C.disc.length : C.draw.length;
      ctx.save(); ctx.translate(x, y);
      for (var k = Math.min(3, n) - 1; k >= 0; k--) { ctx.fillStyle = k ? '#1a1f3a' : '#272e58'; TA.rrect(ctx, -12 + k * 1.5, -16 - k * 1.5, 24, 32, 4); ctx.fill(); ctx.strokeStyle = s ? 'rgba(139,92,246,0.7)' : 'rgba(53,217,242,0.7)'; ctx.lineWidth = 1.2; ctx.stroke(); }
      if (!n) { ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.setLineDash([3, 3]); TA.rrect(ctx, -12, -16, 24, 32, 4); ctx.stroke(); ctx.setLineDash([]); }
      TA.text(ctx, String(n), 0, 1, 13, '#ffffff', 'center', '900');
      ctx.restore();
    }
  }
  function drawInfo(ctx) {
    var C = S.C, y = 520, txt = null, col = COL.text;
    if (S.info) { txt = S.info.s; col = S.info.col; }
    else if (S.phase === 'player' && S.sel >= 0 && C.hand[S.sel]) {
      var d = CARDS[C.hand[S.sel].k], tk = targetKind(d);
      txt = d.n + ' (' + d.c + ' energy): ' + d.d;
      col = cardColor(d) === COL.spl ? '#c9b8ff' : cardColor(d);
      var hint = d.c > C.energy ? 'Not enough energy' : tk === 'self' ? 'Tap it again or tap yourself' : tk === 'all' ? 'Tap it again to hit all' : aliveCount() > 1 ? 'Now tap a foe' : 'Tap it again or tap the foe';
      label(ctx, hint, 200, 548 - 6, 11, d.c > C.energy ? COL.red : COL.dim, 'center', '800');
    } else if (S.phase === 'player') {
      if (S.taught < 1 && S.plays === 0) { txt = 'Tap a card to pick it'; col = COL.gold; }
      else if (!playableAny()) { txt = C.hand.length ? 'No energy left: tap End turn' : 'Hand empty: tap End turn'; col = COL.gold; }
      else txt = null;
    } else if (S.phase === 'enemy') { txt = 'Foe turn...'; col = COL.dim; }
    if (!txt) return;
    var lines = wrap(ctx, txt, 300, 13, '800');
    if (lines.length > 2) lines = wrap(ctx, txt, 310, 12, '800');
    var sz = lines.length > 2 ? 12 : 13;
    for (var i = 0; i < Math.min(3, lines.length); i++) label(ctx, lines[i], 200, y + (i - (Math.min(3, lines.length) - 1) / 2) * (sz + 2) - 2, sz, col, 'center', '800');
  }
  function drawHand(ctx) {
    var C = S.C, n = C.hand.length, sel = -1;
    for (var i = 0; i < S.hand.length; i++) {
      var h = S.hand[i], idx = indexInHand(h.uid);
      if (idx < 0 || h.delay > 0) continue;
      if (idx === S.sel) { sel = i; continue; }
      var d = CARDS[h.k], cant = d.c > C.energy || S.phase !== 'player';
      var sh = S.flashT > 0 && S.flashCard === idx ? Math.sin(S.flashT * 60) * 5 : 0;
      drawCard(ctx, h.k, h.x + sh, h.y, h.s, h.r, { cantPay: cant, alpha: 1 });
      if (S.phase === 'player' && !cant && S.sel < 0) TA.text(ctx, String(idx + 1), h.x, h.y + CH / 2 + 9, 10, 'rgba(201,210,245,0.5)', 'center', '800');
    }
    if (sel >= 0) {
      var hs = S.hand[sel], ds = CARDS[hs.k], cs = ds.c > C.energy;
      var sh2 = S.flashT > 0 ? Math.sin(S.flashT * 60) * 5 : 0;
      drawCard(ctx, hs.k, hs.x + sh2, hs.y, hs.s, hs.r, { sel: true, glow: cs ? 0 : 1, cantPay: cs });
    }
    // first-time tutorial pointer
    if (S.phase === 'player' && S.taught < 1 && S.plays === 0 && n) {
      var tx, ty;
      if (S.sel < 0) { var r = cardRect(0, n); tx = r.x + CW / 2; ty = r.y + 30; }
      else { var fp = foePos(defaultTarget(C)); tx = fp.x; ty = fp.y + 10; if (targetKind(CARDS[C.hand[S.sel].k]) === 'self') { tx = 200; ty = 390; } }
      var bob = Math.sin(clock * 6) * 6;
      ctx.save(); ctx.translate(tx + 10, ty + 16 + bob);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1a1005'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, 18); ctx.lineTo(10, 12); ctx.lineTo(17, 20); ctx.lineTo(21, 16); ctx.lineTo(14, 9); ctx.lineTo(20, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      TA.glow(ctx, tx, ty, 34, COL.gold, 0.5 + 0.3 * Math.sin(clock * 6));
    }
  }
  function drawTargets(ctx) {
    var C = S.C;
    if (S.phase !== 'player' || S.sel < 0 || !C.hand[S.sel]) return;
    var d = CARDS[C.hand[S.sel].k], tk = targetKind(d), col = cardColor(d), p = 0.5 + 0.5 * Math.sin(clock * 6);
    if (tk === 'self') {
      ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.5 + p * 0.4; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -clock * 30;
      TA.rrect(ctx, 130, 334, 140, 110, 18); ctx.stroke(); ctx.restore();
      return;
    }
    for (var i = 0; i < C.foes.length; i++) {
      var f = C.foes[i]; if (!f.alive) continue;
      var v = S.foeV[i], on = tk === 'all' || i === validTgt(), R = f.size + 18;
      ctx.save(); ctx.translate(v.x, v.y);
      ctx.strokeStyle = col; ctx.globalAlpha = on ? 0.6 + 0.4 * p : 0.25; ctx.lineWidth = on ? 3 : 2;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.setLineDash([10, 8]); ctx.lineDashOffset = -clock * 30; ctx.stroke(); ctx.setLineDash([]);
      if (on) for (var k = 0; k < 4; k++) { var a = k * Math.PI / 2 + clock; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R + 4), Math.sin(a) * (R + 4)); ctx.lineTo(Math.cos(a) * (R + 14), Math.sin(a) * (R + 14)); ctx.stroke(); }
      ctx.restore();
      // predicted damage on this foe
      if (on && d.dmg) {
        var a2 = d.dmg; if (C.hero.weak > 0) a2 = Math.floor(a2 * 0.75); var cr = f.crack > 0 || d.crack; if (cr) a2 = Math.floor(a2 * 1.5);
        label(ctx, a2 + (d.hits > 1 ? '×' + d.hits : ''), v.x + R * 0.75, v.y - R * 0.75, 18, cr ? COL.gold : '#ffffff');
      }
    }
  }
  function drawGhosts(ctx) {
    for (var i = 0; i < S.ghosts.length; i++) {
      var gh = S.ghosts[i], k = TA.ease(gh.t);
      var x = TA.lerp(gh.x, gh.tx, k), y = TA.lerp(gh.y, gh.ty, k) - Math.sin(k * Math.PI) * (gh.disc ? 30 : 60);
      drawCard(ctx, gh.k, x, y, (gh.disc ? 0.9 - k * 0.6 : 1 - k * 0.55), gh.r * (1 - k) + (gh.disc ? k * 0.8 : 0), { alpha: 1 - k * 0.7, glow: gh.disc ? 0 : 1 - k });
    }
  }
  function drawTip(ctx) {
    var tp = S.tip;
    if (!tp || (S.phase === 'player' && S.sel >= 0 && S.tipT < 6)) return;
    var a = clamp(Math.min(tp.tip ? 1 : (7 - S.tipT) / 0.3, S.tipT / 0.5), 0, 1);
    var y = S.phase === 'reward' ? 572 : 300, lines = wrap(ctx, tp.s, 330, 13, '700'), h = 30 + lines.length * 16;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(14,16,40,0.95)'; TA.rrect(ctx, 22, y, W - 44, h, 12); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.stroke();
    label(ctx, tp.t, 200, y + 14, 13, COL.gold);
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], 200, y + 32 + i * 16, 13, '#e8ecff', 'center', '700');
    ctx.restore();
  }
  function drawBanner(ctx) {
    var b = S.banner;
    if (!b) return;
    var dur = b.short ? 1.8 : 1.6, a = clamp(Math.min(b.t / 0.2, (dur - b.t) / 0.35), 0, 1);
    if (a <= 0) return;
    var sc = 1 + Math.max(0, 0.25 - b.t) * 1.6, y = 150;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,5,14,0.78)'; ctx.fillRect(0, y - 50, W, 110);
    ctx.fillStyle = b.col; ctx.globalAlpha = a * 0.6; ctx.fillRect(0, y - 50, W, 2); ctx.fillRect(0, y + 58, W, 2); ctx.globalAlpha = a;
    label(ctx, b.kick, 200, y - 30, 13, b.col);
    label(ctx, b.big, 200, y + 2, Math.round(34 * sc), '#ffffff');
    label(ctx, b.sub, 200, y + 36, 16, b.col);
    ctx.restore();
  }
  function drawPath(ctx) {
    var R = S.R, k = TA.ease(S.phaseT / 0.35), key = S.path.key, d = FOES[key], sc = scaleFor(R.F, false), sr = scaleFor(R.F, true);
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(4,5,14,0.6)'; ctx.fillRect(0, 40, W, H - 40);
    label(ctx, R.F > FINAL ? 'Climb ' + (R.F - FINAL) + ': choose your way' : 'Duel ' + R.F + ' of ' + FINAL + ': choose your way', 200, 82, 20, '#ffffff');
    label(ctx, 'HP ' + R.hp + ' / ' + R.max + ' · Deck ' + R.deck.length + ' cards', 200, 110, 13, COL.dim, 'center', '800');
    for (var i = 0; i < 2; i++) {
      var b = DOORS[i], rift = i === 1, col = rift ? COL.atk : COL.def, picked = S.path.pick === i;
      var yy = b.y + (1 - k) * 30 + (picked ? -6 : 0);
      if (picked || (S.ptrX != null && inRect({ x: S.ptrX, y: S.ptrY }, b) && S.lastPtr === 'mouse')) TA.glow(ctx, b.x + b.w / 2, yy + b.h / 2, 140, col, 0.35);
      ctx.fillStyle = rift ? 'rgba(48,10,40,0.95)' : 'rgba(10,28,44,0.95)'; TA.rrect(ctx, b.x, yy, b.w, b.h, 18); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = picked ? 3 : 2; ctx.stroke();
      // doorway
      ctx.save();
      var dx = b.x + b.w / 2, dy = yy + 96;
      ctx.beginPath(); ctx.moveTo(dx - 44, dy + 50); ctx.lineTo(dx - 44, dy - 20); ctx.quadraticCurveTo(dx, dy - 72, dx + 44, dy - 20); ctx.lineTo(dx + 44, dy + 50); ctx.closePath();
      var pg = ctx.createRadialGradient(dx, dy, 4, dx, dy, 70); pg.addColorStop(0, rift ? '#ff9cd0' : '#bff7ff'); pg.addColorStop(0.4, col); pg.addColorStop(1, rift ? '#2a0620' : '#06202a');
      ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = rift ? '#ffd0e8' : '#d9fbff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
      if (rift) for (var s = 0; s < 3; s++) { ctx.beginPath(); for (var a = 0; a < 30; a++) { var aa = a * 0.4 + clock * 2 + s * 2, rr = a * 1.8; ctx.lineTo(dx + Math.cos(aa) * rr, dy + Math.sin(aa) * rr); } ctx.stroke(); }
      else for (s = 0; s < 6; s++) { var yy2 = dy + 50 - ((clock * 20 + s * 20) % 120); ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.moveTo(dx - 30, yy2); ctx.lineTo(dx + 30, yy2); ctx.stroke(); }
      ctx.restore();
      ctx.globalAlpha = k;
      label(ctx, rift ? 'RIFT' : 'CALM PATH', dx, yy + 172, 18, col);
      var hp = Math.round(d.hp * (rift ? sr : sc).hp);
      TA.text(ctx, d.n + ' · ' + hp + ' HP', dx, yy + 196, 13, '#ffffff', 'center', '800');
      var l1 = rift ? 'Hits 25% harder' : 'Normal foe', l2 = rift ? 'Reward: rare cards' : 'Reward: pick a card', l3 = rift ? 'Win bonus x2' : 'Win bonus x1';
      TA.text(ctx, l1, dx, yy + 222, 12, rift ? COL.red : COL.dim, 'center', '700');
      TA.text(ctx, l2, dx, yy + 240, 12, rift ? COL.gold : COL.dim, 'center', '700');
      TA.text(ctx, l3, dx, yy + 258, 12, rift ? COL.gold : COL.dim, 'center', '700');
      TA.text(ctx, rift ? '★' : '', dx, yy + 278, 12, COL.gold, 'center', '700');
    }
    label(ctx, 'Tap a door', 200, 456, 14, COL.text, 'center', '800');
    ctx.restore();
  }
  function drawReward(ctx) {
    var rw = S.reward, k = TA.ease(S.phaseT / 0.4), R = S.R;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(4,5,14,0.84)'; ctx.fillRect(0, 40, W, H - 40);
    label(ctx, rw.rift ? 'Rift won! Rare runes' : 'Victory! Pick a rune', 200, 78, 24, rw.rift ? COL.gold : '#ffffff');
    label(ctx, 'Add one card to your deck' + (rw.heal ? ' · +' + rw.heal + ' HP rested' : ''), 200, 106, 13, COL.dim, 'center', '800');
    for (var i = 0; i < 3; i++) {
      var p = rewardPos(i), key = rw.cards[i], d = CARDS[key], on = rw.pick === i, yy = p.y + (1 - TA.ease((S.phaseT - i * 0.08) / 0.4)) * 60 - (on ? 8 : 0);
      drawCard(ctx, key, p.x, yy - 40, 1.42, 0, { glow: on ? 1 : 0.35, sel: on });
      var lines = wrap(ctx, d.d, 112, 12, '700');
      for (var j = 0; j < lines.length && j < 4; j++) TA.text(ctx, lines[j], p.x, yy + 48 + j * 15, 12, '#e8ecff', 'center', '700');
      TA.text(ctx, (d.r ? 'Rare ' : '') + TYPE_NAME[d.t], p.x, yy + 48 + Math.min(4, lines.length) * 15 + 4, 11, d.r ? COL.gold : cardColor(d), 'center', '800');
      if (S.lastPtr !== 'touch') TA.text(ctx, String(i + 1), p.x, yy - 136, 11, COL.dim, 'center', '800');
    }
    var b = REST_BTN, can = R.hp < R.max;
    ctx.fillStyle = 'rgba(20,40,16,0.9)'; TA.rrect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = COL.green; ctx.lineWidth = 2; ctx.stroke();
    icon(ctx, 'heart', b.x + 28, b.y + b.h / 2, 22, COL.green);
    TA.text(ctx, 'Rest instead: +' + Math.min(REST_HEAL, R.max - R.hp) + ' HP', b.x + b.w / 2 + 14, b.y + 18, 15, can ? '#ffffff' : COL.dim, 'center', '900');
    TA.text(ctx, 'HP ' + R.hp + ' / ' + R.max + ' · no new card', b.x + b.w / 2 + 14, b.y + 36, 11, COL.dim, 'center', '700');
    ctx.restore();
  }
  function drawCleared(ctx, g) {
    var k = TA.ease(S.phaseT / 0.6), R = S.R;
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(4,5,14,0.86)'; ctx.fillRect(0, 40, W, H - 40);
    TA.glow(ctx, 200, 200, 200, COL.gold, 0.35 + 0.1 * Math.sin(clock * 3));
    var sc = 1 + Math.max(0, 0.4 - S.phaseT) * 1.2;
    label(ctx, 'SPIRE CLIMBED!', 200, 150, Math.round(40 * sc), '#ffe27a');
    label(ctx, 'The Sigil Wyrm is broken.', 200, 194, 16, '#ffffff', 'center', '800');
    TA.text(ctx, 'Boss bonus +' + (S.winInfo ? S.winInfo.boss : 0) + ' (2,000 + 20 per HP left)', 200, 234, 13, COL.gold, 'center', '800');
    TA.text(ctx, 'Score ' + g.score + ' · HP ' + R.hp + ' · Rifts ' + S.stats.rifts, 200, 260, 13, '#c9d2f5', 'center', '700');
    TA.text(ctx, 'Climb on: harder duels beyond the spire,', 200, 330, 13, COL.green, 'center', '700');
    TA.text(ctx, 'a new Wyrm every 4th one. Score keeps going.', 200, 348, 13, COL.green, 'center', '700');
    if (S.phaseT > 1) {
      var b1 = CLEAR_BTNS[0], b2 = CLEAR_BTNS[1];
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, b1.x, b1.y, b1.w, b1.h, 25); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, 'Finish run', b1.x + b1.w / 2, b1.y + b1.h / 2 + 1, 16, '#ffffff', 'center', '800');
      var gr = ctx.createLinearGradient(b2.x, 0, b2.x + b2.w, 0); gr.addColorStop(0, '#A3E635'); gr.addColorStop(1, '#35D9F2');
      ctx.fillStyle = gr; TA.rrect(ctx, b2.x, b2.y, b2.w, b2.h, 25); ctx.fill();
      TA.text(ctx, 'Climb on ▶', b2.x + b2.w / 2, b2.y + b2.h / 2 + 1, 16, '#06102a', 'center', '900');
    }
    ctx.restore();
  }
  function drawWon(ctx) {
    var wi = S.winInfo, k = clamp(S.phaseT / 0.3, 0, 1);
    if (!wi) return;
    ctx.save(); ctx.globalAlpha = k;
    label(ctx, S.C.foes[0].boss ? 'WYRM DEFEATED!' : 'VICTORY!', 200, 170, Math.round(38 * (1 + Math.max(0, 0.3 - S.phaseT))), COL.gold);
    label(ctx, 'Duel bonus +' + wi.base + (S.C.rift ? ' (Rift x2)' : ''), 200, 210, 16, '#ffffff');
    if (wi.flaw) label(ctx, 'Flawless +' + wi.flaw, 200, 234, 15, COL.def);
    ctx.restore();
  }

  /* ---------- draw ---------- */
  function draw(g, ctx) {
    drawBg(g, ctx);
    if (!S || !S.C) { if (S && S.phase === 'path') drawHero(g, ctx); return; }
    layoutFoes();
    var C = S.C;
    for (var i = C.foes.length - 1; i >= 0; i--) drawFoe(g, ctx, i);
    drawHero(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawMap(ctx);
    if (S.C && S.phase !== 'path' && S.phase !== 'pathgo') {
      var C = S.C;
      drawTargets(ctx);
      for (var i = 0; i < C.foes.length; i++) { drawFoeHud(ctx, i); drawIntent(ctx, i); }
      drawHeroHud(ctx);
      drawEnergy(ctx);
      drawEndBtn(ctx);
      drawPiles(ctx);
      drawHand(ctx);
      drawGhosts(ctx);
      drawInfo(ctx);
      if (S.phase === 'player' && S.turnBanner > 0) { ctx.save(); ctx.globalAlpha = clamp(S.turnBanner / 0.3, 0, 1); label(ctx, 'Turn ' + C.turn, 200, 330, 15, '#c9d2f5'); ctx.restore(); }
      if (S.phase === 'won') drawWon(ctx);
    }
    if (S.phase === 'path' || S.phase === 'pathgo') { drawPath(ctx); }
    drawBanner(ctx);
    if (S.phase === 'reward') drawReward(ctx);
    if (S.phase === 'cleared') drawCleared(ctx, g);
    if (S.phase === 'player' || S.phase === 'reward' || S.phase === 'enemy') drawTip(ctx);
    if (S.phase === 'dead') { ctx.save(); ctx.globalAlpha = clamp(S.phaseT / 0.5, 0, 1) * 0.6; ctx.fillStyle = '#1a0008'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = clamp(S.phaseT / 0.5, 0, 1); label(ctx, 'FALLEN', 200, 260, 40, COL.red); ctx.restore(); }
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__runedeck = function () { return S; };
    window.__runedeckCore = core;
    window.__runedeckUI = {
      cardRect: cardRect, END_BTN: END_BTN, REST_BTN: REST_BTN, DOORS: DOORS, CLEAR_BTNS: CLEAR_BTNS, rewardPos: rewardPos, foePos: foePos, HAND_Y: HAND_Y, CW: CW, CH: CH,
      jump: function (F, hp, deck) { S.R.F = F; if (hp) S.R.hp = hp; if (deck) S.R.deck = deck.slice(); S.q = []; enterFloor(TA.current, false); },
      tip: function (id) { var all = {}; for (var k in TRICK) all[k] = TRICK[k]; for (k in KW) all['kw-' + k] = KW[k]; S.tip = { t: all[id].t, s: all[id].s }; S.tipT = 6; }
    };
  }
  var _riftAt = {};
  TA.run({
    slug: 'rune-deck', width: W, height: H, maxScale: 1.25,
    waitForInput: true,
    waitText: 'Touch the game to begin',
    coach: 'Phone or mouse: tap a card, then tap the foe or yourself (or drag the card up). Keys: 1 to 5 pick a card, Space plays it, Tab switches target, E ends the turn.',
    modes: [
      { id: 'endless', label: 'Endless climb', hint: '8 duels with an elite and the Sigil Wyrm at the top, then the climb goes on for score.' },
      { id: 'daily', label: "Today's run", hint: 'Same foes, shuffles and card offers for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 41,
    setup: function (g) { newRun(g); S.riftAt = {}; },
    update: function (g, dt, raw) {
      update(g, dt, raw);
      if (S.C && S.C.rift && S.riftAt) S.riftAt[S.C.F] = 1;
    },
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { clock += dt; if (S) animate(dt); },
    down: function (g, p, e) { onDown(g, p, e); },
    move: function (g, p) { onMove(g, p); },
    up: function (g, p, info) { onUp(g, p, info); },
    key: function (g, k, e) { if (k === 'Tab' && e) e.preventDefault(); onKey(g, k); }
  });
})();
