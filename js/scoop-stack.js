/* Scoop Sway — catch falling scoops of ice cream on a cone and build a
   wobbly tower. Scoops stick where they land, so off-centre catches make the
   stack lean; slide the cone toward the lean to straighten it. Customers ask
   for flavours in order; matching builds a combo. Serve to bank the cone,
   or keep stacking for a bigger multiplier and risk a topple.
   Seven shop days bring one new thing each (sprinkles, the hot sun, the
   cherry, wind), then Festival day: a giant sundae of eight scoops in the
   big bowl, finished by the golden cherry. After it, Encore days go on.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640, TAU = Math.PI * 2;
  var CONE_Y = 486, FLOOR = 566, BAND = 572, XMIN = 44, XMAX = W - 44;
  var R = 24, SH = 28, U0 = 19, MAXH = 13;
  /* tower physics: an inverted pendulum with a sticky spring at the cone */
  var P = { G: 760, Kc: 4.0e5, Kb: 1.15e6, BV: 0.15, AC: 0.6, DAMP: 3.0, I0: 900, LIM: 0.62, RC: 0.05, OM: 15, VMAX: 950, KEYV: 430, WIND: 1.0 };
  var FINAL = 8, SLIP = 2.2;

  var FL = [
    { id: 'berry', name: 'Berry', c: '#F472B6', d: '#b8326f', l: '#ffc2e0' },
    { id: 'vanilla', name: 'Vanilla', c: '#FFF1D6', d: '#c9b48a', l: '#ffffff' },
    { id: 'lime', name: 'Lime', c: '#A3E635', d: '#5e8f12', l: '#e2ffa8' },
    { id: 'moon', name: 'Blue Moon', c: '#4D8DFF', d: '#2148b0', l: '#b9d3ff' },
    { id: 'mango', name: 'Mango', c: '#FFD166', d: '#c2862a', l: '#fff0bf' },
    { id: 'grape', name: 'Grape', c: '#8B5CF6', d: '#4d2aa8', l: '#d6c4ff' }
  ];
  var CUST = ['#35D9F2', '#F472B6', '#A3E635', '#FFD166', '#8B5CF6', '#4D8DFF', '#ff9f6b'];

  /* shop days: goal = orders to serve, len = order length range,
     fl = flavours in play, sp = fall speed, gap = seconds between drops */
  var DAYS = [null,
    { name: 'Opening day', goal: 2, len: [2, 2], fl: 2, sp: 140, gap: 1.35 },
    { name: 'Regulars', goal: 3, len: [3, 3], fl: 3, sp: 152, gap: 1.15 },
    { name: 'Sprinkle day', goal: 3, len: [3, 3], fl: 4, sp: 162, gap: 1.08, spr: 0.2 },
    { name: 'Heat wave', goal: 3, len: [3, 4], fl: 4, sp: 170, gap: 1.02, spr: 0.15, sun: 1 },
    { name: 'Cherry day', goal: 3, len: [4, 4], fl: 5, sp: 178, gap: 1.0, spr: 0.15, cherry: 1 },
    { name: 'Windy day', goal: 3, len: [4, 4], fl: 5, sp: 184, gap: 0.96, spr: 0.12, cherry: 1, wind: 1 },
    { name: 'Rush hour', goal: 3, len: [4, 5], fl: 6, sp: 192, gap: 0.92, spr: 0.14, sun: 1, cherry: 1, wind: 1, kmul: 0.93 },
    { name: 'Festival day', goal: 1, len: [8, 8], fl: 6, sp: 168, gap: 1.02, spr: 0.16, wind: 0.6, bowl: true, festival: true }
  ];
  function dayParams(d) {
    if (d <= FINAL) return DAYS[d];
    var E = d - FINAL;
    return { name: 'Encore day ' + E, goal: 3, len: [4 + Math.min(1, E >> 1), 5 + Math.min(1, E >> 1)], fl: 6, sp: Math.min(330, 204 + 16 * E), gap: Math.max(0.55, 0.9 - 0.05 * E), needP: Math.max(0.3, 0.48 - 0.03 * E), twin: Math.min(0.55, 0.2 + 0.05 * E),
      spr: 0.14, sun: 1.2 + Math.min(1.2, E * 0.2), cherry: 1, wind: 1.2 + Math.min(0.5, E * 0.08), kmul: Math.max(0.76, 0.96 - 0.035 * E), encore: true };
  }

  var TIPS = {
    start: { t: 'CATCH THE ORDER', s: 'Slide the cone under the scoops the customer wants, in order.', c: '#35D9F2' },
    serve: { t: 'ORDER READY!', s: 'Tap SERVE (or Space) to bank this cone.', c: '#FFD166' },
    height: { t: 'STACK HIGHER?', s: 'Every extra scoop adds +0.5x when you serve. A topple loses the cone.', c: '#A3E635' },
    lean: { t: 'IT LEANS!', s: 'Slide toward the lean to straighten it. Too long in the red and it slips off.', c: '#F472B6' },
    sprinkles: { t: 'NEW: SPRINKLES', s: 'Catch them on the top scoop for +25 each. They weigh nothing.', c: '#F472B6' },
    sun: { t: 'NEW: HOT SUN', s: 'While the sun is out the top scoop melts. Cover it with a new scoop, or serve.', c: '#FFD166' },
    cherry: { t: 'NEW: CHERRY', s: 'On top of 2+ scoops it serves the cone now at x1.5, order done. Or dodge it.', c: '#ff5a7a' },
    wind: { t: 'NEW: WIND', s: 'Gusts push falling scoops and your tower. Watch for the arrows.', c: '#35D9F2' },
    festival: { t: 'FESTIVAL SUNDAE', s: '8 scoops in order in the big bowl, then catch the golden cherry.', c: '#FFD166' },
    encore: { t: 'ENCORE DAYS', s: 'Faster drops, twin scoops, no spare cones back. How far can you go?', c: '#A3E635' }
  };

  var S = null, bgT = 0;

  /* ---------- sprites ---------- */
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  var scoopSpr = {}, glowSpr = {};
  function glowSprite(color) {
    if (glowSpr[color]) return glowSpr[color];
    var c = mk(64, 64), x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.35, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    glowSpr[color] = c; return c;
  }
  function glow(ctx, x, y, r, color, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  /* a scoop: round top, a scalloped drippy rim at the bottom, a pattern per flavour */
  function scoopPath(x, cx, cy, r) {
    x.beginPath();
    x.arc(cx, cy, r, Math.PI * 0.92, Math.PI * 0.08 + TAU, false);
    var n = 5, y0 = cy + r * 0.38;
    for (var i = 0; i <= n; i++) {
      var px = cx + r * 0.98 - (i / n) * r * 1.96;
      var bump = (i % 2 ? 0.34 : 0.2) * r;
      x.quadraticCurveTo(px + r * 0.2, y0 + bump, px, y0 + (i === n ? 0 : 0.05 * r));
    }
    x.closePath();
  }
  function scoopSprite(fi) {
    if (scoopSpr[fi]) return scoopSpr[fi];
    var f = FL[fi], s = 2, size = 64 * s, c = mk(size, size), x = c.getContext('2d'), r = R * s, cx = size / 2, cy = size / 2 - 2 * s;
    scoopPath(x, cx, cy, r);
    var gr = x.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.3);
    gr.addColorStop(0, f.l); gr.addColorStop(0.45, f.c); gr.addColorStop(1, f.d);
    x.fillStyle = gr; x.fill();
    x.save(); scoopPath(x, cx, cy, r); x.clip();
    var rr = TA.rng(fi * 97 + 5), i;
    if (f.id === 'berry') { // swirls
      x.strokeStyle = 'rgba(255,255,255,0.45)'; x.lineWidth = 2.2 * s;
      for (i = 0; i < 3; i++) { x.beginPath(); x.arc(cx - r * 0.3 + i * r * 0.32, cy - r * 0.1 + (i % 2) * r * 0.25, r * 0.28, 3.4, 5.9); x.stroke(); }
    } else if (f.id === 'vanilla') { // specks
      x.fillStyle = 'rgba(90,60,30,0.55)';
      for (i = 0; i < 14; i++) { x.beginPath(); x.arc(cx + (rr() - 0.5) * r * 1.6, cy + (rr() - 0.6) * r * 1.4, 1.1 * s, 0, TAU); x.fill(); }
    } else if (f.id === 'lime') { // dark chips
      x.fillStyle = 'rgba(30,60,10,0.7)';
      for (i = 0; i < 8; i++) { var px = cx + (rr() - 0.5) * r * 1.5, py = cy + (rr() - 0.6) * r * 1.3; x.fillRect(px, py, 3.4 * s, 2.4 * s); }
    } else if (f.id === 'moon') { // little stars
      x.fillStyle = 'rgba(255,255,255,0.8)';
      for (i = 0; i < 6; i++) {
        var sx = cx + (rr() - 0.5) * r * 1.4, sy = cy + (rr() - 0.65) * r * 1.2, sr = (1.6 + rr()) * s;
        x.beginPath(); for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4, q = k % 2 ? sr * 0.4 : sr * 1.3; x.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q); } x.fill();
      }
    } else if (f.id === 'mango') { // diagonal ribbons
      x.strokeStyle = 'rgba(255,140,40,0.55)'; x.lineWidth = 3 * s;
      for (i = -3; i < 4; i++) { x.beginPath(); x.moveTo(cx + i * r * 0.42 - r, cy - r); x.lineTo(cx + i * r * 0.42 + r * 0.4, cy + r); x.stroke(); }
    } else if (f.id === 'grape') { // light bubbles
      x.strokeStyle = 'rgba(230,215,255,0.65)'; x.lineWidth = 1.6 * s;
      for (i = 0; i < 6; i++) { x.beginPath(); x.arc(cx + (rr() - 0.5) * r * 1.4, cy + (rr() - 0.6) * r * 1.2, (2.2 + rr() * 2) * s, 0, TAU); x.stroke(); }
    }
    x.restore();
    // shine
    x.fillStyle = 'rgba(255,255,255,0.55)';
    x.beginPath(); x.ellipse(cx - r * 0.38, cy - r * 0.48, r * 0.26, r * 0.13, -0.6, 0, TAU); x.fill();
    x.lineWidth = 1.6 * s; x.strokeStyle = 'rgba(255,255,255,0.35)'; scoopPath(x, cx, cy, r); x.stroke();
    scoopSpr[fi] = c; return c;
  }
  function drawScoop(ctx, x, y, fi, rot, sx, sy, a) {
    var spr = scoopSprite(fi);
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx || 1, sy || sx || 1);
    if (a != null) ctx.globalAlpha = a;
    ctx.drawImage(spr, -32, -30, 64, 64);
    ctx.restore();
  }
  var coneSpr = null, bowlSpr = null;
  function coneSprite() {
    if (coneSpr) return coneSpr;
    var s = 2, c = mk(80 * s, 90 * s), x = c.getContext('2d');
    x.scale(s, s);
    var top = 8, cx = 40;
    x.beginPath(); x.moveTo(cx - 27, top); x.lineTo(cx + 27, top); x.lineTo(cx + 3, top + 66); x.quadraticCurveTo(cx, top + 72, cx - 3, top + 66); x.closePath();
    var gr = x.createLinearGradient(cx - 27, 0, cx + 27, 0); gr.addColorStop(0, '#b8742e'); gr.addColorStop(0.45, '#f2b45e'); gr.addColorStop(1, '#8a4f1c');
    x.fillStyle = gr; x.fill();
    x.save(); x.clip();
    x.strokeStyle = 'rgba(110,60,20,0.65)'; x.lineWidth = 1.4;
    for (var i = -6; i < 8; i++) { x.beginPath(); x.moveTo(cx - 40 + i * 9, top); x.lineTo(cx - 40 + i * 9 + 40, top + 70); x.stroke(); x.beginPath(); x.moveTo(cx + 40 - i * 9, top); x.lineTo(cx - i * 9, top + 70); x.stroke(); }
    x.restore();
    x.fillStyle = '#d48a3c'; TA.rrect(x, cx - 30, top - 4, 60, 9, 4); x.fill();
    x.strokeStyle = 'rgba(255,220,160,0.6)'; x.lineWidth = 1.2; TA.rrect(x, cx - 30, top - 4, 60, 9, 4); x.stroke();
    coneSpr = c; return c;
  }
  function bowlSprite() {
    if (bowlSpr) return bowlSpr;
    var s = 2, c = mk(160 * s, 90 * s), x = c.getContext('2d');
    x.scale(s, s);
    var cx = 80, top = 10;
    x.beginPath(); x.moveTo(cx - 66, top); x.lineTo(cx + 66, top); x.quadraticCurveTo(cx + 62, top + 46, cx + 14, top + 52); x.lineTo(cx + 9, top + 66); x.lineTo(cx + 30, top + 74);
    x.lineTo(cx - 30, top + 74); x.lineTo(cx - 9, top + 66); x.lineTo(cx - 14, top + 52); x.quadraticCurveTo(cx - 62, top + 46, cx - 66, top); x.closePath();
    var gr = x.createLinearGradient(0, top, 0, top + 74); gr.addColorStop(0, 'rgba(180,220,255,0.55)'); gr.addColorStop(1, 'rgba(120,90,220,0.45)');
    x.fillStyle = gr; x.fill();
    x.strokeStyle = 'rgba(220,240,255,0.9)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.ellipse(cx - 40, top + 18, 8, 16, 0.5, 0, TAU); x.fill();
    x.fillStyle = '#FFD166'; TA.rrect(x, cx - 68, top - 4, 136, 8, 4); x.fill();
    for (var i = 0; i < 7; i++) { x.fillStyle = ['#F472B6', '#35D9F2', '#A3E635', '#8B5CF6'][i % 4]; x.beginPath(); x.arc(cx - 54 + i * 18, top + 30, 3, 0, TAU); x.fill(); }
    bowlSpr = c; return c;
  }

  /* ---------- background: a night street behind the parlour counter ---------- */
  var bgCache = null;
  function background() {
    if (bgCache) return bgCache;
    var c = mk(W, H), x = c.getContext('2d'), r = TA.rng(4242);
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#080A12'); gr.addColorStop(0.55, '#141838'); gr.addColorStop(1, '#1d1236');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, rad, col) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, rad); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(W * 0.8, H * 0.34, 260, 'rgba(244,114,182,0.16)');
    blob(W * 0.15, H * 0.5, 240, 'rgba(77,141,255,0.16)');
    for (var i = 0; i < 70; i++) { x.globalAlpha = 0.2 + r() * 0.5; x.fillStyle = r() < 0.2 ? '#ffd9f0' : '#d4e2ff'; x.beginPath(); x.arc(r() * W, r() * 300, 0.4 + r() * 1.1, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
    // far skyline
    var bx = 0;
    while (bx < W) {
      var bw = 26 + r() * 40, bh = 90 + r() * 150, by = 470 - bh;
      x.fillStyle = '#0d1026'; x.fillRect(bx, by, bw, bh + 100);
      for (var wy = by + 10; wy < 460; wy += 14) for (var wx = bx + 5; wx < bx + bw - 6; wx += 10) {
        if (r() < 0.22) { x.fillStyle = r() < 0.5 ? 'rgba(255,209,102,0.35)' : 'rgba(53,217,242,0.25)'; x.fillRect(wx, wy, 4, 6); }
      }
      bx += bw + 2;
    }
    // near skyline
    bx = -10;
    while (bx < W) {
      var nw = 40 + r() * 50, nh = 50 + r() * 90, ny = 500 - nh;
      x.fillStyle = '#121433'; x.fillRect(bx, ny, nw, nh + 80);
      x.fillStyle = 'rgba(139,92,246,0.25)'; x.fillRect(bx, ny, nw, 2);
      bx += nw + 6;
    }
    // shop window frame behind the counter
    x.fillStyle = 'rgba(8,10,18,0.55)'; x.fillRect(0, 470, W, 100);
    // counter top and front
    var cg = x.createLinearGradient(0, FLOOR - 6, 0, H); cg.addColorStop(0, '#2b2160'); cg.addColorStop(0.08, '#1a1640'); cg.addColorStop(1, '#0c0b1e');
    x.fillStyle = cg; x.fillRect(0, FLOOR - 4, W, H - FLOOR + 4);
    x.fillStyle = '#35D9F2'; x.globalAlpha = 0.85; x.fillRect(0, FLOOR - 4, W, 2); x.globalAlpha = 1;
    for (var t = 0; t < W; t += 25) { x.fillStyle = (t / 25) % 2 ? 'rgba(244,114,182,0.08)' : 'rgba(139,92,246,0.09)'; x.fillRect(t, FLOOR + 4, 25, H - FLOOR); }
    // the cone rail
    x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(20, 553, W - 40, 4);
    bgCache = c; return c;
  }
  function drawSign(ctx) {
    // a neon sundae sign in the window, it flickers now and then
    var on = (Math.sin(bgT * 0.9) > -0.96) ? 1 : 0.35, x = 330, y = 238;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 90, '#F472B6', 0.22 * on);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.55 * on; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#F472B6';
    ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x, y + 44); ctx.lineTo(x + 20, y); ctx.stroke();
    ctx.strokeStyle = '#35D9F2'; ctx.beginPath(); ctx.arc(x, y - 6, 18, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    ctx.strokeStyle = '#FFD166'; ctx.beginPath(); ctx.arc(x, y - 30, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    ctx.restore();
  }
  function drawLights(ctx) {
    // a string of bulbs across the top of the window
    ctx.save();
    ctx.strokeStyle = 'rgba(200,200,255,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 122); ctx.quadraticCurveTo(W / 2, 160, W, 122); ctx.stroke();
    var cols = ['#F472B6', '#FFD166', '#35D9F2', '#A3E635', '#8B5CF6'];
    for (var i = 0; i < 11; i++) {
      var t = (i + 0.5) / 11, bx = t * W, by = 122 + 38 * (1 - Math.pow(2 * t - 1, 2)) * 0.98 + 5;
      var tw = 0.55 + 0.45 * Math.sin(bgT * 2.2 + i * 1.7);
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, bx, by, 16, cols[i % 5], 0.5 * tw);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.6 + 0.4 * tw; ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.arc(bx, by, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- run state ---------- */
  function newRun(g) {
    S = {
      day: 0, phase: 'intro', phaseT: 0, cones: 3, served: 0, dayServed: 0, dayTips: 0,
      stack: [], th: 0, om: 0, cone: { x: W / 2, v: 0, a: 0, tx: W / 2, pop: 1 }, base: 'cone',
      coneVal: 0, combo: 0, bestCombo: 0, tallest: 0, perfects: 0,
      order: null, falling: [], debris: [], splats: [], flying: [],
      spawnT: 0, sinceNeed: 0, spawnN: 0, cherryT: 16,
      sun: { st: 'off', t: 9, k: 0 }, wind: { st: 'off', t: 7, dir: 1, k: 0 },
      seen: {}, tip: null, tipQ: [], banner: null, warnT: 0, creakT: 0,
      keyDir: 0, serveDown: false, festival: false, endless: false, pend: null, overT: -1, goldT: -1,
      btns: [], dayPar: null, leanT: 0, dispVal: 0, slipT: 0
    };
    startDay(g, 1, true);
  }
  function startDay(g, d, first) {
    S.day = d; S.dayPar = dayParams(d); S.dayServed = 0; S.dayTips = 0;
    S.phase = 'intro'; S.phaseT = 0; S.falling.length = 0;
    S.base = S.dayPar.bowl ? 'bowl' : 'cone';
    S.stack.length = 0; S.th = 0; S.om = 0; S.coneVal = 0; S.cone.pop = 0; S.slipT = 0;
    S.spawnT = d === 1 ? 0.9 : 1.6; S.sinceNeed = 0; S.spawnN = 0; S.cherryT = 9 + g.rng() * 5; S.goldT = -1;
    S.sun = { st: 'off', t: 7 + g.rng() * 4, k: 0 }; S.wind = { st: 'off', t: 5 + g.rng() * 4, dir: 1, k: 0 };
    newOrder(g);
    g.stat('lvl', d);
    g.stat('cones', S.cones);
    var dp = S.dayPar;
    S.banner = { t: 0, k: dp.festival ? 'THE BIG ONE' : dp.encore ? 'ENCORE' : 'SHOP DAY', h: dp.festival ? 'Festival day!' : 'Day ' + d + (dp.encore ? '' : ': ' + dp.name), s: dp.festival ? 'Build the giant sundae' : 'Serve ' + dp.goal + ' orders' };
    if (d === 1) queueTip('start');
    if (d === 3) queueTip('sprinkles');
    if (d === 4) queueTip('sun');
    if (d === 5) queueTip('cherry');
    if (d === 6) queueTip('wind');
    if (dp.festival) queueTip('festival');
    if (d === FINAL + 1) queueTip('encore');
    if (!first) { g.sfx('power'); jingle(); }
  }
  function newOrder(g) {
    var dp = S.dayPar, len = g.rng.int(dp.len[0], dp.len[1]), seq = [], prev = -1;
    for (var i = 0; i < len; i++) {
      var f; do { f = g.rng.int(0, dp.fl - 1); } while (f === prev && dp.fl > 1 && g.rng() < 0.75);
      seq.push(f); prev = f;
    }
    S.order = { seq: seq, prog: 0, col: CUST[g.rng.int(0, CUST.length - 1)], mood: 0, moodT: 0, inT: 0, eye: g.rng() * 3 };
  }
  function orderDone() { return S.order && S.order.prog >= S.order.seq.length; }
  function needF() { return orderDone() ? -1 : S.order.seq[S.order.prog]; }
  function queueTip(id) {
    if (S.seen[id]) return;
    S.seen[id] = true;
    S.tipQ.push(id);
  }

  /* ---------- tower geometry ---------- */
  function sums() {
    var M = 0, MX = 0, MU = 0, I = 0, X = 0;
    for (var i = 0; i < S.stack.length; i++) {
      var s = S.stack[i], m = 1 - 0.55 * s.melt, u = U0 + i * SH;
      X += s.ox; s.X = X; s.u = u;
      M += m; MX += m * X; MU += m * u; I += m * (X * X + u * u);
    }
    return { M: M, MX: MX, MU: MU, I: I };
  }
  function lean() { if (!S.stack.length) return 0; var q = sums(); return S.th + Math.atan2(q.MX, q.MU); }
  function worldOf(X, u) {
    var cs = Math.cos(S.th), sn = Math.sin(S.th);
    return { x: S.cone.x + X * cs + u * sn, y: CONE_Y - u * cs + X * sn };
  }
  function topInfo() {
    var n = S.stack.length;
    if (!n) return { x: S.cone.x, y: CONE_Y - 2, hw: S.base === 'bowl' ? 60 : 32, land: CONE_Y - 2, empty: true };
    var s = S.stack[n - 1], p = worldOf(s.X, s.u), rr = R * (1 - 0.3 * s.melt);
    return { x: p.x, y: p.y, hw: rr + 13, land: p.y - rr * 0.6, empty: false };
  }

  /* ---------- physics ---------- */
  function physics(g, dt) {
    var c = S.cone;
    if (S.keyDir) c.tx = C(c.tx + S.keyDir * P.KEYV * dt, XMIN, XMAX);
    var acc = P.OM * P.OM * (c.tx - c.x) - 2 * P.OM * c.v;
    c.v = C(c.v + acc * dt, -P.VMAX, P.VMAX);
    c.x += c.v * dt;
    if (c.x < XMIN) { c.x = XMIN; c.v = Math.max(0, c.v); } else if (c.x > XMAX) { c.x = XMAX; c.v = Math.min(0, c.v); }
    c.a = acc;
    var n = S.stack.length;
    if (!n) { S.th *= Math.exp(-8 * dt); S.om = 0; return; }
    // sliding toward an off-centre lean nudges those scoops back over the cone
    var q = sums(), slide = P.RC * Math.abs(c.v) * dt, sv = c.v > 0 ? 1 : -1;
    if (slide > 0 && q.MX * sv > 0) { for (var j = 0; j < n; j++) { var sj = S.stack[j]; if (sj.ox * sv > 0) sj.ox -= sv * Math.min(Math.abs(sj.ox), slide); } q = sums(); }
    var cs = Math.cos(S.th), sn = Math.sin(S.th);
    var K = (S.base === 'bowl' ? P.Kb : P.Kc) * (S.dayPar.kmul || 1), arm = q.MU * cs - q.MX * sn;
    var tq = P.G * (q.MX * cs + q.MU * sn) - K * S.th - P.BV * c.v * arm - P.AC * C((n - 2) / 5, 0, 1) * C(c.a, -9000, 9000) * arm;
    if (S.wind.st === 'on') tq += S.wind.dir * S.wind.k * P.WIND * 40 * q.MU;
    S.om += (tq / (q.I + P.I0) - P.DAMP * S.om) * dt;
    S.th += S.om * dt;
  }

  /* ---------- spawning ---------- */
  function spawn(g) {
    var dp = S.dayPar, item, n = S.stack.length;
    var x = g.rng.range(XMIN - 4, XMAX + 4);
    if (S.day === 1 && S.spawnN < 2) x = C(S.cone.x + g.rng.range(-30, 30), XMIN, XMAX); // the first drops come straight to you
    S.spawnN++;
    if (S.goldT === 0) {
      S.goldT = -1;
      item = { kind: 'gold', x: x, y: -30, r: 14, vy: dp.sp * 0.9 };
    } else if (dp.cherry && S.cherryT <= 0 && n >= 2) {
      S.cherryT = 13 + g.rng() * 7;
      item = { kind: 'cherry', x: x, y: -30, r: 13, vy: dp.sp * 1.05 };
    } else if (dp.spr && g.rng() < dp.spr && n >= 1) {
      item = { kind: 'sprinkle', x: x, y: -30, r: 15, vy: dp.sp * 0.95 };
    } else {
      var need = needF(), f;
      if (need >= 0 && (S.sinceNeed >= 2 || g.rng() < (dp.needP || 0.5))) f = need;
      else f = g.rng.int(0, dp.fl - 1);
      if (f === need) S.sinceNeed = 0; else S.sinceNeed++;
      item = { kind: 'scoop', f: f, x: x, y: -30, r: R, vy: dp.sp };
    }
    item.vx = 0; item.rot = g.rng.range(-0.3, 0.3); item.spin = g.rng.range(-1, 1); item.t = 0; item.miss = false; item.py = item.y;
    S.falling.push(item);
    // Encore days: now and then a second scoop of another flavour falls beside it
    if (dp.twin && item.kind === 'scoop' && g.rng() < dp.twin) {
      var x2 = item.x + (item.x > W / 2 ? -1 : 1) * g.rng.range(110, 160), f2 = g.rng.int(0, dp.fl - 1);
      if (f2 === item.f) f2 = (f2 + 1 + g.rng.int(0, dp.fl - 2)) % dp.fl;
      S.falling.push({ kind: 'scoop', f: f2, x: C(x2, XMIN, XMAX), y: -30, r: R, vy: dp.sp, vx: 0, rot: g.rng.range(-0.3, 0.3), spin: g.rng.range(-1, 1), t: 0, miss: false, py: -30 });
    }
  }

  /* ---------- catching ---------- */
  function land(g, it, top) {
    var n = S.stack.length, cs = Math.cos(S.th), sn = Math.sin(S.th);
    var d = (it.x - top.x) * cs + (it.y - top.y) * sn;
    if (it.kind === 'scoop') {
      if (n >= MAXH) { it.vy = -120; it.vx = d > 0 ? 160 : -160; it.miss = true; g.sfx('miss'); return false; }
      var perfect = Math.abs(d) < 5.5, ox;
      if (!n) ox = S.base === 'bowl' ? C(d, -56, 56) * 0.55 : C(d, -30, 30) * 0.4;
      else ox = perfect ? 0 : C(d, -36, 36) * 0.34;
      var need = needF(), role, val, msg = null, col = FL[it.f].c;
      if (need >= 0 && it.f === need) {
        role = 'need'; S.order.prog++; S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo);
        val = 10 * Math.min(S.combo, 10);
        g.sfx('combo', Math.min(12, S.combo + 1));
        if (S.combo >= 3) msg = 'Combo x' + S.combo;
      } else if (need < 0) {
        role = 'extra'; val = 15; g.sfx('pop', 4 + Math.min(8, n));
        msg = 'x' + mult(n + 1).toFixed(1);
      } else {
        role = 'wrong'; val = 5; if (S.combo >= 2) msg = 'Combo lost'; else msg = 'Not ' + FL[need].name;
        S.combo = 0; g.sfx('miss'); col = '#ff8fa8';
      }
      if (perfect) { val += 5; S.perfects++; }
      S.stack.push({ f: it.f, ox: ox, melt: 0, spr: 0, sq: 1, role: role, val: val, X: 0, u: 0 });
      S.coneVal += val;
      S.tallest = Math.max(S.tallest, S.stack.length);
      // the landing knocks the tower a little toward the side it hit
      S.om += C(d, -36, 36) * 0.0016 * (it.vy / 180) / Math.max(1, n * 0.6);
      var at = topInfo();
      g.fx.burst(at.x, at.y + 6, FL[it.f].c, 10, 140, 2.6, 0.4);
      g.fx.text(at.x + (at.x > W / 2 ? -46 : 46), at.y - 4, '+' + val, '#fff', 15);
      if (perfect) { g.fx.text(at.x, at.y - 34, 'Perfect!', '#FFD166', 15); g.fx.ring(at.x, at.y, '#FFD166', 34, 0.35); g.sfx('coin', 3); }
      if (msg) g.fx.text(at.x, at.y - (perfect ? 54 : 34), msg, col, 14);
      if (role === 'need' && orderDone()) {
        g.fx.ring(at.x, at.y, '#A3E635', 60, 0.5); g.sfx('power');
        if (S.dayPar.festival) { S.goldT = 0; S.spawnT = Math.min(S.spawnT, 1.0); }
        if (!S.seen.serve) queueTip('serve'); else if (S.day >= 2) queueTip('height');
      }
      g.buzz(8);
      return true;
    }
    if (!n) return false; // toppings need a scoop to sit on
    if (it.kind === 'sprinkle') {
      var s = S.stack[n - 1]; s.spr = Math.min(3, s.spr + 1);
      S.coneVal += 25;
      var p = topInfo();
      g.fx.burst(p.x, p.y - 10, '#F472B6', 8, 120, 2, 0.4); g.fx.burst(p.x, p.y - 10, '#35D9F2', 8, 120, 2, 0.4);
      g.fx.text(p.x, p.y - 34, '+25', '#F472B6', 15);
      tinkle();
      return true;
    }
    if (it.kind === 'cherry' || it.kind === 'gold') {
      if (it.kind === 'cherry' && n < 2) return false;
      if (it.kind === 'gold' && !orderDone()) return false;
      S.pend = { kind: it.kind, t: 0.55 };
      var tp = topInfo();
      g.fx.burst(tp.x, tp.y - 14, it.kind === 'gold' ? '#FFD166' : '#ff5a7a', 22, 200, 3, 0.6);
      g.sfx('power'); g.fx.flash(it.kind === 'gold' ? '#FFD166' : '#ff5a7a', 0.18);
      S.stack[n - 1].cherry = it.kind;
      return true;
    }
    return false;
  }
  function mult(h) {
    if (!S.order) return 1;
    return 1 + 0.5 * Math.max(0, h - S.order.seq.length);
  }
  function servePreview() {
    var n = S.stack.length;
    if (!n) return null;
    if (orderDone() && !S.dayPar.festival) { var m = mult(n); return { pay: Math.round((S.coneVal + 30 * S.order.seq.length) * m), m: m, full: true }; }
    return { pay: Math.round(S.coneVal * 0.5), m: 0.5, full: false };
  }

  /* ---------- serve, topple ---------- */
  function serve(g, how) {
    if (S.phase !== 'play' || S.pend) return;
    var n = S.stack.length;
    if (!n) { g.sfx('miss'); return; }
    var pv = servePreview(), full = pv.full || how === 'cherry' || how === 'gold', pay = pv.pay;
    if (how === 'cherry') {
      if (!pv.full) pay = Math.round((S.coneVal + 30 * S.order.prog) * mult(n));
      pay = Math.round(pay * 1.5);
    }
    if (how === 'gold') pay += 2000;
    // fly the cone to the customer
    var fl = { t: 0, items: [], x0: S.cone.x, th: S.th, base: S.base, pay: pay };
    for (var i = 0; i < n; i++) fl.items.push({ f: S.stack[i].f, X: S.stack[i].X, u: S.stack[i].u, spr: S.stack[i].spr, cherry: S.stack[i].cherry, melt: S.stack[i].melt });
    S.flying.push(fl);
    g.addScore(pay); S.dayTips += pay;
    var top = topInfo();
    g.fx.text(W / 2, 170, '+' + pay, full ? '#FFD166' : '#c9d2f5', full ? 30 : 22);
    if (how === 'cherry') g.fx.text(W / 2, 200, 'Cherry on top x1.5', '#ff8fa8', 15);
    else if (full && pv.m > 1) g.fx.text(W / 2, 200, 'Height x' + pv.m.toFixed(1), '#A3E635', 15);
    else if (!full) g.fx.text(W / 2, 200, 'Served early: half pay', '#8f9ac6', 14);
    g.fx.burst(top.x, top.y, '#FFD166', 18, 260, 3, 0.6);
    till(full);
    S.stack.length = 0; S.th = 0; S.om = 0; S.coneVal = 0; S.cone.pop = 0; S.slipT = 0;
    if (full) {
      S.served++; S.dayServed++;
      S.order.mood = 1; S.order.moodT = 0.9;
      if (how === 'gold') { S.festival = true; S.phase = 'ending'; S.phaseT = 0; S.falling.length = 0; g.fx.flash('#FFD166', 0.4); g.fx.shake(6, 0.3); g.sfx('win'); return; }
      if (S.dayServed >= S.dayPar.goal) { endDay(g); return; }
      S.nextOrderT = 0.9;
    } else {
      S.order.prog = 0;
    }
  }
  function topple(g) {
    var n = S.stack.length;
    for (var i = 0; i < n; i++) {
      var s = S.stack[i], p = worldOf(s.X, s.u);
      var tang = S.om * s.u, dir = lean() > 0 ? 1 : -1;
      S.debris.push({ f: s.f, x: p.x, y: p.y, vx: tang * Math.cos(S.th) + dir * (60 + s.u * 0.9) + (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 120 + s.u * 0.2, rot: S.th, vr: dir * (2 + Math.random() * 4) });
    }
    S.stack.length = 0; S.th = 0; S.om = 0; S.coneVal = 0; S.combo = 0; S.slipT = 0;
    S.order.prog = 0; S.order.mood = -1; S.order.moodT = 1.4;
    S.cones--; g.stat('cones', Math.max(0, S.cones));
    g.sfx('hurt'); g.fx.shake(9, 0.4); g.fx.flash('#ff4f7b', 0.22); g.buzz(60);
    g.fx.text(W / 2, 250, 'TOPPLED!', '#ff6b8b', 30);
    S.cone.pop = 0;
    if (S.cones <= 0) { S.phase = 'lost'; S.phaseT = 0; }
    else g.fx.text(W / 2, 282, S.cones + (S.cones === 1 ? ' cone left' : ' cones left'), '#ffb0c4', 15);
  }
  function endDay(g) {
    S.phase = 'dayend'; S.phaseT = 0;
    S.dayGift = S.cones < 3 && S.day % 2 === 0 && S.day <= FINAL;
    if (S.dayGift) { S.cones++; g.stat('cones', S.cones); }
    for (var i = 0; i < S.falling.length; i++) { var it = S.falling[i]; g.fx.burst(it.x, it.y, '#ffffff', 5, 80, 2, 0.3); }
    S.falling.length = 0;
    g.sfx('win'); g.fx.flash('#A3E635', 0.15);
  }
  function finishRun(g) {
    var msg = S.festival ? 'Festival sundae served! You reached day ' + S.day + '.' : 'You reached day ' + S.day + '. The festival is on day ' + FINAL + '.';
    g.over({ title: S.festival ? 'Festival champion!' : 'Shop closed', message: msg, stats: [['Day', S.day], ['Orders', S.served], ['Tallest', S.tallest], ['Best combo', S.bestCombo]] });
  }

  /* ---------- sounds of our own ---------- */
  function jingle() { [0, 4, 2, 5, 7].forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.14, type: 'triangle', v: 0.12, at: i * 0.09 }); }); }
  function tinkle() { for (var i = 0; i < 4; i++) TA.tone({ f: TA.note(7 + i * 2, 523), d: 0.06, type: 'sine', v: 0.1, at: i * 0.035 }); }
  function till(full) {
    TA.tone({ f: 1400, d: 0.05, type: 'square', v: 0.08 });
    TA.tone({ f: 2100, d: 0.25, type: 'triangle', v: 0.12, at: 0.05 });
    if (full) [0, 2, 4].forEach(function (s, i) { TA.tone({ f: TA.note(s + 5, 440), d: 0.12, type: 'square', v: 0.09, at: 0.12 + i * 0.07 }); });
  }
  function splatSound() { TA.tone({ noise: true, f: 900, f2: 140, d: 0.16, v: 0.16 }); TA.tone({ f: 180, f2: 70, d: 0.12, type: 'sine', v: 0.14 }); }

  /* ---------- update ---------- */
  function update(g, dt) {
    bgT += dt;
    S.phaseT += dt;
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.6) S.banner = null; }
    if (S.tip) { S.tip.time += dt; if (S.tip.time > 4.4) S.tip = null; }
    if (!S.tip && S.tipQ.length) S.tip = { id: S.tipQ.shift(), time: 0 };
    S.cone.pop = Math.min(1, S.cone.pop + dt * 4);
    if (S.order) { S.order.inT = Math.min(1, S.order.inT + dt * 3); if (S.order.moodT > 0) { S.order.moodT -= dt; if (S.order.moodT <= 0) S.order.mood = 0; } }
    if (S.nextOrderT > 0) { S.nextOrderT -= dt; if (S.nextOrderT <= 0) { S.nextOrderT = 0; newOrder(g); } }

    var sub = 4, h = dt / sub;
    for (var k = 0; k < sub; k++) physics(g, h);
    for (var si = 0; si < S.stack.length; si++) S.stack[si].sq = TA.lerp(S.stack[si].sq, 1, Math.min(1, dt * 10));

    if (S.phase === 'intro') { if (S.phaseT > 0.6) S.phase = 'play'; }
    if (S.phase === 'play') playUpdate(g, dt);
    else if (S.phase === 'dayend') {
      if (S.phaseT > 3.0) startDay(g, S.day + 1);
    } else if (S.phase === 'lost') {
      if (S.phaseT > 1.4 && S.overT < 0) { S.overT = 0; finishRun(g); }
    }
    // falling things keep falling in every phase
    fallUpdate(g, dt);
    // debris and flying cones
    for (var i = S.debris.length - 1; i >= 0; i--) {
      var d = S.debris[i];
      d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
      if (d.y > FLOOR - 10) { splat(g, d.x, d.f); S.debris.splice(i, 1); }
    }
    for (i = S.flying.length - 1; i >= 0; i--) { S.flying[i].t += dt; if (S.flying[i].t > 0.7) S.flying.splice(i, 1); }
    for (i = S.splats.length - 1; i >= 0; i--) { S.splats[i].t -= dt; if (S.splats[i].t <= 0) S.splats.splice(i, 1); }
    S.dispVal = TA.lerp(S.dispVal, S.coneVal, Math.min(1, dt * 8));
  }
  function playUpdate(g, dt) {
    var dp = S.dayPar;
    if (S.pend) { S.pend.t -= dt; if (S.pend.t <= 0) { var kind = S.pend.kind; S.pend = null; serve(g, kind); return; } }
    // spawner
    S.spawnT -= dt; S.cherryT -= dt;
    if (S.spawnT <= 0 && !(S.nextOrderT > 0)) {
      if (S.falling.length < 6) spawn(g);
      S.spawnT = dp.gap * (0.85 + g.rng() * 0.3);
    }
    if (S.goldT > 0) { S.goldT -= dt; if (S.goldT <= 0) S.goldT = 0; }
    // sun
    var sun = S.sun;
    if (dp.sun) {
      sun.t -= dt;
      if (sun.st === 'off' && sun.t <= 0) { sun.st = 'warn'; sun.t = 1.8; g.sfx('whoosh'); }
      else if (sun.st === 'warn' && sun.t <= 0) { sun.st = 'on'; sun.t = 4.5 + dp.sun; g.sfx('power'); }
      else if (sun.st === 'on' && sun.t <= 0) { sun.st = 'off'; sun.t = 9 + g.rng() * 5 - Math.min(3, (dp.sun - 1) * 4); }
      sun.k = TA.lerp(sun.k, sun.st === 'on' ? 1 : sun.st === 'warn' ? 0.35 : 0, Math.min(1, dt * 3));
      if (sun.st === 'on' && S.stack.length && !S.pend) {
        var top = S.stack[S.stack.length - 1];
        top.melt += dt / (4.8 / dp.sun);
        if (Math.random() < dt * 6) { var tp = topInfo(); g.fx.spray(tp.x + (Math.random() - 0.5) * 20, tp.y + 14, FL[top.f].c, 1, Math.PI / 2, 0.3, 60, 400); }
        if (top.melt >= 1) {
          S.stack.pop();
          S.coneVal = Math.max(0, S.coneVal - top.val - top.spr * 25);
          if (top.role === 'need') S.order.prog = Math.max(0, S.order.prog - 1);
          var mp = topInfo();
          g.fx.spray(mp.x, mp.y, FL[top.f].c, 14, Math.PI / 2, 1.2, 140, 600);
          g.fx.text(mp.x, mp.y - 20, 'Melted!', '#FFD166', 15);
          TA.tone({ f: 500, f2: 160, d: 0.3, type: 'sine', v: 0.15 });
        }
      }
    } else sun.k = TA.lerp(sun.k, 0, Math.min(1, dt * 3));
    // wind
    var wd = S.wind;
    if (dp.wind) {
      wd.t -= dt;
      if (wd.st === 'off' && wd.t <= 0) { wd.st = 'warn'; wd.t = 1.5; wd.dir = g.rng() < 0.5 ? -1 : 1; }
      else if (wd.st === 'warn' && wd.t <= 0) { wd.st = 'on'; wd.t = 2.2; g.sfx('whoosh'); TA.tone({ noise: true, f: 300, f2: 1400, d: 1.6, v: 0.08 }); }
      else if (wd.st === 'on' && wd.t <= 0) { wd.st = 'off'; wd.t = 7 + g.rng() * 5; }
      wd.k = TA.lerp(wd.k, wd.st === 'on' ? dp.wind : 0, Math.min(1, dt * 2.5));
    } else wd.k = 0;
    // balance
    var ln = lean(), lim = P.LIM;
    if (S.stack.length && Math.abs(ln) > lim * 0.55) {
      S.leanT += dt;
      if (S.leanT > 0.25) queueTip('lean');
      S.creakT -= dt;
      if (S.creakT <= 0) { S.creakT = 0.3 - 0.18 * C((Math.abs(ln) - lim * 0.55) / (lim * 0.45), 0, 1); TA.tone({ f: 120 + Math.random() * 40, f2: 90, d: 0.07, type: 'sawtooth', v: 0.07 }); }
    } else S.leanT = 0;
    // a tower left deep in the red slowly slips off
    if (S.stack.length && Math.abs(ln) > lim * 0.8) S.slipT += dt; else S.slipT = Math.max(0, S.slipT - dt * 2);
    if (S.stack.length && (Math.abs(ln) > lim || S.slipT > SLIP)) topple(g);
  }
  function fallUpdate(g, dt) {
    var top = topInfo(), wd = S.wind;
    for (var i = S.falling.length - 1; i >= 0; i--) {
      var it = S.falling[i];
      it.t += dt; it.py = it.y;
      if (wd.st === 'on') it.vx += wd.dir * wd.k * 210 * dt; else it.vx *= Math.exp(-1.5 * dt);
      it.vx = C(it.vx, -150, 150);
      if (it.miss) it.vy += 700 * dt;
      it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.spin * dt;
      if (it.x < 18) { it.x = 18; it.vx = Math.abs(it.vx) * 0.5; } else if (it.x > W - 18) { it.x = W - 18; it.vx = -Math.abs(it.vx) * 0.5; }
      if (S.phase === 'play' && !it.miss && !S.pend) {
        var bottom = it.y + it.r * 0.7;
        if (bottom >= top.land && it.py + it.r * 0.7 < top.land + 16 && Math.abs(it.x - top.x) < top.hw + (it.kind === 'scoop' ? 0 : -6)) {
          if (land(g, it, top)) { S.falling.splice(i, 1); top = topInfo(); continue; }
          it.miss = true;
        } else if (bottom > top.land + 24) it.miss = true;
      }
      if (it.y > FLOOR - 8) {
        if (it.kind === 'scoop') splat(g, it.x, it.f);
        else g.fx.burst(it.x, FLOOR - 6, it.kind === 'sprinkle' ? '#F472B6' : '#ff5a7a', 8, 120, 2, 0.35);
        S.falling.splice(i, 1);
        if (it.kind === 'gold' && S.phase === 'play') S.goldT = 1.2;
      }
    }
  }
  function splat(g, x, f) {
    g.fx.spray(x, FLOOR - 6, FL[f].c, 10, -Math.PI / 2, 2.2, 160, 700);
    S.splats.push({ x: x, f: f, t: 2.5, s: 0.8 + Math.random() * 0.4 });
    if (S.splats.length > 10) S.splats.shift();
    splatSound();
  }

  /* ---------- drawing ---------- */
  function draw(g, ctx) {
    ctx.drawImage(background(), 0, 0);
    drawSign(ctx);
    drawLights(ctx);
    if (!S) return;
    // the sun and its heat haze
    if (S.sun.k > 0.02) {
      var sk = S.sun.k, sx = 330, sy = 150 + (1 - sk) * 40;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, sx, sy, 150, '#FFD166', 0.35 * sk);
      glow(ctx, W / 2, 330, 320, '#ff7a3d', 0.12 * sk);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = sk; ctx.fillStyle = '#FFD166';
      ctx.beginPath(); ctx.arc(sx, sy, 22, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3;
      for (var r = 0; r < 10; r++) { var a = r * TAU / 10 + bgT * 0.6; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 30, sy + Math.sin(a) * 30); ctx.lineTo(sx + Math.cos(a) * 40, sy + Math.sin(a) * 40); ctx.stroke(); }
      ctx.fillStyle = '#7a3d00'; ctx.beginPath(); ctx.arc(sx - 7, sy - 3, 2.5, 0, TAU); ctx.arc(sx + 7, sy - 3, 2.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#7a3d00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy + 3, 7, 0.3, Math.PI - 0.3); ctx.stroke();
      ctx.restore();
      if (S.sun.st === 'warn') TA.text(ctx, 'HEAT!', sx, sy + 52, 15, '#FFD166', 'center', '900');
    }
    // wind streaks
    if (S.wind.st !== 'off') {
      var wk = S.wind.st === 'warn' ? 0.5 : 1, dir = S.wind.dir;
      ctx.save(); ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (var w = 0; w < 9; w++) {
        var yy = 150 + w * 44, off = ((bgT * 420 * (S.wind.st === 'on' ? 1 : 0.4) + w * 97) % (W + 160)) - 80, xx = dir > 0 ? off : W - off;
        ctx.globalAlpha = 0.4 * wk; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx - dir * 70, yy); ctx.stroke();
      }
      if (S.wind.st === 'warn') {
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(bgT * 14); ctx.fillStyle = '#35D9F2';
        var ax = dir > 0 ? 40 : W - 40;
        for (var aw = 0; aw < 3; aw++) { var ay = 220 + aw * 80; ctx.beginPath(); ctx.moveTo(ax + dir * 18, ay); ctx.lineTo(ax - dir * 6, ay - 14); ctx.lineTo(ax - dir * 6, ay + 14); ctx.closePath(); ctx.fill(); }
        TA.text(ctx, 'GUST ' + (dir > 0 ? '→' : '←'), W / 2, 206, 16, '#35D9F2', 'center', '900');
      }
      ctx.restore();
    }
    // splats on the counter
    for (var i = 0; i < S.splats.length; i++) {
      var sp = S.splats[i], f = FL[sp.f];
      ctx.globalAlpha = C(sp.t / 1, 0, 0.85); ctx.fillStyle = f.c;
      ctx.beginPath(); ctx.ellipse(sp.x, FLOOR - 2, 22 * sp.s, 5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(sp.x - 10 * sp.s, FLOOR - 5, 6 * sp.s, 0, TAU); ctx.arc(sp.x + 8 * sp.s, FLOOR - 6, 7 * sp.s, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawTower(g, ctx);
    drawFlying(ctx);
    // falling things
    var need = S.phase === 'play' ? needF() : -1;
    for (i = 0; i < S.falling.length; i++) drawItem(ctx, S.falling[i], need);
    for (i = 0; i < S.debris.length; i++) { var d = S.debris[i]; drawScoop(ctx, d.x, d.y, d.f, d.rot, 1.0); }
  }
  function drawItem(ctx, it, need) {
    var a = it.miss ? 0.55 : 1;
    if (it.kind === 'scoop') {
      // a short motion trail
      ctx.save(); ctx.globalAlpha = 0.18 * a; ctx.fillStyle = FL[it.f].c;
      ctx.beginPath(); ctx.ellipse(it.x, it.y - 18, 11, 18, 0, 0, TAU); ctx.fill(); ctx.restore();
      if (it.f === need && !it.miss) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, it.x, it.y, 46, FL[it.f].c, 0.55); ctx.restore();
        ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(bgT * 8); ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(it.x, it.y, R + 7, bgT * 2, bgT * 2 + TAU); ctx.stroke(); ctx.restore();
      }
      drawScoop(ctx, it.x, it.y, it.f, it.rot, 1, 1, a);
    } else if (it.kind === 'sprinkle') {
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot); ctx.globalAlpha = a;
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 28, '#F472B6', 0.4); ctx.globalCompositeOperation = 'source-over';
      var cols = ['#F472B6', '#35D9F2', '#FFD166', '#A3E635', '#8B5CF6', '#ffffff'];
      for (var k = 0; k < 12; k++) {
        var an = k * 2.4, rr = 4 + (k * 7) % 11;
        ctx.save(); ctx.translate(Math.cos(an) * rr, Math.sin(an) * rr); ctx.rotate(an * 1.7);
        ctx.fillStyle = cols[k % 6]; TA.rrect(ctx, -4, -1.5, 8, 3, 1.5); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    } else drawCherry(ctx, it.x, it.y, it.kind === 'gold', a, it.rot);
  }
  function drawCherry(ctx, x, y, gold, a, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.globalAlpha = a == null ? 1 : a;
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, gold ? 44 : 30, gold ? '#FFD166' : '#ff4f7b', gold ? 0.7 : 0.45); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = gold ? '#c9a23a' : '#3f7d1e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(4, -20, 12, -24); ctx.stroke();
    var gr = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13);
    gr.addColorStop(0, gold ? '#fff6c8' : '#ff9fb1'); gr.addColorStop(0.5, gold ? '#FFD166' : '#e8264f'); gr.addColorStop(1, gold ? '#b07a12' : '#7a0f2a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 2, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(-4, -3, 3.5, 2, -0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawTower(g, ctx) {
    var c = S.cone, pop = Math.max(0.05, TA.ease(c.pop)), n = S.stack.length;
    // the holder clamp on the rail
    ctx.save();
    ctx.fillStyle = '#2b2f55'; TA.rrect(ctx, c.x - 22, 546, 44, 14, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(53,217,242,0.7)'; ctx.lineWidth = 1.5; TA.rrect(ctx, c.x - 22, 546, 44, 14, 6); ctx.stroke();
    ctx.restore();
    // danger glow under the tower
    var ln = lean(), dk = n ? C((Math.abs(ln) - P.LIM * 0.5) / (P.LIM * 0.5), 0, 1) : 0;
    if (dk > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, c.x + Math.sin(S.th) * 80, CONE_Y - 60, 120, '#ff4f7b', 0.4 * dk * (0.7 + 0.3 * Math.sin(bgT * 18))); ctx.restore(); }
    ctx.save();
    ctx.translate(c.x, CONE_Y);
    ctx.rotate(S.th * 0.25);
    ctx.scale(pop, pop);
    if (S.base === 'bowl') ctx.drawImage(bowlSprite(), -80, -10, 160, 90);
    else ctx.drawImage(coneSprite(), -40, -8, 80, 90);
    ctx.restore();
    // scoops
    var cs = Math.cos(S.th), sn = Math.sin(S.th);
    for (var i = 0; i < n; i++) {
      var s = S.stack[i], p = worldOf(s.X, s.u), m = 1 - 0.3 * s.melt;
      // a little jelly lag: higher scoops twist a touch more
      var rot = S.th + S.om * 0.02 * (i / Math.max(1, n));
      if (s.melt > 0.05) { // drips
        ctx.fillStyle = FL[s.f].c; ctx.globalAlpha = 0.9;
        for (var k = 0; k < 3; k++) { var dx = (k - 1) * 12 * m, dl = s.melt * (10 + k * 6); ctx.beginPath(); ctx.ellipse(p.x + dx * cs, p.y + 12 + dl / 2, 3.5, dl / 2 + 2, rot, 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      drawScoop(ctx, p.x, p.y, s.f, rot, m * (2 - s.sq), m * s.sq);
      if (s.spr) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rot);
        var cols = ['#F472B6', '#35D9F2', '#FFD166', '#A3E635', '#ffffff'];
        for (var q = 0; q < s.spr * 6; q++) { var an = q * 2.2, rr = 6 + (q * 5) % 13; ctx.save(); ctx.translate(Math.cos(an) * rr, -12 + Math.sin(an) * rr * 0.45); ctx.rotate(an * 1.3); ctx.fillStyle = cols[q % 5]; ctx.fillRect(-3, -1, 6, 2.2); ctx.restore(); }
        ctx.restore();
      }
      if (s.cherry) drawCherry(ctx, p.x + 18 * sn, p.y - 26 * cs, s.cherry === 'gold', 1, rot);
    }
    // the value tag beside the stack
    if (n && S.phase !== 'dayend') {
      var tp = topInfo(), right = c.x < W / 2, tx = C(tp.x + (right ? 52 : -52), 50, W - 50), ty = C(tp.y, 140, 520);
      var pv = servePreview();
      ctx.save(); ctx.globalAlpha = 0.92;
      ctx.fillStyle = 'rgba(8,10,18,0.78)'; TA.rrect(ctx, tx - 34, ty - 14, 68, 28, 10); ctx.fill();
      ctx.strokeStyle = orderDone() ? '#A3E635' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; TA.rrect(ctx, tx - 34, ty - 14, 68, 28, 10); ctx.stroke();
      TA.text(ctx, String(pv ? pv.pay : 0), tx, ty - 2, 13, '#ffffff', 'center', '900');
      TA.text(ctx, pv && pv.full ? 'x' + pv.m.toFixed(1) : 'half', tx, ty + 9, 9, pv && pv.full ? '#A3E635' : '#8f9ac6', 'center', '800');
      ctx.restore();
    }
  }
  function drawFlying(ctx) {
    for (var i = 0; i < S.flying.length; i++) {
      var f = S.flying[i], k = TA.ease(f.t / 0.7), ox = TA.lerp(f.x0, 44, k), oy = TA.lerp(0, -400, k), sc = 1 - 0.65 * k;
      ctx.save(); ctx.globalAlpha = 1 - k * 0.8;
      ctx.translate(ox, CONE_Y + oy); ctx.scale(sc, sc); ctx.rotate(f.th * (1 - k));
      if (f.base === 'bowl') ctx.drawImage(bowlSprite(), -80, -10, 160, 90); else ctx.drawImage(coneSprite(), -40, -8, 80, 90);
      for (var j = 0; j < f.items.length; j++) { var it = f.items[j]; drawScoop(ctx, it.X, -it.u, it.f, 0, 1 - 0.3 * it.melt); if (it.cherry) drawCherry(ctx, 0, -it.u - 26, it.cherry === 'gold', 1, 0); }
      ctx.restore();
    }
  }

  function chip(ctx, x, y, r, fi) {
    drawScoop(ctx, x, y + 2, fi, 0, r / R, r / R);
  }
  function drawCustomer(ctx, x, y, o) {
    var bob = Math.sin(bgT * 3 + o.eye) * 1.5 + (o.mood > 0 ? -Math.abs(Math.sin(bgT * 14)) * 5 : 0), r = 19;
    ctx.save(); ctx.translate(x, y + bob);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 34, o.col, 0.35); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = o.col; ctx.beginPath(); ctx.ellipse(0, 2, r, r * 0.92, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-6, -8, 7, 4, -0.5, 0, TAU); ctx.fill();
    // little antenna curl on top
    ctx.strokeStyle = o.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(2, -15); ctx.quadraticCurveTo(8, -26, 0, -27); ctx.stroke();
    var blink = ((bgT + o.eye) % 3.2) < 0.12, look = C((S.cone.x - x) / 200, -1, 1) * 2.2;
    ctx.fillStyle = '#fff';
    if (blink) { ctx.fillRect(-10, -1, 7, 2); ctx.fillRect(3, -1, 7, 2); }
    else {
      ctx.beginPath(); ctx.arc(-6.5, -1, 4.5, 0, TAU); ctx.arc(6.5, -1, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0b0d1c'; ctx.beginPath(); ctx.arc(-6.5 + look, 0, 2.3, 0, TAU); ctx.arc(6.5 + look, 0, 2.3, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = '#0b0d1c'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (o.mood > 0) ctx.arc(0, 6, 6, 0.15, Math.PI - 0.15);
    else if (o.mood < 0) ctx.arc(0, 13, 5, Math.PI + 0.4, TAU - 0.4);
    else ctx.arc(0, 7, 3.5, 0.3, Math.PI - 0.3);
    ctx.stroke();
    ctx.restore();
  }
  function drawHud(g, ctx) {
    var dp = S.dayPar;
    // top row: day and goal pips, spare cones
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,18,0.82)'; TA.rrect(ctx, 8, 6, W - 16, 30, 12); ctx.fill();
    TA.text(ctx, dp.festival ? 'FESTIVAL' : 'DAY ' + S.day, 20, 21, 14, dp.festival ? '#FFD166' : '#35D9F2', 'left', '900');
    var px = dp.festival ? 108 : 82;
    if (dp.festival) TA.text(ctx, 'giant sundae', px, 21, 12, '#c9d2f5', 'left', '700');
    else {
      for (var i = 0; i < dp.goal; i++) {
        var done = i < S.dayServed;
        ctx.fillStyle = done ? '#A3E635' : 'rgba(255,255,255,0.14)';
        ctx.beginPath(); ctx.arc(px + i * 16, 21, 5.5, 0, TAU); ctx.fill();
        if (!done) { ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1; ctx.stroke(); }
      }
      TA.text(ctx, S.dayServed + '/' + dp.goal + ' orders', px + dp.goal * 16 + 2, 21, 11, '#8f9ac6', 'left', '700');
    }
    for (i = 0; i < 3; i++) {
      var cx = W - 26 - i * 22, on = i < S.cones;
      ctx.globalAlpha = on ? 1 : 0.2;
      ctx.fillStyle = '#f2b45e'; ctx.beginPath(); ctx.moveTo(cx - 7, 14); ctx.lineTo(cx + 7, 14); ctx.lineTo(cx, 31); ctx.closePath(); ctx.fill();
      ctx.fillStyle = on ? '#F472B6' : '#666'; ctx.beginPath(); ctx.arc(cx, 13, 6.5, Math.PI, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // order card
    var o = S.order, k = o ? TA.ease(o.inT) : 0, oy = 42;
    ctx.fillStyle = 'rgba(8,10,18,0.84)'; TA.rrect(ctx, 8, oy, W - 16, 58, 14); ctx.fill();
    ctx.strokeStyle = orderDone() ? 'rgba(163,230,53,0.75)' : 'rgba(139,92,246,0.45)'; ctx.lineWidth = 1.5; TA.rrect(ctx, 8, oy, W - 16, 58, 14); ctx.stroke();
    if (o) {
      ctx.globalAlpha = k;
      drawCustomer(ctx, 38, oy + 31, o);
      var len = o.seq.length, gap = len > 6 ? 31 : 36, r = len > 6 ? 12 : 13.5, x0 = 76;
      for (i = 0; i < len; i++) {
        var x = x0 + i * gap + (1 - k) * 30, y = oy + 29, isNext = i === o.prog;
        if (i < o.prog) { ctx.globalAlpha = k * 0.55; chip(ctx, x, y, r, o.seq[i]); ctx.globalAlpha = k; ctx.fillStyle = '#A3E635'; ctx.beginPath(); ctx.arc(x + r * 0.7, y + r * 0.6, 6, 0, TAU); ctx.fill(); TA.text(ctx, '✓', x + r * 0.7, y + r * 0.6 + 1, 9, '#0b0d1c', 'center', '900'); }
        else {
          if (isNext && S.phase === 'play') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 26, FL[o.seq[i]].c, 0.5 + 0.2 * Math.sin(bgT * 6)); ctx.restore(); }
          var sc = isNext ? 1.08 + 0.05 * Math.sin(bgT * 6) : 0.9;
          chip(ctx, x, y + (isNext ? 0 : 2), r * sc, o.seq[i]);
          if (isNext) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - 5, oy + 5); ctx.lineTo(x + 5, oy + 5); ctx.lineTo(x, oy + 10); ctx.closePath(); ctx.fill(); }
        }
      }
      var rx = W - 20;
      if (orderDone()) {
        TA.text(ctx, 'READY', rx, oy + 22, 13, '#A3E635', 'right', '900');
        TA.text(ctx, S.dayPar.festival ? 'golden cherry!' : 'serve or stack', rx, oy + 39, 10, '#c9d2f5', 'right', '700');
      } else {
        TA.text(ctx, FL[o.seq[o.prog]].name, rx, oy + 22, 12, FL[o.seq[o.prog]].c, 'right', '900');
        TA.text(ctx, S.combo >= 2 ? 'combo x' + S.combo : o.prog + '/' + len, rx, oy + 39, 10, S.combo >= 2 ? '#FFD166' : '#8f9ac6', 'right', '800');
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function drawBand(g, ctx) {
    // balance level on the left, the serve button on the right
    var ln = S.stack.length ? lean() : 0, f = C(ln / P.LIM, -1, 1);
    var bx = 16, by = 596, bw = 168, bh = 22;
    var slipping = S.slipT > 0.15 && S.stack.length > 0;
    if (!slipping) TA.text(ctx, 'BALANCE', bx + 2, 586, 10, '#8f9ac6', 'left', '800');
    ctx.fillStyle = 'rgba(8,10,18,0.7)'; TA.rrect(ctx, bx, by, bw, bh, 11); ctx.fill();
    var gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    gr.addColorStop(0, 'rgba(255,79,123,0.55)'); gr.addColorStop(0.22, 'rgba(255,209,102,0.35)'); gr.addColorStop(0.38, 'rgba(163,230,53,0.3)');
    gr.addColorStop(0.62, 'rgba(163,230,53,0.3)'); gr.addColorStop(0.78, 'rgba(255,209,102,0.35)'); gr.addColorStop(1, 'rgba(255,79,123,0.55)');
    ctx.fillStyle = gr; TA.rrect(ctx, bx + 2, by + 2, bw - 4, bh - 4, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx + bw / 2, by + 3); ctx.lineTo(bx + bw / 2, by + bh - 3); ctx.stroke();
    var bub = bx + bw / 2 + f * (bw / 2 - 12), danger = Math.abs(f) > 0.7;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, bub, by + bh / 2, 18, danger ? '#ff4f7b' : '#ffffff', danger ? 0.8 : 0.4); ctx.restore();
    ctx.fillStyle = danger ? '#ff6b8b' : '#ffffff'; ctx.beginPath(); ctx.arc(bub, by + bh / 2, 7, 0, TAU); ctx.fill();
    if (slipping) {
      var sf = C(S.slipT / SLIP, 0, 1);
      ctx.fillStyle = 'rgba(255,79,123,0.85)'; TA.rrect(ctx, bx, by + bh + 5, (bw) * sf, 4, 2); ctx.fill();
      TA.text(ctx, 'SLIPPING! ' + (f > 0 ? 'slide right ▶' : '◀ slide left') + ' or serve', bx, 586, 10, '#ff8fa8', 'left', '900');
    } else if (Math.abs(f) > 0.45) TA.text(ctx, f > 0 ? 'slide right ▶' : '◀ slide left', bx + bw / 2, by + bh + 12, 10, danger ? '#ff8fa8' : '#FFD166', 'center', '800');
    // serve button
    var sb = serveBtn(), pv = servePreview(), ready = orderDone() && S.stack.length > 0 && !S.dayPar.festival, can = !!pv && S.phase === 'play' && !S.pend;
    var pulse = ready ? 0.5 + 0.5 * Math.sin(bgT * 7) : 0;
    ctx.save();
    if (ready) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, sb.x + sb.w / 2, sb.y + sb.h / 2, 110, '#FFD166', 0.25 + 0.2 * pulse); ctx.globalCompositeOperation = 'source-over'; }
    if (ready) { var g2 = ctx.createLinearGradient(sb.x, 0, sb.x + sb.w, 0); g2.addColorStop(0, '#F472B6'); g2.addColorStop(1, '#FFD166'); ctx.fillStyle = g2; }
    else ctx.fillStyle = can ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.04)';
    TA.rrect(ctx, sb.x, sb.y, sb.w, sb.h, 23); ctx.fill();
    ctx.strokeStyle = ready ? '#fff4d6' : 'rgba(255,255,255,' + (can ? 0.35 : 0.12) + ')'; ctx.lineWidth = 1.5; TA.rrect(ctx, sb.x, sb.y, sb.w, sb.h, 23); ctx.stroke();
    if (S.serveDown) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; TA.rrect(ctx, sb.x, sb.y, sb.w, sb.h, 23); ctx.fill(); }
    var tc = ready ? '#1a0b1e' : can ? '#e8ecff' : '#5d6690';
    TA.text(ctx, ready ? 'SERVE' : can ? 'Serve early' : 'SERVE', sb.x + sb.w / 2, sb.y + (pv ? 17 : sb.h / 2 + 1), ready ? 18 : 15, tc, 'center', '900');
    if (pv) TA.text(ctx, (pv.full ? 'x' + pv.m.toFixed(1) + '  ' : 'half pay  ') + pv.pay, sb.x + sb.w / 2, sb.y + 34, 11, ready ? '#3b1430' : '#8f9ac6', 'center', '800');
    ctx.restore();
  }
  function serveBtn() { return { x: 208, y: 582, w: 178, h: 48 }; }
  function inServe(p) { var b = serveBtn(); return p.x > b.x - 6 && p.x < b.x + b.w + 6 && p.y > b.y - 8 && p.y < b.y + b.h + 8; }

  function label(ctx, s, x, y, size, col) {
    ctx.font = '900 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function wrap(ctx, s, x, y, maxW, size, col, lh) {
    ctx.font = '700 ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    var words = s.split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = words[i]; } else line = t;
    }
    if (line) lines.push(line);
    for (i = 0; i < lines.length; i++) TA.text(ctx, lines[i], x, y + i * lh, size, col, 'center', '700');
    return lines.length;
  }
  function drawTip(ctx) {
    if (!S.tip || S.phase === 'dayend' || S.phase === 'ending') return;
    var tp = TIPS[S.tip.id], t = S.tip.time, a = C(t / 0.25, 0, 1) * C((4.4 - t) / 0.4, 0, 1), y = 120 + (1 - TA.ease(C(t / 0.3, 0, 1))) * -16;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(10,12,30,0.9)'; TA.rrect(ctx, 26, y, W - 52, 66, 14); ctx.fill();
    ctx.strokeStyle = tp.c; ctx.lineWidth = 2; TA.rrect(ctx, 26, y, W - 52, 66, 14); ctx.stroke();
    TA.text(ctx, tp.t, W / 2, y + 17, 14, tp.c, 'center', '900');
    wrap(ctx, tp.s, W / 2, y + 37, W - 80, 12, '#e8ecff', 15);
    ctx.restore();
  }
  function drawBanner(ctx) {
    var b = S.banner; if (!b) return;
    var a = C(b.t / 0.25, 0, 1) * C((2.6 - b.t) / 0.4, 0, 1), sc = 1 + Math.max(0, 0.3 - b.t) * 1.2, y = 320;
    ctx.save(); ctx.globalAlpha = a;
    label(ctx, b.k, W / 2, y - 38, 13, '#35D9F2');
    label(ctx, b.h, W / 2, y, Math.round(30 * sc), '#ffffff');
    label(ctx, b.s, W / 2, y + 34, 16, '#FFD166');
    ctx.restore();
  }
  function card(ctx, y, h, edge) {
    ctx.fillStyle = 'rgba(14,16,40,0.95)'; TA.rrect(ctx, 30, y, W - 60, h, 20); ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 2; TA.rrect(ctx, 30, y, W - 60, h, 20); ctx.stroke();
  }
  function drawDayEnd(g, ctx) {
    var k = TA.ease(S.phaseT / 0.5), y = 190 + (1 - k) * 40;
    ctx.save(); ctx.globalAlpha = k;
    card(ctx, y, 190, 'rgba(163,230,53,0.7)');
    label(ctx, 'DAY ' + S.day + ' DONE!', W / 2, y + 40, 30, '#A3E635');
    TA.text(ctx, 'Tips today +' + S.dayTips, W / 2, y + 80, 17, '#ffffff', 'center', '800');
    TA.text(ctx, S.dayGift ? '+1 spare cone' : S.cones >= 3 ? 'Spare cones full' : S.day < FINAL ? 'A spare cone comes back after every second day' : 'No spare cones on Encore days', W / 2, y + 106, 13, S.dayGift ? '#FFD166' : '#8f9ac6', 'center', '700');
    var nx = S.day + 1, np = dayParams(nx);
    TA.text(ctx, 'Next: ' + (np.festival ? 'Festival day, the giant sundae' : np.encore ? np.name : 'Day ' + nx + ', ' + np.name.toLowerCase()), W / 2, y + 140, 13, '#35D9F2', 'center', '700');
    if (S.phaseT > 1.0) { ctx.globalAlpha = k * (0.6 + 0.4 * Math.sin(S.phaseT * 5)); TA.text(ctx, 'Tap to open the shop', W / 2, y + 168, 12, '#c9d2f5', 'center', '700'); }
    ctx.restore();
  }
  function drawEnding(g, ctx) {
    var k = TA.ease(S.phaseT / 0.6), y = 104 + (1 - k) * 40, ch = 420;
    ctx.save(); ctx.globalAlpha = k * 0.4; ctx.fillStyle = '#04050e'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = k;
    card(ctx, y, ch, 'rgba(255,209,102,0.8)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, W / 2, y + 190, 170, '#FFD166', 0.3 + 0.1 * Math.sin(S.phaseT * 3)); ctx.restore();
    var sc = 1 + Math.max(0, 0.4 - S.phaseT) * 1.2;
    label(ctx, 'FESTIVAL SUNDAE!', W / 2, y + 36, Math.round(28 * sc), '#FFD166');
    // the sundae itself, a little trophy
    var bx = W / 2, by = y + 236;
    ctx.save(); ctx.translate(bx, by); ctx.scale(0.6, 0.6);
    ctx.drawImage(bowlSprite(), -80, -10, 160, 90);
    for (var i = 0; i < 8; i++) drawScoop(ctx, Math.sin(i * 1.3 + S.phaseT * 2) * 4, -U0 - i * SH, i % 6, 0, 1);
    drawCherry(ctx, 0, -U0 - 8 * SH + 6, true, 1, 0);
    ctx.restore();
    var ty = y + 300;
    TA.text(ctx, 'All ' + FINAL + ' shop days done. Golden cherry +2000.', W / 2, ty, 13, '#e8ecff', 'center', '700');
    TA.text(ctx, 'Orders ' + S.served + ' · Tallest ' + S.tallest + ' · Score ' + g.score, W / 2, ty + 22, 12, '#c9d2f5', 'center', '700');
    TA.text(ctx, 'Encore days keep going and get harder.', W / 2, ty + 44, 12, '#A3E635', 'center', '700');
    S.btns = [];
    if (S.phaseT > 1.2) {
      var bw = 146, bh = 46, byy = y + ch - bh - 16, b1 = 44, b2 = W - 44 - bw;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, b1, byy, bw, bh, 23); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; TA.rrect(ctx, b1, byy, bw, bh, 23); ctx.stroke();
      TA.text(ctx, 'Finish run', b1 + bw / 2, byy + bh / 2 + 1, 15, '#ffffff', 'center', '800');
      var gg = ctx.createLinearGradient(b2, 0, b2 + bw, 0); gg.addColorStop(0, '#A3E635'); gg.addColorStop(1, '#35D9F2');
      ctx.fillStyle = gg; TA.rrect(ctx, b2, byy, bw, bh, 23); ctx.fill();
      TA.text(ctx, 'Keep scooping ▶', b2 + bw / 2, byy + bh / 2 + 1, 14, '#06102a', 'center', '900');
      S.btns.push({ id: 'finish', x: b1, y: byy, w: bw, h: bh }, { id: 'encore', x: b2, y: byy, w: bw, h: bh });
    }
    ctx.restore();
  }
  function drawTop(g, ctx) {
    if (!S) return;
    var st = g.state();
    if (st === 'ready') { drawDemo(ctx); return; }
    drawHud(g, ctx);
    drawBand(g, ctx);
    if (st !== 'play' && st !== 'paused') return;
    drawTip(ctx);
    if (S.phase !== 'dayend' && S.phase !== 'ending') drawBanner(ctx);
    if (S.phase === 'dayend') drawDayEnd(g, ctx);
    if (S.phase === 'ending') drawEnding(g, ctx);
  }
  /* the start screen: a little tower sways on its own */
  function drawDemo(ctx) {
    var x = W / 2, th = Math.sin(bgT * 1.3) * 0.12;
    ctx.save(); ctx.translate(x, CONE_Y); ctx.drawImage(coneSprite(), -40, -8, 80, 90);
    var X = 0;
    for (var i = 0; i < 6; i++) {
      X += [0, 6, -4, 7, -5, 3][i];
      var u = U0 + i * SH;
      drawScoop(ctx, X * Math.cos(th) + u * Math.sin(th), -u * Math.cos(th) + X * Math.sin(th), [0, 1, 2, 3, 4, 5][i], th, 1);
    }
    ctx.restore();
    var fy = ((bgT * 120) % 420) + 60;
    drawScoop(ctx, x + 70, fy, 0, bgT, 1, 1, 0.8);
    drawScoop(ctx, x - 90, ((bgT * 100 + 200) % 420) + 60, 3, -bgT, 1, 1, 0.8);
  }

  function idle(g, dt) { bgT += dt; if (S && S.phase === 'lost') { for (var i = S.debris.length - 1; i >= 0; i--) { var d = S.debris[i]; d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; if (d.y > FLOOR - 10) S.debris.splice(i, 1); } } }

  function hitBtn(x, y) { for (var i = 0; i < S.btns.length; i++) { var b = S.btns[i]; if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b.id; } return null; }
  function encore(g) { S.endless = true; S.btns = []; startDay(g, FINAL + 1); }
  function skipDayEnd(g) { if (S.phase === 'dayend' && S.phaseT > 1.0) startDay(g, S.day + 1); }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__scoopsway = function () { return S; };
    window.__scoopswayCore = { P: P, lean: lean, topInfo: topInfo, sums: sums, dayParams: dayParams, servePreview: servePreview, orderDone: orderDone, needF: needF, serveBtn: serveBtn, CONE_Y: CONE_Y, FINAL: FINAL, FLOOR: FLOOR,
      jump: function (d) { startDay(TA.current, d); }, mult: mult };
  }
  TA.run({
    slug: 'scoop-stack', width: W, height: H, maxScale: 1.25,
    coachAt: 0.11,
    waitForInput: true,
    coach: 'Slide your finger to move the cone. Catch the flavours in order, then tap SERVE.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Seven shop days, then the festival sundae, then Encore days. Three spare cones.' },
      { id: 'daily', label: "Today's run", hint: 'Same orders and drops for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 53,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    onPause: function () { S.keyDir = 0; S.serveDown = false; },
    down: function (g, p, e) {
      if (S.phase === 'ending') { var id = hitBtn(p.x, p.y); if (id === 'finish') finishRun(g); else if (id === 'encore') encore(g); return; }
      if (S.phase === 'dayend') { skipDayEnd(g); return; }
      if (inServe(p)) { S.serveDown = true; return; }
      S.cone.tx = C(p.x, XMIN, XMAX);
    },
    move: function (g, p, dx, dy, e) {
      if (S.serveDown) return;
      if (e && e.pointerType === 'mouse') { if (p.y < BAND + 4 || g.ptr.down) S.cone.tx = C(p.x, XMIN, XMAX); return; }
      if (g.ptr.down) S.cone.tx = C(p.x, XMIN, XMAX);
    },
    up: function (g, p) {
      if (S.serveDown) { S.serveDown = false; if (inServe(p)) serve(g); }
    },
    key: function (g, k) {
      if (S.phase === 'ending') { if (k === 'Enter' || k === 'Space') encore(g); else if (k === 'KeyF') finishRun(g); return; }
      if (S.phase === 'dayend') { if (k === 'Enter' || k === 'Space') skipDayEnd(g); return; }
      if (k === 'ArrowLeft' || k === 'KeyA') { S.keyDir = -1; S.cone.tx = S.cone.x; }
      else if (k === 'ArrowRight' || k === 'KeyD') { S.keyDir = 1; S.cone.tx = S.cone.x; }
      else if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'Enter') serve(g);
    },
    keyup: function (g, k) {
      if ((k === 'ArrowLeft' || k === 'KeyA') && S.keyDir < 0) S.keyDir = g.keys.ArrowRight || g.keys.KeyD ? 1 : 0;
      else if ((k === 'ArrowRight' || k === 'KeyD') && S.keyDir > 0) S.keyDir = g.keys.ArrowLeft || g.keys.KeyA ? -1 : 0;
      if (!S.keyDir) S.cone.tx = C(S.cone.x + S.cone.v * 0.06, XMIN, XMAX);
    }
  });
})();
