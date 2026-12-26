'use strict';
// Page data for Lane Tussle (slug lane-siege). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'action'] (strategy first).
module.exports = {
    slug: 'lane-siege', title: 'Lane Tussle', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'action'], v: '20261226-b9',
    desc: 'A pocket strategy duel on three lanes: send cute critters that counter each other, topple three towers and climb seven rivals to the Champion.',
    meta: 'Lane Tussle: a small real-time strategy duel for phones held upright. Energy fills over time; tap a unit card, then a lane, and your critters march up and fight. Shields beat Zips, Zips beat zappers, zappers beat shields. Topple the rival\'s three towers, beat seven rivals with their own tricks and take the crown. Free in your browser.',
    intro: 'Energy fills over time. <strong>Tap a card, then a lane</strong>, and your critter marches up that lane and fights what it meets. Each card shows what it <strong>beats</strong>. Knock down the rival\'s <strong>three towers</strong>, or hold more towers when the clock runs out. Lose a match and you lose a heart; beat all seven rivals for the crown.',
    hint: 'Phone: tap a card, then tap a lane (or drag the card onto a lane). Mouse: click a card, then a lane. Keys: 1-5 pick a card, A S D send it left, middle, right.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Match', init: '1/7' }, { id: 'crests', label: 'Hearts', init: '♥♥♥' }],
    howIntro: 'A tiny tug of war on three lanes. Your towers sit at the bottom, the rival\'s at the top, and a river with bridges runs across the middle.',
    how: [
      '<strong>Sending units:</strong> tap a card at the bottom, then tap anywhere in a lane. The card stays picked, so you can tap lanes again as energy allows. You can also drag a card onto a lane.',
      '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>5</kbd> pick a card, <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> (or the arrows) send it to the left, middle or right lane.',
      '<strong>Counters:</strong> Bonk the shield beats Zips and Puffs. The Zips beat Glim and Chomp. Glim the zapper beats Bonk. The right unit hits twice as hard and scores a +20 counter.',
      '<strong>New units:</strong> Chomp (7 energy) is huge and smashes towers, but Zips nibble it down. Puff lobs bombs that hit a whole crowd.',
      '<strong>Rival land:</strong> once your critters cross the river they are fired up and hit 25% harder, so a push that gets across counts. The same goes for the rival\'s units on your side.',
      '<strong>Gold units:</strong> when your energy bar is full, your next unit is Gold, with 50% more health and damage. But a full bar stops filling, so waiting costs you time.',
      '<strong>Lanes:</strong> new features join one match at a time: a rope bridge that snaps after heavy traffic, a healing shrine, and a fog lane where rival units hide.',
      '<strong>Winning:</strong> knock down all three rival towers, or have more standing when the 50 seconds run out. The last 12 seconds are a Rush with double energy. Still level? A 15 second Sudden Tussle follows, with triple energy and towers that stop shooting: the next tower to fall decides it, then tower health, then knockouts (the KO count under the clock).',
      '<strong>Hearts:</strong> lose a match and you lose one of three hearts and try that rival again. Beat Vela the Champion for the crown, then Encore matches go on for score.',
      '<strong>Today\'s run</strong> gives everyone the same rivals and the same twist for the day.'
    ],
    art: `<defs><linearGradient id="art-lane-siege-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0b24"/><stop offset="0.5" stop-color="#0b0f1e"/><stop offset="1" stop-color="#06141c"/></linearGradient>
<radialGradient id="art-lane-siege-you" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#35D9F2"/><stop offset="1" stop-color="#1f5f9a"/></radialGradient>
<radialGradient id="art-lane-siege-foe" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#F472B6"/><stop offset="1" stop-color="#7a2a6a"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-lane-siege-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.12"><rect x="38" y="0" width="84" height="225" rx="24"/><rect x="158" y="0" width="84" height="225" rx="24"/><rect x="278" y="0" width="84" height="225" rx="24"/></g>
<rect x="0" y="100" width="400" height="26" fill="#164a7a"/><path d="M0 100h400M0 126h400" stroke="#4D8DFF" stroke-width="2"/>
<g fill="#6b5a8f" stroke="#a998d8" stroke-width="1.5"><rect x="52" y="95" width="56" height="36" rx="5"/><rect x="292" y="95" width="56" height="36" rx="5"/></g>
<g stroke="#e2c48a" stroke-width="2" fill="none"><path d="M170 96q-4 17 0 34M230 96q4 17 0 34"/></g><g fill="#7a5a32"><rect x="174" y="98" width="52" height="5"/><rect x="174" y="108" width="52" height="5"/><rect x="174" y="118" width="52" height="5"/></g>
<g stroke="#F472B6" stroke-width="2.5" fill="#20264a"><rect x="62" y="22" width="36" height="30" rx="8"/><rect x="182" y="22" width="36" height="30" rx="8"/><rect x="302" y="22" width="36" height="30" rx="8"/></g>
<g fill="#8B5CF6"><path d="M80 6l6 8-6 8-6-8z"/><path d="M200 6l6 8-6 8-6-8z"/><path d="M320 6l6 8-6 8-6-8z"/></g>
<g stroke="#35D9F2" stroke-width="2.5" fill="#20264a"><rect x="62" y="186" width="36" height="30" rx="8"/><rect x="182" y="186" width="36" height="30" rx="8"/><rect x="302" y="186" width="36" height="30" rx="8"/></g>
<circle cx="80" cy="150" r="17" fill="url(#art-lane-siege-you)"/><path d="M95 146l9 3-1 11-8 6-8-6-1-11z" fill="#1b2a10" stroke="#A3E635" stroke-width="2.5"/>
<g fill="#fff"><ellipse cx="74" cy="146" rx="4" ry="5"/><ellipse cx="86" cy="146" rx="4" ry="5"/></g><g fill="#080A12"><circle cx="74" cy="144" r="2.2"/><circle cx="86" cy="144" r="2.2"/></g>
<circle cx="80" cy="76" r="10" fill="url(#art-lane-siege-foe)"/><circle cx="66" cy="70" r="9" fill="url(#art-lane-siege-foe)"/><circle cx="94" cy="70" r="9" fill="url(#art-lane-siege-foe)"/>
<g fill="#FFD166"><ellipse cx="63" cy="58" rx="2.5" ry="6"/><ellipse cx="69" cy="58" rx="2.5" ry="6"/><ellipse cx="91" cy="58" rx="2.5" ry="6"/><ellipse cx="97" cy="58" rx="2.5" ry="6"/><ellipse cx="77" cy="64" rx="2.5" ry="6"/><ellipse cx="83" cy="64" rx="2.5" ry="6"/></g>
<circle cx="80" cy="113" r="22" fill="#FFD166" fill-opacity="0.18"/><text x="80" y="118" font-family="system-ui,sans-serif" font-size="14" font-weight="800" fill="#FFD166" text-anchor="middle">x2</text>
<circle cx="200" cy="160" r="26" fill="#FFD166" fill-opacity="0.2"/><circle cx="200" cy="160" r="22" fill="url(#art-lane-siege-you)" stroke="#FFD166" stroke-width="3"/>
<path d="M186 140l4-12 6 8M214 140l-4-12-6 8" fill="#8B5CF6"/><g fill="#fff"><ellipse cx="192" cy="155" rx="4" ry="5"/><ellipse cx="208" cy="155" rx="4" ry="5"/></g><g fill="#080A12"><circle cx="192" cy="153" r="2.2"/><circle cx="208" cy="153" r="2.2"/></g>
<path d="M190 167h20a10 6 0 0 1-20 0z" fill="#2a0f2a"/><rect x="193" y="166" width="4" height="4" fill="#fff"/><rect x="203" y="166" width="4" height="4" fill="#fff"/>
<path d="M190 136l0-8 4 5 6-9 6 9 4-5 0 8z" fill="#FFD166"/>
<circle cx="320" cy="72" r="13" fill="url(#art-lane-siege-foe)"/><path d="M320 59q6-8 0-14" stroke="#fff" stroke-width="1.5" fill="none"/><circle cx="320" cy="44" r="7" fill="#35D9F2" fill-opacity="0.5"/><circle cx="320" cy="44" r="3" fill="#eaffff"/>
<circle cx="320" cy="160" r="9" fill="url(#art-lane-siege-you)"/><circle cx="306" cy="168" r="9" fill="url(#art-lane-siege-you)"/><circle cx="334" cy="168" r="9" fill="url(#art-lane-siege-you)"/>
<g fill="#FFD166"><ellipse cx="317" cy="146" rx="2.5" ry="6"/><ellipse cx="323" cy="146" rx="2.5" ry="6"/></g>
<path d="M320 140L320 92" stroke="#35D9F2" stroke-width="2" stroke-dasharray="4 5"/><circle cx="320" cy="88" r="5" fill="#35D9F2"/>`
  };
