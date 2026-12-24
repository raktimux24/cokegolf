import { palette, PointCloud } from './points.js';

const BURSTS = [
  palette(0xfff3c4, 0xffb01f, 0xff5a1f),
  palette(0xffffff, 0x5fd8ff, 0x2b6bff),
  palette(0xffffff, 0xff7ac4, 0xc82bff),
  palette(0xffffff, 0x7dffa8, 0x12b886),
];
const BUBBLES = [palette(0xbdf3ff, 0x8fdcff), palette(0xffd6f2, 0xffb3e6), palette(0xe6dcff, 0xc3b0ff)];

// What happens over the cup when a ball drops in. small is for ghosts, so a friend's celebration
// doesn't fill the screen of someone still putting
export class Celebrations {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles; // The game's own confetti
    this.clouds = {};
    this.queue = [];
  }

  cloud(shape, max) {
    this.clouds[shape] ||= new PointCloud(this.scene, shape, max);
    return this.clouds[shape];
  }

  play(id, origin, { small = false } = {}) {
    const at = { x: origin.x, y: origin.y, z: origin.z };
    if (id === 'fireworks') this.fireworks(at, small);
    else if (id === 'bubbles') this.bubbles(at, small);
    else if (small) this.pop(at);
    else this.particles.burstConfetti(at);
  }

  later(delay, run) {
    this.queue.push({ delay, run });
  }

  fireworks(at, small) {
    const cloud = this.cloud('glow', 340);
    const scale = small ? 0.5 : 1;
    const first = Math.floor(Math.random() * BURSTS.length);
    const spots = small ? [[0, 1.5, 0]] : [[0, 1.5, 0], [-1.1, 2.1, 0.5], [1.15, 1.9, -0.4], [0.1, 2.5, 0.2]];
    spots.forEach(([dx, height, dz], i) => {
      const colors = BURSTS[(first + i) % BURSTS.length];
      const rise = 0.28;
      const start = i * 0.24;
      // The rocket on its way up
      for (let s = 0; s < 6; s++) {
        this.later(start + (s / 6) * rise, () => {
          const t = s / 6;
          cloud.add({
            x: at.x + dx * scale * t, y: at.y + height * scale * t, z: at.z + dz * scale * t,
            life: 0.25, size: 0.12 * scale, colors: BURSTS[0], endSize: 0.2,
          });
        });
      }
      this.later(start + rise, () => {
        const sparks = small ? 26 : 52;
        for (let s = 0; s < sparks; s++) {
          // Evenly over a sphere, so it opens as a round flower
          const up = 1 - (2 * (s + 0.5)) / sparks;
          const flat = Math.sqrt(1 - up * up);
          const turn = s * 2.399963;
          const speed = (3.1 + Math.random() * 0.7) * scale;
          cloud.add({
            x: at.x + dx * scale, y: at.y + height * scale, z: at.z + dz * scale,
            vx: Math.cos(turn) * flat * speed, vy: up * speed, vz: Math.sin(turn) * flat * speed,
            gravity: 1.7, drag: 2.3,
            life: 0.95 + Math.random() * 0.45, size: 0.15 * scale, colors, twinkle: 0.35, endSize: 0.4,
          });
        }
      });
    });
  }

  bubbles(at, small) {
    const cloud = this.cloud('bubble', 60);
    const count = small ? 12 : 34;
    for (let i = 0; i < count; i++) {
      this.later((i / count) * 0.7, () => {
        const turn = Math.random() * Math.PI * 2;
        const speed = 0.3 + Math.random() * 0.8;
        cloud.add({
          x: at.x, y: at.y + 0.1, z: at.z,
          vx: Math.cos(turn) * speed, vy: 1 + Math.random() * 1.1, vz: Math.sin(turn) * speed,
          drag: 0.5, wobble: 0.35,
          life: 1.6 + Math.random() * 0.9,
          size: (0.16 + Math.random() * 0.24) * (small ? 0.7 : 1),
          colors: BUBBLES[i % BUBBLES.length], endSize: 1.25,
        });
      });
    }
  }

  // A pinch of confetti for a ghost
  pop(at) {
    const cloud = this.cloud('glow', 340);
    for (let i = 0; i < 18; i++) {
      const turn = Math.random() * Math.PI * 2;
      cloud.add({
        x: at.x, y: at.y + 0.15, z: at.z,
        vx: Math.cos(turn) * 0.9, vy: 2 + Math.random() * 1.2, vz: Math.sin(turn) * 0.9,
        gravity: 5.5, life: 0.8 + Math.random() * 0.3, size: 0.08, colors: BURSTS[i % BURSTS.length],
      });
    }
  }

  update(dt) {
    const due = [];
    this.queue = this.queue.filter((item) => {
      item.delay -= dt;
      if (item.delay > 0) return true;
      due.push(item);
      return false;
    });
    due.forEach((item) => item.run());
    Object.values(this.clouds).forEach((cloud) => cloud.update(dt));
  }

  clear() {
    this.queue = [];
    Object.values(this.clouds).forEach((cloud) => cloud.clear());
  }
}
