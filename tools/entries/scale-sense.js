'use strict';
// Page data for Scale Sense. See tools/new-games.js for the fields.
module.exports = {
    slug: 'scale-sense', title: 'Scale Sense', tag: 'Brain', tagClass: '', category: 'brain', cats: ['brain', 'puzzle'], v: '20261212-b5',
    desc: 'The gems all look the same, but one is heavier. Load the balance, watch it swing, and find the odd gem in as few weighings as you can.',
    meta: 'Scale Sense: a balance scale logic game. Put glowing gems on two pans, weigh them and find the heavier, lighter or two heavy gems within a weighing limit, then solve shape balance puzzles. Every puzzle is checked by a solver. Free in your browser.',
    intro: 'The gems look the same, but <strong>one is off-weight</strong>. Put gems on the two pans and press <strong>Weigh</strong>. The scale tips toward the heavier side. Find the odd gem before your weighings run out, then tap it in. Weighings you don\'t need score extra.',
    hint: 'Phone or mouse: tap a pan to pick it, tap gems to load it (or drag them), then Weigh. Keys: arrows pick a gem, A / D load the left / right pan, W weighs, X to answer.',
    modes: true,
    stats: [{ id: 'puzzle', label: 'Puzzle', init: 1 }, { id: 'lives', label: 'Lives', init: 3 }],
    howIntro: 'A balance scale and a row of numbered gems. Every gem weighs the same except the odd one (or two). The top line says what to look for.',
    how: [
      '<strong>Load the pans:</strong> tap the left or right pan to make it glow, then tap gems to put them on it. Tap a gem on a pan to take it off, or drag gems where you want them.',
      '<strong>Weigh:</strong> both pans need the same number of gems. The beam swings and settles toward the heavier side, or stays level. Every weighing is listed in the panel under the scale.',
      '<strong>Answer:</strong> press Answer, tap the odd gem (two gems when the puzzle says two are heavy) and press Lock in. When the weighings run out you go straight to answering.',
      '<strong>Puzzle kinds:</strong> one heavier gem, one lighter gem, two heavier gems, or one gem that is off but could be heavy or light.',
      '<strong>Shape logic:</strong> some puzzles show balances between circles, squares, triangles and hexagons. Work out how many of one shape balance another and tap the number. You may weigh shapes to check, but every weighing you skip scores extra.',
      '<strong>Score:</strong> each solved puzzle scores more the further you get, plus 60 for every spare weighing, a quick bonus for the first 45 seconds, and a streak multiplier for answers in a row. TIGHT puzzles give no spare weighings to an imperfect plan.',
      '<strong>Always fair:</strong> before a puzzle appears, a solver searches every possible plan and proves that one finds the answer within the limit, whatever the scale shows. A guess can get lucky, but it never has to.',
      '<strong>Keyboard:</strong> arrows or <kbd>1</kbd> to <kbd>9</kbd> pick a gem, <kbd>A</kbd> / <kbd>D</kbd> put it on the left / right pan, <kbd>S</kbd> takes it off, <kbd>W</kbd> or <kbd>Enter</kbd> weighs, <kbd>C</kbd> clears, <kbd>X</kbd> answers, <kbd>Space</kbd> selects and <kbd>Enter</kbd> locks in. In shape puzzles, number keys pick the answer.',
      '<strong>Endless</strong> runs until you have given 3 wrong answers. <strong>Today\'s run</strong> is the same 8 puzzles for everyone, with no lives.'
    ],
    art: `<defs><radialGradient id="art-scale-sense-bg" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#231a52"/><stop offset="0.6" stop-color="#0c1020"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-scale-sense-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.85"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-scale-sense-cy"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.55"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<linearGradient id="art-scale-sense-gem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35D9F2"/><stop offset="0.5" stop-color="#111522"/><stop offset="1" stop-color="#35D9F2"/></linearGradient>
<linearGradient id="art-scale-sense-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD166"/><stop offset="0.5" stop-color="#3a2a10"/><stop offset="1" stop-color="#FFD166"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-scale-sense-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.5"><circle cx="30" cy="30" r="1.5"/><circle cx="360" cy="24" r="1.2"/><circle cx="380" cy="120" r="1.5"/><circle cx="18" cy="150" r="1.2"/><circle cx="330" cy="200" r="1.4"/></g>
<path d="M170 205 h60 l-12 -14 h-36z" fill="#111522" stroke="#8B5CF6" stroke-width="2"/>
<rect x="196" y="58" width="8" height="134" fill="#4b3a9e" stroke="#8B5CF6" stroke-width="1"/>
<g transform="rotate(-12 200 56)">
<line x1="80" y1="56" x2="320" y2="56" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="14" stroke-linecap="round"/>
<line x1="80" y1="56" x2="320" y2="56" stroke="#8B5CF6" stroke-width="6" stroke-linecap="round"/>
<line x1="80" y1="56" x2="320" y2="56" stroke="#ddd0ff" stroke-width="1.8" stroke-linecap="round"/>
<circle cx="80" cy="56" r="5" fill="#111522" stroke="#35D9F2" stroke-width="2"/><circle cx="320" cy="56" r="5" fill="#111522" stroke="#35D9F2" stroke-width="2"/>
</g>
<circle cx="200" cy="56" r="26" fill="url(#art-scale-sense-glow)"/>
<path d="M200 45 l9 11 -9 11 -9 -11z" fill="#FFD166"/>
<g stroke="#c8d2ff" stroke-opacity="0.5" stroke-width="1.2" fill="none"><path d="M83 81 L30 170 M83 81 L136 170 M83 81 V170"/><path d="M317 31 L264 120 M317 31 L370 120 M317 31 V120"/></g>
<circle cx="83" cy="160" r="60" fill="url(#art-scale-sense-cy)" opacity="0.55"/>
<path d="M24 170 Q83 200 142 170z" fill="#111522" stroke="#8B5CF6" stroke-width="2.4"/>
<path d="M258 120 Q317 150 376 120z" fill="#111522" stroke="#8B5CF6" stroke-width="2.4"/>
<g stroke="#35D9F2" stroke-width="2" stroke-linejoin="round">
<path d="M290 98 h12 l7 8 -13 16 -13 -16z" fill="url(#art-scale-sense-gem)"/>
<path d="M322 98 h12 l7 8 -13 16 -13 -16z" fill="url(#art-scale-sense-gem)"/>
<path d="M306 76 h12 l7 8 -13 16 -13 -16z" fill="url(#art-scale-sense-gem)"/>
<path d="M51 148 h12 l7 8 -13 16 -13 -16z" fill="url(#art-scale-sense-gem)"/>
<path d="M99 148 h12 l7 8 -13 16 -13 -16z" fill="url(#art-scale-sense-gem)"/>
</g>
<circle cx="81" cy="148" r="30" fill="url(#art-scale-sense-glow)" opacity="0.8"/>
<path d="M74 140 h14 l8 9 -15 19 -15 -19z" fill="url(#art-scale-sense-gold)" stroke="#FFD166" stroke-width="2.4" stroke-linejoin="round"/>
<path d="M66 149 h30" stroke="#FFD166" stroke-opacity="0.6" stroke-width="1"/>`
};
