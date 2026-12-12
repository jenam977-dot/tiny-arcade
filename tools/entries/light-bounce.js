'use strict';
// Page data for Light Bounce. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'brain'] (puzzle first).
module.exports = {
    slug: 'light-bounce', title: 'Light Bounce', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261212-b3',
    desc: 'Tap mirrors to bend a laser around the grid and light every crystal, in as few taps as the solver says it can be done.',
    meta: 'Light Bounce: a laser mirror puzzle. Tap mirrors, wedges and glass splitters to bend a beam of light onto every crystal, with walls and colour filters in later levels. Every level is generated and proven solvable, with a par set by a built-in solver. Endless levels or today\'s 5-level run, free in your browser.',
    intro: 'A beam of light shines from the emitter. <strong>Tap</strong> mirrors to turn them and bend the beam until it lights <strong>every crystal</strong>. Each level has a <strong>par</strong>, the fewest taps it can be done in. Hit par for 3 stars.',
    hint: 'Phone or mouse: tap a tile to turn it. Keys: arrows or WASD move the cursor, Space or Enter turns the tile.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'spare', label: 'Spare taps', init: 8 }],
    howIntro: 'Each board is a grid of tiles with one light emitter. The beam travels in straight lines and bends wherever it meets a mirror. Every level is built from a working light path, then scrambled, and a solver checks every way the light can go to set par, the fewest taps that light everything.',
    how: [
      '<strong>Tap</strong> a tile on a raised plate to turn it. Everything else stays put. The beam redraws from the tile you turned.',
      '<strong>Mirrors</strong> flip between / and \\ and turn the light a quarter turn. Both faces reflect.',
      '<strong>Wedges</strong> (violet triangles) turn a quarter at a time and reflect only on their bright face. Light hitting the solid back stops.',
      '<strong>Glass splitters</strong> let the light pass straight on and also reflect it, so one beam becomes two.',
      '<strong>Walls</strong> block light. <strong>Filters</strong> tint white light pink, gold or green, and stop light of any other colour.',
      '<strong>Crystals:</strong> clear crystals light up in any colour. Coloured crystals need light of their own colour. Light passes through crystals, so one beam can light several.',
      '<strong>Stars:</strong> light everything in par taps for 3 stars, up to 2 over par for 2 stars. Perfect levels in a row raise a score multiplier.',
      '<strong>Endless:</strong> you start with 8 spare taps. Every tap over par uses one. A 3-star level gives 2 back and a 2-star level gives 1. When the spares run out on an unlit board, the emitter powers down.',
      '<strong>Today\'s run</strong> gives everyone the same 5 boards for the day, from easy to hard. Each board scores 300 at par and 40 less for each tap over.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the cursor, <kbd>Space</kbd> or <kbd>Enter</kbd> turns the tile under it.'
    ],
    art: `<defs><radialGradient id="art-light-bounce-bg" cx="0.5" cy="0.5" r="0.8"><stop offset="0" stop-color="#1c1846"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<filter id="art-light-bounce-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="art-light-bounce-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
<radialGradient id="art-light-bounce-pink"><stop offset="0" stop-color="#F472B6" stop-opacity="0.9"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-light-bounce-cyan"><stop offset="0" stop-color="#9ef3ff" stop-opacity="0.9"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-light-bounce-bg)"/>
<g fill="#4D8DFF" fill-opacity="0.06"><rect x="40" y="20" width="40" height="40" rx="6"/><rect x="84" y="20" width="40" height="40" rx="6"/><rect x="128" y="20" width="40" height="40" rx="6"/><rect x="172" y="20" width="40" height="40" rx="6"/><rect x="216" y="20" width="40" height="40" rx="6"/><rect x="260" y="20" width="40" height="40" rx="6"/><rect x="304" y="20" width="40" height="40" rx="6"/>
<rect x="40" y="64" width="40" height="40" rx="6"/><rect x="84" y="64" width="40" height="40" rx="6"/><rect x="128" y="64" width="40" height="40" rx="6"/><rect x="172" y="64" width="40" height="40" rx="6"/><rect x="216" y="64" width="40" height="40" rx="6"/><rect x="260" y="64" width="40" height="40" rx="6"/><rect x="304" y="64" width="40" height="40" rx="6"/>
<rect x="40" y="108" width="40" height="40" rx="6"/><rect x="84" y="108" width="40" height="40" rx="6"/><rect x="128" y="108" width="40" height="40" rx="6"/><rect x="172" y="108" width="40" height="40" rx="6"/><rect x="216" y="108" width="40" height="40" rx="6"/><rect x="260" y="108" width="40" height="40" rx="6"/><rect x="304" y="108" width="40" height="40" rx="6"/>
<rect x="40" y="152" width="40" height="40" rx="6"/><rect x="84" y="152" width="40" height="40" rx="6"/><rect x="128" y="152" width="40" height="40" rx="6"/><rect x="172" y="152" width="40" height="40" rx="6"/><rect x="216" y="152" width="40" height="40" rx="6"/><rect x="260" y="152" width="40" height="40" rx="6"/><rect x="304" y="152" width="40" height="40" rx="6"/></g>
<rect x="260" y="20" width="40" height="40" rx="6" fill="#222845" stroke="#bec8f0" stroke-opacity="0.3"/>
<rect x="84" y="152" width="40" height="40" rx="6" fill="#222845" stroke="#bec8f0" stroke-opacity="0.3"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M60 128 H192 V84 H324 V172 H236" stroke="#35D9F2" stroke-width="16" stroke-opacity="0.35" filter="url(#art-light-bounce-blur)"/>
<path d="M192 84 V40" stroke="#35D9F2" stroke-width="16" stroke-opacity="0.35" filter="url(#art-light-bounce-blur)"/>
<path d="M236 172 H150" stroke="#F472B6" stroke-width="16" stroke-opacity="0.45" filter="url(#art-light-bounce-blur)"/>
<path d="M60 128 H192 V84 H324 V172 H236" stroke="#9ef3ff" stroke-width="5"/>
<path d="M192 84 V40" stroke="#9ef3ff" stroke-width="5"/>
<path d="M236 172 H150" stroke="#F472B6" stroke-width="5"/>
<path d="M60 128 H192 V84 H324 V172 H236" stroke="#ffffff" stroke-width="1.8"/>
<path d="M192 84 V40 M236 172 H150" stroke="#ffffff" stroke-width="1.8" stroke-opacity="0.9"/></g>
<rect x="216" y="152" width="40" height="40" rx="5" fill="#F472B6" fill-opacity="0.2" stroke="#F472B6" stroke-width="2.5"/>
<g stroke-linecap="round"><rect x="172" y="108" width="40" height="40" rx="7" fill="#161b38" stroke="#4D8DFF" stroke-opacity="0.6"/><path d="M178 142 L206 114" stroke="#8B5CF6" stroke-width="8" stroke-opacity="0.6"/><path d="M178 142 L206 114" stroke="#eef2ff" stroke-width="3.5"/>
<rect x="304" y="64" width="40" height="40" rx="7" fill="#161b38" stroke="#4D8DFF" stroke-opacity="0.6"/><path d="M310 70 L338 98" stroke="#8B5CF6" stroke-width="8" stroke-opacity="0.6"/><path d="M310 70 L338 98" stroke="#eef2ff" stroke-width="3.5"/>
<rect x="172" y="64" width="40" height="40" rx="7" fill="#161b38" stroke="#35D9F2" stroke-opacity="0.6"/><path d="M178 98 L206 70" stroke="#35D9F2" stroke-width="9" stroke-opacity="0.25"/><path d="M176 96 L204 68 M180 100 L208 72" stroke="#9ef3ff" stroke-width="1.6"/>
<rect x="304" y="152" width="40" height="40" rx="7" fill="#161b38" stroke="#8B5CF6" stroke-opacity="0.7"/><path d="M338 158 L338 186 L310 186 Z" fill="#46309a"/><path d="M310 186 L338 158" stroke="#d9fbff" stroke-width="3"/></g>
<rect x="44" y="114" width="30" height="28" rx="6" fill="#1d2250" stroke="#8B5CF6" stroke-width="2"/><circle cx="76" cy="128" r="5" fill="#ffffff" stroke="#35D9F2" stroke-width="2"/>
<circle cx="192" cy="40" r="26" fill="url(#art-light-bounce-cyan)"/><path d="M192 24 L201 40 L192 56 L183 40 Z" fill="#e6f0ff" stroke="#ffffff" stroke-width="1.5"/>
<circle cx="150" cy="172" r="26" fill="url(#art-light-bounce-pink)"/><path d="M150 156 L159 172 L150 188 L141 172 Z" fill="#F472B6" stroke="#ffffff" stroke-width="1.5"/>
<circle cx="280" cy="84" r="24" fill="url(#art-light-bounce-cyan)"/><path d="M280 69 L288 84 L280 99 L272 84 Z" fill="#e6f0ff" stroke="#ffffff" stroke-width="1.5"/>
<g fill="#ffffff"><circle cx="192" cy="12" r="1.6"/><circle cx="218" cy="34" r="1.6"/><circle cx="166" cy="40" r="1.6"/><circle cx="124" cy="172" r="1.6"/><circle cx="150" cy="200" r="1.6"/><circle cx="306" cy="84" r="1.6"/></g>
<g font-family="system-ui,sans-serif" font-weight="900"><text x="384" y="44" font-size="13" fill="#FFD166" text-anchor="end">PAR 4</text><text x="384" y="212" font-size="12" fill="#A3E635" text-anchor="end">3 / 3 LIT</text></g>`
  };
