// Flat shapes for the ground of a hole, as loops of { x, z } points. Angles are in degrees: 0 points to
// +x and 90 to +z, which is towards the player at the tee

const RAD = Math.PI / 180;

export function arc(cx, cz, r, from, to, steps = Math.max(2, Math.ceil(Math.abs(to - from) / 12))) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / steps) * RAD;
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
  });
}

// Joins stretches of edge into one loop, without the points where two of them meet twice
export function loopOf(...parts) {
  const points = parts.flat();
  return points.filter((p, i) => {
    const q = points[(i + 1) % points.length];
    return Math.hypot(p.x - q.x, p.z - q.z) > 1e-3;
  });
}

export function circle(cx, cz, r, steps = 30) {
  return arc(cx, cz, r, 0, 360 - 360 / steps, steps - 1);
}

export function roundedRect(minX, maxX, minZ, maxZ, r) {
  return [
    ...arc(minX + r, minZ + r, r, 180, 270, 5),
    ...arc(maxX - r, minZ + r, r, 270, 360, 5),
    ...arc(maxX - r, maxZ - r, r, 0, 90, 5),
    ...arc(minX + r, maxZ - r, r, 90, 180, 5),
  ];
}

// The two edges of a lane that follows a line of points. halfWidth gets how far along the lane it is, 0 to 1
export function laneEdges(line, halfWidth) {
  const left = [];
  const right = [];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const w = halfWidth(i / (line.length - 1));
    const nx = ((b.z - a.z) / len) * w;
    const nz = (-(b.x - a.x) / len) * w;
    left.push({ x: p.x + nx, z: p.z + nz });
    right.push({ x: p.x - nx, z: p.z - nz });
  });
  return { left, right };
}

function signedArea(loop) {
  return loop.reduce((sum, p, i) => {
    const q = loop[(i + 1) % loop.length];
    return sum + (p.x * q.z - q.x * p.z) / 2;
  }, 0);
}

// The same loop pushed outwards by d, or inwards when d is negative
export function offsetLoop(loop, d) {
  const side = signedArea(loop) > 0 ? 1 : -1;
  const normal = (a, b) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (side * (b.z - a.z)) / len, z: (-side * (b.x - a.x)) / len };
  };
  return loop.map((p, i) => {
    const before = normal(loop[(i + loop.length - 1) % loop.length], p);
    const after = normal(p, loop[(i + 1) % loop.length]);
    const x = before.x + after.x;
    const z = before.z + after.z;
    const reach = (2 * d) / Math.max(0.5, x * x + z * z); // Sharp corners aren't allowed to spike
    return { x: p.x + x * reach, z: p.z + z * reach };
  });
}

export function isInside(loop, x, z) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i];
    const b = loop[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

// How deep every point of a grid lies inside a shape, row by row. at(i) is a point's place. A point far from
// the edge has all those around it on its own side, so they aren't measured: that's most of the work of
// tracing a shape. Their values are only right about which side they're on
export function depthsOn(cols, rows, cell, at, depth) {
  const STEEPEST = 1.6; // How much faster than the distance a depth can grow
  const field = new Float64Array(cols * rows);
  for (let i = 0; i < field.length; i++) {
    if (field[i]) continue;
    const { x, z } = at(i);
    const d = depth(x, z);
    field[i] = d;
    const clear = Math.floor(Math.abs(d) / STEEPEST / cell - 2);
    const col = i % cols;
    const row = (i - col) / cols;
    for (let down = 0; down <= clear && row + down < rows; down++) {
      const wide = Math.floor(Math.sqrt(clear * clear - down * down));
      for (let c = Math.max(0, col - wide); c <= Math.min(cols - 1, col + wide); c++) field[(row + down) * cols + c] ||= d;
    }
  }
  return field;
}

export function distanceToEdge(a, b, x, z) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq)) : 0;
  const ox = x - a.x - dx * t;
  const oz = z - a.z - dz * t;
  return Math.sqrt(ox * ox + oz * oz); // Math.hypot is many times slower, and tracing a shape asks this a lot
}

// A round shape on a lane that comes in from the tee. radius gets an angle from -270 to 90 and says how far
// the edge is from the middle there; the lane is 2 * neck wide and starts at endZ
export function onStem(cx, cz, radius, neck, endZ, steps = 60) {
  let half = 1;
  while (half < 60 && Math.sin(half * RAD) * radius(90 - half) < neck) half += 0.25;
  const round = Array.from({ length: steps + 1 }, (_, i) => {
    const a = 90 - half - ((360 - 2 * half) * i) / steps;
    const r = radius(a);
    return { x: cx + Math.cos(a * RAD) * r, z: cz + Math.sin(a * RAD) * r };
  });
  return loopOf([{ x: cx - neck, z: round[0].z }, { x: cx - neck, z: endZ }, { x: cx + neck, z: endZ }, { x: cx + neck, z: round[0].z }], round);
}
