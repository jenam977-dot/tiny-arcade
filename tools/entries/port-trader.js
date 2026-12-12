'use strict';
// Page data for Port Trader. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'brain'] (strategy first).
module.exports = {
    slug: 'port-trader', title: 'Port Trader', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'brain'], v: '20261212-b4',
    desc: 'Sail a little ship between six glowing ports, buy goods cheap, sell them dear and grow your coins in 30 days.',
    meta: 'Port Trader: a quick trading game on a glowing sea map. Buy grain, tea, silk and gems where they are cheap, sail to where they sell high, ride storms, festivals and shortages, and upgrade your hold before day 30. Endless seasons and a daily seeded sea. Free in your browser.',
    intro: 'You have a small ship, <strong>120 coins</strong> and <strong>30 days</strong>. Each port prices four goods. <strong>Buy</strong> where a good is cheap, tap another port to <strong>sail</strong> there (each trip costs days), and <strong>sell</strong> where it pays more. Your score is your coins when day 30 closes.',
    hint: 'Phone or mouse: tap a port to plan a trip, tap BUY and SELL (hold to repeat). Keys: arrows pick a good and a port, B buy, S sell, Q quantity, Space sail, W wait, U upgrade.',
    modes: true,
    stats: [{ id: 'day', label: 'Day', init: 1 }, { id: 'hold', label: 'Hold', init: '0/10' }],
    howIntro: 'Six ports sit on a small sea. Every port makes one good cheaply and wants another badly, and the news moves prices every day. Find the gaps and sail them before they close.',
    how: [
      '<strong>Trade:</strong> the BUY button shows what one unit costs here and the SELL button what it fetches. Pick <strong>x1</strong>, <strong>x5</strong> or <strong>MAX</strong> above the market. Each unit you buy pushes that price up a little, and each one you sell pushes it down, so the gap you trade narrows as you go. Your push fades by half every day.',
      '<strong>Plan:</strong> tap a port on the map to see the trip length and, next to each good, what it sells for there, in green when it beats today\'s buy price. Tap a good\'s name to show its price at every port on the map.',
      '<strong>Sail:</strong> tap SAIL to go. Every day of the trip, prices drift and news arrives. A trip that would end after day 30 is not allowed. WAIT 1 DAY stays in port.',
      '<strong>Arrows:</strong> the arrow by each good shows whether its price here rose or fell since yesterday.',
      '<strong>News:</strong> a <strong>storm</strong> adds a day to any trip in or out of that port, a <strong>festival</strong> lifts every price there, a <strong>shortage</strong> drives one good up and a <strong>glut</strong> drives one good down. Icons on the map show the days left.',
      '<strong>Hold:</strong> upgrade from 10 crates up to 150. Bigger holds cost more each time.',
      '<strong>Day 30:</strong> close the season and any cargo still aboard sells at that dock.',
      '<strong>Endless:</strong> meet each season\'s coin goal to sail into the next one, where the goal is higher, news comes more often and one port changes its trade.',
      '<strong>Today\'s run</strong> is one season on a seeded sea, so everyone gets the same ports, prices and news for the day.'
    ],
    art: `<defs><radialGradient id="art-port-trader-sea" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#14295a"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-port-trader-isle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f4440"/><stop offset="1" stop-color="#11222a"/></linearGradient>
<filter id="art-port-trader-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="400" height="225" fill="url(#art-port-trader-sea)"/>
<g stroke="#4D8DFF" stroke-opacity="0.09"><path d="M0 56h400M0 112h400M0 168h400M80 0v225M160 0v225M240 0v225M320 0v225"/></g>
<g fill="none" stroke="#35D9F2" stroke-opacity="0.28" stroke-width="1.5" stroke-linecap="round"><path d="M40 40a7 7 0 0 1 14 0"/><path d="M300 30a6 6 0 0 1 12 0"/><path d="M190 190a7 7 0 0 1 14 0"/><path d="M350 120a6 6 0 0 1 12 0"/><path d="M120 120a6 6 0 0 1 12 0"/><path d="M250 150a5 5 0 0 1 10 0"/></g>
<g fill="url(#art-port-trader-isle)" stroke="#A3E635" stroke-opacity="0.45" stroke-width="1.6">
<path d="M42 160c-8-22 18-36 40-30 20 6 26 30 8 40-16 9-42 8-48-10z"/>
<path d="M300 60c-6-20 22-30 44-24 18 6 20 28 2 36-18 8-40 6-46-12z"/>
<path d="M186 176c-4-12 12-20 26-16 12 4 12 18 0 22-12 4-22 4-26-6z"/></g>
<path d="M80 150 Q170 60 322 64" fill="none" stroke="#35D9F2" stroke-width="10" stroke-opacity="0.18"/>
<path d="M80 150 Q170 60 322 64" fill="none" stroke="#35D9F2" stroke-width="3" stroke-dasharray="9 8" stroke-linecap="round"/>
<g filter="url(#art-port-trader-glow)" fill-opacity="0.6"><circle cx="80" cy="150" r="18" fill="#FFD166"/><circle cx="322" cy="64" r="18" fill="#35D9F2"/><circle cx="200" cy="174" r="14" fill="#8B5CF6"/></g>
<g stroke-width="3" fill="#0b1026"><circle cx="80" cy="150" r="11" stroke="#FFD166"/><circle cx="322" cy="64" r="11" stroke="#35D9F2"/><circle cx="200" cy="174" r="9" stroke="#8B5CF6"/></g>
<g><circle cx="80" cy="150" r="4" fill="#FFD166"/><circle cx="322" cy="64" r="4" fill="#35D9F2"/><circle cx="200" cy="174" r="3.5" fill="#8B5CF6"/></g>
<g transform="translate(196 86) scale(1.15) rotate(-12)">
<circle r="30" fill="#35D9F2" fill-opacity="0.2" filter="url(#art-port-trader-glow)"/>
<path d="M-22 2h44q-4 12-13 12h-22q-6-3-9-12z" fill="#121a36" stroke="#35D9F2" stroke-width="3" stroke-linejoin="round"/>
<path d="M-1 2v-30" stroke="#cfd6ff" stroke-width="3"/>
<path d="M2-27q16 13 14 25h-14z" fill="#F472B6"/><path d="M-4-22l-12 18h12z" fill="#8B5CF6"/>
<path d="M-1-28l9-4-9-3z" fill="#FFD166"/></g>
<g font-family="system-ui, sans-serif" font-weight="800" text-anchor="middle">
<rect x="36" y="176" width="88" height="26" rx="13" fill="#080A12" fill-opacity="0.85" stroke="#A3E635" stroke-opacity="0.7"/>
<text x="80" y="194" fill="#A3E635" font-size="15">BUY 14</text>
<rect x="278" y="90" width="92" height="26" rx="13" fill="#080A12" fill-opacity="0.85" stroke="#FFD166" stroke-opacity="0.8"/>
<text x="324" y="108" fill="#FFD166" font-size="15">SELL 33</text>
<text x="340" y="160" fill="#A3E635" font-size="22" transform="rotate(-6 340 160)">+190</text></g>
<g transform="translate(140 189)"><path d="M-6 5l6-12 6 12z" fill="#A3E635"/></g>
<g transform="translate(292 168)" fill="#FFD166"><circle r="9"/><circle r="5.5" fill="none" stroke="#b8862a" stroke-width="2"/></g>
<g transform="translate(316 186)" fill="#FFD166"><circle r="7"/><circle r="4.2" fill="none" stroke="#b8862a" stroke-width="1.6"/></g>
<g transform="translate(360 196)"><path d="M-9-3l4-5h10l4 5-9 12z" fill="#35D9F2" fill-opacity="0.35" stroke="#35D9F2" stroke-width="2" stroke-linejoin="round"/></g>
<g transform="translate(40 60)"><circle r="12" fill="#080A12" stroke="#4D8DFF" stroke-width="2"/><circle cx="-3" cy="-2" r="4" fill="#9fb7ff"/><circle cx="3" cy="-3" r="4.5" fill="#9fb7ff"/><path d="M1 1l-3 5h3l-2 5" stroke="#FFD166" stroke-width="2" fill="none" stroke-linecap="round"/></g>`
  };
