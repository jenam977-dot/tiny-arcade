'use strict';
// Page data for Ice Slide. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'casual'] (puzzle first).
module.exports = {
    slug: 'ice-slide', title: 'Ice Slide', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'casual'], v: '20261212-b3',
    desc: 'Swipe a glowing puck across the ice. It only stops at rocks, so plan each slide to reach the exit in par.',
    meta: 'Ice Slide: a sliding ice puzzle. Swipe a glowing puck that only stops when it hits a rock, reach the exit in par moves, grab gems, and dodge holes, arrow pads and cracking ice in endless solver-checked levels or today\'s 5-level run. Free in your browser.',
    intro: 'Swipe and the puck <strong>slides until it hits</strong> a rock or the wall. Reach the green exit in as few slides as you can. Every level is checked by a solver, and par is its shortest solution.',
    hint: 'Phone: swipe, or tap the side you want to slide toward. Keys: arrows or WASD slide, U undoes, R restarts.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'par', label: 'Par', init: 3 }],
    howIntro: 'A glowing puck sits on a frozen grid. Ice has no grip, so once it moves it keeps going until something stops it. Every level is built from a seed, then a breadth-first solver plays every possible slide to prove it can be solved and to set par, the fewest slides it takes. Layouts that are too easy are thrown away.',
    how: [
      '<strong>Slide:</strong> swipe in any direction, tap the board on the side you want to go, or press the arrow keys or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>. The puck stops only at a rock or the edge.',
      '<strong>Exit:</strong> slide over the green portal to finish. It catches the puck even mid-slide.',
      '<strong>Gems:</strong> pink gems are optional. They are worth points, and grabbing them all gives a bonus, but they usually cost extra slides.',
      '<strong>Par:</strong> finish in par for a Perfect. Perfects in a row are worth more each time.',
      '<strong>Holes</strong> appear from level 4: slide into one and the level restarts, with 2 extra moves added. <strong>Arrow pads</strong> from level 7 turn the puck the way they point. <strong>Cracked ice</strong> from level 10 holds once, then breaks into a hole behind you.',
      '<strong>Undo and restart:</strong> <kbd>U</kbd> or the Undo button takes back a slide, <kbd>R</kbd> or Restart starts the level again. Every slide still counts toward your moves. If no way to the exit is left, the game tells you.',
      '<strong>Endless:</strong> each level adds par plus a few spare moves to your bank, and a Perfect adds 2 more. Spare moves carry over. When the bank hits zero the run ends.',
      '<strong>Today\'s run</strong> gives everyone the same 5 levels, one of each new idea, with no bank. Fewer moves means a higher score.'
    ],
    art: `<defs><radialGradient id="art-ice-slide-bg" cx="0.5" cy="0.5" r="0.8"><stop offset="0" stop-color="#16264a"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-ice-slide-puck" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#aef4ff"/><stop offset="1" stop-color="#1fa9c4"/></radialGradient>
<radialGradient id="art-ice-slide-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.7"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-ice-slide-exit"><stop offset="0" stop-color="#A3E635" stop-opacity="0.65"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient>
<linearGradient id="art-ice-slide-trail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#35D9F2" stop-opacity="0"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0.8"/></linearGradient>
<linearGradient id="art-ice-slide-rock" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a3c86"/><stop offset="1" stop-color="#1c1838"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-ice-slide-bg)"/>
<g stroke="#8cc8ff" stroke-opacity="0.09"><path d="M20 22h360M20 58h360M20 94h360M20 130h360M20 166h360M20 202h360M20 22v180M56 22v180M92 22v180M128 22v180M164 22v180M200 22v180M236 22v180M272 22v180M308 22v180M344 22v180M380 22v180"/></g>
<rect x="20" y="22" width="360" height="180" rx="10" fill="none" stroke="#35D9F2" stroke-opacity="0.5" stroke-width="2"/>
<path d="M40 40 L130 0 M150 225 L330 22" stroke="#dff6ff" stroke-opacity="0.035" stroke-width="30"/>
<g fill="url(#art-ice-slide-rock)" stroke="#a78bfa" stroke-width="2"><path d="M318 66 l14 -6 13 7 2 15 -12 10 -15 -3 -5 -12z"/><path d="M40 118 l13 -8 15 4 3 14 -11 11 -14 -3 -6 -10z"/><path d="M182 168 l14 -7 13 6 1 15 -12 9 -15 -4 -3 -11z"/><path d="M250 30 l12 -5 12 6 1 13 -10 8 -13 -2 -4 -10z"/></g>
<circle cx="146" cy="112" r="13" fill="#03040a" stroke="#F472B6" stroke-opacity="0.7" stroke-width="2"/>
<path d="M140 108 a7 7 0 0 1 12 2" fill="none" stroke="#F472B6" stroke-opacity="0.4" stroke-width="1.5"/>
<rect x="240" y="134" width="30" height="30" rx="6" fill="#4D8DFF" fill-opacity="0.18" stroke="#4D8DFF" stroke-width="2"/>
<path d="M248 154 l7 -8 7 8" fill="none" stroke="#9cc2ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="96" y="168" width="30" height="30" rx="3" fill="#bfefff" fill-opacity="0.1" stroke="#e8f8ff" stroke-opacity="0.5"/>
<path d="M111 183 l-6 -6 -3 -6 M111 183 l7 -3 5 -8 M111 183 l1 8 -4 5" fill="none" stroke="#f0fbff" stroke-width="1.5"/>
<rect x="72" y="74" width="232" height="16" rx="8" fill="url(#art-ice-slide-trail)" opacity="0.7"/>
<circle cx="300" cy="82" r="34" fill="url(#art-ice-slide-glow)"/>
<circle cx="300" cy="82" r="15" fill="url(#art-ice-slide-puck)" stroke="#e8fdff" stroke-width="2.5"/>
<path d="M300 104 V166 H322" fill="none" stroke="#35D9F2" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="4 5"/><path d="M318 161 l6 5 -6 5" fill="none" stroke="#35D9F2" stroke-opacity="0.6" stroke-width="2"/>
<circle cx="345" cy="166" r="36" fill="url(#art-ice-slide-exit)"/>
<circle cx="345" cy="166" r="16" fill="#0b1408" stroke="#A3E635" stroke-width="3"/>
<circle cx="345" cy="166" r="9" fill="none" stroke="#A3E635" stroke-opacity="0.7" stroke-width="2" stroke-dasharray="4 3"/>
<circle cx="345" cy="166" r="2.5" fill="#FFD166"/>
<g fill="#F472B6" stroke="#ffd3ea"><path d="M200 34 l9 11 -9 14 -9 -14z"/><path d="M66 50 l7 9 -7 11 -7 -11z"/></g>
<g fill="#ffffff" fill-opacity="0.8"><circle cx="180" cy="80" r="1.6"/><circle cx="230" cy="84" r="1.4"/><circle cx="120" cy="86" r="1.2"/></g>
<g font-family="system-ui,sans-serif" font-weight="900"><text x="34" y="216" font-size="12" fill="#8a93bf" letter-spacing="2">PAR</text><text x="66" y="217" font-size="16" fill="#A3E635">5</text></g>`
  };
