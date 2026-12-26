# Security Policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Contact the
maintainer privately through the site contact page
(https://arcade.manasonroads.cv/contact.html) with:

- what you found and where (page or API endpoint),
- steps to reproduce,
- what data or behaviour it affects.

You will get an acknowledgement, and fixes are prioritised over feature
work. Please give the maintainer a reasonable window to fix the issue
before disclosing it publicly.

## Scope

- The static site at arcade.manasonroads.cv
- The leaderboard/save API (`tiny-arcade-api` Worker, `backend/worker/`)

Scores and saves are keyed by a player-chosen ID; please do not attempt to
access, alter or delete other players' data while testing. Report it
instead.
