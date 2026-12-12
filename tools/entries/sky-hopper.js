'use strict';
// Page data for Sky Hopper. See tools/new-games.js for the fields.
module.exports = {
  slug: 'sky-hopper', title: 'Sky Hopper', tag: 'Arcade', tagClass: '', category: 'arcade', v: '20261212-1',
  desc: 'Steer a bouncing paper lantern up through the sky, chain embers in mid air and climb from dusk to the stars.',
  meta: 'Sky Hopper: an endless jumping game. Steer a glowing paper lantern that bounces on its own, ride springs, chain embers and climb from dusk through the aurora into space. Free in your browser.',
  intro: 'Your little lantern bounces all by itself. Just steer <strong>left and right</strong> to land on the next platform and climb as high as you can. Drop off the bottom and the flame goes out.',
  hint: 'Phone: hold the left or right side, or drag anywhere. Mouse: move the pointer. Keys: arrows or A and D.',
  modes: true,
  stats: [{ id: 'height', label: 'Height', init: 0 }],
  howIntro: 'You are a paper lantern spirit floating up from a sleepy village. Every platform you land on bounces you higher. The sides of the screen wrap around, so leaving on the left brings you back on the right.',
  how: [
    '<strong>Phone:</strong> hold the left or right half of the screen to drift that way, or drag sideways anywhere for fine control.',
    '<strong>Mouse:</strong> the lantern follows your pointer from side to side.',
    '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd>.',
    '<strong>Platforms:</strong> green ones are solid, purple ones slide, orange ones crack and fall after one bounce, and clouds puff away after one bounce. Pink springs launch you over big gaps.',
    '<strong>Embers:</strong> each ember is worth more when you grab several in a row before touching a platform. Springs are the best way to build a long chain.',
    '<strong>Glide:</strong> catch the rare feather to float down slowly for a few seconds.',
    '<strong>Watch out:</strong> blue wind bands push you sideways, and higher up, storm sparks drift across the sky and knock you down.',
    '<strong>Sky:</strong> every 1000 height the sky changes, from dusk to night, aurora, outer space and beyond. Your score is your height plus your ember points.',
    '<strong>Today\'s climb</strong> gives everyone the same platforms for the day. A gold line marks your best height.'
  ],
  art: `<defs><linearGradient id="art-sky-hopper-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050817"/><stop offset="0.55" stop-color="#1d1b4e"/><stop offset="1" stop-color="#8e3f57"/></linearGradient>
<radialGradient id="art-sky-hopper-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffb347" stop-opacity="0.85"/><stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>
<radialGradient id="art-sky-hopper-body" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#fff4cf"/><stop offset="0.5" stop-color="#ffc15e"/><stop offset="1" stop-color="#ff6d3a"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-sky-hopper-bg)"/>
<g fill="#dfe8ff"><circle cx="40" cy="30" r="1.3"/><circle cx="96" cy="58" r="1"/><circle cx="150" cy="22" r="1.5"/><circle cx="262" cy="40" r="1.1"/><circle cx="352" cy="24" r="1.6"/><circle cx="316" cy="76" r="1"/><circle cx="70" cy="96" r="1"/><circle cx="214" cy="14" r="1"/></g>
<path d="M-10 70 C 80 40, 160 90, 250 55 S 380 50, 420 40" stroke="#3dffa8" stroke-width="22" stroke-opacity="0.13" fill="none"/>
<path d="M-10 92 C 90 66, 180 110, 270 78 S 390 74, 420 66" stroke="#b07bff" stroke-width="16" stroke-opacity="0.12" fill="none"/>
<circle cx="340" cy="48" r="14" fill="#e8eeff"/><circle cx="347" cy="43" r="12.5" fill="#0a0f2e"/>
<path d="M0 225 V206 l14 -8 14 8 V200 l16 -10 16 10 V208 l12 -7 12 7 V196 l18 -11 18 11 V206 l14 -8 14 8 V200 l16 -10 16 10 V210 l12 -7 12 7 V198 l18 -11 18 11 V206 l14 -8 14 8 V202 l16 -10 16 10 V225Z" fill="#0a0b1e"/>
<g fill="#ffcf7a" fill-opacity="0.8"><rect x="22" y="210" width="4" height="5"/><rect x="58" y="206" width="4" height="5"/><rect x="120" y="204" width="4" height="5"/><rect x="190" y="212" width="4" height="5"/><rect x="262" y="206" width="4" height="5"/><rect x="330" y="210" width="4" height="5"/></g>
<g stroke-width="3" fill="#0c1430"><rect x="60" y="168" width="70" height="10" rx="5" stroke="#5ef2d6"/><rect x="226" y="128" width="66" height="10" rx="5" stroke="#b08bff" fill="#150f33"/><rect x="118" y="92" width="60" height="10" rx="5" stroke="#ffb347" fill="#2a1708"/></g>
<path d="M244 128 l7 -4 -7 -4 7 -4 -7 -4" stroke="#ff8cc6" stroke-width="2" fill="none"/><rect x="236" y="107" width="24" height="5" rx="2.5" fill="#ff4fa3"/>
<g fill="#ffe9a8"><path d="M196 70 q4 6 0 10 q-4 -4 0 -10z"/><path d="M214 56 q4 6 0 10 q-4 -4 0 -10z"/><path d="M234 50 q4 6 0 10 q-4 -4 0 -10z"/><path d="M254 52 q4 6 0 10 q-4 -4 0 -10z"/></g>
<g fill="#ff9a3d" fill-opacity="0.35"><circle cx="196" cy="76" r="9"/><circle cx="214" cy="62" r="9"/><circle cx="234" cy="56" r="9"/><circle cx="254" cy="58" r="9"/></g>
<circle cx="160" cy="132" r="48" fill="url(#art-sky-hopper-glow)"/>
<g fill="#ffb347" fill-opacity="0.55"><circle cx="152" cy="168" r="3"/><circle cx="162" cy="180" r="2.2"/><circle cx="148" cy="190" r="1.6"/></g>
<g transform="translate(160 158) scale(1.9)"><path d="M0 -2 q2 4 3 7" stroke="#ff4f6b" stroke-width="1.5" fill="none"/><circle cx="3" cy="6" r="1.8" fill="#ff4f6b"/>
<path d="M-8 -4 Q-16 -15 -8 -26 L8 -26 Q16 -15 8 -4Z" fill="url(#art-sky-hopper-body)"/>
<path d="M-3.5 -4 Q-7.5 -15 -3.5 -26 M3.5 -4 Q7.5 -15 3.5 -26" stroke="#aa3a18" stroke-opacity="0.45" fill="none"/>
<rect x="-8" y="-5" width="16" height="4" rx="2" fill="#4a1f18"/><rect x="-7" y="-29" width="14" height="4" rx="2" fill="#4a1f18"/>
<circle cx="-3.8" cy="-16" r="1.9" fill="#4a1d0c"/><circle cx="3.8" cy="-16" r="1.9" fill="#4a1d0c"/>
<path d="M-2.2 -12.6 q2.2 2.2 4.4 0" stroke="#4a1d0c" stroke-width="1.1" fill="none"/></g>`
};
