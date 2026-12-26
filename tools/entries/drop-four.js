'use strict';
// Page data for Glowstack. See tools/new-games.js for the fields.
module.exports = {
    slug: 'drop-four', title: 'Glowstack', tag: 'Strategy', tagClass: '', category: 'strategy', v: '20261226-b10',
    desc: 'Drop glowing discs, line up four and beat a ladder of eight rivals, each with one new trick, up to the Champion.',
    meta: 'Glowstack: a four in a row duel against eight rival characters. Drop glowing discs, line up four, and beat each rival in a best of three: tipping boards, bomb discs, stones, mirror discs and a Champion. Free in your browser.',
    intro: 'Take turns dropping discs into the glass tubes. Get <strong>four of yours in a row</strong> (across, up or slanted) to win a game. Win <strong>2 of 3 games</strong> to beat a rival and face the next one.',
    hint: 'Phone or mouse: tap a column to drop a disc, tap Spark first to use it. Keys: arrows pick a column, Space drops, S arms the Spark.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Rival', init: '1/8' }, { id: 'match', label: 'Match', init: '0-0' }],
    howIntro: 'You are cyan, the rival is pink. Discs fall to the lowest free cell of a tube. Eight rivals stand between you and the title, and each one thinks a little further ahead than the last.',
    how: [
      '<strong>Win a game:</strong> four of your discs in a straight line, across, up or slanted. A full board with no line is a draw and the game is played again.',
      '<strong>Win a match:</strong> beat a rival in 2 of 3 games. You start games 1 and 3. Lose a match and the run ends.',
      '<strong>Rings:</strong> against the first rivals a pink ring marks the cell where the rival wins next turn, and a cyan ring marks a cell where you win. Later rivals show nothing.',
      '<strong>Your Spark:</strong> once a game, arm the Spark and your next disc turns the rival disc right under it into yours. Win without spending it for a <strong>Spark saved</strong> bonus.',
      '<strong>One new trick per rival:</strong> a board that tips sideways once (every row slides over), a bomb disc that clears its column, stone blocks, a wide 9 column board, a mirror disc that swaps the two discs either side of it, then blocks like a stone, and a double play. The Champion uses three of them.',
      '<strong>Score:</strong> points for each game won, more for winning in fewer discs, a big bonus for two lines at once, and match bonuses for a clean 2-0 sweep or a comeback after losing game 1.',
      '<strong>Encore:</strong> after the Champion, rivals come back with two tricks each for sudden death duels of one game, and points grow with every duel.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> pick a column, <kbd>Space</kbd> or <kbd>↓</kbd> drops, number keys drop straight into a column, <kbd>S</kbd> arms the Spark.',
      '<strong>Today\'s run</strong> gives everyone the same boards and the same rival luck for the day.'
    ],
    art: `<defs><linearGradient id="art-drop-four-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151a3a"/><stop offset="1" stop-color="#070910"/></linearGradient>
<radialGradient id="art-drop-four-c"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#a6f3ff"/><stop offset="1" stop-color="#1aa6c4"/></radialGradient>
<radialGradient id="art-drop-four-p"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#ffc4e4"/><stop offset="1" stop-color="#c2427f"/></radialGradient>
<radialGradient id="art-drop-four-glow"><stop offset="0" stop-color="#8b5cf6" stop-opacity="0.55"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-drop-four-gold"><stop offset="0" stop-color="#ffd166" stop-opacity="0.8"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-drop-four-frame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d8dff"/><stop offset="0.5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-drop-four-bg)"/>
<ellipse cx="200" cy="125" rx="190" ry="110" fill="url(#art-drop-four-glow)"/>
<g stroke="#8b5cf6" stroke-opacity="0.25"><path d="M0 200 L400 200M0 212 L400 212"/><path d="M200 190 L60 225M200 190 L340 225M200 190 L130 225M200 190 L270 225"/></g>
<rect x="96" y="44" width="208" height="150" rx="14" fill="#0e1224" stroke="url(#art-drop-four-frame)" stroke-width="3"/>
<g fill="#ffffff" fill-opacity="0.04" stroke="#96aaff" stroke-opacity="0.18"><rect x="102" y="50" width="22" height="138" rx="11"/><rect x="131" y="50" width="22" height="138" rx="11"/><rect x="160" y="50" width="22" height="138" rx="11"/><rect x="189" y="50" width="22" height="138" rx="11"/><rect x="218" y="50" width="22" height="138" rx="11"/><rect x="247" y="50" width="22" height="138" rx="11"/><rect x="276" y="50" width="22" height="138" rx="11"/></g>
<g><circle cx="113" cy="177" r="10" fill="url(#art-drop-four-p)"/><circle cx="142" cy="177" r="10" fill="url(#art-drop-four-c)"/><circle cx="171" cy="177" r="10" fill="url(#art-drop-four-p)"/><circle cx="200" cy="177" r="10" fill="url(#art-drop-four-c)"/><circle cx="229" cy="177" r="10" fill="url(#art-drop-four-c)"/><circle cx="258" cy="177" r="10" fill="url(#art-drop-four-p)"/>
<circle cx="171" cy="152" r="10" fill="url(#art-drop-four-c)"/><circle cx="200" cy="152" r="10" fill="url(#art-drop-four-p)"/><circle cx="229" cy="152" r="10" fill="url(#art-drop-four-c)"/><circle cx="258" cy="152" r="10" fill="url(#art-drop-four-p)"/>
<circle cx="200" cy="127" r="10" fill="url(#art-drop-four-c)"/><circle cx="229" cy="127" r="10" fill="url(#art-drop-four-p)"/><circle cx="258" cy="127" r="10" fill="url(#art-drop-four-c)"/>
<circle cx="258" cy="102" r="10" fill="url(#art-drop-four-p)"/></g>
<path d="M142 177 L171 152 L200 127 L229 102" stroke="#ffd166" stroke-width="5" stroke-linecap="round" stroke-opacity="0.55"/>
<circle cx="229" cy="102" r="24" fill="url(#art-drop-four-gold)"/><circle cx="229" cy="102" r="10" fill="url(#art-drop-four-c)" stroke="#ffffff" stroke-width="2"/>
<circle cx="113" cy="30" r="10" fill="url(#art-drop-four-c)" fill-opacity="0.6"/><path d="M106 50 L120 50 L113 58Z" fill="#35d9f2" fill-opacity="0.8"/>
<g transform="translate(345 70)"><circle r="34" fill="#f472b6" fill-opacity="0.18"/><circle r="24" fill="#f472b6"/><ellipse cx="-8" cy="-4" rx="5" ry="6" fill="#fff"/><ellipse cx="8" cy="-4" rx="5" ry="6" fill="#fff"/><circle cx="-7" cy="-3" r="2.6" fill="#141629"/><circle cx="9" cy="-3" r="2.6" fill="#141629"/><path d="M-6 9 Q0 5 6 10" stroke="#141629" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
<g transform="translate(52 150)"><path d="M0 -30 L9 -10 L30 -9 L14 5 L19 27 L0 15 L-19 27 L-14 5 L-30 -9 L-9 -10Z" fill="#ffd166"/><ellipse cx="-6" cy="-2" rx="3.6" ry="4.4" fill="#fff"/><ellipse cx="6" cy="-2" rx="3.6" ry="4.4" fill="#fff"/><circle cx="-5" cy="-1" r="1.9" fill="#141629"/><circle cx="7" cy="-1" r="1.9" fill="#141629"/><path d="M-12 -24 L-12 -36 L-6 -30 L0 -40 L6 -30 L12 -36 L12 -24Z" fill="#ffd166" stroke="#fff4c7" stroke-width="1.5"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="200" y="218" font-size="13" fill="#35d9f2" letter-spacing="3">FOUR IN A ROW</text></g>`
};
