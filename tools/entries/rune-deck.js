'use strict';
// Page data for Sigil Climb. See tools/new-games.js for the fields.
module.exports = {
    slug: 'rune-deck', title: 'Sigil Climb', tag: 'Strategy', tagClass: '', category: 'strategy', v: '20261225-b8',
    desc: 'Draw 5 rune cards, spend 3 energy, read the foe\'s next move and climb 8 duels to the Sigil Wyrm, building your deck as you go.',
    meta: 'Sigil Climb: a short deck-building card duel climb. Play attack, shield and spell cards against a foe that shows its next move, pick a new card after every win and beat the Sigil Wyrm at the top. Free in your browser.',
    intro: 'Each turn you draw <strong>5 rune cards</strong> and have <strong>3 energy</strong>. The sign above the foe shows its next move: hit hard when it shields, shield up when it attacks. Win to add a card to your deck and climb to the Sigil Wyrm on duel 8.',
    hint: 'Phone or mouse: tap a card, then tap the foe or yourself (or drag the card up). Keys: 1 to 5 pick a card, Space plays it, Tab switches target, E ends the turn.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Duel', init: 1 }, { id: 'hp', label: 'HP', init: 50 }],
    howIntro: 'A climb of 8 card duels. You keep your HP and your deck from duel to duel, and every win makes the deck stronger.',
    how: [
      '<strong>Your turn:</strong> you draw 5 cards and get 3 energy. Each card shows its cost in the gold gem. Tap a card, then tap its target: the foe for attacks and spells, yourself for shields. Tapping the same card again plays it on the marked target, and you can also drag a card up onto the arena.',
      '<strong>Read the foe:</strong> the sign above its head is its next move. A red sword is an attack (the number is the damage), a blue shield means it gains block. The bar above your HP adds up the damage coming at you.',
      '<strong>Block:</strong> shield cards give block that soaks up damage until your next turn. Unused cards go to the used pile when you tap <strong>End turn</strong>.',
      '<strong>Climb:</strong> duel 4 is an elite with a helper, duel 8 is the Sigil Wyrm. After every win, pick 1 of 3 new cards or rest to heal.',
      '<strong>Rifts:</strong> before most duels you choose a door. The Rift foe is tougher but gives rare cards and a double win bonus.',
      '<strong>New things</strong> come one at a time: Burn, Crack, Arc Sweep, Hex and Thorns cards, and foes that shield, curse, burn, charge up a big hit or raise spikes. Each gets a short note the first time.',
      '<strong>Score:</strong> 1 point per damage dealt, a bonus for each duel won (doubled in a Rift), +150 for a flawless duel and a big bonus for the Wyrm. After the Wyrm you can climb on for more.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>5</kbd> pick a card (press again to play it), arrows move the pick, <kbd>Space</kbd> plays it, <kbd>Tab</kbd> switches the target, <kbd>E</kbd> ends the turn. On the reward screen <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> pick a card and <kbd>R</kbd> rests.',
      '<strong>Today\'s run</strong> gives everyone the same foes, shuffles and card offers for the day.'
    ],
    art: `<defs><radialGradient id="art-rune-deck-bg" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#2a1650"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-rune-deck-card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2547"/><stop offset="1" stop-color="#0d1024"/></linearGradient>
<radialGradient id="art-rune-deck-wyrm" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#ff9cb8"/><stop offset="1" stop-color="#6a1438"/></radialGradient>
<radialGradient id="art-rune-deck-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.8"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-rune-deck-bg)"/>
<path d="M200 6 L212 40 L222 42 L228 80 L240 82 L250 130 L150 130 L160 82 L172 80 L178 42 L188 40Z" fill="#1a1840" opacity="0.9"/>
<g fill="#8B5CF6" opacity="0.7"><rect x="198" y="50" width="3" height="5"/><rect x="190" y="90" width="3" height="5"/><rect x="210" y="104" width="3" height="5"/><rect x="204" y="70" width="3" height="5"/></g>
<ellipse cx="200" cy="128" rx="120" ry="16" fill="none" stroke="#8B5CF6" stroke-width="2" opacity="0.6"/>
<g transform="translate(200 78)"><ellipse cx="-50" cy="38" rx="26" ry="14" fill="url(#art-rune-deck-wyrm)"/><ellipse cx="50" cy="38" rx="26" ry="14" fill="url(#art-rune-deck-wyrm)"/>
<path d="M-36 -10 Q0 -34 36 -10 L24 22 Q0 34 -24 22Z" fill="url(#art-rune-deck-wyrm)"/>
<path d="M-18 -18 Q-36 -46 -26 -56 Q-28 -34 -8 -22Z M18 -18 Q36 -46 26 -56 Q28 -34 8 -22Z" fill="#ffd9a0"/>
<circle cx="-15" cy="-4" r="5" fill="#35D9F2"/><circle cx="15" cy="-4" r="5" fill="#35D9F2"/><circle cx="0" cy="-16" r="3.5" fill="#35D9F2"/>
<path d="M-16 12 Q0 22 16 12" fill="none" stroke="#2a0412" stroke-width="4"/></g>
<g transform="translate(272 34)"><rect x="-6" y="-14" width="74" height="30" rx="15" fill="#0a0c1c" stroke="#FF5D7A" stroke-width="2"/><path d="M6 10 L20 -6 L22 -8 L21 -4 L8 12Z" fill="#FF5D7A"/><text x="30" y="7" font-family="system-ui,sans-serif" font-weight="900" font-size="18" fill="#fff">12</text></g>
<g transform="translate(96 168) rotate(-12)"><rect x="-30" y="-46" width="60" height="92" rx="9" fill="url(#art-rune-deck-card)" stroke="#F472B6" stroke-width="2.5"/><circle cx="-20" cy="-36" r="9" fill="#FFD166"/><text x="-20" y="-32" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#1a1005">1</text><path d="M3 -16 L-8 0 L-1 0 L-4 14 L8 -3 L1 -3Z" fill="#fff"/><text x="0" y="36" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="14" fill="#fff">6</text></g>
<g transform="translate(160 178) rotate(-4)"><rect x="-30" y="-46" width="60" height="92" rx="9" fill="url(#art-rune-deck-card)" stroke="#35D9F2" stroke-width="2.5"/><circle cx="-20" cy="-36" r="9" fill="#FFD166"/><text x="-20" y="-32" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#1a1005">1</text><path d="M0 -18 L11 -13 L10 -2 Q7 6 0 10 Q-7 6 -10 -2 L-11 -13Z" fill="#fff"/><text x="0" y="36" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="14" fill="#fff">5</text></g>
<circle cx="240" cy="160" r="40" fill="url(#art-rune-deck-glow)"/>
<g transform="translate(240 160) rotate(4) translate(0 -14)"><rect x="-32" y="-50" width="64" height="98" rx="9" fill="url(#art-rune-deck-card)" stroke="#FFD166" stroke-width="3"/><circle cx="-21" cy="-39" r="9" fill="#FFD166"/><text x="-21" y="-35" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#1a1005">3</text><path d="M-12 -14 L-20 0 L-15 0 L-18 12 L-8 -2 L-13 -2Z M3 -22 L-8 -4 L-2 -4 L-5 12 L8 -7 L2 -7Z M18 -14 L10 0 L15 0 L12 12 L22 -2 L17 -2Z" fill="#fff"/><text x="0" y="38" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="14" fill="#fff">8×3</text></g>
<g transform="translate(308 180) rotate(12)"><rect x="-30" y="-46" width="60" height="92" rx="9" fill="url(#art-rune-deck-card)" stroke="#8B5CF6" stroke-width="2.5"/><circle cx="-20" cy="-36" r="9" fill="#FFD166"/><text x="-20" y="-32" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#1a1005">1</text><path d="M0 -20 Q12 -6 9 3 Q6 11 0 11 Q-6 11 -9 3 Q-11 -5 -3 -10 Q-2 -4 1 -3 Q4 -10 0 -20Z" fill="#FF8A3D"/><text x="0" y="36" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="12" fill="#fff">Burn 5</text></g>
<g fill="none" stroke="#35D9F2" stroke-width="1.6" opacity="0.5"><path d="M30 40 v16 M24 46 l12 4"/><path d="M370 60 l-6 16 M364 76 l6 -16 l6 16"/><path d="M40 110 v14 M40 114 l7 -5"/></g>`
};
