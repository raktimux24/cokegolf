// Shared official course definitions, scoring rules, and Daily 3-Hole Sprint seed

// Highest stroke count a hole can record. Splashes add strokes, so a rough hole can run long
export const MAX_HOLE_STROKES = 99;

export const HOLE_DEFS = [
  { id: 1, name: 'Alpine Meadow', par: 2, tier: 'classic' },
  { id: 2, name: 'Timber Creek', par: 3, tier: 'classic' },
  { id: 3, name: 'Summit Windmill', par: 3, tier: 'classic' },
  { id: 4, name: 'Switchback Bank', par: 3, tier: 'classic' },
  { id: 5, name: 'Pine Slalom', par: 3, tier: 'classic' },
  { id: 6, name: 'Twin Bridges', par: 3, tier: 'hard' },
  { id: 7, name: 'Glacier Bowl', par: 3, tier: 'hard' },
  { id: 8, name: 'Sawmill Gate', par: 3, tier: 'hard' },
  { id: 9, name: 'Alpine Rollercoaster', par: 4, tier: 'hard' },
  { id: 10, name: "Putter's Peak", par: 4, tier: 'hard' },
  { id: 11, name: 'Avalanche Zigzag', par: 4, tier: 'hard' },
  { id: 12, name: 'Rapid Crossing', par: 4, tier: 'extreme' },
  { id: 13, name: 'Twin Cyclone', par: 4, tier: 'extreme' },
  { id: 14, name: 'Iceberg Gauntlet', par: 5, tier: 'extreme' },
  { id: 15, name: "Devil's Summit", par: 5, tier: 'extreme' },
];

export const HOLE_BY_ID = new Map(HOLE_DEFS.map((h) => [h.id, h]));

// Points system: fewer strokes = higher reward!
export function calculateHolePoints(strokes, par) {
  if (!Number.isInteger(strokes) || strokes < 1) return 0;
  if (strokes === 1) return 500;
  const diff = strokes - par;
  if (diff <= -2) return 400;
  if (diff === -1) return 300;
  if (diff === 0) return 200;
  if (diff === 1) return 120;
  if (diff === 2) return 60;
  return Math.max(10, 60 - (diff - 2) * 20);
}

// One star for finishing, two for par, three for beating it
export function starsFor(strokes, par) {
  if (!Number.isInteger(strokes) || strokes < 1) return 0;
  if (strokes < par) return 3;
  return strokes === par ? 2 : 1;
}

export function getUtcDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

// Deterministic hash from YYYY-MM-DD UTC string -> picks 1 Classic, 1 Hard, 1 Extreme hole
function fnv1aHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailySprintHoleIds(utcDateStr = getUtcDateString()) {
  const classics = HOLE_DEFS.filter((h) => h.tier === 'classic').map((h) => h.id);
  const hards = HOLE_DEFS.filter((h) => h.tier === 'hard').map((h) => h.id);
  const extremes = HOLE_DEFS.filter((h) => h.tier === 'extreme').map((h) => h.id);

  // The old name stays in the seed: changing it would swap the daily holes mid-day
  const seed = fnv1aHash(`cokegolf-daily:${utcDateStr}`);
  const cIdx = seed % classics.length;
  const hIdx = ((seed >>> 8) + Math.floor(seed / 7)) % hards.length;
  const eIdx = ((seed >>> 16) + Math.floor(seed / 13)) % extremes.length;

  return [classics[cIdx], hards[hIdx], extremes[eIdx]];
}

export function getSecondsUntilNextUtcMidnight(now = new Date()) {
  const next = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  return Math.max(0, Math.floor((next - now.getTime()) / 1000));
}
