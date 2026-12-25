import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMapHole } from '../src/courses/index.js';
import { whyImpossible } from '../src/shared/record-check.js';
import { Robot } from './lib/robot.mjs';

const HOLE = 101;
const hole = createMapHole(HOLE);
const robot = new Robot(hole, 5);
const rounds = Array.from({ length: 24 }, () => robot.play({ fps: 60, maxStrokes: 30 })).filter((r) => r.keyframes);
const honest = rounds[0];

// A path that goes straight through these points at this speed, the way a cheat would draw one
function drawn(points, speed = 5) {
  const frames = [[0, ...points[0]], [0, ...points[0]]];
  let ms = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const steps = Math.max(1, Math.ceil((Math.hypot(b[0] - a[0], b[2] - a[2]) / speed) * (1000 / 75)));
    for (let s = 1; s <= steps; s++) frames.push([(ms += 75), ...a.map((v, k) => v + ((b[k] - v) * s) / steps)]);
  }
  return frames;
}
const at = ({ x, z }, y = 0.14) => [x, y, z];

test('honest rounds pass', () => {
  assert.ok(rounds.length > 5);
  for (const { strokes, keyframes } of rounds) assert.equal(whyImpossible(HOLE, strokes, keyframes), null);
});

test('three made-up points are refused', () => {
  assert.ok(whyImpossible(HOLE, 1, [[0, ...at(hole.tee)], [1500, 0, 0.14, 0], [3000, ...at(hole.cup)]]));
});

test('a path from another place than the tee is refused', () => {
  assert.equal(whyImpossible(HOLE, 1, drawn([[1, 0.14, 1], at(hole.cup)])), 'not from the tee');
});

test('a path that never reaches the cup is refused', () => {
  assert.equal(whyImpossible(HOLE, honest.strokes, honest.keyframes.slice(0, -4)), 'not in the cup');
});

test('a round with its clock at double speed is refused', () => {
  const quick = honest.keyframes.map(([ms, ...spot]) => [Math.round(ms / 2), ...spot]);
  assert.ok(whyImpossible(HOLE, honest.strokes, quick));
});

test("another hole's round is refused", () => {
  assert.ok(whyImpossible(405, honest.strokes, honest.keyframes));
});

// The straight line from tee to cup, on every hole where a wall or the edge is in the way
test('straight to the cup through a wall is refused', () => {
  for (const id of [108, 205, 502, 603, 709]) {
    const { tee, cup } = createMapHole(id);
    assert.ok(whyImpossible(id, 1, drawn([at(tee), at(cup)])), `hole ${id}`);
  }
});

test('nearly no round of several shots can be passed off as one', () => {
  const several = rounds.filter((r) => r.strokes > 1);
  const caught = several.filter((r) => whyImpossible(HOLE, 1, r.keyframes));
  assert.ok(several.length > 4 && caught.length >= several.length * 0.8, `${caught.length} of ${several.length}`);
});
