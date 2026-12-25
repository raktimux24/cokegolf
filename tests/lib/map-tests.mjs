import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMapHole, createMapHoles } from '../../src/courses/index.js';
import { MAP_HOLE_DEFS } from '../../src/shared/course-data.js';
import { whyImpossible } from '../../src/shared/record-check.js';
import { Robot } from './robot.mjs';

// The robot is blind to the steps between these stones, and gives up
const TOO_HARD_FOR_A_ROBOT = [511];

// Each hole of a map can be finished, and what was played counts as a record: on a fast screen and a slow one.
// isOurs picks the holes when a map is spread over files, which run side by side
export function testMap(mapId, isOurs = () => true) {
  const defs = MAP_HOLE_DEFS.filter((h) => h.map === mapId);

  test(`${mapId}: the holes stand in the order of the list`, () => {
    assert.deepEqual(createMapHoles(mapId).map((h) => h.id), defs.map((h) => h.id));
  });

  for (const { id, name, par } of defs.filter((h) => isOurs(h.id))) {
    test(`${mapId}: ${name} (${id})`, { skip: TOO_HARD_FOR_A_ROBOT.includes(id) }, () => {
      const robot = new Robot(createMapHole(id), id);
      const rounds = [60, 60, 30, 25, 120].map((fps) => robot.play({ fps, maxStrokes: 40 })).filter((r) => r.keyframes);
      assert.ok(rounds.length > 0, 'nobody got the ball in the cup');
      const fewest = Math.min(...rounds.map((r) => r.strokes));
      assert.ok(fewest <= par + 6, `took ${fewest} strokes on a par ${par}`);
      for (const { strokes, keyframes } of rounds) assert.equal(whyImpossible(id, strokes, keyframes), null);
    });
  }
}
