import * as THREE from 'three';
import { MATS, buildStream } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { circle, laneEdges, loopOf, onStem, roundedRect } from './outline.js';
import { ICE_DRAG, add, barrel, block, iceMat, paint, patrol, pebble, point, posts, smooth, solid, spike, waterMat } from './props.js';

// More holes for the winter

const snowBank = (top) => [
  { to: top * 0.6, out: 0.22, color: 0xe3f0fb },
  { to: top * 0.2, out: 0.17, color: 0xc4dcf0 },
  { to: -0.5, out: 0.25, color: 0xa9cbe6 },
];

// ============================================================================
// SNOWFLAKE: six arms of ice around a crystal. Stop in the middle, then pick the right arm
// ============================================================================
export function createSnowflake() {
  const mid = { x: 0, z: -1.0 };
  const half = 0.92;
  // Walk the outline by its corners, so the arms keep straight sides
  const corners = [];
  const tip = Math.asin(half / 4.9) * (180 / Math.PI);
  for (let k = 0; k < 6; k++) {
    const a = 90 - k * 60;
    const at = (deg, r) => ({ x: mid.x + Math.cos((deg * Math.PI) / 180) * r, z: mid.z + Math.sin((deg * Math.PI) / 180) * r });
    if (k === 0) corners.push({ x: -half, z: 6.8 }, { x: half, z: 6.8 });
    else corners.push(at(a + tip, 4.9), at(a, 5.25), at(a - tip, 4.9));
    corners.push(at(a - 30, half / Math.sin(Math.PI / 6)));
  }
  const ice = [{ x: -half, z: 3.9 }, { x: half, z: 3.9 }, ...corners.slice(2)];
  const crystal = { ...mid, r: 0.4, restitution: 0.75, material: 'stone', built: true };
  return makeHole({
    id: 112,
    tee: { x: 0, z: 5.8 },
    cup: { x: 3.4, z: mid.z - 1.96 },
    camera: { yaw: 0, pitch: 0.62, dist: 9.8 },
    areas: [{ loop: corners }],
    circles: [crystal],
    patches: [{ type: 'ice', friction: ICE_DRAG + 0.14, covers: (x, z) => z < 3.9 }],
    decorate(group) {
      group.add(sheet({ loop: ice, cell: 0.8 }, iceMat));
      const shard = paint(0xd8f4ff, 0.15);
      const gem = add(group, new THREE.OctahedronGeometry(0.42, 0), shard, mid.x, 0.62, mid.z);
      gem.scale.y = 1.6;
      add(group, barrel(0.36, 0.42, 0.16, 6), paint(0x7fc0e0, 0.3), mid.x, 0.08, mid.z);
      // White lines along each arm, with the little branches of a snowflake
      const lines = new Faces();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 2 - (k * Math.PI) / 3;
        const along = (d, side) => [mid.x + Math.cos(a) * d - Math.sin(a) * side, 0.03, mid.z + Math.sin(a) * d + Math.cos(a) * side];
        lines.quad(along(0.6, -0.03), along(4.2, -0.03), along(4.2, 0.03), along(0.6, 0.03), [0, 1, 0]);
        [1.9, 2.8].forEach((d) => [-1, 1].forEach((s) => lines.quad(along(d, 0), along(d + 0.5, s * 0.5), along(d + 0.58, s * 0.5), along(d + 0.12, 0), [0, 1, 0])));
      }
      group.add(lines.mesh(paint(0xffffff)));
      return (dt, elapsed) => {
        gem.rotation.y = elapsed * 0.7;
      };
    },
  });
}

// ============================================================================
// SKI SLALOM: a piste that runs downhill between the flags. Pick a line; the slope does the rest
// ============================================================================
export function createSkiSlalom() {
  const TOP = 1.5;
  const line = Array.from({ length: 34 }, (_, i) => {
    const t = i / 33;
    return { x: 0.9 * Math.sin(t * Math.PI * 2), z: 6.8 - t * 13.8 };
  });
  const { left, right } = laneEdges(line, () => 2.05);
  const cup = { x: -1.0, z: -5.7 };
  const slope = (z) => TOP * smooth((z + 4.4) / 9.2);
  const flags = [
    { x: 0.4, z: 2.7 },
    { x: 1.5, z: 1.0 },
    { x: -0.4, z: -0.3 },
    { x: -1.6, z: -1.9 },
    { x: 0.2, z: -3.1 },
  ].map((f) => ({ ...f, r: 0.11, restitution: 0.5, material: 'wood', built: true }));
  const heightAt = (x, z) => slope(z);
  return makeHole({
    id: 212,
    tee: { x: 0.3, z: 5.9 },
    cup,
    camera: { yaw: 0.05, pitch: 0.46, dist: 9 },
    areas: [{ loop: loopOf(left, [...right].reverse()), cell: 0.4 }],
    heightAt,
    friction: 0.7,
    circles: flags,
    cliff: snowBank(TOP),
    decorate(group) {
      const loop = [...left.filter((p) => p.z < 4.9 && p.z > -4.2), ...right.filter((p) => p.z < 4.9 && p.z > -4.2).reverse()];
      group.add(sheet({ loop, heightAt, cell: 0.5, lift: 0.014 }, paint(0xf4faff, 0.9)));
      const cloth = [paint(0xe2333f), paint(0x2f7fd6)];
      const flying = flags.map(({ x, z }, i) => {
        const y = slope(z);
        add(group, barrel(0.05, 0.07, 1.1, 7), cloth[i % 2], x, y + 0.55, z);
        const flag = new THREE.Group();
        flag.position.set(x, y + 0.92, z);
        add(flag, block(0.5, 0.32, 0.03), cloth[i % 2], 0.28, 0, 0);
        group.add(flag);
        return flag;
      });
      return (dt, elapsed) => flying.forEach((f, i) => (f.rotation.y = Math.sin(elapsed * 3 + i) * 0.3));
    },
  });
}

// ============================================================================
// PENGUIN PARADE: penguins march across the ice in two rows, round their fishing holes
// ============================================================================
function penguin() {
  const bird = new THREE.Group();
  const black = paint(0x25303d);
  const white = paint(0xffffff);
  add(bird, pebble(0.29, 1), black, 0, 0.36, 0).scale.set(0.95, 1.3, 0.85);
  add(bird, pebble(0.24, 1), white, 0, 0.33, 0.08).scale.set(0.85, 1.2, 0.8);
  add(bird, pebble(0.19, 1), black, 0, 0.82, 0);
  [-0.07, 0.07].forEach((x) => add(bird, pebble(0.035, 0), white, x, 0.87, 0.16));
  add(bird, spike(0.06, 0.16, 5), MATS.trimOrange, 0, 0.8, 0.22).rotation.x = Math.PI / 2;
  [-0.1, 0.1].forEach((x) => add(bird, block(0.13, 0.04, 0.2), MATS.trimOrange, x, 0.02, 0.1));
  const wings = [-1, 1].map((side) => {
    const wing = add(bird, block(0.06, 0.4, 0.18), black, side * 0.29, 0.42, 0);
    return { wing, side };
  });
  return { bird, wings };
}

export function createPenguinParade() {
  const marchers = [
    [1.9, 0, 0.8], [1.9, 1.05, 0.8], [1.9, 2.1, 0.8], [-1.9, 0.6, -0.95], [-1.9, 1.75, -0.95],
  ].map(([z, phase, speed]) => patrol({ x: 0, z, reach: 1.85, speed, phase, r: 0.29, restitution: 0.5 }));
  const pools = [circle(-1.35, 0.0, 0.62, 12), circle(1.35, -3.7, 0.62, 12)];
  const inPool = (x, z) => Math.hypot(x + 1.35, z) < 0.7 || Math.hypot(x - 1.35, z + 3.7) < 0.7;
  const field = roundedRect(-2.6, 2.6, -7.0, 4.4, 1.2);
  return makeHole({
    id: 114,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0.2, z: -5.6 },
    camera: { yaw: 0, pitch: 0.52, dist: 9.2 },
    areas: [{ loop: roundedRect(-2.65, 2.65, -7.05, 6.8, 1.25), islands: pools, isOpen: inPool, cell: 0.4 }],
    circles: marchers,
    patches: [{ type: 'ice', friction: ICE_DRAG + 0.12, covers: (x, z) => z < 4.4 }],
    hazard: (x, z) => (inPool(x, z) ? { type: 'water', height: -0.22 } : { type: 'oob', height: -0.35 }),
    decorate(group) {
      group.add(sheet({ loop: field, islands: pools, cell: 0.7 }, iceMat));
      pools.forEach((loop) => group.add(sheet({ loop, lift: -0.16, cell: 0.7 }, waterMat)));
      const birds = marchers.map(() => {
        const p = penguin();
        group.add(p.bird);
        return p;
      });
      // One sits fishing at the far pool
      const fisher = penguin();
      fisher.bird.position.set(2.05, 0, -4.35);
      fisher.bird.rotation.y = -0.8;
      fisher.bird.scale.setScalar(0.8);
      const rod = add(fisher.bird, barrel(0.015, 0.02, 1.0, 5), MATS.timberDark, 0.1, 0.65, 0.5);
      rod.rotation.x = 1.0;
      group.add(fisher.bird);
      return (dt, elapsed) =>
        marchers.forEach((m, i) => {
          m.move(elapsed);
          const { bird, wings } = birds[i];
          bird.position.set(m.x, 0, m.z);
          bird.rotation.y = Math.abs(m.vx) < 0.25 ? 0 : Math.sign(m.vx) * 1.2;
          bird.rotation.z = Math.sin(elapsed * 7 + i) * 0.13;
          wings.forEach(({ wing, side }) => (wing.rotation.z = side * (0.25 + Math.sin(elapsed * 7 + i) * 0.15)));
        });
    },
  });
}

// ============================================================================
// THIN ICE: a frozen lake that has started to break up. Thread the ball between the holes
// ============================================================================
export function createThinIce() {
  const crack = (cx, cz, rx, rz, turn) =>
    [1, 0.82, 1.08, 0.85, 1, 0.9, 1.05, 0.8].map((k, i) => {
      const a = (i * Math.PI) / 4;
      const [x, z] = [Math.cos(a) * rx * k, Math.sin(a) * rz * k];
      return { x: cx + x * Math.cos(turn) - z * Math.sin(turn), z: cz + x * Math.sin(turn) + z * Math.cos(turn) };
    });
  const holes = [crack(-1.75, 1.9, 1.0, 0.7, 0.4), crack(1.5, 0.2, 1.15, 0.75, -0.5), crack(-1.5, -2.2, 1.05, 0.75, -0.3), crack(1.6, -4.0, 0.8, 0.6, 0.5)];
  const lake = (deg) => 4.35 + 0.35 * Math.sin((deg * 3 * Math.PI) / 180) + 0.2 * Math.cos((deg * 5 * Math.PI) / 180);
  const mid = { x: 0, z: -1.6 };
  const loop = onStem(mid.x, mid.z, (d) => lake(d) * (1 + 0.24 * Math.sin((d * Math.PI) / 180) ** 2) - 0.6, 1.2, 6.8, 40);
  // No rails around the water
  const isOpen = (x, z) => holes.some((h) => h.some((p, i) => {
    const q = h[(i + 1) % h.length];
    return Math.hypot((p.x + q.x) / 2 - x, (p.z + q.z) / 2 - z) < 1e-3;
  }));
  return makeHole({
    id: 214,
    tee: { x: 0, z: 5.8 },
    cup: { x: -0.3, z: -5.2 },
    camera: { yaw: 0.05, pitch: 0.6, dist: 9.6 },
    areas: [{ loop, islands: holes, isOpen, cell: 0.5 }],
    patches: [{ type: 'ice', friction: ICE_DRAG + 0.16, covers: (x, z) => z < 3.6 }],
    hazard: () => ({ type: 'water', height: -0.22 }),
    decorate(group) {
      const [last, ...rest] = loop.filter((p) => p.z < 3.6); // The loop starts at the left of the neck
      const ice = [{ x: 1.2, z: 3.6 }, ...rest, last, { x: -1.2, z: 3.6 }];
      group.add(sheet({ loop: ice, islands: holes, cell: 0.7 }, iceMat));
      holes.forEach((h) => group.add(sheet({ loop: h, lift: -0.17, cell: 0.8 }, waterMat)));
      const cracks = new Faces();
      holes.forEach((h, n) =>
        [0, 3, 5].forEach((i) => {
          const p = h[i];
          const c = h.reduce((s, q) => ({ x: s.x + q.x / 8, z: s.z + q.z / 8 }), { x: 0, z: 0 });
          const [dx, dz] = [p.x - c.x, p.z - c.z];
          const len = Math.hypot(dx, dz);
          const [ux, uz] = [dx / len, dz / len];
          cracks.tri([p.x - uz * 0.05, 0.025, p.z + ux * 0.05], [p.x + uz * 0.05, 0.025, p.z - ux * 0.05], [p.x + ux * 0.55 + uz * 0.12 * (n % 2 ? 1 : -1), 0.025, p.z + uz * 0.55], [0, 1, 0]);
        })
      );
      group.add(cracks.mesh(paint(0x5fb4dc)));

      // A seal looks out of one hole, then of another
      const seal = new THREE.Group();
      const skin = paint(0x7d8ea3, 0.5);
      add(seal, barrel(0.17, 0.26, 0.5, 9), skin, 0, 0.1, 0);
      add(seal, pebble(0.2, 1), skin, 0, 0.42, 0.03);
      add(seal, pebble(0.1, 0), paint(0xc9d4e0), 0, 0.37, 0.18);
      [-0.08, 0.08].forEach((x) => add(seal, pebble(0.035, 0), paint(0x1a2433), x, 0.48, 0.19));
      group.add(seal);
      return (dt, elapsed) => {
        const turn = elapsed / 3.6;
        const h = holes[(Math.floor(turn) * 3) % holes.length];
        const c = h.reduce((s, q) => ({ x: s.x + q.x / 8, z: s.z + q.z / 8 }), { x: 0, z: 0 });
        seal.position.set(c.x, -0.95 + Math.min(1, Math.sin((turn % 1) * Math.PI) * 1.7) * 0.85, c.z);
        seal.rotation.y = Math.sin(elapsed * 1.4) * 0.6;
      };
    },
  });
}

// ============================================================================
// ICE CASTLE: over the drawbridge, under the gate while it's up, and round the keep to the cup
// ============================================================================
export function createIceCastle() {
  const bridge = 1.05;
  const yard = { x: 3.1, front: -0.1, back: -7.2 };
  const door = 0.85;
  const gate = { ...solid(-door, door, -0.42, -0.18), move: true }; // It opens and shuts
  const guard = patrol({ x: 0, z: -5.0, reach: 1.9, speed: 0.8, halfW: 0.4, halfD: 0.2 });
  const keep = [[-1.2, -4.0], [1.2, -4.0], [1.2, -2.2], [-1.2, -2.2]].map(point);
  const loop = [
    [-1.9, 6.8], [-1.9, 3.7], [-bridge, 3.1], [-bridge, 0.2], [-door, 0.1], [-door, -0.7], [-yard.x, -0.7], [-yard.x, yard.back],
    [yard.x, yard.back], [yard.x, -0.7], [door, -0.7], [door, 0.1], [bridge, 0.2], [bridge, 3.1], [1.9, 3.7], [1.9, 6.8],
  ].map(point);
  return makeHole({
    id: 115,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0, z: -6.2 },
    camera: { yaw: 0.08, pitch: 0.62, dist: 9.8 },
    areas: [{ loop, islands: [keep] }],
    movingBoxes: [gate, guard],
    patches: [{ type: 'bridge', friction: 0.5, covers: (x, z) => z < 3.1 && z > 0.2 }, { type: 'ice', friction: 0.36, covers: (x, z) => z < -0.7 }],
    hazard: () => ({ type: 'oob', height: -0.35 }),
    decorate(group) {
      const moat = buildStream(1.7, 2.4);
      group.add(moat.group);
      group.add(sheet({ loop: [[-yard.x, -0.7], [yard.x, -0.7], [yard.x, yard.back], [-yard.x, yard.back]].map(point), islands: [keep], cell: 0.8 }, iceMat));
      const planks = [new Faces(), new Faces()];
      for (let i = 0; i < 10; i++) planks[i % 2].box(0, 0.004, 0.36 + i * 0.29, bridge * 2, 0.014, 0.26);
      group.add(planks[0].mesh(MATS.timber), planks[1].mesh(MATS.timberDark));

      const wall = paint(0xbfe3f5, 0.35);
      const deep = paint(0x8cc4e2, 0.35);
      const roof = paint(0x3f6fb5);
      const tower = (x, z, r, h) => {
        add(group, barrel(r, r * 1.12, h, 8), wall, x, h / 2 - 0.4, z);
        add(group, barrel(r * 1.2, r * 1.1, 0.2, 8), deep, x, h - 0.32, z);
        add(group, spike(r * 1.2, r * 2.1, 8), roof, x, h + r * 0.85 - 0.2, z);
      };
      // Towers at the corners, and low walls between them so the ball stays in sight
      [[-3.6, -0.35], [3.6, -0.35]].forEach(([x, z]) => tower(x, z, 0.42, 1.8));
      [[-3.6, -7.6], [3.6, -7.6]].forEach(([x, z]) => tower(x, z, 0.5, 2.6));
      [-1, 1].forEach((side) => {
        add(group, block(2.0, 0.85, 0.34), wall, side * 2.2, 0.1, -0.35);
        for (let i = 0; i < 4; i++) add(group, block(0.26, 0.2, 0.36), deep, side * (1.4 + i * 0.52), 0.62, -0.35);
      });
      add(group, block(6.6, 1.5, 0.34), wall, 0, 0.3, -7.6);
      for (let i = 0; i < 8; i++) add(group, block(0.42, 0.26, 0.36), deep, -2.8 + i * 0.8, 1.17, -7.6);
      add(group, block(2.05, 0.9, 1.45), wall, 0, 0.45, -3.1);
      [[-0.85, -2.55], [0.85, -2.55], [-0.85, -3.65], [0.85, -3.65]].forEach(([x, z]) => add(group, block(0.36, 0.24, 0.36), deep, x, 1.02, z));
      add(group, barrel(0.03, 0.03, 0.9, 5), MATS.timberDark, 0, 1.35, -3.1);
      const banner = add(group, block(0.6, 0.34, 0.03), MATS.trimOrange, 0.32, 1.6, -3.1);

      // The gate
      posts(group, [[-door - 0.12, 0, -0.3], [door + 0.12, 0, -0.3]], 1.5, deep, 0.24);
      add(group, block(door * 2 + 0.5, 0.2, 0.3), deep, 0, 1.55, -0.3);
      const bars = new Faces();
      for (let i = 0; i < 6; i++) bars.box(-door + 0.15 + i * 0.28, 0, 0, 0.08, 0.8, 0.08);
      [0.2, 0.6].forEach((y) => bars.box(0, y, 0, door * 2, 0.07, 0.07));
      const grid = bars.mesh(paint(0x4b5563, 0.4), { castShadow: true });
      grid.position.z = -0.3;
      group.add(grid);

      const knight = new THREE.Group();
      const steel = paint(0xa9b8c9, 0.3);
      add(knight, block(0.78, 0.36, 0.38), MATS.trimOrange, 0, 0.18, 0);
      add(knight, block(0.36, 0.4, 0.28), steel, 0, 0.55, 0);
      add(knight, pebble(0.17, 1), steel, 0, 0.86, 0);
      add(knight, block(0.2, 0.05, 0.05), paint(0x1a2433), 0, 0.87, 0.15);
      add(knight, barrel(0.02, 0.02, 1.1, 5), MATS.timberDark, 0.3, 0.7, 0.1);
      group.add(knight);

      let lift = 0;
      return (dt, elapsed) => {
        moat.update(dt, elapsed);
        const open = elapsed % 5 < 3.1;
        lift += ((open ? 1 : 0) - lift) * Math.min(1, dt * 7);
        grid.position.y = lift * 0.78;
        // Up is out of the ball's way
        gate.x = lift > 0.45 ? 99 : 0;
        guard.move(elapsed);
        knight.position.set(guard.x, 0, guard.z);
        knight.rotation.y = Math.sin(elapsed * 2) * 0.12;
        banner.rotation.y = Math.sin(elapsed * 3) * 0.2;
      };
    },
  });
}

// ============================================================================
// SKI JUMP: down the ramp, off the lip and over the gorge to the landing hill
// ============================================================================
export function createSkiJump() {
  const lip = 1.6;
  const land = -0.9;
  const TOP = 2.1;
  const ramp = (z) => {
    if (z > 5.2) return TOP;
    // Down from the top, then a small kick up at the lip
    const fall = TOP - 1.05 * smooth((5.2 - z) / 2.9);
    return fall + 0.16 * Math.max(0, (2.5 - z) / (2.5 - lip)) ** 2;
  };
  const hill = (z) => 0.55 * smooth((z + 4.6) / 3.9);
  // The landing hill is a shallow gutter, so the ball comes in to the middle
  const heightAt = (x, z) => (z > (lip + land) / 2 ? ramp(z) + 0.1 * Math.min(1, Math.abs(x) / 1.3) ** 2 * smooth((5 - z) / 1) : hill(z) + 0.14 * Math.min(1, Math.abs(x) / 2.3) ** 2 * smooth((z + 5) / 1.5));
  return makeHole({
    id: 215,
    tee: { x: 0, z: 6.0 },
    cup: { x: 0.8, z: -6.0 },
    camera: { yaw: 0.2, pitch: 0.42, dist: 9.2 },
    areas: [
      { loop: [[-1.3, 6.9], [1.3, 6.9], [1.3, lip], [-1.3, lip]].map(point), isOpen: (x, z) => z < lip + 0.05, cell: 0.35 },
      { loop: [[-2.5, land], [2.5, land], [2.5, -5.9], [1.5, -7.2], [-1.5, -7.2], [-2.5, -5.9]].map(point), isOpen: (x, z) => z > land - 0.05, cell: 0.4 },
    ],
    heightAt,
    circles: [{ x: -0.1, z: -4.8, r: 0.34, restitution: 0.6, material: 'wood', built: true }],
    hazard: (x, z) => (z < lip && z > land ? { type: 'water', height: -0.22 } : { type: 'oob', height: -0.35 }),
    cliff: snowBank(1.5),
    decorate(group) {
      const river = buildStream((lip + land) / 2, 2.7);
      group.add(river.group);
      const snow = paint(0xf4faff, 0.9);
      group.add(sheet({ loop: [[-1.28, 5.0], [1.28, 5.0], [1.28, lip], [-1.28, lip]].map(point), heightAt, cell: 0.3, lift: 0.014 }, snow));
      group.add(sheet({ loop: [[-2.48, land], [2.48, land], [2.48, -4.0], [-2.48, -4.0]].map(point), heightAt, cell: 0.4, lift: 0.014 }, snow));
      // Tracks down the ramp and distance lines on the hill
      const lines = new Faces();
      [-0.2, 0.2].forEach((x) => {
        for (let i = 0; i < 12; i++) {
          const [a, b] = [5 - i * 0.28, 5 - (i + 1) * 0.28];
          lines.quad([x - 0.03, heightAt(x, a) + 0.024, a], [x + 0.03, heightAt(x, a) + 0.024, a], [x + 0.03, heightAt(x, b) + 0.024, b], [x - 0.03, heightAt(x, b) + 0.024, b], [0, 1, 0]);
        }
      });
      group.add(lines.mesh(paint(0x8fc3e6)));
      const marks = new Faces();
      [-1.6, -2.6, -3.6].forEach((z) => {
        for (let i = 0; i < 8; i++) {
          const [a, b] = [-2.3 + i * 0.575, -2.3 + (i + 1) * 0.575];
          marks.quad([a, heightAt(a, z) + 0.026, z], [b, heightAt(b, z) + 0.026, z], [b, heightAt(b, z - 0.07) + 0.026, z - 0.07], [a, heightAt(a, z - 0.07) + 0.026, z - 0.07], [0, 1, 0]);
        }
      });
      group.add(marks.mesh(paint(0xe2333f)));

      // A snowman guards the cup
      const y = heightAt(-0.1, -4.8);
      add(group, pebble(0.36, 1), snow, -0.1, y + 0.26, -4.8);
      add(group, pebble(0.25, 1), snow, -0.1, y + 0.7, -4.8);
      add(group, spike(0.045, 0.24, 5), MATS.trimOrange, -0.1, y + 0.72, -4.47).rotation.x = Math.PI / 2;
      [-0.18, -0.02].forEach((x) => add(group, pebble(0.035, 0), paint(0x1a2433), x, y + 0.8, -4.58));
      add(group, barrel(0.22, 0.22, 0.04, 9), paint(0x2d333b), -0.1, y + 0.92, -4.8);
      add(group, barrel(0.15, 0.15, 0.24, 9), paint(0x2d333b), -0.1, y + 1.05, -4.8);

      // The judges hold up their scores
      const judge = new THREE.Group();
      judge.position.set(3.7, -0.35, -2.6);
      judge.rotation.y = -1.1;
      add(judge, block(2.2, 0.8, 0.5), MATS.timber, 0, 0.4, 0);
      const boards = [-0.7, 0, 0.7].map((x, i) => {
        add(judge, pebble(0.2, 1), paint([0xf0c9a0, 0x9c6b4a, 0xe0a878][i]), x, 1.15, -0.15);
        return add(judge, block(0.42, 0.36, 0.04), MATS.creamWhite, x, 1.5, 0.12);
      });
      group.add(judge);
      return (dt, elapsed) => {
        river.update(dt, elapsed);
        boards.forEach((b, i) => (b.position.y = 1.5 + Math.max(0, Math.sin(elapsed * 1.6 + i * 1.3)) * 0.2));
      };
    },
  });
}
