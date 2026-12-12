/* Tiny Arcade service worker.
 * - Precaches the core shell on install.
 * - HTML pages: network first (4 s timeout), then cache, then /offline.html.
 * - Other same-origin files: stale-while-revalidate.
 * - Cross-origin requests (ads, analytics, fonts) are never touched.
 * Bump VERSION when the shell list changes.
 */
'use strict';

const VERSION = '20261212-3';
const SHELL = 'ta-shell-' + VERSION;
const RUNTIME = 'ta-runtime-v1'; // pages/assets saved on visit; survives version bumps
const KEEP = [SHELL, RUNTIME];
const NAV_TIMEOUT = 4000;

const SHELL_URLS = [
  '/',
  '/index.html',
  '/styles.css',
  '/js/arcade.js',
  '/js/kit.js',
  '/js/pwa.js',
  '/js/motion.js',
  '/js/games-data.js',
  '/js/achievements.js',
  '/css/home.css',
  '/css/game.css',
  '/css/dash.css',
  '/fonts/sora.woff2',
  '/fonts/inter.woff2',
  '/extra/style.css',
  '/extra/app.js',
  '/offline.html',
  '/favicon.png',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/manifest.webmanifest'
];

const ASSET_RE = /\.(?:js|css|png|jpe?g|gif|webp|avif|svg|ico|webmanifest|json|woff2?|ttf|otf|mp3|ogg|wav|m4a)$/i;

// A redirected response can't answer a navigation; rebuild it without the flag.
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

function cacheable(res) {
  return !!res && res.ok && res.type === 'basic';
}

// Add URLs one by one so a single missing file doesn't fail everything.
async function cacheUrls(cacheName, urls) {
  const cache = await caches.open(cacheName);
  const done = [], failed = [];
  await Promise.all(urls.map(async (u) => {
    try {
      const url = new URL(u, self.location.href);
      if (url.origin !== self.location.origin) { failed.push(u); return; }
      const res = await fetch(new Request(url.href, { cache: 'reload', credentials: 'same-origin' }));
      if (!cacheable(res)) { failed.push(u); return; }
      await cache.put(url.href, await clean(res));
      done.push(u);
    } catch (e) {
      failed.push(u);
    }
  }));
  return { done, failed };
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await cacheUrls(SHELL, SHELL_URLS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('ta-') && !KEEP.includes(n)).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

// Look in every cache: exact URL first, then ignoring ?query (styles.css?v=...).
async function fromCache(request) {
  const exact = await caches.match(request);
  if (exact) return exact;
  return caches.match(request, { ignoreSearch: true });
}

// Keep one copy per path in the runtime cache: drop older ?v= versions.
async function putRuntime(request, res) {
  try {
    const cache = await caches.open(RUNTIME);
    const url = new URL(request.url);
    if (url.search) {
      const old = await cache.keys(request, { ignoreSearch: true });
      await Promise.all(old.filter((r) => r.url !== url.href).map((r) => cache.delete(r)));
    }
    await cache.put(request, res);
  } catch (e) { /* quota or opaque: ignore */ }
}

async function handleNavigation(event) {
  const request = event.request;
  const network = fetch(request).then(async (res) => {
    if (cacheable(res)) {
      const copy = res.clone();
      event.waitUntil(putRuntime(request, copy));
    }
    return res;
  });
  network.catch(() => {}); // avoid unhandled rejection when the timer wins
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve('timeout'), NAV_TIMEOUT); });
  try {
    const first = await Promise.race([network, timeout]);
    if (first !== 'timeout') { clearTimeout(timer); return first; }
    // Slow network: use the cached copy if we have one, else keep waiting.
    const cached = await fromCache(request);
    if (cached) return clean(cached);
    return await network;
  } catch (e) {
    clearTimeout(timer);
    const cached = await fromCache(request);
    if (cached) return clean(cached);
    const offline = await caches.match('/offline.html', { ignoreSearch: true });
    return offline || new Response('<!doctype html><meta charset="utf-8"><title>Offline</title><p>You are offline.</p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function handleAsset(event) {
  const request = event.request;
  // A new ?v= the cache has never seen means the site was updated: fetch it
  // first so a fresh page never runs with old CSS/JS, and only fall back to
  // an older copy of the same file when offline.
  const exact = await caches.match(request);
  if (!exact && new URL(request.url).search) {
    try {
      const res = await fetch(request);
      if (cacheable(res)) event.waitUntil(putRuntime(request, res.clone()));
      return res;
    } catch (e) {
      const older = await caches.match(request, { ignoreSearch: true });
      if (older) return older;
      throw e;
    }
  }
  const cached = exact || await fromCache(request);
  const network = fetch(request).then((res) => {
    if (cacheable(res)) {
      const copy = res.clone();
      return putRuntime(request, copy).then(() => res);
    }
    return res;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {})); // refresh in the background
    return cached;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // ads, analytics: untouched
  if (request.headers.has('range')) return;        // media byte ranges: let the browser handle
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  if (url.pathname === '/sw.js') return;

  const isPage = request.mode === 'navigate' ||
    (request.destination === 'document') ||
    /\.html?$/i.test(url.pathname) || url.pathname.endsWith('/');
  if (isPage && (request.headers.get('accept') || 'text/html').includes('text/html')) {
    event.respondWith(handleNavigation(event));
    return;
  }
  if (ASSET_RE.test(url.pathname)) {
    event.respondWith(handleAsset(event));
  }
});

// Page -> worker: { type: 'precache', urls: [...] } caches those URLs
// ("cache all games"). Replies on the MessageChannel port if one was sent,
// else to the sending client, with { type: 'precache-done', done, failed }.
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'skip-waiting') { self.skipWaiting(); return; }
  if (data.type !== 'precache' || !Array.isArray(data.urls)) return;
  const urls = data.urls.filter((u) => typeof u === 'string').slice(0, 300);
  event.waitUntil((async () => {
    const result = await cacheUrls(RUNTIME, urls);
    const msg = { type: 'precache-done', id: data.id, done: result.done, failed: result.failed };
    try {
      if (event.ports && event.ports[0]) event.ports[0].postMessage(msg);
      else if (event.source && event.source.postMessage) event.source.postMessage(msg);
    } catch (e) { /* page gone */ }
  })());
});
