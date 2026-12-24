import * as THREE from 'three';
import { MATS } from '../holes.js';
import { colorFaces, groundHeight, mergeColored, mulberry32, paintedMesh, scatter } from './low-poly.js';

// Snow bounces more light than anything else here. Above 1 it stays white under the soft winter sun
const lit = (hex, strength) => new THREE.Color(hex).multiplyScalar(strength);
const SNOW = lit(0xf4f9ff, 1.75);
const SNOW_SHADE = lit(0xdce9f6, 1.5);
const SNOW_DRIFT = lit(0xe8f2fb, 1.6);
const ICE = 0xbfe6f7;
const ICE_DEEP = 0x8fcdea;
const ROCK = 0x7c8ca3;
const BARK = 0x6b4836;
const SPRUCE = [0x1f5f55, 0x276d61, 0x317c6d];

const OPEN_WATER = 3.7; // Banks stay this far from the middle, so water a ball can reach never looks solid

// ---------------- Props ----------------
function snowyPine() {
  const parts = [
    colorFaces(new THREE.CylinderGeometry(0.14, 0.22, 1.0, 6).translate(0, 0.5, 0), () => BARK),
  ];
  const rand = mulberry32(61);
  [
    { r: 1.15, h: 1.75, y: 1.55 },
    { r: 0.9, h: 1.55, y: 2.45 },
    { r: 0.62, h: 1.35, y: 3.25 },
  ].forEach(({ r, h, y }, i) => {
    const cone = new THREE.ConeGeometry(r, h, 6, 4).rotateY(i * 0.55).translate(0, y, 0);
    // Snow lies thicker towards the top of each layer
    parts.push(colorFaces(cone, (_, fy) => ((fy - y) / h + 0.5 + (rand() - 0.5) * 0.24 > 0.4 ? SNOW : SPRUCE[i])));
  });
  return mergeColored(parts);
}

function snowyRock() {
  const geo = new THREE.DodecahedronGeometry(0.65, 0).scale(1.15, 0.72, 1);
  return colorFaces(geo, (_x, _y, _z, up) => (up > 0.25 ? SNOW : ROCK));
}

function iceSpikes() {
  const spikes = [
    [0, 0, 0.5, 2.6, 0],
    [0.55, 0.2, 0.34, 1.7, -0.22],
    [-0.5, 0.25, 0.38, 1.9, 0.2],
    [0.1, 0.55, 0.28, 1.2, 0.05],
  ].map(([x, z, r, h, lean]) =>
    colorFaces(
      new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z),
      (fx) => (fx > x ? ICE_DEEP : ICE)
    )
  );
  return mergeColored(spikes);
}

function snowman() {
  const ball = (r, y) => colorFaces(new THREE.IcosahedronGeometry(r, 1).translate(0, y, 0), () => SNOW);
  const box = (w, h, d, x, y, z, color) =>
    colorFaces(new THREE.BoxGeometry(w, h, d).translate(x, y, z), () => color);
  return mergeColored([
    ball(0.52, 0.42),
    ball(0.38, 1.08),
    ball(0.27, 1.58),
    colorFaces(new THREE.ConeGeometry(0.05, 0.3, 5).rotateX(Math.PI / 2).translate(0, 1.58, 0.38), () => 0xf2600c),
    box(0.05, 0.05, 0.05, -0.1, 1.66, 0.24, 0x1a2433),
    box(0.05, 0.05, 0.05, 0.1, 1.66, 0.24, 0x1a2433),
    colorFaces(new THREE.CylinderGeometry(0.33, 0.35, 0.12, 8).translate(0, 1.34, 0), () => 0xf2600c),
    box(0.12, 0.42, 0.06, 0.16, 1.12, 0.36, 0xf2600c),
    colorFaces(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 8).translate(0, 1.79, 0), () => 0x2d333b),
    colorFaces(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 8).translate(0, 1.95, 0), () => 0x2d333b),
  ]);
}

// A log cabin with snow on its roof. The door and windows face +z
function cabin() {
  const box = (w, h, d, x, y, z, color) =>
    colorFaces(new THREE.BoxGeometry(w, h, d).translate(x, y, z), () => color);
  const parts = [];
  for (let i = 0; i < 6; i++) {
    parts.push(box(5.2, 0.4, 3.8, 0, 0.2 + i * 0.4, 0, i % 2 ? 0x8a5a3a : 0x7a4d31));
  }
  const gable = new THREE.CylinderGeometry(0.01, 2.2, 1.7, 4, 1).rotateY(Math.PI / 4).scale(1.18, 1, 0.86);
  parts.push(colorFaces(gable.translate(0, 3.2, 0), () => 0x7a4d31));
  // Two thick slabs of snow for a roof
  [-1, 1].forEach((side) => {
    const slab = new THREE.BoxGeometry(6, 0.34, 2.9).rotateX(side * 0.68).translate(0, 3.35, side * 1.08);
    parts.push(colorFaces(slab, (_x, _y, _z, up) => (up < -0.2 ? 0x5d3a26 : SNOW)));
  });
  parts.push(box(0.6, 1.5, 0.6, 1.7, 4.1, -0.5, ROCK), box(0.74, 0.18, 0.74, 1.7, 4.92, -0.5, SNOW));
  parts.push(box(0.9, 1.6, 0.1, 0, 0.8, 1.93, 0x4a2d1e));
  return mergeColored(parts);
}

function peak(radius, height, seed) {
  const rand = mulberry32(seed);
  const geo = new THREE.ConeGeometry(radius, height, 7, 5).translate(0, height / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const rise = pos.getY(i) / height;
    if (rise <= 0.05 || rise >= 0.98) continue;
    const jitter = (1 - rise) * radius * 0.2;
    pos.setXYZ(
      i,
      pos.getX(i) + (rand() - 0.5) * jitter,
      pos.getY(i) + (rand() - 0.5) * height * 0.06,
      pos.getZ(i) + (rand() - 0.5) * jitter
    );
  }
  // White from top to bottom, with bare rock showing on some of the steeper faces
  return colorFaces(geo, (_x, y) => {
    const rise = y / height;
    if (rise < 0.62 && rise > 0.12 && rand() > 0.68) return ROCK;
    return rand() > 0.45 ? SNOW : SNOW_SHADE;
  });
}

// ---------------- The Valley ----------------
function snowGround() {
  const rand = mulberry32(99);
  const geo = new THREE.PlaneGeometry(240, 240, 38, 38).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i)));
  return colorFaces(geo, () => (rand() > 0.5 ? SNOW : rand() > 0.4 ? SNOW_SHADE : SNOW_DRIFT));
}

function pineSpots() {
  const rand = mulberry32(4207);
  const spots = [];
  while (spots.length < 70) {
    const angle = rand() * Math.PI * 2;
    const dist = 17.5 + rand() * 30;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const nearCabin = Math.hypot(x + 9.5, z + 19) < 5.5;
    if ((Math.abs(x) < 6.5 && Math.abs(z) < 20) || nearCabin) continue;
    spots.push({ x, y: groundHeight(x, z) - 0.2, z, scale: 0.85 + rand() * 1.05, turn: rand() * 6 });
  }
  return spots;
}

function rockSpots() {
  const rand = mulberry32(812);
  const spots = [];
  while (spots.length < 22) {
    const angle = rand() * Math.PI * 2;
    const dist = 12 + rand() * 18;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) < 7 && Math.abs(z) < 15) continue;
    spots.push({ x, y: groundHeight(x, z) + 0.15, z, scale: 0.7 + rand() * 1.1, turn: rand() * 6 });
  }
  return spots;
}

function snowyPeaks() {
  const rand = mulberry32(311);
  const all = [
    { x: -16, z: -48, r: 13, h: 19 },
    { x: 1, z: -54, r: 16, h: 25 },
    { x: 18, z: -47, r: 12.5, h: 18 },
  ];
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const dist = 50 + rand() * 24;
    all.push({ x: Math.cos(angle) * dist, z: Math.sin(angle) * dist, r: 12 + rand() * 9, h: 17 + rand() * 15 });
  }
  return mergeColored(all.map(({ x, z, r, h }, i) => peak(r, h, 100 + i * 37).translate(x, -1.5, z)));
}

// Snow lying on the signs and giant golf balls that stand around every hole
function landmarkSnow(landmarks) {
  const parts = [];
  for (const { kind, x, y, z, turn, width } of landmarks) {
    const geo =
      kind === 'sign'
        ? new THREE.BoxGeometry(width + 0.4, 0.2, 0.42).rotateY(turn)
        : new THREE.SphereGeometry(0.84, 9, 3, 0, Math.PI * 2, 0, 1.05);
    parts.push(colorFaces(geo.translate(x, y, z), () => SNOW));
  }
  return mergeColored(parts);
}

export function createWinterValley(landmarks) {
  const group = new THREE.Group();
  const still = [
    [snowGround(), false],
    [snowyPeaks(), false],
    [landmarkSnow(landmarks), true],
  ];
  still.forEach(([geo, castShadow]) => group.add(paintedMesh(geo, { castShadow })));

  group.add(scatter(snowyPine(), pineSpots()));
  group.add(scatter(snowyRock(), rockSpots()));
  group.add(
    scatter(
      iceSpikes(),
      [[-11.5, -11.5, 1.1], [12.4, -12.4, 1.3], [-13.6, 9.6, 1.2], [13.2, 9.8, 1], [16.5, -9, 1.5], [-16, -8.5, 1.5]].map(
        ([x, z, scale], i) => ({ x, y: groundHeight(x, z) - 0.1, z, scale, turn: i * 1.3 })
      )
    )
  );
  group.add(
    scatter(snowman(), [
      { x: -4.3, y: -0.35, z: -12.9, turn: 0.35, scale: 1.1 },
      { x: 4.5, y: -0.35, z: -13.1, turn: -0.4, scale: 0.95 },
      { x: 6.6, y: -0.35, z: 11.2, turn: -1.2 },
    ])
  );

  const lodge = new THREE.Group();
  lodge.position.set(-9.5, groundHeight(-9.5, -19), -19);
  lodge.rotation.y = 0.4;
  lodge.add(paintedMesh(cabin(), { castShadow: true }));
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc65c });
  [-1.6, 1.6].forEach((x) => {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 0.08), glow);
    pane.position.set(x, 1.35, 1.93);
    lodge.add(pane);
  });
  group.add(lodge);
  return group;
}

// ---------------- The Course ----------------
const winterMats = new Map([
  [MATS.timber, new THREE.MeshStandardMaterial({ color: 0x96603f, flatShading: true, roughness: 0.82 })],
  [MATS.timberDark, new THREE.MeshStandardMaterial({ color: 0x70452f, flatShading: true, roughness: 0.85 })],
  [MATS.sideSoil, new THREE.MeshStandardMaterial({ color: 0xc3d8ea, flatShading: true, roughness: 0.8 })],
  [MATS.stone, new THREE.MeshStandardMaterial({ color: 0x93a5bd, flatShading: true, roughness: 0.88 })],
]);
const snowMat = new THREE.MeshStandardMaterial({ color: SNOW, flatShading: true, roughness: 0.9 });
const pineGeo = snowyPine();
const rockGeo = snowyRock();

// Spruce green, so a white ball and the pale blue ice both stand out from it
const TURF_LIGHT = 0x52b394;
const TURF_DARK = 0x429f83;

function isRailBeam(mesh) {
  const { width, height } = mesh.geometry.parameters || {};
  return mesh.material === MATS.timber && width <= 0.16 && height <= 0.24;
}

// A strip of snow along the top of every rail
function railSnow(beams) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), snowMat, beams.length);
  const place = new THREE.Object3D();
  beams.forEach((beam, i) => {
    const { width, height, depth } = beam.geometry.parameters;
    place.position.copy(beam.position);
    place.position.y += height / 2 + 0.015;
    place.rotation.copy(beam.rotation);
    place.scale.set(width + 0.03, 0.05, depth);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
  });
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

// Snow rolling down to a ledge of ice on both banks of a stream
function icyBanks({ centerZ, widthZ }) {
  const rand = mulberry32(Math.round(centerZ * 10) + 500);
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const quad = (a, b, c, d, hex) => {
    color.set(hex);
    for (const p of [a, b, c, b, d, c]) {
      positions.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (const bank of [-1, 1]) {
    for (const [from, to] of [[-26, -OPEN_WATER], [OPEN_WATER, 26]]) {
      const cuts = Math.round((to - from) / 1.3);
      let last = null;
      for (let i = 0; i <= cuts; i++) {
        const x = from + ((to - from) * i) / cuts;
        const atGap = Math.abs(Math.abs(x) - OPEN_WATER) < 0.01;
        const reach = atGap ? 0.12 : 0.45 + rand() * 0.95;
        const edge = centerZ + bank * (widthZ / 2 + 0.1);
        const row = [
          [x, -0.36, edge + bank * (0.9 + rand() * 0.4)],
          [x, atGap ? -0.2 : -0.08 + rand() * 0.14, edge + bank * 0.3],
          [x, -0.13, edge - bank * reach * 0.35],
          [x, -0.14, edge - bank * reach],
          [x, -0.32, edge - bank * (reach + 0.03)],
        ];
        if (last) {
          for (let k = 0; k < 4; k++) {
            const hex = k < 2 ? (rand() > 0.4 ? SNOW : SNOW_SHADE) : k === 2 ? ICE : ICE_DEEP;
            if (bank > 0) quad(last[k], row[k], last[k + 1], row[k + 1], hex);
            else quad(row[k], last[k], row[k + 1], last[k + 1], hex);
          }
        }
        last = row;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return paintedMesh(geo);
}

// Dresses a freshly built hole for winter. Only its looks: the ball rolls on the hole's own numbers
export function dressForWinter(hole) {
  const beams = [];
  const added = [];
  const replaced = [];

  hole.traverse((part) => {
    const { kind } = part.userData;
    if (kind === 'pine' || kind === 'rock') {
      const copy = paintedMesh(kind === 'pine' ? pineGeo : rockGeo, { castShadow: true });
      copy.position.copy(part.position);
      if (kind === 'pine') copy.scale.copy(part.scale);
      else copy.scale.setScalar(part.scale.z);
      replaced.push([part, copy]);
    } else if (kind === 'stream') {
      const { water, foam } = part.userData;
      water.color.set(0x2f9ccb);
      water.emissive.set(0x0c4a78);
      foam.color.set(0xf4fbff);
      added.push(icyBanks(part.userData));
    } else if (kind === 'turf') {
      part.userData.paint(TURF_LIGHT, TURF_DARK);
    } else if (kind === 'rail') {
      part.material = winterMats.get(part.material) || part.material;
      const snow = new THREE.Mesh(part.userData.topGeometry(), snowMat);
      snow.receiveShadow = true;
      added.push(snow);
    } else if (kind === 'teeMat') {
      part.material.color.set(0x2f7d6b);
    } else if (kind === 'roofSnow') {
      part.scale.setScalar(1.6);
      part.position.y -= 0.14;
    } else if (part.isMesh) {
      if (isRailBeam(part)) beams.push(part);
      part.material = winterMats.get(part.material) || part.material;
    }
  });

  for (const [old, copy] of replaced) {
    old.parent.add(copy);
    old.removeFromParent();
  }
  if (beams.length > 0) added.push(railSnow(beams));
  hole.add(...added);
}

// ---------------- Falling Snow ----------------
const SNOWFALL = { x: 26, y: 13, z: 26 };

function flakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const soft = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  soft.addColorStop(0, 'rgba(255,255,255,1)');
  soft.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  soft.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

// A box of flakes that travels with the camera. Each one drops out at the bottom and comes back on top
export function createSnowfall(count) {
  const rand = mulberry32(2412);
  const geo = new THREE.BufferGeometry();
  const spots = new Float32Array(count * 3);
  const flakes = [];
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: rand() * SNOWFALL.x,
      y: rand() * SNOWFALL.y,
      z: rand() * SNOWFALL.z,
      fall: 0.9 + rand() * 0.9,
      sway: rand() * Math.PI * 2,
    });
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  const snow = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: flakeTexture(),
      color: 0xffffff,
      size: 0.13,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      fog: false,
    })
  );
  snow.frustumCulled = false;

  const wrap = (value, size) => ((value % size) + size) % size;
  let elapsed = 0;
  return {
    points: snow,
    update(dt, camera) {
      elapsed += dt;
      const { position } = geo.attributes;
      const left = camera.position.x - SNOWFALL.x / 2;
      const low = camera.position.y - SNOWFALL.y * 0.6;
      const back = camera.position.z - SNOWFALL.z / 2;
      flakes.forEach((f, i) => {
        const drift = Math.sin(elapsed * 0.8 + f.sway) * 0.35 + elapsed * 0.35;
        position.setXYZ(
          i,
          left + wrap(f.x + drift - left, SNOWFALL.x),
          low + wrap(f.y - elapsed * f.fall - low, SNOWFALL.y),
          back + wrap(f.z - back, SNOWFALL.z)
        );
      });
      position.needsUpdate = true;
    },
  };
}
