/* Tiny Arcade — shared site behaviour: theme, nav, favourites,
   recently played, fullscreen, search + filters, share links.
   Game progress state stays in the visitor's browser; the anonymous
   all-time best helper and the anonymous visit counter at the bottom
   are the only network calls the site makes. */

/* ===================================================================
   TOP PICKS: the one list that decides which games a new player sees
   first. Edit it here and nowhere else.
     top   - about 16 slugs (as in js/games-data.js), best first, mixed
             across categories. They lead the "Tap a game and play" row,
             the explorer's "Featured order", "Surprise me" and the
             "Play next" row on the game-over card (js/kit.js). The first
             one is the home page's big "Play now" button for newcomers.
     fresh - the game named in "Fresh from the arcade" (its big card).
     good  - other well-built games: "Surprise me" and "Play next" also
             pick from these once the top picks are used up.
   A slug that is missing or misspelt is skipped, so a typo never breaks
   the page; every game stays in the explorer and search either way.
   =================================================================== */
window.TA_PICKS = {
  top: [
    'nova-rush', 'fruit-slice', 'chain-pop', 'putt-planet',
    'cave-glider', 'tile-tactics', 'star-pinball', 'drum-ring',
    'snake', 'ricochet', 'flip-cakes', 'rally-volley',
    'parry-blade', 'pixel-logic', 'breaker', 'pin-curve'
  ],
  fresh: 'star-pinball',
  good: [
    /* best scores in the Dec 26 audit (24-25 of 30) */
    'tower-pulse', 'hurdle-dash', 'tide-fill',
    /* the newest games (built on the full kit) */
    'wave-ride', 'skip-rope', 'shadow-fit', 'code-crack', 'isle-tiles', 'wisp-herd',
    'spark-show', 'span-craft', 'topple-path', 'rune-deck', 'lander-hop', 'wall-climb',
    'puck-duel', 'word-ladder', 'hive-run', 'baton-beat', 'belt-bento', 'clue-sweep',
    'juggle-act', 'orb-shot', 'cue-break', 'sneak-steps', 'lane-siege', 'scoop-stack',
    'boomerang-arc', 'tilt-maze', 'mortar-lob', 'peak-cards', 'word-wheel', 'pair-pile',
    'drop-four', 'snow-roll', 'tangram-fit', 'junction-lights', 'trick-bike', 'twin-scenes'
  ]
};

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
    /* a short pop on the star that was pressed (CSS keyframes, once) */
    if (btn.classList && !document.documentElement.classList.contains('reduce-motion')) {
      btn.classList.remove('pop');
      void btn.offsetWidth;
      btn.classList.add('pop');
      setTimeout(function () { btn.classList.remove('pop'); }, 460);
    }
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

  /* ===================================================================
     Homepage. Everything below runs only where its elements exist.
     The explorer (#gameGrid) holds the one static set of all the game cards;
     the featured, new and more sections, the quick rail and the
     recent / favourite lists are built from it, so they never drift.
     =================================================================== */
  var grid = document.getElementById('gameGrid');
  var docEl = document.documentElement;
  function reducedMotion() {
    if (docEl.classList.contains('reduce-motion')) return true;
    try { if (localStorage.getItem('tinyarcade_motion') === 'reduced') return true; } catch (e) {}
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function fmtNum(n) { return Math.round(n).toLocaleString('en-US'); }
  function num(key) {
    var v;
    try { v = localStorage.getItem(key); } catch (e) { return 0; }
    if (v == null) return 0;
    var n;
    try { n = JSON.parse(v); } catch (e) { n = parseFloat(v); }
    return typeof n === 'number' && isFinite(n) && n > 0 ? n : 0;
  }
  function plays(slug) { return num('tinyarcade_plays_' + slug); }
  /* Best-score keys as the games write them (same list as me.html). */
  var ORIG_BEST = { 'fruit-slice': 'tinyarcade_fruit_best', snake: 'tinyarcade_snake_best', breaker: 'tinyarcade_breaker_best', memory: 'tinyarcade_memory_best' };
  function bestText(slug) {
    var key = ORIG_BEST[slug] || (slug.indexOf('extra-') === 0 ? 'tinyArcadeExtra.best.' + slug.slice(6) : 'tinyarcade_' + slug + '_best');
    var n = num(key);
    if (!n) return '';
    return fmtNum(n) + (slug === 'memory' ? ' moves' : '');
  }
  /* Give copied markup its own ids so SVG gradients keep drawing and no id repeats. */
  var uid = 0;
  function reid(html) {
    uid++;
    var p = 'c' + uid + '-';
    return html.replace(/\bid="([^"]+)"/g, 'id="' + p + '$1"')
      .replace(/url\(#([^)]+)\)/g, 'url(#' + p + '$1)')
      .replace(/(xlink:)?href="#([^"]+)"/g, function (m, x, id) { return (x || '') + 'href="#' + p + id + '"'; });
  }
  function fromHTML(html) {
    var t = document.createElement('div');
    t.innerHTML = html;
    return t.firstElementChild;
  }
  function artHTML(card) {
    var art = card && card.querySelector('.card-art svg');
    if (!art) return '';
    return reid(art.outerHTML).replace(/ role="img"/, '').replace(/ aria-label="[^"]*"/, ' aria-hidden="true" focusable="false"');
  }

  var allCards = grid ? Array.prototype.slice.call(grid.querySelectorAll('.card[data-slug]')) : [];
  var bySlug = {};
  allCards.forEach(function (c) { bySlug[c.getAttribute('data-slug')] = c; });
  var PICKS = window.TA_PICKS || {};
  function known(list) {
    var seen = {};
    return (Array.isArray(list) ? list : []).filter(function (s) {
      if (!bySlug[s] || seen[s]) return false;
      seen[s] = 1;
      return true;
    });
  }
  var topPicks = known(PICKS.top);
  var goodGames = known(PICKS.good).filter(function (s) { return topPicks.indexOf(s) < 0; });

  /* Copies of a card's artwork (the rail, the sections below, the recent and
     favourite rows) are drawn as one <img> made from that card's own inline
     SVG, instead of a second copy of the whole SVG tree: the page keeps one
     set of artwork (index.html, which tools/make-share-images.js also reads)
     and each copy costs one element, decoded off the main thread. */
  var artSrcs = {};
  function artSrc(slug) {
    if (Object.prototype.hasOwnProperty.call(artSrcs, slug)) return artSrcs[slug];
    var src = '';
    var svg = bySlug[slug] && bySlug[slug].querySelector('.card-art svg');
    if (svg && typeof XMLSerializer !== 'undefined') {
      try {
        var xml = new XMLSerializer().serializeToString(svg);
        if (!/\sxmlns=/.test(xml.slice(0, xml.indexOf('>')))) xml = xml.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
        if (window.Blob && window.URL && typeof URL.createObjectURL === 'function') src = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
        else src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
      } catch (e) { src = ''; }
    }
    artSrcs[slug] = src;
    return src;
  }
  /* Fill a box with a game's artwork: an <img> when the SVG could be turned
     into one, else a copy of the SVG itself. */
  function putArt(box, slug, eager) {
    var src = artSrc(slug);
    if (!src) { box.innerHTML = artHTML(bySlug[slug]); return; }
    var img = document.createElement('img');
    img.className = 'art-img';
    img.alt = '';
    img.width = 400; img.height = 225;
    img.decoding = 'async';
    if (!eager) img.setAttribute('loading', 'lazy');
    img.src = src;
    box.appendChild(img);
  }
  function playHref(slug) {
    var c = bySlug[slug];
    var a = c && c.querySelector('.card-foot a[href], h3 a[href]');
    return a ? a.getAttribute('href') : null;
  }

  /* Best score on every card that has one */
  allCards.forEach(function (c) {
    var t = bestText(c.getAttribute('data-slug'));
    if (!t) return;
    var foot = c.querySelector('.card-foot');
    var b = document.createElement('span');
    b.className = 'card-best';
    b.innerHTML = 'Best <b></b>';
    b.querySelector('b').textContent = t;
    if (foot) foot.parentNode.insertBefore(b, foot);
  });

  /* Sections built from the explorer cards */
  function cloneCard(slug, extraClass) {
    var src = bySlug[slug];
    if (!src) return null;
    var el;
    var svg = src.querySelector('.card-art svg');
    if (svg && artSrc(slug)) {
      el = src.cloneNode(true);
      var copy = el.querySelector('.card-art svg');
      var box = document.createElement('span');
      putArt(box, slug);
      copy.parentNode.replaceChild(box.firstChild, copy);
    } else {
      el = fromHTML(reid(src.outerHTML));
    }
    el.classList.remove('hidden');
    el.removeAttribute('style');
    if (extraClass) el.classList.add(extraClass);
    return el;
  }
  function fill(id, slugs, cls) {
    var box = document.getElementById(id);
    if (!box) return;
    slugs.forEach(function (s, i) {
      var el = cloneCard(s, typeof cls === 'function' ? cls(i) : cls);
      if (el) box.appendChild(el);
    });
  }
  function group(name) {
    return allCards.filter(function (c) { return c.getAttribute('data-group') === name; })
      .map(function (c) { return c.getAttribute('data-slug'); });
  }
  function orderOf(slug) { return +(bySlug[slug] && bySlug[slug].getAttribute('data-order')) || 0; }
  if (grid) {
    /* the classics that were rebuilt in depth; Memory Match keeps its card
       in the explorer and under the Classic filter */
    var classics = group('classic').filter(function (s) { return s !== 'memory'; });
    fill('featGrid', classics, function (i) { return i === 0 ? 'card-hero' : 'card-row'; });
    /* "Fresh from the arcade": one featured pick, then the newest games, not
       all hundred (the explorer has them all, "Newest first"). */
    var news = group('new');
    var lead = bySlug[PICKS.fresh] ? PICKS.fresh : (topPicks.filter(function (s) { return news.indexOf(s) > -1; })[0] || news[0]);
    fill('flagshipSlot', lead ? [lead] : [], 'card-feature');
    var flagArt = document.querySelector('#flagshipSlot .card-art');
    if (flagArt && !flagArt.querySelector('.flag-badge')) {
      var fb = document.createElement('span');
      fb.className = 'flag-badge';
      fb.textContent = '★ Top pick · NEW';
      flagArt.appendChild(fb);
    }
    var newest = news.filter(function (s) { return s !== lead; })
      .sort(function (a, b) { return orderOf(b) - orderOf(a); }).slice(0, 8);
    fill('newGrid', newest);
    var leadName = document.getElementById('freshLead');
    if (leadName && lead) leadName.textContent = bySlug[lead].getAttribute('data-title') || lead;
    var newCount = document.getElementById('newCount');
    if (newCount) newCount.textContent = String(news.length);
    fill('moreGrid', group('more'), 'card-compact');
  }

  /* Recently played + favourites: compact rows with art, best and Play */
  function miniItem(slug, withRemove) {
    var c = bySlug[slug], href = playHref(slug);
    if (!c || !href) return null;
    var title = c.getAttribute('data-title') || slug;
    var row = document.createElement('div');
    row.className = 'mini-item';
    row.setAttribute('role', 'listitem');
    row.setAttribute('data-slug', slug);
    var art = document.createElement('a');
    art.className = 'mini-art';
    art.href = href;
    art.tabIndex = -1;
    art.setAttribute('aria-hidden', 'true');
    putArt(art, slug);
    var body = document.createElement('div');
    body.className = 'mini-body';
    var h = document.createElement('h3');
    var hl = document.createElement('a');
    hl.href = href; hl.textContent = title;
    h.appendChild(hl);
    body.appendChild(h);
    var meta = document.createElement('p');
    meta.className = 'mini-meta';
    var best = bestText(slug);
    var tag = c.querySelector('.tag');
    meta.textContent = best ? 'Your best: ' + best : (tag ? tag.textContent : '');
    body.appendChild(meta);
    var acts = document.createElement('div');
    acts.className = 'mini-actions';
    if (withRemove) {
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'mini-remove';
      rm.setAttribute('data-fav-remove', slug);
      rm.setAttribute('aria-label', 'Remove ' + title + ' from favourites');
      rm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      acts.appendChild(rm);
    }
    var play = document.createElement('a');
    play.className = 'btn btn-primary btn-sm';
    play.href = href;
    play.textContent = 'Play';
    play.setAttribute('aria-label', 'Play ' + title);
    acts.appendChild(play);
    row.appendChild(art); row.appendChild(body); row.appendChild(acts);
    return row;
  }
  function renderSection(containerId, emptyId, slugs, withRemove) {
    var cont = document.getElementById(containerId);
    var empty = document.getElementById(emptyId);
    if (!cont) return;
    cont.innerHTML = '';
    var added = 0;
    if (!Array.isArray(slugs)) slugs = [];
    for (var i = 0; i < slugs.length; i++) {
      var row = miniItem(slugs[i], withRemove);
      if (row) { cont.appendChild(row); added++; }
    }
    cont.classList.toggle('hidden', added === 0);
    if (empty) empty.classList.toggle('hidden', added > 0);
  }
  function renderRecent() { renderSection('recentGrid', 'recentEmpty', read(recentKey, []), false); }
  function renderFavourites() { renderSection('favGrid', 'favEmpty', getFavs(), true); }
  renderRecent();
  renderFavourites();
  paintFavButtons();
  document.addEventListener('click', function (e) {
    var rm = e.target.closest ? e.target.closest('[data-fav-remove]') : null;
    if (!rm) return;
    var slug = rm.getAttribute('data-fav-remove');
    var row = rm.closest('.mini-item');
    var next = row && (row.nextElementSibling || row.previousElementSibling);
    var nextSlug = next ? next.getAttribute('data-slug') : null;
    if (isFav(slug)) toggleFav(slug);
    var focusEl = nextSlug ? document.querySelector('#favGrid [data-fav-remove="' + nextSlug + '"]') : document.getElementById('favTitle');
    if (focusEl && focusEl.focus) focusEl.focus();
  });

  /* "Tap a game and play" rail, one tap from the first screen to a good game:
     the last game played first (Continue), then what this player plays most,
     then the top picks (TA_PICKS at the top of this file), then a tile that
     opens the explorer with every game. */
  var rail = document.getElementById('quickRail');
  var recentList = read(recentKey, []);
  var last = Array.isArray(recentList) && recentList.length && bySlug[recentList[0]] && playHref(recentList[0]) ? recentList[0] : null;
  if (rail && allCards.length) {
    var mostPlayed = allCards.map(function (c) { return c.getAttribute('data-slug'); })
      .filter(function (s) { return s !== last && plays(s) > 0; })
      .sort(function (x, y) { return plays(y) - plays(x); })
      .slice(0, 3);
    var railList = [];
    [last].concat(mostPlayed, topPicks.length ? topPicks : allCards.slice(0, 16).map(function (c) { return c.getAttribute('data-slug'); }))
      .forEach(function (s) { if (s && bySlug[s] && railList.indexOf(s) < 0) railList.push(s); });
    railList.forEach(function (slug, i) {
      var card = bySlug[slug];
      var href = playHref(slug);
      if (!href) return;
      var a = document.createElement('a');
      a.className = 'quick-item';
      a.setAttribute('role', 'listitem');
      a.setAttribute('data-slug', slug);
      a.href = href;
      var title = card.getAttribute('data-title') || slug;
      a.setAttribute('aria-label', (slug === last ? 'Continue ' : 'Play ') + title);
      var artBox = document.createElement('span');
      artBox.className = 'quick-art';
      putArt(artBox, slug, i < 3);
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
    /* last tile: every game, in the explorer */
    var all = document.createElement('a');
    all.className = 'quick-item quick-all';
    all.setAttribute('role', 'listitem');
    all.href = '#explore';
    all.setAttribute('aria-label', 'See all ' + allCards.length + ' games');
    all.innerHTML = '<span class="quick-art quick-all-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" focusable="false"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg><b></b></span><span class="quick-name">All games <span aria-hidden="true">→</span></span>';
    all.querySelector('b').textContent = String(allCards.length);
    rail.appendChild(all);
  }
  /* The big "Play now" button: the last game for regulars, the first top
     pick for newcomers (index.html carries the same link for no-JS). */
  var hero = document.getElementById('heroPlay');
  if (hero && grid) {
    var heroSlug = last || topPicks[0];
    if (heroSlug && playHref(heroSlug)) {
      hero.href = playHref(heroSlug);
      if (last) {
        var t = bySlug[last].getAttribute('data-title') || last;
        for (var n = hero.lastChild; n; n = n.previousSibling) {
          if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = 'Continue ' + t; break; }
        }
        hero.setAttribute('data-continue', last);
      }
    }
  }
  /* "Surprise me": a random well-built game, never the one just played.
     Top picks come up twice as often as the other good games. */
  var surprise = document.getElementById('surpriseBtn');
  if (surprise && grid) surprise.addEventListener('click', function () {
    var pool = topPicks.concat(topPicks, goodGames).filter(function (s) { return s !== last && playHref(s); });
    if (!pool.length) pool = allCards.map(function (c) { return c.getAttribute('data-slug'); }).filter(function (s) { return s !== last && playHref(s); });
    if (!pool.length) return;
    window.location.href = playHref(pool[Math.floor(Math.random() * pool.length)]);
  });

  /* Explorer: search, categories (a game can be in several), sort, FLIP motion
     and the state kept in the address (#explore?cat=puzzle&q=pipe&sort=az). */
  if (grid) (function () {
    var searchInput = document.getElementById('searchInput');
    var sortSelect = document.getElementById('sortSelect');
    var countEl = document.getElementById('resultCount');
    var hintEl = document.getElementById('sortHint');
    var noResults = document.getElementById('noResults');
    var noText = document.getElementById('noResultsText');
    var clearBtn = document.getElementById('clearSearch');
    var chips = Array.prototype.slice.call(document.querySelectorAll('#catChips [data-filter]'));
    var labels = {};
    chips.forEach(function (ch) { labels[ch.getAttribute('data-filter')] = ch.textContent.trim(); });
    var SORTS = { featured: 1, az: 1, plays: 1, recent: 1, 'new': 1 };
    /* "Featured order": the top picks first, then the other well-built
       games, then the rest in catalogue order */
    var pickRank = {};
    topPicks.forEach(function (s, i) { pickRank[s] = i + 1; });
    goodGames.forEach(function (s, i) { pickRank[s] = 100 + i; });
    var state = { cat: 'all', q: '', sort: 'featured' };
    var info = allCards.map(function (c) {
      var cats = (c.getAttribute('data-cats') || c.getAttribute('data-category') || '').split(/\s+/).filter(Boolean);
      return {
        el: c, slug: c.getAttribute('data-slug'), cats: cats,
        order: +c.getAttribute('data-order') || 0,
        title: c.getAttribute('data-title') || '',
        hay: (c.getAttribute('data-title') + ' ' + c.getAttribute('data-desc') + ' ' + cats.map(function (k) { return labels[k] || k; }).join(' ')).toLowerCase()
      };
    });
    info.sort(function (a, b) { return a.order - b.order; });

    /* chip counts, from the cards themselves */
    chips.forEach(function (ch) {
      var id = ch.getAttribute('data-filter');
      var n = id === 'all' ? info.length : info.filter(function (g) { return g.cats.indexOf(id) > -1; }).length;
      var s = document.createElement('span');
      s.className = 'chip-n';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = n;
      ch.appendChild(s);
      ch.setAttribute('aria-label', labels[id] + ', ' + n + ' game' + (n === 1 ? '' : 's'));
    });

    function matches(g) {
      if (state.cat !== 'all' && g.cats.indexOf(state.cat) < 0) return false;
      var q = state.q.trim().toLowerCase();
      if (!q) return true;
      return q.split(/\s+/).every(function (w) { return g.hay.indexOf(w) > -1; });
    }
    function sorted() {
      var list = info.slice();
      if (state.sort === 'featured') list.sort(function (a, b) { return ((pickRank[a.slug] || 1e4) - (pickRank[b.slug] || 1e4)) || a.order - b.order; });
      else if (state.sort === 'new') {
        /* newest originals first; the classics and the older extras last */
        var isNew = function (g) { return g.el.getAttribute('data-group') === 'new' ? 0 : 1; };
        list.sort(function (a, b) { return (isNew(a) - isNew(b)) || b.order - a.order; });
      }
      else if (state.sort === 'az') list.sort(function (a, b) { return a.title.localeCompare(b.title, 'en') || a.order - b.order; });
      else if (state.sort === 'plays') {
        var p = {}; list.forEach(function (g) { p[g.slug] = plays(g.slug); });
        list.sort(function (a, b) { return (p[b.slug] - p[a.slug]) || a.order - b.order; });
      } else if (state.sort === 'recent') {
        var r = read(recentKey, []); if (!Array.isArray(r)) r = [];
        var rank = function (g) { var i = r.indexOf(g.slug); return i < 0 ? 1e6 : i; };
        list.sort(function (a, b) { return (rank(a) - rank(b)) || a.order - b.order; });
      }
      return list;
    }
    function sortHint(list) {
      if (!hintEl) return;
      var msg = '';
      if (state.sort === 'plays' && !list.some(function (g) { return plays(g.slug) > 0; })) msg = 'No plays counted on this device yet, so the top picks come first.';
      if (state.sort === 'recent') { var r = read(recentKey, []); if (!Array.isArray(r) || !r.some(function (s) { return bySlug[s]; })) msg = 'Nothing played on this device yet, so the top picks come first.'; }
      hintEl.textContent = msg;
      hintEl.classList.toggle('hidden', !msg);
    }
    function apply(animate) {
      if (reducedMotion() || typeof grid.animate !== 'function') animate = false;
      var before = null;
      if (animate) {
        before = {};
        info.forEach(function (g) {
          if (g.el.classList.contains('hidden')) return;
          before[g.slug] = g.el.getBoundingClientRect();
          if (g.el.getAnimations) g.el.getAnimations().forEach(function (an) { an.cancel(); });
        });
      }
      var list = sorted(), shown = 0;
      list.forEach(function (g) {
        var ok = matches(g);
        g.el.classList.toggle('hidden', !ok);
        if (ok) shown++;
        grid.appendChild(g.el);
      });
      if (countEl) countEl.textContent = 'Showing ' + shown + ' of ' + info.length + ' games';
      if (noResults) noResults.classList.toggle('hidden', shown > 0);
      if (noText && !shown) {
        noText.textContent = state.q.trim()
          ? 'Nothing for “' + state.q.trim() + '”' + (state.cat !== 'all' ? ' in ' + labels[state.cat] : '') + '. Try another word or category.'
          : 'Try another word, or pick a different category.';
      }
      sortHint(list);
      if (!animate) return;
      list.forEach(function (g, i) {
        if (g.el.classList.contains('hidden')) return;
        var a = before[g.slug], b = g.el.getBoundingClientRect();
        if (a) {
          var dx = a.left - b.left, dy = a.top - b.top;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
          g.el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
            { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        } else {
          g.el.animate([{ opacity: 0, transform: 'translateY(10px) scale(0.97)' }, { opacity: 1, transform: 'none' }],
            { duration: 320, delay: Math.min(i, 8) * 18, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
        }
      });
    }
    function paintControls() {
      chips.forEach(function (ch) { ch.setAttribute('aria-pressed', ch.getAttribute('data-filter') === state.cat ? 'true' : 'false'); });
      if (searchInput && searchInput.value !== state.q) searchInput.value = state.q;
      if (sortSelect) sortSelect.value = state.sort;
    }
    function writeURL() {
      if (!window.history || !history.replaceState) return;
      var parts = [];
      if (state.cat !== 'all') parts.push('cat=' + encodeURIComponent(state.cat));
      if (state.q.trim()) parts.push('q=' + encodeURIComponent(state.q.trim()));
      if (state.sort !== 'featured') parts.push('sort=' + encodeURIComponent(state.sort));
      var hash = '#explore' + (parts.length ? '?' + parts.join('&') : '');
      if (location.hash === hash) return;
      try { history.replaceState(history.state, '', location.pathname + location.search + hash); } catch (e) {}
    }
    function readURL() {
      var h = location.hash || '', qs = '';
      if (/^#explore\?/.test(h)) qs = h.slice(h.indexOf('?') + 1);
      else if (/[?&](cat|q|sort)=/.test(location.search)) qs = location.search.slice(1);
      if (!qs) return false;
      var next = { cat: 'all', q: '', sort: 'featured' };
      qs.split('&').forEach(function (pair) {
        var i = pair.indexOf('='), k = i < 0 ? pair : pair.slice(0, i), v = '';
        try { v = decodeURIComponent((i < 0 ? '' : pair.slice(i + 1)).replace(/\+/g, ' ')); } catch (e) {}
        if (k === 'cat' && labels[v]) next.cat = v;
        else if (k === 'q') next.q = v.slice(0, 60);
        else if (k === 'sort' && SORTS[v]) next.sort = v;
      });
      state = next;
      return true;
    }
    function change(animate) { paintControls(); apply(animate); writeURL(); }

    chips.forEach(function (ch) {
      ch.addEventListener('click', function () { state.cat = ch.getAttribute('data-filter'); change(true); });
    });
    var timer = 0;
    if (searchInput) searchInput.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = searchInput.value; change(true); }, 150);
    });
    if (sortSelect) sortSelect.addEventListener('change', function () {
      state.sort = SORTS[sortSelect.value] ? sortSelect.value : 'featured'; change(true);
    });
    if (clearBtn) clearBtn.addEventListener('click', function () {
      clearTimeout(timer);
      state.q = '';
      change(true);
      if (searchInput) searchInput.focus();
    });
    function toExplorer() {
      var ex = document.getElementById('explore');
      if (ex && ex.scrollIntoView) try { ex.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' }); } catch (e) { ex.scrollIntoView(); }
    }
    window.addEventListener('hashchange', function () { if (readURL()) { paintControls(); apply(true); toExplorer(); } });
    /* in-page links such as "#explore?sort=new" set the explorer and scroll
       to it (the browser finds no element with that id, so it would not) */
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#explore?"]') : null;
      if (!a || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var h = a.getAttribute('href');
      if (location.hash !== h) {
        try { history.replaceState(history.state, '', location.pathname + location.search + h); } catch (err) {}
      }
      if (readURL()) { paintControls(); apply(false); }
      toExplorer();
    });

    var restored = readURL();
    paintControls();
    apply(false);
    /* a shared or typed link lands on the explorer; Back/Forward keeps the browser's own scroll */
    var navType = '';
    try { var nav = performance.getEntriesByType('navigation')[0]; navType = nav ? nav.type : ''; } catch (e) {}
    if (restored && navType !== 'back_forward') {
      var ex = document.getElementById('explore');
      if (ex && ex.scrollIntoView) setTimeout(function () { try { ex.scrollIntoView({ block: 'start' }); } catch (e) {} }, 0);
    }
  })();

  /* Hero: gentle pointer parallax on fine pointers (transform only, one rAF per move). */
  var heroStage = document.getElementById('heroStage');
  var heroEl = heroStage && heroStage.closest ? heroStage.closest('.ta-hero') : null;
  if (heroStage && heroEl && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var hx = 0, hy = 0, hraf = 0, hrect = null;
    var paintHero = function () {
      hraf = 0;
      heroStage.style.setProperty('--px', hx.toFixed(3));
      heroStage.style.setProperty('--py', hy.toFixed(3));
    };
    heroEl.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || reducedMotion()) return;
      var r = hrect || (hrect = heroEl.getBoundingClientRect());
      if (!r.width || !r.height) return;
      hx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      hy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      if (!hraf) hraf = requestAnimationFrame(paintHero);
    }, { passive: true });
    heroEl.addEventListener('pointerenter', function () { hrect = null; });
    window.addEventListener('scroll', function () { hrect = null; }, { passive: true });
    heroEl.addEventListener('pointerleave', function () {
      hx = 0; hy = 0;
      if (!hraf) hraf = requestAnimationFrame(paintHero);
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
    { slug: 'nova-rush', title: 'Nova Rush', target: 8000, goal: 'Score 8,000 points in today’s run' },
    { slug: 'sum-grid', title: 'Sum Surge', target: 20000, goal: 'Score 20,000 points in today’s run' },
    { slug: 'cave-glider', title: 'Cave Glider', target: 2000, goal: 'Score 2,000 in today’s cave' },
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
  var pct = Math.max(0, Math.min(100, Math.floor(best / ch.target * 100)));
  function set(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  set('challengeGame', ch.title);
  set('challengeGoal', ch.goal + '.');
  set('challengeTarget', fmt(ch.target));
  set('challengeBest', best > 0 ? fmt(best) : 'Not played yet');
  set('challengePct', (done ? 100 : pct) + '%');
  set('challengeStatus', done
    ? 'Done! Your best today: ' + fmt(best) + '. Come back tomorrow for a new game.'
    : best > 0 ? 'Your best today: ' + fmt(best) + ' of ' + fmt(ch.target) + '.' : 'Not played yet today.');
  /* progress ring: the dash offset is the part still to go */
  var ring = document.getElementById('challengeRing');
  var box = document.getElementById('challengeRingBox');
  if (ring) {
    var circ = 2 * Math.PI * (+ring.getAttribute('r') || 58);
    var off = circ * (1 - (done ? 100 : pct) / 100);
    ring.setAttribute('stroke-dasharray', circ.toFixed(2));
    ring.setAttribute('stroke-dashoffset', off.toFixed(2));
    ring.style.setProperty('--c', circ.toFixed(2));
  }
  if (box) {
    box.setAttribute('data-pct', String(done ? 100 : pct));
    box.setAttribute('aria-label', done
      ? 'Challenge done: ' + fmt(best) + ' of ' + fmt(ch.target)
      : 'Progress: ' + pct + '% of today’s target');
  }
  card.classList.toggle('done', done);
  card.setAttribute('data-slug', ch.slug);
  var btn = document.getElementById('challengeBtn');
  if (btn) {
    btn.href = ch.href;
    btn.textContent = done ? 'Play again' : 'Play today’s challenge';
    btn.addEventListener('click', function () { C.selectDaily(ch.slug); });
  }
  var badge = document.getElementById('challengeBadge');
  if (badge) badge.classList.toggle('hidden', !done);

  /* A short celebration the first time the page sees today's challenge done. */
  if (done) {
    var seenKey = 'tinyarcade_challenge_cheered';
    var seen = null;
    try { seen = localStorage.getItem(seenKey); } catch (e) {}
    if (seen !== String(ch.dateKey)) {
      var reduced = document.documentElement.classList.contains('reduce-motion');
      try { reduced = reduced || localStorage.getItem('tinyarcade_motion') === 'reduced'; } catch (e) {}
      reduced = reduced || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (!reduced) card.classList.add('celebrate');
      try { localStorage.setItem(seenKey, String(ch.dateKey)); } catch (e) {}
    }
  }

  /* Play streak: consecutive days with a game played, from tinyarcade_days and
     any day with a Today's run score (the same rule as me.html). Shown only when
     there is one. */
  var box2 = document.getElementById('challengeStreakBox');
  if (box2) {
    var daySet = {};
    var list = [];
    try { list = JSON.parse(localStorage.getItem('tinyarcade_days')) || []; } catch (e) {}
    if (Array.isArray(list)) list.forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) daySet[d] = 1; });
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var m = /^tinyarcade_(.+)_daily_(\d{8})$/.exec(localStorage.key(i) || '');
        if (m && C.dailyBest(m[1], +m[2]) > 0) daySet[m[2].slice(0, 4) + '-' + m[2].slice(4, 6) + '-' + m[2].slice(6)] = 1;
      }
    } catch (e) {}
    var dn = function (s) { var p = s.split('-'); return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); };
    var have = {};
    Object.keys(daySet).forEach(function (s) { have[dn(s)] = 1; });
    var now = new Date();
    var today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    var start = have[today] ? today : (have[today - 1] ? today - 1 : null);
    var streak = 0;
    if (start !== null) for (var n = start; have[n]; n--) streak++;
    if (streak > 0) {
      set('challengeStreak', streak + (streak === 1 ? ' day' : ' days'));
      box2.classList.remove('hidden');
    }
  }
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

/* Leaderboard + cloud-save client loader (js/leaderboard.js) */
(function(){var s=document.createElement("script");s.src="/js/leaderboard.js?v=20261226-11";s.defer=true;document.head.appendChild(s);})();
