import test from 'node:test';
import assert from 'node:assert/strict';
import { PartySession } from '../src/party.js';

const HOLES = [
  { id: 1, name: 'Hole 1', par: 2, tee: { x: 0, z: 5 }, cup: { x: 0, z: -5 } },
  { id: 2, name: 'Hole 2', par: 3, tee: { x: 0, z: 6 }, cup: { x: 1, z: -6 } },
];

test('rotates shot-by-shot among unsunk players, shows waiting markers, and advances hole when all sink', () => {
  const session = new PartySession({ names: ['Maya', 'Raktim', 'Sam'], holes: HOLES });
  assert.equal(session.activePlayer.name, 'Maya');
  assert.equal(session.waitingMarkers().length, 0);

  // Maya shoots and rests mid-fairway -> turn moves to Raktim; Maya becomes a waiting marker
  session.recordShotStart();
  const t1 = session.completeShotRest(0.4, 1.2);
  assert.equal(t1.kind, 'nextTurn');
  assert.equal(session.activePlayer.name, 'Raktim');
  assert.equal(session.waitingMarkers().length, 1);
  assert.equal(session.waitingMarkers()[0].name, 'Maya');

  // Raktim gets a hole-in-one -> turn moves to Sam; Raktim is sunk so not a waiting marker
  session.recordShotStart();
  const t2 = session.completeSink();
  assert.equal(t2.kind, 'nextTurn');
  assert.equal(session.activePlayer.name, 'Sam');
  assert.equal(session.waitingMarkers().map((m) => m.name).join(','), 'Maya');

  // Sam splashes (+1 penalty) -> returns to tee, turn skips sunk Raktim back to Maya
  session.recordShotStart();
  const t3 = session.completeSplash();
  assert.equal(t3.kind, 'nextTurn');
  assert.equal(session.activePlayer.name, 'Maya');
  assert.equal(session.players[2].strokes, 2);

  // Maya sinks on stroke 2 -> turn goes to Sam
  session.recordShotStart();
  const t4 = session.completeSink();
  assert.equal(t4.kind, 'nextTurn');
  assert.equal(session.activePlayer.name, 'Sam');

  // Sam sinks on stroke 3 -> hole complete!
  session.recordShotStart();
  const t5 = session.completeSink();
  assert.equal(t5.kind, 'holeComplete');
  assert.equal(t5.nextHoleIdx, 1);

  // Standings after Hole 1: Raktim (1), Maya (2), Sam (3)
  assert.deepEqual(
    t5.standings.map((s) => [s.name, s.totalStrokes]),
    [
      ['Raktim', 1],
      ['Maya', 2],
      ['Sam', 3],
    ]
  );

  // Hole 2 rotates first tee to Raktim (index 1)
  session.startHole(1);
  assert.equal(session.activePlayer.name, 'Raktim');
});
