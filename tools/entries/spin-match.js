'use strict';
// Page data for Spin Match. See tools/new-games.js for the fields.
module.exports = {
    slug: 'spin-match', title: 'Spin Match', tag: 'Brain', tagClass: '', category: 'brain', v: '20261212-b3',
    desc: 'Turn the shape in your head: pick the one option that is the target only rotated, not its mirror image or one block off.',
    meta: 'Spin Match: a fast mental rotation game. Pick which glowing block shape is the target only turned, and dodge mirror images and one-block-off decoys as shapes grow from 4 to 7 blocks, tilt and spin. Free in your browser.',
    intro: 'A <strong>target shape</strong> sits at the top. Exactly one option below is the same shape, <strong>only turned</strong>. The others are its mirror image or have one block moved. Pick the match before the bar runs out. Three misses ends the run.',
    hint: 'Phone or mouse: tap an option. Keys: 1 to 4 pick, or arrows move the highlight and Space picks.',
    modes: true,
    stats: [{ id: 'round', label: 'Round', init: 1 }, { id: 'streak', label: 'Streak', init: 0 }],
    howIntro: 'Every round shows one target and three or four options. Turn the target in your head and find the option that matches it.',
    how: [
      '<strong>Tap</strong> the option that is the target turned. You may not flip it: a mirror image is a different shape.',
      '<strong>Decoys:</strong> the mirror image, the shape with one block moved, and later the mirror image with one block moved too. Every round has exactly one true match.',
      '<strong>Timer:</strong> the bar at the top shrinks. Run out, or pick a decoy, and you lose one of 3 hearts.',
      '<strong>Multiplier:</strong> every 3 matches in a row raise it by one, up to x5. A miss resets it. Quick picks, with more than 60% of the bar left, score extra.',
      '<strong>Growing shapes:</strong> from 4 blocks up to 7. Later the options tilt off the grid, the target tilts too, and at last the options slowly spin.',
      '<strong>Learn as you play:</strong> after each pick, a gold ghost of the target flies to the match and turns into it, and every decoy is labelled.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>4</kbd> pick an option, or arrows move the highlight and <kbd>Space</kbd> or <kbd>Enter</kbd> picks.',
      '<strong>Today\'s run</strong> is the same 20 rounds for everyone. Misses only cost your streak, so play all 20 for the best score.'
    ],
    art: `<defs><radialGradient id="art-spin-match-bg" cx="0.5" cy="0.4" r="0.85"><stop offset="0" stop-color="#1b1a48"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-spin-match-halo"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.5"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-spin-match-ok"><stop offset="0" stop-color="#A3E635" stop-opacity="0.55"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient>
<g id="art-spin-match-shape"><rect x="-27" y="-40" width="24" height="24" rx="5"/><rect x="0" y="-40" width="24" height="24" rx="5"/><rect x="-27" y="-13" width="24" height="24" rx="5"/><rect x="0" y="-13" width="24" height="24" rx="5"/><rect x="-27" y="14" width="24" height="24" rx="5"/></g>
<marker id="art-spin-match-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#FFD166"/></marker></defs>
<rect width="400" height="225" fill="url(#art-spin-match-bg)"/>
<g fill="none" stroke="#8B5CF6" stroke-opacity="0.18" stroke-width="1.5"><rect x="18" y="160" width="26" height="26" rx="5" transform="rotate(20 31 173)"/><rect x="356" y="22" width="22" height="22" rx="5" transform="rotate(-25 367 33)"/><rect x="190" y="190" width="18" height="18" rx="4" transform="rotate(35 199 199)"/></g>
<circle cx="88" cy="108" r="70" fill="url(#art-spin-match-halo)"/>
<circle cx="88" cy="108" r="62" fill="none" stroke="#8B5CF6" stroke-opacity="0.4" stroke-width="2" stroke-dasharray="6 9"/>
<g transform="translate(90 110)" fill="#35D9F2" fill-opacity="0.25" stroke="#35D9F2" stroke-width="2.6"><use href="#art-spin-match-shape"/></g>
<path d="M150 66 Q178 44 206 62" fill="none" stroke="#FFD166" stroke-width="3" stroke-linecap="round" marker-end="url(#art-spin-match-arrow)"/>
<g fill="#111522" stroke-width="2"><rect x="196" y="72" width="88" height="68" rx="12" stroke="#A3E635"/><rect x="292" y="72" width="88" height="68" rx="12" stroke="#8B5CF6" stroke-opacity="0.5"/><rect x="196" y="148" width="88" height="68" rx="12" stroke="#8B5CF6" stroke-opacity="0.5"/><rect x="292" y="148" width="88" height="68" rx="12" stroke="#F472B6" stroke-opacity="0.8"/></g>
<circle cx="240" cy="106" r="40" fill="url(#art-spin-match-ok)"/>
<g transform="translate(240 106) rotate(90) scale(0.62)" fill="#A3E635" fill-opacity="0.3" stroke="#A3E635" stroke-width="3.6"><use href="#art-spin-match-shape"/></g>
<g transform="translate(336 106) rotate(30) scale(0.55) scale(-1 1)" fill="#8B5CF6" fill-opacity="0.25" stroke="#8B5CF6" stroke-width="4"><use href="#art-spin-match-shape"/></g>
<g transform="translate(240 182) rotate(-60) scale(0.55)" fill="#8B5CF6" fill-opacity="0.25" stroke="#8B5CF6" stroke-width="4"><rect x="-27" y="-40" width="24" height="24" rx="5"/><rect x="0" y="-40" width="24" height="24" rx="5"/><rect x="-27" y="-13" width="24" height="24" rx="5"/><rect x="-27" y="14" width="24" height="24" rx="5"/><rect x="0" y="14" width="24" height="24" rx="5"/></g>
<g transform="translate(336 182) rotate(180) scale(0.55) scale(-1 1)" fill="#F472B6" fill-opacity="0.25" stroke="#F472B6" stroke-width="4"><use href="#art-spin-match-shape"/></g>
<path d="M320 166l32 32M352 166l-32 32" stroke="#F472B6" stroke-width="3" stroke-linecap="round" stroke-opacity="0.8"/>
<g font-family="system-ui,sans-serif" font-weight="900"><text x="20" y="34" font-size="26" fill="#ffffff">SPIN</text><text x="88" y="34" font-size="26" fill="#FFD166">MATCH</text><text x="20" y="206" font-size="10" fill="#8a93b8" letter-spacing="1">SAME SHAPE, ONLY TURNED</text></g>
<path d="M200 50h176" stroke="#111522" stroke-width="8" stroke-linecap="round"/><path d="M200 50h110" stroke="#35D9F2" stroke-width="6" stroke-linecap="round"/>`
  };
