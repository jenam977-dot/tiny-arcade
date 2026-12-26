/* Port Trader — a 30-day trading voyage on a glowing sea map. Six ports
   price four goods; prices drift toward each port's own supply and demand,
   events (storm, festival, shortage, glut) push them around, and your own
   trades move them too. Sail between ports (each trip costs days), buy low,
   sell high, upgrade your hold. Score is coins when day 30 closes.
   Endless: seasons of 30 days with a rising coin goal each season.
   Today's run: one seeded sea that is the same for everyone today.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 480, H = 720;
  var BG0 = '#080A12', BG1 = '#111522', VIO = '#8B5CF6', BLU = '#4D8DFF', CY = '#35D9F2', PINK = '#F472B6', GRN = '#A3E635', GOLD = '#FFD166', RED = '#FF6B8B';
  var DIM = '#7d87b2', TXT = '#e8ecff';

  /* ---------- rules (pure numbers, shared by the game and the tests) ---------- */
  var GOODS = [
    { name: 'Grain', base: 10, k: 0.0035, col: GOLD },
    { name: 'Tea', base: 24, k: 0.0055, col: GRN },
    { name: 'Silk', base: 56, k: 0.008, col: PINK },
    { name: 'Gems', base: 130, k: 0.011, col: CY }
  ];
  var NG = 4, NP = 6, DAYS = 30, START_COINS = 120;
  var ASK = 1.05, BID = 0.95;               /* buy 5% over the market, sell 5% under */
  var HOLDS = [10, 20, 30, 45, 60, 80, 100, 125, 150];
  var HOLD_COST = [200, 450, 900, 1700, 3000, 5000, 8000, 12000];
  /* season goals are total coins; each season asks for more new profit than the last */
  var GOALS = [1000, 6000, 12000, 20000, 30000, 44000, 62000, 85000, 115000, 150000];
  function goalFor(season) {
    if (season <= GOALS.length) return GOALS[season - 1];
    return Math.round(GOALS[GOALS.length - 1] * Math.pow(1.3, season - GOALS.length) / 1000) * 1000;
  }
  var NAMES = ['Coralbay', 'Saltmere', 'Ember Isle', 'Lanternport', 'Mistholm', 'Jade Reef', 'Driftwick', 'Sunhaven', 'Glasscove', 'Brinehold'];
  /* map: x 8..472, y 66..336 */
  var MAP = { x: 8, y: 66, w: 464, h: 270 };
  var POS = [[80, 124], [206, 96], [392, 116], [116, 278], [252, 206], [396, 282]];
  /* the ship ties up just east of a port's light */
  function dockX(p) { return POS[p][0] + 23; }
  function dockY(p) { return POS[p][1] - 4; }
  var BASE_DAYS = [];
  (function () {
    for (var a = 0; a < NP; a++) {
      BASE_DAYS.push([]);
      for (var b = 0; b < NP; b++) {
        var d = Math.hypot(POS[a][0] - POS[b][0], POS[a][1] - POS[b][1]);
        BASE_DAYS[a].push(a === b ? 0 : Math.max(1, Math.round(d / 100)));
      }
    }
  })();
  var EV = {
    storm: { name: 'Storm', col: BLU },
    festival: { name: 'Festival', col: GOLD },
    shortage: { name: 'Shortage', col: RED },
    glut: { name: 'Glut', col: GRN }
  };
  function seedOf(r) { return Math.floor(r() * 4294967295) >>> 0; }
  function shuffle(r, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* A voyage: the whole market and the ship. No drawing, no sound. */
  function Voyage(seed, endless) {
    var r0 = TA.rng(seed >>> 0);
    this.rSet = TA.rng(seedOf(r0)); this.rDrift = TA.rng(seedOf(r0)); this.rEv = TA.rng(seedOf(r0));
    this.endless = !!endless;
    this.season = 1; this.day = 1;
    this.coins = START_COINS; this.holdLv = 0;
    this.cargo = [0, 0, 0, 0]; this.paid = [0, 0, 0, 0];
    this.names = shuffle(this.rSet, NAMES.slice()).slice(0, NP);
    this.port = this.rSet.int(0, NP - 1);
    this.prof = []; this.m = []; this.imp = []; this.prev = [];
    this.produce = []; this.demand = [];
    this.ev = []; this.news = [];
    this.stats = { trips: 0, bestTrade: 0, profit: 0, days: 0, seasons: 0 };
    this.goal = this.endless ? goalFor(1) : 0;
    this.assign();
    for (var p = 0; p < NP; p++) {
      this.m.push([]); this.imp.push([]); this.prev.push([]);
      for (var j = 0; j < NG; j++) {
        this.m[p].push(this.prof[p][j] * (0.92 + this.rSet() * 0.16));
        this.imp[p].push(1);
        this.prev[p].push(this.market(p, j));
      }
    }
  }
  var VP = Voyage.prototype;
  /* each port makes one good cheaply and wants one good badly; every good is made somewhere and wanted somewhere */
  VP.assign = function () {
    var r = this.rSet, ok = false, prod, dem, p, j;
    while (!ok) {
      prod = shuffle(r, [0, 1, 2, 3, r.int(0, 3), r.int(0, 3)]);
      dem = shuffle(r, [0, 1, 2, 3, r.int(0, 3), r.int(0, 3)]);
      ok = true;
      for (p = 0; p < NP; p++) if (prod[p] === dem[p]) ok = false;
    }
    this.produce = prod; this.demand = dem; this.prof = [];
    for (p = 0; p < NP; p++) {
      this.prof.push([]);
      for (j = 0; j < NG; j++) {
        var f = 0.86 + r() * 0.28;
        if (prod[p] === j) f = 0.58 + r() * 0.1;
        if (dem[p] === j) f = 1.36 + r() * 0.14;
        this.prof[p].push(f);
      }
    }
  };
  /* a new season moves one port's trade, so routes shift a little */
  VP.reshuffle = function () {
    var r = this.rSet, p = r.int(0, NP - 1), tries = 0;
    var np = r.int(0, NG - 1), nd = r.int(0, NG - 1);
    while ((np === nd) && tries++ < 20) nd = r.int(0, NG - 1);
    if (np === nd) return -1;
    var prod = this.produce.slice(), dem = this.demand.slice();
    prod[p] = np; dem[p] = nd;
    for (var j = 0; j < NG; j++) if (prod.indexOf(j) < 0 || dem.indexOf(j) < 0) return -1;
    this.produce = prod; this.demand = dem;
    for (j = 0; j < NG; j++) this.prof[p][j] = j === np ? 0.58 + r() * 0.1 : j === nd ? 1.36 + r() * 0.14 : 0.86 + r() * 0.28;
    return p;
  };
  VP.cap = function () { return HOLDS[this.holdLv]; };
  VP.used = function () { return this.cargo[0] + this.cargo[1] + this.cargo[2] + this.cargo[3]; };
  VP.upCost = function () { return this.holdLv < HOLD_COST.length ? HOLD_COST[this.holdLv] : 0; };
  VP.evMult = function (p, j) {
    var f = 1;
    for (var i = 0; i < this.ev.length; i++) {
      var e = this.ev[i];
      if (e.p !== p) continue;
      if (e.type === 'storm') f *= 1.12;
      else if (e.type === 'festival') f *= 1.3;
      else if (e.type === 'shortage' && e.j === j) f *= 1.8;
      else if (e.type === 'glut' && e.j === j) f *= 0.55;
    }
    return f;
  };
  /* market price without your own trades' push (used for the trend arrow) */
  VP.market = function (p, j) { return GOODS[j].base * this.m[p][j]; };
  VP.mid = function (p, j, imp) { return this.market(p, j) * (imp == null ? this.imp[p][j] : imp); };
  function bidOf(mid) { return Math.max(1, Math.floor(mid * BID)); }
  function askOf(mid) { return Math.max(bidOf(mid) + 1, Math.ceil(mid * ASK)); }
  VP.bid = function (p, j) { return bidOf(this.mid(p, j)); };
  VP.ask = function (p, j) { return askOf(this.mid(p, j)); };
  VP.trend = function (p, j) {
    var a = this.market(p, j), b = this.prev[p][j];
    return a > b * 1.02 ? 1 : a < b * 0.98 ? -1 : 0;
  };
  /* what n units would cost / fetch, with each unit pushing the price */
  VP.quoteBuy = function (p, j, n) {
    var imp = this.imp[p][j], tot = 0, k = 1 + GOODS[j].k;
    for (var i = 0; i < n; i++) { tot += askOf(this.mid(p, j, imp)); imp *= k; }
    return tot;
  };
  VP.quoteSell = function (p, j, n) {
    var imp = this.imp[p][j], tot = 0, k = 1 + GOODS[j].k;
    for (var i = 0; i < n; i++) { tot += bidOf(this.mid(p, j, imp)); imp /= k; }
    return tot;
  };
  /* most units you could buy here now */
  VP.maxBuy = function (j) {
    var room = this.cap() - this.used(), imp = this.imp[this.port][j], left = this.coins, n = 0, k = 1 + GOODS[j].k;
    while (n < room) { var a = askOf(this.mid(this.port, j, imp)); if (a > left) break; left -= a; imp *= k; n++; }
    return n;
  };
  VP.buy = function (j, n) {
    var p = this.port, got = 0, spent = 0, k = 1 + GOODS[j].k;
    while (got < n && this.used() < this.cap()) {
      var a = this.ask(p, j);
      if (a > this.coins) break;
      this.coins -= a; spent += a; this.cargo[j]++; this.paid[j] += a; got++;
      this.imp[p][j] *= k;
    }
    return { n: got, spent: spent };
  };
  VP.sell = function (j, n) {
    var p = this.port, got = 0, earned = 0, basis = 0, k = 1 + GOODS[j].k;
    while (got < n && this.cargo[j] > 0) {
      var b = this.bid(p, j), unit = this.paid[j] / this.cargo[j];
      this.coins += b; earned += b; basis += unit;
      this.paid[j] -= unit; this.cargo[j]--; got++;
      this.imp[p][j] /= k;
    }
    if (!this.cargo[j]) this.paid[j] = 0;
    var profit = Math.round(earned - basis);
    if (got) { this.stats.profit += profit; if (profit > this.stats.bestTrade) this.stats.bestTrade = profit; }
    return { n: got, earned: earned, profit: profit };
  };
  VP.avgPaid = function (j) { return this.cargo[j] ? this.paid[j] / this.cargo[j] : 0; };
  VP.storm = function (p) { for (var i = 0; i < this.ev.length; i++) if (this.ev[i].p === p && this.ev[i].type === 'storm') return this.ev[i]; return null; };
  VP.tripDays = function (a, b) {
    if (a === b) return 0;
    return BASE_DAYS[a][b] + (this.storm(a) || this.storm(b) ? 1 : 0);
  };
  VP.canSail = function (b) { return b !== this.port && this.day + this.tripDays(this.port, b) <= DAYS; };
  VP.upgrade = function () {
    var c = this.upCost();
    if (!c || this.coins < c) return false;
    this.coins -= c; this.holdLv++;
    return true;
  };
  VP.evRate = function () { return Math.min(0.7, 0.34 + 0.06 * (this.season - 1)); };
  VP.evMax = function () { return Math.min(5, 3 + Math.floor((this.season - 1) / 2)); };
  /* one day passes. The same number of random draws every day, so a seeded
     sea is the same for everyone whatever route they sail. */
  VP.stepDay = function () {
    var i, p, j, out = [];
    this.day++; this.stats.days++;
    for (i = this.ev.length - 1; i >= 0; i--) {
      var e = this.ev[i];
      if (--e.left <= 0) { this.ev.splice(i, 1); out.push({ type: 'end', ev: e }); }
    }
    var roll = this.rEv(), tr = this.rEv(), ep = this.rEv.int(0, NP - 1), ej = this.rEv.int(0, NG - 1), dur = this.rEv.int(3, 5);
    if (roll < this.evRate() && this.ev.length < this.evMax()) {
      var type = tr < 0.2 ? 'storm' : tr < 0.4 ? 'festival' : tr < 0.7 ? 'shortage' : 'glut';
      var dup = this.ev.some(function (x) { return x.p === ep && (x.type === type || (x.j === ej && (type === 'shortage' || type === 'glut') && (x.type === 'shortage' || x.type === 'glut'))); });
      if (!dup) {
        var ne = { type: type, p: ep, j: (type === 'shortage' || type === 'glut') ? ej : -1, left: dur, dur: dur };
        this.ev.push(ne); out.push({ type: 'start', ev: ne });
      }
    }
    for (p = 0; p < NP; p++) {
      for (j = 0; j < NG; j++) {
        this.prev[p][j] = this.market(p, j);
        var target = this.prof[p][j] * this.evMult(p, j), noise = this.rDrift() * 2 - 1;
        var m = this.m[p][j];
        m += (target - m) * 0.38 + noise * 0.06 * m;
        this.m[p][j] = C(m, 0.3, 3.4);
        this.imp[p][j] = Math.sqrt(this.imp[p][j]);   /* your own push fades by half each day */
      }
    }
    return out;
  };
  VP.evText = function (e, ended) {
    var port = this.names[e.p], good = e.j >= 0 ? GOODS[e.j].name : '';
    if (ended) return e.type === 'storm' ? 'Skies clear over ' + port : (e.type === 'festival' ? 'Festival ends in ' + port : good + ' ' + (e.type === 'glut' ? 'glut' : 'shortage') + ' ends in ' + port);
    if (e.type === 'storm') return 'Storm over ' + port + ': trips there take +1 day';
    if (e.type === 'festival') return 'Festival in ' + port + ': every good sells high';
    if (e.type === 'shortage') return good + ' shortage in ' + port + ': price climbing';
    return good + ' glut in ' + port + ': price falling';
  };
  /* day 30 closes the season: cargo sells at this dock */
  VP.sellAll = function () {
    var tot = 0, prof = 0;
    for (var j = 0; j < NG; j++) if (this.cargo[j]) { var r = this.sell(j, this.cargo[j]); tot += r.earned; prof += r.profit; }
    return { earned: tot, profit: prof };
  };
  VP.nextSeason = function () {
    this.season++; this.stats.seasons++; this.day = 1;
    this.goal = goalFor(this.season);
    return this.reshuffle();
  };

  /* ---------- layout ---------- */
  var TOP_H = 62;
  var STRIP = { x: 8, y: 344, w: 464, h: 48 }, SAIL_BTN = { x: 338, y: 346, w: 132, h: 44 };
  var MKT_Y = 402, ROW_Y = 432, ROW_H = 56, ROW_GAP = 0;
  var SELL_BTN = { x: 266, w: 98, h: 44 }, BUY_BTN = { x: 370, w: 100, h: 44 };
  var QTY = [1, 5, 0], QTY_LBL = ['x1', 'x5', 'MAX'], QTY_X = [306, 362, 418], QTY_W = 52, QTY_Y = MKT_Y - 13, QTY_H = 26;
  var BOT_Y = 662, BOT_H = 48, UP_BTN = { x: 10, y: BOT_Y, w: 226, h: BOT_H }, WAIT_BTN = { x: 244, y: BOT_Y, w: 226, h: BOT_H };
  function rowY(j) { return ROW_Y + j * (ROW_H + ROW_GAP); }
  function inR(r, x, y, pad) { pad = pad || 0; return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  function sellR(j) { return { x: SELL_BTN.x, y: rowY(j) + (ROW_H - SELL_BTN.h) / 2 - 2, w: SELL_BTN.w, h: SELL_BTN.h }; }
  function buyR(j) { return { x: BUY_BTN.x, y: rowY(j) + (ROW_H - BUY_BTN.h) / 2 - 2, w: BUY_BTN.w, h: BUY_BTN.h }; }
  function fmt(n) { n = Math.round(n); var s = String(Math.abs(n)), o = ''; while (s.length > 3) { o = ',' + s.slice(-3) + o; s = s.slice(0, -3); } return (n < 0 ? '-' : '') + s + o; }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  /* ---------- cached background: sea, islands, panels ---------- */
  var bgCanvas = null, bgR = 0;
  var WAVES = [];
  (function () {
    var r = TA.rng(4242);
    for (var i = 0; i < 46; i++) WAVES.push({ x: MAP.x + 14 + r() * (MAP.w - 28), y: MAP.y + 14 + r() * (MAP.h - 28), ph: r() * 6.28, s: 5 + r() * 5 });
  })();
  function island(x, ctx, cx, cy, rr, seed) {
    var r = TA.rng(seed), n = 11, pts = [];
    for (var i = 0; i < n; i++) { var a = i / n * 6.2832, d = rr * (0.7 + r() * 0.45); pts.push([cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d * 0.8]); }
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      var p0 = pts[i], p1 = pts[(i + 1) % n], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
      if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(p0[0], p0[1], mx, my);
    }
    ctx.quadraticCurveTo(pts[0][0], pts[0][1], (pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
    ctx.closePath();
  }
  function background(ctx) {
    var R = ctx && ctx.getTransform ? Math.min(3, Math.max(1, Math.round(ctx.getTransform().a * 100) / 100)) : 2;
    if (bgCanvas && bgR === R) return bgCanvas;
    bgR = R;
    var c = document.createElement('canvas'); c.width = Math.round(W * R); c.height = Math.round(H * R);
    var x = c.getContext('2d'); x.scale(R, R);
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, BG1); gr.addColorStop(1, BG0);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    /* sea */
    TA.rrect(x, MAP.x, MAP.y, MAP.w, MAP.h, 18);
    var sg = x.createRadialGradient(W / 2, MAP.y + MAP.h / 2, 30, W / 2, MAP.y + MAP.h / 2, 300);
    sg.addColorStop(0, '#0f2147'); sg.addColorStop(1, '#0a1128');
    x.fillStyle = sg; x.fill();
    x.save(); TA.rrect(x, MAP.x, MAP.y, MAP.w, MAP.h, 18); x.clip();
    x.strokeStyle = 'rgba(77,141,255,0.08)'; x.lineWidth = 1;
    for (var gx = MAP.x + 29; gx < MAP.x + MAP.w; gx += 58) { x.beginPath(); x.moveTo(gx, MAP.y); x.lineTo(gx, MAP.y + MAP.h); x.stroke(); }
    for (var gy = MAP.y + 27; gy < MAP.y + MAP.h; gy += 54) { x.beginPath(); x.moveTo(MAP.x, gy); x.lineTo(MAP.x + MAP.w, gy); x.stroke(); }
    /* islands, one under each port, plus two small rocks */
    var IS = [[0, -2, 6, 22], [1, 4, -8, 20], [2, -6, 4, 24], [3, 6, -4, 23], [4, -4, 6, 21], [5, 2, -6, 22]];
    IS.forEach(function (s, i) {
      var px = POS[s[0]][0] + s[1], py = POS[s[0]][1] + s[2];
      island(x, x, px, py, s[3] + 12, 77 + i * 13);
      x.fillStyle = 'rgba(53,217,242,0.07)'; x.fill();
      island(x, x, px, py, s[3], 77 + i * 13);
      var ig = x.createLinearGradient(px, py - s[3], px, py + s[3]); ig.addColorStop(0, '#1d3b3a'); ig.addColorStop(1, '#12252c');
      x.fillStyle = ig; x.fill(); x.lineWidth = 1.6; x.strokeStyle = 'rgba(163,230,53,0.35)'; x.stroke();
    });
    [[330, 190, 9, 5], [160, 186, 7, 9], [300, 300, 6, 11]].forEach(function (s) {
      island(x, x, s[0], s[1], s[2], s[3]); x.fillStyle = '#16262f'; x.fill(); x.strokeStyle = 'rgba(53,217,242,0.25)'; x.lineWidth = 1.2; x.stroke();
    });
    /* compass */
    x.translate(MAP.x + MAP.w - 30, MAP.y + MAP.h - 30);
    x.strokeStyle = 'rgba(139,92,246,0.35)'; x.lineWidth = 1.2;
    x.beginPath(); x.arc(0, 0, 14, 0, 6.2832); x.stroke();
    x.fillStyle = 'rgba(139,92,246,0.5)';
    x.beginPath(); x.moveTo(0, -18); x.lineTo(4, 0); x.lineTo(0, 18); x.lineTo(-4, 0); x.closePath(); x.fill();
    x.restore();
    TA.rrect(x, MAP.x, MAP.y, MAP.w, MAP.h, 18); x.lineWidth = 1.5; x.strokeStyle = 'rgba(77,141,255,0.35)'; x.stroke();
    /* market panel */
    TA.rrect(x, 8, MKT_Y - 26, W - 16, rowY(NG) - MKT_Y + 30, 18); x.fillStyle = 'rgba(16,20,40,0.88)'; x.fill();
    x.lineWidth = 1.2; x.strokeStyle = 'rgba(139,92,246,0.28)'; x.stroke();
    return (bgCanvas = c);
  }

  /* ---------- little drawings ---------- */
  function goodIcon(ctx, j, x, y, s, col) {
    col = col || GOODS[j].col;
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (j === 0) { /* grain: a stalk with kernels */
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -9); ctx.stroke();
      for (var i = 0; i < 3; i++) {
        var yy = -6 + i * 5;
        ctx.beginPath(); ctx.ellipse(-3.6, yy, 2.2, 3.6, -0.6, 0, 6.2832); ctx.fill();
        ctx.beginPath(); ctx.ellipse(3.6, yy, 2.2, 3.6, 0.6, 0, 6.2832); ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(0, -10, 2, 3.2, 0, 0, 6.2832); ctx.fill();
    } else if (j === 1) { /* tea: a leaf */
      ctx.beginPath(); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-9, -8, 8, -9); ctx.quadraticCurveTo(8, 8, -8, 8); ctx.closePath();
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, 9); ctx.lineTo(4, -4); ctx.stroke();
    } else if (j === 2) { /* silk: a bolt of cloth */
      ctx.beginPath(); ctx.ellipse(-5, 0, 4, 8, 0, 0, 6.2832); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(5, -8); ctx.quadraticCurveTo(10, -3, 6, 1); ctx.quadraticCurveTo(2, 6, 9, 9); ctx.lineTo(-5, 8); ctx.stroke();
    } else { /* gems: a cut stone */
      ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(-5, -8); ctx.lineTo(5, -8); ctx.lineTo(9, -3); ctx.lineTo(0, 9); ctx.closePath();
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(9, -3); ctx.moveTo(-2, -8); ctx.lineTo(-3, -3); ctx.lineTo(0, 9); ctx.lineTo(3, -3); ctx.lineTo(2, -8); ctx.stroke();
    }
    ctx.restore();
  }
  function coinIcon(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = GOLD; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 6.2832); ctx.lineWidth = Math.max(1, r * 0.22); ctx.strokeStyle = '#b8862a'; ctx.stroke();
  }
  function ship(ctx, x, y, s, face, tilt, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || 0); ctx.scale(face < 0 ? -s : s, s);
    TA.glow(ctx, 0, 0, 26, col || CY, 0.35);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, 1); ctx.lineTo(15, 1); ctx.quadraticCurveTo(12, 9, 6, 9); ctx.lineTo(-9, 9); ctx.quadraticCurveTo(-13, 7, -15, 1); ctx.closePath();
    ctx.fillStyle = '#121a36'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = col || CY; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1, 1); ctx.lineTo(-1, -19); ctx.lineWidth = 2; ctx.strokeStyle = '#cfd6ff'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, -18); ctx.quadraticCurveTo(12, -9, 11, -2); ctx.lineTo(1, -2); ctx.closePath();
    ctx.fillStyle = rgba(PINK, 0.85); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-3, -15); ctx.lineTo(-11, -3); ctx.lineTo(-3, -3); ctx.closePath();
    ctx.fillStyle = rgba(VIO, 0.85); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1, -19); ctx.lineTo(5, -22); ctx.lineTo(-1, -24); ctx.fillStyle = GOLD; ctx.fill();
    ctx.restore();
  }
  function evIcon(ctx, e, x, y, t) {
    var col = EV[e.type].col;
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.2832); ctx.fillStyle = 'rgba(8,10,18,0.85)'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = col; ctx.stroke();
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (e.type === 'storm') {
      ctx.fillStyle = '#9fb7ff';
      ctx.beginPath(); ctx.arc(-3, -2, 4, 0, 6.2832); ctx.arc(2.5, -3, 4.5, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1, 1); ctx.lineTo(-2, 6); ctx.lineTo(1, 6); ctx.lineTo(-1, 10); ctx.strokeStyle = GOLD; ctx.stroke();
    } else if (e.type === 'festival') {
      ctx.fillStyle = GOLD; ctx.beginPath();
      for (var i = 0; i < 10; i++) { var a = i / 10 * 6.2832 - 1.5708, r = i % 2 ? 3 : 7; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
    } else {
      var up = e.type === 'shortage', gc = GOODS[e.j].col;
      ctx.strokeStyle = gc; ctx.fillStyle = gc;
      ctx.beginPath(); ctx.moveTo(0, up ? 6 : -6); ctx.lineTo(0, up ? -5 : 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5, up ? -1 : 1); ctx.lineTo(0, up ? -7 : 7); ctx.lineTo(5, up ? -1 : 1); ctx.stroke();
    }
    ctx.restore();
  }
  function arrow(ctx, x, y, dir) {
    var col = dir > 0 ? GRN : dir < 0 ? PINK : DIM;
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = col;
    ctx.beginPath();
    if (dir > 0) { ctx.moveTo(-5, 3); ctx.lineTo(0, -4); ctx.lineTo(5, 3); }
    else if (dir < 0) { ctx.moveTo(-5, -3); ctx.lineTo(0, 4); ctx.lineTo(5, -3); }
    else { ctx.moveTo(-4, -4); ctx.lineTo(4, 0); ctx.lineTo(-4, 4); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function button(ctx, r, label, sub, col, on, press, pulse) {
    var a = on ? 1 : 0.45, sc = press ? 0.96 : 1 + (pulse || 0) * 0.06;
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc);
    TA.rrect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 12);
    ctx.fillStyle = on ? rgba(col, press ? 0.3 : 0.16) : 'rgba(30,34,56,0.7)'; ctx.fill();
    ctx.lineWidth = on ? 2 : 1.2; ctx.strokeStyle = on ? col : 'rgba(125,135,178,0.35)'; ctx.stroke();
    ctx.globalAlpha = a;
    if (sub) {
      TA.text(ctx, label, 0, -7, 15, on ? '#fff' : DIM, 'center', '800');
      TA.text(ctx, sub, 0, 11, 11, on ? col : DIM, 'center', '700');
    } else TA.text(ctx, label, 0, 1, 16, on ? '#fff' : DIM, 'center', '800');
    ctx.restore();
  }

  /* ---------- run state ---------- */
  var S = null;
  function newRun(g) {
    var v = new Voyage(seedOf(g.rng), g.mode !== 'daily');
    S = {
      v: v, phase: 'trade', at: 0, dest: -1, good: 0, qty: 0, sail: null,
      shipX: dockX(v.port), shipY: dockY(v.port), face: 1,
      news: [], newsT: 0, pulse: [0, 0, 0, 0], press: null, rep: null,
      flyers: [], banner: '', bannerSub: '', bannerT: 0, bannerCol: GOLD, closeT: 0,
      coinFx: 0, holdFx: 0, dayFx: 0, hint: '', hintT: 0, wake: [], tut: true, lastAction: 0, endT: 0, result: null
    };
    g.setScore(v.coins);
    g.stat('day', 1); g.stat('hold', '0/' + v.cap());
    if (v.endless) banner('SEASON 1', 'Goal: ' + fmt(v.goal) + ' coins by day 30', GOLD);
    else banner("TODAY'S SEA", 'Same ports and prices for everyone', CY);
    say('Buy low here, sail, sell high there.');
  }
  function banner(t, sub, col) { S.banner = t; S.bannerSub = sub || ''; S.bannerT = 2; S.bannerCol = col || GOLD; }
  function say(msg, col) { S.news.unshift({ msg: msg, col: col || TXT, t: 0 }); if (S.news.length > 3) S.news.length = 3; S.newsT = 4; }
  function hint(msg) { S.hint = msg; S.hintT = 1.8; }
  function sync(g) {
    var v = S.v;
    g.setScore(v.coins);
    g.stat('day', v.day); g.stat('hold', v.used() + '/' + v.cap());
  }

  /* ---------- actions ---------- */
  function qtyN(j, selling) {
    var v = S.v, q = QTY[S.qty];
    if (selling) return q ? Math.min(q, v.cargo[j]) : v.cargo[j];
    return q ? q : v.maxBuy(j);
  }
  function doBuy(g, j, silentFail) {
    if (S.phase !== 'trade') return false;
    var v = S.v, n = qtyN(j, false);
    S.good = j;
    if (v.used() >= v.cap()) { if (!silentFail) { g.sfx('miss'); hint('Hold is full. Sell, or upgrade your hold.'); S.holdFx = 0.5; } return false; }
    if (v.ask(v.port, j) > v.coins) { if (!silentFail) { g.sfx('miss'); hint('Not enough coins'); S.coinFx = -0.5; } return false; }
    var r = v.buy(j, Math.max(1, n));
    if (!r.n) return false;
    S.tut = false;
    var b = buyR(j);
    g.fx.text(b.x + b.w / 2, b.y - 4, '-' + fmt(r.spent), PINK, 16);
    g.fx.burst(b.x + b.w / 2, b.y + b.h / 2, GOODS[j].col, 6 + Math.min(10, r.n), 140, 2.4, 0.4);
    S.pulse[j] = 1; S.holdFx = 0.4; S.coinFx = -0.35;
    TA.tone({ f: 520 - j * 40, f2: 300 - j * 20, d: 0.07, type: 'triangle', v: 0.16 });
    TA.tone({ noise: true, f: 1400, f2: 500, d: 0.05, v: 0.08, at: 0.02 });
    for (var i = 0; i < Math.min(4, r.n); i++) S.flyers.push({ x0: b.x + b.w / 2, y0: b.y + b.h / 2, x1: 420, y1: 22, t: -i * 0.05, d: 0.42, col: GOODS[j].col, kind: j });
    sync(g); return true;
  }
  function doSell(g, j, silentFail) {
    if (S.phase !== 'trade') return false;
    var v = S.v, n = qtyN(j, true);
    S.good = j;
    if (!v.cargo[j]) { if (!silentFail) { g.sfx('miss'); hint('No ' + GOODS[j].name.toLowerCase() + ' in your hold'); } return false; }
    var r = v.sell(j, Math.max(1, n));
    if (!r.n) return false;
    S.tut = false;
    var b = sellR(j), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    g.fx.text(cx, b.y - 4, '+' + fmt(r.earned), GOLD, 17);
    if (r.n > 1 || Math.abs(r.profit) > 0) {
      var good = r.profit > 0;
      g.fx.text(cx - 70, cy, (good ? 'profit +' : 'loss ') + fmt(r.profit), good ? GRN : RED, good && r.profit > 400 ? 20 : 15);
    }
    g.fx.burst(cx, cy, GOLD, 8 + Math.min(14, r.n), 190, 2.6, 0.5);
    var big = r.profit > Math.max(150, v.coins * 0.12);
    if (big) { g.fx.shake(5, 0.2); g.fx.ring(cx, cy, GOLD, 90, 0.4); g.buzz(25); }
    g.sfx('coin', C(Math.round(r.profit / 60), 0, 9));
    if (r.profit < 0) g.sfx('miss');
    S.pulse[j] = 1; S.holdFx = 0.4; S.coinFx = 0.5;
    for (var i = 0; i < Math.min(8, 2 + r.n); i++) S.flyers.push({ x0: cx + (Math.random() - 0.5) * 30, y0: cy, x1: 244, y1: 22, t: -i * 0.04, d: 0.5, col: GOLD, kind: -1 });
    sync(g); return true;
  }
  function doUpgrade(g) {
    if (S.phase !== 'trade') return false;
    var v = S.v, c = v.upCost();
    if (!c) { g.sfx('miss'); hint('Your hold is as big as it gets'); return false; }
    if (v.coins < c) { g.sfx('miss'); hint('Upgrade needs ' + fmt(c) + ' coins'); S.coinFx = -0.5; return false; }
    v.upgrade();
    g.sfx('power'); g.fx.ring(S.shipX, S.shipY, VIO, 70, 0.5); g.fx.burst(S.shipX, S.shipY, VIO, 18, 200, 3, 0.6);
    g.fx.text(UP_BTN.x + UP_BTN.w / 2, UP_BTN.y - 10, 'HOLD ' + v.cap(), VIO, 20); g.fx.flash(VIO, 0.12);
    S.holdFx = 1; S.tut = false;
    sync(g); return true;
  }
  function pickDest(g, p) {
    if (S.phase !== 'trade') return;
    if (p === S.v.port || p === S.dest) { S.dest = -1; g.sfx('click'); return; }
    S.dest = p; g.sfx('select'); S.tut = false;
    if (!S.v.canSail(p)) hint(S.v.names[p] + ' is too far to reach by day ' + DAYS);
  }
  function doSail(g) {
    if (S.phase !== 'trade') return false;
    var v = S.v, p = S.dest;
    if (p < 0) { g.sfx('miss'); hint('Tap a port on the map first'); return false; }
    if (!v.canSail(p)) { g.sfx('miss'); hint('Too far: you would arrive after day ' + DAYS); return false; }
    var days = v.tripDays(v.port, p);
    S.sail = { from: v.port, to: p, days: days, t: 0, dur: 0.5 + days * 0.45, done: 0, wait: false };
    S.phase = 'sail'; S.dest = -1;
    g.sfx('whoosh'); TA.tone({ f: 196, f2: 262, d: 0.3, type: 'sine', v: 0.18 });
    return true;
  }
  function doWait(g) {
    if (S.phase !== 'trade') return false;
    var v = S.v;
    if (v.day >= DAYS) { closeSeason(g); return true; }
    S.sail = { from: v.port, to: v.port, days: 1, t: 0, dur: 0.55, done: 0, wait: true };
    S.phase = 'sail'; g.sfx('tick');
    TA.tone({ f: 330, f2: 220, d: 0.2, type: 'sine', v: 0.14 });
    return true;
  }
  function passDay(g) {
    var v = S.v, out = v.stepDay();
    S.dayFx = 1;
    TA.tone({ f: 880, d: 0.04, type: 'triangle', v: 0.1 });
    out.forEach(function (o) {
      if (o.type === 'start') {
        say(v.evText(o.ev, false), EV[o.ev.type].col);
        g.fx.ring(POS[o.ev.p][0], POS[o.ev.p][1], EV[o.ev.type].col, 50, 0.6);
        if (o.ev.type === 'storm') { TA.tone({ noise: true, f: 600, f2: 120, d: 0.5, v: 0.18 }); }
        else TA.tone({ f: o.ev.type === 'glut' ? 300 : 600, f2: o.ev.type === 'glut' ? 200 : 900, d: 0.18, type: 'triangle', v: 0.13, at: 0.05 });
      }
    });
    sync(g);
  }
  function arrive(g) {
    var v = S.v, s = S.sail;
    if (!s.wait) {
      v.port = s.to; v.stats.trips++;
      g.sfx('land'); g.fx.ring(POS[s.to][0], POS[s.to][1], CY, 60, 0.5);
      g.fx.burst(POS[s.to][0], POS[s.to][1] + 6, CY, 12, 120, 2.2, 0.5);
      TA.tone({ f: TA.note(4, 392), d: 0.12, type: 'triangle', v: 0.14 }); TA.tone({ f: TA.note(7, 392), d: 0.16, type: 'triangle', v: 0.12, at: 0.08 });
      var sellable = 0;
      for (var j = 0; j < NG; j++) if (v.cargo[j] && v.bid(v.port, j) > v.avgPaid(j)) sellable++;
      if (sellable) hint('Sell here for a profit: look for green');
    }
    S.sail = null; S.phase = 'trade';
    sync(g);
    if (v.day >= DAYS) { banner('DAY ' + DAYS, 'Last day: sell, then close the season', GOLD); g.sfx('power'); }
    else if (v.day === DAYS - 3) say('3 days left. Unsold cargo sells at the dock on day 30.', GOLD);
  }
  function closeSeason(g) {
    var v = S.v, r = v.sellAll();
    if (r.earned) {
      g.fx.text(W / 2, rowY(1), 'Cargo sold +' + fmt(r.earned), GOLD, 20);
      g.sfx('coin', 6); g.fx.burst(W / 2, rowY(1), GOLD, 20, 220, 3, 0.6);
    }
    sync(g);
    S.phase = 'close'; S.closeT = 0;
    if (!v.endless) { S.result = 'done'; banner('VOYAGE DONE', fmt(v.coins) + ' coins', GOLD); return; }
    if (v.coins >= v.goal) {
      S.result = 'next';
      banner('GOAL MET!', 'Season ' + v.season + ': ' + fmt(v.coins) + ' of ' + fmt(v.goal), GRN);
      g.sfx('win'); g.fx.flash(GRN, 0.2); g.fx.shake(6, 0.3);
      for (var i = 0; i < 4; i++) g.fx.burst(60 + i * 120, 40, [GOLD, GRN, CY, PINK][i], 18, 260, 3, 0.8);
    } else {
      S.result = 'fail';
      banner('GOAL MISSED', fmt(v.coins) + ' of ' + fmt(v.goal) + ' coins', RED);
      g.fx.shake(8, 0.35); g.sfx('hurt');
    }
  }
  function finishClose(g) {
    var v = S.v;
    if (S.result === 'next') {
      var moved = v.nextSeason();
      S.phase = 'trade'; S.result = null;
      banner('SEASON ' + v.season, 'Goal: ' + fmt(v.goal) + ' coins by day 30', GOLD);
      g.sfx('power');
      if (moved >= 0) say('Trade shifts: ' + v.names[moved] + ' now makes ' + GOODS[v.produce[moved]].name.toLowerCase() + ' and wants ' + GOODS[v.demand[moved]].name.toLowerCase(), VIO);
      say('Season ' + v.season + ': storms and news come more often', DIM);
      sync(g);
      return;
    }
    S.phase = 'end';
    var st = [['Coins', fmt(v.coins)], ['Trips', v.stats.trips], ['Best sale', '+' + fmt(v.stats.bestTrade)], ['Hold', v.cap()]];
    if (v.endless) st.unshift(['Seasons', v.season - (S.result === 'fail' ? 1 : 0)]);
    g.over({
      title: v.endless ? 'Voyage over' : 'Day 30 closed',
      message: v.endless ? 'Season ' + v.season + ' goal was ' + fmt(v.goal) + ' coins. You had ' + fmt(v.coins) + '.' : 'You turned ' + START_COINS + ' coins into ' + fmt(v.coins) + '.',
      stats: st, delay: 300
    });
  }

  /* ---------- update ---------- */
  function animate(g, dt) {
    if (!S) return;
    S.at += dt;
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.newsT > 0) S.newsT -= dt;
    if (S.hintT > 0) S.hintT -= dt;
    for (var j = 0; j < NG; j++) if (S.pulse[j] > 0) S.pulse[j] = Math.max(0, S.pulse[j] - dt * 4);
    if (S.coinFx > 0) S.coinFx = Math.max(0, S.coinFx - dt * 2); else if (S.coinFx < 0) S.coinFx = Math.min(0, S.coinFx + dt * 2);
    if (S.holdFx > 0) S.holdFx = Math.max(0, S.holdFx - dt * 2);
    if (S.dayFx > 0) S.dayFx = Math.max(0, S.dayFx - dt * 3);
    for (var i = S.flyers.length - 1; i >= 0; i--) {
      var f = S.flyers[i]; f.t += dt;
      if (f.t >= f.d) { S.flyers.splice(i, 1); if (f.kind < 0) TA.tone({ f: 1500 + Math.random() * 400, d: 0.03, type: 'square', v: 0.04 }); }
    }
    if (S.flyers.length > 40) S.flyers.splice(0, S.flyers.length - 40);
    for (i = S.wake.length - 1; i >= 0; i--) { S.wake[i].t += dt; if (S.wake[i].t > 1.2) S.wake.splice(i, 1); }
  }
  function update(g, dt) {
    animate(g, dt);
    var v = S.v;
    if (S.phase === 'sail') {
      var s = S.sail;
      s.t += dt;
      var k = C(s.t / s.dur, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      var ax = dockX(s.from), ay = dockY(s.from), bx = dockX(s.to), by = dockY(s.to);
      if (s.wait) { S.shipX = ax + Math.sin(k * 6.28) * 6; S.shipY = ay; }
      else {
        var mx = (ax + bx) / 2 + (by - ay) * 0.12, my = (ay + by) / 2 - (bx - ax) * 0.12;
        var px = (1 - e) * (1 - e) * ax + 2 * (1 - e) * e * mx + e * e * bx, py = (1 - e) * (1 - e) * ay + 2 * (1 - e) * e * my + e * e * by;
        if (Math.abs(px - S.shipX) > 0.05) S.face = px > S.shipX ? 1 : -1;
        S.shipX = px; S.shipY = py;
        if (S.wake.length < 30 && Math.random() < 0.5) S.wake.push({ x: px - S.face * 12, y: py + 6, t: 0 });
        if (Math.random() < 0.25) g.fx.spray(px - S.face * 14, py + 6, rgba(CY, 0.8), 1, S.face > 0 ? Math.PI : 0, 1.2, 40, 0);
      }
      var due = Math.min(s.days, Math.floor(k * s.days + 0.0001 + (k >= 1 ? 1 : 0)));
      while (s.done < due && s.done < s.days) { s.done++; passDay(g); }
      if (k >= 1) { while (s.done < s.days) { s.done++; passDay(g); } arrive(g); }
    } else if (S.phase === 'close') {
      S.closeT += dt;
      if (S.closeT > 1.7) finishClose(g);
    } else if (S.phase === 'trade') {
      var bob = Math.sin(S.at * 2.2) * 1.5;
      S.shipX = dockX(v.port); S.shipY = dockY(v.port) + bob;
      if (S.rep && g.ptr.down) {
        S.rep.t += dt;
        if (S.rep.t > 0.45) {
          S.rep.n += dt;
          while (S.rep.n > 0.11) {
            S.rep.n -= 0.11;
            var ok = S.rep.kind === 'buy' ? doBuy(g, S.rep.j, true) : doSell(g, S.rep.j, true);
            if (!ok) { S.rep = null; break; }
          }
        }
      } else S.rep = null;
    }
  }

  /* ---------- drawing ---------- */
  function drawTopBar(g, ctx) {
    var v = S.v;
    var dsc = 1 + S.dayFx * 0.25;
    ctx.save(); ctx.translate(16, 22); ctx.scale(dsc, dsc);
    TA.text(ctx, 'DAY', 0, -1, 12, DIM, 'left', '800');
    TA.text(ctx, String(v.day), 32, 0, 24, v.day >= DAYS - 3 ? GOLD : '#fff', 'left', '900');
    ctx.font = '900 24px ' + FONT;
    TA.text(ctx, '/' + DAYS, 34 + ctx.measureText(String(v.day)).width, 2, 13, DIM, 'left', '800');
    ctx.restore();
    var cs = 1 + Math.abs(S.coinFx) * 0.3, ccol = S.coinFx > 0.05 ? GOLD : S.coinFx < -0.05 ? PINK : '#fff';
    ctx.save(); ctx.translate(244, 22); ctx.scale(cs, cs);
    coinIcon(ctx, -8, 0, 9);
    TA.text(ctx, fmt(v.coins), 6, 1, 24, ccol, 'left', '900');
    ctx.restore();
    var hs = 1 + S.holdFx * 0.25, full = v.used() >= v.cap();
    ctx.save(); ctx.translate(W - 16, 22); ctx.scale(hs, hs);
    TA.text(ctx, v.used() + '/' + v.cap(), 0, 1, 20, full ? GOLD : '#fff', 'right', '900');
    ctx.font = '900 20px ' + FONT;
    TA.text(ctx, 'HOLD', -ctx.measureText(v.used() + '/' + v.cap()).width - 6, 0, 12, DIM, 'right', '800');
    ctx.restore();
    /* goal bar */
    var bx = 16, bw = W - 32, by = 46;
    TA.rrect(ctx, bx, by - 6, bw, 12, 6); ctx.fillStyle = 'rgba(30,36,66,0.9)'; ctx.fill();
    if (v.endless) {
      var k = C(v.coins / v.goal, 0, 1);
      if (k > 0.02) { TA.rrect(ctx, bx, by - 6, bw * k, 12, 6); ctx.fillStyle = k >= 1 ? GRN : rgba(GOLD, 0.85); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
      ctx.font = '800 10px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var lab = 'SEASON ' + v.season + '  ·  GOAL ' + fmt(v.goal) + (k >= 1 ? '  ✓' : '');
      ctx.strokeText(lab, W / 2, by + 0.5); ctx.fillStyle = '#fff'; ctx.fillText(lab, W / 2, by + 0.5);
    } else {
      var dk = (v.day - 1) / (DAYS - 1);
      TA.rrect(ctx, bx, by - 6, Math.max(12, bw * dk), 12, 6); ctx.fillStyle = rgba(CY, 0.6); ctx.fill();
      TA.text(ctx, "TODAY'S SEA  ·  " + (DAYS - v.day) + ' DAYS LEFT', W / 2, by + 0.5, 10, '#fff', 'center', '800');
    }
  }
  function drawMap(g, ctx) {
    var v = S.v, t = S.at, p, i;
    /* waves */
    ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (i = 0; i < WAVES.length; i++) {
      var w = WAVES[i], a = 0.12 + 0.12 * Math.sin(t * 1.3 + w.ph);
      ctx.strokeStyle = 'rgba(53,217,242,' + a.toFixed(3) + ')';
      var ox = Math.sin(t * 0.6 + w.ph) * 3;
      ctx.beginPath(); ctx.arc(w.x + ox, w.y, w.s, 3.6, 5.8); ctx.stroke();
    }
    /* wake */
    for (i = 0; i < S.wake.length; i++) {
      var wk = S.wake[i];
      ctx.globalAlpha = C(1 - wk.t / 1.2, 0, 1) * 0.6;
      ctx.strokeStyle = CY; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(wk.x, wk.y, 2 + wk.t * 8, 0, 6.2832); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* faint routes from the ship's port */
    var here = v.port, trade = S.phase === 'trade';
    if (trade) {
      ctx.setLineDash([3, 7]); ctx.lineWidth = 1.2;
      for (p = 0; p < NP; p++) {
        if (p === here || p === S.dest) continue;
        ctx.strokeStyle = v.canSail(p) ? 'rgba(207,214,255,0.16)' : 'rgba(255,107,139,0.1)';
        ctx.beginPath(); ctx.moveTo(POS[here][0], POS[here][1]); ctx.lineTo(POS[p][0], POS[p][1]); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    /* chosen route */
    var dst = S.phase === 'sail' && !S.sail.wait ? S.sail.to : trade ? S.dest : -1;
    if (dst >= 0) {
      var from = S.phase === 'sail' ? S.sail.from : here, ok = S.phase === 'sail' || v.canSail(dst);
      var ax = POS[from][0], ay = POS[from][1], bx = POS[dst][0], by = POS[dst][1];
      var mx = (ax + bx) / 2 + (by - ay) * 0.12, my = (ay + by) / 2 - (bx - ax) * 0.12;
      ctx.save();
      ctx.strokeStyle = ok ? rgba(CY, 0.25) : rgba(RED, 0.2); ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
      ctx.setLineDash([8, 8]); ctx.lineDashOffset = -t * 30;
      ctx.strokeStyle = ok ? CY : RED; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
      ctx.restore();
      if (trade) {
        var lx = (ax + 2 * mx + bx) / 4, ly = (ay + 2 * my + by) / 4, d = v.tripDays(here, dst);
        var lab = d + (d === 1 ? ' day' : ' days');
        TA.rrect(ctx, lx - 30, ly - 12, 60, 24, 12); ctx.fillStyle = 'rgba(8,10,18,0.92)'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = ok ? CY : RED; ctx.stroke();
        TA.text(ctx, lab, lx, ly + 1, 13, ok ? CY : RED, 'center', '800');
      }
    }
    /* ports */
    var j = S.good, lo = Infinity, hi = -Infinity, loP = -1, hiP = -1;
    for (p = 0; p < NP; p++) { var bb = v.bid(p, j); if (bb < lo) { lo = bb; loP = p; } if (bb > hi) { hi = bb; hiP = p; } }
    for (p = 0; p < NP; p++) {
      var x = POS[p][0], y = POS[p][1], isHere = p === here, isDest = p === dst, reach = trade && !isHere ? v.canSail(p) : true;
      var col = isHere ? GOLD : isDest ? CY : VIO;
      TA.glow(ctx, x, y, isDest ? 34 + Math.sin(t * 5) * 4 : 26, col, isHere || isDest ? 0.55 : 0.3);
      ctx.beginPath(); ctx.arc(x, y, 12, 0, 6.2832); ctx.fillStyle = '#0b1026'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = reach ? col : 'rgba(125,135,178,0.5)'; ctx.stroke();
      /* lighthouse dot */
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.2832); ctx.fillStyle = reach ? col : DIM; ctx.fill();
      var ny = y + 24;
      ctx.font = '800 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,18,0.8)'; ctx.strokeText(v.names[p], x, ny);
      ctx.fillStyle = isHere ? GOLD : reach ? TXT : DIM; ctx.fillText(v.names[p], x, ny);
      /* price pill: what the chosen good sells for here */
      var price = v.bid(p, j), pcol = p === hiP ? GOLD : p === loP ? GRN : '#cfd6ff';
      var pw = 50, py = ny + 17;
      TA.rrect(ctx, x - pw / 2, py - 9, pw, 18, 9); ctx.fillStyle = 'rgba(8,10,18,0.85)'; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(GOODS[j].col, 0.55); ctx.stroke();
      goodIcon(ctx, j, x - pw / 2 + 10, py, 11);
      TA.text(ctx, String(price), x + 7, py + 0.5, 12, pcol, 'center', '800');
      /* days away */
      if (trade && !isHere) {
        var dd = v.tripDays(here, p);
        TA.text(ctx, dd + 'd', x + 20, y - 12, 11, reach ? (v.storm(p) || v.storm(here) ? BLU : '#aab3d6') : RED, 'left', '800');
      }
      /* events */
      var k = 0;
      for (i = 0; i < v.ev.length; i++) {
        var e = v.ev[i];
        if (e.p !== p) continue;
        var ex = x - 24 - k * 24, ey = y - 14;
        evIcon(ctx, e, ex, ey, t);
        TA.text(ctx, String(e.left), ex, ey + 17, 9, EV[e.type].col, 'center', '800');
        k++;
      }
    }
    /* storm clouds swirl */
    for (i = 0; i < v.ev.length; i++) if (v.ev[i].type === 'storm') {
      var sx = POS[v.ev[i].p][0], sy = POS[v.ev[i].p][1];
      ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = BLU; ctx.lineWidth = 2;
      for (var q = 0; q < 3; q++) { ctx.beginPath(); ctx.arc(sx, sy, 22 + q * 7, t * (1 + q * 0.3) + q, t * (1 + q * 0.3) + q + 2.2); ctx.stroke(); }
      ctx.restore();
    }
    /* ship */
    var tilt = S.phase === 'sail' && !S.sail.wait ? Math.sin(S.at * 9) * 0.08 : Math.sin(S.at * 2.2) * 0.05;
    ship(ctx, S.shipX, S.shipY - 4, 0.95, S.face, tilt, S.phase === 'sail' ? CY : GOLD);
    /* map legend */
    ctx.save(); ctx.globalAlpha = 0.9;
    ctx.font = '800 11px ' + FONT;
    var lg = GOODS[j].name + ': sell price at each port', lw = ctx.measureText(lg).width, lx0 = 262 - lw / 2;
    goodIcon(ctx, j, lx0 - 10, MAP.y + MAP.h - 12, 12);
    TA.text(ctx, lg, lx0, MAP.y + MAP.h - 12, 11, GOODS[j].col, 'left', '800');
    ctx.restore();
    /* news ticker */
    if (S.news.length && S.newsT > 0) {
      var n = S.news[0], na = C(S.newsT / 0.4, 0, 1) * C((4 - S.newsT) / 0.25, 0, 1);
      ctx.globalAlpha = na;
      ctx.font = '800 12px ' + FONT;
      var tw = Math.min(MAP.w - 30, ctx.measureText(n.msg).width + 28);
      var nx = W / 2, ny2 = MAP.y + 16 - (1 - C((4 - S.newsT) / 0.25, 0, 1)) * 10;
      TA.rrect(ctx, nx - tw / 2, ny2 - 11, tw, 22, 11); ctx.fillStyle = 'rgba(8,10,18,0.92)'; ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = rgba(n.col.length === 7 ? n.col : '#e8ecff', 0.7); ctx.stroke();
      TA.text(ctx, n.msg, nx, ny2 + 0.5, 12, n.col, 'center', '800');
      ctx.globalAlpha = 1;
    }
  }
  function drawStrip(g, ctx) {
    var v = S.v, x = STRIP.x + 6, y = STRIP.y + STRIP.h / 2;
    if (S.phase === 'sail') {
      var s = S.sail;
      TA.text(ctx, s.wait ? 'Waiting in port...' : 'Sailing to ' + v.names[s.to], x, y - 9, 15, '#fff', 'left', '800');
      TA.text(ctx, 'Day ' + v.day + (s.wait ? '' : '  ·  arrive day ' + (v.day + s.days - s.done)), x, y + 10, 12, CY, 'left', '700');
      var k = C(s.t / s.dur, 0, 1);
      TA.rrect(ctx, SAIL_BTN.x, y - 4, SAIL_BTN.w, 8, 4); ctx.fillStyle = 'rgba(30,36,66,0.9)'; ctx.fill();
      TA.rrect(ctx, SAIL_BTN.x, y - 4, Math.max(8, SAIL_BTN.w * k), 8, 4); ctx.fillStyle = CY; ctx.fill();
      return;
    }
    if (S.phase !== 'trade') {
      var ok2 = S.result !== 'fail';
      TA.text(ctx, v.endless ? 'Season ' + v.season + ' closed' : 'Voyage closed', x, y - 9, 16, ok2 ? GOLD : RED, 'left', '800');
      TA.text(ctx, v.endless ? (ok2 ? 'Goal met. A new season is coming.' : 'Goal missed by ' + fmt(v.goal - v.coins) + ' coins.') : 'Final score: ' + fmt(v.coins) + ' coins', x, y + 10, 12, '#aab3d6', 'left', '700');
      return;
    }
    var d = S.dest;
    if (d >= 0) {
      var days = v.tripDays(v.port, d), ok = v.canSail(d);
      TA.text(ctx, 'To ' + v.names[d], x, y - 9, 16, '#fff', 'left', '800');
      TA.text(ctx, ok ? days + (days === 1 ? ' day' : ' days') + '  ·  arrive day ' + (v.day + days) + (v.storm(d) || v.storm(v.port) ? '  (storm +1)' : '') : 'Too far: past day ' + DAYS, x, y + 10, 12, ok ? CY : RED, 'left', '700');
      var pr = S.press && S.press.kind === 'sail';
      button(ctx, SAIL_BTN, 'SAIL ▶', null, CY, ok, pr, ok ? 0.3 + 0.3 * Math.sin(S.at * 5) : 0);
    } else {
      TA.text(ctx, 'Docked at ' + v.names[v.port], x, y - 9, 16, GOLD, 'left', '800');
      var tip = v.day >= DAYS ? 'Last day: sell what you carry, then close.' : S.tut ? 'Tip: buy ' + GOODS[tutGood()].name.toLowerCase() + ' here, then tap a port' : 'Tap a port on the map to plan a trip.';
      TA.text(ctx, tip, x, y + 10, 12, S.tut && v.day < DAYS ? GOODS[tutGood()].col : '#aab3d6', 'left', '700');
      button(ctx, SAIL_BTN, 'SAIL ▶', null, CY, false, false, 0);
    }
  }
  function drawMarket(g, ctx) {
    var v = S.v, here = v.port, trade = S.phase === 'trade', d = trade ? S.dest : -1;
    TA.text(ctx, 'MARKET', 22, MKT_Y, 13, VIO, 'left', '900');
    TA.text(ctx, v.names[here], 88, MKT_Y, 13, GOLD, 'left', '800');
    if (d >= 0) TA.text(ctx, '→ ' + v.names[d], 212, MKT_Y, 11, CY, 'center', '800');
    for (var q = 0; q < 3; q++) {
      var r = { x: QTY_X[q] - QTY_W / 2, y: QTY_Y, w: QTY_W, h: QTY_H }, on = S.qty === q;
      TA.rrect(ctx, r.x, r.y, r.w, r.h, 13);
      ctx.fillStyle = on ? rgba(VIO, 0.35) : 'rgba(30,36,66,0.8)'; ctx.fill();
      ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? VIO : 'rgba(139,92,246,0.3)'; ctx.stroke();
      TA.text(ctx, QTY_LBL[q], QTY_X[q], QTY_Y + QTY_H / 2 + 0.5, 12, on ? '#fff' : DIM, 'center', '800');
    }
    for (var j = 0; j < NG; j++) {
      var y0 = rowY(j), cy = y0 + ROW_H / 2 - 2, sel = S.good === j;
      if (sel) {
        TA.rrect(ctx, 14, y0 + 2, W - 28, ROW_H - 8, 12); ctx.fillStyle = rgba(GOODS[j].col, 0.07); ctx.fill();
        ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(GOODS[j].col, 0.45); ctx.stroke();
      }
      if (j > 0) { ctx.fillStyle = 'rgba(139,92,246,0.12)'; ctx.fillRect(22, y0 - 1, W - 44, 1); }
      goodIcon(ctx, j, 34, cy - 1, 20);
      TA.text(ctx, GOODS[j].name, 52, cy - 9, 15, '#fff', 'left', '800');
      ctx.font = '800 15px ' + FONT;
      arrow(ctx, 52 + ctx.measureText(GOODS[j].name).width + 10, cy - 9, v.trend(here, j));
      var held = v.cargo[j];
      if (held) {
        var avg = Math.round(v.avgPaid(j)), bidH = v.bid(here, j);
        TA.text(ctx, held + ' aboard · paid ' + avg, 52, cy + 10, 11, bidH > avg ? GRN : '#aab3d6', 'left', '700');
      } else TA.text(ctx, 'none aboard', 52, cy + 10, 11, '#5f6890', 'left', '700');
      /* there */
      if (d >= 0) {
        var there = v.bid(d, j), ask = v.ask(here, j), gain = there - ask;
        TA.text(ctx, String(there), 212, cy - 7, 15, gain > 0 ? GRN : '#8e98c4', 'center', '900');
        TA.text(ctx, gain > 0 ? '+' + gain + ' each' : 'no gain', 212, cy + 10, 10, gain > 0 ? GRN : '#5f6890', 'center', '700');
      }
      var canSell = trade && held > 0, canBuy = trade && v.used() < v.cap() && v.ask(here, j) <= v.coins;
      var pressS = S.press && S.press.kind === 'sell' && S.press.j === j, pressB = S.press && S.press.kind === 'buy' && S.press.j === j;
      var nS = qtyN(j, true), nB = qtyN(j, false);
      var subS = !trade ? '' : canSell ? (S.qty === 2 || nS > 1 ? 'x' + nS : 'each') : 'none aboard';
      var subB = !trade ? '' : canBuy ? (S.qty === 2 || nB > 1 ? 'x' + nB : 'each') : v.used() >= v.cap() ? 'hold full' : 'need coins';
      button(ctx, sellR(j), 'SELL ' + v.bid(here, j), subS, GOLD, canSell, pressS, S.pulse[j]);
      button(ctx, buyR(j), 'BUY ' + v.ask(here, j), subB, GOODS[j].col, canBuy, pressB, S.pulse[j]);
    }
  }
  function drawBottom(g, ctx) {
    var v = S.v, trade = S.phase === 'trade', c = v.upCost();
    var canUp = trade && c && v.coins >= c;
    button(ctx, UP_BTN, c ? 'HOLD ' + v.cap() + ' → ' + HOLDS[v.holdLv + 1] : 'HOLD MAXED', c ? 'upgrade · ' + fmt(c) + ' coins' : v.cap() + ' crates', VIO, canUp, S.press && S.press.kind === 'up', canUp ? 0.15 + 0.15 * Math.sin(S.at * 4) : 0);
    var last = v.day >= DAYS;
    button(ctx, WAIT_BTN, last ? 'CLOSE SEASON ▶' : 'WAIT 1 DAY', last ? 'cargo sells at this dock' : 'prices drift, news comes', last ? GOLD : BLU, trade, S.press && S.press.kind === 'wait', last && trade ? 0.4 + 0.4 * Math.sin(S.at * 5) : 0);
  }
  function draw(g, ctx) {
    ctx.drawImage(background(ctx), 0, 0, W, H);
    if (!S) return;
    drawTopBar(g, ctx);
    drawMap(g, ctx);
    drawStrip(g, ctx);
    drawMarket(g, ctx);
    drawBottom(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    for (var i = 0; i < S.flyers.length; i++) {
      var f = S.flyers[i]; if (f.t < 0) continue;
      var k = TA.ease(f.t / f.d), x = TA.lerp(f.x0, f.x1, k), y = TA.lerp(f.y0, f.y1, k) - Math.sin(k * 3.14) * 40;
      ctx.globalAlpha = 1 - Math.max(0, k - 0.8) * 5;
      if (f.kind < 0) coinIcon(ctx, x, y, 5); else goodIcon(ctx, f.kind, x, y, 12);
    }
    ctx.globalAlpha = 1;
    if (S.hintT > 0 && S.hint) {
      /* short help line: sits over the market header for a moment */
      ctx.globalAlpha = C(S.hintT / 0.3, 0, 1);
      ctx.font = '800 13px ' + FONT;
      var tw = Math.min(W - 24, ctx.measureText(S.hint).width + 30), hy = MKT_Y;
      TA.rrect(ctx, W / 2 - tw / 2, hy - 14, tw, 28, 14); ctx.fillStyle = 'rgba(8,10,18,0.96)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = GOLD; ctx.stroke();
      TA.text(ctx, S.hint, W / 2, hy + 0.5, 13, GOLD, 'center', '800');
      ctx.globalAlpha = 1;
    }
    if (S.tut && S.phase === 'trade' && S.bannerT <= 0) {
      /* first-turn nudge: glow the BUY button of the best first deal */
      var best = tutGood(), b = buyR(best), a = 0.6 + 0.4 * Math.sin(S.at * 5);
      ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.strokeStyle = GOODS[best].col;
      TA.rrect(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 15); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (S.bannerT > 0) {
      var ba = C(S.bannerT / 0.35, 0, 1) * C((2 - S.bannerT) / 0.12, 0, 1), sc = 1 + Math.max(0, S.bannerT - 1.85) * 2;
      var by = MAP.y + MAP.h / 2;
      ctx.globalAlpha = ba;
      ctx.fillStyle = 'rgba(6,8,18,0.7)'; ctx.fillRect(0, by - 46, W, 92);
      ctx.save(); ctx.translate(W / 2, by - 10); ctx.scale(sc, sc);
      ctx.font = '900 36px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.strokeText(S.banner, 0, 0);
      ctx.fillStyle = S.bannerCol; ctx.fillText(S.banner, 0, 0);
      ctx.restore();
      if (S.bannerSub) TA.text(ctx, S.bannerSub, W / 2, by + 24, 15, TXT, 'center', '700');
      ctx.globalAlpha = 1;
    }
  }

  /* the good with the most to gain on a first trip from here */
  function tutGood() {
    var v = S.v, best = 0, bs = -1;
    for (var j = 0; j < NG; j++) {
      var hi = 0;
      for (var p = 0; p < NP; p++) if (p !== v.port) hi = Math.max(hi, v.bid(p, j));
      var sc = v.maxBuy(j) * (hi - v.ask(v.port, j));
      if (sc > bs) { bs = sc; best = j; }
    }
    return best;
  }

  /* ---------- input ---------- */
  function portAt(x, y) {
    var best = -1, bd = 34;
    for (var p = 0; p < NP; p++) { var d = TA.dist(x, y, POS[p][0], POS[p][1] + 10); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function hitAt(x, y) {
    if (inR(SAIL_BTN, x, y, 4)) return { kind: 'sail' };
    if (inR(UP_BTN, x, y, 4)) return { kind: 'up' };
    if (inR(WAIT_BTN, x, y, 4)) return { kind: 'wait' };
    for (var q = 0; q < 3; q++) if (inR({ x: QTY_X[q] - QTY_W / 2, y: QTY_Y, w: QTY_W, h: QTY_H }, x, y, 5)) return { kind: 'qty', q: q };
    for (var j = 0; j < NG; j++) {
      if (inR(sellR(j), x, y, 3)) return { kind: 'sell', j: j };
      if (inR(buyR(j), x, y, 3)) return { kind: 'buy', j: j };
      if (x < SELL_BTN.x - 4 && y >= rowY(j) && y < rowY(j) + ROW_H) return { kind: 'row', j: j };
    }
    if (y > MAP.y && y < MAP.y + MAP.h) { var p = portAt(x, y); if (p >= 0) return { kind: 'port', p: p }; }
    return null;
  }
  function act(g, h) {
    if (!h) return;
    if (h.kind === 'sail') doSail(g);
    else if (h.kind === 'up') doUpgrade(g);
    else if (h.kind === 'wait') doWait(g);
    else if (h.kind === 'qty') { S.qty = h.q; g.sfx('click'); }
    else if (h.kind === 'sell') doSell(g, h.j);
    else if (h.kind === 'buy') doBuy(g, h.j);
    else if (h.kind === 'row') { if (S.good !== h.j) { S.good = h.j; g.sfx('blip'); } }
    else if (h.kind === 'port') pickDest(g, h.p);
  }
  function cycleDest(g, dir) {
    var v = S.v, p = S.dest < 0 ? v.port : S.dest;
    for (var n = 0; n < NP; n++) { p = (p + dir + NP) % NP; if (p !== v.port) break; }
    pickDest(g, p);
  }

  if (/[?&]debug\b/.test(location.search)) {
    window.__portTrader = {
      S: function () { return S; },
      Voyage: Voyage, GOODS: GOODS, HOLDS: HOLDS, HOLD_COST: HOLD_COST, BASE_DAYS: BASE_DAYS, POS: POS, DAYS: DAYS, goalFor: goalFor, START_COINS: START_COINS,
      geo: { sellR: sellR, buyR: buyR, SAIL_BTN: SAIL_BTN, UP_BTN: UP_BTN, WAIT_BTN: WAIT_BTN, QTY_X: QTY_X, QTY_Y: QTY_Y, rowY: rowY, MAP: MAP },
      buy: function (j) { return doBuy(TA.current, j); }, sell: function (j) { return doSell(TA.current, j); },
      sail: function (p) { pickDest(TA.current, p); return doSail(TA.current); }, wait: function () { return doWait(TA.current); }, upgrade: function () { return doUpgrade(TA.current); }
    };
  }

  TA.run({
    slug: 'port-trader', width: W, height: H, maxScale: 1.25,
    coach: false,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A voyage of 30-day seasons. Meet each season\'s coin goal to sail on.' },
      { id: 'daily', label: "Today's run", hint: 'One 30-day season on today\'s seeded sea: the same ports, prices and news for everyone.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { animate(g, dt); if (S && S.phase === 'trade') { S.shipX = dockX(S.v.port); S.shipY = dockY(S.v.port) + Math.sin(S.at * 2.2) * 1.5; } },
    down: function (g, p) {
      var h = hitAt(p.x, p.y);
      S.press = h && (h.kind === 'sell' || h.kind === 'buy' || h.kind === 'sail' || h.kind === 'up' || h.kind === 'wait') ? h : null;
      act(g, h);
      if (h && (h.kind === 'sell' || h.kind === 'buy')) S.rep = { kind: h.kind, j: h.j, t: 0, n: 0 };
    },
    up: function () { S.press = null; S.rep = null; },
    key: function (g, k) {
      if (k === 'ArrowUp') { S.good = (S.good + NG - 1) % NG; g.sfx('blip'); }
      else if (k === 'ArrowDown') { S.good = (S.good + 1) % NG; g.sfx('blip'); }
      else if (k === 'ArrowLeft' || k === 'KeyA') cycleDest(g, -1);
      else if (k === 'ArrowRight' || k === 'KeyD') cycleDest(g, 1);
      else if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3' || k === 'Digit4') { S.good = +k.slice(5) - 1; g.sfx('blip'); }
      else if (k === 'KeyB' || k === 'Equal' || k === 'NumpadAdd') doBuy(g, S.good);
      else if (k === 'KeyS' || k === 'Minus' || k === 'NumpadSubtract') doSell(g, S.good);
      else if (k === 'KeyQ' || k === 'KeyX') { S.qty = (S.qty + 1) % 3; g.sfx('click'); }
      else if (k === 'KeyU') doUpgrade(g);
      else if (k === 'KeyW') doWait(g);
      else if (k === 'Space' || k === 'Enter') { if (S.dest >= 0) doSail(g); else hint('Pick a port with the arrow keys first'); }
    }
  });
})();
