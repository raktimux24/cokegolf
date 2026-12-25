import { rememberMyGhost } from './api.js';

const KEY_UNSAVED = 'beatmyputt_unsaved_rounds_v1';
const MAX_UNSAVED = 5;
const RETRY_DELAYS_SEC = [3, 15, 60]; // A phone says it's online a little before it really is
const KEEPALIVE_LIMIT = 60000; // Browsers refuse a bigger upload that has to outlive the page

// Rounds the server hasn't confirmed yet, by save key. They're written down before each upload, so a
// lost signal or a closed tab only delays them until the game is next open
function readUnsaved() {
  try {
    return JSON.parse(localStorage.getItem(KEY_UNSAVED) || '{}') || {};
  } catch {
    return {};
  }
}

function writeUnsaved(rounds) {
  try {
    const newest = Object.entries(rounds).slice(-MAX_UNSAVED);
    localStorage.setItem(KEY_UNSAVED, JSON.stringify(Object.fromEntries(newest)));
  } catch {
    // ignore: the upload itself still goes ahead
  }
}

function setUnsaved(saveKey, body) {
  const rounds = readUnsaved();
  delete rounds[saveKey];
  writeUnsaved({ ...rounds, [saveKey]: body });
}

// Leaves a newer version of the same round alone
function clearUnsaved(saveKey, body) {
  const rounds = readUnsaved();
  if (rounds[saveKey] !== body) return;
  delete rounds[saveKey];
  writeUnsaved(rounds);
}

async function upload(saveKey, body) {
  let status = 0;
  let data = null;
  try {
    const res = await fetch('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: body.length < KEEPALIVE_LIMIT,
    });
    status = res.status;
    data = await res.json();
  } catch {
    // No signal, or an answer that isn't ours: keep the round for later
  }

  const saved = status === 200 && data?.ok === true;
  // 400 means the round will never be accepted, and "off" is a preview without a leaderboard
  if (saved || status === 400 || data?.off) clearUnsaved(saveKey, body);
  if (saved) rememberMyGhost(data.runId);
  return saved ? data : { ok: false, off: Boolean(data?.off) };
}

let retryTimer = null;

function retryLater(attempt = 0) {
  clearTimeout(retryTimer);
  if (attempt >= RETRY_DELAYS_SEC.length) return; // Next try: back online, or the next visit
  retryTimer = setTimeout(() => sendUnsavedRounds(attempt + 1), RETRY_DELAYS_SEC[attempt] * 1000);
}

// Sends rounds left over from a lost signal or a closed tab
export async function sendUnsavedRounds(attempt = 0) {
  for (const [saveKey, body] of Object.entries(readUnsaved())) {
    const res = await upload(saveKey, body);
    if (res.ok) lateSaveListener(saveKey, res);
  }
  if (Object.keys(readUnsaved()).length > 0) retryLater(attempt);
}

let lateSaveListener = () => {};

// Calls back with (saveKey, result) when a round gets through after its own upload had failed
export function onLateSave(listener) {
  lateSaveListener = listener;
}

// Saves one round again and again as it goes on, always as the same leaderboard entry. The random
// save key stays on this device: the server turns it into the round's public ID, so nobody else can
// add to the round
export class RoundSaver {
  constructor({ nickname, playerKey, mode, dailyDate, beat, look }) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    this.saveKey = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    this.details = { nickname, playerKey, mode, dailyDate, beat, look };
    this.holeResults = [];
    this.endedReason = 'playing';
    this.sentGhosts = new Set();
    this.runId = null;
    this.queue = Promise.resolve();
  }

  addHole(holeId, strokes, keyframes) {
    this.holeResults.push({ holeId, strokes, keyframes });
    return this.save();
  }

  // 'completed', or 'water' when a splash ended a Daily
  finish(endedReason) {
    this.endedReason = endedReason;
    return this.save();
  }

  // One upload at a time, so an older version can't arrive after a newer one
  save() {
    this.queue = this.queue.then(() => this.send());
    return this.queue;
  }

  async send() {
    const holes = [...this.holeResults];
    const body = JSON.stringify({
      ...this.details,
      saveKey: this.saveKey,
      endedReason: this.endedReason,
      // Ghosts are the heavy part, so each one travels only until it has arrived
      holeResults: holes.map((h) =>
        this.sentGhosts.has(h.holeId) ? { holeId: h.holeId, strokes: h.strokes } : h
      ),
    });
    setUnsaved(this.saveKey, body);
    const res = await upload(this.saveKey, body);
    if (res.ok) {
      this.runId = res.runId;
      holes.forEach((h) => this.sentGhosts.add(h.holeId));
    } else {
      retryLater();
    }
    return res;
  }
}
