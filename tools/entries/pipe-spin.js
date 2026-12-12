'use strict';
// Page data for Pipe Spin. See tools/new-games.js for the fields.
module.exports = {
    slug: 'pipe-spin', title: 'Pipe Spin', tag: 'Puzzle', tagClass: '', category: 'puzzle', v: '20261212-1',
    desc: 'Spin pipe tiles to steer glowing liquid into every drain before the flow spills.',
    meta: 'Pipe Spin: a fast pipe puzzle. Turn pipe tiles to link the source to every drain before the glowing liquid arrives. Bigger boards, faster flow, locked tiles, stars and two colours that must not mix. Free in your browser.',
    intro: 'Tap a pipe to turn it. When the countdown ends, glowing liquid flows out of the source. Link it to <strong>every drain</strong> before it reaches an open end, because one spill ends the run.',
    hint: 'Phone: tap a pipe to turn it. Mouse: click to turn, right click to turn back. Keys: arrows move, Space turns, F lets the flow go.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }],
    howIntro: 'Each board hides a working route from the glowing source to its drains. The pipes are scrambled, and some extra pipes are there only to confuse you.',
    how: [
      '<strong>Turn:</strong> tap or click a pipe to turn it a quarter turn. Right click turns it back. With keys, move with the arrows and press <kbd>Space</kbd> (or <kbd>X</kbd> to turn back).',
      '<strong>Flow:</strong> after the countdown the liquid moves one tile at a time. You can keep turning pipes ahead of it. A tile with liquid in it is fixed.',
      '<strong>Spill:</strong> every open end of the network must lead into a matching pipe. A red glow shows where the flow is about to spill.',
      '<strong>Flow now:</strong> press it (or <kbd>F</kbd>) to start early for a time bonus. While flowing, the same button rushes the flow for double points.',
      '<strong>Later boards:</strong> pipes with rivets are locked, stars give 100 points when the flow runs through them, and blue and pink must never touch.',
      '<strong>Streak:</strong> start the flow early and collect every star for a perfect clear. Perfect clears in a row multiply the level bonus up to x5.',
      '<strong>Today\'s run</strong> gives everyone the same 10 boards for the day.'
    ],
    art: `<defs><radialGradient id="art-ps-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#18215e"/><stop offset="1" stop-color="#060818"/></radialGradient>
<filter id="art-ps-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="400" height="225" fill="url(#art-ps-bg)"/>
<g fill="#0d1232" stroke="#7886ff" stroke-opacity="0.18" stroke-width="1.5"><rect x="62" y="22" width="56" height="56" rx="10"/><rect x="124" y="22" width="56" height="56" rx="10"/><rect x="186" y="22" width="56" height="56" rx="10"/><rect x="248" y="22" width="56" height="56" rx="10"/><rect x="310" y="22" width="56" height="56" rx="10"/><rect x="62" y="84" width="56" height="56" rx="10"/><rect x="124" y="84" width="56" height="56" rx="10"/><rect x="186" y="84" width="56" height="56" rx="10"/><rect x="248" y="84" width="56" height="56" rx="10"/><rect x="310" y="84" width="56" height="56" rx="10"/><rect x="62" y="146" width="56" height="56" rx="10"/><rect x="124" y="146" width="56" height="56" rx="10"/><rect x="186" y="146" width="56" height="56" rx="10"/><rect x="248" y="146" width="56" height="56" rx="10"/><rect x="310" y="146" width="56" height="56" rx="10"/></g>
<rect x="124" y="84" width="56" height="56" rx="10" fill="#171c3d"/>
<g fill="none" stroke-linecap="butt" stroke-linejoin="round">
<path d="M152 143 A31 31 0 0 1 183 112 M245 50 A31 31 0 0 1 276 81 M276 81 V143 M245 112 H307 M338 19 V81" stroke="#5a6fd6" stroke-width="25"/><path d="M152 143 A31 31 0 0 1 183 112 M245 50 A31 31 0 0 1 276 81 M276 81 V143 M245 112 H307 M338 19 V81" stroke="#1e2860" stroke-width="20"/><path d="M152 143 A31 31 0 0 1 183 112 M245 50 A31 31 0 0 1 276 81 M276 81 V143 M245 112 H307 M338 19 V81" stroke="#070a1d" stroke-width="9"/>
<path d="M90 50 H183 A31 31 0 0 1 214 81 V143 A31 31 0 0 0 245 174 H307 A31 31 0 0 0 338 143 V112" stroke="#5a6fd6" stroke-width="25"/><path d="M90 50 H183 A31 31 0 0 1 214 81 V143 A31 31 0 0 0 245 174 H307 A31 31 0 0 0 338 143 V112" stroke="#1e2860" stroke-width="20"/><path d="M90 50 H183 A31 31 0 0 1 214 81 V143 A31 31 0 0 0 245 174 H307 A31 31 0 0 0 338 143 V112" stroke="#070a1d" stroke-width="9"/>
<path d="M90 112 V143 A31 31 0 0 0 121 174 H152" stroke="#5a6fd6" stroke-width="25"/><path d="M90 112 V143 A31 31 0 0 0 121 174 H152" stroke="#1e2860" stroke-width="20"/><path d="M90 112 V143 A31 31 0 0 0 121 174 H152" stroke="#070a1d" stroke-width="9"/>
<path d="M90 50 H183 A31 31 0 0 1 214 81 V150" stroke="#3ef0ff" stroke-width="22" stroke-opacity="0.45" filter="url(#art-ps-glow)"/>
<path d="M90 50 H183 A31 31 0 0 1 214 81 V150" stroke="#3ef0ff" stroke-width="10"/>
<path d="M90 50 H183 A31 31 0 0 1 214 81 V150" stroke="#d6fdff" stroke-width="3" stroke-dasharray="6 9"/>
<path d="M90 112 V143 A31 31 0 0 0 99.1 164.9" stroke="#ff5fb8" stroke-width="22" stroke-opacity="0.45" filter="url(#art-ps-glow)"/>
<path d="M90 112 V143 A31 31 0 0 0 99.1 164.9" stroke="#ff5fb8" stroke-width="10"/>
</g>
<circle cx="214" cy="150" r="16" fill="#3ef0ff" fill-opacity="0.55" filter="url(#art-ps-glow)"/><circle cx="214" cy="150" r="4.5" fill="#ffffff"/><circle cx="99" cy="165" r="12" fill="#ff5fb8" fill-opacity="0.55" filter="url(#art-ps-glow)"/><circle cx="99" cy="165" r="4" fill="#ffffff"/>
<circle cx="90" cy="50" r="18" fill="#070a1d" stroke="#3ef0ff" stroke-width="3.5"/><circle cx="90" cy="50" r="11" fill="#3ef0ff"/><circle cx="86" cy="46" r="3" fill="#ffffff"/>
<circle cx="90" cy="112" r="18" fill="#070a1d" stroke="#ff5fb8" stroke-width="3.5"/><circle cx="90" cy="112" r="11" fill="#ff5fb8"/><circle cx="86" cy="108" r="3" fill="#ffffff"/>
<circle cx="338" cy="112" r="15" fill="#070a1d" stroke="#3ef0ff" stroke-width="3" stroke-dasharray="5 4"/><path d="M332 109 l6 6 6 -6" fill="none" stroke="#3ef0ff" stroke-width="2.5"/>
<circle cx="152" cy="174" r="15" fill="#070a1d" stroke="#ff5fb8" stroke-width="3" stroke-dasharray="5 4"/><path d="M146 171 l6 6 6 -6" fill="none" stroke="#ff5fb8" stroke-width="2.5"/>
<circle cx="276" cy="174" r="18" fill="#ffe27a" fill-opacity="0.35" filter="url(#art-ps-glow)"/>
<path d="M276 163 l3.4 7 7.6 1.1 -5.5 5.4 1.3 7.6 -6.8 -3.6 -6.8 3.6 1.3 -7.6 -5.5 -5.4 7.6 -1.1z" fill="#ffe27a" stroke="#2a1e00" stroke-width="1"/>
<g fill="#cdd6f5" fill-opacity="0.8"><circle cx="131" cy="91" r="2.4"/><circle cx="173" cy="91" r="2.4"/><circle cx="131" cy="133" r="2.4"/><circle cx="173" cy="133" r="2.4"/></g>`
  };
