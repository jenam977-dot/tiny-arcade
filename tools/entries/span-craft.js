'use strict';
// Page data for Span Craft. See tools/new-games.js for the fields.
module.exports = {
  slug: 'span-craft', title: 'Span Craft', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'strategy'], v: '20261225-b8',
  desc: 'Drag beams across a gap, press Test and watch your bridge flex green, amber, red as a cart rolls over. Cheaper bridges win more stars.',
  meta: 'Span Craft: a bridge building physics puzzle. Drag wood, steel and cable beams between joints within a budget, test your truss as a cart and a heavy truck drive across, and build twenty bridges up to the Great Span. Free in your browser.',
  intro: 'Get the cart across the gap. <strong>Drag</strong> from a glowing joint to build road and supports, keep under the <strong>budget</strong>, then press <strong>TEST</strong>. Beams glow green, amber and red as they strain, and snap if they are too weak. A cart in the river costs one of 3 lives.',
  hint: 'Phone or mouse: drag from a joint to build, tap a beam to remove it, then press TEST. Keys: arrows move, Space builds from joint to joint, 1-4 pick a material, T tests, X undoes.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Level', init: 1 }, { id: 'stars', label: 'Stars', init: 0 }],
  howIntro: 'Every level is a gap with a few bolted joints on the cliffs. You build the bridge; the simulation decides whether it holds.',
  how: [
    '<strong>Build:</strong> drag from any joint to a point up to a few squares away. The cart only drives on <strong>road</strong>; everything else holds the road up. Tap a beam to remove it, or press <strong>Undo</strong>.',
    '<strong>Test:</strong> the bridge settles under its own weight, then the cart drives over. Watch the colours: green is easy, amber is working hard, red is close to snapping.',
    '<strong>Materials:</strong> wood is cheap, steel is twice as strong and reaches further, cables are cheap and long but can only pull, so hang the road from towers with them.',
    '<strong>Stars:</strong> cross the gap for one star. Build at or under the silver price for two and the gold price for three. Money you do not spend becomes points, and a first-try crossing pays 1.5 times.',
    '<strong>Lives:</strong> a cart in the river costs one of 3 lives. If the bridge breaks before the cart rolls on, it stays home and you lose nothing. A stage with no lost cart gives a life back.',
    '<strong>Stages:</strong> Timber Creek, Iron Ravine (steel and a heavy truck), Cable Canyon and Ship Lane, where a tall ship needs clear water. Level 20 is the Great Span. After it, Encore spans remix old gaps with tighter budgets.',
    '<strong>Hint:</strong> shows one bridge that works as dashed lines. A level built with the hint scores one star.',
    '<strong>Fair levels:</strong> every level ships with a reference bridge at its gold price that this same simulation carries across, checked again for every mirrored and Encore layout.',
    '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the cursor, <kbd>Space</kbd> starts a beam at a joint and places it, <kbd>1</kbd> to <kbd>4</kbd> pick a material, <kbd>X</kbd> undoes, <kbd>R</kbd> removes a beam at the cursor, <kbd>T</kbd> or <kbd>Enter</kbd> tests, <kbd>H</kbd> shows the hint.',
    '<strong>Today\'s run</strong> shuffles and mirrors the gaps the same way for everyone today.'
  ],
  art: `<defs><linearGradient id="art-span-craft-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f24"/><stop offset="0.7" stop-color="#1a1436"/><stop offset="1" stop-color="#080a12"/></linearGradient>
<radialGradient id="art-span-craft-moon" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe9c9" stop-opacity="0.55"/><stop offset="1" stop-color="#ffe9c9" stop-opacity="0"/></radialGradient>
<linearGradient id="art-span-craft-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d3a52"/><stop offset="1" stop-color="#061520"/></linearGradient>
<filter id="art-span-craft-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter></defs>
<rect width="400" height="225" fill="url(#art-span-craft-sky)"/>
<circle cx="318" cy="46" r="40" fill="url(#art-span-craft-moon)"/><circle cx="318" cy="46" r="10" fill="#f6efe2"/>
<g fill="#dbe6ff"><circle cx="40" cy="30" r="1.2"/><circle cx="96" cy="58" r="1"/><circle cx="170" cy="22" r="1.3"/><circle cx="240" cy="40" r="1"/><circle cx="372" cy="96" r="1.1"/><circle cx="130" cy="88" r="0.9"/></g>
<path d="M0 150 L40 120 L90 135 L140 110 L200 132 L260 112 L320 130 L400 108 L400 225 L0 225Z" fill="#8b5cf6" fill-opacity="0.12"/>
<rect x="0" y="186" width="400" height="39" fill="url(#art-span-craft-water)"/>
<path d="M0 188 Q20 185 40 188 T80 188 T120 188 T160 188 T200 188 T240 188 T280 188 T320 188 T360 188 T400 188" fill="none" stroke="#35d9f2" stroke-width="2" stroke-opacity="0.6"/>
<path d="M0 118 H64 L58 150 L66 188 H0Z" fill="#221a34"/><path d="M400 118 H336 L342 150 L334 188 H400Z" fill="#221a34"/>
<path d="M0 116 H64 M336 116 H400" stroke="#f472b6" stroke-width="2.5"/>
<g stroke="#4a5578" stroke-width="4" fill="none"><path d="M54 116 L64 40 L74 116"/><path d="M326 116 L336 40 L346 116"/></g>
<g stroke-linecap="round" fill="none">
<path d="M64 40 L112 118 M64 40 L160 118 M64 40 L200 118" stroke="#a3e635" stroke-width="2.5"/>
<path d="M336 40 L288 118 M336 40 L240 118 M336 40 L200 118" stroke="#ffd166" stroke-width="2.5"/>
<path d="M336 40 L240 118" stroke="#ff4f6b" stroke-width="7" stroke-opacity="0.5" filter="url(#art-span-craft-glow)"/>
<path d="M336 40 L240 118" stroke="#ff4f6b" stroke-width="2.8"/>
<path d="M64 118 H336" stroke="#1a1d2c" stroke-width="10"/><path d="M64 114 H336" stroke="#ffd166" stroke-width="2.4"/>
</g>
<g fill="#e9f6ff" stroke="#35d9f2" stroke-width="2"><circle cx="112" cy="118" r="4.5"/><circle cx="160" cy="118" r="4.5"/><circle cx="200" cy="118" r="4.5"/><circle cx="240" cy="118" r="4.5"/><circle cx="288" cy="118" r="4.5"/></g>
<g fill="#2a2f4a" stroke="#f472b6" stroke-width="2"><rect x="58" y="34" width="12" height="12" rx="3"/><rect x="330" y="34" width="12" height="12" rx="3"/></g>
<g transform="translate(214 113)"><rect x="-22" y="-20" width="44" height="14" rx="5" fill="#f472b6"/><rect x="-14" y="-31" width="20" height="13" rx="4" fill="#ff9fcf"/><circle cx="-8" cy="-25" r="3.5" fill="#16182a"/><circle cx="-14" cy="-4" r="5" fill="#111322"/><circle cx="14" cy="-4" r="5" fill="#111322"/><circle cx="32" cy="-14" r="10" fill="#fff3c4" fill-opacity="0.25"/></g>
<g fill="#2a1a3c" stroke="#f472b6" stroke-width="1.5"><path d="M168 186 H226 L216 198 H176Z"/></g><path d="M196 186 V136" stroke="#c9b6ff" stroke-width="2"/><path d="M198 140 L222 182 H198Z" fill="#f472b6" fill-opacity="0.35"/>
<g font-family="system-ui,sans-serif" font-weight="900"><text x="200" y="214" font-size="13" fill="#ffd166" text-anchor="middle" letter-spacing="2">$480 · ★★★</text></g>`
};
