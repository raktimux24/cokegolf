import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleKey } from '../src/shared/handles.js';
import { recordId } from '../src/shared/record-ids.js';
import { playerKey, startServer } from './lib/server.mjs';

test('a player can claim a free handle and re-claim it with the same key', async () => {
  const server = startServer();
  const first = await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: 'Raktim' });
  assert.equal(first.status, 200);
  assert.equal(first.data.ok, true);
  assert.equal(first.data.nickname, 'Raktim');

  // Same player updating casing succeeds
  const recase = await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: 'RAKTIM' });
  assert.equal(recase.status, 200);
  assert.equal(recase.data.nickname, 'RAKTIM');
});

test('another player cannot claim a handle already taken (case-insensitive)', async () => {
  const server = startServer();
  assert.equal((await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: 'Raktim' })).status, 200);

  const taken = await server.post('/api/handles/claim', { playerKey: playerKey('b'), nickname: 'raktim' });
  assert.equal(taken.status, 409);
  assert.equal(taken.data.ok, false);
  assert.equal(taken.data.taken, true);
});

const claim = (server, letter, nickname, more = {}) =>
  server.post('/api/handles/claim', { playerKey: playerKey(letter), nickname, ...more });
const standing = async (server, letter, nickname) =>
  (await server.post('/api/handles/check', { playerKey: playerKey(letter), nickname })).data.standing;

test('a swapped handle is held for its owner for 30 days, then it is free', async () => {
  const server = startServer();
  await claim(server, 'a', 'Raktim');
  await claim(server, 'a', 'PuttKing');
  assert.equal((await claim(server, 'b', 'Raktim')).status, 409);
  assert.equal((await claim(server, 'a', 'Raktim')).status, 200); // The owner can go back to it
  await claim(server, 'a', 'PuttKing');

  const { held_until: until } = server.db.prepare("SELECT held_until FROM player_handles WHERE handle = 'Raktim'").get();
  assert.equal(Math.round((new Date(until) - Date.now()) / 86400000), 30);
  server.db.exec("UPDATE player_handles SET held_until = '2020-01-01T00:00:00.000Z' WHERE handle = 'Raktim'");
  assert.equal(await standing(server, 'b', 'Raktim'), 'free');
  assert.equal((await claim(server, 'b', 'Raktim')).status, 200);
  assert.equal((await claim(server, 'a', 'Raktim')).status, 409);
});

test('handles that look the same are the same', async () => {
  const server = startServer();
  await claim(server, 'a', 'SlimShady 0');
  for (const same of ['slimshady 0', 'S1imShady O', 'SIim-Shady_o', 'SLIMSHADY0']) {
    assert.equal((await claim(server, 'b', same)).status, 409, same);
    assert.equal(await standing(server, 'b', same), 'taken', same);
  }
  assert.equal(await standing(server, 'a', 'slim shady 0'), 'yours');
  assert.equal(await standing(server, 'b', 'SlimShady 2'), 'free');
  for (const nobodys of ['AlpineAce', 'a1pine ace', '---']) assert.equal((await claim(server, 'b', nobodys)).status, 400, nobodys);
});

test('two players at the same moment: one gets it, and the other keeps what they had', async () => {
  const server = startServer();
  await claim(server, 'b', 'Before');
  const answers = await Promise.all([claim(server, 'a', 'Raktim'), claim(server, 'b', 'Raktim'), claim(server, 'c', 'raktim')]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409, 409]);
  const rows = server.db.prepare("SELECT owner FROM player_handles WHERE handle_key = 'rakt1m'").all();
  assert.equal(rows.length, 1);
  if (answers[1].status !== 200) assert.equal(await standing(server, 'b', 'Before'), 'yours');
});

test('a taken handle comes with two that are free', async () => {
  const server = startServer();
  await claim(server, 'a', 'LongestName1');
  const { suggestions } = (await claim(server, 'b', 'LongestName1')).data;
  assert.equal(suggestions.length, 2);
  for (const idea of suggestions) {
    assert.match(idea, /^LongestNa\d{3}$/);
    assert.equal(await standing(server, 'b', idea), 'free');
  }
});

test('the secret keys are not in the table', async () => {
  const server = startServer();
  await claim(server, 'a', 'Raktim');
  const dump = JSON.stringify(server.db.prepare('SELECT * FROM player_handles').all());
  assert.ok(!dump.includes(playerKey('a')));
});

test('handles from the first table stay with their players, and its keys are gone', async () => {
  const server = startServer();
  const add = server.db.prepare('INSERT INTO handles VALUES (?, ?, ?, ?)');
  add.run('raktim', 'Raktim', playerKey('a'), '2026-12-25T16:26:22.700Z');
  add.run('sharad', 'Sharad', playerKey('b'), '2026-12-25T16:46:47.209Z');
  assert.equal((await claim(server, 'c', 'Raktim')).status, 409);
  assert.equal(await standing(server, 'a', 'Raktim'), 'yours');
  assert.equal(await standing(server, 'b', 'Sharad'), 'yours');
  assert.equal(server.db.prepare('SELECT COUNT(*) AS n FROM handles').get().n, 0);
});

// A record as it's stored. The handles come from the names on records, so the table is made again after it
async function serverWithRecord(letter, nickname) {
  const server = startServer();
  server.db
    .prepare(
      `INSERT INTO hole_ghosts (run_id, mode, daily_date, hole_id, nickname, strokes, points, duration_ms, keyframes_json, created_at)
       VALUES (?, 'championship', 'record', 401, ?, 3, 100, 900, '[]', '2026-12-24T10:00:00.000Z')`
    )
    .run(await recordId(playerKey(letter), 401), nickname);
  server.db.exec('DROP TABLE player_handles');
  server.db.exec(readFileSync(new URL('../migrations/0005_player_handles.sql', import.meta.url), 'utf8'));
  return server;
}

test('a name with records on the maps only goes to the device that set them', async () => {
  const server = await serverWithRecord('a', 'Lil_Oli 10');
  assert.equal(server.db.prepare('SELECT handle_key FROM player_handles').get().handle_key, handleKey('Lil_Oli 10'));
  assert.equal(await standing(server, 'b', 'LilOli10'), 'taken');
  assert.equal((await claim(server, 'b', 'LilOli10')).status, 409);
  assert.equal(await standing(server, 'a', 'Lil_Oli 10'), 'yours');
  assert.equal((await claim(server, 'a', 'Lil_Oli 10')).status, 200);
});

test('a new handle goes on the records, and progress that is moved takes the handle along', async () => {
  const server = await serverWithRecord('a', 'Raktim');
  const onRecord = () => server.db.prepare('SELECT nickname FROM hole_ghosts').get().nickname;
  await claim(server, 'a', 'PuttKing');
  assert.equal(onRecord(), 'PuttKing');
  await claim(server, 'b', 'Phone');
  // Without the key it's still someone else's
  assert.equal((await claim(server, 'b', 'PuttKing')).status, 409);
  assert.equal((await claim(server, 'b', 'PuttKing', { oldKey: playerKey('a') })).status, 200);
  assert.equal(await standing(server, 'b', 'PuttKing'), 'yours');
  assert.equal(await standing(server, 'a', 'PuttKing'), 'taken');
});

const round = (letter, nickname, saveLetter) => ({
  ...(letter && { playerKey: playerKey(letter) }),
  nickname,
  mode: 'championship',
  saveKey: playerKey(saveLetter),
  endedReason: 'playing',
  holeResults: [{ holeId: 1, strokes: 2 }],
});

test("scores go up under the player's own handle, and never under someone else's", async () => {
  const server = startServer();
  await claim(server, 'a', 'Raktim');
  const own = await server.post('/api/runs', round('a', 'Old name', '1'));
  assert.equal(own.data.nickname, 'Raktim');
  assert.equal(own.data.totalPoints, 200);
  assert.equal((await server.post('/api/runs', round('b', 'Raktim', '2'))).data.nickname.replace(/\d{3}$/, '#'), 'Raktim#');
  // A page from before scores came with a key: still saved, with the same name for the whole round
  const old = await server.post('/api/runs', round(null, 'raktim', '3'));
  assert.equal(old.status, 200);
  assert.match(old.data.nickname, /^raktim\d{3}$/);
  assert.equal((await server.post('/api/runs', round(null, 'raktim', '3'))).data.nickname, old.data.nickname);
  assert.match((await server.post('/api/runs', round(null, 'AlpineAce', '4'))).data.nickname, /^AlpineAce\d{3}$/);
  assert.equal((await server.post('/api/runs', round(null, 'Nobodys', '5'))).data.nickname, 'Nobodys');
});

test('played without a connection under a handle that turns out to be taken: it gets a number', async () => {
  const server = startServer();
  await claim(server, 'a', 'Raktim');
  const { status, data } = await claim(server, 'b', 'Raktim', { orNumbered: true });
  assert.equal(status, 200);
  assert.match(data.nickname, /^Raktim\d{3}$/);
  assert.equal(await standing(server, 'b', data.nickname), 'yours');
  assert.equal((await server.post('/api/runs', round('b', 'Raktim', '6'))).data.nickname, data.nickname);
  // Someone who had a handle already keeps that one
  assert.equal((await claim(server, 'b', 'raktim', { orNumbered: true })).data.nickname, data.nickname);
});

test('a problem with the handles never costs anyone a score', async () => {
  const server = startServer();
  server.db.exec('DROP TABLE player_handles');
  const { status, data } = await server.post('/api/runs', round('a', 'Raktim', '7'));
  assert.equal(status, 200);
  assert.equal(data.nickname, 'Raktim');
});

test('invalid or empty handles are refused', async () => {
  const server = startServer();
  assert.equal((await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: '' })).status, 400);
  assert.equal((await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: 'ab' })).status, 400);
  assert.equal((await server.post('/api/handles/claim', { playerKey: 'bad', nickname: 'ValidName' })).status, 400);
});

test('renaming records cannot hijack another player\'s claimed handle', async () => {
  const server = startServer();
  assert.equal((await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: 'Raktim' })).status, 200);

  const hijack = await server.post('/api/records/name', {
    playerKey: playerKey('b'),
    nickname: 'raktim',
    holeIds: [401],
  });
  assert.equal(hijack.status, 409);
  assert.equal(hijack.data.taken, true);

  // Owner renaming their own records succeeds
  const own = await server.post('/api/records/name', {
    playerKey: playerKey('a'),
    nickname: 'Raktim',
    holeIds: [401],
  });
  assert.equal(own.status, 200);
});
