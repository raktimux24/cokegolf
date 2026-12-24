import * as THREE from 'three';

// Collects flat-shaded faces and turns them into one mesh, so a whole rail or cliff is a single draw
export class Faces {
  constructor() {
    this.positions = [];
    this.colors = [];
    this.tint = new THREE.Color(0xffffff);
  }

  color(hex) {
    this.tint = new THREE.Color(hex);
    return this;
  }

  // Points are [x, y, z]. The face is turned to look the way of `facing`
  tri(a, b, c, facing) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const toward =
      (uy * vz - uz * vy) * facing[0] + (uz * vx - ux * vz) * facing[1] + (ux * vy - uy * vx) * facing[2];
    this.positions.push(...a, ...(toward < 0 ? c : b), ...(toward < 0 ? b : c));
    for (let i = 0; i < 3; i++) this.colors.push(this.tint.r, this.tint.g, this.tint.b);
  }

  quad(a, b, c, d, facing) {
    this.tri(a, b, c, facing);
    this.tri(a, c, d, facing);
  }

  // A box standing on y, without its underside
  box(x, y, z, width, height, depth, turn = 0) {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const at = (sx, sz, up) => {
      const dx = (sx * width) / 2;
      const dz = (sz * depth) / 2;
      return [x + dx * cos + dz * sin, y + up, z - dx * sin + dz * cos];
    };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    this.quad(...corners.map(([sx, sz]) => at(sx, sz, height)), [0, 1, 0]);
    corners.forEach(([sx, sz], i) => {
      const [tx, tz] = corners[(i + 1) % 4];
      const mid = at((sx + tx) / 2, (sz + tz) / 2, 0);
      this.quad(at(sx, sz, 0), at(tx, tz, 0), at(tx, tz, height), at(sx, sz, height), [mid[0] - x, 0, mid[2] - z]);
    });
  }

  geometry({ colored = false } = {}) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    if (colored) geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  mesh(material, { castShadow = false, colored = false } = {}) {
    const mesh = new THREE.Mesh(this.geometry({ colored }), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function clipAt(poly, axis, limit, keepAbove) {
  const out = [];
  const depth = (p) => (keepAbove ? p[axis] - limit : limit - p[axis]);
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const dp = depth(p);
    const dq = depth(q);
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) {
      const t = dp / (dp - dq);
      out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
    }
  });
  return out;
}

// Covers a loop, minus the islands in it, with small tiles, so the ground can bend with heightAt.
// Calls add(tile, x, z) with a convex polygon and the middle of the grid cell it lies in
export function eachTile(loop, islands, cell, add) {
  const toVec = (pts) => pts.map((p) => new THREE.Vector2(p.x, p.z));
  const points = [loop, ...islands].flat();
  const triangles = THREE.ShapeUtils.triangulateShape(toVec(loop), islands.map(toVec));
  for (const triangle of triangles) {
    const tri = triangle.map((i) => points[i]);
    const xs = tri.map((p) => p.x);
    const zs = tri.map((p) => p.z);
    for (let i = Math.floor(Math.min(...xs) / cell); i * cell < Math.max(...xs); i++) {
      const column = clipAt(clipAt(tri, 'x', i * cell, true), 'x', (i + 1) * cell, false);
      if (column.length < 3) continue;
      for (let j = Math.floor(Math.min(...zs) / cell); j * cell < Math.max(...zs); j++) {
        const tile = clipAt(clipAt(column, 'z', j * cell, true), 'z', (j + 1) * cell, false);
        if (tile.length >= 3) add(tile, (i + 0.5) * cell, (j + 0.5) * cell);
      }
    }
  }
}

const UP = [0, 1, 0];

// A sheet lying on the ground, such as ice or water
export function sheet({ loop, islands = [], heightAt = () => 0, lift = 0.016, cell = 0.6 }, material) {
  const faces = new Faces();
  eachTile(loop, islands, cell, (tile) => {
    const pts = tile.map((p) => [p.x, heightAt(p.x, p.z) + lift, p.z]);
    for (let i = 1; i < pts.length - 1; i++) faces.tri(pts[0], pts[i], pts[i + 1], UP);
  });
  return faces.mesh(material);
}
