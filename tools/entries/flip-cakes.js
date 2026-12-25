'use strict';
// Page data for Griddle Glow. See tools/new-games.js for the fields.
module.exports = {
    slug: 'flip-cakes', title: 'Griddle Glow', tag: 'Casual', tagClass: '', category: 'casual', v: '20261225-b7',
    desc: 'Pour, flip and serve pancakes at a neon night café. Tap in the gold, push for perfect golden, and never let one burn.',
    meta: 'Griddle Glow: a pancake rush game. Pour batter, flip each pancake at the golden moment and serve stacks to a growing crowd through a seven day café week and a Festival Day. Free in your browser.',
    intro: 'Tap an empty spot to <strong>pour</strong>. When the ring reaches the <strong>gold</strong>, tap to flip, then tap in the gold again to serve. Each pancake flies to the order that needs it. A burnt or raw pancake, or a customer who walks out, costs one of 3 stars.',
    hint: 'Phone or mouse: tap a griddle spot to pour, flip and serve, and tap a batter below to switch. Keys: 1 to 6 for the spots (or arrows and Space), Z X C for the batter.',
    modes: true,
    stats: [{ id: 'day', label: 'Day', init: 1 }, { id: 'stars', label: 'Stars', init: '★★★' }],
    howIntro: 'You run the griddle at a little café that stays open late. Orders come in on tickets, and every pancake you cook flies to the customer who needs it most. Get through the week, Monday to the Festival Day.',
    how: [
      '<strong>Pour, flip, serve:</strong> tap an empty spot to pour batter. A ring fills as the bottom browns and bubbles rise. Tap while the ring is in the <strong>gold</strong> to flip, then tap in the gold again to serve.',
      '<strong>Perfect golden:</strong> the bright band at the end of the gold scores triple and builds a streak (up to ×3). It sits right before the red, so waiting for it is a gamble.',
      '<strong>Stars:</strong> tapping before the gold makes a raw pancake, letting the ring run out burns it, and a customer whose bar empties walks out. Each costs a star. Finish a day to get one back.',
      '<strong>Orders:</strong> each ticket shows the stack a customer wants. Serve fast for a bigger tip. Rush customers (pink ticket, bolt) wait less but tip double.',
      '<strong>Warmer:</strong> a pancake nobody ordered yet goes to the warmer (2 places) and is served to the next order that needs it. It goes cold after a while.',
      '<strong>The week:</strong> blueberries arrive on Wednesday, a second griddle on Thursday, rush customers on Friday and giant pancakes (two spots wide) on Saturday. Serve 12 orders on Festival Day to win, then keep cooking in Encore days.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>6</kbd> act on a spot, or move with the arrows and press <kbd>Space</kbd>. <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd> pick plain, blueberry or giant batter.',
      '<strong>Today\'s run</strong> gives everyone the same customers and orders for the day.'
    ],
    art: `<defs><radialGradient id="art-flip-cakes-bg" cx="0.5" cy="0.7" r="0.8"><stop offset="0" stop-color="#3a1f2c"/><stop offset="0.55" stop-color="#141a33"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-flip-cakes-heat" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ff8a3c" stop-opacity="0.55"/><stop offset="1" stop-color="#ff8a3c" stop-opacity="0"/></radialGradient>
<radialGradient id="art-flip-cakes-gold" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="#fff0b8"/><stop offset="0.6" stop-color="#ffd166"/><stop offset="1" stop-color="#e0962e"/></radialGradient>
<radialGradient id="art-flip-cakes-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe08a" stop-opacity="0.8"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-flip-cakes-bg)"/>
<path d="M0 22 Q100 40 200 24 T400 24" fill="none" stroke="#c8c8ff" stroke-opacity="0.3" stroke-width="1.5"/>
<g><circle cx="30" cy="30" r="4" fill="#FFD166"/><circle cx="80" cy="34" r="4" fill="#F472B6"/><circle cx="130" cy="32" r="4" fill="#35D9F2"/><circle cx="180" cy="26" r="4" fill="#A3E635"/><circle cx="230" cy="25" r="4" fill="#8B5CF6"/><circle cx="280" cy="30" r="4" fill="#FFD166"/><circle cx="330" cy="33" r="4" fill="#F472B6"/><circle cx="375" cy="28" r="4" fill="#35D9F2"/></g>
<rect x="12" y="150" width="376" height="70" rx="16" fill="#1a1f30" stroke="#35D9F2" stroke-opacity="0.6" stroke-width="2"/>
<ellipse cx="90" cy="182" rx="70" ry="30" fill="url(#art-flip-cakes-heat)"/><ellipse cx="310" cy="182" rx="70" ry="30" fill="url(#art-flip-cakes-heat)"/>
<ellipse cx="90" cy="184" rx="46" ry="19" fill="#9a5a22"/><ellipse cx="90" cy="180" rx="46" ry="19" fill="#f6e8c4" stroke="#e8c27a" stroke-width="3"/>
<g fill="#c4935a" fill-opacity="0.6"><circle cx="76" cy="176" r="3"/><circle cx="98" cy="184" r="2.5"/><circle cx="104" cy="174" r="2"/><circle cx="84" cy="186" r="2"/></g>
<ellipse cx="90" cy="182" rx="58" ry="28" fill="none" stroke="#0a0c16" stroke-width="8"/>
<ellipse cx="90" cy="182" rx="58" ry="28" fill="none" stroke="#a0afdc" stroke-opacity="0.45" stroke-width="5" stroke-dasharray="150 140"/>
<ellipse cx="90" cy="182" rx="58" ry="28" fill="none" stroke="#e8962a" stroke-width="5" stroke-dasharray="0 150 60 80"/>
<ellipse cx="90" cy="182" rx="58" ry="28" fill="none" stroke="#fff3b8" stroke-width="7" stroke-dasharray="0 210 40 40"/>
<ellipse cx="90" cy="182" rx="58" ry="28" fill="none" stroke="#ff5a6a" stroke-width="5" stroke-dasharray="0 250 36 4"/>
<circle cx="148" cy="182" r="5" fill="#ffffff"/>
<ellipse cx="310" cy="182" rx="58" ry="28" fill="none" stroke="#0a0c16" stroke-width="8"/>
<ellipse cx="310" cy="182" rx="58" ry="28" fill="none" stroke="#fff3b8" stroke-width="6" stroke-opacity="0.9" stroke-dasharray="200 90"/>
<ellipse cx="310" cy="184" rx="46" ry="19" fill="#9a5a22"/><ellipse cx="310" cy="180" rx="46" ry="19" fill="#f2b240" stroke="#ffd66e" stroke-width="3"/>
<g fill="#4b3bc8"><circle cx="294" cy="178" r="4"/><circle cx="318" cy="174" r="4"/><circle cx="326" cy="186" r="4"/><circle cx="304" cy="188" r="4"/></g>
<ellipse cx="200" cy="96" rx="80" ry="60" fill="url(#art-flip-cakes-glow)"/>
<g transform="rotate(-18 200 92)"><ellipse cx="200" cy="98" rx="52" ry="14" fill="#a8622a"/><ellipse cx="200" cy="92" rx="52" ry="14" fill="url(#art-flip-cakes-gold)"/></g>
<path d="M150 140 Q170 112 182 104" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2.5" stroke-dasharray="5 5"/>
<path d="M250 140 Q230 112 218 104" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2.5" stroke-dasharray="5 5"/>
<g fill="#FFE6A0"><circle cx="150" cy="70" r="2.5"/><circle cx="262" cy="62" r="2.5"/><circle cx="240" cy="44" r="2"/><circle cx="160" cy="50" r="2"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="200" y="138" font-size="15" fill="#FFD166" letter-spacing="3">PERFECT</text></g>
<g transform="translate(352 74)"><circle r="20" fill="#F472B6"/><path d="M-14 -10 L-8 -28 L-2 -14 Z M14 -10 L8 -28 L2 -14 Z" fill="#F472B6"/><circle cx="-7" cy="-2" r="3" fill="#10121e"/><circle cx="7" cy="-2" r="3" fill="#10121e"/><path d="M-5 7 Q0 12 5 7" fill="none" stroke="#10121e" stroke-width="2"/></g>
<g transform="translate(48 76)"><circle r="18" fill="#35D9F2"/><circle cx="-14" cy="-12" r="6" fill="#35D9F2"/><circle cx="14" cy="-12" r="6" fill="#35D9F2"/><circle cx="-6" cy="-2" r="2.6" fill="#10121e"/><circle cx="6" cy="-2" r="2.6" fill="#10121e"/><path d="M-5 6 Q0 10 5 6" fill="none" stroke="#10121e" stroke-width="2"/></g>`
  };
