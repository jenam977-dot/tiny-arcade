'use strict';
// Page data for Pulse Copy. See tools/new-games.js for the fields.
module.exports = {
  slug: 'pulse-copy', title: 'Pulse Copy', tag: 'Rhythm', tagClass: '', category: 'rhythm', cats: ['rhythm', 'brain'], v: '20261212-b4',
  desc: 'The pad plays a rhythm, then it is your turn: tap it back on the next bar and see your ghost taps against the beat.',
  meta: 'Pulse Copy: a call and response rhythm game. A glowing pad plays a short rhythm over a steady beat and you tap it back on the next bar. Every hit is judged Perfect, Good or Miss, and a ghost of your taps shows if you rushed or dragged. Patterns grow from quarter notes to syncopation, rests, two pads and two-bar calls. Endless mode and a daily run. Free in your browser.',
  intro: 'A steady beat plays. On the <strong>call</strong> bar the glowing pad plays a short rhythm. On the next bar it is <strong>your turn</strong>: tap the same rhythm back, in time with the beat. Miss a note, or add more than one extra tap, and the bar fails. Three failed bars end the run.',
  hint: 'Phone or mouse: tap the pad (later, the left or right pad). Keys: Space for one pad, F and J for two pads.',
  modes: true,
  stats: [{ id: 'bar', label: 'Pattern', init: 1 }, { id: 'lives', label: 'Lives', init: 3 }],
  howIntro: 'Pulse Copy is a listening game. The pad calls, you answer. Every call sits on a beat grid of sixteen steps per bar, so you can see as well as hear where each note falls.',
  how: [
    '<strong>Listen:</strong> during the call bar the pad lights and sings each note, and the notes appear on the <em>call</em> row of the grid.',
    '<strong>Copy:</strong> on the next bar, tap the same rhythm. The metronome keeps clicking so you can feel where the beats are. Tapping during the call is fine, it does not count.',
    '<strong>Timing:</strong> each tap is judged <strong>Perfect</strong> or <strong>Good</strong> against the beat grid. A note you never tap is a <strong>Miss</strong>. One stray tap per bar is forgiven, a second one fails the bar.',
    '<strong>Ghost:</strong> after each bar the grid slides into the <em>Last bar</em> strip, with your taps under the target and your average offset, so you can see if you rushed or dragged.',
    '<strong>Patterns grow:</strong> quarter notes, eighths, rests, syncopation, then two pads (pink left, cyan right), quick sixteenth pairs and finally two-bar calls. From the rests stage on, the call fades during your turn, so you copy from memory.',
    '<strong>Score:</strong> Perfect 100, Good 50, times a combo multiplier up to x4. A clean bar adds a bonus, a flawless bar (all Perfect, no stray taps) doubles it.',
    '<strong>Keyboard:</strong> <kbd>Space</kbd> taps the single pad. For two pads use <kbd>F</kbd> (or <kbd>D</kbd>, left arrow) and <kbd>J</kbd> (or <kbd>K</kbd>, right arrow).',
    '<strong>Endless</strong> gets faster and longer until three failed bars. <strong>Today\'s run</strong> is the same 12 patterns for everyone today, with a rank at the end.',
    '<strong>Fair patterns:</strong> every pattern is checked before it plays, so no two notes are ever closer than a thumb can tap at that tempo. Sixteenth patterns drop to half time to stay playable.'
  ],
  art: `<defs><radialGradient id="art-pulse-copy-bg" cx="0.5" cy="0.7" r="0.8"><stop offset="0" stop-color="#1a1640"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-pulse-copy-pad" cx="0.5" cy="0.35" r="0.65"><stop offset="0" stop-color="#B9A2FF"/><stop offset="0.6" stop-color="#3b2a7a"/><stop offset="1" stop-color="#111522"/></radialGradient>
<radialGradient id="art-pulse-copy-glow"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.6"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-pulse-copy-bg)"/>
<circle cx="88" cy="132" r="86" fill="url(#art-pulse-copy-glow)"/>
<circle cx="88" cy="132" r="54" fill="url(#art-pulse-copy-pad)" stroke="#B9A2FF" stroke-width="5"/>
<circle cx="88" cy="132" r="35" fill="none" stroke="#B9A2FF" stroke-opacity="0.5" stroke-width="2"/>
<circle cx="88" cy="132" r="68" fill="none" stroke="#FFD166" stroke-opacity="0.55" stroke-width="2.5"/>
<rect x="164" y="40" width="216" height="146" rx="14" fill="#111522" stroke="#8B5CF6" stroke-opacity="0.7" stroke-width="2"/>
<g stroke="#9aa4e0" stroke-opacity="0.35" stroke-width="1.5"><path d="M184 54v118M233 54v118M282 54v118M331 54v118"/></g>
<g stroke="#9aa4e0" stroke-opacity="0.13"><path d="M208.5 58v110M257.5 58v110M306.5 58v110M355.5 58v110"/></g>
<path d="M184 54v118" stroke="#B9A2FF" stroke-width="2.5"/>
<path d="M176 113h196" stroke="#9aa4e0" stroke-opacity="0.2"/>
<g fill="#B9A2FF"><circle cx="184" cy="84" r="7"/><circle cx="233" cy="84" r="7"/><circle cx="257.5" cy="84" r="7"/><circle cx="306.5" cy="84" r="7"/><circle cx="355.5" cy="84" r="7"/></g>
<g stroke-width="1.6" stroke-opacity="0.7"><path d="M184 91L186 135" stroke="#FFD166"/><path d="M233 91L231 135" stroke="#FFD166"/><path d="M257.5 91L262 135" stroke="#35D9F2"/><path d="M306.5 91L306 135" stroke="#FFD166"/></g>
<g fill="#FFD166"><circle cx="186" cy="142" r="7"/><circle cx="231" cy="142" r="7"/><circle cx="306" cy="142" r="7"/></g>
<circle cx="262" cy="142" r="7" fill="#35D9F2"/>
<g stroke="#F472B6" stroke-width="3" stroke-linecap="round"><path d="M349 135.5l13 13M362 135.5l-13 13"/></g>
<path d="M368 50v124" stroke="#A3E635" stroke-width="3"/><circle cx="368" cy="113" r="16" fill="#A3E635" fill-opacity="0.15"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="88" y="30" font-size="17" fill="#B9A2FF" letter-spacing="2">LISTEN</text><text x="272" y="210" font-size="17" fill="#A3E635" letter-spacing="2">YOUR TURN</text></g>
<g fill="#F472B6"><path d="M28 206c-8-6-5-12 0-9 5-3 8 3 0 9z"/><path d="M48 206c-8-6-5-12 0-9 5-3 8 3 0 9z"/><path d="M68 206c-8-6-5-12 0-9 5-3 8 3 0 9z"/></g>`
};
