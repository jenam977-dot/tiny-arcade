'use strict';
// Page data for Moonpad Hop. See tools/new-games.js for the fields.
module.exports = {
    slug: 'lander-hop', title: 'Moonpad Hop', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261225-b8',
    desc: 'Hold the left or right side to fire a thruster and hop a little lander from pad to pad across six moons, then dock with the mothership.',
    meta: 'Moonpad Hop: a free lander game for phone and desktop. Hold the left or right half of the screen to fire a thruster, land slowly on the pads, refuel and cross six moons of wind, caves and moving pads to dock with the mothership.',
    intro: 'Hold the <strong>left</strong> or <strong>right</strong> half of the game to fire that thruster, or <strong>both</strong> to rise. Land slowly on the glowing pads to refuel and hop on. Six moons, then the mothership.',
    hint: 'Phone: hold the left or right half to fire that thruster, both halves to rise. Mouse: hold the button on the left or right half. Keys: ← → or A D for one thruster, ↑ W or Space for both.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Moon', init: 1 }],
    howIntro: 'You fly a little lander with two thrusters. Each moon has three landing pads to reach in a row; the seventh stop is the mothership.',
    how: [
      '<strong>Phone:</strong> hold the left half of the game to fire the left thruster and drift left, the right half to drift right. Hold both halves to go straight up.',
      '<strong>Mouse:</strong> hold the button on the left or right half. <strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> for one thruster, <kbd>↑</kbd> <kbd>W</kbd> or <kbd>Space</kbd> for both.',
      '<strong>Landing:</strong> touch down slowly and without sliding. The lander\'s eyes and the little gauge beside it turn green when your descent is safe, gold when it is close and red when it is too fast.',
      '<strong>Fuel:</strong> every pad refuels you. Fuel left over when you land is added to your score. You can rest on flat rock, but only pads refuel.',
      '<strong>Bonus pads:</strong> pads marked x2 or x3 sit on peaks, pillars and floating rails. They are harder to reach and score double or triple. A very soft, level landing is a Feather and earns extra; Feathers in a row grow a streak.',
      '<strong>Moons:</strong> each moon adds one new thing: bonus pads, wind, low gravity, caves, moving pads over crystal pits and a cargo pod on a rope. Clearing a moon gives back a lander.',
      '<strong>Mothership:</strong> after the sixth moon, rise gently into the glowing bay to dock and beat the game. The deep-sky moons after it mix everything for score.',
      '<strong>Today\'s run</strong> gives everyone the same moons and pads for the day.'
    ],
    art: `<defs><linearGradient id="art-lander-hop-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="1" stop-color="#1a1240"/></linearGradient>
<radialGradient id="art-lander-hop-pl" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#d9c6ff"/><stop offset="0.6" stop-color="#8B5CF6"/><stop offset="1" stop-color="#1b1140"/></radialGradient>
<linearGradient id="art-lander-hop-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2058"/><stop offset="1" stop-color="#0b0a1c"/></linearGradient>
<linearGradient id="art-lander-hop-fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8"/><stop offset="0.4" stop-color="#FFD166"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-lander-hop-sky)"/>
<g fill="#dfe6ff"><circle cx="30" cy="30" r="1.2"/><circle cx="90" cy="18" r="1"/><circle cx="150" cy="44" r="1.4"/><circle cx="210" cy="14" r="1"/><circle cx="250" cy="60" r="1.2"/><circle cx="370" cy="24" r="1.3"/><circle cx="60" cy="80" r="1"/><circle cx="185" cy="88" r="1"/></g>
<ellipse cx="318" cy="64" rx="74" ry="17" fill="none" stroke="#35D9F2" stroke-opacity="0.55" stroke-width="3" transform="rotate(-18 318 64)"/>
<circle cx="318" cy="64" r="36" fill="url(#art-lander-hop-pl)"/>
<path d="M260 82 A74 17 -18 0 0 380 42" fill="none" stroke="#35D9F2" stroke-width="3" stroke-opacity="0.9"/>
<path d="M0 225 V176 L24 170 H86 L110 182 L140 150 L162 112 L190 104 L214 138 L238 160 L262 168 L280 180 H352 L374 168 L400 150 V225 Z" fill="url(#art-lander-hop-rock)" stroke="#8B5CF6" stroke-width="2.5" stroke-linejoin="round"/>
<rect x="24" y="168" width="62" height="4" fill="#4D8DFF"/>
<rect x="166" y="104" width="30" height="4" fill="#FFD166"/>
<rect x="166" y="78" width="30" height="16" rx="6" fill="#FFD166"/><text x="181" y="90" font-family="system-ui,sans-serif" font-size="12" font-weight="900" fill="#0b0d18" text-anchor="middle">x2</text>
<rect x="282" y="178" width="70" height="4" fill="#A3E635"/>
<circle cx="317" cy="176" r="30" fill="#A3E635" fill-opacity="0.12"/>
<path d="M311 156 l6 7 6-7" fill="none" stroke="#A3E635" stroke-width="3"/>
<g transform="translate(250 92) rotate(12)">
<path d="M-11 12 Q-6 44 -1 12Z" fill="url(#art-lander-hop-fl)"/><path d="M1 12 Q6 44 11 12Z" fill="url(#art-lander-hop-fl)"/>
<path d="M-8 5 L-15 17 M8 5 L15 17" stroke="#9aa7d6" stroke-width="3" stroke-linecap="round"/>
<path d="M-17 3 L-13 -9 Q0 -19 13 -9 L17 3 Q0 12 -17 3Z" fill="#eef2ff" stroke="#4D8DFF" stroke-width="1.5"/>
<ellipse cx="0" cy="-5" rx="9.5" ry="6.5" fill="#0b0f22"/><ellipse cx="-4" cy="-5" rx="2" ry="3" fill="#A3E635"/><ellipse cx="4" cy="-5" rx="2" ry="3" fill="#A3E635"/>
<path d="M0 -14 V-21" stroke="#c9d6ff" stroke-width="2"/><circle cx="0" cy="-23" r="2.6" fill="#F472B6"/></g>
<path d="M234 108 Q220 140 200 150" fill="none" stroke="#35D9F2" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="4 5"/>`
  };
