import test from 'node:test';
import assert from 'node:assert/strict';
import { createStatsStore } from '../src/stats.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test('records holes-in-one, eagles, birdies, pars, and total putts accurately', () => {
  const store = createStatsStore(memoryStorage());
  store.recordHole({ strokes: 1, par: 3 }); // HIO
  store.recordHole({ strokes: 2, par: 4 }); // Eagle
  store.recordHole({ strokes: 2, par: 3 }); // Birdie
  store.recordHole({ strokes: 3, par: 3 }); // Par
  store.recordHole({ strokes: 5, par: 3 }); // Bogey+

  const s = store.read();
  assert.equal(s.holesPlayed, 5);
  assert.equal(s.totalPutts, 13);
  assert.equal(s.holesInOne, 1);
  assert.equal(s.eagles, 1);
  assert.equal(s.birdies, 1);
  assert.equal(s.pars, 1);
});

test('tracks best Championship and Daily scores and completed rounds', () => {
  const store = createStatsStore(memoryStorage());
  store.recordRound({ mode: 'championship', totalPoints: 2400, completed: true });
  store.recordRound({ mode: 'championship', totalPoints: 1900, completed: true });
  store.recordRound({ mode: 'daily', totalPoints: 720, completed: false });
  store.recordRound({ mode: 'daily', totalPoints: 860, completed: true });

  const s = store.read();
  assert.equal(s.roundsCompleted, 3);
  assert.equal(s.bestChampionshipPts, 2400);
  assert.equal(s.bestDailyPts, 860);
});
