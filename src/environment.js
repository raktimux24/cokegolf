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

// Draw authentic Spencerian-style Coca-Cola script with classic top & bottom C-flourishes
function drawCocaColaWordmark(ctx, cx, cy, fontSize, text = 'Coca-Cola') {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.font = `${fontSize}px "Satisfy", Georgia, cursive`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy);

  if (text === 'Coca-Cola') {
    const w = ctx.measureText(text).width;
    const leftX = cx - w * 0.45;
    const midX = cx + w * 0.04;
    const rightX = cx + w * 0.46;

    // Top Spencerian swash sweeping from the first 'C' over 'oca'
    ctx.lineWidth = Math.max(3, fontSize * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leftX + w * 0.06, cy - fontSize * 0.34);
    ctx.bezierCurveTo(
      leftX + w * 0.16,
      cy - fontSize * 0.56,
      midX - w * 0.12,
      cy - fontSize * 0.52,
      midX - w * 0.02,
      cy - fontSize * 0.32
    );
    ctx.stroke();

    // Bottom Spencerian tail sweeping from the second 'C' under 'ola'
    ctx.beginPath();
    ctx.moveTo(midX + w * 0.03, cy + fontSize * 0.28);
    ctx.bezierCurveTo(
      midX + w * 0.14,
      cy + fontSize * 0.44,
      rightX - w * 0.08,
      cy + fontSize * 0.42,
      rightX + w * 0.02,
      cy + fontSize * 0.24
    );
    ctx.stroke();
  }
  ctx.restore();
}

// Procedural high-DPI Coca-Cola Arena banner texture
function createCokeBannerTexture(headline = 'Coca-Cola', subtitle = 'ALPINE ARENA') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const paint = () => {
    // Iconic Coca-Cola Red gradient
    const grad = ctx.createLinearGradient(0, 0, 1024, 320);
    grad.addColorStop(0, '#e30613');
    grad.addColorStop(0.5, '#f40009');
    grad.addColorStop(1, '#c4000a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 320);

    // Subtle white inner border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 996, 292);

    // Classic white dynamic ribbon wave
    ctx.beginPath();
    ctx.moveTo(0, 245);
    ctx.bezierCurveTo(260, 195, 420, 295, 720, 235);
    ctx.bezierCurveTo(860, 205, 950, 225, 1024, 210);
    ctx.lineTo(1024, 245);
    ctx.bezierCurveTo(930, 260, 840, 235, 700, 265);
    ctx.bezierCurveTo(410, 320, 250, 225, 0, 272);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fill();

    // Script wordmark with shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    drawCocaColaWordmark(ctx, 512, 132, 134, headline);
    ctx.restore();

    // Crisp subtitle badge
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subtitle, 512, 278);

    tex.needsUpdate = true;
  };

  paint();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(paint);
  }
  return tex;
}

// Wraparound Coca-Cola can label texture
function createCokeCanTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const paint = () => {
    ctx.fillStyle = '#f40009';
    ctx.fillRect(0, 0, 1024, 512);

    // Silver top & bottom rim bands
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 1024, 24);
    ctx.fillRect(0, 488, 1024, 24);

    // White dynamic wave
    ctx.beginPath();
    ctx.moveTo(0, 355);
    ctx.bezierCurveTo(280, 280, 520, 420, 1024, 330);
    ctx.lineTo(1024, 366);
    ctx.bezierCurveTo(520, 456, 280, 316, 0, 388);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    drawCocaColaWordmark(ctx, 256, 232, 86, 'Coca-Cola');
    drawCocaColaWordmark(ctx, 768, 232, 86, 'Coca-Cola');
    tex.needsUpdate = true;
  };

  paint();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(paint);
  }
  return tex;
}

function createCokeBillboard(width, height, headline, subtitle, bannerTex) {
  const group = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({ color: 0x7c4d32, flatShading: true, roughness: 0.85 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, flatShading: true, roughness: 0.5 });

  // Timber support posts
  [-width * 0.38, width * 0.38].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, height + 1.35, 0.24), postMat);
    post.position.set(px, (height + 1.35) / 2, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  });

  // White frame backing
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, height + 0.22, 0.16), frameMat);
  frame.position.set(0, height / 2 + 1.1, 0);
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  // Front & back Coca-Cola branded faces
  const faceMat = new THREE.MeshStandardMaterial({
    map: bannerTex || createCokeBannerTexture(headline, subtitle),
    roughness: 0.42,
  });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  front.position.set(0, height / 2 + 1.1, 0.09);
  group.add(front);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  back.position.set(0, height / 2 + 1.1, -0.09);
  back.rotation.y = Math.PI;
  group.add(back);

  return group;
}

function createGiantCokeCan(canTex, scale = 1) {
  const group = new THREE.Group();

  // Stone pedestal
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.12, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x8c97a6, flatShading: true, roughness: 0.9 })
  );
  base.position.y = 0.225;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Main cylindrical can body
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 1.95, 18),
    new THREE.MeshStandardMaterial({ map: canTex, roughness: 0.28, metalness: 0.18 })
  );
  body.position.y = 0.45 + 0.975;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Tapered silver aluminum top & bottom bevels
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.72 });
  const topRim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.18, 18), silverMat);
  topRim.position.y = 0.45 + 1.95 + 0.09;
  topRim.castShadow = true;
  group.add(topRim);

  const botRim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.58, 0.14, 18), silverMat);
  botRim.position.y = 0.45 + 0.07;
  group.add(botRim);

  group.scale.setScalar(scale);
  return group;
}

function createCokeUmbrella(x, z) {
  const group = new THREE.Group();
  group.position.set(x, -0.35, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 2.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.5 })
  );
  pole.position.y = 1.1;
  pole.castShadow = true;
  group.add(pole);

  // Alternating red & white low-poly canopy wedges
  const canopy = new THREE.Group();
  canopy.position.y = 2.05;
  const redMat = new THREE.MeshStandardMaterial({ color: 0xf40009, flatShading: true, roughness: 0.5 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, flatShading: true, roughness: 0.55 });
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const wedge = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 0.52, 3, 1, false),
      i % 2 === 0 ? redMat : whiteMat
    );
    wedge.rotation.y = (i / segs) * Math.PI * 2;
    wedge.scale.set(0.45, 1, 1);
    wedge.position.set(Math.sin(wedge.rotation.y) * 0.45, 0, Math.cos(wedge.rotation.y) * 0.45);
    wedge.castShadow = true;
    canopy.add(wedge);
  }
  group.add(canopy);

  // Little wooden bistro table underneath
  const table = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: 0xc98a52, flatShading: true, roughness: 0.8 })
  );
  table.position.y = 0.78;
  table.castShadow = true;
  group.add(table);

  return group;
}

// Low-poly alpine cow with animated legs and grazing head
function createAlpineCow(seed = 1) {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  const isBrown = rand() > 0.55;
  const baseColor = isBrown ? 0x8d5b3e : 0xfffaf0;
  const spotColor = isBrown ? 0xfffaf0 : 0x2d333b;

  const bodyMat = new THREE.MeshStandardMaterial({ color: baseColor, flatShading: true, roughness: 0.85 });
  const spotMat = new THREE.MeshStandardMaterial({ color: spotColor, flatShading: true, roughness: 0.85 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xf4a6a6, flatShading: true, roughness: 0.75 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xf3e5ab, flatShading: true, roughness: 0.7 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 1.05), bodyMat);
  torso.position.y = 0.62;
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Cute cow spots
  const spot1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.36), spotMat);
  spot1.position.set(0, 0.68, 0.12);
  group.add(spot1);
  const spot2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.24), spotMat);
  spot2.position.set(0, 0.56, -0.32);
  group.add(spot2);

  // Articulated head group (tilts down to graze)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.76, 0.55);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.42), bodyMat);
  head.position.set(0, 0.04, 0.16);
  head.castShadow = true;
  headGroup.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.16), snoutMat);
  snout.position.set(0, -0.05, 0.4);
  headGroup.add(snout);

  [-0.17, 0.17].forEach((hx) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 5), hornMat);
    horn.position.set(hx, 0.27, 0.1);
    horn.rotation.z = hx > 0 ? -0.35 : 0.35;
    headGroup.add(horn);
  });
  group.add(headGroup);

  // 4 legs
  const legs = [];
  const legGeo = new THREE.BoxGeometry(0.14, 0.42, 0.14);
  [
    [-0.18, 0.21, 0.34],
    [0.18, 0.21, 0.34],
    [-0.18, 0.21, -0.34],
    [0.18, 0.21, -0.34],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, spotMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    group.add(leg);
    legs.push(leg);
  });

  group.userData = { headGroup, legs };
  return group;
}

// Low-poly flying alpine bird with flapping wings
function createFlyingBird(color = 0xffffff) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf5b726, flatShading: true, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 5), bodyMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 4), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.z = 0.25;
  group.add(beak);

  const leftWingPivot = new THREE.Group();
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.18), bodyMat);
  leftWing.position.set(-0.23, 0, -0.02);
  leftWingPivot.add(leftWing);
  group.add(leftWingPivot);

  const rightWingPivot = new THREE.Group();
  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.18), bodyMat);
  rightWing.position.set(0.23, 0, -0.02);
  rightWingPivot.add(rightWing);
  group.add(rightWingPivot);

  group.userData = { leftWingPivot, rightWingPivot };
  return group;
}

// Build the full alpine valley backdrop + drifting clouds + Coca-Cola Arena branding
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

  // ---- Coca-Cola Alpine Arena Branding ----
  const mainBannerTex = createCokeBannerTexture('Coca-Cola', 'ALPINE MINI GOLF ARENA');
  const sideBannerTex = createCokeBannerTexture('Coca-Cola', 'ICE COLD REFRESHMENT');
  const canTex = createCokeCanTexture();

  // Hero stadium billboard behind the course horizon (-Z)
  const heroBoard = createCokeBillboard(6.4, 2.0, 'Coca-Cola', 'ALPINE MINI GOLF ARENA', mainBannerTex);
  heroBoard.position.set(0, -0.35, -14.2);
  envGroup.add(heroBoard);

  // Angled side stadium boards framing the left & right meadow
  const leftBoard = createCokeBillboard(4.6, 1.5, 'Coca-Cola', 'ICE COLD REFRESHMENT', sideBannerTex);
  leftBoard.position.set(-9.4, -0.35, -3.2);
  leftBoard.rotation.y = 0.72;
  envGroup.add(leftBoard);

  const rightBoard = createCokeBillboard(4.6, 1.5, 'Coca-Cola', 'ICE COLD REFRESHMENT', sideBannerTex);
  rightBoard.position.set(10.6, -0.35, -2.0);
  rightBoard.rotation.y = -0.78;
  envGroup.add(rightBoard);

  // Giant iconic Coca-Cola cans on stone plinths
  const leftCan = createGiantCokeCan(canTex, 1.05);
  leftCan.position.set(-7.6, -0.35, 3.8);
  leftCan.rotation.y = 0.6;
  envGroup.add(leftCan);

  const rightCan = createGiantCokeCan(canTex, 1.05);
  rightCan.position.set(8.6, -0.35, 4.4);
  rightCan.rotation.y = -0.6;
  envGroup.add(rightCan);

  // Red-and-white Coca-Cola alpine resort umbrellas
  envGroup.add(createCokeUmbrella(-8.4, -8.8));
  envGroup.add(createCokeUmbrella(9.2, -8.4));

  // ---- Meandering Alpine Cows in the outer grasslands (strictly outside all course fairways) ----
  const cows = [];
  const cowZones = [
    { cx: -14.2, cz: 7.5, rx: 2.2, rz: 2.0, speed: 0.35, phase: 0.2 },
    { cx: -14.8, cz: -6.5, rx: 2.2, rz: 2.4, speed: 0.28, phase: 1.9 },
    { cx: 14.5, cz: 6.2, rx: 2.2, rz: 2.0, speed: 0.32, phase: 3.4 },
    { cx: 15.0, cz: -7.0, rx: 2.0, rz: 2.2, speed: 0.3, phase: 4.7 },
    { cx: -9.5, cz: -19.5, rx: 2.6, rz: 1.6, speed: 0.26, phase: 2.5 },
    { cx: 9.8, cz: -19.2, rx: 2.4, rz: 1.8, speed: 0.31, phase: 5.1 },
  ];
  cowZones.forEach((zone, idx) => {
    const cow = createAlpineCow(700 + idx * 31);
    cow.userData.zone = zone;
    cow.userData.t = zone.phase;
    cow.position.set(
      zone.cx + Math.cos(zone.phase) * zone.rx,
      -0.35,
      zone.cz + Math.sin(zone.phase * 0.85) * zone.rz
    );
    envGroup.add(cow);
    cows.push(cow);
  });

  // ---- Flocks of Low-Poly Birds gliding across the alpine sky ----
  const birds = [];
  const birdColors = [0xffffff, 0xf1f5f9, 0xffe4e6];
  for (let i = 0; i < 14; i++) {
    const bird = createFlyingBird(birdColors[i % birdColors.length]);
    bird.userData.orbit = {
      cx: (rand() - 0.5) * 18,
      cz: -8 + (rand() - 0.5) * 26,
      rx: 12 + rand() * 16,
      rz: 10 + rand() * 14,
      y: 9.5 + rand() * 9.0,
      speed: (0.28 + rand() * 0.25) * (i % 2 === 0 ? 1 : -1),
      angle: rand() * Math.PI * 2,
      flapSpeed: 6.5 + rand() * 3.5,
      flapPhase: rand() * Math.PI * 2,
    };
    bird.scale.setScalar(0.85 + rand() * 0.4);
    envGroup.add(bird);
    birds.push(bird);
  }

  scene.add(envGroup);

  let envElapsed = 0;
  return {
    group: envGroup,
    update(dt) {
      envElapsed += dt;
      for (const c of clouds) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 85) c.position.x = -85;
      }

      // Animate meandering cows
      for (const cow of cows) {
        const z = cow.userData.zone;
        cow.userData.t += dt * z.speed;
        const t = cow.userData.t;
        // Occasional gentle grazing pause
        const grazeWave = Math.sin(t * 0.7);
        const isGrazing = grazeWave > 0.65;
        if (!isGrazing) {
          const nx = z.cx + Math.cos(t) * z.rx;
          const nz = z.cz + Math.sin(t * 0.85) * z.rz;
          const dx = nx - cow.position.x;
          const dz = nz - cow.position.z;
          if (Math.hypot(dx, dz) > 0.001) {
            cow.rotation.y = Math.atan2(dx, dz);
          }
          cow.position.set(nx, -0.35, nz);
        }
        const { headGroup, legs } = cow.userData;
        const targetHeadPitch = isGrazing ? 0.55 + Math.sin(envElapsed * 5) * 0.1 : Math.sin(envElapsed * 2) * 0.05;
        headGroup.rotation.x += (targetHeadPitch - headGroup.rotation.x) * Math.min(1, dt * 6);
        const legSwing = isGrazing ? 0 : Math.sin(envElapsed * 5.2) * 0.28;
        legs[0].rotation.x = legSwing;
        legs[1].rotation.x = -legSwing;
        legs[2].rotation.x = -legSwing;
        legs[3].rotation.x = legSwing;
      }

      // Animate flying birds
      for (const bird of birds) {
        const o = bird.userData.orbit;
        o.angle += dt * o.speed;
        const nx = o.cx + Math.cos(o.angle) * o.rx;
        const nz = o.cz + Math.sin(o.angle) * o.rz;
        const ny = o.y + Math.sin(envElapsed * 1.4 + o.flapPhase) * 0.45;
        const dx = nx - bird.position.x;
        const dz = nz - bird.position.z;
        if (Math.hypot(dx, dz) > 0.001) {
          bird.rotation.y = Math.atan2(dx, dz);
        }
        bird.position.set(nx, ny, nz);

        const flap = Math.sin(envElapsed * o.flapSpeed + o.flapPhase) * 0.52;
        bird.userData.leftWingPivot.rotation.z = flap;
        bird.userData.rightWingPivot.rotation.z = -flap;
      }
    },
  };
}
