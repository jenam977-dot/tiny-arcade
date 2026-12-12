'use strict';
// Page data for Rail Rush. See tools/new-games.js for the fields.
module.exports = {
    slug: 'rail-switch', title: 'Rail Rush', tag: 'Strategy', tagClass: '', category: 'puzzle', v: '20261212-1',
    desc: 'Flip the switches to send every coloured train racing out of the tunnel to the station of its colour.',
    meta: 'Rail Rush: a fast train routing game. Tap switches to send coloured trains to matching stations, dodge collisions at crossings and chase combos as the trains speed up. Free in your browser.',
    intro: 'Trains roll out of the tunnel. <strong>Tap a switch</strong> to flip its arrow and send each train to the station of <strong>its colour</strong>. A wrong station or a crash costs a life.',
    hint: 'Phone or mouse: tap a switch to flip it. Keys: 1 to 5 flip a switch, or Tab to pick one and Space to flip.',
    modes: true,
    stats: [{ id: 'lives', label: 'Lives', init: 3 }, { id: 'delivered', label: 'Delivered', init: 0 }],
    howIntro: 'You run a busy rail junction. Every train has a colour, and every station has a colour. Get them together.',
    how: [
      '<strong>Switches:</strong> each round button sits on a junction. Its arrow, and the bright rails, show where a train will go. Tap it to flip.',
      '<strong>Watch the tunnel:</strong> the signal light beside it shows the colour of the next train before it comes out.',
      '<strong>Keyboard:</strong> press <kbd>1</kbd> to <kbd>5</kbd> to flip a switch, or <kbd>Tab</kbd> and the arrow keys to pick one and <kbd>Space</kbd> to flip it.',
      '<strong>Lives:</strong> a train at the wrong station costs a life, and so does a crash. You have three. Finish a level with no mistakes to win one back.',
      '<strong>Combo:</strong> every five correct trains in a row raises your multiplier, up to x5.',
      '<strong>Express trains</strong> are silver and fast, and score double. <strong>Crossings</strong> (the orange diamonds) are where two tracks meet, so keep trains from reaching one at the same time.',
      '<strong>Fair play:</strong> a train only leaves the tunnel when there is time to set every switch for it, so a perfect player never loses.',
      '<strong>Today\'s run</strong> gives everyone the same tracks and trains for the day.'
    ],
    art: `<defs><radialGradient id="art-rs-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#14204f"/><stop offset="1" stop-color="#04060e"/></radialGradient>
<filter id="art-rs-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>
<rect width="400" height="225" fill="url(#art-rs-bg)"/>
<g stroke="#5a78ff" stroke-opacity="0.08"><path d="M0 32h400M0 64h400M0 96h400M0 128h400M0 160h400M0 192h400M64 0v225M128 0v225M192 0v225M256 0v225M320 0v225"/></g>
<g fill="none" stroke-linecap="round">
<path d="M200 36 C200 60 200 64 200 78 C230 96 290 100 300 130 C304 150 300 170 300 188" stroke="#161e42" stroke-width="16"/>
<path d="M200 78 C170 96 110 100 100 130 C96 150 100 170 100 188" stroke="#161e42" stroke-width="16"/>
<path d="M300 130 C330 150 340 170 345 188" stroke="#161e42" stroke-width="12"/>
<path d="M200 36 C200 60 200 64 200 78 C230 96 290 100 300 130 C304 150 300 170 300 188" stroke="#7dc8ff" stroke-opacity="0.25" stroke-width="10"/>
<path d="M200 36 C200 60 200 64 200 78 C230 96 290 100 300 130 C304 150 300 170 300 188" stroke="#d9e8ff" stroke-width="2.4" stroke-dasharray="1 0"/>
<path d="M200 78 C170 96 110 100 100 130 C96 150 100 170 100 188" stroke="#6a78b8" stroke-opacity="0.6" stroke-width="2"/>
<path d="M300 130 C330 150 340 170 345 188" stroke="#6a78b8" stroke-opacity="0.6" stroke-width="2"/>
</g>
<path d="M172 44 v-14 a28 28 0 0 1 56 0 v14 h-14 v-12 a14 14 0 0 0 -28 0 v12z" fill="#0b1130" stroke="#7df9ff" stroke-opacity="0.7" stroke-width="2"/>
<circle cx="248" cy="18" r="10" fill="#3fa9ff" filter="url(#art-rs-glow)"/><circle cx="248" cy="18" r="5" fill="#3fa9ff"/>
<g transform="translate(262 112) rotate(38)"><rect x="-13" y="-7" width="26" height="14" rx="4" fill="#ff4f7b"/><rect x="-36" y="-6" width="19" height="12" rx="3" fill="#5a2442" stroke="#ff4f7b" stroke-width="1.5"/><rect x="-59" y="-6" width="19" height="12" rx="3" fill="#5a2442" stroke="#ff4f7b" stroke-width="1.5"/><circle cx="12" cy="0" r="2.2" fill="#fffbe6"/></g>
<circle cx="250" cy="84" r="7" fill="#c6d0f2" fill-opacity="0.22"/><circle cx="242" cy="72" r="10" fill="#c6d0f2" fill-opacity="0.14"/><circle cx="232" cy="58" r="13" fill="#c6d0f2" fill-opacity="0.08"/>
<g transform="translate(118 112) rotate(140)"><rect x="-13" y="-7" width="26" height="14" rx="4" fill="#3ddc97"/><rect x="-36" y="-6" width="19" height="12" rx="3" fill="#1c4a44" stroke="#3ddc97" stroke-width="1.5"/><circle cx="12" cy="0" r="2.2" fill="#fffbe6"/></g>
<circle cx="200" cy="78" r="17" fill="#080c20" stroke="#7df9ff" stroke-width="2.5"/>
<path d="M190 72 l14 9 -1 -6 6 -1z M192 74 l12 8" fill="#fff" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
<circle cx="300" cy="130" r="15" fill="#080c20" stroke="#7df9ff" stroke-width="2.5"/>
<path d="M294 124 l9 13" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M299 140 l6 -1 -1 -7z" fill="#fff"/>
<g><rect x="72" y="188" width="56" height="30" rx="6" fill="#0a0f28" stroke="#3ddc97" stroke-width="2.5"/><rect x="69" y="184" width="62" height="8" rx="4" fill="#3ddc97"/><circle cx="100" cy="205" r="6" fill="#3ddc97"/>
<rect x="272" y="188" width="56" height="30" rx="6" fill="#3a1830" stroke="#ff4f7b" stroke-width="2.5"/><rect x="269" y="184" width="62" height="8" rx="4" fill="#fff"/><circle cx="300" cy="203" r="30" fill="#ff4f7b" fill-opacity="0.18" filter="url(#art-rs-glow)"/><path d="M300 197 l7 12 h-14z" fill="#ff4f7b"/>
<rect x="334" y="188" width="44" height="30" rx="6" fill="#0a0f28" stroke="#ffd166" stroke-width="2.5"/><rect x="331" y="184" width="50" height="8" rx="4" fill="#ffd166"/><rect x="350" y="198" width="12" height="12" fill="#ffd166"/></g>`
  };
