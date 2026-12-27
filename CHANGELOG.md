# Changelog

All notable changes to Tiny Arcade are recorded here. Dates are when the
change merged to `main` and went live at https://arcade.manasonroads.cv/.

## 2026-12-27

- Repo tidy (PR #29): the home page share image says 115 games (it said
  24), the README shows it and matches the current setup (previews fixed,
  issue #17 closed, games-data.js step, recent work), and a `.gitignore`.
- Privacy page and About page now say the site uses Google AdSense, with
  the disclosures Google asks for, and the score, leaderboard and storage
  lines match what the site does (PR #28).

## 2026-12-26

- Memory Match's leaderboard ranks fewest moves on the Classic 16 board again
  (posted when board 2 is cleared without a Peek), instead of run points,
  which the server ranks lower-is-better and caps (PR #27).
- Quality pass, part 2 (PR #26): Sky Hopper (six stages from Dusk to the
  stars, fireflies catch early falls), Ore Drift (fuel pressure, a close-range
  beam, the Motherlode boss), Hoop Arc (a rooftop court, seven stages to
  Rooftop Champion), Beat Stones (an animated river, six songs and a finale),
  Trap Line (eight waves and the Warden), Sonar Dive (named depths to the sea
  floor), Garden Plot (a gentler curve and a Show Garden ending), Ring Sort
  (new rules after level 15 and a final level).
- Quality pass after an audit of every older game (PR #25):
  - Home page leads with 16 top picks; "Surprise me" favours them; the
    explorer's first sort is "Top picks first", with a new "Newest first".
  - Kit games suggest two games to play next on the game-over card, and a
    first run says "First score saved" instead of "New best!".
  - Rebuilt in depth: Memory Match (now on the kit, six boards to the Vault),
    Sky Vault (meets, pole choice, a rival), Rope Swing (seven canyon stages).
  - Reworked: Ribbon Beat (a five-song set), Stone Slide (matches and a final),
    Kite Drift (legs to the City Gate, fills a phone), Dash Link (ten goal
    levels), Port Trader (a phone-sized screen with a guided first trade),
    Odd Glow (chapters), Net Guard (stages to a cup final), Market Stall
    (a winnable four-week season), Lantern Float (night to dawn).
  - Fairer first minutes in Ice Slide, Gear Link, Spin Match, Count Flash,
    Core Guard, Slope Ski, Planet Hop, Tube Run, Grid Dodge, Lamp Grid,
    Bloom Tap, Line Loose, Orbit Dock, Sky Hopper and Rail Rush.
  - Fixes: Pipe Spin's early bonus is paid only when the flow succeeds;
    Ricochet text overflow; Crate Glow move count; Hex Claim hint placement.
  - The ten extra games wait behind a "Tap to start" card, name how a round
    ended, and ramp up properly.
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
