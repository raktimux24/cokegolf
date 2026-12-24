import {
  HOLE_BY_ID,
  MAX_HOLE_STROKES,
  calculateHolePoints,
  getDailySprintHoleIds,
  getSecondsUntilNextUtcMidnight,
  getUtcDateString,
} from './shared/course-data.js';
import { lookCode, parseLook } from './shared/looks.js';

const MAX_GHOST_KEYFRAMES = 450;
const RATE_LIMIT_WINDOW_SEC = 3600;
const RATE_LIMIT_MAX_RUNS = 200; // Phones on one mobile network can share an address
const RATE_LIMIT_MAX_SAVES = 1500; // Every finished hole of every round
const RATE_LIMIT_MAX_SHARES = 90;
// Marks a round still being played, or left early. The database only allows 'completed', 'water' and
// 'oob' here, and 'oob' is free because leaving the course no longer ends a round
const UNFINISHED = 'oob';
const MAX_WATCHED_GHOSTS = 50;
const ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function sanitizeNickname(raw) {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (clean.length < 3 || clean.length > 12) return null;
  if (!/^[A-Za-z0-9 _-]+$/.test(clean)) return null;
  return clean;
}

function validateKeyframes(raw) {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > MAX_GHOST_KEYFRAMES) {
    return null;
  }
  let prevT = -1;
  const clean = [];
  for (const pt of raw) {
    if (!Array.isArray(pt) || pt.length !== 4) return null;
    const [t, x, y, z] = pt;
    if (
      !Number.isFinite(t) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z)
    ) {
      return null;
    }
    if (t < prevT || t < 0 || t > 600000) return null;
    if (Math.abs(x) > 15 || Math.abs(z) > 15 || y < -2 || y > 6) return null;
    prevT = t;
    clean.push([Math.round(t), Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Math.round(z * 1000) / 1000]);
  }
  return clean;
}

async function hashIp(ip) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip || 'unknown'));
  return Array.from(new Uint8Array(buf))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function checkRateLimit(db, key, maxPerWindow) {
  const ipHash = await hashIp(key);
  const nowSec = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare('SELECT window_start, count FROM rate_limits WHERE ip_hash = ?')
    .bind(ipHash)
    .first();

  if (!row || nowSec - row.window_start >= RATE_LIMIT_WINDOW_SEC) {
    await db
      .prepare(
        'INSERT INTO rate_limits (ip_hash, window_start, count) VALUES (?, ?, 1) ON CONFLICT(ip_hash) DO UPDATE SET window_start = excluded.window_start, count = 1'
      )
      .bind(ipHash, nowSec)
      .run();
    return true;
  }

  if (row.count >= maxPerWindow) {
    return false;
  }

  await db
    .prepare('UPDATE rate_limits SET count = count + 1 WHERE ip_hash = ?')
    .bind(ipHash)
    .run();
  return true;
}

async function handleGetDaily(env) {
  const today = getUtcDateString();
  const holeIds = getDailySprintHoleIds(today);
  const holes = holeIds.map((id) => HOLE_BY_ID.get(id));
  const resetsInSeconds = getSecondsUntilNextUtcMidnight();

  const leader = await env.DB.prepare(
    `SELECT id, nickname, holes_completed, total_strokes, total_points
     FROM runs
     WHERE mode = 'daily' AND daily_date = ?
     ORDER BY total_points DESC, holes_completed DESC, total_strokes ASC, created_at ASC
     LIMIT 1`
  )
    .bind(today)
    .first();

  return jsonResponse({
    date: today,
    holeIds,
    holes,
    resetsInSeconds,
    topRun: leader || null,
  });
}

async function handleGetLeaderboard(env, url) {
  const mode = url.searchParams.get('mode') === 'daily' ? 'daily' : 'championship';
  const date = mode === 'daily' ? url.searchParams.get('date') || getUtcDateString() : '';

  const { results } = await env.DB.prepare(
    `SELECT id, nickname, mode, daily_date, holes_completed, total_strokes, total_points, ended_reason, created_at
     FROM runs
     WHERE mode = ? AND daily_date = ?
     ORDER BY total_points DESC, holes_completed DESC, total_strokes ASC, created_at ASC
     LIMIT 25`
  )
    .bind(mode, date)
    .all();

  return jsonResponse({ mode, date, entries: results || [] });
}

async function handleGetGhosts(env, url) {
  const mode = url.searchParams.get('mode') === 'daily' ? 'daily' : 'championship';
  const date = mode === 'daily' ? url.searchParams.get('date') || getUtcDateString() : '';
  const holeId = Number(url.searchParams.get('holeId'));
  const challengeId = url.searchParams.get('challengeId') || '';

  if (!HOLE_BY_ID.has(holeId)) {
    return jsonResponse({ error: 'Invalid holeId' }, 400);
  }

  // Every column, so ghosts still load on a database that doesn't have the look column yet
  const bestRow = await env.DB.prepare(
    `SELECT * FROM hole_ghosts
     WHERE mode = ? AND daily_date = ? AND hole_id = ?
     ORDER BY points DESC, strokes ASC, duration_ms ASC
     LIMIT 1`
  )
    .bind(mode, date, holeId)
    .first();

  let challengeRow = null;
  if (challengeId && ID_PATTERN.test(challengeId)) {
    challengeRow = await env.DB.prepare(
      `SELECT * FROM hole_ghosts
       WHERE run_id = ? AND hole_id = ?
       LIMIT 1`
    )
      .bind(challengeId, holeId)
      .first();
  }

  const formatGhost = (row) => {
    if (!row) return null;
    try {
      return {
        runId: row.run_id,
        nickname: row.nickname,
        strokes: row.strokes,
        points: row.points,
        durationMs: row.duration_ms,
        look: row.look || '',
        keyframes: JSON.parse(row.keyframes_json),
      };
    } catch {
      return null;
    }
  };

  return jsonResponse({
    holeId,
    worldBest: formatGhost(bestRow),
    challenge: formatGhost(challengeRow),
  });
}

async function handleGetChallenge(env, runId) {
  if (!ID_PATTERN.test(runId)) {
    return jsonResponse({ error: 'Invalid challenge ID' }, 400);
  }

  const run = await env.DB.prepare(
    `SELECT id, nickname, mode, daily_date, holes_completed, total_strokes, total_points, ended_reason, holes_json, created_at
     FROM runs WHERE id = ? LIMIT 1`
  )
    .bind(runId)
    .first();

  if (!run) {
    return await getHoleChallenge(env, runId);
  }

  return jsonResponse({
    id: run.id,
    nickname: run.nickname,
    mode: run.mode,
    dailyDate: run.daily_date,
    holesCompleted: run.holes_completed,
    totalStrokes: run.total_strokes,
    totalPoints: run.total_points,
    endedReason: run.ended_reason,
    holes: JSON.parse(run.holes_json),
    createdAt: run.created_at,
  });
}

// A ghost shared straight after one hole has no finished round behind it
async function getHoleChallenge(env, runId) {
  const ghost = await env.DB.prepare(
    `SELECT nickname, mode, daily_date, hole_id, strokes, points, created_at
     FROM hole_ghosts WHERE run_id = ? LIMIT 1`
  )
    .bind(runId)
    .first();

  if (!ghost) {
    return jsonResponse({ error: 'Challenge not found' }, 404);
  }

  return jsonResponse({
    id: runId,
    nickname: ghost.nickname,
    mode: ghost.mode,
    dailyDate: ghost.daily_date,
    holeId: ghost.hole_id,
    strokes: ghost.strokes,
    totalPoints: ghost.points,
    createdAt: ghost.created_at,
  });
}

// The day a daily round belongs to, with a few minutes' grace after midnight. Null if it's over
function acceptedDailyDate(raw) {
  const today = getUtcDateString();
  const justBefore = getUtcDateString(new Date(Date.now() - 5 * 60 * 1000));
  const date = typeof raw === 'string' ? raw : today;
  return date === today || date === justBefore ? date : null;
}

function isValidStrokeCount(strokes) {
  return Number.isInteger(strokes) && strokes >= 1 && strokes <= MAX_HOLE_STROKES;
}

// Dresses the ghosts just saved in their owner's look. Kept apart from saving them, so a problem here
// never costs the player their round, even if the look column isn't there yet
async function saveGhostLook(env, runId, holeIds, rawLook) {
  const look = lookCode(parseLook(rawLook));
  if (!look || holeIds.length === 0) return;
  try {
    await env.DB.prepare(
      `UPDATE hole_ghosts SET look = ? WHERE run_id = ? AND hole_id IN (${holeIds.map(() => '?').join(', ')})`
    )
      .bind(look, runId, ...holeIds)
      .run();
  } catch (err) {
    console.error(JSON.stringify({ event: 'ghost_look_error', message: err?.message }));
  }
}

// Notes that a ghost was beaten, after checking the scores against the stored ones. A problem here
// never costs the player their own round, even if the ghost_wins table isn't there yet
async function recordGhostWin(env, beatenId, findWin) {
  if (typeof beatenId !== 'string' || !ID_PATTERN.test(beatenId)) return;
  try {
    const win = await findWin(beatenId);
    if (!win) return;
    // A round that's already ahead only gets its score raised, so its owner is told once
    const { meta } = await env.DB.prepare('UPDATE ghost_wins SET score = ? WHERE ghost_id = ? AND winner_id = ?')
      .bind(win.score, beatenId, win.winnerId)
      .run();
    if (meta?.changes) return;
    await env.DB.prepare(
      `INSERT INTO ghost_wins (ghost_id, hole_id, winner_id, nickname, score, ghost_score, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(beatenId, win.holeId, win.winnerId, win.nickname, win.score, win.ghostScore, new Date().toISOString())
      .run();
  } catch (err) {
    console.error(JSON.stringify({ event: 'ghost_win_error', message: err?.message }));
  }
}

// What happened to this device's own ghosts since it last looked, newest first
async function handleGetGhostWins(env, url) {
  const ids = (url.searchParams.get('ids') || '')
    .split(',')
    .filter((id) => ID_PATTERN.test(id))
    .slice(0, MAX_WATCHED_GHOSTS);
  const after = Number(url.searchParams.get('after')) || 0;
  if (ids.length === 0) return jsonResponse({ wins: [] });

  const { results } = await env.DB.prepare(
    `SELECT w.id, w.ghost_id, w.hole_id, w.winner_id, w.nickname, w.score, w.ghost_score,
            r.mode, r.daily_date
     FROM ghost_wins w LEFT JOIN runs r ON r.id = w.winner_id
     WHERE w.ghost_id IN (${ids.map(() => '?').join(', ')}) AND w.id > ?
     ORDER BY w.id DESC
     LIMIT 25`
  )
    .bind(...ids, after)
    .all();

  return jsonResponse({
    wins: (results || []).map((w) => ({
      id: w.id,
      ghostId: w.ghost_id,
      holeId: w.hole_id || null,
      winnerId: w.winner_id,
      nickname: w.nickname,
      score: w.score,
      ghostScore: w.ghost_score,
      dailyDate: w.mode === 'daily' ? w.daily_date : '',
    })),
  });
}

// Saves the ghost of a single hole so it can be shared mid-round. The game makes up the ID, so the
// link is ready the moment the player taps Share
async function handlePostHoleGhost(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const id = String(body?.id || '');
  const nickname = sanitizeNickname(body?.nickname);
  const mode = ['daily', 'championship'].includes(body?.mode) ? body.mode : null;
  const def = HOLE_BY_ID.get(Number(body?.holeId));
  const strokes = Number(body?.strokes);
  const keyframes = validateKeyframes(body?.keyframes);
  if (!/^[a-f0-9]{12}$/.test(id) || !nickname || !mode || !def || !isValidStrokeCount(strokes) || !keyframes) {
    return jsonResponse({ error: 'Invalid ghost' }, 400);
  }

  const dailyDate = mode === 'daily' ? acceptedDailyDate(body?.dailyDate) : '';
  if (dailyDate === null || (mode === 'daily' && !getDailySprintHoleIds(dailyDate).includes(def.id))) {
    return jsonResponse({ error: 'Daily challenge date expired' }, 400);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `share:${ip}`, RATE_LIMIT_MAX_SHARES))) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again soon.' }, 429);
  }

  // One statement, so an ID can never be added to twice or attached to someone else's round
  const { meta } = await env.DB.prepare(
    `INSERT INTO hole_ghosts (run_id, mode, daily_date, hole_id, nickname, strokes, points, duration_ms, keyframes_json, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
     WHERE NOT EXISTS (SELECT 1 FROM runs WHERE id = ?1)
       AND NOT EXISTS (SELECT 1 FROM hole_ghosts WHERE run_id = ?1)`
  )
    .bind(
      id,
      mode,
      dailyDate,
      def.id,
      nickname,
      strokes,
      calculateHolePoints(strokes, def.par),
      keyframes[keyframes.length - 1][0],
      JSON.stringify(keyframes),
      new Date().toISOString()
    )
    .run();

  if (!meta?.changes) {
    return jsonResponse({ error: 'Ghost already saved' }, 409);
  }
  await saveGhostLook(env, id, [def.id], body?.look);

  await recordGhostWin(env, body?.beat, async (beatenId) => {
    const beaten = await env.DB.prepare(
      'SELECT strokes FROM hole_ghosts WHERE run_id = ? AND hole_id = ? LIMIT 1'
    )
      .bind(beatenId, def.id)
      .first();
    return (
      beaten &&
      strokes < beaten.strokes && { holeId: def.id, winnerId: id, nickname, score: strokes, ghostScore: beaten.strokes }
    );
  });
  return jsonResponse({ ok: true, id });
}

// A round's public ID comes from the secret save key on the player's device, so only that device can
// add to the round. The key itself is never stored
async function runIdFromSaveKey(saveKey) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`round:${saveKey}`));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Called after every finished hole and at the end of the round. With a save key, each call updates
// the same leaderboard entry; pages from before save keys send the whole round once, without one
async function handlePostRun(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const nickname = sanitizeNickname(body?.nickname);
  if (!nickname) {
    return jsonResponse({ error: 'Nickname must be 3-12 alphanumeric characters' }, 400);
  }

  const mode = body?.mode === 'daily' ? 'daily' : body?.mode === 'championship' ? 'championship' : null;
  if (!mode) {
    return jsonResponse({ error: 'Invalid game mode' }, 400);
  }

  const saveKey = body?.saveKey;
  if (saveKey !== undefined && !/^[a-f0-9]{32}$/.test(String(saveKey))) {
    return jsonResponse({ error: 'Invalid save key' }, 400);
  }

  const endedReason = { completed: 'completed', water: 'water', oob: 'oob', playing: UNFINISHED }[body?.endedReason];
  if (!endedReason) {
    return jsonResponse({ error: 'Invalid endedReason' }, 400);
  }

  const runId = saveKey
    ? await runIdFromSaveKey(saveKey)
    : crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  const existing = saveKey
    ? await env.DB.prepare('SELECT mode, daily_date FROM runs WHERE id = ?').bind(runId).first()
    : null;
  if (existing && existing.mode !== mode) {
    return jsonResponse({ error: 'Round is in another mode' }, 400);
  }

  let dailyDate = '';
  let allowedDailyIds = null;
  if (mode === 'daily') {
    // A round that started before midnight can still be finished
    dailyDate = existing ? existing.daily_date : acceptedDailyDate(body?.dailyDate);
    if (dailyDate === null) {
      return jsonResponse({ error: 'Daily challenge date expired' }, 400);
    }
    allowedDailyIds = getDailySprintHoleIds(dailyDate);
  }

  const holeResults = Array.isArray(body?.holeResults) ? body.holeResults : null;
  if (!holeResults) {
    return jsonResponse({ error: 'holeResults must be an array' }, 400);
  }
  if (holeResults.length === 0 && (endedReason === 'completed' || saveKey)) {
    return jsonResponse({ error: 'Cannot save a run with zero holes' }, 400);
  }
  const maxHoles = mode === 'daily' ? 3 : 15;
  if (holeResults.length > maxHoles) {
    return jsonResponse({ error: 'Too many holes submitted' }, 400);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const allowed = existing
    ? await checkRateLimit(env.DB, `save:${ip}`, RATE_LIMIT_MAX_SAVES)
    : await checkRateLimit(env.DB, ip, RATE_LIMIT_MAX_RUNS);
  if (!allowed) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again soon.' }, 429);
  }

  // Server-side validation & authoritative score recomputation
  const seenHoles = new Set();
  const verifiedHoles = [];
  const verifiedGhosts = [];
  let totalStrokes = 0;
  let totalPoints = 0;

  for (let i = 0; i < holeResults.length; i++) {
    const item = holeResults[i];
    const holeId = Number(item?.holeId);
    const strokes = Number(item?.strokes);
    const def = HOLE_BY_ID.get(holeId);
    if (!def || seenHoles.has(holeId)) {
      return jsonResponse({ error: 'Invalid or duplicate holeId' }, 400);
    }
    // Any order: a challenge link can start the round on its second or third hole
    if (mode === 'daily' && !allowedDailyIds.includes(holeId)) {
      return jsonResponse({ error: 'Hole is not in the Daily Sprint' }, 400);
    }
    if (!isValidStrokeCount(strokes)) {
      return jsonResponse({ error: 'Invalid stroke count' }, 400);
    }

    seenHoles.add(holeId);
    const points = calculateHolePoints(strokes, def.par);
    totalStrokes += strokes;
    totalPoints += points;
    verifiedHoles.push({ holeId, par: def.par, strokes, points });

    const cleanFrames = validateKeyframes(item?.keyframes);
    if (cleanFrames) {
      verifiedGhosts.push({
        holeId,
        strokes,
        points,
        durationMs: cleanFrames[cleanFrames.length - 1][0],
        keyframesJson: JSON.stringify(cleanFrames),
      });
    }
  }

  if (endedReason === 'completed' && verifiedHoles.length !== maxHoles) {
    return jsonResponse({ error: 'Incomplete hole count for completed run' }, 400);
  }

  const nowIso = new Date().toISOString();

  // On a repeat save, a round only grows, and nothing changes once it has ended
  const statements = [
    env.DB.prepare(
      `INSERT INTO runs (id, nickname, mode, daily_date, holes_completed, total_strokes, total_points, ended_reason, holes_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         holes_completed = excluded.holes_completed,
         total_strokes = excluded.total_strokes,
         total_points = excluded.total_points,
         ended_reason = excluded.ended_reason,
         holes_json = excluded.holes_json
       WHERE runs.ended_reason = '${UNFINISHED}' AND excluded.holes_completed >= runs.holes_completed`
    ).bind(
      runId,
      nickname,
      mode,
      dailyDate,
      verifiedHoles.length,
      totalStrokes,
      totalPoints,
      endedReason,
      JSON.stringify(verifiedHoles),
      nowIso
    ),
  ];

  for (const g of verifiedGhosts) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO hole_ghosts (run_id, mode, daily_date, hole_id, nickname, strokes, points, duration_ms, keyframes_json, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
         WHERE NOT EXISTS (SELECT 1 FROM hole_ghosts WHERE run_id = ?1 AND hole_id = ?4)`
      ).bind(
        runId,
        mode,
        dailyDate,
        g.holeId,
        nickname,
        g.strokes,
        g.points,
        g.durationMs,
        g.keyframesJson,
        nowIso
      )
    );
  }

  await env.DB.batch(statements);
  await saveGhostLook(env, runId, verifiedGhosts.map((g) => g.holeId), body?.look);

  await recordGhostWin(env, body?.beat, async (beatenId) => {
    const beaten = await env.DB.prepare(
      'SELECT total_points FROM runs WHERE id = ? AND mode = ? AND daily_date = ?'
    )
      .bind(beatenId, mode, dailyDate)
      .first();
    return (
      beaten &&
      totalPoints > beaten.total_points && {
        holeId: 0,
        winnerId: runId,
        nickname,
        score: totalPoints,
        ghostScore: beaten.total_points,
      }
    );
  });

  // Compute player's current rank in that mode
  const rankRow = await env.DB.prepare(
    `SELECT COUNT(*) AS better_count
     FROM runs
     WHERE mode = ? AND daily_date = ?
       AND (
         total_points > ?
         OR (total_points = ? AND holes_completed > ?)
         OR (total_points = ? AND holes_completed = ? AND total_strokes < ?)
       )`
  )
    .bind(
      mode,
      dailyDate,
      totalPoints,
      totalPoints,
      verifiedHoles.length,
      totalPoints,
      verifiedHoles.length,
      totalStrokes
    )
    .first();

  const rank = (rankRow?.better_count || 0) + 1;

  console.log(
    JSON.stringify({
      event: 'run_submitted',
      runId,
      mode,
      dailyDate,
      holesCompleted: verifiedHoles.length,
      totalPoints,
      rank,
    })
  );

  return jsonResponse({
    ok: true,
    runId,
    nickname,
    mode,
    dailyDate,
    holesCompleted: verifiedHoles.length,
    totalStrokes,
    totalPoints,
    rank,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      // Branch previews have no database, so test rounds never reach the live leaderboard
      if (!env.DB) {
        return jsonResponse({ error: 'Leaderboard is off in previews', off: true }, 503);
      }
      try {
        if (request.method === 'GET' && url.pathname === '/api/daily') {
          return await handleGetDaily(env);
        }
        if (request.method === 'GET' && url.pathname === '/api/leaderboard') {
          return await handleGetLeaderboard(env, url);
        }
        if (request.method === 'GET' && url.pathname === '/api/ghosts') {
          return await handleGetGhosts(env, url);
        }
        if (request.method === 'GET' && url.pathname === '/api/ghost-wins') {
          return await handleGetGhostWins(env, url);
        }
        if (request.method === 'POST' && url.pathname === '/api/ghosts') {
          return await handlePostHoleGhost(request, env);
        }
        if (request.method === 'GET' && url.pathname.startsWith('/api/challenge/')) {
          const runId = url.pathname.slice('/api/challenge/'.length);
          return await handleGetChallenge(env, runId);
        }
        if (request.method === 'POST' && url.pathname === '/api/runs') {
          return await handlePostRun(request, env);
        }
        return jsonResponse({ error: 'Not found' }, 404);
      } catch (err) {
        console.error(JSON.stringify({ event: 'api_error', path: url.pathname, message: err?.message }));
        return jsonResponse({ error: 'Internal server error' }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
};
