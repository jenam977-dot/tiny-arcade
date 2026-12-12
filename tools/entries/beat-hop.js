'use strict';
// Page data for Beat Hop. See tools/new-games.js for the fields.
module.exports = {
    slug: 'beat-hop', title: 'Beat Hop', tag: 'Rhythm', tagClass: '', category: 'rhythm', cats: ['rhythm', 'arcade'], v: '20261212-b2',
    desc: 'Hop a glowing ball over spikes, gaps and pillars that all land on the beat, and every perfect hop adds a layer to the song.',
    meta: 'Beat Hop: a rhythm runner. A glowing ball rolls along a neon track while a song plays live. Tap on the beat to hop spikes, hold over long gaps, double tap tall pillars, and build a combo that brings in the band. Free in your browser.',
    intro: 'Your ball rolls to the beat. Every obstacle has a ring on the track exactly on a beat: <strong>tap as you cross it</strong> to hop. <strong>Hold</strong> over long green gaps, <strong>double tap</strong> tall pink pillars. Perfect hops build a combo that adds music layers. Crashing costs one of 3 hearts.',
    hint: 'Phone: tap, hold or double tap anywhere. Mouse: click. Keys: Space, W or Up arrow.',
    modes: true,
    stats: [{ id: 'lives', label: 'Hearts', init: 3 }, { id: 'combo', label: 'Combo', init: 0 }, { id: 'section', label: 'Section', init: 1 }],
    howIntro: 'A song plays while your ball rolls along a neon track. The track is laid out on the song\'s beat grid: every spike, gap and pillar has a take-off ring sitting exactly on a beat, so if you jump in time with the kick drum, you clear it.',
    how: [
      '<strong>Tap</strong> (or click, or press <kbd>Space</kbd>, <kbd>W</kbd> or <kbd>Up</kbd>) as the ball crosses a cyan ring to hop a spike or a short gap.',
      '<strong>Hold</strong> on the long green <em>HOLD</em> gaps: keep holding after the jump and the ball floats down slowly to the far side.',
      '<strong>Double tap</strong> on the pink <em>x2</em> pillars: one tap on the first dot, a second tap in the air on the second dot, half a beat later.',
      '<strong>Perfect</strong> means you jumped right on the beat. Perfect hops build your combo, and every few perfects a new layer joins the music: hats, clap, keys, lead and sparkle. The more layers, the bigger your score multiplier.',
      '<strong>Good</strong> means you cleared it but off the beat: it scores less and the combo does not grow.',
      '<strong>Hearts:</strong> a crash costs a heart and drops the combo, then you get a short shield. Finish a section without crashing for a bonus and, from section 2 on, a heart back. The run ends at zero hearts.',
      '<strong>Sections:</strong> every 32 beats the tempo goes up and the track gets busier. Long gaps arrive in section 2, pillars in section 3, off-beat hops in section 5.',
      '<strong>Fair:</strong> before a section is used, a ghost player jumps through it exactly on the beats, and any obstacle it cannot clear is removed, so a perfect run never crashes.',
      '<strong>Today\'s run</strong> gives everyone the same song and track for the day.'
    ],
    art: `<defs><linearGradient id="art-beat-hop-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080A12"/><stop offset="0.62" stop-color="#151a33"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-beat-hop-ball" cx="0.4" cy="0.38" r="0.65"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#b8f6ff"/><stop offset="1" stop-color="#35D9F2"/></radialGradient>
<radialGradient id="art-beat-hop-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.6"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-beat-hop-ring"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.35"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-beat-hop-bg)"/>
<circle cx="250" cy="82" r="95" fill="url(#art-beat-hop-ring)"/>
<g fill="none" stroke-width="3" stroke-linecap="round"><path d="M180 82a70 70 0 0 1 118-51" stroke="#8B5CF6"/><path d="M196 96a56 56 0 0 1 96-58" stroke="#4D8DFF" stroke-opacity="0.85"/><path d="M212 104a42 42 0 0 1 72-50" stroke="#35D9F2" stroke-opacity="0.7"/><path d="M228 108a28 28 0 0 1 44-38" stroke="#A3E635" stroke-opacity="0.6"/></g>
<g fill="#4D8DFF" fill-opacity="0.22"><rect x="8" y="128" width="12" height="32"/><rect x="24" y="140" width="12" height="20"/><rect x="40" y="118" width="12" height="42"/><rect x="330" y="124" width="12" height="36"/><rect x="346" y="110" width="12" height="50"/><rect x="362" y="134" width="12" height="26"/><rect x="378" y="120" width="12" height="40"/></g>
<path d="M0 160H186M246 160H400" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="10"/>
<path d="M0 160H186M246 160H400" stroke="#e8e4ff" stroke-width="2.5"/>
<g stroke="#8B5CF6" stroke-opacity="0.3"><path d="M0 182H400M0 208H400M120 160L40 225M200 160L200 225M280 160L360 225"/></g>
<path d="M186 160v18M246 160v18" stroke="#A3E635" stroke-width="3"/>
<path d="M60 128 a48 48 0 0 1 96 0" fill="none" stroke="#35D9F2" stroke-width="2" stroke-dasharray="3 6" stroke-opacity="0.7"/>
<path d="M92 160 L108 126 L124 160Z" fill="#0d1a2e" stroke="#35D9F2" stroke-width="3" stroke-linejoin="round"/>
<rect x="296" y="84" width="16" height="76" rx="4" fill="#2a0f26" stroke="#F472B6" stroke-width="3"/>
<circle cx="60" cy="160" r="7" fill="none" stroke="#35D9F2" stroke-width="3"/><circle cx="160" cy="160" r="6" fill="#A3E635"/>
<circle cx="262" cy="160" r="5" fill="#F472B6"/><circle cx="276" cy="160" r="5" fill="#F472B6"/>
<g fill="#35D9F2"><circle cx="150" cy="112" r="4" fill-opacity="0.2"/><circle cx="162" cy="104" r="6" fill-opacity="0.3"/><circle cx="176" cy="98" r="8" fill-opacity="0.45"/></g>
<circle cx="196" cy="96" r="38" fill="url(#art-beat-hop-glow)"/>
<circle cx="196" cy="96" r="15" fill="url(#art-beat-hop-ball)"/>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="206" y="58" font-size="18" fill="#FFD166">PERFECT</text></g>
<g><rect x="14" y="196" width="56" height="16" rx="6" fill="#8B5CF6"/><rect x="76" y="196" width="56" height="16" rx="6" fill="#4D8DFF"/><rect x="138" y="196" width="56" height="16" rx="6" fill="#35D9F2"/><rect x="200" y="196" width="56" height="16" rx="6" fill="#A3E635"/><rect x="262" y="196" width="56" height="16" rx="6" fill="#ffffff" fill-opacity="0.06" stroke="#F472B6" stroke-opacity="0.5"/><rect x="324" y="196" width="56" height="16" rx="6" fill="#ffffff" fill-opacity="0.06" stroke="#FFD166" stroke-opacity="0.5"/></g>`
  };
