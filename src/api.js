import { HOLE_BY_ID, getDailySprintHoleIds, getUtcDateString } from './shared/course-data.js';

const KEY_NICKNAME = 'cokegolf_nickname';
const KEY_HANDLE_CLAIMED = 'cokegolf_handle_claimed_v1';
const LEGACY_DEFAULT_HANDLE = 'alpineace';
const KEY_PB_GHOSTS = 'cokegolf_pb_ghosts_v1';
const KEY_STREAK = 'cokegolf_daily_streak_v1';
const KEY_MY_GHOSTS = 'cokegolf_my_ghosts_v1';
const MAX_MY_GHOSTS = 50;

export function sanitizeHandleClient(raw) {
  const clean = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^A-Za-z0-9 _-]/g, '');
  return clean.slice(0, 12);
}

export function getStoredNickname() {
  try {
    const saved = sanitizeHandleClient(localStorage.getItem(KEY_NICKNAME) || '');
    if (saved.length < 3) return '';
    // Ignore the legacy auto-prefilled "AlpineAce" unless the player explicitly claimed it
    if (saved.toLowerCase() === LEGACY_DEFAULT_HANDLE && !localStorage.getItem(KEY_HANDLE_CLAIMED)) {
      return '';
    }
    return saved;
  } catch {
    // ignore storage errors
  }
  return '';
}

// False for a player who never typed a handle
export function hasOwnNickname() {
  return getStoredNickname().length >= 3;
}

export function saveStoredNickname(name) {
  const clean = sanitizeHandleClient(name);
  if (clean.length >= 3) {
    try {
      localStorage.setItem(KEY_NICKNAME, clean);
      localStorage.setItem(KEY_HANDLE_CLAIMED, '1');
    } catch {
      // ignore
    }
    return clean;
  }
  return '';
}

export async function claimPlayerHandle(nickname, playerKey) {
  const clean = sanitizeHandleClient(nickname);
  if (clean.length < 3) {
    return { ok: false, invalid: true, error: 'Enter a 3–12 character handle to play.' };
  }
  try {
    const res = await fetch('/api/handles/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerKey, nickname: clean }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      return { ok: true, nickname: data.nickname || clean };
    }
    if (res.status === 409 || data.taken) {
      return { ok: false, taken: true, error: data.error || 'That handle is already taken. Try another!' };
    }
    if (res.status === 400) {
      return { ok: false, invalid: true, error: data.error || 'Use 3–12 letters, numbers, spaces, _ or -.' };
    }
    if (res.status === 503 && data.off) {
      return { ok: true, nickname: clean, offline: true };
    }
    return { ok: false, error: data.error || 'Could not verify handle right now. Try again.' };
  } catch {
    return { ok: true, nickname: clean, offline: true };
  }
}

export function getDailyStreak() {
  const today = getUtcDateString();
  const yesterday = getUtcDateString(new Date(Date.now() - 86400000));
  try {
    const data = JSON.parse(localStorage.getItem(KEY_STREAK) || 'null');
    if (!data || typeof data.count !== 'number') {
      return { count: 0, completedToday: false, lastDate: '' };
    }
    const completedToday = data.lastDate === today;
    const active = data.lastDate === today || data.lastDate === yesterday;
    return {
      count: active ? data.count : 0,
      completedToday,
      lastDate: data.lastDate || '',
    };
  } catch {
    return { count: 0, completedToday: false, lastDate: '' };
  }
}

// One shot in the Daily is enough to keep the streak
export function recordDailyPlay(utcDate = getUtcDateString()) {
  const yesterday = getUtcDateString(new Date(Date.parse(`${utcDate}T00:00:00Z`) - 86400000));
  const cur = getDailyStreak();
  let nextCount = 1;
  if (cur.lastDate === utcDate) {
    nextCount = Math.max(1, cur.count);
  } else if (cur.lastDate === yesterday) {
    nextCount = cur.count + 1;
  }
  saveStreak({ count: nextCount, lastDate: utcDate });
  return { count: nextCount, completedToday: true, lastDate: utcDate };
}

export function saveStreak({ count, lastDate }) {
  try {
    localStorage.setItem(KEY_STREAK, JSON.stringify({ count, lastDate }));
  } catch {
    // ignore
  }
}

// Hole 12's bridges and tee moved, so a ghost that starts at the old tee would now roll over open water.
// Its strokes still count, but there's no path left to show
function isOldMapGhost(holeId, ghost) {
  return Number(holeId) === 12 && ghost?.keyframes?.[0]?.[1] > 0.3;
}

function withoutOldPath(holeId, ghost) {
  return isOldMapGhost(holeId, ghost) ? { ...ghost, keyframes: [] } : ghost;
}

export function getLocalPbGhost(holeId) {
  try {
    const map = JSON.parse(localStorage.getItem(KEY_PB_GHOSTS) || '{}');
    return withoutOldPath(holeId, map[String(holeId)]) || null;
  } catch {
    return null;
  }
}

export function saveLocalPbGhost(holeId, candidate) {
  if (!candidate || !Array.isArray(candidate.keyframes) || candidate.keyframes.length < 2) {
    return false;
  }
  try {
    const map = JSON.parse(localStorage.getItem(KEY_PB_GHOSTS) || '{}');
    const prev = map[String(holeId)];
    const isBetter =
      !prev ||
      isOldMapGhost(holeId, prev) ||
      candidate.points > prev.points ||
      (candidate.points === prev.points && candidate.strokes < prev.strokes) ||
      (candidate.points === prev.points &&
        candidate.strokes === prev.strokes &&
        candidate.durationMs < prev.durationMs);
    if (!isBetter) return false;
    map[String(holeId)] = candidate;
    localStorage.setItem(KEY_PB_GHOSTS, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export async function fetchDailyChallenge() {
  try {
    const res = await fetch('/api/daily');
    if (res.ok) return await res.json();
  } catch {
    // fallback below
  }
  const date = getUtcDateString();
  return {
    date,
    holeIds: getDailySprintHoleIds(date),
    resetsInSeconds: 0,
    topRun: null,
    offline: true,
  };
}

export async function fetchLeaderboard(mode = 'championship', date = getUtcDateString()) {
  try {
    const qs = new URLSearchParams({ mode, ...(mode === 'daily' ? { date } : {}) });
    const res = await fetch(`/api/leaderboard?${qs.toString()}`);
    if (res.ok) return await res.json();
  } catch {
    // ignore
  }
  return { mode, date, entries: [] };
}

export async function fetchHoleGhosts({ mode, date, holeId, challengeId }) {
  try {
    const qs = new URLSearchParams({
      mode,
      holeId: String(holeId),
      ...(mode === 'daily' && date ? { date } : {}),
      ...(challengeId ? { challengeId } : {}),
    });
    const res = await fetch(`/api/ghosts?${qs.toString()}`);
    if (res.ok) {
      const ghosts = await res.json();
      return {
        ...ghosts,
        worldBest: isOldMapGhost(holeId, ghosts.worldBest) ? null : ghosts.worldBest,
        challenge: withoutOldPath(holeId, ghosts.challenge),
      };
    }
  } catch {
    // ignore
  }
  return { holeId, worldBest: null, challenge: null };
}

export async function fetchChallengeRun(runId) {
  try {
    const res = await fetch(`/api/challenge/${encodeURIComponent(runId)}`);
    if (res.ok) {
      const run = await res.json();
      // A page left open since before a hole was added can't show that hole
      return run.holeId && !HOLE_BY_ID.has(run.holeId) ? null : run;
    }
  } catch {
    // ignore
  }
  return null;
}

// The ghosts this device has put out, and the last win over one of them the player was told about.
// Nicknames aren't unique, so the IDs are what tells whose ghost it is
function readMyGhosts() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY_MY_GHOSTS) || 'null');
    if (Array.isArray(data?.ids)) return { ids: data.ids, seenWin: Number(data.seenWin) || 0 };
  } catch {
    // start over below
  }
  return { ids: [], seenWin: 0 };
}

function writeMyGhosts(data) {
  try {
    localStorage.setItem(KEY_MY_GHOSTS, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function isMyGhost(id) {
  return readMyGhosts().ids.includes(id);
}

export function rememberMyGhost(id) {
  const mine = readMyGhosts();
  if (mine.ids.includes(id)) return;
  writeMyGhosts({ ...mine, ids: [id, ...mine.ids].slice(0, MAX_MY_GHOSTS) });
}

export function lastSeenGhostWin() {
  return readMyGhosts().seenWin;
}

export function markGhostWinsSeen(winId) {
  const mine = readMyGhosts();
  writeMyGhosts({ ...mine, seenWin: Math.max(mine.seenWin, winId) });
}

// Wins over this device's ghosts that the player hasn't heard about, newest first
export async function fetchGhostWins(recordIds) {
  const { ids: ghostIds, seenWin } = readMyGhosts();
  const ids = [...recordIds, ...ghostIds];
  if (ids.length === 0) return [];
  try {
    const qs = new URLSearchParams({ ids: ids.join(','), after: String(seenWin) });
    const res = await fetch(`/api/ghost-wins?${qs.toString()}`);
    if (res.ok) return (await res.json()).wins || [];
  } catch {
    // ignore
  }
  return [];
}

// Saves one hole's ghost for a challenge link. keepalive lets the upload finish even though the
// player has just been switched to WhatsApp
export async function saveSharedGhost(payload) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('/api/ghosts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      });
      // 409 means the first try got through and only its answer was lost
      if (res.ok || res.status === 409) return true;
      if (res.status < 500) return false;
    } catch {
      // try once more
    }
  }
  return false;
}
