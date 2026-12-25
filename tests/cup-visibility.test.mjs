import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CUP_RADIUS, MATS, createCourseHoles } from '../src/holes.js';
import { createDailyHoles, createMapHoles } from '../src/courses/index.js';

const ALL_HOLES = [
  ...createCourseHoles(),
  ...createDailyHoles(),
  ...['mountain', 'coast', 'jungle', 'spooky', 'space'].flatMap((m) => createMapHoles(m)),
];

test('every hole seats its cup cleanly above all ground and decorative surface meshes', () => {
  const raycaster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const covered = [];

  for (const hole of ALL_HOLES) {
    const { group, flagGroup } = hole.buildMesh();
    group.updateMatrixWorld(true);

    let cupHole = null;
    let cupRim = null;
    let cupOutline = null;
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material === MATS.cupInterior) cupHole = o;
      else if (o.material === MATS.cupRim && o.geometry.type === 'RingGeometry') cupRim = o;
      else if (o.material === MATS.cupOutline) cupOutline = o;
    });

    assert.ok(cupHole, `Hole ${hole.id} (${hole.name}) missing cupInterior`);
    assert.ok(cupRim, `Hole ${hole.id} (${hole.name}) missing cupRim`);
    assert.ok(cupOutline, `Hole ${hole.id} (${hole.name}) missing cupOutline`);

    const cupTopY = new THREE.Box3().setFromObject(cupHole).max.y;
    const rimY = new THREE.Box3().setFromObject(cupRim).max.y;

    const otherMeshes = [];
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.kind === 'cup') return;
      let p = o;
      while (p) {
        if (p === flagGroup) return;
        p = p.parent;
      }
      otherMeshes.push(o);
    });

    const baseCupY = hole.surfaceAt(hole.cup.x, hole.cup.z).height;
    let maxSurfaceY = -Infinity;
    for (const r of [0, 0.14, CUP_RADIUS, CUP_RADIUS + 0.1]) {
      const steps = r === 0 ? 1 : 8;
      for (let i = 0; i < steps; i++) {
        const a = (i * Math.PI * 2) / steps;
        raycaster.set(
          new THREE.Vector3(hole.cup.x + Math.cos(a) * r, baseCupY + 0.08, hole.cup.z + Math.sin(a) * r),
          down
        );
        const hits = raycaster.intersectObjects(otherMeshes, false);
        for (const hit of hits) {
          const dy = hit.point.y - baseCupY;
          if (dy <= 0.065 && dy >= -0.08) {
            if (hit.point.y > maxSurfaceY) maxSurfaceY = hit.point.y;
            break;
          }
        }
      }
    }

    // Require at least 5mm clearance above any surface sheet so mobile depth buffers never z-fight
    if (maxSurfaceY > cupTopY - 0.005 || maxSurfaceY > rimY - 0.007) {
      covered.push(
        `[${hole.id} ${hole.map || 'classic'}] ${hole.name}: surfaceY=${maxSurfaceY.toFixed(4)} vs cupTopY=${cupTopY.toFixed(4)} rimY=${rimY.toFixed(4)}`
      );
    }
  }

  assert.deepEqual(covered, [], `Cups buried or z-fighting with ground textures:\n${covered.join('\n')}`);
});
