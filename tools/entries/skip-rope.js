'use strict';
// Page data for Rope Rhyme. See tools/new-games.js for the fields.
module.exports = {
    slug: 'skip-rope', title: 'Rope Rhyme', tag: 'Rhythm', tagClass: '', category: 'rhythm', cats: ['rhythm', 'casual', 'arcade'], v: '20261225-b7',
    desc: 'Two friends turn a glowing rope to a playground song: tap to jump it on the beat, spin for points, beat the gold double-unders and the double dutch.',
    meta: 'Rope Rhyme: a jump rope rhythm game. Tap to jump the rope on the beat, hold to spin, double tap for double-unders, jump two ropes in double dutch and win the Championship song. Free in your browser.',
    intro: 'Two friends turn a long rope to a playground song. <strong>Tap</strong> just before it slaps the ground to jump it, and every clean jump sings the next word of the rhyme. Clear the jump goal of each song, from Chalk Lines to the <strong>Championship</strong>.',
    hint: 'Phone: tap anywhere to jump, hold while jumping to spin. Mouse: click to jump, hold to spin. Keys: Space or Up arrow to jump, hold to spin.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Song', init: 1 }],
    howIntro: 'You are in the middle of a long glowing rope. Two friends turn it to the beat, and it slaps the ground once per beat.',
    how: [
      '<strong>Jump:</strong> tap anywhere (or press <kbd>Space</kbd> or <kbd>↑</kbd>) just before the rope hits the ground. The ring at your feet closes on the moment to tap.',
      '<strong>Songs:</strong> each song has a jump goal. Clear it to move on and get a heart back. Eight songs lead to the Championship, then Encore songs go on for score.',
      '<strong>Spin trick:</strong> from song 3, hold while you jump to spin. A spin is worth 30 more points, but the rope has to pass near the top of your jump.',
      '<strong>Double-unders:</strong> a gold rope spins twice under one jump. Tap, then tap again in the air to jump higher.',
      '<strong>Friends:</strong> from song 5, every 8 clean jumps in a row a friend jumps in and multiplies your points. Trip and the last one runs off.',
      '<strong>Double dutch:</strong> two ropes take turns, so the hops get small and quick.',
      '<strong>Hearts:</strong> you have three, and the first trip on the first song is free. Catching the rope costs one; 25 jumps in a row (once a song) or a cleared song gives one back.',
      '<strong>Today\'s run</strong> gives everyone the same songs and gold ropes for the day.'
    ],
    art: `<defs><linearGradient id="art-skip-rope-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#241a4a"/></linearGradient>
<radialGradient id="art-skip-rope-spot" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.45"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<filter id="art-skip-rope-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>
<rect width="400" height="225" fill="url(#art-skip-rope-sky)"/>
<circle cx="330" cy="44" r="18" fill="#e8ecff"/><circle cx="337" cy="39" r="16" fill="#0d1022"/>
<g fill="#121530"><rect x="0" y="120" width="42" height="80"/><rect x="46" y="96" width="36" height="104"/><rect x="300" y="104" width="44" height="96"/><rect x="348" y="122" width="52" height="78"/></g>
<g fill="#FFD166" opacity="0.7"><rect x="10" y="132" width="4" height="5"/><rect x="24" y="148" width="4" height="5"/><rect x="56" y="108" width="4" height="5"/><rect x="66" y="128" width="4" height="5"/><rect x="312" y="118" width="4" height="5"/><rect x="326" y="140" width="4" height="5"/><rect x="362" y="134" width="4" height="5"/></g>
<rect x="0" y="196" width="400" height="29" fill="#141730"/><path d="M0 196h400" stroke="#8B5CF6" stroke-width="2" stroke-opacity="0.6"/>
<ellipse cx="200" cy="198" rx="120" ry="18" fill="url(#art-skip-rope-spot)"/>
<path d="M78 150 Q200 -10 322 150" fill="none" stroke="#F472B6" stroke-width="4" stroke-opacity="0.45"/>
<path d="M78 150 Q200 214 322 150" fill="none" stroke="#35D9F2" stroke-width="3" stroke-opacity="0.18"/><path d="M78 150 Q200 230 322 150" fill="none" stroke="#35D9F2" stroke-width="3" stroke-opacity="0.3"/>
<path d="M78 150 Q200 246 322 150" fill="none" stroke="#35D9F2" stroke-width="12" stroke-opacity="0.35" filter="url(#art-skip-rope-glow)"/>
<path d="M78 150 Q200 246 322 150" fill="none" stroke="#35D9F2" stroke-width="4"/>
<g fill="#EAF6FF"><circle cx="176" cy="192" r="2"/><circle cx="226" cy="190" r="2.4"/><circle cx="168" cy="184" r="1.4"/><circle cx="236" cy="183" r="1.6"/><circle cx="200" cy="188" r="1.8"/></g>
<g><rect x="56" y="140" width="22" height="34" rx="8" fill="#8B5CF6"/><circle cx="66" cy="128" r="11" fill="#8d5524"/><path d="M55 125a11 11 0 0 1 22 0z" fill="#35D9F2"/><path d="M60 174v22M72 174v22" stroke="#2a2f55" stroke-width="6" stroke-linecap="round"/></g>
<g><rect x="322" y="140" width="22" height="34" rx="8" fill="#F472B6"/><circle cx="334" cy="128" r="11" fill="#e0ac69"/><path d="M323 124a11 11 0 0 1 22 0z" fill="#3a2416"/><path d="M328 174v22M340 174v22" stroke="#2a2f55" stroke-width="6" stroke-linecap="round"/></g>
<g><path d="M192 140l-14 -22M208 140l14 -22" stroke="#35D9F2" stroke-width="6" stroke-linecap="round"/><rect x="188" y="114" width="24" height="34" rx="9" fill="#35D9F2"/><circle cx="200" cy="100" r="12" fill="#f1c27d"/><path d="M188 97a12 12 0 0 1 24 0z" fill="#2a1530"/><ellipse cx="186" cy="96" rx="5" ry="9" fill="#2a1530"/>
<path d="M194 148l-8 12 6 8M206 148l8 12 -6 8" fill="none" stroke="#2a2f55" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="196" cy="104" r="1.6" fill="#141020"/><circle cx="204" cy="104" r="1.6" fill="#141020"/></g>
<g fill="#FFD166"><circle cx="150" cy="70" r="3"/><circle cx="252" cy="64" r="3"/></g>
<text x="200" y="44" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="22" fill="#FFD166">12</text>
<g font-family="system-ui, sans-serif" font-weight="800" font-size="12" fill="#EAF6FF" opacity="0.85"><text x="120" y="218">jump</text><text x="160" y="218" fill="#35D9F2">up</text><text x="184" y="218">high</text><text x="218" y="218" opacity="0.5">and touch</text></g>`
  };
