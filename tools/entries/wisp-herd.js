'use strict';
// Page data for Wisp Herd. See tools/new-games.js for the fields.
module.exports = {
    slug: 'wisp-herd', title: 'Wisp Herd', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261225-b7',
    desc: 'Glowing wisps run from your little lantern light: herd the whole flock into its home ring before dawn, past wind, stones and hungry shadows.',
    meta: 'Wisp Herd: a night herding game. Move a lantern spirit so a flock of glowing wisps runs from its light into the home ring, past stones, gusts and shadows, through eight nights to the dawn. Free in your browser.',
    intro: 'You are a little lantern spirit. The wisps <strong>run from your light</strong> and stick together, so get behind the flock and push it into the glowing ring. Bring enough home before dawn to clear the night.',
    hint: 'Phone: drag anywhere to move your light, tap FLARE to call every wisp to you. Mouse: move to steer, click to flare. Keys: arrows or WASD to steer, Space to flare, Enter to call the dawn.',
    modes: true,
    stats: [{ id: 'lvl', label: 'Stage', init: 1 }, { id: 'lives', label: 'Lanterns', init: 3 }],
    howIntro: 'Each night a flock of wisps wanders a dark meadow. They flee your light and follow each other, like sheep. Herd enough of them into their ring before the moon sets.',
    how: [
      '<strong>Phone:</strong> drag anywhere on the game, like a touchpad, to move your light. Your finger never has to cover the spirit.',
      '<strong>Mouse:</strong> your spirit follows the pointer. <strong>Keyboard:</strong> <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrows.',
      '<strong>Herding:</strong> the dashed circle is your light. Wisps inside it run straight away from you. Come at the flock from the far side of the ring, and go round strays to tuck them back in.',
      '<strong>Goal:</strong> the top bar shows how many wisps are home and how many you need. Each one home in quick succession raises your chain, up to x5.',
      '<strong>Eight nights:</strong> a bigger flock, the flare, standing stones, night wind, a shadow, two colours of wisp with a ring each, then the Long Night. Each new thing is explained the first time it shows up.',
      '<strong>Flare</strong> (<kbd>Space</kbd>, a click, or the FLARE button): every wisp rushes to you for a moment. It costs points, loses the No-flare bonus, and the shadows come to look once it fades. You get one per night and can save up to two.',
      '<strong>Shadows</strong> eat wisps that are out in the open. They back away from your light and can\'t enter a ring.',
      '<strong>Call the dawn:</strong> once enough wisps are home you can end the night and bank the time left, or keep going for the Every-wisp bonus and a lantern back.',
      '<strong>Lanterns:</strong> missing a night costs one of three lanterns, and you try that night again with one fewer wisp needed. Clear the Long Night to see the dawn, then Deep Nights go on for score.',
      '<strong>Today\'s run</strong> gives everyone the same meadows, winds and shadows for the day.'
    ],
    art: `<defs><radialGradient id="art-wisp-herd-bg" cx="0.45" cy="0.6" r="0.8"><stop offset="0" stop-color="#18204a"/><stop offset="1" stop-color="#05060f"/></radialGradient>
<radialGradient id="art-wisp-herd-light"><stop offset="0" stop-color="#ffd166" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-wisp-herd-ring"><stop offset="0.55" stop-color="#35d9f2" stop-opacity="0.18"/><stop offset="1" stop-color="#35d9f2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-wisp-herd-w"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#35d9f2" stop-opacity="0.9"/><stop offset="1" stop-color="#35d9f2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-wisp-herd-p"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="#f472b6" stop-opacity="0.9"/><stop offset="1" stop-color="#f472b6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-wisp-herd-bg)"/>
<g stroke="#5a78c8" stroke-opacity="0.18" stroke-width="1.2" fill="none"><path d="M20 200q2-8 5-12M60 180q-2-7 1-11M110 210q3-8 1-12M180 196q2-6 5-9M250 214q-1-8 3-11M330 190q2-7 0-12M370 208q3-6 6-9M140 60q2-6 4-9M300 40q-2-6 1-9"/></g>
<circle cx="300" cy="78" r="62" fill="url(#art-wisp-herd-ring)"/>
<circle cx="300" cy="78" r="40" fill="#35d9f2" fill-opacity="0.08" stroke="#35d9f2" stroke-width="4"/>
<circle cx="300" cy="78" r="31" fill="none" stroke="#35d9f2" stroke-opacity="0.55" stroke-width="1.5" stroke-dasharray="3 7"/>
<circle cx="292" cy="72" r="7" fill="url(#art-wisp-herd-w)"/><circle cx="310" cy="86" r="7" fill="url(#art-wisp-herd-w)"/>
<g stroke="#35d9f2" stroke-linecap="round" stroke-opacity="0.45" stroke-width="3"><path d="M205 128l-22 10M232 112l-20 12M218 146l-24 8M250 124l-22 9M240 98l-18 12"/></g>
<circle cx="207" cy="127" r="9" fill="url(#art-wisp-herd-w)"/><circle cx="234" cy="111" r="9" fill="url(#art-wisp-herd-w)"/><circle cx="220" cy="145" r="9" fill="url(#art-wisp-herd-w)"/><circle cx="252" cy="123" r="9" fill="url(#art-wisp-herd-w)"/><circle cx="242" cy="97" r="9" fill="url(#art-wisp-herd-w)"/>
<circle cx="268" cy="150" r="9" fill="url(#art-wisp-herd-p)"/>
<circle cx="140" cy="168" r="70" fill="url(#art-wisp-herd-light)"/>
<circle cx="140" cy="168" r="62" fill="none" stroke="#ffd166" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="5 8"/>
<path d="M131 166q1-20 9-30q8 10 9 30z" fill="#ff9f6b"/>
<circle cx="140" cy="168" r="12" fill="#ffe08a" stroke="#c07a28" stroke-width="1.5"/>
<ellipse cx="136" cy="167" rx="1.8" ry="2.6" fill="#3b2410"/><ellipse cx="144" cy="167" rx="1.8" ry="2.6" fill="#3b2410"/>
<path d="M44 60c-10-14 8-26 20-20c14-8 26 6 18 18c8 10-4 22-16 16c-10 8-26 0-22-14z" fill="#07050f" stroke="#8b5cf6" stroke-opacity="0.6" stroke-width="2"/>
<ellipse cx="56" cy="58" rx="3" ry="4" fill="#ff5fa2"/><ellipse cx="68" cy="58" rx="3" ry="4" fill="#ff5fa2"/>
<circle cx="365" cy="190" r="3" fill="#ffd166" fill-opacity="0.6"/><circle cx="30" cy="140" r="2" fill="#cfe0ff" fill-opacity="0.6"/><circle cx="200" cy="30" r="2" fill="#cfe0ff" fill-opacity="0.5"/>`
  };
