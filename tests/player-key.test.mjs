import assert from 'node:assert/strict';
import { test } from 'node:test';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

// A handle belongs to this key. When it was only saved with the first record, players who had claimed a
// handle and come back without one found it taken by themselves
test('a new player has the same key on the next visit', async () => {
  const first = await import('../src/records.js?visit=1');
  const next = await import('../src/records.js?visit=2');
  assert.match(first.secretKey(), /^[a-f0-9]{32}$/);
  assert.equal(next.secretKey(), first.secretKey());
});
