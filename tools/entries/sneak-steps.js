'use strict';
// Page data for Sneak Steps. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['puzzle', 'strategy'] (puzzle first).
module.exports = {
    slug: 'sneak-steps', title: 'Sneak Steps', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'strategy'], v: '20261226-b9',
    desc: 'A little fox sneaks through a museum at night to return lost lanterns. Every step you take, the night owls take one too.',
    meta: 'Sneak Steps: a turn-based stealth puzzle. Guide a little fox through a moonlit museum, step by step, past night owls, spin lamps, sleeping guards, keys and doors and a sniffing hound, and return every lost lantern in par. Seven wings, a final Vault, endless rooms after. Free in your browser.',
    intro: 'Every step you take, the <strong>night owls</strong> take one step too. Their light is drawn on the floor: <strong>solid</strong> where they look now, <strong>dashed</strong> where they look after your step. Step only where there is no light and bring the lantern to the <strong>glowing plinth</strong>.',
    hint: 'Phone: tap beside the fox or swipe to step, tap the fox to wait. Mouse: click beside the fox. Keys: arrows or WASD to step, Space to wait, R restart, H hint.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Room', init: 1 }, { id: 'moves', label: 'Moves', init: 0 }],
    howIntro: 'The museum is a grid of tiles. The game is turn-based: nothing moves until you do, so take your time and read the light. A built-in solver checks every room, proves it can be won and sets par, the fewest moves it can be done in.',
    how: [
      '<strong>Step:</strong> tap the side of the fox you want to go (or swipe that way). Tap the fox, or press Wait, to stay put for one turn while the owls move.',
      '<strong>Light:</strong> after your step you must not stand in any light. Solid light is where owls and lamps look now, the dashed outline is where they will look once they take their step. A tile with neither is safe.',
      '<strong>Owls</strong> look the way they are about to walk, three tiles deep. Walls, cases and closed doors block their light. Some owls stand still and turn.',
      '<strong>New things,</strong> one per wing: spin lamps that turn a quarter each step, sleeping owls that a creaky board within the dotted square wakes, fern pots that hide you from any light, keys that open doors, and a hound that hunts you within four steps unless you hide.',
      '<strong>Spotted:</strong> you lose one of three tails and step back. The first wing is training: green paws show safe steps and being seen costs no tail. Clearing a wing gives a tail back. The Vault is the last room; then After Hours rooms go on for score.',
      '<strong>Score:</strong> every room pays, three stars in par pay more, so do rooms cleared unseen, and fireflies off the safe path are worth 50 each. Hint shows the best next step for 20 points.',
      '<strong>Today\'s run</strong> gives everyone the same seven fresh rooms for the day, one for each wing. The first two are training rooms.'
    ],
    art: `<defs><radialGradient id="art-sneak-steps-bg" cx="0.5" cy="0.35" r="0.85"><stop offset="0" stop-color="#1a2050"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-sneak-steps-cone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.55"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0.05"/></linearGradient>
<radialGradient id="art-sneak-steps-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.9"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-sneak-steps-bg)"/>
<g fill="none" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="2"><path d="M40 70V40a20 20 0 0 1 40 0v30zM180 70V40a20 20 0 0 1 40 0v30zM320 70V40a20 20 0 0 1 40 0v30z"/><path d="M60 20v50M200 20v50M340 20v50"/></g>
<circle cx="207" cy="36" r="7" fill="#e8ecff"/><circle cx="210" cy="34" r="6" fill="#1a2050"/>
<g fill="#151a30" stroke="#4D8DFF" stroke-opacity="0.18"><path d="M20 90h360v125H20z"/><path d="M20 132h360M20 174h360M62 90v125M104 90v125M146 90v125M188 90v125M230 90v125M272 90v125M314 90v125M356 90v125"/></g>
<path d="M272 140 L146 98 L146 182 Z" fill="url(#art-sneak-steps-cone)"/>
<g fill="none" stroke="#35D9F2" stroke-width="2" stroke-dasharray="6 5" stroke-opacity="0.8"><rect x="192" y="178" width="34" height="34" rx="6"/><rect x="234" y="178" width="34" height="34" rx="6"/></g>
<g transform="translate(292 140)"><ellipse rx="17" ry="19" fill="#7C6CF0"/><path d="M-14-10l4-14 7 9zM14-10l-4-14-7 9z" fill="#7C6CF0"/><ellipse cy="6" rx="10" ry="9" fill="#b6a8ff"/><circle cx="-10" cy="-5" r="6" fill="#e9fbff"/><circle cx="-1" cy="-5" r="6" fill="#e9fbff"/><circle cx="-12" cy="-5" r="3" fill="#0b1430"/><circle cx="-3" cy="-5" r="3" fill="#0b1430"/><path d="M-9 1h5l-2.5 5z" fill="#FFD166"/></g>
<circle cx="335" cy="112" r="34" fill="url(#art-sneak-steps-glow)"/>
<rect x="322" y="118" width="26" height="20" rx="3" fill="#3a2f52"/><rect x="329" y="100" width="12" height="13" rx="2" fill="#fff1b8"/><path d="M335 113v5" stroke="#d8b25a" stroke-width="2"/>
<g transform="translate(92 182)"><path d="M-14 6c-16-4-24-18-18-30" stroke="#FF9B4A" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="-33" cy="-25" r="5" fill="#fff4e6"/><ellipse cy="6" rx="15" ry="12" fill="#FF9B4A"/><path d="M-6-14l3-18 9 12zM16-12l1-18-10 10z" fill="#FF9B4A"/><ellipse cx="5" cy="-8" rx="14" ry="11" fill="#FF9B4A"/><ellipse cx="11" cy="-4" rx="7" ry="5" fill="#fff4e6"/><circle cx="17" cy="-5" r="2" fill="#1a1020"/><circle cx="2" cy="-10" r="2" fill="#1a1020"/><circle cx="10" cy="-10" r="2" fill="#1a1020"/><rect x="18" y="2" width="9" height="10" rx="2" fill="#ffd98a"/></g>
<g fill="#A3E635"><circle cx="60" cy="110" r="3"/><circle cx="250" cy="105" r="2.5"/></g><circle cx="60" cy="110" r="9" fill="#A3E635" fill-opacity="0.2"/>
<g fill="#FFD166"><path d="M150 205l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill-opacity="0.9"/></g>`
  };
