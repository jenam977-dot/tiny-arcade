'use strict';
// Page data for Orbit Dock. See tools/new-games.js for the fields.
module.exports = {
    slug: 'orbit-dock', title: 'Orbit Dock', tag: 'Arcade', tagClass: '', category: 'arcade', cats: ['arcade', 'action'], v: '20261212-b6',
    desc: 'Steer a drifting shuttle with two side thrusters and slip gently into the lit port of a spinning space station before your fuel runs out.',
    meta: 'Orbit Dock: a space docking arcade game. Fire two side thrusters to turn and push a drifting shuttle, wait for the spinning station\'s lit port, dodge orbiting debris and dock softly to refuel. Endless stations or a daily run of six. Free in your browser.',
    intro: 'Your shuttle has two side thrusters. Hold <strong>left</strong> or <strong>right</strong> to turn that way and push forward, hold <strong>both</strong> for straight thrust. Fly in gently, nose first, through the station\'s <strong>lit port</strong> to dock and refuel.',
    hint: 'Phone: hold the left or right side of the screen, or both (or the middle) for straight thrust. Keys: left and right arrows or A and D, Up, W or Space for both.',
    modes: true,
    stats: [{ id: 'station', label: 'Station', init: 1 }, { id: 'hull', label: 'Hull', init: '3/3' }],
    howIntro: 'A tiny shuttle drifts in deep space with real inertia: nothing slows it down but you. Each station ring turns slowly with one lit docking port, and the port is the only way in.',
    how: [
      '<strong>Thrusters:</strong> the left thruster turns the shuttle left and pushes it forward a little, the right one turns it right. Both together push straight ahead. Short taps turn without building much speed.',
      '<strong>Phone:</strong> hold the left third of the screen for left, the right third for right, and the middle (or both sides with two thumbs) for both.',
      '<strong>Keyboard:</strong> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> fire one thruster each, <kbd>↑</kbd>, <kbd>W</kbd> or <kbd>Space</kbd> fire both. <kbd>P</kbd> pauses.',
      '<strong>Docking:</strong> touch the station inside the lit port, nose pointing at the centre, slower than the speed limit. The gauge at the top shows your speed against the moving port and your nose angle, with the limits marked. The port glows green when you are good to go.',
      '<strong>Bumps:</strong> touching the hull, or the port too fast or sideways, bounces you off. A very hard bump, or any orbiting debris, costs one of 3 hull points.',
      '<strong>Fuel:</strong> each station gives you a tank; every second of thrust and a little life support use it up. Run dry and you have 5 seconds of drifting to make it in. Docking refills the tank.',
      '<strong>Score:</strong> each dock is worth points for the station, the fuel you have left, a quick time and a soft touch. Later stations are smaller, spin faster, have tighter limits and are ringed by debris.',
      '<strong>Fair stations:</strong> before a station appears, an autopilot with the same two thrusters and the same physics docks it from your start point without a single bump, using no more than 62% of the fuel you get.',
      '<strong>Today\'s run</strong> is the same 6 stations for everyone today.'
    ],
    art: `<defs><radialGradient id="art-orbit-dock-bg" cx="0.6" cy="0.45" r="0.8"><stop offset="0" stop-color="#1a1f44"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<radialGradient id="art-orbit-dock-hub"><stop offset="0" stop-color="#35D9F2" stop-opacity="0.8"/><stop offset="1" stop-color="#35D9F2" stop-opacity="0"/></radialGradient>
<radialGradient id="art-orbit-dock-port"><stop offset="0" stop-color="#A3E635" stop-opacity="0.85"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></radialGradient>
<radialGradient id="art-orbit-dock-ring"><stop offset="0.55" stop-color="#8B5CF6" stop-opacity="0"/><stop offset="0.8" stop-color="#8B5CF6" stop-opacity="0.35"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-orbit-dock-bg)"/>
<g fill="#dfe6ff"><circle cx="30" cy="30" r="1.2"/><circle cx="80" cy="190" r="1"/><circle cx="120" cy="40" r="1.4"/><circle cx="370" cy="200" r="1.2"/><circle cx="350" cy="30" r="1"/><circle cx="60" cy="110" r="1"/><circle cx="385" cy="110" r="1.5" fill="#35D9F2"/><circle cx="20" cy="170" r="1.5" fill="#35D9F2"/></g>
<circle cx="250" cy="105" r="128" fill="none" stroke="#8f97c9" stroke-opacity="0.22" stroke-dasharray="3 7"/>
<circle cx="250" cy="105" r="95" fill="url(#art-orbit-dock-ring)"/>
<circle cx="250" cy="105" r="62" fill="#1a1f3a"/>
<circle cx="250" cy="105" r="59" fill="none" stroke="#8B5CF6" stroke-width="6"/>
<circle cx="250" cy="105" r="38" fill="none" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="2"/>
<g stroke="#4D8DFF" stroke-opacity="0.6" stroke-width="3"><path d="M261 94 L290 65 M239 116 L210 145 M261 116 L290 145 M239 94 L210 65"/></g>
<circle cx="250" cy="105" r="30" fill="url(#art-orbit-dock-hub)"/>
<circle cx="250" cy="105" r="14" fill="#0d1226" stroke="#35D9F2" stroke-width="2"/>
<circle cx="203" cy="141" r="34" fill="url(#art-orbit-dock-port)"/>
<path d="M210.6 154.6 A59 59 0 0 1 195.4 128.6" fill="none" stroke="#A3E635" stroke-width="8" stroke-linecap="round"/>
<g fill="none" stroke="#A3E635" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M190.8 159.4 L190.8 149.4 L181.2 146.6" stroke-opacity="0.95"/><path d="M176.4 170.2 L176.4 160.2 L166.8 157.4" stroke-opacity="0.65"/><path d="M162 181 L162 171 L152.4 168.2" stroke-opacity="0.38"/></g>
<g fill="#ffffff"><circle cx="212" cy="158" r="2.6"/><circle cx="192" cy="126" r="2.6"/></g>
<g fill="#262b45" stroke="#8f97c9" stroke-width="1.6"><path d="M352 70 l8 -3 6 5 -2 8 -8 2 -6 -6z"/><path d="M146 40 l7 -4 6 4 -1 7 -7 3 -6 -5z"/><path d="M300 222 l6 -9 8 0 4 7 -6 6z"/><path d="M372 150 l7 -4 6 5 -2 7 -7 1 -5 -5z" stroke="#F472B6"/></g>
<g transform="translate(112 200) rotate(-38)">
<circle r="26" fill="#35D9F2" fill-opacity="0.12"/>
<path d="M-9 3 L-30 6 L-9 9z" fill="#F472B6"/><path d="M-9 -3 L-24 -6 L-9 -9z" fill="#FFD166" fill-opacity="0.8"/>
<rect x="-10" y="3" width="10" height="6" rx="2" fill="#1b2240" stroke="#35D9F2" stroke-width="1.4"/>
<rect x="-10" y="-9" width="10" height="6" rx="2" fill="#1b2240" stroke="#35D9F2" stroke-width="1.4"/>
<path d="M13 0 L1 6.5 L-9 4.5 L-9 -4.5 L1 -6.5z" fill="#eaf6ff"/><ellipse cx="4" cy="0" rx="4" ry="2.6" fill="#35D9F2"/></g>
<g fill="#35D9F2" fill-opacity="0.5"><circle cx="128" cy="188" r="2"/><circle cx="140" cy="179" r="1.8"/><circle cx="151" cy="171" r="1.6"/></g>
<g font-family="system-ui,sans-serif" font-weight="800"><rect x="14" y="14" width="120" height="30" rx="8" fill="#080A12" fill-opacity="0.75"/><text x="22" y="26" font-size="8" fill="#9aa3c7">SPEED</text><rect x="22" y="31" width="104" height="5" rx="2.5" fill="#ffffff" fill-opacity="0.08"/><rect x="22" y="31" width="40" height="5" rx="2.5" fill="#A3E635"/><rect x="73" y="28" width="2" height="11" fill="#ffffff"/></g>`
  };
