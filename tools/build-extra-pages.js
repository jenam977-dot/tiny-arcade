#!/usr/bin/env node
/* Builds a real page for every game in the "Extra" arcade (no dependencies).
   Template: extra/index.html (the hub), which uses the site's shared shell
   (header, footer from styles.css) and the shared game-page layout
   (css/game.css; header, related games, JSON-LD and helper script from
   tools/game-page-kit.js). Game names, tags and "How to play" text come
   from the `games` array in extra/app.js; categories and short descriptions
   from js/games-data.js; the meta descriptions live in PAGES below.
   The hub keeps its own static cards (with their SVG art); a card that is
   missing is copied from the "More games" cards on the home page.
   It writes:
     - extra/<id>.html for each game (hub shell + own title, meta, canonical,
       Open Graph/Twitter tags, static heading, How to play, links), with
       <body data-game="<id>"> so extra/app.js boots straight into that game
       and <main data-game="extra-<id>"> for js/arcade.js (recently played)
     - the static, crawlable cards inside extra/index.html
       (between <!-- cards --> and <!-- /cards -->)
   Run from the repo root:  node tools/build-extra-pages.js
   Re-run after changing extra/index.html, the games array, PAGES or the
   home page's More games cards, and commit the generated files (GitHub
   Pages serves them as plain HTML). */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const GP = require('./game-page-kit.js');
// Cache version for the shared files these pages load (styles.css, game.css,
// arcade.js, kit.js, extra/style.css, extra/app.js).
const SHARED_V = GP.V;
const EXTRA = path.join(ROOT, 'extra');
const SITE = 'https://arcade.manasonroads.cv';

const PAGES = {
  stack: {
    meta: 'Stack Snap: drop each sliding block onto the tower and keep the overlap. Every miss trims the block, and the speed keeps rising. Free in your browser.'
  },
  orbit: {
    meta: 'Orbit Switch: circle the core on two rings and tap to switch lanes before a hazard hits. Survive as long as you can. Free in your browser.'
  },
  gravity: {
    meta: 'Gravity Flip: run along the floor or the ceiling and flip gravity to dodge the blocks. One button, rising speed. Free in your browser.'
  },
  memory: {
    meta: 'Memory Pulse: watch the four pads light up, then repeat the sequence. Each round adds one more light. Free memory game in your browser.'
  },
  pour: {
    meta: 'Perfect Pour: hold to fill the glass and release inside the green target band. Too early or too late ends the round. Free in your browser.'
  },
  gate: {
    meta: 'Gatekeeper: tap when the sweeping pointer is inside the green opening. The gap shrinks and the pointer speeds up. Free timing game in your browser.'
  },
  maze: {
    meta: 'Maze Dash: guide the dot to the gold star through a fresh maze, then the next. Clear as many as you can in 60 seconds. Free in your browser.'
  },
  echo: {
    meta: 'Echo Hunt: one tile glows for a moment. Remember where, then find it as the grid grows from 3x3 to 5x5. Free memory game in your browser.'
  },
  color: {
    meta: 'Color Rule: read the rule, then tap only the right colors before time runs out. Three lives, rules that keep changing. Free in your browser.'
  },
  second: {
    meta: 'One-Second Hero: hold the button for the target time with no clock to help. Five attempts to prove your inner timing. Free in your browser.'
  }
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pageTitle = g => `${g.name} — Play Free Online | Tiny Arcade`;

function loadGames() {
  const src = fs.readFileSync(path.join(EXTRA, 'app.js'), 'utf8');
  const m = /const games = (\[[\s\S]*?\n\]);/.exec(src);
  if (!m) throw new Error('Could not find the games array in extra/app.js');
  return vm.runInNewContext(m[1]);
}

// Replace exactly one match, so a template change can't silently break a page.
function swap(html, re, to, what) {
  const hits = html.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'));
  if (!hits || hits.length !== 1) throw new Error(`Template: expected one ${what}, found ${hits ? hits.length : 0}`);
  return html.replace(re, to);
}

/* The hub's cards: kept as they are in extra/index.html; a missing one is
   the home page's #moreGrid card, with links made relative to extra/ and a
   best-score slot (filled by extra/app.js). */
function cards(games, hub) {
  let home = null;
  return games.map(g => {
    const re = new RegExp(`<article class="card" data-slug="extra-${g.id}"[\\s\\S]*?<\\/article>`);
    const own = re.exec(hub);
    if (own) return '\n' + own[0];
    home = home || fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const m = re.exec(home);
    if (!m) throw new Error(`no card for extra-${g.id} in extra/index.html or index.html`);
    let card = m[0].replace(/href="extra\//g, 'href="');
    if (/href="extra\//.test(card) || !card.includes(`href="${g.id}.html"`)) throw new Error(`index.html: unexpected links in the extra-${g.id} card`);
    card = swap(card, /(<div class="card-foot"><span class="tag[^"]*">[^<]*<\/span>)/, `$1<span class="extra-best" data-best="${g.id}">Best <b>0</b></span>`, `card-foot in extra-${g.id}`);
    return '\n' + card;
  }).join('') + '\n';
}

const howBody = g => g.how.map(p => `<p>${esc(p)}</p>`).join('');
function relatedText(g, i, games) {
  const links = [1, 2, 3].map(k => games[(i + k) % games.length]).map(o => `<a href="${o.id}.html">${esc(o.name)}</a>`);
  return `${esc(g.name)} is one of 10 Extra games on Tiny Arcade. Try ${links[0]}, ${links[1]} or ${links[2]}, see <a href="./">all 10 Extra games</a>, or go back to the <a href="../index.html#explore">full arcade</a>.`;
}
const tagLabel = tag => tag.charAt(0) + tag.slice(1).toLowerCase();

const tagHtml = g => `<span class="tag${g && g.tagClass ? ' ' + g.tagClass : ''}" id="gameTag">${g ? esc(tagLabel(g.tag)) : ''}</span>`;
const relatedNote = text => `<p id="relatedText" class="gp-related-note">${text}</p>`;

function page(template, g, i, games) {
  const info = PAGES[g.id];
  if (!info) throw new Error(`No PAGES entry for ${g.id}`);
  if (!Array.isArray(g.how) || !g.how.length) throw new Error(`No how text for ${g.id} in extra/app.js`);
  const slug = 'extra-' + g.id;
  const title = esc(pageTitle(g));
  const meta = esc(info.meta);
  const url = `${SITE}/extra/${g.id}.html`;
  let h = template;
  h = swap(h, /<title>[^<]*<\/title>/, `<title>${title}</title>`, '<title>');
  h = swap(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${meta}">`, 'meta description');
  h = swap(h, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`, 'canonical');
  h = swap(h, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`, 'og:title');
  h = swap(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${meta}">`, 'og:description');
  h = swap(h, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, 'og:url');
  h = swap(h, /<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${title}">`, 'twitter:title');
  h = swap(h, /<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${meta}">`, 'twitter:description');
  h = GP.region(h, 'ld', GP.ld(slug, info.meta));
  h = swap(h, /<body>/, `<body data-game="${g.id}">`, '<body>');
  h = swap(h, /<a class="skip-link" href="#main">Skip to games<\/a>/, '<a class="skip-link" href="#main">Skip to game</a>', 'skip link');
  h = swap(h, /<main id="main" class="wrap extra-page">/, `<main id="main" class="wrap extra-page" data-game="${slug}">`, '<main>');
  h = swap(h, /<!-- hub -->[\s\S]*?<!-- \/hub -->\n/, '', 'hub block');
  h = swap(h, /<section id="gameView" class="game-page gp" hidden>/, `<section id="gameView" class="game-page gp" style="${GP.accentStyle(slug)}">`, 'gameView');
  h = GP.region(h, 'head', GP.head(slug, { ids: true, tag: tagHtml(g) }));
  h = swap(h, /<span class="stat" id="levelStat" hidden><span id="levelName">Level<\/span>/,
    `<span class="stat" id="levelStat"${g.level ? '' : ' hidden'}><span id="levelName">${esc(g.level || 'Level')}</span>`, 'levelStat');
  h = swap(h, /<span class="stat" id="timeStat" hidden>/, `<span class="stat" id="timeStat"${g.id === 'maze' ? '' : ' hidden'}>`, 'timeStat');
  h = swap(h, /aria-label="Game area"/, `aria-label="${esc(g.name)} game area"`, 'stage label');
  h = swap(h, /<div class="extra-game" id="extraArea">/, `<div class="extra-game" id="extraArea" data-extra="${g.id}">`, 'extraArea');
  h = swap(h, /<div class="panel-body" id="howtoBody"><\/div>/, () => `<div class="panel-body" id="howtoBody">${howBody(g)}</div>`, 'howtoBody');
  h = GP.region(h, 'related', GP.relatedBlock(slug, { ids: true, note: relatedNote(relatedText(g, i, games)) }));
  return h;
}

/* What extra/app.js needs to dress the hub's game view for each game. */
function hubData(games) {
  const data = {};
  games.forEach(g => {
    const slug = 'extra-' + g.id, info = GP.bySlug(slug);
    data[g.id] = { style: GP.accentStyle(slug), desc: info.desc, meta: GP.metaItems(info), related: GP.relatedItems(slug) };
  });
  return `<!-- gp:hubdata -->\n<script type="application/json" id="gpData">${GP.json(data)}</script>\n<!-- /gp:hubdata -->`;
}

function main() {
  const games = loadGames();
  const hubPath = path.join(EXTRA, 'index.html');
  let hub = fs.readFileSync(hubPath, 'utf8');
  hub = swap(hub, /<!-- cards -->[\s\S]*?<!-- \/cards -->/, () => `<!-- cards -->${cards(games, hub)}<!-- /cards -->`, 'cards block');
  hub = GP.region(hub, 'ld', GP.hubLd('Extra games', `${SITE}/extra/`));
  hub = GP.region(hub, 'hubdata', hubData(games));
  hub = GP.region(hub, 'head', GP.head(null, { ids: true, tag: tagHtml(null) }));
  hub = GP.region(hub, 'fs', `<!-- gp:fs -->\n${GP.FS_BTN}\n<!-- /gp:fs -->`);
  hub = GP.region(hub, 'related', GP.relatedBlock(null, { ids: true, note: relatedNote('') }));
  hub = GP.region(hub, 'script', GP.SCRIPT);
  hub = hub.replace(/(href="(?:\.\.\/styles|\.\.\/css\/game|style)\.css)\?v=[^"]*"/g, `$1?v=${SHARED_V}"`)
    .replace(/(src="(?:\.\.\/js\/arcade|\.\.\/js\/kit|app)\.js)\?v=[^"]*"/g, `$1?v=${SHARED_V}"`);
  fs.writeFileSync(hubPath, hub);
  games.forEach((g, i) => {
    fs.writeFileSync(path.join(EXTRA, `${g.id}.html`), page(hub, g, i, games));
    console.log(`wrote extra/${g.id}.html`);
  });
  console.log(`updated extra/index.html (${games.length} games)`);
}

main();

// Shared head block and share pictures (see tools/apply-heads.js).
try { require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'apply-heads.js')], { stdio: 'ignore', cwd: ROOT }); }
catch (e) { console.warn('apply-heads.js failed: run `node tools/apply-heads.js` by hand'); }
