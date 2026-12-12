'use strict';
// Page data for Count Flash. See tools/new-games.js for the fields.
module.exports = {
    slug: 'count-flash', title: 'Count Flash', tag: 'Brain', tagClass: '', category: 'brain', cats: ['brain', 'casual'], v: '20261212-b4',
    desc: 'Glowing shapes flash for a blink, then vanish. How many pink circles? Which colour had the most? Count fast and tap the answer.',
    meta: 'Count Flash: a quick-count brain game. A scatter of glowing shapes flashes for a moment, then you answer one question: how many, which had the most, more of which, or what was missing. Flashes get shorter and scenes get busier. Free in your browser.',
    intro: 'A scatter of glowing shapes <strong>flashes for a moment</strong>, then vanishes. Then comes one question, like <strong>how many pink circles?</strong> or <strong>which colour had the most?</strong> Tap the right answer before the bar runs out. Three misses ends the run.',
    hint: 'Phone or mouse: tap an answer. Keys: 1 to 4 pick, or arrows move the highlight and Space picks.',
    modes: true,
    stats: [{ id: 'round', label: 'Question', init: 1 }, { id: 'streak', label: 'Streak', init: 0 }],
    howIntro: 'Each question starts with a flash: a box full of glowing shapes in up to five colours and five kinds. Take in as much as you can before it goes dark.',
    how: [
      '<strong>Watch</strong> the gold bar: that is how long the shapes stay up. Then they vanish and the question appears.',
      '<strong>Questions:</strong> how many of a colour or shape, how many of a colour <em>and</em> shape, which colour or shape had the most, more of one or the other (or the same), how many in all, and which colour or shape was not there at all.',
      '<strong>Fair every time:</strong> each question is checked when it is made. Exactly one answer is right, and a "most" question never has a tie at the top.',
      '<strong>Answer</strong> before the cyan bar runs out. A wrong answer or running out of time costs one of 3 hearts.',
      '<strong>Multiplier:</strong> every 3 right in a row raise it by one, up to x5. Busier scenes and quicker answers score more.',
      '<strong>It gets harder:</strong> the first questions show before the flash. Then the question comes after, flashes shrink from over 2 seconds to 0.7, more colours and shapes join in, and later the shapes wobble.',
      '<strong>Learn as you play:</strong> after every answer the scene comes back and the shapes that matter are counted out one by one.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>4</kbd> pick an answer, or arrows move the highlight and <kbd>Space</kbd> or <kbd>Enter</kbd> picks. <kbd>Space</kbd> also skips the replay.',
      '<strong>Today\'s run</strong> is the same 20 questions for everyone. Misses only cost your streak, so play all 20 for the best score.'
    ],
    art: `<defs><radialGradient id="art-count-flash-bg" cx="0.35" cy="0.45" r="0.85"><stop offset="0" stop-color="#1c1a4a"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-count-flash-flash" cx="0.5" cy="0.5" r="0.6"><stop offset="0" stop-color="#FFD166" stop-opacity="0.22"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<filter id="art-count-flash-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<rect width="400" height="225" fill="url(#art-count-flash-bg)"/>
<rect x="14" y="16" width="232" height="194" rx="16" fill="#111522" stroke="#FFD166" stroke-opacity="0.7" stroke-width="2"/>
<rect x="14" y="16" width="232" height="194" rx="16" fill="url(#art-count-flash-flash)"/>
<g fill="none" stroke="#FFD166" stroke-width="3" stroke-linecap="round"><path d="M24 40V26h14"/><path d="M236 40V26h-14"/><path d="M24 186v14h14"/><path d="M236 186v14h-14"/></g>
<g filter="url(#art-count-flash-glow)" stroke-width="2.6" stroke-linejoin="round">
<g fill="#F472B6" fill-opacity="0.35" stroke="#F472B6"><circle cx="58" cy="62" r="14"/><circle cx="150" cy="128" r="14"/><circle cx="208" cy="62" r="13"/><circle cx="96" cy="172" r="13"/></g>
<g fill="#35D9F2" fill-opacity="0.35" stroke="#35D9F2"><rect x="94" y="44" width="24" height="24" rx="4"/><path d="M60 104l14 24h-28z"/><path d="M200 170l13-22 13 22z"/></g>
<g fill="#FFD166" fill-opacity="0.35" stroke="#FFD166"><path d="M150 40l4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.3-9.3-4.9-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.5z"/><path d="M212 104l4 8.2 9 1.3-6.5 6.4 1.5 9-8-4.3-8 4.3 1.5-9-6.5-6.4 9-1.3z"/></g>
<g fill="#A3E635" fill-opacity="0.35" stroke="#A3E635"><path d="M104 96h8v-8h8v8h8v8h-8v8h-8v-8h-8z"/><rect x="40" y="152" width="22" height="22" rx="4"/></g>
<g fill="#A78BFA" fill-opacity="0.35" stroke="#A78BFA"><circle cx="186" cy="92" r="11"/><path d="M146 168l12 20h-24z"/></g></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle">
<circle cx="150" cy="128" r="22" fill="none" stroke="#F472B6" stroke-width="2" stroke-dasharray="4 4"/>
<circle cx="164" cy="114" r="9" fill="#080A12" stroke="#F472B6" stroke-width="2"/><text x="164" y="118" font-size="11" fill="#ffffff">3</text></g>
<g font-family="system-ui,sans-serif" font-weight="900">
<text x="262" y="38" font-size="25" fill="#ffffff">COUNT</text><text x="262" y="63" font-size="25" fill="#FFD166">FLASH</text>
<text x="262" y="81" font-size="11" fill="#cfd3ea">HOW MANY</text><text x="262" y="96" font-size="11" fill="#F472B6">PINK <tspan fill="#cfd3ea">CIRCLES?</tspan></text></g>
<g fill="#111522" stroke-width="2"><rect x="262" y="104" width="58" height="48" rx="10" stroke="#8B5CF6" stroke-opacity="0.6"/><rect x="328" y="104" width="58" height="48" rx="10" stroke="#A3E635"/><rect x="262" y="160" width="58" height="48" rx="10" stroke="#8B5CF6" stroke-opacity="0.6"/><rect x="328" y="160" width="58" height="48" rx="10" stroke="#8B5CF6" stroke-opacity="0.6"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" font-size="24" text-anchor="middle" fill="#ffffff"><text x="291" y="137">3</text><text x="357" y="137" fill="#A3E635">4</text><text x="291" y="193">5</text><text x="357" y="193">6</text></g>
<path d="M16 6h228" stroke="#111522" stroke-width="6" stroke-linecap="round"/><path d="M16 6h70" stroke="#FFD166" stroke-width="4" stroke-linecap="round"/>`
  };
