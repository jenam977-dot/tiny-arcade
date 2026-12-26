'use strict';
// Page data for Tumbleturn. See tools/new-games.js for the fields.
module.exports = {
    slug: 'tilt-maze', title: 'Tumbleturn', tag: 'Puzzle', tagClass: '', category: 'puzzle', v: '20261226-b9',
    desc: 'Turn the whole maze a quarter turn and gravity rolls the glowing ball until it hits a wall. Find the way out in par.',
    meta: 'Tumbleturn: a gravity maze puzzle. Turn a square maze left or right and everything inside rolls until it stops. Seven stages, gems, holes, gates, crates, twin balls, switches and a Grand Maze. Free in your browser.',
    intro: 'Tap a side to <strong>turn the maze</strong> a quarter turn. Gravity always points down, so the glowing ball rolls until a wall stops it. Get it to the exit within the maze\'s tilts. Fewer tilts earn more stars.',
    hint: 'Phone: tap the left or right side, or swipe, to turn the maze. Keys: Left and Right arrows (or A and D) turn it.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Maze', init: '1-1' }, { id: 'stars', label: 'Stars', init: 0 }],
    howIntro: 'Each maze is a square box seen from the front. You never move the ball: you turn the whole box, and gravity does the rest.',
    how: [
      '<strong>Turn:</strong> tap the left side (or swipe left) to turn the maze anticlockwise, the right side (or swipe right) to turn it clockwise. Everything inside rolls straight down until it hits something.',
      '<strong>Tilts:</strong> each maze gives you a row of tilts. Gold tilts are par: finish within them for three stars. Run out, drop a ball in a hole or leave no way out, and you lose one of 3 hearts and try the same maze again.',
      '<strong>Gems:</strong> roll over them for points. Some sit off the shortest route, so a detour can cost you stars and your par streak. Your choice.',
      '<strong>New things,</strong> one per stage: holes, one-way gates (arrows show the way through), crates that fall too and can fill a hole, a second ball that must also get out, and switch pads that open the violet doors while something rests on them.',
      '<strong>Stages:</strong> seven stages of five mazes, then the Grand Maze with everything at once. Every stage you clear gives a heart back. After the Grand Maze, Encore mazes keep going for score.',
      '<strong>Score:</strong> points for each maze, more for three stars, gems and every maze you clear in a row at par.',
      '<strong>Fair mazes:</strong> every maze is checked by a solver that tries every possible turn before you see it. It is always solvable, and par is the true shortest solution.',
      '<strong>Keyboard:</strong> <kbd>&larr;</kbd> <kbd>&rarr;</kbd> or <kbd>A</kbd> <kbd>D</kbd> turn the maze. <kbd>Space</kbd> continues after a maze.',
      '<strong>Today\'s run</strong> gives everyone the same seven mazes, one from each stage, and the same daily grand maze.'
    ],
    art: `<defs><radialGradient id="art-tilt-maze-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#1a1f4a"/><stop offset="1" stop-color="#06070f"/></radialGradient>
<radialGradient id="art-tilt-maze-ball" cx="0.38" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#35D9F2"/><stop offset="1" stop-color="#145f9c"/></radialGradient>
<radialGradient id="art-tilt-maze-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.7"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-tilt-maze-exit"><stop offset="0" stop-color="#A3E635" stop-opacity="0.8"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-tilt-maze-bg)"/>
<g stroke="#9fb4ff" stroke-opacity="0.35" stroke-width="1.5"><path d="M40 20v14M70 60v10M352 30v14M330 150v12M60 170v12M372 190v10"/></g>
<circle cx="200" cy="112" r="104" fill="none" stroke="#4D8DFF" stroke-opacity="0.25" stroke-width="2"/>
<circle cx="200" cy="112" r="112" fill="none" stroke="#35D9F2" stroke-opacity="0.3" stroke-width="1.5" stroke-dasharray="3 12"/>
<g transform="rotate(-22 200 112)">
<rect x="128" y="40" width="144" height="144" rx="10" fill="#0d1328" stroke="#8B5CF6" stroke-width="3"/>
<g fill="#2a2160" stroke="#c9b6ff" stroke-width="1.5" stroke-opacity="0.8"><rect x="152" y="64" width="24" height="24"/><rect x="200" y="64" width="48" height="24"/><rect x="152" y="112" width="24" height="48"/><rect x="224" y="112" width="24" height="24"/><rect x="200" y="160" width="24" height="24"/></g>
<rect x="176" y="136" width="24" height="24" fill="#3b2a10" stroke="#FFD166" stroke-width="2"/><path d="M180 140l16 16M196 140l-16 16" stroke="#FFD166" stroke-width="1.5"/>
<circle cx="260" cy="172" r="20" fill="url(#art-tilt-maze-exit)"/><circle cx="260" cy="172" r="9" fill="#031418" stroke="#A3E635" stroke-width="2.5"/>
<path d="M188 100l6 -8 6 8 -6 8z" fill="#FFD166"/>
</g>
<circle cx="168" cy="94" r="26" fill="url(#art-tilt-maze-glow)"/>
<circle cx="168" cy="94" r="11" fill="url(#art-tilt-maze-ball)"/>
<g fill="none" stroke="#35D9F2" stroke-width="5" stroke-linecap="round"><path d="M64 150a46 46 0 0 1 0-76"/><path d="M336 74a46 46 0 0 1 0 76"/></g>
<path d="M56 152l18 6-4-18z" fill="#35D9F2"/><path d="M344 72l-18-6 4 18z" fill="#35D9F2"/>
<path d="M168 112v40" stroke="#35D9F2" stroke-opacity="0.5" stroke-width="3" stroke-dasharray="4 6" stroke-linecap="round"/><path d="M161 148l7 10 7-10z" fill="#35D9F2" fill-opacity="0.7"/>`
  };
