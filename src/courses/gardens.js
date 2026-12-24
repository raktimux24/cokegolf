import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { arc, laneEdges, loopOf, onStem, roundedRect } from './outline.js';
import { add, barrel, block, flower, paint, pattern, pebble, point, smooth, solid, spike, streaks, waterMat } from './props.js';

// More holes for the meadow

// ============================================================================
// CLOVER LEAF: four round leaves on a stalk, with a ladybug in the middle
// ============================================================================
export function createCloverLeaf() {
  const mid = { x: 0, z: -2.2 };
  const leaf = (deg) => 1.75 + 2.1 * Math.abs(Math.cos(((deg - 45) * 2 * Math.PI) / 180)) ** 0.75;
  return makeHole({
    id: 101,
    tee: { x: 0, z: 5.6 },
    cup: { x: 1.95, z: -4.15 },
    camera: { yaw: -0.08, pitch: 0.5, dist: 8.6 },
    areas: [{ loop: onStem(mid.x, mid.z, leaf, 0.95, 6.6, 72), cell: 0.4, pattern: (x, z) => (z > 0 ? Math.floor(z) % 2 === 0 : Math.hypot(x, z - mid.z) % 1.2 < 0.6) }],
    circles: [{ ...mid, r: 0.42, restitution: 0.85, material: 'wood', built: true }],
    decorate(group) {
      const shell = add(group, pebble(0.44, 2), paint(0xe2333f, 0.4), mid.x, 0.06, mid.z);
      shell.scale.y = 0.8;
      const dark = paint(0x1a2433);
      add(group, pebble(0.2), dark, mid.x, 0.14, mid.z + 0.42);
      add(group, block(0.035, 0.02, 0.8), dark, mid.x, 0.405, mid.z);
      [[-0.2, -0.12], [0.2, -0.12], [-0.22, 0.14], [0.22, 0.14]].forEach(([x, z]) => {
        const dot = add(group, pebble(0.075, 0), dark, mid.x + x, 0.33, mid.z + z);
        dot.scale.y = 0.5;
      });
      [[-2.2, -4.3], [-2.4, -0.2], [2.4, -0.2]].forEach(([x, z], i) => flower(group, x * 1.55, 0.05, z + (z < -1 ? -1.4 : 1.3), [0xff8fb3, 0xffffff, 0xc77dff][i], 1.5));
    },
  });
}

// ============================================================================
// PICNIC BLANKET: a checkered cloth in the grass. The basket stands right in front of the cup
// ============================================================================
export function createPicnicBlanket() {
  const cloth = [[-1.05, 2.1], [-3.5, -1.9], [-0.95, -6.3], [0.95, -6.3], [3.5, -1.9], [1.05, 2.1]].map(point);
  const apple = { x: -1.75, z: -1.2, r: 0.34, restitution: 0.9, material: 'wood', built: true };
  const melon = { x: 1.8, z: -2.7, r: 0.42, restitution: 0.9, material: 'wood', built: true };
  return makeHole({
    id: 201,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0, z: -5.1 },
    camera: { yaw: 0.1, pitch: 0.52, dist: 8.6 },
    areas: [{ loop: [...cloth, { x: 1.05, z: 6.7 }, { x: -1.05, z: 6.7 }] }],
    circles: [apple, melon],
    movingBoxes: [solid(-0.55, 0.55, -3.3, -2.6)],
    decorate(group) {
      const cell = 0.5;
      group.add(sheet({ loop: cloth, cell, lift: 0.012 }, paint(0xfffaf0)));
      const checks = (x, z) => (Math.floor(x / cell) + Math.floor(z / cell)) % 2 === 0;
      group.add(pattern({ loop: cloth, cell, lift: 0.02, on: checks }, paint(0xe8505b)));

      const wicker = new Faces();
      for (let i = 0; i < 4; i++) wicker.box(0, i * 0.13, -2.95, 1.0 + (i % 2) * 0.1, 0.13, 0.6 + (i % 2) * 0.1);
      group.add(wicker.mesh(MATS.timber, { castShadow: true }));
      add(group, block(1.14, 0.07, 0.36), MATS.timberDark, 0, 0.55, -3.12).rotation.x = 0.35;
      const handle = add(group, new THREE.TorusGeometry(0.42, 0.045, 5, 12, Math.PI), MATS.timberDark, 0, 0.52, -2.9);
      handle.castShadow = true;

      add(group, pebble(0.34, 1), paint(0xd62f3a, 0.4), apple.x, 0.28, apple.z);
      add(group, block(0.05, 0.2, 0.05), MATS.timberDark, apple.x, 0.66, apple.z);
      add(group, block(0.2, 0.03, 0.1), paint(0x3f9d59), apple.x + 0.12, 0.7, apple.z);
      add(group, pebble(0.42, 2), paint(0x2f8a4b, 0.5), melon.x, 0.34, melon.z);
      const stripe = paint(0x9fd86b);
      for (let i = 0; i < 3; i++) add(group, new THREE.TorusGeometry(0.42, 0.025, 4, 18), stripe, melon.x, 0.34, melon.z).rotation.y = (i * Math.PI) / 3;
      // Two plates that lie flat, so the ball rolls over them
      [[-1.5, -3.4], [1.5, -0.4]].forEach(([x, z]) => {
        add(group, barrel(0.34, 0.34, 0.012, 18), paint(0x8fd0ee), x, 0.028, z);
        add(group, barrel(0.22, 0.22, 0.012, 18), paint(0xfffaf0), x, 0.034, z);
      });
    },
  });
}

// ============================================================================
// BUTTERFLY GARDEN: pick a wing. The long body keeps the two sides apart
// ============================================================================
export function createButterflyGarden() {
  const mid = { x: 0, z: -1.5 };
  // How far the wings reach at each angle, mirrored left and right. 90 is the tail, -90 the head
  const stops = [[-90, 3.0], [-45, 5.1], [-4, 2.5], [38, 4.1], [90, 2.4]];
  const wing = (deg) => {
    let a = ((deg % 360) + 360) % 360;
    if (a > 180) a -= 360;
    if (Math.abs(a) > 90) a = Math.sign(a) * 180 - a;
    const i = Math.max(1, stops.findIndex(([d]) => d >= a));
    const [from, r0] = stops[i - 1];
    const [to, r1] = stops[i];
    return r0 + (r1 - r0) * smooth((a - from) / (to - from));
  };
  const body = arc(0, 0, 1, 0, 345, 22).map((p) => ({ x: mid.x + p.x * 0.36, z: mid.z - 0.1 + p.z * 1.9 }));
  const spots = [
    { x: -1.9, z: -2.2, r: 0.38 },
    { x: 1.6, z: -0.6, r: 0.38 },
    { x: 2.5, z: -3.0, r: 0.38 },
  ].map((c) => ({ ...c, restitution: 0.9, material: 'wood', built: true }));
  return makeHole({
    id: 102,
    tee: { x: 0, z: 5.7 },
    cup: { x: -2.4, z: -4.0 },
    camera: { yaw: 0.05, pitch: 0.56, dist: 9.4 },
    areas: [{ loop: onStem(mid.x, mid.z, wing, 1.05, 6.7, 72), islands: [body], cell: 0.35, pattern: (x, z) => Math.floor(Math.hypot(Math.abs(x), z - mid.z) * 1.5) % 2 === 0 }],
    circles: spots,
    decorate(group) {
      const stripes = [paint(0x3a2b4a), paint(0xffb03b)];
      for (let i = 0; i < 7; i++) {
        const z = mid.z - 1.55 + i * 0.5;
        const r = 0.3 - Math.abs(i - 3) * 0.03;
        add(group, pebble(r, 1), stripes[i % 2], mid.x, 0.24, z);
      }
      const head = mid.z - 2.95;
      add(group, pebble(0.34, 1), stripes[0], mid.x, 0.32, head - 1.0);
      [-1, 1].forEach((side) => {
        const feeler = add(group, barrel(0.03, 0.03, 0.9, 5), stripes[0], side * 0.3, 0.8, head - 1.1);
        feeler.rotation.z = -side * 0.6;
        add(group, pebble(0.09, 0), stripes[1], side * 0.56, 1.18, head - 1.1);
      });
      spots.forEach(({ x, z, r }, i) => {
        add(group, barrel(r, r * 1.05, 0.3), MATS.timberDark, x, 0.15, z);
        flower(group, x, 0.36, z, [0xff5964, 0xc77dff, 0x3a8fe0][i], 1.7);
      });
    },
  });
}

// ============================================================================
// HONEYCOMB: seven cells with doors between them. One of them is full of honey
// ============================================================================
export function createHoneycomb() {
  const size = 1.75;
  const inset = 0.16; // Room for the two rails between neighbors
  const wide = Math.sqrt(3) * size;
  const cells = { a: [0, 0], b: [-0.5, 1], c: [0.5, 1], d: [0, 2], e: [-0.5, 3], f: [0.5, 3], g: [0, 4] };
  const at = Object.fromEntries(Object.entries(cells).map(([k, [col, row]]) => [k, { x: col * wide, z: 5.3 - row * size * 1.5 }]));
  const doors = [['a', 'b'], ['a', 'c'], ['b', 'd'], ['c', 'd'], ['d', 'e'], ['d', 'f'], ['e', 'g']].map(([p, q]) => {
    const [from, to] = [at[p], at[q]];
    return { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, angle: Math.atan2(to.z - from.z, to.x - from.x) };
  });
  const corners = (c, r) => arc(c.x, c.z, r, 30, 330, 5);
  const radius = size - inset / Math.cos(Math.PI / 6);
  // The floor of a door, with a rail at each side of it
  const doorway = ({ x, z, angle }) => {
    const [ux, uz] = [Math.cos(angle), Math.sin(angle)];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([along, side]) => ({
      x: x + ux * inset * along - (uz * side * radius) / 2,
      z: z + uz * inset * along + (ux * side * radius) / 2,
    }));
  };
  const nearDoor = (x, z) => doors.some((d) => Math.hypot(d.x - x, d.z - z) < inset + 0.02);
  const honey = corners(at.f, radius - 0.02);
  return makeHole({
    id: 202,
    tee: { x: 0, z: 5.7 },
    cup: { x: at.g.x + 0.2, z: at.g.z - 0.3 },
    camera: { yaw: 0, pitch: 0.62, dist: 9.8 },
    areas: [
      ...Object.values(at).map((c, n) => ({ loop: corners(c, radius), isOpen: nearDoor, pattern: () => n % 2 === 0 })),
      ...doors.map((d) => ({ loop: doorway(d), isOpen: (x, z) => Math.abs(Math.abs((x - d.x) * Math.cos(d.angle) + (z - d.z) * Math.sin(d.angle)) - inset) < 0.02 })),
    ],
    patches: [{ type: 'fairway', friction: 3.2, covers: (x, z) => Math.hypot(x - at.f.x, z - at.f.z) < radius * 0.93 }],
    decorate(group) {
      group.add(sheet({ loop: honey, lift: 0.02 }, paint(0xffb21f, 0.15)));
      const gold = paint(0xffc93c);
      const dark = paint(0x2d2320);
      const wingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, roughness: 0.4 });
      const bees = [[-2.7, 0.4, 0], [2.8, 0.2, 2], [2.4, -4.6, 4]].map(([x, z, phase]) => {
        const bee = new THREE.Group();
        add(bee, pebble(0.24, 1), gold, 0, 0, 0).scale.z = 1.35;
        [-0.12, 0.1].forEach((dz) => add(bee, barrel(0.235, 0.235, 0.09, 10), dark, 0, 0, dz).rotation.set(Math.PI / 2, 0, 0));
        add(bee, pebble(0.15, 1), dark, 0, 0.02, 0.34);
        const wings = [-1, 1].map((side) => {
          const wing = add(bee, block(0.34, 0.02, 0.2), wingMat, side * 0.24, 0.2, 0);
          return { wing, side };
        });
        group.add(bee);
        return { bee, wings, x, z, phase };
      });
      return (dt, elapsed) =>
        bees.forEach(({ bee, wings, x, z, phase }) => {
          const t = elapsed * 0.9 + phase;
          bee.position.set(x + Math.cos(t) * 0.7, 1.15 + Math.sin(t * 2.3) * 0.2, z + Math.sin(t) * 0.7);
          bee.rotation.y = -t;
          wings.forEach(({ wing, side }) => (wing.rotation.z = side * (0.25 + Math.sin(elapsed * 50) * 0.5)));
        });
    },
  });
}

// ============================================================================
// SHEPHERD'S CROOK: up the staff and round the hook. The hook is banked and carries a good shot round
// ============================================================================
export function createShepherdsCrook() {
  const bend = { x: -0.35, z: -2.7, r: 2.35 };
  const half = 0.9;
  const line = [
    ...Array.from({ length: 12 }, (_, i) => ({ x: bend.x + bend.r, z: 6.7 - i * 0.78 })),
    ...arc(bend.x, bend.z, bend.r, 0, -286, 32),
  ];
  const { left, right } = laneEdges(line, () => half);
  const heightAt = (x, z) => {
    const out = Math.hypot(x - bend.x, z - bend.z) - bend.r;
    const turning = x > bend.x ? smooth((-z - 1.4) / 2) : smooth((1.6 - Math.max(0, z + 1.6)) / 1.6);
    return 0.3 * turning * Math.max(0, (out + 0.2) / (half + 0.2)) ** 2;
  };
  return makeHole({
    id: 104,
    tee: { x: 2.0, z: 5.7 },
    cup: { x: bend.x - 0.35, z: bend.z + bend.r },
    camera: { yaw: 0.16, pitch: 0.55, dist: 9.2 },
    areas: [{ loop: loopOf(left, [...right].reverse()), cell: 0.35 }],
    heightAt,
    decorate(group) {
      const wool = paint(0xfffaf0, 0.95);
      const dark = paint(0x2d333b);
      const flock = [[bend.x - 0.1, bend.z - 0.3, 0.5, 1], [-3.2, 2.7, 1.2, 1.15], [-1.7, 3.9, -0.7, 0.8], [-2.6, 5.2, 2.2, 0.9]].map(([x, z, turn, s]) => {
        const sheep = new THREE.Group();
        sheep.position.set(x, -0.35, z);
        sheep.rotation.y = turn;
        sheep.scale.setScalar(s);
        add(sheep, pebble(0.42, 1), wool, 0, 0.62, 0).scale.set(0.85, 0.8, 1.15);
        [-0.18, 0.18].forEach((lx) => [-0.24, 0.24].forEach((lz) => add(sheep, block(0.08, 0.35, 0.08), dark, lx, 0.17, lz)));
        const head = new THREE.Group();
        head.position.set(0, 0.78, 0.46);
        add(head, block(0.24, 0.26, 0.3), dark, 0, 0, 0.08);
        add(head, pebble(0.15, 0), wool, 0, 0.16, 0);
        sheep.add(head);
        group.add(sheep);
        return head;
      });
      return (dt, elapsed) => flock.forEach((head, i) => (head.rotation.x = 0.35 + Math.sin(elapsed * 0.8 + i * 2) * 0.4));
    },
  });
}

// ============================================================================
// CAROUSEL: the floor in the middle turns and carries the ball round with it
// ============================================================================
export function createCarousel() {
  const mid = { x: 0, z: -1.3 };
  const table = 2.2;
  const TURN = 0.75; // Radians a second
  return makeHole({
    id: 204,
    tee: { x: 0, z: 5.9 },
    cup: { x: -1.2, z: -4.45 },
    camera: { yaw: 0, pitch: 0.54, dist: 9 },
    areas: [{ loop: onStem(mid.x, mid.z, () => 4.1, 1.15, 6.9, 48), cell: 0.4, pattern: (x, z) => (z > 2.7 ? Math.floor(z) % 2 === 0 : Math.hypot(x, z - mid.z) > 3.15) }],
    circles: [{ ...mid, r: 0.42, restitution: 0.85, material: 'wood', built: true }],
    patches: [
      {
        type: 'bridge',
        friction: 0.45,
        covers: (x, z) => Math.hypot(x - mid.x, z - mid.z) < table,
        push: (x, z) => ({ x: (z - mid.z) * 0.62, z: -(x - mid.x) * 0.62 }),
      },
    ],
    decorate(group) {
      const disc = new THREE.Group();
      disc.position.set(mid.x, 0.018, mid.z);
      group.add(disc);
      const colors = [0xf2600c, 0xfffaf0, 0x3a8fe0, 0xfffaf0, 0xffc93c, 0xfffaf0, 0xe8505b, 0xfffaf0];
      colors.forEach((color, i) => {
        const wedge = new THREE.Mesh(new THREE.CircleGeometry(table, 5, (i * Math.PI) / 4, Math.PI / 4), paint(color));
        wedge.rotation.x = -Math.PI / 2;
        wedge.receiveShadow = true;
        disc.add(wedge);
      });
      const rim = add(group, new THREE.TorusGeometry(table, 0.035, 5, 40), MATS.timberDark, mid.x, 0.012, mid.z);
      rim.rotation.x = Math.PI / 2;
      rim.castShadow = false;
      const post = new THREE.Group();
      post.position.set(mid.x, 0, mid.z);
      group.add(post);
      add(post, barrel(0.4, 0.44, 0.34), MATS.timberDark, 0, 0.17, 0);
      add(post, barrel(0.1, 0.1, 0.9, 8), MATS.creamWhite, 0, 0.7, 0);
      add(post, spike(0.55, 0.42, 8), MATS.trimOrange, 0, 1.3, 0);
      add(post, pebble(0.09, 0), MATS.creamWhite, 0, 1.55, 0);
      return (dt, elapsed) => {
        disc.rotation.y = elapsed * TURN;
        post.rotation.y = elapsed * TURN;
      };
    },
  });
}

// ============================================================================
// BABBLING BROOK: two shallow brooks run across the lane, one each way. Aim upstream
// ============================================================================
export function createBabblingBrook() {
  const brooks = [
    { from: 0.5, to: 2.9, push: 1.9 },
    { from: -3.1, to: -1.5, push: -1.9 },
  ];
  const rocks = [
    { x: 0.1, z: 1.4, r: 0.36 },
    { x: -1.2, z: -2.2, r: 0.3 },
    { x: 1.35, z: -2.6, r: 0.32 },
  ].map((r) => ({ ...r, restitution: 0.6, material: 'stone', built: true }));
  const bed = (z) => brooks.reduce((h, b) => h - 0.09 * smooth((z - b.from) / 0.4) * smooth((b.to - z) / 0.4), 0);
  return makeHole({
    id: 105,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.9, z: -5.4 },
    camera: { yaw: 0.08, pitch: 0.5, dist: 8.8 },
    areas: [{ loop: roundedRect(-2.2, 2.2, -6.8, 6.7, 0.9), cell: 0.4 }],
    heightAt: (x, z) => bed(z),
    circles: rocks,
    patches: brooks.map((b) => ({ type: 'fairway', friction: 0.7, covers: (x, z) => z > b.from && z < b.to, push: () => ({ x: b.push, z: 0 }) })),
    decorate(group) {
      brooks.forEach((b) => group.add(sheet({ loop: [[-2.2, b.from + 0.1], [2.2, b.from + 0.1], [2.2, b.to - 0.1], [-2.2, b.to - 0.1]].map(point), lift: -0.03, cell: 0.7 }, waterMat)));
      // The brooks go on through the meadow on both sides
      brooks.forEach((b) => [-1, 1].forEach((side) => {
        const [near, far] = [side * 2.4, side * 9];
        const water = add(group, block(Math.abs(far - near), 0.04, b.to - b.from - 0.2), waterMat, (near + far) / 2, -0.32, (b.from + b.to) / 2);
        water.castShadow = false;
      }));
      const stone = paint(0x8c97a6, 0.9);
      rocks.forEach(({ x, z, r }) => (add(group, new THREE.DodecahedronGeometry(r * 1.08, 0), stone, x, 0.08, z).scale.y = 0.8));
      const flow = streaks(group, -0.015, 16, (i, t) => {
        const b = brooks[i % 2];
        const x = (((i * 0.83 + t * (0.7 + (i % 3) * 0.2)) % 4.2) - 2.1) * Math.sign(b.push);
        return { x: Math.max(-1.95, Math.min(1.95, x)), z: b.from + 0.35 + ((i * 0.61) % (b.to - b.from - 0.7)) };
      });
      return (dt, elapsed) => flow(elapsed);
    },
  });
}

// ============================================================================
// HAY MAZE: rows of bales with a gap in each. Bank round them, or creep from gap to gap
// ============================================================================
export function createHayMaze() {
  const bales = [
    [-2.9, 0.7, 3.0, 3.6],
    [-0.9, 2.9, 0.2, 0.8],
    [-2.9, -1.5, -2.6, -2.0],
    [0.1, 2.9, -2.6, -2.0],
    [-0.4, 0.8, -4.9, -4.3],
  ];
  return makeHole({
    id: 205,
    tee: { x: -1.4, z: 5.7 },
    cup: { x: 1.9, z: -5.4 },
    camera: { yaw: 0.05, pitch: 0.6, dist: 9.4 },
    areas: [{ loop: roundedRect(-2.9, 2.9, -6.8, 6.8, 1.0) }],
    movingBoxes: bales.map(([x0, x1, z0, z1]) => solid(x0, x1, z0, z1)),
    decorate(group) {
      const straw = [paint(0xe9bf55, 0.95), paint(0xdcab3f, 0.95)];
      const twine = new Faces();
      bales.forEach(([x0, x1, z0, z1]) => {
        const count = Math.max(1, Math.round((x1 - x0) / 0.9));
        const w = (x1 - x0) / count;
        for (let i = 0; i < count; i++) {
          const x = x0 + (i + 0.5) * w;
          add(group, block(w - 0.04, 0.5, z1 - z0), straw[i % 2], x, 0.25, (z0 + z1) / 2);
          [-0.24, 0.24].forEach((d) => twine.box(x + d * w, 0, (z0 + z1) / 2, 0.035, 0.515, z1 - z0 + 0.02));
        }
      });
      group.add(twine.mesh(paint(0xb0552f)));

      // A scarecrow watches from the far end, and a crow sits on its arm
      const man = new THREE.Group();
      man.position.set(-1.9, -0.35, -8.2);
      add(man, barrel(0.06, 0.06, 2.2, 6), MATS.timberDark, 0, 1.1, 0);
      add(man, block(1.9, 0.1, 0.1), MATS.timberDark, 0, 1.6, 0);
      add(man, block(0.62, 0.75, 0.34), paint(0x3a8fe0), 0, 1.35, 0);
      [-0.58, 0.58].forEach((x) => add(man, block(0.56, 0.24, 0.24), paint(0x3a8fe0), x, 1.6, 0));
      add(man, pebble(0.27, 1), paint(0xf0d9a8), 0, 2.05, 0);
      add(man, barrel(0.45, 0.45, 0.05, 10), straw[1], 0, 2.24, 0);
      add(man, spike(0.27, 0.4, 8), straw[1], 0, 2.45, 0);
      const crow = new THREE.Group();
      crow.position.set(0.8, 1.76, 0);
      const black = paint(0x20262e);
      add(crow, pebble(0.13, 0), black, 0, 0, 0).scale.z = 1.5;
      add(crow, pebble(0.09, 0), black, 0, 0.13, 0.15);
      add(crow, spike(0.035, 0.12, 4), MATS.trimOrange, 0, 0.13, 0.28).rotation.x = Math.PI / 2;
      man.add(crow);
      group.add(man);
      return (dt, elapsed) => {
        man.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
        crow.position.y = 1.76 + Math.max(0, Math.sin(elapsed * 1.7)) ** 8 * 0.22;
      };
    },
  });
}
