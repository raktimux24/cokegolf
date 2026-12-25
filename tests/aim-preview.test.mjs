import test from 'node:test';
import assert from 'node:assert/strict';
import { traceAimPath } from '../src/aim-preview.js';

const openHole = { walls: [], circles: [], movingBoxes: [] };

test('unobstructed aim ray extends straight to full length with no hitPoint', () => {
  const res = traceAimPath(openHole, 0, 0, 0, -1, 4, { ballRadius: 0.14, dotCount: 8 });
  assert.equal(res.hitPoint, null);
  assert.equal(res.points.length, 8);
  assert.ok(Math.abs(res.tip.x) < 1e-6);
  assert.ok(Math.abs(res.tip.z + 4) < 1e-6);
  assert.ok(res.points.every((p) => !p.bounced));
});

test('aim ray reflects off a 45-degree bank wall and never penetrates behind it', () => {
  const wallHole = {
    walls: [{ x1: 2, z1: -5, x2: 2, z2: 5 }],
    circles: [],
    movingBoxes: [],
  };
  // Aim diagonally at (+1, -1) toward x = 2
  const res = traceAimPath(wallHole, 0, 0, 1, -1, 5, { ballRadius: 0.14, dotCount: 9 });
  assert.ok(res.hitPoint, 'expected wall hit');
  // Ball center stops at x = 2 - 0.14 = 1.86
  assert.ok(Math.abs(res.hitPoint.x - 1.86) < 0.01, `got hit x=${res.hitPoint.x}`);
  // Reflected direction should head back toward negative x and negative z
  assert.ok(res.endDir.x < -0.65 && res.endDir.z < -0.65);
  // Every dot stays strictly on the playable side (x <= 1.86 + eps)
  for (const p of res.points) {
    assert.ok(p.x <= 1.861, `dot penetrated wall: x=${p.x}`);
  }
  assert.ok(res.points.some((p) => p.bounced), 'expected reflected bounce dots');
});

test('aim ray bounces off circular bumpers and moving boxes', () => {
  const bumperHole = {
    walls: [],
    circles: [{ x: 0, z: -2, r: 0.3 }],
    movingBoxes: [],
  };
  const bRes = traceAimPath(bumperHole, 0, 0, 0, -1, 4, { ballRadius: 0.14, dotCount: 8 });
  assert.ok(bRes.hitPoint);
  assert.ok(Math.abs(bRes.hitPoint.z - -1.56) < 0.01);
  assert.ok(bRes.endDir.z > 0.9, 'straight bumper hit should reflect back');

  const boxHole = {
    walls: [],
    circles: [],
    movingBoxes: [{ x: 0, z: -3, halfW: 1, halfD: 0.2 }],
  };
  const mRes = traceAimPath(boxHole, 0, 0, 0, -1, 5, { ballRadius: 0.14, dotCount: 8 });
  assert.ok(mRes.hitPoint);
  assert.ok(Math.abs(mRes.hitPoint.z - -2.66) < 0.01);
});
