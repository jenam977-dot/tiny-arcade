'use strict';
// Page data for Slope Ski. See tools/new-games.js for the fields.
module.exports = {
    slug: 'slope-ski', title: 'Slope Ski', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'action'], v: '20261212-b5',
    desc: 'Carve a neon slalom down an ever-steeper mountain: thread the flags tight for combos, dodge trees and spin off ramps.',
    meta: 'Slope Ski: a top-down neon downhill slalom. Carve left and right between flag gates, take tight lines for combo points, dodge trees and rocks and spin tricks off ramps. Endless mountain or a daily timed course. Free in your browser.',
    intro: 'Carve down the mountain and pass <strong>between every pair of flags</strong>. Pointing straight down the hill gains speed, hard carves scrub it. A pass close to a pole is a <strong>tight line</strong> and builds your combo. Three misses (missed gates or crashes) end the run.',
    hint: 'Phone: hold the left or right half of the screen, or drag, to carve. Mouse: hold and drag. Keys: ← → or A D.',
    modes: true,
    stats: [{ id: 'time', label: 'Time', init: '0.0' }, { id: 'gates', label: 'Gates', init: 0 }],
    howIntro: 'You see the slope from above and ski down it, gates coming up from the bottom of the screen. Your skier keeps moving: you only choose where the skis point.',
    how: [
      '<strong>Carving:</strong> hold left or right and your skis swing round toward that side, not instantly, at a steady turn rate. Let go and they swing back to point straight down the hill.',
      '<strong>Speed:</strong> skiing straight down gains speed; cutting across the hill and hard carves scrub it off. Use a traverse to brake before a wide gate.',
      '<strong>Gates:</strong> pass between the two flags. Within a hand\'s width of a pole (the gold marks) is a <strong>TIGHT</strong> line: more points and the combo grows twice as fast, up to x8.',
      '<strong>Trees and rocks</strong> knock you down. Gold-lipped <strong>ramps</strong> throw you into the air: steer while flying to spin, and land straight for 360, 720 or more. Land crooked and you lose speed.',
      '<strong>Endless:</strong> the mountain gets steeper, faster and narrower, with more trees. A missed gate or a crash costs one of 3 lives; 15 gates in a row win one back.',
      '<strong>Today\'s run:</strong> one 40-gate course to the finish line, the same for everyone today. A missed gate adds 3 seconds, tight lines and clean tricks take time off. Faster time, higher score.',
      '<strong>Always fair:</strong> before a gate is placed, the game skis to it with its own physics at full speed from both edges and the middle of the gate before, and even from just outside it, and trees are only planted off those lines.',
      '<strong>Controls:</strong> on a phone, hold either half of the screen, or drag left and right like a touchpad. With a mouse, hold the button and drag. Keys: <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd>.'
    ],
    art: `<defs><linearGradient id="art-slope-ski-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121a38"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-slope-ski-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.6"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-slope-ski-pk"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-slope-ski-bl"><stop offset="0" stop-color="#4D8DFF" stop-opacity="0.7"/><stop offset="1" stop-color="#4D8DFF" stop-opacity="0"/></radialGradient>
<radialGradient id="art-slope-ski-gr"><stop offset="0" stop-color="#A3E635" stop-opacity="0.45"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-slope-ski-bg)"/>
<g fill="none" stroke="#4D8DFF" stroke-opacity="0.12" stroke-width="1.5"><path d="M-10 30 C120 14 250 46 410 26"/><path d="M-10 80 C120 64 250 96 410 76"/><path d="M-10 130 C120 114 250 146 410 126"/><path d="M-10 180 C120 164 250 196 410 176"/></g>
<g fill="#EAF6FF" fill-opacity="0.5"><rect x="40" y="50" width="2" height="2"/><rect x="330" y="40" width="2" height="2"/><rect x="250" y="160" width="2" height="2"/><rect x="120" y="190" width="2" height="2"/><rect x="370" y="120" width="2" height="2"/><rect x="190" y="30" width="2" height="2"/></g>
<g fill="none" stroke="#35D9F2" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"><path d="M84 -10 C96 26 112 46 124 62 S 214 116 236 150"/><path d="M92 -10 C104 26 120 46 132 62 S 222 116 244 150"/></g>
<circle cx="112" cy="58" r="20" fill="url(#art-slope-ski-pk)"/><circle cx="112" cy="58" r="4" fill="#EAF6FF"/><path d="M112 56 L96 49 L110 43z" fill="#F472B6"/>
<circle cx="182" cy="58" r="20" fill="url(#art-slope-ski-pk)"/><circle cx="182" cy="58" r="4" fill="#EAF6FF"/><path d="M182 56 L198 49 L184 43z" fill="#F472B6"/>
<path d="M118 58h58" stroke="#EAF6FF" stroke-opacity="0.3" stroke-dasharray="4 6" stroke-width="1.5"/>
<path d="M117 58h12M165 58h12" stroke="#FFD166" stroke-width="3"/>
<circle cx="196" cy="176" r="22" fill="url(#art-slope-ski-bl)"/><circle cx="196" cy="176" r="4" fill="#EAF6FF"/><path d="M196 174 L180 167 L194 161z" fill="#4D8DFF"/>
<circle cx="276" cy="176" r="22" fill="url(#art-slope-ski-bl)"/><circle cx="276" cy="176" r="4" fill="#EAF6FF"/><path d="M276 174 L292 167 L278 161z" fill="#4D8DFF"/>
<g fill="#dff6ff"><circle cx="214" cy="138" r="2.2"/><circle cx="206" cy="132" r="1.6"/><circle cx="220" cy="128" r="2.6"/><circle cx="200" cy="140" r="1.4"/><circle cx="212" cy="124" r="1.6"/></g>
<g fill="#35D9F2"><circle cx="226" cy="122" r="1.6"/><circle cx="198" cy="126" r="1.4"/></g>
<circle cx="238" cy="150" r="34" fill="url(#art-slope-ski-glow)"/>
<g transform="translate(240 152) rotate(-38)"><rect x="-6" y="-13" width="4" height="29" rx="2" fill="#35D9F2"/><rect x="3" y="-13" width="4" height="29" rx="2" fill="#35D9F2"/><path d="M-8 0 L-11 -13 M8 0 L11 -13" stroke="#EAF6FF" stroke-opacity="0.8" stroke-width="1.4"/><ellipse cx="0" cy="0" rx="8.5" ry="5.2" fill="#F472B6"/><circle cx="0" cy="1" r="4" fill="#EAF6FF"/></g>
<g stroke-linejoin="round"><circle cx="318" cy="84" r="34" fill="url(#art-slope-ski-gr)"/>
<path d="M318 66 L322.5 77 L333 72 L328.5 83 L339 88 L327 90 L330 102 L320 95 L313 105 L311 93 L299 94 L307 85 L299 76 L311 77z" fill="#0f2414" stroke="#A3E635" stroke-width="2"/>
<circle cx="56" cy="152" r="30" fill="url(#art-slope-ski-gr)"/>
<path d="M56 136 L60 146 L70 142 L66 151 L75 156 L65 158 L67 169 L58 163 L51 171 L50 160 L39 161 L46 153 L39 145 L50 146z" fill="#0f2414" stroke="#A3E635" stroke-width="2"/>
<path d="M352 186 l10 -6 l12 4 l3 10 l-9 7 l-13 -2z" fill="#17112c" stroke="#8B5CF6" stroke-width="2"/></g>
<g transform="translate(330 140)"><path d="M-17 -16 H17 L23 4 H-23z" fill="#35D9F2" fill-opacity="0.25" stroke="#35D9F2" stroke-width="2"/><path d="M-23 4 H23" stroke="#FFD166" stroke-width="3"/><path d="M-7 -9 L0 -5 L7 -9 M-7 -3 L0 1 L7 -3" fill="none" stroke="#FFD166" stroke-width="2"/></g>
<g stroke="#EAF6FF" stroke-opacity="0.18" stroke-width="1.5"><path d="M20 100v30M380 40v34M150 150v28M290 10v26"/></g>`
  };
