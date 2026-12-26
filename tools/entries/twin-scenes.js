'use strict';
// Page data for Twin Scenes. See tools/new-games.js for the fields.
module.exports = {
    slug: 'twin-scenes', title: 'Twin Scenes', tag: 'Brain', tagClass: '', category: 'brain', v: '20261226-b10',
    desc: 'Two night scenes, a few sneaky differences. Tap each one before the timer runs out; every scene is drawn new.',
    meta: 'Twin Scenes: a spot the difference game with freshly drawn night scenes every round. A harbour, a night market, a rooftop garden and a space station hide colour changes, missing, moved, flipped, resized and blinking objects. Free in your browser.',
    intro: 'Two pictures, almost the same. Tap <strong>each difference</strong> in either picture before the timer runs out. A wrong tap costs 3 seconds; a hint costs 5. Clear nine scenes to reach the Festival Night.',
    hint: 'Phone or mouse: tap a difference in either picture. Keys: arrows move the circle, Space taps, H for a hint.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: '1/9' }, { id: 'found', label: 'Found', init: '0/3' }],
    howIntro: 'Each scene is drawn by the game from parts, so no two rounds are the same. The top and bottom pictures match except for a set number of differences.',
    how: [
      '<strong>Tap</strong> a difference in either picture. A green ring marks it in both. A moved object counts at its old spot or its new one.',
      '<strong>Timer:</strong> each scene has its own time. A wrong tap costs <strong>3 seconds</strong>. When the bar runs out, the run ends and the missed differences are circled.',
      '<strong>Kinds of difference</strong> arrive one at a time: a colour change, a missing object, a moved object, a flipped object, a size change, and a blinker that fades in and out in one picture.',
      '<strong>Hint:</strong> the button under the pictures lights up the area around one difference, for 5 seconds of your time.',
      '<strong>Bonus:</strong> time left pays points, doubled if you finish before the halfway mark on the bar (Swift). No wrong taps and no hints adds a Flawless bonus. Quick finds in a row build a streak up to x5.',
      '<strong>Stages:</strong> nine scenes lead to the grand Festival Night with 8 differences. Clear it to win, then Encore scenes get busier and faster.',
      '<strong>Fair scenes:</strong> before a scene appears, the game checks that every difference is large enough to see, that no two sit in the same spot, and that no objects overlap.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the circle in the lower picture, <kbd>Space</kbd> taps, <kbd>H</kbd> asks for a hint.',
      '<strong>Today\'s run</strong> gives everyone the same scenes and differences for the day.'
    ],
    art: `<defs><linearGradient id="art-twin-scenes-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0f2e"/><stop offset="1" stop-color="#241748"/></linearGradient>
<linearGradient id="art-twin-scenes-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1a3c"/><stop offset="1" stop-color="#050816"/></linearGradient>
<radialGradient id="art-twin-scenes-moon"><stop offset="0" stop-color="#fff1c9" stop-opacity="0.5"/><stop offset="1" stop-color="#fff1c9" stop-opacity="0"/></radialGradient>
<radialGradient id="art-twin-scenes-lamp"><stop offset="0" stop-color="#f472b6" stop-opacity="0.7"/><stop offset="1" stop-color="#f472b6" stop-opacity="0"/></radialGradient>
<g id="art-twin-scenes-pic"><rect width="186" height="205" rx="12" fill="url(#art-twin-scenes-sky)"/>
<rect y="118" width="186" height="87" fill="url(#art-twin-scenes-sea)"/>
<path d="M0 118V96h14v-14h12v20h10V88h16v30h8v-20h14v20h12V92h18v26h10v-16h12v16h14v-24h12v24h12" fill="#141a36"/>
<rect y="112" width="186" height="8" fill="#2a1e2e"/>
<circle cx="150" cy="34" r="30" fill="url(#art-twin-scenes-moon)"/><circle cx="150" cy="34" r="11" fill="#fff1c9"/>
<g fill="#dfe8ff"><circle cx="20" cy="22" r="1.2"/><circle cx="64" cy="14" r="1"/><circle cx="104" cy="30" r="1.3"/><circle cx="40" cy="52" r="1"/><circle cx="120" cy="60" r="1"/></g>
<path d="M34 104h4v-34h-4z" fill="#dfe6ff"/><path d="M30 112l3-42h10l3 42z" fill="#dfe6ff"/><path d="M31 100h14v-8H32zM33 82h10v-6h-9z" fill="#35d9f2"/><rect x="33" y="62" width="10" height="8" fill="#fff1b8"/><path d="M31 62h14l-7-9z" fill="#35d9f2"/>
<g stroke="#8fb8ff" stroke-opacity="0.3" stroke-width="1.5"><path d="M16 140h24M90 152h30M40 170h22M120 182h28"/></g>
<path d="M58 160h58l-10 16H68z" fill="#4d8dff" stroke="#070812" stroke-width="2"/><path d="M84 159V118l26 41z" fill="#eef1ff" stroke="#070812" stroke-width="1.5"/>
<g transform="translate(150 98)"><circle r="12" fill="url(#art-twin-scenes-lamp)"/></g></g></defs>
<rect width="400" height="225" fill="#080A12"/>
<use href="#art-twin-scenes-pic" x="10" y="10"/>
<use href="#art-twin-scenes-pic" x="204" y="10"/>
<rect x="10" y="10" width="186" height="205" rx="12" fill="none" stroke="#35d9f2" stroke-width="2.5"/>
<rect x="204" y="10" width="186" height="205" rx="12" fill="none" stroke="#f472b6" stroke-width="2.5"/>
<path d="M262 170h58l-10 16h-38z" fill="#f472b6" stroke="#070812" stroke-width="2"/>
<path d="M138 160l10 -6 10 6v14h-20z" fill="#ffd166" stroke="#070812" stroke-width="2"/>
<path d="M44 30l12 -6 -2 8 10 2-12 4z" fill="#a3e635" stroke="#070812" stroke-width="1.2"/>
<path d="M278 32l-12 -6 2 8 -10 2 12 4z" fill="#a3e635" stroke="#070812" stroke-width="1.2"/>
<g fill="none" stroke-width="4"><circle cx="291" cy="176" r="38" stroke="#070812" stroke-opacity="0.7"/><circle cx="291" cy="176" r="38" stroke="#a3e635" stroke-width="3"/>
<circle cx="268" cy="34" r="20" stroke="#070812" stroke-opacity="0.7"/><circle cx="268" cy="34" r="20" stroke="#a3e635" stroke-width="3"/>
<circle cx="342" cy="166" r="22" stroke="#ffd166" stroke-width="3" stroke-dasharray="7 5"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><rect x="164" y="98" width="72" height="30" rx="15" fill="#080A12" stroke="#ffd166" stroke-width="2"/><text x="200" y="119" font-size="17" fill="#ffd166">2 / 3</text></g>`
  };
