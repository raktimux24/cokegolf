import { HOLE_BY_ID, starsFor } from './shared/course-data.js';
import { getLocalPbGhost } from './api.js';
import { drawMapPath } from './map-mix.js';

const KEY_BESTS = 'beatmyputt_hole_bests_v1';

function readBests() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_BESTS) || 'null');
    if (saved && typeof saved === 'object') return saved;
  } catch {
    // start over below
  }
  return {};
}

// How far the player has got on their hole map: the fewest strokes they've taken on each hole, in any
// way of playing. Which holes are open follows from that
class HoleProgress {
  constructor() {
    this.path = drawMapPath(); // Hole IDs, first spot to last
    this.bests = {};
    const saved = readBests();
    for (const id of HOLE_BY_ID.keys()) {
      // Holes finished before the map existed left a personal best ghost behind
      const strokes = [saved[id], getLocalPbGhost(id)?.strokes].filter((n) => Number.isInteger(n) && n > 0);
      if (strokes.length > 0) this.bests[id] = Math.min(...strokes);
    }
  }

  isOnPath(holeId) {
    return this.path.includes(holeId);
  }

  bestOn(holeId) {
    return this.bests[holeId] ?? null;
  }

  starsOn(holeId) {
    return starsFor(this.bests[holeId], HOLE_BY_ID.get(holeId).par);
  }

  // The first hole on the path that hasn't been finished, or null when they all have
  get nextId() {
    return this.path.find((id) => !this.bests[id]) ?? null;
  }

  // A hole further along can be open too, if it was finished in a round or through a friend's link
  isOpen(holeId) {
    return Boolean(this.bests[holeId]) || holeId === this.nextId;
  }

  get finishedCount() {
    return this.path.filter((id) => this.bests[id]).length;
  }

  get starCount() {
    return this.path.reduce((sum, id) => sum + this.starsOn(id), 0);
  }

  // Returns the hole this opens on the path, or null
  finish(holeId, strokes) {
    const before = this.nextId;
    if (!this.bests[holeId] || strokes < this.bests[holeId]) {
      this.bests[holeId] = strokes;
      try {
        localStorage.setItem(KEY_BESTS, JSON.stringify(this.bests));
      } catch {
        // ignore: the map still works until the page is closed
      }
    }
    return this.nextId === before ? null : this.nextId;
  }
}

export const progress = new HoleProgress();
