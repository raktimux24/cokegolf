import { getStoredNickname } from './api.js';
import { recordId } from './shared/record-ids.js';

const KEY_RECORDS = 'beatmyputt_records_v1';

// This player's side of the records on the map's holes. The key is secret and stays on this device: with
// the hole it makes the ID of the player's line on that hole's list
//   ids     hole ID -> the player's line there
//   unsent  hole ID -> a finished hole the server hasn't confirmed yet
//   oldKey  the key this device had, or the one it left, when progress was moved. The handle can still be on it
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_RECORDS) || 'null');
    if (/^[a-f0-9]{32}$/.test(saved?.key)) return { ids: {}, unsent: {}, oldKey: '', ...saved };
  } catch {
    // start a new one below
  }
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  return { key, ids: {}, unsent: {}, oldKey: '' };
}

const state = read();
save(); // A handle belongs to the key from the moment it's claimed, so a new key has to last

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

async function post(path, body, { signal } = {}) {
  const res = await fetch(path, {
    signal,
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
  if (saved) state.ids[holeId] = data.mine.id;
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

// Nobody waits longer than this for a handle before they can play
const inTime = () => ({ signal: AbortSignal.timeout(6000) });

// Asks the server about a handle while it's being typed: { standing: 'free' | 'yours' | 'taken' | 'blocked',
// suggestions }. Null when there's no answer
export async function checkHandle(nickname) {
  try {
    const { status, data } = await post('/api/handles/check', { nickname, oldKey: state.oldKey }, inTime());
    return status === 200 ? data : null;
  } catch {
    return null;
  }
}

// Makes a handle the player's own, on all their records too. Only a clear no stops anyone from playing:
// { nickname } when it's theirs, { error, suggestions } when it can't be, { unsure } when nobody could say.
// orNumbered is for someone who has already played under it, and gets a number added if it's taken
export async function claimHandle(nickname, { orNumbered = false } = {}) {
  let answer;
  try {
    answer = await post('/api/handles/claim', { nickname, oldKey: state.oldKey, orNumbered }, inTime());
  } catch {
    return { unsure: true };
  }
  const { status, data } = answer;
  if (data.off) return { nickname }; // A preview has no handles
  if (status === 200 && data.ok) {
    if (state.oldKey) {
      state.oldKey = '';
      save();
    }
    return { nickname: data.nickname };
  }
  if (status === 409 || status === 400) return { error: data.error, taken: Boolean(data.taken), suggestions: data.suggestions || [] };
  return { unsure: true };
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
export async function fetchMapBoard(mapId, club = '') {
  try {
    const { status, data } = await post('/api/records/map', {
      mapId,
      nickname: getStoredNickname(),
      ...(club ? { club } : {}),
    });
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

// The key of the other device, or the one this device is about to leave
export function rememberOldKey(key) {
  state.oldKey = key;
  save();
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
