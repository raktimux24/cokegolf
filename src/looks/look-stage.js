import * as THREE from 'three';
import { BALL_RADIUS, MATS } from '../holes.js';
import { makeNameplate } from '../ghosts.js';
import { createBall, disposeBall, rollBall } from './skins.js';
import { createTrail } from './trails.js';

const CENTER = new THREE.Vector3(0, 12, 0); // In the air above the course, with the peaks behind
const TRACK = 0.95;
const TURN_SPEED = 1.9;

// A little round green where the player's ball rolls in circles while they pick its look. Their
// ghost rolls opposite, the way friends will see it
export class LookStage {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.copy(CENTER);
    this.group.visible = false;
    scene.add(this.group);

    const turf = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.12, 40), MATS.grassLight);
    turf.position.y = -0.06;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.01, 32), MATS.grassDark);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.75, 0.5, 14), MATS.sideSoil);
    soil.position.y = -0.37;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.065, 8, 40), MATS.timber);
    rim.rotation.x = -Math.PI / 2;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), MATS.cupInterior);
    const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 28), MATS.cupRim);
    cupRim.rotation.x = -Math.PI / 2;
    cupRim.position.y = 0.012;
    this.group.add(turf, inner, soil, rim, cup, cupRim);
    this.group.children.forEach((part) => {
      part.receiveShadow = true;
    });

    const label = makeNameplate('Your ghost', '#ffd166', '#1a2433');
    label.position.y = 0.36;
    this.balls = [
      { holder: new THREE.Group(), phase: 0, opacity: 1, alpha: 1 },
      { holder: new THREE.Group(), phase: Math.PI, opacity: 0.6, alpha: 0.55 },
    ];
    this.balls[1].holder.add(label);
    this.balls.forEach((b) => this.group.add(b.holder));
    this.angle = 0;
  }

  get cup() {
    return CENTER;
  }

  show(look) {
    this.group.visible = true;
    this.balls.forEach((b) => {
      this.undress(b);
      b.ball = createBall(look.skin, { opacity: b.opacity });
      b.holder.add(b.ball);
      b.trail = createTrail(this.scene, look.trail, b.alpha);
    });
  }

  hide() {
    this.group.visible = false;
    this.balls.forEach((b) => this.undress(b));
  }

  undress(b) {
    if (b.ball) {
      b.holder.remove(b.ball);
      disposeBall(b.ball);
    }
    b.trail?.dispose();
    b.ball = null;
    b.trail = null;
  }

  update(dt, elapsed, camera) {
    this.angle += TURN_SPEED * dt;
    this.balls.forEach((b) => {
      const x = Math.cos(this.angle + b.phase) * TRACK;
      const z = Math.sin(this.angle + b.phase) * TRACK;
      rollBall(b.ball, x - b.holder.position.x, z - b.holder.position.z);
      b.holder.position.set(x, BALL_RADIUS, z);
      b.trail?.update(dt, { x: CENTER.x + x, y: CENTER.y + BALL_RADIUS, z: CENTER.z + z }, true);
    });

    const sway = 0.35 + Math.sin(elapsed * 0.3) * 0.25;
    const dist = camera.aspect < 1 ? 4.3 : 3.5; // Upright phones see less to the sides
    camera.position.set(CENTER.x + Math.sin(sway) * dist, CENTER.y + dist / 2, CENTER.z + Math.cos(sway) * dist);
    camera.lookAt(CENTER.x, CENTER.y + 0.25, CENTER.z);
  }
}
