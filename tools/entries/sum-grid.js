'use strict';
// Page data for Sum Surge. See tools/new-games.js for the fields.
module.exports = {
    slug: 'sum-grid', title: 'Sum Surge', tag: 'Brain', tagClass: 'amber', category: 'puzzle', v: '20261212-1',
    desc: 'Drag through touching number tiles that add up to the target before the clock runs dry.',
    meta: 'Sum Surge: a fast number puzzle. Drag through touching tiles that add up to the target, chain long paths for huge scores and beat the draining clock. Free in your browser.',
    intro: 'Drag through <strong>touching tiles</strong> (diagonals count) whose numbers add up to the <strong>target</strong>, then let go. Longer paths score much more, and every clear buys you time.',
    hint: 'Phone or mouse: drag across tiles, drag back to undo, let go to clear. Keys: arrows move, Space adds a tile, Enter clears, Backspace undoes.',
    modes: true,
    stats: [{ id: 'target', label: 'Target', init: '?' }],
    howIntro: 'A grid of numbered tiles and a target number. Find a path of touching tiles that adds up to exactly the target. The clock drains all the time, so be quick.',
    how: [
      '<strong>Drag</strong> from tile to tile in any direction, diagonals included. Your running sum follows your finger: gold means it matches, red means you went over.',
      '<strong>Undo</strong> by dragging back onto the tile before. Let go on a gold sum to clear the path.',
      '<strong>Score:</strong> points grow with the square of the path length, so a path of 6 is worth four times a path of 3. Clear again within 5 seconds to build a streak multiplier.',
      '<strong>Time:</strong> each clear adds time, more for longer paths. Every 6 clears the level rises: targets grow and the clock drains faster.',
      '<strong>Special tiles:</strong> <strong>x2</strong> doubles the points for the whole path, the rainbow <strong>star</strong> counts as any number you need, and a <strong>bomb</strong> clears its whole row.',
      '<strong>Chains:</strong> if a refill lines up three or more of the same number, they clear by themselves and leave a bonus tile behind.',
      '<strong>Bonuses:</strong> a path of only prime numbers (2, 3, 5, 7) or of number steps like 3, 4, 5, 6 scores half as much again.',
      '<strong>Keyboard:</strong> arrows move the cursor, <kbd>Space</kbd> starts or extends a path (hold it while pressing arrows to draw), <kbd>Enter</kbd> clears, <kbd>Backspace</kbd> undoes.',
      'There is always at least one path that makes the target. Stuck for a while? Two tiles of an answer start to glow.',
      '<strong>Today\'s run</strong> gives everyone the same tiles and targets for the day.'
    ],
    art: `<defs><radialGradient id="art-sg-bg" cx="0.4" cy="0.45" r="0.75"><stop offset="0" stop-color="#16205a"/><stop offset="1" stop-color="#05060f"/></radialGradient><filter id="art-sg-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="400" height="225" fill="url(#art-sg-bg)"/>
<rect x="22" y="32" width="268" height="164" rx="16" fill="#0e1332" fill-opacity="0.8" stroke="#7df9ff" stroke-opacity="0.18" stroke-width="2"/>
<polyline points="52,62 104,114 156,114 208,166" fill="none" stroke="#ffd84a" stroke-width="16" stroke-opacity="0.35" stroke-linecap="round" stroke-linejoin="round" filter="url(#art-sg-glow)"/>
<rect x="30" y="40" width="44" height="44" rx="10" fill="#ffd84a" fill-opacity="0.45" stroke="#ffd84a" stroke-width="3"/>
<rect x="82" y="40" width="44" height="44" rx="10" fill="#ff5277" fill-opacity="0.14" stroke="#ff5277" stroke-width="2"/>
<rect x="134" y="40" width="44" height="44" rx="10" fill="#3dbbff" fill-opacity="0.14" stroke="#3dbbff" stroke-width="2"/>
<rect x="186" y="40" width="44" height="44" rx="10" fill="#ffd447" fill-opacity="0.14" stroke="#ffd447" stroke-width="2"/>
<rect x="238" y="40" width="44" height="44" rx="10" fill="#b8ff5c" fill-opacity="0.14" stroke="#b8ff5c" stroke-width="2"/>
<rect x="30" y="92" width="44" height="44" rx="10" fill="#d05cff" fill-opacity="0.14" stroke="#d05cff" stroke-width="2"/>
<rect x="82" y="92" width="44" height="44" rx="10" fill="#ffd84a" fill-opacity="0.45" stroke="#ffd84a" stroke-width="3"/>
<rect x="134" y="92" width="44" height="44" rx="10" fill="#ffd84a" fill-opacity="0.45" stroke="#ffd84a" stroke-width="3"/>
<rect x="186" y="92" width="44" height="44" rx="10" fill="#3dbbff" fill-opacity="0.14" stroke="#3dbbff" stroke-width="2"/>
<rect x="238" y="92" width="44" height="44" rx="10" fill="#ff8c42" fill-opacity="0.14" stroke="#ff8c42" stroke-width="2"/>
<rect x="30" y="144" width="44" height="44" rx="10" fill="#ff8c42" fill-opacity="0.14" stroke="#ff8c42" stroke-width="2"/>
<rect x="82" y="144" width="44" height="44" rx="10" fill="#9a6bff" fill-opacity="0.14" stroke="#9a6bff" stroke-width="2"/>
<rect x="134" y="144" width="44" height="44" rx="10" fill="#5b8cff" fill-opacity="0.14" stroke="#5b8cff" stroke-width="2"/>
<rect x="186" y="144" width="44" height="44" rx="10" fill="#ffd84a" fill-opacity="0.45" stroke="#ffd84a" stroke-width="3"/>
<rect x="238" y="144" width="44" height="44" rx="10" fill="#3df5ff" fill-opacity="0.14" stroke="#3df5ff" stroke-width="2"/>
<polyline points="52,62 104,114 156,114 208,166" fill="none" stroke="#ffd84a" stroke-width="4" stroke-opacity="0.9" stroke-linecap="round" stroke-linejoin="round"/>
<text x="52" y="71" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">3</text>
<text x="104" y="71" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">7</text>
<text x="156" y="71" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">2</text>
<text x="208" y="71" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">9</text>
<path d="M260 49 l3.6 8.4 9 .8 -6.8 6 2 8.8 -7.8 -4.6 -7.8 4.6 2 -8.8 -6.8 -6 9 -.8z" fill="#b8ff5c"/>
<text x="52" y="123" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">5</text>
<text x="104" y="123" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">1</text>
<text x="156" y="123" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">6</text>
<text x="208" y="123" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">2</text>
<text x="260" y="123" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">8</text>
<text x="52" y="175" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">8</text><rect x="55" y="148" width="16" height="11" rx="5" fill="#ff5cf0"/><text x="63" y="156.5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="8" fill="#1a0620">x2</text>
<text x="104" y="175" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">4</text>
<text x="156" y="175" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">3</text>
<text x="208" y="175" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">5</text>
<text x="260" y="175" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="24" fill="#ffffff">1</text>
<rect x="306" y="52" width="80" height="78" rx="16" fill="#12173a" stroke="#ffd84a" stroke-width="2.5"/>
<circle cx="346" cy="91" r="44" fill="#ffd84a" fill-opacity="0.12" filter="url(#art-sg-glow)"/>
<text x="346" y="74" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="10" fill="#8f9ad0">TARGET</text>
<text x="346" y="114" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="38" fill="#ffd84a">15</text>
<rect x="306" y="146" width="80" height="8" rx="4" fill="#ffffff" fill-opacity="0.08"/><rect x="306" y="146" width="56" height="8" rx="4" fill="#7df9ff"/>
<text x="346" y="182" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="16" fill="#ffffff">+160</text>
<circle cx="230" cy="150" r="3" fill="#ffd84a"/><circle cx="240" cy="176" r="2.5" fill="#ff5277"/><circle cx="252" cy="160" r="2" fill="#7df9ff"/><circle cx="72" cy="40" r="2.5" fill="#ffd84a"/>`
  };
