'use strict';
// Page data for Putt Planet. See tools/new-games.js for the fields.
module.exports = {
    slug: 'putt-planet', title: 'Putt Planet', tag: 'Sports', tagClass: '', category: 'puzzle', v: '20261212-1',
    desc: 'Mini golf in space where planets bend every putt, across nine new holes each round.',
    meta: 'Putt Planet: space mini golf. Pull back and let go to putt, let planets curve your shot, use wormholes and boost pads, dodge black holes, and beat par over nine holes. Free in your browser.',
    intro: 'Pull back from the ball and let go to putt. <strong>Planets bend your path</strong> with gravity. Sink all nine holes in as few strokes as you can, and go for a hole in one.',
    hint: 'Phone or mouse: drag back anywhere and let go. Keys: arrows to aim, hold Space to charge, let go to shoot.',
    modes: true,
    stats: [{ id: 'hole', label: 'Hole', init: '1/9' }, { id: 'strokes', label: 'Strokes', init: 0 }],
    howIntro: 'Every round is a fresh nine hole course in deep space. Every hole is tested before you play it, so there is always a way in.',
    how: [
      '<strong>Putt:</strong> press anywhere, pull back away from where you want to go, and let go. The further you pull, the harder the shot. The dotted line shows how the shot starts.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> to aim (<kbd>↑</kbd> <kbd>↓</kbd> for fine aim), hold <kbd>Space</kbd> to charge, let go to shoot. Power rises and falls while you hold.',
      '<strong>Gravity:</strong> planets pull the ball as it passes. Use them to curve round obstacles. A ball going too fast skips over the cup, so drop it in gently.',
      '<strong>Hazards and helpers:</strong> pink bumpers kick the ball away, green pads boost it, wormholes send it to their twin, asteroids drift and knock it, and black holes swallow it for a one stroke penalty.',
      '<strong>Scoring:</strong> beat par for big points. A hole in one is worth 1,000. Trick shots through wormholes, off bumpers or around planets earn bonuses, and holes at par or better in a row build a streak.',
      '<strong>Today\'s course</strong> is the same nine holes for everyone for the day.'
    ],
    art: `<defs><radialGradient id="art-pp-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#141b4d"/><stop offset="1" stop-color="#04050d"/></radialGradient>
<radialGradient id="art-pp-pl" cx="0.32" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.2" stop-color="#ff9f1c"/><stop offset="1" stop-color="#5a2a00"/></radialGradient>
<radialGradient id="art-pp-pl2" cx="0.32" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.2" stop-color="#a77bff"/><stop offset="1" stop-color="#1e0e4d"/></radialGradient>
<radialGradient id="art-pp-gl" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#7df9ff" stop-opacity="0.9"/><stop offset="1" stop-color="#7df9ff" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-pp-bg)"/>
<g fill="#fff"><circle cx="30" cy="30" r="1"/><circle cx="90" cy="180" r="1.2"/><circle cx="150" cy="20" r="0.8"/><circle cx="370" cy="40" r="1.1"/><circle cx="330" cy="200" r="0.9"/><circle cx="250" cy="15" r="1"/><circle cx="20" cy="120" r="0.8"/><circle cx="385" cy="130" r="1"/></g>
<rect x="14" y="12" width="372" height="201" rx="14" fill="none" stroke="#6e8cff" stroke-opacity="0.55" stroke-width="2"/>
<circle cx="190" cy="118" r="70" fill="none" stroke="#ff9f1c" stroke-opacity="0.16" stroke-dasharray="3 6"/>
<circle cx="190" cy="118" r="50" fill="none" stroke="#ff9f1c" stroke-opacity="0.12" stroke-width="1.5"/>
<ellipse cx="190" cy="118" rx="50" ry="12" fill="none" stroke="#ff9f1c" stroke-opacity="0.5" stroke-width="3" transform="rotate(-18 190 118)"/>
<circle cx="190" cy="118" r="30" fill="url(#art-pp-pl)"/>
<path d="M141 133 A50 12 -18 0 0 239 103" fill="none" stroke="#ffc46b" stroke-width="3" transform="rotate(0)"/>
<circle cx="318" cy="168" r="17" fill="url(#art-pp-pl2)"/>
<path d="M62 190 C 110 150, 120 70, 190 40 S 300 50, 322 72" fill="none" stroke="#7df9ff" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>
<circle cx="62" cy="190" r="18" fill="url(#art-pp-gl)"/><circle cx="62" cy="190" r="6.5" fill="#fff"/>
<circle cx="330" cy="76" r="10" fill="#000" stroke="#e9feff" stroke-width="2"/>
<path d="M330 75 V40" stroke="#e9feff" stroke-width="2"/><path d="M330 40 q12 3 24 7 l-24 8z" fill="#ff4fa3"/>
<circle cx="80" cy="58" r="11" fill="#2a0a1f" stroke="#ff4fa3" stroke-width="3"/><circle cx="80" cy="58" r="3.5" fill="#ff8fc4"/>`
  };
