'use strict';
// Page data for Pond Cast. See tools/new-games.js for the fields.
module.exports = {
    slug: 'pond-cast', title: 'Pond Cast', tag: 'Casual', tagClass: '', category: 'casual', cats: ['casual', 'sports'], v: '20261212-b5',
    desc: 'Calm neon night fishing: cast to the glowing fish, tap when the bobber dips, and reel without letting the line snap.',
    meta: 'Pond Cast: a calm neon night fishing game. Swing and cast to schools of glowing fish, hook them when the bobber dips, reel while keeping the tension out of the red, and fill a catch log of rare fish. Free in your browser.',
    intro: '<strong>Hold</strong> to swing the rod back and let go to cast: the ring shows where the lure lands. When the bobber <strong>dips</strong>, tap to hook the fish. Then hold to reel, and let go whenever the tension bar turns red, or the line snaps.',
    hint: 'Phone or mouse: hold and slide to aim, let go to cast, tap to hook, hold to reel. Keys: arrows or A D to aim, hold Space.',
    modes: true,
    stats: [{ id: 'fish', label: 'Fish', init: 0 }, { id: 'left', label: 'Left', init: '3 lines' }],
    howIntro: 'You sit on a little dock over a pond at night. Glowing fish swim below, and each kind keeps to its own part of the water.',
    how: [
      '<strong>Cast:</strong> press and hold. The rod swings back and the landing ring moves out and back again while you hold, so let go when it sits where you want. Slide left or right while holding to aim.',
      '<strong>Where to cast:</strong> land near fish, not right on top of them, or the splash scares them off. Landing on a lily pad snags the lure: hold to tug it free.',
      '<strong>Bites:</strong> a fish that notices the lure swims up and nibbles, and the bobber twitches. Wait. When the bobber <strong>dips</strong> with a soft plop, tap at once to hook it. Tap too soon and it swims away. Tap right at the dip for a perfect hook bonus.',
      '<strong>No bites?</strong> Tap to twitch the lure and draw fish from farther away, or hold to reel it in (fish may chase it) and cast again.',
      '<strong>Reel:</strong> hold to reel in. The tension bar at the top must stay out of the red. When a fish makes a run (a "!" and a low thump warn you first), let go until it calms down. Stay in the red too long and the line snaps. Leave it slack too long and the fish throws the hook.',
      '<strong>Fish:</strong> glow minnows and ember perch swim in schools, reed carp and lotus koi stay near the lily pads, and deep pike and abyss whiskers keep to the deep water. Rare moon koi and ghost eels appear later in the night and are worth the most.',
      '<strong>Score:</strong> bigger and rarer fish are worth more. Land the next fish within the combo time for a bonus up to x3, and win extra for a perfect hook or a fight that never touched the red.',
      '<strong>Catch log:</strong> every kind you land goes into your catch log at the top, kept between runs. Can you fill all nine?',
      '<strong>Endless:</strong> fish through the night. Every hour the fish run more often and harder, and your line can snap three times.',
      '<strong>Today\'s run</strong> is one 90-second pond with the same layout and fish for everyone today. A snapped line costs a few seconds instead of the run.',
      '<strong>Fair fights:</strong> every kind of fish at every hour is tested in a simulation: a player who lets go when the warning shows can always land it.'
    ],
    art: `<defs><linearGradient id="art-pond-cast-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1030"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-pond-cast-moon" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFF1B8" stop-opacity="0.55"/><stop offset="1" stop-color="#FFF1B8" stop-opacity="0"/></radialGradient>
<radialGradient id="art-pond-cast-deep" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#03040e" stop-opacity="0.95"/><stop offset="0.75" stop-color="#0a0c28" stop-opacity="0.7"/><stop offset="1" stop-color="#0a1030" stop-opacity="0"/></radialGradient>
<radialGradient id="art-pond-cast-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.9"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-pond-cast-blue" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#4D8DFF" stop-opacity="0.45"/><stop offset="1" stop-color="#4D8DFF" stop-opacity="0"/></radialGradient>
<radialGradient id="art-pond-cast-pink" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-pond-cast-water)"/>
<path d="M0 0H400V26C360 32 330 22 290 28S220 20 180 27 110 22 70 28 20 24 0 27Z" fill="#05060d"/>
<path d="M0 27C20 24 50 29 70 28S140 21 180 27 250 22 290 28 360 32 400 26" fill="none" stroke="#8B5CF6" stroke-opacity="0.6" stroke-width="1.5"/>
<g stroke="#A3E635" stroke-opacity="0.4" stroke-width="1.2" fill="none"><path d="M20 27q2 -8 -2 -15M38 28q2 -9 4 -16M122 25q2 -8 -1 -14M240 25q2 -9 4 -15M330 28q2 -8 -3 -13M372 27q2 -9 2 -16"/></g>
<ellipse cx="250" cy="86" rx="92" ry="44" fill="url(#art-pond-cast-deep)"/>
<ellipse cx="250" cy="86" rx="78" ry="36" fill="none" stroke="#4D8DFF" stroke-opacity="0.25" stroke-dasharray="5 7"/>
<circle cx="335" cy="58" r="40" fill="url(#art-pond-cast-moon)"/>
<g fill="#FFF1B8"><rect x="318" y="50" width="34" height="2" opacity="0.25"/><rect x="312" y="57" width="46" height="2" opacity="0.3"/><rect x="322" y="64" width="28" height="2" opacity="0.2"/></g>
<g stroke="#35D9F2" stroke-opacity="0.08" fill="none"><path d="M0 120q50 -6 100 0t100 0 100 0 100 0M0 160q50 -6 100 0t100 0 100 0 100 0"/></g>
<g fill="#08121a" stroke="#35D9F2" stroke-width="1.5"><path d="M108 120q6 -6 14 0q-8 6 -14 0z" fill-opacity="0.6"/><path d="M108 120l-7 -5v10z"/><path d="M126 108q6 -6 14 0q-8 6 -14 0z"/><path d="M126 108l-7 -5v10z"/><path d="M88 106q6 -6 14 0q-8 6 -14 0z"/><path d="M88 106l-7 -5v10z"/><path d="M116 134q6 -6 14 0q-8 6 -14 0z"/><path d="M116 134l-7 -5v10z"/></g>
<g fill="#0b0a1c" stroke="#4D8DFF" stroke-width="2"><path d="M222 90q22 -10 42 0q-20 10 -42 0z"/><path d="M222 90l-10 -7v14z"/></g>
<circle cx="242" cy="90" r="34" fill="url(#art-pond-cast-blue)"/>
<g fill="#0f2a14" stroke="#A3E635" stroke-width="1.5"><path d="M38 170l14 -4a15 15 0 1 1 -2 -6z"/><path d="M66 190l11 -3a11 11 0 1 1 -2 -5z"/><path d="M32 200l9 -3a9 9 0 1 1 -1 -4z"/><path d="M342 150l12 -4a13 13 0 1 1 -2 -6z"/></g>
<circle cx="40" cy="166" r="14" fill="url(#art-pond-cast-pink)"/>
<g fill="#F472B6"><ellipse cx="40" cy="162" rx="2" ry="4"/><ellipse cx="44" cy="166" rx="4" ry="2"/><ellipse cx="36" cy="166" rx="4" ry="2"/><ellipse cx="40" cy="170" rx="2" ry="4"/></g><circle cx="40" cy="166" r="1.6" fill="#FFD166"/>
<g fill="#0b0a1c" stroke="#F472B6" stroke-width="1.8"><path d="M70 150q14 -8 28 0q-14 8 -28 0z"/><path d="M70 150l-8 -6v12z"/></g>
<g fill="#0b0a1c" stroke="#FFF1B8" stroke-width="1.8"><path d="M310 176q14 -8 28 0q-14 8 -28 0z"/><path d="M310 176l-8 -6v12z"/></g>
<circle cx="324" cy="176" r="30" fill="url(#art-pond-cast-moon)"/>
<path d="M200 205Q190 120 168 128" fill="none" stroke="#35D9F2" stroke-width="1.2" stroke-opacity="0.8"/>
<ellipse cx="168" cy="128" rx="18" ry="9" fill="none" stroke="#FFD166" stroke-opacity="0.6"/>
<ellipse cx="168" cy="128" rx="30" ry="15" fill="none" stroke="#FFD166" stroke-opacity="0.25"/>
<circle cx="168" cy="128" r="14" fill="url(#art-pond-cast-glow)"/>
<path d="M163 128a5 5 0 0 1 10 0z" fill="#F472B6"/><path d="M163 128a5 5 0 0 0 10 0z" fill="#fff"/>
<g fill="#FFD166"><path d="M161 120l3 -6 1 6z"/><path d="M175 121l4 -5 -1 6z"/></g>
<path d="M0 214q80 -14 160 -6h80q80 -8 160 6v11H0z" fill="#06070f" stroke="#8B5CF6" stroke-opacity="0.5" stroke-width="1.5"/>
<rect x="176" y="200" width="48" height="25" fill="#17142e" stroke="#8B5CF6" stroke-width="1.5"/>
<path d="M176 208h48M176 216h48" stroke="#8B5CF6" stroke-opacity="0.5"/>
<path d="M203 212L200 192" stroke="#FFD166" stroke-width="2.5" stroke-linecap="round"/>
<ellipse cx="200" cy="216" rx="11" ry="7" fill="#231d4a" stroke="#8B5CF6" stroke-width="1.5"/>
<circle cx="216" cy="206" r="14" fill="url(#art-pond-cast-glow)" opacity="0.7"/><circle cx="216" cy="206" r="2.5" fill="#FFD166"/>
<g fill="#FFD166"><circle cx="90" cy="60" r="1.6"/><circle cx="150" cy="44" r="1.3"/><circle cx="290" cy="140" r="1.5"/><circle cx="372" cy="110" r="1.3"/><circle cx="60" cy="96" r="1.2"/></g>`
  };
