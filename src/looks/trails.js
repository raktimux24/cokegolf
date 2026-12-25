import * as THREE from 'three';
import { BALL_RADIUS } from '../holes.js';
import { palette, PointCloud } from './points.js';

const JUMP = 1.2; // Further than a ball can roll in one frame, so it was put somewhere else
const spread = (amount) => (Math.random() - 0.5) * amount;

// Particles dropped at an even spacing along the ball's path, whatever the frame rate
class ParticleTrail {
  constructor(scene, { shape, max, spacing, drop }) {
    this.cloud = new PointCloud(scene, shape, max);
    this.spacing = spacing;
    this.drop = drop;
    this.last = null;
  }

  update(dt, pos, rolling) {
    if (!rolling || !this.last || distance(pos, this.last) > JUMP) {
      this.last = rolling ? { ...pos } : null;
    } else {
      const { last } = this;
      const dist = distance(pos, last);
      const count = Math.floor(dist / this.spacing);
      // From the back of the ball, so the trail doesn't cover the ball itself
      const back = dist > 0 ? (BALL_RADIUS * 0.8) / dist : 0;
      for (let i = 1; i <= count; i++) {
        const t = (i * this.spacing) / dist - back;
        this.drop(this.cloud, last.x + (pos.x - last.x) * t, last.y + (pos.y - last.y) * t, last.z + (pos.z - last.z) * t);
      }
      if (count > 0) this.last = { ...pos };
    }
    this.cloud.update(dt);
  }

  clear() {
    this.last = null;
    this.cloud.clear();
  }

  dispose() {
    this.cloud.dispose();
  }
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

const BANDS = [0xff4d5e, 0xff9a2e, 0xffd93b, 0x3ddc84, 0x38a8ff, 0x9b6bff].map((hex) => new THREE.Color(hex));
const RIBBON_POINTS = 28;
const RIBBON_LIFE = 0.75;
const RIBBON_SPACING = 0.09;
const RIBBON_WIDTH = BALL_RADIUS * 1.7;

// A flat striped band that follows the ball and fades from the far end
class RibbonTrail {
  constructor(scene, alpha) {
    this.scene = scene;
    this.alpha = alpha;
    this.points = [];
    const perPoint = BANDS.length * 2;
    this.positions = new Float32Array(RIBBON_POINTS * perPoint * 3);
    this.colors = new Float32Array(RIBBON_POINTS * perPoint * 4);
    this.geo = new THREE.BufferGeometry();
    this.attrs = [new THREE.BufferAttribute(this.positions, 3), new THREE.BufferAttribute(this.colors, 4)];
    this.geo.setAttribute('position', this.attrs[0]);
    this.geo.setAttribute('color', this.attrs[1]);
    const index = [];
    for (let i = 0; i < RIBBON_POINTS - 1; i++) {
      for (let b = 0; b < BANDS.length; b++) {
        const a = i * perPoint + b * 2;
        const c = a + perPoint;
        index.push(a, a + 1, c, c, a + 1, c + 1);
      }
    }
    this.geo.setIndex(index);
    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(dt, pos, rolling) {
    const newest = this.points[this.points.length - 1];
    if (newest && distance(pos, newest) > JUMP) this.points = [];
    this.points = this.points.filter((p) => (p.age += dt) < RIBBON_LIFE);
    const last = this.points[this.points.length - 1];
    if (rolling && (!last || distance(pos, last) >= RIBBON_SPACING)) {
      this.points.push({ ...pos, age: 0 });
      if (this.points.length > RIBBON_POINTS - 1) this.points.shift();
    }

    // The band always reaches the ball itself, not just the last spot it was measured at
    const line = rolling && this.points.length > 0 ? [...this.points, { ...pos, age: 0 }] : this.points;
    this.mesh.visible = line.length > 1;
    if (!this.mesh.visible) return;

    const perPoint = BANDS.length * 2;
    line.forEach((p, i) => {
      const before = line[Math.max(0, i - 1)];
      const after = line[Math.min(line.length - 1, i + 1)];
      const len = Math.hypot(after.x - before.x, after.z - before.z) || 1;
      const sideX = -(after.z - before.z) / len;
      const sideZ = (after.x - before.x) / len;
      const alpha = this.alpha * (1 - p.age / RIBBON_LIFE);
      BANDS.forEach((color, b) => {
        [b, b + 1].forEach((edge, e) => {
          const v = i * perPoint + b * 2 + e;
          const off = (edge / BANDS.length - 0.5) * RIBBON_WIDTH;
          this.positions.set([p.x + sideX * off, p.y - BALL_RADIUS * 0.45, p.z + sideZ * off], v * 3);
          this.colors.set([color.r, color.g, color.b, alpha], v * 4);
        });
      });
    });
    this.attrs.forEach((attr) => {
      attr.needsUpdate = true;
    });
    this.geo.setDrawRange(0, (line.length - 1) * BANDS.length * 6);
  }

  clear() {
    this.points = [];
    this.mesh.visible = false;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}

const FLAKES = palette(0xffffff, 0xcfeaff);
const SPARKLES = [palette(0xfff2a8, 0xffc21f), palette(0xffffff, 0xff9d00), palette(0xffffff, 0x59d2ff)];
const FLAME = palette(0xfff0a0, 0xffc02e, 0xff7a1a, 0xe8380d, 0x5a2a1c);

const SPRAY = [palette(0xffffff, 0x7fe0ff), palette(0xd8fbff, 0x2fb4f0)];
const GREENS = [palette(0x9be04f, 0x3f9b3a), palette(0xd7e85a, 0x6fae35), palette(0x5fd07a, 0x1f7a45)];
const NIGHT = [palette(0x3a2160, 0x3a2160), palette(0x6b2fa8, 0x4a1f80)];
const TAIL = palette(0xffffff, 0xbdf3ff, 0x5aa8ff, 0x7a5cff, 0x3a1f8f);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// The prizes for complete maps
const PRIZE_TRAILS = {
  snowfall: {
    shape: 'flake', max: 80, spacing: 0.1,
    drop: (cloud, x, y, z, alpha) =>
      cloud.add({
        x: x + spread(0.3), y: y + 0.08 + Math.random() * 0.24, z: z + spread(0.3),
        vx: spread(0.2), vy: -0.08 - Math.random() * 0.12, vz: spread(0.2),
        life: 0.9 + Math.random() * 0.6, size: 0.12 + Math.random() * 0.1,
        colors: FLAKES, alpha, endSize: 0.7,
      }),
  },
  splash: {
    shape: 'bubble', max: 100, spacing: 0.06,
    drop: (cloud, x, y, z, alpha) =>
      cloud.add({
        x: x + spread(0.16), y: y - 0.03, z: z + spread(0.16),
        vx: spread(0.7), vy: 0.35 + Math.random() * 0.6, vz: spread(0.7),
        life: 0.45 + Math.random() * 0.4, size: 0.08 + Math.random() * 0.12,
        colors: pick(SPRAY), alpha, endSize: 0.8,
      }),
  },
  leaves: {
    shape: 'leaf', max: 80, spacing: 0.1,
    drop: (cloud, x, y, z, alpha) =>
      cloud.add({
        x: x + spread(0.2), y: y + spread(0.1), z: z + spread(0.2),
        vx: spread(0.6), vy: 0.2 + Math.random() * 0.35, vz: spread(0.6),
        life: 0.8 + Math.random() * 0.5, size: 0.13 + Math.random() * 0.1,
        colors: pick(GREENS), alpha, endSize: 0.7,
      }),
  },
  bats: {
    shape: 'bat', max: 60, spacing: 0.17,
    drop: (cloud, x, y, z, alpha) =>
      cloud.add({
        x: x + spread(0.16), y: y + 0.05, z: z + spread(0.16),
        vx: spread(1.1), vy: 0.5 + Math.random() * 0.7, vz: spread(1.1),
        life: 0.8 + Math.random() * 0.5, size: 0.2 + Math.random() * 0.13,
        colors: pick(NIGHT), alpha, twinkle: 0.25, endSize: 0.7,
      }),
  },
  comet: {
    shape: 'glow', max: 170, spacing: 0.03,
    drop: (cloud, x, y, z, alpha) =>
      cloud.add({
        x: x + spread(0.05), y: y + spread(0.05), z: z + spread(0.05),
        vx: spread(0.1), vy: 0.02, vz: spread(0.1),
        life: 0.55 + Math.random() * 0.45, size: 0.19 + Math.random() * 0.05,
        colors: TAIL, alpha: alpha * 0.8, endSize: 0.12,
      }),
  },
};

// Null for no trail. alpha is lower for ghosts
export function createTrail(scene, id, alpha = 1) {
  const prize = PRIZE_TRAILS[id];
  if (prize) {
    return new ParticleTrail(scene, { ...prize, drop: (cloud, x, y, z) => prize.drop(cloud, x, y, z, alpha) });
  }
  if (id === 'sparkles') {
    return new ParticleTrail(scene, {
      shape: 'star',
      max: 90,
      spacing: 0.075,
      drop: (cloud, x, y, z) =>
        cloud.add({
          x: x + spread(0.2), y: y + spread(0.16), z: z + spread(0.2),
          vx: spread(0.3), vy: 0.15 + Math.random() * 0.35, vz: spread(0.3),
          life: 0.6 + Math.random() * 0.5,
          size: 0.13 + Math.random() * 0.13,
          colors: SPARKLES[Math.floor(Math.random() * SPARKLES.length)],
          alpha, twinkle: 0.6, endSize: 0.4,
        }),
    });
  }
  if (id === 'fire') {
    return new ParticleTrail(scene, {
      shape: 'glow',
      max: 110,
      spacing: 0.045,
      drop: (cloud, x, y, z) =>
        cloud.add({
          x: x + spread(0.1), y: y - 0.02 + spread(0.08), z: z + spread(0.1),
          vx: spread(0.25), vy: 0.35 + Math.random() * 0.55, vz: spread(0.25),
          life: 0.35 + Math.random() * 0.35,
          size: 0.16 + Math.random() * 0.08,
          colors: FLAME,
          alpha: alpha * 0.85, endSize: 0.25,
        }),
    });
  }
  if (id === 'rainbow') return new RibbonTrail(scene, alpha * 0.9);
  return null;
}
