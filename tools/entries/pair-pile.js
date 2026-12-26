'use strict';
// Page data for Pair Pile. See tools/new-games.js for the fields.
module.exports = {
  slug: 'pair-pile', title: 'Pair Pile', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'casual'], v: '20261226-b10',
  desc: 'Clear glowing tile piles two at a time: match free tiles with the same sign, park tiles in a small pocket and keep shuffles for points.',
  meta: 'Pair Pile: a tile matching solitaire on stacked layers. Tap two free tiles with the same sign to clear them, park tiles in a pocket, chain quick pairs for combos and clear ten piles up to the Grand Temple, then Encore piles. Every pile can be cleared. Free in your browser.',
  intro: 'Glowing tiles are piled in layers. A tile is <strong>free</strong> when nothing sits on it and its left or right side is open. <strong>Tap two free tiles with the same sign</strong> to clear them, and clear the whole pile to finish the stage. From stage 3 an incense stick burns down, and every pair adds time.',
  hint: 'Phone or mouse: tap a free tile, then its twin. Tap a pocket slot to park the chosen tile. Keys: arrows move, Space picks, 1 to 3 use the pocket, R shuffles.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: 1 }, { id: 'hearts', label: 'Hearts', init: 3 }],
  howIntro: 'Every stage is a new pile: a shrine, a lantern, a wave, a gate, up to the Grand Temple. Clear every tile to move on.',
  how: [
    '<strong>Free tiles</strong> glow brightly: nothing sits on them and their left or right side is open. Dim tiles are blocked.',
    '<strong>Match:</strong> tap a free tile, then a free tile with the same sign. Both vanish. Tap a tile again to let go of it.',
    '<strong>Pocket</strong> (from stage 2): pick a free tile, then tap an empty pocket slot to park it there. A parked tile still matches anything on the pile. The pocket grows to three slots at stage 8.',
    '<strong>Incense</strong> (from stage 3): the stick in the top bar burns down while you play. Every pair adds time, quick pairs add more, and a stage clear adds 10 seconds. If it burns out you lose a heart and it lights again.',
    '<strong>Combo:</strong> pairs made quickly one after another raise a multiplier up to x4. The ring in the top bar shows how long you have.',
    '<strong>Shuffle</strong> (from stage 4): re-deals the tiles that are left so the pile can still be cleared. You earn one per stage clear, up to three, and every shuffle you <strong>keep</strong> pays bonus points at each stage clear. Spend it or save it.',
    '<strong>Stuck</strong> (no pair, no room to park): shuffle, or spend a heart and the pile is re-dealt. The first three stages re-deal for free. Lose all three hearts and the run ends.',
    '<strong>Star tiles</strong> match any tile and also clear that tile\'s twin, wherever it hides. <strong>Locked tiles</strong> open after the shown number of pairs. <strong>Two-sign tiles</strong> must be matched twice, once for each sign.',
    '<strong>Fair piles:</strong> every pile is built from a full solution and checked before you see it, so it can always be cleared.',
    '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the cursor, <kbd>Space</kbd> picks, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> use the pocket, <kbd>R</kbd> shuffles.',
    '<strong>Today\'s run</strong> gives everyone the same piles for the day. After the Grand Temple, keep going with Encore piles or bank your score.'
  ],
  art: `<defs><radialGradient id="art-pair-pile-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#2a1a5e"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-pair-pile-face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b3366"/><stop offset="1" stop-color="#151a3a"/></linearGradient>
<radialGradient id="art-pair-pile-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-pair-pile-bg)"/>
<g fill="#05060c" opacity="0.7"><path d="M120 200h160v-24H120z"/><path d="M106 178q60-8 94-36 34 28 94 36z"/><path d="M146 146q34-6 54-28 20 22 54 28z"/></g>
<g stroke="#8B5CF6" stroke-opacity="0.35" fill="none"><path d="M106 178q60-8 94-36 34 28 94 36"/><path d="M146 146q34-6 54-28 20 22 54 28"/></g>
<g id="art-pair-pile-row">
<rect x="84" y="112" width="44" height="58" rx="7" fill="#1c1540"/><rect x="84" y="106" width="44" height="56" rx="7" fill="url(#art-pair-pile-face)" stroke="#aab8ff" stroke-width="1.6"/>
<rect x="132" y="112" width="44" height="58" rx="7" fill="#1c1540"/><rect x="132" y="106" width="44" height="56" rx="7" fill="url(#art-pair-pile-face)" stroke="#5a64a8" stroke-width="1.2"/>
<rect x="180" y="112" width="44" height="58" rx="7" fill="#1c1540"/><rect x="180" y="106" width="44" height="56" rx="7" fill="url(#art-pair-pile-face)" stroke="#5a64a8" stroke-width="1.2"/>
<rect x="228" y="112" width="44" height="58" rx="7" fill="#1c1540"/><rect x="228" y="106" width="44" height="56" rx="7" fill="url(#art-pair-pile-face)" stroke="#5a64a8" stroke-width="1.2"/>
<rect x="276" y="112" width="44" height="58" rx="7" fill="#1c1540"/><rect x="276" y="106" width="44" height="56" rx="7" fill="url(#art-pair-pile-face)" stroke="#aab8ff" stroke-width="1.6"/>
</g>
<rect x="150" y="68" width="44" height="58" rx="7" fill="#2a1f5a"/><rect x="150" y="62" width="44" height="56" rx="7" fill="url(#art-pair-pile-face)" stroke="#aab8ff" stroke-width="1.6"/>
<rect x="206" y="68" width="44" height="58" rx="7" fill="#2a1f5a"/><rect x="206" y="56" width="44" height="56" rx="7" fill="#3a3466" stroke="#fff3c4" stroke-width="2.4"/>
<circle cx="228" cy="84" r="34" fill="url(#art-pair-pile-glow)"/>
<g fill="#FFD166"><circle cx="228" cy="84" r="8"/><circle cx="172" cy="90" r="8"/></g>
<g stroke="#FFD166" stroke-width="2.6" stroke-linecap="round"><path d="M228 70v-4M228 98v4M214 84h-4M242 84h4M218 74l-3-3M238 94l3 3M238 74l3-3M218 94l-3 3"/><path d="M172 76v-4M172 104v4M158 90h-4M186 90h4M162 80l-3-3M182 100l3 3M182 80l3-3M162 100l-3 3"/></g>
<path d="M106 122q-10 12 0 24 10-12 0-24z" fill="#F472B6"/><circle cx="298" cy="134" r="10" fill="#4D8DFF"/><circle cx="303" cy="130" r="8.5" fill="#202a5c"/>
<g fill="#35D9F2" opacity="0.55"><path d="M144 134q8-7 16 0t16 0" stroke="#35D9F2" stroke-width="3" fill="none"/></g>
<path d="M192 126l8 4 8-4" stroke="#A3E635" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.5"/>
<g fill="#ffffff"><circle cx="60" cy="40" r="1.6"/><circle cx="340" cy="52" r="1.8"/><circle cx="318" cy="24" r="1.2"/><circle cx="84" cy="70" r="1.2"/><circle cx="360" cy="180" r="1.5"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="350" y="104" font-size="22" fill="#FFD166">x3</text><text x="350" y="120" font-size="9" fill="#35D9F2" letter-spacing="2">COMBO</text></g>
<g><rect x="24" y="180" width="30" height="36" rx="6" fill="none" stroke="#35D9F2" stroke-dasharray="4 3" stroke-opacity="0.7"/><rect x="60" y="180" width="30" height="36" rx="6" fill="#1a1f40" stroke="#35D9F2" stroke-opacity="0.7"/><path d="M75 188l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z" fill="#FFD166"/></g>`
};
