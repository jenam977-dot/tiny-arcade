'use strict';
// Page data for Dune Flip. See tools/new-games.js for the fields.
module.exports = {
  slug: 'trick-bike', title: 'Dune Flip', tag: 'Action', tagClass: '', category: 'action', cats: ['action', 'sports'], v: '20261226-b10',
  desc: 'Ride a dirt bike over glowing desert dunes at night: hold to speed up, flip in the air, land level.',
  meta: 'Dune Flip: a one-touch dirt bike stunt game on glowing night dunes. Hold to throttle, press again in the air to backflip, and land with your wheels level. Clear eight tracks with a trick target each, with big ramps, gaps, rocks, speed pads, a loop and moving platforms, then jump the Grand Canyon. Endless encore tracks and a daily run. Free in your browser.',
  intro: 'Hold to <strong>lean back and speed up</strong>, let go to lean forward. In the air, <strong>press and hold to backflip</strong>, then let go and the bike levels itself. Land with the wheels level; land on your head and you lose one of three helmets. Each track has a <strong>trick target</strong>: reach the flag with enough points. Every extra flip doubles a jump.',
  hint: 'Phone: hold anywhere to ride, press again in the air to flip. Mouse: hold the button. Keys: hold Space or Up.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: '1/8' }, { id: 'helmets', label: 'Helmets', init: 3 }],
  howIntro: 'You ride a little dirt bike across glowing desert dunes at night. Each stage is a track with a finish flag and a trick target.',
  how: [
    '<strong>Ride:</strong> hold anywhere on the game (or hold <kbd>Space</kbd> or <kbd>↑</kbd>) to lean back and throttle. Let go to lean forward and coast.',
    '<strong>Flip:</strong> holding as you leave a ramp keeps the bike steady. Press and hold again in the air to spin a backflip, and let go when it comes round. The ring in the air shows the safe landing zone in green.',
    '<strong>Land:</strong> wheels level is a clean landing; very level is a perfect landing with a speed boost. Land on your head and you lose a helmet. Three helmets per run.',
    '<strong>Points:</strong> airtime scores, a backflip scores 300 and each extra flip doubles it. Clean landings in a row build a chain multiplier up to x3.',
    '<strong>Target:</strong> reach the flag with the trick target to clear the stage. Short of it, you lose a helmet and ride the track again. Double the target to win a helmet back.',
    '<strong>New things:</strong> big ramps, gaps, rocks (hold to wheelie over them), speed pads, a loop and moving platforms, one at a time.',
    '<strong>The Grand Canyon:</strong> stage 8 ends with one huge jump. Clear it to beat the game, then Encore tracks go on for score.',
    '<strong>Today\'s run</strong> gives everyone the same tracks for the day.'
  ],
  art: `<defs><linearGradient id="art-trick-bike-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="0.6" stop-color="#151a3a"/><stop offset="1" stop-color="#2a1c4a"/></linearGradient>
<linearGradient id="art-trick-bike-sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1840"/><stop offset="1" stop-color="#090a18"/></linearGradient>
<radialGradient id="art-trick-bike-moon"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.45"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-trick-bike-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.6"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-trick-bike-sky)"/>
<g fill="#dfe6ff"><circle cx="40" cy="30" r="1.2"/><circle cx="92" cy="58" r="1"/><circle cx="150" cy="22" r="1.4"/><circle cx="210" cy="44" r="1"/><circle cx="250" cy="16" r="1.2"/><circle cx="20" cy="80" r="1"/><circle cx="380" cy="70" r="1.1"/><circle cx="120" cy="90" r="0.9"/></g>
<circle cx="322" cy="48" r="60" fill="url(#art-trick-bike-moon)"/><circle cx="322" cy="48" r="24" fill="#f6eedb"/><circle cx="314" cy="43" r="5" fill="#bfb2d6" fill-opacity="0.6"/><circle cx="330" cy="56" r="3.5" fill="#bfb2d6" fill-opacity="0.6"/>
<path d="M0 150 Q60 120 120 140 T240 132 T400 138 V225 H0Z" fill="#8B5CF6" fill-opacity="0.25"/>
<path d="M0 185 L70 185 Q120 185 150 150 L150 150 L150 225 H0Z" fill="url(#art-trick-bike-sand)"/>
<path d="M0 185 L70 185 Q120 185 150 150" fill="none" stroke="#35D9F2" stroke-width="3.5"/>
<path d="M250 150 Q300 160 330 190 Q360 205 400 205 V225 H250Z" fill="url(#art-trick-bike-sand)"/>
<path d="M250 150 Q300 160 330 190 Q360 205 400 205" fill="none" stroke="#35D9F2" stroke-width="3.5"/>
<path d="M150 150 V225 M250 150 V225" stroke="#F472B6" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="6 6"/>
<path d="M160 120 A40 40 0 1 1 236 104" fill="none" stroke="#FFD166" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" stroke-opacity="0.8"/>
<path d="M232 96 l9 9 -12 2z" fill="#FFD166"/>
<circle cx="200" cy="98" r="48" fill="url(#art-trick-bike-glow)"/>
<g transform="translate(200 98) rotate(-35)">
<circle cx="-20" cy="8" r="10" fill="#0c0b18" stroke="#35D9F2" stroke-width="3"/><circle cx="20" cy="8" r="10" fill="#0c0b18" stroke="#35D9F2" stroke-width="3"/>
<path d="M-16 -4 L-2 -8 L12 -11 L14 -5 L4 2 L-8 2Z" fill="#F472B6"/><path d="M20 8 L12 -13" stroke="#b9b3da" stroke-width="3"/>
<path d="M-8 -12 L-4 -30" stroke="#35D9F2" stroke-width="7" stroke-linecap="round"/><path d="M-4 -28 L4 -20 L9 -18" stroke="#2fb7d0" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="-1" cy="-37" r="7" fill="#FFD166"/><rect x="1" y="-40" width="7" height="4" fill="#0d0b19"/>
</g>
<g transform="translate(360 205)"><path d="M0 0 V-46" stroke="#FFD166" stroke-width="3"/><path d="M0 -46 h18 v12 h-18z" fill="#FFD166"/><path d="M6 -46 h6 v6 h-6z M0 -40 h6 v6 h-6z M12 -40 h6 v6 h-6z" fill="#14102a"/></g>
<g fill="#A3E635"><path d="M90 178 l8 -6 -8 -6" stroke="#A3E635" stroke-width="3" fill="none"/><path d="M104 178 l8 -6 -8 -6" stroke="#A3E635" stroke-width="3" fill="none" stroke-opacity="0.6"/></g>`
};
