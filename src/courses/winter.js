import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { circle, loopOf, roundedRect } from './outline.js';

const ICE_DRAG = 0.16;
const iceMat = new THREE.MeshStandardMaterial({
  color: 0xa5e8ff,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.12,
  flatShading: true,
  roughness: 0.14,
});
const paint = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.4 });
const smooth = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

// ============================================================================
// CURLING CLUB: slide down the rink and knock the loose stones out of the way of the cup
// ============================================================================
export function createCurlingClub() {
  const house = { x: 0, z: -4.9 };
  const edge = 1.6; // The house lies in a shallow dish, so a slow ball curls in to the middle
  const heightAt = (x, z) => 0.07 * smooth((Math.hypot(x - house.x, z - house.z) - 0.3) / (edge - 0.3));
  const ice = roundedRect(-2.5, 2.5, -7.35, 4.6, 1.3);
  const [ORANGE, BLUE] = [0xf2600c, 0x2f7fd6];

  return makeHole({
    id: 113,
    tee: { x: 0, z: 6.2 },
    cup: { ...house },
    camera: { yaw: 0, pitch: 0.46, dist: 8.6 },
    areas: [{ loop: roundedRect(-2.6, 2.6, -7.5, 7.3, 1.4) }],
    heightAt,
    friction: 0.55,
    patches: [{ type: 'ice', friction: ICE_DRAG, covers: (x, z) => z < 4.6 }],
    stones: [
      // A guard across the rink, with no gap wide enough for the ball
      ...[-1.98, -1.12, -0.36, 0.4, 1.16, 1.98].map((x, i) => ({
        x,
        z: -2.3 - (i % 2) * 0.24,
        r: 0.34,
        color: i % 2 ? BLUE : ORANGE,
      })),
      { x: -0.5, z: -3.95, r: 0.34, color: ORANGE },
      { x: 0.85, z: -4.35, r: 0.34, color: BLUE },
    ],
    decorate(group) {
      group.add(sheet({ loop: ice, heightAt, cell: 0.5 }, iceMat));
      const ring = (r, inner, color) => {
        const islands = [circle(house.x, house.z, inner, 28)];
        const loop = circle(house.x, house.z, r, 28);
        group.add(sheet({ loop, islands, heightAt, lift: 0.026, cell: 0.4 }, paint(color)));
      };
      ring(1.85, 1.35, 0x3a8fe0);
      ring(1.35, 0.85, 0xf6fbff);
      ring(0.85, 0.3, 0xf2600c);
      const lines = new Faces();
      [3.2, -1.0].forEach((z) => lines.quad([-2.4, heightAt(0, z) + 0.024, z - 0.05], [2.4, heightAt(0, z) + 0.024, z - 0.05], [2.4, heightAt(0, z) + 0.024, z + 0.05], [-2.4, heightAt(0, z) + 0.024, z + 0.05], [0, 1, 0]));
      group.add(lines.mesh(paint(0xe0453a)));
    },
  });
}

// ============================================================================
// BOBSLED SPIRAL: an ice run that winds down round the mountain, to a cup on a little hill in the middle
// ============================================================================
const SNOW_BANK = [
  { to: 0.9, out: 0.22, color: 0xe3f0fb },
  { to: 0.35, out: 0.17, color: 0xc4dcf0 },
  { to: -0.5, out: 0.2, color: 0xa9cbe6 },
];

export function createBobsledSpiral() {
  const mid = { x: -0.5, z: 0 };
  const lane = 1.7;
  const wall = 0.35;
  // Radius of the outer edge after `turn` degrees. Each time round, the lane moves in by its own width
  const outer = (turn) => 5.5 - ((lane + wall) * turn) / 360;
  const at = (r, turn) => {
    const a = (-turn * Math.PI) / 180;
    return { x: mid.x + Math.cos(a) * r, z: mid.z + Math.sin(a) * r };
  };
  const sweep = (from, to, radius) => {
    const steps = Math.round(Math.abs(to - from) / 9);
    return Array.from({ length: steps + 1 }, (_, i) => {
      const turn = from + ((to - from) * i) / steps;
      return at(radius(turn), turn);
    });
  };
  const inner = (turn) => outer(turn) - lane;

  const top = 6.9;
  const startZ = 5.1;
  const runLength = startZ + 2 * Math.PI * (outer(180) - lane / 2);
  const DROP = 1.75;
  const HILL = 0.24; // Under the cup
  const cup = { x: mid.x - 0.4, z: mid.z - 0.55 };

  const heightAt = (x, z) => {
    const dx = x - mid.x;
    const dz = z - mid.z;
    const r = Math.hypot(dx, dz);
    const turn = (((-Math.atan2(dz, dx) * 180) / Math.PI) % 360 + 360) % 360;
    const onStraight = z >= 0 && dx > inner(0) - wall / 2;
    if (!onStraight && r < inner(turn) - wall / 2) {
      return HILL * (1 - smooth((Math.hypot(x - cup.x, z - cup.z) - 0.36) / 0.75));
    }
    const across = onStraight ? dx - inner(0) : r - inner(turn);
    const run = onStraight ? startZ - z : startZ + (turn / 360) * (runLength - startZ);
    const left = 1 - Math.max(0, run) / runLength;
    const drop = left > 0.1 ? left - 0.05 : 5 * left * left; // Levels out into the middle
    const bank = onStraight ? smooth(run / startZ) * 0.12 : 0.12 * Math.min(1, left * 6);
    return DROP * drop + bank * Math.max(0, Math.min(1, across / lane)) ** 2;
  };

  const outside = sweep(0, 720, outer);
  const inside = sweep(360, 0, inner);
  const iceLoop = loopOf([{ x: mid.x + inner(0), z: startZ }, { x: mid.x + outer(0), z: startZ }], sweep(0, 351, outer), sweep(351, 0, inner));
  const onIce = (x, z) => heightAt(x, z) > HILL + 0.01 && z < startZ;

  return makeHole({
    id: 213,
    tee: { x: mid.x + inner(0) + lane / 2, z: 6.0 },
    cup,
    camera: { yaw: 0.12, pitch: 0.58, dist: 9.4 },
    areas: [
      { loop: loopOf([{ x: mid.x + inner(0), z: top }, { x: mid.x + outer(0), z: top }], outside, inside), cell: 0.45 },
    ],
    heightAt,
    cliff: SNOW_BANK,
    patches: [{ type: 'ice', friction: ICE_DRAG, covers: onIce }],
    decorate(group) {
      group.add(sheet({ loop: iceLoop, heightAt, cell: 0.45 }, iceMat));

      // The start gate
      const gateX = mid.x + inner(0) + lane / 2;
      const y = heightAt(gateX, startZ);
      const posts = new Faces();
      [-1, 1].forEach((side) => posts.box(gateX + side * (lane / 2 + 0.08), y, startZ, 0.16, 1.5, 0.16));
      group.add(posts.mesh(MATS.timberDark, { castShadow: true }));
      const beam = new Faces();
      beam.box(gateX, y + 1.42, startZ, lane + 0.5, 0.34, 0.14);
      group.add(beam.mesh(MATS.trimOrange, { castShadow: true }));
      const checks = new Faces();
      for (let i = 0; i < 8; i++) checks.box(gateX - 0.86 + i * 0.245, y + 1.5 + (i % 2) * 0.09, startZ + 0.075, 0.12, 0.09, 0.02);
      group.add(checks.mesh(MATS.creamWhite));
    },
  });
}
