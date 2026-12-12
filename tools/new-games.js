/* Data for the newer games. Each entry becomes games/<slug>.html, a card in
   the "New games" section of index.html, and a sitemap URL.
   Game code lives in js/<slug>.js and uses js/kit.js. */
'use strict';
const V = '20261212-1';
module.exports = [
  {
    slug: 'nova-rush', title: 'Nova Rush', tag: 'Action', tagClass: '', category: 'action', v: V, flagship: true,
    desc: 'Dash straight through enemies, chain kills to refill your dash, and pick a new power after every wave.',
    meta: 'Nova Rush: a fast arena game. Dash through enemies, chain kills to keep dashing, choose upgrades between waves and beat the boss every fifth wave. Free in your browser.',
    intro: 'Dash <strong>through</strong> enemies to destroy them. Every kill during a dash refills it, so one good line can wipe out a whole wave. Touching an enemy without dashing costs a heart.',
    hint: 'Phone: drag to move, swipe or tap to dash. Mouse: point to move, click to dash. Keys: WASD or arrows, Space to dash.',
    modes: true,
    stats: [{ id: 'wave', label: 'Wave', init: 1 }],
    howIntro: 'You are a spark of light in an arena that fills with enemies. You can only hurt them by dashing through them.',
    how: [
      '<strong>Phone:</strong> drag anywhere to steer like a touchpad. Swipe quickly, or tap, to dash.',
      '<strong>Mouse:</strong> your spark follows the pointer. Click to dash toward it.',
      '<strong>Keyboard:</strong> <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrows to move, <kbd>Space</kbd> or <kbd>Shift</kbd> to dash.',
      '<strong>Chain:</strong> a kill during a dash refills your dash at once. Keep the chain going for a score multiplier up to x8.',
      '<strong>Enemies:</strong> orange diamonds charge in a straight line, purple hexagons shoot (dash through bullets to destroy them), green circles split in two, blue squares take three hits.',
      '<strong>Upgrades:</strong> after each wave, pick one of three powers. A boss arrives every fifth wave.',
      '<strong>Today\'s run</strong> gives everyone the same waves and upgrade offers for the day.'
    ],
    art: `<defs><radialGradient id="art-nr" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stop-color="#16205a"/><stop offset="1" stop-color="#05060f"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-nr)"/>
<g stroke="#5a78ff" stroke-opacity="0.16"><path d="M0 45h400M0 90h400M0 135h400M0 180h400M80 0v225M160 0v225M240 0v225M320 0v225"/></g>
<path d="M60 170 L250 70" stroke="#7df9ff" stroke-width="14" stroke-linecap="round" stroke-opacity="0.35"/>
<path d="M90 154 L250 70" stroke="#e9feff" stroke-width="5" stroke-linecap="round"/>
<circle cx="250" cy="70" r="20" fill="#7df9ff" fill-opacity="0.35"/><circle cx="250" cy="70" r="10" fill="#e9feff"/>
<path d="M150 112 l14 -6 -4 15z" fill="none" stroke="#ff4fa3" stroke-width="3" stroke-opacity="0.5"/>
<circle cx="168" cy="117" r="3" fill="#ff4fa3"/><circle cx="140" cy="104" r="2.5" fill="#ff4fa3"/><circle cx="160" cy="98" r="2" fill="#ffe27a"/>
<path d="M300 140 l14 0 -7 -13z" fill="#05060f" stroke="#ff4fa3" stroke-width="3"/>
<path d="M330 80 l11 11 -11 11 -11 -11z" fill="#05060f" stroke="#ff9f1c" stroke-width="3"/>
<path d="M95 60 l9 5v10l-9 5-9-5V65z" fill="#05060f" stroke="#a77bff" stroke-width="3"/>
<circle cx="345" cy="175" r="11" fill="#05060f" stroke="#3ddc97" stroke-width="3"/>
<circle cx="200" cy="40" r="3" fill="#ffe27a"/><circle cx="285" cy="110" r="3" fill="#ffe27a"/>`
  }
];
