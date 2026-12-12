'use strict';
// Page data for Tide Fill. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'brain'] (puzzle first).
module.exports = {
    slug: 'tide-fill', title: 'Tide Fill', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261212-b4',
    desc: 'Pick a colour and the glowing tide takes it, swallowing every touching pool. Flood the whole board before your moves run out.',
    meta: 'Tide Fill: a colour flood puzzle with glowing water. Each turn pick a colour, the tide takes it and absorbs every touching cell of that colour. Fill the board within the move limit, with rocks and twin tides on later boards. Every limit is set by a built-in solver, so every board can be done. Endless boards or today\'s 5-board run, free in your browser.',
    intro: 'Your <strong>tide</strong> starts in a corner. Pick a colour: the tide turns that colour and swallows <strong>every touching cell</strong> of it. Flood the <strong>whole board</strong> before your moves run out.',
    hint: 'Phone or mouse: tap a colour button, or tap any cell to pick its colour. Keys: 1 to 6, or arrows and Space.',
    modes: true,
    stats: [{ id: 'board', label: 'Board', init: 1 }, { id: 'moves', label: 'Moves left', init: 0 }],
    howIntro: 'Every board is a grid of still, glowing pools in up to six colours. Your tide is the bright water growing out of the spring in the corner. A built-in solver plays every board before you see it and sets the move limit just above its own count, so every board can be flooded in time.',
    how: [
      '<strong>Pick a colour</strong> with the buttons under the board, or tap any cell to pick its colour. The whole tide turns that colour and swallows every cell of it that touches the tide.',
      '<strong>Plan ahead:</strong> the biggest gulp now is not always best. Opening a path toward the far side, or wiping a colour off the board for good, often saves moves later.',
      '<strong>Moves:</strong> each board has a move limit. Flood every cell within it to clear the board. Moves you have left score points.',
      '<strong>Rocks</strong> (grey stones) never flood and never need to. The tide flows around them.',
      '<strong>Twin tides:</strong> some boards have two springs in opposite corners. Both take the colour you pick, and they join into one tide when they meet.',
      '<strong>Solver:</strong> the HUD shows how many moves the solver needed. Beat its count for a big bonus.',
      '<strong>Endless:</strong> boards grow bigger, add colours and rocks, and the spare moves shrink. Moves left over also fill your reserve (up to 5 drops), which tops you up when a board runs dry. The run ends when a board runs dry with no reserve.',
      '<strong>Today\'s run</strong> gives everyone the same 5 boards for the day. Each cleared board scores 100 plus 50 for every move left. A board that runs dry scores by how much you flooded, and the run goes on.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>6</kbd> pick a colour, or <kbd>&larr;</kbd> <kbd>&rarr;</kbd> to choose and <kbd>Space</kbd> or <kbd>Enter</kbd> to pick.'
    ],
    art: `<defs><radialGradient id="art-tide-fill-bg" cx="0.3" cy="0.3" r="0.9"><stop offset="0" stop-color="#14204a"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<filter id="art-tide-fill-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
<linearGradient id="art-tide-fill-water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bff8ff"/><stop offset="0.45" stop-color="#35D9F2"/><stop offset="1" stop-color="#1f8fb8"/></linearGradient>
<radialGradient id="art-tide-fill-spring"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#9ef3ff" stop-opacity="0.7"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient><clipPath id="art-tide-fill-clip"><path d="M24 21h26v26h-26zM50 21h26v26h-26zM76 21h26v26h-26zM102 21h26v26h-26zM128 21h26v26h-26zM154 21h26v26h-26zM180 21h26v26h-26zM206 21h26v26h-26zM24 47h26v26h-26zM50 47h26v26h-26zM76 47h26v26h-26zM102 47h26v26h-26zM128 47h26v26h-26zM154 47h26v26h-26zM180 47h26v26h-26zM24 73h26v26h-26zM50 73h26v26h-26zM76 73h26v26h-26zM102 73h26v26h-26zM128 73h26v26h-26zM154 73h26v26h-26zM180 73h26v26h-26zM24 99h26v26h-26zM50 99h26v26h-26zM76 99h26v26h-26zM102 99h26v26h-26zM128 99h26v26h-26zM154 99h26v26h-26zM24 125h26v26h-26zM50 125h26v26h-26zM76 125h26v26h-26zM102 125h26v26h-26zM128 125h26v26h-26zM24 151h26v26h-26z"/></clipPath></defs>
<rect width="400" height="225" fill="url(#art-tide-fill-bg)"/>
<rect x="17" y="14" width="326" height="196" rx="12" fill="#111522" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="2"/>
<rect x="234.5" y="23.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="260.5" y="23.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="286.5" y="23.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="312.5" y="23.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="208.5" y="49.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="234.5" y="49.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="260.5" y="49.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="286.5" y="49.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="312.5" y="49.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="208.5" y="75.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="234.5" y="75.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="260.5" y="75.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="286.5" y="75.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="312.5" y="75.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="182.5" y="101.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="208.5" y="101.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="234.5" y="101.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="260" y="101" width="22" height="22" rx="6" fill="#262c48"/><path d="M264 116 l6 -9 7 3 2 9z" fill="#3a4266"/>
<rect x="286" y="101" width="22" height="22" rx="6" fill="#262c48"/><path d="M290 116 l6 -9 7 3 2 9z" fill="#3a4266"/>
<rect x="312.5" y="101.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="156.5" y="127.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="182.5" y="127.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="208.5" y="127.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="234.5" y="127.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="260.5" y="127.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="286.5" y="127.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="312.5" y="127.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="52.5" y="153.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="78.5" y="153.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="104.5" y="153.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="130.5" y="153.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="156.5" y="153.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="182" y="153" width="22" height="22" rx="6" fill="#262c48"/><path d="M186 168 l6 -9 7 3 2 9z" fill="#3a4266"/>
<rect x="208.5" y="153.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="234.5" y="153.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="260.5" y="153.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="286.5" y="153.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="312.5" y="153.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="26.5" y="179.5" width="21" height="21" rx="6" fill="#182b55" stroke="#4D8DFF" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="52.5" y="179.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="78.5" y="179.5" width="21" height="21" rx="6" fill="#4c3d1f" stroke="#FFD166" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="104.5" y="179.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="130.5" y="179.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="156.5" y="179.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="182.5" y="179.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="208.5" y="179.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="234.5" y="179.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="260.5" y="179.5" width="21" height="21" rx="6" fill="#4a2140" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="286.5" y="179.5" width="21" height="21" rx="6" fill="#33461a" stroke="#A3E635" stroke-opacity="0.55" stroke-width="1.2"/>
<rect x="312.5" y="179.5" width="21" height="21" rx="6" fill="#2b1f52" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="1.2"/>
<path d="M24 21h26v26h-26zM50 21h26v26h-26zM76 21h26v26h-26zM102 21h26v26h-26zM128 21h26v26h-26zM154 21h26v26h-26zM180 21h26v26h-26zM206 21h26v26h-26zM24 47h26v26h-26zM50 47h26v26h-26zM76 47h26v26h-26zM102 47h26v26h-26zM128 47h26v26h-26zM154 47h26v26h-26zM180 47h26v26h-26zM24 73h26v26h-26zM50 73h26v26h-26zM76 73h26v26h-26zM102 73h26v26h-26zM128 73h26v26h-26zM154 73h26v26h-26zM180 73h26v26h-26zM24 99h26v26h-26zM50 99h26v26h-26zM76 99h26v26h-26zM102 99h26v26h-26zM128 99h26v26h-26zM154 99h26v26h-26zM24 125h26v26h-26zM50 125h26v26h-26zM76 125h26v26h-26zM102 125h26v26h-26zM128 125h26v26h-26zM24 151h26v26h-26z" fill="url(#art-tide-fill-water)" fill-opacity="0.92"/>
<circle cx="24" cy="21" r="34" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="3" clip-path="url(#art-tide-fill-clip)"/>
<circle cx="24" cy="21" r="68" fill="none" stroke="#ffffff" stroke-opacity="0.24" stroke-width="3" clip-path="url(#art-tide-fill-clip)"/>
<circle cx="24" cy="21" r="102" fill="none" stroke="#ffffff" stroke-opacity="0.2" stroke-width="3" clip-path="url(#art-tide-fill-clip)"/>
<circle cx="24" cy="21" r="136" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="3" clip-path="url(#art-tide-fill-clip)"/>
<circle cx="24" cy="21" r="170" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="3" clip-path="url(#art-tide-fill-clip)"/>
<path d="M232 21v26M206 47h26M206 47v26M206 73v26M180 99h26M180 99v26M154 125h26M50 151h26M76 151h26M102 151h26M154 125v26M128 151h26M50 151v26M24 177h26" stroke="#35D9F2" stroke-width="9" stroke-linecap="round" stroke-opacity="0.5" filter="url(#art-tide-fill-blur)"/>
<path d="M232 21v26M206 47h26M206 47v26M206 73v26M180 99h26M180 99v26M154 125h26M50 151h26M76 151h26M102 151h26M154 125v26M128 151h26M50 151v26M24 177h26" stroke="#e9fdff" stroke-width="2.5" stroke-linecap="round"/>
<circle cx="37" cy="34" r="17" fill="url(#art-tide-fill-spring)"/><circle cx="37" cy="34" r="5" fill="#ffffff"/>
<circle cx="368" cy="42" r="17" fill="#35D9F2" fill-opacity="0.25" filter="url(#art-tide-fill-blur)"/><circle cx="368" cy="42" r="13" fill="#35D9F2"/><circle cx="368" cy="42" r="18" fill="none" stroke="#ffffff" stroke-width="2"/><circle cx="364" cy="38" r="3" fill="#ffffff" fill-opacity="0.6"/>
<circle cx="368" cy="78" r="13" fill="#F472B6" fill-opacity="0.25" filter="url(#art-tide-fill-blur)"/><circle cx="368" cy="78" r="11" fill="#F472B6"/><circle cx="364" cy="74" r="3" fill="#ffffff" fill-opacity="0.6"/>
<circle cx="368" cy="114" r="13" fill="#A3E635" fill-opacity="0.25" filter="url(#art-tide-fill-blur)"/><circle cx="368" cy="114" r="11" fill="#A3E635"/><circle cx="364" cy="110" r="3" fill="#ffffff" fill-opacity="0.6"/>
<circle cx="368" cy="150" r="13" fill="#FFD166" fill-opacity="0.25" filter="url(#art-tide-fill-blur)"/><circle cx="368" cy="150" r="11" fill="#FFD166"/><circle cx="364" cy="146" r="3" fill="#ffffff" fill-opacity="0.6"/>
<circle cx="368" cy="186" r="13" fill="#8B5CF6" fill-opacity="0.25" filter="url(#art-tide-fill-blur)"/><circle cx="368" cy="186" r="11" fill="#8B5CF6"/><circle cx="364" cy="182" r="3" fill="#ffffff" fill-opacity="0.6"/>`
  };
