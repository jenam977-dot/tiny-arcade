# Tiny Arcade

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE) [![Play](https://img.shields.io/badge/play-arcade.manasonroads.cv-blue)](https://arcade.manasonroads.cv/)

**Play now: https://arcade.manasonroads.cv/**

Free mini games that run entirely in the browser — **115 original games**,
no install, no account needed to play. Plain HTML + CSS + JavaScript for the
site, with a small Cloudflare Worker + D1 backend for leaderboards and saves.

![Tiny Arcade](img/share/home.png)

## Highlights

- **115 games** across arcade, puzzle, rhythm, word, driving and strategy —
  from Snake, Brick Breaker, Fruit Slice and Memory Match to originals like
  Relight Bay (storm-night driving), Span Craft (bridge building),
  Sigil Climb (card-duel climb) and Bento Belt (sushi belt).
- **Leaderboards and cloud saves** — scores post to the `tiny-arcade-api`
  Worker (`backend/worker/`); `GET /api/health` reports service status.
- **Search, category filters, favourites and recently played** on the home
  page; dark/light theme; mobile-first layout with touch controls.
- **Offline support** via a service worker (`sw.js`) and installable PWA
  manifest (`manifest.webmanifest`).
- **No build step, no dependencies** for the site itself. Game artwork is
  drawn for this site; no copied assets.

## Repository layout

| Path | What it is |
|---|---|
| `index.html` | Home page: game grid, search, filters |
| `games/` | One page per game (105 pages) |
| `js/` | Game logic and shared arcade behaviour |
| `extra/` | "More Games" single-page app (10 games) |
| `backend/worker/` | Leaderboard/save API (Cloudflare Worker + D1) |
| `wrangler.toml` | Root Worker config mirroring `backend/worker/`, used by Cloudflare Workers Builds previews |
| `tools/` | Page/share-image/check scripts used by the maintainer |
| `about.html`, `privacy.html`, `terms.html`, `contact.html` | Site pages |

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000/
```

The leaderboard API is optional for local play; games keep best scores in the
visitor's own browser (`localStorage`) when it is unreachable.

## Maintenance

Tiny Arcade is actively maintained by its primary maintainer,
[@jenam977-dot](https://github.com/jenam977-dot): new game sets, fixes and
site improvements land through pull requests, and releases are recorded in
[CHANGELOG.md](CHANGELOG.md). December 2026 brought four 10-game sets
(75 → 85 → 95 → 105 → 115 games), the Relight Bay rework, two quality passes
over the weakest games (PRs #25 and #26) and an updated privacy page (PR #28).

- Report a bug or suggest a game: open an issue (templates provided).
- Security reports: see [SECURITY.md](SECURITY.md).
- Contributing: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Add a game

1. Write `js/<game>.js` (plain JS, no dependencies; guard `localStorage`
   with try/catch; support touch; include pause via the `pauseBtn` /
   `pauseOverlay` / `resumeBtn` / `pauseRestartBtn` ids).
2. Write `games/<game>.html` following the existing shells (same nav, HUD,
   overlays, footer; unique `<title>` and meta description;
   `data-game="<slug>"` on `<main>`).
3. Add an entry to `js/games-data.js`, a card to `index.html` and a URL to
   `sitemap.xml`.
4. Syntax-check with `node --check js/<game>.js`, then play-test in a
   browser at phone and desktop sizes before opening a pull request.

## Deploy

GitHub Pages from `main` (root folder) with custom domain
`arcade.manasonroads.cv` (`CNAME` file). The leaderboard Worker deploys from
`backend/worker/`; the root `wrangler.toml` mirrors that config for
Cloudflare Workers Builds previews, which run from the repo root — keep the
two files in sync. Previews pass since the dashboard preview-command fix
(PR #20, issue #17 closed). Note: previews use the same D1 database as the
live site, so a preview Worker can write to the live leaderboard; a separate
preview database would need to be created in Cloudflare first.

## License

MIT — see [LICENSE](LICENSE). Game artwork drawn for this site is
included under the same license unless a file states otherwise.
