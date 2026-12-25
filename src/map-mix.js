import { MAP_SPOTS, holeIdsForSpot } from './shared/course-data.js';

const KEY_MIX = 'beatmyputt_map_mix_v1';

function readMix() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_MIX) || 'null');
    if (Array.isArray(saved)) return saved;
  } catch {
    // draw a new one below
  }
  return [];
}

// The holes on this player's Mountain, from the first spot to the last. They're drawn once and written down,
// so the map stays the same on every visit. The IDs are kept, not a seed: that way holes added to the
// pool later don't reshuffle anyone's map
function drawMapPath() {
  const saved = readMix();
  const path = Array.from({ length: MAP_SPOTS }, (_, i) => {
    const pool = holeIdsForSpot('mountain', i + 1);
    return pool.includes(saved[i]) ? saved[i] : pool[Math.floor(Math.random() * pool.length)];
  });
  saveMix(path);
  return path;
}

export function saveMix(path) {
  try {
    localStorage.setItem(KEY_MIX, JSON.stringify(path));
  } catch {
    // ignore: the map still works until the page is closed
  }
}

// The other maps are the same for everyone
export function pathOf(mapId) {
  if (mapId === 'mountain') return drawMapPath();
  return Array.from({ length: MAP_SPOTS }, (_, i) => holeIdsForSpot(mapId, i + 1)[0]);
}
