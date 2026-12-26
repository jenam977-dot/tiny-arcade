'use strict';
// Page data for Cue Spark (slug cue-break). See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['sports', 'puzzle'] (sports first).
module.exports = {
    slug: 'cue-break', title: 'Cue Spark', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'puzzle'], v: '20261226-b9',
    desc: 'Neon pool on a phone-sized table: drag back to shoot, solve trick shots, call pockets for double points and beat four rivals to the title.',
    meta: 'Cue Spark: neon cue sports for phones held upright. Drag back to aim and set power, sink trick shots within a shot limit, call pockets for double points, learn spin, closing pockets, bumpers and a sliding bar, and win frames against four computer rivals up to the Championship Final. Free in your browser.',
    intro: 'Drag back from anywhere on the table to aim, the further the harder, and let go to shoot. The guide shows what the cue ball hits first. Clear <strong>trick shots</strong> within the shot limit and win <strong>frames</strong> against rivals. Beat Onyx in the <strong>Championship Final</strong> to take the title. Miss a trick or lose a frame and you lose one of 3 lives.',
    hint: 'Phone: drag back and let go to shoot, tap a pocket to call it. Mouse: drag back from anywhere and release. Keys: arrows aim and set power, Space shoots, 1 to 6 call a pocket, Q changes spin.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: '1/10' }, { id: 'lives', label: 'Lives', init: 3 }],
    howIntro: 'A glowing pool table that fits a phone held upright. Each stage is either a trick shot, where you must sink every ball within a few shots, or a short frame against a computer rival.',
    how: [
      '<strong>Shooting:</strong> touch anywhere and drag back, away from where you want the cue ball to go. The longer the drag, the harder the shot. Let go to shoot; drag back to the start to cancel.',
      '<strong>The guide</strong> shows where the cue ball first hits something, and the line the object ball will take.',
      '<strong>Call a pocket</strong> by tapping it before you shoot. Sink a ball there for double points. Sink one somewhere else and it costs an extra shot (in a frame, your turn ends).',
      '<strong>Frames:</strong> you and the rival take turns. Sink a ball and you shoot again. Every ball you sink counts for you; reach the target first to win.',
      '<strong>Scratch:</strong> if the cue ball drops, the shot is undone and still counts (in a frame, the turn passes).',
      '<strong>New things</strong> arrive one at a time: spin (tap the ball at the bottom right for draw or follow), pockets that close and move on after every shot, bumpers that kick, and a bar that slides while balls roll.',
      '<strong>Points:</strong> every ball scores, more in later stages, with bonuses for called pockets, bank shots, two balls in one shot, potting streaks, spare shots and frame wins.',
      '<strong>Fair tables:</strong> every trick-shot layout is one the game\'s own search has solved with shots to spare, and a strong test player clears it most of the time.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> aim (hold <kbd>Shift</kbd> for fine aim), <kbd>↑</kbd> <kbd>↓</kbd> power, <kbd>Space</kbd> shoots, <kbd>1</kbd> to <kbd>6</kbd> call a pocket, <kbd>Q</kbd> changes spin. Hold Space or touch while balls roll to fast-forward.',
      '<strong>Endless</strong> goes on after the Final with encore stages and a sharper champion. <strong>Today\'s run</strong> gives everyone the same tables and racks for the day and ends at the Final.'
    ],
    art: `<defs><radialGradient id="art-cue-break-bg" cx="0.5" cy="0.5" r="0.8"><stop offset="0" stop-color="#1d2768"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-cue-break-felt" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stop-color="#1d2768"/><stop offset="1" stop-color="#0b1033"/></radialGradient>
<radialGradient id="art-cue-break-w" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#e7f3ff"/><stop offset="1" stop-color="#6b88a8"/></radialGradient>
<radialGradient id="art-cue-break-g" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#FFD166"/><stop offset="1" stop-color="#8a5a10"/></radialGradient>
<radialGradient id="art-cue-break-p" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#F472B6"/><stop offset="1" stop-color="#7a1f52"/></radialGradient>
<radialGradient id="art-cue-break-b" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#4D8DFF"/><stop offset="1" stop-color="#16306e"/></radialGradient>
<radialGradient id="art-cue-break-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.8"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-cue-break-bg)"/>
<rect x="22" y="16" width="356" height="193" rx="20" fill="#1c1f3d" stroke="#8B5CF6" stroke-width="3"/>
<rect x="40" y="34" width="320" height="157" fill="url(#art-cue-break-felt)"/>
<path d="M40 34h320v157H40z" fill="none" stroke="#35D9F2" stroke-width="2.5" stroke-opacity="0.8"/>
<g fill="#04050b" stroke="#2a2f63" stroke-width="3"><circle cx="40" cy="34" r="13"/><circle cx="360" cy="34" r="13"/><circle cx="200" cy="30" r="11"/><circle cx="40" cy="191" r="13"/><circle cx="360" cy="191" r="13"/><circle cx="200" cy="195" r="11"/></g>
<circle cx="360" cy="34" r="30" fill="url(#art-cue-break-glow)"/><circle cx="360" cy="34" r="18" fill="none" stroke="#FFD166" stroke-width="3"/>
<path d="M118 150 L268 72" stroke="#e9feff" stroke-width="2.5" stroke-dasharray="8 6" stroke-opacity="0.8"/>
<path d="M286 64 L344 42" stroke="#FFD166" stroke-width="3.5" stroke-linecap="round"/>
<path d="M24 205 L100 159" stroke="#35D9F2" stroke-width="9" stroke-linecap="round" stroke-opacity="0.35"/>
<path d="M30 201 L102 158" stroke="#2a2f63" stroke-width="6" stroke-linecap="round"/><path d="M62 182 L102 158" stroke="#35D9F2" stroke-width="6" stroke-linecap="round"/><path d="M98 160.5 L104 157" stroke="#f4f7ff" stroke-width="6" stroke-linecap="round"/>
<circle cx="118" cy="150" r="11" fill="url(#art-cue-break-w)"/>
<circle cx="276" cy="68" r="11" fill="url(#art-cue-break-g)"/><circle cx="276" cy="68" r="4.5" fill="#f8f9ff"/>
<circle cx="230" cy="140" r="11" fill="url(#art-cue-break-p)"/><circle cx="232" cy="139" r="4.5" fill="#f8f9ff"/>
<circle cx="312" cy="150" r="11" fill="url(#art-cue-break-b)"/><circle cx="310" cy="151" r="4.5" fill="#f8f9ff"/>
<circle cx="170" cy="70" r="13" fill="#1a1530" stroke="#FFD166" stroke-width="3"/><circle cx="170" cy="70" r="3" fill="#fff6d8"/>
<path d="M58 112 L88 112" stroke="#35D9F2" stroke-width="7" stroke-linecap="round"/>
<path d="M355 191 L374 172" stroke="#F472B6" stroke-width="5" stroke-linecap="round"/>
<g font-family="system-ui,sans-serif" font-weight="900"><text x="332" y="80" font-size="15" fill="#FFD166">x2</text></g>`
  };
