import * as THREE from 'three';
import { MATS } from '../holes.js';
import { dressHole } from './dress.js';
import { ball, box, colorFaces, cone, courseMat, cyl, mergeColored, mulberry32, paintedMesh, ringSpots, scatter, shadedGround, standAt } from './low-poly.js';

const SAND = [0xffe6b0, 0xf7d794, 0xffdfa3];
const SEA = 0x35bfd3;
const SEA_LEVEL = -0.62;

// An island of flat sand with a wavy shore
export function coastHeight(x, z) {
  const angle = Math.atan2(z, x);
  const shore = 17.5 + Math.sin(angle * 3 + 1) * 1.4 + Math.sin(angle * 7) * 0.6;
  const out = Math.hypot(x, z) - shore;
  return -0.35 - Math.min(3, Math.max(0, out) * 0.14);
}

// ---------------- Props ----------------
function palm() {
  const parts = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < 6; i++) {
    const lean = 0.05 + i * 0.055;
    parts.push(cyl(0.15 - i * 0.008, 0.19 - i * 0.008, 0.72, x, y + 0.33, 0, i % 2 ? 0xa9793f : 0x946632, { sides: 7, tilt: lean }));
    x += Math.sin(lean) * 0.64;
    y += Math.cos(lean) * 0.64;
  }
  for (let i = 0; i < 8; i++) {
    const inner = new THREE.ConeGeometry(0.34, 1.9, 4).scale(1, 1, 0.22).rotateZ(-1.35).translate(0.8, 0.12, 0);
    const outer = new THREE.ConeGeometry(0.24, 1.3, 4).scale(1, 1, 0.25).rotateZ(-2.25).translate(1.75, -0.32, 0);
    const shade = i % 2 ? 0x3f9f62 : 0x54b872;
    for (const leaf of [inner, outer]) parts.push(colorFaces(leaf.rotateY(i * 0.785).translate(x, y, 0), () => shade));
  }
  for (let i = 0; i < 3; i++) parts.push(ball(0.14, x + Math.cos(i * 2.1) * 0.2, y - 0.14, Math.sin(i * 2.1) * 0.2, 0x74492c));
  return mergeColored(parts);
}

function parasol(color) {
  const parts = [cyl(0.05, 0.05, 2.5, 0, 1.25, 0, 0xfffaf0), box(1, 0.06, 2, 1.1, 0.04, 0.2, color), box(1.02, 0.065, 0.3, 1.1, 0.04, 0.2, 0xfffaf0), box(1.02, 0.065, 0.3, 1.1, 0.04, -0.4, 0xfffaf0)];
  const top = new THREE.ConeGeometry(1.5, 0.7, 10, 1, true).translate(0, 2.55, 0);
  parts.push(colorFaces(top, (x, _y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / Math.PI) * 5) % 2 ? color : 0xfffaf0)));
  return mergeColored(parts);
}

function sandcastle() {
  const [light, dark] = [0xf2cf8a, 0xdcae62];
  const parts = [box(1.7, 0.7, 1.7, 0, 0.35, 0, light), box(0.5, 0.45, 0.08, 0, 0.2, 0.86, 0x8a5f34)];
  for (const x of [-0.85, 0.85]) {
    for (const z of [-0.85, 0.85]) {
      parts.push(cyl(0.3, 0.36, 1.15, x, 0.57, z, light), cyl(0.36, 0.32, 0.18, x, 1.2, z, dark));
    }
  }
  parts.push(cyl(0.34, 0.42, 1.7, 0, 0.85, 0, light), cone(0.42, 0.5, 0, 1.95, 0, dark), cyl(0.02, 0.02, 0.6, 0, 2.4, 0, 0x8a5f34), box(0.4, 0.24, 0.03, 0.2, 2.58, 0, 0xf2600c));
  return mergeColored(parts);
}

function reefRock() {
  return mergeColored([
    ball(0.6, 0, 0.2, 0, 0xc9b08c, [1.3, 0.6, 1]),
    ...[[0.2, 0.1, 0.5], [-0.3, 0.2, 0.3], [0, -0.25, 0.42]].map(([x, z, tall], i) => cyl(0.05, 0.11, tall * 2, x, 0.4 + tall, z, [0xff5d8f, 0xffb84d, 0xa87be6][i], { sides: 5, tilt: x })),
    ball(0.16, 0.55, 0.42, 0.25, 0xff7a9a), ball(0.13, -0.6, 0.36, -0.1, 0xffb84d),
  ]);
}

function starfish(color) {
  const arm = (i) => new THREE.ConeGeometry(0.14, 0.5, 4).rotateZ(-Math.PI / 2).scale(1, 0.5, 1).translate(0.22, 0.05, 0).rotateY(i * 1.257);
  return mergeColored([0, 1, 2, 3, 4].map((i) => colorFaces(arm(i), () => color)));
}

function lighthouse() {
  const parts = [ball(3.4, 0, -0.2, 0, 0x9a8f86, [1.3, 0.6, 1.1])];
  for (let i = 0; i < 6; i++) parts.push(cyl(1.32 - i * 0.1, 1.42 - i * 0.1, 1.5, 0, 2.3 + i * 1.5, 0, i % 2 ? 0xe2333f : 0xfffaf0, { sides: 12 }));
  parts.push(cyl(1.15, 1.15, 0.2, 0, 10.7, 0, 0x3b4a66, { sides: 12 }), cyl(0.6, 0.6, 1.2, 0, 11.4, 0, 0xffe37a, { sides: 10 }), cone(0.95, 0.9, 0, 12.45, 0, 0xe2333f, { sides: 10 }));
  return mergeColored(parts);
}

function sailboat(color) {
  const sail = (points) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...points, ...[points.slice(6), points.slice(3, 6), points.slice(0, 3)].flat()], 3));
    return geo;
  };
  return mergeColored([
    colorFaces(new THREE.CylinderGeometry(0.75, 0.4, 0.8, 8).scale(2.4, 1, 1).translate(0, 0.2, 0), (_x, y) => (y > 0.5 ? 0xfffaf0 : 0x8a4a2f)),
    cyl(0.06, 0.07, 4.6, 0, 2.7, 0, 0x5d3a26),
    colorFaces(sail([0.15, 4.9, 0, 0.15, 0.95, 0, 1.9, 0.95, 0]), () => 0xffffff),
    colorFaces(sail([-0.15, 4.4, 0, -1.6, 0.95, 0, -0.15, 0.95, 0]), () => color),
  ]);
}

function farIslands() {
  const rand = mulberry32(61);
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const angle = -Math.PI * 0.5 + (i - 4) * 0.42 + (rand() - 0.5) * 0.15;
    if (i === 4) continue;
    const dist = 58 + rand() * 24;
    const [x, z, r] = [Math.cos(angle) * dist, Math.sin(angle) * dist, 6 + rand() * 6];
    parts.push(ball(r, x, -1.5, z, 0xf7d794, [1.35, 0.25, 1]));
    parts.push(ball(r * 0.8, x, 0, z, 0x5fb878, [1.1, 0.8 + rand() * 0.6, 0.9]), ball(r * 0.55, x + r * 0.6, -0.2, z + 1, 0x4aa268, [1.1, 0.8, 1]));
  }
  return mergeColored(parts);
}

// ---------------- The Coast ----------------
const LIGHTHOUSE = [11, -36];

export function createCoast() {
  const group = new THREE.Group();
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2).translate(0, SEA_LEVEL, 0),
    new THREE.MeshStandardMaterial({ color: SEA, emissive: 0x0b6b83, emissiveIntensity: 0.35, roughness: 0.35 })
  );
  group.add(sea, paintedMesh(shadedGround(SAND, 99, coastHeight)), paintedMesh(farIslands()));
  const beach = (options) => ringSpots({ to: 17, ...options }).map((spot) => ({ ...spot, y: coastHeight(spot.x, spot.z) - 0.08 }));
  group.add(
    scatter(palm(), beach({ seed: 4207, count: 26, from: 12.5, scale: [0.9, 1.7] })),
    scatter(reefRock(), beach({ seed: 812, count: 14, from: 13, to: 21, scale: [0.6, 1.5] })),
    scatter(starfish(0xff7a5c), beach({ seed: 21, count: 14, from: 8.5, scale: [0.8, 1.3] }).map((s) => ({ ...s, y: -0.35 }))),
    ...[[-8.6, -8.8, 0xf2600c], [9.2, -8.4, 0x2f8fe0], [-6.4, -11.6, 0x2ec27e]].map(([x, z, color], i) => standAt(parasol(color), x, z, i * 1.9)),
    standAt(sandcastle(), 6.3, -11.8, -0.3, 1.15), standAt(sandcastle(), -7.4, 11.2, 0.6),
    standAt(lighthouse(), ...LIGHTHOUSE, 0, 1, () => SEA_LEVEL)
  );
  return group;
}

export const COAST_LIFE = {
  height: coastHeight,
  animals: [
    { name: 'crab', from: [-5.2, -9.4], to: [4.6, -10.4], speed: 1.1 },
    { name: 'crab', size: 0.8, from: [7.6, -4.5], to: [7.2, 2.2], speed: 0.9, start: 3 },
    { name: 'crab', size: 0.9, from: [-8, 7.5], to: [-6.6, -0.6], speed: 1, start: 8 },
    { name: 'turtle', size: 1.1, from: [5.8, -12.4], to: [-5.4, -11.6], speed: 0.45, start: 6 },
    { name: 'turtle', from: [-11.5, -9], to: [-10.6, -1], speed: 0.4 },
    { name: 'dolphin', size: 1.5, from: [-16, -23], to: [15, -25], speed: 2.4 },
    { name: 'dolphin', size: 1.3, from: [-14, -24.5], to: [17, -26.5], speed: 2.4, start: 0.4 },
    { name: 'dolphin', size: 1.4, from: [24, -14], to: [25, 10], speed: 2.2, start: 5 },
    { name: 'gull', size: 1.2, fly: { x: 0, z: -14, rx: 11, rz: 6, y: 6 }, speed: 3 },
    { name: 'gull', fly: { x: 3, z: -18, rx: 14, rz: 8, y: 7.5 }, speed: 3.4, start: 2.5 },
    { name: 'gull', fly: { x: -4, z: -10, rx: 12, rz: 9, y: 8.5 }, speed: 2.8, start: 4.4 },
  ],
};

// Sailing boats out on the water, rocking a little
export function createBoats() {
  const object = new THREE.Group();
  const boats = [[-13, -34, 0xf2600c, 0.6], [2, -52, 0xe2333f, 0.8], [30, -22, 0xffc93c, 0.5], [-34, -8, 0x2f8fe0, 0.5]].map(([x, z, color, speed], i) => {
    const mesh = paintedMesh(sailboat(color));
    object.add(mesh);
    return { mesh, x, z, speed, start: i * 2 };
  });
  let elapsed = 0;
  return {
    object,
    update(dt) {
      elapsed += dt;
      for (const { mesh, x, z, speed, start } of boats) {
        const t = elapsed * 0.05 * speed + start;
        mesh.position.set(x + Math.sin(t) * 9, SEA_LEVEL + 0.25 + Math.sin(elapsed * 1.1 + start) * 0.1, z);
        mesh.rotation.set(Math.sin(elapsed * 0.9 + start) * 0.06, Math.cos(t) > 0 ? 0 : Math.PI, Math.sin(elapsed * 0.7 + start) * 0.04);
      }
    },
  };
}

// ---------------- The Course ----------------
const COAST_COURSE = {
  mats: new Map([
    [MATS.timber, courseMat(0xf6ead2)], [MATS.timberDark, courseMat(0x5aa9c4)],
    [MATS.sideSoil, courseMat(0xe3bd7a)], [MATS.stone, courseMat(0xf0d9b0)],
  ]),
  turf: [0x8bd47c, 0x79c46c],
  teeMat: 0x2f8fd0,
  tree: palm(),
  rock: reefRock(),
  water: 0x25b9d0,
  glow: 0x0b6b83,
  foam: 0xffffff,
  banks: [SAND[0], SAND[1], 0xe3bd7a, 0xb98c50],
  ice: 0xbff3ee,
};

export function dressForCoast(hole) {
  dressHole(hole, COAST_COURSE);
}
