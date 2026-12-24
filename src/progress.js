import { HOLE_BY_ID, HOLE_DEFS, starsFor } from './shared/course-data.js';
import { getLocalPbGhost } from './api.js';
import { drawMapPath } from './map-mix.js';
import { everyHoleOpen } from './test-version.js';

const KEY_BESTS = 'beatmyputt_hole_bests_v1';
const KEY_REACH = 'beatmyputt_map_reach_v1';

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
    this.reach = this.readReach();
    this.moveOn();
  }

  // The furthest open spot, from 1. It's kept apart from the bests, so a spot stays open when the hole on
  // it changes. Before the map had holes of its own it was the championship's 15 in order
  readReach() {
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(KEY_REACH));
    } catch {
      // work it out below
    }
    if (saved >= 1 && saved <= this.path.length) return saved;
    const firstOpen = HOLE_DEFS.findIndex((h) => !this.bests[h.id]);
    return firstOpen === -1 ? HOLE_DEFS.length : firstOpen + 1;
  }

  // Opens the next spot once the furthest one has been finished
  moveOn() {
    while (this.reach < this.path.length && this.bests[this.path[this.reach - 1]]) this.reach++;
    if (everyHoleOpen) return;
    try {
      localStorage.setItem(KEY_REACH, String(this.reach));
    } catch {
      // ignore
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

  // The hole to play next: the furthest open one, or else one that was left out before it. Null when
  // every hole on the path is finished
  get nextId() {
    const furthest = this.path[this.reach - 1];
    return this.bests[furthest] ? this.path.find((id) => !this.bests[id]) ?? null : furthest;
  }

  // A hole further along can be open too, if it was finished in a round or through a friend's link
  isOpen(holeId) {
    return (
      everyHoleOpen ||
      Boolean(this.bests[holeId]) ||
      (this.isOnPath(holeId) && this.path.indexOf(holeId) < this.reach)
    );
  }

  get finishedCount() {
    return this.path.filter((id) => this.bests[id]).length;
  }

  get starCount() {
    return this.path.reduce((sum, id) => sum + this.starsOn(id), 0);
  }

  // Returns the hole this opens on the path, or null
  finish(holeId, strokes) {
    const before = this.reach;
    if (!this.bests[holeId] || strokes < this.bests[holeId]) {
      this.bests[holeId] = strokes;
      if (!everyHoleOpen) this.save();
    }
    this.moveOn();
    return this.reach === before ? null : this.path[this.reach - 1];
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
