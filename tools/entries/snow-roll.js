'use strict';
// Page data for Snowball Yard. See tools/new-games.js for the fields.
module.exports = {
    slug: 'snow-roll', title: 'Snowball Yard', tag: 'Casual', tagClass: '', category: 'casual', v: '20261226-b10',
    desc: 'Roll a snowball through fresh snow until it is just the right size, then stack base, middle and head into a snowman.',
    meta: 'Snowball Yard: roll a growing snowball around a snowy night yard, stop growing at the right size and stack snowmen before time runs out. Eight yards, a Giant Snowman finale and Encore yards. Free in your browser.',
    intro: 'Your snowball <strong>grows on fresh snow</strong> and leaves a dark track behind. When it fits the green size ring, push it onto the glowing spot. Base, middle, then head: each part must be smaller than the last, so <strong>stop growing at the right moment</strong>.',
    hint: 'Phone: drag anywhere to steer, like a thumb stick. Mouse: hold and drag to steer. Keys: arrows or WASD.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: 1 }, { id: 'built', label: 'Snowmen', init: 0 }],
    howIntro: 'A snowy yard at night, seen from above. Each yard asks for a number of snowmen before the clock runs out. Build them from balls you roll yourself.',
    how: [
      '<strong>Steer:</strong> drag anywhere on the game, like a thumb stick: the farther you drag, the harder you push. Let go and the ball rolls to a stop. Arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> work too.',
      '<strong>Grow:</strong> fresh white snow makes the ball bigger and leaves a dark packed track. Rolling on your old tracks keeps the size, so tracks are your roads.',
      '<strong>Build:</strong> the rings around the ball and the bar at the bottom show the size you need. Green means ready: roll onto the glowing spot for the base, then bump the snowman to add the middle and the head.',
      '<strong>Risk:</strong> a part near the top of its size window scores up to double, and the gold edge is a <strong>Perfect</strong> with a streak bonus. Overshoot and the part is trimmed to fit and scores half.',
      '<strong>Big balls</strong> are slower to turn and crack if they hit a fence or tree hard.',
      '<strong>New things,</strong> one per yard: bare ground that shrinks the ball, lamps that melt it, a gold carrot that doubles a snowman, slushy puddles, a dog that runs through, flurries that refill your tracks and slopes that speed you up.',
      '<strong>Clock and hearts:</strong> run out of time and you lose one of 3 hearts. You keep the snowmen you built and get fresh snow and a shorter clock to try again. Time left over is a bonus.',
      '<strong>The Giant:</strong> yard 9 asks for one giant snowman. Build it to beat the game and win back a heart, then Encore yards with warm vents go on for score, each with less time.',
      '<strong>Today\'s run</strong> gives everyone the same yards and surprises for the day.'
    ],
    art: `<defs><radialGradient id="art-snow-roll-bg" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#26325e"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-snow-roll-ball" cx="0.36" cy="0.32" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#dfe8ff"/><stop offset="1" stop-color="#7f8fc4"/></radialGradient>
<radialGradient id="art-snow-roll-lamp"><stop offset="0" stop-color="#FFD166" stop-opacity="0.65"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-snow-roll-ring"><stop offset="0.6" stop-color="#A3E635" stop-opacity="0"/><stop offset="0.85" stop-color="#A3E635" stop-opacity="0.45"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-snow-roll-bg)"/>
<rect x="8" y="8" width="384" height="209" rx="6" fill="#c9d6f4" fill-opacity="0.16" stroke="#8B5CF6" stroke-width="2.5" stroke-opacity="0.8"/>
<path d="M30 200 C 80 150, 60 110, 130 100 S 210 140, 238 118" stroke="#2e3a6c" stroke-width="16" stroke-linecap="round" fill="none"/>
<path d="M30 200 C 80 150, 60 110, 130 100 S 210 140, 238 118" stroke="#3d4b86" stroke-width="8" stroke-linecap="round" fill="none" stroke-dasharray="2 9"/>
<circle cx="340" cy="52" r="70" fill="url(#art-snow-roll-lamp)"/><circle cx="340" cy="52" r="7" fill="#2b2f45" stroke="#FFD166" stroke-width="2"/><circle cx="340" cy="52" r="3" fill="#fff6da"/>
<ellipse cx="258" cy="140" rx="34" ry="12" fill="#05060f" fill-opacity="0.45"/>
<circle cx="250" cy="113" r="30" fill="url(#art-snow-roll-ball)" stroke="#A3E635" stroke-width="2.5"/>
<circle cx="250" cy="113" r="40" fill="url(#art-snow-roll-ring)"/>
<circle cx="241" cy="104" r="2.2" fill="#6978af" fill-opacity="0.6"/><circle cx="262" cy="122" r="2.4" fill="#6978af" fill-opacity="0.6"/><circle cx="255" cy="96" r="1.8" fill="#6978af" fill-opacity="0.6"/>
<path d="M290 113 l14 -9 v18z" fill="#A3E635"/>
<ellipse cx="342" cy="190" rx="28" ry="9" fill="#05060f" fill-opacity="0.45"/>
<circle cx="338" cy="176" r="24" fill="url(#art-snow-roll-ball)"/><circle cx="338" cy="141" r="17" fill="url(#art-snow-roll-ball)"/><circle cx="338" cy="115" r="12" fill="url(#art-snow-roll-ball)"/>
<rect x="326" y="122" width="24" height="5" rx="2.5" fill="#F472B6"/><rect x="342" y="124" width="5" height="11" fill="#F472B6"/>
<rect x="327" y="92" width="22" height="4" fill="#241a3a"/><rect x="331" y="76" width="14" height="17" fill="#241a3a" stroke="#8B5CF6" stroke-width="1"/>
<circle cx="334" cy="112" r="1.6" fill="#1d2033"/><circle cx="342" cy="112" r="1.6" fill="#1d2033"/><path d="M338 115 l9 1.5 -9 2z" fill="#FFD166"/>
<path d="M323 141 l-14 -9 M353 141 l14 -10" stroke="#6b4a35" stroke-width="2.5" stroke-linecap="round"/>
<circle cx="338" cy="136" r="1.6" fill="#1d2033"/><circle cx="338" cy="144" r="1.6" fill="#1d2033"/>
<g fill="#ffffff"><circle cx="40" cy="40" r="1.8"/><circle cx="95" cy="28" r="1.2"/><circle cx="160" cy="55" r="1.6"/><circle cx="205" cy="30" r="1.1"/><circle cx="280" cy="40" r="1.5"/><circle cx="60" cy="90" r="1.1"/><circle cx="185" cy="185" r="1.7"/><circle cx="120" cy="170" r="1.2"/><circle cx="380" cy="120" r="1.3"/><circle cx="300" cy="200" r="1.1"/></g>
<g stroke="#35D9F2" stroke-width="1.4" stroke-opacity="0.9"><path d="M150 72v9M145.5 76.5h9"/><path d="M60 140v7M56.5 143.5h7"/></g>`
  };
