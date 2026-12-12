'use strict';
// Page data for Tube Run. See tools/new-games.js for the fields.
module.exports = {
    slug: 'tube-run', title: 'Tube Run', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261212-b4',
    desc: 'Ride the inside of a spinning neon tube, swing round it to dodge blocks and holes, and chase light rings as the speed climbs.',
    meta: 'Tube Run: a fast neon tunnel runner. Spin around the inside of a glowing tube to dodge barriers and holes, fly through light rings for chain points, and see how far you get as the tunnel twists, squeezes and speeds up. Free in your browser.',
    intro: 'You ride the floor of a glowing tube that rushes toward you. Steer left or right to <strong>spin around the tube</strong>, slip through the open lanes in each barrier ring and stay off the dark holes. Fly through gold light rings for a chain bonus.',
    hint: 'Phone: hold the left or right half of the screen, or drag. Mouse: hold a side or drag. Keys: arrows or A and D.',
    modes: true,
    stats: [{ id: 'meters', label: 'Metres', init: 0 }, { id: 'sect', label: 'Section', init: 1 }],
    howIntro: 'The tube spins around you as you steer. Every barrier ring has at least one open lane, and the game checks before it places a ring that you can turn into that lane in time, from wherever you could be.',
    how: [
      '<strong>Phone:</strong> hold the left half of the screen to spin left, the right half to spin right. Or drag sideways and the ship follows your finger.',
      '<strong>Mouse:</strong> hold the button on either half, or drag sideways.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd>.',
      '<strong>Pink blocks</strong> end the run if you hit them. <strong>Dark holes</strong> with pink rims drop you out of the tube, so stay off them until they pass.',
      '<strong>Light rings:</strong> fly through the gold rings. Every 5 in a row raises your chain multiplier, up to x5. Missing one resets the chain.',
      '<strong>Close calls:</strong> skim past a block by a hair for bonus points.',
      '<strong>Score:</strong> one point per metre, plus rings, close calls and a bonus for every new section.',
      '<strong>Sections:</strong> Drift, Split, Holes, Twist (a spiral that bends the tunnel), Squeeze (one narrow lane) and Pulse (rings on the beat). The speed and your turning speed keep rising.',
      '<strong>Today\'s run</strong> is the same tunnel for everyone today.'
    ],
    art: `<defs><radialGradient id="art-tube-run-bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#05060c"/><stop offset="0.4" stop-color="#111522"/><stop offset="1" stop-color="#1a1240"/></radialGradient>
<radialGradient id="art-tube-run-end"><stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="0.3" stop-color="#35D9F2" stop-opacity="0.6"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-tube-run-gold"><stop offset="0" stop-color="#FFD166" stop-opacity="0.7"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-tube-run-ship"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.75"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="#080A12"/>
<path d="M263 431L223 215L215 172L212 150L211 138L211 127L211 119L212 111L214 105L217 100L222 95L218 95L212 100L207 105L203 111L199 119L196 127L192 138L189 150L184 171L174 215L128 429Z" fill="#0d0f1e"/>
<path d="M128 429L174 215L184 171L189 150L192 138L196 127L199 119L203 111L207 105L212 100L218 95L214 93L207 98L201 103L195 108L189 114L183 121L175 130L167 141L154 158L129 195L5 375Z" fill="#1b1838"/>
<path d="M5 375L129 195L154 158L167 141L175 130L183 121L189 114L195 108L201 103L207 98L214 93L212 90L203 94L196 98L189 101L181 106L173 111L163 117L151 124L132 136L95 160L-89 279Z" fill="#0d0f1e"/>
<path d="M-89 279L95 160L132 136L151 124L163 117L173 111L181 106L189 101L196 98L203 94L212 90L210 86L201 89L193 91L186 93L177 95L167 97L156 100L143 102L121 106L77 114L-138 153Z" fill="#1b1838"/>
<path d="M-138 153L77 114L121 106L143 102L156 100L167 97L177 95L186 93L193 91L201 89L210 86L210 82L201 83L194 84L186 84L177 84L167 83L156 81L143 79L121 75L77 65L-136 19Z" fill="#0d0f1e"/>
<path d="M-136 19L77 65L121 75L143 79L156 81L167 83L177 84L186 84L194 84L201 83L210 82L212 78L203 78L196 78L190 76L182 73L173 69L163 64L152 57L134 46L97 21L-83 -105Z" fill="#1b1838"/>
<path d="M-83 -105L97 21L134 46L152 57L163 64L173 69L182 73L190 76L196 78L203 78L212 78L215 75L207 75L201 73L196 70L190 65L184 59L177 51L169 41L157 24L132 -13L14 -198Z" fill="#0d0f1e"/>
<path d="M14 -198L132 -13L157 24L169 41L177 51L184 59L190 65L196 70L201 73L207 75L215 75L219 74L212 72L208 70L204 67L200 61L197 54L194 44L191 32L186 12L178 -31L139 -248Z" fill="#1b1838"/>
<path d="M139 -248L178 -31L186 12L191 32L194 44L197 54L200 61L204 67L208 70L212 72L219 74L223 74L218 73L215 70L213 67L212 61L212 54L213 45L214 33L218 12L227 -31L274 -246Z" fill="#0d0f1e"/>
<path d="M274 -246L227 -31L218 12L214 33L213 45L212 54L212 61L213 67L215 70L218 73L223 74L227 76L223 75L221 73L221 70L222 66L225 60L230 52L236 42L247 25L271 -11L397 -192Z" fill="#1b1838"/>
<path d="M397 -192L271 -11L247 25L236 42L230 52L225 60L222 66L221 70L221 73L223 75L227 76L230 79L227 79L226 78L227 77L230 74L235 70L243 65L252 59L269 48L306 24L491 -95Z" fill="#0d0f1e"/>
<path d="M491 -95L306 24L269 48L252 59L243 65L235 70L230 74L227 77L226 78L227 79L230 79L231 82L229 84L229 85L230 85L235 85L241 84L249 83L261 81L281 77L323 70L541 30Z" fill="#1b1838"/>
<path d="M541 30L323 70L281 77L261 81L249 83L241 84L235 85L230 85L229 85L229 84L231 82L231 87L229 89L229 92L230 94L234 96L240 98L249 101L260 104L280 109L323 118L538 164Z" fill="#0d0f1e"/>
<path d="M538 164L323 118L280 109L260 104L249 101L240 98L234 96L230 94L229 92L229 89L231 87L229 90L226 95L226 98L227 102L230 107L235 112L242 118L251 126L267 138L303 163L485 288Z" fill="#1b1838"/>
<path d="M485 288L303 163L267 138L251 126L242 118L235 112L230 107L227 102L226 98L226 95L229 90L226 93L222 98L221 103L220 108L222 115L224 122L228 131L234 142L245 160L268 197L388 382Z" fill="#0d0f1e"/>
<path d="M388 382L268 197L245 160L234 142L228 131L224 122L222 115L220 108L221 103L222 98L226 93L222 95L217 100L214 105L212 111L211 119L211 127L211 138L212 150L215 172L223 215L263 431Z" fill="#1b1838"/>
<circle cx="221" cy="84" r="34" fill="url(#art-tube-run-end)"/>
<path d="M263 431L223 215L215 172L212 150L211 138L211 127L211 119L212 111L214 105L217 100L222 95M128 429L174 215L184 171L189 150L192 138L196 127L199 119L203 111L207 105L212 100L218 95M5 375L129 195L154 158L167 141L175 130L183 121L189 114L195 108L201 103L207 98L214 93M-89 279L95 160L132 136L151 124L163 117L173 111L181 106L189 101L196 98L203 94L212 90M-138 153L77 114L121 106L143 102L156 100L167 97L177 95L186 93L193 91L201 89L210 86M-136 19L77 65L121 75L143 79L156 81L167 83L177 84L186 84L194 84L201 83L210 82M-83 -105L97 21L134 46L152 57L163 64L173 69L182 73L190 76L196 78L203 78L212 78M14 -198L132 -13L157 24L169 41L177 51L184 59L190 65L196 70L201 73L207 75L215 75M139 -248L178 -31L186 12L191 32L194 44L197 54L200 61L204 67L208 70L212 72L219 74M274 -246L227 -31L218 12L214 33L213 45L212 54L212 61L213 67L215 70L218 73L223 74M397 -192L271 -11L247 25L236 42L230 52L225 60L222 66L221 70L221 73L223 75L227 76M491 -95L306 24L269 48L252 59L243 65L235 70L230 74L227 77L226 78L227 79L230 79M541 30L323 70L281 77L261 81L249 83L241 84L235 85L230 85L229 85L229 84L231 82M538 164L323 118L280 109L260 104L249 101L240 98L234 96L230 94L229 92L229 89L231 87M485 288L303 163L267 138L251 126L242 118L235 112L230 107L227 102L226 98L226 95L229 90M388 382L268 197L245 160L234 142L228 131L224 122L222 115L220 108L221 103L222 98L226 93" stroke="#8B5CF6" stroke-opacity="0.45" stroke-width="1.2" fill="none"/>
<path d="M223 215L174 215L129 195L95 160L77 114L77 65L97 21L132 -13L178 -31L227 -31L271 -11L306 24L323 70L323 118L303 163L268 197Z" stroke="#c4b5fd" stroke-opacity="1" stroke-width="2" fill="none"/>
<path d="M215 172L184 171L154 158L132 136L121 106L121 75L134 46L157 24L186 12L218 12L247 25L269 48L281 77L280 109L267 138L245 160Z" stroke="#c4b5fd" stroke-opacity="1" stroke-width="2" fill="none"/>
<path d="M212 150L189 150L167 141L151 124L143 102L143 79L152 57L169 41L191 32L214 33L236 42L252 59L261 81L260 104L251 126L234 142Z" stroke="#c4b5fd" stroke-opacity="1" stroke-width="2" fill="none"/>
<path d="M211 138L192 138L175 130L163 117L156 100L156 81L163 64L177 51L194 44L213 45L230 52L243 65L249 83L249 101L242 118L228 131Z" stroke="#c4b5fd" stroke-opacity="1" stroke-width="2" fill="none"/>
<path d="M211 127L196 127L183 121L173 111L167 97L167 83L173 69L184 59L197 54L212 54L225 60L235 70L241 84L240 98L235 112L224 122Z" stroke="#c4b5fd" stroke-opacity="1" stroke-width="1" fill="none"/>
<path d="M211 119L199 119L189 114L181 106L177 95L177 84L182 73L190 65L200 61L212 61L222 66L230 74L235 85L234 96L230 107L222 115Z" stroke="#c4b5fd" stroke-opacity="1" stroke-width="1" fill="none"/>
<path d="M212 111L203 111L195 108L189 101L186 93L186 84L190 76L196 70L204 67L213 67L221 70L227 77L230 85L230 94L227 102L220 108Z" stroke="#c4b5fd" stroke-opacity="0" stroke-width="1" fill="none"/>
<path d="M214 105L207 105L201 103L196 98L193 91L194 84L196 78L201 73L208 70L215 70L221 73L226 78L229 85L229 92L226 98L221 103Z" stroke="#c4b5fd" stroke-opacity="0" stroke-width="1" fill="none"/>
<path d="M217 100L212 100L207 98L203 94L201 89L201 83L203 78L207 75L212 72L218 73L223 75L227 79L229 84L229 89L226 95L222 98Z" stroke="#c4b5fd" stroke-opacity="0" stroke-width="1" fill="none"/>
<path d="M179,72L188,63L192,67L184,74Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M188,63L199,59L202,63L192,67Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M199,59L212,59L212,63L202,63Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M212,59L223,64L222,67L212,63Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M223,64L232,73L229,75L222,67Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M232,73L237,84L233,85L229,75Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M237,84L236,97L233,95L233,85Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M236,97L231,108L229,105L233,95Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M231,108L222,117L221,112L229,105Z" fill="#010104" stroke="#F472B6" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M184,117L176,108L178,107L186,115Z" fill="#7a2a63"/><path d="M170,137L155,121L176,108L184,117Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M176,108L171,97L174,96L178,107Z" fill="#7a2a63"/><path d="M155,121L148,101L171,97L176,108Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M171,97L172,85L174,85L174,96Z" fill="#7a2a63"/><path d="M148,101L148,80L172,85L171,97Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M172,85L176,74L179,75L174,85Z" fill="#7a2a63"/><path d="M148,80L156,60L176,74L172,85Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M176,74L185,65L187,67L179,75Z" fill="#7a2a63"/><path d="M156,60L172,45L185,65L176,74Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M185,65L196,61L197,63L187,67Z" fill="#7a2a63"/><path d="M172,45L192,37L196,61L185,65Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M196,61L208,61L208,63L197,63Z" fill="#7a2a63"/><path d="M192,37L214,37L208,61L196,61Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M208,61L219,66L218,68L208,63Z" fill="#7a2a63"/><path d="M214,37L233,46L219,66L208,61Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M219,66L228,75L226,76L218,68Z" fill="#7a2a63"/><path d="M233,46L248,61L228,75L219,66Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M228,75L232,86L230,86L226,76Z" fill="#7a2a63"/><path d="M248,61L256,81L232,86L228,75Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M232,86L232,98L230,97L230,86Z" fill="#7a2a63"/><path d="M256,81L256,103L232,98L232,86Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M232,98L227,109L226,107L230,97Z" fill="#7a2a63"/><path d="M256,103L247,123L227,109L232,98Z" fill="#b63f8a" stroke="#ffe6f4" stroke-width="1.2" stroke-linejoin="round"/>
<circle cx="206" cy="119" r="8" fill="url(#art-tube-run-gold)"/><ellipse cx="206" cy="119" rx="4" ry="5" fill="none" stroke="#FFD166" stroke-width="2.2"/>
<circle cx="205" cy="141" r="13" fill="url(#art-tube-run-gold)"/><ellipse cx="205" cy="141" rx="6" ry="8" fill="none" stroke="#FFD166" stroke-width="2.2"/>
<path d="M40 40l-18 -14M352 46l20 -16M30 178l-22 12M372 172l22 12" stroke="#EAF6FF" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/>
<ellipse cx="200" cy="202" rx="44" ry="14" fill="url(#art-tube-run-ship)"/>
<path d="M193 201L200 218L207 201Z" fill="#35D9F2" fill-opacity="0.7"/>
<path d="M200 176L224 202L209 199L200 204L191 199L176 202Z" fill="#0d2b3a" stroke="#35D9F2" stroke-width="2.6" stroke-linejoin="round"/>
<path d="M200 183L205 197L200 199L195 197Z" fill="#EAF6FF"/>`
  };
