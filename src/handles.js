import { MAP_HOLE_DEFS } from './shared/course-data.js';
import { canBeOwned, handleKey, numbered } from './shared/handles.js';
import { mapTotalId, publicId, recordId } from './shared/record-ids.js';

// The server's side of player handles: who owns which one. A handle belongs to the secret key on the
// player's device. Only what's made from that key is stored, so the database can't give a handle away

const HOLD_DAYS = 30; // How long a handle stays its owner's after they've swapped it for another
const MAP_IDS = [...new Set(MAP_HOLE_DEFS.map((h) => h.map))];

const ownerId = (playerKey) => publicId(`player:${playerKey}`);
const recordIds = (playerKey) => Promise.all(MAP_HOLE_DEFS.map((h) => recordId(playerKey, h.id)));
const marks = (list) => list.map(() => '?').join(', ');

function currentHandle(db, owner) {
  return db.prepare("SELECT handle FROM player_handles WHERE owner = ? AND held_until = ''").bind(owner).first();
}

async function hasRecordsAs(db, playerKey, handle) {
  const ids = await recordIds(playerKey);
  const row = await db
    .prepare(`SELECT 1 AS found FROM hole_ghosts WHERE run_id IN (${marks(ids)}) AND daily_date = 'record' AND nickname = ? LIMIT 1`)
    .bind(...ids, handle)
    .first();
  return Boolean(row);
}

// What a handle is to this player: 'free', 'yours', 'taken', or 'blocked' when it can't be anyone's.
// oldKey is the key of a device whose progress was moved here: what's its is theirs
export async function standingOf(db, { handle, playerKey, oldKey }) {
  if (!canBeOwned(handle)) return 'blocked';
  const row = await db
    .prepare('SELECT handle, owner, held_until FROM player_handles WHERE handle_key = ?')
    .bind(handleKey(handle))
    .first();
  if (!row) return 'free';
  if (row.owner === '') return playerKey && (await hasRecordsAs(db, playerKey, row.handle)) ? 'yours' : 'taken';
  if (playerKey && row.owner === (await ownerId(playerKey))) return 'yours';
  if (oldKey && row.owner === (await ownerId(oldKey))) return 'yours';
  return row.held_until && row.held_until <= new Date().toISOString() ? 'free' : 'taken';
}

// Makes the handle the player's own and puts it on all their records. False when someone else has it, also
// when that someone was a moment earlier
async function take(db, { handle, playerKey, oldKey }, standing) {
  const key = handleKey(handle);
  const owner = await ownerId(playerKey);
  const before = oldKey ? await ownerId(oldKey) : owner;
  const now = new Date();
  const heldUntil = new Date(now.getTime() + HOLD_DAYS * 86400000).toISOString();
  const kept = standing === 'yours' ? 1 : 0; // Lets a handle go to whoever set the records under it
  const had = await currentHandle(db, owner);
  // D1 runs a batch as one step, and both halves ask the same question, so nobody ends up with two handles or none
  await db.batch([
    db
      .prepare(
        `UPDATE player_handles SET held_until = ?1
         WHERE owner = ?2 AND held_until = '' AND handle_key <> ?3 AND NOT EXISTS (
           SELECT 1 FROM player_handles t WHERE t.handle_key = ?3
             AND NOT (t.owner IN (?2, ?4) OR (t.held_until <> '' AND t.held_until <= ?5) OR (t.owner = '' AND ?6 = 1)))`
      )
      .bind(heldUntil, owner, key, before, now.toISOString(), kept),
    db
      .prepare(
        `INSERT INTO player_handles (handle_key, handle, owner, claimed_at) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (handle_key) DO UPDATE SET handle = excluded.handle, owner = excluded.owner, held_until = ''
         WHERE player_handles.owner IN (?3, ?5)
           OR (player_handles.held_until <> '' AND player_handles.held_until <= ?4)
           OR (player_handles.owner = '' AND ?6 = 1)`
      )
      .bind(key, handle, owner, now.toISOString(), before, kept),
  ]);
  const has = await currentHandle(db, owner);
  if (has?.handle !== handle) return false;
  if (had?.handle !== handle) await putOnRecords(db, playerKey, handle);
  return true;
}

async function putOnRecords(db, playerKey, handle) {
  const ids = [...(await recordIds(playerKey)), ...(await Promise.all(MAP_IDS.map((mapId) => mapTotalId(playerKey, mapId))))];
  await db
    .prepare(
      `UPDATE hole_ghosts SET nickname = ? WHERE (daily_date = 'record' OR hole_id = 0) AND run_id IN (${marks(ids)})`
    )
    .bind(handle, ...ids)
    .run();
}

// The number comes from who it's for, so someone keeps the same one until they pick another handle
async function* numberedFor(handle, seed) {
  const start = parseInt((await publicId(`number:${seed}`)).slice(0, 8), 16);
  for (let i = 0; i < 20; i++) yield numbered(handle, 100 + ((start + i * 37) % 900));
}

// Claims a handle: { handle } when it's the player's now, or { taken } or { blocked }. orNumbered is for a
// player who has been playing under it already without a connection: they get the nearest thing to it
export async function claimHandle(db, wish, { orNumbered = false, mayAdd = async () => true } = {}) {
  await moveOldHandles(db);
  const standing = await standingOf(db, wish);
  if (standing === 'free' && !(await mayAdd())) return { tooMany: true };
  if ((standing === 'free' || standing === 'yours') && (await take(db, wish, standing))) return { handle: wish.handle };
  if (!orNumbered) return standing === 'blocked' ? { blocked: true } : { taken: true };

  const owner = await ownerId(wish.playerKey);
  const has = await currentHandle(db, owner);
  if (has) return { handle: has.handle };
  for await (const handle of numberedFor(wish.handle, owner)) {
    const next = { ...wish, handle };
    const nextStanding = await standingOf(db, next);
    if (nextStanding !== 'taken' && (await take(db, next, nextStanding))) return { handle };
  }
  return { taken: true };
}

// Two free handles like the one that's taken
export async function suggestionsFor(db, handle) {
  const ideas = Array.from({ length: 8 }, () => numbered(handle, 100 + Math.floor(Math.random() * 900)));
  const { results } = await db
    .prepare(`SELECT handle_key FROM player_handles WHERE handle_key IN (${marks(ideas)})`)
    .bind(...ideas.map(handleKey))
    .all();
  const used = new Set((results || []).map((r) => r.handle_key));
  return [...new Map(ideas.map((idea) => [handleKey(idea), idea]))].filter(([key]) => !used.has(key)).slice(0, 2).map(([, idea]) => idea);
}

// The name to save a score under. The player's own handle if they have one, and never someone else's: then it
// gets a number. seed keeps that number the same for pages from before scores came with a key. A score is worth
// more than its name, so a problem here never costs anyone theirs
export async function nameForScore(db, { handle, playerKey, seed }) {
  try {
    const owner = playerKey && (await ownerId(playerKey));
    const own = owner && (await currentHandle(db, owner));
    if (own) return own.handle;
    const standing = await standingOf(db, { handle, playerKey });
    if (standing === 'free' || standing === 'yours') return handle;
    for await (const other of numberedFor(handle, owner || seed)) {
      if ((await standingOf(db, { handle: other, playerKey })) !== 'taken') return other;
    }
  } catch (err) {
    console.error(JSON.stringify({ event: 'handle_error', message: err?.message }));
  }
  return handle;
}

// Handles from the first table of them go through the same door as new ones. That table kept the secret keys,
// so each one leaves it for good. Once it's empty, this and the table can go
async function moveOldHandles(db) {
  const { results } = await db.prepare('SELECT handle_lower, handle, player_key FROM handles ORDER BY updated_at LIMIT 20').all();
  for (const row of results || []) {
    const wish = { handle: row.handle, playerKey: row.player_key };
    const standing = await standingOf(db, wish);
    if (standing === 'free' || standing === 'yours') await take(db, wish, standing);
    await db.prepare('DELETE FROM handles WHERE handle_lower = ? AND player_key = ?').bind(row.handle_lower, row.player_key).run();
  }
}
