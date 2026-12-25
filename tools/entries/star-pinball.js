'use strict';
// Page data for Nova Gate (slug star-pinball). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['arcade', 'action'] (arcade first).
module.exports = {
    slug: 'star-pinball', title: 'Nova Gate', tag: 'Arcade', tagClass: '', category: 'arcade', cats: ['arcade', 'action'], v: '20261225-b7',
    desc: 'Neon pinball for one thumb each side: clear six missions on the table, risk multiball for a jackpot, and break the Gatekeeper.',
    meta: 'Nova Gate: a neon pinball table made for phones held upright. Flip, launch and clear missions on the table, risk multiball for a growing jackpot and beat the Gatekeeper to open the Nova Gate. Free in your browser.',
    intro: 'Keep the ball up with the two <strong>flippers</strong>. Each mission is shown on the table: light the lanes, knock down targets, spin the spinner and more. Clear all six to open the <strong>Nova Gate</strong>. You have 3 balls, and a ball saver for the first seconds of each.',
    hint: 'Phone: tap the left or right half to flip, hold anywhere and let go to launch. Mouse: click the left or right half. Keys: Z and M (or the arrows) flip, hold Space to launch.',
    modes: true,
    stats: [{ id: 'balls', label: 'Balls', init: 3 }, { id: 'mission', label: 'Mission', init: '1/6' }],
    howIntro: 'A single neon pinball table that fits a phone screen. Six missions in a row open the Nova Gate, where the Gatekeeper waits. Beat it and a harder sector begins.',
    how: [
      '<strong>Flippers:</strong> tap or hold the left half of the screen for the left flipper and the right half for the right one. Both thumbs at once works too. Keys: <kbd>Z</kbd> and <kbd>M</kbd>, or <kbd>←</kbd> and <kbd>→</kbd>.',
      '<strong>Launch:</strong> while the ball waits in the lane on the right, hold anywhere (or hold <kbd>Space</kbd>) to pull the plunger and let go to fire. The longer you hold, the harder it goes. Let go at the gold mark on the meter to drop the ball into the lane marked <em>Skill</em> for a skill shot.',
      '<strong>Missions:</strong> the panel in the middle of the table shows the goal and your progress: light the 3 top lanes (a full orbit round the top lights one too), hit the bumpers, knock down the drop targets, spin the spinner, start multiball, then beat the Gatekeeper.',
      '<strong>New parts</strong> join the table one at a time, with a short note on what to do: the drop targets, the spinner lane and the lock hole.',
      '<strong>Multiball:</strong> when the hole on the left is lit, shoot it for a second ball and double score. It is a bet: the bonus you have built on this ball moves into the jackpot, which grows with every hit. Shoot the hole again to cash it in, or let it grow, but if multiball ends first the jackpot is lost.',
      '<strong>Bonus:</strong> lighting all 3 lanes raises your bonus multiplier, up to x5. The bonus is paid when a ball drains. Your flippers shift which lanes are lit.',
      '<strong>Ball saver:</strong> for the first seconds of each ball the green <em>Save</em> light is on, and a drained ball comes straight back.',
      '<strong>Nova Gate:</strong> beat the Gatekeeper for a big bonus and an extra ball. The next sector has longer missions and a faster Gatekeeper.',
      '<strong>Today\'s run</strong> gives everyone the same mission order and skill shots for the day.'
    ],
    art: `<defs><radialGradient id="art-star-pinball-bg" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#22184f"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-star-pinball-ball" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#c9d3ea"/><stop offset="1" stop-color="#5b6487"/></radialGradient>
<radialGradient id="art-star-pinball-glow"><stop offset="0" stop-color="#F472B6" stop-opacity="0.6"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<linearGradient id="art-star-pinball-flip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd3ea"/><stop offset="1" stop-color="#c0307c"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-star-pinball-bg)"/>
<g fill="#ffffff" fill-opacity="0.6"><circle cx="40" cy="30" r="1.2"/><circle cx="350" cy="40" r="1"/><circle cx="310" cy="190" r="1.2"/><circle cx="70" cy="160" r="1"/><circle cx="250" cy="20" r="1"/><circle cx="120" cy="205" r="1"/></g>
<path d="M70 225 V110 A130 130 0 0 1 330 110 V225" fill="none" stroke="#8B5CF6" stroke-width="10" stroke-opacity="0.2"/>
<path d="M70 225 V110 A130 130 0 0 1 330 110 V225" fill="none" stroke="#8B5CF6" stroke-width="3.5"/>
<circle cx="200" cy="78" r="50" fill="url(#art-star-pinball-glow)"/>
<circle cx="200" cy="78" r="40" fill="none" stroke="#F472B6" stroke-width="2" stroke-dasharray="8 9" stroke-opacity="0.7"/>
<path d="M200 56 l5 9 10 -4 -3 10 10 4 -9 6 5 9 -10 -1 -1 11 -7 -8 -7 8 -1 -11 -10 1 5 -9 -9 -6 10 -4 -3 -10 10 4z" fill="#2a0f2a" stroke="#F472B6" stroke-width="2.5"/>
<ellipse cx="200" cy="79" rx="8" ry="6" fill="#f9e8ff"/><circle cx="202" cy="81" r="3.4" fill="#8B5CF6"/>
<circle cx="130" cy="118" r="17" fill="#0d1022" stroke="#35D9F2" stroke-width="3"/><circle cx="130" cy="118" r="26" fill="#35D9F2" fill-opacity="0.12"/>
<circle cx="270" cy="118" r="17" fill="#0d1022" stroke="#A3E635" stroke-width="3"/><circle cx="270" cy="118" r="26" fill="#A3E635" fill-opacity="0.12"/>
<circle cx="200" cy="150" r="15" fill="#0d1022" stroke="#8B5CF6" stroke-width="3"/>
<rect x="72" y="140" width="8" height="15" rx="2" fill="#F472B6"/><rect x="72" y="160" width="8" height="15" rx="2" fill="#F472B6"/><rect x="72" y="180" width="8" height="15" rx="2" fill="#F472B6" fill-opacity="0.4"/>
<path d="M130 210 L188 222" stroke="url(#art-star-pinball-flip)" stroke-width="13" stroke-linecap="round"/>
<path d="M270 210 L222 196" stroke="url(#art-star-pinball-flip)" stroke-width="13" stroke-linecap="round"/>
<path d="M238 188 Q 250 140 214 104" fill="none" stroke="#35D9F2" stroke-width="5" stroke-opacity="0.25" stroke-linecap="round"/>
<circle cx="214" cy="104" r="16" fill="#35D9F2" fill-opacity="0.22"/>
<circle cx="214" cy="104" r="9" fill="url(#art-star-pinball-ball)"/>
<circle cx="200" cy="30" r="2.5" fill="#FFD166"/><circle cx="160" cy="44" r="2" fill="#FFD166"/><circle cx="240" cy="44" r="2" fill="#FFD166"/>`
  };
