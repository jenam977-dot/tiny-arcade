'use strict';
// Page data for Planet Hop. See tools/new-games.js for the fields.
module.exports = {
    slug: 'planet-hop', title: 'Planet Hop', tag: 'Arcade', tagClass: '', category: 'arcade', cats: ['arcade', 'casual'], v: '20261212-b5',
    desc: 'Run around tiny planets and tap to leap. Their gravity bends every jump, so time it, arc into the next ring and climb.',
    meta: 'Planet Hop: a one tap space climbing game. A tiny astronaut runs around little round planets; tap to jump off, let the next planet\'s gravity bend your flight onto it, collect stardust and dodge spikes, orbiting moons and fading planets. Free in your browser.',
    intro: 'Your astronaut runs around a tiny planet on its own. <strong>Tap</strong> to jump straight off the ground. Every planet pulls inside its dashed ring, so jump toward the next ring and its gravity will curve you down onto it. Miss every ring and you drift off into space.',
    hint: 'Phone or mouse: tap or click anywhere to jump. Keys: Space, W or the up arrow.',
    modes: true,
    stats: [{ id: 'planets', label: 'Planets', init: 0 }, { id: 'dust', label: 'Stardust', init: 0 }],
    howIntro: 'One button, all timing. You choose when to jump; the planets decide where you go.',
    how: [
      '<strong>Jump:</strong> tap, click, or press <kbd>Space</kbd>, <kbd>W</kbd> or <kbd>↑</kbd>. You leap straight out from your feet, carried a little sideways by your run. The small white tick shows which way you will go.',
      '<strong>Gravity rings:</strong> each planet pulls you only inside its dashed ring. Cross into the next ring (the gold one) and its pull bends your flight down onto it. On the first planets a dotted path shows where a jump would go, and turns green when it lands.',
      '<strong>Lost in space:</strong> a jump that heads where no ring can catch you is the end of the run.',
      '<strong>Spikes:</strong> pink spikes stand on some planets. Your astronaut keeps running, so jump before you reach them.',
      '<strong>Moons</strong> orbit some planets through the space you fly through. Time your jump so you pass behind them.',
      '<strong>Fading planets</strong> start to fade the moment you land, shown by the beads around them draining away. Leave before they vanish, or you float off. They come back a moment later.',
      '<strong>Score:</strong> 10 points per new planet, and stardust on the way. Jump off a planet before you run a full lap (the blue arc) to build a <strong>Swift</strong> streak that multiplies planet points up to x5.',
      '<strong>Fair climbs:</strong> before a planet appears, the game simulates a jump from every point (and every moment, when a moon is near) on the planet before it, with the same physics you play with, and keeps it only if every spot you could land on gives you a real jump window in time.',
      '<strong>Today\'s run</strong> gives everyone the same climb for the day.'
    ],
    art: `<defs><radialGradient id="art-planet-hop-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#1a1d4a"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-planet-hop-p1" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#b5f3ff"/><stop offset="0.55" stop-color="#35D9F2"/><stop offset="1" stop-color="#063f4a"/></radialGradient>
<radialGradient id="art-planet-hop-p2" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#c4b0ff"/><stop offset="0.55" stop-color="#8B5CF6"/><stop offset="1" stop-color="#24124f"/></radialGradient>
<radialGradient id="art-planet-hop-p3" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#dcf7a8"/><stop offset="0.55" stop-color="#A3E635"/><stop offset="1" stop-color="#2a4207"/></radialGradient>
<radialGradient id="art-planet-hop-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.55"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-planet-hop-moon" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#fff1f8"/><stop offset="1" stop-color="#b0679a"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-planet-hop-bg)"/>
<g fill="#ffffff"><circle cx="30" cy="30" r="1.2"/><circle cx="72" cy="110" r="1"/><circle cx="150" cy="18" r="1.4"/><circle cx="210" cy="60" r="1"/><circle cx="262" cy="205" r="1.2"/><circle cx="368" cy="40" r="1.4"/><circle cx="388" cy="150" r="1"/><circle cx="120" cy="200" r="1"/><circle cx="330" cy="110" r="0.9"/><circle cx="18" cy="170" r="1.1"/></g>
<g fill="#35D9F2"><circle cx="240" cy="22" r="1.3"/><circle cx="56" cy="64" r="1.1"/></g>
<circle cx="96" cy="168" r="70" fill="#35D9F2" fill-opacity="0.07" stroke="#35D9F2" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="3 6"/>
<circle cx="96" cy="168" r="38" fill="url(#art-planet-hop-p1)"/>
<circle cx="84" cy="160" r="6" fill="#080A12" fill-opacity="0.2"/><circle cx="108" cy="180" r="4" fill="#080A12" fill-opacity="0.2"/>
<circle cx="268" cy="96" r="64" fill="#8B5CF6" fill-opacity="0.08" stroke="#FFD166" stroke-opacity="0.75" stroke-width="2" stroke-dasharray="3 6"/>
<circle cx="268" cy="96" r="32" fill="url(#art-planet-hop-p2)"/>
<circle cx="258" cy="104" r="5" fill="#080A12" fill-opacity="0.22"/><circle cx="279" cy="86" r="3.5" fill="#080A12" fill-opacity="0.22"/>
<g fill="#F472B6"><path d="M298 108 L314 112 L299 120Z"/><path d="M300 92 L316 94 L301 104Z"/></g>
<circle cx="268" cy="96" r="50" fill="none" stroke="#F472B6" stroke-opacity="0.25" stroke-dasharray="2 5"/>
<circle cx="226" cy="124" r="9" fill="url(#art-planet-hop-moon)"/>
<circle cx="360" cy="-6" r="34" fill="url(#art-planet-hop-p3)" fill-opacity="0.9"/>
<path d="M126 140 C150 96 176 64 212 58 C228 56 238 62 240 68" fill="none" stroke="#A3E635" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1 7"/>
<g fill="#FFD166"><path d="M168 76 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/><path d="M196 62 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z"/></g>
<circle cx="146" cy="108" r="22" fill="url(#art-planet-hop-glow)"/>
<g transform="translate(146 108) rotate(35)"><rect x="-7" y="-6" width="4" height="9" rx="1.5" fill="#8B5CF6"/><rect x="-4" y="-4" width="8" height="10" rx="3" fill="#f2f6ff"/><circle cx="0" cy="-8.5" r="6" fill="#f2f6ff"/><rect x="-0.5" y="-11" width="5.6" height="4.6" rx="2" fill="#35D9F2"/><path d="M-2 5 l-3 5 M2 5 l3 5" stroke="#dfe8ff" stroke-width="3" stroke-linecap="round"/></g>
<path d="M112 140 L126 128" stroke="#35D9F2" stroke-opacity="0.6" stroke-width="5" stroke-linecap="round"/>`
  };
