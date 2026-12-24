import * as THREE from 'three';
import { createPineTree, createRock } from './environment.js';
import {
  MATS,
  buildContouredFairway,
  buildRail,
  buildTeeAndCup,
  buildStream,
  buildBridge,
  buildWindmillStructure,
} from './holes.js';

function createBumperMesh(x, y, z, r = 0.36) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.04, 0.34, 12),
    MATS.timberDark
  );
  body.position.y = 0.17;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.025, r + 0.025, 0.12, 12),
    MATS.trimOrange
  );
  ring.position.y = 0.16;
  ring.castShadow = true;
  g.add(ring);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.72, r * 0.78, 0.06, 12),
    MATS.creamWhite
  );
  cap.position.y = 0.36;
  cap.castShadow = true;
  g.add(cap);

  return g;
}

function createSlidingGateVisual(group, trackWidth, halfW, halfD, yPos, zPos) {
  const track = new THREE.Mesh(
    new THREE.BoxGeometry(trackWidth, 0.02, 0.14),
    MATS.timberDark
  );
  track.position.set(0, yPos + 0.01, zPos);
  group.add(track);

  const g = new THREE.Group();
  const block = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2, 0.42, halfD * 2),
    MATS.timber
  );
  block.position.y = 0.21;
  block.castShadow = true;
  block.receiveShadow = true;
  g.add(block);

  const topStripe = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2 + 0.02, 0.08, halfD * 2 + 0.02),
    MATS.trimOrange
  );
  topStripe.position.y = 0.44;
  g.add(topStripe);

  g.position.set(0, yPos, zPos);
  group.add(g);
  return g;
}

// ============================================================================
// HOLE 11: AVALANCHE ZIGZAG (Par 4 — Hard)
// Double 90° S-curve switchback with angled bank walls, center bumper & uphill green
// ============================================================================
export function createHole11() {
  // Leg 1 (South): x in [-4.0, -1.2], z in [0.0, 6.8]
  // Leg 2 (East bridge corridor): x in [-4.0, 4.0], z in [-2.6, 0.0]
  // Leg 3 (North uphill): x in [1.2, 4.0], z in [-8.4, -2.6]
  const tee = { x: -2.6, z: 5.5 };
  const cup = { x: 2.6, z: -7.1 };

  function heightAt(x, z) {
    if (z >= -3.0) return 0;
    if (z <= -5.8) return 0.56;
    const t = (-3.0 - z) / 2.8;
    return 0.56 * 0.5 * (1 - Math.cos(Math.PI * t));
  }

  function normalAt(x, z) {
    if (z >= -3.0 || z <= -5.8) return { x: 0, y: 1, z: 0 };
    const t = (-3.0 - z) / 2.8;
    const dhdz = (-0.56 * Math.PI * 0.5 * Math.sin(Math.PI * t)) / 2.8;
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  function inBounds(x, z) {
    const leg1 = x >= -4.15 && x <= -1.05 && z >= -0.1 && z <= 6.95;
    const leg2 = x >= -4.15 && x <= 4.15 && z >= -2.75 && z <= 0.15;
    const leg3 = x >= 1.05 && x <= 4.15 && z >= -8.55 && z <= -2.5;
    return leg1 || leg2 || leg3;
  }

  const walls = [
    // South leg
    { x1: -4.0, z1: 6.8, x2: -4.0, z2: -1.1, restitution: 0.78, material: 'wood' },
    { x1: -1.2, z1: 6.8, x2: -1.2, z2: 0.0, restitution: 0.78, material: 'wood' },
    { x1: -4.0, z1: 6.8, x2: -1.2, z2: 6.8, restitution: 0.78, material: 'wood' },
    // First 45° bank corner (top-left of Leg 1 -> Leg 2)
    { x1: -4.0, z1: -1.1, x2: -2.5, z2: -2.6, restitution: 0.9, material: 'wood' },
    // Middle corridor top & bottom
    { x1: -2.5, z1: -2.6, x2: 1.2, z2: -2.6, restitution: 0.78, material: 'wood' },
    { x1: -1.2, z1: 0.0, x2: 2.5, z2: 0.0, restitution: 0.78, material: 'wood' },
    // Second 45° bank corner (bottom-right of Leg 2 -> Leg 3)
    { x1: 2.5, z1: 0.0, x2: 4.0, z2: -1.5, restitution: 0.9, material: 'wood' },
    // North leg
    { x1: 4.0, z1: -1.5, x2: 4.0, z2: -8.4, restitution: 0.78, material: 'wood' },
    { x1: 1.2, z1: -2.6, x2: 1.2, z2: -8.4, restitution: 0.78, material: 'wood' },
    { x1: 1.2, z1: -8.4, x2: 4.0, z2: -8.4, restitution: 0.78, material: 'wood' },
  ];

  const circles = [
    { x: 0.0, z: -1.3, r: 0.42, restitution: 0.94, material: 'wood' },
    { x: 2.6, z: -4.4, r: 0.34, restitution: 0.92, material: 'wood' },
  ];

  return {
    id: 11,
    name: 'Avalanche Zigzag',
    par: 4,
    tee,
    cup,
    walls,
    circles,
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: -0.34, pitch: 0.48, dist: 10.6 },
    surfaceAt(x, z) {
      if (!inBounds(x, z)) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      return { height: heightAt(x, z), normal: normalAt(x, z), type: 'fairway', friction: 0.54 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      group.add(buildContouredFairway(-4.0, -1.2, 0.0, 6.8, flat, 14));
      group.add(buildContouredFairway(-4.0, 4.0, -2.6, 0.0, flat, 6));
      group.add(buildContouredFairway(1.2, 4.0, -8.4, -2.6, heightAt, 16));

      walls.forEach((w) => group.add(buildRail(w.x1, w.z1, w.x2, w.z2, heightAt)));

      // Red bank highlights on both 45° corners
      [
        { x1: -4.0, z1: -1.1, x2: -2.5, z2: -2.6 },
        { x1: 2.5, z1: 0.0, x2: 4.0, z2: -1.5 },
      ].forEach((b) => {
        const len = Math.hypot(b.x2 - b.x1, b.z2 - b.z1);
        const hi = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, len), MATS.trimOrange);
        hi.position.set((b.x1 + b.x2) / 2, 0.25, (b.z1 + b.z2) / 2);
        hi.rotation.y = Math.atan2(b.x2 - b.x1, b.z2 - b.z1);
        group.add(hi);
      });

      circles.forEach((c) => group.add(createBumperMesh(c.x, heightAt(c.x, c.z), c.z, c.r)));

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, heightAt);
      group.add(tcGroup);

      [[-6.4, 3.8, 1.2, 0, true], [-6.2, -3.5, 1.3, 1, true], [6.4, -2.0, 1.25, 2, true], [6.2, -7.8, 1.35, 0, true]].forEach(
        ([tx, tz, ts, tp, snowy]) => {
          const t = createPineTree(ts, tp, snowy);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.8) * 0.16;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 12: RAPID CROSSING (Par 4 — Very Hard)
// Two mountain streams, staggered narrow arched bridges & mid-island sliding gate
// ============================================================================
export function createHole12() {
  const minX = -2.35;
  const maxX = 2.35;

  // South tee bank: z in [5.4, 9.2]
  // Bridge 1 (left): cx = -1.2, z in [1.4, 5.6], hw = 0.56
  // Mid island: z in [-1.6, 1.6]
  // Bridge 2 (right): cx = +1.2, z in [-5.6, -1.4], hw = 0.56
  // North green: z in [-9.4, -5.4]
  const b1 = { cx: -1.2, cz: 3.5, hw: 0.56, hl: 2.1, h: 0.38 };
  const b2 = { cx: 1.2, cz: -3.5, hw: 0.56, hl: 2.1, h: 0.38 };

  function bHeight(b, z) {
    const dz = Math.max(-b.hl, Math.min(b.hl, z - b.cz));
    return b.h * Math.cos((dz / b.hl) * (Math.PI * 0.5));
  }
  function bNormal(b, z) {
    const dz = Math.max(-b.hl, Math.min(b.hl, z - b.cz));
    const dhdz = -b.h * (Math.PI * 0.5 / b.hl) * Math.sin((dz / b.hl) * (Math.PI * 0.5));
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0.6, z: 7.9 };
  const cup = { x: -0.9, z: -7.9 };

  const walls = [
    // South bank
    { x1: minX, z1: 9.2, x2: minX, z2: 5.4, restitution: 0.74, material: 'wood' },
    { x1: maxX, z1: 9.2, x2: maxX, z2: 5.4, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: 9.2, x2: maxX, z2: 9.2, restitution: 0.74, material: 'wood' },
    // Bridge 1 curbs
    { x1: b1.cx - b1.hw, z1: b1.cz + b1.hl, x2: b1.cx - b1.hw, z2: b1.cz - b1.hl, restitution: 0.74, material: 'wood' },
    { x1: b1.cx + b1.hw, z1: b1.cz + b1.hl, x2: b1.cx + b1.hw, z2: b1.cz - b1.hl, restitution: 0.74, material: 'wood' },
    // Mid island side rails (front/back open to water except bridge landings!)
    { x1: minX, z1: 1.6, x2: minX, z2: -1.6, restitution: 0.74, material: 'wood' },
    { x1: maxX, z1: 1.6, x2: maxX, z2: -1.6, restitution: 0.74, material: 'wood' },
    // Bridge 2 curbs
    { x1: b2.cx - b2.hw, z1: b2.cz + b2.hl, x2: b2.cx - b2.hw, z2: b2.cz - b2.hl, restitution: 0.74, material: 'wood' },
    { x1: b2.cx + b2.hw, z1: b2.cz + b2.hl, x2: b2.cx + b2.hw, z2: b2.cz - b2.hl, restitution: 0.74, material: 'wood' },
    // North green
    { x1: minX, z1: -5.4, x2: minX, z2: -9.4, restitution: 0.74, material: 'wood' },
    { x1: maxX, z1: -5.4, x2: maxX, z2: -9.4, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: -9.4, x2: maxX, z2: -9.4, restitution: 0.74, material: 'wood' },
  ];

  const midGate = { x: 0, z: 0, halfW: 0.76, halfD: 0.22, restitution: 0.82, material: 'wood', vx: 0, vz: 0 };

  return {
    id: 12,
    name: 'Rapid Crossing',
    par: 4,
    tee,
    cup,
    walls,
    circles: [{ x: 0.2, z: -7.1, r: 0.36, restitution: 0.9, material: 'wood' }],
    movingBoxes: [midGate],
    windmill: null,
    cameraPreset: { yaw: 0.18, pitch: 0.44, dist: 9.8 },
    surfaceAt(x, z) {
      if (Math.abs(x - b1.cx) <= b1.hw + 0.05 && Math.abs(z - b1.cz) <= b1.hl) {
        return { height: bHeight(b1, z), normal: bNormal(b1, z), type: 'bridge', friction: 0.6 };
      }
      if (Math.abs(x - b2.cx) <= b2.hw + 0.05 && Math.abs(z - b2.cz) <= b2.hl) {
        return { height: bHeight(b2, z), normal: bNormal(b2, z), type: 'bridge', friction: 0.6 };
      }
      const inX = x >= minX - 0.15 && x <= maxX + 0.15;
      if (inX && z >= 5.4 && z <= 9.35) return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      if (inX && z >= -1.6 && z <= 1.6) return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      if (inX && z >= -9.55 && z <= -5.4) return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      if ((z > 1.5 && z < 5.5) || (z > -5.5 && z < -1.5)) {
        return { height: -0.52, normal: { x: 0, y: 1, z: 0 }, type: 'water', friction: 2.0 };
      }
      return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      group.add(buildContouredFairway(minX, maxX, 5.4, 9.2, flat, 8));
      group.add(buildContouredFairway(minX, maxX, -1.6, 1.6, flat, 8));
      group.add(buildContouredFairway(minX, maxX, -9.4, -5.4, flat, 10));

      group.add(buildRail(minX - 0.08, 9.28, minX - 0.08, 5.4, flat));
      group.add(buildRail(maxX + 0.08, 9.28, maxX + 0.08, 5.4, flat));
      group.add(buildRail(minX - 0.08, 9.28, maxX + 0.08, 9.28, flat));

      group.add(buildRail(minX - 0.08, 1.6, minX - 0.08, -1.6, flat));
      group.add(buildRail(maxX + 0.08, 1.6, maxX + 0.08, -1.6, flat));

      group.add(buildRail(minX - 0.08, -5.4, minX - 0.08, -9.48, flat));
      group.add(buildRail(maxX + 0.08, -5.4, maxX + 0.08, -9.48, flat));
      group.add(buildRail(minX - 0.08, -9.48, maxX + 0.08, -9.48, flat));

      group.add(buildBridge(b1.cx, b1.cz, b1.hw, b1.hl, b1.h));
      group.add(buildBridge(b2.cx, b2.cz, b2.hw, b2.hl, b2.h));

      const s1 = buildStream(3.5, 4.2);
      const s2 = buildStream(-3.5, 4.2);
      group.add(s1.group);
      group.add(s2.group);

      const gateMesh = createSlidingGateVisual(group, maxX * 2 - 0.1, midGate.halfW, midGate.halfD, 0, 0);
      group.add(createBumperMesh(0.2, 0, -7.1, 0.36));

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, flat);
      group.add(tcGroup);

      [[-5.2, 6.5, 1.15, 0, true], [5.4, 6.0, 1.2, 1, false], [-5.4, -7.5, 1.3, 2, true], [5.3, -7.8, 1.25, 0, true]].forEach(
        ([tx, tz, ts, tp, snowy]) => {
          const t = createPineTree(ts, tp, snowy);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.9) * 0.16;
          s1.update(dt, elapsed);
          s2.update(dt, elapsed);
          const amp = 1.4;
          const freq = 1.85;
          midGate.x = Math.sin(elapsed * freq) * amp;
          midGate.vx = Math.cos(elapsed * freq) * amp * freq;
          gateMesh.position.x = midGate.x;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 13: TWIN CYCLONE (Par 4 — VERY, VERY DIFFICULT!)
// Two counter-rotating fast windmills + narrow gates + slick glacial ice + bumpers
// ============================================================================
export function createHole13() {
  const minX = -1.95;
  const maxX = 1.95;
  const minZ = -9.4;
  const maxZ = 8.4;

  const wm1Z = 2.2;
  const wm2Z = -3.4;
  const gateHalfW = 0.56; // Tight archway!
  const pillarHalfD = 0.52;

  function heightAt(x, z) {
    if (z >= -5.2) return 0;
    if (z <= -7.6) return 0.42;
    const t = (-5.2 - z) / 2.4;
    return 0.42 * 0.5 * (1 - Math.cos(Math.PI * t));
  }
  function normalAt(x, z) {
    if (z >= -5.2 || z <= -7.6) return { x: 0, y: 1, z: 0 };
    const t = (-5.2 - z) / 2.4;
    const dhdz = (-0.42 * Math.PI * 0.5 * Math.sin(Math.PI * t)) / 2.4;
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0, z: 7.0 };
  const cup = { x: 0, z: -8.2 };

  function addWindmillWalls(arr, cz) {
    arr.push(
      { x1: minX, z1: cz + pillarHalfD, x2: -gateHalfW, z2: cz + pillarHalfD, restitution: 0.78, material: 'stone' },
      { x1: -gateHalfW, z1: cz + pillarHalfD, x2: -gateHalfW, z2: cz - pillarHalfD, restitution: 0.78, material: 'stone' },
      { x1: -gateHalfW, z1: cz - pillarHalfD, x2: minX, z2: cz - pillarHalfD, restitution: 0.78, material: 'stone' },
      { x1: gateHalfW, z1: cz + pillarHalfD, x2: maxX, z2: cz + pillarHalfD, restitution: 0.78, material: 'stone' },
      { x1: gateHalfW, z1: cz + pillarHalfD, x2: gateHalfW, z2: cz - pillarHalfD, restitution: 0.78, material: 'stone' },
      { x1: gateHalfW, z1: cz - pillarHalfD, x2: maxX, z2: cz - pillarHalfD, restitution: 0.78, material: 'stone' }
    );
  }

  const walls = [
    { x1: minX, z1: maxZ, x2: minX, z2: minZ, restitution: 0.78, material: 'wood' },
    { x1: maxX, z1: maxZ, x2: maxX, z2: minZ, restitution: 0.78, material: 'wood' },
    { x1: minX, z1: maxZ, x2: maxX, z2: maxZ, restitution: 0.78, material: 'wood' },
    { x1: minX, z1: minZ, x2: maxX, z2: minZ, restitution: 0.78, material: 'wood' },
  ];
  addWindmillWalls(walls, wm1Z);
  addWindmillWalls(walls, wm2Z);

  const circles = [
    { x: -0.92, z: -0.6, r: 0.34, restitution: 0.94, material: 'wood' },
    { x: 0.92, z: -0.6, r: 0.34, restitution: 0.94, material: 'wood' },
    { x: 0.0, z: -6.3, r: 0.32, restitution: 0.92, material: 'wood' },
  ];

  // Fast counter-rotating windmills!
  const wm1 = { z: wm1Z + 1.22, hubX: 0, hubY: 1.62, bladeLength: 1.54, bladeHalfW: 0.17, angle: 0.3, speed: 1.52 };
  const wm2 = { z: wm2Z + 1.22, hubX: 0, hubY: 1.62, bladeLength: 1.54, bladeHalfW: 0.17, angle: 1.1, speed: -1.68 };

  return {
    id: 13,
    name: 'Twin Cyclone',
    par: 4,
    tee,
    cup,
    walls,
    circles,
    movingBoxes: [],
    windmill: wm1,
    windmills: [wm1, wm2],
    cameraPreset: { yaw: 0.48, pitch: 0.48, dist: 10.6 },
    surfaceAt(x, z) {
      if (x < minX - 0.25 || x > maxX + 0.25 || z < minZ - 0.25 || z > maxZ + 0.25) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      const onIce = z >= -2.4 && z <= 1.3 && Math.abs(x) <= 1.65;
      return {
        height: heightAt(x, z),
        normal: normalAt(x, z),
        type: onIce ? 'ice' : 'fairway',
        friction: onIce ? 0.14 : 0.54,
      };
    },
    buildMesh() {
      const group = new THREE.Group();
      group.add(buildContouredFairway(minX, maxX, minZ, maxZ, heightAt, 36));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, minX - 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(maxX + 0.08, maxZ + 0.08, maxX + 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, maxX + 0.08, maxZ + 0.08, heightAt));
      group.add(buildRail(minX - 0.08, minZ - 0.08, maxX + 0.08, minZ - 0.08, heightAt));

      // Slick glacial ice patch between the two windmills
      const iceMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3.3, 3.7, 6, 8),
        new THREE.MeshStandardMaterial({
          color: 0x9de6ff,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.15,
          flatShading: true,
          roughness: 0.12,
        })
      );
      iceMesh.rotation.x = -Math.PI / 2;
      iceMesh.position.set(0, 0.015, -0.55);
      iceMesh.receiveShadow = true;
      group.add(iceMesh);

      const built1 = buildWindmillStructure(maxX, gateHalfW, pillarHalfD, wm1Z, wm1);
      const built2 = buildWindmillStructure(maxX, gateHalfW, pillarHalfD, wm2Z, wm2);
      group.add(built1.group);
      group.add(built2.group);

      circles.forEach((c) => group.add(createBumperMesh(c.x, heightAt(c.x, c.z), c.z, c.r)));

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, heightAt);
      group.add(tcGroup);

      [[-4.8, 5.2, 1.25, 0, true], [4.9, 4.8, 1.2, 1, true], [-5.2, -1.5, 1.35, 2, true], [5.1, -6.5, 1.3, 0, true]].forEach(
        ([tx, tz, ts, tp, snowy]) => {
          const t = createPineTree(ts, tp, snowy);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      return {
        group,
        flagGroup,
        windmillFades: [
          { centerZ: wm1Z, fadeMeshes: built1.fadeMeshes },
          { centerZ: wm2Z, fadeMeshes: built2.fadeMeshes },
        ],
        update(dt, elapsed) {
          wm1.angle = (wm1.angle + wm1.speed * dt) % (Math.PI * 2);
          wm2.angle = (wm2.angle + wm2.speed * dt) % (Math.PI * 2);
          built1.rotorPivot.rotation.z = wm1.angle;
          built2.rotorPivot.rotation.z = wm2.angle;
          flagMesh.rotation.y = Math.sin(elapsed * 4.5) * 0.2;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 14: ICEBERG GAUNTLET (Par 5 — VERY, VERY DIFFICULT!)
// Unrailed narrow crowned ice causeway over freezing lake + 3 fast sliding gates!
// ============================================================================
export function createHole14() {
  // South tee island: x in [-1.8, 1.8], z in [6.4, 9.2]
  // Unrailed narrow crowned icy causeway: x in [-1.15, 1.15], z in [-5.8, 6.4] (NO side walls! Water on both sides!)
  // North green island: x in [-2.1, 2.1], z in [-9.6, -5.8]
  const causeHalfW = 1.15;

  // Subtle outward-sloping crown on the ice causeway (pushes off-center balls gently toward the freezing water!)
  function heightAt(x, z) {
    if (z > 6.2 || z < -5.6) return 0;
    const blend = Math.min(1, (6.2 - z) / 1.2, (z + 5.6) / 1.2);
    const xn = Math.min(1, Math.abs(x) / causeHalfW);
    return blend * 0.18 * (1 - xn * xn);
  }

  function normalAt(x, z) {
    if (z > 6.2 || z < -5.6) return { x: 0, y: 1, z: 0 };
    const blend = Math.min(1, (6.2 - z) / 1.2, (z + 5.6) / 1.2);
    const dhdx = -blend * 0.36 * (x / (causeHalfW * causeHalfW));
    const len = Math.hypot(dhdx, 1);
    return { x: -dhdx / len, y: 1 / len, z: 0 };
  }

  const tee = { x: 0, z: 8.0 };
  const cup = { x: 0, z: -8.3 };

  // Minimal walls: ONLY back of tee & back/sides of final island — causeway is COMPLETELY OPEN to freezing water!
  const walls = [
    { x1: -1.8, z1: 9.2, x2: 1.8, z2: 9.2, restitution: 0.72, material: 'wood' },
    { x1: -1.8, z1: 9.2, x2: -1.8, z2: 6.4, restitution: 0.72, material: 'wood' },
    { x1: 1.8, z1: 9.2, x2: 1.8, z2: 6.4, restitution: 0.72, material: 'wood' },

    { x1: -2.1, z1: -9.6, x2: 2.1, z2: -9.6, restitution: 0.72, material: 'wood' },
    { x1: -2.1, z1: -5.8, x2: -2.1, z2: -9.6, restitution: 0.72, material: 'wood' },
    { x1: 2.1, z1: -5.8, x2: 2.1, z2: -9.6, restitution: 0.72, material: 'wood' },
  ];

  const circles = [
    { x: -0.78, z: -6.8, r: 0.32, restitution: 0.94, material: 'wood' },
    { x: 0.78, z: -6.8, r: 0.32, restitution: 0.94, material: 'wood' },
  ];

  // 3 fast sliding sawmill gates patrolling across the unrailed ice causeway!
  const g1 = { x: 0, z: 3.6, halfW: 0.52, halfD: 0.18, restitution: 0.85, material: 'wood', vx: 0, vz: 0 };
  const g2 = { x: 0, z: 0.2, halfW: 0.56, halfD: 0.18, restitution: 0.85, material: 'wood', vx: 0, vz: 0 };
  const g3 = { x: 0, z: -3.2, halfW: 0.52, halfD: 0.18, restitution: 0.85, material: 'wood', vx: 0, vz: 0 };

  return {
    id: 14,
    name: 'Iceberg Gauntlet',
    par: 5,
    tee,
    cup,
    walls,
    circles,
    movingBoxes: [g1, g2, g3],
    windmill: null,
    cameraPreset: { yaw: 0.16, pitch: 0.42, dist: 9.2 },
    surfaceAt(x, z) {
      if (x >= -1.85 && x <= 1.85 && z >= 6.3 && z <= 9.35) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      }
      if (x >= -2.15 && x <= 2.15 && z >= -9.75 && z <= -5.7) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      }
      if (Math.abs(x) <= causeHalfW && z >= -5.8 && z <= 6.4) {
        return { height: heightAt(x, z), normal: normalAt(x, z), type: 'ice', friction: 0.15 };
      }
      return { height: -0.52, normal: { x: 0, y: 1, z: 0 }, type: 'water', friction: 2.0 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      group.add(buildContouredFairway(-1.8, 1.8, 6.4, 9.2, flat, 6));
      group.add(buildContouredFairway(-2.1, 2.1, -9.6, -5.8, flat, 8));

      // Crowned low-poly glacial ice causeway
      const iceGeo = new THREE.PlaneGeometry(causeHalfW * 2, 12.2, 10, 26);
      iceGeo.rotateX(-Math.PI / 2);
      iceGeo.translate(0, 0, 0.3);
      const pos = iceGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
      }
      iceGeo.computeVertexNormals();
      const iceMesh = new THREE.Mesh(
        iceGeo,
        new THREE.MeshStandardMaterial({
          color: 0xa2eaff,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.16,
          flatShading: true,
          roughness: 0.14,
          metalness: 0.08,
        })
      );
      iceMesh.receiveShadow = true;
      group.add(iceMesh);

      // Ice slab thickness underneath
      const iceBase = new THREE.Mesh(
        new THREE.BoxGeometry(causeHalfW * 2 + 0.06, 0.48, 12.2),
        new THREE.MeshStandardMaterial({ color: 0x56c2e6, flatShading: true, roughness: 0.4 })
      );
      iceBase.position.set(0, -0.26, 0.3);
      group.add(iceBase);

      // End island rails only
      walls.forEach((w) => group.add(buildRail(w.x1, w.z1, w.x2, w.z2, flat)));

      // Vast shimmering glacial lake surrounding the entire causeway!
      const lake = buildStream(0.3, 13.4);
      group.add(lake.group);

      const m1 = createSlidingGateVisual(group, causeHalfW * 2, g1.halfW, g1.halfD, 0.16, g1.z);
      const m2 = createSlidingGateVisual(group, causeHalfW * 2, g2.halfW, g2.halfD, 0.16, g2.z);
      const m3 = createSlidingGateVisual(group, causeHalfW * 2, g3.halfW, g3.halfD, 0.16, g3.z);

      circles.forEach((c) => group.add(createBumperMesh(c.x, 0, c.z, c.r)));

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, flat);
      group.add(tcGroup);

      [[-5.8, 7.6, 1.2, 0, true], [5.9, 7.2, 1.3, 1, true], [-6.0, -8.8, 1.35, 2, true], [5.8, -8.6, 1.25, 0, true]].forEach(
        ([tx, tz, ts, tp, snowy]) => {
          const t = createPineTree(ts, tp, snowy);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      // Scenic floating icebergs in the lake!
      [[-4.2, 2.2, 1.2], [4.5, -1.6, 1.4], [-3.8, -3.8, 0.95], [4.1, 3.8, 1.05]].forEach(([rx, rz, rs]) => {
        const berg = createRock(rs, 0xe0f7ff);
        berg.position.set(rx, -0.25, rz);
        group.add(berg);
      });

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 4.6) * 0.2;
          lake.update(dt, elapsed);
          const amp = 0.65;
          g1.x = Math.sin(elapsed * 2.15) * amp;
          g1.vx = Math.cos(elapsed * 2.15) * amp * 2.15;
          g2.x = -Math.sin(elapsed * 2.4 + 1.0) * amp;
          g2.vx = -Math.cos(elapsed * 2.4 + 1.0) * amp * 2.4;
          g3.x = Math.sin(elapsed * 2.25 + 2.1) * amp;
          g3.vx = Math.cos(elapsed * 2.25 + 2.1) * amp * 2.25;
          m1.position.x = g1.x;
          m2.position.x = g2.x;
          m3.position.x = g3.x;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 15: DEVIL'S SUMMIT (Par 5 — EXTREME FINALE — VERY, VERY DIFFICULT!)
// Ice launch -> unrailed narrow gorge bridge -> pinball bumpers & fast gate ->
// high-speed windmill -> steep cliffside summit crown island with open water drop!
// ============================================================================
export function createHole15() {
  const minX = -2.0;
  const maxX = 2.0;

  // Stage 1: South elevated ice tee (z in [6.8, 10.2], drops from y=0.45 down to 0)
  // Stage 2: Unrailed narrow plank bridge over gorge (z in [3.0, 6.8], hw = 0.58, NO side rails!)
  const br = { cx: 0, cz: 4.9, hw: 0.58, hl: 1.95, h: 0.28 };
  // Stage 3: Mid pinball + sliding gate + high-speed windmill fairway (z in [-4.4, 3.0])
  const wmZ = -3.4;
  const gateHalfW = 0.54;
  const pillarHalfD = 0.52;
  // Stage 4: Steep narrow summit ramp (z in [-7.2, -4.4], hw = 0.92, climbs 0 -> 0.85, NO side rails!)
  //          leading to small elevated cliffside cup island (z in [-9.8, -7.2], hw = 1.25, only back wall!)

  function southHeight(z) {
    if (z >= 9.2) return 0.42;
    if (z <= 6.9) return 0;
    const t = (z - 6.9) / 2.3;
    return 0.42 * 0.5 * (1 - Math.cos(Math.PI * t));
  }
  function southNormal(z) {
    if (z >= 9.2 || z <= 6.9) return { x: 0, y: 1, z: 0 };
    const t = (z - 6.9) / 2.3;
    const dhdz = (0.42 * Math.PI * 0.5 * Math.sin(Math.PI * t)) / 2.3;
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  function bridgeHeight(z) {
    const dz = Math.max(-br.hl, Math.min(br.hl, z - br.cz));
    return br.h * Math.cos((dz / br.hl) * (Math.PI * 0.5));
  }
  function bridgeNormal(z) {
    const dz = Math.max(-br.hl, Math.min(br.hl, z - br.cz));
    const dhdz = -br.h * (Math.PI * 0.5 / br.hl) * Math.sin((dz / br.hl) * (Math.PI * 0.5));
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  function summitHeight(z) {
    if (z >= -4.4) return 0;
    if (z <= -7.2) return 0.82;
    const t = (-4.4 - z) / 2.8;
    return 0.82 * 0.5 * (1 - Math.cos(Math.PI * t));
  }
  function summitNormal(z) {
    if (z >= -4.4 || z <= -7.2) return { x: 0, y: 1, z: 0 };
    const t = (-4.4 - z) / 2.8;
    const dhdz = (-0.82 * Math.PI * 0.5 * Math.sin(Math.PI * t)) / 2.8;
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0, z: 9.4 };
  const cup = { x: 0, z: -8.6 };

  const walls = [
    // South tee walls
    { x1: -1.7, z1: 10.2, x2: 1.7, z2: 10.2, restitution: 0.74, material: 'wood' },
    { x1: -1.7, z1: 10.2, x2: -1.7, z2: 6.8, restitution: 0.74, material: 'wood' },
    { x1: 1.7, z1: 10.2, x2: 1.7, z2: 6.8, restitution: 0.74, material: 'wood' },

    // Mid fairway outer walls (bridge & summit ramp have NO side rails!)
    { x1: minX, z1: 3.0, x2: minX, z2: -4.4, restitution: 0.76, material: 'wood' },
    { x1: maxX, z1: 3.0, x2: maxX, z2: -4.4, restitution: 0.76, material: 'wood' },

    // Windmill pillars at z = wmZ
    { x1: minX, z1: wmZ + pillarHalfD, x2: -gateHalfW, z2: wmZ + pillarHalfD, restitution: 0.78, material: 'stone' },
    { x1: -gateHalfW, z1: wmZ + pillarHalfD, x2: -gateHalfW, z2: wmZ - pillarHalfD, restitution: 0.78, material: 'stone' },
    { x1: -gateHalfW, z1: wmZ - pillarHalfD, x2: minX, z2: wmZ - pillarHalfD, restitution: 0.78, material: 'stone' },
    { x1: gateHalfW, z1: wmZ + pillarHalfD, x2: maxX, z2: wmZ + pillarHalfD, restitution: 0.78, material: 'stone' },
    { x1: gateHalfW, z1: wmZ + pillarHalfD, x2: gateHalfW, z2: wmZ - pillarHalfD, restitution: 0.78, material: 'stone' },
    { x1: gateHalfW, z1: wmZ - pillarHalfD, x2: maxX, z2: wmZ - pillarHalfD, restitution: 0.78, material: 'stone' },

    // Final cliffside summit backstop ONLY (sides are open drops!)
    { x1: -1.25, z1: -9.8, x2: 1.25, z2: -9.8, restitution: 0.72, material: 'wood' },
  ];

  // Tight 4-bumper pinball diamond on mid fairway
  const circles = [
    { x: -0.95, z: 1.6, r: 0.34, restitution: 0.95, material: 'wood' },
    { x: 0.95, z: 1.6, r: 0.34, restitution: 0.95, material: 'wood' },
    { x: 0.0, z: 0.45, r: 0.38, restitution: 0.96, material: 'wood' },
    { x: -1.1, z: -0.9, r: 0.32, restitution: 0.94, material: 'wood' },
    { x: 1.1, z: -0.9, r: 0.32, restitution: 0.94, material: 'wood' },
  ];

  // Fast sliding gate right in front of the windmill!
  const bossGate = { x: 0, z: -1.55, halfW: 0.68, halfD: 0.18, restitution: 0.86, material: 'wood', vx: 0, vz: 0 };

  // High-speed alpine boss windmill!
  const windmill = {
    z: wmZ + 1.22,
    hubX: 0,
    hubY: 1.62,
    bladeLength: 1.54,
    bladeHalfW: 0.17,
    angle: 0.4,
    speed: 1.82,
  };

  return {
    id: 15,
    name: "Devil's Summit",
    par: 5,
    tee,
    cup,
    walls,
    circles,
    movingBoxes: [bossGate],
    windmill,
    cameraPreset: { yaw: 0.28, pitch: 0.46, dist: 10.2 },
    surfaceAt(x, z) {
      // Unrailed narrow bridge
      if (Math.abs(x) <= br.hw && Math.abs(z - br.cz) <= br.hl) {
        return { height: bridgeHeight(z), normal: bridgeNormal(z), type: 'bridge', friction: 0.56 };
      }
      // Elevated icy tee launchpad
      if (Math.abs(x) <= 1.75 && z >= 6.8 && z <= 10.3) {
        const icy = z <= 9.0;
        return { height: southHeight(z), normal: southNormal(z), type: icy ? 'ice' : 'fairway', friction: icy ? 0.18 : 0.55 };
      }
      // Mid fairway
      if (x >= minX - 0.15 && x <= maxX + 0.15 && z >= -4.4 && z <= 3.0) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.54 };
      }
      // Unrailed steep summit ramp
      if (Math.abs(x) <= 0.92 && z >= -7.2 && z <= -4.4) {
        return { height: summitHeight(z), normal: summitNormal(z), type: 'fairway', friction: 0.52 };
      }
      // Small elevated cliffside cup island
      if (Math.abs(x) <= 1.25 && z >= -9.85 && z <= -7.2) {
        return { height: 0.82, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.54 };
      }
      // Surrounding mountain chasm water!
      return { height: -0.52, normal: { x: 0, y: 1, z: 0 }, type: 'water', friction: 2.0 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      // South tee + icy launch
      group.add(buildContouredFairway(-1.7, 1.7, 6.8, 10.2, (_, z) => southHeight(z), 10));
      // Mid fairway
      group.add(buildContouredFairway(minX, maxX, -4.4, 3.0, flat, 18));
      // Steep narrow summit ramp + cliffside crown green
      group.add(buildContouredFairway(-0.92, 0.92, -7.2, -4.4, (_, z) => summitHeight(z), 12));
      group.add(buildContouredFairway(-1.25, 1.25, -9.8, -7.2, () => 0.82, 8));

      // Unrailed arched planks for the gorge bridge (visual planks only — no curbs!)
      const plankCount = 13;
      for (let i = 0; i < plankCount; i++) {
        const t = (i + 0.5) / plankCount;
        const z = br.cz - br.hl + t * (br.hl * 2);
        const y = bridgeHeight(z);
        const n = bridgeNormal(z);
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(br.hw * 2, 0.1, (br.hl * 2) / plankCount - 0.03),
          i % 2 === 0 ? MATS.timber : MATS.timberDark
        );
        plank.position.set(0, y - 0.05, z);
        plank.rotation.x = Math.atan2(n.z, n.y);
        plank.castShadow = true;
        plank.receiveShadow = true;
        group.add(plank);
      }

      // Rails on tee, mid fairway sides, and final summit backstop
      group.add(buildRail(-1.7, 10.2, 1.7, 10.2, (_, z) => southHeight(z)));
      group.add(buildRail(-1.7, 10.2, -1.7, 6.8, (_, z) => southHeight(z)));
      group.add(buildRail(1.7, 10.2, 1.7, 6.8, (_, z) => southHeight(z)));
      group.add(buildRail(minX - 0.08, 3.0, minX - 0.08, -4.4, flat));
      group.add(buildRail(maxX + 0.08, 3.0, maxX + 0.08, -4.4, flat));
      group.add(buildRail(-1.25, -9.8, 1.25, -9.8, () => 0.82));

      // Two rushing chasms (under bridge AND surrounding the final summit cliff!)
      const s1 = buildStream(4.9, 4.2);
      const s2 = buildStream(-7.4, 6.6);
      group.add(s1.group);
      group.add(s2.group);

      circles.forEach((c) => group.add(createBumperMesh(c.x, 0, c.z, c.r)));
      const gateMesh = createSlidingGateVisual(group, maxX * 2 - 0.1, bossGate.halfW, bossGate.halfD, 0, bossGate.z);

      const wmBuilt = buildWindmillStructure(maxX, gateHalfW, pillarHalfD, wmZ, windmill);
      group.add(wmBuilt.group);

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, (_, z) =>
        z > 5 ? southHeight(z) : summitHeight(z)
      );
      group.add(tcGroup);

      [
        [-5.2, 8.2, 1.25, 0, true], [5.2, 7.8, 1.2, 1, true],
        [-5.4, -1.2, 1.35, 2, true], [5.5, -1.8, 1.3, 0, true],
        [-4.8, -10.8, 1.4, 1, true], [4.9, -10.6, 1.45, 2, true],
      ].forEach(([tx, tz, ts, tp, snowy]) => {
        const t = createPineTree(ts, tp, snowy);
        t.position.set(tx, -0.35, tz);
        group.add(t);
      });

      return {
        group,
        flagGroup,
        windmillFades: [{ centerZ: wmZ, fadeMeshes: wmBuilt.fadeMeshes }],
        update(dt, elapsed) {
          windmill.angle = (windmill.angle + windmill.speed * dt) % (Math.PI * 2);
          wmBuilt.rotorPivot.rotation.z = windmill.angle;
          flagMesh.rotation.y = Math.sin(elapsed * 5.0) * 0.22;
          s1.update(dt, elapsed);
          s2.update(dt, elapsed);
          const amp = 1.22;
          const freq = 2.35;
          bossGate.x = Math.sin(elapsed * freq) * amp;
          bossGate.vx = Math.cos(elapsed * freq) * amp * freq;
          gateMesh.position.x = bossGate.x;
        },
      };
    },
  };
}
