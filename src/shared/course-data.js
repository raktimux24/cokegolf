// Shared official course definitions, scoring rules, and Daily 3-Hole Sprint seed

// Highest stroke count a hole can record. Splashes add strokes, so a rough hole can run long
export const MAX_HOLE_STROKES = 99;

// The 15-hole championship. Its leaderboard only stays fair as long as these are the same for everyone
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

// The Mountain, the first of the maps. `spot` is the place on the path a hole can stand at. A spot with
// several holes gives each player one of them (see map-mix.js)
const MOUNTAIN_HOLE_DEFS = [
  { id: 101, name: 'Clover Leaf', par: 3, spot: 1 },
  { id: 201, name: 'Picnic Blanket', par: 3, spot: 1 },
  { id: 102, name: 'Butterfly Garden', par: 3, spot: 2 },
  { id: 202, name: 'Honeycomb', par: 4, spot: 2 },
  { id: 103, name: 'Duck Pond', par: 3, spot: 3 },
  { id: 203, name: 'Rabbit Burrows', par: 3, spot: 3 },
  { id: 104, name: "Shepherd's Crook", par: 3, spot: 4 },
  { id: 204, name: 'Carousel', par: 3, spot: 4 },
  { id: 105, name: 'Babbling Brook', par: 3, spot: 5 },
  { id: 205, name: 'Hay Maze', par: 4, spot: 5 },
  { id: 106, name: 'Saguaro', par: 4, spot: 6 },
  { id: 206, name: 'Mine Cart Crossing', par: 4, spot: 6 },
  { id: 107, name: 'Sand Dunes', par: 3, spot: 7 },
  { id: 207, name: 'Oasis', par: 3, spot: 7 },
  { id: 108, name: 'Rattlesnake Bend', par: 4, spot: 8 },
  { id: 208, name: 'Canyon Leap', par: 3, spot: 8 },
  { id: 109, name: 'Pinball Gulch', par: 4, spot: 9 },
  { id: 209, name: 'Dust Devil', par: 3, spot: 9 },
  { id: 110, name: 'Mesa Steps', par: 4, spot: 10 },
  { id: 210, name: 'Volcano', par: 3, spot: 10 },
  { id: 111, name: 'Goat Trail', par: 4, spot: 11 },
  { id: 211, name: 'Ghost Town', par: 4, spot: 11 },
  { id: 112, name: 'Snowflake', par: 3, spot: 12 },
  { id: 212, name: 'Ski Slalom', par: 3, spot: 12 },
  { id: 113, name: 'Curling Club', par: 4, spot: 13 },
  { id: 213, name: 'Bobsled Spiral', par: 3, spot: 13 },
  { id: 114, name: 'Penguin Parade', par: 4, spot: 14 },
  { id: 214, name: 'Thin Ice', par: 4, spot: 14 },
  { id: 115, name: 'Ice Castle', par: 5, spot: 15 },
  { id: 215, name: 'Ski Jump', par: 4, spot: 15 },
];

// [name, par] of each hole on the other maps, first spot to last
const COAST_HOLES = [
  ['Sandcastle', 4],
  ['Flip-Flop', 3],
  ['Beach Ball', 3],
  ['Crab Walk', 3],
  ['Seashell', 3],
  ['Starfish', 3],
  ['Turtle Island', 4],
  ['Tide Pools', 3],
  ['Octopus', 4],
  ['Submarine', 3],
  ["Surf's Up", 4],
  ['Lighthouse', 4],
  ['Message in a Bottle', 3],
  ['Shipwreck', 3],
  ['The Kraken', 4],
];
const JUNGLE_HOLES = [
  ['Banana Bend', 3],
  ['Elephant Trunk', 3],
  ['Lily Pads', 3],
  ['Toucan', 3],
  ['Croc Crossing', 3],
  ['Vine Swing', 3],
  ['Treehouse', 3],
  ['Monkey Business', 4],
  ['Rope Bridge', 3],
  ['Waterfall', 3],
  ['Stepping Stones', 4],
  ['Tiger Stripes', 3],
  ['Rolling Boulder', 4],
  ['Snake Pit', 4],
  ['Lost Temple', 5],
];
const SPOOKY_HOLES = [
  ["Jack-o'-Lantern", 3],
  ['Candy Corn', 3],
  ['Corn Maze', 4],
  ['Spider Web', 3],
  ['Scarecrow', 3],
  ['Graveyard Shift', 3],
  ['Skull Rock', 3],
  ['Bat Wing', 3],
  ["Witch's Cauldron", 3],
  ['Broomstick', 3],
  ['Black Cat', 4],
  ['Creaky Stairs', 4],
  ['Hall of Mirrors', 3],
  ['Swinging Axes', 4],
  ['Ghost Manor', 5],
];
const SPACE_HOLES = [
  ['Rocket Launch', 3],
  ['Crescent Moon', 3],
  ['Satellite', 3],
  ['Saturn', 3],
  ['Rover Road', 3],
  ['Asteroid Belt', 3],
  ['Little Dipper', 3],
  ['Wormhole', 3],
  ['Milky Way', 4],
  ['Gravity Well', 3],
  ['Laser Gates', 4],
  ['Space Station', 4],
  ['Comet Tail', 4],
  ['Black Hole', 4],
  ['Alien Invasion', 5],
];

const fixedMap = (map, firstId, holes) =>
  holes.map(([name, par], i) => ({ id: firstId + i, name, par, spot: i + 1, map }));

// Every hole that is on a map. The four newer maps have one hole at each spot, the same for everyone
export const MAP_HOLE_DEFS = [
  ...MOUNTAIN_HOLE_DEFS.map((h) => ({ ...h, map: 'mountain' })),
  ...fixedMap('coast', 401, COAST_HOLES),
  ...fixedMap('jungle', 501, JUNGLE_HOLES),
  ...fixedMap('spooky', 601, SPOOKY_HOLES),
  ...fixedMap('space', 701, SPACE_HOLES),
];

// Holes that are only in the Daily, which plays one of each tier a day
export const DAILY_HOLE_DEFS = [
  { id: 301, name: 'Home Run', par: 3, tier: 'classic' },
  { id: 302, name: 'Sweetheart', par: 3, tier: 'classic' },
  { id: 303, name: 'Strike!', par: 3, tier: 'classic' },
  { id: 304, name: 'Guitar Solo', par: 3, tier: 'classic' },
  { id: 305, name: 'Sunny Side Up', par: 3, tier: 'classic' },
  { id: 306, name: 'Skeleton Key', par: 5, tier: 'hard' },
  { id: 307, name: 'Checkmate', par: 4, tier: 'hard' },
  { id: 308, name: 'Toy Train', par: 3, tier: 'hard' },
  { id: 309, name: 'Lucky Drop', par: 4, tier: 'hard' },
  { id: 310, name: 'Fan Club', par: 4, tier: 'hard' },
  { id: 311, name: 'Shark Bay', par: 4, tier: 'extreme' },
  { id: 312, name: 'Pirate Ship', par: 4, tier: 'extreme' },
  { id: 313, name: 'Moon Landing', par: 4, tier: 'extreme' },
  { id: 314, name: 'Half Pipe', par: 4, tier: 'extreme' },
  { id: 315, name: 'Around the Clock', par: 4, tier: 'extreme' },
];

export const MAP_SPOTS = 15;

// The holes that can stand at a spot of a map
export function holeIdsForSpot(map, spot) {
  return MAP_HOLE_DEFS.filter((h) => h.map === map && h.spot === spot).map((h) => h.id);
}

// Every hole in the game. `number` is what the player sees: the place in the championship or on the map.
// Daily holes have none
export const HOLE_BY_ID = new Map([
  ...HOLE_DEFS.map((h) => [h.id, { ...h, number: h.id }]),
  ...MAP_HOLE_DEFS.map((h) => [h.id, { ...h, number: h.spot }]),
  ...DAILY_HOLE_DEFS.map((h) => [h.id, h]),
]);

const CHAMPIONSHIP_IDS = new Set(HOLE_DEFS.map((h) => h.id));
const MAP_IDS = new Set(MAP_HOLE_DEFS.map((h) => h.id));

export function isChampionshipHole(holeId) {
  return CHAMPIONSHIP_IDS.has(holeId);
}

// Map holes keep records: the fewest strokes, then the least time the ball was rolling
export function isMapHole(holeId) {
  return MAP_IDS.has(holeId);
}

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

// The Daily's holes, from the day each pool takes over. A new pool has to start on a day that's still to
// come: changing today's pick would swap the holes in the middle of the day
const DAILY_POOLS = [
  { from: '', holes: HOLE_DEFS },
  { from: '2026-12-26', holes: DAILY_HOLE_DEFS },
];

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
  const { holes } = DAILY_POOLS.findLast((pool) => pool.from <= utcDateStr);
  const classics = holes.filter((h) => h.tier === 'classic').map((h) => h.id);
  const hards = holes.filter((h) => h.tier === 'hard').map((h) => h.id);
  const extremes = holes.filter((h) => h.tier === 'extreme').map((h) => h.id);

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
