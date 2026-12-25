'use strict';
// Page data for Curl Chaser. See tools/new-games.js for the fields.
module.exports = {
  slug: 'wave-ride', title: 'Curl Chaser', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'action'], v: '20261225-b7',
  desc: 'Surf a curling neon wave: carve up and down the face, ride close to the curl for x3 points and spin airs off the lip.',
  meta: 'Curl Chaser: a one-touch surfing game. Hold to carve up a peeling wave, let go to drop, and ride close to the curl for double and triple points without getting caught. Launch off the lip for airs and spins, clear a goal on each of seven beaches, dodge reef rocks, other surfers, sea birds and closeouts, and ride Titan, the big wave. Endless mode and a daily run. Free in your browser.',
  intro: 'Hold to <strong>carve up</strong> the wave, let go to <strong>drop</strong>. Ride close to the <strong>curl</strong> for x2 and x3 points, but if it catches you, you wipe out. Climb fast to the lip to fly; in the air, hold to spin and finish the spin before you land. Each beach has a goal for one ride and you get three waves to reach it.',
  hint: 'Phone: hold anywhere to carve up, let go to drop. Mouse: hold the button. Keys: hold Space or Up.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: 1 }],
  howIntro: 'A wave peels from left to right and the curl chases you along it. Surf seven beaches, each with its own goal, and finish on Titan\'s Reach, the big wave. After Titan the open swells go on for score.',
  how: [
    '<strong>Carve:</strong> hold to turn up the face, let go to turn down. Dropping down builds speed, climbing spends it.',
    '<strong>Phone:</strong> touch and hold anywhere. <strong>Mouse:</strong> hold the button. <strong>Keyboard:</strong> hold <kbd>Space</kbd>, <kbd>Up</kbd> or <kbd>W</kbd>.',
    '<strong>The pocket:</strong> the closer you ride to the curl, the more every second is worth: x2, then x3 inside the gold line. Steep up-and-down turns keep you close, long flat lines run away from it. If the curl reaches you, you wipe out.',
    '<strong>Snaps:</strong> turn back down high on the face for a snap, right at the lip for a lip snap.',
    '<strong>Airs:</strong> reach the lip fast and steep to fly. In the air, press and hold to spin; let go and the board finishes the turn it started. Land before it is done and you fall. If the air is too short for a full turn, you grab the board instead. Each full 360 multiplies the air.',
    '<strong>Beaches:</strong> Glass Cove, Driftwood Point, Reef Teeth, Crowd Bay, Gull Rocks, Closeout Shore and Titan\'s Reach. Each shows its goal, like a score in one ride, a number of airs or a spin, and you have three waves to reach it. Titan\'s goal is to ride the giant wave to the end without falling.',
    '<strong>New things</strong> come one at a time: reef rocks (ride over them), slow surfers (go round or jump them), sea birds near the lip, and closeouts (stay low under them, or fly over for a big bonus). Arrows on the right edge show what is coming and at what height.',
    '<strong>Today\'s run</strong> gives everyone the same waves for the day.'
  ],
  art: `<defs>
<linearGradient id="art-wave-ride-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060818"/><stop offset="0.7" stop-color="#1c1a46"/><stop offset="1" stop-color="#3b2a66"/></linearGradient>
<linearGradient id="art-wave-ride-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35D9F2"/><stop offset="0.35" stop-color="#1a6fb0"/><stop offset="1" stop-color="#071530"/></linearGradient>
<linearGradient id="art-wave-ride-lip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#c8fbff"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0.6"/></linearGradient>
<radialGradient id="art-wave-ride-tube" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#02050c"/><stop offset="1" stop-color="#0f3d78" stop-opacity="0"/></radialGradient>
<radialGradient id="art-wave-ride-moon" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.6"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-wave-ride-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
</defs>
<rect width="400" height="225" fill="url(#art-wave-ride-sky)"/>
<circle cx="330" cy="44" r="46" fill="url(#art-wave-ride-moon)"/>
<circle cx="330" cy="44" r="15" fill="#FFD166"/>
<g fill="#eef4ff"><circle cx="40" cy="22" r="1.2"/><circle cx="96" cy="40" r="1"/><circle cx="150" cy="16" r="1.4"/><circle cx="220" cy="30" r="1"/><circle cx="270" cy="12" r="1.2"/><circle cx="380" cy="96" r="1"/></g>
<path d="M0 118 L40 110 70 114 110 104 150 112 200 106 250 114 300 108 350 114 400 110 V130 H0Z" fill="#060818" opacity="0.9"/>
<path d="M0 225 V150 Q30 140 60 146 L100 150 V225Z" fill="#0f3d78"/>
<path d="M92 225 V150 L120 92 Q170 64 230 70 Q300 76 400 70 V225Z" fill="url(#art-wave-ride-face)"/>
<path d="M120 92 Q170 64 230 70 Q300 76 400 70" fill="none" stroke="#c8fbff" stroke-width="7" stroke-opacity="0.25"/>
<path d="M120 92 Q170 64 230 70 Q300 76 400 70" fill="none" stroke="#c8fbff" stroke-width="2.4"/>
<ellipse cx="104" cy="150" rx="34" ry="56" fill="url(#art-wave-ride-tube)"/>
<path d="M180 70 Q130 56 98 84 Q74 116 84 170 L100 168 Q94 124 114 98 Q140 78 186 80Z" fill="url(#art-wave-ride-lip)"/>
<g fill="#f2fdff"><circle cx="40" cy="156" r="16" opacity="0.6"/><circle cx="70" cy="170" r="20" opacity="0.5"/><circle cx="18" cy="182" r="22" opacity="0.45"/><circle cx="84" cy="196" r="18" opacity="0.55"/><circle cx="52" cy="206" r="20" opacity="0.4"/><circle cx="92" cy="176" r="12" opacity="0.7"/></g>
<g stroke="#dff8ff" stroke-opacity="0.18" stroke-width="1.5"><path d="M140 120 H210 M250 112 H330 M180 150 H260 M300 140 H380 M150 182 H230 M280 176 H360"/></g>
<path d="M150 168 Q200 150 232 112" fill="none" stroke="#eafcff" stroke-width="4" stroke-opacity="0.45" stroke-linecap="round"/>
<circle cx="238" cy="104" r="34" fill="url(#art-wave-ride-glow)"/>
<g transform="translate(240 106) rotate(-38)"><rect x="-24" y="-3" width="48" height="7" rx="3.5" fill="#F472B6"/><rect x="-18" y="-0.5" width="34" height="1.6" fill="#fff" opacity="0.7"/></g>
<g stroke="#e9f6ff" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M230 106 L232 96 L240 88 M248 98 L247 90 L240 88"/><path d="M240 76 L226 82 M240 76 L254 70"/></g>
<path d="M240 88 L240 74" stroke="#35D9F2" stroke-width="6.5" stroke-linecap="round"/>
<circle cx="240" cy="67" r="5" fill="#ffe2c4"/>
<g fill="#ffffff"><circle cx="252" cy="118" r="2"/><circle cx="262" cy="112" r="1.6"/><circle cx="246" cy="124" r="1.4"/><circle cx="270" cy="120" r="1.2"/></g>
<line x1="162" y1="96" x2="162" y2="222" stroke="#FFD166" stroke-width="1.5" stroke-dasharray="4 7" opacity="0.7"/>
<text x="378" y="208" text-anchor="end" font-family="system-ui,sans-serif" font-weight="900" font-size="22" fill="#FFD166">x3</text>`
};
