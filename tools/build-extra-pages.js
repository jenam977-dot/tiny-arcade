#!/usr/bin/env node
/* Builds a real page for every game in the "Extra" arcade (no dependencies).
   Template: extra/index.html (the hub). Game names, tags and short
   descriptions come from the `games` array in extra/app.js; the SEO text and
   "How to play" copy live in PAGES below.
   It writes:
     - extra/<id>.html for each game (hub shell + own title, meta, canonical,
       Open Graph/Twitter tags, static heading, How to play, links), with
       <body data-game="<id>"> so extra/app.js boots straight into that game
     - the static, crawlable card links inside extra/index.html
       (between <!-- cards --> and <!-- /cards -->; app.js re-renders them)
   Run from the repo root:  node tools/build-extra-pages.js
   Re-run after changing extra/index.html, the games array or PAGES, and
   commit the generated files (GitHub Pages serves them as plain HTML). */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const EXTRA = path.join(ROOT, 'extra');
const SITE = 'https://arcade.manasonroads.cv';

const PAGES = {
  stack: {
    meta: 'Stack Snap: drop each sliding block onto the tower and keep the overlap. Every miss trims the block, and the speed keeps rising. Free in your browser.',
    how: [
      'A block slides left and right above the tower. Tap or click the game area to drop it.',
      'Only the part that overlaps the block below stays, so a sloppy drop leaves you a narrower block for the next floor.',
      'Each block you land scores a point and makes the next one slide faster. If a block barely touches the tower, the tower falls and the round ends.'
    ]
  },
  orbit: {
    meta: 'Orbit Switch: circle the core on two rings and tap to switch lanes before a hazard hits. Survive as long as you can. Free in your browser.',
    how: [
      'Your glowing dot circles the centre on one of two rings. Tap or click the game area to jump between the inner and outer ring.',
      'Red hazards sit on the rings. Touching one on your current ring ends the run, so switch early when you see one coming.',
      'Your score grows with every tenth of a second you survive, and hazards appear more often the longer you last.'
    ]
  },
  gravity: {
    meta: 'Gravity Flip: run along the floor or the ceiling and flip gravity to dodge the blocks. One button, rising speed. Free in your browser.',
    how: [
      'Your ball runs on its own along the floor or the ceiling. Tap the game area, or press Space or the Up arrow, to flip to the other side.',
      'Red blocks scroll in from the right on one side at a time. Be on the clear side when each one reaches you.',
      'The further you run, the higher your score and the faster the blocks come.'
    ]
  },
  memory: {
    meta: 'Memory Pulse: watch the four pads light up, then repeat the sequence. Each round adds one more light. Free memory game in your browser.',
    how: [
      'Four coloured pads light up in a sequence, starting with three lights. When the message says it is your turn, tap the pads in the same order.',
      'Every correct sequence adds one more light and 10 points.',
      'One wrong pad ends the game, so take your time and replay the whole pattern in your head.'
    ]
  },
  pour: {
    meta: 'Perfect Pour: hold to fill the glass and release inside the green target band. Too early or too late ends the round. Free in your browser.',
    how: [
      'Press and hold the Hold to pour button to fill the glass, and let go when the level is inside the green target band.',
      'A pour that lands closer to the middle of the band scores more, up to 100 points, and every new glass has a new target.',
      'Letting go below the band, past it, or holding until the glass overflows ends the round.'
    ]
  },
  gate: {
    meta: 'Gatekeeper: tap when the sweeping pointer is inside the green opening. The gap shrinks and the pointer speeds up. Free timing game in your browser.',
    how: [
      'A pointer sweeps around the ring. Tap or click the game area while it is inside the green opening at the top.',
      'Each hit scores a point, but the opening gets smaller and the pointer gets faster.',
      'Tapping while the pointer is outside the opening ends the game.'
    ]
  },
  maze: {
    meta: 'Maze Dash: guide the dot to the gold star through a fresh maze, then the next. Clear as many as you can in 60 seconds. Free in your browser.',
    how: [
      'You have 60 seconds to clear as many mazes as you can. Move with the arrow keys, W A S D, or the on-screen pad.',
      'Start in the top-left corner and reach the gold star in the bottom-right. Walls block your way, so plan the route.',
      'Each exit is worth 100 points minus 2 for every move, with at least 20 points per maze, and a new maze appears right away.'
    ]
  },
  echo: {
    meta: 'Echo Hunt: one tile glows for a moment. Remember where, then find it as the grid grows from 3x3 to 5x5. Free memory game in your browser.',
    how: [
      'One tile in the grid glows for a moment. After it fades, tap the tile where it was.',
      'Each correct find scores 10 points. The grid grows from 3 by 3 up to 5 by 5 and the glow gets shorter.',
      'Tapping the wrong tile ends the game.'
    ]
  },
  color: {
    meta: 'Color Rule: read the rule, then tap only the right colors before time runs out. Three lives, rules that keep changing. Free in your browser.',
    how: [
      'The rule above the board says either tap only one color, or tap everything except one color. Tap every circle that fits the rule.',
      'Each right circle scores 5 points. Clear them all and a new board appears with a new rule.',
      'A wrong circle costs one of your three lives. The game ends when the 30 seconds run out or you lose all three lives.'
    ]
  },
  second: {
    meta: 'One-Second Hero: hold the button for the target time with no clock to help. Five attempts to prove your inner timing. Free in your browser.',
    how: [
      'Each attempt shows a target time between 0.80 and 1.60 seconds. Press and hold the button, or the Space key, and release when you think that much time has passed.',
      'No clock appears while you hold. Within 0.07 seconds of the target scores 100 points, then 75, 50 or 25 as you get further off.',
      'You get five attempts per game, and your total is your score.'
    ]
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

function cards(games) {
  return games.map((g, i) => `
          <a class="game-card" href="${g.id}.html" data-game="${g.id}" aria-label="Play ${esc(g.name)}">
            <span class="game-icon" aria-hidden="true">${g.icon}</span>
            <h3>${esc(g.name)}</h3>
            <p>${esc(g.desc)}</p>
            <span class="card-bottom"><span>${String(i + 1).padStart(2, '0')} · ${esc(g.tag)}</span><span class="card-best">BEST 0</span></span>
          </a>`).join('') + '\n        ';
}

function howTo(g, i, games) {
  const others = [1, 2, 3].map(k => games[(i + k) % games.length]);
  const links = others.map(o => `<a href="${o.id}.html">${esc(o.name)}</a>`).join(', ');
  return `<section class="howto" aria-labelledby="howtoTitle">
          <div class="eyebrow">HOW TO PLAY</div>
          <h2 id="howtoTitle">How to play ${esc(g.name)}</h2>
${PAGES[g.id].how.map(p => `          <p>${esc(p)}</p>`).join('\n')}
          <p class="more-games">More games: ${links}, or see <a href="./">all 10 Extra games</a>.</p>
        </section>`;
}

function page(template, g, i, games) {
  const info = PAGES[g.id];
  if (!info) throw new Error(`No PAGES entry for ${g.id}`);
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
  h = swap(h, /<body>/, `<body data-game="${g.id}">`, '<body>');
  h = swap(h, /[ \t]*<!-- hub -->[\s\S]*?<!-- \/hub -->\n/, '', 'hub block');
  h = swap(h, /<section id="gameView" hidden>/, '<section id="gameView">', 'gameView');
  h = swap(h, /<button id="backBtn"[^>]*>[^<]*<\/button>/, '<a id="backBtn" class="back-btn" href="./">← All games</a>', 'backBtn');
  h = swap(h, /(<div class="eyebrow" id="gameCategory">)[^<]*(<\/div>)/, `$1${esc(g.tag)} · GAME ${String(i + 1).padStart(2, '0')}$2`, 'gameCategory');
  h = swap(h, /(<h1 id="gameTitle">)[^<]*(<\/h1>)/, `$1${esc(g.name)}$2`, 'gameTitle');
  h = swap(h, /(<p id="gameDescription">)[^<]*(<\/p>)/, `$1${esc(g.desc)}$2`, 'gameDescription');
  h = swap(h, /<!-- howto -->/, () => howTo(g, i, games), 'howto marker');
  return h;
}

function main() {
  const games = loadGames();
  const hubPath = path.join(EXTRA, 'index.html');
  let hub = fs.readFileSync(hubPath, 'utf8');
  hub = swap(hub, /<!-- cards -->[\s\S]*?<!-- \/cards -->/, () => `<!-- cards -->${cards(games)}<!-- /cards -->`, 'cards block');
  fs.writeFileSync(hubPath, hub);
  games.forEach((g, i) => {
    fs.writeFileSync(path.join(EXTRA, `${g.id}.html`), page(hub, g, i, games));
    console.log(`wrote extra/${g.id}.html`);
  });
  console.log(`updated cards in extra/index.html (${games.length} games)`);
}

main();
