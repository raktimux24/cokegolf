// Pure 2D swept-circle raycaster for 1-bounce arcade bank-shot aim preview.
// Accounts for ball radius against walls, circular bumpers, and moving boxes
// without simulating slopes or gravity so green-reading stays skill-based.

const EPS = 1e-6;
const MAX_BOUNCE_LEN = 1.85;
const BOUNCE_SCALE = 0.65;

// Ray-circle intersection for ray P(t) = (ox + dx*t, oz + dz*t) against circle (cx, cz, R)
function hitCircle(ox, oz, dx, dz, cx, cz, R, maxT) {
  const fx = ox - cx;
  const fz = oz - cz;
  const b = fx * dx + fz * dz;
  const c = fx * fx + fz * fz - R * R;
  if (c <= 0 && b < 0) return null; // Already overlapping and moving inward; ignore to avoid sticky t=0
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t <= EPS || t > maxT) return null;
  const hx = ox + dx * t;
  const hz = oz + dz * t;
  const nx = (hx - cx) / R;
  const nz = (hz - cz) / R;
  if (dx * nx + dz * nz >= 0) return null;
  return { t, x: hx, z: hz, nx, nz };
}

// Swept circle (radius R) vs line segment AB (capsule test: two offset lines + two endpoint caps)
function hitSegment(ox, oz, dx, dz, x1, z1, x2, z2, R, maxT) {
  const sx = x2 - x1;
  const sz = z2 - z1;
  const len = Math.hypot(sx, sz);
  if (len < EPS) return hitCircle(ox, oz, dx, dz, x1, z1, R, maxT);

  const tx = sx / len;
  const tz = sz / len;
  // Two unit normals to the segment
  let best = null;
  for (const sign of [-1, 1]) {
    const nx = -tz * sign;
    const nz = tx * sign;
    const denom = dx * nx + dz * nz;
    if (denom >= -EPS) continue; // Only hit side we're moving toward
    const dist = (ox - x1) * nx + (oz - z1) * nz;
    const t = (R - dist) / denom;
    if (t <= EPS || t > maxT) continue;
    const hx = ox + dx * t;
    const hz = oz + dz * t;
    const proj = (hx - x1) * tx + (hz - z1) * tz;
    if (proj >= 0 && proj <= len && (!best || t < best.t)) {
      best = { t, x: hx, z: hz, nx, nz };
    }
  }

  for (const [ex, ez] of [
    [x1, z1],
    [x2, z2],
  ]) {
    const cap = hitCircle(ox, oz, dx, dz, ex, ez, R, best ? best.t : maxT);
    if (cap && (!best || cap.t < best.t)) best = cap;
  }
  return best;
}

// Swept circle vs axis-aligned moving box (treated as 4 wall segments)
function hitBox(ox, oz, dx, dz, box, R, maxT) {
  const x0 = box.x - box.halfW;
  const x1 = box.x + box.halfW;
  const z0 = box.z - box.halfD;
  const z1 = box.z + box.halfD;
  const edges = [
    [x0, z0, x1, z0],
    [x1, z0, x1, z1],
    [x1, z1, x0, z1],
    [x0, z1, x0, z0],
  ];
  let best = null;
  for (const [ax, az, bx, bz] of edges) {
    const hit = hitSegment(ox, oz, dx, dz, ax, az, bx, bz, R, best ? best.t : maxT);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  return best;
}

function castRay(hole, ox, oz, dx, dz, ballRadius, maxDist) {
  let best = null;
  for (const w of hole.walls || []) {
    const hit = hitSegment(ox, oz, dx, dz, w.x1, w.z1, w.x2, w.z2, ballRadius, best ? best.t : maxDist);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  for (const c of hole.circles || []) {
    const hit = hitCircle(ox, oz, dx, dz, c.x, c.z, c.r + ballRadius, best ? best.t : maxDist);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  for (const b of hole.movingBoxes || []) {
    const hit = hitBox(ox, oz, dx, dz, b, ballRadius, best ? best.t : maxDist);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  return best;
}

/**
 * Trace an aim path with up to 1 bank reflection.
 * Returns sampled dot coordinates, optional bounce hit point, tip coordinate, and final arrow direction.
 */
export function traceAimPath(hole, startX, startZ, dirX, dirZ, totalLength, { ballRadius = 0.14, dotCount = 9 } = {}) {
  const dLen = Math.hypot(dirX, dirZ);
  if (dLen < EPS || totalLength <= EPS) {
    return { points: [], hitPoint: null, tip: { x: startX, z: startZ }, endDir: { x: 0, z: -1 } };
  }
  const dx = dirX / dLen;
  const dz = dirZ / dLen;

  const firstHit = castRay(hole, startX, startZ, dx, dz, ballRadius, totalLength);
  const seg1Len = firstHit ? firstHit.t : totalLength;
  let seg2Len = 0;
  let rdx = dx;
  let rdz = dz;
  let hitPoint = null;

  if (firstHit) {
    hitPoint = { x: firstHit.x, z: firstHit.z };
    const dot = dx * firstHit.nx + dz * firstHit.nz;
    rdx = dx - 2 * dot * firstHit.nx;
    rdz = dz - 2 * dot * firstHit.nz;
    const rLen = Math.hypot(rdx, rdz);
    if (rLen > EPS) {
      rdx /= rLen;
      rdz /= rLen;
      const desired = Math.min((totalLength - seg1Len) * BOUNCE_SCALE, MAX_BOUNCE_LEN);
      if (desired > 0.08) {
        // Clip the reflection leg too so it never pokes through a second wall
        const secondHit = castRay(
          hole,
          firstHit.x + rdx * 0.01,
          firstHit.z + rdz * 0.01,
          rdx,
          rdz,
          ballRadius,
          desired
        );
        seg2Len = secondHit ? secondHit.t : desired;
      }
    }
  }

  const shownLen = seg1Len + seg2Len;
  const points = [];
  for (let i = 0; i < dotCount; i++) {
    const t = (i + 1) / (dotCount + 1);
    const dist = shownLen * t;
    if (dist <= seg1Len || !hitPoint) {
      points.push({
        x: startX + dx * dist,
        z: startZ + dz * dist,
        bounced: false,
        t,
      });
    } else {
      const d2 = dist - seg1Len;
      points.push({
        x: hitPoint.x + rdx * d2,
        z: hitPoint.z + rdz * d2,
        bounced: true,
        t,
      });
    }
  }

  const tip =
    hitPoint && seg2Len > 0
      ? { x: hitPoint.x + rdx * seg2Len, z: hitPoint.z + rdz * seg2Len }
      : { x: startX + dx * seg1Len, z: startZ + dz * seg1Len };

  return {
    points,
    hitPoint,
    tip,
    endDir: hitPoint && seg2Len > 0.05 ? { x: rdx, z: rdz } : { x: dx, z: dz },
  };
}
