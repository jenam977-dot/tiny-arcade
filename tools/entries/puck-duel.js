'use strict';
// Page data for Puck Crown (slug puck-duel). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['sports', 'action'] (sports first).
module.exports = {
    slug: 'puck-duel', title: 'Puck Crown', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'action'], v: '20261225-b8',
    desc: 'Neon air hockey on your phone: drag your mallet, beat six rivals who each play their own way, and charge smashes to take the Crown.',
    meta: 'Puck Crown: neon air hockey for phones held upright. Drag your mallet, score first to 7 against a ladder of computer rivals, learn bumpers, a sliding wall and boost lanes, and charge smashes to take the Puck Crown. Free in your browser.',
    intro: 'Drag your <strong>mallet</strong> around your half of the table and hit the puck into the <strong>top goal</strong>. First to 7 goals wins the match and brings the next rival. Beat all six to take the <strong>Puck Crown</strong>, then defend it in quicker matches to 5. Lose a match and the run ends.',
    hint: 'Phone: drag your mallet, hold still above the dashed line to charge a smash. Mouse: move to steer. Keys: arrows or WASD.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Match', init: '1/6' }, { id: 'tally', label: 'Goals', init: '0–0' }],
    howIntro: 'An air hockey table that fits a phone screen. Your mallet is the cyan one at the bottom; each rival guards the top goal and has a face, a name and its own way to play.',
    how: [
      '<strong>Phone:</strong> drag anywhere in your half. Grab the mallet, or touch below it and it stays just above your thumb so you can see it.',
      '<strong>Mouse:</strong> the mallet follows the pointer. <strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move it.',
      '<strong>Hitting:</strong> the puck flies off your mallet the way you hit it. Move into the puck to hit harder; hold still to block.',
      '<strong>Smash:</strong> hold your mallet still above the dashed line until the gold ring fills, then hit the puck: it rockets at a corner of the goal, the side you angle it to, for +100. Most rivals cannot hold a smash and get knocked aside. After a smash your mallet is slow for about a second, so your goal stands open. Leave the zone and the charge is lost.',
      '<strong>Rivals:</strong> Rook shoots straight, Carom banks off the walls, Bastion guards the goal, Volt rushes forward, Duo plays two pucks, and Regent the Champion does it all.',
      '<strong>Table:</strong> new parts join one match at a time, with a short note: bumpers that kick the puck, a wall that slides along the middle line, and boost lanes by the side walls.',
      '<strong>Points:</strong> every goal scores more in later matches, with bonuses for smashes, bank shots off the side walls, bumper shots, boosted shots and goal streaks. Winning a match pays a big bonus, more for a shut-out.',
      '<strong>The Crown:</strong> beat Regent to take the Puck Crown, then defend it against faster challengers in matches to 5, for as long as you can.',
      '<strong>Today\'s run</strong> gives everyone the same serves and rival moves for the day.'
    ],
    art: `<defs><radialGradient id="art-puck-duel-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#1a1546"/><stop offset="0.65" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-puck-duel-me" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#35D9F2"/><stop offset="1" stop-color="#0c4a5a"/></radialGradient>
<radialGradient id="art-puck-duel-ai" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#FFD166"/><stop offset="1" stop-color="#6a4a10"/></radialGradient>
<radialGradient id="art-puck-duel-glow"><stop offset="0" stop-color="#ffffff" stop-opacity="0.7"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-puck-duel-bg)"/>
<rect x="20" y="14" width="360" height="197" rx="18" fill="#0c1226" stroke="#a58bff" stroke-width="3"/>
<g fill="#a0b4ff" fill-opacity="0.14"><circle cx="60" cy="40" r="1.4"/><circle cx="90" cy="60" r="1.4"/><circle cx="120" cy="40" r="1.4"/><circle cx="300" cy="180" r="1.4"/><circle cx="330" cy="160" r="1.4"/><circle cx="270" cy="160" r="1.4"/><circle cx="60" cy="180" r="1.4"/><circle cx="340" cy="50" r="1.4"/></g>
<path d="M200 14 V211" stroke="#8B5CF6" stroke-width="3" stroke-opacity="0.6"/>
<circle cx="200" cy="112" r="34" fill="none" stroke="#8B5CF6" stroke-opacity="0.5" stroke-width="2"/>
<path d="M20 72 V152" stroke="#F472B6" stroke-width="6" stroke-linecap="round"/>
<path d="M380 72 V152" stroke="#35D9F2" stroke-width="6" stroke-linecap="round"/>
<path d="M120 150 L250 92 L300 108" fill="none" stroke="#FFD166" stroke-width="8" stroke-linecap="round" stroke-opacity="0.25"/>
<path d="M150 136 L250 92" stroke="#FFD166" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 8"/>
<circle cx="250" cy="92" r="26" fill="url(#art-puck-duel-glow)"/>
<circle cx="250" cy="92" r="12" fill="#1b2140" stroke="#FFD166" stroke-width="3.5"/><circle cx="250" cy="92" r="5" fill="#FFD166"/>
<circle cx="112" cy="150" r="27" fill="url(#art-puck-duel-me)" stroke="#ffffff" stroke-width="2"/>
<circle cx="112" cy="150" r="14" fill="#0b0f1e" stroke="#35D9F2" stroke-width="2.5"/>
<circle cx="112" cy="150" r="35" fill="none" stroke="#FFD166" stroke-width="3"/>
<circle cx="318" cy="96" r="27" fill="url(#art-puck-duel-ai)" stroke="#ffffff" stroke-width="2"/>
<circle cx="318" cy="96" r="14" fill="#0b0f1e" stroke="#FFD166" stroke-width="2.5"/>
<circle cx="313" cy="95" r="3.2" fill="#fff"/><circle cx="323" cy="95" r="3.2" fill="#fff"/><circle cx="311.5" cy="95.5" r="1.6" fill="#0b0f1e"/><circle cx="321.5" cy="95.5" r="1.6" fill="#0b0f1e"/>
<path d="M309 89 V83 L313.5 86.5 L318 81 L322.5 86.5 L327 83 V89z" fill="#FFD166"/>
<path d="M303 52 h30 v-16 l-8 7 -7 -11 -7 11 -8 -7z" fill="#FFD166" fill-opacity="0.9"/>
<circle cx="70" cy="70" r="12" fill="#2a0f22" stroke="#F472B6" stroke-width="3"/><circle cx="70" cy="70" r="4" fill="#F472B6"/>
<g fill="#A3E635" fill-opacity="0.8"><path d="M200 178 l-7 8 h14z"/><path d="M200 196 l-7 8 h14z" fill-opacity="0.45"/></g>`
  };
