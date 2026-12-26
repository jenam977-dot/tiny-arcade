#!/usr/bin/env node
/*
 * Tiny Arcade — one shared page shell (header, footer, ambient backdrop and
 * the shared scripts) written into every page, so no page drifts.
 *
 *   node tools/apply-shell.js           # write changes
 *   node tools/apply-shell.js --check   # report only, exit 1 if anything would change
 *
 * Pages: root *.html, games/*.html, extra/*.html. Skipped on purpose:
 * privacy.html (kept exactly as it is), google*.html, offline.html.
 *
 * In each page it replaces:
 *   <header class="nav"> … </header>   with the shared header
 *   <footer class="site"> … </footer>  with the shared footer
 * and makes sure, once each:
 *   <div class="ambient" …> right after <body …>
 *   <script src="…js/games-data.js" defer> and <script src="…js/motion.js" defer>
 *   just before </body>.
 * Safe to run again.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const CHECK = process.argv.includes('--check');
const V = '20261212-6';
const SKIP = new Set(['privacy.html', 'offline.html']);

if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('Run from the repo root.'); process.exit(1); }

function pages() {
  const out = [];
  for (const dir of ['', 'games', 'extra']) {
    const d = path.join(ROOT, dir);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).sort()) {
      if (!f.endsWith('.html') || f.startsWith('google')) continue;
      if (!dir && SKIP.has(f)) continue;
      out.push(path.join(dir, f));
    }
  }
  return out;
}

const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>';
const MARK = '<span class="brand-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7.5v9l8-4.5Z" fill="#fff"/></svg></span>';

function current(rel) {
  const f = rel.replace(/\\/g, '/');
  if (f === 'index.html') return 'home';
  if (f === 'me.html') return 'me';
  if (f === 'stats.html') return 'stats';
  if (f.startsWith('games/') || f.startsWith('extra/')) return 'explore';
  return '';
}

function header(P, cur) {
  const link = (key, href, label) => `<a href="${P}${href}"${cur === key ? ' aria-current="page"' : ''}>${label}</a>`;
  return [
    '<header class="nav">',
    '<div class="nav-inner">',
    `<a class="brand" href="${P}index.html">${MARK}Tiny <em>Arcade</em></a>`,
    '<nav class="nav-links" id="navLinks" aria-label="Main">',
    link('home', 'index.html', 'Home'),
    link('explore', 'index.html#explore', 'Explore Games'),
    link('challenge', 'index.html#challenge', 'Daily Challenge'),
    link('me', 'me.html', 'Your Arcade'),
    link('stats', 'stats.html', 'Statistics'),
    '</nav>',
    '<div class="nav-actions">',
    `<button class="search-trigger" type="button" aria-label="Search games" aria-haspopup="dialog">${ICON_SEARCH}<span class="st-label">Search games</span><kbd>/</kbd></button>`,
    '<button class="icon-btn" id="themeBtn" type="button" aria-label="Switch to light theme">',
    '<svg class="theme-icon-moon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5Z"/></svg>',
    '<svg class="theme-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5 5l1.6 1.6M17.4 17.4 19 19M19 5l-1.6 1.6M6.6 17.4 5 19"/></svg>',
    '</button>',
    '<button class="icon-btn menu-btn" id="menuBtn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="navLinks">',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    '</button>',
    '</div>',
    '</div>',
    '</header>'
  ].join('\n');
}

function footer(P) {
  const li = (href, label) => `<li><a href="${P}${href}">${label}</a></li>`;
  return [
    '<footer class="site">',
    '<div class="footer-grid">',
    '<div class="footer-brand">',
    `<a class="brand" href="${P}index.html">${MARK}Tiny <em>Arcade</em></a>`,
    '<p>105 original mini games that play in your browser. No downloads, no sign-up, free to play.</p>',
    '<div class="share-row"><span style="color:var(--muted);font-size:.85rem;font-weight:600">Share:</span><a data-share="whatsapp" href="#" target="_blank" rel="noopener">WhatsApp</a><a data-share="telegram" href="#" target="_blank" rel="noopener">Telegram</a><a data-share="facebook" href="#" target="_blank" rel="noopener">Facebook</a></div>',
    '</div>',
    '<div class="footer-col">',
    '<h4>Games</h4>',
    '<ul>',
    li('games/nova-rush.html', 'Nova Rush'),
    li('games/fruit-slice.html', 'Fruit Slice'),
    li('games/snake.html', 'Snake'),
    li('games/beat-lanes.html', 'Beat Lanes'),
    li('extra/stack.html', 'Stack Snap'),
    li('index.html#explore', 'All 105 games'),
    '</ul>',
    '</div>',
    '<div class="footer-col">',
    '<h4>Play</h4>',
    '<ul>',
    li('index.html#challenge', 'Daily Challenge'),
    li('me.html', 'Your Arcade'),
    li('stats.html', 'Statistics'),
    li('extra/index.html', 'More games'),
    '</ul>',
    '</div>',
    '<div class="footer-col">',
    '<h4>Site</h4>',
    '<ul>',
    li('about.html', 'About'),
    li('contact.html', 'Contact'),
    li('privacy.html', 'Privacy Policy'),
    li('terms.html', 'Terms'),
    '</ul>',
    '</div>',
    '</div>',
    '<div class="footer-bottom">',
    '<span>© 2026 Tiny Arcade. All games are original and free to play.</span>',
    '<button class="motion-toggle" type="button" data-motion-toggle aria-pressed="false">Motion: full</button>',
    '</div>',
    '<span class="footer-signature" aria-hidden="true">TINY ARCADE</span>',
    '</footer>'
  ].join('\n');
}

const AMBIENT = '<div class="ambient" aria-hidden="true"><div class="grid-lines"></div><div class="noise"></div></div>';

function apply(rel) {
  const file = path.join(ROOT, rel);
  const P = rel.includes(path.sep) || rel.includes('/') ? '../' : '';
  let s = fs.readFileSync(file, 'utf8');
  const before = s;
  s = s.replace(/<header class="nav">[\s\S]*?<\/header>/, header(P, current(rel)));
  s = s.replace(/<footer class="site">[\s\S]*?<\/footer>/, footer(P));
  if (!s.includes('class="ambient"')) s = s.replace(/(<body[^>]*>)/, `$1\n${AMBIENT}`);
  s = s.replace(/<script src="[^"]*js\/games-data\.js[^"]*" defer><\/script>\n?/g, '');
  s = s.replace(/<script src="[^"]*js\/motion\.js[^"]*" defer><\/script>\n?/g, '');
  s = s.replace(/<script src="(\.\.\/)?js\/achievements\.js[^"]*" defer><\/script>\n?(?=<\/body>)/g, '');
  s = s.replace(/<\/body>/, `<script src="${P}js/games-data.js?v=${V}" defer></script>\n<script src="${P}js/motion.js?v=${V}" defer></script>\n${s.includes('js/achievements.js') ? '' : `<script src="${P}js/achievements.js?v=${V}" defer></script>\n`}</body>`);
  if (s !== before) {
    if (!CHECK) fs.writeFileSync(file, s);
    return true;
  }
  return false;
}

let changed = 0;
for (const rel of pages()) if (apply(rel)) { changed++; console.log((CHECK ? 'would change ' : 'updated ') + rel); }
console.log(changed ? `${changed} page(s) ${CHECK ? 'need' : 'got'} the shared shell.` : 'All pages already have the shared shell.');
if (CHECK && changed) process.exit(1);
