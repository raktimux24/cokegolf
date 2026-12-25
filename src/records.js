import { getStoredNickname } from './api.js';
import { recordId } from './shared/record-ids.js';

const KEY_RECORDS = 'beatmyputt_records_v1';

// This player's side of the records on the map's holes. The key is secret and stays on this device: with
// the hole it makes the ID of the player's line on that hole's list
//   ids     hole ID -> the player's line there
//   unsent  hole ID -> a finished hole the server hasn't confirmed yet
//   name    the name on those lines
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_RECORDS) || 'null');
    if (/^[a-f0-9]{32}$/.test(saved?.key)) return { ids: {}, unsent: {}, name: '', ...saved };
  } catch {
    // start a new one below
  }
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  return { key, ids: {}, unsent: {}, name: '' };
}

const state = read();

function save() {
  try {
    localStorage.setItem(KEY_RECORDS, JSON.stringify(state));
  } catch {
    // ignore: the upload itself still goes ahead
  }
}

export const isBetterRecord = (a, b) => !b || a.strokes < b.strokes || (a.strokes === b.strokes && a.ms < b.ms);

export function secondsText(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

export function recordText({ strokes, ms }) {
  return `${strokes} stroke${strokes === 1 ? '' : 's'}, ${secondsText(ms)}`;
}

export function myRecordIds() {
  return Object.values(state.ids);
}

export function isMyRecord(id) {
  return myRecordIds().includes(id);
}

async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerKey: state.key, ...body }),
  });
  return { status: res.status, data: await res.json() };
}

async function send(holeId) {
  const entry = state.unsent[holeId];
  let answer;
  try {
    answer = await post('/api/records', { ...entry, nickname: getStoredNickname() });
  } catch {
    return { ok: false }; // No signal: it goes out later
  }
  const { status, data } = answer;
  const saved = status === 200 && data.ok;
  // 400 means it will never be accepted, and "off" is a preview without a database
  if ((saved || status === 400 || data.off) && state.unsent[holeId] === entry) delete state.unsent[holeId];
  if (saved) {
    state.ids[holeId] = data.mine.id;
    state.name = data.top.find((r) => r.id === data.mine.id)?.nickname || state.name;
  }
  save();
  return saved ? data : { ok: false, off: Boolean(data.off) };
}

// Sends a finished hole and answers with the hole's list. It's written down first, so a lost signal or a
// closed tab only delays it
export async function submitRecord({ holeId, strokes, keyframes, look }) {
  const waiting = state.unsent[holeId];
  const played = { strokes, ms: keyframes.at(-1)[0] };
  if (!waiting || isBetterRecord(played, { strokes: waiting.strokes, ms: waiting.keyframes.at(-1)[0] })) {
    state.unsent[holeId] = { holeId, strokes, keyframes, look };
    save();
  }
  return send(holeId);
}

export async function sendUnsentRecords() {
  for (const holeId of Object.keys(state.unsent)) await send(holeId);
}

// A new name goes on every record the player already has
export async function renameRecords(nickname) {
  const holeIds = recordHoleIds();
  if (holeIds.length === 0 || nickname === state.name) return;
  try {
    const { status } = await post('/api/records/name', { nickname, holeIds });
    if (status !== 200) return;
    state.name = nickname;
    save();
  } catch {
    // The next visit tries again
  }
}

async function get(query) {
  try {
    const res = await fetch(`/api/records?${new URLSearchParams(query)}`);
    if (res.ok) return await res.json();
  } catch {
    // ignore
  }
  return null;
}

// Who holds the record on each of these holes, by hole ID. Null when the server can't be reached
export async function fetchRecords(holeIds) {
  const data = await get({ holes: holeIds.join(',') });
  return data && new Map(data.records.map((r) => [r.holeId, r]));
}

// A map's list, by total strokes over its 15 holes. Null when the server can't be reached
export async function fetchMapBoard(mapId) {
  try {
    const { status, data } = await post('/api/records/map', { mapId, nickname: getStoredNickname() });
    return status === 200 ? data : null;
  } catch {
    return null;
  }
}

export function recordHoleIds() {
  return Object.keys(state.ids).map(Number);
}

export function secretKey() {
  return state.key;
}

// Takes over the key from the player's other device, so records set on either one go on the same line
export async function adoptKey(key, holeIds) {
  const ids = await Promise.all(holeIds.map((holeId) => recordId(key, holeId)));
  state.key = key;
  holeIds.forEach((holeId, i) => {
    state.ids[holeId] = ids[i];
  });
  save();
}

// One hole's list, with the record's ghost if it's going to be raced
export function fetchHoleBoard(holeId, { withGhost = false } = {}) {
  return get({ holeId, id: state.ids[holeId] || '', ...(withGhost ? { ghost: 1 } : {}) });
}
