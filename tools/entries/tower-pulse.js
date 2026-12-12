'use strict';
// Page data for Tower Pulse. See tools/new-games.js for the fields.
module.exports = {
    slug: 'tower-pulse', title: 'Tower Pulse', tag: 'Strategy', tagClass: '', category: 'strategy', v: '20261212-b2',
    desc: 'Build pulse, spark and beam towers along one glowing path, call waves early for bonus energy and hold the core.',
    meta: 'Tower Pulse: a compact tower defence for your phone. Build pulse, spark and beam towers beside a winding neon path, upgrade them, call waves early for bonus energy and beat a boss every fifth wave. Free in your browser.',
    intro: 'Enemies march down the glowing path toward your core. <strong>Tap a pad</strong> to build a tower, <strong>tap a tower</strong> to upgrade or sell it, and send waves <strong>early</strong> for bonus energy.',
    hint: 'Phone or mouse: tap pads, towers and buttons. Keys: arrows move, 1 2 3 build, U upgrade, X sell, Space sends the next wave, F speeds up.',
    modes: true,
    stats: [{ id: 'wave', label: 'Wave', init: 0 }, { id: 'lives', label: 'Lives', init: 20 }],
    howIntro: 'You guard a glowing core at the end of a single winding path. Every enemy that reaches it costs a life, and you have twenty.',
    how: [
      '<strong>Build:</strong> tap an empty pad beside the path, then pick a tower in the bar below. You can also pick the tower first and then tap a pad.',
      '<strong>Pulse</strong> (cyan) hits everything around it and slows it down. <strong>Spark</strong> (gold) fires fast single shots. <strong>Beam</strong> (pink) fires a long line that pierces every enemy on it and ignores armour.',
      '<strong>Upgrade or sell:</strong> tap a tower to see its range, then Upgrade (up to level 3) or Sell for 70% back.',
      '<strong>Energy</strong> comes from kills and from clearing waves. Press <strong>Early</strong> (or <kbd>Space</kbd>) to send the next wave before its timer runs out: the more time left, the bigger the bonus.',
      '<strong>Enemies:</strong> green swarms, gold fast darts, blue armoured blocks (beams pierce armour), pink splitters that break in two, and violet shielded ones (pulses pop shields). A boss comes every fifth wave, and beating it lets you pick one of three upgrades.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> jump between pads, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> build Pulse, Spark or Beam, <kbd>U</kbd> upgrades, <kbd>X</kbd> sells, <kbd>F</kbd> toggles double speed.',
      '<strong>Score:</strong> points for every kill, every wave you clear and every second you call a wave early.',
      '<strong>Today\'s run</strong> gives everyone the same path, waves and upgrade offers for the day.'
    ],
    art: `<defs><radialGradient id="art-tower-pulse-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#151A3A"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<filter id="art-tower-pulse-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<linearGradient id="art-tower-pulse-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F472B6" stop-opacity="0.2"/><stop offset="0.5" stop-color="#F472B6"/><stop offset="1" stop-color="#F472B6" stop-opacity="0.1"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-tower-pulse-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.22"><circle cx="40" cy="30" r="1.4"/><circle cx="90" cy="30" r="1.4"/><circle cx="140" cy="30" r="1.4"/><circle cx="190" cy="30" r="1.4"/><circle cx="240" cy="30" r="1.4"/><circle cx="290" cy="30" r="1.4"/><circle cx="340" cy="30" r="1.4"/><circle cx="40" cy="195" r="1.4"/><circle cx="140" cy="195" r="1.4"/><circle cx="240" cy="195" r="1.4"/><circle cx="340" cy="195" r="1.4"/></g>
<g fill="none" stroke-linejoin="round" stroke-linecap="round">
<path d="M-10 52 H300 V112 H70 V172 H410" stroke="#8B5CF6" stroke-opacity="0.14" stroke-width="46"/>
<path d="M-10 52 H300 V112 H70 V172 H410" stroke="#4D8DFF" stroke-opacity="0.3" stroke-width="34"/>
<path d="M-10 52 H300 V112 H70 V172 H410" stroke="#0E1329" stroke-width="28"/>
<path d="M-10 52 H300 V112 H70 V172 H410" stroke="#35D9F2" stroke-opacity="0.55" stroke-width="2.5" stroke-dasharray="3 14"/>
</g>
<circle cx="150" cy="82" r="58" fill="#35D9F2" fill-opacity="0.07" stroke="#35D9F2" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="6 6"/>
<circle cx="150" cy="82" r="38" fill="none" stroke="#35D9F2" stroke-opacity="0.35" stroke-width="3"/>
<path d="M226 142 L398 112" stroke="url(#art-tower-pulse-beam)" stroke-width="16" stroke-linecap="round" filter="url(#art-tower-pulse-glow)"/>
<path d="M226 142 L398 112" stroke="#FFE7F4" stroke-width="3" stroke-linecap="round"/>
<g><rect x="130" y="62" width="40" height="40" rx="10" fill="#0F1430" stroke="#8B5CF6" stroke-opacity="0.6"/><circle cx="150" cy="82" r="22" fill="#35D9F2" fill-opacity="0.25" filter="url(#art-tower-pulse-glow)"/><circle cx="150" cy="82" r="15" fill="#0B1024" stroke="#35D9F2" stroke-width="2.5"/><circle cx="150" cy="82" r="6" fill="#35D9F2"/><path d="M140 76 a11 11 0 0 1 9 -5" stroke="#35D9F2" stroke-width="2" fill="none"/></g>
<g><rect x="206" y="122" width="40" height="40" rx="10" fill="#0F1430" stroke="#8B5CF6" stroke-opacity="0.6"/><circle cx="226" cy="142" r="22" fill="#F472B6" fill-opacity="0.3" filter="url(#art-tower-pulse-glow)"/><circle cx="226" cy="142" r="15" fill="#0B1024" stroke="#F472B6" stroke-width="2.5"/><path d="M239 140 L219 151 L222 142 L217 134z" fill="#F472B6"/></g>
<g><rect x="330" y="72" width="40" height="40" rx="10" fill="#0F1430" stroke="#8B5CF6" stroke-opacity="0.6"/><circle cx="350" cy="92" r="22" fill="#FFD166" fill-opacity="0.28" filter="url(#art-tower-pulse-glow)"/><circle cx="350" cy="92" r="15" fill="#0B1024" stroke="#FFD166" stroke-width="2.5"/><path d="M350 82 l2.5 7.5 7.5 2.5 -7.5 2.5 -2.5 7.5 -2.5 -7.5 -7.5 -2.5 7.5 -2.5z" fill="#FFD166"/><path d="M342 86 L320 70" stroke="#FFD166" stroke-width="4" stroke-linecap="round"/></g>
<path d="M300 66 L276 58" stroke="#FFD166" stroke-width="3" stroke-linecap="round" stroke-opacity="0.6"/><circle cx="300" cy="66" r="3" fill="#FFF4D6"/>
<g filter="url(#art-tower-pulse-glow)"><circle cx="122" cy="52" r="10" fill="#A3E635" fill-opacity="0.5"/><circle cx="300" cy="84" r="12" fill="#4D8DFF" fill-opacity="0.5"/></g>
<path d="M130 52 l-14 8 4 -8 -4 -8z" fill="#A3E635"/><path d="M106 52 l-14 8 4 -8 -4 -8z" fill="#A3E635"/><path d="M174 52 l-14 8 4 -8 -4 -8z" fill="#A3E635" fill-opacity="0.9"/>
<circle cx="155" cy="54" r="8" fill="none" stroke="#35D9F2" stroke-opacity="0.7" stroke-width="1.5"/>
<rect x="290" y="74" width="20" height="20" rx="3" fill="#0A0D1C" stroke="#4D8DFF" stroke-width="3" transform="rotate(14 300 84)"/><rect x="296" y="80" width="8" height="8" fill="#4D8DFF" transform="rotate(14 300 84)"/>
<g transform="translate(252 112)"><circle r="16" fill="#8B5CF6" fill-opacity="0.14" stroke="#C4B5FD" stroke-opacity="0.8" stroke-width="2"/><path d="M0 -10 L8.7 -5 L8.7 5 L0 10 L-8.7 5 L-8.7 -5z" fill="#0A0D1C" stroke="#8B5CF6" stroke-width="2.4"/></g>
<g transform="translate(118 172)"><circle r="12" fill="#0A0D1C" stroke="#F472B6" stroke-width="2.5"/><circle cx="-4.5" r="4.5" fill="#F472B6"/><circle cx="4.5" r="4.5" fill="#F472B6"/></g>
<g transform="translate(376 172)"><circle r="34" fill="#FFD166" fill-opacity="0.3" filter="url(#art-tower-pulse-glow)"/><path d="M0 -22 L18 0 L0 22 L-18 0z" fill="#1B1430" stroke="#FFD166" stroke-width="3"/><path d="M0 -10 L8 0 L0 10 L-8 0z" fill="#FFD166"/></g>
<g transform="translate(14 52)"><circle r="20" fill="#8B5CF6" fill-opacity="0.35" filter="url(#art-tower-pulse-glow)"/><path d="M-13 -4 a14 14 0 0 1 24 -6" stroke="#F472B6" stroke-width="2.5" fill="none"/><path d="M13 4 a14 14 0 0 1 -24 6" stroke="#8B5CF6" stroke-width="2.5" fill="none"/></g>`
  };
