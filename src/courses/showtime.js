import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { circle, onStem } from './outline.js';
import { add, barrel, block, paint, patrol, pattern, pebble, point, smooth, solid, spike, waterMat } from './props.js';

// The five hardest holes of the Daily. A splash ends the round there, so where there's open water the lane
// is a shallow trough that leads a ball that's a little off back to the middle

const WATER = { type: 'water', height: -0.22 };

// ============================================================================
// SHARK BAY: a crooked pier without rails between its landings, with sharks on both sides
// ============================================================================
export function createSharkBay() {
  const half = 1.0;
  // The middle of the pier. Landings are wide and railed, the walkways between them are open
  const line = [[0, 6.8], [0, 3.9], [1.5, 0.6], [-1.2, -3.0], [-0.4, -5.0]].map(point);
  const loop = [
    [-1.6, 6.8], [1.6, 6.8], [1.6, 4.0], [1.05, 3.4], [2.55, 1.0], [2.75, 0.4], [2.3, -0.35], [0.0, -2.5], [1.6, -3.3], [1.9, -5.6], [0.9, -6.8],
    [-1.9, -6.8], [-2.8, -5.6], [-2.8, -3.3], [-2.0, -2.5], [0.35, 0.1], [0.3, 0.8], [-1.0, 3.3], [-1.6, 4.0],
  ].map(point);
  const walkways = [[line[1], line[2]], [line[2], line[3]]];
  const along = ([a, b], x, z) => {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const len = Math.hypot(dx, dz);
    return { t: ((x - a.x) * dx + (z - a.z) * dz) / (len * len), off: Math.abs((x - a.x) * dz - (z - a.z) * dx) / len };
  };
  const walk = (x, z) => walkways.map((w) => along(w, x, z)).find(({ t, off }) => t > 0.12 && t < 0.88 && off < 1.3);
  const heightAt = (x, z) => {
    const at = walk(x, z);
    return at ? 0.26 * Math.min(1, at.off / half) ** 2 * smooth((at.t - 0.12) / 0.15) * smooth((0.88 - at.t) / 0.15) : 0;
  };
  return makeHole({
    id: 311,
    tee: { x: 0, z: 5.7 },
    cup: { x: -0.6, z: -5.5 },
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.3, isOpen: (x, z) => { const at = walk(x, z); return Boolean(at) && at.t > 0.3 && at.t < 0.7; } }],
    heightAt,
    hazard: () => WATER,
    decorate(group) {
      group.add(sheet({ loop: circle(0, -0.6, 6.4, 28), lift: -0.24, cell: 1.3 }, waterMat));
      group.add(sheet({ loop: circle(0, -0.6, 7.2, 28), lift: -0.3, cell: 1.5 }, paint(0xffe2a8, 0.95)));
      const skin = paint(0x6f8296, 0.5);
      const foam = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.6 });
      const sharks = [
        { x: -3.3, z: 1.2, rx: 1.0, rz: 1.3, speed: 0.7 },
        { x: 3.7, z: -2.0, rx: 0.9, rz: 1.2, speed: -0.8 },
        { x: -4.3, z: -2.2, rx: 0.6, rz: 1.5, speed: -0.6 },
      ].map((s) => {
        const shark = new THREE.Group();
        const fin = add(shark, spike(0.26, 0.62, 4), skin, 0, 0.16, 0);
        fin.scale.x = 0.3;
        fin.rotation.x = 0.35;
        add(shark, pebble(0.36, 1), skin, 0, -0.12, 0).scale.set(0.7, 0.5, 1.7);
        const tail = add(shark, spike(0.14, 0.36, 4), skin, 0, 0.05, 0.85);
        tail.scale.x = 0.3;
        const wake = add(shark, new THREE.RingGeometry(0.42, 0.48, 16), foam, 0, 0.04, 0.1);
        wake.rotation.x = -Math.PI / 2;
        wake.castShadow = false;
        group.add(shark);
        return { ...s, shark };
      });
      return (dt, elapsed) =>
        sharks.forEach(({ x, z, rx, rz, speed, shark }) => {
          const a = elapsed * speed;
          shark.position.set(x + Math.cos(a) * rx, -0.2, z + Math.sin(a) * rz);
          shark.rotation.y = Math.atan2(Math.sin(a) * rx * speed, -Math.cos(a) * rz * speed);
        });
    },
  });
}

// ============================================================================
// PIRATE SHIP: up the gangplank, round the mast and past the rolling barrels to the bow
// ============================================================================
export function createPirateShip() {
  const plank = 0.8;
  const loop = [
    [-1.7, 6.8], [-1.7, 4.7], [-plank, 4.5], [-plank, 3.1], [-1.9, 2.9], [-2.4, 1.6], [-2.6, -1.0], [-2.3, -3.6], [-1.4, -5.8], [-0.3, -7.1],
    [0.3, -7.1], [1.4, -5.8], [2.3, -3.6], [2.6, -1.0], [2.4, 1.6], [1.9, 2.9], [plank, 3.1], [plank, 4.5], [1.7, 4.7], [1.7, 6.8],
  ].map(point);
  const mast = { x: 0, z: 0.6, r: 0.3, restitution: 0.75, material: 'wood', built: true };
  const barrels = [
    patrol({ x: 0, z: -1.6, reach: 1.7, speed: 0.95, halfW: 0.3, halfD: 0.36 }),
    patrol({ x: 0, z: -3.6, reach: 1.35, speed: 1.2, phase: 2, halfW: 0.3, halfD: 0.36 }),
  ];
  const onPlank = (x, z) => z < 4.52 && z > 3.08 && Math.abs(x) < plank + 0.05;
  return makeHole({
    id: 312,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0.95, z: -5.2 },
    camera: { yaw: 0.06, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.3, isOpen: (x, z) => z < 4.45 && z > 3.15 }],
    heightAt: (x, z) => (onPlank(x, z) ? 0.12 * Math.min(1, Math.abs(x) / plank) ** 2 * smooth((4.5 - z) / 0.4) * smooth((z - 3.1) / 0.4) : 0),
    circles: [mast],
    movingBoxes: barrels,
    patches: [{ type: 'bridge', friction: 0.5, covers: (x, z) => z < 4.5 }],
    hazard: () => WATER,
    decorate(group, { heightAt }) {
      group.add(sheet({ loop: circle(0, -1.2, 6.6, 28), lift: -0.24, cell: 1.3 }, waterMat));
      const deck = loop.slice(3, 17);
      group.add(sheet({ loop: deck, cell: 0.9, lift: 0.012 }, paint(0xc98f55, 0.8)));
      group.add(pattern({ loop: deck, cell: 0.36, lift: 0.02, on: (x) => Math.floor((x + 9) / 0.36) % 2 === 0 }, paint(0xb97e46, 0.8)));
      const boards = new Faces();
      for (let i = 0; i < 6; i++) {
        const z = 4.35 - i * 0.22;
        boards.quad([-plank, heightAt(plank, z) + 0.016, z], [0, 0.016, z], [0, 0.016, z - 0.17], [-plank, heightAt(plank, z - 0.17) + 0.016, z - 0.17], [0, 1, 0]);
        boards.quad([plank, heightAt(plank, z) + 0.016, z], [0, 0.016, z], [0, 0.016, z - 0.17], [plank, heightAt(plank, z - 0.17) + 0.016, z - 0.17], [0, 1, 0]);
      }
      group.add(boards.mesh(MATS.timber));

      // Mast, crow's nest and flag. The sail is rolled up, so the deck stays in sight
      add(group, barrel(0.13, 0.17, 3.6, 8), MATS.timberDark, mast.x, 1.8, mast.z);
      add(group, barrel(0.3, 0.32, 0.2, 10), MATS.trimOrange, mast.x, 0.1, mast.z);
      add(group, block(2.6, 0.1, 0.1), MATS.timberDark, mast.x, 2.7, mast.z);
      add(group, barrel(0.15, 0.15, 2.4, 7), MATS.creamWhite, mast.x, 2.56, mast.z).rotation.z = Math.PI / 2;
      add(group, barrel(0.36, 0.28, 0.28, 9), MATS.timber, mast.x, 3.25, mast.z);
      const flag = new THREE.Group();
      flag.position.set(mast.x, 3.8, mast.z);
      add(flag, block(0.72, 0.46, 0.03), paint(0x20262e), 0.38, 0, 0);
      add(flag, pebble(0.11, 0), MATS.creamWhite, 0.38, 0.04, 0.03);
      add(flag, block(0.32, 0.04, 0.05), MATS.creamWhite, 0.38, -0.12, 0.02).rotation.z = 0.4;
      group.add(flag);
      // Cannons at the sides and the bowsprit
      [-1, 1].forEach((s) =>
        [0.4, -2.4].forEach((z) => {
          const gun = add(group, barrel(0.13, 0.17, 0.8, 9), paint(0x3b4350, 0.4), s * 2.95, 0.2, z);
          gun.rotation.z = -s * Math.PI / 2;
        })
      );
      const sprit = add(group, barrel(0.05, 0.1, 1.8, 6), MATS.timberDark, 0, 0.45, -7.8);
      sprit.rotation.x = -1.2;

      const wood = paint(0xa8642f);
      const kegs = barrels.map((b) => {
        const keg = new THREE.Group();
        keg.position.set(0, 0.3, b.z);
        const body = add(keg, barrel(0.3, 0.3, 0.68, 12), wood, 0, 0, 0);
        body.rotation.x = Math.PI / 2;
        [-0.24, 0.24].forEach((z) => (add(keg, barrel(0.315, 0.315, 0.07, 12), paint(0x4b5563, 0.4), 0, 0, z).rotation.x = Math.PI / 2));
        add(keg, block(0.12, 0.44, 0.7), MATS.timberDark, 0, 0, 0);
        group.add(keg);
        return keg;
      });
      return (dt, elapsed) => {
        flag.rotation.y = Math.sin(elapsed * 2.6) * 0.25;
        barrels.forEach((b, i) => {
          b.move(elapsed);
          kegs[i].position.x = b.x;
          kegs[i].rotation.z = -b.x / 0.3;
        });
      };
    },
  });
}

// ============================================================================
// MOON LANDING: craters everywhere, and a flying saucer that pulls the ball along
// ============================================================================
export function createMoonLanding() {
  const mid = { x: 0, z: -1.8 };
  const craters = [
    { x: 0, z: 1.1, r: 0.95, deep: 0.24 },
    { x: -2.2, z: -0.9, r: 0.95, deep: 0.26 },
    { x: 2.0, z: -1.5, r: 1.05, deep: 0.28 },
    { x: -0.7, z: -3.0, r: 0.9, deep: 0.24 },
    { x: 1.7, z: -4.3, r: 0.75, deep: 0.2 },
  ];
  const cup = { x: -1.3, z: -5.0 };
  const heightAt = (x, z) =>
    craters.reduce((sum, c) => {
      const d = Math.hypot(x - c.x, z - c.z) / c.r;
      if (d >= 1.35) return sum;
      const bowl = d < 1 ? -c.deep * (1 - d * d) : 0;
      const rim = 0.08 * Math.max(0, 1 - Math.abs(d - 1) / 0.35);
      return sum + bowl + rim;
    }, 0);
  const saucer = { x: 0, z: -2.0 };
  const BEAM = 1.05;
  const edge = (deg) => 4.15 + 0.25 * Math.sin((deg * 5 * Math.PI) / 180);
  const ground = onStem(mid.x, mid.z, edge, 1.1, 6.8, 54);
  return makeHole({
    id: 313,
    tee: { x: 0, z: 5.8 },
    cup,
    camera: { yaw: 0.04, pitch: 0.56, dist: 9.4 },
    areas: [{ loop: ground, cell: 0.25 }],
    heightAt,
    patches: [
      {
        type: 'fairway',
        covers: (x, z) => Math.hypot(x - saucer.x, z - saucer.z) < BEAM,
        push: (x, z) => ({ x: (saucer.x - x) * 1.8, z: (saucer.z - z) * 1.8 }),
      },
    ],
    decorate(group) {
      const [first, ...rest] = ground.filter((p) => p.z < 3.0);
      const dust = [{ x: 1.1, z: 3.0 }, ...rest, first, { x: -1.1, z: 3.0 }];
      group.add(sheet({ loop: dust, heightAt, cell: 0.25, lift: 0.014 }, paint(0xc3c9d4, 0.95)));
      group.add(pattern({ loop: dust, heightAt, cell: 0.25, lift: 0.024, on: (x, z) => craters.some((c) => Math.hypot(x - c.x, z - c.z) < c.r * 0.8) }, paint(0xa4abba, 0.95)));

      const ufo = new THREE.Group();
      const steel = paint(0xb9c4d4, 0.25);
      add(ufo, barrel(0.45, 0.95, 0.2, 14), steel, 0, 0, 0);
      add(ufo, barrel(0.95, 0.5, 0.18, 14), paint(0x8a4bd0, 0.35), 0, -0.18, 0);
      add(ufo, pebble(0.4, 1), new THREE.MeshStandardMaterial({ color: 0x9ff0d0, transparent: true, opacity: 0.75, flatShading: true, roughness: 0.1 }), 0, 0.14, 0).scale.y = 0.8;
      add(ufo, pebble(0.17, 1), paint(0x4fc36b), 0, 0.2, 0);
      for (let i = 0; i < 8; i++) add(ufo, pebble(0.07, 0), paint(0xffc93c), Math.cos(i * 0.785) * 0.84, -0.06, Math.sin(i * 0.785) * 0.84);
      const beam = add(group, new THREE.CylinderGeometry(0.4, BEAM, 1.5, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xb9ffdf, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), 0, 0.75, 0);
      beam.castShadow = false;
      group.add(ufo);

      // The rocket that got here first
      const rocket = new THREE.Group();
      rocket.position.set(4.6, -0.35, 2.6);
      const red = paint(0xe2333f, 0.4);
      add(rocket, barrel(0.42, 0.5, 1.7, 10), MATS.creamWhite, 0, 1.2, 0);
      add(rocket, spike(0.42, 0.8, 10), red, 0, 2.45, 0);
      add(rocket, pebble(0.18, 1), paint(0x3a8fe0, 0.2), -0.3, 1.5, 0.28);
      for (let i = 0; i < 3; i++) {
        const fin = new THREE.Group();
        fin.rotation.y = i * 2.094;
        add(fin, block(0.5, 0.7, 0.08), red, 0.55, 0.45, 0).rotation.z = 0.25;
        rocket.add(fin);
      }
      group.add(rocket);
      return (dt, elapsed) => {
        saucer.x = Math.sin(elapsed * 0.6) * 1.9;
        saucer.z = -2.0 + Math.cos(elapsed * 0.43) * 0.9;
        ufo.position.set(saucer.x, 1.6 + Math.sin(elapsed * 2) * 0.07, saucer.z);
        ufo.rotation.y = elapsed * 1.5;
        beam.position.set(saucer.x, 0.75, saucer.z);
      };
    },
  });
}

// ============================================================================
// HALF PIPE: down one side and up the other. Too soft and the ball rolls back to the bottom
// ============================================================================
export function createHalfPipe() {
  const TOP = 1.25;
  const wide = 2.2;
  const heightAt = (x, z) => TOP * (smooth((z - 1.5) / 2.9) + smooth((-1.7 - z) / 2.9));
  const board = patrol({ x: 0, z: -0.1, reach: 1.45, speed: 1.15, halfW: 0.46, halfD: 0.17 });
  const loop = [[-wide, 6.8], [-wide, -6.9], [wide, -6.9], [wide, 6.8]].map(point);
  return makeHole({
    id: 314,
    tee: { x: 0, z: 5.8 },
    cup: { x: 0.7, z: -5.6 },
    camera: { yaw: 0.04, pitch: 0.5, dist: 9.4 },
    areas: [{ loop, cell: 0.28 }],
    heightAt,
    // Paint and grip tape on the deck slow a ball that comes up fast
    patches: [{ type: 'fairway', friction: 1.5, covers: (x, z) => z < -4.6 }],
    movingBoxes: [board],
    decorate(group) {
      const ramp = [[-wide, 4.3], [-wide, -4.5], [wide, -4.5], [wide, 4.3]].map(point);
      group.add(sheet({ loop: ramp, heightAt, cell: 0.28, lift: 0.012 }, paint(0xb9c0cc, 0.6)));
      // Spray paint
      const spray = (cx, cz, r, color) =>
        group.add(sheet({ loop: circle(cx, cz, r, 14), heightAt, cell: 0.2, lift: 0.024 }, paint(color)));
      [[-1.2, 2.6, 0.45, 0xff5d8f], [-0.6, 2.9, 0.32, 0xffc93c], [1.2, 1.4, 0.4, 0x35c0b0], [1.1, -2.6, 0.5, 0x8a4bd0], [0.5, -3.0, 0.3, 0xffc93c], [-1.3, -1.6, 0.4, 0xf2600c]].forEach((s) => spray(...s));
      const lips = new Faces();
      [4.36, -4.56].forEach((z) => lips.box(0, heightAt(0, z) - 0.03, z, wide * 2, 0.05, 0.08));
      group.add(lips.mesh(paint(0xe8edf3, 0.2)));

      const skater = new THREE.Group();
      add(skater, block(0.92, 0.06, 0.3), MATS.trimOrange, 0, 0.16, 0);
      [-0.32, 0.32].forEach((x) => [-0.12, 0.12].forEach((z) => (add(skater, barrel(0.07, 0.07, 0.06, 8), MATS.creamWhite, x, 0.07, z).rotation.x = Math.PI / 2)));
      const rider = new THREE.Group();
      const jeans = paint(0x3a5f9e);
      [-0.16, 0.16].forEach((x) => add(rider, block(0.13, 0.36, 0.16), jeans, x, 0.36, 0));
      add(rider, block(0.42, 0.42, 0.26), paint(0x35c08a), 0, 0.72, 0);
      [-0.32, 0.32].forEach((x) => (add(rider, block(0.34, 0.1, 0.1), paint(0xf0c9a0), x, 0.84, 0).rotation.z = x > 0 ? 0.4 : -0.4));
      add(rider, pebble(0.18, 1), paint(0xf0c9a0), 0, 1.08, 0);
      add(rider, pebble(0.2, 1), paint(0xe2333f, 0.3), 0, 1.15, 0).scale.y = 0.75;
      skater.add(rider);
      group.add(skater);
      return (dt, elapsed) => {
        board.move(elapsed);
        skater.position.set(board.x, heightAt(0, board.z), board.z);
        rider.rotation.z = -board.vx * 0.14;
      };
    },
  });
}

// ============================================================================
// AROUND THE CLOCK: the hands sweep over the dial. Follow the edge, or slip through behind them
// ============================================================================
export function createAroundTheClock() {
  const mid = { x: 0, z: -1.7 };
  const face = 4.2;
  const hand = (reach, count, spin, start) =>
    Array.from({ length: count }, (_, i) => ({ x: 0, z: 0, vx: 0, vz: 0, r: 0.15, restitution: 0.5, material: 'wood', built: true, far: 0.55 + ((reach - 0.55) * i) / (count - 1), spin, start }));
  const long = hand(2.75, 9, 0.5, 0.6);
  const short = hand(1.7, 5, 0.17, 3.4);
  const place = (parts, elapsed) =>
    parts.forEach((p) => {
      const a = p.start + elapsed * p.spin;
      p.x = mid.x + Math.cos(a) * p.far;
      p.z = mid.z + Math.sin(a) * p.far;
      p.vx = -Math.sin(a) * p.far * p.spin;
      p.vz = Math.cos(a) * p.far * p.spin;
    });
  place(long, 0);
  place(short, 0);
  return makeHole({
    id: 315,
    tee: { x: 0, z: 5.9 },
    cup: { x: 0, z: mid.z - 3.45 },
    camera: { yaw: 0, pitch: 0.58, dist: 9.6 },
    areas: [{ loop: onStem(mid.x, mid.z, () => face, 1.1, 6.9, 48), cell: 0.4 }],
    circles: [{ ...mid, r: 0.32, restitution: 0.8, material: 'wood', built: true }, ...long, ...short],
    movingBoxes: [solid(-0.45, 0.45, 2.95, 3.2)],
    decorate(group) {
      group.add(sheet({ loop: circle(mid.x, mid.z, face - 0.1, 44), cell: 1, lift: 0.012 }, paint(0xfff6e2, 0.5)));
      const marks = new Faces();
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30;
        const big = i % 5 === 0;
        if (Math.abs(Math.cos(a)) < 0.12 && Math.sin(a) < 0) continue; // The cup is at twelve
        marks.box(mid.x + Math.cos(a) * 3.75, 0.014, mid.z + Math.sin(a) * 3.75, big ? 0.5 : 0.18, 0.012, big ? 0.13 : 0.04, -a);
      }
      group.add(marks.mesh(paint(0x2d333b)));
      add(group, block(0.9, 0.3, 0.25), MATS.trimOrange, 0, 0.15, 3.075);
      add(group, barrel(0.28, 0.34, 0.42, 14), MATS.trimOrange, mid.x, 0.21, mid.z);
      add(group, pebble(0.17, 1), MATS.creamWhite, mid.x, 0.46, mid.z);
      const needle = (parts, color) => {
        const arm = new THREE.Group();
        arm.position.set(mid.x, 0, mid.z);
        const reach = parts.at(-1).far;
        const material = paint(color, 0.4);
        add(arm, block(reach + 0.1, 0.22, 0.28), material, (reach + 0.1) / 2, 0.15, 0);
        add(arm, barrel(0.24, 0.24, 0.22, 3), material, reach + 0.03, 0.15, 0).rotation.y = Math.PI / 2;
        group.add(arm);
        return arm;
      };
      const [slow, fast] = [needle(short, 0x2d333b), needle(long, 0xe2333f)];
      // The two bells of the alarm clock
      const bells = [-1, 1].map((s) => {
        const bell = add(group, new THREE.SphereGeometry(0.75, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), paint(0xffc93c, 0.3), s * 3.1, 0.0, mid.z - 4.0);
        bell.rotation.z = -s * 0.5;
        return bell;
      });
      return (dt, elapsed) => {
        place(long, elapsed);
        place(short, elapsed);
        fast.rotation.y = -(long[0].start + elapsed * long[0].spin);
        slow.rotation.y = -(short[0].start + elapsed * short[0].spin);
        const ringing = elapsed % 12 > 10.8;
        bells.forEach((b, i) => (b.rotation.x = ringing ? Math.sin(elapsed * 40 + i) * 0.08 : 0));
      };
    },
  });
}
