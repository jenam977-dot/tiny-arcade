'use strict';
// Page data for Core Guard. See tools/new-games.js for the fields.
module.exports = {
    slug: 'core-guard', title: 'Core Guard', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261212-b2',
    desc: 'Spin a curved shield around a glowing core, match the colour of each bolt and fling the tricky ones back.',
    meta: 'Core Guard: a fast reflex game. Turn a curved shield around a glowing core to block bolts from every side, switch colours to match coloured bolts, catch bolts on the shield tip to fling them back, and survive faster waves. Free in your browser.',
    intro: 'Bolts fly in from every side. Turn the <strong>shield</strong> to block them before they reach the core. Coloured bolts only stop on a shield of the <strong>same colour</strong>. The core takes 3 hits.',
    hint: 'Phone: drag around the screen to turn, tap to switch colour. Mouse: point to turn, click to switch. Keys: ← → or A D to turn, Space to switch.',
    modes: true,
    stats: [{ id: 'wave', label: 'Wave', init: 1 }, { id: 'core', label: 'Core', init: 3 }],
    howIntro: 'A glowing core sits in the middle of the screen with one curved shield circling it. Every bolt that gets past the shield cracks the core.',
    how: [
      '<strong>Phone:</strong> drag your finger around the screen, like turning a dial, to turn the shield. Tap to switch its colour.',
      '<strong>Mouse:</strong> the shield turns toward the pointer. Click to switch colour.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> turn the shield, <kbd>Space</kbd> or <kbd>↑</kbd> switches colour, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> pick a colour.',
      '<strong>Warnings:</strong> a glowing arrow on the edge shows where each bolt will come in, with a dotted line for its path.',
      '<strong>Colours:</strong> white bolts stop on any shield. Cyan and pink bolts need a shield of the same colour, and gold joins them from wave 6. The ring inside the core shows your colour.',
      '<strong>Perfect:</strong> catch a bolt on one of the gold tips of the shield to fling it back for triple points. A flung bolt that hits another one on its way out scores a crash bonus.',
      '<strong>Streak:</strong> every block in a row raises your multiplier, up to x6. A hit on the core resets it. Clear a wave with no hits for a flawless bonus, and every fourth wave repairs the core.',
      '<strong>New bolts</strong> arrive wave by wave: curving bolts, splitters, fast pairs from opposite sides and spirals.',
      '<strong>Fair waves:</strong> every wave is tested before it starts with a shield slower than yours, so every bolt can always be blocked.',
      '<strong>Today\'s run</strong> gives everyone the same waves for the day.'
    ],
    art: `<defs>
<radialGradient id="art-core-guard-bg" cx="0.5" cy="0.55" r="0.75"><stop offset="0" stop-color="#1d1a4a"/><stop offset="0.5" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-core-guard-core" cx="0.42" cy="0.4" r="0.6"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#d9ccff"/><stop offset="1" stop-color="#8B5CF6"/></radialGradient>
<radialGradient id="art-core-guard-halo"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.75"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-core-guard-spark"><stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="0.4" stop-color="#35D9F2" stop-opacity="0.6"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<linearGradient id="art-core-guard-trailp" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#F472B6"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></linearGradient>
<linearGradient id="art-core-guard-trailg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FFD166" stop-opacity="0"/><stop offset="1" stop-color="#FFD166"/></linearGradient>
</defs>
<rect width="400" height="225" fill="url(#art-core-guard-bg)"/>
<g fill="none" stroke="#4D8DFF"><circle cx="200" cy="118" r="80" stroke-opacity="0.12"/><circle cx="200" cy="118" r="120" stroke-opacity="0.08"/><circle cx="200" cy="118" r="54" stroke-opacity="0.18" stroke-dasharray="3 6"/></g>
<g stroke="#8B5CF6" stroke-opacity="0.09"><path d="M200 118L40 0M200 118L360 0M200 118L0 150M200 118L400 160M200 118L120 225M200 118L290 225"/></g>
<circle cx="200" cy="118" r="62" fill="url(#art-core-guard-halo)"/>
<circle cx="200" cy="118" r="17" fill="url(#art-core-guard-core)"/>
<circle cx="200" cy="118" r="9" fill="none" stroke="#35D9F2" stroke-width="2.5"/>
<g fill="none" stroke="#A3E635" stroke-width="3.5" stroke-linecap="round"><path d="M200 92a26 26 0 0 1 21 11"/><path d="M224 126a26 26 0 0 1-17 17"/><path d="M190 142a26 26 0 0 1-15-20"/></g>
<path d="M163 80a54 54 0 0 1 74 0" fill="none" stroke="#35D9F2" stroke-width="20" stroke-opacity="0.25" stroke-linecap="round"/>
<path d="M163 80a54 54 0 0 1 74 0" fill="none" stroke="#35D9F2" stroke-width="7" stroke-linecap="round"/>
<path d="M163 80a54 54 0 0 1 8-5.2M229 74.8a54 54 0 0 1 8 5.2" fill="none" stroke="#FFD166" stroke-width="7" stroke-linecap="round"/>
<circle cx="200" cy="46" r="18" fill="url(#art-core-guard-spark)"/>
<g fill="#ffffff"><circle cx="196" cy="54" r="2"/><circle cx="208" cy="49" r="1.6"/><circle cx="189" cy="47" r="1.6"/></g>
<path d="M370 96 L296 108" stroke="url(#art-core-guard-trailp)" stroke-width="6" stroke-linecap="round"/>
<circle cx="296" cy="108" r="12" fill="#F472B6" fill-opacity="0.35"/><circle cx="296" cy="108" r="6" fill="#F472B6"/><circle cx="296" cy="108" r="2.6" fill="#ffffff"/>
<path d="M60 186 L116 152" stroke="#c9b8ff" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round"/>
<circle cx="116" cy="152" r="11" fill="#8B5CF6" fill-opacity="0.4"/><circle cx="116" cy="152" r="5.5" fill="#f3efff"/>
<path d="M236 70 L300 20" stroke="url(#art-core-guard-trailg)" stroke-width="6" stroke-linecap="round"/>
<circle cx="300" cy="20" r="9" fill="#FFD166" fill-opacity="0.4"/><circle cx="300" cy="20" r="4.5" fill="#FFD166"/>
<g fill="none" stroke="#F472B6" stroke-width="3" stroke-linejoin="round"><path d="M384 82l-8 8 8 8"/></g>
<g fill="none" stroke="#FFD166" stroke-width="3" stroke-linejoin="round" stroke-opacity="0.8"><path d="M18 50l8 8-8 8"/></g>
<g fill="none" stroke="#35D9F2" stroke-width="2.5" stroke-dasharray="2 6" stroke-opacity="0.6"><path d="M30 58 Q 90 70 132 96"/></g>
<path d="M322 196 l8 -8 8 8 -8 8z" fill="#c9b8ff"/><circle cx="330" cy="196" r="2.4" fill="#080A12"/>`
  };
