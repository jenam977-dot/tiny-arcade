'use strict';
// Page data for Spark Show. See tools/new-games.js for the fields.
module.exports = {
  slug: 'spark-show', title: 'Spark Show', tag: 'Arcade', tagClass: '', category: 'arcade', cats: ['arcade', 'rhythm'], v: '20261225-b7',
  desc: 'Run a fireworks show over a night harbour: tap rockets to burst them, chain them together and burst on the beat.',
  meta: 'Spark Show: a fireworks show game. Rockets rise over a night harbour city; tap to burst them, wait for the peak for more points, set off chains, light the glow markers and burst on the beat through ten shows and a Grand Finale. Free in your browser.',
  intro: 'Rockets rise from the barge. <strong>Tap a rocket</strong> to burst it, and its blast sets off any rocket inside it. The higher it climbs the more it scores, but wait too long and it <strong>fizzles</strong>. Every show has a goal at the top. Fizzles drain the crowd; keep the crowd happy all the way to the Grand Finale.',
  hint: 'Phone or mouse: tap or click a rocket to burst it. Keys: 1 to 5 (or A S D F G) burst the rocket in that tube, Space bursts the highest one.',
  modes: true,
  stats: [{ id: 'show', label: 'Show', init: 1 }, { id: 'crowd', label: 'Crowd', init: '100%' }],
  howIntro: 'You run the fireworks for a harbour festival. Each show asks for something different, and a live synth groove plays the whole time.',
  how: [
    '<strong>Burst:</strong> tap a rocket (anywhere near it is fine). Its blast sets off every rocket inside it, and those set off more: that is a <strong>chain</strong>.',
    '<strong>Height:</strong> a rocket scores more the higher it bursts. When it starts to <strong>glow</strong> near the top, a burst is a <strong>Peak</strong> worth x1.5. Wait too long and it fizzles.',
    '<strong>Crowd:</strong> the bar at the top right is your life. A fizzle or a dud costs crowd, every burst wins a little back, and a cleared show wins back a lot. At zero the crowd goes home.',
    '<strong>Shows:</strong> each of the ten shows has a goal at the top: burst rockets, light the gold <strong>glow markers</strong>, burst on the beat, chain rockets together, three blues in one chain, golds at their peak. Clear it to move on.',
    '<strong>Beat:</strong> from show 3 the tube lamps flash on every beat. A tap on the beat scores x1.5.',
    '<strong>Chains:</strong> rockets launched one after another climb at different heights, but they catch up near the top. Wait for them to line up, then burst the first one. Longer chains score much more.',
    '<strong>New rockets:</strong> the <strong>cluster</strong> throws sparks in every direction, the <strong>ring</strong> makes a huge blast, the slow <strong>gold</strong> is worth four times as much, and the grey <strong>dud</strong> with red stripes must never burst: let it fizzle, it does no harm.',
    '<strong>Grand Finale:</strong> show 10 has three goals at once. Pull it off and the show is a hit, then Encore shows go on and keep getting harder.',
    '<strong>Keyboard:</strong> <kbd>1</kbd> to <kbd>5</kbd> or <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>G</kbd> burst the highest rocket in that tube, <kbd>Space</kbd> bursts the rocket closest to fizzling.',
    '<strong>Today\'s run</strong> gives everyone the same rockets for the day.'
  ],
  art: `<defs><linearGradient id="art-spark-show-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060f"/><stop offset="0.6" stop-color="#121433"/><stop offset="1" stop-color="#2a1640"/></linearGradient>
<radialGradient id="art-spark-show-pink"><stop offset="0" stop-color="#F472B6" stop-opacity="0.55"/><stop offset="1" stop-color="#F472B6" stop-opacity="0"/></radialGradient>
<radialGradient id="art-spark-show-gold"><stop offset="0" stop-color="#FFD166" stop-opacity="0.6"/><stop offset="1" stop-color="#FFD166" stop-opacity="0"/></radialGradient>
<radialGradient id="art-spark-show-blue"><stop offset="0" stop-color="#4D8DFF" stop-opacity="0.5"/><stop offset="1" stop-color="#4D8DFF" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="225" fill="url(#art-spark-show-sky)"/>
<circle cx="150" cy="78" r="80" fill="url(#art-spark-show-pink)"/>
<circle cx="268" cy="60" r="70" fill="url(#art-spark-show-gold)"/>
<circle cx="330" cy="112" r="50" fill="url(#art-spark-show-blue)"/>
<g stroke="#F472B6" stroke-width="2.4" stroke-linecap="round"><path d="M150 78l0-44M150 78l31-31M150 78l44 0M150 78l31 31M150 78l0 44M150 78l-31 31M150 78l-44 0M150 78l-31-31"/></g>
<g stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.8"><path d="M150 78l17-41M150 78l41-17M150 78l41 17M150 78l17 41M150 78l-17 41M150 78l-41 17M150 78l-41-17M150 78l-17-41"/></g>
<g fill="none" stroke="#FFD166" stroke-width="2" stroke-linecap="round"><path d="M268 60c-6 20-12 40-24 62M268 60c6 20 12 40 24 62M268 60c-14 12-30 30-40 52M268 60c14 12 30 30 40 52M268 60c0 24 0 44 0 66"/></g>
<circle cx="330" cy="112" r="34" fill="none" stroke="#4D8DFF" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
<circle cx="330" cy="112" r="20" fill="none" stroke="#35D9F2" stroke-width="2" stroke-opacity="0.7"/>
<g fill="#ffffff"><circle cx="112" cy="40" r="1.6"/><circle cx="190" cy="44" r="1.4"/><circle cx="196" cy="110" r="1.6"/><circle cx="104" cy="112" r="1.3"/><circle cx="232" cy="118" r="1.5"/><circle cx="300" cy="128" r="1.4"/><circle cx="246" cy="28" r="1.2"/><circle cx="360" cy="70" r="1.5"/></g>
<g fill="#FFD166"><circle cx="244" cy="124" r="2"/><circle cx="292" cy="124" r="2"/><circle cx="228" cy="114" r="1.8"/><circle cx="308" cy="114" r="1.8"/><circle cx="268" cy="128" r="2"/></g>
<g transform="translate(70 128)"><circle r="12" fill="none" stroke="#FFD166" stroke-width="2.2"/><path d="M0-8l2.4 5.6 5.6 2.4-5.6 2.4L0 8l-2.4-5.6L-8 0l5.6-2.4z" fill="#FFD166"/></g>
<path d="M70 196 L70 150" stroke="#A3E635" stroke-width="3" stroke-linecap="round" stroke-opacity="0.55"/>
<rect x="66" y="138" width="8" height="14" rx="2" fill="#e9ecff"/><path d="M66 138l4-7 4 7z" fill="#A3E635"/>
<path d="M226 196 L226 166" stroke="#8B5CF6" stroke-width="3" stroke-linecap="round" stroke-opacity="0.55"/>
<rect x="222" y="154" width="8" height="14" rx="2" fill="#e9ecff"/><path d="M222 154l4-7 4 7z" fill="#8B5CF6"/>
<g fill="#121230"><rect x="0" y="176" width="24" height="49"/><rect x="26" y="160" width="18" height="65"/><rect x="104" y="184" width="30" height="41"/><rect x="140" y="170" width="22" height="55"/><rect x="250" y="178" width="26" height="47"/><rect x="280" y="164" width="20" height="61"/><rect x="352" y="150" width="30" height="75"/><rect x="384" y="172" width="16" height="53"/></g>
<path d="M0 196h400" stroke="#1f1d45" stroke-width="4"/><path d="M60 196q60-30 120 0t120 0" fill="none" stroke="#2b2860" stroke-width="2"/>
<g fill="#FFD166" fill-opacity="0.6"><rect x="30" y="168" width="3" height="4"/><rect x="36" y="180" width="3" height="4"/><rect x="146" y="178" width="3" height="4"/><rect x="286" y="172" width="3" height="4"/><rect x="360" y="160" width="3" height="4"/><rect x="370" y="178" width="3" height="4"/></g>
<rect x="0" y="206" width="400" height="19" fill="#0a0b14"/><path d="M0 206h400" stroke="#8B5CF6" stroke-opacity="0.6" stroke-width="1.5"/>
<g fill="#04050a"><circle cx="20" cy="214" r="8"/><circle cx="52" cy="211" r="9"/><circle cx="90" cy="215" r="8"/><circle cx="128" cy="212" r="9"/><circle cx="170" cy="215" r="8"/><circle cx="208" cy="211" r="9"/><circle cx="246" cy="214" r="8"/><circle cx="288" cy="212" r="9"/><circle cx="326" cy="215" r="8"/><circle cx="364" cy="211" r="9"/></g>`
};
