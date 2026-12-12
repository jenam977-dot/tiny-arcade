'use strict';
// Page data for Ore Drift. See tools/new-games.js for the fields.
module.exports = {
    slug: 'ore-drift', title: 'Ore Drift', tag: 'Action', tagClass: '', category: 'action', v: '20261212-b2',
    desc: 'Steer a little mining ship with inertia, laser rocks into glowing ore, and fly through the ore to keep your fuel alive.',
    meta: 'Ore Drift: a space mining action game. Steer a little ship with inertia, laser rocks into glowing ore, keep your fuel up, dodge mines, solar flares and hunter drones, and buy upgrades between sectors. Free in your browser.',
    intro: 'Your ship <strong>thrusts toward your finger</strong> and drifts on. Its laser fires by itself at the nearest rock. Rocks split and drop <strong>glowing ore</strong>: fly through it to refill your fuel. Three hull hits end the run.',
    hint: 'Phone: hold and drag anywhere to thrust toward your finger. Mouse: hold the button and point. Keys: arrows or WASD to thrust, 1 to 4 in the shop.',
    modes: true,
    stats: [{ id: 'sector', label: 'Sector', init: 1 }, { id: 'ore', label: 'Ore', init: 0 }],
    howIntro: 'You fly a small mining ship through a field of drifting rocks. Fuel drains all the time, and only ore refills it, so you have to keep mining.',
    how: [
      '<strong>Fly:</strong> hold and drag anywhere and the ship thrusts toward your finger (it sits just above your thumb). Let go and it keeps drifting. With a mouse, hold the button and point. Keys: arrows or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>.',
      '<strong>Mine:</strong> the laser fires by itself at the nearest rock in range (the faint circle). Big rocks split into smaller ones, and every break drops ore. Green crystals are worth 3.',
      '<strong>Collect:</strong> fly through ore to pick it up. Ore picked up in quick succession builds a chain and a score multiplier up to x6.',
      '<strong>Fuel:</strong> every ore refills a little fuel. Run dry and you lose a hull point.',
      '<strong>Sectors:</strong> fill the ore bar to clear a sector, then spend ore on one of three upgrades: magnet, deflector, twin laser, fuel tank and more. Or save the ore for later.',
      '<strong>Hazards:</strong> pink homing mines arrive from sector 2, sweeping solar flares from sector 3 (stay in the blue safe lane), and hunter drones that shoot from sector 4. Your laser only cuts rock, so lure mines and drones into a rock or a flare to blow them up for bonus points.',
      '<strong>Fair warning:</strong> nothing appears on top of you. Every rock, mine and drone enters from an edge after a flashing arrow, and every flare is shown 2 seconds ahead.',
      '<strong>Today\'s run</strong> gives everyone the same seeded rock field and upgrade offers for the day.'
    ],
    art: `<defs>
<linearGradient id="art-ore-drift-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-ore-drift-neb" cx="0.75" cy="0.3" r="0.6"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.35"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-ore-drift-ore" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFD166" stop-opacity="0.9"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-ore-drift-rich" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A3E635" stop-opacity="0.9"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient>
<linearGradient id="art-ore-drift-flare" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFB347" stop-opacity="0"/><stop offset="0.5" stop-color="#FFF0C8"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></linearGradient>
</defs>
<rect width="400" height="225" fill="url(#art-ore-drift-bg)"/>
<rect width="400" height="225" fill="url(#art-ore-drift-neb)"/>
<g fill="#cfe8ff"><circle cx="30" cy="30" r="1"/><circle cx="120" cy="18" r="1.2"/><circle cx="210" cy="40" r="0.8"/><circle cx="380" cy="200" r="1"/><circle cx="60" cy="190" r="1.1"/><circle cx="300" cy="20" r="0.9"/><circle cx="160" cy="210" r="0.8"/></g>
<rect x="342" y="0" width="58" height="80" fill="url(#art-ore-drift-flare)" opacity="0.9"/>
<rect x="342" y="132" width="58" height="93" fill="url(#art-ore-drift-flare)" opacity="0.9"/>
<rect x="0" y="80" width="400" height="52" fill="#35D9F2" opacity="0.07"/>
<path d="M0 80h400M0 132h400" stroke="#35D9F2" stroke-opacity="0.5" stroke-dasharray="6 8"/>
<path d="M232 62l26-12 24 6 12 22-8 26-28 10-26-8-10-24z" fill="#1a1e36" stroke="#8f97c9" stroke-width="3" stroke-linejoin="round"/>
<path d="M248 72l14 18 18-8" fill="none" stroke="#8B5CF6" stroke-opacity="0.5"/>
<circle cx="262" cy="68" r="2.4" fill="#FFD166"/><circle cx="276" cy="96" r="2" fill="#FFD166"/><circle cx="246" cy="92" r="1.8" fill="#FFD166"/>
<path d="M318 150l14-6 13 5 4 14-8 12-15 1-9-10z" fill="#1a1e36" stroke="#8f97c9" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M42 40l12-5 10 6-1 12-11 5-11-6z" fill="#1a1e36" stroke="#8f97c9" stroke-width="2.2" stroke-linejoin="round"/>
<path d="M110 150 L240 100" stroke="#35D9F2" stroke-width="9" stroke-opacity="0.35" stroke-linecap="round"/>
<path d="M110 150 L240 100" stroke="#e8feff" stroke-width="2.5" stroke-linecap="round"/>
<circle cx="240" cy="100" r="16" fill="url(#art-ore-drift-ore)"/>
<circle cx="102" cy="154" r="26" fill="#35D9F2" fill-opacity="0.18"/>
<g transform="translate(102 154) rotate(-21)"><path d="M-12 -5l-16 5 16 5z" fill="#F472B6" opacity="0.85"/><path d="M16 0L-10 -11L-5 0L-10 11Z" fill="#0d2733" stroke="#bff6ff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="4" cy="0" r="3" fill="#35D9F2"/></g>
<circle cx="180" cy="160" r="12" fill="url(#art-ore-drift-ore)"/><path d="M180 155l4 5-4 5-4-5z" fill="#FFD166"/>
<circle cx="206" cy="178" r="12" fill="url(#art-ore-drift-ore)"/><path d="M206 173l4 5-4 5-4-5z" fill="#FFD166"/>
<circle cx="160" cy="186" r="16" fill="url(#art-ore-drift-rich)"/><path d="M160 179l5 7-5 7-5-7z" fill="#A3E635"/>
<circle cx="220" cy="140" r="11" fill="url(#art-ore-drift-ore)"/><path d="M220 135l4 5-4 5-4-5z" fill="#FFD166"/>
<g transform="translate(70 70)"><circle r="16" fill="#F472B6" fill-opacity="0.22"/><circle r="7" fill="#2a0f22" stroke="#F472B6" stroke-width="2"/><path d="M0-8v-5M0 8v5M7 4l4 2M-7-4l-4-2M7-4l4-2M-7 4l-4 2" stroke="#F472B6" stroke-width="2"/><circle r="2.5" fill="#fff"/></g>
<g transform="translate(300 190)"><circle r="18" fill="#4D8DFF" fill-opacity="0.22"/><path d="M12 0L6 10.4L-6 10.4L-12 0L-6 -10.4L6 -10.4Z" fill="#0c1638" stroke="#4D8DFF" stroke-width="2.2"/><circle cx="-3" cy="-2" r="3.2" fill="#35D9F2"/></g>`
  };
