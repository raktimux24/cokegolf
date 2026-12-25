import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createMapHole } from '../src/courses/index.js';
import { MAP_HOLE_DEFS } from '../src/shared/course-data.js';
import { Robot } from './lib/robot.mjs';
import { playerKey, startServer } from './lib/server.mjs';

const COAST = MAP_HOLE_DEFS.filter((h) => h.map === 'coast').map((h) => h.id);
const HOLE = COAST[0];
const played = new Map(); // Hole ID -> rounds, best first
const server = startServer();

function roundsOn(holeId, count) {
  const robot = new Robot(createMapHole(holeId), holeId);
  const rounds = [];
  for (let i = 0; rounds.length < count && i < 30; i++) {
    const round = robot.play({ fps: 60, maxStrokes: 40 });
    if (round.keyframes) rounds.push({ strokes: round.strokes, keyframes: round.keyframes, ms: round.keyframes.at(-1)[0] });
  }
  return rounds.sort((a, b) => a.strokes - b.strokes || a.ms - b.ms);
}

const send = (letter, nickname, holeId, round) =>
  server.post('/api/records', { playerKey: playerKey(letter), nickname, holeId, strokes: round.strokes, keyframes: round.keyframes, look: '' });
const board = (letter, nickname, mapId = 'coast') => server.post('/api/records/map', { playerKey: playerKey(letter), nickname, mapId });

before(() => {
  for (const id of [...COAST, 101, 201]) played.set(id, roundsOn(id, id === HOLE ? 4 : 2));
});

test('a first record goes on the list', async () => {
  const [, , third] = played.get(HOLE);
  const { status, data } = await send('a', 'Ann', HOLE, third);
  assert.equal(status, 200);
  assert.equal(data.mine.rank, 1);
  assert.equal(data.total, 1);
});

test('a better round by someone else takes the first place, and the loser hears of it', async () => {
  const [, second] = played.get(HOLE);
  const { data } = await send('b', 'Bob', HOLE, second);
  assert.equal(data.mine.rank, 1);
  assert.equal(data.total, 2);
  const ann = data.top[1].id;
  const news = await server.get(`/api/ghost-wins?after=0&ids=${ann}`);
  assert.equal(news.data.wins[0].nickname, 'Bob');
});

test("a worse round changes nothing, a better one replaces the player's own line", async () => {
  const [best, , , worst] = played.get(HOLE);
  const [, , third] = played.get(HOLE);
  assert.equal((await send('a', 'Ann', HOLE, worst)).data.mine.strokes, third.strokes);
  const { data } = await send('a', 'Ann', HOLE, best);
  assert.equal(data.mine.rank, 1);
  assert.equal(data.total, 2);
});

test('impossible records are refused and leave nothing behind', async () => {
  const [best] = played.get(HOLE);
  const count = () => server.db.prepare('SELECT COUNT(*) AS n FROM hole_ghosts').get().n;
  const before = count();
  const fakes = {
    'three points': { strokes: 1, keyframes: [[0, ...best.keyframes[0].slice(1)], [2000, 0, 0.14, 0], [4000, ...best.keyframes.at(-1).slice(1)]] },
    'not in the cup': { strokes: best.strokes, keyframes: best.keyframes.slice(0, -5) },
    'four times as fast': { strokes: best.strokes, keyframes: best.keyframes.map(([ms, ...p]) => [Math.round(ms / 4), ...p]) },
  };
  for (const [name, fake] of Object.entries(fakes)) assert.equal((await send('c', 'Cheat', HOLE, fake)).status, 400, name);
  assert.equal((await send('c', 'Cheat', 3, best)).status, 400, 'a championship hole');
  assert.equal((await send('c', 'Cheat', HOLE, { ...best, strokes: 0 })).status, 400, 'no strokes');
  assert.equal(count(), before);
});

test('a map total needs all 15 holes', async () => {
  for (const id of COAST.slice(0, 14)) await send('a', 'Ann', id, played.get(id)[1] || played.get(id)[0]);
  const { data } = await board('a', 'Ann');
  assert.equal(data.done, 14);
  assert.equal(data.mine, null);
  assert.equal(data.total, 0);
});

test('the total is the 15 records added up', async () => {
  for (const id of COAST) await send('a', 'Ann', id, played.get(id)[0]);
  const { data } = await board('a', 'Ann');
  const best = COAST.map((id) => played.get(id)[0]);
  assert.equal(data.done, 15);
  assert.equal(data.mine.rank, 1);
  assert.equal(data.mine.strokes, best.reduce((sum, r) => sum + r.strokes, 0));
  assert.equal(data.mine.ms, best.reduce((sum, r) => sum + r.ms, 0));
  assert.equal(data.top.length, 1);
  assert.equal(data.top[0].id, data.mine.id);
});

test('two players are ranked, and everyone sees the list', async () => {
  for (const id of COAST) await send('b', 'Bob', id, played.get(id).at(-1));
  const { data } = await board('b', 'Bob');
  assert.equal(data.total, 2);
  assert.equal(data.top[0].nickname, 'Ann');
  assert.equal(data.mine.rank, 2);
  const visitor = await board('d', 'Dan');
  assert.equal(visitor.data.mine, null);
  assert.equal(visitor.data.done, 0);
  assert.equal(visitor.data.total, 2);
});

test('a total from before the lists existed is made up when the player looks', async () => {
  server.db.exec('DELETE FROM hole_ghosts WHERE hole_id = 0');
  const { data } = await board('b', 'Bob');
  assert.equal(data.mine.rank, 1);
  assert.equal(data.total, 1);
  await board('a', 'Ann');
});

test("a total can't be raced or taken for a hole's record", async () => {
  const { data } = await board('a', 'Ann');
  assert.equal((await server.get(`/api/challenge/${data.mine.id}`)).status, 404);
  const hole = await server.get(`/api/records?holeId=${HOLE}`);
  assert.equal(hole.data.total, 2);
});

test('a new name goes on the holes and the maps', async () => {
  await server.post('/api/records/name', { playerKey: playerKey('a'), nickname: 'Anna', holeIds: COAST });
  assert.equal((await board('b', 'Bob')).data.top[0].nickname, 'Anna');
  assert.equal((await server.get(`/api/records?holeId=${HOLE}`)).data.top[0].nickname, 'Anna');
});

test('the Mountain counts one hole for each spot', async () => {
  await send('a', 'Anna', 101, played.get(101)[0]);
  await send('a', 'Anna', 201, played.get(201)[0]);
  assert.equal((await board('a', 'Anna', 'mountain')).data.done, 1);
});

test('nonsense is refused', async () => {
  assert.equal((await board('a', 'Ann', 'nowhere')).status, 400);
  assert.equal((await server.post('/api/records/map', { playerKey: 'x', nickname: 'Ann', mapId: 'coast' })).status, 400);
});
