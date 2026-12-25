'use strict';
// Page data for Tumbler Vault. See tools/new-games.js for the fields.
module.exports = {
  slug: 'code-crack', title: 'Tumbler Vault', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'brain'], v: '20261225-b7',
  desc: 'Crack vault codes by deduction: every try shows how many symbols sit in the right spot. Fewer tries pay far more.',
  meta: 'Tumbler Vault: a safecracking deduction game. Guess the hidden code of glowing symbols, read the gold dots and rings after every try, and crack eight stages of locks up to the Master Vault. Free in your browser.',
  intro: 'Each lock hides a code of glowing symbols. Set the tumblers and press <strong>TRY</strong>. A <strong>gold dot</strong> means one symbol is right and in the right spot; a <strong>ring</strong> means a right symbol in the wrong spot. Crack the code before the tries run out, or the alarm goes off. Three alarms end the run.',
  hint: 'Phone or mouse: tap symbols, then TRY. Hold a symbol to cross it off. Keys: 1-8 pick symbols, Enter tries, Backspace undoes, H buys a hint.',
  modes: true,
  stats: [{ id: 'level', label: 'Stage', init: 1 }, { id: 'alarms', label: 'Alarms', init: 3 }],
  howIntro: 'Tumbler Vault is a game of deduction. Every try tells you something; the trick is to pick tries that tell you the most.',
  how: [
    '<strong>Set a guess:</strong> tap symbol buttons to fill the tumblers from left to right. Tap a tumbler to clear it, or press <strong>UNDO</strong>. Press <strong>TRY</strong> when every tumbler is set.',
    '<strong>Read the pips:</strong> a gold dot for each symbol in the right spot, a ring for each right symbol in the wrong spot. The pips do not say which symbol they mean.',
    '<strong>Notes:</strong> hold a symbol button to cross it off. A try with no pips at all crosses its symbols off for you.',
    '<strong>Stages:</strong> codes grow from 3 to 5 tumblers and from 4 to 8 symbols. From stage 5, a symbol can appear more than once. Stage 8 is the <strong>Master Vault</strong>.',
    '<strong>Score:</strong> each lock pays its value times the tries you have left (the CRACK NOW number), plus a quick bonus that drains from your first tap, times your streak.',
    '<strong>Hints:</strong> HINT opens one tumbler for points and breaks your streak. Clean stages (no alarm) give an alarm back.',
    '<strong>After the Master Vault:</strong> go deeper for bigger locks with fewer tries, or cash out for a bonus for every alarm you still have.',
    '<strong>Fair locks:</strong> every stage was checked with a solver that cracks every possible code of that stage within its tries, with 2 or more to spare up to the Master Vault.',
    '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>8</kbd> pick symbols (Shift crosses off), <kbd>Enter</kbd> or <kbd>Space</kbd> tries, <kbd>Backspace</kbd> undoes, arrows move between tumblers, <kbd>H</kbd> buys a hint.',
    '<strong>Today\'s run</strong> gives everyone the same codes for the day.'
  ],
  art: `<defs><radialGradient id="art-code-crack-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#2a1f4a"/><stop offset="1" stop-color="#080a12"/></radialGradient>
<radialGradient id="art-code-crack-door" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#4b5580"/><stop offset="1" stop-color="#151a2e"/></radialGradient>
<radialGradient id="art-code-crack-light" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffd166" stop-opacity="0.75"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-code-crack-gem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#ffd166"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-code-crack-bg)"/>
<g stroke="#8b5cf6" stroke-opacity="0.12" fill="none"><rect x="6" y="6" width="120" height="100"/><rect x="132" y="6" width="120" height="100"/><rect x="258" y="6" width="136" height="100"/><rect x="6" y="112" width="180" height="107"/><rect x="192" y="112" width="202" height="107"/></g>
<circle cx="112" cy="112" r="96" fill="url(#art-code-crack-light)"/>
<circle cx="112" cy="112" r="74" fill="url(#art-code-crack-door)" stroke="#ffd166" stroke-width="4"/>
<circle cx="112" cy="112" r="60" fill="none" stroke="#0b0e1a" stroke-opacity="0.6" stroke-width="2" stroke-dasharray="3 7"/>
<g stroke="#ffd166" stroke-width="5" stroke-linecap="round"><path d="M112 66v-14M112 158v14M66 112h-14M158 112h14"/></g>
<circle cx="112" cy="112" r="24" fill="#0a0c16" stroke="#35d9f2" stroke-width="2.5"/>
<circle cx="117" cy="110" r="7" fill="#35d9f2"/>
<rect x="204" y="44" width="180" height="62" rx="12" fill="#05060c" stroke="#8b5cf6" stroke-width="2.5"/>
<rect x="214" y="52" width="36" height="46" rx="7" fill="#111522" stroke="#a3e635" stroke-width="2"/>
<rect x="258" y="52" width="36" height="46" rx="7" fill="#111522" stroke="#a3e635" stroke-width="2"/>
<rect x="302" y="52" width="36" height="46" rx="7" fill="#111522" stroke="#ffd166" stroke-width="2"/>
<rect x="346" y="52" width="30" height="46" rx="7" fill="#111522" stroke="#8b93b8" stroke-width="2"/>
<circle cx="232" cy="75" r="11" fill="#35d9f2"/>
<path d="M276 63l12 21h-24z" fill="#f472b6"/>
<path d="M320 62l10 13-10 13-10-13z" fill="url(#art-code-crack-gem)"/>
<text x="361" y="83" font-family="system-ui,sans-serif" font-weight="900" font-size="22" fill="#bcc8ff" fill-opacity="0.6" text-anchor="middle">?</text>
<g transform="translate(204 128)">
<rect width="180" height="34" rx="8" fill="#0c0f1c" stroke="#35d9f2" stroke-opacity="0.35"/>
<circle cx="20" cy="17" r="8" fill="#a3e635"/><path d="M34 23h14l-7-13z" fill="#f472b6"/><path d="M62 8l7 9-7 9-7-9z" fill="#ffd166"/><path d="M84 8l2.6 6 6.4.6-4.8 4.3 1.4 6.3L84 22l-5.6 3.2 1.4-6.3L75 14.6l6.4-.6z" fill="#b48cff"/>
<circle cx="116" cy="17" r="5" fill="#ffd166"/><circle cx="131" cy="17" r="5" fill="#ffd166"/><circle cx="146" cy="17" r="4.5" fill="none" stroke="#35d9f2" stroke-width="2.2"/><circle cx="161" cy="17" r="2" fill="#8b93b8"/>
</g>
<g transform="translate(204 170)">
<rect width="180" height="34" rx="8" fill="#0c0f1c" stroke="#a3e635" stroke-opacity="0.6"/>
<circle cx="20" cy="17" r="8" fill="#35d9f2"/><path d="M34 23h14l-7-13z" fill="#f472b6"/><path d="M62 8l7 9-7 9-7-9z" fill="#ffd166"/><rect x="77" y="10" width="14" height="14" rx="3" fill="#a3e635"/>
<circle cx="116" cy="17" r="5" fill="#ffd166"/><circle cx="131" cy="17" r="5" fill="#ffd166"/><circle cx="146" cy="17" r="5" fill="#ffd166"/><circle cx="161" cy="17" r="4.5" fill="none" stroke="#35d9f2" stroke-width="2.2"/>
</g>`
};
