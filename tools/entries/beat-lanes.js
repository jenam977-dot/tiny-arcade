'use strict';
// Page data for Beat Lanes. See tools/new-games.js for the fields.
module.exports = {
  slug: 'beat-lanes', title: 'Beat Lanes', tag: 'Rhythm', tagClass: '', category: 'music', v: '20261212-1',
  desc: 'Tap four lanes in time with a song that builds itself live, layer by layer, faster and faster.',
  meta: 'Beat Lanes: a free rhythm game with music made live in your browser. Tap four lanes on the beat, hold long notes, build combos and see how far the song goes. New song every run, plus a daily song.',
  intro: 'Notes fall down four lanes. Tap each lane as its note reaches the line, right on the beat. Misses drain your health, streaks refill it. Every 16 bars the song adds a new instrument and gets a little faster.',
  hint: 'Phone: tap the lanes, use two thumbs. Mouse: click a lane. Keys: D F J K, 1 to 4, or the arrows.',
  modes: true,
  stats: [{ id: 'combo', label: 'Combo', init: 0 }],
  controls: `<div class="kit-controls" role="group" aria-label="Timing offset">
<button type="button" id="blCalDown" style="min-height:44px;font-size:.95rem;flex:0 0 auto;padding:0 16px" aria-label="Move timing 10 milliseconds earlier">− 10 ms</button>
<button type="button" id="blCalVal" style="min-height:44px;font-size:.95rem">Timing 0 ms</button>
<button type="button" id="blCalUp" style="min-height:44px;font-size:.95rem;flex:0 0 auto;padding:0 16px" aria-label="Move timing 10 milliseconds later">+ 10 ms</button>
</div>`,
  howIntro: 'Every run plays a brand new song, made from drums, bass and synths right in your browser. The notes come from the music itself, so if you tap with the beat you are already doing it right.',
  how: [
    '<strong>Phone:</strong> tap anywhere in a lane\'s column. Use two thumbs for double notes.',
    '<strong>Mouse:</strong> click the lane. <strong>Keyboard:</strong> <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd>, <kbd>1</kbd> to <kbd>4</kbd>, or the arrow keys.',
    '<strong>Timing:</strong> Perfect, Great and Good hits score, Miss costs health. Tapping far too early also counts as a miss, so don\'t mash.',
    '<strong>Long notes:</strong> keep the lane held until the tail reaches the line.',
    '<strong>Combo:</strong> every 10 hits in a row raises your multiplier, up to x4. Every 20 refills some health.',
    '<strong>Sections:</strong> every 16 bars a new layer joins the song and the tempo keeps rising. Clear a whole section with no misses for a bonus.',
    '<strong>Timing offset:</strong> if your hits keep showing Late, raise the offset with the buttons under the game. If they show Early, lower it. After a run, press the middle button to apply the suggested offset.',
    '<strong>Today\'s run</strong> gives everyone the same song for the day.'
  ],
  art: `<defs><linearGradient id="art-beat-lanes-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151a4a"/><stop offset="1" stop-color="#05060f"/></linearGradient>
<radialGradient id="art-beat-lanes-sun" cx="0.5" cy="1" r="0.9"><stop offset="0" stop-color="#ff4fa3" stop-opacity="0.55"/><stop offset="1" stop-color="#ff4fa3" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-beat-lanes-bg)"/>
<ellipse cx="200" cy="70" rx="120" ry="60" fill="url(#art-beat-lanes-sun)"/>
<path d="M150 70a50 50 0 0 1 100 0" fill="none" stroke="#ff7ac8" stroke-width="3"/>
<g fill="#29d9ff" fill-opacity="0.35"><rect x="96" y="52" width="9" height="18"/><rect x="110" y="40" width="9" height="30"/><rect x="281" y="46" width="9" height="24"/><rect x="295" y="56" width="9" height="14"/></g>
<rect x="0" y="70" width="400" height="1.5" fill="#7df9ff" fill-opacity="0.5"/>
<g stroke="#8ca0ff" stroke-opacity="0.18"><path d="M100 70V225M200 70V225M300 70V225"/></g>
<g stroke="#a0b4ff" stroke-opacity="0.16"><path d="M0 110h400M0 150h400"/></g>
<rect x="221" y="88" width="58" height="98" rx="4" fill="#29d9ff" fill-opacity="0.28"/><rect x="247" y="88" width="6" height="98" fill="#bff5ff"/>
<rect x="18" y="96" width="64" height="18" rx="9" fill="#ff4fa3" stroke="#fff" stroke-width="2"/>
<rect x="118" y="132" width="64" height="18" rx="9" fill="#a77bff" stroke="#fff" stroke-width="2"/>
<rect x="318" y="76" width="64" height="18" rx="9" fill="#7dffb8" stroke="#fff" stroke-width="2"/>
<rect x="218" y="80" width="64" height="14" rx="7" fill="#29d9ff" stroke="#fff" stroke-width="2"/>
<rect x="0" y="186" width="400" height="3" fill="#7df9ff"/>
<g fill="#05060f" stroke-width="3"><rect x="14" y="176" width="72" height="22" rx="11" stroke="#ff4fa3"/><rect x="114" y="176" width="72" height="22" rx="11" stroke="#a77bff"/><rect x="214" y="176" width="72" height="22" rx="11" stroke="#29d9ff" fill="#1b4a63"/><rect x="314" y="176" width="72" height="22" rx="11" stroke="#7dffb8"/></g>
<circle cx="250" cy="187" r="34" fill="#29d9ff" fill-opacity="0.22"/>
<g fill="#ffffff"><circle cx="236" cy="168" r="2.5"/><circle cx="266" cy="164" r="2"/><circle cx="252" cy="160" r="2.5"/><circle cx="276" cy="174" r="1.8"/></g>
<text x="200" y="128" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="22" fill="#ffe27a" fill-opacity="0.95">PERFECT</text>`
};
