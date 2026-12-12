'use strict';
// Page data for Beat Stones. See tools/new-games.js for the fields.
module.exports = {
  slug: 'beat-stones', title: 'Beat Stones', tag: 'Rhythm', tagClass: '', category: 'rhythm', cats: ['rhythm', 'casual'], v: '20261212-b6',
  desc: 'Stepping stones rise from the river on the beat: tap in time to hop across, pick a side at forks and never tap the swirls.',
  meta: 'Beat Stones: a rhythm game about a small glowing creature crossing a river. Stepping stones rise from the water on the beat of a groove synthesized live in your browser. Tap on the beat to hop, choose left or right where the path forks to grab coins, and hold still on the pink swirls that mark rests. Perfect and Good timing windows, syncopated off-beat stones and a rising tempo. Endless river mode and a daily 90-second song. Free in your browser.',
  intro: 'Stepping stones lie under the river and <strong>rise on the beat</strong>. Tap when a ring closes on the next stone to hop onto it. Where the path <strong>forks</strong>, tap the left or right side; one stone carries a coin. Pink <strong>swirls</strong> are rests: don\'t tap. An off-beat tap or a missed stone costs footing; lose all three and you splash.',
  hint: 'Phone or mouse: tap anywhere on the beat, left or right half at forks. Keys: Space or Up to hop, Left / Right (or A / D) at forks.',
  modes: true,
  stats: [{ id: 'bpm', label: 'Tempo', init: 92 }, { id: 'combo', label: 'Combo', init: 0 }],
  howIntro: 'Beat Stones is a one-tap rhythm game. The groove is synthesized live for your run, and every stone sits on its beat grid, so you can play by ear as well as by eye.',
  how: [
    '<strong>Hop:</strong> each stone rises from the water exactly on its beat. A ring shrinks around it and closes on the beat: tap then. Your hop plays the next note of the tune.',
    '<strong>Timing:</strong> within 45 ms of the beat is <strong>Perfect</strong> (100 points), within 125 ms is <strong>Good</strong> (50); only when two stones are very close does that window narrow, to never less than 100 ms. The little meter above the beat rail shows whether you were early or late.',
    '<strong>Beat rail:</strong> the strip at the bottom shows what is coming: blue dots are stones, stacked dots are forks, gold dots are coins and pink crosses are rests.',
    '<strong>Forks:</strong> two stones on one beat. Tap the left or right half of the screen, or press <kbd>←</kbd> / <kbd>→</kbd>. The stone with a coin is worth extra.',
    '<strong>Swirls:</strong> a pink swirl is a rest. The music keeps going, but you must not tap. Every rest you keep is worth a little.',
    '<strong>Footing:</strong> an off-beat tap, a tap on a swirl or a missed stone sinks you a notch. Three and you splash. Eight clean hops in a row win a notch back.',
    '<strong>Combo:</strong> every 10 hops in a row raise your multiplier, up to x4.',
    '<strong>Rising river:</strong> plain beats come first, then forks, rests, quick eighth-note pairs and syncopated stones that land between the beats, while the tempo climbs to 150 BPM.',
    '<strong>Fair charts:</strong> every chart sits on an eighth-note grid and the Good windows of neighbouring stones and swirls never overlap, so a tap is never ambiguous. A bot that taps exactly on the beat clears every pattern without losing footing.',
    '<strong>Keyboard:</strong> <kbd>Space</kbd>, <kbd>↑</kbd> or <kbd>W</kbd> hop (to the nearer stone at a fork), <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> pick a side. <kbd>P</kbd> pauses; the game counts you back in.',
    '<strong>Today\'s run</strong> is a fixed 90-second song, the same for everyone today. Reach the far bank for a bonus for every notch of footing left.'
  ],
  art: `<defs><linearGradient id="art-beat-stones-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1430"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-beat-stones-hero" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#9ff3ff"/><stop offset="1" stop-color="#35D9F2"/></radialGradient>
<radialGradient id="art-beat-stones-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.55"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-beat-stones-gold"><stop offset="0" stop-color="#FFD166" stop-opacity="0.7"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-beat-stones-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3f66"/><stop offset="1" stop-color="#1a1d36"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-beat-stones-bg)"/>
<g stroke="#4D8DFF" stroke-linecap="round" stroke-width="2"><path d="M20 40h46M120 22h30M250 52h60M330 30h40M40 120h34M300 110h50M150 160h40M20 200h60M260 190h44" stroke-opacity="0.18"/></g>
<g stroke="#8B5CF6" stroke-linecap="round" stroke-width="2" stroke-opacity="0.12"><path d="M90 70h40M200 96h36M340 160h40M100 208h30"/></g>
<path d="M0 205 Q100 195 200 205 T400 203 V225 H0Z" fill="#2b2450"/><g fill-opacity="0.8"><circle cx="40" cy="215" r="2" fill="#FFD166"/><circle cx="150" cy="217" r="2" fill="#F472B6"/><circle cx="270" cy="214" r="2" fill="#A3E635"/><circle cx="350" cy="218" r="2" fill="#FFD166"/></g><path d="M0 205 Q100 195 200 205 T400 203" fill="none" stroke="#A3E635" stroke-opacity="0.55" stroke-width="2"/>
<ellipse cx="96" cy="176" rx="30" ry="13" fill="url(#art-beat-stones-rock)" stroke="#35D9F2" stroke-width="2.5"/>
<path d="M150 138 l14 -10 22 2 10 12 -8 12 -24 2 -14 -8z" fill="url(#art-beat-stones-rock)" stroke="#8B5CF6" stroke-width="2.5"/>
<g transform="translate(200 108)"><g fill="none" stroke="#F472B6" stroke-width="2" stroke-opacity="0.85"><path d="M3 0 C3 -6 12 -6 14 0 C16 7 4 12 -6 8"/><path d="M-3 0 C-3 6 -12 6 -14 0 C-16 -7 -4 -12 6 -8"/></g><circle r="34" fill="none" stroke="#F472B6" stroke-width="2" stroke-dasharray="6 6" stroke-opacity="0.6"/></g>
<path d="M226 78 l12 -9 22 1 9 11 -7 11 -22 2 -13 -7z" fill="url(#art-beat-stones-rock)" stroke="#8B5CF6" stroke-width="2.5" stroke-opacity="0.8"/>
<circle cx="246" cy="76" r="40" fill="none" stroke="#35D9F2" stroke-width="2.5" stroke-opacity="0.7"/>
<path d="M300 52 l11 -8 20 1 8 10 -6 10 -20 2 -12 -6z" fill="url(#art-beat-stones-rock)" stroke="#FFD166" stroke-width="2.5" stroke-opacity="0.85"/>
<circle cx="318" cy="34" r="16" fill="url(#art-beat-stones-gold)"/><ellipse cx="318" cy="34" rx="6" ry="8" fill="#FFD166"/>
<circle cx="318" cy="52" r="34" fill="none" stroke="#FFD166" stroke-width="2" stroke-opacity="0.55"/>
<path d="M330 24 l9 -6 16 1 6 8 -5 8 -16 1 -9 -5z" fill="url(#art-beat-stones-rock)" stroke="#8B5CF6" stroke-width="2" stroke-opacity="0.35" transform="translate(30 30)"/>
<path d="M102 160 Q130 112 168 128" fill="none" stroke="#35D9F2" stroke-width="2" stroke-dasharray="3 6" stroke-opacity="0.6"/>
<circle cx="132" cy="118" r="34" fill="url(#art-beat-stones-glow)"/>
<g transform="translate(132 118)"><path d="M0 -12 Q4 -22 2 -27" fill="none" stroke="#bff6ff" stroke-width="1.6"/><circle cx="2" cy="-28" r="3.5" fill="#F472B6"/>
<ellipse rx="14" ry="13" fill="url(#art-beat-stones-hero)"/><ellipse cx="-4.5" cy="-3" rx="2.3" ry="3.2" fill="#0b1030"/><ellipse cx="4.5" cy="-3" rx="2.3" ry="3.2" fill="#0b1030"/><circle cx="-8.5" cy="3" r="2.2" fill="#F472B6" fill-opacity="0.5"/><circle cx="8.5" cy="3" r="2.2" fill="#F472B6" fill-opacity="0.5"/></g>
<g fill="#A3E635" font-family="system-ui,sans-serif" font-weight="900"><text x="20" y="34" font-size="20">PERFECT</text></g>
<rect x="20" y="44" width="92" height="3" rx="1.5" fill="#ffffff" fill-opacity="0.15"/><rect x="58" y="44" width="16" height="3" fill="#A3E635"/><rect x="66" y="40" width="3" height="11" fill="#ffffff"/>`
};
