import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, sheet } from './mesh.js';
import { circle, depthsOn, distanceToEdge, laneEdges, loopOf, roundedRect } from './outline.js';
import { ICE_DRAG, add, barrel, block, flower, paint, patrol, pattern, pebble, point, smooth, spike, waterMat } from './props.js';

// The fifteen holes of the Jungle: a rainforest with a river, treetops and an overgrown temple

const WATER = { type: 'water', height: -0.22 };
const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide });
const UP = [0, 1, 0];

// ---------------- Shapes ----------------
// The outline of round-ended strokes that melt into each other, as [outer edge, ...holes in it].
// A stroke is [x, z, r, x2, z2, r2], or just [x, z, r] for a disc. Nothing reaches nearer than z = near
function outlineOf(strokes, { melt = 0.5, near = 6.8 } = {}) {
  const STEP = 0.2;
  const [cols, rows] = [52, 76];
  const at = (i) => ({ x: -5.2 + (i % cols) * STEP, z: -7.9 + Math.floor(i / cols) * STEP });
  const ends = strokes.map(([x, z, r, x2 = x, z2 = z, r2 = r]) => ({ a: { x, z }, dx: x2 - x, dz: z2 - z, r, grows: r2 - r }));
  const depth = (x, z) => {
    let nearest = 99;
    for (const { a, dx, dz, r, grows } of ends) {
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const ox = x - a.x - dx * t;
      const oz = z - a.z - dz * t;
      const d = Math.sqrt(ox * ox + oz * oz) - r - grows * t;
      const blend = Math.max(0, melt - Math.abs(d - nearest)) / melt;
      nearest = Math.min(d, nearest) - (blend * blend * melt) / 4;
    }
    return nearest;
  };
  const field = depthsOn(cols, rows, STEP, at, (x, z) => Math.max(depth(x, z), z - near) || 1e-6);

  // Where the edge crosses the sides of a grid of triangles, and which crossings are joined
  const crossings = new Map();
  const cross = (i, k) => {
    const key = i < k ? `${i},${k}` : `${k},${i}`;
    if (!crossings.has(key)) {
      const [a, b, t] = [at(i), at(k), field[i] / (field[i] - field[k])];
      crossings.set(key, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, next: [] });
    }
    return crossings.get(key);
  };
  for (let i = 0; i < cols * (rows - 1); i++) {
    if (i % cols === cols - 1) continue;
    for (const [a, b, c] of [[i, i + 1, i + cols], [i + 1, i + cols, i + cols + 1]]) {
      if (field[a] > 0 === field[b] > 0 && field[b] > 0 === field[c] > 0) continue;
      const pair = [[a, b], [b, c], [c, a]].filter(([p, q]) => field[p] > 0 !== field[q] > 0).map(([p, q]) => cross(p, q));
      pair.forEach((e, n) => e.next.push(pair[1 - n]));
    }
  }
  const loops = [];
  for (const start of crossings.values()) {
    const loop = [];
    for (let p = start; p && !p.seen; p = p.next.find((q) => !q.seen)) {
      p.seen = true;
      loop.push({ x: p.x, z: p.z });
    }
    if (loop.length > 5) loops.push(thinned(loop));
  }
  const width = (loop) => Math.max(...loop.map((p) => p.x)) - Math.min(...loop.map((p) => p.x));
  return loops.sort((a, b) => width(b) - width(a));
}

// The same loop with only as many points as it takes to keep its shape
function thinned(loop) {
  const kept = [loop[0]];
  for (let from = 0, i = 2; i <= loop.length; i++) {
    const end = loop[i % loop.length];
    const between = loop.slice(from + 1, i);
    const long = Math.hypot(end.x - loop[from].x, end.z - loop[from].z) > 2;
    if (!long && between.every((p) => distanceToEdge(loop[from], end, p.x, p.z) < 0.022)) continue;
    from = i - 1;
    kept.push(loop[from]);
  }
  return kept;
}

const curve = (points, steps = 36) =>
  new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    .getSpacedPoints(steps)
    .map(({ x, z }) => ({ x, z }));

const laneLoop = (line, half) => {
  const { left, right } = laneEdges(line, half);
  return loopOf(left, right.reverse());
};

// How far along a line a spot is, 0 to 1, and how far beside it. off is positive on the line's right
function besideLine(line, x, z) {
  let best = { gap: Infinity };
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const len = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (len * len)));
    const gap = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (gap < best.gap) best = { gap, t: (i + t) / (line.length - 1), off: (dx * (z - a.z) - dz * (x - a.x)) / len };
  }
  return best;
}

// Stripes painted on the ground, all of one color. Each is { line, from, to }: the offsets of its two sides
// from the line, which may change along it
function ribbons(stripes, material, heightAt = () => 0, lift = 0.02) {
  const faces = new Faces();
  for (const { line, from, to } of stripes) {
    const a = laneEdges(line, from).right;
    const b = laneEdges(line, to).right;
    const up = (p) => [p.x, heightAt(p.x, p.z) + lift, p.z];
    for (let i = 0; i < line.length - 1; i++) faces.quad(up(a[i]), up(a[i + 1]), up(b[i + 1]), up(b[i]), UP);
  }
  return faces.mesh(material);
}

const disc = (x, z, r, material, heightAt, lift = 0.02) => sheet({ loop: circle(x, z, r, 20), heightAt, lift, cell: 0.4 }, material);

// Joins the parts in a group that share a material, for things made of many small pieces
function fused(group) {
  const byMaterial = new Map();
  for (const part of group.children.filter((c) => c.isMesh)) {
    part.updateMatrix();
    const geo = (part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()).applyMatrix4(part.matrix);
    byMaterial.set(part.material, [...(byMaterial.get(part.material) || []), geo.attributes.position.array]);
    group.remove(part);
  }
  for (const [material, pieces] of byMaterial) {
    const faces = new Faces();
    faces.positions = pieces.flatMap((piece) => Array.from(piece));
    group.add(faces.mesh(material, { castShadow: true }));
  }
  return group;
}

// ---------------- Plants and animals ----------------
const GREENS = [0x2f8f4a, 0x3fa85a, 0x267a3e, 0x57b85f];

// Clumps of big leaves, as [x, z, size, y]. All in one mesh
function ferns(group, spots) {
  const faces = new Faces();
  spots.forEach(([x, z, size, y = -0.35], n) => {
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + n;
      const out = (d, up, side) => [x + (Math.cos(a) * d - Math.sin(a) * side) * size, y + up * size, z + (Math.sin(a) * d + Math.cos(a) * side) * size];
      const top = i % 2 ? 0.95 : 0.6;
      faces.color(GREENS[(i + n) % 4]);
      for (const s of [-1, 1]) {
        faces.tri(out(0, 0, 0), out(0.5, top, s * 0.2), out(0.5, top - 0.07, 0), UP);
        faces.tri(out(1.05, top * 0.7, 0), out(0.5, top, s * 0.2), out(0.5, top - 0.07, 0), UP);
      }
    }
  });
  group.add(faces.mesh(leafMat, { castShadow: true, colored: true }));
}

const leafy = [paint(0x2f8f4a, 0.9), paint(0x46a857, 0.9)];
const fur = paint(0x8a5636, 0.95);
const skin = paint(0xe9bd90);
const ink = paint(0x1d2230, 0.5);
const white = paint(0xfffaf0);

// Sits with its face to +z
function monkey() {
  const body = new THREE.Group();
  add(body, pebble(0.24, 1), fur, 0, 0.26, 0).scale.y = 1.15;
  add(body, pebble(0.16, 1), skin, 0, 0.26, 0.12);
  fused(body);
  const head = new THREE.Group();
  head.position.y = 0.66;
  add(head, pebble(0.21, 1), fur, 0, 0, 0);
  add(head, pebble(0.15, 1), skin, 0, -0.04, 0.1);
  [-1, 1].forEach((s) => {
    add(head, pebble(0.08, 0), skin, s * 0.22, 0.02, 0);
    add(head, pebble(0.032, 0), ink, s * 0.06, 0.03, 0.23);
  });
  fused(head);
  const arms = [-1, 1].map((s) => {
    const arm = new THREE.Group();
    arm.position.set(s * 0.2, 0.42, 0.04);
    add(arm, block(0.1, 0.1, 0.4), fur, 0, 0, 0.18);
    body.add(arm);
    return arm;
  });
  body.add(head);
  return { body, head, arms };
}

// ============================================================================
// BANANA BEND: one fat curve with a banked outer side that leads the ball round. The brown spots are soft, and a post guards the cup
// ============================================================================
function createBananaBend() {
  const line = curve([[-0.6, 6.8], [1.5, 4.0], [2.55, 0.6], [1.5, -3.2], [-2.7, -5.4]], 28);
  const half = (t) => 0.7 + 0.68 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.66)) ** 0.8;
  const loop = laneLoop(line, half).map(({ x, z }) => ({ x, z: Math.min(z, 6.8) }));
  const heightAt = (x, z) => {
    const { t, off } = besideLine(line, x, z);
    return 0.3 * smooth((off - 0.1) / 1.2) * smooth((t - 0.1) / 0.2) * smooth((0.78 - t) / 0.2);
  };
  const bruises = [[1.55, 3.0, 0.42], [2.95, 1.1, 0.5], [2.1, -1.5, 0.46], [1.9, -3.1, 0.42]];
  return makeHole({
    id: 501,
    tee: { x: 0.2, z: 5.7 },
    cup: { x: -0.95, z: -4.3 },
    camera: { yaw: 0.02, pitch: 0.56, dist: 9.4 },
    areas: [{ loop, cell: 0.3 }],
    heightAt,
    circles: [{ x: 0.35, z: -4.25, r: 0.32, restitution: 0.75, material: 'wood' }],
    patches: [{ type: 'fairway', friction: 2.4, covers: (x, z) => bruises.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r) }],
    decorate(group) {
      const peel = paint(0xffd23f, 0.6);
      const wide = (s, k) => (t) => s * half(t) * k;
      group.add(sheet({ loop, heightAt, cell: 0.3, lift: 0.012 }, peel));
      const mid = line.slice(2, -2);
      const thin = (k) => ({ line: mid, from: (t) => k * half(0.08 + t * 0.84) - 0.05 * Math.sin(t * Math.PI), to: (t) => k * half(0.08 + t * 0.84) + 0.05 * Math.sin(t * Math.PI) });
      group.add(ribbons([thin(-0.42), thin(0.42)], paint(0xd9930f), heightAt, 0.04));
      const brown = paint(0x6b4a2b, 0.9);
      group.add(ribbons([{ line: line.slice(-2), from: wide(-1, 0.7), to: wide(1, 0.7) }], brown, heightAt, 0.022));

      bruises.forEach(([x, z, r]) => group.add(sheet({ loop: circle(x, z, r, 11), heightAt, cell: 0.3, lift: 0.045 }, brown)));

      // A bunch to go with it, and someone who'd like it
      const bunch = new Faces();
      for (let i = 0; i < 5; i++) {
        for (let k = 0; k < 5; k++) bunch.box(-3.1 + i * 0.27 - 2 * 0.27, -0.3 + k * 0.17, 0.4 + Math.sin(k * 0.75) * 0.42, 0.24, 0.2, 0.27);
      }
      group.add(bunch.mesh(peel, { castShadow: true }));
      add(group, block(1.3, 0.2, 0.26), brown, -3.1, 0.6, 0.45);
      const { body, head, arms } = monkey();
      body.position.set(-2.5, -0.35, -1.6);
      body.rotation.y = 0.5;
      body.scale.setScalar(1.35);
      group.add(body);
      ferns(group, [[-3.6, 3.4, 0.9], [4.2, 4.6, 0.9], [-3.9, -3.4, 1], [3.7, -4.6, 1.1]]);
      return (dt, elapsed) => {
        head.rotation.z = Math.sin(elapsed * 1.7) * 0.2;
        arms.forEach((a, i) => (a.rotation.x = -0.5 - Math.abs(Math.sin(elapsed * 3 + i * 1.6)) * 0.9));
      };
    },
  });
}

// ============================================================================
// ELEPHANT TRUNK: over the head and down the winding trunk. Off line, the ball ends up in an ear
// ============================================================================
function createElephantTrunk() {
  const trunk = [[0, 1.4], [-0.9, -0.2], [-1.75, -1.9], [-0.9, -3.5], [1.0, -4.0], [2.1, -5.9]];
  const line = curve(trunk);
  const wide = (t) => 1.05 - 0.2 * t;
  const strokes = line.slice(0, -1).map((a, i) => [a.x, a.z, wide(i / 36), line[i + 1].x, line[i + 1].z, wide((i + 1) / 36)]);
  const ears = [-1, 1].map((s) => [s * 2.1, 3.0, 1.15, s * 2.95, 2.3, 1.42]);
  const [loop] = outlineOf([[0, 7.5, 1.05, 0, 4, 1.05], [0, 2.7, 1.75, 0, 1.6, 1.45], ...ears, ...strokes], { melt: 0.3 });
  const nuts = [[-1.55, -1.75], [0.75, -4.15]].map(([x, z]) => ({ x, z, r: 0.21, restitution: 0.7, material: 'wood', built: true }));
  return makeHole({
    id: 502,
    tee: { x: 0, z: 5.75 },
    cup: { x: 2.05, z: -5.75 },
    circles: nuts,
    camera: { yaw: 0, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.4 }],
    decorate(group) {
      const [hide] = outlineOf([[0, 2.7, 1.75, 0, 1.6, 1.45], ...ears, ...strokes], { melt: 0.3, near: 4.4 });
      group.add(sheet({ loop: hide, cell: 0.8, lift: 0.012 }, paint(0x9aa7b8, 0.9)));
      const pink = paint(0xf0b3b8, 0.9);
      ears.forEach(([x, z, r, x2, z2, r2]) => group.add(sheet({ loop: outlineOf([[x * 1.12, z, r - 0.42, x2, z2, r2 - 0.32]])[0], cell: 0.8, lift: 0.018 }, pink)));
      // Folds across the trunk
      const folds = Array.from({ length: 11 }, (_, i) => {
        const at = 9 + i * 2;
        const w = wide(at / 36) * (i % 2 ? 0.62 : 0.86);
        const { left, right } = laneEdges(line.slice(at, at + 2), () => w);
        return { line: [left[0], line[at], right[0]], from: () => -0.045, to: () => 0.045 };
      });
      group.add(ribbons(folds, paint(0x76849a, 0.9)));
      [-1, 1].forEach((s) => {
        group.add(disc(s * 0.95, 1.75, 0.27, white), disc(s * 0.9, 1.68, 0.15, ink, undefined, 0.026));
        const bend = new THREE.CatmullRomCurve3([[1.75, 0.1, 0.35], [2.2, 0.22, -0.4], [2.25, 0.4, -1.1], [2.0, 0.62, -1.7]].map(([x, y, z]) => new THREE.Vector3(s < 0 ? -x - 0.95 : x - 0.1, y, z)));
        add(group, new THREE.TubeGeometry(bend, 9, 0.15, 7), white, 0, 0, 0);
        add(group, pebble(0.15, 1), white, bend.points[3].x, 0.62, -1.7);
      });
      const shell = paint(0xd79a55, 0.9);
      nuts.forEach(({ x, z }, i) => [-0.12, 0.12].forEach((d) => (add(group, pebble(0.19, 1), shell, x + d, 0.14, z + d * (i ? 0.4 : -0.6)).scale.y = 0.85)));
      // It sprays water past the cup
      const drops = Array.from({ length: 9 }, () => add(group, pebble(0.09, 0), waterMat, 0, 0, 0));
      ferns(group, [[-3.7, -3.6, 1.1], [3.9, -2.4, 1.1], [-3.6, 5.6, 0.8], [3.7, 5.5, 0.8]]);
      return (dt, elapsed) =>
        drops.forEach((d, i) => {
          const t = (elapsed * 0.7 + i / 9) % 1;
          const side = ((i * 5) % 9) / 9 - 0.5;
          d.position.set(2.2 + side * 0.4 + side * t * 2.2, 0.2 + t * 2.9 - t * t * 3.4, -6.95 - t * 1.3);
          d.scale.setScalar(0.6 + t * 0.7);
        });
    },
  });
}

// ============================================================================
// LILY PADS: from pad to pad. On the left the necks have rails, on the right it's shorter and they don't
// ============================================================================
function createLilyPads() {
  const pads = [[0, 5.1, 1.55], [-1.95, 2.0, 1.4], [1.9, 1.75, 1.3], [-1.6, -1.7, 1.4], [0.95, -4.9, 1.75]];
  const neck = (a, b, r = 0.72) => [pads[a][0], pads[a][1], r, pads[b][0], pads[b][1], r];
  const necks = [neck(0, 1), neck(1, 3), neck(3, 4, 0.8), neck(0, 2, 0.85), neck(2, 4, 0.88)];
  const [loop, ...islands] = outlineOf([...pads, ...necks], { melt: 0.35 });
  const onPad = (x, z, more) => pads.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + more);
  const open = { a: point(pads[2]), b: point(pads[4]) };
  const bare = (x, z) => distanceToEdge(open.a, open.b, x, z) < 1.0 && !onPad(x, z, 0.75);
  // The neck without rails is a trough
  const heightAt = (x, z) => {
    const { t, gap } = besideLine([open.a, open.b], x, z);
    const [from, to] = [pads[2][2] / 7, 1 - pads[4][2] / 7];
    return gap > 1.1 ? 0 : 0.24 * Math.min(1, gap / 0.88) ** 2 * smooth((1.1 - gap) / 0.15) * smooth((t - from) / 0.1) * smooth((to - t) / 0.1);
  };
  return makeHole({
    id: 503,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.9, z: -5.3 },
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, islands, isOpen: bare, cell: 0.3 }],
    heightAt,
    hazard: () => WATER,
    decorate(group) {
      group.add(sheet({ loop: circle(0, -0.4, 6.6, 28), lift: -0.24, cell: 1.4 }, waterMat));
      const leaf = [paint(0x3fae55), paint(0x55c065)];
      const vein = new Faces();
      pads.forEach(([x, z, r], i) => {
        group.add(disc(x, z, r - 0.08, leaf[i % 2], heightAt, 0.008));
        for (let k = 0; k < 9; k++) {
          const a = k * 0.698 + i;
          const at = (d, side) => [x + Math.cos(a) * d - Math.sin(a) * side, 0.0135, z + Math.sin(a) * d + Math.cos(a) * side];
          vein.tri(at(0.12, -0.05), at(0.12, 0.05), at(r * 0.78, 0), UP);
        }
      });
      group.add(vein.mesh(paint(0xa9e58a)));
      // Smaller pads and flowers in the water
      const afloat = new THREE.Group();
      [[-3.9, 4.0, 0.5], [3.7, 3.9, 0.55], [0.1, 0.2, 0.42], [-3.6, -3.9, 0.65], [3.6, -1.4, 0.6], [-1.5, -5.6, 0.5], [3.9, -5.4, 0.45]].forEach(([x, z, r], i) => {
        add(afloat, new THREE.CylinderGeometry(r, r * 0.95, 0.05, 14, 1, false, i, 5.7), leaf[i % 2], x, -0.2, z);
        if (i % 2 === 0) flower(afloat, x, -0.08, z, i % 4 ? 0xffffff : 0xff8fc0, 1.25);
      });
      group.add(fused(afloat));
      // A frog hops between two of them
      const frog = new THREE.Group();
      const green = paint(0x9bdc3c, 0.5);
      add(frog, pebble(0.2, 1), green, 0, 0.12, 0).scale.set(1, 0.75, 1.2);
      [-1, 1].forEach((s) => {
        add(frog, pebble(0.08, 1), green, s * 0.11, 0.29, 0.12);
        add(frog, pebble(0.04, 0), ink, s * 0.12, 0.31, 0.19);
        add(frog, pebble(0.1, 0), green, s * 0.2, 0.05, -0.1);
      });
      group.add(fused(frog));
      return (dt, elapsed) => {
        const turn = elapsed / 2.6;
        const back = Math.floor(turn) % 2;
        const t = smooth(((turn % 1) - 0.7) / 0.3);
        const k = back ? 1 - t : t;
        frog.position.set(-3.6 - k * 0.2, -0.15 + Math.sin(t * Math.PI) * 0.9, -3.9 + k * 7.8);
        frog.rotation.y = back ? Math.PI : 0;
      };
    },
  });
}

// ============================================================================
// TOUCAN: round the eye, then down a slick beak that hooks towards the cup. There's a berry in it
// ============================================================================
function createToucan() {
  const line = curve([[0.1, 2.4], [1.7, 0.2], [2.45, -2.2], [1.9, -4.5], [0.3, -6.1]]);
  const wide = (t) => 1.6 - 0.75 * t;
  const beak = line.slice(0, -1).map((a, i) => [a.x, a.z, wide(i / 36), line[i + 1].x, line[i + 1].z, wide((i + 1) / 36)]);
  const head = [-0.75, 2.2, 2.35];
  const [loop] = outlineOf([[0, 7.5, 1.1, 0, 4.4, 1.1], head, ...beak], { melt: 0.25 });
  const onBeak = (x, z) => besideLine(line, x, z).t > 0.27;
  const eye = { x: 0.35, z: 2.45, r: 0.4, restitution: 0.8, material: 'wood', built: true };
  const berry = { x: 2.4, z: -3.4, r: 0.26, restitution: 0.7, material: 'wood', built: true };
  return makeHole({
    id: 504,
    tee: { x: 0, z: 5.75 },
    cup: { x: 0.65, z: -5.75 },
    camera: { yaw: 0.03, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.5 }],
    circles: [eye, berry],
    patches: [{ type: 'fairway', friction: 0.32, covers: onBeak }],
    decorate(group) {
      const black = paint(0x262c3a, 0.7);
      group.add(sheet({ loop: outlineOf([head, ...beak.slice(0, 10)], { melt: 0.25 })[0], cell: 0.8, lift: 0.004 }, black));
      group.add(sheet({ loop: outlineOf([[-1.5, 1.6, 0.95, -0.7, 0.75, 0.6]])[0], cell: 0.8, lift: 0.008 }, paint(0xfff1b8)));
      const [bill] = outlineOf(beak.slice(7), { melt: 0.1 });
      group.add(sheet({ loop: bill, cell: 0.8, lift: 0.006 }, paint(0xff9a1f, 0.35)));
      // The bill's colors: yellow along the top, and red bands and a red tip
      const part = (from, to) => line.slice(from, to + 1);
      const over = (from, to, a, b) => ({ line: part(from, to), from: (t) => a * wide((from + t * (to - from)) / 36), to: (t) => b * wide((from + t * (to - from)) / 36) });
      group.add(ribbons([over(11, 28, 0.42, 0.97)], paint(0xffdc3a, 0.35), undefined, 0.01));
      group.add(ribbons([over(10, 11, -0.97, 0.97), over(17, 19, -0.97, 0.42), over(23, 25, -0.97, 0.42)], paint(0xe2333f, 0.35), undefined, 0.0115));
      group.add(sheet({ loop: outlineOf(beak.slice(30), { melt: 0.1 })[0], cell: 0.8, lift: 0.013 }, paint(0xc21f30, 0.35)));
      add(group, pebble(berry.r, 1), paint(0xd4263c, 0.3), berry.x, berry.r, berry.z);
      add(group, spike(0.12, 0.14, 5), leafy[1], berry.x, berry.r * 2, berry.z);
      // The eye
      group.add(disc(eye.x, eye.z, 0.85, paint(0x35b6f0), undefined, 0.028));
      add(group, barrel(eye.r, eye.r * 1.05, 0.3, 18), white, eye.x, 0.15, eye.z);
      const pupil = add(group, barrel(0.22, 0.22, 0.06, 14), ink, eye.x, 0.32, eye.z);
      // A tuft at the back of the head, and the branch it sits on
      const tuft = new Faces();
      for (let i = 0; i < 5; i++) tuft.box(-3.35 - (i % 2) * 0.2, -0.1, 3.4 - i * 0.55, 0.85, 0.12, 0.3, -0.5 + i * 0.22);
      group.add(tuft.mesh(black, { castShadow: true }));
      const bough = add(group, barrel(0.17, 0.24, 4.4, 7), MATS.timberDark, -3.3, -0.1, -2.6);
      bough.rotation.set(Math.PI / 2, 0, 0.35);
      ferns(group, [[-2.6, -4.4, 0.9, 0], [-3.3, -1.4, 0.6, 0.05], [4.1, 3.6, 1], [-3.7, 5.4, 0.8]]);
      return (dt, elapsed) => {
        pupil.position.x = eye.x + Math.sin(elapsed * 0.8) * 0.12;
        pupil.position.z = eye.z + Math.cos(elapsed * 0.55) * 0.08;
        pupil.scale.z = elapsed % 4 > 3.85 ? 0.15 : 1;
      };
    },
  });
}

// ============================================================================
// CROC CROSSING: over the bridge, through the crocodile's mouth. Wait until it opens, or squeeze past its nose
// ============================================================================
function createCrocCrossing() {
  const z = 0.4;
  const hinge = { x: -1.75, y: 0.24 };
  const LONG = 2.95;
  const loop = [
    [-1.75, 6.8], [1.75, 6.8], [1.75, -1.5], [3.0, -2.6], [3.3, -3.6], [3.3, -5.6], [2.4, -6.8], [-0.4, -6.8], [-1.75, -5.6],
  ].map(point);
  const jaw = { x: 0, z, halfW: 0, halfD: 0.33, vx: 0, vz: 0, restitution: 0.45, material: 'wood', open: 0 };
  // The jaw is only in the way where it's too low for the ball
  jaw.move = (elapsed) => {
    const t = elapsed % 4.4;
    jaw.open = 0.74 * (t < 2.5 ? 1 : t < 2.75 ? 1 - smooth((t - 2.5) / 0.25) : t < 3.7 ? 0 : smooth((t - 3.7) / 0.7));
    const reach = Math.min(LONG, 0.14 / Math.max(0.01, Math.tan(jaw.open)));
    jaw.halfW = reach / 2;
    jaw.x = hinge.x + reach / 2;
    jaw.vx = t > 2.5 && t < 2.75 ? 0.8 : 0;
  };
  jaw.move(0);
  const wet = (x, zz) => zz > z - 1.35 && zz < z + 1.35;
  return makeHole({
    id: 505,
    tee: { x: 0, z: 5.75 },
    cup: { x: 2.2, z: -5.5 },
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.5 },
    areas: [{ loop }],
    movingBoxes: [jaw],
    circles: [{ x: 1.4, z: -3.5, r: 0.34, restitution: 0.8, material: 'wood' }],
    patches: [{ type: 'bridge', friction: 0.5, covers: wet }],
    decorate(group) {
      const river = [[-6, z - 1.7], [6, z - 1.3], [6, z + 1.7], [-6, z + 1.9]].map(point);
      group.add(sheet({ loop: river, lift: -0.3, cell: 1.5 }, waterMat));
      const planks = new Faces();
      for (let i = 0; i < 9; i++) planks.box(0, 0.002, z - 1.2 + i * 0.3, 3.46, 0.012, 0.26);
      group.add(planks.mesh(MATS.timber));

      const green = paint(0x5c9e3a, 0.85);
      const dark = paint(0x3f7a2c, 0.85);
      const pink = paint(0xf08a8a, 0.8);
      // Lower jaw: flat on the bridge, so the ball rolls over it
      group.add(sheet({ loop: [[-1.75, z - 0.5], [1.05, z - 0.36], [1.3, z], [1.05, z + 0.36], [-1.75, z + 0.5]].map(point), lift: 0.02, cell: 1 }, green));
      group.add(sheet({ loop: [[-1.75, z - 0.3], [0.8, z - 0.2], [0.95, z], [0.8, z + 0.2], [-1.75, z + 0.3]].map(point), lift: 0.028, cell: 1 }, pink));
      // Body and tail, in the river
      add(group, block(1.0, 0.62, 1.05), green, -2.35, 0.12, z);
      const body = add(group, pebble(0.75, 1), green, -3.5, -0.1, z + 0.1);
      body.scale.set(1.25, 0.6, 0.85);
      [[-4.5, 0.3, 0.42], [-4.9, 0.8, 0.32], [-4.95, 1.4, 0.22]].forEach(([x, dz, r]) => (add(group, pebble(r, 1), green, x, -0.12, z + dz).scale.y = 0.6));
      const ridge = new Faces();
      for (let i = 0; i < 6; i++) [-0.16, 0.16].forEach((d) => ridge.box(-2.7 - i * 0.3, 0.2 - (i > 3) * 0.05, z + 0.08 + d, 0.17, 0.22, 0.1));
      group.add(ridge.mesh(dark, { castShadow: true }));
      [-1, 1].forEach((s) => (add(group, block(0.5, 0.16, 0.24), green, -3.1, -0.22, z + s * 0.75).rotation.y = -s * 0.5));

      // Upper jaw, with everything on it
      const snout = new THREE.Group();
      snout.position.set(hinge.x, hinge.y, z);
      add(snout, block(1.5, 0.24, 0.86), green, 0.6, 0.18, 0);
      add(snout, block(1.75, 0.2, 0.66), green, 2.05, 0.16, 0);
      add(snout, block(2.8, 0.04, 0.56), pink, 1.45, 0.05, 0);
      [-1, 1].forEach((s) => {
        add(snout, pebble(0.12, 1), green, 2.75, 0.28, s * 0.17);
        add(snout, pebble(0.22, 1), green, 0.05, 0.36, s * 0.29);
        add(snout, pebble(0.15, 1), paint(0xffd23f, 0.3), 0.1, 0.42, s * 0.34);
        add(snout, pebble(0.075, 0), ink, 0.15, 0.44, s * 0.45);
      });
      const teeth = new Faces();
      for (let i = 0; i < 8; i++) {
        [-1, 1].forEach((s) => {
          const [x, side] = [0.5 + i * 0.32, s * (i < 3 ? 0.4 : 0.3)];
          for (const [a, b] of [[[-0.09, 0], [0.09, 0]], [[-0.09, -0.08 * s], [0.09, -0.08 * s]]]) teeth.tri([x + a[0], 0.07, side + a[1]], [x + b[0], 0.07, side + b[1]], [x, -0.19, side - 0.04 * s], [0, 0, s]);
        });
      }
      const bite = teeth.mesh(new THREE.MeshStandardMaterial({ color: 0xfffaf0, side: THREE.DoubleSide, flatShading: true }));
      snout.add(bite);
      group.add(snout);
      ferns(group, [[-3.4, 4.2, 1.1], [3.4, 3.9, 1.1], [-3.2, -3.6, 1.2], [3.9, -0.95, 0.7]]);
      return (dt, elapsed) => {
        jaw.move(elapsed);
        snout.rotation.z = jaw.open;
      };
    },
  });
}

// ============================================================================
// VINE SWING: two logs hang from the branches and swing across the lane like battering rams
// ============================================================================
function createVineSwing() {
  const HANG = 2.85;
  const logs = [
    patrol({ x: 0, z: 1.7, reach: 1.05, speed: 1.35, halfW: 0.62, halfD: 0.21 }),
    patrol({ x: -0.35, z: -1.9, reach: 1.05, speed: 1.55, phase: 2, halfW: 0.62, halfD: 0.21 }),
  ];
  const [loop] = outlineOf([[0, 7.5, 1.3, 0, 3.4, 1.35], [0, 2.2, 2.2, -0.35, -2.2, 2.2], [-0.35, -2.2, 2.0, 1.5, -5.1, 1.75]], { melt: 0.6 });
  return makeHole({
    id: 506,
    tee: { x: 0, z: 5.75 },
    cup: { x: 1.8, z: -5.4 },
    camera: { yaw: 0.02, pitch: 0.57, dist: 9.5 },
    areas: [{ loop, cell: 0.8, pattern: (x, z) => Math.floor((x * 0.5 + z + 40) / 1.1) % 2 === 0 }],
    movingBoxes: logs,
    decorate(group) {
      const bark = paint(0x7a5230, 0.95);
      const cut = paint(0xe8c08a);
      const vine = paint(0x4f9a3f);
      const trees = new THREE.Group();
      const rams = logs.map(({ x, z }, n) => {
        // Two trees with a branch between them
        [-1, 1].forEach((s) => {
          add(trees, barrel(0.2, 0.34, 3.7, 7), bark, s * 3.5, 1.5, z);
          [[0, 3.5, 0, 0.85], [0.5, 3.15, 0.35, 0.6], [-0.35, 3.2, -0.45, 0.6]].forEach(([dx, y, dz, r], i) => (add(trees, pebble(r, 1), leafy[(i + n) % 2], s * (3.65 + dx), y, z + dz).scale.y = 0.65));
        });
        add(trees, barrel(0.1, 0.13, 7, 6), bark, 0, HANG + 0.25, z).rotation.z = Math.PI / 2;
        const log = new THREE.Group();
        add(log, barrel(0.21, 0.21, 1.2, 10), bark, 0, 0, 0).rotation.z = Math.PI / 2;
        add(log, barrel(0.17, 0.17, 1.25, 10), cut, 0, 0, 0).rotation.z = Math.PI / 2;
        [-0.4, 0.4].forEach((d) => (add(log, barrel(0.235, 0.235, 0.1, 10), vine, d, 0, 0).rotation.z = Math.PI / 2));
        const vines = [-0.4, 0.4].map((d) => {
          const rope = new THREE.Group();
          rope.position.set(x + d, HANG + 0.25, z);
          add(rope, barrel(0.03, 0.03, HANG, 5), vine, 0, -HANG / 2, 0);
          [0.7, 1.4, 2.1].forEach((y, i) => (add(rope, pebble(0.09, 0), vine, i % 2 ? 0.07 : -0.07, -y, 0).scale.y = 0.4));
          group.add(rope);
          return rope;
        });
        group.add(log);
        return { log: fused(log), vines };
      });
      group.add(fused(trees));
      ferns(group, [[-2.6, 5.4, 0.9], [2.8, 4.4, 0.9], [-3.4, -4.6, 1.2], [3.9, -2.7, 1]]);
      return (dt, elapsed) =>
        logs.forEach((l, i) => {
          l.move(elapsed);
          const a = Math.asin((l.x - (i ? -0.35 : 0)) / HANG);
          rams[i].log.position.set(l.x, HANG + 0.25 - Math.cos(a) * HANG, l.z);
          rams[i].vines.forEach((v) => (v.rotation.z = a));
        });
    },
  });
}

// ============================================================================
// TREEHOUSE: from deck to deck down the ramps on the right, or down the slide on the left
// ============================================================================
function createTreehouse() {
  const [TOP, LOW] = [1.35, 0.25];
  const loop = [
    [-2.4, 6.8], [2.0, 6.8], [2.0, 4.0], [2.4, 3.0], [3.3, 2.8], [3.3, 0.9], [2.5, 0.6], [2.5, -1.6], [3.0, -2.4], [3.0, -6.1], [2.4, -6.8], [-2.4, -6.8],
    [-3.0, -6.1], [-3.0, -2.4], [-2.5, -1.8], [-2.5, 3.6],
  ].map(point);
  const gap = [[-0.95, 3.5], [-0.7, 3.8], [0.3, 3.8], [0.6, 3.4], [1.0, 2.2], [1.0, 1.4], [0.5, 0.6], [0.4, -1.6], [0.1, -2.0], [-0.7, -2.0], [-0.95, -1.6]].map(point);
  const porch = (z) => 0.4 * smooth((-3.4 - z) / 1.0); // The deck with the cup lies a little higher again
  const onSlide = (x, z) => x < -0.3 && z < 4.0 && z > -2.2;
  const heightAt = (x, z) => {
    if (x < -0.3) return LOW + (TOP - LOW) * smooth((z + 1.9) / 5.6) + porch(z);
    return LOW + 0.4 * smooth((z - 2.9) / 0.95) + 0.35 * smooth((z - 0.15) / 0.85) + (TOP - LOW - 0.75) * smooth((z + 2.3) / 0.95) + porch(z);
  };
  const stumps = [[1.35, -2.95, 0.34], [1.25, -4.75, 0.38], [-1.5, -5.2, 0.3]].map(([x, z, r]) => ({ x, z, r, restitution: 0.75, material: 'wood', built: true }));
  return makeHole({
    id: 507,
    tee: { x: 0, z: 5.75 },
    cup: { x: 1.4, z: -5.9 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.7 },
    areas: [{ loop, islands: [gap], cell: 0.3 }],
    heightAt,
    circles: stumps,
    patches: [{ type: 'ice', friction: 0.2, covers: onSlide }],
    cliff: [{ to: 0.7, out: 0.17, color: 0x9c6538 }, { to: 0.1, out: 0.1, color: 0x7d4f2c }, { to: -0.5, out: 0.24, color: 0x5f3d22 }],
    decorate(group) {
      // Decks of boards. The ramps between them lie the other way
      group.add(sheet({ loop, islands: [gap], heightAt, cell: 0.3, lift: 0.006 }, paint(0xcf9a62, 0.85)));
      group.add(pattern({ loop, islands: [gap], heightAt, cell: 0.3, lift: 0.012, on: (x, z) => !onSlide(x, z) && Math.floor(z / 0.3 + 40) % 2 === 0 }, paint(0xbb834c, 0.85)));
      const chute = [[-2.5, 3.6], [-0.95, 3.5], [-0.95, -1.6], [-0.7, -2.0], [-2.63, -2.0], [-2.5, -1.8]].map(point);
      group.add(sheet({ loop: chute, heightAt, cell: 0.3, lift: 0.03 }, paint(0xff5a4a, 0.25)));
      group.add(ribbons([-2.36, -1.1].map((x) => ({ line: Array.from({ length: 19 }, (_, i) => ({ x, z: 3.5 - i * 0.3 })), from: () => -0.08, to: () => 0.08 })), paint(0xffd23f, 0.3), heightAt, 0.045));

      const bark = paint(0x7a5230, 0.95);
      const ring = paint(0xe8c08a);
      const trunk = (x, z, r, y) => {
        add(group, barrel(r, r * 1.2, y + 0.5, 9), bark, x, (y - 0.5) / 2, z);
        add(group, barrel(r * 0.85, r * 0.85, 0.04, 12), ring, x, y + 0.01, z);
      };
      trunk(-0.1, 1.4, 0.42, 1.5);
      stumps.forEach(({ x, z, r }) => trunk(x, z, r, heightAt(x, z) + 0.4));
      // The house itself, in the tree behind the cup
      const hut = new THREE.Group();
      hut.position.set(0, 0.3, -8.7);
      add(hut, barrel(0.5, 0.75, 4, 9), bark, 0, 1.2, -0.7);
      add(hut, block(3.4, 0.16, 2), MATS.timberDark, 0, 0.9, 0);
      add(hut, block(2.3, 1.3, 1.4), MATS.timber, 0, 1.6, -0.1);
      add(hut, block(0.55, 0.9, 0.06), ink, -0.35, 1.43, 0.62);
      add(hut, block(0.45, 0.4, 0.06), paint(0xffe58a), 0.6, 1.7, 0.62);
      [-1, 1].forEach((s) => {
        add(hut, block(1.65, 0.13, 1.95), paint(0x3f9a4c), s * 0.68, 2.62, 0).rotation.z = -s * 0.62;
        add(hut, pebble(1.0, 1), leafy[0], s * 1.6, 3.6, -0.9).scale.y = 0.65;
      });
      add(hut, pebble(1.35, 1), leafy[1], 0, 4.0, -0.8).scale.y = 0.6;
      group.add(hut);
      ferns(group, [[-3.6, 1.6, 1.2], [4.1, -0.6, 1.1], [-3.8, -4.4, 1.2], [3.9, 4.9, 1.1]]);
      // Someone looks out of the door
      const { body, head } = monkey();
      body.position.set(0.95, 1.28, -7.95);
      group.add(body);
      return (dt, elapsed) => {
        head.rotation.y = Math.sin(elapsed * 0.9) * 0.6;
      };
    },
  });
}

// ============================================================================
// MONKEY BUSINESS: a monkey's face full of loose coconuts. Two monkeys roll barrels about and knock them on
// ============================================================================
const husk = paint(0x7b4f2e, 0.95);

function coconut({ r }) {
  const nut = new THREE.Group();
  add(nut, pebble(r, 1), husk, 0, r, 0);
  [[-0.05, 0.02], [0.05, 0.02], [0, 0.09]].forEach(([x, up]) => add(nut, pebble(r * 0.17, 0), ink, x, r * 1.3 + up, r * 0.86 - up * 0.6));
  return fused(nut);
}

function createMonkeyBusiness() {
  const ears = [[-3.3, -1.7, 1.05], [3.3, -1.7, 1.05]];
  const head = [0, -1.0, 2.95, 0, -2.7, 2.85];
  const [loop] = outlineOf([[0, 7.5, 1.1, 0, 1, 1.1], head, ...ears], { melt: 0.3 });
  const kegs = [
    patrol({ x: 0, z: 0.35, reach: 1.45, speed: 0.95, halfW: 0.3, halfD: 0.34 }),
    patrol({ x: 0, z: -3.05, reach: 1.7, speed: 1.1, phase: 2.2, halfW: 0.3, halfD: 0.34 }),
  ];
  const spots = [[-0.45, 1.35], [0.5, -0.65], [-1.4, -0.9], [1.7, -1.5], [-0.2, -1.8], [-1.0, -4.1], [0.75, -4.0], [0, -3.75]];
  const hole = makeHole({
    id: 508,
    tee: { x: 0, z: 5.75 },
    cup: { x: 0, z: -4.75 },
    camera: { yaw: 0, pitch: 0.58, dist: 9.4 },
    areas: [{ loop, cell: 0.6 }],
    movingBoxes: kegs,
    stones: spots.map(([x, z]) => ({ x, z, r: 0.2, build: coconut })),
    decorate(group) {
      group.add(sheet({ loop: outlineOf([head, ...ears], { melt: 0.3 })[0], cell: 0.8, lift: 0.01 }, paint(0x8a5636, 0.9)));
      const tan = paint(0xecc396, 0.9);
      group.add(sheet({ loop: outlineOf([[-0.85, -2.6, 1.1], [0.85, -2.6, 1.1], [-0.75, -0.2, 1.25, 0.75, -0.2, 1.25]], { melt: 0.4 })[0], cell: 0.8, lift: 0.016 }, tan));
      ears.forEach(([x, z, r]) => group.add(disc(x * 1.04, z, r - 0.4, tan, undefined, 0.016)));
      [-1, 1].forEach((s) => {
        group.add(disc(s * 0.8, -2.45, 0.42, white, undefined, 0.022), disc(s * 0.72, -2.35, 0.23, ink, undefined, 0.028));
        group.add(disc(s * 0.2, -1.05, 0.1, ink, undefined, 0.024));
      });
      const smile = curve([[-1.25, -0.1], [-0.7, 0.42], [0, 0.6], [0.7, 0.42], [1.25, -0.1]], 14);
      group.add(ribbons([{ line: smile, from: () => -0.06, to: () => 0.06 }], ink, undefined, 0.024));

      const wood = paint(0xc27a3c);
      const hoop = paint(0x4b5563, 0.4);
      const crew = kegs.map((k) => {
        const keg = new THREE.Group();
        add(keg, barrel(0.28, 0.28, 0.66, 12), wood, 0, 0, 0).rotation.x = Math.PI / 2;
        [-0.22, 0.22].forEach((d) => (add(keg, barrel(0.3, 0.3, 0.07, 12), hoop, 0, 0, d).rotation.x = Math.PI / 2));
        add(keg, block(0.12, 0.42, 0.68), MATS.timberDark, 0, 0, 0);
        keg.position.set(0, 0.3, k.z);
        const { body, head: face, arms } = monkey();
        group.add(keg, body);
        return { k, keg, body, face, arms };
      });
      ferns(group, [[-3.3, 4.6, 1.1], [3.3, 4.6, 1.1], [-3.6, -5.2, 1], [3.6, -5.2, 1]]);
      return (dt, elapsed) => {
        crew.forEach(({ k, keg, body, face, arms }, i) => {
          k.move(elapsed);
          keg.position.x = k.x;
          keg.rotation.z = -k.x / 0.3;
          // It stands on top and runs, as in a circus
          body.position.set(k.x, 0.56 + Math.abs(Math.sin(elapsed * 9)) * 0.03, k.z);
          body.rotation.z = -k.vx * 0.08;
          face.rotation.y = Math.sin(elapsed * 1.3 + i) * 0.4;
          arms.forEach((a, n) => (a.rotation.x = Math.sin(elapsed * 9 + n * Math.PI) * 0.7));
        });
        // The barrels knock the coconuts aside
        for (const nut of hole.stones) {
          for (const k of kegs) {
            const dx = nut.x - k.x;
            const dz = nut.z - k.z;
            const [px, pz] = [k.halfW + nut.r - Math.abs(dx), k.halfD + nut.r - Math.abs(dz)];
            if (px <= 0 || pz <= 0) continue;
            if (px < pz) {
              nut.x += Math.sign(dx) * px;
              if (k.vx * dx > 0) nut.vx = k.vx * 1.3;
            } else {
              nut.z += Math.sign(dz) * pz;
            }
          }
        }
      };
    },
  });
  return hole;
}

// ============================================================================
// ROPE BRIDGE: a long, narrow bridge that sways and rolls the ball from side to side. Some of its rope is gone
// ============================================================================
function parrot(color, wing) {
  const bird = new THREE.Group();
  const coat = paint(color);
  add(bird, pebble(0.16, 1), coat, 0, 0.2, 0).scale.y = 1.3;
  add(bird, pebble(0.12, 1), coat, 0, 0.46, 0.03);
  add(bird, spike(0.055, 0.13, 5), paint(0xffc93c), 0, 0.44, 0.17).rotation.x = 2.0;
  add(bird, block(0.09, 0.4, 0.05), paint(wing), 0, -0.1, -0.1).rotation.x = 0.25;
  const wings = [-1, 1].map((s) => add(bird, block(0.05, 0.3, 0.17), paint(wing), s * 0.16, 0.21, -0.01));
  [-1, 1].forEach((s) => add(bird, pebble(0.028, 0), ink, s * 0.09, 0.5, 0.1));
  return { bird, wings };
}

function createRopeBridge() {
  const [near, far, half, HIGH] = [3.9, -3.3, 0.88, 0.95];
  const heightAt = (x, z) => HIGH - (z < near && z > far ? 0.2 * Math.sin((Math.PI * (near - z)) / (near - far)) ** 2 : 0);
  const mouth = (x) => Math.abs(x) < half;
  const lost = { left: [2.4, 1.6], right: [-0.6, -1.3] }; // Where there's no rope
  const ropes = [
    { x: -half, from: near, to: lost.left[0] }, { x: -half, from: lost.left[1], to: far },
    { x: half, from: near, to: lost.right[0] }, { x: half, from: lost.right[1], to: far },
  ];
  // Broken planks, half as wide as the bridge. A quick ball rolls over the gap, a slow one falls in
  const broken = [{ minX: -0.95, maxX: -0.2, minZ: 0, maxZ: 0.6 }, { minX: 0.2, maxX: 0.95, minZ: -2.7, maxZ: -2.1 }];
  const sway = { x: 0, z: 0 };
  return makeHole({
    id: 509,
    tee: { x: 0, z: 5.75 },
    cup: { x: -1.0, z: -5.6 },
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.6 },
    areas: [
      { loop: [[-1.7, 6.8], [1.7, 6.8], [1.7, 4.5], [half, near], [-half, near], [-1.7, 4.5]].map(point), isOpen: (x, z) => z < near + 0.01 && mouth(x) },
      { loop: [[-half, far], [half, far], [2.1, -3.9], [2.3, -5.6], [1.5, -6.9], [-1.5, -6.9], [-2.3, -5.6], [-2.1, -3.9]].map(point), isOpen: (x, z) => z > far - 0.01 && mouth(x) },
      { built: true, loop: [[-half, far - 0.05], [half, far - 0.05], [half, near + 0.05], [-half, near + 0.05]].map(point), islands: broken.map((b) => roundedRect(b.minX, b.maxX, b.minZ, b.maxZ, 0.01)) },
    ],
    heightAt,
    patches: [{ type: 'bridge', friction: 0.55, covers: (x, z) => z < near && z > far, push: () => sway }],
    curbs: ropes.map((r) => ({ x1: r.x, z1: r.from, x2: r.x, z2: r.to, restitution: 0.5 })),
    hazard: () => ({ type: 'water', height: -0.3 }),
    cliff: [{ to: 0.65, out: 0.2, color: 0x8a7350 }, { to: 0.2, out: 0.12, color: 0x74603f }, { to: -0.5, out: 0.3, color: 0x5f5136 }],
    decorate(group) {
      group.add(sheet({ loop: roundedRect(-6, 6, far + 0.4, near - 0.4, 0.3), lift: -0.3, cell: 1.5 }, waterMat));
      const bridge = new THREE.Group();
      bridge.position.y = HIGH;
      const y = (z) => heightAt(0, z) - HIGH;
      const planks = [new Faces(), new Faces()];
      const count = 24;
      const step = (near - far) / count;
      for (let i = 0; i < count; i++) {
        const z = near - (i + 0.5) * step;
        const hole = broken.find((b) => z > b.minZ && z < b.maxZ);
        const [x, wide] = hole ? [hole.minX < -0.5 ? 0.36 : -0.36, 1.12] : [((i * 7) % 3) * 0.03 - 0.03, half * 2 + 0.16];
        planks[i % 2].box(x, y(z) - 0.09, z, wide, 0.095, step - 0.045);
      }
      const [stakes, cord] = [new Faces(), new Faces()];
      for (const { x, from, to } of ropes) {
        const parts = Math.max(1, Math.round((from - to) / 1.2));
        const out = x + Math.sign(x) * 0.07;
        for (let i = 0; i <= parts; i++) {
          const z = from + ((to - from) * i) / parts;
          stakes.box(out, y(z) - 0.12, z, 0.09, 0.62, 0.09);
          if (i === parts) continue;
          // Two ropes that sag a little between the stakes
          for (let k = 0; k < 4; k++) {
            const at = (n) => ({ z: z + (((to - from) / parts) * n) / 4, dip: 0.07 * Math.sin((Math.PI * n) / 4) });
            const [a, b] = [at(k), at(k + 1)];
            for (const h of [0.18, 0.42]) {
              const edge = (e, w, up) => [out + w, y(e.z) + h - e.dip + up, e.z];
              cord.quad(edge(a, -0.025, 0.05), edge(b, -0.025, 0.05), edge(b, 0.025, 0.05), edge(a, 0.025, 0.05), UP);
              for (const w of [-0.025, 0.025]) cord.quad(edge(a, w, 0), edge(b, w, 0), edge(b, w, 0.05), edge(a, w, 0.05), [w, 0, 0]);
            }
          }
        }
      }
      bridge.add(planks[0].mesh(MATS.timber, { castShadow: true }), planks[1].mesh(MATS.timberDark, { castShadow: true }));
      bridge.add(stakes.mesh(MATS.timberDark, { castShadow: true }), cord.mesh(MATS.rope, { castShadow: true }));
      // Ends of the torn rope hang down
      const torn = [[-1, lost.left[0]], [-1, lost.left[1]], [1, lost.right[0]], [1, lost.right[1]]].map(([s, z]) => add(bridge, barrel(0.03, 0.02, 0.6, 5), MATS.rope, s * 1.0, y(z) - 0.05, z));
      group.add(bridge);

      const birds = [[-1.95, 4.9, 0xe2333f, 0x2f7fd6], [2.4, -4.4, 0x2f9fe0, 0xffc93c]].map(([x, z, color, wing], i) => {
        add(group, barrel(0.09, 0.13, 1.9, 6), MATS.timberDark, x, 0.6, z);
        const { bird, wings } = parrot(color, wing);
        bird.position.set(x, 1.6, z);
        bird.rotation.y = i ? -0.5 : 0.5;
        bird.scale.setScalar(1.15);
        group.add(bird);
        return wings;
      });
      ferns(group, [[-2.7, 5.9, 1.2], [2.6, 5.4, 1.2], [-3.0, -4.6, 1.4], [3.1, -6.1, 1.4]]);
      return (dt, elapsed) => {
        const lean = Math.sin(elapsed * 1.5);
        sway.x = 0.84 * lean;
        bridge.rotation.z = -0.055 * lean;
        torn.forEach((t) => (t.rotation.z = 0.35 * Math.sin(elapsed * 1.5 - 0.7)));
        birds.forEach((wings, i) => {
          const flap = (elapsed + i * 1.7) % 3.4 < 0.7 ? Math.abs(Math.sin(elapsed * 13)) : 0;
          wings.forEach((w, n) => (w.rotation.z = (n ? 1 : -1) * flap * 1.1));
        });
      };
    },
  });
}

// ============================================================================
// WATERFALL: the water that comes down on the left rushes across the ford. Aim well upstream
// ============================================================================
function createWaterfall() {
  const [loop] = outlineOf([[0.3, 7.5, 1.3, 0.3, 3.5, 1.3], [-0.9, 0.7, 2.05, 1.3, 0.3, 2.15], [0.3, 0, 1.6, 0, -4.3, 2.0], [0, -4.4, 2.2, -0.9, -4.7, 2.1]], { melt: 0.7 });
  const [from, to] = [2.3, -1.5];
  const inFord = (x, z) => z < from + 0.12 * Math.sin(x * 2.1) && z > to + 0.12 * Math.sin(x * 1.7 + 1);
  const rocks = [{ x: 0.55, z: 0.95, r: 0.36 }, { x: -0.95, z: -0.55, r: 0.3 }].map((c) => ({ ...c, restitution: 0.7, material: 'stone', built: true }));
  return makeHole({
    id: 510,
    tee: { x: 0.3, z: 5.75 },
    cup: { x: -1.5, z: -5.2 },
    camera: { yaw: 0.04, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.7 }],
    circles: rocks,
    patches: [{ type: 'fairway', friction: 0.7, covers: inFord, push: () => ({ x: 4.4, z: 0 }) }],
    decorate(group) {
      const ford = loop.filter((p) => p.z < from - 0.1 && p.z > to + 0.1);
      const edge = (z) => Array.from({ length: 11 }, (_, i) => {
        const reach = loop.filter((p) => Math.abs(p.z - z) < 0.45).map((p) => p.x);
        const [a, b] = [Math.min(...reach) + 0.04, Math.max(...reach) - 0.04];
        const x = a + ((b - a) * i) / 10;
        return { x, z: z + 0.12 * Math.sin(x * (z > 0 ? 2.1 : 1.7) + (z > 0 ? 0 : 1)) };
      });
      const left = ford.filter((p) => p.x < 0).sort((a, b) => b.z - a.z);
      const right = ford.filter((p) => p.x > 0).sort((a, b) => a.z - b.z);
      group.add(sheet({ loop: [...edge(from).reverse(), ...left, ...edge(to), ...right], cell: 0.8, lift: 0.02 }, waterMat));

      // The cliff, with the water coming over it
      const cliff = new Faces();
      [[-4.2, 0.45, 1.5, 2.5, 2.7], [-4.3, 2.3, 1.3, 1.9, 1.3], [-4.3, -1.5, 1.4, 2.1, 1.4], [-3.85, 1.95, 0.8, 1.1, 0.8], [-3.95, -1.25, 0.8, 1.35, 0.9]].forEach(([x, z, w, h, d], i) =>
        cliff.box(x, -0.4, z, w, h, d, i * 0.05 - 0.1)
      );
      group.add(cliff.mesh(MATS.stone, { castShadow: true }));
      const moss = new Faces();
      [[-4.2, 2.1, 0.45, 1.56, 2.76], [-4.3, 1.5, 2.3, 1.36, 1.36], [-4.3, 1.7, -1.5, 1.46, 1.46]].forEach(([x, y, z, w, d], i) => moss.box(x, y, z, w, 0.1, d, i * 0.05 - 0.1));
      group.add(moss.mesh(leafy[1], { castShadow: true }));
      add(group, block(1.3, 0.08, 1.5), waterMat, -4.0, 2.2, 0.45);
      const fall = add(group, block(0.14, 2.3, 1.5), waterMat, -3.36, 1.1, 0.45);
      fall.rotation.z = 0.06;
      const foam = new THREE.MeshBasicMaterial({ color: 0xe8fbff });
      const drops = Array.from({ length: 12 }, (_, i) => add(group, block(0.05, 0.5, 0.08), foam, -3.26, 1, -0.2 + ((i * 5) % 12) * 0.118));
      const spray = Array.from({ length: 7 }, (_, i) => add(group, pebble(0.19, 0), foam, -3.15, 0.1, -0.25 + i * 0.23));
      const waves = Array.from({ length: 16 }, () => add(group, block(0.45, 0.02, 0.06), foam, 0, 0.035, 0));
      [...drops, ...spray, ...waves].forEach((d) => (d.castShadow = false));
      rocks.forEach(({ x, z, r }, i) => {
        const rock = add(group, pebble(r * 1.1, 1), MATS.stone, x, 0.12, z);
        rock.scale.y = 0.85;
        rock.rotation.y = i * 2;
        add(group, pebble(r * 0.7, 0), leafy[0], x, 0.3 + r * 0.25, z).scale.y = 0.4;
      });
      // On the right it runs off under the rail
      group.add(sheet({ loop: [[3.55, 1.6], [6.5, 2.2], [6.5, -1.5], [3.5, -1.0]].map(point), lift: -0.28, cell: 1.5 }, waterMat));
      ferns(group, [[-4.2, 0.0, 0.7, 2.1], [-3.2, 4.0, 1.2], [3.2, 4.3, 1.1], [3.2, -4.4, 1.2], [-3.9, -4.0, 1.1]]);
      return (dt, elapsed) => {
        drops.forEach((d, i) => (d.position.y = 2.1 - ((elapsed * 2.6 + i * 0.73) % 2.1)));
        spray.forEach((d, i) => d.scale.setScalar(0.7 + 0.45 * Math.sin(elapsed * 7 + i * 1.9)));
        waves.forEach((w, i) => {
          const z = to + 0.45 + ((i * 7) % 16) * 0.19;
          const t = (elapsed * 0.45 + i * 0.377) % 1;
          const wide = 5.3 - Math.abs(z - 0.4) * 0.75;
          w.position.set(0.2 - wide / 2 + t * wide, 0.035, z);
          w.scale.setScalar(Math.min(1, t * 8, (1 - t) * 8) + 0.01);
        });
      };
    },
  });
}

// ============================================================================
// STEPPING STONES: every stone has its own height. The ball climbs a small step and bounces off a big one
// ============================================================================
function createSteppingStones() {
  const [near, far, half, TOP] = [3.7, -3.7, 2.5, 0.95];
  // [x, z, height]. The way up starts on the left or the right, and ends at the back on the right
  const stones = [
    [-1.65, 2.95, 0.3], [0.1, 3.05, 0.55], [1.75, 2.85, 0.32],
    [-1.75, 1.45, 0.42], [-0.15, 1.4, 0.48], [1.6, 1.25, 0.48],
    [-1.6, -0.2, 0.84], [0.15, -0.2, 0.62], [1.75, -0.3, 0.76],
    [-1.75, -1.65, 1.14], [-0.05, -1.8, 0.98], [1.6, -1.75, 0.8],
    [-1.6, -3.1, 1.2], [0.25, -3.1, 0.86], [1.75, -3.15, 0.84],
  ];
  // The edges of small steps are worn, so a fast ball rolls up them instead of taking off
  const heightAt = (x, z) => {
    if (z > near - 1e-6) return 0.15;
    if (z < far + 1e-6) return TOP;
    const away = stones.map(([sx, sz]) => Math.hypot(x - sx, z - sz));
    const least = Math.min(...away);
    const mine = stones[away.indexOf(least)][2];
    let [sum, share] = [0, 0];
    stones.forEach(([, , y], i) => {
      const part = Math.abs(y - mine) > 0.2 ? 0 : Math.max(0, 1 - (away[i] - least) / 0.5);
      sum += y * part;
      share += part;
    });
    const y = sum / share;
    const [gap, next] = z > 0 ? [near - z, 0.15] : [z - far, TOP];
    return Math.abs(next - y) > 0.2 ? y : next + (y - next) * smooth(gap / 0.45);
  };
  // The shape of a stone: what's nearer to its middle than to any other
  const shapeOf = (stone) => {
    let shape = [[-half, far], [half, far], [half, near], [-half, near]].map(point);
    for (const other of stones) {
      if (other === stone) continue;
      const [nx, nz] = [other[0] - stone[0], other[1] - stone[1]];
      const [mx, mz] = [(other[0] + stone[0]) / 2, (other[1] + stone[1]) / 2];
      const side = (p) => (p.x - mx) * nx + (p.z - mz) * nz;
      shape = shape.flatMap((p, i) => {
        const q = shape[(i + 1) % shape.length];
        const [a, b] = [side(p), side(q)];
        const cut = { x: p.x + ((q.x - p.x) * a) / (a - b), z: p.z + ((q.z - p.z) * a) / (a - b) };
        return [...(a <= 0 ? [p] : []), ...(a <= 0 !== b <= 0 ? [cut] : [])];
      });
    }
    return shape;
  };
  const sides = [-1, 1].map((s) => ({ x1: s * half, z1: near, x2: s * half, z2: far, material: 'stone' }));
  return makeHole({
    id: 511,
    tee: { x: 0, z: 5.75 },
    cup: { x: -1.1, z: -5.5 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.7 },
    areas: [
      { loop: [[-1.5, 6.8], [1.5, 6.8], [1.7, 5.2], [half, 4.5], [half, near], [-half, near], [-half, 4.5], [-1.7, 5.2]].map(point), isOpen: (x, z) => z < near + 0.01 },
      { loop: [[-half, far], [half, far], [half, -5.9], [1.5, -6.9], [-1.5, -6.9], [-half, -5.9]].map(point), isOpen: (x, z) => z > far - 0.01 },
      { built: true, loop: [[-half, far - 0.02], [half, far - 0.02], [half, near + 0.02], [-half, near + 0.02]].map(point) },
    ],
    heightAt,
    terraced: true,
    curbs: sides,
    decorate(group) {
      group.add(sheet({ loop: circle(0, 0, 6, 24), lift: -0.28, cell: 1.5 }, waterMat));
      const slabs = new Faces();
      const low = new THREE.Color(0x6f7f78);
      const high = new THREE.Color(0xe6dfc4);
      stones.forEach((stone) => {
        const shape = shapeOf(stone);
        const [x, z, y] = stone;
        const pulled = shape.map((p) => ({ x: x + (p.x - x) * 0.965, z: z + (p.z - z) * 0.965 }));
        const tone = low.clone().lerp(high, (y - 0.3) / 0.9);
        pulled.forEach((p, i) => {
          const q = pulled[(i + 1) % pulled.length];
          slabs.color(tone).tri([x, y, z], [p.x, y, p.z], [q.x, y, q.z], UP);
          slabs.color(tone.clone().multiplyScalar(0.55)).quad([p.x, y, p.z], [q.x, y, q.z], [q.x, -0.4, q.z], [p.x, -0.4, p.z], [(p.x + q.x) / 2 - x, 0, (p.z + q.z) / 2 - z]);
        });
      });
      group.add(slabs.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }), { colored: true }));
      // Walls of rough blocks along both sides
      const wall = new Faces();
      for (let i = 0; i < 15; i++) {
        const z = near - 0.25 - i * 0.493;
        [-1, 1].forEach((s) => wall.box(s * (half + 0.17), -0.4, z, 0.34, heightAt(s * (half - 0.1), z) + 0.62 + ((i * 5) % 3) * 0.05, 0.47));
      }
      group.add(wall.mesh(MATS.stone, { castShadow: true }));
      // Moss and small flowers on the stones that lead up
      const moss = new Faces();
      stones.forEach(([x, z, y], i) => {
        for (let k = 0; k < 3; k++) moss.box(x + Math.cos(i * 2 + k * 2.1) * 0.55, y, z + Math.sin(i * 2 + k * 2.1) * 0.5, 0.16, 0.012, 0.12, i + k);
      });
      group.add(moss.mesh(leafy[1]));
      ferns(group, [[-3.7, 4.2, 1.2], [3.7, 3.9, 1.2], [-3.8, -1.2, 1.2], [3.9, -3.2, 1.3], [-3.2, -6.2, 1.1]]);
      // A dragonfly over the water
      const fly = new THREE.Group();
      add(fly, barrel(0.035, 0.05, 0.5, 6), paint(0x1fb6a8, 0.3), 0, 0, 0).rotation.x = Math.PI / 2;
      const wings = [-1, 1].map((s) => add(fly, block(0.42, 0.015, 0.13), white, s * 0.24, 0.04, -0.06));
      group.add(fly);
      return (dt, elapsed) => {
        fly.position.set(3.5 + Math.sin(elapsed * 0.9) * 0.4, 0.8 + Math.sin(elapsed * 1.7) * 0.2, 1.2 + Math.sin(elapsed * 0.5) * 2.4);
        fly.rotation.y = Math.cos(elapsed * 0.5) > 0 ? 0 : Math.PI;
        wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(elapsed * 40) * 0.5));
      };
    },
  });
}

// ============================================================================
// TIGER STRIPES: the black stripes are slick and the orange ones slow, on a bend that leans the wrong way
// ============================================================================
function createTigerStripes() {
  const line = curve([[0, 6.8], [0.4, 4.3], [2.0, 2.2], [2.1, -0.2], [0.2, -2.0], [-1.7, -3.4], [-1.9, -6.2]], 28);
  const half = (t) => 1.2 + 0.1 * Math.sin(Math.PI * t);
  const loop = thinned(laneLoop(line, half));
  const COUNT = 10;
  // Stripes bend back at the sides of the lane, like the ones on a tiger
  const phase = (t, off) => t * COUNT + Math.abs(off) * 0.45;
  const isBlack = (t, off) => t > 0.14 && t < 0.84 && phase(t, off) % 1 < 0.42;
  const heightAt = (x, z) => {
    const { t, off } = besideLine(line, x, z);
    const lean = Math.sin(((t - 0.14) / 0.66) * Math.PI * 2) * smooth((t - 0.14) / 0.12) * smooth((0.8 - t) / 0.12);
    return 0.2 - 0.085 * off * (t > 0.14 && t < 0.8 ? lean : 0);
  };
  const paws = [[1.75, 1.35], [0.75, -1.9]].map(([x, z]) => ({ x, z, r: 0.3, restitution: 0.6, material: 'wood', built: true }));
  return makeHole({
    id: 512,
    tee: { x: 0.1, z: 5.75 },
    cup: { x: -1.85, z: -5.5 },
    camera: { yaw: 0.02, pitch: 0.58, dist: 9.6 },
    areas: [{ loop, cell: 0.35 }],
    heightAt,
    friction: 3.2,
    circles: paws,
    patches: [{ type: 'ice', friction: 0.14, covers: (x, z) => { const { t, off } = besideLine(line, x, z); return isBlack(t, off); } }],
    decorate(group) {
      group.add(sheet({ loop, heightAt, cell: 0.35, lift: 0.012 }, paint(0xf58a1f, 0.85)));
      // The place that's t along the line and off beside it
      const spot = (t, k) => {
        const n = Math.max(0, Math.min(line.length - 2, Math.floor(t * (line.length - 1))));
        const f = t * (line.length - 1) - n;
        const [a, b] = [line[n], line[n + 1]];
        const [p, q] = [line[Math.max(0, n - 1)], line[Math.min(line.length - 1, n + 2)]];
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        const off = k * half(t) * 0.99;
        return { x: a.x + (b.x - a.x) * f - ((q.z - p.z) / len) * off, z: a.z + (b.z - a.z) * f + ((q.x - p.x) / len) * off };
      };
      const stripes = new Faces();
      for (let n = 2; n < COUNT; n++) {
        const at = (share, k) => {
          const t = (n + share - Math.abs(k) * half(n / COUNT) * 0.45) / COUNT;
          const p = spot(Math.max(0.14, Math.min(0.84, t)), k);
          return [p.x, heightAt(p.x, p.z) + 0.034, p.z];
        };
        for (let i = -8; i < 8; i++) for (const s of [0, 0.21]) stripes.quad(at(s, i / 8), at(s, (i + 1) / 8), at(s + 0.21, (i + 1) / 8), at(s + 0.21, i / 8), UP);
      }
      group.add(stripes.mesh(paint(0x1d2028, 0.2)));

      // Two of its paws are in the way
      const pads = paint(0xf0a8a0);
      paws.forEach(({ x, z, r }) => {
        const y = heightAt(x, z);
        add(group, pebble(r, 1), paint(0x8a4a16), x, y + 0.1, z).scale.y = 0.85;
        for (let i = 0; i < 4; i++) add(group, pebble(0.1, 0), pads, x + (i - 1.5) * 0.15, y + 0.3 - Math.abs(i - 1.5) * 0.05, z + 0.14 - Math.abs(i - 1.5) * 0.06);
      });

      // The tiger lies beside its lane
      const tiger = new THREE.Group();
      tiger.position.set(-3.0, -0.35, 1.5);
      tiger.rotation.y = 0.35;
      const coat = paint(0xf58a1f, 0.9);
      const body = add(tiger, pebble(0.62, 1), coat, 0, 0.42, -0.85);
      body.scale.set(0.85, 0.75, 1.5);
      const bands = new Faces();
      for (let i = 0; i < 4; i++) bands.box(0, 0.82 - Math.abs(i - 1.5) * 0.05, -0.3 - i * 0.34, 0.6, 0.08, 0.12);
      tiger.add(bands.mesh(ink));
      const head = new THREE.Group();
      head.position.set(0, 0.62, 0.32);
      add(head, pebble(0.42, 1), coat, 0, 0, 0).scale.y = 0.9;
      [-1, 1].forEach((s) => {
        add(head, pebble(0.15, 1), white, s * 0.13, -0.15, 0.32);
        add(head, pebble(0.13, 0), coat, s * 0.3, 0.34, 0);
        add(head, pebble(0.05, 0), ink, s * 0.17, 0.07, 0.36);
        [0, 0.16].forEach((y) => add(head, block(0.16, 0.05, 0.1), ink, s * 0.38, 0.0 + y, 0.16));
        add(tiger, pebble(0.17, 1), coat, s * 0.3, 0.14, 0.75).scale.z = 1.7;
      });
      add(head, pebble(0.07, 0), paint(0xf08a8a), 0, -0.06, 0.43);
      [-0.08, 0.08].forEach((x) => add(head, block(0.05, 0.14, 0.05), ink, x, 0.32, 0.22));
      tiger.add(head);
      const tail = Array.from({ length: 6 }, (_, i) => add(tiger, pebble(0.12, 0), i % 2 ? ink : coat, 0, 0.2, -1.8 - i * 0.17));
      fused(head);
      group.add(tiger);
      ferns(group, [[-3.7, 4.6, 1.1], [3.8, 5.2, 1.1], [3.0, -4.0, 1.4], [-4.0, -0.9, 0.9]]);
      return (dt, elapsed) => {
        head.rotation.x = 0.12 + Math.sin(elapsed * 1.2) * 0.06;
        body.scale.y = 0.75 + Math.sin(elapsed * 1.2) * 0.025;
        tail.forEach((part, i) => (part.position.x = Math.sin(elapsed * 1.6 - i * 0.35) * 0.09 * i));
      };
    },
  });
}

// ============================================================================
// ROLLING BOULDER: a sunken passage where a stone ball rolls up and down. Wait in a niche, or slip by along the wall
// ============================================================================
function createRollingBoulder() {
  const HIGH = 0.6;
  const wide = 1.08;
  const [front, back] = [3.0, -3.3]; // Where the passage begins and ends
  const RAMP = 1.15;
  const heightAt = (x, z) => HIGH * (smooth((z - front) / RAMP) + smooth((back - z) / RAMP));
  const loop = [
    [-1.4, 6.8], [1.4, 6.8], [1.4, 4.4], [wide, 4.0], [wide, 1.75], [2.35, 1.5], [2.35, 0.2], [wide, -0.05], [wide, -4.4],
    [3.0, -4.75], [3.2, -5.9], [2.5, -6.95], [-0.7, -6.95], [-wide, -6.4], [-wide, -2.15], [-2.35, -1.9], [-2.35, -0.6], [-wide, -0.35], [-wide, 4.0], [-1.4, 4.4],
  ].map(point);
  const ball = { x: 0, z: 0, r: 0.62, vx: 0, vz: 0, restitution: 0.45, material: 'stone', built: true };
  const [middle, reach, speed] = [-0.2, 2.35, 0.85];
  ball.move = (elapsed) => {
    ball.z = middle + Math.sin(elapsed * speed) * reach;
    ball.vz = Math.cos(elapsed * speed) * reach * speed;
  };
  ball.move(0);
  return makeHole({
    id: 513,
    tee: { x: 0, z: 5.75 },
    cup: { x: 2.2, z: -5.8 },
    camera: { yaw: 0, pitch: 0.6, dist: 9.7 },
    areas: [{ loop, cell: 0.3 }],
    heightAt,
    circles: [ball],
    decorate(group) {
      const inside = loop.filter((p) => p.z < front + 0.2 && p.z > back - 0.2);
      const rightSide = inside.filter((p) => p.x > 0);
      const leftSide = inside.filter((p) => p.x < 0);
      const floor = [{ x: wide, z: front }, ...rightSide, { x: wide, z: back }, { x: -wide, z: back }, ...leftSide, { x: -wide, z: front }];
      group.add(sheet({ loop: floor, cell: 1, lift: 0.012 }, paint(0xb9ab8a, 0.95)));
      const joints = new Faces();
      for (let z = front - 0.35; z > back; z -= 0.7) joints.box(0, 0.013, z, wide * 2, 0.008, 0.05);
      for (let i = 0; i < 9; i++) joints.box(i % 2 ? 0.4 : -0.35, 0.013, front - 0.7 - i * 0.7, 0.05, 0.008, 0.66);
      group.add(joints.mesh(paint(0x8f8468, 0.95)));

      // High walls of cut stone stand along the passage
      const wall = new Faces();
      const moss = new Faces();
      let n = 0;
      loop.forEach((a, i) => {
        const b = loop[(i + 1) % loop.length];
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const len = Math.hypot(dx, dz);
        const parts = Math.max(1, Math.round(len / 0.62));
        for (let k = 0; k < parts; k++) {
          const t = (k + 0.5) / parts;
          const [x, z] = [a.x + dx * t + (dz / len) * -0.4, a.z + dz * t + (dx / len) * 0.4];
          if (z > front + 0.7 || z < back - 0.7) continue;
          const [turn, tall] = [Math.atan2(-dz, dx), 1.05 + ((n * 7) % 4) * 0.06];
          wall.box(x, -0.4, z, len / parts - 0.02, tall, 0.4, turn);
          if (n++ % 3 === 0) moss.box(x, -0.4 + tall, z, len / parts - 0.1, 0.05, 0.36, turn);
        }
      });
      group.add(wall.mesh(MATS.stone, { castShadow: true }), moss.mesh(leafy[1]));

      // The boulder, with a face cut in it
      const boulder = new THREE.Group();
      add(boulder, new THREE.IcosahedronGeometry(ball.r, 2), paint(0x9b8f76, 0.95), 0, 0, 0);
      const cut = paint(0x5f5644, 0.95);
      for (const s of [1, -1]) {
        const face = new THREE.Group();
        face.rotation.x = s > 0 ? 0 : Math.PI;
        [-0.2, 0.2].forEach((x) => add(face, block(0.17, 0.13, 0.14), cut, x, 0.14, 0.54));
        add(face, block(0.44, 0.1, 0.14), cut, 0, -0.17, 0.55);
        add(face, block(0.09, 0.16, 0.14), cut, 0, -0.01, 0.59);
        boulder.add(face);
      }
      group.add(boulder);
      const skull = new THREE.Group();
      add(skull, pebble(0.2, 1), white, 0, 0.2, 0);
      add(skull, block(0.2, 0.14, 0.16), white, 0, 0.06, 0.08);
      [-0.08, 0.08].forEach((x) => add(skull, pebble(0.055, 0), ink, x, 0.2, 0.17));
      skull.position.set(-2.4, 0.6, 5.2);
      add(group, block(0.7, 1.0, 0.7), MATS.stone, -2.4, 0.1, 5.2);
      group.add(skull);
      ferns(group, [[-3.3, 3.3, 1.2], [3.4, 3.2, 1.3], [-3.7, -2.9, 1.2], [3.6, -2.4, 1.2], [-2.5, -6.0, 1.2]]);
      return (dt, elapsed) => {
        ball.move(elapsed);
        boulder.position.set(ball.x, heightAt(0, ball.z) + ball.r, ball.z);
        boulder.rotation.x = (ball.z - middle) / ball.r;
      };
    },
  });
}

// ============================================================================
// SNAKE PIT: two long snakes go round and round in a sunken arena. Cross behind their tails
// ============================================================================
function createSnakePit() {
  const RIM = 0.45;
  const [loop] = outlineOf([[0, 7.5, 1.15, 0, 3, 1.15], [0, -1.0, 3.85], [0, -5.4, 1.45]], { melt: 0.4 });
  const heightAt = (x, z) => RIM * (smooth((z - 2.7) / 1.1) + smooth((-4.05 - z) / 0.9));
  const snakes = [
    { x: 0, z: 0.75, rx: 2.3, rz: 0.95, spin: 0.62, start: 0.4, color: 0x3fae55, dark: 0xffd23f },
    { x: 0, z: -2.35, rx: 2.3, rz: 0.95, spin: -0.72, start: 2.6, color: 0xd9483b, dark: 0x262c3a },
  ].map((s) => ({ ...s, parts: Array.from({ length: 13 }, (_, i) => ({ x: 0, z: 0, vx: 0, vz: 0, r: i ? 0.2 - i * 0.008 : 0.23, restitution: 0.5, material: 'wood', built: true })) }));
  // Where the part at `a` radians is. The body winds from side to side as it goes
  const path = (s, a) => {
    const out = 1 + 0.07 * Math.sin(a * 7);
    return { x: s.x + Math.cos(a) * s.rx * out, z: s.z + Math.sin(a) * s.rz * out };
  };
  const crawl = (elapsed) => {
    for (const s of snakes) {
      let a = s.start + elapsed * s.spin;
      s.parts.forEach((part) => {
        const now = path(s, a);
        const soon = path(s, a + s.spin * 0.02);
        Object.assign(part, now, { vx: (soon.x - now.x) / 0.02, vz: (soon.z - now.z) / 0.02 });
        // Each part is the same distance behind the one before it
        a -= Math.sign(s.spin) * (0.3 / Math.hypot(Math.sin(a) * s.rx, Math.cos(a) * s.rz));
      });
    }
  };
  crawl(0);
  const pillars = [[-2.95, -0.85], [2.95, -0.85], [0, -0.85]].map(([x, z]) => ({ x, z, r: 0.3, restitution: 0.75, material: 'stone', built: true }));
  const parts = snakes.flatMap((s) => s.parts);
  parts.forEach((p) => (p.move = () => {}));
  return makeHole({
    id: 514,
    tee: { x: 0, z: 5.75 },
    cup: { x: 0.35, z: -5.75 },
    camera: { yaw: 0, pitch: 0.6, dist: 9.6 },
    areas: [{ loop, cell: 0.35 }],
    heightAt,
    circles: [...parts, ...pillars],
    decorate(group) {
      const pit = loop.filter((p) => p.z < 2.6 && p.z > -4.05);
      group.add(sheet({ loop: pit, cell: 0.9, lift: 0.012 }, paint(0xdcc08a, 0.95)));
      const tiles = new Faces();
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        const at = (d, w) => [Math.cos(a + w) * d, 0.024, -0.85 + Math.sin(a + w) * d * 0.86];
        tiles.quad(at(3.2, 0), at(3.45, 0.09), at(3.2, 0.18), at(2.95, 0.09), UP);
        if (i % 2) tiles.quad(at(0.95, 0), at(1.15, 0.16), at(0.95, 0.32), at(0.75, 0.16), UP);
      }
      group.add(tiles.mesh(paint(0xb98a4e, 0.95)));
      const still = new THREE.Group();
      pillars.forEach(({ x, z, r }, i) => {
        add(still, barrel(r, r * 1.05, 0.7 - i * 0.1, 9), MATS.stone, x, 0.33 - i * 0.05, z);
        add(still, barrel(r * 0.7, r * 0.95, 0.12, 7), leafy[1], x, 0.72 - i * 0.1, z);
      });
      const bodies = snakes.map(({ parts: links, color, dark }) => {
        const [coat, band] = [paint(color, 0.55), paint(dark, 0.55)];
        const links3d = links.map(({ r }, i) => {
          const link = add(group, new THREE.IcosahedronGeometry(i ? r * 1.08 : r * 1.15, 1), i % 3 === 2 ? band : coat, 0, r, 0);
          if (i) return link;
          [-1, 1].forEach((s) => {
            add(link, pebble(0.075, 1), white, s * 0.13, 0.15, 0.13);
            add(link, pebble(0.04, 0), ink, s * 0.14, 0.17, 0.19);
          });
          return link;
        });
        const tongue = add(links3d[0], block(0.04, 0.02, 0.3), paint(0xe2333f), 0, 0, 0.34);
        return { links, links3d, tongue };
      });
      // Pots the snakes came out of
      [[-3.5, 3.6, 0xb5562f], [3.5, 3.7, 0x2f7f8f]].forEach(([x, z, color]) => {
        const clay = paint(color, 0.8);
        add(still, barrel(0.36, 0.52, 0.5, 10), clay, x, -0.1, z);
        add(still, barrel(0.52, 0.26, 0.45, 10), clay, x, -0.55 + 0.02, z);
        add(still, barrel(0.3, 0.26, 0.16, 10), paint(0xffd23f, 0.6), x, 0.22, z);
      });
      group.add(fused(still));
      ferns(group, [[-2.6, 5.4, 1], [2.7, 5.5, 1], [-3.2, -5.2, 1.3], [3.2, -5.4, 1.3]]);
      return (dt, elapsed) => {
        crawl(elapsed);
        for (const { links, links3d, tongue } of bodies) {
          links3d.forEach((link, i) => {
            link.position.set(links[i].x, links[i].r, links[i].z);
            link.rotation.y = Math.atan2(links[i].vx, links[i].vz);
            link.scale.z = i ? 1.35 : 1.2;
          });
          tongue.visible = elapsed % 1.6 < 0.5;
        }
      };
    },
  });
}

// ============================================================================
// LOST TEMPLE: up the terraces of the pyramid by its ramps, through the sliding stone door, to the altar
// ============================================================================
function createLostTemple() {
  const levels = [0, 0.3, 0.6, 0.9];
  const ramps = [[3.55, 2.3], [0.55, -0.7], [-2.35, -3.6]]; // From the foot of each ramp to its top
  const heightAt = (x, z) => ramps.reduce((y, [foot, top], i) => y + (levels[i + 1] - levels[i]) * smooth((foot - z) / (foot - top)), 0);
  const [[f1, t1], [f2, t2], [f3, t3]] = ramps;
  // The slopes between the ramps are cut out of the ground. The first ramp is on the left, or there's a
  // narrow one on the right; the second is on the right and the third in the middle
  const loop = [
    [-1.5, 6.8], [1.5, 6.8], [1.7, 5.4], [3.5, 5.0], [3.5, f2], [3.2, f2], [3.2, t2], [3.0, t2], [3.0, f3], [1, f3], [1, t3], [2.8, t3], [2.8, -6.2], [2.1, -6.95],
    [-2.1, -6.95], [-2.8, -6.2], [-2.8, t3], [-1, t3], [-1, f3], [-3.0, f3], [-3.0, t2], [1.05, t2], [1.05, f2], [-3.5, f2], [-3.5, 5.0], [-1.7, 5.4],
  ].map(point);
  const slope = [[-1.7, t1], [2.1, t1], [2.1, f1], [-1.7, f1]].map(point);
  const door = { x: 0, z: t3 - 0.16, halfW: 1.04, halfD: 0.15, vx: 0, vz: 0, restitution: 0.5, material: 'stone' };
  // Shut, then aside to the right, and back again
  door.move = (elapsed) => {
    const at = (time) => {
      const t = time % 5;
      return 1.3 * (smooth((t - 0.7) / 0.5) - smooth((t - 4.5) / 0.5));
    };
    door.x = at(elapsed);
    door.vx = (at(elapsed + 0.01) - at(elapsed)) / 0.01;
  };
  door.move(0);
  return makeHole({
    id: 515,
    tee: { x: 0, z: 5.9 },
    cup: { x: -1.55, z: -5.6 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.8 },
    areas: [{ loop, islands: [slope], cell: 0.33 }],
    heightAt,
    movingBoxes: [door],
    cliff: [{ to: 0.6, out: 0.2, color: 0xb3a68a }, { to: 0.25, out: 0.14, color: 0x968a70 }, { to: -0.5, out: 0.3, color: 0x7c7560 }],
    decorate(group) {
      const floor = [paint(0xc9bd9c, 0.95), paint(0xb5a988, 0.95)];
      const paved = { loop: loop.map((p) => ({ x: p.x, z: Math.min(p.z, 4.6) })).filter((p, i, all) => all.findIndex((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.01) === i), islands: [slope], heightAt, cell: 0.33 };
      group.add(sheet({ ...paved, lift: 0.006 }, floor[0]));
      group.add(pattern({ ...paved, lift: 0.012, on: (x, z) => (Math.floor(x / 0.66 + 20) + Math.floor(z / 0.66 + 20)) % 2 === 0 }, floor[1]));

      // Steps fill the slopes that the ball can't use, with a carved face in the middle of each
      const steps = new Faces();
      const stairs = (minX, maxX, [foot, top], i) => {
        for (let k = 0; k < 4; k++) {
          const deep = (foot - top - 0.32) / 4;
          steps.box((minX + maxX) / 2, -0.4, foot - 0.16 - (k + 0.5) * deep, maxX - minX - 0.32, 0.4 + levels[i] + 0.06 + (k + 1) * 0.07, deep);
        }
      };
      stairs(-1.7, 2.1, ramps[0], 0);
      stairs(-3.4, 1.05, ramps[1], 1);
      stairs(-3.2, -1, ramps[2], 2);
      stairs(1, 3.2, ramps[2], 2);
      group.add(steps.mesh(MATS.stone, { castShadow: true }));
      const carved = paint(0x5d6b5e, 0.9);
      [[0.2, f1 - 0.5, 0.17], [-1.0, f2 - 0.5, 0.47], [-1.95, f3 - 0.5, 0.77], [1.95, f3 - 0.5, 0.77]].forEach(([x, z, y]) => {
        add(group, block(0.62, 0.34, 0.5), carved, x, y, z);
        [-0.16, 0.16].forEach((d) => add(group, block(0.13, 0.1, 0.05), paint(0xffd23f, 0.35), x + d, y + 0.05, z + 0.26));
        add(group, block(0.34, 0.06, 0.05), ink, x, y - 0.1, z + 0.26);
      });

      // The stone door, with a golden sun on it
      const gold = paint(0xffc93c, 0.3);
      const slab = new THREE.Group();
      add(slab, block(2.08, 0.66, 0.28), carved, 0, 0.35, 0);
      add(slab, barrel(0.2, 0.2, 0.05, 12), gold, 0, 0.37, 0.15).rotation.x = Math.PI / 2;
      for (let i = 0; i < 8; i++) add(slab, block(0.05, 0.1, 0.04), gold, Math.cos(i * 0.785) * 0.27, 0.37 + Math.sin(i * 0.785) * 0.27, 0.15).rotation.z = i * 0.785 + Math.PI / 2;
      slab.position.set(0, levels[3], door.z);
      group.add(slab);

      // The altar behind the cup, between two pillars overgrown with leaves
      const y = levels[3];
      add(group, block(2.6, 1.9, 0.8), MATS.stone, 0, 0.75, -7.75);
      add(group, block(1.7, 0.5, 0.6), carved, 0, 1.95, -7.75);
      add(group, pebble(0.32, 1), gold, 0, 2.5, -7.75);
      [-1, 1].forEach((s) => {
        add(group, pebble(0.1, 0), gold, s * 0.3, 2.72, -7.75);
        add(group, block(0.5, 3.4, 0.5), MATS.stone, s * 2.5, 1.2, -7.7);
        add(group, block(0.74, 0.2, 0.74), carved, s * 2.5, 2.95, -7.7);
      });
      const flameMat = new THREE.MeshStandardMaterial({ color: 0xffa62b, emissive: 0xff6a00, emissiveIntensity: 0.9, flatShading: true });
      const flames = [[-2.5, 3.05, -7.7], [2.5, 3.05, -7.7], [-3.95, 0.8, 0.0], [3.95, 0.8, 0.0]].map(([x, fy, z], i) => {
        if (i > 1) add(group, barrel(0.16, 0.24, 1.2, 7), MATS.stone, x, 0.2, z);
        return add(group, spike(0.17, 0.5, 6), flameMat, x, fy + 0.25, z);
      });
      ferns(group, [[-3.0, 6.2, 1.1], [3.0, 6.2, 1.1], [-3.9, -2.4, 1.2], [3.9, -2.6, 1.2], [-2.5, -7.7, 0.55, 3.0], [2.2, -7.6, 0.5, 2.9], [-3.7, -5.6, 1.4], [3.8, -5.4, 1.4], [0.9, -7.7, 0.4, y + 0.3]]);
      return (dt, elapsed) => {
        door.move(elapsed);
        slab.position.x = door.x;
        flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(elapsed * 9 + i * 2) * 0.22, 1));
      };
    },
  });
}

export const JUNGLE_HOLES = [
  createBananaBend,
  createElephantTrunk,
  createLilyPads,
  createToucan,
  createCrocCrossing,
  createVineSwing,
  createTreehouse,
  createMonkeyBusiness,
  createRopeBridge,
  createWaterfall,
  createSteppingStones,
  createTigerStripes,
  createRollingBoulder,
  createSnakePit,
  createLostTemple,
];
