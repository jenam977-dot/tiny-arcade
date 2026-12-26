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
  var C = TA.clamp, W = 400, H = 720;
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
  /* the sea chart the trip lengths come from (the screen draws it smaller, see POS) */
  var POS0 = [[80, 124], [206, 96], [392, 116], [116, 278], [252, 206], [396, 282]];
  var BASE_DAYS = [];
  (function () {
    for (var a = 0; a < NP; a++) {
      BASE_DAYS.push([]);
      for (var b = 0; b < NP; b++) {
        var d = Math.hypot(POS0[a][0] - POS0[b][0], POS0[a][1] - POS0[b][1]);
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

  /* ---------- layout: a 400x720 portrait screen, every control 44 px or more ---------- */
  var TOP_H = 58;
  var MAP = { x: 8, y: 60, w: 384, h: 258 };
  /* ports drawn on the map (the trip lengths come from POS0, the rules' own chart) */
  var POS = POS0.map(function (p) { return [MAP.x + (p[0] - 8) * MAP.w / 464, MAP.y + (p[1] - 66) * MAP.h / 270]; });
  function dockX(p) { return POS[p][0] + 21; }
  function dockY(p) { return POS[p][1] - 4; }
  var HEAD_Y = 330;                                   /* market header / guide line */
  var ROW_Y = 344, ROW_H = 48;                        /* four goods, one row each: tap to pick */
  var SLD = { x0: 60, x1: 340, y: 560, top: 538, bot: 584 };   /* the one buy / sell slider */
  var GO_BTN = { x: 14, y: 590, w: 372, h: 48 };      /* do the trade the slider shows */
  var BOT_Y = 648, BOT_H = 58;
  var UP_BTN = { x: 10, y: BOT_Y, w: 118, h: BOT_H }, WAIT_BTN = { x: 136, y: BOT_Y, w: 118, h: BOT_H }, SAIL_BTN = { x: 262, y: BOT_Y, w: 128, h: BOT_H };
  function rowY(j) { return ROW_Y + j * ROW_H; }
  function rowR(j) { return { x: 12, y: rowY(j), w: W - 24, h: ROW_H - 4 }; }
  function inR(r, x, y, pad) { pad = pad || 0; return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  function fmt(n) { n = Math.round(n); var s = String(Math.abs(n)), o = ''; while (s.length > 3) { o = ',' + s.slice(-3) + o; s = s.slice(0, -3); } return (n < 0 ? '-' : '') + s + o; }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  function fit(ctx, str, x, y, size, maxW, col, align, weight) {
    var sz = size; ctx.font = (weight || '800') + ' ' + sz + 'px ' + FONT;
    while (sz > 12 && ctx.measureText(str).width > maxW) { sz -= 0.5; ctx.font = (weight || '800') + ' ' + sz + 'px ' + FONT; }
    TA.text(ctx, str, x, y, sz, col, align || 'center', weight || '800');
  }

  /* ---------- cached background: sea, islands, panels ---------- */
  var bgCanvas = null, bgR = 0;
  var WAVES = [];
  (function () {
    var r = TA.rng(4242);
    for (var i = 0; i < 40; i++) WAVES.push({ x: MAP.x + 14 + r() * (MAP.w - 28), y: MAP.y + 14 + r() * (MAP.h - 28), ph: r() * 6.28, s: 5 + r() * 5 });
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
    TA.rrect(x, MAP.x, MAP.y, MAP.w, MAP.h, 16);
    var sg = x.createRadialGradient(W / 2, MAP.y + MAP.h / 2, 30, W / 2, MAP.y + MAP.h / 2, 280);
    sg.addColorStop(0, '#0f2147'); sg.addColorStop(1, '#0a1128');
    x.fillStyle = sg; x.fill();
    x.save(); TA.rrect(x, MAP.x, MAP.y, MAP.w, MAP.h, 16); x.clip();
    x.strokeStyle = 'rgba(77,141,255,0.08)'; x.lineWidth = 1;
    for (var gx = MAP.x + 24; gx < MAP.x + MAP.w; gx += 48) { x.beginPath(); x.moveTo(gx, MAP.y); x.lineTo(gx, MAP.y + MAP.h); x.stroke(); }
    for (var gy = MAP.y + 26; gy < MAP.y + MAP.h; gy += 52) { x.beginPath(); x.moveTo(MAP.x, gy); x.lineTo(MAP.x + MAP.w, gy); x.stroke(); }
    var IS = [[0, -2, 6, 20], [1, 4, -7, 18], [2, -6, 4, 21], [3, 6, -4, 20], [4, -4, 6, 19], [5, 2, -6, 20]];
    IS.forEach(function (s, i) {
      var px = POS[s[0]][0] + s[1], py = POS[s[0]][1] + s[2];
      island(x, x, px, py, s[3] + 11, 77 + i * 13);
      x.fillStyle = 'rgba(53,217,242,0.07)'; x.fill();
      island(x, x, px, py, s[3], 77 + i * 13);
      var ig = x.createLinearGradient(px, py - s[3], px, py + s[3]); ig.addColorStop(0, '#1d3b3a'); ig.addColorStop(1, '#12252c');
      x.fillStyle = ig; x.fill(); x.lineWidth = 1.6; x.strokeStyle = 'rgba(163,230,53,0.35)'; x.stroke();
      /* palms */
      x.strokeStyle = 'rgba(163,230,53,0.55)'; x.lineWidth = 1.4;
      for (var k = 0; k < 2; k++) { var tx = px - 12 + k * 26, ty = py + 3 - k * 4; x.beginPath(); x.moveTo(tx, ty + 6); x.quadraticCurveTo(tx + 1, ty, tx + 3, ty - 4); x.stroke(); x.beginPath(); x.arc(tx + 3, ty - 5, 3.2, Math.PI, 0); x.stroke(); }
    });
    [[276, 182, 8, 5], [140, 178, 6, 9], [252, 286, 5, 11]].forEach(function (s) {
      island(x, x, s[0], s[1], s[2], s[3]); x.fillStyle = '#16262f'; x.fill(); x.strokeStyle = 'rgba(53,217,242,0.25)'; x.lineWidth = 1.2; x.stroke();
    });
    x.translate(MAP.x + MAP.w - 26, MAP.y + 26);
    x.strokeStyle = 'rgba(139,92,246,0.35)'; x.lineWidth = 1.2;
    x.beginPath(); x.arc(0, 0, 12, 0, 6.2832); x.stroke();
    x.fillStyle = 'rgba(139,92,246,0.5)';
    x.beginPath(); x.moveTo(0, -16); x.lineTo(3.5, 0); x.lineTo(0, 16); x.lineTo(-3.5, 0); x.closePath(); x.fill();
    x.restore();
    TA.rrect(x, MAP.x, MAP.y, MAP.w, MAP.h, 16); x.lineWidth = 1.5; x.strokeStyle = 'rgba(77,141,255,0.35)'; x.stroke();
    /* market panel */
    TA.rrect(x, 8, HEAD_Y - 16, W - 16, GO_BTN.y + GO_BTN.h - HEAD_Y + 24, 16); x.fillStyle = 'rgba(16,20,40,0.9)'; x.fill();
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
    var sc = press ? 0.96 : 1 + (pulse || 0) * 0.05;
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc);
    TA.rrect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 14);
    ctx.fillStyle = on ? rgba(col, press ? 0.34 : 0.18) : 'rgba(30,34,56,0.75)'; ctx.fill();
    ctx.lineWidth = on ? 2.2 : 1.2; ctx.strokeStyle = on ? col : 'rgba(125,135,178,0.35)'; ctx.stroke();
    if (sub) {
      fit(ctx, label, 0, -9, 16, r.w - 14, on ? '#fff' : DIM, 'center', '900');
      fit(ctx, sub, 0, 12, 12, r.w - 12, on ? col : DIM, 'center', '700');
    } else fit(ctx, label, 0, 1, 17, r.w - 16, on ? '#fff' : DIM, 'center', '900');
    ctx.restore();
  }

  /* ---------- run state ---------- */
  var S = null;
  function newRun(g) {
    var v = new Voyage(seedOf(g.rng), g.mode !== 'daily');
    S = {
      v: v, phase: 'trade', at: 0, dest: -1, good: 0, amt: 0, drag: false, sail: null,
      shipX: dockX(v.port), shipY: dockY(v.port), face: 1,
      news: [], newsT: 0, pulse: [0, 0, 0, 0], press: null,
      flyers: [], banner: '', bannerSub: '', bannerT: 0, bannerCol: GOLD, closeT: 0,
      coinFx: 0, holdFx: 0, dayFx: 0, hint: '', hintT: 0, wake: [], endT: 0, result: null,
      coinShow: v.coins, guide: TA.store.get('tinyarcade_plays_port-trader', 0) <= 3, guided: false, firstSale: false, gAt: null
    };
    g.setScore(v.coins);
    g.stat('day', 1); g.stat('hold', '0/' + v.cap());
    if (v.endless) banner('SEASON 1', 'Goal: ' + fmt(v.goal) + ' coins by day 30', GOLD);
    else banner("TODAY'S SEA", 'Same ports, prices and news for everyone', CY);
    setGood(tutGood());
  }
  /* a title for every season cleared: something to sail for */
  var RANKS = ['Deckhand', 'Trader', 'Merchant', 'Captain', 'Fleet Owner', 'Harbour Master', 'Sea Baron', 'Trade Prince', 'Ocean Legend'];
  function rankOf(cleared) { return cleared <= 0 ? RANKS[0] : cleared < RANKS.length ? RANKS[cleared] : RANKS[RANKS.length - 1] + ' ' + (cleared - RANKS.length + 2); }
  function banner(t, sub, col) { S.banner = t; S.bannerSub = sub || ''; S.bannerT = 2.4; S.bannerCol = col || GOLD; }
  function say(msg, col) { S.news.unshift({ msg: msg, col: col || TXT, t: 0 }); if (S.news.length > 3) S.news.length = 3; S.newsT = 4.5; }
  function hint(msg) { S.hint = msg; S.hintT = 2.2; }
  function sync(g) {
    var v = S.v;
    g.setScore(v.coins);
    g.stat('day', v.day); g.stat('hold', v.used() + '/' + v.cap());
  }

  /* ---------- the slider: left sells what you carry, right buys ---------- */
  var SCX = (SLD.x0 + SLD.x1) / 2;
  function lim(j) { var v = S.v; return { sell: v.cargo[j], buy: S.phase === 'trade' ? v.maxBuy(j) : 0 }; }
  function defaultAmt(j) {
    var v = S.v, c = v.cargo[j], mb = v.maxBuy(j);
    if (c > 0 && v.bid(v.port, j) > v.avgPaid(j)) return -c;
    if (mb > 0) return mb;
    return c > 0 ? -c : 0;
  }
  function setGood(j) { S.good = j; S.amt = defaultAmt(j); }
  function amtToX(a) {
    var L = lim(S.good);
    if (a > 0) return L.buy ? SCX + 14 + (SLD.x1 - SCX - 14) * a / L.buy : SCX;
    if (a < 0) return L.sell ? SCX - 14 - (SCX - 14 - SLD.x0) * (-a) / L.sell : SCX;
    return SCX;
  }
  function xToAmt(x) {
    var L = lim(S.good);
    if (x > SCX + 10 && L.buy) return C(Math.round((x - SCX - 14) / (SLD.x1 - SCX - 14) * L.buy), 1, L.buy);
    if (x < SCX - 10 && L.sell) return -C(Math.round((SCX - 14 - x) / (SCX - 14 - SLD.x0) * L.sell), 1, L.sell);
    return 0;
  }
  function clampAmt() { var L = lim(S.good); S.amt = C(S.amt, -L.sell, L.buy); }

  /* ---------- actions ---------- */
  function doBuy(g, j, n) {
    if (S.phase !== 'trade') return false;
    var v = S.v;
    if (S.good !== j) setGood(j);
    if (v.used() >= v.cap()) { g.sfx('miss'); hint('Hold is full. Sell, or upgrade your hold.'); S.holdFx = 0.5; return false; }
    if (v.ask(v.port, j) > v.coins) { g.sfx('miss'); hint('Not enough coins for ' + GOODS[j].name.toLowerCase()); S.coinFx = -0.5; return false; }
    var r = v.buy(j, Math.max(1, n));
    if (!r.n) return false;
    var cx = GO_BTN.x + GO_BTN.w / 2, cy = GO_BTN.y;
    g.fx.text(cx, cy - 6, '-' + fmt(r.spent) + ' coins', PINK, 17);
    g.fx.burst(cx, GO_BTN.y + GO_BTN.h / 2, GOODS[j].col, 8 + Math.min(12, r.n), 170, 2.6, 0.45);
    S.pulse[j] = 1; S.holdFx = 0.5; S.coinFx = -0.4;
    TA.tone({ f: 520 - j * 40, f2: 300 - j * 20, d: 0.08, type: 'triangle', v: 0.16 });
    TA.tone({ noise: true, f: 1400, f2: 500, d: 0.06, v: 0.09, at: 0.02 });
    for (var i = 0; i < Math.min(6, r.n); i++) S.flyers.push({ x0: cx + (i - 2.5) * 16, y0: cy + 20, x1: S.shipX, y1: S.shipY - 6, t: -i * 0.06, d: 0.55, col: GOODS[j].col, kind: j, land: 'ship' });
    sync(g); S.amt = defaultAmt(j); return true;
  }
  function doSell(g, j, n) {
    if (S.phase !== 'trade') return false;
    var v = S.v;
    if (S.good !== j) setGood(j);
    if (!v.cargo[j]) { g.sfx('miss'); hint('No ' + GOODS[j].name.toLowerCase() + ' in your hold'); return false; }
    var r = v.sell(j, Math.max(1, n));
    if (!r.n) return false;
    var cx = GO_BTN.x + GO_BTN.w / 2, cy = GO_BTN.y;
    g.fx.text(cx, cy - 6, '+' + fmt(r.earned) + ' coins', GOLD, 19);
    var good = r.profit > 0;
    if (r.profit !== 0) g.fx.text(cx, cy - 30, (good ? 'profit +' : 'loss ') + fmt(r.profit), good ? GRN : RED, good && r.profit > 400 ? 22 : 16);
    g.fx.burst(cx, GO_BTN.y + GO_BTN.h / 2, GOLD, 10 + Math.min(16, r.n), 210, 2.8, 0.55);
    var big = r.profit > Math.max(150, v.coins * 0.12);
    if (big) { g.fx.shake(5, 0.2); g.fx.ring(cx, GO_BTN.y + 24, GOLD, 120, 0.45); g.buzz(25); }
    g.sfx('coin', C(Math.round(r.profit / 60), 0, 9));
    if (r.profit < 0) g.sfx('miss');
    S.pulse[j] = 1; S.holdFx = 0.4; S.coinFx = 0.6;
    for (var i = 0; i < Math.min(10, 3 + r.n); i++) S.flyers.push({ x0: cx + (Math.random() - 0.5) * 120, y0: cy + 22, x1: W / 2 - 30, y1: 20, t: -i * 0.045, d: 0.55, col: GOLD, kind: -1 });
    if (good && !S.firstSale) {
      S.firstSale = true;
      if (S.guide) { S.guided = true; say('First profit! Keep buying low and selling high.', GRN); g.fx.flash(GRN, 0.12); TA.sfx('win'); }
    }
    sync(g); S.amt = defaultAmt(j); return true;
  }
  function doTrade(g) {
    if (S.phase !== 'trade') return false;
    clampAmt();
    if (S.amt > 0) return doBuy(g, S.good, S.amt);
    if (S.amt < 0) return doSell(g, S.good, -S.amt);
    g.sfx('miss'); hint(S.v.cargo[S.good] ? 'Slide left to sell, right to buy' : 'Slide right to choose how many to buy');
    return false;
  }
  function doUpgrade(g) {
    if (S.phase !== 'trade') return false;
    var v = S.v, c = v.upCost();
    if (!c) { g.sfx('miss'); hint('Your hold is as big as it gets'); return false; }
    if (v.coins < c) { g.sfx('miss'); hint('A bigger hold costs ' + fmt(c) + ' coins'); S.coinFx = -0.5; return false; }
    v.upgrade();
    g.sfx('power'); g.fx.ring(S.shipX, S.shipY, VIO, 70, 0.5); g.fx.burst(S.shipX, S.shipY, VIO, 18, 200, 3, 0.6);
    g.fx.text(UP_BTN.x + UP_BTN.w / 2, UP_BTN.y - 12, 'HOLD ' + v.cap(), VIO, 20); g.fx.flash(VIO, 0.12);
    S.holdFx = 1;
    sync(g); clampAmt(); return true;
  }
  function pickDest(g, p) {
    if (S.phase !== 'trade') return;
    if (p === S.v.port || p === S.dest) { S.dest = -1; g.sfx('click'); return; }
    S.dest = p; g.sfx('select');
    TA.tone({ f: 660, d: 0.05, type: 'triangle', v: 0.08, at: 0.05 });
    if (!S.v.canSail(p)) hint(S.v.names[p] + ' is too far to reach by day ' + DAYS);
  }
  function doSail(g) {
    if (S.phase !== 'trade') return false;
    var v = S.v, p = S.dest;
    if (p < 0) { g.sfx('miss'); hint('Tap a port on the map first'); return false; }
    if (!v.canSail(p)) { g.sfx('miss'); hint('Too far: you would arrive after day ' + DAYS); return false; }
    var days = v.tripDays(v.port, p);
    S.sail = { from: v.port, to: p, days: days, t: 0, dur: 0.7 + days * 0.5, done: 0, wait: false };
    S.phase = 'sail'; S.dest = -1; S.drag = false;
    g.sfx('whoosh'); TA.tone({ f: 196, f2: 262, d: 0.3, type: 'sine', v: 0.18 }); TA.tone({ f: 294, d: 0.25, type: 'triangle', v: 0.1, at: 0.18 });
    return true;
  }
  function doWait(g) {
    if (S.phase !== 'trade') return false;
    var v = S.v;
    if (v.day >= DAYS) { closeSeason(g); return true; }
    S.sail = { from: v.port, to: v.port, days: 1, t: 0, dur: 0.6, done: 0, wait: true };
    S.phase = 'sail'; S.drag = false; g.sfx('tick');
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
      g.fx.burst(POS[s.to][0], POS[s.to][1] + 6, CY, 14, 130, 2.2, 0.5);
      TA.tone({ f: TA.note(4, 392), d: 0.12, type: 'triangle', v: 0.14 }); TA.tone({ f: TA.note(7, 392), d: 0.16, type: 'triangle', v: 0.12, at: 0.08 });
    }
    S.sail = null; S.phase = 'trade';
    /* line up the best sale here, so selling is one tap */
    var bj = -1, bp = 0;
    for (var j = 0; j < NG; j++) if (v.cargo[j]) { var pr = (v.bid(v.port, j) - v.avgPaid(j)) * v.cargo[j]; if (pr > bp) { bp = pr; bj = j; } }
    if (bj >= 0) { setGood(bj); if (!s.wait) hint('Sell ' + GOODS[bj].name.toLowerCase() + ' here for about +' + fmt(bp)); }
    else clampAmt();
    sync(g);
    if (v.day >= DAYS) { banner('DAY ' + DAYS, 'Last day: sell, then close the season', GOLD); g.sfx('power'); }
    else if (v.day === DAYS - 3) say('3 days left. Unsold cargo sells at the dock on day 30.', GOLD);
  }
  function closeSeason(g) {
    var v = S.v, r = v.sellAll();
    if (r.earned) {
      g.fx.text(W / 2, rowY(0) - 6, 'Cargo sold +' + fmt(r.earned), GOLD, 20);
      g.sfx('coin', 6); g.fx.burst(W / 2, rowY(1), GOLD, 20, 220, 3, 0.6);
    }
    sync(g);
    S.phase = 'close'; S.closeT = 0; S.drag = false;
    if (!v.endless) { S.result = 'done'; g.sfx('win'); return; }
    if (v.coins >= v.goal) {
      S.result = 'next';
      g.sfx('win'); g.fx.flash(GRN, 0.2); g.fx.shake(6, 0.3);
      for (var i = 0; i < 5; i++) g.fx.burst(50 + i * 75, 420 + (i % 2) * 40, [GOLD, GRN, CY, PINK, VIO][i], 18, 260, 3, 0.8);
    } else {
      S.result = 'fail';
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
      sync(g); clampAmt();
      return;
    }
    S.phase = 'end';
    var st = [['Coins', fmt(v.coins)], ['Trips', v.stats.trips], ['Best sale', '+' + fmt(v.stats.bestTrade)], ['Hold', v.cap()]];
    if (v.endless) { st.unshift(['Seasons', v.season - (S.result === 'fail' ? 1 : 0)]); st[st.length - 1] = ['Rank', rankOf(v.season - (S.result === 'fail' ? 1 : 0))]; }
    g.over({
      title: v.endless ? 'Voyage over' : 'Day 30 closed',
      message: v.endless ? 'Season ' + v.season + ' goal was ' + fmt(v.goal) + ' coins. You had ' + fmt(v.coins) + ', ' + fmt(Math.max(0, v.goal - v.coins)) + ' short. Rank: ' + rankOf(v.season - 1) + '.' : 'You turned ' + START_COINS + ' coins into ' + fmt(v.coins) + '.',
      stats: st, delay: 300
    });
  }

  /* ---------- the guided first trade (first runs only) ---------- */
  function guideNow() {
    if (!S.guide || S.guided || S.phase !== 'trade' || S.bannerT > 0.6) return null;
    var v = S.v, here = v.port, j;
    if (v.used() > 0) {
      var sj = -1, sp = 0;
      for (j = 0; j < NG; j++) if (v.cargo[j] && v.bid(here, j) > v.avgPaid(j)) { var p = v.bid(here, j) - v.avgPaid(j); if (p > sp) { sp = p; sj = j; } }
      if (sj >= 0) {
        if (S.good !== sj) return { step: 4, txt: 'Step 4 · Tap ' + GOODS[sj].name + ': it sells for a profit here', r: rowR(sj) };
        if (S.amt >= 0) return { step: 4, txt: 'Step 4 · Slide left to sell your ' + GOODS[sj].name.toLowerCase(), r: { x: SLD.x0 - 12, y: SLD.top, w: SCX - SLD.x0, h: SLD.bot - SLD.top } };
        return { step: 4, txt: 'Step 4 · Tap SELL to cash in', r: GO_BTN };
      }
      var cj = 0; for (j = 0; j < NG; j++) if (v.cargo[j] > v.cargo[cj]) cj = j;
      var best = -1, bb = 0;
      for (var q = 0; q < NP; q++) if (q !== here && v.canSail(q) && v.bid(q, cj) > bb) { bb = v.bid(q, cj); best = q; }
      if (best < 0) return null;
      if (S.dest !== best) return { step: 2, txt: 'Step 2 · Tap ' + v.names[best] + ': ' + GOODS[cj].name.toLowerCase() + ' sells for ' + bb + ' there', port: best };
      return { step: 3, txt: 'Step 3 · Tap SAIL to set off', r: SAIL_BTN };
    }
    j = tutGood();
    if (S.good !== j) return { step: 1, txt: 'Step 1 · Tap ' + GOODS[j].name + ': cheap here, dearer elsewhere', r: rowR(j) };
    if (S.amt <= 0) return { step: 1, txt: 'Step 1 · Slide right to buy ' + GOODS[j].name.toLowerCase(), r: { x: SCX, y: SLD.top, w: SLD.x1 - SCX + 12, h: SLD.bot - SLD.top } };
    return { step: 1, txt: 'Step 1 · Tap BUY to load your ship', r: GO_BTN };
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
    var cv = S.v.coins;
    S.coinShow += (cv - S.coinShow) * Math.min(1, dt * 7);
    if (Math.abs(cv - S.coinShow) < 0.6) S.coinShow = cv;
    for (var i = S.flyers.length - 1; i >= 0; i--) {
      var f = S.flyers[i]; f.t += dt;
      if (f.t >= f.d) {
        S.flyers.splice(i, 1);
        if (f.kind < 0) TA.tone({ f: 1500 + Math.random() * 400, d: 0.03, type: 'square', v: 0.04 });
        else TA.tone({ noise: true, f: 700, f2: 200, d: 0.04, v: 0.05 });
      }
    }
    if (S.flyers.length > 50) S.flyers.splice(0, S.flyers.length - 50);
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
        if (S.wake.length < 36 && Math.random() < 0.6) S.wake.push({ x: px - S.face * 12, y: py + 6, t: 0 });
        if (Math.random() < 0.3) g.fx.spray(px - S.face * 14, py + 6, rgba(CY, 0.8), 1, S.face > 0 ? Math.PI : 0, 1.2, 40, 0);
      }
      var due = Math.min(s.days, Math.floor(k * s.days + 0.0001 + (k >= 1 ? 1 : 0)));
      while (s.done < due && s.done < s.days) { s.done++; passDay(g); }
      if (k >= 1) { while (s.done < s.days) { s.done++; passDay(g); } arrive(g); }
    } else if (S.phase === 'close') {
      S.closeT += dt;
      if (S.closeT > 2.6) finishClose(g);
    } else if (S.phase === 'trade') {
      var bob = Math.sin(S.at * 2.2) * 1.5;
      if (!S.upTold && v.upCost() && v.coins >= v.upCost() && S.hintT <= 0) { S.upTold = true; hint('You can afford a bigger hold: tap HOLD'); TA.tone({ f: 784, d: 0.1, type: 'triangle', v: 0.1 }); }
      S.shipX = dockX(v.port); S.shipY = dockY(v.port) + bob;
      if (!S.drag) clampAmt();
    }
  }

  /* ---------- drawing ---------- */
  function drawTopBar(g, ctx) {
    var v = S.v;
    var dsc = 1 + S.dayFx * 0.25;
    ctx.save(); ctx.translate(14, 21); ctx.scale(dsc, dsc);
    TA.text(ctx, 'DAY', 0, 0, 12, DIM, 'left', '800');
    TA.text(ctx, String(v.day), 30, 0, 24, v.day >= DAYS - 3 ? GOLD : '#fff', 'left', '900');
    ctx.font = '900 24px ' + FONT;
    TA.text(ctx, '/' + DAYS, 32 + ctx.measureText(String(v.day)).width, 3, 13, DIM, 'left', '800');
    ctx.restore();
    var cs = 1 + Math.abs(S.coinFx) * 0.3, ccol = S.coinFx > 0.05 ? GOLD : S.coinFx < -0.05 ? PINK : '#fff';
    ctx.save(); ctx.translate(W / 2 - 34, 21); ctx.scale(cs, cs);
    coinIcon(ctx, -6, 0, 10);
    TA.text(ctx, fmt(S.coinShow), 10, 1, 24, ccol, 'left', '900');
    ctx.restore();
    var hs = 1 + S.holdFx * 0.25, full = v.used() >= v.cap();
    ctx.save(); ctx.translate(W - 14, 21); ctx.scale(hs, hs);
    TA.text(ctx, v.used() + '/' + v.cap(), 0, 1, 20, full ? GOLD : '#fff', 'right', '900');
    ctx.font = '900 20px ' + FONT;
    TA.text(ctx, 'HOLD', -ctx.measureText(v.used() + '/' + v.cap()).width - 6, 0, 12, DIM, 'right', '800');
    ctx.restore();
    var bx = 12, bw = W - 24, by = 45;
    TA.rrect(ctx, bx, by - 8, bw, 16, 8); ctx.fillStyle = 'rgba(30,36,66,0.95)'; ctx.fill();
    if (v.endless) {
      var k = C(v.coins / v.goal, 0, 1);
      if (k > 0.02) { TA.rrect(ctx, bx, by - 8, bw * k, 16, 8); ctx.fillStyle = k >= 1 ? GRN : rgba(GOLD, 0.85); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
      ctx.font = '900 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var lab = 'SEASON ' + v.season + '  ·  GOAL ' + fmt(v.goal) + (k >= 1 ? '  ✓' : '  ·  ' + (DAYS - v.day) + ' DAYS LEFT');
      ctx.strokeText(lab, W / 2, by + 0.5); ctx.fillStyle = '#fff'; ctx.fillText(lab, W / 2, by + 0.5);
    } else {
      var dk = (v.day - 1) / (DAYS - 1);
      TA.rrect(ctx, bx, by - 8, Math.max(16, bw * dk), 16, 8); ctx.fillStyle = rgba(CY, 0.6); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3;
      ctx.font = '900 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var lb2 = "TODAY'S SEA  ·  " + (DAYS - v.day) + ' DAYS LEFT';
      ctx.strokeText(lb2, W / 2, by + 0.5); ctx.fillStyle = '#fff'; ctx.fillText(lb2, W / 2, by + 0.5);
    }
  }
  function drawMap(g, ctx, gd) {
    var v = S.v, t = S.at, p, i;
    ctx.save(); TA.rrect(ctx, MAP.x, MAP.y, MAP.w, MAP.h, 16); ctx.clip();
    /* rolling waves */
    ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    for (i = 0; i < WAVES.length; i++) {
      var w = WAVES[i], a = 0.12 + 0.12 * Math.sin(t * 1.3 + w.ph);
      ctx.strokeStyle = 'rgba(53,217,242,' + a.toFixed(3) + ')';
      var ox = ((t * 6 + w.ph * 20) % 40) - 20;
      ctx.beginPath(); ctx.arc(w.x + ox, w.y, w.s, 3.6, 5.8); ctx.stroke();
    }
    /* lighthouse beams sweep from every port */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (p = 0; p < NP; p++) {
      var ang = t * 0.9 + p * 1.3, bxx = POS[p][0], byy = POS[p][1];
      var gr = ctx.createRadialGradient(bxx, byy, 4, bxx, byy, 70);
      gr.addColorStop(0, rgba(p === v.port ? GOLD : VIO, 0.22)); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(bxx, byy); ctx.arc(bxx, byy, 70, ang - 0.18, ang + 0.18); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* wake */
    for (i = 0; i < S.wake.length; i++) {
      var wk = S.wake[i];
      ctx.globalAlpha = C(1 - wk.t / 1.2, 0, 1) * 0.6;
      ctx.strokeStyle = CY; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(wk.x, wk.y, 2 + wk.t * 9, 0, 6.2832); ctx.stroke();
    }
    ctx.globalAlpha = 1;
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
        TA.rrect(ctx, lx - 32, ly - 13, 64, 26, 13); ctx.fillStyle = 'rgba(8,10,18,0.94)'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = ok ? CY : RED; ctx.stroke();
        TA.text(ctx, lab, lx, ly + 1, 13, ok ? CY : RED, 'center', '800');
      }
    }
    var j = S.good, lo = Infinity, hi = -Infinity, loP = -1, hiP = -1;
    for (p = 0; p < NP; p++) { var bb = v.bid(p, j); if (bb < lo) { lo = bb; loP = p; } if (bb > hi) { hi = bb; hiP = p; } }
    for (p = 0; p < NP; p++) {
      var x = POS[p][0], y = POS[p][1], isHere = p === here, isDest = p === dst, reach = trade && !isHere ? v.canSail(p) : true;
      var col = isHere ? GOLD : isDest ? CY : VIO, gl = gd && gd.port === p;
      if (gl) { ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); ctx.beginPath(); ctx.arc(x, y + 10, 30 + Math.sin(t * 6) * 3, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1; }
      TA.glow(ctx, x, y, isDest ? 32 + Math.sin(t * 5) * 4 : 24, col, isHere || isDest ? 0.55 : 0.3);
      ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.2832); ctx.fillStyle = '#0b1026'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = reach ? col : 'rgba(125,135,178,0.5)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 3.6 + (isHere ? Math.sin(t * 4) : 0), 0, 6.2832); ctx.fillStyle = reach ? col : DIM; ctx.fill();
      var ny = y + 21;
      ctx.font = '800 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,18,0.85)'; ctx.strokeText(v.names[p], x, ny);
      ctx.fillStyle = isHere ? GOLD : reach ? TXT : DIM; ctx.fillText(v.names[p], x, ny);
      var price = v.bid(p, j), pcol = p === hiP ? GOLD : p === loP ? GRN : '#cfd6ff';
      var pw = 52, py = ny + 17;
      TA.rrect(ctx, x - pw / 2, py - 10, pw, 20, 10); ctx.fillStyle = 'rgba(8,10,18,0.88)'; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(GOODS[j].col, 0.55); ctx.stroke();
      goodIcon(ctx, j, x - pw / 2 + 10, py, 11);
      TA.text(ctx, String(price), x + 8, py + 0.5, 13, pcol, 'center', '800');
      if (trade && !isHere) {
        var dd = v.tripDays(here, p);
        TA.text(ctx, dd + 'd', x + 16, y - 13, 12, reach ? (v.storm(p) || v.storm(here) ? BLU : '#b4bddf') : RED, 'left', '800');
      }
      var kk = 0;
      for (i = 0; i < v.ev.length; i++) {
        var ev = v.ev[i];
        if (ev.p !== p) continue;
        var ex = x - 23 - kk * 24, ey = y - 12;
        evIcon(ctx, ev, ex, ey, t);
        TA.text(ctx, ev.left + 'd', ex, ey + 18, 12, EV[ev.type].col, 'center', '800');
        kk++;
      }
    }
    for (i = 0; i < v.ev.length; i++) if (v.ev[i].type === 'storm') {
      var sx = POS[v.ev[i].p][0], sy = POS[v.ev[i].p][1];
      ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = BLU; ctx.lineWidth = 2;
      for (var q = 0; q < 3; q++) { ctx.beginPath(); ctx.arc(sx, sy, 22 + q * 7, t * (1 + q * 0.3) + q, t * (1 + q * 0.3) + q + 2.2); ctx.stroke(); }
      ctx.restore();
    }
    var tilt = S.phase === 'sail' && !S.sail.wait ? Math.sin(S.at * 9) * 0.09 : Math.sin(S.at * 2.2) * 0.05;
    ship(ctx, S.shipX, S.shipY - 4, 0.95 + Math.min(0.25, v.holdLv * 0.03), S.face, tilt, S.phase === 'sail' ? CY : GOLD);
    ctx.restore();
  }
  function drawMarket(g, ctx, gd) {
    var v = S.v, here = v.port, trade = S.phase === 'trade', d = trade ? S.dest : -1, j, t = S.at;
    /* header line: help first, then the guide, the news, or where you are */
    var hx = 22, hw = W - 44;
    if (S.hintT > 0 && S.hint) {
      ctx.globalAlpha = C(S.hintT / 0.3, 0, 1);
      fit(ctx, S.hint, W / 2, HEAD_Y, 14, hw, GOLD, 'center', '800');
      ctx.globalAlpha = 1;
    } else if (gd) {
      fit(ctx, gd.txt, W / 2, HEAD_Y, 14, hw, GOLD, 'center', '900');
    } else if (S.newsT > 0 && S.news.length) {
      var n = S.news[0];
      ctx.globalAlpha = C(S.newsT / 0.4, 0, 1);
      fit(ctx, '📣 ' + n.msg, W / 2, HEAD_Y, 13, hw, n.col, 'center', '800');
      ctx.globalAlpha = 1;
    } else if (S.phase === 'sail') {
      var s = S.sail, k = C(s.t / s.dur, 0, 1);
      fit(ctx, s.wait ? 'Waiting a day in ' + v.names[here] + '...' : 'Sailing to ' + v.names[s.to] + '  ·  arrive day ' + (v.day + s.days - s.done), hx, HEAD_Y - 2, 14, 250, CY, 'left', '800');
      TA.rrect(ctx, 286, HEAD_Y - 5, 92, 8, 4); ctx.fillStyle = 'rgba(30,36,66,0.9)'; ctx.fill();
      TA.rrect(ctx, 286, HEAD_Y - 5, Math.max(8, 92 * k), 8, 4); ctx.fillStyle = CY; ctx.fill();
    } else {
      TA.text(ctx, 'MARKET', hx, HEAD_Y, 13, VIO, 'left', '900');
      fit(ctx, v.names[here], 92, HEAD_Y, 13, 120, GOLD, 'left', '800');
      TA.text(ctx, d >= 0 ? 'price in ' + v.names[d] : 'best price out there', W - 22, HEAD_Y, 12, d >= 0 ? CY : DIM, 'right', '800');
    }
    /* goods rows */
    for (j = 0; j < NG; j++) {
      var r = rowR(j), y0 = r.y, cy = y0 + r.h / 2, sel = S.good === j, ghl = gd && gd.r === undefined ? false : gd && gd.r && gd.r.y === r.y && gd.r.h === r.h;
      TA.rrect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fillStyle = sel ? rgba(GOODS[j].col, 0.12 + S.pulse[j] * 0.15) : 'rgba(255,255,255,0.025)'; ctx.fill();
      ctx.lineWidth = sel ? 2 : 1; ctx.strokeStyle = sel ? rgba(GOODS[j].col, 0.8) : 'rgba(139,92,246,0.18)'; ctx.stroke();
      goodIcon(ctx, j, 34, cy - 1, 21);
      TA.text(ctx, GOODS[j].name, 54, cy - 9, 15, '#fff', 'left', '900');
      ctx.font = '900 15px ' + FONT;
      arrow(ctx, 54 + ctx.measureText(GOODS[j].name).width + 10, cy - 9, v.trend(here, j));
      var held = v.cargo[j];
      if (held) {
        var avg = Math.round(v.avgPaid(j)), bidH = v.bid(here, j);
        TA.text(ctx, held + ' aboard · paid ' + avg, 54, cy + 10, 12, bidH > avg ? GRN : '#aab3d6', 'left', '700');
      } else TA.text(ctx, 'none aboard', 54, cy + 10, 12, '#6f78a2', 'left', '700');
      TA.text(ctx, 'buy ' + v.ask(here, j), 238, cy - 9, 13, GOODS[j].col, 'center', '800');
      TA.text(ctx, 'sell ' + v.bid(here, j), 238, cy + 10, 13, '#cfd6ff', 'center', '800');
      if (d >= 0) {
        var there = v.bid(d, j), ask = v.ask(here, j), gain = there - ask;
        TA.text(ctx, String(there), W - 26, cy - 9, 16, gain > 0 ? GRN : '#8e98c4', 'right', '900');
        TA.text(ctx, gain > 0 ? '+' + gain + ' each' : 'no gain', W - 26, cy + 10, 12, gain > 0 ? GRN : '#6f78a2', 'right', '700');
      } else {
        var hi = 0, hp = -1;
        for (var p = 0; p < NP; p++) if (p !== here && v.bid(p, j) > hi) { hi = v.bid(p, j); hp = p; }
        TA.text(ctx, String(hi), W - 26, cy - 9, 15, hi > v.ask(here, j) ? GRN : '#8e98c4', 'right', '900');
        fit(ctx, hp >= 0 ? v.names[hp] : '', W - 26, cy + 10, 12, 74, '#8f98c0', 'right', '700');
      }
    }
    /* the slider */
    var L = lim(S.good), on = trade && (L.sell > 0 || L.buy > 0), gc = GOODS[S.good].col;
    var ty = SLD.y, kx = amtToX(S.amt);
    ctx.globalAlpha = on ? 1 : 0.45;
    TA.text(ctx, 'SELL', SLD.x0 - 32, ty, 12, L.sell ? GOLD : DIM, 'center', '900');
    TA.text(ctx, 'BUY', SLD.x1 + 32, ty, 12, L.buy ? gc : DIM, 'center', '900');
    TA.rrect(ctx, SLD.x0, ty - 6, SLD.x1 - SLD.x0, 12, 6); ctx.fillStyle = 'rgba(30,36,66,0.95)'; ctx.fill();
    if (!L.sell) { TA.rrect(ctx, SLD.x0, ty - 6, SCX - SLD.x0, 12, 6); ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fill(); }
    if (!L.buy) { TA.rrect(ctx, SCX, ty - 6, SLD.x1 - SCX, 12, 6); ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.fill(); }
    if (S.amt > 0) { TA.rrect(ctx, SCX, ty - 6, kx - SCX, 12, 6); ctx.fillStyle = rgba(gc, 0.75); ctx.fill(); }
    if (S.amt < 0) { TA.rrect(ctx, kx, ty - 6, SCX - kx, 12, 6); ctx.fillStyle = rgba(GOLD, 0.75); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(SCX - 1, ty - 10, 2, 20);
    for (var tk = 1; tk <= 3; tk++) { ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(SCX + (SLD.x1 - SCX) * tk / 4, ty - 3, 1.5, 6); ctx.fillRect(SCX - (SCX - SLD.x0) * tk / 4, ty - 3, 1.5, 6); }
    TA.glow(ctx, kx, ty, 30, S.amt < 0 ? GOLD : gc, 0.5);
    ctx.beginPath(); ctx.arc(kx, ty, 15 + (S.drag ? 2 : 0), 0, 6.2832); ctx.fillStyle = '#0b1026'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = S.amt < 0 ? GOLD : S.amt > 0 ? gc : '#cfd6ff'; ctx.stroke();
    TA.text(ctx, S.amt ? String(Math.abs(S.amt)) : '0', kx, ty + 0.5, 13, '#fff', 'center', '900');
    ctx.globalAlpha = 1;
    /* the trade button */
    var nm = GOODS[S.good].name.toUpperCase(), lab, sub = null, bc = gc, act = trade && S.amt !== 0;
    if (!trade) { lab = S.phase === 'sail' ? 'AT SEA' : 'SEASON CLOSED'; }
    else if (S.amt > 0) { lab = 'BUY ' + S.amt + ' ' + nm; sub = 'costs ' + fmt(v.quoteBuy(here, S.good, S.amt)) + ' coins'; }
    else if (S.amt < 0) {
      var nn = -S.amt, earn = v.quoteSell(here, S.good, nn), pr2 = Math.round(earn - v.avgPaid(S.good) * nn);
      lab = 'SELL ' + nn + ' ' + nm; sub = '+' + fmt(earn) + ' coins  ·  ' + (pr2 >= 0 ? 'profit +' + fmt(pr2) : 'loss ' + fmt(pr2)); bc = GOLD;
    } else lab = L.buy || L.sell ? 'SLIDE TO BUY OR SELL' : v.used() >= v.cap() ? 'HOLD FULL' : 'NOT ENOUGH COINS';
    button(ctx, GO_BTN, lab, sub, bc, act, S.press && S.press.kind === 'go', act && gd && gd.r === GO_BTN ? 0.4 + 0.4 * Math.sin(t * 6) : 0);
  }
  function drawBottom(g, ctx, gd) {
    var v = S.v, trade = S.phase === 'trade', c = v.upCost(), t = S.at;
    var canUp = trade && c && v.coins >= c;
    button(ctx, UP_BTN, c ? 'HOLD → ' + HOLDS[v.holdLv + 1] : 'HOLD MAX', c ? fmt(c) + ' coins' : v.cap() + ' crates', VIO, canUp, S.press && S.press.kind === 'up', canUp ? 0.15 + 0.15 * Math.sin(t * 4) : 0);
    var last = v.day >= DAYS;
    button(ctx, WAIT_BTN, last ? 'CLOSE ▶' : 'WAIT', last ? 'end the season' : '1 day passes', last ? GOLD : BLU, trade, S.press && S.press.kind === 'wait', last && trade ? 0.4 + 0.4 * Math.sin(t * 5) : 0);
    var d = S.dest, ok = trade && d >= 0 && v.canSail(d);
    var ssub = d >= 0 ? v.names[d] + ' · ' + v.tripDays(v.port, d) + 'd' : 'tap a port';
    button(ctx, SAIL_BTN, 'SAIL ▶', ssub, CY, ok, S.press && S.press.kind === 'sail', ok ? 0.3 + 0.3 * Math.sin(t * 5) : 0);
  }
  function drawCloseCard(g, ctx) {
    if (S.phase !== 'close' && S.phase !== 'end') return;
    var v = S.v, k = C(S.closeT / 0.3, 0, 1), sc = 0.85 + 0.15 * TA.ease(k), ok = S.result !== 'fail';
    var title = !v.endless ? 'VOYAGE DONE' : ok ? 'SEASON ' + v.season + ' CLEAR!' : 'GOAL MISSED';
    var col = !v.endless ? CY : ok ? GRN : RED;
    ctx.save(); ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(6,8,18,0.82)'; ctx.fillRect(8, HEAD_Y - 16, W - 16, GO_BTN.y + GO_BTN.h - HEAD_Y + 24);
    ctx.translate(W / 2, 470); ctx.scale(sc, sc);
    TA.rrect(ctx, -170, -96, 340, 192, 20); ctx.fillStyle = 'rgba(16,20,40,0.97)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke();
    fit(ctx, title, 0, -58, 30, 310, col, 'center', '900');
    coinIcon(ctx, -64, -12, 12);
    TA.text(ctx, fmt(S.coinShow), -44, -11, 28, '#fff', 'left', '900');
    if (v.endless) {
      TA.text(ctx, (ok ? 'goal ' : 'needed ') + fmt(v.goal), 0, 22, 15, ok ? GRN : RED, 'center', '800');
      if (ok) {
        TA.text(ctx, 'New rank: ' + rankOf(v.season), 0, 48, 16, GOLD, 'center', '900');
        TA.text(ctx, 'Season ' + (v.season + 1) + ' goal: ' + fmt(goalFor(v.season + 1)), 0, 74, 13, DIM, 'center', '700');
      } else {
        TA.text(ctx, fmt(v.goal - v.coins) + ' short', 0, 48, 14, DIM, 'center', '700');
        TA.text(ctx, 'Rank: ' + rankOf(v.season - 1), 0, 74, 14, GOLD, 'center', '800');
      }
    } else TA.text(ctx, 'from ' + START_COINS + ' coins on day 1', 0, 22, 15, CY, 'center', '800');
    ctx.restore();
  }
  function draw(g, ctx) {
    ctx.drawImage(background(ctx), 0, 0, W, H);
    if (!S) return;
    var gd = g.state() === 'play' ? guideNow() : null;
    S.gAt = gd;
    drawTopBar(g, ctx);
    drawMap(g, ctx, gd);
    drawMarket(g, ctx, gd);
    drawBottom(g, ctx, gd);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawCloseCard(g, ctx);   /* above the floating sale texts */
    for (var i = 0; i < S.flyers.length; i++) {
      var f = S.flyers[i]; if (f.t < 0) continue;
      var k = TA.ease(f.t / f.d), x = TA.lerp(f.x0, f.x1, k), y = TA.lerp(f.y0, f.y1, k) - Math.sin(k * 3.14) * 60;
      ctx.globalAlpha = 1 - Math.max(0, k - 0.85) * 6;
      if (f.kind < 0) coinIcon(ctx, x, y, 6); else goodIcon(ctx, f.kind, x, y, 14);
    }
    ctx.globalAlpha = 1;
    /* the guide's pointer: a pulsing ring around the next thing to tap */
    var gd = S.gAt;
    if (gd && gd.r) {
      var a = 0.55 + 0.45 * Math.sin(S.at * 6), r = gd.r;
      ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.strokeStyle = GOLD;
      TA.rrect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 16); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    /* season banner: over the top bar, never over the map */
    if (S.bannerT > 0) {
      var ba = C(S.bannerT / 0.35, 0, 1) * C((2.4 - S.bannerT) / 0.12, 0, 1), sc = 1 + Math.max(0, S.bannerT - 2.25) * 2;
      ctx.globalAlpha = ba;
      ctx.fillStyle = 'rgba(6,8,18,0.96)'; ctx.fillRect(0, 0, W, TOP_H);
      ctx.fillStyle = S.bannerCol; ctx.fillRect(0, TOP_H - 3, W, 3);
      ctx.save(); ctx.translate(W / 2, 20); ctx.scale(sc, sc);
      fit(ctx, S.banner, 0, 0, 24, W - 30, S.bannerCol, 'center', '900');
      ctx.restore();
      if (S.bannerSub) fit(ctx, S.bannerSub, W / 2, 43, 14, W - 30, TXT, 'center', '700');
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
    var best = -1, bd = 36;
    for (var p = 0; p < NP; p++) { var d = TA.dist(x, y, POS[p][0], POS[p][1] + 12); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function onSlider(x, y) { return y >= SLD.top && y <= SLD.bot && x >= SLD.x0 - 46 && x <= SLD.x1 + 46; }
  function hitAt(x, y) {
    if (inR(SAIL_BTN, x, y, 3)) return { kind: 'sail' };
    if (inR(UP_BTN, x, y, 3)) return { kind: 'up' };
    if (inR(WAIT_BTN, x, y, 3)) return { kind: 'wait' };
    if (inR(GO_BTN, x, y, 3)) return { kind: 'go' };
    if (onSlider(x, y)) return { kind: 'slider' };
    for (var j = 0; j < NG; j++) if (inR(rowR(j), x, y, 2)) return { kind: 'row', j: j };
    if (y > MAP.y && y < MAP.y + MAP.h) { var p = portAt(x, y); if (p >= 0) return { kind: 'port', p: p }; }
    return null;
  }
  function slideTo(g, x) {
    if (S.phase !== 'trade') return;
    var a = x < SLD.x0 - 8 ? -lim(S.good).sell : x > SLD.x1 + 8 ? lim(S.good).buy : xToAmt(x);
    if (a !== S.amt) { S.amt = a; TA.tone({ f: 500 + Math.min(900, Math.abs(a) * 22), d: 0.025, type: 'triangle', v: 0.06 }); }
  }
  function act(g, h, p) {
    if (!h) return;
    if (h.kind === 'sail') doSail(g);
    else if (h.kind === 'up') doUpgrade(g);
    else if (h.kind === 'wait') doWait(g);
    else if (h.kind === 'go') doTrade(g);
    else if (h.kind === 'slider') { S.drag = S.phase === 'trade'; slideTo(g, p.x); }
    else if (h.kind === 'row') { if (S.phase === 'trade' && S.good !== h.j) { setGood(h.j); g.sfx('blip'); } else if (S.good !== h.j) { S.good = h.j; g.sfx('blip'); } }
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
      Voyage: Voyage, GOODS: GOODS, HOLDS: HOLDS, HOLD_COST: HOLD_COST, BASE_DAYS: BASE_DAYS, POS: POS, POS0: POS0, DAYS: DAYS, goalFor: goalFor, START_COINS: START_COINS,
      geo: { rowR: rowR, GO_BTN: GO_BTN, SLD: SLD, SCX: SCX, SAIL_BTN: SAIL_BTN, UP_BTN: UP_BTN, WAIT_BTN: WAIT_BTN, MAP: MAP, HEAD_Y: HEAD_Y, amtToX: amtToX },
      guide: function () { return S.gAt; }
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
      S.press = h && (h.kind === 'go' || h.kind === 'sail' || h.kind === 'up' || h.kind === 'wait') ? h : null;
      act(g, h, p);
    },
    move: function (g, p) { if (S.drag && g.ptr.down) slideTo(g, p.x); },
    up: function () { S.press = null; S.drag = false; },
    key: function (g, k) {
      if (k === 'ArrowUp') { setGood((S.good + NG - 1) % NG); g.sfx('blip'); }
      else if (k === 'ArrowDown') { setGood((S.good + 1) % NG); g.sfx('blip'); }
      else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        if (S.phase !== 'trade') return;
        var L = lim(S.good), na = C(S.amt + (k === 'ArrowLeft' ? -1 : 1), -L.sell, L.buy);
        if (na !== S.amt) { S.amt = na; TA.tone({ f: 500 + Math.min(900, Math.abs(na) * 22), d: 0.03, type: 'triangle', v: 0.07 }); } else g.sfx('miss');
      }
      else if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3' || k === 'Digit4') { setGood(+k.slice(5) - 1); g.sfx('blip'); }
      else if (k === 'Enter' || k === 'KeyT') doTrade(g);
      else if (k === 'KeyB' || k === 'Equal' || k === 'NumpadAdd') { if (S.phase === 'trade') { var mb = S.v.maxBuy(S.good); if (mb) doBuy(g, S.good, mb); else doBuy(g, S.good, 1); } }
      else if (k === 'KeyS' || k === 'Minus' || k === 'NumpadSubtract') { if (S.phase === 'trade') doSell(g, S.good, Math.max(1, S.v.cargo[S.good])); }
      else if (k === 'KeyQ' || k === 'KeyA') cycleDest(g, -1);
      else if (k === 'KeyE' || k === 'KeyD') cycleDest(g, 1);
      else if (k === 'KeyU') doUpgrade(g);
      else if (k === 'KeyW') doWait(g);
      else if (k === 'Space') { if (S.dest >= 0) doSail(g); else hint('Pick a port first: Q and E step through them'); }
    }
  });
})();
