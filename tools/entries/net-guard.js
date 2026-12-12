'use strict';
// Page data for Net Guard. See tools/new-games.js for the fields.
module.exports = {
    slug: 'net-guard', title: 'Net Guard', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'action'], v: '20261212-b2',
    desc: 'Read the striker, watch for the gold ring and dive. Curves, dips, knuckle balls and feints test your reflexes.',
    meta: 'Net Guard: a goalkeeper reflex game. Read the striker\'s tell, dive to the right corner, punch the centre, and survive curve balls, dipping shots, knuckle balls, feints and double shots. Free in your browser.',
    intro: 'You are the keeper. Watch the striker and the ball, and <strong>dive where the gold ring is</strong> before the ball gets there. Dive just in time for a perfect save. Three goals and the run is over.',
    hint: 'Phone or mouse: swipe or tap toward where you want to dive. Keys: arrows or WASD (two at once for corners, or Q E Z C), Space to punch the centre.',
    modes: true,
    stats: [{ id: 'saves', label: 'Saves', init: 0 }, { id: 'letin', label: 'Let in', init: '0/3' }],
    howIntro: 'You stand in goal, seen from behind, while strikers take shot after shot. The goal mouth is split into nine parts: dive to any of the eight around you, or punch the one in the middle.',
    how: [
      '<strong>Phone:</strong> swipe toward where you want to dive, or tap the part of the goal the ball is heading for. Tap your keeper to punch.',
      '<strong>Mouse:</strong> click the part of the goal, or drag a short line toward it.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to dive, two at once for a corner (or <kbd>Q</kbd> <kbd>E</kbd> <kbd>Z</kbd> <kbd>C</kbd>), <kbd>Space</kbd> to punch the centre. The number pad works too.',
      '<strong>Reading the shot:</strong> a green arrow at the striker\'s feet shows the side they are shaping for. Once the ball is struck, a dotted ring shows where it is heading, and it turns <strong>solid gold</strong> when its line is certain.',
      '<strong>Timing:</strong> dive too late and it flies past you; dive far too early and you are on the ground when it arrives. Reach the ball just as it gets there for a <strong>perfect</strong> save and double points.',
      '<strong>Tricks:</strong> as the run goes on you meet curve balls, dipping shots, knuckle balls that wobble, feints where the arrow lies, and doubles where a second striker follows up. Each is introduced the first time it appears.',
      '<strong>Streak:</strong> every four saves in a row raise your multiplier, up to x5. A goal resets it.',
      '<strong>Fair shots:</strong> every shot is generated so that, from the moment the ring goes solid, there is time to react and make the dive.',
      '<strong>Today\'s run</strong> is the same shot list for everyone for the day.'
    ],
    art: `<defs><linearGradient id="art-net-guard-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="0.45" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-net-guard-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.9"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-net-guard-gold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.7"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-net-guard-lamp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#9fb8ff" stop-opacity="0.55"/><stop offset="1" stop-color="#9fb8ff" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-net-guard-sky)"/>
<circle cx="40" cy="22" r="60" fill="url(#art-net-guard-lamp)"/><circle cx="360" cy="22" r="60" fill="url(#art-net-guard-lamp)"/>
<g fill="#F4F7FF"><rect x="28" y="16" width="5" height="4"/><rect x="36" y="16" width="5" height="4"/><rect x="44" y="16" width="5" height="4"/><rect x="352" y="16" width="5" height="4"/><rect x="360" y="16" width="5" height="4"/><rect x="368" y="16" width="5" height="4"/></g>
<path d="M0 62 H400" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="1.5"/>
<g stroke="#4D8DFF" stroke-opacity="0.18"><path d="M200 62 L200 225M170 62 L110 225M140 62 L20 225M230 62 L290 225M260 62 L380 225"/></g>
<path d="M147 100 L150 86 L250 86 L253 100" fill="none" stroke="#4D8DFF" stroke-opacity="0.5" stroke-width="2"/>
<g transform="translate(214 92)"><circle cx="0" cy="-18" r="4" fill="#ffe3f2"/><path d="M0 -12 V2 M0 2 L-5 12 M0 2 L7 9 M0 -9 L-7 -3 M0 -9 L7 -3" stroke="#F472B6" stroke-width="3" stroke-linecap="round" fill="none"/></g>
<path d="M217 104 Q 270 70 318 126" fill="none" stroke="#35D9F2" stroke-width="2.5" stroke-dasharray="3 7" stroke-linecap="round" stroke-opacity="0.8"/>
<g fill="#A3E635" fill-opacity="0.85"><path d="M226 100 l6 -3 -2 6z"/></g>
<g stroke="#a0beff" stroke-opacity="0.12"><path d="M60 108h280M60 128h280M60 148h280M60 168h280M60 188h280M60 208h280M80 100v125M100 100v125M120 100v125M140 100v125M160 100v125M180 100v125M200 100v125M220 100v125M240 100v125M260 100v125M280 100v125M300 100v125M320 100v125"/></g>
<path d="M60 225 V100 H340 V225" fill="none" stroke="#35D9F2" stroke-opacity="0.35" stroke-width="11" stroke-linejoin="round"/>
<path d="M60 225 V100 H340 V225" fill="none" stroke="#e9fbff" stroke-width="3.5" stroke-linejoin="round"/>
<g stroke-linecap="round" fill="none">
<path d="M196 196 L262 150" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="30"/>
<path d="M196 196 L262 150" stroke="#8B5CF6" stroke-width="17"/>
<path d="M196 196 L166 214 M196 196 L176 225" stroke="#b79bff" stroke-width="7"/>
<path d="M256 150 L292 132 L314 124 M262 160 L296 146 L318 136" stroke="#c4b0ff" stroke-width="6"/>
</g>
<circle cx="272" cy="140" r="10" fill="#ded4ff"/>
<circle cx="318" cy="126" r="26" fill="url(#art-net-guard-glow)"/>
<circle cx="316" cy="123" r="8" fill="#35D9F2"/><circle cx="320" cy="135" r="8" fill="#35D9F2"/>
<circle cx="322" cy="122" r="40" fill="url(#art-net-guard-gold)"/>
<circle cx="322" cy="122" r="19" fill="none" stroke="#FFD166" stroke-width="3"/>
<circle cx="322" cy="122" r="30" fill="none" stroke="#FFD166" stroke-width="1.5" stroke-opacity="0.6"/>
<circle cx="326" cy="118" r="9" fill="#F4F7FF"/><path d="M320 116 a6 6 0 0 1 9 -3" stroke="#4D8DFF" stroke-width="1.6" fill="none"/>
<g fill="#FFD166"><circle cx="300" cy="104" r="2"/><circle cx="342" cy="108" r="1.6"/><circle cx="338" cy="140" r="2.2"/><circle cx="306" cy="146" r="1.5"/></g>`
  };
