#!/usr/bin/env node
/* Authoring helper for the newer games (the site itself has no build step).
   Reads tools/new-games.js and writes:
     - games/<slug>.html for each game (same shell as the original games)
     - the sitemap entries for those pages
   Run from the repo root:  node tools/build-pages.js
   Commit the generated files: GitHub Pages serves them as plain HTML. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const GP = require('./game-page-kit.js');
// --only <slug>: write just games/<slug>.html from tools/entries/<slug>.js, and
// leave index.html and sitemap.xml alone (for working on one game at a time).
// --pages-only: write the 14 game pages (10 generated + the 4 original games
// brought into the shared layout) and leave index.html and sitemap.xml alone.
const onlyAt = process.argv.indexOf('--only');
const ONLY = onlyAt > -1 ? process.argv[onlyAt + 1] : null;
const PAGES_ONLY = process.argv.includes('--pages-only');
let games = require('./new-games.js');
if (ONLY && !games.some(x => x.slug === ONLY)) games = games.concat([require('./entries/' + ONLY + '.js')]);
const SITE = 'https://arcade.manasonroads.cv';
const today = new Date().toISOString().slice(0, 10);
// Cache version for the shared files (styles.css, arcade.js, kit.js). Bump it
// whenever one of them changes; each game's own script uses its entry's v.
const SHARED_V = '20261212-6';
const TOTAL = 14 + games.length;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8Z"/></svg>';

function page(g) {
  const title = `${g.title} — Play Free Online | Tiny Arcade`;
  const meta = esc(g.meta || g.desc);
  const stats = (g.stats || []).map(s => `<span class="stat">${esc(s.label)}<b id="${s.id}">${esc(s.init == null ? 0 : s.init)}</b></span>`).join('\n');
  const modes = g.modes ? '\n<div class="chips mode-row" id="modeRow" role="group" aria-label="Game mode"></div>\n<p class="mode-hint" id="modeHint"></p>' : '';
  const how = g.how.map(li => `<li>${li}</li>`).join('\n');
  const stage = g.stage || 'narrow';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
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
<link rel="stylesheet" href="../css/game.css?v=${SHARED_V}">
${GP.ld(g.slug, g.meta || g.desc)}
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3175371468463396"
       crossorigin="anonymous"></script>
</head>
<body>
<a class="skip-link" href="#main">Skip to game</a>
<header class="nav">
</header>
<main id="main" class="wrap game-page gp" data-game="${g.slug}" style="${GP.accentStyle(g.slug)}">
${GP.head(g.slug)}
<div class="gp-arena gp-arena--${stage}">
<div class="hud gp-hud">
<div class="gp-stats">
<span class="stat">Score<b id="score">0</b></span>
<span class="stat">Best<b id="best">0</b></span>
${stats}
</div>
<div class="gp-controls" role="group" aria-label="Game controls">
<button class="hud-btn" id="muteBtn" type="button" aria-pressed="false">🔊 Sound on</button>
<button class="hud-btn" id="pauseBtn" type="button"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>Pause</button>
${GP.FS_BTN}
</div>
</div>
<div class="stage kit-stage ${stage}" id="stage" tabindex="0" aria-label="${esc(g.title)} game area">
<button class="fs-exit" type="button" data-fs-exit aria-label="Exit fullscreen">✕ Exit</button>
<canvas id="game"></canvas>
<div class="overlay gp-ov-start" id="overlay">
<div class="overlay-card">
<p class="gp-ov-kicker">Ready to play</p>
<h2>${esc(g.title)}</h2>
<p>${g.intro}</p>${modes}
<button class="btn btn-primary btn-lg" id="startBtn" type="button">▶ Start Game</button>
<p class="keys-hint">${g.hint}</p>
</div>
</div>
<div class="overlay hidden gp-ov-pause" id="pauseOverlay">
<div class="overlay-card">
<h2>Paused</h2>
<p>Take a breath. Ready when you are.</p>
<div class="overlay-actions">
<button class="btn btn-primary" id="resumeBtn" type="button">Resume</button>
<button class="btn btn-ghost" id="pauseRestartBtn" type="button">Restart</button>
</div>
</div>
</div>
<div class="overlay hidden gp-ov-over" id="gameover">
<div class="overlay-card">
<h2 id="overTitle">Game Over</h2>
<p id="overMsg"></p>
<div class="ov-stats"><span>Score<b id="finalScore">0</b></span><span>Your Best<b id="finalBest">0</b></span></div>
<div class="ov-stats ov-extra" id="overStats"></div>
<div class="overlay-actions">
<button class="btn btn-primary" id="restartBtn" type="button">↻ Play Again</button>
<a class="btn btn-ghost" href="../index.html#explore">More Games</a>
</div>
</div>
</div>
</div>
${g.controls || ''}
</div><!-- /gp-arena -->
<details class="panel gp-how" open>
<summary>How to play</summary>
<div class="panel-body">
<p>${g.howIntro}</p>
<ul>
${how}
<li>Press <kbd>P</kbd> or <kbd>Esc</kbd> to pause. Your best score is saved on this device only.</li>
</ul>
</div>
</details>
${GP.relatedBlock(g.slug)}
${GP.SCRIPT}
</main>
<footer class="site">
</footer>
<script src="../js/arcade.js?v=${SHARED_V}"></script>
<script src="../js/kit.js?v=${SHARED_V}"></script>
<script src="../js/${g.slug}.js?v=${g.v}"></script>
</body>
</html>
`;
}

/* The four original games (snake, fruit-slice, breaker, memory) are
   hand-written pages. Their stage, HUD stats, overlays and How to play text
   stay as written; this brings them into the same layout and refreshes the
   generated blocks (header, related games, JSON-LD, helper script). Safe to
   run again. */
const CLASSICS = ['fruit-slice', 'snake', 'breaker', 'memory'];
function classic(slug) {
  const file = path.join(ROOT, 'games', slug + '.html');
  let h = fs.readFileSync(file, 'utf8');
  const one = (re, what) => { const n = (h.match(new RegExp(re.source, 'g')) || []).length; if (n !== 1) throw new Error(`${slug}: expected one ${what}, found ${n}`); };
  const meta = (h.match(/<meta name="description" content="([^"]*)">/) || [])[1];
  if (!meta) throw new Error(slug + ': no meta description');
  const desc = meta.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  h = h.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
  // stylesheets + JSON-LD
  one(/<link rel="stylesheet" href="\.\.\/styles\.css\?v=[^"]*">/, 'styles.css link');
  h = h.replace(/<link rel="stylesheet" href="\.\.\/styles\.css\?v=[^"]*">(\n<link rel="stylesheet" href="\.\.\/css\/game\.css\?v=[^"]*">)?/, `<link rel="stylesheet" href="../styles.css?v=${SHARED_V}">\n<link rel="stylesheet" href="../css/game.css?v=${SHARED_V}">`);
  if (!h.includes('<!-- gp:ld -->')) h = h.replace(/(\n)(<script async src="https:\/\/pagead2)/, `$1<!-- gp:ld --><!-- /gp:ld -->\n$2`);
  h = GP.region(h, 'ld', GP.ld(slug, desc));
  // <main>
  one(/<main id="main"[^>]*>/, '<main>');
  h = h.replace(/<main id="main"[^>]*>/, `<main id="main" class="wrap game-page gp" data-game="${slug}" style="${GP.accentStyle(slug)}">`);
  // header: the old hand-written game-head becomes the generated block
  if (!h.includes('<!-- gp:head -->')) {
    one(/<div class="game-head">[\s\S]*?\n<\/div>\n<\/div>\n(?=<div class="hud">)/, 'old game-head');
    h = h.replace(/<div class="game-head">[\s\S]*?\n<\/div>\n<\/div>\n(?=<div class="hud">)/, '<!-- gp:head --><!-- /gp:head -->\n');
  }
  h = GP.region(h, 'head', GP.head(slug));
  // HUD: stats left, sound / pause / fullscreen right; wrap HUD + stage + pad
  if (!h.includes('gp-arena')) {
    const hudRe = /<div class="hud">\n([\s\S]*?)<span class="spacer"><\/span>\n([\s\S]*?)<\/div>\n(?=<div class="stage)/;
    one(hudRe, 'old HUD');
    const stage = (h.match(/<div class="stage (\w+)" id="stage"/) || [])[1] || 'narrow';
    h = h.replace(hudRe, (all, stats, btns) => `<div class="gp-arena gp-arena--${stage}">\n<div class="hud gp-hud">\n<div class="gp-stats">\n${stats}</div>\n<div class="gp-controls" role="group" aria-label="Game controls">\n${btns}${GP.FS_BTN}\n</div>\n</div>\n`);
    one(/\n<details class="panel">/, 'How to play panel');
    h = h.replace(/\n<details class="panel">/, '\n</div><!-- /gp-arena -->\n<details class="panel gp-how" open>');
    h = h.replace('<div class="overlay" id="overlay">', '<div class="overlay gp-ov-start" id="overlay">')
      .replace('<div class="overlay hidden" id="pauseOverlay">', '<div class="overlay hidden gp-ov-pause" id="pauseOverlay">')
      .replace('<div class="overlay hidden" id="gameover">', '<div class="overlay hidden gp-ov-over" id="gameover">');
  }
  // related games replace the old text panel
  if (!h.includes('<!-- gp:related -->')) {
    one(/<section class="panel" aria-label="More games on Tiny Arcade">[\s\S]*?<\/section>/, 'old related panel');
    h = h.replace(/<section class="panel" aria-label="More games on Tiny Arcade">[\s\S]*?<\/section>/, '<!-- gp:related --><!-- /gp:related -->');
  }
  h = GP.region(h, 'related', GP.relatedBlock(slug));
  if (!h.includes('<!-- gp:script -->')) h = h.replace('\n</main>', '\n<!-- gp:script --><!-- /gp:script -->\n</main>');
  h = GP.region(h, 'script', GP.SCRIPT);
  // shared + own scripts
  h = h.replace(new RegExp(`(src="\\.\\./js/(?:arcade|kit|${slug})\\.js)\\?v=[^"]*"`, 'g'), `$1?v=${SHARED_V}"`);
  fs.writeFileSync(file, h);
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
/* The shared header, footer and backdrop are written by tools/apply-shell.js;
   keep the ones a page already has so a rebuild alone doesn't empty them. */
function keepShell(file, html) {
  if (!fs.existsSync(file)) return html;
  const old = fs.readFileSync(file, 'utf8');
  const pick = re => (old.match(re) || [])[0];
  const header = pick(/<header class="nav">[\s\S]*?<\/header>/), footer = pick(/<footer class="site">[\s\S]*?<\/footer>/);
  const ambient = pick(/<div class="ambient"[^>]*>[\s\S]*?<\/div><\/div>/);
  const tail = old.match(/<script src="[^"]*js\/games-data\.js[^"]*" defer><\/script>\n<script src="[^"]*js\/motion\.js[^"]*" defer><\/script>\n/);
  if (header) html = html.replace(/<header class="nav">[\s\S]*?<\/header>/, () => header);
  if (footer) html = html.replace(/<footer class="site">[\s\S]*?<\/footer>/, () => footer);
  if (ambient) html = html.replace('<body>\n', () => `<body>\n${ambient}\n`);
  if (tail) html = html.replace('</body>', () => tail[0] + '</body>');
  return html;
}
games.forEach(g => {
  if (ONLY && g.slug !== ONLY) return;
  const file = path.join(ROOT, 'games', g.slug + '.html');
  fs.writeFileSync(file, keepShell(file, page(g)));
});
if (!ONLY) CLASSICS.forEach(classic);

function heads() {
  try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'apply-heads.js')], { stdio: 'ignore', cwd: ROOT }); }
  catch (e) { console.warn('apply-heads.js failed: run `node tools/apply-heads.js` by hand'); }
}
if (ONLY || PAGES_ONLY) {
  heads();
  console.log(ONLY ? 'wrote games/' + ONLY + '.html only' : `wrote ${games.length} game pages and updated ${CLASSICS.length} original game pages (index.html and sitemap.xml left alone)`);
  console.log('Run `node tools/apply-shell.js` to fill the shared header and footer.');
  process.exit(0);
}

/* index.html is no longer touched: the homepage builds its game sections from
   its own explorer cards (see index.html and js/arcade.js). */

/* sitemap */
const smPath = path.join(ROOT, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8').replace(/\s*<!-- new-games -->[\s\S]*?<!-- \/new-games -->/, '');
const urls = games.map(g => `  <url><loc>${SITE}/games/${g.slug}.html</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.9</priority></url>`).join('\n');
sm = sm.replace('</urlset>', `  <!-- new-games -->\n${urls}\n  <!-- /new-games -->\n</urlset>`);
fs.writeFileSync(smPath, sm);
console.log(`wrote ${games.length} game pages; arcade now lists ${TOTAL} games`);

// Shared head block (manifest, theme colour, offline script) and each page's
// own share picture: re-applied so regenerated pages keep them.
heads();
console.log('Run `node tools/apply-shell.js` to fill the shared header and footer.');
