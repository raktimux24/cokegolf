import { BALL_RADIUS } from '../holes.js';
import { createMapHole } from '../courses/index.js';
import { MAX_HOLE_STROKES } from './course-data.js';

// Looks at the path a record came with and says why it can't have been played, or null if it can. The
// server holds the same holes as the game, so a made-up path has to start on the tee, stay on the course,
// go around the walls and end in the cup, and a round can't claim fewer strokes than its path shows. It also has to
// be written down the way the game does it (see GhostRecorder in src/ghosts.js).
// Every limit leaves room to spare: refusing an honest record is worse than letting a clever fake through

const FULL_RECORDING = 429; // A longer round stops being recorded, and then jumps to the cup
const LONGEST_GAP_MS = 120; // A point every 75 ms, plus the 40 ms that one frame lasts at most
const SHORTEST_GAP_MS = 75; // Only a shot or a lost ball is written down sooner
const TOP_SPEED = 13.5;
const SLACK = 0.25;
const TUNNEL_DEPTH = 1.4; // The mouth can lie higher than the ground above the tunnel
const WALL_END = 0.3; // Closer than this to where a wall stops, a straight line can cut the corner

const built = new Map();

function holeById(id) {
  if (!built.has(id)) built.set(id, createMapHole(id));
  return built.get(id);
}

// Some shapes take a while to trace, and a server gets only a few milliseconds for each request. They're made
// while it starts, which also gets the code up to speed for the rest
const SLOW_TO_BUILD = [210, 409, 502, 503, 504, 506, 508, 510, 512, 514, 702, 707, 709, 712];

export function getReady() {
  SLOW_TO_BUILD.forEach(holeById);
}

const flat = (a, b) => Math.hypot(b[1] - a[1], b[3] - a[3]);

// Where two lines cross, from 0 to 1 along the first. Null if they don't
function crossing(a, b, w) {
  const dx = b[1] - a[1];
  const dz = b[3] - a[3];
  const wx = w.x2 - w.x1;
  const wz = w.z2 - w.z1;
  const turn = dx * wz - dz * wx;
  if (Math.abs(turn) < 1e-9) return null;
  const t = ((w.x1 - a[1]) * wz - (w.z1 - a[3]) * wx) / turn;
  const u = ((w.x1 - a[1]) * dz - (w.z1 - a[3]) * dx) / turn;
  return t > 0 && t < 1 && u >= 0 && u < 1 ? t : null;
}

// Straight through: an odd number of walls between two points
function goesThroughWall(hole, a, b) {
  let crossed = 0;
  for (const w of hole.walls) {
    const t = crossing(a, b, w);
    if (t === null) continue;
    const x = a[1] + (b[1] - a[1]) * t;
    const z = a[3] + (b[3] - a[3]) * t;
    const isEnd = (px, pz) => Math.hypot(px - x, pz - z) < WALL_END;
    const longWall = Math.hypot(w.x2 - w.x1, w.z2 - w.z1) > WALL_END * 2;
    if (longWall && (isEnd(w.x1, w.z1) || isEnd(w.x2, w.z2))) return false;
    crossed++;
  }
  return crossed % 2 === 1;
}

// Inside a tree, a hay bale or anything else that never moves
function isInsideThing({ circles, movingBoxes }, [, x, , z]) {
  return (
    circles.some((c) => !c.move && Math.hypot(x - c.x, z - c.z) < c.r) ||
    movingBoxes.some((b) => !b.move && Math.abs(x - b.x) < b.halfW && Math.abs(z - b.z) < b.halfD)
  );
}

function isInTunnel(hole, a, b) {
  return (hole.tunnels || []).some(({ x, z, r, roams = 0, exit }) => {
    const dx = exit.x - x;
    const dz = exit.z - z;
    const len = dx * dx + dz * dz || 1;
    const nearLine = ([, px, , pz]) => {
      const t = Math.max(0, Math.min(1, ((px - x) * dx + (pz - z) * dz) / len));
      return Math.hypot(px - x - t * dx, pz - z - t * dz) < r + roams + SLACK;
    };
    return nearLine(a) && nearLine(b);
  });
}

// The ball falls into the water or off the course, and is about to be put back
const isLostSoon = (frames, i) => [i, i + 1, i + 2].some((k) => frames[k + 1]?.[0] === frames[k]?.[0] && frames[k + 1]);

// Each shot writes down where the ball lies, however short the last point was ago. A lost ball costs a stroke
// and writes three points at the same time, where the next shot adds its own
function countShots(frames) {
  let shots = 0;
  for (let i = 0, end; i < frames.length; i = end) {
    end = i + 1;
    while (end < frames.length && frames[end][0] === frames[i][0]) end++;
    if (end === frames.length && i > 0) break; // In the cup
    if (end - i >= 4) shots += 2;
    else if (i === 0 || end - i > 1 || frames[i][0] - frames[i - 1][0] < SHORTEST_GAP_MS) shots++;
  }
  return shots;
}

export function whyImpossible(holeId, strokes, frames) {
  const hole = holeById(holeId);
  const first = frames[0];
  const last = frames.at(-1);
  if (first[0] !== 0 || Math.hypot(first[1] - hole.tee.x, first[3] - hole.tee.z) > 0.05) return 'not from the tee';
  if (Math.hypot(last[1] - hole.cup.x, last[3] - hole.cup.z) > 0.05) return 'not in the cup';
  if (frames[1][0] !== 0) return 'no first shot';
  const shots = countShots(frames);
  if (strokes < MAX_HOLE_STROKES && strokes < shots) return `${shots} shots or more`;

  const cutShort = frames.length >= FULL_RECORDING;
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1];
    const b = frames[i];
    const ms = b[0] - a[0];
    const dist = flat(a, b);
    if (cutShort && i === frames.length - 1) break;
    if (ms > LONGEST_GAP_MS) return 'a gap in the path';

    // Back to where a shot was played from: after a splash, or because the player asked for it
    if (dist > (TOP_SPEED * ms) / 1000 + SLACK && !isInTunnel(hole, a, b)) {
      if (!frames.slice(0, i).some((f) => flat(f, b) < 1)) return 'too fast';
      continue;
    }

    const ground = hole.surfaceAt(b[1], b[3]);
    const above = b[2] - BALL_RADIUS - ground.height;
    const lost = isLostSoon(frames, i);
    const under = isInTunnel(hole, a, b);
    if (above < (under ? -TUNNEL_DEPTH : 0) - SLACK && i < frames.length - 1 && !lost) return 'under the ground';
    if ((ground.type === 'oob' || ground.type === 'water') && above < 0.01 && !lost && !under) return 'off the course';
    if (!under && goesThroughWall(hole, a, b)) return 'through a wall';
    if (!under && above < 0.05 && isInsideThing(hole, b)) return 'through something solid';
  }
  return null;
}
