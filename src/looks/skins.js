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
