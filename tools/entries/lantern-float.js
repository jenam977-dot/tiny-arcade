'use strict';
// Page data for Lantern Float. See tools/new-games.js for the fields.
module.exports = {
    slug: 'lantern-float', title: 'Lantern Float', tag: 'Casual', tagClass: '', category: 'casual', cats: ['casual', 'arcade'], v: '20261212-b6',
    desc: 'Paper lanterns rise from a night river: tap the air beside them to blow them past branches, wires and bats, and through gold star rings.',
    meta: 'Lantern Float: a calm night sky game. Paper lanterns rise from a river; tap the air near them to send soft gusts that steer them past tree branches, wires and bats and through glowing star rings. Free in your browser.',
    intro: 'Paper lanterns rise from the river. <strong>Tap the air beside a lantern</strong> and a soft gust pushes it <strong>away</strong> from your tap. Guide them through the gaps and through gold star rings. A lantern that touches a branch, wire or bat burns out.',
    hint: 'Phone or mouse: tap or click near a lantern. Keys: arrows or WASD blow the marked lantern, Q and E pick another.',
    modes: true,
    stats: [{ id: 'saved', label: 'Saved', init: 0 }, { id: 'left', label: 'Left', init: '3 lives' }],
    howIntro: 'It is a quiet night by the river, and paper sky lanterns drift up one after another. You are the wind.',
    how: [
      '<strong>Gusts:</strong> tap or click anywhere in the sky. Every lantern near the tap is pushed away from it, harder the closer it is. Tap below a lantern to speed it up, above it to hold it back, beside it to move it sideways. Tap right on a lantern to give it a lift.',
      '<strong>Hazards:</strong> tree branches reach in from the sides, wires hang between poles, and from the second minute bats fly across. A lantern that touches any of them burns out. A pink flicker warns you when one is close.',
      '<strong>Stars:</strong> fly a lantern through a gold ring to give it a star. A lantern scores 1 plus every star it carries when it floats off the top of the sky, so a lantern full of stars is worth protecting.',
      '<strong>Many lanterns:</strong> more lanterns rise at once as the night goes on, and one gust moves every lantern near it, so place your taps with care.',
      '<strong>Endless night:</strong> burn out 3 lanterns and the night ends. Save lanterns in a row for a glow streak: x2 after 8 and x3 after 16.',
      '<strong>Today\'s run</strong> is one 2-minute night with the same sky for everyone today. Burned lanterns do not end it; at dawn every lantern still flying floats free. Your score is stars plus lanterns saved.',
      '<strong>Keyboard:</strong> a cyan frame marks one lantern. Arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> blow it that way, <kbd>Space</kbd> lifts it, and <kbd>Q</kbd> or <kbd>E</kbd> pick another one.',
      '<strong>Fair skies:</strong> every row of hazards leaves a gap much wider than a lantern, with a clear lane of open air above and below it. A test planner using the game\'s own physics steers lanterns through thousands of generated skies to check it.'
    ],
    art: `<defs><linearGradient id="art-lantern-float-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080A12"/><stop offset="0.6" stop-color="#141738"/><stop offset="1" stop-color="#1d1846"/></linearGradient>
<radialGradient id="art-lantern-float-glow"><stop offset="0" stop-color="#FFD166" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<linearGradient id="art-lantern-float-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F472B6"/><stop offset="0.45" stop-color="#FFD166"/><stop offset="1" stop-color="#fff2c4"/></linearGradient>
<linearGradient id="art-lantern-float-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101a3e"/><stop offset="1" stop-color="#080A12"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-lantern-float-sky)"/>
<g fill="#dfe6ff"><circle cx="30" cy="22" r="1"/><circle cx="96" cy="48" r="1.2"/><circle cx="160" cy="16" r="0.9"/><circle cx="214" cy="40" r="1.1"/><circle cx="350" cy="30" r="1"/><circle cx="380" cy="80" r="0.9"/><circle cx="60" cy="96" r="0.8"/><circle cx="300" cy="60" r="1.3" fill="#35D9F2"/></g>
<circle cx="330" cy="38" r="15" fill="#efe6cf" fill-opacity="0.25"/><circle cx="337" cy="34" r="13" fill="#0a0c17"/>
<path d="M-6 70 Q50 60 96 74 L120 68" stroke="#8B5CF6" stroke-opacity="0.4" stroke-width="13" stroke-linecap="round" fill="none"/>
<path d="M-6 70 Q50 60 96 74 L120 68" stroke="#0a0c19" stroke-width="8" stroke-linecap="round" fill="none"/>
<path d="M58 66 L74 50" stroke="#0a0c19" stroke-width="5" stroke-linecap="round"/>
<g fill="#10261a" stroke="#A3E635" stroke-opacity="0.6"><ellipse cx="76" cy="48" rx="6" ry="3" transform="rotate(-30 76 48)"/><ellipse cx="122" cy="66" rx="6" ry="3" transform="rotate(20 122 66)"/></g>
<path d="M250 96 Q320 120 406 92" stroke="#35D9F2" stroke-opacity="0.3" stroke-width="7" fill="none"/>
<path d="M250 96 Q320 120 406 92" stroke="#9fe9f7" stroke-width="2" fill="none"/>
<rect x="246" y="92" width="8" height="44" rx="3" fill="#0a0c19" stroke="#35D9F2" stroke-opacity="0.6"/>
<circle cx="250" cy="91" r="5" fill="#F472B6" fill-opacity="0.45"/><circle cx="250" cy="91" r="2.2" fill="#F472B6"/>
<g fill="#F472B6"><circle cx="300" cy="110" r="2.2"/><circle cx="350" cy="109" r="2.2" fill="#35D9F2"/></g>
<g transform="translate(330 150)"><circle r="16" fill="#F472B6" fill-opacity="0.18"/><path d="M-3 -1 Q-10 -10 -18 -4 L-13 1 L-9 3 L-4 4Z M3 -1 Q10 -10 18 -4 L13 1 L9 3 L4 4Z" fill="#161029" stroke="#F472B6" stroke-width="1.3"/><ellipse cx="0" cy="1" rx="5" ry="6" fill="#161029" stroke="#F472B6" stroke-width="1.3"/></g>
<circle cx="186" cy="62" r="22" fill="none" stroke="#FFD166" stroke-width="3" stroke-dasharray="7 5"/>
<path d="M186 54 l2.4 5.2 5.6 .6 -4.2 3.8 1.2 5.6 -5 -2.8 -5 2.8 1.2 -5.6 -4.2 -3.8 5.6 -.6z" fill="#fff1c2"/>
<circle cx="182" cy="112" r="40" fill="url(#art-lantern-float-glow)"/>
<path d="M172 98 Q182 90 192 98 L196 124 Q182 129 168 124Z" fill="url(#art-lantern-float-paper)"/>
<path d="M178 96 L176 125 M186 96 L188 125" stroke="#782846" stroke-opacity="0.4"/>
<ellipse cx="182" cy="131" rx="3" ry="4" fill="#ffffff" fill-opacity="0.85"/>
<g stroke="#bfefff" stroke-opacity="0.75" stroke-width="2" fill="none" stroke-linecap="round"><path d="M132 138 Q148 128 160 124"/><path d="M128 126 Q144 120 156 114"/><path d="M134 150 Q150 140 164 134"/></g>
<circle cx="124" cy="140" r="9" fill="none" stroke="#35D9F2" stroke-width="2" stroke-opacity="0.8"/><circle cx="124" cy="140" r="3.5" fill="#ffffff"/>
<circle cx="92" cy="170" r="26" fill="url(#art-lantern-float-glow)"/>
<path d="M85 160 Q92 155 99 160 L102 178 Q92 181 82 178Z" fill="url(#art-lantern-float-paper)"/>
<circle cx="276" cy="176" r="24" fill="url(#art-lantern-float-glow)"/>
<path d="M270 167 Q276 162 282 167 L285 183 Q276 186 267 183Z" fill="url(#art-lantern-float-paper)"/>
<path d="M0 196 L20 186 L40 190 L62 180 L90 188 L120 182 L150 190 L190 184 L230 190 L270 182 L310 189 L350 181 L400 188 L400 200 L0 200Z" fill="#0c1026"/>
<rect y="198" width="400" height="27" fill="url(#art-lantern-float-river)"/>
<g fill="#FFD166" fill-opacity="0.35"><rect x="86" y="202" width="12" height="3"/><rect x="88" y="209" width="8" height="2"/><rect x="270" y="202" width="12" height="3"/><rect x="272" y="209" width="8" height="2"/></g>
<g stroke="#35D9F2" stroke-opacity="0.2"><path d="M20 206h30M140 212h40M220 206h26M320 214h36"/></g>`
  };
