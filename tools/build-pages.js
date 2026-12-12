#!/usr/bin/env node
/* Authoring helper for the newer games (the site itself has no build step).
   Reads tools/new-games.js and writes:
     - games/<slug>.html for each game (same shell as the original games)
     - the "New games" section of index.html (between the new-games markers)
     - the sitemap entries for those pages
   Run from the repo root:  node tools/build-pages.js
   Commit the generated files: GitHub Pages serves them as plain HTML. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
// --only <slug>: write just games/<slug>.html from tools/entries/<slug>.js, and
// leave index.html and sitemap.xml alone (for working on one game at a time).
const onlyAt = process.argv.indexOf('--only');
const ONLY = onlyAt > -1 ? process.argv[onlyAt + 1] : null;
let games = require('./new-games.js');
if (ONLY && !games.some(x => x.slug === ONLY)) games = games.concat([require('./entries/' + ONLY + '.js')]);
const SITE = 'https://arcade.manasonroads.cv';
const today = new Date().toISOString().slice(0, 10);
// Cache version for the shared files (styles.css, arcade.js, kit.js). Bump it
// whenever one of them changes; each game's own script uses its entry's v.
const SHARED_V = '20261212-5';
const TOTAL = 14 + games.length;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8Z"/></svg>';

function page(g, others) {
  const title = `${g.title} — Play Free Online | Tiny Arcade`;
  const meta = esc(g.meta || g.desc);
  const stats = (g.stats || []).map(s => `<span class="stat">${esc(s.label)}<b id="${s.id}">${esc(s.init == null ? 0 : s.init)}</b></span>`).join('\n');
  const modes = g.modes ? '\n<div class="chips mode-row" id="modeRow" role="group" aria-label="Game mode"></div>\n<p class="mode-hint" id="modeHint"></p>' : '';
  const how = g.how.map(li => `<li>${li}</li>`).join('\n');
  const more = others.slice(0, 3).map(o => `<a href="${o.slug}.html">${esc(o.title)}</a>`).join(', ');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${meta}">
<link rel="canonical" href="${SITE}/games/${g.slug}.html">
<link rel="icon" type="image/png" href="../favicon.png">
<link rel="apple-touch-icon" href="../apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tiny Arcade">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${meta}">
<meta property="og:url" content="${SITE}/games/${g.slug}.html">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${meta}">
<meta name="twitter:image" content="${SITE}/og-image.png">
<script>(function(){try{var t=localStorage.getItem('tinyarcade_theme');if(t)document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
<link rel="stylesheet" href="../styles.css?v=${SHARED_V}">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3175371468463396"
       crossorigin="anonymous"></script>
</head>
<body>
<a class="skip-link" href="#main">Skip to game</a>
<header class="nav">
<div class="nav-inner">
<a class="brand" href="../index.html"><span class="brand-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7.5v9l8-4.5Z" fill="#fff"/></svg></span>Tiny <em>Arcade</em></a>
<nav class="nav-links" id="navLinks" aria-label="Main">
<a href="../index.html">Home</a>
<a href="../index.html#games">All Games</a>
<a href="../about.html">About</a>
<a href="../contact.html">Contact</a>
</nav>
<div class="nav-actions">
<button class="icon-btn" id="themeBtn" type="button" aria-label="Switch to light theme">
<svg class="theme-icon-moon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5Z"/></svg>
<svg class="theme-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5 5l1.6 1.6M17.4 17.4 19 19M19 5l-1.6 1.6M6.6 17.4 5 19"/></svg>
</button>
<button class="icon-btn menu-btn" id="menuBtn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="navLinks">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
</button>
</div>
</div>
</header>
<main id="main" class="wrap game-page" data-game="${g.slug}">
<div class="game-head">
<a class="back-link" href="../index.html">← Arcade</a>
<div class="game-title"><h1>${esc(g.title)}</h1><span class="tag ${g.tagClass || ''}">${esc(g.tag)}</span></div>
<div class="game-actions">
<button class="fav-btn" type="button" data-fav="${g.slug}" aria-pressed="false" aria-label="Add to favourites">${STAR}</button>
<button class="hud-btn" type="button" data-fullscreen aria-label="Fullscreen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/></svg><span class="fs-label">Fullscreen</span></button>
</div>
</div>
<div class="hud">
<span class="stat">Score<b id="score">0</b></span>
<span class="stat">Best<b id="best">0</b></span>
${stats}
<span class="spacer"></span>
<button class="hud-btn" id="muteBtn" type="button" aria-pressed="false">🔊 Sound on</button>
<button class="hud-btn" id="pauseBtn" type="button"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>Pause</button>
</div>
<div class="stage kit-stage ${g.stage || 'narrow'}" id="stage" tabindex="0" aria-label="${esc(g.title)} game area">
<button class="fs-exit" type="button" data-fs-exit aria-label="Exit fullscreen">✕ Exit</button>
<canvas id="game"></canvas>
<div class="overlay" id="overlay">
<div class="overlay-card">
<h2>${esc(g.title)}</h2>
<p>${g.intro}</p>${modes}
<button class="btn btn-primary btn-lg" id="startBtn" type="button">▶ Start Game</button>
<p class="keys-hint">${g.hint}</p>
</div>
</div>
<div class="overlay hidden" id="pauseOverlay">
<div class="overlay-card">
<h2>Paused</h2>
<p>Take a breath. Ready when you are.</p>
<div class="overlay-actions">
<button class="btn btn-primary" id="resumeBtn" type="button">Resume</button>
<button class="btn btn-ghost" id="pauseRestartBtn" type="button">Restart</button>
</div>
</div>
</div>
<div class="overlay hidden" id="gameover">
<div class="overlay-card">
<h2 id="overTitle">Game Over</h2>
<p id="overMsg"></p>
<div class="ov-stats"><span>Score<b id="finalScore">0</b></span><span>Your Best<b id="finalBest">0</b></span></div>
<div class="ov-stats ov-extra" id="overStats"></div>
<div class="overlay-actions">
<button class="btn btn-primary" id="restartBtn" type="button">↻ Play Again</button>
<a class="btn btn-ghost" href="../index.html#new-games">More Games</a>
</div>
</div>
</div>
</div>
${g.controls || ''}
<details class="panel" open>
<summary>How to play</summary>
<div class="panel-body">
<p>${g.howIntro}</p>
<ul>
${how}
<li>Press <kbd>P</kbd> or <kbd>Esc</kbd> to pause. Your best score is saved on this device only.</li>
</ul>
</div>
</details>
<section class="panel" aria-label="More games on Tiny Arcade">
<div class="panel-body" style="padding-top:16px">
<p>${esc(g.title)} is one of ${TOTAL} free games on Tiny Arcade. Try ${more}, or go back to the <a href="../index.html#games">full arcade</a>.</p>
</div>
</section>
</main>
<footer class="site">
<div class="footer-grid">
<div class="footer-brand">
<a class="brand" href="../index.html"><span class="brand-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7.5v9l8-4.5Z" fill="#fff"/></svg></span>Tiny <em>Arcade</em></a>
<p>Free mini games in your browser. No downloads, no sign-up — just play.</p>
<div class="share-row"><span style="color:var(--muted);font-size:.85rem;font-weight:600">Share:</span><a data-share="whatsapp" href="#" target="_blank" rel="noopener">WhatsApp</a><a data-share="telegram" href="#" target="_blank" rel="noopener">Telegram</a><a data-share="facebook" href="#" target="_blank" rel="noopener">Facebook</a></div>
</div>
<div class="footer-col">
<h4>New games</h4>
<ul>
${games.slice(0, 5).map(o => `<li><a href="${o.slug}.html">${esc(o.title)}</a></li>`).join('\n')}
</ul>
</div>
<div class="footer-col">
<h4>Site</h4>
<ul>
<li><a href="../about.html">About</a></li>
<li><a href="../privacy.html">Privacy Policy</a></li>
<li><a href="../terms.html">Terms</a></li>
<li><a href="../contact.html">Contact</a></li>
</ul>
</div>
</div>
<div class="footer-bottom">
<span>© 2026 Tiny Arcade. All games are original and free to play.</span>
<span>Made for players, in the browser.</span>
</div>
</footer>
<script src="../js/arcade.js?v=${SHARED_V}"></script>
<script src="../js/kit.js?v=${SHARED_V}"></script>
<script src="../js/${g.slug}.js?v=${g.v}"></script>
</body>
</html>
`;
}

function card(g) {
  const href = `games/${g.slug}.html`;
  return `<article class="card${g.flagship ? ' card-flagship' : ''}" data-slug="${g.slug}" data-category="${g.category}" data-title="${esc(g.title)}" data-desc="${esc(g.desc)}">
<div class="card-art">
<svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(g.title)} artwork">
${g.art.trim()}
</svg>
<a class="art-link" href="${href}" aria-label="Play ${esc(g.title)}"></a>
<button class="fav-btn" type="button" data-fav="${g.slug}" aria-pressed="false" aria-label="Add to favourites">${STAR}</button>
${g.flagship ? '<span class="flag-badge">★ Featured</span>\n' : ''}</div>
<div class="card-body">
<h3><a href="${href}">${esc(g.title)}</a></h3>
<p>${esc(g.desc)}</p>
<div class="card-foot"><span class="tag ${g.tagClass || ''}">${esc(g.tag)}</span><a class="btn btn-primary btn-sm" href="${href}">Play Now</a></div>
</div>
</article>`;
}

/* pages */
games.forEach((g, i) => {
  if (ONLY && g.slug !== ONLY) return;
  const others = games.slice(i + 1).concat(games.slice(0, i));
  fs.writeFileSync(path.join(ROOT, 'games', g.slug + '.html'), page(g, others));
});

if (ONLY) { console.log('wrote games/' + ONLY + '.html only'); process.exit(0); }

/* index section */
const idxPath = path.join(ROOT, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const section = `<!-- new-games:start (generated by tools/build-pages.js) -->
<section class="section" id="new-games">
<div class="wrap">
<div class="section-head">
<h2>New games</h2>
<p>Fresh original games with sound, combos and a reason to play one more round. Start with ${esc(games.find(g => g.flagship) ? games.find(g => g.flagship).title : games[0].title)}.</p>
</div>
<div class="grid" id="newGrid">
${games.map(card).join('\n')}
</div>
</div>
</section>
<!-- new-games:end -->`;
const re = /<!-- new-games:start[\s\S]*?<!-- new-games:end -->/;
if (re.test(idx)) idx = idx.replace(re, section);
else idx = idx.replace('<section class="section" id="more-games">', section + '\n\n<section class="section" id="more-games">');
fs.writeFileSync(idxPath, idx);

/* sitemap */
const smPath = path.join(ROOT, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8').replace(/\s*<!-- new-games -->[\s\S]*?<!-- \/new-games -->/, '');
const urls = games.map(g => `  <url><loc>${SITE}/games/${g.slug}.html</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.9</priority></url>`).join('\n');
sm = sm.replace('</urlset>', `  <!-- new-games -->\n${urls}\n  <!-- /new-games -->\n</urlset>`);
fs.writeFileSync(smPath, sm);
console.log(`wrote ${games.length} game pages; arcade now lists ${TOTAL} games`);

// Shared head block (manifest, theme colour, offline script) and each page's
// own share picture: re-applied so regenerated pages keep them.
{
  try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'apply-heads.js')], { stdio: 'ignore', cwd: ROOT }); }
  catch (e) { console.warn('apply-heads.js failed: run `node tools/apply-heads.js` by hand'); }
}
