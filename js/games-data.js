/* Tiny Arcade — the one list of games, used by search, related games and
   the explorer. "cats" lists every category a game belongs to; the first
   one is the label shown on its card. "group" is the homepage section. */
window.TA_GAMES = [
  { slug: 'fruit-slice', title: 'Fruit Slice', group: 'classic', cats: ['action', 'classic'], url: 'games/fruit-slice.html', desc: 'Swipe to slice flying fruit. Dodge the bombs, beat your best score.' },
  { slug: 'snake', title: 'Snake', group: 'classic', cats: ['arcade', 'classic'], url: 'games/snake.html', desc: "The classic. Eat, grow, and don't bite yourself. Gets faster as you go." },
  { slug: 'breaker', title: 'Brick Breaker', group: 'classic', cats: ['arcade', 'classic'], url: 'games/breaker.html', desc: 'Bounce the ball, smash every brick, clear the level. Three lives.' },
  { slug: 'memory', title: 'Memory Match', group: 'classic', cats: ['brain', 'puzzle', 'classic'], url: 'games/memory.html', desc: 'Flip the cards and find all 8 pairs in as few moves as you can.' },
  { slug: 'nova-rush', title: 'Nova Rush', group: 'new', cats: ['action'], url: 'games/nova-rush.html', desc: 'Dash straight through enemies, chain kills to refill your dash, and pick a new power after every wave.' },
  { slug: 'cave-glider', title: 'Cave Glider', group: 'new', cats: ['arcade'], url: 'games/cave-glider.html', desc: 'Hold to rise and let go to fall through an endless glowing cave, skimming the walls for combo points.' },
  { slug: 'beat-lanes', title: 'Beat Lanes', group: 'new', cats: ['rhythm'], url: 'games/beat-lanes.html', desc: 'Tap four lanes in time with a song that builds itself live, layer by layer, faster and faster.' },
  { slug: 'chain-pop', title: 'Chain Pop', group: 'new', cats: ['casual'], url: 'games/chain-pop.html', desc: 'One tap sets off a blast, every orb it touches pops and blasts too, and each pop plays the next note of a rising tune.' },
  { slug: 'sky-hopper', title: 'Sky Hopper', group: 'new', cats: ['arcade'], url: 'games/sky-hopper.html', desc: 'Steer a bouncing paper lantern up through the sky, chain embers in mid air and climb from dusk to the stars.' },
  { slug: 'ricochet', title: 'Ricochet Lab', group: 'new', cats: ['puzzle'], url: 'games/ricochet.html', desc: 'Bounce a laser off mirrors and walls to shatter every crystal before your shots run out.' },
  { slug: 'putt-planet', title: 'Putt Planet', group: 'new', cats: ['sports', 'puzzle'], url: 'games/putt-planet.html', desc: 'Mini golf in space where planets bend every putt, across nine new holes each round.' },
  { slug: 'rail-switch', title: 'Rail Rush', group: 'new', cats: ['strategy', 'puzzle'], url: 'games/rail-switch.html', desc: 'Flip the switches to send every coloured train racing out of the tunnel to the station of its colour.' },
  { slug: 'pipe-spin', title: 'Pipe Spin', group: 'new', cats: ['puzzle'], url: 'games/pipe-spin.html', desc: 'Spin pipe tiles to steer glowing liquid into every drain before the flow spills.' },
  { slug: 'sum-grid', title: 'Sum Surge', group: 'new', cats: ['brain', 'puzzle'], url: 'games/sum-grid.html', desc: 'Drag through touching number tiles that add up to the target before the clock runs dry.' },
  { slug: 'hoop-arc', title: 'Hoop Arc', group: 'new', cats: ['sports', 'arcade'], url: 'games/hoop-arc.html', desc: 'Flick a neon basketball into a hoop that slides, bobs and fights the wind, and beat the shot clock with swishes.' },
  { slug: 'net-guard', title: 'Net Guard', group: 'new', cats: ['sports', 'action'], url: 'games/net-guard.html', desc: 'Read the striker, watch for the gold ring and dive. Curves, dips, knuckle balls and feints test your reflexes.' },
  { slug: 'tower-pulse', title: 'Tower Pulse', group: 'new', cats: ['strategy', 'action'], url: 'games/tower-pulse.html', desc: 'Build pulse, spark and beam towers along one glowing path, call waves early for bonus energy and hold the core.' },
  { slug: 'hex-claim', title: 'Hex Claim', group: 'new', cats: ['strategy', 'brain'], url: 'games/hex-claim.html', desc: 'Claim hexes one at a time, outnumber rival hexes to flip them, and out-score ever smarter rivals on bigger boards.' },
  { slug: 'beat-hop', title: 'Beat Hop', group: 'new', cats: ['rhythm', 'arcade'], url: 'games/beat-hop.html', desc: 'Hop a glowing ball over spikes, gaps and pillars that all land on the beat, and every perfect hop adds a layer to the song.' },
  { slug: 'odd-glow', title: 'Odd Glow', group: 'new', cats: ['brain', 'puzzle'], url: 'games/odd-glow.html', desc: 'One glowing shape in the grid is different. Spot it and tap it before the timer bar runs dry.' },
  { slug: 'crate-glow', title: 'Crate Glow', group: 'new', cats: ['puzzle', 'brain'], url: 'games/crate-glow.html', desc: 'Push glowing crates onto their pads in a neon warehouse. Every level is new, and the solver knows the fewest moves.' },
  { slug: 'ore-drift', title: 'Ore Drift', group: 'new', cats: ['action', 'arcade'], url: 'games/ore-drift.html', desc: 'Steer a little mining ship with inertia, laser rocks into glowing ore, and fly through the ore to keep your fuel alive.' },
  { slug: 'line-loose', title: 'Line Loose', group: 'new', cats: ['casual', 'puzzle'], url: 'games/line-loose.html', desc: 'Drag glowing dots until no two lines cross, and hear the whole web ring out in a chord when the last knot comes loose.' },
  { slug: 'core-guard', title: 'Core Guard', group: 'new', cats: ['arcade', 'action'], url: 'games/core-guard.html', desc: 'Spin a curved shield around a glowing core, match the colour of each bolt and fling the tricky ones back.' },
  { slug: 'extra-stack', title: 'Stack Snap', group: 'more', cats: ['action'], url: 'extra/stack.html', desc: 'Drop each block cleanly and build the tallest tower. One bad landing ends the run.' },
  { slug: 'extra-orbit', title: 'Orbit Switch', group: 'more', cats: ['arcade'], url: 'extra/orbit.html', desc: 'Switch orbit lanes and slip past incoming hazards. How long can you survive?' },
  { slug: 'extra-gravity', title: 'Gravity Flip', group: 'more', cats: ['action'], url: 'extra/gravity.html', desc: 'Run between floor and ceiling. Flip gravity before the next block.' },
  { slug: 'extra-memory', title: 'Memory Pulse', group: 'more', cats: ['brain', 'puzzle'], url: 'extra/memory.html', desc: 'Watch the light sequence, then repeat it without missing a beat.' },
  { slug: 'extra-pour', title: 'Perfect Pour', group: 'more', cats: ['casual', 'arcade'], url: 'extra/pour.html', desc: "Hold to fill, release inside the green zone. Don't let it overflow." },
  { slug: 'extra-gate', title: 'Gatekeeper', group: 'more', cats: ['arcade'], url: 'extra/gate.html', desc: 'Tap when the moving pointer enters the shrinking opening.' },
  { slug: 'extra-maze', title: 'Maze Dash', group: 'more', cats: ['puzzle'], url: 'extra/maze.html', desc: 'Find the exit through a fresh maze, in as few moves as you can.' },
  { slug: 'extra-echo', title: 'Echo Hunt', group: 'more', cats: ['brain', 'puzzle'], url: 'extra/echo.html', desc: 'Remember the glowing tile, then find it in a growing grid.' },
  { slug: 'extra-color', title: 'Color Rule', group: 'more', cats: ['brain', 'puzzle'], url: 'extra/color.html', desc: 'Follow the changing rule and tap the right colors before time runs out.' },
  { slug: 'extra-second', title: 'One-Second Hero', group: 'more', cats: ['casual', 'arcade'], url: 'extra/second.html', desc: 'Estimate short time intervals by feel. Five attempts, one personal best.' }
];
window.TA_CATEGORIES = [
  { id: 'action', label: 'Action' }, { id: 'arcade', label: 'Arcade' }, { id: 'puzzle', label: 'Puzzle' },
  { id: 'brain', label: 'Brain' }, { id: 'casual', label: 'Casual' }, { id: 'rhythm', label: 'Rhythm' },
  { id: 'sports', label: 'Sports' }, { id: 'strategy', label: 'Strategy' }, { id: 'classic', label: 'Classic' }
];
