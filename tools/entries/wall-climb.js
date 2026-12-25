'use strict';
// Page data for Gecko Spire. See tools/new-games.js for the fields.
module.exports = {
    slug: 'wall-climb', title: 'Gecko Spire', tag: 'Action', tagClass: '', category: 'action', v: '20261225-b8',
    desc: 'Tap to jump and kick off walls as a little gecko races up a tower of eight stages while the glowing tide rises below.',
    meta: 'Gecko Spire: a one tap climbing platformer for your phone. Your gecko runs by itself; tap to jump, tap on a wall to kick off it, and climb eight stages to the summit before the tide catches you. Free in your browser.',
    intro: 'Your gecko <strong>runs by itself</strong> and turns at walls. <strong>Tap</strong> to jump, and tap again while it clings to a wall to kick off it. Climb to the flag at the top of each stage before the <strong>glowing tide</strong> rising from below catches you.',
    hint: 'Phone: tap anywhere to jump, tap again on a wall to kick off it. Mouse: click. Keys: Space or Up.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: 1 }, { id: 'gems', label: 'Gems', init: 0 }],
    howIntro: 'A tower of hand-built ledges, eight stages tall, with a checkpoint flag at the top of each stage. A glowing tide rises from the bottom the whole time.',
    how: [
      '<strong>Jump:</strong> tap anywhere (or click, or press <kbd>Space</kbd> / <kbd>↑</kbd>). Your gecko keeps running and turns around when it meets a wall on the ground.',
      '<strong>Wall kicks:</strong> jump into a wall and the gecko clings and slides. Tap again to kick off the other way. Chain kicks without landing for bonus points.',
      '<strong>Fair timing:</strong> a tap just before you land is remembered, and you can still jump for a moment after running off a ledge.',
      '<strong>New things, one per stage:</strong> wall kicks, pink thorns, ash ledges that crumble, springs, moving lifts and updrafts. The last stage mixes them all.',
      '<strong>Hearts:</strong> thorns or the tide cost one of 3 hearts and send you back to the last flag. Every 10 gems gives a heart back.',
      '<strong>Risk or speed:</strong> gems sit off the safe line and cost time, while a fast climb to each flag earns a time bonus. You choose.',
      '<strong>The summit:</strong> reach the top of stage 8 to climb the spire. Then the Sky Towers go on, with a faster tide, for as long as you last.',
      '<strong>Today\'s run</strong> builds the same tower for everyone today. Every section of the tower is tested by a search over tap timings, so each one can be climbed ahead of the tide.'
    ],
    art: `<defs><linearGradient id="art-wall-climb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160c36"/><stop offset="1" stop-color="#05060f"/></linearGradient>
<linearGradient id="art-wall-climb-tide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.75"/><stop offset="1" stop-color="#14103c"/></linearGradient>
<radialGradient id="art-wall-climb-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A3E635" stop-opacity="0.55"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-wall-climb-sky)"/>
<g fill="#dfe6ff"><circle cx="40" cy="30" r="1.2"/><circle cx="120" cy="18" r="1"/><circle cx="300" cy="40" r="1.4"/><circle cx="350" cy="16" r="1"/><circle cx="210" cy="12" r="1.1"/></g>
<path d="M300 225V70l18-30 18 30v155z" fill="#8B5CF6" fill-opacity="0.12"/><path d="M60 225V100l12-22 12 22v125z" fill="#4D8DFF" fill-opacity="0.12"/>
<rect x="110" y="0" width="22" height="225" fill="#121730"/><rect x="268" y="0" width="22" height="225" fill="#121730"/>
<rect x="130" y="0" width="2" height="225" fill="#8B5CF6"/><rect x="268" y="0" width="2" height="225" fill="#8B5CF6"/>
<rect x="212" y="40" width="56" height="5" fill="#8B5CF6"/><rect x="132" y="96" width="60" height="5" fill="#35D9F2"/>
<rect x="196" y="150" width="54" height="5" fill="#F472B6"/><path d="M204 150l4-12 4 12zm10 0l4-12 4 12zm10 0l4-12 4 12z" fill="#F472B6"/>
<path d="M146 24h40" stroke="#FFD166" stroke-width="5"/><path d="M156 22V2" stroke="#dfe6ff" stroke-width="2"/><path d="M157 3l17 5-17 6z" fill="#FFD166"/>
<path d="M236 30l7 -9 7 9 -7 9z" fill="#FFD166"/>
<path d="M232 108 q24 -36 30 -60" stroke="#A3E635" stroke-width="2" stroke-dasharray="3 5" fill="none" stroke-opacity="0.7"/>
<circle cx="250" cy="96" r="30" fill="url(#art-wall-climb-glow)"/>
<g transform="translate(252 96) rotate(-90) scale(1.6)"><path d="M-8 1 q-10 1 -14 -5" stroke="#6fbf1f" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="0" rx="12" ry="7" fill="#A3E635"/><ellipse cx="12" cy="-5" rx="8" ry="6.5" fill="#A3E635"/><circle cx="14" cy="-9" r="4" fill="#fff"/><circle cx="15.2" cy="-9" r="2" fill="#080A12"/><circle cx="-4" cy="-4" r="2" fill="#35D9F2"/><circle cx="2" cy="-5" r="1.7" fill="#35D9F2"/><path d="M6 4l5 6M-5 4l-5 6M5 4l-4 6M-4 4l4 6" stroke="#8fd12a" stroke-width="2.5" stroke-linecap="round"/></g>
<path d="M0 196 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0V225H0z" fill="url(#art-wall-climb-tide)"/>
<path d="M0 196 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#b9f6ff" stroke-width="2.5" fill="none"/>
<g fill="#c8faff" fill-opacity="0.5"><circle cx="70" cy="210" r="2.5"/><circle cx="180" cy="216" r="2"/><circle cx="330" cy="208" r="3"/></g>`
  };
