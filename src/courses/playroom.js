import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { arc, circle, onStem, roundedRect } from './outline.js';
import { add, barrel, block, paint, patrol, pattern, pebble, point, smooth, solid, spike } from './props.js';

// The first ten holes of the Daily: toys, sports and games. The five hardest are in showtime.js

const cream = 0xfffaf0;
const ink = 0x1a2433;

// ============================================================================
// HOME RUN: a ballpark. Past the pitcher's mound and the fielders to the cup by second base
// ============================================================================
export function createHomeRun() {
  const home = { x: 0, z: 2.4 };
  const fielders = [
    { x: -1.2, z: -2.6 },
    { x: 1.5, z: -1.9 },
  ].map((f) => ({ ...f, r: 0.3, restitution: 0.8, material: 'wood', built: true }));
  const bases = [[2.35, 0.05], [0, -2.3], [-2.35, 0.05]];
  const loop = [
    ...[[-1, 6.7], [-1, 2.9], [-3.9, 0]].map(point),
    ...arc(0, -1.3, 4.1, 180, 360, 20),
    ...[[3.9, 0], [1, 2.9], [1, 6.7]].map(point),
  ];
  return makeHole({
    id: 301,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.2, z: -3.9 },
    camera: { yaw: 0.05, pitch: 0.54, dist: 9 },
    areas: [{ loop, cell: 0.3, pattern: (x, z) => (Math.floor((x - z + 40) / 0.9) + Math.floor((x + z + 40) / 0.9)) % 2 === 0 }],
    heightAt: (x, z) => 0.2 * (1 - smooth((Math.hypot(x, z - 0.05) - 0.15) / 0.75)),
    circles: fielders,
    decorate(group, { heightAt }) {
      const dirt = paint(0xd39a62, 0.95);
      group.add(sheet({ loop: circle(0, 0.05, 0.85, 20), heightAt, cell: 0.2, lift: 0.014 }, dirt));
      const paths = new Faces();
      const corners = [[home.x, home.z], ...bases, [home.x, home.z]];
      corners.slice(1).forEach(([x, z], i) => {
        const [fx, fz] = corners[i];
        const length = Math.hypot(x - fx, z - fz);
        const [nx, nz] = [((z - fz) / length) * 0.16, (-(x - fx) / length) * 0.16];
        paths.quad([fx + nx, 0.014, fz + nz], [x + nx, 0.014, z + nz], [x - nx, 0.014, z - nz], [fx - nx, 0.014, fz - nz], [0, 1, 0]);
      });
      group.add(paths.mesh(dirt));
      bases.forEach(([x, z]) => (add(group, block(0.36, 0.02, 0.36), MATS.creamWhite, x, 0.02, z).rotation.y = Math.PI / 4));

      const players = fielders.map(({ x, z }, i) => {
        const man = new THREE.Group();
        man.position.set(x, 0, z);
        const shirt = paint(i ? 0x3a8fe0 : 0xe2333f);
        add(man, barrel(0.17, 0.27, 0.62, 9), MATS.creamWhite, 0, 0.31, 0);
        add(man, barrel(0.2, 0.2, 0.3, 9), shirt, 0, 0.66, 0);
        add(man, pebble(0.19, 1), paint(i ? 0x9c6b4a : 0xf0c9a0), 0, 0.96, 0);
        add(man, barrel(0.2, 0.2, 0.09, 10), shirt, 0, 1.07, 0);
        add(man, block(0.22, 0.03, 0.18), shirt, 0, 1.04, 0.22);
        add(man, pebble(0.14, 0), paint(0x8a5a35), 0.3, 0.72, 0.12);
        group.add(man);
        return man;
      });
      return (dt, elapsed) => players.forEach((m, i) => (m.rotation.y = Math.sin(elapsed * 1.1 + i * 2) * 0.5));
    },
  });
}

// ============================================================================
// SWEETHEART: a heart with Cupid's arrow stuck in it
// ============================================================================
export function createSweetheart() {
  const at = (t) => ({
    x: 16 * Math.sin(t) ** 3 * 0.25,
    z: -1.6 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.25,
  });
  let from = Math.PI;
  while (at(from).x < 1) from -= 0.01;
  const heart = Array.from({ length: 57 }, (_, i) => at(from - (i * 2 * from) / 56));
  const arrow = { x1: -1.5, z1: -0.1, x2: 1.6, z2: -1.9, restitution: 0.8, material: 'wood' };
  return makeHole({
    id: 302,
    tee: { x: 0, z: 5.7 },
    cup: { x: 1.9, z: -3.6 },
    camera: { yaw: 0, pitch: 0.54, dist: 9 },
    areas: [{ loop: [{ x: -1, z: 6.7 }, { x: 1, z: 6.7 }, ...heart], cell: 0.35, pattern: (x, z) => Math.floor((Math.abs(x) + Math.abs(z + 1) * 0.8) * 1.5) % 2 === 0 }],
    curbs: [arrow],
    decorate(group) {
      const [dx, dz] = [arrow.x2 - arrow.x1, arrow.z2 - arrow.z1];
      const shaft = new THREE.Group();
      shaft.position.set((arrow.x1 + arrow.x2) / 2, 0.14, (arrow.z1 + arrow.z2) / 2);
      shaft.rotation.y = -Math.atan2(dz, dx);
      const half = Math.hypot(dx, dz) / 2;
      add(shaft, block(half * 2, 0.24, 0.09), MATS.timber, 0, 0, 0);
      const pink = paint(0xff5d8f);
      add(shaft, spike(0.2, 0.4, 4), pink, half + 0.1, 0.06, 0).rotation.z = -Math.PI / 2;
      [0, 0.22, 0.44].forEach((d) => [-1, 1].forEach((s) => (add(shaft, block(0.26, 0.05, 0.12), pink, -half + d + 0.05, 0.14, s * 0.1).rotation.y = s * 0.7)));
      group.add(shaft);

      const hearts = [[-3.9, 2.4, 0.5], [3.8, 1.9, 0.65], [-3.6, -5.6, 0.45]].map(([x, z, size], i) => {
        const toy = new THREE.Group();
        const red = paint([0xff5d8f, 0xe2333f, 0xffa3c0][i], 0.4);
        [-0.21, 0.21].forEach((s) => add(toy, pebble(0.3, 1), red, s, 0.2, 0).scale.z = 0.6);
        add(toy, spike(0.46, 0.65, 8), red, 0, -0.16, 0).rotation.x = Math.PI;
        toy.children[2].scale.z = 0.55;
        toy.scale.setScalar(size * 1.4);
        toy.position.set(x, 1, z);
        group.add(toy);
        return toy;
      });
      return (dt, elapsed) =>
        hearts.forEach((h, i) => {
          h.position.y = 0.9 + Math.sin(elapsed * 1.6 + i * 2) * 0.16;
          h.rotation.y = Math.sin(elapsed * 0.9 + i) * 0.5;
        });
    },
  });
}

// ============================================================================
// STRIKE!: a bowling lane. The pins stand in front of the cup, and they really fall out of the way
// ============================================================================
function bowlingPin({ r }) {
  const pin = new THREE.Group();
  const white = paint(0xffffff, 0.35);
  add(pin, barrel(r * 1.05, r * 0.75, 0.28, 10), white, 0, 0.14, 0);
  add(pin, barrel(r * 0.5, r * 1.05, 0.24, 10), white, 0, 0.4, 0);
  add(pin, barrel(r * 0.52, r * 0.52, 0.05, 10), paint(0xe2333f), 0, 0.53, 0);
  add(pin, pebble(r * 0.62, 1), white, 0, 0.64, 0);
  return pin;
}

export function createStrike() {
  const lane = roundedRect(-1.35, 1.35, -6.9, 4.7, 0.3);
  const pins = [[0], [-0.27, 0.27], [-0.54, 0, 0.54], [-0.81, -0.27, 0.27, 0.81]].flatMap((row, i) =>
    row.map((x) => ({ x, z: -3.3 - i * 0.46, r: 0.16, build: bowlingPin }))
  );
  return makeHole({
    id: 303,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0, z: -6.0 },
    camera: { yaw: 0, pitch: 0.42, dist: 8.4 },
    areas: [{ loop: roundedRect(-1.5, 1.5, -7.0, 6.8, 0.4) }],
    patches: [{ type: 'bridge', friction: 0.38, covers: (x, z) => z < 4.7 }],
    stones: pins,
    decorate(group) {
      group.add(sheet({ loop: lane, cell: 0.9 }, paint(0xe9bd7c, 0.35)));
      group.add(pattern({ loop: lane, cell: 0.3, lift: 0.02, on: (x) => Math.floor((x + 9) / 0.3) % 2 === 0 }, paint(0xddab66, 0.35)));
      const arrows = new Faces();
      [-0.8, -0.4, 0, 0.4, 0.8].forEach((x) => {
        const z = 1.4 + Math.abs(x) * 0.7;
        arrows.tri([x - 0.09, 0.026, z + 0.4], [x + 0.09, 0.026, z + 0.4], [x, 0.026, z], [0, 1, 0]);
      });
      group.add(arrows.mesh(paint(0x8a3f24)));
      // The rack with the big balls
      add(group, block(0.7, 0.5, 2.6), MATS.timberDark, 2.5, -0.1, 4.4);
      [0xe2333f, 0x3a8fe0, 0x8a4bd0, 0x35c08a].forEach((color, i) => add(group, pebble(0.3, 2), paint(color, 0.25), 2.5, 0.4, 5.3 - i * 0.62));
      // The machine at the end that sets the pins
      [-1, 1].forEach((s) => add(group, block(0.24, 1.7, 0.3), paint(0x3a4a63), s * 1.95, 0.5, -7.35));
      add(group, block(4.2, 0.6, 0.34), MATS.trimOrange, 0, 1.5, -7.35);
      [-1.2, 0, 1.2].forEach((x) => (add(group, new THREE.OctahedronGeometry(0.2, 0), MATS.creamWhite, x, 1.5, -7.16).scale.z = 0.25));
    },
  });
}

// ============================================================================
// GUITAR SOLO: down the neck to the body. A ball in the sound hole comes out by the strings' end
// ============================================================================
export function createGuitarSolo() {
  const widths = [[1.3, 0.85], [1.0, 1.5], [0.4, 2.05], [-0.4, 2.2], [-1.2, 2.0], [-2.0, 1.78], [-2.8, 2.2], [-3.6, 2.7], [-4.5, 2.9], [-5.4, 2.6], [-6.1, 1.95], [-6.6, 1.0]];
  const right = widths.map(([z, w]) => ({ x: w, z }));
  const left = widths.map(([z, w]) => ({ x: -w, z })).reverse();
  const loop = [{ x: -0.85, z: 6.8 }, { x: 0.85, z: 6.8 }, ...right, ...left];
  const sound = { x: 0, z: -1.6, r: 0.36 };
  const exit = { x: -1.5, z: -3.5, dir: { x: -0.1, z: -0.995 }, speed: 1.5 };
  const bridge = solid(-0.85, 0.85, -4.45, -4.15);
  return makeHole({
    id: 304,
    tee: { x: 0, z: 5.8 },
    cup: { x: 1.3, z: -5.1 },
    camera: { yaw: 0.02, pitch: 0.54, dist: 9 },
    areas: [{ loop, cell: 0.35, pattern: (x, z) => (z > 1.3 ? Math.floor(z / 0.7) % 2 === 0 : Math.abs(x) + Math.abs(z + 2.6) * 0.45 < 1.75) }],
    movingBoxes: [bridge],
    tunnels: [{ ...sound, exit }],
    decorate(group) {
      const ring = (r, color, x, z, y) => {
        const loop3 = add(group, new THREE.TorusGeometry(r, 0.05, 5, 24), paint(color), x, y, z);
        loop3.rotation.x = Math.PI / 2;
      };
      const dark = paint(0x2b1a12);
      add(group, barrel(sound.r, sound.r, 0.02, 20), dark, sound.x, 0.012, sound.z).castShadow = false;
      ring(sound.r + 0.07, 0xf2600c, sound.x, sound.z, 0.02);
      add(group, barrel(0.24, 0.24, 0.02, 16), dark, exit.x, 0.012, exit.z).castShadow = false;
      ring(0.28, 0xf2600c, exit.x, exit.z, 0.02);
      add(group, block(1.7, 0.22, 0.3), MATS.timberDark, 0, 0.11, -4.3);
      // Strings lie flat in the grass, so the ball rolls over them
      const strings = new Faces();
      [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].forEach((x) => strings.box(x, 0.004, 4, 0.018, 0.014, 5.2));
      group.add(strings.mesh(paint(0xf3e6c0, 0.3)));
      const frets = new Faces();
      for (let i = 0; i < 6; i++) frets.box(0, 0.003, 4.9 - i * 0.68, 1.66, 0.012, 0.035);
      group.add(frets.mesh(paint(0xcfd6de, 0.3)));
      // The head with its pegs, behind the tee
      const pegs = [-1, 1].flatMap((s) =>
        [5.0, 5.7, 6.4].map((z) => {
          add(group, block(0.3, 0.06, 0.06), paint(0xcfd6de, 0.3), s * 1.2, 0.08, z);
          return add(group, block(0.2, 0.16, 0.24), MATS.creamWhite, s * 1.42, 0.08, z);
        })
      );
      // Notes float up out of the sound hole
      const notes = [0, 1, 2].map((i) => {
        const note = new THREE.Group();
        const color = paint([0xf2600c, 0x3a8fe0, 0x8a4bd0][i]);
        add(note, pebble(0.12, 1), color, 0, 0, 0).scale.x = 1.25;
        add(note, block(0.04, 0.5, 0.04), color, 0.12, 0.25, 0);
        add(note, block(0.2, 0.1, 0.04), color, 0.2, 0.46, 0);
        group.add(note);
        return note;
      });
      return (dt, elapsed) => {
        pegs.forEach((p, i) => (p.rotation.x = Math.sin(elapsed * 0.8 + i) * 0.5));
        notes.forEach((n, i) => {
          const t = (elapsed * 0.22 + i / 3) % 1;
          n.position.set(3.1 + Math.sin(t * 8 + i) * 0.3, 0.3 + t * 2.4, -1.4 - i * 0.7);
          n.scale.setScalar(Math.sin(t * Math.PI) * 1.2 + 0.001);
        });
      };
    },
  });
}

// ============================================================================
// SUNNY SIDE UP: a frying pan with an egg in it. The yolk turns the ball aside
// ============================================================================
export function createSunnySideUp() {
  const mid = { x: 0, z: -2.1 };
  const yolk = { x: 0.1, z: -1.8, r: 1.15 };
  const white = (deg) => 2.5 + 0.35 * Math.sin((deg * 3 * Math.PI) / 180) + 0.22 * Math.cos((deg * 5 * Math.PI) / 180);
  const egg = Array.from({ length: 48 }, (_, i) => {
    const a = (i * 7.5 * Math.PI) / 180;
    return { x: mid.x + Math.cos(a) * white(i * 7.5), z: mid.z + Math.sin(a) * white(i * 7.5) };
  });
  const heightAt = (x, z) => 0.5 * (1 - smooth((Math.hypot(x - yolk.x, z - yolk.z) - 0.1) / (yolk.r - 0.1)));
  return makeHole({
    id: 305,
    tee: { x: 0, z: 5.8 },
    cup: { x: -1.3, z: -4.7 },
    camera: { yaw: 0, pitch: 0.54, dist: 9 },
    areas: [{ loop: onStem(mid.x, mid.z, () => 4, 0.9, 6.8, 48), cell: 0.3, pattern: (x, z) => (z > 1.8 ? Math.floor(z) % 2 === 0 : Math.hypot(x, z - mid.z) > 3.2) }],
    heightAt,
    decorate(group) {
      group.add(sheet({ loop: egg, heightAt, cell: 0.35, lift: 0.014 }, paint(cream, 0.35)));
      group.add(sheet({ loop: circle(yolk.x, yolk.z, yolk.r * 0.95, 26), heightAt, cell: 0.2, lift: 0.03 }, paint(0xffb21f, 0.25)));
      // Salt and pepper stand by, and steam rises
      const shaker = (x, z, color) => {
        add(group, barrel(0.32, 0.4, 0.9, 8), paint(color), x, 0.1, z);
        add(group, barrel(0.3, 0.33, 0.22, 8), paint(0xcfd6de, 0.3), x, 0.66, z);
      };
      shaker(-3.2, 3.3, cream);
      shaker(-2.3, 4.0, 0x3b3f46);
      [0, 0.75].forEach((d) => {
        const bacon = new Faces();
        for (let i = 0; i < 10; i++) bacon.color([0xc9402f, 0xf3b08c][i % 2]).box(2.7 + d + Math.sin(i) * 0.08, -0.3, 5.2 - i * 0.22, 0.5, 0.12 + Math.sin(i * 1.3) * 0.06, 0.22);
        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 });
        group.add(bacon.mesh(mat, { castShadow: true, colored: true }));
      });
      const steam = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, flatShading: true, depthWrite: false });
      const puffs = [0, 1, 2, 3].map(() => add(group, pebble(0.2, 0), steam, 0, 0, 0));
      puffs.forEach((p) => (p.castShadow = false));
      return (dt, elapsed) =>
        puffs.forEach((p, i) => {
          const t = (elapsed * 0.25 + i / 4) % 1;
          p.position.set(2.2 + Math.sin(t * 5 + i) * 0.3, 0.6 + t * 2.2, -3.6 + (i % 2) * 0.7);
          p.scale.setScalar(Math.sin(t * Math.PI) * 1.3 + 0.001);
        });
    },
  });
}

// ============================================================================
// SKELETON KEY: round the eye of the key, along the shaft and into the last tooth
// ============================================================================
export function createSkeletonKey() {
  const bow = { x: 0, z: 4.0, r: 2.5 };
  const half = 0.85;
  const cut = (Math.asin(half / bow.r) * 180) / Math.PI;
  const loop = [
    ...arc(bow.x, bow.z, bow.r, -90 + cut, 270 - cut, 30),
    ...[[-half, -6.8], [2.9, -6.8], [2.9, -5.3], [half, -5.3], [half, -4.5], [2.1, -4.5], [2.1, -3.1], [half, -3.1]].map(point),
  ];
  const eye = circle(0, 3.4, 0.72, 14);
  return makeHole({
    id: 306,
    tee: { x: 0, z: 5.6 },
    cup: { x: 2.2, z: -6.05 },
    camera: { yaw: -0.08, pitch: 0.6, dist: 9.6 },
    areas: [{ loop, islands: [eye], cell: 0.4, pattern: (x, z) => (z > 1.7 ? Math.hypot(x, z - bow.z) > 1.75 : Math.floor(z) % 2 === 0) }],
    decorate(group) {
      const gold = paint(0xffc93c, 0.3);
      const gem = add(group, new THREE.OctahedronGeometry(0.42, 0), paint(0xe2333f, 0.2), 0, 0.55, 3.4);
      add(group, barrel(0.5, 0.56, 0.2, 14), gold, 0, 0.1, 3.4);
      // A treasure chest waits by the cup
      const chest = new THREE.Group();
      chest.position.set(3.9, -0.35, -6.9);
      chest.rotation.y = -0.6;
      add(chest, block(1.3, 0.6, 0.8), MATS.timber, 0, 0.3, 0);
      [-0.5, 0, 0.5].forEach((x) => add(chest, block(0.1, 0.62, 0.84), gold, x, 0.31, 0));
      for (let i = 0; i < 9; i++) add(chest, pebble(0.16, 0), gold, (i % 5) * 0.24 - 0.48, 0.66 + (i % 3) * 0.05, i > 4 ? 0.16 : -0.12);
      const lid = new THREE.Group();
      lid.position.set(0, 0.62, -0.4);
      add(lid, block(1.34, 0.24, 0.84), MATS.timberDark, 0, 0.1, 0.4);
      chest.add(lid);
      group.add(chest);
      return (dt, elapsed) => {
        gem.rotation.y = elapsed;
        lid.rotation.x = -0.95 + Math.sin(elapsed * 1.2) * 0.12;
      };
    },
  });
}

// ============================================================================
// CHECKMATE: the queen and the rook sweep across the board, past the pawns
// ============================================================================
export function createCheckmate() {
  const cell = 0.75;
  const side = 3 * cell + cell / 2;
  const board = [[-side, 2.625], [side, 2.625], [side, -6.375], [-side, -6.375]].map(point);
  const rook = patrol({ x: 0, z: 0.4, reach: 1.9, speed: 0.75, r: 0.32, restitution: 0.6 });
  const queen = patrol({ x: 0, z: -3.4, reach: 1.9, speed: 1.0, phase: 2, r: 0.32, restitution: 0.6 });
  const pawns = [[-1.5, -1.5], [0, -1.5], [1.5, -1.5], [-0.75, -5.25]].map(([x, z]) => ({ x, z, r: 0.22, restitution: 0.8, material: 'wood', built: true }));
  const loop = [[-1, 6.7], [-1, 2.625], [-side, 2.625], [-side, -6.375], [side, -6.375], [side, 2.625], [1, 2.625], [1, 6.7]].map(point);
  return makeHole({
    id: 307,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0, z: -5.25 },
    camera: { yaw: 0.06, pitch: 0.56, dist: 9.4 },
    areas: [{ loop }],
    circles: [rook, queen, ...pawns],
    decorate(group) {
      group.add(sheet({ loop: board, cell: 1 }, paint(0xf7ead2, 0.4)));
      group.add(pattern({ loop: board, cell, lift: 0.022, on: (x, z) => (Math.round((x - cell / 2) / cell) + Math.round((z - cell / 2) / cell)) % 2 === 0 }, paint(0x5b8f6b, 0.4)));
      const white = paint(cream, 0.35);
      const black = paint(0x2d333b, 0.35);
      const piece = (color, r, h) => {
        const p = new THREE.Group();
        add(p, barrel(r * 0.95, r, 0.14, 12), color, 0, 0.07, 0);
        add(p, barrel(r * 0.45, r * 0.8, h, 12), color, 0, 0.14 + h / 2, 0);
        add(p, barrel(r * 0.72, r * 0.6, 0.08, 12), color, 0, 0.18 + h, 0);
        group.add(p);
        return p;
      };
      pawns.forEach(({ x, z, r }) => {
        const p = piece(white, r, 0.3);
        p.position.set(x, 0, z);
        add(p, pebble(0.15, 1), white, 0, 0.6, 0);
      });
      const castle = piece(black, 0.32, 0.5);
      add(castle, barrel(0.26, 0.24, 0.16, 10), black, 0, 0.78, 0);
      [0, 1, 2, 3].forEach((i) => add(castle, block(0.13, 0.13, 0.13), black, Math.cos(i * 1.57) * 0.2, 0.92, Math.sin(i * 1.57) * 0.2));
      const lady = piece(black, 0.32, 0.75);
      add(lady, barrel(0.28, 0.17, 0.24, 8), black, 0, 1.05, 0);
      for (let i = 0; i < 6; i++) add(lady, pebble(0.06, 0), MATS.trimOrange, Math.cos(i * 1.05) * 0.24, 1.22, Math.sin(i * 1.05) * 0.24);
      add(lady, pebble(0.1, 0), MATS.trimOrange, 0, 1.25, 0);
      return (dt, elapsed) =>
        [[rook, castle], [queen, lady]].forEach(([mover, mesh]) => {
          mover.move(elapsed);
          mesh.position.set(mover.x, 0, mover.z);
        });
    },
  });
}

// ============================================================================
// TOY TRAIN: the cup is inside the loop of the track, and the train never stops
// ============================================================================
export function createToyTrain() {
  const mid = { x: 0, z: -1.9 };
  const track = 2.15;
  const SPIN = 0.6;
  const cars = [0, 1, 2, 3].map((i) => ({ x: 0, z: 0, vx: 0, vz: 0, r: 0.32, restitution: 0.5, material: 'wood', built: true, lag: i * 0.33 }));
  return makeHole({
    id: 308,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0, z: -1.9 },
    camera: { yaw: 0, pitch: 0.56, dist: 9.2 },
    areas: [{ loop: onStem(mid.x, mid.z, (d) => 3.75 + 0.35 * Math.cos((d * 4 * Math.PI) / 180), 1.05, 6.8, 60), cell: 0.4, pattern: (x, z) => (z > 1.5 ? Math.floor(z) % 2 === 0 : Math.hypot(x, z - mid.z) < track) }],
    circles: cars,
    decorate(group) {
      const ties = new Faces();
      for (let i = 0; i < 30; i++) {
        const a = (i * Math.PI) / 15;
        ties.box(mid.x + Math.cos(a) * track, 0.004, mid.z + Math.sin(a) * track, 0.66, 0.014, 0.13, -a);
      }
      group.add(ties.mesh(MATS.timberDark));
      [track - 0.2, track + 0.2].forEach((r) => {
        const rail = add(group, new THREE.TorusGeometry(r, 0.022, 4, 48), paint(0x7d8794, 0.3), mid.x, 0.022, mid.z);
        rail.rotation.x = Math.PI / 2;
        rail.castShadow = false;
      });
      const colors = [0xe2333f, 0x3a8fe0, 0xffc93c, 0x35c08a];
      const wagons = cars.map((_, i) => {
        const car = new THREE.Group();
        const body = paint(colors[i], 0.45);
        const dark = paint(ink);
        add(car, block(0.42, 0.1, 0.62), dark, 0, 0.16, 0);
        [-0.2, 0.2].forEach((x) => [-0.18, 0.18].forEach((z) => (add(car, barrel(0.1, 0.1, 0.06, 8), dark, x, 0.11, z).rotation.z = Math.PI / 2)));
        if (i === 0) {
          add(car, barrel(0.17, 0.17, 0.42, 10), body, 0, 0.38, 0.1).rotation.x = Math.PI / 2;
          add(car, block(0.4, 0.46, 0.24), body, 0, 0.44, -0.2);
          add(car, block(0.48, 0.06, 0.32), dark, 0, 0.7, -0.2);
          add(car, barrel(0.09, 0.05, 0.22, 8), dark, 0, 0.62, 0.2);
        } else {
          add(car, block(0.42, 0.28, 0.56), body, 0, 0.33, 0);
          for (let k = 0; k < 4; k++) add(car, pebble(0.12, 0), paint(colors[(i + k) % 4]), k % 2 ? 0.1 : -0.1, 0.5, k > 1 ? 0.14 : -0.14);
        }
        group.add(car);
        return car;
      });
      const smoke = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, flatShading: true, depthWrite: false });
      const puffs = [0, 1, 2].map(() => add(group, pebble(0.14, 0), smoke, 0, 0, 0));
      return (dt, elapsed) => {
        cars.forEach((c, i) => {
          const a = elapsed * SPIN - c.lag;
          c.x = mid.x + Math.cos(a) * track;
          c.z = mid.z + Math.sin(a) * track;
          c.vx = -Math.sin(a) * track * SPIN;
          c.vz = Math.cos(a) * track * SPIN;
          wagons[i].position.set(c.x, 0, c.z);
          wagons[i].rotation.y = -a;
        });
        puffs.forEach((p, i) => {
          const t = (elapsed * 0.8 + i / 3) % 1;
          const a = (elapsed - t * 1.2) * SPIN + 0.1;
          p.position.set(mid.x + Math.cos(a) * track, 0.8 + t * 0.9, mid.z + Math.sin(a) * track);
          p.scale.setScalar((0.5 + t) * (1 - t * 0.7));
        });
      };
    },
  });
}

// ============================================================================
// LUCKY DROP: the ball bounces down through the pegs into one of five slots
// ============================================================================
export function createLuckyDrop() {
  const TOP = 0.95;
  const wide = 2.6;
  const heightAt = (x, z) => TOP * smooth((z + 4.0) / 8.4);
  const pegs = [];
  for (let row = 0; row < 6; row++) {
    const z = 2.9 - row * 1.12;
    const shift = row % 2 ? 0.52 : 0;
    for (let x = -2.08 + shift; x < wide - 0.4; x += 1.04) pegs.push({ x, z, r: 0.12, restitution: 0.75, material: 'wood', built: true });
  }
  const dividers = [-1.56, -0.52, 0.52, 1.56];
  return makeHole({
    id: 309,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0, z: -6.1 },
    camera: { yaw: 0, pitch: 0.58, dist: 9.4 },
    areas: [{ loop: roundedRect(-wide, wide, -6.8, 6.7, 0.25), cell: 0.4 }],
    heightAt,
    circles: pegs,
    curbs: dividers.map((x) => ({ x1: x, z1: -5.2, x2: x, z2: -6.8 })),
    decorate(group) {
      const colors = [0xf2600c, 0x3a8fe0, 0xffc93c, 0xe2333f, 0x35c08a, 0x8a4bd0].map((c) => paint(c, 0.4));
      pegs.forEach(({ x, z, r }, i) => {
        const y = heightAt(x, z);
        add(group, barrel(r, r, 0.34, 10), MATS.creamWhite, x, y + 0.17, z);
        add(group, pebble(r * 1.15, 1), colors[i % 6], x, y + 0.36, z);
      });
      const fences = new Faces();
      dividers.forEach((x) => fences.box(x, 0, -6.0, 0.08, 0.26, 1.6));
      group.add(fences.mesh(MATS.timber, { castShadow: true }));
      const floor = [0x3a8fe0, 0xffc93c, 0xf2600c, 0xffc93c, 0x3a8fe0];
      floor.forEach((color, i) => {
        const x = -2.08 + i * 1.04;
        const loop = [[x - 0.48, -5.25], [x + 0.48, -5.25], [x + 0.48, -6.75], [x - 0.48, -6.75]].map(point);
        group.add(sheet({ loop, lift: 0.012, cell: 2 }, paint(color)));
      });
      // Stars over the lucky slot
      const star = new THREE.Group();
      star.position.set(0, 1.1, -7.3);
      add(star, new THREE.OctahedronGeometry(0.34, 0), colors[2], 0, 0, 0);
      add(star, new THREE.OctahedronGeometry(0.34, 0), colors[2], 0, 0, 0).rotation.z = Math.PI / 4;
      group.add(star);
      return (dt, elapsed) => (star.rotation.y = elapsed * 1.4);
    },
  });
}

// ============================================================================
// FAN CLUB: three big fans blow across the lane, by turns. Aim into the wind
// ============================================================================
export function createFanClub() {
  const fans = [
    { z: 2.6, side: -1, phase: 0 },
    { z: -0.6, side: 1, phase: 2.1 },
    { z: -3.8, side: -1, phase: 4.2 },
  ].map((f) => ({ ...f, wind: 0 }));
  const REACH = 1.15; // Half the width of the wind
  const loop = [[-1.3, 6.7], [-2.3, 4.6], [-2.3, -5.6], [-1.3, -6.8], [1.3, -6.8], [2.3, -5.6], [2.3, 4.6], [1.3, 6.7]].map(point);
  return makeHole({
    id: 310,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.3, z: -5.7 },
    camera: { yaw: 0, pitch: 0.52, dist: 9 },
    areas: [{ loop }],
    patches: fans.map((f) => ({ type: 'fairway', covers: (x, z) => Math.abs(z - f.z) < REACH, push: () => ({ x: -f.side * f.wind, z: 0 }) })),
    circles: [{ x: 0, z: 1.0, r: 0.34, restitution: 0.85, material: 'wood' }, { x: 0, z: -2.2, r: 0.34, restitution: 0.85, material: 'wood' }],
    decorate(group) {
      const steel = paint(0xcfd6de, 0.3);
      const breeze = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
      const machines = fans.map((f, n) => {
        const fan = new THREE.Group();
        fan.position.set(f.side * 3.15, 0.6, f.z);
        fan.rotation.y = f.side > 0 ? -Math.PI / 2 : Math.PI / 2;
        add(fan, block(0.5, 0.9, 0.3), paint(0x3a4a63), 0, -0.6, -0.15);
        add(fan, new THREE.TorusGeometry(0.88, 0.07, 6, 20), MATS.trimOrange, 0, 0, 0);
        const blades = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const blade = new THREE.Group();
          blade.rotation.z = (i * Math.PI) / 2;
          add(blade, block(0.3, 0.7, 0.04), n % 2 ? MATS.creamWhite : steel, 0, 0.4, 0).rotation.y = 0.4;
          blades.add(blade);
        }
        add(blades, barrel(0.13, 0.13, 0.2, 8), MATS.trimOrange, 0, 0, 0).rotation.x = Math.PI / 2;
        fan.add(blades);
        group.add(fan);
        const lines = Array.from({ length: 6 }, (_, i) => {
          const line = add(group, block(0.55, 0.012, 0.035), breeze, 0, 0.1 + (i % 3) * 0.12, f.z - 0.85 + i * 0.34);
          line.castShadow = false;
          return line;
        });
        return { blades, lines, turned: 0 };
      });
      return (dt, elapsed) =>
        fans.forEach((f, n) => {
          // Blows, dies down, and starts again
          f.wind = 2.3 * smooth(0.5 + Math.sin(elapsed * 1.1 + f.phase) * 1.4);
          const m = machines[n];
          m.turned += dt * (1.5 + f.wind * 7);
          m.blades.rotation.z = m.turned;
          m.lines.forEach((line, i) => {
            const t = (m.turned * 0.09 + i * 0.37) % 1;
            line.position.x = f.side * (2 - t * 4);
            line.scale.x = (f.wind / 2.3) * Math.sin(t * Math.PI) + 0.001;
          });
        });
    },
  });
}
