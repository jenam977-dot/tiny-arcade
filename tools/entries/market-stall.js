'use strict';
// Page data for Market Stall. See tools/new-games.js for the fields.
// Categories for js/games-data.js: cats ['strategy', 'brain'] (strategy first).
module.exports = {
    slug: 'market-stall', title: 'Market Stall', tag: 'Strategy', tagClass: '', category: 'strategy', cats: ['strategy', 'brain'], v: '20261212-b6',
    desc: 'Run a night-market food stall: buy ingredients before they spoil, price three dishes, and keep the crowd happy to beat the rent.',
    meta: 'Market Stall: a night-market food stall game. Buy ingredients that spoil in two days, set prices for noodles, skewers and dumplings, read the weather and the day\'s event, earn reputation with fair prices and pay the rising weekly rent. Free in your browser.',
    intro: 'Each morning, buy <strong>packs of ingredients</strong> and set a <strong>price</strong> for each dish. Then open the stall and watch the evening: customers buy or walk away. Fair prices build <strong>reputation</strong> and bigger crowds. Pay the rent every Sunday.',
    hint: 'Phone or mouse: tap + and − to set prices and buy packs, then Open stall. Keys: arrows pick a dish and set its price, E / Q buy or drop a pack, Space opens.',
    modes: true,
    stats: [{ id: 'day', label: 'Day', init: 'Mon 1/7' }, { id: 'cash', label: 'Cash', init: '$70' }],
    howIntro: 'You run a little food stall at a night market. Every day has a morning, where you plan, and a short evening, where customers come to the counter. Your score is your total takings at the counter.',
    how: [
      '<strong>Buy packs:</strong> each pack makes 4 portions of one dish. Pack prices change a little every morning. Leftovers keep one more day, then spoil, so do not overbuy.',
      '<strong>Set prices:</strong> every dish shows its fair price. Customers each have their own budget, and their mood (green smile, blue straight face, pink frown) shows how much they will spend. Ask too much and they walk away.',
      '<strong>Reputation:</strong> selling at a fair price or below earns reputation, and reputation brings more customers. Prices far above fair lose it, and so do sold-out dishes and long queues.',
      '<strong>Events:</strong> the event card shows tonight and tomorrow. Rain thins the crowd but sells noodles, a festival brings a big crowd with money, a rival stall undercuts one dish, a market glut makes one pack cheap, and a food critic rewards a fair price.',
      '<strong>Cook:</strong> one cook makes 22 dishes a night. Customers after that are turned away.',
      '<strong>Upgrades:</strong> a lamp and a neon sign bring bigger crowds, an awning keeps people coming in the rain, and a second cook makes 18 more dishes for a $10 wage each night.',
      '<strong>Rent:</strong> due every Sunday night. It starts at $200 and in Endless it doubles every week, so save up: when you cannot pay, you are evicted.',
      '<strong>Keyboard:</strong> <kbd>↑</kbd> <kbd>↓</kbd> pick a dish, <kbd>←</kbd> <kbd>→</kbd> change its price, <kbd>E</kbd> / <kbd>Q</kbd> buy or drop a pack, <kbd>L</kbd> <kbd>R</kbd> <kbd>C</kbd> <kbd>N</kbd> buy the lamp, awning, cook or sign, <kbd>Space</kbd> opens the stall, speeds up the evening and goes to the next day.',
      '<strong>Today\'s run</strong> is one week with the same weather, events and market prices for everyone today.'
    ],
    art: `<defs><linearGradient id="art-market-stall-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0f2a"/><stop offset="0.62" stop-color="#171b3d"/><stop offset="1" stop-color="#080A12"/></linearGradient>
<radialGradient id="art-market-stall-lamp"><stop offset="0" stop-color="#FFD166" stop-opacity="0.6"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-market-stall-neon"><stop offset="0" stop-color="#F472B6" stop-opacity="0.45"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<linearGradient id="art-market-stall-counter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2f6e"/><stop offset="1" stop-color="#1d1838"/></linearGradient>
<clipPath id="art-market-stall-roof"><path d="M92 92 L112 58 L288 58 L308 92 Z"/></clipPath></defs>
<rect width="400" height="225" fill="url(#art-market-stall-sky)"/>
<g fill="#121831"><rect x="0" y="80" width="46" height="90"/><rect x="48" y="60" width="38" height="110"/><rect x="318" y="66" width="44" height="104"/><rect x="364" y="88" width="40" height="82"/></g>
<g fill="#FFD166" fill-opacity="0.45"><rect x="10" y="94" width="5" height="7"/><rect x="26" y="112" width="5" height="7"/><rect x="58" y="76" width="5" height="7"/><rect x="70" y="100" width="5" height="7"/><rect x="330" y="84" width="5" height="7"/><rect x="346" y="110" width="5" height="7"/><rect x="376" y="102" width="5" height="7"/></g>
<circle cx="352" cy="30" r="13" fill="#e8ecff"/><circle cx="358" cy="26" r="11" fill="#0d0f2a"/>
<path d="M0 26 Q200 64 400 26" fill="none" stroke="#c8c8ff" stroke-opacity="0.3"/>
<g><circle cx="40" cy="33" r="3.5" fill="#FFD166"/><circle cx="90" cy="41" r="3.5" fill="#F472B6"/><circle cx="140" cy="46" r="3.5" fill="#35D9F2"/><circle cx="200" cy="47" r="3.5" fill="#A3E635"/><circle cx="260" cy="46" r="3.5" fill="#8B5CF6"/><circle cx="310" cy="41" r="3.5" fill="#FFD166"/><circle cx="360" cy="33" r="3.5" fill="#F472B6"/></g>
<rect x="0" y="170" width="400" height="55" fill="#0e1124"/><path d="M0 170H400" stroke="#8B5CF6" stroke-opacity="0.35" stroke-width="2"/>
<circle cx="200" cy="40" r="80" fill="url(#art-market-stall-neon)"/>
<text x="200" y="47" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="22" fill="#ffe4f3" letter-spacing="1">NIGHT EATS</text>
<rect x="104" y="92" width="6" height="80" fill="#2a2350"/><rect x="290" y="92" width="6" height="80" fill="#2a2350"/>
<g clip-path="url(#art-market-stall-roof)"><rect x="92" y="56" width="216" height="40" fill="#3b2a7a"/><g fill="#F472B6"><rect x="92" y="56" width="27" height="40"/><rect x="146" y="56" width="27" height="40"/><rect x="200" y="56" width="27" height="40"/><rect x="254" y="56" width="27" height="40"/></g></g>
<g><path d="M92 92 a13.5 13.5 0 0 0 27 0z" fill="#F472B6"/><path d="M119 92 a13.5 13.5 0 0 0 27 0z" fill="#3b2a7a"/><path d="M146 92 a13.5 13.5 0 0 0 27 0z" fill="#F472B6"/><path d="M173 92 a13.5 13.5 0 0 0 27 0z" fill="#3b2a7a"/><path d="M200 92 a13.5 13.5 0 0 0 27 0z" fill="#F472B6"/><path d="M227 92 a13.5 13.5 0 0 0 27 0z" fill="#3b2a7a"/><path d="M254 92 a13.5 13.5 0 0 0 27 0z" fill="#F472B6"/><path d="M281 92 a13.5 13.5 0 0 0 27 0z" fill="#3b2a7a"/></g>
<circle cx="118" cy="118" r="60" fill="url(#art-market-stall-lamp)"/><circle cx="118" cy="118" r="6" fill="#fff3c4"/>
<rect x="152" y="108" width="34" height="34" rx="10" fill="#e8ecff"/><circle cx="169" cy="100" r="10" fill="#f2c9a0"/><path d="M160 92 a9 9 0 0 1 18 0z" fill="#fff"/>
<rect x="96" y="140" width="208" height="44" rx="6" fill="url(#art-market-stall-counter)"/><path d="M96 141H304" stroke="#8B5CF6" stroke-width="2"/>
<g stroke-linecap="round" stroke-width="2.4" fill-opacity="0.25"><path d="M206 128 h24 a12 12 0 0 1 -24 0z" stroke="#FFD166" fill="#FFD166"/><path d="M212 122 q2 -6 0 -10 M222 122 q2 -6 0 -10" stroke="#ffffff" stroke-opacity="0.6" fill="none"/>
<path d="M240 134 L266 108" stroke="#d9c7a1"/><circle cx="246" cy="128" r="4.5" stroke="#F472B6" fill="#F472B6"/><circle cx="253" cy="121" r="4.5" stroke="#F472B6" fill="#F472B6"/><circle cx="260" cy="114" r="4.5" stroke="#F472B6" fill="#F472B6"/>
<path d="M272 134 q0 -12 9 -12 q9 0 9 12z" stroke="#35D9F2" fill="#35D9F2"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle" font-size="14" fill="#fff"><text x="130" y="168">$6</text><text x="200" y="168">$9</text><text x="270" y="168">$12</text></g>
<g><rect x="30" y="160" width="24" height="34" rx="9" fill="#4D8DFF"/><circle cx="42" cy="149" r="10" fill="#f2d3b3" stroke="#A3E635" stroke-width="2.2"/><path d="M37 151 a5 5 0 0 0 10 0" stroke="#1c1f33" stroke-width="1.8" fill="none"/>
<rect x="340" y="162" width="24" height="34" rx="9" fill="#8B5CF6"/><circle cx="352" cy="151" r="10" fill="#f2d3b3" stroke="#F472B6" stroke-width="2.2"/><path d="M347 157 a5 5 0 0 1 10 0" stroke="#1c1f33" stroke-width="1.8" fill="none"/>
<rect x="322" y="112" width="44" height="28" rx="8" fill="#080A12" stroke="#F472B6" stroke-width="2"/><path d="M332 118 L356 134" stroke="#F472B6" stroke-width="3"/></g>
<g font-family="system-ui,sans-serif" font-weight="900" font-size="15" fill="#FFD166" text-anchor="middle"><text x="62" y="128">+$9</text></g>
<g fill="#FFD166"><circle cx="78" cy="214" r="5"/><circle cx="96" cy="210" r="4"/></g>`
};
