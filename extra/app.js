'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const homeView = $('#homeView');
const gameView = $('#gameView');
const gameGrid = $('#extraGrid');
const stageEl = $('#stage');
const areaEl = $('#extraArea');
const playfield = $('#playfield');
const controls = $('#gameControls');
const messageEl = $('#gameMessage');
const scoreValue = $('#score');
const bestValue = $('#best');
const levelStat = $('#levelStat');
const levelName = $('#levelName');
const levelValue = $('#level');
const timeStat = $('#timeStat');
const timeValue = $('#time');
/* extra/<id>.html pages set <body data-game="<id>"> and boot straight into
   that game; extra/index.html (the hub) has no data-game. */
const BOOT_ID = document.body.getAttribute('data-game') || '';
const HUB_TITLE = document.title;

/* name, tag, desc and how are also read by tools/build-extra-pages.js.
   level: the HUD label for setLevel(), or '' to hide that stat. */
const games = [
  { id:'stack', tip:'Tap to drop the sliding block. Only the overlap stays, so line it up.', icon:'▰', name:'Stack Snap', tag:'TIMING', tagClass:'', level:'', desc:'Drop each block cleanly. One imperfect landing can end the tower.', psychology:'Mastery and visible progress',
    how:['A block slides left and right above the tower. Tap or click the game area to drop it.', 'Only the part that overlaps the block below stays, so a sloppy drop leaves you a narrower block for the next floor.', 'Each block you land scores a point and makes the next one slide faster. If a block barely touches the tower, the tower falls and the round ends.'] },
  { id:'orbit', tip:'Tap to jump between the two rings. Dodge the red stars on your ring.', icon:'◉', name:'Orbit Switch', tag:'REFLEX', tagClass:'violet', level:'', desc:'Switch orbital lanes and slip past incoming hazards.', psychology:'Fast decisions and anticipation',
    how:['Your glowing dot circles the core on one of two rings. Tap or click the game area to jump between the inner and outer ring.', 'A blinking ring warns where a red star is about to appear. Once it turns solid, touching it on your ring ends the run, so switch early. Stars fade away after a while.', 'Every 12 seconds a new wave starts: the orbit gets faster and more stars can be out at once. Your score grows with every tenth of a second you survive.'] },
  { id:'gravity', tip:'Tap or press Space to flip between floor and ceiling. Stay on the clear side.', icon:'⇅', name:'Gravity Flip', tag:'ACTION', tagClass:'', level:'', desc:'Run between floor and ceiling. Flip gravity before the next obstacle.', psychology:'Simple controls, rising challenge',
    how:['Your ball runs on its own along the floor or the ceiling. Tap the game area, or press Space or the Up arrow, to flip to the other side.', 'Red spiked blocks scroll in from the right on one side at a time. Be on the clear side when each one reaches you.', 'The run starts slow. Every 200 points you shift up a gear: the blocks come faster and closer together.'] },
  { id:'memory', tip:'Watch the pads light up, then tap them back in the same order.', icon:'▦', name:'Memory Pulse', tag:'MEMORY', tagClass:'amber', level:'Round', desc:'Watch the sequence, then repeat it without missing a beat.', psychology:'Working memory and streaks',
    how:['Four coloured pads light up in a sequence, starting with three lights. When the message says it is your turn, tap the pads in the same order.', 'Every correct sequence adds one more light and 10 points.', 'One wrong pad ends the game, so take your time and replay the whole pattern in your head.'] },
  { id:'pour', tip:'Hold the button to pour. Let go while the level is inside the green band.', icon:'▥', name:'Perfect Pour', tag:'PRECISION', tagClass:'blue', level:'Glass', desc:'Hold to fill. Release inside the target zone without overflowing.', psychology:'Anticipation and precise feedback',
    how:['Press and hold the Hold to pour button to fill the glass, and let go when the level is inside the green target band.', 'A pour that lands closer to the middle of the band scores more, up to 100 points. Each new glass pours faster and has a thinner band, and from glass 6 the band drifts up and down.', 'Letting go below the band, past it, or holding until the glass overflows ends the round.'] },
  { id:'gate', tip:'Tap when the gold pointer is inside the green opening at the top.', icon:'◌', name:'Gatekeeper', tag:'TIMING', tagClass:'', level:'', desc:'Tap when the moving pointer enters the opening. The gap keeps shrinking.', psychology:'Skill growth and focused attention',
    how:['A pointer sweeps around the ring. Tap or click the game area while it is inside the green opening at the top.', 'Each hit scores a point, but the opening gets smaller and the pointer gets faster.', 'Tapping while the pointer is outside the opening ends the game.'] },
  { id:'maze', tip:'Reach the gold star with the arrows, W A S D or the pad. You have 60 seconds.', icon:'⌘', name:'Maze Dash', tag:'PUZZLE', tagClass:'amber', level:'Maze', desc:'Find the exit through a fresh maze. Use the shortest route you can.', psychology:'Autonomy and problem solving',
    how:['You have 60 seconds to clear as many mazes as you can. Move with the arrow keys, W A S D, or the on-screen pad.', 'Start in the top-left corner and reach the gold star in the bottom-right. Walls block your way, so plan the route.', 'Each exit is worth 100 points minus 2 for every move, with at least 20 points per maze, and a new maze appears right away.'] },
  { id:'echo', tip:'One tile glows for a moment. Remember it, then tap where it was.', icon:'✦', name:'Echo Hunt', tag:'MEMORY', tagClass:'amber', level:'Level', desc:'Remember the tile that flashed, then find it in a larger grid.', psychology:'Visual recall and gradual learning',
    how:['One tile in the grid glows for a moment. After it fades, tap the tile where it was.', 'Each correct find scores 10 points. The grid grows from 3 by 3 up to 5 by 5 and the glow gets shorter.', 'Tapping the wrong tile ends the game.'] },
  { id:'color', tip:'Read the rule and tap every circle that fits it. 30 seconds, 3 lives.', icon:'●', name:'Color Rule', tag:'FOCUS', tagClass:'violet', level:'', desc:'Follow the changing rule. Tap the right colors and protect your lives.', psychology:'Attention and cognitive flexibility',
    how:['The rule above the board says either tap only one color, or tap everything except one color. Tap every circle that fits the rule.', 'Each right circle scores 5 points. Clear them all and a new board appears with a new rule.', 'A wrong circle costs one of your three lives. The game ends when the 30 seconds run out or you lose all three lives.'] },
  { id:'second', tip:'Hold the button, then let go when you feel the target time has passed.', icon:'◷', name:'One-Second Hero', tag:'INSTINCT', tagClass:'blue', level:'Attempt', desc:'Estimate the target time by feel. Five attempts, one personal best.', psychology:'Self-challenge and measurable improvement',
    how:['Each attempt shows a target time between 0.80 and 1.60 seconds. Press and hold the button, or the Space key, and release when you think that much time has passed.', 'No clock appears while you hold. Within 0.07 seconds of the target scores 100 points, then 75, 50 or 25 as you get further off.', 'You get five attempts per game, and your total is your score.'] }
];

const IS_GAME_PAGE = games.some(game => game.id === BOOT_ID);
const isGame = id => games.some(game => game.id === id);
const pageUrl = id => `${id}.html`;
const pageTitle = info => `${info.name} — Play Free Online | Tiny Arcade`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tagLabel = tag => tag.charAt(0) + tag.slice(1).toLowerCase();

let currentGame = null;
let currentScore = 0;
let currentLevel = 1;
let rafId = 0;
let timers = [];
let cleanups = [];
let stopped = false;
/* Start gate: a game builds its board and draws a still first frame, then
   waits on a "Tap to start" card. Nothing moves, no clock runs and no
   sequence plays until that first tap or key (begin()). */
let started = false;
let onBegin = null;
function ready(fn) { onBegin = fn; }

/* ---------- Sound (js/kit.js). Every call is guarded, so the games still
   work if kit.js is missing; repeats of one sound are rate-limited. ---------- */
const sfxLast = {};
/* Browsers only start audio after a tap or key press, so stay silent until
   the first one (Memory Pulse would otherwise try to play at page load). */
let audioArmed = false;
['pointerdown', 'keydown', 'touchstart'].forEach(type => window.addEventListener(type, () => { audioArmed = true; }, true));
function sfx(name, p, gap = 45) {
  if (!audioArmed || !window.TA || !TA.sfx) return;
  const now = performance.now();
  if (now - (sfxLast[name] || -1e9) < gap) return;
  sfxLast[name] = now;
  TA.sfx(name, p);
}
function tone(o, key = 'tone', gap = 30) {
  if (!audioArmed || !window.TA || !TA.tone) return;
  const now = performance.now();
  if (now - (sfxLast[key] || -1e9) < gap) return;
  sfxLast[key] = now;
  try { TA.tone(o); } catch (_) {}
}
function buzz(ms) { if (window.TA && TA.buzz) TA.buzz(ms); }

function schedule(fn, ms) {
  const id = window.setTimeout(() => {
    timers = timers.filter(item => item !== id);
    if (!stopped) fn();
  }, ms);
  timers.push(id);
  return id;
}
function listen(target, event, handler, options) {
  target.addEventListener(event, handler, options);
  cleanups.push(() => target.removeEventListener(event, handler, options));
}
function stopLoops() {
  stopped = true;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  timers.forEach(clearTimeout);
  timers = [];
  cleanups.forEach(fn => fn());
  cleanups = [];
}
function setMessage(text) { messageEl.textContent = text; }
function setScore(value) {
  currentScore = Math.max(0, Math.floor(value));
  scoreValue.textContent = String(currentScore);
}
function setLevel(value) {
  currentLevel = Math.max(1, Math.floor(value));
  levelValue.textContent = String(currentLevel);
}
function setTime(seconds) { timeValue.textContent = `${Math.max(0, Math.ceil(seconds))}s`; }
function bestKey(id) { return `tinyArcadeExtra.best.${id}`; }
function getBest(id) {
  try { return Number(localStorage.getItem(bestKey(id))) || 0; } catch (_) { return 0; }
}
function saveBest(id, value) {
  const old = getBest(id);
  if (value > old) {
    try { localStorage.setItem(bestKey(id), String(value)); } catch (_) { /* Storage may be unavailable. */ }
    return value;
  }
  return old;
}

/* "How to play" and the related-games line; tools/build-extra-pages.js
   writes the same markup into each game's own page. */
function howHtml(info) { return info.how.map(p => `<p>${esc(p)}</p>`).join(''); }
function relatedHtml(info) {
  const i = games.indexOf(info);
  const others = [1, 2, 3].map(k => games[(i + k) % games.length]);
  const links = others.map(o => `<a href="${pageUrl(o.id)}">${esc(o.name)}</a>`);
  return `${esc(info.name)} is one of 10 Extra games on Tiny Arcade. Try ${links[0]}, ${links[1]} or ${links[2]}, see <a href="./">all 10 Extra games</a>, or go back to the <a href="../index.html#explore">full arcade</a>.`;
}

/* Hub cards are static HTML (copied from the home page by the build);
   here they only get their best scores and in-page navigation. */
function paintCardBests() {
  if (!gameGrid) return;
  gameGrid.querySelectorAll('[data-best]').forEach(el => {
    el.innerHTML = `Best <b>${getBest(el.getAttribute('data-best'))}</b>`;
  });
}
function wantsNewTab(event) {
  return event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}
function linkGameId(a) {
  const m = /^([a-z]+)\.html$/.exec(a.getAttribute('href') || '');
  return m && isGame(m[1]) ? m[1] : '';
}
if (gameGrid) {
  gameGrid.addEventListener('click', event => {
    const a = event.target.closest ? event.target.closest('a[href]') : null;
    if (!a || wantsNewTab(event)) return;
    const id = linkGameId(a);
    if (!id) return;
    event.preventDefault();
    openFromHub(id);
  });
}
/* On the hub, links inside the game view to another Extra game or back to
   the list stay in the page; on a game's own page they are plain links. */
if (!IS_GAME_PAGE && gameView) {
  gameView.addEventListener('click', event => {
    const a = event.target.closest ? event.target.closest('a[href]') : null;
    if (!a || wantsNewTab(event)) return;
    const href = a.getAttribute('href');
    if (href === './') { event.preventDefault(); goHub(); return; }
    const id = linkGameId(a);
    if (!id) return;
    event.preventDefault();
    if (id !== currentGame) openFromHub(id);
  });
}

/* Hub: opening a game pushes extra/<id>.html, so Back returns to the list
   (popstate below) and the address bar holds the game's real page. */
function openFromHub(id) {
  try { history.pushState({ extraGame: id, fromHub: true }, '', pageUrl(id)); } catch (_) {}
  launchGame(id);
  try { window.scrollTo(0, 0); } catch (_) {}
}
function goHub() {
  if (IS_GAME_PAGE) { location.href = './'; return; }
  const state = history.state;
  if (state && state.fromHub) { history.back(); return; } // popstate shows the list
  try { history.replaceState(null, '', './'); } catch (_) {}
  showHome();
}

function showHome() {
  if (!homeView) { location.href = './'; return; }
  stopLoops();
  currentGame = null;
  document.title = HUB_TITLE;
  gameView.hidden = true;
  homeView.hidden = false;
  paintCardBests();
}

function paintFav(slug) {
  const fav = $('#gameView [data-fav]');
  if (!fav) return;
  fav.setAttribute('data-fav', slug);
  let on = false;
  try { const list = JSON.parse(localStorage.getItem('tinyarcade_favs') || '[]'); on = Array.isArray(list) && list.indexOf(slug) > -1; } catch (_) {}
  fav.setAttribute('aria-pressed', on ? 'true' : 'false');
  fav.setAttribute('aria-label', on ? 'Remove from favourites' : 'Add to favourites');
}

/* Hub only: the shared game-page header (description, categories, your
   best), accent colour and related cards for the game just opened, from the
   #gpData block the build writes. Game pages have them written in. */
let pageData = null;
function paintPageInfo(info) {
  if (!IS_GAME_PAGE) {
    if (!pageData) { try { pageData = JSON.parse(($('#gpData') || {}).textContent || '{}'); } catch (_) { pageData = {}; } }
    const d = pageData[info.id];
    const crumb = $('#crumbGame'), desc = $('#gameDesc'), meta = $('#gameMeta'), grid = $('#relatedGrid');
    if (crumb) crumb.textContent = info.name;
    if (d) {
      gameView.setAttribute('style', d.style);
      if (desc) desc.textContent = d.desc;
      if (meta) meta.innerHTML = d.meta;
      if (grid) grid.innerHTML = d.related;
    }
  }
  if (window.TAGamePage) window.TAGamePage.paintBest();
}

function launchGame(id) {
  stopLoops();
  stopped = false;
  const info = games.find(game => game.id === id);
  if (!info) return showHome();
  currentGame = id;
  try {
    var list = JSON.parse(localStorage.getItem('tinyarcade_recent') || '[]');
    if (!Array.isArray(list)) list = [];
    var slug = 'extra-' + id;
    var at = list.indexOf(slug);
    if (at > -1) list.splice(at, 1);
    list.unshift(slug);
    localStorage.setItem('tinyarcade_recent', JSON.stringify(list.slice(0, 4)));
  } catch (_) {}
  setScore(0);
  setLevel(1);
  levelName.textContent = info.level || 'Level';
  levelStat.hidden = !info.level;
  timeStat.hidden = id !== 'maze';
  setTime(60);
  document.title = pageTitle(info);
  if (homeView) homeView.hidden = true;
  gameView.hidden = false;
  bestValue.textContent = String(getBest(id));
  $('#gameTitle').textContent = info.name;
  const tag = $('#gameTag');
  tag.textContent = tagLabel(info.tag);
  tag.className = `tag${info.tagClass ? ' ' + info.tagClass : ''}`;
  stageEl.setAttribute('aria-label', `${info.name} game area`);
  areaEl.setAttribute('data-extra', id);
  $('#howtoBody').innerHTML = howHtml(info);
  $('#relatedText').innerHTML = relatedHtml(info);
  paintPageInfo(info);
  paintFav('extra-' + id);
  areaEl.querySelectorAll('.extra-over, .extra-start').forEach(el => el.remove());
  started = false;
  onBegin = null;

  playfield.innerHTML = '';
  controls.innerHTML = '';
  setMessage('Ready?');
  const start = {
    stack: gameStackSnap,
    orbit: gameOrbitSwitch,
    gravity: gameGravityFlip,
    memory: gameMemoryPulse,
    pour: gamePerfectPour,
    gate: gameGatekeeper,
    maze: gameMazeDash,
    echo: gameEchoHunt,
    color: gameColorRule,
    second: gameOneSecondHero
  }[id];
  if (start) start();
  showStartCard(info);
}

function showStartCard(info) {
  const card = document.createElement('div');
  card.className = 'overlay extra-start';
  card.innerHTML = `
    <div class="overlay-card">
      <h2>${esc(info.name)}</h2>
      <p>${esc(info.tip)}</p>
      <button class="btn btn-primary btn-lg" type="button" id="xStartBtn">▶ Tap to start</button>
      <p class="keys-hint">Space or Enter also starts</p>
    </div>`;
  areaEl.appendChild(card);
  const begin = event => {
    if (started || stopped) return;
    if (event) { event.preventDefault(); event.stopPropagation(); }
    started = true;
    /* The card fades and stays under the finger until the tap ends, so the
       tap's click cannot land on a pad, dot or button below it. */
    card.classList.add('is-leaving');
    window.setTimeout(() => card.remove(), 260);
    sfx('select', 0, 0);
    if (onBegin) onBegin();
  };
  /* Any tap inside the play area starts (the card covers it), and the
     first tap is used up by the start, so it does not also act in the game. */
  listen(areaEl, 'pointerdown', event => { if (!started) begin(event); }, true);
  listen(window, 'keydown', event => {
    if (started) return;
    // Keys pressed on a link, button or field elsewhere on the page are theirs.
    const tg = event.target;
    if (tg && tg.closest && tg.closest('a, button, input, textarea, select, summary') && !areaEl.contains(tg)) return;
    if (/^(Space|Enter|Arrow\w+|Key[WASD])$/.test(event.code || '') || event.key === ' ' || event.key === 'Enter') begin(event);
  });
  setMessage(info.tip);
}

function finish(reason, score = currentScore, outcome = 'Game over') {
  if (stopped) return;
  const id = currentGame;
  const finalScore = Math.max(0, Math.floor(score));
  const isNewBest = finalScore > getBest(id);
  const best = saveBest(id, finalScore);
  stopLoops();
  bestValue.textContent = String(best);
  // Game-over jingle a beat after the game's own fail sound.
  window.setTimeout(() => sfx(isNewBest ? 'win' : 'lose', 0, 300), 160);
  if (!isNewBest) buzz(40);
  const overlay = document.createElement('div');
  overlay.className = 'overlay extra-over gp-ov-over';
  overlay.innerHTML = `
    <div class="overlay-card">
      <h2>${esc(outcome)}</h2>
      ${isNewBest ? '<p class="x-newbest">New best!</p>' : ''}
      <p>${reason}</p>
      <div class="ov-stats"><span>Score<b>${finalScore}</b></span><span>Your Best<b>${best}</b></span></div>
      <div class="overlay-actions">
        <button class="btn btn-primary" type="button" id="againBtn">↻ Play Again</button>
        <button class="btn btn-ghost" type="button" id="hubBtn">All Extra games</button>
      </div>
    </div>`;
  areaEl.appendChild(overlay);
  if (window.TAGamePage) window.TAGamePage.over(overlay, isNewBest);
  $('#againBtn', overlay).addEventListener('click', () => launchGame(id));
  $('#hubBtn', overlay).addEventListener('click', goHub);
  try { $('#againBtn', overlay).focus({ preventScroll: true }); } catch (_) {}
}

function canvasField(width = 360, height = 440) {
  playfield.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.className = 'canvas-game';
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute('aria-label', 'Interactive game area');
  playfield.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, width, height };
}
function button(label, className = 'secondary-btn') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = label;
  controls.appendChild(btn);
  return btn;
}
function rand(min, max) { return Math.random() * (max - min) + min; }
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/* ---------- Feel: a little canvas particle system for the canvas games,
   and a shake / flash / floating text for the play area (all games). ---------- */
function makeFx() {
  const parts = [], texts = [];
  return {
    burst(x, y, color, n = 14, speed = 150, size = 3) {
      for (let i = 0; i < n && parts.length < 160; i++) {
        const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + Math.random() * 0.35, t: 0, color, size: size * (0.6 + Math.random() * 0.6) });
      }
    },
    ring(x, y, color, r = 40) { parts.push({ ring: true, x, y, r, life: 0.4, t: 0, color }); },
    text(x, y, str, color, size = 16) { texts.push({ x, y, str, color, size, t: 0, life: 0.8 }); },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.t += dt;
        if (p.t >= p.life) { parts.splice(i, 1); continue; }
        if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.93; p.vy *= 0.93; }
      }
      for (let i = texts.length - 1; i >= 0; i--) { texts[i].t += dt; if (texts[i].t >= texts[i].life) texts.splice(i, 1); }
    },
    draw(ctx) {
      parts.forEach(p => {
        const k = 1 - p.t / p.life;
        ctx.globalAlpha = Math.max(0, k);
        if (p.ring) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.3 + 0.7 * (1 - k)), 0, Math.PI * 2); ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.stroke(); }
        else { ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
      });
      texts.forEach(tx => {
        const k = tx.t / tx.life;
        ctx.globalAlpha = Math.max(0, 1 - k * k);
        ctx.fillStyle = tx.color; ctx.font = `800 ${tx.size}px system-ui, sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(tx.str, tx.x, tx.y - k * 26);
      });
      ctx.globalAlpha = 1;
    }
  };
}
/* Play-area feel through the Web Animations API (skipped where a browser
   has none): a shake and red edge on a miss, a green glow on a success. */
function anim(el, frames, opts) { try { if (el && el.animate) return el.animate(frames, opts); } catch (_) {} return null; }
function edgeFlash(color) {
  const el = document.createElement('div');
  el.className = 'x-edge';
  el.style.boxShadow = `inset 0 0 0 3px ${color}, inset 0 0 42px ${color}`;
  playfield.appendChild(el);
  anim(el, [{ opacity: 0.95 }, { opacity: 0 }], { duration: 480, easing: 'ease-out', fill: 'forwards' });
  schedule(() => el.remove(), 520);
}
function reducedMotion() {
  try { return document.documentElement.classList.contains('reduce-motion') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (_) { return false; }
}
function feelMiss() {
  if (!reducedMotion()) anim(playfield, [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(0)' }], { duration: 380, easing: 'ease-out' });
  edgeFlash('rgba(242,103,120,.75)'); buzz(60);
}
function feelGood() { edgeFlash('rgba(136,232,171,.45)'); }
function spotOf(near) {
  if (near && near.getBoundingClientRect && playfield.getBoundingClientRect) {
    const a = near.getBoundingClientRect(), b = playfield.getBoundingClientRect();
    if (b.width > 0) return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2];
  }
  return null;
}
/* Floating text over a DOM game, near an element (or the middle). */
function floatText(str, color = '#88e8ab', near = null) {
  const el = document.createElement('div');
  el.className = 'x-float';
  el.textContent = str;
  el.style.color = color;
  const at = spotOf(near);
  if (at) { el.style.left = `${at[0]}px`; el.style.top = `${at[1]}px`; }
  playfield.appendChild(el);
  anim(el, [
    { opacity: 0, transform: 'translate(-50%, -30%) scale(0.8)' },
    { opacity: 1, transform: 'translate(-50%, -70%) scale(1.08)', offset: 0.15 },
    { opacity: 0, transform: 'translate(-50%, -190%) scale(1)' }
  ], { duration: 850, easing: 'ease-out', fill: 'forwards' });
  schedule(() => el.remove(), 900);
}
/* A small spark burst made of DOM dots, for the DOM games. */
function domBurst(color = '#88e8ab', near = null, n = 10) {
  const at = spotOf(near);
  for (let i = 0; i < n; i++) {
    const d = document.createElement('span');
    d.className = 'x-spark';
    const ang = (i / n) * Math.PI * 2 + Math.random() * 0.4, dist = 34 + Math.random() * 30;
    if (at) { d.style.left = `${at[0]}px`; d.style.top = `${at[1]}px`; }
    d.style.background = color; d.style.color = color;
    playfield.appendChild(d);
    anim(d, [
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
      { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(0.4)` }
    ], { duration: 600, easing: 'ease-out', fill: 'forwards' });
    schedule(() => d.remove(), 650);
  }
}

// 1. Stack Snap — timing, clean overlaps and visible mastery.
function gameStackSnap() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  setMessage('Tap or click to drop the moving block. Keep the overlap.');
  let baseX = 90, baseW = 180, score = 0, x = 0, direction = 1, speed = 145;
  let last = performance.now(), dying = false;
  const fx = makeFx();
  const layers = [{ x: baseX, w: baseW, y: 405 }];
  let activeY = 382;
  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < 28; i++) {
      const sx = (i * 73 + 19) % W, sy = (i * 47 + 23) % H;
      ctx.fillStyle = 'rgba(173,205,255,.22)'; ctx.fillRect(sx, sy, 2, 2);
    }
    const shift = Math.max(0, 270 - activeY);
    ctx.fillStyle = '#273b5c'; ctx.fillRect(55, 426 + shift, 250, 12);
    layers.forEach((layer, index) => {
      const y = layer.y + shift;
      if (y > -30 && y < H + 30) {
        ctx.fillStyle = index % 2 ? '#7e8cff' : '#58c9c4';
        ctx.fillRect(layer.x, y, layer.w, 19);
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(layer.x, y, layer.w, 3);
      }
    });
    if (!dying) {
      ctx.fillStyle = '#ffd36d'; ctx.fillRect(x, activeY + shift, baseW, 19);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, activeY + shift, baseW, 3);
    }
    ctx.save(); ctx.translate(0, shift); fx.draw(ctx); ctx.restore();
    ctx.fillStyle = '#aab9d1'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(score ? `FLOOR ${score}` : 'DROP THE BLOCK', W / 2, 28);
  }
  function drop() {
    const previous = layers[layers.length - 1];
    const left = Math.max(x, previous.x);
    const right = Math.min(x + baseW, previous.x + previous.w);
    const overlap = right - left;
    if (overlap < 8) {
      sfx('hit'); dying = true;
      fx.burst(x + baseW / 2, activeY + 10, '#ff777e', 22, 190, 4); feelMiss();
      schedule(() => finish(`The tower lost its balance at floor ${score + 1}. Line the block up over the one below.`, currentScore, 'Tower fell'), 520);
      return;
    }
    // A near-exact landing gets a rising "perfect" chime; others a soft thud.
    if (overlap >= Math.min(baseW, previous.w) - 3) {
      perfects++; sfx('combo', Math.min(13, perfects));
      fx.burst(left + overlap / 2, activeY + 10, '#ffd36d', 16, 170, 3); fx.text(left + overlap / 2, activeY - 6, perfects > 1 ? `PERFECT x${perfects}` : 'PERFECT', '#ffd36d', 15);
    } else {
      perfects = 0; sfx('land'); sfx('pop', Math.min(13, Math.floor(score / 3)));
      fx.burst(previous.x < x ? right : left, activeY + 10, '#9fb2d0', 7, 110, 3);
    }
    baseX = left; baseW = overlap; score += 1; setScore(score);
    layers.push({ x: baseX, w: baseW, y: activeY });
    activeY -= 23;
    x = direction > 0 ? -baseW : W;
    speed = Math.min(360, speed + 10);
    draw();
  }
  let lastDrop = 0, perfects = 0;
  listen(canvas, 'pointerdown', event => {
    event.preventDefault();
    if (!started || dying) return;
    const now = performance.now();
    if (now - lastDrop < 120) return;
    lastDrop = now;
    drop();
  });
  function loop(now) {
    const dt = Math.min(.04, (now - last) / 1000); last = now;
    fx.update(dt);
    if (!dying) {
      x += direction * speed * dt;
      if (x + baseW >= W) { x = W - baseW; direction = -1; }
      if (x <= 0) { x = 0; direction = 1; }
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }
  x = (W - baseW) / 2; draw();
  ready(() => { last = performance.now(); x = 0; rafId = requestAnimationFrame(loop); });
}

// 2. Orbit Switch — anticipation, lane switching and readable danger.
/* Waves of 12 seconds. Wave 1 is gentle (slow orbit, at most three stars,
   each one blinks in as a hollow warning before it turns solid). Each wave
   speeds the orbit a little and allows more stars. Stars never sit on both
   rings at nearly the same angle, and that safe gap grows with the speed,
   so there is always time to switch. Stars fade away after a while. */
const ORBIT_WAVE = 12;
function orbitWave(k) {
  return {
    speed: Math.min(3.4, 1.5 + 0.14 * (k - 1)),           // rad/s, still rising after the star count caps
    every: Math.max(0.5, 1.85 - 0.17 * (k - 1)),           // s between stars
    max: Math.min(12, 3 + Math.round(1.3 * (k - 1))),
    life: 5.5 + 0.5 * k
  };
}
function gameOrbitSwitch() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  const cx = W / 2, cy = H / 2, rings = [86, 143];
  const WARN = 0.65, FADE = 0.45, HIT = 0.13;
  let angle = -Math.PI / 2, lane = 0, elapsed = 0, spawn = -0.6, last = performance.now();
  let wave = 1, waveT = 0, dying = false, laneY = 0, tPulse = 0;
  const hazards = [], trail = [], fx = makeFx();
  const stars = Array.from({ length: 40 }, (_, i) => ({ x: (i * 97 + 13) % W, y: (i * 61 + 29) % H, s: 0.6 + (i % 3) * 0.5, ph: i }));
  function lethal(h) { return h.age >= WARN && h.age < h.life; }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    stars.forEach(st => { ctx.globalAlpha = 0.25 + 0.25 * Math.sin(tPulse * 1.5 + st.ph); ctx.fillStyle = '#c7d3ff'; ctx.fillRect(st.x, st.y, st.s, st.s); });
    ctx.globalAlpha = 1;
    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
    core.addColorStop(0, 'rgba(139,92,246,.55)'); core.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ecff'; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${wave}`, cx, cy - 2);
    ctx.fillStyle = '#9fb2d0'; ctx.font = '700 11px system-ui';
    ctx.fillText(`${elapsed.toFixed(1)}s`, cx, cy + 14);
    rings.forEach((r, i) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = i === lane ? 'rgba(53,217,242,.35)' : 'rgba(160,190,235,.16)'; ctx.lineWidth = i === lane ? 3 : 2; ctx.stroke(); });
    hazards.forEach(h => {
      const r = rings[h.lane], hx = cx + Math.cos(h.a) * r, hy = cy + Math.sin(h.a) * r;
      const fade = h.age > h.life ? Math.max(0, 1 - (h.age - h.life) / FADE) : 1;
      ctx.save(); ctx.translate(hx, hy); ctx.globalAlpha = fade;
      if (h.age < WARN) {
        // Warning: a hollow blinking ring where a star is about to appear.
        ctx.globalAlpha = 0.45 + 0.45 * Math.sin(h.age * 26);
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.strokeStyle = '#ff9aa0'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.rotate(h.age * 3);
        ctx.beginPath();
        for (let k = 0; k < 10; k++) { const rr = k % 2 ? 5 : 12, an = k * Math.PI / 5; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        ctx.closePath(); ctx.fillStyle = '#ff777e'; ctx.shadowColor = '#ff777e'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
      }
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    trail.forEach((p, i) => { ctx.globalAlpha = (i + 1) / trail.length * 0.35; ctx.beginPath(); ctx.arc(p.x, p.y, 3 + i * 0.4, 0, Math.PI * 2); ctx.fillStyle = '#35d9f2'; ctx.fill(); });
    ctx.globalAlpha = 1;
    if (!dying) {
      const r = rings[0] + (rings[1] - rings[0]) * laneY;
      const px = cx + Math.cos(angle) * r, py = cy + Math.sin(angle) * r;
      ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fillStyle = '#68e0df'; ctx.shadowColor = '#68e0df'; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(px - 2, py - 2, 3, 0, Math.PI * 2); ctx.fillStyle = '#e8fffe'; ctx.fill();
    }
    fx.draw(ctx);
    if (waveT < 1.4 && wave > 1) {
      ctx.globalAlpha = Math.min(1, (1.4 - waveT) * 2);
      ctx.fillStyle = '#ffd36d'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(`WAVE ${wave}`, cx, 34);
      ctx.fillStyle = '#c7d3e8'; ctx.font = '700 12px system-ui';
      ctx.fillText('Faster orbit, more stars', cx, 52);
      ctx.globalAlpha = 1;
    } else if (elapsed < 4 && started) {
      ctx.fillStyle = '#c7d3e8'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('Tap to switch rings', cx, 30);
    }
  }
  listen(canvas, 'pointerdown', e => {
    e.preventDefault();
    if (!started || dying) return;
    lane = 1 - lane;
    // Outer ring a fifth lower than the inner one, so each lane has its own pitch.
    tone(lane ? { f: 520, f2: 390, d: 0.07, type: 'triangle', v: 0.13 } : { f: 390, f2: 585, d: 0.07, type: 'triangle', v: 0.13 }, 'orbit', 60);
  });
  let lastMark = 0;
  function trySpawn(cfg) {
    const live = hazards.filter(h => h.age < h.life).length;
    if (live >= cfg.max) return;
    const gap = 0.3 + 0.42 * cfg.speed; // keeps a switch window of about 0.4 s
    for (let tries = 0; tries < 8; tries++) {
      // Far enough ahead that a star is solid at least 0.9 rad before you reach it.
      const near = WARN * cfg.speed + 0.9;
      const cand = { lane: Math.random() < .5 ? 0 : 1, a: (angle + rand(near, near + 2)) % (Math.PI * 2), age: 0, life: cfg.life };
      const clash = hazards.some(h => h.age < h.life + FADE && h.lane !== cand.lane && Math.abs(wrapAngle(h.a - cand.a)) < gap);
      const stacked = hazards.some(h => h.age < h.life + FADE && h.lane === cand.lane && Math.abs(wrapAngle(h.a - cand.a)) < 0.35);
      if (!clash && !stacked) { hazards.push(cand); return; }
    }
  }
  function loop(now) {
    const dt = Math.min(.04, (now - last) / 1000); last = now; tPulse += dt;
    fx.update(dt);
    if (dying) { draw(); rafId = requestAnimationFrame(loop); return; }
    elapsed += dt; waveT += dt; spawn += dt;
    const k = 1 + Math.floor(elapsed / ORBIT_WAVE);
    if (k > wave) {
      wave = k; waveT = 0; sfx('power');
      fx.ring(cx, cy, '#ffd36d', 150); fx.burst(cx, cy, '#ffd36d', 18, 160, 3);
    }
    const cfg = orbitWave(wave);
    angle = (angle + dt * cfg.speed) % (Math.PI * 2);
    laneY += ((lane ? 1 : 0) - laneY) * Math.min(1, dt * 22);
    if (spawn > cfg.every) { spawn = 0; trySpawn(cfg); }
    hazards.forEach(h => { h.age += dt; });
    for (let i = hazards.length - 1; i >= 0; i--) if (hazards[i].age > hazards[i].life + FADE) hazards.splice(i, 1);
    const r = rings[0] + (rings[1] - rings[0]) * laneY;
    trail.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
    if (trail.length > 9) trail.shift();
    setScore(Math.floor(elapsed * 10));
    const hit = hazards.find(h => lethal(h) && h.lane === lane && Math.abs(wrapAngle(h.a - angle)) < HIT);
    if (hit) {
      sfx('hit'); dying = true;
      const px = cx + Math.cos(angle) * rings[lane], py = cy + Math.sin(angle) * rings[lane];
      fx.burst(px, py, '#68e0df', 20, 200, 4); fx.burst(px, py, '#ff777e', 14, 160, 3); feelMiss();
      schedule(() => finish(`A star caught you in wave ${wave} after ${elapsed.toFixed(1)} seconds. Switch as soon as you see the warning ring.`, currentScore, 'Orbit broken'), 560);
    } else {
      const mark = Math.floor(elapsed / 10); // a chime every 10 seconds survived
      if (mark > lastMark) { lastMark = mark; sfx('coin', Math.min(13, mark)); }
    }
    draw(); rafId = requestAnimationFrame(loop);
  }
  draw();
  ready(() => { last = performance.now(); rafId = requestAnimationFrame(loop); });
}

// 3. Gravity Flip — one-button action with alternating safe lanes.
/* Speed rises in steps: every 200 points (2,000 px) the run goes up a
   gear with a callout. Gear 1 starts slow with wide gaps; blocks come
   closer and faster each gear, past the old 310 px/s cap, so a run ends. */
function gravityGear(k) {
  return {
    speed: Math.min(470, 150 + 32 * (k - 1)),
    gapMin: Math.max(250, 430 - 26 * (k - 1)),
    gapVar: Math.max(90, 170 - 10 * (k - 1))
  };
}
function gameGravityFlip() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  const px = 82, topY = 92, floorY = 387, GEAR = 2000;
  let side = 'floor', sideY = 1, distance = 0, last = performance.now(), gear = 1, gearT = 9, dying = false, t = 0;
  const fx = makeFx();
  // The first block is on the ceiling and far away, so the first seconds
  // are calm; the second one is the first that needs a flip.
  let obstacles = [{ x: W + 160, side: 'ceiling' }, { x: W + 600, side: 'floor' }];
  const bgCols = Array.from({ length: 9 }, (_, i) => ({ x: i * 48, h: 30 + ((i * 37) % 60) }));
  function flip() {
    side = side === 'floor' ? 'ceiling' : 'floor';
    tone(side === 'ceiling' ? { f: 300, f2: 640, d: 0.1, type: 'square', v: 0.08 } : { f: 640, f2: 300, d: 0.1, type: 'square', v: 0.08 }, 'flip', 70);
    fx.burst(px, side === 'floor' ? topY : floorY, '#35d9f2', 6, 90, 2.5);
  }
  let lastMark = 0;
  listen(canvas, 'pointerdown', e => { e.preventDefault(); if (started && !dying) flip(); });
  listen(window, 'keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (started && !dying && !e.repeat) flip(); } });
  function draw() {
    ctx.clearRect(0, 0, W, H);
    // Parallax city: slow far towers on both edges.
    ctx.fillStyle = 'rgba(77,141,255,.07)';
    bgCols.forEach(c => {
      const x = ((c.x - distance * 0.15) % (W + 48) + W + 48) % (W + 48) - 48;
      ctx.fillRect(x, 62, 40, c.h); ctx.fillRect(x + 20, 418 - c.h, 40, c.h);
    });
    ctx.fillStyle = 'rgba(104,224,223,.25)'; ctx.fillRect(0, 58, W, 4); ctx.fillRect(0, 418, W, 4);
    // floor and ceiling dashes scroll with the run
    ctx.fillStyle = 'rgba(104,224,223,.5)';
    for (let i = 0; i < 10; i++) { const x = ((i * 44 - distance) % 440 + 440) % 440 - 20; ctx.fillRect(x, 58, 16, 4); ctx.fillRect(x, 418, 16, 4); }
    ctx.textAlign = 'center';
    if (gearT < 1.5) {
      ctx.globalAlpha = Math.min(1, (1.5 - gearT) * 2);
      ctx.fillStyle = '#ffd36d'; ctx.font = '900 22px system-ui'; ctx.fillText(gear === 1 ? 'GO!' : `GEAR ${gear}`, W / 2, 34);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#8fa2c0'; ctx.font = '700 12px system-ui';
      ctx.fillText(distance < 900 && started ? 'TAP TO FLIP TO THE CLEAR SIDE' : `GEAR ${gear}`, W / 2, 30);
    }
    obstacles.forEach(o => {
      const y = o.side === 'ceiling' ? 62 : 354;
      const g = ctx.createLinearGradient(0, y, 0, y + 62);
      g.addColorStop(0, '#ff8a90'); g.addColorStop(1, '#d9465a');
      ctx.fillStyle = g; ctx.fillRect(o.x, y, 28, 62);
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      if (o.side === 'ceiling') ctx.fillRect(o.x, y + 58, 28, 4); else ctx.fillRect(o.x, y, 28, 4);
      // spikes on the open end
      ctx.fillStyle = '#ff777e'; ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const bx = o.x + k * 9.33;
        if (o.side === 'ceiling') { ctx.moveTo(bx, y + 62); ctx.lineTo(bx + 4.66, y + 72); ctx.lineTo(bx + 9.33, y + 62); }
        else { ctx.moveTo(bx, y); ctx.lineTo(bx + 4.66, y - 10); ctx.lineTo(bx + 9.33, y); }
      }
      ctx.fill();
    });
    fx.draw(ctx);
    if (!dying) {
      const py = topY + (floorY - topY) * sideY;
      const squash = 1 + Math.abs(Math.sin(t * 14)) * 0.06;
      ctx.save(); ctx.translate(px, py); ctx.scale(squash, 2 - squash);
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fillStyle = '#68e0df'; ctx.shadowColor = '#68e0df'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(3, side === 'floor' ? -3 : 3, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#0b1424'; ctx.fill();
      ctx.restore();
    }
  }
  function loop(now) {
    const dt = Math.min(.04, (now - last) / 1000); last = now; t += dt;
    fx.update(dt);
    if (dying) { draw(); rafId = requestAnimationFrame(loop); return; }
    gearT += dt;
    const k = 1 + Math.floor(distance / GEAR);
    if (k > gear) { gear = k; gearT = 0; sfx('power'); fx.ring(px, H / 2, '#ffd36d', 120); }
    const cfg = gravityGear(gear);
    distance += cfg.speed * dt;
    sideY += ((side === 'floor' ? 1 : 0) - sideY) * Math.min(1, dt * 24);
    obstacles.forEach(o => { o.x -= cfg.speed * dt; });
    const lastX = obstacles.reduce((m, o) => Math.max(m, o.x), 0);
    if (lastX < W) obstacles.push({ x: lastX + cfg.gapMin + rand(0, cfg.gapVar), side: Math.random() < .5 ? 'floor' : 'ceiling' });
    obstacles = obstacles.filter(o => o.x > -45);
    setScore(Math.floor(distance / 10));
    if (obstacles.some(o => o.side === side && o.x < px + 18 && o.x + 28 > px - 10)) {
      sfx('hit'); dying = true;
      const py = side === 'floor' ? floorY : topY;
      fx.burst(px, py, '#68e0df', 20, 200, 4); fx.burst(px + 14, py, '#ff777e', 12, 150, 3); feelMiss();
      schedule(() => finish(`You hit a block in gear ${gear}. Flip as soon as the next block shows on your side.`, currentScore, 'Crashed'), 540);
    } else {
      const mark = Math.floor(currentScore / 100); // a chime every 100 points
      if (mark > lastMark) { lastMark = mark; sfx('coin', Math.min(13, mark)); fx.text(px + 40, side === 'floor' ? floorY - 30 : topY + 40, `${mark * 100}`, '#ffd36d', 14); }
    }
    draw(); rafId = requestAnimationFrame(loop);
  }
  draw();
  ready(() => { last = performance.now(); gearT = 0; rafId = requestAnimationFrame(loop); });
}

// 4. Memory Pulse — sequence recall with steadily increasing length.
function gameMemoryPulse() {
  playfield.innerHTML = '<div class="pad-grid" id="memoryPads"><button class="memory-pad pad-0" data-pad="0" aria-label="Green pad"></button><button class="memory-pad pad-1" data-pad="1" aria-label="Pink pad"></button><button class="memory-pad pad-2" data-pad="2" aria-label="Blue pad"></button><button class="memory-pad pad-3" data-pad="3" aria-label="Gold pad"></button></div>';
  const pads = [...playfield.querySelectorAll('[data-pad]')];
  let sequence = [0, 2, 1], input = 0, accepting = false, round = 1;
  const PAD_NOTES = [330, 392, 494, 587]; // E4 G4 B4 D5: one note per pad
  function flash(index, duration = 260) {
    tone({ f: PAD_NOTES[index], d: Math.min(0.3, duration / 1000), type: 'triangle', v: 0.2 }, 'pad', 40);
    pads[index].classList.add('active');
    schedule(() => pads[index].classList.remove('active'), duration);
  }
  function showSequence() {
    accepting = false; input = 0;
    setMessage(`Memorise ${sequence.length} lights…`);
    sequence.forEach((index, i) => {
      schedule(() => flash(index), 500 + i * 520);
    });
    schedule(() => { accepting = true; setMessage('Your turn — repeat the sequence.'); }, 500 + sequence.length * 520);
  }
  pads.forEach(pad => listen(pad, 'click', () => {
    if (!accepting || stopped) return;
    const chosen = Number(pad.dataset.pad);
    flash(chosen, 170);
    if (chosen !== sequence[input]) {
      accepting = false;
      pads.forEach(p => p.classList.remove('active')); sfx('miss'); feelMiss();
      pads[sequence[input]].classList.add('active'); // show the pad it should have been
      setMessage('Not that one. The lit pad was next.');
      const doneN = round - 1;
      schedule(() => finish(`${doneN ? `You repeated ${doneN} sequence${doneN === 1 ? '' : 's'} in a row.` : 'The first sequence slipped.'} Say the colours to yourself as they light up.`, currentScore, 'Sequence broken'), 650);
      return;
    }
    input++;
    if (input === sequence.length) {
      accepting = false; round++; setLevel(round); setScore((round - 1) * 10);
      window.setTimeout(() => { if (!stopped) sfx('power'); }, 200);
      feelGood(); domBurst('#88e8ab', pad, 10); floatText('+10', '#88e8ab', pad);
      setMessage('Perfect sequence. Get ready for the next one.');
      sequence.push(Math.floor(Math.random() * 4));
      schedule(showSequence, 850);
    }
  }));
  ready(showSequence);
}

// 5. Perfect Pour — stop a rising meter inside a clear target zone.
/* Each glass is a little harder: the pour gets faster, the band gets
   thinner, and from glass 6 the band drifts up and down. A pour of 90 or
   more in a row builds a streak shown on screen. */
function pourGlass(n) {
  return {
    speed: Math.min(92, 40 + (n - 1) * 4.5),              // % per second
    width: Math.max(6, 15 - (n - 1) * 0.8),               // band height in %
    drift: n >= 6 ? Math.min(11, (n - 5) * 1.6) : 0        // band wobble in %
  };
}
function gamePerfectPour() {
  playfield.innerHTML = `
    <div class="pour-wrap">
      <div class="pour-track" id="pourTrack"><div class="pour-target" id="pourTarget"></div><div class="pour-fill" id="pourFill"></div></div>
      <div class="pour-labels"><span id="pourGlass">GLASS 1</span><strong id="pourRange">55–68%</strong><span id="pourNote">Release inside the green band.</span></div>
    </div>`;
  const fillEl = $('#pourFill'), targetEl = $('#pourTarget'), rangeEl = $('#pourRange'), trackEl = $('#pourTrack');
  const glassEl = $('#pourGlass'), noteEl = $('#pourNote');
  let fill = 0, low = 54, high = 68, base = 54, width = 14, cfg = pourGlass(1), pouring = false, last = performance.now(), inBand = false, lastGlug = 0, wob = 0, streak = 0, done = false;
  const pourBtn = button('HOLD TO POUR', 'primary-btn big-action');
  pourBtn.style.touchAction = 'none';
  function paintBand() {
    targetEl.style.bottom = `${low}%`; targetEl.style.height = `${high - low}%`;
    rangeEl.textContent = `${Math.round(low)}–${Math.round(high)}%`;
  }
  function newTarget() {
    cfg = pourGlass(currentLevel);
    width = cfg.width;
    base = rand(40, 80 - width - cfg.drift);
    low = base; high = base + width; wob = rand(0, 6);
    fill = 0; inBand = false; fillEl.style.height = '0%'; paintBand();
    glassEl.textContent = `GLASS ${currentLevel}`;
    noteEl.textContent = cfg.drift ? 'The band moves now. Watch it.' : currentLevel > 1 ? 'Faster pour, thinner band.' : 'Release inside the green band.';
    if (currentLevel === 6) { setMessage('New: from here the green band drifts up and down.'); sfx('power'); }
  }
  function fail(text) {
    done = true; streak = 0; sfx('miss'); feelMiss();
    schedule(() => finish(text, currentScore, 'Spilled'), 480);
  }
  function stopPour() {
    if (!pouring || stopped || done) return;
    pouring = false;
    if (fill >= low && fill <= high) {
      const quality = Math.max(1, Math.round(100 - Math.abs(fill - (low + high) / 2) * (70 / width)));
      streak = quality >= 90 ? streak + 1 : 0;
      if (quality >= 90) sfx('combo', Math.min(13, 6 + streak)); else sfx('coin', Math.round(quality / 10));
      feelGood(); domBurst(quality >= 90 ? '#ffd36d' : '#88e8ab', trackEl, quality >= 90 ? 14 : 8);
      floatText(`+${quality}`, quality >= 90 ? '#ffd36d' : '#88e8ab', trackEl);
      setScore(currentScore + quality); setLevel(currentLevel + 1);
      setMessage(streak > 1 ? `Clean pour: ${Math.round(fill)}%. Streak of ${streak} near-perfect pours!` : `Clean pour: ${Math.round(fill)}%. Next glass is ready.`);
      newTarget();
    } else if (fill < low) {
      fail(`Too early on glass ${currentLevel}: you stopped at ${Math.round(fill)}%. Aim for ${Math.round(low)}–${Math.round(high)}%.`);
    } else {
      fail(`Too far on glass ${currentLevel}: you reached ${Math.round(fill)}%. Release before ${Math.round(high)}%.`);
    }
  }
  listen(pourBtn, 'pointerdown', e => { e.preventDefault(); if (!started || done) return; pouring = true; last = performance.now(); try { pourBtn.setPointerCapture(e.pointerId); } catch (_) {} setMessage('Pouring… release in the green zone.'); });
  listen(pourBtn, 'pointerup', e => { e.preventDefault(); stopPour(); });
  listen(pourBtn, 'pointercancel', stopPour);
  listen(pourBtn, 'lostpointercapture', stopPour);
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (cfg.drift && !done) {
      wob += dt * 2.4;
      low = base + cfg.drift * (0.5 + 0.5 * Math.sin(wob)); high = low + width; paintBand();
    }
    if (pouring && !done) {
      fill += cfg.speed * dt;
      fillEl.style.height = `${Math.min(100, fill)}%`;
      // Pour tone: a soft note about every 110 ms that rises as the glass fills.
      if (now - lastGlug > 110) { lastGlug = now; tone({ f: 200 + fill * 5, d: 0.08, type: 'sine', v: 0.07 }, 'glug', 90); }
      const nowIn = fill >= low && fill <= high;
      if (nowIn && !inBand) sfx('tick');
      inBand = nowIn;
      if (fill >= 100) { pouring = false; sfx('hit'); fail(`Glass ${currentLevel} overflowed. Release a little earlier next time.`); }
    }
    rafId = requestAnimationFrame(loop);
  }
  newTarget();
  ready(() => { last = performance.now(); rafId = requestAnimationFrame(loop); });
}

// 6. Gatekeeper — hit a shrinking timing window.
function gameGatekeeper() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  const cx = W / 2, cy = H / 2, radius = 112, target = -Math.PI / 2;
  let angle = Math.PI, speed = 2.35, opening = .43, dying = false;
  const fx = makeFx();
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(173,198,235,.2)'; ctx.lineWidth = 15; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, radius, target - opening, target + opening); ctx.strokeStyle = '#88e8ab'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
    const px = cx + Math.cos(angle) * radius, py = cy + Math.sin(angle) * radius;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.strokeStyle = '#ffd36d'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fillStyle = '#ffd36d'; ctx.shadowColor = '#ffd36d'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fillStyle = 'rgba(104,224,223,.15)'; ctx.fill();
    ctx.fillStyle = '#e8ecff'; ctx.font = '900 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(currentScore), cx, cy + 7);
    fx.draw(ctx);
    ctx.fillStyle = '#c5d4ec'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TAP THE GAP', cx, H - 28);
  }
  function attempt() {
    if (stopped || !started || dying) return;
    const px = cx + Math.cos(angle) * radius, py = cy + Math.sin(angle) * radius;
    const off = Math.abs(wrapAngle(angle - target));
    if (off <= opening) {
      setScore(currentScore + 1); setMessage('Perfect timing. The opening is getting smaller.');
      sfx('coin', Math.min(13, currentScore - 1));
      fx.burst(px, py, off < opening * 0.35 ? '#ffd36d' : '#88e8ab', 14, 160, 3);
      if (off < opening * 0.35) fx.text(px, py - 18, 'DEAD CENTRE', '#ffd36d', 13);
      fx.ring(cx, cy, '#88e8ab', radius + 10);
      opening = Math.max(.105, opening * .91); speed = Math.min(6.2, speed + .18);
    } else {
      sfx('miss'); dying = true;
      fx.burst(px, py, '#ff777e', 18, 170, 3.5); feelMiss();
      const sofar = currentScore ? `Missed the opening after ${currentScore} clean ${currentScore === 1 ? 'tap' : 'taps'}.` : 'Missed the opening on your first tap.';
      schedule(() => finish(`${sofar} Watch the pointer for one more moment before tapping.`, currentScore, 'Missed the gap'), 500);
    }
  }
  listen(canvas, 'pointerdown', e => { e.preventDefault(); attempt(); });
  let last = performance.now();
  function loop(now) { const dt = Math.min(.04, (now - last) / 1000); last = now; fx.update(dt); if (!dying) angle = (angle + speed * dt) % (Math.PI * 2); draw(); rafId = requestAnimationFrame(loop); }
  draw();
  ready(() => { last = performance.now(); rafId = requestAnimationFrame(loop); });
}

// 7. Maze Dash — generated mazes, clear navigation and shortest-route scoring.
function makeMaze(cols = 7, rows = 7) {
  const cells = Array.from({ length: cols * rows }, () => ({ walls: [true, true, true, true] }));
  const visited = new Set([0]), stack = [0];
  const directions = [
    { dx: 0, dy: -1, wall: 0, opposite: 2 },
    { dx: 1, dy: 0, wall: 1, opposite: 3 },
    { dx: 0, dy: 1, wall: 2, opposite: 0 },
    { dx: -1, dy: 0, wall: 3, opposite: 1 }
  ];
  while (stack.length) {
    const current = stack[stack.length - 1], x = current % cols, y = Math.floor(current / cols);
    const options = directions.map(d => ({ ...d, nx: x + d.dx, ny: y + d.dy }))
      .filter(d => d.nx >= 0 && d.nx < cols && d.ny >= 0 && d.ny < rows && !visited.has(d.ny * cols + d.nx));
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(Math.random() * options.length)], next = d.ny * cols + d.nx;
    cells[current].walls[d.wall] = false; cells[next].walls[d.opposite] = false;
    visited.add(next); stack.push(next);
  }
  return cells;
}
function gameMazeDash() {
  const cols = 7, rows = 7, end = cols * rows - 1;
  let cells = makeMaze(cols, rows), position = 0, moves = 0, level = 1, mazeCleared = false;
  let timeLeft = 60, lastT = performance.now();
  let lastSec = 60;
  function clock(now) {
    timeLeft -= Math.min(.1, (now - lastT) / 1000); lastT = now;
    setTime(timeLeft);
    const sec = Math.ceil(timeLeft); // countdown ticks in the last 5 seconds
    if (sec < lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) tone({ f: 880, d: 0.05, type: 'square', v: 0.07 }, 'countdown', 500); }
    if (timeLeft <= 0) return finish(`You cleared ${level - 1} maze${level === 2 ? '' : 's'} in 60 seconds.`, currentScore, "Time's up");
    rafId = requestAnimationFrame(clock);
  }
  ready(() => { lastT = performance.now(); setMessage('Go! Find the gold star.'); rafId = requestAnimationFrame(clock); });
  function render() {
    const maze = document.createElement('div'); maze.className = 'maze'; maze.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    cells.forEach((cell, index) => {
      const el = document.createElement('div'); el.className = 'maze-cell';
      el.style.borderTop = cell.walls[0] ? '' : '0';
      el.style.borderRight = cell.walls[1] ? '' : '0';
      el.style.borderBottom = cell.walls[2] ? '' : '0';
      el.style.borderLeft = cell.walls[3] ? '' : '0';
      if (index === position) { el.classList.add('player'); el.textContent = '●'; }
      else if (index === end) { el.classList.add('goal'); el.textContent = '★'; }
      maze.appendChild(el);
    });
    playfield.innerHTML = ''; playfield.appendChild(maze);
  }
  function move(dx, dy) {
    if (stopped || mazeCleared || !started) return;
    const x = position % cols, y = Math.floor(position / cols);
    let dir = -1;
    if (dy < 0) dir = 0; else if (dx > 0) dir = 1; else if (dy > 0) dir = 2; else if (dx < 0) dir = 3;
    if (dir < 0 || cells[position].walls[dir]) { sfx('click', 0, 150); return; }
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return;
    sfx('tick', 0, 40);
    position = ny * cols + nx; moves++; setScore(Math.max(0, currentScore));
    setMessage(`Moves: ${moves} · Reach the gold star.`); render();
    if (position === end) {
      mazeCleared = true;
      const earned = Math.max(20, 100 - moves * 2);
      setScore(currentScore + earned); level++; setLevel(level);
      sfx('win', 0, 200);
      feelGood();
      const goalEl = playfield.querySelector('.maze-cell.player');
      domBurst('#ffd36d', goalEl, 12); floatText(`+${earned}`, '#ffd36d', goalEl);
      setMessage(`Exit found in ${moves} moves. +${earned} points.`);
      schedule(() => {
        if (stopped) return;
        cells = makeMaze(cols, rows); position = 0; moves = 0; mazeCleared = false; render(); setMessage('New maze. Find the exit.');
      }, 900);
    }
  }
  const map = { ArrowUp:[0,-1], ArrowRight:[1,0], ArrowDown:[0,1], ArrowLeft:[-1,0], w:[0,-1], d:[1,0], s:[0,1], a:[-1,0] };
  listen(window, 'keydown', e => { const m = map[e.key]; if (m) { e.preventDefault(); move(m[0], m[1]); } });
  const dpad = document.createElement('div'); dpad.className = 'dpad';
  [['↑','up',0,-1],['←','left',-1,0],['↓','down',0,1],['→','right',1,0]].forEach(([label, cls, dx, dy]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; b.setAttribute('aria-label', `Move ${label}`);
    b.addEventListener('click', () => move(dx, dy)); dpad.appendChild(b);
  });
  controls.appendChild(dpad); render();
}

// 8. Echo Hunt — brief visual exposure and spatial recall.
function gameEchoHunt() {
  let level = 1, locked = true, targetIndex = 0, size = 3;
  function round(still) {
    size = Math.min(5, 3 + Math.floor((level - 1) / 2));
    const total = size * size; targetIndex = Math.floor(Math.random() * total); locked = true;
    const grid = document.createElement('div'); grid.className = 'echo-grid'; grid.style.setProperty('--cols', size); grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    for (let i = 0; i < total; i++) {
      const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'echo-tile'; tile.dataset.index = String(i);
      tile.setAttribute('aria-label', `Tile ${i + 1}`);
      tile.addEventListener('click', () => {
        if (locked || stopped) return;
        if (Number(tile.dataset.index) === targetIndex) {
          setScore(currentScore + 10); level++; setLevel(level); setMessage('Found it. The grid is getting bigger.');
          sfx('coin', Math.min(13, level - 2));
          tile.classList.add('target'); feelGood(); domBurst('#ffd36d', tile, 10); floatText('+10', '#ffd36d', tile);
          locked = true; schedule(round, 650);
        } else {
          locked = true; sfx('miss'); feelMiss();
          tile.classList.add('wrong'); grid.children[targetIndex].classList.add('target');
          schedule(() => finish(`Not that tile: the glow was the gold one. You found ${level - 1} in a row.`, currentScore, 'Wrong tile'), 700);
        }
      });
      grid.appendChild(tile);
    }
    playfield.innerHTML = ''; playfield.appendChild(grid);
    const target = grid.children[targetIndex];
    if (still) return; // the start card shows an empty board until the first tap
    setMessage(`Memorise the glowing tile · ${size} × ${size}`);
    target.classList.add('target');
    tone({ f: 740, f2: 990, d: 0.12, type: 'sine', v: 0.09 }, 'echo', 200);
    schedule(() => target.classList.remove('target'), Math.max(420, 850 - level * 22));
    schedule(() => { locked = false; setMessage('Where was the glowing tile?'); }, Math.max(650, 1100 - level * 25));
  }
  round(true);
  ready(() => round());
}

// 9. Color Rule — selective attention and rule switching.
function gameColorRule() {
  const palette = [
    { name:'RED', hex:'#f26778' }, { name:'BLUE', hex:'#5a9cf0' },
    { name:'GREEN', hex:'#55c79b' }, { name:'YELLOW', hex:'#f0c45f' }
  ];
  let lives = 3, timeLeft = 30, tick = 0, rule = null, correct = new Set(), boardLocked = false;
  const hud = document.createElement('div'); hud.className = 'color-hud'; hud.style.cssText = 'position:absolute;top:10px;left:0;right:0;text-align:center;color:#bdcbe2;font-size:11px;font-weight:800';
  hud.id = 'colorHud'; playfield.appendChild(hud);
  function newBoard() {
    boardLocked = false;
    correct = new Set();
    const target = palette[Math.floor(Math.random() * palette.length)];
    const except = Math.random() < .5;
    rule = { target, except };
    const prompt = except ? `TAP EVERYTHING EXCEPT ${target.name}` : `TAP ONLY ${target.name}`;
    setMessage(prompt);
    const board = document.createElement('div'); board.className = 'color-board'; board.style.marginTop = '25px';
    const count = 12, values = [];
    const correctCount = Math.floor(rand(3, 6));
    const others = palette.filter(p => p.name !== target.name);
    const other = () => others[Math.floor(Math.random() * others.length)];
    for (let i = 0; i < count; i++) {
      const good = i < correctCount;
      const choice = good ? (except ? other() : target) : (except ? target : other());
      values.push(choice);
    }
    for (let i = values.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [values[i], values[j]] = [values[j], values[i]]; }
    values.forEach((color, index) => {
      const dot = document.createElement('button'); dot.type = 'button'; dot.className = 'color-dot'; dot.style.background = color.hex; dot.setAttribute('aria-label', `${color.name} circle`);
      dot.addEventListener('click', () => {
        if (stopped || !started || boardLocked || dot.classList.contains('done')) return;
        const isCorrect = except ? color.name !== target.name : color.name === target.name;
        if (isCorrect) {
          dot.classList.add('done'); correct.add(index); setScore(currentScore + 5);
          domBurst(color.hex, dot, 6);
          if (correct.size === correctCount) { boardLocked = true; sfx('power'); feelGood(); floatText('Rule cleared!', '#88e8ab'); setMessage('Rule cleared. New colors, new rule.'); schedule(newBoard, 350); }
          else sfx('pop', Math.min(13, correct.size));
        } else {
          lives--; setMessage(`Wrong color. ${lives} ${lives === 1 ? 'life' : 'lives'} left.`);
          sfx('hurt', 0, 150); feelMiss(); floatText('−1 life', '#f26778', dot);
          if (lives <= 0) { boardLocked = true; schedule(() => finish('You used all three lives. Slow down and read the rule first.', currentScore, 'Out of lives'), 450); }
        }
        updateHud();
      });
      board.appendChild(dot);
    });
    playfield.querySelector('.color-board')?.remove(); playfield.appendChild(board); updateHud();
  }
  function updateHud() { hud.textContent = `TIME ${Math.ceil(timeLeft)}s   ·   LIVES ${'♥'.repeat(Math.max(0, lives))}`; }
  newBoard();
  const ruleText = messageEl.textContent;
  let last = performance.now(), lastSec = 30;
  function loop(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now; tick += dt;
    if (tick >= .1) {
      timeLeft -= tick; tick = 0; updateHud();
      const sec = Math.ceil(timeLeft); // countdown ticks in the last 5 seconds
      if (sec < lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) tone({ f: 880, d: 0.05, type: 'square', v: 0.07 }, 'countdown', 500); }
    }
    if (timeLeft <= 0) return finish('Keep your attention on the rule, not just the colors.', currentScore, "Time's up");
    rafId = requestAnimationFrame(loop);
  }
  ready(() => { last = performance.now(); setMessage(ruleText); rafId = requestAnimationFrame(loop); });
}

// 10. One-Second Hero — internal time estimation across five attempts.
function gameOneSecondHero() {
  playfield.innerHTML = '<div class="timer-ring"><div><strong id="attemptNumber">01 / 05</strong><span id="targetTime">HOLD FOR 1.00s</span></div></div>';
  const targetEl = $('#targetTime'), attemptEl = $('#attemptNumber');
  const holdBtn = button('PRESS AND HOLD', 'primary-btn big-action');
  holdBtn.style.touchAction = 'none';
  let round = 1, target = 1, pressedAt = 0, holding = false, keyHolding = false;
  function nextRound() {
    target = Math.round(rand(.8, 1.6) * 100) / 100;
    targetEl.textContent = `HOLD FOR ${target.toFixed(2)}s`;
    attemptEl.textContent = `${String(round).padStart(2, '0')} / 05`;
    if (round > 1) sfx('blip', 0, 200);
    setMessage(`Attempt ${round} of 5. Feel the time; no clock will appear.`);
  }
  // A stopwatch-style click on press and on release only: a running tick
  // would act as the clock this game deliberately hides.
  function startHold() { if (stopped || holding || !started || round > 5) return; holding = true; pressedAt = performance.now(); holdBtn.textContent = 'RELEASE WHEN READY'; sfx('tick', 0, 80); }
  function releaseHold() {
    if (!holding || stopped) return;
    holding = false; holdBtn.textContent = 'PRESS AND HOLD';
    const elapsed = (performance.now() - pressedAt) / 1000;
    const diff = Math.abs(elapsed - target);
    let points = diff <= .07 ? 100 : diff <= .14 ? 75 : diff <= .25 ? 50 : diff <= .4 ? 25 : 0;
    setScore(currentScore + points);
    sfx('click', 0, 80);
    if (points >= 100) sfx('combo', 8); else if (points > 0) sfx('coin', points / 25); else sfx('miss');
    const ring = playfield.querySelector('.timer-ring');
    if (points > 0) { feelGood(); domBurst(points >= 100 ? '#ffd36d' : '#68e0df', ring, points >= 75 ? 12 : 7); floatText(`+${points}`, points >= 100 ? '#ffd36d' : '#68e0df', ring); }
    else { feelMiss(); floatText(elapsed < target ? 'Too short' : 'Too long', '#f26778', ring); }
    setMessage(`${elapsed.toFixed(2)}s recorded · target ${target.toFixed(2)}s · +${points} points`);
    if (round >= 5) { round = 6; schedule(() => finish('Five attempts complete. Try again and beat your timing score.', currentScore, 'Five tries done'), 700); }
    else { round++; setLevel(round); schedule(nextRound, 750); }
  }
  listen(holdBtn, 'pointerdown', e => { e.preventDefault(); startHold(); try { holdBtn.setPointerCapture(e.pointerId); } catch (_) {} });
  listen(holdBtn, 'pointerup', e => { e.preventDefault(); releaseHold(); });
  listen(holdBtn, 'pointercancel', releaseHold);
  listen(window, 'keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); keyHolding = true; startHold(); } });
  listen(window, 'keyup', e => { if (e.code === 'Space' && keyHolding) { e.preventDefault(); keyHolding = false; releaseHold(); } });
  nextRound();
  const firstMsg = messageEl.textContent;
  ready(() => setMessage(firstMsg));
}

/* Site-wide sound setting (js/kit.js); without kit.js the button is hidden. */
(function () {
  const muteBtn = $('#muteBtn');
  if (!muteBtn) return;
  if (window.TA && TA.bindMuteButton) TA.bindMuteButton(muteBtn);
  else muteBtn.style.display = 'none';
})();
paintCardBests();

/* Boot. A game page starts its own game. The hub reads the address:
   extra/<id>.html (after a pushState and Back/Forward) or an old hash link
   such as extra/#stack, which is rewritten to extra/stack.html and opened. */
function syncFromLocation(inDocument) {
  const hashId = (location.hash || '').replace('#', '');
  const fromHash = isGame(hashId) ? hashId : '';
  if (fromHash) {
    try { history.replaceState({ extraGame: fromHash, fromHub: inDocument }, '', pageUrl(fromHash)); } catch (_) {}
  }
  const match = /\/([a-z]+)\.html$/.exec(location.pathname);
  const id = fromHash || (match && isGame(match[1]) ? match[1] : '');
  if (id) { if (id !== currentGame) launchGame(id); }
  else if (currentGame) showHome();
}
if (IS_GAME_PAGE) {
  launchGame(BOOT_ID);
} else {
  syncFromLocation(false);
  window.addEventListener('popstate', () => syncFromLocation(true));
  // Same-document hash changes (an old #id link clicked on the hub).
  window.addEventListener('hashchange', () => syncFromLocation(true));
}
/* The anonymous visit counter (one count per page load) is in js/arcade.js. */
