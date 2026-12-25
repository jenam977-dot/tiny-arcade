'use strict';
// Page data for Atoll Atlas. See tools/new-games.js for the fields.
module.exports = {
  slug: 'isle-tiles', title: 'Atoll Atlas', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'puzzle'], v: '20261225-b7',
  desc: 'Drop shaped pieces of forest, field, village and lake on the sea to grow islands. Plan three pieces ahead and chart seven isles.',
  meta: 'Atoll Atlas: a calm island-building tile game. Drop shaped land pieces on a sea grid, grow forests, ring lakes, light lighthouses and link harbours to beat each chart\'s goal. Free in your browser.',
  intro: 'Drop shaped pieces of land on the sea to grow islands. <strong>Forests</strong> of 3 or more, <strong>fields</strong> beside <strong>villages</strong> and lakes ringed by land all score. Reach each chart\'s goal before your pieces run out, and chart all seven isles.',
  hint: 'Phone: drag a piece onto the sea, or tap a spot and tap again to drop. Tap the piece to rotate. Mouse: point and click to drop, right-click to rotate. Keys: arrows move, R rotates, Space drops, H keeps a piece.',
  modes: true,
  stats: [{ id: 'chart', label: 'Chart', init: 1 }],
  howIntro: 'Each chart is a patch of sea and a short line of pieces. You can see the next three, so plan where each one goes. Beat the goal before the pieces run out to sail to the next chart.',
  how: [
    '<strong>Place:</strong> drag the piece from the tray onto the sea, or tap a spot to see it there and tap it again to drop it. Tap the piece or the round button to rotate it. A gold number shows what it will score before you drop it.',
    '<strong>Forests</strong> of 3 or more squares score 2 a square, so grow them big. <strong>Fields</strong> score 1 each.',
    '<strong>Villages</strong> score 2 for every field touching one of their sides.',
    '<strong>Lakes</strong> score 3 a square once no sea touches them. A dashed outline means a lake is still open.',
    '<strong>New rules</strong> arrive one per chart: lighthouses (+3 for each village on their island), harbours (+4 for every other island with a harbour, so keep them apart) and volcanoes (a field touching one scores 3 more). Grey reefs cannot be built on.',
    '<strong>Reserve:</strong> tap the Reserve box to keep the current piece for later, and tap again to swap it back in. <strong>Skip</strong> (tap twice) sinks a piece you do not want.',
    '<strong>Gold pieces</strong> are big and awkward but add +6 when placed.',
    '<strong>Sail on:</strong> once the goal is reached you can bank every piece left for +4 each, or keep building for more. More points over the goal earn up to 3 stars.',
    '<strong>The atlas:</strong> chart 7 is the Archipelago, with every rule at once. After it, Open Sea charts go on with rising goals.',
    '<strong>Fair charts:</strong> before a chart appears, the game plays its exact board and pieces many ways and sets the goal below the best score it found, so every goal can be reached.',
    '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the piece, <kbd>R</kbd> rotates, <kbd>Space</kbd> drops, <kbd>H</kbd> uses the reserve, <kbd>B</kbd> banks, <kbd>K</kbd> skips.',
    '<strong>Today\'s run</strong> gives everyone the same charts and pieces for the day.'
  ],
  art: `<defs><linearGradient id="art-isle-tiles-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2550"/><stop offset="1" stop-color="#060d22"/></linearGradient>
<radialGradient id="art-isle-tiles-beam" cx="0" cy="0.5" r="1"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-isle-tiles-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.5"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-isle-tiles-sea)"/>
<circle cx="70" cy="40" r="110" fill="url(#art-isle-tiles-glow)"/>
<g stroke="#35D9F2" stroke-opacity="0.18" stroke-width="2" fill="none"><path d="M0 40q25-8 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0"/><path d="M0 120q25-8 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0"/><path d="M0 200q25-8 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0"/></g>
<path d="M198 80 L400 14 L400 112 Z" fill="url(#art-isle-tiles-beam)"/>
<g stroke="#bff0ff" stroke-opacity="0.6" stroke-width="2.5" fill="#2b2f4a"><path d="M96 70H216V110H256V190H136V110H96Z"/></g>
<g><rect x="100" y="74" width="36" height="36" rx="6" fill="#16300f" stroke="#A3E635" stroke-width="2"/><path d="M118 80l9 16h-18z" fill="#A3E635"/>
<rect x="140" y="74" width="36" height="36" rx="6" fill="#16300f" stroke="#A3E635" stroke-width="2"/><path d="M158 80l9 16h-18z" fill="#A3E635"/>
<rect x="180" y="74" width="36" height="36" rx="6" fill="#262140" stroke="#FFE9A8" stroke-width="2"/><path d="M193 104l3-22h4l3 22z" fill="#e9e4ff"/><rect x="193" y="76" width="10" height="7" fill="#FFD166"/>
<rect x="140" y="114" width="36" height="36" rx="6" fill="#0b2f3d" stroke="#35D9F2" stroke-width="2"/><ellipse cx="158" cy="132" rx="12" ry="9" fill="#145a73" stroke="#35D9F2" stroke-width="2"/>
<rect x="180" y="114" width="36" height="36" rx="6" fill="#33290c" stroke="#FFD166" stroke-width="2"/><path d="M186 144l24-24M186 134l14-14M196 144l14-14" stroke="#FFD166" stroke-width="3" stroke-linecap="round"/>
<rect x="220" y="114" width="36" height="36" rx="6" fill="#341230" stroke="#F472B6" stroke-width="2"/><path d="M228 132l10-9 10 9z" fill="#F472B6"/><rect x="230" y="132" width="16" height="10" fill="#f9d1e6"/>
<rect x="140" y="154" width="36" height="36" rx="6" fill="#33290c" stroke="#FFD166" stroke-width="2"/><path d="M146 184l24-24M146 174l14-14M156 184l14-14" stroke="#FFD166" stroke-width="3" stroke-linecap="round"/>
<rect x="180" y="154" width="36" height="36" rx="6" fill="#16300f" stroke="#A3E635" stroke-width="2"/><path d="M198 160l9 16h-18z" fill="#A3E635"/>
<rect x="220" y="154" width="36" height="36" rx="6" fill="#0f2147" stroke="#4D8DFF" stroke-width="2"/><path d="M226 168h16v16" stroke="#8fb5ff" stroke-width="3" fill="none"/></g>
<g transform="translate(300 128) rotate(-12)"><rect x="0" y="0" width="30" height="30" rx="5" fill="#16300f" stroke="#FFD166" stroke-width="2.5"/><path d="M15 5l8 14H7z" fill="#A3E635"/><rect x="30" y="0" width="30" height="30" rx="5" fill="#33290c" stroke="#FFD166" stroke-width="2.5"/><path d="M35 25l20-20M35 16l11-11M44 25l11-11" stroke="#FFD166" stroke-width="2.5" stroke-linecap="round"/><rect x="30" y="30" width="30" height="30" rx="5" fill="#341230" stroke="#FFD166" stroke-width="2.5"/><path d="M37 46l8-8 8 8z" fill="#F472B6"/><rect x="39" y="46" width="12" height="8" fill="#f9d1e6"/></g>
<g font-family="system-ui,sans-serif" font-weight="900"><text x="306" y="214" font-size="20" fill="#FFD166">+12</text><text x="24" y="206" font-size="13" fill="#b9a6ff" letter-spacing="2">CHART 3/7</text></g>
<g fill="#4a4766" stroke="#7c78a6" stroke-width="1.5"><path d="M40 160l8-12 6 6 6-9 10 15z"/><path d="M300 52l6-9 5 4 5-7 8 12z"/></g>`
};
