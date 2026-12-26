/* Data for the newer games. Each entry becomes games/<slug>.html, a card in
   the "New games" section of index.html, and a sitemap URL.
   Game code lives in js/<slug>.js and uses js/kit.js.
   Each game's page data lives in tools/entries/<slug>.js and exports one object:
   slug, title, tag, tagClass, category, v (cache version), flagship (optional),
   desc (card text), meta (page description), intro (start screen, HTML),
   hint (controls line), modes (true for Endless + Today's run), stats
   ([{id,label,init}] extra HUD boxes), controls (optional HTML buttons under the
   canvas), howIntro, how (list of HTML lines), art (SVG inner markup, 400x225).
   ORDER sets the order of cards on the home page. */
'use strict';
const ORDER = [
  'nova-rush', 'cave-glider', 'beat-lanes', 'chain-pop', 'sky-hopper',
  'ricochet', 'putt-planet', 'rail-switch', 'pipe-spin', 'sum-grid',
  'hoop-arc', 'net-guard', 'tower-pulse', 'hex-claim', 'beat-hop', 'odd-glow', 'crate-glow', 'ore-drift', 'line-loose', 'core-guard',
  'hurdle-dash', 'pin-curve', 'spin-match', 'light-bounce', 'ice-slide', 'dice-rows', 'drum-ring', 'dash-link', 'kite-drift', 'rope-swing',
  'rally-volley', 'arrow-wind', 'count-flash', 'tide-fill', 'gear-link', 'port-trader', 'pulse-copy', 'grid-dodge', 'bloom-tap', 'tube-run',
  'slope-ski', 'sky-vault', 'scale-sense', 'key-slide', 'lamp-grid', 'tile-tactics', 'ribbon-beat', 'trap-line', 'pond-cast', 'planet-hop',
  'stone-slide', 'drift-loop', 'beat-stones', 'garden-plot', 'trace-back', 'ring-sort', 'orbit-dock', 'market-stall', 'lantern-float', 'sonar-dive',
  'star-pinball', 'wave-ride', 'parry-blade', 'skip-rope', 'flip-cakes', 'shadow-fit', 'code-crack', 'isle-tiles', 'wisp-herd', 'spark-show',
  'span-craft', 'topple-path', 'rune-deck', 'lander-hop', 'wall-climb', 'puck-duel', 'word-ladder', 'hive-run', 'baton-beat', 'belt-bento',
  'clue-sweep', 'pixel-logic', 'juggle-act', 'orb-shot', 'cue-break', 'sneak-steps', 'lane-siege', 'scoop-stack', 'boomerang-arc', 'tilt-maze',
  'mortar-lob', 'peak-cards', 'word-wheel', 'pair-pile', 'drop-four', 'snow-roll', 'tangram-fit', 'junction-lights', 'trick-bike', 'twin-scenes'
];
module.exports = ORDER.map(slug => {
  const e = require('./entries/' + slug + '.js');
  if (e.slug !== slug) throw new Error('entry slug mismatch: ' + slug);
  return e;
});
