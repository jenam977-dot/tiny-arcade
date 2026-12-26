# Contributing to Tiny Arcade

Thanks for helping improve Tiny Arcade (https://arcade.manasonroads.cv/).
The maintainer reviews every issue and pull request.

## Before you start

- Search existing issues and pull requests first — duplicates get closed.
- For a new game or a bigger change, open an issue first so we agree on the
  idea before you build it.
- Original work only: no copied games, artwork, music or text from other
  creators.

## Making a change

1. Fork the repo and branch from `main`.
2. Keep the change small and single-purpose.
3. Site code is plain HTML/CSS/JavaScript — no build step, no new
   dependencies. Guard `localStorage` with try/catch and support touch.
4. Syntax-check changed JavaScript: `node --check js/<game>.js`.
5. Play-test in a browser at a phone size (about 420×860) and a desktop
   size (about 1280×800). Check pause/resume and game-over flows.
6. If you add a game, follow "Add a game" in the README (page, card,
   sitemap entry) and update the game count where it appears.
7. Add a line to `CHANGELOG.md` under an "Unreleased" heading.

## Pull requests

- Use the pull-request template: what changed, why, and how you tested it.
- One topic per pull request; unrelated fixes go in separate PRs.
- Screenshots or a short clip help for visual changes.

## Reporting bugs

Use the bug-report issue template: game name, device/browser, what you
expected, what happened, and steps to reproduce. A screenshot helps.

## Code of conduct

Be kind and constructive. Harassment, spam and fake engagement (including
fake stars or scores) are not welcome and will be removed.
