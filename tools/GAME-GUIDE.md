# Building a new Tiny Arcade game

New games are plain JavaScript on top of `js/kit.js` (window `TA`). There is no
build step for the live site; `tools/build-pages.js` only writes static HTML.
Read `js/kit.js` once and `js/nova-rush.js` (the flagship) as the reference game.

## Files for one game (and only these)

- `js/<slug>.js` - the game. Wrap it in an IIFE, `'use strict'`, no globals except an
  optional debug hook (see Testing). No libraries, no network, no audio files.
- `tools/entries/<slug>.js` - page data, `module.exports = { ... }`. Fields are listed
  at the top of `tools/new-games.js`; copy `tools/entries/nova-rush.js` as a template.
  `art` is SVG inner markup for a 400x225 card picture; make it striking and specific
  to the game, with ids prefixed `art-<slug>` so cards on one page don't clash.
- Preview page: `node tools/build-pages.js --only <slug>` writes `games/<slug>.html`
  without touching `index.html`, `sitemap.xml` or other pages. To list a game on the
  home page, add its slug to `ORDER` in `tools/new-games.js` and run the script with
  no arguments.

## The kit in one page

```js
TA.run({
  slug, width, height,          // fixed logical world, scaled to fit the screen
  maxScale: 1.25,               // cap on desktop
  modes: [{id:'endless',label,hint},{id:'daily',label:"Today's run",hint}],  // optional
  seedSalt: 7,                  // daily seed salt; g.rng is seeded per day in 'daily'
  setup(g)                      // new run: reset ALL state here (called before each start too)
  update(g, dt, rawDt)          // only while playing; dt is scaled by g.timeScale
  draw(g, ctx)                  // world drawing; fx particles are drawn after it
  drawTop(g, ctx)               // HUD / overlays drawn above particles
  idle(g, dt)                   // runs on the start and game-over screens
  down(g, p, e) move(g, p, dx, dy, e) up(g, p, {held, travel, tap}, e)   // world coords
  key(g, code, e) keyup(g, code, e)   // key is called once per press (not on repeat)
  onPause, onResume, onMode
});
```

`g`: `W H ctx fx t score best mode keys ptr timeScale rng state()`,
`addScore(n) setScore(n) stat(id, value) over({title, message, stats:[[label,value]], delay})`,
`sfx(name, p) buzz(ms)`.

Sounds (`g.sfx`): blip select coin(p) pop(p) hit hurt boom dash jump spring land tick
click power win lose combo(n) whoosh miss. `TA.tone({f,f2,d,type,v,at,noise,hp,q})` and
`TA.note(step, base)` (pentatonic) let you make your own, including music.

Effects (`g.fx`): `burst(x,y,color,n,speed,size,life)`, `spray(x,y,color,n,angle,spread,speed,gravity)`,
`ring(x,y,color,r,life)`, `text(x,y,str,color,size)`, `shake(mag,t)`, `flash(color,alpha)`,
`hitstop(seconds)`.

Helpers: `TA.clamp lerp dist ease rng(seed) store.get/set glow(ctx,x,y,r,color,a)
rrect(ctx,x,y,w,h,r) text(ctx,str,x,y,size,color,align,weight)`.

Best scores are saved by the kit when you call `g.over()` (per mode; daily per day).
P or Esc pauses; the page pauses itself when hidden. Enter or Space starts a run.

## The bar for every game

- Original: a genre or mechanic is fine; never another game's name, characters,
  art, levels or look.
- Plays well on a phone held upright (one thumb, no hover, no tiny targets; world about
  480x640 or 400x640 portrait) and on desktop with mouse and keyboard.
- Learnable in 5 seconds, a first death or first win within about 30 seconds, and a
  clear reason to press Play again: score chasing, combos, a rising difficulty curve,
  unlocks or a daily run.
- Juice on every action: sound, particles, shake or flash where it fits, floating
  score text. Never silent, never a still screen.
- Fair: no unavoidable deaths, no randomness that makes a run unwinnable. Prove it in a
  simulation where you can.
- Look: dark neon arcade style matching the site (deep navy background, glowing
  strokes, bold system-ui text). Draw everything on the canvas.
- Performance: steady at 60 fps on a mid phone; cap particles and objects.

## Testing (required before a game counts as done)

The machine has no real browser. `/home/claude/testenv/harness.js` loads a page from the
local server (http://127.0.0.1:8765) in jsdom with node-canvas and a manual clock:

```js
const { load } = require('/home/claude/testenv/harness.js');
const t = await load('games/<slug>.html?debug');
t.step(0.2); t.click('startBtn');          // start a run
t.step(1 / 60);                             // advance one frame
t.key('Space'); t.key('Space', 'keyup');    // always send keyup, or the next press is ignored
t.ptr('pointerdown', x, y, 'touch');        // client coords; the canvas starts at 0,0
t.snap('/path/shot.png');                   // render the canvas to a PNG, then look at it
t.win.TA.current                            // the g object; t.errors lists page errors
```

Expose state for tests only behind `?debug`, like Nova Rush:
`if (/[?&]debug\b/.test(location.search)) window.__<name> = function () { return S; };`

Write a bot that plays many runs and check: no errors, scores and bests save, the run
ends, difficulty rises, nothing impossible happens. Take screenshots at start, mid-run
and game over and look at each.
