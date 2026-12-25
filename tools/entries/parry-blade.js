'use strict';
// Page data for Parry Blade. See tools/new-games.js for the fields.
module.exports = {
  slug: 'parry-blade', title: 'Parry Blade', tag: 'Action', tagClass: '', category: 'action', cats: ['action', 'arcade'], v: '20261225-b7',
  desc: 'A sword duel up a ladder of five rivals: swipe toward each strike as its ring closes, then hit back through the gold gap.',
  meta: 'Parry Blade: a one-on-one sword duel game. Your opponent winds up from one of four sides and a ring closes on it: swipe, tap or press the arrow toward it to parry. A perfect parry opens a gold gap to strike back, and waiting for its ring to close lands a double-damage crit. Climb past a fast fencer, a feint master and a heavy two-hit striker to beat the champion, then face endless challengers. Free in your browser.',
  intro: 'Your opponent winds up from one of four sides and a <strong>ring closes</strong> on that side. Swipe toward it as the ring closes to <strong>parry</strong>. A perfect parry staggers them and opens a <strong>gold gap</strong>: swipe at it to strike back. Land enough counters to win the duel, and climb the ladder to the champion. Three hits and you are out.',
  hint: 'Phone: swipe or tap toward the ring. Mouse: click or drag toward the ring. Keys: arrows or WASD.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: '1 / 5' }],
  howIntro: 'Parry Blade is a duel of reading and timing. You only hurt your opponent by parrying first and striking back through the opening it makes.',
  how: [
    '<strong>Parry:</strong> when a ring closes on one of the four sides, swipe (or tap, or press the arrow) toward that side. Right as the ring meets the circle is a <em>Perfect</em>; a little early or late is a <em>Block</em>. The wrong side, or nothing at all, costs a heart.',
    '<strong>Strike back:</strong> a perfect parry staggers your opponent and opens a gold gap on one side. Swipe toward it to land a counter. Each counter takes one pip off their bar.',
    '<strong>Crit or play safe:</strong> the gap has its own closing ring. Hit as it closes for a <em>Crit</em>: double damage and far more points. Wait too long and the gap shuts and they strike back fast.',
    '<strong>Don\'t swing at a guard:</strong> swinging when there is no strike and no gap, or swinging much too early, drops your guard for a moment, and from the second duel on it invites a fast strike.',
    '<strong>Guard break:</strong> four blocks without taking a hit also open a gap, so steady play still gets you through.',
    '<strong>The ladder:</strong> Tin Sparrer (practice), Vesk the Quick (strikes from above and below, doubles), Mirra the Veil (feints: a dashed ring is a fake that jumps to the real side), Gorrum the Anvil (heavy blows that land twice) and the champion, the Crowned Blade (flurries of three). Numbers show the order of combo strikes. Each new trick plays once in slow motion with a note.',
    '<strong>Hearts:</strong> you have three. Winning a duel gives one back. Chains of perfect parries and counters raise your score multiplier up to x5.',
    '<strong>Endless ladder</strong> goes on after the champion with challengers that get a little faster each time. <strong>Today\'s run</strong> gives everyone the same five duels for the day and ends at the champion.',
    '<strong>Keyboard:</strong> arrow keys or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>.'
  ],
  art: `<defs><radialGradient id="art-parry-blade-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#2a1640"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-parry-blade-spark"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#FFD166" stop-opacity="0.85"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-parry-blade-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111522" stop-opacity="0"/><stop offset="1" stop-color="#111522"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-parry-blade-bg)"/>
<g fill="none" stroke="#8B5CF6" stroke-opacity="0.22" stroke-width="2"><path d="M20 200V90a30 30 0 0 1 60 0v110M100 200V80a30 30 0 0 1 60 0v120M240 200V80a30 30 0 0 1 60 0v120M320 200V90a30 30 0 0 1 60 0v110"/></g>
<rect y="150" width="400" height="75" fill="url(#art-parry-blade-floor)"/>
<ellipse cx="200" cy="200" rx="150" ry="18" fill="none" stroke="#F472B6" stroke-opacity="0.45" stroke-width="2.5"/>
<g stroke="#F472B6" stroke-width="3" stroke-linecap="round" fill="#121628">
<path d="M262 96 L292 96 L284 160 L270 160 Z"/>
<circle cx="277" cy="78" r="13"/>
<path d="M270 160 L262 198 M284 160 L294 198" fill="none" stroke="#121628" stroke-width="8"/>
<path d="M270 160 L262 198 M284 160 L294 198" fill="none" stroke-width="2"/>
</g>
<path d="M277 65 Q268 42 248 46" fill="none" stroke="#FFD166" stroke-width="3.5" stroke-linecap="round"/>
<path d="M266 76h7M281 76h7" stroke="#F472B6" stroke-width="3"/>
<path d="M262 104 L232 112" stroke="#121628" stroke-width="7" stroke-linecap="round"/>
<path d="M232 112 L176 86" stroke="#F472B6" stroke-width="8" stroke-linecap="round" stroke-opacity="0.45"/>
<path d="M232 112 L176 86" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
<path d="M110 220 L170 92" stroke="#35D9F2" stroke-width="14" stroke-linecap="round" stroke-opacity="0.35"/>
<path d="M110 220 L170 92" stroke="#35D9F2" stroke-width="5" stroke-linecap="round"/>
<path d="M124 190 L168 96" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
<path d="M106 196 L134 208" stroke="#8B5CF6" stroke-width="6" stroke-linecap="round"/>
<circle cx="173" cy="89" r="34" fill="url(#art-parry-blade-spark)"/>
<g stroke="#FFD166" stroke-width="2.5" stroke-linecap="round"><path d="M173 89l-26-14M173 89l-8-30M173 89l22-22M173 89l30 4M173 89l-30 18"/></g>
<circle cx="173" cy="89" r="22" fill="none" stroke="#FFD166" stroke-width="3"/>
<path d="M340 112 l16 16 -16 16 -16 -16z" fill="#FFD166" fill-opacity="0.35" stroke="#FFD166" stroke-width="2.5"/>
<circle cx="340" cy="128" r="30" fill="none" stroke="#FFD166" stroke-opacity="0.6" stroke-width="2" stroke-dasharray="6 5"/>
<circle cx="60" cy="56" r="2" fill="#FFD166"/><circle cx="330" cy="40" r="2.5" fill="#35D9F2"/><circle cx="210" cy="30" r="1.8" fill="#F472B6"/>`
};
