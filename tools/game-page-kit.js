/* Tiny Arcade — shared parts of every game page (no dependencies).
   Used by tools/build-pages.js (games/*.html) and tools/build-extra-pages.js
   (extra/*.html) so all 115 game pages share one layout:
     - breadcrumb (Home › Explore games › <game>) + BreadcrumbList JSON-LD
     - VideoGame JSON-LD
     - game header: h1, category tags, short description, your best, favourite
     - related games: 4 cards (same first category first) + back link
     - a tiny inline helper (window.TAGamePage) that paints the best score
       and dresses the game-over card (count-up, "new best" glow)
   Categories, titles and descriptions come from js/games-data.js (the audited
   list). Every generated block sits between <!-- gp:NAME --> markers, so the
   builders can refresh a block in place. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://arcade.manasonroads.cv';
// Cache version for game.css and the shared scripts the game pages load.
const V = '20261212-6';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// JSON inside <script>: never let a "<" close the tag.
const json = o => JSON.stringify(o, null, 0).replace(/</g, '\\u003c');

function catalog() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'games-data.js'), 'utf8'), sandbox);
  const games = sandbox.window.TA_GAMES, cats = sandbox.window.TA_CATEGORIES;
  if (!Array.isArray(games) || games.length !== 115) throw new Error('js/games-data.js: expected 115 games');
  const label = {};
  cats.forEach(c => { label[c.id] = c.label; });
  return { games, label };
}
const CAT = catalog();
const bySlug = slug => {
  const g = CAT.games.find(x => x.slug === slug);
  if (!g) throw new Error('games-data.js has no game ' + slug);
  return g;
};
const catLabels = g => g.cats.map(c => CAT.label[c] || c);

/* Accent colours, picked from each game's own card art. */
const ACCENT = {
  'fruit-slice': ['#ff9f1c', '#ff5a5a'], snake: ['#38d996', '#2f9e44'], breaker: ['#22d3ee', '#2f7bff'], memory: ['#7c5cff', '#ffb347'],
  'nova-rush': ['#ff4fa3', '#ffe27a'], 'cave-glider': ['#5ef2ff', '#ff5cd6'], 'beat-lanes': ['#29d9ff', '#ff4fa3'], 'chain-pop': ['#7df9ff', '#ffd166'],
  'sky-hopper': ['#ffb347', '#ff4f6b'], ricochet: ['#7df9ff', '#ff4fa3'], 'putt-planet': ['#ff9f1c', '#7df9ff'], 'rail-switch': ['#3ddc97', '#ff4f7b'],
  'pipe-spin': ['#3ef0ff', '#ff5fb8'], 'sum-grid': ['#ffd84a', '#3dbbff'],
  'hoop-arc': ['#ff9f1c', '#35d9f2'], 'net-guard': ['#a3e635', '#4d8dff'], 'tower-pulse': ['#8b5cf6', '#35d9f2'], 'hex-claim': ['#35d9f2', '#f472b6'], 'beat-hop': ['#f472b6', '#35d9f2'], 'odd-glow': ['#ffd166', '#8b5cf6'], 'crate-glow': ['#ffd166', '#35d9f2'], 'ore-drift': ['#ffb347', '#4d8dff'], 'line-loose': ['#35d9f2', '#f472b6'], 'core-guard': ['#4d8dff', '#f472b6'],
  'hurdle-dash': ['#ffd166', '#f472b6'], 'pin-curve': ['#35d9f2', '#8b5cf6'], 'spin-match': ['#8b5cf6', '#ffd166'], 'light-bounce': ['#f472b6', '#35d9f2'], 'ice-slide': ['#7dd3fc', '#a3e635'], 'dice-rows': ['#a3e635', '#ffd166'], 'drum-ring': ['#f472b6', '#ffd166'], 'dash-link': ['#35d9f2', '#f472b6'], 'kite-drift': ['#ffb347', '#8b5cf6'], 'rope-swing': ['#a3e635', '#4d8dff'],
  'rally-volley': ['#35d9f2', '#f472b6'], 'arrow-wind': ['#a3e635', '#ffd166'], 'count-flash': ['#f472b6', '#8b5cf6'], 'tide-fill': ['#35d9f2', '#4d8dff'], 'gear-link': ['#ffb347', '#35d9f2'], 'port-trader': ['#ffd166', '#35d9f2'], 'pulse-copy': ['#8b5cf6', '#f472b6'], 'grid-dodge': ['#f472b6', '#35d9f2'], 'bloom-tap': ['#f472b6', '#a3e635'], 'tube-run': ['#4d8dff', '#f472b6'],
  'slope-ski': ['#7dd3fc', '#f472b6'], 'sky-vault': ['#ffd166', '#8b5cf6'], 'scale-sense': ['#a3e635', '#35d9f2'], 'key-slide': ['#ffd166', '#4d8dff'], 'lamp-grid': ['#ffb347', '#f472b6'], 'tile-tactics': ['#35d9f2', '#f472b6'], 'ribbon-beat': ['#f472b6', '#8b5cf6'], 'trap-line': ['#a3e635', '#f472b6'], 'pond-cast': ['#35d9f2', '#a3e635'], 'planet-hop': ['#8b5cf6', '#ffd166'],
  'stone-slide': ['#35d9f2', '#ffd166'], 'drift-loop': ['#f472b6', '#4d8dff'], 'beat-stones': ['#a3e635', '#8b5cf6'], 'garden-plot': ['#a3e635', '#ffd166'], 'trace-back': ['#35d9f2', '#8b5cf6'], 'ring-sort': ['#f472b6', '#ffd166'], 'orbit-dock': ['#4d8dff', '#35d9f2'], 'market-stall': ['#ffd166', '#f472b6'], 'lantern-float': ['#ffb347', '#8b5cf6'], 'sonar-dive': ['#35d9f2', '#a3e635'],
  'star-pinball': ['#8b5cf6', '#35d9f2'], 'wave-ride': ['#35d9f2', '#ffd166'], 'parry-blade': ['#f472b6', '#ffd166'], 'skip-rope': ['#35d9f2', '#ffd166'], 'flip-cakes': ['#ffd166', '#f472b6'], 'shadow-fit': ['#8b5cf6', '#35d9f2'], 'code-crack': ['#ffd166', '#35d9f2'], 'isle-tiles': ['#a3e635', '#35d9f2'], 'wisp-herd': ['#35d9f2', '#ffd166'], 'spark-show': ['#f472b6', '#ffd166'],
  'span-craft': ['#ffd166', '#f472b6'], 'topple-path': ['#ffd166', '#35d9f2'], 'rune-deck': ['#8b5cf6', '#ffd166'], 'lander-hop': ['#8b5cf6', '#a3e635'], 'wall-climb': ['#a3e635', '#35d9f2'], 'puck-duel': ['#35d9f2', '#ffd166'], 'word-ladder': ['#8b5cf6', '#ffd166'], 'hive-run': ['#ffd166', '#f472b6'], 'baton-beat': ['#8b5cf6', '#35d9f2'], 'belt-bento': ['#f472b6', '#35d9f2'],
  'clue-sweep': ['#35d9f2', '#ffd166'], 'pixel-logic': ['#ffd166', '#8b5cf6'], 'juggle-act': ['#ffd166', '#8b5cf6'], 'orb-shot': ['#35d9f2', '#8b5cf6'], 'cue-break': ['#35d9f2', '#f472b6'], 'sneak-steps': ['#ffd166', '#35d9f2'], 'lane-siege': ['#35d9f2', '#f472b6'], 'scoop-stack': ['#f472b6', '#ffd166'], 'boomerang-arc': ['#35d9f2', '#f472b6'], 'tilt-maze': ['#35d9f2', '#8b5cf6'],
  'mortar-lob': ['#ffd166', '#a3e635'], 'peak-cards': ['#35d9f2', '#8b5cf6'], 'word-wheel': ['#f472b6', '#35d9f2'], 'pair-pile': ['#ffd166', '#8b5cf6'], 'drop-four': ['#35d9f2', '#f472b6'], 'snow-roll': ['#35d9f2', '#a3e635'], 'tangram-fit': ['#35d9f2', '#ffd166'], 'junction-lights': ['#35d9f2', '#a3e635'], 'trick-bike': ['#ffd166', '#35d9f2'], 'twin-scenes': ['#35d9f2', '#f472b6'],
  'extra-stack': ['#ffd36d', '#7c5cff'], 'extra-orbit': ['#68e0df', '#ff777e'], 'extra-gravity': ['#ff777e', '#68e0df'], 'extra-memory': ['#2f7bff', '#ffb347'],
  'extra-pour': ['#22d3ee', '#38d996'], 'extra-gate': ['#88e8ab', '#ffd36d'], 'extra-maze': ['#68e0df', '#ffb347'], 'extra-echo': ['#7c5cff', '#ffd36d'],
  'extra-color': ['#f26778', '#5a9cf0'], 'extra-second': ['#ffd36d', '#7c5cff']
};
const accentStyle = slug => { const a = ACCENT[slug] || ['#8b5cf6', '#35d9f2']; return `--game-accent:${a[0]};--game-accent-2:${a[1]}`; };

/* Where each game already keeps its best score (read-only here). */
function bestOf(slug) {
  const classic = { snake: 'tinyarcade_snake_best', 'fruit-slice': 'tinyarcade_fruit_best', breaker: 'tinyarcade_breaker_best', memory: 'tinyarcade_memory_best' };
  if (slug === 'memory') return { key: classic.memory, label: 'Best (fewest moves)' };
  if (classic[slug]) return { key: classic[slug], label: 'Your best' };
  if (slug.startsWith('extra-')) return { key: 'tinyArcadeExtra.best.' + slug.slice(6), label: 'Your best' };
  return { key: 'tinyarcade_' + slug + '_best', label: 'Your best' };
}

const dirOf = g => g.url.split('/')[0];          // 'games' | 'extra'
const canonical = g => `${SITE}/${g.url}`;
const shareImage = g => `${SITE}/img/share/${g.slug}.png`;
function href(fromDir, g) {
  const [dir, file] = g.url.split('/');
  return dir === fromDir ? file : `../${dir}/${file}`;
}

/* Four related games: same first category first, then any shared category,
   then the rest; ties go to the games that follow this one in the list. */
function related(slug, n = 4) {
  const list = CAT.games, i = list.findIndex(g => g.slug === slug), me = list[i];
  const rank = g => g.cats[0] === me.cats[0] ? 0 : g.cats.some(c => me.cats.includes(c)) ? 1 : 2;
  return list.map((g, k) => ({ g, r: rank(g), d: (k - i + list.length) % list.length }))
    .filter(x => x.g.slug !== slug)
    .sort((a, b) => a.r - b.r || a.d - b.d)
    .slice(0, n).map(x => x.g);
}

const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8Z"/></svg>';
const FS_BTN = '<button class="hud-btn gp-fs" type="button" data-fullscreen aria-label="Fullscreen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/></svg><span class="fs-label">Fullscreen</span></button>';

function crumbs(name, idAttr) {
  return `<nav class="gp-crumbs" aria-label="Breadcrumb"><ol>
<li><a href="../index.html">Home</a></li>
<li><a href="../index.html#explore">Explore games</a></li>
<li><span aria-current="page"${idAttr || ''}>${esc(name)}</span></li>
</ol></nav>`;
}

function metaItems(g) {
  const b = bestOf(g.slug);
  return catLabels(g).map(c => `<li class="gp-cat">${esc(c)}</li>`).join('') +
    `<li class="gp-best is-empty" data-best-key="${esc(b.key)}"><span>${esc(b.label)}</span> <b>—</b></li>`;
}

/* The page header. opts.ids adds the ids extra/app.js updates on the hub;
   opts.tag is extra markup after the h1 (the Extra games' own tag);
   slug null: an empty header (the Extra hub's game view, filled by app.js). */
function head(slug, opts = {}) {
  const g = slug ? bySlug(slug) : { slug: '', title: '', desc: '' }, ids = !!opts.ids;
  return `<!-- gp:head -->
${crumbs(g.title, ids ? ' id="crumbGame"' : '')}
<div class="game-head gp-head">
<div class="gp-head-main">
<div class="game-title"><h1${ids ? ' id="gameTitle"' : ''}>${esc(g.title)}</h1>${opts.tag || ''}</div>
<p class="gp-desc"${ids ? ' id="gameDesc"' : ''}>${esc(g.desc)}</p>
<ul class="gp-meta"${ids ? ' id="gameMeta"' : ''} aria-label="Game details">${slug ? metaItems(g) : ''}</ul>
</div>
<div class="game-actions"><button class="fav-btn" type="button" data-fav="${g.slug}" aria-pressed="false" aria-label="Add to favourites">${STAR}</button></div>
</div>
<!-- /gp:head -->`;
}

function relatedItems(slug) {
  const from = dirOf(bySlug(slug));
  return related(slug).map(o => `<li><a class="gp-rel" href="${href(from, o)}"><span class="gp-rel-art"><img src="../img/thumb/${o.slug}.jpg" alt="" width="320" height="168" loading="lazy" decoding="async"></span><span class="gp-rel-body"><span class="gp-rel-name">${esc(o.title)}</span><span class="gp-rel-cat">${esc(catLabels(o)[0])}</span></span></a></li>`).join('\n');
}

/* Related games + back link. opts.note: extra HTML under the cards. */
function relatedBlock(slug, opts = {}) {
  return `<!-- gp:related -->
<section class="gp-related" aria-labelledby="gpRelatedTitle" data-reveal>
<div class="gp-related-head"><h2 id="gpRelatedTitle">More games like this</h2><a class="gp-back" href="../index.html#explore"><span aria-hidden="true">←</span> Back to the arcade</a></div>
<ul class="gp-related-grid"${opts.ids ? ' id="relatedGrid"' : ''}>
${slug ? relatedItems(slug) : ''}
</ul>${opts.note ? '\n' + opts.note : ''}
</section>
<!-- /gp:related -->`;
}

function breadcrumbLd(name, url) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Explore games', item: SITE + '/#explore' },
    { '@type': 'ListItem', position: 3, name, item: url }
  ] };
}
/* JSON-LD for a game page. description: the page's own meta description. */
function ld(slug, description) {
  const g = bySlug(slug), url = canonical(g);
  const game = { '@context': 'https://schema.org', '@type': 'VideoGame', name: g.title, url, description,
    genre: catLabels(g), gamePlatform: 'Web browser', applicationCategory: 'Game', isAccessibleForFree: true, image: shareImage(g) };
  return `<!-- gp:ld -->
<script type="application/ld+json">${json(breadcrumbLd(g.title, url))}</script>
<script type="application/ld+json">${json(game)}</script>
<!-- /gp:ld -->`;
}
function hubLd(name, url) {
  return `<!-- gp:ld -->
<script type="application/ld+json">${json(breadcrumbLd(name, url))}</script>
<!-- /gp:ld -->`;
}

/* window.TAGamePage: paintBest() fills every [data-best-key] from storage
   (read-only); over(overlayEl, isBest) is called by the game scripts when
   their game-over card shows: a count-up on a decorative copy of its first
   number (the game's own element keeps its value) and a glow when the game
   itself reports a new best. Presentation only. */
const SCRIPT = `<!-- gp:script -->
<script>(function(){var P=window.TAGamePage={};
P.paintBest=function(){var els=document.querySelectorAll('[data-best-key]');for(var i=0;i<els.length;i++){var el=els[i],v=0;try{v=parseFloat(localStorage.getItem(el.getAttribute('data-best-key')))||0;}catch(e){}var b=el.querySelector('b');if(b)b.textContent=v>0?String(v):'\\u2014';el.classList.toggle('is-empty',!(v>0));}};
P.over=function(ov,isBest){if(!ov)return;ov.classList.toggle('is-best',!!isBest);var b=ov.querySelector('.ov-stats b:not(.gp-count)'),M=window.TAMotion,t=b?b.textContent.trim():'',box=b&&b.parentNode,c=box&&box.querySelector('.gp-count');
if(b&&M&&M.countTo&&!M.reduced()&&/^\\d+$/.test(t)&&+t>0){if(!c){c=document.createElement('b');c.className='gp-count';c.setAttribute('aria-hidden','true');box.insertBefore(c,b);}box.classList.add('gp-has-count');c.textContent='0';M.countTo(c,+t,Math.min(1100,420+(+t)*4));}
else if(c){box.classList.remove('gp-has-count');c.parentNode.removeChild(c);}P.paintBest();};
P.paintBest();})();</script>
<!-- /gp:script -->`;

/* Replace the one <!-- gp:NAME --> block in html, or throw. */
function region(html, name, block) {
  const re = new RegExp(`<!-- gp:${name} -->[\\s\\S]*?<!-- /gp:${name} -->`, 'g');
  const n = (html.match(re) || []).length;
  if (n !== 1) throw new Error(`expected one gp:${name} block, found ${n}`);
  return html.replace(re, () => block);
}

module.exports = { ROOT, SITE, V, esc, CAT, bySlug, catLabels, accentStyle, bestOf, metaItems, relatedItems, head, crumbs, relatedBlock, ld, hubLd, SCRIPT, FS_BTN, STAR, region, json };
