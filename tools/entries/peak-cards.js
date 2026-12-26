'use strict';
// Page data for Card Ridge. See tools/new-games.js for the fields.
module.exports = {
  slug: 'peak-cards', title: 'Card Ridge', tag: 'Casual', tagClass: '', category: 'casual', cats: ['casual', 'brain'], v: '20261226-b10',
  desc: 'A fast solitaire on mountain ridges of cards: play one higher or one lower, build long streaks and clear all ten ridges to the Summit.',
  meta: 'Card Ridge: a fast one higher, one lower solitaire. Clear ridges of overlapping cards, build streaks for bigger points, manage your stock, meet wild, locked and frozen cards and climb ten stages to the Summit, then Encore boards. Every deal can be cleared. Free in your browser.',
  intro: 'Cards are piled into a mountain ridge. <strong>Tap a glowing card</strong> that is one higher or one lower than your pile card (King and Ace link up) to move it onto the pile. Cards in a row make a <strong>streak</strong> worth more and more. Stuck? Tap the <strong>stock</strong> to draw, but that ends your streak. Clear the ridge before the stock runs out.',
  hint: 'Phone: tap a card to play it, tap the stock to draw. Mouse: click the same. Keys: arrows pick a card, Space plays it, Down draws, B buys a card.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: 1 }, { id: 'tries', label: 'Tries', init: 3 }],
  howIntro: 'Ten ridges climb to the Summit. Each one has its own shape and brings one new thing. Every deal is built from a line that clears it, with a few spare stock cards on top, so good play can always clear the board.',
  how: [
    '<strong>Play:</strong> tap any uncovered card that is one higher or one lower than the card on your pile. King and Ace link up, so K, A, 2 is a fine run.',
    '<strong>Streaks:</strong> each card in a row is worth 10 points times the streak: 10, 20, 30 and so on. Drawing from the stock ends the streak.',
    '<strong>Stock:</strong> the little tab above the stock shows the next card. Take a short streak now, or draw and wait for a longer one. Run out of stock with cards left and you lose a try.',
    '<strong>Bonuses:</strong> peak cards with a flag give +100. Every stock card you save pays a bonus when the ridge is clear, and saving 4 or more wins a try back.',
    '<strong>New things:</strong> wild cards play on anything, locked cards wait for their key card, the shop sells extra stock cards for points, and frozen cards thaw after a number of plays.',
    '<strong>The Summit:</strong> stage 10 has a crown card worth 1,000. Clear it for the summit bonus, then finish the run or play Encore boards.',
    '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> pick a card, <kbd>Space</kbd> plays it, <kbd>↓</kbd> draws, <kbd>B</kbd> buys, <kbd>E</kbd> ends a stuck board.',
    '<strong>Today\'s run</strong> deals the same ridges to everyone for the day.'
  ],
  art: `<defs><linearGradient id="art-peak-cards-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080A12"/><stop offset="1" stop-color="#1a1840"/></linearGradient>
<linearGradient id="art-peak-cards-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a225c"/><stop offset="1" stop-color="#0c0e20"/></linearGradient>
<linearGradient id="art-peak-cards-card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2446"/><stop offset="1" stop-color="#121730"/></linearGradient>
<radialGradient id="art-peak-cards-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-peak-cards-sky)"/>
<path d="M0 70 Q100 40 200 72 T400 60" fill="none" stroke="#35D9F2" stroke-opacity="0.18" stroke-width="16"/>
<path d="M0 150 L50 110 L90 128 L140 84 L190 118 L240 92 L300 124 L350 96 L400 120 L400 225 L0 225Z" fill="#4D8DFF" fill-opacity="0.10"/>
<path d="M20 225 L120 64 L170 104 L215 40 L265 102 L310 70 L390 225Z" fill="url(#art-peak-cards-rock)" stroke="#8B5CF6" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="215" cy="40" r="44" fill="url(#art-peak-cards-glow)"/>
<g stroke-width="2">
<rect x="196" y="28" width="38" height="52" rx="5" fill="#3d3016" stroke="#FFD166"/>
<rect x="108" y="74" width="38" height="52" rx="5" fill="url(#art-peak-cards-card)" stroke="#35D9F2" stroke-opacity="0.6"/>
<rect x="160" y="96" width="38" height="52" rx="5" fill="url(#art-peak-cards-card)" stroke="#A3E635" stroke-opacity="0.6"/>
<rect x="232" y="96" width="38" height="52" rx="5" fill="url(#art-peak-cards-card)" stroke="#F472B6" stroke-opacity="0.6"/>
<rect x="290" y="80" width="38" height="52" rx="5" fill="url(#art-peak-cards-card)" stroke="#FFD166" stroke-opacity="0.6"/>
<rect x="134" y="122" width="38" height="52" rx="5" fill="url(#art-peak-cards-card)" stroke="#35D9F2"/>
<rect x="196" y="122" width="38" height="52" rx="5" fill="#3a2380" stroke="#8B5CF6"/>
<rect x="258" y="122" width="38" height="52" rx="5" fill="url(#art-peak-cards-card)" stroke="#35D9F2"/>
</g>
<path d="M203 56 l5 -8 l7 6 l7 -6 l5 8 l0 8 l-24 0z" fill="#FFD166"/>
<path d="M215 140 l3.5 7 7.5 1 -5.5 5 1.5 7.5 -7 -3.8 -7 3.8 1.5 -7.5 -5.5 -5 7.5 -1z" fill="#ffffff"/>
<g font-family="system-ui,sans-serif" font-weight="900" fill="#ffffff" font-size="15">
<text x="113" y="91">9</text><text x="165" y="113">J</text><text x="237" y="113">4</text><text x="295" y="97">Q</text><text x="139" y="139">7</text><text x="263" y="139">6</text></g>
<rect x="168" y="178" width="64" height="40" rx="7" fill="url(#art-peak-cards-card)" stroke="#35D9F2" stroke-width="2.5"/>
<text x="176" y="203" font-family="system-ui,sans-serif" font-weight="900" fill="#ffffff" font-size="20">8</text>
<g fill="#FFD166" font-family="system-ui,sans-serif" font-weight="900" font-size="13" text-anchor="middle"><text x="200" y="171">STREAK 6</text></g>
<g fill="#dfe8ff"><circle cx="40" cy="30" r="1.4"/><circle cx="350" cy="24" r="1.2"/><circle cx="80" cy="54" r="1"/><circle cx="330" cy="50" r="1.4"/><circle cx="280" cy="20" r="1"/></g>`
};
