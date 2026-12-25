import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookIcon } from '../src/looks/icons.js';
import { MAP_HOLE_DEFS } from '../src/shared/course-data.js';
import { CELEBRATIONS, SKINS, TRAILS, lookCode, parseLook, prizesOf } from '../src/shared/looks.js';

test('each map has a ball and a trail of its own', () => {
  const maps = [...new Set(MAP_HOLE_DEFS.map((h) => h.map))];
  assert.equal(maps.length, 5);
  const prizes = maps.flatMap((map) => prizesOf(map));
  assert.equal(new Set(prizes.map((p) => p.id)).size, 10);
});

test('every look has a picture and survives being saved', () => {
  for (const { id } of [...SKINS, ...TRAILS, ...CELEBRATIONS]) assert.match(lookIcon(id), /<svg/, id);
  for (const { id } of SKINS) assert.equal(parseLook(lookCode(parseLook(`${id}.comet.${CELEBRATIONS[1].id}`))).skin, id);
  assert.equal(parseLook('made-up.look.here').skin, SKINS[0].id);
});
