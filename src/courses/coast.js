import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { arc, circle, laneEdges, loopOf, onStem, roundedRect } from './outline.js';
import { add, barrel, block, paint, patrol, pattern, pebble, point, smooth, spike, streaks, waterMat } from './props.js';

// The fifteen holes of the coast: a sunny beach and the sea behind it

const RAD = Math.PI / 180;
const SAND = [0xf6dca6, 0xe9c485, 0xd3a566];
const CREAM = 0xfffaf0;
const INK = 0x1a2433;

// ---------------- Shared parts ----------------
const tinted = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7 });
const place = new THREE.Object3D();

// Joins colored parts, each [geometry, color, [x, y, z], turn, size], into one mesh
function bake(parts) {
  const faces = new Faces();
  const v = new THREE.Vector3();
  for (const [geometry, color, at, turn = [0, 0, 0], size = [1, 1, 1]] of parts) {
    place.position.set(...at);
    place.rotation.set(turn[0], turn[1], turn[2], turn[3] || 'XYZ');
    place.scale.set(...size);
    place.updateMatrix();
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const { r, g, b } = new THREE.Color(color);
    for (let i = 0; i < flat.attributes.position.count; i++) {
      v.fromBufferAttribute(flat.attributes.position, i).applyMatrix4(place.matrix);
      faces.positions.push(v.x, v.y, v.z);
      faces.colors.push(r, g, b);
    }
  }
  return faces.mesh(tinted, { castShadow: true, colored: true });
}

// A round patch of color on the ground
const disc = (x, z, r, color, lift = 0.018, heightAt) =>
  sheet({ loop: circle(x, z, r, 22), lift, cell: heightAt ? 0.25 : 2, heightAt }, paint(color));

// A soft closed line through a few points
const softLoop = (points, steps = 56) =>
  new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true)
    .getPoints(steps)
    .slice(0, -1)
    .map(({ x, z }) => ({ x, z }));

// A smooth edge down the right side, and the same on the left
function mirrored(right) {
  const line = new THREE.CatmullRomCurve3(right.map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(right.length * 3).map(({ x, z }) => ({ x, z }));
  return loopOf(line, [...line].reverse().map(({ x, z }) => ({ x: -x, z })));
}

const curbsAlong = (points, more) =>
  points.slice(1).map((b, i) => ({ x1: points[i].x, z1: points[i].z, x2: b.x, z2: b.z, ...more }));

// ============================================================================
// SANDCASTLE: up the sand and over the drawbridge, through the gate and past the end of the inner wall
// ============================================================================
function createSandcastle() {
  const TOP = 0.42;
  const [lane, half, front, back] = [1.15, 3.1, 0.9, -6.6];
  const loop = [[-lane, 6.8], [lane, 6.8], [lane, front], [half, front], [half, back], [-half, back], [-half, front], [-lane, front]].map(point);
  const wood = { restitution: 0.7, material: 'stone', built: true };
  const towers = [
    [-half, front, 0.5, 0.75], [half, front, 0.5, 0.75], [-half, back, 0.56, 1.3], [half, back, 0.56, 1.3],
  ];
  const keep = { x: 0.75, z: -2.6, r: 0.46 };
  return makeHole({
    id: 401,
    tee: { x: 0, z: 5.7 },
    cup: { x: -1.5, z: -4.8 },
    camera: { yaw: 0.05, pitch: 0.58, dist: 9.4 },
    areas: [{ loop, cell: 0.4 }],
    heightAt: (x, z) => TOP * smooth((4.6 - z) / 2),
    curbs: [-2.48, -2.72].map((z) => ({ x1: -half, z1: z, x2: keep.x, z2: z, material: 'stone' })),
    circles: [...towers.map(([x, z, r]) => ({ x, z, r, ...wood })), { ...keep, ...wood }],
    decorate(group) {
      group.add(sheet({ loop: roundedRect(-4.35, 4.35, -7.7, 2.3, 1.2), lift: -0.3, cell: 1.5 }, waterMat));
      const parts = [];
      const tower = (x, z, r, h, base = -0.35) => {
        const foot = TOP + base;
        parts.push([barrel(r * 0.86, r, h - base, 14), SAND[0], [x, foot + (h - base) / 2, z]]);
        parts.push([barrel(r * 1.02, r * 0.9, 0.12, 14), SAND[1], [x, TOP + h, z]]);
        for (let i = 0; i < 6; i++) {
          const a = i * 60 * RAD;
          parts.push([block(0.17, 0.16, 0.17), SAND[0], [x + Math.cos(a) * r * 0.82, TOP + h + 0.13, z + Math.sin(a) * r * 0.82], [0, -a, 0]]);
        }
      };
      towers.forEach(([x, z, r, h]) => tower(x, z, r, h));
      [-1, 1].forEach((s) => tower(s * (lane + 0.36), front - 0.02, 0.3, 0.62));
      tower(keep.x, keep.z, keep.r, 0.42, 0);
      parts.push([block(half + keep.x, 0.26, 0.24), SAND[1], [(keep.x - half) / 2, TOP + 0.13, keep.z]]);
      for (let x = -2.8; x < 0.3; x += 0.5) parts.push([block(0.26, 0.1, 0.25), SAND[0], [x, TOP + 0.31, keep.z]]);

      // The walls stand outside the rails, with a tooth every other step
      const wall = (x, z, long, turn) => {
        parts.push([block(long, 1.05, 0.26), SAND[1], [x, TOP - 0.25, z], [0, turn, 0]]);
        for (let d = -long / 2 + 0.2; d < long / 2; d += 0.5) {
          parts.push([block(0.26, 0.2, 0.27), SAND[0], [x + Math.cos(turn) * d, TOP + 0.36, z + Math.sin(turn) * d], [0, turn, 0]]);
        }
      };
      wall(0, back - 0.32, half * 2, 0);
      [-1, 1].forEach((s) => {
        wall(s * (half + 0.32), (front + back) / 2, front - back, Math.PI / 2);
        wall(s * (half + lane) * 0.52, front + 0.3, 1.1, 0);
      });
      // Shells pressed into the front, and the bucket and spade it was built with
      [-2.75, -2.1, 2.1, 2.75].forEach((x, i) => parts.push([pebble(0.11, 0), [0xff8fa3, CREAM][i % 2], [x, 0.36, front + 0.46], [0, 0, 0], [1, 1, 0.4]]));
      parts.push([barrel(0.42, 0.3, 0.62, 12), 0xe2333f, [-3.4, -0.04, 4.3]], [barrel(0.45, 0.45, 0.07, 12), 0xffc93c, [-3.4, 0.27, 4.3]]);
      parts.push([barrel(0.37, 0.37, 0.05, 12), SAND[2], [-3.4, 0.3, 4.3]]);
      parts.push([barrel(0.05, 0.05, 1.1, 6), 0xffc93c, [3.2, 0.2, 4.5], [0.2, 0, -0.25]], [block(0.42, 0.5, 0.07), 0x3a8fe0, [3.05, -0.3, 4.4], [0.2, 0, -0.25]], [block(0.34, 0.08, 0.08), 0x3a8fe0, [3.33, 0.74, 4.6], [0.2, 0, -0.25]]);
      group.add(bake(parts));

      const planks = new Faces();
      for (let i = 0; i < 6; i++) planks.box(0, TOP + 0.002, 2.35 - i * 0.24, lane * 2 - 0.04, 0.016, 0.2);
      group.add(planks.mesh(MATS.timber));
      const flags = [[-half, front, 0.75], [half, front, 0.75], [-half, back, 1.3], [half, back, 1.3], [keep.x, keep.z, 0.42]].map(([x, z, h], i) => {
        add(group, barrel(0.02, 0.02, 0.6, 5), MATS.creamWhite, x, TOP + h + 0.36, z);
        const flag = new THREE.Group();
        flag.position.set(x, TOP + h + 0.56, z);
        add(flag, block(0.32, 0.18, 0.02), paint([0xe2333f, 0x3a8fe0, 0xffc93c, 0x35c08a, 0xf2600c][i]), 0.17, 0, 0);
        group.add(flag);
        return flag;
      });
      return (dt, elapsed) => flags.forEach((f, i) => (f.rotation.y = Math.sin(elapsed * 2.8 + i) * 0.35));
    },
  });
}

// ============================================================================
// FLIP-FLOP: a sandal from its toes to its heel. Round the strap to the heel, and back up between its two ends
// ============================================================================
function createFlipFlop() {
  const loop = softLoop([
    [0.3, 6.9], [1.7, 6.3], [2.45, 4.5], [2.6, 2.2], [2.45, 0], [1.95, -2.4], [1.85, -4.6], [1.25, -6.3], [0, -6.95],
    [-1.25, -6.3], [-1.85, -4.6], [-1.9, -2.4], [-2.4, 0], [-2.7, 2.2], [-2.5, 4.4], [-1.4, 6.3],
  ]);
  const apex = [-0.2, 2.9];
  const straps = [[apex, [-0.8, 2.1], [-1.15, 1.2], [-1.3, 0.35]], [apex, [0.5, 2.1], [1.0, 1.2], [1.25, 0.35]]].map((s) => s.map(point));
  return makeHole({
    id: 402,
    tee: { x: 0, z: 5.6 },
    cup: { x: -0.1, z: 1.0 },
    camera: { yaw: 0.04, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.8 }],
    curbs: straps.flatMap((s) => {
      const { left, right } = laneEdges(s, () => 0.15);
      return curbsAlong([...left, ...right.reverse()], { restitution: 0.8 });
    }),
    decorate(group) {
      const [teal, deep] = [paint(0x3ecfc0), paint(0x2bb5a8)];
      group.add(sheet({ loop, cell: 1.2, lift: 0.01 }, teal));
      group.add(pattern({ loop, cell: 0.42, lift: 0.014, on: (x, z) => Math.floor((z + 20) / 0.42) % 3 === 0 }, deep));
      // The strap is a wall to the ball, until it arches up and over the way round
      const strap = new Faces();
      const width = 0.17;
      straps.forEach((line, s) => {
        const side = s ? 1 : -1;
        const end = line.at(-1);
        const ribbon = [
          ...line.map((p, i) => ({ ...p, y: 0.25 + i * 0.02, low: 0 })),
          ...[[0.45, 0.52], [0.9, 0.6], [1.3, 0.42], [1.55, -0.1]].map(([d, y]) => ({ x: end.x + side * d, z: end.z - d * 0.35, y, low: y - 0.09 })),
        ];
        ribbon.slice(1).forEach((b, i) => {
          const a = ribbon[i];
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          const [nx, nz] = [((b.z - a.z) / len) * width * side, (-(b.x - a.x) / len) * width * side];
          const at = (p, k, y) => [p.x + nx * k, y, p.z + nz * k];
          strap.quad(at(a, 1, a.y), at(b, 1, b.y), at(b, -1, b.y), at(a, -1, a.y), [0, 1, 0]);
          [-1, 1].forEach((k) => strap.quad(at(a, k, a.y), at(b, k, b.y), at(b, k, b.low), at(a, k, a.low), [nx * k, 0, nz * k]));
        });
      });
      group.add(strap.mesh(paint(0xff5d8f, 0.45), { castShadow: true }));
      const petals = Array.from({ length: 6 }, (_, i) => [pebble(0.17, 0), 0xffc93c, [apex[0] + Math.cos(i * 60 * RAD) * 0.22, 0.32, apex[1] + Math.sin(i * 60 * RAD) * 0.22], [0, 0, 0], [1, 0.45, 1]]);
      group.add(bake([[barrel(0.2, 0.22, 0.26, 10), 0xff5d8f, [apex[0], 0.13, apex[1]]], ...petals, [pebble(0.14, 0), 0xf2600c, [apex[0], 0.37, apex[1]]]]));
    },
  });
}

// ============================================================================
// BEACH BALL: big light balls lie about in front of the cup. Knock them aside, or go round
// ============================================================================
const BALL_COLORS = [0xf04a4a, CREAM, 0x3a8fe0, CREAM, 0xffc93c, CREAM];

function beachBall({ r }) {
  const ball = new THREE.Group();
  const slices = BALL_COLORS.map((color, i) => [new THREE.SphereGeometry(r, 2, 10, (i * Math.PI) / 3, Math.PI / 3), color, [0, 0, 0]]);
  const skin = bake([...slices, [barrel(r * 0.2, r * 0.2, 0.02, 10), CREAM, [0, r, 0]]]);
  skin.position.y = r;
  skin.rotation.set(0.9, 0, 0.4);
  ball.add(skin);
  return ball;
}

function createBeachBall() {
  const mid = { x: 0, z: -2.5, r: 3.9 };
  const toys = [];
  const build = (stone) => {
    const ball = beachBall(stone);
    toys.push({ ball, skin: ball.children[0], r: stone.r });
    return ball;
  };
  return makeHole({
    id: 403,
    tee: { x: 0, z: 5.7 },
    cup: { x: 1.05, z: -5.2 },
    camera: { yaw: 0.03, pitch: 0.56, dist: 9.2 },
    areas: [{ loop: onStem(mid.x, mid.z, () => mid.r, 1.1, 6.8, 44), cell: 0.8 }],
    stones: [[-0.1, -2.3, 0.6], [-1.3, -3.9, 0.5], [1.9, -3.4, 0.52], [0.95, -0.9, 0.44], [-1.5, -1.3, 0.5]].map(([x, z, r]) => ({ x, z, r, build })),
    decorate(group) {
      BALL_COLORS.forEach((color, i) => {
        const wedge = [{ x: mid.x, z: mid.z }, ...arc(mid.x, mid.z, mid.r - 0.06, i * 60 + 12, i * 60 + 72, 8)];
        group.add(sheet({ loop: wedge, cell: 2, lift: 0.012 }, paint(color, 0.6)));
      });
      group.add(disc(mid.x, mid.z, 0.62, 0xf2600c, 0.02));
      const rolled = toys.splice(0); // A new try builds new ones
      const last = rolled.map(() => null);
      const spin = new THREE.Quaternion();
      const axis = new THREE.Vector3();
      return () =>
        rolled.forEach(({ ball, skin, r }, i) => {
          ball.rotation.y = 0;
          const { x, z } = ball.position;
          if (last[i]) {
            const [dx, dz] = [x - last[i].x, z - last[i].z];
            const gone = Math.hypot(dx, dz);
            if (gone > 1e-5) skin.quaternion.premultiply(spin.setFromAxisAngle(axis.set(dz / gone, 0, -dx / gone), gone / r));
          }
          last[i] = { x, z };
        });
    },
  });
}

// ============================================================================
// CRAB WALK: three crabs scuttle from side to side, and rest a while in between
// ============================================================================
function crab(color) {
  const legs = [-1, 1].flatMap((s) =>
    [-0.2, 0, 0.2].map((z) => [block(0.34, 0.06, 0.07), color, [s * 0.4, 0.12, z], [0, s * z * 2, -s * 0.5]])
  );
  const body = bake([
    [pebble(0.34, 1), color, [0, 0.24, 0], [0, 0, 0], [1.1, 0.6, 0.85]],
    ...legs,
    ...[-0.12, 0.12].flatMap((x) => [
      [barrel(0.025, 0.025, 0.2, 5), color, [x, 0.46, 0.14]],
      [pebble(0.075, 1), CREAM, [x, 0.58, 0.14]],
      [pebble(0.04, 0), INK, [x, 0.59, 0.2]],
    ]),
  ]);
  const claws = [-1, 1].map((s) => {
    const claw = bake([
      [block(0.09, 0.08, 0.24), color, [0, 0, 0.1], [0, s * 0.3, 0]],
      [pebble(0.15, 0), color, [s * 0.05, 0.03, 0.28], [0, 0, 0], [0.8, 0.7, 1.1]],
      [spike(0.05, 0.16, 4), CREAM, [s * 0.05, 0.05, 0.43], [Math.PI / 2, 0, 0]],
    ]);
    claw.position.set(s * 0.34, 0.26, 0.16);
    return claw;
  });
  const all = new THREE.Group();
  all.add(body, ...claws);
  return { all, claws };
}

// Goes from one side to the other in `run` seconds, then waits for `rest` seconds
function scuttle({ x, z, reach, run, rest, phase = 0, ...size }) {
  const thing = { x, z, vx: 0, vz: 0, restitution: 0.6, material: 'wood', built: true, ...size };
  thing.move = (elapsed) => {
    const half = run + rest;
    const t = (((elapsed + phase) % (2 * half)) + 2 * half) % (2 * half);
    const way = t < half ? 1 : -1;
    const u = Math.min(1, (t % half) / run);
    thing.x = x + way * reach * (2 * smooth(u) - 1);
    thing.vx = u < 1 ? (way * reach * 12 * u * (1 - u)) / run : 0;
  };
  thing.move(0);
  return thing;
}

function createCrabWalk() {
  const line = Array.from({ length: 24 }, (_, i) => ({ x: 0.75 * Math.sin((i / 23) * Math.PI * 2), z: 6.5 - (i * 13.1) / 23 }));
  const { left, right } = laneEdges(line, (t) => 1.35 + 0.65 * smooth(t * 5));
  const loop = loopOf(left, [...right].reverse());
  const crabs = [
    scuttle({ x: 0.7, z: 2.5, reach: 0.95, run: 1.1, rest: 1.3, r: 0.4 }),
    scuttle({ x: 0.05, z: -0.4, reach: 0.95, run: 1.0, rest: 1.2, phase: 1.2, r: 0.4 }),
    scuttle({ x: -0.65, z: -3.2, reach: 0.95, run: 0.9, rest: 1.3, phase: 3, r: 0.4 }),
  ];
  return makeHole({
    id: 404,
    tee: { x: 0, z: 5.8 },
    cup: { x: -0.3, z: -5.5 },
    camera: { yaw: 0.03, pitch: 0.58, dist: 9.4 },
    areas: [{ loop, cell: 0.6 }],
    circles: crabs,
    decorate(group) {
      // Wet sand where each crab walks, with its tracks
      crabs.forEach(({ z }, i) => {
        const mid = [0.7, 0.05, -0.65][i];
        group.add(sheet({ loop: roundedRect(mid - 1.75, mid + 1.75, z - 0.62, z + 0.62, 0.5), cell: 1, lift: 0.012 }, paint(SAND[1], 0.95)));
        const prints = new Faces();
        for (let x = -1.3; x <= 1.31; x += 0.29) [-0.22, 0.22].forEach((d) => prints.box(mid + x, 0.012, z + d, 0.07, 0.01, 0.13, d));
        group.add(prints.mesh(paint(SAND[2], 0.95)));
      });
      const walkers = [0xf04a3a, 0xf2811c, 0xe0335a].map((color, i) => {
        const c = crab(color);
        c.all.position.z = crabs[i].z;
        group.add(c.all);
        return c;
      });
      // Their burrows and a few rocks beside the lane
      group.add(bake([[3.3, 3.4], [-3.0, -0.6], [3.1, -3.6], [-3.4, 4.6]].flatMap(([x, z], i) => [
        [pebble(0.5, 0), 0x9a8f86, [x, -0.2, z], [i, i, 0], [1.2, 0.7, 1]],
        [pebble(0.3, 0), 0xb3a89c, [x + 0.5, -0.24, z + 0.3], [0, i, 1]],
        [pebble(0.12, 0), 0xff8fa3, [x - 0.3, -0.26, z + 0.6]],
      ])));
      return (dt, elapsed) =>
        crabs.forEach((c, i) => {
          c.move(elapsed);
          const { all, claws } = walkers[i];
          const going = Math.min(1, Math.abs(c.vx));
          all.position.set(c.x, Math.abs(Math.sin(elapsed * 17)) * 0.05 * going, c.z);
          all.rotation.z = Math.sin(elapsed * 17) * 0.07 * going;
          claws.forEach((claw, k) => (claw.rotation.x = -Math.max(0, Math.sin(elapsed * 3 + k * 2 + i)) * 0.7 * (1 - going)));
        });
    },
  });
}

// ============================================================================
// SEASHELL: grooves fan out from the hinge and lead the ball along. A pearl lies in the one with the cup
// ============================================================================
function createSeashell() {
  const hinge = { x: 0, z: 3.1 };
  const STEP = 19; // Degrees from one groove to the next
  const reach = (deg) => 9.0 - 4.6 * smooth((Math.abs(deg) - 8) / 62); // How long the shell is that way
  const toward = (deg, d) => ({ x: hinge.x + Math.sin(deg * RAD) * d, z: hinge.z - Math.cos(deg * RAD) * d });
  const cup = toward(-2 * STEP, 5.9);
  const pearls = [[-2, 3.5], [1, 4.6], [0, 6.6]].map(([k, d]) => ({ ...toward(k * STEP, d), r: 0.34, restitution: 0.7, material: 'stone', built: true }));
  const rim = [];
  for (let deg = -76; deg <= 76; deg += 2) rim.push(toward(deg, reach(deg) - 0.18 + 0.24 * Math.abs(Math.cos(((deg / STEP) * Math.PI)))));
  const heightAt = (x, z) => {
    const d = Math.hypot(x - hinge.x, z - hinge.z);
    if (z > hinge.z || d < 0.8) return 0;
    const deg = Math.atan2(x - hinge.x, hinge.z - z) / RAD;
    const calm = smooth((Math.hypot(x - cup.x, z - cup.z) - 0.4) / 0.7) * smooth((74 - Math.abs(deg)) / 16);
    return calm * smooth((d - 1.4) / 2.4) * 0.1 * (1 - Math.cos((deg / STEP) * Math.PI * 2));
  };
  const ears = [[1.95, 2.35], [1.95, 3.6], [1.1, 3.9], [1.1, 6.8]];
  const loop = loopOf(rim, ears.map(point), [...ears].reverse().map(([x, z]) => ({ x: -x, z })));
  return makeHole({
    id: 405,
    tee: { x: 0, z: 5.8 },
    cup,
    camera: { yaw: 0.03, pitch: 0.58, dist: 9.4 },
    areas: [{ loop, cell: 0.24 }],
    heightAt,
    circles: pearls,
    decorate(group) {
      const shell = loop.filter((p) => p.z < 3.7);
      // Close to the ground by the cup, so it doesn't cover it
      const above = (x, z) => heightAt(x, z) + 0.012 + 0.02 * smooth((Math.hypot(x - cup.x, z - cup.z) - 0.3) / 0.4);
      group.add(sheet({ loop: shell, heightAt: above, cell: 0.24, lift: 0 }, paint(0xffc2b0, 0.6)));
      // A band of color between two angles, from one part of the way to the rim to another
      const band = (faces, from, to, near, far, lift) => {
        const steps = [Math.ceil((to - from) / 2.4), Math.ceil((far - near) * 22)];
        const at = (i, j) => {
          const deg = from + ((to - from) * i) / steps[0];
          const { x, z } = toward(deg, reach(deg) * (near + ((far - near) * j) / steps[1]));
          return [x, above(x, z) + lift, z];
        };
        for (let i = 0; i < steps[0]; i++) for (let j = 0; j < steps[1]; j++) faces.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [0, 1, 0]);
      };
      const ridges = new Faces();
      for (let k = -4; k < 4; k++) band(ridges, (k + 0.5) * STEP - 4.5, (k + 0.5) * STEP + 4.5, 0.16, 0.98, 0.01);
      const growth = new Faces();
      [0.42, 0.68, 0.9].forEach((far) => band(growth, -74, 74, far - 0.022, far, 0.018));
      group.add(ridges.mesh(paint(0xff8f82, 0.6)), growth.mesh(paint(0xfff0e6, 0.6)));
      // Pearls
      const pearl = paint(0xfff4f8, 0.15);
      [[-3.7, 4.3, 0.42], [-3.0, 5.0, 0.24], [3.6, 4.6, 0.3]].forEach(([x, z, r]) => add(group, pebble(r, 2), pearl, x, r - 0.35, z));
      pearls.forEach(({ x, z, r }) => add(group, pebble(r, 2), pearl, x, r - 0.03, z));
    },
  });
}

// ============================================================================
// STARFISH: five arms round a hump that turns the ball aside. The cup is in the arm on the left
// ============================================================================
function createStarfish() {
  const mid = { x: 0, z: -1.9 };
  const arm = (deg) => {
    const off = Math.abs(((((deg - 90) % 72) + 108) % 72) - 36) * RAD;
    const side = 1.62 / (Math.sin(off) + 0.17 * Math.cos(off));
    return (side ** -7 + 4.58 ** -7) ** (-1 / 7);
  };
  const along = (deg, d) => [mid.x + Math.cos(deg * RAD) * d, mid.z + Math.sin(deg * RAD) * d];
  const [cx, cz] = along(162, 3.6);
  const loop = onStem(mid.x, mid.z, arm, 0.95, 6.8, 80);
  const heightAt = (x, z) => 0.42 * (1 - smooth((Math.hypot(x - mid.x, z - mid.z) - 0.1) / 1.75));
  return makeHole({
    id: 406,
    tee: { x: 0, z: 5.7 },
    cup: { x: cx, z: cz },
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.4 },
    areas: [{ loop, cell: 0.3 }],
    heightAt,
    decorate(group) {
      const [first, ...rest] = loop.filter((p) => p.z < 3.5);
      const skin = [first, { x: -0.95, z: 3.6 }, { x: 0.95, z: 3.6 }, ...rest];
      group.add(sheet({ loop: skin, heightAt, cell: 0.3, lift: 0.014 }, paint(0xff8a4c, 0.8)));
      // Pale bumps in rows, smaller towards the tips
      const dots = new Faces();
      const dot = (x, z, size) => {
        const at = (k) => {
          const [px, pz] = [x + Math.cos(k * 60 * RAD) * size, z + Math.sin(k * 60 * RAD) * size];
          return [px, heightAt(px, pz) + 0.03, pz];
        };
        for (let k = 0; k < 6; k++) dots.tri([x, heightAt(x, z) + 0.034, z], at(k), at(k + 1), [0, 1, 0]);
      };
      dot(mid.x, mid.z, 0.2);
      [90, 18, -54, -126, 162].forEach((deg) => {
        for (let d = 0.55; d < 4.4; d += 0.42) {
          const [x, z] = along(deg, d);
          if (Math.hypot(x - cx, z - cz) > 0.42) dot(x, z, 0.14 - d * 0.018);
          [-1, 1].forEach((s) => {
            const [sx, sz] = along(deg + s * (24 - d * 2), d + 0.2);
            if (d > 0.9 && d < 3.8 && Math.hypot(sx - cx, sz - cz) > 0.42) dot(sx, sz, 0.1 - d * 0.012);
          });
        }
      });
      group.add(dots.mesh(paint(0xffe3c4, 0.7)));
      // A few small ones creep about on the sand
      const small = [[-3.6, 3.4, 0xffc93c], [3.5, 2.9, 0xe0335a], [-0.4, -7.4, 0xb06be0]].map(([x, z, color], n) => {
        const star = bake([0, 72, 144, 216, 288].map((deg) => [spike(0.17, 0.6, 5), color, [Math.sin(deg * RAD) * 0.28, 0.06, Math.cos(deg * RAD) * 0.28], [Math.PI / 2, 0, -deg * RAD], [1, 1, 0.5]]).concat([[pebble(0.2, 1), color, [0, 0.08, 0], [0, 0, 0], [1, 0.6, 1]]]));
        star.position.set(x, -0.35, z);
        star.rotation.y = n;
        group.add(star);
        return star;
      });
      return (dt, elapsed) => small.forEach((s, i) => (s.rotation.y = i + Math.sin(elapsed * 0.5 + i * 2) * 0.6));
    },
  });
}

// ============================================================================
// TURTLE ISLAND: a turtle asleep in the sea. Over its shell and past the palm to the head, or round by the flippers
// ============================================================================
function createTurtleIsland() {
  const shell = { x: 0, z: -0.8, r: 2.45, high: 0.8 };
  const palm = { x: 0.05, z: -0.8, r: 0.2 };
  const body = mirrored([
    [0.95, 3.6], [1.3, 2.95], [2.3, 3.1], [3.4, 3.2], [3.7, 2.3], [3.15, 1.2], [3.2, -0.3], [3.35, -1.5], [4.1, -2.5], [4.35, -3.7],
    [3.7, -4.2], [2.6, -3.6], [1.35, -4.0], [0.95, -4.7], [1.3, -5.4], [1.3, -6.2], [0.75, -6.95], [0.05, -7.1],
  ]);
  const loop = loopOf([{ x: -0.95, z: 6.8 }, { x: 0.95, z: 6.8 }], body);
  const heightAt = (x, z) => shell.high * (1 - smooth(Math.hypot(x - shell.x, z - shell.z) / shell.r));
  return makeHole({
    id: 407,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0.3, z: -6.0 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.6 },
    areas: [{ loop, cell: 0.3 }],
    heightAt,
    circles: [{ ...palm, restitution: 0.6, material: 'wood', built: true }],
    decorate(group) {
      const sea = add(group, new THREE.CircleGeometry(6, 30).rotateX(-Math.PI / 2), waterMat, 0, -0.3, -1.4);
      sea.castShadow = false;
      group.add(sheet({ loop: body, heightAt, cell: 0.3, lift: 0.012 }, paint(0x9ad17a, 0.8)));
      group.add(sheet({ loop: circle(shell.x, shell.z, shell.r * 0.95, 30), heightAt, cell: 0.24, lift: 0.028 }, paint(0x3f7d4f, 0.7)));
      const plate = (x, z, size, faces) => {
        const loopAt = Array.from({ length: 6 }, (_, k) => ({ x: x + Math.cos(k * 60 * RAD) * size, z: z + Math.sin(k * 60 * RAD) * size }));
        faces.push(sheet({ loop: loopAt, heightAt, cell: 0.24, lift: 0.044 }, faces.color));
      };
      const [pale, warm] = [paint(0x74b45c, 0.7), paint(0xd9b45a, 0.7)];
      const plates = Object.assign([], { color: warm });
      plate(shell.x, shell.z, 0.68, plates);
      plates.color = pale;
      for (let k = 0; k < 6; k++) plate(shell.x + Math.cos((k * 60 + 30) * RAD) * 1.3, shell.z + Math.sin((k * 60 + 30) * RAD) * 1.3, 0.66, plates);
      group.add(...plates);
      // Freckles on the flippers, and the eyes
      const freckles = [[3.4, 2.4], [3.75, -3.2], [3.3, -2.9], [3.0, 2.7], [3.95, -3.7]].flatMap(([x, z]) => [[x, z], [-x, z]]);
      freckles.forEach(([x, z], i) => group.add(disc(x, z, 0.13 + (i % 3) * 0.04, 0x6fae58)));
      group.add(bake([-1, 1].flatMap((s) => [
        [pebble(0.33, 1), 0x9ad17a, [s * 1.52, 0.1, -6.2]],
        [pebble(0.24, 1), CREAM, [s * 1.54, 0.2, -6.02]],
        [pebble(0.13, 1), INK, [s * 1.52, 0.24, -5.86]],
      ])));
      // The palm leans aside, so the way to the cup stays in sight
      const trunk = Array.from({ length: 5 }, (_, i) => [barrel(0.11 - i * 0.008, 0.15 - i * 0.008, 0.32, 7), i % 2 ? 0xa8733f : 0xb9824b, [palm.x - i * i * 0.045, shell.high + 0.12 + i * 0.29, palm.z], [0, 0, i * 0.09]]);
      const crown = bake(Array.from({ length: 7 }, (_, i) => i * 51.4 * RAD).flatMap((a, i) => [
        [block(0.5, 0.04, 0.2), [0x2f9d4f, 0x3fb35e][i % 2], [Math.cos(a) * 0.25, 0.04, Math.sin(a) * 0.25], [0, -a, 0.15]],
        [block(0.45, 0.04, 0.14), [0x2f9d4f, 0x3fb35e][i % 2], [Math.cos(a) * 0.66, -0.04, Math.sin(a) * 0.66], [0, -a, -0.6]],
      ]).concat([[pebble(0.09, 0), 0x7a5230, [0.08, -0.08, 0.1]], [pebble(0.09, 0), 0x7a5230, [-0.09, -0.08, 0.08]]]));
      crown.position.set(palm.x - 0.78, shell.high + 1.5, palm.z);
      group.add(bake(trunk), crown);
      return (dt, elapsed) => {
        sea.position.y = -0.3 + Math.sin(elapsed * 1.3) * 0.02;
        crown.rotation.z = Math.sin(elapsed * 1.2) * 0.06;
      };
    },
  });
}

// ============================================================================
// TIDE POOLS: the water in each pool goes round, and takes the ball along to one side or the other
// ============================================================================
function createTidePools() {
  const pools = [
    { x: -1.35, z: 1.7, r: 1.3, spin: -1 },
    { x: 1.55, z: -0.5, r: 1.35, spin: -1 },
    { x: -1.4, z: -3.0, r: 1.45, spin: 1 },
  ];
  const rocks = [[0.55, -3.0, 0.42], [1.4, -3.05, 0.48], [2.3, -2.95, 0.46], [3.05, -2.8, 0.4], [0.15, 0.6, 0.32], [-2.85, -0.75, 0.42], [0.5, -4.7, 0.3]].map(([x, z, r]) => ({ x, z, r, restitution: 0.7, material: 'stone', built: true }));
  return makeHole({
    id: 408,
    tee: { x: 0, z: 5.8 },
    cup: { x: 1.75, z: -5.0 },
    camera: { yaw: 0.03, pitch: 0.58, dist: 9.4 },
    areas: [{ loop: loopOf([{ x: -1.1, z: 6.8 }, { x: 1.1, z: 6.8 }], mirrored([[1.1, 4.6], [1.6, 3.8], [2.9, 2.9], [3.3, 1.4], [3.15, 0], [3.5, -1.6], [3.35, -3.4], [3.3, -4.9], [2.6, -6.3], [1.2, -6.8], [0.05, -6.75]])), cell: 0.7 }],
    circles: rocks,
    patches: pools.map((p) => ({
      type: 'fairway',
      friction: 0.5,
      covers: (x, z) => Math.hypot(x - p.x, z - p.z) < p.r,
      // Round and a little outwards, so the water always lets go
      push: (x, z) => {
        const [dx, dz] = [x - p.x, z - p.z];
        const d = Math.hypot(dx, dz) / p.r;
        const pull = (4.3 * smooth(d * 2) * smooth((1 - d) * 5)) / (d * p.r + 0.01);
        return { x: pull * (-p.spin * dz + dx * 0.12), z: pull * (p.spin * dx + dz * 0.12) };
      },
    })),
    decorate(group) {
      const [shallow, deep] = [paint(0x4fd0e0, 0.25), paint(0x2fb4d2, 0.25)];
      const foam = new THREE.MeshBasicMaterial({ color: 0xe8fbff });
      const swirls = pools.map((p) => {
        const rim = Array.from({ length: 26 }, (_, i) => {
          const r = p.r + 0.07 + 0.05 * Math.sin(i * 2.4 + p.x);
          return { x: p.x + Math.cos((i / 26) * Math.PI * 2) * r, z: p.z + Math.sin((i / 26) * Math.PI * 2) * r };
        });
        group.add(sheet({ loop: rim, cell: 3, lift: 0.01 }, paint(SAND[1], 0.95)));
        group.add(sheet({ loop: circle(p.x, p.z, p.r, 26), cell: 3, lift: 0.016 }, shallow));
        group.add(sheet({ loop: circle(p.x, p.z, p.r * 0.6, 20), cell: 3, lift: 0.022 }, deep));
        // Curved strokes of foam show which way the water goes
        const strokes = new Faces();
        [0.36, 0.62, 0.86].forEach((k, ring) => {
          for (let n = 0; n < 3; n++) {
            const from = n * 120 + ring * 45;
            const curve = arc(0, 0, p.r * k, from, from + 62, 7);
            curve.slice(1).forEach((b, i) => {
              const a = curve[i];
              const slim = (j) => 1 + (0.045 * (p.spin > 0 ? j : 7 - j)) / 7 / k;
              strokes.quad([a.x, 0, a.z], [b.x, 0, b.z], [b.x * slim(i + 1), 0, b.z * slim(i + 1)], [a.x * slim(i), 0, a.z * slim(i)], [0, 1, 0]);
            });
          }
        });
        const mesh = strokes.mesh(foam);
        mesh.position.set(p.x, 0.03, p.z);
        group.add(mesh);
        return mesh;
      });
      group.add(bake(rocks.flatMap(({ x, z, r }, i) => [
        [pebble(r * 1.12, 1), [0x8f8a90, 0xa39c9c, 0x7d7a84][i % 3], [x, r * 0.2, z], [0, i * 2, 0], [1, 0.62, 1]],
        [pebble(0.08, 0), CREAM, [x + r * 0.55, r * 0.62, z + r * 0.5]],
        [pebble(0.07, 0), 0xe0335a, [x - r * 0.45, r * 0.72, z + r * 0.4]],
      ])));
      // Anemones and a sea urchin wait for the tide outside
      group.add(bake([[-3.6, 3.7, 0xff7fb0], [3.8, 3.4, 0xb06be0], [-4.1, -4.6, 0xff9a4c]].flatMap(([x, z, color], n) => [
        [barrel(0.24, 0.3, 0.3, 9), color, [x, -0.2, z]],
        ...Array.from({ length: 9 }, (_, i) => [spike(0.06, 0.4, 5), i % 2 ? color : CREAM, [x + Math.cos(i * 0.7) * 0.2, 0.08, z + Math.sin(i * 0.7) * 0.2], [Math.sin(i * 0.7) * 0.6, n, -Math.cos(i * 0.7) * 0.6]]),
      ])));
      return (dt, elapsed) => swirls.forEach((m, i) => (m.rotation.y = -pools[i].spin * elapsed * 1.3));
    },
  });
}

// ============================================================================
// OCTOPUS: slip between the waving arms and up into the head. The cup is the pupil of one eye
// ============================================================================
// A row of round beads as one mesh, for arms that bend
function beads(group, count, color, geometry = pebble(1, 1)) {
  const mesh = new THREE.InstancedMesh(geometry, paint(color, 0.55), count);
  mesh.frustumCulled = false; // It moves out of the bounds it starts with
  mesh.castShadow = true;
  group.add(mesh);
  return (i, x, y, z, size) => {
    place.position.set(x, y, z);
    place.rotation.set(0, 0, 0);
    place.scale.setScalar(size);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function createOctopus() {
  const cup = { x: 1.2, z: -4.3 };
  const eye = { x: -1.2, z: -4.3, r: 0.4, restitution: 0.8, material: 'wood', built: true };
  const JOINTS = 7;
  const arms = [-1.95, -0.65, 0.65, 1.95].map((x, i) =>
    Array.from({ length: JOINTS }, (_, n) => ({ x, z: -0.9 + n * 0.5, vx: 0, vz: 0, r: 0.22 - n * 0.014, restitution: 0.5, material: 'wood', built: true, root: x, i, n }))
  );
  const joints = arms.flat();
  const wave = (elapsed) =>
    joints.forEach((j) => {
      const u = j.n / (JOINTS - 1);
      const a = elapsed * 1.15 + j.i * 0.5 - u * 1.9;
      j.x = j.root + 0.72 * u * Math.sin(a);
      j.vx = 0.72 * u * Math.cos(a) * 1.15;
    });
  joints.forEach((j) => (j.move = wave));
  wave(0);
  const loop = loopOf([{ x: -1.1, z: 6.8 }, { x: 1.1, z: 6.8 }], mirrored([
    [1.1, 4.9], [1.7, 4.1], [3.0, 3.5], [3.45, 2.6], [3.4, 1.2], [3.0, 0], [2.7, -0.8], [3.1, -1.8], [3.65, -3.0], [3.6, -4.4], [2.9, -5.8], [1.6, -6.75], [0.05, -7.05],
  ]));
  return makeHole({
    id: 409,
    tee: { x: 0, z: 5.8 },
    cup,
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.6 },
    areas: [{ loop, cell: 0.8 }],
    circles: [...joints, eye],
    decorate(group) {
      const head = loop.filter((p) => p.z < -0.75);
      group.add(sheet({ loop: head, cell: 2, lift: 0.012 }, paint(0xb06be0, 0.7)));
      group.add(sheet({ loop: loop.filter((p) => p.z < 4.95), cell: 2, lift: 0.005 }, paint(0x58c9dc, 0.5)));
      [cup, eye].forEach(({ x, z }) => group.add(disc(x, z, 0.82, CREAM, 0.0145)));
      [[-2.6, -2.7], [2.6, -2.7]].forEach(([x, z]) => group.add(disc(x, z, 0.34, 0xff9ed0)));
      [[0, -6.1, 0.26], [-0.7, -6.3, 0.16], [0.75, -6.2, 0.18]].forEach(([x, z, r]) => group.add(disc(x, z, r, 0x9350c8)));
      const smile = new Faces();
      const lip = arc(0, -3.1, 0.75, 20, 160, 10);
      lip.slice(1).forEach((b, i) => {
        const a = lip[i];
        const inner = (p) => [p.x * 0.82, 0.02, -3.1 + (p.z + 3.1) * 0.82];
        smile.quad([a.x, 0.02, a.z], [b.x, 0.02, b.z], inner(b), inner(a), [0, 1, 0]);
      });
      group.add(smile.mesh(paint(INK)));
      group.add(bake([
        [pebble(0.44, 1), INK, [eye.x, 0.1, eye.z], [0, 0, 0], [1, 0.75, 1]],
        [pebble(0.12, 1), CREAM, [eye.x + 0.12, 0.4, eye.z + 0.12]],
      ]));
      const skin = beads(group, joints.length * 2, 0xa35cd6);
      const suckers = beads(group, joints.length, 0xffc4e4);
      // Four more arms lie curled up on the sand
      const curls = beads(group, 40, 0x9350c8);
      [[1, 3.55, 0.4], [1, 3.9, -4.4], [-1, 3.55, 0.4], [-1, 3.9, -4.4]].forEach(([s, x, z], k) => {
        for (let n = 0; n < 10; n++) {
          const a = n * 0.5;
          const r = 0.62 - n * 0.045;
          curls(k * 10 + n, s * (x + 0.45 + Math.sin(a) * r * 0.6), -0.12, z + 0.6 - Math.cos(a) * r, 0.24 - n * 0.014);
        }
      });
      return (dt, elapsed) => {
        wave(elapsed);
        joints.forEach((j, i) => {
          const next = arms[j.i][Math.min(JOINTS - 1, j.n + 1)];
          skin(i * 2, j.x, 0.16, j.z, j.r * 1.08);
          skin(i * 2 + 1, (j.x + next.x) / 2, 0.15, (j.z + next.z) / 2, j.r * 1.02);
          suckers(i, j.x, 0.17 + j.r * 0.86, j.z, 0.075);
        });
      };
    },
  });
}

// ============================================================================
// SUBMARINE: round the bulkhead to the conning tower, or dive through a porthole. Green is a short cut, white is a way back
// ============================================================================
function createSubmarine() {
  const wall = -2.2;
  const loop = loopOf(
    [[-1.15, 6.8], [-1.15, 1.4]].map(point),
    arc(-1.7, -0.8, 2.2, 90, 180, 7),
    arc(-1.7, -2.2, 2.2, 180, 270, 7),
    [[0.1, -4.4]].map(point),
    arc(0.6, -6.5, 0.5, 180, 270, 4),
    arc(2.0, -6.5, 0.5, 270, 360, 4),
    arc(1.9, -2.2, 2.2, 286, 360, 6),
    arc(1.9, -0.8, 2.2, 0, 90, 7),
    [[1.15, 1.4], [1.15, 6.8]].map(point)
  );
  const ports = [
    { x: -1.4, z: -0.75, color: 0xe2333f, exit: { x: -2.9, z: -3.3, dir: { x: 1, z: 0 }, speed: 1.0 } },
    { x: 0.6, z: -0.75, color: CREAM, exit: { x: -0.55, z: 3.3, dir: { x: 0, z: -1 }, speed: 0.9 } },
    { x: 2.6, z: -0.75, color: 0x35c08a, exit: { x: 1.3, z: -4.5, dir: { x: 0, z: -1 }, speed: 1.2 } },
  ];
  const hatch = { x: 1.15, z: -3.35, r: 0.42 };
  // The deck sinks a little round a porthole, so a near miss still drops in
  const heightAt = (x, z) =>
    ports.reduce((sum, p) => {
      const d = Math.hypot(x - p.x, z - p.z) / 0.65;
      return d < 1 ? sum - 0.12 * (1 - d) ** 2 * (1 + 2 * d) : sum;
    }, 0);
  return makeHole({
    id: 410,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0.75, z: -6.3 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.6 },
    areas: [{ loop, cell: 0.3 }],
    heightAt,
    curbs: [-0.1, 0.1].flatMap((d) => [{ x1: -2.2, z1: wall + d, x2: 4.1, z2: wall + d, material: 'stone' }]),
    circles: [{ ...hatch, restitution: 0.75, material: 'stone', built: true }],
    tunnels: ports.map(({ x, z, exit }) => ({ x, z, r: 0.38, exit })),
    decorate(group) {
      const hull = loop.filter((p) => p.z < 1.45);
      const below = { loop: hull, heightAt, cell: 0.3 };
      group.add(sheet({ ...below, lift: 0.01 }, paint(0xffcb3d, 0.5)));
      group.add(sheet({ loop: loopOf(arc(-1.7, -0.8, 2.14, 90, 128, 4), arc(1.9, -0.8, 2.14, 52, 90, 4)), cell: 2, lift: 0.016 }, paint(0xe8622a, 0.5)));
      const parts = [[block(6.3, 0.26, 0.2), 0xd99a1f, [0.95, 0.13, wall]]];
      for (let x = -1.9; x < 4; x += 0.45) parts.push([pebble(0.045, 0), CREAM, [x, 0.27, wall]]);
      parts.push([barrel(hatch.r, hatch.r * 1.05, 0.3, 16), 0xe8622a, [hatch.x, 0.15, hatch.z]], [new THREE.TorusGeometry(0.24, 0.045, 5, 16), 0x8c97a6, [hatch.x, 0.36, hatch.z], [Math.PI / 2, 0, 0]]);
      [0, 60, 120].forEach((deg) => parts.push([block(0.46, 0.04, 0.05), 0x8c97a6, [hatch.x, 0.35, hatch.z], [0, deg * RAD, 0]]));
      const dark = 0x12405c;
      ports.forEach(({ x, z, color, exit }) => {
        [[x, z, -0.09], [exit.x, exit.z, 0]].forEach(([px, pz, y]) => {
          parts.push([barrel(0.3, 0.3, 0.02, 18), dark, [px, y + 0.016, pz]]);
          parts.push([new THREE.TorusGeometry(0.35, 0.06, 6, 20), color, [px, y + 0.035, pz], [Math.PI / 2, 0, 0], [1, 1, 0.6]]);
        });
      });
      // The periscope, and the fins at the stern
      parts.push([barrel(0.09, 0.09, 1.9, 9), 0xd99a1f, [2.1, 0.6, -7.35]], [barrel(0.15, 0.15, 0.55, 9), 0xd99a1f, [2.1, 1.55, -7.2], [Math.PI / 2, 0, 0]], [barrel(0.11, 0.11, 0.04, 9), 0x8fe3ff, [2.1, 1.55, -6.91], [Math.PI / 2, 0, 0]]);
      [-1, 1].forEach((s) => parts.push([block(0.75, 0.09, 0.6), 0xe8622a, [-4.0, 0.1, -1.5 + s * 1.35], [0, s * 0.5, 0]]));
      parts.push([barrel(0.12, 0.12, 0.5, 8), 0x8c97a6, [-4.2, 0.1, -1.5], [0, 0, Math.PI / 2]]);
      group.add(bake(parts));
      const screw = bake([0, 1, 2, 3].map((k) => [block(0.06, 0.55, 0.26), 0xc98a35, [0, Math.cos(k * 90 * RAD) * 0.32, Math.sin(k * 90 * RAD) * 0.32], [k * 90 * RAD, 0.5, 0]]).concat([[pebble(0.13, 1), 0xe8622a, [-0.05, 0, 0]]]));
      screw.position.set(-4.5, 0.1, -1.5);
      group.add(screw);
      const bubbles = beads(group, 10, 0xd8f6ff);
      return (dt, elapsed) => {
        screw.rotation.x = elapsed * 4;
        for (let i = 0; i < 10; i++) {
          const t = (elapsed * 0.35 + i / 10) % 1;
          const [x, z] = i < 6 ? [-4.75 - t * 0.5, -1.5 + Math.sin(i * 2.1) * 0.5] : [2.5 + Math.sin(i) * 0.2, -7.4];
          bubbles(i, x + Math.sin(elapsed * 2 + i) * 0.06, 0.1 + t * 1.6, z, Math.sin(t * Math.PI) * 0.13);
        }
      };
    },
  });
}

// ============================================================================
// SURF'S UP: waves roll in from the far beach. One takes a slow ball back with it, a quick one gets over
// ============================================================================
function createSurfsUp() {
  const [FAR, NEAR, WIDE] = [-4.1, 3.5, 3.1];
  const HIGH = 0.3;
  const waves = [0, 1].map(() => ({ z: FAR, size: 0 }));
  const across = (wave, z) => (z - wave.z) / 0.9; // -1 at the back of the wave, 1 at its foot
  const waveAt = (z) => waves.find((w) => w.size > 0 && Math.abs(across(w, z)) < 1);
  const heightAt = (x, z) => {
    const wave = waveAt(z);
    return wave ? HIGH * wave.size * Math.cos((across(wave, z) * Math.PI) / 2) ** 2 : 0;
  };
  const buoys = [[-1.35, 0.9], [1.3, -0.6], [-0.9, -2.8], [0.72, -4.35]].map(([x, z]) => ({ x, z, r: 0.32, restitution: 0.85, material: 'wood', built: true }));
  const loop = loopOf([{ x: -1.15, z: 6.8 }, { x: 1.15, z: 6.8 }], mirrored([
    [1.15, 4.8], [1.9, 4.2], [2.8, 3.7], [WIDE, 2.9], [WIDE, 1], [WIDE, -1.5], [WIDE, -3.6], [2.9, -4.9], [2.2, -6.2], [1.1, -6.85], [0.05, -6.95],
  ]));
  const hole = makeHole({
    id: 411,
    tee: { x: 0, z: 5.8 },
    cup: { x: 1.3, z: -5.6 },
    camera: { yaw: 0.03, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.8 }],
    heightAt,
    circles: buoys,
    patches: [
      {
        type: 'fairway',
        covers: (x, z) => Boolean(waveAt(z)),
        push: (x, z) => ({ x: 0, z: across(waveAt(z), z) > 0 ? 2.8 * waveAt(z).size : 0 }),
      },
    ],
    decorate(group) {
      const bay = (from, to) => ({ loop: [[-WIDE, from], [WIDE, from], [WIDE, to], [-WIDE, to]].map(point), cell: 3 });
      const sand = paint(SAND[0], 0.95);
      group.add(sheet({ loop: loop.filter((p) => p.z < -3.5), cell: 3, lift: 0.01 }, sand));
      group.add(sheet({ loop: loop.filter((p) => p.z > 2.7 && p.z < 4.9), cell: 3, lift: 0.01 }, sand));
      [[0x9fe8ec, -4.4, 3.35], [0x5fd0e2, -3.9, 2.85]].forEach(([color, from, to], i) =>
        group.add(sheet({ ...bay(from, to), lift: 0.014 + i * 0.005 }, paint(color, 0.3)))
      );

      // A wave has the shape that the ball rolls over, with a cap of foam
      const swell = new Faces();
      const STEPS = 12;
      const COLUMNS = 24;
      const at = (k, i) => {
        const u = -1 + (2 * i) / STEPS;
        return [(WIDE - 0.03) * (-1 + (2 * k) / COLUMNS), HIGH * Math.cos((u * Math.PI) / 2) ** 2, u * 0.9];
      };
      for (let k = 0; k < COLUMNS; k++) {
        const foot = 8 + ((k * 5) % 3); // The foam runs down the front in tongues
        for (let i = 0; i < STEPS; i++) {
          swell.color(i > 4 && i < foot ? 0xffffff : i >= foot ? 0x1f8fc4 : 0x2ba3d2);
          swell.quad(at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i + 1), [0, 1, 0]);
        }
      }
      const crests = waves.map(() => swell.mesh(tinted, { colored: true }));
      group.add(...crests);
      group.add(bake(buoys.flatMap(({ x, z, r }) => [
        [barrel(r * 0.95, r, 0.2, 12), 0xe2333f, [x, 0.1, z]],
        [barrel(r * 0.6, r * 0.9, 0.2, 12), CREAM, [x, 0.3, z]],
        [barrel(r * 0.2, r * 0.5, 0.2, 10), 0xe2333f, [x, 0.5, z]],
        [pebble(0.08, 1), 0xffc93c, [x, 0.65, z]],
      ])));
      // Boards stuck in the sand, and a surfer beside the course who rides each wave in
      const board = (x, z, color, lean) => [
        [barrel(0.27, 0.27, 0.06, 14), color, [x, 0.42, z], [Math.PI / 2, 0, lean, 'ZXY'], [1, 1, 3.1]],
        [block(0.07, 1.5, 0.08), CREAM, [x, 0.42, z], [0, 0, -lean]],
      ];
      group.add(bake([...board(-3.6, -5.3, 0xff5d8f, 0.12), ...board(-3.0, -6.2, 0xffc93c, -0.1), ...board(3.3, -5.9, 0x35c08a, 0.1)]));
      const surfer = bake([
        [barrel(0.24, 0.24, 0.06, 14), 0xf2600c, [0, 0, 0], [0, 0, 0], [1, 1, 3]],
        [block(0.13, 0.32, 0.14), 0xe0a878, [0, 0.2, 0.2], [0.35, 0, 0]],
        [block(0.13, 0.32, 0.14), 0xe0a878, [0, 0.2, -0.2], [-0.35, 0, 0]],
        [block(0.24, 0.16, 0.3), 0x3a5fd0, [0, 0.38, 0]],
        [block(0.24, 0.32, 0.26), 0xe0a878, [0, 0.6, 0]],
        [block(0.09, 0.09, 0.46), 0xe0a878, [0, 0.7, 0.3], [-0.3, 0, 0]],
        [block(0.09, 0.09, 0.46), 0xe0a878, [0, 0.7, -0.3], [0.3, 0, 0]],
        [pebble(0.15, 1), 0xe0a878, [0, 0.9, 0]],
        [pebble(0.16, 1), 0xffd35c, [0, 0.96, -0.03]],
      ]);
      group.add(surfer);
      return (dt, elapsed) => {
        waves.forEach((wave, i) => {
          wave.z = FAR + ((elapsed * 1.35 + (i * (NEAR - FAR)) / 2) % (NEAR - FAR));
          wave.size = smooth((wave.z - FAR) / 1.1) * smooth((NEAR - wave.z) / 1.1);
          crests[i].position.set(0, 0.024, wave.z);
          crests[i].scale.y = wave.size + 0.001;
          crests[i].visible = wave.size > 0.02;
        });
        const [wave] = waves;
        surfer.position.set(3.95 + Math.sin(elapsed * 1.7) * 0.18, -0.5 + wave.size * 0.42, wave.z);
        surfer.rotation.set(0, Math.sin(elapsed * 1.7) * 0.35, Math.sin(elapsed * 2.6) * 0.14);
      };
    },
  });
  // The ground gets drawn as it is without a wave
  const build = hole.buildMesh;
  hole.buildMesh = () => {
    waves.forEach((w) => (w.size = 0));
    return build();
  };
  return hole;
}

// ============================================================================
// LIGHTHOUSE: the path winds up round the rock to the light. The slipway goes straight up, without rails
// ============================================================================
function createLighthouse() {
  const TOP = 1.0;
  const slip = { x: 0.9, half: 0.74, foot: 2.2, head: -2.6 };
  const [inner, outer] = [slip.x - slip.half, slip.x + slip.half];
  const loop = [
    [-1.2, 6.8], [outer, 6.8], [outer, slip.foot], [outer, slip.head], [2.2, -3.4], [2.45, -4.7], [1.95, -6.1], [0.8, -6.95], [-0.7, -6.95], [-2.0, -6.35],
    [-3.1, -5.2], [-3.95, -3.6], [-4.3, -1.7], [-4.2, 0.4], [-3.6, 2.2], [-2.5, 3.5], [-1.2, 4.2],
  ].map(point);
  const bay = [[inner, slip.foot], [inner, slip.head], [-0.4, -3.2], [-1.4, -3.3], [-2.2, -2.7], [-2.6, -1.5], [-2.55, 0.1], [-2.1, 1.2], [-1.2, 2.1], [-0.4, 2.45]].map(point);
  const heightAt = (x, z) => {
    if (x > inner - 0.12) {
      const trough = 0.13 * Math.min(1, Math.abs(x - slip.x) / slip.half) ** 2 * smooth((slip.foot - z) / 0.7) * smooth((z - slip.head) / 0.7);
      return TOP * smooth((slip.foot - z) / (slip.foot - slip.head)) + trough;
    }
    const turn = (Math.atan2(z + 0.8, x + 0.6) / RAD + 360 + 60) % 360; // 150 at the front, 330 at the back
    return (TOP / 2) * (smooth((turn - 163) / 52) + smooth((turn - 255) / 52)); // With a landing halfway
  };
  return makeHole({
    id: 412,
    tee: { x: 0.1, z: 5.8 },
    cup: { x: -0.5, z: -5.4 },
    camera: { yaw: 0.05, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, islands: [bay], cell: 0.3, isOpen: (x, z) => z < slip.foot && z > slip.head && (Math.abs(x - inner) < 0.02 || Math.abs(x - outer) < 0.02) }],
    heightAt,
    cliff: [
      { to: TOP * 0.55, out: 0.18, color: 0x9a938c },
      { to: TOP * 0.12, out: 0.2, color: 0x7f7a7a },
      { to: -0.5, out: 0.25, color: 0x67666c },
    ],
    hazard: () => ({ type: 'water', height: -0.22 }),
    decorate(group) {
      const sea = sheet({ loop: circle(-0.6, -1.2, 6.2, 30), lift: -0.24, cell: 1.3 }, waterMat);
      group.add(sea);
      const boards = new Faces();
      for (let z = slip.foot - 0.2; z > slip.head + 0.1; z -= 0.34) {
        const at = (x, dz) => [x, heightAt(x, z + dz) + 0.018, z + dz];
        [-0.68, 0, 0.68].slice(1).forEach((x1, i) => {
          const x0 = [-0.68, 0][i];
          boards.quad(at(slip.x + x0, 0), at(slip.x + x1, 0), at(slip.x + x1, -0.2), at(slip.x + x0, -0.2), [0, 1, 0]);
        });
      }
      group.add(boards.mesh(paint(0xb9b2a8, 0.9)));
      // Boulders in the bay, and the light behind the cup
      const stones = [[-1.3, 0.6, 0.55], [-0.75, -0.6, 0.75], [-1.65, -1.4, 0.6], [-0.7, -2.2, 0.55], [-0.7, 1.3, 0.4], [3.0, 1.2, 0.5], [3.5, -1.4, 0.7], [3.2, 4.4, 0.4], [-3.4, 4.6, 0.6]];
      const [lx, lz] = [1.5, -8.0];
      const parts = stones.map(([x, z, r], i) => [pebble(r, 1), [0x8b8583, 0x787478, 0x9b948d][i % 3], [x, -0.3, z], [i, i * 2, 0], [1, 0.8, 1]]);
      parts.push([barrel(1.0, 1.4, 1.4, 9), 0x7f7a7a, [lx, 0.25, lz]]);
      for (let i = 0; i < 5; i++) parts.push([barrel(0.56 - i * 0.055, 0.61 - i * 0.055, 0.56, 14), i % 2 ? CREAM : 0xe2333f, [lx, 1.2 + i * 0.56, lz]]);
      parts.push([barrel(0.5, 0.42, 0.1, 14), INK, [lx, 3.77, lz]], [spike(0.4, 0.4, 12), 0xe2333f, [lx, 4.4, lz]]);
      parts.push([block(0.24, 0.42, 0.06), INK, [lx, 1.16, lz + 0.6]], [block(0.14, 0.2, 0.06), INK, [lx, 2.35, lz + 0.46]]);
      group.add(bake(parts));
      const glow = new THREE.MeshStandardMaterial({ color: 0xfff0a8, emissive: 0xffd34a, emissiveIntensity: 0.9 });
      add(group, barrel(0.25, 0.25, 0.4, 10), glow, lx, 4.02, lz);
      const lamp = new THREE.Group();
      lamp.position.set(lx, 4.02, lz);
      const ray = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
      [-1, 1].forEach((s) => {
        const beam = add(lamp, new THREE.CylinderGeometry(0.4, 0.08, 2.6, 10, 1, true), ray, s * 1.5, 0, 0);
        beam.rotation.z = -s * Math.PI / 2;
        beam.castShadow = false;
      });
      group.add(lamp);
      return (dt, elapsed) => {
        lamp.rotation.y = elapsed * 0.8;
        glow.emissiveIntensity = 0.8 + Math.sin(elapsed * 3) * 0.2;
        sea.position.y = Math.sin(elapsed * 1.4) * 0.02;
      };
    },
  });
}

// ============================================================================
// MESSAGE IN A BOTTLE: the sea rocks the bottle, and the letter rolls to and fro in it. A marble lies before the neck
// ============================================================================
function createMessageInABottle() {
  const [WIDE, NECK] = [2.6, 0.67];
  const loop = mirrored([
    [0.05, 6.85], [1.6, 6.75], [2.4, 6.2], [WIDE, 5.2], [WIDE, 3], [WIDE, 1], [WIDE, 0.4], [2.35, -0.7], [1.5, -1.6], [0.88, -2.3], [NECK, -3.1], [NECK, -4.5], [NECK, -5.2],
  ].reverse());
  const lip = [[-NECK, -5.3], [-1.02, -5.35], [-1.02, -6.95], [1.02, -6.95], [1.02, -5.35], [NECK, -5.3]].map(point);
  const ROCK = 0.95; // How fast the bottle rocks
  const letter = patrol({ x: 0, z: 1.7, reach: 1.45, speed: ROCK, halfW: 0.25, halfD: 0.95, restitution: 0.5 });
  const marble = { x: 0.05, z: -0.9, r: 0.38, restitution: 0.7, material: 'stone', built: true };
  let tilt = 0;
  const ground = loopOf([...loop.slice(0, loop.length / 2)].reverse(), lip.slice(0).reverse(), [...loop.slice(loop.length / 2)].reverse());
  return makeHole({
    id: 413,
    tee: { x: 0, z: 5.6 },
    cup: { x: 0, z: -6.15 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.6 },
    areas: [{ loop: ground, cell: 0.8 }],
    movingBoxes: [letter],
    circles: [marble],
    patches: [{ type: 'fairway', covers: (x, z) => z < 4.8 && z > -2.6, push: () => ({ x: tilt, z: 0 }) }],
    decorate(group) {
      const sea = sheet({ loop: circle(0, -0.4, 5.6, 30), lift: -0.27, cell: 1.6 }, waterMat);
      group.add(sea);
      group.add(sheet({ loop: ground, cell: 2, lift: 0.008 }, paint(0x9fdcc0, 0.25)));
      const shine = [[[-2.2, 4.6], [-1.9, 4.9], [-1.9, -0.2], [-2.2, -0.4]], [[-1.7, 4.9], [-1.58, 5.0], [-1.58, 1.4], [-1.7, 1.3]], [[-0.55, -3.5], [-0.42, -3.5], [-0.42, -5.1], [-0.55, -5.1]]];
      shine.forEach((s) => group.add(sheet({ loop: s.map(point), cell: 6, lift: 0.014 }, paint(0xd4f5e6, 0.2))));
      add(group, pebble(marble.r, 2), paint(0x3a8fe0, 0.1), marble.x, marble.r - 0.02, marble.z);
      const drift = streaks(group, 0.02, 9, (i, t) => ({ x: ((i * 7) % 5) * 0.95 - 1.9 - Math.cos(t * ROCK) * 0.45, z: 4.2 - i * 0.62 }), 0xe6fff4);

      // A cork at the end of the neck, a shell and a gull's feather on the sea
      group.add(bake([[barrel(0.52, 0.6, 0.62, 12), 0xc99a66, [0, 0.12, -7.55], [Math.PI / 2, 0, 0]], [barrel(0.4, 0.4, 0.02, 12), 0xa87b4b, [0, 0.12, -7.23], [Math.PI / 2, 0, 0]]]));
      const roll = new THREE.Group();
      const length = letter.halfD * 2;
      const paper = bake([
        [barrel(0.24, 0.24, length, 14), 0xfbe8bd, [0, 0, 0], [Math.PI / 2, 0, 0]],
        [barrel(0.255, 0.255, 0.16, 14), 0xe2333f, [0, 0, 0], [Math.PI / 2, 0, 0]],
        [block(0.12, 0.04, 0.2), 0xe2333f, [0, 0.26, 0.05]],
        ...[-1, 1].map((s) => [barrel(0.13, 0.13, 0.02, 10), 0xc9a468, [0, 0, s * (letter.halfD + 0.005)], [Math.PI / 2, 0, 0]]),
        ...[-0.66, -0.48, 0.48, 0.66].map((z) => [block(0.3, 0.02, 0.05), 0x7a5a3a, [0, 0.235, z]]),
      ]);
      roll.add(paper);
      group.add(roll);
      const gull = bake([
        [pebble(0.2, 1), CREAM, [0, 0, 0], [0, 0, 0], [0.8, 0.7, 1.4]], [pebble(0.12, 1), CREAM, [0, 0.17, 0.22]], [spike(0.04, 0.16, 5), 0xf28a1c, [0, 0.16, 0.38], [Math.PI / 2, 0, 0]],
        ...[-1, 1].flatMap((s) => [[block(0.07, 0.1, 0.36), 0x9aa7b8, [s * 0.15, 0.04, -0.06]], [pebble(0.025, 0), INK, [s * 0.08, 0.2, 0.3]]]),
      ]);
      group.add(gull);
      return (dt, elapsed) => {
        letter.move(elapsed);
        tilt = 1.05 * Math.sin(elapsed * ROCK);
        roll.position.set(letter.x, 0.25, letter.z);
        roll.rotation.z = -letter.x / 0.25;
        drift(elapsed);
        sea.position.y = Math.sin(elapsed * ROCK * 2) * 0.03;
        gull.position.set(3.5, -0.2 + Math.sin(elapsed * 1.8) * 0.04, -3.4 + Math.sin(elapsed * 0.3) * 1.2);
        gull.rotation.y = Math.cos(elapsed * 0.3) > 0 ? 0.2 : Math.PI - 0.2;
      };
    },
  });
}

// ============================================================================
// SHIPWRECK: the hull has broken in two. Roll over the plank, or jump the gap off the tilted deck
// ============================================================================
function createShipwreck() {
  const [stern, bow] = [1.7, -0.6]; // Where the two halves break off
  const plank = { x: -1.25, half: 0.68 };
  const LIP = 0.5;
  const [from, to] = [plank.x - plank.half, plank.x + plank.half];
  const onPlank = (x, z) => x >= from && x <= to && z < stern && z > bow;
  const heightAt = (x, z) => {
    if (z < stern + 0.001 && z > bow - 0.001) return 0.11 * (Math.min(1, Math.abs(x - plank.x) / plank.half) ** 2) * smooth((stern - z) / 0.5) * smooth((z - bow) / 0.5);
    if (z >= stern) return LIP * Math.min(1, Math.max(0, (4.1 - z) / (4.1 - stern))) ** 1.4 * smooth((x + 0.45) / 0.6);
    return 0.09 * smooth((z - bow + 0.8) / 0.8) * smooth((x + 0.45) / 0.6);
  };
  const back = [[-1.7, 6.8], [1.7, 6.8], [2.15, 5.0], [2.35, 3.2], [2.4, stern], [0.3, stern], [to, stern], [from, stern], [-2.4, stern], [-2.35, 3.2], [-2.15, 5.0]].map(point);
  const front = [[-2.3, bow], [from, bow], [to, bow], [2.7, bow], [2.65, -2.2], [2.3, -4.0], [1.6, -5.6], [0.55, -7.05], [0.15, -7.05], [-1.1, -5.6], [-2.0, -4.0], [-2.35, -2.2]].map(point);
  const mast = [{ x: -1.25, z: -2.7 }, { x: 2.6, z: -3.5 }];
  const sides = laneEdges(mast, () => 0.13);
  return makeHole({
    id: 414,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0.4, z: -5.9 },
    camera: { yaw: 0.04, pitch: 0.58, dist: 9.6 },
    areas: [
      { loop: back, cell: 0.3, isOpen: (x, z) => Math.abs(z - stern) < 0.01 && (x > 0.3 || (x > from && x < to)) },
      { loop: front, cell: 0.3, isOpen: (x, z) => Math.abs(z - bow) < 0.01 && x > from },
      { built: true, loop: [[from, stern + 0.01], [to, stern + 0.01], [to, bow - 0.01], [from, bow - 0.01]].map(point) },
    ],
    heightAt,
    curbs: curbsAlong([...sides.left, ...sides.right.reverse()], { restitution: 0.65 }),
    patches: [{ type: 'bridge', friction: 0.5, covers: onPlank }],
    hazard: () => ({ type: 'water', height: -0.24 }),
    decorate(group) {
      const sea = sheet({ loop: circle(0, -0.4, 6.2, 30), lift: -0.26, cell: 1.4 }, waterMat);
      group.add(sea);
      const wood = [paint(0xa98a68, 0.9), paint(0x937556, 0.9)];
      [back, front].forEach((deck) => {
        group.add(sheet({ loop: deck, heightAt, cell: 0.3, lift: 0.008 }, wood[0]));
        group.add(pattern({ loop: deck, heightAt, cell: 0.3, lift: 0.0135, on: (x) => Math.floor((x + 9) / 0.3) % 2 === 0 }, wood[1]));
      });
      const boards = new Faces();
      for (let i = 0; i < 3; i++) {
        const [x0, x1] = [from + 0.02 + (i * (to - from)) / 3, from - 0.02 + ((i + 1) * (to - from)) / 3];
        for (let z = stern + 0.1; z > bow - 0.05; z -= 0.2) {
          const at = (x, zz) => [x, heightAt(x, zz) + 0.016, zz];
          boards.quad(at(x0, z), at(x1, z), at(x1, z - 0.2), at(x0, z - 0.2), [0, 1, 0]);
          if (i !== 1) boards.quad(at(i ? to : from, z), at(i ? to : from, z - 0.2), [i ? to : from, -0.08, z - 0.2], [i ? to : from, -0.08, z], [i ? 1 : -1, 0, 0]);
        }
        boards.quad([x0, 0.016, bow - 0.05], [x1, 0.016, bow - 0.05], [x1, -0.08, bow + 0.02], [x0, -0.08, bow + 0.02], [0, 0, 1]);
      }
      group.add(boards.mesh(paint(0xe0b070, 0.8)));

      const parts = [];
      const old = [0x8a6a4a, 0x76583c];
      // Splintered ends at the break, and ribs that stick up along both halves
      for (let i = 0; i < 9; i++) {
        const x = 0.45 + i * 0.22;
        parts.push([block(0.17, 0.05, 0.2 + ((i * 5) % 4) * 0.09), old[i % 2], [x, LIP * smooth((x + 0.45) / 0.6) - 0.06, stern - 0.08 - ((i * 5) % 4) * 0.045], [0.18, 0, 0]]);
        parts.push([block(0.17, 0.05, 0.2 + ((i * 3) % 4) * 0.08), old[i % 2], [x, 0.02, bow + 0.08 + ((i * 3) % 4) * 0.04], [0.25, 0, 0]]);
      }
      [[-1, 2.62, 4.0], [-1, 2.66, 2.4], [1, 2.62, 4.0], [1, 2.66, 2.4], [-1, 2.62, -1.6], [-1, 2.45, -3.0], [1, 2.98, -1.6], [1, 2.75, -3.0], [1, 2.3, -4.6]].forEach(([s, x, z], i) => {
        parts.push([block(0.15, 0.9, 0.17), old[i % 2], [s * (x + 0.06), 0.1, z], [0, 0, -s * 0.24]]);
        parts.push([block(0.13, 0.42 + (i % 3) * 0.12, 0.15), old[i % 2], [s * (x + 0.12), 0.68, z], [0, 0, s * 0.18]]);
      });
      // The fallen mast with what's left of its sail
      const [a, b] = mast;
      const [length, turn] = [Math.hypot(b.x - a.x, b.z - a.z), -Math.atan2(b.z - a.z, b.x - a.x)];
      parts.push([barrel(0.12, 0.14, length, 9), 0x6f4f34, [(a.x + b.x) / 2, 0.13, (a.z + b.z) / 2], [0, turn, Math.PI / 2, 'YXZ']]);
      parts.push([barrel(0.17, 0.17, 0.1, 9), 0xd9a441, [a.x + 0.06, 0.13, a.z], [0, turn, Math.PI / 2, 'YXZ']]);
      parts.push([block(1.5, 0.04, 0.9), 0xf0e6d0, [3.35, 0.05, -3.9], [0.15, turn, -0.25]]);
      // Treasure on the sea bed side, and a barrel adrift
      parts.push([block(0.7, 0.36, 0.45), 0x8a4f2a, [-3.4, -0.1, 0.6], [0, 0.5, 0]], [block(0.74, 0.1, 0.5), 0xffc93c, [-3.4, 0.1, 0.6], [0, 0.5, 0]]);
      for (let i = 0; i < 7; i++) parts.push([pebble(0.1, 0), 0xffd24a, [-3.4 + Math.cos(i) * 0.22, 0.18, 0.6 + Math.sin(i * 2) * 0.13]]);
      group.add(bake(parts));
      const keg = bake([[barrel(0.22, 0.22, 0.6, 10), 0xa8642f, [0, 0, 0], [0, 0, Math.PI / 2]], ...[-0.2, 0.2].map((x) => [barrel(0.235, 0.235, 0.06, 10), 0x4b5563, [x, 0, 0], [0, 0, Math.PI / 2]])]);
      group.add(keg);
      return (dt, elapsed) => {
        sea.position.y = Math.sin(elapsed * 1.4) * 0.02;
        keg.position.set(1.4 + Math.sin(elapsed * 0.5) * 0.5, -0.24 + Math.sin(elapsed * 1.7) * 0.03, 0.5);
        keg.rotation.set(elapsed * 0.4, 0.3 + Math.sin(elapsed * 0.6) * 0.3, 0);
      };
    },
  });
}

// ============================================================================
// THE KRAKEN: round the whirlpool while its arms rise and sink, past the one at the gap, and round the wreckage to the cup
// ============================================================================
function createKraken() {
  const pool = { x: 0, z: 0.4, r: 3.7, drain: 0.62, slide: 1.55 };
  const lair = { x: 0, z: -5.3, r: 1.95 };
  const [lane, gap] = [1.15, 0.95];
  const at = (half, r) => Math.asin(half / r) / RAD;
  const loop = loopOf(
    [{ x: lane, z: 6.8 }],
    arc(pool.x, pool.z, pool.r, 90 - at(lane, pool.r), -90 + at(gap, pool.r), 16),
    arc(lair.x, lair.z, lair.r, 90 - at(gap, lair.r), at(gap, lair.r) - 270, 26),
    arc(pool.x, pool.z, pool.r, -90 - at(gap, pool.r), -270 + at(lane, pool.r), 16),
    [{ x: -lane, z: 6.8 }]
  );
  const arms = [[180, 2.75, 0], [0, 2.75, 3], [58, 2.8, 1.5], [122, 2.8, 4.5]].map(([deg, d, phase]) => ({
    home: { x: pool.x + Math.cos(deg * RAD) * d, z: pool.z + Math.sin(deg * RAD) * d },
    x: 99, z: 99, vx: 0, vz: 0, r: 0, up: 0, phase, restitution: 0.6, material: 'wood', built: true,
  }));
  // Up for a while, then down for a while. Under the water it can't touch the ball
  const rise = (elapsed) =>
    arms.forEach((a) => {
      const t = (elapsed + a.phase) % 6;
      a.up = smooth(t / 0.7) * smooth((3.2 - t) / 0.7);
      a.x = a.up > 0.1 ? a.home.x : 99;
      a.z = a.up > 0.1 ? a.home.z : 99;
      a.r = 0.4 * a.up;
      a.vx = t < 0.7 ? 1e-3 : 0; // So a ball that lies on the spot gets pushed off it
    });
  arms.forEach((a) => (a.move = rise));
  const guard = patrol({ x: 0, z: -2.35, reach: 1.25, speed: 1.0, r: 0.34 });
  const still = { x: 0.5, z: -5.0, r: 0.3, restitution: 0.6, material: 'wood', built: true };
  const wreck = [-0.09, 0.09].map((d) => ({ x1: -1.93, z1: still.z + d, x2: still.x, z2: still.z + d, restitution: 0.65 }));
  return makeHole({
    id: 415,
    tee: { x: 0, z: 5.8 },
    cup: { x: -0.7, z: -6.2 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.8 },
    areas: [{ loop, islands: [circle(pool.x, pool.z, pool.drain, 20)], cell: 0.3, isOpen: (x, z) => Math.hypot(x - pool.x, z - pool.z) < 1 }],
    heightAt: (x, z) => -0.24 * smooth((pool.slide - Math.hypot(x - pool.x, z - pool.z)) / (pool.slide - pool.drain)),
    curbs: wreck,
    circles: [...arms, guard, still],
    patches: [
      {
        type: 'fairway',
        covers: (x, z) => Math.hypot(x - pool.x, z - pool.z) < 2.9,
        push: (x, z) => {
          const [dx, dz] = [x - pool.x, z - pool.z];
          const d = Math.hypot(dx, dz);
          const pull = (2.3 * smooth((2.9 - d) / 0.9)) / d;
          return { x: -dz * pull, z: dx * pull };
        },
      },
    ],
    hazard: () => ({ type: 'water', height: -0.4 }),
    decorate(group, { heightAt }) {
      group.add(sheet({ loop, islands: [circle(pool.x, pool.z, pool.drain, 20)], heightAt, cell: 0.3, lift: 0.008 }, paint(0x2f93b8, 0.4)));
      group.add(sheet({ loop: circle(lair.x, lair.z, lair.r * 0.97, 28), cell: 3, lift: 0.012 }, paint(0x3b5a8f, 0.6)));
      const deep = add(group, new THREE.CircleGeometry(pool.drain + 0.05, 20).rotateX(-Math.PI / 2), paint(0x0d2f52, 0.3), pool.x, -0.3, pool.z);
      deep.castShadow = false;
      // Bands of foam wind in to the drain
      const spiral = [new Faces(), new Faces()];
      for (let k = 0; k < 6; k++) {
        for (let i = 0; i < 16; i++) {
          const pt = (j, wide) => {
            const r = 2.75 - j * 0.12;
            const a = k * 60 * RAD + j * 0.13 + wide * 0.16 * (0.5 + j / 24);
            return [Math.cos(a) * r, heightAt(pool.x + r, pool.z) + 0.03, Math.sin(a) * r];
          };
          spiral[k % 2].quad(pt(i, 0), pt(i + 1, 0), pt(i + 1, 1), pt(i, 1), [0, 1, 0]);
        }
      }
      const whirl = new THREE.Group();
      whirl.position.set(pool.x, 0, pool.z);
      whirl.add(spiral[0].mesh(paint(0xbfeaf5, 0.5)), spiral[1].mesh(paint(0x1f6f9c, 0.5)));
      group.add(whirl);

      const RED = 0xc23a4b;
      const BEADS = 9;
      const skin = beads(group, BEADS * (arms.length + 2), RED);
      const suckers = beads(group, BEADS * (arms.length + 2), 0xffc7b0);
      const rings = arms.map(({ home }) => {
        const ring = add(group, new THREE.RingGeometry(0.4, 0.5, 20).rotateX(-Math.PI / 2), paint(0xe8fbff, 0.6), home.x, 0.034, home.z);
        ring.castShadow = false;
        return ring;
      });
      // An arm that stands up at x, z and curls over at the tip
      const reach = (n, x, z, up, sway, size) => {
        for (let i = 0; i < BEADS; i++) {
          const u = i / (BEADS - 1);
          const r = size * (1 - u * 0.68);
          const bend = u * u * (0.42 + sway * 0.25);
          const y = up * 1.25 * Math.sin(u * 1.75) - (1 - up) * 0.75 + r * 0.4;
          skin(n * BEADS + i, x + bend, y, z + u * sway * 0.2, up > 0.02 ? r : 0.001);
          suckers(n * BEADS + i, x + bend + 0.02, y + r * 0.1, z + u * sway * 0.2 + r * 0.86, up > 0.02 ? r * 0.36 : 0.001);
        }
      };

      // The head behind the lair, and more arms round the sea
      const parts = [
        [pebble(1.35, 2), RED, [0, 0.55, -8.9], [0, 0, 0], [1.15, 1.25, 1]],
        [pebble(1.0, 1), 0xa82e42, [0, 1.75, -9.4], [0.4, 0, 0], [1, 1.1, 1]],
        [block(1.0, 0.12, 0.1), INK, [0, 0.12, -7.58]],
        // The plank of some ship, and the arm that holds it
        ...[0, 1, 2].map((i) => [block(0.82, 0.24, 0.17), [0x8a6a4a, 0x9c7b58, 0x76583c][i], [-1.5 + i * 0.8, 0.12, still.z], [0, (i - 1) * 0.02, 0]]),
        ...[-1, 1].flatMap((s) => [
          [pebble(0.4, 2), 0xffe27a, [s * 0.62, 0.85, -7.85]],
          [pebble(0.17, 1), INK, [s * 0.58, 0.87, -7.5], [0, 0, 0], [0.55, 1.3, 0.6]],
          [block(0.8, 0.15, 0.3), 0x8f2638, [s * 0.62, 1.24, -7.72], [0.2, 0, s * 0.4]],
        ]),
      ];
      [[-0.7, 1.8], [0.5, 2.1], [0.9, 1.6], [-0.2, 1.55]].forEach(([x, y]) => parts.push([pebble(0.14, 0), 0xe06a72, [x, y, -8.15]]));
      group.add(bake(parts));
      const far = [[-3.2, -4.6, 1], [3.2, -4.6, -1], [-4.5, 4.0, 1], [4.3, 4.2, -1]];
      const wild = beads(group, far.length * 10, RED);
      return (dt, elapsed) => {
        rise(elapsed);
        guard.move(elapsed);
        whirl.rotation.y = -elapsed * 1.1;
        arms.forEach((a, n) => {
          reach(n, a.home.x, a.home.z, a.up, Math.sin(elapsed * 2 + n), 0.38);
          rings[n].scale.setScalar(1 + Math.sin(elapsed * 4 + n) * 0.08);
        });
        reach(arms.length, guard.x, guard.z, 0.85, Math.sin(elapsed * 1.6), 0.33);
        reach(arms.length + 1, still.x, still.z, 0.7, Math.sin(elapsed * 1.3 + 1), 0.32);
        far.forEach(([x, z, s], n) => {
          for (let i = 0; i < 10; i++) {
            const u = i / 9;
            wild(n * 10 + i, x + s * Math.sin(u * 2.6 + Math.sin(elapsed * 1.2 + n) * 0.5) * 0.5 * u, -0.3 + u * 1.6, z + Math.sin(elapsed + n + u * 2) * 0.2 * u, 0.3 * (1 - u * 0.7));
          }
        });
      };
    },
  });
}

export const createCoastHoles = () => [
  createSandcastle(),
  createFlipFlop(),
  createBeachBall(),
  createCrabWalk(),
  createSeashell(),
  createStarfish(),
  createTurtleIsland(),
  createTidePools(),
  createOctopus(),
  createSubmarine(),
  createSurfsUp(),
  createLighthouse(),
  createMessageInABottle(),
  createShipwreck(),
  createKraken(),
];
