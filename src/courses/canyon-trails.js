import * as THREE from 'three';
import { MATS } from '../holes.js';
import { bumper, makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { arc, circle, laneEdges, loopOf, onStem, roundedRect } from './outline.js';
import { add, barrel, block, flower, paint, patrol, pattern, pebble, point, smooth, spike, waterMat } from './props.js';

// More holes for the canyon

const ROCK_BANDS = [0xe08a4f, 0xc4633a, 0xe9a567, 0xb2532f, 0xc97045];
// A cliff in layers of red rock, from the height of the ground down
const redRock = (top) => ROCK_BANDS.map((color, i) => ({ to: top - ((top + 0.5) * (i + 1)) / 5, out: [0.1, 0.24, 0.16, 0.3, 0.45][i], color }));

// ============================================================================
// SAGUARO: the lane is a giant cactus. The cup is at the top of its right arm
// ============================================================================
export function createSaguaro() {
  const loop = [
    [1.1, 6.8], [1.1, 1.7], [2.9, 1.7], [4.0, 0.6], [4.0, -3.9], [3.5, -4.7], [2.7, -4.7], [2.2, -3.9], [2.2, -0.3],
    [1.1, -0.3], [1.1, -5.9], [0.6, -6.7], [-0.6, -6.7], [-1.1, -5.9], [-1.1, -1.5], [-2.2, -1.5], [-2.2, -4.3],
    [-2.7, -5.1], [-3.4, -5.1], [-3.9, -4.3], [-3.9, -0.6], [-2.9, 0.4], [-1.1, 0.4], [-1.1, 6.8],
  ].map(point);
  return makeHole({
    id: 106,
    tee: { x: 0, z: 5.8 },
    cup: { x: 3.1, z: -3.6 },
    camera: { yaw: 0.08, pitch: 0.58, dist: 9.4 },
    areas: [{ loop, cell: 0.36, pattern: (x) => Math.floor((x + 10) / 0.36) % 2 === 0 }],
    decorate(group) {
      flower(group, 0, 0.25, -7.1, 0xff5d8f, 2.4);
      flower(group, 3.1, 0.25, -5.1, 0xff5d8f, 1.7);
      flower(group, -3.05, 0.25, -5.5, 0xffc93c, 1.7);
      const spines = new Faces();
      for (let i = 0; i < 11; i++) {
        [-1, 1].forEach((side) => {
          const z = 6.2 - i * 0.42;
          if (z > 2.1) spines.box(side * 1.42, -0.1, z, 0.36, 0.05, 0.05, side * 0.35);
        });
      }
      for (let i = 0; i < 9; i++) {
        spines.box(4.32, -0.1, 0.2 - i * 0.45, 0.36, 0.05, 0.05, 0.35);
        spines.box(-4.22, -0.1, -0.8 - i * 0.4, 0.36, 0.05, 0.05, -0.35);
      }
      group.add(spines.mesh(MATS.creamWhite));
    },
  });
}

// ============================================================================
// MINE CART CROSSING: three tracks cross the lane, and the carts on them don't stop
// ============================================================================
export function createMineCartCrossing() {
  const carts = [
    { z: 2.7, speed: 1.1, phase: 0 },
    { z: -0.3, speed: 1.45, phase: 2 },
    { z: -3.3, speed: 1.25, phase: 4 },
  ].map((c) => patrol({ x: 0, reach: 1.15, halfW: 0.58, halfD: 0.36, material: 'stone', ...c }));
  return makeHole({
    id: 206,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0, z: -5.6 },
    camera: { yaw: 0, pitch: 0.5, dist: 8.8 },
    areas: [{ loop: roundedRect(-2.15, 2.15, -6.9, 6.7, 0.5) }],
    movingBoxes: carts,
    decorate(group) {
      const rails = new Faces();
      const ties = new Faces();
      carts.forEach(({ z }) => {
        [-0.24, 0.24].forEach((d) => rails.box(0, 0.012, z + d, 4.1, 0.03, 0.06));
        for (let x = -1.9; x <= 1.95; x += 0.48) ties.box(x, 0.004, z, 0.16, 0.014, 0.8);
      });
      group.add(rails.mesh(paint(0x6d5a55, 0.5)), ties.mesh(MATS.timberDark));
      const iron = paint(0x5b4a46);
      const lit = paint(0x7d6963);
      const treasure = [paint(0xffd24a, 0.3), paint(0xfffaf0), paint(0x35d0c4, 0.3)];
      const wagons = carts.map((cart, n) => {
        const wagon = new THREE.Group();
        wagon.position.z = cart.z;
        add(wagon, block(1.14, 0.42, 0.7), iron, 0, 0.36, 0);
        add(wagon, block(1.2, 0.07, 0.76), lit, 0, 0.58, 0);
        const wheels = [-0.36, 0.36].flatMap((x) => [-0.3, 0.3].map((z) => {
          const wheel = add(wagon, barrel(0.15, 0.15, 0.07, 8), lit, x, 0.17, z);
          wheel.rotation.x = Math.PI / 2;
          return wheel;
        }));
        for (let i = 0; i < 8; i++) add(wagon, pebble(0.16, 0), treasure[n], (i % 4) * 0.27 - 0.4, 0.66 + (i % 3) * 0.05, i > 3 ? 0.15 : -0.15);
        group.add(wagon);
        return { wagon, wheels };
      });
      return (dt, elapsed) =>
        carts.forEach((cart, i) => {
          cart.move(elapsed);
          wagons[i].wagon.position.x = cart.x;
          wagons[i].wheels.forEach((w) => (w.rotation.y = -cart.x / 0.15));
        });
    },
  });
}

// ============================================================================
// SAND DUNES: waves of ground run slantwise across the lane and turn the ball aside
// ============================================================================
export function createSandDunes() {
  const line = Array.from({ length: 28 }, (_, i) => ({ x: 1.0 * Math.sin((i / 27) * Math.PI * 1.5), z: 6.8 - (i * 13.7) / 27 }));
  const { left, right } = laneEdges(line, (t) => 1.75 + 0.45 * Math.sin(t * Math.PI));
  const cup = { x: -0.7, z: -5.5 };
  const heightAt = (x, z) => {
    const calm = smooth((4.7 - z) / 1.2) * smooth((Math.hypot(x - cup.x, z - cup.z) - 0.7) / 1.3);
    return 0.11 * calm * (1 - Math.cos((4.7 - z + x * 0.45) * 2.3));
  };
  return makeHole({
    id: 107,
    tee: { x: 0.1, z: 5.8 },
    cup,
    camera: { yaw: 0.12, pitch: 0.44, dist: 8.8 },
    areas: [{ loop: loopOf(left, [...right].reverse()), cell: 0.24, pattern: (x, z) => Math.floor(((4.7 - z + x * 0.45) * 2.3) / Math.PI + 20) % 2 === 0 }],
    heightAt,
    decorate(group) {
      // A caravan crosses the sand beside the lane
      const hide = paint(0xc98d52);
      const cloth = [paint(0xe2333f), paint(0x3a8fe0), paint(0xffc93c)];
      const camels = cloth.map((rug, i) => {
        const camel = new THREE.Group();
        camel.position.set(-3.9, -0.35, 3 - i * 2);
        add(camel, block(0.42, 0.42, 0.95), hide, 0, 0.92, 0);
        add(camel, pebble(0.27, 0), hide, 0, 1.22, 0);
        add(camel, block(0.47, 0.1, 0.46), rug, 0, 1.12, 0);
        [-0.14, 0.14].forEach((x) => [-0.36, 0.36].forEach((z) => add(camel, block(0.11, 0.75, 0.11), hide, x, 0.37, z)));
        const neck = add(camel, block(0.16, 0.65, 0.16), hide, 0, 1.25, -0.58);
        neck.rotation.x = -0.45;
        add(camel, block(0.2, 0.2, 0.36), hide, 0, 1.55, -0.82);
        group.add(camel);
        return camel;
      });
      return (dt, elapsed) => camels.forEach((c, i) => {
        c.position.z = 6 - ((elapsed * 0.35 + i * 2) % 13);
        c.position.y = -0.35 + Math.abs(Math.sin(elapsed * 2.4 + i)) * 0.05;
      });
    },
  });
}

// ============================================================================
// OASIS: a causeway without rails leads to an island. A palm tree stands in the way
// ============================================================================
export function createOasis() {
  const isle = { x: 0, z: -3.2, r: 2.6 };
  const half = 0.95;
  const meet = isle.z + Math.sqrt(isle.r ** 2 - half ** 2);
  const start = (Math.asin(half / isle.r) * 180) / Math.PI;
  const loop = loopOf(
    [[-half, meet], [-half, 3.4], [-2, 3.9], [-2, 6.8], [2, 6.8], [2, 3.9], [half, 3.4], [half, meet]].map(point),
    arc(isle.x, isle.z, isle.r, 90 - start, 90 + start - 360, 30)
  );
  const onCauseway = (x, z) => Math.abs(x) < half + 0.02 && z > meet - 0.02 && z < 3.41;
  const palm = { x: 0.15, z: -2.7, r: 0.26, restitution: 0.7, material: 'wood', built: true };
  return makeHole({
    id: 207,
    tee: { x: 0, z: 5.6 },
    cup: { x: 0.2, z: -4.7 },
    camera: { yaw: 0.1, pitch: 0.48, dist: 8.8 },
    areas: [{ loop, isOpen: onCauseway, cell: 0.3 }],
    // The middle of the causeway is its lowest line, so a ball that's a little off drifts back
    heightAt: (x, z) => 0.1 * smooth((3.4 - z) / 0.8) * smooth((z - meet) / 0.8) * Math.min(1, Math.abs(x) / half) ** 2,
    circles: [palm],
    hazard: () => ({ type: 'water', height: -0.22 }),
    decorate(group) {
      group.add(sheet({ loop: circle(0, -1.8, 5.6, 26), lift: -0.24, cell: 1.2 }, waterMat));
      group.add(sheet({ loop: circle(0, -1.8, 6.5, 26), lift: -0.3, cell: 1.4 }, paint(0xffe2a8, 0.95)));
      const trunk = paint(0xa8733f);
      const leaf = [paint(0x2f9d4f), paint(0x3fb35e)];
      const tree = (x, z, y, s) => {
        const palmTree = new THREE.Group();
        palmTree.position.set(x, y, z);
        palmTree.scale.setScalar(s);
        for (let i = 0; i < 6; i++) add(palmTree, barrel(0.15 - i * 0.012, 0.19 - i * 0.012, 0.5, 7), trunk, i * i * 0.022, 0.24 + i * 0.46, 0);
        const crown = new THREE.Group();
        crown.position.set(0.62, 2.8, 0);
        for (let i = 0; i < 7; i++) {
          const frond = new THREE.Group();
          frond.rotation.y = (i * Math.PI * 2) / 7;
          add(frond, block(0.8, 0.05, 0.28), leaf[i % 2], 0.42, 0.06, 0).rotation.z = 0.12;
          add(frond, block(0.7, 0.05, 0.2), leaf[i % 2], 1.08, -0.1, 0).rotation.z = -0.62;
          crown.add(frond);
        }
        [0, 2, 4].forEach((a) => add(crown, pebble(0.12, 0), trunk, Math.cos(a) * 0.17, -0.12, Math.sin(a) * 0.17));
        palmTree.add(crown);
        group.add(palmTree);
        return crown;
      };
      const crowns = [tree(palm.x, palm.z, 0, 0.95), tree(-4.7, 2.9, -0.35, 1.15), tree(5.2, -4.6, -0.35, 1.2)];
      return (dt, elapsed) => crowns.forEach((c, i) => (c.rotation.z = Math.sin(elapsed * 1.2 + i) * 0.05));
    },
  });
}

// ============================================================================
// PINBALL GULCH: up the side lane, round the top, and down through the bumpers to the cup
// ============================================================================
export function createPinballGulch() {
  const loop = loopOf(
    [[2.05, -2.0], [2.05, 6.8], [3.35, 6.8]].map(point),
    arc(0.15, -3.3, 3.2, 0, -180, 22),
    [[-3.05, 3.0], [-1.7, 5.3], [0.35, 5.3], [1.7, 3.0], [1.7, -2.0]].map(point)
  );
  const bumpers = [
    { x: -0.7, z: -3.3, r: 0.46 },
    { x: -1.9, z: -1.2, r: 0.4 },
    { x: 0.55, z: -1.2, r: 0.4 },
    { x: -0.7, z: 0.8, r: 0.36 },
  ].map((b) => ({ ...b, restitution: 1.05, material: 'wood', built: true }));
  // The whole table leans towards the player
  const heightAt = (x, z) => 0.05 * (6.8 - z);
  return makeHole({
    id: 109,
    tee: { x: 2.7, z: 5.8 },
    cup: { x: -0.68, z: 4.4 },
    camera: { yaw: 0.34, pitch: 0.74, dist: 11 },
    areas: [{ loop, cell: 0.4, pattern: (x, z) => x > 1.9 || Math.floor((x + z + 40) / 0.8) % 2 === 0 }],
    heightAt,
    circles: bumpers,
    decorate(group) {
      const colors = [0xe2333f, 0x3a8fe0, 0xffc93c, 0x35c08a];
      const lights = bumpers.map(({ x, z, r }, i) => {
        const y = heightAt(x, z);
        const cap = new THREE.MeshStandardMaterial({ color: colors[i], emissive: colors[i], emissiveIntensity: 0.2, flatShading: true });
        const base = bumper(x, y, z, r);
        group.add(base);
        add(group, barrel(r * 0.95, r * 1.08, 0.12, 14), cap, x, y + 0.42, z);
        add(group, barrel(r * 0.4, r * 0.4, 0.06, 10), MATS.creamWhite, x, y + 0.5, z);
        return cap;
      });
      const arrows = new Faces();
      for (let i = 0; i < 4; i++) {
        const z = 3.8 - i * 1.4;
        [-1, 1].forEach((side) => {
          const at = (x, dz) => [2.7 + side * x, heightAt(0, z + dz) + 0.02, z + dz];
          arrows.quad(at(0, 0), at(0.42, 0.3), at(0.42, 0.46), at(0, 0.16), [0, 1, 0]);
        });
      }
      group.add(arrows.mesh(MATS.trimOrange));
      return (dt, elapsed) => lights.forEach((m, i) => (m.emissiveIntensity = Math.floor(elapsed * 3) % 4 === i ? 0.75 : 0.15));
    },
  });
}

// ============================================================================
// DUST DEVIL: two whirlwinds wander across the lane and spin the ball away
// ============================================================================
export function createDustDevil() {
  const devils = [
    { x: 0, z: 1.2, reach: 1.7, speed: 0.75, phase: 0, spin: 1 },
    { x: 0, z: -2.6, reach: 1.6, speed: 0.95, phase: 2.4, spin: -1 },
  ];
  const now = devils.map(({ x }) => ({ x }));
  const SIZE = 1.15;
  const loop = [[-1.2, 6.8], [-1.2, 4.6], [-3, 2.8], [-3, -4.2], [-1.4, -6.8], [1.4, -6.8], [3, -4.2], [3, 2.8], [1.2, 4.6], [1.2, 6.8]].map(point);
  return makeHole({
    id: 209,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0, z: -5.4 },
    camera: { yaw: 0, pitch: 0.5, dist: 9 },
    areas: [{ loop }],
    patches: devils.map((d, i) => ({
      type: 'fairway',
      covers: (x, z) => Math.hypot(x - now[i].x, z - d.z) < SIZE,
      push: (x, z) => ({ x: d.spin * (z - d.z) * 3.4, z: -d.spin * (x - now[i].x) * 3.4 }),
    })),
    decorate(group) {
      const dust = [0xf0c58a, 0xe0a96a, 0xc98a52].map(
        (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
      );
      const funnels = devils.map((d) => {
        const funnel = new THREE.Group();
        const rings = Array.from({ length: 7 }, (_, i) => {
          const r = 0.28 + i * 0.13;
          const ring = add(funnel, new THREE.CylinderGeometry(r + 0.1, r, 0.26, 9, 1, true), dust[i % 3], 0, 0.16 + i * 0.27, 0);
          ring.castShadow = false;
          return ring;
        });
        for (let i = 0; i < 6; i++) add(funnel, pebble(0.07, 0), dust[2], Math.cos(i) * (0.5 + i * 0.09), 0.2 + i * 0.25, Math.sin(i) * (0.5 + i * 0.09));
        const mark = new THREE.Mesh(new THREE.RingGeometry(SIZE - 0.06, SIZE, 28), dust[2]);
        mark.rotation.x = -Math.PI / 2;
        mark.position.y = 0.022;
        group.add(mark);
        group.add(funnel);
        return { funnel, rings, mark, d };
      });
      return (dt, elapsed) =>
        funnels.forEach(({ funnel, rings, mark, d }, i) => {
          const x = d.x + Math.sin(elapsed * d.speed + d.phase) * d.reach;
          now[i].x = x;
          funnel.position.set(x, 0, d.z);
          mark.position.set(x, 0.022, d.z);
          funnel.rotation.y = d.spin * elapsed * 5;
          rings.forEach((ring, n) => {
            ring.position.x = Math.sin(elapsed * 3 + n * 0.7) * 0.03 * n;
            ring.position.z = Math.cos(elapsed * 2.6 + n * 0.7) * 0.03 * n;
          });
        });
    },
  });
}

// ============================================================================
// MESA STEPS: three terraces. Drop from one to the next; there's no way back up
// ============================================================================
export function createMesaSteps() {
  const heights = [1.5, 0.95, 0.4];
  const edges = [3.1, -0.9]; // Where one terrace ends and the next begins
  const gap = 0.34;
  const seam = 0.01;
  const terrace = (z) => (z > edges[0] - seam / 2 ? 0 : z > edges[1] - seam / 2 ? 1 : 2);
  const heightAt = (x, z) => heights[terrace(z)];
  const wide = 3;
  // The drop is on the right first, then on the left
  const drops = [[0.7, wide], [-wide, -0.7]];
  const inDrop = (n, x) => x > drops[n][0] && x < drops[n][1];
  const bar = (z, n) => [[-wide, z], [drops[n][0], z], [drops[n][1], z], [wide, z]].map(point);
  const strip = (n) => ({
    loop: [[drops[n][0], edges[n] - seam], [drops[n][1], edges[n] - seam], [drops[n][1], edges[n] - gap], [drops[n][0], edges[n] - gap]].map(point),
    isOpen: (x) => inDrop(n, x) && Math.abs(x - drops[n][0]) > 0.01 && Math.abs(x - drops[n][1]) > 0.01,
  });
  const openAt = (n, zLine) => (x, z) => Math.abs(z - zLine) < 0.01 && inDrop(n, x);
  const top = openAt(0, edges[0]);
  const upper = openAt(0, edges[0] - gap);
  const lower = openAt(1, edges[1]);
  const foot = openAt(1, edges[1] - gap);
  return makeHole({
    id: 110,
    tee: { x: -2, z: 5.6 },
    cup: { x: 2, z: -5.4 },
    camera: { yaw: -0.3, pitch: 0.62, dist: 10.8 },
    areas: [
      { loop: loopOf([[-wide, 6.8]].map(point), bar(edges[0], 0), [[wide, 6.8]].map(point)), isOpen: top },
      { loop: loopOf(bar(edges[0] - gap, 0), [...bar(edges[1], 1)].reverse()), isOpen: (x, z) => upper(x, z) || lower(x, z) },
      { loop: loopOf(bar(edges[1] - gap, 1), [[wide, -6.8], [-wide, -6.8]].map(point)), isOpen: foot },
      strip(0),
      strip(1),
      ...drops.map(([from, to], n) => ({ built: true, loop: [[from, edges[n]], [to, edges[n]], [to, edges[n] - seam], [from, edges[n] - seam]].map(point) })),
    ],
    heightAt,
    terraced: true,
    cliff: redRock(1.5),
    circles: [
      { x: -0.5, z: 1.1, r: 0.36, restitution: 0.85, material: 'wood' },
      { x: 0.3, z: -3.9, r: 0.36, restitution: 0.85, material: 'wood' },
    ],
    decorate(group) {
      // Arrows at each drop
      const arrows = new Faces();
      drops.forEach(([from, to], n) => {
        const x = (from + to) / 2;
        for (const side of [-1, 1]) {
          const at = (dx, dz) => [x + side * dx, heights[n] + 0.02, edges[n] + 0.35 + dz];
          arrows.quad(at(0, 0.3), at(0.55, 0), at(0.55, 0.2), at(0, 0.5), [0, 1, 0]);
        }
      });
      const mesh = arrows.mesh(MATS.trimOrange);
      group.add(mesh);
      // A ladder leans on each step, for people
      const ladder = new Faces();
      [[-1.6, edges[0] - 0.42, heights[1], 0.62], [1.7, edges[1] - 0.42, heights[2], 0.62]].forEach(([x, z, y, h]) => {
        [-0.18, 0.18].forEach((d) => ladder.box(x + d, y, z, 0.06, h + 0.3, 0.06));
        for (let i = 0; i < 4; i++) ladder.box(x, y + 0.12 + i * 0.2, z, 0.36, 0.05, 0.05);
      });
      group.add(ladder.mesh(MATS.timberDark, { castShadow: true }));
    },
  });
}

// ============================================================================
// VOLCANO: the cup is in the crater. Hit it hard enough to climb, and not so hard that it flies over
// ============================================================================
export function createVolcano() {
  const mid = { x: 0, z: -2.0 };
  const RIM = 0.78;
  const heightAt = (x, z) => {
    const r = Math.hypot(x - mid.x, z - mid.z);
    if (r < 0.95) return RIM - 0.34 * (1 - smooth((r - 0.2) / 0.75));
    return RIM * (1 - smooth((r - 0.95) / 2.1));
  };
  return makeHole({
    id: 210,
    tee: { x: 0, z: 5.8 },
    cup: { ...mid },
    camera: { yaw: 0.14, pitch: 0.5, dist: 9 },
    areas: [
      {
        loop: onStem(mid.x, mid.z, () => 4.0, 1.15, 6.8, 48),
        cell: 0.26,
        pattern: (x, z) => (z > 2.2 ? Math.floor(z) % 2 === 0 : Math.hypot(x - mid.x, z - mid.z) % 1.1 < 0.55),
      },
    ],
    heightAt,
    decorate(group) {
      const lava = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff3a00, emissiveIntensity: 0.6, flatShading: true });
      const loop = circle(mid.x, mid.z, 3.1, 40);
      group.add(
        pattern({ loop, heightAt, cell: 0.16, lift: 0.014, on: (x, z) => {
          const r = Math.hypot(x - mid.x, z - mid.z);
          if (r > 0.86 && r < 1.06) return true;
          const a = Math.atan2(z - mid.z, x - mid.x) + Math.sin(r * 4) * 0.12;
          return r > 1 && [0.35, 2.7, -0.9, -2.3].some((s, i) => Math.abs(a - s) * r < 0.2 - r * 0.02 && r < 2.9 - (i % 3) * 0.45);
        } }, lava)
      );
      const smoke = new THREE.MeshStandardMaterial({ color: 0xe9dfd6, transparent: true, opacity: 0.55, flatShading: true, depthWrite: false });
      const puffs = Array.from({ length: 5 }, () => add(group, pebble(0.24, 0), smoke, mid.x, 1, mid.z));
      puffs.forEach((p) => (p.castShadow = false));
      return (dt, elapsed) => {
        lava.emissiveIntensity = 0.55 + Math.sin(elapsed * 2.4) * 0.25;
        puffs.forEach((p, i) => {
          const t = (elapsed * 0.22 + i / 5) % 1;
          p.position.set(mid.x + 0.5 + t * 1.2, 1.3 + t * 2.6, mid.z - 0.5 + Math.sin(i * 2 + t * 3) * 0.3);
          p.scale.setScalar(Math.sin(t * Math.PI) * 1.5);
        });
      };
    },
  });
}

// ============================================================================
// GOAT TRAIL: a winding ledge high on the rocks, with rails only where it turns
// ============================================================================
export function createGoatTrail() {
  const TOP = 1.3;
  const half = 1.1;
  const xAt = (z) => 1.7 * Math.sin((z - 6.8) * 0.72);
  const line = Array.from({ length: 46 }, (_, i) => {
    const z = 6.8 - (i * 13.4) / 45;
    return { x: xAt(z), z };
  });
  const { left, right } = laneEdges(line, () => half);
  const away = (x, z) => {
    let best = Infinity;
    for (const p of line) best = Math.min(best, Math.hypot(x - p.x, z - p.z));
    return best;
  };
  const isOpen = (x, z) => z < 4.2 && z > -4.4 && Math.abs(xAt(z)) < 0.7;
  return makeHole({
    id: 111,
    tee: { x: xAt(5.8), z: 5.8 },
    cup: { x: xAt(-5.6), z: -5.6 },
    camera: { yaw: -0.1, pitch: 0.6, dist: 9.4 },
    areas: [{ loop: loopOf(left, [...right].reverse()), isOpen, cell: 0.3 }],
    heightAt: (x, z) => TOP + 0.2 * smooth((away(x, z) - 0.25) / (half - 0.25)) * smooth((5 - z) / 1.2) * smooth((z + 5) / 0.8),
    cliff: redRock(TOP),
    decorate(group) {
      const coat = paint(0xf4ece0);
      const horn = paint(0x6b4f3a);
      const goats = [[3.7, 3.6, 1.0, -2], [-3.5, 0.9, 0.55, 1.2], [3.6, -3.0, 0.8, -1.4]].map(([x, z, y, turn]) => {
        const crag = add(group, barrel(0.5, 0.95, y + 0.5, 7), paint(ROCK_BANDS[1]), x, (y + 0.5) / 2 - 0.4, z);
        crag.rotation.y = turn;
        const goat = new THREE.Group();
        goat.position.set(x, y + 0.1, z);
        goat.rotation.y = turn;
        add(goat, block(0.3, 0.32, 0.62), coat, 0, 0.42, 0);
        [-0.1, 0.1].forEach((lx) => [-0.22, 0.22].forEach((lz) => add(goat, block(0.07, 0.28, 0.07), horn, lx, 0.14, lz)));
        const head = new THREE.Group();
        head.position.set(0, 0.68, 0.36);
        add(head, block(0.19, 0.22, 0.3), coat, 0, 0, 0.05);
        [-0.06, 0.06].forEach((hx) => (add(head, spike(0.045, 0.32, 5), horn, hx, 0.22, -0.08).rotation.x = -0.6));
        add(head, block(0.07, 0.15, 0.05), coat, 0, -0.17, 0.15);
        goat.add(head);
        group.add(goat);
        return { goat, head, y };
      });
      return (dt, elapsed) =>
        goats.forEach(({ goat, head, y }, i) => {
          goat.position.y = y + 0.1 + Math.max(0, Math.sin(elapsed * 1.3 + i * 2.1)) ** 12 * 0.35;
          head.rotation.x = Math.sin(elapsed * 1.1 + i) * 0.25;
        });
    },
  });
}

// ============================================================================
// GHOST TOWN: find a way through the streets, past the tumbleweeds
// ============================================================================
export function createGhostTown() {
  const houses = [
    { x0: -1.7, x1: 0.7, z0: 2.0, z1: 3.4, wall: 0xc98a52, roof: 0x8a4b32, sign: 0xffc93c },
    { x0: -0.6, x1: 1.9, z0: -1.4, z1: 0.0, wall: 0xb5a184, roof: 0x5f7f8f, sign: 0xe2333f },
    { x0: -2.0, x1: 0.1, z0: -4.6, z1: -3.3, wall: 0xd9a066, roof: 0x7b5a45, sign: 0x3a8fe0 },
  ];
  const weeds = [
    patrol({ x: 0, z: 1.0, reach: 2.5, speed: 0.7, r: 0.3, restitution: 0.4 }),
    patrol({ x: 0, z: -2.35, reach: 2.5, speed: 0.9, phase: 2, r: 0.3, restitution: 0.4 }),
  ];
  return makeHole({
    id: 211,
    tee: { x: 0, z: 5.8 },
    cup: { x: -0.9, z: -5.8 },
    camera: { yaw: 0.05, pitch: 0.72, dist: 9.8 },
    areas: [
      {
        loop: roundedRect(-3.2, 3.2, -6.9, 6.8, 0.4),
        islands: houses.map(({ x0, x1, z0, z1 }) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(point)),
      },
    ],
    circles: weeds,
    decorate(group) {
      houses.forEach(({ x0, x1, z0, z1, wall, roof, sign }) => {
        const [x, z, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 - 0.36, z1 - z0 - 0.36];
        add(group, block(w, 0.95, d), paint(wall), x, 0.47, z);
        add(group, block(w + 0.12, 0.08, d + 0.12), paint(roof), x, 0.98, z);
        add(group, block(w * 0.8, 0.42, 0.08), paint(wall), x, 1.2, z + d / 2);
        add(group, block(w * 0.55, 0.2, 0.05), paint(sign), x, 1.22, z + d / 2 + 0.06);
        const dark = paint(0x3a2a22);
        add(group, block(0.34, 0.58, 0.04), dark, x, 0.3, z + d / 2 + 0.02);
        [-0.32, 0.32].forEach((s) => add(group, block(0.3, 0.28, 0.04), dark, x + s * w, 0.52, z + d / 2 + 0.02));
      });
      const straw = paint(0xa9793f);
      const balls = weeds.map(() => {
        const ball = new THREE.Group();
        for (let i = 0; i < 6; i++) add(ball, new THREE.TorusGeometry(0.28, 0.025, 3, 9), straw, 0, 0, 0).rotation.set(i * 1.1, i * 0.7, 0);
        ball.position.y = 0.3;
        group.add(ball);
        return ball;
      });
      const ghostMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, roughness: 0.5, depthWrite: false });
      const ghost = new THREE.Group();
      add(ghost, new THREE.SphereGeometry(0.26, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), ghostMat, 0, 0.3, 0);
      add(ghost, barrel(0.26, 0.32, 0.4, 10), ghostMat, 0, 0.1, 0);
      [-0.09, 0.09].forEach((x) => add(ghost, pebble(0.04, 0), paint(0x1a2433), x, 0.36, 0.23));
      group.add(ghost);
      return (dt, elapsed) => {
        weeds.forEach((w, i) => {
          w.move(elapsed);
          balls[i].position.set(w.x, 0.3 + Math.abs(Math.sin(elapsed * 4 + i)) * 0.08, w.z);
          balls[i].rotation.z = -w.x / 0.28;
        });
        const home = houses[Math.floor(elapsed / 4) % 3];
        const t = (elapsed / 4) % 1;
        ghost.position.set((home.x0 + home.x1) / 2, 0.6 + Math.sin(t * Math.PI) * 1.0, (home.z0 + home.z1) / 2);
        ghostMat.opacity = Math.sin(t * Math.PI) * 0.7;
      };
    },
  });
}
