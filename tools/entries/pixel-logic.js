'use strict';
// Page data for Lumigrid. See tools/new-games.js for the fields.
module.exports = {
    slug: 'pixel-logic', title: 'Lumigrid', tag: 'Puzzle', tagClass: '', category: 'puzzle', v: '20261226-b9',
    desc: 'Read the number clues, light the right cells and reveal a hand-drawn neon picture, from tiny 5x5 boards to a 12x12 finale.',
    meta: 'Lumigrid: a picture logic puzzle game. Use the number clues on every row and column to light the right cells, reveal neon pictures, build a perfect streak and light the whole gallery. Free in your browser.',
    intro: 'Each number is a run of <strong>lit cells</strong> in that row or column, in order. Light the right cells to reveal a picture. You have <strong>3 hearts</strong>: a wrong cell or a hint costs one.',
    hint: 'Phone: tap a cell, or drag along a row or column, and lift to light them. Use ✕ to mark dark cells. Mouse: click or drag, right-click marks. Keys: arrows move, Space lights, X marks, H for a hint.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Chapter', init: 1 }, { id: 'hearts', label: 'Hearts', init: 3 }],
    howIntro: 'Every board hides a small picture. The numbers beside each row and above each column tell you how long the runs of lit cells are in that line, in order. Work out which cells must be lit and which must stay dark.',
    how: [
      '<strong>Clues:</strong> "3" means one run of three lit cells. "2 1" means a run of two, then at least one dark cell, then a run of one.',
      '<strong>Lighting cells:</strong> tap a cell, or drag along a row or column and lift your finger to light the whole stretch. Slide off the board before lifting to cancel.',
      '<strong>X marks:</strong> switch to ✕ to mark cells you know stay dark. When a line has all its lit cells, its other cells cross out by themselves.',
      '<strong>Hearts:</strong> you have three. Lighting a dark cell, or crossing out a lit one, costs a heart and shows you the right answer for that cell.',
      '<strong>Hints:</strong> the bulb lights one whole line for you, but costs a heart and your streak, so it only works with two or more hearts.',
      '<strong>Perfect streak:</strong> finish a picture with no mistakes and no hints to win a heart back and grow your score multiplier, up to x3.',
      '<strong>Chapters:</strong> First Light (5x5), Night Garden (7x7), Harbour Lights (8x8), Colour Bloom (8x8 in colour), Big Sky (10x10) and a 12x12 final picture. Clearing a chapter refills your hearts. Light the final picture to open the gallery, then encore glyphs go on for score.',
      '<strong>Colours:</strong> from chapter 4, pick a colour before you fill. Runs of different colours can touch with no gap between them.',
      '<strong>Fair puzzles:</strong> every picture is checked by a solver that only uses one line at a time, so each one has exactly one answer and you never have to guess.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move, <kbd>Space</kbd> lights, <kbd>X</kbd> marks (hold either while moving to paint a line), <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> pick a colour, <kbd>H</kbd> for a hint.',
      'Once you reach a chapter, later runs can start there. Starting at chapter 1 scores the most.',
      '<strong>Today\'s run</strong> gives everyone the same five pictures for the day.'
    ],
    art: `<defs><radialGradient id="art-pixel-logic-bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#1a1840"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-pixel-logic-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<filter id="art-pixel-logic-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>
<rect width="400" height="225" fill="url(#art-pixel-logic-bg)"/>
<rect x="138" y="44" width="160" height="160" rx="8" fill="#161b30" stroke="#8B5CF6" stroke-opacity="0.6" stroke-width="2"/>
<g stroke="#8b96dc" stroke-opacity="0.22" stroke-width="1">
<path d="M158 44v160M178 44v160M198 44v160M218 44v160M238 44v160M258 44v160M278 44v160"/>
<path d="M138 64h160M138 84h160M138 104h160M138 124h160M138 144h160M138 164h160M138 184h160"/></g>
<g fill="#F472B6" filter="url(#art-pixel-logic-blur)" opacity="0.7"><rect x="158" y="64" width="40" height="20"/><rect x="238" y="64" width="40" height="20"/><rect x="138" y="84" width="160" height="40"/><rect x="158" y="124" width="120" height="20"/><rect x="178" y="144" width="80" height="20"/><rect x="198" y="164" width="40" height="20"/></g>
<g fill="#F472B6"><rect x="160" y="66" width="16" height="16" rx="3"/><rect x="180" y="66" width="16" height="16" rx="3"/><rect x="240" y="66" width="16" height="16" rx="3"/><rect x="260" y="66" width="16" height="16" rx="3"/>
<rect x="140" y="86" width="16" height="16" rx="3"/><rect x="160" y="86" width="16" height="16" rx="3"/><rect x="180" y="86" width="16" height="16" rx="3"/><rect x="200" y="86" width="16" height="16" rx="3"/><rect x="220" y="86" width="16" height="16" rx="3"/><rect x="240" y="86" width="16" height="16" rx="3"/><rect x="260" y="86" width="16" height="16" rx="3"/><rect x="280" y="86" width="16" height="16" rx="3"/>
<rect x="140" y="106" width="16" height="16" rx="3"/><rect x="160" y="106" width="16" height="16" rx="3"/><rect x="180" y="106" width="16" height="16" rx="3"/><rect x="200" y="106" width="16" height="16" rx="3"/><rect x="220" y="106" width="16" height="16" rx="3"/><rect x="240" y="106" width="16" height="16" rx="3"/><rect x="260" y="106" width="16" height="16" rx="3"/><rect x="280" y="106" width="16" height="16" rx="3"/>
<rect x="160" y="126" width="16" height="16" rx="3"/><rect x="180" y="126" width="16" height="16" rx="3"/><rect x="200" y="126" width="16" height="16" rx="3"/><rect x="220" y="126" width="16" height="16" rx="3"/><rect x="240" y="126" width="16" height="16" rx="3"/><rect x="260" y="126" width="16" height="16" rx="3"/>
<rect x="180" y="146" width="16" height="16" rx="3"/><rect x="200" y="146" width="16" height="16" rx="3"/><rect x="220" y="146" width="16" height="16" rx="3"/></g>
<g fill="#F472B6" fill-opacity="0.35"><rect x="240" y="146" width="16" height="16" rx="3"/><rect x="200" y="166" width="16" height="16" rx="3"/><rect x="220" y="166" width="16" height="16" rx="3"/></g>
<g stroke="#aab2d8" stroke-opacity="0.55" stroke-width="2.2" stroke-linecap="round"><path d="M144 68l8 8M152 68l-8 8M144 128l8 8M152 128l-8 8M144 188l8 8M152 188l-8 8M284 128l8 8M292 128l-8 8"/></g>
<g font-family="system-ui,sans-serif" font-weight="800" font-size="13" fill="#d9def7" text-anchor="middle"><text x="96" y="78">2 2</text><text x="96" y="98">8</text><text x="96" y="118">8</text><text x="96" y="138">6</text><text x="96" y="158">4</text><text x="96" y="178">2</text>
<text x="148" y="34">2</text><text x="168" y="34">4</text><text x="188" y="34">5</text><text x="208" y="34">5</text><text x="228" y="34">5</text><text x="248" y="34">5</text><text x="268" y="34">4</text><text x="288" y="34">2</text></g>
<rect x="138" y="124" width="160" height="20" rx="3" fill="none" stroke="#FFD166" stroke-width="2.5" stroke-opacity="0.9"/>
<circle cx="338" cy="64" r="40" fill="url(#art-pixel-logic-glow)"/>
<ellipse cx="327" cy="56" rx="10" ry="6" fill="#35D9F2" fill-opacity="0.6" transform="rotate(-25 327 56)"/><ellipse cx="349" cy="56" rx="10" ry="6" fill="#35D9F2" fill-opacity="0.6" transform="rotate(25 349 56)"/>
<path d="M333 54q-4-9-8-10M343 54q4-9 8-10" stroke="#8B5CF6" stroke-width="2" fill="none" stroke-linecap="round"/>
<circle cx="338" cy="66" r="12" fill="#FFD166"/><circle cx="333" cy="64" r="2" fill="#1a1030"/><circle cx="343" cy="64" r="2" fill="#1a1030"/><path d="M334 69q4 4 8 0" stroke="#1a1030" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<g fill="#A3E635"><rect x="40" y="170" width="10" height="10" rx="2"/><rect x="54" y="170" width="10" height="10" rx="2"/><rect x="54" y="156" width="10" height="10" rx="2"/></g>
<g fill="#35D9F2" fill-opacity="0.8"><rect x="330" y="160" width="10" height="10" rx="2"/><rect x="344" y="174" width="10" height="10" rx="2"/><rect x="358" y="160" width="10" height="10" rx="2"/></g>`
  };
