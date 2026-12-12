'use strict';
// Page data for Line Loose. See tools/new-games.js for the fields.
// Categories for js/games-data.js (set by the coordinator): cats: ['casual', 'puzzle'].
module.exports = {
    slug: 'line-loose', title: 'Line Loose', tag: 'Casual', tagClass: '', category: 'casual', v: '20261212-b2',
    cats: ['casual', 'puzzle'],
    desc: 'Drag glowing dots until no two lines cross, and hear the whole web ring out in a chord when the last knot comes loose.',
    meta: 'Line Loose: a calm untangle puzzle. Drag glowing dots until no two lines cross. Webs grow from 5 to 30 dots, later ones add pinned dots, and every level is guaranteed to have a solution. Free in your browser.',
    intro: 'Glowing dots are joined by lines that cross. <strong>Drag the dots</strong> until no two lines cross. Crossing lines glow pink, free lines glow cyan. Every web can be untangled.',
    hint: 'Phone or mouse: drag a dot. Keys: Tab picks the next dot, arrows move it (hold Shift for fine steps).',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'moves', label: 'Moves', init: 0 }],
    howIntro: 'Each level is a web of dots and lines that was built flat, with no crossings, and then shaken up. Your job is to lay it flat again. There is always a way.',
    how: [
      '<strong>Drag</strong> any dot. You can grab it from a little way off, so your finger never hides it.',
      '<strong>Colours:</strong> a pink line crosses at least one other line. A cyan line is free. The counter at the top shows how many crossings are left.',
      '<strong>Clear:</strong> when the last crossing comes loose, the whole web lights up and plays a chord.',
      '<strong>Par:</strong> each level has a par for moves and for time. Beat both for a 50% bonus. A move is one drag, however far it goes.',
      '<strong>Pinned dots:</strong> later levels have violet hexagons that can\'t move. They sit where the solution needs them, so the web is still solvable.',
      '<strong>Endless:</strong> webs grow from 5 to 30 dots. Each level adds time to the clock, and up to a minute you don\'t use carries over. Bigger webs give less time per dot, and the run ends when the clock runs out.',
      '<strong>Keyboard:</strong> <kbd>Tab</kbd> picks the next dot (<kbd>Shift</kbd> + <kbd>Tab</kbd> goes back), arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move it. Tap for small steps, hold to glide, hold <kbd>Shift</kbd> to go slowly.',
      '<strong>Today\'s run</strong> gives everyone the same 5 webs for the day, timed against a total par. Finish under par for a bonus.'
    ],
    art: `<defs><radialGradient id="art-line-loose-bg" cx="0.55" cy="0.5" r="0.8"><stop offset="0" stop-color="#231a52"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<filter id="art-line-loose-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>
<rect width="400" height="225" fill="url(#art-line-loose-bg)"/>
<g fill="#c9d2ff" fill-opacity="0.45"><circle cx="30" cy="22" r="1"/><circle cx="372" cy="30" r="1.2"/><circle cx="210" cy="14" r="0.8"/><circle cx="355" cy="205" r="1"/><circle cx="18" cy="190" r="1"/></g>
<g stroke-linecap="round">
<g stroke="#F472B6" stroke-width="9" stroke-opacity="0.22" filter="url(#art-line-loose-glow)"><path d="M40 60 L150 170 M40 170 L150 60 M80 32 L125 198 M28 142 L165 128"/></g>
<g stroke="#F472B6" stroke-width="2.5"><path d="M40 60 L150 170 M40 170 L150 60 M80 32 L125 198 M28 142 L165 128"/></g>
<g stroke="#35D9F2" stroke-width="10" stroke-opacity="0.2" fill="none" filter="url(#art-line-loose-glow)"><path d="M230 60 L300 40 L370 70 L345 140 L290 180 L230 150 Z M230 60 L290 110 L370 70 M290 110 L345 140 M290 110 L290 180 M290 110 L230 150"/></g>
<g stroke="#35D9F2" stroke-width="2.5" fill="none"><path d="M230 60 L300 40 L370 70 L345 140 L290 180 L230 150 Z M230 60 L290 110 L370 70 M290 110 L345 140 M290 110 L290 180 M290 110 L230 150"/></g>
<path d="M150 170 C180 186 200 172 230 150" stroke="#FFD166" stroke-width="2" stroke-dasharray="4 6" fill="none" stroke-opacity="0.7"/>
</g>
<g fill="#ffe3f1"><path d="M95 111l1.6 4-1.6 4-1.6-4z"/><path d="M105 121l1.6 4-1.6 4-1.6-4z"/><path d="M113 129l1.6 4-1.6 4-1.6-4z"/><path d="M101 105l1.6 4-1.6 4-1.6-4z"/><path d="M73 133l1.6 4-1.6 4-1.6-4z"/><path d="M108 130l1.6 4-1.6 4-1.6-4z"/></g>
<circle cx="100" cy="124" r="22" fill="#F472B6" fill-opacity="0.22" filter="url(#art-line-loose-glow)"/>
<g fill="#111522" stroke-width="3">
<g stroke="#F472B6"><circle cx="40" cy="60" r="8"/><circle cx="150" cy="60" r="8"/><circle cx="40" cy="170" r="8"/><circle cx="80" cy="32" r="8"/><circle cx="125" cy="198" r="8"/><circle cx="28" cy="142" r="8"/><circle cx="165" cy="128" r="8"/></g>
<g stroke="#35D9F2"><circle cx="230" cy="60" r="8"/><circle cx="300" cy="40" r="8"/><circle cx="370" cy="70" r="8"/><circle cx="345" cy="140" r="8"/><circle cx="290" cy="180" r="8"/><circle cx="230" cy="150" r="8"/></g>
</g>
<path d="M290 99 l9.5 5.5 v11 l-9.5 5.5 -9.5 -5.5 v-11z" fill="#1c1636" stroke="#8B5CF6" stroke-width="3"/><circle cx="290" cy="110" r="3.5" fill="#d9ccff"/>
<g fill="#ffffff"><circle cx="40" cy="60" r="3.5"/><circle cx="150" cy="60" r="3.5"/><circle cx="40" cy="170" r="3.5"/><circle cx="80" cy="32" r="3.5"/><circle cx="125" cy="198" r="3.5"/><circle cx="28" cy="142" r="3.5"/><circle cx="165" cy="128" r="3.5"/><circle cx="230" cy="60" r="3.5"/><circle cx="300" cy="40" r="3.5"/><circle cx="370" cy="70" r="3.5"/><circle cx="345" cy="140" r="3.5"/><circle cx="290" cy="180" r="3.5"/><circle cx="230" cy="150" r="3.5"/></g>
<circle cx="150" cy="170" r="20" fill="#FFD166" fill-opacity="0.3" filter="url(#art-line-loose-glow)"/>
<circle cx="150" cy="170" r="10" fill="#111522" stroke="#FFD166" stroke-width="3"/><circle cx="150" cy="170" r="4.5" fill="#fff"/>
<circle cx="150" cy="170" r="18" fill="none" stroke="#FFD166" stroke-width="2" stroke-dasharray="5 5"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="300" y="214" font-size="12" fill="#A3E635" letter-spacing="2">0 CROSSINGS</text><text x="150" y="22" font-size="12" fill="#F472B6" letter-spacing="2" fill-opacity="0.9">6 CROSSINGS</text></g>`
  };
