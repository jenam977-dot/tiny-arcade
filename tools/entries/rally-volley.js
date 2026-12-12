'use strict';
// Page data for Rally Volley. See tools/new-games.js for the fields.
module.exports = {
    slug: 'rally-volley', title: 'Rally Volley', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'arcade'], v: '20261212-b4',
    desc: 'Neon table tennis against a ladder of rivals: angle shots off the paddle edge, flick to curve the ball, and win long, fast rallies.',
    meta: 'Rally Volley: a top-down neon table tennis game. Angle the ball off your paddle, flick to add spin that curves it, and beat a ladder of tougher computer opponents to 7 points. Free in your browser.',
    intro: 'Return every ball with your paddle at the bottom. Where the ball meets the paddle <strong>sets the angle</strong>: the middle sends it straight, the edges send it wide. Move fast as you hit to <strong>add spin</strong> and curve it past your opponent. First to 7 points wins the match.',
    hint: 'Phone: drag anywhere to move the paddle, tap to serve. Mouse: move to aim, click to serve. Keys: ← → or A D to move, Space to serve.',
    modes: true,
    stats: [{ id: 'opp', label: 'Opponent', init: 'Kip' }, { id: 'match', label: 'Match', init: '0–0' }],
    howIntro: 'You play table tennis seen from above, against a computer opponent at the top of the table. The ball bounces off the side rails, so you can bank shots, but it must never get past your paddle.',
    how: [
      '<strong>Angle:</strong> a ball that hits the middle of your paddle goes straight back. The nearer the edge it hits, the wider it goes, up to a sharp diagonal.',
      '<strong>Spin:</strong> move the paddle fast at the moment you hit, a flick, and the ball takes spin and curves the way you moved. Curving shots fool opponents and turn into winners.',
      '<strong>Rallies speed up:</strong> every hit makes the ball a little faster. Long rallies bring speed lines, a heartbeat and a rally counter; win one and the crowd roars.',
      '<strong>Serving</strong> swaps every two points. On your serve, tap or press <kbd>Space</kbd>, and move as you serve to angle and curve it.',
      '<strong>Matches:</strong> first to 7 points wins. Each new opponent moves faster, reads your shots better, uses more spin and places the ball more cleverly. Lose a match and the run is over.',
      '<strong>Score:</strong> points you win are worth more after long rallies, aces and curving winners. Winning a match adds a bonus that grows with each opponent, and a big one for a 7–0 sweep.',
      '<strong>Always fair:</strong> before your opponent hits, it tests its shots with the game\'s own physics and only plays ones your paddle can reach at full speed, even if you were moving the wrong way.',
      '<strong>Controls:</strong> on a phone, drag anywhere and the paddle follows your finger like a touchpad. With a mouse the paddle follows the pointer. With keys, use <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd>.',
      '<strong>Today\'s run</strong> gives everyone the same five opponents for the day. Beat all five to be champion.'
    ],
    art: `<defs><linearGradient id="art-rally-volley-table" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1a4a"/><stop offset="0.5" stop-color="#0e1328"/><stop offset="1" stop-color="#0b2a3a"/></linearGradient>
<radialGradient id="art-rally-volley-ball"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-rally-volley-cy"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.55"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-rally-volley-pk"><stop offset="0" stop-color="#F472B6" stop-opacity="0.5"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-rally-volley-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#151a36"/><stop offset="1" stop-color="#080A12"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-rally-volley-bg)"/>
<g fill-opacity="0.55"><circle cx="40" cy="12" r="4" fill="#8B5CF6"/><circle cx="66" cy="10" r="4" fill="#35D9F2"/><circle cx="92" cy="13" r="4" fill="#F472B6"/><circle cx="118" cy="9" r="4" fill="#A3E635"/><circle cx="144" cy="12" r="4" fill="#FFD166"/><circle cx="170" cy="10" r="4" fill="#4D8DFF"/><circle cx="230" cy="12" r="4" fill="#8B5CF6"/><circle cx="256" cy="9" r="4" fill="#F472B6"/><circle cx="282" cy="13" r="4" fill="#35D9F2"/><circle cx="308" cy="10" r="4" fill="#FFD166"/><circle cx="334" cy="12" r="4" fill="#A3E635"/><circle cx="360" cy="10" r="4" fill="#4D8DFF"/>
<circle cx="40" cy="214" r="4" fill="#35D9F2"/><circle cx="66" cy="216" r="4" fill="#FFD166"/><circle cx="92" cy="213" r="4" fill="#8B5CF6"/><circle cx="118" cy="216" r="4" fill="#F472B6"/><circle cx="282" cy="214" r="4" fill="#A3E635"/><circle cx="308" cy="216" r="4" fill="#35D9F2"/><circle cx="334" cy="213" r="4" fill="#F472B6"/><circle cx="360" cy="215" r="4" fill="#8B5CF6"/></g>
<rect x="28" y="28" width="344" height="169" rx="10" fill="url(#art-rally-volley-table)" stroke="#8B5CF6" stroke-width="3"/>
<path d="M38 112.5h324" stroke="#F4F7FF" stroke-opacity="0.22" stroke-width="2" stroke-dasharray="10 10"/>
<path d="M200 22v181" stroke="#F4F7FF" stroke-width="3.5"/><circle cx="200" cy="22" r="4" fill="#F4F7FF"/><circle cx="200" cy="203" r="4" fill="#F4F7FF"/>
<g stroke="#35D9F2" stroke-opacity="0.35" stroke-width="1.5"><path d="M120 50h46M96 168h60M240 64h52M250 150h40M130 92h30"/></g>
<circle cx="50" cy="161" r="46" fill="url(#art-rally-volley-cy)"/><circle cx="350" cy="74" r="42" fill="url(#art-rally-volley-pk)"/>
<rect x="44" y="132" width="13" height="58" rx="6.5" fill="#35D9F2"/><rect x="47" y="140" width="7" height="42" rx="3" fill="#080A12" fill-opacity="0.55"/>
<rect x="344" y="48" width="12" height="52" rx="6" fill="#F472B6"/><rect x="347" y="55" width="6" height="38" rx="3" fill="#080A12" fill-opacity="0.55"/>
<path d="M60 160 C 140 150, 220 120, 300 66" fill="none" stroke="#F472B6" stroke-width="3.5" stroke-opacity="0.8" stroke-dasharray="2 7" stroke-linecap="round"/>
<ellipse cx="236" cy="117" rx="10" ry="6" fill="none" stroke="#FFD166" stroke-width="2" stroke-opacity="0.8"/>
<circle cx="300" cy="66" r="22" fill="url(#art-rally-volley-ball)"/><circle cx="300" cy="63" r="8" fill="#ffffff"/>
<path d="M296 58a6 6 0 0 1 9 3" fill="none" stroke="#F472B6" stroke-width="2"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="120" y="122" font-size="40" fill="#35D9F2" fill-opacity="0.9">6</text><text x="280" y="160" font-size="40" fill="#F472B6" fill-opacity="0.9">5</text></g>`
  };
