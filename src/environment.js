import * as THREE from 'three';

// Deterministic pseudo-random generator for reproducible scenic placement
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Create a vibrant gradient sky dome
export function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(180, 24, 16);
  const pos = skyGeo.attributes.position;
  const colors = [];
  const topColor = new THREE.Color(0x2d8be8);
  const midColor = new THREE.Color(0x74c7f8);
  const horizonColor = new THREE.Color(0xfff1d6);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y + 15) / 145));
    if (t < 0.32) {
      tmp.lerpColors(horizonColor, midColor, t / 0.32);
    } else {
      tmp.lerpColors(midColor, topColor, (t - 0.32) / 0.68);
    }
    colors.push(tmp.r, tmp.g, tmp.b);
  }

  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);

  // Warm sun disc
  const sunGeo = new THREE.IcosahedronGeometry(7.5, 1);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff6c4, fog: false });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(58, 72, -88);
  sky.add(sun);

  return sky;
}

// Create a single faceted snow-capped low-poly mountain peak
function createMountainPeak(radius, height, seed) {
  const rand = mulberry32(seed);
  const geo = new THREE.ConeGeometry(radius, height, 7, 4);
  geo.translate(0, height / 2, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hNorm = y / height;
    if (hNorm > 0.05 && hNorm < 0.98) {
      const jitter = (1 - hNorm) * radius * 0.16;
      pos.setXYZ(
        i,
        x + (rand() - 0.5) * jitter,
        y + (rand() - 0.5) * height * 0.06,
        z + (rand() - 0.5) * jitter
      );
    }
  }
  geo.computeVertexNormals();

  // Convert to non-indexed for crisp faceted low-poly color bands
  const nonIndexed = geo.toNonIndexed();
  const nPos = nonIndexed.attributes.position;
  const colors = [];

  const grassColor = new THREE.Color(0x4b9459);
  const rockColor1 = new THREE.Color(0x6d7d91);
  const rockColor2 = new THREE.Color(0x8291a5);
  const snowColor = new THREE.Color(0xf8fbff);
  const iceTint = new THREE.Color(0xddeeff);

  for (let i = 0; i < nPos.count; i += 3) {
    const avgY = (nPos.getY(i) + nPos.getY(i + 1) + nPos.getY(i + 2)) / 3;
    const hNorm = avgY / height;
    const variation = (rand() - 0.5) * 0.06;
    let c;
    if (hNorm + variation > 0.52) {
      c = rand() > 0.3 ? snowColor : iceTint;
    } else if (hNorm + variation > 0.2) {
      c = rand() > 0.5 ? rockColor1 : rockColor2;
    } else {
      c = grassColor;
    }
    for (let k = 0; k < 3; k++) {
      colors.push(c.r, c.g, c.b);
    }
  }

  nonIndexed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  nonIndexed.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(nonIndexed, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// Create a stylized low-poly pine tree
export function createPineTree(scale = 1, paletteIdx = 0, snowy = false) {
  const group = new THREE.Group();

  const palettes = [
    [0x1c6b4a, 0x24825a, 0x2d9969],
    [0x195e4c, 0x22775f, 0x2e8f72],
    [0x287846, 0x359456, 0x45ad66],
  ];
  const shades = palettes[paletteIdx % palettes.length];

  // Trunk
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.0, 6);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x7c4d32,
    flatShading: true,
    roughness: 0.9,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // 3 stacked foliage tiers
  const tiers = [
    { r: 1.15, h: 1.75, y: 1.55, color: shades[0] },
    { r: 0.9, h: 1.55, y: 2.45, color: shades[1] },
    { r: 0.62, h: 1.35, y: 3.25, color: snowy ? 0xf2f8ff : shades[2] },
  ];

  tiers.forEach((tier, i) => {
    const coneGeo = new THREE.ConeGeometry(tier.r, tier.h, 6);
    const coneMat = new THREE.MeshStandardMaterial({
      color: tier.color,
      flatShading: true,
      roughness: 0.82,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = tier.y;
    cone.rotation.y = i * 0.55;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
  });

  group.scale.setScalar(scale);
  return group;
}

// Low-poly boulder
export function createRock(scale = 1, color = 0x8a97a6) {
  const geo = new THREE.DodecahedronGeometry(0.65, 0);
  const mat = new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: 0.9,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(scale * 1.15, scale * 0.72, scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Low-poly wildflower cluster
function createFlowerPatch(seed) {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  const petalColors = [0xff5964, 0xffd166, 0xffffff, 0xc77dff, 0xff9f1c];
  const color = petalColors[Math.floor(rand() * petalColors.length)];

  const count = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const flower = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6 })
    );
    flower.position.set((rand() - 0.5) * 0.6, 0.14 + rand() * 0.08, (rand() - 0.5) * 0.6);
    group.add(flower);
  }
  return group;
}

// Build the full alpine valley backdrop + drifting clouds
export function createMountainEnvironment(scene) {
  const envGroup = new THREE.Group();
  const rand = mulberry32(4207);

  // Sky dome
  envGroup.add(createSkyDome());

  // Undulating alpine valley ground
  const groundGeo = new THREE.PlaneGeometry(240, 240, 38, 38);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const dist = Math.hypot(x, z);
    // Keep central course plateau relatively flat at y = -0.35
    let y = -0.35;
    if (dist > 16) {
      const t = Math.min(1, (dist - 16) / 36);
      y +=
        t *
        (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 3.8 +
          Math.sin((x + z) * 0.05) * 2.5 +
          t * 5.2);
    }
    gPos.setY(i, y);
  }
  groundGeo.computeVertexNormals();
  const nonIdxGround = groundGeo.toNonIndexed();
  const gp = nonIdxGround.attributes.position;
  const gColors = [];
  const meadowA = new THREE.Color(0x52b768);
  const meadowB = new THREE.Color(0x46a65d);
  const meadowHi = new THREE.Color(0x63c474);
  for (let i = 0; i < gp.count; i += 3) {
    const r = rand();
    const c = r < 0.35 ? meadowA : r < 0.7 ? meadowB : meadowHi;
    for (let k = 0; k < 3; k++) gColors.push(c.r, c.g, c.b);
  }
  nonIdxGround.setAttribute('color', new THREE.Float32BufferAttribute(gColors, 3));
  nonIdxGround.computeVertexNormals();

  const ground = new THREE.Mesh(
    nonIdxGround,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.92,
    })
  );
  ground.receiveShadow = true;
  envGroup.add(ground);

  // Surrounding ring of majestic snow-capped peaks framing the horizon
  const peakCount = 20;
  for (let i = 0; i < peakCount; i++) {
    const angle = (i / peakCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const dist = 48 + rand() * 24;
    const height = 16 + rand() * 14;
    const radius = 11 + rand() * 8;
    const peak = createMountainPeak(radius, height, 100 + i * 37);
    peak.position.set(Math.cos(angle) * dist, -1.5, Math.sin(angle) * dist);
    peak.rotation.y = rand() * Math.PI * 2;
    envGroup.add(peak);

    // Secondary shoulder peak for richer alpine silhouettes
    if (rand() > 0.3) {
      const sub = createMountainPeak(radius * 0.68, height * 0.68, 500 + i * 19);
      const offsetA = angle + (rand() > 0.5 ? 0.14 : -0.14);
      sub.position.set(
        Math.cos(offsetA) * (dist - 5),
        -1.5,
        Math.sin(offsetA) * (dist - 5)
      );
      envGroup.add(sub);
    }
  }

  // Hero snow-capped alpine trio framed cleanly above the flagstick (-Z horizon)
  const heroPeaks = [
    { x: -16, z: -48, r: 13, h: 17.5, seed: 801 },
    { x: 1, z: -54, r: 16, h: 21.5, seed: 802 },
    { x: 18, z: -47, r: 12.5, h: 16.5, seed: 803 },
  ];
  heroPeaks.forEach((hp) => {
    const p = createMountainPeak(hp.r, hp.h, hp.seed);
    p.position.set(hp.x, -1.5, hp.z);
    envGroup.add(p);
  });

  // Outer ring of pine trees framing the valley (kept well clear of the central course area)
  for (let i = 0; i < 68; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 17.5 + rand() * 28;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    // Leave a slight breathing corridor around the front/back axis of the course
    if (Math.abs(x) < 6.5 && Math.abs(z) < 16) continue;
    const scale = 0.8 + rand() * 0.95;
    const snowy = dist > 33 && rand() > 0.45;
    const tree = createPineTree(scale, i % 3, snowy);
    tree.position.set(x, -0.35, z);
    tree.rotation.y = rand() * Math.PI * 2;
    envGroup.add(tree);
  }

  // Scattered scenic boulders & wildflowers
  for (let i = 0; i < 24; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 12 + rand() * 18;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) < 6.5 && Math.abs(z) < 15) continue;
    const rock = createRock(0.6 + rand() * 0.9);
    rock.position.set(x, -0.1, z);
    rock.rotation.set(rand(), rand(), rand());
    envGroup.add(rock);
  }

  for (let i = 0; i < 26; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 8.5 + rand() * 14;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) < 5.5 && Math.abs(z) < 14) continue;
    const patch = createFlowerPatch(900 + i * 13);
    patch.position.set(x, -0.32, z);
    envGroup.add(patch);
  }

  // Low-poly drifting clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    flatShading: true,
    roughness: 0.95,
  });

  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(
        new THREE.IcosahedronGeometry(2.1 + rand() * 1.4, 0),
        cloudMat
      );
      puff.position.set((p - puffs / 2) * 2.1, (rand() - 0.5) * 0.7, (rand() - 0.5) * 1.1);
      puff.scale.y = 0.62;
      cloud.add(puff);
    }
    cloud.position.set(
      (rand() - 0.5) * 140,
      26 + rand() * 18,
      (rand() - 0.5) * 140
    );
    cloud.userData.speed = 0.45 + rand() * 0.55;
    envGroup.add(cloud);
    clouds.push(cloud);
  }

  scene.add(envGroup);

  return {
    group: envGroup,
    update(dt) {
      for (const c of clouds) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 85) c.position.x = -85;
      }
    },
  };
}
