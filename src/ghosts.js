import * as THREE from 'three';
import { BALL_RADIUS } from './holes.js';
import { GhostLook } from './looks/ghost-look.js';

const SAMPLE_INTERVAL_MS = 75;
const MAX_SAMPLES = 430;

// Time since a hole's first shot. On the map's holes it only runs while the ball rolls: that's the time
// their records count, and a ghost raced there waits while the player takes aim. It adds up the steps the
// ball really made, so a slow phone doesn't cost anyone time
class HoleClock {
  constructor() {
    this.reset();
  }

  reset(rollingOnly = false) {
    this.rollingOnly = rollingOnly;
    this.startedAt = null;
    this.rolled = 0;
  }

  start() {
    this.startedAt ??= performance.now();
  }

  get running() {
    return this.startedAt !== null;
  }

  // Call for every step the ball rolls
  roll(dt) {
    if (this.running) this.rolled += dt * 1000;
  }

  get ms() {
    if (!this.running) return 0;
    return this.rollingOnly ? this.rolled : performance.now() - this.startedAt;
  }
}

export const holeClock = new HoleClock();

export class GhostRecorder {
  constructor() {
    this.reset();
  }

  reset() {
    this.recording = false;
    this.lastSampleAt = -Infinity;
    this.frames = [];
  }

  begin(pos) {
    if (this.recording) return;
    this.recording = true;
    this.lastSampleAt = 0;
    this.frames = [[0, round3(pos.x), round3(pos.y), round3(pos.z)]];
  }

  sample(pos, force = false) {
    if (!this.recording || this.frames.length >= MAX_SAMPLES) return;
    const elapsed = Math.max(0, Math.round(holeClock.ms));
    if (!force && elapsed - this.lastSampleAt < SAMPLE_INTERVAL_MS) return;
    this.lastSampleAt = elapsed;
    this.frames.push([elapsed, round3(pos.x), round3(pos.y), round3(pos.z)]);
  }

  finish(pos) {
    // A very long hole can fill the recording, but the ghost still has to end in the cup
    if (this.frames.length >= MAX_SAMPLES) this.frames.pop();
    this.sample(pos, true);
    return this.frames;
  }
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function makeNameplateTexture(text, bgColor, textColor = '#1a2433') {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 320, 72);
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 52, 26);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '800 28px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 37);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeNameplate(text, bgColor, textColor) {
  const label = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeNameplateTexture(text, bgColor, textColor),
      transparent: true,
      depthTest: false,
    })
  );
  label.scale.set(1.15, 0.26, 1);
  return label;
}

function createGhostActor(colorHex, badgeBg, badgeTextColor) {
  const group = new THREE.Group();
  group.visible = false;

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.62,
    roughness: 0.25,
    depthWrite: false,
  });
  const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(BALL_RADIUS * 0.98, 2), mat);
  group.add(sphere);

  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(BALL_RADIUS + 0.04, BALL_RADIUS + 0.09, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -BALL_RADIUS + 0.025;
  group.add(ring);

  const label = makeNameplate('Ghost', badgeBg, badgeTextColor);
  label.position.set(0, 0.36, 0);
  group.add(label);

  return { group, sphere, mat, ringMat, spriteMat: label.material, label, badgeBg, badgeTextColor, keyframes: null, finished: false };
}

function sampleKeyframes(keyframes, elapsedMs) {
  if (!keyframes || keyframes.length === 0) return null;
  if (elapsedMs <= keyframes[0][0]) {
    const [, x, y, z] = keyframes[0];
    return { x, y, z, done: false };
  }
  const last = keyframes[keyframes.length - 1];
  if (elapsedMs >= last[0]) {
    return { x: last[1], y: last[2], z: last[3], done: true };
  }

  // Binary search bounding segment
  let lo = 0;
  let hi = keyframes.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (keyframes[mid][0] <= elapsedMs) lo = mid;
    else hi = mid;
  }
  const a = keyframes[lo];
  const b = keyframes[hi];
  const span = Math.max(1, b[0] - a[0]);
  const t = (elapsedMs - a[0]) / span;
  return {
    x: a[1] + (b[1] - a[1]) * t,
    y: a[2] + (b[2] - a[2]) * t,
    z: a[3] + (b[3] - a[3]) * t,
    done: false,
  };
}

export class GhostPlayer {
  constructor(scene, celebrations) {
    this.scene = scene;
    // Gold ghost = #1 World Record or Friend Challenge
    this.primary = createGhostActor(0xffd166, '#ffd166', '#1a2433');
    this.primary.label.position.set(0, 0.5, 0);
    // Cyan ghost = Your Personal Best
    this.pb = createGhostActor(0x38bdf8, '#38bdf8', '#082f49');
    this.pb.label.position.set(0, 0.28, 0);
    // Only the ghost being raced wears a look: the player's own best stays plain cyan, or it would be
    // hard to tell from the ball they're playing
    this.primaryLook = new GhostLook(scene, this.primary, celebrations);
    scene.add(this.primary.group);
    scene.add(this.pb.group);
  }

  clear() {
    this.primary.keyframes = null;
    this.primary.group.visible = false;
    this.primaryLook.takeOff();
    this.pb.keyframes = null;
    this.pb.group.visible = false;
  }

  configure(primaryGhost, pbGhost, primaryLabel = null) {
    const applyActor = (actor, ghost, labelText) => {
      if (!ghost || !Array.isArray(ghost.keyframes) || ghost.keyframes.length < 2) {
        actor.keyframes = null;
        actor.group.visible = false;
        return;
      }
      actor.keyframes = ghost.keyframes;
      actor.finished = false;
      actor.mat.opacity = 0.42;
      actor.ringMat.opacity = 0.5;
      actor.spriteMat.map.dispose();
      actor.spriteMat.map = makeNameplateTexture(labelText, actor.badgeBg, actor.badgeTextColor);
      actor.spriteMat.needsUpdate = true;

      const [, x, y, z] = ghost.keyframes[0];
      actor.group.position.set(x, y, z);
      actor.group.visible = true;
    };

    const pLabel = primaryLabel || (primaryGhost ? `#1 ${primaryGhost.nickname}` : '');
    applyActor(this.primary, primaryGhost, pLabel);
    this.primaryLook.wear(primaryGhost?.look);
    applyActor(this.pb, pbGhost, pbGhost ? `PB (${pbGhost.strokes})` : 'PB');
  }

  // Runs in every state, so a trail fades out instead of freezing when the hole ends
  updateLook(dt) {
    this.primaryLook.update(dt);
  }

  update() {
    const elapsedMs = holeClock.ms;

    for (const actor of [this.primary, this.pb]) {
      if (!actor.keyframes || !actor.group.visible) continue;
      const sample = sampleKeyframes(actor.keyframes, elapsedMs);
      if (!sample) continue;
      actor.group.position.set(sample.x, sample.y, sample.z);
      if (!holeClock.running) {
        actor.mat.opacity = 0.36;
        actor.ringMat.opacity = 0.45;
      } else if (sample.done) {
        actor.finished = true;
        actor.mat.opacity = 0.25;
        actor.ringMat.opacity = 0.25;
      } else {
        actor.mat.opacity = 0.65;
        actor.ringMat.opacity = 0.78;
      }
    }
  }
}
