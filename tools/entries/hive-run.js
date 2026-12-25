'use strict';
// Page data for Pollen Post. See tools/new-games.js for the fields.
module.exports = {
    slug: 'hive-run', title: 'Pollen Post', tag: 'Action', tagClass: '', category: 'action', v: '20261225-b8',
    desc: 'Fly a little bee from flower to flower, fill the hive\'s colour orders and beat the sunset, but a wasp sting drops your whole load.',
    meta: 'Pollen Post: guide a bee around a glowing garden, collect pollen in the colour order the hive asks for, carry big loads for big payouts and dodge wasps, rain and webs on the way to the Queen\'s Festival. Free in your browser.',
    intro: 'Touch where your bee should fly. Hover on a flower to pick up its pollen, then bring it <strong>home to the hive</strong>. Bring colours in the order the hive asks to grow a combo, and make the day\'s honey goal before the sun sets.',
    hint: 'Phone: touch where the bee should fly. Mouse: click or hold where it should fly. Keys: arrows or WASD to fly.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Day', init: 1 }, { id: 'combo', label: 'Combo', init: 'x1' }],
    howIntro: 'You are a little bee with a big job: keep the hive stocked with honey, one sunny day at a time, all the way to the Queen\'s Festival.',
    how: [
      '<strong>Fly:</strong> touch or click where the bee should go and it glides there. Touch near a flower or the hive and it lands right on it. Hold and drag to steer, or use the arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>.',
      '<strong>Pollen:</strong> hover on a flower for a moment to pick up its pollen. The flower regrows in a few seconds. You can carry up to 6 at once.',
      '<strong>Honey:</strong> fly home to the hive to turn your load into honey. Each day has a honey goal at the top; reach it before the sun sets to move on to the next day. Spare sunlight is bonus points.',
      '<strong>Orders:</strong> the hive asks for colours in order. Pollen that matches the next colour fills the order and is worth double honey; fill a whole order for bonus points and honey. Fill orders one after another to grow your combo, but one wrong colour resets it.',
      '<strong>Big loads:</strong> each pollen past the second adds +1 honey and x0.25 to that trip\'s points, so six at once pays far more than six trips of one. A heavy bee flies a little slower, and a sting drops the lot.',
      '<strong>Garden trouble:</strong> wasps fly along dotted paths, and a sting drops everything you carry. Rain clouds slow you down but make flowers under them regrow twice as fast. Spider webs hold you for a moment. A rival bee steals pollen: bump into it to chase it off. Moon blooms open late in the day and are worth 2 honey.',
      '<strong>Festival:</strong> day 8 is the Queen\'s Festival, where every order pays double. Clear it to crown the Queen, then encore days go on for score.',
      '<strong>Today\'s run</strong> gives everyone the same gardens and orders for the day.'
    ],
    art: `<defs><radialGradient id="art-hive-run-bg" cx="0.55" cy="0.6" r="0.8"><stop offset="0" stop-color="#16233f"/><stop offset="1" stop-color="#070912"/></radialGradient>
<radialGradient id="art-hive-run-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-hive-run-pk"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-hive-run-cy"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.7"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<linearGradient id="art-hive-run-skep" x1="0" x2="1"><stop offset="0" stop-color="#8a5a12"/><stop offset="0.45" stop-color="#FFD166"/><stop offset="1" stop-color="#a8701a"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-hive-run-bg)"/>
<g stroke="#5aa88a" stroke-opacity="0.25" stroke-width="1.4" stroke-linecap="round" fill="none"><path d="M20 210q2-8 4-12M26 212q1-7 5-10M110 205q2-9 1-13M180 218q3-8 6-11M250 214q1-8-2-12M330 208q2-8 6-10M372 216q0-8 3-12M60 150q2-6 4-9M140 120q1-6 4-8"/></g>
<path d="M300 150 C 250 120, 230 70, 170 72 S 90 110, 70 80" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="4 7"/>
<circle cx="70" cy="80" r="34" fill="url(#art-hive-run-pk)"/>
<g fill="#F472B6"><ellipse cx="70" cy="68" rx="7" ry="11"/><ellipse cx="81" cy="76" rx="7" ry="11" transform="rotate(72 81 76)"/><ellipse cx="77" cy="89" rx="7" ry="11" transform="rotate(144 77 89)"/><ellipse cx="63" cy="89" rx="7" ry="11" transform="rotate(216 63 89)"/><ellipse cx="59" cy="76" rx="7" ry="11" transform="rotate(288 59 76)"/></g><circle cx="70" cy="79" r="5.5" fill="#fff3d6"/>
<path d="M70 92 q-2 16 0 30" stroke="#6ebe8c" stroke-width="3" fill="none"/>
<circle cx="170" cy="72" r="32" fill="url(#art-hive-run-cy)"/>
<path d="M156 63 q-2 22 14 23 q16-1 14-23 l-7 7 -7 -12 -7 12z" fill="#35D9F2"/>
<path d="M170 86 q-2 16 1 30" stroke="#6ebe8c" stroke-width="3" fill="none"/>
<path d="M120 170 h150" stroke="#ff6b6b" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="3 6"/>
<g transform="translate(150 170)"><ellipse cx="-2" cy="-9" rx="6" ry="9" fill="#dcebff" fill-opacity="0.5"/><path d="M-18 3 q8-12 18-6 q-6 13-18 6z" fill="#FFA53D"/><path d="M-6 -5 l-2 10M-11 -5 l-2 10" stroke="#1a0e14" stroke-width="2.4"/><circle cx="8" cy="-3" r="5" fill="#FFA53D"/><circle cx="10" cy="-4" r="1.7" fill="#1a0e14"/></g>
<circle cx="320" cy="168" r="62" fill="url(#art-hive-run-glow)"/>
<rect x="290" y="196" width="60" height="22" rx="7" fill="#2a1c2e"/>
<rect x="286" y="182" width="68" height="15" rx="7" fill="url(#art-hive-run-skep)"/><rect x="290" y="169" width="60" height="15" rx="7" fill="url(#art-hive-run-skep)"/><rect x="296" y="156" width="48" height="15" rx="7" fill="url(#art-hive-run-skep)"/><rect x="303" y="143" width="34" height="15" rx="7" fill="url(#art-hive-run-skep)"/>
<path d="M312 196 a8 7 0 0 1 16 0z" fill="#1a0e14"/>
<path d="M306 142 v-12 l7 7 7-11 7 11 7-7 v12z" fill="#FFD166" stroke="#fff3c4" stroke-width="1.2"/>
<g transform="translate(236 112) rotate(-12)"><ellipse cx="-3" cy="-13" rx="8" ry="13" fill="#e6f4ff" fill-opacity="0.6" transform="rotate(-25 -3 -13)"/><ellipse cx="6" cy="-12" rx="6" ry="10" fill="#e6f4ff" fill-opacity="0.6" transform="rotate(20 6 -12)"/><ellipse cx="0" cy="0" rx="17" ry="13" fill="#FFD166"/><rect x="-8" y="-13" width="5" height="26" fill="#161221"/><rect x="1" y="-13" width="5" height="26" fill="#161221"/><path d="M-16 -2 l-7 2 7 3z" fill="#161221"/><circle cx="10" cy="-3" r="4" fill="#fff"/><circle cx="11" cy="-3" r="2.2" fill="#161221"/><path d="M10 -10 q4 -8 9 -8" stroke="#161221" stroke-width="1.6" fill="none"/></g>
<circle cx="226" cy="134" r="5" fill="#F472B6"/><circle cx="238" cy="137" r="5" fill="#35D9F2"/><circle cx="250" cy="132" r="5" fill="#FFD166"/>
<rect x="120" y="12" width="160" height="30" rx="15" fill="#111522" fill-opacity="0.85" stroke="#8B5CF6" stroke-opacity="0.6"/>
<circle cx="165" cy="27" r="7" fill="#F472B6"/><circle cx="195" cy="27" r="7" fill="#35D9F2"/><circle cx="225" cy="27" r="7" fill="#FFD166"/>
<text x="140" y="31" font-family="system-ui,sans-serif" font-size="10" font-weight="900" fill="#b7a6ff">✓</text><text x="252" y="31" font-family="system-ui,sans-serif" font-size="10" font-weight="900" fill="#A3E635">x3</text>`
  };
