'use strict';
// Page data for Hex Claim. See tools/new-games.js for the fields.
module.exports = {
    slug: 'hex-claim', title: 'Hex Claim', tag: 'Strategy', tagClass: '', category: 'strategy', v: '20261212-b2',
    desc: 'Claim hexes one at a time, outnumber rival hexes to flip them, and out-score ever smarter rivals on bigger boards.',
    meta: 'Hex Claim: a quick turn-based territory game on a hex board. Claim hexes next to your land, outnumber rival hexes to flip them, grab the gold and beat ever smarter computer rivals. Free in your browser.',
    intro: 'Take turns with a computer rival. Each turn, <strong>claim one empty hex that touches your land</strong>. Touch a rival hex on <strong>3 sides</strong>, more than its own colour does, and it <strong>flips</strong> to you. Have the most points when the board fills to win it.',
    hint: 'Phone or mouse: tap a glowing hex to claim it. Keys: arrows or WASD move the cursor, Space claims.',
    modes: true,
    stats: [{ id: 'board', label: 'Board', init: 1 }, { id: 'won', label: 'Won', init: 0 }],
    howIntro: 'You are cyan, the rival is pink. You both start with one hex on opposite sides of the board, and you take turns claiming empty hexes until none are left.',
    how: [
      '<strong>Claim:</strong> tap any empty hex that touches one of your hexes. The glowing dashed outlines show where you can go.',
      '<strong>Flip:</strong> a rival hex flips to your colour when at least 3 of its sides are yours and you outnumber the hexes of its own colour around it. A hex with only 2 open sides (in a corner or between walls) flips when you hold both. Flips can set off more flips in a cascade, and the rival can do the same to you.',
      '<strong>Points:</strong> most hexes are worth 1. Gold hexes show a 2 or a 3. Dark crystal hexes are walls that nobody can claim.',
      '<strong>Win a board</strong> by holding more points than the rival when the board is full (a tie counts as yours). You bank your points plus a bonus and move on to a bigger board.',
      '<strong>Rivals:</strong> Grabby takes the best hex in sight, Planner looks one move ahead, Schemer looks two moves ahead, Mastermind also fights for room to move, and Oracle looks three moves ahead. Lose a board and the run ends.',
      '<strong>Boxed in:</strong> if you have no empty hex next to your land, you skip your turn. Cutting the rival off from open space is a strong plan.',
      '<strong>Fair boards:</strong> every board is the same when turned upside down, with your start, walls and gold mirrored for the rival, and you always move first.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the cursor, <kbd>Space</kbd> or <kbd>Enter</kbd> claims.',
      '<strong>Today\'s run</strong> gives everyone the same boards for the day.'
    ],
    art: `<defs><radialGradient id="art-hex-claim-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#1b1640"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-hex-claim-you" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16a3c4"/><stop offset="1" stop-color="#0b3a4a"/></linearGradient>
<linearGradient id="art-hex-claim-riv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c2408a"/><stop offset="1" stop-color="#4a1838"/></linearGradient>
<linearGradient id="art-hex-claim-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2250"/><stop offset="1" stop-color="#120f26"/></linearGradient>
<filter id="art-hex-claim-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<symbol id="art-hex-claim-h" viewBox="-30 -30 60 60"><path d="M0 -26 L22.5 -13 L22.5 13 L0 26 L-22.5 13 L-22.5 -13Z"/></symbol></defs>
<rect width="400" height="225" fill="url(#art-hex-claim-bg)"/>
<g fill="#121830" stroke="#4D8DFF" stroke-opacity="0.35" stroke-width="1.5">
<use href="#art-hex-claim-h" x="45" y="-4" width="58" height="58"/><use href="#art-hex-claim-h" x="90" y="-4" width="58" height="58"/><use href="#art-hex-claim-h" x="270" y="-4" width="58" height="58"/><use href="#art-hex-claim-h" x="315" y="-4" width="58" height="58"/>
<use href="#art-hex-claim-h" x="22.5" y="35" width="58" height="58"/><use href="#art-hex-claim-h" x="337.5" y="35" width="58" height="58"/>
<use href="#art-hex-claim-h" x="0" y="74" width="58" height="58"/><use href="#art-hex-claim-h" x="45" y="74" width="58" height="58"/><use href="#art-hex-claim-h" x="315" y="113" width="58" height="58"/><use href="#art-hex-claim-h" x="360" y="74" width="58" height="58"/>
<use href="#art-hex-claim-h" x="22.5" y="113" width="58" height="58"/><use href="#art-hex-claim-h" x="337.5" y="152" width="58" height="58"/>
<use href="#art-hex-claim-h" x="0" y="152" width="58" height="58"/><use href="#art-hex-claim-h" x="45" y="191" width="58" height="58"/><use href="#art-hex-claim-h" x="90" y="191" width="58" height="58"/><use href="#art-hex-claim-h" x="270" y="191" width="58" height="58"/><use href="#art-hex-claim-h" x="315" y="191" width="58" height="58"/>
</g>
<g fill="url(#art-hex-claim-wall)" stroke="#8B5CF6" stroke-opacity="0.6" stroke-width="1.5"><use href="#art-hex-claim-h" x="135" y="-4" width="58" height="58"/><use href="#art-hex-claim-h" x="225" y="191" width="58" height="58"/></g>
<circle cx="140" cy="130" r="70" fill="#35D9F2" fill-opacity="0.16" filter="url(#art-hex-claim-glow)"/>
<circle cx="262" cy="95" r="62" fill="#F472B6" fill-opacity="0.16" filter="url(#art-hex-claim-glow)"/>
<g fill="url(#art-hex-claim-you)" stroke="#35D9F2" stroke-width="2.2">
<use href="#art-hex-claim-h" x="67.5" y="113" width="58" height="58"/><use href="#art-hex-claim-h" x="90" y="74" width="58" height="58"/><use href="#art-hex-claim-h" x="112.5" y="113" width="58" height="58"/><use href="#art-hex-claim-h" x="90" y="152" width="58" height="58"/><use href="#art-hex-claim-h" x="135" y="152" width="58" height="58"/><use href="#art-hex-claim-h" x="157.5" y="113" width="58" height="58"/><use href="#art-hex-claim-h" x="135" y="74" width="58" height="58"/><use href="#art-hex-claim-h" x="135" y="191" width="58" height="58"/><use href="#art-hex-claim-h" x="180" y="191" width="58" height="58"/>
</g>
<g fill="url(#art-hex-claim-riv)" stroke="#F472B6" stroke-width="2.2">
<use href="#art-hex-claim-h" x="180" y="-4" width="58" height="58"/><use href="#art-hex-claim-h" x="225" y="-4" width="58" height="58"/><use href="#art-hex-claim-h" x="202.5" y="35" width="58" height="58"/><use href="#art-hex-claim-h" x="247.5" y="35" width="58" height="58"/><use href="#art-hex-claim-h" x="292.5" y="35" width="58" height="58"/><use href="#art-hex-claim-h" x="270" y="74" width="58" height="58"/><use href="#art-hex-claim-h" x="225" y="74" width="58" height="58"/><use href="#art-hex-claim-h" x="247.5" y="113" width="58" height="58"/><use href="#art-hex-claim-h" x="292.5" y="113" width="58" height="58"/><use href="#art-hex-claim-h" x="225" y="152" width="58" height="58"/><use href="#art-hex-claim-h" x="270" y="152" width="58" height="58"/>
</g>
<g fill="#121830" stroke="#4D8DFF" stroke-opacity="0.35" stroke-width="1.5"><use href="#art-hex-claim-h" x="112.5" y="35" width="58" height="58"/><use href="#art-hex-claim-h" x="157.5" y="35" width="58" height="58"/></g>
<g fill="#FFD166" stroke="none" font-family="system-ui, sans-serif" font-weight="900" text-anchor="middle"><circle cx="186.5" cy="64" r="18" fill-opacity="0.22" filter="url(#art-hex-claim-glow)"/><text x="186.5" y="72" font-size="22">3</text><text x="141.5" y="70" font-size="18">2</text></g>
<path d="M186.5 47 L201.2 55.5 L201.2 72.5 L186.5 81 L171.8 72.5 L171.8 55.5Z" fill="none" stroke="#FFD166" stroke-opacity="0.8" stroke-width="2"/>
<g transform="translate(205 138)"><circle r="40" fill="#ffffff" fill-opacity="0.14" filter="url(#art-hex-claim-glow)"/>
<path d="M0 -24 L20.8 -12 L20.8 12 L0 24 L-20.8 12 L-20.8 -12Z" fill="#9ff3ff" fill-opacity="0.35" stroke="#ffffff" stroke-width="3"/>
<path d="M-6 -36 a40 40 0 0 1 34 18" fill="none" stroke="#35D9F2" stroke-width="3" stroke-linecap="round"/><path d="M28 -18 l1 -9 -8 4z" fill="#35D9F2"/>
<path d="M6 36 a40 40 0 0 1 -34 -18" fill="none" stroke="#35D9F2" stroke-width="3" stroke-linecap="round"/><path d="M-28 18 l-1 9 8 -4z" fill="#35D9F2"/></g>
<g fill="#A3E635"><circle cx="248" cy="104" r="2.5"/><circle cx="232" cy="176" r="2"/><circle cx="182" cy="150" r="2.5"/><circle cx="215" cy="98" r="1.8"/></g>
<text x="205" y="146" font-family="system-ui, sans-serif" font-weight="900" font-size="15" fill="#ffffff" text-anchor="middle">FLIP</text>`
  };
