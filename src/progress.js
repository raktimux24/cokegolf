import { HOLE_DEFS, starsFor } from './shared/course-data.js';
import { getLocalPbGhost } from './api.js';
import { everyHoleOpen } from './test-version.js';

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

// How far the player has got on the hole map: the fewest strokes they've taken on each hole, in any
// way of playing. Which holes are open follows from that
class HoleProgress {
  constructor() {
    this.bests = {};
    const saved = readBests();
    for (const { id } of HOLE_DEFS) {
      // Holes finished before the map existed left a personal best ghost behind
      const strokes = [saved[id], getLocalPbGhost(id)?.strokes].filter((n) => Number.isInteger(n) && n > 0);
      if (strokes.length > 0) this.bests[id] = Math.min(...strokes);
    }
  }

  bestOn(holeId) {
    return this.bests[holeId] ?? null;
  }

  starsOn(hole) {
    return starsFor(this.bests[hole.id], hole.par);
  }

  // The first hole on the path that hasn't been finished, or null when they all have
  get nextId() {
    return HOLE_DEFS.find((h) => !this.bests[h.id])?.id ?? null;
  }

  // A hole further along can be open too, if it was finished in a round or through a friend's link
  isOpen(holeId) {
    return everyHoleOpen || Boolean(this.bests[holeId]) || holeId === this.nextId;
  }

  get finishedCount() {
    return HOLE_DEFS.filter((h) => this.bests[h.id]).length;
  }

  get starCount() {
    return HOLE_DEFS.reduce((sum, h) => sum + this.starsOn(h), 0);
  }

  // Returns the hole this opens on the path, or null
  finish(holeId, strokes) {
    const before = this.nextId;
    if (!this.bests[holeId] || strokes < this.bests[holeId]) {
      this.bests[holeId] = strokes;
      if (!everyHoleOpen) this.save();
    }
    return this.nextId === before ? null : this.nextId;
  }

  save() {
    try {
      localStorage.setItem(KEY_BESTS, JSON.stringify(this.bests));
    } catch {
      // ignore: the map still works until the page is closed
    }
  }
}

export const progress = new HoleProgress();
