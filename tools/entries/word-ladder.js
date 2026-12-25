'use strict';
// Page data for Rung Shift. See tools/new-games.js for the fields.
module.exports = {
  slug: 'word-ladder', title: 'Rung Shift', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261225-b8',
  desc: 'Climb a word ladder: change one letter at a time, every rung a real word, and reach the goal in as few steps as you can.',
  meta: 'Rung Shift: a word ladder puzzle game. Change a start word into the goal one letter at a time, every step a real word, beat par for big points, and climb six stages to the Long Ladder. Free in your browser.',
  intro: 'Turn the start word into the <strong>GOAL</strong> one letter at a time. Every rung of the ladder must be a <strong>real word</strong>. <strong>Par</strong> is the fewest steps possible: hit it for double points. Run out of moves, or time later on, and you lose one of 3 hearts.',
  hint: 'Phone or mouse: tap a letter in the word, then tap a new letter. Keys: arrows pick a letter, type to change it, Backspace undoes, 1 for a hint, Esc pauses.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: 1 }, { id: 'lives', label: 'Hearts', init: 3 }],
  howIntro: 'Rung Shift is a word ladder. You climb from the start word to the goal at the top, changing one letter per step. CAT can become COT, then COG, then DOG.',
  how: [
    '<strong>Change a letter:</strong> tap a letter in the big word, then tap the new letter on the keyboard. If the result is a real word, it becomes the next rung of your ladder.',
    '<strong>Green letters</strong> already match the goal in that spot.',
    '<strong>Par</strong> is the fewest steps possible, worked out by the game for every ladder. Reach the goal at par for double points, one step over for x1.5. The dots under the word count your moves: blue up to par, pink for the spare moves you have left.',
    '<strong>Undo</strong> is free and takes you back a rung (you can also tap a lower rung), but the moves you made still count.',
    '<strong>Hint</strong> shows the next best step and costs points, so you need the points to spend. <strong>Skip</strong> gives up a ladder for one heart and shows a way up.',
    '<strong>Par streak:</strong> hit par on ladder after ladder with no hints for a growing bonus.',
    '<strong>Stages:</strong> three letter words first, then four letters, <strong>gold rungs</strong> (step on the gold word for a bonus, at the cost of extra steps and your streak), a clock from stage 5 (time left pays a bonus), five letter words, and finally <strong>The Long Ladder</strong>, a par 7 climb. Clearing a stage gives back a heart.',
    '<strong>Sky ladders</strong> go on after the Long Ladder: one spare move, less time each stage and no hearts back.',
    '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> pick a letter, type a letter to change it, <kbd>Backspace</kbd> undoes, <kbd>1</kbd> buys a hint, <kbd>2</kbd> skips, <kbd>Space</kbd> goes on after a ladder.',
    '<strong>Every ladder is fair:</strong> it is built from the game\'s own word list, so it always has a way up and its par is exact.',
    '<strong>Today\'s run</strong> gives everyone the same ladders for the day.'
  ],
  art: `<defs><linearGradient id="art-word-ladder-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1640"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<linearGradient id="art-word-ladder-rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD166"/><stop offset="0.4" stop-color="#8B5CF6"/><stop offset="1" stop-color="#4D8DFF" stop-opacity="0.3"/></linearGradient>
<radialGradient id="art-word-ladder-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-word-ladder-pip" cx="0.4" cy="0.35"><stop offset="0" stop-color="#ffd1ea"/><stop offset="1" stop-color="#F472B6"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-word-ladder-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.12" font-family="system-ui,sans-serif" font-weight="900"><text x="30" y="70" font-size="40">Q</text><text x="330" y="200" font-size="46">R</text><text x="345" y="80" font-size="30">E</text><text x="40" y="190" font-size="34">W</text></g>
<circle cx="200" cy="32" r="70" fill="url(#art-word-ladder-glow)"/>
<path d="M120 12V225M280 12V225" stroke="url(#art-word-ladder-rail)" stroke-width="5" stroke-linecap="round"/>
<g stroke="#8B5CF6" stroke-opacity="0.5" stroke-width="3"><path d="M122 92H278M122 140H278M122 188H278"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" font-size="22" text-anchor="middle">
<g fill="#2e2742" stroke="#FFD166" stroke-width="2"><rect x="146" y="16" width="32" height="34" rx="7"/><rect x="184" y="16" width="32" height="34" rx="7"/><rect x="222" y="16" width="32" height="34" rx="7"/></g>
<g fill="#fff3c4"><text x="162" y="41">D</text><text x="200" y="41">O</text><text x="238" y="41">G</text></g>
<g fill="#2a2350" stroke="#35D9F2" stroke-width="2.5"><rect x="146" y="74" width="32" height="36" rx="7"/><rect x="184" y="74" width="32" height="36" rx="7"/><rect x="222" y="74" width="32" height="36" rx="7"/></g>
<g fill="#ffffff"><text x="162" y="100">C</text><text x="200" y="100" fill="#d9ff9e">O</text><text x="238" y="100" fill="#d9ff9e">G</text></g>
<g fill="#1d1b3d" stroke="#8B5CF6" stroke-width="2" font-size="18"><rect x="150" y="126" width="28" height="28" rx="6"/><rect x="186" y="126" width="28" height="28" rx="6"/><rect x="222" y="126" width="28" height="28" rx="6"/><rect x="150" y="174" width="28" height="28" rx="6"/><rect x="186" y="174" width="28" height="28" rx="6"/><rect x="222" y="174" width="28" height="28" rx="6"/></g>
<g fill="#e4e8ff" font-size="17"><text x="164" y="146">C</text><text x="200" y="146">O</text><text x="236" y="146">T</text><text x="164" y="194">C</text><text x="200" y="194">A</text><text x="236" y="194">T</text></g></g>
<path d="M120 92 L114 80 M120 92 L126 80" stroke="#ffb3dc" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="120" cy="100" rx="11" ry="12" fill="url(#art-word-ladder-pip)"/>
<circle cx="116" cy="98" r="3" fill="#fff"/><circle cx="124" cy="98" r="3" fill="#fff"/><circle cx="117" cy="98.5" r="1.4" fill="#1b1035"/><circle cx="125" cy="98.5" r="1.4" fill="#1b1035"/>
<g fill="#35D9F2"><circle cx="312" cy="110" r="4"/><circle cx="326" cy="110" r="4"/><circle cx="340" cy="110" r="4" fill="none" stroke="#35D9F2" stroke-width="1.6"/></g>
<text x="326" y="134" fill="#35D9F2" font-family="system-ui,sans-serif" font-weight="900" font-size="13" text-anchor="middle">PAR 3</text>
<text x="66" y="134" fill="#FFD166" font-family="system-ui,sans-serif" font-weight="900" font-size="15" text-anchor="middle">PAR!</text>`
};
