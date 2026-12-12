'use strict';
// Page data for Ribbon Beat. See tools/new-games.js for the fields.
module.exports = {
  slug: 'ribbon-beat', title: 'Ribbon Beat', tag: 'Rhythm', tagClass: '', category: 'rhythm', cats: ['rhythm', 'casual'], v: '20261212-b5',
  desc: 'Ride a glowing ribbon down the song: stay on it as it curves and tap the pulse beads right on the beat.',
  meta: 'Ribbon Beat: a rhythm game where a glowing ribbon scrolls down the screen in time with a synthesized song. Keep your finger, mouse or arrow keys on the ribbon as it curves and tap when pulse beads reach the line. Staying on the ribbon fills a glow meter that multiplies your score; leaving it dims the music. Songs build from gentle curves to sharp zigzags and double beads. Endless mode and a daily 90-second song. Free in your browser.',
  intro: 'A glowing <strong>ribbon</strong> scrolls down in time with the music. Keep your orb inside the ribbon where it crosses the line, and <strong>tap</strong> each time a pulse bead reaches the line. Staying on fills the <strong>glow meter</strong> (up to x4 score); drifting off drains it and the music fades. When the glow runs out, the run ends.',
  hint: 'Phone: drag anywhere to steer, tap to hit beads (or tap with a second finger). Mouse: move to steer, click to hit. Keys: left/right or A/D to steer, Space to hit.',
  modes: true,
  stats: [{ id: 'song', label: 'Song', init: 1 }, { id: 'combo', label: 'Combo', init: 0 }],
  howIntro: 'Ribbon Beat is a rhythm game you steer. Every song is written for your run on the spot: the ribbon is the melody line, the beads are its notes, and the drums follow the section you are in.',
  how: [
    '<strong>Steer:</strong> your orb sits on the glowing hit line. Drag anywhere on the screen, move the mouse, or hold <kbd>&larr;</kbd> <kbd>&rarr;</kbd> (or <kbd>A</kbd> <kbd>D</kbd>) to keep it between the ribbon\'s edges.',
    '<strong>Tap:</strong> when a gold bead reaches the line, tap the screen, click, or press <kbd>Space</kbd>. Within 0.05 s of the beat is <strong>Perfect</strong> (100), within 0.11 s is <strong>Good</strong> (50). Pink linked beads come in quick pairs: tap tap.',
    '<strong>Glow:</strong> staying on the ribbon and hitting beads fills the glow meter. Its marks set your score multiplier: x2, x3 and x4. Leaving the ribbon drains it fast and dims the music, a missed bead takes a chunk, and a tap with no bead at the line takes a little and breaks your combo, so mashing never pays. Hits made off the ribbon score half.',
    '<strong>Sections:</strong> songs are built from four-bar sections that grow from gentle curves to sway, weave, zigzags (tap on every corner), double beads, sharp zigzags and wide drifts. A banner names each new section.',
    '<strong>Endless:</strong> song after song, each one longer, faster and with a narrower ribbon, with a bonus for every song you clear. From song 5 the glow also fades a little on its own, a bit more each song, so only steady hits keep it lit. The run ends when the glow runs out.',
    '<strong>Today\'s run:</strong> one 90-second song, the same for everyone today. Ride it to the end for a big bonus.',
    '<strong>Always followable:</strong> every ribbon is checked before it plays. It never moves sideways faster than 300 pixels a second (the arrow keys move you at 470), never turns sharper than a smooth corner, and its corners are always at least a quarter second apart.'
  ],
  art: `<defs><linearGradient id="art-ribbon-beat-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151a33"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<linearGradient id="art-ribbon-beat-rib" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8B5CF6"/><stop offset="0.5" stop-color="#35D9F2"/><stop offset="1" stop-color="#F472B6"/></linearGradient>
<radialGradient id="art-ribbon-beat-orb"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.9"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-ribbon-beat-bead"><stop offset="0" stop-color="#FFD166" stop-opacity="0.85"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-ribbon-beat-bg)"/>
<g stroke="#4D8DFF" stroke-opacity="0.12"><path d="M0 30h400M0 70h400M0 110h400M0 150h400M0 190h400"/></g>
<path d="M-10 150 C40 150 60 60 120 70 S190 190 250 150 S320 40 410 60" fill="none" stroke="url(#art-ribbon-beat-rib)" stroke-opacity="0.18" stroke-width="64" stroke-linecap="round"/>
<path d="M-10 150 C40 150 60 60 120 70 S190 190 250 150 S320 40 410 60" fill="none" stroke="url(#art-ribbon-beat-rib)" stroke-opacity="0.35" stroke-width="40" stroke-linecap="round"/>
<path d="M-10 150 C40 150 60 60 120 70 S190 190 250 150 S320 40 410 60" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="2.5" stroke-dasharray="10 12"/>
<path d="M0 157h400" stroke="#E6EAFF" stroke-opacity="0.55" stroke-width="2"/>
<circle cx="120" cy="70" r="22" fill="url(#art-ribbon-beat-bead)"/><circle cx="120" cy="70" r="9" fill="#080A12" stroke="#FFD166" stroke-width="3"/><circle cx="120" cy="70" r="4" fill="#FFD166"/>
<path d="M315 66L340 56" stroke="#F472B6" stroke-width="4" stroke-opacity="0.7"/>
<circle cx="315" cy="66" r="9" fill="#080A12" stroke="#F472B6" stroke-width="3"/><circle cx="315" cy="66" r="4" fill="#F472B6"/>
<circle cx="340" cy="56" r="9" fill="#080A12" stroke="#F472B6" stroke-width="3"/><circle cx="340" cy="56" r="4" fill="#F472B6"/>
<circle cx="214" cy="157" r="34" fill="url(#art-ribbon-beat-orb)"/>
<circle cx="214" cy="157" r="12" fill="none" stroke="#35D9F2" stroke-width="3.5"/><circle cx="214" cy="157" r="6" fill="#ffffff"/>
<circle cx="214" cy="157" r="24" fill="none" stroke="#FFD166" stroke-opacity="0.6" stroke-width="2"/>
<rect x="18" y="16" width="150" height="10" rx="5" fill="#111522" stroke="#8B5CF6" stroke-opacity="0.6"/>
<rect x="18" y="16" width="112" height="10" rx="5" fill="url(#art-ribbon-beat-rib)"/>
<text x="186" y="27" font-family="system-ui, sans-serif" font-weight="900" font-size="17" fill="#FFD166">x3</text>`
};
