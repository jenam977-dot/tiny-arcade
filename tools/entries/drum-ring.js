'use strict';
// Page data for Drum Ring. See tools/new-games.js for the fields.
module.exports = {
  slug: 'drum-ring', title: 'Drum Ring', tag: 'Rhythm', tagClass: '', category: 'rhythm', cats: ['rhythm', 'arcade'], v: '20261212-b3',
  desc: 'Notes fly in along the spokes of a glowing ring: drum them with your left and right hands right as they hit the circle.',
  meta: 'Drum Ring: a two drum rhythm game. Notes fly inward along the spokes of a neon ring, and you hit the left or right drum as each one reaches the circle. Big gold hits need both drums, green tails need a hold. Live synthesized music, combo multipliers, an endless mode that keeps speeding up and a daily song. Free in your browser.',
  intro: 'The ring is two drums. <strong>Pink notes</strong> come in on the left: press <kbd>F</kbd> or tap the left half. <strong>Cyan notes</strong> come in on the right: press <kbd>J</kbd> or tap the right half. Hit each one as it touches the circle. Later, <strong>gold</strong> notes need both drums and <strong>green tails</strong> need a hold. Five misses in a row ends an Endless run.',
  hint: 'Phone: tap the left or right half of the screen, two thumbs for gold notes. Keys: F or D for left, J or K for right (arrows work too).',
  modes: true,
  stats: [{ id: 'combo', label: 'Combo', init: 0 }, { id: 'section', label: 'Section', init: 1 }],
  howIntro: 'A song plays live in your browser while notes fly in toward the drum in the middle. The notes are the song\'s own drum part: every note you hit plays the drum that belongs on that beat.',
  how: [
    '<strong>Left drum:</strong> pink notes on the left spokes. Press <kbd>F</kbd>, <kbd>D</kbd> or <kbd>←</kbd>, or tap anywhere on the left half of the screen.',
    '<strong>Right drum:</strong> cyan notes on the right spokes. Press <kbd>J</kbd>, <kbd>K</kbd> or <kbd>→</kbd>, or tap anywhere on the right half.',
    '<strong>Big hits:</strong> gold notes arrive on the top and bottom spokes. Hit both drums together for double points. One drum only counts as Good.',
    '<strong>Holds:</strong> notes with a green tail. Hit the drum and keep it held until the tail reaches the circle. Letting go early counts as a miss.',
    '<strong>Timing:</strong> Perfect is within about 50 ms, Good within about 110 ms. Drumming in the gaps is free, but a hit just before a note\'s window loses that note, and one a little earlier still breaks your combo, so don\'t mash.',
    '<strong>Combo:</strong> 10, 30 and 60 hits in a row raise your multiplier to x2, x3 and x4. Finish a section with no misses for a Clean section bonus.',
    '<strong>Endless:</strong> every section the tempo rises, notes come in faster and the chart gets busier. Five misses in a row ends the run.',
    '<strong>Fair charts:</strong> every chart is built from the beat and checked as it is made, so a drum never has two notes closer than a hand can play, and you are never asked to hit a drum you are holding.',
    '<strong>Today\'s run</strong> is one five part song, the same for everyone today. It always plays to the end and gives you a rank from your accuracy.'
  ],
  art: `<defs><radialGradient id="art-drum-ring-bg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#1a1f3d"/><stop offset="0.6" stop-color="#0d1120"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-drum-ring-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.45"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-drum-ring-gold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.8"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-drum-ring-bg)"/>
<rect width="200" height="225" fill="#F472B6" fill-opacity="0.05"/><rect x="200" width="200" height="225" fill="#35D9F2" fill-opacity="0.05"/>
<circle cx="200" cy="112" r="140" fill="url(#art-drum-ring-glow)"/>
<g stroke-width="2" stroke-linecap="round">
<g stroke="#F472B6" stroke-opacity="0.3"><path d="M170 112H105M174 97L116 63M174 127L116 161M185 86L153 31M185 138L153 193"/></g>
<g stroke="#35D9F2" stroke-opacity="0.3"><path d="M230 112H295M226 97L284 63M226 127L284 161M215 86L247 31M215 138L247 193"/></g>
<g stroke="#FFD166" stroke-opacity="0.35"><path d="M200 82V20M200 142V205"/></g></g>
<circle cx="200" cy="112" r="97" fill="none" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="2.5"/>
<path d="M200 82a30 30 0 0 0 0 60z" fill="#F472B6" fill-opacity="0.35"/><path d="M200 82a30 30 0 0 1 0 60z" fill="#35D9F2" fill-opacity="0.2"/>
<path d="M200 82a30 30 0 0 0 0 60" fill="none" stroke="#F472B6" stroke-width="5"/>
<path d="M200 82a30 30 0 0 1 0 60" fill="none" stroke="#35D9F2" stroke-width="5"/>
<circle cx="200" cy="112" r="44" fill="none" stroke="#F472B6" stroke-opacity="0.5" stroke-width="2"/>
<g fill="#F472B6"><circle cx="130" cy="112" r="9"/><circle cx="146" cy="81" r="7"/><circle cx="160" cy="44" r="5.5"/></g>
<g fill="#35D9F2"><circle cx="262" cy="112" r="9"/><circle cx="282" cy="64" r="6"/><circle cx="255" cy="143" r="8"/></g>
<g fill="#fff"><circle cx="130" cy="112" r="4"/><circle cx="262" cy="112" r="4"/><circle cx="255" cy="143" r="3.5"/></g>
<path d="M226 127L284 161" stroke="#A3E635" stroke-width="5" stroke-linecap="round" stroke-opacity="0.9"/>
<circle cx="200" cy="36" r="22" fill="url(#art-drum-ring-gold)"/>
<circle cx="200" cy="36" r="10" fill="#FFD166"/><path d="M200 22a14 14 0 0 0 0 28" fill="none" stroke="#F472B6" stroke-width="3"/><path d="M200 22a14 14 0 0 1 0 28" fill="none" stroke="#35D9F2" stroke-width="3"/>
<g fill="#FFD166" fill-opacity="0.9"><circle cx="118" cy="98" r="2"/><circle cx="124" cy="124" r="1.6"/><circle cx="112" cy="110" r="1.8"/></g>
<text x="200" y="117" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="9.5" fill="#FFD166">PERFECT</text>
<text x="34" y="206" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="26" fill="#F472B6">F</text>
<text x="366" y="206" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="26" fill="#35D9F2">J</text>`
};
