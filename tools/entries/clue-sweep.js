'use strict';
// Page data for Fog Reef. See tools/new-games.js for the fields.
module.exports = {
  slug: 'clue-sweep', title: 'Fog Reef', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261226-b9',
  desc: 'Lift the fog off a hidden reef: every number counts the rocks around it, and every board is solvable by logic alone.',
  meta: 'Fog Reef: a number clue deduction puzzle. Tap the fog to chart the water, read how many rocks touch each tile, mark rocks with buoys and clear ten growing reefs with line tiles, big rocks and fog tiles, up to the Great Reef. Every board is checked so it never needs a guess. Free in your browser.',
  intro: 'A reef hides under the fog. <strong>Tap a tile</strong> to chart it: its number says how many rocks touch it. <strong>Hold a tile</strong> to drop a buoy on a rock. Chart every safe tile to clear the stage. Every board can be solved by <strong>logic alone</strong>, and the first tap is always safe.',
  hint: 'Phone: tap to chart, hold to mark a rock, drag to look around big reefs. Mouse: click to chart, right-click to mark. Keys: arrows or WASD move, Space charts, F marks, E lights a flare, Z zooms.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: 1 }, { id: 'hulls', label: 'Hulls', init: '♦♦♦' }],
  howIntro: 'You sail a little lantern boat through a foggy reef and chart it tile by tile. The numbers are your only guide, and they are always enough.',
  how: [
    '<strong>Chart:</strong> tap a foggy tile to open it. Its number counts the rocks in the 8 tiles around it. A tile with no rocks around opens its neighbours by itself.',
    '<strong>Buoys:</strong> hold a tile (or turn on Mark, or right-click) to drop a buoy on a rock you have worked out. Numbers dim when their buoys are all placed, and tapping a dimmed number charts the rest of its tiles at once.',
    '<strong>Hulls:</strong> opening a rock costs one of 3 hulls. Clear a stage with no mistakes and no flares to win a hull back.',
    '<strong>New tiles</strong> arrive one at a time: <strong>line tiles</strong> (with arrows) count only along their row or column, 2 tiles each way; <strong>big rocks</strong> count as 2; <strong>fog tiles</strong> hide their number until a clear tile next to them is open.',
    '<strong>Time bonus:</strong> the gold bar drains while you play. Chart fast for more points, but a rushed tap can cost a hull.',
    '<strong>Flare:</strong> spend points to light any tile safely. A rock it finds is marked for free.',
    '<strong>Stage 10</strong> is the Great Reef, a big board you drag around. Chart it to light the lighthouse, then sail the Open Sea, where each board races a tide clock.',
    '<strong>No guessing, ever:</strong> before you see a board, a solver charts it from your first tap to the last using only what you can see, and the board is thrown away if it would ever need a guess.',
    '<strong>Today\'s run</strong> gives everyone the same reefs for the day (from the same first taps).'
  ],
  art: `<defs><linearGradient id="art-clue-sweep-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121a3d"/><stop offset="1" stop-color="#070912"/></linearGradient>
<linearGradient id="art-clue-sweep-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7b6f0" stop-opacity="0.75"/><stop offset="1" stop-color="#5c60b4" stop-opacity="0.6"/></linearGradient>
<linearGradient id="art-clue-sweep-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2d4ff"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient>
<radialGradient id="art-clue-sweep-beam" cx="1" cy="0" r="1"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-clue-sweep-sea)"/>
<path d="M378 22 L120 225 L250 225 Z" fill="url(#art-clue-sweep-beam)"/>
<g stroke="#35D9F2" stroke-opacity="0.18" fill="none"><path d="M0 200 Q50 192 100 200 T200 200 T300 200 T400 200"/><path d="M0 212 Q50 204 100 212 T200 212 T300 212 T400 212"/></g>
<g transform="translate(88 30)">
<g fill="url(#art-clue-sweep-fog)" stroke="#d6defc" stroke-opacity="0.6" stroke-width="1.5">
<rect x="0" y="0" width="38" height="38" rx="8"/><rect x="42" y="0" width="38" height="38" rx="8"/><rect x="168" y="0" width="38" height="38" rx="8"/>
<rect x="0" y="42" width="38" height="38" rx="8"/><rect x="168" y="42" width="38" height="38" rx="8"/><rect x="210" y="42" width="38" height="38" rx="8" opacity="0.6"/>
<rect x="0" y="84" width="38" height="38" rx="8"/><rect x="42" y="126" width="38" height="38" rx="8"/><rect x="168" y="126" width="38" height="38" rx="8"/><rect x="210" y="84" width="38" height="38" rx="8" opacity="0.6"/>
</g>
<g fill="#101a38" stroke="#4D8DFF" stroke-opacity="0.35">
<rect x="84" y="0" width="38" height="38" rx="7"/><rect x="126" y="0" width="38" height="38" rx="7"/>
<rect x="42" y="42" width="38" height="38" rx="7"/><rect x="84" y="42" width="38" height="38" rx="7"/><rect x="126" y="42" width="38" height="38" rx="7"/>
<rect x="42" y="84" width="38" height="38" rx="7"/><rect x="84" y="84" width="38" height="38" rx="7"/><rect x="126" y="84" width="38" height="38" rx="7"/><rect x="168" y="84" width="38" height="38" rx="7"/>
<rect x="0" y="126" width="38" height="38" rx="7"/><rect x="84" y="126" width="38" height="38" rx="7"/><rect x="126" y="126" width="38" height="38" rx="7"/>
</g>
<g font-family="system-ui,sans-serif" font-weight="900" font-size="24" text-anchor="middle">
<text x="103" y="28" fill="#35D9F2">1</text><text x="61" y="70" fill="#A3E635">2</text><text x="145" y="70" fill="#35D9F2">1</text>
<text x="61" y="112" fill="#FFD166">3</text><text x="187" y="112" fill="#A3E635">2</text><text x="19" y="154" fill="#35D9F2">1</text><text x="145" y="154" fill="#F472B6">4</text>
</g>
<g fill="#35D9F2"><path d="M176 103 l7 -6 v12 z"/><path d="M198 103 l-7 -6 v12 z"/></g>
<path d="M4 76 L12 54 L19 48 L27 60 L34 76 Z" fill="url(#art-clue-sweep-rock)" stroke="#fff" stroke-opacity="0.8"/>
<g transform="translate(187 14)"><line x1="0" y1="8" x2="0" y2="-12" stroke="#e8ecff" stroke-width="2"/><circle cx="0" cy="-13" r="3" fill="#F472B6"/><path d="M-10 4 H10 L6 13 H-6 Z" fill="#F472B6"/></g>
<g transform="translate(19 98)"><circle r="14" fill="#F472B6" fill-opacity="0.25"/><line x1="0" y1="8" x2="0" y2="-12" stroke="#e8ecff" stroke-width="2"/><circle cx="0" cy="-13" r="3" fill="#FFD166"/><path d="M-10 4 H10 L6 13 H-6 Z" fill="#FFD166"/></g>
</g>
<g transform="translate(330 190)"><path d="M-26 -4 H26 L17 10 H-18 Z" fill="#F472B6" stroke="#fff" stroke-opacity="0.7"/><line x1="0" y1="-4" x2="0" y2="-40" stroke="#e8ecff" stroke-width="2"/><path d="M2 -38 L22 -10 H2 Z" fill="#e8ecff"/><circle cx="-4" cy="-26" r="5" fill="#FFD166"/><circle cx="-4" cy="-26" r="14" fill="#FFD166" fill-opacity="0.25"/></g>
<rect x="372" y="10" width="12" height="34" rx="3" fill="#e8ecff"/><rect x="370" y="6" width="16" height="7" rx="2" fill="#FFD166"/>`
};
