'use strict';
// Page data for Scoop Sway. See tools/new-games.js for the fields.
module.exports = {
    slug: 'scoop-stack', title: 'Scoop Sway', tag: 'Casual', tagClass: '', category: 'casual', v: '20261226-b9',
    desc: 'Catch falling ice cream scoops on your cone in the order customers want, balance the wobbly tower, and stack higher before you serve.',
    meta: 'Scoop Sway: a stacking and balancing game. Slide a cone to catch falling ice cream scoops in the right order, keep the leaning tower upright, and serve it for a bigger tip the higher it goes. Seven shop days and a festival sundae. Free in your browser.',
    intro: 'Scoops of ice cream fall from the sky. Slide your cone under them and catch the flavours the customer asks for, <strong>in order</strong>. Scoops stick where they land, so an off-centre catch makes the tower lean. Tap <strong>Serve</strong> to bank it, or stack higher for a bigger tip. A topple costs one of your 3 spare cones.',
    hint: 'Phone: slide your finger left and right, tap SERVE. Mouse: move to slide, click SERVE. Keys: arrows or A D to slide, Space to serve.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Day', init: 1 }, { id: 'cones', label: 'Cones', init: 3 }],
    howIntro: 'You run a little night ice cream counter. Each customer shows an order of flavours at the top. Catch them on your cone, keep the tower standing, and serve it.',
    how: [
      '<strong>Move:</strong> the cone follows your finger or mouse along the counter. On a keyboard use the arrows or <kbd>A</kbd> <kbd>D</kbd>.',
      '<strong>Orders:</strong> catch the flavours in the order shown. The next one glows in the sky. Each match in a row grows your combo. A wrong flavour still stacks, but the combo ends.',
      '<strong>Balance:</strong> a scoop sticks where it lands. Catch it off-centre and the tower leans that way. Slide toward the lean to straighten it, and catch the next scoop on the other side to even it out. Watch the balance bar.',
      '<strong>Serve or stack:</strong> when the order is done, tap <strong>Serve</strong> (or <kbd>Space</kbd>) to bank the cone. Every extra scoop on top adds +0.5x to the tip, but a topple loses the whole cone. You can serve early for half pay.',
      '<strong>Shop days:</strong> each day asks for a number of orders. New things arrive one at a time: sprinkles worth +25, the hot sun that melts the top scoop, the cherry that serves the cone at once for x1.5, and gusts of wind.',
      '<strong>Festival day:</strong> on day 8 build the giant sundae in the big bowl, 8 scoops in order, then catch the golden cherry. After that, Encore days keep going, with faster drops and twin scoops.',
      '<strong>Spare cones:</strong> you have 3. A topple costs one. Every second shop day gives one back, but Encore days give none.',
      '<strong>Today\'s run</strong> gives everyone the same orders and drops for the day.'
    ],
    art: `<defs><linearGradient id="art-scoop-stack-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080A12"/><stop offset="0.6" stop-color="#16193d"/><stop offset="1" stop-color="#21133a"/></linearGradient>
<radialGradient id="art-scoop-stack-glow"><stop offset="0" stop-color="#F472B6" stop-opacity="0.5"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-scoop-stack-sun"><stop offset="0" stop-color="#FFD166" stop-opacity="0.6"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-scoop-stack-cone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8742e"/><stop offset="0.5" stop-color="#f2b45e"/><stop offset="1" stop-color="#8a4f1c"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-scoop-stack-bg)"/>
<g fill="#d4e2ff" fill-opacity="0.6"><circle cx="30" cy="20" r="1.2"/><circle cx="90" cy="44" r="1"/><circle cx="150" cy="16" r="1.3"/><circle cx="260" cy="30" r="1"/><circle cx="350" cy="14" r="1.2"/><circle cx="380" cy="60" r="1"/></g>
<path d="M0 50 Q200 80 400 50" stroke="#c8c8ff" stroke-opacity="0.25" fill="none"/>
<g><circle cx="40" cy="58" r="3.5" fill="#F472B6"/><circle cx="110" cy="66" r="3.5" fill="#FFD166"/><circle cx="290" cy="66" r="3.5" fill="#35D9F2"/><circle cx="360" cy="58" r="3.5" fill="#A3E635"/></g>
<circle cx="335" cy="70" r="50" fill="url(#art-scoop-stack-sun)"/><circle cx="335" cy="70" r="14" fill="#FFD166"/>
<rect x="0" y="198" width="400" height="27" fill="#1a1640"/><rect x="0" y="196" width="400" height="2.5" fill="#35D9F2"/>
<circle cx="205" cy="110" r="90" fill="url(#art-scoop-stack-glow)"/>
<g transform="rotate(9 200 180)">
<path d="M178 158 L222 158 L202 214 L198 214 Z" fill="url(#art-scoop-stack-cone)"/>
<path d="M184 166 L216 200 M194 160 L222 186 M216 166 L184 200 M206 160 L180 186" stroke="#6e3c14" stroke-opacity="0.6" stroke-width="1.5"/>
<rect x="175" y="153" width="50" height="8" rx="4" fill="#d48a3c"/>
<circle cx="201" cy="140" r="21" fill="#F472B6"/><path d="M180 146 q5 9 10 3 q5 9 11 2 q6 8 11 1 q5 8 9 -6" fill="#F472B6"/>
<circle cx="207" cy="106" r="21" fill="#FFF1D6"/><path d="M186 112 q5 9 10 3 q5 9 11 2 q6 8 11 1 q5 8 9 -6" fill="#FFF1D6"/>
<circle cx="199" cy="72" r="21" fill="#A3E635"/><path d="M178 78 q5 9 10 3 q5 9 11 2 q6 8 11 1 q5 8 9 -6" fill="#A3E635"/>
<circle cx="209" cy="38" r="21" fill="#4D8DFF"/><path d="M188 44 q5 9 10 3 q5 9 11 2 q6 8 11 1 q5 8 9 -6" fill="#4D8DFF"/>
<g fill="#ffffff" fill-opacity="0.55"><ellipse cx="194" cy="131" rx="6" ry="3" transform="rotate(-30 194 131)"/><ellipse cx="200" cy="97" rx="6" ry="3" transform="rotate(-30 200 97)"/><ellipse cx="192" cy="63" rx="6" ry="3" transform="rotate(-30 192 63)"/><ellipse cx="202" cy="29" rx="6" ry="3" transform="rotate(-30 202 29)"/></g>
<g fill="#5e3a1a" fill-opacity="0.6"><circle cx="202" cy="104" r="1.4"/><circle cx="212" cy="110" r="1.4"/><circle cx="208" cy="98" r="1.2"/></g>
<g fill="#2a4a0a" fill-opacity="0.7"><rect x="192" y="70" width="5" height="3"/><rect x="204" y="76" width="5" height="3"/><rect x="200" y="64" width="5" height="3"/></g>
<path d="M209 17 q6 -12 14 -14" stroke="#3f7d1e" stroke-width="2.5" fill="none"/><circle cx="210" cy="18" r="8" fill="#e8264f"/>
</g>
<g transform="translate(78 92) rotate(-16)"><circle r="19" fill="#FFD166"/><path d="M-19 5 q5 8 9 3 q5 8 10 2 q5 7 10 1 q5 7 9 -5" fill="#FFD166"/><path d="M-12 -14 l20 30 M-2 -18 l20 30" stroke="#ff8c28" stroke-opacity="0.5" stroke-width="3"/></g>
<g transform="translate(318 140) rotate(12)"><circle r="17" fill="#8B5CF6"/><path d="M-17 4 q4 7 8 3 q5 7 9 2 q4 6 9 1 q4 6 8 -5" fill="#8B5CF6"/><circle cx="-5" cy="-4" r="3" fill="none" stroke="#e6d7ff" stroke-width="1.5"/><circle cx="6" cy="2" r="2.5" fill="none" stroke="#e6d7ff" stroke-width="1.5"/></g>
<path d="M78 120 v18 M318 166 v14" stroke="#ffffff" stroke-opacity="0.25" stroke-width="3" stroke-dasharray="3 5"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="70" y="186" font-size="22" fill="#A3E635">x2.5</text><text x="330" y="188" font-size="13" fill="#FFD166" letter-spacing="1.5">SERVE</text></g>
<rect x="296" y="173" width="68" height="22" rx="11" fill="none" stroke="#FFD166" stroke-width="2"/>`
  };
