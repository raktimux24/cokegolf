import * as THREE from 'three';
import { BALL_RADIUS } from '../holes.js';

const R = BALL_RADIUS;

// Seeded, so a planet has the same continents on every device
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const textures = new Map();

// Draws a texture that wraps around the ball once, and keeps it for the next ball that needs it
function wrapTexture(key, draw) {
  if (!textures.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    draw(canvas.getContext('2d'), 256, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    textures.set(key, tex);
  }
  return textures.get(key);
}

function drawPlanet(ctx, w, h) {
  ctx.fillStyle = '#2f5fd0';
  ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(77);
  const blob = (x, y, r, color) => {
    ctx.fillStyle = color;
    for (const wrap of [-w, 0, w]) {
      ctx.beginPath();
      ctx.arc(x + wrap, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  // Coral land rather than green, so the ball stands out on the grass
  for (let c = 0; c < 6; c++) {
    const cx = (c + 0.2 + rand() * 0.5) * (w / 6);
    const cy = h * (0.3 + rand() * 0.42);
    for (let i = 0; i < 9; i++) {
      blob(cx + (rand() - 0.5) * 30, cy + (rand() - 0.5) * 24, 4 + rand() * 7, i < 6 ? '#ff8a5c' : '#ffc27a');
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, 11);
  ctx.fillRect(0, h - 11, w, 11);
  for (let x = 0; x < w; x += 16) {
    blob(x, 11, 4 + rand() * 4, '#ffffff');
    blob(x, h - 11, 4 + rand() * 4, '#ffffff');
  }
}

function drawDisco(ctx, w, h) {
  const rand = seededRandom(5);
  const tints = ['#ffffff', '#dfe7f5', '#aebbd3', '#8494b5', '#ff9ad5', '#8fe3ff', '#ffe08a'];
  const rows = 10;
  const cols = 20;
  ctx.fillStyle = '#4c5875';
  ctx.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = tints[Math.floor(rand() * rand() * tints.length * 1.4) % tints.length];
      ctx.fillRect((c * w) / cols + 1, (r * h) / rows + 1, w / cols - 1.6, h / rows - 1.6);
    }
  }
}

function drawBeach(ctx, w, h) {
  const panels = ['#ff4d5e', '#ffffff', '#ffc93c', '#ffffff', '#2b8cff', '#ffffff'];
  panels.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect((i * w) / panels.length, 0, w / panels.length + 1, h);
  });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
}

// Packed snow with soft blue hollows, so it shows its spin and stands out on the ice
function drawSnowball(ctx, w, h) {
  ctx.fillStyle = '#eef7ff';
  ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(19);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [rand() * w, h * (0.12 + rand() * 0.76), 5 + rand() * 10];
    for (const wrap of [-w, 0, w]) {
      ctx.fillStyle = i % 3 ? '#a9d0ee' : '#7fb4de';
      ctx.beginPath();
      ctx.ellipse(x + wrap, y, r * 1.3, r, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x + wrap - r * 0.25, y - r * 0.35, r * 1.1, r * 0.75, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPearl(ctx, w, h) {
  const bands = ['#ffd9e6', '#fff4ea', '#c8f0ee', '#e3d6ff', '#fff4ea', '#ffd0dd', '#bfeaf2', '#ffd9e6'];
  const sheen = ctx.createLinearGradient(0, 0, w, 0);
  bands.forEach((color, i) => sheen.addColorStop(i / (bands.length - 1), color));
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = ['rgba(255,150,190,.5)', 'rgba(110,205,220,.5)'][i % 2];
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * (0.2 + i * 0.2) + Math.sin((x / w) * Math.PI * 4 + i) * 9);
    ctx.stroke();
  }
}

function drawTiger(ctx, w, h) {
  ctx.fillStyle = '#ff9a2e';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff1d8';
  ctx.fillRect(0, h * 0.86, w, h * 0.14);
  ctx.fillStyle = '#2b1a12';
  const rand = seededRandom(43);
  for (let i = 0; i < 12; i++) {
    const x = (i + 0.5) * (w / 12);
    const down = i % 2 === 0;
    const len = h * (0.45 + rand() * 0.2);
    const [top, tip] = down ? [0, len] : [h, h - len];
    const lean = (rand() - 0.5) * 18;
    ctx.beginPath();
    ctx.moveTo(x - 8, top);
    ctx.quadraticCurveTo(x + lean - 5, (top + tip) / 2, x + lean, tip);
    ctx.quadraticCurveTo(x + lean + 6, (top + tip) / 2, x + 7, top);
    ctx.fill();
  }
}

function drawPumpkin(ctx, w, h) {
  for (let x = 0; x < w; x++) {
    const rib = Math.abs(Math.sin((x / w) * Math.PI * 9));
    ctx.fillStyle = `rgb(${200 + rib * 55}, ${78 + rib * 60}, ${10 + rib * 18})`;
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.fillStyle = '#4e7a2a';
  ctx.fillRect(0, 0, w, 13);
  // A lit face on both sides, so one of them is usually in view
  for (const mid of [w * 0.25, w * 0.75]) {
    const shape = (points) => {
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(mid + x, h * 0.5 + y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    ctx.fillStyle = '#ffe96b';
    ctx.strokeStyle = '#5a2408';
    ctx.lineWidth = 3;
    shape([[-26, -8], [-8, -8], [-17, -26]]);
    shape([[26, -8], [8, -8], [17, -26]]);
    shape([[-30, 6], [-15, 13], [-10, 7], [-3, 15], [3, 15], [10, 7], [15, 13], [30, 6], [18, 27], [-18, 27]]);
  }
}

function drawGalaxy(ctx, w, h) {
  ctx.fillStyle = '#1b1147';
  ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(91);
  const cloud = (x, y, r, color) => {
    for (const wrap of [-w, 0, w]) {
      const glow = ctx.createRadialGradient(x + wrap, y, 0, x + wrap, y, r);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(27, 17, 71, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x + wrap - r, y - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 12; i++) {
    const x = (i / 12) * w;
    const color = ['rgba(255, 92, 190, .85)', 'rgba(110, 120, 255, .8)', 'rgba(60, 220, 255, .75)'][i % 3];
    cloud(x, h * (0.5 + 0.24 * Math.sin((i / 12) * Math.PI * 4)), 24 + rand() * 14, color);
  }
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = i % 4 ? '#ffffff' : '#ffe9a0';
    const size = 1 + rand() * 2.4;
    ctx.fillRect(rand() * w, h * (0.08 + rand() * 0.84), size, size);
  }
}

function drawHalo(ctx, w, h) {
  const halo = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h / 2);
  halo.addColorStop(0, 'rgba(40, 225, 255, 0.95)');
  halo.addColorStop(0.45, 'rgba(40, 215, 255, 0.5)');
  halo.addColorStop(1, 'rgba(40, 200, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
}

function ballMesh(material) {
  return new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), material);
}

// Lights itself up a little, so it still reads in the dark of its own map
function glowing(group, key, draw, amount) {
  const map = wrapTexture(key, draw);
  group.add(
    ballMesh(
      new THREE.MeshStandardMaterial({ map, roughness: 0.45, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: amount })
    )
  );
}

const BUILDERS = {
  // Crisp white golf ball with an orange stripe that shows its spin
  classic(group) {
    group.add(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(R, 2),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.05 })
      ),
      new THREE.Mesh(
        new THREE.TorusGeometry(R * 0.99, 0.014, 6, 18),
        new THREE.MeshStandardMaterial({ color: 0xf2600c, roughness: 0.35 })
      )
    );
  },

  planet(group) {
    group.add(ballMesh(new THREE.MeshStandardMaterial({ map: wrapTexture('planet', drawPlanet), roughness: 0.6 })));
  },

  donut(group) {
    const ring = R * 0.62;
    const tube = R * 0.38;
    const dough = new THREE.Mesh(
      new THREE.TorusGeometry(ring, tube * 0.94, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0xd99a4e, roughness: 0.75 })
    );
    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(ring, tube * 0.98, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0xff6fae, roughness: 0.3 })
    );
    icing.scale.z = 0.72;
    icing.position.z = tube * 0.27;
    group.add(dough, icing);

    // Sprinkles sit on the icing, inside the size of a normal ball
    const colors = [0xffffff, 0xffd84a, 0x4fd6ff, 0x7a4dff];
    const mats = colors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
    const geo = new THREE.BoxGeometry(R * 0.2, R * 0.065, R * 0.065);
    const rand = seededRandom(31);
    for (let i = 0; i < 16; i++) {
      const around = (i / 16) * Math.PI * 2 + rand() * 0.2;
      const across = (rand() - 0.5) * tube * 1.1;
      const sprinkle = new THREE.Mesh(geo, mats[i % mats.length]);
      const height = Math.sqrt(1 - (across / tube) ** 2) * tube * 0.7 + tube * 0.27;
      sprinkle.position.set(Math.cos(around) * (ring + across), Math.sin(around) * (ring + across), height);
      sprinkle.rotation.z = rand() * Math.PI;
      group.add(sprinkle);
    }
  },

  orb(group) {
    group.add(
      ballMesh(
        new THREE.MeshStandardMaterial({ color: 0x14b4dc, emissive: 0x00b7e8, emissiveIntensity: 0.55, roughness: 0.15 })
      )
    );
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: wrapTexture('halo', drawHalo),
        transparent: true,
        depthWrite: false,
        polygonOffset: true, // A little nearer the camera, or the ground would cut the glow off in a line
        polygonOffsetUnits: -9000,
      })
    );
    halo.scale.set(R * 8.4, R * 4.2, 1); // The texture is twice as wide as it's tall
    group.add(halo);
  },

  disco(group) {
    const map = wrapTexture('disco', drawDisco);
    const material = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.25,
      metalness: 0.15,
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: 0.25,
      flatShading: true,
    });
    group.add(new THREE.Mesh(new THREE.SphereGeometry(R, 20, 10), material));
  },

  beach(group) {
    group.add(ballMesh(new THREE.MeshStandardMaterial({ map: wrapTexture('beach', drawBeach), roughness: 0.35 })));
  },

  snowball(group) {
    group.add(ballMesh(new THREE.MeshStandardMaterial({ map: wrapTexture('snowball', drawSnowball), roughness: 0.95 })));
  },

  pearl(group) {
    group.add(
      ballMesh(new THREE.MeshStandardMaterial({ map: wrapTexture('pearl', drawPearl), roughness: 0.12, metalness: 0.2 }))
    );
  },

  tiger(group) {
    group.add(ballMesh(new THREE.MeshStandardMaterial({ map: wrapTexture('tiger', drawTiger), roughness: 0.7 })));
  },

  pumpkin(group) {
    glowing(group, 'pumpkin', drawPumpkin, 0.35);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(R * 0.08, R * 0.16, R * 0.12, 6),
      new THREE.MeshStandardMaterial({ color: 0x3f6b22, roughness: 0.9 })
    );
    stem.position.y = R * 0.98;
    group.add(stem);
  },

  galaxy(group) {
    glowing(group, 'galaxy', drawGalaxy, 0.7);
  },
};

// Builds a ball around its own centre. A see-through one is for ghosts
export function createBall(skinId, { opacity = 1 } = {}) {
  const group = new THREE.Group();
  (BUILDERS[skinId] || BUILDERS.classic)(group);
  group.traverse((part) => {
    if (!part.material) return;
    if (part.isMesh) {
      part.castShadow = opacity === 1;
      part.receiveShadow = opacity === 1;
    }
    part.userData.fullOpacity = part.material.opacity;
  });
  if (opacity < 1) setBallOpacity(group, opacity);
  return group;
}

export function setBallOpacity(ball, opacity) {
  ball.traverse((part) => {
    if (!part.material) return;
    part.material.transparent = true;
    part.material.opacity = part.userData.fullOpacity * opacity;
  });
}

// Textures stay cached; everything else goes
export function disposeBall(ball) {
  ball.traverse((part) => {
    if (part.isMesh) part.geometry.dispose();
    part.material?.dispose();
  });
}

const rollAxis = new THREE.Vector3();

// Turns the ball as far as rolling dx, dz along the ground would
export function rollBall(ball, dx, dz) {
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-5) return;
  rollAxis.set(dz / dist, 0, -dx / dist);
  ball.rotateOnWorldAxis(rollAxis, dist / R);
}
