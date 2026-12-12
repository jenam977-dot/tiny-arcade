'use strict';
// Page data for Trap Line. See tools/new-games.js for the fields.
module.exports = {
    slug: 'trap-line', title: 'Trap Line', tag: 'Action', tagClass: '', category: 'action', cats: ['action', 'arcade'], v: '20261212-b5',
    desc: 'Draw a line of light and close it into a loop: trap glowing critters for combos and spiky hunters for a bonus, before one snaps your line.',
    meta: 'Trap Line: a neon arena game. Draw a glowing line and close it into a loop to trap critters for big combos and catch the spiky hunters inside, before a hunter touches your open line and snaps it. Endless waves or a daily 90-second arena. Free in your browser.',
    intro: 'Draw a line of light and <strong>close it into a loop</strong>. Every critter inside is trapped, and the more you catch at once, the bigger the combo. Spiky hunters caught inside are destroyed. If a hunter touches your line while it is still open, it snaps and you lose one of 3 lives.',
    hint: 'Phone: drag anywhere to draw, lift to let go, tap to glide. Mouse: hold the button to draw. Keys: WASD or arrows draw, hold Shift to move without drawing.',
    modes: true,
    stats: [{ id: 'wave', label: 'Wave', init: 1 }, { id: 'lives', label: 'Lives', init: 3 }],
    howIntro: 'You are a spark of light in a night arena full of little glowing critters and the spiky hunters that roam among them. Your trail is your weapon, but while it is open it is also your weak spot.',
    how: [
      '<strong>Phone:</strong> drag anywhere on the arena and your spark moves with your finger like a touchpad, drawing as it goes. Lift your finger to let the line go. A quick tap glides the spark to that spot without drawing.',
      '<strong>Mouse:</strong> your spark follows the pointer. Hold the button to draw, let go to drop the line.',
      '<strong>Keyboard:</strong> <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrows move and draw. Hold <kbd>Shift</kbd> to move without drawing, and press <kbd>Space</kbd> to drop the line.',
      '<strong>Loops:</strong> cross your own line, or come back to where it started, to close a loop. Everything inside is trapped. Each catch is multiplied by how many things the loop holds, up to x12. Gold critters are worth four times as much and shy away from you.',
      '<strong>Danger:</strong> a hunter touching your open line, or your spark, snaps it and costs a life. The line glows pink when a hunter is close. Letting go makes the line vanish at once, so you can always drop it to stay safe.',
      '<strong>Fading:</strong> the tail of your line fades after a couple of seconds, so big loops have to be drawn fast.',
      '<strong>Hunters:</strong> purple darters aim (watch the dashed line) and then dash. Big splitters break into two small hunters. Blue shields need two loops: the first breaks the shield, and it grows back if you wait too long.',
      '<strong>Endless:</strong> trap enough critters to clear each wave. Every third wave gives back a life. New hunters never appear near you, and they flash before they wake.',
      '<strong>Today\'s run</strong> is a 90-second arena, seeded the same for everyone today, with the danger rising every 12 seconds.'
    ],
    art: `<defs><radialGradient id="art-trap-line-bg" cx="0.5" cy="0.55" r="0.75"><stop offset="0" stop-color="#1a1f3d"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-trap-line-g"><stop offset="0" stop-color="#A3E635" stop-opacity="0.7"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient>
<radialGradient id="art-trap-line-c"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.7"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-trap-line-y"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-trap-line-p"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-trap-line-v"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.6"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<filter id="art-trap-line-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="400" height="225" fill="url(#art-trap-line-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.22"><circle cx="30" cy="30" r="1.3"/><circle cx="70" cy="30" r="1.3"/><circle cx="110" cy="30" r="1.3"/><circle cx="290" cy="30" r="1.3"/><circle cx="330" cy="30" r="1.3"/><circle cx="370" cy="30" r="1.3"/><circle cx="30" cy="190" r="1.3"/><circle cx="70" cy="190" r="1.3"/><circle cx="330" cy="190" r="1.3"/><circle cx="370" cy="190" r="1.3"/><circle cx="30" cy="110" r="1.3"/><circle cx="370" cy="110" r="1.3"/></g>
<path d="M118 150 C 96 112 118 62 170 52 C 222 42 262 66 266 104 C 270 146 230 176 184 176 C 146 176 128 166 112 140 L 100 118" fill="#35D9F2" fill-opacity="0.07" stroke="#35D9F2" stroke-width="12" stroke-opacity="0.35" stroke-linecap="round" filter="url(#art-trap-line-blur)"/>
<path d="M118 150 C 96 112 118 62 170 52 C 222 42 262 66 266 104 C 270 146 230 176 184 176 C 146 176 128 166 112 140 L 100 118" fill="none" stroke="#DFFFFF" stroke-width="3.2" stroke-linecap="round"/>
<circle cx="100" cy="118" r="16" fill="url(#art-trap-line-c)"/><circle cx="100" cy="118" r="6.5" fill="#EFFFFF"/><circle cx="100" cy="118" r="11" fill="none" stroke="#35D9F2" stroke-width="2"/>
<circle cx="160" cy="100" r="22" fill="url(#art-trap-line-g)"/><circle cx="160" cy="100" r="9" fill="#A3E635"/><circle cx="157" cy="101" r="1.6" fill="#0B0E1A"/><circle cx="163" cy="101" r="1.6" fill="#0B0E1A"/>
<circle cx="204" cy="80" r="20" fill="url(#art-trap-line-c)"/><circle cx="204" cy="80" r="8" fill="#35D9F2"/><circle cx="201" cy="81" r="1.5" fill="#0B0E1A"/><circle cx="207" cy="81" r="1.5" fill="#0B0E1A"/>
<circle cx="226" cy="128" r="22" fill="url(#art-trap-line-y)"/><circle cx="226" cy="128" r="9" fill="#FFD166"/><circle cx="223" cy="129" r="1.6" fill="#0B0E1A"/><circle cx="229" cy="129" r="1.6" fill="#0B0E1A"/>
<path d="M226 113 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" fill="none" stroke="#FFD166" stroke-opacity="0.6" stroke-width="1.2"/>
<circle cx="176" cy="146" r="20" fill="url(#art-trap-line-g)"/><circle cx="176" cy="146" r="8.5" fill="#A3E635"/><circle cx="173" cy="147" r="1.5" fill="#0B0E1A"/><circle cx="179" cy="147" r="1.5" fill="#0B0E1A"/>
<circle cx="200" cy="112" r="24" fill="url(#art-trap-line-p)"/>
<path d="M200 96 l4 9 10 -3 -5 9 8 6 -10 2 1 10 -8 -6 -8 6 1 -10 -10 -2 8 -6 -5 -9 10 3z" fill="#12091A" stroke="#F472B6" stroke-width="2.4" stroke-linejoin="round"/>
<g fill="#F472B6"><circle cx="186" cy="94" r="2"/><circle cx="216" cy="98" r="1.6"/><circle cx="214" cy="126" r="1.8"/></g>
<circle cx="322" cy="70" r="26" fill="url(#art-trap-line-p)"/>
<path d="M322 52 l5 10 11 -3 -6 10 9 7 -11 2 1 11 -9 -7 -9 7 1 -11 -11 -2 9 -7 -6 -10 11 3z" fill="#12091A" stroke="#F472B6" stroke-width="2.6" stroke-linejoin="round"/>
<circle cx="298" cy="171" r="24" fill="url(#art-trap-line-v)"/>
<path d="M282 176 L303.5 161.3 L297.7 172.7 L307.5 180.9 Z" fill="#12091A" stroke="#8B5CF6" stroke-width="2.6" stroke-linejoin="round"/>
<path d="M274 178 L 150 203" stroke="#8B5CF6" stroke-width="2" stroke-dasharray="6 6" stroke-opacity="0.75"/>
<circle cx="64" cy="186" r="18" fill="url(#art-trap-line-c)"/><circle cx="64" cy="186" r="7.5" fill="#35D9F2"/>
<circle cx="350" cy="130" r="18" fill="url(#art-trap-line-g)"/><circle cx="350" cy="130" r="7.5" fill="#A3E635"/>`
  };
