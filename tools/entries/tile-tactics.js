'use strict';
// Page data for Tile Tactics. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'brain'] (strategy first).
module.exports = {
    slug: 'tile-tactics', title: 'Tile Tactics', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'brain'], v: '20261212-b5',
    desc: 'Lead three units on a glowing 7x7 grid. Every foe shows who it will hit next, so plan each turn to dodge, shove and strike first.',
    meta: 'Tile Tactics: a quick turn-based tactics game on a glowing 7x7 grid. Lead a Runner, a Striker and a Guard against an AI squad that shows exactly who it will attack, see every hit before you commit, shove foes into water and hold the centre flag. Endless ladder of battles and a daily seeded run. Free in your browser.',
    intro: 'You lead <strong>three units</strong> against a squad of foes, and every foe shows <strong>who it will attack</strong> next. On your turn each unit can <strong>move, then attack</strong>: strike first, shove a foe away, or get out of reach. Win by defeating the squad or by <strong>holding the centre flag for 3 turns</strong>.',
    hint: 'Phone or mouse: tap a unit, tap a blue tile to move, tap a gold-ringed foe to attack, then END TURN. Keys: arrows and Space pick tiles, 1 2 3 pick a unit, W wait, Z undo, E end turn.',
    modes: true,
    stats: [{ id: 'battle', label: 'Battle', init: 1 }, { id: 'round', label: 'Round', init: 1 }],
    howIntro: 'A small glowing battlefield with low walls for cover and pools of water. Nothing is random once your turn starts: every foe shows its next attack and every hit shows its damage before you commit, so each turn is a little puzzle.',
    how: [
      '<strong>Your units:</strong> the <strong>Runner</strong> (cyan) moves 4 tiles and hits for 2. The <strong>Striker</strong> (violet) moves 2 and hits for 4 from up to 2 tiles away. The <strong>Guard</strong> (green) has the most HP, bashes for 1 and <strong>shoves</strong> the foe one tile back.',
      '<strong>A turn:</strong> tap a unit, tap a blue tile to move, then tap a foe ringed in gold to attack. The gold tag shows the exact damage, or KO. A unit is done once it attacks or you tap <strong>WAIT</strong>. <strong>UNDO</strong> takes back moves until your next attack. Tap <strong>END TURN</strong> when you are ready.',
      '<strong>Foe attacks:</strong> red marks show which unit each foe will hit and from where; the number on a foe is its order. When you end your turn each foe walks up and strikes. A red tag on a unit shows what it is about to lose, and a red corner on a blue tile shows what the selected unit would take if it moved there. Tap a foe to see how far it can reach.',
      '<strong>Stop an attack:</strong> defeat the attacker first, or shove it with the Guard: a shoved foe is stunned and skips its next turn. Shoved into water, it sinks. Shoved into a wall or another unit, it takes 1 more damage. You can also run out of reach, but then the foe hits another unit it can reach instead, if there is one.',
      '<strong>Shield and cover:</strong> the Guard and every unit next to it take 1 less damage. A unit standing on a violet cover block also takes 1 less. Foes can use cover too, and the magenta <strong>Warden</strong> shields its friends.',
      '<strong>Foes:</strong> pink <strong>Grunts</strong> strike a unit next to them, orange <strong>Archers</strong> shoot along a row or column and hit the first unit in the way, and red <strong>Brutes</strong> sweep three tiles and are too heavy to shove. Dashed pink rings with a ! mark where more foes will arrive; stand there to hold them back.',
      '<strong>The flag:</strong> end 3 of your turns in a row with a unit on the centre flag and no foe next to it, and you win at once (a foe next to the flag pauses your count). If foes hold it the same way for 3 of their turns, you lose.',
      '<strong>Endless:</strong> every battle won lets you pick one upgrade, then the next squad is bigger and tougher. <strong>Today\'s run</strong> is three seeded battles that get tougher, the same for everyone today. Fast wins and units left standing score extra.'
    ],
    art: `<defs><radialGradient id="art-tile-tactics-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#17204a"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<filter id="art-tile-tactics-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>
<linearGradient id="art-tile-tactics-cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2368"/><stop offset="1" stop-color="#17143a"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-tile-tactics-bg)"/>
<g transform="translate(200 120) scale(1 0.62) rotate(45)">
<g fill="#0f1528" stroke="#4D8DFF" stroke-opacity="0.35" stroke-width="1.5">
<rect x="-105" y="-105" width="40" height="40" rx="5"/><rect x="-63" y="-105" width="40" height="40" rx="5"/><rect x="-21" y="-105" width="40" height="40" rx="5"/><rect x="21" y="-105" width="40" height="40" rx="5"/><rect x="63" y="-105" width="40" height="40" rx="5"/>
<rect x="-105" y="-63" width="40" height="40" rx="5"/><rect x="-63" y="-63" width="40" height="40" rx="5"/><rect x="-21" y="-63" width="40" height="40" rx="5"/><rect x="21" y="-63" width="40" height="40" rx="5"/><rect x="63" y="-63" width="40" height="40" rx="5"/>
<rect x="-105" y="-21" width="40" height="40" rx="5"/><rect x="-63" y="-21" width="40" height="40" rx="5"/><rect x="-21" y="-21" width="40" height="40" rx="5"/><rect x="21" y="-21" width="40" height="40" rx="5"/><rect x="63" y="-21" width="40" height="40" rx="5"/>
<rect x="-105" y="21" width="40" height="40" rx="5"/><rect x="-63" y="21" width="40" height="40" rx="5"/><rect x="-21" y="21" width="40" height="40" rx="5"/><rect x="21" y="21" width="40" height="40" rx="5"/><rect x="63" y="21" width="40" height="40" rx="5"/>
<rect x="-105" y="63" width="40" height="40" rx="5"/><rect x="-63" y="63" width="40" height="40" rx="5"/><rect x="-21" y="63" width="40" height="40" rx="5"/><rect x="21" y="63" width="40" height="40" rx="5"/><rect x="63" y="63" width="40" height="40" rx="5"/></g>
<rect x="63" y="-63" width="40" height="40" rx="5" fill="#0a2346" stroke="#35D9F2" stroke-opacity="0.6" stroke-width="1.5"/>
<rect x="-105" y="21" width="40" height="40" rx="5" fill="#0a2346" stroke="#35D9F2" stroke-opacity="0.6" stroke-width="1.5"/>
<rect x="-55" y="-55" width="24" height="24" rx="4" fill="url(#art-tile-tactics-cover)" stroke="#8B5CF6" stroke-width="2"/>
<rect x="29" y="29" width="24" height="24" rx="4" fill="url(#art-tile-tactics-cover)" stroke="#8B5CF6" stroke-width="2"/>
<rect x="-21" y="-63" width="40" height="40" rx="5" fill="#FF5A6E" fill-opacity="0.28" stroke="#FF5A6E" stroke-width="2"/>
<rect x="21" y="-21" width="40" height="40" rx="5" fill="#FF5A6E" fill-opacity="0.28" stroke="#FF5A6E" stroke-width="2"/>
<rect x="-21" y="-21" width="40" height="40" rx="5" fill="none" stroke="#FFD166" stroke-width="2.4" stroke-dasharray="6 4"/></g>
<g filter="url(#art-tile-tactics-glow)" opacity="0.7"><circle cx="200" cy="120" r="16" fill="#FFD166"/><circle cx="142" cy="150" r="14" fill="#35D9F2"/><circle cx="252" cy="150" r="14" fill="#A3E635"/><circle cx="200" cy="66" r="14" fill="#F472B6"/><circle cx="292" cy="96" r="14" fill="#FF9F43"/><circle cx="110" cy="100" r="13" fill="#A78BFA"/></g>
<path d="M196 128 V102" stroke="#FFD166" stroke-width="3" stroke-linecap="round"/><path d="M197 102 L214 108 L197 114 Z" fill="#FFD166"/>
<g stroke-width="3" fill="#0c1430"><circle cx="142" cy="150" r="13" stroke="#35D9F2"/><circle cx="252" cy="150" r="13" stroke="#A3E635"/><circle cx="110" cy="100" r="12" stroke="#A78BFA"/></g>
<path d="M136 150 l6 -6 6 6 M136 156 l6 -6 6 6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M252 142 l7 3 -1 7 -6 5 -6 -5 -1 -7z" fill="none" stroke="#fff" stroke-width="2"/>
<path d="M104 106 l12 -12 M103 97 l9 9" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
<g stroke-width="3" fill="#240b1e"><path d="M200 50 l16 16 -16 16 -16 -16z" stroke="#F472B6"/><path d="M292 80 l16 16 -16 16 -16 -16z" stroke="#FF9F43"/></g>
<path d="M194 60 l4 12 M200 58 l1 13 M206 60 l-2 11" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
<path d="M200 82 L200 100" stroke="#FF5A6E" stroke-width="3" stroke-linecap="round"/><path d="M194 95 L200 102 L206 95" fill="none" stroke="#FF5A6E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M278 104 L266 116" stroke="#FF9F43" stroke-width="2.6" stroke-dasharray="5 4" stroke-linecap="round"/>
<path d="M110 100 L180 70" stroke="#A78BFA" stroke-width="2" stroke-opacity="0.5" stroke-dasharray="3 5"/>
<rect x="216" y="30" width="40" height="18" rx="9" fill="#FFD166"/><text x="236" y="43.5" font-family="system-ui, sans-serif" font-size="12" font-weight="900" fill="#14060c" text-anchor="middle">KO</text>
<path d="M285 96 h13 M293 91 l5 5 -5 5 M284 89 a9 9 0 0 1 0 14" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="120" y="120" width="26" height="16" rx="8" fill="#FF5A6E"/><text x="133" y="132" font-family="system-ui, sans-serif" font-size="11" font-weight="900" fill="#fff" text-anchor="middle">-2</text>`
  };
