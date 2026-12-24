import { parseLook } from '../shared/looks.js';
import { createBall, disposeBall, rollBall, setBallOpacity } from './skins.js';
import { createTrail } from './trails.js';

const TRAIL_ALPHA = 0.55;

// Dresses a ghost in its owner's look: a see-through version of their ball, their trail, and their
// celebration when it drops in. Ghosts from before looks existed stay the plain glowing ball
export class GhostLook {
  constructor(scene, actor, celebrations) {
    this.scene = scene;
    this.actor = actor;
    this.celebrations = celebrations;
    this.last = null;
  }

  wear(code) {
    this.takeOff();
    if (!code) return;
    const look = parseLook(code);
    this.celebration = look.celebration;
    this.trail = createTrail(this.scene, look.trail, TRAIL_ALPHA);
    // The usual glowing ball for a player who only picked a trail or a celebration
    if (look.skin !== 'classic') {
      this.ball = createBall(look.skin, { opacity: 0.6 });
      this.ball.visible = false; // Until it leaves the tee, where the player's own ball sits in the same spot
      this.actor.group.add(this.ball);
      this.actor.sphere.visible = false;
    }
  }

  takeOff() {
    if (this.ball) {
      this.actor.group.remove(this.ball);
      disposeBall(this.ball);
    }
    this.trail?.dispose();
    this.ball = null;
    this.trail = null;
    this.celebration = null;
    this.last = null;
    this.actor.sphere.visible = true;
  }

  update(dt) {
    const { group, mat, finished } = this.actor;
    if (!group.visible) return;
    const pos = { x: group.position.x, y: group.position.y, z: group.position.z };
    const dx = this.last ? pos.x - this.last.x : 0;
    const dz = this.last ? pos.z - this.last.z : 0;
    this.last = pos;
    if (this.ball) {
      if (dx || dz) this.ball.visible = true;
      rollBall(this.ball, dx, dz);
      if (this.opacity !== mat.opacity) {
        this.opacity = mat.opacity;
        setBallOpacity(this.ball, Math.min(1, mat.opacity + 0.12));
      }
    }
    this.trail?.update(dt, pos, Math.hypot(dx, dz) > 1e-4);
    if (finished && this.celebration) {
      this.celebrations.play(this.celebration, pos, { small: true });
      this.celebration = null; // Once per hole
    }
  }
}
