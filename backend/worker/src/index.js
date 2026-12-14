// Tiny Arcade leaderboard + cloud-save API — Cloudflare Worker + D1 (free tier)
// Routes (also work under /api/* prefix):
//   GET  /health
//   POST /score            {game_id|game, player_name, player_id?, score}
//   GET  /leaderboard?game=<id>&limit=10
//   GET  /best?game=<id>   (compat with existing TinyArcadeScores)
//   POST /save             {player_id, game_id|game, data}
//   GET  /save?player_id=&game=
const ALLOWED_ORIGINS = new Set([
  'https://arcade.manasonroads.cv',
  'https://www.arcade.manasonroads.cv',
  'https://manasonroads.cv',
]);
// Generous anti-cheat sanity caps per game; default cap otherwise.
const SCORE_CAPS = {
  snake: 100000, 'fruit-slice': 100000, breaker: 1000000, memory: 10000,
  'vice-streets': 100000000,
};
const DEFAULT_CAP = 10000000;
// Games where a lower number is better (e.g. moves).
const LOWER_BETTER = new Set(['memory']);
const GAME_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const PLAYER_RE = /^[A-Za-z0-9_-]{6,64}$/;
const MAX_SAVE_BYTES = 16384;

// Basic per-isolate rate limit: 30 writes / 10 reads-per-sec bursts per IP.
const buckets = new Map();
function rateLimited(ip, kind) {
  const now = Date.now();
  const key = ip + ':' + kind;
  const limit = kind === 'write' ? 30 : 120;
  const windowMs = 60000;
  let b = buckets.get(key);
  if (!b || now - b.start > windowMs) { b = { start: now, count: 0 }; buckets.set(key, b); }
  b.count++;
  if (buckets.size > 5000) buckets.clear();
  return b.count > limit;
}

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id TEXT NOT NULL,
      player_name TEXT NOT NULL,
      player_id TEXT,
      score INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_scores_game_score ON scores(game_id, score DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS saves (
      player_id TEXT NOT NULL,
      game_id TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (player_id, game_id)
    )`),
  ]);
  schemaReady = true;
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : 'https://arcade.manasonroads.cv';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function json(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(request) },
  });
}
function sanitizeName(raw) {
  let name = String(raw == null ? '' : raw).replace(/<[^>]*>/g, '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!name) name = 'Player';
  return name;
}
async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_SAVE_BYTES + 4096) throw new Error('payload_too_large');
  return JSON.parse(text || '{}');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let path = url.pathname.replace(/\/+$/, '') || '/';
    if (path.startsWith('/api/')) path = path.slice(4);
    else if (path === '/api') path = '/';
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (path === '/' || path === '/health') {
      return json(request, { ok: true, service: 'tiny-arcade-api', endpoints: ['POST /score', 'GET /leaderboard?game=&limit=', 'GET /best?game=', 'POST /save', 'GET /save?player_id=&game='] });
    }
    if (!env.DB) return json(request, { ok: false, error: 'db_not_bound' }, 500);
    try { await ensureSchema(env.DB); } catch (e) { return json(request, { ok: false, error: 'db_error' }, 500); }

    try {
      if (path === '/score' && request.method === 'POST') {
        if (rateLimited(ip, 'write')) return json(request, { ok: false, error: 'rate_limited' }, 429);
        const body = await readJson(request);
        const game = String(body.game_id || body.game || '').toLowerCase();
        const score = Math.floor(Number(body.score));
        if (!GAME_RE.test(game)) return json(request, { ok: false, error: 'invalid_game' }, 400);
        if (!Number.isFinite(score) || score < 0) return json(request, { ok: false, error: 'invalid_score' }, 400);
        const cap = SCORE_CAPS[game] || DEFAULT_CAP;
        if (score > cap) return json(request, { ok: false, error: 'score_over_cap', cap }, 400);
        const name = sanitizeName(body.player_name || body.name);
        const playerId = PLAYER_RE.test(String(body.player_id || '')) ? String(body.player_id) : null;
        await env.DB.prepare('INSERT INTO scores (game_id, player_name, player_id, score) VALUES (?, ?, ?, ?)')
          .bind(game, name, playerId, score).run();
        const order = LOWER_BETTER.has(game) ? 'ASC' : 'DESC';
        const best = await env.DB.prepare(`SELECT score FROM scores WHERE game_id = ? ORDER BY score ${order} LIMIT 1`).bind(game).first();
        const rankRow = await env.DB.prepare(
          `SELECT COUNT(*) AS c FROM scores WHERE game_id = ? AND score ${LOWER_BETTER.has(game) ? '<' : '>'} ?`
        ).bind(game, score).first();
        return json(request, { ok: true, game, score, best: best ? best.score : score, rank: (rankRow ? rankRow.c : 0) + 1 });
      }

      if (path === '/leaderboard' && request.method === 'GET') {
        if (rateLimited(ip, 'read')) return json(request, { ok: false, error: 'rate_limited' }, 429);
        const game = String(url.searchParams.get('game') || '').toLowerCase();
        if (!GAME_RE.test(game)) return json(request, { ok: false, error: 'invalid_game' }, 400);
        let limit = parseInt(url.searchParams.get('limit') || '10', 10);
        if (!Number.isFinite(limit)) limit = 10;
        limit = Math.min(50, Math.max(1, limit));
        const order = LOWER_BETTER.has(game) ? 'ASC' : 'DESC';
        // Best score per player name, then rank.
        const agg = LOWER_BETTER.has(game) ? 'MIN(score)' : 'MAX(score)';
        const { results } = await env.DB.prepare(
          `SELECT player_name, ${agg} AS score, MAX(created_at) AS created_at
           FROM scores WHERE game_id = ? GROUP BY player_name
           ORDER BY score ${order} LIMIT ?`
        ).bind(game, limit).all();
        return json(request, { ok: true, game, leaderboard: (results || []).map((r, i) => ({ rank: i + 1, player_name: r.player_name, score: r.score, created_at: r.created_at })) });
      }

      if (path === '/best' && request.method === 'GET') {
        const game = String(url.searchParams.get('game') || '').toLowerCase();
        if (!GAME_RE.test(game)) return json(request, { ok: false, error: 'invalid_game' }, 400);
        const order = LOWER_BETTER.has(game) ? 'ASC' : 'DESC';
        const row = await env.DB.prepare(`SELECT score FROM scores WHERE game_id = ? ORDER BY score ${order} LIMIT 1`).bind(game).first();
        return json(request, { ok: true, game, best: row ? row.score : null });
      }

      if (path === '/save' && request.method === 'POST') {
        if (rateLimited(ip, 'write')) return json(request, { ok: false, error: 'rate_limited' }, 429);
        const body = await readJson(request);
        const game = String(body.game_id || body.game || '').toLowerCase();
        const playerId = String(body.player_id || '');
        if (!GAME_RE.test(game)) return json(request, { ok: false, error: 'invalid_game' }, 400);
        if (!PLAYER_RE.test(playerId)) return json(request, { ok: false, error: 'invalid_player_id' }, 400);
        if (body.data === undefined) return json(request, { ok: false, error: 'missing_data' }, 400);
        const data = JSON.stringify(body.data);
        if (data.length > MAX_SAVE_BYTES) return json(request, { ok: false, error: 'save_too_large', max_bytes: MAX_SAVE_BYTES }, 400);
        await env.DB.prepare(
          `INSERT INTO saves (player_id, game_id, data, updated_at) VALUES (?, ?, ?, datetime('now'))
           ON CONFLICT(player_id, game_id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`
        ).bind(playerId, game, data).run();
        return json(request, { ok: true, game, saved: true });
      }

      if (path === '/save' && request.method === 'GET') {
        if (rateLimited(ip, 'read')) return json(request, { ok: false, error: 'rate_limited' }, 429);
        const game = String(url.searchParams.get('game') || '').toLowerCase();
        const playerId = String(url.searchParams.get('player_id') || '');
        if (!GAME_RE.test(game)) return json(request, { ok: false, error: 'invalid_game' }, 400);
        if (!PLAYER_RE.test(playerId)) return json(request, { ok: false, error: 'invalid_player_id' }, 400);
        const row = await env.DB.prepare('SELECT data, updated_at FROM saves WHERE player_id = ? AND game_id = ?')
          .bind(playerId, game).first();
        if (!row) return json(request, { ok: true, game, data: null });
        let data = null;
        try { data = JSON.parse(row.data); } catch (e) { data = null; }
        return json(request, { ok: true, game, data, updated_at: row.updated_at });
      }

      return json(request, { ok: false, error: 'not_found' }, 404);
    } catch (e) {
      const msg = e && e.message === 'payload_too_large' ? 'payload_too_large' : 'bad_request';
      return json(request, { ok: false, error: msg }, 400);
    }
  },
};
