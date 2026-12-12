'use strict';
// Page data for Chain Pop. See tools/new-games.js for the fields.
module.exports = {
    slug: 'chain-pop', title: 'Chain Pop', tag: 'Casual', tagClass: '', category: 'casual', v: '20261212-1',
    desc: 'One tap sets off a blast, every orb it touches pops and blasts too, and each pop plays the next note of a rising tune.',
    meta: 'Chain Pop: a one tap chain reaction game. Set off a blast among drifting glowing orbs, pop enough of them to beat each level, and chase the biggest musical chain. Free in your browser.',
    intro: 'Glowing orbs drift around the screen. You get <strong>one tap</strong>: it sets off a blast, and every orb the blast touches pops and blasts too. Pop enough orbs to beat the level. Fall short and you lose one of 3 lives.',
    hint: 'Phone or mouse: tap or click where you want the blast. Keys: arrows move the crosshair, Space sets it off.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'lives', label: 'Lives', init: 3 }],
    howIntro: 'Every level is a field of drifting orbs and a target. Watch them move, pick your moment, and tap once to start a chain reaction.',
    how: [
      '<strong>Tap</strong> anywhere to set off a blast. Any orb it touches pops and makes its own blast, which can pop more orbs, and so on.',
      '<strong>Target:</strong> the bar at the top shows how many orbs you need. Reach it to move on. Fall short and you lose a life, then try the same level again.',
      '<strong>Orbs:</strong> gold orbs are worth 5 times the points, big pink orbs make a much bigger blast, green splitters burst into 3 fast little orbs, and shielded orbs need two different blasts.',
      '<strong>Momentum:</strong> long chains grow stronger. Every pop makes the next blasts a little bigger, so a good start can sweep the whole screen.',
      '<strong>Score:</strong> each pop is worth more the longer the chain is, so one huge chain beats several small ones. Pop every orb for a <strong>Full clear</strong> bonus and a life back.',
      '<strong>Two taps:</strong> some later levels give you a second tap. Use it after the first chain, or during it.',
      '<strong>Fair levels:</strong> before a level appears, the game tests many taps from that exact layout at several moments, and only keeps it when the best tap beats the target with room to spare.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move the crosshair, <kbd>Space</kbd> sets off the blast and continues after a level.',
      '<strong>Today\'s run</strong> gives everyone the same levels for the day.'
    ],
    art: `<defs><radialGradient id="art-chain-pop-bg" cx="0.5" cy="0.55" r="0.75"><stop offset="0" stop-color="#1d2470"/><stop offset="1" stop-color="#05060f"/></radialGradient>
<radialGradient id="art-chain-pop-glow"><stop offset="0" stop-color="#fff" stop-opacity="0.9"/><stop offset="0.35" stop-color="#7df9ff" stop-opacity="0.45"/><stop offset="1" stop-color="#7df9ff" stop-opacity="0"/></radialGradient>
<radialGradient id="art-chain-pop-gold"><stop offset="0" stop-color="#ffd166" stop-opacity="0.7"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-chain-pop-bg)"/>
<circle cx="150" cy="120" r="62" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff" stroke-opacity="0.8" stroke-width="3"/>
<circle cx="150" cy="120" r="30" fill="url(#art-chain-pop-glow)"/>
<circle cx="214" cy="92" r="42" fill="#7df9ff" fill-opacity="0.12" stroke="#7df9ff" stroke-width="2.5"/>
<circle cx="262" cy="140" r="34" fill="#b39bff" fill-opacity="0.12" stroke="#b39bff" stroke-width="2.5" stroke-opacity="0.8"/>
<circle cx="96" cy="170" r="48" fill="#ff4fa3" fill-opacity="0.1" stroke="#ff4fa3" stroke-width="2.5" stroke-opacity="0.7"/>
<circle cx="300" cy="78" r="22" fill="#5ab8ff" fill-opacity="0.12" stroke="#5ab8ff" stroke-width="2" stroke-opacity="0.6"/>
<g fill="#7df9ff"><circle cx="330" cy="120" r="6"/><circle cx="355" cy="60" r="6"/><circle cx="58" cy="54" r="6"/><circle cx="34" cy="120" r="6"/></g>
<circle cx="318" cy="180" r="20" fill="url(#art-chain-pop-gold)"/><circle cx="318" cy="180" r="8" fill="#ffd166"/>
<circle cx="372" cy="150" r="9" fill="#3ddc97"/><circle cx="200" cy="196" r="6" fill="#b39bff"/>
<circle cx="250" cy="40" r="10" fill="#e4f3ff"/><path d="M250 25l13 7.5v15L250 55l-13-7.5v-15z" fill="none" stroke="#a0dcff" stroke-width="2"/>
<g fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="200" y="128" font-size="44" fill-opacity="0.95">27</text><text x="200" y="146" font-size="11" fill="#7df9ff" letter-spacing="2">CHAIN</text></g>
<path d="M40 210 L90 200 L130 196 L170 190 L210 182 L250 176 L290 170 L330 166" fill="none" stroke="#ffffff" stroke-opacity="0.25" stroke-width="2"/>
<g fill="#7df9ff"><circle cx="40" cy="210" r="3"/><circle cx="90" cy="200" r="3"/><circle cx="130" cy="196" r="3"/><circle cx="170" cy="190" r="3"/><circle cx="210" cy="182" r="3" fill="#ffd166"/><circle cx="250" cy="176" r="3"/><circle cx="290" cy="170" r="3" fill="#ff4fa3"/><circle cx="330" cy="166" r="3"/></g>`
  };
