import test from 'node:test';
import assert from 'node:assert/strict';
import { createMapHole } from '../src/courses/index.js';
import { MAP_HOLE_DEFS } from '../src/shared/course-data.js';
import { Robot } from './lib/robot.mjs';
import { playerKey, startServer } from './lib/server.mjs';

test('players can create, join, list, and leave a club without storing raw secret keys', async () => {
  const server = startServer();
  const keyA = playerKey('a');
  const keyB = playerKey('b');

  const created = await server.post('/api/clubs', { playerKey: keyA, name: 'Weekend Putters' });
  assert.equal(created.status, 200);
  assert.equal(created.data.ok, true);
  assert.match(created.data.club.code, /^[A-Z0-9]{6}$/);
  assert.equal(created.data.club.members, 1);

  const code = created.data.club.code;
  const joined = await server.post('/api/clubs/join', { playerKey: keyB, code: code.toLowerCase() });
  assert.equal(joined.status, 200);
  assert.equal(joined.data.club.members, 2);

  // Secret keys never appear in clubs or club_members tables
  const rawClubRows = JSON.stringify(server.db.prepare('SELECT * FROM clubs').all());
  const rawMemberRows = JSON.stringify(server.db.prepare('SELECT * FROM club_members').all());
  assert.equal(rawClubRows.includes(keyA), false);
  assert.equal(rawMemberRows.includes(keyA), false);
  assert.equal(rawMemberRows.includes(keyB), false);

  const mine = await server.post('/api/clubs/mine', { playerKey: keyB });
  assert.equal(mine.status, 200);
  assert.equal(mine.data.clubs.length, 1);
  assert.equal(mine.data.clubs[0].code, code);

  // Invalid club code rejected cleanly
  assert.equal((await server.post('/api/clubs/join', { playerKey: keyB, code: 'ZZZZZZ' })).status, 404);
  assert.equal((await server.post('/api/clubs/join', { playerKey: keyB, code: 'bad' })).status, 400);

  // Leave removes membership
  assert.equal((await server.post('/api/clubs/leave', { playerKey: keyB, code })).status, 200);
  assert.equal((await server.post('/api/clubs/mine', { playerKey: keyB })).data.clubs.length, 0);
});

test('championship and daily leaderboards filter exclusively to club members when club=CODE is passed', async () => {
  const server = startServer();
  const keyA = playerKey('a');
  const keyB = playerKey('b');
  const keyC = playerKey('c');

  const { data: created } = await server.post('/api/clubs', { playerKey: keyA, name: 'Alpha Squad' });
  const code = created.club.code;
  await server.post('/api/clubs/join', { playerKey: keyB, code });

  const postRun = (key, nickname, saveKey, strokes) =>
    server.post('/api/runs', {
      playerKey: key,
      nickname,
      mode: 'championship',
      saveKey,
      endedReason: 'playing',
      holeResults: [{ holeId: 1, strokes }],
      ghosts: [],
    });

  // A (in club), B (in club), C (outside club with better score)
  await postRun(keyA, 'Alice', playerKey('1'), 2);
  await postRun(keyB, 'Bobby', playerKey('2'), 3);
  await postRun(keyC, 'Champ', playerKey('3'), 1);

  const globalBoard = await server.get('/api/leaderboard?mode=championship');
  assert.equal(globalBoard.data.entries.length, 3);
  assert.equal(globalBoard.data.entries[0].nickname, 'Champ');

  const clubBoard = await server.get(`/api/leaderboard?mode=championship&club=${code}`);
  assert.equal(clubBoard.status, 200);
  assert.equal(clubBoard.data.club.name, 'Alpha Squad');
  assert.deepEqual(
    clubBoard.data.entries.map((e) => e.nickname),
    ['Alice', 'Bobby']
  );
});

test('map leaderboard filters exclusively to club members when club code is passed', async () => {
  const server = startServer();
  const COAST = MAP_HOLE_DEFS.filter((h) => h.map === 'coast').map((h) => h.id);
  const rounds = new Map(
    COAST.map((id) => {
      const robot = new Robot(createMapHole(id), id);
      let round = null;
      while (!round) round = robot.play();
      return [id, round];
    })
  );

  const keyA = playerKey('a');
  const keyC = playerKey('c');
  const { data: created } = await server.post('/api/clubs', { playerKey: keyA, name: 'Coast Crew' });
  const code = created.club.code;

  for (const id of COAST) {
    const r = rounds.get(id);
    await server.post('/api/records', { playerKey: keyA, nickname: 'Alice', holeId: id, strokes: r.strokes, keyframes: r.keyframes, look: '' });
    await server.post('/api/records', { playerKey: keyC, nickname: 'Outsider', holeId: id, strokes: r.strokes, keyframes: r.keyframes, look: '' });
  }

  const globalMap = await server.post('/api/records/map', { playerKey: keyA, nickname: 'Alice', mapId: 'coast' });
  assert.equal(globalMap.data.total, 2);

  const clubMap = await server.post('/api/records/map', { playerKey: keyA, nickname: 'Alice', mapId: 'coast', club: code });
  assert.equal(clubMap.status, 200);
  assert.equal(clubMap.data.total, 1);
  assert.deepEqual(
    clubMap.data.top.map((r) => r.nickname),
    ['Alice']
  );
});
