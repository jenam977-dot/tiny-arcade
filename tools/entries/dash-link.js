'use strict';
// Page data for Dash Link. See tools/new-games.js for the fields.
module.exports = {
    slug: 'dash-link', title: 'Dash Link', tag: 'Action', tagClass: '', category: 'action', cats: ['action', 'arcade'], v: '20261212-b3',
    desc: 'Tap glowing anchors to dash a blade between them, slice every orb your line crosses, and never cross a spiked one.',
    meta: 'Dash Link: a fast slicing game. Tap anchor points to dash a glowing blade in straight lines, slice drifting orbs, chain several slices in one dash for huge scores and keep clear of spiked orbs. Free in your browser.',
    intro: 'Tap a glowing <strong>anchor</strong> to dash to it in a straight line. Every round orb your line crosses is <strong>sliced</strong>, and slicing several in one dash multiplies the points. If your line crosses a <strong>spiked</strong> orb, the run ends. Your anchor crumbles when its gold ring runs out, so keep moving.',
    hint: 'Phone or mouse: tap or click an anchor. Keys: arrows pick the nearest anchor that way, Space dashes.',
    modes: true,
    stats: [{ id: 'level', label: 'Level', init: 1 }, { id: 'combo', label: 'Combo', init: 'x1' }],
    howIntro: 'Your blade rests on one anchor of a field of anchor points while orbs drift in from the edges. Every dash is a straight line, so pick lines that cut through as many orbs as you can.',
    how: [
      '<strong>Dash:</strong> tap or click any anchor. Faint lines show where each dash would go; a pink dashed line means a spiked orb is in the way right now.',
      '<strong>Chain slices:</strong> each orb on the line is worth its points times the number of orbs you cut in that dash, so three in one line scores nine times one.',
      '<strong>Combo:</strong> dashes that slice at least one orb in a row raise your combo, up to x6. A dash that slices nothing resets it.',
      '<strong>Orbs:</strong> cyan orbs are worth 10, small green ones 15 and rare gold ones 60. Rows of orbs drift in side by side: slice them all at once.',
      '<strong>Spikes:</strong> pink spiked orbs end the run if your dash line crosses them. While you rest, every orb bounces off your blade\'s guard, spiked ones too.',
      '<strong>Keep moving:</strong> the anchor you stand on crumbles when its gold ring empties. Free anchors fade too, and new ones appear.',
      '<strong>Speed up:</strong> every 18 seconds the level rises: orbs move faster, more of them are spiked and your anchor crumbles sooner.',
      '<strong>Always a way out:</strong> the game checks every moment that at least one anchor can be reached on a line that stays clear of spikes for a full reaction time, and adds a safe anchor if not.',
      '<strong>Keyboard:</strong> arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> pick the nearest anchor in that direction (press again for the next one), <kbd>Space</kbd> dashes to it.',
      '<strong>Today\'s run</strong> sends the same orbs to everyone for 90 seconds. Survive to the end for a 500 point bonus.'
    ],
    art: `<defs><radialGradient id="art-dash-link-bg" cx="0.5" cy="0.55" r="0.75"><stop offset="0" stop-color="#1b2140"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-dash-link-glow"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.8"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-dash-link-vio"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.7"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-dash-link-pink"><stop offset="0" stop-color="#F472B6" stop-opacity="0.7"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<linearGradient id="art-dash-link-trail" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#35D9F2" stop-opacity="0"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0.85"/></linearGradient></defs>
<rect width="400" height="225" fill="url(#art-dash-link-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.25"><circle cx="20" cy="20" r="1.3"/><circle cx="60" cy="20" r="1.3"/><circle cx="100" cy="20" r="1.3"/><circle cx="140" cy="20" r="1.3"/><circle cx="180" cy="20" r="1.3"/><circle cx="220" cy="20" r="1.3"/><circle cx="260" cy="20" r="1.3"/><circle cx="300" cy="20" r="1.3"/><circle cx="340" cy="20" r="1.3"/><circle cx="380" cy="20" r="1.3"/><circle cx="20" cy="205" r="1.3"/><circle cx="60" cy="205" r="1.3"/><circle cx="100" cy="205" r="1.3"/><circle cx="140" cy="205" r="1.3"/><circle cx="180" cy="205" r="1.3"/><circle cx="220" cy="205" r="1.3"/><circle cx="260" cy="205" r="1.3"/><circle cx="300" cy="205" r="1.3"/><circle cx="340" cy="205" r="1.3"/><circle cx="380" cy="205" r="1.3"/></g>
<g stroke="#35D9F2" stroke-opacity="0.22" stroke-width="1.3"><path d="M312 52 L330 160"/><path d="M312 52 L215 40"/><path d="M312 52 L370 110"/></g>
<path d="M312 52 L250 150" stroke="#F472B6" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="5 6"/>
<path d="M66 178 L312 52" stroke="url(#art-dash-link-trail)" stroke-width="16" stroke-linecap="round"/>
<path d="M120 150 L312 52" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
<g fill="#080A12" stroke-width="2.5"><path d="M138 140 a13 13 0 0 1 21 -15z" stroke="#35D9F2"/><path d="M145 147 a13 13 0 0 0 21 -15z" stroke="#35D9F2"/>
<path d="M190 120 a12 12 0 0 1 19 -14z" stroke="#A3E635"/><path d="M198 126 a12 12 0 0 0 19 -14z" stroke="#A3E635"/>
<path d="M240 86 a13 13 0 0 1 21 -15z" stroke="#FFD166"/><path d="M247 93 a13 13 0 0 0 21 -15z" stroke="#FFD166"/></g>
<g fill="#ffffff"><circle cx="152" cy="136" r="2.5"/><circle cx="205" cy="104" r="2"/><circle cx="256" cy="76" r="2.5"/><circle cx="176" cy="146" r="1.8"/><circle cx="226" cy="116" r="1.8"/></g>
<circle cx="250" cy="160" r="30" fill="url(#art-dash-link-pink)"/>
<path d="M250 143 l4 9 9 -4 -4 9 9 4 -9 4 4 9 -9 -4 -4 9 -4 -9 -9 4 4 -9 -9 -4 9 -4 -4 -9 9 4z" fill="#080A12" stroke="#F472B6" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="250" cy="160" r="3.5" fill="#F472B6"/>
<circle cx="80" cy="70" r="22" fill="url(#art-dash-link-pink)"/>
<path d="M80 59 l3 6 6 -3 -3 6 6 3 -6 3 3 6 -6 -3 -3 6 -3 -6 -6 3 3 -6 -6 -3 6 -3 -3 -6 6 3z" fill="#080A12" stroke="#F472B6" stroke-width="2" stroke-linejoin="round"/>
<circle cx="354" cy="190" r="11" fill="#080A12" stroke="#35D9F2" stroke-width="2.5"/><circle cx="351" cy="187" r="3.3" fill="#35D9F2"/>
<circle cx="40" cy="120" r="9" fill="#080A12" stroke="#A3E635" stroke-width="2.5"/>
<g><circle cx="330" cy="160" r="22" fill="url(#art-dash-link-vio)"/><rect x="321" y="151" width="18" height="18" fill="#080A12" stroke="#b79bff" stroke-width="2.5" transform="rotate(45 330 160)"/><circle cx="330" cy="160" r="3.6" fill="#35D9F2"/></g>
<g><circle cx="215" cy="40" r="20" fill="url(#art-dash-link-vio)"/><rect x="207" y="32" width="16" height="16" fill="#080A12" stroke="#b79bff" stroke-width="2.5" transform="rotate(45 215 40)"/><circle cx="215" cy="40" r="3.4" fill="#35D9F2"/></g>
<g><circle cx="370" cy="110" r="18" fill="url(#art-dash-link-vio)"/><rect x="363" y="103" width="14" height="14" fill="#080A12" stroke="#b79bff" stroke-width="2.5" transform="rotate(45 370 110)"/><circle cx="370" cy="110" r="3" fill="#35D9F2"/></g>
<g><circle cx="312" cy="52" r="34" fill="url(#art-dash-link-glow)"/><rect x="302" y="42" width="20" height="20" fill="#080A12" stroke="#FFD166" stroke-width="2.5" transform="rotate(45 312 52)"/><circle cx="312" cy="52" r="24" fill="none" stroke="#FFD166" stroke-width="4" stroke-dasharray="110 200" stroke-linecap="round" transform="rotate(-90 312 52)"/>
<path d="M332 42 L312 47 L298 59 L314 56z" fill="#f2fdff" stroke="#35D9F2" stroke-width="2" stroke-linejoin="round"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"><text x="118" y="104" font-size="26" fill="#FFD166" transform="rotate(-27 118 104)">x3</text></g>`
  };
