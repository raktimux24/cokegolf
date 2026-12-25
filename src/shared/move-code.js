import { HOLE_BY_ID, MAP_HOLE_DEFS, MAP_SPOTS, holeIdsForSpot, starsFor } from './course-data.js';
import { lookCode, parseLook } from './looks.js';

// A player's progress as a short piece of text, small enough for a QR code. It goes in the link after the
// #, which a browser keeps to itself, so the server never sees it
//
// A progress is { bests, records, reach, mix, look, name, streak, seenWin, key }
//   bests    hole ID -> fewest strokes
//   records  IDs of the holes the player has a line on
//   reach    map ID -> the furthest open spot
//   mix      the holes on their Mountain
//   seenWin  the last news of a beaten ghost they were told (see src/api.js)
//   key      what proves those lines are theirs (see src/records.js)

const VERSION = '2'; // The links of version 1 had no seenWin
const MAP_IDS = [...new Set(MAP_HOLE_DEFS.map((h) => h.map))];

// Hole 104 is the fifth character of row 1. The hundreds keep their places when holes are added
function packHoles(byId) {
  const rows = new Map();
  for (const [id, n] of Object.entries(byId)) {
    if (!(n > 0)) continue;
    const row = Math.floor(id / 100);
    const cells = rows.get(row) || [];
    cells[id % 100] = Math.min(n, 35).toString(36);
    rows.set(row, cells);
  }
  return [...rows].map(([row, cells]) => `${row}-${Array.from(cells, (c) => c || '0').join('')}`).join('_');
}

function readHoles(text) {
  const byId = {};
  for (const part of text ? text.split('_') : []) {
    const [, row, cells] = /^(\d)-([0-9a-z]{1,100})$/.exec(part) || [];
    if (!row) return null;
    [...cells].forEach((c, i) => {
      const id = Number(row) * 100 + i;
      if (c !== '0' && HOLE_BY_ID.has(id)) byId[id] = parseInt(c, 36);
    });
  }
  return byId;
}

// Notices when the end of a link got lost on the way
function checksum(text) {
  let sum = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) sum = Math.imul(sum ^ text.charCodeAt(i), 0x01000193);
  return (sum >>> 0).toString(36);
}

const escapeText = (text) => encodeURIComponent(text).replaceAll('.', '%2E');

export function packProgress({ bests, records, reach, mix, look, name, streak, seenWin, key }) {
  const body = [
    VERSION,
    packHoles(bests),
    packHoles(Object.fromEntries(records.map((id) => [id, 1]))),
    MAP_IDS.map((id) => (reach[id] || 1).toString(36)).join(''),
    mix.join('-'),
    escapeText(look),
    escapeText(name),
    streak.count > 0 ? `${streak.count}_${streak.lastDate}` : '',
    seenWin,
    key,
  ].join('.');
  return `${body}.${checksum(body)}`;
}

const isMix = (mix) => mix.length === MAP_SPOTS && mix.every((id, i) => holeIdsForSpot('mountain', i + 1).includes(id));

// Takes a whole link, or only the end of one. Null for anything that isn't a complete progress
export function readProgress(text) {
  const code = String(text || '').trim().split('move=').at(-1).split(/\s/)[0];
  const end = code.lastIndexOf('.');
  if (end < 0 || checksum(code.slice(0, end)) !== code.slice(end + 1)) return null;
  const parts = code.slice(0, end).split('.');
  if (parts[0] === '1') parts.splice(8, 0, '0');
  else if (parts[0] !== VERSION) return null;
  if (parts.length !== 10) return null;
  const [, bestsText, recordsText, reachText, mixText, lookText, nameText, streakText, seenText, key] = parts;
  const bests = readHoles(bestsText);
  const records = readHoles(recordsText);
  const mix = mixText.split('-').map(Number);
  let name;
  let look;
  try {
    name = decodeURIComponent(nameText);
    look = lookCode(parseLook(decodeURIComponent(lookText)));
  } catch {
    return null;
  }
  if (!/^\d{1,12}$/.test(seenText)) return null;
  if (!bests || !records || !isMix(mix) || !/^[a-f0-9]{32}$/.test(key) || !/^[A-Za-z0-9 _-]{0,12}$/.test(name)) return null;
  const reach = Object.fromEntries(
    MAP_IDS.map((id, i) => [id, Math.max(1, Math.min(MAP_SPOTS, parseInt(reachText[i], 36) || 1))])
  );
  const [, count, lastDate] = /^(\d{1,4})_(\d{4}-\d\d-\d\d)$/.exec(streakText) || [];
  return {
    bests,
    records: Object.keys(records).map(Number),
    reach,
    mix,
    look,
    name,
    streak: count ? { count: Number(count), lastDate } : { count: 0, lastDate: '' },
    seenWin: Number(seenText),
    key,
  };
}

const starsOn = (holeIds, bests) => holeIds.reduce((sum, id) => sum + starsFor(bests[id], HOLE_BY_ID.get(id).par), 0);

// The stars on all the maps, with the holes this player's Mountain has
export function starsIn({ bests, mix }) {
  const others = MAP_HOLE_DEFS.filter((h) => h.map !== 'mountain').map((h) => h.id);
  return starsOn([...mix, ...others], bests);
}

// The best of both, so nothing that was won on either device is lost. What there can be only one of comes
// from the device that has more to lose
export function mergeProgress(own, other) {
  const bests = { ...own.bests };
  for (const [id, n] of Object.entries(other.bests)) bests[id] = Math.min(n, bests[id] ?? n);
  const mountain = (p) => starsOn(p.mix, bests) * 100 + (p.reach.mountain || 1);
  const newerStreak = other.streak.lastDate > own.streak.lastDate ||
    (other.streak.lastDate === own.streak.lastDate && other.streak.count > own.streak.count);
  const [kept, left] = own.records.length > other.records.length ? [own, other] : [other, own];
  return {
    bests,
    records: [...new Set([...own.records, ...other.records])],
    reach: Object.fromEntries(MAP_IDS.map((id) => [id, Math.max(own.reach[id] || 1, other.reach[id] || 1)])),
    mix: mountain(own) > mountain(other) ? own.mix : other.mix,
    look: own.look || other.look,
    name: kept.name || left.name, // A handle belongs to its key
    streak: newerStreak ? other.streak : own.streak,
    seenWin: Math.max(own.seenWin, other.seenWin),
    key: kept.key,
  };
}
