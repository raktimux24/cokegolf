import { BALL_RADIUS, CUP_RADIUS } from './holes.js';

const GRAVITY = 9.8;
const STOP_SPEED = 0.065;
const SUBSTEPS = 8;
const TUNNEL_SEC = 0.6; // Time underground between the two ends of a tunnel
const TUNNEL_DEPTH = 0.62;
const EDGE_DROP = 0.015; // Ground falling away faster than this per substep leaves the ball in the air
const MAX_LIFT = 4.5; // How fast a ramp can throw the ball upward
const STEP_LIFT = 2; // A step only makes it hop
const LEDGE_CATCH = 0.2; // Land this far below a ledge and the ball still makes it up
const STONE_DRAG = 0.5;
const STONE_WEIGHT = 1.7; // In balls

// Closest point on 2D segment AB to point P
function closestPointOnSegment(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) return { x: x1, z: z1 };
  let t = ((px - x1) * dx + (pz - z1) * dz) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + t * dx, z: z1 + t * dz };
}

// Knocks two round things apart. share is how much of the push goes to b
function collide(a, b, reach, share, restitution) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d >= reach || d < 1e-6) return 0;
  const nx = dx / d;
  const nz = dz / d;
  const overlap = reach - d;
  a.x -= nx * overlap * (1 - share);
  a.z -= nz * overlap * (1 - share);
  b.x += nx * overlap * share;
  b.z += nz * overlap * share;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return 0;
  const kick = (1 + restitution) * closing;
  a.vx -= nx * kick * (1 - share);
  a.vz -= nz * kick * (1 - share);
  b.vx += nx * kick * share;
  b.vz += nz * kick * share;
  return closing;
}

export class GolfPhysics {
  constructor() {
    this.pos = { x: 0, y: BALL_RADIUS, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.lastSafe = { x: 0, z: 0 };
    this.moving = false;
    this.sunk = false;
    this.sinkTimer = 0;
    this.bladeCooldown = 0;
    this.stallTimer = 0;
    this.stalled = false;
    this.flying = false;
    this.tunnel = null;
  }

  placeAt(hole, x, z) {
    const surf = hole.surfaceAt(x, z);
    this.pos.x = x;
    this.pos.z = z;
    this.pos.y = surf.height + BALL_RADIUS;
    this.vel.x = 0;
    this.vel.y = 0;
    this.vel.z = 0;
    this.lastSafe.x = x;
    this.lastSafe.z = z;
    this.moving = false;
    this.sunk = false;
    this.sinkTimer = 0;
    this.bladeCooldown = 0;
    this.stallTimer = 0;
    this.stalled = false;
    this.flying = false;
    this.tunnel = null;
  }

  shoot(dirX, dirZ, speed) {
    this.lastSafe.x = this.pos.x;
    this.lastSafe.z = this.pos.z;
    this.vel.x = dirX * speed;
    this.vel.z = dirZ * speed;
    this.vel.y = 0;
    this.moving = true;
    this.stallTimer = 0;
    this.stalled = false;
  }

  // Rolls the ball along a tunnel. It comes out at the other end at the speed that end gives it
  travelTunnel(hole, dt) {
    const { from, to, t } = this.tunnel;
    const now = Math.min(1, t + dt / TUNNEL_SEC);
    this.tunnel.t = now;
    this.pos.x = from.x + (to.x - from.x) * now;
    this.pos.z = from.z + (to.z - from.z) * now;
    const depth = Math.min(1, now * 6, (1 - now) * 6) * TUNNEL_DEPTH;
    const ground = hole.surfaceAt(from.x, from.z).height * (1 - now) + hole.surfaceAt(to.x, to.z).height * now;
    this.pos.y = ground + BALL_RADIUS - depth;
    if (now < 1) return;
    this.vel.x = to.dir.x * to.speed;
    this.vel.z = to.dir.z * to.speed;
    this.vel.y = 0;
    this.tunnel = null;
  }

  // Follows the ground, or leaves it where the ground falls away. Only holes with ledges need this
  followGround(hole, surf, subDt, events) {
    const ground = surf.height + BALL_RADIUS;
    if (!this.flying) {
      if (ground - this.pos.y > LEDGE_CATCH) {
        this.hitLedge(subDt);
        return;
      }
      const freeFall = this.pos.y + this.vel.y * subDt;
      if (ground < freeFall - EDGE_DROP) {
        this.flying = true;
        this.pos.y = freeFall;
      } else {
        // No steeper than a ramp could be, so a small step up doesn't shoot the ball into the sky
        const steepest = Math.hypot(this.vel.x, this.vel.z) * 0.8;
        const lift = Math.min(steepest, hole.terraced ? STEP_LIFT : MAX_LIFT);
        this.vel.y = Math.max(-steepest, Math.min(lift, (ground - this.pos.y) / subDt));
        this.pos.y = ground;
      }
      return;
    }
    this.vel.y -= GRAVITY * subDt;
    this.pos.y += this.vel.y * subDt;
    if (this.pos.y > ground || surf.type === 'water' || surf.type === 'oob') return;
    if (ground - this.pos.y > LEDGE_CATCH) {
      this.hitLedge(subDt); // Too low, so the ball drops
      return;
    }
    const impact = -this.vel.y;
    this.pos.y = ground;
    this.vel.y = impact > 1.8 ? impact * 0.3 : 0;
    this.flying = this.vel.y > 0;
    if (impact > 0.8) {
      events.landed = true;
      events.bounceSpeed = Math.max(events.bounceSpeed, impact);
    }
  }

  // The ball meets the face of a ledge and bounces back a little
  hitLedge(subDt) {
    this.pos.x -= this.vel.x * subDt;
    this.pos.z -= this.vel.z * subDt;
    this.vel.x *= -0.25;
    this.vel.z *= -0.25;
  }

  // Something on the move has reached the resting ball, and takes it along
  isTouchedByMover({ circles, movingBoxes }) {
    const { x, z } = this.pos;
    return (
      circles.some((c) => (c.vx || c.vz) && Math.hypot(x - c.x, z - c.z) < c.r + BALL_RADIUS) ||
      movingBoxes.some(
        (b) =>
          (b.vx || b.vz) &&
          Math.hypot(Math.max(0, Math.abs(x - b.x) - b.halfW), Math.max(0, Math.abs(z - b.z) - b.halfD)) < BALL_RADIUS
      )
    );
  }

  // Loose stones slide when the ball knocks them, and off each other and the rails
  slideStones(hole, subDt) {
    const { stones, cup } = hole;
    for (const st of stones) {
      // One that would come to rest over the cup slips off it
      const cx = st.x - cup.x;
      const cz = st.z - cup.z;
      const cupDist = Math.hypot(cx, cz);
      if (cupDist < st.r + CUP_RADIUS + BALL_RADIUS) {
        const push = (1.6 * subDt) / (cupDist || 1);
        st.vx += (cupDist ? cx : 1) * push;
        st.vz += cz * push;
      }
      const speed = Math.hypot(st.vx, st.vz);
      if (speed < 1e-3) continue;
      const slowed = Math.max(0, speed - (STONE_DRAG + speed * 0.35) * subDt) / speed;
      st.vx *= slowed;
      st.vz *= slowed;
      st.x += st.vx * subDt;
      st.z += st.vz * subDt;
      for (const w of hole.walls) {
        const cp = closestPointOnSegment(st.x, st.z, w.x1, w.z1, w.x2, w.z2);
        const d = Math.hypot(st.x - cp.x, st.z - cp.z);
        if (d >= st.r || d < 1e-6) continue;
        const nx = (st.x - cp.x) / d;
        const nz = (st.z - cp.z) / d;
        st.x = cp.x + nx * st.r;
        st.z = cp.z + nz * st.r;
        const vn = st.vx * nx + st.vz * nz;
        if (vn < 0) {
          st.vx -= 1.5 * vn * nx;
          st.vz -= 1.5 * vn * nz;
        }
      }
      for (const other of stones) {
        if (other !== st) collide(st, other, st.r + other.r, 0.5, 0.8);
      }
    }
  }

  // Bounces the ball off the stones and sets them sliding, or the other way round
  meetStones(hole, events) {
    const ball = { x: this.pos.x, z: this.pos.z, vx: this.vel.x, vz: this.vel.z };
    for (const st of hole.stones) {
      const impact = collide(ball, st, BALL_RADIUS + st.r, 1 / (1 + STONE_WEIGHT), 0.7);
      if (impact > 0.15) this.moving = true;
      if (impact > 0.3 && impact > events.bounceSpeed) {
        events.bounced = true;
        events.bounceSpeed = impact;
        events.bounceMat = 'stone';
      }
    }
    this.pos.x = ball.x;
    this.pos.z = ball.z;
    this.vel.x = ball.vx;
    this.vel.z = ball.vz;
  }

  // Advance physics and return events: { bounced, bounceSpeed, bounceMat, sunk, water, oob, landed, tunnel }
  step(hole, dt) {
    const events = {
      bounced: false,
      bounceSpeed: 0,
      bounceMat: 'wood',
      sunk: false,
      water: false,
      oob: false,
      landed: false,
      tunnel: false,
    };

    const subDt = Math.min(dt, 0.04) / SUBSTEPS;
    if (hole.stones) {
      for (let s = 0; s < SUBSTEPS; s++) this.slideStones(hole, subDt);
      if (!this.sunk && !this.tunnel) this.meetStones(hole, events);
    }

    if (this.sunk) {
      this.sinkTimer += dt;
      const cupSurf = hole.surfaceAt(hole.cup.x, hole.cup.z);
      const targetY = cupSurf.height - 0.16;
      // Smoothly spiral down into cup
      this.pos.x += (hole.cup.x - this.pos.x) * Math.min(1, dt * 14);
      this.pos.z += (hole.cup.z - this.pos.z) * Math.min(1, dt * 14);
      this.pos.y += (targetY - this.pos.y) * Math.min(1, dt * 12);
      return events;
    }

    if (this.tunnel) {
      this.travelTunnel(hole, dt);
      events.tunnel = !this.tunnel;
      return events;
    }

    if (this.bladeCooldown > 0) this.bladeCooldown -= dt;

    const startX = this.pos.x;
    const startZ = this.pos.z;

    for (let s = 0; s < SUBSTEPS; s++) {
      const surf = hole.surfaceAt(this.pos.x, this.pos.z);

      // Check water hazard or OOB. A ball in the air is only lost once it comes down
      const overhead = this.flying && this.pos.y - BALL_RADIUS > surf.height;
      if (surf.type === 'water' && !overhead) {
        events.water = true;
        this.moving = false;
        this.flying = false;
        return events;
      }
      if (surf.type === 'oob' && !overhead) {
        events.oob = true;
        this.moving = false;
        this.flying = false;
        return events;
      }

      // Slope gravity acceleration: project (0, -g, 0) onto surface tangent plane
      // a = g_vec - (g_vec . n) * n  => ax = g * ny * nx, az = g * ny * nz
      const n = surf.normal;
      const grip = this.flying ? 0 : GRAVITY;
      const push = this.flying ? null : surf.push; // Ground that moves the ball: a current, wind, a turntable
      const ax = grip * n.y * n.x + (push?.x ?? 0);
      const az = grip * n.y * n.z + (push?.z ?? 0);
      const slopeMag = Math.hypot(ax, az);

      if (!this.moving && !this.stalled && slopeMag > 0.35) {
        this.moving = true;
      }
      if (!this.moving && hole.ledges && this.isTouchedByMover(hole)) this.moving = true;

      if (!this.moving) {
        this.pos.y = surf.height + BALL_RADIUS;
        break;
      }

      this.vel.x += ax * subDt;
      this.vel.z += az * subDt;

      // Rolling friction (viscous + Coulomb drag for realistic stop)
      const speed = Math.hypot(this.vel.x, this.vel.z);
      if (speed > 1e-5 && !this.flying) {
        const drag = (surf.friction * 0.95 + speed * 0.22) * subDt;
        const newSpeed = Math.max(0, speed - drag);
        const ratio = newSpeed / speed;
        this.vel.x *= ratio;
        this.vel.z *= ratio;
      }

      // Integrate position
      this.pos.x += this.vel.x * subDt;
      this.pos.z += this.vel.z * subDt;

      // Wall segment collisions (2 relaxation passes so corners never wedge, double-glitch, or tunnel)
      for (let pass = 0; pass < 2; pass++) {
        for (const w of hole.walls) {
          const cp = closestPointOnSegment(this.pos.x, this.pos.z, w.x1, w.z1, w.x2, w.z2);
          const dx = this.pos.x - cp.x;
          const dz = this.pos.z - cp.z;
          const dist = Math.hypot(dx, dz);
          if (dist < BALL_RADIUS) {
            let nx, nz;
            if (dist > 1e-6) {
              nx = dx / dist;
              nz = dz / dist;
            } else {
              // Exact overlap fallback: use segment perpendicular normal
              const wx = w.x2 - w.x1;
              const wz = w.z2 - w.z1;
              const wLen = Math.hypot(wx, wz) || 1;
              nx = -wz / wLen;
              nz = wx / wLen;
              if (this.vel.x * nx + this.vel.z * nz > 0) {
                nx = -nx;
                nz = -nz;
              }
            }

            // Push out of wall
            this.pos.x = cp.x + nx * BALL_RADIUS;
            this.pos.z = cp.z + nz * BALL_RADIUS;

            const vn = this.vel.x * nx + this.vel.z * nz;
            if (vn < 0) {
              const impact = -vn;
              this.vel.x -= (1 + w.restitution) * vn * nx;
              this.vel.z -= (1 + w.restitution) * vn * nz;
              if (impact > 0.35 && impact > events.bounceSpeed) {
                events.bounced = true;
                events.bounceSpeed = impact;
                events.bounceMat = w.material || 'wood';
              }
            }
          }
        }
      }

      // Circular bumper collisions (e.g. Pine Slalom log bumpers)
      if (hole.circles && hole.circles.length > 0) {
        for (const c of hole.circles) {
          const dx = this.pos.x - c.x;
          const dz = this.pos.z - c.z;
          const dist = Math.hypot(dx, dz);
          const minDist = BALL_RADIUS + c.r;
          if (dist < minDist && dist > 1e-6) {
            const nx = dx / dist;
            const nz = dz / dist;
            this.pos.x = c.x + nx * minDist;
            this.pos.z = c.z + nz * minDist;
            const vn = (this.vel.x - (c.vx || 0)) * nx + (this.vel.z - (c.vz || 0)) * nz;
            if (vn < 0) {
              const impact = -vn;
              const rest = c.restitution ?? 0.85;
              this.vel.x -= (1 + rest) * vn * nx;
              this.vel.z -= (1 + rest) * vn * nz;
              if (impact > 0.3 && impact > events.bounceSpeed) {
                events.bounced = true;
                events.bounceSpeed = impact;
                events.bounceMat = c.material || 'wood';
              }
            }
          }
        }
      }

      if (hole.stones) this.meetStones(hole, events);

      // Moving AABB obstacles (e.g. Sawmill sliding gates)
      if (hole.movingBoxes && hole.movingBoxes.length > 0) {
        for (const box of hole.movingBoxes) {
          const cx = Math.max(box.x - box.halfW, Math.min(this.pos.x, box.x + box.halfW));
          const cz = Math.max(box.z - box.halfD, Math.min(this.pos.z, box.z + box.halfD));
          const dx = this.pos.x - cx;
          const dz = this.pos.z - cz;
          const dist = Math.hypot(dx, dz);
          if (dist < BALL_RADIUS) {
            let nx = 0;
            let nz = 0;
            if (dist > 1e-6) {
              nx = dx / dist;
              nz = dz / dist;
              this.pos.x = cx + nx * BALL_RADIUS;
              this.pos.z = cz + nz * BALL_RADIUS;
            } else {
              // Inside box fallback: push out along shortest axis
              const px = box.halfW + BALL_RADIUS - Math.abs(this.pos.x - box.x);
              const pz = box.halfD + BALL_RADIUS - Math.abs(this.pos.z - box.z);
              if (px < pz) {
                nx = this.pos.x >= box.x ? 1 : -1;
                this.pos.x = box.x + nx * (box.halfW + BALL_RADIUS);
              } else {
                nz = this.pos.z >= box.z ? 1 : -1;
                this.pos.z = box.z + nz * (box.halfD + BALL_RADIUS);
              }
            }
            const relVx = this.vel.x - (box.vx || 0);
            const relVz = this.vel.z - (box.vz || 0);
            const vn = relVx * nx + relVz * nz;
            if (vn < 0) {
              const impact = -vn;
              const rest = box.restitution ?? 0.78;
              this.vel.x -= (1 + rest) * vn * nx;
              this.vel.z -= (1 + rest) * vn * nz;
              if (impact > 0.3 && impact > events.bounceSpeed) {
                events.bounced = true;
                events.bounceSpeed = impact;
                events.bounceMat = box.material || 'wood';
              }
            }
          }
        }
      }

      // Windmill blade collisions (supports single hole.windmill or multiple hole.windmills)
      const windmills = hole.windmills || (hole.windmill ? [hole.windmill] : []);
      if (windmills.length > 0 && this.bladeCooldown <= 0) {
        for (const wm of windmills) {
          const dzPlane = Math.abs(this.pos.z - wm.z);
          if (dzPlane < BALL_RADIUS + 0.1) {
            const bx = this.pos.x - wm.hubX;
            const by = surf.height + BALL_RADIUS - wm.hubY;
            let hitBlade = false;

            for (let b = 0; b < 4; b++) {
              const theta = wm.angle + (b * Math.PI) / 2;
              const ux = -Math.sin(theta);
              const uy = Math.cos(theta);
              const px = Math.cos(theta);
              const py = Math.sin(theta);

              const along = bx * ux + by * uy;
              const perp = Math.abs(bx * px + by * py);

              if (along > 0.15 && along < wm.bladeLength + BALL_RADIUS && perp < wm.bladeHalfW + BALL_RADIUS) {
                const pushDirZ = this.pos.z >= wm.z ? 1 : -1;
                this.pos.z = wm.z + pushDirZ * (BALL_RADIUS + 0.12);
                const speedBefore = Math.hypot(this.vel.x, this.vel.z);
                this.vel.z = pushDirZ * Math.max(2.6, Math.abs(this.vel.z) * 0.85);
                this.vel.x += -Math.cos(theta) * wm.speed * 0.9;
                this.bladeCooldown = 0.18;
                events.bounced = true;
                events.bounceSpeed = Math.max(3.5, speedBefore);
                events.bounceMat = 'blade';
                hitBlade = true;
                break;
              }
            }
            if (hitBlade) break;
          }
        }
      }

      // Update Y from new surface
      const newSurf = hole.surfaceAt(this.pos.x, this.pos.z);
      if (hole.ledges) this.followGround(hole, newSurf, subDt, events);
      else this.pos.y = newSurf.height + BALL_RADIUS;

      const mouth = hole.tunnels?.find((t) => Math.hypot(t.x - this.pos.x, t.z - this.pos.z) < t.r);
      if (mouth && !this.flying) {
        this.tunnel = { from: { x: this.pos.x, z: this.pos.z }, to: mouth.exit, t: 0 };
        this.vel.x = 0;
        this.vel.z = 0;
        events.tunnel = true;
        return events;
      }
      if (this.flying) continue; // Nothing on the ground can catch or stop it

      // Cup capture & rim physics
      const cdx = hole.cup.x - this.pos.x;
      const cdz = hole.cup.z - this.pos.z;
      const cupDist = Math.hypot(cdx, cdz);
      const curSpeed = Math.hypot(this.vel.x, this.vel.z);

      if (cupDist < CUP_RADIUS) {
        if (curSpeed < 4.9 || cupDist < CUP_RADIUS * 0.55) {
          // Sunk!
          this.sunk = true;
          this.moving = false;
          this.vel.x = 0;
          this.vel.z = 0;
          events.sunk = true;
          return events;
        } else if (cupDist > 1e-4) {
          // Fast shot lips the rim slightly
          const pull = 3.2 * subDt;
          this.vel.x += (cdx / cupDist) * pull;
          this.vel.z += (cdz / cupDist) * pull;
        }
      } else if (cupDist < CUP_RADIUS + 0.12 && curSpeed < 1.6) {
        // Gentle cup lip gravity assist when trickling at the edge
        const pull = 1.8 * subDt;
        this.vel.x += (cdx / cupDist) * pull;
        this.vel.z += (cdz / cupDist) * pull;
      }

      // Stop check (settles cleanly on flat ground and in gentle valleys/dips)
      if (curSpeed < STOP_SPEED && slopeMag < 0.85) {
        this.vel.x = 0;
        this.vel.z = 0;
        this.moving = false;
        this.stallTimer = 0;
        this.stalled = true;
        break;
      }
    }

    // Stall watchdog: if ball barely moved for 0.35s (e.g. wedged against a bumper/pillar on a slope), snap cleanly to rest so it is ALWAYS draggable!
    if (this.moving && !this.flying) {
      const frameDisp = Math.hypot(this.pos.x - startX, this.pos.z - startZ);
      if (frameDisp < 0.0025) {
        this.stallTimer += dt;
        if (this.stallTimer > 0.35) {
          this.vel.x = 0;
          this.vel.z = 0;
          this.moving = false;
          this.stallTimer = 0;
          this.stalled = true;
        }
      } else {
        this.stallTimer = 0;
      }
    }

    return events;
  }
}
