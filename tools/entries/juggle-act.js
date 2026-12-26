'use strict';
// Page data for Spotlight Juggle. See tools/new-games.js for the fields.
module.exports = {
  slug: 'juggle-act', title: 'Spotlight Juggle', tag: 'Arcade', tagClass: '', category: 'arcade', cats: ['arcade', 'casual'], v: '20261226-b9',
  desc: 'Juggle balls, rings, clubs and a flaming torch in a neon circus: tap each hand in time and keep everything up.',
  meta: 'Spotlight Juggle: a one-tap juggling game in a neon circus. Tap the side where each ball lands to toss it to the other hand; a later tap throws higher for more points. Eight acts add rings, clubs, crowd requests, a wobbly unicycle and a flaming torch, up to the Grand Finale. Free in your browser.',
  intro: 'Balls fall back toward your two hands. <strong>Tap the side of the screen where one is landing</strong>, as it reaches the hand, and it flies across to the other hand. <strong>The later you tap, the higher the toss</strong> and the more it scores, but too late and it drops. Each act has a toss goal; clear all eight for the Grand Finale.',
  hint: 'Phone: tap the left or right half of the game. Mouse: click the left or right half. Keys: Left and Right arrows (or A and D).',
  modes: true,
  stats: [{ id: 'lvl', label: 'Act', init: '1/8' }],
  howIntro: 'You are the juggler under the big top. Everything you toss crosses from one hand to the other, so the act keeps flowing as long as you tap each hand at the right moment.',
  how: [
    '<strong>Toss:</strong> when an object comes down toward a hand, tap that half of the screen (or press that arrow key). It flies over to your other hand.',
    '<strong>Timing sets the height:</strong> the zone around each hand has three bands. An early tap (cyan, LOW) is the safe toss, MID (violet) scores more, and a last-moment tap (gold, HIGH) scores the most. The ring around a falling object shows which band you would get right now.',
    '<strong>Risk:</strong> a high toss falls back faster, so you get a thinner window next time, and a tap past the pink line is too late: the object drops. A drop costs a heart; the stagehand throws it back in.',
    '<strong>Streak:</strong> every 10 tosses without a drop raise your multiplier, up to x5.',
    '<strong>Acts:</strong> Warm-Up, Three-Ball Cascade, Ring Routine, Crowd Pleaser, Club Swing, Unicycle Act, Fire Dance and the Grand Finale. Each adds one new thing with a short note before it starts. Clearing an act gives back a heart.',
    '<strong>Crowd requests:</strong> a starred object should be tossed HIGH on its next catch for a big bonus.',
    '<strong>The torch:</strong> catch it by the handle. Tap while its ring is green; a tap while it is red burns you.',
    '<strong>After the Grand Finale</strong> come Encores in Endless, faster each time. <strong>Today\'s run</strong> gives everyone the same colours, requests and torch spins for the day.'
  ],
  art: `<defs><radialGradient id="art-juggle-act-bg" cx="0.5" cy="0.15" r="0.95"><stop offset="0" stop-color="#2a1a5e"/><stop offset="0.6" stop-color="#111522"/><stop offset="1" stop-color="#080A12"/></radialGradient>
<linearGradient id="art-juggle-act-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD166" stop-opacity="0.35"/><stop offset="1" stop-color="#FFD166" stop-opacity="0.02"/></linearGradient>
<radialGradient id="art-juggle-act-ball" cx="0.35" cy="0.3" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#F472B6"/><stop offset="1" stop-color="#9c2f6c"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-juggle-act-bg)"/>
<g fill="#8B5CF6" fill-opacity="0.12"><path d="M200 -40 L40 225 L90 225Z"/><path d="M200 -40 L150 225 L200 225Z"/><path d="M200 -40 L250 225 L300 225Z"/><path d="M200 -40 L350 225 L400 225Z"/></g>
<path d="M0 26 Q200 70 400 26" fill="none" stroke="#c8d2ff" stroke-opacity="0.25"/>
<g fill="#FFD166"><circle cx="40" cy="36" r="2.5"/><circle cx="110" cy="50" r="2.5"/><circle cx="200" cy="56" r="2.5"/><circle cx="290" cy="50" r="2.5"/><circle cx="360" cy="36" r="2.5"/></g>
<g fill="#35D9F2"><circle cx="75" cy="44" r="2.2"/><circle cx="155" cy="54" r="2.2"/><circle cx="245" cy="54" r="2.2"/><circle cx="325" cy="44" r="2.2"/></g>
<path d="M170 0 L230 0 L262 225 L138 225Z" fill="url(#art-juggle-act-beam)"/>
<path d="M150 165 Q200 40 250 165" fill="none" stroke="#35D9F2" stroke-width="2" stroke-dasharray="4 6" stroke-opacity="0.6"/>
<path d="M150 165 Q175 85 250 165" fill="none" stroke="#FFD166" stroke-width="2" stroke-dasharray="3 7" stroke-opacity="0.45"/>
<ellipse cx="200" cy="214" rx="130" ry="16" fill="#0d1020" stroke="#35D9F2" stroke-width="2.5"/>
<path d="M185 208 L190 182 M215 208 L210 182" stroke="#2b2f5a" stroke-width="7" stroke-linecap="round"/>
<path d="M180 140 L220 140 L211 184 L189 184Z" fill="#6b46e0" stroke="#35D9F2" stroke-width="1.5"/>
<path d="M200 150 l5 7 -5 7 -5 -7z M200 166 l5 7 -5 7 -5 -7z" fill="#FFD166" fill-opacity="0.7"/>
<path d="M176 140 Q200 128 224 140 Q200 148 176 140Z" fill="#F472B6"/>
<path d="M182 143 Q160 170 150 163 M218 143 Q240 170 250 163" fill="none" stroke="#5b3fc4" stroke-width="7" stroke-linecap="round"/>
<circle cx="150" cy="163" r="7" fill="#fff"/><circle cx="250" cy="163" r="7" fill="#fff"/>
<circle cx="200" cy="120" r="13" fill="#f2d3c2"/>
<circle cx="195" cy="118" r="3" fill="#fff"/><circle cx="205" cy="118" r="3" fill="#fff"/><circle cx="196" cy="117" r="1.5" fill="#1a1030"/><circle cx="206" cy="117" r="1.5" fill="#1a1030"/>
<rect x="184" y="104" width="32" height="5" rx="2.5" fill="#18204a"/><rect x="191" y="84" width="18" height="22" rx="2" fill="#18204a" stroke="#8B5CF6"/><rect x="191" y="100" width="18" height="3" fill="#FFD166"/>
<circle cx="200" cy="58" r="22" fill="#F472B6" fill-opacity="0.25"/><circle cx="200" cy="58" r="12" fill="url(#art-juggle-act-ball)"/>
<ellipse cx="148" cy="96" rx="14" ry="8" fill="none" stroke="#A3E635" stroke-width="4.5" transform="rotate(-25 148 96)"/>
<g transform="rotate(35 258 92)"><path d="M258 74 Q266 80 264 92 Q262 100 260 108 L256 108 Q254 100 252 92 Q250 80 258 74Z" fill="#35D9F2"/><rect x="252" y="88" width="12" height="2.5" fill="#fff"/></g>
<g transform="rotate(-20 312 120)"><rect x="309" y="112" width="6" height="28" rx="3" fill="#7a5130"/><circle cx="312" cy="104" r="16" fill="#FF8A3D" fill-opacity="0.3"/><path d="M306 112 Q303 100 312 90 Q321 100 318 112Z" fill="#FF8A3D"/><path d="M309 112 Q308 104 312 98 Q316 104 315 112Z" fill="#FFD166"/></g>
<g fill="#05060d"><circle cx="30" cy="222" r="12"/><circle cx="66" cy="226" r="12"/><circle cx="334" cy="226" r="12"/><circle cx="370" cy="222" r="12"/></g>
<path d="M88 40 l3 6 6 1 -4.5 4 1 6 -5.5-3 -5.5 3 1-6 -4.5-4 6-1z" fill="#FFD166"/>`
};
