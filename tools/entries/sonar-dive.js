'use strict';
// Page data for Sonar Dive. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['arcade', 'brain'] (arcade first).
module.exports = {
    slug: 'sonar-dive', title: 'Sonar Dive', tag: 'Arcade', tagClass: '', category: 'arcade', cats: ['arcade', 'brain'], v: '20261212-b6',
    desc: 'Sink a tiny sub through a pitch-dark cave. Ping your sonar to light the walls for two seconds, then steer from memory.',
    meta: 'Sonar Dive: a dark cave diving game. Steer a tiny submarine down a pitch-black underwater cave, send sonar pings that light the walls, mines and pearls for a moment, and remember the way while your sonar recharges. Free in your browser.',
    intro: 'Your sub sinks through a cave in total darkness. <strong>Tap</strong> to send a sonar ping: a ring of light shows the walls, mines and pearls for about two seconds, then the dark returns. Pings recharge slowly, so <strong>remember the way</strong>. Three hull hits end the dive.',
    hint: 'Phone or mouse: hold to steer toward your finger or pointer, tap or click to ping. Keys: arrows or WASD to steer, Space to ping.',
    modes: true,
    stats: [{ id: 'depth', label: 'Depth', init: '0 m' }, { id: 'pearls', label: 'Pearls', init: 0 }],
    howIntro: 'The cave scrolls past as you sink. It is dark, except for a small glow around your sub and anything your sonar touches.',
    how: [
      '<strong>Ping:</strong> tap, click, or press <kbd>Space</kbd>. The ring spreads out from your sub and lights everything it passes for about two seconds. You hold up to 3 pings; the dots at the bottom show them refilling, one every few seconds.',
      '<strong>Steer:</strong> hold your finger down and the sub swims toward it, stopping just above your thumb. With a mouse, hold the button and it swims to the pointer. Keys: arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>. Let go and the sub drifts down with the current.',
      '<strong>Hull:</strong> a wall or a mine costs one of 3 hull points. A crash lights the walls nearby for a moment. Green hull patches repair one point.',
      '<strong>Mines:</strong> shallow mines blink a faint red light now and then. Below 400 m they are silent, so only your sonar shows them.',
      '<strong>Pearls:</strong> 10 points each, gold ones 40. Grab one while your sonar is dark, from memory, for a <strong>Blind</strong> double score.',
      '<strong>Glowing fish</strong> light up the rock around them. Swim into one for a free extra-wide ping.',
      '<strong>Score:</strong> one point per metre, plus pearls. The cave narrows and the current quickens the deeper you go.',
      '<strong>Fair caves:</strong> each stretch of cave is tested before you reach it. A sub moving at half your top side speed must be able to get through it in a gap at least 46 px wide (your sub is 26 px long), and no side branch may be a dead end. Stretches that fail are rebuilt.',
      '<strong>Today\'s run</strong> gives everyone the same cave, mines and pearls for the day.'
    ],
    art: `<defs><radialGradient id="art-sonar-dive-bg" cx="0.42" cy="0.42" r="0.8"><stop offset="0" stop-color="#111a33"/><stop offset="1" stop-color="#05060d"/></radialGradient>
<radialGradient id="art-sonar-dive-lit" cx="168" cy="96" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="art-sonar-dive-mask"><rect width="400" height="225" fill="url(#art-sonar-dive-lit)"/></mask>
<radialGradient id="art-sonar-dive-glow"><stop offset="0" stop-color="#A3E635" stop-opacity="0.55"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient>
<radialGradient id="art-sonar-dive-sub"><stop offset="0" stop-color="#ffe9b0" stop-opacity="0.5"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-sonar-dive-bg)"/>
<g fill="#cfd8ff" fill-opacity="0.25"><rect x="30" y="40" width="2" height="2"/><rect x="350" y="30" width="2" height="2"/><rect x="300" y="190" width="1.5" height="1.5"/><rect x="80" y="200" width="2" height="2"/><rect x="250" y="20" width="1.5" height="1.5"/></g>
<g mask="url(#art-sonar-dive-mask)">
<path d="M0 0 H70 C88 40 52 80 66 120 C80 160 40 190 58 225 H0Z" fill="#35D9F2" fill-opacity="0.14"/>
<path d="M70 0 C88 40 52 80 66 120 C80 160 40 190 58 225" fill="none" stroke="#35D9F2" stroke-width="3"/>
<path d="M400 0 H262 C246 36 290 70 270 110 C252 150 300 180 284 225 H400Z" fill="#35D9F2" fill-opacity="0.14"/>
<path d="M262 0 C246 36 290 70 270 110 C252 150 300 180 284 225" fill="none" stroke="#35D9F2" stroke-width="3"/>
<path d="M150 170 C160 150 190 150 196 176 C200 196 160 200 150 170Z" fill="#35D9F2" fill-opacity="0.16" stroke="#35D9F2" stroke-width="2.5"/>
<g stroke="#F472B6" stroke-width="2.5"><circle cx="226" cy="140" r="8" fill="#1a0b16"/><path d="M226 127v-5M226 153v5M213 140h-5M239 140h5M217 131l-4-4M235 149l4 4M235 131l4-4M217 149l-4 4"/></g>
<circle cx="226" cy="140" r="2.5" fill="#ff4d6d"/>
<circle cx="112" cy="150" r="5" fill="#f4f0ff"/><circle cx="240" cy="64" r="6" fill="#FFD166"/>
</g>
<g fill="none" stroke="#c8f5ff"><circle cx="168" cy="96" r="44" stroke-opacity="0.7" stroke-width="2.5"/><circle cx="168" cy="96" r="88" stroke-opacity="0.4" stroke-width="2"/><circle cx="168" cy="96" r="132" stroke-opacity="0.18" stroke-width="2"/></g>
<circle cx="168" cy="96" r="36" fill="url(#art-sonar-dive-sub)"/>
<g transform="translate(168 96)"><ellipse cx="0" cy="0" rx="17" ry="9" fill="#FFD166" stroke="#fff2c6" stroke-width="2"/><rect x="-4" y="-15" width="10" height="7" fill="#FFD166"/><rect x="1" y="-19" width="2.5" height="5" fill="#FFD166"/><circle cx="7" cy="-1" r="4" fill="#0b1530"/><circle cx="7.8" cy="-1.6" r="2.6" fill="#35D9F2"/><rect x="-23" y="-4" width="4" height="8" fill="#FFD166" fill-opacity="0.8"/></g>
<circle cx="330" cy="60" r="34" fill="url(#art-sonar-dive-glow)"/>
<g transform="translate(330 60)"><ellipse cx="0" cy="0" rx="10" ry="5.5" fill="#d9ff8a"/><path d="M-9 0 L-17 -6 L-17 6Z" fill="#d9ff8a"/><circle cx="5" cy="-1" r="1.5" fill="#0b1a05"/></g>
<g fill="#8B5CF6" fill-opacity="0.5"><circle cx="196" cy="125" r="2"/><circle cx="130" cy="210" r="2"/></g>`
  };
