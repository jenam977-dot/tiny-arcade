'use strict';
// Page data for Hoop Arc. See tools/new-games.js for the fields.
module.exports = {
    slug: 'hoop-arc', title: 'Hoop Arc', tag: 'Sports', tagClass: '', category: 'sports', v: '20261212-b2',
    desc: 'Flick a neon basketball into a hoop that slides, bobs and fights the wind, and beat the shot clock with swishes.',
    meta: 'Hoop Arc: a basketball shooting game against the shot clock. Drag up to throw, every make adds time, swishes build a combo, bank shots count, and the hoop moves faster as you score. Free in your browser.',
    intro: 'Drag up from the ball and let go to throw. <strong>Every make adds time</strong> to the shot clock. Swish it clean to build a combo, and keep scoring as the hoop starts to move.',
    hint: 'Phone or mouse: drag up and let go. Keys: ← → to aim, hold Space for power, let go to throw.',
    modes: true,
    stats: [{ id: 'made', label: 'Made', init: 0 }, { id: 'combo', label: 'Combo', init: 'x1' }],
    howIntro: 'You have a shot clock and a hoop. Every basket buys you more time, and every basket makes the next hoop a little harder. Each hoop is test thrown before you see it, so there is always a way in.',
    how: [
      '<strong>Throw:</strong> press anywhere, drag up the way you want the ball to go, and let go. A longer drag is a harder throw. The dotted guide shows only the start of the arc, so the rest is your judgement.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> to aim (<kbd>↑</kbd> <kbd>↓</kbd> for fine aim), hold <kbd>Space</kbd> and power rises and falls, let go to throw.',
      '<strong>Shot clock:</strong> it starts on your first throw. A make adds time, a swish adds more. When it hits zero a ball still in the air can win it at the buzzer.',
      '<strong>Swish:</strong> a basket that touches neither rim nor board raises your multiplier, up to x5. Two swishes in a row set the ball on fire. Any other basket resets it.',
      '<strong>Bank shots</strong> off the backboard count and earn a bonus. The rim bounces for real, so a soft shot can still roll in.',
      '<strong>It gets harder:</strong> the hoop starts to slide, then bobs, then wind blows (the arrow at the top shows it), the rim shrinks and pink defenders move across your path.',
      '<strong>Today\'s run</strong> gives everyone the same hoops in the same order for the day.'
    ],
    art: `<defs><linearGradient id="art-hoop-arc-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151a33"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-hoop-arc-ball" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#ffe2a6"/><stop offset="0.35" stop-color="#ff9a45"/><stop offset="1" stop-color="#b8420f"/></radialGradient>
<radialGradient id="art-hoop-arc-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.55"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-hoop-arc-fire" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-hoop-arc-bg)"/>
<g stroke="#8B5CF6" stroke-opacity="0.1"><path d="M0 60h400M0 100h400M0 140h400M40 40v150M120 40v150M200 40v150M280 40v150M360 40v150"/></g>
<rect x="0" y="190" width="400" height="35" fill="#141a33"/><path d="M0 190h400" stroke="#35D9F2" stroke-width="2" stroke-opacity="0.7"/>
<g stroke="#4D8DFF" stroke-opacity="0.22"><path d="M110 190L40 225M170 190L150 225M230 190L250 225M290 190L360 225"/></g>
<circle cx="300" cy="78" r="80" fill="url(#art-hoop-arc-glow)"/>
<path d="M352 66 L410 46" stroke="#a0aadc" stroke-opacity="0.4" stroke-width="5"/>
<rect x="346" y="24" width="10" height="82" rx="3" fill="#35D9F2" fill-opacity="0.22" stroke="#35D9F2" stroke-width="2"/>
<path d="M346 96 L338 92" stroke="#8f96c8" stroke-width="3"/>
<path d="M262 92 A38 6 0 0 1 338 92" fill="none" stroke="#FF8A3D" stroke-width="3.5"/>
<g stroke="#e9ecff" stroke-opacity="0.75" stroke-width="1.3" fill="none"><path d="M262 93 L280 128 M275 95 L287 128 M288 97 L294 128 M300 98 L300 128 M312 97 L306 128 M325 95 L313 128 M338 93 L320 128"/><path d="M267 104 L284 108 M283 107 L298 110 M298 110 L312 108 M312 108 L330 104 M273 116 L289 119 M289 119 L304 120 M304 120 L318 117"/></g>
<path d="M262 92 A38 6 0 0 0 338 92" fill="none" stroke="#FF8A3D" stroke-width="4"/>
<path d="M70 172 C 110 40, 230 10, 296 74" fill="none" stroke="#FFD166" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" stroke-opacity="0.9"/>
<circle cx="70" cy="172" r="4" fill="#e9ecff" fill-opacity="0.8"/>
<circle cx="250" cy="34" r="26" fill="url(#art-hoop-arc-fire)"/>
<circle cx="232" cy="30" r="5" fill="#F472B6" fill-opacity="0.7"/><circle cx="218" cy="31" r="3.5" fill="#FFD166" fill-opacity="0.7"/><circle cx="206" cy="34" r="2.5" fill="#F472B6" fill-opacity="0.6"/>
<circle cx="252" cy="36" r="15" fill="url(#art-hoop-arc-ball)"/>
<g stroke="#320e00" stroke-opacity="0.75" stroke-width="1.6" fill="none"><path d="M237 36h30M252 21v30M243 23 q6 13 0 26M261 23 q-6 13 0 26"/></g>
<rect x="150" y="150" width="86" height="14" rx="7" fill="#F472B6" fill-opacity="0.3" stroke="#F472B6" stroke-width="2"/>
<circle cx="172" cy="144" r="3" fill="#F472B6"/><circle cx="214" cy="144" r="3" fill="#F472B6"/>
<rect x="18" y="16" width="88" height="40" rx="10" fill="#080A12" fill-opacity="0.85" stroke="#FFD166" stroke-opacity="0.6" stroke-width="2"/>
<text x="62" y="44" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="24" fill="#FFD166">12.4</text>
<text x="300" y="164" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="20" fill="#35D9F2">SWISH!</text>
<text x="300" y="182" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="13" fill="#A3E635">+1.0s</text>`
  };
