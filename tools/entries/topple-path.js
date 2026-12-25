'use strict';
// Page data for Topple Path. See tools/new-games.js for the fields.
module.exports = {
  slug: 'topple-path', title: 'Topple Path', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'casual'], v: '20261225-b8',
  desc: 'Fill the gaps in a domino line with the few pieces you have, push the gold one and watch the chain ring every bell.',
  meta: 'Topple Path: a domino chain puzzle. Place a limited number of dominoes, lay lines around walls, bridge gaps with ramps, drop down steps and knock a ball into motion so one push rings every bell. 20 levels, a Grand Run and a daily path. Free in your browser.',
  intro: 'A line of dominoes leads to a bell, but it has gaps. <strong>Tap the gaps</strong> to fill them with the dominoes you have, then press <strong>PUSH</strong>. If the chain runs all the way, every bell rings. If it stops, you lose a heart and can fix it.',
  hint: 'Phone or mouse: tap to place a domino, drag across the board to lay a line, drag a domino to turn it, tap it to pick it up, then tap PUSH. Keys: arrows move, Space places or picks up, Q and E turn, Enter pushes.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Level', init: 1 }, { id: 'bells', label: 'Bells', init: 0 }],
  howIntro: 'Every level is a board seen from above with a gold starting domino, some dominoes already standing, and one or more bells. You get a few dominoes of your own to finish the path.',
  how: [
    '<strong>Place:</strong> tap the board to stand a domino there. It turns itself to follow the nearest one. Drag across the board to lay a whole line.',
    '<strong>Adjust:</strong> drag a domino you placed to turn it, tap it to pick it up again, or use Undo. Green lines show which dominoes will knock each other over.',
    '<strong>Push:</strong> tap PUSH or the gold domino. The chain runs on its own; hold the board to speed it up. The domino that rings the last bell falls in slow motion.',
    '<strong>New things</strong> arrive one at a time: split paths with two bells, gems, walls, steps (a domino falling off a step reaches further, but never up one), gaps you bridge with a ramp, ditches only a step can jump, and a ball that rolls where you aim it.',
    '<strong>Score:</strong> every domino that falls, every bell, every gem, and a bonus for each spare domino. A gem costs a spare domino to reach, but pays more. Take every gem on a level for a heart back.',
    '<strong>Hearts:</strong> a push that misses a bell costs one of 3 hearts. Your dominoes stay in place so you can fix the gap. After two misses on a level, dashed dominoes show what is missing.',
    '<strong>Stages:</strong> four stages of five levels, then level 20, the Grand Run. Finish it, or play on into Encore levels.',
    '<strong>Fair levels:</strong> every level is solved by the game itself before you see it, with a stored solution that passes the same simulation you play with.',
    '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the cursor, <kbd>Space</kbd> places or picks up, <kbd>Q</kbd> <kbd>E</kbd> turn, <kbd>Z</kbd> undoes, <kbd>R</kbd> picks the ramp, <kbd>Enter</kbd> pushes.',
    '<strong>Today\'s run</strong> gives everyone the same ten levels for the day, ending in its own Grand Run.'
  ],
  art: `<defs><radialGradient id="art-topple-path-bg" cx="0.5" cy="0.4" r="0.8"><stop offset="0" stop-color="#1a2150"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-topple-path-bell"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-topple-path-gold" x1="0" x2="1"><stop offset="0" stop-color="#b8861b"/><stop offset="0.5" stop-color="#FFF1BF"/><stop offset="1" stop-color="#c98d16"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-topple-path-bg)"/>
<rect x="14" y="14" width="372" height="197" rx="14" fill="#111522" stroke="#8B5CF6" stroke-opacity="0.45"/>
<g stroke="#7a8cff" stroke-opacity="0.08"><path d="M14 50h372M14 86h372M14 122h372M14 158h372M14 194h372M50 14v197M86 14v197M122 14v197M158 14v197M194 14v197M230 14v197M266 14v197M302 14v197M338 14v197"/></g>
<path d="M58 186 C 110 186 130 150 160 128 S 230 96 262 86" fill="none" stroke="#A3E635" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="2 6"/>
<g transform="translate(50 182) rotate(-8)"><rect x="-9" y="-2" width="30" height="7" rx="2" fill="#5e420a"/><rect x="-9" y="-2" width="30" height="7" rx="2" fill="none" stroke="#FFD166"/></g>
<g transform="translate(78 176) rotate(-14)"><rect x="0" y="-3" width="28" height="7" rx="2" fill="#2c1f60" stroke="#8B5CF6"/></g>
<g transform="translate(104 166) rotate(-28)"><rect x="0" y="-3" width="26" height="7" rx="2" fill="#2c1f60" stroke="#8B5CF6"/></g>
<g transform="translate(128 152) rotate(-40)"><rect x="0" y="-3" width="22" height="7" rx="2" fill="#0d4553" stroke="#35D9F2"/></g>
<g fill="#18788c" stroke="#35D9F2" stroke-width="1.2"><path d="M150 140 l16 -10 l0 -16 l-16 10z"/><path d="M174 124 l16 -8 l0 -19 l-16 8z"/><path d="M198 112 l16 -6 l0 -20 l-16 6z"/></g>
<g fill="#4a3596" stroke="#8B5CF6" stroke-width="1.2"><path d="M222 102 l16 -5 l0 -21 l-16 5z"/><path d="M246 94 l16 -4 l0 -21 l-16 4z"/></g>
<g fill="#B4F6FF"><path d="M150 124 l16 -10 l2 1 l-16 10z"/><path d="M174 109 l16 -8 l2 1 l-16 8z"/><path d="M198 98 l16 -6 l2 1 l-16 6z"/></g>
<circle cx="292" cy="76" r="44" fill="url(#art-topple-path-bell)"/>
<line x1="292" y1="104" x2="292" y2="62" stroke="#8a6a2a" stroke-width="3"/>
<path d="M276 92 Q 277 64 292 62 Q 307 64 308 92 Z" fill="url(#art-topple-path-gold)" transform="rotate(12 292 62)"/>
<ellipse cx="289" cy="95" rx="16" ry="4" fill="#FFD166" transform="rotate(12 292 62)"/>
<g fill="none" stroke="#FFF1BF" stroke-width="2.5" stroke-linecap="round" stroke-opacity="0.8"><path d="M318 52 a34 34 0 0 1 10 26"/><path d="M328 40 a50 50 0 0 1 14 40"/><path d="M262 50 a34 34 0 0 0 -8 22"/></g>
<g transform="translate(330 160) rotate(45)"><rect x="-8" y="-8" width="16" height="16" fill="#F472B6"/><rect x="-8" y="-8" width="8" height="8" fill="#ffd0e8"/></g>
<circle cx="352" cy="118" r="9" fill="#A3E635"/><circle cx="349" cy="115" r="3" fill="#f2ffd0"/>
<rect x="300" y="128" width="64" height="9" rx="2" fill="#3a4a9a" stroke="#7aa6ff"/>`
};
