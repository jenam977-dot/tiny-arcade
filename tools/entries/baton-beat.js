'use strict';
// Page data for Baton Beat. See tools/new-games.js for the fields.
module.exports = {
  slug: 'baton-beat', title: 'Baton Beat', tag: 'Rhythm', tagClass: '', category: 'rhythm', cats: ['rhythm', 'casual'], v: '20261225-b8',
  desc: 'Conduct a little neon orchestra: swipe the way each arrow points on the beat and bring every player in.',
  meta: 'Baton Beat: a conducting rhythm game. Arrows glide into your baton ring; swipe the way they point on the beat to keep a neon orchestra in tempo, bring in new instruments, trace hold notes and take risky crescendos through six pieces to the Neon Symphony. Free in your browser.',
  intro: 'Arrows glide into the ring in the middle. <strong>Swipe the way each arrow points</strong> just as it reaches the ring. Hits in a row bring the players in one by one, and every player multiplies your score. Misses make the music wobble. Each piece has an <strong>accuracy goal</strong>: reach it to play the next, all the way to the Neon Symphony.',
  hint: 'Phone: swipe up, down, left or right; on hold notes touch, keep your finger down and trace the line. Mouse: drag the same way. Keys: arrow keys or WASD, hold Space on hold notes.',
  modes: true,
  stats: [{ id: 'lvl', label: 'Piece', init: '1/6' }],
  howIntro: 'You are the conductor. The orchestra sits on the stage above you and plays live music made by the game, and it only stays together while your baton keeps the beat.',
  how: [
    '<strong>Strokes:</strong> each arrow slides toward the ring in the direction it points. Swipe that way as it reaches the ring (anywhere on the screen is fine). Perfect, Good and OK all count; the timing is forgiving.',
    '<strong>Players:</strong> 3, 6, 10, 15 and 21 hits in a row bring in the cello, violins, horn, harp and flute. Your score is multiplied by the number of players in. A miss sends the last one out again.',
    '<strong>Ensemble:</strong> the arc around the ring. Misses and wrong-way strokes drain it and make the music go out of tune; hits win it back. If it runs out, the concert stops.',
    '<strong>Pieces:</strong> Overture, Moonlit Waltz, Nocturne, Scherzo, Neon March and the Neon Symphony. Each has an accuracy goal shown at the top right. Reach it to play the next piece.',
    '<strong>Hold notes</strong> (purple circles): touch as one reaches the ring, keep your finger down and follow the moving light along the line. On a keyboard, hold Space.',
    '<strong>Crescendo:</strong> a gold star asks if you want it. Swipe it UP for double-time zigzag strokes worth x3 points, but misses there cost more. Let it pass to play the calm version.',
    '<strong>Tempo changes</strong> and <strong>quick pairs</strong> (two strokes on one beat) arrive in later pieces, each with a short note the first time.',
    '<strong>After the Symphony</strong> come Encores in Endless, faster each time. <strong>Today\'s run</strong> is the same six-piece concert for everyone today.'
  ],
  art: `<defs><radialGradient id="art-baton-beat-bg" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#1c1846"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-baton-beat-ring"><stop offset="0" stop-color="#FFD166" stop-opacity="0.55"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-baton-beat-p"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.6"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-baton-beat-bg)"/>
<path d="M-10 200 A210 170 0 0 1 410 200" fill="none" stroke="#8B5CF6" stroke-opacity="0.22" stroke-width="3"/>
<path d="M20 200 A180 140 0 0 1 380 200" fill="none" stroke="#4D8DFF" stroke-opacity="0.16" stroke-width="2"/>
<circle cx="200" cy="70" r="90" fill="url(#art-baton-beat-p)"/>
<g stroke-width="3" fill="#10142a" stroke-linejoin="round">
<g stroke="#F472B6"><path d="M52 92 q-1 -18 10 -20 q11 2 10 20z"/><circle cx="62" cy="62" r="7"/><ellipse cx="78" cy="88" rx="7" ry="10" fill="none"/></g>
<g stroke="#35D9F2"><path d="M110 70 q-1 -18 10 -20 q11 2 10 20z"/><circle cx="120" cy="40" r="7"/><path d="M104 40 l22 20" fill="none"/></g>
<g stroke="#FFD166"><path d="M170 58 q-1 -18 10 -20 q11 2 10 20z"/><circle cx="180" cy="28" r="7"/><ellipse cx="166" cy="64" rx="10" ry="4"/><ellipse cx="194" cy="64" rx="10" ry="4"/></g>
<g stroke="#8B5CF6"><path d="M222 58 q-1 -18 10 -20 q11 2 10 20z"/><circle cx="232" cy="28" r="7"/><circle cx="246" cy="50" r="7" fill="none"/></g>
<g stroke="#A3E635"><path d="M282 70 q-1 -18 10 -20 q11 2 10 20z"/><circle cx="292" cy="40" r="7"/><path d="M306 76 V40 q10 6 12 22z" fill="none"/></g>
<g stroke="#4D8DFF"><path d="M338 92 q-1 -18 10 -20 q11 2 10 20z"/><circle cx="348" cy="62" r="7"/><path d="M340 58 l30 6" fill="none"/></g>
</g>
<circle cx="200" cy="160" r="70" fill="url(#art-baton-beat-ring)"/>
<circle cx="200" cy="160" r="30" fill="#0b0d1a" stroke="#ffffff" stroke-width="3"/>
<path d="M200 160 m-44 0 a44 44 0 1 1 88 0" fill="none" stroke="#A3E635" stroke-width="5" stroke-linecap="round"/>
<path d="M226 186 L214 140" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
<circle cx="214" cy="140" r="5" fill="#ffffff"/>
<g><rect x="78" y="142" width="36" height="36" rx="9" fill="#0d1020" stroke="#FFD166" stroke-width="3"/><path d="M108 160 l-10 -9 v5 h-12 v8 h12 v5z" fill="#FFD166"/></g>
<g><rect x="286" y="142" width="36" height="36" rx="9" fill="#0d1020" stroke="#A3E635" stroke-width="3"/><path d="M292 160 l10 -9 v5 h12 v8 h-12 v5z" fill="#A3E635"/></g>
<g><rect x="182" y="196" width="36" height="36" rx="9" fill="#0d1020" stroke="#35D9F2" stroke-width="3"/><path d="M200 201 l9 10 h-5 v12 h-8 v-12 h-5z" fill="#35D9F2"/></g>
<path d="M60 160 h18 M322 160 h18" stroke="#ffffff" stroke-opacity="0.25" stroke-width="6" stroke-linecap="round"/>
<circle cx="140" cy="120" r="2.5" fill="#FFD166"/><circle cx="262" cy="116" r="2" fill="#F472B6"/><circle cx="330" cy="130" r="2" fill="#35D9F2"/>`
};
