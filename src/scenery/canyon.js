import * as THREE from 'three';
import { MATS } from '../holes.js';
import { dressHole } from './dress.js';
import { colorFaces, groundHeight, mergeColored, mulberry32, paintedMesh, ringSpots, scatter } from './low-poly.js';

// Sunlit sand is the brightest thing here, so it goes a little above 1 to stay warm and not muddy
const lit = (hex, strength) => new THREE.Color(hex).multiplyScalar(strength);
const SAND = lit(0xf2b777, 1.3);
const SAND_WARM = lit(0xeaa663, 1.25);
const SAND_SHADE = lit(0xdc9555, 1.2);
// Rock layers from the foot of a mesa to its top
const STRATA = [0xa8452b, 0xc65f38, 0xe08a55, 0xb94e30, 0xd4713f, 0xf0b07a, 0xc65f38, 0xdb7d4a].map((c) => lit(c, 1.25));
const SCREE = lit(0xd9834c, 1.2);
const CACTUS = [0x3f8f5a, 0x357c4e];
const BLOOM = 0xff5d8f;
const WOOD = 0x9a6a44;
const WOOD_DARK = 0x74492c;

const box = (w, h, d, x, y, z, color) =>
  colorFaces(new THREE.BoxGeometry(w, h, d).translate(x, y, z), () => color);

// ---------------- Props ----------------
function saguaro() {
  const limb = (r, h, x, y, z) =>
    colorFaces(new THREE.CylinderGeometry(r * 0.9, r, h, 7).translate(x, y + h / 2, z), (fx) => CACTUS[fx > x ? 1 : 0]);
  const cap = (r, x, y, z) =>
    colorFaces(new THREE.ConeGeometry(r * 0.9, r * 0.8, 7).translate(x, y + r * 0.4, z), () => CACTUS[0]);
  const elbow = (r, from, to, y) =>
    colorFaces(
      new THREE.CylinderGeometry(r, r, Math.abs(to - from), 6).rotateZ(Math.PI / 2).translate((from + to) / 2, y, 0),
      (_x, fy) => CACTUS[fy > y ? 0 : 1]
    );
  return mergeColored([
    limb(0.34, 3.3, 0, 0, 0),
    cap(0.34, 0, 3.3, 0),
    elbow(0.2, 0.2, 0.95, 1.35),
    limb(0.21, 1.25, 0.9, 1.2, 0),
    cap(0.21, 0.9, 2.45, 0),
    elbow(0.19, -0.85, -0.2, 1.85),
    limb(0.2, 0.95, -0.8, 1.7, 0),
    cap(0.2, -0.8, 2.65, 0),
    colorFaces(new THREE.IcosahedronGeometry(0.13, 0).translate(0, 3.62, 0), () => BLOOM),
    colorFaces(new THREE.IcosahedronGeometry(0.1, 0).translate(0.9, 2.66, 0), () => BLOOM),
  ]);
}

function pricklyPear() {
  const pad = (x, y, r, lean) =>
    colorFaces(
      new THREE.SphereGeometry(r, 7, 5).scale(0.85, 1.1, 0.35).rotateZ(lean).translate(x, y, 0),
      (_x, _y, z) => CACTUS[z > 0 ? 0 : 1]
    );
  const bloom = (x, y) => colorFaces(new THREE.IcosahedronGeometry(0.09, 0).translate(x, y, 0), () => BLOOM);
  return mergeColored([
    pad(0, 0.35, 0.4, 0),
    pad(0.38, 0.85, 0.32, -0.5),
    pad(-0.34, 0.88, 0.3, 0.45),
    pad(0.08, 1.12, 0.28, 0.05),
    bloom(0.55, 1.16),
    bloom(-0.5, 1.17),
    bloom(0.1, 1.46),
  ]);
}

function sandstone() {
  const geo = new THREE.DodecahedronGeometry(0.65, 0).scale(1.2, 0.72, 1);
  return colorFaces(geo, (_x, y, _z, up) => (up > 0.4 ? STRATA[5] : y > -0.1 ? STRATA[2] : STRATA[1]));
}

// A flat-topped tower of rock, one color per layer
function mesa(radius, height, seed, sides = 9) {
  const rand = mulberry32(seed);
  const ledges = [1.5, 1.12, 1.0, 1.03, 0.92, 0.95, 0.84, 0.86, 0.78];
  const spin = rand() * 3;
  const out = Array.from({ length: sides }, () => 0.82 + rand() * 0.36);
  const at = (layer, side) => {
    const s = side % sides;
    const angle = spin + (s / sides) * Math.PI * 2;
    const r = radius * ledges[layer] * out[s];
    const foot = layer === 0 ? 0 : 0.16 + ((layer - 1) / (ledges.length - 2)) * 0.84;
    return [Math.cos(angle) * r, foot * height, Math.sin(angle) * r];
  };
  const positions = [];
  const colors = [];
  const add = (points, color) => {
    for (const p of points) {
      positions.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (let layer = 0; layer < ledges.length - 1; layer++) {
    const color = layer === 0 ? SCREE : STRATA[layer % STRATA.length];
    for (let s = 0; s < sides; s++) {
      const [a, b, c, d] = [at(layer, s), at(layer, s + 1), at(layer + 1, s), at(layer + 1, s + 1)];
      add([a, c, b, b, c, d], color);
    }
  }
  const top = ledges.length - 1;
  for (let s = 0; s < sides; s++) add([at(top, s), [0, height, 0], at(top, s + 1)], SAND_WARM);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

// A natural stone arch, wide enough to see the sky through
function stoneArch() {
  const rand = mulberry32(58);
  const steps = 11;
  const ring = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    const thick = 0.95 + Math.abs(Math.cos(a)) * 0.85 + (rand() - 0.5) * 0.3;
    ring.push({ x: Math.cos(a) * 4.6, y: Math.sin(a) * 5.4 - 0.4, thick, turn: a });
  }
  return mergeColored(
    ring.map(({ x, y, thick, turn }, i) =>
      colorFaces(
        new THREE.DodecahedronGeometry(1, 0).scale(thick, 1.05, thick * 0.95).rotateZ(turn - Math.PI / 2).translate(x, y, 0),
        (_x, _y, _z, up) => (up > 0.5 ? STRATA[5] : STRATA[1 + (i % 4)])
      )
    )
  );
}

// A wooden water tower, the canyon's answer to the winter cabin
function waterTower() {
  const parts = [];
  const leg = (x, z) => new THREE.BoxGeometry(0.22, 3.6, 0.22).rotateZ(x * 0.06).rotateX(-z * 0.06).translate(x * 1.15, 1.8, z * 1.15);
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(colorFaces(leg(x, z), () => WOOD_DARK));
  for (const z of [-1.12, 1.12]) {
    for (const lean of [0.85, -0.85]) {
      parts.push(colorFaces(new THREE.BoxGeometry(2.9, 0.12, 0.1).rotateZ(lean).translate(0, 1.75, z), () => WOOD_DARK));
    }
  }
  parts.push(box(3, 0.18, 3, 0, 3.6, 0, WOOD_DARK));
  const planks = mulberry32(5);
  parts.push(
    colorFaces(new THREE.CylinderGeometry(1.32, 1.4, 2.1, 12).translate(0, 4.74, 0), () => (planks() > 0.5 ? WOOD : 0xb07c52))
  );
  for (const y of [4.1, 5.3]) {
    parts.push(colorFaces(new THREE.CylinderGeometry(1.43, 1.43, 0.1, 12, 1, true).translate(0, y, 0), () => 0x5b4a42));
  }
  parts.push(colorFaces(new THREE.ConeGeometry(1.65, 0.95, 12).translate(0, 6.26, 0), () => 0xc2482a));
  return mergeColored(parts);
}

// An old mine cart full of golf balls
function mineCart() {
  const parts = [];
  const side = (z, lean) => new THREE.BoxGeometry(1.9, 0.85, 0.1).rotateX(lean).translate(0, 0.95, z);
  parts.push(colorFaces(side(0.56, 0.2), () => 0x6d5a55), colorFaces(side(-0.56, -0.2), () => 0x5b4a46));
  parts.push(box(0.1, 0.85, 1.15, 0.92, 0.95, 0, 0x5b4a46), box(0.1, 0.85, 1.15, -0.92, 0.95, 0, 0x6d5a55));
  parts.push(box(1.8, 0.12, 1, 0, 0.55, 0, 0x4b3c39));
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.5, 0.5]) {
      parts.push(colorFaces(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 9).rotateX(Math.PI / 2).translate(x, 0.32, z), () => 0x3a3131));
    }
  }
  const rand = mulberry32(9);
  for (let i = 0; i < 9; i++) {
    const ball = new THREE.IcosahedronGeometry(0.25, 1).translate((i % 5) * 0.36 - 0.72, 1.3 + (i > 4 ? 0.26 : rand() * 0.1), i > 4 ? 0 : (rand() - 0.5) * 0.5);
    parts.push(colorFaces(ball, () => 0xfffaf0));
  }
  for (const z of [-0.5, 0.5]) parts.push(box(5, 0.07, 0.09, 0.3, 0.05, z, 0x6d5a55));
  for (let x = -2; x <= 2.6; x += 0.75) parts.push(box(0.2, 0.06, 1.5, x, 0, 0, WOOD_DARK));
  return mergeColored(parts);
}

// ---------------- The Canyon ----------------
function sandFloor() {
  const rand = mulberry32(99);
  const geo = new THREE.PlaneGeometry(240, 240, 38, 38).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i)));
  return colorFaces(geo, () => (rand() > 0.5 ? SAND : rand() > 0.4 ? SAND_SHADE : SAND_WARM));
}

function mesas() {
  const rand = mulberry32(733);
  const all = [
    { x: -17, z: -50, r: 7.5, h: 17 },
    { x: 1.5, z: -58, r: 11, h: 24 },
    { x: 13.5, z: -45, r: 2.6, h: 15.5, sides: 7 },
    { x: 20, z: -49, r: 6.5, h: 13 },
  ];
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    if (Math.abs(angle - Math.PI * 1.5) < 0.42) continue; // The four above fill the view behind the flag
    const dist = 52 + rand() * 22;
    const spire = rand() > 0.78;
    all.push({
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      r: spire ? 2.4 + rand() : 7 + rand() * 7,
      h: 12 + rand() * 13,
      sides: spire ? 7 : 9,
    });
  }
  return mergeColored(all.map(({ x, z, r, h, sides }, i) => mesa(r, h, 200 + i * 41, sides).translate(x, -1.5, z)));
}

const TOWER = [-10.5, -18.5];
const ARCH = [15.5, -24];
const nearLandmark = (x, z) =>
  Math.hypot(x - TOWER[0], z - TOWER[1]) < 4.5 || Math.hypot(x - ARCH[0], z - ARCH[1]) < 7;

export function createCanyon() {
  const group = new THREE.Group();
  group.add(paintedMesh(sandFloor()), paintedMesh(mesas()));
  group.add(
    scatter(saguaro(), ringSpots({ seed: 4207, count: 40, from: 16.5, to: 44, sink: 0.15, scale: [0.8, 1.7], avoid: nearLandmark })),
    scatter(pricklyPear(), ringSpots({ seed: 77, count: 30, from: 11.5, to: 30, sink: 0.05, scale: [0.7, 1.5], avoid: nearLandmark })),
    scatter(sandstone(), ringSpots({ seed: 812, count: 30, from: 12, to: 34, sink: -0.12, scale: [0.6, 2.1], avoid: nearLandmark }))
  );

  const stand = (geometry, x, z, turn, scale = 1) => {
    const mesh = paintedMesh(geometry, { castShadow: true });
    mesh.position.set(x, groundHeight(x, z), z);
    mesh.rotation.y = turn;
    mesh.scale.setScalar(scale);
    group.add(mesh);
  };
  stand(waterTower(), ...TOWER, 0.35);
  stand(stoneArch(), ...ARCH, -0.45, 1.15);
  stand(mineCart(), -7.6, 11.4, 0.9);
  stand(mineCart(), 8, -13.6, -0.3);
  return group;
}

// ---------------- The Course ----------------
const material = (color, roughness) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness });

const CANYON_COURSE = {
  mats: new Map([
    [MATS.timber, material(0xe0b183, 0.8)],
    [MATS.timberDark, material(0xb98254, 0.84)],
    [MATS.sideSoil, material(0xb4512f, 0.92)],
    [MATS.stone, material(0xcf7f50, 0.9)],
  ]),
  turf: [0xa9cf5b, 0x93bb49],
  teeMat: 0x6f9a37,
  tree: saguaro(),
  rock: sandstone(),
  water: 0x22c0b4,
  glow: 0x0a5f5c,
  foam: 0xeafff6,
  banks: [SAND, SAND_SHADE, lit(0xb9803f, 1.1), 0x8a5a2e],
  ice: 0xffe2b0, // Slick patches turn into polished stone
};

export function dressForCanyon(hole) {
  dressHole(hole, CANYON_COURSE);
}

// ---------------- Tumbleweeds ----------------
function tumbleweed() {
  const rand = mulberry32(31);
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const hoop = new THREE.TorusGeometry(0.5 - rand() * 0.12, 0.035, 3, 9).rotateX(rand() * 3).rotateY(rand() * 3);
    parts.push(colorFaces(hoop, () => (i % 2 ? 0xa9793f : 0x8a5f30)));
  }
  return mergeColored(parts);
}

// A few tumbleweeds bounce across the sand, always behind or beside the course and never over it
export function createTumbleweeds() {
  const object = new THREE.Group();
  const geometry = tumbleweed();
  const weeds = [
    { z: -15.5, speed: 2.6, size: 1, start: 4 },
    { z: -21, speed: 3.4, size: 1.25, start: 26 },
    { z: 15.5, speed: 2.9, size: 0.9, start: 15 },
  ].map((path) => {
    const mesh = paintedMesh(geometry, { castShadow: true });
    mesh.scale.setScalar(path.size);
    object.add(mesh);
    return { ...path, mesh };
  });
  let elapsed = 0;
  return {
    object,
    update(dt) {
      elapsed += dt;
      for (const { mesh, z, speed, size, start } of weeds) {
        const x = ((start + elapsed * speed) % 56) - 28;
        const hop = Math.abs(Math.sin(x * 0.9)) * 0.55 * size;
        mesh.position.set(x, groundHeight(x, z) + 0.5 * size + hop, z + Math.sin(x * 0.2) * 0.8);
        mesh.rotation.set(0, 0.3, -x / (0.5 * size));
      }
    },
  };
}
