# Tiny Arcade leaderboard + cloud-save backend

Cloudflare Worker + D1, free tier. Frontend: `js/leaderboard.js` (loaded by
`js/arcade.js`), API base `https://arcade.manasonroads.cv/api`.

Endpoints: `POST /score`, `GET /leaderboard?game=&limit=`, `GET /best?game=`,
`POST /save`, `GET /save?player_id=&game=`, `GET /health` (all also under `/api/*`).

## Deploy (one-time, Cloudflare dashboard or wrangler)
1. Workers & Pages → D1 → create database `tiny-arcade`.
2. Create Worker `tiny-arcade-api`, paste `worker/src/index.js`.
3. Worker Settings → Bindings → add D1 binding `DB` → `tiny-arcade`.
   (Tables auto-create on first request; `worker/schema.sql` is the same DDL.)
4. Worker Settings → Domains & Routes → add route
   `arcade.manasonroads.cv/api/*` (zone manasonroads.cv).
5. Verify: `curl https://arcade.manasonroads.cv/api/health`

Or with wrangler: fill `database_id` in `worker/wrangler.toml`, uncomment the
route, `wrangler deploy`.

Free-tier limits (Workers Free + D1 Free): 100k Worker requests/day,
D1 5M rows read/day, 100k rows written/day, 5 GB storage. Startup credits
(if approved) would raise these ceilings; Workers AI / AI Gateway are not
covered by credits for new startups.
