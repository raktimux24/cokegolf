import * as THREE from 'three';
import { MATS } from '../holes.js';
import { dressHole } from './dress.js';
import { flakeTexture } from './winter.js';
import { ball, box, colorFaces, cone, courseMat, cyl, glowMesh, groundHeight, mergeColored, mulberry32, paintedMesh, ringSpots, scatter, shadedGround, standAt } from './low-poly.js';

const GRASS = [0x6a6a9c, 0x5f6092, 0x7574a6];
const BARK = 0x4a3a5e;
const STONE = [0xaeb9d6, 0x8a96ba];
const LAMP = 0xffd35c;

// ---------------- Props ----------------
function bareTree() {
  const parts = [cyl(0.2, 0.4, 2.4, 0, 1.2, 0, BARK, { sides: 6, tilt: 0.08 })];
  const limb = (x, y, z, length, tilt, roll = 0, r = 0.1) => parts.push(cyl(r * 0.45, r, length, x, y, z, BARK, { sides: 5, tilt, roll }));
  limb(0.75, 2.7, 0, 1.7, 0.9, 0, 0.15);
  limb(-0.45, 2.95, 0, 1.6, -0.65, 0.2, 0.15);
  limb(0.15, 3, 0.45, 1.5, 0.1, 0.7, 0.13);
  limb(0.1, 3, -0.45, 1.5, 0.2, -0.6, 0.13);
  limb(1.55, 3.6, 0.1, 1, 0.25, 0.2);
  limb(1.75, 3.1, -0.2, 0.9, 1.3, -0.2, 0.08);
  limb(-1.15, 3.7, 0.2, 0.95, -1.1, 0.1, 0.08);
  limb(-0.85, 4, 0.1, 1, -0.1, 0.1, 0.08);
  limb(0.2, 3.9, 0.95, 0.9, -0.3, 0.3, 0.08);
  return mergeColored(parts);
}

function pumpkin() {
  const parts = [];
  for (let i = 0; i < 8; i++) {
    parts.push(ball(0.42, Math.cos(i * 0.785) * 0.3, 0.42, Math.sin(i * 0.785) * 0.3, i % 2 ? 0xf2812a : 0xe06d1c, [0.75, 1, 0.75]));
  }
  parts.push(cyl(0.05, 0.09, 0.3, 0.03, 0.92, 0, 0x4a7a3a, { sides: 5, tilt: 0.3 }));
  return mergeColored(parts);
}

// Eyes and a grin in the front of the pumpkin above, which is +z
function pumpkinFace() {
  const y = 0.42;
  return mergeColored([
    cone(0.12, 0.2, -0.2, y + 0.16, 0.6, LAMP, { sides: 3, roll: -0.15 }), cone(0.12, 0.2, 0.2, y + 0.16, 0.6, LAMP, { sides: 3, roll: -0.15 }),
    box(0.44, 0.1, 0.08, 0, y - 0.12, 0.65, LAMP), box(0.1, 0.1, 0.08, -0.24, y - 0.06, 0.6, LAMP), box(0.1, 0.1, 0.08, 0.24, y - 0.06, 0.6, LAMP),
  ]);
}

function tombstone() {
  return mergeColored([
    box(0.9, 0.9, 0.24, 0, 0.45, 0, STONE[0]), cyl(0.45, 0.45, 0.24, 0, 0.9, 0, STONE[0], { sides: 14, roll: Math.PI / 2 }), box(1.2, 0.16, 0.5, 0, 0.08, 0, STONE[1]),
    box(0.1, 0.5, 0.05, 0, 0.85, 0.13, 0x5a668f), box(0.34, 0.1, 0.05, 0, 0.95, 0.13, 0x5a668f), ball(0.2, 0.5, 0.1, 0.2, 0x6f8f5a, [1.2, 0.6, 1]),
  ]);
}

function lampPost() {
  return mergeColored([
    cyl(0.07, 0.12, 2.8, 0, 1.4, 0, 0x33264f), box(0.9, 0.08, 0.08, 0.4, 2.75, 0, 0x33264f), box(0.44, 0.08, 0.44, 0.78, 2.56, 0, 0x33264f), box(0.4, 0.07, 0.4, 0.78, 2.02, 0, 0x33264f), cone(0.3, 0.26, 0.78, 2.7, 0, 0x33264f, { sides: 4 }),
  ]);
}

function mushrooms() {
  const parts = [];
  for (const [x, z, h] of [[0, 0, 0.5], [0.34, 0.16, 0.32], [-0.24, 0.26, 0.26]]) {
    parts.push(cyl(0.07, 0.09, h, x, h / 2, z, 0xf4efff), ball(h * 0.52, x, h, z, 0x9f6fe8, [1, 0.6, 1]));
  }
  return mergeColored(parts);
}

function fence() {
  const parts = [];
  for (let i = 0; i < 7; i++) parts.push(cyl(0.05, 0.05, 1.3, i * 0.42 - 1.26, 0.65, 0, 0x2e2450, { sides: 4 }), cone(0.09, 0.2, i * 0.42 - 1.26, 1.4, 0, 0x2e2450, { sides: 4 }));
  parts.push(box(2.9, 0.07, 0.06, 0, 0.35, 0, 0x2e2450), box(2.9, 0.07, 0.06, 0, 1.05, 0, 0x2e2450));
  return mergeColored(parts);
}

const WINDOWS = [[-5, 3.4], [-2.2, 3.4], [2.2, 3.4], [5, 3.4], [-5, 7], [5, 7], [0, 7], [0, 12.6], [-5.6, 10.6], [5.6, 11.6]];

function manor() {
  const [wall, wallDark, roof] = [0x6a5490, 0x57447a, 0x33254f];
  const parts = [box(14, 9, 8, 0, 4.5, 0, wall), box(4.6, 13.6, 4.6, -5.6, 6.8, 1.8, wallDark), box(4.6, 14.6, 4.6, 5.6, 7.3, 1.8, wallDark), box(5, 15, 5, 0, 7.5, 1.6, wall)];
  parts.push(cone(3.9, 5.4, -5.6, 16.2, 1.8, roof, { sides: 4, tilt: 0.06 }), cone(3.9, 6.6, 5.6, 17.7, 1.8, roof, { sides: 4, tilt: -0.05 }), cone(4.3, 7, 0, 18.4, 1.6, roof, { sides: 4 }));
  parts.push(box(14.8, 0.6, 8.8, 0, 9.2, 0, roof), box(2.2, 3.2, 0.3, 0, 1.6, 4.2, 0x33254f), box(1.2, 4, 1.2, -2.6, 11, -2, wallDark));
  return mergeColored(parts);
}

function manorLights() {
  return mergeColored(WINDOWS.map(([x, y]) => box(1.15, 1.7, 0.2, x, y, Math.abs(x) > 5.2 ? 4.15 : Math.abs(x) < 1 ? 4.15 : Math.abs(x) > 4 ? 4.15 : 4.05, LAMP)));
}

function darkHills() {
  const rand = mulberry32(733);
  const parts = [];
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    if (Math.abs(angle - Math.PI * 1.5) < 0.3) continue;
    const dist = 58 + rand() * 22;
    const r = 10 + rand() * 9;
    parts.push(cone(r * 1.3, r * (0.9 + rand() * 0.7), Math.cos(angle) * dist, 3, Math.sin(angle) * dist, [0x4b3d74, 0x574786, 0x413466][i % 3], { sides: 7 }));
  }
  return mergeColored(parts);
}

// ---------------- The Hollow ----------------
const nearManor = (x, z) => Math.hypot(x, z + 42) < 12;
const POSTS = [[-6.2, -11.6, 0], [6.2, -11.6, Math.PI], [-7.4, 0.4, 0], [7.8, 0.6, Math.PI]];

export function createHollow() {
  const group = new THREE.Group();
  const ring = (options) => ringSpots({ avoid: nearManor, ...options });
  // The faces look at the course
  const patch = ring({ seed: 77, count: 30, from: 9.5, to: 24, sink: 0.04, scale: [0.7, 1.9] }).map((s) => ({ ...s, turn: Math.atan2(-s.x, 6 - s.z) }));
  const glow = (geometry, x, z, turn) => {
    const mesh = glowMesh(geometry);
    mesh.position.set(x, groundHeight(x, z), z);
    mesh.rotation.y = turn;
    return mesh;
  };
  group.add(
    paintedMesh(shadedGround(GRASS, 13)), paintedMesh(darkHills()),
    scatter(bareTree(), ring({ seed: 4207, count: 38, from: 15, to: 44, sink: 0.15, scale: [0.9, 1.8] })),
    scatter(pumpkin(), patch), scatter(pumpkinFace(), patch, { glow: true, castShadow: false }),
    scatter(tombstone(), ring({ seed: 812, count: 26, from: 11, to: 28, sink: 0.05, scale: [0.8, 1.4] }).map((s) => ({ ...s, turn: Math.atan2(-s.x, 6 - s.z) + (s.turn - 3) * 0.12 }))),
    scatter(mushrooms(), ring({ seed: 21, count: 26, from: 8.5, to: 22, sink: 0.02, scale: [0.8, 1.6] })),
    scatter(fence(), [-3, -2, -1, 0, 1, 2, 3].map((i) => ({ x: i * 3, y: groundHeight(i * 3, -20) - 0.05, z: -20, scale: 1 }))),
    standAt(manor(), 0, -46, 0, 1.05), glow(manorLights().scale(1.05, 1.05, 1.05), 0, -46, 0)
  );
  for (const [x, z, turn] of POSTS) group.add(standAt(lampPost(), x, z, turn), glow(mergeColored([box(0.32, 0.46, 0.32, 0.78, 2.29, 0, LAMP)]), x, z, turn));
  return group;
}

export const SPOOKY_LIFE = {
  height: groundHeight,
  animals: [
    { name: 'ghost', size: 1.15, from: [-5.4, -10], to: [5, -9.6], speed: 0.9 },
    { name: 'ghost', size: 0.9, from: [7, -7], to: [7.2, 2], speed: 0.7, start: 4 },
    { name: 'ghost', from: [-8, 5], to: [-7, -6.5], speed: 0.8, start: 9 },
    { name: 'ghost', size: 1.5, from: [9, -18], to: [-9, -18.5], speed: 1, start: 2 },
    { name: 'cat', from: [4.6, -11.4], to: [-4.8, -11.8], speed: 1.1, start: 3 },
    { name: 'cat', from: [-10.5, 6], to: [-9.6, -4], speed: 1, start: 8 },
    { name: 'bat', size: 1.5, fly: { x: 0, z: -12, rx: 9, rz: 5, y: 5 }, speed: 3.6 },
    { name: 'bat', size: 1.3, fly: { x: 2, z: -14, rx: 11, rz: 7, y: 6.2 }, speed: 4, start: 1.6 },
    { name: 'bat', size: 1.4, fly: { x: -2, z: -16, rx: 13, rz: 8, y: 7.4 }, speed: 3.4, start: 3.2 },
    { name: 'bat', size: 1.2, fly: { x: 0, z: -8, rx: 12, rz: 10, y: 8 }, speed: 3.8, start: 5 },
  ],
};

// Glowing dots that wander low between the trees
export function createFireflies() {
  const rand = mulberry32(5);
  const flies = Array.from({ length: 46 }, () => {
    const angle = rand() * Math.PI * 2;
    const dist = 7.5 + rand() * 13;
    return { x: Math.cos(angle) * dist, y: 0.4 + rand() * 2.4, z: Math.sin(angle) * dist, own: rand() * 9 };
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(flies.length * 3), 3));
  const object = new THREE.Points(geo, new THREE.PointsMaterial({ map: flakeTexture(), color: 0xd8ff8a, size: 0.17, transparent: true, depthWrite: false, fog: false }));
  object.frustumCulled = false;
  let elapsed = 0;
  const update = (dt) => {
    elapsed += dt;
    const { position } = geo.attributes;
    flies.forEach(({ x, y, z, own }, i) =>
      position.setXYZ(i, x + Math.sin(elapsed * 0.5 + own) * 1.1, y + Math.sin(elapsed * 0.9 + own * 2) * 0.4, z + Math.cos(elapsed * 0.4 + own) * 1.1)
    );
    position.needsUpdate = true;
  };
  update(0);
  return { object, update };
}

// ---------------- The Course ----------------
const SPOOKY_COURSE = {
  mats: new Map([
    [MATS.timber, courseMat(0xa88cc4)], [MATS.timberDark, courseMat(0x6d5490)],
    [MATS.sideSoil, courseMat(0x5e4668)], [MATS.stone, courseMat(0xa3abc9)],
  ]),
  turf: [0x8fc07a, 0x7cad6b],
  teeMat: 0xf2812a,
  tree: bareTree(),
  rock: tombstone(),
  water: 0x6b4fd0,
  glow: 0x3a1f8a,
  foam: 0xd9c4ff,
  banks: [GRASS[0], GRASS[1], 0x5e4668, 0x3d2c48],
  ice: 0xc4b0ff,
};

export function dressForSpooky(hole) {
  dressHole(hole, SPOOKY_COURSE);
}
