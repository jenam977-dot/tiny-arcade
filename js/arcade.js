/* Tiny Arcade — shared site behaviour: theme, nav, favourites,
   recently played, fullscreen, search + filters, share links.
   Game progress state stays in the visitor's browser; the anonymous
   all-time best helper and the anonymous visit counter at the bottom
   are the only network calls the site makes. */
(function () {
  'use strict';
  var favKey = 'tinyarcade_favs';
  var recentKey = 'tinyarcade_recent';
  var themeKey = 'tinyarcade_theme';

  function read(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  /* Theme toggle */
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      var next = cur === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      write(themeKey, next);
      themeBtn.setAttribute('aria-label', next === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    });
  }

  /* Mobile nav */
  var menuBtn = document.getElementById('menuBtn');
  var navLinks = document.getElementById('navLinks');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', function () {
      var open = navLinks.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    navLinks.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) {
        navLinks.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* Share links (filled with the current page URL at runtime) */
  (function () {
    var u = encodeURIComponent(location.href);
    var t = encodeURIComponent('Play free mini games at Tiny Arcade');
    var m = {
      whatsapp: 'https://wa.me/?text=' + t + '%20' + u,
      telegram: 'https://t.me/share/url?url=' + u + '&text=' + t,
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + u
    };
    var links = document.querySelectorAll('[data-share]');
    for (var i = 0; i < links.length; i++) {
      var k = links[i].getAttribute('data-share');
      if (m[k]) links[i].href = m[k];
    }
  })();

  /* Favourites */
  function getFavs() { return read(favKey, []); }
  function isFav(slug) { return getFavs().indexOf(slug) > -1; }
  function paintFavButtons() {
    var btns = document.querySelectorAll('[data-fav]');
    for (var i = 0; i < btns.length; i++) {
      var on = isFav(btns[i].getAttribute('data-fav'));
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      btns[i].setAttribute('aria-label', on ? 'Remove from favourites' : 'Add to favourites');
    }
  }
  function toggleFav(slug) {
    var favs = getFavs();
    var i = favs.indexOf(slug);
    if (i > -1) favs.splice(i, 1);
    else favs.push(slug);
    write(favKey, favs);
    paintFavButtons();
    renderFavourites();
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-fav]') : null;
    if (!btn) return;
    e.preventDefault();
    toggleFav(btn.getAttribute('data-fav'));
  });

  /* Recently played — recorded on first interaction with a game stage */
  function recordRecent(slug) {
    var list = read(recentKey, []);
    var i = list.indexOf(slug);
    if (i > -1) list.splice(i, 1);
    list.unshift(slug);
    write(recentKey, list.slice(0, 4));
  }
  /* Days played (local only; me.html uses it for the day streak). js/kit.js
     adds to the same list when a run starts; this also covers the
     original games that do not use the kit. */
  function recordDay() {
    var d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
    var today = d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
    var days = read('tinyarcade_days', []);
    if (!Array.isArray(days)) days = [];
    if (days.indexOf(today) > -1) return;
    days.push(today);
    days.sort();
    write('tinyarcade_days', days.slice(-60));
  }
  var mainEl = document.querySelector('main[data-game]');
  if (mainEl) {
    var slug = mainEl.getAttribute('data-game');
    var stage = document.getElementById('stage');
    var recorded = false;
    var rec = function () {
      if (recorded) return;
      recorded = true;
      recordRecent(slug);
      recordDay();
    };
    if (stage) {
      stage.addEventListener('pointerdown', rec);
      stage.addEventListener('keydown', rec);
      document.addEventListener('keydown', function (e) {
        if (/^(Arrow|Key[WASD]$|Space$|Enter$)/.test(e.code || '')) rec();
      });
    }
  }

  /* Fullscreen for the game stage. Where the browser has no Fullscreen API
     for page elements (iPhone Safari), the stage fills the window instead. */
  var fsBtn = document.querySelector('[data-fullscreen]');
  var stageEl = document.getElementById('stage');
  var realFs = function () { return !!(document.fullscreenElement || document.webkitFullscreenElement); };
  var pseudoOn = function () { return !!(stageEl && stageEl.classList.contains('is-pseudo-fs')); };
  var paintFs = function () {
    if (!fsBtn) return;
    var on = realFs() || pseudoOn();
    fsBtn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Fullscreen');
    var label = fsBtn.querySelector('.fs-label');
    if (label) label.textContent = on ? 'Exit' : 'Fullscreen';
  };
  var setPseudo = function (on) {
    if (!stageEl) return;
    stageEl.classList.toggle('is-pseudo-fs', on);
    document.documentElement.classList.toggle('ta-pseudo-fs', on);
    paintFs();
    /* the games re-measure on these */
    try { document.dispatchEvent(new Event('fullscreenchange')); } catch (e) {}
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
    if (on) { try { window.scrollTo(0, 0); } catch (e) {} }
  };
  var exitFs = function () {
    if (pseudoOn()) { setPseudo(false); return; }
    if (document.exitFullscreen) document.exitFullscreen();
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  };
  if (fsBtn && stageEl) {
    var supported = !!(stageEl.requestFullscreen || stageEl.webkitRequestFullscreen);
    fsBtn.addEventListener('click', function () {
      if (realFs() || pseudoOn()) { exitFs(); return; }
      if (!supported) { setPseudo(true); return; }
      try {
        var pr = stageEl.requestFullscreen ? stageEl.requestFullscreen() : stageEl.webkitRequestFullscreen();
        if (pr && pr.catch) pr.catch(function () { setPseudo(true); });
      } catch (e) { setPseudo(true); }
    });
    document.addEventListener('fullscreenchange', paintFs);
    document.addEventListener('webkitfullscreenchange', paintFs);
    document.addEventListener('keydown', function (e) {
      if (pseudoOn() && (e.key === 'Escape' || e.key === 'Esc')) setPseudo(false);
    });
  }

  /* Exit button inside the stage (visible only while fullscreen) */
  var fsExit = stageEl ? stageEl.querySelector('[data-fs-exit]') : null;
  if (fsExit) {
    fsExit.addEventListener('click', function (e) {
      e.stopPropagation();
      exitFs();
    });
  }

  /* Homepage: search + category filters */
  var grid = document.getElementById('gameGrid');
  if (grid) {
    var searchInput = document.getElementById('searchInput');
    var countEl = document.getElementById('resultCount');
    var noResults = document.getElementById('noResults');
    var activeFilter = 'all';
    var chips = document.querySelectorAll('[data-filter]');
    var applyDiscovery = function () {
      var q = searchInput ? searchInput.value.trim().toLowerCase() : '';
      var cards = document.querySelectorAll('#gameGrid .card, #newGrid .card, #moreGrid .card');
      var shown = 0;
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        var cat = c.getAttribute('data-category');
        var hay = (c.getAttribute('data-title') + ' ' + c.getAttribute('data-desc')).toLowerCase();
        var ok = (activeFilter === 'all' || cat === activeFilter) && (!q || hay.indexOf(q) > -1);
        c.classList.toggle('hidden', !ok);
        if (ok) shown++;
      }
      if (countEl) countEl.textContent = 'Showing ' + shown + ' of ' + cards.length + ' games';
      if (noResults) noResults.classList.toggle('hidden', shown > 0);
    };
    if (searchInput) searchInput.addEventListener('input', applyDiscovery);
    for (var ci = 0; ci < chips.length; ci++) {
      chips[ci].addEventListener('click', function () {
        activeFilter = this.getAttribute('data-filter');
        for (var j = 0; j < chips.length; j++) {
          chips[j].setAttribute('aria-pressed', chips[j] === this ? 'true' : 'false');
        }
        applyDiscovery();
      });
    }
    applyDiscovery();
  }

  /* Recently played + favourites sections (cloned from the main grid) */
  function cloneCard(slug) {
    if (!grid) return null;
    var src = document.querySelector('#gameGrid .card[data-slug="' + slug + '"], #newGrid .card[data-slug="' + slug + '"], #moreGrid .card[data-slug="' + slug + '"]');
    if (!src) return null;
    var clone = src.cloneNode(true);
    clone.classList.remove('hidden');
    return clone;
  }
  function renderSection(containerId, emptyId, slugs) {
    var cont = document.getElementById(containerId);
    var empty = document.getElementById(emptyId);
    if (!cont) return;
    cont.innerHTML = '';
    var added = 0;
    for (var i = 0; i < slugs.length; i++) {
      var cl = cloneCard(slugs[i]);
      if (cl) { cont.appendChild(cl); added++; }
    }
    cont.classList.toggle('hidden', added === 0);
    if (empty) empty.classList.toggle('hidden', added > 0);
  }
  function renderRecent() { renderSection('recentGrid', 'recentEmpty', read(recentKey, [])); }
  function renderFavourites() { renderSection('favGrid', 'favEmpty', getFavs()); }
  renderRecent();
  renderFavourites();
  paintFavButtons();

  /* Homepage: "Tap a game and play" rail, one tap from the first screen to
     any game. Built from the cards below so it never drifts from them. */
  var rail = document.getElementById('quickRail');
  if (rail) {
    var cards = document.querySelectorAll('#gameGrid .card, #newGrid .card, #moreGrid .card');
    var bySlug = {}, order = [];
    for (var qi = 0; qi < cards.length; qi++) {
      var cs = cards[qi].getAttribute('data-slug');
      if (cs && !bySlug[cs]) { bySlug[cs] = cards[qi]; order.push(cs); }
    }
    var plays = function (slug) {
      var v = read('tinyarcade_plays_' + slug, 0);
      return typeof v === 'number' && isFinite(v) ? v : 0;
    };
    var recentList = read(recentKey, []);
    var last = Array.isArray(recentList) && recentList.length && bySlug[recentList[0]] ? recentList[0] : null;
    /* the flagship first for newcomers, the last game played first for regulars,
       then whatever this player plays most, then the page order */
    var ranked = order.slice().sort(function (x, y) {
      var px = plays(x), py = plays(y);
      if (px !== py) return py - px;
      return order.indexOf(x) - order.indexOf(y);
    });
    var lead = last || 'nova-rush';
    ranked = [lead].concat(ranked.filter(function (x) { return x !== lead; })).filter(function (x) { return bySlug[x]; });
    var uid = 0;
    ranked.forEach(function (slug) {
      var card = bySlug[slug];
      var link = card.querySelector('.card-foot a[href], h3 a[href]');
      if (!link) return;
      var art = card.querySelector('.card-art svg');
      var a = document.createElement('a');
      a.className = 'quick-item';
      a.setAttribute('role', 'listitem');
      a.href = link.getAttribute('href');
      var title = card.getAttribute('data-title') || slug;
      a.setAttribute('aria-label', (slug === last ? 'Continue ' : 'Play ') + title);
      var artBox = document.createElement('span');
      artBox.className = 'quick-art';
      if (art) {
        /* fresh ids so gradients still draw if the source card is filtered out */
        uid++;
        var html = art.outerHTML.replace(/\bid="([^"]+)"/g, 'id="q' + uid + '-$1"')
          .replace(/url\(#([^)]+)\)/g, 'url(#q' + uid + '-$1)')
          .replace(/href="#([^"]+)"/g, 'href="#q' + uid + '-$1"');
        artBox.innerHTML = html;
        var svg = artBox.querySelector('svg');
        if (svg) { svg.removeAttribute('role'); svg.setAttribute('aria-hidden', 'true'); svg.removeAttribute('aria-label'); }
      }
      a.appendChild(artBox);
      if (slug === last) {
        var badge = document.createElement('span');
        badge.className = 'quick-badge';
        badge.textContent = 'Continue';
        a.appendChild(badge);
      }
      var name = document.createElement('span');
      name.className = 'quick-name';
      name.textContent = title;
      a.appendChild(name);
      rail.appendChild(a);
    });
    var surprise = document.getElementById('surpriseBtn');
    if (surprise) surprise.addEventListener('click', function () {
      var items = Array.prototype.slice.call(rail.querySelectorAll('.quick-item'));
      if (last && items.length > 1) items = items.slice(1); /* not the one you just played */
      if (!items.length) return;
      var pick = items[Math.floor(Math.random() * items.length)];
      window.location.href = pick.getAttribute('href');
    });
  }

  /* Install button (js/pwa.js): shown only when the browser can install, or
     as a short tip on iPhone and iPad, never once installed. */
  var installBtn = document.getElementById('installBtn');
  var installTip = document.getElementById('installTip');
  var paintInstall = function () {
    var P = window.TAPWA;
    if (!installBtn || !P) return;
    if (P.isInstalled()) { installBtn.classList.add('hidden'); if (installTip) installTip.classList.add('hidden'); return; }
    installBtn.classList.toggle('hidden', !(P.canInstall() || P.isIOS()));
  };
  if (installBtn) {
    installBtn.addEventListener('click', function () {
      var P = window.TAPWA;
      if (!P) return;
      if (P.canInstall()) {
        P.promptInstall().then(paintInstall, paintInstall);
      } else if (P.isIOS() && installTip) {
        installTip.classList.toggle('hidden');
      }
    });
    document.addEventListener('ta-installable', paintInstall);
    document.addEventListener('ta-installed', paintInstall);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintInstall);
    else setTimeout(paintInstall, 0);
  }
})();

/* Today's challenge: one of the ten kit games per local calendar day, the
   same for everyone, with a target score. Done when the visitor's best in
   that game's "Today's run" (stored by js/kit.js) meets the target.
   Pure data + helpers here (me.html uses them too); the home page card is
   rendered below only when #challengeCard exists. */
window.TinyArcadeChallenge = (function () {
  'use strict';
  /* Order is fixed: changing it changes which game falls on which day. */
  var GAMES = [
    { slug: 'nova-rush', title: 'Nova Rush', target: 2500, goal: 'Score 2,500 points in today’s run' },
    { slug: 'sum-grid', title: 'Sum Surge', target: 20000, goal: 'Score 20,000 points in today’s run' },
    { slug: 'cave-glider', title: 'Cave Glider', target: 600, goal: 'Score 600 in today’s cave' },
    { slug: 'ricochet', title: 'Ricochet Lab', target: 3000, goal: 'Score 3,000 points in today’s levels' },
    { slug: 'beat-lanes', title: 'Beat Lanes', target: 20000, goal: 'Score 20,000 points on today’s song' },
    { slug: 'rail-switch', title: 'Rail Rush', target: 2000, goal: 'Score 2,000 points in today’s run' },
    { slug: 'sky-hopper', title: 'Sky Hopper', target: 1500, goal: 'Score 1,500 in today’s climb' },
    { slug: 'chain-pop', title: 'Chain Pop', target: 15000, goal: 'Score 15,000 points in today’s levels' },
    { slug: 'putt-planet', title: 'Putt Planet', target: 3000, goal: 'Score 3,000 points on today’s course' },
    { slug: 'pipe-spin', title: 'Pipe Spin', target: 1500, goal: 'Score 1,500 points on today’s boards' }
  ];
  /* Same format as TA.todaySeed() in js/kit.js: local date as YYYYMMDD. */
  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }
  /* Whole days since 1970-01-01 for a local calendar date. */
  function dayNumber(key) {
    var y = Math.floor(key / 10000), m = Math.floor(key / 100) % 100, d = key % 100;
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  }
  function forDate(d) {
    var key = typeof d === 'number' ? d : dateKey(d);
    var n = dayNumber(key);
    var g = GAMES[((n % GAMES.length) + GAMES.length) % GAMES.length];
    return { slug: g.slug, title: g.title, target: g.target, goal: g.goal, dateKey: key, href: 'games/' + g.slug + '.html' };
  }
  function dailyBest(slug, key) {
    try {
      var v = JSON.parse(localStorage.getItem('tinyarcade_' + slug + '_daily_' + key));
      return typeof v === 'number' && isFinite(v) ? v : 0;
    } catch (e) { return 0; }
  }
  function isDone(ch) { return dailyBest(ch.slug, ch.dateKey) >= ch.target; }
  /* Make the game open in today's run (js/kit.js reads this on load). */
  function selectDaily(slug) {
    try { localStorage.setItem('tinyarcade_' + slug + '_mode', JSON.stringify('daily')); } catch (e) {}
  }
  return { games: GAMES, dateKey: dateKey, forDate: forDate, dailyBest: dailyBest, isDone: isDone, selectDaily: selectDaily };
})();

(function () {
  'use strict';
  var card = document.getElementById('challengeCard');
  if (!card || !window.TinyArcadeChallenge) return;
  var C = window.TinyArcadeChallenge;
  var ch = C.forDate(new Date());
  var best = C.dailyBest(ch.slug, ch.dateKey);
  var done = best >= ch.target;
  function set(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  set('challengeGame', ch.title);
  set('challengeGoal', ch.goal + '.');
  set('challengeStatus', done
    ? 'Done! Your best today: ' + fmt(best) + '. Come back tomorrow for a new game.'
    : best > 0 ? 'Your best today: ' + fmt(best) + ' of ' + fmt(ch.target) + '.' : 'Not played yet today.');
  var bar = document.getElementById('challengeBar');
  if (bar) bar.style.width = Math.min(100, Math.round(best / ch.target * 100)) + '%';
  card.classList.toggle('done', done);
  card.setAttribute('data-slug', ch.slug);
  var btn = document.getElementById('challengeBtn');
  if (btn) {
    btn.href = ch.href;
    btn.textContent = done ? '↻ Play again' : '▶ Play today’s challenge';
    btn.addEventListener('click', function () { C.selectDaily(ch.slug); });
  }
  var badge = document.getElementById('challengeBadge');
  if (badge) badge.classList.toggle('hidden', !done);
})();

/* Global all-time best scores: anonymous score numbers only, sent to our own
   server so every player sees the same all-time best. Fails silently — if the
   server is unreachable, games keep working and the all-time best shows "—".
   No personal data is sent. Used by the four main games only. */
window.TinyArcadeScores = (function () {
  'use strict';
  var BASE = 'https://llm.manasonroads.cv/arcade/v1';
  function call(url, opts, cb) {
    if (typeof fetch === 'undefined') { cb(null); return; }
    var ctrl = null, timer = null;
    if (typeof AbortController !== 'undefined') {
      ctrl = new AbortController();
      opts.signal = ctrl.signal;
      timer = setTimeout(function () { ctrl.abort(); }, 4000);
    }
    fetch(url, opts)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (timer) clearTimeout(timer); cb(d && typeof d.best === 'number' ? d.best : null); })
      .catch(function () { if (timer) clearTimeout(timer); cb(null); });
  }
  function fetchBest(game, cb) {
    call(BASE + '/best?game=' + encodeURIComponent(game), {}, cb);
  }
  function submitScore(game, score, cb) {
    call(BASE + '/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: game, score: score })
    }, cb || function () {});
  }
  return { fetchBest: fetchBest, submitScore: submitScore };
})();

/* Anonymous visit counter: one count per page load, sent to our own server.
   Page path + day only — no cookies, no personal data. Fails silently. */
(function () {
  'use strict';
  try {
    if (typeof fetch === 'undefined') return;
    fetch('https://llm.manasonroads.cv/arcade/v1/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: location.pathname }),
      keepalive: true
    }).catch(function () {});
  } catch (e) {}
})();
