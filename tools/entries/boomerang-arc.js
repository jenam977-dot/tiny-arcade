'use strict';
// Page data for Glowrang. See tools/new-games.js for the fields.
module.exports = {
    slug: 'boomerang-arc', title: 'Glowrang', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261226-b9',
    desc: 'Throw a glowing boomerang that loops out and comes home, ring crystal chimes both ways and catch it at your hand.',
    meta: 'Glowrang: a boomerang throwing game. Curve your throw through fields of crystal chimes, score double on the way back, catch it as it returns and beat twelve stages up to the Great Bell. Free in your browser.',
    intro: 'Your boomerang flies out, turns and <strong>comes home</strong>. <strong>Touch</strong> where it should turn, <strong>slide sideways</strong> to swing it wide, let go to throw. Chimes hit on the way back score <strong>x2</strong>. Tap as it reaches your hand to catch it, or it is lost.',
    hint: 'Phone or mouse: touch where it should turn, slide sideways to curve, let go to throw, tap to catch. Keys: arrows aim, A and D curve, Space throws and catches.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: '1 / 12' }, { id: 'rangs', label: 'Boomerangs', init: 3 }],
    howIntro: 'Each stage is a night field of crystal chimes with a goal and a number of throws. Clear the goal before the throws run out, and catch every boomerang that comes home.',
    how: [
      '<strong>Throw:</strong> touch or click the spot where the boomerang should turn. A dotted line shows the whole flight: blue on the way out, pink on the way home.',
      '<strong>Curve:</strong> keep holding and slide left or right to swing the throw out wide. Slide down to the ground to cancel.',
      '<strong>Double:</strong> chimes hit on the way home score x2, and every extra chime in one throw is worth more. Hit chimes on the way out and on the way back for a Double bonus.',
      '<strong>Catch:</strong> tap anywhere as the boomerang reaches the green ring at your hand. Tapping much too early fumbles for a moment. Miss it and that boomerang is lost; you have three, and clearing a stage gives one back.',
      '<strong>Risk:</strong> a wide swing reaches more chimes, but it comes home faster and hovers for less time. The catch meter shows how hard the catch will be.',
      '<strong>New things</strong> arrive one at a time: gold chimes, drifting chimes, stone walls that knock it back, wind, shielded chimes that must be hit on their open side, and a second boomerang.',
      '<strong>Final arena:</strong> stage 12 is the Great Bell behind spinning plates. Ring it to beat the game, then keep going in Encore stages.',
      '<strong>Fair fields:</strong> before a stage appears, the game searches throws with the same flight rules and only keeps fields it can clear within your throws.',
      '<strong>Keyboard:</strong> arrows move the aim point, <kbd>A</kbd> and <kbd>D</kbd> curve, <kbd>Space</kbd> throws and catches.',
      '<strong>Today\'s run</strong> gives everyone the same fields for the day.'
    ],
    art: `<defs><radialGradient id="art-boomerang-arc-bg" cx="0.5" cy="0.9" r="0.95"><stop offset="0" stop-color="#1d2a5c"/><stop offset="1" stop-color="#060914"/></radialGradient>
<radialGradient id="art-boomerang-arc-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.8"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-boomerang-arc-moon"><stop offset="0" stop-color="#fff1d6" stop-opacity="0.45"/><stop offset="1" stop-color="#fff1d6" stop-opacity="0"/></radialGradient>
<linearGradient id="art-boomerang-arc-chime" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#35D9F2"/><stop offset="1" stop-color="#0b1430"/></linearGradient>
<linearGradient id="art-boomerang-arc-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#FFD166"/><stop offset="1" stop-color="#4a2e08"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-boomerang-arc-bg)"/>
<circle cx="335" cy="44" r="46" fill="url(#art-boomerang-arc-moon)"/><circle cx="335" cy="44" r="13" fill="#f6ecd6"/>
<g fill="#dfe8ff"><circle cx="40" cy="30" r="1.2"/><circle cx="120" cy="18" r="1"/><circle cx="210" cy="36" r="1.3"/><circle cx="280" cy="14" r="1"/><circle cx="380" cy="96" r="1.1"/><circle cx="20" cy="88" r="1"/></g>
<path d="M0 190 Q60 168 120 182 T240 176 T400 170 V225 H0Z" fill="#0f2342"/>
<path d="M0 204 Q80 192 160 200 T400 196 V225 H0Z" fill="#0b1424"/>
<path d="M200 200 C150 150 70 120 86 70 C100 30 170 50 200 100 C230 150 300 130 314 80 C326 40 250 40 230 90" fill="none" stroke="#35D9F2" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" stroke-opacity="0.85"/>
<path d="M200 200 C250 160 300 140 314 80" fill="none" stroke="#F472B6" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" stroke-opacity="0.85"/>
<g transform="translate(100 52) rotate(-8)"><path d="M0 -20 L11 -7 L11 7 L0 20 L-11 7 L-11 -7Z" fill="url(#art-boomerang-arc-chime)" stroke="#35D9F2" stroke-width="2"/></g>
<g transform="translate(168 112) rotate(6)"><path d="M0 -17 L9 -6 L9 6 L0 17 L-9 6 L-9 -6Z" fill="url(#art-boomerang-arc-chime)" stroke="#B79CFF" stroke-width="2"/></g>
<g transform="translate(300 116) rotate(-5)"><path d="M0 -17 L9 -6 L9 6 L0 17 L-9 6 L-9 -6Z" fill="url(#art-boomerang-arc-gold)" stroke="#FFD166" stroke-width="2"/></g>
<path d="M330 92 A26 26 0 0 1 336 128" fill="none" stroke="#9fc6ff" stroke-width="4" stroke-linecap="round"/>
<g fill="#ffffff" fill-opacity="0.9"><circle cx="190" cy="98" r="2"/><circle cx="150" cy="124" r="2.4"/><circle cx="182" cy="130" r="1.6"/></g>
<circle cx="238" cy="70" r="28" fill="url(#art-boomerang-arc-glow)"/>
<g transform="translate(238 70) rotate(-24)"><path d="M-20 -12 Q-3 -8 4 5 Q-5 -1 -21 -4Z M20 -12 Q3 -8 -4 5 Q5 -1 21 -4Z" fill="#ffffff" stroke="#35D9F2" stroke-width="2.5" stroke-linejoin="round"/></g>
<g><ellipse cx="200" cy="216" rx="18" ry="4" fill="#000" fill-opacity="0.4"/><path d="M192 190 L208 190 L215 214 L185 214Z" fill="#5a3fc4" stroke="#b39bff" stroke-width="1.5"/><circle cx="200" cy="181" r="9" fill="#1a2148" stroke="#8fa6ff" stroke-width="1.5"/><rect x="194" y="178" width="12" height="4" rx="2" fill="#35D9F2"/><path d="M204 192 Q212 186 210 174" fill="none" stroke="#4b3aa8" stroke-width="4" stroke-linecap="round"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="96" y="104" font-size="13" fill="#F472B6">x2</text></g>`
  };
