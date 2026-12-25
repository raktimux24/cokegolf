import { HOLE_BY_ID, HOLE_DEFS, starsFor } from './shared/course-data.js';
import { getLocalPbGhost } from './api.js';
import { pathOf } from './map-mix.js';
import { everyHoleOpen } from './test-version.js';
import { MAPS } from './worlds.js';

const KEY_BESTS = 'beatmyputt_hole_bests_v1';
const KEY_REACH = 'beatmyputt_map_reach_v1'; // The Mountain's. The other maps add their name
const KEY_MAP = 'beatmyputt_map_v1';

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore: the map still works until the page is closed
  }
}

function readBests() {
  try {
    const saved = JSON.parse(read(KEY_BESTS) || 'null');
    if (saved && typeof saved === 'object') return saved;
  } catch {
    // start over below
  }
  return {};
}

// How far the player has got on one map. bests is shared by all of them
class MapProgress {
  constructor(id, bests) {
    this.id = id;
    this.bests = bests;
    this.key = id === 'mountain' ? KEY_REACH : `${KEY_REACH}_${id}`;
    this.path = pathOf(id); // Hole IDs, first spot to last
    this.reach = this.readReach();
    this.moveOn();
  }

  // The furthest open spot, from 1. It's kept apart from the bests, so a spot stays open when the hole on
  // it changes. Before the Mountain had holes of its own it was the championship's 15 in order
  readReach() {
    const saved = Number(read(this.key));
    if (saved >= 1 && saved <= this.path.length) return saved;
    if (this.id !== 'mountain') return 1;
    const firstOpen = HOLE_DEFS.findIndex((h) => !this.bests[h.id]);
    return firstOpen === -1 ? HOLE_DEFS.length : firstOpen + 1;
  }

  // Opens the next spot once the furthest one has been finished
  moveOn() {
    while (this.reach < this.path.length && this.bests[this.path[this.reach - 1]]) this.reach++;
    if (!everyHoleOpen) write(this.key, String(this.reach));
  }

  includes(holeId) {
    return this.path.includes(holeId);
  }

  isReached(holeId) {
    return this.includes(holeId) && this.path.indexOf(holeId) < this.reach;
  }

  // The hole to play next: the furthest open one, or else one that was left out before it. Null when
  // every hole on the path is finished
  get nextId() {
    const furthest = this.path[this.reach - 1];
    return this.bests[furthest] ? this.path.find((id) => !this.bests[id]) ?? null : furthest;
  }

  get finishedCount() {
    return this.path.filter((id) => this.bests[id]).length;
  }

  get starCount() {
    return this.path.reduce((sum, id) => sum + starsFor(this.bests[id], HOLE_BY_ID.get(id).par), 0);
  }

  get starTotal() {
    return this.path.length * 3;
  }

  get isComplete() {
    return this.starCount === this.starTotal;
  }
}

// The fewest strokes the player has taken on each hole, in any way of playing. Which holes are open on the
// maps follows from that. What isn't about one hole is about the map they have open
class HoleProgress {
  constructor() {
    this.bests = {};
    const saved = readBests();
    for (const id of HOLE_BY_ID.keys()) {
      // Holes finished before the map existed left a personal best ghost behind
      const strokes = [saved[id], getLocalPbGhost(id)?.strokes].filter((n) => Number.isInteger(n) && n > 0);
      if (strokes.length > 0) this.bests[id] = Math.min(...strokes);
    }
    this.maps = new Map(MAPS.map(({ id }) => [id, new MapProgress(id, this.bests)]));
    const last = read(KEY_MAP);
    this.map = this.maps.get(last) || this.maps.get('mountain');
  }

  chooseMap(id) {
    this.map = this.maps.get(id);
    write(KEY_MAP, id);
  }

  get path() {
    return this.map.path;
  }

  get reach() {
    return this.map.reach;
  }

  get nextId() {
    return this.map.nextId;
  }

  isOnPath(holeId) {
    return this.map.includes(holeId);
  }

  bestOn(holeId) {
    return this.bests[holeId] ?? null;
  }

  starsOn(holeId) {
    return starsFor(this.bests[holeId], HOLE_BY_ID.get(holeId).par);
  }

  // A hole further along can be open too, if it was finished in a round or through a friend's link
  isOpen(holeId) {
    return everyHoleOpen || Boolean(this.bests[holeId]) || this.map.isReached(holeId);
  }

  get allStars() {
    return [...this.maps.values()].reduce((sum, m) => sum + m.starCount, 0);
  }

  // Choices in the look picker that are a map's prize open up once it's complete
  hasWon({ map }) {
    return !map || this.maps.get(map).isComplete;
  }

  get completeCount() {
    return [...this.maps.values()].filter((m) => m.isComplete).length;
  }

  // Writes down what came from another device. The page has to be loaded again after it
  replace({ bests, reach }) {
    write(KEY_BESTS, JSON.stringify(bests));
    for (const [id, map] of this.maps) write(map.key, String(reach[id]));
  }

  // Says which hole this opens on the open map, if any, and whether it won the map's last star
  finish(holeId, strokes) {
    const { reach, isComplete } = this.map;
    if (!this.bests[holeId] || strokes < this.bests[holeId]) {
      this.bests[holeId] = strokes;
      if (!everyHoleOpen) write(KEY_BESTS, JSON.stringify(this.bests));
    }
    this.map.moveOn();
    return {
      openedId: this.map.reach === reach ? null : this.path[this.map.reach - 1],
      completesMap: !isComplete && this.map.isComplete,
    };
  }
}

export const progress = new HoleProgress();
