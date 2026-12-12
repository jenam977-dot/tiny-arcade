'use strict';
// Page data for Odd Glow. See tools/new-games.js for the fields.
module.exports = {
    slug: 'odd-glow', title: 'Odd Glow', tag: 'Brain', tagClass: '', category: 'brain', v: '20261212-b2',
    desc: 'One glowing shape in the grid is different. Spot it and tap it before the timer bar runs dry.',
    meta: 'Odd Glow: a fast find-the-odd-one-out game. Spot the one glowing shape that differs in shade, size, turn, a missing line, a mirror image, spin or pulse, as grids grow from 2x2 to 7x7. Free in your browser.',
    intro: 'Every grid hides <strong>one shape that is different</strong>. Tap it before the timer bar runs out. Fast finds add bonus time and build a streak; a wrong tap costs time.',
    hint: 'Phone or mouse: tap the odd one. Keys: arrows move the highlight, Space picks.',
    modes: true,
    stats: [{ id: 'round', label: 'Round', init: 1 }, { id: 'streak', label: 'Streak', init: 0 }],
    howIntro: 'A grid of glowing shapes appears. All of them match except one. Find it, tap it, and the next grid appears at once.',
    how: [
      '<strong>Tap</strong> the shape that is different. A correct tap adds time to the bar; a wrong tap takes 2.5 seconds away and resets your streak.',
      '<strong>Fast finds</strong> earn a second of bonus time and half as many points again.',
      '<strong>Streak:</strong> every find in a row raises your multiplier by 0.1, up to x4.',
      '<strong>Seven twists:</strong> a different shade, a different size, a small turn, a missing line, a mirror image, a shape that spins at its own speed, and one that pulses to its own beat. New twists unlock as you go, with a note the first time.',
      '<strong>Growing grids:</strong> from 2&times;2 up to 7&times;7, and the differences get subtler. They never get too small to see on a phone.',
      '<strong>Learn as you play:</strong> after every find, the odd one is shown next to the others with what was different. Stuck for 5 seconds? A hint names the twist.',
      '<strong>Keyboard:</strong> arrows move the highlight, <kbd>Space</kbd> or <kbd>Enter</kbd> picks.',
      '<strong>Today\'s run</strong> gives everyone the same rounds for the day.'
    ],
    art: `<defs><radialGradient id="art-odd-glow-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#1a1840"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-odd-glow-halo"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-odd-glow-soft"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.35"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<g id="art-odd-glow-flag" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-6 -11V11M-6 -11L9 -5.5L-6 0M-11.5 11H1.5"/></g></defs>
<rect width="400" height="225" fill="url(#art-odd-glow-bg)"/>
<g fill="#111522" stroke="#8B5CF6" stroke-opacity="0.3">
<rect x="112" y="22" width="40" height="40" rx="8"/><rect x="158" y="22" width="40" height="40" rx="8"/><rect x="204" y="22" width="40" height="40" rx="8"/><rect x="250" y="22" width="40" height="40" rx="8"/>
<rect x="112" y="68" width="40" height="40" rx="8"/><rect x="158" y="68" width="40" height="40" rx="8"/><rect x="204" y="68" width="40" height="40" rx="8"/><rect x="250" y="68" width="40" height="40" rx="8"/>
<rect x="112" y="114" width="40" height="40" rx="8"/><rect x="158" y="114" width="40" height="40" rx="8"/><rect x="204" y="114" width="40" height="40" rx="8"/><rect x="250" y="114" width="40" height="40" rx="8"/>
<rect x="112" y="160" width="40" height="40" rx="8"/><rect x="158" y="160" width="40" height="40" rx="8"/><rect x="204" y="160" width="40" height="40" rx="8"/><rect x="250" y="160" width="40" height="40" rx="8"/></g>
<g fill="url(#art-odd-glow-soft)"><circle cx="132" cy="42" r="22"/><circle cx="178" cy="42" r="22"/><circle cx="224" cy="42" r="22"/><circle cx="270" cy="42" r="22"/><circle cx="132" cy="88" r="22"/><circle cx="178" cy="88" r="22"/><circle cx="270" cy="88" r="22"/><circle cx="132" cy="134" r="22"/><circle cx="178" cy="134" r="22"/><circle cx="224" cy="134" r="22"/><circle cx="270" cy="134" r="22"/><circle cx="132" cy="180" r="22"/><circle cx="178" cy="180" r="22"/><circle cx="224" cy="180" r="22"/><circle cx="270" cy="180" r="22"/></g>
<g stroke="#35D9F2" stroke-width="3.2"><use href="#art-odd-glow-flag" x="132" y="42"/><use href="#art-odd-glow-flag" x="178" y="42"/><use href="#art-odd-glow-flag" x="224" y="42"/><use href="#art-odd-glow-flag" x="270" y="42"/><use href="#art-odd-glow-flag" x="132" y="88"/><use href="#art-odd-glow-flag" x="178" y="88"/><use href="#art-odd-glow-flag" x="270" y="88"/><use href="#art-odd-glow-flag" x="132" y="134"/><use href="#art-odd-glow-flag" x="178" y="134"/><use href="#art-odd-glow-flag" x="224" y="134"/><use href="#art-odd-glow-flag" x="270" y="134"/><use href="#art-odd-glow-flag" x="132" y="180"/><use href="#art-odd-glow-flag" x="178" y="180"/><use href="#art-odd-glow-flag" x="224" y="180"/><use href="#art-odd-glow-flag" x="270" y="180"/></g>
<circle cx="224" cy="88" r="34" fill="url(#art-odd-glow-halo)"/>
<rect x="203" y="67" width="42" height="42" rx="9" fill="none" stroke="#FFD166" stroke-width="3"/>
<g stroke="#FFD166" stroke-width="3.4" transform="translate(224 88) scale(-1 1)"><use href="#art-odd-glow-flag"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="62" y="102" font-size="30" fill="#ffffff">ODD</text><text x="62" y="132" font-size="30" fill="#F472B6">GLOW</text><text x="345" y="100" font-size="11" fill="#8a93b8" letter-spacing="2">FIND</text><text x="345" y="120" font-size="22" fill="#FFD166">1</text><text x="345" y="138" font-size="11" fill="#8a93b8" letter-spacing="2">OF 16</text></g>
<path d="M20 205h80" stroke="#35D9F2" stroke-width="6" stroke-linecap="round"/><path d="M20 205h140" stroke="#35D9F2" stroke-opacity="0.2" stroke-width="6" stroke-linecap="round"/>
<path d="M300 205h80" stroke="#8B5CF6" stroke-opacity="0.5" stroke-width="2"/>`
  };
