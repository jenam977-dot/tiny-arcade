'use strict';
// Page data for Dice Rows. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'brain'] (strategy first).
module.exports = {
    slug: 'dice-rows', title: 'Dice Rows', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'brain'], v: '20261212-b3',
    desc: 'Roll three dice, place each on a 4x4 board, and fill rows with runs, triples and pairs to clear them in a burst.',
    meta: 'Dice Rows: a dice placement strategy game. Roll three dice each turn, place them on a 4x4 board, and fill rows, columns and diagonals with runs, triples, pairs or all odd dice to clear them. Chain clears, earn rerolls with combos and play today\'s seeded run. Free in your browser.',
    intro: 'Every turn you roll <strong>three dice</strong>. Place each one in an empty cell. When a row, column or diagonal fills with a <strong>pattern</strong> it scores and clears. A full line with no pattern <strong>jams</strong>. The run ends when a die has nowhere to go.',
    hint: 'Phone or mouse: tap a die, then tap a cell (or drag the die there). Hold a cell to preview it. Keys: 1 2 3 pick a die, arrows move, Space places, R rerolls.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'lines', label: 'Lines', init: 0 }],
    howIntro: 'A 4x4 board, three dice a turn and ten lines to fill: four rows, four columns and two diagonals. Every cell sits on two or three lines, so each die you place counts more than once.',
    how: [
      '<strong>Place:</strong> pick a die from the tray, then tap an empty cell, or drag the die onto the board. All three dice must be placed before the next roll.',
      '<strong>Patterns:</strong> a full line clears if it is <strong>QUAD</strong> (all four the same, 400), <strong>STAIRS</strong> (four in a row, in order along the line, 300), <strong>RUN</strong> (four in a row in any order, 180), <strong>TRIPLE</strong> (three the same, 120), <strong>2 PAIRS</strong> (100) or <strong>ALL ODD</strong> / <strong>ALL EVEN</strong> (80). Every pip adds 5 more.',
      '<strong>Jams:</strong> a full line with no pattern stays on the board, marked in red. Clear a crossing line through it to open it up again.',
      '<strong>Hints:</strong> green numbers on empty cells show where the selected die clears a line and for how much. Hover a cell, or hold it on a phone, to see what each of its lines would become.',
      '<strong>Combos:</strong> one die that fills two or three lines at once multiplies the points by the number of lines, and earns a <strong>reroll</strong> (hold up to 3, use one per turn). A QUAD or STAIRS earns one too.',
      '<strong>Chain:</strong> clear something every turn to grow your chain multiplier, up to x3.',
      '<strong>Stones:</strong> from level 2, a grey stone die drops into a random empty cell every few turns, and more often as you level up. The top bar shows its number before it lands, and it counts like any other die. A stone never lands on a board with fewer than four free cells.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or <kbd>Q</kbd> <kbd>E</kbd> pick a die, arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the cursor, <kbd>Space</kbd> or <kbd>Enter</kbd> places, <kbd>R</kbd> rerolls.',
      '<strong>Today\'s run</strong> gives everyone the same dice, rerolls and stone numbers for the day, so scores compare fairly.'
    ],
    art: `<defs><radialGradient id="art-dice-rows-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#1b1540"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-dice-rows-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2340"/><stop offset="1" stop-color="#10142a"/></linearGradient>
<filter id="art-dice-rows-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>
<rect width="400" height="225" fill="url(#art-dice-rows-bg)"/>
<g fill="#8c9fff" fill-opacity="0.10"><circle cx="20" cy="20" r="1.2"/><circle cx="60" cy="44" r="1.2"/><circle cx="350" cy="30" r="1.2"/><circle cx="380" cy="90" r="1.2"/><circle cx="30" cy="190" r="1.2"/><circle cx="370" cy="200" r="1.2"/></g>
<g transform="translate(118 18)">
<rect x="-8" y="-8" width="180" height="180" rx="16" fill="#0c0f20" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="2"/>
<g fill="#1e2442" fill-opacity="0.7" stroke="#8B5CF6" stroke-opacity="0.25">
<rect x="0" y="0" width="38" height="38" rx="8"/><rect x="42" y="0" width="38" height="38" rx="8"/><rect x="84" y="0" width="38" height="38" rx="8"/><rect x="126" y="0" width="38" height="38" rx="8"/>
<rect x="0" y="42" width="38" height="38" rx="8"/><rect x="42" y="42" width="38" height="38" rx="8"/><rect x="84" y="42" width="38" height="38" rx="8"/><rect x="126" y="42" width="38" height="38" rx="8"/>
<rect x="0" y="84" width="38" height="38" rx="8"/><rect x="42" y="84" width="38" height="38" rx="8"/><rect x="84" y="84" width="38" height="38" rx="8"/><rect x="126" y="84" width="38" height="38" rx="8"/>
<rect x="0" y="126" width="38" height="38" rx="8"/><rect x="42" y="126" width="38" height="38" rx="8"/><rect x="84" y="126" width="38" height="38" rx="8"/><rect x="126" y="126" width="38" height="38" rx="8"/></g>
<rect x="-4" y="44" width="172" height="34" rx="17" fill="#FFD166" fill-opacity="0.22" filter="url(#art-dice-rows-glow)"/>
<path d="M-6 61 H170" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-opacity="0.85"/>
<g stroke-width="2.5" fill="url(#art-dice-rows-face)">
<rect x="4" y="46" width="30" height="30" rx="7" stroke="#35D9F2"/><rect x="46" y="46" width="30" height="30" rx="7" stroke="#4D8DFF"/><rect x="88" y="46" width="30" height="30" rx="7" stroke="#8B5CF6"/><rect x="130" y="46" width="30" height="30" rx="7" stroke="#F472B6"/>
<rect x="46" y="4" width="30" height="30" rx="7" stroke="#FFD166"/><rect x="130" y="88" width="30" height="30" rx="7" stroke="#A3E635"/><rect x="4" y="130" width="30" height="30" rx="7" stroke="#F472B6"/><rect x="88" y="130" width="30" height="30" rx="7" stroke="#F472B6"/>
<rect x="88" y="88" width="30" height="30" rx="7" stroke="#9AA3BF" fill="#2c3247"/></g>
<g fill="#35D9F2"><circle cx="19" cy="61" r="3"/></g>
<g fill="#4D8DFF"><circle cx="54" cy="54" r="3"/><circle cx="68" cy="68" r="3"/></g>
<g fill="#8B5CF6"><circle cx="96" cy="54" r="3"/><circle cx="103" cy="61" r="3"/><circle cx="110" cy="68" r="3"/></g>
<g fill="#F472B6"><circle cx="138" cy="54" r="3"/><circle cx="152" cy="54" r="3"/><circle cx="138" cy="68" r="3"/><circle cx="152" cy="68" r="3"/>
<circle cx="12" cy="138" r="3"/><circle cx="26" cy="138" r="3"/><circle cx="12" cy="152" r="3"/><circle cx="26" cy="152" r="3"/>
<circle cx="96" cy="138" r="3"/><circle cx="110" cy="138" r="3"/><circle cx="96" cy="152" r="3"/><circle cx="110" cy="152" r="3"/></g>
<g fill="#FFD166"><circle cx="54" cy="12" r="3"/><circle cx="68" cy="12" r="3"/><circle cx="61" cy="19" r="3"/><circle cx="54" cy="26" r="3"/><circle cx="68" cy="26" r="3"/></g>
<g fill="#A3E635"><circle cx="138" cy="96" r="3"/><circle cx="152" cy="96" r="3"/><circle cx="138" cy="103" r="3"/><circle cx="152" cy="103" r="3"/><circle cx="138" cy="110" r="3"/><circle cx="152" cy="110" r="3"/></g>
<g fill="#dfe3f0"><circle cx="96" cy="96" r="3"/><circle cx="110" cy="110" r="3"/></g>
</g>
<g transform="rotate(-8 346 72)" font-family="system-ui, sans-serif" font-weight="800" text-anchor="middle"><text x="346" y="66" fill="#A3E635" font-size="21">STAIRS</text><text x="346" y="90" fill="#FFD166" font-size="19">+300</text></g>
<g transform="translate(40 150) rotate(-16)"><rect x="-26" y="-26" width="52" height="52" rx="11" fill="url(#art-dice-rows-face)" stroke="#A3E635" stroke-width="3"/><g fill="#A3E635"><circle cx="-12" cy="-12" r="5"/><circle cx="12" cy="12" r="5"/><circle cx="0" cy="0" r="5"/><circle cx="12" cy="-12" r="5"/><circle cx="-12" cy="12" r="5"/></g></g>
<g transform="translate(354 160) rotate(14)"><rect x="-24" y="-24" width="48" height="48" rx="10" fill="url(#art-dice-rows-face)" stroke="#35D9F2" stroke-width="3"/><g fill="#35D9F2"><circle cx="-10" cy="-10" r="4.5"/><circle cx="10" cy="10" r="4.5"/></g></g>
<g fill="#FFD166"><circle cx="300" cy="96" r="3"/><circle cx="96" cy="70" r="2.5"/><circle cx="318" cy="122" r="2"/><circle cx="80" cy="100" r="2"/></g>`
  };
