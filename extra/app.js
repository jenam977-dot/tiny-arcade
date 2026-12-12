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
  { id:'stack', icon:'▰', name:'Stack Snap', tag:'TIMING', tagClass:'', level:'', desc:'Drop each block cleanly. One imperfect landing can end the tower.', psychology:'Mastery and visible progress',
    how:['A block slides left and right above the tower. Tap or click the game area to drop it.', 'Only the part that overlaps the block below stays, so a sloppy drop leaves you a narrower block for the next floor.', 'Each block you land scores a point and makes the next one slide faster. If a block barely touches the tower, the tower falls and the round ends.'] },
  { id:'orbit', icon:'◉', name:'Orbit Switch', tag:'REFLEX', tagClass:'violet', level:'', desc:'Switch orbital lanes and slip past incoming hazards.', psychology:'Fast decisions and anticipation',
    how:['Your glowing dot circles the centre on one of two rings. Tap or click the game area to jump between the inner and outer ring.', 'Red hazards sit on the rings. Touching one on your current ring ends the run, so switch early when you see one coming.', 'Your score grows with every tenth of a second you survive, and hazards appear more often the longer you last.'] },
  { id:'gravity', icon:'⇅', name:'Gravity Flip', tag:'ACTION', tagClass:'', level:'', desc:'Run between floor and ceiling. Flip gravity before the next obstacle.', psychology:'Simple controls, rising challenge',
    how:['Your ball runs on its own along the floor or the ceiling. Tap the game area, or press Space or the Up arrow, to flip to the other side.', 'Red blocks scroll in from the right on one side at a time. Be on the clear side when each one reaches you.', 'The further you run, the higher your score and the faster the blocks come.'] },
  { id:'memory', icon:'▦', name:'Memory Pulse', tag:'MEMORY', tagClass:'amber', level:'Round', desc:'Watch the sequence, then repeat it without missing a beat.', psychology:'Working memory and streaks',
    how:['Four coloured pads light up in a sequence, starting with three lights. When the message says it is your turn, tap the pads in the same order.', 'Every correct sequence adds one more light and 10 points.', 'One wrong pad ends the game, so take your time and replay the whole pattern in your head.'] },
  { id:'pour', icon:'▥', name:'Perfect Pour', tag:'PRECISION', tagClass:'blue', level:'Glass', desc:'Hold to fill. Release inside the target zone without overflowing.', psychology:'Anticipation and precise feedback',
    how:['Press and hold the Hold to pour button to fill the glass, and let go when the level is inside the green target band.', 'A pour that lands closer to the middle of the band scores more, up to 100 points, and every new glass has a new target.', 'Letting go below the band, past it, or holding until the glass overflows ends the round.'] },
  { id:'gate', icon:'◌', name:'Gatekeeper', tag:'TIMING', tagClass:'', level:'', desc:'Tap when the moving pointer enters the opening. The gap keeps shrinking.', psychology:'Skill growth and focused attention',
    how:['A pointer sweeps around the ring. Tap or click the game area while it is inside the green opening at the top.', 'Each hit scores a point, but the opening gets smaller and the pointer gets faster.', 'Tapping while the pointer is outside the opening ends the game.'] },
  { id:'maze', icon:'⌘', name:'Maze Dash', tag:'PUZZLE', tagClass:'amber', level:'Maze', desc:'Find the exit through a fresh maze. Use the shortest route you can.', psychology:'Autonomy and problem solving',
    how:['You have 60 seconds to clear as many mazes as you can. Move with the arrow keys, W A S D, or the on-screen pad.', 'Start in the top-left corner and reach the gold star in the bottom-right. Walls block your way, so plan the route.', 'Each exit is worth 100 points minus 2 for every move, with at least 20 points per maze, and a new maze appears right away.'] },
  { id:'echo', icon:'✦', name:'Echo Hunt', tag:'MEMORY', tagClass:'amber', level:'Level', desc:'Remember the tile that flashed, then find it in a larger grid.', psychology:'Visual recall and gradual learning',
    how:['One tile in the grid glows for a moment. After it fades, tap the tile where it was.', 'Each correct find scores 10 points. The grid grows from 3 by 3 up to 5 by 5 and the glow gets shorter.', 'Tapping the wrong tile ends the game.'] },
  { id:'color', icon:'●', name:'Color Rule', tag:'FOCUS', tagClass:'violet', level:'', desc:'Follow the changing rule. Tap the right colors and protect your lives.', psychology:'Attention and cognitive flexibility',
    how:['The rule above the board says either tap only one color, or tap everything except one color. Tap every circle that fits the rule.', 'Each right circle scores 5 points. Clear them all and a new board appears with a new rule.', 'A wrong circle costs one of your three lives. The game ends when the 30 seconds run out or you lose all three lives.'] },
  { id:'second', icon:'◷', name:'One-Second Hero', tag:'INSTINCT', tagClass:'blue', level:'Attempt', desc:'Estimate the target time by feel. Five attempts, one personal best.', psychology:'Self-challenge and measurable improvement',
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
  const oldOverlay = $('.extra-over', areaEl);
  if (oldOverlay) oldOverlay.remove();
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
}

function finish(reason, score = currentScore) {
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
      <h2>${isNewBest ? 'New best!' : 'Round complete'}</h2>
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

// 1. Stack Snap — timing, clean overlaps and visible mastery.
function gameStackSnap() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  setMessage('Tap or click to drop the moving block. Keep the overlap.');
  let baseX = 90, baseW = 180, score = 0, x = 0, direction = 1, speed = 145;
  let last = performance.now();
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
    ctx.fillStyle = '#ffd36d'; ctx.fillRect(x, activeY + shift, baseW, 19);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, activeY + shift, baseW, 3);
    ctx.fillStyle = '#aab9d1'; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('DROP THE BLOCK', W / 2, 28);
  }
  function drop() {
    const previous = layers[layers.length - 1];
    const left = Math.max(x, previous.x);
    const right = Math.min(x + baseW, previous.x + previous.w);
    const overlap = right - left;
    if (overlap < 8) { sfx('hit'); return finish('The tower lost its balance. Try for a cleaner landing.'); }
    // A near-exact landing gets a rising "perfect" chime; others a soft thud.
    if (overlap >= Math.min(baseW, previous.w) - 3) { perfects++; sfx('combo', Math.min(13, perfects)); }
    else { perfects = 0; sfx('land'); sfx('pop', Math.min(13, Math.floor(score / 3))); }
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
    const now = performance.now();
    if (now - lastDrop < 120) return;
    lastDrop = now;
    drop();
  });
  function loop(now) {
    const dt = Math.min(.04, (now - last) / 1000); last = now;
    x += direction * speed * dt;
    if (x + baseW >= W) { x = W - baseW; direction = -1; }
    if (x <= 0) { x = 0; direction = 1; }
    draw();
    rafId = requestAnimationFrame(loop);
  }
  draw(); rafId = requestAnimationFrame(loop);
}

// 2. Orbit Switch — anticipation, lane switching and readable danger.
function gameOrbitSwitch() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  setMessage('Tap anywhere to switch orbit. Avoid hazards on your lane.');
  const cx = W / 2, cy = H / 2, rings = [86, 143];
  let angle = -Math.PI / 2, lane = 0, elapsed = 0, spawn = 0, last = performance.now();
  const hazards = [];
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(104,224,223,.07)'; ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9fb2d0'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('SWITCH LANES', cx, cy + 4);
    rings.forEach(r => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(160,190,235,.2)'; ctx.lineWidth = 2; ctx.stroke(); });
    hazards.forEach(h => { const r = rings[h.lane]; ctx.beginPath(); ctx.arc(cx + Math.cos(h.a) * r, cy + Math.sin(h.a) * r, 10, 0, Math.PI * 2); ctx.fillStyle = '#ff777e'; ctx.shadowColor = '#ff777e'; ctx.shadowBlur = 13; ctx.fill(); ctx.shadowBlur = 0; });
    const px = cx + Math.cos(angle) * rings[lane], py = cy + Math.sin(angle) * rings[lane];
    ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fillStyle = '#68e0df'; ctx.shadowColor = '#68e0df'; ctx.shadowBlur = 15; ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#8fa2c0'; ctx.font = '11px system-ui'; ctx.fillText(`${(elapsed).toFixed(1)}s SURVIVED`, cx, H - 25);
  }
  listen(canvas, 'pointerdown', e => {
    e.preventDefault(); lane = 1 - lane;
    // Outer ring a fifth lower than the inner one, so each lane has its own pitch.
    tone(lane ? { f: 520, f2: 390, d: 0.07, type: 'triangle', v: 0.13 } : { f: 390, f2: 585, d: 0.07, type: 'triangle', v: 0.13 }, 'orbit', 60);
  });
  let lastMark = 0;
  function loop(now) {
    const dt = Math.min(.04, (now - last) / 1000); last = now; elapsed += dt; angle = (angle + dt * 1.9) % (Math.PI * 2); spawn += dt;
    if (spawn > Math.max(.46, 1.05 - elapsed * .012)) {
      spawn = 0;
      // Never place a hazard where the other lane is already blocked at
      // nearly the same angle: that pair could not be dodged.
      for (let tries = 0; tries < 6; tries++) {
        const cand = { lane: Math.random() < .5 ? 0 : 1, a: (angle + rand(.6, 2.5)) % (Math.PI * 2), drift: 0 };
        const clash = hazards.some(h => h.lane !== cand.lane && Math.abs(wrapAngle(h.a - cand.a)) < .55);
        if (!clash) { hazards.push(cand); break; }
      }
    }
    hazards.forEach(h => { h.a = (h.a + h.drift * dt + Math.PI * 2) % (Math.PI * 2); });
    const collision = hazards.some(h => h.lane === lane && Math.abs(wrapAngle(h.a - angle)) < .13);
    setScore(Math.floor(elapsed * 10));
    if (collision) { sfx('hit'); return finish('A hazard caught your orbit. Switch lanes a little earlier.'); }
    const mark = Math.floor(elapsed / 10); // a chime every 10 seconds survived
    if (mark > lastMark) { lastMark = mark; sfx('coin', Math.min(13, mark)); }
    if (hazards.length > 14) hazards.splice(0, hazards.length - 14);
    draw(); rafId = requestAnimationFrame(loop);
  }
  draw(); rafId = requestAnimationFrame(loop);
}

// 3. Gravity Flip — one-button action with alternating safe lanes.
function gameGravityFlip() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  setMessage('Tap to flip between floor and ceiling. Avoid the blocks.');
  const px = 82, topY = 92, floorY = 387;
  let side = 'floor', distance = 0, speed = 185, last = performance.now();
  let obstacles = [{ x: 410, side: 'ceiling' }, { x: 650, side: 'floor' }, { x: 900, side: 'ceiling' }];
  function flip() {
    side = side === 'floor' ? 'ceiling' : 'floor';
    tone(side === 'ceiling' ? { f: 300, f2: 640, d: 0.1, type: 'square', v: 0.08 } : { f: 640, f2: 300, d: 0.1, type: 'square', v: 0.08 }, 'flip', 70);
  }
  let lastMark = 0;
  listen(canvas, 'pointerdown', e => { e.preventDefault(); flip(); });
  listen(window, 'keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); flip(); } });
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(104,224,223,.17)'; ctx.fillRect(0, 58, W, 4); ctx.fillRect(0, 418, W, 4);
    ctx.fillStyle = '#8fa2c0'; ctx.font = '11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('FLIP TO THE CLEAR SIDE', W / 2, 28);
    obstacles.forEach(o => {
      ctx.fillStyle = '#ff777e';
      if (o.side === 'ceiling') ctx.fillRect(o.x, 62, 28, 62);
      else ctx.fillRect(o.x, 354, 28, 62);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      if (o.side === 'ceiling') ctx.fillRect(o.x, 62, 28, 4); else ctx.fillRect(o.x, 412, 28, 4);
    });
    const py = side === 'floor' ? floorY : topY;
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fillStyle = '#68e0df'; ctx.shadowColor = '#68e0df'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
  }
  function loop(now) {
    const dt = Math.min(.04, (now - last) / 1000); last = now; distance += speed * dt; speed = Math.min(310, 185 + distance * .025);
    obstacles.forEach(o => { o.x -= speed * dt; });
    const lastX = obstacles.reduce((m, o) => Math.max(m, o.x), 0);
    if (lastX < W - 130) obstacles.push({ x: W + rand(150, 260), side: Math.random() < .5 ? 'floor' : 'ceiling' });
    obstacles = obstacles.filter(o => o.x > -45);
    setScore(Math.floor(distance / 10));
    if (obstacles.some(o => o.side === side && o.x < px + 18 && o.x + 28 > px - 10)) { sfx('hit'); return finish('You hit an obstacle. Watch the next lane and flip sooner.'); }
    const mark = Math.floor(currentScore / 100); // a chime every 100 points
    if (mark > lastMark) { lastMark = mark; sfx('coin', Math.min(13, mark)); }
    draw(); rafId = requestAnimationFrame(loop);
  }
  draw(); rafId = requestAnimationFrame(loop);
}

// 4. Memory Pulse — sequence recall with steadily increasing length.
function gameMemoryPulse() {
  playfield.innerHTML = '<div class="pad-grid" id="memoryPads"><button class="memory-pad pad-0" data-pad="0" aria-label="Green pad"></button><button class="memory-pad pad-1" data-pad="1" aria-label="Pink pad"></button><button class="memory-pad pad-2" data-pad="2" aria-label="Blue pad"></button><button class="memory-pad pad-3" data-pad="3" aria-label="Gold pad"></button></div>';
  setMessage('Watch the lights. Repeat the sequence.');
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
    if (chosen !== sequence[input]) { pads.forEach(p => p.classList.remove('active')); sfx('miss'); return finish('That sequence did not match. Try remembering the full pattern.'); }
    input++;
    if (input === sequence.length) {
      accepting = false; round++; setLevel(round); setScore((round - 1) * 10);
      window.setTimeout(() => { if (!stopped) sfx('power'); }, 200);
      setMessage('Perfect sequence. Get ready for the next one.');
      sequence.push(Math.floor(Math.random() * 4));
      schedule(showSequence, 850);
    }
  }));
  showSequence();
}

// 5. Perfect Pour — stop a rising meter inside a clear target zone.
function gamePerfectPour() {
  playfield.innerHTML = `
    <div class="pour-wrap">
      <div class="pour-track" id="pourTrack"><div class="pour-target" id="pourTarget"></div><div class="pour-fill" id="pourFill"></div></div>
      <div class="pour-labels"><span>TARGET ZONE</span><strong id="pourRange">55–68%</strong><span>Release inside the green band.</span></div>
    </div>`;
  setMessage('Press and hold to pour. Release inside the green band.');
  const fillEl = $('#pourFill'), targetEl = $('#pourTarget'), rangeEl = $('#pourRange');
  let fill = 0, low = 54, high = 68, pouring = false, last = performance.now(), inBand = false, lastGlug = 0;
  const pourBtn = button('HOLD TO POUR', 'primary-btn big-action');
  pourBtn.style.touchAction = 'none';
  function newTarget() {
    low = Math.floor(rand(43, 65)); high = low + Math.floor(rand(10, 15));
    fill = 0; inBand = false; fillEl.style.height = '0%'; targetEl.style.bottom = `${low}%`; targetEl.style.height = `${high - low}%`;
    rangeEl.textContent = `${low}–${high}%`;
  }
  function stopPour() {
    if (!pouring || stopped) return;
    pouring = false;
    if (fill >= low && fill <= high) {
      const quality = Math.max(1, Math.round(100 - Math.abs(fill - (low + high) / 2) * 5));
      if (quality >= 90) sfx('combo', 10); else sfx('coin', Math.round(quality / 10));
      setScore(currentScore + quality); setLevel(currentLevel + 1);
      setMessage(`Clean pour: ${Math.round(fill)}%. Next glass is ready.`);
      newTarget();
    } else if (fill < low) {
      sfx('miss');
      finish(`Too early — you stopped at ${Math.round(fill)}%. Aim for ${low}–${high}%.`);
    } else {
      sfx('miss');
      finish(`Overflow — you reached ${Math.round(fill)}%. Release before ${high}%.`);
    }
  }
  listen(pourBtn, 'pointerdown', e => { e.preventDefault(); pouring = true; last = performance.now(); try { pourBtn.setPointerCapture(e.pointerId); } catch (_) {} setMessage('Pouring… release in the green zone.'); });
  listen(pourBtn, 'pointerup', e => { e.preventDefault(); stopPour(); });
  listen(pourBtn, 'pointercancel', stopPour);
  listen(pourBtn, 'lostpointercapture', stopPour);
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (pouring) {
      fill += 43 * dt;
      fillEl.style.height = `${Math.min(100, fill)}%`;
      // Pour tone: a soft note about every 110 ms that rises as the glass fills.
      if (now - lastGlug > 110) { lastGlug = now; tone({ f: 200 + fill * 5, d: 0.08, type: 'sine', v: 0.07 }, 'glug', 90); }
      const nowIn = fill >= low && fill <= high;
      if (nowIn && !inBand) sfx('tick');
      inBand = nowIn;
      if (fill >= 100) { sfx('hit'); return finish('The glass overflowed. Release a little earlier next time.'); }
    }
    rafId = requestAnimationFrame(loop);
  }
  newTarget(); rafId = requestAnimationFrame(loop);
}

// 6. Gatekeeper — hit a shrinking timing window.
function gameGatekeeper() {
  const { canvas, ctx, width: W, height: H } = canvasField();
  setMessage('Tap when the pointer enters the green opening.');
  const cx = W / 2, cy = H / 2, radius = 112, target = -Math.PI / 2;
  let angle = Math.PI, speed = 2.35, opening = .43;
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(173,198,235,.2)'; ctx.lineWidth = 15; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, radius, target - opening, target + opening); ctx.strokeStyle = '#88e8ab'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
    const px = cx + Math.cos(angle) * radius, py = cy + Math.sin(angle) * radius;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.strokeStyle = '#ffd36d'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fillStyle = '#ffd36d'; ctx.shadowColor = '#ffd36d'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fillStyle = 'rgba(104,224,223,.15)'; ctx.fill();
    ctx.fillStyle = '#c5d4ec'; ctx.font = '11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TAP THE GAP', cx, H - 28);
  }
  function attempt() {
    if (stopped) return;
    if (Math.abs(wrapAngle(angle - target)) <= opening) {
      setScore(currentScore + 1); setMessage('Perfect timing. The opening is getting smaller.');
      sfx('coin', Math.min(13, currentScore - 1));
      opening = Math.max(.105, opening * .91); speed = Math.min(6.2, speed + .18);
    } else { sfx('miss'); finish('Missed the opening. Watch the pointer for one more moment before tapping.'); }
  }
  listen(canvas, 'pointerdown', e => { e.preventDefault(); attempt(); });
  let last = performance.now();
  function loop(now) { const dt = Math.min(.04, (now - last) / 1000); last = now; angle = (angle + speed * dt) % (Math.PI * 2); draw(); rafId = requestAnimationFrame(loop); }
  draw(); rafId = requestAnimationFrame(loop);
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
  setMessage('Clear as many mazes as you can in 60 seconds. Arrow keys or the pad.');
  let lastSec = 60;
  function clock(now) {
    timeLeft -= Math.min(.1, (now - lastT) / 1000); lastT = now;
    setTime(timeLeft);
    const sec = Math.ceil(timeLeft); // countdown ticks in the last 5 seconds
    if (sec < lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) tone({ f: 880, d: 0.05, type: 'square', v: 0.07 }, 'countdown', 500); }
    if (timeLeft <= 0) return finish(`Time is up. You cleared ${level - 1} maze${level === 2 ? '' : 's'}.`);
    rafId = requestAnimationFrame(clock);
  }
  rafId = requestAnimationFrame(clock);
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
    if (stopped || mazeCleared) return;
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
  setMessage('Remember the glowing tile. Then find it.');
  function round() {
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
          locked = true; schedule(round, 650);
        } else { sfx('miss'); finish('Not that tile. Try to hold the position in your visual memory.'); }
      });
      grid.appendChild(tile);
    }
    playfield.innerHTML = ''; playfield.appendChild(grid);
    const target = grid.children[targetIndex];
    setMessage(`Memorise the glowing tile · ${size} × ${size}`);
    target.classList.add('target');
    tone({ f: 740, f2: 990, d: 0.12, type: 'sine', v: 0.09 }, 'echo', 200);
    schedule(() => target.classList.remove('target'), Math.max(420, 850 - level * 22));
    schedule(() => { locked = false; setMessage('Where was the glowing tile?'); }, Math.max(650, 1100 - level * 25));
  }
  round();
}

// 9. Color Rule — selective attention and rule switching.
function gameColorRule() {
  const palette = [
    { name:'RED', hex:'#f26778' }, { name:'BLUE', hex:'#5a9cf0' },
    { name:'GREEN', hex:'#55c79b' }, { name:'YELLOW', hex:'#f0c45f' }
  ];
  let lives = 3, timeLeft = 30, tick = 0, rule = null, correct = new Set(), boardLocked = false;
  setMessage('Read the rule. Tap every circle that follows it.');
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
        if (stopped || boardLocked || dot.classList.contains('done')) return;
        const isCorrect = except ? color.name !== target.name : color.name === target.name;
        if (isCorrect) {
          dot.classList.add('done'); correct.add(index); setScore(currentScore + 5);
          if (correct.size === correctCount) { boardLocked = true; sfx('power'); setMessage('Rule cleared. New colors, new rule.'); schedule(newBoard, 350); }
          else sfx('pop', Math.min(13, correct.size));
        } else {
          lives--; setMessage(`Wrong color. ${lives} ${lives === 1 ? 'life' : 'lives'} left.`);
          sfx('hurt', 0, 150); buzz(30);
          if (lives <= 0) finish('You used all three lives. Slow down and read the rule first.');
        }
        updateHud();
      });
      board.appendChild(dot);
    });
    playfield.querySelector('.color-board')?.remove(); playfield.appendChild(board); updateHud();
  }
  function updateHud() { hud.textContent = `TIME ${Math.ceil(timeLeft)}s   ·   LIVES ${'♥'.repeat(lives)}`; }
  newBoard();
  let last = performance.now(), lastSec = 30;
  function loop(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now; tick += dt;
    if (tick >= .1) {
      timeLeft -= tick; tick = 0; updateHud();
      const sec = Math.ceil(timeLeft); // countdown ticks in the last 5 seconds
      if (sec < lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) tone({ f: 880, d: 0.05, type: 'square', v: 0.07 }, 'countdown', 500); }
    }
    if (timeLeft <= 0) return finish('Time is up. Keep your attention on the rule, not just the colors.');
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
}

// 10. One-Second Hero — internal time estimation across five attempts.
function gameOneSecondHero() {
  playfield.innerHTML = '<div class="timer-ring"><div><strong id="attemptNumber">01 / 05</strong><span id="targetTime">HOLD FOR 1.00s</span></div></div>';
  setMessage('Press and hold, then release when you think the target time has passed.');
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
  function startHold() { if (stopped || holding) return; holding = true; pressedAt = performance.now(); holdBtn.textContent = 'RELEASE WHEN READY'; sfx('tick', 0, 80); }
  function releaseHold() {
    if (!holding || stopped) return;
    holding = false; holdBtn.textContent = 'PRESS AND HOLD';
    const elapsed = (performance.now() - pressedAt) / 1000;
    const diff = Math.abs(elapsed - target);
    let points = diff <= .07 ? 100 : diff <= .14 ? 75 : diff <= .25 ? 50 : diff <= .4 ? 25 : 0;
    setScore(currentScore + points);
    sfx('click', 0, 80);
    if (points >= 100) sfx('combo', 8); else if (points > 0) sfx('coin', points / 25); else sfx('miss');
    setMessage(`${elapsed.toFixed(2)}s recorded · target ${target.toFixed(2)}s · +${points} points`);
    if (round >= 5) { round = 5; schedule(() => finish('Five attempts complete. Try again and beat your timing score.'), 700); }
    else { round++; setLevel(round); schedule(nextRound, 750); }
  }
  listen(holdBtn, 'pointerdown', e => { e.preventDefault(); startHold(); try { holdBtn.setPointerCapture(e.pointerId); } catch (_) {} });
  listen(holdBtn, 'pointerup', e => { e.preventDefault(); releaseHold(); });
  listen(holdBtn, 'pointercancel', releaseHold);
  listen(window, 'keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); keyHolding = true; startHold(); } });
  listen(window, 'keyup', e => { if (e.code === 'Space' && keyHolding) { e.preventDefault(); keyHolding = false; releaseHold(); } });
  nextRound();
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
