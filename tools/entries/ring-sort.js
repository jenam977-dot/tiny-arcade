'use strict';
// Page data for Ring Sort. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'brain'] (puzzle first).
module.exports = {
    slug: 'ring-sort', title: 'Ring Sort', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261212-b6',
    desc: 'Lift glowing rings from peg to peg until every peg holds one colour. Linked pairs move as one, and locked pegs wait for a colour.',
    meta: 'Ring Sort: a colour sorting puzzle with glowing rings on pegs. Drop rings only onto their own colour or an empty peg, move welded linked pairs together, open locked pegs by sorting their key colour, and beat the par a built-in solver sets. Endless growing levels or today\'s 5-level run. Free in your browser.',
    intro: 'Tap a peg to lift its top ring, then tap another peg to drop it. A ring can only land on an <strong>empty peg</strong> or on a ring of <strong>the same colour</strong>, and each peg holds only so many. Sort every peg to a single colour.',
    hint: 'Phone or mouse: tap a peg to lift, tap another to drop. Keys: number keys pick a peg, or arrows and Space; U undo, H hint, R reset.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'moves', label: 'Moves', init: 0 }],
    howIntro: 'Every level starts from a sorted set of pegs and is scrambled backwards, one legal move at a time, so it can always be solved. A solver then searches it to prove that and to set par, the fewest moves possible.',
    how: [
      '<strong>Lift and drop:</strong> tap a peg to lift its top ring, then tap where it goes. Tap the same peg again, or the Drop button, to put it back.',
      '<strong>The rule:</strong> a ring lands only on an empty peg or on a ring of its own colour, and never higher than the peg allows. Each colour also has its own mark, so you can tell them apart without colour.',
      '<strong>Linked pairs:</strong> two rings welded with white clasps are one piece. They always move together and need two free spaces.',
      '<strong>Locked pegs:</strong> a padlock shows a key colour. The peg and its rings stay frozen until you fill another peg with that colour; then the lock springs open for good.',
      '<strong>Moves and stars:</strong> finish within par for 3 stars, a little over par for 2, and before the move limit for 1. The bar at the top shows all three zones.',
      '<strong>Undo, hint, reset:</strong> 3 undos per level give the move back. A hint shows a good next move but costs 25 points and caps that level at 2 stars. Reset starts the level over, but the move count keeps going.',
      '<strong>Endless:</strong> levels grow from 3 colours to 8, with taller pegs, more pairs and more locks. Running out of moves costs one of 3 hearts and you try the level again. A 3-star level gives a heart back.',
      '<strong>Today\'s run</strong> gives everyone the same 5 levels for the day. Running out of moves there just scores that level 0.'
    ],
    art: `<defs><radialGradient id="art-ring-sort-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#1f1a4a"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-ring-sort-rod" x1="0" x2="1"><stop offset="0" stop-color="#1b2036"/><stop offset="0.5" stop-color="#5a649a"/><stop offset="1" stop-color="#1b2036"/></linearGradient>
<radialGradient id="art-ring-sort-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<filter id="art-ring-sort-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="400" height="225" fill="url(#art-ring-sort-bg)"/>
<g fill="#35D9F2" fill-opacity="0.5"><circle cx="30" cy="40" r="1.4"/><circle cx="372" cy="30" r="1.2"/><circle cx="330" cy="70" r="1"/><circle cx="62" cy="120" r="1"/><circle cx="210" cy="22" r="1.2"/></g>
<g fill="url(#art-ring-sort-rod)"><rect x="66" y="78" width="8" height="122" rx="4"/><rect x="156" y="78" width="8" height="122" rx="4"/><rect x="246" y="78" width="8" height="122" rx="4"/><rect x="326" y="78" width="8" height="122" rx="4"/></g>
<g fill="#323a62"><rect x="34" y="196" width="72" height="9" rx="4.5"/><rect x="124" y="196" width="72" height="9" rx="4.5"/><rect x="214" y="196" width="72" height="9" rx="4.5"/><rect x="294" y="196" width="72" height="9" rx="4.5" fill="#FFD166"/></g>
<g filter="url(#art-ring-sort-blur)" opacity="0.7"><rect x="40" y="150" width="60" height="44" rx="11" fill="#F472B6"/><rect x="300" y="110" width="60" height="84" rx="11" fill="#FFD166"/><rect x="130" y="172" width="60" height="22" rx="11" fill="#35D9F2"/></g>
<g stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.5">
<rect x="40" y="172" width="60" height="22" rx="11" fill="#F472B6"/><rect x="40" y="150" width="60" height="22" rx="11" fill="#F472B6"/>
<rect x="130" y="172" width="60" height="22" rx="11" fill="#35D9F2"/><rect x="130" y="150" width="60" height="22" rx="11" fill="#A3E635"/><rect x="130" y="128" width="60" height="22" rx="11" fill="#A3E635"/>
<rect x="220" y="172" width="60" height="22" rx="11" fill="#8B5CF6"/><rect x="220" y="150" width="60" height="22" rx="11" fill="#4D8DFF"/>
<rect x="300" y="172" width="60" height="22" rx="11" fill="#FFD166"/><rect x="300" y="150" width="60" height="22" rx="11" fill="#FFD166"/><rect x="300" y="128" width="60" height="22" rx="11" fill="#FFD166"/><rect x="300" y="106" width="60" height="22" rx="11" fill="#FFD166"/></g>
<g fill="#ffffff"><rect x="128" y="138" width="5" height="25" rx="2.5"/><rect x="187" y="138" width="5" height="25" rx="2.5"/></g>
<path d="M140 150h40" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="3 3"/>
<ellipse cx="330" cy="98" rx="46" ry="34" fill="url(#art-ring-sort-glow)"/>
<ellipse cx="160" cy="56" rx="44" ry="20" fill="#F472B6" fill-opacity="0.25" filter="url(#art-ring-sort-blur)"/><g transform="translate(160 56)"><rect x="-32" y="-11" width="64" height="22" rx="11" fill="#F472B6" stroke="#ffffff" stroke-opacity="0.6" stroke-width="1.5"/><path d="M0 -6l6 10h-12z" fill="#080A12" fill-opacity="0.6"/></g>
<path d="M124 50 q-40 -22 -52 60" fill="none" stroke="#F472B6" stroke-width="2.5" stroke-dasharray="5 5" stroke-opacity="0.85"/>
<path d="M65 106l7 12 6-12z" fill="#F472B6"/>
<g stroke="#e6ebff" stroke-opacity="0.25" stroke-width="2"><path d="M232 82v108M250 82v108M268 82v108"/></g>
<g transform="translate(250 66)"><path d="M-7 -6a7 7 0 0 1 14 0v6" fill="none" stroke="#A3E635" stroke-width="3.5"/><rect x="-12" y="-1" width="24" height="19" rx="5" fill="#0c0f1c" stroke="#A3E635" stroke-width="2.5"/><path d="M-1.5 3h3v3h3v3h-3v3h-3v-3h-3v-3h3z" fill="#A3E635"/></g>`
  };
