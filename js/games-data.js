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
