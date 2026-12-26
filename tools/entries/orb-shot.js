'use strict';
// Page data for Orb Reef. See tools/new-games.js for the fields.
module.exports = {
  slug: 'orb-shot', title: 'Orb Reef', tag: 'Puzzle', tagClass: '', category: 'puzzle', cats: ['puzzle', 'arcade'], v: '20261226-b9',
  desc: 'Aim and fire glowing orbs up into a hanging reef: match three to pop, cut whole bunches loose for big points.',
  meta: 'Orb Reef: an aim and fire orb shooter under the sea. Bank shots off the walls, pop three of a colour, cut hanging bunches loose for big drops, free trapped fish and break the Gloom Crown across ten stages, then dive into the Deep. Free in your browser.',
  intro: 'Pip the octopus fires glowing orbs up into the reef. <strong>Three or more of one colour pop.</strong> Orbs left with no link to the roof <strong>fall</strong>, and falling orbs score big. Every shot that pops nothing brings the roof closer; if the reef reaches the line, you lose a life.',
  hint: 'Phone: drag to aim, let go to fire, tap the orb beside Pip to swap. Mouse: point to aim, click to fire. Keys: left and right arrows aim, Space fires, X or Down swaps.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Stage', init: '1/10' }, { id: 'lives', label: 'Lives', init: 3 }],
  howIntro: 'A reef of glowing orbs hangs from the roof. You are Pip, a little octopus at the bottom with an orb in your arms.',
  how: [
    '<strong>Aim and fire:</strong> drag on the game to aim (or point with the mouse), and let go to fire. The dotted guide shows your path up to the first wall bounce and where the orb will stick. Let go below Pip to cancel.',
    '<strong>Pop:</strong> three or more orbs of one colour that touch each other pop.',
    '<strong>Drop:</strong> orbs with no link left to the roof fall. Each falling orb is worth more the more fall at once, so cutting a big bunch loose beats popping it bit by bit.',
    '<strong>Swap:</strong> tap the small orb beside Pip (or press <kbd>X</kbd>) to swap it with the one you hold.',
    '<strong>The roof:</strong> the dots at the top count the shots that pop nothing. At zero the roof comes down one row. If the reef crosses the dashed line, you lose a life and try the stage again.',
    '<strong>Bonus:</strong> pop on every shot for a streak multiplier up to x3. A pop after one wall bounce scores x1.5, after two bounces x3 (the guide only shows the first). Finish under par for extra points.',
    '<strong>New things:</strong> trapped fish to free, stone orbs that only fall, bomb orbs that blast everything near them, rainbow orbs (drop 8 at once to earn one) and a reef that sways.',
    '<strong>The Gloom Crown:</strong> stage 10 is a boss. Pop orbs that touch the Crown to hurt it while it grows new ones. Break it to free the reef, then finish or keep diving into the Deep.',
    '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> aim, <kbd>Space</kbd> fires, <kbd>X</kbd> or <kbd>↓</kbd> swaps.',
    '<strong>Today\'s run</strong> gives everyone the same colours, orb order and Deep reefs for the day.'
  ],
  art: `<defs><linearGradient id="art-orb-shot-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16204a"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-orb-shot-p" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stop-color="#ffd3ea"/><stop offset="0.5" stop-color="#F472B6"/><stop offset="1" stop-color="#8a1f5c"/></radialGradient>
<radialGradient id="art-orb-shot-c" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stop-color="#c8f7ff"/><stop offset="0.5" stop-color="#35D9F2"/><stop offset="1" stop-color="#0b6f86"/></radialGradient>
<radialGradient id="art-orb-shot-g" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stop-color="#fff1c7"/><stop offset="0.5" stop-color="#FFD166"/><stop offset="1" stop-color="#9a6a00"/></radialGradient>
<radialGradient id="art-orb-shot-v" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stop-color="#ddd0ff"/><stop offset="0.5" stop-color="#8B5CF6"/><stop offset="1" stop-color="#3d1d93"/></radialGradient>
<radialGradient id="art-orb-shot-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.35"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-orb-shot-bg)"/>
<path d="M70 0h40l60 225h-70zM230 0h30l70 225h-60z" fill="#35D9F2" fill-opacity="0.05"/>
<path d="M0 0h400v22c-30 6-50-4-80 2s-50 6-80 0-60 6-90 2-60-6-80 0-40 4-70-2z" fill="#2a2050"/>
<path d="M0 24c30 6 40-4 70 2s60 4 90-2 60 6 80 0 50 6 80 0 50-4 80-2" fill="none" stroke="#8B5CF6" stroke-width="2"/>
<g><circle cx="40" cy="40" r="14" fill="url(#art-orb-shot-p)"/><circle cx="68" cy="40" r="14" fill="url(#art-orb-shot-p)"/><circle cx="96" cy="40" r="14" fill="url(#art-orb-shot-c)"/><circle cx="124" cy="40" r="14" fill="url(#art-orb-shot-c)"/><circle cx="152" cy="40" r="14" fill="url(#art-orb-shot-g)"/><circle cx="180" cy="40" r="14" fill="url(#art-orb-shot-g)"/><circle cx="208" cy="40" r="14" fill="url(#art-orb-shot-v)"/><circle cx="236" cy="40" r="14" fill="url(#art-orb-shot-p)"/><circle cx="264" cy="40" r="14" fill="url(#art-orb-shot-c)"/><circle cx="292" cy="40" r="14" fill="url(#art-orb-shot-c)"/><circle cx="320" cy="40" r="14" fill="url(#art-orb-shot-v)"/><circle cx="348" cy="40" r="14" fill="url(#art-orb-shot-g)"/>
<circle cx="54" cy="64" r="14" fill="url(#art-orb-shot-c)"/><circle cx="82" cy="64" r="14" fill="url(#art-orb-shot-g)"/><circle cx="110" cy="64" r="14" fill="url(#art-orb-shot-v)"/><circle cx="138" cy="64" r="14" fill="url(#art-orb-shot-v)"/><circle cx="166" cy="64" r="14" fill="url(#art-orb-shot-p)"/><circle cx="250" cy="64" r="14" fill="url(#art-orb-shot-g)"/><circle cx="278" cy="64" r="14" fill="url(#art-orb-shot-p)"/><circle cx="306" cy="64" r="14" fill="url(#art-orb-shot-p)"/><circle cx="334" cy="64" r="14" fill="url(#art-orb-shot-v)"/>
<circle cx="96" cy="88" r="14" fill="url(#art-orb-shot-p)"/><circle cx="124" cy="88" r="14" fill="url(#art-orb-shot-g)"/><circle cx="292" cy="88" r="14" fill="url(#art-orb-shot-c)"/><circle cx="320" cy="88" r="14" fill="url(#art-orb-shot-v)"/></g>
<g fill="#ffffff" fill-opacity="0.7"><ellipse cx="35" cy="35" rx="4" ry="2.5"/><ellipse cx="91" cy="35" rx="4" ry="2.5"/><ellipse cx="147" cy="35" rx="4" ry="2.5"/><ellipse cx="203" cy="35" rx="4" ry="2.5"/><ellipse cx="259" cy="35" rx="4" ry="2.5"/><ellipse cx="315" cy="35" rx="4" ry="2.5"/></g>
<g opacity="0.85"><circle cx="208" cy="102" r="12" fill="url(#art-orb-shot-g)"/><circle cx="226" cy="128" r="11" fill="url(#art-orb-shot-v)"/><circle cx="200" cy="150" r="10" fill="url(#art-orb-shot-c)"/></g>
<g fill="#FFD166" font-family="system-ui,sans-serif" font-weight="900"><text x="238" y="112" font-size="16">DROP +640</text></g>
<g fill="none" stroke="#FFD166" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"><path d="M200 196 L118 128 L130 112"/></g>
<circle cx="200" cy="180" r="13" fill="url(#art-orb-shot-g)"/>
<circle cx="200" cy="208" r="30" fill="url(#art-orb-shot-glow)"/>
<ellipse cx="200" cy="210" rx="20" ry="15" fill="#8B5CF6"/><circle cx="193" cy="207" r="4.5" fill="#fff"/><circle cx="207" cy="207" r="4.5" fill="#fff"/><circle cx="194" cy="206" r="2.2" fill="#140b30"/><circle cx="208" cy="206" r="2.2" fill="#140b30"/>
<path d="M186 204q-12-14-1-24M214 204q12-14 1-24" fill="none" stroke="#8B5CF6" stroke-width="5" stroke-linecap="round"/>
<path d="M0 225v-14c40-10 70 4 120-2 60 10 100 10 160 0 50 6 80-8 120 2v14z" fill="#141830"/>
<circle cx="268" cy="206" r="11" fill="url(#art-orb-shot-c)"/><circle cx="268" cy="206" r="16" fill="none" stroke="#35D9F2" stroke-opacity="0.5" stroke-width="2"/>`
};
