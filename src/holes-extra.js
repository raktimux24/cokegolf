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

// Helper: bouncy circular pine-log bumper with orange ring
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

// ============================================================================
// HOLE 4: SWITCHBACK BANK — 90° L-shaped dogleg with a 45° cedar bank bumper
// ============================================================================
export function createHole4() {
  // South leg: x in [-1.7, 1.7], z in [-1.5, 6.4]
  // Corner + East leg: x in [-1.7, 7.2], z in [-4.9, -1.5]
  // Chamfered 45° bank wall cuts corner from (-1.7, -3.0) to (0.2, -4.9)
  const tee = { x: 0, z: 5.1 };
  const cup = { x: 5.7, z: -3.2 };

  const walls = [
    // South leg left & right & back
    { x1: -1.7, z1: 6.4, x2: -1.7, z2: -3.0, restitution: 0.76, material: 'wood' },
    { x1: 1.7, z1: 6.4, x2: 1.7, z2: -1.5, restitution: 0.76, material: 'wood' },
    { x1: -1.7, z1: 6.4, x2: 1.7, z2: 6.4, restitution: 0.76, material: 'wood' },
    // 45° Bank-shot corner bumper (extra crisp bounce!)
    { x1: -1.7, z1: -3.0, x2: 0.2, z2: -4.9, restitution: 0.88, material: 'wood' },
    // East leg north, south, and end walls
    { x1: 0.2, z1: -4.9, x2: 7.2, z2: -4.9, restitution: 0.76, material: 'wood' },
    { x1: 1.7, z1: -1.5, x2: 7.2, z2: -1.5, restitution: 0.76, material: 'wood' },
    { x1: 7.2, z1: -4.9, x2: 7.2, z2: -1.5, restitution: 0.76, material: 'wood' },
  ];

  function inBounds(x, z) {
    const inSouth = x >= -1.85 && x <= 1.85 && z >= -1.6 && z <= 6.55;
    const inEast = x >= -1.85 && x <= 7.35 && z >= -5.05 && z <= -1.35;
    return inSouth || inEast;
  }

  return {
    id: 4,
    name: 'Switchback Bank',
    par: 3,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: -0.32, pitch: 0.44, dist: 9.2 },
    surfaceAt(x, z) {
      if (!inBounds(x, z)) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      // Two overlapping flat fairways forming the L-shape
      group.add(buildContouredFairway(-1.7, 1.7, -1.5, 6.4, flat, 16));
      group.add(buildContouredFairway(-1.7, 7.2, -4.9, -1.5, flat, 8));

      // Rails matching every wall
      walls.forEach((w) => {
        group.add(buildRail(w.x1, w.z1, w.x2, w.z2, flat));
      });

      // Highlighted orange trim along the 45° bank bumper so players spot the bank shot!
      const bankLen = Math.hypot(0.2 - -1.7, -4.9 - -3.0);
      const bankHighlight = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.1, bankLen),
        MATS.trimOrange
      );
      bankHighlight.position.set(-0.75, 0.25, -3.95);
      bankHighlight.rotation.y = Math.atan2(0.2 - -1.7, -4.9 - -3.0);
      group.add(bankHighlight);

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, flat);
      group.add(tcGroup);

      // Scenic pines tucked outside the switchback so the flag around the bend stays clearly visible
      const trees = [
        [4.8, 3.6, 1.1, 0], [7.2, 2.2, 1.25, 1], [-4.2, 2.8, 1.1, 2],
        [-4.0, -3.6, 1.25, 0], [3.5, -7.8, 1.2, 1], [9.2, -6.2, 1.35, 2],
      ];
      trees.forEach(([tx, tz, ts, tp]) => {
        const t = createPineTree(ts, tp);
        t.position.set(tx, -0.35, tz);
        group.add(t);
      });

      const r1 = createRock(0.9);
      r1.position.set(3.2, -0.05, 0.2);
      group.add(r1);

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.5) * 0.15;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 5: PINE SLALOM — Downhill clearing with bouncy red-ringed log bumpers
// ============================================================================
export function createHole5() {
  const minX = -2.45;
  const maxX = 2.45;
  const minZ = -7.2;
  const maxZ = 6.8;

  function heightAt(x, z) {
    if (z >= 4.2) return 0.48;
    if (z <= -3.0) return 0;
    const t = (4.2 - z) / 7.2;
    return 0.48 * 0.5 * (1 + Math.cos(Math.PI * t));
  }

  function normalAt(x, z) {
    if (z >= 4.2 || z <= -3.0) return { x: 0, y: 1, z: 0 };
    const t = (4.2 - z) / 7.2;
    // dh/dz = 0.48 * 0.5 * (-sin(pi*t)) * pi * (-1/7.2) = positive (slopes down toward -Z)
    const dhdz = (0.48 * Math.PI * 0.5 * Math.sin(Math.PI * t)) / 7.2;
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0, z: 5.5 };
  const cup = { x: 0, z: -5.6 };

  const walls = [
    { x1: minX, z1: maxZ, x2: minX, z2: minZ, restitution: 0.76, material: 'wood' },
    { x1: maxX, z1: maxZ, x2: maxX, z2: minZ, restitution: 0.76, material: 'wood' },
    { x1: minX, z1: maxZ, x2: maxX, z2: maxZ, restitution: 0.76, material: 'wood' },
    { x1: minX, z1: minZ, x2: maxX, z2: minZ, restitution: 0.76, material: 'wood' },
  ];

  // Staggered 2-1-2 slalom of bouncy bumpers
  const circles = [
    { x: -1.05, z: 2.0, r: 0.38, restitution: 0.92, material: 'wood' },
    { x: 1.05, z: 2.0, r: 0.38, restitution: 0.92, material: 'wood' },
    { x: 0.0, z: -0.3, r: 0.42, restitution: 0.94, material: 'wood' },
    { x: -1.15, z: -2.6, r: 0.38, restitution: 0.92, material: 'wood' },
    { x: 1.15, z: -2.6, r: 0.38, restitution: 0.92, material: 'wood' },
  ];

  return {
    id: 5,
    name: 'Pine Slalom',
    par: 3,
    tee,
    cup,
    walls,
    circles,
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: 0, pitch: 0.36, dist: 7.8 },
    surfaceAt(x, z) {
      if (x < minX - 0.25 || x > maxX + 0.25 || z < minZ - 0.25 || z > maxZ + 0.25) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      return { height: heightAt(x, z), normal: normalAt(x, z), type: 'fairway', friction: 0.56 };
    },
    buildMesh() {
      const group = new THREE.Group();
      group.add(buildContouredFairway(minX, maxX, minZ, maxZ, heightAt, 30));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, minX - 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(maxX + 0.08, maxZ + 0.08, maxX + 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, maxX + 0.08, maxZ + 0.08, heightAt));
      group.add(buildRail(minX - 0.08, minZ - 0.08, maxX + 0.08, minZ - 0.08, heightAt));

      circles.forEach((c) => {
        group.add(createBumperMesh(c.x, heightAt(c.x, c.z), c.z, c.r));
      });

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, heightAt);
      group.add(tcGroup);

      [[-4.8, 3.0, 1.2, 0], [4.9, 2.2, 1.15, 1], [-5.2, -3.8, 1.3, 2], [5.1, -4.5, 1.25, 0]].forEach(
        ([tx, tz, ts, tp]) => {
          const t = createPineTree(ts, tp);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.6) * 0.16;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 6: TWIN BRIDGES — Narrow express bridge vs wide scenic bridge over creek
// ============================================================================
export function createHole6() {
  const bankMinX = -2.4;
  const bankMaxX = 2.4;
  const southMinZ = 2.3;
  const southMaxZ = 7.3;
  const northMinZ = -7.6;
  const northMaxZ = -2.3;

  // Bridge A (Left Express): centerX = -1.15, halfW = 0.56
  // Bridge B (Right Scenic): centerX = 1.25, halfW = 0.84
  const bA = { cx: -1.15, hw: 0.56, hl: 2.45, h: 0.36 };
  const bB = { cx: 1.25, hw: 0.84, hl: 2.45, h: 0.42 };

  function bHeight(b, z) {
    const c = Math.max(-b.hl, Math.min(b.hl, z));
    return b.h * Math.cos((c / b.hl) * (Math.PI * 0.5));
  }
  function bNormal(b, z) {
    const c = Math.max(-b.hl, Math.min(b.hl, z));
    const dhdz = -b.h * (Math.PI * 0.5 / b.hl) * Math.sin((c / b.hl) * (Math.PI * 0.5));
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0.1, z: 6.0 };
  const cup = { x: -1.15, z: -5.9 };

  const walls = [
    // South bank outer
    { x1: bankMinX, z1: southMaxZ, x2: bankMinX, z2: southMinZ, restitution: 0.72, material: 'wood' },
    { x1: bankMaxX, z1: southMaxZ, x2: bankMaxX, z2: southMinZ, restitution: 0.72, material: 'wood' },
    { x1: bankMinX, z1: southMaxZ, x2: bankMaxX, z2: southMaxZ, restitution: 0.72, material: 'wood' },
    // Center shoreline bumper between the two bridge entrances
    { x1: -0.45, z1: southMinZ, x2: 0.25, z2: southMinZ, restitution: 0.72, material: 'wood' },

    // Bridge A curbs
    { x1: bA.cx - bA.hw, z1: bA.hl, x2: bA.cx - bA.hw, z2: -bA.hl, restitution: 0.72, material: 'wood' },
    { x1: bA.cx + bA.hw, z1: bA.hl, x2: bA.cx + bA.hw, z2: -bA.hl, restitution: 0.72, material: 'wood' },

    // Bridge B curbs
    { x1: bB.cx - bB.hw, z1: bB.hl, x2: bB.cx - bB.hw, z2: -bB.hl, restitution: 0.72, material: 'wood' },
    { x1: bB.cx + bB.hw, z1: bB.hl, x2: bB.cx + bB.hw, z2: -bB.hl, restitution: 0.72, material: 'wood' },

    // North green outer
    { x1: bankMinX, z1: northMaxZ, x2: bankMinX, z2: northMinZ, restitution: 0.72, material: 'wood' },
    { x1: bankMaxX, z1: northMaxZ, x2: bankMaxX, z2: northMinZ, restitution: 0.72, material: 'wood' },
    { x1: bankMinX, z1: northMinZ, x2: bankMaxX, z2: northMinZ, restitution: 0.72, material: 'wood' },
    { x1: -0.45, z1: northMaxZ, x2: 0.25, z2: northMaxZ, restitution: 0.72, material: 'wood' },
  ];

  return {
    id: 6,
    name: 'Twin Bridges',
    par: 3,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: 0.08, pitch: 0.36, dist: 8.2 },
    surfaceAt(x, z) {
      if (Math.abs(x - bA.cx) <= bA.hw + 0.05 && Math.abs(z) <= bA.hl) {
        return { height: bHeight(bA, z), normal: bNormal(bA, z), type: 'bridge', friction: 0.62 };
      }
      if (Math.abs(x - bB.cx) <= bB.hw + 0.05 && Math.abs(z) <= bB.hl) {
        return { height: bHeight(bB, z), normal: bNormal(bB, z), type: 'bridge', friction: 0.62 };
      }
      if (x >= bankMinX - 0.15 && x <= bankMaxX + 0.15 && z >= southMinZ && z <= southMaxZ + 0.15) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      }
      if (x >= bankMinX - 0.15 && x <= bankMaxX + 0.15 && z >= northMinZ - 0.15 && z <= northMaxZ) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      }
      if (Math.abs(z) < 2.6) {
        return { height: -0.52, normal: { x: 0, y: 1, z: 0 }, type: 'water', friction: 2.0 };
      }
      return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      group.add(buildContouredFairway(bankMinX, bankMaxX, southMinZ, southMaxZ, flat, 10));
      group.add(buildContouredFairway(bankMinX, bankMaxX, northMinZ, northMaxZ, flat, 11));

      // Bank rails
      group.add(buildRail(bankMinX - 0.08, southMaxZ + 0.08, bankMinX - 0.08, southMinZ, flat));
      group.add(buildRail(bankMaxX + 0.08, southMaxZ + 0.08, bankMaxX + 0.08, southMinZ, flat));
      group.add(buildRail(bankMinX - 0.08, southMaxZ + 0.08, bankMaxX + 0.08, southMaxZ + 0.08, flat));
      group.add(buildRail(-0.45, southMinZ, 0.25, southMinZ, flat, 0.24, 0.16, 1.5));

      group.add(buildRail(bankMinX - 0.08, northMaxZ, bankMinX - 0.08, northMinZ - 0.08, flat));
      group.add(buildRail(bankMaxX + 0.08, northMaxZ, bankMaxX + 0.08, northMinZ - 0.08, flat));
      group.add(buildRail(bankMinX - 0.08, northMinZ - 0.08, bankMaxX + 0.08, northMinZ - 0.08, flat));
      group.add(buildRail(-0.45, northMaxZ, 0.25, northMaxZ, flat, 0.24, 0.16, 1.5));

      // Both bridges
      group.add(buildBridge(bA.cx, 0, bA.hw, bA.hl, bA.h));
      group.add(buildBridge(bB.cx, 0, bB.hw, bB.hl, bB.h));

      // Stream & rocky islet between bridges
      const stream = buildStream(0, 5.2);
      group.add(stream.group);

      const isletRock = createRock(0.65, 0x7c8b9c);
      isletRock.position.set(-0.1, -0.35, 0);
      group.add(isletRock);

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, flat);
      group.add(tcGroup);

      [[-5.4, 4.5, 1.15, 0], [5.4, 4.2, 1.2, 1], [-5.2, -5.8, 1.3, 2], [5.5, -5.2, 1.1, 0]].forEach(
        ([tx, tz, ts, tp]) => {
          const t = createPineTree(ts, tp);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.8) * 0.16;
          stream.update(dt, elapsed);
        },
      };
    },
  };
}

// ============================================================================
// HOLE 7: GLACIER BOWL — Low-friction icy alpine ridge & banked funnel bowl
// ============================================================================
export function createHole7() {
  const minX = -2.35;
  const maxX = 2.35;
  const minZ = -7.2;
  const maxZ = 6.9;

  // Parabolic banked sides along the middle ice trough (z in [-4.0, 3.6])
  function bankBlend(z) {
    if (z > 4.2 || z < -4.8) return 0;
    if (z > 2.2) return (4.2 - z) / 2.0;
    if (z < -2.8) return (z + 4.8) / 2.0;
    return 1.0;
  }

  function heightAt(x, z) {
    const b = bankBlend(z);
    const xn = x / maxX;
    return b * 0.36 * xn * xn;
  }

  function normalAt(x, z) {
    const b = bankBlend(z);
    const dhdx = b * 0.72 * (x / (maxX * maxX));
    let dhdz = 0;
    if (z > 2.2 && z < 4.2) dhdz = -0.5 * 0.36 * (x / maxX) * (x / maxX);
    if (z > -4.8 && z < -2.8) dhdz = 0.5 * 0.36 * (x / maxX) * (x / maxX);
    const len = Math.hypot(dhdx, 1, dhdz);
    return { x: -dhdx / len, y: 1 / len, z: -dhdz / len };
  }

  function isIce(x, z) {
    return z >= -3.6 && z <= 3.2 && Math.abs(x) <= 1.85;
  }

  const tee = { x: 0.75, z: 5.6 };
  const cup = { x: -0.55, z: -5.6 };

  const walls = [
    { x1: minX, z1: maxZ, x2: minX, z2: minZ, restitution: 0.78, material: 'wood' },
    { x1: maxX, z1: maxZ, x2: maxX, z2: minZ, restitution: 0.78, material: 'wood' },
    { x1: minX, z1: maxZ, x2: maxX, z2: maxZ, restitution: 0.78, material: 'wood' },
    { x1: minX, z1: minZ, x2: maxX, z2: minZ, restitution: 0.78, material: 'wood' },
  ];

  return {
    id: 7,
    name: 'Glacier Bowl',
    par: 3,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: 0.05, pitch: 0.36, dist: 7.9 },
    surfaceAt(x, z) {
      if (x < minX - 0.25 || x > maxX + 0.25 || z < minZ - 0.25 || z > maxZ + 0.25) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      const icy = isIce(x, z);
      return {
        height: heightAt(x, z),
        normal: normalAt(x, z),
        type: icy ? 'ice' : 'fairway',
        friction: icy ? 0.16 : 0.56,
      };
    },
    buildMesh() {
      const group = new THREE.Group();
      group.add(buildContouredFairway(minX, maxX, minZ, maxZ, heightAt, 32));

      // Shimmering low-poly glacial ice sheet contoured slightly (+0.015m) above the trough!
      const iceGeo = new THREE.PlaneGeometry(3.7, 6.8, 12, 16);
      iceGeo.rotateX(-Math.PI / 2);
      iceGeo.translate(0, 0, -0.2);
      const iPos = iceGeo.attributes.position;
      for (let i = 0; i < iPos.count; i++) {
        const ix = iPos.getX(i);
        const iz = iPos.getZ(i);
        iPos.setY(i, heightAt(ix, iz) + 0.016);
      }
      iceGeo.computeVertexNormals();
      const iceMesh = new THREE.Mesh(
        iceGeo,
        new THREE.MeshStandardMaterial({
          color: 0xa5e8ff,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.12,
          flatShading: true,
          roughness: 0.14,
          metalness: 0.1,
        })
      );
      iceMesh.receiveShadow = true;
      iceMesh.userData.kind = 'ice';
      group.add(iceMesh);

      group.add(buildRail(minX - 0.08, maxZ + 0.08, minX - 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(maxX + 0.08, maxZ + 0.08, maxX + 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, maxX + 0.08, maxZ + 0.08, heightAt));
      group.add(buildRail(minX - 0.08, minZ - 0.08, maxX + 0.08, minZ - 0.08, heightAt));

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, heightAt);
      group.add(tcGroup);

      // Snow-dusted alpine pines & icy boulders
      [[-4.8, 3.2, 1.2, 0], [4.9, 2.4, 1.15, 1], [-5.0, -3.5, 1.35, 2], [4.8, -4.0, 1.25, 0]].forEach(
        ([tx, tz, ts, tp]) => {
          const t = createPineTree(ts, tp, true);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 4.2) * 0.18;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 8: SAWMILL GATE — Dual counter-sliding timber barrier gates
// ============================================================================
export function createHole8() {
  const minX = -2.1;
  const maxX = 2.1;
  const minZ = -7.4;
  const maxZ = 7.2;

  const tee = { x: 0, z: 5.8 };
  const cup = { x: 0, z: -5.8 };

  const walls = [
    { x1: minX, z1: maxZ, x2: minX, z2: minZ, restitution: 0.74, material: 'wood' },
    { x1: maxX, z1: maxZ, x2: maxX, z2: minZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: maxZ, x2: maxX, z2: maxZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: minZ, x2: maxX, z2: minZ, restitution: 0.74, material: 'wood' },
  ];

  const gate1 = { x: 0, z: 1.5, halfW: 0.82, halfD: 0.22, restitution: 0.8, material: 'wood', vx: 0, vz: 0 };
  const gate2 = { x: 0, z: -1.9, halfW: 0.82, halfD: 0.22, restitution: 0.8, material: 'wood', vx: 0, vz: 0 };
  const movingBoxes = [gate1, gate2];

  return {
    id: 8,
    name: 'Sawmill Gate',
    par: 3,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes,
    windmill: null,
    cameraPreset: { yaw: 0.08, pitch: 0.36, dist: 8.2 },
    surfaceAt(x, z) {
      if (x < minX - 0.25 || x > maxX + 0.25 || z < minZ - 0.25 || z > maxZ + 0.25) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      group.add(buildContouredFairway(minX, maxX, minZ, maxZ, flat, 28));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, minX - 0.08, minZ - 0.08, flat));
      group.add(buildRail(maxX + 0.08, maxZ + 0.08, maxX + 0.08, minZ - 0.08, flat));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, maxX + 0.08, maxZ + 0.08, flat));
      group.add(buildRail(minX - 0.08, minZ - 0.08, maxX + 0.08, minZ - 0.08, flat));

      function makeGateMesh(zPos) {
        // Recessed guide track groove
        const track = new THREE.Mesh(
          new THREE.BoxGeometry(maxX * 2 - 0.1, 0.02, 0.16),
          MATS.timberDark
        );
        track.position.set(0, 0.01, zPos);
        group.add(track);

        const g = new THREE.Group();
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(gate1.halfW * 2, 0.42, gate1.halfD * 2),
          MATS.timber
        );
        block.position.y = 0.21;
        block.castShadow = true;
        block.receiveShadow = true;
        g.add(block);

        // Red-and-white chevron top cap for crisp visibility
        const topStripe = new THREE.Mesh(
          new THREE.BoxGeometry(gate1.halfW * 2 + 0.02, 0.08, gate1.halfD * 2 + 0.02),
          MATS.trimOrange
        );
        topStripe.position.y = 0.44;
        g.add(topStripe);

        g.position.set(0, 0, zPos);
        group.add(g);
        return g;
      }

      const gMesh1 = makeGateMesh(gate1.z);
      const gMesh2 = makeGateMesh(gate2.z);

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, flat);
      group.add(tcGroup);

      [[-4.5, 3.8, 1.15, 0], [4.6, 3.4, 1.2, 1], [-4.8, -3.5, 1.3, 2], [4.7, -4.2, 1.15, 0]].forEach(
        ([tx, tz, ts, tp]) => {
          const t = createPineTree(ts, tp);
          t.position.set(tx, -0.35, tz);
          group.add(t);
        }
      );

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.5) * 0.15;
          const amp = 1.18;
          const freq = 1.45;
          gate1.x = Math.sin(elapsed * freq) * amp;
          gate1.vx = Math.cos(elapsed * freq) * amp * freq;
          gate2.x = -Math.sin(elapsed * freq + 0.7) * amp;
          gate2.vx = -Math.cos(elapsed * freq + 0.7) * amp * freq;
          gMesh1.position.x = gate1.x;
          gMesh2.position.x = gate2.x;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 9: ALPINE ROLLERCOASTER — Twin camelback hills & split center lane
// ============================================================================
export function createHole9() {
  const minX = -2.0;
  const maxX = 2.0;
  const minZ = -8.6;
  const maxZ = 8.0;

  // Smooth double camelback wave along z in [-5.2, 5.2], then flat plateau at y=0.35
  function heightAt(x, z) {
    if (z >= 5.2) return 0;
    if (z <= -5.2) return 0.35;
    const t = (5.2 - z) / 10.4; // 0..1
    const baseSlope = 0.35 * 0.5 * (1 - Math.cos(Math.PI * t));
    const wave = 0.44 * Math.pow(Math.sin(t * Math.PI * 2), 2);
    return baseSlope + wave;
  }

  function normalAt(x, z) {
    const eps = 0.04;
    const dhdz = (heightAt(x, z + eps) - heightAt(x, z - eps)) / (2 * eps);
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0, z: 6.7 };
  const cup = { x: 0, z: -6.9 };

  const walls = [
    { x1: minX, z1: maxZ, x2: minX, z2: minZ, restitution: 0.74, material: 'wood' },
    { x1: maxX, z1: maxZ, x2: maxX, z2: minZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: maxZ, x2: maxX, z2: maxZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: minZ, x2: maxX, z2: minZ, restitution: 0.74, material: 'wood' },
    // Center split divider along the twin hills
    { x1: 0, z1: 2.6, x2: 0, z2: -2.6, restitution: 0.76, material: 'wood' },
  ];

  return {
    id: 9,
    name: 'Alpine Rollercoaster',
    par: 4,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: 0.14, pitch: 0.38, dist: 8.6 },
    surfaceAt(x, z) {
      if (x < minX - 0.25 || x > maxX + 0.25 || z < minZ - 0.25 || z > maxZ + 0.25) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      return { height: heightAt(x, z), normal: normalAt(x, z), type: 'fairway', friction: 0.52 };
    },
    buildMesh() {
      const group = new THREE.Group();
      group.add(buildContouredFairway(minX, maxX, minZ, maxZ, heightAt, 42));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, minX - 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(maxX + 0.08, maxZ + 0.08, maxX + 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, maxX + 0.08, maxZ + 0.08, heightAt));
      group.add(buildRail(minX - 0.08, minZ - 0.08, maxX + 0.08, minZ - 0.08, heightAt));
      // Center contoured split rail
      group.add(buildRail(0, 2.6, 0, -2.6, heightAt, 0.22, 0.14, 2.6));

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, heightAt);
      group.add(tcGroup);

      [[-4.6, 4.4, 1.2, 0, true], [4.7, 3.8, 1.1, 1, false], [-5.0, -4.5, 1.3, 2, true], [4.9, -5.0, 1.25, 0, true]].forEach(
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
          flagMesh.rotation.y = Math.sin(elapsed * 3.9) * 0.17;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 10: PUTTER'S PEAK — Grand Finale: Bridge + Bumpers + Windmill + Summit!
// ============================================================================
export function createHole10() {
  const minX = -2.0;
  const maxX = 2.0;
  const southMinZ = 4.6;
  const southMaxZ = 9.0;
  const bridgeCenterZ = 2.6;
  const bridgeHalfW = 0.88;
  const bridgeHalfL = 2.15;
  const bridgeArchH = 0.34;

  const northMinZ = -9.4;
  const northMaxZ = 0.6;
  const wmZ = -3.4;
  const gateHalfW = 0.72;
  const pillarHalfD = 0.56;

  function bridgeHeight(z) {
    const dz = Math.max(-bridgeHalfL, Math.min(bridgeHalfL, z - bridgeCenterZ));
    return bridgeArchH * Math.cos((dz / bridgeHalfL) * (Math.PI * 0.5));
  }
  function bridgeNormal(z) {
    const dz = Math.max(-bridgeHalfL, Math.min(bridgeHalfL, z - bridgeCenterZ));
    const dhdz = -bridgeArchH * (Math.PI * 0.5 / bridgeHalfL) * Math.sin((dz / bridgeHalfL) * (Math.PI * 0.5));
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  function northHeight(x, z) {
    if (z >= -4.8) return 0;
    if (z <= -7.2) return 0.44;
    const t = (-4.8 - z) / 2.4;
    return 0.44 * 0.5 * (1 - Math.cos(Math.PI * t));
  }
  function northNormal(x, z) {
    if (z >= -4.8 || z <= -7.2) return { x: 0, y: 1, z: 0 };
    const t = (-4.8 - z) / 2.4;
    const dhdz = (-0.44 * Math.PI * 0.5 * Math.sin(Math.PI * t)) / 2.4;
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0, z: 7.7 };
  const cup = { x: 0, z: -8.1 };

  const walls = [
    // South tee island
    { x1: minX, z1: southMaxZ, x2: minX, z2: southMinZ, restitution: 0.74, material: 'wood' },
    { x1: maxX, z1: southMaxZ, x2: maxX, z2: southMinZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: southMaxZ, x2: maxX, z2: southMaxZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: southMinZ, x2: -1.45, z2: southMinZ, restitution: 0.74, material: 'wood' },
    { x1: 1.45, z1: southMinZ, x2: maxX, z2: southMinZ, restitution: 0.74, material: 'wood' },

    // Bridge curbs
    { x1: -bridgeHalfW, z1: bridgeCenterZ + bridgeHalfL, x2: -bridgeHalfW, z2: bridgeCenterZ - bridgeHalfL, restitution: 0.74, material: 'wood' },
    { x1: bridgeHalfW, z1: bridgeCenterZ + bridgeHalfL, x2: bridgeHalfW, z2: bridgeCenterZ - bridgeHalfL, restitution: 0.74, material: 'wood' },

    // North main fairway & summit green
    { x1: minX, z1: northMaxZ, x2: minX, z2: northMinZ, restitution: 0.74, material: 'wood' },
    { x1: maxX, z1: northMaxZ, x2: maxX, z2: northMinZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: northMinZ, x2: maxX, z2: northMinZ, restitution: 0.74, material: 'wood' },
    { x1: minX, z1: northMaxZ, x2: -1.45, z2: northMaxZ, restitution: 0.74, material: 'wood' },
    { x1: 1.45, z1: northMaxZ, x2: maxX, z2: northMaxZ, restitution: 0.74, material: 'wood' },

    // Windmill pillars at z = wmZ
    { x1: minX, z1: wmZ + pillarHalfD, x2: -gateHalfW, z2: wmZ + pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: -gateHalfW, z1: wmZ + pillarHalfD, x2: -gateHalfW, z2: wmZ - pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: -gateHalfW, z1: wmZ - pillarHalfD, x2: minX, z2: wmZ - pillarHalfD, restitution: 0.75, material: 'stone' },

    { x1: gateHalfW, z1: wmZ + pillarHalfD, x2: maxX, z2: wmZ + pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: gateHalfW, z1: wmZ + pillarHalfD, x2: gateHalfW, z2: wmZ - pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: gateHalfW, z1: wmZ - pillarHalfD, x2: maxX, z2: wmZ - pillarHalfD, restitution: 0.75, material: 'stone' },
  ];

  const circles = [
    { x: -1.05, z: -1.2, r: 0.34, restitution: 0.9, material: 'wood' },
    { x: 1.05, z: -1.2, r: 0.34, restitution: 0.9, material: 'wood' },
  ];

  const windmill = {
    z: wmZ + 1.22,
    hubX: 0,
    hubY: 1.62,
    bladeLength: 1.54,
    bladeHalfW: 0.16,
    angle: 0.5,
    speed: 1.12,
  };

  return {
    id: 10,
    name: "Putter's Peak",
    par: 4,
    tee,
    cup,
    walls,
    circles,
    movingBoxes: [],
    windmill,
    cameraPreset: { yaw: 0.24, pitch: 0.44, dist: 9.6 },
    surfaceAt(x, z) {
      if (Math.abs(x) <= bridgeHalfW + 0.06 && Math.abs(z - bridgeCenterZ) <= bridgeHalfL) {
        return { height: bridgeHeight(z), normal: bridgeNormal(z), type: 'bridge', friction: 0.6 };
      }
      if (x >= minX - 0.15 && x <= maxX + 0.15 && z >= southMinZ && z <= southMaxZ + 0.15) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      }
      if (x >= minX - 0.15 && x <= maxX + 0.15 && z >= northMinZ - 0.15 && z <= northMaxZ) {
        return { height: northHeight(x, z), normal: northNormal(x, z), type: 'fairway', friction: 0.55 };
      }
      if (Math.abs(z - bridgeCenterZ) < 2.2) {
        return { height: -0.52, normal: { x: 0, y: 1, z: 0 }, type: 'water', friction: 2.0 };
      }
      return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      group.add(buildContouredFairway(minX, maxX, southMinZ, southMaxZ, flat, 8));
      group.add(buildContouredFairway(minX, maxX, northMinZ, northMaxZ, northHeight, 24));

      // Rails
      group.add(buildRail(minX - 0.08, southMaxZ + 0.08, minX - 0.08, southMinZ, flat));
      group.add(buildRail(maxX + 0.08, southMaxZ + 0.08, maxX + 0.08, southMinZ, flat));
      group.add(buildRail(minX - 0.08, southMaxZ + 0.08, maxX + 0.08, southMaxZ + 0.08, flat));
      group.add(buildRail(minX - 0.08, southMinZ, -1.45, southMinZ, flat, 0.24, 0.16, 2));
      group.add(buildRail(1.45, southMinZ, maxX + 0.08, southMinZ, flat, 0.24, 0.16, 2));

      group.add(buildRail(minX - 0.08, northMaxZ, minX - 0.08, northMinZ - 0.08, northHeight));
      group.add(buildRail(maxX + 0.08, northMaxZ, maxX + 0.08, northMinZ - 0.08, northHeight));
      group.add(buildRail(minX - 0.08, northMinZ - 0.08, maxX + 0.08, northMinZ - 0.08, northHeight));
      group.add(buildRail(minX - 0.08, northMaxZ, -1.45, northMaxZ, flat, 0.24, 0.16, 2));
      group.add(buildRail(1.45, northMaxZ, maxX + 0.08, northMaxZ, flat, 0.24, 0.16, 2));

      // Bridge & stream
      group.add(buildBridge(0, bridgeCenterZ, bridgeHalfW, bridgeHalfL, bridgeArchH));
      const stream = buildStream(bridgeCenterZ, 4.4);
      group.add(stream.group);

      // Bumpers
      circles.forEach((c) => group.add(createBumperMesh(c.x, 0, c.z, c.r)));

      // Open-arch summit windmill with fadeable occlusion support!
      const wmBuilt = buildWindmillStructure(maxX, gateHalfW, pillarHalfD, wmZ, windmill);
      group.add(wmBuilt.group);

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, (x, z) =>
        z < 1 ? northHeight(x, z) : 0
      );
      group.add(tcGroup);

      // Snow-dusted pine trees framing the grand finale
      [
        [-4.8, 6.2, 1.2, 0, true], [4.9, 5.8, 1.15, 1, true],
        [-5.2, -2.8, 1.35, 2, true], [5.2, -3.2, 1.3, 0, true],
        [-4.2, -9.8, 1.3, 1, true], [4.3, -9.6, 1.35, 2, true],
      ].forEach(([tx, tz, ts, tp, snowy]) => {
        const t = createPineTree(ts, tp, snowy);
        t.position.set(tx, -0.35, tz);
        group.add(t);
      });

      return {
        group,
        flagGroup,
        fadeMeshes: wmBuilt.fadeMeshes,
        update(dt, elapsed) {
          windmill.angle = (windmill.angle + windmill.speed * dt) % (Math.PI * 2);
          wmBuilt.rotorPivot.rotation.z = windmill.angle;
          flagMesh.rotation.y = Math.sin(elapsed * 4.2) * 0.18;
          stream.update(dt, elapsed);
        },
      };
    },
  };
}
