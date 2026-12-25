import { lookCode, parseLook } from '../shared/looks.js';
import { createBall, disposeBall } from './skins.js';
import { createTrail } from './trails.js';

const KEY_LOOK = 'beatmyputt_look_v1';

function readLook() {
  try {
    return parseLook(localStorage.getItem(KEY_LOOK));
  } catch {
    return parseLook('');
  }
}

// The look the player has picked, on the ball they're playing with
export class BallLooks {
  constructor(scene, ballGroup) {
    this.scene = scene;
    this.ballGroup = ballGroup;
    this.look = readLook();
    this.putOn();
  }

  // As it's saved with a round, so friends see it on the ghost
  get code() {
    return lookCode(this.look);
  }

  change(part) {
    this.look = parseLook(Object.values({ ...this.look, ...part }).join('.'));
    this.save(this.code);
    this.putOn();
  }

  save(code) {
    try {
      localStorage.setItem(KEY_LOOK, code);
    } catch {
      // ignore: the look still holds until the page closes
    }
  }

  putOn() {
    if (this.ball) {
      this.ballGroup.remove(this.ball);
      disposeBall(this.ball);
    }
    this.ball = createBall(this.look.skin);
    this.ballGroup.add(this.ball);
    this.trail?.dispose();
    this.trail = createTrail(this.scene, this.look.trail);
  }

  update(dt, pos, rolling) {
    this.trail?.update(dt, pos, rolling);
  }
}
