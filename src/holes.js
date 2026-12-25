import * as THREE from 'three';
import { createPineTree, createRock } from './environment.js';
import {
  createHole4,
  createHole5,
  createHole6,
  createHole7,
  createHole8,
  createHole9,
  createHole10,
} from './holes-extra.js';
import {
  createHole11,
  createHole12,
  createHole13,
  createHole14,
  createHole15,
} from './holes-expert.js';

export const BALL_RADIUS = 0.14;
export const CUP_RADIUS = 0.24;

// Shared curated low-poly materials
export const MATS = {
  grassLight: new THREE.MeshStandardMaterial({ color: 0x56d16a, flatShading: true, roughness: 0.82 }),
  grassDark: new THREE.MeshStandardMaterial({ color: 0x45bc5b, flatShading: true, roughness: 0.84 }),
  sideSoil: new THREE.MeshStandardMaterial({ color: 0x8b6b4a, flatShading: true, roughness: 0.92 }),
  timber: new THREE.MeshStandardMaterial({ color: 0xc98a52, flatShading: true, roughness: 0.78 }),
  timberDark: new THREE.MeshStandardMaterial({ color: 0x9c6538, flatShading: true, roughness: 0.82 }),
  trimOrange: new THREE.MeshStandardMaterial({ color: 0xf2600c, flatShading: true, roughness: 0.45 }),
  creamWhite: new THREE.MeshStandardMaterial({ color: 0xfffaf0, flatShading: true, roughness: 0.6 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8c97a6, flatShading: true, roughness: 0.9 }),
  cupInterior: new THREE.MeshStandardMaterial({
    color: 0x090d14,
    roughness: 1.0,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }),
  cupRim: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  }),
  cupOutline: new THREE.MeshStandardMaterial({
    color: 0x1a2433,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }),
  flag: new THREE.MeshStandardMaterial({
    color: 0xff5a14,
    emissive: 0xff4800,
    emissiveIntensity: 0.2,
    flatShading: true,
    roughness: 0.4,
  }),
  rope: new THREE.MeshStandardMaterial({ color: 0xe6d2a2, flatShading: true, roughness: 0.9 }),
};

// Build a contoured fairway strip mesh with razor-sharp mowed stripes and a solid earthy skirt underneath
export function buildContouredFairway(minX, maxX, minZ, maxZ, heightFn, segsZ = 26) {
  const group = new THREE.Group();
  const width = maxX - minX;
  const length = maxZ - minZ;
  const segsX = 8;

  const geo = new THREE.PlaneGeometry(width, length, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightFn(x, z));
  }
  geo.computeVertexNormals();

  const nonIdx = geo.toNonIndexed();
  const nPos = nonIdx.attributes.position;
  const rowStep = length / segsZ;
  const paint = (light, dark) => {
    const colors = [];
    const cLight = new THREE.Color(light);
    const cDark = new THREE.Color(dark);
    for (let i = 0; i < nPos.count; i += 3) {
      const avgZ = (nPos.getZ(i) + nPos.getZ(i + 1) + nPos.getZ(i + 2)) / 3;
      const rowIdx = Math.floor((avgZ - minZ) / rowStep);
      const stripe = Math.floor(rowIdx / 2) % 2 === 0;
      const c = stripe ? cLight : cDark;
      for (let k = 0; k < 3; k++) colors.push(c.r, c.g, c.b);
    }
    nonIdx.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  };
  paint(0x5ed971, 0x49c25d);
  nonIdx.computeVertexNormals();

  const turf = new THREE.Mesh(
    nonIdx,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.84 })
  );
  turf.receiveShadow = true;
  turf.userData = { kind: 'turf', paint };
  group.add(turf);

  // Solid base plinth well underneath fairway (zero z-fighting)
  const baseGeo = new THREE.BoxGeometry(width + 0.34, 0.65, length + 0.34);
  const base = new THREE.Mesh(baseGeo, MATS.sideSoil);
  base.position.set((minX + maxX) / 2, -0.38, (minZ + maxZ) / 2);
  base.receiveShadow = true;
  group.add(base);

  // Sloped earthen embankment strictly below the turf surface (-0.08m clearance)
  const skirtSteps = segsZ;
  const dz = length / skirtSteps;
  for (let i = 0; i < skirtSteps; i++) {
    const z0 = minZ + i * dz;
    const z1 = z0 + dz;
    const h0 = heightFn((minX + maxX) / 2, z0);
    const h1 = heightFn((minX + maxX) / 2, z1);
    const hMin = Math.min(h0, h1);
    if (hMin > 0.08) {
      const boxH = hMin + 0.24;
      const fill = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.22, boxH, dz + 0.01),
        MATS.sideSoil
      );
      fill.position.set((minX + maxX) / 2, hMin - 0.08 - boxH / 2, (z0 + z1) / 2);
      fill.receiveShadow = true;
      group.add(fill);
    }
  }

  return group;
}

// Build a contoured timber border rail between (x1,z1) and (x2,z2)
export function buildRail(x1, z1, x2, z2, heightFn, railHeight = 0.24, thickness = 0.16, postInterval = 3.2) {
  const group = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const steps = Math.max(1, Math.ceil(len / 0.8));

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const sx0 = x1 + dx * t0;
    const sz0 = z1 + dz * t0;
    const sx1 = x1 + dx * t1;
    const sz1 = z1 + dz * t1;
    const y0 = heightFn(sx0, sz0);
    const y1 = heightFn(sx1, sz1);
    const segLen = Math.hypot(sx1 - sx0, sz1 - sz0);
    const slopeAngle = Math.atan2(y1 - y0, segLen);

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(thickness, railHeight, segLen + 0.05),
      MATS.timber
    );
    beam.position.set((sx0 + sx1) / 2, (y0 + y1) / 2 + railHeight / 2 - 0.02, (sz0 + sz1) / 2);
    beam.rotation.order = 'YXZ';
    beam.rotation.y = angle;
    beam.rotation.x = -slopeAngle;
    beam.castShadow = true;
    beam.receiveShadow = true;
    group.add(beam);
  }

  const postCount = Math.max(2, Math.round(len / postInterval) + 1);
  for (let i = 0; i < postCount; i++) {
    const t = i / (postCount - 1);
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    const py = heightFn(px, pz);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, railHeight + 0.14, 0.22), MATS.timberDark);
    post.position.set(px, py + (railHeight + 0.14) / 2 - 0.02, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);

    const isEnd = i === 0 || i === postCount - 1;
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.07, 0.24),
      isEnd || i % 2 === 0 ? MATS.trimOrange : MATS.creamWhite
    );
    cap.position.set(px, py + railHeight + 0.14, pz);
    cap.castShadow = true;
    group.add(cap);
  }

  return group;
}

// Reusable arched wooden plank bridge
export function buildBridge(centerX, centerZ, halfW, halfL, archH) {
  const bridgeGroup = new THREE.Group();
  const hFn = (z) => {
    const dz = Math.max(-halfL, Math.min(halfL, z - centerZ));
    return archH * Math.cos((dz / halfL) * (Math.PI * 0.5));
  };
  const nFn = (z) => {
    const dz = Math.max(-halfL, Math.min(halfL, z - centerZ));
    const dhdz = -archH * (Math.PI * 0.5 / halfL) * Math.sin((dz / halfL) * (Math.PI * 0.5));
    const len = Math.hypot(1, dhdz);
    return { y: 1 / len, z: -dhdz / len };
  };

  const plankCount = 15;
  for (let i = 0; i < plankCount; i++) {
    const t = (i + 0.5) / plankCount;
    const z = centerZ - halfL + t * (halfL * 2);
    const y = hFn(z);
    const n = nFn(z);
    const pitch = Math.atan2(n.z, n.y);

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2 + 0.16, 0.1, (halfL * 2) / plankCount - 0.03),
      i % 2 === 0 ? MATS.timber : MATS.timberDark
    );
    plank.position.set(centerX, y - 0.05, z);
    plank.rotation.x = pitch;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }

  [-1, 1].forEach((side) => {
    const rx = centerX + side * (halfW + 0.06);
    bridgeGroup.add(
      buildRail(rx, centerZ + halfL, rx, centerZ - halfL, (_, z) => hFn(z), 0.18, 0.12, 1.6)
    );

    const postOffsets = [-halfL + 0.15, -halfL * 0.33, halfL * 0.33, halfL - 0.15];
    const postTops = [];
    postOffsets.forEach((off) => {
      const pz = centerZ + off;
      const py = hFn(pz);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.74, 0.13), MATS.timberDark);
      post.position.set(rx, py + 0.37, pz);
      post.castShadow = true;
      bridgeGroup.add(post);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.07, 0.17), MATS.trimOrange);
      cap.position.set(rx, py + 0.76, pz);
      bridgeGroup.add(cap);
      postTops.push(new THREE.Vector3(rx, py + 0.64, pz));
    });

    for (let j = 0; j < postTops.length - 1; j++) {
      const a = postTops[j];
      const b = postTops[j + 1];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 6), MATS.rope);
      rail.position.copy(mid);
      rail.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        b.clone().sub(a).normalize()
      );
      rail.castShadow = true;
      bridgeGroup.add(rail);
    }
  });

  return bridgeGroup;
}

// Reusable animated turquoise mountain stream
export function buildStream(centerZ = 0, widthZ = 5.1) {
  const group = new THREE.Group();

  const waterGeo = new THREE.PlaneGeometry(52, widthZ, 34, 6);
  waterGeo.rotateX(-Math.PI / 2);
  const waterBaseY = [];
  const wPos = waterGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) waterBaseY.push(wPos.getY(i));

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x26b7d8,
    emissive: 0x0a4966,
    emissiveIntensity: 0.25,
    flatShading: true,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -0.22, centerZ);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  const bed = new THREE.Mesh(
    new THREE.BoxGeometry(52, 0.2, widthZ + 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1a536b, flatShading: true, roughness: 0.95 })
  );
  bed.position.set(0, -0.36, centerZ);
  group.add(bed);

  const foams = [];
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff });
  for (let i = 0; i < 16; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.45 + (i % 3) * 0.25, 0.03, 0.14), foamMat);
    f.position.set(-16 + i * 2.1, -0.17, centerZ + (((i * 1.73) % (widthZ - 1.4)) - (widthZ - 1.4) / 2));
    group.add(f);
    foams.push(f);
  }
  group.userData = { kind: 'stream', centerZ, widthZ, water: waterMat, foam: foamMat };

  return {
    group,
    update(dt, elapsed) {
      const pos = waterGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(
          i,
          waterBaseY[i] +
            Math.sin(x * 0.9 + elapsed * 3.2) * 0.045 +
            Math.cos(z * 1.4 + elapsed * 2.1) * 0.025
        );
      }
      pos.needsUpdate = true;
      waterGeo.computeVertexNormals();

      for (const f of foams) {
        f.position.x += dt * 1.65;
        if (f.position.x > 16) f.position.x = -16;
      }
    },
  };
}

// Reusable open-arch alpine windmill with fadeable materials so it NEVER blocks sightlines!
export function buildWindmillStructure(maxX, gateHalfW, pillarHalfD, centerZ, windmill) {
  const wmGroup = new THREE.Group();
  wmGroup.position.z = centerZ;

  // Dedicated fadeable materials for upper tower & pillars (opaque by default -> zero alpha flicker!)
  const mStone = MATS.stone.clone();
  const mTimberDark = MATS.timberDark.clone();
  const mCream = MATS.creamWhite.clone();
  const mOrange = MATS.trimOrange.clone();
  const fadeMats = [mStone, mTimberDark, mCream, mOrange];

  const pillarW = maxX - gateHalfW;
  const pillarD = pillarHalfD * 2;
  const archH = 1.25;

  [-1, 1].forEach((side) => {
    const px = side * (gateHalfW + pillarW / 2);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, archH, pillarD), mStone);
    pillar.position.set(px, archH / 2, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    wmGroup.add(pillar);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.11, archH, pillarD + 0.08), mTimberDark);
    trim.position.set(side * (gateHalfW + 0.04), archH / 2, 0);
    trim.castShadow = true;
    wmGroup.add(trim);
  });

  // Lintel beam spanning cleanly above the wide archway
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(maxX * 2 + 0.12, 0.2, pillarD + 0.1), mTimberDark);
  lintel.position.set(0, archH + 0.1, 0);
  lintel.castShadow = true;
  lintel.receiveShadow = true;
  wmGroup.add(lintel);

  // Sleek tapered chalet tower (max radius 0.92, well behind rotor at z = +1.22!)
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.92, 1.75, 6), mCream);
  tower.position.set(0, archH + 1.05, 0);
  tower.rotation.y = Math.PI / 6;
  tower.castShadow = true;
  tower.receiveShadow = true;
  wmGroup.add(tower);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 0.18, 6), mOrange);
  band.position.set(0, archH + 1.2, 0);
  band.rotation.y = Math.PI / 6;
  wmGroup.add(band);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.05, 6), mOrange);
  roof.position.set(0, archH + 2.42, 0);
  roof.rotation.y = Math.PI / 6;
  roof.castShadow = true;
  wmGroup.add(roof);

  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.5, 6), mCream);
  roofSnow.position.set(0, archH + 2.74, 0);
  roofSnow.rotation.y = Math.PI / 6;
  roofSnow.userData.kind = 'roofSnow';
  wmGroup.add(roofSnow);

  // Rotating rotor hub cleanly in front of tower (zero clipping!)
  const rotorLocalZ = windmill.z - centerZ;
  const rotorPivot = new THREE.Group();
  rotorPivot.position.set(windmill.hubX, windmill.hubY, rotorLocalZ);

  // Sturdy wooden axle shaft extending from tower face out to the hub
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, rotorLocalZ, 8), mTimberDark);
  axle.rotation.x = Math.PI / 2;
  axle.position.z = -rotorLocalZ / 2;
  axle.castShadow = true;
  rotorPivot.add(axle);

  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 8), mOrange);
  hubCap.rotation.x = Math.PI / 2;
  hubCap.position.z = 0.04;
  hubCap.castShadow = true;
  rotorPivot.add(hubCap);

  for (let b = 0; b < 4; b++) {
    const bladeGroup = new THREE.Group();
    bladeGroup.rotation.z = (b * Math.PI) / 2;

    // Wooden spar (sits at z = 0)
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.09, windmill.bladeLength, 0.06), mTimberDark);
    spar.position.set(0, windmill.bladeLength / 2, 0);
    spar.castShadow = true;
    bladeGroup.add(spar);

    // Non-overlapping lower sail panel (sits cleanly in front at z = 0.05)
    const lowerLen = windmill.bladeLength * 0.56;
    const sail = new THREE.Mesh(
      new THREE.BoxGeometry(windmill.bladeHalfW * 2, lowerLen, 0.03),
      b % 2 === 0 ? mOrange : mCream
    );
    sail.position.set(0.06, windmill.bladeLength * 0.24 + lowerLen / 2, 0.05);
    sail.castShadow = true;
    bladeGroup.add(sail);

    // Non-overlapping upper accent tip (starts cleanly where lower sail ends — zero z-fighting!)
    const tipLen = windmill.bladeLength * 0.18;
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(windmill.bladeHalfW * 2, tipLen, 0.03),
      b % 2 === 0 ? mCream : mOrange
    );
    tip.position.set(0.06, windmill.bladeLength * 0.8 + tipLen / 2 + 0.01, 0.05);
    tip.castShadow = true;
    bladeGroup.add(tip);

    rotorPivot.add(bladeGroup);
  }

  wmGroup.add(rotorPivot);
  return { group: wmGroup, rotorPivot, fadeMeshes: fadeMats };
}

const CUP_BEZEL_OUTER = CUP_RADIUS + 0.105;
const _cupRaycaster = new THREE.Raycaster();
const _cupDown = new THREE.Vector3(0, -1, 0);

// Raise the cup assembly above any decorative ground sheets (ice, wood, plaid, shell, space rings)
// or shallow bowl slopes so the cup is never buried or z-fighting with floor textures.
export function seatCupOnSurface(rootGroup, cupGroup, flagGroup, cup, baseCupY) {
  rootGroup.updateMatrixWorld(true);
  const surfaces = [];
  rootGroup.traverse((o) => {
    if (!o.isMesh) return;
    let p = o;
    while (p) {
      if (p === cupGroup || p === flagGroup) return;
      p = p.parent;
    }
    surfaces.push(o);
  });

  let topY = baseCupY;
  const radii = [0, 0.14, CUP_RADIUS, CUP_BEZEL_OUTER];
  for (const r of radii) {
    const steps = r === 0 ? 1 : 8;
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI * 2) / steps;
      _cupRaycaster.set(
        new THREE.Vector3(cup.x + Math.cos(a) * r, baseCupY + 0.08, cup.z + Math.sin(a) * r),
        _cupDown
      );
      const hits = _cupRaycaster.intersectObjects(surfaces, false);
      for (const hit of hits) {
        const dy = hit.point.y - baseCupY;
        if (dy <= 0.065 && dy >= -0.08 && hit.point.y > topY) {
          topY = hit.point.y;
          break;
        }
      }
    }
  }

  cupGroup.position.set(cup.x, topY, cup.z);
  flagGroup.position.set(cup.x, topY, cup.z);
  return topY;
}

// Build the tee markers and high-contrast recessed cup + animated flagstick
export function buildTeeAndCup(tee, cup, heightFn) {
  const group = new THREE.Group();

  const teeY = heightFn(tee.x, tee.z);
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.025, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x38a34c, flatShading: true, roughness: 0.9 })
  );
  matMesh.position.set(tee.x, teeY + 0.012, tee.z);
  matMesh.receiveShadow = true;
  matMesh.userData.kind = 'teeMat';
  group.add(matMesh);

  [-0.58, 0.58].forEach((offset) => {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), MATS.trimOrange);
    marker.position.set(tee.x + offset, teeY + 0.08, tee.z);
    marker.castShadow = true;
    group.add(marker);
  });

  // Sample around the cup footprint so sloped greens never clip the rim
  let cupY = heightFn(cup.x, cup.z);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const sample = heightFn(cup.x + Math.cos(a) * CUP_BEZEL_OUTER, cup.z + Math.sin(a) * CUP_BEZEL_OUTER);
    if (sample - cupY <= 0.06 && sample > cupY) cupY = sample;
  }

  const cupGroup = new THREE.Group();
  cupGroup.position.set(cup.x, cupY, cup.z);

  const cupHole = new THREE.Mesh(
    new THREE.CylinderGeometry(CUP_RADIUS, CUP_RADIUS, 0.05, 24),
    MATS.cupInterior
  );
  cupHole.position.y = -0.017; // Top face sits at seatY + 0.008
  cupHole.renderOrder = 3;
  cupHole.userData.kind = 'cup';
  cupGroup.add(cupHole);

  // Dark outer contrast ring keeps the cup legible on snow, ice, cream, sand, and busy patterns
  const cupOutline = new THREE.Mesh(
    new THREE.RingGeometry(CUP_RADIUS + 0.044, CUP_BEZEL_OUTER, 28),
    MATS.cupOutline
  );
  cupOutline.rotation.x = -Math.PI / 2;
  cupOutline.position.y = 0.009;
  cupOutline.renderOrder = 3;
  cupOutline.userData.kind = 'cup';
  cupGroup.add(cupOutline);

  // Bright luminous inner rim keeps the cup legible on dark space and spooky courses
  const cupRim = new THREE.Mesh(
    new THREE.RingGeometry(CUP_RADIUS - 0.012, CUP_RADIUS + 0.048, 28),
    MATS.cupRim
  );
  cupRim.rotation.x = -Math.PI / 2;
  cupRim.position.y = 0.011;
  cupRim.renderOrder = 4;
  cupRim.userData.kind = 'cup';
  cupGroup.add(cupRim);

  // Subtle 3D raised collar lip so the cup catches light from low tee camera angles
  const cupLip = new THREE.Mesh(
    new THREE.TorusGeometry(CUP_RADIUS + 0.012, 0.013, 8, 28),
    MATS.cupRim
  );
  cupLip.rotation.x = Math.PI / 2;
  cupLip.position.y = 0.013;
  cupLip.renderOrder = 4;
  cupLip.userData.kind = 'cup';
  cupGroup.add(cupLip);

  group.add(cupGroup);

  const flagGroup = new THREE.Group();
  flagGroup.position.set(cup.x, cupY, cup.z);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 8), MATS.creamWhite);
  pole.position.y = 1.175;
  pole.castShadow = true;
  flagGroup.add(pole);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), MATS.flag);
  finial.position.y = 2.38;
  flagGroup.add(finial);

  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(0.88, -0.21);
  flagShape.lineTo(0, -0.45);
  flagShape.closePath();

  const flagGeo = new THREE.ExtrudeGeometry(flagShape, { depth: 0.02, bevelEnabled: false });
  const flagMesh = new THREE.Mesh(flagGeo, MATS.flag);
  flagMesh.position.set(0.02, 2.29, -0.01);
  flagMesh.castShadow = true;
  flagGroup.add(flagMesh);

  group.add(flagGroup);
  return { group, cupGroup, flagGroup, flagMesh };
}

// ============================================================================
// HOLE 1: ALPINE MEADOW — Straight fairway with a gentle, readable uphill slope
// ============================================================================
function createHole1() {
  const minX = -1.75;
  const maxX = 1.75;
  const minZ = -6.5;
  const maxZ = 6.5;
  const rampStartZ = 2.8;
  const rampEndZ = -1.8;
  const rampHeight = 0.62;

  function heightAt(x, z) {
    if (z >= rampStartZ) return 0;
    if (z <= rampEndZ) return rampHeight;
    const t = (rampStartZ - z) / (rampStartZ - rampEndZ);
    return rampHeight * 0.5 * (1 - Math.cos(Math.PI * t));
  }

  function normalAt(x, z) {
    if (z >= rampStartZ || z <= rampEndZ) return { x: 0, y: 1, z: 0 };
    const t = (rampStartZ - z) / (rampStartZ - rampEndZ);
    const dhdz = (-rampHeight * Math.PI * 0.5 * Math.sin(Math.PI * t)) / (rampStartZ - rampEndZ);
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0, z: 5.1 };
  const cup = { x: 0, z: -4.7 };

  const walls = [
    { x1: minX, z1: maxZ, x2: minX, z2: minZ, restitution: 0.72, material: 'wood' },
    { x1: maxX, z1: maxZ, x2: maxX, z2: minZ, restitution: 0.72, material: 'wood' },
    { x1: minX, z1: maxZ, x2: maxX, z2: maxZ, restitution: 0.72, material: 'wood' },
    { x1: minX, z1: minZ, x2: maxX, z2: minZ, restitution: 0.72, material: 'wood' },
  ];

  return {
    id: 1,
    name: 'Alpine Meadow',
    par: 2,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: 0, pitch: 0.28, dist: 6.8 },
    surfaceAt(x, z) {
      if (x < minX - 0.25 || x > maxX + 0.25 || z < minZ - 0.25 || z > maxZ + 0.25) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      return { height: heightAt(x, z), normal: normalAt(x, z), type: 'fairway', friction: 0.55 };
    },
    buildMesh() {
      const group = new THREE.Group();
      group.add(buildContouredFairway(minX, maxX, minZ, maxZ, heightAt, 28));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, minX - 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(maxX + 0.08, maxZ + 0.08, maxX + 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, maxX + 0.08, maxZ + 0.08, heightAt));
      group.add(buildRail(minX - 0.08, minZ - 0.08, maxX + 0.08, minZ - 0.08, heightAt));

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, heightAt);
      group.add(tcGroup);

      [
        { type: 'tree', x: -4.2, z: 2.5, s: 1.05, p: 0 },
        { type: 'tree', x: -4.8, z: -2.8, s: 1.25, p: 1 },
        { type: 'tree', x: 4.3, z: 1.2, s: 0.95, p: 2 },
        { type: 'tree', x: 4.9, z: -4.4, s: 1.3, p: 0 },
        { type: 'tree', x: -2.9, z: -8.6, s: 1.15, p: 1 },
        { type: 'tree', x: 3.1, z: -8.9, s: 1.2, p: 2 },
        { type: 'rock', x: -3.2, z: 0.4, s: 0.85 },
        { type: 'rock', x: 3.3, z: -1.6, s: 0.75 },
      ].forEach((pr) => {
        if (pr.type === 'tree') {
          const t = createPineTree(pr.s, pr.p);
          t.position.set(pr.x, -0.35, pr.z);
          group.add(t);
        } else {
          const r = createRock(pr.s);
          r.position.set(pr.x, -0.05, pr.z);
          group.add(r);
        }
      });

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.4) * 0.14;
        },
      };
    },
  };
}

// ============================================================================
// HOLE 2: TIMBER CREEK — Arched wooden bridge over a sparkling mountain stream
// ============================================================================
function createHole2() {
  const southMinX = -2.0;
  const southMaxX = 2.0;
  const southMinZ = 2.25;
  const southMaxZ = 7.4;

  const northMinX = -2.2;
  const northMaxX = 2.2;
  const northMinZ = -7.8;
  const northMaxZ = -2.25;

  const bridgeHalfW = 0.86;
  const bridgeHalfL = 2.4;
  const bridgeArchH = 0.4;

  function bridgeHeight(z) {
    const clamped = Math.max(-bridgeHalfL, Math.min(bridgeHalfL, z));
    return bridgeArchH * Math.cos((clamped / bridgeHalfL) * (Math.PI * 0.5));
  }

  function bridgeNormal(z) {
    const clamped = Math.max(-bridgeHalfL, Math.min(bridgeHalfL, z));
    const dhdz =
      -bridgeArchH * (Math.PI * 0.5 / bridgeHalfL) * Math.sin((clamped / bridgeHalfL) * (Math.PI * 0.5));
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: -0.35, z: 6.0 };
  const cup = { x: 0.6, z: -6.1 };

  const walls = [
    { x1: southMinX, z1: southMaxZ, x2: southMinX, z2: southMinZ, restitution: 0.72, material: 'wood' },
    { x1: southMaxX, z1: southMaxZ, x2: southMaxX, z2: southMinZ, restitution: 0.72, material: 'wood' },
    { x1: southMinX, z1: southMaxZ, x2: southMaxX, z2: southMaxZ, restitution: 0.72, material: 'wood' },
    { x1: southMinX, z1: southMinZ, x2: -1.45, z2: southMinZ, restitution: 0.72, material: 'wood' },
    { x1: 1.45, z1: southMinZ, x2: southMaxX, z2: southMinZ, restitution: 0.72, material: 'wood' },

    { x1: -bridgeHalfW, z1: bridgeHalfL, x2: -bridgeHalfW, z2: -bridgeHalfL, restitution: 0.72, material: 'wood' },
    { x1: bridgeHalfW, z1: bridgeHalfL, x2: bridgeHalfW, z2: -bridgeHalfL, restitution: 0.72, material: 'wood' },

    { x1: northMinX, z1: northMaxZ, x2: northMinX, z2: northMinZ, restitution: 0.72, material: 'wood' },
    { x1: northMaxX, z1: northMaxZ, x2: northMaxX, z2: northMinZ, restitution: 0.72, material: 'wood' },
    { x1: northMinX, z1: northMinZ, x2: northMaxX, z2: northMinZ, restitution: 0.72, material: 'wood' },
    { x1: northMinX, z1: northMaxZ, x2: -1.55, z2: northMaxZ, restitution: 0.72, material: 'wood' },
    { x1: 1.55, z1: northMaxZ, x2: northMaxX, z2: northMaxZ, restitution: 0.72, material: 'wood' },
  ];

  return {
    id: 2,
    name: 'Timber Creek',
    par: 3,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes: [],
    windmill: null,
    cameraPreset: { yaw: 0.06, pitch: 0.34, dist: 7.8 },
    surfaceAt(x, z) {
      if (Math.abs(x) <= bridgeHalfW + 0.06 && Math.abs(z) <= bridgeHalfL) {
        return { height: bridgeHeight(z), normal: bridgeNormal(z), type: 'bridge', friction: 0.62 };
      }
      if (x >= southMinX - 0.15 && x <= southMaxX + 0.15 && z >= southMinZ && z <= southMaxZ + 0.15) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      }
      if (x >= northMinX - 0.15 && x <= northMaxX + 0.15 && z >= northMinZ - 0.15 && z <= northMaxZ) {
        return { height: 0, normal: { x: 0, y: 1, z: 0 }, type: 'fairway', friction: 0.55 };
      }
      if (Math.abs(z) < 2.55) {
        return { height: -0.52, normal: { x: 0, y: 1, z: 0 }, type: 'water', friction: 2.0 };
      }
      return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
    },
    buildMesh() {
      const group = new THREE.Group();
      const flat = () => 0;

      group.add(buildContouredFairway(southMinX, southMaxX, southMinZ, southMaxZ, flat, 10));
      group.add(buildContouredFairway(northMinX, northMaxX, northMinZ, northMaxZ, flat, 11));

      group.add(buildRail(southMinX - 0.08, southMaxZ + 0.08, southMinX - 0.08, southMinZ, flat));
      group.add(buildRail(southMaxX + 0.08, southMaxZ + 0.08, southMaxX + 0.08, southMinZ, flat));
      group.add(buildRail(southMinX - 0.08, southMaxZ + 0.08, southMaxX + 0.08, southMaxZ + 0.08, flat));
      group.add(buildRail(southMinX - 0.08, southMinZ, -1.45, southMinZ, flat, 0.24, 0.16, 2));
      group.add(buildRail(1.45, southMinZ, southMaxX + 0.08, southMinZ, flat, 0.24, 0.16, 2));

      group.add(buildRail(northMinX - 0.08, northMaxZ, northMinX - 0.08, northMinZ - 0.08, flat));
      group.add(buildRail(northMaxX + 0.08, northMaxZ, northMaxX + 0.08, northMinZ - 0.08, flat));
      group.add(buildRail(northMinX - 0.08, northMinZ - 0.08, northMaxX + 0.08, northMinZ - 0.08, flat));
      group.add(buildRail(northMinX - 0.08, northMaxZ, -1.55, northMaxZ, flat, 0.24, 0.16, 2));
      group.add(buildRail(1.55, northMaxZ, northMaxX + 0.08, northMaxZ, flat, 0.24, 0.16, 2));

      group.add(buildBridge(0, 0, bridgeHalfW, bridgeHalfL, bridgeArchH));
      const stream = buildStream(0, 5.1);
      group.add(stream.group);

      [
        [-2.8, 1.9, 0.75], [-3.6, -1.7, 0.95], [2.9, 1.8, 0.8], [3.5, -1.9, 0.9],
        [-5.2, 0.3, 1.1], [5.8, -0.4, 1.05],
      ].forEach(([rx, rz, rs]) => {
        const r = createRock(rs, 0x7c8b9c);
        r.position.set(rx, -0.3, rz);
        group.add(r);
      });

      [
        [-5.2, 5.2, 1.1, 0], [5.0, 4.8, 1.2, 1], [-5.4, -5.6, 1.3, 2],
        [5.2, -5.0, 1.15, 0], [-3.2, -10.2, 1.25, 1], [3.5, -10.0, 1.1, 2],
      ].forEach(([tx, tz, ts, tp]) => {
        const t = createPineTree(ts, tp);
        t.position.set(tx, -0.35, tz);
        group.add(t);
      });

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, flat);
      group.add(tcGroup);

      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.8) * 0.16;
          stream.update(dt, elapsed);
        },
      };
    },
  };
}

// ============================================================================
// HOLE 3: SUMMIT WINDMILL — Clear panoramic sightline + fade-through windmill!
// ============================================================================
function createHole3() {
  const minX = -1.9;
  const maxX = 1.9;
  const minZ = -7.5;
  const maxZ = 7.4;

  const gateHalfW = 0.72;
  const pillarHalfD = 0.56;

  function heightAt(x, z) {
    if (z >= -2.2) return 0;
    if (z <= -4.4) return 0.38;
    const t = (-2.2 - z) / 2.2;
    return 0.38 * 0.5 * (1 - Math.cos(Math.PI * t));
  }

  function normalAt(x, z) {
    if (z >= -2.2 || z <= -4.4) return { x: 0, y: 1, z: 0 };
    const t = (-2.2 - z) / 2.2;
    const dhdz = (-0.38 * Math.PI * 0.5 * Math.sin(Math.PI * t)) / 2.2;
    const len = Math.hypot(1, dhdz);
    return { x: 0, y: 1 / len, z: -dhdz / len };
  }

  const tee = { x: 0, z: 5.9 };
  const cup = { x: 0, z: -5.8 };

  const walls = [
    { x1: minX, z1: maxZ, x2: minX, z2: minZ, restitution: 0.72, material: 'wood' },
    { x1: maxX, z1: maxZ, x2: maxX, z2: minZ, restitution: 0.72, material: 'wood' },
    { x1: minX, z1: maxZ, x2: maxX, z2: maxZ, restitution: 0.72, material: 'wood' },
    { x1: minX, z1: minZ, x2: maxX, z2: minZ, restitution: 0.72, material: 'wood' },

    { x1: minX, z1: pillarHalfD, x2: -gateHalfW, z2: pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: -gateHalfW, z1: pillarHalfD, x2: -gateHalfW, z2: -pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: -gateHalfW, z1: -pillarHalfD, x2: minX, z2: -pillarHalfD, restitution: 0.75, material: 'stone' },

    { x1: gateHalfW, z1: pillarHalfD, x2: maxX, z2: pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: gateHalfW, z1: pillarHalfD, x2: gateHalfW, z2: -pillarHalfD, restitution: 0.75, material: 'stone' },
    { x1: gateHalfW, z1: -pillarHalfD, x2: maxX, z2: -pillarHalfD, restitution: 0.75, material: 'stone' },
  ];

  const windmill = {
    z: 1.22,
    hubX: 0,
    hubY: 1.62,
    bladeLength: 1.54,
    bladeHalfW: 0.16,
    angle: 0.6,
    speed: 1.05,
  };

  return {
    id: 3,
    name: 'Summit Windmill',
    par: 3,
    tee,
    cup,
    walls,
    circles: [],
    movingBoxes: [],
    windmill,
    // Elevated slight-diagonal angle so the green & flagstick past the windmill are clearly visible from the tee!
    cameraPreset: { yaw: 0.34, pitch: 0.44, dist: 9.2 },
    surfaceAt(x, z) {
      if (x < minX - 0.25 || x > maxX + 0.25 || z < minZ - 0.25 || z > maxZ + 0.25) {
        return { height: -0.35, normal: { x: 0, y: 1, z: 0 }, type: 'oob', friction: 0.8 };
      }
      return { height: heightAt(x, z), normal: normalAt(x, z), type: 'fairway', friction: 0.55 };
    },
    buildMesh() {
      const group = new THREE.Group();
      group.add(buildContouredFairway(minX, maxX, minZ, maxZ, heightAt, 30));

      group.add(buildRail(minX - 0.08, maxZ + 0.08, minX - 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(maxX + 0.08, maxZ + 0.08, maxX + 0.08, minZ - 0.08, heightAt));
      group.add(buildRail(minX - 0.08, maxZ + 0.08, maxX + 0.08, maxZ + 0.08, heightAt));
      group.add(buildRail(minX - 0.08, minZ - 0.08, maxX + 0.08, minZ - 0.08, heightAt));

      const wmBuilt = buildWindmillStructure(maxX, gateHalfW, pillarHalfD, 0, windmill);
      group.add(wmBuilt.group);

      [
        [-4.5, 4.6, 1.15, 0, true], [4.6, 4.2, 1.05, 1, false],
        [-4.8, -0.6, 1.3, 2, true], [4.8, -0.9, 1.25, 0, true],
        [-4.2, -6.4, 1.2, 1, true], [4.4, -6.2, 1.35, 2, true],
        [-2.2, -10.0, 1.1, 0, true], [2.4, -10.2, 1.15, 1, true],
      ].forEach(([tx, tz, ts, tp, snowy]) => {
        const t = createPineTree(ts, tp, snowy);
        t.position.set(tx, -0.35, tz);
        group.add(t);
      });

      const { group: tcGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, heightAt);
      group.add(tcGroup);

      return {
        group,
        flagGroup,
        fadeMeshes: wmBuilt.fadeMeshes,
        update(dt, elapsed) {
          windmill.angle = (windmill.angle + windmill.speed * dt) % (Math.PI * 2);
          wmBuilt.rotorPivot.rotation.z = windmill.angle;
          flagMesh.rotation.y = Math.sin(elapsed * 4.1) * 0.18;
        },
      };
    },
  };
}

export function createCourseHoles() {
  return [
    createHole1(),
    createHole2(),
    createHole3(),
    createHole4(),
    createHole5(),
    createHole6(),
    createHole7(),
    createHole8(),
    createHole9(),
    createHole10(),
    createHole11(),
    createHole12(),
    createHole13(),
    createHole14(),
    createHole15(),
  ].map((hole) => ({ ...hole, number: hole.id }));
}
