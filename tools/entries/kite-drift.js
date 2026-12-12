'use strict';
// Page data for Kite Drift. See tools/new-games.js for the fields.
module.exports = {
    slug: 'kite-drift', title: 'Kite Drift', tag: 'Casual', tagClass: '', category: 'casual', v: '20261212-b3',
    desc: 'Hold to pull your kite up into the night wind and let go to drift. Follow the lanterns, grow a long tail and dodge the birds.',
    meta: 'Kite Drift: a calm one touch kite game over a glowing night city. Hold to pull the string, let go to drift, ride the wind streams, collect lanterns to grow your tail and dodge birds and power lines. Free in your browser.',
    intro: 'You fly a kite on a string over a night city. <strong>Hold</strong> to pull the string and the kite climbs into the wind. <strong>Let go</strong> and it drifts down and out. Collect lanterns, and keep clear of birds and power lines.',
    hint: 'Phone: hold anywhere, let go to drift. Mouse: hold the button. Keys: hold Space, W or the up arrow.',
    modes: true,
    stats: [{ id: 'dist', label: 'Distance', init: '0 m' }, { id: 'tail', label: 'Tail', init: 0 }],
    howIntro: 'Your kite is tied to a string held by someone walking across the rooftops, so it always swings on an arc around their hand. High up it sits right above them, low down it flies far ahead.',
    how: [
      '<strong>Hold</strong> anywhere on the game, or hold <kbd>Space</kbd>, <kbd>W</kbd> or <kbd>↑</kbd>, to pull the string: the kite climbs up and back toward the flyer. <strong>Let go</strong> and the wind carries it down and forward.',
      '<strong>Lanterns</strong> float along a safe line through the sky. Every 3 lanterns in a row add a bow to your tail, and each bow raises your score multiplier. Miss one and the row starts again.',
      '<strong>Your tail is a shield.</strong> If a bird or a power line hits the kite, it tears off the whole tail but the kite flies on. Get hit with no tail and the kite comes down.',
      '<strong>Wind streams</strong> show as soft flowing bands. Blue ones push the kite forward and down its arc, violet ones push it back and up.',
      '<strong>Power lines</strong> stand on pylons, so you always pass over them. Pink arrows at the right edge show where birds and pylons are about to come in.',
      '<strong>Stars</strong> sit at the high points of the lantern line and are worth five times a lantern. A close pass by a bird gives a small bonus too.',
      '<strong>Score:</strong> one point per metre, plus lanterns, stars and close calls times your multiplier. The farther you fly, the faster the city scrolls and the busier the sky gets.',
      '<strong>Fair skies:</strong> the course is laid out around a guide kite that flies with exactly your physics, so there is always a way through.',
      '<strong>Today\'s run</strong> is one fixed 1500 m course for everyone today. Reach the finish lanterns for a bonus.'
    ],
    art: `<defs><linearGradient id="art-kite-drift-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080A12"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#2a1a40"/></linearGradient>
<radialGradient id="art-kite-drift-moon"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-kite-drift-lamp"><stop offset="0" stop-color="#FFD166" stop-opacity="0.8"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-kite-drift-kglow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.5"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-kite-drift-sky)"/>
<g fill="#dfe8ff"><circle cx="40" cy="30" r="1.2"/><circle cx="120" cy="18" r="1"/><circle cx="180" cy="44" r="1.3"/><circle cx="250" cy="22" r="1"/><circle cx="300" cy="60" r="1.1"/><circle cx="90" cy="70" r="0.9"/><circle cx="210" cy="88" r="1"/></g>
<circle cx="345" cy="45" r="46" fill="url(#art-kite-drift-moon)"/><circle cx="345" cy="45" r="17" fill="#fff4d6"/>
<path d="M0 225V160h22v-22h18v30h20v-44h26v54h14v-28h30v38h16v-60h24v48h18v-20h28v40h20v-52h22v36h18v-26h30v44h14v-34h28v20h24v73z" fill="#121733"/>
<g fill="#FFD166" fill-opacity="0.55"><rect x="28" y="146" width="3" height="4"/><rect x="66" y="132" width="3" height="4"/><rect x="72" y="150" width="3" height="4"/><rect x="134" y="158" width="3" height="4"/><rect x="168" y="120" width="3" height="4"/><rect x="236" y="146" width="3" height="4"/><rect x="310" y="152" width="3" height="4"/></g>
<g fill="#35D9F2" fill-opacity="0.5"><rect x="46" y="160" width="3" height="4"/><rect x="176" y="140" width="3" height="4"/><rect x="262" y="132" width="3" height="4"/><rect x="352" y="170" width="3" height="4"/></g>
<rect x="0" y="100" width="400" height="34" fill="#35D9F2" fill-opacity="0.07"/>
<g stroke="#35D9F2" stroke-opacity="0.55" stroke-width="2" fill="none" stroke-linecap="round"><path d="M20 110q14-3 28 0M90 124q14-3 28 0M160 108q14-3 28 0M300 120q14-3 28 0M360 110q14-3 28 0"/><path d="M44 106l4 4-4 4M114 120l4 4-4 4M184 104l4 4-4 4M324 116l4 4-4 4"/></g>
<path d="M300 225L306 128h6l6 97z" fill="#171233" stroke="#8B5CF6" stroke-opacity="0.6"/>
<path d="M309 128Q350 150 400 140" fill="none" stroke="#F472B6" stroke-opacity="0.4" stroke-width="6"/><path d="M309 128Q350 150 400 140" fill="none" stroke="#ffd1e8" stroke-width="1.8"/>
<circle cx="309" cy="125" r="4" fill="#F472B6"/>
<path d="M0 214h400v11H0z" fill="#05060c"/><path d="M0 214h400" stroke="#8B5CF6" stroke-opacity="0.6"/>
<g fill="#0a0c18"><circle cx="38" cy="187" r="5"/><path d="M34 192h8l2 14 4 8h-4l-4-7-3 7h-4l3-8z"/></g>
<path d="M44 196Q120 150 212 92" fill="none" stroke="#e8fbff" stroke-opacity="0.75" stroke-width="1.2"/>
<path d="M150 150Q200 120 236 112Q280 102 330 94" fill="none" stroke="#FFD166" stroke-opacity="0.25" stroke-dasharray="3 7" stroke-width="2"/>
<circle cx="150" cy="150" r="16" fill="url(#art-kite-drift-lamp)"/><ellipse cx="150" cy="150" rx="6" ry="7" fill="#ff9f43"/><ellipse cx="150" cy="151" rx="3.5" ry="4.5" fill="#FFD166"/>
<circle cx="280" cy="104" r="16" fill="url(#art-kite-drift-lamp)"/><ellipse cx="280" cy="104" rx="6" ry="7" fill="#ff9f43"/><ellipse cx="280" cy="105" rx="3.5" ry="4.5" fill="#FFD166"/>
<circle cx="335" cy="94" r="14" fill="url(#art-kite-drift-lamp)"/><ellipse cx="335" cy="94" rx="5" ry="6" fill="#ff9f43"/><ellipse cx="335" cy="95" rx="3" ry="4" fill="#FFD166"/>
<circle cx="212" cy="80" r="44" fill="url(#art-kite-drift-kglow)"/>
<g transform="translate(212 78) rotate(-8)"><path d="M0-30L-20-7 0 0z" fill="#8B5CF6"/><path d="M0-30L20-7 0 0z" fill="#F472B6"/><path d="M-20-7L0 24 0 0z" fill="#4D8DFF"/><path d="M20-7L0 24 0 0z" fill="#35D9F2"/><path d="M0-30L20-7 0 24-20-7z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M0-30V24M-20-7H20" stroke="#080A12" stroke-opacity="0.5" stroke-width="1.5"/></g>
<path d="M215 102q12 10 26 14t26 18 22 22" fill="none" stroke="#F472B6" stroke-opacity="0.8" stroke-width="1.6"/>
<g><path d="M228 111l-6-4v8zM228 111l6-4v8z" fill="#F472B6"/><path d="M254 124l-6-4v8zM254 124l6-4v8z" fill="#FFD166"/><path d="M272 140l-6-4v8zM272 140l6-4v8z" fill="#35D9F2"/><path d="M287 156l-6-4v8zM287 156l6-4v8z" fill="#F472B6"/></g>
<g transform="translate(118 70)"><path d="M-13 1q7-5 11-2q-4-9-13-5q11-8 18 4q5-10 13-5q-7 2-10 8q-9 4-19 0z" fill="#1d1233" stroke="#F472B6" stroke-width="1.6" stroke-linejoin="round"/><circle cx="-8" cy="0" r="1.4" fill="#ffd1e8"/></g>
<g fill="#e8fbff"><path d="M372 70l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z"/></g>`
  };
