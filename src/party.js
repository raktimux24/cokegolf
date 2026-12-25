// Shot-by-shot Pass-and-Play Local Multiplayer session (2-4 players on one device).
// Waiting players appear as translucent non-blocking markers where their balls rest.

import { MAX_HOLE_STROKES, calculateHolePoints } from './shared/course-data.js';

export const PARTY_PALETTE = [
  { hex: 0xf2600c, css: '#f2600c', badgeBg: '#f2600c', badgeText: '#ffffff', label: 'Orange' },
  { hex: 0x0ea5e9, css: '#0ea5e9', badgeBg: '#0ea5e9', badgeText: '#ffffff', label: 'Sky' },
  { hex: 0x10b981, css: '#10b981', badgeBg: '#10b981', badgeText: '#ffffff', label: 'Mint' },
  { hex: 0xa855f7, css: '#a855f7', badgeBg: '#a855f7', badgeText: '#ffffff', label: 'Violet' },
];

export class PartySession {
  constructor({ names, holes, courseTitle = 'Pass & Play' }) {
    const cleanNames = names.slice(0, 4).map((n, i) => String(n || '').trim().slice(0, 12) || `Player ${i + 1}`);
    if (cleanNames.length < 2) throw new Error('Pass & Play requires at least 2 players');
    this.holes = holes;
    this.courseTitle = courseTitle;
    this.holeIdx = 0;
    this.turnIdx = 0;
    this.finished = false;
    this.players = cleanNames.map((name, i) => ({
      index: i,
      name,
      color: PARTY_PALETTE[i % PARTY_PALETTE.length],
      pos: { x: 0, z: 0 },
      lastSafe: { x: 0, z: 0 },
      hasShot: false,
      strokes: 0,
      sunk: false,
      scores: [],
      points: [],
    }));
    this.startHole(0);
  }

  get currentHole() {
    return this.holes[this.holeIdx];
  }

  get activePlayer() {
    return this.players[this.turnIdx];
  }

  startHole(index) {
    this.holeIdx = index;
    const hole = this.holes[index];
    // Rotate tee-off order each hole so everyone gets first tee honors fairly
    this.turnIdx = index % this.players.length;
    for (const p of this.players) {
      p.pos = { x: hole.tee.x, z: hole.tee.z };
      p.lastSafe = { x: hole.tee.x, z: hole.tee.z };
      p.hasShot = false;
      p.strokes = 0;
      p.sunk = false;
    }
  }

  // Called when the active player launches a shot
  recordShotStart() {
    const p = this.activePlayer;
    p.hasShot = true;
    p.strokes = Math.min(MAX_HOLE_STROKES, p.strokes + 1);
    return p.strokes;
  }

  // Called when the active player's ball splashes/OOB (+1 penalty stroke, returns to last safe lie, turn passes)
  completeSplash() {
    const p = this.activePlayer;
    p.strokes = Math.min(MAX_HOLE_STROKES, p.strokes + 1);
    p.pos = { ...p.lastSafe };
    if (p.strokes >= MAX_HOLE_STROKES) {
      return this.completeSink();
    }
    return this.advanceTurn();
  }

  // Called when the active player's ball stops rolling without sinking
  completeShotRest(x, z) {
    const p = this.activePlayer;
    p.pos = { x, z };
    p.lastSafe = { x, z };
    if (p.strokes >= MAX_HOLE_STROKES) {
      return this.completeSink();
    }
    return this.advanceTurn();
  }

  // Called when the active player sinks the cup (or hits MAX_HOLE_STROKES)
  completeSink() {
    const p = this.activePlayer;
    const hole = this.currentHole;
    p.sunk = true;
    p.pos = { x: hole.cup.x, z: hole.cup.z };
    p.scores[this.holeIdx] = p.strokes;
    p.points[this.holeIdx] = calculateHolePoints(p.strokes, hole.par);
    return this.advanceTurn();
  }

  advanceTurn() {
    const total = this.players.length;
    for (let step = 1; step <= total; step++) {
      const next = (this.turnIdx + step) % total;
      if (!this.players[next].sunk) {
        this.turnIdx = next;
        return { kind: 'nextTurn', player: this.players[next] };
      }
    }
    // Every player finished this hole!
    const isLastHole = this.holeIdx >= this.holes.length - 1;
    if (isLastHole) {
      this.finished = true;
      return { kind: 'roundComplete', standings: this.standings() };
    }
    return { kind: 'holeComplete', nextHoleIdx: this.holeIdx + 1, standings: this.standings() };
  }

  // Waiting players who have already teed off on this hole and haven't sunk yet
  waitingMarkers() {
    return this.players.filter((p, i) => i !== this.turnIdx && p.hasShot && !p.sunk);
  }

  standings() {
    return this.players
      .map((p) => {
        const totalStrokes = p.scores.reduce((sum, s) => sum + (typeof s === 'number' ? s : 0), 0);
        const totalPoints = p.points.reduce((sum, pt) => sum + (typeof pt === 'number' ? pt : 0), 0);
        return {
          index: p.index,
          name: p.name,
          color: p.color,
          scores: [...p.scores],
          totalStrokes,
          totalPoints,
          holesDone: p.scores.filter((s) => typeof s === 'number').length,
        };
      })
      .sort((a, b) => a.totalStrokes - b.totalStrokes || b.totalPoints - a.totalPoints || a.index - b.index);
  }
}
