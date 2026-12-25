'use strict';
// Page data for Lamp Cast (slug shadow-fit). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'brain'] (puzzle first).
module.exports = {
    slug: 'shadow-fit', title: 'Lamp Cast', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261225-b7',
    desc: 'Turn a floating sculpture of glowing cubes until its shadow fills the outline on the wall, then cast the light.',
    meta: 'Lamp Cast: a 3D shadow puzzle. Turn a sculpture of glowing cubes a quarter turn at a time until its shadow fits the outline on the wall, cast blind for bonus points, then match two shadows at once. Free in your browser.',
    intro: 'A sculpture of cubes floats in front of a lamp. <strong>Turn it</strong> until its shadow would fill the gold outline on the wall, then tap <strong>CAST</strong>. Soon the lamp goes out while you turn: picture the shadow, or spend a spark to peek. A wrong cast costs a heart.',
    hint: 'Phone: swipe the shape or tap the arrows to turn it, tap CAST. Mouse: click the arrows and CAST. Keys: arrows or WASD to turn, Space to cast, Shift or E to peek.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: '1-1' }],
    howIntro: 'Every puzzle is a small shape made of cubes and a target outline on the wall. The lamp throws the shape\'s shadow straight back onto the wall, so the shadow is what you would see looking at the shape from the front.',
    how: [
      '<strong>Turn:</strong> swipe left, right, up or down on the shape, or tap the arrow buttons, to give it a quarter turn that way. Keys: arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>.',
      '<strong>Cast:</strong> when you think the shadow fills the gold outline exactly, tap <strong>CAST</strong> or press <kbd>Space</kbd>. A fit scores; a wrong cast costs a heart and shows you where the shadow really fell.',
      '<strong>Lamp out:</strong> from stage 2 the shadow is hidden while you turn. <strong>Peek</strong> (the eye, or <kbd>Shift</kbd> / <kbd>E</kbd>) spends a spark to light the lamp until your next turn.',
      '<strong>Blind streak:</strong> a fit cast without peeking and without a miss scores x1.5, then x2, up to x3 in a row. Peek to play safe, or trust your eye for the big points.',
      '<strong>Stages:</strong> First Light, Lamp Out, Depth (real 3D shapes, where cubes hide behind each other), Twin Lamps (a lamp above adds a floor shadow, and both must fit) and the final Eclipse set. Beat all five, then the Afterglow puzzles go on.',
      '<strong>Move limit:</strong> from stage 3, fit a shape in the fewest possible turns for 3 stars and bonus points. Each stage cleared gives back a heart and a spark.',
      '<strong>Fair puzzles:</strong> every target is the real shadow of the shape after some turns, and a search over all 24 ways the shape can face sets the move limit, so it is always exact.',
      '<strong>Time rush:</strong> fit as many shadows as you can against the clock. Fits add time, a peek costs 3 seconds and a wrong cast 6. <strong>Today\'s run</strong> gives everyone the same puzzles for the day.'
    ],
    art: `<defs><radialGradient id="art-shadow-fit-bg" cx="0.45" cy="0.4" r="0.85"><stop offset="0" stop-color="#1d2046"/><stop offset="1" stop-color="#070812"/></radialGradient>
<linearGradient id="art-shadow-fit-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffe6a8" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd166" stop-opacity="0.08"/></linearGradient>
<radialGradient id="art-shadow-fit-lamp"><stop offset="0" stop-color="#fff6dc"/><stop offset="0.35" stop-color="#ffd166" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-shadow-fit-lit" cx="0.5" cy="0.55" r="0.6"><stop offset="0" stop-color="#ffe6aa" stop-opacity="0.3"/><stop offset="1" stop-color="#ffe6aa" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-shadow-fit-bg)"/>
<g stroke="#7884ff" stroke-opacity="0.08"><path d="M0 170h400M0 190h400M0 212h400M60 225L150 160M200 225v-65M340 225L250 160"/></g>
<rect x="214" y="22" width="166" height="134" rx="12" fill="#151a30" stroke="#8b5cf6" stroke-width="2.5"/>
<rect x="214" y="22" width="166" height="134" rx="12" fill="url(#art-shadow-fit-lit)"/>
<g stroke="#a0aaff" stroke-opacity="0.07"><path d="M214 48h166M214 74h166M214 100h166M214 126h166"/></g>
<path d="M52 196 L214 34 L214 150 Z" fill="url(#art-shadow-fit-beam)"/>
<path d="M310 44h30v90h-90v-30h60z" fill="#05060d"/>
<path d="M310 44h30v90h-90v-30h60z" fill="none" stroke="#a3e635" stroke-width="7" stroke-opacity="0.25" stroke-linejoin="round"/>
<path d="M310 44h30v90h-90v-30h60z" fill="none" stroke="#a3e635" stroke-width="3" stroke-linejoin="round"/>
<g stroke="#c4f7ff" stroke-width="1.3" stroke-linejoin="round">
<path d="M118.0 70.0L140.5 83.0L118.0 96.0L95.5 83.0z" fill="#7fe6f7"/><path d="M95.5 83.0L118.0 96.0L118.0 122.0L95.5 109.0z" fill="#2fa9c9"/><path d="M140.5 83.0L118.0 96.0L118.0 122.0L140.5 109.0z" fill="#1a6f8e"/>
<path d="M140.5 83.0L163.0 96.0L140.5 109.0L118.0 96.0z" fill="#7fe6f7"/><path d="M118.0 96.0L140.5 109.0L140.5 135.0L118.0 122.0z" fill="#2fa9c9"/><path d="M163.0 96.0L140.5 109.0L140.5 135.0L163.0 122.0z" fill="#1a6f8e"/>
<path d="M95.5 83.0L118.0 96.0L95.5 109.0L73.0 96.0z" fill="#7fe6f7"/><path d="M73.0 96.0L95.5 109.0L95.5 135.0L73.0 122.0z" fill="#2fa9c9"/><path d="M118.0 96.0L95.5 109.0L95.5 135.0L118.0 122.0z" fill="#1a6f8e"/>
<path d="M163.0 96.0L185.5 109.0L163.0 122.0L140.5 109.0z" fill="#7fe6f7"/><path d="M140.5 109.0L163.0 122.0L163.0 148.0L140.5 135.0z" fill="#2fa9c9"/><path d="M185.5 109.0L163.0 122.0L163.0 148.0L185.5 135.0z" fill="#1a6f8e"/>
<path d="M163.0 70.0L185.5 83.0L163.0 96.0L140.5 83.0z" fill="#7fe6f7"/><path d="M140.5 83.0L163.0 96.0L163.0 122.0L140.5 109.0z" fill="#2fa9c9"/><path d="M185.5 83.0L163.0 96.0L163.0 122.0L185.5 109.0z" fill="#1a6f8e"/>
<path d="M163.0 44.0L185.5 57.0L163.0 70.0L140.5 57.0z" fill="#7fe6f7"/><path d="M140.5 57.0L163.0 70.0L163.0 96.0L140.5 83.0z" fill="#2fa9c9"/><path d="M185.5 57.0L163.0 70.0L163.0 96.0L185.5 83.0z" fill="#1a6f8e"/>
</g>
<ellipse cx="130" cy="168" rx="58" ry="7" fill="#000" fill-opacity="0.45"/>
<circle cx="52" cy="196" r="38" fill="url(#art-shadow-fit-lamp)"/>
<path d="M38 206 l6 -13 h16 l6 13 z" fill="#1b2034" stroke="#ffd166" stroke-width="1.5"/><circle cx="52" cy="191" r="5" fill="#fff6dc"/>
<g fill="#ffd166"><path d="M262 172 l4.5 9 10 1.5 -7.2 7 1.7 10 -9 -4.7 -9 4.7 1.7 -10 -7.2 -7 10 -1.5z"/><path d="M297 172 l4.5 9 10 1.5 -7.2 7 1.7 10 -9 -4.7 -9 4.7 1.7 -10 -7.2 -7 10 -1.5z"/><path d="M332 172 l4.5 9 10 1.5 -7.2 7 1.7 10 -9 -4.7 -9 4.7 1.7 -10 -7.2 -7 10 -1.5z"/></g>
<text x="228" y="40" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#c8beff" letter-spacing="2">WALL</text>`
  };
