import * as THREE from 'three';

// Deterministic pseudo-random generator, so scenery lands in the same spot every time
export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The valley floor: flat around the course, rolling further out
export function groundHeight(x, z) {
  const dist = Math.hypot(x, z);
  if (dist <= 16) return -0.35;
  const t = Math.min(1, (dist - 16) / 36);
  return (
    -0.35 +
    t * (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 3.8 + Math.sin((x + z) * 0.05) * 2.5 + t * 5.2)
  );
}

// Gives every triangle one color. pick gets the middle of the triangle and how far it faces up (-1 to 1),
// and answers with a hex number or a THREE.Color
export function colorFaces(geometry, pick) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const normal = geo.attributes.normal;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const mid = (get) => (pos[get](i) + pos[get](i + 1) + pos[get](i + 2)) / 3;
    color.set(pick(mid('getX'), mid('getY'), mid('getZ'), normal.getY(i)));
    for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

// Joins colored geometries into one, so a whole prop is a single draw
export function mergeColored(geometries) {
  const positions = [];
  const colors = [];
  for (const geo of geometries) {
    const { position, color } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      colors.push(color.getX(i), color.getY(i), color.getZ(i));
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  merged.computeVertexNormals();
  return merged;
}

// Places for props all around the valley, leaving the course and the view down it free
export function ringSpots({ seed, count, from, to, sink = 0, scale = [0.85, 1.9], avoid = () => false }) {
  const rand = mulberry32(seed);
  const spots = [];
  while (spots.length < count) {
    const angle = rand() * Math.PI * 2;
    const dist = from + rand() * (to - from);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if ((Math.abs(x) < 7 && Math.abs(z) < 20) || avoid(x, z)) continue;
    spots.push({
      x,
      y: groundHeight(x, z) - sink,
      z,
      scale: scale[0] + rand() * (scale[1] - scale[0]),
      turn: rand() * Math.PI * 2,
    });
  }
  return spots;
}

const paintedMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.86 });

export function paintedMesh(geometry, { castShadow = false } = {}) {
  const mesh = new THREE.Mesh(geometry, paintedMat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

// Many copies of one prop in a single draw. spots are { x, y, z, scale, turn }
export function scatter(geometry, spots, { castShadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, paintedMat, spots.length);
  const place = new THREE.Object3D();
  spots.forEach(({ x, y, z, scale = 1, turn = 0 }, i) => {
    place.position.set(x, y, z);
    place.rotation.set(0, turn, 0);
    place.scale.setScalar(scale);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
  });
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
