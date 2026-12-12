'use strict';
// Page data for Rope Swing. See tools/new-games.js for the fields.
module.exports = {
    slug: 'rope-swing', title: 'Rope Swing', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261212-b3',
    desc: 'Hold to fire a rope at the nearest glowing hook, swing with real pendulum physics, and let go at the right moment to fly across the canyon.',
    meta: 'Rope Swing: a one-touch grappling swing game with real pendulum physics. Hold to hook, let go to fly, skip hooks, hit boost rings and outrun the collapse across an endless glowing canyon. Free in your browser.',
    intro: '<strong>Hold</strong> to fire your rope at the nearest hook and swing. <strong>Let go</strong> to fly. Keep moving right across the canyon: fall into the abyss, or let the collapse behind you catch up, and the run is over.',
    hint: 'Phone or mouse: press and hold anywhere, let go to fly. Keys: hold Space (or Up, W, X) and let go.',
    modes: true,
    stats: [{ id: 'dist', label: 'Distance', init: '0 m' }],
    howIntro: 'You start on a cliff edge above a glowing canyon. Hooks float ahead of you, and the rope always aims at the nearest hook above you that is in reach: the dotted line and the white marks show which one.',
    how: [
      '<strong>Hold</strong> (touch, mouse button or <kbd>Space</kbd>) to fire the rope and swing. Each forward swing pushes you a little faster, like pumping a playground swing.',
      '<strong>Let go</strong> to fly. Let go on the way up, when you are moving up and to the right, for a <strong>Sweet release</strong> and a small speed boost.',
      '<strong>Hooks:</strong> blue hooks stay put, pink hooks slide along their dotted track, gold hooks crumble a moment after you grab them, so swing and go.',
      '<strong>Boost rings:</strong> green rings sit on good flight paths. Fly through one for extra speed and points.',
      '<strong>Score:</strong> one point per metre, plus style. Long flights, skipped hooks and very high arcs earn points, and back-to-back long flights raise your style multiplier (x2 after 3, up to x4 after 9). Hang on one hook for more than about two and a half seconds and the multiplier resets.',
      '<strong>The collapse</strong> follows you from the left and speeds up the further you go. The left edge glows pink when it is close.',
      '<strong>Fair canyon:</strong> before a hook appears, the game simulates a plain swing on the hook before it and keeps the new hook only if a release window of at least a twelfth of a second reaches it.',
      '<strong>Today\'s run</strong> gives everyone the same canyon for the day.'
    ],
    art: `<defs><linearGradient id="art-rope-swing-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111522"/><stop offset="0.65" stop-color="#0c1020"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<linearGradient id="art-rope-swing-abyss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0"/><stop offset="1" stop-color="#F472B6" stop-opacity="0.6"/></linearGradient>
<radialGradient id="art-rope-swing-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.75"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-rope-swing-moon"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.5"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-rope-swing-sky)"/>
<circle cx="320" cy="50" r="70" fill="url(#art-rope-swing-moon)"/>
<g fill="#c8d4ff" opacity="0.6"><rect x="40" y="22" width="1.5" height="1.5"/><rect x="120" y="40" width="1.2" height="1.2"/><rect x="210" y="18" width="1.6" height="1.6"/><rect x="262" y="60" width="1.2" height="1.2"/><rect x="370" y="30" width="1.5" height="1.5"/><rect x="88" y="70" width="1" height="1"/></g>
<path d="M0 150 Q40 128 80 142 T170 136 T260 146 T340 132 T400 140 V225 H0Z" fill="#121834"/>
<path d="M0 150 Q40 128 80 142 T170 136 T260 146 T340 132 T400 140" fill="none" stroke="#4D8DFF" stroke-opacity="0.3" stroke-width="1.5"/>
<path d="M0 176 Q50 160 110 170 T220 166 T320 174 T400 164 V225 H0Z" fill="#0b0f22"/>
<rect y="170" width="400" height="55" fill="url(#art-rope-swing-abyss)"/>
<path d="M0 206 Q25 200 50 206 T100 206 T150 206 T200 206 T250 206 T300 206 T350 206 T400 206" fill="none" stroke="#F472B6" stroke-width="2.5" stroke-opacity="0.85"/>
<path d="M14 95 Q110 210 222 118" fill="none" stroke="#F472B6" stroke-width="2" stroke-dasharray="1 8" stroke-linecap="round" stroke-opacity="0.8"/>
<path d="M222 118 Q262 84 300 78" fill="none" stroke="#A3E635" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" stroke-opacity="0.7"/>
<g transform="translate(262 92) rotate(-30)"><ellipse rx="7" ry="20" fill="none" stroke="#A3E635" stroke-width="3"/></g>
<path d="M150 40 L196 32 L206 44 L190 50 L162 50Z" fill="#151b36" stroke="#35D9F2" stroke-opacity="0.25"/>
<line x1="178" y1="56" x2="224" y2="116" stroke="#35D9F2" stroke-opacity="0.35" stroke-width="7" stroke-linecap="round"/>
<line x1="178" y1="56" x2="224" y2="116" stroke="#EAF6FF" stroke-width="2.2" stroke-linecap="round"/>
<circle cx="178" cy="56" r="20" fill="url(#art-rope-swing-glow)"/>
<circle cx="178" cy="56" r="7" fill="none" stroke="#35D9F2" stroke-width="3"/>
<circle cx="224" cy="118" r="22" fill="url(#art-rope-swing-glow)"/>
<g stroke="#EAF6FF" stroke-width="3.6" stroke-linecap="round" fill="none"><path d="M224 118 L232 131 M232 131 L229 145 M232 131 L242 141 M226 121 L218 113"/></g>
<circle cx="222" cy="111" r="6.2" fill="#EAF6FF"/>
<path d="M226 120 Q206 128 192 124 Q180 122 170 130" fill="none" stroke="#F472B6" stroke-width="4" stroke-linecap="round" stroke-opacity="0.8"/>
<path d="M318 56 L344 50 L352 60 L338 66 L324 64Z" fill="#151b36"/>
<circle cx="336" cy="72" r="18" fill="#F472B6" fill-opacity="0.18"/><circle cx="336" cy="72" r="7" fill="none" stroke="#F472B6" stroke-width="3"/>
<path d="M310 72 H362" stroke="#F472B6" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="4 5"/>
<path d="M78 34 L100 28 L108 38 L92 42Z" fill="#151b36"/>
<circle cx="94" cy="50" r="16" fill="#FFD166" fill-opacity="0.16"/><circle cx="94" cy="50" r="6" fill="none" stroke="#FFD166" stroke-width="3"/>
<path d="M0 0 H22 Q30 40 18 80 Q30 130 16 225 H0Z" fill="#1a0f30" opacity="0.95"/>
<path d="M22 0 Q30 40 18 80 Q30 130 16 225" fill="none" stroke="#F472B6" stroke-width="2" stroke-opacity="0.75"/>`
  };
