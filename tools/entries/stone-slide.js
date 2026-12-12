'use strict';
// Page data for Stone Slide. See tools/new-games.js for the fields.
module.exports = {
    slug: 'stone-slide', title: 'Stone Slide', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'casual'], v: '20261212-b6',
    desc: 'Neon curling from above: slide glowing stones into the rings, sweep to carry them farther, curl round blockers and knock them off the ice.',
    meta: 'Stone Slide: a neon curling-style target game seen from above. Drag back to throw a glowing stone down the ice, sweep to make it run farther, swipe to curl it round blockers, and knock pink stones out to score. Endless ends and a daily run. Free in your browser.',
    intro: '<strong>Drag down</strong> and let go to slide your stone at the rings. While it glides, <strong>hold</strong> to sweep it farther and <strong>swipe sideways</strong> once to curl it. A stone counts only if it sits closer to the centre than every pink blocker.',
    hint: 'Phone or mouse: drag down to aim and set power, let go to throw; hold to sweep, swipe to curl. Keys: arrows aim and set power, Space throws, hold Space to sweep, Left or Right to curl.',
    modes: true,
    stats: [{ id: 'end', label: 'End', init: 1 }, { id: 'stones', label: 'Stones', init: 4 }],
    howIntro: 'You look down on a long glowing sheet of ice with a target of rings at the far end. Each end you get four stones. Pink blocker stones are already on the ice.',
    how: [
      '<strong>Throw:</strong> press anywhere and drag down. The farther you pull, the harder the throw, and moving sideways aims it. Let go to throw. The bar on the right shows the power, with a gold <strong>DRAW</strong> mark for a throw that stops on the centre of empty ice, and a small arrow for your last throw.',
      '<strong>Sweep:</strong> while your stone glides, hold (or keep tapping) to sweep the ice in front of it. It slows down less, so it runs farther. The sweep meter on the left only lasts a moment, so save it for when you need it.',
      '<strong>Curl:</strong> once per throw, swipe left or right while the stone glides and it starts to curl that way, bending more as it slows. Use it to get round a guard.',
      '<strong>Lines:</strong> a stone that stops short of the dashed hog line is taken off. Stones that touch the side boards or slide past the back line are out.',
      '<strong>Counting:</strong> after four stones, each of yours touching the rings counts if it is closer to the centre than every pink blocker that touches the rings: 1 point in the outer ring, 2, 3, and 4 on the gold button. Points are times ten and times the end number.',
      '<strong>Knockouts:</strong> knock a blocker off the ice for a bonus, and clear every blocker for a bigger one. Get all four stones counting for a <strong>Full house</strong> bonus.',
      '<strong>Ice:</strong> from end 2 the ice can be keen (stones run farther) or heavy, and from end 3 it can drift to one side. Blue arrows on the ice show the drift.',
      '<strong>Endless:</strong> every end brings more blockers and smaller rings. The run ends after an end where none of your stones counts.',
      '<strong>Today\'s run</strong> is five ends with the same ice and blockers for everyone today, and all five are played.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> aim, <kbd>↑</kbd> <kbd>↓</kbd> set power, <kbd>Space</kbd> throws. While it glides, hold <kbd>Space</kbd> to sweep and press <kbd>←</kbd> or <kbd>→</kbd> to curl.',
      '<strong>Fair ends:</strong> before an end appears, the game tries hundreds of throws on that exact layout and only keeps it if a throw scores and the throws just around it score too.'
    ],
    art: `<defs><linearGradient id="art-stone-slide-ice" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d1328"/><stop offset="0.6" stop-color="#111a33"/><stop offset="1" stop-color="#18234a"/></linearGradient>
<radialGradient id="art-stone-slide-house" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#4D8DFF" stop-opacity="0.45"/><stop offset="1" stop-color="#4D8DFF" stop-opacity="0"/></radialGradient>
<radialGradient id="art-stone-slide-btn" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.9"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-stone-slide-me" cx="0.38" cy="0.35" r="0.65"><stop offset="0" stop-color="#e6fdff"/><stop offset="0.5" stop-color="#1f6f86"/><stop offset="1" stop-color="#0a0f20"/></radialGradient>
<radialGradient id="art-stone-slide-bk" cx="0.38" cy="0.35" r="0.65"><stop offset="0" stop-color="#ffe3f1"/><stop offset="0.5" stop-color="#7a2a58"/><stop offset="1" stop-color="#0a0f20"/></radialGradient>
<radialGradient id="art-stone-slide-glowc" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.7"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-stone-slide-glowp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="#080A12"/>
<rect x="0" y="22" width="400" height="181" fill="url(#art-stone-slide-ice)"/>
<path d="M0 22h400M0 203h400" stroke="#8B5CF6" stroke-width="3"/>
<path d="M0 22h400M0 203h400" stroke="#8B5CF6" stroke-width="9" stroke-opacity="0.18"/>
<path d="M0 112.5h400" stroke="#4D8DFF" stroke-opacity="0.25" stroke-width="1.5"/>
<path d="M150 22v181" stroke="#35D9F2" stroke-opacity="0.55" stroke-width="3" stroke-dasharray="9 7"/>
<path d="M378 22v181" stroke="#8B5CF6" stroke-opacity="0.6" stroke-width="2"/>
<circle cx="300" cy="112.5" r="110" fill="url(#art-stone-slide-house)"/>
<circle cx="300" cy="112.5" r="72" fill="none" stroke="#4D8DFF" stroke-width="3.5"/>
<circle cx="300" cy="112.5" r="52" fill="#8B5CF6" fill-opacity="0.12" stroke="#8B5CF6" stroke-width="3.5"/>
<circle cx="300" cy="112.5" r="30" fill="#35D9F2" fill-opacity="0.12" stroke="#35D9F2" stroke-width="3.5"/>
<circle cx="300" cy="112.5" r="22" fill="url(#art-stone-slide-btn)"/>
<circle cx="300" cy="112.5" r="11" fill="#FFD166" fill-opacity="0.5" stroke="#FFD166" stroke-width="2.5"/>
<path d="M18 186 C 100 178, 160 150, 222 128 S 280 104, 292 108" fill="none" stroke="#35D9F2" stroke-opacity="0.2" stroke-width="16" stroke-linecap="round"/>
<path d="M18 186 C 100 178, 160 150, 222 128 S 280 104, 292 108" fill="none" stroke="#e8fbff" stroke-opacity="0.65" stroke-width="2.5" stroke-linecap="round"/>
<g stroke="#cfefff" stroke-linecap="round" stroke-opacity="0.75" stroke-width="2"><path d="M252 104l10 -9M256 112l12 -5M248 96l6 -10"/></g>
<circle cx="196" cy="180" r="30" fill="url(#art-stone-slide-glowp)"/>
<circle cx="196" cy="180" r="14" fill="url(#art-stone-slide-bk)" stroke="#F472B6" stroke-width="3"/>
<circle cx="196" cy="180" r="7.5" fill="none" stroke="#ffd0e8" stroke-width="1.6"/>
<circle cx="338" cy="62" r="28" fill="url(#art-stone-slide-glowp)"/>
<circle cx="338" cy="62" r="14" fill="url(#art-stone-slide-bk)" stroke="#F472B6" stroke-width="3"/>
<circle cx="338" cy="62" r="7.5" fill="none" stroke="#ffd0e8" stroke-width="1.6"/>
<g fill="#F472B6"><circle cx="356" cy="44" r="3"/><circle cx="364" cy="52" r="2.2"/><circle cx="350" cy="36" r="1.8"/></g>
<path d="M352 48 l22 -20" stroke="#F472B6" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round"/>
<circle cx="296" cy="108" r="34" fill="url(#art-stone-slide-glowc)"/>
<circle cx="296" cy="108" r="15" fill="url(#art-stone-slide-me)" stroke="#35D9F2" stroke-width="3"/>
<path d="M289 104 l14 8" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
<circle cx="296" cy="108" r="21" fill="none" stroke="#FFD166" stroke-width="2"/>
<circle cx="30" cy="84" r="12" fill="url(#art-stone-slide-glowc)"/><circle cx="30" cy="84" r="6" fill="url(#art-stone-slide-me)" stroke="#35D9F2" stroke-width="2"/>
<circle cx="50" cy="84" r="6" fill="url(#art-stone-slide-me)" stroke="#35D9F2" stroke-width="2"/>
<circle cx="70" cy="84" r="6" fill="#1b2036" stroke="#3a4266" stroke-width="2"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="start"><text x="20" y="46" font-size="22" fill="#ffffff">END 3</text><text x="20" y="62" font-size="10" fill="#FFD166" letter-spacing="1.5">BUTTON +120</text></g>`
  };
