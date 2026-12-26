/* Market Stall — run a night-market food stall. Each morning buy ingredient
   packs (they spoil after two days) and set prices for three dishes. Then the
   evening plays: customers with visible moods walk up and buy or skip
   depending on your price, the weather and the day's event. Fair prices earn
   reputation, which brings bigger crowds. Upgrades cost cash. Rent is due at
   the end of every week; when you cannot pay, you are evicted. Score is
   total takings at the counter.
   Season (the 'endless' mode id): a four-week season with a takings goal by
   the last Sunday. Day 1 sells noodles only, skewers open on day 2,
   dumplings and upgrades on day 3. Reach the goal and Encore weeks follow,
   with rent doubling each week, until the rent beats you.
   Today's run: one seeded week, the same for everyone today.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 720;
  var BG0 = '#080A12', BG1 = '#111522', VIO = '#8B5CF6', BLU = '#4D8DFF', CY = '#35D9F2', PINK = '#F472B6', GRN = '#A3E635', GOLD = '#FFD166';
  var DIM = '#7d87b2', TXT = '#e8ecff', ICE = '#9fd8ff';
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  /* ---------- rules (pure numbers, shared by the game and the tests) ---------- */
  var DISH = [
    { name: 'Noodles', fair: 6, pack: 8, col: GOLD },
    { name: 'Skewers', fair: 9, pack: 12, col: PINK },
    { name: 'Dumplings', fair: 12, pack: 18, col: CY }
  ];
  var ND = 3, PACK = 4, START_CASH = 70, START_REP = 40, MAX_PRICE_K = 3;
  var BASE_CAP = 22, COOK_CAP = 18;
  var UPS = [
    { id: 'lamp', name: 'Lamp', cost: 70, sub: '+30% crowd' },
    { id: 'awning', name: 'Awning', cost: 50, sub: 'Rain-proof' },
    { id: 'cook', name: '2nd cook', cost: 110, sub: '+18 dishes' },
    { id: 'sign', name: 'Neon sign', cost: 180, sub: '+20% crowd' }
  ];
  var WAGE = 10;
  var DAYN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  /* Season rent rises gently; after the season (Encore) it doubles weekly. */
  var SEASON_WEEKS = 4, GOAL = 5000, SEASON_RENT = [120, 180, 240, 300];
  function rentFor(w) { return w <= SEASON_WEEKS ? SEASON_RENT[w - 1] : Math.round(1800 * Math.pow(2.6, w - SEASON_WEEKS - 1) / 10) * 10; }
  function inflFor(w) { return Math.pow(1.06, w - 1); }
  var EVT = {
    clear: { name: 'Clear night', col: CY, crowd: 1, pref: [1, 1, 1], bud: [1, 1, 1], mood: 0 },
    rain: { name: 'Rain', col: BLU, crowd: 0.6, pref: [2, 0.8, 1], bud: [1.15, 1, 1], mood: -0.15 },
    cold: { name: 'Cold snap', col: ICE, crowd: 0.85, pref: [1.5, 0.7, 1.4], bud: [1.1, 0.95, 1.1], mood: -0.08 },
    warm: { name: 'Warm night', col: GRN, crowd: 1.2, pref: [0.7, 1.7, 1], bud: [1, 1.1, 1], mood: 0.08 },
    festival: { name: 'Festival', col: GOLD, crowd: 1.6, pref: [1, 1, 1], bud: [1.15, 1.15, 1.15], mood: 0.2 },
    rival: { name: 'Rival stall', col: PINK, crowd: 1, pref: [1, 1, 1], bud: [1, 1, 1], mood: 0 },
    glut: { name: 'Market glut', col: GRN, crowd: 1, pref: [1, 1, 1], bud: [1, 1, 1], mood: 0.03 },
    critic: { name: 'Food critic', col: VIO, crowd: 1, pref: [1, 1, 1], bud: [1, 1, 1], mood: 0 }
  };
  var EV_KEYS = ['clear', 'rain', 'cold', 'warm', 'festival', 'rival', 'glut', 'critic'];
  function evDesc(e, st) {
    var d = e.j != null ? DISH[e.j].name.toLowerCase() : '';
    switch (e.type) {
      case 'clear': return 'A calm evening and a normal crowd.';
      case 'rain': return (st && st.up.awning ? 'Your awning keeps people coming.' : 'Fewer people out.') + ' Hot noodles sell.';
      case 'cold': return 'A smaller crowd wants noodles and dumplings.';
      case 'warm': return 'More people out. Skewers are popular.';
      case 'festival': return 'A big happy crowd with money to spend.';
      case 'rival': return 'A rival sells ' + d + ' for $' + e.p + '. Match it or lose them.';
      case 'glut': return DISH[e.j].name + ' packs are cheap this morning.';
      case 'critic': return 'A critic will order ' + d + '. In stock at a fair price wins big.';
    }
    return '';
  }
  function seedOf(r) { return Math.floor(r() * 4294967295) >>> 0; }
  function gauss(r) { var u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); }

  /* A stall: the whole economy. No drawing, no sound. */
  function Stall(seed, endless) {
    var r0 = TA.rng(seed >>> 0);
    this.endless = !!endless;
    this.rEv = TA.rng(seedOf(r0)); this.rMk = TA.rng(seedOf(r0)); this.nightSeed = seedOf(r0);
    this.day = 1; this.week = 1; this.cash = START_CASH; this.rep = START_REP;
    this.fresh = [0, 0, 0]; this.old = [0, 0, 0];
    this.price = DISH.map(function (d) { return d.fair; });
    this.order = [0, 0, 0]; this.packCost = [0, 0, 0];
    this.up = { lamp: 0, awning: 0, cook: 0, sign: 0 };
    this.takings = 0; this.evs = []; this.won = false;
    this.stats = { sold: 0, spoiled: 0, spent: 0, wages: 0, rent: 0, upgrades: 0, bestNight: 0, days: 0, missed: 0, served: 0 };
    this.broke = false;
    this.morning();
  }
  var SP = Stall.prototype;
  SP.abs = function () { return (this.week - 1) * 7 + this.day; };
  /* how many dishes are on the menu: a guided start in the season */
  SP.unlocked = function () { return !this.endless ? ND : Math.min(ND, this.abs()); };
  SP.upsOpen = function () { return !this.endless || this.abs() >= 3; };
  SP.pref = function (E) { var n = this.unlocked(); return E.pref.map(function (p, j) { return j < n ? p : 0; }); };
  SP.genEvents = function (n) {
    var r = this.rEv;
    while (this.evs.length < n) {
      var k = this.evs.length + 1, dow = (k - 1) % 7 + 1, wk = Math.floor((k - 1) / 7) + 1;
      if (k === 1) { this.evs.push({ type: 'clear' }); continue; }
      var w = { clear: 30, rain: 14, cold: 9, warm: 10, festival: dow >= 6 ? 22 : 8, rival: Math.min(30, 11 + 4 * (wk - 1)), glut: 9, critic: 7 };
      var prev = this.evs[k - 2].type;
      if (prev !== 'clear') w[prev] = 0;
      var tot = 0, i; for (i = 0; i < EV_KEYS.length; i++) tot += w[EV_KEYS[i]];
      var u = r() * tot, type = 'clear';
      for (i = 0; i < EV_KEYS.length; i++) { u -= w[EV_KEYS[i]]; if (u < 0) { type = EV_KEYS[i]; break; } }
      var e = { type: type }, jj = r.int(0, ND - 1), pp = r.range(0.72, 0.9);
      /* in the season, day 2 has two dishes on the menu: keep its event on them */
      if (this.endless && k === 2 && jj > 1) jj = 1;
      if (type === 'rival' || type === 'glut' || type === 'critic') e.j = jj;
      if (type === 'rival') e.p = Math.max(2, Math.round(DISH[jj].fair * pp));
      this.evs.push(e);
    }
  };
  SP.ev = function (ahead) { var a = this.abs() + (ahead || 0); this.genEvents(a); return this.evs[a - 1]; };
  SP.dow = function () { return this.day; };
  SP.morning = function () {
    this.genEvents(this.abs() + 1);
    var e = this.ev(), infl = inflFor(this.week);
    for (var j = 0; j < ND; j++) {
      var c = DISH[j].pack * this.rMk.range(0.88, 1.14) * infl;
      if (e.type === 'glut' && e.j === j) c *= 0.55;
      this.packCost[j] = Math.max(2, Math.round(c));
      this.order[j] = 0;
    }
    var minPack = Math.min(this.packCost[0], this.packCost[1], this.packCost[2]);
    this.broke = this.stockAll() === 0 && this.cash < minPack;
  };
  SP.stock = function (j) { return this.fresh[j] + this.old[j]; };
  SP.stockAll = function () { return this.stock(0) + this.stock(1) + this.stock(2); };
  SP.cap = function () { return BASE_CAP + (this.up.cook ? COOK_CAP : 0); };
  SP.wage = function () { return this.up.cook ? WAGE : 0; };
  SP.orderCost = function () { var t = 0; for (var j = 0; j < ND; j++) t += this.order[j] * this.packCost[j]; return t; };
  SP.left = function () { return this.cash - this.orderCost(); };
  SP.addPack = function (j, n) {
    n = n || 1;
    if (j >= this.unlocked()) return false;
    if (n > 0) { if (this.left() < this.packCost[j] * n) return false; this.order[j] += n; return true; }
    if (this.order[j] + n < 0) return false;
    this.order[j] += n; return true;
  };
  SP.setPrice = function (j, p) {
    p = Math.round(C(p, 1, DISH[j].fair * MAX_PRICE_K));
    if (p === this.price[j]) return false;
    this.price[j] = p; return true;
  };
  SP.minPack = function () { return Math.min(this.packCost[0], this.packCost[1], this.packCost[2]); };
  /* an upgrade may never leave you with nothing to sell and no cash for a pack */
  SP.starves = function (cost) { return this.stockAll() + this.order[0] + this.order[1] + this.order[2] === 0 && this.left() - cost < this.minPack(); };
  SP.canUp = function (i) { var u = UPS[i]; return this.upsOpen() && !this.up[u.id] && this.left() >= u.cost && !this.starves(u.cost); };
  SP.buyUp = function (i) {
    if (!this.canUp(i)) return false;
    var u = UPS[i]; this.up[u.id] = 1; this.cash -= u.cost; this.stats.upgrades += u.cost; return true;
  };
  SP.rentDue = function () { return rentFor(this.week); };
  SP.crowd = function () {
    var e = this.ev(), E = EVT[e.type];
    var n = 20 * (0.55 + this.rep / 100 * 0.9) * E.crowd;
    if (this.up.lamp) n *= 1.3;
    if (this.up.sign) n *= 1.2;
    if (this.day >= 6) n *= 1.15;
    if (e.type === 'rain' && this.up.awning) n *= 1.5;
    return n;
  };
  /* how many of tonight's crowd would pick each dish first */
  SP.wants = function () {
    var e = this.ev(), E = EVT[e.type], n = this.crowd(), pr = this.pref(E), s = pr[0] + pr[1] + pr[2];
    return pr.map(function (p) { return n * p / s; });
  };
  SP.priceTag = function (j) {
    var k = this.price[j] / DISH[j].fair;
    return k <= 0.85 ? 0 : k <= 1.05 ? 1 : k <= 1.25 ? 2 : 3;
  };
  function repDeltaSale(price, fair) {
    var k = price / fair;
    return k <= 1 ? 0.35 : k <= 1.2 ? 0.12 : k <= 1.4 ? -0.12 : -0.5;
  }
  SP.take = function (j) { if (this.old[j] > 0) this.old[j]--; else this.fresh[j]--; };
  /* Open the stall: pay for the order, play the whole evening, close up and
     move to the next morning. Returns everything the evening animation needs. */
  SP.open = function () {
    var cost = this.orderCost();
    if (cost > this.cash) return null;
    var j, i, self = this;
    this.cash -= cost; this.stats.spent += cost;
    for (j = 0; j < ND; j++) { this.fresh[j] += this.order[j] * PACK; this.order[j] = 0; }
    var e = this.ev(), E = EVT[e.type], abs = this.abs();
    var r = TA.rng((this.nightSeed + abs * 7919) >>> 0);
    var n = Math.max(4, Math.min(60, Math.round(this.crowd() * (0.92 + r() * 0.16))));
    var cap = this.cap(), made = 0;
    var res = {
      day: this.day, week: this.week, abs: abs, e: e, n: n, cap: cap, custs: [],
      sold: [0, 0, 0], rev: [0, 0, 0], miss: { pricey: 0, soldout: 0, swamped: 0, rival: 0 },
      takings: 0, repBefore: this.rep, startStock: [this.stock(0), this.stock(1), this.stock(2)],
      prices: this.price.slice(), spent: cost, cashBefore: this.cash + cost, up: Object.assign({}, this.up), unlocked: this.unlocked()
    };
    var lamp = this.up.lamp ? 1 : 0;
    var pHappy = C(0.28 + E.mood + lamp * 0.1 + this.rep / 100 * 0.12, 0.05, 0.85);
    var pGrump = C(0.24 - E.mood * 0.8 - lamp * 0.05, 0.04, 0.6);
    var PR = this.pref(E), ps = PR[0] + PR[1] + PR[2];
    var criticAt = e.type === 'critic' ? Math.floor(n * (0.3 + r() * 0.4)) : -1;
    for (i = 0; i < n; i++) {
      var uM = r(), uP = r() * ps, z = gauss(r), uA = r(), uA2 = r(), side = r() < 0.5 ? 0 : 1, jit = r();
      var mood = uM < pHappy ? 0 : uM < pHappy + pGrump ? 2 : 1;
      var want = uP < PR[0] ? 0 : uP < PR[0] + PR[1] ? 1 : 2;
      var critic = i === criticAt;
      if (critic) { want = Math.min(e.j, this.unlocked() - 1); mood = 1; }
      var mm = [1.12, 1, 0.86][mood] * Math.exp(0.22 * z) * (1 + this.rep / 1000);
      var budget = function (k, rivalOK) {
        var b = DISH[k].fair * 1.25 * mm * E.bud[k];
        if (critic) b = DISH[k].fair * 1.05;
        if (e.type === 'rival' && e.j === k && !rivalOK) b = Math.min(b, e.p);
        return b;
      };
      var c = { side: side, mood: mood, want: want, got: -1, reason: '', critic: critic, t: C((i + 0.25 + jit * 0.5) / n, 0, 1), price: 0 };
      var d = 0;
      if (made >= cap) { c.reason = 'swamped'; d = -0.3; }
      else {
        j = want;
        var ok = this.stock(j) > 0 && this.price[j] <= budget(j);
        if (!ok) {
          var why = this.stock(j) <= 0 ? 'soldout' : (e.type === 'rival' && e.j === j && this.price[j] <= budget(j, true)) ? 'rival' : 'pricey';
          var alt = -1;
          if (!critic && uA < 0.6) {
            var order = uA2 < 0.5 ? [0, 1, 2] : [2, 1, 0];
            for (var q = 0; q < ND; q++) {
              var k2 = order[q];
              if (k2 !== j && this.stock(k2) > 0 && this.price[k2] <= budget(k2) * 0.9) { alt = k2; break; }
            }
          }
          if (alt >= 0) { j = alt; ok = true; c.alt = true; }
          else { c.reason = why; d = why === 'soldout' ? -0.3 : why === 'rival' ? -0.05 : -0.15; }
        }
        if (ok) {
          this.take(j); made++;
          c.got = j; c.price = this.price[j];
          res.sold[j]++; res.rev[j] += c.price; res.takings += c.price;
          d = repDeltaSale(c.price, DISH[j].fair);
        }
      }
      if (c.reason) res.miss[c.reason]++;
      if (critic) {
        c.review = c.got === want ? 'good' : 'bad';
        d += c.review === 'good' ? 8 : -5;
        res.review = c.review;
      }
      this.rep = C(this.rep + d, 0, 100);
      c.rep = this.rep;
      res.custs.push(c);
    }
    /* close up */
    var wage = this.wage();
    this.cash = Math.max(0, this.cash + res.takings - wage);
    this.takings += res.takings;
    this.stats.wages += wage; this.stats.days++;
    this.stats.sold += res.sold[0] + res.sold[1] + res.sold[2];
    this.stats.missed += n - (res.sold[0] + res.sold[1] + res.sold[2]);
    this.stats.served += n;
    this.stats.bestNight = Math.max(this.stats.bestNight, res.takings);
    res.wage = wage;
    res.spoiled = this.old.slice();
    res.spoiledN = this.old[0] + this.old[1] + this.old[2];
    this.stats.spoiled += res.spoiledN;
    this.old = this.fresh.slice(); this.fresh = [0, 0, 0];
    res.carry = this.old.slice();
    this.day++;
    if (this.day > 7) {
      res.rent = rentFor(this.week);
      if (this.cash >= res.rent) { this.cash -= res.rent; this.stats.rent += res.rent; res.rentPaid = true; }
      else res.evicted = true;
      if (this.endless && this.week === SEASON_WEEKS && !res.evicted) {
        res.seasonEnd = true; res.won = this.takings >= GOAL; this.won = res.won;
        if (!res.won) res.final = true;
      }
      if (!this.endless) res.final = true;
      else if (!res.evicted && !res.final) { this.week++; this.day = 1; }
      if (res.final || res.evicted) this.day = 7;
    }
    res.repAfter = this.rep; res.cashAfter = this.cash;
    if (!res.final && !res.evicted) { this.morning(); res.broke = this.broke; }
    res.over = !!(res.final || res.evicted || res.broke);
    void self;
    return res;
  };

  /* ---------- layout ---------- */
  var ROW_Y = 154, ROW_H = 120, ROW_GAP = 6;
  function rowY(j) { return ROW_Y + j * (ROW_H + ROW_GAP); }
  function priceMinus(j) { return { x: 296, y: rowY(j) + 14, w: 50, h: 40 }; }
  function pricePlus(j) { return { x: 414, y: rowY(j) + 14, w: 50, h: 40 }; }
  function buyMinus(j) { return { x: 296, y: rowY(j) + 72, w: 50, h: 40 }; }
  function buyPlus(j) { return { x: 414, y: rowY(j) + 72, w: 50, h: 40 }; }
  var UP_Y = 538, UP_H = 54;
  function upR(i) { return { x: 10 + i * 116, y: UP_Y, w: 108, h: UP_H }; }
  var OPEN_BTN = { x: 10, y: 602, w: 460, h: 62 };
  var NEXT_BTN = { x: 90, y: 566, w: 300, h: 56 };
  function inR(r, x, y, pad) { pad = pad || 0; return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  function fmt(n) { n = Math.round(n); var s = String(Math.abs(n)), o = ''; while (s.length > 3) { o = ',' + s.slice(-3) + o; s = s.slice(0, -3); } return (n < 0 ? '-' : '') + s + o; }
  function money(n) { return (n < 0 ? '-$' : '$') + fmt(Math.abs(n)); }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  var TAGS = [{ t: 'Bargain', c: GRN }, { t: 'Fair', c: CY }, { t: 'Pricey', c: GOLD }, { t: 'Rip-off', c: PINK }];
  var SHIRTS = [VIO, BLU, '#5b6bd6', '#c084fc', '#38bdf8', '#7c3aed', '#e879f9', '#60a5fa'];

  /* ---------- static scenery (seeded once) ---------- */
  var BLD = [], WIN = [], STARS = [];
  (function () {
    var r = TA.rng(4242), x = -10;
    while (x < W + 10) {
      var w = 40 + r() * 50, h = 90 + r() * 130;
      BLD.push({ x: x, w: w, h: h, c: r() < 0.5 ? '#121831' : '#0f1428' });
      for (var wy = 334 - h + 14; wy < 316; wy += 18) for (var wx = x + 8; wx < x + w - 10; wx += 14) if (r() < 0.32) WIN.push({ x: wx, y: wy, c: r() < 0.7 ? GOLD : r() < 0.5 ? CY : PINK, ph: r() * 6 });
      x += w + 2;
    }
    for (var i = 0; i < 40; i++) STARS.push({ x: r() * W, y: r() * 150, s: 0.6 + r() * 1.3, ph: r() * 6 });
  })();

  /* ---------- icons ---------- */
  function dishIcon(ctx, j, x, y, s, col) {
    col = col || DISH[j].col;
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
    ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.fillStyle = rgba(col, 0.22);
    if (j === 0) {
      ctx.beginPath(); ctx.moveTo(-16, -2); ctx.lineTo(16, -2); ctx.arc(0, -2, 16, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, 14); ctx.lineTo(9, 14); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -2); ctx.bezierCurveTo(-8, -8, -4, -4, -2, -9); ctx.moveTo(2, -2); ctx.bezierCurveTo(4, -9, 8, -4, 10, -10); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.55);
      ctx.beginPath(); ctx.moveTo(-5, -12); ctx.quadraticCurveTo(-8, -16, -4, -19); ctx.moveTo(5, -12); ctx.quadraticCurveTo(2, -16, 6, -20); ctx.stroke();
    } else if (j === 1) {
      ctx.beginPath(); ctx.moveTo(-17, 17); ctx.lineTo(17, -17); ctx.strokeStyle = '#d9c7a1'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 2.6;
      [[-7, 7], [0, 0], [7, -7]].forEach(function (p, i) {
        ctx.beginPath(); ctx.arc(p[0], p[1], i === 1 ? 6 : 5.5, 0, 6.2832); ctx.fill(); ctx.stroke();
      });
    } else {
      [-8, 8].forEach(function (dx, i) {
        ctx.save(); ctx.translate(dx, i ? 3 : -1);
        ctx.beginPath(); ctx.moveTo(-10, 4); ctx.quadraticCurveTo(-10, -10, 0, -10); ctx.quadraticCurveTo(10, -10, 10, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(-3, -5); ctx.moveTo(0, -10); ctx.lineTo(0, -6); ctx.moveTo(4, -9); ctx.lineTo(3, -5); ctx.stroke();
        ctx.restore();
      });
    }
    ctx.restore();
  }
  function evIcon(ctx, type, x, y, s, t) {
    var col = EVT[type].col;
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
    ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.fillStyle = rgba(col, 0.25);
    t = t || 0;
    if (type === 'clear') {
      ctx.beginPath(); ctx.arc(0, 0, 13, 0.6, 5.7); ctx.arc(6, -4, 10, 5.0, 1.0, true); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(12, -12, 1.8, 0, 6.28); ctx.fill();
    } else if (type === 'rain') {
      ctx.beginPath(); ctx.arc(-6, -2, 8, 1.6, 4.7); ctx.arc(2, -8, 9, 3.5, 6.0); ctx.arc(10, -1, 7, 4.6, 1.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (var i = 0; i < 3; i++) { var o = ((t * 30 + i * 6) % 10); ctx.beginPath(); ctx.moveTo(-7 + i * 7, 10 + o * 0.5); ctx.lineTo(-9 + i * 7, 15 + o * 0.5); ctx.stroke(); }
    } else if (type === 'cold') {
      for (var a = 0; a < 3; a++) { ctx.save(); ctx.rotate(a * Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, 15); ctx.moveTo(-5, -11); ctx.lineTo(0, -7); ctx.lineTo(5, -11); ctx.moveTo(-5, 11); ctx.lineTo(0, 7); ctx.lineTo(5, 11); ctx.stroke(); ctx.restore(); }
    } else if (type === 'warm') {
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, 6.28); ctx.fill(); ctx.stroke();
      for (var b = 0; b < 8; b++) { ctx.save(); ctx.rotate(b * Math.PI / 4 + t * 0.5); ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, -16); ctx.stroke(); ctx.restore(); }
    } else if (type === 'festival') {
      ctx.save(); ctx.rotate(Math.sin(t * 2) * 0.12);
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(0, -12); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 12, 0, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, -9); ctx.lineTo(7, -9); ctx.moveTo(-7, 9); ctx.lineTo(7, 9); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 17); ctx.stroke(); ctx.restore();
    } else if (type === 'rival') {
      ctx.beginPath(); ctx.moveTo(-15, -6); ctx.lineTo(15, -6); ctx.lineTo(12, 8); ctx.lineTo(-12, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-15, -6); ctx.lineTo(-11, -15); ctx.lineTo(11, -15); ctx.lineTo(15, -6); ctx.stroke();
      ctx.beginPath(); ctx.arc(-8, 13, 3, 0, 6.28); ctx.arc(8, 13, 3, 0, 6.28); ctx.stroke();
    } else if (type === 'glut') {
      ctx.beginPath(); ctx.rect(-14, -8, 28, 20); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, -1); ctx.lineTo(14, -1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(0, -10); ctx.moveTo(-4, -14); ctx.lineTo(0, -10); ctx.lineTo(4, -14); ctx.stroke();
    } else if (type === 'critic') {
      ctx.beginPath();
      for (var k = 0; k < 10; k++) { var rr = k % 2 ? 6 : 15, an = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  function lockIcon(ctx, x, y, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 4, 4.5, Math.PI, 0); ctx.stroke();
    TA.rrect(ctx, x - 6.5, y - 4, 13, 10, 2.5); ctx.fill();
    ctx.restore();
  }
  function coinIcon(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = GOLD; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#a77b1d'; ctx.stroke();
    TA.text(ctx, '$', x, y + 0.5, r * 1.25, '#6b4a00', 'center', '900');
  }
  function stars(ctx, x, y, rep, s) {
    var v = rep / 20;
    for (var i = 0; i < 5; i++) {
      var cx = x + i * s * 2.2, f = C(v - i, 0, 1);
      ctx.beginPath();
      for (var k = 0; k < 10; k++) { var rr = k % 2 ? s * 0.45 : s, an = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(cx + Math.cos(an) * rr, y + Math.sin(an) * rr); }
      ctx.closePath();
      ctx.fillStyle = 'rgba(40,46,80,0.9)'; ctx.fill();
      if (f > 0) { ctx.save(); ctx.clip(); ctx.fillStyle = GOLD; ctx.fillRect(cx - s, y - s, s * 2 * f, s * 2); ctx.restore(); }
    }
  }
  function button(ctx, r, label, sub, col, on, press, size) {
    var sc = press ? 0.94 : 1;
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc);
    TA.rrect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 11);
    ctx.fillStyle = on ? rgba(col, press ? 0.34 : 0.15) : 'rgba(30,34,56,0.7)'; ctx.fill();
    ctx.lineWidth = on ? 2 : 1.2; ctx.strokeStyle = on ? col : 'rgba(125,135,178,0.35)'; ctx.stroke();
    if (sub) {
      TA.text(ctx, label, 0, -8, size || 15, on ? '#fff' : DIM, 'center', '800');
      TA.text(ctx, sub, 0, 11, 12, on ? col : DIM, 'center', '700');
    } else TA.text(ctx, label, 0, 1, size || 22, on ? '#fff' : DIM, 'center', '900');
    ctx.restore();
  }

  /* ---------- run state ---------- */
  var S = null;
  function newRun(g) {
    var st = new Stall(seedOf(g.rng), g.mode !== 'daily');
    S = {
      st: st, phase: 'morning', at: 0, sel: 0, press: null, rep: null, res: null,
      banner: '', bannerSub: '', bannerT: 0, bannerCol: GOLD, cashFx: 0, repFx: 0, pulse: [0, 0, 0], hint: '', hintT: 0,
      ents: [], evT: 0, D: 10, speed: 1, unlockFx: 0, showStock: [0, 0, 0], showTake: 0, showRep: st.rep, made: 0, sumT: 0, rain: [], tut: true, ended: false
    };
    sync(g);
    dayBanner();
  }
  function dayBanner() {
    var st = S.st, e = st.ev(), a = st.abs();
    S.banner = 'DAY ' + st.day + ' · ' + DAYN[st.day - 1].toUpperCase() + (st.endless ? '  ·  WEEK ' + st.week : '');
    S.bannerSub = EVT[e.type].name; S.bannerCol = EVT[e.type].col; S.bannerT = S.bannerMax = 1.6;
    if (st.endless && a === 2) { S.banner = 'NEW DISH: SKEWERS'; S.bannerSub = 'Day 2 · ' + EVT[e.type].name; S.bannerCol = PINK; S.bannerT = S.bannerMax = 2.2; S.unlockFx = 1; }
    if (st.endless && a === 3) { S.banner = 'DUMPLINGS + UPGRADES'; S.bannerSub = 'Day 3 · the full menu is open'; S.bannerCol = CY; S.bannerT = S.bannerMax = 2.2; S.unlockFx = 2; }
  }
  function hint(msg) { S.hint = msg; S.hintT = 1.8; }
  function sync(g) {
    var st = S.st;
    g.setScore(st.takings);
    g.stat('day', st.endless ? 'W' + st.week + ' ' + DAYN[st.day - 1] : DAYN[st.day - 1] + ' ' + st.day + '/7');
    g.stat('cash', money(st.cash));
  }

  /* ---------- morning actions ---------- */
  function lockedHint(g, j) {
    hint(DISH[j].name + (j === 1 ? ' open tomorrow' : ' open on day 3') + '. Sell noodles first.');
    g.sfx('miss');
  }
  function doPrice(g, j, dir, quiet) {
    var st = S.st;
    if (j >= st.unlocked()) { if (!quiet) lockedHint(g, j); return false; }
    if (st.setPrice(j, st.price[j] + dir)) {
      S.sel = j; S.pulse[j] = 1;
      if (!quiet) g.sfx('click'); else TA.tone({ f: 700 + st.price[j] * 12, d: 0.025, type: 'square', v: 0.05 });
      return true;
    }
    if (!quiet) { g.sfx('miss'); hint(dir > 0 ? 'Highest price is $' + DISH[j].fair * MAX_PRICE_K : 'Lowest price is $1'); }
    return false;
  }
  function doPack(g, j, dir, quiet) {
    var st = S.st;
    if (j >= st.unlocked()) { if (!quiet) lockedHint(g, j); return false; }
    if (st.addPack(j, dir)) {
      S.sel = j; S.pulse[j] = 1; S.cashFx = -1;
      if (dir > 0) { g.sfx('coin', st.order[j]); g.fx.burst(buyPlus(j).x + 25, buyPlus(j).y + 20, DISH[j].col, 6, 120, 2.2, 0.35); }
      else g.sfx('click');
      return true;
    }
    if (!quiet) { g.sfx('miss'); hint(dir > 0 ? 'Not enough cash for another pack' : 'Nothing ordered to take back'); }
    return false;
  }
  function doUp(g, i) {
    var st = S.st, u = UPS[i], r = upR(i);
    if (st.up[u.id]) { hint(u.name + ' is already yours'); g.sfx('blip'); return false; }
    if (!st.upsOpen()) { hint('Upgrades open on day 3'); g.sfx('miss'); return false; }
    if (!st.buyUp(i)) { hint(st.left() >= u.cost ? 'Buy some ingredients first, or you will have nothing to sell' : u.name + ' costs $' + u.cost + ' (you have ' + money(st.left()) + ' after the order)'); g.sfx('miss'); return false; }
    g.sfx('power'); g.fx.burst(r.x + r.w / 2, r.y + r.h / 2, GOLD, 22, 220, 3, 0.6); g.fx.ring(r.x + r.w / 2, r.y + r.h / 2, GOLD, 70, 0.4);
    g.fx.text(r.x + r.w / 2, r.y - 8, u.name + '!', GOLD, 18); g.fx.flash(GOLD, 0.12);
    S.cashFx = -1; sync(g);
    return true;
  }
  function doOpen(g) {
    var st = S.st;
    if (st.stockAll() + st.order[0] + st.order[1] + st.order[2] === 0) { hint('Buy some packs first: tap + under a dish'); g.sfx('miss'); return false; }
    var res = st.open();
    if (!res) return false;
    S.tut = false;
    startEvening(g, res);
    return true;
  }

  /* ---------- evening ---------- */
  function startEvening(g, res) {
    S.phase = 'evening'; S.res = res; S.evT = 0; S.speed = 1;
    S.D = C(res.n * 0.24, 5, 10);
    var r = TA.rng(res.abs * 131 + 7);
    S.ents = res.custs.map(function (c, i) {
      return {
        c: c, spawn: c.t * S.D, x: c.side ? W + 30 : -30, y: 520 + Math.round(r() * 14) - 7, spot: 172 + (i % 5) * 34,
        st: 'wait', tm: 0, dir: c.side ? -1 : 1, shirt: SHIRTS[Math.floor(r() * SHIRTS.length)], ph: r() * 6, h: 0.9 + r() * 0.2
      };
    });
    S.showStock = res.startStock.slice(); S.showTake = 0; S.showRep = res.repBefore; S.made = 0;
    S.rain = [];
    g.sfx('whoosh');
    g.fx.flash(VIO, 0.12);
  }
  function resolve(g, en) {
    var c = en.c, x = en.x, y = en.y - 80;
    if (c.got >= 0) {
      S.showStock[c.got]--; S.showTake += c.price; S.made++;
      g.fx.text(x, y, '+$' + c.price, GOLD, 20);
      g.fx.burst(x, y + 20, GOLD, 7, 140, 2.2, 0.4);
      g.sfx('coin', Math.min(12, Math.floor(S.made / 3)));
      g.setScore(S.st.takings - S.res.takings + S.showTake);
    } else {
      var lab = { pricey: 'Too pricey', soldout: 'Sold out!', swamped: 'Too busy', rival: 'Went to rival' }[c.reason];
      g.fx.text(x, y, lab, c.reason === 'soldout' ? GOLD : c.reason === 'swamped' ? CY : PINK, 15);
      TA.tone({ f: 200, f2: 130, d: 0.1, type: 'triangle', v: 0.1 });
    }
    if (c.critic) {
      if (c.review === 'good') { g.fx.text(x, y - 26, 'Rave review! +8 rep', VIO, 18); g.sfx('win'); g.fx.burst(x, y, VIO, 26, 260, 3, 0.7); g.fx.flash(VIO, 0.15); }
      else { g.fx.text(x, y - 26, 'Bad review -5 rep', PINK, 18); g.sfx('hurt'); g.fx.shake(6, 0.25); }
    }
    S.showRep = c.rep;
  }
  function updateEvening(g, dt) {
    var sdt = dt * S.speed, all = true;
    S.evT += sdt;
    for (var i = 0; i < S.ents.length; i++) {
      var en = S.ents[i];
      if (en.st === 'gone') continue;
      all = false;
      en.ph += sdt * 9;
      if (en.st === 'wait') { if (S.evT >= en.spawn) en.st = 'in'; }
      else if (en.st === 'in') {
        var dx = en.spot - en.x, step = 270 * sdt;
        if (Math.abs(dx) <= step) { en.x = en.spot; en.st = 'order'; en.tm = 0; }
        else en.x += Math.sign(dx) * step;
      } else if (en.st === 'order') { en.tm += sdt; if (en.tm > 0.42) { en.st = 'react'; en.tm = 0; resolve(g, en); } }
      else if (en.st === 'react') { en.tm += sdt; if (en.tm > 0.42) en.st = 'out'; }
      else if (en.st === 'out') { en.x += en.dir * 270 * sdt; if (en.x < -40 || en.x > W + 40) en.st = 'gone'; }
    }
    var e = S.res.e;
    if (e.type === 'rain' || e.type === 'cold') {
      var nr = e.type === 'rain' ? 3 : 1;
      for (var k = 0; k < nr; k++) if (S.rain.length < 140) S.rain.push({ x: Math.random() * (W + 80) - 40, y: -10, v: e.type === 'rain' ? 520 + Math.random() * 180 : 40 + Math.random() * 30, w: e.type === 'cold' ? Math.random() * 6 : 0 });
    }
    for (k = S.rain.length - 1; k >= 0; k--) {
      var d = S.rain[k]; d.y += d.v * sdt; d.x += (e.type === 'rain' ? -60 : Math.sin(d.y * 0.03 + d.w) * 20) * sdt;
      var floor = S.res.up.awning && e.type === 'rain' && d.x > 96 && d.x < 384 ? 214 : 560;
      if (d.y > floor) { if (floor < 300 && Math.random() < 0.15) g.fx.spray(d.x, floor, rgba(BLU, 0.7), 1, -Math.PI / 2, 1.5, 60, 300); S.rain.splice(k, 1); }
    }
    if (e.type === 'festival' && Math.random() < 0.25 * S.speed) g.fx.spray(Math.random() * W, -5, [GOLD, PINK, CY, GRN][Math.floor(Math.random() * 4)], 1, Math.PI / 2, 0.8, 90, 40);
    if (Math.random() < 0.3) g.fx.spray(240 + (Math.random() - 0.5) * 60, 330, 'rgba(255,255,255,0.25)', 1, -Math.PI / 2, 0.6, 40, -10);
    if (all && S.evT > S.D) { S.phase = 'summary'; S.sumT = 0; S.rain = []; finishNight(g); }
  }
  function finishNight(g) {
    var res = S.res;
    sync(g);
    if (res.takings > 0) g.sfx('combo', 6);
    if (res.rent) {
      if (res.rentPaid) { g.sfx('coin', 8); }
      else { g.sfx('hurt'); g.fx.shake(10, 0.4); g.fx.flash(PINK, 0.25); }
    }
    if (res.repAfter > res.repBefore + 2) S.repFx = 1;
    if (res.seasonEnd && res.won) { g.sfx('win'); g.fx.flash(GOLD, 0.2); g.fx.burst(W / 2, 200, GOLD, 40, 300, 3.5, 0.9); g.fx.burst(W / 2, 200, PINK, 24, 240, 3, 0.8); }
    else if (res.seasonEnd) g.sfx('lose');
  }
  function nextDay(g) {
    var res = S.res;
    if (res.over) { endRun(g); return; }
    S.phase = 'morning'; S.res = null; S.at = 0;
    sync(g); dayBanner(); g.sfx('select');
    if (res.rent) {
      var enc = S.st.week > SEASON_WEEKS;
      S.banner = enc ? 'ENCORE WEEK ' + (S.st.week - SEASON_WEEKS) : 'WEEK ' + S.st.week + ' OF ' + SEASON_WEEKS;
      S.bannerSub = 'Rent this week: $' + S.st.rentDue() + (enc ? ' · it climbs fast now' : ''); S.bannerCol = enc ? PINK : GOLD; S.bannerT = S.bannerMax = 2.2;
    }
  }
  function endRun(g) {
    if (S.ended) return;
    S.ended = true;
    var st = S.st, res = S.res, title, msg;
    if (res.evicted && st.won) { title = 'Encore over'; msg = 'Season won, then ' + (res.week - SEASON_WEEKS - 1) + ' Encore week' + (res.week - SEASON_WEEKS - 1 === 1 ? '' : 's') + '. Encore rent of $' + fmt(res.rent) + ' was too much for ' + money(res.cashAfter) + '.'; }
    else if (res.evicted) { title = 'Evicted!'; msg = 'Rent for week ' + res.week + ' was $' + res.rent + ' and you had ' + money(res.cashAfter) + '.'; }
    else if (res.broke) { title = 'Out of cash'; msg = 'No stock left and no money for a pack.'; }
    else if (res.seasonEnd) { title = 'Season over'; msg = 'You took ' + money(st.takings) + ' of the ' + money(GOAL) + ' goal. Stock more of what the crowd wants and keep prices fair.'; }
    else { title = 'Week done!'; msg = 'Rent paid. You ended the week with ' + money(st.cash) + ' and ' + Math.round(st.rep) + ' reputation.'; }
    var profit = st.cash + st.stats.upgrades - START_CASH;
    g.over({
      title: title, message: msg, delay: 500,
      stats: [['Days', st.stats.days], ['Season', st.endless ? (st.won ? 'Won' : 'Goal ' + Math.round(Math.min(1, st.takings / GOAL) * 100) + '%') : 'One week'], ['Dishes sold', st.stats.sold], ['Best night', '$' + st.stats.bestNight], ['Profit', money(profit)], ['Reputation', Math.round(st.rep)]]
    });
  }

  /* ---------- update ---------- */
  function animate(g, dt) {
    S.at += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.hintT > 0) S.hintT -= dt;
    for (var j = 0; j < ND; j++) if (S.pulse[j] > 0) S.pulse[j] = Math.max(0, S.pulse[j] - dt * 4);
    if (S.cashFx < 0) S.cashFx = Math.min(0, S.cashFx + dt * 2.5); else if (S.cashFx > 0) S.cashFx = Math.max(0, S.cashFx - dt * 2.5);
    if (S.repFx > 0) S.repFx = Math.max(0, S.repFx - dt * 1.5);
  }
  function update(g, dt) {
    animate(g, dt);
    if (S.phase === 'evening') updateEvening(g, dt);
    else if (S.phase === 'summary') S.sumT += dt;
    else if (S.phase === 'morning') {
      g.stat('cash', money(S.st.left()));
      if (S.rep && g.ptr.down) {
        S.rep.t += dt;
        if (S.rep.t > 0.4) {
          S.rep.n += dt;
          while (S.rep.n > 0.09) {
            S.rep.n -= 0.09;
            var ok = S.rep.kind === 'price' ? doPrice(g, S.rep.j, S.rep.d, true) : doPack(g, S.rep.j, S.rep.d, true);
            if (!ok) { S.rep = null; break; }
          }
        }
      } else S.rep = null;
    }
  }

  /* ---------- drawing ---------- */
  function drawBg(ctx) {
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0c0f22'); gr.addColorStop(1, BG0);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  function drawTopBar(g, ctx) {
    var st = S.st, res = S.res, left = S.phase === 'morning' ? st.left() : S.phase === 'evening' ? res.cashBefore - res.spent + S.showTake : res.cashAfter;
    var day = res ? res.day : st.day, week = res ? res.week : st.week;
    TA.rrect(ctx, 8, 8, W - 16, 46, 12); ctx.fillStyle = 'rgba(17,21,34,0.92)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.stroke();
    TA.text(ctx, 'DAY ' + day, 22, 24, 18, '#fff', 'left', '900');
    TA.text(ctx, DAYN[day - 1] + (st.endless ? (week > SEASON_WEEKS ? ' · encore ' + (week - SEASON_WEEKS) : ' · week ' + week + '/' + SEASON_WEEKS) : ' · today\'s week'), 22, 43, 12.5, DIM, 'left', '700');
    var cs = 1 + Math.abs(S.cashFx) * 0.18;
    ctx.save(); ctx.translate(226, 31); ctx.scale(cs, cs);
    coinIcon(ctx, -14, 0, 10);
    TA.text(ctx, money(left), 2, 1, 22, S.cashFx < -0.05 ? PINK : left < 0 ? PINK : GOLD, 'left', '900');
    ctx.restore();
    var rx = W - 116;
    stars(ctx, rx, 25, S.phase === 'evening' ? S.showRep : st.rep, 8);
    TA.text(ctx, 'REP ' + Math.round(S.phase === 'evening' ? S.showRep : st.rep), rx + 44, 44, 12.5, S.repFx > 0 ? GOLD : DIM, 'center', '800');
  }
  function drawMorning(g, ctx) {
    var st = S.st, e = st.ev(), E = EVT[e.type], t = S.at, j;
    drawBg(ctx);
    /* faint stall skyline at the top for flavour */
    ctx.save(); ctx.globalAlpha = 0.35;
    for (var b = 0; b < BLD.length; b++) { var B = BLD[b]; ctx.fillStyle = B.c; ctx.fillRect(B.x, 150 - B.h * 0.45, B.w, B.h * 0.45); }
    ctx.restore();
    drawTopBar(g, ctx);
    /* rent strip */
    var daysLeft = 7 - st.day, rent = st.rentDue();
    var rentTxt = daysLeft === 0 ? 'Rent $' + fmt(rent) + ' due TONIGHT' : 'Rent $' + fmt(rent) + ' due Sun (' + daysLeft + (daysLeft === 1 ? ' day)' : ' days)');
    var warn = daysLeft === 0 && st.left() < rent;
    TA.text(ctx, rentTxt, 16, 68, 13, daysLeft === 0 ? (warn ? PINK : GOLD) : DIM, 'left', '800');
    if (st.endless && st.week <= SEASON_WEEKS) {
      var gk = C(st.takings / GOAL, 0, 1), gx = W - 136;
      TA.text(ctx, 'Goal ' + money(st.takings) + '/' + money(GOAL), W - 16, 64, 12.5, gk >= 1 ? GRN : TXT, 'right', '800');
      TA.rrect(ctx, gx, 72, 120, 4, 2); ctx.fillStyle = 'rgba(40,46,80,0.9)'; ctx.fill();
      if (gk > 0.01) { TA.rrect(ctx, gx, 72, 120 * gk, 4, 2); ctx.fillStyle = gk >= 1 ? GRN : GOLD; ctx.fill(); }
    } else if (st.endless) TA.text(ctx, 'Encore: bank all you can', W - 16, 68, 12.5, PINK, 'right', '800');
    else TA.text(ctx, 'One week · same for all today', W - 16, 68, 12.5, DIM, 'right', '700');
    /* event card */
    TA.rrect(ctx, 10, 80, W - 20, 66, 12); ctx.fillStyle = rgba(E.col, 0.08); ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(E.col, 0.6); ctx.stroke();
    TA.glow(ctx, 40, 113, 30, E.col, 0.35);
    evIcon(ctx, e.type, 40, 113, 20, t);
    TA.text(ctx, 'TONIGHT · ~' + Math.round(st.crowd()) + ' PEOPLE · COOK ' + st.cap(), 72, 95, 11, DIM, 'left', '800');
    TA.text(ctx, E.name, 72, 114, 19, E.col, 'left', '900');
    TA.text(ctx, evDesc(e, st), 72, 134, 13, TXT, 'left', '600');
    var e2 = st.ev(1);
    if (!(st.day === 7 && !st.endless)) {
      ctx.save(); ctx.globalAlpha = 0.85; evIcon(ctx, e2.type, W - 34, 112, 10, t); ctx.restore();
      TA.text(ctx, 'NEXT: ' + EVT[e2.type].name, W - 48, 113, 12, EVT[e2.type].col, 'right', '800');
    }
    /* dish rows */
    var wants = st.wants();
    for (j = 0; j < ND; j++) drawRow(g, ctx, j, wants[j], e);
    /* upgrades */
    if (!st.upsOpen()) {
      TA.rrect(ctx, 10, UP_Y, W - 20, UP_H, 11); ctx.fillStyle = 'rgba(17,21,34,0.7)'; ctx.fill();
      ctx.setLineDash([5, 5]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(125,135,178,0.35)'; ctx.stroke(); ctx.setLineDash([]);
      lockIcon(ctx, W / 2 - 98, UP_Y + UP_H / 2 + 1, DIM);
      TA.text(ctx, 'Upgrades open on day 3', W / 2 + 10, UP_Y + UP_H / 2 + 1, 14, DIM, 'center', '800');
    } else for (var i = 0; i < UPS.length; i++) {
      var u = UPS[i], own = st.up[u.id], can = st.canUp(i);
      var r = upR(i), pr = S.press && S.press.kind === 'up' && S.press.i === i;
      if (own) {
        TA.rrect(ctx, r.x, r.y, r.w, r.h, 11); ctx.fillStyle = rgba(GRN, 0.1); ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = rgba(GRN, 0.55); ctx.stroke();
        TA.text(ctx, '✓ ' + u.name, r.x + r.w / 2, r.y + 19, 14, GRN, 'center', '800');
        TA.text(ctx, u.sub, r.x + r.w / 2, r.y + 38, 12, rgba(GRN, 0.8), 'center', '700');
      } else button(ctx, r, u.name, '$' + u.cost + ' · ' + u.sub, can ? VIO : VIO, can, pr, 14);
    }
    /* open */
    var oc = st.orderCost(), left = st.left();
    var guide = st.endless && st.abs() === 1 && S.tut;
    var pulse = S.tut && st.orderCost() > 0 ? (Math.sin(t * 5) + 1) * 0.5 : 0;
    var opr = S.press && S.press.kind === 'open';
    var ok = st.stockAll() + st.order[0] + st.order[1] + st.order[2] > 0;
    ctx.save();
    if (ok) TA.glow(ctx, W / 2, OPEN_BTN.y + OPEN_BTN.h / 2, 120 + pulse * 20, GRN, 0.18 + pulse * 0.12);
    ctx.restore();
    button(ctx, OPEN_BTN, 'OPEN STALL  ▶', 'Order ' + money(oc) + '  ·  cash left ' + money(left), GRN, ok, opr, 20);
    /* tip */
    var tip = S.hintT > 0 ? S.hint : guide ? (st.orderCost() > 0 ? 'Step 2: open the stall and watch the crowd.' : 'Step 1: tap the gold + to buy noodle packs.') : S.tut ? 'Tap + to buy packs of 4. Set each price, then open the stall.' : (st.day === 7 ? 'Keep enough cash for the rent tonight.' : 'Leftovers keep one more day, then spoil.');
    ctx.save(); ctx.globalAlpha = S.hintT > 0 ? C(S.hintT / 0.3, 0, 1) : 0.9;
    /* on a first run the kit's coach tip sits on this line for a few seconds */
    if (!g.coachUp) TA.text(ctx, tip, W / 2, 688, 14, S.hintT > 0 || guide ? GOLD : DIM, 'center', '800');
    ctx.restore();
    /* day 1 guide: a bouncing arrow on the next thing to press */
    if (guide && g.state() === 'play' && S.bannerT <= 0) {
      var target = st.orderCost() > 0 ? { x: W / 2, y: OPEN_BTN.y - 6 } : { x: buyPlus(0).x + 25, y: buyPlus(0).y - 4 };
      var bob = Math.sin(t * 6) * 4;
      ctx.save(); ctx.fillStyle = GOLD; ctx.shadowColor = GOLD; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(target.x, target.y + bob); ctx.lineTo(target.x - 9, target.y - 13 + bob); ctx.lineTo(target.x + 9, target.y - 13 + bob); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  function drawRow(g, ctx, j, want, e) {
    var st = S.st, y = rowY(j), D = DISH[j], sel = S.sel === j;
    var p = S.pulse[j];
    if (j >= st.unlocked()) {
      /* a dish that is not on the menu yet */
      TA.rrect(ctx, 10, y, W - 20, ROW_H, 14); ctx.fillStyle = 'rgba(17,21,34,0.6)'; ctx.fill();
      ctx.setLineDash([6, 6]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(125,135,178,0.3)'; ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.globalAlpha = 0.35; dishIcon(ctx, j, 40, y + 40, 18); ctx.restore();
      TA.text(ctx, D.name, 70, y + 32, 19, 'rgba(232,236,255,0.45)', 'left', '900');
      lockIcon(ctx, 77, y + 58, DIM);
      TA.text(ctx, 'On the menu ' + (j === 1 ? 'tomorrow' : 'on day 3'), 92, y + 58, 14, DIM, 'left', '800');
      TA.text(ctx, 'Learn the stall with one dish first', 70, y + 82, 13, 'rgba(125,135,178,0.8)', 'left', '700');
      return;
    }
    if (S.unlockFx && S.unlockFx === j && S.bannerT > 0) TA.glow(ctx, W / 2, y + ROW_H / 2, 200, D.col, 0.12 + 0.1 * Math.sin(S.at * 8));
    TA.rrect(ctx, 10, y, W - 20, ROW_H, 14);
    ctx.fillStyle = sel ? 'rgba(28,33,58,0.96)' : 'rgba(17,21,34,0.92)'; ctx.fill();
    ctx.lineWidth = sel ? 2 : 1.2; ctx.strokeStyle = sel ? rgba(D.col, 0.8) : 'rgba(125,135,178,0.22)'; ctx.stroke();
    TA.glow(ctx, 40, y + 34, 28 + p * 8, D.col, 0.25 + p * 0.2);
    dishIcon(ctx, j, 40, y + 34, 18);
    TA.text(ctx, D.name, 70, y + 25, 19, '#fff', 'left', '900');
    var hot = EVT[e.type].pref[j] > 1.2, coldp = EVT[e.type].pref[j] < 0.85;
    TA.text(ctx, 'fair $' + D.fair + ' · ~' + Math.round(want) + ' want it' + (hot ? ' ▲' : coldp ? ' ▼' : ''), 70, y + 47, 13.5, hot ? GRN : coldp ? DIM : '#b9c1e6', 'left', '700');
    /* stock */
    var s = st.stock(j), o = st.old[j], ord = st.order[j] * PACK;
    var sx = 22;
    TA.text(ctx, 'Stock ' + s, sx, y + 76, 15, s > 0 ? TXT : DIM, 'left', '800');
    ctx.font = '800 15px ' + FONT;
    var wx = sx + ctx.measureText('Stock ' + s).width + 6;
    if (ord > 0) { TA.text(ctx, '+' + ord, wx, y + 76, 15, GRN, 'left', '900'); ctx.font = '900 15px ' + FONT; wx += ctx.measureText('+' + ord).width + 6; }
    if (o > 0) TA.text(ctx, '(' + o + ' spoil)', wx, y + 76, 12.5, PINK, 'left', '700');
    var pc = st.packCost[j], glut = e.type === 'glut' && e.j === j;
    TA.text(ctx, '4 for $' + pc + (glut ? ' (cheap!)' : '') + (st.order[j] ? ' → $' + pc * st.order[j] : ''), sx, y + 99, 13.5, glut ? GRN : DIM, 'left', '700');
    /* price control */
    var pm = S.press && S.press.j === j;
    button(ctx, priceMinus(j), '−', '', CY, st.price[j] > 1, pm && S.press.kind === 'pm');
    button(ctx, pricePlus(j), '+', '', CY, st.price[j] < D.fair * MAX_PRICE_K, pm && S.press.kind === 'pp');
    var tag = TAGS[st.priceTag(j)];
    var psc = 1 + p * 0.12;
    ctx.save(); ctx.translate(380, y + 30); ctx.scale(psc, psc);
    TA.text(ctx, '$' + st.price[j], 0, 0, 24, '#fff', 'center', '900');
    ctx.restore();
    var tagTxt = tag.t;
    if (e.type === 'rival' && e.j === j) tagTxt = st.price[j] <= e.p ? 'Beats rival' : 'Rival $' + e.p;
    var tcol = e.type === 'rival' && e.j === j ? (st.price[j] <= e.p ? GRN : PINK) : tag.c;
    TA.text(ctx, 'PRICE', 380, y + 9, 11, DIM, 'center', '800');
    TA.text(ctx, tagTxt, 380, y + 51, 12.5, tcol, 'center', '800');
    /* buy control */
    var can = st.left() >= pc;
    if (S.tut && st.orderCost() === 0 && st.stockAll() === 0) TA.glow(ctx, buyPlus(j).x + 25, buyPlus(j).y + 20, 34 + Math.sin(S.at * 5 + j) * 6, GOLD, 0.35);
    button(ctx, buyMinus(j), '−', '', GOLD, st.order[j] > 0, pm && S.press.kind === 'bm');
    button(ctx, buyPlus(j), '+', '', GOLD, can, pm && S.press.kind === 'bp');
    TA.text(ctx, String(st.order[j]), 380, y + 88, 22, st.order[j] ? GOLD : DIM, 'center', '900');
    TA.text(ctx, st.order[j] === 1 ? 'PACK' : 'PACKS', 380, y + 108, 11, DIM, 'center', '800');
  }

  /* --- the street at night --- */
  function drawStreet(g, ctx, res, t) {
    var e = res.e, up = res.up, i;
    var gr = ctx.createLinearGradient(0, 0, 0, 340);
    gr.addColorStop(0, e.type === 'rain' ? '#0a0d1c' : '#0d0f2a'); gr.addColorStop(1, '#161a38');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 340);
    if (e.type !== 'rain') {
      for (i = 0; i < STARS.length; i++) { var s = STARS[i]; ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + s.ph); ctx.fillStyle = '#cfd6ff'; ctx.fillRect(s.x, s.y, s.s, s.s); }
      ctx.globalAlpha = 1;
      TA.glow(ctx, 70, 124, 60, '#cfd6ff', 0.22);
      ctx.beginPath(); ctx.arc(70, 124, 17, 0, 6.2832); ctx.fillStyle = '#e8ecff'; ctx.fill();
      ctx.beginPath(); ctx.arc(78, 118, 15, 0, 6.2832); ctx.fillStyle = '#121633'; ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(77,141,255,0.08)';
      for (i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(60 + i * 120 + Math.sin(t * 0.3 + i) * 10, 60 + (i % 2) * 20, 90, 26, 0, 0, 6.28); ctx.fill(); }
    }
    for (i = 0; i < BLD.length; i++) { var B = BLD[i]; ctx.fillStyle = B.c; ctx.fillRect(B.x, 334 - B.h, B.w, B.h); }
    for (i = 0; i < WIN.length; i++) { var wn = WIN[i]; ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 0.7 + wn.ph); ctx.fillStyle = wn.c; ctx.fillRect(wn.x, wn.y, 6, 8); }
    ctx.globalAlpha = 1;
    /* ground */
    var g2 = ctx.createLinearGradient(0, 334, 0, H);
    g2.addColorStop(0, '#141836'); g2.addColorStop(1, '#090b16');
    ctx.fillStyle = g2; ctx.fillRect(0, 334, W, H - 334);
    ctx.strokeStyle = 'rgba(139,92,246,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 334); ctx.lineTo(W, 334); ctx.stroke();
    ctx.strokeStyle = 'rgba(125,135,178,0.12)'; ctx.lineWidth = 1;
    for (i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(i * 60 - 30, 540); ctx.lineTo(i * 60 - 50, 600); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 540); ctx.lineTo(W, 540); ctx.stroke();
    if (e.type === 'rain') { ctx.fillStyle = 'rgba(77,141,255,0.07)'; for (i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(40 + i * 85, 560 + (i % 3) * 18, 34, 5, 0, 0, 6.28); ctx.fill(); } }
    /* string lights */
    var bulbs = e.type === 'festival' ? 16 : 11;
    ctx.strokeStyle = 'rgba(200,200,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 150); ctx.quadraticCurveTo(W / 2, 200, W, 150); ctx.stroke();
    for (i = 0; i <= bulbs; i++) {
      var k = i / bulbs, bx = k * W, by = (1 - k) * (1 - k) * 150 + 2 * (1 - k) * k * 200 + k * k * 150;
      var col = [GOLD, PINK, CY, GRN, VIO][i % 5], on = 0.55 + 0.45 * Math.sin(t * 3 + i);
      TA.glow(ctx, bx, by + 4, 12, col, 0.35 * on);
      ctx.beginPath(); ctx.arc(bx, by + 4, 3, 0, 6.28); ctx.fillStyle = col; ctx.fill();
      if (e.type === 'festival' && i % 3 === 1) { ctx.save(); ctx.translate(bx, by + 18); ctx.rotate(Math.sin(t * 2 + i) * 0.15); ctx.fillStyle = rgba(i % 2 ? PINK : GOLD, 0.75); ctx.beginPath(); ctx.ellipse(0, 0, 8, 10, 0, 0, 6.28); ctx.fill(); ctx.restore(); }
    }
    /* rival cart */
    if (e.type === 'rival') {
      ctx.save(); ctx.translate(424, 408);
      TA.glow(ctx, 0, -30, 60, PINK, 0.2);
      TA.rrect(ctx, -44, -20, 88, 44, 6); ctx.fillStyle = '#1b1430'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = PINK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-50, -20); ctx.lineTo(-40, -50); ctx.lineTo(40, -50); ctx.lineTo(50, -20); ctx.closePath(); ctx.fillStyle = rgba(PINK, 0.3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-28, 28, 7, 0, 6.28); ctx.arc(28, 28, 7, 0, 6.28); ctx.fillStyle = '#0b0d18'; ctx.fill(); ctx.stroke();
      dishIcon(ctx, e.j, -16, -1, 12);
      TA.text(ctx, '$' + e.p, 18, 0, 17, '#fff', 'center', '900');
      TA.text(ctx, 'RIVAL', 0, -36, 11, '#fff', 'center', '900');
      ctx.restore();
    }
    /* stall */
    var cx = 240;
    ctx.fillStyle = '#2a2350'; ctx.fillRect(122, 210, 8, 160); ctx.fillRect(350, 210, 8, 160);
    /* cooks behind the counter */
    var cooks = up.cook ? [200, 282] : [240];
    for (i = 0; i < cooks.length; i++) {
      var kx = cooks[i], bob = Math.sin(t * 6 + i * 2) * 2;
      ctx.fillStyle = '#e8ecff'; TA.rrect(ctx, kx - 16, 318 + bob, 32, 44, 10); ctx.fill();
      ctx.beginPath(); ctx.arc(kx, 306 + bob, 13, 0, 6.28); ctx.fillStyle = '#f2c9a0'; ctx.fill();
      ctx.fillStyle = '#ffffff'; TA.rrect(ctx, kx - 12, 284 + bob, 24, 12, 5); ctx.fill(); ctx.beginPath(); ctx.arc(kx, 284 + bob, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#1c1f33'; ctx.beginPath(); ctx.arc(kx - 4, 306 + bob, 1.6, 0, 6.28); ctx.arc(kx + 4, 306 + bob, 1.6, 0, 6.28); ctx.fill();
    }
    /* awning */
    var aw = up.awning ? 150 : 104, ay = 196;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(cx - aw, ay + 26); ctx.lineTo(cx - aw + 18, ay - 10); ctx.lineTo(cx + aw - 18, ay - 10); ctx.lineTo(cx + aw, ay + 26); ctx.closePath(); ctx.clip();
    var stripes = up.awning ? 10 : 7, sw = aw * 2 / stripes;
    for (i = 0; i < stripes; i++) { ctx.fillStyle = i % 2 ? '#3b2a7a' : (up.awning ? PINK : '#6b4fb8'); ctx.fillRect(cx - aw + i * sw, ay - 12, sw + 1, 40); }
    ctx.restore();
    for (i = 0; i < stripes; i++) { ctx.beginPath(); ctx.arc(cx - aw + (i + 0.5) * sw, ay + 26, sw / 2, 0, Math.PI); ctx.fillStyle = i % 2 ? '#3b2a7a' : (up.awning ? PINK : '#6b4fb8'); ctx.fill(); }
    /* sign */
    if (up.sign) {
      var fl = Math.sin(t * 13) > -0.92 ? 1 : 0.4;
      TA.glow(ctx, cx, ay - 32, 110, PINK, 0.3 * fl);
      ctx.save(); ctx.font = '900 26px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = PINK; ctx.shadowBlur = 16 * fl; ctx.fillStyle = fl > 0.5 ? '#ffe4f3' : rgba(PINK, 0.6);
      ctx.fillText('NIGHT EATS', cx, ay - 32); ctx.restore();
    } else {
      TA.rrect(ctx, cx - 62, ay - 46, 124, 28, 6); ctx.fillStyle = '#1a1d33'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(232,236,255,0.35)'; ctx.stroke();
      TA.text(ctx, 'NIGHT EATS', cx, ay - 32, 15, 'rgba(232,236,255,0.75)', 'center', '800');
    }
    /* lamp */
    if (up.lamp) {
      TA.glow(ctx, 140, 244, 150, GOLD, 0.28 + 0.04 * Math.sin(t * 4));
      ctx.strokeStyle = '#6b6f8f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(140, 222); ctx.lineTo(140, 236); ctx.stroke();
      ctx.beginPath(); ctx.arc(140, 244, 8, 0, 6.28); ctx.fillStyle = '#fff3c4'; ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(140, 240, 4, 0, 6.28); ctx.fillStyle = 'rgba(255,209,102,0.5)'; ctx.fill();
    }
    /* menu board */
    TA.rrect(ctx, cx - 92, 236, 184, 40, 8); ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(CY, 0.5); ctx.stroke();
    for (i = 0; i < ND; i++) {
      var mx = cx - 60 + i * 60;
      dishIcon(ctx, i, mx - 13, 256, 9);
      TA.text(ctx, '$' + res.prices[i], mx + 10, 257, 15, '#fff', 'center', '900');
    }
    /* counter */
    var cg = ctx.createLinearGradient(0, 360, 0, 436);
    cg.addColorStop(0, '#3a2f6e'); cg.addColorStop(1, '#1d1838');
    ctx.fillStyle = cg; TA.rrect(ctx, 112, 360, 256, 76, 8); ctx.fill();
    ctx.strokeStyle = rgba(VIO, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(112, 362); ctx.lineTo(368, 362); ctx.stroke();
    /* wok + steam */
    ctx.beginPath(); ctx.ellipse(cx, 358, 26, 7, 0, 0, Math.PI); ctx.fillStyle = '#0f1120'; ctx.fill();
    /* food warmers on the counter */
    for (i = 0; i < ND; i++) {
      var sx = 160 + i * 80, n = Math.max(0, S.showStock[i]);
      TA.rrect(ctx, sx - 26, 378, 52, 30, 8); ctx.fillStyle = n > 0 ? rgba(DISH[i].col, 0.14) : 'rgba(20,22,40,0.9)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = n > 0 ? rgba(DISH[i].col, 0.7) : 'rgba(125,135,178,0.3)'; ctx.stroke();
      ctx.save(); ctx.globalAlpha = n > 0 ? 1 : 0.3; dishIcon(ctx, i, sx, 393, 10); ctx.restore();
    }
  }
  function drawCust(ctx, en) {
    if (en.st === 'wait' || en.st === 'gone') return;
    var c = en.c, x = en.x, walking = en.st === 'in' || en.st === 'out';
    var bob = walking ? Math.abs(Math.sin(en.ph)) * 4 : 0, y = en.y - bob, h = en.h;
    var mc = [GRN, CY, PINK][c.mood];
    /* shadow */
    ctx.beginPath(); ctx.ellipse(x, en.y + 4, 15, 4, 0, 0, 6.28); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    /* legs */
    ctx.strokeStyle = '#2a2e4a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    var lg = walking ? Math.sin(en.ph) * 6 : 0;
    ctx.beginPath(); ctx.moveTo(x - 5, y - 14); ctx.lineTo(x - 5 + lg, y); ctx.moveTo(x + 5, y - 14); ctx.lineTo(x + 5 - lg, y); ctx.stroke();
    /* body */
    ctx.fillStyle = c.critic ? '#2b2050' : en.shirt;
    TA.rrect(ctx, x - 13, y - 50 * h, 26, 40 * h, 10); ctx.fill();
    if (c.got >= 0 && (en.st === 'react' || en.st === 'out')) dishIcon(ctx, c.got, x + en.dir * 12, y - 30 * h, 8);
    /* head */
    var hy = y - 50 * h - 12;
    TA.glow(ctx, x, hy, 22, mc, 0.28);
    ctx.beginPath(); ctx.arc(x, hy, 12, 0, 6.28); ctx.fillStyle = '#f2d3b3'; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = mc; ctx.stroke();
    var fx = en.dir * 2;
    ctx.fillStyle = '#1c1f33';
    ctx.beginPath(); ctx.arc(x - 4 + fx, hy - 2, 1.7, 0, 6.28); ctx.arc(x + 4 + fx, hy - 2, 1.7, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#1c1f33'; ctx.lineWidth = 1.8; ctx.beginPath();
    var sad = c.mood === 2 || (en.st !== 'in' && en.st !== 'order' && c.got < 0);
    var happy = !sad && (c.mood === 0 || (c.got >= 0 && en.st !== 'in' && en.st !== 'order'));
    if (happy) ctx.arc(x + fx, hy + 2, 4.5, 0.2, Math.PI - 0.2);
    else if (sad) ctx.arc(x + fx, hy + 8, 4.5, Math.PI + 0.35, -0.35);
    else { ctx.moveTo(x - 4 + fx, hy + 5); ctx.lineTo(x + 4 + fx, hy + 5); }
    ctx.stroke();
    if (c.critic) { ctx.fillStyle = VIO; ctx.fillRect(x - 13, hy - 14, 26, 4); ctx.fillRect(x - 8, hy - 24, 16, 11); }
    /* bubble */
    if (en.st === 'order' || en.st === 'react') {
      var by = hy - 36, k = en.st === 'order' ? 0.2 + 0.8 * TA.ease(en.tm / 0.15) : 1;
      ctx.save(); ctx.translate(x, by); ctx.scale(k, k);
      TA.rrect(ctx, -20, -17, 40, 32, 10); ctx.fillStyle = 'rgba(8,10,18,0.92)'; ctx.fill();
      var bc = en.st === 'react' ? (c.got >= 0 ? GRN : PINK) : '#cfd6ff';
      ctx.lineWidth = 2; ctx.strokeStyle = bc; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5, 15); ctx.lineTo(0, 22); ctx.lineTo(5, 15); ctx.fillStyle = bc; ctx.fill();
      dishIcon(ctx, en.st === 'react' && c.got >= 0 ? c.got : c.want, 0, -1, 10);
      if (en.st === 'react' && c.got < 0) { ctx.strokeStyle = PINK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-11, -11); ctx.lineTo(11, 9); ctx.stroke(); }
      ctx.restore();
    }
  }
  function drawEvening(g, ctx) {
    var res = S.res, t = S.at;
    drawStreet(g, ctx, res, t);
    var list = S.ents.slice().sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < list.length; i++) drawCust(ctx, list[i]);
    /* weather */
    if (S.rain.length) {
      ctx.save();
      for (i = 0; i < S.rain.length; i++) {
        var d = S.rain[i];
        if (res.e.type === 'rain') { ctx.strokeStyle = 'rgba(140,180,255,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 4, d.y + 12); ctx.stroke(); }
        else { ctx.fillStyle = 'rgba(220,235,255,0.7)'; ctx.beginPath(); ctx.arc(d.x, d.y, 1.8, 0, 6.28); ctx.fill(); }
      }
      ctx.restore();
    }
  }
  function drawEveningHud(g, ctx) {
    var res = S.res, E = EVT[res.e.type];
    drawTopBar(g, ctx);
    TA.rrect(ctx, 10, 62, W - 20, 34, 10); ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fill();
    evIcon(ctx, res.e.type, 30, 79, 10, S.at);
    TA.text(ctx, E.name, 46, 79, 13, E.col, 'left', '800');
    TA.text(ctx, 'Takings ', W - 72, 79, 12, DIM, 'right', '700');
    TA.text(ctx, '$' + S.showTake, W - 22, 79, 18, GOLD, 'right', '900');
    /* bottom: cook capacity + progress */
    var by = 606;
    TA.rrect(ctx, 10, by, W - 20, 96, 12); ctx.fillStyle = 'rgba(8,10,18,0.82)'; ctx.fill();
    var served = 0; for (var i = 0; i < S.ents.length; i++) if (S.ents[i].st === 'react' || S.ents[i].st === 'out' || S.ents[i].st === 'gone') served++;
    for (i = 0; i < ND; i++) {
      var cx = 80 + i * 160, n = Math.max(0, S.showStock[i]);
      dishIcon(ctx, i, cx - 30, by + 20, 11);
      TA.text(ctx, String(n), cx - 14, by + 21, 18, n > 0 ? '#fff' : PINK, 'left', '900');
      ctx.font = '900 18px ' + FONT;
      TA.text(ctx, n > 0 ? 'left' : 'sold out', cx - 10 + ctx.measureText(String(n)).width, by + 22, 12.5, n > 0 ? DIM : PINK, 'left', '800');
    }
    var bw = W - 48, k = C(served / res.n, 0, 1), kc = C(S.made / res.cap, 0, 1);
    TA.text(ctx, 'Customers ' + served + '/' + res.n, 24, by + 41, 12.5, DIM, 'left', '800');
    TA.text(ctx, 'Cook ' + S.made + '/' + res.cap + ' dishes', W - 24, by + 41, 12.5, kc >= 1 ? PINK : DIM, 'right', '800');
    TA.rrect(ctx, 24, by + 51, bw, 7, 3.5); ctx.fillStyle = 'rgba(40,46,80,0.9)'; ctx.fill();
    if (k > 0.01) { TA.rrect(ctx, 24, by + 51, bw * k, 7, 3.5); ctx.fillStyle = CY; ctx.fill(); }
    if (kc > 0.01) { ctx.fillStyle = kc >= 1 ? PINK : GOLD; ctx.fillRect(24 + bw * kc - 1.5, by + 47, 3, 15); }
    var sp = S.speed > 1;
    TA.text(ctx, sp ? '▶▶ Fast  ·  tap for normal speed' : 'Tap or Space to speed up ▶▶', W / 2, by + 78, 14, sp ? GOLD : DIM, 'center', '800');
  }
  function line(ctx, y, label, val, col, sub, lx) {
    lx = lx || 72;
    TA.text(ctx, label, lx, y, 14, TXT, 'left', '700');
    if (sub) { ctx.font = '700 14px ' + FONT; TA.text(ctx, sub, lx + ctx.measureText(label).width + 6, y, 11, DIM, 'left', '700'); }
    TA.text(ctx, val, 408, y, 15, col || '#fff', 'right', '900');
  }
  function drawSummary(g, ctx) {
    var res = S.res, k = TA.ease(S.sumT / 0.3), i;
    ctx.save(); ctx.globalAlpha = 0.7 * k; ctx.fillStyle = BG0; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.translate(0, (1 - k) * 40); ctx.globalAlpha = k;
    var top = 112, bot = 636;
    TA.rrect(ctx, 46, top, W - 92, bot - top, 18); ctx.fillStyle = 'rgba(17,21,34,0.97)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(VIO, 0.7); ctx.stroke();
    var head = res.seasonEnd ? (res.won ? 'SEASON WON!' : 'SEASON OVER') : DAYN[res.day - 1].toUpperCase() + ' NIGHT DONE';
    TA.text(ctx, head, W / 2, top + 30, res.seasonEnd ? 24 : 20, res.seasonEnd ? (res.won ? GOLD : PINK) : '#fff', 'center', '900');
    TA.text(ctx, EVT[res.e.type].name + '  ·  ' + res.n + ' customers', W / 2, top + 54, 12, EVT[res.e.type].col, 'center', '800');
    var y = top + 88;
    for (i = 0; i < (res.unlocked || ND); i++) {
      dishIcon(ctx, i, 84, y, 10);
      line(ctx, y, res.sold[i] + ' ' + DISH[i].name.toLowerCase(), '$' + res.rev[i], res.rev[i] ? '#fff' : DIM, '@ $' + res.prices[i], 104);
      y += 28;
    }
    var m = res.miss, misses = [];
    if (m.pricey) misses.push(m.pricey + ' too pricey');
    if (m.soldout) misses.push(m.soldout + ' sold out');
    if (m.swamped) misses.push(m.swamped + ' too busy');
    if (m.rival) misses.push(m.rival + ' to rival');
    TA.text(ctx, misses.length ? 'Missed: ' + misses.join(' · ') : 'Nobody left hungry!', W / 2, y, 12, misses.length ? PINK : GRN, 'center', '800');
    y += 26;
    ctx.strokeStyle = 'rgba(125,135,178,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(72, y - 8); ctx.lineTo(408, y - 8); ctx.stroke();
    y += 8;
    line(ctx, y, 'Takings', '+$' + res.takings, GOLD); y += 26;
    if (res.wage) { line(ctx, y, 'Cook wage', '-$' + res.wage, PINK); y += 26; }
    line(ctx, y, 'Spoiled', res.spoiledN ? res.spoiledN + ' portions' : 'none', res.spoiledN ? PINK : GRN); y += 26;
    var dr = res.repAfter - res.repBefore;
    line(ctx, y, 'Reputation', Math.round(res.repBefore) + ' → ' + Math.round(res.repAfter), dr >= 0.5 ? GRN : dr <= -0.5 ? PINK : '#fff'); y += 26;
    if (res.review) { line(ctx, y, 'Critic', res.review === 'good' ? 'Rave review' : 'Bad review', res.review === 'good' ? VIO : PINK); y += 26; }
    if (res.rent) {
      var rl = S.st.endless && res.week > SEASON_WEEKS ? 'Encore ' + (res.week - SEASON_WEEKS) + ' rent' : 'Week ' + res.week + ' rent';
      line(ctx, y, rl, res.rentPaid ? '-$' + fmt(res.rent) + ' paid' : 'UNPAID ($' + fmt(res.rent) + ')', res.rentPaid ? GOLD : PINK); y += 26;
    }
    line(ctx, y, 'Cash', money(res.cashAfter), '#fff'); y += 26;
    if (res.seasonEnd) { line(ctx, y, 'Season goal', money(S.st.takings) + ' / ' + money(GOAL) + (res.won ? ' ✓' : ''), res.won ? GRN : PINK); y += 26; }
    var enc = res.won || (S.st.endless && res.week > SEASON_WEEKS);
    var lab = res.over ? 'See results' : res.won ? 'Encore week 1  ▶' : res.rent && res.rentPaid ? (enc ? 'Encore week ' + (res.week - SEASON_WEEKS + 1) : 'Start week ' + (res.week + 1)) + '  ▶' : 'Next morning  ▶';
    var sub = res.evicted ? 'You could not pay the rent' : res.seasonEnd && !res.won ? 'The goal was ' + money(GOAL) : res.final ? 'Your week is complete' : res.broke ? 'No stock and no cash' : res.won ? 'Encore rent climbs fast. Every sale still scores.' : (enc ? 'Encore' : 'Week ' + S.st.week) + ' rent: $' + fmt(S.st.rentDue()) + ' due Sunday';
    var pulse = S.sumT > 0.6 ? (Math.sin(S.at * 5) + 1) * 0.5 : 0;
    TA.glow(ctx, W / 2, NEXT_BTN.y + 28, 100 + pulse * 14, res.over ? PINK : GRN, 0.15 + pulse * 0.1);
    button(ctx, NEXT_BTN, lab, sub, res.evicted || res.broke || (res.seasonEnd && !res.won) ? PINK : res.won ? GOLD : GRN, S.sumT > 0.4, S.press && S.press.kind === 'next', 18);
    ctx.restore();
  }
  function draw(g, ctx) {
    if (!S) return;
    if (S.phase === 'morning') drawMorning(g, ctx);
    else drawEvening(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    if (S.phase === 'evening') drawEveningHud(g, ctx);
    else if (S.phase === 'summary') { drawEveningHud(g, ctx); drawSummary(g, ctx); }
    if (S.phase === 'morning' && S.bannerT > 0 && g.state() === 'play') {
      var a = C(S.bannerT / 0.4, 0, 1), k = TA.ease((S.bannerMax - S.bannerT) / 0.25);
      ctx.save(); ctx.globalAlpha = a;
      /* over the event card, clear of every button */
      ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fillRect(0, 58, W, 92);
      ctx.strokeStyle = rgba(S.bannerCol, 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(W, 58); ctx.moveTo(0, 150); ctx.lineTo(W, 150); ctx.stroke();
      ctx.translate(W / 2, 104); ctx.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k);
      TA.text(ctx, S.banner, 0, -14, 24, '#fff', 'center', '900');
      TA.text(ctx, S.bannerSub, 0, 18, 16, S.bannerCol, 'center', '800');
      ctx.restore();
    }
  }

  /* ---------- input ---------- */
  function hitAt(x, y) {
    if (S.phase === 'morning') {
      for (var j = 0; j < ND; j++) {
        if (inR(priceMinus(j), x, y, 4)) return { kind: 'pm', j: j };
        if (inR(pricePlus(j), x, y, 4)) return { kind: 'pp', j: j };
        if (inR(buyMinus(j), x, y, 4)) return { kind: 'bm', j: j };
        if (inR(buyPlus(j), x, y, 4)) return { kind: 'bp', j: j };
        if (inR({ x: 10, y: rowY(j), w: 270, h: ROW_H }, x, y)) return { kind: 'row', j: j };
      }
      for (var i = 0; i < UPS.length; i++) if (inR(upR(i), x, y, 3)) return { kind: 'up', i: i };
      if (inR(OPEN_BTN, x, y, 4)) return { kind: 'open' };
      return null;
    }
    if (S.phase === 'evening') return { kind: 'speed' };
    if (S.phase === 'summary') return { kind: 'next' };
    return null;
  }
  function act(g, h) {
    if (!h) return;
    if (h.kind === 'pm') doPrice(g, h.j, -1);
    else if (h.kind === 'pp') doPrice(g, h.j, 1);
    else if (h.kind === 'bm') doPack(g, h.j, -1);
    else if (h.kind === 'bp') doPack(g, h.j, 1);
    else if (h.kind === 'row') { S.sel = h.j; S.pulse[h.j] = 0.6; g.sfx('blip'); }
    else if (h.kind === 'up') doUp(g, h.i);
    else if (h.kind === 'open') doOpen(g);
    else if (h.kind === 'speed') { S.speed = S.speed > 1 ? 1 : 3; g.sfx(S.speed > 1 ? 'dash' : 'click'); }
    else if (h.kind === 'next') { if (S.sumT > 0.4) nextDay(g); }
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__marketStall = {
      S: function () { return S; },
      Stall: Stall, DISH: DISH, UPS: UPS, EVT: EVT, PACK: PACK, rentFor: rentFor, GOAL: GOAL, SEASON_WEEKS: SEASON_WEEKS, START_CASH: START_CASH, MAX_PRICE_K: MAX_PRICE_K,
      geo: { priceMinus: priceMinus, pricePlus: pricePlus, buyMinus: buyMinus, buyPlus: buyPlus, upR: upR, OPEN_BTN: OPEN_BTN, NEXT_BTN: NEXT_BTN, rowY: rowY }
    };
  }

  TA.run({
    slug: 'market-stall', width: W, height: H, maxScale: 1.25,
    coach: 'Phone: tap + and − to set prices and buy packs. Mouse: click + and − to set prices and buy packs.',
    coachAt: 0.961,
    modes: [
      { id: 'endless', label: 'Season', hint: 'Four weeks: take $5,000 at the counter by the last Sunday to win the season, then play Encore weeks.' },
      { id: 'daily', label: "Today's run", hint: 'One seeded week: the same weather, events and market prices for everyone today.' }
    ],
    seedSalt: 83,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { if (S) { animate(g, dt); if (S.phase === 'evening') updateEvening(g, dt); } },
    down: function (g, p) {
      var h = hitAt(p.x, p.y);
      S.press = h && h.kind !== 'row' && h.kind !== 'speed' ? h : null;
      act(g, h);
      if (h && (h.kind === 'pm' || h.kind === 'pp' || h.kind === 'bm' || h.kind === 'bp')) S.rep = { kind: h.kind[0] === 'p' ? 'price' : 'pack', j: h.j, d: h.kind[1] === 'p' ? 1 : -1, t: 0, n: 0 };
    },
    up: function () { S.press = null; S.rep = null; },
    key: function (g, k) {
      if (S.phase === 'evening') { if (k === 'Space' || k === 'Enter' || k === 'KeyF') act(g, { kind: 'speed' }); return; }
      if (S.phase === 'summary') { if (k === 'Space' || k === 'Enter') act(g, { kind: 'next' }); return; }
      if (k === 'ArrowUp' || k === 'KeyW') { S.sel = (S.sel + ND - 1) % ND; g.sfx('blip'); }
      else if (k === 'ArrowDown' || k === 'KeyS') { S.sel = (S.sel + 1) % ND; g.sfx('blip'); }
      else if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') { S.sel = +k.slice(5) - 1; g.sfx('blip'); }
      else if (k === 'ArrowLeft' || k === 'KeyA') doPrice(g, S.sel, -1);
      else if (k === 'ArrowRight' || k === 'KeyD') doPrice(g, S.sel, 1);
      else if (k === 'KeyE' || k === 'Equal' || k === 'NumpadAdd') doPack(g, S.sel, 1);
      else if (k === 'KeyQ' || k === 'Minus' || k === 'NumpadSubtract') doPack(g, S.sel, -1);
      else if (k === 'KeyL') doUp(g, 0);
      else if (k === 'KeyR') doUp(g, 1);
      else if (k === 'KeyC') doUp(g, 2);
      else if (k === 'KeyN') doUp(g, 3);
      else if (k === 'Space' || k === 'Enter') doOpen(g);
    }
  });
})();
