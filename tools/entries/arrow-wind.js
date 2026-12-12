'use strict';
// Page data for Arrow Wind. See tools/new-games.js for the fields.
module.exports = {
    slug: 'arrow-wind', title: 'Arrow Wind', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'casual'], v: '20261212-b4',
    desc: 'Neon archery in the wind: pull back to draw, read the flag, and land ten-arrow ends of bullseyes at changing distances.',
    meta: 'Arrow Wind: a neon archery game. Pull back to draw the bow and aim, watch the arrow fly a real arc while the wind pushes it, and score rings and bullseye streaks over ten-arrow ends against moving targets. Free in your browser.',
    intro: 'Press and <strong>pull down</strong> to draw the bow, slide sideways to aim, and let go to shoot. The sight shows where the arrow lands with no wind, so read the flag and aim into the wind. Score enough in each end of ten arrows to shoot the next.',
    hint: 'Phone or mouse: press, pull down and sideways, let go. Keys: arrows or WASD to draw and aim, Space to shoot, Shift for fine aim.',
    modes: true,
    stats: [{ id: 'end', label: 'End', init: 1 }, { id: 'arrows', label: 'Arrows', init: 10 }],
    howIntro: 'You stand on the shooting line of a night range. Each arrow flies on a real arc, and the wind pushes it sideways the whole way, more the farther it has to go.',
    how: [
      '<strong>Draw:</strong> press anywhere and pull down. The more you pull, the faster and higher the arrow flies, so far targets need a long pull. Let go to shoot, or let go with almost no pull to put the bow down.',
      '<strong>Aim:</strong> pull to one side and the arrow points the other way, like a real bowstring. The white sight shows where the arrow will land if there were no wind.',
      '<strong>Wind:</strong> the flag by the target, the drifting motes and the wind box show which way and how hard it blows. Aim upwind: the stronger the wind and the farther the target, the more you need. The little target at the top right shows your aim and where the arrow really landed.',
      '<strong>Rings:</strong> 10 for the gold centre down to 1 for the outer white ring. Bullseyes in a row add a streak bonus of 5, 10, 15 and more, and a bullseye plays in slow motion.',
      '<strong>Bonus orbs:</strong> glowing orbs drift in front of some targets. Shoot through one on the way for 12 points, or 20 for a gold one.',
      '<strong>Ends:</strong> an end is ten arrows at changing distances. Reach the end\'s target score to shoot the next. Later ends bring gusting wind, moving targets and farther distances.',
      '<strong>Hold steady:</strong> keep a strong draw for too long and your arm starts to shake.',
      '<strong>Keyboard:</strong> <kbd>↑</kbd> <kbd>↓</kbd> or <kbd>W</kbd> <kbd>S</kbd> change the draw, <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> aim, <kbd>Shift</kbd> for fine moves, <kbd>Space</kbd> to shoot.',
      '<strong>Fair wind:</strong> every arrow is checked when an end is made, so the aim it needs, wind and moving target included, is always well inside the bow\'s reach.',
      '<strong>Today\'s run</strong> is three ends with the same targets and wind for everyone today, with no knock-out.'
    ],
    art: `<defs><linearGradient id="art-arrow-wind-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080A12"/><stop offset="0.62" stop-color="#151c44"/><stop offset="1" stop-color="#2a1d5c"/></linearGradient>
<radialGradient id="art-arrow-wind-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.8"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-arrow-wind-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120f2c"/><stop offset="1" stop-color="#111522"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-arrow-wind-sky)"/>
<rect y="140" width="400" height="85" fill="url(#art-arrow-wind-ground)"/>
<path d="M0 140 L60 128 L110 134 L170 122 L230 132 L300 120 L360 130 L400 124 L400 140Z" fill="#151a3a" stroke="#8B5CF6" stroke-opacity="0.6" stroke-width="1.5"/>
<g stroke="#4D8DFF" stroke-opacity="0.2"><path d="M200 140 L40 225M200 140 L120 225M200 140 L280 225M200 140 L360 225M0 160 H400M0 186 H400"/></g>
<path d="M200 140 L-20 225M200 140 L420 225" stroke="#35D9F2" stroke-opacity="0.45" stroke-width="2"/>
<path d="M262 150 L278 104 L294 150" fill="none" stroke="#8B5CF6" stroke-width="3" stroke-opacity="0.85"/>
<circle cx="278" cy="96" r="46" fill="url(#art-arrow-wind-glow)" opacity="0.35"/>
<circle cx="278" cy="96" r="40" fill="#cfd6ff" fill-opacity="0.3" stroke="#cfd6ff" stroke-width="1.5"/>
<circle cx="278" cy="96" r="32" fill="#8B5CF6" fill-opacity="0.35" stroke="#8B5CF6" stroke-width="1.5"/>
<circle cx="278" cy="96" r="24" fill="#4D8DFF" fill-opacity="0.4" stroke="#4D8DFF" stroke-width="1.5"/>
<circle cx="278" cy="96" r="16" fill="#F472B6" fill-opacity="0.45" stroke="#F472B6" stroke-width="1.5"/>
<circle cx="278" cy="96" r="8" fill="#FFD166" stroke="#fff6da" stroke-width="1"/>
<path d="M232 34 V112" stroke="#9aa6e8" stroke-width="2"/>
<path d="M232 36 C246 32 258 42 272 36 L272 54 C258 60 246 50 232 54Z" fill="#F472B6" fill-opacity="0.6" stroke="#F472B6" stroke-width="1.5"/>
<g stroke="#35D9F2" stroke-linecap="round" stroke-opacity="0.7"><path d="M96 70 h18M140 52 h12M70 112 h22M318 60 h14M150 98 h16M342 112 h12M44 44 h10" stroke-width="2"/></g>
<path d="M60 205 Q160 40 276 97" fill="none" stroke="#35D9F2" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" stroke-opacity="0.8"/>
<path d="M214 66 L276 97" stroke="#e9feff" stroke-width="3" stroke-linecap="round"/>
<path d="M214 66 l-9 -9 M214 66 l-12 -1 M214 66 l-2 -12" stroke="#F472B6" stroke-width="2.5" stroke-linecap="round"/>
<g stroke="#FFD166" stroke-width="2" stroke-linecap="round" opacity="0.9"><path d="M300 86 l14 -6M302 104 l14 6M290 70 l6 -12M290 122 l6 12"/></g>
<path d="M40 225 C10 190 14 150 46 128" fill="none" stroke="#35D9F2" stroke-width="5" stroke-linecap="round"/>
<path d="M46 128 L72 225" stroke="#E6EBFF" stroke-opacity="0.8" stroke-width="1.5"/>
<text x="356" y="40" font-family="system-ui,sans-serif" font-weight="900" font-size="22" fill="#FFD166" text-anchor="middle">10</text>
<text x="356" y="56" font-family="system-ui,sans-serif" font-weight="800" font-size="9" fill="#35D9F2" text-anchor="middle" letter-spacing="1.5">BULLSEYE</text>`
  };
