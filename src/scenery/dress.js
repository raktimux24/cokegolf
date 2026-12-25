import * as THREE from 'three';
import { mulberry32, paintedMesh } from './low-poly.js';

const OPEN_WATER = 3.7; // Banks stay this far from the middle, so water a ball can reach never looks solid

// The ground rolling down to a ledge over the water, on both banks of a stream.
// colors are [ground, ground in shade, ledge, foot of the ledge]
function streamBanks({ centerZ, widthZ }, [ground, shade, ledge, foot]) {
  const rand = mulberry32(Math.round(centerZ * 10) + 500);
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const quad = (a, b, c, d, paint) => {
    color.set(paint);
    for (const p of [a, b, c, b, d, c]) {
      positions.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (const bank of [-1, 1]) {
    for (const [from, to] of [[-26, -OPEN_WATER], [OPEN_WATER, 26]]) {
      const cuts = Math.round((to - from) / 1.3);
      let last = null;
      for (let i = 0; i <= cuts; i++) {
        const x = from + ((to - from) * i) / cuts;
        const atGap = Math.abs(Math.abs(x) - OPEN_WATER) < 0.01;
        const reach = atGap ? 0.12 : 0.45 + rand() * 0.95;
        const edge = centerZ + bank * (widthZ / 2 + 0.1);
        const row = [
          [x, -0.36, edge + bank * (0.9 + rand() * 0.4)],
          [x, atGap ? -0.2 : -0.08 + rand() * 0.14, edge + bank * 0.3],
          [x, -0.13, edge - bank * reach * 0.35],
          [x, -0.14, edge - bank * reach],
          [x, -0.32, edge - bank * (reach + 0.03)],
        ];
        if (last) {
          for (let k = 0; k < 4; k++) {
            const paint = k < 2 ? (rand() > 0.4 ? ground : shade) : k === 2 ? ledge : foot;
            if (bank > 0) quad(last[k], row[k], last[k + 1], row[k + 1], paint);
            else quad(row[k], last[k], row[k + 1], last[k + 1], paint);
          }
        }
        last = row;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return paintedMesh(geo);
}

// Gives a freshly built hole the materials of its place. Only its looks: the ball rolls on the hole's
// own numbers. It goes by the tags that holes.js puts on the parts, so it works on any hole.
// style: { mats: Map of swapped materials, turf: [light, dark], teeMat, tree, rock, water, glow, foam,
// banks, ice, onPart }
export function dressHole(hole, style) {
  for (const mat of style.mats.values()) {
    if (mat?.userData) mat.userData.shared = true;
  }
  const added = [];
  const replaced = [];

  hole.traverse((part) => {
    const { kind } = part.userData;
    if (kind === 'pine' || kind === 'rock') {
      const copy = paintedMesh(kind === 'pine' ? style.tree : style.rock, { castShadow: true });
      copy.position.copy(part.position);
      if (kind === 'pine') copy.scale.copy(part.scale);
      else copy.scale.setScalar(part.scale.z);
      copy.rotation.y = part.position.x * 2.3;
      replaced.push([part, copy]);
    } else if (kind === 'stream') {
      const { water, foam } = part.userData;
      water.color.set(style.water);
      water.emissive.set(style.glow);
      foam.color.set(style.foam);
      added.push(streamBanks(part.userData, style.banks));
    } else if (kind === 'turf') {
      part.userData.paint(...style.turf);
    } else if (kind === 'teeMat') {
      part.material.color.set(style.teeMat);
    } else if (kind === 'ice' && style.ice) {
      part.material.color.set(style.ice);
      part.material.emissive.set(0x000000);
    } else {
      style.onPart?.(part);
      if (part.isMesh) part.material = style.mats.get(part.material) || part.material;
    }
  });

  for (const [old, copy] of replaced) {
    old.parent.add(copy);
    old.removeFromParent();
  }
  added.forEach((part) => hole.add(part));
}
