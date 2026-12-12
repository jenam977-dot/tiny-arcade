'use strict';
// Page data for Ricochet Lab. See tools/new-games.js for the fields.
module.exports = {
    slug: 'ricochet', title: 'Ricochet Lab', tag: 'Puzzle', tagClass: '', category: 'puzzle', v: '20261212-1',
    desc: 'Bounce a laser off mirrors and walls to shatter every crystal before your shots run out.',
    meta: 'Ricochet Lab: a laser bank shot puzzle game. Aim the beam, bounce it off mirrors, turning mirrors, glass and portals, and hit every crystal within the shot limit. New solvable puzzles every level. Free in your browser.',
    intro: 'Aim the laser and let it bounce. Hit <strong>every crystal</strong> before your shots run out. Only the first bounce is shown, so the rest is up to you.',
    hint: 'Phone or mouse: drag to aim, let go to fire. Keys: arrows to aim, hold Shift for fine aim, Space to fire.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'shots', label: 'Shots', init: 3 }],
    howIntro: 'Each level is a little light puzzle. Your cannon sits at the bottom and fires a beam that reflects off the walls and mirrors, up to eight bounces.',
    how: [
      '<strong>Aim:</strong> drag anywhere on the board to point the cannon, then let go to fire. A dotted line shows the beam up to its first bounce.',
      '<strong>Fine aim:</strong> slide your finger along the strip under the board, or hold <kbd>Shift</kbd> with the arrow keys. Drag back onto the cannon to cancel a shot.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> to aim, <kbd>Space</kbd> to fire. Tap or press Space while the beam flies to speed it up.',
      '<strong>Pieces:</strong> gold mirrors turn 45 degrees each time they are hit, glass splits the beam in two, black blocks swallow it, and portals send it out of the other ring. Green crystals move, so time your shot.',
      '<strong>Score:</strong> hit several crystals with one shot for big bonuses, and save shots for an extra 250 each. Running out of shots with crystals left costs one of three lives.',
      '<strong>Today\'s run</strong> gives everyone the same puzzles for the day.'
    ],
    art: `<defs><radialGradient id="art-ricochet-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#141d52"/><stop offset="1" stop-color="#05060f"/></radialGradient>
<filter id="art-ricochet-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
<radialGradient id="art-ricochet-dot"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-ricochet-bg)"/>
<g stroke="#5a78ff" stroke-opacity="0.1"><path d="M58 10v205M104 10v205M150 10v205M196 10v205M242 10v205M288 10v205M334 10v205M12 56h376M12 102h376M12 148h376M12 194h376"/></g>
<rect x="12" y="10" width="376" height="205" rx="2" fill="none" stroke="#96c8ff" stroke-opacity="0.6" stroke-width="2.5"/>
<g filter="url(#art-ricochet-glow)" stroke-linecap="round" stroke-width="11" stroke-opacity="0.75" fill="none">
<path d="M200 215 L12 120" stroke="#7df9ff"/><path d="M12 120 L230 10" stroke="#9a9cff"/><path d="M230 10 L300 45.4" stroke="#ff7de9"/><path d="M300 45.4 L352 148" stroke="#ffd166"/>
</g>
<g stroke-linecap="round" stroke-width="3" fill="none">
<path d="M200 215 L12 120" stroke="#e9feff"/><path d="M12 120 L230 10" stroke="#eeeeff"/><path d="M230 10 L300 45.4" stroke="#ffe6fb"/><path d="M300 45.4 L352 148" stroke="#fff4d6"/>
</g>
<path d="M286 31 L314 59" stroke="#dfe8ff" stroke-width="5" stroke-linecap="round"/>
<circle cx="12" cy="120" r="14" fill="url(#art-ricochet-dot)" opacity="0.8"/><circle cx="230" cy="10" r="14" fill="url(#art-ricochet-dot)" opacity="0.8"/><circle cx="300" cy="45.4" r="12" fill="url(#art-ricochet-dot)" opacity="0.8"/>
<g transform="translate(100 75.6)"><circle r="22" fill="#ff4fa3" fill-opacity="0.3"/><path d="M0 -14 L12 -2 L6.5 12 L-6.5 12 L-12 -2Z" fill="#1e0618" stroke="#ff4fa3" stroke-width="2.5"/><path d="M-12 -2 H12" stroke="#fff" stroke-opacity="0.5"/></g>
<g stroke="#ff4fa3" stroke-width="2.5" stroke-linecap="round"><path d="M80 58 l-7 -6M122 60 l7 -7M84 96 l-6 6M120 94 l7 6"/></g>
<g transform="translate(342 128)"><circle r="30" fill="#ff4fa3" fill-opacity="0.22"/><path d="M0 -17 L15 -3 L8 15 L-8 15 L-15 -3Z" fill="#1e0618" stroke="#ff4fa3" stroke-width="3"/><path d="M-15 -3 H15M0 -17 L-5 -3 L0 15 L5 -3Z" stroke="#fff" stroke-opacity="0.5" fill="none"/></g>
<g fill="#ff9fd0"><circle cx="365" cy="108" r="2.5"/><circle cx="322" cy="112" r="2"/><circle cx="370" cy="140" r="2"/><circle cx="330" cy="150" r="2.5"/></g>
<circle cx="150" cy="160" r="20" fill="none" stroke="#ffd166" stroke-opacity="0.6" stroke-width="1.5" stroke-dasharray="20 8"/>
<path d="M136 174 L164 146" stroke="#ffd166" stroke-width="4.5" stroke-linecap="round"/>
<rect x="265" y="168" width="30" height="30" rx="4" fill="#020205" stroke="#ff4f7b" stroke-opacity="0.6"/>
<path d="M60 160 L84 184" stroke="#7fe7ff" stroke-width="3" stroke-dasharray="6 3" stroke-linecap="round"/>
<path d="M200 215 L171 200.4" stroke="#7df9ff" stroke-width="14" stroke-linecap="round"/><path d="M200 215 L171 200.4" stroke="#0d1430" stroke-width="9" stroke-linecap="round"/>
<circle cx="200" cy="215" r="20" fill="#0b1028" stroke="#7df9ff" stroke-width="2.5"/>
<circle cx="200" cy="215" r="6" fill="#7df9ff"/>`
  };
