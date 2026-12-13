'use strict';
// Page data for Trace Back. See tools/new-games.js for the fields.
const dots = [];
for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) dots.push(`<circle cx="${40 + 40 * c}" cy="${32 + 40 * r}" r="3.2"/>`);
module.exports = {
    slug: 'trace-back', title: 'Trace Back', tag: 'Brain', tagClass: '', category: 'brain', cats: ['brain', 'puzzle'], v: '20261212-b6',
    desc: 'A spark traces a path across the dots, then the grid goes dark. Redraw it from memory, even when it was shown mirrored or you must draw it backwards.',
    meta: 'Trace Back: a path memory game. Watch a glowing spark trace a path across a dot grid, then redraw it from memory by dragging or tapping the dots. Paths grow every round, with mirrored, flipped and reverse twists. Free in your browser.',
    intro: 'A glowing spark traces a path across the dots, one note per dot. Then the grid goes dark: <strong>draw the same path</strong> from the green start dot. Every round adds a step, and later rounds add twists. A wrong dot costs one of 3 lives.',
    hint: 'Phone or mouse: drag through the dots, or tap them in order. Keys: arrows move the cursor (Q E Z C for diagonals), Space picks the dot.',
    modes: true,
    stats: [{ id: 'round', label: 'Round', init: 1 }, { id: 'lives', label: 'Lives', init: 3 }],
    howIntro: 'Each round a spark draws a path between neighbouring dots, diagonals included. Watch it and listen to its little tune, then trace it back from memory.',
    how: [
      '<strong>Draw:</strong> when the grid goes dark, your line starts on the green dot. Drag through the dots in order, or tap them one by one. Passing back over your own line is free.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the pink cursor, <kbd>Q</kbd> <kbd>E</kbd> <kbd>Z</kbd> <kbd>C</kbd> move it diagonally, and <kbd>Space</kbd> or <kbd>Enter</kbd> adds the dot to your line.',
      '<strong>Rounds:</strong> every round adds a step. The grid grows from 4 by 4 to 6 by 6, the spark gets quicker and its trail fades sooner.',
      '<strong>Twists:</strong> <strong>Mirror</strong> shows the path flipped left to right and <strong>Flip</strong> shows it upside down: draw the real path. <strong>Reverse</strong> means you draw it backwards, from its last dot to its first. Late rounds mix Mirror and Reverse.',
      '<strong>Lives:</strong> a wrong dot costs one of 3 lives. The real path is shown in gold, and the round comes back with a new path of the same length.',
      '<strong>Score:</strong> every correct dot scores, every traced path scores more for its length and its twist, a quick trace adds a speed bonus, and clean rounds in a row build a streak multiplier up to x2.',
      '<strong>Fair paths:</strong> every path only steps between neighbouring dots, never visits a dot twice and never crosses itself, so there is always exactly one line to draw.',
      '<strong>Endless</strong> runs until your lives are gone. <strong>Today\'s run</strong> is the same 10 rounds and twists for everyone today.'
    ],
    art: `<defs><radialGradient id="art-trace-back-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#1b1f45"/><stop offset="0.65" stop-color="#0d1122"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-trace-back-spark"><stop offset="0" stop-color="#ffffff"/><stop offset="0.25" stop-color="#F472B6" stop-opacity="0.9"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-trace-back-head"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.8"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-trace-back-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.75">${dots.join('')}</g>
<path d="M200 12V214" stroke="#F472B6" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="7 7"/>
<path d="M360 192L320 152L320 112L280 72L240 72L240 112L280 152L240 192" fill="none" stroke="#F472B6" stroke-opacity="0.22" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M360 192L320 152L320 112L280 72L240 72L240 112L280 152L240 192" fill="none" stroke="#F472B6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.85"/>
<circle cx="360" cy="192" r="10" fill="none" stroke="#F472B6" stroke-width="2"/>
<circle cx="240" cy="192" r="30" fill="url(#art-trace-back-spark)"/><circle cx="240" cy="192" r="6" fill="#ffffff"/>
<path d="M40 192L80 152L80 112L120 72L160 72L160 112" fill="none" stroke="#35D9F2" stroke-opacity="0.25" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M40 192L80 152L80 112L120 72L160 72L160 112" fill="none" stroke="#35D9F2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M160 112L120 152L160 192" fill="none" stroke="#FFD166" stroke-opacity="0.55" stroke-width="2.5" stroke-dasharray="3 6" stroke-linecap="round"/>
<g fill="#e9feff"><circle cx="80" cy="152" r="5"/><circle cx="80" cy="112" r="5"/><circle cx="120" cy="72" r="5"/><circle cx="160" cy="72" r="5"/></g>
<circle cx="40" cy="192" r="6.5" fill="#A3E635"/>
<circle cx="160" cy="112" r="26" fill="url(#art-trace-back-head)"/><circle cx="160" cy="112" r="6.5" fill="#ffffff"/>
<circle cx="160" cy="112" r="15" fill="none" stroke="#35D9F2" stroke-width="2.5"/>`
  };
