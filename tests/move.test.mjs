import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAP_HOLE_DEFS, MAP_SPOTS, holeIdsForSpot } from '../src/shared/course-data.js';
import { mergeProgress, packProgress, readProgress, starsIn } from '../src/shared/move-code.js';

const mixOf = (n) => Array.from({ length: MAP_SPOTS }, (_, i) => holeIdsForSpot('mountain', i + 1)[n]);
const parOf = (id) => MAP_HOLE_DEFS.find((h) => h.id === id).par;
const empty = {
  bests: {}, records: [], reach: { mountain: 1, coast: 1, jungle: 1, spooky: 1, space: 1 }, mix: mixOf(0),
  look: '', name: '', streak: { count: 0, lastDate: '' }, seenWin: 0, key: 'a'.repeat(32),
};
const veteran = {
  bests: { 1: 2, 15: 41, 101: 1, 215: 3, 301: 2, 401: 2, 715: 9 },
  records: [101, 401, 715],
  reach: { mountain: 9, coast: 15, jungle: 4, spooky: 1, space: 15 },
  mix: mixOf(1), look: 'pumpkin.bats.confetti', name: 'Al_-9 x', streak: { count: 12, lastDate: '2026-12-24' }, seenWin: 814, key: 'b'.repeat(32),
};

test('everything comes out as it went in', () => {
  const back = readProgress(`https://game.test/#move=${packProgress(veteran)}`);
  assert.deepEqual(back, { ...veteran, bests: { ...veteran.bests, 15: 35 } }); // 35 strokes and more are all one
  assert.deepEqual(readProgress(packProgress(empty)), empty);
});

test('a link from before the read news came along still works', () => {
  const old =
    '1.1-01_4-02.4-01.19411.101-102-103-104-105-106-107-108-109-110-111-112-113-114-115..Ann.3_2026-12-24.bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.zqv68m';
  const back = readProgress(old);
  assert.deepEqual(back.bests, { 101: 1, 401: 2 });
  assert.equal(back.name, 'Ann');
  assert.equal(back.seenWin, 0);
  assert.equal(back.key, 'b'.repeat(32));
});

test('a full game still fits in a small QR code', () => {
  const ids = MAP_HOLE_DEFS.map((h) => h.id);
  const link = packProgress({ ...veteran, bests: Object.fromEntries(ids.map((id) => [id, 3])), records: ids });
  assert.ok(link.length < 500, `${link.length} characters`);
});

test('anything cut off, changed or made up is refused', () => {
  const code = packProgress(veteran);
  for (let i = 0; i < code.length; i++) assert.equal(readProgress(code.slice(0, i)), null);
  assert.equal(readProgress(code.replace('b'.repeat(32), 'c'.repeat(32))), null);
  for (const junk of ['', null, 'hello', '#move=', '1.....', '<script>']) assert.equal(readProgress(junk), null);
});

test('the best of both is kept, whichever way it goes', () => {
  const other = { ...empty, bests: { 101: 4, 402: 2 }, reach: { ...empty.reach, jungle: 7 }, records: [402] };
  for (const merged of [mergeProgress(veteran, other), mergeProgress(other, veteran)]) {
    assert.equal(merged.bests[101], 1);
    assert.equal(merged.bests[402], 2);
    assert.equal(merged.reach.jungle, 7);
    assert.equal(merged.reach.space, 15);
    assert.deepEqual(merged.mix, veteran.mix);
    assert.equal(merged.key, veteran.key);
    assert.equal(merged.look, veteran.look);
    assert.deepEqual(merged.streak, veteran.streak);
    assert.equal(merged.seenWin, 814);
    assert.deepEqual([...merged.records].sort(), [101, 401, 402, 715]);
  }
});

test('adding it twice changes nothing more', () => {
  const once = mergeProgress(empty, veteran);
  assert.deepEqual(mergeProgress(once, veteran), once);
});

test('stars never go down', () => {
  const [left, right] = [0, 1].map((n) => ({ ...empty, mix: mixOf(n), bests: Object.fromEntries(mixOf(n).slice(0, 5 + n).map((id) => [id, parOf(id)])) }));
  const stars = starsIn(mergeProgress(left, right));
  assert.ok(stars >= Math.max(starsIn(left), starsIn(right)));
});
