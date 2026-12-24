import * as THREE from 'three';
import { MATS } from '../holes.js';
import { Faces, eachTile } from './mesh.js';

export const paint = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness });

export const smooth = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

export const point = ([x, z]) => ({ x, z });

export function add(group, geometry, material, x, y, z) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  part.receiveShadow = true;
  group.add(part);
  return part;
}

export const block = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const pebble = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const barrel = (top, bottom, h, sides = 12) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const spike = (r, h, sides = 6) => new THREE.ConeGeometry(r, h, sides);

export const iceMat = new THREE.MeshStandardMaterial({
  color: 0xa5e8ff,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.12,
  flatShading: true,
  roughness: 0.14,
});
export const ICE_DRAG = 0.16;

export const waterMat = new THREE.MeshStandardMaterial({
  color: 0x35b6dd,
  emissive: 0x0a4966,
  emissiveIntensity: 0.22,
  flatShading: true,
  roughness: 0.2,
});

// Like sheet in mesh.js, but only the tiles that `on` picks, for painting patterns on the ground
export function pattern({ loop, islands = [], heightAt = () => 0, lift = 0.016, cell = 0.6, on }, material) {
  const faces = new Faces();
  eachTile(loop, islands, cell, (tile, x, z) => {
    if (!on(x, z)) return;
    const pts = tile.map((p) => [p.x, heightAt(p.x, p.z) + lift, p.z]);
    for (let i = 1; i < pts.length - 1; i++) faces.tri(pts[0], pts[i], pts[i + 1], [0, 1, 0]);
  });
  const mesh = faces.mesh(material);
  return mesh;
}

// ---------------- Things on the move ----------------
// Slides back and forth along x. Works for a box ({ halfW, halfD }) and for a round thing ({ r }).
// Its place and speed are the ones the ball bounces off
export function patrol({ x, z, reach, speed, phase = 0, restitution = 0.6, material = 'wood', ...size }) {
  const thing = { x, z, vx: 0, vz: 0, restitution, material, built: true, ...size };
  thing.move = (elapsed) => {
    const t = elapsed * speed + phase;
    thing.x = x + Math.sin(t) * reach;
    thing.vx = Math.cos(t) * reach * speed;
  };
  return thing;
}

// A box that stays put
export function solid(minX, maxX, minZ, maxZ, material = 'wood') {
  return {
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    halfW: (maxX - minX) / 2,
    halfD: (maxZ - minZ) / 2,
    vx: 0,
    vz: 0,
    restitution: 0.6,
    material,
  };
}

// Small light streaks that drift with a current. spots are { x, z }, and flow says where each is after t seconds
export function streaks(group, y, count, flow, color = 0xe8fbff) {
  const material = new THREE.MeshBasicMaterial({ color });
  const all = Array.from({ length: count }, (_, i) => add(group, block(0.42, 0.02, 0.07), material, 0, y, 0));
  all.forEach((s) => (s.castShadow = false));
  return (elapsed) =>
    all.forEach((s, i) => {
      const { x, z, turn = 0 } = flow(i, elapsed);
      s.position.set(x, y, z);
      s.rotation.y = turn;
    });
}

export function flower(group, x, y, z, color, size = 1) {
  const petals = paint(color);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const petal = add(group, pebble(0.13 * size, 0), petals, x + Math.cos(a) * 0.17 * size, y, z + Math.sin(a) * 0.17 * size);
    petal.scale.y = 0.45;
  }
  add(group, pebble(0.11 * size, 0), paint(0xffd166), x, y + 0.03, z);
}

export function posts(group, spots, height, material = MATS.timberDark, width = 0.14) {
  const faces = new Faces();
  spots.forEach(([x, y, z]) => faces.box(x, y, z, width, height, width));
  group.add(faces.mesh(material, { castShadow: true }));
}
