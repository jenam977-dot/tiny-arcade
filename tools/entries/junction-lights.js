'use strict';
// Page data for Crossing Glow (slug junction-lights). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'arcade'] (strategy first).
module.exports = {
    slug: 'junction-lights', title: 'Crossing Glow', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'arcade'], v: '20261226-b10',
    desc: 'Run the lights at a neon night crossroads: tap a road to stop or go, keep every queue calm and never let two crossing roads collide.',
    meta: 'Crossing Glow: a traffic light game for phones held upright. Cars, scooters, buses, trucks and ambulances arrive from every side of a glowing night junction; tap a road to switch its light, keep queues from boiling over and never let crossing traffic meet. Nine shifts, a second junction, rain and rush hour, then Encore shifts. Free in your browser.',
    intro: 'Cars arrive from every side of a glowing crossroads. <strong>Tap a road</strong> to switch its light between stop and go. Never let two crossing roads go at once, and do not let any queue wait too long: the ring around each light fills while cars wait. A crash or a queue that boils over costs one of 3 hearts.',
    hint: 'Phone: tap a road to switch its light, tap the middle of a junction for all red. Mouse: click a road. Keys: W A S D switch the lights (arrows for the lower junction), Space turns all red.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Shift', init: '1/9' }, { id: 'flow', label: 'Flow', init: 'x1' }],
    howIntro: 'You run the traffic lights of a neon city at night, seen from above. Each road into a junction has its own light, and you switch it with one tap.',
    how: [
      '<strong>Switching lights:</strong> tap anywhere on a road to switch its light between red (stop) and green (go). Tap the middle of a junction to turn all its lights red at once.',
      '<strong>Keyboard:</strong> <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> switch the top, left, bottom and right lights. When there are two junctions, the arrow keys work the lower one. <kbd>Space</kbd> turns every light red.',
      '<strong>Crashes:</strong> two crossing roads on green at the same time will collide sooner or later. The junction box flashes gold as a warning. Switch one road red first, wait for the box to clear, then switch the other green.',
      '<strong>Patience:</strong> the ring around each light fills while cars wait there, faster when the queue is long. If it fills up, that queue boils over and you lose a heart.',
      '<strong>Shifts:</strong> each shift asks you to get a number of vehicles through. Clearing a shift gives a bonus; a clean shift (no crash, no strike) also gives a heart back. New things arrive one shift at a time: all four sides, turning cars with blinking indicators, ambulances that must never wait, people on the crossings, a second junction, slow trucks and buses, and rain that makes braking take twice as long.',
      '<strong>Rush Hour</strong> is the ninth and final shift. Beat it and Encore shifts follow, busier every time.',
      '<strong>Score:</strong> vehicles that get through without ever stopping build your <strong>Flow</strong> multiplier, up to x3. A stop halves the run of no-stop vehicles. Letting traffic slip through on a <strong>tight gap</strong> right in front of a crossing car pays a bonus that grows when you chain them, but one mistake is a crash.',
      '<strong>Fair traffic:</strong> before a shift starts, a careful built-in controller drives that exact traffic on the same rules, and the shift is only used when it gets every vehicle through with no crash and no strike. Every loss can be avoided with timely taps.',
      '<strong>Today\'s run</strong> gives everyone the same traffic for the day.'
    ],
    art: `<defs><radialGradient id="art-junction-lights-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#18204a"/><stop offset="1" stop-color="#06070f"/></radialGradient>
<radialGradient id="art-junction-lights-g"><stop offset="0" stop-color="#A3E635" stop-opacity="0.8"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient>
<radialGradient id="art-junction-lights-r"><stop offset="0" stop-color="#FF4F6B" stop-opacity="0.8"/><stop offset="1" stop-color="#FF4F6B" stop-opacity="0"/></radialGradient>
<linearGradient id="art-junction-lights-beam" x1="0" x2="1"><stop offset="0" stop-color="#fff4d0" stop-opacity="0.45"/><stop offset="1" stop-color="#fff4d0" stop-opacity="0"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-junction-lights-bg)"/>
<g fill="#141a30" stroke="#8B5CF6" stroke-opacity="0.35"><rect x="8" y="8" width="140" height="56" rx="3"/><rect x="252" y="8" width="140" height="56" rx="3"/><rect x="8" y="161" width="140" height="56" rx="3"/><rect x="252" y="161" width="140" height="56" rx="3"/></g>
<g fill="#FFD166" fill-opacity="0.6"><rect x="30" y="24" width="4" height="3"/><rect x="92" y="40" width="4" height="3"/><rect x="300" y="30" width="4" height="3"/><rect x="350" y="182" width="4" height="3"/><rect x="60" y="190" width="4" height="3"/></g>
<path d="M276 46h70M40 196h60" stroke="#F472B6" stroke-width="3" stroke-opacity="0.8"/>
<rect x="156" y="0" width="88" height="225" fill="#0d101c"/><rect x="0" y="68" width="400" height="88" fill="#0d101c"/>
<rect x="156" y="68" width="88" height="88" fill="#121735" stroke="#FFD166" stroke-opacity="0.45" stroke-width="2"/>
<path d="M200 0v52M200 172v53M0 112h140M260 112h140" stroke="#FFD166" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="10 10"/>
<g fill="#e6ecff" fill-opacity="0.3"><rect x="160" y="54" width="6" height="12"/><rect x="172" y="54" width="6" height="12"/><rect x="184" y="54" width="6" height="12"/><rect x="196" y="54" width="6" height="12"/><rect x="208" y="54" width="6" height="12"/><rect x="220" y="54" width="6" height="12"/><rect x="232" y="54" width="6" height="12"/></g>
<path d="M300 98 L250 92 L250 104 Z" fill="url(#art-junction-lights-beam)"/>
<g transform="translate(316 98)"><rect x="-17" y="-9" width="34" height="18" rx="6" fill="#F472B6"/><rect x="-8" y="-6" width="13" height="12" rx="3" fill="#0b0e1c"/><rect x="-18" y="-7" width="3" height="4" fill="#ff3b5c"/><rect x="-18" y="3" width="3" height="4" fill="#ff3b5c"/></g>
<path d="M178 20 L172 -20 L184 -20 Z" fill="url(#art-junction-lights-beam)"/>
<g transform="translate(178 34) rotate(90)"><rect x="-15" y="-9" width="30" height="18" rx="6" fill="#35D9F2"/><rect x="-6" y="-6" width="12" height="12" rx="3" fill="#0b0e1c"/></g>
<g transform="translate(222 196) rotate(-90)"><rect x="-27" y="-10" width="54" height="20" rx="5" fill="#4D8DFF"/><g fill="#ffe6a0" fill-opacity="0.7"><rect x="-20" y="-6" width="5" height="12"/><rect x="-12" y="-6" width="5" height="12"/><rect x="-4" y="-6" width="5" height="12"/><rect x="4" y="-6" width="5" height="12"/><rect x="12" y="-6" width="5" height="12"/></g></g>
<g transform="translate(96 134)"><rect x="-15" y="-9" width="30" height="18" rx="6" fill="#A3E635"/><rect x="-6" y="-6" width="12" height="12" rx="3" fill="#0b0e1c"/><circle cx="14" cy="9" r="4" fill="#FFB347"/></g>
<circle cx="138" cy="44" r="26" fill="url(#art-junction-lights-g)"/><circle cx="138" cy="44" r="12" fill="#0b0e1a" stroke="#cfd5ff" stroke-opacity="0.4"/><circle cx="138" cy="44" r="8" fill="#A3E635"/>
<circle cx="268" cy="66" r="26" fill="url(#art-junction-lights-r)"/><circle cx="268" cy="66" r="12" fill="#0b0e1a" stroke="#cfd5ff" stroke-opacity="0.4"/><circle cx="268" cy="66" r="8" fill="#FF4F6B"/>
<path d="M268 50 a16 16 0 0 1 14 22" fill="none" stroke="#FFD166" stroke-width="4" stroke-linecap="round"/>
<circle cx="262" cy="178" r="12" fill="#0b0e1a" stroke="#cfd5ff" stroke-opacity="0.4"/><circle cx="262" cy="178" r="8" fill="#FF4F6B"/>`
  };
