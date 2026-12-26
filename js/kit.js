/* Tiny Arcade Kit — shared engine for the newer games.
   One loop, fixed-size game worlds scaled to fit any screen, pointer + keyboard
   input, start / pause / game-over overlays, best scores in localStorage,
   synthesized sound effects (no audio files), particles, floating text,
   screen shake, hit-stop and flashes. Plain JS, no dependencies. */
(function () {
  'use strict';
  var TA = window.TA = {};

  /* ---------- helpers ---------- */
  TA.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  TA.lerp = function (a, b, t) { return a + (b - a) * t; };
  TA.dist = function (ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); };
  TA.ease = function (t) { return 1 - Math.pow(1 - TA.clamp(t, 0, 1), 3); };
  /* Small fast seeded RNG (mulberry32). */
  TA.rng = function (seed) {
    var a = (seed >>> 0) || 0x9e3779b9;
    var r = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.range = function (lo, hi) { return lo + r() * (hi - lo); };
    r.int = function (lo, hi) { return Math.floor(lo + r() * (hi - lo + 1)); };
    r.pick = function (arr) { return arr[Math.floor(r() * arr.length)]; };
    r.chance = function (p) { return r() < p; };
    return r;
  };
  TA.todaySeed = function () {
    var d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  };
  TA.store = {
    get: function (k, fb) { try { var v = localStorage.getItem(k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- play tracking (local only, read by me.html) ---------- */
  TA.dayStamp = function (d) {
    d = d || new Date();
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  };
  function num(k) { var v = TA.store.get(k, 0); return typeof v === 'number' && isFinite(v) ? v : 0; }
  function trackStart(slug) {
    try {
      TA.store.set('tinyarcade_plays_' + slug, num('tinyarcade_plays_' + slug) + 1);
      TA.store.set('tinyarcade_plays_total', num('tinyarcade_plays_total') + 1);
      var days = TA.store.get('tinyarcade_days', []), today = TA.dayStamp();
      if (!Array.isArray(days)) days = [];
      if (days.indexOf(today) < 0) { days.push(today); days.sort(); }
      TA.store.set('tinyarcade_days', days.slice(-60));
    } catch (e) {}
  }
  function trackTime(slug, sec) {
    try {
      if (!(sec > 0)) return;
      var k = 'tinyarcade_time_' + slug;
      TA.store.set(k, Math.round((num(k) + sec) * 10) / 10);
    } catch (e) {}
  }

  /* ---------- "Play next" on the game-over card ---------- */
  /* Two other good games, same category first: the top picks, then the other
     well-built games (both lists: window.TA_PICKS at the top of js/arcade.js),
     with titles and links from js/games-data.js. No lists, no row. */
  var KIT_SRC = (document.currentScript && document.currentScript.src) || '';
  function siteUrl(path) {
    try { if (KIT_SRC) return new URL('../' + path, KIT_SRC).href; } catch (e) {}
    return '../' + path;
  }
  TA.nextGames = function (slug, n) {
    var P = window.TA_PICKS, G = window.TA_GAMES;
    if (!P || !Array.isArray(G)) return [];
    var info = {};
    G.forEach(function (g) { if (g && g.slug && g.url) info[g.slug] = g; });
    var me = info[slug], myCats = me && me.cats ? me.cats : [];
    var pool = [].concat(P.top || [], P.good || []).filter(function (s, i, a) { return a.indexOf(s) === i && s !== slug && info[s]; });
    var shuffle = function (arr) {
      for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
      return arr;
    };
    var isTop = function (s) { return (P.top || []).indexOf(s) > -1; };
    var same = function (s) { return (info[s].cats || []).some(function (c) { return c !== 'classic' && myCats.indexOf(c) > -1; }); };
    var order = [].concat(
      shuffle(pool.filter(function (s) { return same(s) && isTop(s); })),
      shuffle(pool.filter(function (s) { return same(s) && !isTop(s); })),
      shuffle(pool.filter(function (s) { return !same(s) && isTop(s); })),
      shuffle(pool.filter(function (s) { return !same(s) && !isTop(s); }))
    );
    return order.slice(0, n || 2).map(function (s) {
      return { slug: s, title: info[s].title || s, url: siteUrl(info[s].url), thumb: siteUrl('img/thumb/' + s + '.jpg') };
    });
  };
  function paintNext(overEl, slug) {
    var card = overEl && overEl.querySelector ? overEl.querySelector('.overlay-card') : null;
    if (!card) return null;
    var old = card.querySelector('.ta-next');
    if (old) old.parentNode.removeChild(old);
    var list = [];
    try { list = TA.nextGames(slug, 2); } catch (e) { list = []; }
    if (list.length < 2) return null;
    var box = document.createElement('nav');
    box.className = 'ta-next';
    box.setAttribute('aria-label', 'Play next');
    var h = document.createElement('p');
    h.className = 'ta-next-h';
    h.textContent = 'Play next';
    box.appendChild(h);
    var row = document.createElement('div');
    row.className = 'ta-next-row';
    list.forEach(function (o) {
      var a = document.createElement('a');
      a.className = 'ta-next-item';
      a.href = o.url;
      var img = document.createElement('img');
      img.src = o.thumb; img.alt = ''; img.width = 320; img.height = 168;
      img.decoding = 'async';
      img.onerror = function () { img.style.visibility = 'hidden'; };
      var t = document.createElement('span');
      t.className = 'ta-next-name';
      t.textContent = o.title;
      a.appendChild(img); a.appendChild(t);
      row.appendChild(a);
    });
    box.appendChild(row);
    card.appendChild(box);
    return box;
  }
  /* the row is a bonus: drop it when the card would not fit the stage */
  function fitNext(overEl, box) {
    if (!box || !box.parentNode) return;
    try {
      var card = box.parentNode;
      var room = overEl.clientHeight;
      if (room > 0 && card.getBoundingClientRect().height > room - 24) box.parentNode.removeChild(box);
    } catch (e) {}
  }

  /* ---------- sound: tiny synth, no files ---------- */
  var AC = null, master = null, noise = null;
  var muted = TA.store.get('tinyarcade_muted', false) === true;
  function audio() {
    if (!AC) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { AC = new C(); } catch (e) { return null; }
      master = AC.createGain();
      master.gain.value = 0.42;
      var comp = AC.createDynamicsCompressor ? AC.createDynamicsCompressor() : null;
      if (comp) { master.connect(comp); comp.connect(AC.destination); } else master.connect(AC.destination);
    }
    if (AC.state === 'suspended' && AC.resume) AC.resume();
    return AC;
  }
  function noiseBuffer(a) {
    if (noise) return noise;
    noise = a.createBuffer(1, a.sampleRate * 0.6, a.sampleRate);
    var d = noise.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  /* tone({f, f2, d, type, v, at, noise, q}) */
  function tone(o) {
    if (muted) return;
    var a = audio();
    if (!a) return;
    var t = a.currentTime + (o.at || 0), d = o.d || 0.1, v = o.v == null ? 0.25 : o.v;
    var g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.01, d / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(master);
    var src;
    if (o.noise) {
      src = a.createBufferSource();
      src.buffer = noiseBuffer(a);
      var fl = a.createBiquadFilter();
      fl.type = o.hp ? 'highpass' : 'lowpass';
      fl.Q.value = o.q || 1;
      fl.frequency.setValueAtTime(o.f || 1800, t);
      if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + d);
      src.connect(fl); fl.connect(g);
    } else {
      src = a.createOscillator();
      src.type = o.type || 'square';
      src.frequency.setValueAtTime(o.f || 440, t);
      if (o.f2) src.frequency.exponentialRampToValueAtTime(o.f2, t + d);
      src.connect(g);
    }
    src.start(t);
    src.stop(t + d + 0.03);
  }
  var NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31]; // major pentatonic steps
  function note(step, base) { return (base || 392) * Math.pow(2, NOTES[Math.min(NOTES.length - 1, Math.max(0, step))] / 12); }
  TA.note = note;
  var presets = {
    blip: function () { tone({ f: 660, d: 0.06, type: 'square', v: 0.12 }); },
    select: function () { tone({ f: 520, f2: 880, d: 0.08, type: 'triangle', v: 0.18 }); },
    coin: function (p) { var f = note(p || 0, 523); tone({ f: f, d: 0.07, type: 'square', v: 0.13 }); tone({ f: f * 1.5, d: 0.12, type: 'square', v: 0.12, at: 0.06 }); },
    pop: function (p) { tone({ f: note(p || 0, 330), f2: note(p || 0, 330) * 2, d: 0.09, type: 'triangle', v: 0.22 }); },
    hit: function () { tone({ f: 220, f2: 60, d: 0.12, type: 'sawtooth', v: 0.2 }); tone({ noise: true, f: 3000, f2: 400, d: 0.08, v: 0.18 }); },
    hurt: function () { tone({ f: 160, f2: 40, d: 0.35, type: 'sawtooth', v: 0.26 }); tone({ noise: true, f: 1200, f2: 100, d: 0.3, v: 0.22 }); },
    boom: function () { tone({ noise: true, f: 1800, f2: 60, d: 0.55, v: 0.4 }); tone({ f: 90, f2: 30, d: 0.5, type: 'sine', v: 0.45 }); },
    dash: function () { tone({ noise: true, f: 600, f2: 4000, d: 0.14, v: 0.16, hp: true }); tone({ f: 300, f2: 900, d: 0.1, type: 'sine', v: 0.1 }); },
    jump: function () { tone({ f: 280, f2: 620, d: 0.12, type: 'square', v: 0.1 }); },
    spring: function () { tone({ f: 240, f2: 1100, d: 0.22, type: 'triangle', v: 0.2 }); },
    land: function () { tone({ noise: true, f: 500, f2: 120, d: 0.06, v: 0.12 }); },
    tick: function () { tone({ f: 1200, d: 0.025, type: 'square', v: 0.07 }); },
    click: function () { tone({ f: 900, f2: 500, d: 0.035, type: 'triangle', v: 0.14 }); },
    power: function () { [0, 2, 4, 5].forEach(function (s, i) { tone({ f: note(s, 523), d: 0.12, type: 'triangle', v: 0.16, at: i * 0.06 }); }); },
    win: function () { [0, 2, 4, 7].forEach(function (s, i) { tone({ f: note(s, 523), d: 0.18, type: 'square', v: 0.12, at: i * 0.09 }); }); },
    lose: function () { [4, 3, 1, 0].forEach(function (s, i) { tone({ f: note(s, 262), d: 0.22, type: 'triangle', v: 0.18, at: i * 0.12 }); }); },
    combo: function (n) { tone({ f: note(Math.min(13, n || 0), 440), d: 0.1, type: 'square', v: 0.12 }); tone({ f: note(Math.min(13, (n || 0) + 2), 440), d: 0.12, type: 'triangle', v: 0.1, at: 0.04 }); },
    whoosh: function () { tone({ noise: true, f: 400, f2: 2400, d: 0.2, v: 0.12 }); },
    miss: function () { tone({ f: 140, f2: 90, d: 0.12, type: 'square', v: 0.12 }); }
  };
  TA.sfx = function (name, p) { try { if (presets[name]) presets[name](p); } catch (e) {} };
  TA.tone = tone;
  TA.audioContext = function () { return audio(); };
  TA.isMuted = function () { return muted; };
  /* One sound setting for the whole site (key tinyarcade_muted). */
  var muteButtons = [];
  function paintMuteButtons() {
    muteButtons.forEach(function (b) {
      b.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
      b.setAttribute('aria-pressed', muted ? 'true' : 'false');
      b.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    });
  }
  TA.setMuted = function (v) {
    muted = !!v; TA.store.set('tinyarcade_muted', muted); paintMuteButtons();
    if (!muted) TA.sfx('select');
  };
  /* Wire a button (any page) to toggle the site-wide sound setting. */
  TA.bindMuteButton = function (b) {
    if (!b || muteButtons.indexOf(b) > -1) return;
    muteButtons.push(b);
    b.addEventListener('click', function () { TA.setMuted(!muted); });
    paintMuteButtons();
  };
  window.addEventListener('storage', function (e) {
    if (e.key === 'tinyarcade_muted') { muted = e.newValue === 'true'; paintMuteButtons(); }
  });
  TA.buzz = function (ms) { try { if (!muted && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };

  /* ---------- effects ---------- */
  function Fx() {
    this.parts = []; this.texts = []; this.rings = [];
    this.shakeT = 0; this.shakeMag = 0; this.flashA = 0; this.flashC = '#fff'; this.stop = 0;
  }
  Fx.prototype.burst = function (x, y, color, n, speed, size, life) {
    n = n || 14; speed = speed || 220;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.75);
      this.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: (life || 0.55) * (0.6 + Math.random() * 0.6), max: life || 0.55, size: (size || 3.2) * (0.6 + Math.random() * 0.8), color: color, drag: 3.2, g: 0 });
    }
  };
  Fx.prototype.spray = function (x, y, color, n, angle, spread, speed, g) {
    for (var i = 0; i < n; i++) {
      var a = angle + (Math.random() - 0.5) * spread, s = speed * (0.5 + Math.random() * 0.7);
      this.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, max: 0.8, size: 2 + Math.random() * 2.5, color: color, drag: 1.5, g: g || 0 });
    }
  };
  Fx.prototype.ring = function (x, y, color, r, life) { this.rings.push({ x: x, y: y, color: color, r: r || 60, life: life || 0.35, max: life || 0.35 }); };
  Fx.prototype.text = function (x, y, str, color, size) { this.texts.push({ x: x, y: y, str: str, color: color || '#fff', size: size || 18, life: 0.9, max: 0.9 }); };
  Fx.prototype.shake = function (mag, t) { this.shakeMag = Math.max(this.shakeMag, mag); this.shakeT = Math.max(this.shakeT, t || 0.25); };
  Fx.prototype.flash = function (color, a) { this.flashC = color || '#fff'; this.flashA = Math.max(this.flashA, a == null ? 0.35 : a); };
  Fx.prototype.hitstop = function (s) { this.stop = Math.max(this.stop, s); };
  Fx.prototype.clear = function () { this.parts.length = 0; this.texts.length = 0; this.rings.length = 0; this.shakeT = 0; this.flashA = 0; this.stop = 0; };
  Fx.prototype.update = function (dt) {
    var i, p;
    for (i = this.parts.length - 1; i >= 0; i--) {
      p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      var k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = this.texts.length - 1; i >= 0; i--) {
      p = this.texts[i]; p.life -= dt; p.y -= 34 * dt;
      if (p.life <= 0) this.texts.splice(i, 1);
    }
    for (i = this.rings.length - 1; i >= 0; i--) {
      p = this.rings[i]; p.life -= dt;
      if (p.life <= 0) this.rings.splice(i, 1);
    }
    if (this.shakeT > 0) { this.shakeT -= dt; if (this.shakeT <= 0) this.shakeMag = 0; }
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 2.2);
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
  };
  Fx.prototype.draw = function (ctx) {
    var i, p;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < this.parts.length; i++) {
      p = this.parts[i];
      ctx.globalAlpha = TA.clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.2832); ctx.fill();
    }
    for (i = 0; i < this.rings.length; i++) {
      p = this.rings[i];
      var t = 1 - p.life / p.max;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = p.color; ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * TA.ease(t), 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < this.texts.length; i++) {
      p = this.texts[i];
      var age = 1 - p.life / p.max;
      ctx.globalAlpha = TA.clamp(p.life / 0.35, 0, 1);
      var sc = age < 0.12 ? 0.6 + age / 0.12 * 0.5 : 1.1 - Math.min(0.1, (age - 0.12));
      ctx.font = '800 ' + Math.round(p.size * sc) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(p.str, p.x, p.y);
      ctx.fillStyle = p.color; ctx.fillText(p.str, p.x, p.y);
    }
    ctx.restore();
  };
  TA.Fx = Fx;

  /* ---------- game runner ---------- */
  TA.run = function (cfg) {
    var $ = function (id) { return document.getElementById(id); };
    var canvas = $('game'), ctx = canvas.getContext('2d');
    var stage = $('stage');
    var W = cfg.width, H = cfg.height, scale = 1, dpr = 1;
    var slug = cfg.slug;
    var ov = { start: $('overlay'), pause: $('pauseOverlay'), over: $('gameover') };
    var els = { score: $('score'), best: $('best'), finalScore: $('finalScore'), finalBest: $('finalBest'), overTitle: $('overTitle'), overStats: $('overStats'), overMsg: $('overMsg'), modeRow: $('modeRow') };
    var fx = new Fx();
    var state = 'ready', last = 0, raf = 0;
    var runTime = 0; /* real seconds spent in 'play' this run (for play tracking) */
    var modes = cfg.modes || null, mode = modes ? (TA.store.get('tinyarcade_' + slug + '_mode', modes[0].id)) : 'main';
    if (modes && !modes.some(function (m) { return m.id === mode; })) mode = modes[0].id;

    function bestKey() {
      if (mode === 'daily') return 'tinyarcade_' + slug + '_daily_' + TA.todaySeed();
      return 'tinyarcade_' + slug + (mode === 'main' || (modes && mode === modes[0].id) ? '' : '_' + mode) + '_best';
    }
    function readBest() { var v = TA.store.get(bestKey(), 0); return typeof v === 'number' ? v : 0; }

    var g = {
      W: W, H: H, ctx: ctx, fx: fx, t: 0, score: 0, best: readBest(), mode: mode,
      keys: {}, ptr: { x: W / 2, y: H / 2, down: false, id: null, sx: 0, sy: 0, st: 0 },
      timeScale: 1, rng: TA.rng(Date.now()), state: function () { return state; },
      sfx: TA.sfx, buzz: TA.buzz,
      addScore: function (n) { g.score = Math.max(0, Math.round(g.score + n)); paintHud(); },
      setScore: function (n) { g.score = Math.max(0, Math.round(n)); paintHud(); },
      stat: function (id, val) { var e = $(id); if (e) e.textContent = val; },
      over: gameOver
    };

    function paintHud() {
      if (els.score) els.score.textContent = g.score;
      if (els.best) els.best.textContent = Math.max(g.best, g.score);
    }

    function resize() {
      var fs = document.fullscreenElement === stage || document.webkitFullscreenElement === stage || stage.classList.contains('is-pseudo-fs');
      var availW = stage.clientWidth || window.innerWidth;
      var availH = fs ? (stage.clientHeight || window.innerHeight) : Math.max(320, window.innerHeight * 0.86);
      scale = Math.min(availW / W, availH / H);
      if (!fs) scale = Math.min(scale, (cfg.maxScale || 1.6));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * scale * dpr);
      canvas.height = Math.round(H * scale * dpr);
      canvas.style.width = Math.round(W * scale) + 'px';
      canvas.style.height = Math.round(H * scale) + 'px';
      canvas.style.margin = '0 auto';
      if (!state || state !== 'play') render();
    }

    function toWorld(e) {
      var r = canvas.getBoundingClientRect();
      var sx = r.width ? W / r.width : 1, sy = r.height ? H / r.height : 1;
      return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
    }

    function show(el, on) { if (el) el.classList.toggle('hidden', !on); }

    function start() {
      if (state === 'play' || state === 'paused') trackTime(slug, runTime); /* restarted mid-run */
      runTime = 0;
      trackStart(slug);
      g.mode = mode;
      g.best = readBest();
      g.score = 0; g.t = 0; g.timeScale = 1;
      g.rng = TA.rng(mode === 'daily' ? TA.todaySeed() * 7919 + (cfg.seedSalt || 1) : (Date.now() ^ (Math.random() * 1e9)));
      g.keys = {};
      fx.clear();
      if (cfg.setup) cfg.setup(g);
      paintHud();
      show(ov.start, false); show(ov.over, false); show(ov.pause, false);
      state = 'play';
      /* games that move on their own (gliders, skiers) can wait for the
         player's first touch, so a new player is never lost before acting */
      g.begun = !cfg.waitForInput;
      last = performance.now();
      audio();
      TA.sfx('select');
      try { stage.focus({ preventScroll: true }); } catch (e) {}
      bringIntoView();
      coach();
      if (!g.begun) readyPrompt();
    }
    var promptEl = null;
    function readyPrompt() {
      try {
        if (promptEl) promptEl.remove();
        var isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        promptEl = document.createElement('div');
        promptEl.className = 'ta-ready';
        promptEl.setAttribute('role', 'status');
        promptEl.textContent = cfg.waitText || (isTouch ? 'Touch the game to begin' : 'Click or press Space to begin');
        if (coachInPill) {
          var sub = document.createElement('span');
          sub.className = 'ta-ready-sub'; sub.textContent = coachInPill;
          promptEl.appendChild(sub); promptEl.classList.add('has-sub');
        }
        place(promptEl, cfg.waitAt, 'bottom');
        stage.appendChild(promptEl);
        apart();
      } catch (e) {}
    }
    /* waitAt / coachAt: where the kit's pill and tip sit, so they never cover
       a game's own hint or HUD. 'top', 'middle', 'bottom', or a number 0..1
       (the box's centre as a share of the game's height), or a function of
       (g, isTouch) that returns one of those. Left out: today's place
       (pill near the bottom, tip at the top). */
    function place(el, at, dflt) {
      /* keep the box over the game itself when the canvas is narrower than the stage */
      /* coachWidth: a share of the game's width (0..1) the tip may use, so a
         short top tip can sit between a game's corner HUD */
      try {
        var cw = parseFloat(canvas.style.width) || 0, sw = stage.clientWidth || 0;
        var share = (el === coachEl || (el === promptEl && coachInPill)) && cfg.coachWidth > 0 && cfg.coachWidth < 0.92 ? cfg.coachWidth : 0.92;
        if (cw && sw && (cw < sw - 1 || share < 0.92)) el.style.maxWidth = 'min(' + Math.round(Math.min(cw, sw) * share) + 'px, ' + (el === coachEl ? 520 : Math.round(sw * 0.92)) + 'px)';
      } catch (e) {}
      if (typeof at === 'function') { try { at = at(g, !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)); } catch (e) { at = null; } }
      if (at == null || at === dflt) return;
      var s = el.style;
      if (at === 'top') { s.top = '14px'; s.bottom = 'auto'; }
      else if (at === 'bottom') { s.top = 'auto'; s.bottom = '14px'; }
      else {
        var f = at === 'middle' ? 0.5 : +at;
        if (!(f >= 0 && f <= 1)) return;
        s.top = (f * 100).toFixed(2) + '%'; s.bottom = 'auto'; el.classList.add('ta-at-mid');
      }
    }
    /* the pill and the tip must never cover each other */
    function apart() {
      try {
        if (!promptEl || !coachEl || !promptEl.parentNode || !coachEl.parentNode) return;
        var a = coachEl.getBoundingClientRect(), b = promptEl.getBoundingClientRect(), r = stage.getBoundingClientRect();
        if (!a.height || !b.height || a.bottom + 6 <= b.top || b.bottom + 6 <= a.top) return;
        var up = b.top - r.top - 8 - a.height, down = b.bottom - r.top + 8;
        var s = coachEl.style; coachEl.classList.remove('ta-at-mid'); s.bottom = 'auto';
        s.top = Math.round(up >= 4 ? up : Math.min(down, r.height - a.height - 4)) + 'px';
      } catch (e) {}
    }
    function begin() {
      if (g.begun) return;
      g.begun = true;
      last = performance.now();
      if (promptEl) { promptEl.remove(); promptEl = null; }
      if (coachPending) { var f = coachPending; coachPending = null; f(); }
    }

    /* Player-first helpers.
       bringIntoView: on a phone the page header can push the canvas half off
       screen, so the first seconds of a run happen where the player can't see.
       coach: for a player's first three runs of a game, keep the one-line
       controls hint on top of the game for a few seconds, so nobody has to
       remember the start card while the action begins. */
    function bringIntoView() {
      try {
        if (document.fullscreenElement || stage.classList.contains('is-pseudo-fs')) return;
        var r = stage.getBoundingClientRect(), vh = window.innerHeight || 0;
        if (!vh || (r.top >= 0 && r.bottom <= vh)) return;
        var reduce = document.documentElement.classList.contains('reduce-motion');
        var y = (window.pageYOffset || 0) + r.top - Math.max(8, (vh - r.height) / 2);
        if (r.height > vh) y = (window.pageYOffset || 0) + r.top - 8;
        window.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
      } catch (e) {}
    }
    var coachEl = null, coachTimer = 0, coachPending = null, coachInPill = '';
    /* a game may let the tip go early, e.g. once the player has acted and
       the game wants that spot for its own feedback */
    g.endCoach = function () {
      coachPending = null; clearTimeout(coachTimer);
      if (!coachEl || coachEl.classList.contains('is-out')) return;
      var el = coachEl; el.classList.add('is-out'); g.coachUp = false;
      setTimeout(function () { el.remove(); if (coachEl === el) coachEl = null; }, 600);
    };
    function coach() {
      try {
        if (coachEl) { coachEl.remove(); coachEl = null; }
        clearTimeout(coachTimer); coachPending = null; coachInPill = '';
        g.coachUp = false;
        /* coach: false leaves the tip out, for a game that teaches its own
           controls on screen and has no free spot for it */
        if (cfg.coach === false || num('tinyarcade_plays_' + slug) > 3) return;
        var src = ov.start && ov.start.querySelector('.keys-hint');
        var txt = cfg.coach || (src && src.textContent.trim());
        if (!txt) return;
        var isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        /* show only the line for this device when the hint lists several */
        var parts = txt.split(/\.\s+(?=(?:Phone|Touch|Mouse|Keys|Keyboard|Desktop|PC)\b)/).map(function (x) { return /\.$/.test(x) ? x : x + '.'; });
        if (parts.length > 1) {
          var want = isTouch ? /phone|touch/i : /mouse|keys|keyboard|desktop|pc/i;
          var any = /phone|touch|mouse|keys|keyboard|desktop|pc/i;
          var pick = parts.filter(function (x) { var label = x.split(':')[0]; return x.indexOf(':') < 0 || !any.test(label) || want.test(label); });
          if (pick.length) txt = pick.join(' ');
        }
        /* coachIn: 'pill' puts the tip inside the ready pill of a waitForInput
           game instead (one box, read while the game waits, gone at the
           first touch), for games whose screen has no free band */
        if (cfg.coachIn === 'pill' && cfg.waitForInput && !g.begun) { coachInPill = txt; return; }
        var show = function () {
          try {
            coachEl = document.createElement('div');
            coachEl.className = 'ta-coach';
            coachEl.setAttribute('role', 'status');
            coachEl.textContent = txt;
            place(coachEl, cfg.coachAt, 'top');
            stage.appendChild(coachEl);
            apart();
            g.coachUp = true;
            var el = coachEl;
            coachTimer = setTimeout(function () { el.classList.add('is-out'); if (coachEl === el) g.coachUp = false; setTimeout(function () { el.remove(); if (coachEl === el) coachEl = null; }, 600); }, 5200);
          } catch (e) {}
        };
        /* coachDelay: seconds to wait first, so a game's own opening card can
           finish before the tip takes its place; 'begin' waits for the
           player's first touch in a waitForInput game (its card and the
           ready pill come first, then the tip as the action starts) */
        if (cfg.coachDelay === 'begin' && !g.begun) coachPending = show;
        else if (cfg.coachDelay > 0) coachTimer = setTimeout(function () { if (state === 'play' || state === 'paused') show(); }, cfg.coachDelay * 1000);
        else show();
      } catch (e) {}
    }

    function pause() {
      if (state !== 'play') return;
      state = 'paused';
      show(ov.pause, true);
      if (cfg.onPause) cfg.onPause(g);
    }
    function resume() {
      if (state !== 'paused') return;
      state = 'play';
      show(ov.pause, false);
      last = performance.now();
      if (cfg.onResume) cfg.onResume(g);
    }

    function gameOver(opts) {
      if (state !== 'play') return;
      opts = opts || {};
      state = 'over';
      trackTime(slug, runTime); runTime = 0;
      var prevBest = g.best;
      var isBest = g.score > g.best && g.score > 0;
      if (isBest) { g.best = g.score; TA.store.set(bestKey(), g.best); }
      /* the very first score is saved as the best, but beating nothing is
         not a "New best!": that is kept for beating a real earlier best */
      var isFirst = isBest && !(prevBest > 0);
      var realBest = isBest && !isFirst;
      paintHud();
      if (els.finalScore) els.finalScore.textContent = g.score;
      if (els.finalBest) els.finalBest.textContent = g.best;
      if (els.overTitle) els.overTitle.textContent = realBest ? 'New best!' : isFirst ? (mode === 'daily' ? 'First run today' : 'First score saved') : (opts.title || 'Game Over');
      var msg = opts.message || '';
      /* say how close the run was: the "one more try" moment */
      if (!opts.message && g.score > 0 && !isBest && g.best > 0) {
        var gap = g.best - g.score;
        msg = gap <= Math.max(1, g.best * 0.15) ? 'So close: ' + gap + ' short of your best.' : 'Your best is ' + g.best + '. Go again?';
      } else if (realBest) msg = msg || 'Beat your old best by ' + (g.score - prevBest) + '.';
      else if (isFirst) msg = msg || 'That is the score to beat. Go again?';
      if (els.overMsg) els.overMsg.textContent = msg;
      if (els.overStats) {
        els.overStats.innerHTML = '';
        (opts.stats || []).forEach(function (s) {
          var sp = document.createElement('span');
          sp.appendChild(document.createTextNode(s[0]));
          var b = document.createElement('b'); b.textContent = s[1]; sp.appendChild(b);
          els.overStats.appendChild(sp);
        });
      }
      TA.sfx(realBest ? 'win' : 'lose');
      if (coachEl) { coachEl.remove(); coachEl = null; }
      clearTimeout(coachTimer); coachPending = null;
      g.coachUp = false;
      if (promptEl) { promptEl.remove(); promptEl = null; }
      var nextBox = paintNext(ov.over, slug);
      try { window.dispatchEvent(new CustomEvent('ta:gameover', { detail: { slug: slug, score: g.score, mode: mode, isBest: isBest, isFirst: isFirst, card: ov.over } })); } catch (e) {}
      setTimeout(function () {
        show(ov.over, true);
        /* presentation only: count-up + "new best" glow on the card (game pages) */
        if (window.TAGamePage) try { window.TAGamePage.over(ov.over, realBest); } catch (e) {}
        fitNext(ov.over, nextBox);
        var rb = $('restartBtn'); if (rb) try { rb.focus({ preventScroll: true }); } catch (e) {}
      }, opts.delay == null ? 650 : opts.delay);
    }

    function render() {
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
      ctx.save();
      if (fx.shakeT > 0 && fx.shakeMag > 0) {
        var m = fx.shakeMag * TA.clamp(fx.shakeT / 0.25, 0, 1);
        ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
      }
      if (cfg.draw) cfg.draw(g, ctx);
      fx.draw(ctx);
      if (cfg.drawTop) cfg.drawTop(g, ctx);
      ctx.restore();
      if (fx.flashA > 0) {
        ctx.save(); ctx.globalAlpha = fx.flashA; ctx.fillStyle = fx.flashC; ctx.fillRect(0, 0, W, H); ctx.restore();
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (state === 'play' && !g.begun) {
        fx.update(dt);
      } else if (state === 'play') {
        runTime += dt;
        if (fx.stop > 0) { fx.stop -= dt; }
        else {
          var sdt = dt * g.timeScale;
          g.t += sdt;
          if (cfg.update) cfg.update(g, sdt, dt);
        }
        fx.update(dt);
      } else if (state === 'over' || state === 'ready') {
        fx.update(dt);
        if (cfg.idle) cfg.idle(g, dt);
      }
      render();
    }

    /* input */
    canvas.addEventListener('pointerdown', function (e) {
      audio();
      var p = toWorld(e);
      g.ptr.x = p.x; g.ptr.y = p.y; g.ptr.down = true; g.ptr.id = e.pointerId;
      g.ptr.sx = p.x; g.ptr.sy = p.y; g.ptr.st = performance.now(); g.ptr.type = e.pointerType;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
      if (state === 'play' && !g.begun) begin();
      if (state === 'play' && cfg.down) cfg.down(g, p, e);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = toWorld(e);
      var dx = p.x - g.ptr.x, dy = p.y - g.ptr.y;
      g.ptr.x = p.x; g.ptr.y = p.y; g.ptr.type = e.pointerType;
      if (state === 'play' && cfg.move) cfg.move(g, p, dx, dy, e);
    });
    function up(e) {
      if (!g.ptr.down) return;
      var p = toWorld(e);
      g.ptr.down = false;
      var held = performance.now() - g.ptr.st;
      var travel = TA.dist(g.ptr.sx, g.ptr.sy, p.x, p.y);
      if (state === 'play' && cfg.up) cfg.up(g, p, { held: held, travel: travel, tap: held < 260 && travel < 14 }, e);
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    var GAME_KEYS = /^(Arrow|Space$|Key[A-Z]$|Digit|Enter$|Shift)/;
    document.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      var k = e.code || e.key;
      if (k === 'KeyP' || k === 'Escape') {
        if (state === 'play') pause(); else if (state === 'paused') resume();
        e.preventDefault();
        return;
      }
      if (k === 'Enter' && e.target && e.target.tagName === 'A' && state !== 'play') return; /* a focused link (More Games, Play next) opens */
      if ((state === 'ready' || state === 'over') && (k === 'Enter' || (k === 'Space' && !(e.target && e.target.tagName === 'BUTTON')))) {
        if (state === 'ready' || !ov.over.classList.contains('hidden')) { start(); e.preventDefault(); }
        return;
      }
      if (state === 'play' && !g.begun && GAME_KEYS.test(k)) begin();
      if (state === 'play') {
        if (GAME_KEYS.test(k) && !(e.target && e.target.tagName === 'BUTTON' && (k === 'Space' || k === 'Enter'))) e.preventDefault();
        if (!g.keys[k] && cfg.key) cfg.key(g, k, e);
        g.keys[k] = true;
      }
    });
    document.addEventListener('keyup', function (e) {
      var k = e.code || e.key;
      g.keys[k] = false;
      if (state === 'play' && cfg.keyup) cfg.keyup(g, k, e);
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
    window.addEventListener('blur', function () { g.keys = {}; });

    var b;
    if ((b = $('startBtn'))) b.addEventListener('click', start);
    if ((b = $('restartBtn'))) b.addEventListener('click', start);
    if ((b = $('pauseBtn'))) b.addEventListener('click', function () { if (state === 'play') pause(); else resume(); });
    if ((b = $('resumeBtn'))) b.addEventListener('click', resume);
    if ((b = $('pauseRestartBtn'))) b.addEventListener('click', start);

    /* mute button */
    TA.bindMuteButton($('muteBtn'));

    /* modes (e.g. Endless / Daily) */
    function paintModes() {
      if (!els.modeRow || !modes) return;
      els.modeRow.innerHTML = '';
      modes.forEach(function (m) {
        var c = document.createElement('button');
        c.type = 'button'; c.className = 'chip'; c.textContent = m.label;
        c.setAttribute('aria-pressed', m.id === mode ? 'true' : 'false');
        c.addEventListener('click', function () {
          mode = m.id; g.mode = mode; TA.store.set('tinyarcade_' + slug + '_mode', mode);
          g.best = readBest(); paintHud(); paintModes(); TA.sfx('click');
          if (cfg.onMode) cfg.onMode(g, mode);
        });
        els.modeRow.appendChild(c);
      });
      var hint = $('modeHint');
      if (hint) { var cur = modes.filter(function (m) { return m.id === mode; })[0]; hint.textContent = cur && cur.hint ? cur.hint : ''; }
    }
    paintModes();

    window.addEventListener('resize', resize);
    document.addEventListener('fullscreenchange', function () { requestAnimationFrame(resize); });
    document.addEventListener('webkitfullscreenchange', function () { requestAnimationFrame(resize); });

    if (cfg.setup) cfg.setup(g);
    resize();
    paintHud();
    raf = requestAnimationFrame(function (now) { last = now; raf = requestAnimationFrame(frame); });
    TA.current = g;
    g._start = start; g._pause = pause; g._resume = resume;
    return g;
  };

  /* drawing helpers */
  TA.glow = function (ctx, x, y, r, color, a) {
    var gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalAlpha = a == null ? 0.5 : a; ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); ctx.restore();
  };
  TA.rrect = function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  };
  TA.text = function (ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || '800') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#fff'; ctx.fillText(str, x, y);
  };
})();
