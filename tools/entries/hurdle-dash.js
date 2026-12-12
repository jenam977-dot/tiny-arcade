'use strict';
// Page data for Hurdle Dash. See tools/new-games.js for the fields.
module.exports = {
    slug: 'hurdle-dash', title: 'Hurdle Dash', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'action'], v: '20261212-b3',
    desc: 'Tap on the peak of every stride, jump the hurdles and outrun the gold and silver ghosts in a neon sprint.',
    meta: 'Hurdle Dash: a sprint hurdles race against two ghost rivals. Tap when the stride meter peaks to build speed, hold or swipe up to jump, win medals to reach longer races with tighter hurdles, or run today\'s track. Free in your browser.',
    intro: 'Tap when the stride meter hits the <strong>peak</strong> to push off. Early or late taps cost speed. <strong>Hold or swipe up</strong> to jump the hurdles. Beat the bronze time to reach the next race; beat the ghosts for silver and gold.',
    hint: 'Phone or mouse: tap to stride, hold or swipe up to jump. Keys: Space to stride, Up or W to jump.',
    modes: true,
    stats: [{ id: 'race', label: 'Race', init: 1 }, { id: 'golds', label: 'Golds', init: 0 }],
    howIntro: 'A side-on sprint over hurdles. Two ghost runners in the lanes behind you run the gold and silver times, and a bronze line chases you from the start. Finish ahead of the bronze line to win a medal and move on to a longer race.',
    how: [
      '<strong>Stride:</strong> the bar at the bottom fills once per stride. Tap when the needle reaches the gold <strong>PEAK</strong> mark for a perfect push. The green band around it is a good push. Taps far before or after the peak, or no tap at all, lose speed.',
      '<strong>Rhythm:</strong> the beat is set by your speed, so it gets quicker as you speed up. Tapping early never makes you faster.',
      '<strong>Jump:</strong> hold your tap, or swipe up, to jump. The shaded patch before each hurdle shows where to take off at your current speed: it turns green when you are in it. A jump pressed in the air happens the moment you land.',
      '<strong>Hurdles:</strong> clear one cleanly for bonus points. Clip it and you lose some speed and the screen shakes. Run straight into it and you fall.',
      '<strong>Medals:</strong> the gold ghost runs the gold time and the silver ghost the silver time. Finish before the bronze line for bronze. Every race is first run by a test runner, and the medal times are set from its time, so gold is always reachable.',
      '<strong>Score:</strong> your medal, plus points for every hundredth of a second you finish under the bronze time, plus clean hurdles and perfect strides.',
      '<strong>Keyboard:</strong> <kbd>Space</kbd> (or <kbd>→</kbd>, <kbd>D</kbd>) to stride, <kbd>↑</kbd> or <kbd>W</kbd> to jump.',
      '<strong>Endless</strong> strings races together: 60 m first, 20 m longer each time up to 200 m, with closer hurdles and tighter medal times. <strong>Today\'s run</strong> is one 200 m track, the same for everyone for the day.'
    ],
    art: `<defs><linearGradient id="art-hurdle-dash-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="1" stop-color="#171d3a"/></linearGradient>
<linearGradient id="art-hurdle-dash-track" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1548"/><stop offset="1" stop-color="#2d1d66"/></linearGradient>
<linearGradient id="art-hurdle-dash-smear" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#35D9F2" stop-opacity="0"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0.5"/></linearGradient>
<radialGradient id="art-hurdle-dash-light"><stop offset="0" stop-color="#4D8DFF" stop-opacity="0.5"/><stop offset="1" stop-color="#4D8DFF" stop-opacity="0"/></radialGradient>
<radialGradient id="art-hurdle-dash-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.45"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-hurdle-dash-sky)"/>
<circle cx="30" cy="16" r="80" fill="url(#art-hurdle-dash-light)"/><circle cx="372" cy="16" r="80" fill="url(#art-hurdle-dash-light)"/>
<g fill="#8B5CF6" fill-opacity="0.45"><rect x="12" y="44" width="4" height="5"/><rect x="34" y="56" width="4" height="5"/><rect x="58" y="46" width="4" height="5"/><rect x="82" y="60" width="4" height="5"/><rect x="108" y="50" width="4" height="5"/><rect x="134" y="62" width="4" height="5"/><rect x="160" y="46" width="4" height="5"/><rect x="186" y="58" width="4" height="5"/><rect x="214" y="48" width="4" height="5"/><rect x="242" y="60" width="4" height="5"/><rect x="270" y="50" width="4" height="5"/><rect x="298" y="62" width="4" height="5"/><rect x="324" y="46" width="4" height="5"/><rect x="352" y="58" width="4" height="5"/><rect x="380" y="48" width="4" height="5"/></g>
<g fill="#F472B6" fill-opacity="0.45"><rect x="22" y="72" width="4" height="5"/><rect x="66" y="78" width="4" height="5"/><rect x="118" y="74" width="4" height="5"/><rect x="172" y="80" width="4" height="5"/><rect x="230" y="74" width="4" height="5"/><rect x="288" y="80" width="4" height="5"/><rect x="344" y="72" width="4" height="5"/></g>
<g fill="#ffffff"><circle cx="96" cy="66" r="2.2"/><circle cx="256" cy="54" r="2.6"/><circle cx="318" cy="76" r="1.8"/></g>
<rect x="0" y="88" width="400" height="14" fill="#0a0d1c"/><rect x="0" y="100" width="400" height="2" fill="#8B5CF6" fill-opacity="0.8"/>
<rect x="0" y="102" width="400" height="123" fill="url(#art-hurdle-dash-track)"/>
<g stroke="#F4F7FF" stroke-opacity="0.45" stroke-width="1.5"><path d="M0 102h400M0 132h400M0 168h400M0 214h400"/></g>
<path d="M70 214 L117 102" stroke="#F4F7FF" stroke-opacity="0.15" stroke-width="2"/>
<g opacity="0.55"><g stroke="#C9D3FF" stroke-width="1.4"><path d="M146 129v-14M152 106v-12M262 129v-14M268 106v-12"/></g>
<path d="M146 115 L152 94 L152 97 L146 118z M262 115 L268 94 L268 97 L262 118z" fill="#fff0f7" stroke="#F472B6" stroke-width="1.2"/></g>
<g opacity="0.75"><g stroke="#C9D3FF" stroke-width="1.6"><path d="M118 164v-19M126 136v-17M330 164v-19M338 136v-17"/></g>
<path d="M118 145 L126 119 L126 123 L118 149z M330 145 L338 119 L338 123 L330 149z" fill="#fff0f7" stroke="#F472B6" stroke-width="1.4"/></g>
<g fill="none" stroke="#FFD166" stroke-opacity="0.7" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M312 92 L326 70 M312 92 L326 102 L322 116 M312 92 L298 100 L290 112 M326 70 L338 80 L346 74 M326 70 L314 76 L306 70"/></g>
<circle cx="330" cy="62" r="5.5" fill="#FFD166" fill-opacity="0.75"/>
<g fill="none" stroke="#C9D3FF" stroke-opacity="0.6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M70 124 L84 98 M70 124 L86 134 L84 150 M70 124 L56 134 L44 140 M84 98 L98 108 L106 102 M84 98 L72 106 L64 100"/></g>
<circle cx="88" cy="89" r="6" fill="#C9D3FF" fill-opacity="0.65"/>
<g stroke="#C9D3FF" stroke-width="2.2"><path d="M200 210v-28M214 176v-26M300 210v-28M314 176v-26"/></g>
<path d="M200 182 L214 150 M300 182 L314 150" stroke="#F472B6" stroke-width="12" stroke-opacity="0.3" stroke-linecap="round"/>
<path d="M200 182 L214 150 L214 157 L200 189z M300 182 L314 150 L314 157 L300 189z" fill="#fff0f7" stroke="#F472B6" stroke-width="2"/>
<path d="M202.6 176 L206.8 166.4 L206.8 173.4 L202.6 183z M208.2 163.2 L212.4 153.6 L212.4 160.6 L208.2 170.2z M302.6 176 L306.8 166.4 L306.8 173.4 L302.6 183z M308.2 163.2 L312.4 153.6 L312.4 160.6 L308.2 170.2z" fill="#F472B6"/>
<rect x="84" y="116" width="100" height="22" fill="url(#art-hurdle-dash-smear)"/>
<circle cx="200" cy="124" r="62" fill="url(#art-hurdle-dash-glow)"/>
<g fill="none" stroke="#35D9F2" stroke-opacity="0.3" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"><path d="M190 135 L210 108 M190 135 L222 130 L252 126 M190 135 L164 138 L182 152 M210 108 L230 114 L246 120 M210 108 L194 98 L180 102"/></g>
<g fill="none" stroke="#EAFCFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"><path d="M190 135 L210 108 M190 135 L222 130 L252 126 M190 135 L164 138 L182 152 M210 108 L230 114 L246 120 M210 108 L194 98 L180 102"/></g>
<circle cx="218" cy="97" r="8.5" fill="#EAFCFF"/><path d="M211 94 a8.5 8.5 0 0 1 15 -2" stroke="#F472B6" stroke-width="2.5" fill="none"/>
<g fill="#B9A8FF" fill-opacity="0.8"><circle cx="150" cy="204" r="3"/><circle cx="138" cy="199" r="2.3"/><circle cx="126" cy="205" r="1.8"/><circle cx="114" cy="200" r="1.4"/></g>
<g stroke="#35D9F2" stroke-opacity="0.45" stroke-width="1.5"><path d="M10 190h70M24 160h50M340 196h52"/></g>
<rect x="18" y="14" width="124" height="12" rx="6" fill="#141936" stroke="#8B5CF6" stroke-width="1.5"/>
<rect x="88" y="14" width="26" height="12" fill="#FFD166" fill-opacity="0.35"/>
<rect x="18" y="14" width="86" height="12" rx="6" fill="#35D9F2" fill-opacity="0.9"/>
<rect x="100" y="10" width="3" height="20" fill="#FFD166"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="end"><text x="388" y="30" font-size="22" fill="#ffffff">9.84</text><text x="388" y="44" font-size="9" fill="#FFD166" letter-spacing="1.5">GOLD</text></g>`
  };
