'use strict';
// Page data for Pin Curve. See tools/new-games.js for the fields.
module.exports = {
    slug: 'pin-curve', title: 'Pin Curve', tag: 'Sports', tagClass: '', category: 'sports', v: '20261212-b3',
    desc: 'Neon ten-pin bowling: swipe up the lane, bend the swipe to hook the ball into the pocket, and watch the pins take each other down.',
    meta: 'Pin Curve: neon ten-pin bowling in your browser. Swipe to bowl, curve the swipe to hook, and score strikes and spares over ten frames on lanes with oil, dry boards and moving bumpers. Free to play.',
    intro: 'Swipe up the lane to bowl. <strong>Bend your swipe</strong> to spin the ball: it hooks that way late, near the pins. Hit the pocket just beside the head pin for a strike. Beat each lane\'s target to move on.',
    hint: 'Phone or mouse: swipe up to bowl, curve the swipe to hook, drag the ball sideways to move it. Keys: A/D move, ←/→ aim, Z/X hook, Space bowls.',
    modes: true,
    stats: [{ id: 'lane', label: 'Lane', init: 1 }, { id: 'need', label: 'Target', init: 60 }],
    howIntro: 'Ten-pin bowling seen from behind the ball, with ten frames and real scoring. Each lane in Endless sets a target score; reach it and a harder lane opens up.',
    how: [
      '<strong>Bowl:</strong> swipe up the lane. The direction of the swipe is where the ball starts rolling. The dotted line shows that first stretch.',
      '<strong>Hook:</strong> bend your swipe into a curve to spin the ball. It rolls straight at first, then hooks the way your swipe bent on the dry back end of the lane. The gauge over the ball shows how much.',
      '<strong>Move:</strong> drag the ball itself left or right before you bowl to start from another spot.',
      '<strong>The pocket:</strong> strikes come from hitting just beside the head pin at an angle, so a ball that hooks into the gap between pins 1 and 3 (or 1 and 2) carries best. A dead straight hit on the head pin often leaves a split.',
      '<strong>Scoring:</strong> a strike scores 10 plus your next two balls, a spare 10 plus your next ball. The tenth frame gives bonus balls. Strikes in a row are a double, a turkey and beyond. A perfect game is 300.',
      '<strong>Lanes:</strong> Endless starts on a plain lane. Later lanes add shiny oil patches (no hook), green dry boards (extra hook) and posts that slide across the lane. Miss the target and the run ends, and it ends early if the target can no longer be reached.',
      '<strong>Bonus split:</strong> after each lane you get one ball at a split for extra points.',
      '<strong>Keyboard:</strong> <kbd>A</kbd> <kbd>D</kbd> move the ball, <kbd>←</kbd> <kbd>→</kbd> aim, <kbd>Z</kbd> <kbd>X</kbd> set the hook, <kbd>Space</kbd> bowls and skips the replay.',
      '<strong>Today\'s run</strong> is one game on the same lane, with the same bonus split, for everyone today.'
    ],
    art: `<defs><linearGradient id="art-pin-curve-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d"/><stop offset="0.45" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<linearGradient id="art-pin-curve-lane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2140"/><stop offset="1" stop-color="#10152a"/></linearGradient>
<radialGradient id="art-pin-curve-ball" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#e2d6ff"/><stop offset="0.4" stop-color="#8B5CF6"/><stop offset="1" stop-color="#1d1147"/></radialGradient>
<radialGradient id="art-pin-curve-burst"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-pin-curve-pin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9aa7d6"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-pin-curve-bg)"/>
<g fill="#9fb4ff" fill-opacity="0.5"><circle cx="30" cy="20" r="1"/><circle cx="90" cy="38" r="1.2"/><circle cx="330" cy="26" r="1"/><circle cx="370" cy="52" r="1.3"/><circle cx="250" cy="14" r="1"/></g>
<path d="M0 70 H400" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="10"/>
<path d="M168 72 L232 72 L330 225 L70 225 Z" fill="url(#art-pin-curve-lane)"/>
<path d="M168 72 L70 225 M232 72 L330 225" stroke="#35D9F2" stroke-width="2.2"/>
<path d="M168 72 L70 225 M232 72 L330 225" stroke="#35D9F2" stroke-width="9" stroke-opacity="0.15"/>
<path d="M160 72 L46 225 M240 72 L354 225" stroke="#8B5CF6" stroke-opacity="0.6" stroke-width="1.4"/>
<g fill="#35D9F2" fill-opacity="0.55"><path d="M150 150l4 -12 4 12z"/><path d="M175 146l4 -12 4 12z"/><path d="M200 143l4 -12 4 12z" transform="translate(-4 0)"/><path d="M221 146l4 -12 4 12z"/><path d="M246 150l4 -12 4 12z"/></g>
<path d="M232 214 C 236 160, 238 120, 202 86" fill="none" stroke="#35D9F2" stroke-width="6" stroke-opacity="0.25" stroke-linecap="round"/>
<path d="M232 214 C 236 160, 238 120, 202 86" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>
<circle cx="200" cy="78" r="46" fill="url(#art-pin-curve-burst)"/>
<g fill="url(#art-pin-curve-pin)" stroke="#35D9F2" stroke-width="0.8">
<path d="M196 92c-3-6-2-10 1-14 1-2 0-4 0-6 0-3 4-3 4 0 0 2-1 4 0 6 3 4 4 8 1 14z" transform="rotate(-38 198 92)"/>
<path d="M181 82c-3-6-2-10 1-14 1-2 0-4 0-6 0-3 4-3 4 0 0 2-1 4 0 6 3 4 4 8 1 14z" transform="rotate(-70 183 82)"/>
<path d="M211 82c-3-6-2-10 1-14 1-2 0-4 0-6 0-3 4-3 4 0 0 2-1 4 0 6 3 4 4 8 1 14z" transform="rotate(48 213 82)"/>
<path d="M170 74c-3-6-2-10 1-14 1-2 0-4 0-6 0-3 4-3 4 0 0 2-1 4 0 6 3 4 4 8 1 14z" transform="rotate(-24 172 74)"/>
<path d="M224 74c-3-6-2-10 1-14 1-2 0-4 0-6 0-3 4-3 4 0 0 2-1 4 0 6 3 4 4 8 1 14z" transform="rotate(80 226 74)"/>
<path d="M199 70c-3-6-2-10 1-14 1-2 0-4 0-6 0-3 4-3 4 0 0 2-1 4 0 6 3 4 4 8 1 14z" transform="rotate(16 201 70)"/>
</g>
<g fill="#F472B6"><circle cx="160" cy="58" r="2.5"/><circle cx="244" cy="54" r="2.5"/><circle cx="186" cy="44" r="2"/><circle cx="222" cy="40" r="2"/></g>
<g fill="#FFD166"><circle cx="172" cy="40" r="2"/><circle cx="232" cy="66" r="2"/><circle cx="210" cy="32" r="1.6"/></g>
<circle cx="232" cy="200" r="22" fill="#8B5CF6" fill-opacity="0.25"/>
<circle cx="232" cy="200" r="16" fill="url(#art-pin-curve-ball)"/>
<path d="M219 196 q13 -8 26 2" fill="none" stroke="#35D9F2" stroke-width="1.6" stroke-opacity="0.7"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="96" y="122" font-size="30" fill="#FFD166" transform="rotate(-8 96 122)">STRIKE!</text></g>
<g font-family="system-ui,sans-serif" font-weight="900" font-size="11"><rect x="300" y="98" width="72" height="34" rx="5" fill="#111522" stroke="#FFD166" stroke-opacity="0.7"/><text x="352" y="112" fill="#FFD166">X</text><text x="336" y="127" fill="#EAF0FF" text-anchor="middle">300</text></g>`
  };
