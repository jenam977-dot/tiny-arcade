'use strict';
// Page data for Bloom Tap. See tools/new-games.js for the fields.
module.exports = {
  slug: 'bloom-tap', title: 'Bloom Tap', tag: 'Casual', tagClass: '', category: 'casual', cats: ['casual', 'rhythm'], v: '20261212-b4',
  desc: 'Buds open in a night garden: tap each flower right at full bloom to grow a glowing vine, catch the bees and leave the weeds alone.',
  meta: 'Bloom Tap: a calm timing game in a glowing night garden. Flower buds open over a few seconds and you tap each one at full bloom for a Perfect and a soft chime. Perfects grow a vine that multiplies your score, bees bring a bonus and weeds must be left alone. Endless nights that grow faster and a daily 90 second garden. Free in your browser.',
  intro: 'Buds sprout and slowly open. Tap each flower at <strong>full bloom</strong>, when the closing ring meets the petals and the centre glows gold. Too early picks a weak bud, too late and it is already wilting. Perfect taps grow the <strong>vine</strong> at the top, your score multiplier. Catch <strong>bees</strong> for a bonus and never tap the spiky green <strong>weeds</strong>. Three wilted flowers end an Endless run.',
  hint: 'Phone or mouse: tap the flowers. Keys: Q W E / A S D / Z X C (or the number pad) for the nine plots, Space to catch a bee.',
  modes: true,
  stats: [{ id: 'vine', label: 'Vine', init: 'x1' }, { id: 'night', label: 'Night', init: 1 }],
  howIntro: 'A quiet garden grows in the dark. Nine plots, one flower at a time in each, and every flower opens at its own pace. Your job is to pick each one at the exact moment it is fully open.',
  how: [
    '<strong>Full bloom:</strong> a dotted ring closes in on each flower as it opens. When it meets the petals it turns solid gold and the centre lights up: tap now for a <strong>Perfect</strong> (100 points) and a chime. A soft high note also rings just as the moment starts.',
    '<strong>Close is Good:</strong> just before or after full bloom counts as Good (40 points). Much earlier picks a weak bud, later picks a wilting flower: only a few points, and the vine shrinks.',
    '<strong>Wilting:</strong> a flower you never tap droops, greys and wilts. In Endless that costs one of your 3 leaves.',
    '<strong>The vine:</strong> every Perfect grows the glowing vine across the top. At 6, 12 and 18 leaves your score is multiplied x2, x3 and x4. Mistakes cut it back. Grow it all the way for a <strong>Full vine</strong> bonus of 1000, and a leaf back in Endless.',
    '<strong>Bees:</strong> tap a passing bee (or press <kbd>Space</kbd>) for a bonus, and its pollen makes the Perfect moment wider for a few seconds.',
    '<strong>Weeds:</strong> spiky green brambles with no petals. Leave them alone and they fade away. Tapping one costs a leaf and cuts the vine.',
    '<strong>Keyboard:</strong> the nine plots match <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> / <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> / <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd>, or the number pad 7 8 9 / 4 5 6 / 1 2 3.',
    '<strong>Endless:</strong> every 25 seconds a new night begins: flowers open faster, more grow at once and weeds appear more often.',
    '<strong>Fair garden:</strong> the planting is decided by the clock alone, and two flowers never reach full bloom closer together than a quick tap can follow, so a steady hand can pick every flower Perfect.',
    '<strong>Today\'s run</strong> is one 90 second garden, the same for everyone today. No leaves to lose, just your best score and a garden rating.'
  ],
  art: `<defs><linearGradient id="art-bloom-tap-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0e1c"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-bloom-tap-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#F472B6" stop-opacity="0.55"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-bloom-tap-moon" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#b4aaff" stop-opacity="0.35"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-bloom-tap-gold" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.7"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-bloom-tap-sky)"/>
<circle cx="352" cy="38" r="46" fill="url(#art-bloom-tap-moon)"/><circle cx="352" cy="38" r="12" fill="#e9e4ff"/><circle cx="358" cy="34" r="11" fill="#0d1020"/>
<g fill="#dfe6ff"><circle cx="40" cy="20" r="1.2"/><circle cx="120" cy="14" r="1"/><circle cx="210" cy="10" r="1.3"/><circle cx="280" cy="22" r="1"/><circle cx="72" cy="46" r="0.9"/><circle cx="300" cy="60" r="1"/></g>
<path d="M0 150 Q60 136 120 148 T240 144 T400 140 V225 H0Z" fill="#0e1226"/>
<path d="M12 70 Q60 54 105 70 T200 70 T300 68" fill="none" stroke="#35D9F2" stroke-width="9" stroke-opacity="0.2" stroke-linecap="round"/>
<path d="M12 70 Q60 54 105 70 T200 70 T300 68" fill="none" stroke="#35D9F2" stroke-width="2.6" stroke-linecap="round"/>
<path d="M300 68 T388 66" fill="none" stroke="#8c96dc" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="3 6"/>
<g fill="#3cc79a"><ellipse cx="40" cy="60" rx="6" ry="2.6" transform="rotate(-30 40 60)"/><ellipse cx="80" cy="66" rx="6" ry="2.6" transform="rotate(30 80 66)"/><ellipse cx="150" cy="74" rx="6" ry="2.6" transform="rotate(30 150 74)"/><ellipse cx="240" cy="64" rx="6" ry="2.6" transform="rotate(-30 240 64)"/></g>
<g fill="#FFD166"><circle cx="105" cy="70" r="3"/><circle cx="200" cy="70" r="3"/></g>
<circle cx="300" cy="68" r="10" fill="url(#art-bloom-tap-gold)"/><circle cx="300" cy="68" r="2.5" fill="#fff"/>
<ellipse cx="200" cy="200" rx="40" ry="9" fill="#171b33"/>
<path d="M200 200 Q193 175 199 158" fill="none" stroke="#3cc79a" stroke-width="3.5" stroke-linecap="round"/>
<ellipse cx="186" cy="170" rx="12" ry="4" fill="#3cc79a" transform="rotate(-25 186 170)"/>
<circle cx="200" cy="124" r="70" fill="url(#art-bloom-tap-glow)"/>
<g transform="translate(200 124)" fill="#F472B6" fill-opacity="0.55" stroke="#F472B6" stroke-width="2">
<path d="M0 0 C11 9 9 36 0 36 C-9 36 -11 9 0 0Z"/><path d="M0 0 C11 9 9 36 0 36 C-9 36 -11 9 0 0Z" transform="rotate(51)"/><path d="M0 0 C11 9 9 36 0 36 C-9 36 -11 9 0 0Z" transform="rotate(103)"/><path d="M0 0 C11 9 9 36 0 36 C-9 36 -11 9 0 0Z" transform="rotate(154)"/><path d="M0 0 C11 9 9 36 0 36 C-9 36 -11 9 0 0Z" transform="rotate(206)"/><path d="M0 0 C11 9 9 36 0 36 C-9 36 -11 9 0 0Z" transform="rotate(257)"/><path d="M0 0 C11 9 9 36 0 36 C-9 36 -11 9 0 0Z" transform="rotate(309)"/></g>
<circle cx="200" cy="124" r="40" fill="none" stroke="#FFD166" stroke-width="3"/>
<circle cx="200" cy="124" r="10" fill="#fff6d6" stroke="#FFD166" stroke-width="2"/>
<ellipse cx="88" cy="205" rx="32" ry="8" fill="#171b33"/>
<path d="M88 205 Q84 185 90 166" fill="none" stroke="#3cc79a" stroke-width="3" stroke-linecap="round"/>
<circle cx="90" cy="160" r="40" fill="none" stroke="#c9d6ff" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="4 5"/>
<g transform="translate(90 160)" fill="#35D9F2" fill-opacity="0.45" stroke="#35D9F2" stroke-width="1.8"><path d="M0 0 C6 -4 5 -20 0 -22 C-5 -20 -6 -4 0 0Z"/><path d="M0 0 C6 -4 5 -20 0 -22 C-5 -20 -6 -4 0 0Z" transform="rotate(22)"/><path d="M0 0 C6 -4 5 -20 0 -22 C-5 -20 -6 -4 0 0Z" transform="rotate(-22)"/></g>
<ellipse cx="318" cy="205" rx="32" ry="8" fill="#171b33"/>
<path d="M318 205 L322 172" stroke="#5f7f22" stroke-width="3.4" stroke-linecap="round"/>
<path d="M322 154 l4 9 9 -3 -5 8 8 5 -9 2 2 10 -7 -7 -6 7 0 -10 -9 -3 8 -4 -4 -9 9 3z" fill="#16101f" stroke="#A3E635" stroke-width="2" stroke-linejoin="round"/>
<circle cx="318" cy="170" r="1.8" fill="#F472B6"/><circle cx="326" cy="170" r="1.8" fill="#F472B6"/>
<circle cx="278" cy="112" r="26" fill="url(#art-bloom-tap-gold)"/>
<g transform="translate(278 112)"><ellipse cx="-2" cy="-10" rx="5" ry="9" fill="#dcebff" fill-opacity="0.6" transform="rotate(-25)"/><ellipse cx="4" cy="-9" rx="4" ry="7" fill="#dcebff" fill-opacity="0.6" transform="rotate(15)"/><ellipse rx="12" ry="8" fill="#FFD166"/><rect x="-5" y="-8" width="3.2" height="16" fill="#1a1424"/><rect x="2" y="-7.6" width="3.2" height="15.2" fill="#1a1424"/><circle cx="10" cy="-1" r="4.2" fill="#1a1424"/></g>
<g fill="#A3E635" fill-opacity="0.8"><circle cx="140" cy="110" r="2"/><circle cx="360" cy="120" r="2"/><circle cx="40" cy="120" r="1.8"/></g>
<g fill="#FFD166"><circle cx="250" cy="150" r="1.8"/><circle cx="160" cy="170" r="1.6"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="200" y="46" font-size="15" fill="#FFD166" letter-spacing="1">PERFECT</text><text x="372" y="96" font-size="16" fill="#FFD166">x3</text></g>`
};
