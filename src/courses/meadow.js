import * as THREE from 'three';
import { MATS } from '../holes.js';
import { bumper, makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { arc, circle, loopOf, roundedRect } from './outline.js';

const WATER_Y = -0.2;
const pondMat = new THREE.MeshStandardMaterial({
  color: 0x35b6dd,
  emissive: 0x0a4966,
  emissiveIntensity: 0.22,
  flatShading: true,
  roughness: 0.2,
});
const rippleMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.5 });
const holeMat = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 1 });
const paint = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75 });

function add(group, geometry, material, x, y, z) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  group.add(part);
  return part;
}

// ============================================================================
// DUCK POND: a round lane about a pond. Take a jetty straight across, or go the long way round
// ============================================================================
function duck() {
  const group = new THREE.Group();
  const white = paint(0xfffaf0);
  const orange = paint(0xf28a1c);
  const body = add(group, new THREE.IcosahedronGeometry(0.24, 1), white, 0, 0.1, 0);
  body.scale.set(0.85, 0.62, 1.2);
  const tail = add(group, new THREE.ConeGeometry(0.1, 0.2, 5), white, 0, 0.2, 0.28);
  tail.rotation.x = 0.9;
  add(group, new THREE.IcosahedronGeometry(0.13, 1), white, 0, 0.38, -0.2);
  add(group, new THREE.BoxGeometry(0.1, 0.04, 0.14), orange, 0, 0.36, -0.36);
  [-0.07, 0.07].forEach((x) => add(group, new THREE.BoxGeometry(0.03, 0.03, 0.03), paint(0x1a2433), x, 0.42, -0.3));
  return group;
}

export function createDuckPond() {
  const mid = { x: 0, z: -0.8 };
  const outer = 4.7;
  const pond = 2.45;
  const neck = 1.15;
  const jetty = 0.62;
  const south = Math.asin(neck / outer) * (180 / Math.PI);
  const south2 = Math.cos((south * Math.PI) / 180) * outer + mid.z;

  const shore = circle(mid.x, mid.z, pond, 28);
  return makeHole({
    id: 103,
    tee: { x: 0, z: 6.5 },
    cup: { x: 1.25, z: -4.2 }, // Off to one side, so the jetty alone isn't a hole in one
    camera: { yaw: 0.22, pitch: 0.5, dist: 8.8 },
    areas: [
      {
        loop: loopOf(
          [{ x: -neck, z: south2 }, { x: -neck, z: 7.5 }, { x: neck, z: 7.5 }],
          arc(mid.x, mid.z, outer, 90 - south, 90 + south - 360, 40)
        ),
        islands: [shore],
        cell: 0.25,
        isOpen: (x, z) => Math.abs(x) < jetty && Math.hypot(x - mid.x, z - mid.z) < pond + 0.2,
        pattern: (x, z) =>
          z > south2 ? Math.floor(z) % 2 === 0 : Math.floor((Math.atan2(z - mid.z, x - mid.x) * 12) / Math.PI + 24) % 2 === 0,
      },
      { built: true, loop: roundedRect(-jetty, jetty, mid.z - pond - 0.1, mid.z + pond + 0.1, 0.02) },
    ],
    patches: [{ type: 'bridge', friction: 0.5, covers: (x, z) => Math.abs(x) <= jetty && Math.abs(z - mid.z) < pond }],
    hazard: (x, z) =>
      Math.hypot(x - mid.x, z - mid.z) < pond + 0.1
        ? { type: 'water', height: WATER_Y }
        : { type: 'oob', height: -0.35 },
    decorate(group) {
      const water = sheet({ loop: circle(mid.x, mid.z, pond + 0.05, 28), lift: 0, cell: 0.9 }, pondMat);
      group.add(water);

      const planks = [new Faces(), new Faces()];
      const count = 18;
      const length = (pond * 2 + 0.24) / count;
      for (let i = 0; i < count; i++) {
        planks[i % 2].box(0, -0.1, mid.z - pond - 0.12 + (i + 0.5) * length, jetty * 2 + 0.12, 0.1, length - 0.03);
      }
      group.add(planks[0].mesh(MATS.timber, { castShadow: true }), planks[1].mesh(MATS.timberDark, { castShadow: true }));
      const piles = new Faces();
      [-1, 1].forEach((side) =>
        [-1.6, 0, 1.6].forEach((z) => piles.box(side * (jetty + 0.13), -0.45, mid.z + z, 0.14, 0.72, 0.14))
      );
      group.add(piles.mesh(MATS.timberDark, { castShadow: true }));

      [[-1.7, 0.9, 0.3], [-1.35, 1.35, 0.2], [1.75, -1.1, 0.32], [1.3, -1.5, 0.2], [1.85, 0.8, 0.24]].forEach(
        ([x, z, r], i) => {
          const pad = add(group, new THREE.CylinderGeometry(r, r, 0.03, 9), paint(0x3f9d59), x, WATER_Y + 0.03, mid.z + z);
          pad.castShadow = false;
          if (i % 2 === 0) add(group, new THREE.IcosahedronGeometry(0.09, 0), paint(0xffb3d1), x, WATER_Y + 0.12, mid.z + z);
        }
      );

      // A family of ducks on each side of the jetty, swimming in rounds
      const swimmers = [
        { side: -1, turn: 0, size: 1 },
        { side: -1, turn: 1.15, size: 0.62 },
        { side: -1, turn: 2.0, size: 0.62 },
        { side: 1, turn: 2.6, size: 0.9 },
      ].map((s) => {
        const bird = duck();
        bird.scale.setScalar(s.size);
        const ripple = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.34, 18), rippleMat);
        ripple.rotation.x = -Math.PI / 2;
        ripple.position.y = -0.02;
        bird.add(ripple);
        group.add(bird);
        return { ...s, bird };
      });
      return (dt, elapsed) => {
        water.position.y = WATER_Y + Math.sin(elapsed * 1.6) * 0.015;
        for (const { side, turn, bird } of swimmers) {
          const a = side * (elapsed * 0.45 - turn);
          bird.position.set(side * 1.42 + Math.cos(a) * 0.42, WATER_Y + Math.sin(elapsed * 2 + turn) * 0.02, mid.z + Math.sin(a) * 1.05);
          bird.rotation.y = Math.atan2(Math.sin(a) * 0.42 * side, -Math.cos(a) * 1.05 * side);
        }
      };
    },
  });
}

// ============================================================================
// RABBIT BURROWS: a hedge with no way through but three burrows. Each comes out somewhere else
// ============================================================================
const BURROW_COLORS = [0xf2600c, 0xfffaf0, 0x3a8fe0];

function rabbit() {
  const group = new THREE.Group();
  const fur = paint(0xc9a27c);
  const pale = paint(0xfff1e0);
  const body = add(group, new THREE.IcosahedronGeometry(0.2, 1), fur, 0, 0.1, 0);
  body.scale.set(0.95, 1.15, 0.9);
  add(group, new THREE.IcosahedronGeometry(0.17, 1), fur, 0, 0.4, 0.02);
  add(group, new THREE.IcosahedronGeometry(0.07, 0), pale, 0, 0.36, 0.17);
  [-0.07, 0.07].forEach((x) => {
    const ear = add(group, new THREE.BoxGeometry(0.075, 0.34, 0.05), fur, x, 0.68, 0);
    ear.rotation.z = -x * 2;
    add(group, new THREE.BoxGeometry(0.035, 0.035, 0.02), paint(0x1a2433), x, 0.44, 0.17);
  });
  return group;
}

export function createRabbitBurrows() {
  const lawnY = 0.55; // The garden behind the hedge lies higher
  const hedgeZ = 1.5;
  const mouths = [-1.75, 0, 1.75].map((x) => ({ x, z: 2.75 }));
  const cup = { x: 1.7, z: -5.4 };
  const aim = (x, z, tx, tz) => {
    const len = Math.hypot(tx - x, tz - z);
    return { x: (tx - x) / len, z: (tz - z) / len };
  };
  // Only the left one comes out past the flower beds
  const exits = [
    { x: -1.9, z: -3.6, dir: aim(-1.9, -3.6, -2.3, -4.6), speed: 1.3 },
    { x: -2.1, z: -0.9, dir: aim(-2.1, -0.9, -2.2, -3), speed: 1.3 },
    { x: 1.7, z: -0.9, dir: aim(1.7, -0.9, 0.6, -0.6), speed: 1.2 },
  ];
  // The lawn sinks a little around each burrow, so a near miss still drops in
  const dip = (x, z) =>
    mouths.reduce((sum, m) => {
      const d = Math.hypot(x - m.x, z - m.z) / 0.75;
      return d < 1 ? sum - 0.15 * (1 - d) ** 2 * (1 + 2 * d) : sum;
    }, 0);

  const beds = [
    { x: -0.5, z: -2.6, r: 0.5, restitution: 0.8, material: 'wood', built: true },
    { x: 1.5, z: -3.3, r: 0.5, restitution: 0.8, material: 'wood', built: true },
  ];

  return makeHole({
    id: 203,
    tee: { x: 0, z: 6.5 },
    cup,
    camera: { yaw: 0, pitch: 0.46, dist: 8.4 },
    areas: [
      { loop: roundedRect(-2.8, 2.8, 2.05, 7.5, 0.7), cell: 0.25 },
      { loop: roundedRect(-3.2, 3.2, -6.9, 0.95, 1.5) },
    ],
    heightAt: (x, z) => (z > hedgeZ ? dip(x, z) : lawnY),
    circles: beds,
    tunnels: mouths.map((m, i) => ({ ...m, r: 0.4, exit: exits[i] })), // The rim counts, so no ball stops half in
    decorate(group) {
      const burrow = (x, y, z, color) => {
        const mouth = add(group, new THREE.CylinderGeometry(0.3, 0.3, 0.02, 16), holeMat, x, y + 0.012, z);
        mouth.castShadow = false;
        const ring = add(group, new THREE.TorusGeometry(0.34, 0.055, 6, 18), paint(color), x, y + 0.03, z);
        ring.rotation.x = Math.PI / 2;
      };
      mouths.forEach((m, i) => {
        burrow(m.x, dip(m.x + 0.3, m.z), m.z, BURROW_COLORS[i]);
        burrow(exits[i].x, lawnY, exits[i].z, BURROW_COLORS[i]);
        // A flag on the hedge in the burrow's color
        add(group, new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), MATS.creamWhite, m.x, 1.25, hedgeZ);
        add(group, new THREE.BoxGeometry(0.42, 0.24, 0.03), paint(BURROW_COLORS[i]), m.x + 0.22, 1.46, hedgeZ);
      });

      // The hedge fills the step between the two lawns
      const hedge = new Faces();
      const leaves = [0x2d8a4e, 0x35985a, 0x27794a];
      for (let i = 0; i < 13; i++) {
        const x = -2.95 + (i * 5.9) / 12;
        hedge.color(leaves[(i * 2) % 3]).box(x, -0.4, hedgeZ, 0.56, 1.28 + (i % 3) * 0.1, 0.62, (i % 4) * 0.05);
      }
      const green = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
      group.add(hedge.mesh(green, { castShadow: true, colored: true }));

      const petals = [0xff5964, 0xffd166, 0xc77dff, 0xffffff];
      for (const bed of beds) {
        const rim = bumper(bed.x, lawnY, bed.z, bed.r);
        rim.scale.y = 0.6;
        group.add(rim);
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4;
          const r = i === 0 ? 0 : 0.27;
          const y = lawnY + 0.36 + (i % 3) * 0.05;
          add(group, new THREE.IcosahedronGeometry(0.1, 0), paint(petals[i % 4]), bed.x + Math.cos(a) * r, y, bed.z + Math.sin(a) * r);
        }
      }

      // A rabbit pops up from one of the far burrows, then from another
      const bunny = rabbit();
      group.add(bunny);
      return (dt, elapsed) => {
        const turn = elapsed / 3.2;
        const spot = exits[(Math.floor(turn) * 2) % 3];
        const up = Math.min(1, Math.sin((turn % 1) * Math.PI) * 1.6);
        bunny.position.set(spot.x, lawnY - 0.95 + up * 0.9, spot.z);
      };
    },
  });
}
