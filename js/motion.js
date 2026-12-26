/* Tiny Arcade — shared motion & interface layer (no dependencies).
   Loaded with `defer` on every page, after js/games-data.js.
   - html.js-motion turns on scroll reveals ([data-reveal], stagger with --stagger)
   - reduced motion: the system setting, or the user's own switch (tinyarcade_motion = "reduced")
   - header gets .is-scrolled once the page scrolls
   - .card tilt + pointer light on fine pointers
   - [data-count] numbers count up when they come into view
   - TAMotion.toast({ icon, title, text, timeout }) — accessible toasts
   - global game search overlay: .search-trigger buttons, "/" or Ctrl/Cmd+K
   - ambient animation pauses while the tab is hidden */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var MOTION_KEY = 'tinyarcade_motion';
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var fine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };

  function userReduced() { try { return localStorage.getItem(MOTION_KEY) === 'reduced'; } catch (e) { return false; } }
  function reduced() { return mq.matches || userReduced(); }
  function paintMotion() {
    root.classList.toggle('reduce-motion', reduced());
    var btns = doc.querySelectorAll('[data-motion-toggle]');
    for (var i = 0; i < btns.length; i++) {
      var off = userReduced();
      btns[i].setAttribute('aria-pressed', off ? 'true' : 'false');
      btns[i].textContent = off ? 'Animations: off' : 'Animations: on';
    }
  }
  function setReduced(on) {
    try { if (on) localStorage.setItem(MOTION_KEY, 'reduced'); else localStorage.removeItem(MOTION_KEY); } catch (e) {}
    paintMotion();
  }

  // Script base, so links work from /, /games/ and /extra/ alike.
  var me = doc.currentScript && doc.currentScript.src;
  var BASE = me ? new URL('..', me).href : new URL('./', location.href).href;
  function abs(p) { return new URL(p, BASE).href; }

  /* ---------- Reveal on scroll ---------- */
  function initReveal() {
    var els = doc.querySelectorAll('[data-reveal]');
    if (!els.length) return;
    if (!('IntersectionObserver' in window) || reduced()) {
      for (var i = 0; i < els.length; i++) els[i].classList.add('is-in');
      root.classList.add('js-motion');
      return;
    }
    // Anything already on screen is shown at once (no flash), the rest waits.
    var vh = window.innerHeight || 800;
    for (var j = 0; j < els.length; j++) {
      var r = els[j].getBoundingClientRect();
      if (r.top < vh * 0.92 && r.bottom > 0) els[j].classList.add('is-in');
    }
    root.classList.add('js-motion');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    for (var k = 0; k < els.length; k++) if (!els[k].classList.contains('is-in')) io.observe(els[k]);
    TAMotion.observeReveal = function (el) { if (el.classList.contains('is-in')) return; io.observe(el); };
  }

  /* ---------- Header state ---------- */
  function initHeader() {
    var nav = doc.querySelector('header.nav');
    if (!nav) return;
    var ticking = false;
    var paint = function () { ticking = false; nav.classList.toggle('is-scrolled', (window.scrollY || 0) > 8); };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
    paint();
    // Close the mobile menu with Escape.
    doc.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var links = doc.getElementById('navLinks'), btn = doc.getElementById('menuBtn');
      if (links && links.classList.contains('open')) {
        links.classList.remove('open');
        if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
      }
    });
  }

  /* ---------- Card tilt + pointer light ---------- */
  function initTilt() {
    var active = null, raf = 0, px = 0, py = 0;
    function apply() {
      raf = 0;
      if (!active) return;
      var r = active.getBoundingClientRect();
      var x = (px - r.left) / r.width, y = (py - r.top) / r.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      var max = active.classList.contains('card-flagship') || active.hasAttribute('data-tilt-strong') ? 7 : 5;
      active.style.setProperty('--ry', ((x - 0.5) * max * 2).toFixed(2) + 'deg');
      active.style.setProperty('--rx', ((0.5 - y) * max * 2).toFixed(2) + 'deg');
      active.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      active.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    }
    function reset(card) {
      card.classList.remove('is-tilting');
      card.style.removeProperty('--rx'); card.style.removeProperty('--ry');
    }
    doc.addEventListener('pointermove', function (e) {
      if (!fine.matches || reduced() || e.pointerType === 'touch') return;
      var card = e.target.closest ? e.target.closest('.card, [data-tilt]') : null;
      if (card !== active) {
        if (active) reset(active);
        active = card;
        if (active) active.classList.add('is-tilting');
      }
      if (!active) return;
      px = e.clientX; py = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    doc.addEventListener('pointerleave', function () { if (active) { reset(active); active = null; } }, true);
    window.addEventListener('blur', function () { if (active) { reset(active); active = null; } });
    // Touch: a short pressed state instead of hover.
    doc.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      var card = e.target.closest ? e.target.closest('.card') : null;
      if (!card) return;
      card.classList.add('is-pressed');
      setTimeout(function () { card.classList.remove('is-pressed'); }, 220);
    }, { passive: true });
  }

  /* ---------- Count-up numbers ---------- */
  function fmt(n, dec) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: dec, minimumFractionDigits: dec }); }
  function countTo(el, to, dur) {
    var dec = +(el.getAttribute('data-decimals') || 0);
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduced() || !isFinite(to)) { el.textContent = (isFinite(to) ? fmt(to, dec) : to) + suffix; return; }
    var from = 0, t0 = 0;
    dur = dur || 900;
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e, dec) + suffix;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function initCounts(scope) {
    var els = (scope || doc).querySelectorAll('[data-count]');
    if (!els.length) return;
    var run = function (el) {
      if (el.__counted) return; el.__counted = true;
      countTo(el, parseFloat(el.getAttribute('data-count')));
    };
    if (!('IntersectionObserver' in window)) { for (var i = 0; i < els.length; i++) run(els[i]); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.3 });
    for (var j = 0; j < els.length; j++) io.observe(els[j]);
  }

  /* ---------- Toasts ---------- */
  var region = null;
  function ensureRegion() {
    if (region) return region;
    region = doc.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    doc.body.appendChild(region);
    return region;
  }
  function closeToast(t) {
    if (!t || t.__closing) return; t.__closing = true;
    if (reduced()) { t.remove(); return; }
    t.classList.add('out');
    setTimeout(function () { t.remove(); }, 190);
  }
  function toast(opts) {
    opts = opts || {};
    var t = doc.createElement('div');
    t.className = 'toast';
    var icon = doc.createElement('span'); icon.className = 't-icon'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = opts.icon || '★';
    var body = doc.createElement('div'); body.className = 't-body';
    if (opts.title) { var s = doc.createElement('strong'); s.textContent = opts.title; body.appendChild(s); }
    if (opts.text) body.appendChild(doc.createTextNode(opts.text));
    var x = doc.createElement('button'); x.type = 'button'; x.className = 't-close'; x.setAttribute('aria-label', 'Dismiss'); x.textContent = '×';
    x.addEventListener('click', function () { closeToast(t); });
    t.appendChild(icon); t.appendChild(body); t.appendChild(x);
    ensureRegion().appendChild(t);
    var ms = opts.timeout === 0 ? 0 : (opts.timeout || 5200);
    if (ms) setTimeout(function () { closeToast(t); }, ms);
    return t;
  }
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && region && region.lastElementChild && !doc.querySelector('.ta-modal:not([hidden])')) closeToast(region.lastElementChild);
  });

  /* ---------- Global search overlay ---------- */
  var modal = null, lastFocus = null;
  function catLabel(id) {
    var c = (window.TA_CATEGORIES || []).filter(function (x) { return x.id === id; })[0];
    return c ? c.label : id;
  }
  function buildModal() {
    if (modal) return modal;
    modal = doc.createElement('div');
    modal.className = 'ta-modal';
    modal.hidden = true;
    modal.innerHTML =
      '<div class="ta-sheet" role="dialog" aria-modal="true" aria-label="Search games">' +
      '<div class="gs-input"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>' +
      '<input type="search" placeholder="Search 115 games…" aria-label="Search games" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="gsList" aria-autocomplete="list"><kbd>Esc</kbd></div>' +
      '<ul class="gs-list" id="gsList" role="listbox" aria-label="Games"></ul><p class="gs-empty" hidden>No game matches that. Try "puzzle" or "rhythm".</p></div>';
    doc.body.appendChild(modal);
    var input = modal.querySelector('input'), list = modal.querySelector('.gs-list'), empty = modal.querySelector('.gs-empty');
    var sel = 0;
    function render() {
      var q = input.value.trim().toLowerCase();
      var games = (window.TA_GAMES || []).filter(function (g) {
        if (!q) return true;
        var hay = (g.title + ' ' + g.desc + ' ' + g.cats.map(catLabel).join(' ')).toLowerCase();
        return q.split(/\s+/).every(function (w) { return hay.indexOf(w) > -1; });
      });
      list.innerHTML = '';
      games.forEach(function (g, i) {
        var li = doc.createElement('li');
        var a = doc.createElement('a');
        a.href = abs(g.url); a.id = 'gs-' + g.slug; a.setAttribute('role', 'option');
        a.setAttribute('aria-selected', i === sel ? 'true' : 'false');
        var th = doc.createElement('span'); th.className = 'gs-thumb';
        var img = doc.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.width = 56; img.height = 32;
        img.src = abs('img/thumb/' + g.slug + '.jpg'); th.appendChild(img);
        var nm = doc.createElement('span'); nm.className = 'gs-name'; nm.textContent = g.title;
        var ct = doc.createElement('span'); ct.className = 'gs-cat'; ct.textContent = catLabel(g.cats[0]);
        a.appendChild(th); a.appendChild(nm); a.appendChild(ct); li.appendChild(a); list.appendChild(li);
      });
      empty.hidden = games.length > 0;
      var cur = list.querySelector('[aria-selected="true"]');
      input.setAttribute('aria-activedescendant', cur ? cur.id : '');
    }
    input.addEventListener('input', function () { sel = 0; render(); });
    input.addEventListener('keydown', function (e) {
      var n = list.children.length;
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(n - 1, sel + 1); render(); scrollSel(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render(); scrollSel(); }
      else if (e.key === 'Enter') { var a = list.querySelector('[aria-selected="true"]'); if (a) { e.preventDefault(); location.href = a.href; } }
    });
    function scrollSel() { var a = list.querySelector('[aria-selected="true"]'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); }
    modal.addEventListener('mousedown', function (e) { if (e.target === modal) closeSearch(); });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeSearch(); return; }
      if (e.key === 'Tab') { // keep focus inside the dialog
        var f = modal.querySelectorAll('input, a[href]');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    modal.__render = render;
    return modal;
  }
  function openSearch(q) {
    var m = buildModal();
    lastFocus = doc.activeElement;
    m.hidden = false; m.classList.remove('closing');
    var input = m.querySelector('input');
    input.value = q || '';
    m.__render();
    root.style.overflow = 'hidden';
    setTimeout(function () { input.focus(); }, 0);
  }
  function closeSearch() {
    if (!modal || modal.hidden) return;
    var done = function () { modal.hidden = true; modal.classList.remove('closing'); root.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); };
    if (reduced()) return done();
    modal.classList.add('closing');
    setTimeout(done, 160);
  }
  function initSearch() {
    doc.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.search-trigger, [data-open-search]') : null;
      if (t) { e.preventDefault(); openSearch(); }
    });
    doc.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      var typing = /INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable);
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openSearch(); return; }
      // "/" opens search, but never while a game page is focused on play.
      if (e.key === '/' && !typing && !doc.querySelector('.stage') ) { e.preventDefault(); openSearch(); }
    });
  }

  /* ---------- Ambient pause + motion switch ---------- */
  function initAmbient() {
    doc.addEventListener('visibilitychange', function () { root.classList.toggle('motion-paused', doc.hidden); });
    doc.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-motion-toggle]') : null;
      if (b) setReduced(!userReduced());
    });
    if (mq.addEventListener) mq.addEventListener('change', paintMotion);
  }

  var TAMotion = window.TAMotion = {
    reduced: reduced, setReduced: setReduced, toast: toast, countTo: countTo, initCounts: initCounts,
    openSearch: openSearch, closeSearch: closeSearch, base: BASE, observeReveal: function (el) { el.classList.add('is-in'); }
  };

  function start() {
    paintMotion();
    initHeader();
    initReveal();
    initTilt();
    initCounts();
    initSearch();
    initAmbient();
    doc.dispatchEvent(new CustomEvent('ta-motion-ready'));
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
