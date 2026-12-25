import {
  HOLE_BY_ID,
  HOLE_DEFS,
  MAP_HOLE_DEFS,
  MAP_SPOTS,
  MAX_HOLE_STROKES,
  calculateHolePoints,
  getDailySprintHoleIds,
  getSecondsUntilNextUtcMidnight,
  getUtcDateString,
  isMapHole,
} from './shared/course-data.js';
import { claimHandle, nameForScore, standingOf, suggestionsFor } from './handles.js';
import { HANDLE_MAX, HANDLE_MIN } from './shared/handles.js';
import { lookCode, parseLook } from './shared/looks.js';
import { getReady, whyImpossible } from './shared/record-check.js';
import { mapTotalId, publicId, recordId } from './shared/record-ids.js';

const MAX_GHOST_KEYFRAMES = 450;
const RATE_LIMIT_WINDOW_SEC = 3600;
const RATE_LIMIT_MAX_RUNS = 200; // Phones on one mobile network can share an address
const RATE_LIMIT_MAX_SAVES = 1500; // Every finished hole of every round
const RATE_LIMIT_MAX_SHARES = 90;
// Marks a round still being played, or left early. The database only allows 'completed', 'water' and
// 'oob' here, and 'oob' is free because leaving the course no longer ends a round
const UNFINISHED = 'oob';
const MAX_WATCHED_GHOSTS = 95; // A database query takes at most 100 values
const MAX_RECORD_HOLES = 90;
const RATE_LIMIT_MAX_RECORDS = 1500;
const RATE_LIMIT_MAX_CLUBS = 60;
const CLUB_CODE_PATTERN = /^[A-Z0-9]{6}$/;
const CLUB_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RATE_LIMIT_MAX_HANDLES = 300;
const RATE_LIMIT_MAX_HANDLE_CHECKS = 900; // As they're typed
const RATE_LIMIT_MAX_NEW_HANDLES = 40; // So nobody can take them all
// Records on the map's holes live beside the ghosts, with this in place of a day. The index on that table
// already has them in the right order, and every record can be raced like any other ghost
const RECORD = 'record';
const RECORDS_SHOWN = 25;
// A player's total over a map's 15 holes is stored there too, as hole 0 on the "day" map:<name>
const mapDay = (mapId) => `map:${mapId}`;
const MAP_IDS = new Set(MAP_HOLE_DEFS.map((h) => h.map));

getReady();
const MIN_ROLL_MS = 200; // No hole can be reached sooner
const SAVE_KEY_PATTERN = /^[a-f0-9]{32}$/;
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
  if (clean.length < HANDLE_MIN || clean.length > HANDLE_MAX) return null;
  if (!/^[A-Za-z0-9 _-]+$/.test(clean)) return null;
  return clean;
}

// The secret key in a request, or null
function keyIn(raw) {
  return SAVE_KEY_PATTERN.test(String(raw || '')) ? String(raw) : null;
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
  const rawClub = String(url.searchParams.get('club') || '').trim().toUpperCase();

  if (rawClub) {
    if (!CLUB_CODE_PATTERN.test(rawClub)) {
      return jsonResponse({ error: 'Invalid club code' }, 400);
    }
    await ensureClubsSchema(env.DB);
    const club = await getClubSummary(env.DB, rawClub);
    if (!club) return jsonResponse({ error: 'Club not found' }, 404);
    try {
      const { results } = await env.DB.prepare(
        `SELECT id, nickname, mode, daily_date, holes_completed, total_strokes, total_points, ended_reason, created_at
         FROM runs
         WHERE mode = ? AND daily_date = ?
           AND owner_id IN (SELECT owner_id FROM club_members WHERE club_code = ?)
         ORDER BY total_points DESC, holes_completed DESC, total_strokes ASC, created_at ASC
         LIMIT 25`
      )
        .bind(mode, date, rawClub)
        .all();
      return jsonResponse({ mode, date, club, entries: results || [] });
    } catch {
      return jsonResponse({ mode, date, club, entries: [] });
    }
  }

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
    `SELECT nickname, mode, daily_date, hole_id, strokes, points, duration_ms, created_at
     FROM hole_ghosts WHERE run_id = ? AND hole_id > 0 LIMIT 1`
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
    dailyDate: ghost.daily_date === RECORD ? '' : ghost.daily_date,
    holeId: ghost.hole_id,
    strokes: ghost.strokes,
    durationMs: ghost.duration_ms,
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
    `SELECT w.id, w.ghost_id, w.hole_id, w.winner_id, COALESCE(g.nickname, w.nickname) AS nickname, w.score, w.ghost_score,
            r.mode, r.daily_date, g.duration_ms AS record_ms
     FROM ghost_wins w LEFT JOIN runs r ON r.id = w.winner_id
     LEFT JOIN hole_ghosts g ON g.run_id = w.winner_id AND g.hole_id = w.hole_id AND g.daily_date = '${RECORD}'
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
      recordMs: w.record_ms || null, // Only when it was a hole's record that got beaten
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
  const handle = sanitizeNickname(body?.nickname);
  const mode = ['daily', 'championship'].includes(body?.mode) ? body.mode : null;
  const def = HOLE_BY_ID.get(Number(body?.holeId));
  const strokes = Number(body?.strokes);
  const keyframes = validateKeyframes(body?.keyframes);
  if (!/^[a-f0-9]{12}$/.test(id) || !handle || !mode || !def || !isValidStrokeCount(strokes) || !keyframes) {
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

  const nickname = await nameForScore(env.DB, { handle, playerKey: keyIn(body?.playerKey), seed: id });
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
      'SELECT strokes FROM hole_ghosts WHERE run_id = ? AND hole_id = ? AND daily_date <> ? LIMIT 1'
    )
      .bind(beatenId, def.id, RECORD) // Whoever loses a record hears about it from saveRecord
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
function runIdFromSaveKey(saveKey) {
  return publicId(`round:${saveKey}`);
}

// ---------------- Records on the Map ----------------
const RECORD_ORDER = 'points DESC, strokes ASC, duration_ms ASC, created_at ASC, id ASC';

// The best records on a hole, how many there are, and where one of them stands
async function recordsOn(env, holeId, id) {
  const where = `mode = 'championship' AND daily_date = '${RECORD}' AND hole_id = ?`;
  const [top, count, mine] = await env.DB.batch([
    env.DB.prepare(
      `SELECT run_id, nickname, strokes, duration_ms FROM hole_ghosts WHERE ${where} ORDER BY ${RECORD_ORDER} LIMIT ${RECORDS_SHOWN}`
    ).bind(holeId),
    env.DB.prepare(`SELECT COUNT(*) AS total FROM hole_ghosts WHERE ${where}`).bind(holeId),
    env.DB.prepare(
      `SELECT m.strokes, m.duration_ms, (
         SELECT COUNT(*) FROM hole_ghosts
         WHERE ${where} AND (strokes < m.strokes OR (strokes = m.strokes AND (duration_ms < m.duration_ms
           OR (duration_ms = m.duration_ms AND (created_at < m.created_at OR (created_at = m.created_at AND id < m.id))))))
       ) + 1 AS rank
       FROM hole_ghosts m WHERE m.run_id = ? AND m.hole_id = ? AND m.daily_date = '${RECORD}'`
    ).bind(holeId, id || '', holeId),
  ]);
  const me = mine.results?.[0];
  return {
    holeId,
    total: count.results?.[0]?.total || 0,
    top: (top.results || []).map((r) => ({ id: r.run_id, nickname: r.nickname, strokes: r.strokes, ms: r.duration_ms })),
    mine: me ? { id, rank: me.rank, strokes: me.strokes, ms: me.duration_ms } : null,
  };
}

// ?holes=101,202 gives the record on each of those holes, for the map. ?holeId=101&id=... gives one hole's
// list and the ghost to race there
async function handleGetRecords(env, url) {
  if (url.searchParams.has('holes')) {
    const holeIds = [...new Set(url.searchParams.get('holes').split(',').map(Number))]
      .filter(isMapHole)
      .slice(0, MAX_RECORD_HOLES);
    if (holeIds.length === 0) return jsonResponse({ records: [] });
    const answers = await env.DB.batch(
      holeIds.map((holeId) =>
        env.DB.prepare(
          `SELECT hole_id, run_id, nickname, strokes, duration_ms FROM hole_ghosts
           WHERE mode = 'championship' AND daily_date = '${RECORD}' AND hole_id = ? ORDER BY ${RECORD_ORDER} LIMIT 1`
        ).bind(holeId)
      )
    );
    const rows = answers.flatMap((a) => a.results || []);
    return jsonResponse({
      records: rows.map((r) => ({
        holeId: r.hole_id,
        id: r.run_id,
        nickname: r.nickname,
        strokes: r.strokes,
        ms: r.duration_ms,
      })),
    });
  }

  const holeId = Number(url.searchParams.get('holeId'));
  const id = url.searchParams.get('id') || '';
  if (!isMapHole(holeId) || (id && !ID_PATTERN.test(id))) return jsonResponse({ error: 'Invalid holeId' }, 400);
  const board = await recordsOn(env, holeId, id);
  const holder = board.top[0];
  let ghost = null;
  if (holder && url.searchParams.has('ghost')) {
    const row = await env.DB.prepare('SELECT * FROM hole_ghosts WHERE run_id = ? AND hole_id = ? LIMIT 1')
      .bind(holder.id, holeId)
      .first();
    if (row) {
      ghost = { ...holder, durationMs: row.duration_ms, look: row.look || '', keyframes: JSON.parse(row.keyframes_json) };
    }
  }
  return jsonResponse({ ...board, ghost });
}

// Puts a finished map hole on its list when it's the player's best there
async function handlePostRecord(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const playerKey = String(body?.playerKey || '');
  const handle = sanitizeNickname(body?.nickname);
  const def = HOLE_BY_ID.get(Number(body?.holeId));
  const strokes = Number(body?.strokes);
  const keyframes = validateKeyframes(body?.keyframes);
  // The recording's clock only runs while the ball rolls, so where it ends is the time that counts
  const ms = keyframes?.at(-1)[0];
  if (
    !SAVE_KEY_PATTERN.test(playerKey) ||
    !handle ||
    !def ||
    !isMapHole(def.id) ||
    !isValidStrokeCount(strokes) ||
    !keyframes ||
    ms < MIN_ROLL_MS
  ) {
    return jsonResponse({ error: 'Invalid record' }, 400);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `record:${ip}`, RATE_LIMIT_MAX_RECORDS))) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again soon.' }, 429);
  }

  const impossible = whyImpossible(def.id, strokes, keyframes);
  if (impossible) {
    console.warn(JSON.stringify({ event: 'record_refused', holeId: def.id, strokes, ms, why: impossible }));
    return jsonResponse({ error: 'Invalid record' }, 400);
  }

  const nickname = await nameForScore(env.DB, { handle, playerKey });
  const id = await recordId(playerKey, def.id);
  const before = await env.DB.prepare(
    `SELECT run_id, strokes FROM hole_ghosts
     WHERE mode = 'championship' AND daily_date = '${RECORD}' AND hole_id = ? ORDER BY ${RECORD_ORDER} LIMIT 1`
  )
    .bind(def.id)
    .first();

  const points = calculateHolePoints(strokes, def.par);
  const frames = JSON.stringify(keyframes);
  const now = new Date().toISOString();
  const look = lookCode(parseLook(body?.look)) || '';
  const [added, bettered] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO hole_ghosts (run_id, mode, daily_date, hole_id, nickname, strokes, points, duration_ms, keyframes_json, created_at, look)
       SELECT ?1, 'championship', '${RECORD}', ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9
       WHERE NOT EXISTS (SELECT 1 FROM hole_ghosts WHERE run_id = ?1 AND hole_id = ?2)`
    ).bind(id, def.id, nickname, strokes, points, ms, frames, now, look),
    env.DB.prepare(
      `UPDATE hole_ghosts SET strokes = ?3, points = ?4, duration_ms = ?5, keyframes_json = ?6, created_at = ?7, look = ?8
       WHERE run_id = ?1 AND hole_id = ?2 AND (strokes > ?3 OR (strokes = ?3 AND duration_ms > ?5))`
    ).bind(id, def.id, strokes, points, ms, frames, now, look),
  ]);

  if (added.meta?.changes || bettered.meta?.changes) await saveMapTotal(env, playerKey, def.map, nickname);
  const board = await recordsOn(env, def.id, id);
  if (board.mine?.rank === 1 && before && before.run_id !== id) {
    await tellRecordLost(env, before, { holeId: def.id, winnerId: id, nickname, score: strokes });
  }
  return jsonResponse({ ok: true, best: Boolean(added.meta?.changes || bettered.meta?.changes), ...board });
}

// A record can go back and forth, and its owner should hear about it each time. A problem here never costs
// the winner their record
async function tellRecordLost(env, lost, win) {
  try {
    await env.DB.batch([
      // What the winner was told about this hole is old news now that they have the record
      env.DB.prepare('DELETE FROM ghost_wins WHERE ghost_id = ? AND hole_id = ?').bind(win.winnerId, win.holeId),
      env.DB.prepare('DELETE FROM ghost_wins WHERE ghost_id = ? AND hole_id = ?').bind(lost.run_id, win.holeId),
      env.DB.prepare(
        `INSERT INTO ghost_wins (ghost_id, hole_id, winner_id, nickname, score, ghost_score, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(lost.run_id, win.holeId, win.winnerId, win.nickname, win.score, lost.strokes, new Date().toISOString()),
    ]);
  } catch (err) {
    console.error(JSON.stringify({ event: 'record_lost_error', message: err?.message }));
  }
}

// Puts a player's name on all their records, for pages from before claiming a handle did that
async function handleRenameRecords(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }
  const playerKey = String(body?.playerKey || '');
  const handle = sanitizeNickname(body?.nickname);
  const holeIds = (Array.isArray(body?.holeIds) ? body.holeIds : []).map(Number).filter(isMapHole).slice(0, MAX_RECORD_HOLES);
  if (!SAVE_KEY_PATTERN.test(playerKey) || !handle) return jsonResponse({ error: 'Invalid name' }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `record:${ip}`, RATE_LIMIT_MAX_RECORDS))) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again soon.' }, 429);
  }
  const nickname = await nameForScore(env.DB, { handle, playerKey });
  if (holeIds.length > 0 && nickname === handle) {
    const ids = await Promise.all([
      ...holeIds.map((holeId) => recordId(playerKey, holeId)),
      ...[...MAP_IDS].map((mapId) => mapTotalId(playerKey, mapId)),
    ]);
    await env.DB.prepare(
      `UPDATE hole_ghosts SET nickname = ?
       WHERE (daily_date = '${RECORD}' OR hole_id = 0) AND run_id IN (${ids.map(() => '?').join(', ')})`
    )
      .bind(nickname, ...ids)
      .run();
  }
  return jsonResponse({ ok: true });
}

// ---------------- Map Leaderboards ----------------
// Adds up the player's records on a map: how many of its 15 spots they have one on, and the total once
// that's all of them. A spot on the Mountain has two holes, and a player with records on both gets the better one
async function mapTotalOf(env, playerKey, mapId) {
  const defs = MAP_HOLE_DEFS.filter((h) => h.map === mapId);
  const ids = await Promise.all(defs.map((h) => recordId(playerKey, h.id)));
  const { results } = await env.DB.prepare(
    `SELECT hole_id, strokes, duration_ms FROM hole_ghosts
     WHERE daily_date = '${RECORD}' AND run_id IN (${ids.map(() => '?').join(', ')})`
  )
    .bind(...ids)
    .all();
  const spots = new Map();
  for (const row of results || []) {
    const { par, spot } = HOLE_BY_ID.get(row.hole_id);
    const hole = { strokes: row.strokes, under: par - row.strokes, ms: row.duration_ms };
    const best = spots.get(spot);
    if (!best || hole.under > best.under || (hole.under === best.under && hole.ms < best.ms)) spots.set(spot, hole);
  }
  const sum = (key) => [...spots.values()].reduce((total, hole) => total + hole[key], 0);
  return { done: spots.size, strokes: sum('strokes'), under: sum('under'), ms: sum('ms') };
}

// Puts the player's total on the map's list. A problem here never costs them the record they just set
async function saveMapTotal(env, playerKey, mapId, nickname) {
  try {
    const total = await mapTotalOf(env, playerKey, mapId);
    if (total.done < MAP_SPOTS) return total;
    const id = await mapTotalId(playerKey, mapId);
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO hole_ghosts (run_id, mode, daily_date, hole_id, nickname, strokes, points, duration_ms, keyframes_json, created_at)
         SELECT ?1, 'championship', ?2, 0, ?3, ?4, ?5, ?6, '[]', ?7
         WHERE NOT EXISTS (SELECT 1 FROM hole_ghosts WHERE run_id = ?1 AND hole_id = 0)`
      ).bind(id, mapDay(mapId), nickname, total.strokes, total.under, total.ms, now),
      env.DB.prepare(
        `UPDATE hole_ghosts SET strokes = ?2, points = ?3, duration_ms = ?4, created_at = ?5
         WHERE run_id = ?1 AND hole_id = 0 AND (strokes <> ?2 OR points <> ?3 OR duration_ms <> ?4)`
      ).bind(id, total.strokes, total.under, total.ms, now),
    ]);
    return total;
  } catch (err) {
    console.error(JSON.stringify({ event: 'map_total_error', message: err?.message }));
    return null;
  }
}

// A map's list. It comes with the player's own place, and catches up a total from before these lists existed.
// Holes on the Mountain differ from player to player, so it's the strokes under par that count
async function handleMapBoard(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }
  const playerKey = String(body?.playerKey || '');
  const mapId = String(body?.mapId || '');
  const handle = sanitizeNickname(body?.nickname);
  if (!SAVE_KEY_PATTERN.test(playerKey) || !MAP_IDS.has(mapId) || !handle) {
    return jsonResponse({ error: 'Invalid map' }, 400);
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `record:${ip}`, RATE_LIMIT_MAX_RECORDS))) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again soon.' }, 429);
  }

  const nickname = await nameForScore(env.DB, { handle, playerKey });
  const own = await saveMapTotal(env, playerKey, mapId, nickname);
  const id = await mapTotalId(playerKey, mapId);
  const rawClub = String(body?.club || '').trim().toUpperCase();
  const line = (r) => ({ strokes: r.strokes, under: r.points, ms: r.duration_ms });

  if (rawClub) {
    if (!CLUB_CODE_PATTERN.test(rawClub)) return jsonResponse({ error: 'Invalid club code' }, 400);
    await ensureClubsSchema(env.DB);
    const club = await getClubSummary(env.DB, rawClub);
    if (!club) return jsonResponse({ error: 'Club not found' }, 404);
    const { results: memberRows } = await env.DB.prepare(
      'SELECT map_ids_json FROM club_members WHERE club_code = ?'
    )
      .bind(rawClub)
      .all();
    const clubRunIds = [];
    for (const row of memberRows || []) {
      try {
        const ids = JSON.parse(row.map_ids_json || '{}');
        if (ids[mapId]) clubRunIds.push(ids[mapId]);
      } catch {
        // ignore malformed row
      }
    }
    if (clubRunIds.length === 0) {
      return jsonResponse({ mapId, club, total: 0, top: [], mine: null, done: own?.done ?? 0, spots: MAP_SPOTS });
    }
    const marks = clubRunIds.map(() => '?').join(', ');
    const { results: allClub } = await env.DB.prepare(
      `SELECT run_id, nickname, strokes, points, duration_ms FROM hole_ghosts
       WHERE mode = 'championship' AND daily_date = ? AND hole_id = 0 AND run_id IN (${marks})
       ORDER BY points DESC, duration_ms ASC, created_at ASC, id ASC`
    )
      .bind(mapDay(mapId), ...clubRunIds)
      .all();
    const rows = allClub || [];
    const myIdx = rows.findIndex((r) => r.run_id === id);
    return jsonResponse({
      mapId,
      club,
      total: rows.length,
      top: rows.slice(0, RECORDS_SHOWN).map((r) => ({ id: r.run_id, nickname: r.nickname, ...line(r) })),
      mine: myIdx >= 0 ? { id, rank: myIdx + 1, ...line(rows[myIdx]) } : null,
      done: own?.done ?? 0,
      spots: MAP_SPOTS,
    });
  }

  const where = `mode = 'championship' AND daily_date = ? AND hole_id = 0`;
  const [top, count, mine] = await env.DB.batch([
    env.DB.prepare(
      `SELECT run_id, nickname, strokes, points, duration_ms FROM hole_ghosts WHERE ${where}
       ORDER BY points DESC, duration_ms ASC, created_at ASC, id ASC LIMIT ${RECORDS_SHOWN}`
    ).bind(mapDay(mapId)),
    env.DB.prepare(`SELECT COUNT(*) AS total FROM hole_ghosts WHERE ${where}`).bind(mapDay(mapId)),
    env.DB.prepare(
      `SELECT m.strokes, m.points, m.duration_ms, (
         SELECT COUNT(*) FROM hole_ghosts
         WHERE ${where} AND (points > m.points OR (points = m.points AND (duration_ms < m.duration_ms
           OR (duration_ms = m.duration_ms AND (created_at < m.created_at OR (created_at = m.created_at AND id < m.id))))))
       ) + 1 AS rank
       FROM hole_ghosts m WHERE m.run_id = ? AND m.hole_id = 0`
    ).bind(mapDay(mapId), id),
  ]);
  const me = mine.results?.[0];
  return jsonResponse({
    mapId,
    total: count.results?.[0]?.total || 0,
    top: (top.results || []).map((r) => ({ id: r.run_id, nickname: r.nickname, ...line(r) })),
    mine: me ? { id, rank: me.rank, ...line(me) } : null,
    done: own?.done ?? 0,
    spots: MAP_SPOTS,
  });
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

  const handle = sanitizeNickname(body?.nickname);
  if (!handle) {
    return jsonResponse({ error: 'Nickname must be 3-12 alphanumeric characters' }, 400);
  }

  const mode = body?.mode === 'daily' ? 'daily' : body?.mode === 'championship' ? 'championship' : null;
  if (!mode) {
    return jsonResponse({ error: 'Invalid game mode' }, 400);
  }

  const saveKey = body?.saveKey;
  if (saveKey !== undefined && !SAVE_KEY_PATTERN.test(String(saveKey))) {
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
    ? await env.DB.prepare('SELECT mode, daily_date, nickname FROM runs WHERE id = ?').bind(runId).first()
    : null;
  if (existing && existing.mode !== mode) {
    return jsonResponse({ error: 'Round is in another mode' }, 400);
  }

  let dailyDate = '';
  let allowedIds = HOLE_DEFS.map((h) => h.id);
  if (mode === 'daily') {
    // A round that started before midnight can still be finished
    dailyDate = existing ? existing.daily_date : acceptedDailyDate(body?.dailyDate);
    if (dailyDate === null) {
      return jsonResponse({ error: 'Daily challenge date expired' }, 400);
    }
    allowedIds = getDailySprintHoleIds(dailyDate);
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
    if (!allowedIds.includes(holeId)) {
      return jsonResponse({ error: 'Hole is not in this round' }, 400);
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

  // A round keeps the name it started with
  const nickname =
    existing?.nickname ?? (await nameForScore(env.DB, { handle, playerKey: keyIn(body?.playerKey), seed: runId }));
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
  await saveRunOwner(env.DB, runId, keyIn(body?.playerKey));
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

// What a player asks about a handle, or null. A handle that's no good comes back as ''
async function readHandleWish(request) {
  const body = await request.json().catch(() => null);
  const playerKey = keyIn(body?.playerKey);
  return playerKey && { handle: sanitizeNickname(body.nickname) || '', playerKey, oldKey: keyIn(body.oldKey), orNumbered: body.orNumbered === true };
}

const HANDLE_RULES = `Handles have ${HANDLE_MIN} to ${HANDLE_MAX} letters, numbers, spaces, _ or -`;
const HANDLE_BLOCKED = "That can't be anyone's handle. Pick another one";

// Answers whether a handle is free while it's being typed
async function handleCheckHandle(request, env) {
  const wish = await readHandleWish(request);
  if (!wish?.handle) return jsonResponse({ error: HANDLE_RULES }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `handle-check:${ip}`, RATE_LIMIT_MAX_HANDLE_CHECKS))) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again soon.' }, 429);
  }
  const standing = await standingOf(env.DB, wish);
  return jsonResponse({
    standing,
    ...(standing === 'blocked' && { error: HANDLE_BLOCKED }),
    suggestions: standing === 'taken' ? await suggestionsFor(env.DB, wish.handle) : [],
  });
}

// Makes a handle the player's own, for as long as their device has its key
async function handleClaimHandle(request, env) {
  const wish = await readHandleWish(request);
  if (!wish?.handle) return jsonResponse({ ok: false, error: HANDLE_RULES }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `handle:${ip}`, RATE_LIMIT_MAX_HANDLES))) {
    return jsonResponse({ ok: false, error: 'Rate limit exceeded. Try again soon.' }, 429);
  }
  const result = await claimHandle(env.DB, wish, {
    orNumbered: wish.orNumbered,
    mayAdd: () => checkRateLimit(env.DB, `handle-new:${ip}`, RATE_LIMIT_MAX_NEW_HANDLES),
  });
  if (result.handle) return jsonResponse({ ok: true, nickname: result.handle });
  if (result.tooMany) return jsonResponse({ ok: false, error: 'Rate limit exceeded. Try again soon.' }, 429);
  if (result.blocked) return jsonResponse({ ok: false, error: HANDLE_BLOCKED }, 400);
  return jsonResponse(
    { ok: false, taken: true, error: 'That handle is taken', suggestions: await suggestionsFor(env.DB, wish.handle) },
    409
  );
}

// ---------------- Private Friend Clubs ----------------
const clubOwnerId = (playerKey) => publicId(`player:${playerKey}`);

function sanitizeClubName(raw) {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().replace(/\s+/g, ' ').replace(/[^A-Za-z0-9 _&'-]/g, '');
  if (clean.length < 2 || clean.length > 24) return null;
  return clean;
}

function generateClubCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CLUB_ALPHABET[b % CLUB_ALPHABET.length]).join('');
}

async function mapIdsForPlayer(playerKey) {
  const entries = await Promise.all([...MAP_IDS].map(async (id) => [id, await mapTotalId(playerKey, id)]));
  return JSON.stringify(Object.fromEntries(entries));
}

async function ensureClubsSchema(db) {
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS clubs (
         code TEXT PRIMARY KEY,
         name TEXT NOT NULL,
         owner_id TEXT NOT NULL,
         created_at TEXT NOT NULL
       )`
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS club_members (
         club_code TEXT NOT NULL,
         owner_id TEXT NOT NULL,
         map_ids_json TEXT NOT NULL DEFAULT '{}',
         joined_at TEXT NOT NULL,
         PRIMARY KEY (club_code, owner_id)
       )`
    ),
  ]);
}

// Gracefully links a run to its player's public owner_id (no-op if DB hasn't added owner_id yet)
async function saveRunOwner(db, runId, playerKey) {
  if (!playerKey) return;
  try {
    const owner = await clubOwnerId(playerKey);
    await db.prepare('UPDATE runs SET owner_id = ? WHERE id = ? AND owner_id = ?').bind(owner, runId, '').run();
  } catch {
    // Ignore on databases before migration 0006
  }
}

async function getClubSummary(db, code) {
  const row = await db
    .prepare(
      `SELECT c.code, c.name, COUNT(m.owner_id) AS members
       FROM clubs c LEFT JOIN club_members m ON m.club_code = c.code
       WHERE c.code = ?
       GROUP BY c.code`
    )
    .bind(code)
    .first();
  return row ? { code: row.code, name: row.name, members: Number(row.members) || 0 } : null;
}

async function handleCreateClub(request, env) {
  const body = await request.json().catch(() => null);
  const playerKey = keyIn(body?.playerKey);
  const name = sanitizeClubName(body?.name);
  if (!playerKey || !name) {
    return jsonResponse({ ok: false, error: 'Club name must be 2–24 characters' }, 400);
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `club:${ip}`, RATE_LIMIT_MAX_CLUBS))) {
    return jsonResponse({ ok: false, error: 'Rate limit exceeded. Try again soon.' }, 429);
  }
  await ensureClubsSchema(env.DB);
  const owner = await clubOwnerId(playerKey);
  const mapIdsJson = await mapIdsForPlayer(playerKey);
  const now = new Date().toISOString();

  let code = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateClubCode();
    const exists = await env.DB.prepare('SELECT 1 FROM clubs WHERE code = ?').bind(candidate).first();
    if (!exists) {
      code = candidate;
      break;
    }
  }
  if (!code) return jsonResponse({ ok: false, error: 'Could not generate club code' }, 500);

  await env.DB.batch([
    env.DB.prepare('INSERT INTO clubs (code, name, owner_id, created_at) VALUES (?, ?, ?, ?)').bind(
      code,
      name,
      owner,
      now
    ),
    env.DB.prepare(
      'INSERT OR REPLACE INTO club_members (club_code, owner_id, map_ids_json, joined_at) VALUES (?, ?, ?, ?)'
    ).bind(code, owner, mapIdsJson, now),
  ]);
  return jsonResponse({ ok: true, club: { code, name, members: 1 } });
}

async function handleJoinClub(request, env) {
  const body = await request.json().catch(() => null);
  const playerKey = keyIn(body?.playerKey);
  const code = String(body?.code || '').trim().toUpperCase();
  if (!playerKey || !CLUB_CODE_PATTERN.test(code)) {
    return jsonResponse({ ok: false, error: 'Enter a valid 6-character club code' }, 400);
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await checkRateLimit(env.DB, `club:${ip}`, RATE_LIMIT_MAX_CLUBS))) {
    return jsonResponse({ ok: false, error: 'Rate limit exceeded. Try again soon.' }, 429);
  }
  await ensureClubsSchema(env.DB);
  const existing = await env.DB.prepare('SELECT code, name FROM clubs WHERE code = ?').bind(code).first();
  if (!existing) return jsonResponse({ ok: false, error: 'Club not found. Check the code!' }, 404);

  const owner = await clubOwnerId(playerKey);
  const mapIdsJson = await mapIdsForPlayer(playerKey);
  await env.DB.prepare(
    'INSERT OR REPLACE INTO club_members (club_code, owner_id, map_ids_json, joined_at) VALUES (?, ?, ?, ?)'
  )
    .bind(code, owner, mapIdsJson, new Date().toISOString())
    .run();
  const club = await getClubSummary(env.DB, code);
  return jsonResponse({ ok: true, club });
}

async function handleLeaveClub(request, env) {
  const body = await request.json().catch(() => null);
  const playerKey = keyIn(body?.playerKey);
  const code = String(body?.code || '').trim().toUpperCase();
  if (!playerKey || !CLUB_CODE_PATTERN.test(code)) {
    return jsonResponse({ ok: false, error: 'Invalid club code' }, 400);
  }
  await ensureClubsSchema(env.DB);
  const owner = await clubOwnerId(playerKey);
  await env.DB.prepare('DELETE FROM club_members WHERE club_code = ? AND owner_id = ?').bind(code, owner).run();
  return jsonResponse({ ok: true });
}

async function handleMyClubs(request, env) {
  const body = await request.json().catch(() => null);
  const playerKey = keyIn(body?.playerKey);
  if (!playerKey) return jsonResponse({ clubs: [] });
  await ensureClubsSchema(env.DB);
  const owner = await clubOwnerId(playerKey);
  const { results } = await env.DB.prepare(
    `SELECT c.code, c.name, (SELECT COUNT(*) FROM club_members m2 WHERE m2.club_code = c.code) AS members
     FROM club_members m JOIN clubs c ON c.code = m.club_code
     WHERE m.owner_id = ?
     ORDER BY m.joined_at DESC`
  )
    .bind(owner)
    .all();
  return jsonResponse({
    clubs: (results || []).map((r) => ({ code: r.code, name: r.name, members: Number(r.members) || 0 })),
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
        if (request.method === 'POST' && url.pathname === '/api/handles/claim') {
          return await handleClaimHandle(request, env);
        }
        if (request.method === 'POST' && url.pathname === '/api/handles/check') {
          return await handleCheckHandle(request, env);
        }
        if (request.method === 'POST' && url.pathname === '/api/clubs') {
          return await handleCreateClub(request, env);
        }
        if (request.method === 'POST' && url.pathname === '/api/clubs/join') {
          return await handleJoinClub(request, env);
        }
        if (request.method === 'POST' && url.pathname === '/api/clubs/leave') {
          return await handleLeaveClub(request, env);
        }
        if (request.method === 'POST' && url.pathname === '/api/clubs/mine') {
          return await handleMyClubs(request, env);
        }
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
        if (request.method === 'GET' && url.pathname === '/api/records') {
          return await handleGetRecords(env, url);
        }
        if (request.method === 'POST' && url.pathname === '/api/records') {
          return await handlePostRecord(request, env);
        }
        if (request.method === 'POST' && url.pathname === '/api/records/name') {
          return await handleRenameRecords(request, env);
        }
        if (request.method === 'POST' && url.pathname === '/api/records/map') {
          return await handleMapBoard(request, env);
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
