# Changelog

All notable changes to Tiny Arcade are recorded here. Dates are when the
change merged to `main` and went live at https://arcade.manasonroads.cv/.

## 2026-12-26

- Set 10, the last of the 100 new games: Hill Lob, Card Ridge, Letter Bloom,
  Pair Pile, Glowstack, Snowball Yard, Shard Shape, Crossing Glow, Dune Flip,
  Twin Scenes. **115 games in all** (PR #23).
- The "touch to begin" pill and the first-runs controls tip no longer cover
  a game's own hints, goal cards or HUD text, at phone and desktop sizes.
  The kit gained optional `waitAt`, `coachAt`, `coachWidth`, `coachDelay`,
  `coachIn` and `coach: false` settings; about 85 games use them (PR #23).
- Set 9: 10 new original games — Fog Reef, Lumigrid, Spotlight Juggle,
  Orb Reef, Cue Spark, Sneak Steps, Lane Tussle, Scoop Sway, Glowrang,
  Tumbleturn. **105 games in all** (PR #18).
- Maintainer documentation: rewritten README (live link, features,
  contribution and maintenance notes), this changelog, CONTRIBUTING,
  SECURITY and issue/pull-request templates.
- MIT license and README badges added (PR #16).
- Root `wrangler.toml` added, mirroring `backend/worker/wrangler.toml`, for
  Cloudflare Workers Builds preview deploys, which run from the repo root.
  This did not fix previews: the Workers Builds check still failed on
  PR #15 and #16. Root cause found 2026-12-26: the dashboard preview
  command was `npx wrangler versions upload`; corrected to
  `npx wrangler preview` (root directory `backend/worker`).
  This PR verifies the preview build; tracked in issue #17. The live
  site was unaffected throughout.

## 2026-12-25

- Set 8: 10 new original games — Span Craft, Topple Path, Sigil Climb,
  Moonpad Hop, Gecko Spire, Puck Crown, Rung Shift, Pollen Post,
  Baton Beat, Bento Belt. **95 games in all** (PR #14).
- Set 7: 10 new original games — Nova Gate, Curl Chaser, Parry Blade,
  Rope Rhyme, Griddle Glow, Lamp Cast and more. **85 games in all**
  (PR #13).
- Relight Bay: Vice Streets reworked into an original storm-night driving
  game (PR #11), plus a clear message when the browser has 3D graphics
  off (PR #12).

## 2026-12-14

- Leaderboard backend live: `tiny-arcade-api` Cloudflare Worker + D1
  database, with score, leaderboard, best-score and save endpoints.
  Verified end to end (`/api/health` ok, test score ranked).

## 2026-11-13

- Tiny Arcade launched: free browser mini games (Fruit Slice, Snake,
  Brick Breaker, Memory Match), plus the `extra/` More Games app with
  10 further games. Search, category filters, favourites, recently
  played, dark/light theme, custom domain arcade.manasonroads.cv.
