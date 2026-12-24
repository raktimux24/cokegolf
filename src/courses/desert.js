import * as THREE from 'three';
import { MATS, buildBridge, buildStream } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces } from './mesh.js';
import { arc, laneEdges, loopOf } from './outline.js';

const paint = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75 });

function add(group, geometry, material, x, y, z) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  group.add(part);
  return part;
}

// ============================================================================
// RATTLESNAKE BEND: the lane is a snake lying in the sun, from the rattle at the tee to the head
// ============================================================================
function straight(from, to, steps) {
  return Array.from({ length: steps }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / steps,
    z: from.z + ((to.z - from.z) * i) / steps,
  }));
}

export function createRattlesnakeBend() {
  const head = { x: 1.9, z: -4.75, rx: 1.75, rz: 1.9 };
  const spine = [
    ...straight({ x: -3.5, z: 6 }, { x: 1.9, z: 6 }, 8),
    ...arc(1.9, 4.1, 1.9, 90, -90, 16).slice(0, -1),
    ...straight({ x: 1.9, z: 2.2 }, { x: -1.9, z: 2.2 }, 7),
    ...arc(-1.9, 0.3, 1.9, 90, 270, 16).slice(0, -1),
    ...straight({ x: -1.9, z: -1.6 }, { x: 0.4, z: -1.6 }, 4),
    ...arc(0.4, -3.1, 1.5, 90, 0, 9),
  ];
  // Thin at the tail, full in the middle, and a neck before the head
  const { left, right } = laneEdges(spine, (t) => 0.78 + 0.27 * Math.min(1, t * 5) - 0.17 * Math.max(0, t * 6 - 5));
  const neck = (Math.acos((right.at(-1).x - head.x) / head.rx) * 180) / Math.PI;
  const skull = arc(0, 0, 1, neck, -180 - neck, 26).map((p) => ({ x: head.x + p.x * head.rx, z: head.z + p.z * head.rz }));
  const [a, b] = left.at(-1).x < right.at(-1).x ? [left, right] : [right, left];

  let walked = 0;
  const marks = spine.map((p, i) => {
    if (i > 0) walked += Math.hypot(p.x - spine[i - 1].x, p.z - spine[i - 1].z);
    return { ...p, at: walked };
  });
  // Diamonds down the back
  const pattern = (x, z) => {
    if (z < -3.2) return Math.abs(x - head.x) / 1.1 + Math.abs(z - head.z) / 1.4 > 1;
    let near = marks[0];
    let gap = Infinity;
    for (const m of marks) {
      const d = Math.hypot(x - m.x, z - m.z);
      if (d < gap) [near, gap] = [m, d];
    }
    return gap / 0.8 + Math.abs(((near.at / 1.9) % 1) - 0.5) * 2 > 1;
  };

  // Two humps where the snake arches its back
  const hump = (x, z, cx, cz) => 0.17 * Math.exp(-(((x - cx) / 0.75) ** 2)) * Math.max(0, 1 - ((z - cz) / 1.8) ** 4);
  return makeHole({
    id: 108,
    tee: { x: -2.7, z: 6 },
    cup: { x: 1.9, z: -5.2 },
    camera: { yaw: -0.62, pitch: 0.62, dist: 10.6 },
    areas: [{ loop: loopOf(a, [...skull].reverse(), [...b].reverse()), pattern, cell: 0.2 }],
    heightAt: (x, z) => hump(x, z, 0, 2.2) + hump(x, z, -0.7, -1.6),
    decorate(group) {
      const scale = paint(0xd9a441);
      const dark = paint(0x241a12);
      [-1, 1].forEach((side) => {
        const x = head.x + side * 1.62;
        add(group, new THREE.IcosahedronGeometry(0.36, 1), scale, x, 0.34, -5.55);
        add(group, new THREE.IcosahedronGeometry(0.22, 1), paint(0xffe27a), x - side * 0.05, 0.52, -5.33);
        add(group, new THREE.BoxGeometry(0.07, 0.26, 0.08), dark, x - side * 0.06, 0.53, -5.14);
      });
      const tongue = new Faces();
      tongue.box(head.x, -0.05, -7.25, 0.2, 0.08, 1.0);
      tongue.box(head.x - 0.22, -0.05, -7.98, 0.13, 0.08, 0.75, 0.6);
      tongue.box(head.x + 0.22, -0.05, -7.98, 0.13, 0.08, 0.75, -0.6);
      group.add(tongue.mesh(paint(0xe2333f), { castShadow: true }));

      const rattle = new THREE.Group();
      rattle.position.set(-3.75, 0.12, 6);
      group.add(rattle);
      [0.42, 0.38, 0.33, 0.27, 0.2].forEach((r, i) => {
        const ring = add(rattle, new THREE.IcosahedronGeometry(r, 1), i % 2 ? dark : scale, -0.2 - i * 0.3, 0, 0);
        ring.scale.x = 0.55;
      });
      return (dt, elapsed) => {
        const shaking = Math.sin(elapsed * 0.9) > 0.55;
        rattle.rotation.y = shaking ? Math.sin(elapsed * 38) * 0.09 : 0;
      };
    },
  });
}

// ============================================================================
// CANYON LEAP: fly over the river off a ramp, or go round by the bridge
// ============================================================================
const MESA = 1.15;
const RED_ROCK = [
  { to: 0.86, out: 0.1, color: 0xe08a4f },
  { to: 0.52, out: 0.24, color: 0xc4633a },
  { to: 0.3, out: 0.16, color: 0xe9a567 },
  { to: -0.02, out: 0.3, color: 0xb2532f },
  { to: -0.5, out: 0.52, color: 0xc97045 },
];

export function createCanyonLeap() {
  const lip = 2.2;
  const far = 0.3;
  const river = (lip + far) / 2;
  const bridge = { x: 3.85, halfW: 0.75, halfL: 1.0, arch: 0.14 };

  const heightAt = (x, z) => {
    if (x > 2.4 && Math.abs(z - river) < bridge.halfL) {
      return MESA + bridge.arch * Math.cos(((z - river) / bridge.halfL) * (Math.PI / 2));
    }
    const rise = x < 2.4 && z > river ? Math.max(0, Math.min(1, (4.1 - z) / (4.1 - lip))) : 0;
    // The far side tips away from the river, so a ball that made it over doesn't roll back in
    const tip = x < 2.4 && z < far && z > -1.4 ? 0.14 * ((z + 1.4) / (far + 1.4)) ** 2 : 0;
    return MESA + 0.42 * rise ** 1.6 + tip;
  };
  const point = ([x, z]) => ({ x, z });

  return makeHole({
    id: 208,
    tee: { x: 0, z: 6.4 },
    cup: { x: 0, z: -5.6 },
    camera: { yaw: 0.16, pitch: 0.44, dist: 9.2 },
    areas: [
      {
        loop: [
          [-1.7, 7.6], [2.4, 7.6], [3.4, 7.1], [4.6, 5.6], [4.6, lip + 0.05], [3.1, lip + 0.05], [3.1, 4.6],
          [1.7, 4.6], [1.7, lip], [-1.7, lip],
        ].map(point),
        isOpen: (x, z) => z < lip + 0.1,
      },
      {
        loop: [
          [-2.1, far], [2.1, far], [2.1, -0.8], [3.1, -0.8], [3.1, far - 0.05], [4.6, far - 0.05], [4.6, -1.7],
          [3.3, -3.1], [2.1, -3.4], [2.1, -6.8], [-2.1, -6.8],
        ].map(point),
        isOpen: (x, z) => z > far - 0.1,
      },
      { built: true, loop: [[3.1, lip + 0.1], [4.6, lip + 0.1], [4.6, far - 0.1], [3.1, far - 0.1]].map(point) },
    ],
    circles: [{ x: 0, z: -3.9, r: 0.42, restitution: 0.3, material: 'stone', built: true }],
    curbs: [bridge.x - bridge.halfW, bridge.x + bridge.halfW].map((x) => ({ x1: x, z1: lip + 0.05, x2: x, z2: far - 0.05 })),
    patches: [{ type: 'bridge', friction: 0.6, covers: (x, z) => x > 2.4 && Math.abs(z - river) < bridge.halfL }],
    hazard: (x, z) => (Math.abs(z - river) < 1.5 ? { type: 'water', height: -0.22 } : { type: 'oob', height: -0.35 }),
    heightAt,
    cliff: RED_ROCK,
    decorate(group) {
      const stream = buildStream(river, 2.9);
      group.add(stream.group);
      const planks = buildBridge(bridge.x, river, bridge.halfW, bridge.halfL, bridge.arch);
      planks.position.y = MESA;
      group.add(planks);

      // A boulder guards the cup, so the leap alone doesn't sink the ball
      const boulder = add(group, new THREE.DodecahedronGeometry(0.5, 0), paint(0xcf7a48), 0, MESA + 0.22, -3.9);
      boulder.scale.set(1, 0.85, 1);
      boulder.rotation.y = 0.4;

      // Chevrons up the ramp point the way over
      const arrows = new Faces();
      for (let i = 0; i < 3; i++) {
        const z = 3.75 - i * 0.55;
        for (const side of [-1, 1]) {
          const at = (x, dz) => [side * x, heightAt(0, z + dz) + 0.02, z + dz];
          arrows.quad(at(0, 0), at(0.75, 0.32), at(0.75, 0.5), at(0, 0.18), [0, 1, 0]);
        }
      }
      group.add(arrows.mesh(MATS.trimOrange));
      return (dt, elapsed) => stream.update(dt, elapsed);
    },
  });
}
