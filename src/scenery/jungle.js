import * as THREE from 'three';
import { MATS } from '../holes.js';
import { dressHole } from './dress.js';
import { ball, box, colorFaces, cone, courseMat, cyl, groundHeight, mergeColored, mulberry32, paintedMesh, ringSpots, scatter, shadedGround, standAt } from './low-poly.js';

const GRASS = [0x6fb74e, 0x5fa743, 0x7cc458];
const LEAF = [0x2f8a4e, 0x3fa35a, 0x57b866];
const BARK = [0x7d5430, 0x64421f];
const STONE = [0xb8a56e, 0xcfbe86, 0x9c8b5c];
const MOSS = 0x5f9f4a;

// ---------------- Props ----------------
// Tall, with roots like walls, a wide flat crown and hanging vines
function giantTree() {
  const parts = [cyl(0.36, 0.55, 5.4, 0, 2.7, 0, BARK[0], { sides: 7 })];
  for (let i = 0; i < 4; i++) parts.push(cone(0.3, 1.7, Math.cos(i * 1.57) * 0.55, 0.7, Math.sin(i * 1.57) * 0.55, BARK[1], { sides: 4 }));
  const crown = (r, x, y, z, i) => colorFaces(new THREE.IcosahedronGeometry(r, 1).scale(1.25, 0.5, 1.25).translate(x, y, z), (_x, fy) => (fy > y + r * 0.12 ? LEAF[2] : fy > y - r * 0.15 ? LEAF[1] : LEAF[i % 2 ? 0 : 1]));
  parts.push(crown(2.1, 0, 5.7, 0, 0), crown(1.5, 1.6, 5.0, 0.6, 1), crown(1.4, -1.5, 5.2, -0.5, 0), crown(1.3, 0.2, 4.7, -1.5, 1), crown(1.4, 0.1, 6.5, 0.2, 0));
  for (const [x, z, h] of [[1.9, 0.7, 2.2], [-1.8, -0.6, 1.7], [0.4, -1.8, 2], [-0.7, 1.7, 1.5]]) parts.push(cyl(0.035, 0.035, h, x, 4.7 - h / 2, z, MOSS, { sides: 4 }));
  return mergeColored(parts);
}

function bananaPlant() {
  const parts = [cyl(0.13, 0.2, 1.7, 0, 0.85, 0, 0x8fae55, { sides: 7 })];
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.SphereGeometry(0.5, 5, 3).scale(1.7, 0.12, 0.55).rotateZ(0.5 - (i % 2) * 0.35).translate(0.75, 0.2, 0).rotateY(i * 0.9).translate(0, 1.6, 0);
    parts.push(colorFaces(leaf, () => LEAF[1 + (i % 2)]));
  }
  for (let i = 0; i < 5; i++) parts.push(cyl(0.05, 0.05, 0.34, 0.2 + Math.cos(i * 1.25) * 0.1, 1.35, Math.sin(i * 1.25) * 0.1, 0xffd23f, { sides: 5, tilt: 0.3 }));
  return mergeColored(parts);
}

function fern() {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const frond = new THREE.ConeGeometry(0.16, 1.1, 4).scale(1, 1, 0.3).rotateZ(-0.95 - (i % 3) * 0.12).translate(0.45, 0.36, 0).rotateY(i * 0.7);
    parts.push(colorFaces(frond, () => LEAF[i % 3]));
  }
  return mergeColored(parts);
}

function flowerBush() {
  const parts = [ball(0.6, 0, 0.3, 0, LEAF[0], [1.2, 0.7, 1.1])];
  [[0.3, 0.72, 0.3], [-0.42, 0.66, 0.2], [0.05, 0.8, -0.3], [0.6, 0.45, -0.15]].forEach(([x, y, z], i) => {
    const color = [0xff5d8f, 0xffb12e, 0xff7a5c, 0xe86bd0][i];
    for (let k = 0; k < 5; k++) parts.push(ball(0.09, x + Math.cos(k * 1.257) * 0.13, y, z + Math.sin(k * 1.257) * 0.13, color));
    parts.push(ball(0.07, x, y + 0.05, z, 0xffe37a));
  });
  return mergeColored(parts);
}

function mossyRock() {
  return colorFaces(new THREE.DodecahedronGeometry(0.65, 0).scale(1.2, 0.8, 1), (_x, y, _z, up) => (up > 0.4 ? MOSS : y > 0 ? 0xa8a27c : 0x8a845f));
}

function totem() {
  const parts = [];
  [[0xa8784a, 0x2fa08a], [0xc98d4f, 0xe2333f], [0xa8784a, 0xffb12e]].forEach(([wood, paint], i) => {
    const y = 0.55 + i * 1.05;
    parts.push(cyl(0.45, 0.48, 1, 0, y, 0, wood, { sides: 8 }), cyl(0.5, 0.5, 0.1, 0, y + 0.5, 0, paint, { sides: 8 }));
    for (const x of [-0.18, 0.18]) parts.push(ball(0.12, x, y + 0.14, 0.4, 0xfffaf0), ball(0.06, x, y + 0.14, 0.5, 0x1a2433));
    parts.push(i === 1 ? cone(0.13, 0.4, 0, y - 0.08, 0.58, 0xffc93c, { roll: 1.57 }) : box(0.4, 0.14, 0.12, 0, y - 0.22, 0.43, paint));
  });
  parts.push(box(1.9, 0.5, 0.14, 0, 2.75, -0.05, 0x2fa08a), box(1.3, 0.2, 0.16, 0, 2.42, -0.05, 0xffb12e));
  return mergeColored(parts);
}

function temple() {
  const parts = [];
  for (let i = 0; i < 6; i++) parts.push(box(24 - i * 3.6, 2.6, 24 - i * 3.6, 0, 1.3 + i * 2.6, 0, STONE[i % 2]), box(24.4 - i * 3.6, 0.35, 24.4 - i * 3.6, 0, 2.6 + i * 2.6, 0, STONE[2]));
  for (let i = 0; i < 20; i++) parts.push(box(4.2, 0.8, 0.9, 0, 0.4 + i * 0.78, 12.6 - i * 0.62, i % 2 ? 0xe6d8a4 : 0xdccb92));
  parts.push(box(5, 3.2, 5, 0, 17.2, 0, STONE[1]), box(6, 0.7, 6, 0, 19.1, 0, STONE[0]), box(1.5, 2.3, 0.2, 0, 16.8, 2.5, 0x3d3524), box(3.4, 0.8, 3.4, 0, 19.8, 0, STONE[1]));
  const rand = mulberry32(17);
  for (let i = 0; i < 16; i++) {
    const level = Math.floor(rand() * 6);
    parts.push(ball(0.9 + rand() * 0.8, (rand() - 0.5) * (22 - level * 3.6), 2.7 + level * 2.6, 11.9 - level * 1.8, LEAF[i % 3], [1.2, 0.6, 0.7]));
  }
  return mergeColored(parts);
}

function cliff() {
  const parts = [];
  for (const [x, h, r] of [[-5, 13, 4], [0, 15, 4.4], [5.5, 12, 4.2], [10, 8, 3.6], [-10, 9, 3.8]]) {
    parts.push(colorFaces(new THREE.CylinderGeometry(r * 0.8, r * 1.1, h, 7).translate(x, h / 2 - 1, -1), (_x, _y, _z, up) => (up > 0.5 ? LEAF[2] : _x % 1 > 0.4 ? 0x8f8a6a : 0xa39d7a)));
  }
  parts.push(ball(4, 0, -0.6, 5.5, 0x4fc0d8, [1.5, 0.16, 0.9]));
  return mergeColored(parts);
}

function hills() {
  const rand = mulberry32(733);
  const parts = [];
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    if (Math.abs(angle - Math.PI * 1.5) < 0.3) continue;
    const dist = 58 + rand() * 22;
    const r = 10 + rand() * 9;
    parts.push(ball(r, Math.cos(angle) * dist, 0, Math.sin(angle) * dist, LEAF[i % 3], [1.2, 0.7 + rand() * 0.5, 1.2]));
  }
  return mergeColored(parts);
}

// ---------------- The Jungle ----------------
const FALLS = [-21, -40];
const nearLandmark = (x, z) => Math.hypot(x, z + 44) < 15 || Math.hypot(x - FALLS[0], z - FALLS[1] - 3) < 11;

export function createJungle() {
  const group = new THREE.Group();
  const ring = (options) => ringSpots({ avoid: nearLandmark, ...options });
  group.add(
    paintedMesh(shadedGround(GRASS, 31)), paintedMesh(hills()),
    scatter(giantTree(), ring({ seed: 4207, count: 46, from: 17, to: 46, sink: 0.2, scale: [0.9, 1.9] })),
    scatter(bananaPlant(), ring({ seed: 77, count: 26, from: 11.5, to: 24, sink: 0.05, scale: [0.9, 1.6] })),
    scatter(fern(), ring({ seed: 812, count: 46, from: 9, to: 26, sink: 0.02, scale: [0.8, 1.7] })),
    scatter(flowerBush(), ring({ seed: 53, count: 20, from: 10, to: 22, sink: 0.05, scale: [0.8, 1.4] })),
    scatter(mossyRock(), ring({ seed: 9, count: 20, from: 12, to: 32, sink: -0.1, scale: [0.6, 1.8] })),
    standAt(temple(), 0, -48, 0, 1.05), standAt(totem(), -6.6, -11.8, 0.35), standAt(totem(), 6.8, -12, -0.35), standAt(cliff(), ...FALLS, 0.35)
  );
  return group;
}

export const JUNGLE_LIFE = {
  height: groundHeight,
  animals: [
    { name: 'elephant', from: [-9, -17.5], to: [9, -18.5], speed: 0.8 },
    { name: 'elephant', size: 0.6, from: [-11.5, -17], to: [6.5, -17.4], speed: 0.8 },
    { name: 'monkey', from: [5.4, -9.6], to: [-5.4, -10.2], speed: 1.3 },
    { name: 'monkey', size: 0.85, from: [-7, 6.5], to: [-6.6, -1], speed: 1.2, start: 4 },
    { name: 'monkey', size: 0.9, from: [7.4, -6.5], to: [7, 1.5], speed: 1.1, start: 9 },
    { name: 'tiger', from: [-5.2, -12], to: [5.4, -11.2], speed: 0.9, start: 7 },
    { name: 'tiger', from: [12.5, 6], to: [13, -6], speed: 0.8, start: 3 },
    { name: 'parrot', size: 1.4, fly: { x: 0, z: -12, rx: 9, rz: 5, y: 5 }, speed: 3.4 },
    { name: 'parrot', size: 1.3, fly: { x: 2, z: -15, rx: 12, rz: 7, y: 6.5 }, speed: 3.8, start: 2.2 },
    { name: 'parrot', size: 1.3, fly: { x: -3, z: -9, rx: 11, rz: 9, y: 7.5 }, speed: 3.2, start: 4.1 },
  ],
};

// The waterfall: blocks of water sliding down, over and over
export function createWaterfall() {
  const object = new THREE.Group();
  object.position.set(FALLS[0], groundHeight(...FALLS), FALLS[1]);
  object.rotation.y = 0.35;
  const water = new THREE.MeshBasicMaterial({ color: 0x8fe0f2 });
  const foam = new THREE.MeshBasicMaterial({ color: 0xffffff });
  object.add(new THREE.Mesh(new THREE.BoxGeometry(4, 14.4, 0.6).translate(0, 7, 3.6), water));
  const streaks = Array.from({ length: 12 }, (_, i) => {
    const streak = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.7, 0.1), foam);
    streak.position.set(-1.65 + (i % 6) * 0.66, 0, 3.95);
    object.add(streak);
    return streak;
  });
  const place = (t) => streaks.forEach((s, i) => (s.position.y = 13.2 - ((t * 6 + i * 4.7) % 12.8)));
  let elapsed = 0;
  place(0);
  return {
    object,
    update(dt) {
      elapsed += dt;
      place(elapsed);
    },
  };
}

// ---------------- The Course ----------------
const JUNGLE_COURSE = {
  mats: new Map([
    [MATS.timber, courseMat(0xc49a5c)], [MATS.timberDark, courseMat(0x85592f)],
    [MATS.sideSoil, courseMat(0x7a5533)], [MATS.stone, courseMat(0xb5ad84)],
  ]),
  turf: [0x9bd455, 0x88c247],
  teeMat: 0xe0a92b,
  tree: bananaPlant(),
  rock: mossyRock(),
  water: 0x2fb5a6,
  glow: 0x0a5f56,
  foam: 0xeafff6,
  banks: [GRASS[0], GRASS[1], 0x7a5533, 0x4f351d],
  ice: 0xc8e87a,
};

export function dressForJungle(hole) {
  dressHole(hole, JUNGLE_COURSE);
}
