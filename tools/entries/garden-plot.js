'use strict';
// Page data for Garden Plot. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'casual'] (strategy first).
module.exports = {
    slug: 'garden-plot', title: 'Garden Plot', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'casual'], v: '20261212-b6',
    desc: 'Plant one of three tiles each turn on a 6x6 bed. Sunflowers want space, berries want company, mint wants everything. Bloom every 6 turns.',
    meta: 'Garden Plot: a calm placement strategy game. Plant sunflowers, berry patches, bee hives, mint and rocks on a glowing 6x6 garden bed, see every score before you plant, and watch the whole garden bloom and score every 6 turns. Endless gardens with rising targets and a daily seeded garden. Free in your browser.',
    intro: 'Each turn pick <strong>one of 3 tiles</strong> and plant it. Plants score by their <strong>neighbours</strong>, and every <strong>6 plants</strong> the whole garden <strong>blooms</strong> and scores. When the bed is full it blooms one last time. Beat the <strong>target</strong> to grow the next garden.',
    hint: 'Phone: tap a tile card, tap a square to preview, tap it again to plant. Mouse: hover to preview, click to plant. Keys: 1 2 3 pick a card, arrows move, Space plants.',
    modes: true,
    stats: [{ id: 'garden', label: 'Garden', init: 1 }, { id: 'target', label: 'Target', init: 150 }],
    howIntro: 'A 6x6 bed of dark soil. You plant one tile per turn, and every tile scores again at every bloom, so a good early spot pays off many times. The number on each square is exactly what it would add, so you can always see the best spot right now; the skill is thinking a few blooms ahead.',
    how: [
      '<strong>A turn:</strong> pick one of the 3 offered tiles, then plant it on an empty square. Each card shows the best it can add right now, every free square shows its number, and the gold number is the best spot. Squares next to your choice light up with what they gain or lose.',
      '<strong>Sunflower</strong> (gold): 1 point, plus 1 for every empty square or rock next to it (up, down, left, right). Great early, but it shrinks as the garden fills up.',
      '<strong>Berries</strong> (pink): each berry scores the size of its patch of touching berries, up to 6. A patch of 4 scores 16, a patch of 6 scores 36. Small at first, huge later.',
      '<strong>Bee hive</strong> (amber): scores nothing itself, but <strong>doubles</strong> every sunflower and berry next to it. A plant next to two hives is tripled.',
      '<strong>Mint</strong> (green): 2 points, but at every bloom each mint <strong>spreads</strong> into an empty square next to it. Dashed rings show where it will grow next. It eats space you wanted and fills the bed sooner, which means fewer blooms.',
      '<strong>Rock</strong> (grey): scores nothing, blocks mint, and counts as open space for sunflowers, so a rock never takes a sunflower\'s light.',
      '<strong>Blooms:</strong> after every 6 plants the garden blooms: every tile scores its number at once and the total goes to your score. Then mint spreads. When the last square is filled the garden has a final bloom and ends.',
      '<strong>Endless:</strong> reach the garden\'s target to plant the next one. Each new garden starts with more <strong>weeds</strong> (minus 2 at every bloom), its blooms count for more (x1.25, x1.5 and up) and its target is a bigger share of what is possible. From garden 2 you are sometimes offered the <strong>hoe</strong>, which clears any one square back to soil.',
      '<strong>Fair targets:</strong> your offers never depend on what you plant. Before a garden starts, the game plays it with a simple gardener on those exact offers and never sets the target above what that gardener scored.',
      '<strong>Today\'s run</strong> is one garden with weeds, the hoe and the same offers for everyone today. The goal is 90% of the simple gardener\'s score. Beat it, then try a better plan.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or <kbd>Q</kbd> <kbd>E</kbd> pick a card, arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move, <kbd>Space</kbd> plants.'
    ],
    art: `<defs><radialGradient id="art-garden-plot-bg" cx="0.5" cy="0.5" r="0.8"><stop offset="0" stop-color="#1a1d45"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-garden-plot-sun"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-garden-plot-berry"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<filter id="art-garden-plot-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="400" height="225" fill="url(#art-garden-plot-bg)"/>
<rect x="96" y="14" width="208" height="198" rx="14" fill="#0b0e1b" stroke="#A3E635" stroke-opacity="0.6" stroke-width="2.5"/>
<g fill="#171b33">
<rect x="104" y="22" width="44" height="44" rx="7"/><rect x="152" y="22" width="44" height="44" rx="7"/><rect x="200" y="22" width="44" height="44" rx="7"/><rect x="248" y="22" width="44" height="44" rx="7"/>
<rect x="104" y="70" width="44" height="44" rx="7"/><rect x="152" y="70" width="44" height="44" rx="7"/><rect x="200" y="70" width="44" height="44" rx="7"/><rect x="248" y="70" width="44" height="44" rx="7"/>
<rect x="104" y="118" width="44" height="44" rx="7"/><rect x="152" y="118" width="44" height="44" rx="7"/><rect x="200" y="118" width="44" height="44" rx="7"/><rect x="248" y="118" width="44" height="44" rx="7"/>
<rect x="104" y="166" width="44" height="40" rx="7"/><rect x="152" y="166" width="44" height="40" rx="7"/><rect x="200" y="166" width="44" height="40" rx="7"/><rect x="248" y="166" width="44" height="40" rx="7"/></g>
<circle cx="126" cy="44" r="30" fill="url(#art-garden-plot-sun)"/>
<g transform="translate(126 44)" fill="#FFD166"><ellipse rx="4" ry="9" transform="rotate(0) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(40) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(80) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(120) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(160) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(200) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(240) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(280) translate(0 -11)"/><ellipse rx="4" ry="9" transform="rotate(320) translate(0 -11)"/><circle r="7" fill="#3a2415"/></g>
<path d="M222 92 L270 92 L270 140 L222 140 L222 188" fill="none" stroke="#F472B6" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round"/>
<g><circle cx="222" cy="92" r="22" fill="url(#art-garden-plot-berry)"/><circle cx="270" cy="92" r="22" fill="url(#art-garden-plot-berry)"/><circle cx="270" cy="140" r="22" fill="url(#art-garden-plot-berry)"/><circle cx="222" cy="140" r="22" fill="url(#art-garden-plot-berry)"/><circle cx="222" cy="188" r="20" fill="url(#art-garden-plot-berry)"/></g>
<g fill="#3f8a46"><circle cx="222" cy="92" r="11"/><circle cx="270" cy="92" r="11"/><circle cx="270" cy="140" r="11"/><circle cx="222" cy="140" r="11"/><circle cx="222" cy="188" r="11"/></g>
<g fill="#F472B6"><circle cx="217" cy="88" r="4"/><circle cx="227" cy="95" r="4"/><circle cx="265" cy="88" r="4"/><circle cx="275" cy="96" r="4"/><circle cx="266" cy="144" r="4"/><circle cx="275" cy="136" r="4"/><circle cx="217" cy="136" r="4"/><circle cx="227" cy="144" r="4"/><circle cx="218" cy="184" r="4"/><circle cx="226" cy="192" r="4"/></g>
<g transform="translate(174 140)"><path d="M0 -17 L15 -8.5 L15 8.5 L0 17 L-15 8.5 L-15 -8.5Z" fill="#d98a1c" stroke="#FFD166" stroke-width="2"/><rect x="-11" y="-5" width="22" height="3" fill="#7a4a0c"/><rect x="-12" y="2" width="24" height="3" fill="#7a4a0c"/></g>
<path d="M174 140 L222 140" stroke="#FFD166" stroke-width="1.6" stroke-dasharray="3 4" fill="none"/>
<g fill="#FFD166"><circle cx="196" cy="122" r="2.6"/><circle cx="154" cy="160" r="2.6"/><circle cx="190" cy="164" r="2.6"/></g>
<g transform="translate(126 188)" fill="#A3E635"><rect x="-1" y="-14" width="2.5" height="26" fill="#5c8a1f"/><ellipse cx="-6" cy="6" rx="7" ry="3.6" transform="rotate(-28 -6 6)"/><ellipse cx="6" cy="3" rx="7" ry="3.6" transform="rotate(28 6 3)"/><ellipse cx="-5" cy="-3" rx="6" ry="3.2" transform="rotate(-28 -5 -3)"/><ellipse cx="5" cy="-7" rx="5" ry="3" transform="rotate(28 5 -7)"/></g>
<circle cx="174" cy="188" r="15" fill="none" stroke="#A3E635" stroke-opacity="0.6" stroke-width="1.6" stroke-dasharray="4 4"/>
<path d="M260 58 L266 46 L276 42 L286 48 L288 60 L276 66Z" fill="#5a648e" stroke="#c8d7ff" stroke-opacity="0.5"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle">
<text x="270" y="120" font-size="10" fill="#FFD166">x2</text>
<text x="352" y="96" font-size="34" fill="#FFD166">+86</text><text x="352" y="114" font-size="10" fill="#A3E635" letter-spacing="2">BLOOM</text>
<text x="48" y="104" font-size="26" fill="#A3E635">+9</text><text x="48" y="120" font-size="10" fill="#8B5CF6" letter-spacing="2">BEST</text></g>
<g fill="#FFD166" opacity="0.8"><circle cx="330" cy="150" r="3"/><circle cx="366" cy="170" r="2"/><circle cx="340" cy="190" r="2.5"/><circle cx="40" cy="60" r="2"/><circle cx="62" cy="170" r="3"/></g>
<g fill="#F472B6" opacity="0.8"><circle cx="314" cy="40" r="2.5"/><circle cx="378" cy="60" r="2"/><circle cx="30" cy="150" r="2.5"/></g>`
  };
