import * as THREE from 'three';
import { MATS } from '../holes.js';
import { makeHole } from './hole-kit.js';
import { Faces, eachTile, sheet } from './mesh.js';
import { arc, isInside, laneEdges, loopOf, onStem, roundedRect } from './outline.js';
import { add, barrel, block, paint, pebble, point, smooth, solid, spike } from './props.js';

// Halloween night. It's played at dusk, so what matters is in light colors, and what's lit really glows

const RAD = Math.PI / 180;
const glow = (color, strength = 0.55) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, flatShading: true, roughness: 0.6 });
const inks = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });

// Colors the ground. colorAt gets the middle of a tile, and returns nothing where the turf should show
function tint(group, { loop, islands = [], heightAt = () => 0, cell = 0.5, lift = 0.013 }, colorAt) {
  const faces = new Faces();
  eachTile(loop, islands, cell, (tile, x, z) => {
    const color = colorAt(x, z);
    if (color === undefined) return;
    faces.color(color);
    const pts = tile.map((p) => [p.x, heightAt(p.x, p.z) + lift, p.z]);
    for (let i = 1; i < pts.length - 1; i++) faces.tri(pts[0], pts[i], pts[i + 1], [0, 1, 0]);
  });
  group.add(faces.mesh(inks, { colored: true }));
}

// The sides of a raised shape as walls, and the shape itself
const wallsOf = (loop, more) =>
  loop.map((a, i) => {
    const b = loop[(i + 1) % loop.length];
    return { x1: a.x, z1: a.z, x2: b.x, z2: b.z, ...more };
  });
function raise(group, loops, height, material, topMaterial = material) {
  const sides = new Faces();
  for (const loop of loops) {
    wallsOf(loop).forEach(({ x1, z1, x2, z2 }) => {
      const [nx, nz] = [(z2 - z1) * 0.01, (x1 - x2) * 0.01];
      const side = isInside(loop, (x1 + x2) / 2 + nx, (z1 + z2) / 2 + nz) ? -1 : 1;
      sides.quad([x1, 0, z1], [x2, 0, z2], [x2, height, z2], [x1, height, z1], [nx * side, 0, nz * side]);
    });
    group.add(sheet({ loop, lift: height, cell: 1 }, topMaterial));
  }
  group.add(sides.mesh(material, { castShadow: true }));
}

// Joins the parts of a toy that have the same material, for toys whose parts don't move by themselves
function fuse(toy) {
  const byMaterial = new Map();
  for (const part of [...toy.children]) {
    part.updateMatrix();
    const flat = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    const points = byMaterial.get(part.material) || [];
    byMaterial.set(part.material, points);
    for (const n of flat.applyMatrix4(part.matrix).attributes.position.array) points.push(n);
    toy.remove(part);
  }
  byMaterial.forEach((points, material) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    add(toy, geometry, material, 0, 0, 0);
  });
  return toy;
}

const mirrored = (points) => points.map(({ x, z }) => ({ x: -x, z }));

// A little pumpkin, lit from the inside
const pumpkinSkin = paint(0xff8a1f, 0.6);
const candle = glow(0xffd84a, 0.9);
function pumpkin(group, x, z, size, turn = 0, y = -0.35) {
  const toy = new THREE.Group();
  toy.position.set(x, y, z);
  toy.rotation.y = turn;
  toy.scale.setScalar(size);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257;
    add(toy, pebble(0.3, 1), pumpkinSkin, Math.cos(a) * 0.17, 0.3, Math.sin(a) * 0.17);
  }
  add(toy, barrel(0.05, 0.08, 0.2, 5), MATS.timberDark, 0, 0.64, 0).rotation.z = 0.2;
  const face = new Faces();
  [-0.15, 0.15].forEach((d) => face.tri([d - 0.08, 0.33, 0.48], [d + 0.08, 0.33, 0.48], [d, 0.47, 0.46], [0, 0, 1]));
  face.quad([-0.2, 0.25, 0.48], [0.2, 0.25, 0.48], [0.1, 0.15, 0.48], [-0.1, 0.15, 0.48], [0, 0, 1]);
  toy.add(face.mesh(candle));
  fuse(toy);
  group.add(toy);
  return toy;
}

// ============================================================================
// JACK-O'-LANTERN: through the gap in the teeth, or round the mouth, then past the nose to the cup
// ============================================================================
function createJackOLantern() {
  const grin = [[0.65, 0.95], [1.5, 0.75], [2.25, 0.15], [2.75, -0.85], [2.05, -0.35], [1.85, 0.05], [1.45, -0.15], [1.25, 0.3], [0.65, 0.4]].map(point);
  const eye = [[1.3, -2.5], [2.7, -2.5], [2.05, -3.6]].map(point);
  const nose = [[-0.42, -1.2], [0.42, -1.2], [0, -1.95]].map(point);
  const holes = [grin, mirrored(grin), eye, mirrored(eye), nose];
  const mid = { x: 0, z: -2.0 };
  const rind = (deg) => {
    const [c, s] = [Math.cos(deg * RAD) / 4.25, Math.sin(deg * RAD) / 4.35];
    const dent = 0.5 * Math.exp(-(((deg + 90) / 13) ** 2));
    return 1 / Math.hypot(c, s) - dent - 0.13 * Math.abs(Math.cos(deg * RAD * 4));
  };
  const loop = onStem(mid.x, mid.z, rind, 1, 6.8, 64);
  return makeHole({
    id: 601,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0, z: -4.7 },
    camera: { yaw: 0, pitch: 0.58, dist: 9.2 },
    areas: [{ loop, cell: 0.8 }],
    curbs: holes.flatMap((h) => wallsOf(h, { restitution: 0.7 })),
    decorate(group) {
      // The ribs of the pumpkin bend outwards from the stem
      const rib = (x, z) => Math.floor((x / Math.sqrt(Math.max(0.05, 1 - ((z - mid.z) / 4.9) ** 2)) + 9) / 0.75) % 2;
      tint(group, { loop, cell: 0.25 }, (x, z) => (z > 2.25 ? undefined : rib(x, z) ? 0xff9a2e : 0xf07f16));
      const light = glow(0xffe14d, 0.85);
      raise(group, holes, 0.3, MATS.timberDark, light);
      const stem = paint(0x6fae3f);
      add(group, barrel(0.22, 0.34, 0.6, 7), stem, 0, 0.1, -6.55).rotation.z = 0.2;
      add(group, barrel(0.16, 0.21, 0.5, 7), stem, -0.26, 0.5, -6.6).rotation.z = 0.9;
      [-1, 1].forEach((s) => (add(group, pebble(0.5, 0), stem, s * 1.0, 0.02, -6.7).scale.set(1.3, 0.22, 0.7)));
      pumpkin(group, -2.4, 4.6, 0.9, 0.4);
      pumpkin(group, 2.7, 5.2, 1.2, -0.4);
      pumpkin(group, 3.3, 4.3, 0.7, -0.5);
      return (dt, elapsed) => (light.emissiveIntensity = 0.8 + Math.sin(elapsed * 7) * 0.08 + Math.sin(elapsed * 11.3) * 0.07);
    },
  });
}

// ============================================================================
// CANDY CORN: sticky yellow, then plain orange, then white icing where the ball just keeps sliding
// ============================================================================
function createCandyCorn() {
  const side = [[1, 6.8], [1, 4.5], [3.3, 4.5], [3.95, 4.05], [4.1, 3.3], [3.5, 0.6], [2.55, -2.4], [1.45, -5.5], [1.05, -6.3], [0.5, -6.75]].map(point);
  const loop = [...side, ...mirrored(side).reverse()];
  const [yellow, orange] = [1.5, -2.4]; // Where these two bands end
  const drops = [
    { x: -0.85, z: 0.2, r: 0.42 },
    { x: 1.0, z: -1.1, r: 0.42 },
    { x: 0, z: -3.9, r: 0.5 },
  ].map((d) => ({ ...d, restitution: 0.85, material: 'wood', built: true }));
  return makeHole({
    id: 602,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.55, z: -5.3 },
    camera: { yaw: 0, pitch: 0.58, dist: 9.2 },
    areas: [{ loop, cell: 1 }],
    patches: [
      { type: 'sand', friction: 2.2, covers: (x, z) => z < 4.5 && z > yellow },
      { type: 'ice', friction: 0.18, covers: (x, z) => z < orange },
    ],
    circles: drops,
    decorate(group) {
      const sugar = (x, z) => (Math.floor(x * 5) * 7 + Math.floor(z * 5) * 13) % 9 === 0;
      tint(group, { loop, cell: 0.3 }, (x, z) => {
        if (z > 4.5) return undefined;
        if (z > yellow) return sugar(x, z) ? 0xffeb8a : 0xffd02e;
        if (z > orange) return sugar(x, z) ? 0xffa55c : 0xff7d1a;
        return sugar(x, z) ? 0xe4ecff : 0xfffdf6;
      });
      // Gumdrops, dusted with sugar
      [0xb04be0, 0x4fd06a, 0xff5d8f].forEach((color, i) => {
        const { x, z, r } = drops[i];
        const jelly = glow(color, 0.3);
        add(group, barrel(r * 0.72, r, 0.42, 12), jelly, x, 0.21, z);
        add(group, pebble(r * 0.74, 1), jelly, x, 0.42, z).scale.y = 0.55;
        for (let k = 0; k < 9; k++) add(group, block(0.05, 0.05, 0.05), MATS.creamWhite, x + Math.cos(k * 2.4) * r * 0.85, 0.12 + (k % 4) * 0.09, z + Math.sin(k * 2.4) * r * 0.85);
      });
      // Sweets that fell out of the bag
      const sweets = [[-3.6, -3.2, 0xffd02e, 0xff7d1a, 0.4], [3.7, -3.8, 0xffd02e, 0xff7d1a, -0.5], [-3.2, -5.6, 0xffd02e, 0xff7d1a, 1.2]].map(([x, z, low, middle, turn], i) => {
        const sweet = new THREE.Group();
        sweet.position.set(x, 0.1, z);
        sweet.rotation.y = turn;
        add(sweet, barrel(0.42, 0.52, 0.35, 10), glow(low, 0.25), 0, 0, 0);
        add(sweet, barrel(0.28, 0.42, 0.4, 10), glow(middle, 0.25), 0, 0.37, 0);
        add(sweet, barrel(0.1, 0.28, 0.4, 10), glow(0xfffdf6, 0.2), 0, 0.77, 0);
        group.add(fuse(sweet));
        return { sweet, i };
      });
      return (dt, elapsed) =>
        sweets.forEach(({ sweet, i }) => {
          sweet.position.y = 0.12 + Math.abs(Math.sin(elapsed * 2.2 + i * 1.4)) * 0.35;
          sweet.rotation.z = Math.sin(elapsed * 2.2 + i) * 0.14;
        });
    },
  });
}

// ============================================================================
// CORN MAZE: right is the plain way round. Left is the winding one, with tighter corners
// ============================================================================
function createCornMaze() {
  const X = [-3.9, -1.3, 1.3, 3.9];
  const Z = [3.9, 1.2, -1.5, -4.2, -6.9];
  const T = 0.2; // Half as thick as a hedge
  const across = (c, r) => solid(X[c] - T, X[c + 1] + T, Z[r] - T, Z[r] + T); // The hedge on the tee side of row r
  const along = (c, r, to = r + 1) => solid(X[c] - T, X[c] + T, Z[to] - T, Z[r] + T);
  const stubs = [solid(X[0], X[0] + 1, Z[1] - T, Z[1] + T), solid(X[3] - 1, X[3], Z[2] - T, Z[2] + T), solid(X[1] - T, X[1] + T, Z[4], Z[4] + 1.2)];
  const hedges = [across(1, 1), across(0, 2), across(1, 3), along(2, 1, 3), ...stubs];
  const loop = [[-1, 6.8], [1, 6.8], [1, 4.9], [2.4, 3.9], [3.9, 3.9], [3.9, -6.9], [-3.9, -6.9], [-3.9, 3.9], [-2.4, 3.9], [-1, 4.9]].map(point);
  return makeHole({
    id: 603,
    tee: { x: 0, z: 5.7 },
    cup: { x: -2.6, z: -5.6 },
    camera: { yaw: 0, pitch: 0.66, dist: 9.6 },
    areas: [{ loop, cell: 1.3 }],
    movingBoxes: hedges,
    decorate(group) {
      const soil = [0xc99a5b, 0xbd8d4f];
      tint(group, { loop, cell: 0.325 }, (x, z) => (z > 3.9 ? undefined : soil[Math.floor((x + 9) / 0.325) % 2]));
      const stalks = new Faces();
      const cobs = new Faces();
      const greens = [0x7cc24a, 0x5fae3c, 0x94d25c, 0xd9c458];
      let n = 0;
      const plant = (x, z, y, tall) => {
        n++;
        stalks.color(greens[n % 4]).box(x, y, z, 0.13, tall, 0.13, n);
        stalks.color(greens[(n + 1) % 4]).box(x, y + tall * 0.5, z, 0.34, 0.05, 0.07, n * 1.7);
        if (n % 3 === 0) cobs.box(x + 0.05, y + tall * 0.6, z + 0.09, 0.09, 0.2, 0.09, n);
      };
      hedges.forEach(({ x, z, halfW, halfD }) => {
        stalks.color(0x4f9636).box(x, 0, z, halfW * 2, 0.24, halfD * 2);
        for (let dx = -halfW + 0.1; dx <= halfW; dx += 0.2) for (let dz = -halfD + 0.1; dz <= halfD; dz += 0.2) plant(x + dx, z + dz, 0.1, 0.42 + ((n * 7) % 5) * 0.04);
      });
      // The field goes on outside the maze
      for (let i = 0; i < 56; i++) {
        const row = i % 2;
        [-1, 1].forEach((s) => plant(s * (4.4 + row * 0.35), 4.2 - Math.floor(i / 2) * 0.42, -0.35, 1.05 + ((i * 5) % 4) * 0.1));
      }
      group.add(stalks.mesh(inks, { castShadow: true, colored: true }), cobs.mesh(glow(0xffd84a, 0.35)));
      pumpkin(group, -2.2, 5.4, 1, 0.5);
      pumpkin(group, 2.3, 5.0, 0.8, -0.5);

      // A crow sits on the hedge and looks about
      const crow = new THREE.Group();
      crow.position.set(0.4, 0.72, Z[1]);
      const black = paint(0x4a4468);
      add(crow, pebble(0.16, 1), black, 0, 0, 0).scale.set(0.8, 0.8, 1.3);
      const head = new THREE.Group();
      head.position.set(0, 0.17, 0.12);
      add(head, pebble(0.11, 1), black, 0, 0, 0);
      add(head, spike(0.05, 0.18, 5), MATS.trimOrange, 0, 0, 0.16).rotation.x = Math.PI / 2;
      crow.add(head);
      group.add(crow);
      return (dt, elapsed) => {
        head.rotation.y = Math.round(Math.sin(elapsed * 0.9) * 2) * 0.5;
        crow.position.y = 0.72 + Math.max(0, Math.sin(elapsed * 5)) * (Math.sin(elapsed * 0.6) > 0.8 ? 0.1 : 0);
      };
    },
  });
}

// ============================================================================
// SPIDER WEB: the cup is in the middle, inside a ring of glue. A spider walks round and round it
// ============================================================================
function createSpiderWeb() {
  const mid = { x: 0, z: -2.4 };
  const R = 4.45;
  const corners = Array.from({ length: 8 }, (_, i) => ({ x: mid.x + Math.cos((22.5 + i * 45) * RAD) * R, z: mid.z + Math.sin((22.5 + i * 45) * RAD) * R }));
  const south = corners[1].z; // The flat side where the lane comes in
  const loop = loopOf([{ x: -1, z: south }, { x: -1, z: 6.8 }, { x: 1, z: 6.8 }, { x: 1, z: south }], [1, 0, 7, 6, 5, 4, 3, 2].map((i) => corners[i]));
  const glue = [0.8, 2.0];
  const cocoon = { x: 0.05, z: 0.45, r: 0.42, restitution: 0.75, material: 'wood', built: true };
  const spider = { x: 0, z: 0, r: 0.36, restitution: 0.8, material: 'wood', built: true };
  spider.move = (elapsed) => {
    const [a, w, r] = [elapsed * 0.62, 0.62, 2.55];
    Object.assign(spider, { x: mid.x + Math.cos(a) * r, z: mid.z + Math.sin(a) * r, vx: -Math.sin(a) * r * w, vz: Math.cos(a) * r * w });
  };
  spider.move(0);
  return makeHole({
    id: 604,
    tee: { x: 0, z: 5.7 },
    cup: mid,
    camera: { yaw: 0, pitch: 0.58, dist: 9.2 },
    areas: [{ loop, cell: 0.9 }],
    patches: [{ type: 'sand', friction: 4, covers: (x, z) => { const d = Math.hypot(x - mid.x, z - mid.z); return d > glue[0] && d < glue[1]; } }],
    circles: [cocoon, spider],
    decorate(group) {
      tint(group, { loop, cell: 0.45 }, (x, z) => (z > south ? undefined : 0x5d4a92));
      const silk = new Faces();
      const strand = (ax, az, bx, bz, w) => {
        const len = Math.hypot(bx - ax, bz - az);
        const [nx, nz] = [((bz - az) / len) * w, (-(bx - ax) / len) * w];
        silk.quad([ax + nx, 0.02, az + nz], [bx + nx, 0.02, bz + nz], [bx - nx, 0.02, bz - nz], [ax - nx, 0.02, az - nz], [0, 1, 0]);
      };
      const at = (deg, r) => [mid.x + Math.cos(deg * RAD) * r, mid.z + Math.sin(deg * RAD) * r];
      for (let i = 0; i < 8; i++) {
        const deg = 22.5 + i * 45;
        strand(...at(deg, 0.4), ...at(deg, R - 0.06), 0.035);
        // Each thread sags towards the middle between two spokes
        [2.3, 2.95, 3.6, 4.2].forEach((r) => {
          strand(...at(deg, r), ...at(deg + 22.5, r * 0.84), 0.028);
          strand(...at(deg + 22.5, r * 0.84), ...at(deg + 45, r), 0.028);
        });
      }
      group.add(silk.mesh(glow(0xf2ecff, 0.5)));
      const goo = new THREE.Mesh(new THREE.RingGeometry(...glue, 32), glow(0x9be86a, 0.35));
      goo.rotation.x = -Math.PI / 2;
      goo.position.set(mid.x, 0.024, mid.z);
      group.add(goo);

      const wrap = paint(0xf2ecff);
      add(group, pebble(0.42, 1), wrap, cocoon.x, 0.36, cocoon.z);
      [0.16, 0.36, 0.56].forEach((y, i) => (add(group, new THREE.TorusGeometry(0.41 - Math.abs(i - 1) * 0.05, 0.03, 5, 14), paint(0xcfc4ee), cocoon.x, y, cocoon.z).rotation.x = Math.PI / 2 + 0.15));
      [-0.1, 0.1].forEach((d) => add(group, pebble(0.06, 0), glow(0xff4d4d), cocoon.x + d, 0.48, cocoon.z + 0.36));

      const body = new THREE.Group();
      const fur = glow(0xb06cf0, 0.25);
      add(body, pebble(0.33, 1), fur, 0, 0.32, -0.14);
      add(body, pebble(0.2, 1), fur, 0, 0.28, 0.24);
      add(body, spike(0.17, 0.3, 8), paint(0x35285c), 0, 0.56, 0.24); // Dressed up as a witch
      add(body, barrel(0.26, 0.26, 0.03, 10), paint(0x35285c), 0, 0.43, 0.24);
      [-0.08, 0.08].forEach((d) => add(body, pebble(0.06, 1), glow(0xffffff, 0.6), d, 0.33, 0.41));
      const legs = [-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => {
        const leg = new THREE.Group();
        leg.position.set(s * 0.15, 0.3, 0.2 - i * 0.13);
        leg.rotation.y = s * (i - 1.5) * 0.4;
        add(leg, block(0.32, 0.05, 0.05), fur, s * 0.15, 0.08, 0).rotation.z = s * 0.5;
        add(leg, block(0.05, 0.38, 0.05), fur, s * 0.32, 0, 0).rotation.z = s * 0.25;
        body.add(leg);
        return { leg, s, i };
      }));
      group.add(body);
      return (dt, elapsed) => {
        spider.move(elapsed);
        body.position.set(spider.x, 0, spider.z);
        body.rotation.y = Math.atan2(spider.vx, spider.vz);
        legs.forEach(({ leg, s, i }) => (leg.rotation.y = s * (i - 1.5) * 0.4 + Math.sin(elapsed * 9 + i * 2 + s) * 0.18));
      };
    },
  });
}

// ============================================================================
// SCARECROW: a field shaped like a cross. The arms in the middle turn round and bat the ball away
// ============================================================================
function createScarecrow() {
  const mid = { x: 0, z: -1.2 };
  const [half, arm] = [1.65, 1.95];
  const loop = [[-half, 6.8], [half, 6.8], [half, mid.z + arm], [4.3, mid.z + arm], [4.3, mid.z - arm], [half, mid.z - arm], [half, -6.9], [-half, -6.9], [-half, mid.z - arm], [-4.3, mid.z - arm], [-4.3, mid.z + arm], [-half, mid.z + arm]].map(point);
  const SPIN = 0.85;
  const pole = { x: mid.x, z: mid.z, r: 0.2, restitution: 0.7, material: 'wood', built: true };
  const limbs = [-1, 1].flatMap((s) => [0.4, 0.68, 0.96, 1.24].map((d) => ({ x: mid.x, z: mid.z, r: 0.14, d: s * d, restitution: 0.5, material: 'wood', built: true })));
  const turn = (elapsed) => {
    const a = elapsed * SPIN;
    limbs.forEach((l) => Object.assign(l, { x: mid.x + Math.cos(a) * l.d, z: mid.z - Math.sin(a) * l.d, vx: -Math.sin(a) * l.d * SPIN, vz: -Math.cos(a) * l.d * SPIN }));
    return a;
  };
  limbs.forEach((l) => (l.move = turn));
  turn(0);
  return makeHole({
    id: 605,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.55, z: -5.7 },
    camera: { yaw: 0, pitch: 0.58, dist: 9.2 },
    areas: [{ loop, cell: 0.9 }],
    circles: [pole, ...limbs],
    decorate(group) {
      const rows = [0xe8c25a, 0xd9ae45];
      const patch = [0xb07a45, 0xa06c3a];
      tint(group, { loop, cell: 0.3 }, (x, z) => (z > 3.6 ? undefined : (Math.abs(x) > half ? patch : rows)[Math.floor((x + 9) / 0.3) % 2]));
      const straw = paint(0xffe07a);
      const scare = new THREE.Group();
      scare.position.set(mid.x, 0, mid.z);
      const shirt = paint(0xe2453f);
      const denim = paint(0x5b8fe0);
      add(scare, barrel(0.06, 0.06, 0.6, 6), MATS.timber, 0, 0.1, 0);
      add(scare, block(0.34, 0.24, 0.24), denim, 0, 0.42, 0);
      add(scare, block(0.42, 0.32, 0.28), shirt, 0, 0.68, 0);
      [-1, 1].forEach((s) => {
        add(scare, block(1.0, 0.2, 0.2), shirt, s * 0.66, 0.36, 0);
        add(scare, block(0.14, 0.4, 0.2), shirt, s * 0.24, 0.55, 0).rotation.z = s * 0.5;
        for (let i = 0; i < 3; i++) add(scare, block(0.26, 0.04, 0.04), straw, s * 1.26, 0.36, (i - 1) * 0.06).rotation.y = (i - 1) * 0.35;
      });
      const head = new THREE.Group();
      head.position.set(mid.x, 1.02, mid.z);
      add(head, pebble(0.22, 1), paint(0xf3d6a0), 0, 0, 0);
      add(head, barrel(0.36, 0.36, 0.04, 10), MATS.timberDark, 0, 0.13, 0);
      add(head, spike(0.24, 0.36, 8), MATS.timberDark, 0, 0.32, 0).rotation.z = 0.15;
      [-0.08, 0.08].forEach((d) => add(head, block(0.05, 0.05, 0.03), paint(0x35285c), d, 0.04, 0.2));
      add(head, block(0.16, 0.03, 0.03), paint(0x35285c), 0, -0.07, 0.2);
      add(head, spike(0.04, 0.12, 4), MATS.trimOrange, 0, -0.01, 0.26).rotation.x = Math.PI / 2;
      group.add(fuse(scare), fuse(head));
      [[-3.2, -0.4], [3.5, -2.3], [3.3, 0.2], [-3.4, -2.4]].forEach(([x, z], i) => pumpkin(group, x * 1.55, z + (i % 2 ? -1.6 : 2.6), 0.9 + (i % 3) * 0.2, x > 0 ? -0.5 : 0.5));

      // Crows that aren't scared at all
      const black = paint(0x5a5480);
      const crows = [[-2.6, 3.1], [2.7, -4.6], [-2.5, -5.2]].map(([x, z], i) => {
        const crow = new THREE.Group();
        crow.position.set(x, -0.35, z);
        crow.rotation.y = i * 2;
        add(crow, pebble(0.2, 1), black, 0, 0.24, 0).scale.set(0.8, 0.8, 1.35);
        add(crow, pebble(0.13, 1), black, 0, 0.44, 0.17);
        add(crow, spike(0.05, 0.18, 5), MATS.trimOrange, 0, 0.43, 0.34).rotation.x = Math.PI / 2;
        group.add(fuse(crow));
        return crow;
      });
      return (dt, elapsed) => {
        scare.rotation.y = turn(elapsed);
        head.rotation.y = Math.sin(elapsed * 1.3) * 0.5;
        crows.forEach((c, i) => {
          const hop = Math.abs(Math.sin(elapsed * 3 + i));
          c.position.y = -0.35 + (Math.sin(elapsed * 0.7 + i * 2) > 0 ? hop * 0.18 : 0);
        });
      };
    },
  });
}

// ============================================================================
// GRAVEYARD SHIFT: three rows of tombstones. They rise and sink in turn, and a sunk one lets the ball over
// ============================================================================
function createGraveyardShift() {
  const wide = 2.5;
  const loop = loopOf([[-wide, 4.3], [-1, 4.8], [-1, 6.8], [1, 6.8], [1, 4.8], [wide, 4.3]].map(point), arc(0, -4.4, wide, 0, -180, 18));
  const TURN = 6.6;
  const graves = [2.1, -0.6, -3.1].flatMap((z, row) =>
    [-1.62, 0, 1.62].map((x, i) => {
      const grave = { x, z, vx: 0, vz: 0, halfW: 0.72, halfD: 0.16, up: 0, restitution: 0.5, material: 'stone' };
      grave.move = (elapsed) => {
        const t = ((elapsed / TURN + ((i * (row === 1 ? 2 : 1)) % 3) / 3 + row * 0.21) % 1) * TURN;
        grave.up = smooth(t / 0.5) * smooth((TURN * 0.42 - t) / 0.5);
        // Below ground it's out of everyone's way. On its way up it wakes a ball that lies on it
        grave.x = grave.up > 0.12 ? x : 99;
        grave.halfD = 0.02 + 0.14 * grave.up;
        grave.vz = grave.up > 0 && grave.up < 1 ? 0.001 : 0;
      };
      grave.move(0);
      return Object.assign(grave, { homeX: x });
    })
  );
  return makeHole({
    id: 606,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.5, z: -5.3 },
    camera: { yaw: 0, pitch: 0.62, dist: 9.4 },
    areas: [{ loop, cell: 0.8 }],
    movingBoxes: graves,
    decorate(group) {
      const dirt = graves.map((g) => g.z);
      tint(group, { loop, cell: 0.2 }, (x, z) => {
        const plot = dirt.some((d) => z < d + 0.3 && z > d - 0.3) && Math.abs(Math.abs(x) % 1.62 - 0.81) > 0.06 && Math.abs(x) < 2.4;
        return plot ? 0xa97c58 : undefined;
      });
      const round = new THREE.Shape([[-0.72, 0], [0.72, 0], [0.72, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)));
      round.absellipse(0, 0.42, 0.72, 0.38, 0, Math.PI);
      const dome = new THREE.ExtrudeGeometry(round, { depth: 0.3, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.15);
      const stones = [0xc9d2e6, 0xb3bdd6, 0xdde3f0].map((c) => paint(c, 0.8));
      const carved = paint(0x5d6685);
      const slabs = graves.map((g, i) => {
        const slab = new THREE.Group();
        slab.position.set(g.homeX, 0, g.z);
        const rock = stones[i % 3];
        if (i % 3 === 1) {
          add(slab, block(1.44, 0.5, 0.3), rock, 0, 0.25, 0);
          add(slab, block(1.0, 0.3, 0.3), rock, 0, 0.6, 0);
        } else add(slab, dome, rock, 0, 0, 0);
        const lines = new Faces();
        [[0.42, 0.6], [0.29, 0.8], [0.16, 0.5]].forEach(([y, w]) => lines.box(0, y, 0.15, w, 0.05, 0.03));
        slab.add(lines.mesh(carved));
        group.add(slab);
        return slab;
      });

      // A bony hand waves from a grave beside the lane
      const bone = glow(0xf4f0dd, 0.25);
      const hand = new THREE.Group();
      hand.position.set(-3.4, -0.35, 1.0);
      add(hand, barrel(0.07, 0.07, 0.8, 6), bone, 0, 0.4, 0);
      add(hand, block(0.3, 0.24, 0.1), bone, 0, 0.88, 0);
      [-0.13, -0.04, 0.05, 0.14].forEach((x) => (add(hand, block(0.055, 0.28, 0.06), bone, x, 1.12, 0).rotation.z = -x * 1.6));
      add(hand, block(0.055, 0.24, 0.06), bone, 0.22, 0.92, 0).rotation.z = -0.9;
      add(group, pebble(0.55, 0), paint(0xa97c58), -3.4, -0.35, 1.0).scale.y = 0.4;
      group.add(hand);
      // Crosses and lanterns along the path
      const crosses = new Faces();
      [[-3.3, -1.8], [3.3, 0.4], [3.4, -3.4], [-3.2, -5.2]].forEach(([x, z], i) => {
        crosses.box(x, -0.35, z, 0.16, 1.05, 0.14, i * 0.3 - 0.4);
        crosses.box(x, 0.2, z, 0.6, 0.16, 0.14, i * 0.3 - 0.4);
      });
      group.add(crosses.mesh(stones[1], { castShadow: true }));
      pumpkin(group, 2.3, 5.4, 1, -0.4);
      return (dt, elapsed) => {
        graves.forEach((g, i) => {
          g.move(elapsed);
          slabs[i].position.y = (g.up - 1) * 0.84;
          slabs[i].visible = g.up > 0;
        });
        hand.rotation.z = Math.sin(elapsed * 3.2) * 0.3;
      };
    },
  });
}

// ============================================================================
// SKULL ROCK: both eyes are tunnels. One comes out behind the brow by the cup, the other out at the temple
// ============================================================================
function createSkullRock() {
  const mid = { x: 0, z: -2.85 };
  const jaw = 1.75;
  const chin = 3.5;
  const loop = onStem(mid.x, mid.z, (deg) => 3.95 + 0.2 * Math.cos((deg - 20) * RAD * 2) * (Math.cos(deg * RAD) > 0 ? 1 : 0) + 0.2 * Math.cos((deg + 20) * RAD * 2) * (Math.cos(deg * RAD) > 0 ? 0 : 1) - 0.2, jaw, chin, 44);
  loop.splice(2, 0, ...[[-1, chin], [-1, 6.8], [1, 6.8], [1, chin]].map(point));
  const brow = [[-2.1, -4.0], [-1.2, -4.4], [0, -4.25], [1.2, -4.4], [2.1, -4.0], [2.1, -3.75], [1.2, -4.1], [0, -3.95], [-1.2, -4.1], [-2.1, -3.75]].map(point);
  const nose = [[-0.42, -0.35], [0, -1.25], [0.42, -0.35], [0, -0.55]].map(point);
  const teeth = [-0.85, 0.85].map((x) => roundedRect(x - 0.2, x + 0.2, 1.75, 2.25, 0.08));
  const eyes = [
    { x: -1.55, z: -2.4, r: 0.42, color: 0x6dff9a, exit: { x: -2.4, z: -4.9, dir: { x: 0.7, z: -0.7 }, speed: 1.1 } },
    { x: 1.55, z: -2.4, r: 0.42, color: 0xff6a5c, exit: { x: 3.05, z: -1.6, dir: { x: 0, z: -1 }, speed: 1.3 } },
  ];
  return makeHole({
    id: 607,
    tee: { x: 0, z: 5.7 },
    cup: { x: 1.3, z: -5.5 },
    camera: { yaw: 0, pitch: 0.62, dist: 9.4 },
    areas: [{ loop, cell: 0.8 }],
    curbs: [brow, nose, ...teeth].flatMap((l) => wallsOf(l, { material: 'stone' })),
    tunnels: eyes,
    decorate(group) {
      const cracks = (x, z) => (Math.floor(x * 1.4 + 20) * 5 + Math.floor(z * 1.2 + 20) * 3) % 7 === 0;
      const isTooth = (x, z) => z > 1.55 && z < chin;
      tint(group, { loop, cell: 0.25 }, (x, z) => {
        if (z > chin) return undefined;
        if (isTooth(x, z)) return z > 2.5 && z < 2.75 ? 0x5a5378 : Math.abs(((x + 10) % 0.5) - 0.125) < 0.02 ? 0x8d86a8 : 0xfffdf0;
        return cracks(x, z) ? 0xdcd6c4 : 0xede8d8;
      });
      raise(group, teeth, 0.34, paint(0xd8d0bb), paint(0xfffdf0));
      raise(group, [brow], 0.3, paint(0xd8d0bb), paint(0xfffaf0));
      raise(group, [nose], 0.16, paint(0x4a4468), paint(0x4a4468));
      const dark = paint(0x2a2340, 1);
      const disc = (x, z, r, material, y) => {
        const flat = new THREE.Mesh(new THREE.CircleGeometry(r, 22), material);
        flat.rotation.x = -Math.PI / 2;
        flat.position.set(x, y, z);
        group.add(flat);
        return flat;
      };
      const embers = eyes.map(({ x, z, r, color, exit }) => {
        const light = glow(color, 0.8);
        disc(x, z, 0.7, dark, 0.018);
        disc(x, z, r, light, 0.024);
        disc(x, z, r * 0.62, dark, 0.03);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.31, 20), light);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(exit.x, 0.024, exit.z);
        group.add(ring);
        disc(exit.x, exit.z, 0.2, dark, 0.026);
        return light;
      });
      // Crossed bones on both sides of the jaw
      const bone = paint(0xf4f0dd);
      [-1, 1].forEach((s) =>
        [-0.5, 0.5].forEach((lean, i) => {
          const b = new THREE.Group();
          b.position.set(s * 3.1, 0.05 + i * 0.12, 2.9);
          b.rotation.set(0, lean, 0);
          add(b, barrel(0.1, 0.1, 1.5, 7), bone, 0, 0, 0).rotation.z = Math.PI / 2;
          [-1, 1].forEach((e) => [-0.09, 0.09].forEach((d) => add(b, pebble(0.14, 0), bone, e * 0.76, 0, d)));
          group.add(fuse(b));
        })
      );
      return (dt, elapsed) => embers.forEach((m, i) => (m.emissiveIntensity = 0.7 + Math.sin(elapsed * 2.4 + i * 2) * 0.25));
    },
  });
}

// ============================================================================
// BAT WING: the scalloped edges throw the ball from one side to the other. The cup is out on the right wing
// ============================================================================
function createBatWing() {
  // An edge that hangs between two points like a curtain. bend is how far its middle is pulled aside
  const scallop = ([ax, az], [bx, bz], [dx, dz]) =>
    Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      const sag = 4 * t * (1 - t);
      return { x: ax + (bx - ax) * t + dx * sag, z: az + (bz - az) * t + dz * sag };
    });
  const side = loopOf(
    [{ x: 1, z: 6.8 }],
    scallop([1, 2.3], [2.6, 1.7], [0.05, -0.65]),
    scallop([2.6, 1.7], [4.35, 0.6], [-0.1, -0.7]),
    scallop([4.35, 0.6], [3.5, -5.2], [-0.3, 0]),
    scallop([3.5, -5.2], [1.15, -4.5], [0, 0.55]),
    [[1.2, -6.8], [0.5, -5.95]].map(point)
  ).filter((p, i, all) => i === 0 || Math.hypot(p.x - all[i - 1].x, p.z - all[i - 1].z) > 1e-3);
  const loop = [...side, ...mirrored(side).reverse()];
  const tummy = { x: 0, z: -1.3, r: 0.55, restitution: 0.9, material: 'wood', built: true };
  const knuckles = [-1, 1].flatMap((s) => [[2.35, -0.55], [2.5, -2.6]].map(([x, z]) => ({ x: s * x, z, r: 0.28, restitution: 0.95, material: 'wood', built: true })));
  return makeHole({
    id: 608,
    tee: { x: 0, z: 5.7 },
    cup: { x: 3.45, z: -0.5 },
    camera: { yaw: 0, pitch: 0.6, dist: 9.4 },
    areas: [{ loop, cell: 0.8 }],
    circles: [tummy, ...knuckles],
    decorate(group) {
      const body = (x, z) => Math.abs(x) < 1.05 - Math.max(0, z) * 0.2 && z < 1.8;
      tint(group, { loop, cell: 0.25 }, (x, z) => (z > 2.5 ? undefined : body(x, z) ? 0x7a5cc0 : Math.floor(Math.hypot(Math.abs(x) - 1, z + 4.6) / 0.75) % 2 ? 0xa57bea : 0x9869e0));
      // The fingers that hold up the wing
      const bones = new Faces();
      [-1, 1].forEach((s) =>
        [[3.45, -5.0], [4.2, 0.5], [2.6, 1.55]].forEach(([x, z]) => {
          const [ax, az] = [1.05, -4.2];
          const len = Math.hypot(x - ax, z - az);
          const [nx, nz] = [((z - az) / len) * 0.07, (-(x - ax) / len) * 0.07];
          bones.quad([s * (ax + nx), 0.022, az + nz], [s * (ax - nx), 0.022, az - nz], [s * (x - nx * 0.4), 0.022, z - nz * 0.4], [s * (x + nx * 0.4), 0.022, z + nz * 0.4], [0, 1, 0]);
        })
      );
      group.add(bones.mesh(paint(0x5b3fa0)));
      const fur = paint(0x6a4db3);
      add(group, pebble(0.56, 1), fur, tummy.x, 0.18, tummy.z).scale.y = 0.75;
      add(group, pebble(0.36, 1), paint(0xc9a8ff), tummy.x, 0.36, tummy.z + 0.16).scale.y = 0.7;
      const claw = glow(0xffb13d, 0.35);
      knuckles.forEach(({ x, z, r }) => {
        add(group, barrel(r * 0.9, r, 0.26, 10), fur, x, 0.13, z);
        add(group, pebble(r * 0.75, 1), claw, x, 0.28, z).scale.y = 0.5;
      });
      // Its face lies flat on the ground in the head
      const flat = (r, x, z, material, y, sides = 16) => {
        const eye = new THREE.Mesh(new THREE.CircleGeometry(r, sides), material);
        eye.rotation.x = -Math.PI / 2;
        eye.position.set(x, y, z);
        group.add(eye);
        return eye;
      };
      const yellow = glow(0xffe14d, 0.7);
      const lids = [-0.45, 0.45].map((x) => {
        const eye = flat(0.27, x, -5.0, yellow, 0.022);
        flat(0.11, x, -4.93, paint(0x2a2340), 0.028);
        return eye;
      });
      const fangs = new Faces();
      [-0.2, 0.2].forEach((x) => fangs.tri([x - 0.1, 0.022, -4.4], [x + 0.1, 0.022, -4.4], [x, 0.022, -4.05], [0, 1, 0]));
      group.add(fangs.mesh(MATS.creamWhite));

      // Small bats flutter about beside the big one
      const skinny = glow(0xa57bea, 0.3);
      skinny.side = THREE.DoubleSide;
      const bats = [[-3.6, 4.0], [3.5, 4.4], [-4.6, -5.6]].map(([x, z], i) => {
        const bat = new THREE.Group();
        add(bat, pebble(0.14, 1), skinny, 0, 0, 0);
        [-0.05, 0.05].forEach((d) => add(bat, pebble(0.035, 0), yellow, d, 0.04, 0.12));
        const wings = [-1, 1].map((s) => {
          const hinge = new THREE.Group();
          const skin = new Faces();
          skin.quad([0, 0, -0.12], [s * 0.45, 0, -0.16], [s * 0.36, 0, 0.12], [0, 0, 0.12], [0, 1, 0]);
          const wing = skin.mesh(skinny);
          hinge.add(wing);
          bat.add(hinge);
          return { hinge, s };
        });
        group.add(bat);
        return { bat, wings, x, z, i };
      });
      return (dt, elapsed) => {
        bats.forEach(({ bat, wings, x, z, i }) => {
          const a = elapsed * 0.8 + i * 2;
          bat.position.set(x + Math.cos(a) * 0.5, 0.9 + Math.sin(elapsed * 2.6 + i) * 0.15, z + Math.sin(a) * 0.7);
          wings.forEach(({ hinge, s }) => (hinge.rotation.z = s * Math.sin(elapsed * 13 + i) * 0.7));
        });
        const blink = Math.sin(elapsed * 0.8) > 0.985 ? 0.1 : 1;
        lids.forEach((l) => (l.scale.y = blink));
      };
    },
  });
}

// ============================================================================
// WITCH'S CAULDRON: up the ramp and over the swirling brew, or carefully round the rim, to the cup behind it
// ============================================================================
function createWitchsCauldron() {
  const pot = { x: 0, z: -2.3, r: 4.2 };
  const brew = { x: 0, z: -1.55, r: 2.35 };
  const TOP = 0.8;
  const loop = onStem(pot.x, pot.z, () => pot.r, 1.1, 6.8, 44);
  const fromBrew = (x, z) => Math.hypot(x - brew.x, z - brew.z);
  const heightAt = (x, z) => TOP * smooth((4.5 - z) / 2.5) - 0.5 * smooth((brew.r - fromBrew(x, z)) / 1.5);
  return makeHole({
    id: 609,
    tee: { x: 0, z: 5.8 },
    cup: { x: 2.1, z: -4.9 },
    camera: { yaw: 0, pitch: 0.66, dist: 9.8 },
    areas: [{ loop, cell: 0.3 }],
    heightAt,
    patches: [
      {
        type: 'fairway',
        friction: 1.3, // More than the brew pushes, so a ball always comes to rest
        covers: (x, z) => fromBrew(x, z) < brew.r - 0.15 && fromBrew(x, z) > 0.8,
        push: (x, z) => ({ x: (-(z - brew.z) / fromBrew(x, z)) * 1.05, z: ((x - brew.x) / fromBrew(x, z)) * 1.05 }),
      },
    ],
    decorate(group) {
      const greens = [0x5fe06a, 0x8df07a];
      tint(group, { loop, heightAt, cell: 0.2 }, (x, z) => {
        const d = fromBrew(x, z);
        if (d < brew.r - 0.15) return greens[Math.floor((Math.atan2(z - brew.z, x - brew.x) + d * 1.5) / (Math.PI / 3) + 20) % 2];
        return z < 2 ? (d < brew.r + 0.1 ? 0x4b4568 : 0x8a83ab) : undefined;
      });
      // The iron belly, open where the ramp comes in
      const belly = [[4.36, 0.78], [4.5, 0.6], [4.62, 0.25], [4.5, -0.1], [4.2, -0.4]].map(([r, y]) => new THREE.Vector2(r, y));
      const iron = paint(0x6a6390, 0.45);
      iron.side = THREE.DoubleSide;
      add(group, new THREE.LatheGeometry(belly, 40, 0.3, Math.PI * 2 - 0.6), iron, pot.x, 0, pot.z);
      // Bubbles swell on the brew and pop
      const froth = glow(0xc6ff9a, 0.5);
      const bubbles = Array.from({ length: 9 }, () => {
        const ball = add(group, pebble(0.15, 1), froth, 0, 0, 0);
        ball.castShadow = false;
        return ball;
      });
      const flames = [0xff7d1a, 0xffc93c].map((c) => glow(c, 0.9));
      const fire = Array.from({ length: 14 }, (_, i) => {
        const deg = i < 7 ? 28 + i * 7 : 110 + (i - 7) * 7;
        const flame = add(group, spike(0.24, 0.8, 5), flames[i % 2], Math.cos(deg * RAD) * 4.75, 0, pot.z + Math.sin(deg * RAD) * 4.75);
        flame.castShadow = false;
        return flame;
      });
      const logs = new Faces();
      [[-3.3, 1.7], [3.3, 1.7], [-2.5, 2.4], [2.5, 2.4]].forEach(([x, z], i) => logs.box(x, -0.35, z, 1.3, 0.22, 0.24, x > 0 ? 0.5 : -0.5));
      group.add(logs.mesh(MATS.timberDark, { castShadow: true }));

      // The witch behind the pot, stirring
      const witch = new THREE.Group();
      witch.position.set(-3.7, -0.35, -6.2);
      witch.rotation.y = 0.7;
      const robe = paint(0x8a4bd0);
      const skin = paint(0x9be86a);
      const hat = paint(0x5b3fa0);
      add(witch, spike(0.65, 1.9, 9), robe, 0, 0.95, 0);
      add(witch, pebble(0.27, 1), skin, 0, 1.75, 0);
      add(witch, spike(0.06, 0.24, 5), skin, 0, 1.73, 0.32).rotation.x = Math.PI / 2;
      [-0.1, 0.1].forEach((d) => add(witch, pebble(0.045, 0), glow(0xffe14d, 0.8), d, 1.82, 0.24));
      add(witch, barrel(0.48, 0.48, 0.05, 12), hat, 0, 1.95, 0);
      add(witch, spike(0.29, 0.75, 9), hat, 0, 2.32, 0).rotation.z = 0.12;
      add(witch, barrel(0.3, 0.3, 0.09, 10), MATS.trimOrange, 0, 2.02, 0);
      const arm = new THREE.Group();
      arm.position.set(0.25, 1.35, 0.15);
      add(arm, block(0.16, 0.16, 0.7), robe, 0, 0, 0.3);
      add(arm, pebble(0.1, 0), skin, 0, 0, 0.68);
      add(arm, barrel(0.05, 0.05, 1.9, 6), MATS.timber, 0, -0.1, 0.95).rotation.x = 1.1;
      witch.add(arm);
      group.add(witch);
      return (dt, elapsed) => {
        bubbles.forEach((b, i) => {
          const t = elapsed * 0.55 + i * 0.37;
          const a = Math.floor(t) * 2.4 + i * 1.7;
          const d = 0.4 + ((Math.floor(t) * 7 + i * 5) % 9) * 0.17;
          const [x, z] = [brew.x + Math.cos(a) * d, brew.z + Math.sin(a) * d];
          b.position.set(x, heightAt(x, z) - 0.04, z);
          b.scale.setScalar(Math.max(0.01, Math.sin((t % 1) * Math.PI * 0.75) * 0.9));
        });
        fire.forEach((f, i) => (f.scale.y = 0.8 + Math.sin(elapsed * 9 + i * 2.1) * 0.3));
        arm.rotation.y = Math.sin(elapsed * 1.6) * 0.4;
        witch.children[0].rotation.z = Math.sin(elapsed * 1.6) * 0.03;
      };
    },
  });
}

// ============================================================================
// BROOMSTICK: straight down a long thin handle, then out into bristles that hold the ball back
// ============================================================================
function createBroomstick() {
  const line = Array.from({ length: 13 }, (_, i) => ({ x: 0.6 * Math.sin(Math.max(0, (i - 3) / 9) * Math.PI * 2), z: 6.8 - (i * 8.2) / 12 }));
  const { left, right } = laneEdges(line, (t) => 0.95 - 0.2 * smooth((t - 0.2) / 0.15));
  const fan = [[1.05, -2.3], [2.2, -3.6], [3.2, -5.4], [3.7, -6.7], [2.9, -6.45], [2.2, -6.95], [1.4, -6.6], [0.7, -7.05]].map(point);
  const loop = loopOf([...right].reverse(), left, mirrored(fan), [{ x: 0, z: -6.7 }], [...fan].reverse());
  const root = { x: 0, z: 0.4 }; // The bristles spread out from here
  // Two stiff twigs part the bristles
  const twigs = [[-0.6, -3.5, -0.98, -5.5], [0.95, -3.7, 1.5, -5.3]].map(([x1, z1, x2, z2]) => ({ x1, z1, x2, z2, restitution: 0.4 }));
  return makeHole({
    id: 610,
    tee: { x: 0, z: 5.7 },
    cup: { x: -2.1, z: -5.6 },
    camera: { yaw: 0.02, pitch: 0.6, dist: 9.4 },
    areas: [{ loop, cell: 0.6 }],
    curbs: twigs,
    patches: [{ type: 'sand', friction: 1.7, covers: (x, z) => z < -2.3 }],
    decorate(group) {
      const straw = [0xffd76a, 0xeebb48, 0xf7ca58];
      tint(group, { loop, cell: 0.16 }, (x, z) => {
        if (z > 4.8) return undefined;
        if (z > -1.4) return Math.floor((x + 9) / 0.32) % 2 ? 0xc98a52 : 0xbd7d46;
        if (z > -2.3) return Math.floor((z + 9) / 0.3) % 2 ? 0xe2453f : 0xff6a5c;
        return straw[Math.floor((Math.atan2(x - root.x, root.z - z) + 3) / 0.055) % 3];
      });
      twigs.forEach(({ x1, z1, x2, z2 }) => {
        const twig = add(group, barrel(0.05, 0.07, Math.hypot(x2 - x1, z2 - z1), 6), MATS.timber, (x1 + x2) / 2, 0.08, (z1 + z2) / 2);
        twig.rotation.set(Math.PI / 2, 0, -Math.atan2(x2 - x1, z2 - z1));
      });
      // It flies between clouds, and leaves a trail of stars
      const mist = paint(0xb9aee6, 0.95);
      const clouds = [[-3.4, 3.4, 1], [3.5, 1.2, 1.25], [-3.5, -1.0, 1.1], [3.6, 5.0, 0.8]].map(([x, z, size], i) => {
        const cloud = new THREE.Group();
        [[-0.5, 0, 0.36], [0, 0.12, 0.52], [0.55, 0, 0.38], [0.1, -0.05, 0.4]].forEach(([dx, dy, r], n) => add(cloud, pebble(r, 1), mist, dx, dy, n === 3 ? 0.35 : 0).scale.y = 0.7);
        cloud.scale.setScalar(size);
        group.add(fuse(cloud));
        return { cloud, x, z, i };
      });
      const shine = glow(0xffe14d, 0.9);
      const stars = Array.from({ length: 12 }, (_, i) => add(group, new THREE.OctahedronGeometry(0.13 + (i % 3) * 0.05, 0), shine, 0, 0, 0));
      return (dt, elapsed) => {
        clouds.forEach(({ cloud, x, z, i }) => cloud.position.set(x + Math.sin(elapsed * 0.5 + i * 2) * 0.25, 0, z));
        stars.forEach((star, i) => {
          const t = (elapsed * 0.16 + i / 12) % 1;
          const s = i % 2 ? 1 : -1;
          star.position.set(s * (3.9 - t * 2.1), 0.35 + Math.sin(elapsed * 2 + i) * 0.12, -6.4 + t * 9.5);
          star.scale.setScalar(Math.max(0.01, Math.sin(t * Math.PI)));
          star.rotation.y = elapsed * 2 + i;
        });
      };
    },
  });
}

// ============================================================================
// BLACK CAT: past the swishing tail and the ball of yarn in its neck, up to the forehead
// ============================================================================
function createBlackCat() {
  const oval = (cx, cz, rx, rz, from, to) => arc(0, 0, 1, from, to).map((p) => ({ x: cx + p.x * rx, z: cz + p.z * rz }));
  const side = [
    { x: 1, z: 6.8 },
    ...oval(0, 0.6, 2.95, 2.9, 70, -76),
    ...oval(0, -4.35, 2.55, 2.1, 74, -28),
    ...[[2.15, -7.1], [0.95, -6.4]].map(point),
  ];
  const loop = [...side, ...mirrored(side).reverse()];
  // The tail is a chain of round links. Each follows the one before a little later, so it swishes like a whip
  const root = { x: 2.75, z: 1.5 };
  const LINKS = 11;
  const tail = Array.from({ length: LINKS }, (_, i) => ({ x: 0, z: 0, r: 0.19 - i * 0.006, restitution: 0.5, material: 'wood', built: true }));
  const bend = (t) => {
    let { x, z } = root;
    return tail.map((_, i) => {
      const a = Math.PI + 0.72 * Math.sin(t * 1.4 - i * 0.14);
      x += Math.cos(a) * 0.33;
      z += Math.sin(a) * 0.33;
      return { x, z };
    });
  };
  const swish = (t) => {
    const [now, next] = [bend(t), bend(t + 0.01)];
    tail.forEach((l, i) => Object.assign(l, now[i], { vx: (next[i].x - now[i].x) * 100, vz: (next[i].z - now[i].z) * 100 }));
  };
  tail.forEach((l) => (l.move = swish));
  swish(0);
  return makeHole({
    id: 611,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.95, z: -5.55 },
    camera: { yaw: 0, pitch: 0.62, dist: 9.4 },
    areas: [{ loop, cell: 0.8 }],
    circles: tail,
    stones: [
      {
        x: 0,
        z: -1.7,
        r: 0.29,
        build({ r }) {
          const yarn = new THREE.Group();
          add(yarn, pebble(r, 1), glow(0xff5d8f, 0.3), 0, r, 0);
          [0, 1.1, 2.2].forEach((turn) => (add(yarn, new THREE.TorusGeometry(r, 0.022, 4, 16), paint(0xffb3d1), 0, r, 0).rotation.set(turn, turn * 0.7, 0)));
          return yarn;
        },
      },
    ],
    decorate(group) {
      const collar = (z) => z < -2.05 && z > -2.45;
      tint(group, { loop, cell: 0.2 }, (x, z) => {
        if (z > 3.4) return undefined;
        if (collar(z)) return 0xff5a4d;
        return Math.floor((z - Math.abs(x) * 0.5 + 20) / 0.6) % 2 ? 0x5a5188 : 0x665c98;
      });
      const flat = (shape, x, z, material, y = 0.022, sx = 1, sz = 1) => {
        const mark = new THREE.Mesh(shape, material);
        mark.rotation.x = -Math.PI / 2;
        mark.position.set(x, y, z);
        mark.scale.set(sx, sz, 1);
        group.add(mark);
        return mark;
      };
      const disc = new THREE.CircleGeometry(1, 20);
      const shine = glow(0x9dff5a, 0.8);
      const eyes = [-1.05, 1.05].map((x) => {
        const eye = flat(disc, x, -4.35, shine, 0.022, 0.46, 0.34);
        flat(disc, x, -4.35, paint(0x1d1833), 0.028, 0.1, 0.28);
        return eye;
      });
      const pink = paint(0xff9fc0);
      flat(new THREE.CircleGeometry(0.17, 3), 0, -3.55, pink).rotation.z = -Math.PI / 2;
      const lines = new Faces();
      const whisker = (ax, az, bx, bz) => lines.quad([ax, 0.021, az - 0.02], [bx, 0.021, bz - 0.02], [bx, 0.021, bz + 0.02], [ax, 0.021, az + 0.02], [0, 1, 0]);
      [-1, 1].forEach((s) => {
        [-0.18, 0, 0.18].forEach((d) => whisker(s * 0.45, -3.4 + d * 0.4, s * 1.75, -3.35 + d * 1.6));
        lines.tri([s * 1.3, 0.021, -6.25], [s * 2.05, 0.021, -5.95], [s * 1.98, 0.021, -6.75], [0, 1, 0]);
      });
      group.add(lines.mesh(pink));
      const bell = add(group, pebble(0.17, 1), glow(0xffc93c, 0.4), 1.15, 0.24, -2.25);
      add(group, pebble(0.17, 1), bell.material, -1.15, 0.24, -2.25);

      const fur = glow(0xa79be6, 0.2);
      const tip = glow(0xfffaf0, 0.3);
      const links = tail.map(({ r }, i) => add(group, pebble(r * 1.12, 1), i > LINKS - 3 ? tip : fur, 0, 0.18, 0));
      const stump = add(group, pebble(0.26, 1), fur, root.x + 0.05, 0.18, root.z);
      stump.scale.y = 0.9;
      // Fish bones and a saucer of milk beside it
      const plate = paint(0x8fb8ff, 0.4);
      add(group, barrel(0.5, 0.34, 0.14, 14), plate, -3.5, -0.25, 3.0);
      add(group, barrel(0.42, 0.42, 0.02, 14), glow(0xffffff, 0.3), -3.5, -0.17, 3.0);
      const fish = new Faces();
      fish.box(3.5, -0.3, 3.9, 1.1, 0.07, 0.08);
      [-0.3, -0.08, 0.14].forEach((d, i) => fish.box(3.5 + d, -0.3, 3.9, 0.07, 0.07, 0.5 - i * 0.09));
      fish.box(4.05, -0.3, 3.9, 0.07, 0.07, 0.46);
      const bone = paint(0xf4f0dd);
      group.add(fish.mesh(bone, { castShadow: true }));
      add(group, pebble(0.2, 1), bone, 2.9, -0.26, 3.9).scale.y = 0.6;
      return (dt, elapsed) => {
        swish(elapsed);
        links.forEach((l, i) => l.position.set(tail[i].x, 0.19, tail[i].z));
        const blink = Math.sin(elapsed * 0.9) > 0.98 ? 0.04 : 0.34;
        eyes.forEach((e) => (e.scale.y = blink));
      };
    },
  });
}

// ============================================================================
// CREAKY STAIRS: down one flight, round the landing and down the next. On two steps the boards slide,
// and the gap to roll through slides with them
// ============================================================================
function createCreakyStairs() {
  const DROP = 0.17;
  const LIP = 0.14; // The ground is drawn in tiles of 0.15, so each tread reaches over the slope between two
  const upper = [3.3, 2.7, 2.1, 1.5].map((z) => z - LIP);
  const lower = [-1.2, -1.8, -2.4, -3.0].map((z) => z - LIP);
  const edges = [...upper, ...lower];
  const top = edges.length * DROP;
  const heightAt = (x, z) => top - edges.filter((e) => z < e).length * DROP;
  const half = 1.15;
  const [x1, x2] = [1.05, 3.45]; // The lower flight
  const loop = [[-half, 6.8], [half, 6.8], [half, upper[3]], [x2, upper[3]], [x2, -3.0], [3.9, -3.3], [3.9, -6.9], [-3.9, -6.9], [-3.9, -3.3], [x1, -3.3], [x1, -1.2], [-half, -1.2]].map(point);
  const GAP = 1.35;
  const LONG = 1.3;
  const creaky = [
    { z: upper[2], x: 0.2, speed: 0.9, phase: 0 },
    { z: lower[1], x: 2.0, speed: 1.1, phase: 2 },
  ];
  const boards = creaky.flatMap(({ z, x, speed, phase }) =>
    [-1, 1].map((s) => {
      const board = { x: x + (s * (GAP + LONG)) / 2, z, vx: 0, vz: 0, halfW: LONG / 2, halfD: 0.07, restitution: 0.5, material: 'wood' };
      const home = board.x;
      board.move = (elapsed) => {
        board.x = home + Math.sin(elapsed * speed + phase) * 0.42;
        board.vx = Math.cos(elapsed * speed + phase) * 0.42 * speed;
      };
      return board;
    })
  );
  return makeHole({
    id: 612,
    tee: { x: 0, z: 5.7 },
    cup: { x: -2.6, z: -5.3 },
    camera: { yaw: 0, pitch: 0.66, dist: 9.8 },
    areas: [{ loop, cell: 0.15 }],
    heightAt,
    terraced: true,
    movingBoxes: boards,
    // A ball can't stay between the boards: it's on the edge, and rolls on down
    patches: [{ type: 'bridge', covers: (x, z) => creaky.some((c) => Math.abs(z - c.z) < 0.24 && Math.abs(x - c.x) < 1.5), push: () => ({ x: 0, z: -1.1 }) }],
    decorate(group) {
      const treads = new Faces();
      const wood = [0xb98a5e, 0xa87a50];
      const flight = (rows, a, b) =>
        rows.forEach((e, i) => {
          const from = i === 0 ? e + 0.5 : rows[i - 1];
          const y = heightAt(0, e + 0.01);
          treads.color(wood[i % 2]).box((a + b) / 2, y - DROP, (from + e) / 2, b - a, DROP + 0.012, from - e);
          treads.color(0xd8404a).box((a + b) / 2, y - DROP, (from + e) / 2, 1.0, DROP + 0.016, from - e + 0.004); // The carpet
          treads.color(0xffd36a).box((a + b) / 2, y - 0.03, e + 0.03, b - a, 0.045, 0.05);
        });
      flight(upper, -half, half);
      flight(lower, x1, x2);
      group.add(treads.mesh(inks, { colored: true, castShadow: true }));
      const planks = (area, y, colorAt) => tint(group, { loop: area.map(point), heightAt: () => y, cell: 0.3 }, colorAt);
      const floor = [0x8c6bb0, 0x7e5ea3];
      const land = upper[3];
      planks([[-half, land], [x2, land], [x2, lower[0] + 0.5], [x1, lower[0] + 0.5], [x1, -1.2], [-half, -1.2]], 4 * DROP, (x, z) => (z > -0.45 && z < 0.75 && x > -0.6 && x < 2.7 ? 0xd8404a : floor[Math.floor((z + 9) / 0.3) % 2]));
      planks([[x1, lower[3]], [x2, lower[3]], [3.9, -3.3], [3.9, -6.9], [-3.9, -6.9], [-3.9, -3.3], [x1, -3.3]], 0, (x, z) => (Math.hypot((x - 0.2) / 2.9, (z + 5.1) / 1.2) < 1 ? (Math.hypot((x - 0.2) / 2.9, (z + 5.1) / 1.2) < 0.72 ? 0xd8404a : 0xffc35a) : floor[Math.floor((z + 9) / 0.3) % 2]));

      const oak = glow(0xffa04a, 0.3);
      const moving = boards.map((b) => {
        const y = heightAt(0, b.z + 0.1);
        const board = add(group, block(LONG, 0.22 + DROP, 0.14), oak, b.x, y + 0.11 - DROP / 2, b.z);
        return { b, board };
      });
      // Candles on the banisters, and eyes that peep out from under the landing
      const wax = paint(0xfffaf0);
      const flame = glow(0xffc93c, 1);
      const flames = [[-1.55, 4.3, 0.9], [1.55, 3.2, 0.9], [3.85, 0.2, 0.3], [-1.55, 0.4, 0.3], [-4.3, -5.0, -0.35], [4.3, -4.8, -0.35]].map(([x, z, y]) => {
        add(group, barrel(0.09, 0.11, y + 0.75, 7), wax, x, (y + 0.05) / 2, z);
        const f = add(group, spike(0.075, 0.24, 6), flame, x, y + 0.54, z);
        f.castShadow = false;
        return f;
      });
      const peep = glow(0xffe14d, 0.9);
      const eyes = [[-2.4, 0.4], [-3.3, 1.8], [2.7, 3.3]].map(([x, z]) => {
        const pair = new THREE.Group();
        pair.position.set(x, 0, z);
        [-0.13, 0.13].forEach((d) => add(pair, pebble(0.09, 1), peep, d, 0, 0));
        group.add(pair);
        return pair;
      });
      return (dt, elapsed) => {
        moving.forEach(({ b, board }) => {
          b.move(elapsed);
          board.position.x = b.x;
        });
        flames.forEach((f, i) => (f.scale.y = 1 + Math.sin(elapsed * 9 + i * 1.7) * 0.2));
        eyes.forEach((e, i) => (e.scale.y = Math.sin(elapsed * 1.1 + i * 2.1) > 0.93 ? 0.1 : 1));
      };
    },
  });
}

// ============================================================================
// HALL OF MIRRORS: the mirrors give back nearly all of the ball's speed. Follow the ghost's footprints:
// a firm putt at the first one goes from mirror to mirror to the cup
// ============================================================================
function createHallOfMirrors() {
  const loop = [[-1, 6.8], [1, 6.8], [1, 4.3], [3.6, 4.3], [3.6, -6.9], [-3.6, -6.9], [-3.6, 4.3], [-1, 4.3]].map(point);
  const mirrors = [
    [1.36, -0.18, 2.44, 1.38],
    [-3.45, -0.15, -2.05, 1.25],
    [-3.45, -4.75, -2.05, -6.15],
    [-1.35, -3.75, 3.5, -3.75],
    [-1.0, -0.8, 0.6, -2.3],
    [-0.1, -3.85, -0.1, -4.9],
  ];
  const trail = [[0.52, 4.3], [1.9, 0.6], [-2.7, 0.6], [-2.7, -5.4], [2.0, -5.4]];
  const outline = ([x1, z1, x2, z2]) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const [nx, nz] = [((z2 - z1) / len) * 0.07, (-(x2 - x1) / len) * 0.07];
    return [[x1 + nx, z1 + nz], [x2 + nx, z2 + nz], [x2 - nx, z2 - nz], [x1 - nx, z1 - nz]].map(point);
  };
  return makeHole({
    id: 613,
    tee: { x: 0, z: 5.7 },
    cup: { x: 2.5, z: -5.5 },
    camera: { yaw: 0, pitch: 0.64, dist: 9.6 },
    areas: [{ loop, cell: 0.9 }],
    curbs: mirrors.flatMap((m) => wallsOf(outline(m), { restitution: 1, material: 'stone' })),
    decorate(group) {
      const tiles = [0x8f86c9, 0x6d63a6];
      tint(group, { loop, cell: 0.6 }, (x, z) => (z > 4.2 ? undefined : tiles[(Math.floor(x / 0.6) + Math.floor(z / 0.6) + 40) % 2]));
      const glass = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x5fd8ff, emissiveIntensity: 0.45, flatShading: true, roughness: 0.08, metalness: 0.3 });
      const gold = paint(0xffc93c, 0.35);
      raise(group, mirrors.map(outline), 0.44, glass, gold);
      const knobs = new Faces();
      mirrors.forEach(([x1, z1, x2, z2]) => [[x1, z1], [x2, z2]].forEach(([x, z]) => knobs.box(x, 0, z, 0.17, 0.54, 0.17, Math.atan2(x2 - x1, z2 - z1))));
      group.add(knobs.mesh(gold, { castShadow: true }));

      // Two feet at a time, along the way the light goes
      const steps = [];
      trail.slice(1).forEach(([x, z], i) => {
        const [ax, az] = trail[i];
        const len = Math.hypot(x - ax, z - az);
        const [dx, dz] = [(x - ax) / len, (z - az) / len];
        for (let d = 0.35; d < len - 0.3; d += 0.42) {
          const s = steps.length % 2 ? 0.13 : -0.13;
          steps.push({ x: ax + dx * d - dz * s, z: az + dz * d + dx * s, turn: Math.atan2(dx, dz) });
        }
      });
      const print = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
      const lights = [0, 1, 2, 3].map(() => glow(0xc8fff0, 0.3));
      const feet = lights.map((light) => {
        const mesh = new THREE.InstancedMesh(print, light, Math.ceil(steps.length / 4));
        group.add(mesh);
        return mesh;
      });
      const spot = new THREE.Object3D();
      feet.forEach((mesh) => (mesh.count = 0));
      steps.forEach(({ x, z, turn }, i) => {
        spot.position.set(x, 0.022, z);
        spot.rotation.set(0, turn, 0);
        spot.scale.set(0.065, 1, 0.13);
        spot.updateMatrix();
        const mesh = feet[Math.floor(i / 2) % 4];
        mesh.setMatrixAt(mesh.count++, spot.matrix);
      });

      // Curtains behind the hall, and standing mirrors along the sides
      const cloth = new Faces();
      for (let i = 0; i < 26; i++) cloth.color(i % 2 ? 0xd8404a : 0xb52f3f).box(-3.75 + i * 0.3, -0.35, -7.5 - (i % 2) * 0.1, 0.3, 1.9 + Math.abs(i - 12.5) * 0.04, 0.14);
      group.add(cloth.mesh(inks, { colored: true, castShadow: true }));
      [[-4.3, 2.6, 0.7], [4.3, 2.2, -0.7], [-4.4, -2.4, 0.9], [4.4, -3.2, -0.9]].forEach(([x, z, turn]) => {
        const stand = new THREE.Group();
        stand.position.set(x, -0.35, z);
        stand.rotation.y = turn;
        add(stand, barrel(0.52, 0.52, 0.1, 18), gold, 0, 1.0, 0).rotation.x = Math.PI / 2;
        stand.children[0].scale.z = 1.5;
        add(stand, barrel(0.43, 0.43, 0.12, 18), glass, 0, 1.0, 0).rotation.x = Math.PI / 2;
        stand.children[1].scale.z = 1.55;
        [-0.3, 0.3].forEach((d) => add(stand, block(0.1, 0.5, 0.4), gold, d, 0.2, 0));
        group.add(fuse(stand));
      });
      return (dt, elapsed) => lights.forEach((l, i) => (l.emissiveIntensity = Math.floor(elapsed * 3.2) % 4 === i ? 1 : 0.25));
    },
  });
}

// ============================================================================
// SWINGING AXES: four blades over the corridor, each at its own beat. Pillars keep the ball off the walls
// ============================================================================
function createSwingingAxes() {
  const wide = 1.75;
  const loop = loopOf([[-1, 6.8], [1, 6.8], [1, 4.8], [wide, 4.3], [wide, -6.4], [1.2, -6.95], [-1.2, -6.95], [-wide, -6.4], [-wide, 4.3], [-1, 4.8]].map(point));
  const ARM = 1.9;
  const WIDE = 0.7; // Radians to each side
  const LOW = 0.5; // Swung further than this, a blade is high enough for the ball to pass under
  const axes = [
    { z: 2.9, speed: 1.35, phase: 0 },
    { z: 0.8, speed: 1.6, phase: 1.9 },
    { z: -1.3, speed: 1.45, phase: 3.6 },
    { z: -3.4, speed: 1.8, phase: 5 },
  ].map(({ z, speed, phase }) => {
    const axe = { x: 0, z, vx: 0, vz: 0, r: 0.36, swing: 0, restitution: 0.45, material: 'stone', built: true };
    axe.move = (elapsed) => {
      axe.swing = WIDE * Math.sin(elapsed * speed + phase);
      const low = Math.abs(axe.swing) < LOW;
      axe.x = low ? ARM * Math.sin(axe.swing) : 99;
      axe.vx = low ? ARM * Math.cos(axe.swing) * WIDE * Math.cos(elapsed * speed + phase) * speed : 0;
    };
    axe.move(0);
    return axe;
  });
  const pillars = [[-1, 1.85], [1, -0.25], [-1, -2.35], [1, -4.3]].map(([s, z]) => (s < 0 ? solid(-wide, -wide + 0.85, z - 0.22, z + 0.22, 'stone') : solid(wide - 0.85, wide, z - 0.22, z + 0.22, 'stone')));
  return makeHole({
    id: 614,
    tee: { x: 0, z: 5.7 },
    cup: { x: 0.5, z: -5.7 },
    camera: { yaw: 0.06, pitch: 0.64, dist: 9.6 },
    areas: [{ loop, cell: 0.8 }],
    circles: axes,
    movingBoxes: pillars,
    decorate(group) {
      const slabs = [0xa9b0cc, 0x9199ba, 0x9da5c4];
      tint(group, { loop, cell: 0.35 }, (x, z) => (z > 4.2 ? undefined : axes.some((a) => Math.abs(z - a.z) < 0.18) ? 0xe2653f : slabs[(Math.floor((x + 9) / 0.7) * 2 + Math.floor((z + 9) / 0.7)) % 3]));
      const wall = new Faces();
      pillars.forEach(({ x, z, halfW, halfD }) => {
        wall.color(0xc3c9e0).box(x, 0, z, halfW * 2, 0.5, halfD * 2);
        wall.color(0xdfe3f3).box(x, 0.5, z, halfW * 2 + 0.08, 0.1, halfD * 2 + 0.08);
      });
      axes.forEach(({ z }) => {
        [-1, 1].forEach((s) => {
          wall.color(0x9c6b3f).box(s * 2.2, -0.35, z, 0.18, 2.6, 0.18);
          wall.color(0xc3c9e0).box(s * 2.2, -0.35, z, 0.42, 0.4, 0.42);
        });
        wall.color(0x9c6b3f).box(0, 2.11, z, 4.6, 0.1, 0.1);
      });
      group.add(wall.mesh(inks, { colored: true, castShadow: true }));

      const steel = new THREE.MeshStandardMaterial({ color: 0xe8f1ff, emissive: 0x9fc4ff, emissiveIntensity: 0.3, flatShading: true, roughness: 0.2 });
      const crescent = new THREE.Shape();
      crescent.moveTo(-0.5, 0.18);
      crescent.quadraticCurveTo(0, -0.42, 0.5, 0.18);
      crescent.quadraticCurveTo(0.12, 0.02, 0.08, 0.3);
      crescent.lineTo(-0.08, 0.3);
      crescent.quadraticCurveTo(-0.12, 0.02, -0.5, 0.18);
      const edge = new THREE.ExtrudeGeometry(crescent, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.05);
      const blades = axes.map(({ z }) => {
        const axe = new THREE.Group();
        axe.position.set(0, 2.16, z);
        add(axe, block(0.07, ARM - 0.2, 0.07), MATS.timber, 0, -(ARM - 0.2) / 2, 0);
        add(axe, edge, steel, 0, -ARM, 0).scale.y = 1.15;
        add(axe, pebble(0.12, 0), MATS.trimOrange, 0, 0, 0);
        group.add(axe);
        return axe;
      });
      // Torches on the posts
      const fire = [glow(0xff7d1a, 1), glow(0xffd84a, 1)];
      const flames = axes.flatMap(({ z }) => [-1, 1].map((s) => {
        add(group, barrel(0.09, 0.05, 0.4, 6), MATS.timberDark, s * 2.42, 0.75, z + 0.1);
        const f = add(group, spike(0.12, 0.36, 5), fire[s > 0 ? 1 : 0], s * 2.42, 1.1, z + 0.1);
        f.castShadow = false;
        return f;
      }));
      return (dt, elapsed) => {
        axes.forEach((a, i) => {
          a.move(elapsed);
          blades[i].rotation.z = a.swing;
        });
        flames.forEach((f, i) => (f.scale.y = 1 + Math.sin(elapsed * 10 + i * 1.9) * 0.25));
      };
    },
  });
}

// ============================================================================
// GHOST MANOR: left through the parlour and the ballroom is the long way. Right is the library, where
// the fireplace hides a passage straight to the room with the cup
// ============================================================================
function ghost(size = 1) {
  const spook = new THREE.Group();
  const cloth = glow(0xe9f2ff, 0.45);
  add(spook, pebble(0.32, 1), cloth, 0, 0.62, 0);
  add(spook, barrel(0.31, 0.4, 0.46, 9), cloth, 0, 0.4, 0);
  for (let i = 0; i < 7; i++) add(spook, spike(0.13, 0.2, 4), cloth, Math.cos(i * 0.9) * 0.29, 0.12, Math.sin(i * 0.9) * 0.29).rotation.x = Math.PI;
  const ink = paint(0x2a2340);
  [-0.12, 0.12].forEach((d) => (add(spook, pebble(0.065, 1), ink, d, 0.7, 0.28).scale.y = 1.4));
  add(spook, pebble(0.07, 1), ink, 0, 0.52, 0.31);
  spook.scale.setScalar(size);
  return fuse(spook);
}

function createGhostManor() {
  const T = 0.12;
  const [west, east, north, south] = [-4.2, 4.2, -7.0, 3.9];
  const loop = [[-1, 6.8], [1, 6.8], [1, south], [east, south], [east, north], [west, north], [west, south], [-1, south]].map(point);
  const upright = (x, from, to) => solid(x - T, x + T, to, from);
  const level = (z, from, to) => solid(from, to, z - T, z + T);
  const walls = [
    upright(-1.5, south, 1.0), upright(-1.5, -0.6, -1.7), // Hall and parlour
    upright(1.5, south, 2.8), upright(1.5, 1.2, -4.3), upright(1.5, -5.8, north), // Hall and library, ballroom and study
    level(-1.7, west, -3.85), level(-1.7, -2.25, 1.5 + T), // Parlour and ballroom
    level(-3.5, 1.5 - T, east), // Library and study
  ];
  const shelf = solid(3.1, east, 0.45, 0.85);
  const table = { x: -0.5, z: -3.4, r: 0.42, restitution: 0.75, material: 'wood', built: true };
  const spooks = [
    { x: 0, z: 0.4, reach: 0.6, speed: 0.9, phase: 1 },
    { x: -2.4, z: -5.2, reach: 1.1, speed: 0.75, phase: 0 },
    { x: 2.85, z: -1.0, reach: 0.4, speed: 1.1, phase: 2 },
  ].map(({ x, reach, speed, phase, z }) => {
    const spook = { x, z, vx: 0, vz: 0, r: 0.36, restitution: 0.7, material: 'wood', built: true };
    spook.move = (elapsed) => {
      spook.x = x + Math.sin(elapsed * speed + phase) * reach;
      spook.vx = Math.cos(elapsed * speed + phase) * reach * speed;
    };
    spook.move(0);
    return spook;
  });
  const fireplace = { x: 3.2, z: -2.75, r: 0.42, exit: { x: 3.6, z: -4.2, dir: { x: -0.35, z: -0.94 }, speed: 1.1 } };
  return makeHole({
    id: 615,
    tee: { x: 0, z: 5.7 },
    cup: { x: 2.7, z: -6.1 },
    camera: { yaw: 0, pitch: 0.7, dist: 9.8 },
    areas: [{ loop, cell: 1 }],
    movingBoxes: [...walls, shelf],
    circles: [table, ...spooks],
    tunnels: [fireplace],
    decorate(group) {
      const check = (x, z, a, b, size = 0.5) => ((Math.floor(x / size) + Math.floor(z / size) + 60) % 2 ? a : b);
      tint(group, { loop, cell: 0.25 }, (x, z) => {
        if (z > south) return undefined;
        if (z > -1.7 && Math.abs(x) < 1.5) return Math.abs(x) < 0.5 ? 0xd8404a : check(x, z, 0xdcd8ee, 0x9d95c4);
        if (z > -1.7 && x < -1.5) return Math.hypot(x + 2.85, z - 1.1) < 1.05 ? 0xffb85c : check(x, 0, 0xb56ad0, 0xa85cc4);
        if (z > -3.5 && x > 1.5) return check(x, 0, 0x4fae8a, 0x46a07e);
        if (x > 1.5) return check(x, z, 0xffcf5e, 0xf2b840);
        return check(x + z, x - z, 0x7f9be8, 0x6c88d8);
      });
      const inner = new Faces();
      walls.forEach(({ x, z, halfW, halfD }) => {
        inner.color(0xcabfe8).box(x, 0, z, halfW * 2, 0.38, halfD * 2);
        inner.color(0xf5efff).box(x, 0.38, z, halfW * 2 + 0.05, 0.05, halfD * 2 + 0.05);
      });
      // Books on the shelf
      inner.color(0x9c6b3f).box(shelf.x, 0, shelf.z, shelf.halfW * 2, 0.12, shelf.halfD * 2);
      const covers = [0xff5a4d, 0xffc93c, 0x5fa8ff, 0x7be08a, 0xff9fc0];
      for (let i = 0; i < 9; i++) inner.color(covers[i % 5]).box(3.17 + i * 0.12, 0.12, shelf.z, 0.11, 0.3 + ((i * 3) % 4) * 0.05, 0.3);
      // The fireplace
      const { x: fx, z: fz } = fireplace;
      [-0.62, 0.62].forEach((d) => inner.color(0xa9b0cc).box(fx + d, 0, -3.3, 0.24, 0.62, 0.2));
      inner.color(0xdfe3f3).box(fx, 0.62, -3.3, 1.6, 0.12, 0.26);
      group.add(inner.mesh(inks, { colored: true, castShadow: true }));

      const flat = (r1, r2, x, z, material, y) => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 22), material);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, y, z);
        group.add(ring);
      };
      const ember = glow(0xff7d1a, 0.9);
      const dark = paint(0x2a2340, 1);
      flat(0, 0.34, fx, fz, dark, 0.022);
      flat(0.32, 0.45, fx, fz, ember, 0.026);
      flat(0, 0.24, fireplace.exit.x, fireplace.exit.z, dark, 0.022);
      flat(0.22, 0.32, fireplace.exit.x, fireplace.exit.z, ember, 0.026);

      // A round table with a candle in the ballroom
      add(group, barrel(0.44, 0.44, 0.08, 14), paint(0xfffaf0), table.x, 0.34, table.z);
      add(group, barrel(0.3, 0.42, 0.32, 12), paint(0xd8404a), table.x, 0.16, table.z);
      add(group, barrel(0.05, 0.05, 0.2, 6), MATS.creamWhite, table.x, 0.48, table.z);
      const flame = add(group, spike(0.06, 0.18, 6), candle, table.x, 0.66, table.z);

      // The front of the house stands behind it, with lights in the windows
      const house = new Faces();
      const front = -8.1;
      const part = (x, w, h, color) => house.color(color).box(x, -0.35, front, w, h, 0.5);
      part(0, 3.0, 2.5, 0x7a6bb0);
      part(-2.7, 2.4, 1.9, 0x6d5ea3);
      part(2.7, 2.4, 1.9, 0x6d5ea3);
      const roof = (x, w, y, h) => house.color(0x4a3f7d).tri([x - w / 2, y, front + 0.32], [x + w / 2, y, front + 0.32], [x, y + h, front + 0.32], [0, 0, 1]);
      roof(0, 3.4, 2.15, 1.5);
      roof(-2.7, 2.7, 1.55, 1.2);
      roof(2.7, 2.7, 1.55, 1.2);
      house.color(0x4a3f7d).box(1.0, 2.5, front - 0.1, 0.34, 1.1, 0.3);
      group.add(house.mesh(inks, { colored: true, castShadow: true }));
      const panes = new Faces();
      [[-3.2, 0.8], [-2.2, 0.8], [2.2, 0.8], [3.2, 0.8], [-0.8, 1.35], [0.8, 1.35], [0, 2.7]].forEach(([x, y]) => {
        [-0.11, 0.11].forEach((d) => [0, 0.27].forEach((up) => panes.quad([x + d - 0.09, y + up, front + 0.34], [x + d + 0.09, y + up, front + 0.34], [x + d + 0.09, y + up + 0.23, front + 0.34], [x + d - 0.09, y + up + 0.23, front + 0.34], [0, 0, 1])));
      });
      const windows = glow(0xffd84a, 0.9);
      group.add(panes.mesh(windows));
      // Gateposts at the door
      [-1, 1].forEach((s) => {
        add(group, block(0.4, 1.1, 0.4), MATS.stone, s * 1.55, 0.2, 4.55);
        pumpkin(group, s * 1.55, 4.55, 0.55, -s * 0.2, 0.75);
      });

      const haunt = spooks.map((s) => {
        const spook = ghost(0.95);
        group.add(spook);
        return spook;
      });
      const loose = [[-3.4, -7.4], [3.2, -7.5]].map(([x, z]) => {
        const spook = ghost(0.9);
        spook.position.set(x, 0, z);
        group.add(spook);
        return spook;
      });
      return (dt, elapsed) => {
        spooks.forEach((s, i) => {
          s.move(elapsed);
          haunt[i].position.set(s.x, 0.04 + Math.sin(elapsed * 3 + i) * 0.04, s.z);
          haunt[i].rotation.y = s.vx * 0.9;
        });
        loose.forEach((g, i) => {
          g.position.x = (i ? 2.9 : -2.9) + Math.sin(elapsed * 0.6 + i * 2) * 1.1;
          g.position.y = 2.6 + Math.sin(elapsed * 1.7 + i) * 0.25;
        });
        windows.emissiveIntensity = Math.sin(elapsed * 13) * Math.sin(elapsed * 1.3) > 0.8 ? 0.35 : 0.9;
        flame.scale.y = 1 + Math.sin(elapsed * 9) * 0.2;
      };
    },
  });
}

export const createSpookyHoles = () => [
  createJackOLantern(), createCandyCorn(), createCornMaze(), createSpiderWeb(), createScarecrow(),
  createGraveyardShift(), createSkullRock(), createBatWing(), createWitchsCauldron(), createBroomstick(),
  createBlackCat(), createCreakyStairs(), createHallOfMirrors(), createSwingingAxes(), createGhostManor(),
];
