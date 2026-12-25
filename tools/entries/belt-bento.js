'use strict';
// Page data for Bento Belt. See tools/new-games.js for the fields.
module.exports = {
    slug: 'belt-bento', title: 'Bento Belt', tag: 'Casual', tagClass: '', category: 'casual', v: '20261225-b8',
    desc: 'Grab plates off a looping sushi-bar belt, fill your bento box and serve hungry guests before they give up.',
    meta: 'Bento Belt: a conveyor belt restaurant game. Tap plates into your bento box, serve each guest what they ordered, pack two or three of the same food for big bento points and survive seven evenings up to the Grand Opening. Free in your browser.',
    intro: 'Plates ride the belt around the chef. Guests show what they want in a bubble. <strong>Tap a plate</strong> to put it in your box, then <strong>tap the box</strong> to serve it. Pack 2 or 3 of the same food for a bento worth far more, but every guest keeps waiting while you do.',
    hint: 'Phone or mouse: tap a plate to put it in your box, tap the box to serve, or drag a plate onto a guest. Keys: 1 to 6 grab that food, Space serves the box, X empties it.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Evening', init: '1 / 7' }],
    howIntro: 'You run a little conveyor-belt restaurant. Each evening has a goal of happy guests; a guest who waits too long leaves hungry and costs one of your three hearts.',
    how: [
      '<strong>Serve:</strong> tap a plate on the belt to put it in your bento box, then tap the box. It goes to the guest who wants it. You can also tap a guest to send the box to them, or drag a plate straight onto a guest.',
      '<strong>Bentos:</strong> two of the same food in one box score 4 times as much, three score 9 times as much. Holding plates for a bento is the gamble: everyone else keeps waiting.',
      '<strong>Patience:</strong> the bar under each bubble runs down from green to red. Serve a guest while it is still green for a Quick tip. Happy guests in a row raise your streak, up to x3 points.',
      '<strong>New each evening:</strong> bentos, a faster belt, picky guests who want two different foods, a second belt running the other way, and plates that spoil (the ring on each plate shows how fresh it is, even in your box).',
      '<strong>Grand Opening:</strong> on evening 7 make 18 guests happy, then the Critic arrives and wants one full box exactly as shown. Win, then Encore evenings keep getting busier.',
      '<strong>Empty:</strong> the round button left of the box puts the plates back on the belt.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>6</kbd> grab the next plate of that food, <kbd>Space</kbd> serves the box, <kbd>X</kbd> empties it.',
      '<strong>Today\'s run</strong> gives everyone the same guests and plates for the day.'
    ],
    art: `<defs><linearGradient id="art-belt-bento-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1240"/><stop offset="0.45" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-belt-bento-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-belt-bento-bg)"/>
<g fill="#F472B6"><ellipse cx="60" cy="26" rx="8" ry="10" fill-opacity="0.8"/><ellipse cx="200" cy="22" rx="8" ry="10" fill="#FFD166" fill-opacity="0.8"/><ellipse cx="340" cy="26" rx="8" ry="10" fill="#35D9F2" fill-opacity="0.8"/></g>
<circle cx="130" cy="62" r="15" fill="#f3c9a8"/><path d="M115 60a15 15 0 0 1 30 0z" fill="#8B5CF6"/><rect x="113" y="76" width="34" height="22" rx="10" fill="#35D9F2"/>
<circle cx="270" cy="62" r="15" fill="#b9805a"/><path d="M255 58a15 15 0 0 1 30 0z" fill="#1b1b2a"/><circle cx="270" cy="43" r="6" fill="#1b1b2a"/><rect x="253" y="76" width="34" height="22" rx="10" fill="#F472B6"/>
<path d="M124 63a6 4 0 0 0 12 0M264 63a6 4 0 0 0 12 0" stroke="#1b1b2a" stroke-width="2" fill="none"/>
<rect x="0" y="94" width="400" height="10" fill="#3a2a5a"/><rect x="0" y="94" width="400" height="2" fill="#F472B6"/>
<rect x="22" y="112" width="356" height="96" rx="44" fill="none" stroke="#1d2340" stroke-width="40"/>
<rect x="2" y="92" width="396" height="136" rx="64" fill="none" stroke="#35D9F2" stroke-width="2"/>
<rect x="42" y="132" width="316" height="56" rx="24" fill="none" stroke="#35D9F2" stroke-width="2"/>
<g><circle cx="80" cy="112" r="17" fill="#dfe4f6" stroke="#F472B6" stroke-width="4"/><circle cx="80" cy="112" r="9" fill="#18231f"/><circle cx="80" cy="112" r="6.5" fill="#f6f2ea"/><circle cx="80" cy="112" r="3.4" fill="#ff6f9f"/></g>
<g><circle cx="160" cy="112" r="17" fill="#dfe4f6" stroke="#35D9F2" stroke-width="4"/><path d="M160 103l9 15h-18z" fill="#f7f5ef" stroke="#f7f5ef" stroke-width="4" stroke-linejoin="round"/><rect x="155.5" y="111" width="9" height="7" fill="#17212b"/></g>
<g><circle cx="240" cy="112" r="17" fill="#dfe4f6" stroke="#FFD166" stroke-width="4"/><path d="M233 116a8 8 0 0 1 14 -6" stroke="#ffc95a" stroke-width="6" fill="none" stroke-linecap="round"/></g>
<g><circle cx="320" cy="112" r="17" fill="#dfe4f6" stroke="#F472B6" stroke-width="4"/><circle cx="320" cy="112" r="9" fill="#18231f"/><circle cx="320" cy="112" r="6.5" fill="#f6f2ea"/><circle cx="320" cy="112" r="3.4" fill="#ff6f9f"/></g>
<g><circle cx="358" cy="170" r="17" fill="#dfe4f6" stroke="#A3E635" stroke-width="4"/><rect x="348" y="166" width="20" height="9" rx="4.5" fill="#6fb83a" transform="rotate(-25 358 170)"/></g>
<g><circle cx="42" cy="170" r="17" fill="#dfe4f6" stroke="#8B5CF6" stroke-width="4"/><ellipse cx="42" cy="171" rx="9" ry="7" fill="#efe4ff"/></g>
<circle cx="200" cy="160" r="70" fill="url(#art-belt-bento-glow)"/>
<rect x="132" y="150" width="136" height="58" rx="12" fill="#2a1430" stroke="#FFD166" stroke-width="3"/>
<rect x="140" y="157" width="38" height="44" rx="7" fill="#170a1c"/><rect x="181" y="157" width="38" height="44" rx="7" fill="#170a1c"/><rect x="222" y="157" width="38" height="44" rx="7" fill="#170a1c"/>
<g><circle cx="159" cy="179" r="14" fill="#dfe4f6" stroke="#F472B6" stroke-width="3.5"/><circle cx="159" cy="179" r="7.5" fill="#18231f"/><circle cx="159" cy="179" r="5.5" fill="#f6f2ea"/><circle cx="159" cy="179" r="3" fill="#ff6f9f"/></g>
<g><circle cx="200" cy="179" r="14" fill="#dfe4f6" stroke="#F472B6" stroke-width="3.5"/><circle cx="200" cy="179" r="7.5" fill="#18231f"/><circle cx="200" cy="179" r="5.5" fill="#f6f2ea"/><circle cx="200" cy="179" r="3" fill="#ff6f9f"/></g>
<text x="300" y="186" font-family="system-ui, sans-serif" font-weight="800" font-size="22" fill="#FFD166">x4</text>`
  };
