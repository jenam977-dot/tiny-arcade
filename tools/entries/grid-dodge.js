'use strict';
// Page data for Grid Dodge. See tools/new-games.js for the fields.
module.exports = {
    slug: 'grid-dodge', title: 'Grid Dodge', tag: 'Action', tagClass: '', category: 'action', cats: ['action', 'arcade'], v: '20261212-b4',
    desc: 'Steer a tiny craft across a glowing grid while laser walls flash a warning and fire across rows, columns and diagonals.',
    meta: 'Grid Dodge: a top-down laser dodging game. Laser walls warn, then fire across rows, columns and diagonals of a neon grid. Dodge homing mines, grab energy cores and dash through danger. Every pattern leaves a way out. Free in your browser.',
    intro: 'Pink lines are <strong>warnings</strong>: when the squares in them fill up, a laser fires across that row, column or diagonal. Get your craft out of the lit cells in time. Grab gold <strong>cores</strong> for points, and keep away from violet <strong>mines</strong>.',
    hint: 'Phone: drag anywhere to steer, double-tap to dash. Mouse: point to steer, click to dash. Keys: arrows or WASD, Space to dash.',
    modes: true,
    stats: [{ id: 'time', label: 'Time', init: '0:00' }, { id: 'streak', label: 'Streak', init: 'x1' }],
    howIntro: 'Your craft flies over an arena of 8 by 10 cells. Lasers never come without a warning, and every one hits whole cells, so the grid tells you exactly where is safe.',
    how: [
      '<strong>Warnings:</strong> a dashed pink line with glowing ends marks a laser. The small squares in its cells grow, and the laser fires when they fill the cells.',
      '<strong>Safe means outside the lit cells:</strong> a laser hits only the cells it crosses. Sit in any other cell and it cannot touch you, even right beside it, which earns a <strong>close call</strong> bonus.',
      '<strong>Dash:</strong> double-tap, click or press <kbd>Space</kbd> to dash a short way. You cannot be hit during a dash, so it can carry you through a laser or a mine. The ring around your craft fills when the dash is ready again.',
      '<strong>Cores:</strong> gold cores appear around the arena. Each one scores 100 times your streak (up to x5) and recharges your dash at once. Let one fade and the streak resets.',
      '<strong>Mines:</strong> violet mines drift slowly toward you and end the run on contact. Dash through one to pop it, or lead it under a laser to zap it.',
      '<strong>Phases:</strong> every 14 seconds warnings get shorter and new patterns join in: pairs, crosses, diagonals, bars, sweeps, cages, laser rain and combinations.',
      '<strong>Always a way out:</strong> before any pattern appears, the game checks every route over the grid in time with the beams and only lets it in if your craft can reach a safe cell with time to spare, without needing to dash.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to steer, <kbd>Space</kbd> or <kbd>Shift</kbd> to dash the way you are moving.',
      '<strong>Today\'s run</strong> is the same 90 second pattern for everyone today. Survive to the end for a 1000 point bonus.'
    ],
    art: `<defs><radialGradient id="art-grid-dodge-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#18204a"/><stop offset="0.65" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-grid-dodge-cy"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.85"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-grid-dodge-pk"><stop offset="0" stop-color="#F472B6" stop-opacity="0.9"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-grid-dodge-gd"><stop offset="0" stop-color="#FFD166" stop-opacity="0.85"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-grid-dodge-vi"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.8"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-grid-dodge-bg)"/>
<g stroke="#4D8DFF" stroke-opacity="0.22" stroke-width="1"><path d="M56 0v225M92 0v225M128 0v225M164 0v225M200 0v225M236 0v225M272 0v225M308 0v225M344 0v225M20 30h360M20 66h360M20 102h360M20 138h360M20 174h360M20 210h360"/></g>
<rect x="20" y="30" width="360" height="180" fill="none" stroke="#35D9F2" stroke-opacity="0.6" stroke-width="2"/>
<g fill="#F472B6" fill-opacity="0.38"><rect x="21" y="67" width="358" height="34"/></g>
<rect x="20" y="78" width="360" height="12" fill="#F472B6" fill-opacity="0.55"/>
<rect x="20" y="82" width="360" height="4" fill="#fff0fa"/>
<circle cx="20" cy="84" r="16" fill="url(#art-grid-dodge-pk)"/><circle cx="380" cy="84" r="16" fill="url(#art-grid-dodge-pk)"/>
<g fill="#F472B6" fill-opacity="0.12" stroke="#F472B6" stroke-opacity="0.55" stroke-width="1.2"><rect x="133" y="35" width="26" height="26"/><rect x="169" y="71" width="26" height="26"/><rect x="205" y="107" width="26" height="26"/><rect x="241" y="143" width="26" height="26"/><rect x="277" y="179" width="26" height="26"/></g>
<g fill="#F472B6" fill-opacity="0.28"><rect x="140" y="42" width="12" height="12"/><rect x="176" y="78" width="12" height="12"/><rect x="212" y="114" width="12" height="12"/><rect x="248" y="150" width="12" height="12"/><rect x="284" y="186" width="12" height="12"/></g>
<path d="M128 30 L308 210" stroke="#ffbfe1" stroke-width="1.8" stroke-dasharray="6 7"/>
<circle cx="128" cy="30" r="9" fill="url(#art-grid-dodge-pk)"/><circle cx="308" cy="210" r="9" fill="url(#art-grid-dodge-pk)"/>
<g fill="#F472B6" fill-opacity="0.12" stroke="#F472B6" stroke-opacity="0.45" stroke-width="1.2"><rect x="315" y="35" width="26" height="26"/><rect x="315" y="107" width="26" height="26"/><rect x="315" y="143" width="26" height="26"/><rect x="315" y="179" width="26" height="26"/></g>
<path d="M326 30 V210" stroke="#ffbfe1" stroke-opacity="0.7" stroke-width="1.6" stroke-dasharray="6 7"/>
<path d="M70 168 C 100 150, 120 140, 146 128" stroke="#35D9F2" stroke-opacity="0.35" stroke-width="7" stroke-linecap="round" fill="none"/>
<circle cx="150" cy="126" r="30" fill="url(#art-grid-dodge-cy)"/>
<circle cx="150" cy="126" r="17" fill="none" stroke="#35D9F2" stroke-opacity="0.8" stroke-width="2.2"/>
<path d="M162 120 L140 117 L145 126 L141 135z" fill="#e9feff" stroke="#35D9F2" stroke-width="1.8" stroke-linejoin="round" transform="rotate(-24 150 126)"/>
<circle cx="254" cy="48" r="24" fill="url(#art-grid-dodge-gd)"/>
<path d="M254 36 L262 48 L254 60 L246 48z" fill="#FFD166"/><circle cx="254" cy="48" r="3" fill="#fff6dc"/>
<circle cx="70" cy="122" r="22" fill="url(#art-grid-dodge-vi)"/>
<g stroke="#b79bff" stroke-width="2"><path d="M70 109v-5M70 135v5M57 122h-5M83 122h5M61 113l-4-4M79 131l4 4M79 113l4-4M61 131l-4 4"/></g>
<circle cx="70" cy="122" r="9" fill="#1a1236" stroke="#8B5CF6" stroke-width="2.4"/><circle cx="70" cy="122" r="3.4" fill="#F472B6"/>
<g fill="#35D9F2" fill-opacity="0.45"><rect x="91" y="173" width="2.5" height="2.5"/><rect x="235" y="137" width="2.5" height="2.5"/><rect x="199" y="173" width="2.5" height="2.5"/><rect x="343" y="101" width="2.5" height="2.5"/></g>
<g font-family="system-ui,sans-serif" font-weight="900"><text x="186" y="160" font-size="15" fill="#35D9F2">CLOSE +25</text></g>`
  };
