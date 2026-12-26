/* Tiny Arcade — badges (achievements). One source of truth for every page.
   No dependencies. Reads only this browser's localStorage; nothing is sent.

   - The 115 games and where each keeps its scores (TABadges.games)
   - collect(): one snapshot of the player's own data (bests, runs, days, …)
   - list(): every badge with its real description, earned state and progress
   - check(): when a badge becomes earned that was not seen before, show one
     toast (TAMotion.toast). Seen ids live in tinyarcade_badges_seen.
     The very first run only records what is already earned, without toasts.
   Checks on load, on storage changes from other tabs, when the tab becomes
   visible, and every 3 s while the tab is visible (games have no "run ended"
   signal), stopped while hidden.
   window.TABadges = { list, earned, check, collect, games, seen, SEEN_KEY } */
(function () {
  'use strict';
  if (window.TABadges) return; // loaded twice (page + shared shell): keep the first

  var SEEN_KEY = 'tinyarcade_badges_seen';
  var INTERVAL = 3000;
  var MAX_TOASTS = 3;

  /* All 115 games. kind: kit (js/kit.js), orig (the first four), extra (extra/app.js). */
  var GAMES = [
    { group: 'New games', kind: 'kit', slug: 'vice-streets', title: 'Relight Bay' },
    { kind: 'kit', slug: 'nova-rush', title: 'Nova Rush' },
    { kind: 'kit', slug: 'cave-glider', title: 'Cave Glider' },
    { kind: 'kit', slug: 'beat-lanes', title: 'Beat Lanes' },
    { kind: 'kit', slug: 'chain-pop', title: 'Chain Pop' },
    { kind: 'kit', slug: 'sky-hopper', title: 'Sky Hopper' },
    { kind: 'kit', slug: 'ricochet', title: 'Ricochet Lab' },
    { kind: 'kit', slug: 'putt-planet', title: 'Putt Planet' },
    { kind: 'kit', slug: 'rail-switch', title: 'Rail Rush' },
    { kind: 'kit', slug: 'pipe-spin', title: 'Pipe Spin' },
    { kind: 'kit', slug: 'sum-grid', title: 'Sum Surge' },
    { kind: 'kit', slug: 'hoop-arc', title: 'Hoop Arc' },
    { kind: 'kit', slug: 'net-guard', title: 'Net Guard' },
    { kind: 'kit', slug: 'tower-pulse', title: 'Tower Pulse' },
    { kind: 'kit', slug: 'hex-claim', title: 'Hex Claim' },
    { kind: 'kit', slug: 'beat-hop', title: 'Beat Hop' },
    { kind: 'kit', slug: 'odd-glow', title: 'Odd Glow' },
    { kind: 'kit', slug: 'crate-glow', title: 'Crate Glow' },
    { kind: 'kit', slug: 'ore-drift', title: 'Ore Drift' },
    { kind: 'kit', slug: 'line-loose', title: 'Line Loose' },
    { kind: 'kit', slug: 'core-guard', title: 'Core Guard' },
    { kind: 'kit', slug: 'hurdle-dash', title: 'Hurdle Dash' },
    { kind: 'kit', slug: 'pin-curve', title: 'Pin Curve' },
    { kind: 'kit', slug: 'spin-match', title: 'Spin Match' },
    { kind: 'kit', slug: 'light-bounce', title: 'Light Bounce' },
    { kind: 'kit', slug: 'ice-slide', title: 'Ice Slide' },
    { kind: 'kit', slug: 'dice-rows', title: 'Dice Rows' },
    { kind: 'kit', slug: 'drum-ring', title: 'Drum Ring' },
    { kind: 'kit', slug: 'dash-link', title: 'Dash Link' },
    { kind: 'kit', slug: 'kite-drift', title: 'Kite Drift' },
    { kind: 'kit', slug: 'rope-swing', title: 'Rope Swing' },
    { kind: 'kit', slug: 'rally-volley', title: 'Rally Volley' },
    { kind: 'kit', slug: 'arrow-wind', title: 'Arrow Wind' },
    { kind: 'kit', slug: 'count-flash', title: 'Count Flash' },
    { kind: 'kit', slug: 'tide-fill', title: 'Tide Fill' },
    { kind: 'kit', slug: 'gear-link', title: 'Gear Link' },
    { kind: 'kit', slug: 'port-trader', title: 'Port Trader' },
    { kind: 'kit', slug: 'pulse-copy', title: 'Pulse Copy' },
    { kind: 'kit', slug: 'grid-dodge', title: 'Grid Dodge' },
    { kind: 'kit', slug: 'bloom-tap', title: 'Bloom Tap' },
    { kind: 'kit', slug: 'tube-run', title: 'Tube Run' },
    { kind: 'kit', slug: 'slope-ski', title: 'Slope Ski' },
    { kind: 'kit', slug: 'sky-vault', title: 'Sky Vault' },
    { kind: 'kit', slug: 'scale-sense', title: 'Scale Sense' },
    { kind: 'kit', slug: 'key-slide', title: 'Key Slide' },
    { kind: 'kit', slug: 'lamp-grid', title: 'Lamp Grid' },
    { kind: 'kit', slug: 'tile-tactics', title: 'Tile Tactics' },
    { kind: 'kit', slug: 'ribbon-beat', title: 'Ribbon Beat' },
    { kind: 'kit', slug: 'trap-line', title: 'Trap Line' },
    { kind: 'kit', slug: 'pond-cast', title: 'Pond Cast' },
    { kind: 'kit', slug: 'planet-hop', title: 'Planet Hop' },
    { kind: 'kit', slug: 'stone-slide', title: 'Stone Slide' },
    { kind: 'kit', slug: 'drift-loop', title: 'Drift Loop' },
    { kind: 'kit', slug: 'beat-stones', title: 'Beat Stones' },
    { kind: 'kit', slug: 'garden-plot', title: 'Garden Plot' },
    { kind: 'kit', slug: 'trace-back', title: 'Trace Back' },
    { kind: 'kit', slug: 'ring-sort', title: 'Ring Sort' },
    { kind: 'kit', slug: 'orbit-dock', title: 'Orbit Dock' },
    { kind: 'kit', slug: 'market-stall', title: 'Market Stall' },
    { kind: 'kit', slug: 'lantern-float', title: 'Lantern Float' },
    { kind: 'kit', slug: 'sonar-dive', title: 'Sonar Dive' },
    { kind: 'kit', slug: 'star-pinball', title: 'Nova Gate' },
    { kind: 'kit', slug: 'wave-ride', title: 'Curl Chaser' },
    { kind: 'kit', slug: 'parry-blade', title: 'Parry Blade' },
    { kind: 'kit', slug: 'skip-rope', title: 'Rope Rhyme' },
    { kind: 'kit', slug: 'flip-cakes', title: 'Griddle Glow' },
    { kind: 'kit', slug: 'shadow-fit', title: 'Lamp Cast' },
    { kind: 'kit', slug: 'code-crack', title: 'Tumbler Vault' },
    { kind: 'kit', slug: 'isle-tiles', title: 'Atoll Atlas' },
    { kind: 'kit', slug: 'wisp-herd', title: 'Wisp Herd' },
    { kind: 'kit', slug: 'spark-show', title: 'Spark Show' },
    { kind: 'kit', slug: 'span-craft', title: 'Span Craft' },
    { kind: 'kit', slug: 'topple-path', title: 'Topple Path' },
    { kind: 'kit', slug: 'rune-deck', title: 'Sigil Climb' },
    { kind: 'kit', slug: 'lander-hop', title: 'Moonpad Hop' },
    { kind: 'kit', slug: 'wall-climb', title: 'Gecko Spire' },
    { kind: 'kit', slug: 'puck-duel', title: 'Puck Crown' },
    { kind: 'kit', slug: 'word-ladder', title: 'Rung Shift' },
    { kind: 'kit', slug: 'hive-run', title: 'Pollen Post' },
    { kind: 'kit', slug: 'baton-beat', title: 'Baton Beat' },
    { kind: 'kit', slug: 'belt-bento', title: 'Bento Belt' },
    { kind: 'kit', slug: 'clue-sweep', title: 'Fog Reef' },
    { kind: 'kit', slug: 'pixel-logic', title: 'Lumigrid' },
    { kind: 'kit', slug: 'juggle-act', title: 'Spotlight Juggle' },
    { kind: 'kit', slug: 'orb-shot', title: 'Orb Reef' },
    { kind: 'kit', slug: 'cue-break', title: 'Cue Spark' },
    { kind: 'kit', slug: 'sneak-steps', title: 'Sneak Steps' },
    { kind: 'kit', slug: 'lane-siege', title: 'Lane Tussle' },
    { kind: 'kit', slug: 'scoop-stack', title: 'Scoop Sway' },
    { kind: 'kit', slug: 'boomerang-arc', title: 'Glowrang' },
    { kind: 'kit', slug: 'tilt-maze', title: 'Tumbleturn' },
    { kind: 'kit', slug: 'mortar-lob', title: 'Hill Lob' },
    { kind: 'kit', slug: 'peak-cards', title: 'Card Ridge' },
    { kind: 'kit', slug: 'word-wheel', title: 'Letter Bloom' },
    { kind: 'kit', slug: 'pair-pile', title: 'Pair Pile' },
    { kind: 'kit', slug: 'drop-four', title: 'Glowstack' },
    { kind: 'kit', slug: 'snow-roll', title: 'Snowball Yard' },
    { kind: 'kit', slug: 'tangram-fit', title: 'Shard Shape' },
    { kind: 'kit', slug: 'junction-lights', title: 'Crossing Glow' },
    { kind: 'kit', slug: 'trick-bike', title: 'Dune Flip' },
    { kind: 'kit', slug: 'twin-scenes', title: 'Twin Scenes' },
    { group: 'Featured games', kind: 'orig', slug: 'fruit-slice', key: 'tinyarcade_fruit_best', title: 'Fruit Slice' },
    { kind: 'orig', slug: 'snake', key: 'tinyarcade_snake_best', title: 'Snake' },
    { kind: 'orig', slug: 'breaker', key: 'tinyarcade_breaker_best', title: 'Brick Breaker' },
    { kind: 'orig', slug: 'memory', key: 'tinyarcade_memory_best', title: 'Memory Match', lower: true, unit: ' moves' },
    { group: 'More games', kind: 'extra', slug: 'extra-stack', id: 'stack', title: 'Stack Snap' },
    { kind: 'extra', slug: 'extra-orbit', id: 'orbit', title: 'Orbit Switch' },
    { kind: 'extra', slug: 'extra-gravity', id: 'gravity', title: 'Gravity Flip' },
    { kind: 'extra', slug: 'extra-memory', id: 'memory', title: 'Memory Pulse' },
    { kind: 'extra', slug: 'extra-pour', id: 'pour', title: 'Perfect Pour' },
    { kind: 'extra', slug: 'extra-gate', id: 'gate', title: 'Gatekeeper' },
    { kind: 'extra', slug: 'extra-maze', id: 'maze', title: 'Maze Dash' },
    { kind: 'extra', slug: 'extra-echo', id: 'echo', title: 'Echo Hunt' },
    { kind: 'extra', slug: 'extra-color', id: 'color', title: 'Color Rule' },
    { kind: 'extra', slug: 'extra-second', id: 'second', title: 'One-Second Hero' }
  ];
  GAMES.forEach(function (g) { g.href = g.kind === 'extra' ? 'extra/' + g.id + '.html' : 'games/' + g.slug + '.html'; });
  var BY_SLUG = {};
  GAMES.forEach(function (g) { BY_SLUG[g.slug] = g; });

  /* ---------- storage helpers ---------- */
  function raw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function num(k) {
    var v = raw(k);
    if (v == null) return 0;
    var n;
    try { n = JSON.parse(v); } catch (e) { n = parseFloat(v); }
    return typeof n === 'number' && isFinite(n) && n > 0 ? n : 0;
  }
  function list(k) {
    try { var v = JSON.parse(raw(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function allKeys() {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); } catch (e) {}
    return out;
  }
  function stamp(d) {
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  }
  function dayNum(s) {
    var p = s.split('-');
    return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }
  /* recent list may hold "maze" (old) or "extra-maze" (current) */
  function slugOf(s) {
    if (typeof s !== 'string') return null;
    if (BY_SLUG[s]) return s;
    return BY_SLUG['extra-' + s] ? 'extra-' + s : null;
  }

  /* ---------- one snapshot of the player's own data ---------- */
  function collect() {
    var recent = list('tinyarcade_recent');
    var favs = list('tinyarcade_favs');
    var dailies = []; /* { slug, key (YYYYMMDD), date (YYYY-MM-DD), score } */
    allKeys().forEach(function (k) {
      var m = /^tinyarcade_(.+)_daily_(\d{8})$/.exec(k || '');
      if (!m) return;
      var s = num(k);
      if (!s) return;
      dailies.push({ slug: m[1], key: +m[2], date: m[2].slice(0, 4) + '-' + m[2].slice(4, 6) + '-' + m[2].slice(6), score: s });
    });
    var rows = GAMES.map(function (g) {
      var r = { g: g, best: 0, plays: 0, time: 0, dailyBest: 0, played: false };
      if (g.kind === 'kit') {
        r.best = num('tinyarcade_' + g.slug + '_best');
        r.plays = num('tinyarcade_plays_' + g.slug);
        r.time = num('tinyarcade_time_' + g.slug);
        dailies.forEach(function (d) { if (d.slug === g.slug && d.score > r.dailyBest) r.dailyBest = d.score; });
      } else if (g.kind === 'orig') {
        r.best = num(g.key);
      } else {
        r.best = num('tinyArcadeExtra.best.' + g.id);
      }
      r.played = r.best > 0 || r.plays > 0 || r.dailyBest > 0 || recent.indexOf(g.slug) > -1;
      return r;
    });
    var bySlug = {};
    rows.forEach(function (r) { bySlug[r.g.slug] = r; });

    /* days played: kit/arcade.js day log + any day with a Today's run score */
    var daySet = {};
    list('tinyarcade_days').forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) daySet[d] = 1; });
    dailies.forEach(function (d) { daySet[d.date] = 1; });
    var nums = Object.keys(daySet).map(dayNum).sort(function (a, b) { return a - b; });
    var longest = 0, run = 0, prev = null;
    nums.forEach(function (n) { run = prev !== null && n === prev + 1 ? run + 1 : 1; if (run > longest) longest = run; prev = n; });
    var today = dayNum(stamp(new Date()));
    var have = {}; nums.forEach(function (n) { have[n] = 1; });
    var cur = 0, start = have[today] ? today : (have[today - 1] ? today - 1 : null);
    if (start !== null) for (var n = start; have[n]; n--) cur++;

    var dailyDays = {};
    dailies.forEach(function (d) { dailyDays[d.date] = 1; });
    /* challenges need js/arcade.js (TinyArcadeChallenge); null = unknown on this page */
    var challenges = null;
    var C = window.TinyArcadeChallenge;
    if (C && C.forDate) {
      challenges = 0;
      dailies.forEach(function (d) {
        var ch = C.forDate(d.key);
        if (ch.slug === d.slug && d.score >= ch.target) challenges++;
      });
    }

    var totalPlays = num('tinyarcade_plays_total');
    var sumPlays = 0, totalTime = 0, top = null;
    rows.forEach(function (r) {
      sumPlays += r.plays; totalTime += r.time;
      if (r.plays > 0 && (!top || r.plays > top.plays)) top = r;
    });
    return {
      rows: rows, bySlug: bySlug, favs: favs, recent: recent, dailies: dailies,
      played: rows.filter(function (r) { return r.played; }).length,
      extrasScored: rows.filter(function (r) { return r.g.kind === 'extra' && r.best > 0; }).length,
      runs: Math.max(totalPlays, sumPlays), time: totalTime, top: top,
      streak: cur, playedToday: !!have[today], longest: longest, daysPlayed: nums.length,
      dailyDays: Object.keys(dailyDays).length, challenges: challenges
    };
  }

  /* ---------- badge definitions ----------
     value(d) against goal (earned at value >= goal) unless test() is given.
     unit is shown in the progress line. needs: 'challenge' = needs arcade.js. */
  function best(d, slug) { return d.bySlug[slug] ? d.bySlug[slug].best : 0; }
  var BADGES = [
    { id: 'first-game', icon: '🎮', name: 'First game', how: 'Play any game.', value: function (d) { return d.played; }, goal: 1 },
    { id: 'explorer', icon: '🧭', name: 'Explorer', how: 'Play 5 different games.', value: function (d) { return d.played; }, goal: 5 },
    { id: 'globetrotter', icon: '🗺️', name: 'Globetrotter', how: 'Play 12 different games.', value: function (d) { return d.played; }, goal: 12 },
    { id: 'completionist', icon: '🏆', name: 'Completionist', how: 'Play 24 different games.', value: function (d) { return d.played; }, goal: 24 },
    { id: 'warming-up', icon: '🔁', name: 'Warming up', how: 'Start 10 runs in the new games.', value: function (d) { return d.runs; }, goal: 10 },
    { id: 'centurion', icon: '💯', name: 'Centurion', how: 'Start 100 runs in the new games.', value: function (d) { return d.runs; }, goal: 100 },
    { id: 'hour-of-play', icon: '⏱️', name: 'Hour of play', how: 'Play the new games for 1 hour in total.', value: function (d) { return Math.floor(d.time / 60); }, goal: 60, unit: ' min' },
    { id: 'daily-runner', icon: '📅', name: 'Daily runner', how: 'Score in a "Today’s run" of any new game.', value: function (d) { return d.dailies.length; }, goal: 1 },
    { id: 'daily-habit', icon: '🗓️', name: 'Daily habit', how: 'Score in a "Today’s run" on 5 different days.', value: function (d) { return d.dailyDays; }, goal: 5, unit: ' days' },
    { id: 'challenge-met', icon: '🎯', name: 'Challenge met', how: 'Reach the target of Today’s challenge on the home page.', value: function (d) { return d.challenges || 0; }, goal: 1, needs: 'challenge' },
    { id: 'challenger', icon: '🥇', name: 'Challenger', how: 'Reach the target of 5 daily challenges.', value: function (d) { return d.challenges || 0; }, goal: 5, needs: 'challenge' },
    { id: 'on-a-roll', icon: '🔥', name: 'On a roll', how: 'Play on 3 days in a row.', value: function (d) { return d.longest; }, goal: 3, unit: ' days' },
    { id: 'week-streak', icon: '⚡', name: 'Week streak', how: 'Play on 7 days in a row.', value: function (d) { return d.longest; }, goal: 7, unit: ' days' },
    { id: 'favourite', icon: '⭐', name: 'Favourite', how: 'Star a game on the home page.', value: function (d) { return d.favs.length; }, goal: 1 },
    { id: 'juicy', icon: '🍉', name: 'Juicy', how: 'Score 300 in Fruit Slice.', value: function (d) { return best(d, 'fruit-slice'); }, goal: 300 },
    { id: 'snake-charmer', icon: '🐍', name: 'Snake charmer', how: 'Score 200 in Snake.', value: function (d) { return best(d, 'snake'); }, goal: 200 },
    { id: 'wall-breaker', icon: '🧱', name: 'Wall breaker', how: 'Score 500 in Brick Breaker.', value: function (d) { return best(d, 'breaker'); }, goal: 500 },
    { id: 'sharp-memory', icon: '🧠', name: 'Sharp memory', how: 'Finish Memory Match in 20 moves or fewer.', test: function (d) { var b = best(d, 'memory'); return b > 0 && b <= 20; } },
    { id: 'nova-star', icon: '🌟', name: 'Nova star', how: 'Score 5,000 in Nova Rush.', value: function (d) { return best(d, 'nova-rush'); }, goal: 5000 },
    { id: 'deep-diver', icon: '🦇', name: 'Deep diver', how: 'Score 1,000 in Cave Glider.', value: function (d) { return best(d, 'cave-glider'); }, goal: 1000 },
    { id: 'cloud-climber', icon: '☁️', name: 'Cloud climber', how: 'Score 2,000 in Sky Hopper.', value: function (d) { return best(d, 'sky-hopper'); }, goal: 2000 },
    { id: 'number-cruncher', icon: '➕', name: 'Number cruncher', how: 'Score 50,000 in Sum Surge.', value: function (d) { return best(d, 'sum-grid'); }, goal: 50000 },
    { id: 'side-quests', icon: '🎲', name: 'Side quests', how: 'Set a best in 5 of the More games.', value: function (d) { return d.extrasScored; }, goal: 5 }
  ];

  function fmtN(n) { return Math.round(n).toLocaleString('en-US'); }
  /* Every badge, evaluated now. d: an optional collect() snapshot. */
  function listBadges(d) {
    d = d || collect();
    return BADGES.map(function (b) {
      var unknown = b.needs === 'challenge' && d.challenges === null;
      var earned = false, value = 0, progress = null;
      try {
        if (b.test) earned = !!b.test(d);
        else { value = +b.value(d) || 0; earned = value >= b.goal; }
      } catch (e) { earned = false; }
      if (unknown) earned = false;
      if (!b.test && b.goal > 1) {
        progress = { value: Math.min(value, b.goal), goal: b.goal, text: fmtN(Math.min(value, b.goal)) + ' / ' + fmtN(b.goal) + (b.unit || '') };
      }
      return { id: b.id, icon: b.icon, name: b.name, how: b.how, earned: earned, unknown: unknown, progress: progress };
    });
  }
  function earnedIds(d) {
    return listBadges(d).filter(function (b) { return b.earned; }).map(function (b) { return b.id; });
  }

  /* ---------- seen list + toasts ---------- */
  function readSeen() {
    var v = raw(SEEN_KEY);
    if (v == null) return null;
    try { var a = JSON.parse(v); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : null; } catch (e) { return null; }
  }
  function writeSeen(a) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(a)); } catch (e) {} }

  function notify(newly) {
    var M = window.TAMotion;
    var shown = newly.slice(0, MAX_TOASTS);
    shown.forEach(function (b) {
      M.toast({ icon: b.icon, title: 'Badge unlocked: ' + b.name, text: b.how });
    });
    if (newly.length > shown.length) {
      var more = newly.length - shown.length;
      M.toast({ icon: '🏅', title: more + ' more badge' + (more === 1 ? '' : 's') + ' unlocked', text: 'See them all in Your arcade.' });
    }
    try { document.dispatchEvent(new CustomEvent('ta-badges-unlocked', { detail: { ids: newly.map(function (b) { return b.id; }) } })); } catch (e) {}
  }

  /* Returns the badges newly unlocked by this check (and toasted). */
  function check() {
    var badges = listBadges();
    var seen = readSeen();
    if (seen === null) {
      /* first run: an existing player gets everything already earned marked as
         seen, without a burst of old badges. Wait for a page that can judge
         every badge (js/arcade.js), so none is left out of the record. */
      if (badges.some(function (b) { return b.unknown; })) return [];
      writeSeen(badges.filter(function (b) { return b.earned; }).map(function (b) { return b.id; }));
      return [];
    }
    if (!window.TAMotion || typeof window.TAMotion.toast !== 'function') return []; // toast later, on a page that can show it
    var newly = badges.filter(function (b) { return b.earned && !b.unknown && seen.indexOf(b.id) < 0; });
    if (!newly.length) return [];
    writeSeen(seen.concat(newly.map(function (b) { return b.id; })));
    notify(newly);
    return newly;
  }

  /* ---------- when to check ---------- */
  var timer = 0;
  function visible() { return !document.hidden; }
  function startTimer() { if (!timer) timer = setInterval(function () { if (visible()) check(); else stopTimer(); }, INTERVAL); }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
  function sync() { if (visible()) { check(); startTimer(); } else stopTimer(); }
  function boot() {
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('storage', function (e) {
      if (e && e.key && !/^tinyarcade|^tinyArcadeExtra/.test(e.key)) return;
      if (visible()) check();
    });
    window.addEventListener('pagehide', stopTimer);
  }

  window.TABadges = {
    SEEN_KEY: SEEN_KEY,
    games: GAMES,
    collect: collect,
    list: function () { return listBadges(); },
    evaluate: listBadges,
    earned: function () { return earnedIds(); },
    seen: function () { return readSeen() || []; },
    check: check
  };

  /* Deferred scripts (motion.js) have run by DOMContentLoaded, so toasts can show. */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
