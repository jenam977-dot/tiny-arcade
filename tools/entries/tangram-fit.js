'use strict';
// Page data for Shard Shape (slug tangram-fit). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'brain'] (puzzle first). Accent: #35d9f2, #ffd166.
module.exports = {
    slug: 'tangram-fit', title: 'Shard Shape', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261226-b10',
    desc: 'Drag glass shards into a glowing silhouette, turn and flip them until the boat, fox or castle lights up.',
    meta: 'Shard Shape: a glass dissection puzzle. Drag triangles, squares and slants into a glowing silhouette, turn them 45 degrees, flip them, and fill the shape before the glow fades. Five stages, a grand castle and endless Encore shapes. Free in your browser.',
    intro: 'A glowing shape appears. <strong>Drag the glass shards</strong> from the tray into it until it is covered with no gaps and no overlap. <strong>Tap</strong> a shard to turn it; <strong>FLIP</strong> mirrors it. Shards snap into place, so a thumb is enough. Fill the shape before its glow fades, or lose a heart.',
    hint: 'Phone: drag shards into the shape, tap one to turn it, FLIP to mirror it. Mouse: drag, click to turn. Keys: Tab picks a shard, arrows move it, Q and E turn, F flips, Space drops, H hint.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: '1-1' }, { id: 'stars', label: 'Stars', init: 0 }],
    howIntro: 'Every shape is cut from a real set of shards, so it can always be built. Your job is to find how the pieces go back together.',
    how: [
      '<strong>Drag:</strong> pull a shard from the tray onto the shape. On a phone the shard rides just above your thumb so you can see where it goes. Drop it back on the tray to put it away.',
      '<strong>Turn and flip:</strong> tap a shard to turn it 45 degrees, or use the turn buttons. FLIP mirrors the chosen shard; a quick double-tap mirrors a slant or wedge too. Keys: <kbd>Q</kbd> <kbd>E</kbd> turn, <kbd>F</kbd> flips.',
      '<strong>Snap:</strong> a shard dropped near its place, a corner of the shape or another shard\'s corner clicks into line. A shard drawn with a pink dashed edge sticks out or overlaps.',
      '<strong>The glow:</strong> each shape has a clock. Fill it in time for points plus a bonus for every second left. If the glow fades you lose a heart and see the answer. Clearing a stage gives a heart back.',
      '<strong>Star time:</strong> finish before the star on the bar, without a hint, for a star bonus that grows with every star in a row.',
      '<strong>Hint:</strong> places one shard for you, but costs points (more each time on the same shape) and the star.',
      '<strong>Stages:</strong> First Light, Mirror Glass (the slant shard), Anchors (big triangles and pinned shards), Hollow (shapes with holes, the wedge) and Twins (two shapes at once, a spare shard). Then the Glass Castle, then endless Encore shapes with a shorter glow.',
      '<strong>Keyboard:</strong> <kbd>Tab</kbd> picks a shard, arrows move it, <kbd>Space</kbd> drops it, <kbd>Backspace</kbd> puts it back, <kbd>H</kbd> gives a hint. <strong>Today\'s run</strong> gives everyone the same shapes for the day.'
    ],
    art: `<defs><radialGradient id="art-tangram-fit-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#1a1f48"/><stop offset="1" stop-color="#080a12"/></radialGradient>
<linearGradient id="art-tangram-fit-c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#35d9f2" stop-opacity="0.75"/><stop offset="1" stop-color="#35d9f2" stop-opacity="0.15"/></linearGradient>
<linearGradient id="art-tangram-fit-v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6" stop-opacity="0.8"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0.15"/></linearGradient>
<linearGradient id="art-tangram-fit-p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f472b6" stop-opacity="0.8"/><stop offset="1" stop-color="#f472b6" stop-opacity="0.15"/></linearGradient>
<linearGradient id="art-tangram-fit-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd166" stop-opacity="0.85"/><stop offset="1" stop-color="#ffd166" stop-opacity="0.2"/></linearGradient>
<filter id="art-tangram-fit-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs>
<rect width="400" height="225" fill="url(#art-tangram-fit-bg)"/>
<g fill="#8fa0ff" fill-opacity="0.16"><circle cx="40" cy="30" r="1.5"/><circle cx="80" cy="30" r="1.5"/><circle cx="120" cy="30" r="1.5"/><circle cx="40" cy="70" r="1.5"/><circle cx="80" cy="70" r="1.5"/><circle cx="120" cy="70" r="1.5"/><circle cx="40" cy="110" r="1.5"/><circle cx="80" cy="110" r="1.5"/><circle cx="120" cy="110" r="1.5"/><circle cx="40" cy="150" r="1.5"/><circle cx="80" cy="150" r="1.5"/><circle cx="120" cy="150" r="1.5"/><circle cx="40" cy="190" r="1.5"/><circle cx="80" cy="190" r="1.5"/><circle cx="120" cy="190" r="1.5"/></g>
<path d="M150 150 L190 110 L190 70 L230 30 L270 70 L270 110 L310 150 L290 190 L170 190 Z" fill="#2a3170" fill-opacity="0.5"/>
<path d="M150 150 L190 110 L190 70 L230 30 L270 70 L270 110 L310 150 L290 190 L170 190 Z" fill="none" stroke="#ffd166" stroke-width="7" stroke-opacity="0.35" filter="url(#art-tangram-fit-glow)"/>
<path d="M150 150 L190 110 L190 70 L230 30 L270 70 L270 110 L310 150 L290 190 L170 190 Z" fill="none" stroke="#ffd166" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M190 70 L230 30 L270 70 Z" fill="url(#art-tangram-fit-c)" stroke="#35d9f2" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M190 70 L270 70 L230 110 Z" fill="url(#art-tangram-fit-v)" stroke="#8b5cf6" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M150 150 L190 110 L230 150 Z" fill="url(#art-tangram-fit-p)" stroke="#f472b6" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M170 190 L150 150 L230 150 L250 190 Z" fill="url(#art-tangram-fit-g)" stroke="#ffd166" stroke-width="2.5" stroke-linejoin="round"/>
<g transform="translate(70 128) rotate(-18)"><path d="M0 0 L40 0 L40 40 L0 40 Z" fill="url(#art-tangram-fit-c)" stroke="#a3e635" stroke-width="2.5" stroke-linejoin="round"/></g>
<g transform="translate(332 60) rotate(28)"><path d="M0 0 L46 0 L23 30 Z" fill="url(#art-tangram-fit-p)" stroke="#f472b6" stroke-width="2.5" stroke-linejoin="round"/></g>
<path d="M96 120 q24 -30 70 -14" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="4 5"/>
<circle cx="230" cy="30" r="4" fill="#fff6d8"/><circle cx="230" cy="30" r="12" fill="#ffd166" fill-opacity="0.25"/>
<g fill="#ffd166"><path d="M352 150 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z"/></g>`
  };
