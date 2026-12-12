'use strict';
// Page data for Cave Glider. See tools/new-games.js for the fields.
module.exports = {
    slug: 'cave-glider', title: 'Cave Glider', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261212-1',
    desc: 'Hold to rise and let go to fall through an endless glowing cave, skimming the walls for combo points.',
    meta: 'Cave Glider: a one-touch flying game. Hold to rise, release to fall, and glide through an endless glowing cave that narrows and speeds up. Skim the walls for close-call combos, collect gem lines and beat your best distance. Free in your browser.',
    intro: 'Hold to rise, let go to fall. Your glider has momentum, so plan your swoops. Fly <strong>close</strong> to the walls without touching them to build a combo.',
    hint: 'Phone: hold anywhere on the cave. Mouse: hold the button. Keys: hold Space or Up.',
    modes: true,
    stats: [{ id: 'dist', label: 'Distance', init: '0 m' }],
    howIntro: 'You pilot a tiny glider through a cave that never ends. It gets narrower and faster the deeper you go, and one touch of the rock ends the flight.',
    how: [
      '<strong>Fly:</strong> hold to climb, let go to drop. The glider speeds up and slows down smoothly, so start turning a little early.',
      '<strong>Phone:</strong> touch and hold anywhere on the cave. <strong>Mouse:</strong> hold the button. <strong>Keyboard:</strong> hold <kbd>Space</kbd>, <kbd>Up</kbd> or <kbd>W</kbd>.',
      '<strong>Close calls:</strong> skim a wall, a spike or a crystal gate without touching it. Sparks fly, you score a bonus and your combo multiplier rises up to x10.',
      '<strong>Keep it going:</strong> the combo fades if you play it safe for too long, so keep finding the next close call.',
      '<strong>Gems:</strong> gem lines run along the risky edges. Collect a whole line for a perfect line bonus.',
      '<strong>Depth:</strong> every 500 m the cave changes colour and you earn a bonus. Spikes appear early on, moving crystal gates come later.',
      '<strong>Fair caves:</strong> every cave is built around a line that a real glider can fly, so there is always a way through.',
      '<strong>Today\'s run</strong> gives everyone the same cave for the day.'
    ],
    art: `<defs>
<linearGradient id="art-cg-bg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#05091a"/><stop offset="0.6" stop-color="#10224c"/><stop offset="1" stop-color="#05091a"/></linearGradient>
<linearGradient id="art-cg-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03060f"/><stop offset="1" stop-color="#0e1e44"/></linearGradient>
<linearGradient id="art-cg-rock2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#03060f"/><stop offset="1" stop-color="#0e1e44"/></linearGradient>
<radialGradient id="art-cg-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#5ef2ff" stop-opacity="0.75"/><stop offset="1" stop-color="#5ef2ff" stop-opacity="0"/></radialGradient>
<radialGradient id="art-cg-gem" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe27a" stop-opacity="0.8"/><stop offset="1" stop-color="#ffe27a" stop-opacity="0"/></radialGradient>
</defs>
<rect width="400" height="225" fill="url(#art-cg-bg)"/>
<g fill="#102044" opacity="0.7"><path d="M40 0h30l-14 70zM150 0h40l-18 95zM300 0h28l-12 60zM90 225h36l-16-80zM250 225h40l-20-70zM360 225h30l-14-90z"/></g>
<path d="M0 0H400V30L370 36 345 28 318 44 296 40 270 62 246 58 236 96 222 58 196 54 170 40 140 46 112 34 84 42 60 30 30 38 0 32Z" fill="url(#art-cg-rock)"/>
<path d="M0 225H400V180L372 172 346 182 320 166 292 172 266 150 240 156 210 168 184 176 160 170 134 184 108 178 80 186 52 178 26 188 0 182Z" fill="url(#art-cg-rock2)"/>
<g fill="none" stroke="#5ef2ff" stroke-linejoin="round">
<path d="M0 32L30 38 60 30 84 42 112 34 140 46 170 40 196 54 222 58 236 96 246 58 270 62 296 40 318 44 345 28 370 36 400 30" stroke-width="7" stroke-opacity="0.18"/>
<path d="M0 32L30 38 60 30 84 42 112 34 140 46 170 40 196 54 222 58 236 96 246 58 270 62 296 40 318 44 345 28 370 36 400 30" stroke-width="2.4"/>
<path d="M0 182L26 188 52 178 80 186 108 178 134 184 160 170 184 176 210 168 240 156 266 150 292 172 320 166 346 182 372 172 400 180" stroke-width="7" stroke-opacity="0.18"/>
<path d="M0 182L26 188 52 178 80 186 108 178 134 184 160 170 184 176 210 168 240 156 266 150 292 172 320 166 346 182 372 172 400 180" stroke-width="2.4"/>
</g>
<rect x="318" y="44" width="12" height="62" fill="#ff5cd6" fill-opacity="0.22" stroke="#ff5cd6" stroke-width="2"/>
<rect x="318" y="138" width="12" height="32" fill="#ff5cd6" fill-opacity="0.22" stroke="#ff5cd6" stroke-width="2"/>
<path d="M40 150 Q90 160 130 140 T205 126" fill="none" stroke="#5ef2ff" stroke-width="6" stroke-opacity="0.25" stroke-linecap="round"/>
<path d="M150 136 Q178 128 205 126" fill="none" stroke="#e9feff" stroke-width="2" stroke-linecap="round"/>
<path d="M196 58 L210 60 222 62" stroke="#fff6c8" stroke-width="2.5" stroke-linecap="round"/>
<g fill="#fff6c8"><circle cx="186" cy="62" r="1.8"/><circle cx="178" cy="68" r="1.4"/><circle cx="192" cy="70" r="1.2"/></g>
<circle cx="214" cy="124" r="26" fill="url(#art-cg-glow)"/>
<path d="M228 122 L204 112 208 123 204 134Z" fill="#f2fbff"/><path d="M228 122 L208 123 204 134Z" fill="#5ef2ff"/>
<g><circle cx="262" cy="112" r="12" fill="url(#art-cg-gem)"/><path d="M262 104l5 8-5 8-5-8z" fill="#ffe9a8"/>
<circle cx="285" cy="106" r="12" fill="url(#art-cg-gem)"/><path d="M285 98l5 8-5 8-5-8z" fill="#ffe9a8"/>
<circle cx="324" cy="122" r="12" fill="url(#art-cg-gem)"/><path d="M324 114l5 8-5 8-5-8z" fill="#ffe9a8"/></g>
<text x="384" y="214" text-anchor="end" font-family="system-ui,sans-serif" font-weight="900" font-size="15" fill="#ffe27a">x4</text>`
};
