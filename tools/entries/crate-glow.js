'use strict';
// Page data for Crate Glow. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'brain'] (puzzle first).
module.exports = {
    slug: 'crate-glow', title: 'Crate Glow', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261212-b2',
    desc: 'Push glowing crates onto their pads in a neon warehouse. Every level is new, and the solver knows the fewest moves.',
    meta: 'Crate Glow: a box-pushing puzzle in a neon warehouse. Push glowing crates onto their pads, beat the par set by a built-in solver, and handle ice and colour pads in endless generated levels or today\'s 5-level run. Free in your browser.',
    intro: 'Push every glowing crate onto a pad. You can <strong>push</strong> a crate but never pull it, so think before you shove one into a corner. Finish close to <strong>par</strong> for stars and more power.',
    hint: 'Phone: swipe to move, or tap a tile to walk there. Keys: arrows or WASD move, U undoes, R restarts.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'moves', label: 'Moves', init: 0 }],
    howIntro: 'You drive a little gold loader through a dark warehouse. Every level is built fresh by playing it backwards from the solved state, then a solver checks it and works out par, the fewest moves it can be done in.',
    how: [
      '<strong>Move:</strong> swipe on a phone (keep dragging to take more steps), or use the arrow keys or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>. Tap any free tile to walk there.',
      '<strong>Push:</strong> walk into a crate to push it one tile. You can never pull, so a crate pushed into a corner is stuck. A stuck crate flashes red.',
      '<strong>Undo and restart:</strong> <kbd>U</kbd> (or the Undo button) takes back your last move, <kbd>R</kbd> starts the level again. Both are always allowed, but undo costs 5 points and restart 20.',
      '<strong>Par and stars:</strong> finish in par moves for 3 stars and a perfect bonus that grows with every perfect level in a row. A few moves over par still earns 2 stars.',
      '<strong>Ice:</strong> a crate pushed onto ice keeps sliding until it hits something or reaches normal floor.',
      '<strong>Colour pads:</strong> on later levels each crate only locks onto a pad of its own colour.',
      '<strong>Endless:</strong> the power bar drains while you play. Every cleared level refills it, more for fewer moves. When it runs dry the lights go out.',
      '<strong>Today\'s run</strong> gives everyone the same 5 levels with no clock. Your total moves against the total par is the number to beat.'
    ],
    art: `<defs><radialGradient id="art-crate-glow-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#1a1d3f"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<filter id="art-crate-glow-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<linearGradient id="art-crate-glow-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#272d5a"/><stop offset="1" stop-color="#161a36"/></linearGradient>
<linearGradient id="art-crate-glow-ice" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfefff" stop-opacity="0.45"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0.08"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-crate-glow-bg)"/>
<g stroke="#4D8DFF" stroke-opacity="0.06"><path d="M-100 0 L125 225 M-50 0 L175 225 M0 0 L225 225 M50 0 L275 225 M100 0 L325 225 M150 0 L375 225 M200 0 L425 225 M250 0 L475 225"/></g>
<g fill="#10162c"><rect x="62" y="40" width="44" height="44" rx="5"/><rect x="108" y="40" width="44" height="44" rx="5"/><rect x="154" y="40" width="44" height="44" rx="5"/><rect x="200" y="40" width="44" height="44" rx="5"/><rect x="246" y="40" width="44" height="44" rx="5"/><rect x="292" y="40" width="44" height="44" rx="5"/>
<rect x="62" y="86" width="44" height="44" rx="5"/><rect x="108" y="86" width="44" height="44" rx="5"/><rect x="154" y="86" width="44" height="44" rx="5"/><rect x="292" y="86" width="44" height="44" rx="5"/>
<rect x="62" y="132" width="44" height="44" rx="5"/><rect x="108" y="132" width="44" height="44" rx="5"/><rect x="154" y="132" width="44" height="44" rx="5"/><rect x="200" y="132" width="44" height="44" rx="5"/><rect x="246" y="132" width="44" height="44" rx="5"/><rect x="292" y="132" width="44" height="44" rx="5"/></g>
<g fill="#12324d"><rect x="200" y="86" width="44" height="44" rx="5"/><rect x="246" y="86" width="44" height="44" rx="5"/></g>
<g fill="url(#art-crate-glow-ice)"><rect x="200" y="86" width="44" height="44" rx="5"/><rect x="246" y="86" width="44" height="44" rx="5"/></g>
<g stroke="#e6faff" stroke-opacity="0.5" stroke-width="2"><path d="M208 112 L222 96 M218 124 L236 104 M254 112 L268 96 M264 124 L282 104"/></g>
<g fill="url(#art-crate-glow-wall)"><rect x="16" y="40" width="44" height="44" rx="6"/><rect x="16" y="86" width="44" height="44" rx="6"/><rect x="16" y="132" width="44" height="44" rx="6"/><rect x="338" y="40" width="44" height="44" rx="6"/><rect x="338" y="86" width="44" height="44" rx="6"/><rect x="338" y="132" width="44" height="44" rx="6"/>
<rect x="62" y="0" width="274" height="38" rx="6"/><rect x="62" y="178" width="274" height="47" rx="6"/></g>
<g stroke="#a78bfa" stroke-width="2.4" stroke-linecap="round"><path d="M64 37.5 H334 M64 178.5 H334 M58.5 42 V174 M339.5 42 V174"/></g>
<g stroke="#8B5CF6" stroke-width="6" stroke-opacity="0.35" filter="url(#art-crate-glow-blur)"><path d="M64 37.5 H334 M64 178.5 H334 M58.5 42 V174 M339.5 42 V174"/></g>
<circle cx="314" cy="108" r="26" fill="#35D9F2" fill-opacity="0.45" filter="url(#art-crate-glow-blur)"/>
<circle cx="314" cy="108" r="14" fill="none" stroke="#35D9F2" stroke-width="2.5"/><path d="M314 103 l5 5 -5 5 -5 -5z" fill="#35D9F2"/>
<circle cx="130" cy="154" r="15" fill="none" stroke="#F472B6" stroke-width="2.5"/><path d="M130 149 l5 5 -5 5 -5 -5z" fill="#F472B6"/>
<rect x="250" y="90" width="36" height="36" rx="6" fill="#35D9F2" fill-opacity="0.35" filter="url(#art-crate-glow-blur)"/>
<rect x="252" y="91" width="34" height="34" rx="6" fill="#161c3a" stroke="#35D9F2" stroke-width="3"/><rect x="260" y="99" width="18" height="18" rx="2" fill="none" stroke="#35D9F2" stroke-width="2" stroke-opacity="0.7"/>
<g stroke="#bfefff" stroke-width="2.5" stroke-linecap="round" stroke-opacity="0.75"><path d="M202 100 h30 M196 108 h40 M202 116 h30"/></g>
<rect x="114" y="46" width="34" height="34" rx="6" fill="#F472B6" fill-opacity="0.3" filter="url(#art-crate-glow-blur)"/>
<rect x="114" y="46" width="34" height="34" rx="6" fill="#161c3a" stroke="#F472B6" stroke-width="3"/><rect x="122" y="54" width="18" height="18" rx="2" fill="none" stroke="#F472B6" stroke-width="2" stroke-opacity="0.7"/>
<rect x="68" y="92" width="34" height="34" rx="6" fill="#8B5CF6" fill-opacity="0.55" stroke="#ffffff" stroke-width="3"/><rect x="76" y="100" width="18" height="18" rx="2" fill="none" stroke="#ffffff" stroke-width="2"/><circle cx="85" cy="109" r="3" fill="#fff"/>
<circle cx="85" cy="109" r="34" fill="none" stroke="#8B5CF6" stroke-width="2" stroke-opacity="0.5"/>
<g fill="#c4b5fd"><circle cx="58" cy="78" r="2.5"/><circle cx="118" cy="98" r="2"/><circle cx="104" cy="134" r="2.5"/><circle cx="66" cy="140" r="1.8"/><circle cx="112" cy="84" r="1.6"/></g>
<circle cx="176" cy="108" r="30" fill="#FFD166" fill-opacity="0.35" filter="url(#art-crate-glow-blur)"/>
<rect x="160" y="94" width="8" height="28" rx="3" fill="#3a2f12"/><rect x="184" y="94" width="8" height="28" rx="3" fill="#3a2f12"/>
<circle cx="176" cy="108" r="13" fill="#FFD166" stroke="#fff3c4" stroke-width="1.5"/>
<ellipse cx="182" cy="108" rx="4" ry="8" fill="#0b1020"/><circle cx="182" cy="104.5" r="1.6" fill="#7ff3ff"/><circle cx="182" cy="111.5" r="1.6" fill="#7ff3ff"/>`
  };
