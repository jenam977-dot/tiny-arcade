/* Beat Hop — a glowing ball rolls along a neon track while a song plays,
   built live from TA.tone and TA.note. Every spike, gap and pillar sits on a
   beat: tap on the beat to hop, hold over the long green gaps, double tap the
   tall pink pillars. Perfect hops build a combo, and the combo brings in the
   next layer of the music. The world moves in beats, not pixels: the ball's
   jump arcs are measured in beats too, so the same hop clears the same
   obstacle at any tempo. Every section is checked by a ghost that jumps
   exactly on the beats before it is used, so a perfect run never crashes.
   Built on js/kit.js. */
(function () {
  'use strict';
  var C = TA.clamp, W = 400, H = 640;
  var PXB = 100;                 // pixels per beat along the track
  var GY = 430;                  // ground line
  var BX = 84;                   // ball screen x
  var R = 12, HR = 9;            // drawn radius, hit radius
  var STEP = 1 / 240;            // physics step, in beats
  /* jump arcs, all in beats: a tap lasts 0.75 beat and peaks at 66 px;
     holding after the peak floats down to land 1.5 beats after take-off;
     a second tap in the air kicks up again. */
  var JH = 66, JD = 0.75, G = 8 * JH / (JD * JD), V0 = 4 * JH / JD;
  var GF = 2 * JH / Math.pow(1.5 - JD / 2, 2), V2 = 380;
  var BUF_H = 20, LAND_TOL = 4, PIT_EDGE = 4, FALL_DEAD = -34;
  var SEC_BEATS = 32;
  var LAYERS = [
    { name: 'BEAT', at: 0, col: '#8B5CF6' },
    { name: 'HATS', at: 4, col: '#4D8DFF' },
    { name: 'CLAP', at: 8, col: '#35D9F2' },
    { name: 'KEYS', at: 14, col: '#A3E635' },
    { name: 'LEAD', at: 22, col: '#F472B6' },
    { name: 'SPARK', at: 32, col: '#FFD166' }
  ];
  /* obstacle shapes relative to the take-off beat b0 */
  var KIND = {
    spike: { c: 0.375, w: 15, ht: 34, cool: 1, col: '#35D9F2' },
    gap: { a: 0.2, e: 0.55, cool: 1, col: '#35D9F2' },
    long: { a: 0.3, e: 1.25, cool: 2, col: '#A3E635' },
    pillar: { c: 0.9, w: 8, ht: 80, cool: 2, col: '#F472B6' }
  };
  var SECS = [
    { name: 'Warm Up', sub: 'Tap on the beat to hop' },
    { name: 'Long Gaps', sub: 'Hold over the green gaps to float' },
    { name: 'Double Up', sub: 'Double tap the tall pink pillars' },
    { name: 'Groove', sub: 'More beats, more speed' },
    { name: 'Offbeat', sub: 'Some hops land between the beats' },
    { name: 'Drive', sub: 'Every type, faster' },
    { name: 'Fever', sub: 'Keep the combo alive' },
    { name: 'Overdrive', sub: 'Full speed ahead' }
  ];
  function secInfo(s) { return s < SECS.length ? SECS[s] : { name: 'Encore ' + (s - SECS.length + 1), sub: 'Faster and faster' }; }
  function bpmOf(s) { return s < 12 ? 100 + 5 * s : Math.min(185, 160 + 2 * (s - 11)); }
  var PENT = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
  var PROGS = [
    [[0, 1], [8, 0], [3, 0], [10, 0]],
    [[0, 1], [5, 1], [8, 0], [7, 0]],
    [[0, 1], [10, 0], [8, 0], [7, 0]],
    [[0, 1], [3, 0], [10, 0], [5, 1]],
    [[8, 0], [10, 0], [0, 1], [0, 1]]
  ];
  var KEYS = [45, 43, 47, 41, 44]; // A2 G2 B2 F2 G#2
  function midiF(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  var S = null;

  /* ---------- time <-> beats ---------- */
  function secAtBeat(b) {
    var s = Math.max(0, Math.floor(b / SEC_BEATS));
    ensureSec(s);
    return S.secs[s];
  }
  function timeAt(b) { var sc = secAtBeat(b); return sc.t0 + (b - sc.b0) * 60 / sc.bpm; }
  function beatAt(t) {
    var s = 0;
    while (true) { ensureSec(s + 1); if (S.secs[s + 1].t0 > t) break; s++; }
    var sc = S.secs[s];
    return sc.b0 + (t - sc.t0) * sc.bpm / 60;
  }

  /* ---------- song + chart generation (all from S.rng) ---------- */
  function ensureSec(s) { while (S.secs.length <= s) genSec(S.secs.length); }
  function genSec(s) {
    var r = S.rng, prev = S.secs[s - 1];
    var sc = {
      s: s, b0: s * SEC_BEATS, bpm: bpmOf(s),
      t0: prev ? prev.t0 + SEC_BEATS * 60 / prev.bpm : 0,
      prog: s === 0 ? PROGS[0] : r.pick(PROGS), bass: [], mel: [], obsFrom: S.obs.length, crashes: 0
    };
    // bass: eight 8ths per bar, 0 root 1 octave 2 fifth -1 rest
    var BP = [[0, -1, 1, 0, 0, -1, 1, 2], [0, 0, 1, 0, 0, 2, 1, 0], [0, -1, 0, 1, 0, -1, 2, 1], [0, 1, 0, 1, 0, 1, 2, 1]];
    sc.bass = s === 0 ? BP[0] : r.pick(BP);
    // melody: a 2 bar phrase of 16 8th slots over the minor pentatonic
    var p = r.int(2, 5);
    for (var k = 0; k < 16; k++) {
      var on = k === 0 || r() < (k % 2 ? 0.38 : 0.7);
      if (on && k) p = C(p + r.pick([-2, -1, -1, 1, 1, 2, 0]), 0, PENT.length - 1);
      sc.mel.push(on ? p : -1);
    }
    S.secs.push(sc);
    genChart(sc);
  }

  function weights(s) {
    if (s === 0) return { spike: 0.8, gap: 0.2 };
    if (s === 1) return { spike: 0.55, gap: 0.2, long: 0.25 };
    if (s === 2) return { spike: 0.45, gap: 0.13, long: 0.17, pillar: 0.25 };
    return { spike: 0.4, gap: 0.16, long: 0.21, pillar: 0.23 };
  }
  function pickKind(r, w, offbeat) {
    if (offbeat) return r() < 0.75 ? 'spike' : 'gap';
    var tot = 0, k;
    for (k in w) tot += w[k];
    var x = r() * tot;
    for (k in w) { x -= w[k]; if (x <= 0) return k; }
    return 'spike';
  }
  function makeOb(kind, b0) {
    var K = KIND[kind], o = { k: kind, b0: b0, done: null, skip: false, d1: null, d2: null, lit: 0 };
    if (K.c != null) { o.c = b0 + K.c; o.w = K.w; o.ht = K.ht; o.end = o.c + (K.w + HR) / PXB; }
    else { o.a = b0 + K.a; o.e = b0 + K.e; o.end = o.e; }
    return o;
  }
  function genChart(sc) {
    var r = S.rng, s = sc.s, w = weights(s);
    var pOn = Math.min(0.84, 0.44 + s * 0.045), pOff = s >= 4 ? Math.min(0.32, 0.12 + (s - 4) * 0.03) : 0;
    var list = [], free = Math.max(S.nextFree, sc.b0 + (s === 0 ? 6 : 0));
    var force = s === 1 ? 'long' : s === 2 ? 'pillar' : null, forceAt = sc.b0 + 4;
    for (var p = sc.b0; p < sc.b0 + SEC_BEATS - 1e-9; p += 0.5) {
      if (p < free - 1e-9) continue;
      var off = (p % 1) !== 0, kind = null;
      if (force && p >= forceAt) { kind = force; force = null; }
      else if (off) { if (pOff && r() < pOff) kind = pickKind(r, w, true); }
      else {
        var bi = (p - sc.b0) % 4, pr = pOn * (bi === 0 || bi === 2 ? 1.15 : 0.85);
        if (r() < pr) kind = pickKind(r, w, false);
      }
      if (!kind) continue;
      list.push(makeOb(kind, p));
      free = p + KIND[kind].cool;
    }
    // ghost check: the perfect player must clear every obstacle; drop any that can't be
    var guard = 0;
    while (guard++ < 60) {
      var ghost = cloneP(S.ghost), all = S.obs.slice(Math.max(0, S.obs.length - 6)).concat(list);
      var hit = ghostRun(ghost, all, sc.b0 + SEC_BEATS);
      if (!hit) { S.ghost = ghost; break; }
      var ix = list.indexOf(hit);
      if (ix < 0) { S.ghostFails++; S.ghost = ghost; break; }
      if (S.dropLog) S.dropLog.push(hit.k + '<-' + (ix ? list[ix - 1].k + '+' + (hit.b0 - list[ix - 1].b0) : 'start')); list.splice(ix, 1); S.ghostDrops++;
    }
    for (var i = 0; i < list.length; i++) S.obs.push(list[i]);
    S.nextFree = list.length ? Math.max(sc.b0 + SEC_BEATS, list[list.length - 1].b0 + KIND[list[list.length - 1].k].cool) : sc.b0 + SEC_BEATS;
    if (S.nextFree < sc.b0 + SEC_BEATS) S.nextFree = sc.b0 + SEC_BEATS;
    sc.count = list.length;
  }
  /* the perfect plan: take off exactly on b0, hold through long gaps,
     second tap exactly half a beat later on pillars */
  function planOf(o) {
    var ev = [{ b: o.b0, down: true }];
    if (o.k === 'long') ev.push({ b: o.b0 + 1.45, down: false });
    else ev.push({ b: o.b0 + 0.1, down: false });
    if (o.k === 'pillar') { ev.push({ b: o.b0 + 0.5, down: true }); ev.push({ b: o.b0 + 0.6, down: false }); }
    return ev;
  }
  function ghostRun(P, obs, until) {
    var ev = [], i;
    for (i = 0; i < obs.length; i++) ev = ev.concat(planOf(obs[i]));
    ev.sort(function (a, b) { return a.b - b.b; });
    var ei = 0, held = false;
    while (ei < ev.length && ev[ei].b < P.b - 1e-6) { held = ev[ei].down; ei++; }
    var lo = 0, near = obs.slice(0, 12);
    while (P.b < until - 1e-9) {
      while (ei < ev.length && ev[ei].b <= P.b + 1e-6) {
        if (ev[ei].down) { held = true; press(P); } else held = false;
        ei++;
      }
      if (lo < obs.length && obs[lo].end < P.b - 0.5) { while (lo < obs.length && obs[lo].end < P.b - 0.5) lo++; near = obs.slice(lo, lo + 12); }
      var res = physStep(P, STEP, held, near);
      P.b = Math.round(P.b / STEP) * STEP; // keep the ghost exactly on the step grid
      if (res) return res.o || obs[0];
    }
    return null;
  }

  /* ---------- physics (shared by the player and the ghost) ---------- */
  function newP(b) { return { b: b, h: 0, vy: 0, air: false, dbl: false, didDbl: false, buf: -9, inv: -9, tk: -9 }; }
  function cloneP(P) { var o = {}; for (var k in P) o[k] = P[k]; return o; }
  function groundAt(b, obs, inv) {
    if (inv) return true;
    var x = b * PXB;
    for (var i = 0; i < obs.length; i++) {
      var o = obs[i];
      if (o.a == null || o.skip) continue;
      if (o.a > b + 1) break;
      if (x > o.a * PXB + PIT_EDGE && x < o.e * PXB - PIT_EDGE) return false;
    }
    return true;
  }
  /* returns 'jump', 'double' or null */
  function press(P) {
    if (!P.air || (P.h > -8 && P.vy <= 0 && P.falling)) {
      P.air = true; P.vy = V0; P.dbl = true; P.didDbl = false; P.falling = false; P.tk = P.b; P.h = Math.max(0, P.h);
      return 'jump';
    }
    if (P.dbl && !(P.vy < 0 && P.h < BUF_H)) { P.vy = V2; P.dbl = false; P.didDbl = true; return 'double'; }
    P.buf = P.b;
    return null;
  }
  function segD2(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy);
    t = C(t, 0, 1);
    var qx = ax + t * dx - px, qy = ay + t * dy - py;
    return qx * qx + qy * qy;
  }
  function hitOb(o, x, cy) {
    if (o.c == null || o.skip) return false;
    var px = x - o.c * PXB;
    if (Math.abs(px) > o.w + HR + 1) return false;
    if (o.k === 'spike') {
      if (segD2(px, cy, -o.w, 0, 0, o.ht) < HR * HR || segD2(px, cy, 0, o.ht, o.w, 0) < HR * HR) return true;
      return Math.abs(px) < o.w && cy < o.ht * (1 - Math.abs(px) / o.w);
    }
    var dx = Math.max(Math.abs(px) - o.w, 0), dy = Math.max(cy - o.ht, 0);
    return dx * dx + dy * dy < HR * HR;
  }
  /* one fixed step; returns null or {kind:'hit'|'fall', o} */
  function physStep(P, db, held, obs) {
    var inv = P.b < P.inv;
    if (P.air) {
      var g = (held && P.vy <= 0 && !P.didDbl && !P.falling) ? GF : G;
      P.vy -= g * db; P.h += P.vy * db;
    }
    P.b += db;
    var ground = groundAt(P.b, obs, inv);
    if (P.air && P.h <= 0 && P.vy < 0) {
      if (ground) {
        if (P.h > -LAND_TOL || inv) {
          P.h = 0; P.vy = 0; P.air = false; P.falling = false; P.landed = true;
          if (P.b - P.buf < 0.2) { P.buf = -9; press(P); P.bufJump = true; }
        } else return { kind: 'fall', o: pitAt(P.b - 0.1, obs) };
      }
    }
    if (!P.air && !ground) { P.air = true; P.vy = 0; P.dbl = false; P.didDbl = false; P.falling = true; }
    if (P.h < FALL_DEAD) return { kind: 'fall', o: pitAt(P.b, obs) };
    if (!inv) {
      var x = P.b * PXB, cy = R + P.h;
      for (var i = 0; i < obs.length; i++) {
        var o = obs[i];
        if (o.b0 > P.b + 1) break;
        if (o.end < P.b - 0.3) continue;
        if (hitOb(o, x, cy)) return { kind: 'hit', o: o };
      }
    }
    return null;
  }
  function pitAt(b, obs) {
    var best = null;
    for (var i = 0; i < obs.length; i++) { var o = obs[i]; if (o.a != null && !o.skip && o.a - 0.3 <= b && o.e + 0.3 >= b) best = o; }
    return best;
  }

  /* ---------- run ---------- */
  function newRun(g, demo) {
    var seed = Math.floor(g.rng() * 4294967296);
    S = {
      rng: TA.rng(seed), seed: seed, secs: [], obs: [], nextFree: 0, ghost: newP(-2), ghostDrops: 0, ghostFails: 0,
      demo: !!demo, T: -60 / 100 * 4, B: -4, P: newP(-4), frameMs: 0, q: [], held: 0, srcs: {},
      hearts: 3, combo: 0, bestCombo: 0, perfects: 0, goods: 0, crashes: 0, cleared: 0, oi: 0, curO: null,
      sec: -1, maxSec: 0, banner: null, jdg: null, step16: -17, pulse: 0, kick: 0, snare: 0, hat: 0, lead: 0,
      eq: [], isHeld: false, trail: [], squash: 0, dead: false, deadT: 0, overSent: false, layerUp: 0, layerAt: [0, 0, 0, 0, 0, 0],
      roll: 0, flashHit: 0, hint: 1, firsts: {}, stars: [], shown: { spike: 0, gap: 0, long: 0, pillar: 0 }, lastLayers: 1
    };
    S.ghost.b = -2;
    S.warmB = !demo && g.mode !== 'daily' && TA.store.get('tinyarcade_plays_beat-hop', 0) <= 3 ? SEC_BEATS : 0;
    ensureSec(2);
    S.T = -4 * 60 / bpmOf(0); S.B = -4; S.P = newP(-4);
    var sr = TA.rng(77);
    for (var i = 0; i < 46; i++) S.stars.push({ x: sr() * W, y: sr() * 300, r: 0.5 + sr() * 1.3, ph: sr() * 6.28, z: 0.05 + sr() * 0.2 });
    for (i = 0; i < 24; i++) S.eq.push(0);
    if (!demo) { g.stat('lives', 3); g.stat('combo', 0); }
  }
  function layersOn() {
    var n = 0;
    for (var i = 0; i < LAYERS.length; i++) if (S.combo >= LAYERS[i].at) n = i + 1;
    return n;
  }
  function mult() { return layersOn(); }

  /* ---------- input ---------- */
  function nowT() {
    var el = C((performance.now() - S.frameMs) / 1000, 0, 0.05);
    return S.T + el;
  }
  function inputDown(g, src) {
    if (!S || S.dead || S.demo) return;
    if (S.srcs[src]) return;
    S.srcs[src] = true; S.held++;
    var b = Math.max(S.B, beatAt(nowT()));
    S.q.push({ b: b, down: true });
  }
  function inputUp(g, src) {
    if (!S || !S.srcs[src]) return;
    delete S.srcs[src]; S.held = Math.max(0, S.held - 1);
    if (S.held === 0) S.q.push({ b: Math.max(S.B, beatAt(nowT())), down: false });
  }

  /* ---------- per frame ---------- */
  function advance(g, dt) {
    S.T += dt;
    S.frameMs = performance.now();
    var target = beatAt(S.T);
    ensureSec(Math.floor(target / SEC_BEATS) + 2);
    S.q.sort(function (a, b) { return a.b - b.b; });
    var P = S.P, obs = S.obs, lo = Math.max(0, S.oi - 2);
    var near = obs.slice(lo, lo + 14);
    while (P.b < target - 1e-9) {
      while (S.q.length && S.q[0].b <= P.b + 1e-9) {
        var e = S.q.shift();
        S.isHeld = e.down;
        if (e.down) onPress(g, press(P));
      }
      var res = physStep(P, Math.min(STEP, target - P.b), !!S.isHeld, near);
      if (P.bufJump) { P.bufJump = false; onPress(g, 'jump'); }
      if (P.landed) { P.landed = false; onLand(g); }
      if (res) { crash(g, res); if (S.dead) break; }
    }
    S.B = P.b;
    if (S.q.length && S.q[0].b < S.B) S.q[0].b = S.B;
    judgePassed(g);
  }
  function onPress(g, what) {
    if (!what) return;
    var P = S.P;
    if (what === 'jump') {
      var best = null, bd = 9;
      for (var i = Math.max(0, S.oi - 1); i < S.obs.length && i < S.oi + 6; i++) {
        var o = S.obs[i];
        if (o.done || o.skip || o.d1 != null) continue;
        var d = P.b - o.b0;
        if (d >= -0.5 && d <= 0.45 && Math.abs(d) < bd) { bd = Math.abs(d); best = o; }
      }
      S.curO = best;
      if (best) { best.d1 = P.b - best.b0; best.lit = 1; }
      if (!S.demo) {
        var ch = chordAt(P.b);
        TA.tone({ f: midiF(S.key + 24 + ch[0]), f2: midiF(S.key + 31 + ch[0]), d: 0.09, type: 'triangle', v: 0.1 });
      }
      S.squash = -0.5;
      g.fx.spray(BX, GY, '#8B5CF6', 6, Math.PI * 0.85, 0.7, 140, 300);
    } else if (what === 'double') {
      var cur = S.curO;
      if (cur && cur.k === 'pillar' && cur.d2 == null) cur.d2 = P.b - (cur.b0 + 0.5);
      if (!S.demo) TA.tone({ f: midiF(S.key + 36), f2: midiF(S.key + 43), d: 0.1, type: 'square', v: 0.06 });
      g.fx.ring(BX, GY - R - P.h, '#F472B6', 26, 0.3);
      g.fx.burst(BX, GY - R - P.h, '#F472B6', 8, 160, 2.5, 0.35);
    }
  }
  function onLand(g) {
    S.squash = 0.55;
    g.fx.spray(BX, GY, '#4D8DFF', 5, -Math.PI / 2, 2.6, 90, 200);
  }
  function chordAt(b) { var sc = secAtBeat(Math.max(0, b)); return sc.prog[Math.floor(Math.floor((Math.max(0, b) - sc.b0) / 4) / 2) % 4]; }
  function perfectWin(b) { var sc = secAtBeat(b); return Math.min(0.1, 0.055 * sc.bpm / 60); }
  function judgePassed(g) {
    while (S.oi < S.obs.length) {
      var o = S.obs[S.oi];
      if (o.done || o.skip) { S.oi++; continue; }
      if (S.B < o.end + 0.02) break;
      var pw = perfectWin(o.b0);
      var perfect = o.d1 != null && Math.abs(o.d1) <= pw && (o.k !== 'pillar' || (o.d2 != null && Math.abs(o.d2) <= pw));
      o.done = perfect ? 'perfect' : 'good';
      S.oi++;
      if (S.demo) continue;
      S.cleared++;
      var x = BX + (o.end - S.B) * PXB - 30, y = GY - 120;
      if (perfect) {
        S.perfects++;
        var before = layersOn();
        S.combo++; if (S.combo > S.bestCombo) S.bestCombo = S.combo;
        var pts = 100 * mult();
        g.addScore(pts);
        S.jdg = { txt: 'PERFECT', col: '#FFD166', t: 0, pts: pts };
        TA.tone({ f: midiF(S.key + 36 + PENT[S.combo % 8]), d: 0.11, type: 'sine', v: 0.09 });
        g.fx.burst(BX, GY - R - S.P.h, '#FFD166', 10, 220, 2.6, 0.4);
        var after = layersOn();
        if (after > before) {
          S.layerUp = 1; S.layerAt[after - 1] = 1;
          g.fx.text(W / 2, 330, LAYERS[after - 1].name + ' join in!', LAYERS[after - 1].col, 20);
          g.sfx('combo', Math.min(12, after * 2));
          g.fx.flash(LAYERS[after - 1].col, 0.08);
        } else if (S.combo % 10 === 0) g.sfx('combo', Math.min(12, S.combo / 10));
      } else {
        S.goods++;
        var gp = 40 * mult();
        g.addScore(gp);
        var el = o.d1 == null ? '' : (o.d1 < 0 ? 'Early' : 'Late');
        if (o.k === 'pillar' && o.d1 != null && Math.abs(o.d1) <= pw && o.d2 != null) el = o.d2 < 0 ? '2nd early' : '2nd late';
        S.jdg = { txt: 'GOOD', col: '#35D9F2', t: 0, pts: gp, el: el };
      }
      g.stat('combo', S.combo);
    }
  }
  function crash(g, res) {
    var P = S.P, o = res.o;
    if (S.demo) { // the demo never crashes on purpose; just clear the way
      if (o) o.skip = true;
      P.inv = P.b + 1;
      if (P.h < 0) { P.h = 0; P.air = true; P.vy = 200; }
      return;
    }
    if (o) { o.done = 'miss'; o.skip = true; }
    /* a crash costs no heart before the first cleared obstacle (first half of
       section 1), nor anywhere in section 1 during a player's first Endless runs */
    var free = P.b < S.warmB || (S.cleared === 0 && P.b < SEC_BEATS / 2);
    if (!free) S.hearts--;
    S.crashes++;
    var sc = secAtBeat(P.b); sc.crashes++;
    var lost = S.combo;
    S.combo = 0;
    g.stat('lives', Math.max(0, S.hearts)); g.stat('combo', 0);
    var y = GY - R - Math.max(P.h, -20);
    g.fx.burst(BX, y, '#F472B6', 22, 300, 3.2, 0.6);
    g.fx.ring(BX, y, '#ff4f7b', 54, 0.4);
    g.fx.shake(9, 0.3);
    g.fx.flash('#ff2e5b', 0.22);
    g.sfx('hurt'); g.buzz(60);
    S.flashHit = 1;
    S.jdg = { txt: res.kind === 'fall' ? 'FELL IN' : 'CRASH', col: '#ff6b8b', t: 0, el: free ? (P.b < S.warmB ? 'Warm-up: no heart lost' : 'Tap just as you reach it') : lost >= 4 ? 'Combo ' + lost + ' lost' : '' };
    if (S.hearts <= 0) { die(g); return; }
    // recover: a short shield, the next two beats of obstacles fade out
    P.inv = P.b + 2;
    for (var i = Math.max(0, S.oi - 2); i < S.obs.length; i++) {
      var ob = S.obs[i];
      if (ob.b0 > P.b + 2) break;
      if (!ob.done && ob.end > P.b - 0.5) ob.skip = true;
    }
    if (P.h < 0) P.h = 0;
    P.air = true; P.vy = 230; P.dbl = false; P.didDbl = true; P.falling = false;
  }
  function die(g) {
    S.dead = true; S.deadT = 0;
    var P = S.P;
    g.fx.burst(BX, GY - R - Math.max(0, P.h), '#35D9F2', 40, 380, 3.6, 0.9);
    g.fx.burst(BX, GY - R - Math.max(0, P.h), '#ffffff', 14, 200, 2.4, 0.6);
    g.fx.shake(14, 0.5);
    g.sfx('boom');
    TA.tone({ f: 330, f2: 55, d: 1.1, type: 'sawtooth', v: 0.1 });
  }
  function finish(g) {
    if (S.overSent) return;
    S.overSent = true;
    var info = secInfo(S.maxSec);
    var tot = S.perfects + S.goods;
    g.over({
      title: 'Out of hearts',
      message: 'You reached section ' + (S.maxSec + 1) + ': ' + info.name + ' at ' + bpmOf(S.maxSec) + ' BPM.',
      stats: [['Perfect', S.perfects], ['Good', S.goods], ['Best combo', S.bestCombo], ['On the beat', tot ? Math.round(S.perfects / tot * 100) + '%' : '0%']],
      delay: 300
    });
  }

  function sectionTick(g) {
    var s = Math.floor(Math.max(0, S.B) / SEC_BEATS);
    if (S.B < 0 || s === S.sec) return;
    var prev = S.sec;
    S.sec = s; S.maxSec = Math.max(S.maxSec, s);
    var info = secInfo(s);
    S.banner = { t: 0, title: s === 0 ? info.name : 'Section ' + (s + 1) + ' · ' + info.name, sub: info.sub, bpm: bpmOf(s) };
    if (S.demo) return;
    g.stat('section', s + 1);
    if (prev >= 0) {
      var ps = S.secs[prev];
      if (ps.crashes === 0) {
        var bonus = 300 * (prev + 1);
        g.addScore(bonus);
        g.fx.text(W / 2, 150, 'Clean section +' + bonus, '#A3E635', 18);
        if (S.hearts < 3 && prev >= 1) { S.hearts++; g.stat('lives', S.hearts); g.fx.text(W / 2, 174, 'Heart back', '#F472B6', 16); }
        g.sfx('power');
      } else g.sfx('whoosh');
    }
  }

  /* ---------- music ---------- */
  function schedule(g) {
    if (S.demo || S.dead) return;
    var ac = null;
    try { ac = TA.isMuted() ? null : TA.audioContext(); } catch (e) { ac = null; }
    /* song time -> audio time: a smoothed offset, so tones land on the beat
       grid even though the audio clock only moves in coarse blocks */
    if (ac) {
      var raw = ac.currentTime - S.T;
      if (S.aoff == null || Math.abs(raw - S.aoff) > 0.06) S.aoff = raw;
      else S.aoff += (raw - S.aoff) * 0.03;
    }
    var look = S.T + 0.12, first = S.step16 + 1, n;
    // 16th steps; step n is beat n/4
    for (n = first; ; n++) {
      var b = n / 4, t = timeAt(b);
      if (t > look) break;
      S.step16 = n;
      if (t < S.T - 0.02 || !ac) continue;
      var at = t + S.aoff - ac.currentTime;
      if (at < -0.015) continue;
      playStep(n, Math.max(0, at));
    }
  }
  function playStep(n, at) {
    var b = n / 4, st = ((n % 16) + 16) % 16;
    if (b < 0) { if (st % 4 === 0) TA.tone({ f: 1500, d: 0.03, type: 'square', v: 0.06, at: at }); return; }
    var sc = secAtBeat(b), bar = Math.floor((b - sc.b0) / 4), chord = sc.prog[Math.floor(bar / 2) % 4];
    var L = layersOn(), key = S.key, root = key + chord[0], beatLen = 60 / sc.bpm, i;
    // kick on every beat (the pulse you jump to)
    if (st % 4 === 0) {
      TA.tone({ f: 160, f2: 42, d: 0.2, type: 'sine', v: 0.55, at: at });
      TA.tone({ noise: true, f: 2400, d: 0.018, v: 0.12, at: at });
    }
    // bass on 8ths
    if (st % 2 === 0) {
      var bv = sc.bass[st / 2];
      if (bv >= 0) {
        var semi = bv === 1 ? 12 : bv === 2 ? 7 : 0;
        TA.tone({ f: midiF(root + semi), d: beatLen * 0.45, type: 'triangle', v: 0.26, at: at });
        TA.tone({ f: midiF(root + semi) * 2, d: beatLen * 0.3, type: 'square', v: 0.035, at: at });
      }
    }
    if (L >= 2) { // hats on offbeat 8ths, soft 16ths later
      if (st % 4 === 2) TA.tone({ noise: true, f: 7500, hp: true, d: 0.05, v: 0.09, at: at });
      else if (sc.s >= 3 && st % 2 === 1) TA.tone({ noise: true, f: 9000, hp: true, d: 0.025, v: 0.035, at: at });
    }
    if (L >= 3 && (st === 4 || st === 12)) { // clap on 2 and 4
      TA.tone({ noise: true, f: 1400, hp: true, d: 0.13, v: 0.16, at: at });
      TA.tone({ noise: true, f: 2200, hp: true, d: 0.05, v: 0.08, at: at + 0.012 });
    }
    if (L >= 4 && st % 2 === 0) { // keys: chord arpeggio
      var tones = [0, chord[1] ? 3 : 4, 7, 12];
      TA.tone({ f: midiF(root + 24 + tones[(st / 2) % 4]), d: beatLen * 0.4, type: 'triangle', v: 0.055, at: at });
    }
    if (L >= 5 && st % 2 === 0) { // lead melody
      var slot = (bar % 2) * 8 + st / 2, p = sc.mel[slot];
      if (bar % 4 === 3 && slot >= 12 && p >= 0) p = C(p + 1, 0, PENT.length - 1);
      if (p >= 0) {
        var f = midiF(key + 36 + PENT[p]);
        TA.tone({ f: f, d: beatLen * 0.55, type: 'square', v: 0.045, at: at });
        TA.tone({ f: f, d: beatLen * 0.7, type: 'triangle', v: 0.07, at: at });
        S.leadQ = { at: S.T + at, p: p };
        if (L >= 6) { // sparkle: an octave up with an echo
          TA.tone({ f: f * 2, d: 0.08, type: 'sine', v: 0.04, at: at });
          TA.tone({ f: f * 2, d: 0.08, type: 'sine', v: 0.02, at: at + beatLen * 0.75 });
        }
      }
    }
    if (L >= 6 && st === 0 && bar % 2 === 0) TA.tone({ noise: true, f: 5000, hp: true, d: 0.6, v: 0.05, at: at });
  }
  /* visual pulse from the beat grid (runs with sound off too) */
  function visualBeat(dt) {
    var bf = S.B - Math.floor(S.B);
    if (S.lastBeat !== Math.floor(S.B)) {
      S.lastBeat = Math.floor(S.B);
      S.kick = 1;
      for (var i = 0; i < 4; i++) S.eq[i] = Math.max(S.eq[i], 1 - i * 0.1);
      if (S.lastBeat % 2 === 1 && layersOn() >= 3) S.snare = 1;
    }
    var L = S.demo ? 4 : layersOn();
    var half = (S.B * 2) | 0;
    if (S.lastHalf !== half) {
      S.lastHalf = half;
      if (half % 2 === 1 && L >= 2) { S.hat = 1; S.eq[20] = Math.max(S.eq[20], 0.8); S.eq[22] = Math.max(S.eq[22], 0.6); }
      if (L >= 5) { var k = 10 + ((half * 7) % 8); S.eq[k] = Math.max(S.eq[k], 0.9); }
      if (L >= 4) { var k2 = 6 + (half % 4); S.eq[k2] = Math.max(S.eq[k2], 0.7); }
    }
    S.kick = Math.max(0, S.kick - dt * 5); S.snare = Math.max(0, S.snare - dt * 6); S.hat = Math.max(0, S.hat - dt * 8);
    for (var j = 0; j < S.eq.length; j++) S.eq[j] = Math.max(0, S.eq[j] - dt * (2 + j * 0.08));
    S.pulse = Math.pow(1 - bf, 3);
  }

  function frameFx(dt) {
    S.roll += dt * (secAtBeat(Math.max(0, S.B)).bpm / 60) * PXB / R;
    S.squash *= Math.exp(-dt * 10);
    S.layerUp = Math.max(0, S.layerUp - dt);
    S.flashHit = Math.max(0, S.flashHit - dt * 2);
    for (var i = 0; i < S.layerAt.length; i++) S.layerAt[i] = Math.max(0, S.layerAt[i] - dt * 1.2);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.6) S.banner = null; }
    if (S.jdg) { S.jdg.t += dt; if (S.jdg.t > 0.7) S.jdg = null; }
    for (var k = 0; k < S.obs.length && k < S.oi + 8; k++) if (S.obs[k].lit > 0) S.obs[k].lit = Math.max(0, S.obs[k].lit - dt * 2.5);
    S.trail.push({ b: S.B, h: S.P.h });
    if (S.trail.length > 16) S.trail.shift();
    S.hint = S.cleared + S.crashes < 2 ? Math.min(1, S.hint + dt * 3) : Math.max(0, S.hint - dt * 0.8);
    // trim old obstacles
    if (S.oi > 40) { S.obs.splice(0, 20); S.oi -= 20; }
  }

  /* demo auto-player (start screen) */
  function demoInput() {
    for (var i = Math.max(0, S.oi - 1); i < S.obs.length && i < S.oi + 4; i++) {
      var o = S.obs[i];
      if (o.demoQ) continue;
      if (o.b0 > S.B + 1) break;
      o.demoQ = true;
      var ev = planOf(o);
      for (var k = 0; k < ev.length; k++) S.q.push({ b: Math.max(S.B, ev[k].b), down: ev[k].down });
    }
  }

  /* ---------- drawing ---------- */
  var bgCache = null;
  function background() {
    if (bgCache) return bgCache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    if (!x) return null;
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#080A12'); gr.addColorStop(0.55, '#111522'); gr.addColorStop(0.67, '#1a1236'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var rg = x.createRadialGradient(W / 2, GY - 40, 10, W / 2, GY - 40, 300);
    rg.addColorStop(0, 'rgba(139,92,246,0.22)'); rg.addColorStop(1, 'rgba(139,92,246,0)');
    x.fillStyle = rg; x.fillRect(0, 0, W, H);
    bgCache = c;
    return c;
  }
  function sxOf(b) { return BX + (b - S.B) * PXB; }

  function draw(g, ctx) {
    var t = g.t + (S.idleT || 0), bg = background();
    if (bg) ctx.drawImage(bg, 0, 0); else { ctx.fillStyle = '#080A12'; ctx.fillRect(0, 0, W, H); }
    var i;
    // stars
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.stars.length; i++) {
      var st = S.stars[i], sx = ((st.x - S.B * PXB * st.z) % W + W) % W;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.7 + st.ph) + S.pulse * 0.15;
      ctx.fillStyle = i % 5 === 0 ? '#35D9F2' : '#c9d2ff';
      ctx.beginPath(); ctx.arc(sx, st.y, st.r, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
    drawRing(ctx, t);
    drawSkyline(ctx);
    drawFloor(ctx);
    drawTrack(ctx, t);
    drawBall(ctx, t);
  }
  /* big beat ring behind the track: pulses on every kick, one arc per layer */
  function drawRing(ctx, t) {
    var cx = W / 2, cy = 250, L = S.demo ? 4 : layersOn();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var r0 = 92 + S.kick * 10;
    TA.glow(ctx, cx, cy, r0 * 1.7, '#8B5CF6', 0.12 + S.kick * 0.1);
    for (var k = 0; k < LAYERS.length; k++) {
      var on = k < L, rr = r0 - k * 11;
      ctx.strokeStyle = LAYERS[k].col;
      ctx.globalAlpha = on ? 0.5 + 0.35 * (k === 0 ? S.kick : k === 1 ? S.hat : k === 2 ? S.snare : S.pulse) : 0.07;
      ctx.lineWidth = on ? 3 : 1.5;
      var spin = t * (0.3 + k * 0.12) * (k % 2 ? -1 : 1);
      ctx.beginPath(); ctx.arc(cx, cy, rr, spin, spin + Math.PI * (on ? 1.6 : 2)); ctx.stroke();
    }
    // beat dots: four quarter beats of the bar
    var bb = ((Math.floor(S.B) % 4) + 4) % 4;
    for (var q = 0; q < 4; q++) {
      var a = -Math.PI / 2 + q * Math.PI / 2, px = cx + Math.cos(a) * (r0 + 16), py = cy + Math.sin(a) * (r0 + 16);
      ctx.globalAlpha = q === bb && S.B >= -4 ? 0.95 : 0.25;
      ctx.fillStyle = q === 0 ? '#FFD166' : '#35D9F2';
      ctx.beginPath(); ctx.arc(px, py, q === bb ? 5 + S.pulse * 3 : 3, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }
  function drawSkyline(ctx) {
    var n = S.eq.length, bw = W / n;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var off = ((S.B * PXB * 0.25) % bw + bw) % bw;
    for (var i = -1; i <= n; i++) {
      var k = ((i + Math.floor(S.B * PXB * 0.25 / bw)) % n + n) % n;
      var hh = 18 + ((k * 37) % 29) + S.eq[(k * 5) % n] * 70;
      var x = i * bw - off;
      var gr = ctx.createLinearGradient(0, GY - hh, 0, GY);
      gr.addColorStop(0, 'rgba(77,141,255,0.32)'); gr.addColorStop(1, 'rgba(77,141,255,0.02)');
      ctx.fillStyle = gr;
      ctx.fillRect(x + 2, GY - hh, bw - 4, hh);
      ctx.fillStyle = 'rgba(53,217,242,' + (0.25 + S.eq[(k * 5) % n] * 0.6).toFixed(3) + ')';
      ctx.fillRect(x + 2, GY - hh, bw - 4, 2);
    }
    ctx.restore();
  }
  /* pits in screen space for the visible stretch */
  function visiblePits() {
    var out = [], b1 = S.B + (W - BX) / PXB + 1, b0 = S.B - BX / PXB - 1.5;
    for (var i = Math.max(0, S.oi - 3); i < S.obs.length; i++) {
      var o = S.obs[i];
      if (o.b0 > b1) break;
      if (o.a == null || o.e < b0) continue;
      out.push(o);
    }
    return out;
  }
  function drawFloor(ctx) {
    var pits = visiblePits(), i;
    ctx.save();
    // floor grid (perspective toward the viewer)
    ctx.beginPath(); ctx.rect(0, GY, W, H - GY); ctx.clip();
    var fg = ctx.createLinearGradient(0, GY, 0, H);
    fg.addColorStop(0, 'rgba(139,92,246,0.18)'); fg.addColorStop(1, 'rgba(8,10,18,0.0)');
    ctx.fillStyle = fg; ctx.fillRect(0, GY, W, H - GY);
    ctx.strokeStyle = 'rgba(139,92,246,0.28)'; ctx.lineWidth = 1;
    var ph = (S.B % 1 + 1) % 1;
    for (i = 0; i < 9; i++) {
      var y = GY + Math.pow(i / 8, 1.8) * (H - GY);
      ctx.globalAlpha = 0.25 + (1 - i / 8) * 0.5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.globalAlpha = 0.5;
    for (i = -6; i <= 10; i++) {
      var xt = BX + (i - ph) * PXB * 0.5;
      ctx.beginPath(); ctx.moveTo(xt, GY); ctx.lineTo(W / 2 + (xt - W / 2) * 3.2, H); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // pits cut the floor
    for (i = 0; i < pits.length; i++) {
      var o = pits[i], xa = sxOf(o.a), xe = sxOf(o.e);
      if (o.skip) continue;
      var pg = ctx.createLinearGradient(0, GY, 0, H);
      pg.addColorStop(0, '#04050a'); pg.addColorStop(1, 'rgba(4,5,10,0.6)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.moveTo(xa, GY); ctx.lineTo(xe, GY); ctx.lineTo(W / 2 + (xe - W / 2) * 3.2, H); ctx.lineTo(W / 2 + (xa - W / 2) * 3.2, H); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawTrack(ctx, t) {
    var pits = visiblePits(), i, o, x;
    // the ground line, broken by pits
    var segs = [[-20, W + 20]];
    for (i = 0; i < pits.length; i++) {
      o = pits[i];
      if (o.skip) continue;
      var xa = sxOf(o.a), xe = sxOf(o.e), nseg = [];
      for (var k = 0; k < segs.length; k++) {
        var sg = segs[k];
        if (xe <= sg[0] || xa >= sg[1]) { nseg.push(sg); continue; }
        if (xa > sg[0]) nseg.push([sg[0], xa]);
        if (xe < sg[1]) nseg.push([xe, sg[1]]);
      }
      segs = nseg;
    }
    ctx.save(); ctx.lineCap = 'round';
    for (var pass = 0; pass < 3; pass++) {
      ctx.strokeStyle = pass === 0 ? 'rgba(139,92,246,0.25)' : pass === 1 ? 'rgba(77,141,255,0.6)' : '#e8e4ff';
      ctx.lineWidth = pass === 0 ? 12 + S.kick * 6 : pass === 1 ? 5 : 2;
      ctx.beginPath();
      for (i = 0; i < segs.length; i++) { ctx.moveTo(segs[i][0], GY); ctx.lineTo(segs[i][1], GY); }
      ctx.stroke();
    }
    ctx.restore();
    // beat ticks on the ground
    var bs = Math.floor(S.B - BX / PXB), be = Math.ceil(S.B + (W - BX) / PXB);
    ctx.save();
    for (var b = bs; b <= be; b++) {
      x = sxOf(b);
      var bar = ((b % 4) + 4) % 4 === 0;
      ctx.fillStyle = bar ? 'rgba(255,209,102,0.7)' : 'rgba(201,210,255,0.35)';
      ctx.fillRect(x - 1, GY + 4, 2, bar ? 12 : 7);
    }
    ctx.restore();
    // bridged (skipped) pits: ghost planks
    for (i = 0; i < pits.length; i++) {
      o = pits[i];
      if (!o.skip) continue;
      ctx.save(); ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(244,114,182,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sxOf(o.a), GY); ctx.lineTo(sxOf(o.e), GY); ctx.stroke(); ctx.restore();
    }
    // obstacles + markers
    var b1 = S.B + (W - BX) / PXB + 1;
    for (i = Math.max(0, S.oi - 3); i < S.obs.length; i++) {
      o = S.obs[i];
      if (o.b0 > b1) break;
      if (o.end < S.B - BX / PXB - 0.5) continue;
      drawOb(ctx, o, t);
    }
  }
  function drawOb(ctx, o, t) {
    var K = KIND[o.k], mx = sxOf(o.b0), alpha = o.skip ? 0.22 : 1, near = C(1 - (o.b0 - S.B) / 3.2, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    // pits: glowing lips
    if (o.a != null) {
      var xa = sxOf(o.a), xe = sxOf(o.e);
      if (!o.skip) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var col = o.k === 'long' ? '#A3E635' : '#ff6b8b';
        TA.glow(ctx, xa, GY + 4, 18, col, 0.5); TA.glow(ctx, xe, GY + 4, 18, col, 0.5);
        ctx.strokeStyle = col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(xa, GY); ctx.lineTo(xa, GY + 26); ctx.moveTo(xe, GY); ctx.lineTo(xe, GY + 26); ctx.stroke();
        ctx.restore();
      }
    } else if (o.k === 'spike') {
      var cx = sxOf(o.c);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      TA.glow(ctx, cx, GY - o.ht * 0.4, 30, '#35D9F2', 0.25 + 0.2 * S.kick);
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(cx - o.w, GY); ctx.lineTo(cx, GY - o.ht); ctx.lineTo(cx + o.w, GY); ctx.closePath();
      ctx.fillStyle = '#0d1a2e'; ctx.fill();
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#35D9F2'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - o.w * 0.45, GY - 3); ctx.lineTo(cx, GY - o.ht * 0.6); ctx.lineTo(cx + o.w * 0.45, GY - 3);
      ctx.strokeStyle = 'rgba(232,251,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (o.k === 'pillar') {
      var px = sxOf(o.c);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      TA.glow(ctx, px, GY - o.ht / 2, 46, '#F472B6', 0.25 + 0.2 * S.kick);
      ctx.restore();
      TA.rrect(ctx, px - o.w, GY - o.ht, o.w * 2, o.ht, 4);
      ctx.fillStyle = '#2a0f26'; ctx.fill();
      ctx.strokeStyle = '#F472B6'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,220,240,0.7)';
      for (var s = 1; s < 4; s++) ctx.fillRect(px - o.w + 3, GY - o.ht + s * o.ht / 4, o.w * 2 - 6, 2);
    }
    ctx.restore();
    if (o.skip || o.done === 'miss') return;
    // the take-off marker sits exactly on the beat
    var lit = o.lit, passed = o.b0 < S.B;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = passed ? Math.max(0.15, lit) : 0.55 + 0.45 * near;
    var mcol = K.col, ry = GY;
    if (o.k === 'long') {
      var xa2 = sxOf(o.a);
      TA.rrect(ctx, mx - 7, ry - 7, Math.max(14, xa2 - mx + 4), 14, 7);
      ctx.fillStyle = 'rgba(163,230,53,0.35)'; ctx.fill();
      ctx.strokeStyle = mcol; ctx.lineWidth = 2.5; ctx.stroke();
      TA.text(ctx, 'HOLD', (mx + sxOf(o.e)) / 2, GY + 34, 13, '#A3E635', 'center', '900');
    } else if (o.k === 'pillar') {
      for (var d = 0; d < 2; d++) {
        var dx = sxOf(o.b0 + d * 0.5);
        ctx.fillStyle = mcol; ctx.beginPath(); ctx.arc(dx, ry, 6 + (passed ? lit * 4 : S.pulse * 2), 0, 6.2832); ctx.fill();
      }
      TA.text(ctx, 'x2', sxOf(o.b0 + 0.25), GY + 22, 13, '#F472B6', 'center', '900');
    } else {
      ctx.strokeStyle = mcol; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(mx, ry, 7 + (passed ? lit * 6 : S.pulse * 2), 0, 6.2832); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx, ry, 2.5, 0, 6.2832); ctx.fill();
    }
    // tutorial arcs for the first few of each kind
    if (o.tut == null) { o.tut = S.shown[o.k] < 3 && !S.demo; if (o.tut) S.shown[o.k]++; }
    if (o.tut && !passed) {
      ctx.globalAlpha = 0.5 * near;
      ctx.setLineDash([3, 6]); ctx.strokeStyle = mcol; ctx.lineWidth = 2;
      ctx.beginPath();
      var P = newP(o.b0); press(P); var held = o.k === 'long', dd = false;
      for (var k2 = 0; k2 < 420 && (P.air || k2 < 2); k2++) {
        if (o.k === 'pillar' && !dd && P.b >= o.b0 + 0.5) { press(P); dd = true; }
        if (P.air) { var gg = (held && P.vy <= 0 && !P.didDbl) ? GF : G; P.vy -= gg * STEP; P.h += P.vy * STEP; }
        P.b += STEP;
        if (P.h <= 0 && P.vy < 0) P.air = false;
        var ax = sxOf(P.b), ay = GY - R - Math.max(0, P.h);
        if (k2) ctx.lineTo(ax, ay); else ctx.moveTo(ax, ay);
      }
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function drawBall(ctx, t) {
    var P = S.P, i;
    if (S.dead) return;
    var y = GY - R - P.h;
    if (P.h < 0) y = GY - R - P.h;
    // trail
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < S.trail.length; i++) {
      var tr = S.trail[i], tx = sxOf(tr.b), a = i / S.trail.length;
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = S.combo >= 22 ? '#F472B6' : '#35D9F2';
      ctx.beginPath(); ctx.arc(tx, GY - R - tr.h, R * (0.4 + a * 0.6), 0, 6.2832); ctx.fill();
    }
    ctx.restore();
    var inv = P.b < P.inv && !S.demo;
    if (inv && Math.floor(t * 14) % 2) ctx.globalAlpha = 0.45;
    TA.glow(ctx, BX, y, R * 3.4, S.combo >= 22 ? '#F472B6' : '#35D9F2', 0.5 + S.kick * 0.25);
    var sq = S.squash, sxs = 1 + sq * 0.3, sys = 1 - sq * 0.3;
    ctx.save();
    ctx.translate(BX, y + (sq > 0 ? R * sq * 0.3 : 0)); ctx.scale(sxs, sys);
    var bg = ctx.createRadialGradient(-4, -4, 1, 0, 0, R);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.45, '#b8f6ff'); bg.addColorStop(1, '#35D9F2');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill();
    ctx.rotate(S.roll);
    ctx.strokeStyle = 'rgba(77,141,255,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0.3, 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 3.4, 5.3); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
    // shadow on the track
    if (P.h > 2) {
      ctx.save(); ctx.globalAlpha = C(0.5 - P.h / 260, 0.1, 0.5); ctx.fillStyle = '#8B5CF6';
      ctx.beginPath(); ctx.ellipse(BX, GY + 2, R * (1 - P.h / 300), 3, 0, 0, 6.2832); ctx.fill(); ctx.restore();
    }
  }
  function heart(ctx, x, y, s, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x, y - s * 0.1, x - s * 0.55, y - s * 0.15, x - s * 0.55, y + s * 0.18);
    ctx.bezierCurveTo(x - s * 0.55, y + s * 0.5, x - s * 0.15, y + s * 0.65, x, y + s * 0.85);
    ctx.bezierCurveTo(x + s * 0.15, y + s * 0.65, x + s * 0.55, y + s * 0.5, x + s * 0.55, y + s * 0.18);
    ctx.bezierCurveTo(x + s * 0.55, y - s * 0.15, x, y - s * 0.1, x, y + s * 0.35);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function drawTop(g, ctx) {
    var t = g.t, i;
    if (S.demo) {
      TA.text(ctx, 'BEAT HOP', W / 2, 250, 34, '#ffffff', 'center', '900');
      return;
    }
    // hearts
    for (i = 0; i < 3; i++) {
      var on = i < S.hearts, pop = on && S.flashHit > 0 && i === S.hearts - 1 ? 1 : 0;
      heart(ctx, 26 + i * 30, 18, 22, on ? '#F472B6' : 'rgba(244,114,182,0.12)', on ? '#ffc2e0' : 'rgba(244,114,182,0.45)');
    }
    // section + tempo
    var s = Math.max(0, S.sec);
    TA.text(ctx, 'SECTION ' + (s + 1), W - 14, 22, 13, '#c9d2ff', 'right', '800');
    TA.text(ctx, bpmOf(s) + ' BPM', W - 14, 40, 12, '#8b93b8', 'right', '700');
    // section progress
    var pr = S.B < 0 ? 0 : (S.B % SEC_BEATS) / SEC_BEATS;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(14, 58, W - 28, 3);
    ctx.fillStyle = '#8B5CF6'; ctx.fillRect(14, 58, (W - 28) * pr, 3);
    // combo in the ring
    var L = layersOn();
    if (S.combo > 0) {
      TA.text(ctx, String(S.combo), W / 2, 242, 44 + S.kick * 4, '#ffffff', 'center', '900');
      TA.text(ctx, 'COMBO  x' + mult(), W / 2, 276, 13, L >= 5 ? '#F472B6' : '#FFD166', 'center', '800');
    } else if (S.B >= 0) {
      TA.text(ctx, 'x1', W / 2, 246, 26, 'rgba(255,255,255,0.35)', 'center', '900');
    }
    // count-in
    if (S.B >= 0 && S.B < S.warmB) TA.text(ctx, 'WARM-UP: crashes are free', 14, 44, 10, '#A3E635', 'left', '800');
    if (g.begun === false && g.state() === 'play') {
      TA.text(ctx, 'Tap to hop the spikes', W / 2, 244, 28, '#ffffff', 'center', '900');
      TA.text(ctx, 'Jump on the beat', W / 2, 284, 15, '#35D9F2', 'center', '800');
    } else if (S.B < 0) {
      var n = Math.ceil(-S.B);
      TA.text(ctx, n >= 1 && n <= 4 ? String(n) : '', W / 2, 244, 54 + S.pulse * 10, '#ffffff', 'center', '900');
      TA.text(ctx, 'Jump on the beat', W / 2, 290, 15, '#35D9F2', 'center', '800');
    }
    // banner
    if (S.banner && S.B >= 0) {
      var bn = S.banner, a = C(bn.t / 0.25, 0, 1) * C((2.6 - bn.t) / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      TA.rrect(ctx, 30, 70, W - 60, 56, 14);
      ctx.fillStyle = 'rgba(17,21,34,0.82)'; ctx.fill();
      ctx.strokeStyle = 'rgba(139,92,246,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
      TA.text(ctx, bn.title, W / 2, 90, 19, '#ffffff', 'center', '900');
      TA.text(ctx, bn.sub + '  ·  ' + bn.bpm + ' BPM', W / 2, 112, 13, '#35D9F2', 'center', '700');
      ctx.restore();
    }
    // judgement
    if (S.jdg) {
      var j = S.jdg, ja = C((0.7 - j.t) / 0.25, 0, 1), sc = 1 + Math.max(0, 0.12 - j.t) * 3;
      ctx.save(); ctx.globalAlpha = ja; ctx.translate(BX + 34, GY + 52 - j.t * 14); ctx.scale(sc, sc);
      ctx.font = '900 20px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(j.txt, 0, 0);
      ctx.fillStyle = j.col; ctx.fillText(j.txt, 0, 0);
      if (j.pts) TA.text(ctx, '+' + j.pts, 0, 20, 12, '#ffffff', 'center', '800');
      if (j.el) TA.text(ctx, j.el, 0, j.pts ? 36 : 20, 11, '#c9d2ff', 'center', '700');
      ctx.restore();
    }
    // layers row
    drawLayers(ctx, t);
    // first hint
    if (S.hint > 0 && S.B > -1) {
      ctx.save(); ctx.globalAlpha = Math.min(1, S.hint);
      TA.text(ctx, 'Tap, click or Space as you cross a ring', W / 2, GY + 104, 13, '#e8e4ff', 'center', '700');
      ctx.restore();
    }
    if (S.dead) {
      var da = C(S.deadT / 0.4, 0, 1);
      ctx.save(); ctx.globalAlpha = da;
      TA.text(ctx, 'OUT OF HEARTS', W / 2, 320, 26, '#F472B6', 'center', '900');
      ctx.restore();
    }
  }
  function drawLayers(ctx, t) {
    var L = layersOn(), n = LAYERS.length, gap = 6, pw = (W - 28 - gap * (n - 1)) / n, y = 578;
    TA.text(ctx, 'MUSIC LAYERS', 14, y - 14, 10, '#8b93b8', 'left', '800');
    var nx = L < n ? LAYERS[L] : null;
    if (nx) TA.text(ctx, (nx.at - S.combo) + ' perfect to ' + nx.name, W - 14, y - 14, 10, '#8b93b8', 'right', '700');
    else TA.text(ctx, 'Full band!', W - 14, y - 14, 10, '#FFD166', 'right', '800');
    for (var i = 0; i < n; i++) {
      var x = 14 + i * (pw + gap), on = i < L, Ly = LAYERS[i];
      var bump = S.layerAt[i];
      ctx.save();
      TA.rrect(ctx, x, y - bump * 4, pw, 26, 8);
      ctx.fillStyle = on ? Ly.col : 'rgba(255,255,255,0.05)';
      ctx.globalAlpha = on ? 0.9 : 1;
      ctx.fill();
      ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,0.15)'; ctx.globalAlpha = on ? 0.35 + bump * 0.6 : 1; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.globalAlpha = 1;
      TA.text(ctx, Ly.name, x + pw / 2, y + 13 - bump * 4, 11, on ? '#080A12' : 'rgba(201,210,255,0.4)', 'center', '900');
      ctx.restore();
    }
    // progress toward the next layer
    if (nx) {
      var lo = LAYERS[L - 1].at, fr = C((S.combo - lo) / (nx.at - lo), 0, 1), xx = 14 + L * (pw + gap);
      ctx.fillStyle = nx.col; ctx.globalAlpha = 0.85; ctx.fillRect(xx + 4, y + 22, (pw - 8) * fr, 2); ctx.globalAlpha = 1;
    }
  }

  /* ---------- wire up ---------- */
  if (/[?&]debug\b/.test(location.search)) {
    window.__beatHop = {
      S: function () { return S; },
      K: { PXB: PXB, GY: GY, BX: BX, R: R, HR: HR, STEP: STEP, G: G, V0: V0, GF: GF, V2: V2, KIND: KIND, SEC_BEATS: SEC_BEATS, LAYERS: LAYERS },
      timeAt: timeAt, beatAt: beatAt, bpmOf: bpmOf, perfectWin: perfectWin,
      newP: newP, press: press, physStep: physStep, planOf: planOf, makeOb: makeOb,
      /* generate a whole song for a seed, then fly the ghost through it from the start */
      proof: function (seed, sections) {
        var keep = S;
        S = { rng: TA.rng(seed), secs: [], obs: [], nextFree: 0, ghost: newP(-2), ghostDrops: 0, ghostFails: 0, oi: 0, dropLog: [] };
        ensureSec(sections);
        var obs = S.obs, fresh = obs.map(function (o) { return makeOb(o.k, o.b0); });
        var P = newP(-2), hit = ghostRun(P, fresh, sections * SEC_BEATS);
        var out = { obs: fresh, hit: hit, drops: S.ghostDrops, dropLog: S.dropLog, fails: S.ghostFails, secs: S.secs };
        S = keep;
        return out;
      }
    };
  }
  TA.run({
    slug: 'beat-hop', width: W, height: H, maxScale: 1.25,
    coachAt: 0.12,
    modes: [
      { id: 'endless', label: 'Endless', hint: 'A new song and a new track every run. It speeds up every section.' },
      { id: 'daily', label: "Today's run", hint: 'The same song and track for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 61,
    /* the track waits for the first touch (that hop lands in the count-in) */
    waitForInput: true, waitText: 'Tap to start the song',
    setup: function (g) { newRun(g, false); S.key = KEYS[Math.floor(S.rng() * KEYS.length)]; },
    update: function (g, dt, raw) {
      if (!S) return;
      if (S.dead) {
        S.deadT += raw;
        frameFx(raw);
        if (S.deadT > 1.1) finish(g);
        return;
      }
      advance(g, raw);
      sectionTick(g);
      schedule(g);
      visualBeat(raw);
      frameFx(raw);
    },
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) {
      if (!S) return;
      if (g.state() === 'ready') {
        if (!S.demo) { newRun(g, true); S.key = KEYS[0]; S.B = 5; S.T = timeAt(5); S.P = newP(5); S.step16 = 19; }
        S.idleT = (S.idleT || 0) + dt;
        demoInput();
        advance(g, dt);
        sectionTick(g);
        visualBeat(dt);
        frameFx(dt);
      } else {
        S.idleT = (S.idleT || 0) + dt;
        visualBeat(dt);
      }
    },
    key: function (g, code) {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyJ' || code === 'KeyK') inputDown(g, 'k' + code);
    },
    keyup: function (g, code) { inputUp(g, 'k' + code); },
    onResume: function () { if (S) S.aoff = null; },
    onPause: function () { if (!S) return; var had = S.held > 0; S.srcs = {}; S.held = 0; if (had) S.q.push({ b: S.B, down: false }); },
    down: function (g, p, e) { inputDown(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0)); },
    up: function (g, p, info, e) { inputUp(g, 'p' + (e && e.pointerId != null ? e.pointerId : 0)); }
  });
})();
