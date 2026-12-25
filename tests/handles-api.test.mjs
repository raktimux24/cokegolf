import test from 'node:test';
import assert from 'node:assert/strict';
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

test('renaming frees the previous handle for another player', async () => {
  const server = startServer();
  assert.equal((await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: 'Raktim' })).status, 200);
  assert.equal((await server.post('/api/handles/claim', { playerKey: playerKey('a'), nickname: 'PuttKing' })).status, 200);

  const nowFree = await server.post('/api/handles/claim', { playerKey: playerKey('b'), nickname: 'Raktim' });
  assert.equal(nowFree.status, 200);
  assert.equal(nowFree.data.nickname, 'Raktim');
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
