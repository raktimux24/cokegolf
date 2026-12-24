import * as THREE from 'three';
import { ball, box, cone, cyl, groundHeight, mergeColored, paintedMesh } from './low-poly.js';

const INK = 0x1a2433;
const WHITE = 0xfffaf0;
const eyes = (x, y, z, r = 0.05, color = INK) => [ball(r, x, y, z, color), ball(r, x, y, -z, color)];

// Each looks along +x and stands on y = 0. `legs` are [thickness, length, color, [[x, z], ...]] and swing in
// turn, `wing` is one wing reaching along +z that is mirrored for the other side
const ANIMALS = {
  camel: {
    legs: [0.16, 0.95, 0xb0763c, [[0.55, 0.24], [0.5, -0.24], [-0.55, 0.24], [-0.6, -0.24]]],
    body: () => [
      ball(0.62, 0, 1.25, 0, 0xd59a55, [1.35, 0.72, 0.7]),
      cone(0.34, 0.6, -0.34, 1.82, 0, 0xe6b26d, { sides: 6 }), cone(0.34, 0.6, 0.34, 1.82, 0, 0xe6b26d, { sides: 6 }),
      box(0.36, 0.1, 0.9, 0, 1.68, 0, 0xc2482a), box(0.34, 0.5, 0.08, 0, 1.4, 0.44, 0xc2482a), box(0.34, 0.5, 0.08, 0, 1.4, -0.44, 0xc2482a),
      cyl(0.13, 0.2, 1.1, 1.0, 1.65, 0, 0xd59a55, { tilt: 0.45 }), ball(0.24, 1.36, 2.2, 0, 0xe6b26d, [1.5, 0.8, 0.8]), ball(0.13, 1.64, 2.12, 0, 0xb0763c),
      cone(0.07, 0.2, 1.18, 2.44, 0.12, 0xb0763c), cone(0.07, 0.2, 1.18, 2.44, -0.12, 0xb0763c), ...eyes(1.46, 2.28, 0.17),
    ],
  },
  penguin: {
    gait: 'waddle',
    body: () => [
      ball(0.42, 0, 0.55, 0, 0x27344a, [0.9, 1.25, 1]), ball(0.36, 0.13, 0.5, 0, 0xffffff, [0.8, 1.15, 0.85]), ball(0.28, 0.04, 1.14, 0, 0x27344a),
      ball(0.15, 0.2, 1.12, 0.09, 0xffffff), ball(0.15, 0.2, 1.12, -0.09, 0xffffff), ...eyes(0.33, 1.16, 0.09, 0.04), cone(0.08, 0.26, 0.4, 1.06, 0, 0xf2960c, { tilt: 1.57 }),
      box(0.3, 0.08, 0.2, 0.12, 0.04, 0.17, 0xf2960c), box(0.3, 0.08, 0.2, 0.12, 0.04, -0.17, 0xf2960c), cyl(0.3, 0.32, 0.12, 0.03, 0.92, 0, 0xe2333f),
    ],
    wing: () => [ball(0.3, 0, -0.26, 0.05, 0x3b4a66, [0.55, 1.05, 0.22])],
    hinge: [0, 0.82, 0.36],
    flap: 0.22,
  },
  seal: {
    gait: 'hop',
    body: () => [
      ball(0.42, 0, 0.36, 0, 0x7d8ea8, [1.6, 0.8, 0.9]), ball(0.3, 0.58, 0.68, 0, 0x7d8ea8, [0.9, 1.3, 0.9]), ball(0.26, 0.68, 1.02, 0, 0x8b9cb6), ball(0.13, 0.9, 0.96, 0, 0xb9c6d8), ball(0.05, 1.02, 1.0, 0, INK),
      ...eyes(0.84, 1.1, 0.13, 0.045), box(0.5, 0.07, 0.26, -0.85, 0.14, 0.14, 0x647590), box(0.5, 0.07, 0.26, -0.85, 0.14, -0.14, 0x647590), box(0.24, 0.07, 0.44, 0.4, 0.06, 0.42, 0x647590), box(0.24, 0.07, 0.44, 0.4, 0.06, -0.42, 0x647590),
    ],
  },
  vulture: {
    body: () => [ball(0.3, 0, 0, 0, 0x74605a, [1.7, 0.7, 0.8]), ball(0.16, 0.55, 0.08, 0, 0xf0a89a), cone(0.07, 0.2, 0.74, 0.04, 0, 0xffc93c, { tilt: 1.57 }), box(0.4, 0.05, 0.36, -0.6, 0, 0, 0x5b4a46)],
    wing: () => [box(0.46, 0.05, 0.9, 0, 0, 0.45, 0x5b4a46), box(0.34, 0.04, 0.6, -0.04, 0, 1.15, 0x43342f)],
    hinge: [0, 0.06, 0.16],
  },
  crab: {
    gait: 'side',
    legs: [0.07, 0.24, 0xc2382f, [[0.24, 0.42], [0, 0.46], [-0.24, 0.42], [0.24, -0.42], [0, -0.46], [-0.24, -0.42]]],
    body: () => [
      ball(0.42, 0, 0.34, 0, 0xe8513f, [0.95, 0.55, 1.25]), cyl(0.03, 0.03, 0.26, 0.28, 0.6, 0.14, 0xc2382f), cyl(0.03, 0.03, 0.26, 0.28, 0.6, -0.14, 0xc2382f), ball(0.09, 0.28, 0.76, 0.14, WHITE), ball(0.09, 0.28, 0.76, -0.14, WHITE), ...eyes(0.36, 0.76, 0.14, 0.04),
      cyl(0.06, 0.06, 0.4, 0.42, 0.4, 0.5, 0xc2382f, { tilt: 1 }), cyl(0.06, 0.06, 0.4, 0.42, 0.4, -0.5, 0xc2382f, { tilt: 1 }), ball(0.17, 0.62, 0.56, 0.5, 0xe8513f, [1.2, 0.9, 0.7]), ball(0.17, 0.62, 0.56, -0.5, 0xe8513f, [1.2, 0.9, 0.7]),
    ],
  },
  turtle: {
    legs: [0.18, 0.22, 0x74c47f, [[0.4, 0.4], [0.4, -0.4], [-0.4, 0.4], [-0.4, -0.4]]],
    pace: 0.35,
    body: () => [ball(0.6, 0, 0.32, 0, 0x8a5f34, [1.05, 0.72, 0.9]), ball(0.5, 0, 0.42, 0, 0xb9834a, [0.9, 0.76, 0.76]), cyl(0.6, 0.6, 0.1, 0, 0.24, 0, 0xe6cf8f, { sides: 10 }), ball(0.2, 0.78, 0.42, 0, 0x74c47f, [1.2, 0.9, 0.9]), ...eyes(0.92, 0.5, 0.12, 0.04)],
  },
  dolphin: {
    gait: 'leap',
    body: () => [
      ball(0.42, 0, 0, 0, 0x4f8fd0, [2.1, 0.85, 0.85]), ball(0.36, 0.12, -0.1, 0, 0xdff0ff, [2, 0.75, 0.75]), cone(0.14, 0.5, 1.02, -0.05, 0, 0x4f8fd0, { tilt: 1.57 }), cone(0.2, 0.5, -0.12, 0.48, 0, 0x3a74b5, { sides: 4, tilt: -0.5 }),
      box(0.3, 0.06, 0.9, -1.0, 0, 0, 0x3a74b5), box(0.24, 0.05, 1.05, 0.3, -0.14, 0, 0x3a74b5), ...eyes(0.66, 0.08, 0.27, 0.045),
    ],
  },
  gull: {
    body: () => [ball(0.22, 0, 0, 0, WHITE, [1.7, 0.8, 0.85]), ball(0.14, 0.38, 0.1, 0, WHITE), cone(0.05, 0.2, 0.56, 0.08, 0, 0xffb12e, { tilt: 1.57 }), box(0.26, 0.04, 0.24, -0.42, 0, 0, 0xdfe8f0)],
    wing: () => [box(0.28, 0.04, 0.6, 0, 0, 0.3, 0xdfe8f0), box(0.2, 0.03, 0.42, -0.03, 0, 0.78, 0x5a687c)],
    hinge: [0, 0.04, 0.1],
  },
  elephant: {
    legs: [0.34, 0.75, 0x75869c, [[0.5, 0.34], [0.5, -0.34], [-0.5, 0.34], [-0.5, -0.34]]],
    pace: 0.6,
    body: () => [
      ball(0.8, -0.05, 1.25, 0, 0x8fa1b8, [1.25, 0.9, 0.85]), ball(0.5, 1.05, 1.6, 0, 0x9fb0c6), cyl(0.15, 0.19, 0.7, 1.5, 1.25, 0, 0x9fb0c6, { tilt: -0.3 }), cyl(0.14, 0.12, 0.6, 1.62, 0.7, 0, 0x8fa1b8, { tilt: 0.15 }),
      ball(0.42, 0.82, 1.65, 0.52, 0x75869c, [0.5, 1.1, 0.7]), ball(0.42, 0.82, 1.65, -0.52, 0x75869c, [0.5, 1.1, 0.7]), cone(0.06, 0.42, 1.5, 1.3, 0.26, WHITE, { tilt: 2.1 }), cone(0.06, 0.42, 1.5, 1.3, -0.26, WHITE, { tilt: 2.1 }), ...eyes(1.42, 1.78, 0.27, 0.06),
    ],
  },
  monkey: {
    gait: 'hop',
    legs: [0.12, 0.35, 0x7a4d2c, [[0.22, 0.16], [0.22, -0.16], [-0.22, 0.16], [-0.22, -0.16]]],
    body: () => [
      ball(0.32, 0, 0.58, 0, 0x8f5d36, [1.2, 1, 0.9]), ball(0.29, 0.36, 0.98, 0, 0x8f5d36), ball(0.22, 0.48, 0.95, 0, 0xedc293), ball(0.1, 0.3, 1.02, 0.29, 0xd9a877), ball(0.1, 0.3, 1.02, -0.29, 0xd9a877), ...eyes(0.66, 1.02, 0.09, 0.04),
      cyl(0.04, 0.05, 0.55, -0.5, 0.75, 0, 0x7a4d2c, { tilt: -0.7 }), cyl(0.04, 0.04, 0.35, -0.62, 1.1, 0, 0x7a4d2c, { tilt: 0.4 }),
    ],
  },
  tiger: {
    legs: [0.18, 0.5, 0xd9771f, [[0.5, 0.2], [0.5, -0.2], [-0.5, 0.2], [-0.5, -0.2]]],
    body: () => [
      ball(0.42, 0, 0.75, 0, 0xf2962e, [1.7, 0.85, 0.85]), ...[-0.45, -0.15, 0.15, 0.42].map((x) => cyl(0.375, 0.375, 0.08, x, 0.76, 0, 0x33261d, { tilt: 1.57, sides: 9 })), ball(0.32, 0.86, 1.05, 0, 0xf2962e), ball(0.17, 1.1, 0.95, 0, 0xfff3dc),
      cone(0.1, 0.18, 0.8, 1.36, 0.18, 0xf2962e), cone(0.1, 0.18, 0.8, 1.36, -0.18, 0xf2962e), ball(0.05, 1.27, 1.0, 0, 0x33261d), ...eyes(1.1, 1.16, 0.13, 0.045), cyl(0.05, 0.05, 0.7, -0.95, 1.05, 0, 0xd9771f, { tilt: -0.6 }), ball(0.08, -1.16, 1.36, 0, 0x33261d),
    ],
  },
  parrot: {
    body: () => [ball(0.2, 0, 0, 0, 0xe2333f, [1.6, 0.85, 0.85]), ball(0.15, 0.32, 0.1, 0, 0xe2333f), cone(0.07, 0.16, 0.48, 0.06, 0, INK, { tilt: 1.9 }), box(0.6, 0.04, 0.12, -0.52, -0.02, 0, 0xffc93c), ...eyes(0.4, 0.15, 0.1, 0.03)],
    wing: () => [box(0.26, 0.04, 0.42, 0, 0, 0.21, 0x2f8fe0), box(0.18, 0.03, 0.34, -0.04, 0, 0.55, 0xffc93c)],
    hinge: [0, 0.04, 0.1],
  },
  bat: {
    body: () => [ball(0.2, 0, 0, 0, 0x6d55a0, [1, 1.15, 1]), cone(0.07, 0.2, 0.02, 0.28, 0.1, 0x6d55a0), cone(0.07, 0.2, 0.02, 0.28, -0.1, 0x6d55a0), ...eyes(0.17, 0.08, 0.08, 0.045, 0xffd35c)],
    wing: () => [box(0.34, 0.03, 0.44, 0, 0, 0.22, 0x54407f), box(0.24, 0.03, 0.36, 0.04, 0, 0.6, 0x43326b)],
    hinge: [0, 0.03, 0.12],
  },
  cat: {
    legs: [0.1, 0.36, 0x2a2440, [[0.3, 0.12], [0.3, -0.12], [-0.3, 0.12], [-0.3, -0.12]]],
    body: () => [
      ball(0.26, 0, 0.52, 0, 0x2a2440, [1.7, 0.85, 0.8]), ball(0.24, 0.5, 0.82, 0, 0x2a2440), cone(0.09, 0.2, 0.48, 1.08, 0.13, 0x2a2440, { sides: 4 }), cone(0.09, 0.2, 0.48, 1.08, -0.13, 0x2a2440, { sides: 4 }), ...eyes(0.7, 0.86, 0.1, 0.055, 0xa8ff6e),
      cyl(0.17, 0.17, 0.07, 0.38, 0.64, 0, 0xf2600c), cyl(0.04, 0.05, 0.6, -0.52, 0.88, 0, 0x2a2440, { tilt: -0.3 }),
    ],
  },
  ghost: {
    gait: 'float',
    body: () => [
      cyl(0.34, 0.46, 0.8, 0, 0.7, 0, 0xf4f1ff, { sides: 10 }), ball(0.36, 0, 1.12, 0, 0xffffff), ...[0, 1, 2, 3, 4].map((i) => cone(0.17, 0.3, Math.cos(i * 1.257) * 0.3, 0.2, Math.sin(i * 1.257) * 0.3, 0xdcd6ff, { tilt: Math.PI })),
      ball(0.07, 0.32, 1.18, 0.13, INK, [0.6, 1.4, 1]), ball(0.07, 0.32, 1.18, -0.13, INK, [0.6, 1.4, 1]), ball(0.08, 0.36, 0.95, 0, INK, [0.5, 1.2, 1]), ball(0.13, 0.12, 0.85, 0.42, 0xffffff), ball(0.13, 0.12, 0.85, -0.42, 0xffffff),
    ],
  },
  alien: {
    gait: 'hop',
    legs: [0.11, 0.3, 0x3f9f4e, [[0, 0.13], [0, -0.13]]],
    body: () => [
      cyl(0.17, 0.28, 0.5, 0, 0.52, 0, 0xa86bea), ball(0.42, 0.02, 1.08, 0, 0x7be06f, [0.9, 0.85, 1.1]), cyl(0.025, 0.025, 0.3, 0, 1.52, 0.2, 0x4fb84f, { roll: 0.3 }), cyl(0.025, 0.025, 0.3, 0, 1.52, -0.2, 0x4fb84f, { roll: -0.3 }), ball(0.08, 0, 1.7, 0.25, 0xffc93c), ball(0.08, 0, 1.7, -0.25, 0xffc93c),
      ball(0.13, 0.32, 1.1, 0.17, INK, [0.6, 1.2, 0.9]), ball(0.13, 0.32, 1.1, -0.17, INK, [0.6, 1.2, 0.9]),
    ],
  },
  rover: {
    gait: 'roll',
    body: () => [
      box(1.3, 0.34, 0.8, 0, 0.62, 0, WHITE), box(1.34, 0.1, 0.84, 0, 0.46, 0, 0xf2600c), box(0.8, 0.05, 1.3, -0.2, 0.86, 0, 0x2f6fc0), cyl(0.04, 0.04, 0.7, 0.5, 1.1, 0, 0x8a96aa), box(0.26, 0.2, 0.4, 0.54, 1.5, 0, 0xc4cee0), ...eyes(0.68, 1.5, 0.1, 0.07, 0x3a8fe0),
      ...[-0.5, 0, 0.5].flatMap((x) => [0.5, -0.5].map((z) => cyl(0.24, 0.24, 0.2, x, 0.24, z, 0x3a4256, { roll: 1.57, sides: 9 }))),
    ],
  },
  astronaut: {
    gait: 'float',
    legs: [0.2, 0.42, WHITE, [[0, 0.15], [0, -0.15]]],
    body: () => [
      box(0.42, 0.6, 0.6, 0, 0.78, 0, WHITE), box(0.26, 0.56, 0.5, -0.32, 0.82, 0, 0xaab6c9), ball(0.33, 0.02, 1.32, 0, WHITE), ball(0.26, 0.15, 1.33, 0, 0x2b3f66, [0.85, 0.8, 1]), box(0.05, 0.16, 0.26, 0.22, 0.82, 0, 0xf2600c),
      cyl(0.09, 0.09, 0.55, 0.1, 0.8, 0.42, WHITE, { roll: -0.5 }), cyl(0.09, 0.09, 0.55, 0.1, 1.12, -0.44, WHITE, { roll: 2.5 }),
    ],
  },
  ufo: {
    gait: 'float',
    body: () => [
      ball(0.42, 0, 0.62, 0, 0xa8f5dd), cyl(0.5, 1.1, 0.22, 0, 0.5, 0, 0xd5dcea, { sides: 14 }), cyl(1.1, 0.55, 0.24, 0, 0.27, 0, 0x9a63e0, { sides: 14 }),
      ...Array.from({ length: 8 }, (_, i) => ball(0.08, Math.cos(i * 0.785) * 0.98, 0.4, Math.sin(i * 0.785) * 0.98, i % 2 ? 0xffc93c : 0xff5d8f)),
    ],
  },
};

function buildAnimal(name, size) {
  const { body, legs, wing, hinge } = ANIMALS[name];
  const object = new THREE.Group();
  object.scale.setScalar(size);
  object.add(paintedMesh(mergeColored(body()), { castShadow: true }));
  const swinging = [];
  if (legs) {
    const [thick, length, color, at] = legs;
    const geometry = mergeColored([box(thick, length, thick, 0, -length / 2, 0, color)]);
    for (const [x, z] of at) {
      const leg = paintedMesh(geometry, { castShadow: true });
      leg.position.set(x, length, z);
      object.add(leg);
      swinging.push(leg);
    }
  }
  const wings = [];
  if (wing) {
    const geometry = mergeColored(wing());
    for (const side of [1, -1]) {
      const mesh = paintedMesh(geometry, { castShadow: true });
      mesh.position.set(hinge[0], hinge[1], hinge[2] * side);
      const joint = new THREE.Group();
      mesh.rotation.y = side > 0 ? 0 : Math.PI; // Both wings are alike front and back
      joint.add(mesh);
      object.add(joint);
      wings.push({ mesh, side });
    }
  }
  return { object, swinging, wings };
}

const TURN = 1.1; // Seconds to turn round at the end of a walk

// Animals that live around the course and never on it. Walkers go to and fro between two points, `fly`
// ones circle: { name, size, from, to, speed, start } or { name, size, fly: { x, z, rx, rz, y }, speed, start }
export function createHerd(animals, height = groundHeight) {
  const object = new THREE.Group();
  const herd = animals.map((animal) => {
    const built = buildAnimal(animal.name, animal.size ?? 1);
    object.add(built.object);
    return { ...ANIMALS[animal.name], speed: 1, start: 0, ...animal, ...built };
  });

  function walk(a, t) {
    const [x1, z1] = a.from;
    const [x2, z2] = a.to;
    const far = Math.hypot(x2 - x1, z2 - z1);
    const walking = far / a.speed;
    const lap = (t + a.start) % (2 * (walking + TURN));
    const back = lap >= walking + TURN;
    const part = back ? lap - walking - TURN : lap;
    const along = Math.min(part / walking, 1);
    const turned = THREE.MathUtils.smoothstep(part - walking, 0, TURN);
    const k = back ? 1 - along : along;
    const x = x1 + (x2 - x1) * k;
    const z = z1 + (z2 - z1) * k;
    const going = part < walking ? 1 : 0;
    const beat = t * 5.5 * (a.pace ?? 1) + a.start;
    let y = height(x, z);
    let yaw = Math.atan2(-(z2 - z1), x2 - x1) + Math.PI * (turned + (back ? 1 : 0));
    let lean = 0;
    let pitch = 0;
    if (a.gait === 'side') yaw = Math.atan2(-(z2 - z1), x2 - x1) - Math.PI / 2;
    else if (a.gait === 'waddle') lean = Math.sin(beat * 1.2) * 0.13 * going;
    else if (a.gait === 'hop') y += Math.abs(Math.sin(beat)) * 0.28 * going;
    else if (a.gait === 'float') y += 0.35 + Math.sin(t * 1.7 + a.start) * 0.16;
    else if (a.gait === 'leap') {
      const jump = (t * 0.32 + a.start) % 1;
      y += Math.sin(jump * Math.PI * 2) * 1.5 - 0.35;
      pitch = Math.cos(jump * Math.PI * 2) * 0.8;
    }
    a.object.position.set(x, y, z);
    a.object.rotation.set(lean, yaw, pitch, 'YXZ');
    a.swinging.forEach((leg, i) => (leg.rotation.z = Math.sin(beat + (i % 3 ? Math.PI : 0)) * 0.45 * going));
  }

  function fly(a, t) {
    const { x, z, rx, rz, y } = a.fly;
    const angle = a.start + (t * a.speed) / Math.max(rx, rz);
    a.object.position.set(x + Math.cos(angle) * rx, y + Math.sin(t * 1.1 + a.start) * 0.4, z + Math.sin(angle) * rz);
    a.object.rotation.set(0.12, Math.atan2(-Math.cos(angle) * rz, -Math.sin(angle) * rx), 0, 'YXZ');
  }

  let elapsed = 0;
  const update = (dt) => {
    elapsed += dt;
    for (const a of herd) {
      if (a.fly) fly(a, elapsed);
      else walk(a, elapsed);
      const flap = Math.sin(elapsed * (a.fly ? 7 : 5) + a.start) * (a.flap ?? 0.6);
      for (const { mesh, side } of a.wings) mesh.rotation.x = -flap * side;
    }
  };
  update(0);
  return { object, update };
}
