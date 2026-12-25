import { BALL_RADIUS } from '../../src/holes.js';
import { GhostRecorder, holeClock } from '../../src/ghosts.js';
import { GolfPhysics } from '../../src/physics.js';

const CELL = 0.2;
const X0 = -6;
const Z0 = -9;
const WIDE = 61;
const HIGH = 90;
const NEIGHBOURS = [1, -1, WIDE, -WIDE, WIDE + 1, WIDE - 1, -WIDE + 1, -WIDE - 1];
const MAX_SECONDS = 25; // No honest roll takes longer
const MAX_SPEED = 11.6;

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function distanceToWall(w, x, z) {
  const dx = w.x2 - w.x1;
  const dz = w.z2 - w.z1;
  const t = Math.max(0, Math.min(1, ((x - w.x1) * dx + (z - w.z1) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - w.x1 - t * dx, z - w.z1 - t * dz);
}

const HIGHEST_STEP = 0.19; // The ball bounces off anything higher

// Plays a hole the way a fair human does: it knows the way to the cup, aims along it, and misses a little.
// What it plays is recorded with the game's own recorder
export class Robot {
  constructor(hole, seed = hole.id) {
    this.hole = hole;
    this.mesh = hole.buildMesh();
    this.random = seededRandom(seed);
    this.physics = new GolfPhysics();
    this.stones = hole.stones?.map((s) => ({ ...s }));
    this.findWay();
  }

  gauss() {
    return Math.sqrt(-2 * Math.log(this.random() + 1e-12)) * Math.cos(2 * Math.PI * this.random());
  }

  isFree(x, z) {
    const { walls, circles, movingBoxes } = this.hole;
    return (
      walls.every((w) => distanceToWall(w, x, z) > 0.13) &&
      circles.every((c) => c.move || Math.hypot(x - c.x, z - c.z) > c.r + 0.12) &&
      movingBoxes.every((b) => b.move || Math.abs(x - b.x) > b.halfW + 0.12 || Math.abs(z - b.z) > b.halfD + 0.12)
    );
  }

  cellAt(x, z) {
    return Math.round((x - X0) / CELL) + WIDE * Math.round((z - Z0) / CELL);
  }

  spotOf(i) {
    return { x: X0 + (i % WIDE) * CELL, z: Z0 + Math.floor(i / WIDE) * CELL };
  }

  // How far every spot is from the cup, going around walls and water where there's a way
  findWay() {
    const { hole } = this;
    const cells = Array.from({ length: WIDE * HIGH }, (_, i) => {
      const { x, z } = this.spotOf(i);
      if (!this.isFree(x, z)) return null;
      const s = hole.surfaceAt(x, z);
      return { ground: s.type !== 'oob' && s.type !== 'water', h: s.height };
    });
    this.far = new Float64Array(cells.length).fill(1e9);
    this.next = new Int32Array(cells.length).fill(-1);
    const start = this.cellAt(hole.cup.x, hole.cup.z);
    this.far[start] = 0;
    const queue = [[0, start]];
    while (queue.length > 0) {
      let m = 0;
      for (let k = 1; k < queue.length; k++) if (queue[k][0] < queue[m][0]) m = k;
      const [d, i] = queue.splice(m, 1)[0];
      if (d > this.far[i]) continue;
      const reach = (j, cost) => {
        if (d + cost >= this.far[j]) return;
        this.far[j] = d + cost;
        this.next[j] = i;
        queue.push([d + cost, j]);
      };
      for (const step of NEIGHBOURS) {
        const j = i + step;
        if (!cells[j] || !cells[i] || Math.abs((j % WIDE) - (i % WIDE)) > 1) continue;
        if (cells[j].ground && cells[i].ground && cells[i].h - cells[j].h > HIGHEST_STEP) continue;
        reach(j, CELL * (Math.abs(step) === 1 || Math.abs(step) === WIDE ? 1 : 1.414) * (cells[j].ground ? 1 : 4));
      }
      for (const t of hole.tunnels || []) {
        const at = this.spotOf(i);
        if (Math.hypot(at.x - t.exit.x, at.z - t.exit.z) < CELL * 0.8) reach(this.cellAt(t.x, t.z), 0.5);
      }
    }
  }

  distanceLeft(x, z) {
    const i = this.cellAt(x, z);
    return Math.min(this.far[i] ?? 1e9, ...NEIGHBOURS.map((n) => this.far[i + n] ?? 1e9));
  }

  // Whether the ball can roll there in a straight line
  canSee(x, z, tx, tz) {
    const len = Math.hypot(tx - x, tz - z);
    let height = Infinity;
    for (let s = 0.15; s < len; s += 0.1) {
      const [sx, sz] = [x + ((tx - x) * s) / len, z + ((tz - z) * s) / len];
      if (!this.isFree(sx, sz)) return false;
      const next = this.hole.surfaceAt(sx, sz).height;
      if (next - height > HIGHEST_STEP) return false;
      height = next;
    }
    return true;
  }

  shotsFrom(x, z, manyIdeas) {
    let i = this.cellAt(x, z);
    if (this.far[i] > 1e8) i = NEIGHBOURS.map((n) => i + n).reduce((a, b) => (this.far[b] < this.far[a] ? b : a), i);
    const way = [];
    for (let k = 0; i >= 0 && k < 400; k++) {
      way.push(this.spotOf(i));
      i = this.next[i];
    }
    const seen = way.filter((s) => Math.hypot(s.x - x, s.z - z) > 0.1 && this.canSee(x, z, s.x, s.z));
    const target = seen.at(-1) || way[1] || this.hole.cup;
    const angle = Math.atan2(target.z - z, target.x - x);
    const enough = Math.sqrt(1.6 * Math.hypot(target.x - x, target.z - z) + 0.6);
    const angles = manyIdeas ? [0, -0.12, 0.12, -0.25, 0.25] : [0];
    const speeds = manyIdeas ? [2.2, 3.2, 4.2, 5.2, 6.4, 7.8, 9.5] : [0.8, 1.1, 1.5, 2].map((f) => enough * f);
    return angles.flatMap((off) => speeds.map((speed) => ({ angle: angle + off, speed })));
  }

  withMiss({ angle, speed }) {
    return {
      angle: angle + this.gauss() * 0.06,
      speed: Math.max(0.95, Math.min(MAX_SPEED, speed * (1 + this.gauss() * 0.1))),
    };
  }

  // Rolls one shot out. onStep sees every step the game would draw
  roll(x, z, { angle, speed }, clock, stepSize, onStep) {
    const { physics, hole, mesh } = this;
    physics.placeAt(hole, x, z);
    physics.shoot(Math.cos(angle), Math.sin(angle), speed);
    let t = clock;
    let events;
    let seconds = 0;
    do {
      const dt = stepSize();
      t += dt;
      seconds += dt;
      mesh.update(dt, t);
      if (onStep) holeClock.roll(Math.min(dt, 0.04));
      events = physics.step(hole, dt);
      onStep?.();
    } while (!physics.sunk && !events.water && !events.oob && (physics.moving || physics.tunnel) && seconds < MAX_SECONDS);
    return {
      x: physics.pos.x,
      z: physics.pos.z,
      sunk: physics.sunk,
      lost: events.water || events.oob,
      endless: seconds >= MAX_SECONDS,
      clock: t,
    };
  }

  think(x, z, tries, manyIdeas) {
    const { hole } = this;
    const kept = hole.stones?.map((s) => ({ ...s }));
    const ideas = this.shotsFrom(x, z, manyIdeas).map((shot) => {
      let score = 0;
      for (let k = 0; k < tries; k++) {
        const end = this.roll(x, z, this.withMiss(shot), this.random() * 60, () => 1 / 30);
        kept?.forEach((s, i) => Object.assign(hole.stones[i], s));
        score += end.sunk ? -4 : end.lost ? this.distanceLeft(x, z) + 5 : Math.min(60, this.distanceLeft(end.x, end.z));
      }
      return { ...shot, score };
    });
    return ideas.sort((a, b) => a.score - b.score);
  }

  // One go at the hole. fps is how fast the pretend phone is. Null strokes when it gave up
  play({ fps = 60, maxStrokes = 12 } = {}) {
    const { hole, physics } = this;
    this.stones?.forEach((s, i) => Object.assign(hole.stones[i], s));
    this.openers ||= this.think(hole.tee.x, hole.tee.z, 4, true).slice(0, 3);
    const recorder = new GhostRecorder();
    holeClock.reset(true);
    holeClock.start();
    let { x, z } = hole.tee;
    let clock = this.random() * 60;
    let strokes = 0;
    physics.placeAt(hole, x, z);
    recorder.begin(physics.pos);
    const stepSize = () => (1 / fps) * (0.8 + this.random() * 0.4);
    const trouble = { lost: 0, endless: 0, stuck: false };
    while (strokes < maxStrokes) {
      const shot = strokes === 0 ? this.openers[Math.floor(this.random() * 3)] : this.think(x, z, 1, false)[0];
      clock += this.random() * 4;
      physics.placeAt(hole, x, z); // Thinking moved it
      recorder.sample(physics.pos, true); // As the game does for each shot
      const end = this.roll(x, z, this.withMiss(shot), clock, stepSize, () => {
        if (physics.moving) recorder.sample(physics.pos);
      });
      clock = end.clock;
      strokes++;
      if (end.sunk) {
        const keyframes = recorder.finish({ x: hole.cup.x, y: physics.pos.y, z: hole.cup.z });
        return { strokes, keyframes, ...trouble };
      }
      if (end.endless) trouble.endless++;
      if (end.lost) {
        strokes++;
        trouble.lost++;
        recorder.sample(physics.pos, true);
        recorder.sample(physics.pos, true);
        physics.placeAt(hole, x, z);
        recorder.sample(physics.pos, true);
      } else {
        ({ x, z } = end);
        if (this.distanceLeft(x, z) > 1e8) trouble.stuck = true;
      }
    }
    return { strokes: null, keyframes: null, ...trouble };
  }
}

export { BALL_RADIUS };
