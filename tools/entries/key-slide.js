'use strict';
// Page data for Key Slide. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'strategy'] (puzzle first).
module.exports = {
    slug: 'key-slide', title: 'Key Slide', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'strategy'], v: '20261212-b5',
    desc: 'Slide glowing bars along their length to free the gold key from a neon vault. Every lock is new, and a solver sets par.',
    meta: 'Key Slide: a sliding-block unlock puzzle in a neon vault. Slide glowing bars out of the way so the gold key can escape, beat the par set by a built-in solver, and handle fixed bolts and 7x7 vaults in endless generated locks or today\'s 5-lock run. Free in your browser.',
    intro: 'Bars slide only <strong>along their own length</strong>. Move them out of the way so the <strong>gold key</strong> can slide out of the exit on the right. Open each lock in as few moves as you can: par is the best possible.',
    hint: 'Phone or mouse: drag a bar to slide it. Keys: Q / E (or Tab) pick a bar, arrows slide it, U undo, H hint, R reset.',
    modes: true,
    stats: [{ id: 'level', label: 'Lock', init: 1 }, { id: 'moves', label: 'Moves', init: 0 }],
    howIntro: 'Each lock is a square vault packed with glowing bars and one gold key. The key sits on the row with the exit. Every lock is generated fresh, and a solver searches every position it can reach to prove it can be opened and to set par, the fewest moves.',
    how: [
      '<strong>Slide:</strong> drag a bar with your finger or mouse. Flat bars move left and right, upright bars move up and down. They never turn and never jump over each other.',
      '<strong>Moves:</strong> sliding one bar any distance is one move. Sliding the same bar again straight after still counts as that one move.',
      '<strong>Escape:</strong> get the gold key to the glowing exit on the right edge and it slides out. That opens the lock.',
      '<strong>Stars:</strong> open a lock in par moves for 3 stars. Up to half again over par still earns 2 stars. Perfect locks in a row add a streak bonus.',
      '<strong>Undo, reset and hint:</strong> undo puts the last bar back and reset puts every bar back, but neither gives the moves back. A hint shows the best next slide and costs 30 points.',
      '<strong>Bolts and bigger vaults:</strong> later locks add hex bolts that never move, and 7x7 vaults with the exit one row lower.',
      '<strong>Endless:</strong> every move uses one charge. Each opened lock pays charge back, more for fewer moves, but less as the locks get harder. When the charge runs out the vault seals.',
      '<strong>Today\'s run</strong> gives everyone the same 5 locks with no charge. Your total moves against the total par is the number to beat.',
      '<strong>Keyboard:</strong> <kbd>Q</kbd> <kbd>E</kbd> or <kbd>Tab</kbd> pick a bar, an arrow along the bar slides it one step, an arrow across it picks the next bar that way. <kbd>U</kbd> undo, <kbd>H</kbd> hint, <kbd>R</kbd> reset.'
    ],
    art: `<defs><radialGradient id="art-key-slide-bg" cx="0.42" cy="0.5" r="0.8"><stop offset="0" stop-color="#1b1f45"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<filter id="art-key-slide-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="art-key-slide-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a6"/><stop offset="0.55" stop-color="#FFD166"/><stop offset="1" stop-color="#c9932c"/></linearGradient>
<linearGradient id="art-key-slide-frame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2342"/><stop offset="1" stop-color="#10142a"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-key-slide-bg)"/>
<g fill="none" stroke="#4D8DFF" stroke-opacity="0.12" stroke-width="2"><circle cx="160" cy="112" r="150"/><circle cx="160" cy="112" r="126"/></g>
<g stroke="#8B5CF6" stroke-opacity="0.18" stroke-width="2"><path d="M160 -26v14M160 236v14M298 112h14M8 112h14M258 14l9-9M53 219l9-9M258 210l9 9M53 5l9 9"/></g>
<rect x="64" y="17" width="192" height="192" rx="14" fill="url(#art-key-slide-frame)" stroke="#8B5CF6" stroke-opacity="0.8" stroke-width="2"/>
<rect x="74" y="27" width="172" height="172" rx="6" fill="#090c18"/>
<g fill="#4D8DFF" fill-opacity="0.06"><rect x="76" y="29" width="25" height="25" rx="4"/><rect x="105" y="29" width="25" height="25" rx="4"/><rect x="134" y="29" width="25" height="25" rx="4"/><rect x="163" y="29" width="25" height="25" rx="4"/><rect x="192" y="29" width="25" height="25" rx="4"/><rect x="221" y="29" width="25" height="25" rx="4"/>
<rect x="76" y="58" width="25" height="25" rx="4"/><rect x="105" y="58" width="25" height="25" rx="4"/><rect x="221" y="58" width="25" height="25" rx="4"/><rect x="76" y="116" width="25" height="25" rx="4"/><rect x="134" y="145" width="25" height="25" rx="4"/><rect x="192" y="174" width="25" height="25" rx="4"/><rect x="221" y="145" width="25" height="25" rx="4"/></g>
<rect x="244" y="88" width="40" height="24" fill="#FFD166" fill-opacity="0.55" filter="url(#art-key-slide-blur)"/>
<rect x="246" y="89" width="12" height="25" fill="#090c18"/>
<path d="M246 89h14M246 112h14" stroke="#FFD166" stroke-width="3"/>
<g fill="none" stroke-linecap="round" stroke-width="3">
<rect x="166" y="31" width="22" height="80" rx="7" fill="#131a33" stroke="#F472B6"/><path d="M177 44v54" stroke="#F472B6" stroke-opacity="0.85"/>
<rect x="224" y="118" width="20" height="79" rx="7" fill="#131a33" stroke="#8B5CF6"/><path d="M234 130v55" stroke="#8B5CF6" stroke-opacity="0.85"/>
<rect x="78" y="147" width="80" height="22" rx="7" fill="#131a33" stroke="#4D8DFF"/><path d="M92 158h52" stroke="#4D8DFF" stroke-opacity="0.85"/>
<rect x="136" y="60" width="22" height="51" rx="7" fill="#131a33" stroke="#F472B6"/><path d="M147 72v27" stroke="#F472B6" stroke-opacity="0.85"/>
<rect x="166" y="118" width="51" height="22" rx="7" fill="#131a33" stroke="#35D9F2"/><path d="M178 129h27" stroke="#35D9F2" stroke-opacity="0.85"/>
<rect x="78" y="176" width="51" height="21" rx="7" fill="#131a33" stroke="#35D9F2"/><path d="M90 186.5h27" stroke="#35D9F2" stroke-opacity="0.85"/>
<rect x="107" y="31" width="22" height="80" rx="7" fill="#131a33" stroke="#8B5CF6"/><path d="M118 44v54" stroke="#8B5CF6" stroke-opacity="0.85"/>
</g>
<path d="M204 176l8 -4.6 8 4.6v9.2l-8 4.6 -8 -4.6z" fill="#3a4266" stroke="#9aa3c7" stroke-width="2"/>
<path d="M210 178.5l4 4.6M214 178.5l-4 4.6" stroke="#dfe5ff" stroke-opacity="0.6" stroke-width="1.6"/>
<g stroke="#FFD166" stroke-linecap="round"><path d="M264 93h26" stroke-opacity="0.35" stroke-width="3"/><path d="M258 102h36" stroke-opacity="0.6" stroke-width="3"/><path d="M266 111h24" stroke-opacity="0.3" stroke-width="3"/></g>
<rect x="296" y="78" width="70" height="48" rx="13" fill="#FFD166" fill-opacity="0.45" filter="url(#art-key-slide-blur)"/>
<rect x="298" y="88" width="62" height="28" rx="9" fill="url(#art-key-slide-key)" stroke="#FFD166" stroke-width="2"/>
<g fill="none" stroke="#3b2800" stroke-width="3.2" stroke-linecap="round"><circle cx="313" cy="102" r="6.5"/><path d="M319.5 102h33M348 102v7M340 102v5"/></g>
<circle cx="310.5" cy="99.5" r="1.8" fill="#ffffff" fill-opacity="0.6"/>
<g fill="#FFD166"><circle cx="376" cy="70" r="2.5"/><circle cx="372" cy="134" r="2"/><circle cx="340" cy="150" r="1.6"/><circle cx="384" cy="86" r="1.6"/></g>
<path d="M306 168l3.5 7 7.7 1.1-5.6 5.4 1.3 7.6-6.9-3.6-6.9 3.6 1.3-7.6-5.6-5.4 7.7-1.1z" fill="#FFD166"/><path d="M339 168l3.5 7 7.7 1.1-5.6 5.4 1.3 7.6-6.9-3.6-6.9 3.6 1.3-7.6-5.6-5.4 7.7-1.1z" fill="#FFD166"/><path d="M372 168l3.5 7 7.7 1.1-5.6 5.4 1.3 7.6-6.9-3.6-6.9 3.6 1.3-7.6-5.6-5.4 7.7-1.1z" fill="#A3E635"/>`
  };
