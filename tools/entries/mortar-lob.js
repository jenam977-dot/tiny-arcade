'use strict';
// Page data for Hill Lob (slug mortar-lob). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'action'] (strategy first).
// Accent colours for tools/game-page-kit.js: ['#ffd166', '#a3e635'].
module.exports = {
    slug: 'mortar-lob', title: 'Hill Lob', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'action'], v: '20261226-b10',
    desc: 'A turn-based cannon duel over night hills: drag back to lob shells, read the wind flag, blast craters and climb eight rivals to the champion.',
    meta: 'Hill Lob: a turn-based artillery duel for phones held upright. Drag back to set angle and power, read the wind, carve craters out of the hills and knock rivals off their ledge. Eight rivals with new twists, a champion, then Encore duels. Free in your browser.',
    intro: 'You and a rival each have a little cannon critter on a hill. <strong>Drag back</strong> from anywhere and let go to lob a shell. Empty the rival\'s health, or blast it <strong>off its ledge</strong>. The dotted arc only shows the start of the flight, so watch where each shot lands and adjust. Lose a duel and you lose one of 3 lives.',
    hint: 'Phone: drag back from anywhere, let go to fire, tap a shell button to switch. Mouse: drag back and release. Keys: arrows aim, Space fires, 1 2 3 pick a shell.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Duel', init: '1/8' }, { id: 'lives', label: 'Lives', init: 3 }],
    howIntro: 'A night duel between two cannon critters. You shoot first, then the rival answers. Every shell carves a crater, so the hills change shape as the duel goes on.',
    how: [
      '<strong>Aim:</strong> put your finger or mouse down anywhere, pull back like a slingshot and let go. The angle of the pull sets the angle, its length sets the power. The dotted arc shows only the first part of the flight.',
      '<strong>Learn from each shot:</strong> a faint line and an X show where your last shell went, and the numbers by your cannon show the last angle and power. Nudge from there.',
      '<strong>Wind:</strong> from the second duel on, the flag in the sky shows the wind for this shot. It changes every turn.',
      '<strong>Shells:</strong> the normal shell is always ready. The <strong>Big</strong> shell has a huge blast and drifts less in the wind. The <strong>Split</strong> shell bursts into three at the top of its arc. You get two of each per duel, and every one you still have when you win pays 100 points.',
      '<strong>Winning:</strong> empty the rival\'s health, or knock it past the edge of its ledge for a ring-out bonus. Blasts push critters away and craters can drop them, so a shot just inside the rival can push it out.',
      '<strong>Rivals:</strong> eight rivals, each with a new twist: wind, moving cover, bouncy shells, a crystal wall, low gravity and shields. The champion uses two at once. After it come Encore duels with two twists and strong wind.',
      '<strong>Points:</strong> 3 per damage point, more for a direct hit, a moon shot that leaves the top of the screen, a long shot, a quick win and the health you have left.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> change the angle, <kbd>↑</kbd> <kbd>↓</kbd> or <kbd>W</kbd> <kbd>S</kbd> the power (hold to move faster), <kbd>Space</kbd> fires, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> pick a shell.',
      '<strong>Today\'s run</strong> gives everyone the same hills, wind and rivals for the day.'
    ],
    art: `<defs><linearGradient id="art-mortar-lob-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="0.7" stop-color="#151a3c"/><stop offset="1" stop-color="#1c1f48"/></linearGradient>
<linearGradient id="art-mortar-lob-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262d64"/><stop offset="1" stop-color="#0b0e20"/></linearGradient>
<radialGradient id="art-mortar-lob-moon"><stop offset="0" stop-color="#ffe9b4" stop-opacity="0.45"/><stop offset="1" stop-color="#ffe9b4" stop-opacity="0"/></radialGradient>
<radialGradient id="art-mortar-lob-boom"><stop offset="0" stop-color="#fff4d6"/><stop offset="0.35" stop-color="#ffd166" stop-opacity="0.8"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-mortar-lob-sky)"/>
<circle cx="70" cy="50" r="46" fill="url(#art-mortar-lob-moon)"/><circle cx="70" cy="50" r="15" fill="#f6edd2"/>
<g fill="#fff"><circle cx="150" cy="28" r="1.2"/><circle cx="210" cy="16" r="1"/><circle cx="268" cy="40" r="1.3"/><circle cx="330" cy="22" r="1"/><circle cx="372" cy="60" r="1.2"/><circle cx="118" cy="82" r="0.9"/></g>
<path d="M0 150 Q60 130 120 148 T240 138 T400 150 V225 H0Z" fill="#141a3c"/>
<path d="M0 182 Q40 168 70 170 Q100 172 130 168 Q190 98 240 118 Q280 134 300 168 Q330 172 360 166 Q385 162 400 172 V225 H0Z" fill="url(#art-mortar-lob-hill)"/>
<path d="M0 182 Q40 168 70 170 Q100 172 130 168 Q190 98 240 118 Q280 134 300 168 Q330 172 360 166 Q385 162 400 172" fill="none" stroke="#a3e635" stroke-width="3" stroke-opacity="0.9"/>
<path d="M232 120 q8 14 20 2" fill="none" stroke="#ff9a3c" stroke-width="2.5" stroke-opacity="0.8"/>
<path d="M78 150 Q190 -30 330 146" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
<circle cx="330" cy="150" r="30" fill="url(#art-mortar-lob-boom)"/>
<circle cx="222" cy="62" r="7" fill="#fff" stroke="#ffd166" stroke-width="3"/>
<g transform="translate(68 152)"><rect x="2" y="-12" width="24" height="10" rx="4" fill="#20264a" stroke="#35d9f2" stroke-width="2.5" transform="rotate(-48)"/><circle r="15" fill="#35d9f2"/><circle cx="5" cy="-4" r="3.6" fill="#fff"/><circle cx="-3" cy="-4" r="3.6" fill="#fff"/><circle cx="6" cy="-5" r="1.7" fill="#080a12"/><circle cx="-2" cy="-5" r="1.7" fill="#080a12"/><path d="M-2 4 q4 4 8 0" fill="none" stroke="#080a12" stroke-width="1.8"/></g>
<g transform="translate(346 150)"><rect x="-26" y="-6" width="22" height="10" rx="4" fill="#20264a" stroke="#f472b6" stroke-width="2.5" transform="rotate(30)"/><circle r="14" fill="#f472b6"/><circle cx="-5" cy="-3" r="3.4" fill="#fff"/><circle cx="3" cy="-3" r="3.4" fill="#fff"/><path d="M-7 -4 l4 4 M-3 -4 l-4 4 M1 -4 l4 4 M5 -4 l-4 4" stroke="#080a12" stroke-width="1.6"/></g>
<g transform="translate(290 22)"><path d="M0 0 V28" stroke="#c9d6ff" stroke-width="2"/><path d="M0 2 q12 3 26 -1 v12 q-14 4 -26 1z" fill="#35d9f2"/></g>`
  };
