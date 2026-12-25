import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { arc, circle, depthsOn, distanceToEdge, isInside, onStem } from './outline.js';
import { add, barrel, block, paint, pattern, pebble, point, smooth, spike } from './props.js';

// Outer space: planets, rockets and friendly aliens. It's dark out there, so many things glow by themselves

const RAD = Math.PI / 180;
const UP = [0, 1, 0];

const glow = (color, power = 0.55) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, flatShading: true, roughness: 0.5 });
const steel = paint(0xb9c4d4, 0.35);
const darkSteel = paint(0x55617a, 0.45);
const white = paint(0xf4f6fb, 0.5);
const ink = paint(0x141a33, 0.8);

const mirrored = (half) => [...half, ...half.map(([x, z]) => [-x, z]).reverse()].map(point);

// Traces the edges of any shape. depth says how far inside it a point lies, below 0 is outside
function outlineOf(depth, cell = 0.2) {
  const cuts = new Map();
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const [cols, rows] = [49, 75];
  const field = depthsOn(cols, rows, cell, (n) => ({ x: ((n % cols) - 24) * cell, z: (Math.floor(n / cols) - 38) * cell }), depth);
  for (let i = -24; i < 24; i++) {
    for (let j = -38; j < 36; j++) {
      const depths = corners.map(([a, b]) => field[(j + b + 38) * cols + i + a + 24]);
      if (depths.every((d) => d > 0) || depths.every((d) => d <= 0)) continue;
      const around = corners.map(([a, b]) => ({ x: (i + a) * cell, z: (j + b) * cell }));
      const found = around.flatMap((p, k) => {
        const n = (k + 1) % 4;
        if (depths[k] > 0 === depths[n] > 0) return [];
        const [q, t] = [around[n], depths[k] / (depths[k] - depths[n])];
        const key = `${Math.round((p.x + q.x) / cell)},${Math.round((p.z + q.z) / cell)}`;
        return [{ key, leaves: depths[k] > 0, x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }];
      });
      found.forEach((cut, k) => cut.leaves && cuts.set(cut.key, { ...cut, next: found[(k + 1) % found.length].key }));
    }
  }
  const loops = [];
  while (cuts.size) {
    const loop = [];
    let [key] = cuts.keys();
    while (cuts.has(key)) {
      const cut = cuts.get(key);
      cuts.delete(key);
      loop.push({ x: cut.x, z: cut.z });
      key = cut.next;
    }
    loops.push(straighten(loop));
  }
  const width = (loop) => Math.max(...loop.map((p) => p.x)) - Math.min(...loop.map((p) => p.x));
  const [loop, ...islands] = loops.sort((a, b) => width(b) - width(a));
  return { loop, islands };
}

// Leaves out the points of a loop that lie on the line between their neighbours, give or take a hair
function straighten(loop) {
  const kept = [loop[0]];
  let from = 0;
  for (let i = 2; i <= loop.length; i++) {
    const end = loop[i % loop.length];
    const bends = loop.slice(from + 1, i).some((p) => distanceToEdge(loop[from], end, p.x, p.z) > 0.02);
    if (bends) kept.push(loop[(from = i - 1)]);
  }
  return kept;
}

const lane = (a, b, r) => (x, z) => r - distanceToEdge(a, b, x, z);
const disc = (c, r) => (x, z) => r - Math.hypot(x - c.x, z - c.z);
const anyOf = (...shapes) => (x, z) => shapes.reduce((deepest, s) => Math.max(deepest, s(x, z)), -Infinity);

const starLoop = (cx, cz, r, turn = 0, tips = 5, inner = 0.45) =>
  Array.from({ length: tips * 2 }, (_, i) => {
    const a = (turn - 90 + (i * 180) / tips) * RAD;
    const d = i % 2 ? r * inner : r;
    return { x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d };
  });

const lay = (group, loop, material, lift = 0.014, more = {}) => {
  const flat = sheet({ loop, lift, cell: 1.5, ...more }, material);
  group.add(flat);
  return flat;
};

// Whatever lies higher than the cup needs a hole cut out for it
const around = (cup) => ({ islands: [circle(cup.x, cup.z, 0.27, 20)] });

// A bright ring, so the cup shows up on dark ground
const landingPad = (group, cup, color, y = 0) => lay(group, circle(cup.x, cup.z, 0.5, 24), glow(color, 0.5), y + 0.026, around(cup));

// A flat line on the ground, from one point to the next
function strokes(group, lines, width, material, lift = 0.02) {
  const faces = new Faces();
  lines.forEach((line) =>
    line.slice(1).forEach((b, i) => {
      const a = line[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [nx, nz] = [((b.z - a.z) / len) * (width / 2), (-(b.x - a.x) / len) * (width / 2)];
      faces.quad([a.x + nx, lift, a.z + nz], [b.x + nx, lift, b.z + nz], [b.x - nx, lift, b.z - nz], [a.x - nx, lift, a.z - nz], UP);
    })
  );
  const mesh = faces.mesh(material);
  group.add(mesh);
  return mesh;
}

// Always the same number from 0 to 1 for the same n
const chance = (n) => Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1;

// Small glowing stars strewn over a shape, where `on` allows
function stardust(group, loop, count, lift = 0.018, on = () => true, material = glow(0xdfe6ff, 0.7)) {
  const faces = new Faces();
  for (let i = 0; i < count; i++) {
    const [x, z] = [chance(i) * 9 - 4.5, chance(i + 500) * 14 - 7];
    if (isInside(loop, x, z) && on(x, z)) faces.box(x, lift, z, 0.05 + 0.05 * chance(i + 90), 0.008, 0.06, i);
  }
  const mesh = faces.mesh(material);
  group.add(mesh);
  return mesh;
}

// Joins the loose parts of a figure that share a material. Groups in it keep moving by themselves
function joined(figure) {
  const parts = figure.children.filter((c) => c.isMesh);
  for (const material of new Set(parts.map((p) => p.material))) {
    const faces = new Faces();
    parts.filter((p) => p.material === material).forEach((part) => {
      part.updateMatrix();
      const { geometry } = part;
      faces.positions.push(...(geometry.index ? geometry.toNonIndexed() : geometry).applyMatrix4(part.matrix).attributes.position.array);
      figure.remove(part);
    });
    figure.add(faces.mesh(material, { castShadow: true }));
  }
  return figure;
}

const yellowGlow = glow(0xffe14d);

// A friendly alien with one or two eyes that waves
function alien(color, eyes = 2) {
  const body = new THREE.Group();
  const skin = glow(color, 0.3);
  add(body, pebble(0.26, 1), skin, 0, 0.26, 0).scale.set(0.9, 1.1, 0.8);
  add(body, pebble(0.32, 1), skin, 0, 0.72, 0).scale.set(1.15, 0.9, 0.9);
  const spots = eyes === 1 ? [0] : [-0.15, 0.15];
  spots.forEach((x) => {
    add(body, pebble(eyes === 1 ? 0.16 : 0.1, 1), white, x, 0.77, 0.23);
    add(body, pebble(eyes === 1 ? 0.08 : 0.055, 0), ink, x, 0.77, eyes === 1 ? 0.37 : 0.31);
  });
  [-0.14, 0.14].forEach((x) => {
    add(body, barrel(0.015, 0.02, 0.26, 5), skin, x, 1.08, 0).rotation.z = -x;
    add(body, pebble(0.06, 0), yellowGlow, x * 1.15, 1.22, 0);
  });
  const arms = [-1, 1].map((s) => {
    const arm = new THREE.Group();
    arm.position.set(s * 0.22, 0.36, 0);
    add(arm, block(0.28, 0.07, 0.07), skin, s * 0.14, 0, 0);
    body.add(arm);
    return arm;
  });
  joined(body);
  arms[0].rotation.z = 0.7;
  body.wave = (t) => {
    arms[1].rotation.z = 0.7 + Math.sin(t * 6) * 0.4;
    body.rotation.z = Math.sin(t * 1.7) * 0.06;
  };
  return body;
}

function standAlien(group, x, z, color, { eyes = 2, size = 1, y = -0.35 } = {}) {
  const one = alien(color, eyes);
  one.position.set(x, y, z);
  one.rotation.y = -x * 0.09;
  one.scale.setScalar(size);
  group.add(one);
  return one;
}

function planet(group, x, y, z, r, color, ring) {
  const ball = add(group, pebble(r, 2), glow(color, 0.3), x, y, z);
  if (ring) {
    const band = add(group, new THREE.TorusGeometry(r * 1.6, r * 0.16, 4, 26), glow(ring, 0.35), x, y, z);
    band.scale.z = 0.3;
    band.rotation.x = Math.PI / 2 - 0.35;
  }
  return ball;
}

// ============================================================================
// ROCKET LAUNCH: the exhaust blows the ball off the pad, up past the porthole to the nose
// ============================================================================
function createRocketLaunch() {
  const loop = mirrored([[1.2, 6.8], [1.2, 3.4], [3.05, 4.0], [3.05, 2.7], [1.9, 0.7], [1.9, -3.2], [1.6, -4.5], [1.1, -5.8], [0.5, -6.9]]);
  const porthole = { x: 0, z: -1.5, r: 0.62, restitution: 0.7, material: 'wood', built: true };
  const blast = { from: 5.0, to: 2.9 };
  return makeHole({
    id: 701,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0, z: -5.2 },
    camera: { yaw: 0.05, pitch: 0.56, dist: 9.3 },
    areas: [{ loop, cell: 0.7 }],
    circles: [porthole],
    patches: [{ type: 'fairway', covers: (x, z) => z < blast.from && z > blast.to && Math.abs(x) < 1.2, push: () => ({ x: 0, z: -2.2 }) }],
    decorate(group) {
      const red = paint(0xe8384f, 0.5);
      lay(group, mirrored([[1.2, 2.9], [1.9, 0.7], [1.9, -3.2], [1.75, -3.8]]), paint(0xe9eef8, 0.6));
      lay(group, mirrored([[1.75, -3.8], [1.6, -4.5], [1.1, -5.8], [0.5, -6.9]]), red);
      [-1, 1].forEach((s) => lay(group, [[1.2, 3.4], [3.05, 4.0], [3.05, 2.7], [1.9, 0.7], [1.2, 2.9]].map(([x, z]) => point([s * x, z])), red));
      strokes(group, [0.6, -3.1].map((z) => [{ x: -1.9, z }, { x: 1.9, z }]), 0.14, paint(0x3a6fe0, 0.5));
      // Flames licking up from the pad
      const tongues = [-0.8, -0.4, 0, 0.4, 0.8].flatMap((x, i) =>
        [[0xff7a1a, 0.34, 2.0], [0xffd23f, 0.19, 1.35]].map(([color, wide, long], n) => {
          const flame = lay(group, [[-wide, 0], [-wide * 0.8, -long * 0.45], [0, -long], [wide * 0.8, -long * 0.45], [wide, 0]].map(point), glow(color, 0.7), 0.016 + n * 0.008 + i * 0.001);
          flame.position.set(x, 0, blast.from);
          return { flame, i };
        })
      );
      add(group, barrel(0.62, 0.64, 0.26, 20), steel, porthole.x, 0.13, porthole.z);
      add(group, new THREE.SphereGeometry(0.46, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), glow(0x58c8ff, 0.4), porthole.x, 0.22, porthole.z).scale.y = 0.5;
      const bolts = new Faces();
      for (let i = 0; i < 8; i++) bolts.box(Math.cos(i * 0.785) * 0.54, 0.25, porthole.z + Math.sin(i * 0.785) * 0.54, 0.08, 0.04, 0.08);
      group.add(bolts.mesh(darkSteel));
      // The launch tower, and the crew that stayed behind
      const tower = new Faces();
      [-0.3, 0.3].forEach((x) => [-0.3, 0.3].forEach((z) => tower.box(-3.6 + x, -0.35, -2 + z, 0.09, 3.2, 0.09)));
      for (let i = 0; i < 5; i++) tower.box(-3.6, 0.2 + i * 0.65, -2, 0.72, 0.07, 0.72);
      group.add(tower.mesh(MATS.trimOrange, { castShadow: true }));
      const lamp = add(group, pebble(0.14, 1), glow(0xff3b4f, 1), -3.6, 3.0, -2);
      planet(group, 3.6, 0.9, -7.4, 0.85, 0xb06cf0, 0xffd98a);
      const crew = [standAlien(group, 3.2, -1.2, 0x6be36b, { size: 1.1 }), standAlien(group, 3.7, -2.4, 0xff8fd0, { eyes: 1, size: 0.9 })];
      return (dt, elapsed) => {
        tongues.forEach(({ flame, i }) => (flame.scale.z = 0.85 + 0.2 * Math.sin(elapsed * 9 + i * 1.9)));
        lamp.scale.setScalar(Math.sin(elapsed * 4) > 0 ? 1 : 0.5);
        crew.forEach((a, i) => a.wave(elapsed + i * 0.4));
      };
    },
  });
}

// ============================================================================
// CRESCENT MOON: the lane bends round to the tip, and its outer edge is banked to help the ball along
// ============================================================================
function createCrescentMoon() {
  const outer = { x: -0.95, z: -0.9, r: 5.3 };
  const inner = { x: -2.75, z: -0.9, r: 4.35 };
  const moon = (x, z) => Math.min(disc(outer, outer.r)(x, z), -disc(inner, inner.r)(x, z), (x + 2.35) * 0.8);
  const area = outlineOf(anyOf(moon, lane({ x: 0, z: 3.6 }, { x: 0, z: 5.9 }, 0.95)));
  const cup = { x: -1.25, z: -5.6 };
  // They keep a ball that hugs the outer edge from running all the way to the cup
  const bumps = [[0.8, -5.3], [3.5, -3.0]].map(([x, z]) => ({ x, z, r: 0.36, restitution: 0.8, material: 'wood', built: true }));
  const bank = (x, z) => 0.28 * smooth((Math.hypot(x - outer.x, z - outer.z) - 4.0) / 1.3) * smooth((2.9 - Math.abs(z + 0.7)) / 1.2);
  return makeHole({
    id: 702,
    tee: { x: 0, z: 5.9 },
    cup,
    camera: { yaw: 0.03, pitch: 0.58, dist: 9.6 },
    areas: [{ ...area, cell: 0.32 }],
    heightAt: bank,
    circles: bumps,
    patches: [{ type: 'fairway', friction: 1.1, covers: (_x, z) => z < 3.6 }], // Moon dust
    decorate(group) {
      const face = outlineOf((x, z) => moon(x, z) - 0.02);
      lay(group, face.loop, paint(0xffe58f, 0.7), 0.022, { heightAt: bank, cell: 0.32, ...around(cup) });
      // A sleeping face
      const dark = paint(0x9a6b1f);
      strokes(group, [arc(2.2, -2.1, 0.42, 20, 160), arc(2.15, 0.6, 0.55, -35, 95)], 0.09, dark, 0.03);
      strokes(group, [40, 90, 140].map((a) => [arc(2.2, -2.1, 0.42, a, a, 1)[0], arc(2.2, -2.1, 0.6, a, a, 1)[0]]), 0.07, dark, 0.03);
      lay(group, circle(2.95, -0.7, 0.32, 14), paint(0xffb38a), 0.026, { heightAt: bank, cell: 0.2 });
      const night = [[-3.0, 1.2, 0.5, 0xffe14d], [-2.2, -1.8, 0.75, 0x9fe8ff], [-3.6, -3.4, 0.4, 0xffb0e0], [-0.9, 0.2, 0.35, 0xffffff]].map(([x, z, r, color], i) => {
        const star = add(group, new THREE.ExtrudeGeometry(new THREE.Shape(starLoop(0, 0, r).map((p) => new THREE.Vector2(p.x, -p.z))), { depth: 0.12, bevelEnabled: false }), glow(color, 0.8), x, 0.5, z);
        return { star, i };
      });
      bumps.forEach(({ x, z }) => {
        const y = bank(x, z);
        add(group, barrel(0.34, 0.38, 0.4, 16), paint(0xf0b93a), x, y + 0.1, z);
        lay(group, starLoop(x, z, 0.3), glow(0xffffff, 0.6), y + 0.31);
      });
      // A nightcap on the tip of the moon
      const cap = new THREE.Group();
      cap.position.set(-2.75, 0.15, -5.85);
      cap.rotation.z = 0.9;
      add(cap, spike(0.6, 1.5, 9), paint(0x4a7df0), 0, 0.7, 0);
      add(cap, barrel(0.64, 0.64, 0.2, 10), white, 0, 0, 0);
      add(cap, pebble(0.18, 1), white, 0, 1.5, 0);
      group.add(cap);
      return (dt, elapsed) =>
        night.forEach(({ star, i }) => {
          star.position.y = 0.45 + Math.sin(elapsed * 1.3 + i * 2) * 0.14;
          star.rotation.y = Math.sin(elapsed * 0.8 + i) * 0.5;
        });
    },
  });
}

// ============================================================================
// SATELLITE: the bent plate at the back sends the ball into one wing or the other. The cup is on the right
// ============================================================================
function createSatellite() {
  const [neckTop, neckEnd] = [-1.75, -0.35];
  const loop = mirrored([
    [0.95, 6.8], [0.95, 2.6], [1.5, 2.1], [1.5, neckEnd], [2.25, neckEnd], [2.25, 2.4], [4.35, 2.4], [4.35, -5.6], [2.25, -5.6], [2.25, neckTop], [1.5, neckTop], [0.001, -0.3],
  ]).filter((p, i, all) => i === 0 || Math.hypot(p.x - all[i - 1].x, p.z - all[i - 1].z) > 0.01);
  return makeHole({
    id: 703,
    tee: { x: 0, z: 5.7 },
    cup: { x: 3.3, z: -4.5 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.8 },
    areas: [{ loop, cell: 0.8 }],
    decorate(group) {
      const [cell, line] = [paint(0x2455c8, 0.3), paint(0xc9dcff, 0.4)];
      lay(group, mirrored([[1.5, 2.1], [1.5, neckEnd], [2.25, neckEnd], [2.25, neckTop], [1.5, neckTop], [0.001, -0.3]]), paint(0xe2b64a, 0.4));
      const grid = [];
      [-1, 1].forEach((s) => {
        lay(group, [[2.25, 2.4], [4.35, 2.4], [4.35, -5.6], [2.25, -5.6]].map(([x, z]) => point([s * x, z])), cell);
        grid.push([{ x: s * 3.3, z: 2.4 }, { x: s * 3.3, z: -5.6 }]);
        for (let z = 1.4; z > -5.5; z -= 1) grid.push([{ x: s * 2.25, z }, { x: s * 4.35, z }]);
      });
      strokes(group, grid, 0.05, line, 0.022);
      strokes(group, [[{ x: -0.55, z: 1.6 }, { x: 0, z: 1.1 }, { x: 0.55, z: 1.6 }]], 0.1, white, 0.022);
      // The dish and its antenna behind the body
      const dish = new THREE.Group();
      dish.position.set(0, 0.15, -3.0);
      dish.rotation.x = -0.75;
      const bowl = add(dish, new THREE.SphereGeometry(1.7, 18, 5, 0, Math.PI * 2, 0, 0.95), new THREE.MeshStandardMaterial({ color: 0xf4f6fb, side: THREE.DoubleSide, flatShading: true, roughness: 0.4 }), 0, 1.75, 0);
      bowl.rotation.x = Math.PI;
      add(dish, barrel(0.05, 0.05, 1.3, 6), steel, 0, 0.7, 0);
      const tip = add(dish, pebble(0.16, 1), glow(0xff5a6e, 0.9), 0, 1.4, 0);
      group.add(dish);
      add(group, barrel(0.3, 0.5, 0.7, 8), darkSteel, 0, -0.05, -2.5);
      const waves = [0, 1, 2].map(() => {
        const ring = add(group, new THREE.TorusGeometry(0.5, 0.035, 5, 20), glow(0x7ff0ff, 0.9), 0, 0, 0);
        ring.castShadow = false;
        return ring;
      });
      return (dt, elapsed) => {
        tip.scale.setScalar(Math.sin(elapsed * 5) > 0 ? 1 : 0.6);
        waves.forEach((ring, i) => {
          const t = (elapsed * 0.35 + i / 3) % 1;
          ring.position.set(0, 1.4 + t * 1.2, -4.2 - t * 2.4);
          ring.rotation.x = 0.9;
          ring.scale.setScalar((0.5 + t * 1.6) * Math.min(1, (1 - t) * 5));
        });
      };
    },
  });
}

// ============================================================================
// SATURN: roll over the round planet, or take the slippery ice ring around it
// ============================================================================
function createSaturn() {
  const mid = { x: 0, z: -1.0 };
  const [body, gap, rim] = [1.75, 2.35, 4.25];
  const TOP = 0.85;
  const far = (x, z) => Math.hypot(x - mid.x, z - mid.z);
  // Space shows between the planet and its ring, except in front and behind
  const crescent = (s) => [...arc(mid.x, mid.z, gap + 0.15, -52, 52, 12), ...arc(mid.x, mid.z, body + 0.1, 45, -45, 10)].map((p) => ({ x: p.x * s, z: p.z }));
  const heightAt = (x, z) => TOP * smooth((body - far(x, z)) / (body - 0.15));
  return makeHole({
    id: 704,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.9, z: -4.35 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.6 },
    areas: [{ loop: onStem(mid.x, mid.z, () => rim, 1.0, 6.8, 48), islands: [crescent(1), crescent(-1)], cell: 0.3 }],
    heightAt,
    patches: [{ type: 'ice', friction: 0.25, covers: (x, z) => far(x, z) > gap && z < 2.4 && Math.hypot(x - 0.9, z + 4.35) > 1 }],
    decorate(group) {
      const islands = [crescent(1), crescent(-1)];
      [[rim, 3.75, 0xf3dcae], [3.75, 3.2, 0xc9a56c], [3.2, 2.85, 0xf7e7c6], [2.85, gap + 0.15, 0xb8905a]].forEach(([from, to, color]) =>
        group.add(sheet({ loop: circle(mid.x, mid.z, from, 44), islands: [circle(mid.x, mid.z, to, 44)], lift: 0.014, cell: 1.2 }, paint(color, 0.35)))
      );
      group.add(sheet({ loop: circle(mid.x, mid.z, gap + 0.15, 36), islands: [circle(mid.x, mid.z, body, 36)], lift: 0.012, cell: 1.2 }, paint(0x8a6a4a, 0.7)));
      const stripes = [0xe8954a, 0xf4c27a, 0xd9793a, 0xf7d59a];
      stripes.forEach((color, n) =>
        group.add(pattern({ loop: circle(mid.x, mid.z, body + 0.02, 36), heightAt, cell: 0.22, lift: 0.03, on: (x, z) => Math.floor((z + 20) / 0.44) % 4 === n }, paint(color, 0.7)))
      );
      islands.forEach((loop) => lay(group, loop, paint(0x0c1030, 1), -0.2));
      const twinkles = [[3, 0.4], [-2.1, -1.8], [2.15, -1.2], [-2.05, 0.1]].map(([x, z]) => add(group, pebble(0.06, 0), glow(0xffffff, 1), Math.sign(x) * 2.12, -0.1, z));
      const moons = [planet(group, -3.9, 0.8, -6.6, 0.42, 0x8fd8ff), planet(group, 3.9, 1.1, -7.0, 0.6, 0xff9ec4)];
      const guide = standAlien(group, 2.4, 5.2, 0x7ce0ff, { eyes: 1, size: 0.9 });
      return (dt, elapsed) => {
        guide.wave(elapsed);
        twinkles.forEach((t, i) => t.scale.setScalar(0.7 + 0.5 * Math.sin(elapsed * 3 + i * 2)));
        moons.forEach((m, i) => {
          m.position.x = (i ? 1 : -1) * 3.9 + Math.cos(elapsed * 0.4 + i) * 0.4;
          m.position.y = 0.9 + Math.sin(elapsed * 0.7 + i) * 0.15;
        });
      };
    },
  });
}

// ============================================================================
// ROVER ROAD: smooth ground where the rover drives, or the washboard next to it where nothing moves
// ============================================================================
function createRoverRoad() {
  const loop = [
    [-1.2, 6.8], [1.2, 6.8], [1.2, 4.8], [2.4, 3.6], [2.4, -2.8], [3.4, -4.2], [3.4, -6.2], [2.8, -6.8], [-0.4, -6.8], [-1.2, -6.0], [-1.2, -4.8], [-2.4, -3.8], [-2.4, 3.6], [-1.2, 4.8],
  ].map(point);
  const rover = { x: -1.05, z: 0, halfW: 0.42, halfD: 0.6, vx: 0, vz: 0, restitution: 0.5, material: 'stone' };
  rover.move = (t) => {
    rover.z = -0.1 + Math.sin(t * 0.75) * 2.1;
    rover.vz = Math.cos(t * 0.75) * 2.1 * 0.75;
  };
  const boulder = { x: 1.5, z: -2.5, r: 0.42, restitution: 0.6, material: 'stone', built: true };
  const RIPPLE = 0.62;
  const heightAt = (x, z) =>
    0.055 * smooth((x - 0.1) / 0.35) * smooth((3.4 - z) / 0.4) * smooth((z + 3.0) / 0.4) * (1 - Math.cos((z * 2 * Math.PI) / RIPPLE));
  return makeHole({
    id: 705,
    tee: { x: 0, z: 5.7 },
    cup: { x: 2.0, z: -5.4 },
    camera: { yaw: 0.05, pitch: 0.55, dist: 9.4 },
    areas: [{ loop, cell: 0.31 }],
    heightAt,
    patches: [{ type: 'fairway', friction: 0.8, covers: (x, z) => x > 0.2 && z < 3.4 && z > -3.0 }],
    circles: [boulder],
    movingBoxes: [rover],
    decorate(group) {
      lay(group, loop.filter((p) => p.z < 5), paint(0xc9623c, 0.95), 0.012, { heightAt, cell: 0.31 });
      const crests = Array.from({ length: 10 }, (_, i) => RIPPLE * (4.5 - i)).filter((z) => z < 3.1);
      strokes(group, crests.map((z) => [{ x: 0.45, z }, { x: 2.38, z }]), 0.16, paint(0xf0a06a, 0.95), 0.13);
      // Tyre tracks
      const treads = new Faces();
      [-1.4, -0.7].forEach((x) => {
        for (let z = 2.7; z > -2.9; z -= 0.2) treads.box(x, 0.012, z, 0.22, 0.01, 0.08);
      });
      group.add(treads.mesh(paint(0x8f3f28, 1)));
      const buggy = new THREE.Group();
      const wheels = [-0.36, 0.36].flatMap((x) => [-0.42, 0, 0.42].map((z) => {
        const wheel = add(buggy, barrel(0.17, 0.17, 0.14, 8), ink, x, 0.17, z);
        wheel.rotation.z = Math.PI / 2;
        return wheel;
      }));
      add(buggy, block(0.62, 0.2, 1.05), white, 0, 0.38, 0);
      add(buggy, block(0.8, 0.04, 0.6), paint(0x2455c8, 0.3), 0, 0.52, -0.2);
      add(buggy, block(0.06, 0.42, 0.06), steel, 0, 0.66, 0.32);
      const head = add(buggy, block(0.36, 0.2, 0.2), white, 0, 0.92, 0.32);
      [-0.09, 0.09].forEach((x) => add(head, pebble(0.07, 1), glow(0x5fe0ff, 0.9), x, 0, 0.1));
      wheels.forEach((w) => buggy.remove(w));
      head.removeFromParent();
      joined(buggy).add(head, ...wheels);
      group.add(buggy);
      add(group, pebble(0.47, 1), paint(0x7d3322, 0.95), boulder.x, 0.1, boulder.z).scale.y = 0.75;
      // Red rocks along the road, and the one who built the rover
      [[-3.3, 1.8, 0.5], [-3.0, -2.2, 0.35], [3.2, 1.0, 0.4], [3.1, -1.4, 0.55], [-2.2, -6.2, 0.6]].forEach(([x, z, r], i) => (add(group, pebble(r, 0), paint(0xa84a2e, 0.95), x, -0.1, z).rotation.y = i));
      const owner = standAlien(group, -2.7, -5.2, 0x6be36b, { size: 1.1 });
      planet(group, 0.2, 1.2, -8.8, 0.9, 0x5aa8ff, 0xd6ecff);
      return (dt, elapsed) => {
        rover.move(elapsed);
        buggy.position.set(rover.x, 0, rover.z);
        wheels.forEach((w) => (w.rotation.x = rover.z / 0.17));
        head.rotation.y = Math.sin(elapsed * 1.3) * 0.6;
        owner.wave(elapsed);
      };
    },
  });
}

// ============================================================================
// ASTEROID BELT: rows of tumbling rocks drift across. They float over the rails, so nothing gets stuck there
// ============================================================================
function createAsteroidBelt() {
  const half = 3.1;
  const cup = { x: 0.8, z: -5.6 };
  const loop = mirrored([[1.1, 6.8], [1.1, 4.5], [half, 3.3], [half, -2.7], [1.8, -4.2], [1.8, -6.3], [1.2, -6.9]]);
  const TRACK = 10;
  const rows = [{ z: 2.1, speed: 0.75, sizes: [0.42, 0.34, 0.46] }, { z: 0.2, speed: -1.0, sizes: [0.36, 0.46, 0.4] }, { z: -1.7, speed: 0.9, sizes: [0.46, 0.38, 0.34] }];
  const rocks = rows.flatMap(({ z, speed, sizes }, n) =>
    sizes.map((size, i) => {
      const rock = { x: 0, z, vx: speed, vz: 0, r: size, size, restitution: 0.7, material: 'stone', built: true };
      rock.move = (t) => {
        const along = (((i * TRACK) / 3 + n * 1.4 + t * speed) % TRACK + TRACK) % TRACK;
        rock.x = along - TRACK / 2;
        rock.lift = 1.1 * smooth((Math.abs(rock.x) - half + 1.3) / 1.0);
        // As it rises, less and less of it is as low as the ball, and then nothing
        rock.r = rock.lift < size * 0.9 ? Math.sqrt(size * size - rock.lift * rock.lift) : -1;
      };
      rock.move(0);
      return rock;
    })
  );
  return makeHole({
    id: 706,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.5 },
    areas: [{ loop, cell: 0.8 }],
    circles: rocks,
    decorate(group) {
      lay(group, loop.filter((p) => p.z < 5), paint(0x27315e, 0.9));
      landingPad(group, cup, 0xffb23f);
      strokes(group, rows.map(({ z }) => [{ x: -half, z }, { x: half, z }]), 0.95, paint(0x46528c, 0.9), 0.02);
      stardust(group, loop, 420, 0.022, (_x, z) => rows.some((row) => Math.abs(z - row.z) < 0.42), glow(0xffd9a0, 0.5));
      const skins = [paint(0xc79a72, 0.95), paint(0xa9a3b8, 0.95), paint(0xd98a5e, 0.95)];
      const lumps = rocks.map((rock, i) => {
        const lump = add(group, pebble(rock.size * 1.08, 1), skins[i % 3], 0, 0, rock.z);
        const spots = lump.geometry.attributes.position;
        for (let k = 0; k < spots.count; k++) {
          const [x, y, z] = [spots.getX(k), spots.getY(k), spots.getZ(k)];
          const dent = 1 - 0.13 * (1 + Math.sin(x * 11 + i) * Math.cos(z * 9 + y * 7));
          spots.setXYZ(k, x * dent, y * dent, z * dent);
        }
        lump.geometry.computeVertexNormals();
        return lump;
      });
      planet(group, -3.0, 0.9, -7.2, 0.9, 0x4fd6c0, 0xffe0a0);
      const pilot = standAlien(group, 3.0, -5.0, 0xffb23f, { size: 1.1 });
      return (dt, elapsed) => {
        pilot.wave(elapsed);
        rocks.forEach((rock, i) => {
          rock.move(elapsed);
          lumps[i].position.set(rock.x, rock.size * 0.75 + rock.lift, rock.z);
          lumps[i].rotation.set(elapsed * 0.5 + i, elapsed * 0.3, -rock.x / rock.size);
          lumps[i].scale.setScalar(Math.max(0.01, smooth((TRACK / 2 - Math.abs(rock.x)) / 0.7)));
        });
      };
    },
  });
}

// ============================================================================
// LITTLE DIPPER: from star to star. Each one is a shallow bowl that likes to keep the ball
// ============================================================================
function createLittleDipper() {
  const stars = [[0, 5.6], [-1.9, 3.5], [-2.7, 0.7], [-1.5, -1.8], [2.3, -0.9], [2.9, -5.0], [-1.4, -5.6]].map(point);
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]].map(([a, b]) => [stars[a], stars[b]]);
  const area = outlineOf(anyOf(...stars.map((s, i) => disc(s, i ? 1.12 : 1.25)), ...links.map(([a, b]) => lane(a, b, 0.8))));
  const cup = stars[5];
  const heightAt = (x, z) => stars.slice(1).reduce((sum, s) => sum - 0.12 * (1 - smooth((Math.hypot(x - s.x, z - s.z) - (s === cup ? 0.45 : 0)) / (s === cup ? 0.65 : 1.05))), 0);
  return makeHole({
    id: 707,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.8 },
    areas: [{ ...area, cell: 0.32 }],
    heightAt,
    decorate(group) {
      group.add(sheet({ ...area, heightAt, cell: 0.32, lift: 0.014 }, paint(0x1f2a63, 0.9)));
      const dots = new Faces();
      links.forEach(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        for (let d = 1.05; d < len - 0.9; d += 0.3) dots.box(a.x + ((b.x - a.x) * d) / len, 0.016, a.z + ((b.z - a.z) * d) / len, 0.17, 0.01, 0.07, -Math.atan2(b.z - a.z, b.x - a.x));
      });
      group.add(dots.mesh(glow(0x8fb4ff, 0.6)));
      const gold = [glow(0xffd84a, 0.5), glow(0xfff3b8, 0.5)];
      stars.slice(1).forEach((s, i) => lay(group, starLoop(s.x, s.z, 0.92, i * 11), gold[i % 2], 0.022, { heightAt, cell: 0.32, ...(s === cup ? around(cup) : {}) }));
      const sky = [[-4.5, -7], [4.5, -7], [4.5, 7], [-4.5, 7]].map(point);
      stardust(group, sky, 120, -0.33, (x, z) => links.every(([a, b]) => distanceToEdge(a, b, x, z) > 1.4), glow(0xffffff, 0.9));
      // The bear that this constellation is named after
      const bear = new THREE.Group();
      const fur = glow(0x8fb4ff, 0.3);
      bear.position.set(0.75, -0.3, -3.2);
      bear.scale.setScalar(0.85);
      add(bear, pebble(0.36, 1), fur, 0, 0.3, 0);
      const head = add(bear, pebble(0.3, 1), fur, 0, 0.78, 0.05);
      [-0.2, 0.2].forEach((x) => add(head, pebble(0.1, 0), fur, x, 0.24, 0));
      add(head, pebble(0.12, 1), white, 0, -0.05, 0.25);
      [-0.1, 0.1].forEach((x) => add(head, pebble(0.04, 0), ink, x, 0.08, 0.27));
      add(head, pebble(0.045, 0), ink, 0, 0, 0.36);
      group.add(bear);
      const comet = planet(group, 3.4, 0.5, 3.2, 0.5, 0xff8a6b, 0xffe0c0);
      return (dt, elapsed) => {
        head.rotation.z = Math.sin(elapsed * 1.4) * 0.14;
        comet.rotation.y = elapsed * 0.4;
        gold.forEach((m, i) => (m.emissiveIntensity = 0.5 + 0.2 * Math.sin(elapsed * 2 + i * 3)));
      };
    },
  });
}

// ============================================================================
// WORMHOLE: two portals circle each other. The blue one leads close to the cup, the red one back to the tee
// ============================================================================
function createWormhole() {
  const middle = { x: -0.7, z: 1.5 };
  const cup = { x: 1.3, z: -5.4 };
  const loop = [[-1.2, 6.8], [1.2, 6.8], [1.2, 4.5], [3.1, 3.6], [3.1, -6.2], [2.4, -6.9], [-2.4, -6.9], [-3.1, -6.2], [-3.1, 3.6], [-1.2, 4.5]].map(point);
  const bars = [{ x1: -3.1, z1: -0.5, x2: 1.4, z2: -0.5 }, { x1: 3.1, z1: -2.9, x2: -1.4, z2: -2.9 }];
  const portals = [
    { color: 0x35b8ff, exit: { x: -1.9, z: -5.4, dir: { x: 1, z: -0.04 }, speed: 1.7 } },
    { color: 0xff5470, exit: { x: 0, z: 4.6, dir: { x: 0, z: 1 }, speed: 0.6 } },
  ].map((p) => ({ x: 0, z: 0, r: 0.42, roams: 1.9, ...p })); // roams: how far from here they swing
  const swing = (t) =>
    portals.forEach((p, i) => {
      const a = t * 0.45 + i * Math.PI;
      p.x = middle.x + Math.cos(a) * 1.0;
      p.z = middle.z + Math.sin(a) * 1.0;
    });
  swing(0);
  return makeHole({
    id: 708,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.5 },
    areas: [{ loop, cell: 0.8 }],
    curbs: bars.map((b) => ({ ...b, restitution: 0.7 })),
    tunnels: portals,
    decorate(group) {
      lay(group, loop.filter((p) => p.z < 5), paint(0x2a2160, 0.9));
      stardust(group, loop, 90, 0.018, (_x, z) => z < 4.4);
      landingPad(group, cup, 0x35b8ff);
      const warp = paint(0x5a49b8, 0.8);
      strokes(group, [1.0, 1.75].map((r) => circle(middle.x, middle.z, r, 32).concat(circle(middle.x, middle.z, r, 32)[0])), 0.06, warp);
      const walls = new Faces();
      bars.forEach((b) => walls.box((b.x1 + b.x2) / 2, 0, b.z1, Math.abs(b.x2 - b.x1), 0.26, 0.12));
      group.add(walls.mesh(MATS.timber, { castShadow: true }));
      bars.forEach((b) => add(group, barrel(0.13, 0.13, 0.36, 10), glow(0xffd84a, 0.6), b.x2, 0.18, b.z1));
      const whirl = ({ color }, x, z, size) => {
        const spin = new THREE.Group();
        spin.position.set(x, 0, z);
        lay(spin, circle(0, 0, 0.46 * size, 24), ink, 0.024);
        const ring = add(spin, new THREE.TorusGeometry(0.46 * size, 0.055, 6, 24), glow(color, 0.9), 0, 0.03, 0);
        ring.rotation.x = Math.PI / 2;
        strokes(spin, [0, 120, 240].map((from) => Array.from({ length: 9 }, (_, i) => arc(0, 0, (0.06 + i * 0.045) * size, from + i * 24, from + i * 24, 1)[0])), 0.07, glow(color, 0.8), 0.032);
        group.add(spin);
        return spin;
      };
      const mouths = portals.map((p) => whirl(p, 0, 0, 1));
      const ends = portals.map((p) => whirl(p, p.exit.x, p.exit.z, 0.65));
      // Arrows for the long way round
      const arrows = [[2.2, 0.3, 0], [2.2, -1.5, 90], [-2.2, -2.3, 0]].map(([x, z, a]) => {
        const c = Math.cos(a * RAD);
        const s = Math.sin(a * RAD);
        return [[-0.25, 0.2], [0, -0.12], [0.25, 0.2]].map(([u, v]) => ({ x: x + u * c + v * s, z: z - u * s + v * c }));
      });
      strokes(group, arrows, 0.1, glow(0xffd84a, 0.4));
      const guards = [standAlien(group, -3.8, -4.8, 0x35b8ff, { size: 1.1 }), standAlien(group, 2.6, 5.0, 0xff7a90, { eyes: 1 })];
      planet(group, 1.2, 1.1, -8.8, 0.8, 0xffb23f, 0xff7ac0);
      return (dt, elapsed) => {
        swing(elapsed);
        mouths.forEach((m, i) => m.position.set(portals[i].x, 0, portals[i].z));
        [...mouths, ...ends].forEach((m, i) => (m.rotation.y = elapsed * (i < 2 ? 2 : -2)));
        guards.forEach((g, i) => g.wave(elapsed + i));
      };
    },
  });
}

// ============================================================================
// MILKY WAY: two arms wind into the bright middle, and the stars in them drift inwards with the ball
// ============================================================================
function createMilkyWay() {
  const mid = { x: 0, z: -1.2 };
  // Where an arm is after turning this many degrees. The other arm is the same, half a turn further
  const arm = (turn, side) => arc(mid.x, mid.z, 4.35 - (1.12 * turn) / 90, 90 - turn + side * 180, 90 - turn + side * 180, 1)[0];
  const arms = [0, 1].map((side) => Array.from({ length: 28 }, (_, i) => arm(i * 7.5, side)));
  const core = 1.45;
  const along = (line, off) => (x, z) => {
    let nearest = Infinity;
    for (let i = 1; i < line.length; i++) nearest = Math.min(nearest, distanceToEdge(line[i - 1], line[i], x, z));
    return off - nearest;
  };
  const area = outlineOf(anyOf(...arms.map((a) => along(a, 0.83)), disc(mid, core), lane({ x: 0, z: 5.8 }, { x: 0, z: 3.2 }, 1.0)));
  const suns = [[62, 0.22], [118, -0.2]].map(([turn, out]) => {
    const p = arm(turn, 0);
    const d = Math.hypot(p.x - mid.x, p.z - mid.z);
    return { x: p.x + ((p.x - mid.x) / d) * out, z: p.z + ((p.z - mid.z) / d) * out, r: 0.24, restitution: 0.8, material: 'stone', built: true };
  });
  const drift = (x, z) => {
    const [dx, dz] = [x - mid.x, z - mid.z];
    const d = Math.hypot(dx, dz);
    return { x: ((dz * 0.96 - dx * 0.28) / d) * 0.3, z: ((-dx * 0.96 - dz * 0.28) / d) * 0.3 };
  };
  return makeHole({
    id: 709,
    tee: { x: 0, z: 5.7 },
    cup: mid,
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.8 },
    areas: [{ ...area, cell: 0.8 }],
    circles: suns,
    patches: [{ type: 'fairway', covers: (x, z) => z < 3.9 && Math.hypot(x - mid.x, z - mid.z) > core, push: drift }],
    decorate(group) {
      group.add(sheet({ ...outlineOf((x, z) => Math.min(anyOf(...arms.map((a) => along(a, 0.81)), disc(mid, core))(x, z), 4.4 - z)), lift: 0.013, cell: 1.2 }, paint(0x2b2470, 0.9)));
      arms.forEach((a, i) => strokes(group, [a], 0.62, paint(i ? 0x7a4fc9 : 0x4f6be0, 0.8), 0.019));
      lay(group, circle(mid.x, mid.z, core - 0.05, 30), glow(0xffc46b, 0.35), 0.024, around(mid));
      lay(group, circle(mid.x, mid.z, 0.95, 26), glow(0xfff0c0, 0.4), 0.03, around(mid));
      const dust = [glow(0xffffff, 0.8), glow(0xff9fe0, 0.7)].map((material) => {
        const mesh = new THREE.InstancedMesh(block(0.11, 0.015, 0.11), material, 34);
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
      });
      const shine = suns.map((c, i) => add(group, pebble(c.r * 1.08, 1), glow([0xffd84a, 0x8fe8ff][i], 0.8), c.x, 0.18, c.z));
      planet(group, 3.7, 0.4, 4.0, 0.5, 0x5fe0c8, 0xffffff);
      const gazers = [standAlien(group, -3.4, 4.4, 0xb98cff, { eyes: 1 }), standAlien(group, 3.9, -5.6, 0x6be36b)];
      const spot = new THREE.Matrix4();
      return (dt, elapsed) => {
        gazers.forEach((g, i) => g.wave(elapsed + i));
        shine.forEach((m, i) => (m.rotation.y = elapsed * (i ? -0.8 : 0.8)));
        dust.forEach((mesh, side) => {
          for (let i = 0; i < 34; i++) {
            const turn = (i * 3.97 + elapsed * 7) % 200;
            const p = arm(turn, side);
            const out = 1 + (((i * 0.618) % 1) - 0.5) * (1.2 / Math.hypot(p.x - mid.x, p.z - mid.z));
            spot.makeRotationY(i).setPosition(mid.x + (p.x - mid.x) * out, 0.028, mid.z + (p.z - mid.z) * out);
            mesh.setMatrixAt(i, spot);
          }
          mesh.instanceMatrix.needsUpdate = true;
        });
      };
    },
  });
}

// ============================================================================
// GRAVITY WELL: three little planets pull at the ball, so its path bends. A slow ball falls right onto them
// ============================================================================
function createGravityWell() {
  const loop = mirrored([[1.1, 6.8], [1.1, 4.7], [2.9, 3.7], [2.9, -5.6], [2.0, -6.8]]);
  const wells = [
    { x: 0.9, z: 2.0, r: 0.5, color: 0xff8a5b },
    { x: -1.2, z: -0.6, r: 0.62, color: 0x4fc8ff },
    { x: 1.2, z: -3.0, r: 0.5, color: 0x9be36b },
  ].map((w) => ({ ...w, restitution: 0.55, material: 'stone', built: true }));
  const cup = { x: -0.9, z: -5.4 };
  const REACH = 1.95;
  const PULL = 2.6;
  const pull = (x, z) =>
    wells.reduce((sum, w) => {
      const d = Math.hypot(w.x - x, w.z - z);
      const force = d < REACH ? (PULL * (1 - d / REACH)) / d : 0;
      return { x: sum.x + (w.x - x) * force, z: sum.z + (w.z - z) * force };
    }, { x: 0, z: 0 });
  return makeHole({
    id: 710,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.5 },
    areas: [{ loop, cell: 0.8 }],
    circles: wells,
    patches: [{ type: 'fairway', covers: (x, z) => wells.some((w) => Math.hypot(w.x - x, w.z - z) < REACH), push: pull }],
    decorate(group) {
      lay(group, loop.filter((p) => p.z < 5), paint(0x1d2458, 0.9));
      landingPad(group, cup, 0xff8fd0);
      // A grid that the planets draw in, like the one in physics books
      const bent = (x, z) => {
        const p = pull(x, z);
        return { x: Math.max(-2.88, Math.min(2.88, x + p.x * 0.17)), z: z + p.z * 0.17 };
      };
      const grid = [];
      for (let x = -2.4; x < 2.5; x += 0.6) grid.push(Array.from({ length: 46 }, (_, i) => bent(x, 3.6 - i * 0.205)));
      for (let z = 3.6; z > -5.7; z -= 0.6) grid.push(Array.from({ length: 30 }, (_, i) => bent(-2.88 + i * 0.1986, z)));
      strokes(group, grid, 0.035, glow(0x6f86ff, 0.5));
      const balls = wells.map((w, i) => {
        const world = new THREE.Group();
        world.position.set(w.x, 0.2, w.z);
        const skin = add(world, pebble(w.r * 1.04, 2), glow(w.color, 0.25), 0, 0, 0);
        const lands = paint([0xffd0a0, 0x54d68a, 0xf4f6fb][i]);
        for (let k = 0; k < 5; k++) add(skin, pebble(w.r * 0.36, 0), lands, Math.cos(k * 1.257) * w.r * 0.78, Math.sin(k * 2.2) * w.r * 0.35 + 0.1, Math.sin(k * 1.257) * w.r * 0.78);
        strokes(group, [1.0, 1.45, REACH].map((r) => circle(w.x, w.z, r, 32).concat(circle(w.x, w.z, r, 32)[0])), 0.045, glow(w.color, 0.6), 0.026);
        group.add(world);
        joined(skin);
        return skin;
      });
      const watcher = standAlien(group, -3.7, -4.6, 0xff8fd0, { eyes: 1, size: 1.1 });
      planet(group, 2.6, 1.1, -8.4, 0.75, 0xc58cff, 0x9ff0ff);
      return (dt, elapsed) => {
        watcher.wave(elapsed);
        balls.forEach((skin, i) => (skin.rotation.y = elapsed * 0.5 + i));
      };
    },
  });
}

// ============================================================================
// LASER GATES: at every gate one of the two beams is on, and they take turns
// ============================================================================
function createLaserGates() {
  const loop = [
    [-1.1, 6.8], [1.1, 6.8], [1.1, 4.9], [1.9, 4.2], [1.9, 2.7], [2.8, 1.7], [2.8, -1.0], [1.0, -2.2], [1.0, -3.5], [1.9, -4.5], [1.9, -6.2], [1.2, -6.9],
    [-1.2, -6.9], [-1.9, -6.2], [-1.9, -4.5], [-2.8, -3.5], [-2.8, -2.2], [-1.0, -1.0], [-1.0, 1.7], [-1.9, 2.7], [-1.9, 4.2], [-1.1, 4.9],
  ].map(point);
  const cup = { x: 1.0, z: -5.7 };
  const [HALF, TURN] = [1.9, 3.0];
  const gates = [{ x: 0, z: 3.4 }, { x: 0.9, z: 0.4 }, { x: -0.9, z: -2.85 }];
  const posts = gates.map(({ x, z }) => ({ x, z, r: 0.17, restitution: 0.6, material: 'stone', built: true }));
  const beams = gates.flatMap(({ x, z }, n) =>
    [-1, 1].map((side) => {
      const beam = { x, z, halfW: HALF / 2, halfD: 0.06, vx: 0, vz: 0, restitution: 0.15, material: 'stone', side };
      beam.move = (t) => {
        const time = t / TURN + n * 0.66 + (side > 0 ? 1 : 0);
        beam.on = time % 2 < 1;
        beam.warns = time % 2 > 1.8;
        beam.x = beam.on ? x + side * (HALF / 2) : 99;
        beam.vz = time % 2 < 0.05 ? 0.001 : 0; // Wakes a ball that was lying right there, so it's moved aside
      };
      beam.move(0);
      return beam;
    })
  );
  return makeHole({
    id: 711,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.5 },
    areas: [{ loop, cell: 0.8 }],
    circles: posts,
    movingBoxes: beams,
    decorate(group) {
      lay(group, loop.filter((p) => p.z < 5), paint(0x272c4d, 0.6));
      strokes(group, [2.0, -0.9, -4.3].flatMap((z, i) => [-0.45, 0, 0.45].map((d) => [[-0.22, 0.12], [0, -0.1], [0.22, 0.12]].map(([u, v]) => ({ x: [0.45, 0, -0.1][i] + u, z: z + d * 0.7 + v })))), 0.07, glow(0x55e0ff, 0.5));
      landingPad(group, cup, 0x5dff9a);
      const hazard = new Faces();
      gates.forEach(({ x, z }) => {
        for (let i = 0; i < 12; i++) [-0.24, 0.24].forEach((d) => hazard.box(x - HALF + 0.16 + i * 0.325, 0.014, z + d, 0.17, 0.008, 0.09, 0.5));
      });
      group.add(hazard.mesh(glow(0xffc93c, 0.3)));
      const [red, green] = [glow(0xff2f55, 1.1), glow(0x5dff9a, 0.9)];
      const lamps = gates.map(({ x, z }) => {
        add(group, barrel(0.13, 0.18, 0.6, 10), steel, x, 0.3, z);
        [-1, 1].forEach((s) => add(group, block(0.2, 0.62, 0.3), steel, x + s * (HALF + 0.12), 0.31, z));
        return [-1, 1].map((s) => add(group, pebble(0.1, 1), green, x + s * (HALF + 0.12), 0.7, z));
      });
      const rays = beams.map((beam, i) => {
        const ray = new THREE.Group();
        const { x, z } = gates[i >> 1];
        ray.position.set(x + beam.side * (HALF / 2), 0, z);
        [0.1, 0.25, 0.4].forEach((y) => (add(ray, block(HALF - 0.1, 0.05, 0.05), red, 0, y, 0).castShadow = false));
        group.add(ray);
        return ray;
      });
      // The guard robot can't be bothered
      const robot = new THREE.Group();
      robot.position.set(-2.9, -0.3, 4.0);
      add(robot, block(0.5, 0.5, 0.4), white, 0, 0.45, 0);
      const head = add(robot, block(0.46, 0.34, 0.36), steel, 0, 0.92, 0);
      add(head, block(0.36, 0.1, 0.04), glow(0xff5a6e, 0.9), 0, 0.02, 0.18);
      [-0.16, 0.16].forEach((x) => add(robot, block(0.14, 0.24, 0.2), darkSteel, x, 0.1, 0));
      head.removeFromParent();
      group.add(joined(robot).add(head));
      planet(group, -2.9, 1.0, -7.8, 0.75, 0xff8a5b, 0xffe0a0);
      return (dt, elapsed) => {
        head.rotation.y = Math.sin(elapsed * 0.9) * 0.7;
        beams.forEach((beam, i) => {
          beam.move(elapsed);
          rays[i].visible = beam.on || (beam.warns && Math.sin(elapsed * 40) > 0);
          rays[i].scale.set(1, beam.on ? 1 : 0.3, beam.on ? 1 : 0.4);
          lamps[i >> 1][i % 2].material = beam.on || beam.warns ? red : green;
        });
      };
    },
  });
}

// ============================================================================
// SPACE STATION: from module to module through the tubes, past the slow arm in the big one
// ============================================================================
function createSpaceStation() {
  const hub = { x: 0, z: 1.1 };
  const [left, right, top] = [{ x: -3.0, z: -2.4 }, { x: 3.0, z: -2.4 }, { x: 0, z: -5.3 }];
  const rooms = [[hub, 2.15], [left, 1.25], [right, 1.25], [top, 1.4]];
  const tubes = [[hub, left], [hub, right], [left, top], [right, top]];
  const area = outlineOf(anyOf(...rooms.map(([c, r]) => disc(c, r)), ...tubes.map(([a, b]) => lane(a, b, 0.68)), lane({ x: 0, z: 5.8 }, hub, 0.95)));
  const cup = { x: 0.3, z: -5.6 };
  const SPIN = 0.5;
  const arm = [-1, 1].flatMap((side) => [0.45, 0.72, 1.0, 1.28].map((far) => ({ x: 0, z: 0, vx: 0, vz: 0, r: 0.14, restitution: 0.5, material: 'stone', built: true, far: far * side })));
  const turnTo = (t) =>
    arm.forEach((p) => {
      p.x = hub.x + Math.cos(t * SPIN) * p.far;
      p.z = hub.z + Math.sin(t * SPIN) * p.far;
      p.vx = -Math.sin(t * SPIN) * p.far * SPIN;
      p.vz = Math.cos(t * SPIN) * p.far * SPIN;
    });
  arm.forEach((p) => (p.move = turnTo));
  turnTo(0);
  return makeHole({
    id: 712,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.7 },
    areas: [{ ...area, cell: 0.8 }],
    circles: [{ ...hub, r: 0.38, restitution: 0.7, material: 'stone', built: true }, ...arm],
    decorate(group) {
      group.add(sheet({ ...outlineOf(anyOf(...tubes.map(([a, b]) => lane(a, b, 0.67)))), lift: 0.013, cell: 1.2 }, paint(0x8e9ab5, 0.5)));
      const ribs = tubes.flatMap(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
        return [1.7, 2.1, 2.5, 2.9].filter((d) => d < len - 1.2).map((d) => [-0.65, 0.65].map((o) => ({ x: a.x + ux * d - uz * o, z: a.z + uz * d + ux * o })));
      });
      strokes(group, ribs, 0.09, darkSteel, 0.018);
      [[hub, 2.12, 0xe6ebf5], [left, 1.22, 0xffc46b], [right, 1.22, 0x7fd8ff], [top, 1.37, 0xe6ebf5]].forEach(([c, r, color], i) => {
        lay(group, circle(c.x, c.z, r, 34), paint(color, 0.5), 0.022 + i * 0.0005, c === top ? around(cup) : {});
        const ring = circle(c.x, c.z, r * 0.8, 34);
        strokes(group, [[...ring, ring[0]]], 0.07, paint(0x4a78e0, 0.5), 0.03);
      });
      // The arm, with a claw at each end
      const boom = new THREE.Group();
      boom.position.set(hub.x, 0, hub.z);
      add(boom, block(2.7, 0.18, 0.24), MATS.trimOrange, 0, 0.17, 0);
      [-1, 1].forEach((s) => add(boom, pebble(0.17, 1), white, s * 1.3, 0.17, 0));
      group.add(boom);
      add(group, barrel(0.3, 0.38, 0.46, 14), steel, hub.x, 0.23, hub.z);
      const beacon = add(group, pebble(0.16, 1), glow(0x5dff9a, 0.9), hub.x, 0.52, hub.z);
      // Solar panels between the tubes and out at the sides
      const [frames, cells] = [new Faces(), new Faces()];
      const panel = (x, z, w, d, y = 0) => {
        frames.box(x, y, z, w, 0.05, d);
        const across = Math.round(w / 0.4);
        const down = Math.round(d / 0.4);
        for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) cells.box(x - w / 2 + ((i + 0.5) * w) / across, y + 0.05, z - d / 2 + ((j + 0.5) * d) / down, w / across - 0.05, 0.012, d / down - 0.05);
      };
      panel(-0.62, -2.35, 0.8, 1.2);
      panel(0.62, -2.35, 0.8, 1.2);
      panel(-3.5, 2.2, 1.6, 2.4);
      panel(3.5, 2.2, 1.6, 2.4);
      frames.box(0, 0, -2.35, 0.6, 0.12, 0.16);
      group.add(frames.mesh(steel, { castShadow: true }), cells.mesh(glow(0x2b5fe0, 0.3)));
      // An astronaut out on a walk, on a line
      const walker = new THREE.Group();
      add(walker, pebble(0.24, 1), white, 0, 0.62, 0);
      add(walker, pebble(0.17, 1), glow(0xffb23f, 0.4), 0, 0.63, 0.11);
      add(walker, block(0.34, 0.4, 0.26), white, 0, 0.25, 0);
      add(walker, block(0.3, 0.34, 0.14), steel, 0, 0.28, -0.18);
      [-0.24, 0.24].forEach((x) => (add(walker, block(0.12, 0.36, 0.13), white, x, 0.3, 0).rotation.z = x * 3));
      [-0.1, 0.1].forEach((x) => (add(walker, block(0.13, 0.34, 0.14), white, x, -0.1, 0).rotation.z = x));
      group.add(joined(walker));
      planet(group, 3.4, 0.7, -7.2, 1.0, 0x4fa8ff, 0);
      return (dt, elapsed) => {
        turnTo(elapsed);
        boom.rotation.y = -elapsed * SPIN;
        beacon.scale.setScalar(0.8 + 0.25 * Math.sin(elapsed * 4));
        walker.position.set(-2.9 + Math.sin(elapsed * 0.4) * 0.3, 0.5 + Math.sin(elapsed * 0.7) * 0.2, -5.6);
        walker.rotation.z = Math.sin(elapsed * 0.5) * 0.4;
      };
    },
  });
}

// ============================================================================
// COMET TAIL: hit hard against the stream of the tail, or thread the calm lane between the lumps of ice
// ============================================================================
function createCometTail() {
  const head = { x: -0.9, z: -5.0 };
  const HEAD = 1.75;
  const cup = { x: -0.7, z: -5.75 };
  const nucleus = { x: -0.65, z: -3.95, r: 0.5, restitution: 0.6, material: 'stone', built: true };
  const calmSide = (z) => 0.95 + (z + 4) * 0.02; // Right of here nothing blows
  const loop = [
    [-1.2, 6.8], [1.2, 6.8], [1.2, 5.3], [2.9, 4.4], [2.75, -1.2], [2.45, -3.6],
    ...arc(head.x, head.z, HEAD, -2, -188, 16).map((p) => [p.x, p.z]),
    [-2.75, -3.6], [-2.9, 4.4], [-1.2, 5.3],
  ].map(point);
  const ice = [[1.15, 2.9, 0.27], [2.35, 1.6, 0.36], [1.1, 0.3, 0.3], [2.3, -0.9, 0.34], [1.05, -2.2, 0.3], [2.1, -3.4, 0.26]].map(([x, z, r]) => ({ x, z, r, restitution: 0.75, material: 'stone', built: true }));
  const inTail = (x, z) => x < calmSide(z) && z < 3.6 && Math.hypot(x - head.x, z - head.z) > HEAD + 0.1 && z > head.z;
  const stream = (x, z) => {
    const d = Math.hypot(x - head.x, z - head.z);
    return { x: (((x - head.x) * 0.35) / d) * 2.4, z: ((z - head.z) / d) * 2.4 };
  };
  return makeHole({
    id: 713,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.8 }],
    circles: [...ice, nucleus],
    patches: [{ type: 'fairway', covers: inTail, push: stream }],
    decorate(group) {
      lay(group, loop.filter((p) => p.z < 5.2), paint(0x1b2150, 0.9));
      // The tail gets wider and darker away from the head
      [[0x2a3f9a, 1, 0.016], [0x3f6fd0, 0.72, 0.02], [0x74b4f0, 0.42, 0.024]].forEach(([color, part, lift]) => {
        const end = head.z + (3.6 - head.z) * (0.4 + part * 0.6);
        const west = (z) => head.x - (HEAD - 0.15 + ((z - head.z) * 0.3) / 8.6) * part;
        const east = (z) => head.x + (calmSide(z) - head.x) * part;
        const steps = [0, 0.5, 1].map((t) => head.z + (end - head.z) * t);
        lay(group, [...steps.map((z) => ({ x: east(z), z })), { x: head.x + 0.5 * part, z: end - 0.5 }, ...steps.reverse().map((z) => ({ x: west(z), z }))], paint(color, 0.7), lift);
      });
      lay(group, circle(head.x, head.z, HEAD - 0.04, 34), glow(0xffd27a, 0.35), 0.028, around(cup));
      lay(group, circle(head.x, head.z, 1.2, 30), glow(0xfff3cc, 0.4), 0.033, around(cup));
      const frost = new THREE.MeshStandardMaterial({ color: 0xbdf0ff, emissive: 0x4fb8ff, emissiveIntensity: 0.35, flatShading: true, roughness: 0.2 });
      ice.forEach((c, i) => {
        const lump = add(group, pebble(c.r * 1.1, 0), frost, c.x, 0.14, c.z);
        lump.rotation.set(i, i * 2, 0);
      });
      const core = add(group, pebble(0.54, 1), glow(0xffb45a, 0.45), nucleus.x, 0.08, nucleus.z);
      core.scale.y = 0.6;
      const COUNT = 90;
      const bits = new THREE.InstancedMesh(block(0.05, 0.02, 0.34), glow(0xe8fbff, 0.9), COUNT);
      bits.frustumCulled = false;
      group.add(bits);
      const spot = new THREE.Matrix4();
      const pals = [standAlien(group, 3.7, 1.6, 0xffb23f, { size: 1.0 }), standAlien(group, 2.6, -5.4, 0x6be36b, { eyes: 1, size: 1.1 })];
      planet(group, 1.9, 1.2, -8.2, 0.7, 0xb98cff, 0xffc4ec);
      return (dt, elapsed) => {
        pals.forEach((a, i) => a.wave(elapsed + i));
        core.rotation.y = elapsed * 0.5;
        for (let i = 0; i < COUNT; i++) {
          const t = (chance(i) + elapsed * (0.22 + 0.12 * chance(i + 40))) % 1;
          const z = head.z + 1.3 + t * 7.3;
          const side = chance(i + 200);
          const x = head.x - 1.75 + side * (calmSide(z) - 0.08 - head.x + 1.75);
          const seen = Math.hypot(x - head.x, z - head.z) > HEAD ? Math.min(1, (1 - t) * 6) : 0.001;
          spot.makeRotationY((side - 0.4) * 0.3).scale(new THREE.Vector3(seen, 1, seen)).setPosition(x, 0.036, z);
          bits.setMatrixAt(i, spot);
        }
        bits.instanceMatrix.needsUpdate = true;
      };
    },
  });
}

// ============================================================================
// BLACK HOLE: skirt around the funnel. What falls in is thrown out of the white hole down by the tee
// ============================================================================
function createBlackHole() {
  const pit = { x: 0.2, z: -0.9 };
  const [REACH, DEEP, BASE] = [3.0, 1.05, 0.95];
  const cup = { x: 0.7, z: -5.6 };
  const far = (x, z) => Math.hypot(x - pit.x, z - pit.z);
  const heightAt = (x, z) => BASE - DEEP * Math.max(0, 1 - far(x, z) / REACH) ** 2;
  const loop = [
    [-1.1, 6.8], [1.1, 6.8], [1.1, 4.9], ...arc(0.1, 0.1, 3.75, 62, -30, 9).map((p) => [p.x, p.z]), [3.2, -3.4], [2.9, -5.6], [2.1, -6.8],
    [-1.0, -6.8], [-2.6, -5.6], [-3.5, -3.0], [-3.6, 1.8], [-3.1, 3.9], [-1.1, 4.9],
  ].map(point);
  const debris = [[2.3, 0.32, 0], [2.1, 0.28, 180]].map(([d, r, from]) => ({ x: 0, z: 0, d, r, from, restitution: 0.6, material: 'stone', built: true }));
  const orbit = (t) =>
    debris.forEach((c) => {
      const a = t * 0.7 + c.from * RAD;
      Object.assign(c, { x: pit.x + Math.cos(a) * c.d, z: pit.z + Math.sin(a) * c.d, vx: -Math.sin(a) * c.d * 0.7, vz: Math.cos(a) * c.d * 0.7 });
    });
  debris.forEach((c) => (c.move = orbit));
  orbit(0);
  const exit = { x: -2.4, z: 3.0, dir: { x: 0.3, z: 0.95 }, speed: 1.3 };
  return makeHole({
    id: 714,
    tee: { x: 0, z: 5.7 },
    cup,
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.6 },
    areas: [{ loop, cell: 0.3 }],
    heightAt,
    circles: debris,
    tunnels: [{ ...pit, r: 0.45, exit }],
    decorate(group) {
      const floor = loop.filter((p) => p.z < 5);
      lay(group, floor, paint(0x1a1440, 0.9), 0.022, { heightAt, cell: 0.3, ...around(cup) });
      landingPad(group, cup, 0xffc04a, BASE);
      // Light swirling into the hole
      const swirls = [[0xff7a3c, 0], [0xffc04a, 72], [0xff5a8a, 144], [0xffa03c, 216], [0xc86bff, 288]].map(([color, from]) => {
        const faces = new Faces();
        const at = (i, wide) => {
          const t = i / 26;
          const r = 0.42 + t * 2.0 + wide * (0.05 + t * 0.12);
          const a = (from + t * 230) * RAD;
          return [Math.cos(a) * r, heightAt(pit.x + r, pit.z) + 0.035, Math.sin(a) * r];
        };
        for (let i = 0; i < 26; i++) faces.quad(at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1), UP);
        const arm = faces.mesh(glow(color, 0.6));
        arm.position.set(pit.x, 0, pit.z);
        group.add(arm);
        return arm;
      });
      add(group, barrel(0.44, 0.44, 0.02, 24), new THREE.MeshBasicMaterial({ color: 0x000000 }), pit.x, heightAt(pit.x + 0.36, pit.z), pit.z);
      stardust(group, floor, 260, BASE + 0.024, (x, z) => far(x, z) > REACH + 0.1);
      const white = new THREE.Group();
      white.position.set(exit.x, BASE, exit.z);
      lay(white, circle(0, 0, 0.42, 24), glow(0xffffff, 0.9), 0.032);
      const rays = lay(white, starLoop(0, 0, 0.85, 0, 8, 0.5), glow(0x9fe8ff, 0.7), 0.027);
      group.add(white);
      const lumps = debris.map((c, i) => add(group, pebble(c.r * 1.1, 0), glow([0x9fc4ff, 0xffb86a][i], 0.25), 0, 0, 0));
      const pals = [standAlien(group, -3.4, -6.2, 0x6be36b, { size: 1.2, y: 0.3 }), standAlien(group, 3.7, -5.4, 0xff8fd0, { eyes: 1, size: 1.1, y: 0.3 })];
      const rocks = new Faces();
      [[-3.4, -6.2], [3.7, -5.4]].forEach(([x, z]) => rocks.box(x, -0.5, z, 0.8, 0.8, 0.8, 0.5));
      group.add(rocks.mesh(darkSteel, { castShadow: true }));
      return (dt, elapsed) => {
        swirls.forEach((arm) => (arm.rotation.y = -elapsed * 0.7));
        rays.rotation.y = elapsed * 0.8;
        pals.forEach((a, i) => a.wave(elapsed + i));
        orbit(elapsed);
        debris.forEach((c, i) => {
          lumps[i].position.set(c.x, heightAt(c.x, c.z) + c.r * 0.8, c.z);
          lumps[i].rotation.set(elapsed, elapsed * 1.3, 0);
        });
      };
    },
  });
}

// ============================================================================
// ALIEN INVASION: past the shields and through three marching rows, up to the mothership
// ============================================================================
const CRITTERS = [
  [['..#...#..', '...###...', '..#####..', '.##.#.##.', '#########', '#.#####.#', '..#...#..'], ['..#...#..', '#..###..#', '#.#####.#', '###.#.###', '.#######.', '..#####..', '.#.....#.']],
  [['...###...', '.#######.', '##..#..##', '#########', '..##.##..', '.#..#..#.', '#.......#'], ['...###...', '.#######.', '##..#..##', '#########', '..##.##..', '.##.#.##.', '..#...#..']],
  [['....#....', '...###...', '..#####..', '.##.#.##.', '.#######.', '...#.#...', '..#.#.#..'], ['....#....', '...###...', '..#####..', '.##.#.##.', '.#######.', '..#...#..', '.#.....#.']],
];

function createAlienInvasion() {
  const HALF = 3.6;
  const mother = { x: 0, z: -5.45 };
  const cup = { x: 1.5, z: -5.5 };
  const saucer = Array.from({ length: 31 }, (_, i) => {
    const a = (70.5 - (i * 321) / 30) * RAD;
    return [mother.x + Math.cos(a) * 3.0, mother.z + Math.sin(a) * 1.4];
  });
  const loop = [
    [-1.1, 6.8], [1.1, 6.8], [1.1, 5.2], [HALF, 4.8], [HALF, -2.0], [2.9, -2.7], [1.0, -3.0], ...saucer, [-1.0, -3.0], [-2.9, -2.7], [-HALF, -2.0], [-HALF, 4.8], [-1.1, 5.2],
  ].map(point);

  // One step of the march: six to the side, one down, six back, and in the end up again
  const STEP = 0.55;
  const SIDE = 6;
  const march = [[1, 0], [-1, 1], [1, 2], [-1, 1]].flatMap(([way, row]) => Array.from({ length: SIDE + 1 }, (_, i) => ({ x: way * (i / SIDE - 0.5) * 1.5, z: row * 0.3 })));
  const pace = (t) => {
    const time = ((t / STEP) % march.length + march.length) % march.length;
    const from = march[Math.floor(time)];
    const to = march[(Math.floor(time) + 1) % march.length];
    const part = time % 1;
    const moving = part < 0.4;
    const go = moving ? part / 0.4 : 1;
    const speed = moving ? 1 / (0.4 * STEP) : 0;
    return { x: from.x + (to.x - from.x) * go, z: from.z + (to.z - from.z) * go, vx: (to.x - from.x) * speed, vz: (to.z - from.z) * speed, beat: Math.floor(time) % 2 };
  };
  const rows = [1.5, 0.15, -1.2].map((z, n) => ({ z, n, late: n * 0.09 }));
  const invaders = rows.flatMap((row) => [-2.1, -0.7, 0.7, 2.1].map((x) => ({ x, z: row.z, home: x, row, halfW: 0.32, halfD: 0.18, vx: 0, vz: 0, restitution: 0.25, material: 'wood' })));
  const advance = (t) =>
    invaders.forEach((a) => {
      const at = pace(t - a.row.late);
      Object.assign(a, { x: a.home + at.x, z: a.row.z + at.z, vx: at.vx, vz: at.vz, beat: at.beat });
    });
  invaders.forEach((a) => (a.move = advance));
  advance(0);
  const shields = [-2.2, 0, 2.2].map((x) => ({ x, z: 3.55, halfW: 0.5, halfD: 0.2, vx: 0, vz: 0, restitution: 0.6, material: 'stone' }));
  return makeHole({
    id: 715,
    tee: { x: 0, z: 5.8 },
    cup,
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.8 },
    areas: [{ loop, cell: 0.8 }],
    movingBoxes: [...shields, ...invaders],
    decorate(group) {
      const screen = loop.filter((p) => p.z < 5 && p.z > -3.1);
      lay(group, screen, paint(0x0d1030, 0.9));
      stardust(group, screen, 200);
      strokes(group, [[{ x: -HALF + 0.1, z: 4.45 }, { x: HALF - 0.1, z: 4.45 }]], 0.07, glow(0x5dff7a, 0.8), 0.02);
      // Pixels stand up, so the aliens face the player
      const PX = 0.071;
      const sprite = (rowsOfPixels, deep) => {
        const faces = new Faces();
        rowsOfPixels.forEach((line, j) => [...line].forEach((c, i) => c === '#' && faces.box((i - (line.length - 1) / 2) * PX, (rowsOfPixels.length - 1 - j) * PX, 0, PX, PX, deep)));
        return faces.geometry();
      };
      const spot = new THREE.Matrix4();
      const packs = rows.map((_, n) =>
        CRITTERS[n].map((frame) => {
          const pack = new THREE.InstancedMesh(sprite(frame, 0.3), glow([0x5dff7a, 0x5fe0ff, 0xff7ae0][n], 0.55), 4);
          pack.frustumCulled = false;
          pack.castShadow = true;
          group.add(pack);
          return pack;
        })
      );
      const bunker = sprite(['..#########..', '.###########.', '#############', '#############', '####.....####'], 0.4);
      shields.forEach((s) => add(group, bunker, glow(0x5dff7a, 0.35), s.x, 0, s.z));

      // The mothership: its deck is the green, its dome and lamps are behind
      const deck = [...loop.filter((p) => p.z < -4), { x: -1.0, z: -3.0 }, { x: 1.0, z: -3.0 }];
      lay(group, deck, paint(0xc22f58, 0.5), 0.013);
      const inner = Array.from({ length: 36 }, (_, i) => ({ x: Math.cos(i * 10 * RAD) * 2.45, z: mother.z + Math.sin(i * 10 * RAD) * 1.0 }));
      lay(group, inner, paint(0xe6ebf5, 0.4), 0.02, around(cup));
      strokes(group, [-3.3, -3.6, -3.9].map((z) => [[-0.35, 0.15], [0, -0.1], [0.35, 0.15]].map(([x, d]) => ({ x, z: z + d }))), 0.09, glow(0xffe14d, 0.6), 0.022);
      const bulbs = [glow(0xffe14d, 0.9), glow(0x5fe0ff, 0.9)];
      const lights = new THREE.Group();
      for (let i = 0; i < 12; i++) {
        const a = (195 + i * 13.6) * RAD;
        add(lights, pebble(0.12, 1), bulbs[i % 2], Math.cos(a) * 3.35, 0.1, mother.z + Math.sin(a) * 1.75);
      }
      group.add(joined(lights));
      const dome = add(group, new THREE.SphereGeometry(1.25, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), glow(0x9b6bff, 0.35), 0, -0.1, -8.4);
      dome.scale.set(1.2, 1, 0.8);
      const boss = standAlien(group, 0, -8.3, 0x5dff7a, { size: 1.5, y: 0.75 });
      const crowd = [standAlien(group, -3.9, -4.0, 0xffb23f, { size: 0.9 }), standAlien(group, 3.9, -4.0, 0xff7ae0, { eyes: 1, size: 0.9 })];
      return (dt, elapsed) => {
        advance(elapsed);
        packs.forEach((frames, n) =>
          frames.forEach((pack, f) => {
            invaders.slice(n * 4, n * 4 + 4).forEach((a, i) => pack.setMatrixAt(i, spot.makeTranslation(a.x, 0.03, a.z)));
            pack.visible = invaders[n * 4].beat === f;
            pack.instanceMatrix.needsUpdate = true;
          })
        );
        bulbs.forEach((m, i) => (m.emissiveIntensity = Math.sin(elapsed * 5 + i * Math.PI) > 0 ? 1.1 : 0.2));
        [boss, ...crowd].forEach((a, i) => a.wave(elapsed + i * 0.5));
      };
    },
  });
}

export const SPACE_HOLES = [
  createRocketLaunch, createCrescentMoon, createSatellite, createSaturn, createRoverRoad,
  createAsteroidBelt, createLittleDipper, createWormhole, createMilkyWay, createGravityWell,
  createLaserGates, createSpaceStation, createCometTail, createBlackHole, createAlienInvasion,
];
