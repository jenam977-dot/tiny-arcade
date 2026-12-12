'use strict';
// Page data for Sky Vault. See tools/new-games.js for the fields.
module.exports = {
    slug: 'sky-vault', title: 'Sky Vault', tag: 'Sports', tagClass: '', category: 'sports', cats: ['sports', 'arcade'], v: '20261212-b5',
    desc: 'Neon pole vault: tap a steady run-up, plant on the mark, ride the bending pole and let go at the top to fly over a rising bar.',
    meta: 'Sky Vault: a neon pole vault game. Tap in a steady rhythm to build speed, plant the pole on the take-off mark, hold through the bend and let go at the top to clear a bar that keeps rising. Free in your browser.',
    intro: 'Tap in a <strong>steady rhythm</strong> to sprint down the runway. <strong>Press on the green mark</strong> to plant the pole and keep holding while it bends, then <strong>let go as the ring closes</strong> to push off over the bar. Every clear raises the bar; three misses at one height ends the run.',
    hint: 'Phone or mouse: tap to run, press on the mark and hold, let go at the top. Keys: Space (or ↑) the same way.',
    modes: true,
    stats: [{ id: 'bar', label: 'Bar', init: '2.50 m' }, { id: 'tries', label: 'Tries', init: '· · ·' }],
    howIntro: 'Each vault is one short, three-part move: the run-up, the plant and the push-off. Your score is the highest bar you clear, in centimetres.',
    how: [
      '<strong>Run-up:</strong> each tap is a stride. Even taps fill the speed meter and get the crowd clapping along. Mashing or uneven taps cost speed, so find a beat you can hold.',
      '<strong>Plant:</strong> near the box the action slows down and a green take-off mark lights up. Press right on it. Too early or too late and the pole soaks up some of your speed.',
      '<strong>Hold:</strong> keep pressing while the pole bends so your body rocks back and swings up. Let go during the bend and the swing loses power.',
      '<strong>Push off:</strong> a gold ring closes on your hands as the pole straightens. Let go the moment it closes to ride the pole\'s recoil over the bar.',
      '<strong>Heights:</strong> clear a height and the bar goes up. Three misses at the same height ends the run. After a miss the game tells you what cost the most height.',
      '<strong>Wind:</strong> a tailwind (green) adds a little run-up speed, a headwind (pink) takes some away.',
      '<strong>Always fair:</strong> before each new height the pole is rated so that a vault with good, not perfect, timing still clears it, even in the strongest headwind allowed.',
      '<strong>Controls:</strong> tap or click anywhere, or use <kbd>Space</kbd> or <kbd>↑</kbd>: tap to run, press and hold to plant, release to push off.',
      '<strong>Today\'s run</strong> gives everyone the same 16 heights and winds for the day. Clear them all for a perfect day.'
    ],
    art: `<defs><linearGradient id="art-sky-vault-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060E"/><stop offset="0.7" stop-color="#141a3c"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-sky-vault-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.55"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-sky-vault-lamp"><stop offset="0" stop-color="#FFD166" stop-opacity="0.4"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-sky-vault-zone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F472B6"/><stop offset="0.5" stop-color="#A3E635"/><stop offset="1" stop-color="#F472B6"/></linearGradient>
<linearGradient id="art-sky-vault-trail" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#35D9F2" stop-opacity="0"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0.7"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-sky-vault-sky)"/>
<g fill="#c9d6ff" fill-opacity="0.6"><circle cx="120" cy="20" r="1"/><circle cx="170" cy="44" r="1.2"/><circle cx="200" cy="14" r="0.9"/><circle cx="310" cy="70" r="1"/><circle cx="380" cy="96" r="1.1"/><circle cx="140" cy="90" r="0.9"/><circle cx="360" cy="56" r="0.8"/></g>
<circle cx="350" cy="30" r="70" fill="url(#art-sky-vault-lamp)"/>
<path d="M350 36 V122" stroke="#4D8DFF" stroke-opacity="0.3" stroke-width="2"/>
<rect x="330" y="24" width="40" height="12" fill="#1b2148"/>
<g fill="#FFF4D6"><rect x="333" y="26" width="6" height="8"/><rect x="342" y="26" width="6" height="8"/><rect x="351" y="26" width="6" height="8"/><rect x="360" y="26" width="6" height="8"/></g>
<path d="M0 132 L400 120 L400 172 L0 172z" fill="#0d1129"/><path d="M0 132 L400 120" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="2"/>
<g fill-opacity="0.55"><circle cx="14" cy="143" r="3" fill="#8B5CF6"/><circle cx="30" cy="142" r="3" fill="#35D9F2"/><circle cx="46" cy="142" r="3" fill="#F472B6"/><circle cx="62" cy="141" r="3" fill="#A3E635"/><circle cx="78" cy="141" r="3" fill="#FFD166"/><circle cx="94" cy="140" r="3" fill="#4D8DFF"/><circle cx="110" cy="140" r="3" fill="#F472B6"/><circle cx="126" cy="139" r="3" fill="#35D9F2"/><circle cx="142" cy="139" r="3" fill="#8B5CF6"/><circle cx="158" cy="138" r="3" fill="#A3E635"/><circle cx="174" cy="138" r="3" fill="#FFD166"/><circle cx="292" cy="134" r="3" fill="#35D9F2"/><circle cx="308" cy="133" r="3" fill="#F472B6"/><circle cx="324" cy="133" r="3" fill="#8B5CF6"/><circle cx="340" cy="132" r="3" fill="#A3E635"/><circle cx="356" cy="132" r="3" fill="#4D8DFF"/><circle cx="372" cy="131" r="3" fill="#FFD166"/><circle cx="388" cy="131" r="3" fill="#F472B6"/>
<circle cx="22" cy="158" r="3" fill="#FFD166"/><circle cx="38" cy="158" r="3" fill="#4D8DFF"/><circle cx="54" cy="157" r="3" fill="#8B5CF6"/><circle cx="70" cy="157" r="3" fill="#35D9F2"/><circle cx="86" cy="156" r="3" fill="#F472B6"/><circle cx="102" cy="156" r="3" fill="#A3E635"/><circle cx="118" cy="155" r="3" fill="#FFD166"/><circle cx="134" cy="155" r="3" fill="#4D8DFF"/><circle cx="300" cy="150" r="3" fill="#8B5CF6"/><circle cx="316" cy="149" r="3" fill="#A3E635"/><circle cx="332" cy="149" r="3" fill="#35D9F2"/><circle cx="348" cy="148" r="3" fill="#FFD166"/><circle cx="364" cy="148" r="3" fill="#F472B6"/><circle cx="380" cy="147" r="3" fill="#4D8DFF"/></g>
<rect x="0" y="196" width="400" height="29" fill="#0a0d1d"/><path d="M0 196 H232" stroke="#8B5CF6" stroke-width="2.5"/>
<rect x="120" y="197" width="80" height="5" fill="url(#art-sky-vault-zone)" fill-opacity="0.85"/><path d="M160 204 V186" stroke="#A3E635" stroke-width="2.5"/>
<path d="M216 196 l14 7 2 -7z" fill="#2a2050" stroke="#FFD166" stroke-width="1.5"/>
<rect x="238" y="168" width="150" height="28" rx="5" fill="#3a1f5e" stroke="#F472B6" stroke-width="2"/>
<path d="M230 196 L168 92" stroke="#FFD166" stroke-opacity="0.25" stroke-width="8" stroke-linecap="round"/>
<path d="M230 196 L168 92" stroke="#FFD166" stroke-opacity="0.8" stroke-width="3" stroke-linecap="round"/>
<path d="M266 196 V86" stroke="#8B5CF6" stroke-opacity="0.5" stroke-width="3"/>
<path d="M120 150 Q170 40 236 44" fill="none" stroke="url(#art-sky-vault-trail)" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
<circle cx="250" cy="56" r="44" fill="url(#art-sky-vault-glow)"/>
<path d="M266 82 L252 92" stroke="#35D9F2" stroke-width="5" stroke-linecap="round"/><path d="M266 82 L252 92" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
<path d="M222 66 L236 52 L252 44 L270 50 L284 62" fill="none" stroke="#35D9F2" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M270 50 L282 38 L290 30" fill="none" stroke="#bff7ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="291" cy="68" r="7" fill="#e9feff"/>
<path d="M254 200 V90" stroke="#8B5CF6" stroke-width="4"/>
<g><rect x="300" y="78" width="7" height="3" fill="#F472B6" transform="rotate(30 303 79)"/><rect x="322" y="60" width="7" height="3" fill="#A3E635" transform="rotate(-20 325 61)"/><rect x="214" y="40" width="7" height="3" fill="#FFD166" transform="rotate(50 217 41)"/><rect x="312" y="100" width="7" height="3" fill="#4D8DFF"/><rect x="232" y="26" width="7" height="3" fill="#35D9F2" transform="rotate(-40 235 27)"/></g>
<text x="20" y="42" font-family="system-ui, sans-serif" font-weight="900" font-size="26" fill="#F4F7FF">6.10 m</text>
<text x="21" y="60" font-family="system-ui, sans-serif" font-weight="800" font-size="11" fill="#A3E635" letter-spacing="2">CLEARED</text>`
  };
