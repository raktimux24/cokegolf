import * as THREE from 'three';
import { MATS } from '../holes.js';
import { dressHole } from './dress.js';
import { ball, box, colorFaces, cone, courseMat, cyl, glowMesh, groundHeight, mergeColored, mulberry32, paintedMesh, ringSpots, scatter, shadedGround, standAt } from './low-poly.js';

const DUST = [0xb3a8d4, 0xa79bcb, 0xbdb3dc];
const ROCK = [0x9a8fbd, 0x7f74a3];
const WHITE = 0xf6f7fd;

// ---------------- Props ----------------
// A round rim with a dark floor
function crater() {
  const rim = new THREE.TorusGeometry(1.5, 0.42, 5, 14).rotateX(Math.PI / 2).scale(1, 0.75, 1);
  return mergeColored([colorFaces(rim, (_x, y) => (y > 0.12 ? DUST[2] : ROCK[0])), cyl(1.4, 1.4, 0.06, 0, 0.08, 0, ROCK[1], { sides: 14 })]);
}

function crystals() {
  const parts = [];
  [[0, 0, 1.7, 0.3, 0.05], [0.42, 0.12, 1.05, 0.22, 0.4], [-0.4, 0.1, 1.2, 0.22, -0.35], [0.08, -0.36, 0.85, 0.18, 0.1]].forEach(([x, z, h, r, tilt], i) => {
    const color = [0x7fe8ff, 0xff9fe0, 0xa9b8ff, 0xb9ff9f][i];
    parts.push(cyl(r, r * 0.8, h * 0.7, x, h * 0.35, z, color, { sides: 5, tilt }), cone(r, h * 0.35, x + Math.sin(tilt) * h * 0.5, h * 0.86, z, 0xffffff, { sides: 5, tilt }));
  });
  return mergeColored(parts);
}

const boulder = () => colorFaces(new THREE.DodecahedronGeometry(0.65, 0).scale(1.2, 0.85, 1), (_x, _y, _z, up) => (up > 0.4 ? DUST[2] : up > -0.2 ? ROCK[0] : ROCK[1]));

function rocket() {
  const parts = [cyl(1, 1.15, 5, 0, 3.6, 0, WHITE, { sides: 12 }), cone(1, 2.2, 0, 7.2, 0, 0xe2333f, { sides: 12 }), cyl(1.12, 1.12, 0.3, 0, 5.2, 0, 0xe2333f, { sides: 12 }), cyl(0.7, 1, 0.7, 0, 0.8, 0, 0x5a6684, { sides: 10 }), ball(0.45, 0, 4.2, 0.85, 0x3a8fe0, [1, 1, 0.5])];
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.CylinderGeometry(0.1, 1.1, 2.4, 4).scale(1, 1, 0.16).translate(1.35, 1.2, 0).rotateY(i * 1.571 + 0.785);
    parts.push(colorFaces(fin, () => 0xe2333f));
  }
  parts.push(cyl(2.8, 3, 0.4, 0, 0.1, 0, 0x7f8db5, { sides: 14 }), box(0.3, 7, 0.3, -2.3, 3.5, 0, 0x8a96b8), box(1.4, 0.2, 0.3, -1.6, 6, 0, 0x8a96b8), box(1.4, 0.2, 0.3, -1.6, 3.4, 0, 0x8a96b8));
  return mergeColored(parts);
}

function dish() {
  const bowl = () => new THREE.ConeGeometry(2, 1, 12, 1, true).rotateX(Math.PI + 0.8).translate(0, 4, 0);
  const inside = bowl().toNonIndexed();
  const { array } = inside.attributes.position;
  for (let i = 0; i < array.length; i += 9) for (let k = 0; k < 3; k++) [array[i + k], array[i + 6 + k]] = [array[i + 6 + k], array[i + k]]; // Turned to face in
  return mergeColored([
    cone(1, 3.4, 0, 1.7, 0, 0x8a96b8, { sides: 6 }), colorFaces(bowl(), () => 0xc4cee0), colorFaces(inside, () => WHITE),
    cyl(0.06, 0.06, 1.8, 0, 4.4, 0.45, 0x8a96b8, { roll: 0.8 }), ball(0.22, 0, 5, 1.05, 0xff5d8f),
  ]);
}

function dome() {
  const shell = new THREE.SphereGeometry(2.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  return mergeColored([colorFaces(shell, (_x, y) => (y > 1.7 ? 0xd4f6ff : y > 0.8 ? 0xa4e4f7 : 0x86cfe8)), cyl(2.6, 2.7, 0.4, 0, 0.1, 0, WHITE, { sides: 14 }), box(1.2, 1.3, 1.4, 0, 0.6, 2.2, WHITE), box(0.7, 0.9, 0.1, 0, 0.5, 2.92, 0xf2812a)]);
}

function farRidge() {
  const rand = mulberry32(733);
  const parts = [];
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dist = 60 + rand() * 20;
    const r = 8 + rand() * 9;
    parts.push(cyl(r * 0.35, r * 1.3, r * (0.7 + rand() * 0.6), Math.cos(angle) * dist, 2.5, Math.sin(angle) * dist, [0x6f63a3, 0x7d71b3, 0x62568f][i % 3], { sides: 7 }));
  }
  return mergeColored(parts);
}

// Planets and stars, far behind everything
function heavens() {
  const group = new THREE.Group();
  const giant = colorFaces(new THREE.IcosahedronGeometry(15, 3), (_x, y) => [0xf08a62, 0xffb588, 0xff9a6e, 0xffcfa0, 0xe67a5c][Math.abs(Math.floor(y / 3.2)) % 5]);
  const ring = colorFaces(new THREE.RingGeometry(20, 28, 40, 2).rotateX(-Math.PI / 2), (x, _y, z) => (Math.hypot(x, z) > 24 ? 0xffe3a8 : 0xe8b878));
  const under = colorFaces(new THREE.RingGeometry(20, 28, 40, 2).rotateX(Math.PI / 2), () => 0xe8b878);
  const planet = glowMesh(mergeColored([giant, ring, under]));
  planet.position.set(-26, 48, -138);
  planet.rotation.set(0.34, 0, 0.36);
  const small = glowMesh(colorFaces(new THREE.IcosahedronGeometry(5.5, 2), (x, y) => (Math.sin(x * 1.1 + y * 1.7) > 0.25 ? 0x6fd3a4 : 0x4fa8e8)));
  small.position.set(14, 34, -120);
  const rand = mulberry32(88);
  const at = [];
  for (let i = 0; i < 700; i++) {
    const angle = rand() * Math.PI * 2;
    const up = 0.04 + rand() * 0.9;
    const flat = Math.sqrt(1 - up * up) * 172;
    at.push(Math.cos(angle) * flat, up * 172, Math.sin(angle) * flat);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  group.add(planet, small, new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, fog: false })));
  return group;
}

// ---------------- Space ----------------
const ROCKET = [11, -26];
const nearLandmark = (x, z) => Math.hypot(x - ROCKET[0], z - ROCKET[1]) < 6 || Math.hypot(x + 10, z + 22) < 5;

export function createSpace() {
  const group = new THREE.Group();
  const ring = (options) => ringSpots({ avoid: nearLandmark, ...options });
  group.add(
    heavens(), paintedMesh(shadedGround(DUST, 47)), paintedMesh(farRidge()),
    scatter(crater(), ring({ seed: 4207, count: 34, from: 11, to: 46, sink: 0.04, scale: [0.6, 2.3] }), { castShadow: false }),
    scatter(crystals(), ring({ seed: 77, count: 28, from: 9.5, to: 30, sink: 0.05, scale: [0.7, 1.7] }), { glow: true, castShadow: false }),
    scatter(boulder(), ring({ seed: 812, count: 34, from: 10, to: 36, sink: -0.1, scale: [0.5, 1.9] })),
    standAt(rocket(), ...ROCKET, 0.4), standAt(dish(), -10, -22, 0.5), standAt(dome(), -13, -10, 0.8), standAt(dome(), 14, -11, -0.8, 1.15), standAt(dome(), 13, 9, -2)
  );
  return group;
}

export const SPACE_LIFE = {
  height: groundHeight,
  animals: [
    { name: 'alien', from: [-5.2, -9.8], to: [5, -10.2], speed: 1.1 },
    { name: 'alien', size: 0.85, from: [7.2, -5.5], to: [7, 2.5], speed: 1, start: 4 },
    { name: 'alien', size: 1.1, from: [-7.6, 6], to: [-7, -2], speed: 1, start: 9 },
    { name: 'rover', from: [5.4, -12], to: [-5.6, -11.6], speed: 0.9, start: 2 },
    { name: 'rover', size: 1.2, from: [10, 6], to: [10.6, -5], speed: 1, start: 7 },
    { name: 'astronaut', size: 1.1, from: [-7, -8.4], to: [-10.5, 3], speed: 0.6 },
    { name: 'astronaut', size: 1.2, from: [4, -17.5], to: [-6, -18], speed: 0.6, start: 5 },
    { name: 'ufo', size: 1.1, fly: { x: 0, z: -15, rx: 9, rz: 4, y: 5.5 }, speed: 2 },
    { name: 'ufo', size: 0.8, fly: { x: 2, z: -10, rx: 13, rz: 9, y: 8 }, speed: 2.4, start: 3 },
  ],
};

// ---------------- The Course ----------------
const SPACE_COURSE = {
  mats: new Map([
    [MATS.timber, courseMat(0xe6ebfa)], [MATS.timberDark, courseMat(0x8f9dc9)],
    [MATS.sideSoil, courseMat(0x6d62a0)], [MATS.stone, courseMat(0xb7add6)],
  ]),
  turf: [0x63c9b4, 0x52b8a4],
  teeMat: 0xff7ac0,
  tree: crystals(),
  rock: boulder(),
  water: 0x3a2c8a,
  glow: 0x24107a,
  foam: 0xb9a8ff,
  banks: [DUST[0], DUST[1], 0x6d62a0, 0x453b70],
  ice: 0x9fe4ff,
};

export function dressForSpace(hole) {
  dressHole(hole, SPACE_COURSE);
}
