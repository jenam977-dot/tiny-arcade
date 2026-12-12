/* Tiny Arcade — install + offline helper. Shows no UI of its own.
 *
 * window.TAPWA:
 *   canInstall()        true once the browser offered an install prompt
 *   promptInstall()     Promise<'accepted'|'dismissed'|'unavailable'>
 *   isInstalled()       running as an installed app (standalone)
 *   isIOS()             iPhone/iPad (no prompt: show "Share -> Add to Home Screen")
 *   cacheAllGames(urls) Promise<{done:[], failed:[]}|null> asks the worker to save pages
 *   supported()         service workers available and allowed here
 * Events on document: 'ta-installable', 'ta-installed'.
 */
(function () {
  'use strict';
  var deferred = null;
  var installedNow = false;

  function safe(fn, fallback) {
    try { return fn(); } catch (e) { return fallback; }
  }

  function fire(name, detail) {
    safe(function () {
      var ev;
      if (typeof CustomEvent === 'function') ev = new CustomEvent(name, { detail: detail || null });
      else { ev = document.createEvent('CustomEvent'); ev.initCustomEvent(name, false, false, detail || null); }
      document.dispatchEvent(ev);
    });
  }

  function supported() {
    return safe(function () {
      if (!('serviceWorker' in navigator)) return false;
      var p = location.protocol, h = location.hostname;
      if (p === 'https:') return true;
      if (p === 'http:') return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
      return false; // file: and anything else
    }, false);
  }

  function isInstalled() {
    return safe(function () {
      if (installedNow) return true;
      if (window.navigator.standalone === true) return true;
      return !!(window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches));
    }, false);
  }

  function isIOS() {
    return safe(function () {
      var ua = navigator.userAgent || '';
      if (/iPad|iPhone|iPod/.test(ua)) return true;
      return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; // iPadOS
    }, false);
  }

  function canInstall() { return !!deferred && !isInstalled(); }

  function promptInstall() {
    return new Promise(function (resolve) {
      try {
        if (!deferred) { resolve('unavailable'); return; }
        var ev = deferred;
        deferred = null; // a prompt can only be used once
        ev.prompt();
        Promise.resolve(ev.userChoice).then(function (choice) {
          resolve(choice && choice.outcome === 'accepted' ? 'accepted' : 'dismissed');
        }, function () { resolve('dismissed'); });
      } catch (e) { resolve('unavailable'); }
    });
  }

  function workerReady(ms) {
    return new Promise(function (resolve) {
      try {
        if (!supported()) { resolve(null); return; }
        var t = setTimeout(function () { resolve(null); }, ms || 8000);
        navigator.serviceWorker.ready.then(function (reg) {
          clearTimeout(t);
          resolve(reg && (reg.active || navigator.serviceWorker.controller) || null);
        }, function () { clearTimeout(t); resolve(null); });
      } catch (e) { resolve(null); }
    });
  }

  var seq = 0;
  function cacheAllGames(list) {
    return new Promise(function (resolve) {
      try {
        var urls = [];
        (Array.isArray(list) ? list : []).forEach(function (u) {
          safe(function () {
            var url = new URL(String(u), location.href);
            if (url.origin === location.origin) urls.push(url.pathname + url.search);
          });
        });
        if (!urls.length) { resolve({ done: [], failed: [] }); return; }
        workerReady(8000).then(function (worker) {
          try {
            if (!worker) { resolve(null); return; }
            var id = 'p' + (++seq) + '-' + Date.now();
            var finished = false;
            var timer = setTimeout(function () { if (!finished) { finished = true; resolve(null); } }, 120000);
            var done = function (data) {
              if (finished) return;
              finished = true;
              clearTimeout(timer);
              resolve({ done: data.done || [], failed: data.failed || [] });
            };
            if (typeof MessageChannel === 'function') {
              var ch = new MessageChannel();
              ch.port1.onmessage = function (e) {
                safe(function () { ch.port1.close(); });
                done(e.data || {});
              };
              worker.postMessage({ type: 'precache', id: id, urls: urls }, [ch.port2]);
            } else {
              var onMsg = function (e) {
                if (e.data && e.data.type === 'precache-done' && e.data.id === id) {
                  navigator.serviceWorker.removeEventListener('message', onMsg);
                  done(e.data);
                }
              };
              navigator.serviceWorker.addEventListener('message', onMsg);
              worker.postMessage({ type: 'precache', id: id, urls: urls });
            }
          } catch (e) { resolve(null); }
        });
      } catch (e) { resolve(null); }
    });
  }

  safe(function () {
    window.addEventListener('beforeinstallprompt', function (e) {
      try { e.preventDefault(); } catch (x) { /* ignore */ }
      deferred = e;
      fire('ta-installable');
    });
    window.addEventListener('appinstalled', function () {
      deferred = null;
      installedNow = true;
      fire('ta-installed');
    });
  });

  function register() {
    safe(function () {
      if (!supported()) return;
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () { /* ignore */ });
    });
  }
  safe(function () {
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register);
  });

  window.TAPWA = {
    canInstall: canInstall,
    promptInstall: promptInstall,
    isInstalled: isInstalled,
    isIOS: isIOS,
    cacheAllGames: cacheAllGames,
    supported: supported
  };
})();
